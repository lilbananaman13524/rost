import numpy as np
from mathutils.bvhtree import BVHTree
from collections import Counter
def base(o):return o.name.split('.')[0]
def tris(o):return sum(len(p.vertices)-2 for p in o.data.polygons)
for o in parts[:]:
 name=base(o)
 if name in ('Link','Welt','Rand','Toe stitch','Cover stitch','Eyelet','Grosgrain','Pin','Pocket lip','Sleeve hem','Collar piping','Nail','Fold'):
  parts.remove(o);b.data.objects.remove(o,do_unlink=True);continue
 limit={'Quilt':976,'Sculpted wave':144 if o.data.vertices[0].co.y>-.09 else 268,'Placket':100,'Zip tape':84,'Lash':115,'Accent':56,'Quarter stripe':40,'Lace':22,'Pocket slide':22,'Snap':22,'Slider':22,'Visage':3350,'HandArm':715,'Twill':1210,'Sleeve':350,'Cotton':370,'Neck':240,'Helix':255,'Lobe':120,'Nail':16,'Stand collar':250,'Tragus':32,'Toe cap':74,'Lens':66,'Eyelet':12}.get(name)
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
brush('E65D52',.49*dab(.126,1.794,.057,.032)+.42*dab(0,1.777,.044,.022))
brush('933B32',.56*dab(.09,1.88,.066,.042)+.36*dab(.085,1.838,.069,.023)+.33*dab(.02,1.765,.035,.01)+.4*dab(.072,1.729,.011,.008)+.36*dab(0,1.689,.04,.008))
brush('FFE2B5',.52*dab(0,1.784,.016,.009)+.26*dab(0,1.827,.013,.047)+.36*dab(.111,1.811,.046,.012)+.34*dab(0,1.658,.044,.019))
for s in [-1,1]:
 rng=random.Random(33+s)
 for j in range(19):
  x=rng.uniform(.04,.152);z=rng.uniform(1.786,1.806);r=rng.uniform(.0005,.0021)
  brush('8D3A29',rng.uniform(.24,.60)*G((X-s*x)/r)*G((Z-z)/r))
complexion=tex('01 Peach',.68)
canvas(512)
x=(U-.5)*.132;y=(T-.5)*.096
r=np.hypot(x/.033,(y-.003)/.035);a=np.arctan2(y-.003,x)
brush('FFF4E4');brush('B66B59',.46*(x/.062)**4+.37*(y/.04)**2)
brush('211623',(1.025-r)*55);brush('63321D',(.937-r)*40)
f=.61-.5*np.sin(a)+.11*np.sin(21*a+2*r)+.08*np.sin(49*a-r)+.05*np.sin(83*a+6*r)
brush('EE9A39',G((r-.738)/.18)*f*.91)
brush('29162A',(.63-r)*15);brush('110F1A',(.55-r)*14)
brush('48232D',.54*G((y-.039+.019*(x/.05)**2)/.018))
brush('FADBA4',.52*G((r-.81)/.042)*G((a+1.6)/.60))
for i,j,h in [(-.011,.016,.0075),(.013,-.009,.003),(-.019,.008,.0018)]:
 brush('FFFDF7',(1-np.hypot(x-i,y-j)/h)*14)
eyeMat=tex('02 Amber',.16)
canvas(1024)
a=tau*U+.087*np.sin(5*T+tau*U)+.035*np.sin(10*T+3*tau*U)
bands=7*a+.62*np.sin(3*a+T*4)
shine=G((T-.38-.057*np.sin(3*a)-.022*np.cos(bands))/.095)
brush('281925');brush('673737',(.54+.23*np.cos(bands)+.16*np.cos(3*a))*np.sin(T*pi))
brush('140F1B',.50*G(np.cos(bands*.5)*5)+.28*G(np.cos(8*a+T)*7))
brush('996150',(.33+.20*np.cos(bands)+.09*np.cos(18*a))*shine+.17*G(np.sin(11*a)*9)*np.sin(pi*T))
brush('FFB779',.29*G(np.sin(bands*.5+.7)*6)*shine)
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
 elif name=='White':key='eyes'
 elif name in ['Lip','Expression']:key='lips'
 elif name in ['Lobe','Helix','Antihelix','Tragus','Neck','HandArm']:key='skin' if name=='Neck' else 'arms' if name=='HandArm' else 'ears'
 elif name in ['Sleeve']:key='sleeves'
 elif name=='Quilt':key='quilt'
 elif name=='Sculpted wave':key='locks'
 elif key=='hair':key='hair'
 o['slot']=key
 m={'head':complexion,'eyes':eyeMat,'lips':satin,'quilt':jacket,'locks':locks,'hair':satin,'shades':glass,'vest':textile,'jeans':textile,'sleeves':textile,'tee':textile,'kicks':textile}.get(key,plain)
 color=tuple(old.diffuse_color[:3])
 if old==tee:color=rgb('202C45')[:3]
 if old==denim:color=rgb('394867')[:3]
 if key=='vest':
  if old==ivory:color=rgb('148991')[:3]
  if old==trim:color=rgb('63D7C6')[:3]
  if old==orange:color=rgb('FFA435')[:3]
 if key in ['head','eyes']:
  uv=d.uv_layers.new(name='UVMap')
  for l in d.loops:
   x,y,z=d.vertices[l.vertex_index].co
   if key=='head':uv.data[l.index].uv=(.5+x/.48 if y<0 else .015,(z-1.59)/.6)
   else:uv.data[l.index].uv=(.5+(x-copysign(.084,x))/.132,.5+(z-1.859-.063*(abs(x)-.088))/.096)
 if key=='quilt' and d.vertices[0].co.x<0:
  for item in d.uv_layers.active.data:item.uv.x=1-item.uv.x
 for ca in list(d.color_attributes):d.color_attributes.remove(ca)
 ca=d.color_attributes.new(name='Tint',type='BYTE_COLOR',domain='POINT')
 d.color_attributes.active_color=ca
 d.materials.clear();d.materials.append(m)
 for v in d.vertices:
  x,y,z=v.co;c=color
  if key in ['head','eyes','quilt','locks']:c=(1,1,1)
  if key=='locks' and old==hair:c=(.79,.78,.85)
  if name=='Eyelid':
   f=g((z-1.88)/.024)
   c=rgb('E59974')[:3];c=(c[0]*(1-.24*f),c[1]*(1-.48*f),c[2]*(1-.39*f))
  if name=='Lip':c=rgb('C15F51' if old==lip else 'E98267')[:3]
  if name=='Helix':c=rgb('ED9572')[:3]
  if name=='Arch':c=rgb('432127' if z>1.942 else '301A21')[:3]
  occ=0
  if key not in ('eyes','shades') and v.normal.length>.1:
   q=v.normal.to_track_quat('Z','Y');start=v.co+v.normal*.00055
   for vec in dirs:
    dist=tree.ray_cast(start,q@vec,.053)[3]
    if dist!=None:occ+=1-dist/.053
  f=occ/24*(.32 if key in ('face','lips','head') else .61)
  ca.data[v.index].color=(*(c[i]*(1-f*(.82 if i==0 else 1)) for i in range(3)),1)


