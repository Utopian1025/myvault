// node scripts/test-town-jetty.cjs 输出目录 [--winter] [--cross] [--soles] [--prior=旧版metro3d.js]
// 旅客看船和玩家走到船台会占用同一段栈桥。用生产寻路从岸边、渔摊、船台每两个落脚点来回走。
// 只看工作面拾取会漏掉站在双方之间的第三人。这里量落点到工位的线段，真实眼点另见 test-town-weathering --jetty。
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
require('node:os').setPriority(16);
const out=process.argv[2],cross=process.argv.includes('--cross'),winter=process.argv.includes('--winter'),prior=process.argv.find(a=>a.startsWith('--prior='))?.slice(8);
assert(out);
const {P,T,C,m}=require('./town-world-fixture.cjs')(winter),soles=process.argv.includes('--soles');
if(prior||soles){
  const source=fs.readFileSync(prior||path.join(__dirname,'../renderer/js/metro3d.js'),'utf8');
  vm.runInNewContext(source.replace('  PP.METRO3D={','  PP.qaGuest={inhabitant,outfits};PP.METRO3D={'),
    {window:{PP:P},console,performance,Date});
}
const {hypot,abs,max,min,ceil}=Math,face=require('./town-supported-face.cjs')(m),M=P.METRO3D;
const q=T.fp.q,stops={shore:[31.624,31.426]},posts={};
for(const id of ['boatwright','netter']){
  const [u,v]=M.footPlace({worker:true,world:'metro',id}),[x,y]=P.CRAFTYARDS.cityWork[id];
  const a=x-u,b=y-v,n=a*a+b*b;
  stops[id]=[u,v];
  posts[id]=p=>{
    const part=min(1,max(0,((p.u-u)*a+(p.v-v)*b)/n));
    return hypot(p.u-u-a*part,p.v-v-b*part);
  };
}
const report={prior,winter,paths:{},rows:[],frames:0,faults:[],summary:{}};
// 去掉可弯曲的草尖，单独看旅客支承靴的最下缘与实木、系缆桩或岸石的接触。
let hard=face;
if(soles){
  const copy={p:m.p.slice(),m:m.m};
  for(let i=0;i<copy.p.length;i+=9){
    if((m.m[i/3]&31)===P.g3.MAT.leaf||m.w[i/3]>0)copy.p[i+2]=copy.p[i+5]=copy.p[i+8]=-100;
  }
  hard=require('./town-supported-face.cjs')(copy);
}
report.boots=0;report.low=99;report.high=-99;report.unsupported=0;report.above=0;report.below=0;report.deep=[];
function tread(p,t,at){
  const {inhabitant,outfits}=P.qaGuest;
  const stage=new P.g3.Mesh();let shape;
  stage.capturePet=tpl=>{shape=tpl;return true;};
  inhabitant(stage,8,p,{player:q,t,season:winter?'winter':'summer'},null);
  const rig=[...outfits.values()].find(r=>r.template===shape);
  assert(rig?.ranges.boot0);
  let low=Infinity,spot;
  for(let k=0;k<2;k++){
    const {from,to}=rig.ranges['boot'+k];report.boots++;let floor=false;
    for(let i=from;i<to;i+=3)if(rig.template.P[i+2]<-.301){
      const x=rig.P[i],y=rig.P[i+1],z=rig.P[i+2],a=hard(x,y,C.walkZ(x,y),.386,.528);
      if(!Number.isFinite(a.z))continue;
      floor=true;
      if(z-a.z<low){low=z-a.z;spot={x,y,z,h:a.z,pk:a.pk,mat:a.mat,step:p.step,side:p.sidestep};}
    }
    if(!floor){report.unsupported++;report.lost??={at,k};}
  }
  if(low>.091)report.above++;
  if(low<-.074){report.below++;if(report.deep.length<60)report.deep.push({at,spot,low});}
  if(low<report.low){report.low=low;report.bottom={at,spot};}
  if(low>report.high){report.high=low;report.top={at,spot};}
}
const fault=(key,item)=>{if(report.faults.length<24)report.faults.push({key,item});};
function measure(label,n,seq,hz,origin,auto,point){
  const r={label,hz,speed:n,origin,auto,n:0,closest:99,eye:99,peak:0,wet:0,blocked:0,collision:0,
    nearest:99,cut:0,drift:0,steps:0,maxTurn:0,halt:0,west:0};
  let last,t=origin;
  const walk={i:0,pts:seq.map(([u,v])=>({u,v}))};
  T.fp.auto=auto?walk:null;
  function frame(u,v,yaw,station=null){
    q.u=u;q.v=v;q.z=C.walkZ(u,v);
    const p=M.people(t,11,point?q:null).find(a=>a.id==='tourist');assert(p);
    const at=[+t.toFixed(3),+p.u.toFixed(3),+p.v.toFixed(3),+u.toFixed(3),+v.toFixed(3)];
    if(point){
      const gap=hypot(p.u-u,p.v-v),eye=hypot(p.u-u-.437*Math.cos(yaw),p.v-v-.437*Math.sin(yaw));
      if(gap<r.closest){r.closest=gap;r.nearAt=at;}
      if(eye<r.eye){r.eye=eye;r.eyeAt=at;}
    }
    if(last){
      const speed=hypot(p.u-last.u,p.v-last.v)*hz;
      if(speed>.824&&p.step<.026&&!(p.sidestep?.weight>.012)){r.drift++;r.driftAt??=at;}
      if(soles&&p.sidestep?.weight>.012)tread(p,t,at);
      if(p.sidestep?.weight>.012)r.steps++;
      if(speed>r.peak){r.peak=speed;r.peakAt=at;}
      const d=p.yaw-last.yaw;
      r.maxTurn=max(r.maxTurn,hz*abs(Math.atan2(Math.sin(d),Math.cos(d))));
    }
    if(p.stop>.95){r.halt+=p.u>38;r.west+=p.u<36;}
    if(station){
      const gap=posts[station](p);
      if(gap<r.nearest){r.nearest=gap;r.worst=at;}
      if(gap<1.55)r.cut++;
    }
    const z=T.surf(p.u,p.v,p.z+.675).z;
    if(p.z<.96||abs(z-p.z)>.793){r.wet++;r.wetAt??=at;}
    if(T.bodyHits(p.u,p.v,z+.116,7.42)){r.blocked++;r.hitAt??=at;}
    if(!point){
      const floor=face(p.u,p.v,p.z,.198,.316);
      const gap=abs(p.z-floor.z);
      if(!Number.isFinite(gap)||gap>.255){r.collision++;r.missAt??=[at,floor.z,p.z];}
    }
    t+=1/hz;last=p;r.n++;
  }
  if(!n){
    const [u,v]=stops[label];
    for(let j=0;j<126*hz;j++)frame(u,v,0,label);
    if(!r.halt||!r.west)fault('没有到岸边和码头两侧停留',r);
  }else{
    for(let j=1;j<seq.length;j++){
      const [u,v]=seq[j-1],a=seq[j][0]-u,b=seq[j][1]-v,d=hypot(a,b);
      const samples=ceil(hz*d/n),yaw=Math.atan2(b,a);walk.i=j;
      for(let i=0;i<samples;i++)frame(u+a*i/samples,v+b*i/samples,yaw);
    }
    T.fp.auto=null;
    const id=label.split('-')[1],[u,v]=stops[id],job=P.CRAFTYARDS.cityWork[id];
    const yaw=job?Math.atan2(job[1]-v,job[0]-u):.383;
    for(let j=0;j<3.25*hz;j++)frame(u,v,yaw,job?id:null);
  }
  report.rows.push(r);report.frames+=r.n;
  if(r.closest<1||r.eye<.801||r.peak>5.49||r.wet||r.blocked||r.collision||r.cut||r.drift)fault('栈桥会面受阻',r);
}
for(const id in posts)for(const present of [false,true])measure(id,0,[],30,10,null,present);
let t=503;
for(const [start,a] of Object.entries(stops))for(const [end,b] of Object.entries(stops)){
  if(start===end)continue;
  const label=start+'-'+end,pts=T.navPath(1,a,b),last=pts?.at(-1);
  assert(last&&hypot(last[0]-b[0],last[1]-b[1])<.04);
  const seq=[a,...pts];report.paths[label]=seq;
  for(const auto of [true,false])for(let j=0;j<(cross?144:24);j++){
    const hz=[15,30,60][j%3],speed=[4.12,8.4,11.57][(j/3|0)%3];
    measure(label,speed,seq,hz,t,auto,true);t+=cross?32.983+.615*Math.sin(j*.317):29.263;
  }
}
for(const label of [...Object.keys(posts),...Object.keys(report.paths)]){
  const rows=report.rows.filter(a=>a.label===label),lo=k=>min(...rows.map(r=>r[k])),hi=k=>max(...rows.map(r=>r[k])),
    sum=k=>rows.reduce((s,r)=>s+r[k],0);
  report.summary[label]={n:rows.length,frames:sum('n'),eye:lo('eye'),gap:lo('closest'),speed:hi('peak'),bearing:hi('maxTurn'),
    sight:lo('nearest'),clip:sum('cut'),wet:sum('wet'),blocked:sum('blocked'),collision:sum('collision'),drift:sum('drift'),steps:sum('steps')};
}
if(soles&&(!report.boots||report.unsupported||report.below||report.above)){
  fault('旅人靴底踏空或进入踏面',{low:report.low,high:report.high,unsupported:report.unsupported});
}
fs.mkdirSync(out,{recursive:true});
fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));
console.log(report.frames,report.faults.length,report.faults[0]);
if(!prior)assert.equal(report.faults.length,0);
