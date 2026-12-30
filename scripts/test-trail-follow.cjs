// node scripts/test-trail-follow.cjs 目录 [brook,lake] [cat,chick,...|all] [--sweep] [--walk] [--record]
// 第三人称在树下、路肩、石滩的取景。使用正式体素与真实眼高，按屏幕投影和静态实面复查。
// 植物的透明区域、动态效果和最终着色仍需实机复拍。--record 仅用于记录诊断数据。
'use strict';
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const [dir,ids='brook',names='cat',...flags]=process.argv.slice(2);
const out=path.resolve(dir);fs.mkdirSync(out,{recursive:true});
let now=500;
const {P,pet,DEST:D,K,QA,castle}=require('./bench-view-fixture.cjs')(()=>now);
const species=names==='all'?Object.keys(P.SPECIES):names.split(',');
if(names==='all')assert.equal(species.length,45);
const M=castle.P.g3.MAT,round=n=>Math.round(n*1000)/1000;
const types=Object.fromEntries(Object.entries(M).map(([k,v])=>[v,k]));
const length=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],(a[2]-b[2])/K);
const sweep=flags.includes('--sweep'),walk=flags.includes('--walk');
const recordOnly=flags.includes('--record');
const seasons=(flags.find(a=>a.startsWith('--season='))?.slice(9)||'summer').split(',');
const creek=[
  ['pier',22.25,29.25,-1.624,-.25],['bait',31,37.46,-Math.PI/2,-.32],
  ['maple',34,26,-2.84,-.291],['willow',12,24,-.08,-.239]
];
// 按世界坐标取候选三角形。树干、灯柱、围栏、岩壁等应当在角色和真实镜头之间留出净空。
function nearby(m){
 const rows=new Map(),p=m.p,bin=x=>Math.floor(x/3);
 for(let i=0;i<p.length;i+=9){
  const mat=m.m[i/3]&31;
  if(mat===M.leaf||mat===M.water||mat===M.glass||mat===M.glow)continue;
  const hi=bin(Math.max(p[i],p[i+3],p[i+6])),end=bin(Math.max(p[i+1],p[i+4],p[i+7]));
  for(let x=bin(Math.min(p[i],p[i+3],p[i+6]));x<=hi;x++)
   for(let y=bin(Math.min(p[i+1],p[i+4],p[i+7]));y<=end;y++){
    const key=x+y*512;
    if(!rows.has(key))rows.set(key,[]);
    rows.get(key).push(i);
   }
 }
 return (eye,target)=>{
  const found=new Set(),u=target[0]-eye[0],v=target[1]-eye[1];
  const n=Math.ceil(Math.hypot(u,v)*4)+1;
  for(let k=0;k<=n;k++){
    const cell=rows.get(bin(eye[0]+k*u/n)+bin(eye[1]+k*v/n)*512);
    if(cell)found.add(cell);
  }
  return {p,m:m.m,found};
 };
}
function hit(m,eye,point){
 const p=m.p,dx=point[0]-eye[0],dy=point[1]-eye[1],dz=point[2]-eye[2];
 let ix=-1,floor=1;
 for(const cell of m.found)for(const i of cell){
  const a=p[i],b=p[i+1],c=p[i+2];
  const ux=p[i+3]-a,uy=p[i+4]-b,uz=p[i+5]-c;
  const vx=p[i+6]-a,vy=p[i+7]-b,vz=p[i+8]-c;
  const px=dy*vz-dz*vy,py=dz*vx-dx*vz,pz=dx*vy-dy*vx;
  const det=px*ux+py*uy+pz*uz;
  if(Math.abs(det)<1e-8)continue;
  const x=eye[0]-a,y=eye[1]-b,z=eye[2]-c;
  const u=(px*x+py*y+pz*z)/det;
  if(u<0||u>1)continue;
  const qx=y*uz-z*uy,qy=z*ux-x*uz,qz=x*uy-y*ux;
  const v=(qx*dx+qy*dy+qz*dz)/det;
  if(v<0||u+v>1)continue;
  const depth=(vx*qx+vy*qy+vz*qz)/det;
  if(depth>.001&&depth<floor){ix=i/3;floor=depth};
 }
 return ix<0?null:[types[m.m[ix]&31],m.m[ix]>>5,round(floor)];
}

