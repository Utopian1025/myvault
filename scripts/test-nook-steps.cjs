// node scripts/test-nook-steps.cjs OUT [--survey]
// 只安放一次，沿凸窗门槛中线从里面的大房间按住前进，再自然刹停。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {runPlaytest}=require('./playtest-browser.cjs');
function crossSill({id,across=0,reach=1.67,hz=60,back=false}){
  const I=PP.isle,F=PP.FORT,D=I.fpDebug,f=I.fpState(),r=F.RM[id];
  const x=r.r[0],mid=(r.r[1]+r.r[3])*.5,yaw=r.rot||0,z=F.Z[r.lv];
  // 书房的凳面前缘距门 1.8 格，玩家的实际站点在它前方。用正式写字落脚点，
  // 不把角色撞上椅子的正常拦截记成门堵住，也不为让测试通过而让凳子失去碰撞。
  const prop=D.hotFromId(110+Number(id.slice(3)))?.pr;
  if(prop?.activity==='desk'){
    const [a,b]=F.toW(r,x,mid);
    reach=(prop.at[0]-a)*Math.cos(yaw)+(prop.at[1]-b)*Math.sin(yaw);
    if(!(reach>.65&&reach<1.24))throw Error('书房站点移位 '+reach);
  }
  const point=d=>F.toW(r,d+x,mid+across);
  const [u,v]=point(-1.13);
  const key=(down,back=false)=>window.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code:back?'KeyS':'KeyW',key:back?'s':'w',cancelable:true}));
  const at=()=>(f.q.u-u)*Math.cos(yaw)+(f.q.v-v)*Math.sin(yaw)-1.13;
  const row={id,across,reach,hz,yaw,steps:0,peak:0,closest:-1.13,drift:0};
  const floor=D.surf(u,v,z+1.61);
  if(!isFinite(floor.z)||Math.abs(floor.z-z)>.32||D.blocked(u,v,floor.z))return {...row,issue:'门外阻挡',floor:floor.z};
  f.keys.clear();
  Object.assign(f.q,{u,v,z:floor.z,lv:r.lv});
  Object.assign(f,{camZ:z,eyeH:6.55,yaw,pitch:0,_cam:null,_hero:null,safe:{...f.q},okUV:[u,v,z],stuckT:0,lastP:null,
    vz:0,air:false,auto:null,aim:null,swim:false,under:false,crouch:false,crouchT:false,glide:false,pose:null});
  const tick=()=>{
    const before=at();
    D.tick(1/hz);
    if(f._err)throw Error(String(f._err));
    row.steps++;
    row.peak=Math.max(row.peak,Math.abs(f.q.z-z));
    row.closest=Math.max(row.closest,at());
    row.drift=Math.max(row.drift,Math.abs((f.q.u-u)*Math.sin(yaw)-(f.q.v-v)*Math.cos(yaw)));
    row.jump=Math.max(row.jump||0,Math.abs(at()-before));
  };
  for(let i=0;i<hz*.28;i++)tick();
  row.start=at();
  key(true);
  try{
    const maxFrames=Math.ceil(((reach+1.13)/PP.GROUND_STEP.walk+.64)*hz);
    for(let i=0;i<maxFrames&&at()<reach;i++)tick();
  }finally{key(false);}
  for(let i=0;i<hz*.48;i++)tick();
  row.end=at();
  row.stop=[f.q.u,f.q.v,f.q.z];
  row.range=D.fpRange(D.hotFromId(F.SW_PK+F.ROOMS.indexOf(r)))||false;
  if(back){
    key(true,true);
    try{
      const maxFrames=Math.ceil(((reach+1.13)/PP.GROUND_STEP.walk+.95)*hz);
      for(let i=0;i<maxFrames&&at()>-1.08;i++)tick();
    }finally{key(false,true);}
    for(let i=0;i<hz*.42;i++)tick();
    row.return=at();
  }
  if(row.end<reach-.18)row.issue='没到达预期站位';
  else if(row.return>-.875)row.issue='离开受阻';
  else if(row.peak>.26||row.jump>5/hz)row.issue='爬上家具或跳位';
  else if(row.range)row.issue='开关够不到';
  return row;
}
async function test(page){
  const out=process.argv[2],survey=process.argv.includes('--survey'),rows=[];
  fs.mkdirSync(out,{recursive:true});
  await page.evaluate(()=>{
    window.requestAnimationFrame=()=>0;PP.g3.draw=()=>null;
    Object.assign(PP.G.save.settings,{fpMouse:false,fpSpeed:1});
    PP.setView('isle');PP.isle.sync();PP.isle.fpStart();PP.isle.fpDebug.cpu();
  });
  for(let i=0;i<12;i++)for(const across of [0,-.26,.26])for(const hz of [30,60]){
    const q=await page.evaluate(crossSill,{id:'hut'+i,across,hz,back:true});rows.push(q);
    if(q.issue)console.log('问题',q.id,across,hz,q.issue,q.end,q.peak);
  }
  fs.writeFileSync(path.join(out,'steps.json'),JSON.stringify(rows,null,2));
  const issues=rows.filter(r=>r.issue);
  if(!survey)assert.deepEqual(issues,[],'门槛、脚下或开关够取有问题');
  return {paths:rows.length,errors:issues.length};
}
module.exports={crossSill};
if(require.main===module)runPlaytest(test).catch(e=>{console.error(e);process.exitCode=1;});
