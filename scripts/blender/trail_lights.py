"""Fourteen site-specific lanterns.  Blender 4.5 LTS, headless.
The base, fittings and unlit lens are solid. A second shell sits just over
the opaque glass when the player turns the lamp on. Only that small part
changes at runtime. Keep the optics at the actual game light position.
"""
from pathlib import Path
from math import sin, cos, pi, tau, sqrt
from mathutils import Vector
import bpy
import sys
import json

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
sys.path.insert(0, str(HERE))
from atelier_export import export_asset

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
materials = {}
xy = 2.83 / 4.62
def real(p): return Vector((p[0]*xy, p[1]*xy, p[2]/4))
def polar(a, r, z): return (r*cos(a), r*sin(a), z)
def radial(n, start=0): return [start+i*tau/n for i in range(n)]

def mesh(name, v, f, tones, smooth=False, caps=0):
    global serial
    serial += 1
    tag = place+'_'+name+'_'+str(serial)
    data = bpy.data.meshes.new(tag)
    data.from_pydata(v, [], f)
    if isinstance(tones, str): tones=[tones]*len(f)
    keys=list(dict.fromkeys(tones))
    for color in keys:
        if color not in materials:
            k=bpy.data.materials.new(color)
            k['mat']={'M':'metal','W':'plank','L':'glow','S':'stone','R':'rock','B':'bark'}.get(color[:1],'flat')
            def ch(i):
                a=int(color[-6:][i:i+2],16)/255
                return a/12.92 if a<=.04045 else ((a+.055)/1.055)**2.4
            k.diffuse_color=tuple(ch(i) for i in (0,2,4))+(1,)
            materials[color]=k
        data.materials.append(materials[color])
    for j,p in enumerate(data.polygons):
        p.use_smooth=smooth and j<len(f)-caps
        p.material_index=keys.index(tones[j])
    data.update()
    obj=bpy.data.objects.new(tag,data)
    group.objects.link(obj)
    return obj

def join_rows(rings, tones, name, smooth, cap=True):
    n=len(rings[0])
    f=[]; c=[]
    tone=tones if isinstance(tones,list) else [tones]*(len(rings)-1)
    assert len(tone)==len(rings)-1,(tone,len(rings))
    for i in range(len(rings)-1):
        for j in range(n):
            a=i*n+j;b=i*n+(j+1)%n
            f.append((a,b,b+n,a+n))
            c.append(tone[i] if isinstance(tone[i],str) else tone[i][j%len(tone[i])])
    if cap:
        l=n*(len(rings)-1)
        f.extend([tuple(reversed(range(n))),tuple(range(l,l+n))])
        c.extend([c[0],c[-1]])
    return mesh(name,[v for row in rings for v in row],f,c,smooth,2 if cap else 0)

def lathe(profile, tones, n=10, smooth=True, angle=0, center=(0,0), shape=None, name='turned'):
    rings=[]
    for i,(z,r) in enumerate(profile):
        ring=[]
        for j,t in enumerate(radial(n,angle)):
            X,Y,Z=shape(t,j,r,z,i) if shape else polar(t,r,z)
            ring.append(real((X+center[0],Y+center[1],Z)))
        rings.append(ring)
    return join_rows(rings,tones,name,smooth)

def bead(x,y,z,r,h,color,n=7):
    return lathe([(z-h,.002),(z-h*.57,.84*r),(z+h*.48,.85*r),(z+h,.002)],color,n,center=(x,y),name='bead')

def tube(points, width, color, n=5, closed=False, smooth=True):
    path=[real(p) for p in points]
    sizes=width if isinstance(width,list) else [width]*len(path)
    u=None
    rings=[]
    for i,p in enumerate(path):
        a=path[i-1] if i or closed else p
        b=path[(i+1)%len(path)] if i+1<len(path) or closed else p
        d=(b-a).normalized()
        if u is None: u=Vector((1,0,0) if abs(d.x)<.9 else (0,1,0))
        u=(u-u.dot(d)*d).normalized()
        v=d.cross(u).normalized()
        rings.append([p+(u*cos(t)+v*sin(t))*sizes[i]*xy for t in radial(n,pi/n)])
    if closed:rings.append(rings[0])
    return join_rows(rings,color,'wire',smooth,not closed)

