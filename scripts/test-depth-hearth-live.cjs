// node scripts/test-depth-hearth-live.cjs 输出目录 [cat] [1000x620] [day] [--all] [--return] [--meadow]
// 只在入层口用隔离档恢复一次，之后走双脚。低层地图的同一短程寻路给出路标，逐帧按 W 行走。
'use strict';
const {runPlaytest}=require('./playtest-browser.cjs'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const [out,who='cat',size='1000x620',phase='day']=process.argv.slice(2),dir=path.resolve(out);
const all=process.argv.includes('--all'),back=process.argv.includes('--return'),[width,height]=size.split('x').map(Number);
const meadow=process.argv.includes('--meadow');
const report={who,size,phase,all,back,meadow,shots:[]};
fs.mkdirSync(dir,{recursive:true});
const write=()=>fs.writeFileSync(path.join(dir,'report.json'),JSON.stringify(report,null,2));
async function play({who,phase,all,back,meadow}){
  const P=window.PP,I=P.isle,D=I.fpDebug,V=D.vale,G=P.g3,Y=P.DEPTH_LAND,W=P.DEPTH_WALK,S=P.G.save.settings;
  const {hypot,atan2,max,min,abs}=Math,real=performance.now.bind(performance);
  Object.assign(S,{fpKeysHide:true,fpMap:false,fpMouse:false,fpHands:true,fpFull:true,fpAutoJump:false,
    fpQ:'fine',fpAdaptive:false,islePix:false,fpDist:0,fpFov:76,fpSpeed:1,weather:'clear',
    seasonFix:'spring',worldHigh:false,sound:false,reduceMotion:false,quiet:true});
  const env=P.env.get(),hour=phase==='night'?21:phase==='dusk'?17.7:10.3;
  P.env.get=()=>({...env,season:'spring',holiday:null,time:{...env.time,hour,phase,
    light:hour>19?.04:hour>17?.55:1,minutes:hour*60,rise:6,set:18.15},fx:{}});
  P.season=()=>'spring';P.G.save.flags.journalWelcome=1;
  if(!G.init()||!await G.fullWorld()||!P.JOURNEY.enter(true))throw Error('正式渲染或行走初始化失败');
  G.warmDepth();await P.HORIZON.prepare(null).ready;
  const f=I.fpState(),q=f.q,dt=1/30;
  const level=Y.level(meadow?'meadow':'hearth'),index=level.index;
  f.keys.clear();f.mx=f.my=null;
  f.p.d.species=who;f.p.d.coat=P.SPECIES[who].coats[0];f.p.pal=P.SPR.PAL[who][f.p.d.coat];f.p.d.seed=91;
  D.rebuild();D.nav();
  const cv=document.createElement('canvas');cv.width=P.G.W;cv.height=P.G.H;
  const ctx=cv.getContext('2d'),gl=G.canvas().getContext('webgl2');
  const result={poses:0,ticks:0,steps:0,routes:0,reroutes:0,maxStride:0,drift:0,wet:0,returns:0,
    failures:[],cancelled:0,distance:0,houses:0,yards:0,near:0,work:[],rays:0,lightClearance:1e5};
  const now=()=>({u:q.u,v:q.v,z:q.z}),dist=(x,y)=>hypot(q.u-x,q.v-y),face=(x,y)=>atan2(y-q.v,x-q.u);
  const key=(code,down)=>window.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code,key:code==='Escape'?code:code.at(-1).toLowerCase(),cancelable:true}));
  const tap=(code='KeyE')=>{key(code,true);key(code,false);};
  let stamp=95000,section='入层';
  function check(a,note){
    if(!a)throw Error(section+' '+note+' '+JSON.stringify({at:now(),near:V.nearby()?.label,work:f.depth?.work?.t,
      message:f.depth?.message,layer:f.depth?.index,actor:f._herr,issues:V.cache.debug.issues}));
  }
  function step(n=1){
    for(let i=0;i<n;i++){
      const p=now(),ready=f.depth&&!f.depth.pending;
      f.last=stamp+=1000*dt;D.tick(dt);result.ticks++;
      if(!ready)continue;
      const l=V.land(),z=W.base(l,q.u,q.v);
      const d=hypot((p.u-q.u)*Y.scale,(p.v-q.v)*Y.scale,(p.z-q.z)*Y.drop);
      result.maxStride=max(result.maxStride,d);result.distance+=d;
      check(f.depth?.index===index&&!f._herr&&I.fpState()===f&&!f.under&&Number.isFinite(q.u+q.v+q.z),'偏离本层');
      check(d<.582,'瞬移 '+d);if(d>.001)result.steps++;
      check(f.air||(z!=null&&abs(q.z-z)<.009),'脚底脱离地面');
      if(l.water(q.u,q.v)!=null)result.wet++;
    }
  }
  const [u,v]=level.main[0],yaw=meadow?atan2(level.main[1][1]-v,level.main[1][0]-u):.623;
  S.worldPoint={rev:1,dest:null,actor:f.p.d.id,depth:{rev:2,id:level.id,u,v,z:level.ground(u,v),yaw,pitch:-.144}};
  f.depth=null;V.restore();check(f.depth,'不能恢复隔离档');
  const start=real();
  while(!V.cache.ready(index)||f.depth.pending){
    step();await new Promise(fn=>setTimeout(fn,8));check(real()-start<80000,'层载入超时');
  }
  const L=V.land(),data=meadow?L.meadowData:L.hearthData;
  check(meadow?data?.mill?.foot&&data?.trees.length:data?.homes.length===3&&data.yards.length===7,'工作场所数据未交付');
  if(meadow){
    result.foliage=[];result.branches=0;result.wheelClearance=1e5;result.groundClearance=1e5;
    delete result.lightClearance;
  }
  step(15);
  async function pair(id){
    const clock=performance.now;let first;
    try{
      performance.now=()=>stamp;
      for(const [name,d] of [['eye',0],['follow',7.4]]){
        f._camT=f._cam=null;f.camD=S.fpDist=d;
        ctx.clearRect(0,0,cv.width,cv.height);I.renderBack(ctx);I.renderFront(ctx);
        const a=f._hero,c=D.cam(),e=gl.getError();
        check(a?.frame&&!e&&!gl.isContextLost()&&c.eye.every(Number.isFinite),'绘制错误 '+id+' '+e);
        const point=p=>P.EQUIPMENT.world(a.frame,p),hands=a.frame.wrists.map(point),feet=a.frame.hind.map(point);
        const pose=[...hands,...feet,a.eyeWorld,nowValues(),f.depth.work?.t||0].flat();
        if(!first)first=pose;
        const drift=max(...pose.map((x,i)=>abs(x-first[i])));
        check(drift<1e-5,'切镜改变身体 '+drift);result.drift=max(result.drift,drift);
        if(d&&c.third<.33)result.near++;
        if(d&&meadow){
          const s=data.mill;
          for(let k=-18;k<18;k++)for(const pitch of [-.573,f.pitch,.297]){
            const cam=V.camera(a.eyeWorld,f.yaw+k*Math.PI/18,pitch,d,0,c.fov);
            const [u,v,z]=cam.eye,dx=u-s.x,dy=v-s.y,x=dx*s.dx+dy*s.dy,y=dy*s.dx-dx*s.dy;
            const gap=hypot(max(0,1.02-x,x-2.85),max(0,hypot(y,(z-s.z)/Y.K-s.top)-5.5));
            result.wheelClearance=min(result.wheelClearance,gap);
            check(cam.eye.every(Number.isFinite)&&gap>.092,'镜头进入风帆 '+[id,k,pitch]);
            const h=L.ground(u,v);
            if(h!=null){
              result.groundClearance=min(result.groundClearance,z-h);
              check(z-h>.31,'镜头穿地 '+[id,k,pitch,z-h]);
            }
            check(!P.DEPTH_BOUGHS.inCrown(L,u,v,z),'贴进树枝 '+[id,k,pitch,...cam.eye]);
            result.rays++;
          }
        }
        if(d&&!f.depth.work&&!meadow){
          // 从室内抬低头、贴墙回身。守灯铺原机位离灯罩只有 .13 格，转到正面不复现。
          const lights=L.solids.filter(s=>s.hearth&&s.z>L.ground(s.u,s.v)+8&&s.h<2.112);
          check(lights.length>20,'没有收到吊灯限界');
          for(let k=-18;k<18;k++)for(const look of [-.539,f.pitch,.183]){
            const cam=!k&&look===f.pitch?c:V.camera(a.eyeWorld,f.yaw+k*Math.PI/18,look,d,0,c.fov);
            const [u,v,z]=cam.eye;
            for(const s of lights){
              const height=max(0,s.z-z,z-s.z-s.h),radius=max(0,hypot(u-s.u,v-s.v)-s.r);
              result.lightClearance=min(result.lightClearance,hypot(radius,height/Y.K));
            }
            check(cam.eye.every(Number.isFinite)&&result.lightClearance>.121,'镜头压入灯罩 '+[id,k,look]);
            result.rays++;
          }
        }
        const shot={id:id+'-'+name,at:now(),stamp,hands,feet,cam:c.eye,eye:a.eyeWorld,
          third:c.third,near:V.nearby()?.label,motion:f.p.anim,yaw:c.yaw,pitch:c.pitch,work:f.depth.work?.t,
          tip:f.depth.work?.tip,grip:a.depthGrip};
        await capture(shot,cv.toDataURL('image/jpeg',.955).split(',')[1]);
      }
      result.poses++;
    }finally{performance.now=clock;}
  }
  function nowValues(){return [q.u,q.v,q.z,f.stride.vx,f.stride.vy];}
  function reach(x,y,depth=0){
    if(dist(x,y)<.141)return;
    check(depth<4,'过长或不可达 '+[x,y]);
    if(dist(x,y)>23.42)reach((q.u+x)/2,(q.v+y)/2,depth+1);
    const path=P.DEPTH_MAP.hop(L,q,{u:x,v:y},W.canStep);
    check(path?.length,'没有可行路径 '+[x,y]);
    result.routes++;if(path.length>1)result.reroutes++;
    for(const p of path){
      let idle=0;key('KeyW',true);
      try{
        for(let i=0;dist(p.u,p.v)>.141&&i<1250;i++){
          const old=dist(p.u,p.v);f.yaw=face(p.u,p.v);step();
          idle=old-dist(p.u,p.v)<.0001?idle+1:0;check(idle<17,'撞在 '+[p.u,p.v]);
        }
      }finally{key('KeyW',false);}
      check(dist(p.u,p.v)<=.141,'步行超时 '+[p.u,p.v]);
    }
  }
  function chemistry(){
    const {bar,leaf,sticks,stone,mud,soil,ash,rim,flower,fruit,sprout}=P.BIOME.world().sites.home.depths.layers[index];
    return meadow?{bar,rim,flower,fruit,sprout,leaf,soil}:{bar,leaf,sticks,stone,mud,soil,ash};
  }
  async function work(p){
    section='工位'+p.at;
    reach(p.u-2.13,p.v);step(8);f.yaw=0;f.pitch=-.361;
    const a=V.nearby(),name='work'+p.at;
    check(a?.pin?.id===p.id&&a.action.can,'实位选取失败 '+a?.action?.why);
    const before=chemistry();await pair(name+'-before');
    const begin=()=>{tap();for(let i=0;i<74&&!f.depth.work;i++)step();check(f.depth.work,'不能开始');};
    begin();step(11);tap('Escape');step(11);
    check(!f.depth.work&&!S.depthRecord.work?.[p.id]&&JSON.stringify(chemistry())===JSON.stringify(before),'退出已结算');
    result.cancelled++;
    begin();const w=f.depth.work;
    for(const t of all?[.083,.281,.51,.721,.867]:[.51]){
      while(f.depth.work&&w.t<t)step();
      check(f.depth.work,'动作提前中断');await pair(name+'-t'+Math.round(t*100));
    }
    for(let i=0;i<86&&f.depth.work;i++)step();
    check(!f.depth.work&&S.depthRecord.work?.[p.id]===1,'没有结算或结算次数错误');
    const after=chemistry();
    const shift=meadow?[before.bar>after.bar&&after.rim>before.rim,
      before.flower>after.flower&&after.fruit>before.fruit&&after.sprout>before.sprout,
      before.leaf>after.leaf&&after.soil>before.soil]:[before.bar>after.bar&&after.mud>before.mud,
      before.leaf>after.leaf&&after.sticks>before.sticks,before.ash>after.ash&&after.soil>before.soil];
    check(shift[p.at],'没有发生对应的物质转移');
    result.work.push({id:p.id,note:f.depth.message,before,after,at:now()});
    step(7);await pair(name+'-after');f.pitch=-.156;
  }
  async function enter(r,kind,i){
    section=kind+i;
    const building=kind==='house',outer=building?r.porch:r.front;
    reach(...outer.slice(0,2));f.yaw=face(...r.inside);f.pitch=building?-.092:-.151;
    if(building||all||[0,3,5].includes(i))await pair(section+'-porch');
    if(building)reach(...r.gate.slice(0,2));
    reach(...r.inside.slice(0,2));step(5);
    f.yaw=building?r.a-.537:face(...r.edge);f.pitch=-.117;
    if(building||all||[1,2,6].includes(i))await pair(section+'-room');
    if(building){
      f.yaw=face(...r.gate);reach(...r.gate.slice(0,2));
      if(all)await pair(section+'-exit');result.houses++;
    }else{
      reach(...r.edge.slice(0,2));reach(...r.inside.slice(0,2));result.yards++;
    }
    reach(...outer.slice(0,2));
  }
  async function street(i){
    const p=data.yards[i],b=now();
    await enter(p,'rack',i);
    reach(b.u,b.v);
  }
  async function branch(n,i){
    const road=L.paths[n],b=now();
    section='支路'+n;
    reach(...road[1].slice(0,2));reach(...road[2].slice(0,2));
    await enter(data.homes[i],'house',i);
    reach(...road[2].slice(0,2));reach(...road[1].slice(0,2));reach(b.u,b.v);
  }
  // 只读正式生成器选出路边真植株。取景点从本次步行位置向植株靠近，
  // 切到相同姿态的跟随视角后按原足迹退回，不能直接改投影或角色坐标。
  const flora=[[],[],[],[],[]],names=['bell','clover','reed','fern','oat'];
  if(meadow)P.DEPTH_MEADOW.verge(new G.Mesh(),L,(id,p)=>flora[id].push(p));
  async function look(id,x,y,z){
    f.yaw=face(x,y);f.pitch=atan2(z-q.z-5.232,Y.K*dist(x,y));
    await pair(id);
  }
  async function flowers(){
    for(const [id,choices] of flora.entries()){
      if(result.foliage.includes(names[id]))continue;
      const b=now();
      const cand=choices.filter(p=>dist(...p)>1.29&&dist(...p)<6.15).sort((a,b)=>dist(...a)-dist(...b));
      for(const p of cand){
        const t=1.281/dist(...p),x=p[0]+(q.u-p[0])*t,y=p[1]+(q.v-p[1])*t;
        if(!P.DEPTH_MAP.hop(L,q,{u:x,v:y},W.canStep)?.length)continue;
        reach(x,y);step(6);
        await look(names[id],p[0],p[1],p[2]+[1.617,.51,1.342,1.057,1.531][id]);
        result.foliage.push(names[id]);reach(b.u,b.v);
        break;
      }
    }
  }
  async function spur(n){
    const road=L.paths[n],anchor=now();
    const go=(k,back)=>{
      const [x,y]=road[k],a=L.pins.find(p=>p.kind==='work'&&hypot(p.u-x,p.v-y)<.109);
      section='支路'+n+'-'+k;reach(x-(a?2.13:0),y);
      f.pitch=-.169;f.yaw=face(...road[k+(back?-1:1)]);
      return a;
    };
    for(let i=1;i<road.length-1;i++){
      const a=go(i,false);
      if(all||i===2)await pair('branch'+n+'-'+i);
      if(i===2&&n===1){
        const s=L.solids.filter(s=>s.bank)[5];check(s,'石堤没有落地');
        await look('bank',s.u,s.v,s.z+s.h*.697);
      }
      if(i===2&&n===4){
        const s=L.solids.find(s=>s.roost&&s.h<3);check(s,'没有鸟台');
        await look('roost',s.u,s.v,s.z+.554);
      }
      if(i===2&&n===5){
        const p=L.pins.find(p=>p.i===7);
        await look('awns',p.u,p.v-3.471,L.ground(p.u,p.v-3.471)+1.787);
      }
      if(a)await work(a);
      await flowers();
    }
    for(let i=road.length-3;i>0;i--)go(i,true);
    reach(anchor.u,anchor.v);result.branches++;
  }
  await pair('entry');
  const points=L.main,last=points.length-2;
  for(let i=1;i<=last;i++){
    const p=points[i],worksite=L.pins.find(r=>r.kind==='work'&&hypot(r.u-p[0],r.v-p[1])<.112);
    section='m'+i;
    reach(p[0]-(worksite?2.13:0),p[1]);
    f.pitch=-.159;f.yaw=face(...points[i+1]);
    if(all||[1,2,5,7,11,14,16].includes(i))await pair(section);
    if(worksite)await work(worksite);
    if(meadow){
      await flowers();
      for(let j=1;j<L.paths.length;j++)if(hypot(L.paths[j][0][0]-p[0],L.paths[j][0][1]-p[1])<.08)await spur(j);
      if(i===11){
        const back=now(),s=data.mill;
        await look('mill',s.x,s.y,s.z+s.top*Y.K*.715);
        reach(s.foot[0]+1.391,s.foot[1]+1.123);step(9);
        await look('flume',...s.foot);
        reach(s.x+3.878,s.y-1.505);step(9);
        await look('pump',s.x,s.y,s.z+3.749);
        reach(back.u,back.v);
      }
      continue;
    }
    const shed={1:0,2:1,5:2,7:3,9:4,11:5,13:6}[i];
    if(shed!=null)await street(shed);
    if(i===5||i===7)await branch(i===5?3:4,i===5?0:1);
    if(i===12){const b=now();await enter(data.homes[2],'house',2);reach(b.u,b.v);}
  }
  if(back)for(let i=last-1;i>0;i--){
    const p=points[i],at=L.pins.some(r=>r.kind==='work'&&hypot(r.u-p[0],r.v-p[1])<.112);
    section='return'+i;
    reach(p[0]-(at?2.13:0),p[1]);f.yaw=face(...points[i-1]);
    if([15,12,6,2].includes(i))await pair(section);
    result.returns++;
  }
  V.persist(false);const record=S.worldPoint?.depth;
  check(record?.id===L.id&&dist(record.u,record.v)<.045,'离层前记录错位');
  result.failures.push(...V.cache.debug.issues);
  return result;
}
runPlaytest(async page=>{
  await page.exposeFunction('capture',(info,data)=>{
    report.shots.push(info);write();console.log(info.id,info.third);
    fs.writeFileSync(path.join(dir,info.id+'.jpg'),Buffer.from(data,'base64'));
  });
  report.result=await page.evaluate(play,{who,phase,all,back,meadow});write();
  const r=report.result;
  assert.equal(r.failures.length,0);
  if(meadow){assert.equal(r.branches,6);assert.equal(r.foliage.length,5);}
  else{assert.equal(r.houses,3);assert.equal(r.yards,7);}
  assert.equal(r.cancelled,3);assert.equal(r.work.length,3);assert(r.steps>1200);
  assert(r.poses*2===report.shots.length&&r.near<.34*r.poses);
  if(back)assert.equal(r.returns,meadow?15:16);
  return r;
},{nativeGPU:process.env.DESKTOPIA_GPU==='1',viewport:{width,height},setup:page=>page.addInitScript(()=>{window.requestAnimationFrame=()=>0;})})
.catch(e=>{report.error=String(e.stack||e);write();console.error(e);process.exitCode=1;});
