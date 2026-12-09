/* Sincronia labial no aparelho (custo zero por aluno): sobre o vídeo de repouso (boca fechada) desenhamos, a cada quadro,
   o desenho da boca do visema atual, recortado dos próprios clipes da Marie (mesma luz e mesmo estilo).
   A posição do rosto em cada quadro do vídeo foi medida antes (video/labios-track.json, transformação por quadro),
   então a boca acompanha os movimentos da cabeça. Troca de visema com mistura curta (sem piscar). */
export async function criarLabios(host, U, VV) {
  try {
    const [cfg, img] = await Promise.all([
      fetch(U + 'labios-track.json' + VV).then(r => r.json()),
      new Promise((ok, err) => { const i = new Image(); i.decoding = 'async'; i.onload = () => ok(i); i.onerror = err; i.src = U + 'labios-atlas.webp' + VV; }),
    ]);
    const cv = document.createElement('canvas'); cv.className = 'av-labios'; host.appendChild(cv);
    const ctx = cv.getContext('2d');
    const A = cfg.atlas, VW = 720, VH = 1260;
    let W = 0, H = 0, dpr = 1, k = 1, ox = 0, oy = 0;
    function medir() {
      const r = host.getBoundingClientRect(); dpr = Math.min(2, window.devicePixelRatio || 1);
      W = r.width; H = r.height; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      k = Math.max(W / VW, H / VH); ox = (W - VW * k) * .5; oy = (H - VH * k) * .30;   // igual ao object-fit: cover; object-position: 50% 30%
    }
    medir(); addEventListener('resize', medir);
    // quadro exibido de verdade (requestVideoFrameCallback quando existe)
    const ultimoQuadro = new WeakMap();
    function acompanhar(v) {
      if (!v.requestVideoFrameCallback) return;
      const cb = (now, m) => { ultimoQuadro.set(v, { mt: m.mediaTime, now }); v.requestVideoFrameCallback(cb); };
      v.requestVideoFrameCallback(cb);
    }
    function quadro(v, clipe) {
      const n = cfg.clipes[clipe].length; const q = ultimoQuadro.get(v);
      const t = q && !v.paused ? q.mt + Math.min(.08, (performance.now() - q.now) / 1000) * v.playbackRate : v.currentTime;
      return ((Math.round(t * cfg.fps) % n) + n) % n;
    }
    let cur = null, prev = null, troca = 0, limpo = true;
    const MIX = 70;
    function sprite(v, m, alpha) {
      const i = A.idx[v]; if (i == null || alpha <= 0) return;
      ctx.globalAlpha = alpha;
      ctx.setTransform(dpr * k * m[0], dpr * k * m[3], dpr * k * m[1], dpr * k * m[4], dpr * (k * m[2] + ox), dpr * (k * m[5] + oy));
      ctx.drawImage(img, i * A.w, 0, A.w, A.h, A.x0, A.y0, A.w, A.h);
    }
    return {
      clipes: Object.keys(cfg.clipes),
      acompanhar,
      /* visema: código (aa, E, I, O, U, PP, FF, TH, DD, kk, SS, CH, nn, RR) ou null para boca do vídeo */
      desenhar(v, clipe, visema) {
        const agora = performance.now();
        if (visema !== cur) { prev = cur; cur = visema; troca = agora; }
        const w = Math.min(1, (agora - troca) / MIX);
        if (!cur && (!prev || w >= 1)) { if (!limpo) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height); limpo = true; } return; }
        if (!v || !cfg.clipes[clipe]) return;
        const m = cfg.clipes[clipe][quadro(v, clipe)];
        ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height); limpo = false;
        if (prev && w < 1) sprite(prev, m, cur ? 1 : 1 - w);
        if (cur) sprite(cur, m, prev ? w : w);
        ctx.globalAlpha = 1;
      },
    };
  } catch (e) { console.warn('[marie] sincronia labial indisponível', e); return null; }
}
/* linha do tempo de visemas -> visema no instante t (segundos do áudio, já respeita a velocidade escolhida) */
export function visemaEm(tl, t) {
  if (!tl || !tl.length) return null;
  let lo = 0, hi = tl.length - 1;
  while (lo < hi) { const m = (lo + hi + 1) >> 1; if (tl[m].t <= t) lo = m; else hi = m - 1; }
  const s = tl[lo]; if (t < s.t || t > s.t + Math.max(s.d, .06) + .02) return null;
  return s.v === 'sil' ? null : s.v;
}
