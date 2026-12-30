from pathlib import Path
p=Path(__file__).parent
src=(p.parent/'v4-lina'/'sculpt.py').read_text('utf8')
def rep(a,b):
 global src
 assert a in src,a
 src=src.replace(a,b)
def cut(a,b,value):
 global src
 i=src.index(a);j=src.index(b,i)
 src=src[:i]+value+src[j:]
rep('Lina-v4','Lina-v5')
for a,b in [('1.632,.082','1.632,.071'),('1.666,.130','1.666,.119'),('1.709,.170','1.709,.158'),('1.767,.203','1.767,.199'),('-.020*h(.121,1.801,.067,.048)','-.024*h(.126,1.811,.063,.050)'),('-.019*h(0,1.827,.024','-.016*h(0,1.827,.021'),('-.029*h(0,1.779,.030','-.026*h(0,1.779,.028'),('-.018*h(.027','-.015*h(.025'),('.037 if sign>0 else -.022','.039 if sign>0 else -.024'),('.037 if z>mid else .022','.039 if z>mid else .024'),('.037*arc','.039*arc'),('.14*','.158*'),('.005 if sign>0','.0054 if sign>0'),('s*.013*(1-j','s*.016*(1-j'),('.010*(1-j','.013*(1-j'),('1.709+.017*(x/.067)','1.710+.015*(x/.063)'),('x=.067*(2*t','x=.063*(2*t'),('[.068*(2*t','[.064*(2*t'),('(.019 if s<0 else .013+.006','(.020 if s<0 else .014+.007'),('B95150','B43E54'),('E57968','E76C76'),("E65D52',.56*dab(.126,1.794","EC6264',.63*dab(.128,1.800"),("patch('Iris',.029,.031","patch('Iris',.030,.032"),("patch('Pupil',.016,.017","patch('Pupil',.017,.018"),("(.034,1.928,.001),(.044,1.933,.0065),(.081,1.944,.008),(.113,1.950,.007),(.146,1.941,.0038),(.162,1.931,.0002)","(.035,1.930,.001),(.048,1.934,.006),(.085,1.948,.0075),(.116,1.954,.0058),(.144,1.945,.0031),(.163,1.933,.0002)")]:rep(a,b)
cut('  path=[];a=1.27','  wave(path,',"""  path=[];a=1.37+i*.24+.026*sin(i*2.7+s)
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
""")
rep('else 8\n pts=sample(path,length)','else 14\n pts=sample(path,length)')
rep('110 if len(o.data.vertices)<120 else 330','110 if len(o.data.vertices)==150 or len(o.data.vertices)<120 else 330')
rep('(.042,.239,1.676,.001,.001)','(.042,.270,1.49,.061,.041),(-.012,.258,1.237,.001,.001)')
cut(' # Wavy bob',' def fringe',""" # Temple locks turn forward and rest on the jacket
 wave([(s*.137,-.143,2.093,.031,.026),(s*.204,-.156,2.028,.051,.035),(s*.234,-.125,1.913,.049,.037),(s*.224,-.132,1.790,.045,.033),(s*.259,-.149,1.677,.036,.028),(s*.218,-.170,1.552,.037,.023),(s*.230,-.175,1.464,.030,.021),(s*.163,-.194,1.353+.037*s,.001,.001)],(s,-.5,0))
""")
rep("s*x-.039*(1-i","s*x-.061*(1-i")
rep("(.012*s)*sin", "(.022*s)*sin")
rep('(.216,-.136,1.820,.002,.001)','(.203,-.166,1.810,.027,.016),(.230,-.174,1.683,.002,.001)')
rep('(.209,-.164,1.877,.001,.001)','(.192,-.166,1.863,.010,.009),(.201,-.166,1.800,.001,.001)')
rep("(-.039*s,-.165","(-.061*s,-.165")
rep('(.230,-.127,1.733,.0002)','(.252,-.177,1.704,.006),(.201,-.191,1.551,.004),(.211,-.183,1.462,.0002)')
rep("brush('553333'","brush('633331'")
rep("brush('956653'","brush('AB6B52'")
rep("# Bake short range", """# Tailor corresponding clothing surfaces before baking visibility.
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
# Bake short range""")
rep("  if key in ('face','head','shades'", """  if key=='locks':
   a=ease((z-1.46)/.29)
   weights={'Head':a,'Chest':1-a}
  elif key in ('face','head','shades'""")
rep("1.613,.05,.067","1.613,.041,.067")
rep("1.632,.071","1.632,.078")
rep(".006*h(.073,1.727",".004*h(.064,1.726")
rep(".4*dab(.072,1.729",".32*dab(.064,1.726")
rep(".33*dab(.075,1.73",".21*dab(.065,1.726")
rep("s*.230,-.175,1.464","s*.204,-.146,1.464")
rep("s*.163,-.194,1.353","s*.144,-.166,1.353")
rep("s*.218,-.170,1.552","s*.210,-.149,1.552")
rep("(.201,-.191,1.551,.004),(.211,-.183,1.462","(.196,-.170,1.551,.004),(.197,-.159,1.462")
src=src[:src.index("render('front',0,1.887")]+"""
render('face',16,1.86,.937,600,620)
for a,name in [(0,'front'),(45,'turn'),(90,'side'),(171,'back')]:render(name,a,1.14,2.52,405,720)
"""
(p/'sculpt.py').write_text(src,'utf8')
exec(compile(src,'sculpt.py','exec'))

