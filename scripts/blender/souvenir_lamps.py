"""灯下旅行 / 21 件房间灯具。Blender 4.5 LTS。正面 +Y，脚底 Z=0，1 Blender 单位 = 1 米。"""
from pathlib import Path
import sys
import math
import tempfile
import bpy
from mathutils import Vector, Euler
from math import cos,sin,pi,tau,sqrt
HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[1]
sys.path.insert(0,str(HERE))
from atelier_export import export_asset

bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
mats={}
def material(name,h,kind='flat'):
    def srgb(v):return v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4
    m=bpy.data.materials.new(name)
    m.diffuse_color=tuple(srgb(int(h[i:i+2],16)/255) for i in (0,2,4))+(1,)
    m['mat']=kind
    mats[name]=m

for name,h,k in [
 ('oak','986448','plank'),('shadow','47332e','flat'),('edge','efc77f','metal'),('bronze','98714b','metal'),
 ('lacquer','265952','flat'),('enamel','4d988a','flat'),('milk','f3dbb2','flat'),
 ('glass','ffc665','glow'),('wick','fff0be','glow'),('petal','ec8d75','flat'),('blossom','fbd7b2','flat'),
 ('river','429d9e','flat'),('wave','9edbd0','flat'),('ink','182f45','flat'),('leaf','488967','flat'),
 ('mint','94bb74','flat'),('foil','c38248','metal')]:
    material(name,h,k)
objects={}
index=0
def begin(place):
    global col,group
    col=bpy.data.collections.new('灯 · '+place)
    scene.collection.children.link(col)
    group=objects[place]=[]

def mesh(band,vertices,faces,smooth=True,label=None):
    global index
    index+=1
    data=bpy.data.meshes.new((label or 'form')+'-%04d'%index)
    data.from_pydata(vertices,[],faces)
    keys=[band] if isinstance(band,str) else list(dict.fromkeys(band))
    for k in keys:data.materials.append(mats[k])
    for i,f in enumerate(data.polygons):
        f.use_smooth=smooth
        if not isinstance(band,str):f.material_index=keys.index(band[i])
    data.update()
    ob=bpy.data.objects.new((label or keys[0])+'-%04d'%index,data)
    col.objects.link(ob);group.append(ob);return ob

def lathe(at,contour,c,n=16,rot=(0,0,0),ys=1,smooth=True,w=0):
    V=[];F=[];colors=[]
    for i,(z,r) in enumerate(contour):
        for j in range(n):
            a=j*tau/n
            V.append((r*cos(a),r*ys*sin(a),z+sin(a*6)*w*r))
            if i:
                b=(i-1)*n+j;d=(i-1)*n+(j+1)%n
                F.append((b,d,d+n,b+n));colors.append(c if isinstance(c,str) else c[i-1])
    for k in [0,len(contour)-1]:
        if contour[k][1]>.001:
            vs=list(range(k*n,k*n+n))
            F.append(vs if k else vs[::-1]);colors.append(c if isinstance(c,str) else c[-1 if k else 0])
    ob=mesh(colors,V,F,smooth);ob.location=at;ob.rotation_euler=rot
    for f in ob.data.polygons:
        if len(f.vertices)>4:f.use_smooth=False
    return ob
def bead(c,x,y,z,r,h=None,ys=1,rot=(0,0,0),n=10,steps=6):
    contour=[(-(h or r)*cos(j*pi/steps),r*sin(j*pi/steps)) for j in range(steps+1)]
    return lathe((x,y,z),contour,c,n,rot,ys)
def rod(c,a,b,r,r1=None,n=7):
    u=Vector(b)-Vector(a)
    ob=lathe(a,[(0,r),(u.length,r if r1 is None else r1)],c,n)
    ob.rotation_euler=u.to_track_quat('Z','Y').to_euler()
    return ob
def curve(c,points,r=.015,cycle=False,res=2):
    data=bpy.data.curves.new('filigree','CURVE');data.dimensions='3D';data.resolution_u=2
    data.bevel_depth=r;data.bevel_resolution=0;data.use_fill_caps=True
    spline=data.splines.new('POLY');spline.points.add(len(points)-1)
    for p,pt in zip(spline.points,points):p.co=tuple(pt)+(1.,)
    spline.use_cyclic_u=cycle;data.materials.append(mats[c])
    ob=bpy.data.objects.new('Wire',data);col.objects.link(ob);group.append(ob);return ob
