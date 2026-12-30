"""Author shape keys on both approved rigs. Pack indexed deltas in GLB vertex order."""
import bpy as b, json,struct,math
from math import exp,sin,cos,pi,copysign
from pathlib import Path
from mathutils import kdtree
out=Path(__file__).parent
web=out.parents[1]/'public'/'avatars'
def smooth(x):
 t=max(0,min(1,x));return t*t*(3-2*t)
def ga(x):return exp(-x*x)
# Lateral profile at chin, lower jaw, jaw angle, cheek, temple and forehead, chin length, chin projection.
faces=[(0,)*8,(-6,-9,-10,-6,0,0,-13,4),(12,17,14,9,3,-2,14,-4),(22,26,22,6,1,1,5,4),(-12,-19,-12,8,6,3,-4,-1),(-6,-13,-13,-11,-6,-2,-23,6),(-5,0,4,18,0,-4,-9,4),(17,18,12,-5,-5,-4,1,7),(15,15,12,1,1,0,-17,9),(-8,-11,0,6,0,1,16,-7)]
# width, height top/bottom, canthus tilt, outer arc, horizontal offset, crease
eyes=[(1,1,1,0,0,0,0),(.91,1.22,1.29,-.08,-.14,-2,0),(1.05,.68,.56,.035,.11,1,0),(.98,.96,.91,.205,.15,1,0),(1.02,1.04,.91,-.21,-.13,0,0),(.96,.72,1.14,-.035,-.26,-1,-3),(1.06,1.06,.79,.095,.34,1,1),(.89,1.09,.92,.035,-.36,5,3)]
# bridge, tip, wings, tip elevation, width
noses=[(0,0,0,0,0),(-5,-6,-3,8,-.16),(9,14,0,-6,-.09),(-4,3,7,-2,.26),(4,10,3,6,.12)]
brows=[(0,0,0,1,0),(3,-10,-5,1.32,-.15),(0,9,1,.76,.22),(-6,1,13,1.13,.22),(8,4,-9,.93,-.33)]
# width, top, bottom, cupid, corner, centre curvature, asymmetry
lips=[(1,1,1,0,0,0,0),(.91,1.35,1.31,2,1,-1,0),(1.12,.54,.67,-1,-5,0,0),(.82,1.14,.91,4,2,-2,0),(1.08,.94,1.08,0,9,-2,0),(1.06,.89,.82,0,-13,1,0),(.96,.66,1.36,-2,-6,1,0),(1,1.28,.78,1,-2,0,0),(.88,.9,1.15,-3,3,2,-6),(1.14,1.06,.98,-2,3,1,6)]
tables={'face':faces,'eyes':eyes,'nose':noses,'brows':brows,'lips':lips}
def deform(kind,p,slot,co,female):
 x,y,z=co
 X=abs(x);sg=1 if x>=0 else -1
 dx=dy=dz=0
 if kind=='face':
  profile=[(1.605,0),(1.631,p[0]),(1.665,p[1]),(1.71,p[2]),(1.79,p[3]),(1.866,p[4]),(1.93,p[5]),(1.985,0)]
  for (a,u),(c,v) in zip(profile,profile[1:]):
   if a<=z<=c:
    dx=(u+(v-u)*smooth((z-a)/(c-a)))*smooth(X/(.087+.098*smooth((z-1.62)/.12)))
    break
  dz=p[6]*smooth((1.722-z)/.105)
  dy=-p[7]*ga((z-1.65)/.052)*ga(X/.068)*smooth(-y/.1)
 elif y>-.08:return (0,0,0)
 elif kind=='nose':
  bridge,tip,wing,lift,w=p
  a=ga(X/.025)*ga((z-1.823)/.053)
  b1=ga(X/.027)*ga((z-1.779)/.025)
  c=ga((X-.028)/.016)*ga((z-1.773)/.016)
  dy=-bridge*a-tip*b1-wing*c
  dx=1000*w*X*ga(X/.049)*ga((z-1.777)/.026)
  dz=lift*ga(X/.038)*ga((z-1.775)/.024)
 elif kind=='eyes':
  w,up,lo,t,curve,shift,lift=p
  u=(X-.088)/.061
  v=z-1.859-(.158 if female else .103)*u*.061
  f=smooth((.089-abs(v))/.039)*smooth((1.49-abs(u))/.42)*smooth((X-.006)/.022)
  if slot=='face' and z>1.92:return (0,0,0)
  edge=smooth((math.hypot(u*.061+.004,v-.004)-.012)/.021)
  dx=(shift+(w-1)*61*u*edge)*f
  dz=(lift+edge*(41*t*u+v*700*((up if v>=0 else lo)-1+curve*u)))*f
  dy=(.25+.29*u)*dx+v*dz*3
 elif kind=='brows':
  if slot!='face' or z<1.918:return (0,0,0)
  a,c,d,w,tilt=p
  u=max(0,min(1,(X-.035)/.13))
  mid=1.928+.003*sg+(.024 if female else .017)*sin(pi*u)
  dz=(a+(c-a)*smooth(u/.61) if u<.61 else c+(d-c)*smooth((u-.61)/.39))+(z-mid)*1000*(w-1+tilt*(2*u-1))
  dy=-.001*(dz**2)
 elif kind=='lips':
  w,up,lo,cupid,corner,center,asym=p
  u=x/(.063 if female else .071)
  mid=(1.710 if female else 1.709)+(.015 if female else .019)*u*u+.003*sin(x*24)
  v=z-mid
  f=smooth((.055-abs(v))/.030)*smooth((1.55-abs(u))/.52)*smooth((1.757-z)/.017)
  if slot=='lips':f=1
  dx=(w-1)*1000*X*f
  dz=(corner*min(1,u*u)+center*ga(u/.53)+asym*u+1000*v*((up if v>0 else lo)-1)+cupid*(ga((abs(u)-.28)/.18)-.45*ga(u/.16))*smooth(v/.009))*f
  dy=.29*abs(u)*dx-.20*dz-2.8*(up+lo-2)*ga(u/.74)*f
 return (sg*dx*.001,dy*.001,dz*.001)
