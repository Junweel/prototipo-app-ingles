/* Motor da Marie 3D (GLB v4): 15 visemas, sobrancelhas, gestos, respiração e piscar.
   Biblioteca de estados (método animacao-personagem-2d): neutro, feliz, incentivando, pensativo,
   surpreso, ouvindo, falando, corrigindo, piscando. Transições sempre suaves (molas), antecipação
   na surpresa, personagem sempre vivo. Roda no aparelho, three.js local. */
import * as THREE from 'three';
import { GLTFLoader } from './vendor/loaders/GLTFLoader.js';
import { RoomEnvironment } from './vendor/environments/RoomEnvironment.js';

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const VIS = ['sil', 'PP', 'FF', 'TH', 'DD', 'kk', 'CH', 'SS', 'nn', 'RR', 'aa', 'E', 'I', 'O', 'U'].map(v => 'viseme_' + v);
const EXPR = ['mouthSmileLeft', 'mouthSmileRight', 'browInnerUp', 'browDownLeft', 'browDownRight', 'browOuterUpLeft', 'browOuterUpRight', 'mouthFrownLeft', 'mouthFrownRight', 'mouthPucker', 'mouthClose', 'jawOpen'];
const sm = (a) => ({ mouthSmileLeft: a, mouthSmileRight: a });

export const ESTADOS = {
  neutro:       { lbl: 'Neutra',       f: { ...sm(.16) }, head: [0, 0, 0] },
  ouvindo:      { lbl: 'Ouvindo',      f: { ...sm(.22), browInnerUp: .14 }, head: [.03, -.03, .07], once: ['inclinar_cabeca'] },
  pensativo:    { lbl: 'Pensando',     f: { browDownLeft: .35, browOuterUpRight: .45, mouthPucker: .16, mouthSmileRight: .08 }, head: [-.05, .10, -.05] },
  falando:      { lbl: 'Falando',      f: { ...sm(.18), browInnerUp: .06 }, head: [0, 0, 0] },
  feliz:        { lbl: 'Feliz',        f: { ...sm(.78), browInnerUp: .22, browOuterUpLeft: .15, browOuterUpRight: .15 }, head: [.02, 0, .04], once: ['aceno_cabeca'] },
  incentivando: { lbl: 'Incentivando', f: { ...sm(.55), browOuterUpLeft: .22, browOuterUpRight: .22, browInnerUp: .1 }, head: [.03, .03, .03], once: ['aceno_cabeca'] },
  corrigindo:   { lbl: 'Corrigindo com gentileza', f: { ...sm(.26), browInnerUp: .40 }, head: [.04, -.04, .06], once: ['gesto_mao_aberta'] },
  surpreso:     { lbl: 'Surpresa',     f: { browInnerUp: .80, browOuterUpLeft: .70, browOuterUpRight: .70, jawOpen: .16, ...sm(.12) }, head: [-.07, 0, 0], antic: true },
  piscando:     { lbl: 'Piscando',     f: { ...sm(.2) }, head: [0, 0, 0], piscar: true },
};
/* Humor da resposta aplicado por cima da fala (rosto mais leve para não brigar com a boca) */
const HUMOR_FALA = {
  neutro: {}, feliz: { ...sm(.42), browInnerUp: .18 }, incentivando: { ...sm(.34), browOuterUpLeft: .16, browOuterUpRight: .16 },
  corrigindo: { ...sm(.18), browInnerUp: .32 }, surpreso: { browInnerUp: .55, browOuterUpLeft: .45, browOuterUpRight: .45 }, pensativo: { browDownLeft: .2, browOuterUpRight: .25 },
};

