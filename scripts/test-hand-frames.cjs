// node scripts/test-hand-frames.cjs 目录 [all|cat,fox] [采样间隔数] [动作,...]
// 在非镜头空间读取实装掌指顶点。握点重合仍可能翻掌，必须另外量虎口、指排和指垫。
'use strict';
const fs=require('node:fs'),path=require('node:path');
const [out,who='all',steps='96',list='idle,walk,run,crouch,sit,lie,jump,glide,swim,carry,sip,rod,fish,water,sow,fleece,eat,wood,art,steam,feed,wheat']=process.argv.slice(2);
const count=Number(steps);
if(!out||!(count>=12))throw Error('需要结果目录与至少 12 个采样间隔');
const {P,A,step,pet}=require('./shared-pose-fixture.cjs')(),R=P.FOLK_RIG;
const ids=who==='all'?Object.keys(P.SPECIES):who.split(',');
const {action,result}=require('./check-palm.cjs')(P,{count,species:ids.length});
function measure(id,mode){
  const p=pet(id),inspect=action(id,mode);
  const motion=mode==='walk'||mode==='run';
  // 起跳、坐卧的掌根也会随呼吸和落脚旋转，不能只抽几个静态姿态。
  const frames=count;
  const fp={p,q:{u:19,v:18,lv:1,z:0},yaw:0,pitch:-.122,keys:new Set()};
  for(let tick=0;tick<=frames;tick++){
    const u=tick/frames,t=.67+u*(mode==='swim'?2*Math.PI/3.853:1.36);
    let a;
    if(motion){
      fp.q.u=19+u*R.measure(p).scale*3.632/(2.83/1.155);
      a=A.make(fp,{t,dt:1.36/frames,kind:'hand',action:'hand',walk:mode==='walk'?.94:1.4,ph:u*6.283,
        moving:true,walking:true,dur:0,el:0},null,{swimEye:.75});
    }else a=step(id,mode==='jump'?'idle':mode,t,u,{p,...(mode==='jump'?{air:true}:{})}).a;
    inspect(a,tick,frames);
  }
}
for(const id of ids)for(const mode of list.split(','))measure(id,mode);
fs.mkdirSync(out,{recursive:true});
fs.writeFileSync(path.join(out,'hands.json'),JSON.stringify(result,null,2));
console.log(result.species,result.frames,result.hands,result.digits);
for(const [key,q] of Object.entries(result.summary))console.log(key,q.n,q.min.toFixed(6),q.max.toFixed(6),q.low,q.high,result.failed[key]?.n||'ok');
if(Object.keys(result.failed).length)process.exitCode=1;
