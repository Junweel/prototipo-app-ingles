/* Tema v4. Unidades: Projeto. Meta do dia = etapas do plano de hoje. Ranking: turma ou empresa, conforme o perfil. */
(function(){
'use strict';
const BASE=new URL('assets/tema/',document.currentScript.src).href;
const DEMO=/\/demo(\/|$)/.test(location.pathname);
const LOGO=BASE+'logo/spla-logo-horizontal-escuro-transparente.svg';
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const PLAN=[
 {key:'aquec',go:'d-warm',name:'Aquecimento',min:'3 min',kind:'cards'},
 {key:'ep',go:'d-ouvir',name:'Ouvir',min:'6 min',kind:'audio'},
 {key:'trail',go:'d-trail',name:'Trilha',min:'9 min',kind:'task'},
 {key:'call',go:'d-call',name:'Bate-papo',min:'6 min',kind:'talk'},
 {key:'lili',go:'d-close',name:'Fechamento',min:'3 min',kind:'close'}
];
const ICONS={
 cards:'<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="5" y="3" width="12" height="16" rx="2"/><path d="M9 8h5M9 12h4"/></svg>',
 audio:'<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M4 14V12a8 8 0 0 1 16 0v2"/><rect x="3" y="13" width="4" height="7" rx="1.5"/><rect x="17" y="13" width="4" height="7" rx="1.5"/></svg>',
 task:'<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="4" y="4" width="14" height="14" rx="3"/><path d="M8 12l2.5 2.5L16 9"/></svg>',
 talk:'<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M4 6h16v10H9l-5 4z"/></svg>',
 close:'<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="12" cy="12" r="8"/><path d="M8.5 12.5l2.4 2.4 4.6-5"/></svg>',
 trail:'<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="6" cy="17" r="2.2"/><circle cx="18" cy="7" r="2.2"/><path d="M8 17h6a3 3 0 0 0 0-6H10a3 3 0 0 1 0-6h6"/></svg>',
 review:'<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M20 12a8 8 0 1 1-2.2-5.5"/><path d="M20 4v6h-6"/></svg>',
 sophia:'<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M5 6h14v9H8l-3 3z"/></svg>',
 pod:'<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M4 13v-1a8 8 0 0 1 16 0v1"/><rect x="3" y="13" width="4" height="6" rx="1.4"/><rect x="17" y="13" width="4" height="6" rx="1.4"/></svg>',
 home:'<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M4 11l8-6 8 6v8a1 1 0 0 1-1 1h-4v-5H9v5H5a1 1 0 0 1-1-1z"/></svg>',
 badge:'<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="6" y="3" width="12" height="18" rx="2"/><circle cx="12" cy="10" r="2.2"/><path d="M9 16h6"/></svg>',
 squad:'<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M3 19V12.5A2.5 2.5 0 0 1 5.5 10H7"/><path d="M9 19V6.8A2.8 2.8 0 0 1 11.8 4h.4A2.8 2.8 0 0 1 15 6.8V19"/><path d="M17 19v-6.5A2.5 2.5 0 0 1 19.5 10H21"/><path d="M2.5 19h19"/><circle cx="12" cy="11" r="1.2" fill="currentColor" stroke="none"/></svg>'
};
const TABS=[
 {id:'hoje',go:'home',label:'Hoje',icon:'home',on:id=>['home','m-cycle','rota'].includes(id)},
 {id:'trilha',go:'practice',label:'Trilha',icon:'trail',on:(id,arg)=>['practice','d-warm','d-ouvir','d-trail','d-close','foco','trilha','fala-relampago','piloto-chefao','m-warm','review','cartoes','ouvir','ep'].includes(id)},
 {id:'sophia',go:'sophia~sessao',label:'Conversa',icon:'sophia',on:id=>id==='sophia'||id==='d-call'||id==='chat'},
 {id:'cracha',go:'profile',label:'Perfil',icon:'badge',on:id=>['profile','progress','cartao-paulista','cp-edit','cp-status-picker','cp-divisions','cp-liga','about','community','leagues','c-groups','c-challenge','c-rooms','c-rules','batalhas','squad-perfil','capital','season-end','prontuario'].includes(id)}
];
const CO='../cartao-paulista/assets/';
const PEERS=[
 {id:'marina',first:'Marina',photo:CO+'marina-circle.png',nivel:'B1',empresa:'Nexa Logística',logo:CO+'logo-nexa.png',area:'Finance',turma:'Turma B1',bonus:'120',streak:'12',conquista:'Missão: explicar um atraso no fechamento'},
 {id:'rafael',first:'Rafael',photo:CO+'rafael-circle.png',nivel:'A2',empresa:'Órbitas Tech',logo:CO+'logo-orbitas.png',area:'Tech',turma:'Turma A2',bonus:'90',streak:'8',conquista:'Can-do: abrir um incidente por e-mail'},
 {id:'patricia',first:'Patrícia',photo:CO+'bia-circle.png',nivel:'B2',empresa:'Atlasul Bank',logo:CO+'logo-atlasul.png',area:'Finance',turma:'Turma B2',bonus:'150',streak:'15',conquista:'Checkpoint semanal, 4 semanas'}
];
let routeArg='';
function read(key){try{return JSON.parse(localStorage.getItem(key)||'null')}catch(_){return null}}
function nome(){const p=read('perfil'),c=read('cartaoPaulista');return (c&&c.name)||(p&&p.nome)||'você'}
function level(){const pm=read('perfil');if(pm&&pm.nivelMedido&&pm.nivelMedido.medido)return pm.nivelMedido.medido;if(typeof meLabel==='function')return meLabel();const p=read('perfil');return p&&p.fromQuiz?'A medir no teste':'A2+'}
// Regra de setores (WR 01, 15/12 22:47): o crachá mostra o setor; a especialização é opcional e não aparece aqui.
const SETORES=['Tech','Finance','Supply Chain','Sales','People','Marketing','Legal','Health','Engineering'];
const SETOR_ANTIGO={'SAP':'Tech','TI e Cloud':'Tech','Finanças':'Finance','Bancos':'Finance','Mercado Financeiro':'Finance','Logística':'Supply Chain','Indústria':'Engineering','Saúde':'Health'};
// Sem setor escolhido, fica vazio: nada de supor Tech (achado do Codex no PR #22).
// Nome oficial em inglês fica no código e no localStorage; a tela mostra o português (lista oficial de 23/12).
const SETOR_PT={'Tech':'Tecnologia','Finance':'Mercado financeiro','Supply Chain':'Logística e suprimentos','Sales':'Comercial','People':'RH','Marketing':'Marketing','Legal':'Jurídico','Health':'Saúde','Engineering':'Engenharia'};
Object.keys(SETOR_PT).forEach(k=>{SETOR_ANTIGO[SETOR_PT[k]]=k});
function setorPt(k){return SETOR_PT[k]||k||''}
function setor(){const v=read('spla_setor');if(SETORES.includes(v))return v;const p=read('perfil'),a=p&&p.area;if(!a)return '';if(SETORES.includes(a))return a;return SETOR_ANTIGO[a]||''}
const ESPECS={'Tech':['ERP & Systems (SAP, TOTVS, Oracle, Salesforce)','Software Dev','Data & AI','Cloud & Infra','Cybersecurity'],'Finance':['Banking','Insurance','Fintech','Investments'],'Supply Chain':['Logistics','Procurement','Operations'],'Sales':['B2B Sales','Retail','Customer Success'],'People':['Recruiting','Learning & Development','HR Business Partner'],'Marketing':['Digital','Brand','Growth'],'Legal':['Corporate','Compliance','Contracts'],'Health':['Hospitals','Pharma','Healthtech'],'Engineering':['Manufacturing','Construction','Energy']};
const ESPEC_PT={'ERP & Systems (SAP, TOTVS, Oracle, Salesforce)':'ERP & Sistemas (SAP, TOTVS, Oracle, Salesforce)','Software Dev':'Desenvolvimento de software','Data & AI':'Dados e IA','Cloud & Infra':'Nuvem e infraestrutura','Cybersecurity':'Cibersegurança','Banking':'Bancos','Insurance':'Seguros','Fintech':'Fintech','Investments':'Investimentos','Logistics':'Logística','Procurement':'Compras','Operations':'Operações','B2B Sales':'Vendas B2B','Retail':'Varejo','Customer Success':'Sucesso do cliente','Recruiting':'Recrutamento','Learning & Development':'Treinamento e desenvolvimento','HR Business Partner':'Business Partner de RH','Digital':'Marketing digital','Brand':'Marca','Growth':'Growth','Corporate':'Direito empresarial','Compliance':'Compliance','Contracts':'Contratos','Hospitals':'Hospitais','Pharma':'Indústria farmacêutica','Healthtech':'Healthtech','Manufacturing':'Manufatura','Construction':'Construção','Energy':'Energia'};
const ESPEC_ANTIGA={'ERP & Sistemas (SAP, TOTVS, Oracle, Salesforce)':'ERP & Systems (SAP, TOTVS, Oracle, Salesforce)'};
function especs(){const v=read('spla_especializacoes'),list=ESPECS[setor()]||[];return Array.isArray(v)?v.map(x=>ESPEC_ANTIGA[x]||x).filter(x=>list.includes(x)).slice(0,2):[]}
function setorCardHtml(){
 const s=setor(),list=ESPECS[s]||[],on=especs();
 return '<div class="card" id="v4-setor"><div class="row between"><b>Setor e especializações</b><span class="tag">troque quando quiser</span></div>'
  +'<div class="small muted">'+(s?'Seu setor (aparece no crachá)':'Escolha seu setor. Ele aparece no crachá.')+'</div>'
  +'<div class="row wrap v4-setores" data-one="1" role="group" aria-label="Seu setor (escolha 1)">'+SETORES.map(x=>'<button type="button" class="chip'+(x===s?' on':'')+'" data-setor="'+x+'">'+esc(setorPt(x))+'</button>').join('')+'</div>'
  +(list.length?'<div class="small muted">Especializações em '+esc(setorPt(s))+' (até 2, opcional)</div><div class="row wrap v4-especs" data-max="2" role="group" aria-label="Especializações (até 2)">'+list.map(x=>'<button type="button" class="chip'+(on.includes(x)?' on':'')+'" data-espec="'+esc(x)+'">'+esc(ESPEC_PT[x]||x)+'</button>').join('')+'</div>':'')
  +'<div class="tiny muted">A especialização só troca o vocabulário e as cenas das suas sessões. Nível, cor e pontuação são os mesmos em todos os setores.</div></div>';
}
document.addEventListener('click',e=>{const c=e.target.closest('#v4-setor .chip');if(!c)return;setTimeout(()=>{try{
 if(c.dataset.setor){if(read('spla_setor')!==c.dataset.setor){localStorage.setItem('spla_setor',JSON.stringify(c.dataset.setor));localStorage.removeItem('spla_especializacoes')}paintProfile();return}
 localStorage.setItem('spla_especializacoes',JSON.stringify([...document.querySelectorAll('#v4-setor .v4-especs .chip.on')].map(x=>x.dataset.espec)))}catch(_){}},0)});
function companyName(){
 const c=read('cartaoPaulista');
 if(!c)return '';
 const set=Object.prototype.hasOwnProperty.call(c,'company')||Object.prototype.hasOwnProperty.call(c,'logo');
 const name=String(c.company||'').trim();
 return set&&name?name:'';
}
function rankMode(){
 if(DEMO){try{const v=sessionStorage.getItem('spla_rank_preview');if(v==='turma'||v==='empresa')return v}catch(_){}}
 return companyName()?'empresa':'turma';
}
function todayKey(){const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}
function daySteps(){const st=read('rotinaState')||{};return (st.days&&st.days[todayKey()]&&st.days[todayKey()].steps)||{}}
function progress(){
 const steps=daySteps();
 const done=PLAN.filter(s=>steps[s.key]&&steps[s.key].done).length;
 return {done,total:PLAN.length,p:PLAN.length?Math.round(done/PLAN.length*100):0};
}
function streak(){
 const st=read('rotinaState')||{};
 const days=Object.keys(st.days||{}).filter(k=>Object.values((st.days[k]&&st.days[k].steps)||{}).some(s=>s&&s.done)).sort();
 if(!days.length)return 0;
 let n=1;
 for(let i=days.length-1;i>0;i--){
  const a=new Date(days[i]+'T12:00:00'),b=new Date(days[i-1]+'T12:00:00');
  if((a-b)/86400000===1)n++;else break;
 }
 return n;
}
function bonus(){return progress().done*15}
function swapLogos(root){
 (root||document).querySelectorAll('.logo').forEach(el=>{
  if(el.querySelector('.v4-word'))return;
  el.innerHTML='<img class="v4-word" alt="São Paulo Languages Academy" src="'+LOGO+'">';
 });
}
function swapFaces(root){
 (root||document).querySelectorAll('img').forEach(img=>{
  const s=img.getAttribute('src')||'';
  if(/tema\/chars\//.test(s))return;
  if(/lili/.test(s))img.src=BASE+'chars/lili.webp';
  else if(/erick/.test(s))img.src=BASE+'chars/erick.webp';
  else if(/sophia|turma\.webp/.test(s))img.src=BASE+'chars/sophia.webp';
 });
}
function relabel(root){
 const mode=rankMode();
 const rank=mode==='empresa'?'Desafio semanal da equipe, na empresa':'Desafio semanal da turma';
 const walker=document.createTreeWalker(root||document.body,NodeFilter.SHOW_TEXT,{acceptNode(n){
  if(!n.nodeValue||!n.nodeValue.trim())return NodeFilter.FILTER_REJECT;
  const p=n.parentElement;if(!p||/^(SCRIPT|STYLE)$/.test(p.tagName))return NodeFilter.FILTER_REJECT;
  return NodeFilter.FILTER_ACCEPT;
 }});
 const nodes=[];while(walker.nextNode())nodes.push(walker.currentNode);
 nodes.forEach(n=>{
  let t=n.nodeValue;
  t=t.replace(/\bComunidade\b/g,'Squad').replace(/\bcomunidade\b/g,'Squad');
  const renamed=t!==n.nodeValue;
  const short=t.length<160;
  const hit=/Capital|Divisão Mirante|Em Stretch|Nove de Julho|Rota até a Paulista|Faria Lima|Rua da Consolação|Rua Augusta|Avenida Paulista/.test(t);
  if(!hit){if(renamed)n.nodeValue=t;return}
  t=t.replace(/Divisão Mirante\s*·\s*Top 8%(?:\s*\(exemplo\))?/g,rank);
  t=t.replace(/Divisão Mirante/g,'Desafio semanal');
  t=t.replace(/Em Stretch/g,'Meta do dia');
  t=t.replace(/\bCapital\b/g,'VOZ');
  if(short){
   t=t.replace(/A2\+\s*·\s*(?:Av\.\s*)?Nove de Julho/g,'Projeto 03 · Daily e update curto');
   t=t.replace(/(?:Av\.\s*)?Nove de Julho/g,'Projeto 03 · Daily e update curto');
   t=t.replace(/Rua da Consolação/g,'Projeto 04 · B1');
   t=t.replace(/Av\.\s*Brigadeiro Faria Lima|Faria Lima/g,'Projeto 05 · B2');
   t=t.replace(/Rua Augusta/g,'Projeto 06 · C1');
   t=t.replace(/Avenida Paulista/g,'Projeto 07 · C2');
   t=t.replace(/Rota até a Paulista/g,'Rota dos níveis');
   t=t.replace(/\s*—\s*/g,', ');
   t=t.replace(/—/g,', ');
  }
  if(t!==n.nodeValue)n.nodeValue=t;
 });
}
function tabs(current){
 const html=TABS.map(t=>'<button type="button" data-go="'+t.go+'" data-v4="'+t.id+'"'+(t.on(current,routeArg)?' class="on" aria-current="page"':'')+'>'+ICONS[t.icon]+'<span>'+t.label+'</span></button>').join('');
 document.querySelectorAll('.tabbar').forEach(bar=>{bar.innerHTML=html;bar.classList.add('v4-tabs')});
 const side=document.getElementById('dnav');
 if(side)side.innerHTML=TABS.map(t=>'<button type="button" data-go="'+t.go+'" data-v4="'+t.id+'"'+(t.on(current,routeArg)?' class="on"':'')+'>'+ICONS[t.icon]+'<span>'+t.label+'</span></button>').join('')+'<button type="button" data-go="about"'+(current==='about'?' class="on"':'')+'>'+ICONS.badge+'<span>Sobre</span></button>';
}
function ensureBar(id){
 const s=document.getElementById(id);if(!s||s.querySelector(':scope>.tabbar'))return;
 const bar=document.createElement('nav');bar.className='tabbar';bar.setAttribute('aria-label','Abas');s.appendChild(bar);
}
function placeSeg(screen,which){
 if(!screen)return;
 let bar=screen.querySelector(':scope>.v4-seg');
 if(!bar){
  bar=document.createElement('div');bar.className='v4-seg';bar.setAttribute('role','tablist');bar.setAttribute('aria-label','Revisão ou Prática');
  bar.innerHTML='<button type="button" role="tab" data-go="m-warm" data-seg="revisao">Revisão</button><button type="button" role="tab" data-go="practice~pratica" data-seg="pratica">Prática</button>';
  const sc=screen.querySelector(':scope>.scroll');
  screen.insertBefore(bar,sc);
 }
 bar.querySelector('[data-seg="revisao"]').classList.toggle('on',which==='revisao');
 bar.querySelector('[data-seg="pratica"]').classList.toggle('on',which==='pratica');
 bar.querySelector('[data-seg="revisao"]').setAttribute('aria-selected',which==='revisao');
 bar.querySelector('[data-seg="pratica"]').setAttribute('aria-selected',which==='pratica');
}
function praticaView(on){
 const screen=document.getElementById('practice');if(!screen)return;
 screen.classList.toggle('v4-pratica',!!on);
 const native=screen.querySelector('.cpi-native');
 if(native&&on)native.open=true;
 if(on)placeSeg(screen,'pratica');
 else{const bar=screen.querySelector(':scope>.v4-seg');if(bar)bar.remove()}
}
function unitHead(){
 let theme='Daily e update curto', n='03', title='Status da semana: atrasado ou no prazo?';
 try{
  const mt=window.mergeTest, ep=mt&&mt.EPS&&mt.SESSION&&mt.EPS.find(e=>e.id===mt.SESSION.ep);
  if(ep){
   const raw=String(ep.unitT||'');
   const bits=raw.split('·').map(s=>s.trim()).filter(Boolean);
   if(bits[0])theme=bits[0];
   const m=raw.match(/Missão\s+(\d+)/);
   if(m)n=String(m[1]).padStart(2,'0');
   if(ep.t)title=ep.t;
  }
 }catch(_){}
 return {theme,n,title};
}
function paintTrail(){
 const host=document.getElementById('cpi-practice');if(!host)return;
 const g=progress(), steps=daySteps(), u=unitHead(), p=person();
 let cur=PLAN.findIndex(s=>!(steps[s.key]&&steps[s.key].done));
 const allDone=cur<0; if(allDone)cur=PLAN.length-1;
 const face=p.photo?'<img src="'+esc(p.photo)+'" alt="">':'<b>'+esc((p.name||'S').slice(0,1).toUpperCase())+'</b>';
 const lvl=esc(String(p.level||level()).split('·')[0].trim());
 let nodes='', y=8; const tops=[];
 PLAN.forEach((s,i)=>{
  const state=allDone||i<cur?'done':i===cur?'cur':'wait';
  const go=state==='wait'?PLAN[cur].go:s.go;
  tops.push(y);
  nodes+='<button type="button" class="v4-node '+state+' k-'+s.kind+'" style="top:'+y+'px" data-go="'+go+'" aria-label="'+esc(s.name)+'">'+ICONS[s.kind]+(state==='done'?'<i class="ok" aria-hidden="true"></i>':'')+'</button>';
  if(state==='cur')nodes+='<div class="v4-card" style="top:'+(y-4)+'px"><div class="k">'+esc(s.min.toUpperCase())+'</div><b>'+esc(s.name)+'</b><button class="btn primary" type="button" data-go="'+s.go+'">Começar</button></div>';
  y+=state==='cur'?148:78;
 });
 const lineH=Math.max(24,(tops[tops.length-1]||0)-(tops[0]||0));
 host.innerHTML='<div class="v4-top"><div class="v4-avwrap"><button type="button" class="v4-av" style="--p:'+g.p+'%" data-v4-av aria-haspopup="menu" aria-expanded="false" aria-label="Abrir Perfil e Progresso de '+esc(p.name)+'">'+face+'</button><div class="v4-avmenu" role="menu" hidden><button type="button" data-go="profile">Perfil</button><button type="button" data-go="progress">Progresso</button></div></div><span class="v4-lvl">'+lvl+'</span><span class="v4-stat"><span class="v4-ring" style="--p:'+g.p+'%" aria-hidden="true"></span> Meta do dia '+g.done+'/'+g.total+' <span aria-hidden="true">◆ '+bonus()+'</span></span></div><div class="v4-quick"><button type="button" data-go="community"><b>Comunidade</b><small>Desafio semanal</small></button><button type="button" data-go="home"><b>Hoje</b><small>Painel do dia</small></button></div><div class="v4-hd"><div class="ov">PROJETO '+esc(u.n)+' <i></i> '+esc(u.theme.toUpperCase())+'</div><h2>'+esc(u.title)+'</h2></div><div class="v4-prog"><span>'+g.done+' de '+g.total+' etapas</span><div class="b"><i style="width:'+g.p+'%"></i></div><span>Bônus no fim</span></div><div class="v4-map" style="min-height:'+(y+28)+'px"><div class="v4-rail done" style="top:'+((tops[0]||0)+28)+'px;height:'+lineH+'px"></div>'+nodes+'</div>';
 const fala=document.createElement('button');fala.type='button';fala.className='v4-fala';fala.dataset.go='fala-relampago';
 const fb=document.createElement('b');fb.textContent='Fala relâmpago';
 const fs=document.createElement('small');fs.textContent='2 min, 1,5 min e 1 min · 2 a 3 vezes por semana · com a Marie';
 fala.append(fb,fs);host.appendChild(fala);
}
function hubLinks(){
 return '<div class="v4-hub"><button type="button" data-go="progress">Progresso</button><button type="button" data-go="home">Hoje</button></div><p class="v4-hublinks"><button type="button" data-go="about">Sobre</button><button type="button" data-go="community">Comunidade</button>'+(!DEMO?'<button type="button" data-go="prontuario">Meu prontuário</button>':'<button type="button" data-go="quiz">Ajustar meu plano</button>')+'</p>';
}
function peerById(id){return PEERS.find(p=>p.id===id)||null}
function peerPlace(p){
 return rankMode()==='empresa'?p.empresa:p.turma;
}
function peerHtml(p){
 const face=p.photo?'<img src="'+esc(p.photo)+'" alt="Foto de '+esc(p.first)+'">':'<span class="quiz-initial">'+esc(p.first.slice(0,1))+'</span>';
 const logo=p.logo?'<img src="'+esc(p.logo)+'" alt="Logo '+esc(p.empresa)+'">':'';
 const place=p.empresa?esc(p.empresa):esc(p.turma);
 return '<div class="v4-full"><div class="hero" data-company-ready="'+(p.logo?'true':'false')+'"><div class="avatar-wrap"><div class="frame">'+face+'</div></div><div class="name">'+esc(p.first)+'</div><div class="lvl">'+esc(p.nivel)+'</div><div class="company">'+logo+'<div><div class="co">'+place+'</div><div class="sub">'+esc(setorPt(p.area))+'</div></div></div></div></div><div class="v4-sheet"><div class="rowx"><div><b>Constância</b></div><b class="n">'+esc(p.streak)+' dias</b></div><div class="rowx"><div><b>VOZ</b></div><b class="n">'+esc(p.bonus)+'</b></div><div class="rowx"><div><b>Conquista</b><p>'+esc(p.conquista)+'</p></div></div><div class="rowx"><div><b>'+(rankMode()==='empresa'?'Empresa':'Turma')+'</b></div><b class="n">'+esc(peerPlace(p))+'</b></div><p class="note">Só o que um crachá de empresa mostra: foto, primeiro nome, nível, turma ou empresa, área, conquista, bônus e constância. Sem e-mail, telefone, sobrenome, CPF, nascimento ou endereço.</p></div>';
}
function storiesHtml(){
 const people=PEERS.map(p=>'<button type="button" data-peer="'+p.id+'"><img src="'+esc(p.photo)+'" alt=""><small>'+esc(p.first)+'</small></button>').join('');
 const teams=[{go:'leagues',logo:CO+'logo-nexa.png',name:'Nexa'},{go:'c-groups',logo:CO+'logo-orbitas.png',name:'Órbitas'},{go:'c-challenge',logo:CO+'logo-atlasul.png',name:'Atlasul'}].map(t=>'<button type="button" data-go="'+t.go+'"><img src="'+esc(t.logo)+'" alt=""><small>'+esc(t.name)+'</small></button>').join('');
 return '<div class="v4-stories" aria-label="Colegas e empresas">'+people+teams+'</div>';
}
function heartIcon(){
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('width','18');svg.setAttribute('height','18');svg.setAttribute('aria-hidden','true');
 const path=document.createElementNS('http://www.w3.org/2000/svg','path');
 path.setAttribute('d','M12 19s-7-4.4-7-9a4 4 0 0 1 7-2 4 4 0 0 1 7 2c0 4.6-7 9-7 9z');
 path.setAttribute('fill','none');path.setAttribute('stroke','currentColor');path.setAttribute('stroke-width','1.7');
 svg.appendChild(path);return svg;
}
function safePhoto(url){return /^data:image\/(?:png|jpeg|webp|gif);base64,[a-z0-9+/]+={0,2}$/i.test(String(url||''))}
function squadBag(){return 'spla_squad:'+encodeURIComponent(nome()||'demo')}
function squadRead(part, fallback){
 try{const all=JSON.parse(localStorage.getItem(squadBag())||'{}');return all[part]!=null?all[part]:fallback}catch(_){return fallback}
}
function squadWrite(part, value){
 try{const all=JSON.parse(localStorage.getItem(squadBag())||'{}');all[part]=value;localStorage.setItem(squadBag(), JSON.stringify(all));return true}catch(_){return false}
}
function squadPosts(){const list=squadRead('feed', []);return Array.isArray(list)?list:[]}
function saveSquadPost(text){
 const list=squadPosts();
 list.unshift({t:String(text),at:Date.now()});
 return squadWrite('feed', list.slice(0,12));
}
function squadProfile(){
 const base={cargo:'Analista',depto:'Finanças',ava:'jo',photo:''};
 const saved=squadRead('me', {});
 return Object.assign(base, saved&&typeof saved==='object'?saved:{});
}
function saveSquadProfile(p){return squadWrite('me', {cargo:p.cargo,depto:p.depto,ava:p.ava,photo:safePhoto(p.photo)?p.photo:''})}
function squadReactions(){const all=squadRead('react', {});return all&&typeof all==='object'?all:{}}
function saveReaction(key, patch){
 const all=squadReactions();
 all[key]=Object.assign({like:false,comments:[]}, all[key], patch);
 return squadWrite('react', all);
}
function keepDraft(p){
 const cargo=document.getElementById('v4-cargo'), depto=document.getElementById('v4-depto');
 if(cargo)p.cargo=cargo.value;
 if(depto)p.depto=depto.value;
 return p;
}
function meFaceNode(large){
 const p=squadProfile();
 const wrap=document.createElement('span');wrap.className='v4-ava'+(large?' lg':'');
 const peer=PEERS.find(x=>x.id===p.ava);
 const src=safePhoto(p.photo)?p.photo:(peer?peer.photo:'');
 if(src){const img=document.createElement('img');img.alt='';img.src=src;wrap.appendChild(img)}
 else wrap.textContent=(nome()||'S').slice(0,1).toUpperCase();
 return wrap;
}
const SQUAD_NAV=[['community','Feed'],['batalhas','Batalhas'],['leagues','Ligas'],['c-groups','Grupos']];
function squadNav(root){
 if(!root)return;
 const seg=root.querySelector('.cseg');if(!seg)return;
 const here=root.id;
 seg.replaceChildren();
 SQUAD_NAV.forEach(([go,label])=>{
  const a=document.createElement('a');a.href='#'+go;a.textContent=label;if(go===here)a.className='on';seg.appendChild(a);
 });
 if(!root.querySelector('.v4-more')){
  const more=document.createElement('p');more.className='v4-hublinks v4-more';
  [['#c-challenge','Desafio'],['#c-rooms','Salas'],['#c-rules','Regras'],['#capital','VOZ']].forEach(([href,label])=>{
   const a=document.createElement('a');a.href=href;a.textContent=label;more.appendChild(a);
  });
  seg.after(more);
 }
}
function dressPost(post){
 if(!post||post.querySelector('.v4-acts'))return;
 const text=(post.querySelector('.bd')||post).textContent.replace(/\s+/g,' ').trim().slice(0,140);
 const acts=document.createElement('div');acts.className='v4-acts';
 const like=document.createElement('button');like.type='button';like.className='v4-like';like.setAttribute('aria-pressed','false');
 like.appendChild(heartIcon());const ls=document.createElement('span');ls.textContent='Curtir';like.appendChild(ls);
 const com=document.createElement('button');com.type='button';com.className='v4-com';com.setAttribute('aria-expanded','false');com.textContent='Comentar';
 const sh=document.createElement('button');sh.type='button';sh.className='v4-sh';sh.textContent='Compartilhar';sh.dataset.share=text;
 acts.append(like,com,sh);
 const coms=document.createElement('div');coms.className='v4-coms';coms.hidden=true;
 ['Boa frase.','Usei essa hoje.','Mando para o meu time.'].forEach(r=>{
  const b=document.createElement('button');b.type='button';b.dataset.react=r;b.textContent=r;coms.appendChild(b);
 });
 const thread=document.createElement('div');thread.className='v4-thread';coms.appendChild(thread);
 post.append(acts,coms);
}
function mountFeed(){
 const narrow=document.querySelector('#community .narrow');if(!narrow)return;
 const sc=document.querySelector('#community>.scroll');
 squadNav(document.getElementById('community'));
 let box=document.getElementById('v4-social');
 if(!box){box=document.createElement('div');box.id='v4-social'}
 let top=document.getElementById('v4-topfeed');
 if(!top){top=document.createElement('div');top.id='v4-topfeed';top.className='narrow'}
 const h2=narrow.querySelector('h2')||top.querySelector('h2');
 const seg=document.querySelector('#community .cseg');
 const more=document.querySelector('#community .v4-more');
 if(h2)top.appendChild(h2);
 if(seg)top.appendChild(seg);
 if(more)top.appendChild(more);
 top.appendChild(box);
 if(sc&&top.parentElement!==sc)sc.prepend(top);
 const me=squadProfile();
 const stories=[{go:'batalhas',k:'+3',t:'sua squad subiu 3 posições'},{go:'leagues',k:'2ª',t:'semana 2 da temporada'},{go:'c-challenge',k:'TI',t:'desafio para o TI'},{go:'squad-perfil',k:'A2+',t:'nível no crachá'}];
 const week=document.createElement('div');week.className='v4-week';week.setAttribute('aria-label','Resumo da semana');
 stories.forEach(s=>{
  const b=document.createElement('button');b.type='button';b.dataset.go=s.go;
  const k=document.createElement('b');k.textContent=s.k;const sm=document.createElement('small');sm.textContent=s.t;
  b.append(k,sm);week.appendChild(b);
 });
 const you=document.createElement('button');you.type='button';you.className='v4-you';you.dataset.go='squad-perfil';
 you.appendChild(meFaceNode());
 const who=document.createElement('span');
 const nb=document.createElement('b');nb.textContent=nome().split(/\s+/)[0];
 const ns=document.createElement('small');ns.textContent=me.cargo+' · '+me.depto+' · 128 seguidores';
 who.append(nb,ns);you.appendChild(who);
 const rh=document.createElement('p');rh.className='v4-rh';rh.textContent='Missão de Equipe: em construção. No piloto, desafio coletivo e opcional, sem posição de pessoas. Posts levam texto, métrica e conquista. Sem áudio guardado. Curtir não dá VOZ e não muda o desafio. Conteúdo entre empresas: moderado pelo RH da empresa. Pessoas e números são fictícios.';
 const posts=[...squadPosts().map(p=>({mine:true,name:nome().split(/\s+/)[0],meta:me.cargo+' · '+me.depto+' · agora',body:String(p.t||''),mark:'(você · exemplo)'})),
  {name:'Marina',meta:'Nexa · Finanças · B1',body:'Te desafio, TI: responda em 2 frases por que o relatório atrasou. Exercício compartilhado.',mark:'(exemplo)',av:'M'},
  {name:'Rafael',meta:'Órbitas · TI · A2 · 8 dias',body:'Sequência de 8 dias. Nível A2 no crachá.',mark:'(exemplo)',av:'R',gold:true}];
 box.replaceChildren(week,you,rh);
 posts.forEach(item=>{
  const art=document.createElement('article');art.className='post'+(item.mine?' v4-mine':'');
  const row=document.createElement('div');row.className='row';row.style.gap='10px';
  if(item.mine)row.appendChild(meFaceNode());
  else{const av=document.createElement('span');av.className='av'+(item.gold?' y':'');av.textContent=item.av;row.appendChild(av)}
  const info=document.createElement('div');info.style.flex='1';
  const b=document.createElement('b');b.textContent=item.name;
  const mark=document.createElement('span');mark.className='tiny muted';mark.textContent=' '+item.mark;
  const meta=document.createElement('div');meta.className='meta';meta.textContent=item.meta;
  info.append(b,mark,meta);row.appendChild(info);
  const bd=document.createElement('div');bd.className='bd';bd.textContent=item.body;
  art.append(row,bd);box.appendChild(art);
 });
 document.querySelectorAll('#community .narrow > .post, #community .narrow > .note').forEach(n=>{n.hidden=true});
 document.querySelectorAll('#community .post').forEach(dressPost);
 document.querySelectorAll('#v4-social .post').forEach(post=>{
  const key=(post.querySelector('.bd')||{}).textContent||'';
  const saved=squadReactions()[key];if(!saved)return;
  if(saved.like){const like=post.querySelector('.v4-like');if(like){like.classList.add('on');like.setAttribute('aria-pressed','true');const s=like.querySelector('span');if(s)s.textContent='Curtido'}}
  const thread=post.querySelector('.v4-thread');
  (saved.comments||[]).forEach(r=>{if(thread&&!thread.textContent.includes(r)){const p=document.createElement('p');p.textContent=r;thread.appendChild(p)}});
 });
 if(!box.querySelector('.v4-duo')){
  const duo=document.createElement('div');duo.className='v4-duo';
  const tag=document.createElement('span');tag.textContent='em breve';
  const b=document.createElement('b');b.textContent='Desafio em dupla';
  const s=document.createElement('small');s.textContent='Cada pessoa fala a sua parte com a Marie. A missão fecha quando as duas concluem.';
  duo.append(tag,b,s);box.appendChild(duo);
 }
 const cap=document.querySelector('#profile .capcard');
 if(cap)box.appendChild(cap);
}
function paintBatalhas(){
 const el=document.getElementById('batalhas-body');if(!el||el.dataset.ready)return;
 el.dataset.ready='1';
 el.replaceChildren();
 const note=document.createElement('p');note.className='v4-rh';note.textContent='Placar de exemplo. Moderado pelo RH da empresa.';
 el.appendChild(note);
 [['Squad × squad','Nexa Logística','Órbitas Tech','4.128','3.994',true],['Setor × setor','Tecnologia','Mercado financeiro','1.240','1.086',true],['Empresa × empresa','Nexa Logística','Atlasul Bank','389','402',false]].forEach(([title,a,b,sa,sb,live])=>{
  const h=document.createElement('h3');h.textContent=title;el.appendChild(h);
  const line=document.createElement('div');line.className='v4-battleline'+(live?' live':'');
  const left=document.createElement('div');const lb=document.createElement('b');lb.textContent=a;const ls=document.createElement('span');ls.textContent=sa;left.append(lb,ls);
  const mid=document.createElement('i');mid.textContent=live?'ao vivo':'semana';
  const right=document.createElement('div');const rb=document.createElement('b');rb.textContent=b;const rs=document.createElement('span');rs.textContent=sb;right.append(rb,rs);
  line.append(left,mid,right);el.appendChild(line);
 });
 const season=document.createElement('div');season.className='v4-season';
 const sb=document.createElement('b');sb.textContent='Temporada 3 · semana 2 de 4';
 const ss=document.createElement('span');ss.textContent='3 dias para fechar a semana. O placar da liga continua em Ligas.';
 const go=document.createElement('button');go.type='button';go.className='btn primary';go.dataset.go='leagues';go.textContent='Abrir ligas';
 season.append(sb,ss,go);el.appendChild(season);
}
function paintSocial(){
 const el=document.getElementById('squad-perfil-body');if(!el)return;
 const me=squadProfile();
 const first=nome().split(/\s+/)[0];
 el.replaceChildren();
 const rh=document.createElement('p');rh.className='v4-rh';rh.textContent='Crachá público de exemplo. Sem e-mail, telefone, sobrenome ou documento.';
 const hero=document.createElement('div');hero.className='v4-shero';
 const face=meFaceNode(true);
 const id=document.createElement('div');const nb=document.createElement('b');nb.textContent=first;const lv=document.createElement('span');lv.textContent=String(level()).split('·')[0].trim();id.append(nb,lv);
 hero.append(face,id);
 const counts=document.createElement('div');counts.className='v4-counts';
 [['128','seguidores'],['86','seguindo'],['5','conquistas']].forEach(([n,l])=>{
  const s=document.createElement('span');const b=document.createElement('b');b.textContent=n;const sm=document.createElement('small');sm.textContent=l;s.append(b,sm);counts.appendChild(s);
 });
 const coName=(person().company||'').trim()||'Sua empresa';
 const coLogo=person().logo||'';
 const co=document.createElement('div');co.className='v4-badgeco';
 if(coLogo){const logo=document.createElement('img');logo.src=coLogo;logo.alt='Logo '+coName;co.appendChild(logo)}
 const cot=document.createElement('div');const cob=document.createElement('b');cob.textContent=coName;const cos=document.createElement('small');cos.textContent=me.cargo+' · '+me.depto;cot.append(cob,cos);co.appendChild(cot);
 function field(label,id,value){
  const lab=document.createElement('label');lab.className='v4-field';lab.appendChild(document.createTextNode(label));
  const input=document.createElement('input');input.id=id;input.maxLength=40;input.value=value;lab.appendChild(input);return lab;
 }
 const avas=document.createElement('div');avas.className='v4-avas';avas.setAttribute('role','group');avas.setAttribute('aria-label','Escolher avatar');
 [{id:'jo',src:'',label:'Iniciais'},...PEERS.map(p=>({id:p.id,src:p.photo,label:p.first}))].forEach(a=>{
  const b=document.createElement('button');b.type='button';b.dataset.ava=a.id;if(me.ava===a.id&&!me.photo)b.className='on';
  if(a.src){const img=document.createElement('img');img.src=a.src;img.alt=a.label;b.appendChild(img)}
  else{const t=document.createElement('b');t.textContent=first.slice(0,1).toUpperCase();b.appendChild(t)}
  avas.appendChild(b);
 });
 const pick=document.createElement('button');pick.type='button';pick.className='v4-upload';pick.id='v4-pick';pick.textContent='Enviar foto';
 const file=document.createElement('input');file.type='file';file.id='v4-photo';file.accept='image/*';file.hidden=true;
 const sec=document.createElement('div');sec.className='sec';sec.textContent='Conquistas em destaque';
 const feats=document.createElement('div');feats.className='v4-feats';
 ['Status numa reunião semanal','12 dias de constância','Can-do: ticket por e-mail'].forEach(t=>{const s=document.createElement('span');s.textContent=t;feats.appendChild(s)});
 const save=document.createElement('button');save.type='button';save.className='btn primary';save.id='v4-save-me';save.textContent='Salvar no crachá';
 el.append(rh,hero,counts,co,field('Cargo','v4-cargo',me.cargo),field('Departamento','v4-depto',me.depto),avas,pick,file,sec,feats,save);
}
function paintCommunity(){
 const host=document.getElementById('cpi-community')||document.querySelector('#community>.scroll');if(!host)return;
 let card=document.getElementById('v4-rankcard');
 if(!card){card=document.createElement('section');card.id='v4-rankcard';card.className='v4-rankcard';host.prepend(card)}
 const mode=rankMode();
 const where=mode==='empresa'?'na empresa':'na squad';
 const n=mode==='empresa'?'3ª de 12':'4º de 30';
 const rows=PEERS.map(p=>'<button type="button" data-peer="'+p.id+'"><img class="ava" src="'+esc(p.photo)+'" alt=""><img class="mark" src="'+esc(p.logo)+'" alt=""><span><b>'+esc(p.first)+'</b><small>'+esc(p.empresa)+' · '+esc(p.nivel)+'</small></span></button>').join('');
 card.innerHTML=storiesHtml()+'<div class="k">COMUNIDADE</div><b>Desafio semanal, '+where+'</b><p>'+n+', de exemplo. Recomeça toda segunda. Toque uma pessoa para ver o crachá público.</p><div class="v4-peers">'+rows+'</div><div class="v4-hub"><button type="button" data-go="leagues">Ver ligas</button><button type="button" data-go="c-groups">Grupos</button><button type="button" data-go="c-challenge">Desafio</button></div><p class="v4-hublinks"><button type="button" data-go="c-rooms">Salas</button><button type="button" data-go="c-rules">Regras</button><button type="button" data-go="capital">VOZ</button><button type="button" data-go="season-end">Temporada</button></p>'+(DEMO?'<div class="v4-toggle"><button type="button" data-rank="turma"'+(mode==='turma'?' class="on"':'')+'>Turma</button><button type="button" data-rank="empresa"'+(mode==='empresa'?' class="on"':'')+'>Empresa</button></div>':'');
 const squadK=card.querySelector('.k');if(squadK)squadK.textContent='SQUAD';
 document.querySelectorAll('.cpi-personbadge').forEach(b=>{
  const name=(b.querySelector('strong')||{}).textContent||'';
  const id=name.startsWith('Marina')?'marina':name.startsWith('Rafael')?'rafael':name.startsWith('Patr')?'patricia':'';
  if(!id)return;
  b.dataset.peer=id;b.setAttribute('role','button');b.tabIndex=0;
 });
 mountFeed();
}
function paintLeague(){
 const sc=document.querySelector('#leagues>.scroll');if(!sc||sc.querySelector('.v4-arena'))return;
 const seg=sc.querySelector('.cseg');
 const arena=document.createElement('section');arena.className='v4-arena';
 arena.innerHTML='<div class="v4-count"><b>3</b><span>dias para fechar a semana</span></div><div class="v4-tiers" aria-label="Séries"><span>C</span><span>B</span><span class="on">A</span></div><div class="v4-podium"><button type="button" data-go="leagues"><img src="'+CO+'logo-orbitas.png" alt=""><b>2</b><small>Órbitas Tech</small></button><button type="button" class="gold" data-go="leagues"><img src="'+CO+'logo-nexa.png" alt=""><b>1</b><small>Nexa Logística</small></button><button type="button" data-go="leagues"><img src="'+CO+'logo-atlasul.png" alt=""><b>3</b><small>Atlasul Bank</small></button></div><p class="tiny">Pódio de exemplo. A tabela da Série A, o confronto e a sua contribuição continuam abaixo.</p><div class="v4-battle"><div><img src="'+CO+'logo-nexa.png" alt=""><b>Nexa Logística</b><span>4.128</span><em>+1 nesta hora</em></div><i>×</i><div><img src="'+CO+'logo-orbitas.png" alt=""><b>Órbitas Tech</b><span>3.994</span><em>rival da semana</em></div></div><div class="v4-xp"><span>Sessões da semana</span><div class="b"><i style="width:64%"></i></div><span>64%</span></div><div class="v4-zones"><span class="up">Sobe</span><span class="me">Sua faixa</span><span class="dn">Cai</span></div><div class="v4-event"><b>Semana da Entrevista</b><span>Começa na segunda. Missões da turma e uma medalha no fim. Exemplo.</span></div>';
 if(seg)seg.after(arena);else sc.prepend(arena);
}
function paintGroups(){
 const sc=document.querySelector('#c-groups>.scroll');if(!sc||sc.querySelector('.v4-gcovers'))return;
 const seg=sc.querySelector('.cseg');
 const box=document.createElement('div');box.className='v4-gcovers';
 box.innerHTML=[{href:'#c-groups',logo:CO+'logo-nexa.png',name:'Nexa Logística',sub:'Grupo da empresa · 37 colegas'},{href:'#c-groups',logo:CO+'logo-orbitas.png',name:'Órbitas Tech',sub:'Tech · 638 colegas'},{href:'#leagues',logo:CO+'logo-atlasul.png',name:'Atlasul Bank',sub:'Liga de empresas'},{href:'#c-rooms',logo:CO+'logo-vertice.png',name:'Vértice Cloud',sub:'Salas de texto · Etapa 2'},{href:'#c-groups',logo:CO+'logo-calhau.png',name:'Calhau Indústria',sub:'Engineering · 221 colegas'}].map(g=>'<a class="cover" href="'+g.href+'"><img src="'+g.logo+'" alt=""><b>'+g.name+'</b><small>'+g.sub+'</small></a>').join('');
 if(seg)seg.after(box);else sc.prepend(box);
}
function commas(root){
 if(!root)return;
 const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT,{acceptNode(n){
  if(!n.nodeValue||n.nodeValue.indexOf('—')<0)return NodeFilter.FILTER_REJECT;
  const p=n.parentElement;if(!p||/^(SCRIPT|STYLE)$/.test(p.tagName))return NodeFilter.FILTER_REJECT;
  return NodeFilter.FILTER_ACCEPT;
 }});
 const nodes=[];while(walker.nextNode())nodes.push(walker.currentNode);
 nodes.forEach(n=>{n.nodeValue=n.nodeValue.replace(/\s*—\s*/g,', ')});
}
function metaRing(){
 const g=progress();
 const label='Meta do dia '+g.done+'/'+g.total;
 document.querySelectorAll('.cpi-hero .cpi-idmeta, .cpi-practicebar .cpi-minicap').forEach(host=>{
  let ring=host.querySelector('.v4-metaring');
  if(!ring){ring=document.createElement('span');ring.className='v4-metaring';host.appendChild(ring)}
  ring.style.setProperty('--p',g.p+'%');
  ring.textContent=g.done+'/'+g.total;
  ring.setAttribute('aria-label',label);
 });
}
function projetoLabels(root){
 const walker=document.createTreeWalker(root||document.body,NodeFilter.SHOW_TEXT,{acceptNode(n){
  if(!n.nodeValue||!/Missão \d+/.test(n.nodeValue))return NodeFilter.FILTER_REJECT;
  const p=n.parentElement;if(!p||/^(SCRIPT|STYLE)$/.test(p.tagName))return NodeFilter.FILTER_REJECT;
  return NodeFilter.FILTER_ACCEPT;
 }});
 const nodes=[];while(walker.nextNode())nodes.push(walker.currentNode);
 nodes.forEach(n=>{n.nodeValue=n.nodeValue.replace(/Missão (\d+)/g,(_,d)=>'Projeto '+String(d).padStart(2,'0'))});
}
function welcome(){
 const w=document.getElementById('welcome');if(!w||w.querySelector('.v4-stage'))return;
 const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const stage=document.createElement('div');stage.className='v4-stage';
 stage.innerHTML=(reduce?'':'<video class="v4-video" autoplay muted loop playsinline poster="'+BASE+'cidade-poster.jpg"><source src="'+BASE+'cidade-loop.webm" type="video/webm"><source src="'+BASE+'cidade-loop.mp4" type="video/mp4"></video>')+'<img class="v4-poster" alt="" src="'+BASE+'cidade-poster.jpg"'+(reduce?'':' hidden')+'><div class="v4-shade"></div><div class="v4-floor" aria-hidden="true"><i></i></div><div class="v4-brand"><img alt="São Paulo Languages Academy" src="'+LOGO+'"></div><div class="v4-copy"><div class="ov">SÃO PAULO LANGUAGES ACADEMY</div><h1>O inglês do seu trabalho, <em>em outro nível.</em></h1><p class="lead">Conversa com IA, trilha guiada e feedback de verdade. Conectando sua voz ao ritmo do mundo.</p><button type="button" class="v4-sci" data-go="base"><span class="ico" aria-hidden="true">⚗</span><span><b>Método Voz em Movimento · SPLA</b><span>300+ autores citados · 150+ publicações com DOI</span></span></button></div>';
 w.appendChild(stage);
 const start=w.querySelector('.foot .btn.primary');if(start)start.textContent='Começar agora';
 const foot=w.querySelector('.foot');
 if(foot&&!foot.querySelector('.v4-row')){
  const row=document.createElement('div');row.className='v4-row';
  [...foot.querySelectorAll('.btn.text,.spla-inspo')].forEach(b=>row.appendChild(b));
  foot.appendChild(row);
 }
 if(!reduce){const v=stage.querySelector('video');const poster=stage.querySelector('.v4-poster');
  if(v){v.muted=true;v.defaultMuted=true;v.playsInline=true;v.setAttribute('playsinline','');v.setAttribute('webkit-playsinline','');
   const showPoster=()=>{if(poster)poster.hidden=false};
   v.addEventListener('error',showPoster);
   v.addEventListener('playing',()=>{if(poster)poster.hidden=true});
   v.play().catch(showPoster);}
 }
}
function screens(){
 const phone=document.getElementById('phone');if(!phone||document.getElementById('base'))return;
 const base=document.createElement('section');base.className='screen';base.id='base';
 /* Página de metodologia: Método Voz em Movimento (#255), 16 métodos com selo de status (#257).
    Selos: "Já no app" = funciona nesta demonstração; "No piloto" = implementado no app de produção (Registry, #242);
    "Em construção" = até especificado. Atualizar aqui quando o Registry M01-M16 mudar. */
 const SELO={app:['Já no app','ok'],piloto:['No piloto','pil'],obra:['Em construção','obra']};
 const METODOS=[
  ['Ponte',[['M01','Ponte do Português','app'],['M02','Frases Prontas para Falar','obra'],['M03','Vocabulário do Seu Trabalho','obra']]],
  ['Entrada',[['M04','Ler Ouvindo','obra'],['M05','Escuta Guiada: Pegue o Trecho','app'],['M06','Legenda sob Controle','obra'],['M07','Cenas Reais','obra']]],
  ['Fala',[['M08','Conversa Ancorada em Imagem','obra'],['M09','Missão de Conversa','obra'],['M10','Fluência 90, 60, 40','obra'],['M11','Pronúncia para Ser Entendido','obra']]],
  ['Memória e Direção',[['M12','Revisão 1, 3, 7','app'],['M13','Debrief com Nova Tentativa','obra'],['M14','Minha Memória Contestável','obra'],['M15','Próximo Passo MDP','piloto']]],
  ['Equipe',[['M16','Missão de Equipe','obra']]]];
 const AUTORES='Roediger e Karpicke (2006), Cepeda e colegas (2006), Odlin (1989), Nation (2007, 2013), Long (1996), Lyster e Saito (2010), Munro e Derwing (1995), Montero Perez e colegas (2013), Ryan e Deci (2000)';
 base.innerHTML='<div class="shead"><button class="ib" type="button" data-go="welcome" aria-label="Voltar"><svg class="i" aria-hidden="true"><use href="#i-back"/></svg></button><span class="ttl">Metodologia</span></div><div class="scroll"><p class="v4-mk">Método Voz em Movimento · SPLA</p><h1 class="h2">Inglês para falar no trabalho, na viagem e na vida, cena a cena, com 16 métodos nomeados.</h1><p class="lead">Começa na call. Não termina nela. Cada método vem da pesquisa sobre como se aprende uma língua e vira prática curta no app. O selo mostra em que estágio cada um está hoje.</p><div class="nums"><div class="n"><b>300+</b><span>autores citados na bibliografia</span></div><div class="n"><b>150+</b><span>publicações com DOI</span></div></div>'
  +METODOS.map(([fam,itens])=>'<div class="v4-fam"><h2>'+fam+'</h2><ul>'+itens.map(([c,n,s])=>'<li><span class="cod">'+c+'</span><span class="nm">'+n+'</span><span class="selo '+SELO[s][1]+'">'+SELO[s][0]+'</span></li>').join('')+'</ul></div>').join('')
  +'<div class="card v4-autores" style="margin-top:14px"><b>Autores clássicos na base do método</b><p>'+AUTORES+', entre outros.</p></div><p class="v4-ass">Conectando sua voz ao ritmo do mundo.</p></div>';
 phone.appendChild(base);
 const sheet=document.createElement('section');sheet.className='screen';sheet.id='v4-cracha';sheet.dataset.tab='profile';
 sheet.innerHTML='<div class="shead"><button class="ib" type="button" data-go="community" aria-label="Fechar"><svg class="i" aria-hidden="true"><use href="#i-x"/></svg></button><span class="ttl">Crachá na Comunidade</span></div><div class="scroll" id="v4-cracha-body"></div>';
 phone.appendChild(sheet);
 const insp=document.querySelector('#inspiracao .scroll');
 if(insp&&!insp.querySelector('.v4-classic')){
  const band=document.createElement('div');
  band.className='v4-classic';
  band.setAttribute('role','img');
  band.setAttribute('aria-label','Piso de Mirthes Bernardes, desenho preto e claro');
  insp.prepend(band);
 }
 if(!document.getElementById('batalhas')){
  const b=document.createElement('section');b.className='screen';b.id='batalhas';b.dataset.tab='community';
  b.innerHTML='<div class="shead"><button class="ib" type="button" data-go="community" aria-label="Voltar"><svg class="i" aria-hidden="true"><use href="#i-back"/></svg></button><span class="ttl">Squad</span></div><div class="scroll"><div class="narrow"><h2 class="h2">Squad</h2><div class="cseg"></div><div id="batalhas-body"></div></div></div>';
  phone.appendChild(b);
 }
 if(!document.getElementById('squad-perfil')){
  const p=document.createElement('section');p.className='screen';p.id='squad-perfil';p.dataset.tab='community';
  p.innerHTML='<div class="shead"><button class="ib" type="button" data-go="community" aria-label="Voltar"><svg class="i" aria-hidden="true"><use href="#i-back"/></svg></button><span class="ttl">Squad</span></div><div class="scroll"><div class="narrow"><h2 class="h2">Squad</h2><div class="cseg"></div><div id="squad-perfil-body"></div></div></div>';
  phone.appendChild(p);
 }
 function shell(id, tab, title, bodyId){
  if(document.getElementById(id))return;
  const s=document.createElement('section');s.className='screen';s.id=id;s.dataset.tab=tab;
  s.innerHTML='<div class="shead"><button class="ib" type="button" data-go="practice" aria-label="Voltar"><svg class="i" aria-hidden="true"><use href="#i-back"/></svg></button><span class="ttl"></span><span class="tag y"></span></div><div class="scroll"><div class="narrow"></div></div>';
  s.querySelector('.ttl').textContent=title;
  s.querySelector('.narrow').id=bodyId;
  phone.appendChild(s);
 }
 shell('fala-relampago','practice','Fala relâmpago','fala-body');
 shell('piloto-entrevista','home','Entrevista de fala','entrevista-body');
 shell('piloto-chefao','practice','Missão final','chefao-body');
 const falaTag=document.querySelector('#fala-relampago .tag');if(falaTag)falaTag.textContent='2 a 3 vezes por semana';
 const entTag=document.querySelector('#piloto-entrevista .tag');if(entTag)entTag.textContent='piloto';
 const chefTag=document.querySelector('#piloto-chefao .tag');if(chefTag)chefTag.textContent='piloto';
}
function person(){
 if(window.cartaoPaulistaIdentity)return window.cartaoPaulistaIdentity();
 return {name:nome(),first:nome().split(/\s+/)[0],photo:'',company:companyName(),companyReady:!!companyName(),logo:'',level:level()};
}
function badgeHtml(kind){
 const p=person(),ready=!!(p.logo&&p.company);
 const face=p.photo?'<img src="'+esc(p.photo)+'" alt="Retrato de '+esc(p.name)+'">':'<span class="quiz-initial">'+esc((p.name||'S').slice(0,1).toUpperCase())+'</span>';
 const logo=p.logo?'<img src="'+esc(p.logo)+'" alt="Logo '+esc(p.company)+'">':'';
 if(kind==='compact')return '<section class="cpi-hero" data-company-ready="'+ready+'"><div class="cpi-kicker"><span>Crachá SPLA</span></div><div class="cpi-idbody"><span class="cpi-avatarwrap"><span class="cpi-avatar">'+face+'</span></span><div><b>'+esc(p.name)+'</b><div class="tiny">'+esc([p.level||level(),setorPt(setor())].filter(Boolean).join(' · '))+'</div></div></div><div class="cpi-company">'+logo+'<div><b>'+esc(p.company||'Sua empresa')+'</b></div></div></section>';
 return '<div class="v4-full"><div class="hero" data-company-ready="'+ready+'"><div class="avatar-wrap"><div class="frame">'+face+'</div></div><div class="name">'+esc(p.name)+'</div><div class="lvl">'+esc([(p.level||level()).split('·')[0].trim(),setorPt(setor())].filter(Boolean).join(' · '))+'</div><div class="company">'+logo+'<div class="co">'+esc(p.company||'Sua empresa')+'</div><div class="sub">'+(ready?'No cordão':'A logo entra no cordão')+'</div></div></div></div>';
}
function statsHtml(){
 const g=progress(),mode=rankMode();
 const rank=mode==='empresa'
  ?{t:'Posição de exemplo da empresa. Recomeça toda segunda.',n:'3ª de 12'}
  :{t:'Posição de exemplo na turma. Recomeça toda segunda.',n:'4º de 30'};
 const off=streak();
 return '<div class="v4-sheet"><div class="rowx"><div><b>Meta do dia</b><p>As etapas que o método pede hoje. Fechar o anel completa o método do dia.</p></div><b class="n">'+g.done+'/'+g.total+'</b></div><div class="rowx"><div><b>Dias de prática</b><p>Dias seguidos com a meta do dia cumprida.</p></div><b class="n">'+off+(off===1?' dia':' dias')+'</b></div><div class="rowx"><div><b>VOZ</b><p>Ganha ao concluir etapas. Errar não tira pontos.</p></div><b class="n">'+bonus()+'</b></div><div class="rowx"><div><b>Desafio semanal</b><p>'+rank.t+'</p></div><b class="n">'+rank.n+'</b></div>'+(DEMO?'<p class="v4-ranknote">Prévia do demo. Sem empresa no perfil, o ranking é da turma. Com empresa, é da empresa.</p><div class="v4-toggle"><button type="button" data-rank="turma"'+(mode==='turma'?' class="on"':'')+'>Turma</button><button type="button" data-rank="empresa"'+(mode==='empresa'?' class="on"':'')+'>Empresa</button></div>':'')+'</div>';
}
function paintSheet(){
 const el=document.getElementById('v4-cracha-body');if(!el)return;
 const ttl=document.querySelector('#v4-cracha .ttl');
 const peer=peerById(routeArg);
 if(ttl)ttl.textContent=peer?'Crachá de '+peer.first:'Crachá na Comunidade';
 el.innerHTML=peer?peerHtml(peer):'<div class="v4-peers">'+PEERS.map(p=>'<button type="button" data-peer="'+p.id+'"><img src="'+esc(p.photo)+'" alt=""><span><b>'+esc(p.first)+'</b><small>Ver crachá público</small></span></button>').join('')+'</div>';
}
function paintProfile(){
 const sc=document.querySelector('#profile>.scroll');if(!sc)return;
 let host=document.getElementById('v4-profile-badge');
 if(!host){host=document.createElement('div');host.id='v4-profile-badge';sc.prepend(host)}
 host.innerHTML=badgeHtml('full')+'<p class="v4-seen">Assim os colegas veem você na Comunidade.</p>'+hubLinks()+setorCardHtml()+statsHtml();
}
let celeTimer=null, celeLeft=0, celeNext='', celePhase='';
function celeBox(){
 let el=document.getElementById('v4-cele');
 if(el)return el;
 el=document.createElement('div');el.id='v4-cele';el.className='v4-cele';el.hidden=true;
 document.getElementById('phone').appendChild(el);
 return el;
}
function goNext(){stopCele();celeNext='';const el=document.getElementById('v4-cele');if(el){el.hidden=true;const fire=el.querySelector('canvas');if(fire&&fire.__stop)fire.__stop()}}
function stopCele(){clearInterval(celeTimer);celeTimer=null}
function tick(){
 const el=celeBox();const line=el.querySelector('.v4-auto');
 if(line)line.textContent='Seguindo sozinho em '+celeLeft+' s · Pausar';
 if(celeLeft<=0){goNext(); /* sem tela de constância (Brandbook) */return}
 celeLeft--;
}
function showCele(step){
 const el=celeBox();celePhase='done';celeLeft=3;celeNext=({aquec:'d-ouvir',ep:'d-trail',trail:'sophia~sessao',call:'d-close',lili:'practice'})[step.key]||'practice';
 const doneNow=PLAN.filter(s=>daySteps()[s.key]&&daySteps()[s.key].done);
 if(doneNow.length<=1)celePhase='done-first';
 el.innerHTML='<div class="v4-cele-bg" style="background-image:url('+BASE+'cidade-poster.jpg)"></div><canvas class="v4-fire" aria-hidden="true"></canvas><div class="v4-sparks" aria-hidden="true"></div><img class="face" alt="" src="'+BASE+'chars/sophia.webp"><div class="kicker">ETAPA CONCLUÍDA</div><h2>Mandou bem, '+esc(nome())+'.</h2><p class="sub">Etapa concluída: '+esc(step.name)+'.</p><div class="v4-stats"><div><b>+15</b><span>BÔNUS SPLA</span></div><div><b>'+progress().done+'/'+progress().total+'</b><span>META DO DIA</span></div><div><b>'+streak()+'</b><span>OFENSIVA</span></div></div><button type="button" class="btn primary" data-cele="go">Continuar</button><button type="button" class="v4-auto" data-cele="pause">Seguindo sozinho em 4 s · Pausar</button>'+(DEMO?'<button type="button" class="v4-skip" data-cele="go">Pular</button>':'');
 const share=document.createElement('button');share.type='button';share.className='v4-share';share.dataset.cele='share';share.dataset.share='Etapa concluída: '+step.name+'. Exemplo fictício.';share.textContent='Compartilhar na Squad';
 const go=el.querySelector('.btn.primary');if(go)go.before(share);
 el.hidden=false;stopCele();celeLeft=4;fireworks(el.querySelector('canvas'));celeTimer=setInterval(tick,1000);
}
function fireworks(canvas){
 if(!canvas||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 const ctx=canvas.getContext('2d'),host=canvas.parentElement;
 const fit=()=>{canvas.width=host.clientWidth;canvas.height=host.clientHeight};
 fit();
 const bits=[],colors=['#FFD15C','#FF8A1E','#E8112D','#7EB0FF','#FFFFFF'];
 let frame=0,raf=0;
 function boom(x,y,color){for(let i=0;i<56;i++){const a=Math.random()*Math.PI*2,s=2.4+Math.random()*5;bits.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s-1.6,life:1,color,r:2.8+Math.random()*2.4})}}
 boom(canvas.width*.28,canvas.height*.16,colors[0]);
 boom(canvas.width*.72,canvas.height*.2,colors[2]);
 boom(canvas.width*.5,canvas.height*.3,colors[1]);
 function draw(){
  if(!canvas.width)fit();
  ctx.clearRect(0,0,canvas.width,canvas.height);
  if(frame<140&&frame%10===0)boom(canvas.width*(.15+Math.random()*.7),canvas.height*(.08+Math.random()*.36),colors[(frame/10)%colors.length|0]);
  bits.forEach(p=>{p.x+=p.vx;p.y+=p.vy;p.vy+=.055;p.life-=.008;if(p.life<=0)return;ctx.globalAlpha=Math.min(1,p.life+.15);ctx.strokeStyle=p.color;ctx.fillStyle=p.color;ctx.shadowBlur=18;ctx.shadowColor=p.color;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(p.x-p.vx*2.4,p.y-p.vy*2.4);ctx.stroke();ctx.beginPath();ctx.arc(p.x,p.y,p.r,0,7);ctx.fill()});
  ctx.globalAlpha=1;ctx.shadowBlur=0;frame++;
  if(frame<200)raf=requestAnimationFrame(draw);
 }
 raf=requestAnimationFrame(draw);
 canvas.__stop=()=>cancelAnimationFrame(raf);
}
function showStreak(){
 const el=celeBox();celePhase='streak';celeLeft=4;
 const labels=['D','S','T','Q','Q','S','S'];
 const today=new Date().getDay();
 el.innerHTML='<div class="v4-cele-bg" style="background-image:url('+BASE+'cidade-poster.jpg)"></div><div class="v4-sparks"></div><div class="v4-flame" aria-hidden="true">🔥</div><img class="face" alt="" src="'+BASE+'chars/erick.webp" style="position:absolute;top:72px;right:28px;width:64px;height:64px"><div class="kicker">OFENSIVA</div><h2>'+streak()+' dias seguidos.</h2><p class="sub">Uma etapa por dia e o hábito se forma. Amanhã tem mais.</p><div class="v4-days">'+labels.map((d,i)=>'<i class="'+(i<=today?'on':'')+'">'+d+'</i>').join('')+'</div><button type="button" class="btn primary" data-cele="go">Continuar</button><button type="button" class="v4-auto" data-cele="pause">Seguindo sozinho em 4 s · Pausar</button>'+(DEMO?'<button type="button" class="v4-skip" data-cele="go">Pular</button>':'');
 const share=document.createElement('button');share.type='button';share.className='v4-share';share.dataset.cele='share';share.dataset.share=streak()+' dias de constância. Exemplo fictício.';share.textContent='Compartilhar na Squad';
 const go=el.querySelector('.btn.primary');if(go)go.before(share);
 stopCele();celeTimer=setInterval(tick,1000);
}
document.addEventListener('click',e=>{
 const rank=e.target.closest('[data-rank]');
 if(rank&&DEMO){try{sessionStorage.setItem('spla_rank_preview',rank.dataset.rank)}catch(_){}paintSheet();paintCommunity();return}
 const peer=e.target.closest('[data-peer]');
 if(peer&&(peer.tagName==='BUTTON'||!e.target.closest('button,a'))){e.preventDefault();e.stopPropagation();location.hash='v4-cracha~'+peer.dataset.peer;return}
 const av=e.target.closest('[data-v4-av]');
 if(av){e.preventDefault();e.stopPropagation();const menu=av.parentElement.querySelector('.v4-avmenu');if(menu){menu.hidden=!menu.hidden;av.setAttribute('aria-expanded',menu.hidden?'false':'true')}return}
 document.querySelectorAll('.v4-avmenu').forEach(m=>{if(!m.contains(e.target)){m.hidden=true;const b=m.parentElement&&m.parentElement.querySelector('[data-v4-av]');if(b)b.setAttribute('aria-expanded','false')}});
 const c=e.target.closest('[data-cele]');
 if(c){
  e.preventDefault();
  if(c.dataset.cele==='share'){
   if(c.disabled)return;
   if(!saveSquadPost(c.dataset.share||'Conquista compartilhada. Exemplo fictício.')){if(typeof toast==='function')toast('Não deu para guardar neste navegador.');return}
   c.textContent='No feed da Squad';c.disabled=true;
   stopCele();
   const line=celeBox().querySelector('.v4-auto');if(line)line.textContent='Pausado';
   if(document.getElementById('community')&&document.getElementById('community').classList.contains('on'))mountFeed();
   if(typeof toast==='function')toast('No feed da Squad. Guardado neste navegador.');
   return;
  }
  if(c.dataset.cele==='pause'){stopCele();const line=celeBox().querySelector('.v4-auto');if(line)line.textContent='Pausado';return}
  if(celePhase==='done-first'&&c.dataset.cele==='go'){showStreak();return}
  goNext();return;
 }
 const like=e.target.closest('.v4-like');
 if(like){
  e.preventDefault();
  const on=!like.classList.contains('on');
  const post=like.closest('.post');
  const key=post&&post.querySelector('.bd')?post.querySelector('.bd').textContent:'';
  if(key&&!saveReaction(key,{like:on})){if(typeof toast==='function')toast('Não deu para guardar neste navegador.');return}
  like.classList.toggle('on',on);like.setAttribute('aria-pressed',on?'true':'false');const s=like.querySelector('span');if(s)s.textContent=on?'Curtido':'Curtir';return;
 }
 const com=e.target.closest('.v4-com');
 if(com){e.preventDefault();const box=com.parentElement.nextElementSibling;if(box){box.hidden=!box.hidden;com.setAttribute('aria-expanded',box.hidden?'false':'true')}return}
 const react=e.target.closest('[data-react]');
 if(react){
  e.preventDefault();
  const thread=react.parentElement.querySelector('.v4-thread');
  const post=react.closest('.post');
  const key=post&&post.querySelector('.bd')?post.querySelector('.bd').textContent:'';
  if(thread&&thread.textContent.includes(react.dataset.react))return;
  const prev=key&&squadReactions()[key]?squadReactions()[key].comments||[]:[];
  if(key&&!saveReaction(key,{comments:prev.concat([react.dataset.react])})){if(typeof toast==='function')toast('Não deu para guardar neste navegador.');return}
  if(thread){const p=document.createElement('p');p.textContent=react.dataset.react;thread.appendChild(p)}
  return;
 }
 const sh=e.target.closest('.v4-sh');
 if(sh){
  e.preventDefault();
  if(sh.disabled)return;
  if(!saveSquadPost(sh.dataset.share||'Compartilhado na Squad.')){if(typeof toast==='function')toast('Não deu para guardar neste navegador.');return}
  sh.textContent='No feed';sh.disabled=true;
  if(document.getElementById('community')&&document.getElementById('community').classList.contains('on'))mountFeed();
  if(typeof toast==='function')toast('No feed da Squad. Guardado neste navegador.');
  return;
 }
 const ava=e.target.closest('[data-ava]');
 if(ava){e.preventDefault();photoToken++;const p=keepDraft(squadProfile());p.ava=ava.dataset.ava;p.photo='';if(!saveSquadProfile(p)){if(typeof toast==='function')toast('Não deu para guardar neste navegador.');return}paintSocial();return}
 if(e.target.id==='v4-pick'){e.preventDefault();const f=document.getElementById('v4-photo');if(f)f.click();return}
 if(e.target.id==='fala-share'||e.target.id==='chefao-share'){
  e.preventDefault();
  if(e.target.disabled)return;
  const text=e.target.id==='fala-share'?'Fala relâmpago: 2 min, 1,5 min e 1 min no tema da sessão. Sem áudio guardado.':'Missão final da unidade. Selo Chefão no crachá. Sem áudio guardado.';
  if(!saveSquadPost(text)){if(typeof toast==='function')toast('Não deu para guardar neste navegador.');return}
  e.target.disabled=true;e.target.textContent='No feed da Squad';
  if(typeof toast==='function')toast('No feed da Squad. Guardado neste navegador.');
  return;
 }
 const round=e.target.closest('.v4-round');
 if(round){e.preventDefault();round.classList.toggle('on');return}
 if(e.target.id==='v4-save-me'){
  e.preventDefault();
  const p=squadProfile();
  const cargo=document.getElementById('v4-cargo'),depto=document.getElementById('v4-depto');
  if(cargo)p.cargo=cargo.value.trim()||p.cargo;
  if(depto)p.depto=depto.value.trim()||p.depto;
  const ok=saveSquadProfile(p);paintSocial();
  if(typeof toast==='function')toast(ok?'Crachá atualizado neste navegador.':'Não deu para guardar neste navegador.');
 }
});
let photoToken=0;
document.addEventListener('change',e=>{
 if(e.target.id!=='v4-photo'||!e.target.files||!e.target.files[0])return;
 const file=e.target.files[0];
 if(!/^image\//.test(file.type)||file.size>1500000){if(typeof toast==='function')toast('Escolha uma imagem de até 1,5 MB.');return}
 const token=++photoToken;
 const reader=new FileReader();
 reader.onerror=()=>{if(token!==photoToken)return;if(typeof toast==='function')toast('Não deu para ler a imagem. Tente de novo.')};
 reader.onload=()=>{
  if(token!==photoToken)return;
  const url=String(reader.result||'');
  if(!safePhoto(url)){if(typeof toast==='function')toast('Escolha uma imagem PNG, JPEG, WEBP ou GIF.');return}
  const p=keepDraft(squadProfile());p.photo=url;p.ava='';
  if(!saveSquadProfile(p)){if(typeof toast==='function')toast('Não deu para guardar neste navegador.');return}
  paintSocial();
 };
 reader.readAsDataURL(file);
});
let seen=daySteps();
window.addEventListener('spla:progress-saved',()=>{
 const now=daySteps();
 PLAN.forEach(s=>{if(now[s.key]&&now[s.key].done&&!(seen[s.key]&&seen[s.key].done))showCele(s)});
 seen=now;
 if(document.getElementById('practice')&&document.getElementById('practice').classList.contains('on'))paintTrail();
});
function navFloor(){
 const phone=document.getElementById('phone');if(!phone||phone.querySelector('.v4-navfloor'))return;
 const f=document.createElement('div');f.className='v4-navfloor';f.setAttribute('aria-hidden','true');f.innerHTML='<i></i>';phone.appendChild(f);
}
function placeFloor(id){
 navFloor();
 const floor=document.querySelector('.v4-navfloor');
 const screen=id&&document.getElementById(id);
 if(!floor)return;
 if(!screen||id==='welcome'){floor.hidden=true;return}
 floor.hidden=false;
 const foot=screen.querySelector(':scope>.foot');
 const tab=screen.querySelector(':scope>.tabbar');
 const lift=(foot?foot.offsetHeight:0)+(tab?tab.offsetHeight:0);
 floor.style.bottom=lift+'px';
 const sc=screen.querySelector(':scope>.scroll');
 if(sc)sc.style.paddingBottom='72px';
}
let callBack='', sawRoute=false;
function armCallExit(){
 const x=document.getElementById('oSbX');if(!x)return;
 if(sawRoute&&callBack)x.dataset.go=callBack;
 if(!x.querySelector('.v4-sair')){const s=document.createElement('span');s.className='v4-sair';s.textContent='Sair';x.appendChild(s)}
 x.setAttribute('aria-label','Sair da chamada');
}
function paintLista(){
 const fala=document.getElementById('fala-body');
 if(fala&&!fala.dataset.ready){
  fala.dataset.ready='1';
  const h=document.createElement('h2');h.className='h2';h.textContent='O mesmo tema, três voltas.';
  const p=document.createElement('p');p.textContent='Fale ao vivo com a Marie sobre o tema da sessão: 2 minutos, depois 1,5 e depois 1. Duas ou três vezes por semana. O app guarda só o texto do resultado, nunca o áudio.';
  const rounds=document.createElement('div');rounds.className='v4-rounds';
  [['2 min','Primeira volta, com folga.'],['1,5 min','A mesma ideia, mais curta.'],['1 min','A volta final.']].forEach(([t,s])=>{
   const b=document.createElement('button');b.type='button';b.className='v4-round';b.dataset.round=t;
   const strong=document.createElement('b');strong.textContent=t;const sm=document.createElement('small');sm.textContent=s;
   b.append(strong,sm);rounds.appendChild(b);
  });
  const live=document.createElement('button');live.type='button';live.className='btn primary';live.dataset.go='sophia~sessao';live.textContent='Falar com a Marie';
  const share=document.createElement('button');share.type='button';share.className='v4-share';share.id='fala-share';share.textContent='Compartilhar o resultado na Squad';
  fala.append(h,p,rounds,live,share);
 }
 const ent=document.getElementById('entrevista-body');
 if(ent&&!ent.dataset.ready){
  ent.dataset.ready='1';
  const h=document.createElement('h2');h.className='h2';h.textContent='2 minutos de fala, ao vivo.';
  const p=document.createElement('p');p.textContent='Piloto. Uma entrevista curta com a Marie no teste de nível. Sem áudio guardado: fica a transcrição, se você quiser.';
  const go=document.createElement('button');go.type='button';go.className='btn primary';go.dataset.go='sophia~sessao';go.textContent='Começar a entrevista';
  ent.append(h,p,go);
 }
 const chef=document.getElementById('chefao-body');
 if(chef&&!chef.dataset.ready){
  chef.dataset.ready='1';
  const h=document.createElement('h2');h.className='h2';h.textContent='Chefão da unidade.';
  const p=document.createElement('p');p.textContent='Piloto. A missão final mede se você sobe de subnível. O selo entra no crachá. O post na Squad leva só o texto da conquista.';
  const badge=document.createElement('div');badge.className='v4-seal';badge.textContent='Selo · Chefão da unidade';
  const share=document.createElement('button');share.type='button';share.className='v4-share';share.id='chefao-share';share.textContent='Publicar a conquista na Squad';
  chef.append(h,p,badge,share);
 }
}
function promiseNote(){
 const d=document.createElement('details');d.className='v4-promise';
 const s=document.createElement('summary');s.textContent='Como funciona';
 const a=document.createElement('p');a.textContent='O protótipo demonstra a experiência de estudo. A conversa com IA depende da configuração do serviço e das permissões do navegador. Seu progresso aparece em tarefas e evidências de prática.';
 const b=document.createElement('p');b.textContent='As empresas, placares e conquistas ilustrativos estão marcados como exemplo.';
 d.append(s,a,b);return d;
}
function placePromises(){
 const plan=document.getElementById('quiz-plano-scroll');
 if(plan&&!plan.querySelector('.v4-promise'))plan.appendChild(promiseNote());
 const about=document.querySelector('#about .scroll');
 if(about&&!about.querySelector('.v4-promise'))about.appendChild(promiseNote());
 const accents=document.querySelector('#m-accents .scroll');
 if(accents&&!accents.querySelector('.v4-sample')){
  const n=document.createElement('p');n.className='v4-sample';n.textContent='Amostra. Os clipes ainda não existem, então este módulo fica fora da trilha.';
  accents.prepend(n);
 }
 const placement=document.querySelector('#placement .scroll');
 if(placement&&!placement.querySelector('[data-go="piloto-entrevista"]')){
  const b=document.createElement('button');b.type='button';b.className='v4-pilotlink';b.dataset.go='piloto-entrevista';b.textContent='Entrevista de fala, 2 min com a Marie · piloto';
  placement.appendChild(b);
 }
 const trilha=document.querySelector('#trilha .scroll');
 if(trilha&&!trilha.querySelector('[data-go="piloto-chefao"]')){
  const b=document.createElement('button');b.type='button';b.className='v4-pilotlink';b.dataset.go='piloto-chefao';b.textContent='Missão final da unidade, chefão · piloto';
  trilha.prepend(b);
 }
}
function apply(id){
 ['m-warm','v4-cracha','community','progress','profile','home','practice','batalhas','squad-perfil','leagues','c-groups','c-challenge','c-rooms','c-rules','fala-relampago','piloto-entrevista','piloto-chefao'].forEach(ensureBar);
 placeFloor(id);
 tabs(id||'');
 paintLista();
 placePromises();
 if(id==='practice'){paintTrail();praticaView(routeArg==='pratica')}
 else praticaView(false);
 if(id==='m-warm')placeSeg(document.getElementById('m-warm'),'revisao');
 if(id==='community')paintCommunity();
 if(id==='leagues')paintLeague();
 if(id==='c-groups')paintGroups();
 if(id==='batalhas')paintBatalhas();
 if(id==='squad-perfil')paintSocial();
 ['community','leagues','c-groups','c-challenge','c-rooms','c-rules','batalhas','squad-perfil'].forEach(sid=>{
  const s=document.getElementById(sid);if(s)squadNav(s);
 });
 if(['community','leagues','c-groups','c-challenge','c-rooms','season-end','capital','batalhas'].includes(id))commas(document.getElementById(id));
 if(id==='profile'||id==='home'||id==='v4-cracha'){if(id==='v4-cracha')paintSheet();else paintProfile()}
 if(id==='sophia')armCallExit();
 swapLogos();swapFaces(document.getElementById('phone'));relabel(document.getElementById('phone'));relabel(document.getElementById('side'));projetoLabels(document.getElementById('phone'));metaRing();
}
welcome();screens();
const prev=window.onShowMerge;
window.onShowMerge=function(id,arg){if(id!=='sophia'){callBack=id+(arg?'~'+arg:'');sawRoute=true}if(prev)prev(id,arg);routeArg=arg||'';queueMicrotask(()=>apply(id))};
window.addEventListener('message',function(e){
 if(e.origin!==location.origin||!e.data||e.data.type!=='sophia-exit')return;
 const here=(location.hash||'').slice(1).split('~')[0];
 if(here!=='sophia'&&here!=='d-call')return;
 const dest=(document.getElementById('oSbX')&&document.getElementById('oSbX').dataset.go)||(sawRoute&&callBack)||'home';
 location.hash=dest;
});
const raw=(location.hash||'#welcome').slice(1);
const cut=raw.indexOf('~');
const opened=cut>0?raw.slice(0,cut):raw;
routeArg=cut>0?raw.slice(cut+1):'';
if(['base','v4-cracha','batalhas','squad-perfil','fala-relampago','piloto-entrevista','piloto-chefao'].includes(opened)&&typeof show==='function')show(opened);
apply(opened);
window.splaTema={progress,rankMode,PLAN};
})();
