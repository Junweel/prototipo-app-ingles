# Etapa 9: visemas (padrão Oculus), sobrancelhas/expressões e animações de ossos para a Marie 3D.
# Tudo procedural (sem tela): deformações por região a partir dos marcos do rosto da etapa 7.
import bpy, math, sys
from mathutils import Vector
from mathutils.bvhtree import BVHTree
import bmesh
SRC='/workspace/marie/etapa7-base-boca/glb/marie_v3_base_boca_rig.glb'
OUT='/workspace/marie/etapa9-visemas'
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)
O=bpy.data.objects
body=O['Marie_body']; arm=O['Armature']
cav,tlo,tup,tg=O['boca_cavidade'],O['dentes_inf'],O['dentes_sup'],O['lingua']
stray=O.get('Icosphere')
if stray: bpy.data.objects.remove(stray)  # sobra solta do GLB anterior, sem pai e sem uso
# ---- marcos (etapa 7)
EYES={'R':(-0.0500,1.4565),'L':(0.0480,1.4565)}
MX,MZ=-0.0020,1.3672; HW=0.0370
def lipz(x): u=(x-MX)/HW; return MZ+0.0045*u*u
def sm(e0,e1,x):
    t=max(0.0,min(1.0,(x-e0)/(e1-e0))); return t*t*(3-2*t)
bm=bmesh.new(); bm.from_mesh(body.data); bvh=BVHTree.FromBMesh(bm); bm.free()
def front(x,z):
    h=bvh.ray_cast(Vector((x,-1,z)),Vector((0,1,0))); return h[0]
PMY=front(MX,MZ+0.004).y
print('mouth front y',PMY)
# ---- parede interna dos lábios: material escuro de interior de boca (esconde a textura esticada ao abrir)
def _mat(name,col,rough=0.6):
    m=bpy.data.materials.get(name) or bpy.data.materials.new(name); m.use_nodes=True
    b=m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(*col,1); b.inputs['Roughness'].default_value=rough
    return m
M_IN=cav.data.materials[0]  # mesmo material do interior da boca (cavidade)
body.data.materials.append(M_IN); mi=len(body.data.materials)-1
nin=0
# faces escondidas atrás dos lábios na pose de repouso (só aparecem quando a boca abre)
for pl in body.data.polygons:
    c=pl.center; dz=c.z-lipz(c.x)
    if abs(c.x-MX)<HW*1.05 and -0.03<dz<0.012:
        hit=bvh.ray_cast(Vector((c.x,-1,c.z)),Vector((0,1,0)))
        if hit[0] is not None and hit[2]!=pl.index and hit[0].y<c.y-0.0008:
            pl.material_index=mi; nin+=1
print('faces interior',nin)
kb=body.data.shape_keys.key_blocks
basis=[v.co.copy() for v in kb['Basis'].data]
# ---- conserta o jawOpen da etapa 7: vértices da borda do lábio de baixo que ficavam parados (pontas serrilhadas)
import bmesh as _bm2
_b=_bm2.new(); _b.from_mesh(body.data); _b.verts.ensure_lookup_table()
_J=kb['jawOpen'].data; _B=kb['Basis'].data
def _dz(co): return co.z-lipz(co.x)
seed=min((v for v in _b.verts if abs(v.co.x-MX)<0.004 and -0.010<_dz(v.co)<-0.004 and v.co.y<PMY+0.006), key=lambda v: v.co.y, default=None)
low=set()
if seed:
    st=[seed]
    while st:
        v=st.pop()
        if v.index in low: continue
        low.add(v.index)
        for e in v.link_edges:
            o=e.other_vert(v)
            if o.index not in low and abs(o.co.x-MX)<HW*0.92 and _dz(o.co)<0.006 and _dz(o.co)>-0.03 and o.co.y<PMY+0.02: st.append(o)
# referência: deslocamento médio do lábio de baixo bem dentro dele, por faixa de x
ref=[v for v in _b.verts if v.index in low and -0.012<_dz(v.co)<-0.005]
nfix=0
for i in low:
    co=_B[i].co; d=_J[i].co-co
    near=sorted(ref,key=lambda r:abs(r.co.x-co.x))[:4]
    if not near: continue
    rd=sum(((_J[r.index].co-_B[r.index].co) for r in near),Vector())/len(near)
    u=abs(co.x-MX)/HW; w=1-sm(0.72,0.92,u)
    if rd.length>d.length:
        _J[i].co=co+d.lerp(rd,w); nfix+=1
