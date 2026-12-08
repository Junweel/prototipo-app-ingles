# Monta os quadros de estado da Marie 3D: piscar e boca (falando) como recortes alinhados sobre a neutra.
import cv2, numpy as np
from PIL import Image
from pathlib import Path
K=Path('/workspace/personagens-3d/kit'); G=Path(__file__).parent/'gerados'; OUT=Path(__file__).parent
neu=cv2.imread(str(K/'originais/marie-neutro.jpg'))
alpha=np.array(Image.open(K/'marie/marie-neutro.png').split()[-1])
gray=lambda im:cv2.cvtColor(im,cv2.COLOR_BGR2GRAY).astype(np.float32)/255
def align(src, roi):
    x0,y0,x1,y1=roi
    t=gray(neu)[y0:y1,x0:x1]; s=gray(src)[y0:y1,x0:x1]
    # registra pelo rosto (máscara de ROI) com ECC afim
    W=np.eye(2,3,dtype=np.float32)
    crit=(cv2.TERM_CRITERIA_EPS|cv2.TERM_CRITERIA_COUNT,300,1e-6)
    try: _,W=cv2.findTransformECC(t,s,W,cv2.MOTION_AFFINE,crit,None,5)
    except cv2.error as e: print('ECC falhou',e)
    # W mapeia coords do template (ROI) para src (ROI): converte para imagem inteira
    T=np.array([[1,0,x0],[0,1,y0],[0,0,1]],np.float32); Ti=np.linalg.inv(T)
    M=(T@np.vstack([W,[0,0,1]])@Ti)[:2]
    return cv2.warpAffine(src,M,(neu.shape[1],neu.shape[0]),flags=cv2.INTER_LINEAR|cv2.WARP_INVERSE_MAP,borderMode=cv2.BORDER_REPLICATE),W
def feather(shape,cx,cy,rx,ry,blur):
    m=np.zeros(shape[:2],np.float32); cv2.ellipse(m,(cx,cy),(rx,ry),0,0,360,1,-1)
    return cv2.GaussianBlur(m,(0,0),blur)
def colormatch(src,ref,mask):
    out=src.astype(np.float32).copy(); w=mask>0.05
    for c in range(3):
        s=src[...,c][w].astype(np.float32); r=ref[...,c][w].astype(np.float32)
        out[...,c]=(out[...,c]-s.mean())/(s.std()+1e-3)*r.std()+r.mean() if False else out[...,c]+(r.mean()-s.mean())*0.0
    return out
def patch(name,roi,ell,blur,outname):
    src=cv2.imread(str(G/name)); al,W=align(src,roi); print(outname,'W',np.round(W,3).tolist())
    m=feather(neu.shape,*ell,blur)[...,None]
    # ajuste de cor só pela borda do recorte (anel), para emendar sem costura
    ring=(m[...,0]>.05)&(m[...,0]<.6)
    al=al.astype(np.float32)
    for c in range(3): al[...,c]+=neu[...,c][ring].mean()-al[...,c][ring].mean()
    comp=(al*m+neu.astype(np.float32)*(1-m)).clip(0,255).astype(np.uint8)
    rgba=np.dstack([cv2.cvtColor(comp,cv2.COLOR_BGR2RGB),alpha])
    Image.fromarray(rgba).save(OUT/outname)
    return comp
# coordenadas na neutra 864x1152 (rosto ~ x 230-630, y 250-650)
face=(200,250,660,720)
patch('piscando.jpg',face,(431,448,175,62),12,'marie-piscando.png')
patch('falando-a.jpg',face,(430,628,100,52),9,'marie-falando-a.png')
patch('falando-o.jpg',face,(430,628,100,52),9,'marie-falando-o.png')
