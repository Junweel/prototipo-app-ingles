import bpy, sys
sys.path.insert(0,'/workspace/marie/etapa7-base-boca/scripts')
from common import setup_render, camera, render
bpy.ops.wm.open_mainfile(filepath='/workspace/marie/etapa9-visemas/work_anim.blend')
setup_render((360,480),16)
import os
AZS=[int(a) for a in os.environ.get('AZS','0,35').split(',')]
ONLY=os.environ.get('ONLY')
arm=bpy.data.objects['Armature']
for t in arm.animation_data.nla_tracks: t.mute=True
for name,f in [(None,1),('idle_respirar',49),('aceno_cabeca',10),('inclinar_cabeca',14),('gesto_mao_aberta',14)]:
    if ONLY and (name or 'repouso')!=ONLY: continue
    arm.animation_data.action=bpy.data.actions[name] if name else None
    if name:
        try: arm.animation_data.action_slot=bpy.data.actions[name].slots[0]
        except Exception as e: print('slot',e)
    else:
        for pb in arm.pose.bones: pb.rotation_quaternion=(1,0,0,0)
    bpy.context.scene.frame_set(f)
    for az in AZS:
        camera('C',(0,0,1.12),3.0,az,0,lens=50,ortho=0.95)
        render(f'/workspace/marie/etapa9-visemas/renders/anim_{name or "repouso"}_{az}.png')
