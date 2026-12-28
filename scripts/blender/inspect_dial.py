"""给花房调温盘做白模转台与材质校样。以 flower-meter.blend 为输入，不改工程或游戏包。
blender -b .../flower-meter.blend -t 4 --python scripts/blender/inspect_dial.py
"""
import bpy
import math
from mathutils import Vector
from pathlib import Path

scn=bpy.context.scene
parts=tuple(o for o in scn.objects if o.type=='MESH')
assert len(parts)==73, f"调温仪分组与试验要求不符 {len(parts)}"
out=Path(bpy.data.filepath).parent / 'proof'
out.mkdir(parents=True,exist_ok=True)
scn.render.engine='CYCLES'
scn.cycles.samples=5
scn.cycles.max_bounces=3
scn.cycles.use_denoising=True
scn.cycles.device='CPU'
scn.render.resolution_percentage=100
scn.render.resolution_x=516
scn.render.resolution_y=516
scn.render.image_settings.file_format='PNG'
scn.render.film_transparent=False
world=bpy.data.worlds.new('检验用漫射环境')
scn.world=world
world.use_nodes=True
bg=world.node_tree.nodes.get('Background')
bg.inputs[0].default_value=(.104,.151,.173,1)
bg.inputs[1].default_value=.652
scn.view_settings.view_transform='AgX'
scn.view_settings.look='AgX - Medium High Contrast'
# 渲染坐标朝向与游戏看向 -Y 一致，屏幕右手是 +X。
for ob in parts:
    ob.scale.y=-1
camera=bpy.data.cameras.new('等距观察')
cam=bpy.data.objects.new('检验转台',camera)
scn.collection.objects.link(cam)
scn.camera=cam
camera.type='ORTHO'
camera.ortho_scale=.84

def aim(obj,point=(0,0,0)):
    obj.rotation_euler=(Vector(point)-obj.location).to_track_quat('-Z','Y').to_euler()

def lamp(name,power,color,location,size):
    data=bpy.data.lights.new(name,'AREA')
    data.energy=power
    data.color=color
    data.shape='DISK'
    data.size=size
    ob=bpy.data.objects.new(name,data)
    scn.collection.objects.link(ob)
    ob.location=location
    aim(ob)

lamp('软天窗',57,(1,.866,.699),(-1.07,-.85,1.37),1.143)
lamp('凉色侧光',19,(.625,.81,1),(1.41,-1.129,.14),.76)
lamp('轮廓光',67,(1,.751,.504),(.33,1.272,.711),.86)
clay=bpy.data.materials.new('白模')
clay.diffuse_color=(.734,.707,.637,1)
for material in set(m for ob in parts for m in ob.data.materials):
    material.use_nodes=True
    bsdf=material.node_tree.nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value=material.diffuse_color
    metal=material.get("mat")=="metal"
    bsdf.inputs['Metallic'].default_value=.749 if metal else .022
    bsdf.inputs['Roughness'].default_value=.325 if metal else .527

def view(a,name,level=.277):
    cam.location=(math.sin(a)*1.97,-math.cos(a)*1.97,level)
    aim(cam)
    scn.render.filepath=str(out/(name+'.png'))
    bpy.ops.render.render(write_still=True)

bpy.context.view_layer.material_override=clay
for i in range(8):
    view(i*math.pi/4,'clay-'+str(i))
bpy.context.view_layer.material_override=None
view(0,'face',.08)
view(1.019,'rim',.46)
view(2.761,'back',.372)
# 只在此离线检验帧暂时拉开组间距离，避免把分解后的坐标导出给游戏。
for ob in parts:
    ob.location.y={'1':.201,'2':-.069,'3':-.351,'4':.495}[ob.users_collection[0].name[0]]
camera.ortho_scale=1.427
view(.947,'assembly',.374)
print('Dial proofs',out)
