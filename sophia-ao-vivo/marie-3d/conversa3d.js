/* Conversa ao vivo com a Marie 3D (SPLA) em etapas: microfone -> voz em texto -> resposta curta -> voz da Marie com boca sincronizada.
   Modo "openai": tudo passa pelo servidor-proxy (chaves só no servidor). Modo "demo": reconhecimento de voz do navegador,
   respostas roteirizadas e falas já gravadas com a voz marin. A troca é uma configuração (config.js ou ?modo=). */
import { criarMarie } from './avatar-video.js';
import { alinhar, carregarDicionario, envelope } from './labios.js';
import { responder, CORRECOES } from './roteiro.js';

const Q = new URLSearchParams(location.search), H = new URLSearchParams(location.hash.slice(1));
const CFG = { ...window.MARIE_CFG };
if (Q.get('modo')) CFG.modo = Q.get('modo');
if (Q.get('api')) CFG.api = Q.get('api');
if (H.get('t')) CFG.token = H.get('t');
const $ = id => document.getElementById(id);
const elEstado = $('estado'), elModo = $('modo'), elLeg = $('legenda'), elAluno = $('aluno'), elDica = $('dica'), mic = $('mic'), dicaMic = $('dicaMic');
const marie = criarMarie($('cena'), { onEstado: (s, lbl) => { elEstado.dataset.s = s; elEstado.querySelector('b').textContent = lbl; } });
window.__marie = marie; const turnos = []; window.__conv = { turnos, get modo() { return modo; }, get fase() { return fase; } };
let modo = 'demo', fase = 'inicio', ctx = null, historico = [];
const agora = () => performance.now();
const log = (...a) => console.log('[marie]', ...a);

/* ---------- modo: verifica o servidor ---------- */
async function decidirModo() {
  if (CFG.modo === 'demo' || !CFG.api) return 'demo';
  try {
    const r = await fetch(CFG.api.replace(/\/$/, '') + '/health', { cache: 'no-store', signal: AbortSignal.timeout(4000) });
    const j = await r.json(); if (j.ok && j.modo === 'openai') { window.__conv.servidor = j; return 'openai'; }
  } catch (e) { log('servidor indisponível', e.message); }
  return CFG.modo === 'openai' ? 'openai-indisponivel' : 'demo';
}
const api = (p, init = {}) => fetch(CFG.api.replace(/\/$/, '') + p, { ...init, headers: { ...(init.headers || {}), 'X-SPLA-Token': CFG.token } });

/* ---------- áudio ---------- */
function garantirCtx() { if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state === 'suspended') ctx.resume(); return ctx; }
async function tocar(buf, { tl, palavras, humor, texto, desloc = 0, legenda = true }) {
  if (legenda) montarLegenda(palavras.length ? palavras.map(p => p.w) : texto.split(/\s+/));
  const src = ctx.createBufferSource(); src.buffer = buf; src.connect(ctx.destination);
  const t0 = ctx.currentTime + .03; src.start(t0);
  let acabou = false; src.onended = () => acabou = true;
  const spans = elLeg.children;
  marie.falar({ env: envelope(buf), tl, humor, palavras, semGestos: desloc > 0, relogio: () => acabou ? null : Math.max(0, ctx.currentTime - t0),
    onPalavra: i => { i += desloc; for (let k = 0; k < spans.length; k++) { spans[k].classList.toggle('on', k === i); if (k < i) spans[k].classList.add('dito'); } } });
  return new Promise(ok => src.addEventListener('ended', () => { const n = desloc + palavras.length; for (let k = 0; k < Math.min(n, spans.length); k++) { spans[k].classList.remove('on'); spans[k].classList.add('dito'); } ok(); }));
}
function montarLegenda(ws) { elLeg.innerHTML = ws.map(w => `<span class="w">${w.replace(/[<>&]/g, '')}</span>`).join(' '); }

/* ---------- falas gravadas (demo e saudação) ---------- */
const cacheFala = {};
async function falaGravada(id) {
  if (!cacheFala[id]) cacheFala[id] = (async () => {
    const [ab, js] = await Promise.all([fetch(`falas/${id}.mp3`).then(r => r.arrayBuffer()), fetch(`falas/${id}.visemas.json`).then(r => r.json())]);
    return { buf: await garantirCtx().decodeAudioData(ab), js };
  })();
  return cacheFala[id];
}

