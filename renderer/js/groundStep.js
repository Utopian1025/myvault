// 从落脚点驱动的一套运动。沿水平地板计算里程，Z 和骨架单位之间只乘一次 K。
// tick 推进，绘制只读。同一帧换成肩后、第一视角、镜面或门外视图都不再走第二遍。
(function(){
  'use strict';
  const P=window.PP;
  const {abs,hypot,min,max,sin,cos,exp,sqrt,PI,floor,atan2}=Math;
  const K=2.83/1.155,TAU=2*PI;
  const clamp=(v,a=0,b=1)=>max(a,min(b,v));
  const ease=v=>(v=clamp(v),v*v*(3-2*v));
  const blend=(a,b,h,w)=>a+(b-a)*(1-exp(-w*h));
  const wrap=a=>atan2(sin(a),cos(a));
  const walk=2.043,run=5.128,route=5.189;
  function shape(f){
    const p=f.p,s=P.FOLK_RIG?.measure?.(p);
    return s?.scale||1;
  }
  function start(f,id,dt,paused,calm){
    const q=f.q;
    let g=f.stride;
    const changed=!g||g.owner!==f.p||g.sp!==f.p.d.species||g.id!==id||
      hypot(g.x-q.u,g.y-q.v)>.001||abs(q.z-g.z)>.008;
    if(changed){
      const scale=shape(f);
      g=f.stride={owner:f.p,sp:f.p.d.species,id,x:q.u,y:q.v,z:q.z,scale,pace:sqrt(scale),
        vx:0,vy:0,ramp:0,cy:0,distance:0,dx:1,dy:0,weight:0,length:1.765,duty:.5,run:0,
        rise:0,drop:0,base:q.z,forward:0,side:0,surge:0,brake:0,plant:[],contact:[],
        landing:0,down:0,rate:0,spin:0,stamp:0};
    }
    const lock=paused||f.lift||f.rail||f.voyage||f.stair||f.pose||f.glide||f.hearth||f.wheel||
      f.auto?.rest||f.cookApproach||f.pierApproach||f.p.action!=='fp';
    g.autolast=!!g.routed;
    g.dt=dt;g.lock=!!lock;g.calm=!!calm;g.manual=false;g.routed=false;g.push=false;g.impact=0;g.contact.length=0;
    if(lock||f.swim){
      g.vx=g.vy=g.ramp=g.forward=g.side=g.surge=g.brake=0;
      g.plant.length=0;
    }
    g.yaw??=f.yaw;
    g.ax=g.vx;g.ay=g.vy;g.hop=f.air;g.wet=f.swim;
    return g;
  }
  // 侧步先迈外脚，再收内脚。给肩宽和两靴留出的空间，决定了侧步可达到的速度。
  function pace(g,along,across,fast,crouched,shallow,drag,mult){
    const total=hypot(along,across)||1;
    const side=across/total;
    const ratio=1/sqrt(1+(fast?9.21:5.76)*side*side);
    const back=along<0?(fast?.718:.853):1;
    const rate=crouched?1.144:fast?(shallow?2.82:run):walk;
    return rate*ratio*back*g.pace*mult*drag;
  }
  // v(t) 的解析积分。松键只走完短促的收步，急换向和重新迈步各有自己的反应时间。
  // 无输入时不可从地板迈进虚空，失焦、传送、上车、工作和菜单会立即撤掉余速。
  function direct(g,dt,du,dv,speed,air,canCoast){
    const push=!!(du||dv);
    if(!push&&!canCoast&&!air||!push&&g.lock){
      g.vx=g.vy=0;return null;
    }
    const v=hypot(g.vx,g.vy);
    if(v<.032&&!push){
      g.vx=g.vy=0;return null;
    }
    const dot=v>.04?(du*g.vx+dv*g.vy)/v:1;
    const turn=push&&dot<.62;
    const time=air?(push?.159:.511):turn?.052:!push?min(.046,.21/(v||1)):
      speed>v?(speed>3.11?.108:.073):.067;
    const k=1-exp(-dt/time),x=du*speed,y=dv*speed;
    const ax=g.vx-x,ay=g.vy-y;
    g.manual=true;g.push=push;
    g.vx-=ax*k;g.vy-=ay*k;
    return [x*dt+ax*time*k,y*dt+ay*time*k];
  }
  function guided(g,dt,remaining,mult,stairs,final){
    // 沿既有折线行走。短中间节点不停车，只有末端、陡梯才主动减速。
    const speed=(stairs?2.598:route)*mult*g.pace;
    const v=final?min(speed,sqrt(max(.201,remaining*15.83*mult))):speed;
    const a=g.ramp||min(speed,hypot(g.vx,g.vy));
    const tau=a>v?.076:.129,k=1-exp(-dt/tau);
    g.ramp=a+(v-a)*k;g.routed=true;
    return v+(a-v)*k*tau/max(.000001,dt);
  }
  function skip(g,f){
    g.vx=g.vy=g.ramp=g.weight=g.landing=g.drop=g.rise=g.forward=g.side=g.spin=g.rate=0;
    g.plant.length=g.contact.length=0;
    g.x=f.q.u;g.y=f.q.v;g.z=g.base=f.q.z;g.yaw=f.yaw;
    g.visible=false;
  }
  function finish(f,g,id){
    const h=g.dt,q=f.q,dx=q.u-g.x,dy=q.v-g.y,d=hypot(dx,dy);
    if(h<=0)return;
    if(f.stride!==g||g.owner!==f.p||id!==g.id||g.lock||f.swim||g.wet||f.glide||f.stair||
      f.waterPose?.stroke>.004||f.lift||f.voyage||f.rail||f.pose||f.hearth||d>max(1.06,19*h)){
      skip(g,f);return;
    }
    if(!g.routed&&!f.auto)g.ramp=0;
    const speed=d/h,u=dx/h,v=dy/h,old=hypot(g.ax,g.ay),ground=!f.air&&!g.hop;
    const x=cos(f.yaw),y=sin(f.yaw);
    if(g.manual){
      // 只抵消被墙面吃掉的分量，松键不会向墙里继续积攒速度。
      if(abs(dx)<.00001)g.vx=0;
      if(abs(dy)<.00001)g.vy=0;
    }else if(g.routed||f.auto){
      g.vx=u;g.vy=v;
    }else g.vx=g.vy=0;
    const moving=ground&&speed>.036;
    const agile=moving?ease(speed/.856):0;
    g.weight=blend(g.weight,agile,h,moving?22.6:15.47);
    if(g.weight<.0005)g.weight=0;
    // 在支撑脚开始发力时先向目标微倾，刹停时腰胯先收住。转身时上身比双脚先转。
    const shiftX=x*(g.vx-g.ax)+y*(g.vy-g.ay),shiftY=x*(g.vy-g.ay)-y*(g.vx-g.ax);
    const force=1/max(.001,h*21.9);
    g.surge=blend(g.surge,clamp(shiftX*force,-1,1),h,16.7);
    g.brake=blend(g.brake,clamp(shiftY*force,-1,1),h,16.7);
    const spin=wrap(f.yaw-g.yaw)/h;
    g.spin=blend(g.spin,clamp(spin/2.9,-1,1),h,9.52);
    g.forward=blend(g.forward,clamp((x*u+y*v)/walk,-1,1),h,13.6);
    g.side=blend(g.side,clamp((x*v-y*u)/1.33,-1,1),h,14.4);
    g.rate=blend(g.rate,moving?speed:0,h,17.13);
    const active=ground&&speed>.001;
    if(active){
      const ax=(x*dx+y*dy)/d,ay=(x*dy-y*dx)/d;
      const reach=hypot(ax,ay*2.935);
      const target=ease((speed*reach/g.pace-2.241)/2.24);
      g.run=blend(g.run,target,h,13.39);
      const duty=.5-(.219-.119*ay*ay)*g.run;
      const span=1/hypot(ax/(1.878+1.628*g.run),ay/(.72+.24*g.run));
      const len=2*duty*span*(f.crouch?.77:1);
      g.length=len;
      g.duty=duty;
      const local=g.length/(2*duty);
      const step=g.scale*local/K;
      if(g.weight<.355&&old<.33&&abs(ay)>.671)g.cy=ay>0?0:PI;
      const prev=g.cy;
      g.cy+=PI*d/step;g.distance+=d;
      g.dx=ax;g.dy=ay;
      if(floor(prev/PI)!==floor(g.cy/PI)){
        const stepAt=floor(g.cy/PI);
        g.contact.push({side:stepAt%2?1:-1,t:clamp((stepAt*PI-prev)/(g.cy-prev))});
      }
    }else{
      g.run=blend(g.run,0,h,10);
      if(g.weight<.21)g.plant.length=0;
    }
    // 脚踩实台阶，膝和颈有行程。碰撞体仍是原来的真实高度。
    const downhill=q.z<g.base;
    g.base=f.air?q.z:blend(g.base,q.z,h,downhill?13.682:16.936);
    g.drop=clamp(q.z-g.base,-.495*g.scale,.521*g.scale);
    if(g.impact>0||g.hop&&!f.air){
      g.landing=clamp(g.impact/19,.14,1.23);g.down=0;
      g.plant.length=0;
    }
    if(g.landing>0){
      g.down+=h;
      if(g.down>.53)g.landing=0;
    }
    g.rise=g.landing*(g.down/.079)*exp(1-g.down/.079);
    g.x=q.u;g.y=q.v;g.z=q.z;g.yaw=f.yaw;
    g.visible=!!(ground&&(g.weight>0||moving||abs(g.drop)>.002)||g.rise>.001||f.air);
    g.stamp++;
    if(g.visible&&ground)f.bob=g.cy;
    if(moving)f.p.anim=g.run>.47?'run':'walk';
    if(abs(g.vx)+abs(g.vy)<.032&&!g.push)g.vx=g.vy=0;
  }
  // 切过门心时速度和相位进入另一个局部坐标系。松开按键也保留同一收步。
  function portal(f,id,q,yaw){
    const g=f.stride;
    if(!g)return;
    const a=yaw-g.yaw,c=cos(a),s=sin(a),x=g.vx,y=g.vy;
    g.vx=x*c-y*s;g.vy=x*s+y*c;
    g.id=id;g.x=q.u;g.y=q.v;g.base+=q.z-g.z;g.z=q.z;g.yaw=yaw;
    g.plant.length=g.contact.length=0;
  }
  function frame(f){
    const g=f.stride,q=f.q;
    if(!g?.visible||f.pose||f.hearth||f.wheel||f.stair||f.rail||f.glide||f.lift||f.swim||f.voyage||
      g.owner!==f.p||g.x!==q.u||g.y!==q.v||g.z!==q.z)return;
    return g;
  }
  // 半周期代表一次踏步。承重段相对身体匀速后移，腾空段将足送到下一个落点。
  // 横移缩短同一步的里程，并把收拢脚的最内缘限制在自然站距外。
  function plant(g,move,i,phase,s,foot,swing){
    const side=i?1:-1,p=phase-floor(phase),d=g.duty,q=clamp((p-d)/(1-d));
    const contact=p<d;
    const stride=g.length/(2*d);
    const advance=stride*(d-2*p+2*ease(q)),dy=g.dy,dx=g.dx;
    const across=abs(dy),pad=stride*(.5-2*ease((.5-d)/(2*(1-d))))-.043;
    const lift=sin(PI*q)**2;
    foot[0]+=dx*advance*swing;
    foot[1]+=(dy*advance+side*pad*across)*swing;
    foot[2]+=swing*lift*((.376+.295*g.run)*(1-across)+(.272+.083*g.run)*across);
    // 转向时不把已经着地的一脚绕着骨盆拖一圈。脚尖滑到腿长以外才放开。
    const [x,y]=move.origin,c=cos(move.yaw),b=sin(move.yaw),w=s/K,at=g.plant[i];
    const a=x+(foot[0]*c-foot[1]*b)*w,z=y+(foot[0]*b+foot[1]*c)*w;
    if(contact&&swing>.739&&at&&at.n===floor(phase)){
      const u=(at.x-a)/w,v=(at.y-z)/w,reach=hypot(u,v);
      const keep=(1-ease((reach-.147)/.472))*ease((swing-.739)/.205);
      foot[0]+=(c*u+b*v)*keep;
      foot[1]+=(c*v-b*u)*keep;
    }else if(!at||at.stamp!==g.stamp){
      g.plant[i]=contact&&swing>.739?{x:a,y:z,n:floor(phase),stamp:g.stamp}:null;
    }
    // 下肢约束始终在膝盖反向求解之前。急转或反打也不能把靴子带到另一条腿内侧。
    foot[1]=side*max(.404,side*foot[1]);
    return dx*lift*(-advance*.214+.137*sin(q*2*PI))*swing;
  }
  P.GROUND_STEP={plant,start,direct,pace,guided,finish,skip,portal,frame,walk,run};
})();