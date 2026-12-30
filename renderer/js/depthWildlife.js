// 纵谷旧生境仍使用原来的图鉴号、毛色和自然体骨架。时刻只影响出没，不改写领养或物种存量。
(function depthWildlife(){
  'use strict';
  const P=window.PP;
  const residents=Object.freeze({
    meadow:[['deer',5.4,'fawn'],['rabbit',2.2]],
    undergrove:[['hedgehog',2],['rabbit',2.3]],
    cave:[['brownbear',5.3],['porcupine',2.4]]
  });
  function species(id){
    return (residents[id]||[]).map(([species,height,coat],i)=>({species,height,coat,pk:7200+i}));
  }
  const {sin,cos,atan2,hypot,abs,min,max,PI}=Math;
  const TAU=PI*2,Z=2.83/1.155;
  const herd=new WeakMap(),lanes={
    // 朝露石的两侧各留一蓬草。一条鹿径沿泉边缓坡走，兔子从上面的积草里出来。
    meadow:[
      [[2.35,5.83],[4.44,7.12],[5.98,6.2],[5.18,4.02],[3.93,5]],
      [[3.72,-4.56],[5.38,-3.3],[6.38,-5.51],[4.7,-6.2],[3.59,-6.07]]],
    // 风倒木的松土、蕨类和枯枝落在两边，保留中间接种时转身的距离。
    undergrove:[
      [[-4.1,-2.8],[-5.4,-1.6],[-5.51,-3.623],[-3.25,-4.414],[-3.1,-5.729]],
      [[3.631,-4.6],[4.8,-3.1],[5.66,-4.98],[4.95,-6.112],[3.607,-5.7]]],
    // 它们不住在水里的音石旁。漂木汊通向潮音室的旱岸偶有来客，平常只留爪印和被啃过的水漂木。
    cave:[
      [[8.88,-8.818],[9.77,-10.2],[11.14,-9.677],[11.66,-7.965],[10.139,-8.651]],
      [[6.12,-5.69],[7.827,-6.573],[9.65,-8.523],[7.92,-9.07],[6.83,-7.42]]]
  };
  const body={deer:[1.48,.66,.75,4.66],rabbit:[.67,.373,.468,3.61],hedgehog:[.573,.354,.328,2.76],
    porcupine:[1.222,.61,.413,3.12],brownbear:[2.313,1.147,.512,5.08]};
  const lines={deer:'小鹿停在水边，耳尖朝这边转了转。',brownbear:'棕熊在漂木旁停下，抬头嗅了嗅。',
    hedgehog:'刺猬探出鼻尖，轻轻嗅了嗅。',rabbit:'兔子停下啃草，静静地听。',porcupine:'豪猪放下前爪，身上的刺慢慢伏平。'};
  const arc=(a,b)=>atan2(sin(a-b),cos(a-b)),lerp=(a,b,t)=>a+(b-a)*t;
  const clamp=(a,x=0,y=1)=>max(x,min(y,a));
  const distance=(a,b)=>hypot(a.u-b.u,a.v-b.v);
  // 动物是既有消费者的近景。只读上游实际供养，现身、观察或远离都不再结一次食物或图鉴。
  function guest(id,env,eco){
    if(!lanes[id]||!eco||eco.fauna<=.024||eco.air<.033)return -1;
    const time=env?.time,late=time?.phase==='night'||time?.phase==='dusk';
    if(id==='undergrove')return late||eco.food<.031||eco.wet>.871?0:1;
    if(id==='cave')return !late&&eco.fauna>.282&&eco.food>.17&&eco.wet>.178&&eco.cover>.18?0:1;
    return late||eco.food<.027||env?.fx?.storm?1:0;
  }
  function trace(L,id,i){
    const c=L.craftData,pin=L.pins[c.pin];
    const path=lanes[id]?.[i];if(!path)return null;
    return path.map(([x,y])=>({u:pin.u+x,v:pin.v+y,z:L.ground(pin.u+x,pin.v+y)}));
  }
  function group(L,id){
    let s=herd.get(L);if(s)return s;
    const p=L.pins[L.craftData.pin];
    const solids=L.solids.filter(a=>distance(p,a)<18+a.r);
    const models=species(id).map((e,i)=>{
      const [r,width,pace,burst]=body[e.species],path=trace(L,id,i);
      return {...e,i,id,r,width,pace,burst,path,solids,home:p,floor:L.ground,seed:7+i*3+L.index};
    });
    s={models,hero:null,actor:null,t:null,stage:null,visible:false};
    herd.set(L,s);return s;
  }
  function place(a,step=0){
    const q=a.path[step],next=a.path[(step+1)%a.path.length];
    Object.assign(a,q,{at:step,rest:1.967+.36*a.i,vel:0,walk:0,dodge:false,watch:0,
      yaw:atan2(next.v-q.v,next.u-q.u),target:null});
  }
  function safe(L,a,u,v){
    const z=L.ground(u,v),r=a.r;
    if(z==null||L.edge(u,v)<r+.167||L.roof(u,v)<z+a.height+.361||
       hypot(u-a.home.u,v-a.home.v)<4.28+r||L.water(u,v)!=null)return false;
    for(const b of a.solids){
      if(abs(u-b.u)>r+b.r+.077||abs(v-b.v)>r+b.r+.077||b.z>z+a.height+.158||b.z+b.h<z-.059)continue;
      if((b.u-u)**2+(b.v-v)**2<(b.r+r+.077)**2)return false;
    }
    for(let i=0;i<10;i++){
      const x=u+r*cos(i*TAU/10),y=v+r*sin(i*TAU/10),g=L.ground(x,y);
      if(g==null||abs(g-z)>.341+r*.714||L.water(x,y)!=null)return false;
    }
    return true;
  }
  function leg(L,a,u,v){
    const n=Math.ceil(hypot(a.u-u,a.v-v)/.319);
    for(let j=1;j<=n;j++)if(!safe(L,a,lerp(a.u,u,j/n),lerp(a.v,v,j/n)))return false;
    return true;
  }
  function detour(L,a,q,dx,dy){
    const speed=hypot(dx,dy),fast=speed>.8,r=atan2(dy,dx);
    const away=atan2(a.v-q.v,a.u-q.u),signed=(a.v-q.v)*cos(r)-(a.u-q.u)*sin(r);
    const angle=fast?r+PI/2*(signed<0?-1:1):away;
    const rise=max(1.72,a.width*2+1.071);
    const c=cos(r),s=sin(r),wait=clamp((a.burst-a.vel)/62,0,.123);
    const ax=a.u-q.u,ay=a.v-q.v;
    const closest=(x,y,vx,vy,dur)=>{
      const dt=clamp(-(x*vx+y*vy)/max(.0001,vx*vx+vy*vy),0,dur);
      return hypot(x+dt*vx,y+dt*vy);
    };
    let best=null,score=-Infinity;
    // 前爪落点要和人错开，还要检查整段斜穿是否相遇。只看终点会向着玩家迎面扑去。
    for(const drift of [0,PI,.469,-.469,PI-.469,PI+.469,.984,-.984,PI-.984,PI+.984,1.57,-1.57]){
      const t=angle+drift,rx=cos(t),ry=sin(t);
      for(const len of [rise+.869,rise,1.216,.683]){
        const u=a.u+len*rx,v=a.v+len*ry;
        if(hypot(a.path[0].u-u,a.path[0].v-v)>7.412||!leg(L,a,u,v))continue;
        const travel=len/a.burst;
        const cross=closest(ax-wait*dx,ay-wait*dy,rx*a.burst-dx,ry*a.burst-dy,travel);
        const gap=closest(u-q.u-dx*(travel+wait),v-q.v-dy*(travel+wait),-dx,-dy,.66);
        const spread=fast?abs((v-q.v)*c-(u-q.u)*s):hypot(v-q.v,u-q.u);
        const value=2.57*min(cross,gap)+.486*min(gap,rise+.491)+.359*min(spread,rise+.481)
          -.263*max(0,2.13-L.clear(u,v))-.093*abs(arc(t,angle));
        if(value>score){score=value;best={u,v};}break;
      }
    }
    return best;
  }
  function next(L,a){
    for(let j=1;j<=a.path.length;j++){
      const k=(a.at+j)%a.path.length,b=a.path[k];
      if(distance(a,b)<.32||!leg(L,a,b.u,b.v))continue;
      a.at=k;return b;
    }
    return null;
  }
  function step(L,a,q,h,t,dt,eco){
    const dx=h?clamp((q.u-h.u)/dt,-18,18):0,dy=h?clamp((q.v-h.v)/dt,-18,18):0;
    const d=distance(q,a),speed=hypot(dx,dy);
    // 最高跑速约是正常步行六倍。察觉直冲而来的脚步时提早蹬地，停步后也要先减速。
    const pace=body[a.species][3];
    a.burst=max(a.vel-18*dt,pace*(1+.448*clamp((speed-6.91)/5.172)));
    const ahead=clamp(((a.u-q.u)*dx+(a.v-q.v)*dy)/(speed*speed+.001),0,.918);
    const aim={u:q.u+ahead*dx,v:q.v+ahead*dy};
    const rush=speed>.94&&distance(a,aim)<a.r+1.039;
    const alarm=d<a.r+1.173||rush||a.dodge&&d<a.r+1.893;
    if(alarm&&(!a.dodge||!a.target&&t>a.reconsider||t>a.reconsider&&distance(aim,a.target)<a.r+1.186)){
      a.dodge=true;a.watch=0;a.rest=0;a.reconsider=t+.163;
      a.target=detour(L,a,q,dx,dy);
    }else if(a.dodge&&!alarm&&distance(a,a.target||a)<.368){
      a.target=null;a.dodge=false;a.rest=2.391;
    }
    if(a.watch>t&&!alarm){a.target=null;a.rest=1.625;}
    if(!a.target&&!a.dodge&&(a.rest-=dt)<=0){
      a.target=next(L,a);
      if(!a.target)a.rest=1.271;
    }
    const end=a.target,watch=a.watch>t;
    const yaw=watch?atan2(q.v-a.v,q.u-a.u):end?atan2(end.v-a.v,end.u-a.u):a.yaw;
    const turn=arc(yaw,a.yaw),limit=(a.dodge?6.71:2.87)*dt;
    a.yaw+=clamp(turn,-limit,limit);
    if(!end){a.vel=0;return;}
    const away=distance(end,a);
    // 转身朝向前爪，缓慢起步；受惊横跳时头先转，脚步按本次真实位移累计。
    const maxV=a.dodge?a.burst:a.pace*(.851+.281*eco.wet);
    const wanted=maxV*(a.dodge?1:clamp(1-abs(turn)/1.012)*clamp(.2+away/.287));
    a.vel+=clamp(wanted-a.vel,-(a.dodge?21:3.6)*dt,(a.dodge?37:2.463)*dt);
    const run=min(away,a.vel*dt);
    if(run>0){
      const u=lerp(a.u,end.u,run/away),v=lerp(a.v,end.v,run/away);
      if(!safe(L,a,u,v)){a.target=null;a.vel=0;a.rest=1;return;}
      a.u=u;a.v=v;a.z=L.ground(u,v);a.walk+=run;
    }
    if(away-run<.003){
      a.target=null;a.vel=0;
      a.rest=a.dodge?.373:2.53+(.5+.5*sin(4.723*a.at+a.seed))*4.1+eco.food*3.053;
    }
  }
  function animate(L,o){
    const C=L?.craftData,id=C?.id,pin=L?.pins?.[C?.pin],q=o?.player;
    if(!lanes[id]||!q||!pin)return null;
    const t=Number.isFinite(o.t)?o.t:0,eco=o.eco;
    const d=distance(q,pin),old=herd.get(L);
    if(d>42||abs(q.z-pin.z)>25){
      if(old){old.t=null;old.visible=false;old.actor=null;}
      return null;
    }
    const s=old||group(L,id);
    if(s.t!==t){
      // 同一时刻的切镜、拍照和深度通道只绘制，不能把角色又推一步。
      const gap=s.t==null?0:t-s.t;
      if(!s.actor||!s.visible||d>31){
        const arrived=guest(id,P.env?.get?.(),eco);
        if(s.actor?.i!==arrived){
          s.actor=s.models[arrived]||null;
          if(s.actor)place(s.actor,id==='meadow'&&!arrived?3:0);
        }
      }
      const a=s.actor;
      if(a){
        if(gap>0&&s.hero)step(L,a,q,gap<.681?s.hero:null,t,min(.125,gap),eco);
        else if(distance(a,q)<a.r+.909){
          // 恢复时刻可能正好落在旧兽径，选择另一处安全起点，不能把动物摆进人物身体。
          const free=a.path.reduce((i,p,j)=>distance(q,p)>distance(q,a.path[i])?j:i,0);
          place(a,free);
        }
      }
      s.hero={u:q.u,v:q.v,z:q.z};s.t=t;
    }
    s.visible=!!s.actor&&distance(q,s.actor)<31;
    return s.visible?s.actor:null;
  }
  function current(L){
    const state=herd.get(L);
    return state?.visible?state.actor:null;
  }
  function blocked(L,a,eye,z){
    const dx=a.u-eye[0],dy=a.v-eye[1],dz=z-eye[2],n=Math.ceil(hypot(dx,dy)/.196);
    for(let j=1;j<n;j++){
      const u=eye[0]+dx*j/n,v=eye[1]+dy*j/n,h=eye[2]+dz*j/n;
      const floor=L.ground(u,v);
      if(floor==null||floor+.084>h||L.roof(u,v)<h+.089)return true;
      const surface=L.water(u,v);if(surface!=null&&surface>h)return true;
      for(const b of a.solids)if(h>b.z&&h<b.z+b.h&&(u-b.u)**2+(v-b.v)**2<(b.r+.023)**2)return true;
    }
    return false;
  }
  function nearby(L,f){
    const a=current(L),state=f?.depth,q=f?.q;
    if(!a||!q||!state||state.arrival||state.threshold||state.request||state.pending||state.work||state.go||state.run||
       state.index!==L.index||a.dodge||f.air||f.swim||f.auto||abs(a.z-q.z)>6.1)return null;
    const d=distance(q,a);
    if(!(d>=a.r+1.216&&d<=6.91))return null;
    const eye=f._hero?.eyeWorld||[q.u,q.v,q.z+(f.eyeH||5.836)];
    const z=a.z+a.height*.541;
    const yaw=atan2(a.v-eye[1],a.u-eye[0]),pitch=atan2(z-eye[2],Z*hypot(a.u-eye[0],a.v-eye[1]));
    if(!(abs(arc(yaw,f.yaw))<.109&&abs(pitch-f.pitch)<.147)||blocked(L,a,eye,z))return null;
    const name=P.SPECIES?.[a.species]?.name||'小动物';
    return {type:'glimpse',id:a.id,pk:a.pk,species:a.species,label:'观察'+name};
  }
  let viewing=null;
  function witness(packet,p){
    return !!viewing&&packet===viewing&&packet.pet===p&&P.isle?.fpState?.()?.p===p;
  }
  function observe(L,f,pick,note){
    const a=current(L),now=nearby(L,f);
    if(!a||!now||P.isle?.fpState?.()!==f||!f.p||now.id!==pick?.id||now.species!==pick.species||now.pk!==pick.pk)return false;
    const packet={place:a.id,id:a.species,pk:a.pk,pet:f.p};
    a.watch=herd.get(L).t+3.312;
    const journal=P.journal,first=!journal?.memories?.(f.p)?.some(e=>e.kind==='observe'&&e.place===a.id&&e.pk===a.pk);
    let saved=false;
    try{viewing=packet;saved=journal?.note?.('observe',packet);}finally{viewing=null;}
    note?.(lines[a.species]+(first&&saved?' 已记在足迹里。':''),first&&saved?3160:2470);
    return !!saved;
  }
  function spoor(m,L,a,o){
    const M=P.g3.MAT,trail=a.path,cold=a.id==='cave',moss=a.id==='undergrove';
    const low=cold?'#4c5a62':moss?'#594f36':'#896641',top=cold?'#869084':moss?'#887250':'#b98657';
    // 同一条兽径留几枚软土印。脚尖沿真实步长交替偏移，深处只露湿边。
    for(let i=0;i<5;i++){
      const left=i%2?1:-1,p=trail[0],q=trail[1],d=.26+.132*i;
      const angle=atan2(q.v-p.v,q.u-p.u),c=cos(angle),s=sin(angle);
      const h=clamp(a.width*.448,.115,.241);
      const at=(x,y,k=.024)=>{
        const u=lerp(p.u,q.u,d)+(x*c-(y+.77*left)*s)*h,v=lerp(p.v,q.v,d)+(x*s+(y+.77*left)*c)*h;
        return [u,v,L.ground(u,v)+k];
      };
      if(a.species==='deer'){
        for(const side of [-1,1]){
          const A=at(-.464,side*.286),B=at(.217,side*.479),C=at(.641,side*.122),D=at(-.353,side*.079);
          m.quad(A,B,C,D,low,M.soil).tri(B,C,at(.343,side*.527),top,M.soil);
        }
      }else{
        const A=at(-.498,-.16),B=at(-.47,.32),C=at(.18,.394),D=at(.137,-.361);
        m.quad(A,B,C,D,low,M.soil);
        for(const l of [-1,0,1])m.tri(at(.241,.364*l),at(l?.463:.54,.441*l),at(.346,.366*l+.163),low,M.soil);
      }
    }
    // 落在边上的半片果皮、啃断的草梗和水磨过的断木从地上长起，避免正好顶住动物脚底。
    const n=trail[1],mid=trail[3],r=atan2(n.v-mid.v,n.u-mid.u),dx=cos(r),dy=sin(r);
    const root=(u,v,h=0)=>{
      const x=n.u+dx*u-dy*v,y=n.v+dy*u+dx*v;
      return [x,y,L.ground(x,y)+h];
    };
    const g=a.width+.207;
    if(cold){
      const from=root(g,-.347,.122),toward=root(g+.118,.37,.218),tip=root(g+.167,.511,.107);
      m.stem(from,toward,.079,.063,'#675753',M.bark,7);
      m.stem(toward,tip,.063,.034,'#ab9577',M.flat,7);
      m.stem(from,root(g-.039,-.215,.491),.038,.024,'#82766a',M.bark,6);
    }
    for(let i=0;i<6;i++){
      const x=g+.11*sin(i*3.61),y=(i-2.5)*.147;
      const A=root(x,y,-.049),B=root(x+.037,y+.073,.211),C=root(x-.164,y-.136,.319+.107*sin(i));
      m.tri(A,B,C,cold?'#49716b':moss?'#75834d':'#96a257',M.leaf);
      m.tri(A,C,root(x-.087,y-.093,.242),cold?'#425557':moss?'#566441':'#747a42',M.leaf);
      if(i%2){
        const J=root(x+.194,y,.072);
        m.ball(...J,.059,.124,cold?'#948b74':moss?'#a06643':'#bca85b',M.flat,3,5);
      }
    }
  }
  function dyn(m,L,o){
    if(!o?.eco||o.primary===false||!P.PET3DM?.put)return;
    const a=animate(L,o);
    if(!a)return;
    const t=o.t||0,s=herd.get(L),old=m.pick,oldSway=m.sway;
    m.pk(0);m.sway=0;
    try{
      if(distance(o.player,a)<18.683)spoor(m,L,a,o);
      if(!m.capturePet&&P.g3.actorBatch){
        s.stage||=P.g3.actorBatch();
        m.capturePet=s.stage.begin();
      }
      const pal=P.SPR?.PAL?.[a.species],move=a.vel>.037;
      const look=a.watch>t||distance(a,o.player)<a.r+3.461;
      const pet={d:{species:a.species,coat:a.coat},pal:pal?.[a.coat]||(pal&&Object.values(pal)[0]),
        iw:{d:a.walk},groundAt:a.floor,wild:true,strideActor:a,strideTime:t,watch:look,
        t:move?a.walk/(max(.49,a.height*.18)*(a.dodge?1.125:.75)):t*.787+a.seed,
        anim:move?a.dodge?'run':'walk':'idle',blinking:!move&&(t+.37*a.seed)%4.619<.137};
      m.pk(a.pk);P.PET3DM.put(m,pet,a.u,a.v,a.z,a.yaw,a.height);
    }finally{m.pk(old);m.sway=oldSway;}
  }
  // 用眼睛和手动视线判定观察，不改人物朝向、光标或按键。视野边缘缓慢回到正后方。
  function sight(L,f,yaw,look){
    const d=f?.depth,a=current(L),q=f?.q;
    if(!a||a.dodge||!q||!d||d.index!==L.index||d.pending||d.arrival||d.threshold||d.request||d.go||d.run||d.work||
       f.swim||f.air||f.auto||d.near&&d.near.type!=='glimpse')return;
    const gap=distance(q,a);
    if(gap>7.535||gap<a.r+.782)return;
    const eye=f._hero?.eyeWorld||[q.u,q.v,q.z+(f.eyeH||5.836)];
    const dz=a.z+.541*a.height-eye[2],dx=a.u-eye[0],dy=a.v-eye[1];
    const angle=abs(arc(yaw,atan2(dy,dx))),pitch=abs(look-atan2(dz,Z*hypot(dx,dy)));
    if(angle>=.411||pitch>=.391)return;
    const smooth=(x,a,b)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
    const weight=smooth(gap,a.r+.782,a.r+1.179)*smooth(gap,7.535,6.668)*
      smooth(angle,.411,.098)*smooth(pitch,.391,.133);
    return weight>0&&!blocked(L,a,eye,dz+eye[2])?{weight,gap}:null;
  }
  function snapshot(L){
    const a=current(L);
    if(!a)return null;
    const {id,species,pk,height,u,v,z,yaw,watch,at,r,width,pace,burst,vel,dodge,walk}=a;
    return {id,species,pk,height,u,v,z,yaw,watch,at,r,width,pace,burst,vel,dodge,walk};
  }
  P.DEPTH_WILDLIFE={species,current:snapshot,nearby,observe,witness,sight,dyn,release:L=>herd.delete(L)};
})();
