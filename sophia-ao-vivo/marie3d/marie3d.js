/* Marie 3D na chamada: biblioteca de estados de conversa feita com as imagens 3D aprovadas.
   Tudo no aparelho, sem vídeo, sem rede depois de carregar e sem custo por aluno.
   Método: .claude/skills/animacao-personagem-2d (poses-chave, transições sempre, personagem sempre viva).
   Camadas (todas 864x1152, mesmo enquadramento):
     neutra (base, sempre visível) · piscando, fala-a, fala-o (só mudam olhos/boca da neutra, alinhados quadro a quadro)
     feliz · incentivando · pensando · surpresa · corrigindo (poses inteiras, entram e saem com fade cruzado)
   Estados: ouvindo, pensando, falando, feliz, corrigindo, surpresa, incentivando (+ piscar e respirar sempre). */
(function(){
'use strict';
const POSES=['feliz','incentivando','pensando','surpresa','corrigindo'];
const OVER=['piscando','fala-a','fala-o'];
const ESTADOS=['ouvindo','pensando','falando','feliz','corrigindo','surpresa','incentivando'];
const ROTULO={ouvindo:'ouvindo',pensando:'pensando',falando:'falando',feliz:'feliz / elogio',corrigindo:'corrigindo com gentileza',surpresa:'surpresa',incentivando:'incentivando'};
const POSE_DE={ouvindo:null,falando:null,pensando:'pensando',feliz:'feliz',corrigindo:'corrigindo',surpresa:'surpresa',incentivando:'incentivando'};
// quanto tempo cada reação fica na tela (s) antes de voltar ao estado da conversa
const SEGURA={feliz:1.7,incentivando:1.6,surpresa:1.2,corrigindo:2.0};
const clamp=(v,a,b)=>v<a?a:v>b?b:v, lerp=(a,b,k)=>a+(b-a)*k;
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)};
function noise(t,k){return Math.sin(t*1.13+k)*.5+Math.sin(t*.71+k*2.3)*.3+Math.sin(t*2.07+k*4.1)*.2}

