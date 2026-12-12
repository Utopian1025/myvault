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
      colors('24656a 133e40 8ab4b4 f6ebd6 fff6e0 ebbe67 ad683c 63331f 9b5831 381c16 523630');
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
      const q=(u,v,w)=>[x+k*u,y+k*v,z+k*w];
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
    const rimY=.443,lip=[-.582,.481,0],jugHand=[.581,.045,-.041];
    const normalCup={r:.577,h:.443,grip:[.779,.016,-.048]};
    const capCup={r:.617,h:.414,grip:[.799,.042,-.041]};
    const tallCup={r:.423,h:.779,grip:[.311,-.181,-.184]};
    const cupDef=family=>family==='cap'?capCup:family==='ice'?tallCup:normalCup;
    function china(s,family){
      const cap=family==='cap',espresso=family==='shot',v=cupDef(family);
      const stripe=cap?walnut:espresso?gold:teal,glaze=espresso?teal:ivory;
      const foot=cap ? .287:.328,r=v.r,h=v.h;
      glazed(s,[[-.458,0,teal],[-.459,foot-.043,pine],[-.429,foot-.021,teal],[-.382,foot,glaze],
        [-.356,foot+.018,glaze],[-.317,foot+.079,glaze],[-.192,cap ? .527:.49,glaze],
        [.041,cap ? .594:.535,glaze],[h-.148,r-.013,glaze],[h-.088,r-.009,glaze],
        [h-.076,r-.008,stripe],[h-.019,r,stripe],[h,r,gold],[h+.012,r-.021,ivory],
        [h,r-.046,ivory],[h-.113,r-.054,ivory],[.071,r-.092,ivory],[-.174,.388,ivory],
        [-.289,.244,ivory],[-.312,0,ivory]],30);
      rim(s,-.392,foot,.014,gold,22);
      rim(s,h-.106,r-.012,.009,brass);
      rim(s,h-.027,r,.011,gold);
      const w=v.grip[0];
      const pts=[[r-.081,.248,0],[r+.021,.275,0],[w-.041,.283,0],[w+.037,.251,0],
        [w+.089,.167,0],[w+.092,.052,0],[w+.047,-.058,0],[w-.051,-.144,0],
        [r-.034,-.183,0],[r-.138,-.175,0]];
      handle(s,pts,[.081,.064,.061,.064,.069,.074,.074,.063,.058,.069],glaze);
      for(const j of [1,7]){
        const a=sub(pts[j+1],pts[j]);
        const x=unit(a),z=unit(cross(x,Z));
        ring(s,pts[j],.062,.014,gold,steel,12,[Z,z],5);
      }
      emblem(s,[0,.044,-r+(cap ? .021:.033)],espresso?gold:teal,cap ? .921:.932);
      if(!cap&&!espresso){
        // 两片墨绿色釉叶从杯脚向上舒展。
        for(const side of [-1,1]){
          const curve=arc(11,t=>{
            const a=side*(.249+.91*t),y=-.167+.254*t,R=.496+.052*t;
            return [sin(a)*R,y,-R*cos(a)];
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
        32,0,(p,a,i)=>[p[0],p[1]+(i>4&&i<12 ? .093*sin(4*a-i*.69)+.039*sin(8*a+i*.41):0),p[2]]);
      rim(s,.769,.421,.017,edge);
      for(const a of [-.844,-.714,.691]){
        const pts=arc(8,t=>{
          const y=-.531+t*(a===-.714 ? .879:1.223),r=.37+.052*t;
          return [sin(a)*r,y,-cos(a)*r];
        });
        tube(s,pts,a<-.8 ? .014:.007,edge,steel,5,false);
      }
      for(let i=0;i<11;i++){
        const a=sin(i*4.278),y=-.452+.11*i,r=.372+.055*i/11;
        oval(s,[sin(a)*r,y,-cos(a)*r],[.024,.031,.013],ice,steel,7,4);
      }
      emblem(s,[0,-.043,-.392],teal,.744);
    }
    // 圆角冰块的上表面带一道反光。
    function cube(s){
      const mint=rgb('#b2d9cd'),blue=rgb('#729d99');
      glazed(s,[[-.138,0,blue],[-.136,.123,blue],[-.115,.145,blue],[.11,.145,mint],[.139,.121,edge],[.139,0,mint]],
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
      const h=cap ? .142:.03, milk=rgb('fff4da'),caramel=rgb('dc9b5c');
      const at=(x,z,y=0)=>[x,.039+h*(1-x*x-z*z)+y,z];
      function heart(cx,cz,k,hue,y){
        const verts=[],N=36,m=s.vertex(at(cx,cz+.142*k,y),Y,hue,0);
        for(let j=0;j<N;j++){
          const a=TAU*j/N,x=cx+k*pow(sin(a),3),z=cz+k*(13*cos(a)-5*cos(2*a)-2*cos(3*a)-cos(4*a))/16;
          verts.push(s.vertex(at(x,z,y),Y,hue,0));
        }
        for(let j=0;j<N;j++)s.I.push(m,verts[j],verts[(j+1)%N]);
      }
      function stroke(fn,radius,hue,lift,n=15){
        const pts=arc(n,t=>{const [x,z]=fn(t);return at(x,z,lift);});
        const widths=pts.map((p,i)=>radius*max(.012,pow(max(0,sin(PI*i/(n-1))),.633)));
        tube(s,pts,widths,hue,0,5,false);
      }
      if(name==='heart'){
        heart(0,.092,cap ? .696:.709,cap?rgb('9f5227'):ivory,.029);
        heart(0,.142,.582,cap?milk:caramel,.054);
        heart(0,.173,.474,cap?ivory:milk,.073);
        for(const i of [-1,1])stroke(t=>[i*(.424+.383*sin(t*PI)),.507-t*.977],.029,milk,.006);
        stroke(t=>[.011*sin(t*7),.663-1.374*t],.023,ivory,.066);
      }else{
        const fern=name==='leaf';
        for(const sign of [-1,1])for(let j=0;j<(fern?5:4);j++){
          const span=fern ? .6-.037*j-.017*j*j:.742-.125*j;
          const low=fern?-.592+.195*j:-.432+.207*j;
          const h=fern ? .381:.46;
          stroke(t=>[sign*(.019+span*(fern?pow(t,.818):sin(t*1.937))),
            low+t*h-(fern ? .111:.249)*sin(t*PI)],fern ? .071:.089,j%2?ivory:milk,.018+.004*j,11);
        }
        heart(0,.564,fern ? .169:.227,milk,.046);
        stroke(t=>[.043*sin(7*t),-.747+1.434*t],.037,milk,.042);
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
      line(s,[.276,-.087,0],[.519,-.101,0],.074,steelBlue,steel,9);
      line(s,[.466,-.101,0],[1.253,-.123,0],[.088,.117],walnut,0,11);
      for(const x of [.496,.562,1.174])line(s,[x-.021,-.114,0],[x+.021,-.114,0],x>.7 ? .118:.092,brass,steel);
      oval(s,[1.231,-.116,0],[.082,.116,.112],wood,0,10,6);
    }
    function tamper(s){
      glazed(s,[[0,0,steelBlue],[0,.26,steelBlue],[.036,.28,edge],[.114,.277,steelBlue],
        [.147,.251,gold],[.156,.129,copper],[.218,.083,walnut],[.315,.106,walnut],
        [.399,.184,wood],[.502,.208,walnut],[.579,.163,wood],[.597,.099,gold],[.605,0,copper]],18);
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
    function pitcher(s){
      // 左侧 V 形壶嘴由杯沿连续拉出，出水点使用同一个 lip。
      glazed(s,[[-.476,0,dark],[-.475,.332,dark],[-.421,.386,steelBlue],[-.29,.394,edge],
        [.073,.369,steelBlue],[.243,.342,water],[.381,.357,steelBlue],[.443,.371,edge],
        [.461,.365,edge],[.433,.332,steelBlue],[.129,.313,dark],[.11,0,dark]],28,steel,
        (p,a,i)=>{
          const k=pow(max(0,-cos(a)),29)*ramp(.102,.446,p[1]);
          return [p[0]-.213*k,p[1]+.021*k,p[2]];
        });
      const arcPoints=[[.266,.31,0],[.571,.335,0],[.617,.292,0],[.604,-.123,0],[.512,-.227,0],[.312,-.237,0]];
      handle(s,arcPoints,.045,steelBlue,steel,8);
      rim(s,-.414,.389,.011,gold,19);
      for(let j=0;j<4;j++)line(s,[-.069,-.106+.072*j,-.389],[j%2 ? .061:.014,-.106+.072*j,-.389],.009,ivory,0,5,false);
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
      handle(s,[[.411,.535,0],[.628,.553,0],[.686,.494,0],[.678,.34,0],[.31,.173,0]],.044,teal);
    }
    const parts={sprout,pickingTray,sack,cube,pan,spoon,grinder,crank,filter,tamper,pitcher,kettle,cone};
    const beanTint={green:beanGreen,pale:rgb('#bea557'),gold:rgb('#c5853c'),
      light:roasts[0],medium:roasts[1],dark:roasts[2]};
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
      const shape=(key,fn,f)=>emit(model(key,fn),f);
      const paint=(name,f)=>shape(name,parts[name],f);
      const holdL=(p,grip=.817,roll=-1.267,k=.921,turn=.49)=>held(-1,p,turn,.762,roll,grip,k,.659);
      const holdR=(p,grip=.883,roll=-1.196,k=.979,turn=.412)=>held(1,p,turn,.82,roll,grip,k,.584);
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
            const p=[.212*cos(a),y+.017+bob+.714*(1-j),.21*sin(a)];
            paint('cube',child(f,p,rotation(.15*i,.14+.016*i,a),j*(.798+.025*i)*sqrt(fresh)));
          }
        }else if(warm)steamAt(face.p,f.k,clamp(level+.351)*fresh);
        return face;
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
          holdR(cover,.887-.545*release,-1.163+.341*release,.938,.553);
          const left=mix(pt(sprig,[-.176,-.258,-.023]),fpoint(step,1)||position(-.618,2.476),lift);
          holdL(add(left,[-.271*release,-.12*release,0]),.736-.517*release,-1.308+.842*release,.923,.514);
        }else if(step==='cturn'){
          const sweep=cos(u*TAU*2);
          const grip=fpoint()||position(.22+.961*sweep,2.468+.346*sin(2*TAU*u));
          holdR(grip,.954,-1.091+.132*sweep,.851,.523-.186*sweep);
          const edge=fpoint(step,1)||position(-1.676,2.018);
          held(-1,edge,.388,.66,-.548,.418-.045*sweep,.913,.564);
        }else if(step==='chull'){
          const phase=PI/2+TAU*2*ramp(.155,.845,u);
          const crank=fpoint()||position(.576+.547*cos(phase),2.416+.547*sin(phase));
          const catchAt=fpoint(step,1)||position(-1.066,1.632);
          const pouch=orient(mix(position(-X0,-.911),add(catchAt,[0,-.448,0]),rise),-.047,-.192,.136);
          paint('sack',pouch);
          holdL(pt(pouch,[-.271,-.104,-.059]));
          holdR(crank,.938,-1.196+.239*cos(phase),.872,.497-.237*cos(phase));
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
          holdL(pt(tray,[-.581,-.127,-.094]),.743,-1.219,.947);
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
            holdR(target,.211+.635*grip,-.716-.548*grip,.873,.632);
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
            holdR(target,.541-.228*sweep,-.841,.874,.663);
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
        const handle=pt(f,v.grip);
        holdR(handle,iced ? .612:.911,-1.418+.189*tilt,.987+.087*raise,.411+.132*raise);
        const rest=position(-min(2.793,hx*.611)-.093*stride,.876-.102*stride,.13);
        const support=pt(f,[iced?-.281:-.342,iced?-.324:-.287,-.098]);
        const free=clamp(walk*.016+Number(iced)*.816)*(1-raise);
        const hand=mix(support,rest,free);
        holdL(hand,lerp(.522,.123,free),lerp(-1.983,-.643,free),.954+.103*raise,.661+.081*tilt);
      }
      function prepare(){
        if(step==='roastBeans'){
          const a=TAU*u*2.681,shake=sin(a*2);
          const bowl=orient(position(-.311+.157*shake,1.92-2.627*off+.104*sin(a),.131),
            .075*shake,-.541+.062*sin(a),.015*shake);
          paint('pan',bowl);
          holdL(pt(bowl,[-1.373,-.018,-.036]),.937,-1.171,.919,.372);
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
          holdR(pt(spoon,[1.159,.021,-.016]),.913,-1.213,.955,.574);
          if(shift>.349)steamAt(pt(bowl,[.021,.177,0]),1.367,ramp(.349,.81,shift));
        }else{
          const a=TAU*2.925*ramp(.092,.871,u);
          const base=orient(position(-.659+.037*cos(a),1.557-2.486*off+.039*sin(a),.074),-.111,-.263,.013);
          paint('grinder',base);
          const arm=child(base,[0,.907,0],rotation(0,0,a));
          paint('crank',arm);
          holdL(pt(base,[-.329,-.168,-.134]),.882,-1.198,.943,.577);
          holdR(pt(arm,[.801,.264,-.018]),.851,-.944-.154*cos(a),.887,.681-.207*cos(a));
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
        const cafe=PP.COFFEE3D;
        const pin=name=>station&&cafe?.[name]?worldPoint(cafe[name](station)):null;
        if(step==='tamp'){
          const down=ramp(.135,.469,u)*(1-ramp(.583,.842,u));
          const settle=sin(PI*ramp(.417,.613,u));
          const base=orient(position(-.378,1.62-2.078*off-.074*down,.103),-.084,-.436+.157*down,0,-1,1.231);
          paint('filter',base);
          const top=child(base,[0,-.012-.048*down,0]);
          shape('ground/'+roast+'/'+grind,s=>grounds(s,roast,grind),top);
          holdL(pt(base,[.899,-.082,-.028]),.953,-1.231,.955,.318);
          const press=child(base,[0,.042+.84*(1-down)-.051*down,0],rotation(0,0,settle*.41));
          paint('tamper',press);
          holdR(pt(press,[-.144,.429,.041]),.971,-1.553+.117*settle,.958,.697);
        }else if(step==='espresso'){
          const head=pin('head')||position(-.791,3.601);
          const tray=pin('tray')||position(-.791,2.114);
          const span=max(.825,min(2.172,head[1]-tray[1]));
          const insert=ramp(.022,.221,u),drop=1-insert;
          const pull=ramp(.824,1,u);
          const filter=orient(add(head,[.372*drop,.054-3.56*drop,.122*drop]),
            .071*drop,.051-.206*drop,.982*drop-.258*insert,-1,span*.761);
          paint('filter',filter);
          holdL(pt(filter,[.893,-.104,-.014]),.914,-1.212,.883,.376);
          const pad=add(tray,[0,-.015,0]);
          const base=mix(position(.996,-.851),pad,ramp(.022,.248,u));
          const end=mix(base,position(.206,1.286-.792*pull,-.384),pull);
          const cup=lock(end,[0,-.464,0],-.028,-.344-.196*pull,.032,span*.676);
          vessel(cup,'shot');
          holdR(pt(cup,normalCup.grip),.875,-1.361,.882,.72);
          const extract=ramp(.287,.823,u);
          const face=pourCup(cup,.879*pow(extract,.626),0,false,'shot');
          if(u>.245&&u<.824){
            const f=ramp(.245,.298,u),tail=ramp(.733,.824,u);
            for(const sign of [-1,1]){
              const a=pt(filter,[sign*.144,-.268,0]);
              const b=[a[0],face.p[1]+.021,face.p[2]];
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
          const p=add(wand,[-.124+.039*cycle,-.304-.037*cycle,0]);
          const jug=orient(mix(position(.724,-.696),p,rise),.14+.051*cycle,-.489,.083,1,1.014);
          paint('pitcher',jug);
          const milk=surface(jug,.173+.191*swell,.331,'milk');
          // 机器先于手部绘制。末端位于缸口前侧时补回这一小段，让蒸汽针插入奶面。
          if(station&&cafe?.point&&rise>.688){
            const a=worldPoint(cafe.point(station,.651,.507,4.913));
            if(a){
              const end=near(mix(a,wand,ramp(.688,.921,rise)),-.273);
              const d=sub(end,a),axis=unit(d),b=unit(cross(Z,axis));
              const tip=frame(a,[...axis,...b,...cross(axis,b)]);
              tip.sx=Math.hypot(...d);
              shape('wandTip',s=>{
                line(s,origin,X,.061,steelBlue,steel,9,false);
                line(s,[.686,0,0],X,[.077,.064],dark,steel,10);
              },tip);
            }
          }
          held(1,pt(jug,jugHand),.142,.588,-1.039,.915,.937,.446);
          holdL(pt(jug,[-.246,-.295,-.099]),.541,-1.784,.914,.796);
          if(u>.173&&u<.884){
            steamAt(milk.p,.953,range(.104,.346,u));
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
        const drawing=step==='art',coneOn=step==='bloom'||step==='pour',bloom=step==='bloom';
        const pour=range(.094,.315,u),swell=ramp(.212,.852,u);
        const show=iced?ramp(.287,.822,u):1;
        const x=coneOn?-.94:-.782;
        const y=(iced?1.465:coneOn?1.232:1.569)+.043*tremor-2.631*off;
        const f=orient(position(x+swayX,y,.037),-.094+.133*pour,-(iced ? .32:.566)-.116*pour,.018,1,cap ? .951:iced ? .882:1.112);
        vessel(f);
        holdL(pt(f,[iced?-.313:-.451,-.232,-.138]),.647,-1.513,.939,.465);
        const fill=bloom ? .006:step==='pour' ? .211+.711*swell: .327+.644*swell;
        const face=pourCup(f,fill,drawing?swell:0,false,family,show);
        let target=pt(face,[0,.039,0]);
        const sketch=ramp(.377,.772,u);
        const phase=TAU*(coneOn?2.57:art==='heart'?1.974:4.671)*swell;
        if(coneOn){
          const dripper=child(f,[0,iced ? .797:rimY,0],rotation(0,.148));
          paint('cone',dripper);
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
        const gap=drawing ? .541-.366*low:.531;
        const lipPoint=add(target,[.048,gap,.049]);
        const nozzle=drawing?lip:gooseneck;
        const align=lock(lipPoint,nozzle,drawing ? .987+.189*low:.51,-.156,.067,drawing?1:.954);
        const jug=orient(mix(position(1.531,1.473-2.661*off),align.p,pour),.06+(drawing ? .927+.189*low:.45)*pour,-.156,.067,1,align.k);
        paint(drawing?'pitcher':'kettle',jug);
        if(drawing)surface(jug,.31-.131*swell,.321,'milk');
        holdR(pt(jug,drawing?jugHand:[.849,.112,-.031]),.904,-1.155,.944,.528);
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
