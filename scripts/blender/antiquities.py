"""水城旧物。Blender 4.5 LTS 后台重建。
坐标以米计。中心约在零点，正面朝 +Y，同一套器物供水下近景与玩家家具使用。
"""
import sys
from pathlib import Path
from math import pi, tau, sin, cos, sqrt
from tempfile import TemporaryDirectory

import bpy
from mathutils import Vector

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
sys.path.insert(0, str(HERE))
from atelier_export import export_asset

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
names = {}
palette = {}


def color(name, hexcode, kind='metal'):
    def gamma(c):
        v = int(c, 16) / 255
        return v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = tuple(gamma(hexcode[i:i+2]) for i in (0, 2, 4)) + (1.,)
    mat['mat'] = kind
    palette[name] = mat


for k, v in {
    'tin': '8a99ab', 'silver': 'd7e5ee', 'rim': 'fff7d8', 'shadow': '514347',
    'brass': 'd09c54', 'ginger': 'a45d38', 'bronze': '825334', 'leaf': '85b99d',
    'gold': 'f7cd77', 'verdigris': '367773', 'silk': 'b56742', 'ivory': 'e3d9ba',
    'star': 'ffeba7', 'marine': '4c8d9a', 'delphinium': '5396d3'
}.items():
    color(k, v)
for k, v in {
    'ink': '25404b', 'night': '1e3549', 'lacquer': '215d59', 'cinnabar': 'b34836',
    'berry': '702f35', 'wax': 'f5e0ab', 'waxlight': 'fff3cd', 'waxdark': 'bb875e',
    'terracotta': 'b96741', 'vine': '6c955d', 'frond': 'a5b86a',
    'celadon': '60ad9c', 'wood': '754534', 'umber': '523138', 'rope': 'dfb470',
    'teal': '236674', 'cobalt': '275d99', 'ice': '54bed4', 'opal': 'a8e3ec'
}.items():
    color(k, v, 'flat')
color('honey', 'ffcb64', 'glow')
color('mist', 'aeebf3', 'glow')
color('crystal', '59cbea', 'glow')
color('spinel', '67dde0', 'glow')


def start(key, title):
    global group, things
    group = bpy.data.collections.new(title)
    scene.collection.children.link(group)
    things = names[key] = []


def obj(data, name, at=(0, 0, 0)):
    ob = bpy.data.objects.new('%02d · %s' % (len(things)+1, name), data)
    group.objects.link(ob)
    things.append(ob)
    ob.location = at
    return ob


def surface(title, points, faces, colors, soft=False):
    data = bpy.data.meshes.new(title)
    data.from_pydata(points, [], faces)
    keys = list(dict.fromkeys(colors)) if isinstance(colors, list) else [colors]
    for key in keys:
        data.materials.append(palette[key])
    for i, p in enumerate(data.polygons):
        if isinstance(colors, list):
            p.material_index = keys.index(colors[i])
        p.use_smooth = soft and len(p.vertices) <= 4
    data.update()
    return obj(data, title)


def turn(title, profile, n=16, at=(0, 0, 0), scale_y=1, rotation=None, phase=0,
         soft=True, cap=False):
    """车制金属、釉陶。轮廓从下往上，第三列为下圈到上圈的材料。"""
    points, faces, colors = [], [], []
    for j, (z, r, finish) in enumerate(profile):
        for i in range(n):
            a = i * tau/n + phase
            points.append((r*cos(a), r*sin(a)*scale_y, z))
            if j:
                p = (j-1)*n + i
                q = (j-1)*n + (i+1) % n
                if r == 0:
                    faces.append((p,q,p+n))
                elif profile[j-1][1] == 0:
                    faces.append((p,q+n,p+n))
                else:
                    faces.append((p,q,q+n,p+n))
                colors.append(profile[j-1][2])
    if cap:
        if profile[0][1]:
            faces.append(tuple(reversed(range(n))))
            colors.append(profile[0][2])
        if profile[-1][1]:
            faces.append(tuple(range(len(points)-n, len(points))))
            colors.append(profile[-1][2])
    ob = surface(title, points, faces, colors, soft)
    ob.location = at
    if rotation:
        ob.rotation_euler = rotation
    return ob


