"""Preserve original meshes, UVs and bindings, transform every morph endpoint."""
import bpy as b, numpy as np, struct, json, sys
from pathlib import Path
from mathutils.bvhtree import BVHTree
from mathutils import kdtree
out=Path(__file__).parent
src=out.parent/'v7'
web=out.parents[1]/'public'/'avatars'
scale=.85
depth=float(sys.argv[-1]) if '--' in sys.argv else 1.
headslots={'head','ears','eyes','iris','pupil_L','pupil_R','lids','face','lips','hair','locks','shades'}
eye_parts={'head','eyes','iris','pupil_L','pupil_R','lids','face'}
def smooth(t):
 t=np.clip(t,0,1);return t*t*(3-2*t)
def ga(t):return np.exp(-t*t)
def deform(p,slot,blink=False):
 p=np.asarray(p,dtype=float);x,z,y=p.T
 r=p.copy()
 if slot in eye_parts:
  u=(abs(x)-.091)/.063
  h=z-1.855-.006*(abs(x)-.091)/.063; v=h/(.033+.005*np.tanh(h/.012))
  rad=np.sqrt(u*u+v*v)
  front=smooth((y-.075)/.075)
  # Recess continuous bowl, build the supraorbital and malar rim.
  bowl=smooth((2.02-rad)/1.08)
  recess=.020*bowl
  rim=.0015*ga((rad-1.62)/.54)*smooth((abs(v)-.22)/.8)
  # Sink the interior of the skull further behind the exposed sclera.
  extra=.008*smooth((1.21-rad)/.42) if slot=='head' else 0
  if slot=='lids':extra+=.002*ga((rad-1.43)/.38)
  if slot in {'iris','pupil_L','pupil_R','eyes'}:recess=np.ones_like(rad)*.020;rim=0
  r[:,2]+=depth*(.18 if blink else 1.)*front*(rim-recess-extra)
 if slot in headslots:
  r[:,0]*=scale;r[:,2]*=scale;r[:,1]=1.64+(r[:,1]-1.64)*scale
 elif slot=='skin':
  # Keep base of neck and torso unchanged, taper only near jaw attachment.
  f=smooth((z-1.525)/.13)
  r[:,0]*=1-(1-scale)*f;r[:,2]*=1-(1-scale)*f
  r[:,1]+=(1-scale)*(1.64-z)*f
 return r
def gl(v):return v[:,[0,2,1]]*[1,1,-1]
def native(v):return v[:,[0,2,1]]*[1,-1,1]
def co(v):
 a=np.empty(3*len(v),dtype='f');v.foreach_get('co',a);return a.reshape(-1,3)
corrections={}
def feather_lids(base, pts, normal, skull, triangles):
 tree=BVHTree.FromPolygons(skull.tolist(),triangles.tolist(),all_triangles=True)
 x,z,y=base.T
 u=(abs(x)-.091)/.063
 h=z-1.855-.006*u
 v=h/np.where(h>0,.034,.022)
 rad=np.sqrt(u*u+v*v)
 weights=smooth((rad-.92)/.5)
 offset=np.zeros_like(pts)
 for i,(pt,w) in enumerate(zip(pts,weights)):
  if w<.01:continue
  hit,n,_,_=tree.ray_cast((pt[0],pt[1],.6),(0,0,-1),1)
  if hit is None:continue
  gap=pt[2]-hit.z
  # The eyelid rim is sculpted as a strip. Taper only its outer edge,
  # preserving the rise of skin over the eye itself.
  offset[i,2]=-min(.010,max(0,gap-.0006))*w
  if gap<.012 and gap>-.008:
   normal[i]=normal[i]*(1-w*.8)+np.asarray(n)*w*.8
   normal[i]/=np.linalg.norm(normal[i])
 return offset
def blendfile(name):
 b.ops.wm.open_mainfile(filepath=str(src/(name+'.blend')))
 b.context.preferences.filepaths.save_version=0
 for o in b.context.scene.objects:
  if o.type!='MESH' or o.get('slot') not in headslots|{'skin'}:continue
  d=o.data;slot=o['slot']; offset=0
  if slot=='lids' and name in corrections:
   points,delta=corrections[name]
   tree=kdtree.KDTree(len(points))
   for i,p in enumerate(points):tree.insert(p,i)
   tree.balance()
   offset=np.array([delta[tree.find(p)[1]] for p in gl(co(d.vertices))])
  if d.shape_keys:
   for k in d.shape_keys.key_blocks:
    k.data.foreach_set('co',native(deform(gl(co(k.data)),slot,k.name=='Blink')+(0 if k.name=='Blink' else offset)).astype('f').ravel())
    if k.name!='Basis':k.value=0.
  d.vertices.foreach_set('co',native(deform(gl(co(d.vertices)),slot)+offset).astype('f').ravel())
  d.update()
 b.ops.wm.save_as_mainfile(filepath=str(out/(name+'.blend')),compress=True)
