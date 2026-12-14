/* Conversa ao vivo com a Marie 3D (SPLA) em etapas: microfone -> voz em texto -> resposta curta -> voz da Marie com boca sincronizada.
   Modo "openai": tudo passa pelo servidor-proxy (chaves só no servidor). Modo "demo": reconhecimento de voz do navegador,
   respostas roteirizadas e falas já gravadas com a voz marin. A troca é uma configuração (config.js ou ?modo=). */
import { criarMarie, QUEIXO } from './avatar-video.js?v=lab1';
import { alinhar, carregarDicionario, envelope } from './labios.js';
import { responder, CORRECOES } from './roteiro.js';
import { criarMarieLT, suportaLT } from './leaptalk-player.js?v=lt2';

const Q = new URLSearchParams(location.search), H = new URLSearchParams(location.hash.slice(1));
const CFG = { ...window.MARIE_CFG };
if (Q.get('modo')) CFG.modo = Q.get('modo');
if (Q.get('api')) CFG.api = Q.get('api');
if (H.get('t')) CFG.token = H.get('t');
const $ = id => document.getElementById(id);
const elEstado = $('estado'), elModo = $('modo'), elFalas = $('falas'), elDica = $('dica'), mic = $('mic'), dicaMic = $('dicaMic');
/* O avatar é escolhido depois de saber o modo (início do arquivo): no modo demonstração com as 3 falas LeapTalk, só o vídeo LeapTalk aparece
   (a Marie antiga de formas de boca nem é carregada); nos outros casos, a Marie antiga de sempre. ?leaptalk=0 volta ao comportamento anterior. */
