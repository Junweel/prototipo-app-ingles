// Proxy da Marie (SPLA) no Supabase Edge Functions. As chaves ficam só no servidor.
// Chave OpenAI: segredo OPENAI_API_KEY da função (Edge Functions > Secrets) ou, se não houver, o Vault (openai_api_key)
// lido pela função SQL public.marie_segredo, que só o service_role pode chamar. Token de acesso: MARIE_TOKEN ou Vault (marie_token).
// Cota global, limite de gasto e duração máxima no servidor (D22 / #179 / #278): cobre as 4 rotas pagas e caminhos alternativos.
import { SCHEMA, STT_PROMPT, limparSTT, mensagens, normalizar } from './marie-prompt.mjs';
import {
  ROTAS_PAGAS,
  configCota,
  criarArmazemMemoria,
  criarArmazemSupabase,
  ehRotaPaga,
  normalizarRota,
  verificarEConsumirCota,
} from './cota.mjs';

const INSTR = 'Confident, elegant corporate coach. Calm, clear, slightly slower pace for a Brazilian professional learner. American accent.';
const ORIGENS = /^https:\/\/[a-z0-9-]+\.here\.now$|^https:\/\/(junweel\.github\.io|splacademy\.com\.br|www\.splacademy\.com\.br)$|^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;

function lerEnvPadrao(nome: string): string | undefined {
  const g = globalThis as { Deno?: { env?: { get(k: string): string | undefined } } };
  return g.Deno?.env?.get(nome);
}

export interface DepsProxy {
  env?: (k: string) => string | undefined;
  fetchImpl?: typeof fetch;
  store?: ReturnType<typeof criarArmazemMemoria> | ReturnType<typeof criarArmazemSupabase>;
  agoraMs?: () => number;
}

