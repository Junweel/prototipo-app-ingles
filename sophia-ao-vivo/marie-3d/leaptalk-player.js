/* Marie LeapTalk (rosto inteiro regenerado, com piscar) · modo de 3 falas pré-geradas.
   Regras: NENHUMA montagem, colagem nem boca sobreposta. Mostra o vídeo do LeapTalk como saiu (512x512, só escalado), sempre a 1,0x.
   Os 3 clipes são fatias CONSECUTIVAS e exatas (por número de quadro) do clipe aprovado de 11 s: lt1 = quadros 0-89, lt2 = 90-179, lt3 = 180-274.
   Entre as falas o vídeo fica parado no último quadro do clipe anterior, que é o quadro imediatamente antes do primeiro do próximo clipe:
   a troca é contínua, com o mesmo rosto, enquadramento e cores. A Marie antiga (formas de boca) não aparece neste modo.
   Mesma API de avatar que avatar-video.js (estados viram só o rótulo), mais tocar(n), reiniciar() e queixoPx(). */
const U = new URL('./video/', import.meta.url).href;
const VV = '?v=lt2';
const ESTADOS = { neutro: 'Neutra', ouvindo: 'Ouvindo', pensativo: 'Pensando', falando: 'Falando', feliz: 'Feliz', incentivando: 'Incentivando', corrigindo: 'Corrigindo com gentileza', surpreso: 'Surpresa', piscando: 'Piscando' };
export const suportaLT = () => { const v = document.createElement('video'); return !!(v.canPlayType && v.canPlayType('video/mp4; codecs="avc1.640028, mp4a.40.2"')); };

export function criarMarieLT(host, { onEstado } = {}) {
  host.classList.add('lt-host');
  host.innerHTML = '<canvas class="lt-bg" width="32" height="32" aria-hidden="true"></canvas><div class="lt-box"></div>';
  const bg = host.firstChild, box = host.lastChild, bgx = bg.getContext('2d');
  const vids = {}; let z = 1, atual = 1, tocando = false, estado = 'neutro';
  for (const n of [1, 2, 3]) {
    const v = document.createElement('video'); v.className = 'lt-v'; v.muted = true; v.loop = false; v.playsInline = true; v.preload = 'auto';
    v.setAttribute('playsinline', ''); v.setAttribute('webkit-playsinline', ''); v.disableRemotePlayback = true; v.controls = false;
    v.poster = U + 'lt' + n + '-primeiro.jpg' + VV; v.src = U + 'lt' + n + '.mp4' + VV; v.dataset.lt = n;
    v.style.visibility = n === 1 ? 'visible' : 'hidden'; v.style.zIndex = n === 1 ? 1 : 0;
    box.appendChild(v); vids[n] = v; v.load();
  }
  const pronto = new Promise(ok => { const v = vids[1]; if (v.readyState >= 2) return ok(); v.addEventListener('loadeddata', ok, { once: true }); v.addEventListener('error', ok, { once: true }); setTimeout(ok, 6000); });

  /* layout: quadrado inteiro, sem corte, logo abaixo da barra de cima; o fundo é um borrão do próprio vídeo */
  let topo = 118, lado = 400;
  function layout() {
    const W = innerWidth, H = innerHeight;
    lado = Math.round(Math.min(W, H * .58, 640)); topo = Math.round(Math.max(112, Math.min(132, H * .13)));
    host.style.setProperty('--lt-w', lado + 'px'); host.style.setProperty('--lt-top', topo + 'px');
  }
  layout(); addEventListener('resize', layout);
  const queixoPx = () => topo + lado + 6;

  /* fundo: miniatura do quadro visível, ampliada e borrada por CSS (só preenche o que o quadrado não cobre) */
  const visivel = () => vids[atual];
  function pintarFundo() { try { bgx.drawImage(visivel(), 0, 0, 32, 32); } catch {} }
  setInterval(pintarFundo, 90); pronto.then(pintarFundo);

  function emite(s) { estado = s; onEstado && onEstado(s, ESTADOS[s] || s); }
  async function espera(v) {
    if (v.readyState >= 2) return;
    await new Promise(ok => { const f = () => { v.removeEventListener('loadeddata', f); ok(); }; v.addEventListener('loadeddata', f); v.load(); setTimeout(ok, 5000); });
  }

  /* toca o clipe n a 1,0x, com som (chamar a partir de um toque do aluno). Resolve true / 'mudo' / false */
  async function tocar(n, { onTempo } = {}) {
    const v = vids[n]; if (!v || tocando) return false;
    tocando = true; emite('falando');
    await espera(v);
    v.playbackRate = 1; v.defaultPlaybackRate = 1; v.muted = false; v.volume = 1; v.loop = false;
    try { v.currentTime = 0; } catch {}
    v.style.zIndex = ++z; v.style.visibility = 'visible';      // fica por cima do anterior, que continua visível até o novo ter quadro
    let som = true;
    try { await v.play(); } catch { v.muted = true; som = false; try { await v.play(); } catch { tocando = false; v.style.visibility = 'hidden'; emite('neutro'); return false; } }
    atual = n;
    const esconder = () => { for (const k in vids) if (+k !== n) vids[k].style.visibility = 'hidden'; };
    if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(esconder); else setTimeout(esconder, 120);
    await new Promise(ok => {
      let fim = false; const f = () => { if (fim) return; fim = true; clearInterval(it); clearTimeout(wd); ok(); };
      v.onended = f; v.onerror = f;
      const it = setInterval(() => { onTempo && onTempo(v.currentTime); }, 30);
      const wd = setTimeout(f, ((v.duration || 4) + 3) * 1000);
    });
    v.onended = null; v.onerror = null; v.muted = true;
    onTempo && onTempo(1e9); pintarFundo(); tocando = false; emite('neutro');
    return som ? true : 'mudo';
  }
  /* volta ao 1º quadro do clipe 1 (parado) */
  function reiniciar() {
    for (const k in vids) { vids[k].pause(); vids[k].style.visibility = 'hidden'; vids[k].style.zIndex = 0; }
    const v = vids[1]; try { v.currentTime = 0; } catch {} v.style.visibility = 'visible'; v.style.zIndex = ++z; atual = 1; tocando = false; emite('neutro'); setTimeout(pintarFundo, 150);
  }
  const nada = () => {};
  return {
    pronto, tocar, reiniciar, queixoPx, layout, setEstado: s => { if (!tocando && s !== 'piscando') emite(s); },
    preparar: () => Promise.resolve(), falar: nada, pararFala: nada, ouvir: nada, acenoEscuta: nada, gesto: nada, piscar: nada,
    get labios() { return false; }, get estado() { return estado; }, get falando() { return tocando; }, get clipe() { return 'lt' + atual; },
    vids, ESTADOS, suporta: true, leaptalk: true,
  };
}
