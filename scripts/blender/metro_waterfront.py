"""维洛拉港原创海岸作品，Blender 4.5 后台建模。以米为单位，重建 JS 离线资产。
blender --background --factory-startup --python-exit-code 1 --python scripts/blender/metro_waterfront.py
"""
import os
import sys
import math
import json
import re
from math import sin, cos, pi, exp, atan2
from pathlib import Path

import bpy
from mathutils import Matrix, Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
from atelier_export import export_asset

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'renderer/art/meshes'
BLENDS = ROOT.parent / 'Desktopia-evidence/B9/town/blends'
XY = 4 * 1.155 / 2.83
TAU = 2 * pi


def new():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.unit_settings.system = 'METRIC'


def pigment(name, rgb, kind='flat'):
    def linear(x):
        x = x / 255
        return x / 12.92 if x < .04045 else ((x + .055) / 1.055) ** 2.4

    mat = bpy.data.materials.new(name)
    mat.diffuse_color = [linear(c) for c in bytes.fromhex(rgb.strip('#'))] + [1]
    mat['mat'] = kind
    mat.metallic = .79 if kind == 'metal' else 0
    mat.roughness = .21 if kind in ('metal', 'glass') else .48
    return mat


def emit(name, budget, *, scene=None):
    BLENDS.mkdir(parents=True, exist_ok=True)
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(BLENDS / (name + '.blend')), check_existing=False)
    export_asset(name, bpy.context.scene.objects, OUT / (name + '.js'), budget=budget, scene=scene)


def mesh(name, points, faces, mat, smooth=False, bevel=None, segments=2):
    geo = bpy.data.meshes.new(name)
    geo.from_pydata(points, [], faces)
    geo.update()
    obj = bpy.data.objects.new(name, geo)
    bpy.context.collection.objects.link(obj)
    if isinstance(mat, (tuple, list)):
        for color in mat:
            obj.data.materials.append(color)
    else:
        obj.data.materials.append(mat)
    if smooth:
        for p in geo.polygons:
            p.use_smooth = True
    if bevel:
        b = obj.modifiers.new('圆角', 'BEVEL')
        b.width = bevel
        b.segments = segments
        b.limit_method = 'ANGLE'
        b.angle_limit = .48
        b.harden_normals = True
        n = obj.modifiers.new('面加权法线', 'WEIGHTED_NORMAL')
        n.keep_sharp = True
    return obj


def line(name, points, radius, mat, closed=False, sides=1):
    geo = bpy.data.curves.new(name, 'CURVE')
    geo.dimensions = '3D'
    geo.resolution_u = 1
    geo.bevel_depth = radius
    geo.bevel_resolution = sides
    geo.use_fill_caps = not closed
    shape = geo.splines.new('POLY')
    shape.points.add(len(points) - 1)
    shape.use_cyclic_u = closed
    for v, p in zip(shape.points, points):
        v.co = (*p[:3], 1)
        if len(p) > 3:
            v.radius = p[3]
    obj = bpy.data.objects.new(name, geo)
    bpy.context.collection.objects.link(obj)
    geo.materials.append(mat)
    return obj


def block(name, pos, size, color, bevel=.012, segments=1):
    x, y, z = pos
    a, b, c = (s * .5 for s in size)
    points = [(x + dx, y + dy, z + dz) for dz in (-c, c)
              for dx, dy in ((-a, -b), (a, -b), (a, b), (-a, b))]
    return mesh(name, points, [(0, 3, 2, 1), (4, 5, 6, 7)] + [
        (i, (i+1) % 4, (i+1) % 4 + 4, i+4) for i in range(4)], color, bevel=bevel, segments=segments)


def loft(name, rings, mat, smooth=True, closed=True, reverse=False):
    n = len(rings[0])
    faces = []
    for j in range(len(rings)-1):
        for i in range(n):
            a = j*n+i
            b = j*n+(i+1) % n
            faces.append((a, b, b+n, a+n))
    if closed:
        faces += [tuple(range(n-1, -1, -1)), tuple(range((len(rings)-1)*n, len(rings)*n))]
    obj = mesh(name, [p for row in rings for p in row], [f[::-1] for f in faces] if reverse else faces, mat, smooth)
    if closed:
        obj.data.polygons[-1].use_smooth = False
        obj.data.polygons[-2].use_smooth = False
    return obj


