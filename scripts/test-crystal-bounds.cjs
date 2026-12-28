// 两种入口、建造中立刻切换、反向切换、预备途中换场。使用正式镜头读数。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),vm=require('node:vm');
const src=fs.readFileSync(path.join(__dirname,'../renderer/js/crystal.js'),'utf8');
const queue=[],clock={t:0,now(){return this.t+=2;}};
const PP={G:{save:{settings:{}}},DEST:{B:{metro:{wl:1},farm:{}}}};
vm.runInNewContext(src,{window:{PP},WeakRef,performance:clock,setTimeout:fn=>queue.push(fn)});
const {warm,camera,report}=PP.CRYSTAL;
const {max,min}=Math;
function baseline(p,id){
  const r2=(id==='metro'?53:id?34:50)**2,points=[];
  const lo=[1e3,1e3,1e3],hi=[-1e3,-1e3,-1e3];
  for(let i=0;i<p.length;i+=3){
    const a=[p[i],p[i+1],p[i+2]];
    if((a[0]-24)**2+(a[1]-24)**2>r2||a[2]<-120||a[2]>144)continue;
    for(let j=0;j<3;j++){lo[j]=min(lo[j],a[j]);hi[j]=max(hi[j],a[j]);}
    points.push(i);
  }
  const [x,y,z]=hi.map((v,i)=>(v+lo[i])*.5);
  let d=0;
  for(const i of points)d=max(d,8*((p[i]-x)**2+(p[i+1]-y)**2)+1.155**2*(p[i+2]-z)**2);
  return [max(Math.sqrt(d),21),lo[2],hi[2]];
}
const run=(scene,id)=>{
  camera(scene,id,532,{yaw:.38,pitch:-1.277},{});
  return [report.rad,report.low,report.top];
};
function pump(limit=99){
  let steps=0;
  while(queue.length&&steps<limit){queue.shift()();steps++;}
  return steps;
}
const result={measured:0,early:0,discarded:0,queued:0};
let seed=459671;
const next=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
for(const n of [3,24576,24577,53342,147459]){
  const a=Array.from({length:3*n},(_,i)=>i%3===2?next()*291-133:110*next()-31);
  a.splice(0,9,24,24,6,74,24,144,24,-29,-120);
  for(const p of [a,new Float32Array(a)]){
    for(const id of ['farm','metro',null]){
      const exact=baseline(p,id);
      assert.deepEqual(run({p},id),exact);
      for(const count of [0,1,3,99]){
        let reads=0;
        const scene={get p(){reads++;return p;}};
        warm(scene,id);warm(scene,id);assert.equal(queue.length,1);
        const spent=pump(count),done=!queue.length,old=reads;
        if(done){assert(spent>=2);result.queued++;}
        else result.early++;
        assert.deepEqual(run(scene,id),exact);
        if(done)assert.equal(reads,old);
        const after=reads;
        pump();warm(scene,id);assert.equal(queue.length,0);
        assert.deepEqual(run(scene,id),exact);
        assert.equal(reads,after);
        result.measured++;
      }
    }
    const pending={p};
    warm(pending,'metro');pump(1);warm(pending,'farm');
    assert.equal(queue.length,2);
    queue.shift()();assert.equal(queue.length,1);
    pump();assert.deepEqual(run(pending,'farm'),baseline(p,'farm'));result.discarded++;
  }
}
assert.deepEqual(run({p:[24,24,4,NaN,24,3,Infinity,2,1,24,24,NaN]},'farm'),[21,4,4]);
console.log(JSON.stringify(result));
