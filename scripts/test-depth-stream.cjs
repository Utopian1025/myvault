// node --expose-gc scripts/test-depth-stream.cjs [--full] [--bench]
// 隔离的两台摄像机交错取景。实测渲染用动态件，不替换材质、法线、风场、拾取或游戏内时钟。
'use strict';
const assert=require('node:assert/strict');
const {P,load}=require('./depth-pose-fixture.cjs')();
for(const j of ['depthMap','depthLinks','depthWalk','depthAir','depthCache'])load(j);
const D=P.DEPTH_LAND,W=P.DEPTH_WALK,G=P.g3;
const full=process.argv.includes('--full'),bench=process.argv.includes('--bench');
const attrs=['p','n','c','m','w'];
const transient=[],stash=[],out={full,layers:[],frames:0,bytes:0,peak:0,fresh:0,reuse:0,released:0};
const views=new Map(),held=new Set();
let active=0;
G.upload=(m,old,stream)=>{
  assert(stream);
  if(old){
    assert.equal(old.id,active,'错误地使用了另一相机的顶点流');
    assert(held.has(old));out.reuse++;
  }else out.fresh++;
  const v=old||{id:active};held.add(v);
  const ref=views.get(active);
  const size=new Set();
  for(const key of attrs){
    const a=m[key];
    assert(a instanceof Float32Array,'未按真实范围截断');
    assert.equal(a.length,ref.m[key].length,key+' 长度不匹配');
    for(let i=0;i<a.length;i++){
      const target=Math.fround(ref.m[key][i]);
      if(!Number.isFinite(a[i])||!Object.is(target,a[i]))
        assert.fail(ref.name+' '+key+' # '+i+' '+target+' vs '+a[i]);
    }
    for(const [i,o] of views)if(i!==active&&o.buffers)assert(!o.buffers.has(a.buffer),'共用跨视图的可写顶点');
    size.add(a.buffer);out.bytes+=a.byteLength;
  }
  assert.equal(size.size,5);
  ref.buffers=size;refs(size,ref);
  out.peak=Math.max(out.peak,Array.from(size).reduce((s,a)=>s+a.byteLength,0));
  out.frames++;
  return v;
};
function refs(size,ref){if(ref.capture)for(const a of size)stash.push(new WeakRef(a));}
G.release=v=>{if(v?.id!=null){assert(held.delete(v),'重复释放');out.released++;}};
P.DEPTH_LIGHT={apply(){}};
const quiet=()=>{};
function create(id){
  const f={q:{lv:0},keys:new Set(),last:5e3};
  const w=W.create({get:()=>f,settings:()=>({}),sync:quiet,refresh:quiet,remember:quiet});
  w.cache.link=k=>({link:k});w.cache.apron=()=>null;
  const r={f,w,id};
  views.set(id,r);return r;
}
const a=create(1),b=create(2),cache=a.w.cache;
function slot(r,L,d,q,t,tag){
  active=r.id;
  if(d.work){
    // 工作结束后立即换成空手和松开的键集。哪怕顶点容量延迟复用，旧动作也必须能回收。
    r.f.keys=new Set(['KeyE']);
    transient.push(new WeakRef(r.f.keys),new WeakRef(d.work));
  }else r.f.keys=new Set();
  d.index=L?.index??d.index;d.clock=t;d.tEco=t;d.eco=P.DEPTH_ECO.read(d.index);
  Object.assign(r.f,{depth:d,q:{...q}});
  const eye={eye:[q.u,q.v,q.z+5.4],pitch:-.3,yaw:.07};
  const x=W.landscape(r.w.cache,d,L,q,eye,t,d.eco);
  r.m=x.dm;r.name=tag;
  const got=r.w.scenes(t*1000,{},eye);
  if(x.dm.p.length)assert.equal(got.pop().id,r.id);
  assert.deepEqual(JSON.parse(JSON.stringify(got)),JSON.parse(JSON.stringify(x.batch)));
  r.m=null;
}
const all=[];
for(const index of D.order){
  const L=D.level(index),maker=P['DEPTH_'+L.id.toUpperCase()];
  if(full)P.DEPTH_CACHE.assemble(P,index);
  else{
    const m=new G.Mesh();
    L.solids.length=0;maker?.build?.(m,L);
    P.DEPTH_CRAFT?.build(m,L);
  }
  for(const r of [a,b])r.w.cache.cells.set(index,{gpu:{layer:index},L});
  const at=out.frames;
  const jobs=L.pins.filter(p=>p.kind==='work').map(pin=>({pin,action:P.DEPTH_ECO.read(index).actions[pin.at]}));
  if(L.craftData)for(const site of L.craftData.sites){
    const c=L.craftData;
    jobs.push({pin:L.pins[c.pin],action:{verb:c.verb},choice:{site,i:site.i,id:c.id}});
  }
  for(const {pin,action,choice}of jobs){
    const q={u:pin.u-2.13,v:pin.v,z:pin.z};
    const init={pin,action,choice,verb:action.verb,u:pin.u,v:pin.v,z:pin.z,at:pin.at};
    for(const t of [.318,46/96,.78,null]){
      const clock=24.091+(t??1)*2.368;
      slot(a,L,{work:t==null?null:{...init,t}},q,clock,L.id+' '+action.verb+' '+t);
      slot(b,L,{work:null},q,clock+.297,L.id+' 空手 '+t);
    }
  }
  for(const p of L.doors)slot(a,L,{},{u:p.x,v:p.y,z:p.z},26.617,L.id+' 门');
  out.layers.push({id:L.id,count:out.frames-at,actions:jobs.length});
  global.gc?.();
}
for(const [k,r] of D.runs.entries()){
  for(let i=0;i<=12;i++)for(const reverse of [false,true]){
    const f=i/12,run={k,f,sign:reverse?-1:1,fromTop:!reverse};
    const index=reverse?r.b:r.a,q=D.cab(k,f),L=index<0?null:D.level(index);
    const t=9.711+i;
    slot(reverse?b:a,L,{index,run},q,t,'行程 '+k+' '+f);
    all.push([cache,{index,run},L,q,{eye:[q.u,q.v,q.z+5]},t,index<0?{}:P.DEPTH_ECO.read(index)]);
  }
}
assert.equal(out.layers.reduce((n,o)=>n+o.actions,0),30);
if(bench){
  const pool={},timer=performance.now.bind(performance),temps=new Float32Array(262144);
  const list=out.bench=[];
  for(let rep=0;rep<5;rep++)for(const bulk of rep%2?[true,false]:[false,true]){
    const samples=[];let bytes=0;
    for(const args of all){
      const t=timer(),mesh=W.landscape(...args,bulk?pool:null).dm;
      for(const key of attrs){
        if(!(mesh[key] instanceof Float32Array))temps.set(mesh[key]);
        bytes+=mesh[key].length*4;
      }
      samples.push(timer()-t);
    }
    if(rep){
      samples.sort((a,b)=>a-b);const pos=v=>+samples[Math.floor(v*samples.length)].toFixed(3);
      list.push({bulk,count:samples.length,bytes,median:pos(.5),p95:pos(.95),peak:pos(.999)});
    }
  }
  assert.equal(new Set(list.map(s=>s.bytes)).size,1);
}
function final(){
  for(const r of [a,b]){
    r.capture=true;const L=D.level(4),p=L.doors[0];
    slot(r,L,{},{u:p.x,v:p.y,z:p.z},57.169,'离开前');
    r.w.leave();r.buffers=null;
    assert.equal(r.f.depth,null);
    r.capture=false;
    slot(r,L,{},{u:p.x,v:p.y,z:p.z},57.195,'再次进入');
    r.w.dispose();r.buffers=null;
  }
}
final();
assert.equal(out.fresh,4);assert.equal(out.fresh,out.released);assert(!held.size);
setImmediate(()=>{
  if(global.gc){
    global.gc();out.reclaimed=stash.filter(r=>!r.deref()).length;
    assert.equal(out.reclaimed,10,'场景退出后仍保留旧的五个顶点通道');
    out.cleared=transient.filter(r=>!r.deref()).length;
    assert.equal(out.cleared,180,'相邻帧保留了旧的动作或按键集合');
  }
  console.log(JSON.stringify(out));
});