def spindle(name, center, profile, mat, n=24, yscale=1):
    x, y, z = center
    return loft(name, [[(x+r*cos(i*TAU/n), y+r*yscale*sin(i*TAU/n), z+h)
                         for i in range(n)] for h, r in profile], mat)


def lettering():
    """六行字模。字面各自居中在 y 为行号的平面，现场投影到不同方向和尺寸的门楣。"""
    new()
    amber = pigment('粉贝漆', 'e4cda2', 'glow')
    src = Path(os.environ.get('DESKTOPIA_SIGN_FONT') or
               ROOT.parent / 'Desktopia-evidence/B9/main/fonts/Vellora/AlmendraSC-Regular.ttf')
    if not src.is_file():
        raise RuntimeError('门楣字稿使用 Almendra SC。设置 DESKTOPIA_SIGN_FONT 指向字体，来源与校验值见维洛拉港设计记录。')
    font = bpy.data.fonts.load(str(src))
    code = (ROOT / 'renderer/js/vellora.js').read_text(encoding='utf-8')
    entries = json.loads(re.search(r'const entries\s*=\s*(\[.*?\]);', code, re.S)[1])
    for row, record in enumerate(entries[:6]):
        nm = record[1]
        data = bpy.data.curves.new(nm, 'FONT')
        data.font = font
        data.body = nm
        data.align_x = 'CENTER'
        data.align_y = 'CENTER'
        data.space_character = 1.019
        data.resolution_u = 2
        data.size = 1
        data.extrude = 0
        data.fill_mode = 'FRONT'
        data.materials.append(amber)
        label = bpy.data.objects.new(nm, data)
        bpy.context.collection.objects.link(label)
        bpy.context.view_layer.update()
        corners = list(label.bound_box)
        x0, y0, _ = corners[0]
        x1, y1, _ = corners[6]
        w, h = x1-x0, y1-y0
        if w < 1 or h < .25:
            raise RuntimeError(f'字体没有正确生成 {nm} {w} × {h}')
        scale = min(3.122/(w*XY), 1.463/(h*4))
        # 水平 x、垂直 z 为字面局部坐标，左右店面和坡向在场景内统一旋转。
        label.matrix_world = (Matrix.Translation((0, row, 0)) @
                              Matrix.Rotation(pi*.5, 4, 'X') @
                              Matrix.Scale(scale, 4) @
                              Matrix.Translation((-(x1+x0)*.5, -(y1+y0)*.5, 0)))
    emit('metroLettering', 11000)


