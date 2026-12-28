// node scripts/test-town-veil.cjs [证据目录]
// 从法线、斜切面以及人员常驻工位中穿过。复测以实际提交的全身、工具和相机为准。
const fs=require('fs'),vm=require('vm'),path=require('path');
let now=+new Date(2026,6,11,10,25);
class Clock extends Date{static now(){return now;}}
const ctx=vm.createContext({window:{},Math,performance,console,Date:Clock}),P=require('./load-landscapes.cjs')(ctx);
vm.runInContext(fs.readFileSync(path.resolve(__dirname,'../renderer/js/townLife.js'),'utf8'),ctx);
const L=P.TOWNLIFE;

const assert=require('node:assert/strict'),out=process.argv[2];
const report={cases:[],frames:0,near:0,fade:0,distant:0,maxStep:0,maxShift:0,verdict:[]};
function issue(reason,p,r){
  report.errors=(report.errors||0)+1;
  if(report.verdict.length<6)report.verdict.push({reason,pk:p.pk,world:p.world,...r});
}
// 只排除不会向这次测量提交衣帽顶点的背景街景。其他人仍照常上岗与让路。
const submit=P.METRO3D.resident;
P.CRAFTYARDS.field=P.CRAFTYARDS.port=()=>{};
if(P.WINDOWSILLS)P.WINDOWSILLS.sleepers=()=>{};
for(const p of L.list){
  const time=p.pk===7555?108:33.6+p.pk%11,world=p.world;
  now=+new Date(2026,6,11,Math.max(10,p.start),25);
  const a=L.actors(world,time,now,null).find(a=>a.pk===p.pk);
  assert(a,'未在值班点找到人员 '+p.id);
  const player=p.pk===7555?{u:20.7,v:29.75,z:.75}:{u:a.u-7.2,v:a.v-.5,z:a.z};
  const b=L.actors(world,time,now,player).find(a=>a.pk===p.pk);
  P.METRO3D.resident=(m,o,s)=>s.pk===p.pk?submit(m,o,s):false;
  const item={pk:p.pk,world,player,staff:[b.u,b.v,b.z],mesh:0,near:0,fade:0,maxStep:0};
  report.cases.push(item);
  let camera={},eye,closest;
  function scan(template,points,normals,pk){
    assert.equal(pk,p.pk*32);
    item.mesh=Math.max(item.mesh,template.P.length/3);
    for(let i=0;i<template.P.length;i+=3){
      const x=eye[0]-points[i],y=eye[1]-points[i+1],z=.408*(eye[2]-points[i+2]);
      closest=Math.min(closest,x*x+y*y+z*z);
    }
    return true;
  }
  const dx=.10;
  for(const [angle,height] of [[b.yaw,5.1],[b.yaw+1.19,2.77],[b.yaw-1.51,6.3]]){
    let prior=null;
    for(let i=-36;i<=36;i++){
      const d=i*dx;
      eye=camera.eye=[b.u+d*Math.cos(angle),b.v+d*Math.sin(angle),b.z+height];
      closest=Infinity;
      const m=new P.g3.Mesh();m.capturePet=scan;
      L.show(m,world,{player,t:time,wildCam:camera});
      assert(m.capturePet===scan);
      assert(Number.isFinite(closest));
      const people=L.visible(world),q=people.find(q=>q.pk===p.pk);
      const shift=Math.hypot(q.u-b.u,q.v-b.v,q.z-b.z,q.yaw-b.yaw);
      report.maxShift=Math.max(report.maxShift,shift);
      const v=camera.townVeil;
      const f=v&&v[0]===p.pk?v[1]:v&&v[2]===p.pk?v[3]:0;
      const step=prior==null?0:Math.abs(f-prior);
      item.maxStep=Math.max(item.maxStep,step);
      report.maxStep=Math.max(report.maxStep,step);
      report.frames++;closest=Math.sqrt(closest);
      if(closest<.32){
        report.near++;item.near++;
        if(f!==1)issue('顶点碰镜头时仍可见',p,{eye,closest,f});
      }
      if(f>0&&f<1){report.fade++;item.fade++;}
      if(Math.abs(d)>=3.4){
        report.distant++;
        if(f)issue('远离后未还原',p,{eye,closest,f});
      }
      if(!Number.isFinite(f)||f<0||f>1||step>1.501*dx/.351)issue('淡出不平滑',p,{eye,closest,f,prior,step});
      prior=f;
    }
  }
  if(!item.near||!item.fade)issue('未实际经过',p,item);
  // 兼容没有实例池时的普通 CPU 提交。下一帧离开，上一帧淡出值也得撤掉。
  camera.eye=[b.u,b.v,b.z+4.8];
  const direct=new P.g3.Mesh();
  L.show(direct,world,{player,t:time,wildCam:camera});
  assert(direct.m.some(v=>Math.floor(v/32)===p.pk));
  assert.equal(camera.townVeil?.[1],1);
  camera.eye=null;
  L.show(new P.g3.Mesh(),world,{player,t:time,wildCam:camera});
  assert.equal(camera.townVeil,null);
}
if(out){
  fs.mkdirSync(out,{recursive:true});
  fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));
}
console.log({...report,cases:report.cases.length});
assert.equal(report.cases.length,18);
assert.equal(report.maxShift,0);
assert.equal(report.verdict.length,0);
