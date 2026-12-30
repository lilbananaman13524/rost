"""Modular swept locks, active collection per cut, unified skeleton. Blender 5.3."""
from pathlib import Path
import bpy as b,bmesh,random
from math import *
from mathutils import Vector as V
out=Path(__file__).parent
web=out.parents[1]/'public'/'avatars'
b.ops.wm.open_mainfile(filepath=str(out/'Mika-Studio.blend'))
b.context.preferences.filepaths.save_version=0
rig=b.data.objects['Mika']
mat=b.data.objects['Mika_locks'].data.materials[0]
for o in list(b.context.scene.objects):
 if o.type=='MESH' and o.get('slot'):b.data.objects.remove(o,do_unlink=True)
S=b.context.scene
def clamp(x):return max(0,min(1,x))
def ease(x):t=clamp(x);return t*t*(3-2*t)
def spline(points,t):
 f=clamp(t)*(len(points)-1);i=min(int(f),len(points)-2);u=f-i
 a,c,d,e=[points[min(max(j,0),len(points)-1)] for j in [i-1,i,i+1,i+2]]
 return tuple(y+.5*u*((z-x)+u*((2*x-5*y+4*z-w)+u*(3*(y-z)+w-x))) for x,y,z,w in zip(a,c,d,e))
def grid(rows,tone=1,repeat=1):
 n=len(rows[0]);start=len(verts)
 for i,row in enumerate(rows):
  t=i/(len(rows)-1)
  for j,point in enumerate(row):
   verts.append(point);colors.append(tone*(.67+.33*sin(pi*t)**.6))
   if i:
    k=start+(i-1)*n+j;h=start+(i-1)*n+(j+1)%n
    faces.append((k,h,h+n,k+n))
    a=j/n*repeat;c=(j+1)/n*repeat
    v=(i-1)/(len(rows)-1)
    uv.append([(a,v),(c,v),(c,t),(a,t)])
 for i in [0,len(rows)-1]:
  faces.append(tuple(start+i*n+j for j in range(n)));uv.append([(.25,.05)]*n)
def lock(path,axis=(0,-1,.1),q=.68,N=11,M=8,tone=None):
 guide=V(axis);pts=[spline(path,i/N) for i in range(N+1)];vs=[V(p[:3]) for p in pts];rows=[]
 phase=rng.random()*tau
 for i,p in enumerate(vs):
  t=i/N;a=(vs[min(i+1,N)]-vs[max(i-1,0)]).normalized()
  u=a.cross(guide)
  if u.length<.0001:u=a.orthogonal()
  u.normalize();guide=u.cross(a).normalized()
  r=max(.0006,pts[i][3]);row=[]
  for j in range(M):
   ang=tau*j/M+.23*sin(4*t+phase)
   row.append(p+(u*cos(ang)+guide*(q*sin(ang)))*r*(1+.028*cos(ang*4+phase)))
  rows.append(row)
 grid(rows,tone or rng.uniform(.72,1.08))
def cap():
 rows=[]
 for k in range(13):
  row=[]
  for j in range(36):
   a=tau*j/36
   end=1.79-.66*cos(a)-.085*cos(a)**2+.052*sin(5*a+.6)+.046*sin(8*a)
   if style in (1,7,9):end-=.055
   t=.01+(end-.01)*k/12
   r=.245+.004*cos(13*a+t*3)
   row.append((r*sin(a)*sin(t),.017-r*cos(a)*sin(t),1.955+.277*cos(t)))
  rows.append(row)
 rows.append([(x*.81,y*.81,z+.022) for x,y,z in rows[-1]])
 grid(rows,.69,5)
def bun(x,y,z,r):
 n=5 if r<.05 else 9
 for j in range(n):
  a=j*tau/n
  path=[]
  for k in range(7):
   t=k/6;u=t*pi;theta=a+1.9*t
   path.append((x+r*sin(u)*cos(theta),y+r*sin(u)*sin(theta),z-r*.94*cos(u),r*(.18+.30*sin(u))))
  lock(path,(cos(a),sin(a),0),.9,7 if r<.05 else 10,7)
