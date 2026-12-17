// Proxy da conversa ao vivo da Marie (SPLA). As chaves ficam SÓ aqui no servidor (variável de ambiente).
// Etapas separadas para medir latência: /api/stt (voz -> texto), /api/turno (voz -> texto + resposta), /api/reply (texto -> resposta curta), /api/tts (texto -> voz marin).
// Proteções (D22 / #179 / #278): token de acesso, CORS restrito, cota global persistente nas 4 rotas pagas (+ caminhos alternativos), teto de gasto e duração máxima no servidor.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SCHEMA, STT_PROMPT, limparSTT, mensagens, normalizar } from './marie-prompt.mjs';
import {
  ROTAS_PAGAS,
  configCota,
  criarArmazemMemoria,
  ehRotaPaga,
  normalizarRota,
  verificarEConsumirCota,
} from './cota.mjs';

const INSTR = 'Confident, elegant corporate coach. Calm, clear, slightly slower pace for a Brazilian professional learner. American accent.';

export function criarArmazemArquivo(caminhoArquivo) {
  let estadoInicial = null;
  try {
    if (fs.existsSync(caminhoArquivo)) {
      estadoInicial = JSON.parse(fs.readFileSync(caminhoArquivo, 'utf8'));
    }
  } catch {}
  const base = criarArmazemMemoria(estadoInicial);
  return {
    modo: 'arquivo_local',
    estado: base.estado,
    async consumir(params) {
      const res = await base.consumir(params);
      if (res.permitido) {
        try {
          fs.mkdirSync(path.dirname(caminhoArquivo), { recursive: true });
          const tmp = caminhoArquivo + '.tmp';
          fs.writeFileSync(tmp, JSON.stringify(base.estado));
          fs.renameSync(tmp, caminhoArquivo);
        } catch {}
      }
      return res;
    },
  };
}

function corpo(req, max) {
  return new Promise((ok, err) => {
    const b = []; let n = 0;
    req.on('data', c => { n += c.length; if (n > max) { err(Object.assign(new Error('grande'), { status: 413 })); req.destroy(); } else b.push(c); });
    req.on('end', () => ok(Buffer.concat(b)));
    req.on('error', err);
  });
}

