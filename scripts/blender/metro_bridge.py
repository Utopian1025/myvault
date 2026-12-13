"""潮光号驾驶台。局部原点是原有舵台的实木台面，局部 y 指向船尾。"""
from math import sin, cos, pi, sqrt
from pathlib import Path
import sys
from mathutils import Matrix

sys.path.insert(0, str(Path(__file__).resolve().parent))
from metro_waterfront import new, pigment, emit, block, line, mesh, spindle, TAU


def bridge():
    new()
    brass = pigment('拉丝铜', 'd4a353', 'metal')
    gold = pigment('镶金', 'f8d992', 'metal')
    chrome = pigment('雾银', 'c0c5b6', 'metal')
    wood = pigment('胡桃舵柄', 'ae5830', 'plank')
    merbau = pigment('舵台贴木', '6c3e2e', 'plank')
    jade = pigment('碧海漆', '387e77', 'metal')
    blu = pigment('深青漆', '20525c', 'metal')
    leather = pigment('油皮', '314550')
    trim = pigment('止滑胶条', '1d303b')
    paper = pigment('象牙刻度盘', 'fff0c3')
    needle = pigment('朱色指针', 'd84226')
    white = pigment('背光', 'ffedb5', 'glow')
    amber = pigment('琥珀', 'ffa247', 'glow')
    green = pigment('电源', '64f0b4', 'glow')
    red = pigment('应急灯', 'ff6431', 'glow')
    sky = pigment('屏幕照明', '66ddd6', 'glow')
    lcd = pigment('深海屏', '153c51')
    grid = pigment('雷达格', '357587', 'metal')
    sea = pigment('干舷', '4b9b9b')

    # 面板倾角也用于引擎内实时更新的航线光标。两块深色垫板与上沿弧罩盖住楔体侧面。
    def face(y, z, sine):
        c = sqrt(1 - sine*sine)
        return Matrix(((1,0,0,0),(0,sine,c,y),(0,-c,sine,z),(0,0,0,1)))
    board = face(.112, .259, .602)
    wheel = face(.636, .282, .403)

    def on(mat, obj):
        obj.matrix_world = mat
        return obj

    def tab(x,y,w,h,d,ink,depth=.01,bevel=None,name='标签',basis=board):
        return on(basis, block(name, (x,y,d), (w,h,depth), ink, bevel))

    def route(points,r,ink,name='表针',basis=board,closed=False,sides=0):
        return on(basis,line(name,points,r,ink,closed=closed,sides=sides))

    def disc(x,y,r,base,h,ink,n=24,name='台阶表圈',basis=board):
        return on(basis,spindle(name,(x,y,base),[(0,r),(h,r)],ink,n))

    def stud(x,y,r,d,ink,span=TAU,begin=0,n=28,width=.006,basis=board,name='表环',sides=0):
        points=[]
        closed=abs(span-TAU)<.00001
        for i in range(n if closed else n+1):
            a=begin+i/n*span
            points.append((x+r*cos(a),y+r*sin(a),d))
        return route(points,width,ink,name,basis,closed,sides)

    shell=[(-.422,.008),(.329,.008),(.308,.066),(.006,.467),(-.045,.507),(-.236,.501),(-.416,.426)]
    n=len(shell)
    verts=[(s*1.379,y,z) for s in (-1,1) for y,z in shell]
    faces=[tuple(reversed(range(n))),tuple(range(n,n*2))]
    faces.extend([(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)])
    body=mesh('舵台楔体',verts,faces,blu,bevel=.018,segments=2)
    block('止水垫', (0,-.049,.009),(2.827,.765,.024),trim,.011)
    block('前缘包木',(0,.373,.044),(2.906,.122,.089),wood,.028,3)
    block('铜镶边',(0,.431,.044),(2.764,.008,.018),brass,.003)
    block('遮光檐',(0,-.054,.494),(2.819,.277,.055),leather,.025,2)
    block('遮光檐饰条',(0,.080,.490),(2.705,.012,.027),brass,.006,2)
    tab(0,0,2.734,.516,.047,trim,.097,.043,'仪表框')
    tab(0,0,2.676,.471,.097,blu,.029,.011,'蒙皮')
    for s in (-1,1):
        tab(s*1.319,0,.049,.453,.121,wood,.044,.016,'胡桃木收口')
        tab(s*1.278,0,.016,.446,.114,brass,.012,.003,'镶条')
        tab(s*.386,0,.021,.438,.12,jade,.041,.006,'铜边')
        for x in [.414,1.245]:
            for y in [-.199,.199]:
                disc(s*x,y,.012,.112,.009,chrome,8,'圆头螺钉')
                tab(s*x,y,.015,.002,.122,trim,.002)
    # 罗经。长短刻线、双向指针与八角风玫。
    def compass(x,y,r):
        on(board,spindle('罗经壳',(x,y,.114),[(0,r+.012),(.028,r+.012),(.058,r),(.059,r-.023)],brass,36))
        disc(x,y,r-.016,.172,.012,paper,36,'罗经卡')
        stud(x,y,r-.014,.183,gold,width=.006,n=36)
        for j in range(24):
            a=j*pi/12;inner=r-(.068 if j%6==0 else .055 if j%3==0 else .041)
            route([(x+cos(a)*d,y+sin(a)*d,.19) for d in [inner,r-.027]],.0043,needle if j==18 else blu)
        for j in range(8):
            a=j*pi/4
            dist=r-(.076 if j%2==0 else .093)
            pos=lambda t,rad:(x+cos(t)*rad,y+sin(t)*rad,.191)
            for k in [1,-1]:
                pts=[pos(0,0),pos(a-.705*k,r*.116),pos(a,dist)]
                on(board,mesh('罗盘玫瑰',pts,[(0,1,2) if k==1 else (0,2,1)],blu if k==1 else jade))
        bias=.271
        for k in [1,-1]:
            X=lambda a,b:(x+cos(bias)*a-sin(bias)*b,y+sin(bias)*a+cos(bias)*b,.203)
            pts=[X(-.025*k,0),X(.025*k,0),X(0,.133*k)]
            on(board,mesh('磁针',pts,[(0,1,2)],needle if k<0 else leather))
        disc(x,y,.024,.192,.021,brass,12,'针帽')
        disc(x,y,.011,.211,.008,white,8,'针珠')
    compass(-1.014,0,.187)

    # 左侧电表和三盏状态灯。
    x,y=-.599,-.069
    tab(x,y,.294,.229,.135,leather,.049,.021,'电表壳')
    tab(x,y,.254,.179,.157,paper,.012,.006,'表盘')
    for j in range(11):
        a=-pi*.793+j*.0586*pi
        route([(x+d*cos(a),y+.096+d*sin(a),.17) for d in [.142 if j%2 else .124,.158]],
              .006,needle if j>8 else blu)
    stud(x,y+.096,.157,.165,blu,pi*.574,-pi*.79,19,.003)
    for i,k in enumerate([green,amber,red]):
        disc(x+(i-1)*.102,.129,.044,.118,.037,trim,14)
        disc(x+(i-1)*.102,.129,.034,.155,.013,brass,12)
        disc(x+(i-1)*.102,.129,.026,.168,.009,k,10)

    # 航线图有单独的海图标记、岸堤和格线。光标与小艇按同一位置更新。
    X,Y=.907,-.013
    tab(X,Y,.654,.397,.141,leather,.064,.023,'海图机')
    tab(X,Y,.6,.363,.173,brass,.021,.01,'压屏框')
    tab(X,Y,.569,.331,.185,lcd,.012,.005,'电子海图')
    for j in range(-4,5):
        tab(X+j*.06,Y,.003,.32,.192,grid,.002)
    for j in range(-2,3):
        tab(X,Y+j*.06,.559,.003,.192,grid,.002)
    route([(X+u,Y+v,.197) for u,v in [(-.26,-.103),(-.19,-.105),(-.171,-.12),(-.136,-.082),(-.151,.037),(-.203,.087),(-.186,.14)]],.013,sea,'防波堤')
    tab(X-.144,Y+.101,.128,.017,.202,sky,.007,name='栈桥')
    tab(X-.109,Y-.027,.027,.135,.203,paper,.008,name='潮光号')
    tab(X-.109,Y-.031,.014,.071,.209,blu,.006,name='顶篷')
    route([(X-.036,Y-.098,.202),(X-.036,Y+.091,.202)],.0045,green,'内航道')
    route([(X+.036,Y-.098,.202),(X+.036,Y+.091,.202)],.0045,green,'外航道')
    for k in [-1,1]:
        stud(X,Y+(-.098 if k<0 else .091),.036,.202,green,pi,pi if k<0 else 0,9,.0045,name='回转区')
    for k in range(5):
        x1=X+.136+.024*k
        tab(x1,Y-.108,.014,.009+.011*k,.204,sky,.005,name='信号')
    stud(X+.179,Y+.039,.072,.204,sea,n=22,width=.004)
    route([(X+.15,Y+.067,.208),(X+.174,Y-.012,.208),(X+.199,Y+.067,.208)],.0055,amber,'北针')
    tab(X+.179,Y+.066,.046,.009,.206,amber,.005)
    for j in range(3):
        tab(.486,.123*(j-1),.082,.089,.13,trim,.04,.016,'方键')
        tab(.486,.123*(j-1),.061,.069,.154,[green,jade,amber][j],.019,.007,'键帽')

    # 防滑木舵环，三对夹箍压在镂空铜合金轮辐上。轴心贴合锥座和舵机。
    tab(0,0,.711,.404,.133,jade,.074,.028,'舵机罩')
    tab(0,0,.443,.359,.176,leather,.038,.016,'舵柱固定板')
    on(wheel,spindle('舵轴',(0,0,-.382),[(0,.159),(.135,.114),(.268,.088),(.354,.108),(.379,.102)],blu,24))
    on(wheel,spindle('舵芯',(0,0,-.042),[(0,.122),(.062,.122),(.086,.104),(.092,.087)],brass,28))
    disc(0,0,.083,.047,.012,jade,20,'舵芯珐琅',wheel)
    for k in [-1,1]:
        route([(-.052,k*.016,.067),(-.026,k*.016-.01,.067),(0,k*.016,.067),(.026,k*.016+.01,.067),(.052,k*.016,.067)],.007,gold,'海浪印',wheel)
    for j in range(6):
        a=j*pi/3+.042
        def spoke(r,x=0,h=0):
            return (r*cos(a)-x*sin(a),r*sin(a)+x*cos(a),h)
        for side in [-1,1]:
            route([spoke(.097,side*.036),spoke(.156,side*.028,.005),spoke(.281,side*.011,.016),
                   spoke(.328,0,.024)],.012,chrome if j%2 else brass,'轮辐',wheel)
        u,v,_=spoke(.095)
        disc(u,v,.009,.034,.006,trim,7,'铜铆钉',wheel)
    stud(0,0,.337,.025,wood,n=60,width=.032,basis=wheel,sides=2,name='胡桃舵环')
    for j in range(6):
        stud(0,0,.337,.025,brass,.156,j*pi/3-.036,4,.036,wheel,'铜箍',1)
        for k in [-1,1]:
            a=j*pi/3+.042+k*.107
            stud(0,0,.337,.025,leather,.03,a,1,.034,wheel,'细皮条',1)
    # 下柜两侧百叶，中间是嵌着波纹铜牌的防水检修门。
    for s in (-1,1):
        block('护角',(s*1.433,.405,-.818),(.056,.052,1.281),merbau,.012)
        block('柜门',(s*.655,.414,-.769),(1.223,.045,1.046),jade,.02)
        block('柜门芯',(s*.655,.437,-.769),(1.139,.013,.958),blu,.005)
        for j in range(5):
            block('散热缝',(s*.735,.448,-.901+j*.092),(.712,.009,.045),trim,.004)
            block('百叶铜片',(s*.735,.459,-.883+j*.092),(.745,.028,.019),brass,.008)
        block('门扣',(s*.164,.463,-.425),(.079,.061,.164),brass,.018)
    block('底部防撞条',(0,.409,-1.439),(2.862,.058,.12),trim,.017)
    emit('metroBridge',12500)

if __name__=='__main__':
    bridge()
