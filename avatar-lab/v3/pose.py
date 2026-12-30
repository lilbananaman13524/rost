exec(open(__file__.replace('pose.py','render.py'),encoding='utf8').read().split("view('Mika-Portrait'")[0])
for o in list(S.objects):
 if o.type=='ARMATURE' or o.name.startswith('Mika_'):b.data.objects.remove(o,do_unlink=True)
b.ops.import_scene.gltf(filepath=str(out/'Mika.glb'))
rig=next(o for o in S.objects if o.type=='ARMATURE')
for n,axis,angle in [('ArmL','X',22),('ForearmL','X',42),('ArmR','Z',-16),('Head','Y',17),('Chest','Y',7),('ShinL','X',-14)]:
 bone=rig.pose.bones[n];bone.rotation_mode='XYZ';bone.rotation_euler['XYZ'.index(axis)]=radians(angle)
for o in S.objects:
 if o.type!='MESH' or not o.name.startswith('Mika'):continue
 if 'shades' in o.name:o.hide_render=True
 assert o.find_armature()==rig
 if o.data.shape_keys:
  for name in ('Smile','BrowUp'):o.data.shape_keys.key_blocks[name].value=.65
S.cycles.samples=3
view('pose',30,1.14,2.52,430,700)
