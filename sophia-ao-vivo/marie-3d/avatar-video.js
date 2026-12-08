/* Marie em vídeo (Pixar) · substitui o modelo 3D. Gratuito e no aparelho: nada de IA de imagem por aluno.
   Clipes com fundo removido (WebM VP9 com canal alfa) empilhados sobre a cidade ao entardecer:
   idle_a e idle_b (ouvindo/neutra, alternam), pensar (calma, olhar baixo) e fala (gesto explicativo, vai e volta).
   Transições: o clipe novo entra por cima e o antigo some depois (sem "buraco" de transparência).
   Boca: o vídeo de fala é em loop; a velocidade acompanha a energia do áudio e, nas pausas,
   ele para num quadro de boca fechada. Mesma API do motor 3D anterior. */
const U = new URL('./video/', import.meta.url).href;
const CLIPES = {
  idle_a: { src: 'idle_a.webm', w: 380, dur: 130 / 24 },
  idle_b: { src: 'idle_b.webm', w: 380, dur: 122 / 24 },
  pensar: { src: 'pensar.webm', w: 380, dur: 42 / 24, rate: .85 },
  fala:   { src: 'fala.webm',   w: 656, dur: 240 / 24 },
};
const FECHADA = [30, 104, 136, 210].map(f => f / 24);   // quadros de boca fechada no vai e volta (24 fps)
const ESTADOS = { neutro: 'Neutra', ouvindo: 'Ouvindo', pensativo: 'Pensando', falando: 'Falando', feliz: 'Feliz', incentivando: 'Incentivando', corrigindo: 'Corrigindo com gentileza', surpreso: 'Surpresa', piscando: 'Piscando' };
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));