def strand(s,path,**kw):lock([(s*x,y,z,r) for x,y,z,r in path],**kw)
def temple(s,long=False):
 path=[(.104,-.17,2.154,.025),(.188,-.168,2.079,.047),(.218,-.122,1.982,.036),(.205,-.13,1.919,.021)]
 if long:path.extend([(.19,-.148,1.844,.017),(.216,-.136,1.758,.012),(.196,-.118,1.706,.001)])
 else:path.append((.223,-.089,1.862,.001))
 strand(s,path,axis=(s,-.5,.1),N=15)
def drape(length,curly=False,slant=0):
 for j in range(14):
  a=1.20+j*(tau-2.40)/13
  f=(1-cos(a))/2
  path=[]
  for k in range(9):
   t=k/8;z=2.16-length*t+.025*sin(2*j)*t+slant*sin(a)*t
   r=.117+.143*ease(t*3)+(.033*sin(15*t+j) if curly else .012*sin(6*t+j))-.057*ease((t-.86)/.14)
   bias=a+.11*sin((14 if curly else 5)*t+j*.72)
   y=.021-r*cos(bias)+ease((1.83-z)/.36)*(.21*(1-f)*1.6+.039)
   path.append((r*sin(bias),y,z,(.059+.007*cos(j))*min(1,.48+3*t,8.1*(1-t))+.001))
  lock(path,(sin(a),-cos(a),0),.76,16 if curly else 12,7)
def swept(s):
 for j in range(1 if style in (15,18) else 3):
  a=.06*j
  strand(s,[(.008,-.09+a,2.15,.023),(.087,-.161+a,2.18+.012*j,.055),(.184,-.166+a,2.11+.015*j,.066),(.235,-.085+a,2.00,.047),(.248,.047+a,1.945,.005)],axis=(s*.5,-1,1))
def bangs(n=8):
 for j in range(n):
  t=(j-(n-1)/2)/(n/2)
  lock([(t*.076,-.084,2.185,.020),(t*.142,-.169,2.139,.049),(t*.174,-.218+.055*t*t,2.055,.046),(t*.202,-.228+.064*t*t,1.991-.027*t*t,.033),(t*.215-.011,-.223+.079*t*t,1.967-.041*t*t+.008*cos(4*j),.003)],N=10)
def tail(x,y,z,s,length,braid=False):
 for j in range(3 if braid else 6):
  path=[]
  for k in range(13):
   t=k/12;a=t*(17 if braid else 4)+j*tau/(3 if braid else 6)
   r=(.029 if braid else .044)*(.54+.46*sin(pi*t))
   xx=x+s*(.068*sin(t*pi)+.031*sin(8*t))+r*cos(a)
   yy=y+.12*sin(t*pi*.82)+r*sin(a)
   path.append((xx,yy,z-length*t,(.033 if braid else .043)*(.82+.22*sin(t*pi))*min(1,8*(1-t))+.002))
  lock(path,(s,.6,0),.95,20 if braid else (12 if style==15 else 15),7)