def hoop(z,r,w,c,n=12,tilt=0,spin=0):
    ring=[]
    for a in radial(n):
        x,y=r*cos(a),r*sin(a)*cos(tilt)
        ring.append((x*cos(spin)-y*sin(spin),x*sin(spin)+y*cos(spin),z+4*xy*r*sin(a)*sin(tilt)))
    tube(ring,w,c,4,True)

def petal(a, rows, c1, c2=None, fold=.07, twist=0):
    # A ridge and two independently coloured halves follow the curling blade.
    v=[]; f=[]; c=[]
    for j,(r,z,w) in enumerate(rows):
        b=a+j*twist
        for side in (-1,0,1):
            v.append(real((cos(b)*r-sin(b)*w*side,sin(b)*r+cos(b)*w*side,z+(0 if side else fold))))
        if j:
            l=(j-1)*3
            f.extend([(l,l+3,l+4,l+1),(l+1,l+4,l+5,l+2)])
            c.extend([c1,c2 or c1])
    return mesh('fold',v,f,c)

def ribs(n,c,lo=.287,hi=.343,start=0,w=.022,belly=0):
    for a in radial(n,start):
        points=[polar(a,lo,3.29),polar(a,hi,4.13)]
        if belly:points.insert(1,polar(a,belly,3.7))
        tube(points,w,c,4,False,False)

def optic(profile, tint='Lffdf9a', n=10, angle=0):
    # Glass core with 0.006-grid clearance above the unlit shell. Top and
    # bottom sit inside the ferrules and are invisible from normal play.
    def lens(on):
        colors=([tint if i!=1 else 'Lfff0c6' for i in range(len(profile)-1)]
                if on else ['#40515a' if i!=1 else '#63747a' for i in range(len(profile)-1)])
        return lathe([(z,r+(.006 if on else 0)) for z,r in profile],colors,n,True,angle,name='lens')
    lens(False)
    return lens(True)

def pedestal(c, c2, b=.277, n=10, smooth=False):
    lathe([(-.62,b),(.19,b),(.28,b*.83),(.35,b*.89),(.44,b*.65)],
          [c,c,c2,c],n,smooth,name='foot')
def top_button(z,c='Md99c54'):
    lathe([(z-.045,.062),(z+.067,.091),(z+.20,.019)],c,8)

brass='Md99c54'
gold='Mefc877'
bronze='M936043'
coal='M34414a'
navy='M244c62'
cream='#f8e5bb'
steel='M879d9e'
jade='M307f77'
cedar='W975c3b'
bark='B734935'
gris='#696976'
slate='M3b5369'
scarlet='Mbc5036'
ice='#f3f6e8'

def forest():
    # Old oak, copper scales and a split cedar frame
    pedestal('#605648',bronze,.30,8)
    lathe([(.29,.18),(.93,.151),(2.23,.119),(3.28,.179)], [bark,'B815337',bark],9,False,
          shape=lambda t,j,r,z,i: (r*cos(t)+[0,-.066,.054,0][i],r*sin(t),z))
    for a in radial(3,.2):
        tube([polar(a,.108,1.55),polar(a,.233,2.54),polar(a,.27,3.22)], [.066,.048,.035],bark,5)
        for j in range(2):
            petal(a+j*.52,[(.19,2.58+j*.32,.006),(.326,2.68+j*.28,.09),(.432,2.94+j*.28,.003)],
                  '#46814e','#7da24c',.06)
    lathe([(3.12,.16),(3.25,.364),(3.36,.34)], [bronze,gold],8,False)
    ribs(6,'M513c31',.284,.32)
    lathe([(4.02,.338),(4.14,.418),(4.22,.56),(4.31,.525),(4.51,.254),(4.85,.066)],
          [bronze,gold,jade,'M397067',jade],12,False,shape=lambda a,j,r,z,i:polar(a,r,z+(.104 if i in (2,3) and j%2 else 0)))
    for a in radial(6,pi/6):tube([polar(a,.538,4.39),polar(a,.256,4.55),polar(a,.053,4.84)],.019,brass,4)
    top_button(4.83)
    return optic([(3.312,.27),(3.46,.275),(3.87,.298),(4.06,.302)],n=12)

