// 抓取南岸的真实花木、板边和影子下的脚。实机 patB 等独立夹具，按每一帧实际根坐标复放，逐个三角面检查。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {P,load,context}=require('./isolated-castle.cjs')(),actors=require('./companion-fixture.cjs')();
const {box,tree,query}=require('./nearby-triangles.cjs');
const [out,source]=process.argv.slice(2);assert(out&&source);
fs.mkdirSync(out,{recursive:true});
const r=require(path.resolve(source,'pat.json')),home=r.start.pet,sp=r.sp;
const actor=actors.pet(sp),m=new P.g3.Mesh(),flowers=[];
context.record=(offset,u,v,seed,scale,mode)=>flowers.push({offset,u,v,seed,scale,mode});
load('js/fort_city',txt=>txt.replace('PP.CITY = {SHORE','PP.CITY = {ground,SHORE')
  .replace('if(fan)fern(m,[x,y,z-.032],t,.332*f,s,snow);', 'record(m.w.length,x,y,"dock-"+s,f,fan?3:4);$&')
  .replace('function vergeHerb(m,o,x,y,along,seed,scale,mode){','$& record(m.w.length,x+m.ox,y+m.oy,seed,scale,mode);'));
// --plant=16.55,36.68,.55 指定实测叶尖。记录原始发射函数和构建结束后的材质，便于复核受压风权重。
const probe=process.argv.find(a=>a.startsWith('--plant='))?.slice(8).split(',').map(Number);
const emitted=new Map();
if(probe)for(const k of ['tri','triN']){
  const writer=m[k];
  m[k]=function(...args){
    const value=writer.apply(this,args),p=m.p,j=p.length-9;
    for(let i=j;i<p.length;i+=3){
      if(Math.abs(p[i]-probe[0])>.051||Math.abs(p[i+1]-probe[1])>.051||Math.abs(p[i+2]-probe[2])>.051)continue;
      const id=j/9;
      if(!emitted.has(id))emitted.set(id,{id,source:new Error().stack.split('\n').slice(2,10)});
    }
    return value;
  };
}
P.CITY.ground(m,{season:'summer',day:1});
if(probe){
  const trace=[...emitted.values()].map(a=>{
    const n=a.id*3;
    return {...a,p:m.p.slice(3*n,3*n+9),m:m.m[n],w:m.w.slice(n,n+3)};
  });
  fs.writeFileSync(path.join(out,'trace.json'),JSON.stringify(trace,null,2));
  console.log(trace.length,JSON.stringify(trace[0]));
  if(process.argv.includes('--trace-only'))process.exit(trace.length?0:1);
}
const V=(v,j)=>[v[j*3],v[j*3+1],v[j*3+2]],items=[];
for(let j=0;j<m.w.length;j+=3){
  const xy=V(m.p,j);if(Math.hypot(xy[0]-home.u,xy[1]-home.v)>3)continue;
  if(m.m[j]%32!==P.g3.MAT.leaf)continue;
  const f=flowers.findLast(o=>o.offset<=j&&Math.hypot(o.u-xy[0],o.v-xy[1])<.81);
  items.push({...box(xy,V(m.p,j+1),V(m.p,j+2)),id:j/3,f});
}
const root=items.length&&tree(items),frames=[],summary=new Map();
const walk=(r.walk?.legs||[]).flatMap(l=>l.poses);
const stream=r.offsets&&fs.readFileSync(path.resolve(source,'pose.bin'));
function payload(ArrayType,index){
  const [offset,length]=r.offsets[index];
  return new ArrayType(stream.buffer,stream.byteOffset+offset,length);
}
for(const frame of [r.start.reading,...r.frames,...walk]){
  const p={...actor,t:frame.t,anim:frame.anim||'idle',ip:frame.position,action:frame.action,blinking:-.1};
  if(frame.draw?.reply&&frame.action==='petted'){
    p.t=r.frames[0].t;p._3dYaw=frame.draw.yaw;
    actors.P.PET3DM.respond(p,r.start.q,()=>false);p.t=frame.t;
  }
  if(frame.meter>0)p.iw={d:frame.meter};
  let body;
  const a={pick:0,m:[],capturePet:(mesh,v)=>{body={I:mesh.I,v:v.slice(0,mesh.P.length)};return true;}};
  const {u,v,z,yaw,height}=frame.draw;
  if(stream){
    body={I:payload(Uint32Array,frame.index),v:payload(Float32Array,frame.buffer)};
    assert.equal(body.v.length,frame.vertices*3);
  }else actors.P.PET3DM.put(a,p,u,v,z,yaw,height);
  assert(body);
  const {I,v:pts}=body;
  const hits={},point=i=>V(pts,I[i]);
  for(let j=0;j<I.length;j+=3){
    const A=point(j),B=point(j+1),C=point(j+2);
    if(Math.min(A[2],B[2],C[2])>1.8)continue;
    if(root)query(root,box(A,B,C),q=>{
      const tag=q.f?.seed??'other';
      const h=hits[tag]??={count:0,id:q.id,pass:j/3,first:A,plant:q.f};
      h.count++;summary.set(tag,(summary.get(tag)||0)+1);
    });
  }
  frames.push({t:p.t,u,v,z,yaw,hits,anim:frame.anim,action:frame.action,clock:frame.meter});
}
const nearby=flowers.filter(q=>Math.hypot(q.u-home.u,q.v-home.v)<2);
assert(m.p.length/9>30000);
const report={observed:!!stream,fullFaces:m.p.length/9,poses:frames.length,walk:walk.length,sp,source,home,faces:items.length,nearby,summary:Object.fromEntries(summary),frames};
fs.writeFileSync(path.join(out,'plant.json'),JSON.stringify(report,null,2));
console.log(sp,items.length,nearby.length,report.summary);
if(!process.argv.includes('--report'))assert(!summary.size);
