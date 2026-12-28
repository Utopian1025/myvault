// node scripts/test-wild-bench-view.cjs [输出目录] [all|desert,forest,…] [all|cat,chick,…]
// 独立建岛。用真实站位、主角、地面、器具行程和相机，不能从预置的斜侧机位替代走到案前的首帧。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
let now=0;
const {P,pet,castle,workstations,workPhase,workSamples,DEST,W,K,QA}=require('./bench-view-fixture.cjs')(()=>now);
const [out='',ids='all',names='cat,chick,lion']=process.argv.slice(2);
const species=names==='all'?Object.keys(P.SPECIES):names.split(',');
if(names==='all')assert.equal(species.length,45);
function hit(m,eye,point){
 const p=m.p,dx=point[0]-eye[0],dy=point[1]-eye[1],dz=point[2]-eye[2];
 let floor=1;
 for(let i=0;i<p.length;i+=9){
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
  if(depth>.001&&depth<floor)floor=depth;
 }
 return floor;
}

function near(m,min,max){
 const a=m.p,q=[];
 faces:for(let i=0;i<a.length;i+=9){
   for(let k=0;k<3;k++)if(Math.min(a[i+k],a[i+k+3],a[i+k+6])>max[k]||Math.max(a[i+k],a[i+k+3],a[i+k+6])<min[k])continue faces;
   for(let j=0;j<9;j++)q.push(a[i+j]);
 }
 return {p:Float32Array.from(q)};
}

const Zdist=(a,b)=>Math.hypot((a[0]-b[0])*K,(a[1]-b[1])*K,a[2]-b[2]);
const round=n=>+n.toFixed(4),snap=q=>q.map(round);

function probe(cam,aspect=1){
 const t=Math.tan(cam.fov*.5),a=Math.cos(cam.yaw),b=Math.sin(cam.yaw),c=Math.cos(cam.pitch),d=Math.sin(cam.pitch);
 return (u,v,h)=>{
  const x=(u-cam.eye[0])*K,y=(v-cam.eye[1])*K,z=h-cam.eye[2],w=a*x+b*y;
  const depth=(w*c+d*z)*t;
  return [(a*y-b*x)/depth/aspect,(z*c-w*d)/depth];
 };
}


const records=[],issues=[];
const edge=r=>Math.max(...r.projected.flat().map(Math.abs));
const stats={islands:0,stations:0,species:species.length,first:0,paired:0,ready:0,manual:0,headTurns:0,border:0,orbit:0,moved:0,
 largestPitch:0,largestPan:0,largestFov:0,arrivalEdge:0,settledEdge:0,edge:0,minDepth:1,missed:0};