def bead(title, c, at, r, h=None, y=1, n=7, steps=4, rot=None):
    return turn(title, [(-(h or r)*cos(pi*i/steps), 0 if i in (0, steps)
                         else r*sin(pi*i/steps), c) for i in range(steps+1)],
                n, at, y, rot)


def strand(title, c, pts, r=.003, closed=False):
    data = bpy.data.curves.new(title, 'CURVE')
    data.dimensions = '3D'
    data.bevel_depth, data.bevel_resolution = r, 0
    data.resolution_u = 1
    spline = data.splines.new('POLY')
    spline.points.add(len(pts)-1)
    for p, xyz in zip(spline.points, pts):
        p.co = tuple(xyz)+(1.,)
    spline.use_cyclic_u = closed
    data.use_fill_caps = not closed
    data.materials.append(palette[c])
    return obj(data, title)


def hoop(title, c, at, r, width=.004, n=16, y=1, upright=False):
    pts = [(cos(i*tau/n)*r, sin(i*tau/n)*r*y, 0) for i in range(n)]
    ob = strand(title, c, pts, width, True)
    ob.location = at
    if upright:
        ob.rotation_euler.x = pi/2
    return ob


def block(title, c, at, dim, bevel=.004, angle=0):
    x,y,z = [q/2 for q in dim]
    vs = [(i*x,j*y,s*z) for s in (-1,1) for i,j in ((-1,-1),(1,-1),(1,1),(-1,1))]
    fs = [(0,3,2,1),(4,5,6,7)]+[(i,(i+1)%4,(i+1)%4+4,i+4) for i in range(4)]
    ob = surface(title, vs, fs, c)
    ob.location = at
    ob.rotation_euler.z = angle
    if bevel:
        mod = ob.modifiers.new('磨圆边缘', 'BEVEL')
        mod.width = bevel
        mod.segments = 1
    return ob


def inlay(title,c,x,y,z,rx,rz,opposite=1):
    """凸起的叶形切面，前后对称时以各自外法线封边。"""
    p = [(x-rx,y,z),(x,y,z+rz),(x+rx,y,z),(x,y,z-rz),(x,y+opposite*.009,z)]
    fs = [(i,(i+1)%4,4) for i in range(4)]
    return surface(title,p,fs if opposite>0 else [a[::-1] for a in fs],c)


def leaf(title, c, a, b, w):
    start, end = Vector(a), Vector(b)
    center = (end+start)*.52
    edge = (end-start).cross(Vector((0,-1,0))).normalized()*w
    return surface(title,[a,center+edge,b,center-edge,center+Vector((0,w*.59,0))],
                   [(0,1,4),(1,2,4),(2,3,4),(3,0,4)],c)


def anchor(*objects):
    """沿实际刻面的射线投影花钉和丝线。硬边物件不按外接圆估算表面。"""
    from mathutils.bvhtree import BVHTree
    bpy.context.view_layer.update()
    points, polygons = [], []
    for target in objects:
        start_i = len(points)
        points += [target.matrix_world @ v.co for v in target.data.vertices]
        polygons += [[start_i+i for i in face.vertices] for face in target.data.polygons]
    tree = BVHTree.FromPolygons(points, polygons)
    def at(p, inward=(0,-1,0), gap=.00045):
        ray = Vector(inward).normalized()
        hit = tree.ray_cast(Vector(p)-ray*.8, ray)
        if hit[0] is None:
            raise ValueError('投影落空 '+str(p))
        return tuple(hit[0]-ray*gap)
    return at


def contour_line(name,mat,points,project,r):
    poly=[]
    for i,pt in enumerate(points):
        if i:
            a,b=Vector(points[i-1]),Vector(pt)
            for j in range(4):
                poly.append(project(tuple(a.lerp(b,j/4))))
    poly.append(project(points[-1]))
    strand(name,mat,poly,r)


