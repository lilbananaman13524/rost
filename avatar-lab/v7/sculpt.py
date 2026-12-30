"""Resculpt v6 shapes in their shared rest space. Retain original GLB topology and bindings."""
import bpy as b, numpy as np, json, struct, sys, shutil
from pathlib import Path
from mathutils import kdtree
out=Path(__file__).parent
web=out.parents[1]/'public'/'avatars'
version=int(sys.argv[-1]) if '--' in sys.argv else 4
def smooth(t):
 t=np.clip(t,0,1);return t*t*(3-2*t)
def ga(t):return np.exp(-t*t)
def shape(points,slot,female):
 x,y,z=points.T*1000
 a=abs(x)
 front=smooth((-y-22)/133)
 side=smooth((a-20)/175)
 w=1 if not female else .78
 # Cranial dome, mandibular angle and chin
 lower=smooth((1893-z)/242)
 squeeze=(.028*ga((z-1840)/100)+.112*ga((z-1690)/95)+.045*ga((z-1620)/50))*w
 dx=-x*squeeze*(.45+.55*side)
 dz=-40*lower*(.54+.46*smooth((76-y)/180))*w
 depth=9*ga((z-1840)/183)+10*ga((z-1995)/98)
 occiput=9*smooth((y-60)/157)*ga((z-1915)/161)
 cheek=ga((a-115)/58)*ga((z-1798)/49)
 orbital=ga((a-90)/59)*ga((z-1857)/35)
 muzzle=ga(a/88)*ga((z-1711)/41)
 chin=ga(a/79)*ga((z-1640)/37)
 # Bring cheeks forward around eye sockets and roll the lateral planes back
 depth+=10*cheek-5*orbital+11*muzzle+14*chin-17*side*ga((z-1788)/139)
 depth+=6*ga((z-1915)/30)*ga((a-84)/85)
 # Rounded tip and wings
 tip=ga(a/30)*ga((z-1778)/22)
 wing=ga((a-27)/16)*ga((z-1772)/16)
 depth+=7*tip+6*wing+4*ga(a/24)*ga((z-1820)/49)
 dx+=x*.13*front*ga(a/51)*ga((z-1776)/28)
 dz+=front*(4*tip-3*wing)
 # Eye aperture, cheek-side canthus, soft brow arch
 eye=smooth((91-abs(a-88))/35)*smooth((70-abs(z-1860))/29)*front
 dx+=np.sign(x)*(4+.03*(a-88))*eye
 dz+=eye*(.04*(z-1860)-(.025 if female else .061)*(a-88))
 brow=ga((z-1940)/29)*ga((a-90)/93)*front
 dz+=brow*(3-4*ga((a-122)/36))
 lip=smooth((98-a)/34)*smooth((39-abs(z-1712))/23)*front
 dz+=lip*(.16*(z-1710)-6*(a/70)**2)
 dy=occiput-front*depth
 if version>=2:
  w=1 if not female else .68
  jaw=ga((z-1690)/119)
  dx+=x*squeeze*(.45+.55*side)
  dx-=x*(.027*ga((z-1860)/115)+.097*jaw+.04*ga((z-1620)/66))*w*(.55+.45*side)
  dz=-34*lower*(.41+.59*smooth((68-y)/160))*w
  dz+=eye*(-.042*(z-1860)-(.044 if female else .086)*(a-88))
  dz+=brow*(1-2*ga((a-128)/38))
  dz+=lip*(.13*(z-1710)-9*(a/70)**2)
  dz+=front*(-2*tip+.8*wing)
  depth=9*ga((z-1840)/187)+11*ga((z-1998)/90)
  depth+=6*ga((a-105)/75)*ga((z-1792)/63)-4*orbital-10*side*ga((z-1805)/160)
  depth+=12*ga(a/103)*ga((z-1705)/68)+6*ga(a/83)*ga((z-1640)/48)
  depth+=4*ga((z-1915)/35)*ga((a-86)/94)
  depth+=4*ga(a/34)*ga((z-1817)/52)+7*wing-4*tip
  depth+=3*ga(a/51)*ga((z-1760)/36)
  dy=occiput-front*depth
  if slot=='ears':
   dx=-x*(.035+.072*smooth((1840-z)/95));dy=y*0+3;dz-=1
 elif slot=='ears':
  dx=-x*.035;dy=np.zeros_like(y)+5;dz-=4
 if version>=3:
  # Definition around the nasal tip and philtrum, softer cheek plane.
  dy+=front*(4*cheek-4*ga(a/22)*ga((z-1776)/22)-2.5*ga(a/52)*ga((z-1760)/36)+3*ga(a/72)*ga((z-1640)/37))
  dz+=front*(-3.6*tip+1.6*wing)
  # Lower the smile corners and build a curved upper lip.
  dz+=lip*(.06*(z-1710)-4*(a/70)**2)
  dy-=lip*(2.5*ga(a/48)+1.2*ga((z-1716)/7))
  if not female:
   dz+=eye*(-.038*(a-88)) + brow*(2*ga((a-117)/32)-4)
   dx+=np.sign(x)*2.1*eye
  dx+=x*.027*ga((z-1647)/52)
  if slot=='ears':
   dx=-x*(.027+.062*smooth((1840-z)/95))
  if slot=='locks':
   # Sweep the front fringe above the brows. Keep scalp seams fixed.
   k=ga((x+87)/97)*smooth((-y-125)/80)*smooth((2090-z)/115)
   dx=-16*k;dy=2*k;dz=32*k
 if version>=4:
  # Broader rounded lobule. Blend it into the bridge and alae.
  dy+=front*(8.4*ga(a/22)*ga((z-1778)/17)-2.4*ga(a/30)*ga((z-1760)/16)-2*ga(a/21)*ga((z-1802)/22))
  dz+=front*(3.3*ga(a/26)*ga((z-1784)/18)-1.4*ga(a/26)*ga((z-1767)/12))
  dy-=front*(3.4*ga((a-71)/18)*ga((z-1727)/16))
  dz+=lip*2.7*(a/70)**2
  if slot=='ears':dx-=x*.012*smooth((1825-z)/70)
 if slot=='shades':
  dx=x*.006;dz=np.zeros_like(z)-4;dy=-19*smooth((80-y)/260)
 if slot=='skin':
  dx*=0;dy*=0;dz*=0
 return points+np.stack([dx,dy,dz],axis=1)*.001
