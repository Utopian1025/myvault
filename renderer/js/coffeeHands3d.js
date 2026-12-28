// 由第一人称双爪模块在首次接触咖啡工具时加载。所有模型沿用镜头几何、角色握点和绘制批次。
// 器具部件以各自支点建模。局部 x 向右，y 向上，z 远离镜头。动效只读业务状态。
(function () {
  'use strict';
  const PP=window.PP=window.PP||{};
  const {PI,sin,cos,min,max,abs,pow,sqrt}=Math, TAU=PI*2;
  PP.COFFEE_HANDS=function create(g){
    const {Shape,loft,line,oval,tube,ring,sprig,rgb,rotation,frame,orient,pt,child,cross,unit,
      add,sub,mul,mix,clamp,lerp,ramp,steel,cloth,origin,X,Y,Z,ID}=g;
    const farm=new Set(['cplant','cpick','cdry','cturn','ccollect','chull']);
    const home=new Set(['roastBeans','grindBeans','tamp','espresso','steam','art','bloom','pour','dilute','sip']);
    const colors=s=>s.split(' ').map(rgb);
    const [teal,pine,water,ivory,snow,gold,brass,walnut,wood,umber,soil]=
      colors('505e76 313547 91a1a9 e7d6ba f2e4ce b47754 955333 684034 926347 432e2b 523630');
    const [copper,steelBlue,edge,dark,black,beanGreen,berry,dried,leaf,shoot]=
      colors('d4834f 709294 d5e8dd 253f48 241920 a9ab68 cf3028 6c3f26 367448 85b445');
    const roasts=colors('c7783b 924927 49261e');
    const light=(c,k)=>mul(c,max(0,k));
    const near=(p,delta)=>add(p,[0,0,delta]);
    const range=(a,b,x)=>ramp(a,b,x)*(1-ramp(1-b,1-a,x));
    const arc=(n,fn)=>Array.from({length:n},(_,j)=>fn(j/(n-1),j));
    // 模板键仅由有限的饮品、烘焙档、研磨档和拉花样式组成。
    const models=new Map();
    function model(key,draw){
      let mesh=models.get(key);
      if(!mesh){
        const s=new Shape();draw(s);
        mesh=s.done();models.set(key,mesh);
      }
      return mesh;
    }
    const rim=(s,y,r,b,c=gold,n=24)=>ring(s,[0,y,0],r,b,c,steel,n,[X,Z],5);
    const disk=(s,p,r,c,h=.018,n=20)=>line(s,add(p,[0,-h,0]),p,r,c,0,n);
    function glazed(s,rows,n=24,mat=0,warp=null){
      // 相邻段落用软边阴影区分釉、滚边和抛光金属。
      loft(s,rows.map(([y,w,c])=>[y,w]),n,(p,a,i)=>{
        const c=rows[i][2];
        return light(c,.955+.077*max(0,-sin(a))+.028*cos(3*a+i*.241));
      },mat,warp);
    }
    function handle(s,points,w,col,mat=0,n=10){
      tube(s,points,w,(i,j,a)=>light(col,.944+.09*cos(a)+.052*sin(i*.83)),mat,n,false);
    }
    function emblem(s,p,col=teal,k=1){
      const [x,y,z]=p;
      const q=(u,v,w)=>[x+k*u,y+k*v,z+(z>0?-1:1)*k*w];
      oval(s,p,[.131*k,.163*k,.032*k],col,0,13,5,-.318,.12);
      tube(s,[q(-.063,.115,-.018),q(.011,.054,-.032),q(-.013,-.015,-.033),
        q(-.011,-.076,-.026),q(.068,-.126,-.011)],.012*k,ivory,0,6,false);
      for(const i of [-1,1]){
        const pts=arc(8,t=>q(i*(.12+.112*sin(t*2.78)),.098-.299*t,.038*t+.03*sin(t*PI)));
        tube(s,pts,.009*k,gold,steel,5,false);
        for(let j=0;j<3;j++)oval(s,add(pts[2+j*2],[i*.027*k,.011*k,0]),[.021*k,.051*k,.013*k],col,0,7,4,-i*(.71+.23*j));
      }
    }
    // 随握点锁定的器具。杯、托盘和奶缸在屏幕上的运动都由同一个局部变换决定。
    function lock(p,local,turn,pitch,roll,k=1){
      const f=orient(origin,turn,pitch,roll,1,k);
      f.p=sub(p,pt(f,local));return f;
    }
    const rimY=.443,jugHand=[.68,.015,0];
    // 上下拱脚在三指外止住。掌心正对中段，抬起、倾倒和饮用共享这段直柄。
    function handledCup(r,h,ear){
      return {r,h,ear,grip:[ear+.123,0,0],gripAxis:Y,gripRadius:.065};
    }
    // 左掌分担重量。杯身从圆腹过渡到直壁时，掌垫沿实物剖面弯曲。
    // 走动时托住靠身的下段，拉花和滤泡时绕到近侧，让开壶嘴和自己的袖口。
    function chinaBody(r0,r1){
      const slope=(r1-r0)/.233;
      const at=(y,a)=>{
        // 沿斜面给软爪掌根留出实际厚度，杯壁和杯口位置不动。
        const r=r0+(y+.192)*slope+.0028;
        return {point:[-r*cos(a),y,-r*sin(a)],slope};
      };
      // 对准釉面第二根母线，不拿两个顶点间的理论圆弧充当支点。
      return {r0,r1,carry:at(-.116,2*TAU/30),brew:at(-.057,.813)};
    }
    const normalCup={...handledCup(.577,.443,.779),...chinaBody(.49,.535)};
    const capCup={...handledCup(.617,.414,.799),...chinaBody(.527,.594)};
    const tallCup={r:.423,h:.779,grip:[.335,-.181,-.1857],gripAxis:Y,gripRadius:0,
      carry:{point:[-.3681,-.171,-.1029],slope:.05634},
      brew:{point:[-.3801*cos(.91),-.232,-.3801*sin(.91)],slope:.027}};
    const cupDef=family=>family==='cap'?capCup:family==='ice'?tallCup:normalCup;
    function china(s,family){
      const cap=family==='cap',espresso=family==='shot',v=cupDef(family);
      const stripe=cap?walnut:espresso?gold:teal,glaze=espresso?teal:ivory;
      const foot=cap ? .287:.328,r=v.r,h=v.h;
      glazed(s,[[-.458,0,teal],[-.459,foot-.043,pine],[-.429,foot-.021,teal],[-.382,foot,glaze],
        [-.356,foot+.018,glaze],[-.317,foot+.079,glaze],[-.192,v.r0,glaze],
        [.041,v.r1,glaze],[h-.148,r-.013,glaze],[h-.088,r-.009,glaze],
        [h-.076,r-.008,stripe],[h-.019,r,stripe],[h,r,gold],[h+.012,r-.021,ivory],
        [h,r-.046,ivory],[h-.113,r-.054,ivory],[.071,r-.092,ivory],[-.174,.388,ivory],
        [-.289,.244,ivory],[-.312,0,ivory]],30);
      rim(s,-.392,foot,.014,gold,22);
      rim(s,h-.106,r-.012,.009,brass);
      rim(s,h-.027,r,.011,gold);
      const x=v.grip[0];
      const pts=[[r-.034,.264,0],[r+.081,.381,0],[x-.104,.413,0],[x-.028,.371,0],[x,.322,0],
        [x,.247,0],[x,-.233,0],[x,-.322,0],[x-.04,-.366,0],[x-.118,-.413,0],[r+.044,-.38,0],[r-.155,-.297,0]];
      const grip=v.gripRadius;
      handle(s,pts,[.038,.065,.065,.065,.065,grip,grip,.051,.057,.059,.061,.055],glaze,0,12);
      for(const j of [1,10]){
        const a=sub(pts[j+1],pts[j]);
        const x=unit(a),z=unit(cross(x,Z));
        ring(s,pts[j],.062,.014,gold,steel,12,[Z,z],5);
      }
      // 迎客一面留整朵徽花，两侧都给爪掌保留连续的光釉。
      emblem(s,[0,.044,r-(cap ? .019:.037)],espresso?gold:teal,cap ? .921:.932);
      if(!cap&&!espresso){
        // 两片墨绿色釉叶从杯脚向上舒展。
        for(const side of [-1,1]){
          const curve=arc(11,t=>{
            const a=side*(.257+.568*t),y=-.167+.254*t,R=.499+.047*t;
            return [sin(a)*R,y,R*cos(a)];
          });
          tube(s,curve,.011,teal,0,6,false);
          for(let j=0;j<3;j++){
            const p=curve[3+j*2];
            oval(s,add(p,[side*.012,.049,0]),[.033,.079,.019],j%2?teal:gold,0,8,4,-side*.47,.031);
          }
        }
      }
    }
    function coldGlass(s,milk){
      const ice=rgb('#bdddda'),shade=milk?rgb('#db9f65'):rgb('#a15d32'),cream=milk?ivory:rgb('#c88a44');
      // 手部只经过一次实体绘制。杯壁用透色、冰棱、沿口反光和流动奶纹表现。
      glazed(s,[[-.716,0,pine],[-.727,.296,water],[-.692,.349,ice],[-.619,.361,water],
        [-.599,.357,cream],[-.407,.372,cream],[-.223,.377,shade],[-.152,.381,cream],
        [.039,.387,shade],[.287,.399,walnut],[.428,.403,shade],[.607,.411,cream],
        [.711,.417,water],[.754,.416,ice],[.773,.427,edge],[.785,.395,edge],[.651,.384,shade],[.314,.377,walnut],[.098,.353,shade],[-.382,.341,cream],[-.599,.316,wood],[-.603,0,walnut]],
        44,0,(p,a,i)=>[p[0],p[1]+(i>4&&i<12 ? .067*sin(4*a-i*.69)+.024*sin(8*a+i*.41):0),p[2]]);
      rim(s,.769,.421,.017,edge);
      for(const a of [-.844,-.714,.691]){
        const pts=arc(8,t=>{
          const y=-.531+t*(a===-.714 ? .879:1.223),r=.37+.052*t;
          return [sin(a)*r,y,cos(a)*r];
        });
        tube(s,pts,a<-.8 ? .014:.007,edge,steel,5,false);
      }
      for(let i=0;i<11;i++){
        const a=sin(i*4.278),y=-.452+.11*i,r=.372+.055*i/11;
        oval(s,[sin(a)*r,y,cos(a)*r],[.024,.031,.013],ice,steel,7,4);
      }
      emblem(s,[0,-.043,.392],teal,.744);
    }
    // 圆角冰块的上表面带一道反光。
    function cube(s){
      const mint=rgb('#d9cfb7'),blue=rgb('#977961');
      glazed(s,[[-.138,0,blue],[-.136,.123,blue],[-.115,.145,blue],[.025,.145,light(blue,1.3)],[.112,.145,mint],[.133,.124,edge],[.139,.09,mint],[.135,0,light(mint,.898)]],
        12,0,(p,a)=>[p[0]*pow(max(.048,abs(cos(a))),-.5),p[1],p[2]*pow(max(.048,abs(sin(a))),-.5)]);
      line(s,[-.073,.143,-.109],[.084,.145,-.079],.012,ivory,steel,6,false);
    }
    // 半径 1 的杯面。局部 x、z 构成图案平面，曲面高度由奶泡厚度决定。
    function coffeeSurface(s,type,roast){
      const white=type==='milk',crema=type==='crema',art=type==='latte'||type==='cap',cap=type==='cap';
      const base=white?ivory:art?rgb(cap?'d7a570':'b97141'):crema?mix(roasts[roast],copper,.427):mix(umber,roasts[roast],.203);
      const froth=white?snow:art?rgb(cap?'ffe7bb':'efc07d'):mix(roasts[roast],gold,crema ? .61:.378);
      const h=cap ? .142:art ? .03:.004;
      const rows=[[-.10,0,base],[-.095,1,base],[0,1,froth],[.011,.967,froth],[.018,.922,mix(froth,base,.44)],
        [.021,.865,froth],[.022,.811,mix(base,froth,.289)],[.026,.726,base],[.026,.511,base],[.026,.326,base],[.026,0,base]];
      glazed(s,rows,32,0,(p,a,i)=>{
        const r=rows[i][1],k=i>2&&i<8?1+.014*sin(4*a+.533*i)+.009*cos(9*a-i*.415):1;
        return [p[0]*k,p[1]+h*(1-r*r),p[2]*k];
      });
      if(white)return;
      if(crema){
        for(let j=0;j<4;j++){
          const pts=arc(18,t=>{
            const a=t*TAU*(.249+.037*j)+j*1.72,r=.322+.107*j+.038*cos(a*3);
            return [r*cos(a),.034,r*sin(a)];
          });
          tube(s,pts,pts.map((_,i)=>(.016+.006*j)*max(.017,sin(i*PI/17))),mix(froth,base,.46),0,5,false);
        }
      }
      for(let i=0;i<(art?19:12);i++){
        const a=i*2.407,r=.815+.079*cos(i*3.65),k=.016+(i%5)*.006;
        oval(s,[r*cos(a),h*(1-r*r)+.031,r*sin(a)],[k,.012,k],i%3?mix(froth,snow,.611):base,0,6,3);
      }
      const pts=arc(15,t=>[.84*cos(.677+1.32*t),.037+.289*h,.84*sin(.677+1.32*t)]);
      tube(s,pts,pts.map((p,i)=>.015*max(.025,sin(PI*i/14))),mix(snow,froth,.25),0,5,false);
    }
    function pattern(s,name,cap){
      // 拉花是奶泡表面的色带。沿杯面写入顶点与法线，透视偏转时不能长出一根根白管。
      const h=cap?.142:.03,milk=rgb('f6e5c8'),caramel=rgb('c47e54');
      const at=(x,z,hue,lift=0)=>s.vertex([x,.034+h*(1-x*x-z*z)+lift*.34,z],unit([2*h*x,1,2*h*z]),hue,0);
      function heart(cx,cz,k,hue,y){
        const N=44,centre=at(cx,cz+.142*k,hue,y);let prev=[centre];
        for(let ring=1;ring<=4;ring++){
          const ids=[],f=ring*.25;
          for(let j=0;j<N;j++){
            const theta=TAU*j/N,x=cx+f*k*pow(sin(theta),3);
            const z=cz+(1-f)*.142*k+f*k*(13*cos(theta)-5*cos(2*theta)-2*cos(3*theta)-cos(4*theta))/16;
            ids.push(at(x,z,hue,y));
          }
          s.join(prev,ids);prev=ids;
        }
      }
      function stroke(fn,radius,hue,lift,n=26){
        for(let j=0;j<n;j++){
          const t=j/(n-1),[x,z]=fn(t),[x0,z0]=fn(max(0,t-.01)),[x1,z1]=fn(min(1,t+.01));
          const w=radius*max(.007,pow(max(0,sin(PI*t)),.69))/max(.0001,Math.hypot(x0-x1,z0-z1));
          const dx=w*(z0-z1),dz=w*(x1-x0);
          const v=at(x+dx,z+dz,hue,lift);at(x-dx,z-dz,hue,lift);
          if(j)s.I.push(v-2,v-1,v,v,v-1,v+1);
        }
      }
      if(name==='heart'){
        heart(0,.092,cap ? .696:.709,cap?rgb('9f5227'):ivory,.029);
        heart(0,.142,.582,cap?milk:caramel,.054);
        heart(0,.173,.474,cap?ivory:milk,.073);
        for(const i of [-1,1])stroke(t=>[i*(.424+.383*sin(t*PI)),.507-t*.977],.029,milk,.006);
        stroke(t=>[.011*sin(t*7),.663-1.374*t],.023,ivory,.066);
      }else{
        // 两瓣从同一股奶流分开，先向外舒展、再轻轻回勾，内圈留一线咖啡色。
        const fern=name==='rosette',pairs=fern?8:4;
        const mid=z=>.021*sin(5*z+.26);
        for(const sign of [-1,1])for(let j=0;j<pairs;j++){
          const start=fern?-.623+.14*j:-.569+.248*j;
          const span=fern?.563+.072*sin(j*.66)-.024*j-.002*j*j:[.665,.646,.531,.369][j];
          const reach=fern?.225-.004*j:.369-.022*j;
          const leaf=(t,k)=>{
            const z=start+reach*(t*t-.052*sin(PI*t))+.015*sign*t+k*sin(t*PI);
            return [mid(z)+sign*(.009+span*sin(t*(fern?1.57:1.89))),z];
          };
          const width=fern?.032:.066;
          stroke(t=>leaf(t,0),width,milk,.008+.001*j,26);
          stroke(t=>leaf(t,-width*.99),width*.23,ivory,.015+.001*j,24);
          if(!fern)stroke(t=>leaf(t,width*1.65),.013,milk,.017,20);
        }
        heart(0,.538,fern?.112:.161,milk,.023);
        stroke(t=>{const z=-.762+1.377*t;return [mid(z),z]},.022,ivory,.04);
      }
    }
    function vapor(s,n){
      const pts=arc(13,t=>[.064*sin(6.49*t+n)+.071*t*t,t*.702,.043*cos(t*4.84+n)]);
      const w=pts.map((p,i)=>.022*max(.034,sin(PI*i/12))*(1-.34*i/12));
      tube(s,pts,w,(i,j,a)=>mix(water,snow,.77+.131*sin(a)),0,6,false);
    }
    function liquidColor(kind){
      return kind==='water'?water:kind==='milk'?ivory:kind==='espresso'?rgb('803f1b'):gold;
    }
    function stream(s,kind,thick){
      line(s,origin,X,thick?[.037,.019]:[.021,.013],(i,j,a)=>mix(liquidColor(kind),snow,.144+.138*cos(a)),0,7,false);
    }
    function drinkInfo(q){
      const iced=!!q.ice||['flash','icedAmericano','icedLatte'].includes(q.drink);
      const cap=q.drink==='cappuccino',shot=q.drink==='espresso',milk=cap||q.drink==='latte'||q.drink==='icedLatte';
      const family=iced?'ice':cap?'cap':shot?'shot':'latte';
      const art=['heart','leaf','rosette'].includes(q.art)?q.art:cap?'heart':'leaf';
      const roast=q.roast==='light'?0:q.roast==='dark'?2:1;
      const grind=q.grind==='coarse'?2:q.grind==='medium'?1:0;
      return {family,cap,iced,small:cap||shot,milk,shot,roast,grind,art};
    }
    function fruit(s,dry){
      const c=dry?dried:berry;
      loft(s,[[-.121,0],[-.094,.067],[-.018,.092],[.052,.083],[.108,.055],[.091,0]],8,
        (p,a,i)=>mix(mix(c,umber,.25),dry?wood:rgb('ff7250'),.438*ramp(-.1,.092,p[1])+.105*sin(a)));
      line(s,[0,.083,0],[.024,.141,0],.014,leaf,0,5,false);
      if(!dry)oval(s,[-.043,.044,-.064],[.017,.031,.009],gold,0,6,3,-.415);
    }
    function sprout(s){
      glazed(s,[[-.466,0,umber],[-.441,.184,soil],[-.372,.221,soil],[-.097,.247,walnut],
        [.011,.226,soil],[.047,.147,soil],[.038,0,walnut]],11,0,(p,a)=>[p[0],p[1]+.018*sin(5*a),p[2]]);
      for(let j=0;j<4;j++){
        const x=(j-1.5)*.071;
        tube(s,[[x,-.353,0],[x*1.108,-.493,.016],[x*1.418,-.514,-.055]], [.016,.011,.005],gold,0,5,false);
      }
      tube(s,[[0,-.027,0],[.045,.178,0],[-.023,.451,0],[-.009,.799,.017],[.051,1.068,0]],
        [.037,.037,.028,.024,.009],leaf,0,7,false);
      for(const d of [-1,1])for(let j=0;j<3;j++){
        const y=.229+.298*j+.034*d,x=d*(.368-j*.047),z=d*.117*cos(4*j);
        const pts=arc(7,t=>[x*1.812*t,y+t*(.13+.081*j)+.106*sin(PI*t),z*t]);
        const widths=pts.map((p,i)=>(.174-.022*j)*max(.04,sin(PI*i/6)));
        tube(s,pts,widths,(i,k,a)=>mix(leaf,shoot,.476+.312*sin(a)+.108*j),0,7,false);
        tube(s,pts.map((p,i)=>add(p,[0,widths[i]*.421,-widths[i]*.93])),.011,shoot,0,5,false);
      }
    }
    function bean(s,c){
      const shine=mix(c,ivory,.291);
      loft(s,[[-.113,0],[-.092,.041],[-.047,.071],[.023,.083],[.083,.061],[.109,0]],8,
        (p,a,i)=>mix(light(c,.832),shine,.473+.213*sin(i*.913)+.179*cos(a)),0,
        (p,a)=>[p[0],p[1],p[2]*.632]);
      tube(s,[[-.021,-.081,-.029],[.012,-.035,-.052],[-.014,.029,-.054],[.008,.092,-.026]],
        [.005,.01,.01,.006],mix(c,black,.56),0,5,false);
    }
    function pickingTray(s){
      glazed(s,[[-.318,0,walnut],[-.32,.509,soil],[-.259,.634,wood],
        [-.133,.725,brass],[.048,.782,walnut],[.071,.733,wood],[-.109,.608,walnut],[-.144,0,soil]],24);
      for(let i=0;i<3;i++)rim(s,-.183+.115*i,.704+.047*i,.018,i%2?wood:gold,22);
      for(let j=0;j<24;j++){
        const a=j*TAU/24;
        line(s,[.58*cos(a),-.281,.58*sin(a)],[.769*cos(a),.059,.769*sin(a)],[.021,.014],wood,0,5,false);
      }
    }
    function sack(s){
      glazed(s,[[-.512,0,walnut],[-.486,.284,wood],[-.356,.416,brass],[-.067,.409,brass],
        [.169,.361,wood],[.255,.329,pine],[.273,.331,teal],[.417,.416,brass],
        [.439,.396,gold],[.396,.361,soil],[.195,.277,walnut],[.158,0,soil]],21,cloth,
        (p,a,i)=>{const k=1+.041*cos(5*a-i*.42);return [k*p[0],p[1]+.031*sin(3*a),k*p[2]];});
      rim(s,.241,.346,.016,gold,18);
      emblem(s,[0,-.025,-.401],ivory,.871);
    }
    function pan(s){
      glazed(s,[[-.309,0,walnut],[-.266,.62,copper],[-.181,.705,copper],
        [-.026,.811,copper],[.041,.812,gold],[.062,.779,brass],[-.098,.693,soil],[-.181,.511,dark],[-.193,0,dark]],26,steel);
      rim(s,-.073,.791,.019,gold);
      const pts=[[-.617,-.173,0],[-.887,-.087,0],[-1.339,-.051,0],[-1.752,.041,0]];
      handle(s,pts,[.086,.093,.086,.126],walnut);
      for(const x of [-.857,-1.691])line(s,[x-.042,x< -1 ? .031:-.092,0],[x+.043,x< -1 ? .024:-.093,0],x< -1 ? .128:.103,gold,steel,10);
    }
    function spoon(s){
      line(s,[0,0,0],[1.431,0,0],[.041,.083],wood,0,8);
      oval(s,[0,.015,0],[.317,.056,.216],copper,steel,12,6,.043,-.319);
      oval(s,[0,.038,-.048],[.282,.042,.163],brass,steel,12,6,.043,-.319);
      line(s,[.926,0,0],[1.343,0,0],.093,walnut,0,10);
      for(const x of [.936,1.319])line(s,[x-.021,0,0],[x+.021,0,0],.097,gold,steel,9);
    }
    function grinder(s){
      glazed(s,[[-.716,0,dark],[-.711,.314,pine],[-.649,.357,teal],[-.427,.369,teal],
        [-.396,.371,gold],[-.34,.376,brass],[-.302,.369,pine],[-.244,.384,wood],
        [.218,.381,walnut],[.274,.391,brass],[.327,.394,gold],[.371,.324,teal],
        [.479,.251,pine],[.524,.252,copper],[.692,.438,copper],[.751,.457,gold],
        [.781,.461,gold],[.769,.428,brass],[.613,.237,dark],[.592,0,dark]],21,0);
      rim(s,-.645,.361,.009,gold,22);
      rim(s,.232,.392,.012,gold,22);
      emblem(s,[0,-.015,-.377],teal,.822);
      oval(s,[0,-.522,-.351],[.116,.114,.025],dark,0,12,5);
      ring(s,[0,-.522,-.372],.111,.014,gold,steel,18,[X,Y],5);
      for(let j=0;j<20;j++){
        const a=TAU*j/20;
        line(s,[.377*cos(a),.294,.377*sin(a)],[.38*cos(a),.321,.38*sin(a)],.018,walnut,0,5);
      }
      line(s,[0,.503,0],[0,.929,0],.058,steelBlue,steel);
    }
    function crank(s){
      line(s,[0,0,0],[.805,.027,0],.054,gold,steel,8);
      line(s,[0,-.047,0],[0,.088,0],.094,copper,steel,12);
      line(s,[.801,-.019,0],[.801,.314,0],.051,brass,steel);
      oval(s,[.801,.248,0],[.137,.189,.137],walnut,0,10,7);
      ring(s,[.801,.11,0],.087,.018,gold,steel,12);
    }
    // 双嘴手柄，碗沿为 y=0，出液口在 y=-.276。
    function filter(s){
      glazed(s,[[-.193,0,dark],[-.184,.182,dark],[-.161,.271,steelBlue],
        [-.071,.319,steelBlue],[-.045,.334,copper],[-.014,.337,gold],[0,.327,edge],
        [.006,.302,edge],[-.022,.291,dark],[-.121,.24,dark],[-.121,0,dark]],22,steel);
      for(const i of [-1,1]){
        const x=i*.144;
        line(s,[x,-.141,0],[x,-.276,0],[.057,.033],steelBlue,steel,9);
        ring(s,[x,-.258,0],.042,.009,gold,steel,9);
      }
      // 压粉和萃取共用这段暗榉柄，收口铜箍让在三指之外。
      line(s,[.276,-.087,0],[.519,-.113,0],.074,steelBlue,steel,9);
      line(s,[.466,-.113,0],[1.629,-.113,0],.087,walnut,0,14);
      for(const x of [.496,.562,1.511])line(s,[x-.021,-.113,0],[x+.021,-.113,0],.096,brass,steel);
      oval(s,[1.637,-.113,0],[.071,.101,.101],wood,0,12,6);
    }
    function tamper(s){
      glazed(s,[[0,0,steelBlue],[0,.26,steelBlue],[.036,.28,edge],[.114,.277,steelBlue],
        [.147,.251,gold],[.156,.129,copper],[.218,.087,walnut],[.334,.096,gold],[.385,.089,walnut],
        [1.194,.089,wood],[1.229,.117,gold],[1.31,.128,walnut],[1.358,.093,wood],[1.396,0,walnut]],18);
      rim(s,.11,.275,.013,gold,18);
    }
    function grounds(s,idx,grade){
      const c=mix(roasts[idx],umber,.473);
      disk(s,[0,.008,0],.289,c,.029,16);
      const n=[36,28,20][grade],radius=[.031,.043,.057][grade];
      for(let i=0;i<n;i++){
        const a=2.4*i,r=.252*sqrt(i/n);
        oval(s,[r*cos(a),.008+.032*(1-i/n),r*sin(a)],[radius,radius*.54,radius],
          mix(c,roasts[idx],.42+.312*sin(i*4.3)),0,5,3);
      }
    }
    // 奶缸的盛液部分与外壳使用同一张截面表。壶嘴有一条浅的 V 形导流折边，
    // 内侧从这里收到底部的弧肩。原来的假底只到壶高的上三分之一，倾倒时会露底。
    const neck=[.267,.317,water],inner=[[.433,.332,steelBlue],neck,[.129,.313,steelBlue],
      [.073,.329,water],[-.287,.352,dark],[-.391,.32,steelBlue],[-.419,.273,dark],[-.419,0,dark]];
    const shell=[[-.476,0,dark],[-.475,.332,dark],[-.421,.386,steelBlue],[-.29,.394,edge],
      [.073,.369,steelBlue],[.243,.342,water],[.381,.357,steelBlue],[.443,.371,edge],[.461,.365,edge],...inner];
    const facets=28;
    function ridge(p,a){
      const k=pow(max(0,-cos(a)),29)*(p[1]===neck[0]?.216:ramp(.102,.446,p[1]));
      return [p[0]-.213*k,p[1]+.021*k,p[2]];
    }
    function around(row,j){
      const a=TAU*j/facets;
      return ridge([row[1]*cos(a),row[0],row[1]*sin(a)],a);
    }
    const lip=around(shell[8],facets/2),spill=around(inner[0],facets/2),fold=around(neck,facets/2);
    function pitcher(s){
      glazed(s,shell,facets,steel,ridge);
      const arcPoints=[[.346,.313,0],[.596,.413,0],[.68,.352,0],[.68,.253,0],
        [.68,-.25,0],[.68,-.317,0],[.579,-.386,0],[.338,-.301,0]];
      handle(s,arcPoints,.045,steelBlue,steel,8);
      rim(s,-.414,.389,.011,gold,19);
      for(let j=0;j<4;j++)line(s,[-.069,-.106+.072*j,-.389],[j%2 ? .061:.014,-.106+.072*j,-.389],.009,ivory,0,5,false);
    }
    const wetFaces=[];
    function innerFaces(steam){
      if(wetFaces[+steam])return wetFaces[+steam];
      const s=new Shape();
      // 与奶缸内胆完全相同的三角剖分，材料和法线不参与水线求交。
      loft(s,inner.slice(steam?0:1).map(([y,r])=>[y,r]),facets,()=>ivory,steel,ridge);
      const points=Array.from({length:s.P.length/3},(_,i)=>s.P.slice(3*i,3*i+3));
      const sides=[];
      for(let j=0;j<s.I.length;j+=3){
        const a=points[s.I[j]],b=points[s.I[j+1]],c=points[s.I[j+2]];
        sides.push(cross(sub(b,a),sub(c,a)));
      }
      return wetFaces[+steam]={points,I:s.I,sides};
    }
    // 抬缸、收缸时液面仍然水平。每个被浸没的三角面在水平面的有向投影，
    // 乘以三个角的平均液深，即为它到液面的体积。只浸没一个角时按相似形裁开。
    const artPitch=-.241,artRoll=-.117;
    const artTilt=t=>.891+.115*ramp(.31,.678,t);
    const artServe=t=>ramp(.094,.315,t)*(1-ramp(.71,.916,t));
    const angle=t=>lerp(.295,artTilt(t),artServe(t));
    const load=[];
    function capacity(inside,n,levels){
      const {sides,I}=inside,area=sides.map(p=>n[0]*p[0]+n[1]*p[1]+n[2]*p[2]);
      const clip=(a,b,c)=>a*a*a/((a-b)*(a-c));
      return level=>{
        let volume=0;
        for(let j=0,i=0;j<I.length;j+=3,i++){
          const a=level-levels[I[j]],b=level-levels[I[j+1]],c=level-levels[I[j+2]];
          const hi=max(a,b,c),lo=min(a,b,c);
          if(hi<=0)continue;
          let depth=a+b+c;
          if(lo<0){
            const mid=depth-hi-lo;
            depth=mid<=0?clip(hi,mid,lo):depth-clip(lo,mid,hi);
          }
          volume+=area[i]*depth;
        }
        return abs(volume)/6;
      };
    }
    function residue(inside,heights,n,crest,last){
      const index=+last;
      if(load[index]==null){
        const r=rotation(angle(last?.71:.247),artPitch,artRoll),up=[r[1],r[4],r[7]];
        const h=inside.points.map(p=>p[0]*up[0]+p[1]*up[1]+p[2]*up[2]);
        load[index]=capacity(inside,up,h)(min(...h.slice(0,facets))-.001);
      }
      const measure=capacity(inside,n,heights);
      let lo=-.8,hi=crest-.001;
      for(let j=0;j<15;j++){
        const mid=(lo+hi)/2;
        if(measure(mid)<load[index])lo=mid;else hi=mid;
      }
      return hi;
    }
    function pouringMilk(jug,t,foam=null){
      // 取世界竖直在奶缸坐标中的方向。液面与内壁实三角面相交，边缘留一圈奶沫。
      const r=jug.r,n=[r[1],r[4],r[7]],height=p=>p[0]*n[0]+p[1]*n[1]+p[2]*n[2];
      const inside=innerFaces(!!foam),{points,I}=inside,s=new Shape();
      const heights=points.map(height);
      let crest=height(fold);
      for(let i=0;i<facets;i++)crest=min(crest,heights[i]);
      const level=foam?(foam.p[1]-jug.p[1])/jug.k:
        t<.247||t>.71?residue(inside,heights,n,crest,t>.71):crest-.001;
      const edges=[],crossing=(a,b)=>mix(points[a],points[b],(level-heights[a])/(heights[b]-heights[a]));
      let center=[0,0,0];
      for(let i=0;i<I.length;i+=3){
        const a=I[i],b=I[i+1],c=I[i+2];
        const A=heights[a]<level,B=heights[b]<level,C=heights[c]<level;
        if(A===B&&B===C)continue;
        const one=A!==B?crossing(a,b):crossing(b,c);
        const two=C!==A?crossing(c,a):crossing(b,c);
        edges.push([one,two]);center=add(center,add(one,two));
      }
      if(edges.length){
        center=mul(center,.5/edges.length);
        const core=s.vertex(add(center,mul(n,.002)),n,ivory,0);
        for(const [a,b] of edges){
          const x=sub(a,center),y=sub(b,center),ccw=height(cross(x,y))>0;
          const edge=p=>s.vertex(p,n,snow,0);
          const foam=p=>s.vertex(add(mix(center,p,.9),mul(n,.004)),n,light(snow,1.051),0);
          const p=ccw?a:b,q=ccw?b:a,i=foam(p),j=foam(q),ii=edge(p),jj=edge(q);
          s.I.push(core,i,j,i,ii,j,j,ii,jj);
        }
      }
      if(foam){
        // 蒸汽杆和泡沫共用水平乳面的原点。就算奶缸倾斜，气泡也从液面而非缸壁冒出。
        for(let i=0;i<s.P.length;i+=3){
          const a=pt(jug,s.P.slice(i,i+3));
          for(let j=0;j<3;j++){
            s.P[i+j]=(a[j]-foam.p[j])/foam.k;
            s.N[i+j]=j===1?1:0;
          }
        }
        return s.done();
      }
      // 薄层从折边沿着 V 槽流出，收线时由内向外擦去，最终一滴接着杯口的奶线。
      const flow=ramp(.247,.263,t)*(1-ramp(.71,.74,t));
      if(flow>.001){
        // 奶沫顺着嘴部折线摊开，内侧较宽，越过卷边时收拢。入口取同一水线截面的交点。
        const k=flow*(.022+.012*ramp(.306,.478,t));
        let source;
        for(let j=facets/2;j+facets<points.length;j+=facets){
          if(heights[j]>=level&&heights[j+facets]<level){source=crossing(j,j+facets);break;}
        }
        if(source){
          const normal=unit([.683,.741,0]),crest=add(fold,[.016,.026,0]);
          const mouth=add(spill,[.012,.011,0]);
          let prev;
          const row=(p,w,g,h)=>{
            const ids=[];
            for(const j of [-1,-.48,0,.48,1]){
              const x=abs(j),v=add(add(p,[0,0,j*w*flow]),mul(normal,h*x*x*flow));
              ids.push(s.vertex(v,unit(add(normal,[0,0,-.48*j])),mix(ivory,snow,g-.26*x),0));
            }
            if(prev)for(let i=0;i<4;i++)s.I.push(prev[i],ids[i],prev[i+1],prev[i+1],ids[i],ids[i+1]);
            prev=ids;
          };
          const pool=add(mix(source,center,.193),mul(n,-.004)),onset=add(source,mul(n,.009));
          row(pool,.069,.21,.013);
          row(onset,.056,.24,.011);
          row(crest,.067,.78,.012);
          row(mix(crest,mouth,.38),.058,.853,.021);
          row(mouth,.036,.66,.012);
          row(lip,.018,.58,.003);
          tube(s,[pool,onset,crest,mouth,lip],[.013*flow,.022*flow,.026*flow,k,.021*flow],(i,j,a)=>mix(ivory,snow,.43+.313*cos(a)),0,9,false);
        }
      }
      return s.done();
    }
    const gooseneck=[-1.293,.587,-.061];
    function kettle(s){
      glazed(s,[[-.554,0,dark],[-.551,.481,dark],[-.492,.549,brass],[-.449,.557,gold],
        [-.386,.567,teal],[-.127,.536,teal],[.203,.438,pine],[.332,.366,teal],[.36,.361,gold],
        [.391,.337,brass],[.477,.224,teal],[.512,.091,teal],[.521,0,pine]],24);
      rim(s,.366,.365,.021,gold);
      rim(s,-.433,.554,.013,gold);
      line(s,[0,.499,0],[0,.569,0],.063,brass,steel);
      oval(s,[0,.6,0],[.139,.066,.122],walnut,0,12,5);
      handle(s,[[.307,.248,0],[.653,.389,0],[.785,.376,0],[.86,.283,0],[.849,-.095,0],
        [.797,-.189,0],[.541,-.242,0],[.426,-.242,0]],.058,brass,steel);
      line(s,[.861,.297,0],[.85,-.123,0],.093,walnut,0,11);
      const path=[[-.473,-.244,0],[-.656,-.212,0],[-.766,-.104,0],[-.826,.126,0],
        [-.86,.308,0],[-.923,.489,-.009],[-1.018,.58,-.024],[-1.163,.623,-.043],gooseneck];
      handle(s,path,[.117,.112,.097,.081,.071,.066,.061,.057,.047],copper,steel);
      line(s,path[7],gooseneck,.052,gold,steel);
      emblem(s,[0,-.054,-.505],gold,.916);
    }
    function cone(s){
      glazed(s,[[-.081,0,pine],[-.079,.579,teal],[-.021,.595,gold],[.011,.563,teal],[.014,.21,ivory],
        [.096,.228,ivory],[.614,.528,ivory],[.637,.533,gold],[.649,.516,ivory],
        [.634,.498,ivory],[.192,.222,rgb('c5996b')],[.179,0,walnut]],30,0);
      for(let i=0;i<14;i++){
        const a=i*TAU/14,b=a+.217;
        tube(s,[[.198*cos(a),.017,.198*sin(a)],[.267*cos(a+.14),.188,.267*sin(a+.14)],
          [.505*cos(b),.575,.505*sin(b)]],.021,rgb('c7b899'),0,6,false);
      }
      // 滤杯斜壁的上沿曾露出蓝色手柄，底端又有小缝。上下两圈接脚逐点随釉面收口。
      const begin=s.P.length,links=10;
      handle(s,[[.47,.535,0],[.628,.553,0],[.686,.494,0],[.678,.34,0],[.259,.173,0]],.044,teal,0,links);
      for(const row of [begin,s.P.length-links*3])for(let j=row;j<row+links*3;j+=3){
        const r=.228+.3*(s.P[j+1]-.096)/.518-.014;
        s.P[j]=sqrt(r*r-s.P[j+2]*s.P[j+2]);
      }
    }
    const parts={sprout,pickingTray,sack,cube,pan,spoon,grinder,crank,filter,tamper,pitcher,kettle,cone};
    const beanTint={green:beanGreen,pale:rgb('#bea557'),gold:rgb('#c5853c'),
      light:roasts[0],medium:roasts[1],dark:roasts[2]};
    // 活塞压头和奶针装在有万向节的短臂上。锅炉和手里各一个固定锚点，
    // 两段套筒随抬手变长，不能把远端的管子也随着小个子主角收回。
    function linkage(put,a,b,milk){
      const d=sub(b,a),len=Math.hypot(...d);
      if(len<.012)return;
      const x=unit(d),y=unit(cross(abs(x[2])>.814?X:Z,x)),z=cross(x,y);
      const f=frame(a,[...x,...y,...z]);f.sx=len;
      const key=milk?'steamPipe':'brewPipe';
      const tube=model(key,s=>{
        const r=milk?.052:.082;
        line(s,origin,[.616,0,0],r,milk?steelBlue:brass,steel,10);
        line(s,[.615,0,0],X,r*.73,milk?edge:copper,steel,9);
        line(s,[.551,0,0],[.611,0,0],r*1.239,gold,steel,11);
      });
      put(key,tube,f);
    }
    function union(put,at,k){
      const part=model('valveJoint',s=>{
        oval(s,origin,[.114,.114,.114],brass,steel,10,6);
        line(s,[0,-.017,0],[0,.017,0],.119,gold,steel,10);
      });
      put('valveJoint',part,frame(at,ID,k));
    }
    function pressure(put,a,holder,lock,seal){
      // 压盖先行至粉碗上方，再向下闭合。收回时先断流，抬盖后才向后折叠。
      const back=add(a,[0,-.442,0]),up=.008+.528*(1-seal);
      const target=pt(holder,[0,up,0]);
      const center=mix(back,target,lock),f=frame(center,ID,lerp(.953,holder.k,lock));
      const lid=model('pressHead',s=>{
        glazed(s,[[0,0,dark],[0,.29,dark],[.033,.301,steelBlue],[.068,.29,gold],
          [.133,.267,brass],[.146,.213,copper],[.192,.196,gold],[.226,.121,walnut],[.273,.098,steelBlue],[.287,0,edge]],20,steel);
        rim(s,.104,.284,.012,gold,19);
      });
      put('pressHead',lid,f);
      const base=pt(f,[0,.261,0]);
      const valve=add(a,[0,-.123,0]),elbow=mix(valve,base,.432);
      elbow[1]=Math.max(base[1],valve[1])+.13*lock;
      linkage(put,a,valve,false);linkage(put,valve,elbow,false);linkage(put,elbow,base,false);
      union(put,valve,.961);union(put,elbow,.947);union(put,base,.872);
    }
    function wandArm(put,a,jug,rise,dip,swell){
      // 奶缸接近时，先把针横送至缸口，再没入奶面。泡沫抬高，针尖跟着上浮。
      const reach=pt(jug,[.029,.862,.062]),wet=pt(jug,[.029,.086+.116*swell,.062]);
      const pivot=mix(a,reach,rise),tip=mix(pivot,wet,dip);
      if(rise>.005){
        const bend=mix(a,pivot,.566);
        bend[1]+=rise*.194;
        linkage(put,a,bend,true);linkage(put,bend,pivot,true);
        union(put,bend,.711);union(put,pivot,.728);
      }
      if(dip>.003){
        linkage(put,pivot,tip,true);
        const end=model('wandNose',s=>line(s,origin,[0,.103,0],[.054,.067],dark,steel,9));
        put('wandNose',end,frame(tip,jug.r,jug.k));
      }
    }
    function render(ctx){
      const {fp,work,action,carrying,t,el,dur,u,state,hx,hy,swayX,swayY,tick,walk,tremor,position,
        emit,held,paw,tool,sitePoint,worldPoint}=ctx;
      const q=carrying||work?.coffee||fp.cup||{},drink=drinkInfo(q);
      const {family,iced,cap,shot,milk,roast,grind,art}=drink;
      // 放置八分钟后水汽减弱、冰块融化，到二十二分钟刚好消散。保留同一套杯体和图案。
      const age=typeof q.brewed==='number'?max(0,Date.now()-q.brewed)/60000:0;
      const fresh=1-ramp(8,22,age);
      const rise=range(0,.167,u),off=1-rise,step=action;
      const X0=min(1.883,hx*.51),station=q.station;
      const gear=step==='espresso'||step==='steam'||step==='tamp'||step==='art';
      const shape=(key,fn,f)=>emit(model(key,fn),f,gear?key:undefined);
      const paint=(name,f)=>shape(name,parts[name],f);
      // 握柄的轴、掌心法向随器具走，托持按物体真实外壁落点。旧预览仍可只取握点。
      function touch(side,p,f,n,close,type='support',axis=null,radius=0,curve=0){
        if(!ctx.grasp)return held(side,p);
        const info=type==='loose'?{type,close}:axis?ctx.wrap(f,axis,radius,n,close,type):ctx.pad(type,close,n,f);
        if(curve>0){info.curve=f.k*curve;info.tangent=f.r.slice(3,6);}
        ctx.grasp(side,p,info);
      }
      const hold=(side,f,q,...args)=>touch(side,pt(f,q),f,...args);
      // 对旋转器皿，法向的竖分量是外壁半径随高度的变化率。掌垫沿截面弯曲。
      function restAgainst(side,f,q,slope,close){
        const r=Math.hypot(q[0],q[2]);
        hold(side,f,q,[-q[0],slope*r,-q[2]],close,'support',null,0,r);
      }
      function cupEar(f,v){
        if(v.gripRadius)hold(1,f,v.grip,[-1,.16,.34],.94,'wrap',v.gripAxis,v.gripRadius);
        else restAgainst(1,f,v.grip,.05634,.61);
      }
      const fpoint=(verb=step,i=0)=>sitePoint(PP.COFFEE_GARDEN?.point?.(verb,u,i),'coffee');
      const surface=(f,y,r,type,k=1)=>{
        const c=child(f,[0,y,0],ID,r*k);
        shape('top/'+type+'/'+roast,s=>coffeeSurface(s,type,roast),c);return c;
      };
      const beanAt=(p,hue,a,k=1,pitch=-.233)=>{
        shape('bean/'+hue,s=>bean(s,beanTint[hue]),orient(p,a,pitch,.102,1,k));
      };
      const berryAt=(p,dry,i,k=1)=>shape(dry?'dry':'berry',s=>fruit(s,dry),orient(p,i*1.988,-.356,.089,1,k));
      function jet(from,to,kind,thick=false){
        const d=sub(to,from),len=Math.hypot(...d);if(len<.008)return;
        const axis=unit(d),y=unit(cross(abs(axis[2])>.826?X:Z,axis)),z=cross(axis,y);
        const f=frame(from,[...axis,...y,...z]);f.sx=len;
        shape('flow/'+kind+(thick?'/thick':''),s=>stream(s,kind,thick),f);
      }
      function steamAt(p,k,heat=1){
        if(heat<.03)return;
        for(let i=0;i<3;i++){
          const f=(t*.865+i*.344)%1;
          const a=(i-1)*.148*k+.072*sin(t*2.436+i);
          const center=add(p,[a,.071+.415*f*k,.037*cos(3.149*t+i)]);
          const strength=heat*k*(.551+.054*i)*sin(PI*f);
          if(strength>.024)shape('mist/'+i,s=>vapor(s,i),orient(center,.093*sin(3*t+i),0,.048,1,strength));
        }
      }
      function vessel(f,kind=family){
        if(kind==='ice')shape(milk?'coldMilk':'coldBlack',s=>coldGlass(s,milk),f);
        else shape('cup/'+kind,s=>china(s,kind),f);
      }
      function pourCup(f,level=1,foam=1,warm=true,kind=family,ice=1){
        const v=cupDef(kind),cold=kind==='ice',creamy=milk&&!cold&&kind!=='shot';
        const y=lerp(cold?-.381:-.146,v.h-(creamy ? .071:.094),level);
        const r=(v.r-(cold ? .019:.047))*(.887+.113*level);
        let face=surface(f,y,r,kind==='shot'?'crema':'black');
        if(creamy&&foam>.017){
          const radius=r*(.092+.907*pow(foam,.718));
          face=surface(f,y+.011,radius,cap?'cap':'latte');
          const draw=ramp(.331,.947,foam);
          if(draw>.017){
            const stamp=child(face,origin,rotation(0,0,.318*(1-draw)),draw);
            shape('art/'+art+(cap?'/cap':''),s=>pattern(s,art,cap),stamp);
          }
        }
        if(cold){
          for(let i=0;i<4;i++){
            const a=i*PI/2+.311+.115*sin(t+i),j=clamp(ice*4-i);
            if(j<=0||fresh<.012)continue;
            const bob=.021*sin(t*3+i);
            const p=[.213*cos(a),y-.031+bob+.714*(1-j),.213*sin(a)];
            paint('cube',child(f,p,rotation(.43*i,.21+.016*i,a),j*(.677+.027*i)*sqrt(fresh)));
          }
        }else if(warm)steamAt(face.p,f.k,clamp(level+.351)*fresh);
        return face;
      }
      if(step==='vessel'){
        const f=ctx.vessel,ref=cupDef(family);
        const count=q.sips??3;
        const take=action==='vessel'&&work?.verb==='sip'?ramp(.4,.705,u):0;
        const level=clamp((count-take)/3);
        vessel(f);
        pourCup(f,level,.09+.91*level,true,family,level);
        return ref;
      }
      if(farm.has(step)){garden();return;}
      if(carrying||step==='sip'){carry();return;}
      if(step==='roastBeans'||step==='grindBeans'){prepare();return;}
      if(step==='tamp'||step==='espresso'||step==='steam'){machine();return;}
      finish();
      function garden(){
        const pick=step==='cpick',spread=step==='cdry',dry=step==='ccollect';
        if(step==='cplant'){
          const lift=ramp(.186,.562,u),release=ramp(.563,.761,u);
          const crouch=position(.832,1.906-2.402*off,-.146);
          const target=fpoint()||position(.021,2.633);
          const p=mix(crouch,target,lift);
          p[1]+=.469*sin(PI*lift)-.212*release;
          const sprig=orient(p,.126*sin(u*7),.099+.233*lift,0,1,(1-.106*lift)*(1-release));
          if(release<1)paint('sprout',sprig);
          const cover=add(pt(sprig,[.136,-.202,-.071]),[.239*release,-.106*release,0]);
          touch(1,cover,sprig,[-.82,-.23,.37],.89-.663*release,'pinch',Y,.163);
          const left=mix(pt(sprig,[-.176,-.258,-.023]),fpoint(step,1)||position(-.618,2.476),lift);
          touch(-1,add(left,[-.271*release,-.12*release,0]),null,[.71,-.68,.17],.68-.462*release,'flat');
        }else if(step==='cturn'){
          const sweep=cos(u*TAU*2);
          const grip=fpoint()||position(.22+.961*sweep,2.468+.346*sin(2*TAU*u));
          touch(1,grip,null,[-.22,-1,.23],.27,'flat');
          const edge=fpoint(step,1)||position(-1.676,2.018);
          touch(-1,edge,null,[1,-.28,.12],.418-.045*sweep);
        }else if(step==='chull'){
          const phase=PI/2+TAU*2*ramp(.155,.845,u);
          const crank=fpoint()||position(.576+.547*cos(phase),2.416+.547*sin(phase));
          const catchAt=fpoint(step,1)||position(-1.066,1.632);
          const pouch=orient(mix(position(-X0,-.911),add(catchAt,[0,-.448,0]),rise),-.047,-.192,.136);
          paint('sack',pouch);
          restAgainst(-1,pouch,[-.402,-.104,-.059],-.024,.649);
          touch(1,crank,null,[-.65,-.74,.43],.938,'wrap',Z,.122);
          for(let j=0;j<12;j++){
            if(u<.228+j*.046)break;
            const a=j*2.4,r=.232*sqrt(j/12);
            beanAt(pt(pouch,[r*cos(a),.311+.057*sin(a),r*sin(a)]),'green',a,.925);
          }
        }else{
          // 采果时右爪从枝上摘下两颗樱桃。铺果与收果用相反的方向倾斜浅筐。
          const toBed=spread||dry,tilt=toBed?range(.146,.474,u):0;
          const start=position(-X0+.236,1.387-2.182*off+.121*tremor,.024);
          const hook=fpoint(step,1)||position(-.593,2.563);
          const dest=toBed?add(hook,[-.202,dry?-.534:.097,0]):start;
          const tray=orient(mix(start,dest,tilt),-.065-.724*tilt*Number(spread),-.389+.192*tilt,.064);
          paint('pickingTray',tray);
          restAgainst(-1,tray,[-.721,-.127,-.094],.315,.61);
          const count=pick?4+Number(u>.471)+Number(u>.84):dry?Math.floor(ramp(.264,.76,u)*23):Math.floor((1-ramp(.257,.67,u))*23);
          for(let i=0;i<count;i++){
            const a=i*2.41,r=.595*sqrt(i/23);
            berryAt(pt(tray,[r*cos(a),-.038+.066*cos(i*5),r*sin(a)]),dry,i);
          }
          if(pick){
            const cycle=u<.5?0:1,phase=u-(cycle ? .68:.31);
            const source=fpoint(step,cycle)||position(.511-.493*cycle,3.042);
            const grip=ramp(-.128,-.022,phase)*(1-ramp(.143,.188,phase));
            const toward=ramp(-.177,-.022,phase),back=ramp(.002,.131,phase);
            const dest=pt(tray,[.16,.159,-.121]);
            const reach=mix(dest,source,toward*(1-back));
            const target=mix(position(1.312,1.66),reach,range(.015,.183,u));
            target[1]+=.328*sin(back*PI);
            touch(1,target,null,[-.74,-.51,.36],.211+.635*grip,'pinch',Y,.095);
            if(phase>=0&&phase<.17){
              const release=ramp(.131,.17,phase);
              berryAt(mix(target,dest,release),false,cycle,1.316);
            }
          }else{
            const bed=fpoint()||position(.68,2.346);
            const low=pt(tray,[.612,.179,-.02]);
            const sweep=.5-.5*cos(2*TAU*u);
            const target=mix(low,bed,sweep);
            target[1]+=.208*sin(sweep*PI);
            touch(1,target,null,[-.39,-1,.142],.39-.176*sweep,'flat');
            for(let j=0;j<14;j++){
              const phase=(u-.255-j*.028)/.191;
              if(phase<0||phase>1)continue;
              const p=mix(low,bed,dry?1-phase:phase);
              p[0]+=.149*cos(j*2.276);p[1]+=.171*sin(phase*PI);
              berryAt(p,dry,j+.53*phase);
            }
          }
        }
      }
      function carry(){
        // 常驻与啜饮沿用同一杯型、握把、初始位姿。先托稳杯底，杯沿再靠近镜头。
        const sip=step==='sip',sips=q.sips??3;
        const raise=sip?ramp(.061,.414,u)*(1-ramp(.627,.958,u)):0;
        const tilt=sip?ramp(.319,.521,u)*(1-ramp(.602,.824,u)):0;
        const drank=sip?ramp(.457,.684,u):0;
        const away=sip&&sips<=1?ramp(.773,1,u):0;
        const v=cupDef(family),k=shot ? .748:cap ? .939:iced ? .993:1.118;
        const stride=sin(tick*.5)*walk*(1-raise);
        const shoulder=.084*stride+.112*tremor;
        const x=min(hx*.281,1.117)+swayX+.058*stride;
        const y=1.615+.088*cos(tick)*walk+.041*tremor+swayY*.463;
        const p=position(lerp(x,.032,raise),y+.549*raise-.597*tilt-3.117*away,-.281-1.229*raise);
        const pitch=-(iced ? .326:.463)-.169*raise-.331*tilt+.028*stride;
        const f=orient(p,-.048+.021*stride+.037*tilt,pitch,.043*shoulder,1,k*(1+.317*raise));
        vessel(f);
        const total=max(1,q.maxSips||q.totalSips||3);
        const level=clamp((sips-drank)/total);
        if(level>.003)pourCup(f,.126+.874*level,.46+.54*level,true);
        cupEar(f,v);
        const rest=position(-min(2.793,hx*.611)-.093*stride,.876-.102*stride,.13);
        const wall=[iced?-.361:cap?-.392:-.416,iced?-.324:-.287,-.098];
        const support=pt(f,wall),r=Math.hypot(wall[0],wall[2]);
        const free=clamp(walk*.016+Number(iced)*.816)*(1-raise);
        const hand=mix(support,rest,free);
        touch(-1,hand,f,[-wall[0],r*(iced?.027:cap?1.288:.664),.098],lerp(.522,.123,free),
          free>.5?'loose':'support',null,0,free>.5?0:r);
      }
      function prepare(){
        if(step==='roastBeans'){
          const a=TAU*u*2.681,shake=sin(a*2);
          const bowl=orient(position(-.311+.157*shake,1.92-2.627*off+.104*sin(a),.131),
            .075*shake,-.541+.062*sin(a),.015*shake);
          paint('pan',bowl);
          hold(-1,bowl,[-1.373,-.043,0],[.161,.637,.822],.937,'wrap',[1,-.223,0],.089);
          const shift=ramp(.149,.887,u);
          const stages=['green','pale','gold','light','medium','dark'];
          for(let j=0;j<29;j++){
            const phase=j*2.4+a*.341,r=.658*sqrt(j/29);
            const toss=max(0,sin(phase+a*1.375));
            const pos=pt(bowl,[r*cos(phase),-.075+.121*toss*toss,r*sin(phase)]);
            const tint=stages[min(roast+3,Math.floor(shift*(roast+3)+.943*(j%9)/8+.037))];
            beanAt(pos,tint,phase,.894+.145*shift,-1.184+.641*toss);
          }
          const spoon=child(bowl,[.429*cos(a),.13,.381*sin(a)],rotation(.188+.173*sin(a),.199,.11));
          paint('spoon',spoon);
          hold(1,spoon,[1.159,0,0],[-.11,-.48,.855],.913,'wrap',X,.093);
          if(shift>.349)steamAt(pt(bowl,[.021,.177,0]),1.367,ramp(.349,.81,shift));
        }else{
          const a=TAU*2.925*ramp(.092,.871,u);
          const base=orient(position(-.659+.037*cos(a),1.557-2.486*off+.039*sin(a),.074),-.111,-.263,.013);
          paint('grinder',base);
          const arm=child(base,[0,.907,0],rotation(0,0,a));
          paint('crank',arm);
          restAgainst(-1,base,[-.358,-.168,-.134],-.0065,.522);
          // 手摇磨球钮绕立轴公转，掌心朝身体内侧，不随横臂自转。
          touch(1,pt(arm,[.801,.248,0]),base,[-1,.12,.424],.872,'wrap',Y,.137);
          for(let j=0;j<14;j++){
            const theta=j*2.4,r=.28*sqrt(j/14);
            const sink=ramp(.126+j*.031,.411+j*.031,u);
            if(sink>=1)continue;
            const p=pt(base,[r*cos(theta),.714-.155*sink,r*sin(theta)]);
            beanAt(p,['light','medium','dark'][roast],theta,.792*(1-.54*sink));
          }
          // 底部小窗显示粉粒，从细如砂糖到粗碎豆。
          if(u>.203){
            const drawer=child(base,[0,-.522,-.367],rotation(0,-1.552),.363*ramp(.206,.642,u));
            shape('ground/'+roast+'/'+grind,s=>grounds(s,roast,grind),drawer);
          }
        }
      }
      function machine(){
        // 持在手中的机件由自己的一条起落弧线主导。二次握持过渡会让掌骨离开手柄。
        ctx.pourTogether?.();
        const cafe=PP.COFFEE3D;
        const pin=name=>station&&cafe?.[name]?worldPoint(cafe[name](station)):null;
        if(step==='tamp'){
          const down=ramp(.135,.469,u)*(1-ramp(.583,.842,u));
          const settle=sin(PI*ramp(.417,.613,u));
          // 平端粉碗，向下压实。提起粉锤时碗沿留在胸前，避开口鼻和腕背相撞的高度。
          const base=orient(position(-.378,1.722-1.18*off-.088*down,.941),-.045,-.236+.082*down,0,-1,1.256);
          paint('filter',base);
          const top=child(base,[0,-.012-.048*down,0]);
          shape('ground/'+roast+'/'+grind,s=>grounds(s,roast,grind),top);
          hold(-1,base,[1.123,-.113,0],[.068,-.157,.943],.953,'wrap',[-1,0,0],.092);
          const press=child(base,[-.279*(1-down),.043+.471*(1-down)-.04*down,0],rotation(.139*(1-down),0,settle*.123));
          paint('tamper',press);
          hold(1,press,[0,.804,0],[1,.04,.75],.889,'wrap',Y,.093);
        }else if(step==='espresso'){
          const inlet=ramp(.019,.219,u),drop=1-inlet,pull=ramp(.859,1,u);
          // 从柜沿提起粉碗时，双嘴必须先越过右手小杯的杯沿。
          // 关水以后先往左退出粉碗，右手从另一侧接走杯子。让开长喙低头查看的中线。
          const at=[.016+.063*drop-.55*pull,.929-1.439*drop-.884*pull,.653+.153*drop+.193*pull];
          const filter=orient(at,.031*drop,-.16*drop,.11+.194*drop,-1,1.134);
          paint('filter',filter);
          const head=pin('head');
          if(head)ctx.station?.((pose,put)=>pressure(put,head,pose('filter'),
            ramp(.008,.197,u)*(1-ramp(.889,.993,u)),ramp(.174,.241,u)*(1-ramp(.825,.893,u))));
          hold(-1,filter,[1.123,-.113,0],[.068,-.157,.943],.953,'wrap',[-1,0,0],.092);
          const pad=mix([.434,-1.447,.615],add(at,[0,-1.213,0]),ramp(.021,.263,u));
          const end=mix(pad,[.772,-.562,.25],pull);
          const cup=orient(end,-.027*drop,.031*drop-.16*pull,.212,1,1.173);
          vessel(cup,'shot');
          hold(1,cup,normalCup.grip,[-1,.142,.889],.94,'wrap',normalCup.gripAxis,normalCup.gripRadius);
          const extract=ramp(.287,.823,u);
          const face=pourCup(cup,.879*pow(extract,.626),0,false,'shot');
          if(u>.245&&u<.824){
            const f=ramp(.245,.298,u),tail=ramp(.733,.824,u);
            for(const sign of [-1,1]){
              const a=pt(filter,[sign*.144,-.268,0]);
              const b=[a[0],face.p[1]+.008,a[2]];
              const end=mix(a,b,f);
              jet(mix(a,end,tail),end,'espresso');
              if(f>.94&&tail<.85){
                const k=.123+.042*sin(el*16+sign);
                shape('ripple',s=>rim(s,0,1,.087,brass,13),frame(b,ID,k));
              }
            }
          }
        }else{
          const wand=pin('wand')||position(.759,2.675);
          const swell=ramp(.238,.812,u),cycle=sin(TAU*u*2.691);
          const p=[.201+.039*cycle,-.069-.037*cycle,.247];
          const jug=orient(mix([.619,-1.598,.483],p,rise),.108+.051*cycle,-.296,.083,1,1.014);
          paint('pitcher',jug);
          const milk=frame(pt(jug,[0,.173+.122*swell,0]),ID,.331*jug.k);
          emit(pouringMilk(jug,u,milk),milk,'top/milk/'+roast);
          if(station&&wand)ctx.station?.((pose,put)=>wandArm(put,wand,pose('pitcher'),
            ramp(.015,.151,u)*(1-ramp(.881,.989,u)),ramp(.136,.221,u)*(1-ramp(.782,.887,u)),swell));
          hold(1,jug,jugHand,[-1,.24,.88],.915,'wrap',Y,.045);
          restAgainst(-1,jug,[-.2415,-.162,-.3099],-.0689,.536);
          if(u>.207&&u<.803){
            steamAt(milk.p,.953,range(.197,.333,u));
            for(let i=0;i<11;i++){
              const angle=i*2.4+u*7.6,r=sqrt(i/12)*.773;
              const p=pt(milk,[r*cos(angle),.047+.04*sin(21*u+i),r*sin(angle)]);
              const k=.022+.017*sin(i+u*14);
              shape('bubble',s=>oval(s,origin,[1,.819,1],ivory,0,7,4),frame(p,ID,k));
            }
          }
        }
      }
      function finish(){
        ctx.pourTogether?.();
        const drawing=step==='art',coneOn=step==='bloom'||step==='pour',bloom=step==='bloom';
        const pour=range(.094,.315,u),swell=ramp(.212,.852,u);
        const show=iced?ramp(.287,.822,u):1;
        const x=coneOn?-.94:-.782;
        // 放下时略靠向身体中线，留住手腕在杯腹下的空间。
        const y=(iced?1.465:coneOn?1.232:1.569)+.043*tremor-1.576*off;
        // 拉花时略向内斜，满杯后扶正。滤杯保持直立，左臂从靠身的四分之一圈承托。
        // 旧姿势把杯子后仰近四十度，袖口会穿过杯口，奶线也不可能落在奶面中央。
        const tilt=drawing?-.037-.097*pour*(1-ramp(.541,.92,u)):-.043;
        // 右手抬高奶缸时，左杯一并向前送。奶缸稍向前俯，壶嘴仍锁在拉花轨迹上。
        const advance=drawing?.201*ramp(.247,.435,u)*(1-ramp(.69,.793,u)):0;
        const f=orient(position(x+swayX+.172*off,y,drawing?.611+advance:.562),-.052+.081*pour,tilt,.018,1,cap ? .951:iced ? .882:1.112);
        // 奶缸从右方靠近。托杯手先把空着的杯耳转到远侧，提壶收线后才转回。
        const turn=drawing&&!iced?-4*TAU/30*range(.022,.188,u):0;
        vessel(turn?child(f,origin,rotation(0,0,turn)):f);
        const {point,slope}=cupDef(family).brew;
        restAgainst(-1,f,point,slope,.596);
        const fill=bloom ? .006:step==='pour' ? .211+.711*swell: .327+.644*swell;
        const face=pourCup(f,fill,drawing?swell:0,false,family,show);
        let target=pt(face,[0,.039,0]);
        const sketch=ramp(.377,.772,u);
        const phase=TAU*(coneOn?2.57:art==='heart'?1.974:4.671)*swell;
        if(coneOn){
          const dripper=child(f,[0,iced ? .797:rimY,0],rotation(0,.148));
          emit(model('cone',cone),dripper,'cone');
          const bed=child(dripper,[0,.411+.087*swell,0],ID,1.237);
          shape('ground/'+roast+'/'+grind,s=>grounds(s,roast,grind),bed);
          target=pt(bed,[.173*cos(phase),.043,.14*sin(phase)]);
          if(!iced)steamAt(target,.847,pour*.681);
        }else if(drawing){
          const side=art==='heart' ? .04:.228;
          target=pt(face,[side*sin(phase),.067,.364-.832*sketch]);
        }
        // 先提高奶缸融合浓缩，再贴近杯面作图，最后提缸收线。
        const low=range(.267,.486,u);
        // 高玻璃杯先让奶缸越过杯沿，再随水位上升把右肘放松。收尾不用抬臂追高。
        const gap=drawing ? (iced?.941-.352*ramp(.396,.677,u):.754)-(iced?.254:.128)*low:.531;
        const lipPoint=add(target,[.048,gap,.049]);
        const nozzle=drawing?lip:gooseneck;
        // 肘部自然外展，壶把朝工作台转。收笔时保留足以越过 V 槽的倾角，
        // 手腕不会向鼻尖卷回。第一与旁观视角都用这一根提把。
        const pitch=drawing?artPitch:-.214,roll=drawing?artRoll:.067;
        // 降低壶嘴画纹样，与继续倾倒奶缸是两件事。笔画收尾先提高手腕，再回正奶缸。
        const incline=drawing?artTilt(u):.51;
        const serving=drawing?artServe(u):pour;
        const align=lock(lipPoint,nozzle,incline,pitch,roll,drawing?1:.954);
        // 由右前方收拢壶嘴。刚举起时腕和壶沿之间留出完整袖宽。
        const resting=position(drawing?1.311:1.531,(drawing?1.82:1.473)-2.661*off,.551);
        const jug=orient(mix(resting,align.p,serving),drawing?angle(u):.06+.45*pour,pitch,roll,1,align.k);
        paint(drawing?'pitcher':'kettle',jug);
        if(drawing)emit(pouringMilk(jug,u),jug,'liquid/milk');
        hold(1,jug,drawing?jugHand:[.856,.112,0],[-1,.24,drawing?.172:.666],.904,'wrap',
          drawing?Y:[.011,.42,0],drawing?.045:.093);
        if(u>.247&&u<.764){
          const spout=pt(jug,nozzle),start=ramp(.247,.299,u),end=ramp(.712,.764,u);
          const dest=mix(spout,target,start);
          jet(mix(spout,dest,end),dest,drawing?'milk':'water',drawing&&low>.616);
          if(!iced&&!coneOn)steamAt(face.p,.667,swell);
        }
      }
    }
    return {render,accepts:(step,carrying)=>!!carrying||farm.has(step)||home.has(step)};
  };
})();
