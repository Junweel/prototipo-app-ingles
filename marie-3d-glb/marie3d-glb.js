/* Marie 3D (GLB) · visemas por tempo de fonema, piscar, respiração, gestos e estados de conversa.
   Método animacao-personagem-2d aplicado ao 3D: poses-chave por estado, transições sempre suaves
   (molas amortecidas), antecipação e leve overshoot nos gestos, personagem sempre vivo (respira,
   pisca, micro movimentos de cabeça). Tudo gratuito e no aparelho: three.js local, sem API paga. */
import * as THREE from 'three';
import { GLTFLoader } from './vendor/loaders/GLTFLoader.js';
import { RoomEnvironment } from './vendor/environments/RoomEnvironment.js';

const Q = new URLSearchParams(location.search);
const RENDER = Q.has('render');           // modo quadro a quadro (gravação determinística do mp4)
const DEBUG = Q.get('debug') === '1';
if (RENDER) document.body.classList.add('render');

/* ---------- aleatório com semente (gravação repetível) ---------- */
let seed = 20261207;
function rnd() { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

/* ---------- cena ---------- */
const canvas = document.getElementById('cena');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: RENDER });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 1.1;
const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.55;
const camera = new THREE.PerspectiveCamera(26, 1, 0.05, 30);
scene.add(new THREE.HemisphereLight(0xfff6ec, 0x3a4560, 1.1));
const key = new THREE.DirectionalLight(0xfff0e0, 1.9); key.position.set(1.3, 2.4, 2.6); scene.add(key);
const fill = new THREE.DirectionalLight(0xe6eeff, 1.0); fill.position.set(-2, 1.4, 1.8); scene.add(fill);
const rim = new THREE.DirectionalLight(0x9fc0ff, 1.6); rim.position.set(-1.4, 2.2, -2.2); scene.add(rim);