def coords(k):
 arr=np.empty(len(k)*3,dtype=np.float32);k.foreach_get('co',arr);return arr.reshape(-1,3)
def gl(v):return v[:,[0,2,1]]*[1,1,-1]
def native(v):return v[:,[0,2,1]]*[1,-1,1]
for name,folder in [('Mika','v4'),('Lina','v5')]:
 b.ops.wm.open_mainfile(filepath=str(out.parent/'v6'/(name+'-Studio.blend')))
 b.context.preferences.filepaths.save_version=0
 raw=(out.parent/folder/(name+'-'+folder+'.glb')).read_bytes()
 end=20+struct.unpack_from('<I',raw,12)[0]
 j=json.loads(raw[20:end]);buf=bytearray(raw[end+8:]);data=bytearray();index={}
 def array(a,n,dtype='<f4',cols=3):
  v=j['bufferViews'][a['bufferView']]
  return np.ndarray((n,cols),dtype,buf,offset=v.get('byteOffset',0)+a.get('byteOffset',0))
 def attr(i):
  ac=j['accessors'][i];return array(ac,ac['count'])
 def bounds(ac,src,zero=False):
  for k,v in [('min',np.min),('max',np.max)]:
   if k in ac:ac[k]=[float(v([0,t]) if zero else t) for t in v(src,axis=0)]
 for n in j['nodes']:
  if 'mesh' not in n:continue
  slot=n['extras']['slot']
  if slot=='locks' and name=='Mika' and version>=3:
   obj=b.data.objects[n['name']]
   points=coords(obj.data.vertices)
   obj.data.vertices.foreach_set('co',shape(points,'locks',False).astype('f').ravel())
   obj.data.update()
   tab=j['meshes'][n['mesh']]['primitives'][0]['attributes']
   pt=attr(tab['POSITION']);pt[:]=gl(shape(native(pt),'locks',False));bounds(j['accessors'][tab['POSITION']],pt)
  if slot not in ['head','lips','eyes','lids','pupil_L','pupil_R','iris','face','ears','shades']:continue
  o=b.data.objects[n['name']];d=o.data
  mesh=j['meshes'][n['mesh']];p=mesh['primitives'][0];attrs=p['attributes']
  vs=d.vertices;tree=kdtree.KDTree(len(vs))
  for v in vs:tree.insert(v.co,v.index)
  tree.balance()
  pos=attr(attrs['POSITION']);mapping=[]
  for pt in native(pos):
   _,k,dist=tree.find(pt);assert dist<.00001
   mapping.append(k)
  base=shape(coords(vs),slot,name=='Lina')
  if version>=3 and slot=='head':
   # Local tangentially stable fairing on the decimated surface.
   edges=np.empty(len(d.edges)*2,dtype='i');d.edges.foreach_get('vertices',edges)
   pairs=edges.reshape(-1,2);i,k=np.vstack([pairs,pairs[:,::-1]]).T
   weight=1/np.maximum(np.linalg.norm(base[i]-base[k],axis=1),.0001)
   den=np.bincount(i,weight)
   x,y,z=base.T*1000
   fade=.36*ga((abs(x)-132)/71)*ga((z-1770)/62)+.24*ga((z-1635)/42)
   fade*=1-smooth((105-abs(x))/42)*smooth((185-y*-1)/-35)*smooth((55-abs(z-1690))/21)
   fade*=1-smooth((48-abs(z-1856))/20)
   near=np.stack([np.bincount(i,weight*v[k])/den for v in base.T],axis=1)
   adjust=(near-base)*fade[:,None]
   base+=adjust
  if d.shape_keys:
   for key in d.shape_keys.key_blocks:
    shaped=shape(coords(key.data),slot,name=='Lina')
    if version>=3 and slot=='head':shaped+=adjust
    key.data.foreach_set('co',shaped.astype('f').ravel())
    if key.name=='Basis':continue
    key.value=0.0
    shift=gl(shaped-base)[mapping]
    names=mesh.get('extras',{}).get('targetNames',[])
    if key.name in names:
     ac=j['accessors'][p['targets'][names.index(key.name)]['POSITION']]
     if 'sparse' in ac:
      sp=ac['sparse'];q=sp['indices'];count=sp['count']
      idx=array(q,count,{5121:'u1',5123:'<u2',5125:'<u4'}[q['componentType']],1).ravel()
      values=array(sp['values'],count);values[:]=shift[idx];bounds(ac,values,True)
     elif 'bufferView' in ac:
      values=array(ac,ac['count']);values[:]=shift;bounds(ac,values)
    else:
     quant=np.rint(shift*500000).astype('<i2')
     ids=np.flatnonzero(np.any(quant,axis=1))
     if len(ids):
      index.setdefault(key.name,{})[slot]=[len(data),len(ids)]
      data.extend(np.column_stack([ids,quant[ids]]).astype('<i2').tobytes())
  vs.foreach_set('co',base.astype('f').ravel());d.update()
  pos[:]=gl(base)[mapping];bounds(j['accessors'][attrs['POSITION']],pos)
  norms=np.empty(len(vs)*3,dtype='f');vs.foreach_get('normal',norms)
  attr(attrs['NORMAL'])[:]=gl(norms.reshape(-1,3))[mapping]
 assert len(index)==33,len(index)
 js=json.dumps(j,separators=(',',':')).encode();js+=b' '*(-len(js)%4)
 result=raw[:8]+struct.pack('<II',len(buf)+28+len(js),len(js))+b'JSON'+js+raw[end:end+8]+buf
 for suffix,content in [('glb',result),('bin',data),('json',json.dumps(index).encode())]:
  (web/(name+'.'+suffix)).write_bytes(content)
 b.ops.wm.save_as_mainfile(filepath=str(out/(name+'-Studio.blend')),compress=True)
 print(name,len(index),len(data),flush=True)
