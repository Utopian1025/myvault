"""澄湾港的小型电动补给艇与可拆卸周转箱。在 Blender 4.5 脱机运行。"""
import sys
from math import cos, sin, pi
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from metro_waterfront import new, pigment, emit, mesh, line, block, loft, spindle, TAU


def launch():
    new()
    teal = pigment('港湾绿', '197b77', 'metal')
    mint = pigment('薄荷釉', '51ac9c', 'metal')
    hull = pigment('海松蓝', '233e54', 'metal')
    brass = pigment('黄铜', 'dfa757', 'metal')
    pane = pigment('前窗', '294d61', 'metal')
    glint = pigment('天光', '77bac1', 'glass')
    ivory = pigment('礁白', 'f5e6c7', 'metal')
    red = pigment('浮标橙', 'd35531')
    oak = pigment('柚木', 'a3633d', 'plank')
    seal = pigment('护舷', '26343d')
    lamp = pigment('暖光', 'ffdc8a', 'glow')
    starboard = pigment('绿灯', '64ebb6', 'glow')
    port = pigment('红灯', 'ff754a', 'glow')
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
    line('橡胶防撞条', section(.286, 1.009), .023, seal, True, 0)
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
    # 带圆角的密封短舱
    block('电池舱', (0, -.271, .478), (.827, .802, .352), ivory, .076, 2)
    block('座舱裙边', (0, -.276, .527), (.846, .816, .045), mint, .018)
    block('舱门', (0, .139, .472), (.423, .04, .284), teal, .017)
    block('舱门把', (.144, .171, .505), (.093, .023, .022), brass, .008)
    block('风挡玻璃', (0, -.288, .779), (.727, .651, .304), pane, .073, 2)
    for s in (-1, 1):
        x = s*.369
        for y in (-.423, -.135):
            block('窗内灯', (x, y, .775), (.012, .232, .18), glint, .006)
            line('舷窗反光', [(x*1.022,y+.021,.689), (x*1.022,y-.059,.851)], .009, ivory, sides=0)
        block('侧窗楣', (x, -.283, .876), (.036, .549, .024), brass, .008)
        block('舷窗立柱', (x, -.282, .774), (.027, .029, .276), ivory, .009)
        for y in (-.58, .025):
            block('圆窗框', (s*.338,y,.784), (.054, .054, .277), ivory, .014)
        for y in (-.602, .041):
            block('前后窗框', (s*.125,y,.765), (.023,.044,.289), ivory, .007)
        for y in (.347, -.519):
            x = s*.49
            line('救生圈绳', [(x*.932, y, .408), (x, y, .326)], .012, brass, sides=0)
            for j in range(8):
                ring=[(x,y+.113*cos((j+k/3)*pi/4),.251+.113*sin((j+k/3)*pi/4)) for k in range(4)]
                line('舷侧浮圈',ring,.029,ivory if j%2 else red,sides=0)
        block('舷灯座', (s*.356, -.503, 1.008), (.111, .129, .035), seal, .016)
        spindle('舷灯', (s*.356,-.517,1.016),[(0,.04),(.046,.039),(.056,.026)],starboard if s>0 else port,8)
    block('舱盖下沿', (0,-.274,.924),(.895,.779,.067),ivory,.031,2)
    block('舱顶', (0,-.274,.962),(.899,.784,.069),teal,.032,2)
    block('光伏板', (0,-.276,1.004),(.521,.443,.021),hull,.008)
    for j in range(5):
        block('集电栅线',(-.22+.11*j,-.276,1.016),(.004,.415,.005),glint,0)
    for j in range(4):
        block('集电栅线',(0,-.48+.134*j,1.016),(.512,.004,.005),glint,0)
    spindle('顶灯座',(0,-.584,.984),[(0,.076),(.042,.076),(.065,.053)],brass,10)
    spindle('顶灯',(0,-.584,1.044),[(0,.051),(.071,.051),(.092,.025)],lamp,10)
    line('旗绳',[(0,.05,.992),(0,.076,1.461)],.0086,brass,sides=0)
    # 旗帜两面都可见
    flag=[(0,.059,1.413),(.059,.174,1.438),(.038,.367,1.409),
          (.021,.312,1.367),(.006,.366,1.302),(.054,.171,1.323),(0,.061,1.301)]
    mesh('信号旗',flag,[(0,1,5,6),(1,2,3,5),(5,3,4)],red)
    block('电推外机',(0,.998,.096),(.262,.159,.352),seal,.044,2)
    block('电推铭牌',(0,1.078,.146),(.168,.009,.064),mint,.004)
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
