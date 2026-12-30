"""Rost • Lina. Standalone Blender 5.3 authoring script. Units: metres."""
import bpy as b, bmesh, sys, random
from math import *
from mathutils import Vector as V
from pathlib import Path
out=Path(__file__).resolve().parent
b.ops.wm.read_factory_settings(use_empty=True)
S=b.context.scene
S.render.engine='CYCLES'
S.cycles.samples=6
S.cycles.use_denoising=True
S.cycles.max_bounces=4
S.render.resolution_percentage=100
S.view_settings.view_transform='AgX'
S.view_settings.look='AgX - Medium High Contrast'
S.world=b.data.worlds.new('Studio')
S.world.color=(.29,.34,.45)
S.world.use_nodes=True
nodes=S.world.node_tree.nodes
bg=nodes.get('Background')
ray=nodes.new('ShaderNodeLightPath');mix=nodes.new('ShaderNodeMixRGB')
mix.inputs[1].default_value=(.29,.34,.45,1);mix.inputs[2].default_value=(.40,.49,.61,1)
S.world.node_tree.links.new(ray.outputs[0],mix.inputs[0]);S.world.node_tree.links.new(mix.outputs[0],bg.inputs[0])
def rgb(h):return tuple(((int(h[i:i+2],16)/255+.055)/1.055)**2.4 for i in (0,2,4))+(1,)
def mat(name,h,r=.59,metal=0,sss=0):
 m=b.data.materials.new(name);m.use_nodes=True
 p=m.node_tree.nodes.get('Principled BSDF')
 p.inputs['Base Color'].default_value=rgb(h);m.diffuse_color=rgb(h)
 p.inputs['Roughness'].default_value=r;p.inputs['Metallic'].default_value=metal
 if sss:
  p.inputs['Subsurface Weight'].default_value=sss;p.inputs['Subsurface Scale'].default_value=.009
 return m
skin=mat('Skin','D8895D',.54,0,.085)
rose=mat('Coral','C1654B',.58,0,.06)
lip=mat('Vermilion','B95C4B',.47)
shadow=mat('Dimple','783A33')
mouth=mat('Lip line','48202A')
brow=mat('Espresso','2D1D23')
ink=mat('Eyeliner','18131B')
white=mat('Sclera','FFF5E7',.3)
iris=mat('Umber','77422A',.28)
honey=mat('Ochre','B87136',.35)
pearl=mat('Glint','FFFFFF',.18)
hair=mat('Cacao','241C25',.5)
strand=mat('Chestnut','30232B',.49)
gloss=mat('Silk','403039',.42)
black=mat('Onyx','171720',.27)
lens=mat('Bottle glass','163334',.19,.24)
silver=mat('Palladium','B4C3C7',.32,.82)
gold=mat('Brass','EDAF56',.3,.65)
orange=mat('Tangerine','FD652F',.48)
tee=mat('Jersey','21232B',.78)
rib=mat('Rib','32323B',.72)
ivory=mat('Ecru','F4EAD6',.48)
trim=mat('Piping','C6BDAE',.59)
stitch=mat('Thread','FFFAEB',.64)
denim=mat('Washed denim','50596B',.82)
seam=mat('Felled seam','394253',.75)
rubber=mat('Gum','B48963',.72)
suede=mat('Suede','C6B6A1',.84)
parts=[];slot='face'
def obj(name,verts,faces,m,closed=True,sub=0):
 d=b.data.meshes.new(name);d.from_pydata(verts,[],faces);d.update()
 if closed:
  bm=bmesh.new();bm.from_mesh(d);bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces));bm.to_mesh(d);bm.free()
 o=b.data.objects.new(name,d);S.collection.objects.link(o);d.materials.append(m)
 for p in d.polygons:p.use_smooth=True
 o['slot']=slot;parts.append(o)
 if sub:
  mod=o.modifiers.new('Silhouette','SUBSURF');mod.levels=mod.render_levels=sub
  b.context.view_layer.objects.active=o;b.ops.object.modifier_apply(modifier=mod.name)
 return o
def grid(name,rows,m,wrap=True,cap=True,sub=0,flip=False):
 n=len(rows[0]);l=len(rows)
 fs=[(i*n+j,i*n+(j+1)%n,(i+1)*n+(j+1)%n,(i+1)*n+j) for i in range(l-1) for j in range(n if wrap else n-1)]
 if cap:fs+=[tuple(reversed(range(n))),tuple(range((l-1)*n,l*n))]
 if flip:fs=[f[::-1] for f in fs]
 o=obj(name,sum(rows,[]),fs,m,cap,sub)
 if name in ('Sculpted wave','Quilt'):
  uv=o.data.uv_layers.new(name='UVMap')
  for p in o.data.polygons:
   seamface=wrap and n-1 in [v%n for v in p.vertices]
   for idx in p.loop_indices:
    i,j=divmod(o.data.loops[idx].vertex_index,n)
    uv.data[idx].uv=((n if seamface and j==0 else j)/(n if wrap else n-1),i/(l-1))
 return o
def seq(n):return [i/n for i in range(n+1)]
def angles(n):return [i*tau/n for i in range(n)]
def g(t):return exp(-t*t)
def clamp(t):return max(0,min(1,t))
def ease(t):t=clamp(t);return t*t*(3-2*t)
def sp(t,p):return copysign(abs(t)**p,t)
def spline(points,t):
 f=clamp(t)*(len(points)-1);i=min(int(f),len(points)-2);u=f-i
 a,c,d,e=[points[min(max(j,0),len(points)-1)] for j in [i-1,i,i+1,i+2]]
 return tuple(y+.5*u*((z-x)+u*((2*x-5*y+4*z-w)+u*(3*(y-z)+w-x))) for x,y,z,w in zip(a,c,d,e))
def sample(path,n):return [spline(path,t) for t in seq(n)]
def tube(name,pts,m,ratio=1,axis=(0,-1,0),n=10,res=0,groove=0):
 if res:pts=sample(pts,res)
 if name not in ['Thumb','Digit']:
  n=5 if name in ['Arch','Lash','Acetate','Placket','Expression'] else 4
  length={'Arch':13,'Lash':20,'Fold':14,'Expression':22,'Accent':11,'Placket':24,'Zip tape':24,'Collar piping':17,'Welt':18,'Rib':24,'Naris':7,'Pocket lip':8,'Pocket':8,'Lace':4,'Acetate':22,'Neck binding':24,'Rand':20}.get(name,9)
  if len(pts)>length+1:pts=[pts[round(i*(len(pts)-1)/length)] for i in range(length+1)]
 rows=[];path=[V(p[:3]) for p in pts];guide=V(axis)
 for i,(p,data) in enumerate(zip(path,pts)):
  a=(path[min(i+1,len(path)-1)]-path[max(0,i-1)]).normalized()
  u=a.cross(guide)
  if u.length<.0001:u=a.orthogonal()
  u.normalize();v=u.cross(a);guide=v
  r=max(.00008,data[3]);q=data[4] if len(data)>4 else r*ratio
  rows.append([p+(u*(r*cos(t))+v*(q*sin(t)))*(1+groove*(cos(t*6+.8*i/len(path))+.38*cos(t*11))) for t in angles(n)])
 return grid(name,rows,m)
