import bpy as b, bmesh, sys, os
from math import *
from mathutils import Vector as V
from pathlib import Path
out=Path(__file__).resolve().parent
b.ops.wm.read_factory_settings(use_empty=True)
S=b.context.scene
S.render.engine='CYCLES'
S.cycles.samples=6
S.cycles.use_denoising=True
S.cycles.max_bounces=3
S.render.resolution_percentage=100
S.view_settings.view_transform='AgX'
S.view_settings.look='AgX - Medium High Contrast'
S.world=b.data.worlds.new('Studio')
S.world.color=(.54,.59,.72)
def mat(name,h):
 m=b.data.materials.new(name);m.use_nodes=True
 p=m.node_tree.nodes.get('Principled BSDF')
 c=tuple(((int(h[i:i+2],16)/255+.055)/1.055)**2.4 for i in (0,2,4))+(1,)
 p.inputs['Base Color'].default_value=c;m.diffuse_color=c
 p.inputs['Roughness'].default_value=.69
 return m
skin,ear,lip,line,ink,white,iris,amber,hair,lock,cloth,rib,shade,pants,sole,cream,accent=[mat(*s.split()) for s in (
 'Skin e99d72','Blush c77358','Lip c35f50','Smile 642f32','Ink 231821','Pearl fff8eb','Iris 74432e','Honey b47540','Hair 392332','HairLight 482c36','Top 30877c','Knit 236461','Seam 194c50','Bottom 30354a','Rubber d0ae84','Canvas ffe9bb','Seed ffb332')]
slot='face'; joint='Head'; parts=[]
def mesh(name,vs,fs,m,sub=0):
 d=b.data.meshes.new(name);d.from_pydata(vs,[],fs);d.update()
 bm=bmesh.new();bm.from_mesh(d);bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces));bm.to_mesh(d);bm.free()
 o=b.data.objects.new(name,d);S.collection.objects.link(o);d.materials.append(m)
 for p in d.polygons:p.use_smooth=True
 o['slot']=slot;o['rig']='rost-1';parts.append((o,joint))
 if sub:
  mod=o.modifiers.new('Smooth','SUBSURF');mod.levels=mod.render_levels=sub
  b.context.view_layer.objects.active=o;b.ops.object.modifier_apply(modifier=mod.name)
 return o
def rings(name,rows,m,sub=0):
 n=len(rows[0]);l=len(rows)
 fs=[(i*n+j,i*n+(j+1)%n,(i+1)*n+(j+1)%n,(i+1)*n+j) for i in range(l-1) for j in range(n)]
 return mesh(name,sum(rows,[]),fs+[tuple(range(n)),tuple(range((l-1)*n,l*n))],m,sub)
def loft(name,data,m,n=12,sub=1,power=1):
 def f(a):return copysign(abs(a)**power,a)
 return rings(name,[[(x+w*f(sin(t*tau/n)),y-d*f(cos(t*tau/n)),z) for t in range(n)] for z,w,d,x,y in data],m,sub)
