// node scripts/test-depth-footing.cjs OUT [cat,chick,polarbear|all] [intervals] [--before]
// 量两只真靴子和当前世界高度网格，不拿站位中心或某个骨点代替着地。
// 同一份按键和时刻另做一遍不带脚底采样的姿势，眼、肩、腕、真实工具命中点都应完全不变。
'use strict';
const fs=require('node:fs'),path=require('node:path');
const R=require('./depth-pose-fixture.cjs')(),{P,pet,pose,load,jobs}=R;
load('depthLinks');load('depthWalk');
const W=P.DEPTH_WALK,D=P.DEPTH_LAND,{hypot,cos,sin,abs,max,min}=Math;
const [out,who='cat,chick,polarbear',count='12']=process.argv.slice(2);
const steps=+count,types=who==='all'?Object.keys(P.SPECIES):who.split(',');
const before=process.argv.includes('--before');
const report={before,steps,types,actions:[...jobs.keys()],frames:0,shoes:0,vertices:0,paired:0,range:{},actionsRange:{},warnings:{},failed:[]};
const cache=new WeakMap();
function blocks(t){
  let slots=cache.get(t);
  if(!slots){
    slots=['bootL','bootR'].map(k=>{
      const slot=t.slots.indexOf(k);
      const lo=t.muscle.indexOf(slot),hi=t.muscle.lastIndexOf(slot)+1;
      if(lo<0||hi-lo<=48)throw Error('缺少实靴');
      for(let k=lo;k<hi;k++)if(t.muscle[k]!==slot)throw Error('混入腿部顶点');
      return [lo*3,hi*3];
    });
    cache.set(t,slots);
  }
  return slots;
}
function support(L,f){
  const {t,P:xyz}=P.FOLK_BODY.clothPose(f),p=f.origin,C=cos(f.yaw)/D.K,S=sin(f.yaw)/D.K;
  const sides=[];
  for(const [lo,hi] of blocks(t)){
    let low=Infinity,heel=Infinity,toe=Infinity,n=0;
    const center=f.hind[sides.length];
    for(let j=lo;j<hi;j+=3){
      const x=xyz[j],y=xyz[j+1],z=xyz[j+2]+p[2];
      const u=p[0]+C*x-S*y,v=p[1]+S*x+C*y;
      const b=W.base(L,u,v);
      if(b==null)continue;
      n++;
      const r=z-b;
      low=min(low,r);
      if(x<center[0]-.114)heel=min(heel,r);
      if(x>center[0]+.395)toe=min(toe,r);
    }
    report.shoes++;report.vertices+=n;
    sides.push({low,heel,toe,n});
  }
  return sides;
}
function fixed(a){
  const f=a.frame;
  return [f.yaw,...[a.eyeWorld,f.origin,...f.wrists,...f.shoulders,...f.elbows,a.fieldTool?.tip, f.fore[0],f.fore[1]].filter(Boolean).flat()];
}
const delta=(a,b)=>a.length===b.length?max(...a.map((n,i)=>abs(n-b[i]))):Infinity;
function rec(label,value,name,j,lo=-1e12,hi=1e12){
  const m=report.actionsRange[j]||={};
  for(const local of [report.range,m]){
    const q=local[label]||={lo:1e15,hi:-1e15,n:0};
    q.n++;
    if(value<q.lo){q.lo=value;q.min=name;}
    if(value>q.hi){q.hi=value;q.max=name;}
  }
  if(!Number.isFinite(value)||value<lo||value>hi){
    if(report.failed.length<32)report.failed.push([label,value,name]);
    report.warnings[label]=(report.warnings[label]||0)+1;
  }
}
const rows=[...jobs.keys()];
const terrain=W.support;
let calls=0,reads=0,landings=0;
if(terrain)W.support=before?null:(...args)=>{
  const fn=terrain(...args);calls++;
  return {
    footing(...q){landings++;return fn.footing(...q);},
    tread(...q){reads++;return fn.tread(...q);}
  };
};
const standalone=report.standalone=[];
for(const [verb,settings={}] of [['idle'],['carry'],['walk'],['wood'],['glide'],['swim'],['crouch'],
  ['idle',{depth:{index:1,pending:true}}],['idle',{depth:{index:1,run:{k:1}}}],['idle',{depth:{index:3},air:true}]]){
  const fn=W.support;
  const f=R.step('cat',verb,2.04,.51,settings).a.frame;
  W.support=null;
  const g=R.step('cat',verb,2.04,.51,settings).a.frame;
  W.support=fn;
  if(calls||reads||landings||delta(f.hind.flat(),g.hind.flat())>1e-10)throw Error('非站姿受到采样影响 '+verb);
  standalone.push(verb);
}
if(!before){
  for(const id of types){
    const {fp}=pose(id,'mulch',0),q=fp.q;
    let fixed;
    for(let k=0;k<=11;k++){
      // 最陡的站位，从静息呼吸的一端到另一端，左右脚不能随肩膀抖动。
      const stamp=31+.397*k;
      const a=R.step(id,'idle',stamp,0,{depth:{index:fp.depth.index},q,yaw:fp.yaw}).a;
      const pair=a.frame.hind.flat();
      if(fixed)rec('idle',delta(pair,fixed),id+'/'+k,'mulch',0,.001);
      else fixed=pair;
    }
  }
  calls=reads=landings=0;
}
for(const id of types){
  for(const verb of rows){
    const {L}=jobs.get(verb),p=pet(id);
    let last=null;
    for(let n=0;n<=steps;n++){
      const t=n/steps,name=id+'/'+verb+'/'+n;
      const {a}=pose(id,verb,t,{p}),f=a.frame;
      report.frames++;
      if(!before&&W.support){
        const fn=W.support,actual=fixed(a);
        try{
          W.support=null;
          const back=pose(id,verb,t,{p:pet(id)}).a;
          rec('upper',delta(actual,fixed(back)),name,verb,0,1e-7);
          report.paired++;
        }finally{W.support=fn;}
      }
      const supports=support(L,f);
      rec('leftQuadrant',f.hind[0][1]/f.rig.style.scale,name,verb,-.89,-.374);
      rec('rightQuadrant',f.hind[1][1]/f.rig.style.scale,name,verb,.374,.89);
      for(const [j,h] of supports.entries()){
        rec('low',h.low,name+'/'+j,verb,-.019,.021);
        rec('heel',h.heel,name+'/'+j,verb,-.019,.059);
        rec('toe',h.toe,name+'/'+j,verb,-.019,.059);
        if(last)rec('change',abs(h.low-last[j].low),name+'/'+j,verb,0,.019);
      }
      last=supports;
    }
  }
}
report.counts={calls,landings,reads};
if(!before&&(calls!==report.frames||reads!==calls*2||landings!==calls*2))throw Error('每脚只应落地一次 '+JSON.stringify(report.counts));
if(!before&&report.frames!==report.paired)throw Error('缺少逐帧上身对照');
report.passed=report.failed.length===0;
fs.mkdirSync(out,{recursive:true});
fs.writeFileSync(path.join(out,'shoes.json'),JSON.stringify(report,null,2));
console.log(JSON.stringify({passed:report.passed,frames:report.frames,vertices:report.vertices,range:report.range,warnings:report.warnings}));
if(!report.passed)process.exitCode=1;
