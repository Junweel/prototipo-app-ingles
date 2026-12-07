# Animações de ossos: respirar (idle), aceno de cabeça, inclinar cabeça, gesto de mão aberta.
import bpy, math
from mathutils import Quaternion, Vector
bpy.ops.wm.open_mainfile(filepath='/workspace/marie/etapa9-visemas/work_visemas.blend')
sc=bpy.context.scene; sc.render.fps=30
arm=bpy.data.objects['Armature']
if not arm.animation_data: arm.animation_data_create()
P=arm.pose.bones
def q_world(bn,axis,deg):
    B=arm.data.bones[bn].matrix_local.to_quaternion()
    return B.inverted() @ Quaternion(Vector(axis),math.radians(deg)) @ B
def q_local(axis,deg): return Quaternion(Vector(axis),math.radians(deg))
def mk(name,keys,loop=False):
    """keys: {bone: [(frame, quat), ...]}"""
    a=bpy.data.actions.new(name); a.use_fake_user=True
    arm.animation_data.action=a
    for pb in P: pb.rotation_mode='QUATERNION'
    for bn,kf in keys.items():
        pb=P[bn]
        for f,q in kf:
            pb.rotation_quaternion=q; pb.keyframe_insert('rotation_quaternion',frame=f)
        pb.rotation_quaternion=(1,0,0,0)
    for fc in getattr(a,'fcurves',[]) or []:
        for k in fc.keyframe_points: k.interpolation='BEZIER'; k.easing='AUTO'
    a.frame_range=(min(f for kf in keys.values() for f,_ in kf), max(f for kf in keys.values() for f,_ in kf))
    a.use_frame_range=True
    tr=arm.animation_data.nla_tracks.new(); tr.name=name; st=tr.strips.new(name,int(a.frame_range[0]),a); tr.mute=True
    arm.animation_data.action=None
    print('action',name,a.frame_range[:])
I=Quaternion()
X=(1,0,0); Y=(0,1,0); Z=(0,0,1)
H='mixamorig:Head'; N='mixamorig:Neck'; S1='mixamorig:Spine1'; S2='mixamorig:Spine2'
LS='mixamorig:LeftShoulder'; RS='mixamorig:RightShoulder'
# 1) respirar: 4 s em loop (inspira 1,6 s, expira 2,4 s), bem sutil
mk('idle_respirar',{
 S1:[(1,I),(49,q_world(S1,X,-1.4)),(121,I)],
 S2:[(1,I),(49,q_world(S2,X,-1.0)),(121,I)],
 LS:[(1,I),(49,q_world(LS,Y,-1.6)),(121,I)],
 RS:[(1,I),(49,q_world(RS,Y,1.6)),(121,I)],
 N:[(1,I),(49,q_world(N,X,1.2)),(121,I)],
 H:[(1,I),(49,q_world(H,X,1.0)),(121,I)],
})
# 2) aceno de cabeça (concordar): antecipação, desce, sobe com leve overshoot, assenta
mk('aceno_cabeca',{
 H:[(1,I),(4,q_world(H,X,-2)),(10,q_world(H,X,9)),(16,q_world(H,X,-1.5)),(21,q_world(H,X,4)),(28,I)],
 N:[(1,I),(10,q_world(N,X,3)),(21,q_world(N,X,1)),(28,I)],
})
# 3) inclinar a cabeça (ouvindo com atenção): inclina, segura, volta
mk('inclinar_cabeca',{
 H:[(1,I),(12,q_world(H,Y,-7)@I),(14,q_world(H,Y,-7.6)),(40,q_world(H,Y,-6.8)),(54,I)],
 N:[(1,I),(12,q_world(N,Y,-2.5)),(40,q_world(N,Y,-2.2)),(54,I)],
})
# 4) gesto de mão aberta (explicando): braço direito à frente, palma para cima
RA='mixamorig:RightArm'; RF='mixamorig:RightForeArm'; RH='mixamorig:RightHand'
fing=[f'mixamorig:RightHand{n}{i}' for n in ('Index','Middle','Ring','Pinky') for i in (1,2,3)]
up_a=q_world(RA,X,-30)@q_world(RA,Y,4)@q_world(RA,Z,10)
up_f=q_world(RF,X,-88)@q_world(RF,Z,14)
palm=q_local(Y,-75)
k={RA:[(1,I),(14,up_a),(42,up_a),(60,I)],
   RF:[(1,I),(14,up_f),(28,q_world(RF,X,-82)@q_world(RF,Z,14)),(42,up_f),(60,I)],
   RH:[(1,I),(14,palm),(42,palm),(60,I)],
   H:[(1,I),(14,q_world(H,Y,3)),(42,q_world(H,Y,2)),(60,I)]}
for fb in fing: k[fb]=[(1,I),(14,q_local(X,-6)),(42,q_local(X,-6)),(60,I)]
mk('gesto_mao_aberta',k)
bpy.ops.wm.save_as_mainfile(filepath='/workspace/marie/etapa9-visemas/work_anim.blend')
print('OK anims')