def jungle():
    # Split bamboo, plaited bands and folding leaves
    for i,a in enumerate(radial(3)):
        x,y,_=polar(a,.099,0)
        lathe([(-.54,.09),(.46,.085),(1.98,.082),(3.21,.071)],['#99602b','#b58a3b','#957136'],7,True,center=(x,y))
    for z in (.42,.69,1.61,2.54,2.74):
        lathe([(z-.05,.18),(z,.195),(z+.06,.18)], [bark,'#d69b53'],9)
    for a in radial(4):
        tube([polar(a,.13,2.53),polar(a+.35,.302,3.18),polar(a+.45,.32,4.08)],.033,cedar,5)
    lathe([(3.08,.166),(3.2,.35),(3.32,.32)],['#93603a','#d3ab6f'])
    for z in (3.46,3.85):hoop(z,.298,.018,'#b87c42')
    lathe([(4.01,.336),(4.31,.4),(4.48,.135)], [cedar,'#476849'])
    for i,a in enumerate(radial(8)):
        petal(a,[(.03,4.68,.05),(.21,4.52,.174),(.44,4.22,.218),(.559,4.04,.102),(.57,3.86+(i%2)*.22,.006)],
              '#268a63' if i%2 else '#3c9365','#206f55',.15,.06)
    top_button(4.66)
    return optic([(3.26,.263),(3.45,.284),(3.8,.276),(4.05,.245)],'Lffd279',9)

def meadow():
    # Enamel day-lily, unfurling sepals and dewdrops
    pedestal('#89805b','Mab7151',.253)
    lathe([(.27,.174),(.69,.107),(1.87,.082),(2.79,.111),(3.26,.245)],'M478275')
    for j,a in enumerate(radial(4)):
        k=(j%2)*.76
        petal(a,[(.092,.67+k,.02),(.198,1.21+k,.09),(.322,1.41+k,.113),(.43,1.32+k,.008)],
              '#689754','#8fb862',.077,.12)
    lathe([(3.13,.178),(3.27,.279),(3.35,.312)],['M4a8573',brass])
    for i,a in enumerate(radial(8)):
        petal(a,[(.183,3.16,.022),(.353,3.27,.128),(.423,3.54,.131),(.475,3.93-.32*(i%2),.011)],
              '#ec9369' if i%2 else '#faf0c2','#fac38b',.094,-.024)
        if i%2==0:bead(*polar(a-.075,.46,3.911),.034,.081,gold,5)
    lathe([(4.025,.182),(4.094,.181),(4.204,.079)],['M9f6956',brass],10)
    for a in radial(5):bead(*polar(a,.082,4.223),.058,.166,'#e6a047',5)
    return optic([(3.29,.199),(3.59,.331),(3.855,.285),(4.104,.149)],'Lffbc81',12)

def savanna():
    # Iron tripod and an ochre perforated shade with beaded pendants
    for a in radial(3,pi/2):
        tube([polar(a,.253,-.55),polar(a,.24,.39),polar(a,.082,2.27),polar(a,.262,3.26)],
             [.059,.064,.05,.067],coal,6)
    for z,r in ((.505,.229),(1.11,.183),(2.72,.18)):
        hoop(z,r,.024,brass,9)
    lathe([(1.84,.135),(2.04,.164),(2.23,.136),(2.42,.164),(2.55,.128)],['#a64a33','#e2b579','#416467',bronze],9)
    lathe([(3.19,.313),(3.26,.328),(3.38,.269)], [coal,brass])
    lathe([(4,.265),(4.143,.362),(4.23,.549),(4.34,.549),(4.52,.241),(4.68,.078)],
          [coal,'M8c482e',gold,('#a94731','#d3954f','#b65530'),bronze],15,False)
    ribs(3,coal,.262,.303,.49,.022)
    for j,a in enumerate(radial(5)):
        tube([polar(a,.493,4.225),polar(a,.495,3.876)],.009,bronze,4)
        bead(*polar(a,.495,3.898),.045,.145,'#33a5a2' if j%2 else '#e75c3b',5)
    top_button(4.66)
    return optic([(3.314,.243),(3.41,.239),(3.84,.28),(4.087,.269)],'Lffbd6e')