def ring(c,at,r,t=.014,rot=(0,0,0),n=24):
    ob=curve(c,[(cos(a*tau/n)*r,sin(a*tau/n)*r,0) for a in range(n)],t,True)
    ob.location=at;ob.rotation_euler=rot;return ob
def box(c,at,d,rot=(0,0,0),bevel=.007):
    x,y,z=[k/2 for k in d]
    v=[(i*x,j*y,k*z)for k in [-1,1] for i,j in [(-1,-1),(1,-1),(1,1),(-1,1)]]
    ob=mesh(c,v,[(0,3,2,1),(4,5,6,7)]+[(i,(i+1)%4,(i+1)%4+4,i+4)for i in range(4)],False)
    ob.location=at;ob.rotation_euler=rot
    if bevel:
        mod=ob.modifiers.new('soft edges','BEVEL');mod.width=bevel;mod.segments=1
    return ob

def leaf(c,origin,az,length,width,rise,curl,twist=0,vein=False):
    # 四瓣曲面连接叶脉，边缘起伏和扭转由局部角控制，底面略深。
    V=[];F=[];C=[];path=[]
    for i in range(7):
        s=i/6;b=sin(pi*s);r=length*s
        for j in range(3):
            k=j-1
            q=k*width*b**.7*(1+.23*s)
            z=rise*s+curl*b+width*b*(.27*k*k+twist*s*k)
            P=(origin[0]+r*cos(az)-q*sin(az),origin[1]+r*sin(az)+q*cos(az),origin[2]+z)
            V.append(P)
            if not k:path.append(P)
            if i and j:
                l=3*i+j
                F.append((l-4,l-1,l,l-3));C.append(c)
    # 下侧单独法线
    n=len(V);V.extend(V[:]);F+=[tuple(n+j for j in reversed(q)) for q in F[:]];C+=C[:]
    mesh(C,V,F,True)
    if vein:curve('mint',path[:6],.006)
def foot(k='urn',z=.78):
    if k=='urn':
        lathe((0,0,0),[(0,.28),(.035,.31),(.062,.31),(.084,.265),(.141,.258),(.19,.22),(.26,.19),(.39,.235),(.54,.165),(.59,.086),(z-.058,.075),(z-.048,.195),(z,.207)],
              ['shadow','oak','edge','lacquer','enamel','lacquer','enamel','lacquer','edge','bronze','edge','lacquer'],16)
    elif k=='tripod':
        for i in range(3):
            a=i*tau/3+pi/2
            rod('oak',(.338*cos(a),.338*sin(a),.014),(.174*cos(a),.174*sin(a),z),.027,.061)
            bead('bronze',.337*cos(a),.337*sin(a),.032,.039,.032,n=7,steps=4)
        lathe((0,0,0),[(z-.096,.194),(z-.061,.341),(z-.03,.356),(z,.335)],['shadow','oak','edge'],18)
        ring('bronze',(0,0,z*.38),.28)
    else:
        lathe((0,0,0),[(0,.27),(.035,.311),(.06,.31),(.079,.263),(.127,.226),(.143,.112),(.19,.056),(z-.17,.053),(z-.14,.08),(z-.113,.08),(z-.07,.18),(z,.20)],['shadow','oak','edge','lacquer','enamel','edge','bronze','edge','lacquer','edge','bronze'])
    return z

def fish(x,y,z,L=.93):
    body=lathe((x,y,z),[(-.31,.037),(-.204,.082),(-.076,.131),(.087,.154),(.23,.108),(.31,.037),(.32,0)],
            ['lacquer','enamel','river','wave','enamel','edge'],12,(0,pi*.5,0),.7)
    body.scale=(L,L,L)
    for d in [-1,1]:
        bead('oak',x-.385*L,y,z+d*.091*L,.056*L,.168*L,ys=.42,rot=(0,-d*.76,0))
        bead('ink',x+.211*L,y+d*.071*L,z+.03*L,.023*L,n=7,steps=4)
        bead('wick',x+.215*L,y+d*.09*L,z+.037*L,.006*L,n=6,steps=4)
        bead('edge',x+.044*L,y+d*.105*L,z-.047*L,.029*L,.108*L,ys=.32,rot=(0,1.11,.32*d),n=7,steps=4)
    bead('enamel',x-.087*L,y,z+.139*L,.047*L,.115*L,ys=.26,rot=(0,1.16,0))

