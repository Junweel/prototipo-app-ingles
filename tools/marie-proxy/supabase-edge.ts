// Versão do proxy para Supabase Edge Functions (Deno). NÃO publicada: precisa do OK do Joël.
// Para usar: criar a função "marie-proxy", definir os segredos OPENAI_API_KEY e MARIE_TOKEN no painel do Supabase
// (Edge Functions > Secrets), publicar e apontar config.js (api) para https://<projeto>.supabase.co/functions/v1/marie-proxy
const KEY = Deno.env.get('OPENAI_API_KEY') ?? '';
const TOKEN = Deno.env.get('MARIE_TOKEN') ?? '';
const STT = Deno.env.get('MARIE_STT') ?? 'gpt-transcribe';
const LLM = Deno.env.get('MARIE_LLM') ?? 'gpt-6-luna';
const TTS = Deno.env.get('MARIE_TTS') ?? 'gpt-4o-mini-tts';
const INSTR = 'Confident, elegant corporate coach. Calm, clear, slightly slower pace for a Brazilian professional learner. American accent.';
const SISTEMA = `You are Marie, the friendly English tutor of SPLA (São Paulo Languages Academy), talking live by voice with a Brazilian adult professional.
Reply in English, 1 or 2 short sentences (max 30 words), ending with a short question unless saying goodbye. Adapt to level {LEVEL}.
If there is a clear mistake, gently give the correct form first ("Small tip: we say ..."), at most one per turn. If they speak Portuguese, encourage English kindly.
Never mention being an AI model, prices or promises. No emojis.
Return JSON only: {"reply":"...","mood":"neutro|feliz|incentivando|corrigindo|surpreso|pensativo","correction":null or {"wrong":"...","right":"..."}}`;
const cors = (o: string | null) => ({ 'Access-Control-Allow-Origin': o && /^https:\/\/[^/]+\.here\.now$|^https:\/\/(junweel\.github\.io|splacademy\.com\.br)$/.test(o) ? o : 'null',
  'Access-Control-Allow-Headers': 'Content-Type, X-SPLA-Token', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', Vary: 'Origin' });
const oa = (p: string, init: RequestInit) => fetch('https://api.openai.com/v1' + p, { ...init, headers: { ...(init.headers ?? {}), Authorization: 'Bearer ' + KEY } });
Deno.serve(async (req) => {
  const h = cors(req.headers.get('origin')); const url = new URL(req.url); const rota = url.pathname.replace(/^.*marie-proxy/, '');
  const json = (st: number, o: unknown) => new Response(JSON.stringify(o), { status: st, headers: { ...h, 'Content-Type': 'application/json' } });
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: h });
  if (rota === '/health') return json(200, { ok: true, modo: KEY ? 'openai' : 'sem-chave', stt: STT, llm: LLM, tts: TTS, voz: 'marin' });
  if (!TOKEN || req.headers.get('x-spla-token') !== TOKEN) return json(401, { erro: 'token' });
  const t0 = performance.now();
  if (rota === '/api/stt') {
    const tipo = (req.headers.get('content-type') ?? 'audio/webm').split(';')[0]; const audio = await req.arrayBuffer();
    if (audio.byteLength > 2_000_000) return json(413, { erro: 'grande' });
    const fd = new FormData(); fd.append('file', new Blob([audio], { type: tipo }), 'fala.' + (tipo.includes('mp4') ? 'mp4' : tipo.includes('wav') ? 'wav' : 'webm'));
    fd.append('model', STT); fd.append('language', 'en');
    const r = await oa('/audio/transcriptions', { method: 'POST', body: fd }); const j = await r.json();
    return json(r.ok ? 200 : 502, { texto: (j.text ?? '').trim(), ms: Math.round(performance.now() - t0) });
  }
  if (rota === '/api/reply') {
    const b = await req.json().catch(() => ({}));
    const hist = (Array.isArray(b.historico) ? b.historico : []).slice(-8).map((m: any) => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: String(m.content ?? '').slice(0, 400) }));
    const nivel = /^(A1|A2|B1|B2|C1)$/.test(b.nivel) ? b.nivel : 'A2';
    const r = await oa('/chat/completions', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ model: LLM, max_completion_tokens: 400, ...(LLM.startsWith('gpt-6') ? { reasoning_effort: 'none' } : {}),
      response_format: { type: 'json_object' }, messages: [{ role: 'system', content: SISTEMA.replace('{LEVEL}', nivel) }, ...hist, { role: 'user', content: String(b.texto ?? '').slice(0, 400) }] }) });
    const j = await r.json(); let o: any = {}; try { o = JSON.parse(j.choices[0].message.content); } catch { /* */ }
    return json(r.ok ? 200 : 502, { reply: String(o.reply ?? '').slice(0, 300), mood: o.mood ?? 'neutro', correction: o.correction ?? null, ms: Math.round(performance.now() - t0) });
  }
  if (rota === '/api/tts') {
    const b = await req.json().catch(() => ({}));
    const r = await oa('/audio/speech', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ model: TTS, voice: 'marin', input: String(b.texto ?? '').slice(0, 300), instructions: INSTR, response_format: 'mp3' }) });
    return new Response(r.body, { status: r.ok ? 200 : 502, headers: { ...h, 'Content-Type': 'audio/mpeg', 'Cache-Control': 'no-store' } });
  }
  return json(404, { erro: 'rota' });
});