def desert():
    # Glazed mihrab lantern, faceted shoulder and crescent
    tile='M1b8e91'
    lathe([(-.54,.257),(.12,.257),(.27,.328),(.42,.287),(.48,.204),(.86,.221),(1.13,.185),
           (1.32,.119),(1.61,.118),(2.48,.109),(2.73,.185),(2.91,.173),(3.02,.244),(3.21,.359),(3.39,.31)],
          ['#a56448','#cd7844',tile,gold,tile,('#fff1c8','#329a91'),tile,brass,'#a96b3d',tile,
           '#eecc7e',tile,bronze,gold],12,False)
    for a in radial(6):
        points=[polar(a,.306,3.32),polar(a,.306,3.71),polar(a+.21,.317,3.929),
                polar(a+.52,.326,4.073),polar(a+.82,.317,3.929),polar(a+pi/3,.306,3.71)]
        tube(points,.021,bronze,4)
    lathe([(4.031,.322),(4.19,.368),(4.249,.318),(4.491,.433),(4.766,.26),(4.933,.076),(5.047,.041)],
          [gold,'#99533e',tile,('M39a7a6',tile),'M52b5b6',gold],12,False)
    tube([(0,.11*cos(a),5.286+.275*sin(a)) for a in [1.18+i*.387 for i in range(11)]],
         [.006,.014,.022,.035,.038,.038,.037,.03,.023,.017,.004],gold,5)
    return optic([(3.313,.246),(3.605,.243),(3.966,.269),(4.07,.291)],'Lffab54',12)

def lake():
    # Three oars at the lake and a weathercock shaped like a diving bird
    for a in radial(3,pi/6):
        tube([polar(a,.202,-.4),polar(a,.182,1.34),polar(a+.339,.086,2.108),polar(a+.52,.252,3.288)],
            [.069,.086,.044,.062],cedar,6)
        for side in (0,pi):
            petal(a+side*.074,[(.188,.26,.061),(.216,.473,.122),(.183,1.28,.09),(.135,1.66,.032)],
                 '#327677','#91bfa0',.029,-.011 if side else .028)
    for z in (1.92,2.025,2.13):hoop(z,.142,.029,'#d8b47b',9)
    lathe([(3.13,.214),(3.245,.389),(3.36,.337)], [navy,brass],9)
    ribs(3,navy,.323,.323,pi/6,w=.029)
    lathe([(4.028,.342),(4.101,.415),(4.167,.43),(4.323,.256),(4.404,.152)],
          [brass,navy,jade,'#3e7366'],12,True)
    lathe([(4.31,.048),(4.704,.04)],gold,6)
    tube([(-.398,0,4.628),(.415,0,4.628)],.023,brass,5)
    tube([(-.242,0,4.974),(-.071,0,4.806),(.114,0,4.863),(.179,0,5.066)],
         [.023,.137,.094,.067],navy,7)
    bead(.182,0,5.085,.088,.202,'#32696d',8)
    tube([(.241,0,5.046),(.394,0,4.991)],[.044,.003],brass,5)
    for a in (pi/2,-pi/2):
        petal(a,[(.035,4.82,.09),(.136,4.965,.136),(.311,5.023,.012)],'#488992','#85b0ac',.056,.46)
    return optic([(3.306,.277),(3.477,.295),(3.873,.298),(4.071,.281)],'Lfff1bd',10)

def beach():
    # A whitewashed piling with a cowrie and an open scallop fan
    lathe([(-.68,.216),(.48,.232),(.61,.199),(1.62,.192),(2.87,.149),(3.13,.204),(3.24,.321),(3.327,.314)],
          [cedar,'#967658','#ddd3b7','#f1e6c4',scarlet,'#c17452',bronze],10,False)
    for z in (.38,.522,.674,2.69,2.801,2.919):hoop(z,.23 if z<1 else .179,.031,'#b99469',10)
    tube([(0,-.179,2.69),(0,-.21,2.21)],.014,bronze,5)
    lathe([(1.974,.018),(2.104,.102),(2.236,.087),(2.308,.013)],'#fff3d1',8,True,center=(0,-.216))
    ribs(4,'#895835',.279,.317,.75,.021)
    lathe([(4.02,.307),(4.112,.343),(4.277,.294),(4.52,.207)], ['#ba5632','#ea8057','#f7d6aa'],10)
    for j,a in enumerate(radial(10,.2)):
        petal(a,[(.055,4.734,.024),(.299,4.538,.093),(.445,4.259,.132),(.486,4.167,.095),(.453,4.139,.012)],
              '#ffc790' if j%2 else cream,'#da7555',.136)
    bead(0,0,4.805,.112,.21,cream,8)
    return optic([(3.26,.23),(3.48,.278),(3.8,.304),(4.066,.274)],'Lffdc92',9)

