// node scripts/test-airways.cjs [证据目录] [home|all|manual]
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {A,N}=require('./inspect-airways.cjs')();
const folder=process.argv[2],mode=process.argv[3]||'all';
const data={routes:[],failures:[],checks:0};
const save=()=>{if(folder){fs.mkdirSync(folder,{recursive:true});fs.writeFileSync(path.join(folder,'routes.json'),JSON.stringify(data,null,2));}};
require('node:os').setPriority(14);
const index=new Set();
for(const s of A.all){
  assert(!index.has(s.key));index.add(s.key);
  const info=A.shells.get(s);
  assert(info.faces.length>6400&&info.faces.every(i=>i<info.nodes.length/12));
  for(const q of A.all)if(s!==q)assert(Math.hypot(q.x-s.x,q.y-s.y)>s.radius+q.radius+56);
  const local=A.toLocal(s,...s.port);
  assert(Math.hypot(local[0]-s.launch.u,local[1]-s.launch.v,local[2]-s.launch.z)<1e-6);
}
assert.equal(index.size,19);
function route(a,b,exercise=false){
  let f=N.start(a,b),back=false;
  const direct=A.course(a.port,b).d;
  let peak=0,over=0,steered=false,control=false,paused=0,halt=0;
  const phases=[];
  for(let j=0;j<1030&&f.phase!=='arrived';j++){
    const prev=[f.x,f.y,f.z],before=f.phase;
    const step=[.12,.1,.08,.06,.115,.097][j%6];
    const option={wind:(j%23)/23,ready:!exercise||f.phase!=='fly'||A.course(prev,b).d>.7||++halt>11};
    if(f.phase!==phases.at(-1)){
      phases.push(f.phase);
      const after=N.restore(JSON.parse(JSON.stringify(N.snapshot(f))));
      if(!after)return '读档失败 '+f.phase;
      f=after;
    }
    let input={};
    if(exercise&&f.phase==='fly'&&f.airtime>1.15&&f.airtime<2.458){
      input={throttle:1,steer:.88,climb:.338,boost:true};
      control=true;
    }else if(control&&!steered){
      if(f.auto||!N.command(f,b))return '接管失败';
      steered=true;
    }
    N.step(f,step,input,option);data.checks++;
    if(!option.ready&&f.phase==='land')return '提前落地';
    if(f.phase==='fly'&&before==='fly'){
      const {floor,roof}=N.airspace(f.x,f.y,f.z);
      if(f.z<floor-1e-3||f.z>roof+1e-3)return '穿模';
      if(!f.auto)back=true;
      if(f.warning&&f.warning.startsWith('靠近'))paused++;
    }
    peak=Math.max(peak,Math.hypot(f.x-prev[0],f.y-prev[1])/step);
    over=Math.max(over,Math.abs(f.z-prev[2])/step);
    if(![f.x,f.y,f.z,f.roll,f.yaw,f.pitch,f.speed,f.vz].every(Number.isFinite))return '坐标不是有限值';
    if(peak>34.1||over>41.1)return '位置不连贯 '+peak+' '+over;
  }
  if(f.phase!=='arrived')return '未靠岸 '+JSON.stringify(f);
  if(Math.hypot(...b.port.map((p,i)=>p-N.shipAt(f)[i]))>.005)return '泊位错位';
  if(exercise&&(!back||!steered||!paused))return '没有手动转向或未等装入 '+[back,steered,paused];
  if(f.range+.005<direct)return '途中跳转';
  if(phases.join()!=='board,rise,fly,land,leave')return '阶段缺失';
  data.routes.push({from:a.key,to:b.key,exercise,range:+f.range.toFixed(2),direct:+direct.toFixed(2),seconds:+f.t.toFixed(3),
    peak:+peak.toFixed(3),vertical:+over.toFixed(3),stops:paused});
}
const run=(a,b,test=false)=>{const failure=route(a,b,test);if(failure)data.failures.push({from:a.key,to:b.key,test,failure});};
for(const a of A.all){
  if(mode!=='manual')for(const b of A.all)if(a!==b&&(mode==='all'||!a.id||!b.id))run(a,b);
  if(mode!=='home'&&a.id)run(A.get(),a,true);
  save();
}
console.log({routes:data.routes.length,failed:data.failures.length,checks:data.checks,max:Math.max(...data.routes.map(x=>x.seconds)),errors:data.failures.slice(0,3)});
if(data.failures.length)process.exitCode=1;
