/* 手工器物的小型网格。和咖啡角共用玩家的物种骨架，手与物的接点使用同一局部坐标。 */
(() => {
  'use strict';
  const PP=window.PP;
  const pierMug={size:.66,handle:[-.983,.035,0],wire:.069,nap:.003};
  const {sin,cos,abs,min,max,sqrt,PI}=Math;
  const clamp=x=>max(0,min(1,x));
  const ramp=(a,b,x)=>{const d=clamp((x-a)/(b-a));return d*d*(3-2*d);};
  // 取 142 的杯内壁截面，计算液面在重力下切出的面积。只在拿杯、倒水
  // 和抿杯时求解。三条刻线等量，每一口 80 毫升；水少时需把杯底抬得更高。
  const cupSize=y=>y<-.25?.4+.028*clamp((y+.36)/.11):y<.34?.428+.039*(y+.25)/.59:.467+.003*clamp((y-.34)/.093);
  // 水平刻度按内腔截锥体积等分。杯壁微微外张，三道八十毫升的间距应逐渐变短。
  const cupSides=44;
  function capacityTo(y){
    const bell=(l,h)=>{const a=cupSize(l),b=cupSize(h);return (h-l)*(a*a+a*b+b*b);};
    return y<-.25?bell(-.36,y):bell(-.36,-.25)+bell(-.25,y);
  }
  const gauges=[1,2,3].map(n=>{
    let lo=-.36,hi=.331;
    for(let j=0;j<16;j++){
      const y=(lo+hi)*.5;
      if(3*capacityTo(y)<n*capacityTo(.331))lo=y;else hi=y;
    }
    return hi;
  });
  const bands=Array.from({length:40},(_,i)=>{
    const y=-.36+(i+.5)*.786/40,r=cupSize(y);
    return [y,r,r*r];
  });
  function heldVolume(level,tan){
    let sum=0;
    for(let i=0;i<bands.length;i++){
      const b=bands[i],v=(level-b[0])/(tan*b[1]);
      if(v>=1)sum+=b[2]*PI;
      else if(v> -1)sum+=b[2]*(Math.acos(-v)+v*Math.sqrt(1-v*v));
    }
    return sum;
  }
  const heldDose=heldVolume(.331,.024)/3;
  const tipAngle=[0,1,2,3].map(q=>{
    let low=0,high=1.325;
    for(let k=0;k<13;k++){
      const a=(low+high)*.5,tan=Math.tan(a);
      if(heldVolume(.425-.47*tan,tan)>q*heldDose)low=a;else high=a;
    }
    return high;
  });
  // 一口从举杯到落杯始终沿用举杯前的水量，吞咽扣账时保持手腕连续。
  const sinkAngle=h=>{
    const before=h.amount+Number(!!h.contact);
    const ease=h.state==='sip'?ramp(.264,.652,h.time)*(1-ramp(.845,1.19,h.time)):0;
    return .047+(tipAngle[min(3,max(1,before))]-.047)*ease;
  };
  function kitchenSurface(cup,water){
    const r=cup.r;
    const twist=Math.atan2(r[1],r[7]),tan=Math.hypot(r[1],r[7])/r[4],tilt=Math.atan(tan);
    let low=-.359-.4*tan,high=.426-.47*tan;
    for(let k=0;k<12;k++){
      const y=(high+low)*.5;
      if(heldVolume(y,tan)>water*heldDose)high=y;else low=y;
    }
    return {level:high,tilt,twist};
  }
  PP.HEARTH_HANDS=({Shape,loft,line,oval,tube,ring,clay,rgb,rotation,frame,orient,pt,child,cross,unit,
      add,sub,mul,mix,clamp,lerp,ramp,steel,cloth,origin,X,Y,Z,ID})=>{
    const {sin,cos,PI,min,max}=Math, tau=2*PI;
    const [milk,cream,honey,gold,russet,moss,jade,lichen,blue,lake,ice,ink,straw,brick]=
      'fff3cf e7c984 ba7440 f8cf75 693631 194947 26817c 9bbf86 207a8a 55bfc0 c7ffff 36344e f1b75a a84b38'.split(' ').map(rgb);
    const cache=new Map();
    let supper;
    function mesh(key,builder){
      if(!cache.has(key)){const s=new Shape();builder(s);cache.set(key,s.done());}
      return cache.get(key);
    }
    const bead=(s,p,r,c)=>oval(s,p,[r,r,r],c,0,7,4);
    function daisy(s,x,y,z,size,c=milk){
      for(let i=0;i<5;i++){
        const a=i*tau/5+.25;
        oval(s,[x+size*.53*cos(a),y+size*.53*sin(a),z],[.5*size,.253*size,.14*size],c,0,6,4,a);
      }
      bead(s,[x,y,z+(z>0?.014:-.014)],size*.26,straw);
    }
    const cupEar=(i,j,a)=>clay.wash(clay.white,clay.sage,a,i,i<2||i>8?.74:.28);
    function mug(s,dock=false){
      loft(s,[[-.47,0],[-.47,.38],[-.425,.45],[-.32,.476],[.24,.508],[.37,.524],[.43,.515],[.433,.47],[.34,.467],[-.25,.428],[-.36,.4],[-.36,0]],
        cupSides,(p,a,i)=>i>6?clay.wash(clay.white,clay.ash,a,i,i<9?.27:.85):
          i<2?clay.bisque:i===2?clay.ink:i<=4?clay.wash(clay.celadon,clay.sage,a,i,i===3?.38:.95):
          clay.wash(clay.ash,clay.white,a,i));
      if(dock){
        // 三趾都落在直段。耳根止于两层珐琅之间，不能从白釉内壁露出一个尖角。
        const [x,y]=pierMug.handle,w=pierMug.wire;
        tube(s,[[-.491,.296,0],[-.762,.357,0],[-.865,.359,0],[x,y+.309,0],[x,y+.241,0],[x,y-.241,0],[x,y-.309,0],
          [-.87,-.301,0],[-.743,-.321,0],[-.463,-.26,0]],[.06,.059,.054,.056,w,w,.056,.053,.059,.058],cupEar,0,12);
      }else{
        // 杯耳中段给三指留直线，弯头在指外回折。上下接头埋进釉层。
        tube(s,[[-.489,.287,0],[-.642,.331,0],[-.758,.367,0],[-.84,.327,0],
          [-.871,.279,0],[-.871,.225,0],[-.871,-.218,0],[-.871,-.298,0],[-.826,-.35,0],
          [-.757,-.413,0],[-.618,-.378,0],[-.454,-.287,0]],
          [.044,.045,.046,.053,.061,.064,.064,.047,.048,.052,.05,.054],cupEar,0,12);
      }
      // 口沿的白釉卷回内壁，杯把两侧可看见一笔青绛釉渐淡。
      for(const [y,r,w,a,b] of [[-.41,.445,.011,clay.iron,clay.bisque],[-.314,.468,.01,clay.ink,clay.celadon],
        [.292,.507,.011,clay.celadon,clay.sage],[.417,.5,.029,clay.white,clay.ash]])
        ring(s,[0,y,0],r,w,clay.edge(a,b,y>.4?cupSides:28,y),0,y>.4?cupSides:28);
      for(const side of [-1,1]){
        // 正面的常春藤烧进釉层。靠手一侧保持平整，避免掌根横跨高浮雕。
        tube(s,[[.012*side,-.144,.494],[.176*side,-.087,.464],[.294*side,.097,.408]],.014,clay.ink,0,7);
        oval(s,[.19*side,.018,.463],[.037,.102,.021],clay.sage,0,8,5,.36*side);
        oval(s,[.294*side,-.073,.399],[.082,.032,.026],clay.ash,0,8,5,.29*side);
      }
      daisy(s,0,.009,.503,.131,clay.white);
      // 沿内壁逐段施一笔窄釉。两边收锋，近看不出现横穿杯壁的圆棍。
      // 码头杯仍依泵的液位刻度，茶台和水槽按杯的真实容量。
      const segment=tau/cupSides;
      for(let i=0;i<3;i++){
        const level=dock?-.081+i*.206:gauges[i];
        const stroke=mix(clay.ink,clay.iron,.46+.097*i);
        const span=.077+.024*i;
        let last;
        for(let j=-4;j<=4;j++){
          const k=j/4,a=k*span;
          const w=(.0078+.00086*i)*(.24+.76*sqrt(1-k*k))*(1+.157*k);
          const pair=[];
          for(const edge of [-1,1]){
            const y=level+w*edge+.0014*k;
            const r=cupSize(y)*cos(segment*.5)/cos(abs(a)-segment*.5)-.00135;
            const ink=mix(stroke,clay.white,.074*abs(k)+.114*(edge+1));
            pair.push(s.vertex([r*sin(a),y,r*cos(a)],unit([-sin(a),.066,-cos(a)]),ink,0));
          }
          if(last)s.I.push(last[0],last[1],pair[1],pair[1],pair[0],last[0]);
          last=pair;
        }
      }
    }
    // 水面由重力和杯内壁相交得到。手腕倾斜后，近侧贴杯唇，远侧落到杯底时截短。
    // 注水时与码头水柱采用同一液位，不会隔着杯壁再叠一个椭球。
    const glazed=rgb('76b0b3'),rimLight=rgb('fff3d7'),depth=rgb('4e7885');
    const teaLight=rgb('ffebb5'),teaDepth=rgb('784122'),teaEarly=rgb('ceab59'),teaLate=rgb('aa622d');
    function cupWater(liquid,tilt,twist,sip=0,home=null,brew=null,t=0){
      const s=new Shape(),tan=Math.tan(tilt),n=[sin(twist)*sin(tilt),cos(tilt),cos(twist)*sin(tilt)];
      const edge=.426-.47*tan;
      const level=home?home.level:min(edge,lerp(-.287+.206*liquid,edge,ramp(.91,.996,sip)));
      const mid=brew==null?(home?glazed:lake):mix(teaEarly,teaLate,brew);
      const shine=brew==null?(home?rimLight:ice):teaLight,deep=brew==null?(home?depth:blue):teaDepth;
      // 杯中是室内天光、杯壁暖色反射与弯月面。让亮弧顺着水线走，中心不发白。
      const ripple=.104*sin(2.77*t)+.183*sin(tilt*3-.14),phase=.674+ripple;
      const response=brew==null?1:.813;
      // 最后一口会露出杯底，湿面退到侧壁后，取仍浸在水中的一点作扇心。
      const shift=home&&level<-.31&&tan>1e-6?min(.396,(-.31-level)/tan):0;
      const ox=-sin(twist)*shift,oz=-cos(twist)*shift,center=level+tan*shift;
      s.vertex([ox,center,oz],n,mix(mid,deep,.241),0);
      const arcBase=1+cupSides*2,mirror=arcBase+cupSides;
      for(let i=0;i<cupSides;i++){
        const a=tau*i/cupSides,d=sin(a+twist)*tan;
        let r=.46;
        if(shift){
          const dot=ox*cos(a)+oz*sin(a);
          let lo=0,hi=d>0?min(.881,(center+.359)/d):.881;
          for(let j=0;j<13;j++){
            const z=(lo+hi)*.5,wall=cupSize(center-d*z);
            if(shift*shift+z*(z+2*dot)<wall*wall)lo=z;else hi=z;
          }
          r=lo;
        }else{
          for(let j=0;j<5;j++)r=cupSize(center-d*r);
          if(center-d*r<-.359)r=(center+.359)/d;
        }
        const glint=max(0,cos(a-phase))**16,lit=max(0,cos(a+2.291+ripple*.73))**28;
        const x=r*cos(a),z=r*sin(a),next=(i+1)%cupSides,j=1+2*i,k=1+2*next,m=arcBase+i,o=arcBase+next;
        s.vertex([ox+x*.953,center-d*r*.953,oz+z*.953],n,mix(mid,shine,.092+response*(.523*glint+.704*lit)),0);
        s.vertex([ox+x,center-d*r,oz+z],n,mix(mid,shine,.389+response*(.586*glint+.481*lit)),0);
        const b=mirror+i,c=mirror+next;
        s.I.push(0,c,b,b,c,o,b,o,m,m,o,k,m,k,j,j,k,k+1,j,k+1,j+1);
      }
      // 先保留茶叶取样的中心及杯缘每一对边界点。内圈只在杯中扇面上分光，不上浮、不改容量。
      for(let i=0;i<cupSides;i++){
        const j=3*(2+2*i),a=tau*i/cupSides;
        const z=.762+.049*sin(3*a+ripple)+.028*cos(5*a+2*ripple);
        const sparkle=.643*max(0,cos(a-phase-.137))**14+.308*max(0,cos(a+2.176+ripple))**17;
        const base=mix(mid,deep,.122+.106*sin(a+ripple));
        s.vertex([ox+z*(s.P[j]-ox),center+z*(s.P[j+1]-center),oz+z*(s.P[j+2]-oz)],n,mix(base,shine,response*sparkle),0);
      }
      for(let i=0;i<cupSides;i++){
        const j=3*(arcBase+i),a=tau*i/cupSides,v=.929+.047*sin(3*a-ripple);
        const coat=mix(mid,deep,.225+.18*sin(a+2*ripple));
        s.vertex([ox+v*(s.P[j]-ox),center+v*(s.P[j+1]-center),oz+v*(s.P[j+2]-oz)],n,coat,0);
      }
      return s.done();
    }
    const pierLevels=[];
    const tip=[-1.157,.575,0];
    function jug(s){
      loft(s,[[-.71,0],[-.71,.44],[-.62,.53],[-.41,.643],[-.16,.686],[.066,.64],[.28,.48],[.392,.322],[.58,.302],[.629,.36],[.705,.36],[.715,.309],[.48,.278],[.45,0]],
        28,(p,a,i)=>i===9?clay.ash:i===10?clay.celadon:i>10?clay.ink:i<2?clay.bisque:
          i===2?clay.celadon:i<7?clay.wash(clay.white,clay.sage,a,i,.37):clay.wash(clay.ink,clay.celadon,a,i,.88));
      // 釉把沿右掌竖起，外拱两端绕过虎口和末指。留出倾水时的袖笼空间。
      tube(s,[[.283,.406,0],[.62,.456,0],[1.03,.445,0],[1.133,.382,0],[1.133,.27,0],
        [1.133,-.255,0],[1.133,-.338,0],[1.028,-.449,0],[.761,-.44,0],[.608,-.295,0]],.083,(i,j,b)=>clay.wash(clay.celadon,clay.ash,b,i,.62),0,12);
      tube(s,[[-.44,-.155,0],[-.72,-.068,0],[-.847,.062,0],[-.945,.385,0],tip],[.214,.178,.152,.108,.118],(i,j,b)=>clay.wash(clay.white,clay.sage,b,i,.14+.135*i),0,12);
      line(s,[-1.085,.505,0],tip,.135,clay.celadon,0,10);bead(s,[-1.186,.592,0],.088,clay.ink);
      for(const [y,r,w] of [[.388,.335,.02],[-.485,.609,.032],[.63,.371,.028]])
        ring(s,[0,y,0],r,w,clay.edge(y<0?clay.celadon:clay.ink,clay.sage,28,y),0,28);
      // 壶盖压住壶口，倾斜时水只从壶嘴流出。盖钮和腹部卷叶沿用水槽的釉色。
      const glaze=clay.celadon;
      loft(s,[[.644,.282],[.704,.321],[.727,.344],[.759,.277],[.81,.113],[.814,0]],22,
        (p,a,i)=>i<2?clay.ink:i===2?clay.ash:clay.wash(glaze,clay.ash,a,i,.8));
      ring(s,[0,.758,0],.264,.012,milk,0,22);
      line(s,[0,.797,0],[0,.846,0],.061,clay.celadon,0,9);
      oval(s,[0,.863,0],[.096,.047,.096],clay.ink,0,12,6);
      const vine=[];
      for(let i=-8;i<=8;i++){
        const a=i*.114,h=-.129+.064*cos(a*5);
        const r=.691-.159*(h+.16);
        vine.push([r*sin(a),h,-r*cos(a)]);
      }
      tube(s,vine,.012,glaze,0,5);
      for(let i=-2;i<=2;i++){
        const a=i*.331,h=-.129+.064*cos(a*5),r=.683-.16*(h+.16);
        oval(s,[r*sin(a),h,-r*cos(a)],[.069,.046,.031],clay.celadon,0,8,4,a*.6);
        const sign=i%2?-1:1;
        for(const d of [-1,1]){
          const y=h+.103*d*sign,v=a+.075*d;
          const radius=y<-.16?.693+.176*(y+.16):.693-.206*(y+.16);
          oval(s,[radius*sin(v),y,-radius*cos(v)],[.046,.113,.027],d<0?glaze:clay.ink,0,8,4,.436*sign);
        }
      }
    }

    const kiln=PP.COFFEE3D?.kettle||{};
    const copper=rgb(kiln.body||'ac6040'),hazel=rgb(kiln.old||'774632'),bark=rgb(kiln.bark||'503629');
    const lip=rgb(kiln.lip||'ad7147'),hem=rgb(kiln.hem||'91523c'),wear=rgb(kiln.wear||'b16f4b');
    const leafLight=rgb('c2c078'),leafShade=rgb('637947');
    function brewpot(s){
      // 与茶水间的铜壶同样的扁腹、提梁和木旋钮。壶嘴末端接水柱。
      loft(s,[[-.534,0],[-.534,.423],[-.512,.496],[-.407,.617],[-.308,.679],[-.114,.705],
        [.122,.66],[.298,.568],[.365,.454],[.382,.328],[.392,.282],[.408,0]],28,
        (p,a,i)=>i<3?hazel:i<6?clay.wash(copper,hem,a,i,.51):clay.wash(copper,wear,a,i),steel);
      for(const [y,r,w,col] of [[-.478,.546,.031,hazel],[-.155,.702,.032,hem],[-.103,.705,.015,wear],[.36,.459,.022,hem],[.42,.407,.042,lip]])
        ring(s,[0,y,0],r,w,clay.edge(col,copper,28,y),steel,28);
      loft(s,[[.408,.405],[.481,.363],[.55,.223],[.555,.065],[.557,0]],24,(p,a,i)=>i===0?hem:clay.wash(copper,wear,a,i,.56),steel);
      line(s,[0,.525,0],[0,.633,0],.069,bark,0,10);
      oval(s,[0,.666,0],[.136,.076,.136],bark,0,12,6);
      for(const d of [-1,1]){
        line(s,[0,.061,d*.615],[0,.061,d*.788],.087,bark,steel,10);
        bead(s,[0,.064,d*.782],.094,wear);
      }
      tube(s,[[-.491,-.117,0],[-.76,-.065,0],[-.881,.053,0],[-.948,.296,0],[-1.009,.478,0],tip],
        [.217,.177,.137,.119,.101,.117],copper,steel,13);
      line(s,[-1.105,.542,0],tip,.127,lip,steel,12);
      line(s,tip,[-1.17,.58,0],.083,bark,0,11);
      // 腹部细钢印，随提壶倾斜。
      for(let j=-2;j<=2;j++){
        const a=j*.275;
        oval(s,[.671*sin(a),.094,-.67*cos(a)],[.035,j===0?.101:.069,.037],hazel,steel,7,4,-a);
      }
    }
    // 木筒包住横梁。端部铜箍位于三指外，侧杆在指缝以外才开始向下弯。
    const bailHeight=1.689,bailRadius=.082;
    function bail(s){
      const h=bailHeight,arc=[];
      for(const d of [-1,1]){
        const side=[[0,0,d*.788],[0,.39,d*.816],[0,.74,d*.759],[0,h-.126,d*.674],
          [0,h-.034,d*.576],[0,h,d*.487],[0,h,d*.415]];
        arc.push(...(d>0?side.reverse():side));
      }
      tube(s,arc,.047,bark,steel,12);
      line(s,[0,h,-.492],[0,h,.492],bailRadius,bark,0,14);
      for(const d of [-1,1])line(s,[0,h,.426*d],[0,h,.492*d],bailRadius+.009,lip,steel,12);
    }
    // 茶台下面是一块抽出的铜包边木托。取壶先沿台板送到近侧，放回则走反程。
    // 用骨架解算完的壶对接桌面，身高或朝向不同也不再从脚边升起第二把壶。
    function service(station,worldPoint,scale,lower,release){
      const C=PP.COFFEE3D,st=station&&C?.station?.({do:'coffee',it:PP.FORT?.CAFE});
      if(!st||!scale)return;
      const {x,y,floor,size,swivel}=C.teaRest;
      const rest=worldPoint(C.point(st,x,y,floor));
      if(!rest||Math.hypot(...rest)*scale>8)return;
      const edge=worldPoint(C.point(st,x+1,y,floor)),axis=unit(sub(edge,rest)),spin=Math.atan2(-axis[2],axis[0])+swivel;
      const turn=Math.atan2(sin(spin-swivel),cos(spin-swivel)),k=size/scale;
      const travel=1-lower,slide=ramp(.094,.594,travel),lift=ramp(.445,.697,travel);
      const deck=rest[1]+.218*k*ramp(0,.112,travel);
      // 柜里收着横轨，过了柜沿再向下送壶。接壶时先沉下半格，等倒完一杯再托住原来的壶底。
      const corner=worldPoint(C.point(st,x,1.174,floor)),wait=worldPoint(C.point(st,x,1.79,1.988));
      station((pose,put)=>{
        const pot=pose('copperPot');
        if(!pot)return;
        const reach=add(pot.p,[0,3.612*lower,0]);
        const at=mix(rest,reach,slide),kh=lerp(k,pot.k,slide);
        const foot=deck+.534*kh,high=4*lift*(1-lift);
        at[1]=lerp(foot,reach[1],lift)+.125*high;
        let vessel=pot;
        if(lower>0){
          vessel=child(frame(at,rotation(0,0,swivel+turn*(1-slide))),origin,rotation(.028*ramp(.746,.874,travel)),kh);
          pose('copperPot',vessel);
          pose('copperLoop',child(vessel,[0,.061,0],rotation(-.701)));
        }
        // 壶底有一圈半径 .423 的足。略斜时先接触托盘的是足缘，放开手时也须有承托。
        const r=vessel.r,sole=at[1]-kh*(.534*r[4]+.423*Math.hypot(r[1],r[7]));
        const drawer=mix(at,wait,release);
        drawer[1]=lerp(sole-.000006,wait[1],release);
        if(Math.hypot(...sub(drawer,rest))<.002)return;
        const slideMesh=mesh('teaRail',s=>{
          line(s,origin,[.58,0,0],.044,bark,steel,8);
          line(s,[.548,0,0],X,.029,honey,steel,8);
        });
        const pin=mesh('teaPivot',s=>line(s,[-.077,0,0],[.077,0,0],.062,honey,steel,10));
        const second=unit(cross(axis,Y));
        const bend=frame(origin,[...axis,...Y,...second],k);
        const rail=(a,b)=>{
          const span=sub(b,a),len=Math.hypot(...span);
          if(len<.0001)return;
          const along=unit(span),out=unit(cross(along,axis)),normal=unit(cross(out,along));
          const bar=frame(a,[...along,...normal,...out],k);bar.sx=len/k;
          put('teaRail',slideMesh,bar);
        };
        const delta=drawer[1]-deck;
        for(const d of [-1,1]){
          const by=mul(axis,d*.317*k);
          const top=add(add(rest,by),[0,deck-rest[1]-.066*k,0]),end=add(add(drawer,by),[0,-.076*k,0]);
          if(Math.abs(delta)<.0001){rail(top,end);continue;}
          const joint=add(add(corner,by),[0,deck-rest[1]-.066*k,0]),tip=add(joint,[0,delta-.01*k,0]);
          rail(top,joint);rail(joint,tip);rail(tip,end);
          for(const point of [joint,tip])put('teaPivot',pin,{...bend,p:point});
        }
        const tray=mesh('teaSlide',s=>{
          loft(s,[[-.155,0],[-.155,.467],[-.133,.602],[-.035,.604],[-.011,.573],[0,.528],[0,0]],
            20,(q,a,i)=>i===2||i===4?honey:bark,steel);
          ring(s,[0,-.018,0],.561,.025,honey,steel,20);
        });
        put('teaSlide',tray,frame(drawer,ID,k));
      });
      return true;
    }
    function shoot(s){
      for(const d of [-1,1]){
        const a=[.023,-.015,d*.021],b=[.146,.089,d*.058];
        tube(s,[a,b,[.224,.107,d*.05]], [.014,.052,.007],d>0?leafShade:leafLight,0,7);
        oval(s,[.089,.042,d*.034],[.113,.034,.038],leafShade,0,7,4,.59);
      }
      tube(s,[[-.147,-.053,0],[0,0,0],[.134,.078,.01]],.013,leafLight,0,6);
    }
    // 落下的五片茶叶沿真实液面展开。用水面三角扇的扇心和边界定位，
    // 近杯底的最后一口即使只剩狭长水域，叶缘仍留在杯内。
    function infusion(water,h,t,brew){
      const s=new Shape(),p=water?.P,wet=clamp(h.liquid/.236),hot=h.hot?1:0;
      const normal=water?Array.from(water.N.slice(0,3)):[0,1,0];
      const locate=(x,z,rise)=>{
        if(!p)return [x*.395,-.357+rise,z*.395];
        const theta=(Math.atan2(z,x)/tau+1)*cupSides,j=Math.floor(theta),u=theta-j;
        const r=Math.hypot(x,z),a=6*((j%cupSides)+1),b=6*(((j+1)%cupSides)+1);
        const at=[];
        for(let k=0;k<3;k++)at.push(p[k]+(lerp(p[a+k],p[b+k],u)-p[k])*r+normal[k]*rise);
        return at;
      };
      for(let i=0;i<5;i++){
        if(h.state==='scatter'&&h.time<.631+.03*i)continue;
        const k=2.39*i+.21+wet*(t*.121+.147*sin(t*.671+i));
        const d=(.238+.084*i+.031*wet*sin(t*.758+i))*(.68+.32*wet);
        const a=k-1.27+.137*i+.173*wet*sin(t*.461-i),x=cos(k)*d,z=sin(k)*d;
        const length=(.153+.039*Math.cos(5*i+.33))*(1+.075*brew+.077*wet);
        const axis=(j,v,y)=>locate(x+length*j*cos(a)-v*sin(a),z+length*j*sin(a)+v*cos(a),y);
        const green=mix(i%2?leafShade:leafLight,rgb('675833'),.247+.319*brew+.136*sin(4.4*i));
        const young=mix(green,rgb('d3c574'),.38-.12*brew);
        let last;
        for(let j=0;j<=7;j++){
          const u=j/7,v=u*2-1,arch=sin(u*PI);
          const w=(.004+(.045+.014*cos(i*1.64))*arch*(1-.28*v))*(.58+.42*wet);
          const bias=(i%2?-.037:.018)*arch+.009*v,wrinkle=.003*arch*cos(17*u+i);
          const rise=.001+.006*v*v+Math.abs(wrinkle);
          const row=[s.vertex(axis(v,bias-w,rise),normal,green,0),
            s.vertex(axis(v,bias,rise+.008*arch+wrinkle),normal,young,0),
            s.vertex(axis(v,bias+w*.83,rise+.002),normal,mix(green,leafShade,.45),0)];
          if(last)for(let q=0;q<2;q++)s.I.push(last[q],row[q+1],row[q],last[q],last[q+1],row[q+1]);
          last=row;
        }
      }
      if(p&&wet>.22){
        // 水柱扰动时细沫聚在远沿，晾凉后只剩几颗小气泡。
        const n=h.state==='pour'?12:hot?8:3;
        for(let i=0;i<n;i++){
          const a=.563*i+.208*sin(2.2*i)+t*.057;
          const d=.861+.017*sin(i*1.17+t*.813);
          oval(s,locate(d*cos(a),d*sin(a),.001),[.005+.003*(i%3),.003,.006],rimLight,steel,6,3);
        }
      }
      return s.I.length?s.done():null;
    }
    // 炉边的小木钵。内壁和箍带包住水面，湿木的颜色随板纹变深，握把的握段留在掌心轴上。
    const steamBlue=rgb('689ba7'),rimBlue=rgb('c6dfd7');
    function waterBowl(s){
      const ringWood=rgb('906241'),dark=rgb('643e2d'),fade=rgb('d4aa73'),bronze=rgb('816744');
      loft(s,[[-.567,0],[-.566,.516],[-.544,.588],[-.498,.61],[-.365,.626],[-.081,.663],
        [.094,.684],[.13,.682],[.158,.651],[.152,.614],[.095,.606],[-.303,.541],[-.466,.467],[-.486,0]],
        28,(p,a,i)=>i===8?fade:i>9?mix(dark,ringWood,.636+.302*sin(14*a)):
          mix(ringWood,fade,.275+.115*Math.cos(a*14)+.093*sin(a*4)-.12*(i<4)));
      for(const [h,w] of [[-.43,.619],[.053,.68]]){
        ring(s,[0,h,0],w,.029,bronze,steel,24);
        ring(s,[0,h+.026,0],w-.005,.013,fade,steel,24);
        for(let j=0;j<7;j++)bead(s,[cos(j*tau/7)*(w+.026),h,sin(j*tau/7)*(w+.026)],.023,copper);
      }
      for(let j=0;j<14;j++){
        const t=j*tau/14,c=cos(t),u=sin(t);
        line(s,[.621*c,-.382,.621*u],[.675*c,.024,.675*u],.011,dark,0,5);
      }
      tube(s,[[-.65,.038,0],[-.879,.163,0],[-1.021,.166,0],[-1.094,.064,0],
        [-1.094,-.081,0],[-1.094,-.299,0],[-1.094,-.381,0],[-.987,-.457,0],
        [-.814,-.455,0],[-.588,-.364,0]],.076,bronze,steel,9,false);
      line(s,[-1.094,.061,0],[-1.094,-.387,0],.098,dark,0,10);
      for(const h of [.058,-.375])line(s,[-1.094,h,0],[-1.094,h+.021,0],.113,copper,steel,10);
    }
    function steamWater(s){
      oval(s,origin,[1,.028,1],steamBlue,steel,22,4);
      ring(s,[0,.007,0],.966,.018,rimBlue,steel,24);
      for(const [a,w] of [[.68,.42],[.43,.226],[-.74,.122]])
        oval(s,[-.22,.029,a],[w,.008,.038],rimBlue,steel,8,4);
    }
    function ladle(s){
      loft(s,[[-.316,0],[-.287,.154],[-.199,.268],[-.066,.344],[.086,.349],[.144,.368],
        [.148,.312],[.084,.313],[-.064,.303],[-.151,.224],[-.225,.147],[-.244,0]],
        24,(p,a,i)=>i===5?cream:i<6?mix(honey,hazel,.55+.11*cos(a*12)):mix(bark,honey,.32+.32*cos(a*19)));
      ring(s,[0,.028,0],.346,.02,copper,steel,19);
      ring(s,[0,.122,0],.351,.015,hem,steel,19);
      tube(s,[[.26,.027,0],[.395,.087,0],[1.428,.273,0],[1.663,.324,0],[1.748,.371,0]],[.113,.126,.091,.108,.087],honey,0,9);
      tube(s,[[1.09,.214,0],[1.475,.283,0],[1.671,.335,0]],[.12,.12,.095],bark,0,9);
      for(const d of [.452,.538,.993,1.607])line(s,[d,.085+.181*(d-.387),0],[d+.037,.09+.181*(d-.387),0],.126,copper,steel,8);
      for(const d of [-1,1])bead(s,[.366,.079,d*.111],.044,wear);
    }
    function pump(s){
      loft(s,[[-2.88,.52],[-.65,.57],[-.5,.477],[-.43,.485],[-.38,.336],[-.15,.24],[.08,.238],[.19,.175],[.19,0]],
        20,(p,a,i)=>i<3?mix(moss,jade,.16+.23*cos(a*7)):i<6?honey:moss,steel);
      ring(s,[0,-.417,0],.461,.039,hem,steel,22);
      line(s,[0,-.91,0],[0,-.91,-.879],.18,moss,steel);
      line(s,[0,-.91,-.874],[0,-1.27,-.874],.152,jade,steel);
      ring(s,[0,-1.27,-.874],.146,.029,honey,steel,16);
      bead(s,[0,0,0],.221,honey);
    }
    function lever(s){
      tube(s,[[0,0,0],[.31,.195,0],[1.31,.22,0],[1.824,.212,0]],[.095,.114,.089,.048],jade,steel,10);
      line(s,[1.228,.223,0],[2.178,.223,0],.152,honey,cloth,12);
      for(const i of [1.23,1.32,2.085,2.19])line(s,[i,.22,0],[i+.026,.22,0],.163,lip,steel,12);
      for(let j=0;j<4;j++)line(s,[1.49,.23+.132*cos(j),.105*sin(j)],[2,.23+.132*cos(j),.105*sin(j)],.009,russet,0,5);
    }
    function liquid(s){
      oval(s,origin,[1,.057,1],lake,steel,24,5);
      ring(s,[0,.012,0],.93,.037,ice,steel,22);
      for(const [x,z,w] of [[-.39,.43,.27],[-.16,.66,.16],[.47,-.36,.103]])
        oval(s,[x,.064,z],[w,.02,.072],ice,steel,8,4);
    }
    function stream(p1,p2,w,col){
      const delta=sub(p2,p1),len=Math.hypot(...delta),y=unit(delta);
      const x=unit(cross(y,Z)),z=cross(x,y);
      const s=new Shape();
      loft(s,[[0,w*.68],[len*.15,w],[len,w*.78]],7,col,steel);
      return [s.done(),frame(p1,[...x,...y,...z])];
    }
    // 浴巾沿双手张开的方向搭落，绣边随布面一起弯曲。
    const linenWidth=1.265,linenHeight=.9;
    function linenAt(x,y,bias=0){
      const i=x/linenWidth,j=y/linenHeight;
      return [x,y+.089*cos(x*3.08)+.27*(-.62)*i*i,
        -.12*cos(3.08*x)-.043*sin(6.13*x+.43*j)+.12*j*j+.11*i*i+bias];
    }
    function linen(s){
      const width=linenWidth,height=linenHeight,surface=linenAt;
      let prev;
      const nx=24,ny=11;
      for(let j=0;j<=ny;j++){
        const y=height*(j/ny-1),row=[];
        for(let i=0;i<=nx;i++){
          const x=width*(2*i/nx-1),p=surface(x,y),a=sub(surface(x+.01,y),p),b=sub(surface(x,y+.01),p);
          const band=j>=ny-2||j===0,tab=(i>>2)+(j>>2);
          const c=band?mix(milk,cream,.32):mix(lake,ice,tab%2?.34:.61);
          row.push(s.vertex(p,unit(cross(b,a)),c,cloth));
          if(i&&j)s.I.push(prev[i-1],row[i-1],row[i],prev[i-1],row[i],prev[i]);
        }
        prev=row;
      }
      const seam=(v,w,c)=>tube(s,Array.from({length:nx+1},(_,j)=>surface(width*(j*2/nx-1),v,-.02)),w,c,cloth,5);
      seam(0,.043,cream);seam(-.134,.017,honey);seam(-.245,.027,jade);
      seam(-.87,.023,jade);daisy(s,...surface(.72,-.547,-.073),.147);
    }
    function loosePage(s){
      // 单张纸的上下反面共用卷起的外缘。扉页和封皮留在书脊两边。
      const at=leafSurface;
      const ribbon=(a,b,tint,w)=>tube(s,Array.from({length:14},(_,i)=>{
        const t=i/13;return at(lerp(a[0],b[0],t),lerp(a[1],b[1],t));
      }),w,tint,0,4);
      for(const side of [1,-1]){
        let prev;
        for(let i=0;i<=17;i++){
          const u=i*1.456/17,row=[];
          for(let j=0;j<=8;j++){
            const v=-.803+j*.20075,p=at(u,v),a=sub(at(u+.01,v),p),b=sub(at(u,v+.01),p);
            const n=unit(side<0?cross(a,b):cross(b,a));
            row.push(s.vertex(p,n,mix(cream,milk,.658+.181*cos(u*3.171)+.024*j),0));
          }
          if(prev)for(let j=1;j<row.length;j++){
            const a=side<0?prev:row,b=side<0?row:prev;
            s.I.push(a[j-1],b[j-1],b[j],a[j-1],b[j],a[j]);
          }
          prev=row;
        }
      }
      for(const d of [-1,1])ribbon([.093,d*.735],[1.353,d*.735],honey,.006);
      ribbon([1.426,-.771],[1.426,.771],cream,.009);
    }
    function leafSurface(u,v){
      return [u,v,.084*u*(u-1.406)+.085*Math.pow(u/1.456,7)*Math.pow(Math.abs(v/.803),5)];
    }
    function leaf(s,side){
      const path=(y,z,a=.015,c=cream)=>{
        tube(s,[[0,y,z],[.48*side,y,z-.081],[1.119*side,y-.018,z-.105],[1.48*side,y+.026,z-.046]],a,c,0,6);
      };
      for(let z=.098;z>=-.012;z-=.033){
        path(-.804,z,.033,cream);
        tube(s,[[1.472*side,-.801,z],[1.472*side,.876,z]],.031,cream,0,5);
      }
      for(let i=0;i<2;i++){
        const n=[0,0,-1],v=[];
        for(let j=0;j<=9;j++){
          const x=j/9,z=(i?.12:-.022)-.102*sin(x*2.76);
          for(const k of [-1,1])v.push(s.vertex([(i?1.555:1.47)*x*side,k*(i?.891:.815)+.022*x,z],n,i?russet:mix(cream,milk,.79),0));
          const b=v.length-4;if(j)s.I.push(v[b],v[b+1],v[b+2],v[b+1],v[b+3],v[b+2]);
        }
      }
      path(.692,-.044,.012,honey);path(-.69,-.044,.012,honey);
      for(const d of [-1,1])for(let j=0;j<3;j++){
        oval(s,[side*(1.25+j*.049),d*(.52+j*.054),-.113],[.046,.023,.013],honey,0,7,4,d*side*.72);
      }
    }

    // 卷面与输入框共用落笔节奏。字迹网格只挂在当前这页，收卷时随页面一起释放。
    // 纸面中心留平，画笔和表面的线条共用深度。外边受卷轴弯曲，褶痕压得浅，避免断墨。
    const fibres=(x,y)=>.0057*sin(8*x+3*y)+.0025*cos(9*y-x);
    const foldDepth=(x,y)=>.073*cos(x*2.14+.44*y)+.038*sin(y*2)+.041*x*x+fibres(x,y);
    function scrollDepth(x,y,art){
      const fold=max(0,Math.abs(x)-1.576)**2*(.302+.174*sin(5*y))+
        max(0,Math.abs(y)-1.332)**2*(.269+.104*cos(x*3));
      return (art?fibres(x,y)*.496:foldDepth(x,y))-fold;
    }
    function scroll(s,art=false){
      const top=(x,y)=>[x,y,scrollDepth(x,y,art)];
      const N=38,K=32,patina=rgb('a9642c'),paperLight=rgb('ffdc98'),umber=rgb('734332');
      const vein=d=>Math.exp(-80*d*d);
      let prev;
      for(let j=0;j<=K;j++){
        const row=[];
        for(let i=0;i<=N;i++){
          const y=3.44*(j/K-.5),e=Math.abs(2*i/N-1);
          const nick=.008*sin(j*1.247+i*.397)+.007*sin(j*.541)+.0041*cos(j*8.84)+(i===N&&j===24?-.027:i===0&&j===7?.022:0);
          const x=4*(i/N-.5)+nick*e**10;
          const v=top(x,y),a=sub(top(x+.03,y),v),b=sub(top(x,y+.03),v);
          const grain=sin(i*17.51+j*1.465+cos(.45*j)+.043*i*j);
          const crease=x+.576*y+1.812+.021*sin(i*2);
          const crease2=y+.376*x-1.392-.051*cos(i*.637);
          const age=.138+.27*(e**6)+.054*grain+.041*cos(3*x+y)+.032*sin(2*y+8*x);
          const stain=.168*vein(crease)+.142*vein(crease2)+.294*vein(y-1.6)+.167*vein(y+1.621);
          const gleam=.218*vein(crease-.123)+.186*vein(crease2+.088);
          const c=mix(mix(paperLight,milk,.343+.16*sin(1.72*x+y)+gleam),patina,max(0,age+stain-gleam*.563));
          row.push(s.vertex(v,unit(cross(b,a)),c,0));
          if(i&&j)s.I.push(prev[i-1],row[i-1],row[i],prev[i-1],row[i],prev[i]);
        }
        prev=row;
      }
      for(const sign of [-1,1]){
        const paper=Array.from({length:25},(_,i)=>add(top(i/6-2,sign*1.713),[0,0,-.064]));
        tube(s,paper,.11,(i,j,a)=>mix(patina,milk,.486-.438*cos(a+.429*sign)+.054*sin(i*7.379)),0,18);
        const ax=paper.map((v,i)=>add(v,[0,-sign*.07-.003*sin(i*3.14),-.085]));
        tube(s,ax,.009,mix(honey,umber,.529),0,5);
        for(const d of [-1,1]){
          const p=paper[d>0?24:0],tip=add(p,[d*.129,0,0]);
          line(s,p,tip,.062,russet,steel,12);
          ring(s,add(p,[.01*d,0,0]),.096,.011,patina,0,17,[Y,Z]);
          ring(s,add(p,[.047*d,0,0]),.071,.014,gold,steel,13,[Y,Z]);
          oval(s,tip,[.039,.099,.095],honey,steel,12,6);
          oval(s,add(tip,[d*.029,0,0]),[.026,.062,.061],gold,steel,12,5);
        }
        const seam=Array.from({length:26},(_,j)=>add(top(1.719*sign,(j-12.5)*.119),[0,0,-.012]));
        tube(s,seam,.009,mix(russet,cream,.5),0,4);
        for(const d of [-1,1]){
          const edge=[[-.186,0],[-.041,0],[0,-.038],[0,-.156]];
          const pts=edge.map(([x,y])=>add(top(d*(1.813+x),sign*(1.429+y)),[0,0,-.018]));
          tube(s,pts,.013,honey,0,5);
          oval(s,add(top(1.797*d,1.417*sign),[0,0,-.019]),[.034,.034,.024],russet,0,7,4);
        }
      }
      for(const v of [1.335,-1.352])tube(s,Array.from({length:23},(_,i)=>add(top((i-11)*.156,v),[0,0,-.012])),.008,honey,0,4);
      for(let j=0;j<2;j++){
        const stem=Array.from({length:14},(_,i)=>{
          const x=-1.445+i*.094,y=-1.127+.091*sin(i*.39)+j*(i/13)*.115;
          return add(top(x,y),[0,0,-.016]);
        });
        tube(s,stem,.009,j?moss:honey,0,4);
        for(let k=1;k<12;k+=2)oval(s,stem[k],[.075,.025,.018],j?lichen:honey,0,6,4,.517*(k%4-2));
      }
      // 用手写日记的爪印封蜡压住两枝干叶，避开右手落笔时的前臂。
      const seal=add(top(-1.312,-1.038),[0,0,-.028]),wax=rgb('9f3828'),imprint=rgb('f5bb78');
      oval(s,seal,[.236,.222,.055],wax,0,22,6);
      ring(s,add(seal,[0,0,-.038]),.178,.023,brick,0,22,[X,Y]);
      ring(s,add(seal,[0,0,-.059]),.154,.006,imprint,0,22,[X,Y]);
      oval(s,add(seal,[0,-.042,-.066]),[.079,.057,.013],imprint,0,9,4);
      for(let j=-1;j<=1;j++)oval(s,add(seal,[j*.074,.077-.035*j*j,-.064]),[.028,.036,.015],imprint,0,7,5,-j*.429);
    }
    function drawing(pose){
      const A=PP.EASEL;
      const top=1.026,x0=-1.543,scale=3.086/A.W;
      const plot=(x,y)=>[x0+x*scale,top-y*scale];
      const [x,y]=plot(pose.x,pose.y);
      if(pose.lettering?.version!==pose.revision){
        const s=new Shape(),n=[0,0,-1],colors=new Map();
        const vertex=([a,b],col,d)=>s.vertex([...plot(a,b),-.017-.014*d],n,col,0);
        A.trace(pose.lines,(a,b,c,color,depth)=>{
          if(!colors.has(color))colors.set(color,rgb(color));
          const q=colors.get(color);
          s.I.push(vertex(a,q,depth),vertex(b,q,depth),vertex(c,q,depth));
        });
        pose.lettering={version:pose.revision,mesh:s.I.length?s.done():null};
      }
      return {x,y,mesh:pose.lettering.mesh};
    }
    function paintbrush(s){
      line(s,[0,.289,0],[0,2.246,0],.058,rgb('7c4030'),0,10);
      line(s,[0,.307,0],[0,.578,0],.081,honey,steel,10);
      for(const y of [.291,.45,.568,2.176])line(s,[0,y,0],[0,y+.038,0],.089,gold,steel,10);
      tube(s,[[0,.014,0],[0,.121,0],[0,.268,0],[0,.319,0]],
        [.012,.076,.084,.068],(k,j)=>mix(rgb('613927'),honey,.267+.299*sin(j*1.17)),0,11);
    }
    function manuscript(pose){
      if(pose.lettering?.version===pose.revision)return pose.lettering;
      // 同一页实际文字按行取墨，多次绘制复用字迹网格。轮廓贴着弯曲的纸面，
      // 与手和羽毛笔共用深度测试，笔杆经过字面时字不会浮在手指上。
      const canvas=document.createElement('canvas');
      const w=270,h=158,k=3.02/w;
      canvas.width=w;canvas.height=h;
      const g=canvas.getContext('2d',{willReadFrequently:true});
      g.fillStyle='black';g.textBaseline='top';
      g.font='21px "Desktopia Brush","KaiTi",serif';
      const d=pose.date.split('-');
      g.fillText(+d[1]+' 月 '+(+d[2])+' 日',0,1);
      const s=new Shape(),rows=[''];
      g.font='21px "Desktopia Ledger","KaiTi","Microsoft YaHei",sans-serif';
      let offset=0,at=0,before='';
      for(const c of pose.source){
        const j=rows.length-1;
        if(c==='\n')rows.push('');
        else if(g.measureText(rows[j]+c).width>w-11)rows.push(c);
        else rows[j]+=c;
        offset+=c.length;
        if(offset<=pose.cursor){at=rows.length-1;before=rows[at];}
      }
      const start=min(max(0,at-2),max(0,rows.length-4));
      const last=rows.slice(start,start+4),shade=rgb('53382f');
      for(let j=0;j<last.length;j++)g.fillText(last[j],0,32+j*31,w);
      const pixels=g.getImageData(0,0,w,h).data;
      const x0=-1.451,y0=1.233;
      const point=(a,b,c)=>{
        const x=x0+a*k,y=y0-b*k;
        return s.vertex([x,y,foldDepth(x,y)-.013],unit([-.156*sin(2.14*x+.44*y)+.082*x,.075*cos(2*y),-1]),c,0);
      };
      // 每条水平笔画压成一个窄三角带，少量软边靠末端灰度决定粗细。
      for(let j=0;j<h;j++){
        const start=j*w*4+3,color=j<29?russet:shade;
        for(let i=0;i<w;){
          const n=pixels[start+i*4];
          if(n<53){i++;continue;}
          const low=i;let dark=n;
          while(++i<w&&i<low+9&&pixels[start+i*4]>=53)dark=max(dark,pixels[start+i*4]);
          const c=dark>167?color:mix(color,milk,.466*(1-dark/167));
          const x=low+.44*(1-n/255),z=i-.44*(1-pixels[start+(i-1)*4]/255);
          const a=point(x,j-.08,c),b=point(z,j-.08,c),l=point(x,j+1.08,c),r=point(z,j+1.08,c);
          s.I.push(a,b,l,b,r,l);
        }
      }
      return pose.lettering={version:pose.revision,mesh:s.done(),x:x0+k*g.measureText(before).width,y:y0-k*(46+31*(at-start))};
    }
    function feather(s){
      const nib=rgb('453734'),sea=rgb('567270'),spine=t=>[.186*t*t,t*2.69,-.089*t-.089*t*t];
      const row=[0,.041,.16,.28,.345,.418,.436,.536,.567,.982,1.095,1.16,1.24];
      loft(s,row.map((v,i)=>[v,[0,.025,.073,.061,.052,.05,.082,.082,.058,.042,.064,.057,.033][i]]),10,
        (p,a,i)=>i<3?nib:i<5||i>=10?gold:i===6?russet:honey,steel);
      tube(s,Array.from({length:13},(_,i)=>spine(i/12)),.026,milk,cloth,6);
      for(const d of [-1,1]){
        const blade=(t,u)=>{
          const k=(t-.37)/.63,w=Math.max(0,sin(PI*k))**.67;
          return add(spine(t),[d*u*w*(d<0?.33:.245),u*.37*w,u*.102*w]);
        };
        for(let i=0;i<26;i++){
          const a=.371+i*.024,b=a+.024,n=unit([-.16*d,0,-.976]);
          const color=mix(sea,milk,.25+.029*cos(i*3.794)+.23*(d<0?1:0)+.143*sin(a*3.8)+.13*a);
          const verts=[blade(a,0),blade(a,1),blade(b,[6,14,21,23].includes(i)?.47:1),blade(b,0)].map((p,k)=>
            s.vertex(p,n,k===1||k===2?mix(color,sea,.18):mix(color,milk,.43),cloth));
          s.I.push(verts[0],verts[2],verts[1],verts[0],verts[3],verts[2]);
        }
      }
      line(s,[0,.07,-.041],[0,.272,-.065],.009,gold,steel,6);
    }
    return ({fp,h,body,t,hx,hy,position,emit,held,paw,grasp,wrap,pad,tool,worldPoint,station})=>{
      const e=PP.HEARTH.entry(h),r=PP.HEARTH.recline(h),tm=h.time,state=h.state;
      function touch(side,p,f,n,close,type='support',axis=null,radius=0,curve=0,contact=1){
        if(!grasp)return held(side,p);
        const info=type==='loose'?{type,close}:axis?wrap(f,axis,radius,n,close,type):pad(type,close,n,f);
        if(curve>0){info.curve=f.k*curve;info.tangent=f.r.slice(3,6);}
        if(contact<1)info.contact=contact;
        grasp(side,p,info);
      }
      const clasp=(side,f,q,...args)=>touch(side,pt(f,q),f,...args);
      h.rim=null;h.paper=null;h.flyleaf=null;h.spine=null;h.teaInHand=false;
      const bob=.034*sin(t*1.89),out=(1-e)*3.42;
      const show=(key,builder,f)=>emit(mesh(key,builder),f);
      const beadShape=s=>oval(s,origin,[.034,.062,.038],ice,steel,6,4);
      if(h.dock&&h.kind==='drink'){
        // 只出同一只搪瓷杯，手压泵、木柄和水柱在真实的码头。
        if(!body?.pier)return;
        const {cup,tilt,twist,sip,rim,handle}=body.pier;
        h.rim={f:cup,taste:sip,rim:pt(cup,rim)};
        emit(mesh('pierMug',s=>mug(s,true)),cup,'enamel');
        clasp(-1,cup,handle,[1,.13,.23],1,'wrap',Y,pierMug.wire);
        if(h.liquid>.001){
          const full=Math.round(h.liquid);
          const water=!tilt&&Math.abs(h.liquid-full)<.0001?
            (pierLevels[full]||=cupWater(full,0,0)):cupWater(h.liquid,tilt,twist,sip,null,null,t);
          emit(water,cup,'water');
        }
        return;
      }
      if(h.meal){
        supper ||= PP.TABLEWARE({Shape,loft,line,oval,tube,ring,clay,rgb,rotation,frame,orient,pt,child,cross,unit,add,mix,ramp,steel,origin});
        return supper({h,position,emit,grip:held,touch:grasp?touch:null,tm,state,bob,out,body});
      }
      if(h.fire){
        // 拿的时候先伸空手，木柴真正离架才出现在臂弯里。入炉后摊开掌心再抽回。
        const take=h.gather,settled=state==='carry';
        const reach=settled?0:take?1-ramp(.51,1.07,tm):ramp(.14,.675,tm);
        const open=settled?0:take?1-ramp(.37,.54,tm):ramp(.52,.74,tm);
        const target=worldPoint(h.target)||[0,-.28,0];
        const base=position(0,.942+bob,-.179),dest=[target[0],target[1],1.2];
        const p=base.map((n,i)=>lerp(n,dest[i],reach));
        p[1]+=.27*Math.sin(reach*Math.PI);
        const angle=take?-.59:.913;
        const bundle=orient(p,angle*reach,.142+.11*reach,-.211+.178*reach,1,1-.321*reach);
        if(fp.wood)tool('logs',bundle);
        const withdraw=settled?0:take?1-ramp(.036,.451,tm):ramp(.68,1.328,tm);
        const count=fp.wood?max(1,min(3,Math.round(fp.wood*3/35))):3;
        for(const side of [-1,1]){
          // 单根居中，成捆时一手托前排、一手托后排，掌垫从下方接住木头。
          const pos=pt(bundle,[side*(.734+.24*open),(count===3?-.344:-.288)-.17*open,count===1?0:.23*side]);
          pos[0]+=side*withdraw*.652;pos[1]-=withdraw*3.338;pos[2]-=withdraw*.411;
          touch(side,pos,bundle,Y,.676-.362*open);
        }
        return;
      }
      if(state==='write'){
        const pose=fp.deskPage,clock=performance.now(),age=(clock-pose.tick)/1e3;
        const k=pose.hand*(1-ramp(.09,.601,age)),stroke=Math.sin(age*31.7);
        // 以双肩之间可达的范围摆纸。写到左上角时笔杆向掌根倾，避免整页跟着右腕横移。
        const arm=body?.armUnit&&body.scale?body.armUnit/body.scale:1.8;
        const size=.361*arm;
        const paper=orient([-.25*arm,-.964*arm-out,-.312*arm],.305,.534,-.427,1,size);
        if(pose.art)show('easel-leaf',s=>scroll(s,true),paper);
        else show('desk-leaf',scroll,paper);
        const mark=pose.art?drawing(pose):manuscript(pose);
        if(mark.mesh)emit(mark.mesh,paper);
        clasp(-1,paper,[-1.857,-.44,scrollDepth(-1.857,-.44,pose.art)-(pose.art?.066:.099)],[0,0,1],.32,'flat');
        if(pose.hand){
          const x=mark.x+.016+.061*k*sin(age*21),y=mark.y+.067*k*stroke;
          const z=scrollDepth(x,y,pose.art);
          const pen=orient(pt(paper,[x,y,z-.011-(1-k)*.213]),-.756-.049*k*stroke+.127*x,-.807,.08,1,.997*size);
          if(pose.art){
            show('paintbrush',paintbrush,pen);
            show('paint-tip-'+pose.color,s=>oval(s,[0,.057,0],[.056,.087,.043],rgb(pose.color),0,9,5),pen);
          }else show('quill',feather,pen);
          clasp(1,pen,[0,.951,0],[-.825,.141,.63],.824,'pinch',Y,pose.art?.058:.044);
        }
        return;
      }
      if(state==='prime'||state==='pump'){
        const k=state==='prime'?0:sin(tm*PI/.92);
        const f=orient(position(-.75,2.892-out,.18),0,-.088,-.024,1,1.216);
        show('pump',pump,f);
        const bar=child(f,origin,rotation(.314-1.21*k,0,0));
        show('pump-handle',lever,bar);
        clasp(1,bar,[1.733,.223,0],[0,-.79,.61],.912,'wrap',X,.152);
        clasp(-1,f,[-.569,-.68,0],[1,.0224,0],.493,'support',null,0,.569);
        if(tm>.43&&state==='pump'){
          const start=pt(f,[0,-1.278,-.875]);
          emit(...stream(start,add(start,[0,-1.88,0]),.072,lake));
          for(let i=0;i<6;i++)show('drop',beadShape,frame(add(start,[sin(2*i)*.177,-((tm*4+i*.2)%1)*2,-.07])));
        }
      }else if(h.kind==='drink'){
        const end=h.stopAt??1.45;
        const pour=state==='pour'?ramp(.015,.458,tm)*(1-ramp(end,end+.48,tm)):0;
        // 落杯先停稳再把动作交还给端杯。24 帧下一帧可能直接越过状态边界，
        // 留出一个完整拍间，托手不再在续饮第一帧突然收回。
        // 收壶与举杯可以连按。若提梁还在经过右手，左杯保持在胸前，等它越过手背再前送。
        const start=PP.HEARTH?.sipStart?.(h)??.03;
        const sip=state==='sip'?ramp(start,.695,tm)*(1-ramp(.806,1.282,tm)):0;
        const sink=h.pr?.id===142&&!h.leaf,levelCup=sink||!!h.tea;
        const tilt=state==='sip'?ramp(.264,.782,tm)*(1-ramp(.845,1.19,tm)):0;
        const fingers=state==='leaves'||state==='scatter',both=fingers||state==='cup'||state==='pour';
        // 搪瓷杯、茶壶和手指共享真实大小。倒水时杯稍偏向左手，抿水时两只手一起送到嘴边。
        const beak=!!body?.beak;
        const since=h.pouredAt==null?1:h.t-h.pouredAt;
        const center=both?0:ramp(.051,.449,since);
        // 杯口离唇时先向前让开下巴，再收回胸前。握耳、托底跟随同一小段弧线。
        const away=levelCup?.199*4*sip*(1-sip):0;
        // 大肚壶在身前倾倒。双手一起前送，水流入杯后再将杯子收回。
        const front=(h.tea?.92:.78)*(1-center);
        const mugPos=[lerp(lerp(-.694,-.057,center),0,sip),bob-out*.848-.357*pour+.197*away,front-.069+.044*sip+away];
        const angle=levelCup?sinkAngle(h):.047+(beak?.09:.391)*tilt;
        const cup=orient(mugPos,.019-.026*pour+.011*sin(t)*sip,-angle,.028,1,1.043);
        const plane=levelCup&&h.liquid>.01?kitchenSurface(cup,h.liquid):null;
        h.rim={f:cup,taste:sip,rim:pt(cup,beak&&!levelCup?[0,.347,-.068]:[0,.44,-.515])};
        show('enamel',mug,cup);
        clasp(-1,cup,[-.871,.013,0],[1,.21,.31],.918,'wrap',Y,.064);
        const brew=h.leaf?clamp((h.age||0)*(h.hot?.35:.123)):null;
        const water=plane?cupWater(h.liquid,plane.tilt,plane.twist,sip,plane,brew,t):null;
        if(water)emit(water,cup,'water');
        else if(h.liquid>.01){
          const y=-.287+h.liquid*.206,level=child(cup,[0,y,0],rotation(-.02,.09+.09*tilt,0),.425+.012*h.liquid);
          show('water',liquid,level);
        }
        if(h.leaf){
          const sprigs=infusion(water,h,t,brew);
          if(sprigs)emit(sprigs,cup,'steeping');
        }
        // 从撒叶到提壶、从收壶到托杯分别沿一条弧线过渡。右手松开旧物再换握，
        // 左手一直留在同一只杯耳上。过渡用整轮时间，即使立刻按下喝水也不重播。
        const scatter=state==='scatter',take=scatter?ramp(.621,1.163,tm):0;
        const leave=both?0:ramp(.145,.457,since);
        // 右爪从身体这侧托着杯腹，让腕和袖口都留在杯沿外。
        // 毛垫隆起量只影响接触位置。弯曲半径和杯壁斜率仍取实物。
        const release=state==='finish'?ramp(.324,.504,tm):0;
        const radius=.476+.204*(.508-.476)/.56,pad=radius+.0041+0.025*release;
        const side=cos(1.115),near=sin(1.115);
        const rest=pt(cup,[pad*side,-.116,-pad*near]),normal=[-side,(.508-.476)/.56,near];
        const stretch=scatter?ramp(.02,.43,tm)*(1-ramp(.621,1.163,tm)):0;
        // 先抬肘，绕过杯沿再松开茶叶。
        const arch=4*stretch*(1-stretch);
        const hold=[1.163-1.746*stretch,.366+bob-out+1.19*stretch+.242*arch,front+.127];
        if(fingers){
          const pluck=scatter?ramp(.376,.464,tm):0;
          if(!take){
            const stem=orient(add(hold,[0,.047,0]),0,.822,.1,1,.773);
            clasp(1,stem,origin,[-.58,.624,.318],.85-.736*pluck,'pinch',[.281,.131,.01],.013,0,1-pluck);
          }
          for(let k=0;k<5;k++){
            const fall=state==='scatter'?ramp(.423+.027*k,.631+.03*k,tm):0;
            if(fall>=1)continue;
            const start=add(hold,[.062*sin(k*2.4),.047*cos(k*2.4),.052*sin(4*k)]);
            show('tea-leaf',shoot,orient(mix(start,pt(cup,[.21*sin(k*2.4),-.24,.122*cos(4*k)]),fall*fall),
              .611*k+2.9*fall,.822*k,.1*sin(3*t),1,.773));
          }
        }
        if((both&&!fingers)||take||(!both&&leave<1)){
          const lower=h.tea&&PP.HEARTH.teaLift?1-PP.HEARTH.teaLift(h):fingers?1-ramp(.703,1.001,tm):both?0:ramp(.062,.354,since);
          const at=[1.075-.598*pour,.043-bob-out+1.282*pour-3.612*lower,front-(h.tea?.549:.129)];
          const turn=.028+.873*pour;
          // 铜壶斜着提到身前，提梁只绕两枚铆钉转动。横握木筒时手腕可以越过壶盖。
          const kettle=h.tea?child(frame(at,rotation(0,0,.719)),origin,rotation(turn),1.008):
            orient(at,turn,-.168,.19,1,1.008);
          if(pour>.001){
            // 旋壶让开袖口后，以实际壶嘴对正杯心。水流不随壶腹斜飞。
            const lip=pt(kettle,tip),over=pt(cup,[.046,0,0]);
            kettle.p[0]+=(over[0]-lip[0])*pour;
            kettle.p[2]+=(over[2]-lip[2])*pour;
          }
          const handle=h.tea?child(kettle,[0,.061,0],rotation(-.701-1.063*pour)):kettle;
          const axis=h.tea?Z:Y,press=h.tea?[-.238,-1,.13]:[-1,.16,.82];
          const point=pt(handle,h.tea?[0,bailHeight,0]:[1.133,.035,0]);
          let guided=false;
          if(h.tea){
            if(lower<1){
              h.teaInHand=true;
              emit(mesh('copper-pot',brewpot),kettle,'copperPot');
              emit(mesh('copper-loop',bail),handle,'copperLoop');
            }
            // 伸手接茶时，托盘要等指掌实际握住提梁后方可降下。收壶时提前回升，接住再松手。
            const clear=fingers?ramp(1.101,1.205,tm):state==='cup'?ramp(.671,.741,h.t):
              state==='pour'?1-ramp(.388,.536,tm-end):1-ramp(.388,.536,.48+since);
            guided=service(station,worldPoint,body?.scale,lower,clear);
          }else if(lower<1)show('ewer',jug,kettle);
          // 壶放回台面以后不继续跟着壶底降低。手腕从原来壶把的切线向杯腹兜回。
          // 未靠上抽轨的水壶直接放下，不跟随导轨的水平移交动作。
          const retreat=guided?(!both?.318*ramp(.181,.383,lower):0):.318;
          const palm=add(point,[0,Math.max(0,3.612*lower-retreat),0]);
          // 先张爪再退出耳圈。贴近实物时保留掌轴，从壶柄正面退出后才转向杯腹。
          const lock=fingers?ramp(.671,.881,tm):both?1:1-ramp(.137,.226,since);
          const quick=h.tea&&state==='cup'&&h.t<.741;
          const grip=fingers?ramp(1.076,1.198,tm):quick?ramp(.615,.741,h.t):both?1:1-ramp(.003,.077,since);
          const standOff=fingers?1-ramp(.915,1.078,tm):quick?1-ramp(.469,.658,h.t):both?0:ramp(.072,.163,since);
          const unwind=unit(h.tea?[.238,1,0]:[1,0,-.82]);
          const away=sub(pt(handle,mul(unwind,.73*standOff)),handle.p);
          const free=add(palm,away);
          const object=fingers?mix(add(hold,[0,.047,0]),free,ramp(.621,.965,tm)):mix(free,rest,leave);
          object[2]-=.241*4*leave*(1-leave);
          if(leave<.39){
            touch(1,object,handle,press,lerp(.114,h.tea?.925:.897,grip),'wrap',axis,h.tea?bailRadius:.083,0,lock);
          }else{
            const brace=ramp(.251,.436,since);
            touch(1,object,cup,normal,lerp(.114,.54+.3*sip,brace),'support',null,0,radius,brace);
          }
          if(pour>.81&&tm>.397&&tm<end+.158){
            // 杯里还没水时先落到杯底，液面上升后水柱始终终止在同一个平面。
            const landing=levelCup?(plane?plane.level-.046*cup.r[1]/cup.r[4]:-.357):-.15+.17*h.liquid;
            const a=pt(kettle,tip),b=pt(cup,[.046,landing,0]);
            const head=ramp(end,end+.15,tm),tail=ramp(.397,.548,tm);
            const lo=mix(a,b,head),hi=mix(a,b,tail);
            if(Math.hypot(...sub(lo,hi))>.039){
              emit(...stream(lo,hi,.058,lake));
              emit(...stream(add(lo,[-.015,0,-.039]),add(hi,[-.023,0,-.041]),.018,ice));
              for(let i=0;i<5;i++){
                const d=(tm*3.8+i*.21)%1;
                show('drop',beadShape,frame(add(hi,[.182*d*cos(i*2.4),.32*sin(PI*d),.16*d*sin(i*2.4)]),ID,1-d));
              }
            }
          }
        }else if(!fingers){
          touch(1,rest,cup,normal,.54+.3*sip,'support',null,0,radius);
        }
      }else if(h.steam){
        const target=worldPoint(h.target);
        h.plume=h.target;
        if(!h.hot&&state!=='ladle'){
          touch(-1,position(-1.531,2.469+bob,-.535),null,X,.22,'loose');
          touch(1,position(1.217,2.437+bob,-.494),null,[-1,0,0],.28,'loose');return;
        }
        const op=state==='ladle',k=op?ramp(.347,.627,tm)*(1-ramp(1.109,1.583,tm)):0;
        const tip=op?ramp(.477,.713,tm)*(1-ramp(.997,1.286,tm)):0;
        const take=op?ramp(.016,.202,tm)*(1-ramp(.302,.507,tm)):0;
        const scoop=take*take*(3-2*take);
        const base=position(-1.194+.198*take-.22*k,3.837+bob-.129*out+.049*take,.124-.026*take-.051*k);
        const bucket=frame(base);
        // 抬过钵沿再沉到水下，左手让开倾倒路径。勺头、柄、手指和勺中的水绕同一个握点。
        const centre=position(.394-.194*k,3.761+bob-.117*out+.083*k,.032+.232*k);
        const pos=mix(centre,base,scoop);
        pos[1]+=.594*sin(take*PI)-.042*scoop;
        const p=orient(pos,-.015+tip*.898+.47*take,-.073+.138*tip,.036,1,1.073);
        emit(mesh('ladle',ladle),p,'steam-ladle',1);
        clasp(1,p,[1.181,.2303,0],[.06,-.491,.881],.897,'wrap',[.385,.069,0],.12);
        emit(mesh('steam-bowl',waterBowl),bucket,'steam-bowl',0);
        clasp(-1,bucket,[-1.094,-.163,0],[1,.041,.376],.966,'wrap',Y,.098);
        const ripple=op?sin(tm*31)*ramp(.111,.211,tm)*(1-ramp(.382,.788,tm)):0;
        const level=.049+.012*ripple-.052*(op?ramp(.26,.487,tm)*(1-ramp(1.208,1.583,tm)):0);
        emit(mesh('steam-water',steamWater),child(bucket,[0,level,0],rotation(.013*ripple),.604),'steam-source',0);
        if(op&&tm>.219&&tm<.821){
          const water=child(p,[0,.069-.209*ramp(.469,.813,tm),0],rotation(-.939*tip-.454*take,.057,0),.298-.126*tip);
          emit(mesh('steam-water',steamWater),water,'steam-scoop',1);
        }
        if(target&&op&&tm>=.511&&tm<.982){
          const start=pt(p,[-.355,.147,0]);
          const arc=u=>add(mix(start,target,u),[0,Math.max(0,start[1]-target[1])*.819*u*(1-u),0]);
          const v0=ramp(.819,.975,tm),v1=ramp(.516,.681,tm),b=arc(v1);
          if(Math.abs(v1-v0)>.006){
            const line=[],glint=[];
            for(let j=0;j<=7;j++){
              const t=v0+(v1-v0)*j/7,pt=arc(t);
              line.push(pt);glint.push(add(pt,[-.04,0,-.03]));
            }
            const trail=new Shape();
            tube(trail,line,.059,steamBlue,steel,7);
            tube(trail,glint,.016,rimBlue,steel,5);
            emit(trail.done(),frame(origin),'steam-arc');
            if(h.contact)for(let i=0;i<8;i++){
              const s=((tm-.671)*5.4+i*.186)%1;
              show('drop',beadShape,frame(add(b,[.329*s*sin(i*1.256),.26*sin(PI*s),-.118*s]),ID,1.23-s));
            }
          }
        }
      }else if(h.seat){
        if(h.opened){
          const appear=(state==='open'?ramp(0,.57,tm):state==='fold'?1-ramp(0,.47,tm):1);
          const turn=state==='turn'?ramp(0,.65,tm):0;
          const openAngle=Math.atan2(body?.drop??1.696,Math.max(.223,body?.front??.706));
          const f=orient([0,.418+bob-out*.392-1.208*(1-appear),.051],-.013,
            Math.min(1.319,Math.max(.635,openAngle))-.364-.466*(1-appear),.014,1,1);
          h.spine=pt(f,[0,.024,-.061]);
          const project=p=>p;
          const leafFrame=(side,page,xy)=>{
            h.paper.push({side,page,p:xy(0,0),ex:xy(.55,0),ey:xy(0,-.55)});
          };
          h.paper=[];h.flyleaf=null;
          const paper=turn>0?child(f,[0,0,-.183],rotation(0,0,.173+(PI-.346)*turn)):null;
          for(const side of [-1,1]){
            const folio=child(f,origin,rotation(0,0,side*.173));
            const xy=(u,v)=>project(pt(folio,[.745*side+u,v,-.103]));
            leafFrame(side,h.page+(turn>0&&side>0?1:0),xy);
            show('folio'+side,s=>leaf(s,side),folio);
            // 一只手压住封皮，另一只手捏起真纸页。越过装订线前松开，避免右臂穿过左臂。
            const edge=pt(folio,[1.492*side,-.711,.028]);
            if(side===1&&paper&&turn<.982){
              const take=ramp(0,.122,turn)*(1-ramp(.368,.982,turn));
              const pinch=ramp(0,.113,turn)*(1-ramp(.312,.459,turn));
              const held=turn<.368?turn:.368+.079*(1-Math.exp(-12.66*(turn-.368)));
              const rim=held===turn?paper:child(f,[0,0,-.183],rotation(0,0,.173+(PI-.346)*held));
              const target=pt(rim,leafSurface(1.361-.109*turn,-.724+.085*turn));
              // 先探到封皮外侧，再绕过纸叠捏住页角。越过书脊前放手，手腕不跟页角横穿整本书。
              const close=ramp(.162,.998,take);
              const follow=child(f,origin,rotation(0,0,.173+(PI-.346)*min(.408,turn)*close));
              const release=ramp(.326,.487,turn)*(1-ramp(.738,.982,turn));
              const s=4*close*(1-close);
              const arc=sub(pt(folio,[.342*ramp(0,.15,take)*(1-ramp(.353,.896,take)),-.102*s,-.151*s]),folio.p);
              touch(1,add(mix(edge,target,close),arc),follow,[-1,.18,.038],.626+.076*pinch-.396*release,
                'pinch',Y,.089-.076*close);
            }else touch(side,edge,folio,[-side,.18,.038],.626,'pinch',Y,.089);
          }
          if(turn>0){
            const direction=turn<.5?1:-1;
            const projectLeaf=(u,v)=>project(pt(paper,leafSurface(u,v)));
            h.flyleaf=[[0,-.81],[1.452,-.81],[1.452,.81],[0,.81]].map(([u,v])=>projectLeaf(u,v));
            if(Math.abs(turn-.5)>.073)leafFrame(direction,h.page+(direction<0?1:0),
                (u,v)=>projectLeaf(.745+u*direction,v));
            show('sheet',loosePage,paper);
          }
        }else{
          for(const side of [-1,1]){
            touch(side,position(side*2.608,.537+bob-out,.21),null,[-side,-.57,0],.16,'loose');
          }
        }

      }else{
        const scrub=state==='rub'?(h.basin?sin(tm*19.6)*PP.HEARTH.bathDip(h):sin(tm*18.32)*sin(tm*PI/1.03)):0;
        const dry=state==='wring'?sin(tm*PI/1.03):0;
        const rub=state==='rub'?sin(tm*PI/1.03):0;
        // 松手时在水面上方滴干。入水与擦脸之间手指始终握着同一条巾的两角。
        const wet=h.bath&&(h.wet||state==='rub'||state==='wring'||state==='clean'||state==='backToPump');
        const soak=PP.HEARTH.immersion(h);
        const elbow=(wet?.694+(h.basin?.181:1.047)*soak:.694)+bob-out-(wet?1.013:.774)*rub;
        const towel=orient([.172*scrub,elbow+(h.basin?.892:wet?.706:1.33)*dry,h.basin?-.042:-.143-.63*dry],
          .113*scrub+.203*dry,.331+.363*dry,.17*scrub,1,1.019-.124*dry);
        emit(mesh('linen',linen),towel,'linen');
        if(h.basin){
          // 以织物本身为准，让双手从左到右轻拭口鼻。羽喙、短鼻和长吻各有自己的触点。
          h.cloth=pt(towel,linenAt(.153*sin(tm*11.64),-.247));
          h.hem=[-1.046,0,1.046].map(x=>pt(towel,linenAt(x,-linenHeight)));
          h.wipe=state==='wring'?ramp(.03,.418,tm)*(1-ramp(.642,1,tm)):0;
        }
        for(const d of [-1,1]){
          const x=d*linenWidth*11/12,point=linenAt(x,-.134,-.02);
          // 两只手都从布边朝内夹。虎口轴从小指指向食指，右手须与左手反向。
          const tangent=sub(linenAt(x-d*.01,-.134,-.02),linenAt(x+d*.01,-.134,-.02));
          clasp(d,towel,point,[-d*.16,.938,.23],.832,'pinch',tangent,.017);
        }
        if((rub||dry)&&!h.basin)for(let i=0;i<15;i++){
          const u=(tm*1.991+i*.217)%1;
          show('drop',beadShape,frame(pt(towel,[sin(72.94*i),-.873-1.53*u,.117*cos(4*i)]),ID,(1-u*u)*1.11));
        }
      }
    };
  };
  // 床单在床架上。掀起的薄被是另一件有里有面的织物，领口、脚边和两条包边共用顶点。
  // 身体和被子使用相同长度单位。这里绝不依赖相机参数或投影后的屏幕尺寸。
  const rows=20,cols=24,stride=cols+1,count=stride*(rows+1);
  const palette={
    loom:'914c43 b76855 d98b6c e2b082 f7e0b5',
    rose:'924957 c6707c dc9096 ebbea2 fae0c2',
    nest:'aa604e d68c73 e7a482 efca90 f7e4c2',
    willow:'2c5054 426d6b 61948a d1a884 f3dec0'
  };
  const identity={p:[0,0,0],r:[1,0,0,0,1,0,0,0,1],k:1};
  const template=new Map(),posed=new WeakMap();
  function bedding(type){
    let t=template.get(type);
    if(t)return t;
    const pigment=palette[type].split(' ').map(v=>[0,2,4].map(i=>parseInt(v.slice(i,i+2),16)/255));
    const C=new Float32Array(6*count),M=new Uint8Array(2*count).fill(11),indices=[];
    // 每条边恰好缝两次，翻面的顶点顺序相反。
    function hem(a,b){indices.push(a,a+count,b+count,a,b+count,b);}
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
      const k=j*stride+i;
      if(i<cols&&j<rows){
        const a=k+count;
        indices.push(k,k+stride,k+1,k+1,k+stride,k+stride+1,
          a,a+1,a+stride,a+1,a+stride+1,a+stride);
      }
      if(i<cols){
        if(!j)hem(k+1,k);
        if(j===rows)hem(k,k+1);
      }
      if(j<rows){
        if(!i)hem(k,k+stride);
        if(i===cols)hem(k+stride,k);
      }
      // 领边翻出燕麦色的里布。主体压暗一档，留出绗线和花押。
      const side=min(i,cols-i);
      const tone=j===1||j===rows-1?3:side===0||j===rows||j===3?0:j===2||j===0||side===1?2:1;
      const dye=.967+.015*sin(i*1.107+j*.711)+.016*cos(j*.761-i*.516);
      for(let h=0;h<3;h++){
        C[k*3+h]=dye*pigment[tone][h];
        C[(k+count)*3+h]=dye*pigment[j===0?4:0][h];
      }
    }
    t={I:new Uint16Array(indices),C,M};
    template.set(type,t);
    return t;
  }
  // 窄带和菱花逐针贴在真实三角面上，避免小花被整片色块的线性插值冲成模糊斑纹。
  const stitches=new Map();
  // 把花样沿实际经纬和每片斜裁线分开。只在第一次缝这幅纹样时裁片，
  // 后续每帧复用顶点权重。跨两片布直接画直线会钻进褶皱，也会在被角悬空。
  function cutPattern(chart){
    const cache=new Map(),W=[],I=[],C=[];
    const vertex=([y,x,r,g,b])=>{
      const key=Math.round(x*1e6)*1e8+Math.round(y*1e6);
      let index=cache.get(key);if(index!=null)return index;
      const i=y|0,j=x|0,u=y-i,v=x-j,l=(i+j*stride)*3,a=l+3,k=l+stride*3;
      if(u+v<1)W.push(l,a,k,1-u-v,u,v);
      else W.push(k+3,k,a,u+v-1,1-u,1-v);
      index=C.length/3;cache.set(key,index);C.push(r,g,b);
      return index;
    };
    // 半平面裁剪同时插值棉线两侧的深浅，不拆掉花瓣之间的暗边。
    const clip=(loop,s,t,cut)=>{
      if(!loop.length)return loop;
      const result=[];
      let a=loop[loop.length-1],da=a[0]*s+a[1]*t-cut;
      for(const b of loop){
        const db=b[0]*s+b[1]*t-cut;
        if((da<0)!==(db<0)){
          const w=da/(da-db);
          result.push(a.map((p,i)=>p+w*(b[i]-p)));
        }
        if(db>=0)result.push(b);
        a=b;da=db;
      }
      return result;
    };
    const sew=loop=>{
      if(loop.length<3)return;
      const a=vertex(loop[0]);let b=vertex(loop[1]);
      for(let i=2;i<loop.length;i++){
        const c=vertex(loop[i]);
        if(a!==b&&a!==c&&b!==c)I.push(a,b,c);
        b=c;
      }
    };
    // 先裁整片菱花和长绲边，最后才剖成三角形，免得预先画的斜线反复拆分。
    for(const piece of chart){
      let y0=cols,y1=0,x0=rows,x1=0;
      for(const p of piece){
        y0=min(y0,p[0]);y1=max(y1,p[0]);x0=min(x0,p[1]);x1=max(x1,p[1]);
      }
      x0=Math.floor(x0);
      for(let i=Math.floor(y0);i<y1;i++){
        const strip=clip(clip(piece,1,0,i),-1,0,-1-i);
        for(let j=x0;j<x1;j++){
          const patch=clip(clip(strip,0,1,j),0,-1,-1-j);
          sew(clip(patch,-1,-1,-1-i-j));sew(clip(patch,1,1,1+i+j));
        }
      }
    }
    return {W:new Float32Array(W),I:new Uint16Array(I),C:new Float32Array(C),M:new Uint8Array(C.length/3).fill(11)};
  }
  function embroider(surface,type){
    let design=stitches.get(type);
    if(!design){
      const tone=palette[type].split(' ').map(v=>[0,2,4].map(i=>parseInt(v.slice(i,i+2),16)/255));
      const chart=[];
      const mark=(y,x,dye)=>[y,x,...tone[dye]];
      // 菱花暗边、杏色底布、米白内芯。每个花瓣在经纬中点再落一针。
      function gem(y,x){
        let before;
        for(const [radius,dye]of [[.533,4],[.587,3],[1.086,3],[1.178,0]]){
          const loop=[];
          for(let h=0;h<8;h++){
            const a=h*Math.PI/4,t=h%2?.733:1;
            loop.push(mark(y+sin(a)*t*radius,x+cos(a)*t*radius,dye));
          }
          if(!before)chart.push(loop);
          else for(let h=0;h<8;h++){
            const k=(h+1)%8;
            chart.push([before[h],loop[h],loop[k],before[k]]);
          }
          before=loop;
        }
      }
      for(let j=0;j<4;j++){
        gem(5.1+j*4.6,6.7);
        gem(5.1+j*4.6,13.4);
        if(j<3)gem(7.4+j*4.6,10.05);
      }
      for(const [x,color,w] of [[.94,4,.101],[2.72,3,.06],[17.31,3,.079]]){
        const a=.266,b=cols-.298;
        chart.push([mark(a,x-w,color),mark(a,x+w,color),mark(b,x+w,color),mark(b,x-w,color)]);
      }
      design=cutPattern(chart);
      stitches.set(type,design);
    }
    const {W,I,C,M}=design;
    const mesh=surface.embroidered||={I,C,M,P:new Float32Array(C.length),N:new Float32Array(C.length)};
    const {P,N}=surface;
    for(let h=0,l=0;h<W.length;h+=6,l+=3){
      const a=W[h],b=W[h+1],c=W[h+2],u=W[h+3],v=W[h+4],w=W[h+5];
      let length=0;
      for(let i=0;i<3;i++){
        const normal=N[a+i]*u+N[b+i]*v+N[c+i]*w;
        length+=normal*normal;
        mesh.N[l+i]=normal;
        mesh.P[l+i]=P[a+i]*u+P[b+i]*v+P[c+i]*w+(i===1?.011:0);
      }
      const k=1/sqrt(max(.000001,length));
      mesh.N[l]*=k;mesh.N[l+1]*=k;mesh.N[l+2]*=k;
    }
    return {shape:mesh,at:[0,0,0],scale:1,transform:identity,key:'quilt-stitches'};
  }
  PP.HEARTH_HANDS.sinkAngle=sinkAngle;
  PP.HEARTH_HANDS.pierMug=pierMug;
  PP.HEARTH_HANDS.restQuilt=f=>{
    const {lie,style}=f.rig,rest=f.move.rest,type=rest.quilt;
    const s=style.scale,nest=type==='nest',loom=type==='loom';
    let owner=posed.get(f.p);
    if(!owner||owner.type!==type){
      owner={type,slot:0,ring:[],height:new Float32Array(count),peak:new Float32Array(count)};
      posed.set(f.p,owner);
    }
    owner.slot=(owner.slot+1)%3;
    const shape=owner.ring[owner.slot]||={...bedding(type),P:new Float32Array(6*count),N:new Float32Array(6*count)};
    const {P,N}=shape,{height:H,peak}=owner;
    const t=min(1,lie/.336),open=t*t*(3-2*t);
    const width=loom?2.686:nest?1.632:2.417;
    const to=loom?2.008+lie*rest.slide:nest?2.941+lie*rest.slide:3.369;
    const r=min(1,max(0,(lie-.478)/.448));
    // 卧床上托起的折边从两只手的指腹开始，再随手臂合向胸前。
    // 自行铺设的小床与睡窝保留原来的展开行程。
    const hold=loom?.038:.241,settled=loom?1.106:.556;
    const edge=(f.fore[0][0]+f.fore[1][0])*.5+(hold-(hold+settled)*r*r*(3-2*r))*s;
    const from=loom?min(to-.229,edge):to-.131+(min(to-.229,edge)-to+.131)*open;
    const dx=(to-from)/rows,dy=2*width/cols;
    // 不跟着膝盖和肩膀穿模。由已蒙皮的同帧顶点给相邻四角一个包络下界。
    // 在两道包边间张紧，保留膝盖、腰带和脚背的轮廓，同时收掉小物件的尖角。
    H.fill(.012);
    // 揭被时只捕获指腹附近的接触带，避免把领口当成布下的支点。
    // 躺平后从下方托起布的还包括收在被角的长尾。
    const sleeve=loom?.189+.171*open:.037;
    for(let pass=0;pass<2;pass++){
      const points=pass?f.face?.tailMesh?.P:f.mesh.P;
      if(!points)break;
      for(let k=0;k<points.length;k+=3){
        const x=points[k],y=points[k+1],z=points[k+2];
        if(x<from-sleeve||x>to+.022||abs(y)>width)continue;
        const u0=min(1,max(0,(x-from)/(to-from)));
        const y0=nest?y/(1-.319*u0*u0*u0):y;
        const i=min(cols-1,max(0,((y0+width)/dy)|0)),j=min(rows-1,max(0,((x-from)/dx)|0));
        const u=j*stride+i;
        H[u]=max(H[u],z);H[u+1]=max(H[u+1],z);
        H[u+stride]=max(H[u+stride],z);H[u+stride+1]=max(H[u+stride+1],z);
      }
    }
    peak.set(H);
    // 厚被跨过两膝时收紧曲率，避免单片大腿网格从两行中间切出。
    const sx=loom?min(.119,dx*.526):min(.275,dx*1.121),sy=dy*(loom?.864:1.633);
    for(let k=0;k<count;k++){
      if(k>=stride)H[k]=max(H[k],H[k-stride]-sx);
      if(k%stride)H[k]=max(H[k],H[k-1]-sy);
    }
    for(let k=count-1;k>=0;k--){
      if(k<count-stride)H[k]=max(H[k],H[k+stride]-sx);
      if(k%stride!==cols)H[k]=max(H[k],H[k+1]-sy);
    }
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
      const k=j*stride+i,a=3*k,b=a+3*count;
      const x=from+j*dx,y=-width+i*dy;
      const folded=i===1||i===cols-1||j===1||j===rows-1;
      const trim=i===0||i===cols||j===0||j===rows;
      const crease=.027*cos(8.6*y-1.147*x)+.011*sin(y*5.19+x*4.453)+.008*cos(14.1*x+1.739*y);
      const crest=(4*H[k]+H[i?k-1:k]+H[i!==cols?k+1:k]+H[j?k-stride:k]+H[j!==rows?k+stride:k])*.125;
      // 末行收进床褥。原先延续鞋面斜率会在床尾留下两个拱洞。
      const drop=j===rows?0:j===rows-1?.41:j===rows-2?.877:1;
      const fall=loom?(i===0||i===cols?0:i===1||i===cols-1?.592:1):1;
      const inside=max(peak[k],crest*drop*fall)+(loom?.052:.021);
      const thickness=trim?.071:folded?.172:j===3?.104:.144;
      const tuck=nest?.319*(j/rows)**3:0;
      // 被角经包边拉紧后自然内收，中段留有随经纬变化的小起伏。拱面仍按四角接触点撑开。
      const selvage=loom?max(0,1-min(i,cols-i)*.3333)**2:0;
      const corner=selvage*max(0,1-min(j,rows-j)*.353)**2;
      const drape=selvage*(.014*sin(x*5.03+y)+.009*cos(x*8.296-y));
      const w=y*(1-tuck-.051*corner)+drape;
      P[a]=P[b]=w;
      P[a+1]=inside+thickness+crease;
      P[b+1]=inside;
      P[a+2]=P[b+2]=x+(j<rows*.5?1:-1)*min(.116,dx*.711)*corner;
    }
    // 经线与纬线的有限差分同时给正反面定法线，翻边留柔软的明暗过渡。
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
      const k=3*(j*stride+i),a=i?k-3:k,b=i===cols?k:k+3,c=j?k-stride*3:k,d=j===rows?k:k+stride*3;
      const u=P[b]-P[a],fibre=P[b+1]-P[a+1],w=P[b+2]-P[a+2];
      const l=P[d]-P[c],h=P[d+1]-P[c+1],t=P[d+2]-P[c+2];
      const cross=t*u-l*w;
      let y=(h*w-t*fibre)/cross,x=(l*fibre-h*u)/cross;
      x+=j===0?-.417:j===rows?.417:0;
      y+=i===0?-.516:i===cols?.516:0;
      const q=1/sqrt(x*x+y*y+1),v=k+count*3;
      N[k]=y*q;N[k+1]=q;N[k+2]=x*q;
      N[v]=-y*q;N[v+1]=-q;N[v+2]=-x*q;
    }
    return {shape,at:[0,0,0],scale:1,transform:identity,key:'bedspread-'+type,rows,cols,detail:embroider(shape,type)};
  };
})();
