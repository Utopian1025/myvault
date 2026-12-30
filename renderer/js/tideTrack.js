// 潮汐线的绘制层，航行、步行和车窗共用。平移和转动留在显卡上，车轮、吊索和角色单独更新。
// 缓存只保留周围的精细站房和轨道。离开 3D、换季或上下文失效时释放。
(function(){
  'use strict';
  const P=window.PP,A=P.AIRWAYS,T=P.TIDEWAY,G=P.g3,R=P.TIDE_RAILS;
  const {hypot,cos,sin,abs,min,max,PI}=Math;
  const models=P.TIDE_MODELS?.make();
  const fixed=new Map(),streams=new Map(),pending=new Set();
  const stats={hits:0,miss:0,faces:0,live:0,slow:0,closeBridges:0,nearCost:0};
  let gen=-1,tick=0,queue=0,reservation=null;
  function reset(){
    reservation=null;
    for(const {gpu} of fixed.values())G.release(gpu);
    for(const mesh of streams.values())G.release(mesh);
    models?.reset();fixed.clear();streams.clear();pending.clear();gen=G.generation();queue++;
    stats.live=stats.faces=0;
  }
  function live(){
    if(gen!==G.generation())reset();
    return !G.lost();
  }
  function obtain(key,fn){
    let item=fixed.get(key);
    if(item){
      stats.hits++;item.tick=tick;
      return item.gpu;
    }
    const start=performance.now(),m=fn();
    if(!m?.p.length)return null;
    m.rigid=true;
    const gpu=G.upload(m);
    if(!gpu)return null;
    fixed.set(key,{gpu,tick});
    stats.miss++;stats.live=fixed.size;stats.faces+=gpu.count/3;
    stats.slow=max(stats.slow,performance.now()-start);
    return gpu;
  }
  function change(key,mark,fn){
    if(mark!==null)return obtain(key+'/'+mark,fn);
    const mesh=fn();if(!mesh?.p.length&&!mesh?.actorBatch)return null;
    const gpu=G.upload(mesh,streams.get(key),true);
    if(gpu)streams.set(key,gpu);
    return gpu;
  }
  function expire(){
    for(const [key,o] of fixed){
      if(o.tick>=tick-88)continue;
      fixed.delete(key);stats.faces-=o.gpu.count/3;G.release(o.gpu);
    }
    stats.live=fixed.size;
  }
  function buildings(st,season,snow,lod){
    const key=st.key+'/'+(lod?'far/':'')+season+(snow?'/frost':'');
    const o={height:st.height,side:st.side,season,snow,lod};
    const stop=()=>obtain(key+'/station',()=>P.TIDESTOP.mesh(st.key,o));
    const bridge=()=>obtain(key+'/bridge',()=>P.TIDE_BRIDGE.make(st,o));
    const cage=()=>obtain(key+'/summit',()=>P.TIDESTOP.cage(st.key,{...o,z:st.height,topOpen:1,bottomOpen:0}));
    return {key,o,stop,bridge,cage};
  }
  // 每站的积雪听当地气候。车上相机还在上一岛时即可准备下一站的正确季相。
  function frost(st,season,hint){
    if(!st||!P.HORIZON?.surfaceSeason)return !!hint;
    const fx=P.env?.get?.()?.fx;
    const local=fx&&P.env?.effectsAt?.(st.id,fx)||fx;
    return P.HORIZON.surfaceSeason(st.id,season,local?.snow??(hint?1:0))==='winter';
  }
  function offer(job){
    const {key}=job,tag=queue,cached=fixed.get(key);
    if(cached){cached.tick=tick;return;}
    if(pending.has(key))return;
    pending.add(key);
    const done=gpu=>{
      if(queue===tag)pending.delete(key);
      if(!gpu)return;
      if(queue!==tag||fixed.has(key)||gpu.generation!==G.generation()){G.release(gpu);return;}
      fixed.set(key,{gpu,tick});
      stats.live=fixed.size;stats.faces+=gpu.count/3;
    };
    if(!models?.send(job,done))pending.delete(key);
  }
  function prepare(st,season=P.season(),snow=frost(st,season),train=true){
    if(!st||!live())return;
    reservation=null;
    const q=buildings(st,season,snow,0);
    const jobs=[[q.key+'/bridge','bridge'],[q.key+'/station','station']];
    if(!st.flat)jobs.push([q.key+'/summit','summit']);
    if(train&&P.TIDE_CAR)jobs.push(['car0','body'],['truck0','truck']);
    for(const [key,part] of jobs)offer({key,part,id:st.key,season,snow});
  }
  // 按玩家即将落脚的视点准备另一岸。只预取会实际出现在近景内的实物，
  // 不改变车厢调度或驻岛状态。玩家转身离开后仍由同一套帧龄回收。
  const prefetched=new WeakMap();
  function approach(base,q){
    if(!base||!q||!models||!window.Worker||!live())return;
    reservation=null;
    const seen=prefetched.get(base),season=P.season();
    if(seen?.queue===queue&&seen.season===season&&tick-seen.tick<27&&hypot(seen.u-q.u,seen.v-q.v)<6)return;
    prefetched.set(base,{queue,season,tick,u:q.u,v:q.v});
    const [x,y,z]=A.toWorld(base,q.u,q.v,(q.z||0)+5.2);
    const distance=(p,h=p.z)=>hypot(x-p.x,y-p.y,(z-h)/T.K);
    for(const st of T.stops){
      const d=distance(st,min(T.TOP+st.height,max(z,T.TOP+5)));
      if(d>193)continue;
      const near=d<52||distance(st.path[0])<18,snow=frost(st,season);
      const lod=near?0:1,kit=buildings(st,season,snow,lod);
      const parts=near&&!st.flat?['station','bridge','summit']:['station','bridge'];
      for(const part of parts)offer({key:kit.key+'/'+part,part,id:st.key,season,snow,lod});
      const v=distance(st);
      if(v>=164||!P.TIDE_CAR)continue;
      const car=v<48?0:1;
      offer({key:'car'+car,part:'body',lod:car});
      offer({key:'truck'+car,part:'truck',lod:car});
    }
    if(abs(z-T.TOP)>=338)return;
    for(const r of R.sections){
      const d=distance(r.mid),lod=d<49?0:1;
      if(d<=166)offer({key:'rail/'+r.id+'/'+lod,part:'rail',index:r.id,lod});
    }
    for(const {frame,side,kind} of R.marks){
      const d=distance(frame),lod=d<37?0:1;
      if(d<=150)offer({key:kind+side+'/'+lod,part:'mark',kind,side,lod});
    }
  }
  // 还在启程签上时，只借用空闲且原本空白的站线。已有别的场景在用就不干预。
  // 开启正式行走、飞行、传送或乘车会接管这些构件，迟到的取消不能释放下一批。
  function reserve(base,q){
    if(reservation||fixed.size||streams.size||pending.size)return;
    approach(base,q);
    if(!pending.size&&!fixed.size)return;
    const claim=reservation={};
    return keep=>{
      if(reservation!==claim)return;
      reservation=null;
      if(!keep)reset();
    };
  }
  function ready(st,season=P.season(),snow=frost(st,season)){
    if(!st)return false;
    const {key}=buildings(st,season,snow,0);
    return (st.flat?['bridge','station']:['bridge','station','summit']).every(part=>fixed.has(key+'/'+part))&&
      (!P.TIDE_CAR||fixed.has('car0')&&fixed.has('truck0'));
  }
  const coachLight=[-3.432,0,11.91,2.19,3.432,0,11.91,2.19];
  const shell=lod=>obtain('car'+lod,()=>P.TIDE_CAR.body({lod}));
  const truck=lod=>obtain('truck'+lod,()=>P.TIDE_CAR.trucks({lod}));
  // 相机和场景的局部原点可以是任一座岛，岛间换原点不改变被观察物体的世界位置。
  function collect(scenes,base,o){
    if(!live()||!base)return;
    reservation=null;tick++;
    const {eye,season=P.season(),snow=false,host,actor,time=0,night=0}=o;
    const [x,y,z]=eye,distance=(p,h=p.z)=>hypot(x-p.x,y-p.y,(z-h)/T.K);
    // 站间空中改看相邻岛时，不会因为「最近一站」的变化让半屏里的列车凭空消失。
    // 当玩家上桥，单线按本次调度；在线路外，各站展示可以搭乘的候车车厢。
    const trains=o.layover?T.stops.map(layover).filter(v=>distance(v)<162).sort((a,b)=>distance(a)-distance(b)):
      o.train?[o.train]:[];
    const train=trains[0]||null;
    const place=(gpu,frame,shadow=true,roof=false,bulbs=null)=>{
      if(!gpu)return;
      const m=G.rigid(gpu,frame.x-base.x+24,frame.y-base.y+24,frame.z-base.h,frame.yaw,shadow);
      if(roof){m.roof=true;m.serial=[gpu.serial,frame.x,frame.y,frame.z,frame.yaw].join('|');}
      m.site.bulbs=bulbs;
      if(actor?.fade&&actor.frame===frame&&gpu===streams.get('hero'))m.site.fade=actor.fade;
      // 脚下接触影直接和岛屿局部世界坐标比较，不经过顶点着色器。
      // 坐车、走站台与乘升降笼的基底不同，随当前乘客的基底逐点变换，不回写复用的显存对象。
      if(gpu.feet?.length&&frame===actor?.frame){
        const {x,y,z,c,s}=m.site;
        const foot=([u,v,h,r,w])=>[x+u*c-v*s,y+u*s+v*c,z+h,r,w];
        m.feet=gpu.feet.map(([u,v,h,size,yaw,quad,pads])=>
          [x+u*c-v*s,y+u*s+v*c,z+h,size,yaw+frame.yaw,quad,pads?.map(foot)]);
      }
      scenes.push(m);
    };
    for(const st of T.stops){
      const d=distance(st,Math.min(T.TOP+st.height,Math.max(z,T.TOP+5)));
      if(d>191)continue;
      const here=host?.st===st||host?.next===st&&d<64;
      const approach=distance(st.path[0]);
      const watch=here||d<51||approach<17;
      const frozen=frost(st,season,snow);
      if(watch||host?.next===st||o.flight&&d<92)prepare(st,season,frozen,!!train);
      const detail=buildings(st,season,frozen,0);
      // 岸上的木桥可独立显示。先做好的站口不会为了后到的机房和升降笼退回远景。
      // 从岛上走过来时桥面已在后台准备。若存档本来就在桥头或从艇上直接着陆，
      // 脚下十步内不能用一整块远板顶替。只补当前的一座桥，其他站房继续分帧。
      const waiting=pending.has(detail.key+'/bridge');
      const stepIn=waiting&&approach<9.24;
      const foot=watch&&(!waiting||stepIn);
      const near=watch&&!pending.has(detail.key+'/station')&&!pending.has(detail.key+'/summit');
      const distant=(!foot||!near)&&buildings(st,season,frozen,1),kit=near?detail:distant;
      const stamp=stepIn?performance.now():0;
      place((foot?detail:distant).bridge(),st,foot,false,P.TIDE_BRIDGE.lamps(st));
      if(stepIn){
        stats.closeBridges++;stats.nearCost=max(stats.nearCost,performance.now()-stamp);
      }
      place(kit.stop(),st,near,false,P.TIDESTOP.lights(st.key,st.side));
      if(st.key==='metro'&&near){
        const now=new Date(),hour=P.env?.get?.()?.time?.hour??(now.getHours()+now.getMinutes()/60);
        const minute=Math.floor(hour*60+1e-5)%720;
        place(change('clock',minute,()=>P.TIDESTOP.hands(st.side,minute)),st,false);
      }
      if(st.flat||!near&&host?.st!==st)continue;
      const hoist=host?.st===st?host.hoist:null,bulb=(hoist?.z??st.height)+8.738;
      const cageLight=[-1.738,T.LIFT,bulb,.83,1.738,T.LIFT,bulb,.83];
      if(hoist&&(hoist.z!==st.height||hoist.topOpen<1)){
        const rest=hoist.bottomOpen===1&&hoist.z===T.FLOOR;
        const cage=change('cage',rest?kit.key:null,()=>P.TIDESTOP.cage(st.key,{...kit.o,...hoist}));
        place(cage,st,false,true,cageLight);
      }else place(kit.cage(),st,true,false,cageLight);
    }
    if(abs(z-T.TOP)<338){
      for(const part of R.sections){
        const p=part.mid,d=distance(p);
        if(d>164)continue;
        const lod=d<49?0:1;
        place(obtain('rail/'+part.id+'/'+lod,()=>R.mesh(part,lod)),{x:p.x,y:p.y,z:p.z,yaw:0},false);
      }
      if(P.TIDEMARKS)for(const {kind,side,frame} of R.marks){
        const d=distance(frame);
        if(d>148)continue;
        const lod=d<37?0:1;
        place(obtain(kind+side+'/'+lod,()=>P.TIDEMARKS.mesh(kind,side,lod)),frame,false);
      }
    }
    const doorSide=host?.st?.side||1,open=host?.door??1;
    if(P.TIDE_CAR)for(const train of trains){
      const d=distance(train);
      if(d>=162)continue;
      const lod=d<47&&!pending.has('car0')&&!pending.has('truck0')?0:1;
      const still=!host||!host.moving;
      place(shell(lod),train,still,true,coachLight);
      const wheels=truck(lod);
      for(const axle of train.trucks){
        const f=T.point(train,axle.x,axle.y);
        f.yaw+=axle.yaw;place(wheels,f,still);
      }
      const opts={t:time,doorSide,open,distance:train.s,speed:train.speed||0,dir:train.direction,night,lod,trucks:train.trucks};
      const tag=host?null:[lod,doorSide,open,train.s,train.direction,Math.round(night*8)].join('/');
      place(change('lamps',tag,()=>P.TIDE_CAR.motion(opts)),train,false);
    }
    if(actor?.mesh)place(change('hero',null,()=>actor.mesh),actor.frame,false,false,actor.frame===train?coachLight:null);
    const gulls=P.TIDE_GULLS?.around(eye,time,night,!!o.storm);
    if(gulls?.length){
      // 远海、飞行和站台共用一批小三角面。局部原点保持在最近岛旁，避免大坐标量化抖动。
      const horizon={x:base.x,y:base.y,z:T.WATER,yaw:0};
      place(change('gulls',null,()=>P.TIDE_GULLS.mesh(gulls,horizon)),horizon,false);
    }
    if((tick&15)===0)expire();
    return {time,train,trains,gulls,line:T.line,doorSide,open,fade:actor?.fade||0};
  }
  const parked=new Map();
  function layover(st){
    if(!parked.has(st))parked.set(st,T.car(st.s,0,st.index===T.stops.length-1?-1:1));
    return parked.get(st);
  }
  function flight(scenes,base,camera,lo){
    // 玩家在空中时沿线车辆停在站内。按视线所在的实际海区选择可见车辆，
    // 不依附飞行起止岛，也不把摆渡艇的局部坐标当成铁路里程。
    const eye=A.toWorld(base,...camera.eye);
    return collect(scenes,base,{eye,layover:true,flight:true,season:P.season(),
      time:lo.time,night:lo.lit,snow:!!lo.snow,storm:lo.rain>.75});
  }
  function shore(scenes,base,fp,lo={}){
    if(!fp?.q||fp.rail||fp.voyage)return;
    const q=fp.q,eye=A.toWorld(base,q.u,q.v,q.z+5.2);
    return collect(scenes,base,{eye,layover:true,season:P.season(),snow:!!lo.snow,time:lo.time,night:lo.lit||0,storm:lo.rain>.75});
  }
  function bridgeReady(st,season=P.season(),snow=frost(st,season)){
    return !!st&&fixed.has(buildings(st,season,snow,0).key+'/bridge');
  }
  P.TIDE_TRACK={collect,shore,flight,prepare,approach,reserve,reset,stats,ready,bridgeReady,worker:models?.stats};
})();
