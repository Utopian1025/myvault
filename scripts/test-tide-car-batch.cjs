// node scripts/test-tide-car-batch.cjs [--all]
// 以相同物种、服饰、姿态核对车内第一/第三视角的两条绘制路径。时间是 CPU 姿态装配，不是游戏帧率。
'use strict';
require('node:os').setPriority(16);
const assert=require('node:assert/strict');
const {P,M,load,pet}=require('./shared-pose-fixture.cjs')();
load('tideCar');
const T=P.TIDE_CAR;
const sp=process.argv.includes('--all')?Object.keys(P.FOLK_RIG.wear):['cat','polarbear','parrot'];
const batch=M.actorBatch();
function frame(p,first,i){
  const v=T.pose(p,{...T.seats[2].approach,t:i*.069,sit:i%3===1?.437:i%3===2?1:0,seat:2,lookYaw:.79,pitch:-.19});
  const out=[];
  let raw,other;
  for(const b of i%2?[false,true]:[true,false]){
    const m=new M.Mesh();
    const capture=b&&batch.begin();
    let n=0,bytes=0;
    const nodes=[];
    if(capture){
      m.capturePet=function(t,x,y,pk,...a){
        const used=capture.call(this,t,x,y,pk,...a);
        if(used){
          n++;bytes+=t.P.length*8;
          if(i===2)nodes.push({t,p:x.slice(0,t.P.length),n:y.slice(0,t.N.length),pk});
        }
        return used;
      };
      m.capturePet.eyelids=capture.eyelids;
    }
    const start=performance.now();
    const pose={...v,hero:{...v.hero,mesh:null,face:null}};
    T.passenger(m,pose,first);
    const elapsed=performance.now()-start;
    const result={n,bytes:bytes+m.m.length*44,elapsed,triangles:m.p.length/9};
    out[+b]=result;
    if(b){
      assert.equal(m.actorBatch,batch);assert(n>=1);
      other={m,nodes};
    }else raw=m;
  }
  assert.deepEqual(raw.feet,other.m.feet);
  // 坐稳时逐项核对。共用不同材质的网格仍允许走展开路径。
  if(i===2&&!other.m.p.length){
    let j=0;
    for(const {t,p,n,pk} of other.nodes){
      for(let k=0;k<t.I.length;k++,j++){
        const index=t.I[k],q=index*3;
        for(let l=0;l<3;l++){
          assert.equal(raw.p[3*j+l],p[q+l]);
          assert.equal(raw.n[3*j+l],n[q+l]);
          assert.equal(raw.c[3*j+l],t.C[q+l]);
        }
        assert.equal(raw.m[j],t.M[Math.floor(k/3)]+pk);
        assert.equal(raw.w[j],-1);
      }
    }
    assert.equal(j,raw.m.length);
    out[1].verified=j;
  }
  return out;
}
const stats={species:sp.length,views:0,vertices:0,stream:0,raw:0,ratio:0,partial:0,results:[]};
for(const species of sp){
  const p=pet(species);p.action='fp';
  for(const first of [true,false]){
    const samples=[];
    for(let i=0;i<(sp.length>8?8:24);i++){
      const q=frame(p,first,i);
      if(i===2)stats.vertices+=q[1].verified||0;
      if(i>2)samples.push(q);
    }
    const ms=k=>{
      const times=samples.map(a=>a[k].elapsed).sort((a,b)=>a-b);
      return times[Math.floor(times.length/2)];
    };
    const [a,b]=samples[0];
    assert(b.bytes<a.bytes);
    stats.views++;stats.raw+=a.bytes;stats.stream+=b.bytes;
    if(b.triangles)stats.partial++;
    stats.results.push({species,first,ordinary:a.bytes,batch:b.bytes,n:b.n,triangles:a.triangles,rawMs:ms(0),batchMs:ms(1)});
  }
}
stats.ratio=stats.stream/stats.raw;
assert(stats.ratio<.4&&stats.vertices>0);
console.log(JSON.stringify(stats,(k,v)=>typeof v==='number'?+v.toFixed(6):v));
