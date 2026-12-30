camera(-18,1.14,2.52,780,1200)
S.cycles.samples=16
b.context.preferences.filepaths.save_version=0
b.ops.object.select_all(action='DESELECT')
for o in parts+[rig]:o.select_set(True)
b.context.view_layer.objects.active=rig
b.ops.export_scene.gltf(filepath=str(out/'Mika.glb'),use_selection=True,export_extras=True,export_animations=False,export_morph_normal=False,export_yup=True,export_vertex_color='ACTIVE')
for m in [complexion,eyeMat,locks,jacket,plain,textile,satin,glass]:
 tree=m.node_tree;nd=tree.nodes;p=nd.get('Principled BSDF')
 vc=nd.new('ShaderNodeVertexColor');vc.layer_name='Tint';vc.location=(-520,-80)
 dst=p.inputs[0]
 if dst.is_linked:
  mul=nd.new('ShaderNodeMixRGB');mul.blend_type='MULTIPLY';mul.inputs[0].default_value=1;mul.location=(-240,230)
  tree.links.new(dst.links[0].from_socket,mul.inputs[1]);tree.links.new(mul.outputs[0],dst);dst=mul.inputs[2]
 tree.links.new(vc.outputs[0],dst)
glasses(False)
for o in parts:
 if o['slot']=='shades':o.hide_set(True)
b.ops.wm.save_as_mainfile(filepath=str(out/'Mika.blend'),compress=True)
S.cycles.samples=5
render('test',-12,1.908,.846,640,640)
render('body',28,1.14,2.5,440,760)
render('side',86,1.92,.88,500,500)

