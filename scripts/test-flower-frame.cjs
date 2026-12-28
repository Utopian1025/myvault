// node scripts/test-flower-frame.cjs all OUT [--full] [--dense]
// 复用真实工位和正式相机。固定窗口宽高比，量取第一人称接触、收放和退夹的构图。
// 遮挡、准星及第三人称仍走 test-hearth-play 的完整场景。
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {press,modes,kit:{P,ctx}}=require('./test-flower-contact.cjs'),K=2.83/1.155;
const text=fs.readFileSync(path.join(__dirname,'../renderer/js/island.js'),'utf8');
const shot=vm.runInContext('(()=>{const ZK3=2.83/1.155,U={clamp:(x,a,b)=>Math.max(a,Math.min(b,x))},liftEase=t=>t*t*(3-2*t);'+
  text.slice(text.indexOf('  function flowerShot('),text.indexOf('  function fpCam()'))+'return flowerShot})()',ctx);
const [ids,out,...flags]=process.argv.slice(2),names=ids==='all'?Object.keys(P.SPECIES):(ids||'cat,chick,polarbear').split(',');
const plants=flags.includes('--full')?P.LIFE.RARE_IDS:['bellflower','lotus','moonfern','glowshroom','mossball','cloudflower'];
const cases={
  pollinate:[.421,.502,.514,.583],pick:[.446,.54,.5778,.578,.686,.759,.846,.924],sow:[.211,.271,.327,.391,.533,.69,.763,.7769]
};
const bad={},stats={},motion={samples:0},round=n=>+n.toFixed(4);
function frame(a,aspect,sweep){
  const {actor,i,t,verb,target,held,get,hit,seed,id}=a,eye=actor.eyeWorld;
  const [x,y]=P.FORT.GPOTS[i],z=P.FORT.Z[1]+1.873,cam={eye,fov:78*Math.PI/180};
  const gaze=shot({x,y,z},actor,{target,verb,hit},t,eye,cam,aspect);
  const rel=p=>[(p[0]-eye[0])*K,(p[1]-eye[1])*K,p[2]-eye[2]];
  const [u,v,w]=rel(gaze),yaw=Math.atan2(v,u),pitch=Math.atan2(w,Math.max(.01,Math.hypot(u,v)));
  if(sweep)return {v:[u,v,w].map(x=>x/Math.hypot(u,v,w)),yaw,fov:cam.fov};
  function check(p,part,edge,must=true){
    const [a,b,c]=rel(p),f=a*Math.cos(yaw)+b*Math.sin(yaw),r=b*Math.cos(yaw)-a*Math.sin(yaw);
    const h=f*Math.cos(pitch)+c*Math.sin(pitch),ti=2*h*Math.tan(cam.fov/2);
    const x=.5+r/ti/aspect,y=.5-(c*Math.cos(pitch)-f*Math.sin(pitch))/ti;
    const tag=part+'–'+verb,marg=Math.min(x,y,1-x,1-y);
    const record=[id,seed,i,round(t),round(aspect),round(x),round(y),round(h)];
    const stat=(stats[tag]||={n:0,miss:0,min:1});
    ++stat.n;
    if(marg<stat.min){stat.min=round(marg);stat.worst=record}
    if(!(h>0&&marg>edge)){
      ++stat.miss;
      if(must&&(!bad[tag]||bad[tag].length<4))(bad[tag]||=[]).push(record);
    }
  }
  const pollen=verb==='pollinate',pick=verb==='pick',sow=verb==='sow';
  if(pollen||pick&&t<hit||sow&&t>=.69)check(target,'活动点',.073);
  if(held&&!pollen)check(P.EQUIPMENT.world(actor.frame,held.at),'交接物',.049);
  const grip=get(pollen?'filbert':'pickerGrip');
  check(P.EQUIPMENT.world(actor.frame,grip.at),'柄',.015);
}
for(const [j,id] of names.entries())for(const [i,seed] of plants.entries()){
  for(const [verb,times] of Object.entries(cases)){
    if(verb==='sow'&&i||verb==='pollinate'&&!P.LIFE.PL[seed].flowering)continue;
    if(flags.includes('--motion')){
      // 不插静帧。按真实动作时间和正式角色姿势连续追踪眼位、视线方向、横摇和视角宽度。
      const n=Math.ceil(modes[verb][0]*60),sizes=[720/864,1,1090/718],last=[];
      for(let tick=0;tick<=n;tick++){
        const t=tick/n,a=press(id,seed,t,verb,(i+j)%4);
        for(const [j,aspect] of sizes.entries()){
          const next=frame(a,aspect,true),old=last[j];
          if(old){
            motion.samples++;
            const angle=Math.acos(Math.min(1,Math.max(-1,next.v.reduce((s,q,i)=>s+q*old.v[i],0))));
            const turn=next.yaw-old.yaw;
            for(const [key,r] of Object.entries({change:angle,turn:Math.atan2(Math.sin(turn),Math.cos(turn)),width:next.fov-old.fov})){
              const value=round(Math.abs(r)*180/Math.PI);
              if(!motion[key]||motion[key].value<value)motion[key]={value,where:[id,verb,seed,round(t),round(aspect)]};
            }
          }
          last[j]=next;
        }
      }
    }
    const rg=verb==='sow'?[.195,.776]:verb==='pick'?[.415,.929]:[.414,.591];
    const extra=flags.includes('--dense')?Array.from({length:40},(_,k)=>rg[0]+(rg[1]-rg[0])*k/39):[];
    for(const t of times.concat(extra)){
      const a=press(id,seed,t,verb,(i+j)%4);
      for(const aspect of [720/864,1,1090/718])frame(a,aspect);
    }
  }
}
if(flags.includes('--motion')&&(!motion.samples||motion.change.value>3.5||motion.width.value>2.2))bad.motion=motion;
const r={names,plants,stats,motion,bad};
console.log(JSON.stringify({motion,stats,bad}));
if(out)fs.writeFileSync(out,JSON.stringify(r,null,2));
if(Object.keys(bad).length)process.exitCode=1;