export function criarServidor(deps = {}) {
  const env = deps.env || process.env;
  const fetchImpl = deps.fetchImpl || fetch;
  const agoraMs = deps.agoraMs || (() => Date.now());

  const KEY = env.OPENAI_API_KEY;               // nunca é impressa nem devolvida
  const TOKEN = env.MARIE_TOKEN || '';           // exigido no cabeçalho X-SPLA-Token
  const ORIGENS = (env.MARIE_ORIGENS || 'https://*.here.now,http://localhost:*,http://127.0.0.1:*').split(',');
  const STT_MODEL = env.MARIE_STT || 'gpt-transcribe';
  const LLM_MODEL = env.MARIE_LLM || 'gpt-6-luna';
  const TTS_MODEL = env.MARIE_TTS || 'gpt-4o-mini-tts';
  const VOZ = 'marin';
  const TTS_PROV = env.MARIE_TTS_PROV || 'openai'; // openai | kokoro
  const KOKORO_URL = env.KOKORO_URL || 'http://localhost:8880/v1/audio/speech';
  const LOG = env.MARIE_LOG || '/workspace/marie/etapa10-conversa/tmp/proxy-uso.log';
  const COTA_ARQUIVO = env.MARIE_COTA_ARQUIVO || '/workspace/marie/etapa10-conversa/tmp/marie-proxy-cota.json';

  const cfg = configCota(env);
  const store = deps.store || criarArmazemArquivo(COTA_ARQUIVO);

  function origemOk(o) {
    if (!o) return false;
    return ORIGENS.some(p => new RegExp('^' + p.trim().replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '[^/]*') + '$').test(o));
  }
  function cors(req, res) {
    const o = req.headers.origin;
    if (origemOk(o)) { res.setHeader('Access-Control-Allow-Origin', o); res.setHeader('Vary', 'Origin'); }
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-SPLA-Token, X-SPLA-Session, X-SPLA-User');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Expose-Headers', 'X-Tempo-Ms, X-Modelo, Retry-After, X-SPLA-Cota-Motivo');
  }
  const json = (res, st, o, extra = {}) => {
    res.writeHead(st, { 'Content-Type': 'application/json', ...extra });
    res.end(JSON.stringify(o));
  };
  function registrar(o) {
    if (deps.silencioso) return;
    try { fs.appendFileSync(LOG, JSON.stringify({ t: new Date(agoraMs()).toISOString(), ...o }) + '\n'); } catch {}
  }

  async function openai(p, init) {
    const r = await fetchImpl('https://api.openai.com/v1' + p, { ...init, headers: { ...(init.headers || {}), Authorization: 'Bearer ' + KEY } });
    if (!r.ok) {
      const t = await r.text();
      const e = new Error('openai ' + r.status);
      e.status = r.status;
      e.detalhe = t.slice(0, 300).replace(/sk-[A-Za-z0-9_-]+/g, '[chave]');
      throw e;
    }
    return r;
  }

  async function transcrever(audio, tipo) {
    const ext = tipo.includes('mp4') ? 'mp4' : tipo.includes('ogg') ? 'ogg' : tipo.includes('wav') ? 'wav' : tipo.includes('mpeg') ? 'mp3' : 'webm';
    if (audio.length < 2500) return '';
    const fd = new FormData();
    fd.append('file', new Blob([audio], { type: tipo }), 'fala.' + ext);
    fd.append('model', STT_MODEL); fd.append('language', 'en'); fd.append('prompt', STT_PROMPT);
    const r = await openai('/audio/transcriptions', { method: 'POST', body: fd });
    return limparSTT((await r.json()).text);
  }

  async function responder(texto, historico, nivel) {
    const t = performance.now();
    const r = await openai('/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: LLM_MODEL,
        max_completion_tokens: 500,
        ...(/^gpt-(5|6)/.test(LLM_MODEL) ? { reasoning_effort: env.MARIE_LLM_EFFORT || 'none' } : {}),
        response_format: SCHEMA,
        messages: mensagens(texto, historico, nivel),
      }),
    });
    const j = await r.json();
    let o = {};
    try { o = JSON.parse(j.choices[0].message.content); } catch { o = { reply: j.choices?.[0]?.message?.content || '' }; }
    return { ...normalizar(o), ms: Math.round(performance.now() - t), tok: j.usage?.total_tokens };
  }

  return http.createServer(async (req, res) => {
    cors(req, res);
    if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }
    const url = new URL(req.url, 'http://x');
    const rota = normalizarRota(url.pathname);

    if (rota === '/health' || rota === '/') {
      return json(res, 200, {
        ok: true,
        modo: KEY ? 'openai' : 'sem-chave',
        stt: STT_MODEL,
        llm: LLM_MODEL,
        tts: TTS_PROV === 'kokoro' ? 'kokoro' : TTS_MODEL,
        voz: VOZ,
        cota: {
          ativa: true,
          modo: store.modo,
          rotas_protegidas: ROTAS_PAGAS,
          limites: {
            lim_hora: cfg.limHora,
            lim_dia: cfg.limDia,
            teto_usd_dia: cfg.tetoUsdDia,
            teto_usd_mes: cfg.tetoUsdMes,
            max_sessao_seg: cfg.maxSessaoSeg,
            max_min_dia: cfg.maxMinDia,
            max_min_mes: cfg.maxMinMes,
          },
        },
      });
    }

    if (!rota.startsWith('/api/')) return json(res, 404, { erro: 'não encontrado' });
    if (!TOKEN || req.headers['x-spla-token'] !== TOKEN) return json(res, 401, { erro: 'token' });
    if (!KEY) return json(res, 503, { erro: 'sem chave no servidor' });
    if (req.method !== 'POST') return json(res, 405, { erro: 'método' });
    if (!ehRotaPaga(rota)) return json(res, 404, { erro: 'rota' });

    const t0 = performance.now();
    try {
      let body = {};
      let audioBuf = null;
      let bytesAudio = 0;
      let charsTexto = 0;

      if (rota === '/api/stt') {
        audioBuf = await corpo(req, 3_000_000);
        bytesAudio = audioBuf.length;
      } else if (rota === '/api/turno') {
        body = JSON.parse((await corpo(req, 4_500_000)).toString() || '{}');
        audioBuf = Buffer.from(String(body.audio || ''), 'base64');
        if (audioBuf.length > 3_000_000) return json(res, 413, { erro: 'áudio grande' });
        bytesAudio = audioBuf.length;
      } else if (rota === '/api/reply') {
        body = JSON.parse((await corpo(req, 40_000)).toString() || '{}');
        charsTexto = String(body.texto || '').length;
      } else if (rota === '/api/tts') {
        body = JSON.parse((await corpo(req, 5_000)).toString() || '{}');
        charsTexto = String(body.texto || '').slice(0, 300).length;
      }

      const sessaoId = req.headers['x-spla-session'] || String(body.sessao_id || 'anon');
      const alunoId = req.headers['x-spla-user'] || String(body.aluno_id || 'anon');

      // Portão único de cota global, gasto e duração máxima ANTES de qualquer chamada paga (todas as 4 rotas)
      const cotaRes = await verificarEConsumirCota({
        store,
        cfg,
        rota,
        agoraMs: agoraMs(),
        sessaoId,
        alunoId,
        bytesAudio,
        charsTexto,
      });

      if (!cotaRes.permitido) {
        const st = cotaRes.status === 503 ? 503 : 429;
        registrar({ etapa: rota, bloqueado: true, motivo: cotaRes.motivo, st });
        return json(
          res,
          st,
          {
            erro: st === 503 ? 'cota indisponível no servidor' : 'limite de uso atingido',
            motivo: cotaRes.motivo,
            rota,
            retry_after_seg: cotaRes.retryAfterSeg ?? 60,
            uso: cotaRes.uso ?? null,
            limites: cotaRes.limites ?? null,
          },
          {
            'Retry-After': String(cotaRes.retryAfterSeg ?? 60),
            'X-SPLA-Cota-Motivo': String(cotaRes.motivo ?? 'limite_atingido'),
          },
        );
      }

      if (rota === '/api/stt') {
        const texto = await transcrever(audioBuf, (req.headers['content-type'] || 'audio/webm').split(';')[0]);
        const ms = Math.round(performance.now() - t0);
        registrar({ etapa: 'stt', ms, bytes: audioBuf.length });
        res.setHeader('X-Tempo-Ms', ms);
        return json(res, 200, { texto, ms });
      }
      if (rota === '/api/turno') {
        const texto = await transcrever(audioBuf, String(body.tipo || 'audio/webm').split(';')[0]);
        const msStt = Math.round(performance.now() - t0);
        const r = await responder(texto || '[silence]', body.historico, body.nivel);
        const ms = Math.round(performance.now() - t0);
        registrar({ etapa: 'turno', ms, msStt, msLlm: r.ms, bytes: audioBuf.length });
        res.setHeader('X-Tempo-Ms', ms);
        return json(res, 200, { texto, ...r, msStt, ms });
      }
      if (rota === '/api/reply') {
        const r = await responder(body.texto, body.historico, body.nivel);
        const ms = Math.round(performance.now() - t0);
        registrar({ etapa: 'reply', ms });
        res.setHeader('X-Tempo-Ms', ms);
        return json(res, 200, { ...r, ms });
      }
      if (rota === '/api/tts') {
        const texto = String(body.texto || '').slice(0, 300);
        const r = TTS_PROV === 'kokoro'
          ? await fetchImpl(KOKORO_URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ model: 'kokoro', voice: env.KOKORO_VOZ || 'af_heart', input: texto, response_format: 'mp3' }) })
          : await openai('/audio/speech', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ model: TTS_MODEL, voice: VOZ, input: texto, instructions: INSTR, response_format: 'mp3' }) });
        res.writeHead(200, { 'Content-Type': 'audio/mpeg', 'X-Tempo-Ms': Math.round(performance.now() - t0), 'X-Modelo': TTS_PROV === 'kokoro' ? 'kokoro' : TTS_MODEL, 'Cache-Control': 'no-store' });
        let n = 0;
        if (r.body) {
          for await (const c of r.body) { n += c.length; res.write(c); }
        }
        res.end();
        registrar({ etapa: 'tts', ms: Math.round(performance.now() - t0), chars: texto.length, bytes: n });
        return;
      }
      return json(res, 404, { erro: 'rota' });
    } catch (e) {
      registrar({ etapa: rota, erro: e.message, st: e.status });
      return json(res, e.status === 413 ? 413 : e.status === 429 ? 429 : 502, { erro: e.message, detalhe: e.detalhe || '' });
    }
  });
}

const ehPrincipal = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (ehPrincipal) {
  const PORT = +process.env.PORT || 8790;
  const srv = criarServidor();
  srv.listen(PORT, () => console.log('proxy Marie ouvindo na porta', PORT, process.env.OPENAI_API_KEY ? '(chave OpenAI carregada)' : '(sem chave)'));
}