def make():
 cap()
 if style in (1,2,3,4,5,6,7,8,9):
  for s in [-1,1]:
   if style not in (1,7,9):temple(s)
   for i in range(4):
    a=1.37+i*.49
    lock([(s*r*sin(a+b),.02-r*cos(a+b),z,w) for r,z,w,b in [(.12,2.128,.01,-.4),(.205,2.103,.053,-.24),(.238,1.996,.061,0),(.241,1.902,.032,.17),(.211,1.834-.04*i,.001,.20)]],(s*sin(a),-cos(a),0),.53,8,7)
 if style==1:
  for i in range(11):
   t=(i-5)/5
   lock([(t*.129,.072,2.166,.013),(t*.163,-.022,2.228-.067*t*t,.046),(t*.177,-.143,2.177-.06*t*t,.041),(t*.178+.038,-.18,2.112-.056*t*t,.001)],(0,0,1),.6,8,7)
 if style==2:
  for k in range(3):
   for j in range(6):
    t=(j-2.5)/3;y=-.167+k*.105
    lock([(t*.18,y+.05,2.087,.034),(t*.219,y,2.165-.035*t*t,.064),(t*.243+.018,y+.01,2.228-.052*t*t,.045),(t*.302+.046,y+.078,2.286+.055*rng.random()-.068*t*t,.001)],(0,-1,.1),.93,8,7)
 if style==3:
  for i in range(8):
   t=(i-3.5)/4
   lock([(t*.191,-.14,2.025,.02),(t*.18-.05,-.216+.07*t*t,2.135,.059),(t*.179+.013,-.179,2.258-.067*t*t,.068),(t*.172+.089,-.045,2.28-.078*t*t,.064),(t*.156+.065,.094,2.174,.043),(t*.15,.225,1.975,.001)],(0,-1,.3),.84,15)
 if style==8:
  for i in range(10):
   t=(i-4.5)/5;h=0
   lock([(t*.205,-.166+.056*t*t,2.01,.018),(t*.213,-.206+.065*t*t,2.088,.044),(t*.212+.022,-.154,2.192-.077*t*t+h,.057),(t*.198+.042,-.015,2.242-.091*t*t+h,.056),(t*.163,.147,2.18-.078*t*t,.054),(t*.165,.224,2.027,.001)],(0,-1,0),.75,14)
 if style==4:
  for j in range(7):
   v=j/6
   lock([(-.146,-.075+.13*v,2.12,.021),(-.07,-.215+.23*v,2.132+.095*v,.052),(.075,-.242+.24*v,2.077+.162*v,.061),(.195,-.178+.191*v,2.073+.078*v,.051),(.254,-.051+.173*v,2.036,.028),(.232,.102+.067*v,1.915,.001)],(0,-1,.7),.76,14)
  for j in range(3):strand(-1,[(.13,-.116+j*.058,2.125,.023),(.212,-.114+j*.06,2.093,.049),(.25,.012+j*.048,1.999,.03),(.224,.09+j*.027,1.942,.001)])
 if style==5:bangs(10)
 if style==6:
  for k,n in [(0,6),(1,11),(2,15)]:
   for j in range(n):
    a=tau*(j+.26*k)/n;phi=.23+.37*k
    center=V((.232*sin(a)*sin(phi),.012-.232*cos(a)*sin(phi),1.963+.265*cos(phi)))
    norm=V((sin(a)*sin(phi),-cos(a)*sin(phi),cos(phi)))
    u=V((cos(a),sin(a),0));v=norm.cross(u)
    lock([(*(center+(.061*cos(t*5)*u+.055*sin(t*5)*v)+norm*(.044*sin(t*pi))),.008+.040*sin(t*pi)**.5) for t in [i/8 for i in range(9)]],norm,.94,9,7)
 if style==7:
  for i in range(10):
   a=-1.04+.305*i
   lock([(.026*sin(i)+.016*k,r*sin(a+.105*k),1.966+r*cos(a+.105*k),w) for k,(r,w) in enumerate([(.174,.04),(.267,.069),(.323,.054),(.364+.028*sin(i),.002)])],(1,0,0),1.05,9)
 if style in (9,12,13,14,15,18):
  for j in range(12):
   a=tau*j/12
   path=[]
   for t in [0,.23,.46,.74,1]:
    phi=(1.74-.65*cos(a)-.12*cos(a)**2)*(1-t)+.055
    path.append((.248*sin(a)*sin(phi),.016-.249*cos(a)*sin(phi)+.085*t**3,1.955+.284*cos(phi),.012+.047*sin(pi*t)**.7))
   lock(path,(sin(a),-cos(a),.34),.48,10,7)
  if style==9:bun(0,.224,2.142,.092)
  if style==12:bun(0,.074,2.278,.113)
  if style==14:tail(0,.205,2.21,.18,.84);bun(0,.193,2.19,.063)
  for s in [-1,1]:
   if style!=9:temple(s,True)
   if style==13:bun(.196*s,.042,2.168,.097)
   if style in (15,18):
    braid=style==18
    tail(.222*s,.093 if not braid else .115,2.016 if not braid else 1.925,s,.651 if not braid else .622,braid)
    bun(.222*s,.093,2.016 if not braid else 1.925,.048)
    swept(s)
 if style in (16,17,19):
  drape({16:.89,17:.46,19:.619}[style],style==19,.119 if style==17 else 0)
  if style==16:bangs()
  else:
   for s in [-1,1]:swept(s)
  for s in [-1,1]:temple(s,True)

