// 工具顶点对照实际敲击面、木孔。夹角使球头边缘越过中心接触点也要计入。
// node scripts/test-depth-strike.cjs 目录 [cat|all] [96] [strike0,strike1,strike2,...]
'use strict';

const fs=require('node:fs'),path=require('node:path'),{gearCrossing}=require('./vessel-crossings.cjs');
const R=require('./depth-pose-fixture.cjs')(),{P}=R,K=P.DEPTH_LAND.K;
const [out,list='cat',steps='96',names='strike0,strike1,strike2,spawnCap0,spawnCap1,spawnCap2']=process.argv.slice(2);
const subjects=list==='all'?Object.keys(P.SPECIES):list.split(','),jobs=names.split(',');
const n=Number(steps),report={subjects,n,jobs,frames:0,failed:0,checks:{}};
function body(pts){
  if(pts.length<9||pts.length%9||!pts.every(Number.isFinite))throw Error('无三角形');
  const I=Uint32Array.from({length:pts.length/3},(_,i)=>i);
  return {shape:{P:pts,I},at:[0,0,0],scale:1,transform:{k:1,r:[0,0,1,1,0,0,0,1,0]}};
}
const rooms={};
for(const job of jobs){
  const {L,choice}=R.jobs.get(job),site=choice.site;
  if(!rooms[L.id]){
    const m=new P.g3.Mesh(),copy={...L,solids:[]};
    P.DEPTH_CRAFT.build(m,copy);rooms[L.id]=body(m.p);
  }
  const room=rooms[L.id],r=report.checks[job]={room:room.shape.I.length/3,failed:0,intervals:[],maxPairs:0,impact:0,clearance:0,closestAtImpact:0};
  const fail=new Set();
  for(const id of subjects){
    const p=R.pet(id);
    for(let i=0;i<=n;i++){
      const t=i/n,{a}=R.pose(id,job,t,{p}),m=new P.g3.Mesh();
      P.DEPTH_HANDS.draw(m,a);
      if(!m.p.length)continue;
      const cut=gearCrossing(body(m.p),room);
      report.frames++;
      if(cut.count){
        r.failed++;report.failed++;fail.add(i);
        if(cut.count>r.maxPairs){r.maxPairs=cut.count;r.worst={id,i,face:cut.where};}
      }
      const atImpact=Math.abs(t-46/96)<.0001;
      if(atImpact||i===Math.round(n*.331)||i===Math.round(n*.61)){
        let d=1e6,back=1e6;
        const [u,v,z]=site.hit;
        for(let j=0;j<m.p.length;j+=3){
          const x=m.p[j]-u,y=m.p[j+1]-v;
          d=Math.min(d,Math.hypot(x*K,y*K,m.p[j+2]-z));
          back=Math.min(back,-K*(x*site.a+y*site.b));
        }
        if(atImpact){
          r.impact++;r.closestAtImpact=Math.max(r.closestAtImpact,d);
          if(d>.006||back<-.005){r.maxOvershoot=Math.max(r.maxOvershoot||0,-back);report.failed++;}
        }else if(job.startsWith('strike')){
          if(back>.145)r.clearance++;else report.failed++;
        }
      }
    }
  }
  for(let i=0;i<=n;i++)if(fail.has(i)){
    if(fail.has(i-1))r.intervals.at(-1)[1]=i;else r.intervals.push([i,i]);
  }
  console.log(job,r.failed,r.intervals,r.worst?.face,r.closestAtImpact.toFixed(4),r.maxOvershoot?.toFixed(4),r.clearance);
}
report.passed=report.frames>0&&!report.failed&&Object.values(report.checks).every(r=>r.impact===subjects.length);
fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'contact.json'),JSON.stringify(report,null,2));
console.log(report.passed,report.frames,report.failed);
if(!report.passed)process.exitCode=1;