def sea():
    # A miniature lighthouse, salt-bleached tile and a thin gallery railing
    lathe([(-.6,.31),(.16,.321),(.32,.282),(.48,.259),(1.006,.235),(1.48,.219),(2.071,.191),
           (2.67,.174),(2.779,.233),(3.052,.413),(3.153,.433),(3.23,.395),(3.331,.287)],
          [slate,'#e1d1ab',navy,cream,navy,cream,navy,cream,navy,brass,navy,navy],12)
    for j,z in enumerate((.743,1.761,2.414)):
        a=2*pi*j/3+.15;r=.241-.031*j
        bead(*polar(a,r,z),.06,.156,brass,6)
        bead(*polar(a,r+.022,z),.047,.11,coal,6)
    hoop(3.643,.417,.023,cream)
    for a in radial(6):
        tube([polar(a,.414,3.113),polar(a,.415,3.643)],.016,cream,4)
    ribs(6,navy,.251,.271,.13,.021)
    for z in (3.524,3.784,3.953):hoop(z,.249,.012,brass)
    lathe([(4.033,.261),(4.153,.323),(4.229,.361),(4.364,.298),(4.533,.124),(4.65,.055)],
          [navy,gold,scarlet,'Mb5442d','M773e33'],12)
    top_button(4.626)
    return optic([(3.268,.227),(3.456,.243),(3.85,.242),(4.083,.237)],'Lffcf73',12)

def mountain():
    # Hewn granite, carved finials and a small tier of late snow
    stone='#89877d'; shadow='#605d56'
    lathe([(-.562,.329),(.28,.33),(.4,.27),(.549,.288),(.72,.218),(1.034,.169),(1.696,.184),
           (2.515,.192),(2.612,.231),(2.84,.204),(3.139,.415),(3.232,.41),(3.37,.369)],
          [shadow,stone,shadow,'#a7a495',shadow,stone,stone,shadow,stone,shadow,stone,shadow],8,False,pi/8)
    for a in radial(4):
        petal(a,[(.185,1.01,.003),(.207,1.618,.092),(.185,2.151,.003)],'#797970','#aaab9e',.052)
    ribs(4,shadow,.347,.341,pi*.25,.056)
    lathe([(4.014,.378),(4.179,.445),(4.239,.556),(4.361,.561),(4.596,.284),(4.93,.118)],
          [shadow,stone,slate,'#979681',shadow],8,False,0,
          shape=lambda a,j,r,z,i:polar(a,r,z+(.156 if i in (2,3) and j%2 else 0)))
    lathe([(4.393,.534),(4.512,.421),(4.682,.295),(4.951,.116)],
          ['#d8e7ec',ice,ice],8,True,0,
          shape=lambda a,j,r,z,i:polar(a,r*(1-.128*sin(a)),z+(.149 if i in (0,1) and j%2 else .023)))
    bead(0,0,5.041,.136,.285,stone,8)
    return optic([(3.32,.319),(3.526,.316),(3.97,.32),(4.057,.313)],'Lffd886',4,pi/4)

def snow():
    # Carved spruce with an eight-pointed red star, copper flue under a woolly snow hat
    lathe([(-.52,.244),(.364,.231),(.966,.206),(2.062,.17),(2.332,.238),(2.73,.165),
           (2.841,.196),(3.011,.175),(3.187,.326),(3.313,.338)],
          [bark,cedar,'#963b28',cedar,'#9c4831',cream,scarlet,'#814c37',bronze],8,False)
    for a in radial(4,pi/8):
        petal(a,[(.183,1.205,.002),(.221,1.62,.097),(.199,1.981,.002)],'#e3cf9d',cream,.025)
    ribs(4,'#56352c',.329,.341,.79,.029)
    lathe([(4.057,.327),(4.124,.404),(4.241,.465),(4.686,.205),(4.943,.147)],
          [gold,'#5e443c',scarlet,'#a9442d'],12,False)
    lathe([(4.213,.46),(4.247,.511),(4.397,.45),(4.74,.247),(4.817,.149)],
          ['#d1dce4',ice,ice,ice],16,True,
          shape=lambda a,j,r,z,i:polar(a,r,z+.125*(sin(5*a)+.35*cos(3*a))*(1-i/5)))
    lathe([(4.792,.127),(5.106,.128),(5.149,.148),(5.241,.14)], [coal,bronze,coal],9)
    for a in (.53,1.99,3.41,4.754,5.124):
        tube([polar(a,.459,4.334),polar(a,.483,3.976+.186*cos(5*a))],[.028,.003],'#e1f4f9',5)
    return optic([(3.247,.26),(3.419,.31),(3.913,.317),(4.104,.277)],'Lffb963',8)

