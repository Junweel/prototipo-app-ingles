/* Marie em vídeo (escritório, câmera de videochamada) · substitui o modelo 3D. Gratuito no aparelho: nada de IA de imagem por aluno.
   Todos os clipes partem do MESMO quadro (mesma câmera, mesmo enquadramento), então as trocas são cortes no ponto de laço
   ou dissoluções curtas sem "cabeça dupla". Nada de recorte, zoom ou corpo flutuando: o vídeo cobre a tela inteira.
   Estados: idle_a / idle_b (ouvindo, com acenos), pensar, fala1 / fala2 (falando), feliz (elogio), corrigindo (correção gentil).
   Boca: a velocidade do clipe de fala segue a energia do áudio (e a velocidade escolhida pelo aluno); nas pausas
   ele vai até um quadro de boca fechada (medido quadro a quadro, ver video/meta.json) e para ali. Mesma API do motor anterior. */
import { criarLabios, visemaEm } from './labios-overlay.js?v=lab1';
const U = new URL('./video/', import.meta.url).href;
const LT_N = [1, 2, 3];   // clipes LeapTalk pré-gerados: lt1, lt2, lt3 (rosto inteiro regenerado, com piscar)
const NOMES = ['idle_a', 'idle_b', 'pensar', 'fala1', 'fala2', 'feliz', 'corrigindo'];
const ESTADOS = { neutro: 'Neutra', ouvindo: 'Ouvindo', pensativo: 'Pensando', falando: 'Falando', feliz: 'Feliz', incentivando: 'Incentivando', corrigindo: 'Corrigindo com gentileza', surpreso: 'Surpresa', piscando: 'Piscando' };
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const VV = '?v=lab1';
export const QUEIXO = .47;          // altura do queixo no quadro (fração da altura do vídeo)