function resize() {
  const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h;
  const portrait = h > w;
  const visH = portrait ? 1.0 : 0.70;               // altura visível no plano da Marie (m)
  const d = (visH / 2) / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const ty = portrait ? 1.27 : 1.36;                  // no retrato, rosto no terço de cima
  camera.position.set(0, ty + 0.05, d); camera.lookAt(0, ty, 0); camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();

/* ---------- estado do rosto ---------- */
const morphMeshes = [];   // {mesh, dict}
const target = {};        // pesos alvo por nome
const cur = {};           // pesos atuais
const manual = {};        // sobreposição do painel de debug
const VIS = ['sil', 'PP', 'FF', 'TH', 'DD', 'kk', 'CH', 'SS', 'nn', 'RR', 'aa', 'E', 'I', 'O', 'U'].map(v => 'viseme_' + v);
const EXPR = ['mouthSmileLeft', 'mouthSmileRight', 'browInnerUp', 'browDownLeft', 'browDownRight', 'browOuterUpLeft', 'browOuterUpRight', 'mouthFrownLeft', 'mouthFrownRight', 'mouthPucker', 'mouthClose', 'jawOpen'];

/* Poses-chave por estado (rosto + cabeça). Valores contidos para não ficar caricato. */
const ESTADOS = {
  ouvindo:      { lbl: 'Ouvindo',      f: { mouthSmileLeft: .22, mouthSmileRight: .22, browInnerUp: .12 }, head: [ .02, -.03,  .07], once: ['inclinar_cabeca'] },
  pensando:     { lbl: 'Pensando',     f: { browDownLeft: .35, browOuterUpRight: .45, mouthPucker: .18, mouthSmileRight: .08 }, head: [-.05, .10, -.05] },
  falando:      { lbl: 'Falando',      f: { mouthSmileLeft: .18, mouthSmileRight: .18, browInnerUp: .06 }, head: [0, 0, 0] },
  feliz:        { lbl: 'Feliz · elogio', f: { mouthSmileLeft: .78, mouthSmileRight: .78, browInnerUp: .22, browOuterUpLeft: .15, browOuterUpRight: .15 }, head: [.02, 0, .04], once: ['aceno_cabeca'] },
  corrigindo:   { lbl: 'Corrigindo com gentileza', f: { mouthSmileLeft: .26, mouthSmileRight: .26, browInnerUp: .40 }, head: [.04, -.04, .06], once: ['gesto_mao_aberta'] },
  surpresa:     { lbl: 'Surpresa',     f: { browInnerUp: .80, browOuterUpLeft: .70, browOuterUpRight: .70, jawOpen: .16, mouthSmileLeft: .12, mouthSmileRight: .12 }, head: [-.07, 0, 0], antic: true },
  incentivando: { lbl: 'Incentivando', f: { mouthSmileLeft: .55, mouthSmileRight: .55, browOuterUpLeft: .22, browOuterUpRight: .22, browInnerUp: .1 }, head: [.03, .03, .03], once: ['aceno_cabeca', 'gesto_mao_aberta'] },
};
let estado = 'ouvindo';

/* ---------- molas (transições suaves com leve overshoot) ---------- */
function mola(k = 60, c = 13) { return { x: 0, v: 0, t: 0, k, c, step(dt) { this.v += ((this.t - this.x) * this.k - this.v * this.c) * dt; this.x += this.v * dt; return this.x; } }; }
const headM = [mola(55, 11), mola(55, 11), mola(55, 11)]; // pitch, yaw, roll (overshoot leve)

/* ---------- carregar modelo ---------- */
let mixer, headBone, headRest, neckBone, clips = {}, actions = {};
const elCarr = document.getElementById('carregando');
new GLTFLoader().load('modelo/marie_v4_visemas.glb', g => {
  const root = g.scene; scene.add(root);
  root.traverse(o => {
    if (o.isMesh) {
      o.frustumCulled = false;
      if (o.morphTargetDictionary) morphMeshes.push({ mesh: o, dict: o.morphTargetDictionary });
      if (o.material && /boca|Marie_body|lingua|dentes/.test(o.name + (o.parent ? o.parent.name : ''))) o.material.side = THREE.DoubleSide; // cobre as frestas nos cantos da boca
    }
    if (o.isBone && o.name === 'mixamorigHead') headBone = o;
    if (o.isBone && o.name === 'mixamorigNeck') neckBone = o;
  });
  if (headBone) headRest = headBone.quaternion.clone();
  for (const n of [...VIS, ...EXPR, 'eyeBlinkLeft', 'eyeBlinkRight']) { target[n] = 0; cur[n] = 0; }
  mixer = new THREE.AnimationMixer(root);
  for (const c of g.animations) clips[c.name] = c;
  if (clips.idle_respirar) { const a = mixer.clipAction(clips.idle_respirar); a.setLoop(THREE.LoopRepeat); a.play(); actions.idle = a; }
  for (const n of ['aceno_cabeca', 'inclinar_cabeca', 'gesto_mao_aberta']) {
    if (!clips[n]) continue;
    const add = THREE.AnimationUtils.makeClipAdditive(clips[n].clone(), 0);
    const a = mixer.clipAction(add); a.blendMode = THREE.AdditiveAnimationBlendMode; a.setLoop(THREE.LoopOnce); a.clampWhenFinished = false; actions[n] = a;
  }
  elCarr.remove();
  document.getElementById('falar').disabled = false;
  document.getElementById('voz-nav').disabled = !('speechSynthesis' in window);
  setEstado('ouvindo', true);
  if (DEBUG) montarDebug();
  const bb = new THREE.Box3().setFromObject(root);
  window.__marie = { ready: true, bbox: [bb.min.toArray(), bb.max.toArray()], cam: camera.position.toArray(), head: headBone ? headBone.getWorldPosition(new THREE.Vector3()).toArray() : null, morphs: Object.keys(target), clips: Object.keys(clips) };
  if (!RENDER) { last = performance.now(); requestAnimationFrame(loop); if (Q.has('auto')) roteiro(0); } else render();
}, undefined, e => { elCarr.textContent = 'Não foi possível carregar o modelo 3D.'; console.error(e); });

function gesto(n, w = 1) { const a = actions[n]; if (!a) return; a.reset(); a.setEffectiveWeight(w); a.fadeIn(.18); a.play(); }

/* ---------- estados ---------- */
const elEstado = document.getElementById('estado');
const chips = document.getElementById('chips');
for (const [k, v] of Object.entries(ESTADOS)) {
  if (k === 'falando') continue;
  const b = document.createElement('button'); b.className = 'chip'; b.textContent = v.lbl.split(' · ')[0]; b.dataset.s = k; b.setAttribute('aria-pressed', 'false');
  b.onclick = () => { pararFala(); setEstado(k); }; chips.appendChild(b);
}
let antic = 0;
function setEstado(s, silencioso) {
  estado = s; const E = ESTADOS[s];
  elEstado.dataset.s = s; elEstado.querySelector('span').textContent = E.lbl;
  for (const b of chips.children) b.setAttribute('aria-pressed', String(b.dataset.s === s));
  for (const n of EXPR) target[n] = E.f[n] || 0;
  if (E.antic) { antic = .14; for (const n of ['browInnerUp', 'browOuterUpLeft', 'browOuterUpRight']) target[n] = 0; } // antecipação: sobrancelha desce um instante antes de subir
  E.head.forEach((h, i) => headM[i].t = h);
  if (!silencioso && E.once) E.once.forEach((n, i) => i ? agendar(.55 * i, () => gesto(n)) : gesto(n));
}

/* ---------- agenda simples ligada ao relógio da cena ---------- */
let T = 0; const fila = [];
function agendar(dt, fn) { fila.push({ t: T + dt, fn }); }

/* ---------- fala: visemas por tempo de fonema ---------- */
const elLeg = document.getElementById('legenda');
let fala = null; // {tl, palavras, t0, audio, dur, eventos}
let timeline = null;
fetch('audio/marie-linha.visemas.json').then(r => r.json()).then(j => timeline = j);
const audio = new Audio('audio/marie-linha.mp3'); audio.preload = 'auto';

function montarLegenda(palavras) {
  elLeg.innerHTML = palavras.map((p, i) => `<span class="w" data-i="${i}">${p.w}</span>`).join(' ');
}
function falar(usarAudio = true) {
  if (!timeline) return;
  pararFala();
  setEstado('falando', true);
  const dur = timeline.palavras.at(-1).b + .25;
  fala = { tl: timeline.visemas, palavras: timeline.palavras, t0: T, dur, audio: null, feitos: new Set() };
  montarLegenda(timeline.palavras);
  if (usarAudio && !RENDER) { audio.currentTime = 0; audio.play().then(() => { if (fala) fala.audio = audio; }).catch(() => {}); }
}
function pararFala() { if (fala) { fala = null; audio.pause(); } if (synthFala) { speechSynthesis.cancel(); synthFala = null; } }
/* gestos e ênfases ancorados em palavras da frase (como um ator faria) */
const MARCAS = { 'English': 'brow', 'SPLA.': 'brow', 'So,': 'gesto_mao_aberta', 'today?': 'brow', 'Take': 'inclinar_cabeca', 'no': 'aceno_cabeca', 'Hi!': 'brow' };
let browPulse = 0;
function tempoFala() { if (!fala) return 0; return fala.audio && !fala.audio.paused ? fala.audio.currentTime : T - fala.t0; }

function visemasEm(tl, t) {
  const w = {};
  for (const e of tl) {
    if (t < e.t - .07 || t > e.t + e.d + .1) continue;
    const a = ss(e.t - .07, e.t + .02, t) * (1 - ss(e.t + e.d - .01, e.t + e.d + .1, t));
    const k = 'viseme_' + e.v; w[k] = Math.max(w[k] || 0, a);
  }
  return w;
}

/* ---------- voz do navegador (experimental, gratuita): eventos de fronteira de palavra ---------- */
let synthFala = null;
const LETRA = { a: 'aa', e: 'E', i: 'I', o: 'O', u: 'U', y: 'I', b: 'PP', p: 'PP', m: 'PP', f: 'FF', v: 'FF', t: 'DD', d: 'DD', k: 'kk', c: 'kk', g: 'kk', q: 'kk', s: 'SS', z: 'SS', x: 'SS', n: 'nn', l: 'nn', r: 'RR', w: 'U', j: 'CH', h: 'kk' };
function vozNavegador() {
  if (!timeline || !('speechSynthesis' in window)) return;
  pararFala(); setEstado('falando', true);
  const u = new SpeechSynthesisUtterance(timeline.texto); u.lang = 'en-US'; u.rate = .95;
  const tl = []; synthFala = { tl, t0: T };
  u.onboundary = ev => {
    if (ev.name && ev.name !== 'word') return;
    const pal = timeline.texto.slice(ev.charIndex).split(/\s+/)[0].toLowerCase().replace(/[^a-z']/g, '');
    let t = T - synthFala.t0;
    for (let i = 0; i < pal.length; i++) {
      let v = LETRA[pal[i]]; if (pal.slice(i, i + 2) === 'th') { v = 'TH'; i++; } else if (pal.slice(i, i + 2) === 'sh' || pal.slice(i, i + 2) === 'ch') { v = 'CH'; i++; }
      if (!v) continue; const d = 'aeiou'.includes(pal[i]) ? .085 : .06; tl.push({ t, d, v }); t += d;
    }
  };
  u.onend = () => { synthFala = null; setEstado('ouvindo'); };
  speechSynthesis.speak(u);
}

/* ---------- piscar (aleatório, às vezes duplo) ---------- */
let proxPiscar = 1.2, piscarT = -1, duplo = false;
function piscar(dt) {
  if (piscarT < 0 && T >= proxPiscar) { piscarT = 0; duplo = rnd() < .18; }
  let b = 0;
  if (piscarT >= 0) {
    piscarT += dt; const d = .16; const x = piscarT / d;
    b = x < .4 ? ss(0, .4, x) : 1 - ss(.4, 1, x);
    if (piscarT > d) { piscarT = duplo ? -0.0001 : -1; if (duplo) { duplo = false; proxPiscar = T + .12; piscarT = -1; } else proxPiscar = T + 2.2 + rnd() * 3.4; }
  }
  return b;
}

/* ---------- laço ---------- */
const qOff = new THREE.Quaternion(), eOff = new THREE.Euler();
function passo(dt) {
  T += dt;
  for (let i = fila.length - 1; i >= 0; i--) if (fila[i].t <= T) { const f = fila.splice(i, 1)[0]; f.fn(); }
  if (antic > 0) { antic -= dt; if (antic <= 0) { const E = ESTADOS[estado]; for (const n of ['browInnerUp', 'browOuterUpLeft', 'browOuterUpRight']) target[n] = E.f[n] || 0; } else { target.browDownLeft = target.browDownRight = .2; } }
  else if (estado === 'surpresa') { target.browDownLeft = target.browDownRight = 0; }

  // fala
  let vis = {}; let falandoAgora = false;
  if (fala) {
    const t = tempoFala();
    vis = visemasEm(fala.tl, t); falandoAgora = true;
    const spans = elLeg.children;
    fala.palavras.forEach((p, i) => {
      const on = t >= p.a - .02 && t <= p.b + .05; spans[i]?.classList.toggle('on', on); if (t > p.b) spans[i]?.classList.add('dito');
      if (t >= p.a && !fala.feitos.has(i)) { fala.feitos.add(i); const m = MARCAS[p.w]; if (m === 'brow') browPulse = 1; else if (m) gesto(m, m === 'gesto_mao_aberta' ? .9 : .7); }
    });
    if (t > fala.dur) { fala = null; agendar(.3, () => { if (!fala) { elLeg.innerHTML = ''; setEstado('ouvindo'); } }); }
  } else if (synthFala) { vis = visemasEm(synthFala.tl, T - synthFala.t0); falandoAgora = true; }
  for (const n of VIS) target[n] = (vis[n] || 0) * .92;
  let visTot = 0; for (const n of VIS) visTot += vis[n] || 0;

  // ênfase de sobrancelha em palavras-chave
  browPulse = Math.max(0, browPulse - dt * 2.2);
  const bp = Math.sin(clamp(browPulse) * Math.PI) * .35;

  // piscar
  const b = piscar(dt);

  // aplicar molas nos pesos
  for (const n in target) {
    let tv = target[n];
    if (n === 'browInnerUp') tv = clamp(tv + bp);
    if (n.startsWith('mouthSmile')) tv *= 1 - .45 * clamp(visTot);
    if (n === 'eyeBlinkLeft' || n === 'eyeBlinkRight') tv = b;
    if (manual[n] != null) tv = manual[n];
    const k = n.startsWith('viseme_') ? 30 : n.startsWith('eyeBlink') ? 60 : 7;
    cur[n] += (tv - cur[n]) * (1 - Math.exp(-dt * k));
  }
  for (const { mesh, dict } of morphMeshes) for (const n in dict) if (n in cur) mesh.morphTargetInfluences[dict[n]] = cur[n];

  // corpo
  if (headBone) headBone.quaternion.copy(headRest);
  mixer.update(dt);
  // cabeça: pose do estado (mola) + micro movimento + leve acento na fala
  const h = headM.map(m => m.step(dt));
  const vivo = [Math.sin(T * .7) * .012 + Math.sin(T * 1.9) * .006, Math.sin(T * .45 + 1) * .018, Math.sin(T * .6 + 2) * .01];
  const acento = falandoAgora ? clamp(visTot) * .02 : 0;
  if (headBone) { eOff.set(h[0] + vivo[0] + acento, h[1] + vivo[1], h[2] + vivo[2]); qOff.setFromEuler(eOff); headBone.quaternion.multiply(qOff); }
}
let last = 0;
function loop(now) { const dt = Math.min(.05, (now - last) / 1000); last = now; passo(dt); render(); requestAnimationFrame(loop); }
function render() { renderer.render(scene, camera); }

/* ---------- roteiro de demonstração (também usado para gravar o mp4) ---------- */
const ROTEIRO = [[0, 'ouvindo'], [2.4, 'pensando'], [4.6, 'feliz'], [6.8, 'surpresa'], [8.6, 'corrigindo'], [10.8, 'incentivando'], [13.2, 'falar']];
const FALA_INICIO = 13.2;
function roteiro(t0) { for (const [t, s] of ROTEIRO) agendar(t - t0, () => s === 'falar' ? falar(!RENDER) : setEstado(s)); }
if (RENDER) {
  let started = false;
  window.__quadro = (tAbs) => { // avança a cena até tAbs (s) em passos fixos e desenha
    if (!mixer) return false;
    if (!started) { started = true; roteiro(0); }
    while (T < tAbs - 1e-6) passo(Math.min(1 / 60, tAbs - T));
    render(); return true;
  };
  window.__falaInicio = FALA_INICIO;
}

/* ---------- botões ---------- */
document.getElementById('falar').onclick = () => falar(true);
document.getElementById('voz-nav').onclick = vozNavegador;

/* ---------- painel de debug (?debug=1) ---------- */
function montarDebug() {
  const el = document.getElementById('debug'); el.hidden = false;
  let h = '<h4 class="dbg-tit" title="Toque para recolher ou abrir">Marie 3D · debug ▾</h4><div class="dbg-corpo"><div>';
  for (const n of ['aceno_cabeca', 'inclinar_cabeca', 'gesto_mao_aberta']) h += `<button data-g="${n}">${n}</button>`;
  h += '</div><h4>Morphs (arraste para fixar; duplo clique solta)</h4>';
  for (const n of [...VIS, ...EXPR, 'eyeBlinkLeft', 'eyeBlinkRight']) h += `<label title="${n}"><span>${n.replace('viseme_', 'v·')}</span><input type="range" min="0" max="1" step="0.01" value="0" data-m="${n}"><output>auto</output></label>`;
  h += '</div>';
  el.innerHTML = h;
  el.querySelector('.dbg-tit').onclick = () => el.classList.toggle('min');
  el.querySelectorAll('[data-g]').forEach(b => b.onclick = () => gesto(b.dataset.g));
  el.querySelectorAll('[data-m]').forEach(r => {
    r.oninput = () => { manual[r.dataset.m] = +r.value; r.nextElementSibling.textContent = (+r.value).toFixed(2); };
    r.ondblclick = () => { delete manual[r.dataset.m]; r.nextElementSibling.textContent = 'auto'; };
  });
}
