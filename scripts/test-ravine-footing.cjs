// node scripts/test-ravine-footing.cjs DIR [cat,chick,polarbear|all] [--live=PATH/live.json]
// 靴底从游戏最终角色网格读取，承重面从最终铺路三角网重建，独立于运行时的局部索引。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
require('node:os').setPriority(10);
const [dir,list='cat,chick,polarbear']=process.argv.slice(2);
const {P,load,step,pet}=require('./shared-pose-fixture.cjs')();
for(const name of ['fort_city','botany','ravine','ravineSill','groundStep'])load(name);
const C=P.RAVINE_SILL,{floor,ceil,min,max,sin,cos,abs,hypot,PI}=Math,G=P.g3,D={K:2.83/1.155};
const types=list==='all'?Object.keys(P.SPECIES):list.split(',');
const live=process.argv.find(s=>s.startsWith('--live='))?.slice(7);
const m=new G.Mesh(),p=m.p;
P.RAVINE_ART.earth(m);
const end=p.length;
const o=C.build(m,{},null,0,end);
const grid=new Map(),keyOf=(u,v)=>floor(u*4)+floor(v*4)*512;
for(let i=0;i<p.length;i+=9){
  if((m.m[i/3]&31)!==G.MAT.rock&&(m.m[i/3]&31)!==G.MAT.moss)continue;
  const [x,y,z,a,b,c,d,e,f]=p.slice(i,i+9);
  if(min(z,c,f)>-32.81||max(z,c,f)<-35.42||max(x,a,d)<11.31||min(x,a,d)>30.75)continue;
  const u=a-x,v=b-y,r=d-x,s=e-y,t=u*s-r*v;
  if(abs(t)<1e-10)continue;
  const data={x,y,z,u,v,r,s,t,c:c-z,f:f-z,i};
  for(let j=floor(4*min(y,b,e));j<=floor(4*max(y,b,e));j++)for(let k=floor(4*min(x,a,d));k<=floor(4*max(x,a,d));k++){
    const cell=k+j*512;
    if(!grid.has(cell))grid.set(cell,[]);
    grid.get(cell).push(data);
  }
}
const floorAt=(u,v)=>{
  let h=-1e10;
  for(const q of grid.get(keyOf(u,v))||[]){
    const a=u-q.x,b=v-q.y,i=(q.s*a-q.r*b)/q.t,j=(q.u*b-q.v*a)/q.t;
    if(i< -1e-7||j< -1e-7||i+j>1.0000001)continue;
    const f=q.z+i*q.c+j*q.f;
    if(f>h&&f< -32.81)h=f;
  }
  return h< -1e9?null:h;
};
const report={types,pairs:0,vertices:0,soles:0,coverage:0,probes:0,error:0,poses:{},issues:[],bad:0};
function check(cond,key,value){
  if(cond)return;
  ++report.bad;if(report.issues.length<15)report.issues.push({key,value});
}
const stand={u:18.303885698709276,v:24.299747146412553,z:-33.25,lv:0};
const cold=performance.now();
const first=C.support(stand,-3.111176679,1);
assert(first);
report.bootMs=performance.now()-cold;
const s=performance.now();
const intervals=[];
const probe=(u,v)=>{
  const h=floorAt(u,v);
  if(h==null||abs(h+33.5)>.49)return;
  const timing=performance.now(),q=C.contact(u,v);
  intervals.push(performance.now()-timing);
  report.probes++;
  if(q==null)return check(false,'土面空白',[u,v,h]);
  const d=abs(h-q);
  report.error=max(report.error,d);
  check(d<.0001,'实面与采样不符',[u,v,h,q,d]);
};
for(let i=0;i<12;i++){
  const {x,y}=o.steps[i];
  for(let k=-9;k<=9;k++)for(let j=-12;j<=12;j++)probe(x+k*.0461,y+j*.0517);
}
for(let j=0;j<361;j++){
  const t=(j+.41)*2*PI/361;
  for(let i=0;i<15;i++){
    const r=P.RAVINE.cove(t)+.142+.17239*i;
    probe(24+cos(t)*r,24+sin(t)*r);
  }
}
intervals.sort((a,b)=>a-b);
report.samplesMs={total:performance.now()-s,p99:intervals[floor(.99*intervals.length)],max:intervals.at(-1)};
const base=C.support;
const delta=(a,b)=>a.length!==b.length?Infinity:max(...a.map((x,i)=>abs(x-b[i])));
const cache=new WeakMap();
function blocks(t){
  let slots=cache.get(t);
  if(!slots){
    slots=['bootL','bootR'].map(k=>{
      const slot=t.slots.indexOf(k);
      const lo=t.muscle.indexOf(slot),hi=t.muscle.lastIndexOf(slot)+1;
      if(lo<0||hi-lo<=48)throw Error('缺少实靴');
      for(let k=lo;k<hi;k++)if(t.muscle[k]!==slot)throw Error('混入腿部顶点');
      return [lo*3,hi*3];
    });
    cache.set(t,slots);
  }
  return slots;
}
function pose(id,q,yaw,stamp=21.013,verb='idle'){
  return step(id,verb,stamp,.5,{p:pet(id),q,yaw}).a;
}
function fixed(a){
  const f=a.frame;
  return [f.yaw,...[a.eyeWorld,f.origin,...f.wrists,...f.shoulders,...f.elbows].flat()];
}
function shoes(f){
  const {t,P:xyz}=P.FOLK_BODY.clothPose(f),p=f.origin,C=cos(f.yaw)/D.K,S=sin(f.yaw)/D.K;
  const both=[];
  for(const [lo,hi] of blocks(t)){
    let z=Infinity;
    for(let i=lo;i<hi;i+=3){
      const x=xyz[i],y=xyz[i+1],h=xyz[i+2]+p[2];
      const u=p[0]+C*x-S*y,v=p[1]+S*x+C*y;
      const b=floorAt(u,v);
      if(b==null)continue;
      report.vertices++;
      z=min(z,h-b);
    }
    both.push(z);report.soles++;
  }
  return both;
}
function sample(key,id,q,yaw,index){
  C.support=null;
  const before=pose(id,q,yaw);
  C.support=base;
  const after=pose(id,q,yaw);
  const x=fixed(before),y=fixed(after),h=y[3]-x[3];
  const peak=max(...y.map((v,i)=>abs(v-x[i]-((i===3||i>6&&i%3===0)?h:0))));
  check(peak<1e-7&&abs(h)<.491,'肩、手、眼相对漂移',[key,id,index,h,peak]);
  const d=report.poses[key]??={n:0,lo:Infinity,hi:-Infinity,prior:0,mean:0,strict:0};
  const old=shoes(before.frame),now=shoes(after.frame);
  for(const [i,v] of now.entries()){
    ++d.n;d.prior+=abs(old[i]);d.mean+=abs(v);if(abs(v)<.034)d.strict++;
    if(v<d.lo){d.lo=v;d.min=[id,q,yaw,index,i];}
    if(v>d.hi){d.hi=v;d.max=[id,q,yaw,index,i];}
  }
  report.pairs++;
}
for(const id of types){
  const yaw=-3.111176679;
  sample('image',id,stand,yaw,0);
  const a=pose(id,stand,yaw).frame.hind.flat();
  for(let i=0;i<5;i++)check(delta(a,pose(id,stand,yaw,21+i*.571).frame.hind.flat())<.001,'原地晃脚',[id,i]);
  for(const [index,step] of o.steps.entries()){
    const angle=index*1.244;
    const u=step.x+.257*cos(angle),v=step.y+.374*sin(angle);
    const h=max(...Array.from({length:13},(_,i)=>floorAt(u+.287*cos(i*.515),v+.287*sin(i*.515))??-40));
    sample('edge',id,{u,v,z:ceil(4*h)*.25,lv:0},angle,index);
  }
  if(live){
    const rows=JSON.parse(fs.readFileSync(live,'utf8'));
    for(const {p,yaw,label} of rows){
      if(!base(p,yaw,1)||P.RAVINE.floor(p.u,p.v)==null)continue;
      sample('live',id,p,yaw,label);
    }
  }
}
for(const a of Object.values(report.poses)){
  a.mean/=a.n;a.prior/=a.n;
  check(a.mean<a.prior*.56&&a.lo>-.049&&a.hi<.056,'脚底与踏石没有接实',a);
}
// 固定步长输入和相机时钟，按真实步态向两侧进出接地区。台阶取体素最高承托面，
 // 走路时取两脚最低点，单独统计正常抬起的脚，不能强迫腾空的靴子贴地。