def oval(name,c,size,m,tilt=0,n=20,pow=1):
 n=min(8,n)
 x,y,z=c;w,d,h=size
 rows=[]
 for t in seq(n//2):
  a=(t-.5)*3.11;l=cos(a)**pow;k=h*sp(sin(a),pow)
  rows.append([(x+w*l*sp(sin(u),pow)*cos(tilt)-k*sin(tilt),y-d*l*sp(cos(u),pow),z+w*l*sp(sin(u),pow)*sin(tilt)+k*cos(tilt)) for u in angles(n)])
 return grid(name,rows,m)
def form(name,path,m,p=.9,n=32,steps=24,deform=None):
 rows=[]
 for z,w,d,x,y in sample(path,steps):
  row=[]
  for a in angles(n):
   dx=w*sp(sin(a),p);dy=-d*sp(cos(a),p)
   row.append(deform(x,y,z,dx,dy,a) if deform else (x+dx,y+dy,z))
  rows.append(row)
 return grid(name,rows,m)
def paint(o,fn):
 d=o.data;col=d.color_attributes.new(name='Tint',type='FLOAT_COLOR',domain='POINT')
 for v in d.vertices:col.data[v.index].color=tuple(a*b for a,b in zip((*fn(*v.co),1),d.materials[0].diffuse_color))
 m=d.materials[0].copy();d.materials[0]=m
 nodes=m.node_tree.nodes;vc=nodes.new('ShaderNodeVertexColor');vc.layer_name='Tint'
 mul=nodes.new('ShaderNodeMixRGB');mul.blend_type='MULTIPLY';mul.inputs[0].default_value=1;mul.inputs[1].default_value=m.diffuse_color
 m.node_tree.links.new(vc.outputs[0],mul.inputs[2]);m.node_tree.links.new(vc.outputs[0],nodes.get('Principled BSDF').inputs['Base Color']);nodes.remove(mul)
# Transverse skull sections. Flattened facial plane, displaced brow, orbits and alae.
sections=[(1.605,.005,.009,-.092),(1.613,.041,.067,-.079),(1.632,.078,.114,-.056),(1.666,.119,.154,-.026),(1.709,.158,.181,-.004),(1.767,.199,.201,.006),(1.821,.22,.21,.01),(1.875,.222,.21,.014),(1.946,.223,.213,.015),(2.02,.216,.204,.016),(2.094,.181,.177,.019),(2.14,.122,.128,.018),(2.17,.052,.059,.02),(2.176,.004,.005,.02)]
def section(z):
 for i in range(len(sections)-1):
  a,*p=sections[i];c,*q=sections[i+1]
  if z<=c+.00001:
   l,*u=sections[max(0,i-1)];h,*v=sections[min(len(sections)-1,i+2)]
   t=(z-a)/(c-a)
   return [x+(y-x)*ease(t)+(c-a)*t*(1-t)*((1-t)*(y-e)/(c-l)-t*(f-x)/(h-a)) for x,y,e,f in zip(p,q,u,v)]
def relief(x,z):
 x=abs(x)
 def h(u,v,w,d):return g((x-u)/w)*g((z-v)/d)
 return (.009*h(.087,1.869,.071,.04)-.011*h(.095,1.925,.087,.026)
 -.024*h(.126,1.811,.063,.050)-.011*h(0,1.708,.094,.035)
 -.013*h(0,1.646,.063,.029)+.003*h(0,1.682,.045,.009)
 -.016*h(0,1.827,.021,.072)-.026*h(0,1.779,.028,.024)
 -.015*h(.025,1.773,.016,.014)+.005*h(.018,1.765,.009,.006)
 -.004*h(.009,1.742,.006,.014)+.004*h(.064,1.726,.015,.014))
def face(x,z):
 w,d,y=section(z);f=max(0,1-abs(x/w)**2.28)**(1/2.28)
 return y-d*f+relief(x,z)*ease(f*2)
def skull(a,z):
 w,d,y=section(z);x=w*sp(sin(a),2/2.28)
 return x,face(x,z) if cos(a)>0 else y-d*sp(cos(a),2/2.28),z
def az(i):
 t=i/40
 return copysign(1.38*abs(t)**1.37,t)
A=[az(i) for i in range(-40,41)]+[1.38+(tau-2.76)*i/22 for i in range(1,22)]
Z=[1.605+.571*t for t in seq(78)]+[1.687+.115*(i+.33)/33 for i in range(33)]
head=grid('Visage',[[skull(a,z) for a in A] for z in sorted(Z)],skin)
def flush(x,y,z):
 r=g((abs(x)-.122)/.058)*g((z-1.796)/.036)*ease(-y*10)+.67*g((z-1.78)/.022)*g(x/.045)*ease(-y*10)
 e=g((abs(x)-.09)/.062)*g((z-1.858)/.044)*ease(-y*10)
 return 1-.2*e,1-.36*r-.34*e,1-.26*r-.24*e
paint(head,flush)
def trace(name,pts,m,depth=.001,ratio=.85):
 tube(name,[(x,face(x,z)-depth,z,r) for x,z,r in pts],m,ratio)
for s in [-1,1]:
 # Rim turns back toward the skull. The recessed concha faces outwards.
 def aur(u,v,d):
  return (s*(.212+.44*u+.898*d+.009*v/.061-.012*ease((-v-.016)/.038)),.009+.898*u-.44*d+.10*v,1.809+v)
 rows=[]
 for t in seq(11):
  r=.001+.999*t;row=[]
  for a in angles(28):
   u=.039*r*cos(a)*(1+.22*sin(a))+.003*sin(a)*r
   v=.060*r*sin(a)
   d=.006+.009*sqrt(1-r*r)+.010*g((r-.806)/.155)-.012*g((r-.29)/.37)+.005*g((v+.042)/.014)
   row.append(aur(u,v,d))
  rows.append(row)
 ear=grid('Helix',rows,skin,True,False,flip=s==1)
 grid('Lobe',[rows[-1]]+[[tuple(a*(1-t*t)+b*t*t for a,b in zip(pt,aur(0,0,-.013))) for pt in rows[-1]] for t in seq(4)[1:]],skin,True,False,flip=s==1)
 tube('Antihelix',[(*aur(u,v,d),r) for u,v,d,r in [(-.006,-.025,.012,.001),(.009,-.017,.014,.004),(.015,.001,.014,.0045),(.013,.020,.014,.004),(.003,.031,.013,.001)]],rose,res=10,axis=(s,-.5,0))
 oval('Tragus',aur(-.015,-.007,.014),(.006,.007,.010),skin)
 trace('Naris',[(s*x,z,r) for x,z,r in sample([(.011,1.765,.0003),(.019,1.766,.002),(.026,1.768,.0016),(.031,1.766,.0002)],14)],shadow)
 # Separate eye layers, clipped to a common almond contour.
 def bound(u,sign):
  q=u/.061
  return (.039 if sign>0 else -.024)*sqrt(max(0,1-q*q))*(1-.28*q*q-.085*q)
 def eyepoint(u,v,offset=0):
  x=s*(.088+u);z=1.859+v+.158*u
  y=face(x,z)-.0035-.014*(1-(u/.061)**2)+.005*(v/.034)**2-offset
  return x,y,z
 def patch(name,w,h,dx,dz,bias,m,n,l):
  rows=[]
  for i in seq(n):
   u=dx-w*cos(.011+(pi-.022)*i)
   dv=h*sqrt(max(0,1-((u-dx)/w)**2))
   low=max(bound(u,-1),dz-dv);high=min(bound(u,1),dz+dv)
   rows.append([eyepoint(u,low+(high-low)*t,bias) for t in seq(l)])
  return grid(name,rows,m,False,False,flip=s==1)
 patch('White',.061,.08,0,0,0,white,20,6)
 patch('Iris',.030,.032,-.004,.005,.0013,iris,22,6)
 patch('Pupil',.017,.018,-.004,.006,.0025,ink,16,4)
 patch('Catchlight',.0062,.0064,-.004-s*.010,.016,.0034,pearl,9,2)
 patch('Spark',.0021,.0022,-.004+s*.010,-.004,.0033,pearl,6,1)
 for sign in [1,-1]:
  lid=[];edge=[];crease=[]
  for t in seq(22):
   a=pi*t;u=.061*cos(a);v=bound(u,sign)
   x,y,z=eyepoint(u,v)
   f=sin(a)**.6
   edge.append((x,y-.001,z,.0003+(.0054 if sign>0 else .00085)*f*(1+.58*cos(a))))
   row=[]
   for k in seq(5):
    X=x+s*.011*cos(a)*k;Z=z+sign*(.019 if sign>0 else .016)*k*f
    Y=face(X,Z)+(y-face(x,z))*(1-k)-(.003 if sign>0 else -.001)*sin(pi*k)*f+.0002*k
    row.append((X,Y,Z))
    if k==.8:crease.append((X,Y,Z,.00018+.00072*f))
   lid.append(row)
  grid('Eyelid',lid,skin,False,False,flip=sign*s<0)
  if sign>0:
   for j in range(5):
    x,y,z,r=edge[j];edge[j]=(x+s*.016*(1-j/4)**2,y+.006*(1-j/4)**2,z+.013*(1-j/4)**2,r)
  tube('Lash',edge,brow if sign>0 else rose,.8)

 browpath=sample([(.035,1.930,.001),(.048,1.934,.006),(.085,1.948,.0075),(.116,1.954,.0058),(.144,1.945,.0031),(.163,1.933,.0002)],32)
 trace('Arch',[(s*x,z+s*.003,r) for x,z,r in browpath],brow,.004,.55)
# lip surfaces roll into the muzzle
def smile(x):return 1.710+.015*(x/.063)**2+.003*sin(x*24)
for s in [-1,1]:
 rows=[]
 for t in seq(26):
  x=.063*(2*t-1);f=sin(pi*t)**.8;row=[]
  for k in seq(4):
   z=smile(x)+s*k*f*(.020 if s<0 else .014+.007*g((abs(x)-.017)/.012))
   row.append((x,face(x,z)-f*(.005*(1-k)+.005*sin(k*pi))+.0006*k,z))
  rows.append(row)
 grid('Lip',rows,lip if s>0 else rose,False,False,flip=s==1)
tube('Expression',[(x,face(x,smile(x))-.0057*sin(t*pi)**.8-.0005,smile(x),.0004+.0019*sin(t*pi)**.46) for t in seq(64) for x in [.064*(2*t-1)]],mouth)

def studio():
 for loc,p,size,col in [((-2.2,-3.1,3.8),245,2.7,(1,.87,.76)),((2.3,-1.7,2.25),92,2.4,(.79,.88,1)),((1.1,1.9,3.5),345,2,(1,.9,.79))]:
  b.ops.object.light_add(type='AREA',location=loc);l=b.context.object
  l.data.energy=p;l.data.shape='DISK';l.data.size=size;l.data.color=col
  l.rotation_euler=(V((0,0,1.55))-l.location).to_track_quat('-Z','Y').to_euler()
 b.ops.object.camera_add();S.camera=b.context.object
 b.ops.mesh.primitive_plane_add(size=70,location=(0,0,-.002))
 floor=mat('Stone','ACBACE');b.context.object.data.materials.append(floor)
 tree=floor.node_tree;nodes=tree.nodes
 geo=nodes.new('ShaderNodeNewGeometry');length=nodes.new('ShaderNodeVectorMath');length.operation='LENGTH'
 fade=nodes.new('ShaderNodeMapRange');fade.inputs[1].default_value=.5;fade.inputs[2].default_value=3.0
 fade.interpolation_type='SMOOTHERSTEP'
 fill=nodes.new('ShaderNodeEmission');fill.inputs[0].default_value=(.40,.49,.61,1)
 mix=nodes.new('ShaderNodeMixShader')
 for src,dst in [(geo.outputs[0],length.inputs[0]),(length.outputs['Value'],fade.inputs[0]),(fade.outputs[0],mix.inputs[0]),(nodes.get('Principled BSDF').outputs[0],mix.inputs[1]),(fill.outputs[0],mix.inputs[2]),(mix.outputs[0],nodes.get('Material Output').inputs[0])]:tree.links.new(src,dst)
def camera(a,z,size,w,h):
 c=S.camera;c.data.type='ORTHO';c.data.ortho_scale=size
 c.location=(5*sin(radians(a)),-5*cos(radians(a)),z+.20)
 c.rotation_euler=(V((0,0,z))-c.location).to_track_quat('-Z','Y').to_euler()
 S.render.resolution_x=w;S.render.resolution_y=h
def render(name,a,z,size,w,h):
 camera(a,z,size,w,h);S.render.filepath=str(out/(name+'.png'));b.ops.render.render(write_still=True)
studio()
if 'face' in sys.argv:
 render('test',22,1.86,.64,570,570);render('side',80,1.86,.65,460,460);sys.exit()


slot='hair'
random.seed(31)
def scalp(a,t):
 end=1.86-.65*cos(a)-.20*cos(a)**2+.083*sin(5*a)
 b=.014+(end-.014)*t
 r=1+.016*sin(14*a-4*b)+.009*cos(27*a-5*b)
 return .244*r*sin(b)*sin(a),.024-.246*r*sin(b)*cos(a),1.959+.274*cos(b)
rows=[[scalp(a,t) for a in angles(28)] for t in seq(11)]
rows.append([(x*.8,y*.8,z+.013) for x,y,z in rows[-1]])
grid('Hairline',rows,hair)
# Continuous swept cross sections. Unequal channels twist along each lock.
def wave(path,axis,m=hair,fine=True):
 rng=random.Random(round(sum(p[0]+p[1]+p[2] for p in path)*1e5))
 length=16 if path[0][1]<-.09 else 13 if axis==(0,0,1) else 14
 pts=sample(path,length);vs=[V(p[:3]) for p in pts]
 guide=V(axis);frames=[]
 phase=rng.uniform(-pi,pi);drift=rng.uniform(-.48,.48)
 for i,(p,data) in enumerate(zip(vs,pts)):
  a=(vs[min(i+1,length)]-vs[max(i-1,0)]).normalized()
  u=a.cross(guide).normalized();v=u.cross(a);guide=v
  frames.append((p,u,v,max(.0002,data[3]),max(.0002,data[4])))
 def surf(i,angle,extra=0):
  t=i/length;p,u,v,w,d=frames[i]
  angle+=drift*t+.15*sin(t*pi*1.6+phase)
  # A broad envelope split into convex lobes with narrow valleys
  k=angle-drift*t-.15*sin(t*pi*1.6+phase)
  l=7*k+phase+.53*sin(3*k+phase)+.25*sin(2*k+4*t)
  r=1+(.014*cos(l))*(.6+.4*sin(pi*t))
  return p+u*((w*r+extra)*cos(angle))+v*((d*r+extra)*sin(angle))
 # Spend most of the resolution on the exposed portion.
 angles2=angles(10 if length>8 else 9)
 grid('Sculpted wave',[[surf(i,a) for a in angles2] for i in range(length+1)],m)
for s in [-1,1]:
 for i in range(8):
  path=[];a=1.37+i*.24+.026*sin(i*2.7+s)
  for j,(r,z,w,d,bias) in enumerate([(.095,2.16,.017,.024,-.44),(.205,2.131,.077,.050,-.24),(.249,2.006,.068,.046,-.06),(.266,1.835,.062,.047,.07),(.255,1.65,.066,.044,.02),(.275,1.49,.064,.036,.10),(.243,1.34,.056,.031,-.04),(.222,1.23,.002,.003,.08)]):
   f=ease((a-1.42)/.92)
   if j>=3:
    z+=.018*sin(3*i+s)*((j-2)/3)
    r+=.012*cos(i*2+j+s)
   q=ease((1.84-z)/.38)
   x=r*sin(a+bias)*(1-.19*q)+.028*q*sin(j*2.2+i*.9+s)
   y=.018-r*cos(a+bias)+q*(.196*(1-f)+.026)+.016*q*cos(2*i+j+s)
   if j==7:z+=.16*(1-f)+.054*sin(i*2+s)
   path.append((s*x,y,z+.009*sin(2*i+s),w,d))
  wave(path,(s*sin(a),-cos(a),.1),strand if (i+s)%4==0 else hair,i%2==0)
 # crown
 if s==1:
  wave([(-.058,.067,2.186,.02,.018),(-.048,.144,2.183,.056,.046),(-.011,.227,2.103,.069,.043),(.022,.267,2.012,.063,.036),(.051,.272,1.855,.055,.034),(.042,.270,1.49,.061,.041),(-.012,.258,1.237,.001,.001)],(0,1,.4),hair)
 for i in range(3):
  y=.093-i*.087
  wave([(s*.012,y,2.146,.018,.02),(s*.067,y-.035,2.220+.008*i,.064,.047),(s*.147,y-.027,2.187,.082,.05),(s*.224,y+.023,2.115,.064,.047),(s*.258,y+.035,2.031,.008,.009)],(0,0,1),hair)
 # Temple locks turn forward and rest on the jacket
 wave([(s*.137,-.143,2.093,.031,.026),(s*.204,-.156,2.028,.051,.035),(s*.234,-.125,1.913,.049,.037),(s*.224,-.132,1.790,.045,.033),(s*.259,-.149,1.677,.036,.028),(s*.210,-.149,1.552,.037,.023),(s*.204,-.146,1.464,.030,.021),(s*.144,-.166,1.353+.037*s,.001,.001)],(s,-.5,0))
 def fringe(pts,m):
  wave([(s*x-.061*(1-i/(len(pts)-1))**2,y,z+(.022*s)*sin(pi*i/(len(pts)-1)),w,d) for i,(x,y,z,w,d) in enumerate(pts)],(0,-1,.3),m)
 fringe([(.003,-.095,2.136,.022,.021),(.067,-.168,2.180,.058,.050),(.159,-.164,2.156,.073,.062),(.233,-.141,2.076,.059,.055),(.263,-.091,1.974,.045,.025),(.270,-.041,1.844,.003,.004)],hair)
 fringe([(.001,-.153,2.063,.028,.026),(.050,-.206,2.115,.058,.055),(.136,-.218,2.064,.062,.047),(.204,-.172,1.984,.048,.045),(.228,-.151,1.916,.034,.027),(.203,-.166,1.810,.027,.016),(.230,-.174,1.683,.002,.001)],strand)
 fringe([(.016,-.163,2.139,.021,.022),(.050,-.220,2.103,.042,.042),(.104,-.245,2.038,.041,.028),(.162,-.209,1.990,.031,.025),(.200,-.184,1.948,.020,.019),(.192,-.166,1.863,.010,.009),(.201,-.166,1.800,.001,.001)],hair)
 if s<0:fringe([(.005,-.199,2.111,.012,.014),(.027,-.241,2.067,.023,.020),(.056,-.246,2.024,.021,.018),(.104,-.221,1.992,.014,.011),(.146,-.194,1.970,.010,.008),(.177,-.177,1.925,.001,.001)],strand)
 def curl(data,m):
  tube('Accent',sample([(s*x,y,z+(.007*s),w) for x,y,z,w in data],36),m,.76,n=12,groove=.025)
 curl([(-.061*s,-.165,2.094,.001),(.031,-.251,2.114,.006),(.102,-.269,2.070,.006),(.171,-.245,2.018,.006),(.209,-.195,1.978,.004),(.236,-.157,1.917,.0002)],strand)
 curl([(.071,-.201,2.153,.002),(.147,-.211,2.161,.007),(.224,-.187,2.101,.007),(.271,-.122,1.999,.004),(.265,-.081,1.917,.0002)],hair)
 curl([(.200,-.175,1.992,.003),(.224,-.165,1.921,.009),(.208,-.151,1.843,.008),(.206,-.139,1.790,.005),(.252,-.177,1.704,.006),(.196,-.170,1.551,.004),(.197,-.159,1.462,.0002)],strand)
 # loose, asymmetric split ends
 for j in range(0):
  a=1.49+j*.289;f=ease((a-1.42)/.92)
  path=[]
  for r,z,bias,w in [(.22,2.081,-.31,.003),(.279,1.996,-.095,.002),(.283,1.938,.039,.006),(.267,1.894,.12,.014),(.241,1.864,.104,.008),(.219,1.856,.027,.0003)]:
   t=len(path)/5
   r-=.024*f*t**2
   if j==0:z+=.027*t
   z-=t*f*(.083+.025*sin(j*4+s))
   path.append((s*r*sin(a+bias),.018-r*cos(a+bias),z+.009*sin(j+s),w))
  tube('Nape curl',sample(path,24),strand if j%3==0 else hair,.67,axis=(s*sin(a),-cos(a),0),n=14,groove=.04)
 for j in range(0):
  y=-.13+.116*j
  tube('Crown wisp',sample([(s*.012,y,2.19,.001),(s* .047,y-.03,2.262,.004),(s*.111,y-.017,2.277+.004*s,.003),(s*.159,y+.004,2.252,.003),(s*.194,y+.021,2.19,.0002)],26),strand,.67,axis=(0,0,1))
# Leave clean clearance around the helix, including the fine accent strands.
for lock in parts:
 if lock['slot']!='hair':continue
 for point in lock.data.vertices:
  x,y,z=point.co
  point.co.z+=.0*ease((abs(x)-.168)/.043)*ease((.099-abs(y))/.057)*ease((1.976-z)/.108)
 lock.data.update()
# oval rectangular acetate frames with saddle bridge
slot='shades'
for s in [-1,1]:
 def lenspoint(a,r):
  u=.091*sp(cos(a),.63);v=.054*sp(sin(a),.72)
  x=.108+r*(u+.10*v);z=1.852+r*(v+.047*u)
  return s*x,-.252+.88*x*x+.006*r*r,z
 grid('Lens',[[lenspoint(a,.002+.998*t) for a in angles(22)] for t in seq(2)],lens,True,False,flip=s==1)
 tube('Acetate',[(*lenspoint(t*tau,1),.0075+.002*sin(t*tau)) for t in seq(22)],black,n=12)
 tube('Temple',[(s*x,y,z,r) for x,y,z,r in [(.191,-.213,1.883,.011),(.215,-.194,1.887,.009),(.228,-.127,1.888,.006),(.236,-.02,1.881,.005),(.228,.03,1.849,.005)]],black,axis=(1,0,0),res=22)
 oval('Pin',(s*.202,-.218,1.885),(.004,.003,.003),gold,n=12)
tube('Bridge',[(-.022,-.249,1.871,.006),(0,-.254,1.875,.006),(.022,-.249,1.871,.006)],black,res=14)
def glasses(on):
 for o in parts:
  if o['slot']=='shades':o.hide_render=not on
slot='skin'
form('Neck',[(1.413,.138,.102,0,.013),(1.506,.112,.098,0,.012),(1.569,.077,.081,0,.017),(1.677,.079,.087,0,.024),(1.711,.096,.088,0,.023)],skin)
if 'hair' in sys.argv:
 render('look',-22,2.024,.762,660,540);glasses(False);render('plain',8,1.928,.82,560,560);render('rear',162,2.01,.78,600,520);sys.exit()


slot='tee'
def clothfold(x,y,z,dx,dy,a):
 f=1+.016*sin(11*a+z*3)+.024*sin(29*z+4*cos(a))*g((z-.96)/.14)
 return (x+dx*f,y+dy*f,z-.005*cos(3*a)*g((z-.87)/.06))
form('Cotton',[(.833,.25,.159,0,.002),(.858,.249,.16,0,.002),(.904,.229,.152,0,0),(.949,.226,.138,0,0),(1.08,.199,.135,0,0),(1.29,.214,.15,0,0),(1.42,.235,.139,0,0),(1.477,.199,.117,0,0),(1.516,.109,.097,0,0)],tee,.89,64,42,clothfold)
def rim(name,xyz,r,m,n=100):
 tube(name,[(*xyz(t*tau),r) for t in seq(n)],m,axis=(0,0,1),n=8)
rim('Neck binding',lambda a:(.124*sin(a),-.121*cos(a),1.504-.032*cos(a)),.015,rib)
rim('Cover stitch',lambda a:(.135*sin(a),-.146*cos(a),1.497-.032*cos(a)),.0013,tee)
# Pendulum chain
def chain(t):return (.111*t,-.159+.051*t*t,1.37+.117*abs(t)**1.55)
tube('Chain',[(*chain(2*t-1),.002) for t in seq(84)],silver)
for i in range(-14,15):
 oval('Link',chain(i/15),(.0027,.0025,.0029),silver,n=8)
oval('Pendant',(0,-.163,1.356),(.015,.003,.018),gold,n=24,pow=.68)
oval('Stamp',(0,-.166,1.356),(.006,.001,.008),tee,n=12,pow=.6)
# Quilted vest, one continuous shell. A recessed channel compresses each baffle.
slot='vest'
def panel(q,t,off=0):
 z=.881+.64*t
 gap=.045+.028*g((t-.05)/.21)+.063*ease((t-.68)/.31)
 a=copysign(gap/.246+(pi-gap/.246)*abs(q),q)
 f=sin(pi*abs(q))
 z+=.018*cos(a*2+.4)*sin(pi*t)+.019*cos(a)*ease((t-.7)/.3)-.047*g((abs(a)-1.5)/.65)*ease((t-.74)/.26)
 pinch=sum(g((t-i/4)/.013) for i in range(5))
 loft=(.019*abs(sin(t*pi*4))**.71-.006*pinch)*(.33+.67*ease(abs(q)/.072))
 w=.254-.019*g((t-.44)/.28)+.006*g((t-.86)/.13)
 d=.17-.009*g((t-.33)/.22)-.047*ease((t-.78)/.22)
 # scye and shoulder roll
 w-=.065*g((abs(a)-1.55)/.54)*g((t-.792)/.157)
 w-=.06*ease((t-.911)/.089)
 puff=loft+.0028*sin(31*a+t*7)*(.36+.64*pinch)+.002*cos(22*a-20*t)+off
 puff-=.008*g((abs(q)-.006)/.007)
 x=(w+puff)*sp(sin(a),.89)
 y=-(d+puff)*sp(cos(a),.89)
 return (x,y,z)
qs=[-1+i/20 for i in range(20)]+[-.004,-.00001]
qs=qs+[-q for q in reversed(qs)]
for s in [-1,1]:
 strip=[q for q in qs if q*s>0]
 o=grid('Quilt',[[panel(q,t) for q in strip] for t in seq(24)],ivory,False,False)
 for j in (0,4):
  tube('Welt',[(*panel(q,j/4,.001),.0035) for q in strip],trim,n=4,axis=(0,0,1))
 def placket(t,dx=0,dz=0):
  x,y,z=panel(s*.00001,t)
  return (x+s*dx,y-.005,z+dz)
 tube('Placket',[(*placket(t),.010) for t in seq(128)],trim,.65)
 tube('Zip tape',[(*placket(t,-.008),.006) for t in seq(128)],tee,.65)
 def pocket(t,offset):
  return panel(s*(.144+.106*t+offset),.081+.264*t,.010)
 for k in [-.008,.008]:
  tube('Pocket lip',[(*pocket(t,k),.007) for t in seq(48)],ivory)
 tube('Pocket',[(*pocket(t,0),.0035) for t in seq(48)],seam)
 x,y,z=pocket(.98,0)
 oval('Pocket slide',(x,y-.002,z),(.009,.007,.012),silver,n=14,pow=.68)
 tube('Pull tab',[(x,y-.005,z,.005),(x,y-.014,z-.016,.008),(x,y-.014,z-.038,.007)],orange,.44)
 if s==1:
  x,y,z=placket(.085,-.009)
  oval('Slider',(x,y-.007,z),(.012,.008,.015),silver,n=16,pow=.6)
  tube('Zip pull',[(x,y-.014,z,.006),(x+.002,y-.021,z-.019,.009),(x+.009,y-.024,z-.048,.007)],orange,.38)
def collar(a,t):
 r=.15+.024*sin(t*pi)+.014*t
 return ((r+.023)*sin(a),-.93*r*cos(a)+.002,1.462+.144*t-.068*max(0,cos(a))**2-.009*cos(3*a)*t)
for s in [-1,1]:
 def neck(a,t):return collar(s*((.51+.39*t)+(pi-.51-.39*t)*a),t)
 o=grid('Stand collar',[[neck(a,t) for a in seq(14)] for t in seq(4)],ivory,False,False,flip=s<0)
 mod=o.modifiers.new('Batting','SOLIDIFY');mod.thickness=.022;mod.offset=-1
 b.context.view_layer.objects.active=o;b.ops.object.modifier_apply(modifier=mod.name)
 tube('Collar piping',[(*neck(a,1),.004) for a in seq(64)],trim,axis=(0,0,1))
 tube('Grosgrain',[(*neck(0,t),.007) for t in seq(32)],ivory)
 x,y,z=neck(.04,.79)
 oval('Snap',(x,y-.004,z),(.009,.007,.009),silver)
# woven chest insignia
def badge(u,v):
 x,y,z=panel(.10+.068*u,.616+.069*v,.003)
 return (x,y,z)
grid('Patch',[[badge(u,v) for u in seq(4)] for v in seq(3)],tee,False,False)
for j in range(3):
 tube('Rise',[(*badge(.25+.21*j,v),.0035) for v in [.22,.39+.15*j]],orange if j==2 else ivory)
# Arms and turned sleeve hems
for s in [-1,1]:
 slot='skin'
 def arm(z,w,d,x,y):return (z,w,d,x*s,y)
 form('Arm',[arm(*p) for p in [(.802,.042,.043,.322,-.057),(.86,.042,.047,.317,-.05),(.977,.054,.06,.312,-.024),(1.091,.066,.065,.302,.001),(1.135,.059,.059,.296,.009),(1.236,.071,.074,.279,0),(1.33,.073,.076,.25,0)]],skin,1,32,34)
 slot='tee'
 def sleeve(x,y,z,dx,dy,a):
  f=1+.032*sin(6*a+z*4)+.036*sin(z*56+sin(a)*2)*g((z-1.27)/.068)
  return (x+dx*f,y+dy*f,z+s*dx*.19)
 form('Sleeve',[arm(*p) for p in [(1.19,.079,.084,.289,0),(1.208,.085,.089,.286,0),(1.268,.091,.092,.271,0),(1.31,.089,.099,.265,0),(1.414,.09,.11,.235,0),(1.472,.068,.071,.212,0),(1.489,.021,.022,.209,0)]],tee,.95,40,36,sleeve)
 rim('Sleeve hem',lambda a:sleeve(s*.288,0,1.197,.081*sin(a),-.086*cos(a),a),.004,rib)
if 'vest' in sys.argv:
 render('coat',18,1.248,.96,570,570);render('coat2',111,1.25,1.05,480,480);sys.exit()


def weld(items,name,scale,relax,ratio):
 b.ops.object.select_all(action='DESELECT')
 for o in items:o.select_set(True);parts.remove(o)
 o=items[0];b.context.view_layer.objects.active=o;b.ops.object.join()
 o.name=name;o.data.remesh_voxel_size=scale;b.ops.object.voxel_remesh()
 for p in o.data.polygons:p.use_smooth=True
 for kind in ['SMOOTH','DECIMATE']:
  md=o.modifiers.new(kind,kind)
  if kind=='SMOOTH':md.factor=.79;md.iterations=relax
  else:md.ratio=ratio
  b.ops.object.modifier_apply(modifier=md.name)
 parts.append(o)
 return o
slot='skin'
for s in [-1,1]:
 items=[o for o in parts if o.name.startswith('Arm') and o.data.vertices[0].co.x*s>0]
 start=len(parts)
 form('Palm',[(.72,.026,.046,.319*s,-.067),(.741,.036,.055,.322*s,-.065),(.772,.037,.056,.324*s,-.062),(.812,.04,.045,.321*s,-.056),(.851,.039,.043,.319*s,-.051)],skin,.84)
 for i in range(4):
  y=-.105+.027*i;z=.731+[.003,0,.002,.01][i];l=[.073,.081,.074,.057][i]
  tube('Digit',[(s*x,y+(i-1.6)*f*.003,z-l*f,r) for x,f,r in [(.33,-.24,.017),(.335,.11,.015),(.332,.43,.014),(.324,.74,.013),(.315,.94,.011),(.312,1,.005)]],skin,axis=(1,0,0),n=14,res=20)
  oval('Nail',(s*.327,y+(i-1.6)*.0026,z-l*.803),(.003,.008,.01),mat('Nail','E29B7A') if s==-1 and i==0 else b.data.materials['Nail'],-s*.44,n=12,pow=.8)
 tube('Thumb',[(s*x,y,z,r) for x,y,z,r in [(.313,-.078,.79,.023),(.302,-.099,.768,.024),(.293,-.119,.747,.019),(.287,-.128,.72,.014),(.287,-.128,.711,.005)]],skin,axis=(1,0,0),res=24)
 weld(items+[o for o in parts[start:] if not o.name.startswith('Nail')],'HandArm',.0029,5,.24)
slot='jeans'
legs=[form('Seat',[(.703,.133,.085,0,.008),(.741,.2,.13,0,.01),(.83,.224,.141,0,.01),(.904,.198,.126,0,0)],denim,.86)]
def jeans(s,t,a):
 z,w,d,x,y=spline([(.128,.118,.123,.157,-.005),(.173,.129,.129,.157,-.003),(.228,.125,.112,.152,0),(.332,.118,.111,.148,0),(.457,.116,.116,.135,-.012),(.537,.12,.114,.13,-.014),(.665,.127,.129,.122,0),(.785,.123,.132,.111,.004),(.877,.109,.117,.103,.005)],t)
 u=cos(a);v=sin(a)
 fold=(.008*sin(78*z+2*u+1.6*v+s)*g((z-.192)/.081)+.007*sin(64*z-3*v+s*.7)*g((z-.449)/.06)+.005*sin(46*z+5*v)*g((z-.695)/.063)+.003*cos(a*7-z*6))
 return (s*(x+(w+fold)*sp(v,.88)),y-(d+fold)*sp(u,.88),z+.028*(u+.35*sin(3*a))*g((z-.122)/.078))
for s in [-1,1]:
 legs.append(grid('Wide leg',[[jeans(s,t,a) for a in angles(56)] for t in seq(84)],denim))
pants=weld(legs,'Twill',.006,5,.28)
paint(pants,lambda x,y,z:tuple(.71+.29*g((abs(x)-.137)/.091)*ease(-y*10)+.075*sin(65*z+24*x)*g((z-.197)/.1) for _ in range(3)))
slot='kicks'
for s in [-1,1]:
 def foot(x,y,z):
  return (s*(.156+x*.991-y*.134),y*.991+x*.134,z)
 def shoept(a,z,w,d,y):
  x=sp(sin(a),.77);v=sp(cos(a),.77)
  return foot(x*w*(1+.062*v-.067*g((v+.22)/.32)),y-d*v,z+.015*max(0,v)**6)
 def last(name,path,m):
  grid(name,[[shoept(a,*data) for a in angles(18)] for data in path],m)
 last('Outsole',[(.001,.095,.154,-.053),(.006,.108,.174,-.053),(.021,.11,.18,-.053),(.036,.109,.18,-.053)],rubber)
 last('Midsole',[(.018,.108,.177,-.053),(.025,.114,.181,-.053),(.049,.115,.182,-.053),(.064,.112,.177,-.053),(.069,.107,.173,-.053)],stitch)
 last('Upper',[(.056,.107,.174,-.053),(.073,.109,.174,-.053),(.101,.104,.164,-.05),(.121,.095,.137,-.033),(.151,.087,.104,-.005),(.183,.082,.084,.002)],ivory)
 rim('Rand',lambda a:shoept(a,.043,.115,.182,-.053),.0018,trim)
 grid('Toe cap',[[shoept(a,.066+.036*t,.112-.005*t,.178-.010*t,-.054+.001*t) for a in [1.13*(2*u-1) for u in seq(36)]] for t in seq(8)],suede,False,False,flip=s<0)
 tube('Toe stitch',[(*shoept(1.11*(2*u-1),.096,.109,.171,-.054),.0013) for u in seq(42)],stitch)
 for j in range(4):
  y=-.185+j*.020;z=.131+j*.010
  for k in [-1,1]:
   oval('Eyelet',foot(k*.058,y+.014,z-.013),(.009,.009,.006),silver,n=12)
  tube('Lace',[(*foot(x*.061,y+.015*x*x,z-.014*x*x+.002*sin(x*pi+j)),.007) for x in [t*2-1 for t in seq(18)]],suede,.66,axis=(0,0,1))
 for k in [-1,1]:
  tube('Quarter stripe',[(*foot(k*x,y,z),r) for x,y,z,r in [(.106,-.129,.076,.005),(.11,-.101,.086,.009),(.106,-.052,.105,.011),(.104,.018,.112,.005)]],orange,.38,axis=(1,0,0),res=18)
if 'body' in sys.argv:
 for a in [0,90,168,-29]:render('m'+str(a),a,1.14,2.52,456,850)
 render('detail',37,.49,1.12,630,630);sys.exit()



import numpy as np
from mathutils.bvhtree import BVHTree
from collections import Counter
def base(o):return o.name.split('.')[0]
def tris(o):return sum(len(p.vertices)-2 for p in o.data.polygons)
for o in parts[:]:
 name=base(o)
 if name in ('Link','Welt','Rand','Toe stitch','Cover stitch','Eyelet','Grosgrain','Pin','Pocket lip','Sleeve hem','Collar piping','Nail','Fold'):
  parts.remove(o);b.data.objects.remove(o,do_unlink=True);continue
 limit={'Quilt':976,'Sculpted wave':110 if len(o.data.vertices)==150 or len(o.data.vertices)<120 else 330,'Placket':100,'Zip tape':84,'Lash':115,'Accent':56,'Quarter stripe':40,'Lace':22,'Pocket slide':22,'Snap':22,'Slider':22,'Visage':3260,'HandArm':680,'Twill':1120,'Sleeve':350,'Cotton':370,'Neck':240,'Helix':255,'Lobe':120,'Nail':16,'Stand collar':250,'Tragus':32,'Toe cap':74,'Lens':66,'Eyelet':12}.get(name)
 if not limit and tris(o)>500:limit=270
 if limit and tris(o)>limit:
  b.context.view_layer.objects.active=o
  md=o.modifiers.new('Reduce','DECIMATE');md.ratio=limit/tris(o)
  b.ops.object.modifier_apply(modifier=md.name)
 for p in o.data.polygons:p.use_smooth=True
 o.data.update()
count=Counter()
for o in parts[:]:count[base(o)]+=tris(o)
print('BUDGET',sum(count.values()),count,flush=True)


# Analytic brush layers in sRGB. Store packed image maps, independent of lighting.
def canvas(n):
 global U,T,C
 T,U=np.mgrid[0:n,0:n].astype('f')/(n-1)
 C=np.zeros((n,n,3),'f')
def brush(hexcode,w=1):
 a=np.clip(np.asarray(w),0,1)[...,None]
 C[:]+=a*(np.array(list(bytes.fromhex(hexcode)))-C)
def G(x):return np.exp(-x*x)
def tex(name,r):
 m=mat(name,'FFFFFF',r)
 N=len(C);img=b.data.images.new(name,N,N,alpha=False)
 pixels=np.ones((N,N,4),'f');pixels[:,:,:3]=np.clip(C/255,0,1)
 img.pixels.foreach_set(pixels.ravel());img.update();img.pack()
 tree=m.node_tree;nd=tree.nodes.new('ShaderNodeTexImage');nd.image=img;nd.location=(-510,270)
 tree.links.new(nd.outputs[0],tree.nodes['Principled BSDF'].inputs[0])
 return m
canvas(1024)
X=(U-.5)*.48;Z=1.59+.60*T;D=np.abs(X)
def dab(x,z,w,h):return G((D-x)/w)*G((Z-z)/h)
brush('DE916A');brush('FFBF90',.70*dab(0,1.825,.164,.206))
brush('A94D43',.34*G((Z-2.024)/.083)+.22*dab(.195,1.84,.041,.14))
brush('EC6264',.63*dab(.128,1.800,.057,.032)+.42*dab(0,1.777,.044,.022))
brush('933B32',.70*dab(.09,1.88,.066,.042)+.36*dab(.085,1.838,.069,.023)+.33*dab(.02,1.765,.035,.01)+.32*dab(.064,1.726,.011,.008)+.36*dab(0,1.689,.04,.008))
brush('9C4336',.55*dab(.021,1.767,.011,.003)+.21*dab(.065,1.726,.007,.006))
brush('FFE2B5',.52*dab(0,1.784,.016,.009)+.26*dab(0,1.827,.013,.047)+.36*dab(.111,1.811,.046,.012)+.34*dab(0,1.658,.044,.019))
for s in [-1,1]:
 rng=random.Random(33+s)
 for j in range(19):
  x=rng.uniform(.04,.152);z=rng.uniform(1.786,1.806);r=rng.uniform(.0005,.0021)
  brush('8D3A29',rng.uniform(.24,.60)*G((X-s*x)/r)*G((Z-z)/r))
u=(D-.088)/.061
arc=np.sqrt(np.clip(1-u*u,0,1))
creaseZ=1.859+.158*(D-.088)+.039*arc*(1-.28*u*u-.085*u)+.013*arc**.6
brush('83392F',.54*G((Z-creaseZ)/.0019)*arc)
brush('FFCD99',.44*G((Z-creaseZ+.004)/.0035)*arc)
complexion=tex('01 Peach',.68)
canvas(512)
x=(U-.5)*.062/.029;y=(T-.5)*.066/.031
r=np.hypot(x,y);a=np.arctan2(y,x)
spokes=.055*np.sin(29*a+5*r)+.045*np.sin(46*a-4*r)+.055*np.sin(79*a+8*r)+.025*np.sin(123*a+7*r)
value=.53-.29*y+spokes*G((r-.72)/.25)+.17*G((r-.63)/.13)+.10*G((r-.84)/.044)
value*=1-.76*np.clip((r-.83)/.14,0,1)
value*=1-.39*G((r-.54)/.053)
value+=.12*G((r-.76)/.036)*G((a+1.6)/.88)
C[:]=255*value[...,None]
irisMat=tex('09 Iris',.16)
nt=irisMat.node_tree;dst=nt.nodes['Principled BSDF'].inputs[0]
tint=nt.nodes.new('ShaderNodeMixRGB');tint.blend_type='MULTIPLY';tint.inputs[0].default_value=1
tint.name='Iris color';tint.label='Iris color';tint.location=(-270,260)
tint.inputs[2].default_value=rgb('B26B36')
nt.links.new(dst.links[0].from_socket,tint.inputs[1]);nt.links.new(tint.outputs[0],dst)
eyeMat=mat('02 Porcelain','FFFFFF',.19)
pupilMat=mat('10 Pupil','FFFFFF',.12)
for optical in (irisMat,eyeMat,pupilMat):
 optical.node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value=.15
canvas(1024)
a=tau*U+.087*np.sin(5*T+tau*U)+.035*np.sin(10*T+3*tau*U)
bands=7*a+.62*np.sin(3*a+T*4)
shine=G((T-.38-.057*np.sin(3*a)-.022*np.cos(bands))/.095)
brush('281925');brush('633331',(.54+.23*np.cos(bands)+.16*np.cos(3*a))*np.sin(T*pi))
brush('140F1B',.50*G(np.cos(bands*.5)*5)+.28*G(np.cos(8*a+T)*7))
brush('AB6B52',(.33+.20*np.cos(bands)+.09*np.cos(18*a))*shine+.17*G(np.sin(11*a)*9)*np.sin(pi*T))
brush('FFB779',.21*G(np.sin(bands*.5+.7)*6)*shine)
brush('906384',.18*G((T-.74-.058*np.cos(a*4))/.11))
locks=tex('03 Cinnamon',.46)
canvas(1024)
p=T*4%1;edge=np.minimum(p,1-p)
brush('138B99');brush('60D6C6',.55*G((p-.67)/.34)+.18*U)
brush('103353',.51*G(edge/.115)+.42*G(U/.033)+.28*G((U-1)/.044))
brush('092F43',.40*G(edge/.009))
brush('BAFFF0',.41*G((edge-.037)/.007)*(np.sin(U*850)>0))
C[:]+=((np.sin(U*1050+T*720)+np.cos(U*1690-T*630))*2)[:,:,None]
jacket=tex('04 Lagoon',.83)
plain=mat('05 Skin and details','FFFFFF',.69)
textile=mat('06 Cotton','FFFFFF',.86)
satin=mat('07 Coral','FFFFFF',.5)
glass=mat('08 Acetate','FFFFFF',.2,.17)
# Tailor corresponding clothing surfaces before baking visibility.
for part in parts:
 slot=part['slot'];name=base(part)
 for point in part.data.vertices:
  x,y,z=point.co;side=copysign(1,x)
  if name=='Neck':
   x*=.85;y*=.87
  elif name in ('HandArm','Sleeve'):
   center=.322-.023*ease((z-.81)/.32)-.072*ease((z-1.13)/.29)
   shift=.014+.028*ease((z-.85)/.48)
   x=side*(center-shift+(abs(x)-center)*(.81 if name=='HandArm' else .82))
   y*=.84
  elif slot in ('tee','vest'):
   waist=g((z-1.047)/.164)
   scale=.888-.159*waist+.065*g((z-.86)/.10)
   x*=scale
   y*=.935-.134*waist
   if z<1.46:z+=.055*ease((1.27-z)/.38)
  elif slot=='jeans':
   leg=ease((.78-z)/.18)
   center=.136+.02*ease((.48-z)/.31)
   top=.975-.158*ease((z-.733)/.16)
   x=x*top*(1-leg)+side*(center+(abs(x)-center)*(.94-.234*g((z-.45)/.20)))*leg
   y*=.98-.16*g((z-.45)/.19)-.18*ease((z-.785)/.12)
   z+=.063*ease((z-.69)/.20)
  point.co=(x,y,z)
 part.data.update()
# Bake short range visibility to vertex paint
verts=[];polys=[]
for o in parts:
 if o['slot']=='shades':continue
 k=len(verts);verts.extend(v.co.copy() for v in o.data.vertices)
 polys.extend([k+i for i in p.vertices] for p in o.data.polygons)
tree=BVHTree.FromPolygons(verts,polys)
dirs=[V((sqrt(t)*cos(i*2.4),sqrt(t)*sin(i*2.4),sqrt(1-t))) for i in range(24) for t in [(i+.5)/24]]
for o in parts:
 d=o.data;name=base(o);old=d.materials[0];key=o['slot']
 if name=='Visage':key='head'
 elif name=='Eyelid':key='lids'
 elif name in ('White','Catchlight','Spark'):key='eyes'
 elif name=='Iris':key='iris'
 elif name=='Pupil':key='pupil_L' if d.vertices[0].co.x>0 else 'pupil_R'
 elif name in ['Lip','Expression']:key='lips'
 elif name in ['Lobe','Helix','Antihelix','Tragus','Neck','HandArm']:key='skin' if name=='Neck' else 'arms' if name=='HandArm' else 'ears'
 elif name in ['Sleeve']:key='sleeves'
 elif name=='Quilt':key='quilt'
 elif name=='Sculpted wave':key='locks'
 elif key=='hair':key='hair'
 o['slot']=key
 m={'lids':complexion,'head':complexion,'eyes':eyeMat,'iris':irisMat,'pupil_R':pupilMat,'pupil_L':pupilMat,'lips':satin,'quilt':jacket,'locks':locks,'hair':satin,'shades':glass,'vest':textile,'jeans':textile,'sleeves':textile,'tee':textile,'kicks':textile}.get(key,plain)
 color=tuple(old.diffuse_color[:3])
 if old==tee:color=rgb('202C45')[:3]
 if old==denim:color=rgb('394867')[:3]
 if key=='vest':
  if old==ivory:color=rgb('148991')[:3]
  if old==trim:color=rgb('63D7C6')[:3]
  if old==orange:color=rgb('FFA435')[:3]
 if key in ['head','iris'] or name=='Eyelid':
  uv=d.uv_layers.new(name='UVMap')
  for l in d.loops:
   x,y,z=d.vertices[l.vertex_index].co
   if key=='head' or name=='Eyelid':uv.data[l.index].uv=(.5+x/.48 if y<0 else .5+copysign(.46,x),(z-1.59)/.6)
   else:uv.data[l.index].uv=(.5+(x-copysign(.084,x))/.062,.5+(z-1.864-.158*(abs(x)-.088))/.066)
 if key=='quilt' and d.vertices[0].co.x<0:
  for item in d.uv_layers.active.data:item.uv.x=1-item.uv.x
 for ca in list(d.color_attributes):d.color_attributes.remove(ca)
 ca=d.color_attributes.new(name='Tint',type='BYTE_COLOR',domain='POINT')
 d.color_attributes.active_color=ca
 d.materials.clear();d.materials.append(m)
 for v in d.vertices:
  x,y,z=v.co;c=color
  if key in ['head','eyes','quilt','locks']:c=(1,1,1)
  if key=='locks' and old==hair:c=(.71,.71,.83)
  if key=='iris':c=(1,1,1)
  if name=='White':
   u=(abs(x)-.088)/.061;height=z-1.859-.158*u*.061
   shade=.24*g((height-.032*sqrt(max(0,1-u*u)))/.013)+.19*abs(u)**3
   c=(1-shade,.92-1.22*shade,.84-1.21*shade)
  if name=='Pupil':c=rgb('100D19')[:3]
  if name=='Eyelid':
   f=g((z-1.88)/.024)
   c=(1,1-.08*f,1-.1*f)
  if name=='Lip':c=rgb('B43E54' if old==lip else 'E76C76')[:3]
  if name=='Helix':
   recess=g((abs(x)-.219)/.013)*g((z-1.807)/.029)
   c=(.84-.26*recess,.33-.20*recess,.18-.11*recess)
  if name=='Arch':c=rgb('432127' if z>1.942 else '301A21')[:3]
  occ=0
  if key not in ('iris','pupil_L','pupil_R','eyes','shades') and v.normal.length>.1:
   q=v.normal.to_track_quat('Z','Y');start=v.co+v.normal*.00055
   for vec in dirs:
    dist=tree.ray_cast(start,q@vec,.053)[3]
    if dist!=None:occ+=1-dist/.053
  f=occ/24*(.32 if key in ('face','lips','head','lids') else .61)
  ca.data[v.index].color=(*(c[i]*(1-f*(.82 if i==0 else 1)) for i in range(3)),1)



# Shared bind pose. Keep each clothing region independently selectable.
arm=b.data.armatures.new('Lina rest')
rig=b.data.objects.new('Lina',arm);S.collection.objects.link(rig)
b.context.view_layer.objects.active=rig;b.ops.object.mode_set(mode='EDIT')
def bone(name,a,c,parent=None):
 e=arm.edit_bones.new(name);e.head=a;e.tail=c
 if parent:e.parent=arm.edit_bones[parent]
bone('Root',(0,0,0),(0,0,.25))
bone('Hips',(0,0,.77),(0,0,.93),'Root')
bone('Spine',(0,0,.93),(0,0,1.18),'Hips')
bone('Chest',(0,0,1.18),(0,0,1.492),'Spine')
bone('Neck',(0,0,1.492),(0,0,1.649),'Chest')
bone('Head',(0,0,1.649),(0,0,2.127),'Neck')
for s in [-1,1]:
 side='L' if s==1 else 'R'
 bone('Clavicle'+side,(0,0,1.421),(.227*s,0,1.421),'Chest')
 for labels,points,parent in [
 (['Arm','Forearm','Hand'],[(.227,0,1.421),(.299,0,1.13),(.322,-.057,.812),(.322,-.067,.686)],'Clavicle'+side),
 (['Leg','Shin','Foot'],[(.114,0,.766),(.136,-.015,.47),(.156,0,.139),(.169,-.15,.058)],'Hips')]:
  for label,a,c in zip(labels,points,points[1:]):
   bone(label+side,(s*a[0],*a[1:]),(s*c[0],*c[1:]),parent);parent=label+side
b.ops.object.mode_set(mode='OBJECT')
# Group by part before assigning weights to avoid thousands of redundant bindings.
groups={}
for o in parts:
 key=o['slot']
 groups.setdefault(key,[]).append(o)
parts=[]
for key,items in groups.items():
 b.ops.object.select_all(action='DESELECT')
 for o in items:o.select_set(True)
 o=items[0];b.context.view_layer.objects.active=o
 if len(items)>1:b.ops.object.join()
 o.name='Lina_'+key;o['slot']=key;o['rig']='rost-4';parts.append(o)
 if key in ['head','face','iris','pupil_L','pupil_R','eyes','lips','lids']:
  o.shape_key_add(name='Basis')
  for name in ['JawWidth','Smile','Nose','BrowUp','Blink']:
   k=o.shape_key_add(name=name,from_mix=False);k.value=0
   for v in k.data:
    x,y,z=v.co
    if name=='BrowUp' and y<-.10:v.co.z+=.016*g((z-1.942)/.027)*g((abs(x)-.096)/.085)
    if name=='Blink' and key in ('face','iris','pupil_L','pupil_R','eyes','lids') and y<-.105 and abs(x)>.024:
     u=abs(x)-.088
     mid=1.859+.158*u
     target=mid-.006*max(0,1-(u/.061)**2)
     if key in ('eyes','iris','pupil_L','pupil_R'):v.co.z=target+(z-mid)*.012;v.co.y+=.014
     elif abs(z-mid)<.062 and abs(u)<.074:
      extent=sqrt(max(0,1-min(1,abs(u/.061))**2))*(1-.29*(u/.061)**2)
      a=1-ease((abs(z-mid)-extent*(.039 if z>mid else .024)-.002)/.014)
      v.co.z+=(target-z)*a;v.co.y-=(.008 if z>mid else .003)*a
    if name=='JawWidth':v.co.x+=.094*x*g((z-1.687)/.058)
    if name=='Smile' and y<-.10:v.co.z+=.008*g((abs(x)-.066)/.033)*g((z-1.72)/.025)
    if name=='Nose' and y<-.15:v.co.y-=.013*g(x/.043)*g((z-1.779)/.038)
 bins={}
 for v in o.data.vertices:
  x,y,z=v.co;side='L' if x>0 else 'R'
  if key=='locks':
   a=ease((z-1.46)/.29)
   weights={'Head':a,'Chest':1-a}
  elif key in ('face','head','shades','hair','ears','iris','pupil_L','pupil_R','eyes','lips','locks','lids'):weights={'Head':1}
  elif key in ('arms','sleeves'):
   a=ease((z-1.063)/.143);h=ease((.854-z)/.079);cl=ease((z-1.365)/.11)*ease((.285-abs(x))/.1)
   weights={'Arm'+side:a-cl,'Clavicle'+side:cl,'Forearm'+side:1-a-h,'Hand'+side:h}
  elif key=='skin':
   a=ease((z-1.495)/.088);weights={'Neck':a,'Chest':1-a}
  elif key=='kicks':weights={'Foot'+side:1}
  elif key in ('jeans','seams'):
   a=ease((.56-z)/.164);h=max(ease((z-.699)/.124),ease((.089-abs(x))/.066)*(1-a))
   weights={'Hips':h,'Leg'+side:1-a-h,'Shin'+side:a}
  else:
   a=ease((z-.87)/.23);c=ease((z-1.11)/.25);weights={'Spine':a-c,'Hips':1-a,'Chest':c}
  for label,w in weights.items():
   amount=round(w*255)
   if amount>0:bins.setdefault((label,amount),[]).append(v.index)
 for (label,amount),indices in bins.items():
  group=o.vertex_groups.get(label) or o.vertex_groups.new(name=label)
  group.add(indices,amount/255,'REPLACE')
 o.parent=rig;o.modifiers.new('Deform','ARMATURE').object=rig
camera(-18,1.14,2.52,780,1200)
S.cycles.samples=16
b.context.preferences.filepaths.save_version=0
b.ops.object.select_all(action='DESELECT')
for o in parts+[rig]:o.select_set(True)
b.context.view_layer.objects.active=rig
b.ops.export_scene.gltf(filepath=str(out/'Lina-v5.glb'),use_selection=True,export_extras=True,export_animations=False,export_morph_normal=False,export_yup=True,export_vertex_color='ACTIVE')
# Explicit tint for glTF importers that ignore the Blender MixRGB socket.
import struct,json
asset=out/'Lina-v5.glb'
raw=asset.read_bytes()
end=20+struct.unpack_from('<I',raw,12)[0]
doc=json.loads(raw[20:end])
material=next(item for item in doc['materials'] if item['name']=='09 Iris')
material['pbrMetallicRoughness']['baseColorFactor']=list(tint.inputs[2].default_value)
js=json.dumps(doc,separators=(',',':')).encode()
js+=b' '*(-len(js)%4)
asset.write_bytes(raw[:8]+struct.pack('<II',len(raw)-end+20+len(js),len(js))+b'JSON'+js+raw[end:])
for m in [complexion,eyeMat,pupilMat,locks,jacket,plain,textile,satin,glass]:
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
for area in b.context.screen.areas:
 if area.type=='VIEW_3D':
  space=area.spaces.active;space.overlay.show_overlays=False;space.region_3d.view_perspective='CAMERA'
  space.shading.type='MATERIAL'
b.ops.wm.save_as_mainfile(filepath=str(out/'Lina-v5.blend'),compress=True)
S.cycles.samples=5


render('face',16,1.86,.937,600,620)
for a,name in [(0,'front'),(45,'turn'),(90,'side'),(171,'back')]:render(name,a,1.14,2.52,405,720)
