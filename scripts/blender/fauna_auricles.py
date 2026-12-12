"""各物种的耳甲、耳轮和耳缘绒簇。Blender 4.5，脚本从任意工作目录运行。
blender -b --factory-startup --python-exit-code 1 -P scripts/blender/fauna_auricles.py
单边建模，单位为各自头部半径。面向 +X，外侧 +Y。动画在游戏中绑定到头、耳两组。
"""
from pathlib import Path
from math import cos, sin, pi, exp
from mathutils import Vector
from tempfile import TemporaryDirectory
import sys
import bpy

here = Path(__file__).resolve().parent
root = here.parents[1]
sys.path.insert(0, str(here))
from atelier_export import export_asset

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
palette = {}
for key, color in {
    'fur': 'd4813b', 'halo': 'edad62', 'tip':'824938', 'shadow':'915238',
    'bowl':'e89782', 'well':'bb645b', 'ridge':'ffbf97',
    'down':'ffe7cb', 'tuft':'f5b662','cheek':'f5d7a3', 'root':'b56636',
}.items():
    m = palette[key] = bpy.data.materials.new(key)
    rgb = bytes.fromhex(color)
    m.diffuse_color = [((v / 255 + .055) / 1.055)**2.4 for v in rgb] + [1]

# 基部、尖端、侧向弧、朝前拱、宽深、外翻、截面宽度序列。家猫的宽耳基、柴犬厚圆耳、
# 赤狐直立黑尖、北极狐短绒、耳廓狐长耳、鹿水平耳、兔长勺耳各自使用独立的控制笼。
layout = {
 'cat': ((-.081,.494,.243),(-.164,1.006,1.269),.099,.061,.459,.286,.09,[.58,.92,1,.93,.758,.524,.314,.141,.037]),
 'dog': ((-.219,.505,.319),(.125,.804,1.365),.054,.143,.456,.312,.031,[.54,.828,.993,.994,.828,.608,.426,.214,.052]),
 'fox': ((-.279,.479,.287),(-.279,1.044,1.558),.107,.082,.461,.278,-.014,[.56,.831,.986,.977,.836,.629,.43,.198,.045]),
 'arcticfox': ((-.232,.49,.33),(-.18,.86,1.226),.067,.079,.393,.252,.069,[.593,.862,.995,1,.942,.821,.659,.366,.104]),
 'fennec': ((-.184,.481,.21),(-.361,1.456,2.076),.143,.095,.594,.289,.107,[.364,.63,.849,.979,.994,.854,.598,.242,.052]),
 'deer': ((-.213,.413,.39),(-.322,1.613,1.067),.088,.053,.39,.149,.075,[.194,.39,.798,.989,.956,.728,.484,.218,.027]),
 'rabbit': ((-.203,.377,.419),(-.34,.662,2.385),.067,.051,.293,.196,.054,[.51,.726,.915,1,.962,.844,.72,.531,.128]),
 'arctichare': ((-.235,.41,.43),(-1.052,.824,2.352),.052,.143,.262,.151,.043,[.417,.566,.797,.984,1,.91,.755,.461,.101]),
 'antelope': ((-.245,.42,.391),(-.651,1.176,1.104),.105,.026,.262,.131,.039,[.256,.456,.731,1,.958,.771,.411,.141,.034]),
 'zebra': ((-.275,.445,.529),(-.339,.898,1.434),.026,.113,.242,.132,.062,[.48,.718,.878,.987,1,.87,.677,.386,.113]),
 'alpaca': ((-.263,.46,.518),(-.115,.854,1.83),.148,.083,.213,.154,.096,[.424,.601,.831,1,.963,.88,.63,.359,.052]),
}
F, B, H = 'fur','bowl','halo'
# 沿耳缘绕行。两道回折让逆光下的绒边和背面的厚度连成同一片外轮廓。
profile = [
 (-1,.08,F),(-.937,.697,H),(-.786,.929,H),(-.641,.762,'ridge'),
 (-.597,.289,'well'),(-.367,-.11,'well'),(-.098,-.294,B),(.227,-.178,B),
 (.475,.092,'ridge'),(.608,.402,'ridge'),(.719,.776,H),(.851,.782,H),
 (.973,.427,F),(1,-.012,F),(.814,-.6,F),(.426,-.925,F),(-.062,-1.022,F),
 (-.58,-.812,F),(-.912,-.424,F)]
