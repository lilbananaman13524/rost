from pathlib import Path
outpath=Path(__file__).parent
src=(Path(__file__).parent.parent/'v2-hair'/'sculpt.py').read_text('utf8')
def swap(a,b,c):
 global src
 i=src.index(a);j=src.index(b,i);src=src[:i]+c+src[j:]
def rep(a,b):
 global src
 assert a in src,a
 src=src.replace(a,b)
swap("head=grid","def flush","""def az(i):
 t=i/40
 return copysign(1.38*abs(t)**1.37,t)
A=[az(i) for i in range(-40,41)]+[1.38+(tau-2.76)*i/22 for i in range(1,22)]
Z=[1.605+.571*t for t in seq(78)]+[1.687+.115*(i+.33)/33 for i in range(33)]
head=grid('Visage',[[skull(a,z) for a in A] for z in sorted(Z)],skin)
""")
rep('-.015*h(.123,1.808,.061,.041)','-.020*h(.121,1.801,.067,.048)')
rep('-.037*h(0,1.778,.031,.026)','-.034*h(0,1.779,.033,.024)')
rep('-.019*h(.027,1.773,.015,.013)','-.021*h(.027,1.773,.016,.014)')
rep('.005*h(.068,1.721,.012,.012)', '.006*h(.073,1.727,.015,.014)')
rep('1.711+.011*(x/.067)**2+.002*sin(x*24)','1.709+.019*(x/.071)**2+.003*sin(x*24)')
rep('.066*(2*t-1)', '.071*(2*t-1)');rep('.067*(2*t-1)', '.072*(2*t-1)')
rep('seq(56)','seq(26)');rep('for k in seq(12):','for k in seq(4):')
rep('for t in seq(12):','for t in seq(5):');rep('for a in angles(64):','for a in angles(32):')
swap(" disc('Outer iris'"," for sign in","")
rep('.043,0,0,0,white','.041,0,0,0,white');rep('(.043 if sign>0 else -.043*.78)','(.041 if sign>0 else -.041*.78)')
rep('seq(48):','seq(22):');rep('for k in seq(10):','for k in seq(5):')
rep('(.019 if sign>0 else .017)','(.016 if sign>0 else .014)')
rep('.0045 if sign>0 else .0012','.0052 if sign>0 else .0009')
rep('.0115),(.122,1.947','.0125),(.122,1.943')
swap(' for x,z,r in [(.115','# lip','')
rep('length=32 if fine else 26','length=11 if path[0][1]<-.09 else 8')
swap(' angles2=', 'for s in [-1,1]:',""" angles2=angles(12 if length==11 else 9)
 grid('Sculpted wave',[[surf(i,a) for a in angles2] for i in range(length+1)],m)
""")
rep('(.039*cos(l)-.014*cos(l*2)+.014*cos(13*k+phase+t)+.006*cos(21*k-t*2))','(.014*cos(l))')
rep('(.012 if s==1 else -.012)','(.017 if s==1 else -.009)')
rep('(.085,-.219,1.932','(.080,-.219,1.955')
rep('angles(128)] for t in seq(48)','angles(28)] for t in seq(11)')
rep('seq(24):','seq(10):');rep('angles(48):','angles(24):');rep('seq(14)[1:]','seq(5)[1:]')
rep('for j in range(6):\n  a=1.49','for j in range(0):\n  a=1.49')
rep('for j in range(2):\n  y=-.13','for j in range(0):\n  y=-.13')
rep('angles(64)] for t in seq(10)','angles(22)] for t in seq(2)')
rep('seq(80)],black','seq(22)],black')
rep('qs=[-1+i/80 for i in range(80)]','qs=[-1+i/20 for i in range(20)]')
swap(' o=grid(\'Quilt',' def placket',""" o=grid('Quilt',[[panel(q,t) for q in strip] for t in seq(24)],ivory,False,False)
 for j in (0,4):
  tube('Welt',[(*panel(q,j/4,.001),.0035) for q in strip],trim,n=4,axis=(0,0,1))
""")
swap(' for i in range(73):',' def pocket','')
rep('seq(50)] for t in seq(18)','seq(14)] for t in seq(4)')
rep('seq(12)] for v in seq(8)','seq(4)] for v in seq(3)')
swap('for s in [-1,1]:\n for a in [1.525','slot=\'kicks\'','')
rep('angles(56)] for data in sample(path,len(path)*4)','angles(18)] for data in path')
swap(" for j in range(3):\n  for k in [-1,1]:\n   oval('Perforation'","if 'body'","")
rep(' if res:pts=sample(pts,res)',""" if res:pts=sample(pts,res)
 if name not in ['Thumb','Digit']:
  n=5 if name in ['Arch','Lash','Acetate','Placket','Expression'] else 4
  length={'Arch':13,'Lash':20,'Fold':14,'Expression':22,'Accent':11,'Placket':24,'Zip tape':24,'Collar piping':17,'Welt':18,'Rib':24,'Naris':7,'Pocket lip':8,'Pocket':8,'Lace':4,'Acetate':22,'Rand':20}.get(name,9)
  if len(pts)>length+1:pts=[pts[round(i*(len(pts)-1)/length)] for i in range(length+1)]""")