def tree(x,y,z,s,sg=1,project=None):
    def p(u,h):
        pt = (x+u*s,y+sg*.003,z+h*s)
        return project(pt,(0,-sg,0),.0016) if project else pt
    strand('古树 · 主根','gold',[p(-.27,-.54),p(-.06,-.42),p(0,-.18),p(-.02,.21),p(.24,.46)],.039*s)
    strand('古树 · 侧根','gold',[p(.28,-.54),p(.06,-.41),p(-.02,-.13),p(-.32,.12),p(-.395,.35)],.028*s)
    strand('古树 · 右枝','gold',[p(-.01,-.25),p(.213,-.01),p(.42,.085)],.025*s)
    for u,h in [(-.4,.42),(-.16,.225),(.25,.5),(.47,.12),(.045,.31)]:
        inlay('芽尖','leaf',*p(u,h),.085*s,.139*s,sg)


start('candle','守灯人 · 银烛台')
turn('银座与接蜡盘',[
    (-.206,.103,'tin'),(-.199,.124,'silver'),(-.186,.126,'gold'),(-.18,.116,'silver'),
    (-.166,.101,'tin'),(-.156,.071,'silver'),(-.145,.047,'brass'),(-.13,.039,'silver'),
    (-.109,.05,'tin'),(-.082,.03,'silver'),(-.03,.023,'brass'),(-.013,.042,'tin'),
    (.004,.092,'silver'),(.015,.105,'gold'),(.027,.102,'tin'),(.019,.086,'silver'),
    (.012,.042,'ivory'),(.055,.046,'brass'),(.065,.052,'tin'),(.065,.03,'tin')
],16,cap=True)
hoop('花丝圈','brass',(0,0,-.078),.032,.004,12)
for j in range(8):
    a=j*tau/8
    bead('脚边琉璃','celadon',(.115*cos(a),.115*sin(a),-.177),.008,n=5,steps=3)
turn('残蜡',[(.048,.04,'waxdark'),(.077,.043,'wax'),(.165,.042,'waxlight'),
          (.171,.033,'wax'),(.163,.014,'waxdark'),(.165,0,'ink')],12,cap=True)
for i in range(6):
    a = i*tau/6+.32
    h = .024+.013*sin(i*2.46)
    bead('凝蜡','waxlight',(.04*cos(a),.04*sin(a),.163-h),.008,h,n=5)
strand('未燃的蜡芯','umber',[(0,0,.16),(.002,.001,.184),(.009,.002,.193)],.0046)
strand('提环','silver',[(.066,0,.013),(.12,0,.003),(.155,0,-.025),(.157,0,-.062),
       (.132,0,-.083),(.105,0,-.073),(.091,0,-.048),(.1,0,-.036)],.0107)

start('seal','留根 · 港口铜印')
block('朱砂印面','berry',(0,0,-.17),(.246,.222,.028),.008)
block('铜制方座','ginger',(0,0,-.133),(.25,.226,.063),.011)
block('阴线','shadow',(0,0,-.109),(.247,.22,.014),.004)
block('方座金棱','gold',(0,0,-.093),(.256,.23,.023),.005)
block('护印台','lacquer',(0,0,-.075),(.219,.199,.022),.005)
turn('执柄',[(-.07,.087,'brass'),(-.048,.073,'gold'),(-.04,.059,'verdigris'),
     (-.013,.041,'lacquer'),(.047,.03,'gold'),(.06,.048,'brass'),(.078,.045,'bronze')],12,cap=True)
turn('铜印背钮',[(-.035,.084,'brass'),(-.028,.1,'ginger'),(.019,.1,'gold'),
     (.027,.086,'lacquer'),(.029,.082,'lacquer')],18,(0,0,.118),rotation=(-pi/2,0,0),cap=True)
tree(0,.027,.12,.114)
hoop('挂孔压边','bronze',(0,-.036,.118),.073,.0045,18,1,True)
for j in range(3):
    strand('印背水纹','verdigris',[(.052*(k-4)/4,-.036,.106+j*.015+sin(k*1.55)*.007) for k in range(9)],.0034)
hoop('阳刻细线','gold',(0,.031,.118),.079,.003,20,1,True)
for sg in (-1,1):
    for j in range(5):
        inlay('阴刻篆路','gold',.042*(j-2),sg*.114,-.136,.009,.015,sg)
    strand('缨绳','cinnabar',[(sg*.09,0,.14),(sg*.119,.005,.118),(sg*.109,.026,.057),(sg*.12,.037,.029)],.005)
    turn('双缨穗',[(-.041,.015,'berry'),(.017,.008,'gold'),(.026,.009,'cinnabar'),(.037,.003,'gold')],7,(sg*.12,.037,.008),cap=True)

