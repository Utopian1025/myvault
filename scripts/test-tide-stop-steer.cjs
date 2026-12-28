// node scripts/test-tide-stop-steer.cjs [--dense]
// 用实际拖动、方向键与 WASD 控制逻辑走同一条路。程序驱动，不启动游戏，也不接触玩家存档。
'use strict';
const assert=require('node:assert/strict');
require('node:os').setPriority(16);
const {ctx,P,pet,load}=require('./shared-pose-fixture.cjs')();
for(const mod of ['airways','tideway','tideStop','tideCar','tideRide','tideView','tideTrip'])load(mod);
const {TIDEWAY:T,TIDE_RIDE:R,TIDE_CAR:C,TIDE_VIEW:V}=P;
ctx.document={hidden:false};P.save={soon(){}};
// 此处只核对按键、角色与镜头。地图、实景线程和显卡在持久化测试和实机图集中分别验证。
for(const s of P.AIRWAYS.all)P.AIRWAYS.shells.set(s,{});
const {hypot,atan2,PI,abs,max}=Math;
const turn=v=>atan2(Math.sin(v),Math.cos(v));
const p=pet('cat');p.action='fp';
const dense=process.argv.includes('--dense');
const angles=[-3.13,-2.532,-1.653,-.983,-.074,.03,.892,1.75,2.61,3.12];
const log={directions:0,full:0,door:0,turns:0,restored:0,looped:0,returnError:0,spots:{},worst:0,largest:0,speed:0,
 boarding:0,boardYaw:0,boardShift:0,boardRate:0,events:0,cases:[]};
function record(issue,raw){
  log.events++;
  if(log.cases.length<12)log.cases.push({issue,...raw});
}
function lens(f){
  const base=R.frame(f);
  const pose=C.pose(p,{...base,t:f.time,yaw:f.yaw,pitch:f.pitch,lookYaw:f.lookYaw||0,
    distance:f.distance,speed:f.speed,seat:f.seat,bench:R.sitting(f),sit:f.sit});
  f.global=V.lens(f,pose,base,1.32);
  return f.global;
}
function controls(rail){
  const fp={p,keys:new Set(),rail};
  return P.TIDE_TRIP.create({fp:()=>fp,id:()=>rail.st.id,hold:()=>false,local:()=>({ready:true}),tools(){},arrive(){}});
}
function replay(f,view){
 const copy=R.restore(JSON.parse(JSON.stringify(R.save(f))));
 assert(copy,'门前转身读档应能恢复');
 const reset=lens(copy),shift=hypot(...view.eye.map((v,j)=>(v-reset.eye[j])/(j===2?T.K:1)));
 const delta=hypot(shift,turn(view.yaw-reset.yaw),view.pitch-reset.pitch);
 log.returnError=max(log.returnError,delta);log.restored++;
 if(delta>1e-5)record('续接',{key:f.st.key,x:f.x,y:f.y,delta});
 return copy;
}
// 在离门不同距离回头再选择上车，控制角色转回门内的角速度。
function board(q,label){
 if(!['door','front','platform'].includes(label))return;
 const cases=angles.map(a=>[60,a,null]);
 if(dense&&label!=='platform')for(const hz of [15,30,60,90])for(const pitch of [-1.37,-.183,.46])
   for(const a of [-3.112,-1.98,.012,2.3,3.137])cases.push([hz,a,pitch]);
 for(const [hz,angle,pitch] of cases){
   const f={...q,hoist:{...q.hoist}},api=controls(f);
   lens(f);api.look(angle,pitch==null?.054:pitch-f.global.pitch);
   let prev=lens(f),largest=0,speed=0;
   api.press('KeyE');api.up('KeyE');
   for(let i=0;i<3*hz&&!R.inside(f);i++){
     api.step(1/hz);
     const pos=lens(f),d=hypot(...pos.eye.map((v,j)=>(v-prev.eye[j])/(j===2?T.K:1)));
     largest=max(largest,d);
     speed=max(speed,hypot(turn(pos.yaw-prev.yaw),pos.pitch-prev.pitch));
     if(dense&&f.y>3.41&&f.y<4.15)replay(f,pos);
     prev=pos;
   }
   if(!R.inside(f)||speed*hz>5.4||largest*hz>14)record('入门',{key:f.st.key,label,hz,angle,pitch,speed,largest});
   log.boarding++;log.boardRate=max(log.boardRate,speed*hz);
   log.boardYaw=max(log.boardYaw,speed);log.boardShift=max(log.boardShift,largest);
 }
}
function tap(q,label){
 const key=q.st.key;
 for(const angle of angles){
   for(const [button,bias] of [['KeyW',0],['KeyS',PI],['KeyA',-PI/2],['KeyD',PI/2]]){
     const f={...q,hoist:{...q.hoist}},api=controls(f),x=f.x,y=f.y;
     const start=lens(f);
     api.look(angle,.054);
     const base=R.frame(f).base,view=lens(f);
     api.press(button);api.step(1/60);api.up(button);
     const dx=f.x-x,dy=f.y-y,d=hypot(dx,dy);
     const gap=abs(turn(atan2(dy,dx)-(view.yaw-base.yaw+bias)));
     const err={key,label,x,y,angle,button,d,gap,yaw:view.yaw,first:start.yaw};
     if(d<.05-1e-4||gap>.074)record('方向',err);
     log.directions++;if(y<4.21)log.door++;else log.full++;
     log.worst=max(log.worst,gap);
   }
 }
}
function sweep(q,label){
 const f={...q,hoist:{...q.hoist}},api=controls(f);
 let prev=lens(f);
 for(const k of ['ArrowLeft','ArrowRight']){
   api.press(k);
   for(let i=0;i<(label==='door'?786:248);i++){
     api.step(1/60);
     const view=lens(f),d=hypot(...view.eye.map((v,j)=>(v-prev.eye[j])/(j===2?T.K:1)));
     const gap=abs(turn(view.yaw-prev.yaw));
     log.largest=max(log.largest,d);log.speed=max(log.speed,gap);
     if(d>.75||gap>.15)record('急转',{key:f.st.key,label,k,i,y:f.y,x:f.x,d,gap,yaw:view.yaw,first:prev.yaw});
     if(i%117===6||i===121||i===124){
       const copy=replay(f,view);
       if(i>=492&&label==='door'){
         log.looped++;
         if(abs(copy.quayArc)>PI+.001)record('重复转身',{key:f.st.key,k,i,angle:copy.quayArc});
       }
     }
     prev=view;log.turns++;
   }
   api.up(k);
 }
}
for(const st of T.stops){
 const state=R.start(st);state.view='chase';
 const at=(label,goal)=>{
   for(let i=0;i<3600&&!goal();i++)R.step(state,1/30);
   assert(goal(),'未到达 '+label);log.spots[label]=(log.spots[label]||0)+1;
   R.use(state,'cancel');tap(state,label);sweep(state,label);board(state,label);R.use(state,'use');
 };
 at('bridge',()=>state.y<=T.BRINK+st.length*.53);
 at('arch',()=>state.y<=T.BRINK+2.19);
 at('platform',()=>state.y<=6.711);
 at('front',()=>state.y<=4.408);
 at('door',()=>state.y<=3.941);
}
console.log(JSON.stringify(log,(k,v)=>typeof v==='number'?+v.toFixed(6):v));
assert.equal(log.directions,T.stops.length*200);
assert.equal(log.boarding,T.stops.length*(dense?150:30));
assert(log.looped>0&&log.restored>0);
assert.equal(log.events,0);