export function criarMarie(canvas, { glb = 'modelo/marie_v4_visemas.glb', onEstado } = {}) {
  let rndS = 20261208; const rnd = () => { rndS = rndS + 0x6D2B79F5 | 0; let t = Math.imul(rndS ^ rndS >>> 15, 1 | rndS); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.1;
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.55;
  const camera = new THREE.PerspectiveCamera(26, 1, 0.05, 30);
  scene.add(new THREE.HemisphereLight(0xfff6ec, 0x3a4560, 1.1));
  const key = new THREE.DirectionalLight(0xfff0e0, 1.9); key.position.set(1.3, 2.4, 2.6); scene.add(key);
  const fill = new THREE.DirectionalLight(0xe6eeff, 1.0); fill.position.set(-2, 1.4, 1.8); scene.add(fill);
  const rim = new THREE.DirectionalLight(0x9fc0ff, 1.6); rim.position.set(-1.4, 2.2, -2.2); scene.add(rim);
  function resize() {
    const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight;
    renderer.setSize(w, h, false); camera.aspect = w / h;
    const portrait = h > w, visH = portrait ? 1.0 : 0.7, ty = portrait ? 1.27 : 1.36;
    const d = (visH / 2) / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    camera.position.set(0, ty + 0.05, d); camera.lookAt(0, ty, 0); camera.updateProjectionMatrix();
  }
  addEventListener('resize', resize); resize();

  const morphMeshes = [], target = {}, cur = {};
  for (const n of [...VIS, ...EXPR, 'eyeBlinkLeft', 'eyeBlinkRight']) { target[n] = 0; cur[n] = 0; }
  const mola = (k = 55, c = 11) => ({ x: 0, v: 0, t: 0, step(dt) { this.v += ((this.t - this.x) * k - this.v * c) * dt; this.x += this.v * dt; return this.x; } });
  const headM = [mola(), mola(), mola()];
  let mixer, headBone, headRest, actions = {}, estado = 'neutro', antic = 0, T = 0, fila = [];
  let fala = null, humorFala = {}, ouvirNivel = 0, browPulse = 0;
  const agendar = (dt, fn) => fila.push({ t: T + dt, fn });

  const pronto = new Promise((ok, err) => new GLTFLoader().load(glb, g => {
    const root = g.scene; scene.add(root);
    root.traverse(o => {
      if (o.isMesh) { o.frustumCulled = false; if (o.morphTargetDictionary) morphMeshes.push({ mesh: o, dict: o.morphTargetDictionary });
        if (o.material && /boca|Marie_body|lingua|dentes/.test(o.name + (o.parent ? o.parent.name : ''))) o.material.side = THREE.DoubleSide; }
      if (o.isBone && o.name === 'mixamorigHead') headBone = o;
    });
    if (headBone) headRest = headBone.quaternion.clone();
    mixer = new THREE.AnimationMixer(root);
    const clips = Object.fromEntries(g.animations.map(c => [c.name, c]));
    if (clips.idle_respirar) { const a = mixer.clipAction(clips.idle_respirar); a.setLoop(THREE.LoopRepeat); a.play(); }
    for (const n of ['aceno_cabeca', 'inclinar_cabeca', 'gesto_mao_aberta']) if (clips[n]) {
      const a = mixer.clipAction(THREE.AnimationUtils.makeClipAdditive(clips[n].clone(), 0));
      a.blendMode = THREE.AdditiveAnimationBlendMode; a.setLoop(THREE.LoopOnce); actions[n] = a;
    }
    setEstado('neutro', true); ok();
  }, undefined, err));

  function gesto(n, w = 1) { const a = actions[n]; if (!a) return; a.reset(); a.setEffectiveWeight(w); a.fadeIn(.18); a.play(); }
  let proxPiscar = 1.2, piscarT = -1, duploPend = false;
  function piscarAgora(duplo = false) { piscarT = 0; duploPend = duplo; }
  function setEstado(s, silencioso) {
    const E = ESTADOS[s]; if (!E) return;
    if (E.piscar) { piscarAgora(true); s = estado === 'piscando' ? 'neutro' : estado; return; }
    estado = s;
    for (const n of EXPR) target[n] = E.f[n] || 0;
    if (E.antic) { antic = .14; for (const n of ['browInnerUp', 'browOuterUpLeft', 'browOuterUpRight']) target[n] = 0; }
    E.head.forEach((h, i) => headM[i].t = h);
    if (!silencioso && E.once) E.once.forEach((n, i) => i ? agendar(.55 * i, () => gesto(n)) : gesto(n));
    onEstado && onEstado(s, E.lbl);
  }
  function visemasEm(tl, t) {
    const w = {};
    for (const e of tl) {
      if (t < e.t - .07 || t > e.t + e.d + .1) continue;
      const a = ss(e.t - .07, e.t + .02, t) * (1 - ss(e.t + e.d - .01, e.t + e.d + .1, t)) * (e.a ?? 1);
      const k = 'viseme_' + e.v; w[k] = Math.max(w[k] || 0, a);
    }
    return w;
  }
  /* fala: tl = [{t,d,v,a?}], relogio() devolve o tempo atual do áudio em segundos (ou null se acabou) */
  function falar({ tl, relogio, humor = 'neutro', palavras = [], onPalavra, semGestos = false }) {
    setEstado('falando', true); humorFala = HUMOR_FALA[humor] || {};
    const E = ESTADOS[humor]; if (!semGestos && E && E.once) E.once.forEach((n, i) => agendar(.4 + .7 * i, () => gesto(n, .85)));
    if (humor === 'surpreso' && !semGestos) browPulse = 1;
    fala = { tl, relogio, palavras, onPalavra, feitos: new Set() };
  }
  function pararFala() { fala = null; humorFala = {}; }
  const qOff = new THREE.Quaternion(), eOff = new THREE.Euler();
  function passo(dt) {
    T += dt;
    for (let i = fila.length - 1; i >= 0; i--) if (fila[i].t <= T) fila.splice(i, 1)[0].fn();
    if (antic > 0) { antic -= dt; if (antic <= 0) { const E = ESTADOS[estado]; for (const n of ['browInnerUp', 'browOuterUpLeft', 'browOuterUpRight']) target[n] = E.f[n] || 0; target.browDownLeft = target.browDownRight = 0; } else target.browDownLeft = target.browDownRight = .2; }
    let vis = {}, visTot = 0;
    if (fala) {
      const t = fala.relogio();
      if (t == null) { fala = null; humorFala = {}; }
      else {
        vis = visemasEm(fala.tl, t);
        fala.palavras.forEach((p, i) => { if (t >= p.a && !fala.feitos.has(i)) { fala.feitos.add(i); fala.onPalavra && fala.onPalavra(i); if (p.w.length > 6 && rnd() < .5) browPulse = Math.max(browPulse, .8); } });
      }
    }
    for (const n of VIS) { target[n] = (vis[n] || 0) * .92; visTot += vis[n] || 0; }
    browPulse = Math.max(0, browPulse - dt * 2.2); const bp = Math.sin(clamp(browPulse) * Math.PI) * .3;
    // piscar
    if (piscarT < 0 && T >= proxPiscar) piscarAgora(rnd() < .18);
    let b = 0;
    if (piscarT >= 0) { piscarT += dt; const x = piscarT / .16; b = x < .4 ? ss(0, .4, x) : 1 - ss(.4, 1, x);
      if (piscarT > .16) { piscarT = -1; if (duploPend) { duploPend = false; proxPiscar = T + .1; } else proxPiscar = T + 2.2 + rnd() * 3.4; } }
    for (const n in target) {
      let tv = target[n];
      if (fala && n in humorFala) tv = Math.max(tv, humorFala[n]);
      if (n === 'browInnerUp') tv = clamp(tv + bp);
      if (n.startsWith('mouthSmile')) tv *= 1 - .45 * clamp(visTot);
      if (n.startsWith('eyeBlink')) tv = b;
      const k = n.startsWith('viseme_') ? 30 : n.startsWith('eyeBlink') ? 60 : 7;
      cur[n] += (tv - cur[n]) * (1 - Math.exp(-dt * k));
    }
    for (const { mesh, dict } of morphMeshes) for (const n in dict) if (n in cur) mesh.morphTargetInfluences[dict[n]] = cur[n];
    if (headBone) headBone.quaternion.copy(headRest);
    mixer && mixer.update(dt);
    const h = headM.map(m => m.step(dt));
    const vivo = [Math.sin(T * .7) * .012 + Math.sin(T * 1.9) * .006, Math.sin(T * .45 + 1) * .018, Math.sin(T * .6 + 2) * .01];
    const acento = fala ? clamp(visTot) * .02 : 0;
    const escuta = estado === 'ouvindo' ? ouvirNivel * .03 : 0;   // acompanha a voz do aluno com a cabeça, bem de leve
    if (headBone) { eOff.set(h[0] + vivo[0] + acento + escuta, h[1] + vivo[1], h[2] + vivo[2]); qOff.setFromEuler(eOff); headBone.quaternion.multiply(qOff); }
  }
  let last = performance.now();
  function loop(now) { const dt = Math.min(.05, (now - last) / 1000); last = now; if (mixer) passo(dt); renderer.render(scene, camera); requestAnimationFrame(loop); }
  requestAnimationFrame(loop);
  return {
    pronto, setEstado, gesto, falar, pararFala, piscar: () => piscarAgora(rnd() < .3),
    get estado() { return estado; }, get falando() { return !!fala; },
    ouvir(nivel) { ouvirNivel = clamp(nivel); },
    acenoEscuta() { gesto('aceno_cabeca', .45); },
  };
}