function probe(cam,aspect=1){
 const t=Math.tan(cam.fov*.5),a=Math.cos(cam.yaw),b=Math.sin(cam.yaw),c=Math.cos(cam.pitch),d=Math.sin(cam.pitch);
 return (u,v,h)=>{
  const x=(u-cam.eye[0])*K,y=(v-cam.eye[1])*K,z=h-cam.eye[2],w=a*x+b*y;
  const depth=(w*c+d*z)*t;
  return [(a*y-b*x)/depth/aspect,(z*c-w*d)/depth];
 };
}
const reports=[];
for(const season of seasons)for(const id of ids.split(',')){
 const m=D.build(id,{season,snow:season==='winter',finishes:{},deco:[],furn:[]}),near=nearby(m);
 QA.ready(m,id);
 const shots=[],problems=[],trace=[];let maxStep=0,maxPitch=0,maxTurn=0,turns=0;
 const start=D.spawn(id);
 const stops=id==='brook'?creek.slice():[['start',start.u,start.v,start.yaw||0,-.27]];
 if(id!=='brook'&&D.roads(id)?.length>=2){
  const way=D.roads(id);
  for(let i=1;i<way.length;i++){
   const [x,y]=way[i-1],[u,v]=way[i],a=Math.atan2(v-y,u-x);
   stops.push(['path'+i,(x+u)*.5,(y+v)*.5,a,-.28]);
  }
 }
 // 实际步行另见浏览器检查。这里把脚步钟和门扇分开，测门未开启、背对门走到街上的反向路线。
 if(walk){
  const g=D.GATE;
  for(const sign of [1,-1])stops.push(['lane'+sign,g.u,g.v-1.421,-Math.PI*.5,-.28,sign]);
 }
 function foot(x,y,mark){
   const floor=D.walkZ(id,x,y),ground=QA.surf(x,y,floor+.99),z=ground.z;
   assert(Number.isFinite(x+y+z),'落点缺失 '+[id,mark,x,y,z]);
   return {u:x,v:y,z,lv:ground.lv||1};
 }
 for(const [mark,u,v,yaw,pitch,sign] of stops){
  const startAt=foot(u,v,mark);
  for(const sp of species)for(const d of [4,6,8,11,14]){
   const p=pet(sp);p.action='fp';
   const f={p,q:{...startAt},yaw,pitch,bob:0,keys:new Set(),last:now,auto:null};
   let prev;
   const n=sign?91:sweep&&[6,11].includes(d)?62:0;
   for(let i=0;i<=n;i++){
    if(sign)Object.assign(f.q,foot(u,v-(sign>0?i:n-i)*.047,mark));
    const {u:x,v:y,z}=f.q;
    f.last=now+=33.333;f.yaw=yaw+(n&&!sign?(-.402+i*.013):0);
    const {cam,a}=QA.run(f,d,792,472);
    const eye=cam.eye,points=[.28,.57,.84].map(r=>[x,y,z+(a.eyeWorld[2]-z)*r]);
    const screen=probe(cam,792/472),head=screen(...points[2]),mid=screen(...points[1]);
    const area=near(eye,points[1]);
    const hits=cam.third?points.map(q=>hit(area,eye,q)):[];
    const event={mark,sp,d,i,yaw:round(f.yaw),heading:round(cam.yaw),tilt:round(cam.pitch),eye:eye.map(round),arm:round(cam.third||0),
      head:head.map(round),mid:mid.map(round),hits};
    const step=prev?length(prev.eye,eye):0;
    const nod=prev?Math.abs(cam.pitch-prev.pitch):0;
    const pan=prev?Math.abs(Math.atan2(Math.sin(cam.yaw-prev.yaw),Math.cos(cam.yaw-prev.yaw))):0;
    if(prev)maxTurn=Math.max(maxTurn,pan);
    if(prev){maxStep=Math.max(maxStep,step);maxPitch=Math.max(maxPitch,nod);turns++;}
    if(!cam.third||hits.filter(Boolean).length>=2||Math.max(...mid.map(Math.abs))>=1)problems.push(event);
    if(prev&&(step>.387||nod>.056||pan>.056))trace.push({...event,pan:round(pan),step:round(step),nod:round(nod),prior:prev.eye.map(round)});
    shots.push(event);prev=cam;
   }
  }
 }
 const report={id,season,total:shots.length,first:problems.filter(x=>!x.arm).length,obscured:problems.filter(x=>x.hits.filter(Boolean).length>=2).length,
  failed:problems.length,jumps:trace.length,turns,maxStep:round(maxStep),maxPitch:round(maxPitch),maxTurn:round(maxTurn)};
 console.log(JSON.stringify(report));reports.push(report);
 fs.writeFileSync(path.join(out,id+'-'+season+'.json'),JSON.stringify({report,problems,trace,shots}));
}
if(!recordOnly)for(const report of reports){
 assert.equal(report.failed,0,report.id+' 跟随取景异常');
 if(sweep||walk)assert.equal(report.jumps,0,report.id+' 移步或转头时镜头跳动');
}
