"""Create residual shape keys in armature rest space and transfer them to GLB vertex order."""
import bpy as b, json, struct, math
from mathutils import Vector, kdtree
from pathlib import Path
out=Path(__file__).parent
web=out.parents[1]/'public'/'avatars'
# leg and torso length deltas in cm, shoulder, chest, waist, hip, arm and leg girth ratios, arm length delta cm
presets=[
 ('Исходные пропорции',0,0,1,1,1,1,1,1,0),
 ('Низкий рост · узкие плечи',-15,-9,.84,.86,.84,.91,.85,.85,-10),
 ('Низкий рост · округлый силуэт',-12,-6,1.08,1.18,1.34,1.22,1.22,1.23,-8),
 ('Короткое туловище · широкие бёдра',2,-12,.94,.96,.91,1.26,1.04,1.24,-4),
 ('Средний рост · широкие плечи',-3,4,1.27,1.21,.95,.97,1.32,1.06,2),
 ('Средний рост · прямой силуэт',5,-3,.91,.91,.97,.86,.87,.82,4),
 ('Удлинённое туловище · округлая талия',-6,14,1.14,1.24,1.43,1.17,1.2,1.13,5),
 ('Высокий рост · длинные ноги',21,3,.9,.91,.85,.96,.86,.88,10),
 ('Высокий рост · широкая грудная клетка',12,12,1.25,1.29,1.21,1.18,1.26,1.22,11),
 ('Высокий рост · удлинённое туловище',6,15,1.02,1.02,.92,1.16,1.01,1.16,13)]
def ramp(x):
 t=max(0,min(1,x));return t*t*(3-2*t)
def lerp(a,b,t):return a+(b-a)*t
def curve(z,pts):
 for (a,x),(c,y) in zip(pts,pts[1:]):
  if z<c:return lerp(x,y,ramp((z-a)/(c-a)))
 return pts[-1][1]
def setup(row):
 global L,T,S,C,W,H,A,G,R,D
 _,l,t,S,C,W,H,A,G,r=row
 L=l/100;T=t/100;R=r/100;D=L+T
def deform(p,k):
 x,y,z=p;s=1 if x>=0 else -1
 hip=.135*(H-1)
 arm=.227*(S-1)
 clearance=max(arm,.204*(max(W,H)-1)+.064*(A-1))
 if k in ('arms','sleeves'):
  u=ramp((1.42-z)/.51)
  ax=curve(z,[(.8,.322),(1.13,.299),(1.45,.235)])
  ay=-.057*ramp((1.13-z)/.32)
  a=1+(A-1)*(.19+.81*ramp((z-.79)/.23))
  return Vector((s*(ax+lerp(arm,clearance,u))+(x-s*ax)*a,ay+(y-ay)*a,z+D-R*min(1,max(0,(1.421-z)/.612))))
 if k=='kicks':return Vector((x+s*hip,y,z))
 dz=L*min(1,max(0,(z-.14)/.63))+T*min(1,max(0,(z-.77)/.66))
 if k=='jeans':
  mid=.144-.025*ramp((z-.32)/.44)
  a=1+(G-1)*(.57+.43*ramp((z-.21)/.39))
  leg=s*(mid+hip)+(x-s*mid)*a
  return Vector((lerp(leg,x*H,ramp((z-.63)/.16)),y*lerp(a,H,ramp((z-.63)/.16)),z+dz))
 w=curve(z,[(.84,H),(1.026,W),(1.253,C),(1.414,S),(1.53,1)])
 d=curve(z,[(.84,H),(1.033,W),(1.28,C),(1.47,1)])
 # All torso layers share one map, including the collar, piping and trim.
 return Vector((x*w,y*d-.037*(W-1)*math.exp(-((z-1.04)/.16)**2),z+dz))
def shift(bone):
 p=bone.head_local;k=bone.name
 if k in ['Head','Neck','Chest'] or k.startswith('Clavicle'):return Vector((0,0,D))
 if k.startswith(('Arm','Forearm','Hand')):return deform(p,'arms')-p
 if k.startswith(('Leg','Shin','Foot')):return Vector((math.copysign(.135,p.x)*(H-1),0,L*max(0,min(1,(p.z-.14)/.63))))
 return deform(p,'tee')-p if k!='Root' else Vector()
