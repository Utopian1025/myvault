"""Sixteen field lanterns, with three local finials on the marsh.  Blender 4.5 LTS, headless.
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
        # A pressed copper spray rises from the actual fork. The secondary
        # leaf turns away after the join instead of floating beside the stem.
        for j,base in enumerate([2.517,2.797]):
            r=.225+.016*j
            petal(a,[(r,base,.006),(r+.042,base+.054,.048),
                     (r+.084,base+.109,.095),(r+.135,base+.215,.088),
                     (r+.179,base+.282,.059),(r+.195,base+.306,.009)],
                  'M496356','M5e7256',.037,.095 if j else -.047)
    lathe([(3.12,.16),(3.25,.364),(3.36,.34)], [bronze,gold],8,False)
    ribs(6,'M513c31',.284,.32)
    # Six leaves of planished copper. The rolled lip, beaten gutter and the
    # raised folds all meet the same crests. The high lobe shades the oak pin.
    # Small differences in the flares draw rain toward the low seams.
    crown=[(4.019,.338),(4.107,.409),(4.174,.515),(4.246,.555),(4.305,.551),
           (4.334,.504),(4.385,.396),(4.493,.272),(4.644,.176),(4.792,.103)]
    def folded(t,j,r,z,i):
        petal=.5+.5*cos(6*t)
        rain=.564*sin(2*t-.481)+.327*cos(4*t)+.134*sin(3*t+.28)
        u=min(1,i/3,(10-i)/4)
        pat=u*(.087*petal+.031*rain)
        lip=u*(.021*petal-.018*(1-petal)+.011*rain)
        return polar(t,r+lip,z+pat)
    tones=['M583d31','M7f523a','Ma57750','M926044','M4a685d',
           'M4a685d','M4a685d','M4a685d','M4a685d']
    lathe(crown,tones,24,True,shape=folded,name='fluted_bonnet')
    for j,t in enumerate(radial(6)):
        def edge(i):
            z,r=crown[i]
            return folded(t,j*4,r,z,i)
        path=[edge(i) for i in (4,5,6,7,8,9)]
        tube(path,[.008,.013,.011,.011,.009,.007],'M936646',4)
        x,y,z=edge(5)
        stud(x,y,z+.01,.025,.024,'Mb88753',5)
    lathe([(4.721,.116),(4.788,.129),(4.833,.127),(4.873,.092),
           (4.961,.077),(5.034,.047),(5.068,.014)],
          ['M4d4334','Mb18751','M815638','Mbd8f58','Mbb8455','M996742'],10,
          shape=lambda a,j,r,z,i:polar(a,r*(.932+.063*(j%2)),z+.014*sin(3*a)),name='acorn')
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
    # The old pot foot and neck are terracotta. Only the rim is glazed.
    lathe([(-.779,.328),(.045,.326),(.107,.356),(.202,.354),(.265,.298),(.306,.302),
           (.368,.302),(.434,.272),(.482,.204),(.829,.219),(.893,.231),(.981,.221),(1.108,.179),
           (1.32,.119),(1.61,.118),(2.48,.109),(2.73,.185),(2.91,.173),(3.02,.244),(3.21,.359),(3.39,.31)],
          ['#975d45','#b77a54','#a56847','#c78c62','#714437',tile,brass,'#93533f',tile,'#b48059',
           ('#decda7',tile),tile,tile,brass,'#a96b3d',tile,'#d2ac6d',tile,bronze,gold],12,False)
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
    # A weathered collar, a shallow ridge and a seat for the local emblem.
    hoop(4.139,.423,.013,'M976d49',12)
    lathe([(4.378,.141),(4.443,.109),(4.48,.062),(4.589,.04)],['M6d7058','Mb5915a','M966443'],8)
    lathe([(3.24,.389),(3.29,.389),(3.317,.351)],['M8d7350','Mcdc093'],9)
    for a in radial(3,pi/6):
        tube([polar(a,.323,3.64),polar(a+.215,.318,3.37),polar(a+.409,.33,3.284)],
             [.015,.01,.019],'Mba9662',4)
        tube([polar(a,.322,3.84),polar(a-.234,.318,4.013),polar(a-.39,.346,4.08)],
             [.015,.01,.019],'Mba9662',4)
    return optic([(3.306,.277),(3.477,.295),(3.873,.298),(4.071,.281)],'Lfff1bd',10)

def willow():
    # Curled willow leaves, flowers and a single raindrop above the shore.
    twig='M946038'
    tube([(-.223,.008,4.567),(0,0,4.52),(.097,.003,4.79),(.218,0,5.117)],
         [.016,.043,.026,.011],twig,6)
    for a,rows,r in [
        (.29,[(.045,4.638,.014),(.168,4.802,.068),(.372,4.734,.052),(.476,4.497,.003)],.125),
        (2.94,[(-.051,4.682,.018),(.095,4.951,.072),(.221,4.948,.064),(.361,4.804,.002)],-.134),
        (-1.22,[(.012,4.589,.019),(.167,4.682,.064),(.247,4.54,.054),(.282,4.311,.001)],-.12)
    ]:
        petal(a,rows,'M577b66','M89a786',.046,r)
    bead(.191,0,5.062,.062,.143,'Mc89555')
    bead(-.196,0,4.547,.056,.094,'M83aca7')
    tube([(-.189,.005,4.574),(-.209,0,4.464),(-.201,0,4.372)],.01,'M9c673c',4)

def reed():
    # The two bronze seed heads lean apart above the reed-bed walkway.
    for a,r in ((-.11,.18),(2.96,.238)):
        tube([(0,0,4.532),polar(a,r*.601,4.823),polar(a,r,5.17)],
             [.026,.019,.008],'M626354',5)
        u=polar(a,r*.766,4.895)
        tube([polar(a,.637*r,4.848),u,polar(a,.912*r,5.105),polar(a,.929*r,5.15)],
             [.02,.065,.047,.023],'Ma2683f',7)
    for i,a in enumerate((.54,1.63,3.29,4.82,5.79)):
        petal(a,[(.009,4.529,.015),(.124,4.595,.051),(.24,4.734,.053),
          (.254+.077*sin(a),4.965-.124*cos(a),.001)],'M577b65','M809a7d',.049,.085*sin(i))

def fisher():
    # Champlevé enamel on a copper weather vane. A continuous breast and nape
    # keep the silhouette legible in profile. The eyes are flush garnets.
    tube([(-.213,0,4.506),(.167,0,4.506)],.019,'M96683d',6)
    for side in (-1,1):
        tube([(-.011,side*.054,4.68),(-.047,side*.041,4.529),(-.007,side*.009,4.522)],
             [.017,.012,.012],'M8c5534',4)
    plumage='M304954';patina='#306572';azure='#398898'
    russet='#b56b39';cream='#e5d3aa';rim='M795336'
    sections=[(-.322,4.669,.036,.017),(-.227,4.705,.061,.057),
              (-.139,4.747,.095,.146),(-.036,4.786,.119,.218),
              (.023,4.841,.12,.274),(.073,4.878,.118,.289),
              (.125,4.914,.109,.271),(.175,4.965,.091,.204),
              (.218,4.993,.062,.125),(.245,4.991,.026,.071)]
    rings=[[real((x,r*cos(t),z+h*sin(t))) for t in radial(12)] for x,z,r,h in sections]
    cols=[]
    for i in range(len(rings)-1):
        # Two upper bands pick up blue sky. Burnt sienna and ivory follow the belly.
        half=[patina if i in (3,4) else plumage,
              patina if i<7 else plumage,azure if i<6 else patina]
        belly=[rim,russet,russet,russet,russet,rim]
        if i<2:belly=[plumage]*6
        if i>=6:belly=[plumage,cream,cream,cream,cream,plumage]
        cols.append(half+half[::-1]+belly)
    body=join_rows(rings,cols,'champleve',True)
    # Set enamel against the actual triangular surface. A smooth ellipse sits above
    # the flats of a faceted model, and the rim can float away in three-quarter views.
    body.data.calc_loop_triangles()
    faces=[[body.data.vertices[i].co.copy() for i in face.vertices]
           for face in body.data.loop_triangles]
    for side in (-1,1):
        def mount(x,z,depth):
            ys=[]
            for a,b,c in faces:
                u=b-a; v=c-a
                dx=x*xy-a.x; dz=z*.25-a.z
                den=u.x*v.z-v.x*u.z
                if abs(den)<1e-9: continue
                s=(dx*v.z-dz*v.x)/den; t=(dz*u.x-dx*u.z)/den
                if min(s,t,1-s-t)<-.00001: continue
                ys.append((a.y+u.y*s+v.y*t)*side/xy)
            assert ys and max(ys)>.012,(x,z,ys)
            return real((x,side*(max(ys)+depth),z))
        def relief(outline,focus,tonal,rim,bevel=.009):
            band=[mount(x,z,-.014) for x,z in outline]
            top=[mount(x,z,bevel) for x,z in outline]
            middle=mount(*focus)
            faces0=[]; colors=[]
            n=len(top)
            for i in range(n):
                j=(i+1)%n
                face=(i,j,n)
                if side*(top[j]-top[i]).cross(middle-top[i]).y<0:
                    face=face[::-1]
                    wall=(j,i,n+1+i,n+1+j)
                else: wall=(i,j,n+1+j,n+1+i)
                faces0.extend([face,wall[::-1]])
                colors.extend([tonal[i%len(tonal)],rim])
            mesh('silverwire',top+[middle]+band,faces0,colors)
            return top,middle
        # Leaf-shaped lozenges are laid *within* individual facets of the wing.
        wing=[(.066,4.929),(.014,5.001),(-.061,4.954),(-.149,4.835),
              (-.255,4.691),(-.133,4.663),(-.044,4.665),(.026,4.707),(.064,4.809)]
        top,hub=relief(wing,(.004,4.861,.032),
            ['#468f93','#407987','#317281','#29546b','#28465c','#274455','#235465','#2f6a7e','#368597'],
            'Maa8755',.012)
        def inset(q,ink):
            corners=tuple(range(len(q)))
            if side*(q[1]-q[0]).cross(q[2]-q[0]).y<0:corners=corners[::-1]
            mesh('inlay',q,[corners],ink)
        for i,a in enumerate(top):
            b=top[(i+1)%len(top)]
            def point(u,v):
                return hub*(1-u-v)+a*u+b*v+Vector((0,.000417*side,0))
            # A swept flight feather catches the light along just one side.
            if i in (2,3,4):
                inset([point(.083,.067),point(.37,.21),point(.36,.452),
                       point(.077,.823),point(.185,.417)],
                      ['#68a6a2','#436f87','#41758a'][i-2])
            elif i in (7,8,0,1):
                inset([point(.212,.245),point(.312,.294),point(.304,.468),point(.182,.369)],'#bad4c8')
            elif i==5:
                inset([point(.072,.253),point(.476,.354),point(.232,.371)],'M94724e')
        relief([(.108,4.979),(.05,5.014),(.018,5.042),(.042,4.981),(.09,4.921)],
               (.072,4.978,.019),[cream,'#ffebbe'],'M92633b',.007)
        # Dark convex eye in one continuous gold bezel with a pearl glint.
        eye=[(.162+.027*cos(t),5.028+.064*sin(t)) for t in radial(9)]
        bezel=[mount(x,z,-.011) for x,z in eye]
        frame=[mount(x,z,.009) for x,z in eye]
        iris=[mount(.162+.021*cos(t),5.028+.049*sin(t),.014) for t in radial(9)]
        centre=mount(.162,5.028,.021)
        for i in range(9):
            j=(i+1)%9
            inset([bezel[i],bezel[j],frame[j],frame[i]],'M865a38')
            inset([frame[i],frame[j],iris[j],iris[i]],'Mc49961')
            inset([iris[i],iris[j],centre],'#162939')
        pad=Vector((0,side*.00044,0))
        for j in (0,2):
            # A pearl split across the real edge of the iris, never an unattached chip.
            inset([centre.lerp(iris[1],.121)+pad,centre.lerp(iris[1],.826)+pad,
                   centre.lerp(iris[j],.479)+pad],'#f8e9bd')
    rings=[[real((x,r*cos(t),z+h*sin(t))) for t in radial(6)] for x,z,r,h in [
        (.209,4.999,.046,.083),(.285,4.993,.036,.071),(.487,4.943,.002,.006)]]
    join_rows(rings,[['M473c37']*3+['M995533']*3]*2,'bill',False)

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
    lathe([(-.913,.341),(.28,.33),(.4,.27),(.549,.288),(.72,.218),(1.034,.169),(1.696,.184),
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
    lathe([(-.951,.249),(.364,.231),(.966,.206),(2.062,.17),(2.332,.238),(2.73,.165),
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

# The island smith keeps a family of lens seats but not a single roof.
# Ribs follow the outside radius of the lit glass. The crimp at each end
# enters a solid shoulder instead of stopping outside the pane.
forge='M483e3a'
iron='M454748'
rust='M875338'
worn='Mab7848'
wax='Mbd945d'
chalk='S8b8376'
timber='W74503b'
vine='M4a655a'
blue='M425868'
sun='Lffe7af'

def stud(x,y,z,r,h,color,n=6):
    # A nail head or a grain: two rings, one vertex at each pole. No hidden flat rings.
    verts=[real((x,y,z-h))]
    for w,level in ((.83,-.51),(.91,.39)):
        verts.extend(real((x+w*r*cos(t),y+w*r*sin(t),z+level*h)) for t in radial(n))
    verts.append(real((x,y,z+h)))
    faces=[]
    for i in range(n):
        a=i+1; b=1+(i+1)%n
        faces.extend([(0,b,a),(a,b,b+n,a+n),(a+n,b+n,2*n+1)])
    return mesh('rivet',verts,faces,color,True)

def country_foot(wood, strap, n, shaft=.142):
    lathe([(-.79,.269),(.136,.272),(.258,.235),(.276,.19),(.435,.181),(.481,shaft),
           (2.669,shaft*.777),(2.733,.143),(2.801,.143),(3.041,.185),(3.157,.248)],
          ['S756b62',chalk,'Saaa593',forge,strap,wood,strap,forge,wood,strap],n,False)
    lathe([(.599,shaft*.97),(.637,shaft*1.126),(.71,shaft*1.126),(.743,shaft*.96)],
          [forge,strap,worn],n,False)
    for a in radial(n//2):
        r=shaft*1.118
        stud(r*cos(a),r*sin(a),.673,.019,.038,'Mb88a5e',4)

def ring_seat(frame,strap,low,high,n,start=0):
    lathe([(3.05,.142),(3.162,low*.77),(3.212,low+.057),(3.259,low+.064),
           (3.299,low+.024),(3.347,low+.024),(3.361,low-.021)],
          [frame,frame,strap,forge,frame,strap],n,False,start)
    lathe([(4.018,high-.015),(4.052,high+.039),(4.117,high+.041),(4.192,high+.075)],
          [strap,frame,strap],n,False,start)

def fleuron(a,stem,rise,width,tones):
    # A folded, rounded leaf with a rolled tip and a short taper into the branch.
    r,z=stem
    petal(a,[(r,z,width*.137),(r+.028,z+.18*rise,.687*width),
             (r+.046,z+.54*rise,width),(r+.049,z+.86*rise,.671*width),
             (r+.027,z+rise,.202*width)],tones[0],tones[1],.032,.127)

def farm():
    # Folded russet eaves with nail heads, a warm reeded lens, and a sheaf of beaten brass.
    country_foot('W704834',worn,8)
    ring_seat(forge,worn,.292,.331,12)
    for a in radial(6):
        tube([polar(a,.292,3.281),polar(a,.309,3.691),polar(a,.335,4.139)],
             [.031,.016,.029],forge,5)
        for s in (-1,1):
            tube([polar(a,.307,3.641),polar(a+s*.174,.324,3.973),
                  polar(a+s*.443,.35,4.067)], [.018,.012,.008],worn,4)
    def flare(t,j,r,z,i):
        return polar(t,r*(1+.041*(j%2)),z+(.033 if j%2 else 0))
    lathe([(4.091,.321),(4.144,.448),(4.213,.464),(4.234,.421),
           (4.285,.333),(4.474,.216),(4.58,.136),(4.594,.098)],
          [forge,'Maa6845',worn,'M825141',['M935c44','M845140'],['M814937','M965e40'],rust],12,False,shape=flare)
    for a in radial(6,pi/6):
        r=.442
        stud(r*cos(a),r*sin(a),4.232,.019,.044,wax,4)
    lathe([(4.526,.126),(4.602,.126),(4.626,.077),(4.849,.047)],
          [forge,wax,forge],8)
    for i,a in enumerate(radial(3,.286)):
        z=4.742-.031*i
        tube([polar(a,.016,4.636),polar(a,.039,z),polar(a,.051,z+.273)],.012,worn,4)
        for j in range(3):
            b=a+.59*(1 if j%2 else -1);u=.049+.006*j
            stud(u*cos(b),u*sin(b),z+j*.1,.041,.094,[wax,'Md3ac6e',worn][j],5)
    return optic([(3.293,.263),(3.41,.262),(3.638,.281),(3.942,.305),(4.083,.296)],
                 'Lffe8b8',12)

def garden():
    # Small nodding bellflower. The warm glass is visible between the climbing runners.
    country_foot('W585b46',vine,7,.127)
    ring_seat('M4e5a50',worn,.239,.321,10)
    for i,a in enumerate(radial(5)):
        tube([polar(a,.227,3.277),polar(a,.319,3.617),polar(a+.138,.344,3.91),
              polar(a+.181,.316,4.138)],[.032,.019,.016,.036],vine,5)
        fleuron(a,(.201,3.201),.253,.092,[vine,'M748253'])
    def cap(t,j,r,z,i):
        d=.058*cos(5*t)
        return polar(t+.043*i,r+d*(.53 if i<4 else .16),z-d*(1 if i<3 else .47))
    lathe([(4.08,.322),(4.128,.43),(4.186,.421),(4.246,.38),(4.434,.325),
           (4.606,.236),(4.665,.129),(4.712,.08)],
          ['M354940','M9a8152','M496257','M496a60',['M48655d','M567366'],
           ['M5e7967','M63785d'],worn],20,True,shape=cap)
    lathe([(4.624,.123),(4.712,.098),(4.754,.05),(4.831,.033)],[vine,wax,forge],8)
    stud(0,0,4.847,.068,.131,'Mb9895a')
    for i,a in enumerate(radial(5,.243)):
        fleuron(a,(.051,4.685),.229,.043,[vine,'M6d805b'])
    path=[polar(.533*i,.132+.029*cos(.632*i),1.52+.144*i) for i in range(12)]
    tube(path,[.019]*8+[.016,.013,.011,.009],vine,4)
    for j in (2,4,7):
        fleuron(j*.533,(.132+.029*cos(.632*j),1.52+.144*j),.284,.083,[vine,'M819064'])
    return optic([(3.305,.17),(3.419,.228),(3.637,.286),(3.836,.309),(4.053,.264)],
                 'Lfff0c0',10)

def orchard():
    # Fruit-shaped pear glass, slipped plum tiles and a leaf on the short stalk.
    country_foot('W634337','Ma07454',8,.157)
    ring_seat('M553b39','Mb5845a',.257,.25,10)
    for i,a in enumerate(radial(5)):
        tube([polar(a,.241,3.27),polar(a+.053,.351,3.504),polar(a+.094,.373,3.718),
              polar(a+.083,.332,3.949),polar(a,.231,4.103)],
             [.033,.017,.014,.021,.028],forge,5)
        tube([polar(a+.054,.353,3.504),polar(a+.441,.366,3.648),polar(a+.706,.377,3.701)],
             [.013,.012,.007],rust,4)
        tube([polar(a+.094,.371,3.717),polar(a-.277,.369,3.598),polar(a-.55,.374,3.699)],
             [.013,.011,.007],rust,4)
    lathe([(4.062,.233),(4.121,.34),(4.174,.426),(4.223,.412),(4.277,.274),
           (4.354,.216),(4.379,.291),(4.438,.286),(4.574,.117),(4.617,.076)],
          ['M513c36','M794c43','Mbf8c59',['M69434a','M865251'],
           'M724b4b','M694442',worn,['M89504b','M9b6955'],'M8d6243'],12,True)
    lathe([(4.55,.129),(4.642,.092),(4.686,.039)],[forge,wax],10)
    tube([(0,0,4.628),(.041,-.024,4.742),(.039,.024,4.94)],
         [.027,.022,.016],rust,5)
    for i,a in enumerate([.73,3.618]):
        x=.041+.062*cos(a);y=-.023+.062*sin(a)
        tube([(.041,-.024,4.742),(x,y,4.736),(x+.057*cos(a),y+.057*sin(a),4.818)],
             [.015,.011,.008],vine,4)
        stud(x,y,4.686,.052,.097,'Ma75a45' if i else 'M925249',7)
    petal(1.014,[(.031,4.826,.013),(.09,4.944,.078),(.16,4.933,.084),(.227,4.876,.051),
                 (.268,4.841,.009)],vine,'M738357',.043,.065)
    return optic([(3.285,.183),(3.497,.311),(3.704,.341),(3.908,.312),(4.065,.21)],
                 'Lffe1b9',12)

def pasture():
    # Four folded shutters and a carrying bail attached to both hinge plates.
    country_foot('W866047',blue,6,.169)
    ring_seat(blue,worn,.283,.316,8,pi/8)
    ribs(4,forge,.284,.339,pi/4,w=.028,belly=.338)
    for a in radial(4,pi/4):
        tube([polar(a,.308,4.061),polar(a-.285,.347,3.899),
              polar(a-.764,.301,3.818),polar(a-1.254,.347,3.899),polar(a-pi/2,.308,4.061)],
              [.023,.015,.011,.015,.023],'M987450',4)
    lathe([(4.098,.351),(4.173,.48),(4.223,.482),(4.272,.396),(4.48,.285),
           (4.542,.279),(4.581,.224),(4.607,.234),(4.692,.14),(4.734,.04)],
          ['M393b40','M977150',iron,['M415b65','M516d74'],'M5d7371',forge,
           worn,blue,'M6a7977'],8,False,pi/8)
    tube([(.367*cos(t),0,4.244+.934*sin(t)) for t in [pi*i/12 for i in range(13)]],
         .022,'M534844',5)
    for s in (-1,1):
        lathe([(4.157,.044),(4.196,.058),(4.318,.034)],[rust,wax],6,center=(s*.37,0))
    lathe([(1.934,.168),(1.969,.184),(2.177,.184),(2.219,.148)],
          [rust,'W694338',worn],8)
    for a in radial(3):
        stud(.183*cos(a),.183*sin(a),2.05,.03,.08,wax,5)
    for a in radial(2,pi/2):
        tube([polar(a,.174,2.059),polar(a,.152,1.866),polar(a+.24,.204,1.504)],
             [.036,.021,.013],worn,5)
        lathe([(1.387,.079),(1.429,.082),(1.507,.049),(1.531,.024)],
              ['Mb78c52',worn,bronze],7,center=(.198*cos(a+.24),.198*sin(a+.24)))
    return optic([(3.299,.227),(3.41,.268),(3.702,.292),(3.938,.294),(4.085,.261)],
                 'Lfff1c9',8,pi/8)

def brook():
    # A short, broad rain hood over a warm fluted flame. The ridge ends curl up under the wire handle.
    lathe([(-.751,.276),(.272,.3),(.414,.246),(.51,.163),(2.704,.102),(2.796,.153),
           (2.881,.143),(3.138,.209),(3.206,.332),(3.298,.308),(3.341,.263)],
          ['S696963',chalk,'M645442',timber,worn,'M424640',timber,iron,'M9b7551',forge],8)
    ribs(4,'M4c4941',.286,.319,pi/4,w=.024,belly=.338)
    lathe([(4.016,.294),(4.1,.351),(4.145,.447),(4.184,.457),(4.231,.363),(4.315,.306),
           (4.517,.191),(4.554,.139),(4.627,.101),(4.661,.039)],
          [forge,'M485755',worn,'M59645e',vine,'M54665c','M486258',wax,forge],12)
    tube([(.229*cos(t),.107*cos(t),4.246+.679*sin(t)) for t in [pi*i/8 for i in range(9)]],
         .021,'M534337',4)
    return optic([(3.313,.23),(3.668,.304),(3.94,.291),(4.063,.247)],sun,8)

def build():
    global place,group,serial
    items=(forest,jungle,savanna,desert,lake,beach,sea,mountain,snow,antarctic,academy,farm,garden,orchard,pasture,brook)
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
            if fn is lake:
                for finial in (willow,reed,fisher):
                    suffix=finial.__name__
                    group=bpy.data.collections.new('Lake · '+suffix)
                    scene.collection.children.link(group)
                    finial()
                    payload=export_asset('trail_lake_'+suffix,list(group.objects),Path(tmp)/'finial.js',scene=place,budget=550)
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
