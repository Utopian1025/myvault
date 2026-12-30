// node scripts/test-tide-reservations.cjs
// 只操纵后台返回的顺序。六站和线路都取正式数据，替换真实绘制为同名部件和刚体，以便验证取消后迟到的回执。
// 这不是画面验收。真实 Worker、上传和首帧由 test-coast-arrival.cjs 另测。
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const P={},ctx=vm.createContext({window:{PP:P,Worker:class{}},performance});
const load=id=>vm.runInContext(fs.readFileSync(path.join(__dirname,'../renderer/js/'+id+'.js'),'utf8'),ctx);
for(const id of ['isle3d','airways','tideway','tideRails'])load(id);
const G=P.g3,A=P.AIRWAYS,T=P.TIDEWAY,awake=[],old=[],live=new Set();
let generation=1,sent=0,upload=0,released=0,serial=0,stale=0,lost=false,season='summer';
const id=(part,k='',lod=0)=>[part,k,lod].join('/');
const jobTag=({part,id:k,index,side,kind,lod})=>id(part,
  part==='rail'?index:part==='mark'?kind+side:['body','truck'].includes(part)?'':k,lod);
function packet(tag,gen=generation){
  const gpu={tag,serial:++serial,count:3,generation:gen};
  live.add(gpu);return gpu;
}
const model=tag=>({p:[1],tag});
P.season=()=>season;P.HORIZON={surfaceSeason:()=>season};
G.generation=()=>generation;G.lost=()=>lost;
G.release=gpu=>{assert(live.delete(gpu),'重复释放 '+gpu.tag);released++;};
G.upload=m=>{upload++;return packet(m.tag);};
P.TIDE_MODELS={make(){return {
  send(description,done){sent++;awake.push({description,done,gen:generation});return true;},
  reset(){old.push(...awake.splice(0));}
};}};
P.TIDE_RAILS.mesh=(part,lod)=>model(id('rail',part.id,lod));
P.TIDEMARKS={mesh:(kind,side,lod)=>model(id('mark',kind+side,lod))};
P.TIDESTOP={mesh:(k,o)=>model(id('station',k,o.lod)),cage:(k,o)=>model(id('summit',k,o.lod)),
  lights:()=>[],hands:()=>model('clock')};
P.TIDE_BRIDGE={make:(st,o)=>model(id('bridge',st.key,o.lod)),lamps:()=>[]};
P.TIDE_CAR={body:o=>model(id('body','',o.lod)),trucks:o=>model(id('truck','',o.lod)),motion:()=>model('headlights')};
load('tideTrack');
const R=P.TIDE_TRACK;
function drain(list,n=Infinity){
  for(const job of list.splice(0,n)){
    const bulk=packet(jobTag(job.description),job.gen);
    job.done(bulk);
    if(list===old){stale++;assert(!live.has(bulk),'取消后才返回的已被重新使用');}
  }
}
function clear(){
  R.reset();drain(old);
  assert(!live.size&&!awake.length&&!R.stats.live,'还有孤立模型');
}
function sample(base,q){
  const scene=[];
  R.shore(scene,base,{q},{time:1.1,lit:.6,snow:season==='winter'});
  assert(scene.length);
  return scene.map(m=>[m.tag,m.site.x,m.site.y,m.site.z,m.site.s,m.site.c,!!m.roof]);
}
const counts={stations:0,refresh:0,other:0,late:0,remote:0};
for(const se of ['summer','winter'])for(const st of T.stops){
  const b=st.island,a={...st.berth},record=JSON.stringify(a);
  const next=T.stops[(st.index+1)%T.stops.length];
  season=se;clear();
  const stop=R.reserve(b,a);
  assert.equal(typeof stop,'function',st.key);
  const requests=awake.length;
  assert(requests>=3);
  assert(!R.reserve(b,a)&&awake.length===requests);
  drain(awake,2);assert.equal(R.stats.live,2);
  stop(false);assert(!awake.length&&!live.size);
  // 原地再次展开，旧部件的回调在新一次请求之后送达，不能覆盖新缓存。
  const keep=R.reserve(b,a);
  assert.equal(awake.length,requests);
  drain(old);assert(!live.size&&awake.length===requests);
  drain(awake);keep(true);stop(false);
  const first=sample(b,a);drain(awake);
  const again=sample(b,a);
  assert.deepEqual(first,again,st.key+' 就位后静态站景变化');
  assert(first.some(m=>m[0]===id('bridge',st.key,0)),st.key+' 桥口没准备精细桥板');
  const before=[sent,upload,released,live.size];
  assert(!R.reserve(next.island,next.berth));
  assert.deepEqual([sent,upload,released,live.size],before,'已在岛上，不应替换已有站点');
  assert.equal(JSON.stringify(a),record,'改变玩家站位');
  counts.stations++;
  for(const enter of ['shore','train','other']){
    clear();const expire=R.reserve(b,a);
    drain(awake,1);
    if(enter==='shore')sample(b,a);
    if(enter==='train')R.prepare(st);
    if(enter==='other')R.approach(next.island,next.berth);
    const active=[live.size,awake.length,old.length];
    expire(false);
    assert.deepEqual([live.size,awake.length,old.length],active,'旧启程签抢走 '+enter+' 正在用的部件');
    drain(awake);assert(live.size>0);
    counts.late++;
  }
  // 渲染上下文换代或丢失，迟到的数据包不得变成本岛岸线。
  clear();const drop=R.reserve(b,a);
  generation++;drain(awake);assert(!live.size);
  drop(false);
  lost=true;assert(!R.reserve(b,a));lost=false;
  clear();counts.refresh++;
}
for(const b of A.all){
  const landing={u:24,v:24,z:0};
  const part=R.reserve(b,landing);
  if(part){
    assert(!['mountain','snow','desert'].includes(b.key),'远岛预取了看不见的站房');
    drain(awake);part(false);counts.other++;
  }else counts.remote++;
  clear();
}
ctx.window.Worker=null;assert(!R.reserve(A.get(null),T.stops[0].berth));
assert(!awake.length&&!live.size&&stale>0&&counts.remote>=3);
console.log(JSON.stringify({...counts,sent,upload,released,stale}));
