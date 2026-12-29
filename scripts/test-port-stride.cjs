// 沿三座桥双向走、跑，用跟游戏相同的真实靴底和支撑相位量承重。另以平面斜率对照。
'use strict';
const {abs,cos,sin,min,max,hypot,floor,PI}=Math,fs=require('node:fs'),path=require('node:path');
const arg=process.argv.slice(2),out=path.resolve(arg[0]);
const {P,load,pet,make,ctx}=require('./inspect-traveler.cjs')();
load('groundStep');
require('./load-landscapes.cjs')(ctx);
const kinds=arg[1]==='all'?Object.keys(P.SPECIES):arg[1]?.split(',')||['cat'];
const C=P.COVE,step=P.GROUND_STEP,K=2.83/1.155;
const flags=arg.slice(2),quick=flags.includes('--quick'),flat=flags.includes('--plane');
const report={kinds,counts:{},high:[],issues:[],modes:flags};
const calm=flags.includes('--reduced'),duck=flags.includes('--duck');
const B=P.DEST,physical=B.bed;
const plane={id:'plain',a:[0,0,0],b:[8,0,0],len:8,ux:1,uy:0,z:t=>7+t*8*plane.slope,pt:d=>[d,1,7+d*plane.slope]};
if(flat){B.B.plain={};B.bed=(id,u,v)=>id==='plain'?plane.pt(u)[2]:physical(id,u,v);}
const thetaFor=(b,back)=>Math.atan2(b.uy,b.ux)+(back?PI:0);
const show=n=>+n.toFixed(5);
const shape=(b,x)=>{
  if(b===plane)return plane.pt(x)[2];
  const w=b.stone?0:.008,n=b.stone?32:12,l=b.len/n,i=max(0,min(n-1,floor(x/l)));
  const a=i*l+w,d=a+l-2*w;
  return b.z(a/b.len)+(b.z(d/b.len)-b.z(a/b.len))*(x-a)/(l-2*w)+(w?.013:0);
};
function trial(kind,b,index,back,fast,side=0){
  const start=back?b.len-.31:.31;
  const direction=thetaFor(b,back),yaw=direction-side*PI*.5;
  const id=b===plane?'plain':'metro';
  const foot=x=>{const [u,v]=b.pt(x,0);return {u,v,z:Math.ceil(4*(shape(b,x)+.18))*.25,lv:1};};
  const lane=side===0?'front':side===1?'side':'diag'+side;
  const key=[index,back?'back':'out',fast?'run':'walk',lane].join('-');
  const totals=report.counts[key]||={n:0,contact:0,max:-10,min:10,bad:0,off:0,miss:0,excess:0,ankle:0,eyeChange:0,slope:0};
  const f={p:pet(kind),keys:new Set(),yaw,q:foot(start),pitch:-.145,crouch:duck};
  f.p.action='fp';
  const dt=1/(quick?33:60);
  let d=start,last;
  for(let j=0;j<650;j++){
    const g=step.start(f,id,dt,false,calm),speed=step.pace(g,Math.cos(side*PI*.5),Math.sin(side*PI*.5),fast,duck,false,1,1);
    const inc=step.direct(g,dt,cos(direction),sin(direction),speed,false,true);
    d+=hypot(...inc)*(back?-1:1);
    if(!(d>=.31&&d<b.len-.31))break;
    f.q=foot(d);step.finish(f,g,id);
    const a=make(f,{t:.312+j*dt,dt,walking:true,moving:true,walk:g.weight*(1+.4*g.run)},{id});
    const F=a.frame,{bones,style}=F.rig,s=style.scale;
    const frameHeight=a.eyeWorld[2]-shape(b,d);
    if(last!=null)totals.eyeChange=max(totals.eyeChange,abs(last-frameHeight));
    last=frameHeight;
    if(abs(F.origin[2]-shape(b,d))>.005)totals.miss++;
    const du=(b.ux*cos(F.yaw)+b.uy*sin(F.yaw))/K,dv=(b.uy*cos(F.yaw)-b.ux*sin(F.yaw))/K;
    for(const i of [0,1]){
      const phase=F.rig.theta/(2*PI)+i*.5,p=phase-floor(phase);
      const boot=bones[i?'bootR':'bootL'];
      const bx=boot[0][0]*s,by=boot[0][1]*s,bd=d+bx*du+by*dv;
      if(bd<.016||bd>b.len-.016){totals.off++;continue;}
      const grade=(shape(b,bd+.061)-shape(b,bd-.061))/.122;
      const bottom=P.FOLK_BODY.sole(boot.map(([x,y,z])=>[x,y,z-grade*(x*du+y*dv)]),(i?1:-1)*(1+.59*(style.breadth-1)));
      const at=F.origin[2]+(boot[0][2]+bottom)*s-shape(b,bd);
      const lift=p<g.duty?0:Math.sin(PI*(p-g.duty)/(1-g.duty))**2*F.swing*s*((.376+.295*g.run)*(1-abs(g.dy))+(.272+.083*g.run)*abs(g.dy));
      const delta=at-lift;
      totals.n++;totals.slope=max(totals.slope,abs(grade));
      totals.ankle=max(totals.ankle,delta);
      if(p>=g.duty)continue;
      totals.contact++;
      if(delta>totals.max)totals.worst={kind,d,leg:i,theta:phase,gait:g.weight,run:g.run,grade,at,bx,by,foot:boot[0],hip:F.hips[i],drop:F.move.treadDrop};
      totals.max=max(totals.max,delta);totals.min=min(totals.min,delta);
      if(delta>.071||delta<-.052)totals.bad++;
      if(delta>.156)totals.excess++;
    }
  }
}
for(const id of kinds){
  for(const back of [false,true])for(const fast of [false,true]){
    if(!flat||!flags.includes('--plain-only'))for(const [j,b] of C.bridges.entries())trial(id,b,'bridge'+j,back,fast);
    if(flat)for(const grade of flags.includes('--steep')?[1.347]:[0,.45,.93,1.347]){
      plane.slope=grade;
      trial(id,plane,'slope'+grade,back,fast);
      if(flags.includes('--side'))trial(id,plane,'slope'+grade,back,fast,1);
      if(flags.includes('--turns'))for(const leg of [.25,.5,.75,1.25,1.75,2])trial(id,plane,'slope'+grade,back,fast,leg);
    }
  }
}
for(const [k,r] of Object.entries(report.counts)){
  if(!r.n||!r.contact||r.miss||r.bad)report.issues.push(k);
  console.log(k,r.contact,r.bad,r.miss,show(r.min),show(r.max),show(r.ankle),show(r.eyeChange));
}
fs.mkdirSync(out,{recursive:true});
fs.writeFileSync(path.join(out,'support.json'),JSON.stringify(report,(k,v)=>typeof v==='number'?show(v):v,2));
if(report.issues.length&&!flags.includes('--diagnose'))throw Error('支撑脚离地或未能接入承重面 '+report.issues.join(', '));