begin('brook')
foot('tripod',.83)
lathe((0,0,0),[(.825,.319),(.88,.357),(.92,.327),(.96,.229),(1.05,.064)],['lacquer','edge','river','wave'],18,w=.038)
for a in [-.71,2.59]:
    rod('bronze',(.272*cos(a),.2*sin(a),.879),(.42*cos(a),.31*sin(a),.917),.026)
    curve('bronze',[(.42*cos(a)*cos(x),.31*sin(a)*cos(x),.91+.765*sin(x)) for x in [pi*j/22 for j in range(23)]],.018)
bead('glass',-.08,-.031,1.395,.214,.236)
ring('edge',(-.08,-.031,1.395),.236,.014,(0,.482,0))
rod('edge',(.041,.161,.895),(.041,.195,1.132),.015)
fish(.037,.195,1.153,.898)
for i in range(3):bead('wave',.354+sin(i*4)*.034,.157,1.225+i*.077,.029-.006*i,n=8,steps=4)
begin('forest')
foot('urn',.75)
lathe((0,0,.72),[(0,.09),(.089,.144),(.164,.238),(.34,.306),(.524,.344),(.62,.303),(.65,.24)],['edge','bronze','glass','wick','glass','edge'])
for i in range(9):
    a=tau*i/9
    curve('bronze',[(r*cos(a),r*sin(a),z+.72) for z,r in [(.067,.134),(.165,.245),(.34,.31),(.524,.344),(.62,.304)]],.008)
lathe((0,0,1.273),[(0,.347),(.044,.381),(.102,.36),(.18,.29),(.24,.154),(.256,.067)],['edge','oak','shadow','oak','bronze'])
curve('bronze',[(0,0,1.506),(.038,0,1.671),(.133,0,1.704)],.035)
for i in range(5):leaf('mint' if i%2 else 'leaf',(.023,0,1.58),.51+i*tau/5,.44,.122,-.22,.081,.59,True)

begin('jungle')
foot('urn',.78)
for i in range(8):
    a=i*2.34
    z=1.38+.28*cos(i*.8);q=(.227*cos(a),.18*sin(a),z)
    rod('leaf',(0,0,.73),q,.019,.01)
    leaf(['leaf','enamel','mint'][i%3],q,a,.305,.149,-.56,.121,.68,True)
for d in [-1,1]:
    q=(d*.13,0,1.388)
    rod('foil',(0,0,.74),q,.016)
    for j in range(3):
        k=Vector(q)+Vector((d*j*.071,.017*j,.059*j))
        leaf('glass' if j%2==0 else 'wick',k,pi*(d<0)-.12*j,.104,.055,.279,.056,.84)
    leaf('petal',(d*.055,-.012,1.317),pi*(d<0),.432,.091,.216,-.08,.51)
bead('glass',0,.061,1.018,.129,.203)

begin('meadow')
foot('stem',.85)
for i in range(5):leaf(['leaf','mint'][i%2],(0,0,.672),i*2.41,.389,.097,.227+.125*cos(i*3),.066,.61,True)
rod('bronze',(0,0,.819),(0,0,1.362),.022)
bead('glass',0,0,1.33,.261,n=15,steps=9)
for i in range(41):
    t=2.39996*i
    z=2*(i+.5)/41-1;r=sqrt(1-z*z)
    n=Vector((r*cos(t),r*sin(t),z))
    p=Vector((0,0,1.33));w=.417+sin(5*i)*.045
    rod('edge',p+n*.25,p+n*w,.012,.007,5)
    ob=bead('wick' if i%4 else 'milk',*(p+n*w),.062,.045,n=7,steps=4)
    ob.rotation_euler=n.to_track_quat('Z','Y').to_euler()