function Marie3D(host,opt){
  opt=opt||{};
  const base=opt.base||'marie3d/', v=opt.v?('?v='+opt.v):'';
  const reduce=!!(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches);
  host.classList.add('m3d');
  host.innerHTML='<div class="m3d-bg" aria-hidden="true"></div><div class="m3d-fig" aria-hidden="true"></div>';
  const bg=host.firstChild, fig=host.lastChild;
  bg.style.backgroundImage='url("'+base+'fundo.webp'+v+'")';
  const L={};
  function layer(k,eager){const im=new Image();im.decoding='async';im.alt='';im.draggable=false;im.className='m3d-l m3d-'+k;
    if(eager)im.src=base+k+'.webp'+v;else im.dataset.src=base+k+'.webp'+v;im.style.opacity=k==='neutra'?'1':'0';fig.appendChild(im);L[k]=im;return im}
  layer('neutra',true);OVER.forEach(k=>layer(k,false));POSES.forEach(k=>layer(k,false));
  const loadRest=()=>Object.values(L).forEach(im=>{if(im.dataset.src){im.src=im.dataset.src;delete im.dataset.src}});
  if(L.neutra.complete)setTimeout(loadRest,60);else L.neutra.addEventListener('load',()=>setTimeout(loadRest,60),{once:true});

  const A={conv:'ouvindo',one:null,oneUntil:0,force:null,pose:null,poseOp:{},mouth:0,round:0,blink:-1,nextBlink:1.4,
    nod:null,t0:performance.now()/1000,log:[],switches:0,imm:false};
  POSES.forEach(p=>A.poseOp[p]=0);
  const now=()=>performance.now()/1000;

  function estado(){ // o que está na tela agora
    if(A.force&&A.force!=='auto')return A.force;
    if(A.one&&now()<A.oneUntil)return A.one;
    A.one=null;return A.conv}
  function setConv(s){if(ESTADOS.includes(s))A.conv=s}
  function react(s,hold){if(!ESTADOS.includes(s))return;
    if(A.one===s&&now()<A.oneUntil)return;
    A.one=s;A.oneUntil=now()+(hold||SEGURA[s]||1.4);A.log.push({at:+now().toFixed(2),react:s});if(A.log.length>60)A.log.shift()}
  function nod(amp){A.nod={t:now(),amp:clamp(amp||1,.3,1.6)}}
  function blinkNow(){if(A.blink<0)A.blink=0}

  // mouth: o = abertura (0..~3.6, visemas do app), r = arredondamento (0..1)
  function setMouth(o,r){A.mouth=o||0;A.round=r||0}

  let last=now(),lastPose='';
  function tick(){
    const t=now(),dt=Math.min(.1,t-last);last=t;
    const st=estado(), pose=POSE_DE[st]||null;
    if(pose!==lastPose){A.switches++;lastPose=pose;A.log.push({at:+t.toFixed(2),state:st,pose:pose||'neutra'});if(A.log.length>60)A.log.shift()}
    // poses: fade cruzado ~260 ms (entrada um pouco mais rápida que a saída: lê como reação, não como corte)
    POSES.forEach(p=>{const tgt=p===pose?1:0,cur=A.poseOp[p];const sp=A.imm?40:(tgt>cur?7.5:5.5);
      const n=reduce?tgt:lerp(cur,tgt,Math.min(1,dt*sp));A.poseOp[p]=Math.abs(n-tgt)<.004?tgt:n;L[p].style.opacity=A.poseOp[p].toFixed(3)});
    const poseVis=POSES.reduce((m,p)=>Math.max(m,A.poseOp[p]),0), onNeutral=1-poseVis;
    // boca: só sobre a neutra (as poses têm a própria boca)
    const talking=st==='falando';
    const open=talking?smooth(.35,1.9,A.mouth):0;
    const rnd=A.round>.5;
    L['fala-a'].style.opacity=(open*(rnd?0:1)*onNeutral).toFixed(3);
    L['fala-o'].style.opacity=(open*(rnd?1:0)*onNeutral).toFixed(3);
    // piscar: 2,2–5 s (ouvindo pisca menos; pensando pisca ao desviar o olhar)
    if(A.blink<0&&t>A.nextBlink&&!reduce){A.blink=0;A.nextBlink=t+(st==='ouvindo'?2.8+Math.random()*2.6:2.2+Math.random()*2.4)*(opt.blinkK?opt.blinkK():1);if(Math.random()<.12)A.dbl=true}
    let bl=0;if(A.blink>=0){A.blink+=dt;const k=A.blink/.16;bl=k<.22?k/.22:k<.55?1:k<1?1-(k-.55)/.45:0; /* fecha rápido, segura, abre mais devagar */if(k>=1){A.blink=-1;if(A.dbl){A.dbl=false;A.nextBlink=t+.18}}}
    L.piscando.style.opacity=(bl*onNeutral*(talking&&open>.4?0:1)).toFixed(3);
    // corpo: respiração + micro balanço + inclinação de escuta + aceno
    if(!reduce){
      const br=Math.sin((t-A.t0)*2*Math.PI/4.6);
      let tilt=noise(t*.35,1)*.5, ty=-br*.25, sc=1+(br+1)*.003;
      if(st==='ouvindo'){tilt+=1.1;sc+=.008} // inclina para o aluno, chega um pouco mais perto
      if(st==='pensando'){tilt-=.6}
      if(talking){ty-=open*.35;tilt+=noise(t*1.7,3)*.35}
      if(A.nod){const k=(t-A.nod.t)/.7;if(k>=1)A.nod=null;else ty+=Math.sin(k*Math.PI*2)*(k<.5?1:.5)*1.4*A.nod.amp}
      fig.style.transform=`translate3d(0,${ty.toFixed(2)}%,0) rotate(${tilt.toFixed(2)}deg) scale(${sc.toFixed(4)})`;
    }
    host.dataset.estado=st;
  }
  return {ESTADOS,ROTULO,setConv,react,nod,blinkNow,setMouth,tick,
    force(s){A.force=s&&s!=='auto'?s:null;A.one=null},
    setImmediate(on){A.imm=!!on},
    estado,info:()=>({estado:estado(),conversa:A.conv,reacao:A.one,forcado:A.force,poses:Object.fromEntries(POSES.map(p=>[p,+A.poseOp[p].toFixed(2)])),boca:+A.mouth.toFixed(2),trocas:A.switches,carregadas:Object.values(L).filter(i=>i.complete&&i.naturalWidth).length}),
    log:()=>A.log.slice(),el:host,layers:L};
}
window.Marie3D=Marie3D;
})();
