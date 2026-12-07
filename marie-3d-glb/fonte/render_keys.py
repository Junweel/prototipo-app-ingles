import bpy, sys, math
sys.path.insert(0,'/workspace/marie/etapa7-base-boca/scripts')
from common import setup_render, camera, render
bpy.ops.wm.open_mainfile(filepath='/workspace/marie/etapa9-visemas/work_visemas.blend')
setup_render((320,320),16)
sc=bpy.context.scene
names=sys.argv[sys.argv.index('--')+1:]
zoom=names.pop(0)  # mouth | face
tgt=(-0.002,-0.1,1.368) if zoom=='mouth' else (-0.002,-0.1,1.42)
camera('C',tgt,0.9,0,0,lens=50,ortho=0.09 if zoom=='mouth' else 0.20)
objs=[o for o in bpy.data.objects if o.type=='MESH' and o.data.shape_keys]
for n in names:
    for o in objs:
        for k in o.data.shape_keys.key_blocks[1:]: k.value=1.0 if k.name==n else 0.0
    render(f'/workspace/marie/etapa9-visemas/renders/{zoom}_{n}.png')
