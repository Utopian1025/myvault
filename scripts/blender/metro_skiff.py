"""维洛拉港的轻帆补给艇与可拆卸周转箱。在 Blender 4.5 脱机运行。"""
import sys
from math import cos, sin, pi
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from metro_waterfront import new, pigment, emit, mesh, line, block, loft, spindle, TAU


def launch():
    new()
    teal = pigment('海松漆', '506d68', 'plank')
    mint = pigment('薄荷釉', '8c9176', 'metal')
    hull = pigment('船腹沥青', '3c3935', 'plank')
    brass = pigment('黄铜', 'ae7e46', 'metal')
    ivory = pigment('麻布帆', 'd7bb8a', 'cloth')
    canvas = pigment('亚麻白', 'e5d3ac', 'cloth')
    red = pigment('茜草旗', '974936', 'cloth')
    oak = pigment('柚木', '925c3b', 'plank')
    seal = pigment('橡木护舷', '573c29', 'plank')
    lamp = pigment('暖光', 'e9bf71', 'glow')
    rope = pigment('麻缆', 'a38661', 'cloth')
    left = [(-.321, .976), (-.419, .929), (-.467, .844), (-.482, .551), (-.483, .115),
            (-.476, -.29), (-.446, -.533), (-.379, -.763), (-.289, -.907),
            (-.19, -1.004), (-.084, -1.071)]
    rail = left + [(0, -1.097)] + [(-x, y) for x, y in left[::-1]]

    def section(z, k=1, length=1):
        return [(x*k, y*length, z+.226*max(0, -.373-y)**2) for x, y in rail]

    loft('浅吃水圆舭', [section(-.219, .30, .826), section(-.203, .53, .905),
                          section(-.145, .758, .966), section(-.058, .91, .986),
                          section(.047, .981, .995), section(.171, 1)], hull)
    loft('青釉舷板', [section(.074, .996), section(.147, 1.017), section(.254, 1.021),
                          section(.286, 1.01)], teal, closed=False)
    loft('水线漆', [section(.012, .971, .998), section(.047, .986, .997)], red, closed=False)
    for h, k, ink in [(.088, 1.008, brass), (.204, 1.026, mint), (.234, 1.026, ivory)]:
        line('舷侧嵌带', section(h, k, 1.008), .009, ink, True, 0)
    line('橡木防撞条', section(.286, 1.009), .023, seal, True, 0)
    loft('甲板止口', [section(.27, 1.001), section(.303, .97, .973)], ivory)
    loft('柚木铺面', [section(.302, .922, .95), section(.312, .911, .943)], oak, False)
    for j in range(-4, 5):
        x = j*.089
        line('板缝', [(x, .91, .313), (x, -.357, .313)], .0027, hull, sides=0)
    for side in (-1, 1):
        for y in (.44, .728):
            x = side*.462
            line('货栏立柱', [(x, y, .292), (x, y, .482)], .013, ivory, sides=0)
        line('货栏扶手', [(side*.415, .862, .303), (side*.442, .829, .472),
                       (side*.458, .779, .493), (side*.464, .298, .493),
                       (side*.432, .205, .461), (side*.421, .173, .303)], .014, brass, sides=0)
        line('抛缆钩', [(side*.263, .878, .299), (side*.263, .872, .362),
                         (side*.349, .873, .362)], .012, ivory, sides=0)
    # 艏部防浪与作业灯
    line('艏栏', [(x*.902, y*.961, z) for x, y, z in section(.497)[6:-6]], .014, ivory, sides=0)
    for j in (6, 9, 13, 16):
        x, y, z = section(.497)[j]
        line('艏栏托', [(x*.902, y*.961, z-.222), (x*.902, y*.961, z)], .011, ivory, sides=0)
    block('绞盘基座', (0, -.835, .416), (.223, .157, .105), hull, .031)
    spindle('绞盘', (0, -.835, .449), [(0,.082), (.028, .082), (.044,.046),
                                    (.1,.047), (.118,.078), (.136,.073)], brass, 10)
    # 不遮挡三层周转箱。两侧木肋、龙骨、桅杆与上桁支撑布帆。
    block('前舱木座',(0,-.368,.376),(.764,.548,.118),seal,.022)
    block('盖板',(0,-.37,.439),(.777,.563,.032),oak,.013)
    for j in range(5):
        line('盖板接缝',[(-.367,-.597+.109*j,.457),(.367,-.597+.109*j,.457)],.004,seal,sides=0)
    spindle('桅座',(0,-.408,.451),[(0,.121),(.045,.102),(.137,.057)],seal,10)
    spindle('桅杆',(0,-.409,.582),[(0,.046),(1.118,.033),(1.739,.023)],oak,9)
    for z in (.601,.938,1.821,2.176):
        spindle('桅箍',(0,-.409,z),[(0,.048),(.032,.043)],brass,8)
    for s in (-1,1):
        line('侧支索',[(0,-.411,2.172),(.422*s,-.251,.29)],.0097,rope,sides=0)
        line('压索',[(0,-.421,1.842),(.406*s,.778,.454)],.0067,rope,sides=0)
        line('系缆',[(s*.34,-.496,.46),(s*.381,-.561,.492),(s*.394,-.584,.319)],.019,rope,sides=0)
    def tack(t):
        return (.071+.201*t,-.831+1.559*t,.941+1.318*t)
    line('斜桁',[tack(0),tack(1)],.021,oak)
    line('斜桁升索',[tack(.257),(0,-.395,2.294),tack(.93)],.0091,rope,sides=0)
    def sail(t,u):
        x,y,z=tack(t)
        return (x-.238*sin(pi*u)*sin(t*pi),y+u*.23*(1-t),z-.026-u*(.023+t*1.247))
    for j in range(10):
        points=[sail(t/10,k/6) for t in [j,j+1] for k in range(7)]
        mesh('弧面风帆',points,[(k,k+1,k+8,k+7) for k in range(6)],
             red if j in (1,8) else ivory if j%3==0 else canvas,True)
    line('帆脚边绳',[sail(j/10,1) for j in range(11)],.0087,rope,sides=0)
    line('后索',[sail(1,1),(.321,.862,.313)],.011,rope,sides=0)
    line('引灯架',[(0,-.407,.951),(0,-.584,.967),(0,-.584,1.001)],.031,seal,sides=0)
    spindle('灯座',(0,-.584,.984),[(0,.076),(.042,.076),(.065,.053)],brass,10)
    spindle('引路灯',(0,-.584,1.044),[(0,.051),(.071,.051),(.092,.025)],lamp,10)
    spindle('灯盖',(0,-.584,1.134),[(0,.072),(.049,.024)],seal,8)
    flag=[(0,-.409,2.304),(.053,-.218,2.323),(.029,.012,2.284),
          (.045,-.05,2.219),(.038,.015,2.153),(.06,-.214,2.16),(0,-.409,2.176)]
    mesh('燕尾旗',flag,[(0,1,5,6),(1,2,3,5),(5,3,4)],red)
    block('尾舵',(0,.99,.116),(.058,.129,.372),oak,.014)
    line('舵杆',[(0,1.007,.24),(0,.992,.542),(.199,.901,.55)],.019,seal)
    emit('metroSkiff',5600,scene='harbor')