def shell():
    """潮音。螺旋的黄铜节线随生长线展开，珍珠层翻到内面。"""
    new()
    verdigris = pigment('氧化铜', '307d80', 'metal')
    blue = pigment('珐琅', '3f9392', 'metal')
    pearl = pigment('珍珠母', 'eae2bc', 'metal')
    gold = pigment('黄铜', 'dda65c', 'metal')
    amber = pigment('铜锈', 'a05a31', 'metal')
    azure = pigment('深青釉', '345462', 'metal')
    stone = pigment('玄武岩', '405562', 'rock')
    light = pigment('透光嵌条', 'ffc98d', 'glow')
    spindle('台基', (0, 0, 0), [(0, 1.05), (.08, 1.05), (.13, .98), (.31, .93), (.34, .88)], stone, 36, .89)
    spindle('台基环', (0, 0, 0), [(.248, .95), (.271, .949)], gold, 36, .89)
    spindle('螺座', (0, 0, 0), [(.34, .71), (.42, .69), (.47, .63), (.51, .58), (.72, .49)], verdigris, 28, .79)
    for i in range(18):
        a = TAU*i/18
        line('底纹', [(.693*cos(a), .553*sin(a), .409), (.59*cos(a+.17), .47*sin(a+.17), .51),
                    (.501*cos(a+.2), .40*sin(a+.2), .704)], .012, gold, sides=0)
    end = 4.69*pi

    def core(t, a, mult=1, off=0):
        q = t-2.65
        r = .065*exp(.191*t)
        gap = .86+.14*sin(t*9.74)**2
        edge = .504*mult*r*(1+.11*cos(2*a))
        body = r+edge*cos(a)
        slide = off+.13*r*sin(2*a)
        return (body*cos(q)-slide*sin(q)-.08, .84*gap*edge*sin(a)+.035*r*sin(q),
                1.72 + body*sin(q)+slide*cos(q))

    n, k = 18, 96
    rows = [[core(end*i/k, j*TAU/n) for j in range(n)] for i in range(k+1)]
    shell_obj = loft('螺旋舱体', rows, [blue, verdigris, pearl, gold, azure], closed=False)
    for p in shell_obj.data.polygons:
        j = p.index % n
        p.material_index = 2 if j in (0, 1, n-1) else 3 if j in (2, n-2) else 0 if j < 7 or j > n-7 else 1
    for i in range(1, 26):
        t = end*(.22+.77*i/26)
        band = [core(t+.07*sin(a*2), a, 1.015) for a in (TAU*j/13 for j in range(13))]
        line('气室隔线', band, .004+.011*(i/26)**2, gold if i % 3 else amber, closed=True, sides=0)
    for phase in [.23*pi, 1.77*pi]:
        line('螺缘', [core(end*i/96, phase, 1.02) for i in range(97)], .011, pearl, sides=0)
    mouth = [[core(end+t, TAU*i/n, radius) for i in range(n)]
             for t, radius in [(0, 1), (.052, 1.025), (.079, 1), (.087, .95), (.065, .9), (.023, .86)]]
    loft('唇口', mouth, gold, closed=False)
    bowl = [[core(end+t, TAU*i/n, radius) for i in range(n)]
            for t, radius in [(.023, .86), (-.143, .727), (-.259, .58), (-.287, .29), (-.32, .07)]]
    loft('珠母内壁', bowl, pearl)
    for i in range(2):
        row = []
        for j in range(75):
            t = j/74
            arg = -pi*.71 + 1.6*pi*t
            row.append((1.28*cos(arg)+.06, -.21+i*.36+.14*cos(arg),
                        1.69+1.25*sin(arg), .49+.65*sin(pi*t)))
        line('潮线', row, .012 if i else .029, light if i else gold, sides=0)
    emit('metroShell', 11500)


