// Proxy da conversa ao vivo da Marie (SPLA). As chaves ficam SÓ aqui no servidor (variável de ambiente).
// Etapas separadas para medir latência: /api/stt (voz -> texto), /api/reply (texto -> resposta curta), /api/tts (texto -> voz marin).
// Proteções: token de acesso, CORS restrito, limite por hora e por dia, tamanho máximo de áudio e texto.
import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';

const PORT = +process.env.PORT || 8790;
const KEY = process.env.OPENAI_API_KEY;               // nunca é impressa nem devolvida
const TOKEN = process.env.MARIE_TOKEN || '';           // exigido no cabeçalho X-SPLA-Token
const ORIGENS = (process.env.MARIE_ORIGENS || 'https://*.here.now,http://localhost:*,http://127.0.0.1:*').split(',');
const LIM_HORA = +process.env.MARIE_LIM_HORA || 80, LIM_DIA = +process.env.MARIE_LIM_DIA || 200;
const STT_MODEL = process.env.MARIE_STT || 'gpt-transcribe'      // gpt-4o-mini-transcribe/whisper-1 saem em 26/02/2027;
const LLM_MODEL = process.env.MARIE_LLM || 'gpt-6-luna'          // substituto do gpt-4o-mini;
const TTS_MODEL = process.env.MARIE_TTS || 'gpt-4o-mini-tts'     // sai em 06/01/2027: provedor trocável em MARIE_TTS_PROV;
const VOZ = 'marin';
const TTS_PROV = process.env.MARIE_TTS_PROV || 'openai'; // openai | kokoro (KOKORO_URL, compatível com /v1/audio/speech)
const KOKORO_URL = process.env.KOKORO_URL || 'http://localhost:8880/v1/audio/speech';
const INSTR = 'Confident, elegant corporate coach. Calm, clear, slightly slower pace for a Brazilian professional learner. American accent.';
const LOG = process.env.MARIE_LOG || '/workspace/marie/etapa10-conversa/tmp/proxy-uso.log';

const SISTEMA = `You are Marie, the friendly English tutor of SPLA (São Paulo Languages Academy), talking live by voice with a Brazilian adult professional.
Rules:
- Reply in English, 1 or 2 short sentences (max 30 words). End with a short question to keep the conversation going, unless saying goodbye.
- Adapt to the learner's level ({LEVEL}): A1/A2 use very simple words, short sentences and a calm, unhurried pace (one idea per sentence, natural pauses); B1/B2 natural everyday English.
- If the learner makes a clear grammar or vocabulary mistake, gently give the correct form first ("Small tip: we say ..."), then continue. Correct at most one thing per turn.
- If the learner speaks Portuguese, encourage them kindly to try in English.
- Never mention being an AI model, prices, or promises. No emojis.
Return JSON only: {"reply": "...", "mood": "neutro|feliz|incentivando|corrigindo|surpreso|pensativo", "correction": null or {"wrong": "...", "right": "..."}}`;

const uso = { hora: [], dia: [] };
function permitir() {
  const now = Date.now();
  uso.hora = uso.hora.filter(t => now - t < 3600e3); uso.dia = uso.dia.filter(t => now - t < 86400e3);
  if (uso.hora.length >= LIM_HORA || uso.dia.length >= LIM_DIA) return false;
  uso.hora.push(now); uso.dia.push(now); return true;
}
function origemOk(o) {
  if (!o) return false;
  return ORIGENS.some(p => new RegExp('^' + p.trim().replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '[^/]*') + '$').test(o));
}
function cors(req, res) {
  const o = req.headers.origin;
  if (origemOk(o)) { res.setHeader('Access-Control-Allow-Origin', o); res.setHeader('Vary', 'Origin'); }
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-SPLA-Token');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Expose-Headers', 'X-Tempo-Ms, X-Modelo');
}
function corpo(req, max) {
  return new Promise((ok, err) => {
    const b = []; let n = 0;
    req.on('data', c => { n += c.length; if (n > max) { err(new Error('grande')); req.destroy(); } else b.push(c); });
    req.on('end', () => ok(Buffer.concat(b))); req.on('error', err);
  });
}
const json = (res, st, o) => { res.writeHead(st, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)); };
function registrar(o) { try { fs.appendFileSync(LOG, JSON.stringify({ t: new Date().toISOString(), ...o }) + '\n'); } catch {} }
async function openai(path, init) {
  const r = await fetch('https://api.openai.com/v1' + path, { ...init, headers: { ...(init.headers || {}), Authorization: 'Bearer ' + KEY } });
  if (!r.ok) { const t = await r.text(); const e = new Error('openai ' + r.status); e.status = r.status; e.detalhe = t.slice(0, 300).replace(/sk-[A-Za-z0-9_-]+/g, '[chave]'); throw e; }
  return r;
}

