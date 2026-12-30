// 一个世界只有一个可操作角色。姿势、脚下支撑、口鼻、触点和道具先在世界中求解。
// 本模块不读玩家的镜头模式、焦距、分辨率或视口。只有提交三角形时可以略去遮挡本人的头部。
(function(){
  'use strict';
  const P=window.PP,K=2.83/1.155;
  const {sin,cos,atan2,hypot,max,min,abs,sqrt,PI}=Math;
  const {local,world,plus,minus,times,mix,size,unit,layout}=P.EQUIPMENT;
  const clamp=(x,a=0,b=1)=>max(a,min(b,x));
  const ease=t=>(t=clamp(t),t*t*(3-2*t));
  const ramp=(a,b,x)=>ease((x-a)/(b-a));
  const avg=pair=>mix(pair[0],pair[1],.5);
  const delta=(a,b)=>atan2(sin(a-b),cos(a-b));
  const rel=(o,a,x,y,z)=>[o[0]+(cos(a)*x-sin(a)*y)/K,o[1]+(sin(a)*x+cos(a)*y)/K,o[2]+z];
  const toArray=p=>[p.u,p.v,p.z];
  const supportOf=id=>id&&(P.COTTAGES?.stance?.(id)?P.COTTAGES:P.WILDLANDS?.stance?.(id)?P.WILDLANDS:null);
  const memory=new WeakMap();
  const valid=p=>p?.length===3&&Number.isFinite(p[0]+p[1]+p[2]);
  function state(fp,id,t){
    let v=memory.get(fp);
    const q=fp.q;
    if(!v||v.id!==id||v.who!==fp.p||t<v.t){
      v={who:fp.p,id,t,x:q.u,y:q.v,d:0,dt:0,rise:null,previous:null};
      memory.set(fp,v);
    }
    const d=hypot(q.u-v.x,q.v-v.y);
    v.dt=min(.149,max(0,t-v.t));
    if(d>1e-5&&d<1.694){
      const dx=q.u-v.x,dy=q.v-v.y,c=cos(fp.yaw),s=sin(fp.yaw);
      v.dir=[(c*dx+s*dy)/d,(c*dy-s*dx)/d];
    }
    v.d+=d<1.694?d:0;v.t=t;v.x=q.u;v.y=q.v;
    return v;
  }
  // 过门时把上一次脚印变换到对面，继续累计这一小步。不把两块岛之间的距离算成行走，
  // 也不重新从左脚开始。坐席、工作台和抓握物等地点状态不跨门。
  function crossGate(fp,id,from,to){
    const v=memory.get(fp),D=P.DOORWAY;
    if(!D||!v||v.who!==fp.p||v.id===id)return;
    const q=D.local({u:v.x,v:v.y},from);
    if(Math.abs(q.depth)>2.6||Math.abs(q.side)>1.365)return;
    const [x,y]=D.match(to,q.depth,q.side);
    memory.set(fp,{id,x,y,who:v.who,t:v.t,dt:0,d:v.d,dir:v.dir,strength:v.strength,duck:v.duck,
      rise:v.rise,previous:null,seam:{last:v.visualT??v.t}});
  }
  function stanceTime(v,now){
    const a=v.seam;
    if(!a)return now;
    // 同一姿势交接，之后半秒内平顺追上常规的呼吸与衣摆。步长始终按地面实距计算。
    a.start??=now;
    const lag=a.start-a.last,progress=(now-a.start)/.5;
    if(lag<0||lag>.8||progress>=1){v.seam=null;return now;}
    return now-lag*(1-ease(progress));
  }
  function station(fp,id,mem,ctx){
    const q=fp.q,shop=supportOf(id);
    if(!shop||fp.hearth||fp.swim||fp.air||fp.glide||fp.cup||fp.wood||fp.fish||ctx.dur)return null;
    let nearest=null;
    for(const next of [false,true]){
      const at=shop.stance(id,next);
      if(!at)continue;
      const distance=hypot(at.u-q.u,at.v-q.v);
      if(distance>.626||nearest&&distance>nearest.distance+.016)continue;
      const to=shop.samplePlace(id,next);
      if(!to||!valid(toArray(to)))continue;
      const yaw=atan2(to.v-at.v,to.u-at.u);
      if(hypot(to.u-at.u,to.v-at.v)>2.377||to.z-q.z<-.43||to.z-q.z>7.574)continue;
      const active=!fp.auto&&!fp.mapGoal&&distance<.455;
      const tag=id+'@'+at.u.toFixed(2)+','+at.v.toFixed(2);
      if(!active&&mem.station?.tag!==tag)continue;
      nearest={at,to,distance,active,tag,yaw,shop,next};
    }
    if(!nearest)return null;
    const {tag,yaw,to}=nearest;
    const grasp=shop.grasp?.(id,q);
    const seen=abs(delta(fp.yaw,yaw))<1.208;
    if(!seen&&!mem.station&&!grasp)return null;
    if(!mem.station||mem.station.tag!==tag){
      mem.station={tag,start:ctx.t,ended:null,hold:null};
    }
    const use=mem.station;
    if((seen||grasp)&&nearest.active)use.ended=null;
    else use.ended??=ctx.t;
    const enter=clamp((ctx.t-use.start)/.563),exit=use.ended==null?0:clamp((ctx.t-use.ended)/.358);
    if(exit>=1)return null;
    return {...nearest,point:toArray(to),yaw,grasp,enter,exit,up:ramp(.186,1,enter)*(1-ease(exit)),memory:use};
  }
  // 跨站携带的材料由左手接力。取到材料后不在动作结尾把左手放回身侧，
  // 下一站从同一高度起步，交出材料后再自然垂手。右手和空手的进出权重保持独立。
  function transit(job){
    // 铺料时左手一直提着原袋，右手离袋、撒开再收回，有不同的松手时刻。
    if(job?.k==='country'&&(job.seedBed||job.verb==='layHusk'||job.verb==='layStraw'))return 3;
    if(job?.k!=='field')return 0;
    const kit=P.TRAVEL_KIT.fieldKit;
    return (kit(job.id,job.load)?1:0)|(!job.after?.done&&kit(job.id,job.after?.load)?2:0);
  }
  function heldWeight(t,flags){
    return (flags&1?1:ramp(0,.136,t))*(flags&2?1:1-ramp(.854,1,t));
  }
  function activity(fp,ctx,bench){
    const h=fp.hearth,sit=h?.seat||fp.pose==='sit',air=fp.air||fp.glide;
    const sleeping=fp.pose==='lie'||h?.seat&&P.HEARTH?.recline(h)>.633;
    let anim=sleeping?'lie':sit?'sit':air?'jump':fp.swim?'walk':ctx.walking?ctx.walk>1.133?'run':'walk':'idle';
    const active=ctx.carrying||ctx.item||ctx.fishing||ctx.winding||fp.wood||ctx.lifting||fp.deskPage||
      h&&!h.glass&&(!h.seat||h.opened||h.meal||h.steam)||ctx.dur>0;
    let raise=0;
    if(!air&&!fp.swim&&!sleeping&&h?.kind!=='cook'){
      if(bench)raise=.989*bench.up;
      else if(active){
        const amount=ctx.dur?clamp(ctx.el/ctx.dur):1;
        const load=transit(fp.work);
        const blend=ctx.dur?load?heldWeight(amount,load):ramp(0,.137,amount)*(1-ramp(.887,1,amount)):1;
        raise=sit?.294:ctx.carrying||ctx.action==='sip'?.98:ctx.winding?.971*ctx.lineOut:
          h?.983*P.HEARTH.entry(h):.971*blend;
      }
    }
    if(raise>.12&&!sit)anim=ctx.walking&&ctx.carrying?'walk':'idle';
    return {anim,active,raise};
  }
  // 折叠脚踏的高度来自手柄与肩部的高差。进出时只让小动物改变落点，脚踏留在原处。
  function placeAtBench(actor,bench){
    const f=actor.frame,h=f.height;
    const {memory:u,point:q,yaw,up,enter,exit}=bench;
    const rest=bench.shop.placeHands?.(actor.id,bench.next);
    const raised=up>.988,slope=actor.ground;
    if(!u.level||raised&&!u.locked){
      // 第一次踏上垫台就按同一副骨架站稳后的肩、臂和脚掌定落点。
      // 仅预估一次支撑，不绘制或复制角色。真正站稳时再按当帧骨骼锁定原握距。
      let support=f;
      if(!raised){
        const lead=max(0,.563*(1-enter)),move=f.move,weight=Math.exp(-14.6*lead);
        support=P.FOLK_BODY.heroPose(f.p,h,{...move,t:f.t+lead,
          anim:move.anim==='walk'||move.anim==='run'?'idle':move.anim,
          strength:move.strength*weight,duck:(move.duck||0)*weight+Number(!!move.crouch)*(1-weight),
          bench:1,raise:.989,lean:.093*.989,pitch:-.533});
      }
      const shoulder=avg(support.shoulders),reach=.5*(support.reach[0]+support.reach[1]);
      const goal=rest?.target||q;
      const dist=max(.083,shoulder[0]+reach*(rest?.advance??.65));
      const high=shoulder[2]-(rest?.drop??.184)*reach;
      const rise=goal[2]-slope-high;
      const z=rise>.146?rise:0;
      const origin=rel(goal,yaw,-dist,0,slope+z-goal[2]);
      const width=max(.663,min(1.687,abs(support.hind[1][1])+.341));
      const middle=avg(support.hind)[0];
      const depth=max(.566,min(1.384,.349+.177*h));
      // 呼吸会让预估值和实际肩高刚好分处脚踏阈值两侧。把高度差分散到
      // 落脚前最后约 30 毫秒，落稳后仍精确使用实际支撑，避免瞬间弹起一整级。
      if(raised&&u.level&&enter<1&&abs(u.level.height-z)>.035)u.settleFrom=u.level;
      u.level={height:z,base:origin,width,middle,depth};
      if(raised)u.locked=true;
    }
    const {width,middle,depth}=u.level;
    let {height,base}=u.level;
    const settling=u.settleFrom&&enter<1;
    if(settling){
      const w=ramp(.947,1,enter);
      height=u.settleFrom.height+(height-u.settleFrom.height)*w;
      base=mix(u.settleFrom.base,base,w);
    }
    const scale=ramp(0,.517,enter)*(1-ramp(.548,1,exit));
    const phase=ramp(.165,1,enter)*(1-ramp(0,.94,exit));
    const leap=sin(PI*phase);
    const pos=mix(f.origin,base,phase);
    pos[2]+=min(.91,.28+height*.372)*leap;
    f.origin=pos;
    f.yaw+=delta(yaw,f.yaw)*up;
    if(height>.146||settling&&height>.007){
      const steps=max(1,Math.ceil(height/(1.574*depth)));
      actor.seat={origin:[base[0],base[1],slope],yaw,height:height*scale,steps,
        left:-width,right:width,front:middle+depth,back:middle-depth,
        radius:hypot(.472*depth,height/steps*.5)};
    }
    actor.bench={id:actor.id,start:u.start,up,target:q,tag:bench.tag};
    const grip=bench.grasp;
    if(!grip||!raised&&!grip.tools)return;
    const hands=[grip.left,grip.right],weights=[grip.l||0,grip.r||0];
    const targets=hands.map(p=>valid(p)?local(f,p):null);
    if(grip.tools){
      // 抬脚时即开始伸手。只在操作点近处收指，避免踏稳一刻突然从腹前弹到木柄。
      const c=cos(f.yaw),s=sin(f.yaw),dir=v=>v&&[c*v[0]+s*v[1],c*v[1]-s*v[0],v[2]];
      f.holds=grip.tools.map((h,i)=>h&&({...h,field:true,normal:dir(h.normal),axis:dir(h.axis),center:targets[i]}));
    }
    const desired=targets.map((p,i)=>p&&weights[i]>.001?mix(f.fore[i],p,clamp(weights[i])):null);
    actor.targets=desired;
    actor.applied=weights;
    f.contact=weights;
    P.FOLK_BODY.reachHero(f,desired,f.raise);
  }
  // 座面到脚下地板的落差不是靴子能下降的高度。宽沙发、床铺、纵坐长凳都承托小腿。
  // 窄座把骨盆安放在前沿后面，膝盖越过坐垫才悬下。单位与衣服一致。
  const fronts={chair:1.907,rocker:2.018,rocker0:2.057,stool:2.834,140:.962,159:1.584,168:1.636,169:1.636};
  function resting(h,floor,style){
    const pr=h.pr||{},type=pr.f||pr.id;
    const depth=max(0,h.chair[2]-floor);
    const quilt=h.quilt,loom=quilt==='loom',nest=quilt==='nest';
    // 固定餐凳仅 .89 格深。让双膝悬过桌边而非像坐在榻上那样平伸靴尖。
    const front=h.meal&&h.seat?1.09:fronts[type]||0;
    // 摇椅的木条之间和长凳几块坐垫之间均留有缝隙，避开接缝坐实。
    const offset=h.meal&&h.seat?clamp(1.811-1.599*style.scale,.059,.432):type==='rocker'?1.526:type==='bench'?-.652:front?front-.707*style.scale:0;
    const pillow=loom?h.pillow:nest?.861:quilt?2.614:0;
    const lift=loom?.274:nest?.319:quilt?.286:0;
    const side=quilt&&!loom&&!nest?
      (-(h.at[0]-h.chair[0])*sin(h.face)+(h.at[1]-h.chair[1])*cos(h.face)>0?1:-1)*.852:0;
    return {quilt,pillow,lift,side,offset,front,drop:h.meal&&h.seat?min(depth,.49*style.scale)*ease((P.HEARTH.entry(h)-.722)/.236):front?depth:0,
      toeRoom:h.window?1.812:0,chairArms:type===146||type===113,
      rocker:type==='rocker0'||type==='rocker',lap:!h.opened&&!h.meal&&!h.steam,
      collar:type===146||type===113||type===159||type===168||type===169,tailOnPad:type==='rocker0'||type===140||type===159||type===168||type===169,
      seatLift:type==='rocker0'||type==='beanbag'?.024:type==='bench'?.018:quilt?(loom?.009:.017):0};
  }
  function homePosition(fp,actor){
    const h=fp.hearth;
    if(!h||h.glass)return;
    const f=actor.frame,enter=P.HEARTH.entry(h),lie=P.HEARTH.recline(h);
    const turn=clamp(delta(fp.yaw,h.yaw),-1.28,1.28),look=clamp(fp.pitch-h.pitch,-.84,.84);
    let pitch=fp.pitch,head=fp.yaw;
    if(h.seat||h.basin){
      const t=enter*P.HEARTH.immersion(h),chair=h.chair||h.basin;
      const yaw=Number.isFinite(h.face)?h.face:fp.yaw;
      const target=chair.slice();
      // 枕头接住头部。躺下后髋关节仍在床中央，床尾容得下鞋和被褥。
      const rest=f.move.rest;
      const offset=rest?(lie*(rest.slide||0)-rest.offset)/K:0;
      // 坐到一格完整的玻璃前。身体、眼睛、双腿同时让开正中的窗棂。
      const side=h.window?.303:rest?lie*(f.eye[1]/K-rest.side):0;
      target[0]-=cos(yaw)*offset-sin(yaw)*side;
      target[1]-=sin(yaw)*offset+cos(yaw)*side;
      target[2]+=rest?.seatLift||0;
      const at=f.origin;
      f.origin=mix(at,target,t);
      if(h.meal||h.steam||h.basin||rest?.tailOnPad&&!rest.rocker||rest?.chairArms){
        // 抬腿越过浴盆、脚踏或凳沿，起身时反向落脚。
        // 端盘时先在凳脚外抬脚，靴尖过座缘后再移重心。侧身按 E 也不会先碰到外侧凳脚。
        const easeIn=h.meal?ramp(.146,.668,t):0;
        const across=t*t*(2-t)*(h.meal?.423+.577*easeIn:1)+.44*t*(1-t)*(1-t)*easeIn;
        for(let i=0;i<2;i++)f.origin[i]=at[i]+(target[i]-at[i])*across;
      }else if(h.kind==='rock'){
        // 转身时先移到两根扶手中间，再靠向椅背，脚边有靠垫也不斜穿椅柱。
        const u=cos(yaw),v=sin(yaw),dx=target[0]-at[0],dy=target[1]-at[1];
        const ahead=(dx*u+dy*v)*t*t*(2-t),side=(dy*u-dx*v)*t*(2-t);
        f.origin[0]=at[0]+u*ahead-v*side;
        f.origin[1]=at[1]+v*ahead+u*side;
      }
      f.origin[2]+=sin(t*PI)*(h.basin?h.pr.f==='tub'?3.321:2.984:h.meal?1.59:min(1.32,.214*f.height+.248));
      // 进入时定下从哪边转身。半途微动鼠标不能把 +π 换成 −π，让主角在镜头前翻身。
      const arc=delta(yaw,h.yaw);
      // 先把膝盖转正再落座，避免外脚在桌沿下方划出大弧。头部仍自由环看。
      f.yaw+=(arc-delta(f.yaw,h.yaw))*(h.meal?ramp(0,.79,t):t);
      head=fp.yaw+(arc+turn-delta(fp.yaw,h.yaw))*t;
      let gaze=h.window?.053:h.opened?-.792:h.meal?-.594:h.steam?-.661:h.basin?-.916:h.quilt?-.467+.824*lie-.417*sin(PI*lie):-.11;
      pitch+=(gaze+look-pitch)*t;
    }else if(h.kind==='drink')pitch+=(-.574+look-pitch)*enter;
    else if(h.fire&&h.target){
      const x=h.target[0]-f.origin[0],y=h.target[1]-f.origin[1];
      f.yaw+=delta(atan2(y,x),f.yaw)*enter;
      head=f.yaw;
      pitch+=(atan2(h.target[2]-f.origin[2]-f.eye[2],hypot(x,y)*K)-pitch)*enter;
    }
    actor.gaze={yaw:head,pitch};
  }
  // 玩家已经亲自走到工位并朝向它，才允许视线随起身的主角自然落到操作处。
  function attend(fp,actor,bench){
    if(!bench||fp.auto)return;
    const {memory:u,point:t,yaw:to,up}=bench;
    const fixed=fp.deskFocus?.id===actor.id?fp.deskFocus:null;
    // 明确走到生活工位或从侧面按下学艺键后，眼睛会和肩膀一起前移。
    // 对准实际台面，不延用到达前的眼高。玩家接手时马上释放，远处不吸附。
    const lock=bench.active&&bench.shop===P.COTTAGES&&!fp.orbit&&fixed&&!fp.sampleFocus&&
      abs(delta(fp.yaw,to))<.02&&abs(delta(fp.yaw,fixed.yaw))+abs(fp.pitch-fixed.pitch)<.001;
    if(lock)actor.focus=plus(t,[0,0,.122]);
    if(up<.001)return;
    if(!u.seen||fp.sampleFocus||u.lock!==fixed||!u.reached&&up>.96){
      u.lock=fixed;u.seen=true;u.inPitch=fixed?.pitch??fp.pitch;
      if(up>.96)u.reached=true;
    }
    const face=delta(fp.yaw,to),tilt=clamp(fp.pitch-u.inPitch,-1.393,1.676);
    if(abs(face)>.82)return;
    const dx=t[0]-actor.eyeWorld[0],dy=t[1]-actor.eyeWorld[1];
    const pitch=atan2(t[2]-actor.eyeWorld[2],max(.14,K*hypot(dx,dy)));
    const aim=clamp(pitch+.054+tilt,-1.277,1.031);
    const settling=bench.active&&bench.shop===P.COTTAGES&&fp.sampleFocus?.id===actor.id;
    const follow=settling?ramp(.29,1,fp.sampleFocus.k):lock?1:0;
    const align=delta(atan2(dy,dx),fp.yaw);
    const target=atan2(t[2]+.122-actor.eyeWorld[2],max(.14,K*hypot(dx,dy)));
    const current=fp.pitch+(aim-fp.pitch)*up;
    actor.gaze={yaw:fp.yaw+align*follow,pitch:current+(target-current)*follow};
    if(!settling&&abs(face)<.141&&abs(tilt)<.121&&up>.958)actor.focus=plus(t,[0,0,.122]);
  }
  const rigid=new Set(['wood','rod','fish','eat','snack','can','sip','retract']);
  // 两处握点是一件硬物的一部分。两个关节的活动范围分别限制同一个平移量。
  // 先求器具可以出现的位置，再按实际肩、肘、腕的长度去握；不单独挪动一侧握柄。
  // 托柴、托水壶时，指腹贴在物体下方。臂长要先留出掌厚和腕部弯曲，
  // 否则手已经够到了握点，腕骨却还在木柴里面。固定操作台不随人物挪动。
  function palmLimit(f,i,p,limit){
    const h=f.holds?.[i];
    if(!h?.normal||h.type!=='support')return limit;
    const {upper,lower,paw}=P.FOLK_RIG.bind;
    const arm=f.reach[i],palm=arm*paw/(upper+lower),bones=arm-palm-.014*arm;
    const d=unit(minus(p,f.shoulders[i]));
    const v=clamp(d[0]*h.normal[0]+d[1]*h.normal[1]+d[2]*h.normal[2],-1,1);
    const a=palm*(.73*Math.sqrt(1-v*v)+.641*v);
    return min(limit,a+Math.sqrt(bones*bones-palm*palm+a*a));
  }
  function withinReach(f,points,handheld){
    const interval=f.reach.map((r,i)=>[Math.min(.844*r,(f.minReach?.[i]||.19*r)+.004*r),handheld&&points[i]?palmLimit(f,i,points[i],.988*r):.988*r]);
    let translation=[0,0,0];
    for(let step=0;step<11;step++){
      let miss=0;
      for(let side=0;side<2;side++){
        const p=points[side];
        if(!p)continue;
        const a=minus(plus(p,translation),f.shoulders[side]),d=size(a);
        const [low,high]=interval[side];
        if(low<=d&&d<=high)continue;
        const n=d<1e-6?[1,0,0]:times(a,1/d);
        const excess=clamp(d,low,high)-d;
        translation=plus(translation,times(n,excess));
        miss+=abs(excess);
      }
      if(miss<.00013)break;
    }
    return translation;
  }
  // 玩家开始操作时，视线顺着真实手腕落到器具上。以操作开始时的朝向为基准，
  // 一旦主动环视或走动就交还控制，拿着杯子赶路不会一直看脚下。
  // 打开纸页时向手里的笔看。离开日记或画架后原路抬头，仍能随时转身。
  function watchPage(fp,actor,mem){
    const page=fp.deskPage,clock=actor.time;
    if(page&&!fp.hearth&&actor.objects.length){
      const paper=actor.objects[0].at,v=minus(paper,actor.frame.eye);
      const aim=clamp(atan2(v[2],max(.11,v[0])),-1.481,-.917);
      const w=P.G.save.settings.reduceMotion?1:ramp(.086,.568,clock-page.started*.001);
      mem.onPage={pitch:(aim-fp.pitch)*w,yaw:-.147*w,clock};
    }else if(!mem.onPage)return;
    const held=mem.onPage;
    const release=actor.gaze||fp.hearth||fp.swim||actor.flight||!page&&P.G.save.settings.reduceMotion?0:1-ramp(0,.389,clock-held.clock);
    if(release<=0){mem.onPage=null;return;}
    actor.gaze={pitch:clamp(fp.pitch+held.pitch*release,-1.485,1.318),yaw:fp.yaw+held.yaw*release};
  }
  // 开配方簿时自然低头看杯内。书页侧留白只改变最终取景，不扭转主角的身体。
  function watchCup(fp,actor,mem){
    const sheet=fp.cafePage,time=actor.time,quiet=P.G.save.settings.reduceMotion;
    const cup=actor.objects[0],f=actor.frame;
    if(sheet&&cup&&actor.intent.carrying===sheet.q&&sheet.available>=110){
      actor.tastingPage=sheet;
      const v=minus(cup.at,f.eye),flat=max(.13,hypot(v[0],v[1]));
      const yaw=delta(f.yaw+atan2(v[1],v[0]),fp.yaw);
      const pitch=clamp(atan2(v[2]+.081*cup.scale,flat),-1.435,.33)-fp.pitch;
      const opened=mem.onCup?.opened??time;
      mem.onCup={opened,time,yaw,pitch};
    }
    const hold=mem.onCup;
    if(!hold)return;
    const gain=sheet?(quiet?1:ramp(0,.31,time-hold.opened)):
      quiet||actor.gaze||fp.work||fp.hearth?0:1-ramp(0,.264,time-hold.time);
    if(!gain&&!sheet){mem.onCup=null;return;}
    actor.gaze={yaw:fp.yaw+hold.yaw*gain,pitch:fp.pitch+hold.pitch*gain};
  }
  function focusOnTask(fp,actor,mem){
    const {intent,frame:f}=actor,job=fp.work;
    const field=job?.k==='field';
    const fixed=fp.bankAim&&!(field&&fp.bankAim.field===job.site?.pk);
    if(actor.gaze||!intent.dur||intent.walking&&job?.k!=='dew'||fp.auto||fp.hearth||fp.swim||actor.flight||fixed){
      mem.attention=null;return;
    }
    const time=clamp(intent.el/intent.dur),action=intent.action;
    const crank=job?.k==='dew'&&job.key==='net';
    if(!actor.actualGrips||!field&&!crank&&!actor.objects.length)return;
    let watch=mem.attention;
    if(!watch||watch.job!==job||watch.action!==action||time<watch.time){
      watch=mem.attention={job,action,time,pitch:fp.pitch,yaw:fp.yaw};
    }
    watch.time=time;
    const yaw=delta(fp.yaw,watch.yaw),pitch=fp.pitch-watch.pitch;
    if(abs(yaw)>.339||abs(pitch)>.259)watch.free=true;
    if(watch.free)return;
    const hands=actor.fieldTargets||actor.actualGrips;
    const middle=hands[0]&&hands[1]?avg(hands):hands[0]||hands[1];
    const item=field&&actor.objects.find(o=>o.key==='dryJug'||o.key==='dryPail'||o.key==='fieldTea'||o.key==='fieldLine');
    const target=crank?local(f,P.DEW_HOUSE.targets.net):item?.at||middle;
    if(!target)return;
    const v=minus(target,f.eye);
    const dip=atan2(v[2],max(.045*f.height,v[0]));
    const steep=field?-.913:-.517;
    const sipLift=job?.drinking?ramp(.475,.678,time)*(1-ramp(.734,.905,time)):0;
    const base=field?-.884+.292*clamp(dip+.08,-1.33,steep):clamp(dip+.127,-1.241,steep);
    // 端到嘴边后视线略越过杯沿。短吻、长喙的视点不同，按实际方向把杯子放在画幅下部。
    const desired=crank?clamp(atan2(v[2],hypot(v[0],v[1]))-.103,-1.164,-.439):job?.drinking?base+(clamp(atan2(v[2],max(.036,v[0]))+.374,-1.331,.314)-base)*sipLift:base;
    const turn=crank?clamp(atan2(v[1],max(.042*f.height,v[0])),-1.424,1.424):field?clamp(v[1]/f.height,-.116,.116):0;
    const leave=field&&!job?.drinking ? .917 : .783;
    const gain=ramp(0,.186,time)*(1-ramp(leave,1,time))*
      (1-ramp(.049,.339,abs(yaw)))*(1-ramp(.038,.259,abs(pitch)));
    if(gain<.0001)return;
    actor.gaze={yaw:fp.yaw+turn*gain,pitch:fp.pitch+(desired-watch.pitch)*gain};
  }
  // 接触应略早于第一滴茶到唇边。抬头与腕部用同一时钟。
  const teaReach=t=>ramp(.475,.619,t)*(1-ramp(.746,.914,t));
  // 竹舀的吊绳可放到缸底。肩、提梁、杯沿、舀内水面和双眼共用同一条路径。
  // 高度沿真实水尺读出。放绳时掌心留在缸口上方，取完最后一杯也不伸手穿过陶壁。
  function dewScoop(fp,actor,h){
    const H=P.DEW_HOUSE,R=H.scoopSize,f=actor.frame,t=h.time;
    const finish=h.state==='finish',drawing=h.state==='drawDew',sip=h.state==='sip'?t:0;
    const lift=ramp(.031,.679,sip)*(1-ramp(.82,1.29,sip));
    const tilt=.503*lift*ramp(.352,.716,sip);
    const rack=local(f,H.fixtures.cup),water=local(f,H.opening({fill:h.fill}));
    const high=[water[0],water[1],P.RAVINE.home.z+3.823-f.origin[2]];
    const free=minus(rack,[.417,0,-.126]),over=[free[0],free[1],high[2]];
    const hold=plus(avg(f.shoulders),[.81*f.reach[1],.178,max(.13,high[2]+.114-avg(f.shoulders)[2])]);
    const mouth=plus(f.mouth,[R.radius*cos(tilt)+.014,0,R.radius*sin(tilt)-.003]);
    const offer=mix(hold,mouth,lift);
    let c=offer,side=1,grip=1,take=1,drop=0,reel=0,wave=0,drips=0;
    if(drawing){
      c=mix(rack,free,ramp(.316,.649,t));
      c[2]+=.094*sin(PI*ramp(.316,.649,t));
      c=mix(c,over,ramp(.609,.96,t));
      c=mix(c,high,ramp(.947,1.346,t));
      grip=ramp(.15,.307,t);take=ramp(.003,.293,t);
      drop=ramp(1.353,1.991,t)*(1-ramp(2.173,2.936,t));
      c[2]+=(water[2]-.023-c[2])*drop;
      reel=ramp(1.057,1.481,t)*(1-ramp(2.828,3.232,t));
      wave=ramp(1.819,1.98,t)*(1-ramp(2.26,2.817,t));
      drips=ramp(2.764,3.092,t);
      side=ramp(2.941,3.456,t);
      c=mix(c,offer,side);
    }else if(finish){
      side=1-ramp(.021,.467,t);
      c=mix(offer,over,1-side);
      c=mix(c,free,ramp(.456,.789,t));
      c=mix(c,rack,ramp(.783,.997,t));
      c[2]+=.078*sin(PI*ramp(.783,.997,t));
      grip=1-ramp(.997,1.147,t);take=1-ramp(1.015,1.237,t);
    }
    const [x,y,z]=R.ear;
    const knot=plus(drop?high:c,[(x*cos(tilt)-z*sin(tilt))*side-.416*(1-side),y*side+.103*(1-side),R.knot*(1-side)+(z*cos(tilt)+x*sin(tilt))*side]);
    const right=mix(f.fore[1],knot,take);
    const idle=ramp(0,.284,h.t)*(finish?1-ramp(.96,1.226,t):1);
    const left=mix(mix(f.fore[0],plus(f.shoulders[0],[.27,-.296,-1.233]),idle),plus(f.shoulders[0],[.46*f.reach[0],.183,.087-.176*cos(PI*drop*3)]),reel);
    f.holds=[{type:'wrap',axis:[0,0,1],normal:[.31,.943,0],close:.736,radius:.019},
      {type:'wrap',axis:[0,0,1],normal:[.42,-.909,0],close:.991,radius:.055,pole:mix([-.45,.75,-1.03],[-.212,1.093,.432],take)}];
    f.contact=actor.applied=[reel,grip];
    actor.targets=[left,right];
    P.FOLK_BODY.reachHero(f,actor.targets,1);
    actor.actualGrips=f.fore;
    actor.contact=f.fore.map((p,i)=>size(minus(p,actor.targets[i])));
    const held=drawing?ramp(1.926,2.129,t):finish?0:1-ramp(.69,.938,sip);
    const rim=plus(c,[-R.radius*cos(tilt),0,-R.radius*sin(tilt)]);
    actor.toMouth=size(minus(rim,f.mouth));actor.taste=lift;
    actor.ladle=h.ladle={center:world(f,c),yaw:f.yaw,tilt,side,line:drop?world(f,f.fore[1]):null,
      reel:world(f,f.fore[0]),reeling:reel,held,reserved:h.amount?(drawing?ramp(2.198,2.593,t):1):0,
      wave,drips,knot:world(f,knot),grip,drop,lip:drop?world(f,plus(high,[0,0,R.knot])):null,rim:world(f,rim)};
    // 目光跟着手越过缸沿。舀子靠近嘴时抬头，玩家仍能自由环视。
    const look=mix(knot,c,.493),dipped=drawing?ramp(1.181,1.618,t)*(1-ramp(2.431,3.17,t)):0;
    look[2]=max(look[2],high[2]-.264);
    const ray=minus(look,f.eye),track=ramp(0,.573,h.t)*(finish?1-ramp(.861,1.24,t):1);
    const pitch=clamp(atan2(ray[2]-.548*dipped,hypot(ray[0],ray[1])),-1.19,-.31);
    const heading=f.yaw+atan2(ray[1],max(.571,ray[0]));
    actor.gaze={yaw:fp.yaw+clamp(delta(heading,h.yaw),-.427,.572)*track*(1-.791*lift),
      pitch:clamp(fp.pitch+(pitch+(-.568-pitch)*lift-h.pitch)*track,-1.436,1.176)};
  }
  // 码头的木柄与出水嘴固定在世界中。杯口、杯耳和液面共用手里这只杯的旋转。
  // 解算在角色等比空间完成，最后一次轴交换才进入常规器具绘制。
  function pierHands(fp,actor,pier){
    const f=actor.frame,T=P.TRAVEL_KIT,h=fp.hearth;
    const {pose,load,pass,sip,tilt,lift}=pier;
    const to=([x,y,z])=>[z,x,y],from=([x,y,z])=>[y,z,x];
    const {size:scale,handle,wire,nap}=P.HEARTH_HANDS.pierMug;
    // 泵下杯耳斜向左后方，撤出铜嘴下方以后才捻腕，让杯耳转到左侧。
    // 啜饮时将杯耳稍向自己收，短臂伙伴也能握紧。唇点始终取杯圈的最近端。
    const twist=(atan2(.846,.533)+f.yaw)*(1-ramp(.087,.937,pass))+.339*sip+.502*lift;
    const rim=[-.482*sin(twist),.425,-.482*cos(twist)];
    const cup=T.frame([0,0,0],T.rotation(0,-tilt,-twist),scale);
    const offset=q=>to(T.pt(cup,q));
    const reach=f.reach[0],shoulder=avg(f.shoulders);
    const atHome=plus(shoulder,[.775*reach,-.052,-.226*reach]);
    const atMouth=minus(plus(f.mouth,[.018,0,-.006]),offset(rim));
    const center=mix(local(f,pose.cup),mix(atHome,atMouth,sip),pass);
    center[0]-=.154*sin(PI*pass);
    center[2]-=.095*sin(PI*pass);
    const left=plus(center,offset(handle)),right=local(f,pose.right);
    const goals=[left,right],axes=[unit(offset([0,1,0])),[sin(f.yaw),cos(f.yaw),0]];
    // 右掌先松开，离开泵柄后再落到身侧。左掌仍扣住杯耳，动作与饮水连续。
    const releaseR=ramp(.053,.942,pass),grip=ramp(.472,1,load)*(1-ramp(.004,.411,pass));
    // 压杆末段中指先越过棱面，再扣紧木把。过棱时的空隙随指节伸展和扣紧归零。
    const bar=.045*K+.069*grip*(1-grip);
    const tools={load:.692*load,l:1,r:grip,releaseR,transferL:0,transferR:0,
      local:{pivot:0,park:0},leftKind:'mug',rightKind:'pump',pass,radii:[(wire+nap)*cup.k,bar]};
    const held=P.FOLK_RIG.cookHands(f,goals,axes,tools);
    // 进出水泵时是整条手臂送杯。左掌已经扣住杯耳，只有右掌会放开压杆。
    held[0].heldMug=true;
    if(load<1){
      // 入座和收杯时由掌心带着杯子，正常持杯则保留真实握点误差。
      const d=minus(held[0].hub,left);
      for(let i=0;i<3;i++){center[i]+=d[i];left[i]+=d[i];}
    }
    cup.p=from(center);
    const trace=T.kit(actor.intent,fp,null,{pier:{cup,tilt,twist,sip,rim,handle}});
    for(const item of trace.items)actor.objects.push({shape:item.shape,transform:item.f,key:item.key,at:to(item.f.p),scale:1});
    const lip=to(h.rim.rim);
    actor.targets=goals;actor.applied=[load,grip];
    actor.actualGrips=held.map(a=>a.hub);actor.contact=held.map((a,i)=>size(minus(a.hub,goals[i])));
    actor.pier={gap:actor.contact,cup:world(f,center),rim:world(f,lip),left:world(f,left),right:pose.right,load,grip,pass,tilt};
    actor.toMouth=size(minus(lip,f.mouth));actor.taste=sip;
  }
  function equip(fp,actor){
    const T=P.TRAVEL_KIT,{frame:f,intent:intent}=actor;
    const {action,carrying,dur,el}=intent;
    const time=clamp(el/(dur||1));
    const drink=fp.hearth?.kind==='drink'&&['sip','drink'].includes(fp.hearth.state);
    const serving=action==='sip'||!!carrying||drink,eating=action==='eat'||action==='snack';
    const shoulder=avg(f.shoulders),reach=(f.reach[0]+f.reach[1])*.5;
    const bill=f.gripKind==='mouth',preparing=!!fp.work?.cafeJob;
    const holdOnly=serving||eating||!!fp.wood||action==='wood';
    const angling=intent.fishing||intent.winding;
    const base=fp.work?.drinking ? .586 : max(.087,min(.586,serving?.328*reach:.374*reach));
    const home=fp.hearth,water=home?.kind==='drink',reading=!!home?.opened;
    const washing=home?.bath||home?.kind==='wash';
    const meal=!!home?.meal&&!(home.pickled&&(home.state==='seal'||home.state==='bare'));
    const pantry=!!home?.meal&&!meal,steam=!!home?.steam;
    const bookOrMug=water||reading||washing||meal||pantry||steam;
    const armUnit=reach/1.85;
    const scale=bookOrMug?(reading?.74:washing?.482:meal?.456:pantry?.436:steam?.492:.473)*armUnit:base*(serving?1.044:eating?.741:action==='wood'?1.04:angling?1.321:preparing?.828:.946);
    // 收到胸前的器物和双肩等距。饮用时以杯沿接触鼻尖，咽下时才把杯子放回原位置。
    const step=.039*intent.walk*sin(1.01*intent.ph);
    const origin=plus(shoulder,[reach*(bookOrMug?.789:.774),0,
      reach*(reading?-.197:washing?-.017:water?-.262:meal?.333:pantry?.113:steam?-.137:serving?-.281:.257)+step]);
    const space=layout(f,origin,scale),trace=T.kit(intent,fp,space.inverse,
      {armUnit,handScale:f.rig.style.scale,scale,lips:meal?space.inverse(world(f,f.mouth)):null,
        flatLip:meal&&size(minus(f.nose,f.mouth))<.001,
        compostShoulder:fp.work?.k==='country'&&fp.work.site?.kind==='compost'?space.inverse(world(f,shoulder)):null,
        front:origin[0]-f.eye[0],drop:f.eye[2]-origin[2],beak:f.rig.style.beaked});
    const {grips,items,tip}=trace;
    const tea=fp.work?.k==='field'&&fp.work.drinking&&items.find(item=>item.key==='fieldTea');
    const teaSip=tea?teaReach(time):0;
    const cup=trace.cup||water&&fp.hearth.rim||tea&&{
      taste:teaSip,f:tea.f,rim:T.pt(tea.f,[0,.238,f.rig.style.beaked?-.038:-.331])
    };
    if(!items.length&&!grips.some(Boolean))return;
    let shift=[0,0,0];
    const center=grips[0]&&grips[1]?avg(grips):grips[0]||grips[1];
    const dip=home?.basin&&P.HEARTH.bathDip(home);
    const wipe=home?.basin&&home.wipe;
    if(dip&&items[0]){
      // 整幅毛巾相对水位下沉。两手和布角仍用一次共同解算，矮个子不靠伸长小臂去够。
      const top=space.apply(items[0].f.p);
      shift=times([0,0,home.waterLine-f.origin[2]+.255*armUnit-top[2]],dip);
    }else if(wipe){
      const front=plus(f.mouth,[.056*armUnit,0,-.028*armUnit]);
      shift=times(minus(front,space.apply(home.cloth)),wipe);
    }else if(cup&&cup.taste>.0001){
      const rim=space.apply(cup.rim);
      shift=times(minus(plus(f.mouth,[.037*reach,0,-.015*reach]),rim),cup.taste);
    }else if(eating&&items.length){
      const bite=ramp(.192,.468,time)*(1-ramp(.68,.89,time));
      shift=times(minus(plus(f.mouth,[.161*reach,0,-.019*reach]),space.apply(items[0].f.p)),bite);
    }else if(!holdOnly&&center&&angling){
      // 将摇轮留在两肩前方，收回时软木尾盖始终在腰包外。
      shift=[.148*reach,-.137*reach,.117*reach];
    }
    const far=grips.map(p=>p?plus(space.apply(p),shift):null);
    const arm=grips[1]&&!(grips[0]&&trace.pair>0&&items.some(item=>item.hand===0))?1:0;
    const bound=far[arm];
    const mouth=bill;
    const entry=trace.fieldArc?.202:fp.work?.k==='field'&&!fp.work.drinking?.149:.136;
    const weight=dur&&!holdOnly&&!trace.held?ramp(0,entry,time)*(1-ramp(trace.fieldArc?.798:.854,1,time)):1;
    const load=dur?transit(fp.work):0;
    const leftWeight=load?heldWeight(time,load):weight;
    const diff=[[0,0,0],[0,0,0]];
    // 双手共握时整件器物只许平移一次。另一只手要去按阀、抚叶或刷羊时，
    // 以接触行程退出共同约束，让提壶或提篮的手保留自己的位置。
    const coupled=serving||holdOnly||bookOrMug||fp.deskPage||angling;
    const pair=coupled?1:trace.pair??+(!!(tea&&time>=.429||rigid.has(action)));
    const lever=fp.work?.k==='country'&&fp.work.site?.kind===action&&(action==='pump'||action==='press');
    const movingPair=pair>=1;
    const propped=movingPair&&trace.fixed&&(items[0]?.key==='gardenSpade'||action==='lineNest');
    // 青蛙和螃蟹的肩膀贴地，提把必须留出壶底和爪尖的高度。
    const low=['frog','crab','octopus'].includes(actor.who);
    const safe=low?Math.max(.143*f.height,.53*scale):.048*f.height;
    const clearance=points=>Math.max(0,...points.map(p=>p?safe-p[2]:0));
    const initial=shift;
    const portion=meal&&home.portion;
    const handToMouth=portion?space.apply(portion.at):cup?plus(space.apply(cup.rim),shift):
      eating&&items.length?plus(space.apply(items[0].f.p),shift):null;
    const taste=portion?.lift||cup?.taste|| (eating?ramp(.192,.468,time)*(1-ramp(.68,.89,time)):0);
    if(mouth&&bound){
      // 喙、口鼻握住物件。进食时逐渐转到杯口或点心边缘。
      const bite=handToMouth?mix(bound,handToMouth,taste):bound;
      const p=plus(f.mouth,[.016*f.height,0,0]);
      diff[0]=diff[1]=minus(p,bite);
      actor.mouth=p;
    }else if(bound){
      // 物件坐标为右、上、前。与 layout.apply 保持同一个基底，方向量不能带平移。
      if(trace.holds){
        const dir=v=>v&&[v[2],v[0],v[1]];
        const field=fp.work?.k==='field'||!!intent.item;
        f.holds=trace.holds.map(h=>h&&({...h,field:h.field||field,axis:dir(h.axis),normal:dir(h.normal),
          tangent:dir(h.tangent),curve:h.curve&&h.curve*scale,radius:(h.radius||0)*scale}));
        // 托盘时的左肘朝外，腕抬起后袖缘仍在颊下。双耳杯由两腕共同旋入，
        // 先绕过嘴角，低头等杯口最后一段靠近。不能让袖口和脸颊冲向同一位置。
        if(meal&&items[0]?.key!=='beaker'&&f.holds[0])f.holds[0].pole=[-.436,-1.043,-1.561];
      }
      const handheld=!fp.work?.site&&fp.work?.k!=='dew'&&!fp.hearth&&!fp.deskPage&&!cup&&!eating;
      const separate=pair<1&&far.map((p,i)=>{
        if(!p)return null;
        const offset=minus(p,f.shoulders[i]),limit=f.reach[i]*.983;
        const lim=handheld?palmLimit(f,i,p,limit):limit;
        const k=min(1,lim/max(.0001,size(offset)));
        const a=mix(f.fore[i],plus(f.shoulders[i],times(offset,k)),i?weight:leftWeight);
        a[2]=max(safe,a[2]);return a;
      });
      if(pair>0){
        if(weight<1&&!propped){
          const base=mix(f.fore[arm],bound,weight),delta=minus(base,bound);
          for(let i=0;i<2;i++)if(far[i])far[i]=plus(far[i],delta);
          shift=plus(shift,delta);
        }
        const floor=clearance(far);
        if(floor>0){
          shift=plus(shift,[0,0,floor]);
          for(let i=0;i<2;i++)if(far[i])far[i][2]+=floor;
        }
        const adjust=withinReach(f,far,handheld);
        shift=plus(shift,adjust);
        for(let i=0;i<2;i++)if(far[i])far[i]=plus(far[i],adjust);
      }
      // 草束和长铲的横把在双手前面。起势先伸手、收势松开，不能把横杆拽进肚子。
      const desired=propped&&weight<1?far.map((p,i)=>mix(f.fore[i],p,weight)):
        movingPair?far:!pair?separate:far.map((p,i)=>p&&mix(separate[i],p,pair));
      if(trace.fixed&&weight<1){
        // 野外手柄有突出的销帽。起手先收向身前再向前扣指，退出时沿原弧绕开销帽。
        const t=4*weight*(1-weight);
        for(let i=0;i<2;i++)if(trace.fixed[i]&&desired[i]){
          desired[i][0]-=(fp.work?.k==='field'?.327:.48)*t;
          desired[i][2]+=.387*t;
        }
      }
      if(lever&&weight<1){
        // 先抬腕，再把手送上横杆。松开时按同一条弧收回，绕过扶杆下端铜套。
        const t=4*weight*(1-weight);
        for(const p of desired)if(p){
          p[0]-=.24*t;
          p[2]+=.479*t;
        }
      }
      if(pair>0&&pair<1){
        shift=mix(initial,shift,pair);
        for(let i=0;i<2;i++)if(far[i])far[i]=plus(space.apply(grips[i]),shift);
      }
      // 器具入袋后才松开双手。两臂独立回到身体两侧，避免左手跟着右手跳过半个身宽。
      const release=intent.winding&&intent.lineGrip<1;
      if(release)for(let i=0;i<2;i++)desired[i]=mix(f.fore[i],desired[i],intent.lineGrip);
      actor.targets=desired;
      actor.applied=release?[intent.lineGrip,intent.lineGrip]:[leftWeight,weight];
      if(handToMouth&&taste>.01){
        const expect=plus(handToMouth,minus(shift,initial));
        const gap=size(minus(f.mouth,expect));
        // 双耳饮盏转腕时会先贴近门牙，再回到下唇。全程用啜饮曲线接触，
        // 不在身高门槛处突然把头向后拉一截。
        const atTable=meal&&(items[0]?.key==='beaker'||items.some(o=>o.key==='spoon'||o.key==='fork'));
        if(atTable||gap>.006*f.height){
          // 蛙、蟹等的唇线浮在脸部基面上。若将卷边送到基面，口角会从杯口内缘穿出。
          const flat=(atTable||water||cup&&!tea)&&size(minus(f.nose,f.mouth))<.001;
          const lead=eating?.036*f.height:flat?min(.029,.00475*f.height):.003*f.height;
          f.move.mouthTarget=plus(expect,[-lead,0,.002*f.height]);
          f.move.mouthWeight=atTable?ramp(.5,1,taste):taste;
        }
      }
      f.contact=actor.applied;
      if(trace.farmCarry){
        // 让肩肘仍循原来的抬臂弧线。掌心在接近提耳时先转正，合拢由拇指和三指独立完成。
        const carry=trace.farmCarry;
        f.contact=actor.applied.slice();
        for(let i=0;i<carry.count;i++)if(f.holds?.[i]){
          f.contact[i]=carry.align;
          f.holds[i].field=true;
          f.holds[i].opening=carry.opening;
        }
      }
      P.FOLK_BODY.reachHero(f,desired,f.raise);
      for(let i=0;i<2;i++)if(far[i])diff[i]=minus(f.fore[i],far[i]);
    }
    const anchorDelta=(p,hand)=>{
      if(!bound||propped)return shift;
      let which=arm;
      if(!movingPair&&grips[0]&&grips[1]){
        const d0=size(minus(p,grips[0])),d1=size(minus(p,grips[1]));
        which=hand??(d0+.019<d1?0:1);
      }
      let delta=plus(shift,diff[which]);
      if(which<trace.farmCarry?.count&&trace.farmCarry.gap&&f.holds?.[which]?.normal){
        delta=plus(delta,times(f.holds[which].normal,trace.farmCarry.gap*f.rig.style.scale));
      }
      return delta;
    };
    for(const item of items){
      const {f:transform,key,shape}=item;
      const fluid=key==='drop'||key==='grain'||key==='dropMilk'||key==='nectar';
      const worldSite=!!fp.work?.site&&Math.min(...grips.filter(Boolean).map(g=>size(minus(g,transform.p))))>2;
      const fixed=worldSite&&item.hand==null&&!movingPair&&!bill;
      let at=plus(space.apply(transform.p),fixed&&!fluid?shift:anchorDelta(transform.p,item.hand));
      if(item.transfer&&key==='wool'&&fp.work?.service?.brush){
        // 接物按两只手的真实可达位置连续混合。短臂幼兽落篮时不会从梳齿瞬移到篮沿。
        at=mix(at,plus(space.apply(transform.p),anchorDelta(transform.p,0)),item.transfer);
      }
      if(tea&&item.hand===0){
        // 持杯时指腹贴住釉带，取放时杯耳朝外，沿腰带外缘退让大腿和袖口。
        const contact=f.rig.holds?.[0]?.ease||0;
        if(contact<1)at=plus(at,times([.917,-.082,.082],f.rig.style.scale*(1-contact)));
      }
      if(trace.fieldPail&&item.hand===0){
        // 双耳壶从腰侧取放时，手掌张开留在提耳外缘。壶、幼鱼与水面共享这段行程。
        const h=f.holds?.[0],ease=f.rig.holds?.[0]?.ease||0;
        if(h?.axis&&ease<1)at=plus(at,times(h.normal,.419*f.rig.style.scale*(1-ease)));
      }
      if(fp.work?.k==='field'&&(trace.fieldArc||key==='felt')){
        // 指节还未扣拢时，握柄在掌外。合指沿受力面把同一根柄收进虎口，松手沿原方向退回。
        const h=f.holds?.[1],ease=f.rig.holds?.[1]?.ease||0;
        if(h?.axis&&ease<1&&item.hand===1){
          const lift=times(h.normal,.312),w=f.rig.style.scale*(1-ease);
          if(key==='felt'){
            lift[0]+=.87*(1-ease);
            lift[1]+=.296*(1-ease);
          }
          at=plus(at,times(lift,w));
        }
      }
      if(item.cast&&fp.work?.k==='country'){
        // 从解算后的掌心放开。落点在田畦本身，不能再跟随手臂的长度修正而缩回来。
        const {to,k,lift}=item.cast,end=space.apply(to);
        for(let i=0;i<3;i++)at[i]+=(end[i]-at[i])*k;
        at[2]+=4*k*(1-k)*lift;
      }
      actor.objects.push({at,transform,key,shape,scale});
    }
    // 胳膊长短会改变端在手里的杯与壶。用解算后的同一副实物连回台面，保留第一、第三视角共用。
    if(trace.station){
      const actual=(key,next)=>{
        const obj=actor.objects.find(o=>o.key===key);
        if(!obj)return null;
        if(next){obj.transform=next;obj.at=space.apply(next.p);}
        return {...obj.transform,p:space.inverse(world(f,obj.at))};
      };
      trace.station(actual,(key,shape,transform)=>actor.objects.push({key,shape,transform,scale,at:space.apply(transform.p)}));
    }
    // 湿手托住壶时骨架会修正实际抓点。水柱起点和终点直接从已放好的器具及固定槽口获取。
    if(trace.roseWater){
      const pot=actor.objects.find(o=>o.key==='can');
      if(pot){
        const {u,still,end}=trace.roseWater;
        // 用最终肩肘位置还原莲蓬头。盆面固定在世界中，不随短臂的收腕动作后退。
        const lip=plus(pot.at,minus(space.apply(T.pt(pot.transform,T.nozzle)),space.apply(pot.transform.p)));
        const port=end?local(f,end):null;
        const ground=fp.q?.z??f.origin[2];
        // 野外菜地仍沿原沟槽浇灌。睡莲与海葡萄的浅汪在落水之后上涨，
        // 溅起的水珠与水柱末端一同落在此刻的水面上，不能在干盆的固定高度弹起。
        const F=P.FORT,w=fp.work;
        let dz=-.031;
        if(port&&w?.k==='flower'&&P.LIFE?.PL[w.seed]?.aquatic&&F?.bedRise){
          const lo=F.bedLevel(true,false),hi=F.bedLevel(true,true);
          dz=F.Z[1]+lo+(hi-lo)*F.bedRise(w,u)-end[2];
        }
        const bed=port?plus(port,[-.556,0,dz]):[lip[0]+1.186*scale,lip[1]-1.411*scale,ground-f.origin[2]+.012];
        const swirl=still?0:Math.sin(12.42*u+.168);
        const start=port?.373:.337,finish=port?.668:.68;
        const fall=port?.149:.168,amount=still?14:35;
        for(let i=0;i<amount;i++){
          const phase=(u/fall+i*.381966)%1,born=u-phase*fall;
          if(born<start||born>finish)continue;
          const a=i*2.39996,cs=cos(a),sn=sin(a),d=.12+.072*cos(3*a);
          const to=plus(bed,[cs*d,sn*d+.232*swirl,0]);
          const jet=plus(lip,[.051*cs,.051*sn,.018*cs]);
          const at=mix(jet,to,phase);
          at[2]+=.755*max(.031,jet[2]-to[2])*phase*(1-phase);
          actor.objects.push({key:'drop',at,transform:T.orient([0,0,0],-.346-.178*phase,-.322*phase,0),
            shape:T.prop('drop'),scale:scale*(.711+.264*phase+.119*cs)});
        }
        // 触土后一两个浅小回弹，先有水到，才扬起细珠。
        if(!still&&u>start+fall&&u<finish+fall+.069){
          for(let i=0;i<9;i++){
            const age=(u/.069+i*.618034)%1,hit=u-.069*age-fall;
            if(hit<start||hit>finish)continue;
            const a=i*2.39996,r=.153+.132*age;
            const at=plus(bed,[cos(a)*r,.232*swirl+r*sin(a),.394*age*(1-age)]);
            actor.objects.push({key:'drop',at,transform:T.orient([0,0,0],.021,0,0),
              shape:T.prop('drop'),scale:scale*(.619-.381*age)});
          }
        }
      }
    }
    if(trace.dewWater&&fp.work?.k==='dew'){
      const pot=actor.objects.find(o=>o.key==='can');
      if(pot){
        const {u,still,end}=trace.dewWater;
        const lip=plus(pot.at,minus(space.apply(T.pt(pot.transform,T.nozzle)),space.apply(pot.transform.p)));
        const bed=local(f,end);
        const spread=still?0:.352*sin((u-.352)*10.252);
        const drops=still?10:27;
        for(let i=0;i<drops;i++){
          const life=(time*6.579+i*.38197)%1,when=u-life*.152;
          // 第一批水在 0.590 一刻触土，正好是苗床入账时刻。
          if(when<.438||when>.65)continue;
          const t=i*2.39996;
          const to=plus(bed,[.113*cos(t),spread+.173*sin(t),-.203]);
          // 抛物线末端固定在泥土里，起点则跟随解算后的壶嘴。
          const at=mix(lip,to,life);
          at[2]+=.698*max(.03,lip[2]-to[2])*life*(1-life);
          actor.objects.push({key:'drop',at,transform:T.orient([0,0,0],.027,-.222*life,0),
            shape:T.prop('drop'),scale:scale*(.882+.191*cos(t))});
        }
      }
    }
    if(trace.fieldWater&&fp.work?.k==='field'){
      const {inlet,head,sink,end,first,last}=trace.fieldWater;
      const pot=actor.objects.find(o=>o.key==='dryJug'||o.key==='dryPail');
      if(pot){
        const point=p=>plus(pot.at,minus(space.apply(T.pt(pot.transform,p)),space.apply(pot.transform.p)));
        const lip=point(head),source=inlet?local(f,P.FIELD_ART.intake(fp.work.site)):lip;
        const target=inlet?point(sink):space.apply(end);
        // 出水先沿竹槽方向飞行，再弯进桶口。末段跟液位升降，避免空桶的水束悬在半空。
        if(inlet)lip[2]=min(lip[2],source[2]-.002);
        const fall=source[2]-(inlet?lip:target)[2];
        const rise=clamp(fall*.726,inlet?0:.141,.928);
        const along=t=>{
          const a=mix(source,inlet?lip:target,t);
          if(inlet){
            // 陶壶颈口窄，接水时水平速度较低，水束更早转成近乎竖直。
            const advance=pot.key==='dryJug'?1-(1-t)**2.75:t+.43*t*(1-t);
            for(let j=0;j<2;j++)a[j]=source[j]+(lip[j]-source[j])*advance+(target[j]-lip[j])*t*t;
            a[2]+=(target[2]-lip[2])*t**5;
          }
          a[2]+=rise*t*(1-t);
          return a;
        };
        const shape=T.prop('fieldSpring');
        // 每一小段以器具的横轴作长度方向。相邻端面相接，速度越快，水线收得越细。
        for(let j=0;j<9;j++){
          const a=first+(last-first)*j/9,b=first+(last-first)*(j+1)/9;
          const A=along(a),B=along(b),v=minus(B,A),dist=size(v);
          if(dist<.001)continue;
          const X=unit([v[1],v[2],v[0]]);
          const Y=abs(X[0])<.974?unit([0,-X[2],X[1]]):unit([-X[1],X[0],0]);
          const Z=[X[1]*Y[2]-X[2]*Y[1],X[2]*Y[0]-X[0]*Y[2],X[0]*Y[1]-X[1]*Y[0]];
          const scale=(inlet?1.328:1.297)*(1-.166*b+.057*cos(7.4*(a+b)-time*52));
          const transform={...T.frame([0,0,0],[...X,...Y,...Z]),sx:(dist+.005)/scale};
          actor.objects.push({key:'fieldSpring',at:mix(A,B,.5),transform,shape,scale});
        }
        if(fp.work.id==='lake')for(let j=0;j<3;j++){
          const v=inlet?(time-.352-j*.085)/.092:(time-.382-j*.102)/.179;
          if(v<0||v>=1)continue;
          const at=along(v),d=minus(along(v+.003),along(v-.003));
          const X=unit([d[1],d[2],d[0]]),Z=unit([-X[2],0,X[0]]);
          const Y=[-Z[2]*X[1],Z[2]*X[0]-Z[0]*X[2],Z[0]*X[1]];
          at[1]+=.017*sin(v*6.4+j)*sin(v*PI);
          actor.objects.push({key:'fieldFry',at,transform:T.frame([0,0,0],[...X,...Y,...Z]),shape:T.prop('fieldFry'),scale:.649});
        }
      }
    }
    if(home?.basin&&home.hem){
      const wetPoint=p=>world(f,plus(space.apply(p),anchorDelta(p)));
      actor.bath={feet:f.hind.map(p=>world(f,p)),hem:home.hem.map(wetPoint)};
    }
    if(washing&&actor.gaze&&items.length){
      const p=items[0].f.p,mid=plus(space.apply(p),anchorDelta(p));
      const v=minus(mid,f.eye),angle=atan2(v[2],max(.17,v[0]));
      actor.gaze.pitch+=(clamp(angle,-1.183,-.412)+clamp(fp.pitch-home.pitch,-.535,.644)-actor.gaze.pitch)*P.HEARTH.entry(home);
    }
    if((meal||pantry)&&actor.gaze&&items.length){
      const mid=actor.objects[0].at;
      const v=minus(mid,f.eye),atLips=portion?.lift||0;
      const angle=atan2(v[2]+.183*armUnit,max(.068,v[0]));
      const natural=clamp(angle,-1.337,-.464)*(1-.464*atLips)-.321*atLips;
      actor.gaze.pitch+=(natural+clamp(fp.pitch-home.pitch,-.504,.796)-actor.gaze.pitch)*P.HEARTH.entry(home);
      if(portion)actor.portion=plus(space.apply(portion.at),shift);
    }
    if(steam&&actor.gaze&&home.target){
      const stones=local(f,home.target),ladle=actor.objects[0];
      const aim=ladle?mix(stones,ladle.at,.657):stones;
      const v=minus(aim,f.eye);
      const gaze=atan2(v[2],max(.117,v[0]));
      actor.gaze.pitch+=(clamp(gaze,-1.215,-.524)+clamp(fp.pitch-home.pitch,-.558,.847)-actor.gaze.pitch)*P.HEARTH.entry(home);
    }
    if(water&&actor.gaze&&cup){
      const mid=plus(space.apply(cup.f.p),anchorDelta(cup.f.p));
      const v=minus(mid,f.eye);
      const angle=atan2(v[2]+.491*armUnit,max(.17,v[0]));
      const drift=clamp(fp.pitch-home.pitch,-.602,.694);
      // 满杯的杯底低，接近见底时才仰起来。长吻、高眼的主角尤其不能把三口
      // 都钉在同一俯角上。视线随双手实举的杯心留出一点提前量，抬眼仍加在其上。
      const kettle=home.tea||home.pr?.id===142&&!home.leaf;
      if(kettle)actor.cupRatio=.47*scale*cup.f.k/max(.108,size(minus(f.eye,f.mouth)));
      const sipping=kettle?clamp(atan2(v[2],max(.137,hypot(v[0],v[1])))+.187,-1.272,-.237):-.239;
      const following=clamp(angle,-1.282,-.381)*(1-cup.taste)+sipping*cup.taste;
      // 颔首在杯沿到嘴前略收住，松手后再随手腕落下。收放端的一阶导数都为零。
      const calm=kettle?.493*cup.taste*(2-cup.taste):0;
      const natural=following+(-.848-following)*calm;
      actor.gaze.pitch+=(natural+drift-actor.gaze.pitch)*P.HEARTH.entry(home);
    }
    if(fp.hearth?.paper){
      const h=fp.hearth;
      const xyz=p=>world(f,plus(space.apply(p),anchorDelta(p)));
      h.paperWorld=h.paper.map(({p,ex,ey,...leaf})=>({...leaf,p:xyz(p),ex:xyz(ex),ey:xyz(ey)}));
      h.flyleafWorld=h.flyleaf?.map(xyz);
      if(h.opened&&actor.gaze){
        const hinge=h.spine||[0,-.37,0];
        const spine=plus(space.apply(hinge),anchorDelta(hinge));
        const v=minus(spine,f.eye);
        actor.gaze.pitch=clamp(atan2(v[2],max(.08,hypot(v[0],v[1])))+clamp(fp.pitch-h.pitch,-.623,.793),-1.412,1.273);
      }
    }
    if(tip&&valid(tip))actor.tip=plus(space.apply(tip),anchorDelta(tip));
    // 花园水泵、果园榨汁机已有整根连杆。握点由机器确定，伸手时保留真实的未接触距离。
    if(lever)actor.actualGrips=far;
    else if(mouth&&bound){
      actor.actualGrips=[null,plus(mix(bound,handToMouth||bound,taste),diff[arm])];
    }else{
      const current=grips.map((p,i)=>trace.fixed?.[i]?far[i]:p&&plus(space.apply(p),anchorDelta(p)));
      // 未扣紧或已经松手时，视线仍可追踪器具，不把空中的过渡姿势标成握紧。
      if(trace.fixed||trace.farmCarry?.gap)actor.fieldTargets=current;
      actor.actualGrips=trace.fixed?current.map((p,i)=>trace.fixed[i]&&actor.applied[i]<.999999?null:p):
        trace.farmCarry?.gap?current.map((p,i)=>i<trace.farmCarry.count?null:p):current;
    }
    actor.contact=actor.actualGrips.map((p,i)=>p&&size(minus(p,mouth?f.mouth:f.fore[i])));
    if(handToMouth){
      actor.taste=taste;
      actor.tastePoint=plus(handToMouth,plus(minus(shift,initial),diff[arm]));
      actor.toMouth=size(minus(actor.tastePoint,f.mouth));
    }
    if(!propped&&!lever&&!mouth&&!holdOnly&&fp.work?.k!=='field'&&fp.work?.k!=='dew')for(let i=0;i<2;i++){
      const a=far[i];if(!a||items.length||weight<.31||!intent.dur)continue;
      const d=size(minus(f.fore[i],a));
      if(d<.161||d>reach*3.5)continue;
      // 大机器上的拨杆以延长木柄传力，握把与输出轴始终各有一个真实端点。
      const stem=mix(f.fore[i],a,.094),mark=mix(stem,a,.141);
      actor.lines.push({from:f.fore[i],to:mark,r:.056,c:'#744732',mat:P.g3.MAT.plank,n:7});
      actor.lines.push({from:mark,to:a,r:.031,c:'#a97f50',mat:P.g3.MAT.metal,n:6});
    }
  }
  function report(actor){
    const f=actor.frame,xyz=a=>a?.map(b=>+b.toFixed(5));
    const r={species:actor.who,anim:f.anim,origin:xyz(f.origin),yaw:+f.yaw.toFixed(5),eye:xyz(actor.eyeWorld),mouth:xyz(world(f,f.mouth)),
      raise:+f.raise.toFixed(5),feet:f.hind.map(p=>xyz(world(f,p))),paws:f.fore.map(p=>xyz(world(f,p))),
      reach:xyz(f.reach),targets:actor.targets?.map(a=>a&&xyz(world(f,a))),applied:actor.applied,
      footboard:actor.seat?.height,action:actor.intent.action,tip:actor.tip&&xyz(world(f,actor.tip)),flight:actor.flight||0,
      mouthHeld:!!actor.mouth,mouthGap:actor.toMouth,taste:actor.taste,ground:actor.ground,bottom:f.bottom,top:f.top,
      grips:actor.actualGrips?.map(a=>a&&xyz(world(f,a))),contact:actor.contact,gear:actor.objects.map(o=>[o.key||o.shape.I.length,xyz(world(f,o.at)),+o.scale.toFixed(5),xyz(o.transform.r)])};
    if(actor.cooking)r.cooking={gap:actor.cooking.gap.slice()};
    if(actor.pier)r.pier=actor.pier;
    if(actor.heating){
      const q=actor.heating;
      r.heating={setting:q.setting,reach:q.reach,grip:q.grip,point:xyz(q.point),hub:xyz(q.hub),gap:q.gap};
    }
    r.signature=JSON.stringify(r);
    return r;
  }
  function make(fp,pose,id,options={}){
    const p=fp.p,h=height(p),q=fp.q,ctx=P.TRAVEL_KIT.stateOf(fp,pose,id);
    const mem=state(fp,id,ctx.t),bench=station(fp,id,mem,ctx);
    if(!bench)mem.station=null;
    const {anim,active,raise}=activity(fp,ctx,bench);
    const use=bench?bench.up:0,step=mem.dt;
    const strength=mem.rise==null||options.snap?1:1-Math.exp(-15*step);
    const rise=mem.rise=bench||fp.swim||fp.glide||fp.air?raise:
      (mem.rise??raise)+(raise-(mem.rise??raise))*strength;
    const mount=ctx.carrying||ctx.action==='sip',pitch=clamp(fp.pitch||0,-1.324,1.29);
    const handoff=id==='metro'&&!active&&!bench?P.METRO3D?.parcelGrip?.(fp,ctx.t):null;
    const carry=handoff?max(handoff.l,handoff.r):0;
    const hearth=fp.hearth;
    const chair=hearth?.chair||hearth?.basin;
    const walk=ctx.walking||anim==='walk'||anim==='run';
    // 第二个视角重取同一帧时 dt 为零，沿用刚求出的各关节权重。
    const blend=options.snap?1:1-Math.exp(-step*14.6);
    mem.strength=(mem.strength??Number(walk))+(Number(walk)-(mem.strength??Number(walk)))*blend;
    mem.duck=(mem.duck??Number(!!fp.crouch))+(Number(!!fp.crouch)-(mem.duck??Number(!!fp.crouch)))*blend;
    const eating=ctx.action==='eat'||ctx.action==='snack',drinking=ctx.action==='sip';
    const phase=ctx.dur?clamp(ctx.el/ctx.dur):0;
    const beaker=hearth?.meal&&hearth.state==='bite'&&P.TABLEWARE?.beaker?.(hearth,ramp);
    const supper=beaker?beaker.sip:hearth?.meal&&hearth.state==='bite'?ramp(.355,.871,hearth.time)*(1-ramp(.948,1.349,hearth.time)):0;
    const taste=supper|| (fp.work?.drinking?teaReach(phase):hearth?.state==='sip'?ramp(P.HEARTH?.sipStart?.(hearth)??.03,.695,hearth.time)*(1-ramp(.827,1.334,hearth.time)):eating?ramp(.192,.468,phase)*(1-ramp(.68,.89,phase)):
      drinking?ramp(.09,.431,phase)*(1-ramp(.718,.975,phase)):0);
    const workshop=bench?.up||(hearth?.opened||hearth?.meal||hearth?.steam||hearth?.kind==='drink'?
      P.HEARTH.entry(hearth)*(1-.738*taste):0);
    const bathing=hearth?.basin?P.HEARTH.immersion(hearth):1;
    mem.visualT=stanceTime(mem,ctx.t);
    const move={taste,bench:workshop,origin:toArray(q),yaw:fp.yaw,pitch:clamp(pitch*.619-.124*rise,-.543,.491)*(1-workshop)-.533*workshop,swim:!!fp.swim,crouch:!!fp.crouch,
      t:mem.visualT,raise:max(rise,carry),d:mem.d,anim,lean:bench?.093*rise:fp.work?.drinking ? .052*ramp(.012,.147,phase)*(1-ramp(.342,.503,phase)):carry*.116,airborne:!!fp.air,glide:!!fp.glide,
      seated:chair?P.HEARTH.entry(hearth)*bathing:undefined,seatZ:chair?max(0,chair[2]-q.z):0,
      reclined:hearth?P.HEARTH.recline(hearth):undefined,watch:!ctx.walking,hopP:p.hopP,
      walk:ctx.walk||0,strength:mem.strength,duck:mem.duck,dir:mem.dir};
    if(fp.stair){
      const r=fp.stair;
      if(r.landed){
        move.d=r.walked;
        move.tread=options.tread;
        move.treadDrop=clamp(q.z-r.sole+.146*ease((9.63-q.v)/.416),-.224,.457);
      }else move.haul=r.brace||0;
    }
    if(fp.waterPose){
      move.stroke=fp.waterPose.stroke;
      move.haul=fp.waterPose.wet?0:1;
      move.swim=fp.swim||move.stroke>.001;
    }
    if(fp.work?.k==='flower'&&fp.work.target&&ctx.action!=='water'&&ctx.dur){
      // 肩胯随盆沿和花心高低屈伸，落脚沿用走近时踩到的地面。只借身，不改变臂长。
      const site=fp.work.target,bend=ramp(.047,.392,phase)*(1-ramp(.732,.977,phase));
      const low=clamp((4.087-site[2]+q.z)/2.357);
      move.lean+=((.072+.116*low)-move.lean)*bend;
      move.duck+=(.263*low-move.duck)*bend;
      move.strength*=1-bend;
    }
    if(id==='garden'&&fp.work?.k==='country'&&fp.work.site?.kind==='compost'&&ctx.dur){
      // 持铲时由肩胯对准箱口。玩家仍能偏头看右侧的接土篓，不能让铲柄随视线扫过手袖。
      const s=fp.work.site,face=atan2(s.v-q.v,s.u-q.u);
      move.yaw+=delta(face,move.yaw)*ramp(0,.124,phase)*(1-ramp(.858,1,phase));
    }
    if(fp.work?.k==='country'&&fp.work.gather&&ctx.dur){
      const points=fp.work.gather.spots,second=points.length>1&&phase>=.5,spot=points[second?1:0];
      const u=points.length>1?clamp((phase-.049-(second?.451:0))/.451):fp.work.gather.feed?1-phase:phase;
      const dip=ramp(.083,.296,u)*(1-ramp(.434,.691,u));
      const high=clamp((spot[2]-2.5)/3.24);
      move.duck+=(.432*(1-high)-move.duck)*dip;
      move.lean+=(.121-.173*high-move.lean)*dip;
      move.pitch+=(.377*high-.312*(1-high)-move.pitch)*dip;
      move.strength*=1-dip;
    }
    if(fp.work?.k==='country'&&fp.work.service&&ctx.dur){
      // 量杯入桶、蜜棒蘸蜜、理顺羊背时，脚站在实物旁，身高差由髋膝和前倾消化。
      const s=P.FOLK_RIG.measure(p).scale,station=fp.work.service;
      const bend=station.brush?ramp(.068,.267,phase)*(1-ramp(.687,.892,phase)):
        ramp(.039,.174,phase)*(1-ramp(.319,.492,phase));
      move.yaw+=delta(station.yaw,move.yaw)*bend;
      const short=fp.work.verb==='milk'&&['crab','octopus'].includes(p.d.species);
      const hive=fp.work.verb==='hive';
      move.duck+=((short?.039:hive?.184:.356)+(hive?.389:.505)*clamp((s-.837)/.28)-move.duck)*bend;
      move.lean+=((hive?.154:.206)-move.lean)*bend;
      move.bench+=.814*bend;
      move.strength*=1-bend;
    }
    if(id==='farm'&&!fp.air&&!fp.swim&&P.COUNTRY3D?.millSpace)move.tuck=P.COUNTRY3D.millSpace(q,move.yaw);
    // 长尾要腾出转身空间。靠近椅子、矮桌和浴盆时顺势卷回身侧，离开后再舒展。
    if(!id&&!fp.air&&!fp.glide&&!fp.swim){
      let fold=0;
      for(const pr of P.FORT?.FIX||[]){
        if(!(pr.spot||pr.sleeper||pr.do==='bath')||Math.abs(q.z-P.FORT.Z[pr.lv])>1.6)continue;
        const d=(pr.at[0]-q.u)**2+(pr.at[1]-q.v)**2;
        if(d<6.25)fold=max(fold,1-ramp(.289,6.25,d));
      }
      move.roomFold=fold;
    }
    // 衣装只跟随身体当前动作，不写入物种、外观或存档。起身、取消和离开后直接恢复旅行装。
    if(hearth?.quilt&&hearth?.chair)move.indoorWear='night';
    else if(hearth?.steam||hearth?.basin)move.indoorWear='bath';
    if(hearth?.basin){
      move.vault=sin(PI*move.seated)**2;
      move.lean+=.112*move.vault+.096*P.HEARTH.bathDip(hearth);
      if(hearth.state==='wring'){
        move.wipe=ramp(.014,.309,hearth.time)*(1-ramp(.721,1.019,hearth.time));
        move.bench+=.55*move.wipe;
      }
    }
    if(hearth?.chair){
      const rest=move.rest=resting(hearth,q.z,P.FOLK_RIG.measure(p));
      move.seatZ=rest.drop;
      if(hearth.kind==='rock')move.lean-=.064*move.seated*sin(hearth.t*2);
      move.duck*=1-move.seated;
      move.strength*=1-move.seated;
    }
    if(fp.work?.drinking){
      // 让后脑绕颈枕慢慢后仰，嘴和杯沿一同抬起。若只转茶杯，杯沿会撞到眼睛。
      const ease=ramp(.533,.723,phase)*(1-ramp(.746,.903,phase));
      // 短吻的脸要多仰一点，杯沿才能越过眼睛下方的视野近面。
      const head=P.FOLK_FACES.fit(p,P.FOLK_RIG.measure(p).width);
      const gap=hypot(head.eye[2]-head.mouth[2],head.eye[0]-head.mouth[0]);
      const tip=.367+.291*clamp((.119+head.eye[0]-head.mouth[0])/.103)+.151*clamp((.364-gap)/.024);
      move.pitch+=(tip-move.pitch)*ease;
    }
    // 厨具只在炉面出现。开合滑轨时也不叠加通用持物、抬手或镜头。
    const kitchen=hearth?.kind==='cook',cook=kitchen&&hearth.tools;
    const grinding=id==='farm'&&fp.work?.verb==='grind'&&fp.work.pk===7103&&ctx.dur>0&&fp.work.site;
    const lettingGo=id==='farm'&&!fp.work&&!active&&!fp.air&&!fp.swim&&fp.millRelease;
    const millSite=grinding||lettingGo?.site;
    const mill=grinding?P.COUNTRY3D.millPose(phase,fp.work.turn):
      lettingGo&&P.COUNTRY3D.letGo(lettingGo,ctx.t*1000);
    if(mill){
      const w=mill.load;
      // 摇柄推远时送肩，收回时直起。脚下、磨盘和握点都用实际高度。
      move.yaw+=w*delta(PI,move.yaw);move.strength*=1-w;
      move.bench=.65*w;move.raise+=(.971-move.raise)*w;
      move.lean+=(.15-.085*mill.push-move.lean)*w;
      move.duck+=(.05-move.duck)*w;
      move.pitch+=(-.4-move.pitch)*w;
    }
    if(cook){
      const w=cook.load;
      move.yaw=cook.face;
      move.strength*=1-w;move.raise=0;
      const park=ramp(.926,1.218,cook.pour)*(1-ramp(1.312,1.665,cook.pour));
      const lean=park*(.057+.215*ease((1.014-cook.scale)/.166));
      const setDown=ramp(1.358,1.723,cook.stir)*(1-ramp(1.843,2.18,cook.stir));
      // 放下浅碟和木匙时向对应一侧屈膝。等待按键时站直些，不要一直保持半蹲。
      const brace=max(park,setDown,.667*cook.spinning);
      move.duck+=(.088+.096*brace-.032*cook.lift-move.duck)*w;
      move.lean+=(-.027-.069*brace-.108*cook.lift-move.lean)*w+.192*lean;
      move.pitch+=(-.394-move.pitch)*w;
      // 抬碟或把木匙搁上叉架时略收下巴，避开热气。肩和手不跟着后撤。
      const pouring=ramp(.018,.503,cook.pour)*(1-ramp(1.226,1.745,cook.pour));
      const lifting=ramp(.342,1.208,cook.stir)*(1-ramp(1.729,2.228,cook.stir));
      // 对较矮的伙伴，高于胸口的灶面会先经过面前。托架落下后再低头。
      const entering=hearth.state==='finish'?P.COOKERY.duration.finish-hearth.time:hearth.time;
      const dodge=ease((.957-cook.scale)/.096)*ramp(0,.073,entering)*(1-ramp(.479,.998,cook.slide));
      move.pitch+=max(0,-.108-move.pitch)*dodge;
      move.cookSteam=w*(.33+.67*(pouring+lifting))+.717*dodge;
      // 矮个子把热碟搁回架子时需要低一点蹲。伸手让开蒸汽，目光仍看着碟沿。
      const clear=ramp(.812,1.082,cook.pour)*ease((.979-cook.scale)/.069);
      move.cookPour=w*pouring*(1+.606*clear);
      move.cookRoll=lean-.146*setDown;
      move.bench=.683*w;
    }
    if(supper&&!beaker){
      // 鼻梁较长时先抬头。咽下后保持到勺沿离开鼻尖，避免回勺横穿吻部。
      const style=P.FOLK_RIG.measure(p),face=P.FOLK_FACES.fit(p,style.width);
      const nose=face.nose[0]-face.mouth[0],wide=style.beaked?1:ramp(.142,.33,nose);
      if(wide){
        const ease=ramp(.291,.578,hearth.time)*(1-ramp(1.231,1.35,hearth.time));
        move.pitch+=((style.beaked?-.027:.113+.101*wide)-move.pitch)*ease*wide;
      }
    }
    if(taste&&beaker){
      const style=P.FOLK_RIG.measure(p),face=P.FOLK_FACES.fit(p,style.width),nose=minus(face.nose,face.mouth);
      const broad=ramp(.152,.209,nose[0]);
      const share=ramp(.079,.373,taste);
      const lift=style.beaked?.047:broad*(.049+.41*beaker.pitch+.378*ramp(.275,.412,nose[0]));
      move.pitch+=(lift-.016-move.pitch)*share;
    }
    if(taste&&!fp.work?.drinking&&drinking&&!hearth){
      const style=P.FOLK_RIG.measure(p),face=P.FOLK_FACES.fit(p,style.width),nose=minus(face.nose,face.mouth);
      const broad=ramp(.152,.21,nose[0]);
      move.pitch+=(.259+.184*ramp(.25,.41,nose[0])-move.pitch)*broad*ramp(.063,.571,taste);
    }
    if(taste&&hearth?.state==='sip'&&(hearth.tea||hearth.pr?.id===142&&!hearth.leaf)){
      // 喝到杯底，吻部较长的伙伴先仰头再抬杯底。以杯口实际倾角和鼻尖位置计算。
      const style=P.FOLK_RIG.measure(p),face=P.FOLK_FACES.fit(p,style.width);
      const nose=minus(face.nose,face.mouth),angle=P.HEARTH_HANDS.sinkAngle(hearth);
      // 眼睛在唇正上方的短吻伙伴也要先抬下颌。仰头量由眼到唇的实际夹角
      // 与这杯的余水共同决定，杯沿仍贴下唇，玩家左右两侧看到的是同一具身体。
      const fromLip=atan2(face.eye[0]-face.mouth[0],max(.013,face.eye[2]-face.mouth[2]));
      const short=.546*ramp(-.631,.103,fromLip)*(.374+.626*ramp(.11,.73,angle));
      const lift=style.beaked?0:max(short,ramp(.058,.132,nose[0])*clamp(1.51*(atan2(nose[0],nose[2])+angle-1.184),0,1.037));
      const ease=ramp(.058,.469,hearth.time)*(1-ramp(.967,1.32,hearth.time));
      move.pitch+=(lift-.029+.231*sin(PI*taste)-move.pitch)*ease;
    }
    let pier;
    if(hearth?.dock&&hearth.kind==='drink'){
      const pose=P.PIER_PUMP.pose(hearth);
      const {state,time,t}=hearth;
      const load=ramp(0,.463,t)*(state==='finish'?1-ramp(0,.51,time):1);
      const pass=state==='drink'&&hearth.dockFilled?ramp(0,.45,time):Number(state==='drink'||state==='sip'||state==='finish');
      const hold=load*(1-pass);
      // 大鼻端的伙伴要先抬起吻部，再让杯口贴住下唇。转腕跟着头走，不拉长小臂。
      // 吞咽瞬间计数减一，杯子和手仍按连续时间运动。
      const initial=(hearth.amount||0)+Number(!!hearth.contact);
      const volume=clamp(initial-ramp(.607,.946,time),0,3);
      const tilt=taste*atan2(.719-.206*volume,.47);
      let lift=0;
      if(taste){
        const style=P.FOLK_RIG.measure(p),face=P.FOLK_FACES.fit(p,style.width);
        const snout=minus(face.nose,face.mouth);
        if(!style.beaked&&snout[0]>.058)lift=ramp(.058,.132,snout[0])*clamp(1.51*(atan2(snout[0],snout[2])+tilt-1.184),0,1.037);
      }
      pier={pose,load,pass,sip:taste,tilt,lift};
      move.yaw+=delta(0,move.yaw)*hold;
      move.strength*=1-load;
      move.raise=.97*load;move.bench=load*(1-.738*taste);
      move.duck+=(.092*pose.stroke-move.duck)*load;
      // 从水嘴下方撤杯后把重心移向脚跟，避开头顶横管。长喙、短臂站得最近。
      const away=load*pass*(.37+.63*clamp((q.u-23.95)/.144));
      move.lean+=(.05+.056*pose.stroke)*hold-.181*away;
      move.wheelShift=-.16*away;move.wheelYaw=0;
      move.pitch+=(-.462+.42*taste+lift-move.pitch)*load;
    }
    const wheel=!id&&!active&&!bench&&fp.heating&&heatingReady(fp)&&P.FORT?.heatGrip;
    let turning;
    if(wheel){
      const h=fp.heating;
      const setting=clamp(h.setting,-1,1),reach=clamp(h.reach),grip=clamp(h.grip);
      if(Number.isFinite(setting+reach+grip)&&reach>0){
        const point=wheel(setting);
        const style=P.FOLK_RIG.measure(p);
        const bend=clamp((4.015*style.scale+q.z-point[2]-.512)/(.774*style.scale),0,.93);
        // 低档屈膝，头和胸廓留在轮圈外。小体型不需要额外踏板。
        move.duck+=(bend-move.duck)*reach;
        move.lean+=(-.157*bend-.005-move.lean)*reach;
        // 抬手前重心留在后脚，先探肩，髋关节才逐渐跟上，靴底始终落在原地。
        const step=(heatClear[p.d.species]||0)*reach*reach/style.scale;
        // 高个子拨最低一档时肩头再往前送一点，留出踏点和朝向的误差。
        move.lean+=.121*step+.033*ease((style.scale-.938)/.125)*bend*reach;
        // 曲柄转到眼前时，身体跟着往右让半个肩宽，看见木把侧面与压上去的指节。
        // 两脚与轮轴都留在原位。肩髋的侧倾沿用持锅时的分量，低档回到左臂可达的位置。
        const aside=ease((setting+1)/.96)*reach;
        const axisYaw=P.FORT.RM.green.deg*PI/180-PI/2-fp.yaw;
        const slide=.299*aside;
        const soften=.145*aside*(1-bend);
        move.duck+=soften;
        move.lean-=.273*soften;
        move.cookRoll=-.107*aside;
        move.wheelShift=hypot(.81*step,slide);
        move.wheelYaw=axisYaw+atan2(slide,.81*step);
        move.bench=.978*reach;
        move.strength*=1-reach;
        turning={point,setting,reach,grip,axisYaw};
      }
    }
    // 野外低处的花药、种架和浅水用屈膝送肩。只在已经落脚的手采动作内变姿，
    // 不把头部镜头推向模型，不移动双脚或延伸臂骨。拨杆与茶阀仍按各自的轴解算。
    // 吧台热件在胸前上方。两肩前送、后颈略收，视线留在操作处，给长喙和宽口鼻留出空间。
    if(fp.work?.cafeJob&&['espresso','steam','tamp','art'].includes(ctx.action)&&!fp.air&&!fp.swim){
      const service=ramp(0,ctx.action==='tamp'?.076:.102,phase)*(1-ramp(.92,1,phase));
      // 拉花最后一笔横穿奶泡，右手会把壶底扬高。抬腕时再收颈让出壶底。
      const lift=ramp(.174,.43,phase)*(1-ramp(.766,.874,phase));
      move.bench+=((ctx.action==='art'?.273+.397*lift:1)-move.bench)*service;
      move.pitch+=(-.482-move.pitch)*service;
      move.lean+=(-.027-move.lean)*service;
      move.lookAside=(ctx.action==='steam'?-.104:ctx.action==='tamp'?-.131:ctx.action==='art'?-.217:.232)*service;
    }
    if(fp.work?.k==='dew'&&!fp.air&&!fp.swim){
      const net=fp.work.key==='net',s=P.FOLK_RIG.measure(p).scale;
      const ready=ramp(0,net?.127:.281,phase)*(1-ramp(net?.791:.753,1,phase));
      const low=net?clamp((s-.912)*1.176):.338;
      move.duck+=(low-move.duck)*ready;
      move.lean+=((net?.058:.113)-move.lean)*ready;
      move.pitch+=((net?-.527:-.53)-move.pitch)*ready;
      if(net){
        // 右肩送到轮缘前，后颈收回，不让短喙和上行的柄帽相撞。
        move.bench+=(1-move.bench)*ready;
        move.lookAside=(P.FOLK_RIG.measure(p).beaked?.152:.419)*ready;
      }
      move.strength*=1-ready;
    }
    if(hearth?.dew){
      const {state:s,time:t}=hearth,ready=ramp(0,.294,hearth.t)*(s==='finish'?1-ramp(.976,1.238,t):1);
      const turn=s==='drawDew'?ramp(.771,1.338,t)*(1-ramp(2.937,3.442,t)):0;
      move.yaw=hearth.yaw-.605*turn;
      move.lean+=((.105-.184*(s==='drawDew'?ramp(.316,.616,t)*(1-ramp(.879,1.277,t)):s==='finish'?ramp(.17,.42,t)*(1-ramp(.81,.998,t)):0))*(1-taste)-move.lean)*ready;
      move.pitch+=(-.44+.347*taste-move.pitch)*ready;
      move.bench+=(1-.773*taste-move.bench)*ready;
      move.strength*=1-ready;
    }
    const lowJob=fp.work?.k==='field'&&fp.work.site;
    if(lowJob&&!lowJob.crank&&lowJob.kind!=='stove'&&!fp.air&&!fp.swim&&!fp.glide){
      const ringing=lowJob.kind==='chime';
      const settle=ramp(.002,ringing?.274:.306,phase)*(1-ramp(.698,.998,phase));
      const base=P.DEST?.surfZ?.(lowJob.id,lowJob.u,lowJob.v)??q.z;
      const uphill=clamp((base-q.z-.101)/.512);
      const filling=lowJob.kind==='jar'||lowJob.kind==='basket'&&!P.FIELD_ART.gatheringAt(fp.work);
      const crouch=ringing?.523:filling?.913:1.057-.543*uphill;
      move.duck+=(crouch-move.duck)*settle;
      move.lean+=((ringing?.267:filling?.105:.377-.129*uphill)-move.lean)*settle;
      move.bench+=((filling?.631:.912)-move.bench)*settle;
      // 移栽时目光跟着掌底的根团往下走，起身仍交还原先的自由视线。
      const tending=lowJob.kind==='reed'||lowJob.kind==='basket'&&!filling;
      // 长喙会扫到提起的叶尖，靠近时提前收颏。松手后仍能低头观察株脚。
      const bill=tending&&P.FOLK_RIG.measure(p).beaked?ramp(.31,.488,phase)*(1-ramp(.761,.942,phase)):0;
      const down=tending?(lowJob.kind==='reed'?.933:.839)-.074*uphill-.189*bill:.472;
      move.pitch+=(-down-move.pitch)*settle;
      if(tending)move.reedBalance=settle*(1-.23*uphill);
      move.strength*=1-settle;
    }
    const travel=P.GROUND_STEP?.frame(fp);
    if(travel&&!bench&&!fp.work&&!hearth?.dew&&!move.seated&&!move.vault&&!move.swim&&!move.haul){
      move.travel=travel;
      move.cycle=travel.cy;
      move.strength=fp.air?0:travel.weight;
      move.dir=[travel.dx,travel.dy];
      move.walk=travel.weight*(1+.4*travel.run);
      move.treadDrop=travel.drop/travel.scale;
      if(!fp.air)move.tread=options.tread;
    }
    if(id&&!bench&&!mill)P.GROUND_STEP?.support?.(fp,id,move,P.FOLK_RIG.measure(p).scale);
    if(fp.depth?.work)P.DEPTH_HANDS.bend(fp,move);
    const passage=fp.depth?.index===-1&&!fp.depth.run&&!fp.depth.pending;
    if(fp.depth?.index>=0&&!fp.depth.run&&!fp.depth.pending&&!fp.air&&!fp.swim&&P.DEPTH_WALK?.support){
      const L=P.DEPTH_LAND.level(fp.depth.index);
      if(L)Object.assign(move,P.DEPTH_WALK.support(L,q,move.yaw,P.FOLK_RIG.measure(p).scale));
    }else if(!id&&(!fp.depth||passage)&&!fp.air&&!fp.swim&&!fp.work&&!fp.stair&&!bench&&!hearth&&
        !move.seated&&!move.lie&&!move.vault&&!move.haul&&P.RAVINE_SILL?.support){
      // 泉边窄踏石低于整格。以真实三角面约束同一具身体的左右靴底，眼位自然跟随。
      const face=P.RAVINE_SILL.support(q,move.yaw,P.FOLK_RIG.measure(p).scale,move.treadDrop,passage,move);
      if(face)Object.assign(move,face);
    }
    const f=P.FOLK_BODY.heroPose(p,h,move);
    if(!f||!valid(f.eye)||!valid(f.mouth)||!f.fore?.every(valid)||!f.hind?.every(valid))return null;
    const actor={frame:f,humanoid:true,id,at:toArray(q),intent:ctx,objects:[],lines:[],time:pose.t,who:p.d.species,ground:q.z,bench:null,
      flight:fp.glide?ramp(0,.294,ctx.t-(fp.glideT||0)/1000):ctx.flight,canopy:fp._canopy||0,cloak:options.cloak};
    if(fp.swim)f.origin[2]+=options.swimEye-f.eye[2];
    else if(move.haul&&!move.tread){
      // 双脚收拢之前掌根和膝部也不能沉进台阶。相机随后直接读取这具身体的眼点。
      const touch=min(f.bottom,...f.knees.map(p=>p[2]-.248),...f.fore.map(p=>p[2]-.252));
      f.origin[2]+=max(-touch,min(0,(fp.eyeH??f.eye[2])-f.eye[2]));
    }
    if(cook){
      P.FOLK_RIG.lookWheel(f,local(f,cook.look),cook.load);
    }else if(hearth&&!kitchen)homePosition(fp,actor);
    if(bench)placeAtBench(actor,bench);
    if(turning)P.FOLK_RIG.lookWheel(f,local(f,turning.point),turning.reach);
    if(mill)P.FOLK_RIG.lookWheel(f,[1.97,0,3.56],mill.load);
    // 已就位的手磨以柄轴和肩肘实测净空为准。通用体素把喙/鼻端的余量
    // 算进了木柄，会把整副骨架推离握点。离开操作位立即恢复行走防撞。
    const onMark=mill&&!fp.air&&!fp.swim&&Math.hypot(q.u-millSite.u-P.COUNTRY3D.millSeat,q.v-millSite.v)<.0041;
    if(!onMark)options.protectBody?.(actor);
    if(turning){
      const {point,setting,reach,grip}=turning;
      const yaw=turning.axisYaw;
      const axis=[cos(yaw),sin(yaw),0],target=local(f,point);
      const hold=P.FOLK_RIG.turnWheel(f,target,axis,reach,grip,setting);
      // 手轮由城堡绘制。另一视角重用这次解出的四指和掌垫，无额外道具批次。
      actor.heating={setting,reach,grip,point,hub:world(f,hold.hub),gap:hold.gap};
      actor.targets=[target,null];actor.applied=[grip,0];
      actor.actualGrips=[hold.hub,null];actor.contact=[hold.gap,null];
    }
    if(cook){
      const theta=f.yaw,c=cos(theta),s=sin(theta);
      const axes=[cook.leftAxis,cook.rightAxis].map(q=>[q[0]*c+q[1]*s,q[1]*c-q[0]*s,q[2]]);
      const goals=[local(f,cook.left),local(f,cook.right)];
      const g=cook.local;
      const center=[cook.leftKind==='ear'?g.leftEar:g.dishGrip,cook.rightKind==='ear'?g.rightEar:g.grip];
      for(let i=0;i<2;i++){
        const q=center[i],site=[q[0]+cook.move,q[1],q[2]];
        goals[i]=mix(goals[i],site,ease((i?cook.r:cook.l)/.357));
      }
      const held=P.FOLK_RIG.cookHands(f,goals,axes,cook);
      actor.cooking={gap:held.map(h=>h.gap)};
      actor.targets=goals;actor.applied=[cook.l,cook.r];
      actor.actualGrips=held.map(h=>h.hub);actor.contact=actor.cooking.gap;
    }else if(mill){
      const {u,v}=millSite,z=P.DEST.surfZ('farm',u,v);
      const points=[mill.left,mill.right].map(a=>[u+a[0],v+a[1],z+a[2]]);
      const goals=points.map(p=>local(f,p));
      const tools={load:.692*mill.load,l:mill.grip,r:mill.grip,transferR:0,transferL:0,
        local:{pivot:0,park:0},leftKind:'peg',rightKind:'peg'};
      const held=P.FOLK_RIG.cookHands(f,goals,[[0,0,1],[0,0,1]],tools);
      actor.mill={points,grip:mill.grip,load:mill.load};
      actor.targets=goals;actor.applied=[mill.grip,mill.grip];
      actor.actualGrips=held.map(h=>h.hub);actor.contact=held.map(h=>h.gap);
    }else if(fp.depth?.work)P.DEPTH_HANDS.solve(fp,actor);
    else if(pier)pierHands(fp,actor,pier);
    else if(hearth?.dew)dewScoop(fp,actor,hearth);
    else if(active&&!kitchen&&!fp.swim&&!actor.flight&&!bench)equip(fp,actor);
    if(handoff&&carry>.001&&!fp.swim&&!fp.air){
      f.contact=actor.applied=[handoff.l,handoff.r];
      actor.targets=[handoff.left,handoff.right].map((grip,i)=>mix(f.fore[i],local(f,grip),f.contact[i]));
      P.FOLK_BODY.reachHero(f,actor.targets,carry);
      actor.parcel=true;
      const pair=avg(actor.targets);
      const entering=!!fp.metroParcel;
      if(!mem.handover||mem.handover.incoming!==entering&&entering){
        mem.handover={incoming:entering,yaw:fp.yaw,pitch:fp.pitch};
      }
      const a=mem.handover;a.incoming=entering;
      const turn=abs(delta(fp.yaw,a.yaw)),tilt=fp.pitch-a.pitch;
      if(turn>.218||abs(tilt)>.167)a.manual=true;
      if(!a.manual){
        actor.parcelFocus=world(f,pair);
        const ray=minus(pair,f.eye);
        const target=clamp(atan2(ray[2]+.362,max(.51,ray[0])),-.978,.318);
        const weight=carry*(1-ramp(.06,.218,turn))*(1-ramp(.046,.167,abs(tilt)));
        actor.gaze={yaw:fp.yaw,pitch:fp.pitch+(target+tilt-fp.pitch)*weight};
      }
    }else mem.handover=null;
    actor.eyeWorld=world(f,f.eye);
    actor.mouthWorld=world(f,f.mouth);
    actor.bodyWorld=world(f,avg(f.shoulders));
    actor.forward=f.yaw;
    attend(fp,actor,bench);
    focusOnTask(fp,actor,mem);
    if(fp.deskPage||mem.onPage)watchPage(fp,actor,mem);
    if(fp.cafePage||mem.onCup)watchCup(fp,actor,mem);
    actor.aiming=!!use||!!mount;
    if(options.bob&&actor.tip){
      const b=options.bob;
      actor.bob=[b.u,b.v,b.z+.3-(b.dip||0)];actor.iceLine=!!b.ice;
    }
    return actor;
  }
  function draw(m,p,actor,eyes){
    const pk=m.pick,sw=m.sway;m.pk(0);m.sway=0;
    try{
      if(!P.FOLK_BODY.putHero(m,p,actor.frame,eyes))return false;
      if(actor.frame.move.rest?.quilt&&actor.frame.rig.lie>.003&&!actor.quilt){
        actor.quilt=P.HEARTH_HANDS.restQuilt(actor.frame);
        actor.objects.push(actor.quilt,actor.quilt.detail);
      }
      P.EQUIPMENT.draw(m,actor);
      if(actor.tastingPage)actor.tastingPage.seen=actor.intent.carrying;
      if(actor.fieldTool)P.DEPTH_HANDS.draw(m,actor);
      return true;
    }finally{m.pk(pk);m.sway=sw;}
  }
  // 站在手轮右前方，左手够得到两端止挡，也给架边与表盘留出眼位。
  // 这些短臂或长喙伙伴在松手时会碰到面部保护体素。鞋尖留出所需的额外后距（Z）。
  const heatClear={hamster:.218,penguin:.287,chick:.518,duck:.385,parrot:.342,seagull:.316};
  function heatingStand(p){
    const room=P.FORT?.RM?.green;
    if(!room||!p?.d?.species)return null;
    const {scale:s,breadth:w,sleeve:r}=P.FOLK_RIG.measure(p);
    const x=.765+.249*s*w,y=-4.14+.129+.547*s*r+.075*s-.057*clamp((.912-s*r)/.146)+(heatClear[p.d.species]||0)/K;
    const a=room.deg*PI/180,c=cos(a),b=sin(a);
    return {u:room.c[0]+x*c-y*b,v:room.c[1]+x*b+y*c,z:P.FORT.roomGround('green'),yaw:a-PI/2-.104};
  }
  function heatingReady(fp){
    if(!fp?.q||fp.air||fp.glide||fp.swim||fp.crouch||fp.pose||fp.cup||fp.hearth||fp.fish||fp.wood||fp.twig)return false;
    const s=heatingStand(fp.p),q=fp.q;
    return !!(s&&hypot(q.u-s.u,q.v-s.v)<=.011&&abs(q.z-s.z)<=.026&&abs(delta(fp.yaw,s.yaw))<=.021);
  }
  function pierStand(p){
    const r=P.FOLK_RIG.measure(p),reach=1.85*r.scale*r.sleeve;
    const u=clamp(24.04+(1.85-reach)*.401+.048*ease((.935-r.scale)/.11),23.967,24.235);
    return {u,v:52.855,z:.25,yaw:0};
  }
  const height=p=>P.FOLK_RIG.measure(p).height;
  const eyeLevel=p=>P.FOLK_RIG.measure(p).eyes;
  const isHumanoid=p=>!!P.FOLK_RIG.wear[p?.d?.species];
  P.PROTAGONIST={make,draw,report,crossGate,supportOf,height,eyeLevel,isHumanoid,heatingStand,heatingReady,pierStand};
})();