/* ---------- ouvir: microfone com detecção de fim de fala (modo openai) ---------- */
let stream = null;
async function gravar(t) {
  if (!stream) stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
  const an = ctx.createAnalyser(); an.fftSize = 1024; const srcN = ctx.createMediaStreamSource(stream); srcN.connect(an);
  const tipo = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'].find(m => window.MediaRecorder && MediaRecorder.isTypeSupported(m)) || '';
  const rec = new MediaRecorder(stream, tipo ? { mimeType: tipo } : {}); const partes = [];
  rec.ondataavailable = e => e.data.size && partes.push(e.data);
  const buf = new Float32Array(an.fftSize); let piso = .004, falou = false, ultimaVoz = 0, t0 = agora(), parar = null, inicioVoz = 0;
  rec.start(250);
  await new Promise(ok => {
    parar = ok; pararGravacao = ok;
    const it = setInterval(() => {
      an.getFloatTimeDomainData(buf); let s = 0; for (const v of buf) s += v * v; const rms = Math.sqrt(s / buf.length);
      const tt = agora() - t0; if (tt < 300) piso = Math.max(piso, rms);
      const limiar = Math.max(.012, piso * 2.5); const voz = rms > limiar;
      marie.ouvir(Math.min(1, rms / (limiar * 4))); mic.style.setProperty('--n', (1 + Math.min(.12, rms * 2)).toFixed(3));
      if (voz) { if (!falou) inicioVoz = tt; falou = true; ultimaVoz = tt; }
      if (falou && tt - ultimaVoz > 380 && tt - ultimaVoz < 460 && Math.random() < .5) marie.acenoEscuta();
      if ((falou && tt - ultimaVoz > 1000) || tt > 15000 || (!falou && tt > 8000)) { clearInterval(it); ok(); }
    }, 50);
    pararGravacao = () => { clearInterval(it); ok(); };
  });
  pararGravacao = null; marie.ouvir(0); mic.style.removeProperty('--n');
  t.fimFala = agora(); t.duracaoFala = Math.round(t.fimFala - t0 - (falou ? 1000 : 0));
  await new Promise(ok => { rec.onstop = ok; rec.stop(); });
  srcN.disconnect();
  return falou ? new Blob(partes, { type: rec.mimeType || 'audio/webm' }) : null;
}
let pararGravacao = null;

/* ---------- ouvir: reconhecimento de voz do navegador (modo demo) ---------- */
function ouvirNavegador(t) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) return Promise.resolve(null);
  return new Promise(ok => {
    const r = new SR(); r.lang = 'en-US'; r.interimResults = true; r.maxAlternatives = 1; let final = '', t0 = agora();
    r.onresult = e => { let txt = ''; for (const x of e.results) txt += x[0].transcript; mostrarAluno(txt, !e.results[e.results.length - 1].isFinal); if (e.results[e.results.length - 1].isFinal) final = txt; marie.ouvir(.6); };
    r.onspeechend = () => marie.ouvir(0);
    r.onerror = e => { log('stt navegador', e.error); };
    r.onend = () => { t.fimFala = agora(); t.duracaoFala = Math.round(t.fimFala - t0); ok(final.trim()); };
    pararGravacao = () => r.stop();
    try { r.start(); } catch { ok(null); }
  });
}
function mostrarAluno(txt, provisorio) { elAluno.hidden = !txt; elAluno.textContent = txt; elAluno.classList.toggle('provisorio', !!provisorio); }

