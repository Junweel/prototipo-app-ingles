/* Redesign UX (07/12/2026, aprovado pelo Joël): "falar primeiro, perguntar depois".
 * Novo primeiro acesso em 4 telas: 1 pergunta → Simulação 1 com a Marie (pista primeiro)
 * → retorno da Kath (1 acerto + 1 ponto) → conta. Tela Hoje enxuta com 3 atalhos.
 * Regra do Joël (07/12): as perguntas e o nivelamento aparecem UMA vez. Depois, os resultados
 * vão para o prontuário do aluno (#prontuario), que a Kath lê para orientar e que fica
 * disponível para consulta durante todo o curso. O quiz antigo não é mais oferecido a quem já fez.
 */
(function(){
'use strict';
if(/\/demo(\/|$)/.test(location.pathname))return; // a demo de apresentações segue igual
const PREFIX=location.pathname.includes('/teste/')?'teste_':'';
const IDS=['primeira','simulacao','retorno','nivelamento','conta-nova'];
/* telas de perguntas que não voltam depois de feitas: quem já fez vai para o prontuário */
const UMA_VEZ=['primeira','simulacao','retorno','nivelamento','conta-nova','quiz','quiz-q','quiz-plano','placement','onboard'];
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const read=(k,f=null)=>{try{const v=localStorage.getItem(PREFIX+k);return v?JSON.parse(v):f}catch(_){return f}};
const put=(k,v)=>{try{localStorage.setItem(PREFIX+k,JSON.stringify(v))}catch(_){}};
const ASSET='assets/tema/chars/';
const face=(who,size)=>`<img class="fx-av" src="${ASSET}${who}.webp" width="${size}" height="${size}" alt="">`;

/* Cenas da Simulação 1. Cada uma tem a pergunta da Marie, a pista e a estrutura-alvo. */
const CENAS={
 reunioes:{rotulo:'Reuniões e calls',sub:'daily, status, perguntas do time',ic:'call',cena:'Daily com o time global',
  q:"Hi! Quick round before we start. What are you working on this week?",
  pista:'comece com <b>"This week I\'m working on…"</b> e diga uma coisa só.',
  alvo:/\b(i'?m|i am)\s+working on\b/i,frase:"This week I'm working on…",objetivo:'Reuniões e calls'},
 entrevista:{rotulo:'Entrevista de emprego',sub:'"tell me about yourself"',ic:'case',cena:'Entrevista em inglês',
  q:"Hi, thanks for joining. Could you tell me a little about yourself?",
  pista:'comece com <b>"I work as…"</b> ou <b>"I\'m a…"</b> e diga onde trabalha.',
  alvo:/\b(i work as|i'?m an?|i am an?)\b/i,frase:"I work as a… at…",objetivo:'Entrevista'},
 apresentacoes:{rotulo:'Apresentações',sub:'abrir, explicar, responder',ic:'chart',cena:'Abrir uma apresentação',
  q:"We're ready when you are. What is your presentation about today?",
  pista:'comece com <b>"Today I\'m going to talk about…"</b> e diga o tema.',
  alvo:/\b(i'?m|i am)\s+going to (talk|present|show)\b/i,frase:"Today I'm going to talk about…",objetivo:'Apresentações'},
 emails:{rotulo:'E-mails e tickets',sub:'explicar por voz o que você escreveria',ic:'mail',cena:'Explicar um ticket',
  q:"I saw your ticket. Can you explain the problem in one or two sentences?",
  pista:'comece com <b>"The problem is that…"</b> e diga o que acontece.',
  alvo:/\bthe (problem|issue) is( that)?\b/i,frase:"The problem is that…",objetivo:'E-mails e tickets'}
};
const ICO={
 call:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 13v-1a8 8 0 0 1 16 0v1"/><rect x="3" y="13" width="4" height="6" rx="1.4"/><rect x="17" y="13" width="4" height="6" rx="1.4"/></svg>',
 case:'<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5h6v2M3 12h18"/></svg>',
 chart:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>',
 mail:'<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/></svg>',
 mic:'<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>',
 go:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>'
};
const back=to=>`<button class="ib" type="button" data-go="${to}" aria-label="Voltar"><svg class="i" aria-hidden="true"><use href="#i-back"/></svg></button>`;
const bar=p=>`<div class="fx-bar" aria-hidden="true"><i style="width:${p}%"></i></div>`;

let st=read('spla_primeira',{})||{};
/* Registro de eventos do aluno (log). Base: a pesquisa de mineração de processos educacionais
 * de Real e Pimentel (Technology, Knowledge and Learning, 2025) indicada pelo Joël: cada passo
 * do aluno vira um evento, e o caminho real pode ser comparado com a sequência planejada e com
 * o desempenho. No protótipo o log fica neste navegador; o modelo de dados real é do spla-app. */
const LOGK='spla_eventos';
const ATIV={practice:'Trilha','d-warm':'Aquecimento com o Alan','d-ouvir':'Escuta','d-trail':'Trilha do dia','d-close':'Fechamento da sessão',foco:'Treino focado','fala-relampago':'Fala-relâmpago','piloto-chefao':'Missão final',
 'm-warm':'Revisão',cartoes:'Cartões',ouvir:'Episódios',ep:'Episódio',sophia:'Conversa com a Marie',rota:'Rota até a Paulista',community:'Squad'};

/* conquista só quando a sessão é concluída de fato ("Concluir sessão" grava a etapa da Kath),
 * uma por dia */
const OKK='spla_sessoes_ok'; // dias já registrados, fora do log (que guarda só os últimos 400 eventos)
function sessaoConcluida(dia){if(!jaFez())return;const api=window.mergeTest;if(!api||!api.ST||!dia)return;
 const d=(api.ST.days||{})[dia]||{},st2=d.steps||{};if(!(st2.lili&&st2.lili.done))return;
 const id='sessao:'+dia,ok=read(OKK,[])||[];if(ok.includes(id)||(read(LOGK,[])||[]).some(e=>e.id===id))return;
 const n=['aquec','ep','trail','call'].filter(k=>st2[k]&&st2[k].done).length;
 if(!n)return; // fechar sem nenhuma etapa feita não é conquista
 ok.push(id);put(OKK,ok);evento('conquista','Sessão do dia concluída · '+n+' de 4 etapas',{id})}
function evento(tipo,rotulo,extra){const l=read(LOGK,[])||[];const last=l[l.length-1],now=Date.now();
 if(last&&last.rotulo===rotulo&&(last.id||'')===((extra&&extra.id)||'')&&now-Date.parse(last.t)<120000)return;
 l.push(Object.assign({t:new Date(now).toISOString(),tipo,rotulo},extra||{}));put(LOGK,l.slice(-400))}
function save(){put('spla_primeira',st)}
function cena(){return CENAS[st.obj]||CENAS.reunioes}

/* ---------- telas ---------- */
const phone=document.getElementById('phone'),toastEl=document.getElementById('toast');
function shell(id,html){const s=document.createElement('section');s.className='screen fx';s.id=id;s.innerHTML=html;phone.insertBefore(s,toastEl);return s}

shell('primeira',`<div class="shead">${back('welcome')}${bar(20)}<button type="button" class="fx-skip" data-fx-pick="reunioes">Pular</button></div>
 <div class="scroll">
  <div class="say"><div class="char">${face('sophia',52)}</div><div class="bub"><div class="who">Marie</div>Só uma pergunta e já vamos praticar.</div></div>
  <h1 class="h2 fx-h">Onde o inglês mais te trava?</h1>
  <p class="fx-hint">Toque em uma. Dá para mudar depois.</p>
  <div class="fx-opts" role="radiogroup" aria-label="Onde o inglês mais te trava">${Object.entries(CENAS).map(([k,c])=>`<button type="button" class="fx-opt" role="radio" aria-checked="false" data-fx-obj="${k}"><span class="fx-ic">${ICO[c.ic]}</span><span><b>${esc(c.rotulo)}</b><small>${esc(c.sub)}</small></span></button>`).join('')}</div>
 </div>
 <div class="foot"><button class="btn primary" type="button" id="fx-start" disabled>Começar a simulação</button></div>`);

shell('simulacao',`<div class="shead">${back('primeira')}${bar(40)}<button type="button" class="fx-skip" id="fx-write">Prefiro escrever</button></div>
 <div class="scroll fx-sim">
  <span class="fx-tag" id="fx-cena"></span>
  <div class="say"><div class="char">${face('sophia',52)}</div><div class="bub"><div class="who">Marie · em inglês</div><span id="fx-q" lang="en"></span><button type="button" class="qhear" id="fx-hear">Ouvir a Marie</button></div></div>
  <div class="fx-pista"><b>Pista primeiro:</b> <span id="fx-pista"></span> Pode errar: aqui é treino.</div>
  <label class="fx-ans" id="fx-ansbox" hidden><span>Sua resposta, em inglês</span><textarea id="fx-ans" rows="3" lang="en" autocapitalize="sentences" placeholder="This week I'm working on…"></textarea></label>
  <div class="fx-micwrap" id="fx-micwrap">
   <button type="button" class="fx-mic" id="fx-mic" aria-pressed="false">${ICO.mic}<span class="sr">Responder por voz</span></button>
   <p class="fx-micl" id="fx-micl">Toque e responda em voz alta</p>
   <p class="fx-hint" id="fx-mics">Sua voz vira texto na hora e não é gravada.</p>
  </div>
 </div>
 <div class="foot"><button class="btn primary" type="button" id="fx-send" disabled>Enviar resposta</button></div>`);

shell('retorno',`<div class="shead">${bar(60)}</div>
 <div class="scroll">
  <div class="say"><div class="char">${face('lili',52)}</div><div class="bub"><div class="who">Kath · seu retorno</div><span id="fx-kath"></span></div></div>
  <div class="card fx-fb">
   <div class="fx-ok">✓ O que funcionou</div><p id="fx-good"></p>
   <div class="fx-fix">→ 1 ponto para treinar</div><p id="fx-point"></p>
  </div>
  <p class="fx-hint">Este retorno do protótipo usa regras simples sobre a sua frase. Agora falta medir seu nível para colocar você na parada certa da trilha.</p>
 </div>
 <div class="foot"><button class="btn primary" type="button" data-go="nivelamento">Medir meu nível · ≈ 4 min</button><button class="btn text" type="button" id="fx-again">Tentar de novo</button></div>`);

shell('nivelamento',`<div class="shead">${back('retorno')}${bar(80)}</div>
 <div class="scroll" id="fx-niv"></div>
 <div class="foot" id="fx-nivfoot"></div>`);

shell('conta-nova',`<div class="shead">${back('nivelamento')}</div>
 <div class="scroll">
  <h1 class="h2 fx-h">Guarde seu progresso</h1>
  <p class="fx-lead">A simulação e o ponto para treinar ficam salvos, e a sua trilha começa daqui.</p>
  <label class="fx-field">Como quer ser chamado?<input id="fx-nome" type="text" maxlength="40" autocomplete="given-name" placeholder="Seu nome"></label>
  <label class="fx-field">E-mail de trabalho<input id="fx-email" type="email" autocomplete="email" placeholder="voce@empresa.com.br"></label>
  <p id="fx-err" class="fx-err" hidden>Preencha o nome e um e-mail válido, ou toque em "Agora não".</p>
  <p class="fx-hint">Neste protótipo a conta fica só neste navegador. Não há pagamento.</p>
 </div>
 <div class="foot"><button class="btn primary" type="button" id="fx-create">Criar conta</button><button class="btn text" type="button" id="fx-later">Agora não</button></div>`);

shell('prontuario',`<div class="shead">${back('profile')}<div class="fx-ptit">Prontuário</div></div>
 <div class="scroll" id="fx-pront"></div>`);

/* ---------- prontuário do aluno: registro fixo da entrada, lido pela Kath ---------- */
function dataBR(iso){try{return new Date(iso).toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit',year:'numeric'})}catch(_){return ''}}
function hora(iso){try{return new Date(iso).toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})}catch(_){return ''}}
function evolucao(){
 const l=read(LOGK,[])||[],cq=l.filter(e=>e.tipo==='conquista'),at=l.filter(e=>e.tipo==='atividade');
 const cont={};at.forEach(e=>{cont[e.rotulo]=(cont[e.rotulo]||0)+1});
 const resumo=Object.entries(cont).sort((a,b)=>b[1]-a[1]).slice(0,6).map(([k,v])=>`<li><span class="fx-pm ok">${v}×</span>${esc(k)}</li>`).join('');
 const cam=at.slice(-8).map(e=>esc(e.rotulo)).join(' → ');
 return `<div class="card fx-pcard"><h2>Evolução no curso</h2>
  <p class="fx-hint" style="margin:0 0 10px">Cada conquista entra aqui com data e hora, e cada atividade aberta forma o seu caminho real na trilha. A Kath compara esse caminho com a sequência planejada e com o seu desempenho.</p>
  <ol class="fx-tl">${cq.map(e=>`<li><small>${esc(hora(e.t))}</small><b>${esc(e.rotulo)}</b></li>`).join('')||'<li><b>Nenhuma conquista registrada ainda</b></li>'}</ol>
  ${at.length?`<p style="margin:14px 0 6px"><b>Seu caminho até agora</b> <small class="fx-hint">(${at.length} atividades)</small></p><ul class="fx-plist">${resumo}</ul><p class="fx-hint" style="margin:10px 0 0">Últimos passos: ${cam}</p>`:''}
 </div>`;
}
function paintPront(){
 const box=document.getElementById('fx-pront');if(!box)return;
 const p=read('perfil',{})||{};let c=cena(),n=st.nivel||p.nivelMedido;
 if(!n&&!st.resposta&&!st.entrada){box.innerHTML=`<div class="say"><div class="char">${face('lili',52)}</div><div class="bub"><div class="who">Kath</div>Seu prontuário começa quando você faz a Simulação 1 e o nivelamento.</div></div><div class="foot" style="position:static"><button class="btn primary" type="button" data-go="primeira">Começar agora</button></div>`;return}
 const E=st.entrada;if(E){c=CENAS[E.obj]||c;n=E.nivel||n}
 const resp=E?E.resposta:st.resposta,f=E?(E.resposta?{good:E.good,plain:E.plain}:null):(st.resposta?feedback(st.resposta,c):null);
 const goodTxt=f?(E?f.good:semTags(f.good)):'';
 const itens=(n&&n.log||[]).map(x=>`<li><span class="fx-pm ${x.certo?'ok':'no'}">${x.certo?'✓':'✗'}</span>${esc(x.q)} <small>${esc(x.tipo==='ouvir'?'escuta':'leitura')} · ${esc(x.nivel)}</small></li>`).join('');
 box.innerHTML=`<div class="say"><div class="char">${face('lili',52)}</div><div class="bub"><div class="who">Kath</div>Este é o seu prontuário. Eu leio daqui para orientar suas sessões, e ele fica disponível para consulta durante todo o curso.</div></div>
 <div class="card fx-pcard"><h2>Entrada</h2><dl class="fx-dl">
  ${p.nome?`<dt>Aluno</dt><dd>${esc(p.nome)}</dd>`:''}
  <dt>Onde o inglês mais trava</dt><dd>${esc(c.rotulo)}</dd>
  <dt>Data</dt><dd>${esc(dataBR((E&&E.feito)||st.feito||(n&&n.em)||p.criado))}</dd></dl></div>
 ${n?`<div class="card fx-pcard"><h2>Nivelamento</h2><div class="fx-nivel"><span>Ponto de partida</span><b>${esc(n.medido)}</b><small>escala CEFR</small></div>
  <dl class="fx-dl"><dt>Como se descreveu</dt><dd>${esc(n.auto||'')}</dd><dt>Itens respondidos</dt><dd>${esc(n.itens||'')}</dd></dl>
  ${itens?`<ul class="fx-plist">${itens}</ul>`:''}</div>`:''}
 ${f?`<div class="card fx-pcard"><h2>Simulação 1 · ${esc(c.cena)}</h2>
  <p class="fx-hint" style="margin:0 0 4px">Marie perguntou</p><p class="fx-en" lang="en">${esc(c.q)}</p>
  <p class="fx-hint" style="margin:10px 0 4px">Sua resposta</p><p class="fx-en" lang="en">${esc(resp)}</p>
  <div class="fx-ok" style="margin-top:12px">✓ O que funcionou</div><p>${esc(goodTxt)}</p>
  <div class="fx-fix">→ Ponto para treinar</div><p>${esc(f.plain)}</p></div>`:''}
 ${evolucao()}
 <div class="card fx-pcard"><h2>Orientação da Kath</h2><p>Começar a trilha no <b>${esc(n?n.medido:'nível a definir')}</b>, com foco em <b>${esc(c.rotulo.toLowerCase())}</b>${f?`. Primeiro ponto a treinar: ${esc(f.plain.charAt(0).toLowerCase()+f.plain.slice(1))}`:''}.</p></div>
 <p class="fx-hint">O nivelamento e as perguntas de entrada são feitos uma vez só; por isso este registro não muda. Protótipo: o prontuário fica só neste navegador e o nivelamento é uma demonstração.</p>`;
}

/* ---------- boas-vindas: um botão ---------- */
function wireWelcome(){
 const w=document.getElementById('welcome');if(!w)return;
 const b=w.querySelector('.foot .btn.primary');if(b){b.dataset.go='primeira';b.textContent='Fazer minha 1ª simulação'}
 const h=[...w.querySelectorAll('h1')].find(x=>x.offsetParent!==null&&!x.closest('[hidden]'))||w.querySelector('h1');if(h&&!h.dataset.fx){h.dataset.fx='1';h.innerHTML='Treine a próxima reunião em inglês <span class="fx-y">antes</span> dela acontecer.'}
 const p=h&&h.nextElementSibling;if(p&&p.tagName==='P'&&!p.dataset.fx){p.dataset.fx='1';p.textContent='Um simulador com a Marie, a Kath e o Alan. Sua primeira simulação leva 2 minutos.'}
}

/* ---------- tela 1 ---------- */
function paintPick(){
 document.querySelectorAll('[data-fx-obj]').forEach(b=>{const on=b.dataset.fxObj===st.obj;b.classList.toggle('on',on);b.setAttribute('aria-checked',on?'true':'false')});
 const s=document.getElementById('fx-start');if(s)s.disabled=!st.obj;
}

/* ---------- tela 2: voz ou texto ---------- */
const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
let rec=null,listening=false;
function ans(){return (document.getElementById('fx-ans').value||'').trim()}
function syncSend(){document.getElementById('fx-send').disabled=ans().split(/\s+/).filter(Boolean).length<2}
function showWrite(){document.getElementById('fx-ansbox').hidden=false;syncSend()}
function paintSim(){
 const c=cena();
 document.getElementById('fx-cena').textContent='Simulação 1 · '+c.cena;
 document.getElementById('fx-q').textContent=c.q;
 document.getElementById('fx-pista').innerHTML=c.pista;
 document.getElementById('fx-ans').placeholder=c.frase;
 if(!SR){document.getElementById('fx-micwrap').hidden=true;document.getElementById('fx-write').hidden=true;showWrite()}
 syncSend();
}
function stopRec(){listening=false;try{rec&&rec.stop()}catch(_){}const m=document.getElementById('fx-mic');if(m){m.classList.remove('on');m.setAttribute('aria-pressed','false')}const l=document.getElementById('fx-micl');if(l)l.textContent='Toque e responda em voz alta'}
function startRec(){
 if(!SR){showWrite();return}
 rec=new SR();rec.lang='en-US';rec.interimResults=true;rec.continuous=false;
 const box=document.getElementById('fx-ans');const base=ans();
 rec.onresult=e=>{let t='';for(let i=0;i<e.results.length;i++)t+=e.results[i][0].transcript;box.value=(base?base+' ':'')+t;showWrite()};
 rec.onerror=e=>{stopRec();showWrite();const s=document.getElementById('fx-mics');if(s)s.textContent=e.error==='not-allowed'?'Sem acesso ao microfone. Escreva a resposta abaixo.':'Não deu para ouvir. Tente de novo ou escreva abaixo.'};
 rec.onend=()=>{stopRec();syncSend()};
 try{rec.start();listening=true;const m=document.getElementById('fx-mic');m.classList.add('on');m.setAttribute('aria-pressed','true');document.getElementById('fx-micl').textContent='Ouvindo… toque para parar'}catch(_){showWrite()}
}
function hear(){
 try{const u=new SpeechSynthesisUtterance(cena().q);u.lang='en-US';u.rate=.92;speechSynthesis.cancel();speechSynthesis.speak(u)}catch(_){}
}

/* ---------- tela 3: retorno por regras simples (sem fingir avaliação) ---------- */
/* formas -ing escritas uma a uma (plan → planning, make → making, write → writing) */
const ING={work:'working',do:'doing',make:'making',go:'going',study:'studying',prepare:'preparing',try:'trying',lead:'leading',manage:'managing',build:'building',write:'writing',test:'testing',plan:'planning'};
function feedback(text,c){
 const t=' '+text.replace(/\s+/g,' ').trim()+' ',words=text.split(/\s+/).filter(Boolean).length;
 const usedFrame=c.alvo.test(t);
 let good,point,plain;
 if(usedFrame)good=`Você usou a estrutura do dia: <b lang="en">"${esc(c.frase.replace('…',''))}"</b>. É isso que destrava o começo da fala.`;
 else if(words>=6)good=`Você respondeu com uma frase completa, de ${words} palavras, sem desistir no meio.`;
 else good='Você respondeu em inglês em vez de travar. Esse é o primeiro passo que a gente treina.';
 const m=t.match(/\b(i am|i'm|we are|we're|he is|she is|it is)\s+(work|do|make|go|study|prepare|try|lead|manage|build|write|test|plan)\b/i);
 if(m){const ing=ING[m[2].toLowerCase()];plain=`"${m[1]} ${ing}": depois de am / is / are, o verbo leva -ing.`;point=`<span lang="en">"${esc(m[1])} <s>${esc(m[2])}</s> <b>${esc(ing)}</b>"</span>: depois de <i>am / is / are</i>, o verbo leva <b>-ing</b> para falar do que está em andamento.`}
 else if(/\bi have \d+ years\b/i.test(t)){plain='Idade usa to be: "I am 30 years old".';point='<span lang="en">"I <s>have</s> <b>am</b> 30 years old"</span>: idade em inglês usa <b>to be</b>, não <i>have</i>.'}
 else if(/\b(people|everybody|everyone) (is|are) agree\b|\bi am agree\b/i.test(t)){plain='"I agree", sem am: agree já é o verbo.';point='<span lang="en">"I <s>am</s> agree"</span> vira <b>"I agree"</b>: em inglês, <i>agree</i> já é o verbo.'}
 else if(!usedFrame){plain=`Abrir com "${c.frase}"`;point=`Abra com a estrutura do dia: <b lang="en">"${esc(c.frase)}"</b>. Ela dá tempo para pensar no resto da frase.`}
 else{plain='Acrescentar um detalhe com "because…" ou "so…"';point='Agora acrescente um detalhe com <b lang="en">"because…"</b> ou <b lang="en">"so…"</b>. Uma frase a mais já soa como conversa.'}
 return {good,point,plain,usedFrame};
}
function paintRet(){
 const c=cena(),f=feedback(st.resposta||'',c);
 document.getElementById('fx-kath').textContent=f.usedFrame?'Você respondeu e usou a pista. Isso é o que mais conta hoje.':'Você respondeu sem desistir. Isso é o que mais conta hoje.';
 document.getElementById('fx-good').innerHTML=f.good;
 document.getElementById('fx-point').innerHTML=f.point+' <span class="fx-small">Esse ponto volta no seu aquecimento com o Alan.</span>';
 st.ponto=f.plain;save();
}

/* ---------- tela 4: nivelamento adaptativo (simulado no protótipo) ----------
 * 1 toque de autoavaliação escolhe o primeiro item; acertou, sobe; errou, desce.
 * Para no limite (no máximo 5 itens). A fala da Simulação 1 entra como amostra de fala.
 * No app de produção, a correção de fala e escuta é real; aqui é uma demonstração honesta. */
const AUTO=['Ainda estou começando','Me viro no básico, com apoio','Dou conta em situações conhecidas','Me comunico bem, com algumas travas','Já uso com naturalidade no trabalho'];
const NIV=['Pre-A1','A1','A2','B1','B2','C1'];
const ITENS=[
 {tipo:'ler',txt:"Hi, I'm Ana. I'm from Brazil. I work in an office.",q:'De onde a Ana é?',op:['Do Brasil','De Portugal','Do escritório'],ok:0},
 {tipo:'ouvir',txt:"The meeting is at three o'clock.",q:'A reunião é às…',op:['3 horas','13 horas','10 horas'],ok:0},
 {tipo:'ler',txt:"Sorry, I can't join the call today. Can we move it to Friday?",q:'O que a pessoa quer?',op:['Mudar a call para sexta','Entrar na call hoje','Cancelar o projeto'],ok:0},
 {tipo:'ouvir',txt:"We're running a bit behind schedule, so the release will probably slip to next week.",q:'O que vai acontecer com o lançamento?',op:['Vai atrasar para a próxima semana','Foi antecipado','Está no prazo'],ok:0},
 {tipo:'ler',txt:"Given the budget constraints, I'd suggest we prioritise the integration work and put the reporting module on hold.",q:'Qual é a proposta?',op:['Aumentar o orçamento e fazer tudo','Priorizar a integração e pausar os relatórios','Cancelar a integração'],ok:1},
 {tipo:'ler',txt:"Frankly, the figures don't quite add up; unless we revisit our assumptions, the forecast is little more than wishful thinking.",q:'O que a pessoa está dizendo?',op:['A previsão está correta e conservadora','Os números foram somados duas vezes','A previsão não é confiável sem rever as premissas'],ok:2}
];
let nv={fase:'auto'};
function say(t){try{const u=new SpeechSynthesisUtterance(t);u.lang='en-US';u.rate=.9;speechSynthesis.cancel();speechSynthesis.speak(u)}catch(_){}}
function nivStart(i){nv={fase:'item',cur:Math.min(i,4),feitos:0,best:-1,worst:6,dir:0,auto:i,log:[]}}
function nivAnswer(right){
 const i=nv.cur;nv.feitos++;nv.log.push({nivel:NIV[i],tipo:ITENS[i].tipo,q:ITENS[i].q,certo:!!right});
 if(right)nv.best=Math.max(nv.best,i);else nv.worst=Math.min(nv.worst,i);
 let next=right?i+1:i-1;
 const done=next<0||next>5||next>=nv.worst||next<=nv.best||nv.feitos>=5;
 if(done){nv.fase='fim';nv.nivel=NIV[Math.max(0,nv.best)];if(nv.best<0)nv.nivel='Pre-A1';st.nivel={medido:nv.nivel,auto:AUTO[nv.auto],itens:nv.feitos,log:nv.log,simulado:true,em:new Date().toISOString()};save();evento('conquista','Nivelamento feito · '+nv.nivel,{nivel:nv.nivel})}
 else nv.cur=next;
 paintNiv();
}
function paintNiv(){
 const box=document.getElementById('fx-niv'),foot=document.getElementById('fx-nivfoot');if(!box)return;
 if(nv.fase==='auto'){
  box.innerHTML=`<div class="say"><div class="char">${face('lili',52)}</div><div class="bub"><div class="who">Kath</div>Agora eu meço seu nível para você começar na parada certa da Rota. São poucos itens, e eles se ajustam a você.</div></div>
   <h1 class="h2 fx-h">Como você descreveria seu inglês hoje?</h1><p class="fx-hint">É só o ponto de partida do teste. Quem decide o nível são as suas respostas.</p>
   <div class="fx-opts">${AUTO.map((a,i)=>`<button type="button" class="fx-opt fx-opt-s" data-fx-auto="${i}"><span><b>${esc(a)}</b></span></button>`).join('')}</div>`;
  foot.innerHTML='';return;
 }
 if(nv.fase==='item'){
  const it=ITENS[nv.cur];
  box.innerHTML=`<span class="fx-tag">Nivelamento · item ${nv.feitos+1} de até 5</span>
   <div class="card fx-item">${it.tipo==='ouvir'?`<p class="fx-hint" style="margin:0 0 10px">Ouça e responda.</p><button type="button" class="btn primary fx-play" data-fx-say="1">▶ Ouvir</button><details class="fx-trans"><summary>Não consigo ouvir agora</summary><p lang="en">${esc(it.txt)}</p></details>`:`<p class="fx-hint" style="margin:0 0 8px">Leia e responda.</p><p class="fx-en" lang="en">${esc(it.txt)}</p>`}</div>
   <h2 class="fx-q">${esc(it.q)}</h2>
   <div class="fx-opts">${it.op.map((o,i)=>`<button type="button" class="fx-opt fx-opt-s" data-fx-r="${i}"><span><b>${esc(o)}</b></span></button>`).join('')}</div>
   <button type="button" class="btn text" data-fx-r="-1">Não sei</button>`;
  foot.innerHTML='';if(it.tipo==='ouvir')setTimeout(()=>say(it.txt),300);return;
 }
 box.innerHTML=`<div class="say"><div class="char">${face('lili',52)}</div><div class="bub"><div class="who">Kath · seu nível</div>Pronto. Você começa a trilha no <b>${esc(nv.nivel)}</b>.</div></div>
  <div class="fx-nivel"><span>Ponto de partida</span><b>${esc(nv.nivel)}</b><small>na escala CEFR, a mesma da Rota até a Paulista</small></div>
  <div class="card"><p style="margin:0 0 6px"><b>O que entrou na medida:</b></p><p class="fx-hint" style="margin:0">${nv.feitos} itens de escuta e leitura, que subiram ou desceram conforme suas respostas, e a sua fala na Simulação 1.</p></div>
  <p class="fx-hint">O nivelamento é feito uma vez só. O resultado vai para o seu prontuário, que a Kath usa para orientar você e que você pode consultar durante todo o curso.</p>
  <p class="fx-hint">Protótipo: este nivelamento é uma demonstração. No app de produção, a fala e a escuta são corrigidas de verdade.</p>`;
 foot.innerHTML='<button class="btn primary" type="button" data-go="conta-nova">Salvar e entrar na trilha</button>';
}

/* ---------- tela 5: conta ---------- */
function finish(nome,email){
 const c=cena();
 let perfil=read('perfil',{})||{},cp=read('cartaoPaulista',{})||{};
 perfil=Object.assign({},perfil,{objetivo:[c.objetivo],fromFirst:true,criado:perfil.criado||new Date().toISOString().slice(0,10)});
 if(st.nivel)perfil.nivelMedido=st.nivel;
 if(nome){perfil.nome=nome;cp=Object.assign({},cp,{name:nome})}
 if(email)perfil.email=email;
 put('perfil',perfil);put('cartaoPaulista',cp);
 const outra=read('spla_primeira',{})||{},ob=read('spla_onboarded_v1',null);
 if(ob&&ob.completed&&outra.entrada){st=outra;location.hash='prontuario';return} // outra aba já concluiu: vale o registro dela
 st.feito=new Date().toISOString();st.entrada=null;snapEntrada();save();
 put('spla_onboarded_v1',{completed:true,via:'primeira',at:st.feito});
 evento('conquista','Entrada concluída: começa a trilha no '+((st.nivel&&st.nivel.medido)||'nível a definir'));
 /* recarrega já na Hoje: assim o nível medido vira o ponto de partida, e não uma falsa
  * "promoção" de A2 para B1 no Bônus SPLA (o motor compara com o nível da abertura da página) */
 history.replaceState(null,'','#home');location.reload();
}


/* registro fixo da entrada: o prontuário lê daqui, e nada depois da conclusão o reescreve */
function semTags(h){return String(h||'').replace(/<[^>]*>/g,'').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&amp;/g,'&')}
function snapEntrada(){if(st.entrada)return;const c=cena(),f=st.resposta?feedback(st.resposta,c):null;
 st.entrada={obj:st.obj||'reunioes',resposta:st.resposta||'',good:f?semTags(f.good):'',plain:f?f.plain:'',nivel:st.nivel||(read('perfil',{})||{}).nivelMedido||null,feito:st.feito||new Date().toISOString()}}

/* ---------- Hoje enxuta ---------- */
function nomeAtual(){const p=read('perfil',{})||{},c=read('cartaoPaulista',{})||{};return String(c.name||p.nome||'').trim().split(/\s+/)[0]||''}
function paintHome(){
 const sc=document.querySelector('#home>.scroll');if(!sc)return;
 const g=sc.querySelector('.cpi-greeting');if(g){const n=nomeAtual();g.textContent=(n?'Oi, '+n+'.':'Oi!')+' Sua sessão de hoje está pronta.'}
 let box=document.getElementById('fx-atalhos');
 if(!box){box=document.createElement('div');box.id='fx-atalhos';box.className='fx-atalhos';const home=document.getElementById('cpi-home');if(home)home.after(box);else sc.appendChild(box)}
  const pt=(st.entrada&&st.entrada.plain)||st.ponto;const ponto=pt?`<button type="button" class="fx-lnk" data-go="d-warm"><span><b>Seu ponto para treinar</b><small>${esc(pt.slice(0,90))}</small></span>${ICO.go}</button>`:'';
 box.innerHTML=ponto+
  `<button type="button" class="fx-lnk" data-go="rota"><span><b>Rota até a Paulista</b><small>Onde você está e qual é a próxima parada</small></span>${ICO.go}</button>`+
  `<button type="button" class="fx-lnk" data-go="sophia~livre"><span><b>Ligar para a Marie</b><small>Treino livre, quando quiser</small></span>${ICO.go}</button>`+
  `<button type="button" class="fx-lnk" data-go="community"><span><b>Squad e liga da empresa</b><small>Ranking semanal de exemplo</small></span>${ICO.go}</button>`;
}

/* ---------- "Pronto, Joël" corrigido ---------- */
function paintPlan(){const el=document.querySelector('#plan [data-nome-virgula]');if(el){const n=nomeAtual();el.textContent=n?', '+n:''}}

/* entrada concluída: conta criada (ou "Agora não") depois do nivelamento */
function jaFez(){const o=read('spla_onboarded_v1',null);return !!(o&&o.completed&&(st.nivel||(read('perfil',{})||{}).nivelMedido))}

/* ---------- eventos ---------- */
document.addEventListener('click',e=>{
 if(e.target.closest('#oClose')){let dia=null;try{dia=window.mergeTest.dk()}catch(_){}setTimeout(()=>sessaoConcluida(dia),0)}
 /* entrada concluída: nenhum botão das telas de entrada grava mais nada */
 if(jaFez()&&e.target.closest('[data-fx-obj],[data-fx-pick],#fx-start,#fx-send,#fx-again,[data-fx-auto],[data-fx-r],#fx-later,#fx-create')){e.preventDefault();e.stopPropagation();history.replaceState(null,'','#prontuario');if(window.show)window.show('prontuario');return}
 const o=e.target.closest('[data-fx-obj]');if(o){st.obj=o.dataset.fxObj;save();paintPick();return}
 const pk=e.target.closest('[data-fx-pick]');if(pk){st.obj=st.obj||pk.dataset.fxPick;save();location.hash='simulacao';return}
 if(e.target.closest('#fx-start')){if(st.obj)location.hash='simulacao';return}
 if(e.target.closest('#fx-write')){stopRec();showWrite();document.getElementById('fx-ans').focus();return}
 if(e.target.closest('#fx-mic')){listening?stopRec():startRec();return}
 if(e.target.closest('#fx-hear')){e.preventDefault();e.stopPropagation();hear();return}
 if(e.target.closest('#fx-send')){const a=ans();if(a.split(/\s+/).filter(Boolean).length<2)return;stopRec();st.resposta=a;save();evento('conquista','Simulação 1 respondida',{cena:cena().cena});location.hash='retorno';return}
 if(e.target.closest('#fx-again')){document.getElementById('fx-ans').value='';location.hash='simulacao';return}
 const au=e.target.closest('[data-fx-auto]');if(au){nivStart(Number(au.dataset.fxAuto));paintNiv();return}
 const r=e.target.closest('[data-fx-r]');if(r&&nv.fase==='item'){nivAnswer(Number(r.dataset.fxR)===ITENS[nv.cur].ok);return}
 if(e.target.closest('[data-fx-say]')){say(ITENS[nv.cur].txt);return}
 if(e.target.closest('#fx-later')){finish('','');return}
 if(e.target.closest('#fx-create')){
  const n=document.getElementById('fx-nome').value.trim(),em=document.getElementById('fx-email').value.trim();
  const ok=n&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em);document.getElementById('fx-err').hidden=!!ok;if(!ok)return;finish(n,em);
 }
},true);
document.addEventListener('input',e=>{if(e.target&&e.target.id==='fx-ans')syncSend()});

const prev=window.onShowMerge;
window.onShowMerge=function(id,arg){
 if(jaFez()&&ATIV[id])evento('atividade',ATIV[id]);
 if(UMA_VEZ.includes(id)&&jaFez()){history.replaceState(null,'','#prontuario');if(window.show)window.show('prontuario');return}
 if(prev)try{prev(id,arg)}catch(err){console.error(err)}
 if(id!=='simulacao')stopRec();
 if(IDS.includes(id))document.body.classList.add('pre');
 if(id==='welcome')setTimeout(wireWelcome,0);
 if(id==='primeira')paintPick();
 if(id==='simulacao')paintSim();
 if(id==='retorno')paintRet();
 if(id==='nivelamento'){if(st.nivel){nv={fase:'fim',nivel:st.nivel.medido,feitos:st.nivel.itens}}else if(nv.fase==='fim')nv={fase:'auto'};paintNiv()}
 if(id==='prontuario')paintPront();
 if(id==='conta-nova'){const p=read('perfil',{})||{};const n=document.getElementById('fx-nome');if(n&&!n.value)n.value=p.nome||''}
 if(id==='home')setTimeout(paintHome,0);
 if(id==='plan')paintPlan();
};
if(jaFez()&&!st.entrada){snapEntrada();save()}
wireWelcome();setTimeout(wireWelcome,50);
const open=location.hash.replace(/^#/,'').split('~')[0];
if(UMA_VEZ.includes(open)&&jaFez()&&window.show){history.replaceState(null,'','#prontuario');window.show('prontuario')}
else if((IDS.includes(open)||open==='prontuario')&&window.show)window.show(open);
else if(open==='home')setTimeout(paintHome,0);
})();
