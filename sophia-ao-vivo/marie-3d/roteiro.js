/* Respostas roteirizadas do modo demonstração (sem IA): falas já gravadas com a voz marin.
   Escolha por regras simples a partir do que o aluno disse. Honesto: a UI avisa que é demonstração. */
const PT = /\b(não|nao|você|voce|obrigad|tá|tudo bem|eu sou|meu dia|trabalho|hoje|então|entao|muito|bom dia|boa tarde)\b/i;
let ultima = '', seguir = 0;
export function responder(txt) {
  const t = ' ' + (txt || '').toLowerCase().replace(/[’]/g, "'") + ' ';
  let id;
  if (!txt || txt.trim().length < 2) id = 'nao_entendi';
  else if (/\b(bye|goodbye|see you|gotta go|have to go)\b/.test(t)) id = 'tchau';
  else if (/\bi (have|had) (\d+|[a-z-]+) years\b/.test(t)) id = 'corr_idade';
  else if (/\bpeople (is|was)\b/.test(t)) id = 'corr_people';
  else if (/\bdepends? of\b/.test(t)) id = 'corr_depend';
  else if (/\bexplain me\b/.test(t)) id = 'corr_explain';
  else if (ultima.startsWith('corr_') && /\b(i am|i'm|people are|depends on|explain it to me)\b/.test(t)) id = 'elogio';
  else if (PT.test(t) && !/\b(the|is|was|my|and|you)\b/.test(t)) id = 'portugues';
  else if (/\b(and you|how about you|what about you|how are you|how was yours)\b/.test(t)) id = 'e_voce';
  else if (/\b(promoted|promotion|new job|won|married|baby|travel|trip|vacation|amazing news)\b/.test(t)) id = 'surpresa';
  else if (/\b(tonight|weekend|going to|gonna|plan|plans|party|dinner|movie)\b/.test(t) && ultima !== 'planos') id = 'planos';
  else if (/\b(bad|tired|terrible|awful|stress|stressful|sad|sick|not good|not great|boring)\b/.test(t)) id = 'dia_ruim';
  else if (/\b(work|job|office|meeting|company|bank|boss|project)\b/.test(t) && ultima !== 'trabalho') id = 'trabalho';
  else if (/\b(good|great|fine|nice|amazing|awesome|well|wonderful|happy|excellent|ok|okay)\b/.test(t)) id = 'dia_bom';
  else id = ['seguir_1', 'seguir_2', 'seguir_3'][seguir++ % 3];
  if (id === ultima && id.startsWith('seguir')) id = ['seguir_1', 'seguir_2', 'seguir_3'][seguir++ % 3];
  ultima = id; return id;
}
export const CORRECOES = {
  corr_idade: { wrong: 'I have 30 years', right: 'I am 30 years old' },
  corr_people: { wrong: 'people is', right: 'people are' },
  corr_depend: { wrong: 'depends of', right: 'depends on' },
  corr_explain: { wrong: 'explain me', right: 'explain it to me' },
};
