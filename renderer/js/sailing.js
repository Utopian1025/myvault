// 帆翼艇的航行与领航。自由操舵和领航共同使用惯性、净空、地形和风，不能按距离切地图。
(function(){
  'use strict';
  const P=window.PP,A=P.AIRWAYS;
  const {min,max,sin,cos,exp,hypot,atan2,abs,sqrt}=Math;
  const clamp=(v,a,b)=>min(b,max(a,v));
  const ease=v=>{v=clamp(v,0,1);return v*v*(3-2*v);};
  const turn=v=>atan2(sin(v),cos(v)),mix=(a,b,t)=>a+(b-a)*t;
  const drift=(a,b,rate,dt)=>mix(a,b,1-exp(-rate*dt));
  const approach=(a,b,step)=>a+clamp(b-a,-step,step);
  const keys=['x','y','z','yaw','vz','speed','turn','roll','pitch','power','wing','rise','tm','t','target','source','phase','mode','auto','view','range','airtime','rotor'];
  const phases=['board','rise','fly','land','leave','arrived'];
  // 以艇的龙骨为高度原点。满舵侧倾和俯冲叠加时低侧帆尖仍会比它低 1.52；
  // 风浪上再留约 0.8，顶端留给高耳和桅旗。岛下的低矮航道仍允许贴海通过。
  const T=P.TIDEWAY,WATER=T?.WATER??-56,LOW=WATER+2.35,HIGH=230,EDGE=712;
  const HEAD=10.8,KEEL=3.8,SPAN=5.2;
  const shoreGrid=new Map(),boxes=[];
  let label=null;
  // 站与桥沿实际朝向放样。上层栈桥下面留空，只有站台、车厢、塔、航标从水面一直阻挡。
  // 铁路模块比航行模块晚初始化，首次使用时读到同一批站位及信号灯。
  function coasts(){
    if(!T)return;
    shoreGrid.clear();boxes.length=0;label=P.TIDE_RAILS?.marks||boxes;
    function add(p,w,d,r,bottom,top,name){
      const {x,y,yaw}=p,reach=hypot(w,d)+r+12;
      const box={x,y,c:cos(yaw),s:sin(yaw),w,d,r,bottom,top,name};
      boxes.push(box);
      for(let i=Math.floor((x-reach)/32);i<=Math.floor((x+reach)/32);i++)
        for(let j=Math.floor((y-reach)/32);j<=Math.floor((y+reach)/32);j++){
          const k=i*1024+j;
          if(shoreGrid.has(k))shoreGrid.get(k).push(box);
          else shoreGrid.set(k,[box]);
        }
    }
    for(const st of T.stops){
      add(st,10.35,3.45,0,WATER,T.TOP+15.2,'列车');
      add(T.point(st,0,8.75),11.95,5.4,0,WATER,T.TOP+24,'站棚');
      if(!st.flat)add(T.point(st,0,11.77),3.12,2.77,0,WATER,T.TOP+st.height+22.1,'升降塔');
      const n=Math.ceil(st.length/1.3);
      for(let i=0;i<n;i++){
        const a=T.bridge(st,st.length*i/n),b=T.bridge(st,st.length*(i+1)/n);
        const x=b.x-a.x,y=b.y-a.y;
        add({x:a.x+x/2,y:a.y+y/2,yaw:atan2(y,x)},hypot(x,y)*.5,0,2.62,
          min(a.z,b.z)-3.85,max(a.z,b.z)+(st.flat?12.58:10.85),'栈桥');
      }
    }
    for(const {kind,frame:p} of P.TIDE_RAILS?.marks||[]){
      const [r,h]=kind==='entry'?[1.15,9.4]:kind==='sound'?[1.18,8.42]:[2.48,5.53];
      add(p,0,0,r,WATER,p.z+h,'航标');
    }
  }
  function railAt(x,y,r){
    if(!T)return null;
    if(label!==(P.TIDE_RAILS?.marks||boxes))coasts();
    const items=r<=12?shoreGrid.get(Math.floor(x/32)*1024+Math.floor(y/32)):boxes;
    if(!items)return null;
    let top=-Infinity,deck=-Infinity,under=Infinity,kind;
    for(const a of items){
      const u=x-a.x,v=y-a.y,R=a.r+r;
      const dx=max(0,abs(u*a.c+v*a.s)-a.w);
      if(dx>R)continue;
      const dy=max(0,abs(v*a.c-u*a.s)-a.d);
      if(dx*dx+dy*dy>R*R)continue;
      if(a.bottom<=WATER){
        if(a.top>top){top=a.top;kind=a.name;}
      }else{
        deck=max(deck,a.top);
        under=min(under,a.bottom);
      }
    }
    return kind||deck>-Infinity?{top,deck,under,kind}:null;
  }
  // 舷外相机占用的高度小于整艘艇。同一位置从船心所在一侧看岩根与栈桥，
  // 相机臂可以贴着海面转，但不能透过船后的岩石、升降塔或列车。
  function viewBand(x,y,z,pad=.32,site){
    const s=site||A.nearest(x,y).station,b=railAt(x,y,pad);
    let floor=WATER+.87,roof=Infinity;
    if(abs(x-s.x)<=44+pad&&abs(y-s.y)<=44+pad){
      const low=A.height(s,x,y,pad,true);
      if(low>z)roof=low-1.27;
      else floor=max(floor,A.height(s,x,y,pad)+1.04);
    }
    if(b){
      floor=max(floor,b.top+.89);
      if(b.under>z)roof=min(roof,b.under-.92);
      else floor=max(floor,b.deck+.89);
    }
    return {floor,roof};
  }
  // 只在瞄准塔角的那一帧才缩短相机，会在竖屏上跳过整个车厢。把站和桥的
  // 最近切平面提前投到环绕方向。余弦为 u 时，d(2-u) 不超过射线到平面距离 d/u。
  function viewArm(pivot,cx,cy,back){
    if(!T)return back;
    if(label!==(P.TIDE_RAILS?.marks||boxes))coasts();
    const [x,y,z]=pivot;
    let far=back;
    for(const a of boxes){
      const dx=x-a.x,dy=y-a.y;
      if(abs(dx)>far+a.w+a.d+a.r+1||abs(dy)>far+a.w+a.d+a.r+1)continue;
      const h=max(0,a.bottom-z-2.15,z-a.top-2.15)*.62;
      if(h>far)continue;
      const u=dx*a.c+dy*a.s,v=dy*a.c-dx*a.s;
      const p=u-clamp(u,-a.w,a.w),q=v-clamp(v,-a.d,a.d);
      const d=hypot(p,q);
      if(d-a.r+h>far+1)continue;
      const facing=d<.001?0:(p*(a.c*cx+a.s*cy)+q*(a.c*cy-a.s*cx))/d;
      far=min(far,max(4.617,max(0,d-a.r-.89)*(2-facing)+h));
    }
    return far;
  }
  function start(s,target=null,mode='course'){
    const [x,y,z]=s.port;
    const yaw=turn(s.launch.yaw);
    return {x,y,z,yaw,vz:0,speed:0,turn:0,roll:0,pitch:0,power:0,wing:0,rise:0,tm:0,t:0,
      target:target?.key||null,source:s.key,phase:'board',mode,auto:!!target&&mode==='course',view:'chase',range:0,airtime:0,rotor:0};
  }
  const snapshot=f=>Object.fromEntries(keys.map(k=>[k,f[k]]));
  function restore(o){
    if(!o||!o.source||!A.get(o.source)||o.target&&!A.get(o.target)||!phases.includes(o.phase))return null;
    const f=start(A.get(o.source));
    for(const k of keys){
      if(typeof f[k]==='number'&&!Number.isFinite(o[k]))return null;
      f[k]=o[k];
    }
    if(!['chase','cabin','high'].includes(f.view)||typeof f.auto!=='boolean'||f.auto&&(!f.target||!A.get(f.target))||
       hypot(f.x,f.y)>EDGE+50||f.z< -176||f.z>HIGH+8||abs(f.speed)>42||abs(f.vz)>70||f.tm<0||f.t<0)return null;
    if(f.phase==='arrived')f.phase='leave';
    const port=A.get(f.phase==='board'||f.phase==='rise'?f.source:f.target||f.source);
    if((f.phase==='land'||f.phase==='leave')&&(!f.target||!A.get(f.target)))return null;
    f.pitch=clamp(f.pitch,-.23,.23);f.roll=clamp(f.roll,-.407,.407);
    f.speed=clamp(f.speed,-6.5,33.5);f.vz=clamp(f.vz,-39,39);
    if(f.phase==='fly'){
      f.pendingAir=true;
      settle(f);
    }else{
      const [x,y,bottom]=port.port;
      f.x=x;f.y=y;
      if(f.phase==='board'||f.phase==='leave'){f.z=bottom;f.vz=0;}
      else if(f.z<bottom){f.z=bottom;f.vz=0;}
    }
    return f;
  }
  // 旧世界的最低高度是 -168，允许读入。只在第一次真正飞行前校正非法存档，
  // 之后遇到实体只减速或转向，不能直接把飞行中的艇挪到障碍另一侧。
  function settle(f){
    const station=A.nearest(f.x,f.y).station;
    const loaded=A.shells.has(station);
    const q=loaded?airspace(f.x,f.y,f.z):{floor:LOW,roof:HIGH};
    const z=clamp(f.z,q.floor,q.roof);
    if(f.z!==z){f.z=z;f.vz=0;f.speed=0;f.avoid=null;}
    f.pendingAir=!loaded;
  }
  function phase(f,state){f.phase=state;f.tm=0;}
  function command(f,target,auto=true){
    if(['land','leave','arrived'].includes(f.phase))return false;
    f.avoid=null;
    f.target=target?.key||null;
    f.auto=!!target&&auto;f.mode=f.auto?'course':'manual';
    return true;
  }
  function takeOver(f){
    if(f.phase==='fly'||f.phase==='rise'){
      f.avoid=null;f.auto=false;f.mode='manual';return true;
    }
    return false;
  }
  function airspace(x,y,z,r=SPAN){
    const s=A.nearest(x,y).station,rail=railAt(x,y,r);
    const terrain=abs(s.x-x)<=44+r&&abs(s.y-y)<=44+r?A.height(s,x,y,r):-Infinity;
    const floor=max(LOW,(rail?.top??-Infinity)+KEEL);
    let top=terrain+KEEL,under=Number.isFinite(terrain)?A.height(s,x,y,r,true)-HEAD:Infinity;
    let upper=(rail?.deck??-Infinity)+KEEL,ceiling=(rail?.under??Infinity)-HEAD;
    // 岩根、桥下、站顶可以重叠。合并相交的禁入高度，不能用离哪一端更近来穿过桥板。
    if(ceiling<under){[under,ceiling]=[ceiling,under];[top,upper]=[upper,top];}
    const q={s,floor,roof:HIGH,kind:rail?.kind};
    if(!(top>floor||upper>floor))return q;
    let dist=Infinity;
    function room(a,b){
      if(b<a+.045)return;
      const d=max(a-z,z-b,0);
      if(d<dist){dist=d;q.floor=a;q.roof=b;}
    }
    room(floor,min(under,HIGH));
    room(max(floor,top),min(ceiling,HIGH));
    room(max(floor,top,upper),HIGH);
    if(rail&&Number.isFinite(rail.deck)&&(q.floor===rail.deck+KEEL||q.roof===rail.under-HEAD))q.kind='栈桥';
    return q;
  }
  function heightAhead(x,y,yaw,range,clearance=5.8,level=Infinity){
    const c=cos(yaw),s=sin(yaw);
    let z=-Infinity;
    for(let d=0;d<=range+.01;d+=5.3){
      const a=x+c*d,b=y+s*d,k=A.nearest(a,b).station;
      const rail=railAt(a,b,clearance);
      if(rail)z=max(z,rail.top,level<=rail.under-HEAD?-Infinity:rail.deck);
      if(abs(k.x-a)>44+clearance||abs(k.y-b)>44+clearance)continue;
      const high=A.height(k,a,b,clearance);
      if(high>z&&(level>=high||level>A.height(k,a,b,clearance,true)-HEAD))z=high;
    }
    return z;
  }
  // 收翼起降，先沿系缆垂直升空，到树冠上方再放开水平控制。
  function onTop(s){
    const [x,y,z]=s.port,a=railAt(x,y,6.2);
    return max(z+29,A.height(s,x,y,11.5)+17,a?max(a.top,a.deck)+10:-Infinity);
  }
  const shipAt=f=>[f.x,f.y,f.z];
  const focus=f=>A.get(f.target||f.source);
  function boarding(s){return .82+.43*s.berth.offset;}
  // 岸上先回身再抬脚。保持既有板面速度与存档中的实际行走时间，转身只影响本次上船。
  const stepDelay=yaw=>.515*abs(yaw||0)/Math.PI;
  function approachYaw(yaw,time){
    if(!yaw)return 0;
    const t=clamp(time/(.204+.749*abs(yaw)/Math.PI),0,1);
    // 起止两头缓转，中间恒速。手、身体和角色的眼睛共用这段角速度。
    const r=.18,q=t<r?t*t/(2*r):t>1-r?1-r-(1-t)**2/(2*r):t-r*.5;
    return yaw*(1-q/(1-r));
  }
  // 起航前先看手柄，松闸后目光随船头抬起。两个视角复用同一段低头动作。
  function helmLook(f){
    if(f.phase!=='board'&&f.phase!=='rise')return 0;
    const t=f.phase==='board'?f.tm-boarding(A.get(f.source)):1.09+f.tm;
    return ease((t+.154)/.747)*(1-ease((t-.988)/.772));
  }
  function crossing(f){
    if(!['board','leave'].includes(f.phase))return;
    const up=f.phase==='board',s=A.get(up?f.source:f.target);
    const t=up?f.tm/boarding(s):1-(f.tm-1.08)/boarding(s);
    return {offset:s.berth.offset,sill:s.launch.z-s.berth.z,progress:clamp(t,0,1),leaving:!up,
      facing:up?approachYaw(f.stroll?.turn,f.t):0,entry:up?f.stroll?.turn||0:0};
  }
  function lift(f,altitude,dt,rate){
    const diff=altitude-f.z,d=abs(diff);
    const vel=Math.sign(diff)*min(rate,sqrt(46*d),.491+2.64*d);
    f.vz=approach(f.vz,vel,dt*34);
    f.z+=clamp(f.vz*dt,min(0,diff),max(0,diff));
    return d<.011&&abs(f.vz)<1.2;
  }
  // 从岩根或桥下接管时先探一条能平着驶出的航向。柱、塔与海面可能挤掉直线出口。
  // 只在请求领航、出口失效时探路；中途接管立即取消。退出以前先收低，到开口后再抬头。
  function passage(f,near){
    const s=near.s,x=f.x-s.x,y=f.y-s.y;
    const out=hypot(x,y)<.04?f.yaw:atan2(y,x);
    for(let i=0;i<32;i++){
      const yaw=out+Math.ceil(i/2)*(i%2?1:-1)*Math.PI/16,c=cos(yaw),d=sin(yaw);
      let floor=near.floor,roof=near.roof,open=0;
      for(let k=1;k<=92;k++){
        const u=f.x+c*k,v=f.y+d*k;
        const q=airspace(u,v,clamp(f.z,floor,roof),SPAN+.09);
        floor=max(floor,q.floor);roof=min(roof,q.roof);
        if(roof-floor<.061)break;
        open=q.roof===HIGH?open+1:0;
        if(open>=6){
          const margin=min(.32,(roof-floor)*.29);
          return {s,to:[u,v],floor,roof,level:clamp(f.z,floor+margin,roof-margin)};
        }
      }
    }
    return null;
  }
  function escapeLeg(f,near){
    if(!f.avoid&&near.roof<HIGH){
      f.avoid=passage(f,near);
      if(!f.avoid){
        f.warning='前方净空不足 · 收帆转向';
        return {yaw:f.yaw,d:0,goal:f.z,halt:true};
      }
    }
    if(!f.avoid)return null;
    const {s,to,floor,roof,level}=f.avoid;
    const dx=to[0]-f.x,dy=to[1]-f.y,d=hypot(dx,dy);
    if(near.roof===HIGH&&d<5.6){
      const goal=min(HIGH-7,max(58,s.h+61));
      if(f.z>goal-5){f.avoid=null;return null;}
      f.warning='绕过岛缘 · 爬升后返航';
      return {yaw:f.yaw,d,goal,halt:true};
    }
    const halt=f.z<floor+.011||f.z>roof-.011;
    f.warning=near.kind==='栈桥'?'桥面下方 · 先驶离栈桥':'岩根下方 · 先绕到岛外';
    return {yaw:atan2(dy,dx),d,goal:level,halt};
  }
  function step(f,dt,input={},env={}){
    dt=clamp(dt,0,.12);
    while(dt>1e-7){
      const h=min(dt,1/60);
      advance(f,h,input,env);dt-=h;
    }
    return f;
  }
  function advance(f,dt,k,env){
    if(f.phase==='arrived')return;
    if(f.pendingAir)settle(f);
    f.t+=dt;f.tm+=dt;
    f.rotor+=dt*(1.45+16*f.power+9*abs(f.speed)/32);
    const s=focus(f);
    if(f.phase==='board'){
      const across=boarding(A.get(f.source));
      if(f.stroll?.turn)f.tm=max(0,f.t-stepDelay(f.stroll.turn));
      f.rise=ease((f.tm-across)/1.02);f.power=ease((f.tm-across)/1.12)*.34;
      if(f.tm>=across+1.09){f.rise=1;phase(f,'rise');}
      return;
    }
    if(f.phase==='leave'){
      f.power=.32*(1-ease(f.tm/.83));f.rise=1-ease(f.tm/1.02);
      if(f.tm>=1.08+boarding(s)){phase(f,'arrived');}
      return;
    }
    if(f.phase==='rise'||f.phase==='land'){
      const up=f.phase==='rise',port=up?A.get(f.source):s,top=onTop(port),bottom=port.port[2];
      const facing=up?(f.target&&f.z>=bottom+9?A.course(shipAt(f),s).yaw:f.yaw):turn(s.launch.yaw);
      const angle=turn(facing-f.yaw);
      f.yaw=turn(f.yaw+clamp(angle,-1.15*dt,1.15*dt));
      f.turn=drift(f.turn,0,6,dt);f.roll=drift(f.roll,0,6,dt);f.pitch=drift(f.pitch,0,6,dt);
      const goal=up?top:bottom,clear=max(bottom+12,A.height(port,f.x,f.y,5.7)+6);
      const span=ease((f.z-clear)/max(6,top-clear-1));
      f.wing=approach(f.wing,span,dt*1.37);f.power=drift(f.power,up?.91:.32,4.87,dt);
      if(lift(f,goal,dt,up?24:18)&&abs(angle)<.012&&abs(f.wing-(up?1:0))<.01){
        f.z=goal;f.vz=0;f.yaw=facing;f.wing=up?1:0;
        phase(f,up?'fly':'leave');
      }
      return;
    }
    f.airtime+=dt;
    f.warning='';f.steering=false;
    const ctrl=(k.throttle||k.steer||k.climb||k.boost);
    if(ctrl)takeOver(f);
    const near=airspace(f.x,f.y,f.z);
    const bypass=f.auto?escapeLeg(f,near):null;
    const {yaw,d}=bypass||A.course(shipAt(f),s),ctrlYaw=k.steer||0;
    let delta=ctrlYaw,desired=k.throttle>0?(k.boost?32:20):k.throttle<0?-6.5:0;
    let vz=(k.climb||0)*(k.boost?38:24),brake=k.brake||false;
    let goal=f.z;
    const radial=hypot(f.x,f.y);
    if(f.auto){
      const theta=turn(yaw-f.yaw);
      delta=clamp(theta*1.96,-1,1);
      desired=min(26,sqrt(16.2*d),d*1.39)*max(0,cos(theta)*1.16-.16);
      if(abs(theta)>.83)desired=0;
      const altitude=onTop(s);
      const crest=heightAhead(f.x,f.y,yaw,min(96,d+3),8);
      const cruise=max(altitude+6,crest+25,64);
      goal=clamp(mix(altitude,cruise,ease((d-6)/56)),LOW,HIGH-4);
      if(bypass){
        goal=bypass.goal;desired=min(15,desired);
        if(d<.85||bypass.halt)desired=0;
      }
      if(!bypass&&d<.26){
        // 最后不足一只爪长的横向修正也连续推进，不能借选航点瞬移。
        const nx=approach(f.x,s.port[0],dt*.82),ny=approach(f.y,s.port[1],dt*.82);
        f.range+=hypot(nx-f.x,ny-f.y);f.x=nx;f.y=ny;
        f.speed=approach(f.speed,0,dt*24);f.roll=drift(f.roll,0,4.4,dt);f.turn=drift(f.turn,0,6,dt);
        if(abs(f.z-altitude)>.2)lift(f,altitude,dt,16);
        else f.vz=approach(f.vz,0,dt*40);
        f.power=drift(f.power,.44,4.3,dt);
        if(env.ready===false)f.warning='靠近泊位，等引航灯亮起';
        else if(f.x===s.port[0]&&f.y===s.port[1]&&abs(f.vz)<.24&&abs(f.z-altitude)<.36&&abs(f.speed)<.01)phase(f,'land');
        return;
      }
      if(f.z<goal-18&&d<60)desired=min(desired,6.5);
      vz=clamp(1.84*(goal-f.z),-27,34);
    }else if(radial>EDGE-40){
      const back=turn(atan2(-f.y,-f.x)-f.yaw);
      const w=ease((radial-EDGE+40)/32);
      delta=mix(delta,clamp(back*2.4,-1,1),w);
      desired=mix(desired,12*max(0,cos(back)),w);
      f.warning='外海逆风 · 收帆转向群岛';
    }
    if(brake){desired=0;vz=0;delta=0;}
    f.turn=drift(f.turn,delta,5.69,dt);
    f.steering=abs(f.turn)>.04;
    const angular=f.turn*(1.49-.52*min(1,abs(f.speed)/31));
    f.yaw=turn(f.yaw+angular*dt);
    const c=cos(f.yaw),b=sin(f.yaw),wind=clamp(env.wind||0,0,1);
    const push=wind*(.96*c+.29*b),drive=!f.auto&&desired>0?desired*(1+.041*push):desired;
    const decel=brake?24:f.auto?15.7:9.27;
    f.speed=approach(f.speed,drive,dt*(abs(drive)>abs(f.speed)?10.73:decel));
    const speed=Math.abs(f.speed);
    // 低空先预判前方林梢，给艇足够的制动和上升距离。岛下的风道不主动拉回上空。
    const look=min(65,6+speed*.62+.038*speed*speed);
    if(near.roof===HIGH&&!bypass&&!brake&&(speed>.03||f.auto)){
      const high=heightAhead(f.x,f.y,f.yaw+(f.speed<0?Math.PI:0),look,6.16,f.z);
      if(high>f.z-8){
        const assist=clamp((high+11-f.z)*2,0,39);
        vz=max(vz,assist);f.warning='前方净空不足 · 正在爬升';
        if(high>f.z+14)f.speed=approach(f.speed,0,dt*31);
      }
    }
    if(vz<0)vz=max(vz,-sqrt(69*max(0,f.z-near.floor)));
    if(vz>0)vz=min(vz,sqrt(69*max(0,near.roof-f.z)));
    f.vz=approach(f.vz,vz,dt*(brake?52:38));
    const dz=f.vz*dt,rawZ=f.z+dz;
    const z=clamp(rawZ,near.floor,near.roof);
    if(z!==rawZ){
      f.vz=0;
      if(!f.warning)f.warning=z===LOW?'贴近海面 · 向上飞':z===HIGH?'上升气流已到尽头':
        near.kind?'留意'+near.kind:'留意岩壁';
    }
    if(!f.warning&&f.z<LOW+.18&&k.climb<0)f.warning='贴近海面 · 向上飞';
    f.z=z;
    let x=f.x+c*f.speed*dt,y=f.y+b*f.speed*dt;
    const at=airspace(x,y,z);
    // 航图边沿之外的旧存档仍可逆风回到界内，不能越界后连向内的一步也拒绝。
    if(z<at.floor||z>at.roof||hypot(x,y)>max(EDGE,radial)){
      x=f.x;y=f.y;f.speed=0;
      if(bypass)f.avoid=null;
      f.warning=at.kind?'前方是'+at.kind+' · 转向或升高':'前方不通 · 转向或升高';
    }
    f.range+=hypot(x-f.x,y-f.y);
    f.x=x;f.y=y;
    f.power=drift(f.power,.231+.612*speed/32+.14*max(0,f.vz)/38,3.1,dt);
    f.roll=drift(f.roll,f.turn*(.117+.29*min(1,speed/25)),4.41,dt);
    f.pitch=drift(f.pitch,clamp(.0056*f.vz+.003*(desired-f.speed),-.23,.23),4.28,dt);
    f.wing=approach(f.wing,1,dt*1.4);
  }
  P.SAILING={start,command,takeOver,step,snapshot,restore,airspace,viewBand,viewArm,onTop,focus,shipAt,crossing,stepDelay,approachYaw,helmLook,WATER,LOW,HIGH,EDGE};
})();