for path in sorted((src/'assets').glob('*.glb')):
 raw=path.read_bytes();end=20+struct.unpack_from('<I',raw,12)[0]
 j=json.loads(raw[20:end]);buf=bytearray(raw[end+8:]); appended=bytearray()
 def array(a,n,dtype='<f4',cols=3):
  v=j['bufferViews'][a['bufferView']]
  return np.ndarray((n,cols),dtype,buf,offset=v.get('byteOffset',0)+a.get('byteOffset',0))
 def attr(i):
  ac=j['accessors'][i];return array(ac,ac['count'])
 def bounds(ac,src,zero=False):
  for k,fn in [('min',np.min),('max',np.max)]:
   if k in ac:ac[k]=[float(fn([0,t]) if zero else t) for t in fn(src,axis=0)]
 skull=None
 for node in j['nodes']:
  if node.get('extras',{}).get('slot')=='head' and 'mesh' in node:
   mesh=j['meshes'][node['mesh']]['primitives'][0];skull=deform(attr(mesh['attributes']['POSITION']),'head')
   ac=j['accessors'][mesh['indices']]
   triangles=array(ac,ac['count'],{5123:'<u2',5125:'<u4'}[ac['componentType']],1).reshape(-1,3)
 bases={};updated={};isbase=not path.stem.startswith('hair')
 for n in j['nodes']:
  if 'mesh' not in n:continue
  slot=n['extras']['slot']
  if slot not in headslots|{'skin'}:continue
  p=j['meshes'][n['mesh']]['primitives'][0];attrs=p['attributes']
  pos=attr(attrs['POSITION']);base=pos.copy()
  target=deform(base,slot)
  # Transport original smooth split normals with inverse-transpose Jacobian.
  normal=attr(attrs['NORMAL']);eps=1e-5
  jac=np.stack([(deform(base+e,slot)-deform(base-e,slot))/(2*eps) for e in np.eye(3)*eps],axis=-1)
  normals=np.linalg.solve(jac.transpose(0,2,1),normal[...,None])[...,0]
  normal[:]=normals/np.maximum(np.linalg.norm(normals,axis=1,keepdims=True),1e-12)
  if slot=='lids' and skull is not None:
   adj=feather_lids(base,target,normal,skull,triangles)
   corrections[path.stem+'-Studio']=(base,adj)
   target+=adj
  else:adj=0
  for mi,morph in enumerate(p.get('targets',[])):
   ac=j['accessors'][morph['POSITION']]
   if mi==4 and slot in eye_parts:
    original=np.zeros_like(base)
    if 'sparse' in ac:
     sp=ac['sparse'];q=sp['indices'];count=sp['count']
     ids=array(q,count,{5121:'u1',5123:'<u2',5125:'<u4'}[q['componentType']],1).ravel()
     original[ids]=array(sp['values'],count)
    elif 'bufferView' in ac:original[:]=array(ac,ac['count'])
    vals=(deform(base+original,slot,True)-target).astype('<f4')
    # Existing sparse head Blink key was nearly empty. Expand just this
    # expression to retain the surface behind the closed lids.
    ac.pop('sparse',None);ac.pop('byteOffset',None)
    view={'buffer':0,'byteOffset':len(buf)+len(appended),'byteLength':vals.nbytes}
    appended.extend(vals.tobytes());ac['bufferView']=len(j['bufferViews']);j['bufferViews'].append(view)
    bounds(ac,vals)
    continue
   if 'sparse' in ac:
    sp=ac['sparse'];q=sp['indices'];count=sp['count']
    ids=array(q,count,{5121:'u1',5123:'<u2',5125:'<u4'}[q['componentType']],1).ravel()
    delta=array(sp['values'],count)
    delta[:]=deform(base[ids]+delta,slot)-target[ids]+(adj[ids] if slot=='lids' else 0);bounds(ac,delta,True)
   elif 'bufferView' in ac:
    delta=array(ac,ac['count']);delta[:]=deform(base+delta,slot)-target+adj;bounds(ac,delta)
  pos[:]=target;bounds(j['accessors'][attrs['POSITION']],pos)
  bases[slot]=base;updated[slot]=target-adj
 if isbase:
  index=json.loads(path.with_suffix('.json').read_text());data=bytearray(path.with_suffix('.bin').read_bytes())
  for label,slots in index.items():
   for slot,(offset,count) in slots.items():
    a=np.ndarray((count,4),dtype='<i2',buffer=data,offset=offset)
    ids=a[:,0].astype('i');base=bases[slot][ids]
    a[:,1:]=np.rint((deform(base+a[:,1:]/500000,slot)-updated[slot][ids])*500000).astype('<i2')
  (web/path.with_suffix('.bin').name).write_bytes(data)
  (web/path.with_suffix('.json').name).write_text(json.dumps(index))
 j['buffers'][0]['byteLength']=len(buf)+len(appended)
 js=json.dumps(j,separators=(',',':')).encode();js+=b' '*(-len(js)%4)
 (web/path.name).write_bytes(raw[:8]+struct.pack('<II',len(buf)+len(appended)+28+len(js),len(js))+b'JSON'+js+struct.pack('<I',len(buf)+len(appended))+b'BIN\x00'+buf+appended)
 print(path.name,flush=True)
for name in ['Mika-Studio','Lina-Studio','Hairstyles']:blendfile(name)