export function criarMarie(host, { onEstado } = {}) {
  host.classList.add('av-host');
  const vids = {}; let meta = {};
  const suporta = !!document.createElement('video').canPlayType('video/mp4; codecs="avc1.640028"') || !!document.createElement('video').canPlayType('video/mp4');
  let ltAtivo = false;
  let pronto, atual = null, estado = 'neutro', fala = null, fimFala = 0, saindo = false, trocaIdle = null, voltas = 0, ultT = 0;
  const poster = document.createElement('img'); poster.className = 'av-poster'; poster.alt = ''; poster.src = U + 'poster.webp' + VV; host.appendChild(poster);

  pronto = fetch(U + 'meta.json' + VV).then(r => r.json()).then(m => { meta = m; }).then(() => suporta ? Promise.all(NOMES.map(k => new Promise(ok => {
    const v = document.createElement('video'); v.className = 'av-v'; v.muted = true; v.loop = true; v.playsInline = true; v.preload = 'auto';
    v.setAttribute('playsinline', ''); v.setAttribute('muted', ''); v.disableRemotePlayback = true; v.style.opacity = 0;
    v.src = U + k + '.mp4' + VV; v.addEventListener('loadeddata', ok, { once: true }); v.addEventListener('error', ok, { once: true });
    host.appendChild(v); vids[k] = v; v.load();
  }))) : null).then(async () => {
    if (!suporta) return;
    mostrar('idle_a', 0, true);
    carregarLT();
    if (new URLSearchParams(location.search).get('labios') !== '0') labios = await criarLabios(host, U, VV);
    if (labios) { labios.clipes.forEach(c => labios.acompanhar(vids[c])); host.dataset.labios = '1'; }
  });
  let labios = null;

  /* LeapTalk (rosto inteiro regenerado pelo modelo a cada quadro, com piscar). Clipes lt1..lt3 já prontos (custo zero no aparelho),
     compostos sobre o MESMO quadro de idle_a (mesma câmera), com som no próprio vídeo. Só tocam por toque do aluno (áudio liberado). */
  function carregarLT() {
    if (!suporta || new URLSearchParams(location.search).get('leaptalk') === '0') return;
    LT_N.forEach(n => {
      const k = 'lt' + n, v = document.createElement('video'); v.className = 'av-v'; v.muted = true; v.loop = false; v.playsInline = true; v.preload = 'auto';
      v.setAttribute('playsinline', ''); v.disableRemotePlayback = true; v.style.opacity = 0; v.dataset.lt = n;
      v.preservesPitch = true; v.mozPreservesPitch = true; v.webkitPreservesPitch = true;
      v.src = U + k + '.mp4' + VV; host.appendChild(v); vids[k] = v; v.load();
    });
  }
  const temLT = n => !!vids['lt' + n];
  async function leaptalk(n, { vel = 1, onTempo } = {}) {
    const nome = 'lt' + n, v = vids[nome];
    if (!suporta || !v || ltAtivo) return false;
    if (atual && atual !== 'idle_a') await irPara('idle_a', { limite: .8, taxa: 3.5 });
    fala = null; saindo = false; pendente = null; if (labios) labios.desenhar(null, null, null);
    ltAtivo = true; estado = 'falando'; onEstado && onEstado('falando', ESTADOS.falando);
    v.muted = false; v.volume = 1; v.loop = false;
    try { v.currentTime = 0; } catch {}
    mostrar(nome, 0, false, 140);
    v.playbackRate = vel; v.defaultPlaybackRate = vel;
    let som = true;
    try { await v.play(); } catch { v.muted = true; som = false; try { await v.play(); } catch { ltAtivo = false; mostrar('idle_a', 0, true); return false; } }
    await new Promise(ok => {
      let fim = false; const f = () => { if (fim) return; fim = true; clearInterval(it); clearTimeout(wd); ok(); };
      v.onended = f; v.onerror = f;
      const it = setInterval(() => { onTempo && onTempo(v.currentTime); }, 40);
      const wd = setTimeout(f, ((v.duration || 4) / Math.max(.4, vel) + 2.5) * 1000);
    });
    onTempo && onTempo(1e9);
    v.onended = null; v.onerror = null; v.muted = true; ltAtivo = false;
    estado = 'neutro'; mostrar('idle_a', 0, false, 320); onEstado && onEstado('neutro', ESTADOS.neutro);
    return som ? true : 'mudo';
  }

  function dur(n) { return meta[n] ? meta[n].dur : 4; }
  /* quadros "neutros" (iguais à foto de partida) de cada clipe: trocar só neles evita cabeça dupla e saltos */
  const neutros = n => (meta[n] && meta[n].neutro && meta[n].neutro.length) ? meta[n].neutro : [0];
  const entrada = n => neutros(n)[0];
  let pendente = null;
  function irPara(nome, { limite = .5, taxa = 3, ms = 200 } = {}) {
    return new Promise(ok => {
      if (ltAtivo) return ok();
      if (pendente) { const p = pendente; pendente = null; p.ok(); }
      if (!suporta || !vids[nome]) return ok();
      if (!atual) { mostrar(nome, entrada(nome), true); return ok(); }
      if (atual === nome) return ok();
      const v = vids[atual], t = v.currentTime, D = dur(atual), ne = neutros(atual), q = 1 / 24 + .001;
      if (ne.some(x => Math.abs(x - t) <= q)) { mostrar(nome, entrada(nome), true); return ok(); }
      let alvoN = ne.find(x => x > t); if (alvoN == null) alvoN = ne[0] + D;
      if ((alvoN - t) / taxa <= limite) {
        pendente = { nome, alvo: alvoN, ultimo: t, ok, de: atual };
        v.playbackRate = taxa; v.play().catch(() => {});
      } else { mostrar(nome, entrada(nome), false, ms); ok(); }
    });
  }
  function checarPendente() {
    const p = pendente, v = vids[p.de]; if (atual !== p.de) { pendente = null; p.ok(); return; }
    let t = v.currentTime; const D = dur(p.de);
    if (t + .3 < p.ultimo) p.voltou = true; p.ultimo = t;
    const tt = p.voltou ? t + D : t;
    if (tt >= p.alvo - .02) { pendente = null; v.playbackRate = 1; mostrar(p.nome, entrada(p.nome), true); p.ok(); }
  }
  /* troca: corte seco quando os dois quadros coincidem (ponto de laço), senão dissolve curto: o novo entra por cima */
  function mostrar(nome, t0 = 0, imediato = false, ms = 260) {
    if (!suporta || !vids[nome]) return;
    if (nome === atual) return;
    const novo = vids[nome], velho = atual && vids[atual];
    try { novo.currentTime = t0; } catch {} novo.playbackRate = 1; novo.play().catch(() => {});
    host.dataset.clip = nome; atual = nome; voltas = 0; ultT = t0;
    novo.style.zIndex = 2; if (velho) velho.style.zIndex = 1;
    novo.getAnimations().forEach(a => a.cancel());
    if (imediato || !velho) { novo.style.opacity = 1; if (velho) { velho.getAnimations().forEach(a => a.cancel()); velho.style.opacity = 0; velho.pause(); } return; }
    velho.getAnimations().forEach(a => a.cancel());
    novo.style.opacity = 0;
    const a = novo.animate([{ opacity: 0 }, { opacity: 1 }], { duration: ms, easing: 'ease-out', fill: 'forwards' });
    a.onfinish = () => { novo.style.opacity = 1; a.cancel(); if (vids[atual] !== velho) { velho.style.opacity = 0; velho.pause(); } };
  }

  /* repouso: alterna idle_a / idle_b exatamente no ponto de laço (os dois começam no mesmo quadro) */
  function repouso(prefer) { trocaIdle = null; if (atual !== 'idle_a' && atual !== 'idle_b') irPara(prefer || 'idle_a', { limite: .9, taxa: 2.2 }); }
  function setEstado(s) {
    if (s === 'piscando') return;
    if (saindo && s !== 'pensativo' && s !== 'ouvindo') { onEstado && onEstado(s, ESTADOS[s] || s); return; }
    if (s === 'pensativo' || s === 'ouvindo') saindo = false;
    estado = s; onEstado && onEstado(s, ESTADOS[s] || s);
    if (s === 'falando' || fala) return;
    if (s === 'pensativo') irPara('pensar', { limite: .6 });
    else if (s === 'ouvindo') { if (atual === 'pensar' || atual?.startsWith('fala') || atual === 'feliz' || atual === 'corrigindo') irPara('idle_b', { limite: .9, taxa: 2.2 }); else trocaIdle = 'idle_b'; }
    else repouso();
  }

  /* fala */
  let envSuave = 0, silencioMs = 0, parado = false, alvo = null, ultimo = performance.now(), vez = 0;
  function clipeFala(humor) {
    if (labios) {   // sincronia labial: fala sobre o vídeo de repouso (boca fechada embaixo); humor feliz usa o clipe com acenos
      if (atual === 'idle_a' || atual === 'idle_b') return atual;
      return humor === 'feliz' || humor === 'incentivando' ? 'idle_b' : 'idle_a';
    }
    if (humor === 'feliz' || humor === 'incentivando') return 'feliz';
    if (humor === 'corrigindo') return 'corrigindo';
    return (vez++ % 2) ? 'fala2' : 'fala1';
  }
  /* antes do áudio começar: leva o vídeo até um quadro neutro e corta para o clipe de fala (no máximo ~0,5 s) */
  let preparado = null;
  function preparar(humor) {
    if (!suporta) return Promise.resolve();
    if (atual && fala && (labios ? /^idle/.test(atual) : /^(fala|feliz|corrig)/.test(atual))) return Promise.resolve();
    preparado = clipeFala(humor); saindo = false;
    return irPara(preparado, { limite: .8, taxa: 3.5 });
  }
  function falar({ env, tl, relogio, humor, palavras = [], onPalavra, vel = 1 }) {
    estado = 'falando'; saindo = false; onEstado && onEstado('falando', ESTADOS.falando);
    const ja = fala; fala = { env, tl, relogio, palavras, onPalavra, vel, feitos: ja ? ja.feitos : new Set() };
    fimFala = 0; silencioMs = 0; alvo = null;
    if (!suporta) return;
    const quer = (ja || preparado) && atual && (labios ? /^idle/.test(atual) : /^(fala|feliz|corrig)/.test(atual)) ? atual : clipeFala(humor);
    preparado = null;
    if (atual !== quer) { irPara(quer, { limite: .35, taxa: 3 }); parado = false; }
    else if (parado || vids[quer].paused) { vids[quer].play().catch(() => {}); parado = false; }
  }
  function pararFala() { fala = null; }
  function irFechada(v) {
    if (parado) return;
    const fe = meta[atual]?.fechada || [0]; const D = dur(atual);
    if (alvo == null) { const t = v.currentTime; alvo = fe.find(x => x > t + .03); if (alvo == null) alvo = fe[0] + D; }
    let d = alvo - v.currentTime; if (d < -D / 2) d += D;
    if (Math.abs(d) < .05 || d < 0) { v.pause(); try { v.currentTime = alvo % D; } catch {} parado = true; }
    else v.playbackRate = clamp(d * 6, .6, 2.2);
  }
  function passo(agora) {
    const dt = Math.min(100, agora - ultimo); ultimo = agora;
    if (!suporta || !atual || ltAtivo) return;
    if (labios && (!fala || pendente)) labios.desenhar(null, null, null);
    if (pendente) { checarPendente(); return; }
    const v = vids[atual];
    // repouso: troca agendada no ponto de laço (corte seco)
    if (!fala && !saindo && (atual === 'idle_a' || atual === 'idle_b')) {
      if (v.currentTime + .001 < ultT) { voltas++; if (trocaIdle || voltas >= 1 + (atual === 'idle_b' ? 0 : 1)) { const prox = trocaIdle || (atual === 'idle_a' ? 'idle_b' : 'idle_a'); trocaIdle = null; if (prox !== atual) mostrar(prox, 0, true); } }
      ultT = vids[atual].currentTime; return;
    }
    if (!fala) {
      if (saindo) { if (/^(fala|feliz|corrig)/.test(atual)) irFechada(v); if (agora - fimFala > 380) { saindo = false; estado = 'neutro'; v.playbackRate = 1; if (v.paused) v.play().catch(() => {}); irPara('idle_a', { limite: .45, taxa: 3, ms: 240 }); onEstado && onEstado('neutro', ESTADOS.neutro); } }
      return;
    }
    const t = fala.relogio();
    if (t == null) { fala = null; fimFala = agora; saindo = /^(fala|feliz|corrig)/.test(atual); alvo = null; if (labios) labios.desenhar(null, null, null); if (!saindo) { estado = 'neutro'; onEstado && onEstado('neutro', ESTADOS.neutro); repouso(); } return; }
    fala.palavras.forEach((p, i) => { if (t >= p.a && !fala.feitos.has(i)) { fala.feitos.add(i); fala.onPalavra && fala.onPalavra(i); } });
    if (labios && /^idle/.test(atual)) { if (v.paused) v.play().catch(() => {}); v.playbackRate = 1; labios.desenhar(v, atual, visemaEm(fala.tl, t)); return; }
    if (!/^(fala|feliz|corrig)/.test(atual)) return;
    const e = fala.env; const k = Math.min(e.length - 1, Math.max(0, Math.round(t * 100)));
    const nivel = clamp(((e[k] + (e[k + 1] || 0) + (e[k + 2] || 0)) / 3) / (fala.p95 || (fala.p95 = pico(e))));
    envSuave += (nivel - envSuave) * .35;
    if (envSuave < .1) silencioMs += dt; else silencioMs = 0;
    if (silencioMs > 220 / fala.vel) irFechada(v);
    else { if (parado || v.paused) { v.play().catch(() => {}); parado = false; } alvo = null; v.playbackRate = clamp((.55 + envSuave * 1.05) * fala.vel, .4, 1.6); }
  }
  function pico(e) { const o = Float32Array.from(e).sort(); return o[Math.floor(o.length * .95)] || .1; }
  (function loop(now) { passo(now); requestAnimationFrame(loop); })(performance.now());

  return {
    pronto, setEstado, preparar, falar, leaptalk, temLT, get leaptalkAtivo() { return ltAtivo; }, pararFala, get labios() { return !!labios; }, gesto() {}, piscar() {}, acenoEscuta() {}, ouvir() {},
    get estado() { return estado; }, get falando() { return !!fala; }, get clipe() { return atual; }, vids, ESTADOS, suporta,
  };
}