const onEstadoCb = (s, lbl) => { elEstado.dataset.s = s; elEstado.querySelector('b').textContent = lbl; };
let marieImpl = null, ltModo = false;
const marie = new Proxy({}, { get: (_, k) => { const m = marieImpl; if (!m) return k === 'pronto' ? Promise.resolve() : () => {}; const v = m[k]; return typeof v === 'function' ? v.bind(m) : v; } });
const ltLigado = Q.get('leaptalk') !== '0';
let LT = null;
const ltDados = ltLigado ? fetch('falas/leaptalk.json?v=lt2').then(r => r.json()).then(j => { LT = j; return j; }).catch(() => null) : Promise.resolve(null);
window.__marie = marie; const turnos = []; window.__conv = { turnos, get modo() { return modo; }, get fase() { return fase; }, get vel() { return vel; } };
let modo = 'demo', fase = 'inicio', ctx = null, historico = [];
const agora = () => performance.now();
const esc = s => String(s).replace(/[<>&"]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]));
const log = (...a) => console.log('[marie]', ...a);

/* ---------- modo: verifica o servidor ---------- */
async function decidirModo() {
  if (CFG.modo === 'demo' || !CFG.api) return 'demo';
  try {
    const r = await fetch(CFG.api.replace(/\/$/, '') + '/health', { cache: 'no-store', signal: AbortSignal.timeout(4000) });
    const j = await r.json(); if (j.ok && j.modo === 'openai') { window.__conv.servidor = j; return 'openai'; } if (j.ok) return 'openai-indisponivel';
  } catch (e) { log('servidor indisponível', e.message); }
  return CFG.modo === 'openai' ? 'openai-indisponivel' : 'demo';
}
const api = (p, init = {}) => fetch(CFG.api.replace(/\/$/, '') + p, { ...init, headers: { ...(init.headers || {}), 'X-SPLA-Token': CFG.token } });

/* ---------- velocidade da fala (regra da SPLA: A1 75%, A2 e B1 88%, B2 100%; o aluno ajusta e a escolha fica salva) ---------- */
const PADRAO_NIVEL = { A1: .75, A2: .88, B1: .88, B2: 1 };
const DEGRAUS = [.75, .8, .88, .94, 1, 1.1, 1.2];
const LS = { nivel: 'spla.marie.nivel', vel: 'spla.marie.vel' };
const ler = k => { try { return localStorage.getItem(k); } catch { return null; } };
const gravarLS = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
const selNivel = $('nivel');
selNivel.value = PADRAO_NIVEL[ler(LS.nivel)] ? ler(LS.nivel) : (PADRAO_NIVEL[CFG.nivel] ? CFG.nivel : 'A2');
let vel = DEGRAUS.includes(+ler(LS.vel)) ? +ler(LS.vel) : PADRAO_NIVEL[selNivel.value];
function mostrarVel() {
  $('velValor').textContent = vel.toFixed(2).replace('.', ',') + 'x';
  $('velMenos').disabled = vel <= DEGRAUS[0]; $('velMais').disabled = vel >= DEGRAUS.at(-1);
  $('velNormal').classList.toggle('ativo', vel === 1); $('velNormal').setAttribute('aria-pressed', vel === 1);
  if (voz.src) voz.playbackRate = vel;
}
function mudarVel(v) { vel = v; gravarLS(LS.vel, String(v)); mostrarVel(); }
$('velMenos').onclick = () => mudarVel([...DEGRAUS].reverse().find(d => d < vel - .001) ?? DEGRAUS[0]);
$('velMais').onclick = () => mudarVel(DEGRAUS.find(d => d > vel + .001) ?? DEGRAUS.at(-1));
$('velNormal').onclick = () => mudarVel(1);
selNivel.onchange = () => { gravarLS(LS.nivel, selNivel.value); mudarVel(PADRAO_NIVEL[selNivel.value]); };

/* ---------- áudio: elemento de áudio com preservesPitch (fala mais lenta sem mudar o tom da voz) ---------- */
const voz = new Audio(); voz.preload = 'auto';
voz.preservesPitch = true; voz.mozPreservesPitch = true; voz.webkitPreservesPitch = true;
mostrarVel();
function garantirCtx() { if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state === 'suspended') ctx.resume(); return ctx; }
function wav(buf) {
  const n = buf.length, ch = 1, sr = buf.sampleRate, d = buf.getChannelData(0), ab = new ArrayBuffer(44 + n * 2), v = new DataView(ab);
  const s = (o, t) => { for (let i = 0; i < t.length; i++) v.setUint8(o + i, t.charCodeAt(i)); };
  s(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); s(8, 'WAVE'); s(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, ch, true);
  v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); s(36, 'data'); v.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, d[i])) * 32767, true);
  return URL.createObjectURL(new Blob([ab], { type: 'audio/wav' }));
}
const SILENCIO = (() => { const c = new OfflineAudioContext(1, 800, 8000); return wav(c.createBuffer(1, 800, 8000)); })();
function destravarVoz() { voz.src = SILENCIO; voz.play().catch(() => {}); }
async function tocar(buf, { tl, palavras, humor, texto, desloc = 0, legenda = true }) {
  const msg = legenda ? novaFala(palavras.length ? palavras.map(p => p.w) : texto.split(/\s+/)) : elFalas.querySelector('.msg.marie:last-of-type') || novaFala(texto.split(/\s+/));
  const url = wav(buf); voz.pause(); voz.src = url; voz.playbackRate = vel; voz.defaultPlaybackRate = vel;
  voz.preservesPitch = true; voz.mozPreservesPitch = true; voz.webkitPreservesPitch = true;
  let acabou = false, comecou = false;
  const fim = new Promise(ok => { voz.onended = () => { acabou = true; ok(); }; voz.onerror = () => { acabou = true; ok(); }; });
  window.__conv.audioLog = window.__conv.audioLog || [];
  voz.onplaying = () => { if (!comecou) { comecou = true; window.__conv.audioLog.push({ t: agora(), dur: buf.duration, vel, texto }); } };
  if (!desloc) await marie.preparar(humor);
  try { await voz.play(); } catch (e) { log('áudio bloqueado', e.message); acabou = true; }
  const spans = msg.querySelectorAll('.w');
  marie.falar({ env: envelope(buf), tl, humor, palavras, vel, semGestos: desloc > 0, relogio: () => acabou ? null : voz.currentTime,
    onPalavra: i => { i += desloc; for (let k = 0; k < spans.length; k++) { spans[k].classList.toggle('on', k === i); if (k < i) spans[k].classList.add('dito'); } } });
  await fim; URL.revokeObjectURL(url);
  const n = desloc + palavras.length; for (let k = 0; k < Math.min(n, spans.length); k++) { spans[k].classList.remove('on'); spans[k].classList.add('dito'); }
}
/* legendas da chamada: sobem de baixo e param no queixo da Marie */
function limitarFalas() { const ms = elFalas.querySelectorAll('.msg'); for (let i = 0; i < ms.length - 6; i++) ms[i].remove(); }
function novaFala(ws) {
  const el = document.createElement('p'); el.className = 'msg marie';
  el.innerHTML = ws.map(w => `<span class="w">${esc(w)}</span>`).join(' ');
  elFalas.append(el); limitarFalas(); return el;
}
let elAluno = null;
function mostrarAluno(txt, provisorio) {
  if (!txt) { if (elAluno && elAluno.classList.contains('provisorio')) elAluno.remove(); elAluno = null; return; }
  if (!elAluno) { elAluno = document.createElement('p'); elAluno.className = 'msg aluno'; elFalas.append(elAluno); limitarFalas(); }
  elAluno.textContent = txt; elAluno.classList.toggle('provisorio', !!provisorio);
  if (!provisorio) elAluno = null;
}
/* altura do queixo da Marie na tela (o vídeo cobre a tela inteira, recorte centrado a 30% do topo) */
function medirQueixo() {
  if (ltModo && marieImpl) { document.querySelector('.app').style.setProperty('--queixo', marieImpl.queixoPx() + 'px'); return; }
  const W = innerWidth, Hh = innerHeight, vw = 720, vh = 1260, k = Math.max(W / vw, Hh / vh), dh = vh * k;
  const y = (Hh - dh) * .30 + QUEIXO * dh;
  document.querySelector('.app').style.setProperty('--queixo', Math.round(y) + 'px');
}
medirQueixo(); addEventListener('resize', medirQueixo);

