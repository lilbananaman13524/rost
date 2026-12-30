import bpy as b
from pathlib import Path
from math import *
from mathutils import Vector as V
out=Path(__file__).parent
b.ops.wm.open_mainfile(filepath=str(out/'Mika.blend'))
S=b.context.scene
S.render.image_settings.file_format='PNG'
S.render.image_settings.color_mode='RGB'
S.cycles.samples=10
S.cycles.max_bounces=3
S.cycles.use_adaptive_sampling=True
S.cycles.adaptive_threshold=.09
def view(name,a,z,size,w,h):
 c=S.camera;c.data.ortho_scale=size
 c.location=(5*sin(radians(a)),-5*cos(radians(a)),z+.20)
 c.rotation_euler=(V((0,0,z))-c.location).to_track_quat('-Z','Y').to_euler()
 S.render.resolution_x=w;S.render.resolution_y=h
 S.render.filepath=str(out/(name+'.png'));b.ops.render.render(write_still=True)
view('Mika-Portrait',17,1.861,.922,1152,1232)
for a,name in [(0,'Front'),(-39,'ThreeQuarter'),(90,'Profile')]:
 view('Mika-'+name,a,1.14,2.51,704,1216)
S.cycles.samples=5
for m in b.data.materials:
 if not m.name[:2].isdigit():continue
 tr=m.node_tree;nd=tr.nodes;dst=nd['Principled BSDF'].inputs[0]
 w=nd.new('ShaderNodeWireframe');w.use_pixel_size=True;w.inputs[0].default_value=1.05
 mx=nd.new('ShaderNodeMixRGB');mx.inputs[2].default_value=(.009,.004,.012,1)
 tr.links.new(w.outputs[0],mx.inputs[0]);tr.links.new(dst.links[0].from_socket,mx.inputs[1]);tr.links.new(mx.outputs[0],dst)
view('Mika-Topology',17,1.861,.922,1152,1232)