rep(' x,y,z=c;w,d,h=size',' n=min(8,n)\n x,y,z=c;w,d,h=size')
rep(' return obj(name,sum(rows,[]),fs,m,cap,sub)',""" o=obj(name,sum(rows,[]),fs,m,cap,sub)
 if name in ('Sculpted wave','Quilt'):
  uv=o.data.uv_layers.new(name='UVMap')
  for p in o.data.polygons:
   seamface=wrap and n-1 in [v%n for v in p.vertices]
   for idx in p.loop_indices:
    i,j=divmod(o.data.loops[idx].vertex_index,n)
    uv.data[idx].uv=((n if seamface and j==0 else j)/(n if wrap else n-1),i/(l-1))
 return o""")
rep('# Shared bind pose',open(outpath/'paint.py',encoding='utf8').read()+'\n# Shared bind pose')
rep("bone('Neck'", """bone('Chest',(0,0,1.18),(0,0,1.492),'Spine')
bone('Neck'""")
rep("1.649),'Spine'","1.649),'Chest'")
rep(" for labels,points,parent", """ bone('Clavicle'+side,(0,0,1.421),(.227*s,0,1.421),'Chest')
 for labels,points,parent""")
rep(".686)],'Spine')",".686)],'Clavicle'+side)")
rep(" key=o['slot']"," key=o['slot']")
swap(" if key=='skin' and"," groups.setdefault","")
rep("if key in ['head','face']:","if key in ['head','face','eyes','lips']:")
rep("['JawWidth','Smile','Nose']","['JawWidth','Smile','Nose','BrowUp','Blink']")
rep("    if name=='JawWidth'", """    if name=='BrowUp' and y<-.10:v.co.z+=.016*g((z-1.942)/.027)*g((abs(x)-.096)/.085)
    if name=='Blink' and key in ('face','eyes') and y<-.105 and abs(x)>.024:
     u=abs(x)-.088
     mid=1.859+.063*u
     target=mid-.009*max(0,1-(u/.061)**2)
     if key=='eyes':v.co.z=target+(z-mid)*.012;v.co.y+=.014
     elif abs(z-mid)<.062 and abs(u)<.074:
      extent=sqrt(max(0,1-min(1,abs(u/.061))**2))*(1-.29*(u/.061)**2)
      a=1-ease((abs(z-mid)-extent*(.041 if z>mid else .032)-.002)/.014)
      v.co.z+=(target-z)*a;v.co.y-=.009*a
    if name=='JawWidth'""")
rep("('face','head','shades','hair','ears')","('face','head','shades','hair','ears','eyes','lips','locks')")
rep("{'Neck':a,'Spine':1-a}","{'Neck':a,'Chest':1-a}")
rep("a=ease((z-.87)/.31);weights={'Spine':a,'Hips':1-a}","a=ease((z-.87)/.23);c=ease((z-1.11)/.25);weights={'Spine':a-c,'Hips':1-a,'Chest':c}")
rep("o['rig']='rost-2'","o['rig']='rost-3'")
src=src[:src.index('camera(-24,1.139')]+(outpath/'finish.py').read_text('utf8')
(outpath/'sculpt.py').write_text(src,'utf8')
exec(compile(src,'sculpt.py','exec'))


