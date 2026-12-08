/* Painel de ajuste da Marie ao vivo (Tweakpane 4, MIT, arquivo local em vendor/tweakpane/).
   Só é carregado quando a página abre com ?debug=1 (ver o <script> no fim de index.html). Sem rede, sem chaves, sem CDN.
   Ele só mexe no objeto TUNE (valores neutros = comportamento normal) e lê o estado S da fala; não grava nada no app.
   Os valores ficam na sessão da aba (sessionStorage) para sobreviver ao recarregar; "Copiar valores" gera o JSON para anotar. */
import {Pane} from './vendor/tweakpane/tweakpane.min.js';

if (typeof TUNE === 'undefined' || typeof S === 'undefined') {
  console.warn('[debug-marie] TUNE/S não encontrados: painel não iniciado');
} else {
  const KEY = 'marieTune';
  const DEFAULTS = {visOff: 0, visSpeed: 1, mouthH: 1, mouthW: 1, round: 1, smile: 1, brow: 1, blink: 1, head: 1};
  try { Object.assign(TUNE, JSON.parse(sessionStorage.getItem(KEY) || '{}')); } catch (_) {}
  const persist = () => { try { sessionStorage.setItem(KEY, JSON.stringify(TUNE)); } catch (_) {} };

  const box = document.createElement('div');
  box.id = 'marieTuneBox';
  box.style.cssText = 'position:fixed;top:8px;right:8px;z-index:2147483000;width:min(300px,92vw);max-height:92vh;overflow:auto;border-radius:8px;box-shadow:0 6px 24px rgba(0,0,0,.45)';
  document.body.appendChild(box);

  const pane = new Pane({container: box, title: 'Marie · ajuste (debug)', expanded: false});
  pane.on('change', persist);

  const live = {estado: '', viseme: '', interface: (CFG && CFG.ui) || 'chamada'};
  const sim = {nota: 'pronta'};

  /* ---- boca ---- */
  const fm = pane.addFolder({title: 'Boca (visemas)'});
  fm.addBinding(TUNE, 'visOff', {label: 'tempo (ms)', min: -250, max: 300, step: 5});
  fm.addBinding(TUNE, 'visSpeed', {label: 'velocidade', min: 0.3, max: 3, step: 0.05});
  fm.addBinding(TUNE, 'mouthH', {label: 'abertura', min: 0, max: 2, step: 0.05});
  fm.addBinding(TUNE, 'mouthW', {label: 'largura', min: 0, max: 2, step: 0.05});
  fm.addBinding(TUNE, 'round', {label: 'bico (O/U)', min: 0, max: 2, step: 0.05});

  /* ---- expressões ---- */
  const fe = pane.addFolder({title: 'Expressões'});
  fe.addBinding(TUNE, 'smile', {label: 'sorriso', min: 0, max: 2, step: 0.05});
  fe.addBinding(TUNE, 'brow', {label: 'sobrancelhas', min: 0, max: 2, step: 0.05});
  fe.addBinding(TUNE, 'blink', {label: 'piscar (intervalo)', min: 0.3, max: 3, step: 0.05});
  fe.addBinding(TUNE, 'head', {label: 'cabeça (rig frontal)', min: 0, max: 2, step: 0.05});

  /* ---- monitor ---- */
  const fo = pane.addFolder({title: 'Monitor', expanded: true});
  fo.addBinding(live, 'estado', {readonly: true, interval: 100});
  fo.addBinding(live, 'viseme', {readonly: true, interval: 50});
  fo.addBinding(S.mouth, 'o', {readonly: true, label: 'abertura', view: 'graph', min: 0, max: 4, interval: 40});
  fo.addBinding(sim, 'nota', {readonly: true, label: 'simulação', interval: 200});

  /* ---- Marie 3D: estados de conversa (biblioteca marie3d/) ---- */
  const A3 = window.ANIM && window.ANIM.marie;
  if (A3) {
    const f3 = pane.addFolder({title: 'Marie 3D · estados', expanded: true});
    const st3 = {forcar: 'auto', agora: '', imediato: false};
    const opts = {'auto (segue a conversa)': 'auto'};
    A3.ESTADOS.forEach(s => { opts[A3.ROTULO[s]] = s; });
    f3.addBinding(st3, 'forcar', {label: 'forçar estado', options: opts}).on('change', ev => window.ANIM.force(ev.value));
    f3.addBinding(st3, 'imediato', {label: 'troca imediata'}).on('change', ev => window.ANIM.setImmediate(ev.value));
    f3.addBinding(st3, 'agora', {readonly: true, label: 'na tela', interval: 120});
    f3.addButton({title: 'Piscar agora'}).on('click', () => A3.blinkNow());
    f3.addButton({title: 'Acenar (entendeu)'}).on('click', () => A3.nod(1));
    const t3 = () => { if (!box.isConnected) return; st3.agora = A3.ROTULO[A3.estado()] || A3.estado(); setTimeout(t3, 120); };
    t3();
  }

  /* ---- ações ---- */
  const fa = pane.addFolder({title: 'Ações'});
  fa.addButton({title: 'Simular fala (sem áudio)'}).on('click', () => {
    if (S.state !== 'IDLE' && S.state !== 'ATTENDING') { sim.nota = 'só com a Marie parada'; return; }
    const words = "Hello, I'm Marie. Let's practice your next meeting presentation together. How was your week?".split(' ');
    const prev = S.state;
    let t = S.t + 0.2;
    S.visQ = [];
    S.q = false;
    setState('SPEAKING');
    for (const w of words) { const d = avgW(w) + 0.06; scheduleWord(w, t, d); t += d + 0.03; }
    sim.nota = 'falando ' + words.length + ' palavras';
    const iv = setInterval(() => {
      if (S.t > t + 0.3) { clearInterval(iv); S.visQ = []; if (S.state === 'SPEAKING') setState(prev); sim.nota = 'pronta'; }
    }, 100);
  });
  fa.addButton({title: 'Resetar para o normal'}).on('click', () => { Object.assign(TUNE, DEFAULTS); pane.refresh(); persist(); });
  fa.addButton({title: 'Copiar valores (JSON)'}).on('click', async () => {
    const txt = JSON.stringify(TUNE);
    try { await navigator.clipboard.writeText(txt); sim.nota = 'copiado'; }
    catch (_) { window.prompt('Copie os valores:', txt); }
  });
  fa.addBinding(live, 'interface', {label: 'interface', options: {'Chamada (Marie 3D)': 'chamada', 'Conversa (rosto desenhado)': 'conversa', 'Treino (rosto desenhado)': 'treino'}})
    .on('change', ev => { if (CFG && ev.value !== CFG.ui) { CFG.ui = ev.value; save(); location.reload(); } });
  let atBottom = false;
  fa.addButton({title: 'Mover painel (topo/baixo)'}).on('click', () => {
    atBottom = !atBottom; box.style.top = atBottom ? 'auto' : '8px'; box.style.bottom = atBottom ? '8px' : 'auto';
  });
  fa.addButton({title: 'Fechar painel'}).on('click', () => { pane.dispose(); box.remove(); });

  /* o monitor lê S direto a cada quadro */
  const tick = () => { if (!box.isConnected) return; live.estado = S.state; live.viseme = S.visName || 'rest'; requestAnimationFrame(tick); };
  tick();
  console.info('[debug-marie] painel ativo (toque no título para abrir). Rosto desenhado: abra em interface Conversa/Treino (menu "interface").');
}
