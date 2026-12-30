// node scripts/test-west-stride.cjs OUT [cat,chick,polarbear|all] [--walk=DIR/walk.json]
// 从两套实际网格取证，独立求靴底与岩床、毛石的距离。只改身体支撑，通行标高仍由原走路系统给出。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
require('node:os').setPriority(10);
const [dir,list='cat,chick,polarbear']=process.argv.slice(2);
const {P,load,step,pet}=require('./shared-pose-fixture.cjs')();
for(const name of ['fort_city','botany','ravine','ravineSill','groundStep','depthLand','depthRelief','depthLinks'])load(name);
const {floor,min,max,sin,cos,abs,PI}=Math,K=2.83/1.155,C=P.RAVINE_SILL,G=P.g3;
const types=list==='all'?Object.keys(P.SPECIES):list.split(',');
const m=new G.Mesh(),p=m.p,report={types,vertices:0,idle:0,soles:0,poses:{},issues:[],bad:0};
P.RAVINE_ART.earth(m);
C.build(m,{},null,0,p.length);
P.DEPTH_LINKS.build(m,0);
// 直接构建与 Worker 只保留绘制数据两种路径都测试。打乱读入顺序，覆盖在弯中读档。
const count=10;
const existing=Array.from({length:count},(_,i)=>P.DEPTH_LINKS.walkTiles(i));
load('depthLinks');
const head=report.head={triangles:0,bytes:0,times:[],samples:0};
for(const i of [5,0,9,8,3,2,6,4,7,1]){
  const start=performance.now(),first=P.DEPTH_LINKS.walkTiles(i);
  head.times.push(performance.now()-start);
  head.triangles+=first.p.length/9;
  head.bytes+=first.p.byteLength+first.m.byteLength;
  assert.equal(first,P.DEPTH_LINKS.walkTiles(i));
  assert.equal(existing[i].offset,first.offset);
  for(const k of ['p','m'])assert.deepEqual(Array.from(existing[i][k]),Array.from(first[k]),k+' 预建入口的踏面不一致 '+i);
  assert(first.p.length>1400&&first.p.length/9<520&&first.offset===84*9);
  head.samples++;
}
assert(head.bytes<340*1024);
const check=(ok,clue,data)=>{
  if(ok)return;
  report.bad++;
  if(report.issues.length<8)report.issues.push([clue,data]);
};
function raised(a){
  const f=a.frame;
  return [f.yaw,...[a.eyeWorld,f.origin,...f.wrists,...f.shoulders,...f.elbows].flat()];
}
const grid=new Map(),tile=(u,v)=>floor(4*u)+512*floor(4*v);
for(let i=0;i<p.length;i+=9){
  if(![G.MAT.rock,G.MAT.moss].includes(m.m[i/3]&31))continue;
  const [x,y,z,a,b,c,d,e,f]=p.slice(i,i+9);
  if(min(z,c,f)>-32.81||max(z,c,f)<-43.25||max(x,a,d)<-6.88||min(x,a,d)>15||max(y,b,e)<20||min(y,b,e)>36.28)continue;
  const u=a-x,v=b-y,r=d-x,s=e-y,t=u*s-r*v;
  if(abs(t)<1e-10)continue;
  const plane={x,y,z,u,v,r,s,t,c:c-z,f:f-z};
  for(let j=floor(4*min(y,b,e));j<=floor(4*max(y,b,e));j++)for(let k=floor(4*min(x,a,d));k<=floor(4*max(x,a,d));k++){
    const cell=k+j*512;
    if(!grid.has(cell))grid.set(cell,[]);
    grid.get(cell).push(plane);
  }
}
const floorAt=(u,v)=>{
  let h=-Infinity;
  for(const q of grid.get(tile(u,v))||[]){
    const a=u-q.x,b=v-q.y,i=(q.s*a-q.r*b)/q.t,j=(q.u*b-q.v*a)/q.t;
    if(i< -1e-7||j< -1e-7||i+j>1.0000001)continue;
    const f=q.z+i*q.c+j*q.f;
    if(f>h&&f< -32.81)h=f;
  }
  return h;
};
const cache=new WeakMap();
function boots(f){
  const {t,P:xyz}=P.FOLK_BODY.clothPose(f),p=f.origin,c=cos(f.yaw)/K,s=sin(f.yaw)/K;
  if(!cache.has(t))cache.set(t,['bootL','bootR'].map(k=>{
    const id=t.slots.indexOf(k),lo=t.muscle.indexOf(id),hi=t.muscle.lastIndexOf(id)+1;
    assert(lo>=0&&hi-lo>48,'缺少实靴');
    for(let i=lo;i<hi;i++)assert.equal(t.muscle[i],id);
    return [lo*3,hi*3];
  }));
  return cache.get(t).map(([lo,hi])=>{
    let z=Infinity;
    for(let i=lo;i<hi;i+=3){
      const x=xyz[i],y=xyz[i+1],h=xyz[i+2]+p[2];
      const b=floorAt(p[0]+c*x-s*y,p[1]+s*x+c*y);
      if(!Number.isFinite(b))continue;
      report.vertices++;z=min(z,h-b);
    }
    assert(Number.isFinite(z));report.soles++;
    return z;
  });
}
const base=C.support;
for(const id of types)for(let i=0;i<28;i++){
  const u=7.286+i*.216,v=24+.156*sin(i*1.253),z=P.DEPTH_LINKS.neckPoint(u,v).z;
  const q={u,v,z,lv:0};
  for(const yaw of [0,1.32,PI,-1.32]){
    const key=u<9.67?'slope':u>12.1?'sill':'walk';
    const run=()=>step(id,'idle',21,.5,{p:pet(id),q,yaw,depth:{index:-1}}).a;
    C.support=null;
    const old=run();C.support=base;
    const a=run(),x=raised(old),y=raised(a),h=y[3]-x[3];
    const peak=max(...y.map((v,i)=>abs(v-x[i]-((i===3||i>6&&i%3===0)?h:0))));
    check(peak<1e-7&&abs(h)<.491,'肩、手、眼相对漂移',[id,u,yaw,h,peak]);
    const prior=boots(old.frame),d=report.poses[key]??={n:0,lo:10,hi:-10,mean:0,prior:0};
    for(const [foot,gap] of boots(a.frame).entries()){
      d.n++;d.mean+=abs(gap);d.prior+=abs(prior[foot]);
      if(gap<d.lo){d.lo=gap;d.min=[id,u,v,yaw,foot];}
      if(gap>d.hi){d.hi=gap;d.max=[id,u,v,yaw,foot];}
    }
    report.idle++;
  }
}
for(const d of Object.values(report.poses)){
  d.mean/=d.n;d.prior/=d.n;
  check(d.lo>-.049&&d.hi<.056&&d.mean<d.prior*.56,'偏离石面',d);
}
// 车辆、上下车、空中与游泳不会被地面吸过去。往返切线的前后各一帧用实走坐标。
const at={u:8.566,v:24,z:-33.786,lv:0};
let touches=0;
C.support=(...args)=>{touches++;return base(...args);};
for(const extra of [{depth:{index:-1,run:{}}},{depth:{index:-1,pending:{}}},{air:true},{swim:true},{glide:true,air:true}]){
  step(types[0],'idle',21,.5,{q:at,depth:{index:-1},...extra});
}
assert.equal(touches,0,'不应牵住正在乘降、跳跃或游泳的靴');
step(types[0],'idle',21,.5,{q:at,depth:{index:-1}});
assert.equal(touches,1,'真正在走廊里的角色需要支撑');
C.support=base;
assert(!base(at,0,1),'普通泉边模式不能误取物理上不可到达的地下坡面');
const source=process.argv.find(s=>s.startsWith('--walk='))?.slice(7);
if(source){
  const full=JSON.parse(fs.readFileSync(source,'utf8')),groups=[];
  for(let i=1;i<full.length;i++)if(full[i-1][4]!==full[i][4])groups.push(i);
  assert.equal(groups.length,2);
  const turn=full.reduce((best,row,i)=>row[0]<full[best][0]?i:best,0),through=full[turn][0]<-4.116;
  const trace=report.walk={steps:0,low:0,light:0,high:0,range:[100,-100],jump:0,entry:[],edges:0,through};
  // 冷首段、普通脚跟取样分别计时。只量脚底索引与支撑，胸前物件、皮肤和相机生成不算在内。
  const calls=[],foot=[];
  const measured=(fn,times)=>(...args)=>{
    const t=performance.now(),r=fn(...args);
    times.push(performance.now()-t);
    return r;
  };
  const init=measured(base,calls);
  C.support=(...args)=>{
    const s=init(...args);
    if(s)s.tread=measured(s.tread,foot);
    return s;
  };
  const plant=P.GROUND_STEP.plant,load=[];
  P.GROUND_STEP.plant=(g,m,i,phase,scale,foot,swing)=>{
    const tilt=plant(g,m,i,phase,scale,foot,swing);
    // 保留真实步态中的高抬弹跳，靴尖角度在骨架中独立求解。
    load[i]=foot[2]*scale;
    return tilt;
  };
  const reset=()=>{load[0]=load[1]=0;};
  Object.assign(trace,{press:0,pressRange:[99,-99],air:0,near:0,reach:0});
  for(const id of types.slice(0,3))for(const [index,mark] of groups.entries()){
    const yaw=index?0:PI,dt=1/30;
    const p=pet(id);p.action='fp';
    const pos=([u,v,z])=>({u,v,z,lv:0});
    const from=!index?mark-6:through?turn:full.findIndex((r,k)=>k>groups[0]&&r[0]>=7.0&&r[0]<7.094&&r[3]>0&&r[0]>full[k-1][0]);
    const end=index?mark+4:through?turn:full.findIndex((r,k)=>k>mark&&r[0]<7.07);
    assert(from>0&&end>from&&end<full.length,'缺少到达井内的完整实走位置');
    const fp={p,q:pos(full[from]),yaw,pitch:-.168,keys:new Set()};
    let prev=0,last=0,lastDrop=0,lastZ=0;
    for(let k=from;k<=end;k++){
      const row=full[k],move=row[3]>.001;
      reset();
      const g=P.GROUND_STEP.start(fp,null,dt,false,false);
      if(row[6]?.routed)g.routed=true;
      if(row[6]?.manual){g.manual=true;g.vx=row[6].vx;g.vy=row[6].vy;}
      fp.q=pos(row);fp.depth=row[4]?{index:-1}:null;fp.yaw=row[5]??yaw;
      P.GROUND_STEP.finish(fp,g,null);
      const a=P.PROTAGONIST.make(fp,{t:21+(k-from)*dt,dt,kind:'hand',action:move?'walk':'idle',walk:0,ph:0,
        dur:0,el:0,walking:move,moving:move},null);
      const soles=boots(a.frame),gap=min(...soles),eye=a.eyeWorld[2],jump=prev?abs(eye-prev):0;
      trace.steps++;
      const drop=(a.frame.move.treadDrop||0)*a.frame.rig.style.scale;
      if(prev){
        const z=row[2]-drop,diff=abs(z-lastZ),nudge=abs(drop-lastDrop);
        // 整步高低、承重面与走跑压膝三者分开记录。地形变高时及时换承重点，
        // 不能把原有跑步时腾空和落下的动作当成承重点跳变。
        if(diff>(trace.floorD||0)){trace.floorD=diff;trace.floor=[id,index,k,lastZ,z,row[0]];}
        if(nudge>(trace.bendD||0)&&row[0]<7){
          trace.bendD=nudge;trace.bend=[id,index,k,lastDrop,drop,row[0]];
        }
      }
      lastDrop=drop;lastZ=row[2]-drop;
      // 原先的门槛脚印和肩眼变动限制继续覆盖入口全段。深处斜坡上，
      // 导航会进入跑步，逐帧另查实际支撑腿，区分腾空期与双腿踩空。
      const near=row[0]>=7.0;
      const carrier=load[0]<=load[1]?0:1,air=load[carrier]>1e-6;
      for(let a=0;a<2;a++)if(load[a]<1e-6){
        const z=soles[a];
        trace.press++;
        if(z<trace.pressRange[0])trace.pressLow=[id,index,k,a,z];
        if(z>trace.pressRange[1])trace.pressHigh=[id,index,k,a,z];
        trace.pressRange[0]=min(trace.pressRange[0],z);
        trace.pressRange[1]=max(trace.pressRange[1],z);
        if(z>.082){
          trace.reach++;
          if((trace.feet??=[]).length<12)trace.feet.push([id,index,k,a,z,...row.slice(0,3)]);
        }
      }
      trace.air+=+air;
      if(near){
        if(jump>trace.near){trace.near=jump;trace.nearAt=[id,k,last,row[2],row[0]];}
        trace.light+=+(gap>.082);
      }
      if(abs(mark-k)<=1)trace.entry.push({id,k,index,u:row[0],z:row[2],depth:row[4],soles,jump,eye});
      if(k===mark)trace.edges++;
      if(jump>trace.jump){trace.jump=jump;trace.what=[id,index,k,row[0],last,row[2]];}
      if(gap<trace.range[0])trace.lowWhere=[id,index,k,row[0],row[2],soles];
      if(gap>trace.range[1])trace.highWhere=[id,index,k,row[0],row[2],soles];
      trace.range[0]=min(trace.range[0],gap);trace.range[1]=max(trace.range[1],gap);
      trace.high+=+(max(...soles)>.105);
      if(gap<-.074){trace.low++;if((trace.clip??=[]).length<32)trace.clip.push([id,index,k,...row,soles]);}

      prev=eye;last=row[2];
    }
  }
  P.GROUND_STEP.plant=plant;
  C.support=base;
  const stats=rows=>{
    rows.sort((a,b)=>a-b);
    return {n:rows.length,p50:rows[floor(rows.length*.50)],p95:rows[floor(rows.length*.95)],max:rows.at(-1)};
  };
  report.timing={init:stats(calls),foot:stats(foot)};
  check(trace.entry.length===trace.edges*3&&trace.edges===min(3,types.length)*2,'切换的邻帧缺失',trace.entry.length);
  check(!trace.low&&!trace.light&&trace.high>0,'过门行走偏离实面',[trace.range,trace.high]);
  check(trace.near<.091,'过门眼位跳动',[trace.near,trace.what]);
  check(!trace.reach&&trace.press>trace.steps*.5,'支撑腿与实坡分离',[trace.pressRange,trace.pressLow,trace.pressHigh]);
}
fs.mkdirSync(dir,{recursive:true});
fs.writeFileSync(path.join(dir,'boots.json'),JSON.stringify(report,null,2));
console.log(JSON.stringify({...report,walk:{...report.walk,entry:report.walk?.entry.length}}));
assert.equal(report.bad,0);
