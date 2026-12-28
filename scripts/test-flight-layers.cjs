// node scripts/test-flight-layers.cjs out [home|all] [fps]
// 仅模拟后台造岛与显卡上传的完成时机。实际航行、预热请求、局部坐标、镜头和绘制列表来自客户端。
// 此检查不等于光栅实拍，另用 test-skiff-cabin.cjs 与 test-sky-flight.cjs。
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict');
const {A,N}=require('./inspect-airways.cjs')();
const [out,range='home',rate='30']=process.argv.slice(2);
const empty=()=>{},P={AIRWAYS:A,SAILING:N,G:{save:{settings:{}}},ui:{toast:empty},save:{soon:empty},
  g3:{upload:()=>({plane:1}),release:empty,draw:(models,o)=>{view={models,o};return true;}},
  env:{get:()=>({fx:{wind:.22}})},AIR_CHART:{helm:empty},
  SKIFF3D:{build:(hero,{u,v,z})=>({mesh:{},eyes:[u,v,z+8],focus:[u,v,z+4]})}};
vm.runInNewContext(fs.readFileSync(path.resolve(__dirname,'../renderer/js/aeronaut.js'),'utf8'),{window:{PP:P},document:{hidden:false},performance});
const ctx={save:empty,beginPath:empty,rect:empty,clip:empty,drawImage:empty,translate:empty,restore:empty};
const data={frames:0,tries:0,routes:[],errors:[]},size={vx0:0,vy0:0,vw:1008,vh:612};
const dt=1/Number(rate);
const angle=a=>Math.atan2(Math.sin(a),Math.cos(a));
let view;
function check(a,b,delay=2.4){
  const f=N.start(a,b),fp={voyage:f,p:{anim:'idle'},keys:new Set()};
  const order=[],draws=[],res={a:a.key,b:b.key,delay,order,draws,turn:0,unaligned:0,dither:0,overflight:0,alphaStep:0,steps:0};
  let staged=null,ready=0,arrived=false,prevYaw,prevKey,prevDetail;
  const h={id:()=>a.id,fp:()=>fp,scale:()=>1,tools:empty,busy:()=>false,light:()=>({}),hold:()=>false,
    arrive:s=>{assert.equal(s,b);arrived=true;},
    local(s){
      data.tries++;
      if(s===a)return {key:s.key,gpu:a.key,ready:true};
      if(s!==b)throw Error('途中抢占 '+s.key);
      if(s!==staged){staged=s;ready=f.t+delay;order.push(s.key);}
      return {key:s.key,gpu:f.t>=ready?s.key:null,ready:f.t>=ready+.08};
    }};
  const helm=P.AERONAUT.create(h);
  for(let j=0;j<110/dt;j++){
    helm.step(dt);
    if(arrived)break;
    helm.paint(ctx,size,f.t,dt);data.frames++;res.steps++;
    const {models,o}=view,cam=f.camera;
    assert(models.at(-1).plane&&o.arch.ship===models.at(-1),'飞行器没有独立于外层交接');
    assert([...cam.eye,cam.yaw,cam.pitch,cam.fov,f.detail].every(Number.isFinite));
    assert(Math.abs(f.detail+o.arch.shell-1)<.00001,'远近层覆盖不互补');
    if(f.full){
      if(![a.key,b.key].includes(f.island)||models[0]!==f.island)throw Error('绘制了错误岛屿');
      if(draws.at(-1)!==f.island)draws.push(f.island);
      if(o.arch.shell>.002)res.dither++;
    }else if(![a.key,b.key].includes(f.island))res.overflight++;
    if(prevKey){
      const shift=prevKey===f.island?Math.abs(f.detail-prevDetail):Math.max(f.detail,prevDetail);
      res.alphaStep=Math.max(res.alphaStep,shift);
      const turn=Math.abs(angle(cam.yaw-prevYaw));
      if(turn>res.turn){res.turn=turn;res.where=[f.phase,+f.tm.toFixed(2)];}
    }
    if(f.phase==='land'||f.phase==='leave'){
      if(!f.full||f.detail<.999)throw Error('落地时没有实体');
      const mis=Math.abs(angle(cam.yaw-b.berth.yaw));
      res.unaligned=Math.max(res.unaligned,mis);
    }
    prevYaw=cam.yaw;prevKey=f.island;prevDetail=f.detail;
  }
  if(!arrived)throw Error('未落地');
  if(draws.at(-1)!==b.key||order.length!==1||res.dither<2)throw Error('未预热或跳变');
  if(res.unaligned>.47)throw Error('靠泊镜头没有看岸 '+res.unaligned);
  if(res.alphaStep>Math.min(.62,dt*5.2))throw Error('远近交接过快 '+res.alphaStep);
  data.routes.push(res);
}
require('node:os').setPriority(13);
for(const a of A.all)for(const b of A.all)if(a!==b&&(range==='all'||a.key==='home'||b.key==='home')){
  try{check(a,b);}catch(e){data.errors.push([a.key,b.key,e.message]);}
}
if(out){
  fs.mkdirSync(out,{recursive:true});
  fs.writeFileSync(path.join(out,'route-layers.json'),JSON.stringify(data,null,2));
}
const peak=k=>Math.max(...data.routes.map(q=>q[k]));
console.log({routes:data.routes.length,frames:data.frames,through:data.routes.filter(r=>r.overflight).length,turn:peak('turn'),alpha:peak('alphaStep'),align:peak('unaligned'),bad:data.errors.length,first:data.errors.slice(0,4)});
if(data.errors.length)process.exitCode=1;