start('shield','领主楼 · 珐琅古树徽')
outline=[(0,.203),(.052,.179),(.116,.16),(.159,.157),(.154,.057),(.138,-.051),
         (.113,-.093),(.067,-.151),(0,-.206),(-.067,-.151),(-.113,-.093),
         (-.138,-.051),(-.154,.057),(-.159,.157),(-.116,.16),(-.052,.179)]
n=len(outline)
points,faces,bands=[],[],[]
for i,(r,y,c) in enumerate([(1,-.029,'bronze'),(1,.017,'gold'),(.945,.025,'brass'),
        (.86,.024,'berry'),(.82,.022,'cinnabar'),(.42,.037,'cinnabar')]):
    for j,(x,z) in enumerate(outline):
        points.append((x*r,y,z*r))
        if i:
            a=(i-1)*n+j
            b=(i-1)*n+(j+1)%n
            faces.append((a,b,b+n,a+n));bands.append(last)
    last=c
points.append((0,.04,0))
for j in range(n):
    faces.append((n*5+j,n*5+(j+1)%n,n*6));bands.append(last)
faces.append(tuple(reversed(range(n))));bands.append('berry')
crest=surface('金丝锁边',points,faces,bands)
bronze_face=anchor(crest)
tree(0,.042,.014,.201,project=bronze_face)
inlay('蓝琉璃心','opal',0,.044,-.006,.018,.034)
for j in (0,2,4,6,8,10,12,14):
    x,z=outline[j];bead('扇钉','gold',(.908*x,.024,.906*z),.007,n=6,steps=3)
for sg in (-1,1):
    strand('刻线','gold',[(x*.74,.031,z*.74) for x,z in (outline[:9] if sg>0 else outline[8:]+[outline[0]])],.0025)
hoop('背面花环','brass',(0,-.032,.004),.081,.004,20,1,True)
tree(0,-.034,.006,.146,-1,bronze_face)

start('jar','旧市集 · 修补的钱罐')
pot=turn('陶胎',[
    (-.173,.084,'umber'),(-.162,.108,'brass'),(-.156,.111,'terracotta'),
    (-.133,.121,'terracotta'),(-.089,.152,'ginger'),(-.071,.165,'gold'),
    (-.059,.169,'lacquer'),(-.019,.174,'celadon'),(.003,.174,'lacquer'),
    (.023,.173,'brass'),(.035,.168,'terracotta'),(.079,.148,'terracotta'),
    (.119,.097,'ginger'),(.129,.094,'terracotta'),(.14,.113,'brass'),
    (.154,.113,'gold'),(.155,.083,'wood'),(.115,.082,'umber'),(.095,.078,'umber')
],20,cap=False)
turn('沉积陶底',[(-.173,.085,'umber'),(-.165,.085,'terracotta')],14,cap=True)
on_pot=anchor(pot)
for j in range(12):
    a=j*tau/12
    def inset(angle,z,relief=.0008):
        return on_pot((0,0,z),(-cos(angle),-sin(angle),0),relief)
    pts=[inset(a+b,-.019+h) for b,h in
         [(-.19,0),(0,.032),(.19,0),(0,-.03)]]
    surface('斗纹嵌片',pts+[inset(a,-.019,.0036)],[(i,(i+1)%4,4) for i in range(4)],'gold')
    bead('松石珠','teal',inset(a,-.019,.005),.009,n=5,steps=3)
for j in range(4):
    a=1.94*j
    turn('码好的钱',[(-.008,.05,'bronze'),(.001,.054,'brass'),(.008,.05,'gold')],10,
         (.024*cos(a),.025*sin(a),.112+.016*j),rotation=(0,.03*j,-a),cap=True)
    if j==3:
        hoop('钱纹','bronze',(.024*cos(a),.025*sin(a),.169),.032,.003,12)
