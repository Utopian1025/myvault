// node scripts/test-rest-turn.cjs --all
// 在转身中间向左右轻动鼠标。取相同一帧的相反微调，排除呼吸和时间差。
'use strict';
require('node:os').setPriority(16);
const assert=require('node:assert/strict');
const {R,F,names,stations,placement,render,clean}=require('./castle-seat-fixture.cjs');
const err=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));
const dist=(a,b)=>Math.hypot(...a.map((p,i)=>p-b[i]));
const stats={count:0,poses:0,stations:[],body:0,look:0,eye:0,hands:0,failures:[]};
const lim=(key,v)=>stats[key]=Math.max(stats[key],v);
for(const station of stations){
  const pr=placement(station);
  if(pr.activity==='desk'||pr.activity==='tele')continue;
  pr.floor=F.Z[pr.at[2]]+.25;
  const t=pr.basin?.348*.67/1.03:.335;
  const initial=render(pr,names[0],{part:'enter',t,yaw:.23}).fp.hearth;
  if(!Number.isFinite(initial.face))continue;
  stats.stations.push(pr.id);
  for(const sp of names){
    for(const d of [1,-1]){
      const {fp}=render(pr,sp,{part:'enter',t,yaw:initial.face+d*Math.PI});
      const pose=turn=>{fp.yaw=fp.hearth.yaw+turn;return R.make(fp,{t:2.116},{snap:true});};
      const a=pose(-.003),b=pose(.003);
      const body=err(a.frame.yaw,b.frame.yaw),look=err(a.gaze.yaw,b.gaze.yaw);
      const eye=dist(a.eyeWorld,b.eyeWorld),hands=Math.max(...a.frame.fore.map((p,i)=>dist(p,b.frame.fore[i])));
      lim('body',body);lim('look',look);lim('eye',eye);lim('hands',hands);
      stats.poses+=2;stats.count++;
      if((body>.0061||look>.0061||eye>.012||hands>.04)&&stats.failures.length<12)
        stats.failures.push({id:pr.id,sp,d,body,look,eye,hands});
    }
  }
}
console.log(clean(stats));
assert(stats.count&&stats.failures.length===0,'转身方向跳变');
