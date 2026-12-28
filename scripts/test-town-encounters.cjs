// 节点取自港内实机经过花房路线的连续照片，按地面路径重采样，重演方向、速度、班次不同的交会。
// 先量脚点距离，眼点用前伸 .41 的位置复核。真实网格和身体碰撞另见 test-town-foundation 和实景。
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
require('node:os').setPriority(16);
const [out]=process.argv.slice(2);assert(out);
const ctx=vm.createContext({window:{},console,performance,Date}),P=require('./load-landscapes.cjs')(ctx),T=P.METRO3D;
const pts=[[14.2,32.776,11.25],[14.247,29.994,9.25],[13.993,29.485,8.75],[13.707,28.915,8.5],[12.339,26.178,7.75],[9.732,20.348,7.25],[7.196,14.681,11],[2.4298,9.8255,15.5]];
function route(seq,speed,t0,walk){
  const q={u:seq[0][0],v:seq[0][1],z:seq[0][2]};
  const auto={i:1,pts:seq.map(([u,v])=>({u,v}))};
  P.isle={fpState:()=>({q,auto:walk?auto:null})};
  let t=t0,min=99,eyeMin=99,who,fullPrev=null,maxV=0,prevT=null,samples=0;
  for(let i=1;i<seq.length;i++){
    auto.i=i;
    const [u,v,h]=seq[i-1],dx=seq[i][0]-u,dy=seq[i][1]-v,dz=seq[i][2]-h,r=Math.hypot(dx,dy);
    const count=Math.ceil(r/speed*30);
    for(let j=0;j<count;j++){
      const x=j/count;q.u=u+x*dx;q.v=v+x*dy;q.z=h+x*dz;
      const a=T.people(t,10,q);
      for(let k=0;k<a.length;k++){
        const p=a[k],d=Math.hypot(p.u-q.u,p.v-q.v),eye=Math.hypot(p.u-q.u-.41*dx/r,p.v-q.v-.41*dy/r);
        if(Math.abs(q.z-p.z)<4&&d<min){min=d;who=[p.id,p.u,p.v,q.u,q.v,t];}
        if(Math.abs(q.z-p.z)<4)eyeMin=Math.min(eyeMin,eye);
        if(fullPrev)maxV=Math.max(maxV,Math.hypot(fullPrev[k].u-p.u,fullPrev[k].v-p.v)/(t-prevT));
      }
      fullPrev=a;prevT=t;t+=1/30;samples++;
    }
  }
  return {min,eyeMin,maxV,who,samples,t0,speed,walk};
}
let res=[],t=10;
for(const walk of [true,false])for(const speed of [4,8.4,12])for(let j=0;j<64;j++){
  res.push(route(j%2?[...pts].reverse():pts,speed,t,walk));t+=13.75;
}
const summary=[];
for(const walking of [true,false]){
 const rows=res.filter(r=>r.walk===walking);
 const result={auto:walking,count:rows.length,samples:rows.reduce((n,r)=>n+r.samples,0),
   nearest:Math.min(...rows.map(r=>r.min)),toEye:Math.min(...rows.map(r=>r.eyeMin)),speed:Math.max(...rows.map(r=>r.maxV))};
 summary.push(result);
}
fs.mkdirSync(out,{recursive:true});
fs.writeFileSync(path.join(out,'report.json'),JSON.stringify({summary,res},null,2));
console.log(summary);
for(const row of summary){
 assert(row.nearest>1,'身体距离不足一格');
 assert(row.toEye>.804,'脸部离镜头过近');
 assert(row.speed<5.49,'居民突然横跳');
}
