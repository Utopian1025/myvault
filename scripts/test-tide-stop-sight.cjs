// node scripts/test-tide-stop-sight.cjs [--actor=cat] [--stations=home,sea] [--lod] [--motion|--spin|--grid]
// 按真实双眼、肩后位置采样，逐面检查人物与镜头之间有没有不透明实物。
// --motion 默认跟随和鼠标接手，--spin 每次转动两度，--grid 在墙、柱与桥边采样可走站位。
'use strict';
require('node:os').setPriority(16);
const assert=require('node:assert/strict');
const {box,tree,query}=require('./nearby-triangles.cjs');
const {P,M,pet,load}=require('./shared-pose-fixture.cjs')();
for(const name of ['tideCar','airways','tideway','tideStop','tideBridge','tideRide','tideView'])load(name);
const {TIDEWAY:T,TIDE_RIDE:R,TIDE_CAR:C,TIDE_VIEW:V,TIDESTOP:S}=P;
const option=k=>process.argv.find(q=>q.startsWith('--'+k+'='))?.split('=')[1];
const motion=process.argv.includes('--motion'),lod=process.argv.includes('--lod')?1:0,actor=option('actor')||'cat';
const spin=process.argv.includes('--spin'),grid=process.argv.includes('--grid');
const {PI,hypot}=Math,fix=x=>+x.toFixed(3),kind=Object.fromEntries(Object.entries(M.MAT).map(([a,b])=>[b,a]));
const angles=[null,0,.14,-.14,.43,-.43,.84,-.84,1.566,-1.566,2.133,-2.133,PI];
const sweep=Array.from({length:181},(_,j)=>j*PI/90);
const turns=motion?[[null,null]]:spin?[[null,null],...[-.198,-.634,-1.27,.46].flatMap(p=>sweep.map(a=>[a,p]))]:
  angles.flatMap(a=>a==null?[[a,null]]:[-.198,-.634,-1.027,-1.37,.054,.46].map(p=>[a,p]));