def ferry():
    """暮星号。弧腹板船，风帆束在斜桁上，艉口与棚下保持可通行。"""
    new()
    ivory = pigment('麻帆布', 'd8bc91', 'cloth')
    navy = pigment('胡桃木压条', '523626', 'plank')
    aqua = pigment('沥青松油漆', '455e60', 'plank')
    gold = pigment('包铜腰线', 'bd884c', 'metal')
    steel = pigment('栏杆', '856546', 'plank')
    rope = pigment('麻缆', '9d855d', 'cloth')
    rubber = pigment('填缝焦油', '40332b')
    teak = pigment('柚木甲板', 'b08254', 'plank')
    deck = pigment('柚木饰边', '795335', 'plank')
    canvas = pigment('帆面', 'ede0bf', 'cloth')
    stripe = pigment('茜草布边', 'a44935', 'cloth')
    lamp = pigment('引导灯', 'e8bd70', 'glow')
    cloth = pigment('素麻坐垫', 'ad6d43', 'cloth')
    graphite = pigment('舵台', '624536', 'plank')
    hull = [(-.97, 2.932), (-1.12, 2.86), (-1.17, 2.72), (-1.2, 2.24), (-1.21, 1.66),
            (-1.21, .32), (-1.20, -.74), (-1.155, -1.21), (-1.094, -1.56),
            (-.982, -1.97), (-.823, -2.28), (-.665, -2.48), (-.45, -2.68), (-.22, -2.835)]
    hull += [(0, -2.932)] + [(-x, y) for x, y in hull[::-1]]

    def waterline(z, factor, long, rake=0):
        return [(x*factor, y*long, z+rake*max(0, -y-1.3)**2) for x, y in hull]

    loft('龙骨', [waterline(-.462, .25, .89), waterline(-.438, .48, .94),
               waterline(-.36, .72, .973), waterline(-.188, .927, .994),
               waterline(-.071, .973, .997)], navy)
    loft('侧舷', [waterline(-.071, .973, .997), waterline(.04, .983, 1),
               waterline(.256, 1, 1), waterline(.301, 1, 1)], aqua)
    loft('甲板', [waterline(.301, 1, 1), waterline(.31248, 1, 1)], teak)
    for i, (z, f, dz, material) in enumerate([(-.004, .985, .033, gold), (.201, 1.004, .052, ivory),
                                               (.267, 1.013, .045, rubber)]):
        row = waterline(z, f, 1.002)
        loft(f'舷侧护条{i}', [row, waterline(z+dz, f, 1.002)], material, closed=False)
    # 高舷外侧做松木立板，艉部敞开，从码头一路走到舵台。
    side = mesh('外壳', waterline(.306, .996, 1) + waterline(.75, .983, 1, .107),
                [(i, i+1, len(hull)+i+1, len(hull)+i) for i in range(len(hull)-1)], deck, smooth=True)
    modifier = side.modifiers.new('艇壳厚度', 'SOLIDIFY')
    modifier.thickness = .048
    line('上舷缘', waterline(.748, .976, 1, .107), .034, navy)
    line('捻缝线', waterline(.569, .995, 1.002, .084), .022, aqua, sides=0)
    for i in range(-5, 6):
        x = .19*i
        length = 5.21 if abs(i) < 5 else 4.64
        block('甲板接缝', (x, .268, .31226), (.006, length, .00072), deck, bevel=None)
    for s in (-1, 1):
        block('储物凳', (s*.91, .929, .498), (.414, 2.35, .37), deck, .022)
        block('长凳软垫', (s*.906, .918, .72), (.477, 2.416, .102), cloth, .039, 2)
        block('靠背', (s*1.108, .92, .966), (.076, 2.42, .426), navy, .023, 2)
        for y in (-.266, .486, 1.316, 2.113):
            block('垫缝', (s*.892, y, .738), (.44, .012, .079), ivory, .004)
        for y in (-1.28, .27, 2.14):
            line('顶柱', [(s*1.08, y, .759), (s*1.05, y, 1.82), (s*.99, y, 2.576)], .044, navy)
            line('柱础', [(s*1.08, y, .74), (s*1.062, y, 1.184)], .044, navy, sides=0)
        line('扶手', [(s*1.06, 2.76, .76), (s*1.06, 2.76, 1.09), (s*1.06, 2.6, 1.27),
                    (s*1.06, 2.05, 1.27), (s*1.06, -1.19, 1.27), (s*.91, -1.7, 1.26),
                    (s*.51, -2.337, 1.26), (0, -2.72, 1.26)], .024, steel)
        for y in (2.08, .81, -.22, -1.06):
            line('栏杆支柱', [(s*1.07, y, .76), (s*1.06, y, 1.27)], .018, steel, sides=0)
        block('靠岸灯', (s*1.047, 2.73, .89), (.146, .112, .143), lamp, .021)
        # 弧形托臂搭在侧梁上。舷灯抵在栏杆外，舵台前留下水平视野。
        line('檐枋', [(s*.988, -1.435, 2.497), (s*.991, 2.364, 2.497)], .048, navy)
        for y in (-1.28, .27, 2.14):
            for d in (-1, 1):
                if y*d > 1:
                    continue
                line('托臂', [(s*1.016,y,2.191), (s*1.005,y+d*.167,2.395),
                           (s*.993,y+d*.498,2.505)], .03, deck, sides=0)
            line('缠麻绳', [(s*.998,y,2.137),(s*1.003,y,2.225)], .053, rope)
        line('提灯挂钩', [(s*.986,2.379,2.55),(s*.986,2.4,2.27)], .013, gold, sides=0)
        spindle('罩灯',(s*.986,2.4,2.089),[(0,.073),(.184,.095)],lamp,8)
        spindle('青铜灯托',(s*.986,2.4,2.052),[(0,.037),(.042,.084)],gold,8)
        for j in range(4):
            dx,dy=cos(j*pi/2),sin(j*pi/2)
            line('灯格',[(s*.986+.075*dx,2.4+.075*dy,2.086),
                       (s*.986+.093*dx,2.4+.093*dy,2.285)],.007,navy,sides=0)
        spindle('青铜灯盖',(s*.986,2.4,2.268),[(0,.122),(.094,.025)],navy,8)
        # 麻缆与救生浮圈。
        for a0 in range(8):
            ring = [(s*1.214, .89+.289*cos(TAU*(a0+j/4)/8), .864+.289*sin(TAU*(a0+j/4)/8))
                    for j in range(5)]
            line('救生圈', ring, .052, ivory if a0 % 2 else gold)
        for y in (.566, 1.214):
            line('救生绳', [(s*1.064, y, 1.202), (s*1.213, y, 1.06), (s*1.22, y, .85)], .014, deck, sides=0)
    block('驾驶台立柜', (0, -1.438, .792), (1.86, .52, .959), deck, .046, 2)
    block('舵台', (0, -1.431, 1.269), (1.895, .565, .098), graphite, .036, 2)
    # 船篷沿六处弧肋张开。内外缘有包边，三侧是垂布，艉口净空大于两米。
    def hoop(i, y, rise=0):
        x = i/6
        return (x*1.109, y, 2.546+.355*(1-x*x)+.035*cos((y+1.28)*3.61)+rise)

    n = 11
    for k in range(n):
        a,b = -1.56+k*.365, -1.56+(k+1)*.365
        pts = [hoop(i,y,h) for y,h in [(a,0), ((a+b)*.5,.015), (b,0)] for i in range(-6,7)]
        faces = [(j+i, j+i+1, j+i+14,j+i+13) for j in [0,13] for i in range(12)]
        mesh('双层篷布',pts,faces,ivory if k in (0,n-1) else canvas,True)
        for s in (-1,1):
            tips = [hoop(6*s,y,h) for y,h in [(a,0),(b,0),(b,-.079),((a+b)*.5,-.145),(a,-.079)]]
            mesh('帘穗',tips,[(0,1,3),(1,2,3),(0,3,4)],stripe if k%3==1 else ivory)
    for y in (-1.56,-1.28,.27,2.14,2.455):
        line('篷骨',[hoop(i,y,-.028) for i in range(-6,7)],.034,navy,sides=0)
    for s in (-1,1):
        for y in (-1.28,2.14):
            spindle('帆缆座',(s*.989,y,2.516),[(0,.062),(.155,.061),(.204,.036)],gold,7)
        line('拢帆绳',[(s*.989,-1.28,2.714),(.0,-.923,4.02), (s*.989,2.14,2.714)], .012, rope,sides=0)
    spindle('穿篷桅',(0,-.923,2.794),[(0,.095),(.29,.067),(1.19,.05),(1.66,.022)],navy,10)
    spindle('桅箍',(0,-.923,3.968),[(0,.063),(.19,.061)],gold,10)
    # 靠岸时帆只升一半，卷起一角，帆绳折出数个布包。出港的小艇另用张满的三角帆。
    def yard(u, z=0):
        return (.014+.246*(u-.33),-2.195+3.76*u,3.193+2.523*u+z)
    line('斜桁',[yard(0),yard(1)],.044,navy)
    line('扬帆索',[yard(.947),(0,-.923,4.413),(.063,-2.691,1.26)],.013,rope,sides=0)
    def sail(u, t):
        x, y, z = yard(.064+.899*u)
        return (x-.275*sin(pi*t)*sin(pi*u),y+.409*t*(1-u),z-t*(.048+1.917*u)-.046*sin(pi*u))
    for j in range(10):
        pts = [sail(u/10, k/6) for u in [j,j+1] for k in range(7)]
        mesh('裁幅',pts,[(k,k+1,k+8,k+7) for k in range(6)],stripe if j in (1,9) else ivory if j%3==0 else canvas,True)
    line('下帆缘',[sail(j/10,1) for j in range(11)],.025,rope,sides=0)
    line('系帆索',[sail(1,1),(.989,2.14,2.711)],.014,rope,sides=0)
    for j in range(7):
        u=.23+j*.108
        x,y,z=sail(u,1)
        line('收帆带',[(x-.034,y-.043,z+.059),(x-.052,y,z-.071),(x+.024,y+.05,z+.058)],.014,deck,sides=0)
    x,y,z=yard(.993)
    flag=[(x,y,z),(x+.173,y+.298,z+.026),(x+.149,y+.591,z-.074),
          (x+.154,y+.398,z-.151),(x+.165,y+.565,z-.273),(x+.136,y+.293,z-.205),(x,y,z-.222)]
    mesh('燕尾旗',flag,[(0,1,5,6),(1,2,3,5),(3,4,5)],stripe)
    emit('metroFerry', 9600)


if __name__ == '__main__':
    lettering()
    shell()
    ferry()
