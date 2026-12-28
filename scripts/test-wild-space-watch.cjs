// node scripts/test-wild-space-watch.cjs 输出目录 [--atlas=浏览器导出的report.json] [--prior=旧dest3d.js] [--strict]
// 地图目录寻路偶尔只推进物理，没有中间绘制。观察取景启动后，上一帧玩家在另一处的远距离
// 不应当作这一刻冲向目标的速度。与同一时刻已停步的对照逐帧比较，保留正常散步、转身和回望。
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const [out,...args]=process.argv.slice(2);assert(out);
const option=n=>args.find(a=>a.startsWith('--'+n+'='))?.slice(n.length+3);
const H=require('./wild-space-fixture.cjs')(option('prior')),{D,stand,herds,ground}=H;
const report={cases:0,frames:0,paths:0,passed:0,grazes:0,drift:0,issues:[]};
const paths=[];
if(option('atlas')){
  let last;
  for(const row of JSON.parse(fs.readFileSync(option('atlas'),'utf8'))){
    const p=D.spawn(row.id);
    paths.push({id:row.id,pk:row.pk,a:last?.id===row.id?last.where:[p.u,p.v],b:row.where});
    last=row;
  }
}
for(const id of D.LIST){
  for(const a of D.wildPositions(id)){
    const p=D.spawn(id),yaw=Math.atan2(p.v-a.v,p.u-a.u),c=Math.cos(yaw),s=Math.sin(yaw);
    for(const step of [1.14,4.23,7.16]){
      const b=[a.u+c*4.67,a.v+s*4.67];
      paths.push({id,pk:a.pk,a:[b[0]+c*step,b[1]+s*step],b});
    }
  }
}
function sample(id,pk,a,b,delay,start,stationary){
  const floor=ground(id),q={u:a[0],v:a[1],z:floor(a[0],a[1])};
  herds.clear();
  let t=14.247;
  stand(id,t,q);
  const animal=herds.get(id)[pk-7200];
  if(start){
    // 同一条散步轨迹已迈出第一步。观察时仍须走完，不得把动物定格。
    animal.rest=0;
    stand(id,t+=.179,q);
  }
  Object.assign(q,{u:b[0],v:b[1],z:floor(b[0],b[1])});
  if(stationary)animal.seen={u:q.u,v:q.v};
  const rows=[];
  for(let k=0;k<=8;k++){
    t+=k?1/30:delay;
    const pose=stand(id,t,q,{observing:pk})[pk-7200];
    rows.push({u:pose.u,v:pose.v,yaw:pose.yaw,run:!!animal.pass,anim:pose.p.anim});
  }
  return rows;
}
for(const {id,pk,a,b} of paths){
  report.paths++;
  for(const delay of [1/30,.067,.115,.171,.224,.25,.61])for(const start of [false,true]){
    const live=sample(id,pk,a,b,delay,start,false),base=sample(id,pk,a,b,delay,start,true);
    const d=live.map((p,i)=>Math.hypot(p.u-base[i].u,p.v-base[i].v));
    const dist=Math.max(...d);
    if(live.some(p=>p.run))report.passed++;
    if(base.some(p=>p.anim==='walk'))report.grazes++;
    report.drift=Math.max(report.drift,dist);
    report.cases++;report.frames+=live.length;
    if(dist>1e-7||live.some((p,i)=>Math.abs(p.yaw-base[i].yaw)>1e-7||p.anim!==base[i].anim))
      report.issues.push({id,pk,a,b,delay,start,dist,pose:live[0],want:base[0]});
  }
}
fs.mkdirSync(out,{recursive:true});
fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report));
console.log({...report,issues:report.issues.length});
if(args.includes('--strict'))assert.equal(report.issues.length,0,'观察目标不应把已经到达视为迎面冲撞');