contour_line('金缮','gold',[(.041,.106,-.143),(.06,.134,-.09),(.057,.158,-.055),(.068,.165,-.023),
        (.047,.169,-.006),(.033,.169,.034),(.046,.146,.073),(.032,.11,.104)],on_pot,.0023)

start('bell','圆殿 · 绕着水草的钟锤')
turn('磨光的木柄',[(-.198,.019,'bronze'),(-.189,.042,'brass'),(-.166,.077,'ginger'),
        (-.119,.095,'brass'),(-.1,.097,'gold'),(-.091,.094,'bronze'),
        (-.071,.083,'ginger'),(-.037,.041,'gold'),(-.022,.037,'wood'),
        (.095,.025,'brass'),(.11,.039,'gold'),(.123,.039,'bronze')],14,cap=True)
hoop('铜吊环','brass',(0,0,.151),.045,.011,14,1,True)
strand('藤茎','vine',[(.036*cos(a*.31),.036*sin(a*.31),-.028+.0032*a) for a in range(43)],.004)
for j in range(5):
    s=(-1)**j
    z=.058-j*.021
    leaf('嫩叶','frond' if j%3 else 'leaf',(s*.018,.016,z),(s*(.107-.006*j),.025,z+.087-.006*j),.019)
    strand('叶脉','vine',[(s*.019,.017,z),(s*.058,.034,z+.023),(s*(.107-.006*j),.024,z+.087-.006*j)],.0021)
for j in range(8):
    a=j*tau/8
    strand('环箍','gold',[(r*cos(a),r*sin(a),h) for r,h in
           [(.044,-.187),(.082,-.159),(.093,-.124),(.095,-.105)]],.0025)

start('astro','天文台 · 潮汐星盘')
for z,r,c in [(.0,.186,'brass'),(.0,.168,'bronze'),(.0,.128,'gold'),(.0,.072,'verdigris')]:
    hoop('黄道',c,(0,0,z),r,.006 if r<.168 else .009,24,1,True)
for j in range(24):
    a=j*tau/24
    ca,sa=cos(a),sin(a)
    def polar(r,dep):return (r*ca,dep,r*sa)
    strand('辰位' if j%6 else '时标','silver' if j%3 else 'gold',
           [polar(.134 if j%3==0 else .153,0),polar(.185,0)],.004 if j%3 else .006)
    if j%3==0:
        pt=polar(.176,0)
        bead('星点','mist' if j%6 else 'honey',pt,.009,n=5,steps=3)
    if j%3==0:
        p=[polar(.153 if j%2==0 else .107,.014),(0,.012,0),
           (.036*cos(a+.74),.014,.036*sin(a+.74)),(.036*cos(a-.74),.014,.036*sin(a-.74)),
           polar(.05,.025)]
        surface('八芒罗盘',p,[(0,2,4),(2,1,4),(1,3,4),(3,0,4)],
              ['gold','brass','bronze','star'] if j%2==0 else ['celadon','leaf','lacquer','marine'])
strand('可转天轴','brass',[(-.16,-.01,-.09),(0,.0,0),(.16,-.01,.09)],.007)
bead('琉璃天心','spinel',(0,.01,0),.027,n=8,steps=5)
hoop('顶环','brass',(0,0,.21),.021,.005,10,1,True)
for s in [-1,1]:
    strand('天框撑杆','bronze',[(s*.124,-.011,-.09),(0,-.008,0),(-s*.134,-.011,.092)],.004)

start('boat','旧石桥 · 青铜船铃')
turn('钟腹与钟唇',[
    (-.139,.146,'bronze'),(-.134,.163,'gold'),(-.12,.164,'brass'),(-.11,.157,'ginger'),
    (-.09,.136,'brass'),(-.073,.12,'lacquer'),(-.065,.115,'gold'),(-.057,.111,'verdigris'),
    (-.012,.099,'verdigris'),(.0,.098,'gold'),(.009,.097,'brass'),(.085,.083,'ginger'),
    (.11,.058,'brass'),(.118,.024,'gold'),(.127,.026,'brass')
],16,cap=False)
hoop('系环','bronze',(0,0,.151),.033,.009,12,1,True)
strand('短系绳','rope',[(-.052,.021,.174),(-.015,.018,.16),(.01,-.017,.17),
        (.037,0,.19),(.046,.022,.186),(.036,.031,.165),(.01,.031,.159),
        (-.016,.011,.17),(-.042,.007,.195),(-.081,.039,.191)],.008)
