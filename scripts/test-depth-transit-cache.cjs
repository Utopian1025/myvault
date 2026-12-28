// node scripts/test-depth-transit-cache.cjs
// 真实轨道网格及索引，手动推进故障、代际变化和两端预取的先后次序。真实线程和 WebGL 另见 test-depth-crossings --bench。
'use strict';
const assert=require('node:assert/strict');
const {P,ctx,load}=require('./inspect-traveler.cjs')();
for(const name of ['fort_city','botany','depthLand','depthRelief','depthLinks','depthCache'])load(name);
const G=P.g3,A=P.DEPTH_CACHE,D=P.DEPTH_LAND;
const sections=[],measure=[];
const channels=['p','n','c','m','w'];
for(let k=0;k<D.runs.length;k++){
  const source=new G.Mesh(),mesh={};
  P.DEPTH_LINKS.build(source,k);
  for(const name of channels)mesh[name]=new Float32Array(source[name]);
  const plain=G.staticIndex(mesh),part=A.pack(P,[{k,mesh}])[0],{info}=part;
  const N=source.m.length;
  assert.equal(info.cornerCount,N);
  assert.deepEqual(info.indices,plain.indices);
  assert.deepEqual(info.bounds,plain.bounds);
  assert.deepEqual(info.globeRanges,plain.globeRanges);
  let bytes=0,checks=0;
  if(info.packed){
    assert.equal(part.mesh,null);
    const {vertices:v,order:o}=info.packed,n=v.length/11;
    bytes=v.byteLength+o.byteLength;
    assert.equal(o.length,N+(info.indices?.length||0));
    for(let i=0;i<N;i++){
      const j=o[i];
      const equal=(name,stride,x)=>{for(let b=0;b<stride;b++){
        const at=stride*i+b;
        if(!Object.is(mesh[name][at],v[x+stride*j+b]))throw Error('第 '+k+' 段 '+name+' 坐标 '+at+' 在索引合并后改变');
        checks++;
      }};
      equal('p',3,0);equal('n',3,3*n);equal('c',3,6*n);equal('m',1,9*n);equal('w',1,10*n);
    }
    if(info.indices)for(let i=0;i<info.indices.length;i++)assert.equal(o[N+i],o[info.indices[i]]);
  }else{
    assert.equal(part.mesh,mesh);
    bytes=N*44+(info.indices?.byteLength||0);
    checks=N*11;
  }
  measure.push({k,faces:N/3,checks,glass:info.indices?.length||0,bytes,packed:!!info.packed});
  sections.push({k,mesh:part.mesh,info,ms:1.75});
}
let made=0,released=0,cancelled=0,gen=1,fault=false,byHand=0;
const live=new Set(),requests=[];
function book(){const out={gen,id:++made};live.add(out);return out;}
function release(out){assert(live.delete(out),'重复释放 '+out.id);released++;}
Object.assign(G,{generation:()=>gen,lost:()=>false,warmDepth(){},release,
  upload(m){assert(m.p.length>8000);byHand++;return book();},
  stageUpload(m,info){
    const route=!!info.cornerCount,ticket=book();
    let n=0,done=false;
    return {
      step(ms){
        assert(!done);assert.equal(ticket.gen,gen);
        if(route&&fault)throw Error('INJECT_RIDE_UPLOAD_FAILURE');
        if(ms!=null&&++n<3)return null;
        done=true;return ticket;
      },
      cancel(){if(done)return;done=true;cancelled++;release(ticket);}
    };
  }
});
class Worker{
  constructor(src){
    this.routes=JSON.parse(src.match(/\)\((\[[^\]]*\])\);$/)[1]);
    requests.push(this);
  }
  postMessage(index){this.index=index;}
  terminate(){this.stopped=true;}
  ready(){
    const transit=this.routes.map(k=>({...sections[k]}));
    this.onmessage({data:{mesh:{p:new Float32Array(9)},info:{},aprons:{},data:{grid:null},transit,ms:5}});
  }
}
const URL={createObjectURL:b=>b.text,revokeObjectURL(){}};
class Blob{constructor(lines){this.text=lines.join('');}}
Object.assign(ctx,{Worker,Blob,URL});
const cache=A.create(),last=()=>requests.at(-1);
const tick=(n,...ids)=>{for(let i=0;i<n;i++)cache.prepare(ids);};
function request(id,expected=true){
  const index=requests.length;
  tick(1,id);
  assert.equal(requests.length,index+1);
  assert.deepEqual(last().routes,expected?[id===4?0:1]:[]);
}
request(0);
const stale=last();cache.prepare([]);assert(stale.stopped);
stale.ready();assert(!live.size&&!cache.ready(0));
request(0);last().ready();tick(1,0);assert.equal(live.size,2);
cache.prepare([]);assert.equal(live.size,0);assert.equal(cancelled,2);
request(0);last().ready();tick(1,0);
gen++;request(0);assert.equal(cancelled,4);last().ready();
fault=true;tick(1,0);fault=false;
assert(cache.failed(0));assert.equal(live.size,0);assert.equal(cancelled,6);
assert(cache.retry(0));assert(!cache.retry(0));last().ready();
tick(5,0);assert(!cache.ready(0));tick(1,0);assert(cache.ready(0));
const first=cache.link(1);assert.equal(byHand,0);
request(1,false);last().ready();tick(6,1);assert(cache.ready(1));
assert.equal(first,cache.link(1));assert.equal(live.size,2);
const keep=requests.length;
tick(126,1);assert.equal(first,cache.link(1));assert.equal(requests.length,keep);
cache.dispose();assert.equal(live.size,0);
// 井口先于周围地面要求可见，复用同一个上传中的对象，不再造一份。
request(4);last().ready();tick(1,4);
const arrival=cache.link(0);
assert(!!arrival);assert.equal(byHand,0);
tick(10,4);assert(cache.ready(4));assert.equal(cache.link(0),arrival);
assert.equal(live.size,2);cache.dispose();
// 当前层刚请求，地面已从另一处展示了井口。晚返回的对应网格可以直接取消。
request(4);const pier=cache.link(0);assert.equal(byHand,1);
last().ready();tick(8,4);assert(cache.ready(4));
assert.equal(cache.link(0),pier);assert.equal(live.size,2);cache.dispose();
// 未抵达地层前的单段预热。半途退出、第一层就绪后退回旋梯及迟到消息都要收净。
cache.approach(true);const late=last();assert.equal(late.index,-1);assert.deepEqual(late.routes,[0]);
cache.dispose();assert(late.stopped);late.ready();assert.equal(live.size,0);
cache.approach(true);last().ready();cache.approach(true);assert.equal(live.size,1);
cache.dispose();assert.equal(live.size,0);
cache.approach(true);last().ready();
for(let i=0;i<6;i++)cache.approach(true);
const entry=cache.link(0);assert.equal(byHand,1);
request(4,false);last().ready();tick(9,4);assert.equal(live.size,2);
cache.dispose(true);assert.equal(live.size,1);assert.equal(cache.link(0),entry);
cache.dispose();assert.equal(live.size,0);
// 明确没有 Worker 时也能从 4 个双向入口取得静态行程。
ctx.Worker=undefined;
for(let k=0;k<4;k++){
  const model=cache.link(k);assert.equal(cache.link(k),model);
}
assert.equal(byHand,5);assert.equal(cache.debug.issues.length,1);
assert(cache.debug.issues[0].includes('INJECT_RIDE_UPLOAD_FAILURE'));
cache.dispose();assert.equal(live.size,0);assert.equal(made,released);
console.log(JSON.stringify({measure,made,released,cancelled,requests:requests.length,byHand,stages:cache.debug.transit}));