/* ---------- falas gravadas (demo e saudação) ---------- */
const cacheFala = {};
async function falaGravada(id) {
  if (!cacheFala[id]) cacheFala[id] = (async () => {
    const [ab, js] = await Promise.all([fetch(`falas/${id}.mp3`).then(r => r.arrayBuffer()), fetch(`falas/${id}.visemas.json`).then(r => r.json())]);
    return { buf: await garantirCtx().decodeAudioData(ab), js };
  })();
  return cacheFala[id];
}

/* ---------- LeapTalk: 3 falas pré-geradas, vídeo único da Marie (voz Emma) ----------
   Fluxo do modo demonstração: saudação (fala 1), 1ª resposta do aluno -> fala 2, 2ª resposta -> fala 3, e então o fim da demo
   (a Marie fica no último quadro do vídeo, com um aviso), em vez de trocar para outro avatar. Sempre a 1,0x. */
let ltProx = 1;
async function falarLT(n) {
  const d = LT['lt' + n], palavras = d.palavras;
  const msg = novaFala(palavras.map(p => p.w)), spans = msg.querySelectorAll('.w'); let ult = -1;
  const r = await marie.tocar(n, { onTempo: t => {
    let i = -1; for (let k = 0; k < palavras.length; k++) if (t >= palavras[k].a) i = k;
    if (i === ult) return; ult = i;
    for (let k = 0; k < spans.length; k++) { spans[k].classList.toggle('on', k === i && t < 1e8); if (k < i || t >= 1e8) spans[k].classList.add('dito'); }
  } });
  if (!r) msg.remove();
  return r;
}
const notaFim = document.createElement('div'); notaFim.className = 'notaFim'; notaFim.hidden = true;
notaFim.innerHTML = '<b>Demo: só 3 falas geradas por enquanto.</b><span>A conversa completa com esta Marie ainda não está ligada.</span><button type="button" id="ltDeNovo">Ver a demo de novo</button>';
$('dicaMic').before(notaFim);
function prontoLT(msg) { fase = 'pronto'; mic.disabled = false; mic.className = 'bt mic'; dicaMic.textContent = msg || 'Toque no microfone para falar'; }
function fimDemoLT() {
  fase = 'fim'; mic.disabled = true; mic.className = 'bt mic ocupado'; $('digitar').hidden = true; dicaMic.textContent = ''; notaFim.hidden = false; marie.setEstado('neutro');
}
async function comecarLT() {
  fase = 'falando'; mic.disabled = false; mic.className = 'bt mic ocupado'; dicaMic.textContent = 'A Marie está falando...';
  const t = { modo, lt: true, inicio: agora(), fimFala: agora(), fala: 'lt1' }; turnos.push(t); t.ateFalar = 0;
  const r = await falarLT(1); t.leaptalk = r;
  if (!r) { prontoLT('Não consegui tocar o vídeo. Toque no microfone para tentar de novo.'); ltProx = 1; return; }
  ltProx = 2; prontoLT();
  if ($('continua').checked) setTimeout(() => turno(), 600);
}
$('ltDeNovo') && ($('ltDeNovo').onclick = () => {
  notaFim.hidden = true; elFalas.innerHTML = ''; elDica.hidden = true; elAluno = null; marie.reiniciar(); ltProx = 1; inicioChamada = agora(); comecarLT();
});
async function turnoLT(textoDigitado) {
  if (fase !== 'pronto') return;
  const t = { modo, lt: true, inicio: agora() }; turnos.push(t);
  elDica.hidden = true;
  let texto = textoDigitado || null;
  if (!texto) {
    fase = 'ouvindo'; marie.setEstado('ouvindo'); mostrarAluno('', false); mic.className = 'bt mic ouvindo'; dicaMic.textContent = 'Ouvindo... toque para enviar';
    texto = await ouvirNavegador(t);
    if (texto === null && !(window.SpeechRecognition || window.webkitSpeechRecognition)) { $('digitar').hidden = false; marie.setEstado('neutro'); prontoLT('Este navegador não reconhece voz: escreva em inglês.'); return; }
  } else t.fimFala = agora();
  if (!texto) { mostrarAluno('', false); marie.setEstado('neutro'); prontoLT('Não ouvi nada. Toque no microfone e fale, ou escreva em inglês.'); return; }
  mostrarAluno(texto, false); t.aluno = texto;
  fase = 'pensando'; marie.setEstado('pensativo'); mic.className = 'bt mic ocupado'; dicaMic.textContent = 'A Marie está pensando...';
  await new Promise(r => setTimeout(r, 700));
  const n = ltProx; fase = 'falando'; dicaMic.textContent = 'A Marie está falando...'; t.fala = 'lt' + n; t.ateFalar = Math.round(agora() - (t.fimFala || t.inicio));
  const r = await falarLT(n); t.leaptalk = r;
  if (!r) { prontoLT('Não consegui tocar o vídeo. Toque no microfone para tentar de novo.'); return; }
  ltProx = n + 1; marie.setEstado('neutro');
  if (ltProx > 3) { fimDemoLT(); return; }
  prontoLT();
  if ($('continua').checked && !textoDigitado) setTimeout(() => turno(), 700);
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

/* ---------- um turno completo ---------- */
async function turno(textoDigitado) {
  if (ltModo) return turnoLT(textoDigitado);
  if (fase !== 'pronto') return;
  const t = { modo, inicio: agora() }; turnos.push(t);
  elDica.hidden = true;
  let texto = textoDigitado || null, audioTurno = null;
  if (!texto) {
    fase = 'ouvindo'; marie.setEstado('ouvindo'); mostrarAluno('', false); mic.className = 'bt mic ouvindo'; dicaMic.textContent = 'Ouvindo... toque para enviar';
    if (modo === 'openai') {
      const blob = await gravar(t);
      fase = 'pensando'; marie.setEstado('pensativo'); mic.className = 'bt mic ocupado'; dicaMic.textContent = 'A Marie está pensando...';
      audioTurno = blob; texto = '';
    } else {
      texto = await ouvirNavegador(t);
      if (texto === null && !(window.SpeechRecognition || window.webkitSpeechRecognition)) { $('digitar').hidden = false; dicaMic.textContent = 'Este navegador não reconhece voz: escreva em inglês.'; }
      t.stt = 0;
    }
  } else { t.fimFala = agora(); t.stt = 0; }
  fase = 'pensando'; marie.setEstado('pensativo'); mic.className = 'bt mic ocupado'; dicaMic.textContent = 'A Marie está pensando...';
  if (audioTurno) mostrarAluno('...', true); else mostrarAluno(texto || '(não ouvi nada)', false); t.aluno = texto;
  let resp;
  try {
    if (modo === 'openai') {
      const a = agora(); let r;
      if (audioTurno) {   // um só pedido: transcrição + resposta (menos uma ida e volta pela rede)
        const b64 = await new Promise((ok, erro) => { const fr = new FileReader(); fr.onload = () => ok(String(fr.result).split(',')[1] || ''); fr.onerror = erro; fr.readAsDataURL(audioTurno); });
        r = await api('/api/turno', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ audio: b64, tipo: audioTurno.type, historico, nivel: selNivel.value }) });
      } else r = await api('/api/reply', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ texto: texto || '', historico, nivel: selNivel.value }) });
      const j = await r.json(); t.resposta = Math.round(agora() - a); t.respostaServidor = j.ms; t.stt = j.msStt ?? 0; t.sttServidor = j.msStt;
      if (!r.ok || !j.reply) throw new Error(j.erro || 'sem resposta');
      if (audioTurno) { texto = j.texto || ''; mostrarAluno(texto || '(não ouvi nada)', false); t.aluno = texto; }
      historico.push({ role: 'user', content: texto || '[silence]' }, { role: 'assistant', content: j.reply }); historico = historico.slice(-20);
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
  if (resp.correcao && resp.correcao.right) { elDica.innerHTML = `<s>${esc(resp.correcao.wrong || '')}</s> → <b>${esc(resp.correcao.right)}</b>${resp.correcao.dica ? `<span class="porque">${esc(resp.correcao.dica)}</span>` : ''}`; elDica.hidden = false; }
  fase = 'falando'; mic.className = 'bt mic ocupado'; dicaMic.textContent = 'A Marie está falando...';
  t.ateFalar = Math.round(agora() - t.fimFala); t.marie = resp.texto; t.humor = resp.humor;
  window.__conv.inicioAudio = agora();
  const todas = resp.partes ? resp.partes.join(' ').split(/\s+/) : (resp.palavras.length ? resp.palavras.map(p => p.w) : resp.texto.split(/\s+/));
  novaFala(todas);
  const humorFala = resp.correcao && resp.correcao.right ? 'corrigindo' : (resp.humor || 'neutro');
  await tocar(resp.buf, { ...resp, humor: humorFala, legenda: false });
  let dur = resp.buf.duration;
  if (resp.resto) { try { const r2 = await resp.resto; window.__conv.inicioAudio2 = agora(); await tocar(r2.buf, { tl: r2.tl, palavras: r2.palavras, humor: humorFala, texto: r2.texto, desloc: resp.palavras.length, legenda: false }); dur += r2.buf.duration; } catch (e) { log('2ª parte falhou', e.message); } }
  t.duracaoResposta = Math.round(dur * 1000 / vel);
  marie.setEstado(resp.humor === 'feliz' || resp.humor === 'incentivando' ? resp.humor : 'neutro', true);
  setTimeout(() => marie.setEstado('neutro', true), 1200);
  log('turno', JSON.stringify(t)); mostrarLatencia();
  fase = 'pronto'; mic.className = 'bt mic'; dicaMic.textContent = 'Toque no microfone para falar';
  if ($('continua').checked && !textoDigitado) setTimeout(() => turno(), 700);
}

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
$('btnMais').onclick = () => { const m = $('menu'); m.hidden = !m.hidden; $('btnMais').setAttribute('aria-expanded', !m.hidden); };
let avisoT = 0;
function aviso(txt) { const a = $('aviso'); a.textContent = txt; a.hidden = false; clearTimeout(avisoT); avisoT = setTimeout(() => a.hidden = true, 3200); }
$('btnCam').onclick = () => aviso('A câmera fica desligada nesta versão: a Marie só ouve a sua voz.');
let inicioChamada = 0;
setInterval(() => { if (!inicioChamada) return; const s = Math.floor((agora() - inicioChamada) / 1000); $('tempo').textContent = String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); }, 1000);
$('btnTxt').onclick = () => { $('digitar').hidden = !$('digitar').hidden; if (!$('digitar').hidden) $('txt').focus(); };
$('digitar').onsubmit = e => { e.preventDefault(); const v = $('txt').value.trim(); if (!v || fase !== 'pronto') return; $('txt').value = ''; turno(v); };
mic.onclick = () => { if (fase === 'ouvindo' && pararGravacao) pararGravacao(); else if (fase === 'pronto') { garantirCtx(); turno(); } };