slots=['arms','sleeves','vest','quilt','tee','skin','jeans','kicks']
for name in ['Mika','Lina']:
 b.ops.wm.open_mainfile(filepath=str(out.parent/'v8'/(name+'-Studio.blend')))
 b.context.preferences.filepaths.save_version=0
 rig=b.data.objects[name];bones=rig.data.bones
 raw=(web/(name+'.glb')).read_bytes();end=20+struct.unpack_from('<I',raw,12)[0];doc=json.loads(raw[20:end])
 parts={};meta={'slots':{},'options':{}};blob=bytearray()
 for n in doc['nodes']:
  k=n.get('extras',{}).get('slot')
  if k not in slots:continue
  obj=b.data.objects[n['name']];vs=obj.data.vertices
  tree=kdtree.KDTree(len(vs))
  for v in vs:tree.insert(v.co,v.index)
  tree.balance();mapping=[]
  a=doc['accessors'][doc['meshes'][n['mesh']]['primitives'][0]['attributes']['POSITION']]
  view=doc['bufferViews'][a['bufferView']]
  for i in range(a['count']):
   x,z,my=struct.unpack_from('<fff',raw,end+8+view.get('byteOffset',0)+a.get('byteOffset',0)+i*view.get('byteStride',12))
   _,j,dist=tree.find((x,-my,z));assert dist<.00001
   mapping.append(j)
  parts[k]=(obj,mapping);meta['slots'][k]=len(mapping)
  if not obj.data.shape_keys:obj.shape_key_add(name='Basis')
 rig['Build']=0;rig.id_properties_ui('Build').update(min=0,max=len(presets)-1)
 def drive(d,expr):
  v=d.variables.new();v.name='style';v.type='SINGLE_PROP';v.targets[0].id=rig;v.targets[0].data_path='["Build"]';d.expression=expr
 poses=[]
 for idx,row in enumerate(presets):
  setup(row);key='body'+str(idx);offsets={o.name:shift(o) for o in bones}
  relative={o.name:offsets[o.name]-(offsets[o.parent.name] if o.parent else Vector()) for o in bones}
  poses.append({o.name:o.matrix_local.to_3x3().inverted()@relative[o.name] for o in bones})
  meta['options'][key]={'offset':len(blob)//2,'height':D,'hip':L,'bones':{k:[round(v.x,6),round(v.z,6),round(-v.y,6)] for k,v in relative.items()}}
  if not idx:continue
  for k,(o,mapping) in parts.items():
   sk=o.shape_key_add(name=key,from_mix=False);sk.value=0;drive(sk.driver_add('value').driver,'style=='+str(idx))
   diffs=[]
   for v,pt in zip(o.data.vertices,sk.data):
    weights=[(offsets[o.vertex_groups[g.group].name],g.weight) for g in v.groups if o.vertex_groups[g.group].name in offsets]
    motion=sum((p*w for p,w in weights),Vector())/sum(w for p,w in weights)
    dv=deform(v.co,k)-v.co-motion
    pt.co=v.co+dv
    diffs.append(struct.pack('<hhh',*[round(x*100000) for x in (dv.x,dv.z,-dv.y)]))
   for j in mapping:blob.extend(diffs[j])
 for o in rig.pose.bones:
  for i in range(3):
   vals=[round(p[o.name][i],6) for p in poses]
   if any(vals):drive(o.driver_add('location',i).driver,str(vals)+'[int(style)]')
 (web/(name+'.body.bin')).write_bytes(blob)
 (web/(name+'.body.json')).write_text(json.dumps(meta))
 b.ops.wm.save_as_mainfile(filepath=str(out/(name+'-Body.blend')),compress=True)
 print(name,len(blob),flush=True)
(out.parents[1]/'src/avatars/builds.ts').write_text('export const builds = '+json.dumps([r[0] for r in presets],ensure_ascii=False),encoding='utf8')