begin('savanna')
foot('tripod',.61)
lathe((0,0,.597),[(0,.30),(.06,.345),(.113,.241),(.13,.12)],['bronze','enamel','oak'])
rod('shadow',(-.087,0,.71),(.017,0,1.392),.089,.037)
for i in range(7):
    a=i*2.397;r=.303+.046*cos(i*4);p=(r*cos(a),r*.71*sin(a),1.531+.06*sin(i*4))
    rod('oak',(0,0,1.14+i*.032),p,.032,.016)
    bead('lacquer' if i%2==0 else 'leaf',*p,.211,.104,.794)
    bead('mint',p[0],p[1],p[2]+.059,.164,.069,.68)
bead('glass',.11,-.14,1.214,.277,n=16,steps=10)
bead('leaf',0,0,1.635,.307,.129)
for x in [-.24,-.16,.22]:leaf('mint',(x*.52,.08,.712),x*3,.096,.051,.171,.029,.4)
begin('desert')
foot('tripod',.681)
for j in range(2):
    at=(0,0,1.15)
    lathe(at,[(0,.029),(.07,.053),(.226,.187),(.283,.223),(.392,.223),(.431,.203)],['wick','glass','glass','milk','edge'],20,(pi*j,0,0))
    lathe(at,[(.406,.226),(.445,.349),(.473,.35),(.497,.339),(.516,.282)],['bronze','lacquer','edge','enamel'],18,(pi*j,0,0))
for a in [tau*i/4+pi/4 for i in range(4)]:
    x=.287*cos(a);y=.287*sin(a)
    rod('oak',(x,y,.68),(x,y,1.617),.024)
    for z in [.764,1.539]:bead('edge',x,y,z,.041,.059,n=7,steps=4)
ring('edge',(0,0,1.15),.403,.012,(.44,.16,0))
bead('edge',0,0,1.679,.071,.034)

begin('farm')
foot('tripod',.65)
lathe((0,0,.643),[(0,.302),(.057,.296),(.112,.263),(.68,.192),(.701,.248),(.756,.295),(.89,.153),(1,.028)],['lacquer','bronze','milk','edge','lacquer','enamel','lacquer'])
for i in range(6):
    a=i*tau/6
    box('glass',(.245*cos(a),.245*sin(a),.936),(.052,.112,.192),(.0,0,a))
rod('bronze',(0,.023,1.283),(0,.392,1.283),.048)
for i in range(4):
    a=i*pi/2+.613
    rod('oak',(0,.326,1.283),(.458*cos(a),.326,1.283+.458*sin(a)),.021)
    box('edge',(.31*cos(a),.328,1.283+.31*sin(a)),(.355,.041,.141),(0,-a,0))
    box('glass',(.315*cos(a),.354,1.283+.315*sin(a)),(.316,.025,.102),(0,-a,0))
bead('lacquer',0,.389,1.283,.074)
begin('lake')
foot('stem',.864)
lathe((0,0,.831),[(0,.139),(.084,.345),(.128,.416),(.146,.416),(.156,.389)],['lacquer','enamel','edge','river'])
for i in range(20):
    a=i*2.4;j=i//10
    leaf(('petal' if i%3 else 'blossom') if not j else ('wick' if i%2 else 'glass'),(0,0,1+.019*j),a,.489-.152*j,.141,.304+.29*j+.061*cos(i*2),-.127,.16)
bead('glass',0,0,1.289,.23,.319,n=16,steps=9)

begin('beach')
foot('urn',.76)
ring('edge',(0,0,.802),.257,.033)
lathe((0,0,.771),[(0,.137),(.038,.196),(.106,.27)],['lacquer','bronze'])
# A scallop shell fans out from a common hinge behind the pearl.
for j in [0,1]:
    for i in range(13):
        th=(i-6)*.184
        dist=.65-.071*abs(th)
        a=Vector((0,-.21,.875))
        u=Vector((.731*sin(th),1.074*cos(th),.18+.073*cos(th))) if j else Vector((.781*sin(th),-.206*cos(th),1.089*cos(th)))
        q=a+u*dist
        r=rod('blossom' if i%2 else 'milk',a,q,.015,.078,9)
        bead('blossom' if i%2 else 'milk',*q,.079,.076,n=9,steps=5)
        if i%2:rod('edge',a+Vector((0,.019,.008)),q,.008,.014,6)