/* ---------- início ---------- */
(async () => {
  const [m] = await Promise.all([decidirModo(), carregarDicionario(), ltDados]);
  modo = m === 'openai' ? 'openai' : 'demo';
  ltModo = modo === 'demo' && !!LT && LT.lt1 && LT.lt2 && LT.lt3 && suportaLT();
  marieImpl = ltModo ? criarMarieLT($('cena'), { onEstado: onEstadoCb }) : criarMarie($('cena'), { onEstado: onEstadoCb });
  if (ltModo) { document.querySelector('.app').classList.add('lt-on'); medirQueixo(); $('avisoDemo').innerHTML = '<b>Modo demonstração.</b> Esta versão tem só 3 falas da Marie geradas por enquanto (a Marie fala e pisca de verdade). Responda em inglês, falando ou escrevendo, para ouvir a próxima.'; }
  await marieImpl.pronto;
  elModo.dataset.m = modo;
  elModo.textContent = modo === 'openai' ? 'IA ao vivo' : (m === 'openai-indisponivel' ? 'IA ainda desligada: modo demonstração' : 'Modo demonstração');
  if (modo !== 'openai') $('avisoDemo').hidden = false;
  $('comecar').disabled = false; $('comecar').textContent = 'Começar conversa';
  dicaMic.textContent = 'Toque em Começar';
  window.__conv.pronto = true;
})();
$('comecar').onclick = async () => {
  garantirCtx(); destravarVoz(); $('inicio').hidden = true; inicioChamada = agora();
  if (ltModo) { comecarLT(); return; }
  if (modo === 'openai') { try { window.__conv.pedidoMic = agora(); stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); window.__conv.micAberto = agora(); } catch (e) { dicaMic.textContent = 'Sem permissão do microfone: use o botão Aa para escrever.'; } }
  fase = 'falando'; mic.disabled = false; mic.className = 'bt mic ocupado'; dicaMic.textContent = 'A Marie está falando...';
  const t = { modo, inicio: agora(), fimFala: agora(), fala: 'ola' }; turnos.push(t);
  const f = await falaGravada('ola'); historico.push({ role: 'assistant', content: f.js.texto });
  t.ateFalar = Math.round(agora() - t.fimFala); window.__conv.inicioOla = agora();
  await tocar(f.buf, { tl: f.js.visemas, palavras: f.js.palavras, humor: 'feliz', texto: f.js.texto });
  marie.setEstado('neutro', true);
  fase = 'pronto'; mic.className = 'bt mic'; dicaMic.textContent = 'Toque no microfone para falar';
  if ($('continua').checked) setTimeout(() => turno(), 600);
};