/* ---------- um turno completo ---------- */
async function turno(textoDigitado) {
  if (fase !== 'pronto') return;
  const t = { modo, inicio: agora() }; turnos.push(t);
  elDica.hidden = true;
  let texto = textoDigitado || null;
  if (!texto) {
    fase = 'ouvindo'; marie.setEstado('ouvindo'); elLeg.innerHTML = ''; mostrarAluno('', false); mic.className = 'mic ouvindo'; dicaMic.textContent = 'Ouvindo... toque para enviar';
    if (modo === 'openai') {
      const blob = await gravar(t);
      fase = 'pensando'; marie.setEstado('pensativo'); mic.className = 'mic ocupado'; dicaMic.textContent = 'A Marie está pensando...';
      if (blob) {
        const a = agora(); const r = await api('/api/stt', { method: 'POST', headers: { 'Content-Type': blob.type }, body: blob });
        const j = await r.json(); t.stt = Math.round(agora() - a); t.sttServidor = j.ms; texto = j.texto || ''; if (!r.ok) t.erro = j.erro;
      }
    } else {
      texto = await ouvirNavegador(t);
      if (texto === null && !(window.SpeechRecognition || window.webkitSpeechRecognition)) { $('digitar').hidden = false; dicaMic.textContent = 'Este navegador não reconhece voz: escreva em inglês.'; }
      t.stt = 0;
    }
  } else { t.fimFala = agora(); t.stt = 0; }
  fase = 'pensando'; marie.setEstado('pensativo'); mic.className = 'mic ocupado'; dicaMic.textContent = 'A Marie está pensando...';
  mostrarAluno(texto || '(não ouvi nada)', false); t.aluno = texto;
  let resp;
  try {
    if (modo === 'openai' && texto) {
      const a = agora();
      const r = await api('/api/reply', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ texto, historico, nivel: $('nivel').value }) });
      const j = await r.json(); t.resposta = Math.round(agora() - a); t.respostaServidor = j.ms;
      if (!r.ok || !j.reply) throw new Error(j.erro || 'sem resposta');
      historico.push({ role: 'user', content: texto }, { role: 'assistant', content: j.reply }); historico = historico.slice(-8);
      // divide na 1ª frase: as duas partes são sintetizadas em paralelo e a Marie começa assim que a 1ª fica pronta
      const fr = j.reply.match(/[^.!?]+[.!?]+["”’)]*\s*|[^.!?]+$/g) || [j.reply];
      const partes = fr.length > 1 && fr[0].length > 12 ? [fr[0].trim(), fr.slice(1).join('').trim()] : [j.reply];
      const b = agora();
      const pedidos = partes.map((txt, i) => api('/api/tts', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ texto: txt }) })
        .then(async rt => { if (i === 0) t.vozPrimeiroByte = Math.round(agora() - b); if (!rt.ok) throw new Error('tts ' + rt.status); const ab = await rt.arrayBuffer(); if (i === 0) { t.vozTotal = Math.round(agora() - b); window.__conv.ultimoMp3 = ab.slice(0); } else window.__conv.ultimoMp3b = ab.slice(0);
          const c = agora(); const buf = await ctx.decodeAudioData(ab); const al = alinhar(txt, buf); if (i === 0) t.prepBoca = Math.round(agora() - c); return { buf, ...al, texto: txt }; }));
      if (pedidos[1]) pedidos[1].catch(() => {});
      const p0 = await pedidos[0];
      resp = { buf: p0.buf, tl: p0.tl, palavras: p0.palavras, humor: j.mood, texto: j.reply, correcao: j.correction, resto: pedidos[1] || null, partes };
    } else {
      await new Promise(r => setTimeout(r, 1300)); /* demo: pausa curta para mostrar o estado "pensando" */
      const a = agora(); const id = responder(texto || ''); const f = await falaGravada(id);
      t.resposta = Math.round(agora() - a); t.fala = id;
      resp = { buf: f.buf, tl: f.js.visemas, palavras: f.js.palavras, humor: f.js.humor, texto: f.js.texto, correcao: CORRECOES[id] || null };
    }
  } catch (e) {
    log('falha', e.message); t.erro = e.message;
    const f = await falaGravada('nao_entendi'); resp = { buf: f.buf, tl: f.js.visemas, palavras: f.js.palavras, humor: 'pensativo', texto: f.js.texto };
  }
  if (resp.correcao && resp.correcao.right) { elDica.innerHTML = `Dica: <s>${esc(resp.correcao.wrong || '')}</s> → <b>${esc(resp.correcao.right)}</b>`; elDica.hidden = false; }
  fase = 'falando'; mic.className = 'mic ocupado'; dicaMic.textContent = 'A Marie está falando...';
  t.ateFalar = Math.round(agora() - t.fimFala); t.marie = resp.texto; t.humor = resp.humor;
  window.__conv.inicioAudio = agora();
  const todas = resp.partes ? resp.partes.join(' ').split(/\s+/) : (resp.palavras.length ? resp.palavras.map(p => p.w) : resp.texto.split(/\s+/));
  montarLegenda(todas);
  await tocar(resp.buf, { ...resp, legenda: false });
  let dur = resp.buf.duration;
  if (resp.resto) { try { const r2 = await resp.resto; window.__conv.inicioAudio2 = agora(); await tocar(r2.buf, { tl: r2.tl, palavras: r2.palavras, humor: resp.humor, texto: r2.texto, desloc: resp.palavras.length, legenda: false }); dur += r2.buf.duration; } catch (e) { log('2ª parte falhou', e.message); } }
  t.duracaoResposta = Math.round(dur * 1000);
  marie.setEstado(resp.humor === 'feliz' || resp.humor === 'incentivando' ? resp.humor : 'neutro', true);
  setTimeout(() => marie.setEstado('neutro', true), 1200);
  log('turno', JSON.stringify(t)); mostrarLatencia();
  fase = 'pronto'; mic.className = 'mic'; dicaMic.textContent = 'Toque no microfone para falar';
  if ($('continua').checked && !textoDigitado) setTimeout(() => turno(), 700);
}
const esc = s => String(s).replace(/[<>&"]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]));

/* ---------- latência ---------- */
function mostrarLatencia() {
  const t = [...turnos].reverse().find(x => x.ateFalar != null && x.fala !== 'ola') || turnos.at(-1); if (!t) return;
  const ms = v => v == null ? '-' : (v / 1000).toFixed(2).replace('.', ',') + ' s';
  const linhas = t.modo === 'openai'
    ? [['Voz do aluno em texto (STT)', t.stt], ['Resposta da Marie (texto)', t.resposta], ['Voz da Marie: 1º byte', t.vozPrimeiroByte], ['Voz da Marie: completa', t.vozTotal], ['Preparar a boca', t.prepBoca], ['Do fim da sua fala até ela falar', t.ateFalar]]
    : [['Resposta (roteiro + fala gravada)', t.resposta], ['Do fim da sua fala até ela falar', t.ateFalar]];
  $('lat').innerHTML = `<h4>Tempos do último turno (${t.modo === 'openai' ? 'IA ao vivo' : 'demonstração'})</h4><table>${linhas.map(([a, b]) => `<tr><td>${a}</td><td>${ms(b)}</td></tr>`).join('')}</table>`;
}
$('btnLat').onclick = () => { mostrarLatencia(); $('lat').hidden = !$('lat').hidden; };
$('btnTxt').onclick = () => { $('digitar').hidden = !$('digitar').hidden; if (!$('digitar').hidden) $('txt').focus(); };
$('digitar').onsubmit = e => { e.preventDefault(); const v = $('txt').value.trim(); if (!v || fase !== 'pronto') return; $('txt').value = ''; turno(v); };
mic.onclick = () => { if (fase === 'ouvindo' && pararGravacao) pararGravacao(); else if (fase === 'pronto') { garantirCtx(); turno(); } };

/* ---------- início ---------- */
(async () => {
  const [m] = await Promise.all([decidirModo(), marie.pronto, carregarDicionario()]);
  modo = m === 'openai' ? 'openai' : 'demo';
  elModo.dataset.m = modo;
  elModo.textContent = modo === 'openai' ? 'IA ao vivo' : (m === 'openai-indisponivel' ? 'Servidor da IA fora do ar: demonstração' : 'Demonstração: respostas prontas');
  $('comecar').disabled = false; $('comecar').textContent = 'Começar conversa';
  dicaMic.textContent = 'Toque em Começar';
  window.__conv.pronto = true;
})();
$('comecar').onclick = async () => {
  garantirCtx(); $('inicio').hidden = true;
  if (modo === 'openai') { try { window.__conv.pedidoMic = agora(); stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); window.__conv.micAberto = agora(); } catch (e) { dicaMic.textContent = 'Sem permissão do microfone: use o botão Aa para escrever.'; } }
  fase = 'falando'; mic.disabled = false; mic.className = 'mic ocupado'; dicaMic.textContent = 'A Marie está falando...';
  const t = { modo, inicio: agora(), fimFala: agora(), fala: 'ola' }; turnos.push(t);
  const f = await falaGravada('ola'); historico.push({ role: 'assistant', content: f.js.texto });
  t.ateFalar = Math.round(agora() - t.fimFala); window.__conv.inicioOla = agora();
  await tocar(f.buf, { tl: f.js.visemas, palavras: f.js.palavras, humor: 'feliz', texto: f.js.texto });
  marie.setEstado('neutro', true);
  fase = 'pronto'; mic.className = 'mic'; dicaMic.textContent = 'Toque no microfone para falar';
  if ($('continua').checked) setTimeout(() => turno(), 600);
};