def antarctic():
    # Survey stake, tilt clamps, asymmetric safety cage and anemometer mount
    orange='Me66324'
    lathe([(-.726,.144),(.489,.139),(1.131,.123),(1.724,.115),(2.354,.109),(2.875,.103),
           (2.982,.248),(3.117,.252),(3.311,.288)], [navy,orange,cream,orange,cream,navy,steel,orange],10)
    for a in radial(3,pi/2):
        tube([polar(a,.333,-.33),polar(a,.282,.387),polar(a,.144,1.127)], [.052,.039,.028],steel)
    for z in (1.105,1.772,2.194,2.997):
        lathe([(z,.152),(z+.122,.157)],navy,8,False)
    lathe([(3.998,.239),(4.062,.28),(4.289,.265),(4.398,.133),(4.96,.036)],
          [navy,orange,steel,coal],10)
    for a in radial(4):
        tube([polar(a,.185,3.09),polar(a,.347,3.176),polar(a,.351,4.158),polar(a,.143,4.372)],
             .022,steel,5)
    for z in (3.47,3.883):hoop(z,.352,.019,steel)
    bead(0,0,4.873,.084,.176,orange)
    return optic([(3.276,.229),(3.54,.236),(3.854,.219),(4.064,.178)],'Lffb74d')

def cave():
    # Geode with wire-wrapped quartz, split basalt foot
    basalt='#514656'
    pedestal(basalt,'#715768',.334,7)
    for i,a in enumerate(radial(5)):
        t=2.457+.589*sin(i*2.214)
        colors=['#685987','#9d77ad','#53959a','#5a6b8d','#867bb0']
        def column(b,j,r,z,k):
            x,y,_=polar(a,.128+z*.033,z)
            return (x+r*cos(b),y+r*sin(b),z+(.15*cos(b) if k==2 else 0))
        lathe([(.197,.121),(1.069,.126),(t-.283,.087),(t,.004)],
              [basalt,colors[i],('#fabccc','#c9acda')],5,False,shape=column)
    lathe([(.092,.131),(2.873,.152),(3.217,.333),(3.376,.303)], [basalt,bronze,brass],6,False)
    ribs(3,'M623c4d',.304,.235,pi/3,.026,.437)
    for a in radial(3):
        petal(a,[(.209,3.162,.116),(.425,3.66,.102),(.314,4.617,.004)],'#9386c2','#65a8b3',.02)
    lathe([(4.209,.137),(4.333,.215),(4.484,.109),(4.744,.021)],[bronze,'#854f5f',gold],6,False)
    return optic([(3.229,.188),(3.524,.305),(3.962,.283),(4.274,.146)],'L91f4e4',6)

def academy():
    # Observatory brass meridians and a pierced compass rose
    amethyst='M595076'
    lathe([(-.531,.322),(.24,.31),(.35,.244),(.425,.28),(.774,.183),(1.374,.146),(1.593,.129),
           (2.631,.088),(2.832,.171),(3.064,.12),(3.291,.232),(3.369,.191)],
          [slate,amethyst,gold,slate,amethyst,brass,navy,gold,amethyst,bronze,gold],10)
    for a in radial(5):
        tube([polar(a,.182,.65),polar(a+.42,.177,1.34),polar(a+.69,.097,2.234)],
             [.025,.027,.021],gold,4)
    hoop(3.724,.426,.029,brass,20,pi/2,.64)
    hoop(3.724,.449,.033,amethyst,18,.363,-.676)
    hoop(3.724,.412,.018,gold,16,-1.11,1.391)
    for a in radial(4):
        bead(.45*(cos(a)*cos(-.676)-sin(a)*cos(.363)*sin(-.676)),
             .45*(cos(a)*sin(-.676)+sin(a)*cos(.363)*cos(-.676)),3.724+.391*sin(a),.058,.153,gold,5)
    lathe([(4.652,.071),(4.746,.134),(4.816,.102)], [amethyst,gold],10)
    for a in radial(4,pi/4):
        tube([(0,0,5.09),(.15*cos(a),0,5.09+.421*sin(a))],[.048,.004],brass,4)
    bead(0,0,5.069,.091,.178,'M72b4c1',6)
    return optic([(3.314,.144),(3.535,.22),(3.844,.215),(4.14,.146),(4.244,.04)],'Lffcb76',10)