for name,folder in [('Mika','v4'),('Lina','v5')]:
 src=out.parent/folder/(name+'-'+folder)
 b.ops.wm.open_mainfile(filepath=str(src.with_suffix('.blend')))
 b.context.preferences.filepaths.save_version=0
 raw=src.with_suffix('.glb').read_bytes()
 (web/(name+'.glb')).write_bytes(raw)
 end=20+struct.unpack_from('<I',raw,12)[0]
 j=json.loads(raw[20:end]);data=bytearray();index={}
 for n in j['nodes']:
  if 'mesh' not in n:continue
  slot=n['extras']['slot']
  if slot not in ['head','lips','eyes','lids','pupil_L','pupil_R','iris','face','ears']:continue
  o=b.data.objects[n['name']]
  if not o.data.shape_keys:o.shape_key_add(name='Basis')
  vs=o.data.vertices
  tree=kdtree.KDTree(len(vs))
  for v in vs:tree.insert(v.co,v.index)
  tree.balance()
  a=j['accessors'][j['meshes'][n['mesh']]['primitives'][0]['attributes']['POSITION']]
  view=j['bufferViews'][a['bufferView']];mapping=[]
  for i in range(a['count']):
   x,z,my=struct.unpack_from('<fff',raw,end+8+view.get('byteOffset',0)+a.get('byteOffset',0)+i*view.get('byteStride',12))
   _,k,dist=tree.find((x,-my,z));assert dist<.00001,(slot,dist)
   mapping.append(k)
  for kind,variants in tables.items():
   for num,p in enumerate(variants[1:],1):
    label=kind+str(num)
    delta=[deform(kind,p,slot,v.co,name=='Lina') for v in vs]
    start=len(data)
    for i,k in enumerate(mapping):
     x,y,z=delta[k];q=[round(v*500000) for v in (x,z,-y)]
     if any(q):data.extend(struct.pack('<Hhhh',i,*q))
    if len(data)==start:continue
    index.setdefault(label,{})[slot]=[start,(len(data)-start)//8]
    key=o.shape_key_add(name=label,from_mix=False)
    for v,(dx,dy,dz) in zip(key.data,delta):
     v.co.x+=dx;v.co.y+=dy;v.co.z+=dz
 (web/(name+'.bin')).write_bytes(data)
 (web/(name+'.json')).write_text(json.dumps(index))
 b.ops.wm.save_as_mainfile(filepath=str(out/(name+'-Studio.blend')),compress=True)
 print(name,len(index),len(data),flush=True)


