// Proxy da Marie (SPLA) no Supabase Edge Functions. As chaves ficam só no servidor.
// Chave OpenAI: segredo OPENAI_API_KEY da função (Edge Functions > Secrets) ou, se não houver, o Vault (openai_api_key)
// lido pela função SQL public.marie_segredo, que só o service_role pode chamar. Token de acesso: MARIE_TOKEN ou Vault (marie_token).
import { SCHEMA, STT_PROMPT, limparSTT, mensagens, normalizar } from './marie-prompt.mjs';

const STT = Deno.env.get('MARIE_STT') ?? 'gpt-transcribe';
const LLM = Deno.env.get('MARIE_LLM') ?? 'gpt-6-luna';
const TTS = Deno.env.get('MARIE_TTS') ?? 'gpt-4o-mini-tts';        // gpt-4o-mini-tts sai em 06/01/2027: trocar aqui
const INSTR = 'Confident, elegant corporate coach. Calm, clear, slightly slower pace for a Brazilian professional learner. American accent.';
const ORIGENS = /^https:\/\/[a-z0-9-]+\.here\.now$|^https:\/\/(junweel\.github\.io|splacademy\.com\.br|www\.splacademy\.com\.br)$|^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;
const LIM_HORA = Number(Deno.env.get('MARIE_LIM_HORA') ?? 120);

const cache: Record<string, string> = {};
async function segredo(env: string, vault: string): Promise<string> {
  const e = Deno.env.get(env); if (e) return e;
  if (cache[vault]) return cache[vault];
  const url = Deno.env.get('SUPABASE_URL'), srk = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !srk) return '';
  try {
    const r = await fetch(url + '/rest/v1/rpc/marie_segredo', { method: 'POST', headers: { apikey: srk, Authorization: 'Bearer ' + srk, 'Content-Type': 'application/json' }, body: JSON.stringify({ nome: vault }) });
    if (!r.ok) return '';
    const v = await r.json(); if (typeof v === 'string' && v) cache[vault] = v; return cache[vault] ?? '';
  } catch { return ''; }
}
const uso: number[] = [];
function permitir() { const n = Date.now(); while (uso.length && n - uso[0] > 3600e3) uso.shift(); if (uso.length >= LIM_HORA) return false; uso.push(n); return true; }

Deno.serve(async (req) => {
  const o = req.headers.get('origin');
  const h: Record<string, string> = { 'Access-Control-Allow-Origin': o && ORIGENS.test(o) ? o : 'https://splacademy.com.br', 'Access-Control-Allow-Headers': 'Content-Type, X-SPLA-Token, Authorization, apikey', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Expose-Headers': 'X-Tempo-Ms', Vary: 'Origin' };
  const json = (st: number, b: unknown) => new Response(JSON.stringify(b), { status: st, headers: { ...h, 'Content-Type': 'application/json' } });
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: h });
  const rota = new URL(req.url).pathname.replace(/^.*marie-proxy/, '') || '/';
  const KEY = await segredo('OPENAI_API_KEY', 'openai_api_key');
  if (rota === '/health' || rota === '/') return json(200, { ok: true, modo: KEY ? 'openai' : 'sem-chave', stt: STT, llm: LLM, tts: TTS, voz: 'marin' });
  const TOKEN = await segredo('MARIE_TOKEN', 'marie_token');
  if (!TOKEN || req.headers.get('x-spla-token') !== TOKEN) return json(401, { erro: 'token' });
  if (!KEY) return json(503, { erro: 'sem chave no servidor' });
  if (req.method !== 'POST') return json(405, { erro: 'método' });
  const oa = async (p: string, init: RequestInit) => {
    const r = await fetch('https://api.openai.com/v1' + p, { ...init, headers: { ...(init.headers ?? {}), Authorization: 'Bearer ' + KEY } });
    if (!r.ok) { const t = (await r.text()).slice(0, 200).replace(/sk-[A-Za-z0-9_-]+/g, '[chave]'); throw Object.assign(new Error('openai ' + r.status), { status: r.status, detalhe: t }); }
    return r;
  };
  const transcrever = async (audio: Uint8Array, tipo: string) => {
    if (audio.byteLength < 2500) return '';
    const ext = tipo.includes('mp4') ? 'mp4' : tipo.includes('ogg') ? 'ogg' : tipo.includes('wav') ? 'wav' : tipo.includes('mpeg') ? 'mp3' : 'webm';
    const fd = new FormData(); fd.append('file', new Blob([audio], { type: tipo }), 'fala.' + ext);
    fd.append('model', STT); fd.append('language', 'en'); fd.append('prompt', STT_PROMPT);
    return limparSTT((await (await oa('/audio/transcriptions', { method: 'POST', body: fd })).json()).text);
  };
  const responder = async (texto: string, historico: unknown, nivel: string) => {
    const t = performance.now();
    const r = await oa('/chat/completions', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({
      model: LLM, max_completion_tokens: 500, ...(/^gpt-(5|6)/.test(LLM) ? { reasoning_effort: Deno.env.get('MARIE_LLM_EFFORT') ?? 'none' } : {}),
      response_format: SCHEMA, messages: mensagens(texto, historico, nivel) }) });
    const j = await r.json(); let ob: any = {}; try { ob = JSON.parse(j.choices[0].message.content); } catch { ob = { reply: j.choices?.[0]?.message?.content ?? '' }; }
    return { ...normalizar(ob), ms: Math.round(performance.now() - t) };
  };
  const t0 = performance.now();
  try {
    if (rota === '/api/turno') {
      if (!permitir()) return json(429, { erro: 'limite de uso atingido' });
      const b = await req.json().catch(() => ({}));
      const bin = Uint8Array.from(atob(String(b.audio ?? '')), c => c.charCodeAt(0));
      if (bin.byteLength > 3_000_000) return json(413, { erro: 'áudio grande' });
      const texto = await transcrever(bin, String(b.tipo ?? 'audio/webm').split(';')[0]); const msStt = Math.round(performance.now() - t0);
      const r = await responder(texto || '[silence]', b.historico, String(b.nivel ?? 'A2'));
      return json(200, { texto, ...r, msStt, msLlm: r.ms, ms: Math.round(performance.now() - t0) });
    }
    if (rota === '/api/stt') {
      if (!permitir()) return json(429, { erro: 'limite de uso atingido' });
      const audio = new Uint8Array(await req.arrayBuffer()); if (audio.byteLength > 3_000_000) return json(413, { erro: 'grande' });
      const texto = await transcrever(audio, (req.headers.get('content-type') ?? 'audio/webm').split(';')[0]);
      return json(200, { texto, ms: Math.round(performance.now() - t0) });
    }
    if (rota === '/api/reply') {
      const b = await req.json().catch(() => ({}));
      const r = await responder(String(b.texto ?? ''), b.historico, String(b.nivel ?? 'A2'));
      return json(200, { ...r, ms: Math.round(performance.now() - t0) });
    }
    if (rota === '/api/tts') {
      const b = await req.json().catch(() => ({}));
      const r = await oa('/audio/speech', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ model: TTS, voice: 'marin', input: String(b.texto ?? '').slice(0, 400), instructions: INSTR, response_format: 'mp3' }) });
      return new Response(r.body, { status: 200, headers: { ...h, 'Content-Type': 'audio/mpeg', 'Cache-Control': 'no-store' } });
    }
    return json(404, { erro: 'rota' });
  } catch (e) { const er = e as any; return json(er.status === 429 ? 429 : 502, { erro: er.message, detalhe: er.detalhe ?? '' }); }
});