def freight():
    new()
    walnut = pigment('箱缝','74412b','plank')
    ochre = pigment('货箱','c38646','plank')
    bamboo = pigment('护边','edba73','plank')
    cord = pigment('防滑带','38655c','cloth')
    paper = pigment('货签','f5e6ba')
    ink = pigment('戳记','ae4530')
    for z,offset,scale in [(.313,.36,1),(.313,.734,.87),(.646,.36,.742)]:
        def crate(tag,x,y,h,w,d,b,mat,r=.003):
            block(tag,(x*scale,offset+y*scale,z+h*scale),(w*scale,d*scale,b*scale),mat,r)
        crate('芯',0,0,.152,.593,.314,.301,walnut,.009)
        for side in (-1,1):
            for j in range(3):
                h=.065+j*.086
                crate('长板',0,side*.158,h,.581,.015,.076,ochre)
                crate('端板',side*.299,0,h,.014,.316,.076,ochre)
            for j in (-1,1):
                crate('护边',side*.28,j*.163,.154,.054,.029,.302,bamboo)
            crate('箱带',side*.142,0,.157,.036,.34,.312,cord)
        crate('箱盖',0,0,.315,.614,.338,.023,bamboo,.005)
        for side in (-1,1):
            crate('箱带封边',side*.142,0,.329,.036,.341,.008,cord)
        crate('箱号',0,.172,.157,.196,.013,.141,paper,.002)
        crate('戳记',0,.18,.161,.068,.004,.064,ink,0)
    emit('metroCrates',4100,scene='harbor')


if __name__=='__main__':
    launch()
    freight()
