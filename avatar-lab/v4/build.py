from pathlib import Path
p=Path(__file__).parent
src=(p.parent/'v3'/'sculpt.py').read_text('utf8')
def replace(a,b):
 global src
 assert a in src,a
 src=src.replace(a,b)
def cut(a,b,value):
 global src
 i=src.index(a);j=src.index(b,i)
 src=src[:i]+value+src[j:]
cut(' # auricle',' trace(\'Naris',""" # Rim turns back toward the skull. The recessed concha faces outwards.
 def aur(u,v,d):
  return (s*(.215+.48*u+.877*d+.007*v/.061),.009+.877*u-.48*d+.10*v,1.805+v)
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
""")
cut(' # curved almond',' for sign in [1,-1]:',""" # Separate eye layers, clipped to a common almond contour.
 def bound(u,sign):
  q=u/.061
  return (.0335 if sign>0 else -.0195)*sqrt(max(0,1-q*q))*(1-.28*q*q-.085*q)
 def eyepoint(u,v,offset=0):
  x=s*(.088+u);z=1.859+v+.103*u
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
 patch('Iris',.029,.031,-.004,.005,.0013,iris,22,6)
 patch('Pupil',.016,.017,-.004,.006,.0025,ink,16,4)
 patch('Catchlight',.0062,.0064,-.004-s*.010,.016,.0034,pearl,9,2)
 patch('Spark',.0021,.0022,-.004+s*.010,-.004,.0033,pearl,6,1)
""")
replace('v=(.041 if sign>0 else -.041*.78)*sin(a)*(1-.29*cos(a)**2)','v=bound(u,sign)')
replace('(.0052 if sign>0 else .0009)','(.0043 if sign>0 else .00085)')
replace("if sign>0:tube('Fold',crease,rose)","if sign>0:tube('Fine crease',crease,rose)")
replace('(.016 if sign>0 else .011)','(.019 if sign>0 else .012)')
replace("138 if len(o.data.vertices)<120 else 330","110 if len(o.data.vertices)<120 else 330")
replace("'HandArm':715","'HandArm':680")
replace("'Twill':1210","'Twill':1120")
replace("'Visage':3350","'Visage':3260")
cut('x=(U-.5)*.132','canvas(1024)\na=tau',"""x=(U-.5)*.062/.029;y=(T-.5)*.066/.031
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
""")
replace("elif name=='White':key='eyes'","""elif name in ('White','Catchlight','Spark'):key='eyes'
 elif name=='Iris':key='iris'
 elif name=='Pupil':key='pupil_L' if d.vertices[0].co.x>0 else 'pupil_R'""")
replace("'eyes':eyeMat,","'eyes':eyeMat,'iris':irisMat,'pupil_R':pupilMat,'pupil_L':pupilMat,")
replace("['head','eyes']","['head','iris']")
replace("(.5+(x-copysign(.084,x))/.132,.5+(z-1.859-.063*(abs(x)-.088))/.096)","(.5+(x-copysign(.084,x))/.062,.5+(z-1.864-.103*(abs(x)-.088))/.066)")
replace("if name=='Eyelid':\n   f=", """if key=='iris':c=(1,1,1)
  if name=='White':
   u=(abs(x)-.088)/.061;height=z-1.859-.103*u*.061
   shade=.24*g((height-.032*sqrt(max(0,1-u*u)))/.013)+.19*abs(u)**3
   c=(1-shade,.92-1.22*shade,.84-1.21*shade)
  if name=='Pupil':c=rgb('100D19')[:3]
  if name=='Eyelid':
   f=""")
replace("if name=='Helix':c=rgb('ED9572')[:3]","""if name=='Helix':
   recess=g((abs(x)-.219)/.013)*g((z-1.807)/.029)
   c=(.84-.26*recess,.33-.20*recess,.18-.11*recess)""")
for a in ["'eyes','shades'","'eyes','lips'","'eyes','lids'"]:
 replace(a,"'iris','pupil_L','pupil_R',"+a)
replace("if key=='eyes':v.co.z","if key in ('eyes','iris','pupil_L','pupil_R'):v.co.z")
replace('mid=1.859+.063*u','mid=1.859+.103*u')
replace('target=mid-.009','target=mid-.006')
replace('(.041 if z>mid else .032)','(.0335 if z>mid else .0195)')
replace('for m in [complexion,eyeMat,','for m in [complexion,eyeMat,pupilMat,')
replace("render('test',-12,1.908,.846,640,640)","render('test',0,1.837,.604,720,540)")
replace("render('body',28,1.14,2.5,440,760)","render('turn',42,1.84,.654,620,520)")
replace("render('side',86,1.92,.88,500,500)","render('side',89,1.84,.626,560,500)")
replace("rost-3","rost-4")
(p/'sculpt.py').write_text(src,'utf8')
exec(compile(src,'sculpt.py','exec'))