def undergrove():
    # Mycelium root braid and chanterelle cap with gills and spores
    lathe([(-.586,.256),(.24,.323),(.679,.229),(1.119,.167),(2.413,.146),(2.969,.242),(3.271,.332)],
          ['#70677d','#8e7387','#9684a7','#789a9c','#8ab7ae','#bcd3ae'],11,True,
          shape=lambda a,j,r,z,i:(r*cos(a)+.081*sin(z*1.85),r*sin(a),z))
    for i,a in enumerate(radial(4)):
        tube([polar(a+.347*k,r,z) for k,(r,z) in enumerate(((.294,.15),(.236,.63),(.201,1.028),(.171,2.1)))],
             [.067,.05,.034,.007],'#bad58b',5)
    for i,a in enumerate(radial(3)):
        x,y,_=polar(a,.231,0);z=.875+(i%3)*.42
        lathe([(z,.055),(z+.313,.032),(z+.361,.18),(z+.46,.149),(z+.61,.03)],
              ['#d0b892','#d9d3af','#9486be','#8d5e8c'],8,center=(x,y))
    lathe([(3.169,.252),(3.229,.349),(3.376,.307)], ['#829aa5','#a3b78d'],12)
    lathe([(3.966,.241),(4.066,.587),(4.275,.579),(4.598,.468),(4.695,.291),(4.814,.056)],
          [('#e8b694','#bb9b8c'),'#c989a6','#9d66a2','#845d99','#8e6495'],18,True,
          shape=lambda a,j,r,z,i:polar(a,r,z+.108*cos(3*a)+.064*sin(a*5)))
    for j,a in enumerate(radial(6,.261)):
        bead(*polar(a,.462,4.543+.108*cos(a*3)+.064*sin(a*5)),.059+(j%2)*.012,.107,cream,6)
    return optic([(3.313,.311),(3.474,.275),(3.679,.249),(4.074,.276)],'L7be2d2',12)

def build():
    global place,group,serial
    items=(forest,jungle,meadow,savanna,desert,lake,beach,sea,mountain,snow,antarctic,cave,academy,undergrove)
    dest=ROOT/'renderer/art/meshes/trailLights.js'
    body=['// Rebuild with scripts/blender/trail_lights.py in Blender 4.5. Each model travels only to its own island.']
    from tempfile import TemporaryDirectory
    master=[]
    with TemporaryDirectory() as tmp:
        for i,fn in enumerate(items):
            place=fn.__name__
            group=bpy.data.collections.new('Trail · '+place)
            scene.collection.children.link(group)
            serial=0
            lit=fn()
            for prefix,parts,limit in [('trail_', [ob for ob in group.objects if ob!=lit],1750), ('lens_',[lit],120)]:
                payload=export_asset(prefix+place,parts,Path(tmp)/'export.js',scene=place,budget=limit)
                body.append('window.PP.ATELIER.register('+json.dumps(payload,separators=(',',':'))+');')
            master.append(group)
    dest.write_text('\n'.join(body)+'\n',encoding='utf8',newline='\n')
    if '--' in sys.argv:
        for i,col in enumerate(master):
            for ob in col.objects:
                ob.location.x+=(i%7-3)*1.23
                ob.location.y+=(i//7)*1.51
        out=Path(sys.argv[sys.argv.index('--')+1]).resolve()
        out.parent.mkdir(parents=True,exist_ok=True)
        bpy.context.preferences.filepaths.save_version=0
        bpy.ops.wm.save_as_mainfile(filepath=str(out),compress=True)
    print('Baked',len(items),'lamps.',dest.stat().st_size,'bytes.')

if __name__=='__main__':build()