const arc=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
const move=(a,b)=>hypot(a[0]-b[0],a[1]-b[1],(a[2]-b[2])/T.K);
function mount(mesh,label){
 const {p,m}=mesh,faces=[];
 for(let i=0;i<p.length;i+=9){
   if((m[i/3]&31)===M.MAT.glass)continue;
   const t=box(p.slice(i,i+3),p.slice(i+3,i+6),p.slice(i+6,i+9));
   t.key=[label,kind[m[i/3]&31],i/9];faces.push(t);
 }
 return tree(faces);
}
const log={actor,lod,motion,largest:0,steps:0,poses:0,pupil:0,views:0,third:0,clear:0,obscured:0,default:0,parts:{},cases:[]};
if(motion)Object.assign(log,{grabs:0,reach:0,wobble:0});
if(spin)Object.assign(log,{spins:0,wobble:0});
if(grid)log.stances=0;
for(const id of (option("stations")||'home,brook,metro,beach,sea,lake').split(',')){
 const st=T.stop(id),{height,side}=st,o={height,side,lod};
 const pier=mount(S.mesh(id,o),'pier'),span=mount(P.TIDE_BRIDGE.make(st,o),'bridge');
 const upper=st.flat?null:mount(S.cage(id,{...o,z:height,topOpen:1,bottomOpen:0}),'upper');
 const lower=st.flat?null:mount(S.cage(id,{...o,z:T.FLOOR,topOpen:0,bottomOpen:1}),'lower');
 const p=pet(actor);p.action='fp';
 const state=R.start(st);
 const local=([x,y,z])=>[...T.local(st,x,y),z-st.z];
 let previous=null;
 function sample(f){
   if(R.inside(f)||f.hoist.to&&!motion)return;
   if(spin&&log.steps%9&&!(f.bench>=0&&f.sit===1))return;
   const foot=R.frame(f),p0=C.pose(p,{t:f.time,x:foot.x,y:foot.y,z:foot.z,yaw:f.yaw,pitch:f.pitch,lookYaw:0,speed:f.speed,distance:f.distance,seat:f.seat,bench:R.sitting(f),sit:f.sit});
   const target=local(V.where(foot.base,p0.focus));
   const lens=v=>V.lens(f,p0,foot,1.32,v);
   f.view='eyes';
   const eye=lens({still:true}),pupil=V.where(foot.base,p0.eyes);
   if(hypot(...pupil.map((v,i)=>v-eye.eye[i]))>1e-6)log.pupil++;
   log.poses++;
   f.view='chase';
   for(const [dir,pitch] of turns){
     f.chase=dir===null?undefined:p0.look+dir;
     f.elevation=pitch??undefined;
     const camera=lens({});log.views++;
     if(motion){
       const e=camera.eye;
       if(previous){
         const d=move(e,previous);
         if(d>log.largest){log.largest=fix(d);log.transition=[id,fix(f.x),fix(f.y),fix(f.time)];}
       }
       previous=e;
       if(camera.third>.01){
         // 接手从刚拍下的方向开始。检验第一次微拖不重置臂长、不重复乘收拢权重。
         f.chase=camera.yaw-foot.base.yaw+.0005;
         f.elevation=Math.max(-1.37,Math.min(.46,camera.pitch+.0001));
         const taken=lens({});
         delete f.chase;delete f.elevation;
         const drift=move(e,taken.eye);
         if(drift>log.reach){log.reach=fix(drift);log.drag=[id,fix(f.x),fix(f.y),fix(f.time)];}
         log.wobble=Math.max(log.wobble,fix(hypot(arc(camera.yaw,taken.yaw),taken.pitch-camera.pitch)));
         log.grabs++;
       }
     }else if(spin&&dir!=null){
       if(dir>0){
         const d=move(camera.eye,previous.eye);
         const angle=hypot(arc(camera.yaw,previous.yaw),camera.pitch-previous.pitch);
         if(d>log.largest){log.largest=fix(d);log.transition=[id,fix(f.x),fix(f.y),fix(dir),pitch];}
         log.wobble=Math.max(log.wobble,fix(angle));log.spins++;
       }
       previous=camera;
     }
     if(camera.third<.01)continue;
     if(dir===null)log.third++;
     const A=local(camera.eye),ray=box(A,target,A);
     let closest=null,d=Infinity;
     const look=t=>{const dist=hypot(t.a[0]-A[0],t.a[1]-A[1],(t.a[2]-A[2])/T.K);if(dist<d){d=dist;closest=t}};
     for(const root of [pier,span,f.hoist.topOpen?upper:lower])if(root)query(root,ray,look);
     if(!closest){log.clear++;continue}
     log.obscured++;
     if(dir===null)log.default++;
     const group=[id,R.station(f),closest.key[0],dir===null?'default':pitch].join('/');
     log.parts[group]=(log.parts[group]||0)+1;
     if(log.parts[group]===1)log.cases.push({group,dir:dir&&fix(dir),x:fix(f.x),y:fix(f.y),A:A.map(fix),B:target.map(fix),face:closest.key});
   }
   delete f.chase;delete f.elevation;delete f.view;
 }
 function until(goal){
   for(let i=0;i<2000&&!goal();i++){
    R.step(state,motion?1/30:.08);log.steps++;
    if(!grid&&(motion||i%2===0))sample(state);
   }
   assert(goal(),id+' 未抵达');
 }
 if(grid){
   // 不在空间中盲放镜头。脚点须通过寻路使用的同一个检查，双眼和身高取自该物种。
   const points=(X,Y)=>{
     for(const x of X)for(const y of Y){
       if(!R.stand(state,x,y))continue;
       const yaw=(Math.round(6*x+4*y)%3-1)*PI*.36;
       sample({...state,x,y,yaw});log.stances++;
     }
   };
   const arc=[.104,.494,1.316,2.3,3.495,3.81,4.45,.493*st.length,st.length-2.58,st.length-1.715];
   points([-.963,-.576,0,.947],arc.map(d=>T.BRINK+st.length-d));
   until(()=>R.station(state)==='platform'&&state.y<7);
   points([-10.997,-10.38,-9.67,-8.539,-7.613,-6.584,-5.59,-4.021,-3.377,-2.618,-1.976,-1.204,
     0,1.013,1.76,2.212,3.184,4.57,5.69,6.854,8.935,9.899,10.79,11],
     [3.9,4.44,5.535,5.735,6.43,6.947,7.041,7.833,8.858,9.025,9.746]);
   continue;
 }
 until(()=>R.station(state)==='platform');R.use(state,'bench');until(()=>state.bench===0&&state.sit===1);
 R.use(state,'swap');until(()=>state.bench===1&&state.sit===1);
 R.use(state,'return');until(()=>state.returned);
}
console.log(JSON.stringify(log));
assert.equal(log.pupil,0,'眼位与实际角色不一致');
assert(log.third>log.poses*.23&&log.clear>0,'不能始终退回眼位');
assert.equal(log.obscured,0,'跟随镜头与角色之间有遮挡');
if(motion){
  assert(log.largest<.956,'镜头瞬跳超过单步距离');
  assert(log.grabs>0&&log.reach<.114&&log.wobble<.02,'鼠标第一次拖动导致镜头跳开');
}
if(spin)assert(log.spins>0&&log.largest<.722&&log.wobble<.05,'转动时镜头骤退或突然反向');
