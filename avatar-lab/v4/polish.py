from pathlib import Path
p=Path(__file__).parent
src=(p/'first.py').read_text('utf8')
def rep(a,b):
 global src
 assert a in src,a
 src=src.replace(a,b)
rep('.215+.48*u+.877*d+.007*v/.061','.212+.44*u+.898*d+.009*v/.061-.012*ease((-v-.016)/.038)')
rep('.009+.877*u-.48*d','.009+.898*u-.44*d')
rep('1.805+v','1.809+v')
rep("  if sign>0:tube('Fine crease',crease,rose)","")
rep("complexion=tex", """u=(D-.088)/.061
arc=np.sqrt(np.clip(1-u*u,0,1))
creaseZ=1.859+.103*(D-.088)+.0335*arc*(1-.28*u*u-.085*u)+.013*arc**.6
brush('83392F',.54*G((Z-creaseZ)/.0019)*arc)
brush('FFCD99',.44*G((Z-creaseZ+.004)/.0035)*arc)
complexion=tex""")
rep('(.019 if sign>0 else .012)','(.019 if sign>0 else .016)')
rep("(.003 if sign>0 else .0006)","(.003 if sign>0 else -.001)")
rep("for m in [complexion,eyeMat,pupilMat,", """# Explicit tint for glTF importers that ignore the Blender MixRGB socket.
import struct,json
asset=out/'Mika.glb'
raw=asset.read_bytes()
end=20+struct.unpack_from('<I',raw,12)[0]
doc=json.loads(raw[20:end])
material=next(item for item in doc['materials'] if item['name']=='09 Iris')
material['pbrMetallicRoughness']['baseColorFactor']=list(tint.inputs[2].default_value)
js=json.dumps(doc,separators=(',',':')).encode()
js+=b' '*(-len(js)%4)
asset.write_bytes(raw[:8]+struct.pack('<II',len(raw)-end+20+len(js),len(js))+b'JSON'+js+raw[end:])
for m in [complexion,eyeMat,pupilMat,""")
rep("render('test',0,1.837,.604,720,540)","render('test',0,1.837,.604,848,632)")
rep("render('side',89,1.84,.626,560,500)","render('side',89,1.84,.626,560,500)\nS.cycles.samples=12\nrender('Mika-v4',12,1.871,.892,1056,1152)")
(p/'sculpt.py').write_text(src,'utf8')
exec(compile(src,'sculpt.py','exec'))