def ball(name,x,y,z,w,d,h,m,rot=0,n=16):
 rows=[]
 for j in range(1,n//2+2):
  a=pi*j/(n//2+2);r=sin(a);u=h*cos(a)
  rows.append([(x+w*r*sin(t*tau/n)*cos(rot)-u*sin(rot),y-d*r*cos(t*tau/n),z+w*r*sin(t*tau/n)*sin(rot)+u*cos(rot)) for t in range(n)])
 return rings(name,rows,m)
def tube(name,pts,m,ratio=1,n=8,axis=(0,1,0),sub=1):
 rows=[];path=[V(p[:3]) for p in pts]
 for i,(p,(_,_,_,r)) in enumerate(zip(path,pts)):
  a=(path[min(i+1,len(path)-1)]-path[max(0,i-1)]).normalized()
  u=a.cross(V(axis)).normalized();v=a.cross(u)
  rows.append([p+r*(u*cos(t*tau/n)+ratio*v*sin(t*tau/n)) for t in range(n)])
 return rings(name,rows,m,sub)
# continuous facial surface
profile=[(1.233,.012,.026,-.081),(1.246,.077,.102,-.075),(1.285,.156,.174,-.049),(1.35,.233,.223,-.018),(1.43,.284,.254,.002),(1.515,.301,.272,.017),(1.62,.303,.28,.021),(1.73,.294,.274,.024),(1.82,.262,.248,.028),(1.90,.19,.185,.032),(1.945,.109,.113,.034),(1.96,.008,.01,.034)]
def dims(z):
 for i in range(len(profile)-1):
  a,*p=profile[i];c,*q=profile[i+1]
  if z<=c:
   l,*u=profile[max(0,i-1)];h,*v=profile[min(len(profile)-1,i+2)]
   t=(z-a)/(c-a)
   return [x+(y-x)*t*t*(3-2*t)+(c-a)*t*(1-t)*((1-t)*(y-e)/(c-l)-t*(f-x)/(h-a)) for x,y,e,f in zip(p,q,u,v)]
def face(x,z):
 w,d,y=dims(z)
 def g(a,c):return exp(-(x/a)**2-((z-1.436)/c)**2)
 return y-d*sqrt(max(0,1-(x/w)**2))-.046*g(.039,.032)-.018*g(.036,.092)-.014*exp(-((abs(x)-.155)/.083)**2-((z-1.445)/.062)**2)-.012*exp(-(x/.105)**2-((z-1.35)/.044)**2)
rows=[]
for j in range(69):
 z=1.233+.727*j/68;w,d,y=dims(z);row=[]
 for k in range(80):
  a=tau*k/80;x=w*sin(a)
  row.append((x,face(x,z) if cos(a)>0 else y-d*cos(a),z))
 rows.append(row)
head=rings('Face',rows,skin)
def stroke(name,ps,m,depth=.003):
 tube(name,[(x,face(x,z)-depth,z,r) for x,z,r in ps],m)
for s in [-1,1]:
 ball('Ear',s*.298,0,1.456,.057,.044,.081,skin,-s*.28,24)
 ball('Concha',s*.313,-.034,1.46,.029,.012,.046,ear,-s*.28)
 ball('Tragus',s*.303,-.045,1.447,.015,.009,.021,skin)
 # almond patch follows the curvature of the cheek
 def eye(u,v):
  x=s*(.119+u)
  z=1.521+v+.047*u
  return (x,face(x,z)-.003-.014*(1-(u/.077)**2-(v/.068)**2),z)
 def patch(name,w,h,dx,dz,m,bias,almond=False):
  rows=[]
  for j in range(1,5):
   row=[]
   for k in range(28):
    a=tau*k/28;u=w*j/4*cos(a);v=h*j/4*sin(a)
    if almond:v*= (1 if v>0 else .78)*(1-.32*(u/w)**2)
    x,y,z=eye(u+dx,v+dz);row.append((x,y-bias,z))
   rows.append(row)
  mesh(name,sum(rows,[]),[(i*28+k,i*28+(k+1)%28,(i+1)*28+(k+1)%28,(i+1)*28+k) for i in range(3) for k in range(28)]+[tuple(range(28))],m)
 patch('Sclera',.077,.063,0,0,white,0,True)
 patch('Limbus',.043,.047,-.005,.009,ink,.001)
 patch('Iris',.038,.042,-.005,.009,iris,.002)
 patch('Amber',.031,.021,-.005,-.009,amber,.003)
 patch('Pupil',.026,.033,-.005,.012,ink,.004)
 patch('Light',.011,.012,-.006-s*.014,.024,white,.006)
 patch('Spark',.004,.004,-.006+s*.016,-.011,white,.006)
 for top in [1,-1]:
  ps=[]
  for k in range(17):
   a=pi*k/16;u=.077*cos(a);v=(.063 if top==1 else -.049)*sin(a)*(1-.32*cos(a)**2)
   x,y,z=eye(u,v);ps.append((x,y-.003,z,.001+sin(a)**.6*(.008 if top==1 else .002)))
  tube('Lid',ps,ink if top==1 else ear,sub=0)
 stroke('Brow',[(s*x,z+(s*.004),r) for x,z,r in [(.047,1.626,.009),(.066,1.631,.017),(.134,1.65,.021),(.173,1.642,.014),(.205,1.624,.002)]],hair,.009)
 stroke('Nostril',[(s*.014,1.415,.001),(s*.023,1.417,.003),(s*.031,1.419,.001)],line,.001)
 for x,z,r in [(.14,1.436,.003),(.16,1.442,.004),(.175,1.431,.0025)]:
  ball('Freckle',s*x,face(s*x,z),z,r,r,r,ear,n=8)
stroke('Lip',[(-.06,1.346,.001),(-.026,1.334,.01),(.02,1.334,.011),(.061,1.351,.001)],lip)
stroke('Smile',[(-.077,1.362,.002),(-.067,1.35,.005),(0,1.339,.005),(.056,1.348,.005),(.08,1.369,.002)],line,.006)

slot='hair'
rows=[]
for j in range(25):
 row=[]
 for k in range(64):
  a=k*tau/64;u=cos(a)
  t=.04+(1.83-.64*u-.23*u*u+.085*sin(3*a))*j/24
  row.append((.331*sin(t)*sin(a),.035-.326*sin(t)*u,1.643+.386*cos(t)))
 rows.append(row)
# inward rim
rows.append([(x*.8,y*.8,z+.013) for x,y,z in rows[-1]])
rings('Cap',rows,hair,0)
for s in [-1,1]:
 for i in range(4):
  a=s*(1.15+i*.45)
  tube('Wave',[(r*sin(a+bias*s),.03-r*cos(a+bias*s),z-i*.03,w) for r,z,w,bias in [(.20,1.895,.04,.32),(.306,1.81,.089,.2),(.326,1.682,.075,0),(.305,1.59,.046,-.06),(.286,1.503,.004,.01)]],hair,.57,10,(sin(a),-cos(a),0),1)
for i,path in enumerate([
 [(.19,-.12,1.88,.055),(.062,-.21,1.99,.133),(-.156,-.198,1.966,.126),(-.297,-.093,1.84,.086),(-.347,-.016,1.746,.004)],
 [(.16,-.195,1.87,.054),(.068,-.261,1.909,.124),(-.096,-.291,1.864,.112),(-.236,-.223,1.785,.073),(-.321,-.135,1.812,.003)],
 [(.181,-.21,1.86,.035),(.061,-.303,1.826,.092),(-.034,-.32,1.777,.077),(-.168,-.286,1.726,.04),(-.229,-.227,1.747,.003)],
 [(.153,-.233,1.857,.028),(.208,-.259,1.792,.074),(.284,-.162,1.733,.067),(.297,-.11,1.641,.003)],
 [(.121,-.134,1.891,.048),(.21,-.205,1.906,.099),(.311,-.118,1.828,.088),(.348,-.036,1.756,.004)],
 [(.085,-.285,1.815,.019),(.092,-.325,1.751,.038),(.051,-.322,1.714,.024),(.014,-.295,1.682,.001)]
 ]):tube('Fringe',path,lock if i in (1,4) else hair,.77,10,sub=2)
def camera(a,z,size,w,h):
 b.ops.object.camera_add();cam=b.context.object;S.camera=cam
 cam.data.type='ORTHO';cam.data.ortho_scale=size
 cam.location=(5*sin(radians(a)),-5*cos(radians(a)),z+.22)
 cam.rotation_euler=(V((0,0,z))-cam.location).to_track_quat('-Z','Y').to_euler()
 S.render.resolution_x=w;S.render.resolution_y=h
def render(name):
 S.render.filepath=str(out/(name+'.png'));b.ops.render.render(write_still=True)
for loc,power,size,col in [((-2,-3,4),245,3,(1,.86,.75)),((2,1.4,3),390,2,(1,.83,.62)),((2,-2,2),85,2,(.75,.88,1))]:
 b.ops.object.light_add(type='AREA',location=loc);l=b.context.object
 l.data.energy=power;l.data.shape='DISK';l.data.size=size;l.data.color=col
 l.rotation_euler=(V((0,0,1.35))-l.location).to_track_quat('-Z','Y').to_euler()
if 'draft' in sys.argv:
 camera(24,1.64,1,480,480);render('draft');sys.exit(0)

slot='base';joint='Neck'
loft('Neck',[(z,.086,.084,0,.01) for z in [1.052,1.14,1.32,1.365]],skin)
slot='top';joint='Spine'
def torso(name,data,m):
 loft(name,[(z,w,d,0,y) for z,w,d,y in data],m,24,1,.88)
torso('Hoodie',[(.65,.18,.13,0),(.701,.257,.16,0),(.738,.265,.172,0),(.76,.241,.15,0),(.79,.25,.16,0),(.84,.24,.164,0),(1,.215,.146,0),(1.075,.231,.137,0),(1.127,.189,.115,.008),(1.155,.09,.093,0)],cloth)
torso('Waistband',[(.628,.209,.132,0),(.639,.24,.152,0),(.694,.238,.15,0),(.71,.222,.141,0)],rib)
ball('Hood',0,.139,1.047,.243,.138,.176,rib,n=24)
for s in [-1,1]:
 tube('Collar',[(s*.15,.155,1.103,.069),(s*.208,.10,1.145,.096),(s*.151,-.03,1.158,.085),(s*.061,-.12,1.111,.052),(-s*.024,-.136,1.088,.022)],cloth,.82,12,(0,0,1),1)
 x=.063*s
 ball('Eyelet',x,-.155,1.114,.012,.007,.012,shade)
 z=.914+s*.021
 tube('Cord',[(x,-.161,1.114,.006),(x,-.169,1.078,.006),(x*.71,-.155,1.015,.006),(x*1.28,-.158,z,.006)],cream)
 tube('Tip',[(x*1.28,-.158,z+.008,.008),(x*1.31,-.158,z-.019,.008)],accent,sub=0)
 tube('PocketSeam',[(s*.18,-.133,.745,.005),(s*.125,-.162,.78,.005),(s*.113,-.165,.85,.005)],rib)
loft('Pocket',[(z,w,d,0,y) for z,w,d,y in [(.697,.168,.03,-.126),(.72,.2,.04,-.132),(.767,.167,.04,-.136),(.822,.116,.039,-.14),(.853,.107,.026,-.143),(.859,.107,.024,-.143)]],cloth,24)
for s in [-1,1]:
 ball('Sprout',.144+s*.014,-.123, .98+s*.006,.012,.018,.024,accent,-s*.85)
slot='bottom';joint='Hips'
torso('Seat',[(.508,.14,.064,0),(.536,.198,.107,0),(.598,.229,.14,0),(.67,.218,.14,0)],pants)
for s in [-1,1]:
 side='.L' if s==1 else '.R'
 slot='top';joint='Arm'+side
 def limb(name,data,m,power=1):
  loft(name,[(z,w,d,s*x,y) for z,w,d,x,y in data],m,12,1,power)
 limb('Sleeve',[(1.113,.047,.07,.194,0),(1.076,.105,.116,.219,0),(.994,.11,.113,.243,0),(.886,.091,.092,.279,0),(.854,.092,.10,.279,.009),(.828,.082,.084,.289,-.007),(.779,.099,.098,.294,-.02),(.742,.087,.083,.301,-.029),(.719,.098,.089,.302,-.035),(.668,.067,.067,.307,-.043)],cloth)
 limb('Cuff',[(z,.067,.068,.307,-.046) for z in [.708,.697,.636,.628]],rib)
 slot='base';joint='Hand'+side
 ball('Palm',s*.308,-.053,.59,.049,.058,.081,skin,s*.046)
 for i in range(4):
  ball('Finger',s*.299,-.098+.027*i,.548+abs(i-1)*.008,.031,.018,.052,skin,-s*.21,n=12)
 ball('Thumb',s*.286,-.101,.587,.026,.031,.049,skin,-s*.42)
 slot='bottom';joint='Leg'+side
 limb('Jogger',[(.681,.098,.105,.10,0),(.582,.122,.136,.112,0),(.47,.115,.119,.12,0),(.379,.102,.107,.126,-.016),(.34,.112,.105,.128,-.014),(.314,.095,.089,.129,0),(.292,.108,.103,.129,.006),(.234,.102,.102,.132,.007),(.199,.09,.083,.133,0),(.178,.105,.104,.133,0),(.139,.086,.077,.133,0)],pants,.87)
 limb('Hem',[(z,.085,.081,.133,0) for z in [.175,.17,.126,.118]],ink)
 slot='shoes';joint='Foot'+side
 limb('Sneaker',[(.039,.094,.146,.133,-.047),(.065,.102,.154,.133,-.047),(.099,.096,.155,.133,-.043),(.118,.093,.119,.133,-.016),(.165,.088,.092,.133,0),(.169,.081,.081,.133,0)],cream,.75)
 limb('Sole',[(z,w,d,.133,-.05) for z,w,d in [(0,.089,.145),(.008,.103,.161),(.052,.105,.162),(.06,.099,.154)]],sole,.69)
 limb('Foxing',[(z,.104,.162,.133,-.05) for z in [.033,.042,.062,.068]],cream,.69)
 for i in range(3):
  tube('Lace',[(s*.133+x,-.157+i*.02+abs(x)*.23,.124+i*.012-abs(x)*.14,.007) for x in [-.054,0,.054]],rib)
 ball('Patch',s*.23,-.032,.087,.007,.036,.018,accent)
# background
b.ops.mesh.primitive_plane_add(size=200,location=(0,0,-.001))
floor=b.context.object;floor.data.materials.append(mat('Backdrop','e5e3d8'))
S.world.use_nodes=True
nodes=S.world.node_tree.nodes
bg=nodes.get('Background')
if bg:
 ray=nodes.new('ShaderNodeLightPath');mix=nodes.new('ShaderNodeMixRGB')
 mix.inputs[1].default_value=(.28,.33,.41,1);mix.inputs[2].default_value=(1.34,1.39,1.35,1)
 S.world.node_tree.links.new(ray.outputs[0],mix.inputs[0]);S.world.node_tree.links.new(mix.outputs[0],bg.inputs[0])
if 'body' in sys.argv:
 for a in [0,78,-145]:
  camera(a,1.033,2.25,340,640);render('body'+str(a))
 sys.exit(0)

# Weld trouser panels before binding. Retain the separate ribbed hems.
panels=[o for o,j in parts if o.name.startswith(('Seat','Jogger'))]
parts=[(o,j) for o,j in parts if o not in panels]
b.ops.object.select_all(action="DESELECT")
for o in panels:o.select_set(True)
o=panels[0];b.context.view_layer.objects.active=o;b.ops.object.join()
o.data.remesh_voxel_size=.009
b.ops.object.voxel_remesh()
for p in o.data.polygons:p.use_smooth=True
for kind in ("SMOOTH","DECIMATE"):
 mod=o.modifiers.new(kind,kind)
 if kind=="SMOOTH":mod.factor=.8;mod.iterations=6
 else:mod.ratio=.14
 b.ops.object.modifier_apply(modifier=mod.name)
parts.append((o,"Trousers"))
# Rest skeleton in metres, Blender +Z up, -Y forward.
arm=b.data.armatures.new('RostV1');rig=b.data.objects.new('Rost',arm);S.collection.objects.link(rig)
b.context.view_layer.objects.active=rig;b.ops.object.mode_set(mode='EDIT')
def bone(name,start,end,parent=None):
 e=arm.edit_bones.new(name);e.head=start;e.tail=end
 if parent:e.parent=arm.edit_bones[parent]
bone('Root',(0,0,0),(0,0,.2))
bone('Hips',(0,0,.59),(0,0,.73),'Root')
bone('Spine',(0,0,.73),(0,0,1.1),'Hips')
bone('Neck',(0,0,1.1),(0,0,1.29),'Spine')
bone('Head',(0,0,1.29),(0,0,1.88),'Neck')
for s in [-1,1]:
 side='.L' if s==1 else '.R'
 for labels,points,parent in [
 (['Arm','Forearm','Hand'],[(.209,0,1.032),(.28,0,.836),(.307,-.046,.637),(.31,-.055,.51)],'Spine'),
 (['Leg','Shin','Foot'],[(.106,0,.60),(.128,-.014,.343),(.133,0,.122),(.133,-.15,.06)],'Hips')]:
  for label,a,c in zip(labels,points,points[1:]):
   bone(label+side,(s*a[0],*a[1:]),(s*c[0],*c[1:]),parent);parent=label+side
b.ops.object.mode_set(mode='OBJECT')
def smooth(t):
 t=max(0,min(1,t));return t*t*(3-2*t)
for o,j in parts:
 groups={}
 for v in o.data.vertices:
  x,y,z=v.co;weights={j:1}
  if j=='Trousers':j='Leg.L' if x>0 else 'Leg.R'
  if o.name.startswith('Seat'):j='Leg.L' if x>0 else 'Leg.R'
  if j.startswith(('Leg','Arm')):
   leg=j.startswith('Leg')
   f=smooth(((.405 if leg else .92)-z)/(.125 if leg else .16))
   g=max(smooth((z-.53)/.128),smooth((.074-abs(x))/.06)*(1-f)) if leg else 0
   weights={j:1-f-g,('Shin' if leg else 'Forearm')+j[-2:]:f,'Hips':g}
  elif j=='Spine':
   f=smooth((z-.693)/.25);weights={'Hips':1-f,j:f}
  for label,w in weights.items():
   if w>0:
    if label not in groups:groups[label]=o.vertex_groups.new(name=label)
    groups[label].add([v.index],w,'REPLACE')
# Batch by slot. Preserve authored components in source generator.
objects=[]
batches={}
for o,j in parts:batches.setdefault(o['slot'],[]).append(o)
for slot,group in batches.items():
 b.ops.object.select_all(action='DESELECT')

 for o in group:o.select_set(True)
 o=group[0];b.context.view_layer.objects.active=o;b.ops.object.join()
 o.name='rost_'+slot;objects.append(o)
 if slot=='face':
  o.shape_key_add(name='Basis')
  for key in ['JawWidth','NoseLength','EyeSpacing','Smile']:
   k=o.shape_key_add(name=key,from_mix=False);k.value=0
   for v in k.data:
    x,y,z=v.co
    if key=='JawWidth':v.co.x+=.092*x*exp(-((z-1.339)/.085)**2)
    if key=='NoseLength' and y<-.2:v.co.y-=.023*exp(-(x/.045)**2-((z-1.44)/.046)**2)
    if key=='EyeSpacing' and y<-.12:v.co.x+=.013*tanh(x/.034)*smooth((z-1.424)/.042)*smooth((1.726-z)/.08)*smooth((.271-abs(x))/.06)
    if key=='Smile' and y<-.14:v.co.z+=.012*exp(-((abs(x)-.076)/.049)**2-((z-1.35)/.044)**2)
 o.parent=rig;o.modifiers.new('Skin','ARMATURE').object=rig
b.ops.object.select_all(action='DESELECT')
for o in objects+[rig]:o.select_set(True)
b.context.view_layer.objects.active=rig
camera(21,1.04,2.29,512,880)
S.cycles.samples=16
b.context.preferences.filepaths.save_version=0
b.ops.wm.save_as_mainfile(filepath=str(out/'Rost01.blend'))
b.ops.object.select_all(action='DESELECT')
for o in objects+[rig]:o.select_set(True)
b.context.view_layer.objects.active=rig
b.ops.export_scene.gltf(filepath=str(out/'Rost01.glb'),use_selection=True,export_extras=True,export_animations=False,export_morph_normal=False,export_yup=True)
# Review geometry reimported from the shipping format.
for o in objects:o.hide_render=True
b.ops.import_scene.gltf(filepath=str(out/'Rost01.glb'))
loaded=[o for o in b.context.selected_objects if o.type=='MESH']
assert len(loaded)==6,len(loaded)
for o in loaded:
 assert o.find_armature()
for angle,label in [(0,'front'),(32,'portrait'),(-82,'profile'),(151,'back'),(-17,'full')]:
 if label in ['full','back']:camera(angle,1.04,2.27,480,800)
 else:camera(angle,1.533,1.175,640,640)
 render(label)
for o in loaded:
 if o.data.shape_keys:
  for k in o.data.shape_keys.key_blocks[1:]:k.value=1
r=loaded[0].find_armature()
for name,axis,angle in [('Head',1,.29),('Forearm.L',0,-.52),('Arm.R',2,.28),('Shin.R',0,.32)]:
 p=r.pose.bones[name];p.rotation_mode='XYZ';p.rotation_euler[axis]=angle
camera(18,1.04,2.29,440,760);render('pose')




