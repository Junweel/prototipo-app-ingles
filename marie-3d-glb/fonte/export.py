import bpy
bpy.ops.wm.open_mainfile(filepath='/workspace/marie/etapa9-visemas/work_anim.blend')
arm=bpy.data.objects['Armature']; arm.animation_data.action=None
for t in arm.animation_data.nla_tracks: t.mute=False
for pb in arm.pose.bones: pb.rotation_quaternion=(1,0,0,0)
out='/workspace/marie/etapa9-visemas/glb/marie_v4_visemas.glb'
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_morph=True, export_morph_normal=False,
  export_skins=True, export_animations=True, export_animation_mode='ACTIONS', export_force_sampling=True,
  export_image_format='WEBP', export_image_quality=88, export_apply=False, export_yup=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=out)
for o in bpy.data.objects:
    if o.type=='MESH': print('re',o.name,len(o.data.shape_keys.key_blocks) if o.data.shape_keys else 0)
print('re actions',[(a.name,a.frame_range[:]) for a in bpy.data.actions])
