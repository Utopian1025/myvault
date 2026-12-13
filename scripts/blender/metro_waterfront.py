"""澄湾市原创海岸作品，Blender 4.5 后台建模。以米为单位，重建 JS 离线资产。
blender --background --factory-startup --python-exit-code 1 --python scripts/blender/metro_waterfront.py
"""
import os
import sys
import math
from math import sin, cos, pi, exp, atan2
from pathlib import Path

import bpy
from mathutils import Matrix, Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
from atelier_export import export_asset

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'renderer/art/meshes'
BLENDS = ROOT.parent / 'Desktopia-evidence/B8blends'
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
    """物理招牌。正面朝街心，先按字形实际边界对齐，再把字面嵌在金属门楣上。"""
    new()
    amber = pigment('暖瓷字', 'ffeab4', 'glow')
    font_paths = [os.environ.get('DESKTOPIA_CJK_FONT'),
                  'C:/Windows/Fonts/Noto Sans SC Bold (TrueType).otf',
                  'C:/Windows/Fonts/NotoSansSC-VF.ttf',
                  '/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc']
    src = next((p for p in font_paths if p and Path(p).is_file()), None)
    if src is None:
        raise RuntimeError('需要 Noto Sans SC 字体，设置 DESKTOPIA_CJK_FONT 可覆盖路径')
    font = bpy.data.fonts.load(src)
    for nm, cx, cy, dx, dy, d in [
            ('潮汐生鲜', 14.55, 32.25, 1, 0, 4.05),
            ('麦灯烘焙', 31.55, 34.95, -1, 0, 3.85),
            ('叶舟花房', 14.95, 11.3, 0, 1, 3.4),
            ('经纬工房', 12.5, 21, 1, 0, 4.45),
            ('蓝港驿站', 31.4, 23.1, -1, 0, 3.68),
            ('澄湾公所', 24.6, 9.95, 0, 1, 4.05)]:
        data = bpy.data.curves.new(nm, 'FONT')
        data.font = font
        data.body = nm
        data.align_x = 'CENTER'
        data.align_y = 'CENTER'
        data.space_character = 1.12
        data.resolution_u = 3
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
        scale = min(3.82/(w*XY), 1.96/(h*4))
        u = (cx + dx*(d+1.067) + dy*.44) / XY
        v = (cy + dy*(d+1.067) - dx*.44) / XY
        z = 11.4 / 4
        label.matrix_world = (Matrix.Translation((u, v, z)) @
                              Matrix.Rotation(atan2(-dx, dy), 4, 'Z') @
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
    """潮光号。封闭排水型船身、窄艉登船口、两侧长凳、挡风玻璃和太阳能顶篷。"""
    new()
    ivory = pigment('奶白舷壳', 'f1e6cb')
    navy = pigment('深水蓝', '27475d', 'metal')
    aqua = pigment('蓝绿船身', '287f8e', 'metal')
    gold = pigment('暖黄腰线', 'f4ac53')
    steel = pigment('栏杆', '9fbdc3', 'metal')
    window = pigment('挡风玻璃', '79bed4', 'glass')
    rubber = pigment('防撞胶', '293d49')
    teak = pigment('柚木甲板', 'ba8756', 'plank')
    deck = pigment('柚木饰边', '865639')
    panel = pigment('太阳能板', '325475', 'metal')
    lamp = pigment('引导灯', 'ffe2a6', 'glow')
    port = pigment('左舷灯', 'f5624f', 'glow')
    starboard = pigment('右舷灯', '5de897', 'glow')
    cloth = pigment('橙色坐垫', 'cb764c', 'cloth')
    graphite = pigment('操作台', '3f596b', 'metal')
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
    # 高舷避免离开侧窗，艉部敞开，能从码头一路走到仪表台。
    side = mesh('外壳', waterline(.306, .996, 1) + waterline(.75, .983, 1, .107),
                [(i, i+1, len(hull)+i+1, len(hull)+i) for i in range(len(hull)-1)], ivory, smooth=True)
    modifier = side.modifiers.new('艇壳厚度', 'SOLIDIFY')
    modifier.thickness = .048
    line('上舷缘', waterline(.748, .976, 1, .107), .034, navy)
    line('反光条', waterline(.569, .995, 1.002, .084), .022, aqua, sides=0)
    for i in range(-5, 6):
        x = .19*i
        length = 5.21 if abs(i) < 5 else 4.64
        block('甲板接缝', (x, .268, .31226), (.006, length, .00072), deck, bevel=None)
    for s in (-1, 1):
        block('储物凳', (s*.91, .929, .498), (.414, 2.35, .37), deck, .022)
        block('长凳软垫', (s*.906, .918, .72), (.477, 2.416, .102), cloth, .039, 2)
        block('靠背', (s*1.108, .92, .966), (.076, 2.42, .426), gold, .023, 2)
        for y in (-.266, .486, 1.316, 2.113):
            block('垫缝', (s*.892, y, .738), (.44, .012, .079), ivory, .004)
        for y in (-1.28, .27, 2.14):
            line('顶柱', [(s*1.08, y, .759), (s*1.05, y, 1.82), (s*.99, y, 2.576)], .038, ivory)
            line('密封条', [(s*1.08, y, .74), (s*1.062, y, 1.184)], .044, navy, sides=0)
        line('扶手', [(s*1.06, 2.76, .76), (s*1.06, 2.76, 1.09), (s*1.06, 2.6, 1.27),
                    (s*1.06, 2.05, 1.27), (s*1.06, -1.19, 1.27), (s*.91, -1.7, 1.26),
                    (s*.51, -2.337, 1.26), (0, -2.72, 1.26)], .024, steel)
        for y in (2.08, .81, -.22, -1.06):
            line('栏杆支柱', [(s*1.07, y, .76), (s*1.06, y, 1.27)], .018, steel, sides=0)
        block('靠岸灯', (s*1.047, 2.73, .89), (.146, .112, .143), lamp, .021)
        side_window = [(s*1.071, -1.496, .85), (s*1.054, -.41, .96),
                       (s*1.011, -.382, 2.425), (s*.962, -1.254, 2.41)]
        mesh('侧窗', side_window, [(0, 1, 2, 3)], window)
        line('窗框', side_window, .034, navy, closed=True)
        front = [(0, -1.799, .84), (s*1.071, -1.496, .85),
                 (s*.962, -1.254, 2.41), (0, -1.433, 2.425)]
        mesh('前窗', front, [(0, 1, 2, 3)], window)
        line('前窗框', front, .041, navy, closed=True)
        line('雨刷', [(s*.39, -1.623, 1.13), (s*.59, -1.492, 1.67),
                    (s*.783, -1.411, 1.93)], .012, rubber, sides=0)
        line('窗刷', [(s*.35, -1.468, 1.85), (s*.837, -1.39, 1.947)], .024, rubber, sides=0)
        block('通行灯', (s*.976, -1.04, 2.77), (.12, .225, .119), port if s > 0 else starboard, .028)
        # 两只可见的橙白救生圈，编织绳穿过环面固定。
        for a0 in range(8):
            ring = [(s*1.214, .89+.289*cos(TAU*(a0+j/4)/8), .864+.289*sin(TAU*(a0+j/4)/8))
                    for j in range(5)]
            line('救生圈', ring, .052, ivory if a0 % 2 else gold)
        for y in (.566, 1.214):
            line('救生绳', [(s*1.064, y, 1.202), (s*1.213, y, 1.06), (s*1.22, y, .85)], .014, deck, sides=0)
    block('驾驶台立柜', (0, -1.438, .792), (1.86, .52, .959), ivory, .046, 2)
    block('舵台', (0, -1.431, 1.269), (1.895, .565, .098), graphite, .036, 2)
    block('顶篷', (0, .424, 2.529), (2.331, 4.132, .174), ivory, .067, 3)
    block('镶边', (0, .426, 2.604), (2.335, 4.146, .076), navy, .036, 2)
    for i in range(2):
        for j in range(5):
            x = -.468+.936*i
            y = -.848+.703*j
            block('电池板', (x, y, 2.657), (.906, .665, .032), panel, bevel=None)
            for k in range(1, 4):
                block('电池板栅线', (x-.453+.226*k, y, 2.675), (.009, .659, .004), steel, bevel=None)
    for s in (-1, 1):
        block('顶灯', (s*.652, .426, 2.436), (.049, 3.47, .028), lamp, bevel=None)
        block('前灯', (s*.628, -1.632, 2.527), (.39, .054, .091), lamp)
    spindle('天线底座', (0, 2.12, 2.653), [(0, .132), (.13, .082), (.16, .059)], ivory, 12)
    spindle('天线', (0, 2.12, 2.8), [(0, .027), (.68, .011)], navy, 8)
    spindle('锚灯', (0, 2.12, 3.464), [(0, .049), (.1, .049), (.11, .039)], lamp, 8)
    emit('metroFerry', 9600)


if __name__ == '__main__':
    lettering()
    shell()
    ferry()
