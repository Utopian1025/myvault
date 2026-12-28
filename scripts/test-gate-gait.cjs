// 同步两名测试伙伴。一名在原场景走，另一名只在门心换到对岸。
// 两人的世界坐标按门轴互换后，手、脚、双眼和嘴的位置必须相同。另测交还实钟的动作。
// node scripts/test-gate-gait.cjs [证据目录] [all|cat,duck]
'use strict';
const {P,load,pet,make}=require('./inspect-traveler.cjs')();
load('doorway');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const [out,who='all']=process.argv.slice(2),kinds=who==='all'?Object.keys(P.SPECIES):who.split(',');
const {P:W}=require('./isolated-castle.cjs')(),G=W.FORT.GATEI;
const D=P.DOORWAY,A=P.PROTAGONIST;
const bearing=Math.atan2(G.door[1]-G.front[1],G.door[0]-G.front[0]);
const near={u:G.door[0],v:G.door[1],z:P.g3.gateBase(G.z),nx:Math.cos(bearing),ny:Math.sin(bearing)};
const island={u:24,v:47.2,z:P.g3.gateBase(4.47),nx:0,ny:1};
const pos=(p,d,s,h)=>({u:p.u+d*p.nx-s*p.ny,v:p.v+d*p.ny+s*p.nx,z:p.z+.196+h,lv:1});
let runs=0,points=0,peak=0,stepError=0,retired=0;
const max={};
function sample(kind,back,action,s,offset){
  const [a,b]=back?[island,near]:[near,island],from=back?'brook':null,to=back?null:'brook';
  const walk=action==='walk'||action==='run'||action==='duck',fly=action==='jump';
  const mk=()=>({p:pet(kind),yaw:Math.atan2(a.ny,a.nx)+.053,pitch:.135-.519*s,crouch:action==='duck',
    air:fly,keys:new Set(walk?['f']:[])});
  const stay=mk(),cross=mk(),start=2.33+s;
  const actionAt=(t,id)=>[{t,walking:walk,moving:walk,walk:walk?action==='run'?1.4:1:0},{id}];
  const point=d=>pos(a,d,s,fly?.417:0);
  for(let j=0;j<6;j++){
    const d=walk?-.008-offset*(5-j):-.008,args=actionAt(start+(j-5)/60,from);
    stay.q=point(d);cross.q=point(d);
    make(stay,...args);make(cross,...args);
  }
  A.crossGate(cross,to,a,b);
  const step=walk?offset*.539:.016;
  stay.q=point(step);cross.q=pos(b,-step,-s,fly?.417:0);cross.yaw+=D.turn(a,b);
  const idle=make(stay,...actionAt(start,from)),tick=offset*.713+.011;
  const here=make(cross,...actionAt(start+tick,to));
  const old=A.report(idle),next=A.report(here);
  stepError=Math.max(stepError,Math.abs(idle.frame.move.d-here.frame.move.d));
  for(const [name,src,dst] of [['eye',old.eye,next.eye],['mouth',old.mouth,next.mouth],...['feet','paws'].flatMap(name=>
    old[name].map((v,j)=>[name,v,next[name][j]]))]){
    const moved=D.camera({eye:src,yaw:idle.frame.yaw},a,b).eye;
    const delta=Math.hypot(...moved.map((c,k)=>c-dst[k]));
    assert(Number.isFinite(delta));peak=Math.max(delta,peak);max[name]=Math.max(delta,max[name]||0);points++;
  }
  const end=make(cross,...actionAt(start+tick+.514,to));
  if(Math.abs(end.frame.move.t-start-tick-.514)<1e-8)retired++;
  runs++;
}
for(const id of kinds)for(const back of [false,true])for(const action of ['idle','walk','run','duck','jump']){
  for(const [s,d] of [[-.76,.067],[0,.148],[.718,.323]])sample(id,back,action,s,d);
}
const report={kinds:kinds.length,runs,retired,points,max,peak,stepError};
console.log(report);
if(out){
  fs.mkdirSync(out,{recursive:true});
  fs.writeFileSync(path.join(out,'gait.json'),JSON.stringify(report,null,2));
}
assert.equal(runs,retired);assert(peak<.000034&&stepError<1e-7);