bead('wick',0,.081,1.224,.246,n=18,steps=10)
bead('glass',0,.081,1.229,.245,.253,n=18,steps=9)
for x in [-.261,.261]:bead('edge',x,.186,1.037,.048)

begin('sea')
foot('tripod',.576)
rod('river',(0,0,.571),(0,0,1.313),.026)
for i in range(9):
    a=i*tau/9
    curve(['wave','edge','enamel'][i%3],[((.234+.062*sin(j*.68+i))*cos(a+.24*sin(j*.51)),(.234+.057*sin(j*.69+i))*sin(a+.24*sin(j*.51)),1.331-j*(.051+.013*cos(i*4)))for j in range(11)],.021-.005*(i%2))
lathe((0,0,1.293),[(0,.363),(.036,.433),(.092,.417),(.194,.357),(.312,.253),(.38,.114),(.391,0)],['lacquer','enamel','glass','wick','glass','glass'],24,w=.041)
for i in range(9):
    a=i*tau/9
    bead('edge',.409*cos(a),.409*sin(a),1.318,.035,.043,n=7,steps=4)
begin('mountain')
foot('tripod',.643)
rod('bronze',(.173,-.189,.643),(.172,-.169,1.167),.028)
bead('glass',.172,-.169,1.377,.314,.316,.34,n=18,steps=9)
for i,(x,y,h,r) in enumerate([(-.326,-.051,.513,.176),(-.155,0,.96,.258),(.049,.051,.712,.236),(.257,.082,.51,.228)]):
    lathe((x,y,.646),[(0,r),(.231*h,r*.961),(.646*h,r*.54),(.665*h,r*.543),(.862*h,r*.251),(h,.018)],['lacquer','enamel' if i%2 else 'ink','wave','milk','wick'],7,smooth=False)
for x in [-.296,.234]:
    for i in range(3):bead('wave',x+.076*i,.26,.791+.076*sin(i*3+x*4),.087,.066,.51,n=7,steps=4)
begin('cave')
foot('urn',.701)
for i in range(9):
    a=i*2.3849;h=.933 if not i else .596+.185*cos(i*4)
    ob=lathe((0,0,.653),[(0,.096),(.075,.13),(.143,.124),(.769*h,.099),(.777*h,.101),(h,.005)],['bronze','enamel','glass' if i%2 else 'river','edge','wick' if i%3 else 'wave'],6,rot=(0,0 if not i else .417+.282*sin(i*2),a),smooth=False)
ring('edge',(0,0,1.079),.413,.015,(.343,-.231,0))
for j in [1,2]:
    a=tau*j/3
    end=Euler((.343,-.231,0)).to_matrix()@Vector((.413*cos(a),.413*sin(a),0))+Vector((0,0,1.079))
    rod('edge',(0,0,1.05),end,.014)

begin('snow')
foot('stem',.758)
ring('bronze',(0,0,1.257),.497,.027,(pi*.5,0,0),36)
bead('wick',0,0,1.257,.147,.16,.667,n=12)
for i in range(6):
    a=tau*i/6+pi/2
    end=(.472*cos(a),0,1.257+.472*sin(a))
    rod('wave',(0,0,1.257),end,.047,.021)
    for h in [-1,1]:
        for k in [1,2]:
            a2=a+.691*h
            x=.116*(k+.5)*cos(a);z=.116*(k+.5)*sin(a)+1.257
            rod('glass',(x,0,z),(x+.143*cos(a2),0,z+.143*sin(a2)),.029,.017,6)
    bead('enamel',*end,.042,n=7,steps=4)
begin('antarctic')
foot('tripod',.643)
lathe((0,0,.627),[(0,.201),(.047,.355),(.077,.343),(.1,.316)],['lacquer','edge','river'])
rod('bronze',(0,-.09,.663),(0,-.07,.897),.036)
bead('glass',0,-.071,1.207,.356,.419,.54,n=22,steps=12)
curve('edge',[(.373*cos(u*.1),-.071,1.207+.44*sin(u*.1))for u in range(0,63)],.021,True)
for d in [-1,1]:
    bead('ink',d*.212,.241,1.234,.111,.296,.412,(0,d*.923,0),n=13,steps=8)
    bead('enamel',d*.239,.264,1.204,.084,.271,.328,(0,d*.923,0),n=12,steps=6)