axis = [0,.14,.286,.416,.572,.734,.861,.953,1]


def sculpt(label, v, faces, rows, smooth=0):
    mesh = bpy.data.meshes.new(label)
    mesh.from_pydata(v, [], faces)
    mesh.update()
    obj = bpy.data.objects.new(label, mesh)
    collection.objects.link(obj)
    keys = list(dict.fromkeys(rows))
    for name in keys:
        mesh.materials.append(palette[name])
    for p, role in zip(mesh.polygons, rows):
        p.material_index = keys.index(role)
        p.use_smooth = True
    if smooth:
        mod = obj.modifiers.new('软骨圆角', 'SUBSURF')
        mod.levels = mod.render_levels = smooth
        mod.subdivision_type = 'CATMULL_CLARK'
    return obj


def shell(name, spec):
    a,b,drift,bow,width,depth,roll,widths = spec
    a,b = Vector(a),Vector(b)
    y = Vector((0,b.z-a.z,a.y-b.y)).normalized()
    front = Vector((1,0,0))
    def sample(h,s,n):
        r = next((k for k in range(1,len(axis)) if axis[k]>=h),8)
        f = (h-axis[r-1])/(axis[r]-axis[r-1])
        radius = widths[r-1]*(1-f)+widths[r]*f
        arc = sin(pi*h)
        center = a.lerp(b,h) + front*bow*arc + y*(drift*arc + .041*sin(2*pi*h))
        bowl = (1-.29*exp(-((h-.42)/.247)**2)) if n<0 else 1
        return center + y*s*width*radius + front*(depth*n*radius*bowl+roll*s*arc)
    v,faces,rows=[],[],[]
    N=len(profile)
    for i,u in enumerate(axis):
        for j,(side,x,key) in enumerate(profile):
            v.append(sample(u,side,x))
            if i:
                k=(i-1)*N+j
                l=(i-1)*N+(j+1)%N
                faces.append((k,l,l+N,k+N))
                if i==1 or (i==8 and name not in ('arctichare','fox','zebra','antelope')):
                    key=F
                if i==2 and 3<=j<=8:
                    key='well'
                if i>=7 and name in ('arctichare','fox','zebra','antelope'):
                    key='tip' if j not in (5,6,7) or i==8 else 'shadow'
                if name in ('deer','antelope') and 4<=j<=8:
                    key='down' if j in (6,7) else 'shadow'
                if name in ('rabbit','arctichare') and 4<=j<=8 and i<7:
                    key='ridge' if j in (4,8) else B
                if name=='zebra' and j>=14 and i in (3,6):
                    key='tip'
                rows.append(key)
    # 建立封闭的耳尖。根部埋进头部，避免转动时出现裂口。
    faces.append(tuple(reversed(range(N))))
    faces.append(tuple(range(len(v)-N,len(v))))
    rows.extend([F,rows[-1]])
    sculpt(name+'_outer', v,faces,rows,1)
    return sample


