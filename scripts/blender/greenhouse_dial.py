"""Blender 4.5 运行本脚本，输出花房调温仪。游戏按阀杆的真实刻度另外驱动表针。

blender -b --factory-startup --python-exit-code 1 --python scripts/blender/greenhouse_dial.py
原点为轴芯，X 向右，+Y 面朝温室内，Z 向上。单位米。刻度只表示三档设定。
"""
from math import sin, cos, tau, pi
from pathlib import Path
import sys
import bpy

here = Path(__file__).resolve().parent
root = here.parents[1]
sys.path.insert(0, str(here))
from atelier_export import export_asset

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
all_parts, coatings = [], {}
shell = bpy.data.collections.new("1  壳体与铜压条")
face = bpy.data.collections.new("2  搪瓷盘与刻度")
tools = bpy.data.collections.new("3  叶扣与紧固件")
back = bpy.data.collections.new("4  检修盖与温包接头")
for col in [shell, face, tools, back]:
    scene.collection.children.link(col)


def color(key, code, category="flat"):
    m = bpy.data.materials.new(key)
    def linear(v):
        v = int(v, 16)/255
        return v/12.92 if v < .04045 else ((v+.055)/1.055)**2.4
    m.diffuse_color = [linear(code[i:i+2]) for i in (0,2,4)]+[1.]
    m["mat"] = category
    coatings[key] = m


color("clove","563230","metal")
color("bevel","ad684a","metal")
color("worn","d79761","metal")
color("iron","323344","metal")
color("blueblack","414659","metal")
color("shadow","52362e")
color("cream","f5e6bf")
color("biscuit","d3b783")
color("umber","794932")
color("cobalt","496e89")
color("lake","81adb8")
color("sage","849063")
color("herb","456453")
color("burnt","aa482d")
color("saffron","eea245")
color("steel","857667","metal")


def sculpt(collection, name, vertices, faces, colors, smooth=False):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(vertices, [], faces)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    collection.objects.link(obj)
    all_parts.append(obj)
    palette = list(dict.fromkeys(colors))
    for key in palette:
        mesh.materials.append(coatings[key])
    for p, key in zip(mesh.polygons,colors,strict=True):
        p.material_index = palette.index(key)
        p.use_smooth = smooth
    return obj


def radial(r,a,d,offset=(0,0)):
    return offset[0]+r*sin(a),d,offset[1]+r*cos(a)


def wheel(collection,name,rows,n=32,o=(0,0),smooth=False):
    # 圆截面沿轴推进。圆心只生成一次，黄铜表圈和釉盘不相互压面。
    v, f, c, prev = [], [], [], None
    for radius,dye,coat in rows:
        current = []
        for i in range(n if radius else 1):
            current.append(len(v))
            v.append(radial(radius,tau*i/n,dye,o))
        if prev:
            for i in range(n):
                j = (i+1)%n
                if len(current)==1:
                    poly=(prev[i], prev[j], current[0])
                elif len(prev)==1:
                    poly=(prev[0], current[j], current[i])
                else:
                    poly=(prev[i],prev[j],current[j],current[i])
                f.append(poly)
                c.append(coat)
        prev=current
    return sculpt(collection,name,v,f,c,smooth)


def inlay(name,pts,coat,d=.0695):
    # 细纹与刻符压在盘面上，不依赖图片或外部字体。
    return sculpt(face,name,[(x,d,z) for x,z in pts],[tuple(range(len(pts)))],[coat])


def arc(name,a,b,r,R,coat,n,d):
    v,f=[],[]
    for k in range(n+1):
        theta = a+(b-a)*k/n
        v.extend([radial(r,theta,d),radial(R,theta,d)])
        if k:
            i=2*k
            f.append((i-2,i-1,i+1,i))
    return sculpt(face,name,v,f,[coat]*n)


wheel(shell,"铁青底壳",[(0,-.076,None),(.254,-.076,"iron"),(.305,-.043,"blueblack"),
                        (.310,.035,"iron"),(.326,.048,"bevel")])
wheel(shell,"卷边与擦亮的内唇",[(.323,.044,None),(.334,.063,"clove"),(.331,.086,"bevel"),
                        (.316,.097,"worn"),(.286,.097,"bevel"),(.28,.087,"worn"),
                        (.272,.071,"clove"),(.261,.065,"shadow")],smooth=True)