_b.free()
print('lower lip verts',len(low),'fixed',nfix)
jaw_d={}
for ob in (body,cav,tlo,tg):
    b=ob.data.shape_keys.key_blocks
    jaw_d[ob.name]=[b['jawOpen'].data[i].co-b['Basis'].data[i].co for i in range(len(b['Basis'].data))]
# ---- pesos de região da boca (só a frente do rosto)
def lipw(co,rx=1.45,rz=0.024):
    dz=co.z-lipz(co.x); rz=rz*0.78 if dz>0 else rz
    d=math.sqrt(((co.x-MX)/(HW*rx))**2+(dz/rz)**2)
    fw=1-sm(PMY+0.010,PMY+0.032,co.y)
    return (1-sm(0.30,1.0,d))*fw
def band(co,h=0.010): return 1-sm(0.0,h,abs(co.z-lipz(co.x)))
# primitivas (devolvem deslocamento)
def P_pucker(co,p):
    w=lipw(co)*band(co,0.017); u=min(1,abs(co.x-MX)/HW)
    return Vector((-(co.x-MX)*0.50*p*w, -0.0070*p*w*(1-0.5*u), -(co.z-lipz(co.x))*0.04*p*w))
def P_funnel(co,p): # lábios para fora, abertura arredondada
    w=lipw(co)*band(co,0.017); s=1 if co.z>lipz(co.x) else -1
    return Vector((-(co.x-MX)*0.22*p*w, -0.0045*p*w, s*0.0012*p*w*band(co,0.014)))
def P_wide(co,s):
    w=lipw(co,1.6); u=min(1,abs(co.x-MX)/HW)
    return Vector(((co.x-MX)*0.16*s*w, 0.0018*s*w*u, 0.0))
def P_press(co,c): # fecha os lábios (P, B, M)
    w=lipw(co)*band(co,0.011); s=1 if co.z>lipz(co.x) else -1
    return Vector((0.0, -0.0008*c*w, -s*0.0024*c*w))
def P_lowerIn(co,c): # lábio de baixo sob os dentes de cima (F, V)
    if co.z>lipz(co.x): return Vector()
    w=lipw(co)*(1-sm(0.0,0.012,lipz(co.x)-co.z))
    return Vector((0.0, 0.0030*c*w, 0.0026*c*w))
def P_upperUp(co,c): # lábio de cima sobe um pouco (dentes aparecem: CH, SS, E)
    if co.z<lipz(co.x): return Vector()
    w=lipw(co)*(1-sm(0.0,0.012,co.z-lipz(co.x)))
    return Vector((0.0,-0.0004*c*w,0.0016*c*w))
# visemas: (jaw, pucker, funnel, wide, press, lowerIn, upperUp, tongue)
V={
 'viseme_sil':(0,0,0,0,0.15,0,0,None),
 'viseme_PP':(0,0,0,0,1.0,0,0,None),
 'viseme_FF':(0.12,0,0,0.15,0,1.0,0.3,None),
 'viseme_TH':(0.22,0,0,0.1,0,0,0.2,'th'),
 'viseme_DD':(0.28,0,0,0.25,0,0,0.3,'dd'),
 'viseme_kk':(0.38,0,0,0.2,0,0,0.2,'kk'),
 'viseme_CH':(0.22,0.35,0.5,0,0,0,0.6,None),
 'viseme_SS':(0.10,0,0,0.55,0,0,0.6,None),
 'viseme_nn':(0.22,0,0,0.25,0,0,0.2,'dd'),
 'viseme_RR':(0.25,0.5,0.3,0,0,0,0.2,None),
 'viseme_aa':(0.72,0,0,0.1,0,0,0.3,None),
 'viseme_E':(0.36,0,0,0.6,0,0,0.5,None),
 'viseme_I':(0.30,0,0,0.45,0,0,0.4,None),
 'viseme_O':(0.50,0.65,0.8,0,0,0,0.1,None),
 'viseme_U':(0.30,1.0,0.5,0,0,0,0,None),
}
def body_delta(co,i,p):
    j,pk,fu,wi,pr,li,uu,_=p
    d=jaw_d['Marie_body'][i]*j
    if pk: d=d+P_pucker(co,pk)
    if fu: d=d+P_funnel(co,fu)
    if wi: d=d+P_wide(co,wi)
    if pr: d=d+P_press(co,pr)
    if li: d=d+P_lowerIn(co,li)
    if uu: d=d+P_upperUp(co,uu)
    return d
