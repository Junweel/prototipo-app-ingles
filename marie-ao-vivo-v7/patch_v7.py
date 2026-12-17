import re, sys
p = '/home/ubuntu/proto/marie-ao-vivo-v7/index.html'
s = open(p).read()
assert 'id="mgL"' not in s, 'ja aplicado'

# 1. titulo
s = s.replace('<title>Marie ao vivo · São Paulo Languages Academy</title>',
              '<title>Marie ao vivo v7 · SPLA</title>')

# 2. CSS
CSS = '''
/* ===== v7: camada MAGI-2 (clipes reais + atlas de bocas) ===== */
#mg{position:absolute;inset:0;overflow:hidden;background:#1b1410;display:none}
body.v7 #mg{display:block}
body.v7 #svgHost,body.v7 #bgHost,body.v7 #callImg{display:none!important}
#mg .lay{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:50% 34%;opacity:0;transition:opacity .28s ease;-webkit-user-select:none;user-select:none}
#mg .lay.on{opacity:1}
body.v7 #stage{background:#1b1410}
body.v7 #stage.mini{--stageH:20vh}
#v7Tag{position:absolute;bottom:8px;right:10px;font-size:11px;color:#fff;background:#0006;border-radius:8px;padding:2px 7px;pointer-events:none}
</style>'''
s = s.replace('</style>', CSS, 1)

# 3. DOM dentro do stage
DOM = '''<div id="mg" aria-hidden="true"><video id="mgL" class="lay" src="clips/listen.mp4" muted loop playsinline preload="auto"></video><video id="mgT" class="lay" src="clips/think.mp4" muted loop playsinline preload="auto"></video><img id="mgS" class="lay" alt="" decoding="async"><span id="v7Tag">v7 · bocas reais MAGI-2</span></div>'''
s = s.replace('<div id="svgHost"></div>', '<div id="svgHost"></div>' + DOM, 1)

# 4. hook no frame()
s = s.replace("if(document.body.classList.contains('call'))callUpdate(now); else render(now);",
              "if(document.body.classList.contains('call'))callUpdate(now); else if(document.body.classList.contains('v7'))v7Render(now); else render(now);", 1)

# 5. chip de liga/desliga
s = s.replace('<span id="err"></span></div>',
              '<label class="chip"><input type="checkbox" id="v7Tgl" checked> Boca MAGI-2 (v7)</label><span id="err"></span></div>', 1)

# 6. JS v7: inserido antes de requestAnimationFrame(frame);
JS = r'''
/* ===== v7: avatar com clipes MAGI-2 =====
   Ouvindo/Pensando: vídeos reais (ida e volta, loop suave). Falando: quadros de boca reais (atlas de 12 formas)
   escolhidos pelo visema que a voz Azure manda (S.visName). Nenhuma boca desenhada. */
(function(){
 if(typeof document==='undefined')return;
 const q=id=>document.getElementById(id);
 const MAP={
  rest:['01'],MBP:['01'],hum:['01'],
  E:['03','03','04'],I:['03','04','03'],
  AA:['07','08','09','08','07'],O:['10','11','10','11'],U:['12'],WR:['12','10'],
  S:['06','05','06','05'],L:['04','05','06'],TH:['06','04'],FV:['06','04']
 };
 const IMGS={};for(let i=1;i<=12;i++){const n=('0'+i).slice(-2);const im=new Image();im.decoding='async';im.src='mouth/'+n+'.jpg';IMGS[n]=im}
 const MG={cur:'',last:'',cnt:0,ready:false};
 let L,Tk,Sk;
 function setLay(c){
  if(MG.cur===c)return;MG.cur=c;
  L.classList.toggle('on',c==='listen');Tk.classList.toggle('on',c==='think');Sk.classList.toggle('on',c==='speak');
  if(c==='listen'){Tk.pause();try{L.currentTime=0}catch(_){};L.play().catch(()=>{})}
  else if(c==='think'){L.pause();try{Tk.currentTime=0}catch(_){};Tk.play().catch(()=>{})}
  else {L.pause();Tk.pause()}
 }
 function frameFor(vn){
  const list=MAP[vn]||MAP.rest;const f=list[(MG.cnt++)%list.length];
  if(f!==MG.last){MG.last=f;Sk.src=IMGS[f].src}
 }
 window.v7Render=function(now){
  const st=S.state;
  if(st==='SPEAKING'){setLay('speak');frameFor(S.visName||'rest')}
  else if(st==='THINKING'){setLay('think')}
  else setLay('listen');
 };
 function init(){
  L=q('mgL');Tk=q('mgT');Sk=q('mgS');if(!L)return;
  document.body.classList.add('v7');
  const tg=q('v7Tgl');if(tg){tg.onchange=()=>{document.body.classList.toggle('v7',tg.checked)}}
  try{L.play().catch(()=>{})}catch(_){}
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
requestAnimationFrame(frame);'''
s = s.replace('requestAnimationFrame(frame);', JS, 1)
open(p, 'w').write(s)
print('ok', len(s))
