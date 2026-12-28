// node scripts/test-air-rescue.cjs out
// 旧低空读档先校正海拔，再叫领航。航行过程必须使用原动力，不能把艇瞬移回航道。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {A,N}=require('./inspect-airways.cjs')();
require('os').setPriority(14);
const folder=process.argv[2];fs.mkdirSync(folder,{recursive:true});
let frames=0;const all=[],problems=[];
function test(s,dx,dy,choice,turn){
  const x=s.x+dx,y=s.y+dy,r=A.height(s,x,y,5.2,true),e=Number.isFinite(r)?r-17:s.h-88,legacy=Math.max(-165,e);
  const to=choice==='home'?A.get():s;
  const old=Object.assign(N.start(s,to),{phase:'fly',wing:1,rise:1,x,y,z:legacy,yaw:turn,power:.59,view:'chase'});
  const f=N.restore(N.snapshot(old));
  assert(f&&f.x===x&&f.y===y&&f.target===to.key,'修复旧存档时改变了水平位置或目的地');
  const z=f.z,start=N.airspace(x,y,z);
  assert(z>=N.LOW&&z>=start.floor&&z<=start.roof,'旧存档没有安全恢复 '+s.key);
  const trace=[];
  for(let j=0;j<986;j++){
    const last=[f.x,f.y,f.z];
    N.step(f,.105,{},{wind:.43,ready:true});frames++;
    const delta=Math.hypot(f.x-last[0],f.y-last[1],(f.z-last[2])/A.K);
    assert(delta<4,'不连续 '+delta);
    if(j%13===0)trace.push([+f.x.toFixed(1),+f.y.toFixed(1),+f.z.toFixed(1),f.warning]);
    if(f.phase==='fly'){
      const q=N.airspace(f.x,f.y,f.z);
      assert(f.z>=q.floor-.002&&f.z<=q.roof+.002,'穿过地形');
    }
    if(f.phase==='arrived')break;
  }
  if(f.phase!=='arrived'){
    problems.push({where:s.key,choice,dx,dy,z,turn,at:[f.x,f.y,f.z],warning:f.warning,trace});
  }else all.push({where:s.key,choice,dx,dy,z,legacy,turn,under:start.roof<N.HIGH,seconds:+f.t.toFixed(3)});
}
for(const s of A.all){
  for(const [dx,dy,choice,k] of [[0,0,'here',2.16],[6,3,'home',-1.9],[-13,-15,'here',3.14],[1,-26,'home',-.7],[34,8,'here',.1],[-21,18,'here',0]])test(s,dx,dy,choice,k);
}
const report={all,frames,problems};fs.writeFileSync(path.join(folder,'rescue.json'),JSON.stringify(report,null,2));
console.log({good:all.length,bad:problems.length,frames,under:all.filter(r=>r.under).length,worst:Math.max(...all.map(r=>r.seconds))});
if(problems.length)process.exitCode=1;
