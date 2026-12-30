import bpy as b
from pathlib import Path
from math import *
from mathutils import Vector as V
out=Path(__file__).parent
b.ops.wm.open_mainfile(filepath=str(out/'Lina-v5.blend'))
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
view('Lina-v5',14,1.871,.892,1056,1152)
view('Lina-v5-full',-26,1.14,2.51,704,1216)

