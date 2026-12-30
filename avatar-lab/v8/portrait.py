import bpy as b
from pathlib import Path
from math import sin,cos,radians
from mathutils import Vector
out=Path(__file__).parent
for name in ['Mika','Lina']:
 b.ops.wm.open_mainfile(filepath=str(out/(name+'-Studio.blend')))
 s=b.context.scene
 s.render.engine='CYCLES';s.cycles.samples=10;s.cycles.max_bounces=3;s.cycles.use_denoising=True
 s.render.image_settings.file_format='PNG';s.render.image_settings.color_mode='RGB'
 s.render.resolution_x=s.render.resolution_y=720;s.render.resolution_percentage=100
 for deg in (0,40,90):
  a=radians(deg);c=s.camera;c.data.ortho_scale=.923
  c.location=(5*sin(a),-5*cos(a),1.966)
  c.rotation_euler=(Vector((0,0,1.874))-c.location).to_track_quat('-Z','Y').to_euler()
  s.render.filepath=str(out/(name+str(deg)+'.png'))
  b.ops.render.render(write_still=True)