wheel(face,"象牙釉面",[(.264,.066,None),(.248,.066,"biscuit"),(0,.066,"cream")])
for j,(name,dark,light) in enumerate([("雪","cobalt","lake"),("叶","herb","sage"),("日","burnt","saffron")]):
    a=(j-1)*1.02
    arc(name+"外圈",a-.45,a+.45,.226,.244,dark,10,.0672)
    arc(name+"嵌色",a-.443,a+.443,.217,.226,light,10,.0681)
    x,_,z = radial(.147,a,0)
    if j==0:
        for i in range(3):
            th=pi*i/3
            p=lambda r,w:(x+r*sin(th)+w*cos(th), z+r*cos(th)-w*sin(th))
            inlay("霜晶",[p(-.045,0),p(0,-.009),p(.045,0),p(0,.009)],dark,.07+.00035*i)
    if j==1:
        origin, tip = (x-.023,z-.032), (x+.024,z+.043)
        inlay("新叶左半", [origin,(x-.027,z+.001),(x-.009,z+.024),tip],dark,.070)
        inlay("新叶右半", [tip,(x+.021,z+.003),(x+.001,z-.022),origin],light,.070)
    if j==2:
        inlay("朝日",[(x+sin(k*pi/8)*(.044 if k%2 else .029),z+cos(k*pi/8)*(.044 if k%2 else .029))
                     for k in range(16)],"saffron",.0696)
        inlay("日核",[(x+sin(k*pi/5)*.021,z+cos(k*pi/5)*.021) for k in range(10)],dark,.0704)
    for i in range(-2,3):
        b=a+.17*i
        arc("标齿",b-.016,b+.016,.187 if not i else .199,.216,"umber",1,.0691)

# 下沿一双方向相反的羽叶，中央留给指针配重。
for hand in (1,-1):
    for j in range(4):
        t=.238*j+.21
        a=pi+hand*t
        def at(da,r):
            return (sin(a+da*hand)*r,cos(a+da*hand)*r)
        inlay("羽叶",[at(-.031,.212),at(.027,.175),at(.215,.144),at(.137,.187)],
              "bevel" if j%2 else "umber")
        arc("卷草茎",a,a+.26*hand,.21,.216,"biscuit",3,.0699)

for j in range(6):
    angle=tau*(j+.5)/6
    x,_,z=radial(.301,angle,0)
    wheel(tools,"一字铆钉",[(.013,.096,None),(.011,.104,"iron"),(.008,.107,"steel"),
          (0,.107,"worn")],6,(x,z))
    def slot(u,w):
        return (x+u*cos(angle)+w*sin(angle),z+u*sin(angle)-w*cos(angle))
    inlay("槽口",[slot(-.006,-.0018),slot(.006,-.0018),slot(.006,.0018),slot(-.006,.0018)],"iron",.108)
wheel(tools,"指针轴套",[(.049,.065,None),(.048,.079,"clove"),(.042,.084,"bevel"),
                     (.028,.084,"worn"),(0,.084,"blueblack")],14)
# 背面留出黄铜温包接头。深色钢盖和壳之间是压紧的卷边，四颗螺钉各有转角。
# 游戏中铜管从六方接头的端面穿出，绕过盖沿，上接气窗拉杆套。
wheel(back,"检修盖与压边",[(0,-.097,None),(.164,-.097,"blueblack"),(.172,-.105,"bevel"),
                          (.19,-.105,"worn"),(.199,-.0756,"clove")],18)
wheel(back,"测温管六方接头",[(0,-.156,None),(.044,-.156,"iron"),(.059,-.149,"worn"),
                           (.063,-.104,"bevel"),(.074,-.0965,"clove")],6)
for j in range(4):
    angle=tau*(j+.5)/4
    x,_,z=radial(.145,angle,0)
    wheel(back,"检修钉",[(0,-.115,None),(.014,-.115,"worn"),(.019,-.096,"steel")],6,(x,z))
    beta=angle+.38*j
    def notch(u,w):
        return (x+u*cos(beta)-w*sin(beta),-.1161,z+u*sin(beta)+w*cos(beta))
    sculpt(back,"一字槽",[notch(-.011,-.003),notch(.011,-.003),notch(.011,.003),notch(-.011,.003)],
           [(0,1,2,3)],["iron"])
# 三枚叶形浅浮雕沿接头围一周，叶尖向里，背光时靠折面辨认。
for j in range(3):
    a=tau*j/3
    sculpt(back,"合叶铸印",[radial(r,a+da,d) for r,da,d in [
        (.077,0,-.0971),(.118,-.213,-.0971),(.159,.041,-.0971),(.121,.195,-.0971),(.115,.054,-.107)]],
        [(1,0,4),(2,1,4),(3,2,4),(0,3,4)],["steel","bevel","clove","steel"])

# 保存分件源文件到本机验收目录，游戏包只带合并的低面网格。
work = root.parent / "Desktopia-evidence/B9/main/wintergarden"
work.mkdir(parents=True,exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=str(work/"flower-meter.blend"),check_existing=False)
asset = export_asset("castleThermoscope",all_parts,root/"renderer/art/meshes/castleThermoscope.js",
                     scene="castle", budget=1580)
print("Dial",len(all_parts),"parts",len(asset["f"])//4,"faces")