turn('响舌',[(-.196,.009,'ginger'),(-.181,.026,'gold'),(-.158,.023,'bronze'),
        (-.145,.01,'wood'),(.094,.009,'bronze')],8,cap=True)
for j in range(9):
    a=j*tau/9
    strand('潮纹','gold',[(r*cos(a+d),r*sin(a+d),z) for d,r,z in
            [(-.35,.105,-.029),(-.17,.111,-.046),(0,.106,-.031),(.17,.102,-.014),(.35,.105,-.029)]],.003)

start('shard','树根之心 · 浮石碎片')
# 不对称六棱母晶，切面嵌光。顺着晶面的方向生出两簇次生晶，不做等边双锥。
crystals=[]
def prism(at,size,rot,shift):
    pts,fs,colors=[],[],[]
    for i,(z,r,dx,dy) in enumerate([(-.217,.045,-.037,-.02),(-.05,.143,0,0),
                   (.091,.153,.014,0),(.176,.073,.05,.013)]):
        for j in range(6):
            a=j*tau/6+shift
            pts.append(((r*cos(a)+dx)*size,(r*.84*sin(a)+dy)*size,(z+.017*sin(a+1))*size))
            if i:
                p=(i-1)*6+j;q=(i-1)*6+(j+1)%6
                fs.extend([(p,q,q+6),(p,q+6,p+6)])
                colors.extend([['cobalt','teal','delphinium','ice','marine','ice'][j] if i==1
                            else ['ice','delphinium','crystal','teal','opal','ice'][j],
                            ['teal','ice','opal','marine','delphinium','ice'][j] if i<3
                            else ['ice','opal','mist','opal','crystal','ice'][j]])
    pts.append((.087*size,.037*size,.222*size))
    for j in range(6):
        fs.append((18+j,18+(j+1)%6,24))
        colors.append('mist' if j%2 else 'opal')
    fs.append((5,4,3,2,1,0));colors.append('cobalt')
    ob=surface('浮石解理面',pts,fs,colors)
    ob.location=at;ob.rotation_euler=rot
    crystals.append(ob)
prism((0,0,0),1,(0,0,0),.16)
prism((-.112,-.018,-.057),.466,(.2,-.48,.19),.49)
prism((.081,.062,-.062),.342,(-.1,.52,.39),.33)
on_shard=anchor(*crystals)
contour_line('晶线','mist',[(-.093,.091,-.013),(-.034,.12,.018),(-.012,.127,.056),
                       (.053,.125,.091),(.096,.104,.134)],on_shard,.0028)
for x,y,z,s in [(-.066,.115,.002,.013),(.028,.123,.088,.016),(.057,.123,.01,.006)]:
    as_cut=[on_shard((x+dx,y,z+dz)) for dx,dz in [(-s,0),(0,1.9*s),(s,0),(0,-1.9*s)]]
    surface('冰花',as_cut+[on_shard((x,y,z),gap=.003)],[(j,(j+1)%4,4)for j in range(4)],'mist')

if len(names)!=8:
    raise ValueError('遗物数量有误')
dst = ROOT/'renderer'/'art'/'meshes'/'cityTreasures.js'
chunks = []
with TemporaryDirectory() as scratch:
    for name,objects in names.items():
        f = Path(scratch)/(name+'.js')
        data = export_asset('city_'+name,objects,f,scene='city',budget=2400)
        chunks.append(f.read_text(encoding='utf8'))
dst.write_text(''.join(chunks),encoding='utf8',newline='\n')

for i,objects in enumerate(names.values()):
    for ob in objects:
        ob.location.x += (i%4-1.5)*.66
        ob.location.y += (i//4-.5)*.75
scene.world=bpy.data.worlds.new('器物室')
scene.world.color=(.12,.16,.18)
out=ROOT.parent/'Desktopia-evidence'/'B8blends'
out.mkdir(parents=True,exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=str(out/'水城旧物.blend'),compress=True)