if(process.argv.includes('--walk')){
  const dt=1/60,sweep=report.walk={shots:0,range:[Infinity,-Infinity],jump:0,rise:0,high:0,daylight:0,low:0,change:0};
  const gnd=(u,v)=>{
    let h=-40;
    for(let j=0;j<9;j++)h=max(h,floorAt(u+.334*cos(j*PI/4.5),v+.334*sin(j*PI/4.5))??-40);
    return {u,v,z:ceil(h*4)*.25,lv:0};
  };
  for(const id of types.slice(0,3))for(const side of [1,-1]){
    const p=pet(id);p.action='fp';
    const pos=s=>gnd(side>0?11.476+s:20.873-s,24.18+.164*sin(s*1.089));
    const fp={p,q:pos(0),yaw:side>0?0:PI,pitch:-.168,keys:new Set()};
    let prev=null,settled=0;
    for(let k=0;k<=281;k++){
      const now=11+k*dt;
      const move=k<213;
      const g=P.GROUND_STEP.start(fp,null,dt,false,false);
      const old={...fp.q};
      fp.q=pos(min(212,k)*9.397/212);
      P.GROUND_STEP.finish(fp,g,null);
      const a=P.PROTAGONIST.make(fp,{t:now,dt,kind:'hand',action:move?'walk':'idle',walk:0,ph:0,dur:0,el:0,walking:move,moving:move},null);
      const [u,v]=shoes(a.frame),q=min(u,v);
      const x=a.eyeWorld[2];
      const threshold=abs(old.z-fp.q.z);
      sweep.shots++;
      sweep.high+=+(max(u,v)>.105);
      if(fp.q.u>13.08){
        sweep.range[0]=min(q,sweep.range[0]);sweep.range[1]=max(q,sweep.range[1]);
        if(q<-.074)++sweep.low;
        if(q>.082)++sweep.daylight;
      }
      if(prev!=null){
        const delta=abs(x-prev);
        if(delta>sweep.jump){sweep.jump=delta;sweep.where=[id,k,fp.q,threshold];}
        if(fp.q.u>13.08&&fp.q.u<20.6)sweep.rise=max(sweep.rise,delta);
        if(k>261)sweep.change=max(sweep.change,delta);
      }
      prev=x;
    }
  }
}
if(report.walk){
  check(report.walk.jump<.091&&report.walk.rise<.07&&report.walk.change<.003,'接壤时眼位突变',report.walk);
  check(!report.walk.low&&!report.walk.daylight&&report.walk.high>report.walk.shots*.46,
    '腾空段或踩石阶段失真',report.walk);
}
for(const p of [{...stand,z:-18},{...stand,u:7.3},{...stand,v:48},{u:24,v:24,z:-33.55}])assert(!base(p,0,1));
fs.mkdirSync(dir,{recursive:true});
fs.writeFileSync(path.join(dir,'boots.json'),JSON.stringify(report,null,2));
console.log(JSON.stringify({errors:report.bad,walk:report.walk,boot:report.bootMs,vertices:report.vertices,poses:report.poses,samples:report.samplesMs,error:report.error,first:report.issues[0]}));
assert.equal(report.bad,0);