export function criarHandler(deps: DepsProxy = {}) {
  const getEnv = deps.env ?? lerEnvPadrao;
  const fetchImpl = deps.fetchImpl ?? fetch;
  const agoraMs = deps.agoraMs ?? (() => Date.now());

  const STT = getEnv('MARIE_STT') ?? 'gpt-transcribe';
  const LLM = getEnv('MARIE_LLM') ?? 'gpt-6-luna';
  const TTS = getEnv('MARIE_TTS') ?? 'gpt-4o-mini-tts';        // gpt-4o-mini-tts sai em 06/01/2027: trocar aqui
  const cfg = configCota(getEnv);

  const supaUrl = getEnv('SUPABASE_URL') ?? '';
  const supaSrk = getEnv('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  const modoSolicitado = getEnv('MARIE_COTA_MODO') ?? (supaUrl && supaSrk ? 'compartilhado' : 'memoria');

  const store = deps.store ?? (
    modoSolicitado === 'memoria'
      ? criarArmazemMemoria()
      : criarArmazemSupabase({ url: supaUrl, serviceRoleKey: supaSrk, fetchImpl })
  );

  const cache: Record<string, string> = {};
  async function segredo(envName: string, vault: string): Promise<string> {
    const e = getEnv(envName); if (e) return e;
    if (cache[vault]) return cache[vault];
    if (!supaUrl || !supaSrk) return '';
    try {
      const r = await fetchImpl(supaUrl + '/rest/v1/rpc/marie_segredo', {
        method: 'POST',
        headers: { apikey: supaSrk, Authorization: 'Bearer ' + supaSrk, 'Content-Type': 'application/json' },
        body: JSON.stringify({ nome: vault }),
      });
      if (!r.ok) return '';
      const v = await r.json();
      if (typeof v === 'string' && v) cache[vault] = v;
      return cache[vault] ?? '';
    } catch { return ''; }
  }

  return async (req: Request): Promise<Response> => {
    const o = req.headers.get('origin');
    const h: Record<string, string> = {
      'Access-Control-Allow-Origin': o && ORIGENS.test(o) ? o : 'https://splacademy.com.br',
      'Access-Control-Allow-Headers': 'Content-Type, X-SPLA-Token, X-SPLA-Session, X-SPLA-User, Authorization, apikey',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Expose-Headers': 'X-Tempo-Ms, Retry-After, X-SPLA-Cota-Motivo',
      Vary: 'Origin',
    };
    const json = (st: number, b: unknown, extra: Record<string, string> = {}) =>
      new Response(JSON.stringify(b), { status: st, headers: { ...h, 'Content-Type': 'application/json', ...extra } });

    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: h });

    const rota = normalizarRota(new URL(req.url).pathname);
    const KEY = await segredo('OPENAI_API_KEY', 'openai_api_key');

    if (rota === '/health' || rota === '/') {
      return json(200, {
        ok: true,
        modo: KEY ? 'openai' : 'sem-chave',
        stt: STT,
        llm: LLM,
        tts: TTS,
        voz: 'marin',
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

    const TOKEN = await segredo('MARIE_TOKEN', 'marie_token');
    if (!TOKEN || req.headers.get('x-spla-token') !== TOKEN) return json(401, { erro: 'token' });
    if (!KEY) return json(503, { erro: 'sem chave no servidor' });
    if (req.method !== 'POST') return json(405, { erro: 'método' });
    if (!ehRotaPaga(rota)) return json(404, { erro: 'rota' });

    // Lê e valida o corpo antes de consumir a cota para estimativa conservadora de tamanho/duração
    let corpoJson: Record<string, unknown> = {};
    let audioBin: Uint8Array | null = null;
    let bytesAudio = 0;
    let charsTexto = 0;

    if (rota === '/api/stt') {
      audioBin = new Uint8Array(await req.arrayBuffer());
      if (audioBin.byteLength > 3_000_000) return json(413, { erro: 'grande' });
      bytesAudio = audioBin.byteLength;
    } else {
      corpoJson = await req.json().catch(() => ({})) as Record<string, unknown>;
      if (rota === '/api/turno') {
        const rawB64 = String(corpoJson.audio ?? '');
        try {
          audioBin = Uint8Array.from(atob(rawB64), (c) => c.charCodeAt(0));
        } catch {
          return json(400, { erro: 'áudio inválido' });
        }
        if (audioBin.byteLength > 3_000_000) return json(413, { erro: 'áudio grande' });
        bytesAudio = audioBin.byteLength;
      } else if (rota === '/api/reply') {
        charsTexto = String(corpoJson.texto ?? '').length;
        if (charsTexto > 40_000) return json(413, { erro: 'texto grande' });
      } else if (rota === '/api/tts') {
        charsTexto = String(corpoJson.texto ?? '').slice(0, 400).length;
      }
    }

    const sessaoId = req.headers.get('x-spla-session') ?? String(corpoJson.sessao_id ?? 'anon');
    const alunoId = req.headers.get('x-spla-user') ?? String(corpoJson.aluno_id ?? 'anon');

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
      const status = cotaRes.status === 503 ? 503 : 429;
      return json(
        status,
        {
          erro: status === 503 ? 'cota indisponível no servidor' : 'limite de uso atingido',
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

    const oa = async (p: string, init: RequestInit) => {
      const r = await fetchImpl('https://api.openai.com/v1' + p, {
        ...init,
        headers: { ...(init.headers ?? {}), Authorization: 'Bearer ' + KEY },
      });
      if (!r.ok) {
        const t = (await r.text()).slice(0, 200).replace(/sk-[A-Za-z0-9_-]+/g, '[chave]');
        throw Object.assign(new Error('openai ' + r.status), { status: r.status, detalhe: t });
      }
      return r;
    };

    const transcrever = async (audio: Uint8Array, tipo: string) => {
      if (audio.byteLength < 2500) return '';
      const ext = tipo.includes('mp4') ? 'mp4' : tipo.includes('ogg') ? 'ogg' : tipo.includes('wav') ? 'wav' : tipo.includes('mpeg') ? 'mp3' : 'webm';
      const fd = new FormData();
      fd.append('file', new Blob([audio as BlobPart], { type: tipo }), 'fala.' + ext);
      fd.append('model', STT);
      fd.append('language', 'en');
      fd.append('prompt', STT_PROMPT);
      return limparSTT((await (await oa('/audio/transcriptions', { method: 'POST', body: fd })).json()).text);
    };

    const responder = async (texto: string, historico: unknown, nivel: string) => {
      const t = performance.now();
      const r = await oa('/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: LLM,
          max_completion_tokens: 500,
          ...(/^gpt-(5|6)/.test(LLM) ? { reasoning_effort: getEnv('MARIE_LLM_EFFORT') ?? 'none' } : {}),
          response_format: SCHEMA,
          messages: mensagens(texto, historico, nivel),
        }),
      });
      const j = await r.json();
      let ob: Record<string, unknown> = {};
      try { ob = JSON.parse(j.choices[0].message.content); } catch { ob = { reply: j.choices?.[0]?.message?.content ?? '' }; }
      return { ...normalizar(ob), ms: Math.round(performance.now() - t) };
    };

    const t0 = performance.now();
    try {
      if (rota === '/api/turno') {
        const texto = await transcrever(audioBin!, String(corpoJson.tipo ?? 'audio/webm').split(';')[0]);
        const msStt = Math.round(performance.now() - t0);
        const r = await responder(texto || '[silence]', corpoJson.historico, String(corpoJson.nivel ?? 'A2'));
        return json(200, { texto, ...r, msStt, msLlm: r.ms, ms: Math.round(performance.now() - t0) });
      }
      if (rota === '/api/stt') {
        const texto = await transcrever(audioBin!, (req.headers.get('content-type') ?? 'audio/webm').split(';')[0]);
        return json(200, { texto, ms: Math.round(performance.now() - t0) });
      }
      if (rota === '/api/reply') {
        const r = await responder(String(corpoJson.texto ?? ''), corpoJson.historico, String(corpoJson.nivel ?? 'A2'));
        return json(200, { ...r, ms: Math.round(performance.now() - t0) });
      }
      if (rota === '/api/tts') {
        const r = await oa('/audio/speech', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model: TTS,
            voice: 'marin',
            input: String(corpoJson.texto ?? '').slice(0, 400),
            instructions: INSTR,
            response_format: 'mp3',
          }),
        });
        return new Response(r.body, { status: 200, headers: { ...h, 'Content-Type': 'audio/mpeg', 'Cache-Control': 'no-store' } });
      }
      return json(404, { erro: 'rota' });
    } catch (e) {
      const er = e as { status?: number; message?: string; detalhe?: string };
      return json(er.status === 429 ? 429 : 502, { erro: er.message ?? 'erro', detalhe: er.detalhe ?? '' });
    }
  };
}

if (typeof (globalThis as { Deno?: { serve?: unknown } }).Deno?.serve === 'function') {
  (globalThis as { Deno: { serve: (h: (req: Request) => Promise<Response>) => void } }).Deno.serve(criarHandler());
}
