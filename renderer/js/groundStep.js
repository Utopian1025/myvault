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
  // 地面格/秒。步行、跑步和寻路分别定速，改变镜头或视野不改变脚下的路。
  const walk=3.25,run=6.8,route=5.189;
  // 渲染慢时仍按实际经过的时间行走，每段都做碰撞、上下台阶和落脚。
  // 3 Hz 仍按实钟走。每次最多推进七小步。更长的停顿逐渐减去旧时间，
  // 一秒及以上只走一小步，避免 250 与 251 毫秒之间突然损失八成速度。
  // 新按下方向键时，不把卡顿发生在按键之前的部分当成玩家一直按着。
  function advance(seconds,now,tick,started){
    const limit=seconds<=.5?1/3:1/3-(1/3-.05)*ease((seconds-.5)*2);
    const held=started==null?Infinity:max(.05,(now-started)*.001);
    const elapsed=seconds>=1?.05:max(0,min(seconds,limit,held));
    const n=max(1,Math.ceil(elapsed/.05-1e-9)),h=elapsed/n;
    for(let i=1;i<=n;i++){
      if(tick(h,now-(n-i)*h*1000)===false)break;
    }
  }
  // 只补尚未采样过的短按，最长 96 毫秒。沿用每一小步的加速、承重和碰撞，
  // 松手后仍按原本的收步距离停稳。不重放地形生成期间积攒的连续按键。
  function tap(keys,stroke,now,tick){
    const push=clamp((stroke.up-stroke.down)*.001,0,.096);
    const rest=clamp((now-stroke.up)*.001,0,.15);
    const added=stroke.keys.filter(k=>!keys.has(k));
    let more=true;
    for(const k of added)keys.add(k);
    try{
      advance(push,now-rest*1000,(dt,t)=>more=tick(dt,t));
    }finally{
      for(const k of added)keys.delete(k);
    }
    if(more&&rest>0)advance(rest,now,tick);
  }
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
    // 走向家具、灶台、水泵等时仍在地面行走，直到实际坐下、抬手或开工。
    const approach=f.auto?.rest||f.auto?.flower||f.cookApproach||f.pierApproach||
      f.dewApproach||f.wheel&&f.wheel.raised==null;
    const lock=paused||f.lift||f.rail||f.voyage||f.stair||f.pose||f.glide||f.hearth||
      f.wheel?.raised!=null||f.p.action!=='fp'&&!f.followTask;
    g.autolast=!!g.routed;g.intent=approach?0:null;
    g.dt=dt;g.lock=!!lock;g.calm=!!calm;g.manual=false;g.routed=!!approach;g.push=false;g.impact=0;g.contact.length=0;
    if(lock||f.swim){
      g.vx=g.vy=g.ramp=g.forward=g.side=g.surge=g.brake=0;
      g.plant.length=0;
    }
    g.yaw??=f.yaw;
    g.ax=g.vx;g.ay=g.vy;g.hop=f.air;g.wet=f.swim;
    return g;
  }
  // 输入先归一，再沿前后、侧向速度椭圆取交点。斜行不叠加速度，也不会一按 A/D 就突然刹车。
  function pace(g,along,across,fast,crouched,shallow,drag,mult){
    const total=hypot(along,across)||1;
    const sprint=fast&&!crouched;
    const side=sprint?.82:.86,back=along<0?(sprint?.74:.84):1;
    const ratio=1/(hypot(along/total/back,across/total/side)||1);
    const rate=crouched?1.46:shallow?(sprint?3.87:2.68):sprint?run:walk;
    const cruise=rate*ratio*g.pace*mult*drag;
    // 倍速是玩家的偏好，不决定这一帧是否在跑。涉深水和低梁下收步。
    g.intent=sprint&&!shallow?cruise:0;
    return cruise;
  }
  // v(t) 的解析积分。松键只走完短促的收步，急换向和重新迈步各有自己的反应时间。
  // 无输入时不可从地板迈进虚空，失焦、传送、上车、工作和菜单会立即撤掉余速。
  function direct(g,dt,du,dv,speed,air,canCoast){
    const push=!!(du||dv);
    if(push||air||!canCoast||g.lock)g.stopTau=0;
    if(!push&&(!canCoast&&!air||g.lock)){
      g.vx=g.vy=0;return null;
    }
    const v=hypot(g.vx,g.vy);
    if(v<.032&&!push){
      g.vx=g.vy=0;return null;
    }
    const dot=v>.04?(du*g.vx+dv*g.vy)/v:1;
    const turn=push&&dot<.62;
    // 收步距离的上限只在松键一刻计算。若每帧按新的较小速度重算，
    // 高频下同样的刹车会多滑一截。
    if(!push&&!air&&!g.stopTau)g.stopTau=min(.037,.156/v);
    const time=air?(push?.159:.511):turn?.041:!push?g.stopTau:
      speed>v?(g.intent?.079:.055):.049;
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
    g.ramp=a+(v-a)*k;g.routed=true;g.intent=stairs?0:speed;g.stopTau=0;
    return v+(a-v)*k*tau/max(.000001,dt);
  }
  function skip(g,f){
    g.vx=g.vy=g.ramp=g.weight=g.landing=g.drop=g.rise=g.forward=g.side=g.spin=g.rate=g.run=0;
    g.stopTau=0;g.plant.length=g.contact.length=0;
    g.x=f.q.u;g.y=f.q.v;g.z=g.base=f.q.z;g.yaw=f.yaw;
    g.visible=false;
  }
  function finish(f,g,id){
    const h=g.dt,q=f.q,dx=q.u-g.x,dy=q.v-g.y,d=hypot(dx,dy);
    if(h<=0)return;
    if(f.stride!==g||g.owner!==f.p||id!==g.id||g.lock||f.swim||g.wet||f.glide||f.stair||
      f.lift||f.voyage||f.rail||f.pose||f.hearth||d>max(1.06,19*h)){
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
    const moving=ground&&speed>.036,leavingRest=g.weight===0&&old<.033;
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
      // 以本步实际移动校验跑姿。加速、受阻、走到路线末端都按落脚速度过渡。
      const target=g.intent==null?ease((speed/g.pace-walk)/(run-walk)):
        g.intent>0?ease((speed/g.intent-.36)/.49):0;
      g.run=blend(g.run,target,h,13.39);
      // 高倍率下只延长腾空段，不让承重腿被拉长，也不让一帧跨过几次触地。
      const support=.5-(.237-.027*ay*ay)*g.run;
      const span=(2.16+1.86*g.run)/hypot(ax,ay/.865)*(f.crouch?.77:1);
      const local=max(span,speed*K/(g.scale*(4.04+1.36*g.run)));
      const previousDuty=g.duty;
      g.length=2*support*span;
      g.duty=g.length/(2*local);
      const step=g.scale*local/K;
      if(leavingRest&&moving){
        // 从双脚站稳的中段起步，侧向时外侧脚先迈。慢速斜行不反复重置相位。
        const first=(ay<-.25?1:0)+g.duty;
        g.cy=(2*Math.ceil((g.cy/PI-first)/2)+first)*PI;
      }else if(moving&&g.weight>.079&&!g.hop&&ax*g.dx+ay*g.dy<-.773){
        // 急反打时，仍踩地的靴子从前脚变成后脚。只镜像本半步的支撑进度，
        // 不跨过另一只脚的落地线，下面只计算真正走过的距离与触地。
        const k=floor(g.cy/PI);
        g.flipAt=g.stamp+1;
        g.flip=(k+clamp(1-(g.cy/PI-k),.037,.963))*PI-g.cy;
        g.cy+=g.flip;
      }
      const prev=g.cy;
      g.cy+=PI*d/step;g.distance+=d;
      g.dx=ax;g.dy=ay;
      if(floor(prev/PI)!==floor(g.cy/PI)){
        const stepAt=floor(g.cy/PI);
        // 扶岸时脚底已踩上地面，身体还在从水中撑起。保留陆地速度和步幅，
        // 等收腿动作交回双脚再印靴底，避免每帧重启或在水中留下脚印。
        if(!f.waterPose)g.contact.push({side:stepAt%2?1:-1,t:clamp((stepAt*PI-prev)/(g.cy-prev))});
      }else if(!leavingRest&&g.weight>0&&g.duty>previousDuty){
        // 路线短节点和松键会临时降低速度。已经蹬离的脚不能在同一半步
        // 内重新变成后方的承重脚。下一次实际落脚再给这一侧完整的支撑期。
        g.duty=previousDuty;
        g.length=2*local*g.duty;
      }
    }else{
      g.run=blend(g.run,0,h,10);
      if(!g.weight)g.plant.length=0;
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
    // 按住方向顶着实墙时可以保留收步的余势，不能继续报告原地行走或跑动。
    else if(ground&&f.p.action==='fp'&&(f.p.anim==='run'||f.p.anim==='walk'))f.p.anim='idle';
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
    if(!g?.visible||f.pose||f.hearth||f.wheel?.raised!=null||f.stair||f.rail||f.glide||f.lift||f.swim||f.voyage||
      g.owner!==f.p||g.x!==q.u||g.y!==q.v||g.z!==q.z)return;
    return g;
  }
  // 交替落脚。手动、地图和近身引导的实际里程只有一份。承重时在场景坐标中
  // 留住整只靴子的脚印，转镜只改变局部解。抬脚才换向，侧移先转髋再摆腿。
  function plant(g,move,i,phase,s,foot,swing){
    const side=i?1:-1,n=floor(phase),p=phase-n,d=g.duty,q=clamp((p-d)/(1-d));
    const state=g.plant[i],plan=move.stepPlan;
    if(state?.stamp===g.stamp){
      foot[0]=state.fx;foot[1]=state.fy;foot[2]=state.fz;
      move.bootYaw=state.toe;
      return state.tilt;
    }
    const settle=plan?ease(((p<d?1:q)-.61)/.39):0;
    const lead=plan?clamp(plan.aim-plan.face,-.451,.451)*settle:0;
    const turn=(plan?.face||0)+lead,ct=cos(turn),st=sin(turn);
    const aim=turn-(plan?.anticipate||0)*settle,cm=cos(aim),sm=sin(aim);
    const forward=g.dx*cm+g.dy*sm,across=g.dy*cm-g.dx*sm;
    const half=.5*g.length,span=half/d;
    // 高速时延长腾空段，收回脚跟的弧线仍在腿长内。脚尖从后蹬逐渐转向落脚处。
    const lift=sin(PI*q)**2,advance=p<d?half-2*span*p:
      half*(2*ease(q)-1)+min(1.156,2*(span-half))*(ease(q)-q);
    const reach=advance*swing,bias=side*min(.218,abs(across)*half*.621)*swing;
    let fx=foot[0]+forward*reach,fy=foot[1]+across*reach+bias;
    const [x,y]=move.origin,c=cos(move.yaw+turn),b=sin(move.yaw+turn),w=s/K;
    let toe=turn+side*.101+clamp(across,-.38,.38)*.211*swing;
    // 向后蹬离时先抬脚跟。脚踝在膝盖下方时鞋尖朝下，到前摆末段才轻轻带起。
    const curl=ease((.542-fx)/1.12);
    let load=p<d,yaw=move.yaw+toe,tilt=sqrt(lift)*(.29+.71*lift)*(.086-(.527+.337*g.run)*curl)*swing;
    if(plan?.rest){
      // 身体停下后先放稳悬空的靴子，承重脚卸力后再迈小半步归位。起步打断时沿用当前脚印。
      const rest=plan.rest,old=rest.from[i],first=rest.first===i;
      const part=clamp((rest.age-(first?0:.121))/(first?.119:.151)),e=ease(part);
      const u=(old.x-x)/w,v=(old.y-y)/w,C=cos(move.yaw),B=sin(move.yaw);
      const a=C*u+B*v,h=C*v-B*u,r=hypot(foot[0]-a,foot[1]-h);
      // 横移时支撑脚可能恰好占着另一只脚最后要落下的位置。先在外侧接住身体，
      // 等另一只迈过脚尖，再用一个小半步并齐。整段只有一条腿在腾空。
      if(first&&rest.lane==null){
        const other=rest.from[1-i],L=(other.x-x)/w,R=(other.y-y)/w;
        const dx=foot[0]-(C*L+B*R),dy=foot[1]-(C*R-B*L);
        const vx=-sin(rest.face)*side,vy=cos(rest.face)*side;
        const room=dx*vx+dy*vy,turn=abs(vx);
        rest.lane=clamp((turn-.315)/.55)*clamp(1.069-room,0,1.168);
        if(rest.lane<.038)rest.lane=0;
      }
      const again=first&&rest.lane?clamp((rest.age-.273)/.128):0;
      const lane=first?rest.lane*(1-ease(again)):0;
      foot[0]=a+(foot[0]-a-side*lane*sin(rest.face))*e;
      foot[1]=h+(foot[1]-h+side*lane*cos(rest.face))*e;
      if(part>0&&part<1){
        // 侧跑停下时脚跟会在另一只靴子的后方，绕开脚尖再并拢。
        const arc=sin(PI*part)**2*sin(rest.face);
        foot[0]-=side*arc*.799;
      }
      const delta=wrap(old.yaw-move.yaw-side*.101),puff=clamp(r+abs(delta)*.33,0,1);
      foot[2]=old.z*(1-e)*(1-ease(rest.age/.06))+sin(PI*part)**2*(.167*puff)+(first?sin(PI*again)**2*rest.lane*.137:0);
      toe=side*.101+delta*(1-e);tilt=old.tilt*(1-e)*(1-ease(rest.age/.063));yaw=move.yaw+toe;
      load=(part<=0||part>=1)&&(again<=0||again>=1);
      fx=ct*foot[0]+st*foot[1];fy=ct*foot[1]-st*foot[0];
    }else{
      const hold=state&&state.n===n&&state.load&&load;
      if(hold){
        const u=(state.x-x)/w,v=(state.y-y)/w;
        fx=c*u+b*v;fy=c*v-b*u;
        yaw=state.yaw;toe=wrap(yaw-move.yaw);
      }
      const y0=hold?fy:side*max(.382,side*fy);
      const safe=min(1,(hold?1.593:1.241)/(hypot(fx,y0-.434*side)||1));
      fx*=safe;fy=.434*side+(y0-.434*side)*safe;
      foot[0]=ct*fx-st*fy;foot[1]=st*fx+ct*fy;
      foot[2]+=swing*lift*(.376+.295*g.run-.074*abs(across));
      if(state&&!hold){
        const change=wrap(toe-state.toe),limit=14.91*g.dt;
        toe=state.toe+clamp(change,-limit,limit);yaw=move.yaw+toe;
      }
    }
    move.bootYaw=toe;
    g.plant[i]={n,stamp:g.stamp,plan,load,x:x+(fx*c-fy*b)*w,y:y+(fy*c+fx*b)*w,yaw,
      fx:foot[0],fy:foot[1],fz:foot[2],toe,tilt};
    return tilt;
  }
  // 外岛的地形由连续三角面组成，碰撞体素的顶面只控制“能否踏入”。
  // 踩在斜坡低侧的一只脚必须够到地。脚直接跟随接触面，髋部预留沿行进方向
  // 的伸腿量。不要按每一脚的抬起高度上下拉相机，站定时只留左右脚之间的坡差。
  function fitSlope(move,dx,dy,blend){
    if(!Number.isFinite(dx+dy)||!(blend>0))return;
    const travel=move.travel,tr=travel&&Number.isFinite(travel.dx+travel.dy+travel.weight)?travel:null;
    const q=tr?clamp(tr.weight):0,across=abs(dy);
    const stance=max(0,across*.531+abs(dx)*.093-.054);
    const along=tr?abs(dx*tr.dx+dy*tr.dy):0,side=abs(tr?.dy||0);
    // 侧移时低侧的脚跟还需向体外伸到一格多。把坡差留给髋膝承接，
    // 不把已踏实地面的脚拖回另一只脚下。平缓桥面保留较舒展的步态。
    // 正向步伐的重心略靠后。倒退时发力腿交换，重心回到支撑面上方，
    // 不把后撤中的轴心留在刚离地的那只脚上。搬运和固定工位不另改重心。
    if(!move.loadSlide&&tr?.dx<0)move.loadSlide=.093*q*blend*(-tr.dx);
    // 脚尖朝下坡时靴跟要翻到身前。倒退上坡还多出一步向后的重心差；
    // 减弱动效压低了平常的屈膝量，所以靠下坡的腿需要再留一点长度。
    const toe=tr?max(0,-dx)*abs(tr.dx):0;
    const beyond=toe*(.078+.154*max(0,-(tr?.dx||0)))+(tr?.calm?min(.039,.362*toe):0);
    const reach=max(.552*across,(.974+.098*ease((along-.135)/.226))*along+across*(.428-.111*side)+beyond);
    // 疾跑迈大步时给支撑腿留脚跟翻转的余量。随速度连续收放，不在触地瞬间跳动。
    const stride=.057*q*(tr?.run||0);
    const squat=(stride+stance+(max(stance,reach)-stance)*q)*(move.crouch?.57:1);
    move.treadDrop=(move.treadDrop||0)+min(.789,squat)*blend;
  }
  // 让身体落在实际斜坡，眼位、背后机位和足底取同一个原点。屋内、台阶、栈桥、
  // 浮冰和抬高的平台仍按专门承重面处理，不能把人拉到桥下或货台里。
  function support(f,id,move,size){
    const D=P.DEST,q=f.q;
    if(id==='metro')return P.COVE?.support?.(f,move,size);
    if(!id||id==='metro'||!D?.bed||!D.B?.[id]||f.stair||f.rail||f.air||f.swim||f.depth||f.voyage||
      f.lift||f.glide||f.hearth||f.pose||f.work||f.wheel||f.bankAim||move.haul||move.seated||move.vault||move.lie)return;
    const land=D.B[id];
    const surface=(u,v)=>D.bed(id,u,v);
    const h=surface(q.u,q.v),diff=q.z-h;
    if(!Number.isFinite(h)||abs(diff)>1.294||land.wl!=null&&h<land.wl+.12)return;
    const local=D.local?.(id);
    if(local&&abs(local.walkZ(q.u,q.v)-h)>.053)return;
    // 平面上的明显凸起来自木栈和脚垫，斜坡的高度误差则随脚掌宽度增长。
    const x=cos(move.yaw)/K,y=sin(move.yaw)/K;
    const a=.29,d=surface(q.u+a,q.v)-surface(q.u-a,q.v),e=surface(q.u,q.v+a)-surface(q.u,q.v-a);
    const tilt=hypot(d,e)/(2*a);
    // 脚下取半径 .2 内的 13 列，每列宽 .25。斜坡上的上侧邻格会比中心高出
    // 一段水平投影和一次向上取整；在这个区间内不能再混回碰撞顶面。
    // 外岛和城堡共用跨门石（doorFrame 约 2.59 × 1.18 格），不能透过门槛贴到下面的土。
    // 越过踏步后再将体重交还斜坡，开门两端的眼高与脚位在同一帧吻合。
    const gate=D.GATE;
    const apron=gate?ease((1.789-abs(q.u-gate.u))/.49)*ease((1.472-abs(q.v-gate.v))/.782):0;
    // 向上方格边取整的高度可能大于一脚的坡度。地形折线正好在脚下时，
    // 用身体能踩到的邻格角点高度判别承重，不能用固定差值突然切回台阶。
    const end=.45;
    const rim=diff>.245?max(h,
      surface(q.u+end,q.v+end),surface(q.u-end,q.v+end),
      surface(q.u+end,q.v-end),surface(q.u-end,q.v-end),
      surface(q.u+end,q.v),surface(q.u-end,q.v),
      surface(q.u,q.v+end),surface(q.u,q.v-end)):h;
    // 斜路上还有沿坡铺的薄石和砂层。薄层也会占到相邻一格，允许其随斜度增长，
    // 但不把高出平地的整座木台视为土面。
    const reach=max(.379+.623*tilt,rim-h+.439);
    const terrain=ease((min(1.294,reach)-abs(diff))/.179);
    const blend=(1-apron)*terrain*ease((2.286-tilt)/.833);
    if(!(blend>0))return;
    const prior=move.tread,down=diff*blend;
    move.origin[2]-=down;
    move.treadDrop=(move.treadDrop||0)*(1-blend);
    const ahead=(d*x+e*y)/(2*a),side=(e*x-d*y)/(2*a);
    fitSlope(move,ahead,side,blend);
    move.tread=(u,v)=>{
      const X=q.u+x*u-y*v,Y=q.v+x*v+y*u,H=surface(X,Y);
      const alternate=blend<1||abs(H-h)>.649?prior?.(u,v):null;
      // 整只靴子跨在横坡上，可能离身体中心超过原先的台阶阈值。只有连续坡面
      // 可以按斜率延长，突变、地面外与未采到的落点仍按实心格回退。
      const rise=H-h,steady=abs(rise)<=.931&&abs(rise-ahead*u-side*v)<.204;
      if(!Number.isFinite(H)||abs(rise)>.712&&!steady)return {h:down+(alternate?.h||0),dx:0,dy:0};
      const z=(s,t)=>clamp(surface(X+x*s-y*t,Y+y*s+x*t)-H,-.429,.429);
      const a=.626*size,b=.327*size,c=.335*size;
      const toe=z(a,0),heel=z(-b,0),left=z(0,-c),right=z(0,c);
      const limit=steady?.56:.316;
      const dx=clamp((toe-heel)/(a+b),-limit,limit),dy=clamp((right-left)/(2*c),-limit,limit);
      // 跨过三角网的折线时，鞋掌和脚跟由各自接触的较高一侧承重。
      const sole=max(0,toe-dx*a-.024,heel+dx*b-.012,left+dy*c-.015,right-dy*c-.015);
      const natural=steady?rise+sole:clamp(rise+sole,-.548,.591);
      return {h:blend*natural+(1-blend)*(alternate?.h||0),dx:blend*dx,dy:blend*dy};
    };
  }
  // 地表和纵谷共用每秒划水距离，方向归一化后应用。水中不累计落脚里程。
  function swimPace(mult,fast){
    return 2.16*clamp(sqrt(mult),.8,1.2)*(fast?1.56:1);
  }
  P.GROUND_STEP={advance,tap,plant,start,direct,pace,guided,finish,skip,portal,frame,support,fitSlope,walk,run,swimPace};
})();
