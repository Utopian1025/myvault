// node scripts/test-flower-shoulder.cjs cat,chick,polarbear OUT [--full]
// 工位实面体素，正式肩后相机与花房工具。收放期间从相机向种子、篮中花和花蕊投射线。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {press,modes,kit}=require('./test-flower-contact.cjs');
const {P,econ,load}=require('./isolated-castle.cjs')();
for(const name of ['coffee3d','homePets','homeGrid'])load('js/'+name);
P.PROTAGONIST=kit.P.PROTAGONIST;
P.EQUIPMENT=kit.P.EQUIPMENT;
load('js/island',s=>s.replace('  function voxels() {','  function voxels() { if(vox)return vox;')
  .replace('  PP.isle = {',`  PP.flowerProbe={
    start(m){
      const b=voxStart(m,null);
      fillVox(b,null);
      vox=b.V;navC=null;navB=null;L={vw:1090,vh:718};
    },
    install(f){fp=f;}, fpCam,fpCam1,blocked,surf,bodyHits,
    get settings(){return S();}
  };
  PP.isle = {`));
const T=P.flowerProbe,F=P.FORT,E=P.EQUIPMENT;
const mesh=F.build({season:'summer',deco:[],furn:econ.layout,livePots:true,eco:{tree:1}});
T.start(mesh);
const [ids,out,...flags]=process.argv.slice(2),names=ids==='all'?Object.keys(kit.P.SPECIES):(ids||'cat,chick,polarbear').split(',');
const plants=flags.includes('--full')?kit.P.LIFE.RARE_IDS:['bellflower','lotus','moonfern','glowshroom','mossball','cloudflower'];
const report={names,plants,poses:0,cams:0,third:0,checks:0,rays:{},errors:{}};
const K=2.83/1.155,{hypot,atan2,abs,sin,cos,min,max}=Math;
const round=x=>+x.toFixed(4);
function failure(name,caseData){
  const issue=report.errors[name] ||= {count:0,sample:[]};
  if(++issue.count<=4)issue.sample.push(caseData);
}
// 只做布尔交会。使用头、身体蒙皮每个三角面的三个顶点，避免包围盒把耳朵之间的空处算成遮挡。
function hit(eye,end,mesh){
  const [x,y,z]=eye,dx=end[0]-x,dy=end[1]-y,dz=end[2]-z,{P,t:{I}}=mesh;
  for(let j=0;j<I.length;j+=3){
    const a=I[j]*3,b=I[j+1]*3,c=I[j+2]*3;
    const X=P[a],Y=P[a+1],Z=P[a+2],u=P[b]-X,v=P[b+1]-Y,w=P[b+2]-Z;
    const i=P[c]-X,k=P[c+1]-Y,l=P[c+2]-Z;
    const p=dy*l-dz*k,q=dz*i-dx*l,r=dx*k-dy*i,det=p*u+q*v+r*w;
    if(abs(det)<1e-8)continue;
    const ox=x-X,oy=y-Y,oz=z-Z,s=(ox*p+oy*q+oz*r)/det;
    if(s<0||s>1)continue;
    const h=oy*w-oz*v,f=oz*u-ox*w,g=ox*v-oy*u,t=(h*dx+f*dy+g*dz)/det;
    if(t<0||s+t>1)continue;
    const distance=(h*i+f*k+g*l)/det;
    if(distance>.003&&distance<.998)return j/3;
  }
  return -1;
}
function compose(a,distance,shoulder){
  const {id,i,seed,actor,target,t,verb,hit:edge,f,held}=a;
  const [u,v,z]=actor.at,[x,y]=F.GPOTS[i],dur=modes[verb][0];
  const p=kit.pet(id),pitch=atan2(target[2]-z-P.PROTAGONIST.eyeLevel(p),K*hypot(target[1]-v,target[0]-u));
  const q={u,v,z,lv:1},yaw=f.move.yaw;
  actor.lookInput=pitch;
  const fp={q,p,yaw,pitch,last:1e4+t*dur,camD:distance,shoulder,keys:new Set(),_hero:actor,boom:0,highTilt:0,
    bankAim:{x,y,z:F.Z[1]+1.873,pot:i,id:null,u,v,yaw,pitch},eyeH:P.PROTAGONIST.eyeLevel(p),
    work:{k:'flower',verb,seed,target,i,hit:edge,dur,t0:1e4}};
  Object.assign(T.settings,{fpDist:distance,worldHigh:false});
  T.install(fp);
  const cam=T.fpCam();
  report.cams++;
  if(!cam.eye.every(Number.isFinite))throw Error('相机无效');
  if(!cam.third)return;
  report.third++;
  const eye=E.local(f,cam.eye);
  function clear(tag,point,body){
    report.rays[tag]=(report.rays[tag]||0)+1;
    for(const [key,mesh] of [['头',f.face.headMesh],['身',body?f.mesh:null]])if(mesh){
      const block=hit(eye,point,mesh);
      report.checks++;
      if(block>=0)failure(tag+key,[id,i,seed,t,verb,distance,round(cam.third),block,cam.eye.map(round),shoulder]);
    }
  }
  if(held)clear(verb==='sow'?'种子':'回篮',held.at,false);
  if(verb==='pollinate'||verb==='pick'&&t<edge||verb==='water'||verb==='sow'&&t>.49&&t<.78)
    clear('照料',E.local(f,target),true);
}
const times={pollinate:[.421,.502,.514,.583],pick:[.446,.54,.5778,.578,.686,.759,.846,.924],sow:[.211,.271,.327,.391,.533,.69,.763,.7769],water:[.547]};
// 窄窗沿到走道不再重放原地静帧。通过一整圈手动转向、返回同一盆、再走回门边。
function traverse(id,distance){
  const [x,y]=F.GPOTS[2],pr=F.FIX.find(p=>p.id===162);
  const a=atan2(pr.at[1]-y,pr.at[0]-x)+8*Math.PI/15;
  const start=[x+1.4*cos(a),y+1.4*sin(a)],end=pr.at.slice(0,2);
  const p=kit.pet(id),at=([u,v])=>({u,v,z:T.surf(u,v,F.Z[1]+1.061).z,lv:1});
  const fp={q:at(start),p,keys:new Set(),last:1e4,camD:distance,boom:0,highTilt:0,eyeH:P.PROTAGONIST.eyeLevel(p)};
  T.install(fp);T.settings.fpDist=distance;
  const sample={id,distance,steps:0,first:0,body:0,turns:{},sweep:{},tilt:{},passes:0},log=[];
  (report.continuous||=[]).push(sample);
  let prev;
  const see=(q,yaw,pitch,act)=>{
    assert(!T.blocked(q.u,q.v,q.z),'处于非法脚位 '+JSON.stringify(q));
    const t=fp.last+=1e3/60;
    Object.assign(fp,{q,yaw,pitch});
    const {a}=kit.step(id,act==='sweep'?'walk':'idle',t/1e3,0,{p,q,yaw,pitch},{snap:true});
    fp._hero=a;
    const c=T.fpCam1({eye:a.eyeWorld,yaw,pitch}),eye=c.eye;
    if(!c.third)sample.first++;
    if(c.third&&T.bodyHits(eye[0],eye[1],eye[2]-.113,.236))sample.body++;
    const d=c.yaw-yaw;
    const dx=(x-eye[0])*K,dy=(y-eye[1])*K,dz=F.Z[1]+1.875-eye[2];
    const reach=dx*cos(c.yaw)+dy*sin(c.yaw),alignment=atan2(dz,reach)-c.pitch;
    if(act==='tilt'&&abs(alignment)<.068&&abs(d)<.03)sample.passes++;
    const current={eye:eye.map(round),yaw:round(c.yaw),pitch:round(c.pitch),control:[round(yaw),round(pitch)],third:round(c.third),q:[round(q.u),round(q.v)],align:round(alignment)};
    if(prev){
      const dist=hypot(eye[0]-prev.eye[0],eye[1]-prev.eye[1],(eye[2]-prev.eye[2])/K),delta=c.yaw-prev.yaw;
      for(const [name,v] of Object.entries({rise:abs(c.pitch-prev.pitch),turn:abs(atan2(sin(delta),cos(delta))),dist})){
        if(!sample[act][name]||sample[act][name].n<v)sample[act][name]={n:round(v),frame:sample.steps,before:prev,next:current};
      }
    }
    sample.steps++;
    prev=current;if(flags.includes('--trace'))log.push(current);
  };
  const yaw=a-Math.PI;
  for(let i=0;i<=120;i++)see(at(start),yaw,-.689+.546*sin(2*Math.PI*i/120),'tilt');
  for(let i=1;i<=120;i++)see(at(start),yaw+2*Math.PI*i/120,-.689,'turns');
  const route=[start,[8,46.5],end,[8,46.5],start];
  for(let j=1;j<route.length;j++){
    const [u,v]=route[j-1],dx=route[j][0]-u,dy=route[j][1]-v,n=Math.ceil(hypot(dx,dy)*17);
    for(let i=1;i<=n;i++){
      const q=at([u+dx*i/n,v+dy*i/n]);
      see(q,atan2(y-q.v,x-q.u),-.689,'sweep');
    }
  }
  // 过墙角时仍能瞄到土面，往返相邻帧不能跳过半格或切入角色。
  if(sample.first||sample.body||sample.passes<4)failure('窄道不可用',[id,distance,sample.first,sample.body,sample.passes]);
  for(const mode of ['tilt','turns','sweep']){
    const m=sample[mode];
    if(m.dist.n>.567||m.turn.n>.117||m.rise.n>.132)failure('转身跳变',[id,distance,mode,m]);
  }
  if(log.length)sample.trace=log;
}
if(flags.includes('--turn'))for(const id of names)for(const d of [4,6,9])traverse(id,d);
if(flags.includes('--seed')){
  for(const name of ['pick','water','pollinate'])delete times[name];
  times.sow.push(...Array.from({length:21},(_,j)=>.196+j*.0126));
}
if(!flags.includes('--route'))for(const [j,id] of names.entries())for(const [i,seed] of plants.entries()){
  for(const [verb,steps] of Object.entries(times)){
    if((verb==='sow'||verb==='water')&&i||verb==='pollinate'&&!kit.P.LIFE.PL[seed].flowering)continue;
    const pots=flags.includes('--pots')?[0,1,2,3]:[(i+j)%4];
    for(const pot of pots)for(const t of steps){
      const a=press(id,seed,t,verb,pot);
      kit.draw(a.actor,false,false);
      report.poses++;
      // 刚从普通行走切入时还没有完全探肩，另验被梁柱收回到中轴的前两格。
      for(const shoulder of flags.includes('--shoulders')?[undefined,0,.11]:[undefined])
        for(const d of [4,6,9])compose(a,d,shoulder);
    }
  }
}
console.log(JSON.stringify({...report,continuous:report.continuous?.map(s=>[s.id,s.distance,s.steps,s.passes,s.first,s.body,s.tilt.dist.n,s.turns.dist.n,s.sweep.dist.n,s.turns.rise.n,s.sweep.rise.n])}));
if(out)fs.writeFileSync(out,JSON.stringify(report,null,2));
if(!(report.checks||report.continuous?.length)||Object.keys(report.errors).length)process.exitCode=1;
