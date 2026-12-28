// node scripts/test-bench-step.cjs [输出目录] [all|beach,academy,pasture,…] [all|cat,chick,…]
// 真实岛上各工位站定与撤步。主体以 60Hz 取样，支撑交接附近加密到 1ms。
// 独立于桌面与玩家存档。锁定的脚踏仍须逐点满足原肩线和器具握距，不能把角色移离原落点。
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
let now=0;
const {P,pet,castle,workstations,workSamples,DEST,W,COTTAGES:C,K,QA}=require('./bench-view-fixture.cjs')(()=>now);
const [out='',ids='all',names='cat,chick,polarbear']=process.argv.slice(2);
const species=names==='all'?Object.keys(P.SPECIES):names.split(',');
const houses=['farm','garden','orchard','pasture','coffee'];
const dist=(a,b)=>Math.hypot((a[0]-b[0])*K,(a[1]-b[1])*K,a[2]-b[2]);
const avg=pair=>pair[0].map((x,i)=>(x+pair[1][i])*.5);
const rates=Array.from({length:41},(_,k)=>k*1000/60);
const times=[...new Set([...rates,...Array.from({length:18},(_,k)=>526+k)])].sort((a,b)=>a-b);
const rows=[],issues=[];
const stats={sites:0,stations:0,actors:0,frames:0,handover:0,phases:0,maxPhase:0,exit:0,anchors:0,maxAnchorDrift:0,maxEye:0,maxRoot:0,maxSupportEye:0,maxSupportRoot:0};
const fail=(tag,why)=>issues.push({tag,why});
function settled(actor,rest,yaw){
 const f=actor.frame,S=avg(f.shoulders),reach=(f.reach[0]+f.reach[1])*.5;
 const length=Math.max(.083,S[0]+reach*rest.advance);
 const goal=rest.target||actor.bench.target;
 const rise=goal[2]-actor.ground-S[2]+rest.drop*reach;
 return [goal[0]-Math.cos(yaw)*length/K,goal[1]-Math.sin(yaw)*length/K,actor.ground+(rise>.146?rise:0)];
}
for(const id of ids==='all'?[...Object.keys(workstations),...houses]:ids.split(',')){
 const country=houses.includes(id),shop=country?C:W;
 const model=DEST.build(id,{season:'summer',snow:false,furn:[],finishes:{},deco:[]});
 QA.ready(model,id);stats.sites++;
 const tests=country?id==='pasture'?['comb','wheel']:['desk']:Object.keys(workstations[id]);
 for(const key of tests){
  workSamples.clear();castle.P.ROUTES={lesson:()=>({key})};stats.stations++;
  if(key==='wheel'){C.observe(id);C.observe(id);}
  const point=shop.samplePlace(id,true),at=shop.stance(id,true);
  const step=QA.surf(at.u,at.v,DEST.workroom(id).b[2]+(country?.4:.75));
  const q={...at,z:step.z,lv:step.lv};
  const yaw=Math.atan2(point.v-at.v,point.u-at.u),rest=shop.placeHands(id,true);
  for(const sp of species){
   stats.actors++;
   const p=pet(sp);p.action='fp';
   const fp={p,q:{...q},yaw,pitch:-.112,bob:0,keys:new Set(),last:now=3112};
   assert(shop.faceBench(id,fp));
   let prior=null,held=null,peak=0,critical=0,drift=0;
   const tag=id+'/'+key+'/'+sp;
   function frame(t,exit){
    fp.last=now=3112+t;
    const pose={t:now*.001,dt:0,kind:'hand',action:'hand',walk:0,ph:.376,dur:0,el:0,moving:false,walking:false};
    const a=fp._hero=P.PROTAGONIST.make(fp,pose,id);
    if(!a||!a.eyeWorld.every(Number.isFinite))throw Error(tag+' 无效姿势');
    const b=a.bench,origin=a.frame.origin;
    stats.frames++;
    if(!exit&&!b)throw Error(tag+' 缺失站位');
    if(exit)stats.exit++;
    if(!exit&&b.up>.988&&!held){
      held=settled(a,rest,yaw);stats.anchors++;
    }
    if(!exit&&held&&t>=564){
      drift=Math.max(drift,dist(held,origin));
      stats.maxAnchorDrift=Math.max(stats.maxAnchorDrift,drift);
    }
    if(prior&&t>prior.t+.00001){
      const dt=t-prior.t,eye=dist(a.eyeWorld,prior.eye),root=dist(origin,prior.origin);
      peak=Math.max(peak,eye/dt*1000);
      stats.maxEye=Math.max(stats.maxEye,eye/dt*1000);
      stats.maxRoot=Math.max(stats.maxRoot,root/dt*1000);
      if(t>=527&&t<=543){
        stats.handover++;
        critical=Math.max(critical,eye);
        stats.maxSupportEye=Math.max(stats.maxSupportEye,eye);
        stats.maxSupportRoot=Math.max(stats.maxSupportRoot,root);
      }
    }
    prior={t,eye:a.eyeWorld,origin};
   }
   for(const t of times)frame(t,false);
   // 只切断工位吸附，不移动坐标，避免把输入产生的位移计入撤步。
   fp.auto=true;
   for(let k=0;k<=24;k++)frame(700+k*1000/60,true);
   if(fp._hero.bench||dist(fp._hero.frame.origin,[q.u,q.v,q.z])>1e-6)fail(tag,'离开后有误差');
   if(!held||drift>1e-6)fail(tag,'原落点改变 '+drift);
   if(critical>.035)fail(tag,'交接突跳 '+critical);
   // 到达时间落在不同呼吸相位时，肩高可能在 0.146 的脚踏阈值两侧。
   // 覆盖学院牛、冰原牦牛和农场猪曾经瞬间多出一级脚踏的时刻。
   for(const phase of [0,484,978,1400,1866,2172]){
     const probe={p,q:{...q},keys:new Set(),yaw:0,pitch:0};
     shop.faceBench(id,probe);
     const sample=ms=>{
       now=1000+phase+ms;
       return P.PROTAGONIST.make(probe,{t:now*.001,dt:0,kind:'hand',action:'hand',walk:0,ph:.376,
         dur:0,el:0,moving:false,walking:false},id);
     };
     sample(0);
     const a=sample(532),b=sample(535),delta=dist(a.eyeWorld,b.eyeWorld);
     if(!a.bench||!b.bench||delta>.035)fail(tag+'@'+phase,'呼吸跨过脚踏阈值 '+delta);
     stats.phases++;stats.maxPhase=Math.max(stats.maxPhase,delta);
   }
   rows.push({tag,q,peak,critical,drift});
  }
 }
 console.log(id,stats.actors,stats.frames,'issues',issues.length);
}
if(ids==='all')assert.equal(stats.stations,25);
if(names==='all')assert.equal(species.length,45);
if(out){fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'steps.json'),JSON.stringify({stats,issues,rows}));}
console.log(stats);
if(issues.length){console.error(issues.slice(0,8));throw Error(issues.length+' 个异常，详见 steps.json');}
