// 城堡温室的一只手轮。现实中的管线、花房的生长记录和主角的手共用同一角度。
// 这段动作只占用人物，不改地图、镜头模式或窗口；视图切换期间仍走正常时钟。
(() => {
  'use strict';
  const P=window.PP;
  const levels=['cool','mild','warm'];
  const record=()=>P.econ.E();
  const temp=()=>({cool:-1,warm:1})[record()?.gh?.temp]||0;
  const stop=x=>Math.max(0,Math.min(1,x));
  const ease=x=>(x=stop(x),x*x*(3-2*x));
  const still=()=>P.G.save.settings.reduceMotion||window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
  const approach=350,close=100,latch=696,open=102,withdraw=320;
  let dial;
  // 外部花架也能改温度。重新载入时忘掉旧档动画；连续反拨从眼前的角度起步。
  function setting(now){
    const value=temp(),e=record();
    if(!dial||dial.e!==e||now<dial.at||still()){
      dial={e,at:now,from:value,to:value};
      return value;
    }
    const current=dial.from+(dial.to-dial.from)*ease((now-dial.at)/latch);
    if(value!==dial.to)dial={e,at:now,from:current,to:value};
    return current;
  }
  const next=(fp,reverse=false)=>temp()?0:(fp?.dialDir||1)*(reverse?-1:1);
  function cancel(fp){
    if(fp.bankAim?.valve&&fp.bankAim.blend<1)fp.bankAim=null;
    fp.wheel=null;
    fp.heating=null;
  }
  const unavailable=(fp,now)=>fp.air||fp.glide||fp.swim||fp.lift||fp.wood||fp.cup||fp.cafeManual||
    fp.fish||fp.hearth||fp.crouch||fp.pose||fp.twig||fp.p.action!=='fp'||fp.work&&now<fp.work.t0+fp.work.dur;
  const face=(fp,a)=>{fp._cam=fp._camT=fp.aim=fp.waitPick=null;fp.aimT=-Infinity;
    a.yaw=fp.yaw;a.pitch=fp.pitch;};
  function engage(fp,a,now){
    // 扣住手柄才换档。扣指前取消不会触摸存档。
    const from=temp();
    setting(now);
    if(from===a.goal||!P.LIFE.setTemp(levels[a.goal+1]))return cancel(fp);
    fp.dialDir=a.goal-from;
    a.changed=now;a.previous=a.goal;
    a.touched=true;
    if(fp.bankAim?.valve)fp.bankAim.read=true;
    fp.heating={setting:setting(now),reach:1,grip:1};
    face(fp,a);
  }
  // 先试直线，再从花架和木桶之间绕到使用面。每段用同一地面和
  // 身体碰撞做采样，挪过的家具不会被穿越或覆盖。
  function path(fp,end,canStand){
    const line=(a,b)=>{
      const n=Math.max(1,Math.ceil(Math.hypot(b.u-a.u,b.v-a.v)/.107));
      for(let i=1;i<=n;i++)if(!canStand(a.u+(b.u-a.u)*i/n,a.v+(b.v-a.v)*i/n,fp.q.z))return false;
      return true;
    };
    if(line(fp.q,end))return [end];
    const room=P.FORT.RM.green,t=room.deg*Math.PI/180;
    for(const [x,y] of [[1,-2.66],[.49,-2.23],[1.72,-1.68],[.5,-.94],[.77,.09]]){
      const b={u:room.c[0]+x*Math.cos(t)-y*Math.sin(t),v:room.c[1]+x*Math.sin(t)+y*Math.cos(t)};
      if(line(fp.q,b)&&line(b,end))return [b,end];
    }
  }
  function begin(fp,reverse,canStand){
    const now=performance.now(),goal=next(fp,reverse);
    if(unavailable(fp,now)){
      P.ui.toast('站稳，腾出手再转',1.35);
      return;
    }
    const a=fp.wheel;
    if(a){
      if(a.previous!==temp()||a.e!==record()||a.owner!==fp.p)return cancel(fp);
      a.goal=goal;
      if(a.touched&&now-a.changed<latch&&P.PROTAGONIST.heatingReady(fp))engage(fp,a,now);
      else if(a.touched){
        // 刚松手又转时沿原姿势扣回，避免手指瞬移。
        const h=fp.heating;
        a.touched=false;
        a.raised=now;
        a.initial=h&&{reach:h.reach,grip:h.grip};
      }
      return;
    }
    const end=P.PROTAGONIST.heatingStand(fp.p);
    const route=path(fp,end,canStand);
    if(!route||Math.abs(end.z-fp.q.z)>.14){
      P.ui.toast('手轮前要留半步空地，从花架右边靠近。',2.25);
      return;
    }
    const ready=fp.bankAim?.valve&&P.PROTAGONIST.heatingReady(fp);
    fp.auto=fp.mapGoal=fp.through=fp.sampleFocus=null;
    if(!ready)fp.bankAim=null;
    fp.mx=fp.my=null;
    fp.wheel={e:record(),owner:fp.p,previous:temp(),goal,end,route,at:now};
    if(ready)fp.wheel.raised=now;
    face(fp,fp.wheel);
  }
  const driven=['f','b','l','r','tr','tl','crouch'];
  const delta=t=>Math.atan2(Math.sin(t),Math.cos(t));
  function walk(fp,a,dt,move,speed){
    const q=fp.q,p=a.route[0],end=a.end;
    const du=p.u-q.u,dv=p.v-q.v,d=Math.hypot(du,dv);
    const r=Math.max(0,Math.min(.05,dt));
    a.walking=d>.0001&&r>0;
    if(a.walking){
      const step=Math.min(d,r*5.74*speed);
      const ok=move(du*step/d,dv*step/d);
      fp.bob+=r*9;
      if(!ok||Math.hypot(q.u-p.u,q.v-p.v)>d-step+.026||Math.abs(q.z-end.z)>.095){
        cancel(fp);
        P.ui.toast('手轮旁有东西挡路了',1.8);
        return false;
      }
    }
    const angle=delta(end.yaw-fp.yaw);
    fp.yaw+=Math.sign(angle)*Math.min(Math.abs(angle),r*4.7);
    const [x,y,z]=P.FORT.heatAim();
    const pitch=Math.atan2(z-q.z-P.PROTAGONIST.eyeLevel(fp.p),Math.max(.37,Math.hypot(x-q.u,y-q.v)-.32)*2.83/1.155);
    const tilt=pitch-fp.pitch;
    fp.pitch+=Math.sign(tilt)*Math.min(Math.abs(tilt),r*2.68);
    face(fp,a);
    if(Math.hypot(p.u-q.u,p.v-q.v)>.0002)return false;
    if(a.route.length>1){a.route.shift();return false;}
    if(Math.abs(delta(end.yaw-fp.yaw))>.001||Math.abs(tilt)>.012)return false;
    if(!P.PROTAGONIST.heatingReady(fp))return cancel(fp);
    a.walking=false;
    fp.bankAim={id:null,u:q.u,v:q.v,x,y,z,yaw:fp.yaw,pitch:fp.pitch,valve:true,blend:0};
    return true;
  }
  function step(fp,dt,move,speed,interrupted){
    const a=fp.wheel,now=performance.now();
    if(!a)return;
    if(interrupted||a.e!==record()||a.owner!==fp.p||a.previous!==temp()||now<a.at||
        unavailable(fp,now)||fp.auto||fp.mapGoal||fp.crouchT||driven.some(k=>fp.keys.has(k))||
        Math.abs(delta(a.yaw-fp.yaw))+Math.abs(a.pitch-fp.pitch)>.026){
      return cancel(fp);
    }
    if(a.raised==null){
      if(now-a.at>4400)return cancel(fp);
      if(!walk(fp,a,dt,move,speed))return;
      a.raised=now;
    }
    if(!P.PROTAGONIST.heatingReady(fp))return cancel(fp);
    const calm=still();
    if(!a.touched){
      const h=a.initial,r=h?.reach||0,g=h?.grip||0;
      const elapsed=now-a.raised,stretch=approach*(1-r),grasp=close*(1-g);
      const reach=r+(1-r)*ease(elapsed/Math.max(.01,stretch));
      const grip=g+(1-g)*ease((elapsed-stretch)/Math.max(.01,grasp));
      if(fp.bankAim?.valve)fp.bankAim.blend=calm?1:Math.max(fp.bankAim.blend,reach);
      if(!calm&&elapsed<stretch+grasp){
        fp.heating={setting:setting(now),reach,grip};
        return;
      }
      engage(fp,a,now);
      if(!fp.wheel)return;
    }
    const elapsed=now-a.changed-latch;
    if(calm||elapsed>=open+withdraw)return cancel(fp);
    fp.heating={setting:setting(now),reach:1-ease((elapsed-open)/withdraw),grip:1-ease(elapsed/open)};
  }
  P.THERMOSCOPE={temp,setting,next,begin,step,cancel};
})();
