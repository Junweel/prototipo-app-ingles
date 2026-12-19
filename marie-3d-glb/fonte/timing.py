# Tempo dos visemas 100% local e gratuito: Whisper tiny.en (no próprio computador) dá o tempo de cada palavra,
# o dicionário CMU dá os fonemas, e distribuímos cada fonema dentro da palavra por peso de duração.
import json, re, cmudict
from faster_whisper import WhisperModel
TEXT="Hi! I'm Marie, your English coach at SPLA. So, tell me, how was your day at work today? Take your time, there's no rush."
m=WhisperModel('tiny.en',device='cpu',compute_type='int8')
import wave, numpy as np
with wave.open('/workspace/marie/etapa9-visemas/tmp-npm/linha.wav') as wf: aud=np.frombuffer(wf.readframes(wf.getnframes()),dtype=np.int16).astype(np.float32)/32768
segs,_=m.transcribe(aud,word_timestamps=True,initial_prompt=TEXT)
words=[(w.word.strip(),w.start,w.end) for s in segs for w in s.words]
fx=[]; pb=0.0
for w,a,b in words:
    a,b=float(a),float(b)
    if b-a<0.08: a=max(pb,b-0.22) if b-0.22>pb else pb; b=max(b,a+0.16)
    fx.append((w,a,b)); pb=b
words=fx
print(words)
D=cmudict.dict()
SPELL={'spla':'EH1 S P IY1 EH1 L EY1','marie':'M ER0 IY1'}
MAP={'AA':'aa','AE':'aa','AH':'aa','AO':'O','AW':'aa','AY':'aa','EH':'E','ER':'RR','EY':'E','IH':'I','IY':'I','OW':'O','OY':'O','UH':'U','UW':'U',
 'B':'PP','P':'PP','M':'PP','F':'FF','V':'FF','TH':'TH','DH':'TH','T':'DD','D':'DD','K':'kk','G':'kk','NG':'kk','HH':'kk','CH':'CH','JH':'CH','SH':'CH','ZH':'CH',
 'S':'SS','Z':'SS','N':'nn','L':'nn','R':'RR','W':'U','Y':'I'}
WT={'aa':1.6,'E':1.4,'I':1.2,'O':1.6,'U':1.4,'RR':1.0,'PP':0.8,'DD':0.6,'kk':0.7,'FF':1.0,'TH':0.9,'SS':1.1,'CH':1.1,'nn':0.8}
out=[]
for w,a,b in words:
    k=re.sub(r"[^a-z']","",w.lower())
    ph=(SPELL.get(k) or ' '.join(D[k][0]) if (k in SPELL or k in D) else None)
    if not ph: ph=' '.join({'a':'AH','e':'EH','i':'IH','o':'OW','u':'UH'}.get(c,c.upper()) for c in k if c.upper() in MAP or c in 'aeiou')
    vs=[MAP.get(re.sub(r'\d','',p)) for p in ph.split()]; vs=[v for v in vs if v]
    tot=sum(WT[v] for v in vs) or 1; t=a
    for v in vs:
        d=(b-a)*WT[v]/tot; out.append({'t':round(t,3),'d':round(d,3),'v':v}); t+=d
json.dump({'texto':TEXT,'metodo':'Whisper tiny.en local (tempo das palavras) + dicionário CMU (fonemas) + pesos de duração','palavras':[{'w':w,'a':round(a,3),'b':round(b,3)} for w,a,b in words],'visemas':out},open('/workspace/marie/etapa9-visemas/demo/audio/marie-linha.visemas.json','w'),ensure_ascii=False,indent=0)
print(len(out),'visemas')
