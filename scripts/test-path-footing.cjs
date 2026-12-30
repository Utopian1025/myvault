// node scripts/test-path-footing.cjs <目录> brook [cat,chick|all] [--record]
// 实际碰撞给定落脚高度，读取两只靴子提交的顶点，分别对照位置正下方的地形三角面。
// 站立测试不替代步态与实走。旧姿势只在本脚本的隔离环境关闭地形支撑。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const [folder,id='brook',types='all',...extra]=process.argv.slice(2);
let now=1000;
const {P,QA,pet,K,DEST:D}=require('./bench-view-fixture.cjs')(()=>now);
const {min,max,abs,sin,cos}=Math;
const all=types==='all'?Object.keys(P.SPECIES):types.split(',');
if(types==='all')assert.equal(all.length,45);
fs.mkdirSync(folder,{recursive:true});
const mesh=D.build(id,{season:'summer',finishes:{},deco:[],furn:[]});
QA.ready(mesh,id);
const input=Object.freeze({x:D.GATE.u,y:D.GATE.v});
const ids=new WeakMap(),S=P.GROUND_STEP,support=S.support;
assert.equal(typeof support,'function');
const out={side:0,id,types:all.length,vertices:0,poses:0,soles:0,touched:0,miss:0,
  lo:Infinity,hi:-Infinity,prior:0,mean:0,first:0,problem:[]};
const round=v=>+v.toFixed(5);
function boots(t){
  let ranges=ids.get(t);
  if(!ranges){
    ranges=['bootL','bootR'].map(name=>{
      const s=t.slots.indexOf(name),lo=t.muscle.indexOf(s),hi=t.muscle.lastIndexOf(s)+1;
      assert(s>=0&&lo>=0&&hi-lo>48,'缺少鞋面 '+name);
      for(let j=lo;j<hi;j++)assert.equal(t.muscle[j],s);
      return [lo*3,hi*3];
    });
    ids.set(t,ranges);
  }
  return ranges;
}
function feet({frame}){
  const {t,P:pos}=P.FOLK_BODY.clothPose(frame);
  const [x,y,z]=frame.origin,C=cos(frame.yaw)/K,T=sin(frame.yaw)/K;
  return boots(t).map(([lo,hi])=>{
    let low=Infinity;
    for(let n=lo;n<hi;n+=3){
      const u=x+pos[n]*C-pos[n+1]*T,v=y+pos[n]*T+pos[n+1]*C;
      low=min(low,z+pos[n+2]-D.bed(id,u,v));out.vertices++;
    }
    return low;
  });
}
function pose(sp,q,yaw,use){
  const p=pet(sp);p.action='fp';
  const f={p,q:{...q},yaw,pitch:-.28,bob:0,keys:new Set(),last:now,auto:null};
  S.support=use?support:null;
  let a,cam;
  try{({a,cam}=QA.run(f,0,792,472));}finally{S.support=support;}
  const before=[...a.eyeWorld,...a.frame.origin,...a.frame.wrists.flat()];
  if(use){
    const back=QA.camera(6);
    if(!back.third)out.first++;
    assert.deepEqual([...a.eyeWorld,...a.frame.origin,...a.frame.wrists.flat()],before);
    // 门框的净空保护能微调身体，脚掌和相机需共享该变换，逻辑坐标必须不变。
    const side=Math.hypot(a.frame.origin[0]-q.u,a.frame.origin[1]-q.v);
    if(side>out.side){out.side=side;out.sideAt=[sp,q.u,q.v,yaw];}
    assert.deepEqual(f.q,q);
    assert.equal(cam.third,0);
  }
  return {feet:feet(a),at:a.frame.origin[2],eye:a.eyeWorld[2]};
}
for(const sp of all)for(let i=0;i<25;i++){
  const u=input.x+.204*sin(i*.672),v=input.y-1.421-(67+i)*.047;
  const yaw=-Math.PI*.5+(i%3===1?Math.PI:i%3===0?.62:0);
  const bed=D.bed(id,u,v),support=QA.surf(u,v,D.walkZ(id,u,v)+.99);
  const q={u,v,z:support.z,lv:support.lv||1};
  if(!Number.isFinite(bed+q.z))throw Error('落点缺失');
  now+=33.333;
  const before=pose(sp,q,yaw,false),after=pose(sp,q,yaw,true);
  out.poses++;
  if(abs(before.at-after.at)>.0001)out.touched++;
  for(const [k,w] of after.feet.entries()){
    const tag=[sp,i,k,round(u),round(v),round(yaw),q.z,round(bed),round(after.at)];
    assert(Number.isFinite(w));
    if(w<out.lo){out.lo=w;out.lowAt=tag;}
    if(w>out.hi){out.hi=w;out.highAt=tag;}
    out.mean+=abs(w);out.prior+=abs(before.feet[k]);out.soles++;
    if(w<-.085||w>.103){
      out.miss++;
      if(out.problem.length<12)out.problem.push([round(w),...tag]);
    }
  }
}
out.prior=round(out.prior/out.soles);out.mean=round(out.mean/out.soles);
out.lo=round(out.lo);out.hi=round(out.hi);
fs.writeFileSync(path.join(folder,id+'.json'),JSON.stringify(out,null,2));
console.log(JSON.stringify({...out,problem:out.problem.slice(0,1)}));
if(!extra.includes('--record')){
 assert(out.side<.01,'门边净空横移脱离靴底');
 assert.equal(out.first,0);
 assert.equal(out.miss,0,'静止靴底离面');
 if(out.prior>.1)assert(out.mean<out.prior*.33,'坡面接触改善不足');
}