def add_key(ob,name,fn):
    k=ob.shape_key_add(name=name,from_mix=False)
    b=ob.data.shape_keys.key_blocks['Basis']
    for i in range(len(k.data)): k.data[i].co=b.data[i].co+fn(b.data[i].co.copy(),i)
    return k
# língua: deslocamentos para TH / DD / kk
tgb=[v.co.copy() for v in tg.data.shape_keys.key_blocks['Basis'].data]
ty_min=min(c.y for c in tgb); ty_max=max(c.y for c in tgb)
def tongue(kind):
    def fn(co,i):
        f=1-sm(ty_min,ty_max,co.y)  # 1 = ponta (frente)
        if kind=='th': return Vector((0,-0.010*f,0.0035*f))
        if kind=='dd': return Vector((0,-0.003*f,0.0075*f*f))
        if kind=='kk': return Vector((0,0.002,0.004*(1-f)))
        return Vector()
    return fn
for name,p in V.items():
    add_key(body,name,lambda co,i,p=p: body_delta(co,i,p))
    j=p[0]; tk=p[7]
    add_key(cav,name,lambda co,i,j=j: jaw_d['boca_cavidade'][i]*j)
    add_key(tlo,name,lambda co,i,j=j: jaw_d['dentes_inf'][i]*j)
    tf=tongue(tk) if tk else (lambda co,i: Vector())
    add_key(tg,name,lambda co,i,j=j,tf=tf: jaw_d['lingua'][i]*j*0.9+tf(co,i))
# ---- sobrancelhas e expressões
BROWZ=1.4565+0.034
def brow_w(co,x0,xr=0.034,zr=0.020):
    if co.y>PMY+0.02: return 0.0
    d=math.sqrt(((co.x-x0)/xr)**2+((co.z-BROWZ)/zr)**2)
    return 1-sm(0.35,1.0,d)
def browInner(co,i):
    w=max(brow_w(co,-0.016,0.026),brow_w(co,0.014,0.026)); return Vector((0,-0.0006*w,0.0075*w))
def browDown(side):
    x0=EYES[side][0]
    def fn(co,i):
        w=brow_w(co,x0); return Vector((-0.0020*w*(1 if x0>0 else -1),-0.0008*w,-0.0060*w))
    return fn
def browOuter(side):
    x0=EYES[side][0]*1.35
    def fn(co,i):
        w=brow_w(co,x0,0.024); return Vector((0,0,0.0075*w))
    return fn
def frown(side):
    cx=MX+(1 if side=='L' else -1)*HW; cz=lipz(cx)
    def fn(co,i):
        d=math.sqrt((co.x-cx)**2+(co.z-cz)**2*1.4); w=(1-sm(0.0,0.024,d))*(1-sm(PMY+0.01,PMY+0.04,co.y))
        return Vector(((1 if side=='L' else -1)*0.0008*w,0.0005*w,-0.0042*w))
    return fn
add_key(body,'browInnerUp',browInner)
add_key(body,'browDownLeft',browDown('L')); add_key(body,'browDownRight',browDown('R'))
add_key(body,'browOuterUpLeft',browOuter('L')); add_key(body,'browOuterUpRight',browOuter('R'))
add_key(body,'mouthFrownLeft',frown('L')); add_key(body,'mouthFrownRight',frown('R'))
add_key(body,'mouthPucker',lambda co,i: P_pucker(co,1.0))
add_key(body,'mouthClose',lambda co,i: P_press(co,1.0))
for ob in (body,cav,tlo,tg):
    for k in ob.data.shape_keys.key_blocks[1:]: k.value=0.0
print('keys body',[k.name for k in body.data.shape_keys.key_blocks])
bpy.ops.wm.save_as_mainfile(filepath=OUT+'/work_visemas.blend')
print('OK visemas')