lathe((0,.219,.695),[(0,.202),(.167,.128),(.276,.089),(.344,.087),(.405,.155),(.446,.102)],['wave','enamel','ink','ink','ink'],13,ys=.447)
for k in range(12):
    a=tau*k/12
    bead('wick',.285*cos(a),.251*sin(a),.783+.14*sin(5*k),.034,n=7,steps=4)
begin('academy')
foot('stem',.84)
for i in range(4):
    ring(['edge','foil','enamel','bronze'][i],(0,0,1.283),.463-i*.065,.019,(pi/2-i*.32,.17,.862*i),32)
for i in range(9):
    a=tau*i/9
    bead('edge' if i%2 else 'enamel',.463*cos(a),0,1.283+.463*sin(a),.037,n=8,steps=4)
bead('glass',0,0,1.283,.19,n=16,steps=9)
bead('enamel',.223,.108,1.165,.069)
bead('wick',-.268,-.067,1.449,.053)
rod('edge',(0,0,1.738),(0,0,1.846),.023)
bead('edge',0,0,1.85,.039)
begin('undergrove')
foot('tripod',.686)
lathe((0,0,.664),[(0,.29),(.061,.379),(.123,.355),(.148,.279)],['oak','leaf','mint'])
for x,y,h,r in [(-.131,-.084,.691,.343),(.233,.071,.431,.221),(-.193,.192,.263,.162)]:
    lathe((x,y,.78),[(0,.263*r),(.34*h,.204*r),(.86*h,.124*r),(h,.268*r)],['milk','blossom','edge'],10)
    lathe((x,y,.78+h),[(-.121,r*.165),(-.068,r*.911),(-.016,r),(.058,r*.914),(r*.516,r*.594),(r*.714,0)],['wick','glass','lacquer','enamel','river'],18,w=.053)
    for k in range(6):
        a=tau*k/6
        bead('wick',x+r*.763*cos(a),y+r*.763*sin(a),.81+h+.254*r,.101*r,n=7,steps=4)

begin('garden')
foot('urn',.68)
rod('leaf',(0,0,.676),(.036,0,1.369),.04,.026)
for d in [-1,1]:leaf('mint' if d>0 else 'leaf',(0,0,.746),pi*(d==-1),.417,.133,.241,.099,.818,True)
for i in range(15):
    a=tau*i/15
    bead('glass' if i%3 else 'edge',.022+.312*cos(a),.014+.019*cos(12*a),1.332+.321*sin(a),.079,.157,.486,(0,pi/2-a,0),n=8,steps=5)
bead('oak',.022,.019,1.332,.223,.224,.472,n=19,steps=9)
for i in range(23):
    a=i*2.399;r=.037*sqrt(i)
    bead('bronze' if i%2 else 'edge',.022+r*cos(a),.123-r*r*1.177,1.332+r*sin(a),.019,n=6,steps=4)
begin('orchard')
foot('urn',.671)
rod('oak',(0,0,.65),(.013,.003,1.297),.063,.043)
for i in range(6):
    a=i*2.4
    r=.269+.064*sin(5*i)
    p=(r*cos(a),r*.766*sin(a),1.273+.185*sin(i*3.78))
    rod('oak',(0,0,.843+i*.051),p,.031,.016)
    x,y,z=p
    bead('glass' if i%3 else 'petal',x,y,z-.155,.152,.139,n=12,steps=7)
    for d in [-1,1]:leaf('leaf' if d<0 else 'mint',p,a+d*.957,.212,.091,.15,.044,.72,True)
bead('leaf',.003,0,1.407,.227,.181,n=12,steps=6)
begin('pasture')
foot('tripod',.658)
for d in [-1,1]:
    for h in [-1,1]:rod('shadow',(d*.162,h*.14,.642),(d*.158,h*.137,.956),.039,.063)
