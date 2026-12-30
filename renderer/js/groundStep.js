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
  P.GROUND_STEP={plant,start,direct,pace,guided,finish,skip,portal,frame,support,fitSlope,walk,run};
})();