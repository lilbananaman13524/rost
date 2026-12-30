import bpy, math, os
from mathutils import Vector
from math import radians
ROOT=os.path.dirname(os.path.abspath(__file__))
bpy.ops.object.select_all(action="SELECT")
bpy.ops.object.delete(use_global=False)
def mat(name, color, metallic=0, rough=.42, glow=0):
    m=bpy.data.materials.new(name); m.diffuse_color=(*color,1); m.use_nodes=True
    p=m.node_tree.nodes.get("Principled BSDF")
    p.inputs["Base Color"].default_value=(*color,1)
    p.inputs["Metallic"].default_value=metallic
    p.inputs["Roughness"].default_value=rough
    if glow:
        p.inputs["Emission Color"].default_value=(*color,1)
        p.inputs["Emission Strength"].default_value=glow
    return m
mint=mat("Glazed sage",(.23,.48,.38),.15,.3)
ivory=mat("Warm porcelain",(.82,.75,.60),.04,.32)
dark=mat("Graphite",(.025,.047,.055),.35,.27)
gold=mat("Amber",(.92,.44,.12),.3,.31)
light=mat("Mint light",(.39,.98,.69),0,.24,2.1)
ground=mat("Backdrop",(.09,.13,.14),0,.78)
def finish(obj,name,material):
    obj.name=name; obj.data.materials.append(material)
    for p in obj.data.polygons: p.use_smooth=True
    return obj
def block(name,loc,dimensions,r,material):
    bpy.ops.mesh.primitive_cube_add(size=1,location=loc)
    ob=bpy.context.object; ob.dimensions=dimensions
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    b=ob.modifiers.new("Rounded shell","BEVEL"); b.width=r; b.segments=8
    n=ob.modifiers.new("Weighted normals","WEIGHTED_NORMAL")
    return finish(ob,name,material)
def sphere(name,loc,scale,material):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48,ring_count=24,location=loc)
    ob=bpy.context.object; ob.scale=scale
    return finish(ob,name,material)
def cylinder(name,loc,r,depth,material,rot=(0,0,0)):
    bpy.ops.mesh.primitive_cylinder_add(vertices=64,radius=r,depth=depth,location=loc,rotation=rot)
    ob=bpy.context.object
    b=ob.modifiers.new("Edge radius","BEVEL"); b.width=.035; b.segments=5
    ob.modifiers.new("Normals","WEIGHTED_NORMAL")
    return finish(ob,name,material)
def rod(name,a,b,r,material):
    a,b=Vector(a),Vector(b)
    ob=cylinder(name,(a+b)/2,r,(b-a).length,material)
    ob.rotation_euler=(b-a).to_track_quat("Z","Y").to_euler()
    return ob
# An original modular companion robot, facing negative Y.
block("Torso | ceramic shell",(0,0,1.44),(1.2,.72,1.03),.30,mint)
block("Chest | removable plate",(0,-.36,1.50),(.72,.12,.58),.16,ivory)
cylinder("Chest | power ring",(0,-.445,1.51),.18,.065,dark,(radians(90),0,0))
cylinder("Chest | status light",(0,-.485,1.51),.10,.04,light,(radians(90),0,0))
cylinder("Neck | swivel",(0,0,2.0),.21,.28,dark)
block("Head | ceramic shell",(0,0,2.65),(1.75,1.15,1.16),.37,ivory)
block("Head | removable faceplate",(0,-.53,2.65),(1.37,.20,.78),.25,dark)
for x in (-.34,.34):
    block("Face | eye",(x,-.65,2.72),(.18,.06,.29),.088,light)
block("Face | mouth",(0,-.65,2.46),(.22,.045,.065),.03,light)
for side in (-1,1):
    s=side
    cylinder("Head | ear cap",(s*.86,0,2.66),.25,.17,mint,(0,radians(90),0))
    cylinder("Head | amber insert",(s*.95,0,2.66),.12,.07,gold,(0,radians(90),0))
    sphere("Arm | shoulder bearing",(s*.68,0,1.75),(.23,.23,.23),dark)
    rod("Arm | upper arm",(s*.72,0,1.74),(s*.93,-.02,1.38),.17,mint)
    sphere("Arm | elbow",(s*.94,-.02,1.36),(.15,.15,.15),dark)
    rod("Arm | forearm",(s*.95,-.02,1.35),(s*1.04,-.11,1.07),.19,ivory)
    sphere("Arm | mitten",(s*1.05,-.13,.99),(.20,.17,.23),mint)
    rod("Leg | shin",(s*.33,0,1.05),(s*.34,0,.49),.18,dark)
    block("Leg | boot",(s*.36,-.10,.37),(.55,.70,.38),.14,mint)
    block("Leg | sole",(s*.36,-.10,.19),(.57,.72,.10),.045,dark)
rod("Head | antenna",(0,.05,3.18),(.19,.05,3.49),.045,dark)
sphere("Head | antenna tip",(.19,.05,3.51),(.11,.11,.11),gold)
# Select only the model and export the assembled model to glTF.
bpy.ops.object.select_all(action="SELECT")
bpy.ops.export_scene.gltf(filepath=os.path.join(ROOT,"companion.glb"),export_format="GLB",use_selection=True)
# Studio render.
cylinder("Studio | pedestal",(0,0,.02),1.58,.22,ground)
bpy.ops.mesh.primitive_plane_add(size=200,location=(0,0,-.10))
finish(bpy.context.object,"Studio | floor",ground)
def aim(ob,at):
    ob.rotation_euler=(Vector(at)-ob.location).to_track_quat("-Z","Y").to_euler()
def area(name,loc,power,color,size):
    bpy.ops.object.light_add(type="AREA",location=loc)
    ob=bpy.context.object; ob.name=name; ob.data.energy=power; ob.data.color=color; ob.data.shape="DISK"; ob.data.size=size
    aim(ob,(0,0,1.8))
area("Studio | key",(-3,-4,6),900,(1,.85,.67),5)
area("Studio | fill",(4,-2,4),620,(.65,.83,1),4)
area("Studio | rim",(1,3,5),1100,(.58,1,.85),3)
bpy.ops.object.camera_add(location=(5,-9,4.0))
cam=bpy.context.object; aim(cam,(0,0,1.75)); cam.data.type="ORTHO";cam.data.ortho_scale=4.8
scene=bpy.context.scene; scene.camera=cam
scene.render.engine="CYCLES"; scene.cycles.samples=24; scene.cycles.use_denoising=True
scene.world.color=(.22,.22,.22)
scene.render.resolution_x=720;scene.render.resolution_y=720;scene.render.resolution_percentage=100
scene.render.image_settings.file_format="PNG";scene.render.filepath=os.path.join(ROOT,"companion.png")
bpy.ops.object.select_all(action="DESELECT")
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT,"companion.blend"))
bpy.ops.render.render(write_still=True)
print("BLENDER_TEST_SUCCESS")
