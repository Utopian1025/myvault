// 验证上传事务的缓冲内容和取消清理。WebGL 绘制、阴影与真实计时另由 test-doorway-live.cjs 复核。
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=fs.readFileSync(path.join(__dirname,'../renderer/js/isle3d.js'),'utf8');
let clock=0,vao=null,attribute=null,abort=false;
const live=new Set(),vaos=new Set();
let lost=false;
const api={
  isContextLost:()=>lost,
  ARRAY_BUFFER:1,ELEMENT_ARRAY_BUFFER:2,FLOAT:3,STATIC_DRAW:4,STREAM_DRAW:5,
  createVertexArray(){const a={vertices:[]};vaos.add(a);return a;},
  createBuffer(){const b={};live.add(b);return b;},
  bindVertexArray(a){if(a)assert(vaos.has(a));vao=a;},
  bindBuffer(t,b){if(b)assert(live.has(b));if(t===1)attribute=b;else vao.index=b;},
  bufferData(t,data,usage){
    const b=t===1?attribute:vao.index;
    assert.equal(usage,4);
    b.bytes=typeof data==='number'?Buffer.alloc(data):Buffer.from(new Uint8Array(data.buffer,data.byteOffset,data.byteLength));
  },
  bufferSubData(t,at,data,offset,count){
    if(abort)throw Error('分批上传失败注入');
    assert(count>0&&count<=786432);
    const b=t===1?attribute:vao.index;
    assert(at+count*4<=b.bytes.length);
    Buffer.from(data.buffer,data.byteOffset+offset*4,count*4).copy(b.bytes,at);
  },
  enableVertexAttribArray(k){vao.vertices[k]={buffer:attribute};},
  vertexAttribPointer(k,n,type,norm,stride,off){
    assert.deepEqual([n,type,norm,stride,off],[k<3?3:1,3,false,0,0]);assert.equal(vao.vertices[k].buffer,attribute);
  },
  deleteVertexArray(a){assert(vaos.delete(a));},
  deleteBuffer(b){assert(live.delete(b));}
};
const window={PP:{}};
vm.runInNewContext(src.replace('  PP.g3 = {','  gl=testGL;ok=true; PP.g3 = {'),{
  window,Math,Float32Array,performance:{now:()=>clock+=1.11},testGL:api
});
const G=window.PP.g3,m=new G.Mesh(),vertices=481821;
m.p=Float32Array.from({length:vertices*3},(_,i)=>.35+Math.sin(i*.004)*127);
m.n=Float32Array.from(m.p,x=>x/121);
m.c=Float32Array.from(m.p,x=>Math.abs(x)%1);
m.m=Float32Array.from({length:vertices},(_,i)=>32*207+([1,3,5,29,6][Math.floor(i/3)%5]));
m.w=Float32Array.from(m.m,(_,i)=>i%7?.614:0);
const info=G.staticIndex(m);
require('./check-surface-index.cjs')({mesh:m,info},'离散顶点',false);
const clean=()=>{assert.equal(vao,null);assert.equal(live.size,0);assert.equal(vaos.size,0);};
for(let count=0;count<6;count++){
  const tx=G.stageUpload(m,info);for(let i=0;i<count;i++)assert.equal(tx.step(1),null);
  tx.cancel();tx.cancel();assert.equal(tx.step(null),null);clean();
}
// 丢失时不可继续写入，也不能在失效的上下文中另开上传事务。
const pending=G.stageUpload(m,info);
assert.equal(pending.step(1),null);
const before=live.size;
lost=true;
assert.equal(pending.step(null),null);assert.equal(live.size,before);
assert.throws(()=>G.stageUpload(m,info),/未能连接绘制器/);
lost=false;
pending.cancel();clean();
abort=true;
const fault=G.stageUpload(m,info);
assert.throws(()=>fault.step(null),/失败注入/);abort=false;clean();
const compare=(mesh,meta,ms)=>{
  const step=G.stageUpload(mesh,meta);
  let gpu=null,n=0;
  while(!gpu&&n<40){gpu=step.step(ms);n++;assert.equal(vao,null);}
  const reference=G.upload(mesh);
  assert.equal(gpu.corners,!!meta.packed);
  assert.equal(gpu.corners,reference.corners);
  assert.equal(gpu.count,reference.count);assert.equal(gpu.transparent,reference.transparent);
  assert.deepEqual(gpu.bounds,reference.bounds);
  assert.equal(gpu.bufs.length,reference.bufs.length);
  for(const [k,x]of gpu.bufs.entries())assert(x.bytes.equals(reference.bufs[k].bytes),'缓冲 '+k+' 不一致');
  assert.equal(gpu.vao.vertices.length,5);
  assert.equal(gpu.vao.index,gpu.bufs[5]);
  assert(gpu.serial<reference.serial);
  G.release(gpu);G.release(reference);clean();
  return n;
};
const steps=[1,3,null].map(ms=>compare(m,info,ms));
assert(steps[0]>steps[1]&&steps[1]>steps[2]&&steps[2]===1);
// 位置相同也不可抹去反面、压痕、拾取身份、色差和有符号零。
const seams=new G.Mesh(),size=43740*3;
for(const k of ['p','n','c','m','w'])seams[k]=new Float32Array(size*(['p','n','c'].includes(k)?3:1));
for(let i=0;i<size;i+=27){
  for(let j=i;j<i+27;j++){
    seams.p[j*3]=j%3;seams.p[j*3+1]=Math.floor(i/27);
    seams.m[j]=5;
  }
  seams.n[(i+3)*3]=-1;
  seams.c[(i+6)*3+1]=.012;
  seams.w[i+9]=-.19;
  seams.m.fill(37,i+12,i+15);
  seams.p[(i+15)*3+2]=-0;
}
for(const glass of [true,false]){
  if(!glass)seams.m.fill(1);
  const meta=G.staticIndex(seams);
  require('./check-surface-index.cjs')({mesh:seams,info:meta},glass?'透明窗':'无玻璃');
  compare(seams,meta,1);
  const stop=G.stageUpload(seams,meta);
  assert.equal(stop.step(1),null);stop.cancel();clean();
}
const small=new G.Mesh();small.box(0,0,0,1,1,1,'#aa9146');
for(const key of ['p','n','c','w','m'])small[key]=new Float32Array(small[key]);
assert.equal(compare(small,G.staticIndex(small),null),1);
console.log(JSON.stringify({vertices,steps,aborts:6,failures:1,transparent:info.indices.length,live:live.size,vaos:vaos.size}));
