"""桌宠旅人的软皮靴、地图挎袋、橡叶扣与针扣。Blender 4.5 后台烘焙。
blender --background --factory-startup --python scripts/blender/travel_outfit.py
部件以脚底、腰带上沿、胸针针脚为原点，X 向前，Y 向右，纵向为游戏 Z。
"""
import bpy, bmesh
import math, struct, base64, json
from pathlib import Path
from math import sin,cos,pi,tau
from mathutils import Vector, Matrix

repo=Path(__file__).resolve().parents[2]
out=repo/'renderer/art/travelOutfit.js'
studio=repo.parent/'Desktopia-evidence/B9/main/traveler'
studio.mkdir(parents=True,exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
palette={'welt':'422c2a','weltLit':'764938','gum':'382829','leather':'935033','rim':'b5693e','shaft':'864630',
         'lining':'4c3029','saddle':'713d2b','wax':'d18f52','lamp':'f1c672','wood':'81442b','brass':'bc8039',
         'ivory':'e8cb94','flax':'be8d58','bronze':'81512b','groove':'562c23','edge':'ab643d'}
inks={}
def ink(key):
    if key not in inks:
        m=bpy.data.materials.new(key)
        m.diffuse_color=tuple(pow(int(palette[key][i:i+2],16)/255,2.2) for i in range(0,6,2))+(1,)
        inks[key]=m
    return inks[key]
groups={}
group=None
def mesh(name,v,f,c,bevel=0,flat=False):
    geo=bpy.data.meshes.new(name)
    geo.from_pydata(v,[],f)
    geo.update()
    obj=bpy.data.objects.new(name,geo)
    bpy.context.collection.objects.link(obj)
    groups[group].append(obj)
    keys=[c] if isinstance(c,str) else list(dict.fromkeys(c))
    for key in keys:geo.materials.append(ink(key))
    for p in geo.polygons:
        p.use_smooth=not flat
        p.material_index=0 if isinstance(c,str) else keys.index(c[p.index])
    if bevel:
        b=obj.modifiers.new('磨圆的折边','BEVEL');b.width=bevel;b.segments=2;b.limit_method='ANGLE'
        n=obj.modifiers.new('平整皮面','WEIGHTED_NORMAL');n.keep_sharp=True
    return obj
def sp(x,a):return (abs(x)**a)*(-1 if x<0 else 1)
def connected(name,rows,colors,cap=True,flat=False):
    n=len(rows[0]);v=sum(rows,[]);faces=[];inks=[]
    for j in range(len(rows)-1):
        for i in range(n):
            a=j*n+i;b=j*n+(i+1)%n
            faces.append((a,b,b+n,a+n))
            inks.append(colors[j] if not isinstance(colors,str) else colors)
    if cap:
        faces.extend([tuple(reversed(range(n))),tuple(range(len(v)-n,len(v)))])
        inks.extend([inks[0],inks[-1]])
    return mesh(name,v,faces,inks,flat=flat)
def loft(name,spec,n=16,shape=None,cap=True):
    rows=[]
    for j,(h,x,X,Y,curve,color) in enumerate(spec):
        row=[]
        for i in range(n):
            a=tau*i/n;c=cos(a);s=sin(a)
            p=[x+X*sp(c,curve),Y*sp(s,curve),h]
            if shape: p=shape(j,a,c,s,p)
            row.append(p)
        rows.append(row)
    return connected(name,rows,[r[-1] for r in spec],cap)
def bead(name,o,size,color,n=8,slices=5):
    rings=[]
    for j in range(slices+1):
        v=-1.54+3.08*j/slices
        rings.append([(o[0]+size[0]*cos(tau*i/n)*cos(v),o[1]+size[1]*sin(tau*i/n)*cos(v),o[2]+size[2]*sin(v)) for i in range(n)])
    return connected(name,rings,color)
def stroke(name,points,r,c,n=6):
    row=[]
    nodes=[Vector(p) for p in points]
    D=None
    for j,p in enumerate(nodes):
        t=(nodes[min(len(nodes)-1,j+1)]-nodes[max(0,j-1)]).normalized()
        if not D:D=Vector((0,0,1) if abs(t.z)<.8 else (1,0,0))
        b=t.cross(D).normalized();D=b.cross(t).normalized()
        R=r if isinstance(r,(int,float)) else r[j]
        row.append([p+R*(D*cos(tau*i/n)+b*sin(tau*i/n)) for i in range(n)])
    return connected(name,row,c)
def box(name,center,size,color,bevel):
    verts=[tuple(center[j]+(size[j] if (i>>j)&1 else -size[j])*.5 for j in range(3)) for i in range(8)]
    return mesh(name,verts,[(0,2,3,1),(4,5,7,6),(0,1,5,4),(1,3,7,5),(3,2,6,7),(2,0,4,6)],color,bevel)
def boot():
    def sole(j,a,c,s,p):
        x,y,z=p
        y*=.924+.071*c+.114*sin(4*x)
        z+=.023*max(0,c)**3+.052*max(0,1-abs((x+.074)*4.85))
        return (x,y,z)
    loft('双层鞋底',[
        (0,.166,.528,.339,.741,'gum'),(.022,.166,.551,.359,.741,'welt'),
        (.104,.166,.553,.366,.741,'weltLit'),(.135,.166,.547,.363,.748,'weltLit'),
        (.149,.166,.549,.364,.75,'welt'),(.178,.166,.533,.354,.74,'weltLit'),
        (.179,.166,.472,.312,.741,'welt')],22,sole)
    # 足背的截面收成踝筒，外踝轻微高于内踝，前掌上翘。
    def upper(j,a,c,s,p):
        x,y,z=p
        y*=.973+.068*sin(4*x)-.027*c
        if j<3:z+=.041*max(0,c)**3+.022*max(0,1-abs((x+.074)*4.85))
        if j>3:z+=.014*s-.013*c
        if j>9:z+=.014*sin(3*a)+.016*c
        return x,y,z
    loft('小牛皮鞋面',[
        (.149,.161,.526,.34,.733,'shaft'),(.226,.155,.513,.346,.751,'leather'),
        (.331,.141,.492,.343,.79,'leather'),(.407,.114,.44,.323,.849,'leather'),
        (.449,.04,.367,.293,.91,'leather'),(.495,-.018,.314,.287,.975,'shaft'),
        (.574,-.042,.309,.277,1,'leather'),(.608,-.021,.3,.275,1,'leather'),
        (.666,-.032,.272,.264,1,'shaft'),(.708,-.02,.279,.282,1,'leather'),
        (.826,-.013,.297,.286,.978,'leather'),(.932,-.014,.326,.314,.941,'rim'),
        (.955,-.013,.329,.318,.941,'edge'),(.96,-.017,.286,.266,.958,'lining'),
        (.81,-.037,.216,.215,1,'lining'),(.692,-.041,.099,.099,1,'saddle')],20,upper)
    # 斜向鞋头包边和皮料接缝
    for sign in [-1,1]:
        stroke('踝部缝合',[(-.259,sign*.159,.157),(-.244,sign*.219,.292),(-.196,sign*.237,.421),(-.111,sign*.271,.584),(-.071,sign*.284,.826),(-.088,sign*.316,.949)],.012,'saddle',5)
        stroke('折上边线',[(.145,sign*.318,.176),(.139,sign*.343,.256),(.177,sign*.309,.391),(.25,sign*.204,.435),(.29,sign*.031,.455)],.013,'saddle',5)
        for j in range(5):
            x=.211+j*.086
            stroke('蜡线',[(x,sign*(.362-.381*(x-.306)**2),.158),(x+.052,sign*(.362-.381*(x-.253)**2),.158)],.008,'wax',4)
    band=[]
    for i in range(11):
        a=-1.86+3.72*i/10
        band.append([(.327*cos(a)-.023,.292*sin(a),h+.024*cos(2*a-.52)) for h in [.475,.497,.568,.602]])
    mesh('脚背短搭襟',sum(band,[]),[(i*4+j,i*4+4+j,i*4+5+j,i*4+1+j) for i in range(10) for j in range(3)],
        [c for _ in range(10) for c in ['saddle','edge','leather']])
    box('靴外侧开襟',[-.064,.296,.791],[.105,.037,.245],'shaft',.011)
    bead('铆钉',[-.066,.328,.819],[.037,.029,.036],'brass',8,4)
def satchel():
    # 袋风琴褶、封口片的弧线和金属子母扣
    loft('鞍囊',[
        (-.812,0,.096,.278,.53,'saddle'),(-.79,.012,.15,.359,.49,'leather'),
        (-.724,.014,.177,.392,.427,'saddle'),(-.653,.015,.188,.414,.406,'leather'),
        (-.262,.018,.197,.397,.391,'leather'),(-.084,.012,.174,.376,.391,'rim'),
        (-.058,.013,.163,.374,.381,'lining'),(-.082,.01,.144,.35,.42,'lining'),
        (-.201,.012,.126,.29,.46,'lining')],18)
    for d in [-1,1]:
        stroke('滚边',[(.108,.373*d,-.11),(.118,.398*d,-.346),(.111,.423*d,-.606),(.082,.361*d,-.756),(.01,.309*d,-.801)],.019,'edge',5)
        box('绊带',[-.125,.218*d,.112],[.061,.092,.479],'leather',.016)
        bead('上扣',[-.092,.213*d,.126],[.026,.031,.03],'brass')
    def flap(t,y):
        bend=.115*abs(y)**1.61
        return (.224-.051*y*y+.032*sin(pi*t),.385*y*(1-.172*t**4),-.07-.394*t+bend*t**2)
    n=13
    rows=[[(.233-.047*s*s,-.39+.78*i/n,-.033-.011*s*s) for i in range(n+1) for s in [2*i/n-1]]]
    for t in [0,.11,.38,.62,.832,.956,1,1.03]:
        rows.append([flap(t,i*2/n-1) for i in range(n+1)])
    faces=[((n+1)*j+i,(n+1)*(j+1)+i,(n+1)*(j+1)+i+1,(n+1)*j+i+1) for j in range(len(rows)-1) for i in range(n)]
    mesh('弧形封皮',sum(rows,[]),faces,[c for c in ['saddle','edge','rim','edge','leather','leather','edge','saddle'] for i in range(n)])
    for i in range(12):
        a=(i-6)*.151
        p=Vector((.007,0,0));stroke('缝边',[Vector(flap(.91,a))+p,Vector(flap(.91,a+.098))+p],.008,'wax',4)
    for d in [-1,1]:
        for j in range(5):
            a=.076+.158*j
            p=Vector((.009,0,0));stroke('缝边',[Vector(flap(a,d*.925))+p,Vector(flap(a+.103,d*.925))+p],.008,'wax',4)
    bead('扣座',(.258,0,-.326),(.039,.083,.083),'saddle')
    bead('锁扣',(.277,0,-.318),(.048,.062,.062),'brass',10)
    bead('锤纹',(.316,.003,-.298),(.009,.036,.026),'lamp',7,3)
    # 插在身侧的羊皮小地图，能看清纸卷向内的螺旋线。
    def scroll(x,y,z):
        return (x+.021,y+.137-.308*z,z-.031)
    ns=18
    stroke('卷起的地图',[scroll(0,0,-.144),scroll(0,0,-.027),scroll(0,0,.413)],.131,'ivory',ns)
    for j in range(27):
        def pos(i):
            a=i*tau/12;r=.132-.0043*i
            return scroll(r*cos(a),r*sin(a),.417+.017*i/27)
        stroke('纸缘',[pos(j),pos(j+1)],.011,'flax',4)
    for i in (0,1):
        stroke('细扎带',[scroll(0,0,.062+i*.046),scroll(0,0,.097+i*.046)],.138,'wax' if i else 'saddle',14)
    for j in range(7):
        a=tau*j/7
        stroke('纸纹',[scroll(.132*cos(a),.132*sin(a),.131),scroll(.132*cos(a),.132*sin(a),.387)],.005,'flax',4)
def pin():
    # 橡实与中空的叶柄。
    bead('橡实',(0,.026,.065),(.067,.081,.102),'brass',11,6)
    bead('橡壳',(-.004,.03,.13),(.071,.091,.059),'bronze',10,4)
    bead('别针端头',(.057,.057,.069),(.016,.028,.045),'lamp',7,4)
    def leaf(t,i):
        h=sin(pi*t)**.709
        return (.04+.033*(1-i*i)*h,.098-.217*t+i*.122*h,-.076*t-.189*t*t-.007+.055*i*h)
    r=[]
    for j in range(13):r.extend([leaf(.01+.98*j/12,i) for i in [-1,-.8,-.067,.042,.89,1]])
    faces=[(i*6+k,i*6+6+k,i*6+7+k,i*6+1+k) for i in range(12) for k in range(5)]
    mesh('胸前叶饰',r,faces,[c for j in range(12) for c in ['lamp','brass','lamp','bronze','lamp']])
    stroke('叶脉',[leaf(i/10,0) for i in range(11)],.011,'lamp',5)
    for j in [2,4,6]:
        for d in [-.947,.947]:stroke('叶脉',[leaf(j/10,0),leaf((j+1)/10,d*.55),leaf((j+1.72)/10,d)],.006,'lamp',4)
def buckle():
    p=[]
    for i in range(4):
        for j in range(4):
            a=(i+j/3)*pi/2
            p.append([.024,.084*(1 if i in [0,3] else -1)+.043*cos(a),.08*(1 if i<2 else -1)+.043*sin(a)])
    stroke('针扣外框',p+[p[0]],.026,'brass',7)
    stroke('针扣舌',[(.04,-.134,0),(.052,-.031,-.013),(.046,.024,.006)],[.023,.018,.011],'lamp',6)
    bead('扣孔',(.024,.023,0),(.015,.019,.019),'welt')
def bake():
    # 在本地离线求值；一个顶点使用 3 个短整数、一个压缩法线和一个调色板编号。
    parts={}
    graph=bpy.context.evaluated_depsgraph_get()
    bpy.context.view_layer.update()
    for tag,objects in groups.items():
        index={};vertices=bytearray();faces=bytearray()
        for src in objects:
            obj=src.evaluated_get(graph)
            surface=obj.to_mesh()
            try:
                surface.calc_loop_triangles()
                for tri in surface.loop_triangles:
                    mat=surface.materials[tri.material_index]
                    slot=list(palette).index(mat.name)
                    corners=[]
                    for i in tri.loops:
                        point=surface.vertices[surface.loops[i].vertex_index].co
                        n=surface.corner_normals[i].vector
                        key=struct.pack('<hhhbbbB',*[round(c*8192) for c in point],*[round(v*127) for v in n],slot)
                        if key not in index:
                            index[key]=len(index)
                            vertices.extend(key)
                        corners.append(index[key])
                    if len(set(corners))==3:faces.extend(struct.pack('<HHH',*corners))
            finally:
                obj.to_mesh_clear()
        if len(index)>4300:raise ValueError(tag+' has too many vertices')
        parts[tag]=[len(index),base64.b64encode(vertices+faces).decode('ascii')]
        print(tag,len(index),len(faces)//6,flush=True)
    payload=dict(palette=palette,parts=parts)
    out.write_text('// 离线生成自 scripts/blender/travel_outfit.py\nwindow.PP.TRAVEL_OUTFIT='+json.dumps(payload,separators=(',',':'))+';\n',encoding='utf8')
    print(out,out.stat().st_size,flush=True)
for func in [boot,satchel,pin,buckle]:
    group=func.__name__;groups[group]=[];func()
bake()
for i,tag in enumerate(groups):
    for ob in groups[tag]:ob.location.y+=1.5*i
bpy.ops.wm.save_as_mainfile(filepath=str(studio/'TravelOutfit.blend'),compress=True)
