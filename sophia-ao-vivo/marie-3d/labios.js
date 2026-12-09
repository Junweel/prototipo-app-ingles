/* Boca das respostas ao vivo: texto + áudio -> linha do tempo de visemas, tudo no aparelho.
   1) palavras -> visemas pelo dicionário CMU compacto (14,6 mil palavras; regra por letras se faltar);
   2) envelope de energia do áudio (10 ms) acha os trechos com voz e as pausas;
   3) as palavras são distribuídas só no tempo com voz, proporcional ao peso dos fonemas;
   4) a abertura acompanha a energia (boca fecha nas pausas). */
let DIC = null;
export async function carregarDicionario(url = 'dic-visemas.json') { if (!DIC) DIC = await (await fetch(url)).json(); return DIC; }
const COD = { P: 'PP', F: 'FF', T: 'TH', D: 'DD', K: 'kk', C: 'CH', S: 'SS', N: 'nn', R: 'RR', a: 'aa', e: 'E', i: 'I', o: 'O', u: 'U' };
export const PESO = { aa: 1.6, E: 1.4, I: 1.2, O: 1.6, U: 1.4, RR: 1.0, PP: .8, DD: .6, kk: .7, FF: 1.0, TH: .9, SS: 1.1, CH: 1.1, nn: .8 };
const LETRA = { a: 'aa', e: 'E', i: 'I', o: 'O', u: 'U', y: 'I', b: 'PP', p: 'PP', m: 'PP', f: 'FF', v: 'FF', t: 'DD', d: 'DD', k: 'kk', c: 'kk', g: 'kk', q: 'kk', s: 'SS', z: 'SS', x: 'SS', n: 'nn', l: 'nn', r: 'RR', w: 'U', j: 'CH', h: null };
export function visemasDaPalavra(w) {
  const k = w.toLowerCase().replace(/[’]/g, "'").replace(/[^a-z']/g, '');
  if (!k) return [];
  if (/^\d+$/.test(w)) return ['TH', 'E', 'RR', 'DD', 'I'];
  const c = DIC && (DIC[k] || DIC[k.replace(/'s$/, '')]);
  if (c) return [...c].map(x => COD[x]).filter(Boolean);
  const out = [];
  for (let i = 0; i < k.length; i++) {
    const two = k.slice(i, i + 2);
    if (two === 'th') { out.push('TH'); i++; continue; }
    if (two === 'sh' || two === 'ch') { out.push('CH'); i++; continue; }
    if (two === 'ee' || two === 'ea') { out.push('I'); i++; continue; }
    if (two === 'oo') { out.push('U'); i++; continue; }
    const v = LETRA[k[i]]; if (v && out.at(-1) !== v) out.push(v);
  }
  return out;
}
export function envelope(buf) {
  const d = buf.getChannelData(0), sr = buf.sampleRate, hop = Math.round(sr * .01), env = [];
  for (let i = 0; i < d.length; i += hop) { let s = 0; const e = Math.min(d.length, i + hop); for (let j = i; j < e; j++) s += d[j] * d[j]; env.push(Math.sqrt(s / (e - i))); }
  return env;
}
export function alinhar(texto, buf) {
  const env = envelope(buf), dur = buf.duration;
  const ord = [...env].sort((a, b) => a - b), p95 = ord[Math.floor(ord.length * .95)] || .1;
  const thr = Math.max(.008, p95 * .12);
  // trechos com voz (junta pausas < 140 ms, ignora < 60 ms)
  let segs = [], ini = -1;
  env.forEach((v, i) => { if (v > thr && ini < 0) ini = i; if (v <= thr && ini >= 0) { segs.push([ini, i]); ini = -1; } });
  if (ini >= 0) segs.push([ini, env.length]);
  const m = []; for (const s of segs) { if (m.length && s[0] - m.at(-1)[1] < 14) m.at(-1)[1] = s[1]; else m.push([...s]); }
  segs = m.filter(s => s[1] - s[0] >= 6).map(([a, b]) => [a * .01, b * .01]);
  if (!segs.length) segs = [[0, dur]];
  const palavrasTxt = texto.split(/\s+/).filter(Boolean);
  const itens = palavrasTxt.map(w => { const vs = visemasDaPalavra(w); return { w, vs, fim: /[,.!?;:]["”’)]*$/.test(w), p: vs.reduce((s, v) => s + PESO[v], 0) + .15 }; });
  // frases (pontuação) -> pausas longas do áudio: se o número bate, cada frase fica dentro do seu trecho de voz
  const frases = []; let cur = [];
  itens.forEach((it, i) => { cur.push(it); if (it.fim || i === itens.length - 1) { frases.push(cur); cur = []; } });
  const gaps = segs.slice(1).map((s, i) => ({ i, g: s[0] - segs[i][1] })).filter(x => x.g >= .12).sort((x, y) => y.g - x.g);
  let grupos = [segs];
  if (frases.length > 1 && gaps.length >= frases.length - 1) {
    const cortes = gaps.slice(0, frases.length - 1).map(x => x.i).sort((x, y) => x - y);
    grupos = []; let ini = 0; for (const c of cortes) { grupos.push(segs.slice(ini, c + 1)); ini = c + 1; } grupos.push(segs.slice(ini));
  }
  const partes = grupos.length === frases.length ? frases.map((f, i) => [f, grupos[i]]) : [[itens, segs]];
  const tl = [], palavras = [];
  for (const [its, sg] of partes) {
    const voz = sg.reduce((s, [a, b]) => s + b - a, 0) || .01;
    const tVoz = x => { let r = x * voz; for (const [a, b] of sg) { if (r <= b - a) return a + r; r -= b - a; } return sg.at(-1)[1]; };
    const tot = its.reduce((s, x) => s + x.p + (x.fim && partes.length === 1 ? .6 : 0), 0) || 1; let acc = 0;
    for (const it of its) {
      const pe = it.p + (it.fim && partes.length === 1 ? .6 : 0);
      const a = tVoz(acc / tot); acc += pe; const b = tVoz(acc / tot);
      palavras.push({ w: it.w, a, b });
      const vp = it.vs.reduce((s, v) => s + PESO[v], 0) || 1; let t = a; const span = (b - a) * (it.p - .15) / pe;
      for (const v of it.vs) { const d = span * PESO[v] / vp; const i0 = Math.min(env.length - 1, Math.round((t + d / 2) * 100));
        tl.push({ t: +t.toFixed(3), d: +d.toFixed(3), v, a: Math.min(1, .45 + env[i0] / (p95 * .9)) }); t += d; }
    }
  }
  return { tl, palavras, dur, segs };
}