def export(objects,style):
 b.ops.object.select_all(action='DESELECT')
 for o in objects+[rig]:o.hide_set(False);o.select_set(True)
 b.context.view_layer.objects.active=rig
 b.ops.export_scene.gltf(filepath=str(web/f'hair{style}.glb'),use_selection=True,export_extras=True,export_materials='NONE',export_animations=False,export_vertex_color='ACTIVE',export_all_vertex_colors=True)
 for o in objects:o.hide_set(True);o.hide_render=True
for style in range(20):
 if style in (0,10,11):
  file,base={0:('v4/Mika-v4','Mika'),10:('v5/Lina-v5','Lina'),11:('v4-lina/Lina-v4','Lina')}[style]
  with b.data.libraries.load(str(out.parent/(file+'.blend'))) as (src,dst):
   dst.objects=[base+'_locks',base+'_hair']
  for o in dst.objects:
   S.collection.objects.link(o);o.parent=rig
   if style==0 and o['slot']=='locks':
    for v in o.data.vertices:
     x,y,z=v.co
     k=exp(-((x+.087)/.097)**2)*ease((-y-.125)/.08)*ease((2.09-z)/.115)
     v.co.x-=.016*k;v.co.y+=.002*k;v.co.z+=.032*k
    o.data.update()
   for m in o.modifiers:
    if m.type=='ARMATURE':m.object=rig
   o.name=f'Hair{style}_'+o['slot']
 verts=[];faces=[];uv=[];colors=[];rng=random.Random(384+style)
 if style in (0,10,11):
  for s in (-1,1):
   strand(s,[(.008,.005,2.185,.012),(.039,.071,2.238,.057),(.066,.158,2.205,.081),(.097,.228,2.128,.070),(.124,.248,2.031,.003)],axis=(0,1,1),N=7,M=6)
 else:make()
 d=b.data.meshes.new(f'Cut{style}');d.from_pydata(verts,[],faces);d.update()
 layer=d.uv_layers.new(name='UVMap')
 for f,coords in zip(d.polygons,uv):
  for i,t in zip(f.loop_indices,coords):layer.data[i].uv=t
 bm=bmesh.new();bm.from_mesh(d);bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces));bm.to_mesh(d);bm.free()
 for f in d.polygons:f.use_smooth=True
 o=b.data.objects.new(f'Hair{style}',d);S.collection.objects.link(o);o['slot']='locks';o['rig']='rost-4'
 d.materials.append(mat)
 tint=d.color_attributes.new(name='Tint',domain='POINT',type='BYTE_COLOR');d.color_attributes.active_color=tint
 head=o.vertex_groups.new(name='Head');chest=o.vertex_groups.new(name='Chest')
 for i,(v,c) in enumerate(zip(verts,colors)):
  tint.data[i].color=(c,c,c,1)
  a=ease((v[2]-1.46)/.29)
  if a>0:head.add([i],a,'REPLACE')
  if a<1:chest.add([i],1-a,'REPLACE')
 o.parent=rig;o.modifiers.new('Deform','ARMATURE').object=rig
 if style in (0,10,11):
  base=next(ob for ob in dst.objects if ob['slot']=='locks')
  d.uv_layers.active.name=base.data.uv_layers.active.name
  b.ops.object.select_all(action='DESELECT')
  base.hide_set(False);base.select_set(True);o.select_set(True)
  b.context.view_layer.objects.active=base
  b.ops.object.join()
  export(dst.objects,style)
 else:export([o],style)
 print('Cut',style,sum(len(f)-2 for f in faces))
for o in S.objects:
 if o.name.startswith('Hair12'):o.hide_set(False);o.hide_render=False
b.ops.wm.save_as_mainfile(filepath=str(out/'Hairstyles.blend'),compress=True)