def locks(label, start, ctrl, end, radius, shade, lit, sweep=0):
    v,f,m=[],[],[]
    a,c,b=Vector(start),Vector(ctrl),Vector(end)
    t=(b-a).normalized()
    depth=Vector((1,sweep,0))
    lateral=depth.cross(t).normalized()
    normal=t.cross(lateral).normalized()
    for i,(u,w) in enumerate(((0,.51),(.24,1),(.565,.766),(.88,.235),(.999,.013))):
        p=a*(1-u)**2+2*c*(1-u)*u+b*u*u
        for j in range(6):
            angle=2*pi*j/6
            v.append(p + radius*w*(lateral*cos(angle)+normal*.47*sin(angle)))
            if i:
                k=(i-1)*6+j
                l=(i-1)*6+(j+1)%6
                f.append((k,l,l+6,k+6))
                m.append(lit if j<3 and i>1 else shade)
    f+=[tuple(reversed(range(6))),tuple(range(len(v)-6,len(v)))]
    m.extend([shade,lit])
    sculpt(label,v,f,m)

def detailing(name,pt):
    deer=name in ('deer','antelope','zebra')
    rabbit=name in ('rabbit','arctichare','alpaca')
    wide=name in ('fennec','fox')
    n=4 if wide or deer else 2 if rabbit else 3
    # 朝耳心生长的小绒簇，末端略向外弯。毛束的叠色来自实际品种毛色。
    for k in range(n):
        h=.162+.059*k
        length=(.165 if rabbit else .235)+(.049 if k in (1,3) else 0)
        lean=.385-.046*k
        start=pt(h,.7 if k%2 else -.52,.051)
        mid=pt(h+length*.51,lean*(1 if k%2 else -1),.39+.063*k)
        end=pt(h+length,lean*(1 if k%2 else -1),.353)
        locks(name+'_lining',start,mid,end,(.034 if rabbit else .059 if deer else .076)*(1-k*.059),'ridge' if rabbit else 'halo','down')
    if name in ('cat','arcticfox','fennec'):
        for i in range(3):
            h=.19+.058*i
            locks(name+'_guard',pt(h,.79,-.05),pt(h+.059,1.019,.193),
                  pt(h+.092,1.131-.027*i,.121),.061-i*.009,'shadow','halo' if i==2 else 'fur')
    if name in ('cat','dog','fox','arcticfox','fennec','alpaca','rabbit'):
        # 把颊边软毛烘成沿侧面转折的弯月，自颞部向后下方展开。颊毛使用头部绑定。
        fox=name in ('fox','fennec')
        cheek=1.007 if name=='cat' else .969 if name=='dog' else .906 if name=='rabbit' else .846 if name=='alpaca' else .95 if fox else 1.058
        thick=.182 if name=='arcticfox' else .15 if fox else .121
        for i in range(3):
            z=.036-i*.126
            width=cheek*(.99-(i*.105)**2*.974)
            reach=1.072 if fox else 1.087 if name in ('arcticfox','cat') else 1.039
            locks(name+'_ruff',(.417,width*.718,z+.079),(.116,width*1.151,z-.104),
                  (-.244+.019*i,width*(reach-.038*i),z-(.169 if i%2 else .102)),
                  thick*(1-.04*i),'fur' if i==0 else 'tuft','tuft' if i<2 else 'cheek',.274)


out=root/'renderer/art/meshes/faunaAuricles.js'
blends=root.parent/'Desktopia-evidence/B8blends'
blends.mkdir(exist_ok=True,parents=True)
with TemporaryDirectory() as tmp:
    sheets=[]
    for i,(name,spec) in enumerate(layout.items()):
        collection=bpy.data.collections.new(name)
        scene.collection.children.link(collection)
        pt=shell(name,spec)
        detailing(name,pt)
        bpy.context.view_layer.update()
        path=Path(tmp)/(name+'.js')
        export_asset('fauna_'+name,collection.objects,path,budget=2800)
        sheets.append(path.read_text(encoding='utf8'))
        for obj in collection.objects:
            obj.location.y=(i%4)*3
            obj.location.z=-(i//4)*3.2
    out.parent.mkdir(exist_ok=True,parents=True)
    out.write_text(''.join(sheets),encoding='utf8',newline='\n')
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(blends/'耳缘与颊毛.blend'),compress=True)