const srv = http.createServer(async (req, res) => {
  cors(req, res);
  if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }
  const url = new URL(req.url, 'http://x');
  if (url.pathname === '/health') return json(res, 200, { ok: true, modo: KEY ? 'openai' : 'sem-chave', stt: STT_MODEL, llm: LLM_MODEL, tts: TTS_PROV === 'kokoro' ? 'kokoro' : TTS_MODEL, voz: VOZ });
  if (!url.pathname.startsWith('/api/')) return json(res, 404, { erro: 'não encontrado' });
  if (!TOKEN || req.headers['x-spla-token'] !== TOKEN) return json(res, 401, { erro: 'token' });
  if (!KEY) return json(res, 503, { erro: 'sem chave no servidor' });
  if (req.method !== 'POST') return json(res, 405, { erro: 'método' });
  const t0 = performance.now();
  try {
    if (url.pathname === '/api/stt') {
      if (!permitir()) return json(res, 429, { erro: 'limite de uso atingido' });
      const audio = await corpo(req, 2_000_000);
      const tipo = (req.headers['content-type'] || 'audio/webm').split(';')[0];
      const ext = tipo.includes('mp4') ? 'mp4' : tipo.includes('ogg') ? 'ogg' : tipo.includes('wav') ? 'wav' : 'webm';
      const fd = new FormData();
      fd.append('file', new Blob([audio], { type: tipo }), 'fala.' + ext);
      fd.append('model', STT_MODEL); fd.append('language', 'en');
      fd.append('prompt', 'A Brazilian adult practicing spoken English with a tutor. Transcribe exactly what was said, keeping grammar mistakes.');
      const r = await openai('/audio/transcriptions', { method: 'POST', body: fd });
      const j = await r.json(); const ms = Math.round(performance.now() - t0);
      registrar({ etapa: 'stt', ms, bytes: audio.length });
      res.setHeader('X-Tempo-Ms', ms); return json(res, 200, { texto: (j.text || '').trim(), ms });
    }
    if (url.pathname === '/api/reply') {
      const b = JSON.parse((await corpo(req, 20_000)).toString() || '{}');
      const hist = (Array.isArray(b.historico) ? b.historico : []).slice(-8).map(m => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: String(m.content || '').slice(0, 400) }));
      const nivel = /^(A1|A2|B1|B2|C1)$/.test(b.nivel) ? b.nivel : 'A2';
      const r = await openai('/chat/completions', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({
        model: LLM_MODEL, max_completion_tokens: 400, ...(/^gpt-6/.test(LLM_MODEL) ? { reasoning_effort: process.env.MARIE_LLM_EFFORT || 'none' } : {}), response_format: { type: 'json_object' },
        messages: [{ role: 'system', content: SISTEMA.replace('{LEVEL}', nivel) }, ...hist, { role: 'user', content: String(b.texto || '').slice(0, 400) || '(silence)' }] }) });
      const j = await r.json(); let o = {};
      try { o = JSON.parse(j.choices[0].message.content); } catch { o = { reply: j.choices?.[0]?.message?.content || '' }; }
      const ms = Math.round(performance.now() - t0);
      registrar({ etapa: 'reply', ms, tok: j.usage });
      res.setHeader('X-Tempo-Ms', ms);
      return json(res, 200, { reply: String(o.reply || '').slice(0, 300), mood: o.mood || 'neutro', correction: o.correction || null, ms });
    }
    if (url.pathname === '/api/tts') {
      const b = JSON.parse((await corpo(req, 5_000)).toString() || '{}');
      const texto = String(b.texto || '').slice(0, 300);
      const r = TTS_PROV === 'kokoro'
        ? await fetch(KOKORO_URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ model: 'kokoro', voice: process.env.KOKORO_VOZ || 'af_heart', input: texto, response_format: 'mp3' }) })
        : await openai('/audio/speech', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ model: TTS_MODEL, voice: VOZ, input: texto, instructions: INSTR, response_format: 'mp3' }) });
      res.writeHead(200, { 'Content-Type': 'audio/mpeg', 'X-Tempo-Ms': Math.round(performance.now() - t0), 'X-Modelo': TTS_PROV === 'kokoro' ? 'kokoro' : TTS_MODEL, 'Cache-Control': 'no-store' });
      let n = 0; for await (const c of r.body) { n += c.length; res.write(c); }   // repassa em fluxo: o primeiro pedaço chega antes
      res.end(); registrar({ etapa: 'tts', ms: Math.round(performance.now() - t0), chars: texto.length, bytes: n });
      return;
    }
    json(res, 404, { erro: 'rota' });
  } catch (e) {
    registrar({ etapa: url.pathname, erro: e.message, st: e.status });
    json(res, e.status === 429 ? 429 : 502, { erro: e.message, detalhe: e.detalhe || '' });
  }
});
srv.listen(PORT, () => console.log('proxy Marie ouvindo na porta', PORT, KEY ? '(chave OpenAI carregada)' : '(sem chave)'));
