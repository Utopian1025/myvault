// 潮汐线步行、乘降和行车。桥、升降笼、站台、过道用一条连续步带。
// +y 朝岛岸，x 沿正向车身，进车始终朝 -y。回程沿原线倒行，座椅和车门不瞬移。
(function(){
  'use strict';
  const P=window.PP,T=P.TIDEWAY,{abs,min,max,hypot,sin,cos,PI,atan2}=Math;
  const clamp=(v,a,b)=>max(a,min(v,b)),ease=v=>{v=clamp(v,0,1);return v*v*(3-2*v);};
  const turn=v=>atan2(sin(v),cos(v)),approach=(x,y,k)=>x+clamp(y-x,-k,k);
  const face=(x,y,k)=>turn(x+clamp(turn(y-x),-k,k));
  const upper=st=>T.BRINK+st.length,lower=T.FLOOR;
  const cage=(st,up)=>({z:up?st.height:lower,topOpen:st.flat||up?1:0,bottomOpen:st.flat||!up?1:0,to:0,clock:0});
  const byWindow=(f,side)=>P.TIDE_CAR.seats.find(s=>s.side===side&&cos(s.yaw)*f.dir>0&&abs(s.x)<6);
  // 只在第一次找座时比较两侧。沿真实线路取九处，考虑岛在视野里的大小和方向。
  // 岸景很远时优先让窗外有开阔水面；日落日出时再考虑低处的太阳。
  // 玩家坐稳、换侧、转头和折返，一律不替他转镜头或搬座位。
  function panorama(f,light){
    const {run}=f.leg,results=[];
    const sun=light?.sun;
    for(const side of [-1,1]){
      const seat=byWindow(f,side);
      let score=0,points=0;
      for(let j=0;j<9;j++){
        const t=T.ride(f.leg,run.duration*(.14+j*.09));
        const eye=T.point(t,seat.x,seat.y,7),yaw=t.yaw+seat.yaw,c=cos(yaw),s=sin(yaw);
        let best=0;
        for(const isle of P.AIRWAYS.all){
          const x=isle.x-eye.x,y=isle.y-eye.y,r=hypot(x,y);
          if(r>362||x*c+y*s<=0)continue;
          const a=abs(atan2(y*c-x*s,x*c+y*s));
          const p=abs(atan2((isle.h-eye.z)/T.K,r)+.086);
          best=max(best,min(1,95/max(.01,r))**1.5*max(0,1-a*.924)*max(0,1-p*1.13));
        }
        if(best>.1)points++;
        score+=best;
        if(sun&&sun[2]>-.048&&sun[2]<.336){
          const a=abs(atan2(sun[1]*c-sun[0]*s,sun[0]*c+sun[1]*s));
          score+=.393*max(0,1-abs(a-.26)*1.2)*(1-(light.cloud||0)*.85)*max(0,1-sun[2]*2);
        }
      }
      results.push({seat:seat.id,score,points});
    }
    return results;
  }
  function chosen(f,side){
    if(side)return byWindow(f,side).id;
    const env=P.env?.get?.();
    const light=env&&P.HORIZON?.siteLight?.(env,f.st.id)?.solar;
    const [sea,land]=panorama(f,light);
    return land.score>sea.score+.527?land.seat:sea.seat;
  }
  // 行车表和车票共用同一套开闭门、经停时间。候车时只报发车后的车程，
  // 列车已经离站时算到下一站的剩余时间，选身后的站要计入折返经停。
  const doors={before:.29,slide:.984,close:1.36,dwell:10.7};
  function tripTime(f,target){
    if(!f?.st||!target)return null;
    const set=f.moving||f.phase==='close',here=set?f.next:f.st;
    const step=doors.before+doors.slide+doors.dwell+doors.close;
    let duration=set?max(0,f.leg.run.duration-(f.moving?f.timer:0)):0;
    const lo=min(here.index,target.index),hi=max(here.index,target.index);
    for(let j=lo;j<hi;j++){
      if(set||j>lo)duration+=step;
      duration+=T.runs[j].duration;
    }
    return duration;
  }
  function start(st,{x=0,d=0,yaw=-PI/2,pitch=-.086,dir=1,auto=true}={}){
    const leg=T.service(st,dir);
    const f={st,next:leg.next,dir:leg.dir,leg,train:T.car(st.s,0,leg.dir),
      x:clamp(x,-.87,.87),y:upper(st)-clamp(d,0,st.length),yaw,pitch,
      time:0,speed:0,distance:0,hoist:cage(st,true),door:1,moving:false,phase:'wait',timer:0,
      intention:auto?'aboard':'',seat:-1,request:-1,bench:-1,restAt:-1,sit:0,seating:0,leaving:false,
      goal:null,returned:false,boarded:false,exited:false,clock:0};
    return f;
  }
  // 车窗和车票预取共享此距离。距岛心更远时，该岛实景的绘制权重恰为零。
  const shoreRadius=s=>min(s.change,102);
  const near=(st,q)=>{
    if(!st||q?.lv!==1||abs(q.z-st.berth.z)>1.4)return null;
    const b=st.berth,c=cos(b.out),s=sin(b.out),a=q.u-b.u,d=q.v-b.v;
    return {along:a*c+d*s,across:d*c-a*s};
  };
  const inside=f=>f.y<3.385,aboard=f=>f.y<=2.028;
  const passable=f=>f.door===1&&!f.moving&&f.phase!=='close';
  const station=f=>f.y>=T.BRINK?'bridge':f.y>9.94?'lift':inside(f)?'car':'platform';
  function frame(f){
    if(f.y>=T.BRINK){
      const v=T.bridge(f.st,upper(f.st)-f.y);
      return {base:{x:v.x,y:v.y,z:v.z,yaw:v.yaw+PI*.5},x:f.x,y:0,z:0};
    }
    return {base:inside(f)?f.train:f.st,x:f.x,y:f.y,z:f.y>9.94?f.hoist.z:lower};
  }
  function stand(f,x,y){
    if(!Number.isFinite(x+y))return false;
    const d=abs(x),l=f.hoist;
    if(y>=T.BRINK)return l.topOpen===1&&y<=upper(f.st)+.005&&d<=.89+.078*ease((y-T.BRINK)/1.1);
    if(y>9.94){
      if(l.to)return y>=10.55&&y<=12.93&&d<=1.18;
      if(l.topOpen<1&&y>12.93||l.bottomOpen<1&&y<10.55)return false;
      return d<=(y>12.93?.89:1.18);
    }
    if(y>=9.05&&l.bottomOpen<1)return false;
    if(y>=3.89)return P.TIDESTOP.clear(f.st.key,1,x,y);
    const pass=passable(f);
    if(y>3.28)return pass&&d<=.737;
    return P.TIDE_CAR.walkable(x,y,pass?1:0);
  }
  function aboardSafe(f){
    return aboard(f)&&f.intention!=='leave'&&!f.leaving;
  }
  function reverse(f,dir){
    if(f.moving||f.phase==='close')return false;
    const leg=T.service(f.st,dir);
    // 终点调换驾驶端，不要把正在看的镜头甩到车的另一端。
    if(f.dir!==leg.dir&&inside(f)&&(f.view==='chase'||f.view==='high'||f.arm>0)&&f.chase==null)
      f.chase=f.dir>0?1.027:PI-1.027;
    f.leg=leg;f.dir=leg.dir;f.next=leg.next;
    f.train=T.car(f.st.s,0,f.dir);
    return true;
  }
  const seated=f=>f.seat!==-1||f.bench>=0;
  const benches=f=>P.TIDESTOP.bench(f.st.key,f.st.side);
  const sitting=f=>f.bench>=0?benches(f)[f.bench]:null;
  function unseat(f){
    if(seated(f)&&(f.lookYaw||f.lookPitch))f.restGaze=true;
    if(seated(f)&&f.sit>0)f.seating=-1;
    else{f.bench=f.seat=-1;f.sit=f.seating=0;}
  }
  function waitSeat(f,id){
    if(station(f)!=='platform'||f.moving||f.door!==1||f.returned)return false;
    const floor=benches(f);
    // 靠近时就近坐。直接从升降笼走出时先让外侧的海景席。
    const a=floor[1]?.approach;
    if(id==null)id=f.bench>=0?1-f.bench:a&&hypot(f.x-a.x,f.y-a.y)<1.2?1:0;
    if(!floor[id])return false;
    if(seated(f))unseat(f);
    f.leaving=false;f.goal=null;f.request=-1;
    f.restAt=id;f.intention='bench';return true;
  }
  function askSeat(f,id){
    if(!P.TIDE_CAR.seats[id]||f.leaving||f.returned)return false;
    if(seated(f))unseat(f);
    f.restAt=-1;f.request=id;f.intention='aboard';
    return true;
  }
  function leave(f){
    f.goal=null;
    if(f.moving||f.phase==='close'||f.phase==='open'){
      f.goal=f.next.key;
      if(f.phase==='open')f.goal=f.st.key;
      return;
    }
    f.timer=0;f.phase='wait';f.leaving=true;
    unseat(f);
    f.request=f.restAt=-1;f.intention='leave';
  }
  function destination(f,st){
    if(!st)return;
    if(!f.moving&&f.phase!=='close'){
      if(st===f.st){leave(f);return;}
      reverse(f,st.index-f.st.index);
    }
    f.goal=st.key;f.leaving=false;
    if(!aboard(f)||f.intention==='leave'||f.phase==='wait'&&f.seat<0)askSeat(f,chosen(f));
    else if(f.phase==='dwell')f.timer=min(f.timer,2.3);
  }
  function use(f,action,id){
    if(!f||f.returned)return;
    switch(action){
      case 'travel': destination(f,T.stop(id));break;
      case 'bench':waitSeat(f,id);break;
      case 'window': askSeat(f,id??chosen(f));break;
      case 'swap':{
        if(f.bench>=0){waitSeat(f);break;}
        const s=P.TIDE_CAR.seats[f.seat];
        if(s)askSeat(f,P.TIDE_CAR.seats.find(a=>a.x===s.x&&a.side===-s.side).id);
        else askSeat(f,chosen(f,1));
        break;
      }
      case 'reverse':if(reverse(f,-f.dir)){f.goal=null;if(f.phase==='dwell')f.timer=max(f.timer,6);}break;
      case 'stand':
        f.leaving=false;f.intention='';f.request=f.restAt=-1;unseat(f);break;
      case 'return':
        if(f.moving||f.phase==='close'){
          if(f.goal===f.next.key)f.goal=null;else leave(f);
        }else leave(f);
        break;
      case 'use':
        if(f.moving||f.phase==='close'){
          f.goal=f.goal===f.next.key?null:f.next.key;
        }else if(f.phase==='open'||f.boarded&&f.phase==='dwell'){
          leave(f);
        }else if(f.phase==='dwell'&&aboardSafe(f)){
          f.timer=0;
        }else if(f.leaving||f.intention==='leave'){
          f.leaving=false;f.intention='aboard';
        }else if(f.seat<0)askSeat(f,chosen(f));
        break;
      case 'cancel':
        if(f.intention){f.intention='';f.request=f.restAt=-1;f.leaving=false;}
        else f.goal=null;
        break;
    }
  }
  function hoistStep(f,dt){
    if(f.st.flat)return false;
    const h=f.hoist;
    const down=h.topOpen===1;
    // 只有跨过敞开的一侧才算出笼。靠另一侧栏杆转身仍在当前层。
    if(!h.to&&(h.bottomOpen===1&&f.intention==='aboard'||down&&f.intention==='leave')){
      h.parked=true;
      return false;
    }
    if((down?f.y-T.LIFT:T.LIFT-f.y)>.931||down&&f.intention==='aboard'||!down&&f.intention==='leave')h.parked=false;
    if(!h.to&&!h.parked&&abs(f.y-T.LIFT)<.71&&abs(f.x)<=1.18){
      h.to=down?-1:1;h.clock=0;
    }
    if(!h.to)return false;
    const destination=h.to>0?f.st.height:lower,start=h.to>0?lower:f.st.height;
    const t=h.clock+=dt,period=2.86+abs(destination-start)/13.5;
    const close=1-ease((t-.33)/.82),open=ease((t-period-1.265)/.82);
    h.topOpen=h.to>0?open:close;h.bottomOpen=h.to>0?close:open;
    h.z=start+(destination-start)*ease((t-1.19)/period);
    f.y=approach(f.y,T.LIFT,dt*1.76);
    f.x=approach(f.x,0,dt*.87);
    if(t>=period+2.12){
      h.z=destination;h.to=0;h.clock=0;
      // 从笼心离开一次才可反向开动，防止静止等候时立即往返。
      h.parked=true;
    }
    return true;
  }
  function dispatch(f,dt){
    if(!aboardSafe(f)&&f.phase==='dwell'){f.phase='wait';f.timer=0;}
    if(f.phase==='wait'&&aboardSafe(f)&&(!f.intention||f.seat!==-1)){
      f.phase='dwell';f.timer=f.boarded?doors.dwell:7.8;
    }
    if(f.phase==='dwell'&&!f.selecting&&(f.timer-=dt)<=0){
      f.phase='close';f.timer=0;f.door=1;
    }else if(f.phase==='close'){
      f.timer+=dt;f.door=1-ease(f.timer/1.02);
      if(f.timer>=doors.close){f.phase='run';f.timer=0;f.boarded=true;f.moving=true;}
    }else if(f.phase==='run'){
      f.timer=min(f.timer+dt,f.leg.run.duration);
      f.train=T.ride(f.leg,f.timer);
      if(f.timer>=f.leg.run.duration){
        f.st=f.next;f.hoist=cage(f.st,false);f.timer=0;
        f.moving=false;f.phase='open';
        const goal=f.goal&&T.stop(f.goal);
        reverse(f,goal&&goal!==f.st?goal.index-f.st.index:f.dir);
      }
    }else if(f.phase==='open'){
      f.timer+=dt;f.door=ease((f.timer-doors.before)/doors.slide);
      if(f.door===1){
        f.phase='dwell';f.timer=doors.dwell;
        if(f.goal===f.st.key)leave(f);
      }
    }
  }
  function stride(f,x,y){
    if(!stand(f,x,y))return false;
    const d=hypot(x-f.x,y-f.y);
    f.distance+=d;f.x=x;f.y=y;
    return true;
  }
  function guide(f,dt,waitShore){
    const departing=f.intention==='aboard',st=f.st;
    // 过道和站台都只在门前横穿。座位间斜穿会撞靠背，先走到面前再转身。
    let x=0,y;
    const rest=f.intention==='bench'&&benches(f)[f.restAt];
    if(rest&&abs(f.x-rest.approach.x)<.017){
      const spot=rest.approach;
      x=spot.x;y=spot.y;
      if(abs(f.y-y)<.014){
        f.yaw=face(f.yaw,rest.yaw,dt*3.36);
        if(abs(turn(f.yaw-rest.yaw))<.025){
          f.x=x;f.y=y;f.yaw=rest.yaw;f.bench=rest.id;
          f.restAt=-1;f.intention='';f.seating=1;
        }
        return;
      }
    }else if(rest&&f.y<=3.957&&abs(f.x)>10.994){
      // 站台末端挡风板前只剩一条窄边。沿边走回柱内，才能转向后排的长凳。
      x=Math.sign(f.x)*10.81;y=f.y;
    }else if(rest&&f.y<=5.39){
      if(f.y<4.78){x=f.x;y=4.935;}else{x=rest.approach.x;y=f.y;}
    }else if(f.y>=3.325){
      if(abs(f.x)>1.157&&f.y>5.39&&f.y<=9.94){
        // 行李架和廊柱在站台后半。朝最近一侧绕开柱子，再沿外面的通道走回车门。
        y=4.935;x=f.x;
        if(!stand(f,x,y)||!straight(f,x,y)){
          const left=abs(f.x)-.775,right=abs(f.x)+.775;
          const sign=Math.sign(f.x);
          const clear=[left,right,left-.68,right+.67].find(v=>straight(f,v*sign,f.y)&&straightFrom(f,v*sign,f.y,v*sign,y));
          if(clear!=null){x=clear*sign;y=f.y;}
        }
      }else if(rest){x=f.x;y=4.935;}
      else if(abs(f.x)>.009)y=f.y;
      else if(f.y>9.94&&f.y<T.BRINK&&(departing?f.hoist.bottomOpen:f.hoist.topOpen)<1){
        // 手动走到关着的那扇门后再选目的地，先回笼心触发升降，不能抵着门等。
        y=T.LIFT;
      }else y=departing?0:upper(st);
    }else if(!departing){
      if(abs(f.x)>2.105&&abs(f.y)>.018){x=f.x;y=0;}
      else if(abs(f.x)>.01)y=abs(f.x)>2.105?0:f.y;
      else y=upper(st);
    }else{
      if(f.request===-1)f.request=chosen(f);
      const s=P.TIDE_CAR.seats[f.request],p=s.approach;
      if(abs(f.x-p.x)<.016&&abs(f.y-p.y)<.014){
        f.yaw=face(f.yaw,s.yaw,dt*3.56);
        if(abs(turn(f.yaw-s.yaw))<.025){
          f.x=p.x;f.y=p.y;f.yaw=s.yaw;f.seat=s.id;
          f.request=-1;f.intention='';f.seating=1;
        }
        return;
      }
      if(abs(f.x-p.x)<.016){x=p.x;y=p.y;}
      else if(abs(f.y)>.011){x=f.x;y=0;}
      else {x=p.x;y=0;}
    }
    // 实景尚未可走时从桥中眺望站口。读档若已比停步点更靠岸，就地等，
    // 不往回拉。沿途仍按正常规则过门和乘梯，场景一就绪便迈完余程。
    const restOnBridge=waitShore&&f.intention==='leave'&&y===upper(st);
    if(restOnBridge)y=max(f.y,y-min(5.8,st.length*.59));
    const dx=x-f.x,dy=y-f.y,d=hypot(dx,dy);
    if(d<.00001)return;
    const desired=atan2(dy,dx);
    f.yaw=face(f.yaw,desired,dt*3.11);
    const align=clamp((cos(desired-f.yaw)+.23)*1.4,.26,1);
    const velocity=f.y>=T.BRINK?3.44:f.y>3.3?3.03:2.625;
    const pace=restOnBridge?min(velocity,.275+Math.sqrt(10.1*d)):velocity;
    const k=min(boardingStride(f,align*dt*pace,dt)/d,1);
    if(!stride(f,f.x+dx*k,f.y+dy*k)){
      f.blocked=(f.blocked||0)+dt;
      if(f.blocked>.56){f.intention='';f.leaving=false;f.request=f.restAt=-1;}
    }else f.blocked=0;
  }
  function straightFrom(f,a,b,x,y){
    const n=Math.ceil(hypot(a-x,b-y)/.077);
    for(let i=1;i<=n;i++)if(!stand(f,a+(x-a)*i/n,b+(y-b)*i/n))return false;
    return true;
  }
  const straight=(f,x,y)=>straightFrom(f,f.x,f.y,x,y);
  // 如果旅客回头看着岸边再选上车，最后一步边转头边收肩。角度越大，过门步子越小；
  // 面朝车门正常走不减速，自己按方向接手也不受限制。
  function boardingStride(f,d,dt){
    if(f.intention!=='aboard'||inside(f)||f.chase==null||f.view!=='chase'&&f.view!=='high')return d;
    if(f.y>4.21+d||abs(f.x)>1.54+d)return d;
    const t=clamp((max(f.y-3.41,abs(f.x)-.737)-d*.5)/.793,0,1);
    const turnRate=hypot(shoulderArc(f,f.yaw),(f.elevation??-.198)-f.pitch)*6*t*(1-t)/.793;
    return min(d,dt*4.257/max(.1,turnRate));
  }
  // 门前转身的过程中，正后方是同一个方向。保留上一步转到哪一侧，不能
  // 在 ±π 处用反向半圈重算，否则轻推方向键会横跳大半个屏幕。
  function shoulderArc(f,body){
    const delta=f.chase-body;
    return f.quayArc==null?turn(delta):f.quayArc+turn(delta-f.quayArc);
  }
  const quayArm=f=>ease(max(f.y-3.41,abs(f.x)-.737)/.793);
  const quayYaw=(f,body=f.yaw)=>f.chase==null?body:turn(body+shoulderArc(f,body)*quayArm(f));
  function walk(f,dt,{forward=0,right=0,run=false}){
    const norm=hypot(forward,right);
    if(norm<.001)return;
    const speed=dt*(run?4.75:3.03)/max(1,norm);
    // 在廊道里拖动了跟随镜头，向前键应沿着屏幕前方。身子随后转正。
    // 车外环看是整车取景，不能改变车里乘客的方向。跨门使用同一段收肩角。
    const manual=f.chase!=null&&!inside(f)&&(f.view==='chase'||f.view==='high');
    const heading=manual?quayYaw(f):f.yaw;
    if(manual)f.yaw=face(f.yaw,heading,dt*5.38);
    const dx=(cos(heading)*forward-sin(heading)*right)*speed,dy=(sin(heading)*forward+cos(heading)*right)*speed;
    const lim=min(upper(f.st),f.y+dy);
    if(!stride(f,f.x+dx,lim)){
      if(inside(f)&&abs(dx)>abs(dy)){
        const p=P.TIDE_CAR.guideStep(f.x,f.y,f.x+dx,lim,passable(f)?1:0);
        if(p&&stride(f,p[0],p[1]))return;
      }
      if(abs(dx)>1e-5)stride(f,f.x+dx,f.y);
      if(abs(dy)>1e-5)stride(f,f.x,lim);
    }
  }
  const carriageAngle=f=>f.chase??(f.dir>0?1.027:PI-1.027);
  const retreat=f=>ease(min(f.arm??1,hypot(f.x*.682,3.385-f.y)/3.365));
  function cameraStep(f,was,dt){
    const cabin=inside(f),outer=f.view==='chase'||f.view==='high';
    if(cabin!==was){
      // 跨过门槛时，身后的窄通道本来就收到了眼位。记住站台的跟随视角，
      // 到窗边后再由玩家决定何时看车外，避免上车瞬间向海上飞出十几格。
      if(cabin){
        if(outer){f.quayFollow=true;f.view='eyes';}
      }else{
        if(f.quayFollow||outer)f.view='chase';
        delete f.quayFollow;
      }
      delete f.arm;delete f.chase;delete f.elevation;
    }else if(cabin&&f.arm!=null){
      // 已经选了本站下车，趁开门回到座位，等朝向稳定后再转身离座。
      const opening=f.phase==='open'&&f.goal===f.st.key;
      const target=outer&&!f.leaving&&!opening?1:0;
      f.arm=approach(f.arm,target,dt/1.08);
      if(!outer&&f.arm===0){delete f.arm;delete f.chase;delete f.elevation;}
    }
    if(f.restGaze){
      f.lookYaw=approach(f.lookYaw||0,0,dt*2.98);
      f.lookPitch=approach(f.lookPitch||0,0,dt*2.175);
      if(!f.lookYaw&&!f.lookPitch)delete f.restGaze;
    }
    // 乘客恰好在镜头穿窗时转身。相对方向跨过正后方也要沿原侧绕，
    // 不能每帧重新选最短弧，那会在夹角越过半圈时瞬间从左跳到右。
    if(cabin&&f.arm!=null&&f.arm>0&&retreat(f)<1){
      const angle=carriageAngle(f)-f.yaw-P.TIDE_CAR.glance(f.lookYaw);
      f.arc=f.arc==null?turn(angle):f.arc+turn(angle-f.arc);
    }else delete f.arc;
    if(!cabin&&outer&&f.chase!=null&&quayArm(f)<1){
      const a=shoulderArc(f,f.yaw);
      // 在门前停住原地环看，过半圈时肩膀随目光转过去。不能把转过的圈数
      // 攒到重新迈步时再倒放。沿自动路线走时保持脚步和转身由引导控制。
      const follow=f.intention?0:a-clamp(a,-PI,PI);
      f.yaw=turn(f.yaw+follow);
      f.quayArc=a-follow;
    }else delete f.quayArc;
  }
  function step(f,delta,input={}){
    const manual=!!(input.forward||input.right);
    const n=max(1,Math.ceil(delta/.0168)),dt=delta/n;
    for(let i=0;i<n&&!f.returned;i++){
      const d=f.distance;
      const was=inside(f);
      f.time+=dt;
      dispatch(f,dt);
      if(manual){
        f.intention='';f.request=f.restAt=-1;f.leaving=false;
        if(seated(f))unseat(f);
      }
      if(f.seating){
        f.sit=clamp(f.sit+f.seating*dt/.83,0,1);
        if(f.seating===1&&f.sit===1)f.seating=0;
        if(f.seating===-1&&f.sit===0){f.seating=0;f.bench=f.seat=-1;}
      }else if(!seated(f)&&!hoistStep(f,dt)){
        if(f.intention)guide(f,dt,input.waitShore);else walk(f,dt,input);
      }
      cameraStep(f,was,dt);
      if(f.phase==='dwell'&&!aboardSafe(f)){f.phase='wait';f.timer=0;}
      const v=dt?(f.distance-d)/dt:0;
      f.speed=approach(f.speed,min(1,v/3.05),dt*5.25);
      // 刚从岸上接管的一帧还没迈步，不能被误判为下车。
      if(f.y<upper(f.st)-.089)f.exited=true;
      if(!input.waitShore&&f.y>upper(f.st)-.01&&(f.exited||f.intention==='leave')&&f.hoist.topOpen===1)f.returned=true;
    }
    return f;
  }
  function save(f){
    const out={st:f.st.key,hoist:{...f.hoist}};
    for(const k of ['x','y','yaw','pitch','dir','time','speed','distance','phase','timer','goal','door',
      'intention','request','seat','bench','restAt','sit','seating','leaving','boarded','exited','view','lookYaw','lookPitch','chase','elevation',
      'restGaze','quayFollow','quayArc','arm','arc','orbitSet'])
      if(f[k]!=null)out[k]=f[k];
    return out;
  }
  function restore(data){
    if(!data||typeof data.st!=='string'||!data.st)return null;
    const st=T.stop(data.st);if(!st)return null;
    const f=start(st,{dir:data.dir}),h=data.hoist;
    if(!h||!['wait','dwell','close','open','run'].includes(data.phase)||
       !['','leave','aboard','bench'].includes(data.intention)||data.dir!==f.dir)return null;
    for(const k of ['x','y','yaw','pitch','time','speed','distance','timer','door','request','seat','sit','seating']){
      if(!Number.isFinite(data[k]))return null;
      f[k]=data[k];
    }
    for(const k of ['z','topOpen','bottomOpen','to','clock']){
      if(!Number.isFinite(h[k]))return null;
      f.hoist[k]=h[k];
    }
    f.hoist.parked=!!h.parked;
    for(const k of ['leaving','boarded','exited'])f[k]=!!data[k];
    f.phase=data.phase;f.intention=data.intention;
    f.bench=data.bench??-1;f.restAt=data.restAt??-1;
    if(![f.bench,f.restAt].every(v=>[-1,0,1].includes(v))||(f.intention==='bench')!==(f.restAt>=0))return null;
    if(f.bench>=0||f.restAt>=0){
      if(station(f)!=='platform'||f.seat>=0||f.phase!=='wait')return null;
      const t=sitting(f);
      if(f.bench>=0&&(!t||hypot(f.x-t.approach.x,f.y-t.approach.y)>.0001))return null;
    }
    if(data.goal){if(!T.stop(data.goal))return null;f.goal=data.goal;}
    if(['eyes','chase','high'].includes(data.view))f.view=data.view;
    for(const k of ['lookYaw','lookPitch','chase','elevation'])if(Number.isFinite(data[k]))f[k]=data[k];
    if(!inside(f)&&f.chase!=null&&quayArm(f)<1&&Number.isFinite(data.quayArc)&&abs(data.quayArc)<PI*4)
      f.quayArc=data.quayArc;
    for(const k of ['restGaze','quayFollow','orbitSet'])if(data[k])f[k]=true;
    if(data.arm!=null){
      if(!inside(f)||!Number.isFinite(data.arm)||data.arm<0||data.arm>1)return null;
      f.arm=data.arm;
      if(Number.isFinite(data.arc)&&abs(data.arc)<PI*4)f.arc=data.arc;
    }
    if(f.timer<0||f.timer>f.leg.run.duration+.001||f.time<0||f.distance<0||f.sit<0||f.sit>1||
      f.door<0||f.door>1||h.z<lower-.01||h.z>st.height+.01||h.clock<0||h.clock>16||![0,1,-1].includes(h.to)||
      ![h.topOpen,h.bottomOpen].every(v=>v>=0&&v<=1)||
      (st.flat?h.to!==0||h.clock!==0||h.topOpen!==1||h.bottomOpen!==1:h.topOpen*h.bottomOpen!==0)||
      h.topOpen&&abs(h.z-st.height)>.001||h.bottomOpen&&abs(h.z-lower)>.001||
      ![0,1,-1].includes(f.seating)||![f.seat,f.request].every(k=>k===-1||!!P.TIDE_CAR.seats[k])||
      !seated(f)&&(f.sit!==0||f.seating!==0))return null;
    // 旧的脚步、门闩和车程可能只写到一半。无合法站位时放弃这次乘车，保留岸上的世界坐标。
    if(f.speed<0||f.speed>1||abs(f.pitch)>1.5||abs(f.yaw)>PI+.001||
      h.topOpen!==1&&h.bottomOpen!==1&&!h.to||h.to&&abs(f.y-T.LIFT)>1.22||
      f.sit>0&&!f.seating&&f.sit<1||
      f.seat!==-1&&(abs(f.x-P.TIDE_CAR.seats[f.seat].approach.x)>.0001||
        abs(f.y-P.TIDE_CAR.seats[f.seat].approach.y)>.0001)||
      (f.phase==='dwell'||f.phase==='wait')&&f.door!==1||
      (f.phase==='close'||f.phase==='open')&&f.timer>1.361||
      (f.phase==='close'||f.phase==='open'||f.phase==='dwell')&&!aboard(f)||
      f.leaving!==(f.intention==='leave'))return null;
    f.moving=f.phase==='run';
    if(f.moving)f.train=T.ride(f.leg,f.timer);
    if(!stand(f,f.x,f.y)||f.moving&&(f.door>0||!aboard(f)))return null;
    return f;
  }
  P.TIDE_RIDE={start,tripTime,shoreRadius,near,upper,inside,aboard,station,frame,stand,chosen,panorama,seated,sitting,use,step,save,restore,retreat,carriageAngle,quayArm,quayYaw};
})();