bead('milk',0,0,1.087,.328,.269,n=12,steps=7)
for i in range(16):
    a=i*2.39996;z=2*(i+.5)/16-1;r=sqrt(1-z*z)
    bead('wick' if i%2 else 'glass',.264*r*cos(a),.261*r*sin(a),1.094+.235*z,.16,.168,n=9,steps=5)
bead('shadow',0,.305,1.182,.207,.206,.722,n=15,steps=8)
for d in [-1,1]:
    bead('oak',d*.195,.292,1.225,.071,.142,.67,(0,-d*.862,0))
    bead('ink',d*.087,.435,1.202,.029,n=8)
    bead('wick',d*.084,.456,1.212,.009,n=5,steps=4)
    bead('blossom',d*.091,.279,1.386,.113,n=8,steps=4)
bead('petal',0,.444,1.145,.033,.02,.46,n=7)
bead('edge',0,.317,.952,.059,.067)
begin('coffee')
foot('tripod',.658)
for d in [-1,1]:rod('bronze',(d*.266,-.133,.678),(d*.266,-.133,1.438),.021)
ring('edge',(0,.009,1.326),.307,.031)
lathe((0,.042,.656),[(0,.147),(.037,.189),(.104,.19),(.314,.233),(.342,.222),(.338,.186),(.309,.181)],['lacquer','edge','enamel','milk','edge','oak'],20)
ring('enamel',(.227,.042,.846),.118,.029,(pi*.5,0,0))
lathe((0,0,1.176),[(0,.031),(.054,.115),(.356,.331),(.38,.347),(.396,.341),(.388,.299),(.342,.273)],['bronze','glass','enamel','edge','milk','oak'],20)
for i in range(16):
    a=tau*i/16
    rod('milk',(.126*cos(a),.126*sin(a),1.245),(.337*cos(a),.337*sin(a),1.539),.008,.021,5)
rod('foil',(0,0,.977),(0,0,1.182),.005)
bead('glass',.006,0,1.09,.023,.049)

begin('metro')
foot('tripod',.533)
lathe((0,0,.51),[(0,.302),(.051,.375),(.133,.307),(.173,.272),(.313,.237),(.422,.212),(.621,.19),(.662,.227),(.709,.308),(.744,.306),(.756,.27)],['shadow','bronze','edge','milk','petal','milk','lacquer','bronze','edge','lacquer'],16)
lathe((0,0,1.222),[(0,.157),(.173,.166),(.295,.162),(.308,.257),(.446,.061),(.465,.026)],['glass','wick','bronze','lacquer','edge'],12)
for i in range(10):
    a=tau*i/10
    rod('lacquer',(.169*cos(a),.169*sin(a),1.24),(.169*cos(a),.169*sin(a),1.542),.013,n=5)
    rod('bronze',(.282*cos(a),.282*sin(a),1.25),(.282*cos(a),.282*sin(a),1.353),.009,n=5)
ring('bronze',(0,0,1.353),.283)
rod('edge',(0,0,1.641),(0,0,1.757),.014)
bead('edge',0,0,1.765,.03,n=7)
for i in range(4):
    a=tau*i/4
    box('ink',(.209*cos(a),.209*sin(a),.986),(.039,.057,.106),(0,0,a))

if len(objects)!=21:raise ValueError('Incomplete atlas')
dst=ROOT/'renderer'/'art'/'meshes'/'castleSouvenirs.js'
chunks=[]
with tempfile.TemporaryDirectory() as folder:
    for place,things in objects.items():
        asset=Path(folder)/(place+'.js')
        data=export_asset('castle_'+place,things,asset,scene='castle',budget=6400)
        chunks.append(asset.read_text(encoding='utf8'))
dst.write_text(''.join(chunks),encoding='utf8',newline='\n')
for j,(place,things) in enumerate(objects.items()):
    for ob in things:
        ob.location.x+=(j%7-3)*1.65
        ob.location.y+=(j//7-1)*1.88
scene.world=bpy.data.worlds.new('White studio')
scene.world.color=(.71,.79,.84)
studio=ROOT.parent/'Desktopia-evidence'/'B8blends';studio.mkdir(exist_ok=True,parents=True)
bpy.ops.wm.save_as_mainfile(filepath=str(studio/'灯下旅行.blend'),compress=True)