export function criarMarie(host, { onEstado } = {}) {
  host.classList.add('av-host');
  const fade = document.createElement('div'); fade.className = 'av-fade';
  const av = document.createElement('div'); av.className = 'av'; host.appendChild(av); host.appendChild(fade);
  const vids = {};
  const suporta = !!document.createElement('video').canPlayType('video/webm; codecs="vp9"');
  let saindo = false, pronto = null, atual = null, estado = 'neutro', fala = null, idleT = null, fimFala = 0, escuta = 0;

  function layout() {
    const w = host.clientWidth || innerWidth, h = host.clientHeight || innerHeight;
    const sIdle = Math.min(w * .00275, h * .00125), sFala = Math.min(w * .00185, h * .00085);
    host.style.setProperty('--s-idle', sIdle.toFixed(3)); host.style.setProperty('--s-fala', sFala.toFixed(3));
    host.style.setProperty('--face-y', Math.round(Math.max(h * .235, 160)) + 'px');
  }
  addEventListener('resize', layout); layout();

  if (!suporta) {            // sem WebM com alfa: mostra a imagem parada com respiração suave
    const im = document.createElement('img'); im.src = U + 'idle-poster.webp'; im.className = 'av-estatica'; im.style.width = '380px'; av.appendChild(im);
    av.dataset.modo = 'estatica'; pronto = Promise.resolve();
  } else {
    pronto = Promise.all(Object.entries(CLIPES).map(([k, c]) => new Promise(ok => {
      const v = document.createElement('video'); v.className = 'av-v'; v.muted = true; v.loop = true; v.playsInline = true; v.preload = 'auto';
      v.setAttribute('playsinline', ''); v.setAttribute('muted', ''); v.disableRemotePlayback = true; v.style.width = c.w + 'px'; v.style.opacity = 0;
      v.src = U + c.src; v.addEventListener('loadeddata', ok, { once: true }); v.addEventListener('error', ok, { once: true });
      av.appendChild(v); vids[k] = v; v.load();
    }))).then(() => { mostrar('idle_a', 0, true); agendarIdle(); });
  }

  /* troca de clipe: o novo entra por cima (0 -> 1), o antigo só começa a sumir na segunda metade */
  function mostrar(nome, t0 = 0, imediato = false, ms = 420) {
    if (!suporta || nome === atual) return;
    const novo = vids[nome], velho = atual && vids[atual]; const c = CLIPES[nome];
    try { novo.currentTime = t0; } catch {} novo.playbackRate = c.rate || 1; novo.play().catch(() => {});
    av.dataset.clip = nome; atual = nome;
    novo.style.zIndex = 2; if (velho) velho.style.zIndex = 1;
    if (imediato || !velho) { novo.style.opacity = 1; return; }
    novo.getAnimations().forEach(a => a.cancel()); velho.getAnimations().forEach(a => a.cancel());
    novo.animate([{ opacity: 0 }, { opacity: 1 }], { duration: ms, easing: 'ease-in-out', fill: 'forwards' });
    const sai = velho.animate([{ opacity: 1 }, { opacity: 1, offset: .45 }, { opacity: 0 }], { duration: ms * 1.3, easing: 'ease-in-out', fill: 'forwards' });
    sai.onfinish = () => { if (atual !== nome || velho !== vids[atual]) { velho.style.opacity = 0; velho.pause(); } };
    const keepVelho = velho;
    setTimeout(() => { if (atual !== Object.keys(vids).find(k => vids[k] === keepVelho)) { keepVelho.style.opacity = 0; keepVelho.pause(); } }, ms * 1.4);
  }
  function zoom(modo) { av.dataset.zoom = modo; }

  function agendarIdle() {
    clearTimeout(idleT);
    const quando = (CLIPES[atual]?.dur || 5) * 1000 * (1 + Math.floor(Math.random() * 2) * .0) ;
    idleT = setTimeout(() => {
      if (estado === 'neutro' || estado === 'ouvindo') { const prox = atual === 'idle_a' ? 'idle_b' : 'idle_a'; mostrar(prox, 0, false, 600); }
      agendarIdle();
    }, quando);
  }
  function setEstado(s, silencioso) {
    if (s === 'piscando') return;
    if (saindo && s !== 'pensativo' && s !== 'ouvindo') { onEstado && onEstado(s, ESTADOS[s] || s); return; }   // a saída da fala termina sozinha
    if (s === 'pensativo' || s === 'ouvindo') saindo = false;
    estado = s; onEstado && onEstado(s, ESTADOS[s] || s);
    if (s === 'falando') return;              // falar() cuida do vídeo
    if (s === 'pensativo') { zoom('idle'); mostrar('pensar', 0); }
    else if (s === 'ouvindo') { zoom('idle'); mostrar('idle_b', 0); agendarIdle(); }
    else { zoom('idle'); if (!fala) mostrar(atual === 'idle_b' ? 'idle_b' : 'idle_a', 0); }
    // humores (feliz/incentivando/...) mantêm a Marie neutra em vídeo; ver LEIA-ME para os clipes futuros
  }

  /* fala: velocidade do vídeo acompanha a energia do áudio; nas pausas, para numa boca fechada */
  let envSuave = 0, silencioMs = 0, parado = false, alvoFechada = null, ultimo = performance.now();
  function falar({ env, relogio, humor, palavras = [], onPalavra }) {
    estado = 'falando'; saindo = false; onEstado && onEstado('falando', ESTADOS.falando);
    const ja = fala; fala = { env, relogio, palavras, onPalavra, feitos: new Set() }; if (ja) { fala.feitos = ja.feitos; }
    fimFala = 0;
    if (!suporta) return;
    if (atual !== 'fala') {
      const v = vids.fala; const t0 = FECHADA[0];
      mostrar('fala', t0, false, 380); setTimeout(() => { if (atual === 'fala' && estado === 'falando') zoom('fala'); }, 420);   // a câmera recua depois da troca: sem cabeça dupla
      v.playbackRate = .8; parado = false; silencioMs = 0; alvoFechada = null;
    }
    else { zoom('fala'); if (parado || vids.fala.paused) { vids.fala.play().catch(() => {}); parado = false; } }
    clearTimeout(idleT);
  }
  function pararFala() { fala = null; }
  function irFechada(v) {                                    // vai (sem pular) até uma boca fechada e para ali
    if (parado) return;
    if (alvoFechada == null) alvoFechada = proximaFechada(v.currentTime);
    let d = alvoFechada - v.currentTime; if (d < -5) d += CLIPES.fala.dur;
    if (Math.abs(d) < .08 || d < 0) { v.pause(); try { v.currentTime = alvoFechada % CLIPES.fala.dur; } catch {} parado = true; } else v.playbackRate = clamp(d * 6, .6, 2.4);
  }
  function passoFala(agora) {
    const dt = Math.min(100, agora - ultimo); ultimo = agora;
    if (!fala) {
      if (saindo && suporta) {
        const v = vids.fala; if (atual === 'fala') irFechada(v);
        if (agora - fimFala > 800) { saindo = false; estado = 'neutro'; mostrar('idle_a', 0, false, 420); agendarIdle(); onEstado && onEstado('neutro', ESTADOS.neutro); }
      }
      return;
    }
    const t = fala.relogio();
    if (t == null) { fala = null; fimFala = agora; saindo = atual === 'fala'; if (saindo) { zoom('idle'); alvoFechada = null; } return; }
    fala.palavras.forEach((p, i) => { if (t >= p.a && !fala.feitos.has(i)) { fala.feitos.add(i); fala.onPalavra && fala.onPalavra(i); } });
    if (!suporta || atual !== 'fala') return;
    const v = vids.fala, e = fala.env;
    const k = Math.min(e.length - 1, Math.max(0, Math.round(t * 100)));
    const nivel = clamp(((e[k] + (e[k + 1] || 0) + (e[k + 2] || 0)) / 3) / (fala.p95 || (fala.p95 = pico(e))));
    envSuave += (nivel - envSuave) * .35;
    if (envSuave < .1) silencioMs += dt; else silencioMs = 0;
    if (silencioMs > 220) irFechada(v);                      // pausa na fala: boca fechada e para
    else {
      if (parado || v.paused) { v.play().catch(() => {}); parado = false; }
      alvoFechada = null; v.playbackRate = clamp(.5 + envSuave * 1.15, .55, 1.5);
    }
  }
  function pico(e) { const o = Float32Array.from(e).sort(); return o[Math.floor(o.length * .95)] || .1; }
  function proximaFechada(t) { let m = FECHADA.find(x => x > t + .03); return m == null ? FECHADA[0] + CLIPES.fala.dur : m; }

  /* gestos curtos de cabeça (sobre o contêiner) */
  function aceno() { av.animate([{ translate: '0 0' }, { translate: '0 5px' }, { translate: '0 0' }], { duration: 520, easing: 'ease-in-out' }); }
  (function loop(now) { passoFala(now); requestAnimationFrame(loop); })(performance.now());

  return {
    pronto: pronto, setEstado, falar, pararFala, gesto() { aceno(); }, piscar() {}, acenoEscuta: aceno,
    ouvir(n) { escuta = n; }, get estado() { return estado; }, get falando() { return !!fala; },
    get clipe() { return atual; }, vids, ESTADOS, suporta,
  };
}