const secList=[0,.12,.28,.45,.517,.538,.59,.7,1.4,1.8,2.19,2.55,3.2];
const fail=(tag,why)=>issues.push([tag,why]);
for(const id of ids==='all'?Object.keys(workstations):ids.split(',')){
 stats.islands++;
 const model=DEST.build(id,{season:'summer',snow:false,furn:[],finishes:{},deco:[]});
 QA.ready(model,id);
 const site=DEST.landmark(id),floor=DEST.workroom(id).b[2];
 const room=near(model,[site.u-3,site.v-3,floor],[site.u+3,site.v+3,floor+14]);
 for(const [key,ws]of Object.entries(workstations[id])){
  stats.stations++;
  assert(room.p.length>500);
  workSamples.clear();
  castle.P.ROUTES={lesson:()=>({key})};
  const foot=W.stance(id),step=QA.surf(foot.u,foot.v,floor+1.34);
  const q={...foot,z:step.z,lv:step.lv},point=W.samplePlace(id);
  const bodyYaw=Math.atan2(point.v-foot.v,point.u-foot.u);
  for(const sp of species){
   const p=pet(sp);p.action='fp';
   workSamples.clear();
   const fp={p,q:{...q},yaw:bodyYaw+.84,pitch:-.126,bob:0,keys:new Set(),last:now=910,auto:{}};
   QA.run(fp,0);
   fp.auto=null;
   const tag=id+'/'+key+'/'+sp;
   const seed=W.benchFacing(id,{p,q},true);
   assert(W.faceBench(id,fp));
   if(fp.yaw!==seed.yaw||fp.pitch!==seed.pitch)fail(tag,'继承了转身前的眼位');
   if(Math.abs(fp.yaw-bodyYaw)>1e-6)fail(tag,'脚印方向偏离肩线');

   for(const sec of secList){
    fp.last=now=1000+sec*1000;
    if(sec===.7)W.observe(id,key);
    const {a,cam}=QA.run(fp,0);
    const phase=workPhase(Math.min(1,Math.max(0,(sec-.7)/2.617)));
    const marks=ws.contact(phase).map(([x,y,z])=>[site.u+x,site.v+y,floor+z]);
    const projected=marks.map(pt=>snap(probe(cam)(...pt)));
    const hits=marks.map(pt=>round(hit(room,cam.eye,pt)));
    if(!a.bench||a.bench.id!==id)fail(tag,'没有到达案前');
    assert(Zdist(cam.eye,a.eyeWorld)<.0001);
    const record={id,key,sp,sec,q:[q.u,q.v,q.z],bodyYaw:round(bodyYaw),yaw:round(fp.yaw),pitch:round(fp.pitch),
     target:snap([point.u,point.v,point.z]),cam:snap([cam.yaw,cam.pitch,cam.fov]),eye:snap(cam.eye),up:a.bench?.up,focus:a.focus&&snap(a.focus),
     marks:marks.map(snap),projected,hits,aimed:W.aimedAtBench(id,fp)};

    records.push(record);
    if(!record.aimed||edge(record)>=1||hits.some(d=>d<.91)||!Number.isFinite(edge(record)+cam.pitch+cam.yaw)){
      stats.missed++;
      fail(tag+'@'+sec,'落点或构图异常 '+JSON.stringify([record.aimed,record.projected,record.hits]));
    }
    if(sec===0){stats.first++;stats.arrivalEdge=Math.max(stats.arrivalEdge,edge(record));}
    if(sec===.59){
     stats.ready++;
     const s=W.benchFacing(id,fp);
     if(Math.abs(s.yaw-fp.yaw)+Math.abs(s.pitch-fp.pitch)>.001)fail(tag,'站稳后又启动第二次对准');
    }
    if(sec>=.59)stats.settledEdge=Math.max(stats.settledEdge,edge(record));
    stats.edge=Math.max(stats.edge,edge(record));stats.minDepth=Math.min(stats.minDepth,...hits);
    stats.largestPitch=Math.max(stats.largestPitch,Math.abs(cam.pitch));
    stats.largestPan=Math.max(stats.largestPan,Math.abs(Math.atan2(Math.sin(cam.yaw-fp.yaw),Math.cos(cam.yaw-fp.yaw))));
    stats.largestFov=Math.max(stats.largestFov,cam.fov);
    if(sec===2.19){
      const hand=W.grasp(id,q),eye=a.eyeWorld.slice(),held=a.frame.fore.flat().slice();
      assert(hand&&hand.r>.999&&Zdist(hand.right,marks[0])<1e-5);
      const other=QA.camera(5.4);
      if(!Number.isFinite(other.pitch+other.yaw)||fp._hero!==a||Zdist(eye,a.eyeWorld)>1e-6||
        a.frame.fore.flat().some((v,j)=>Math.abs(v-held[j])>1e-6))fail(tag,'跟随镜头改变角色');
      record.follow={cam:snap([other.yaw,other.pitch,other.fov]),eye:snap(other.eye),
        marks:marks.map(pt=>snap(probe(other)(...pt))),d:other.third};
      const orbit=QA.camera(5.4,{yaw:fp.yaw+.873,pitch:-.417});
      if(Math.abs(orbit.yaw-cam.yaw)<.19)fail(tag,'手动环绕被锁住');
      const back=QA.camera(0);
      if(Math.abs(cam.pitch-back.pitch)+Math.abs(cam.yaw-back.yaw)>.001)fail(tag,'切回第一视角时跳动');
      stats.paired++;stats.orbit++;
    }
   }
   // 保持同一时刻，验证很小的手动输入在案前也能立即改变视线。
   const before=QA.camera(0);
   fp.yaw+=.031;fp.pitch+=.032;
   const moved=QA.run(fp,0).cam;
   if(Math.abs((moved.yaw-before.yaw)-.031)>.012||Math.abs((moved.pitch-before.pitch)-.032)>.012)
     fail(tag,'小幅转头被吞掉');
   stats.manual++;
   // 在原来误回弹的两条边界前后都切实转头。使用同一时刻，隔离呼吸、抬身与时间推进。
   const yaw0=fp.yaw-.031,pitch0=fp.pitch-.032;
   for(const axis of ['pitch','yaw']){
     for(const sign of [-1,1]){
       let old,cut=0;
       for(const angle of [0,.034,.119,.146,.305,.492,.525,.54,.555,.598,.74,.805,.815,.827,.843,.912,1.035,1.1]){
         fp.yaw=yaw0+(axis==='yaw'?angle*sign:0);
         fp.pitch=Math.max(-1.3,Math.min(1.3,pitch0+(axis==='pitch'?angle*sign:0)));
         const current=QA.run(fp,0).cam;
         if(old){
           const growth=(current[axis]-old[axis])*sign;
           const jolt=Math.max(Math.abs(current.pitch-old.pitch),Math.abs(current.yaw-old.yaw));
           if(growth<-.002||jolt>2.7*(angle-cut)+.002)fail(tag,axis+' 方向反跳 '+sign+' '+angle+' '+jolt);
           if(angle-cut<.026)stats.border=Math.max(stats.border,jolt);
         }
         old=current;cut=angle;stats.headTurns++;
       }
     }
   }
   fp.pitch=pitch0;fp.yaw=yaw0;
   fp.q.u+=.65;fp.yaw+=Math.PI;
   QA.run(fp,0);
   if(W.aimedAtBench(id,fp))fail(tag,'走开后还在响应');
   stats.moved++;
  }
 }
 console.log('island',id,records.length,'issues',issues.length);
}
if(ids==='all'){assert.equal(stats.islands,14);assert.equal(stats.stations,19);}
assert.equal(records.length,stats.stations*species.length*secList.length);
if(out){
 fs.mkdirSync(out,{recursive:true});
 fs.writeFileSync(path.join(out,'frames.json'),JSON.stringify(records));
 fs.writeFileSync(path.join(out,'summary.json'),JSON.stringify({stats,issues},null,2));
}
console.log('benchView',stats);
if(issues.length){console.log(issues.slice(0,12));throw Error(issues.length+' 处异常，详见 summary.json');}
