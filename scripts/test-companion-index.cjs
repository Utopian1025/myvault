// node scripts/test-companion-index.cjs OUT
// 对实际桌面开关、序列化、错位贴表、跨层搬毯和每帧只能分到一个块的兼容路径做独立检查。
'use strict';
const {P,load,econ,context}=require('./isolated-castle.cjs')(),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const out=process.argv[2];assert(out);fs.mkdirSync(out,{recursive:true});
load('js/homePets');load('js/gateBuilder');
const H=P.HOME_PETS,F=P.FORT,G=P.G,mats=P.g3.MAT,levels=F.Z;
const hero={d:{id:'private-actor-name',ownHome:'castle'}},friend={d:{id:'private-pet-name',ownHome:'castle'}};
P.mainPet=()=>hero;G.all=[hero];G.pets=[hero];
const args=()=>P.GATE_BUILDER.houseInput({furn:[],season:'summer',snow:false},econ);
const modes=[];
function mark(desc,result){
  const a=args();assert.equal(a.home.footing,result,desc);
  assert(!JSON.stringify(a).includes('private-'));
  modes.push([desc,result]);
}
mark('solo',false);G.all.push(friend);mark('miniThenExpand',true);
friend.d.trip=true;mark('away',false);friend.d.trip=false;
friend.d.hidden=true;mark('hidden',false);friend.d.hidden=false;G.pets=[...G.all];
mark('both',true);G.save.settings.pet3d=false;mark('flat',false);G.save.settings.pet3d=true;
G.save.settings.allAway=true;mark('resting',false);G.save.settings.allAway=false;
// 与正式 Worker 一样，函数只能访问参数和环境内建对象。
const build=vm.runInNewContext('('+H.floorIndex.toString()+')',{performance});
const rooms=['hall','living','bedroom'].map((room,i)=>{
  const {c,lv}=F.RM[room],z=levels[lv],[u,v]=F.toW(F.frameOf(room),c[0],c[1]);
  return {u,v,z,lv,it:{room,f:'rugrun',u:c[0],v:c[1],r:i%4}};
});
const sample=(delta=0,small=false)=>{
  const n=small?3:12297,m={p:new Float32Array(9*n),m:new Float32Array(3*n).fill(2),w:new Float32Array(3*n)};
  for(let j=0;j<n;j++){
    const {u,v,z}=rooms[j%3],h=j<3?z+delta:z-.174;
    m.p.set([u-1,v-1,h,u+1,v-1,h,u,v+1,h],9*j);
  }
  return m;
};
function send(m){
  const d=m.courtDeck=build(m,Infinity,mats,levels);
  const bytes=d.bins.byteLength+d.refs.reduce((a,b)=>a+b.byteLength,0);
  const copy=structuredClone(m,{transfer:[m.p,m.m,m.w,d.bins,...d.refs].map(a=>a.buffer)});
  assert(!m.p.length&&!d.bins.length);
  const k=copy.courtDeck;
  assert(k.src===copy.p&&k.tags===copy.m&&k.wind===copy.w);
  return {copy,k,bytes};
}
const first=send(sample()),second=send(sample(.071));
const table=H.deck(first.copy,0);assert.equal(table.main,first.k);
const b=H.deck(second.copy,0);assert.equal(b.main,second.k);assert.notEqual(b.main,table.main);
for(const q of rooms)assert(Math.abs(H.footing(q,b)-q.z-.071)<.001);
// 快速把同一张地毯从一层搬到二层、三层，转向、收起，重复八轮。中间穿插另一份几何。
let changes=0;const rows=[];
for(let i=0;i<8;i++)for(const j of [0,2,1,-1]){
  first.copy.fitting={mesh:F.furnitureMesh({furn:j<0?[]:[{...rooms[j].it,r:i%4}]})};
  const t=H.deck(first.copy,0);
  assert.equal(t.main,table.main);assert(t.ready);
  const rise=rooms.map(q=>H.footing(q,t)-q.z);
  for(let k=0;k<3;k++)assert(Math.abs(rise[k]-(j===k?.2024:0))<.001,JSON.stringify({i,j,k,rise}));
  const revisit=H.deck(second.copy,0);
  for(const q of rooms)assert(Math.abs(H.footing(q,revisit)-q.z-.071)<.001);
  rows.push({i,j,rise});changes++;
}
// 错配上次施工的表、替换材料或风摆权值，不允许用旧表抬脚。
const bad=sample(.136,true);bad.courtDeck=second.k;
let verify=H.deck(bad,0);assert.notEqual(verify.main,b.main);
assert(Math.abs(H.footing(rooms[0],verify)-.136)<.001);
bad.w=bad.w.map(()=>.123);const leaf=H.deck(bad,0);
assert.notEqual(leaf.main,verify.main);assert.equal(leaf.main.n,0);
bad.w=bad.w.map(()=>0);bad.m=bad.m.map(()=>mats.leaf);
const grass=H.deck(bad,0);assert.equal(grass.main.n,0);
bad.m=bad.m.map(()=>2);
verify=H.deck(bad,0);assert.notEqual(verify.main,grass.main);assert(verify.main.n>0);
// 每次预算为零模拟长帧。只准前进一个块，避免首个时钟检查就无限停步。
const slow=sample();let count=0,done=0,last;
do{
  last=H.deck(slow,0);
  assert(last.main.checked>done&&last.main.checked<=done+512*9);
  done=last.main.checked;count++;
  assert(count<28);
}while(!last.ready);
for(const q of rooms)assert(Math.abs(H.footing(q,last)-q.z)<.001);
assert.equal(last.main.n,table.main.n);
// 分组网格检查预览、优先区、跨门和一次只有一个小批次可用的情况。
// 一组做四个庭院，一组只改风权重。外岛不打开开关，连包围表也不创建。
function spaced(tag=true){
  const m=sample(),size=m.p.length/9;
  for(let i=0;i<size;i++){
    const j=i%5,u=(i>>9)%2?5:37,v=(i>>10)%2?5:39;
    const z=j<3?levels[j+1]:0,raise=i%7?.114:.159;
    m.p.set([u-1,v-1,z+raise,u+1,v-1,z+raise,u,v+1,z+raise],i*9);
  }
  m.c=new Float32Array(m.p.length).fill(.638);m.n=new Float32Array(m.p.length);
  if(tag)m.courtHint=true;
  P.g3.staticIndex(m);
  return m;
}
assert.equal(spaced(false).courtHint,undefined);
const preview=spaced(),hint=preview.courtHint;
assert(hint.scope.length===6*Math.ceil(preview.p.length/hint.size));
const complete=H.floorIndex({p:preview.p,m:preview.m,w:preview.w},Infinity,mats,levels);
const firstSector=H.deck(preview,0);assert(!firstSector.ready);
let stages=0,prevN=firstSector.main.n;
for(const [u,v,lv] of [[5,5,1],[5,5,1],[37,39,3],[5,39,1],[37,5,2],[37,39,2]]){
  const q={u,v,lv,z:levels[lv]};
  const a=H.support(firstSector,{},q);
  assert.equal(a.root,H.footing(q,{main:complete,ready:true}));
  assert.equal(a.at(u,v),a.root);
  if(stages===1)assert.equal(prevN,firstSector.main.n);
  prevN=firstSector.main.n;stages++;
}
assert(firstSector.main.used.some(x=>x));
const covered=firstSector.main.used.filter(x=>x).length;
const final=H.deck(preview,Infinity);
assert.equal(final.main.n,complete.n);assert(!preview.courtHint&&!final.main.hint&&!final.main.rooms);
const loose=spaced();loose.p=loose.p.map(v=>v);
const alt=H.deck(loose,0);assert(!alt.main.hint);
const next=[],pending=spaced();
context.window.requestIdleCallback=work=>next.push(work);
const anchor={u:5,v:5,lv:1,z:0};
let open=true,queued=0;
function run(left){
  const f=next.shift();assert(f);
  f({timeRemaining:()=>left,didTimeout:false});queued++;
}
H.prepareFeet(pending,()=>anchor,()=>open);
run(.101);assert.equal(next.length,1);
run(2.37);assert(next.length<=1);
open=false;
if(next.length)run(1.3);
assert.equal(next.length,0);
open=true;
H.prepareFeet(pending,()=>anchor,()=>open);
while(next.length&&queued<128)run(2.37);
assert.equal(next.length,0);
const ready=H.deck(pending,0);assert(ready.ready);assert.equal(ready.main.n,complete.n);
const priority={stages,covered,queued,bytes:hint.scope.byteLength,entries:complete.n};
const result={modes,changes,rows,priority,slices:count,bytes:first.bytes,peakMiB:process.resourceUsage().maxRSS/1024};
fs.writeFileSync(path.join(out,'index.json'),JSON.stringify(result,null,2));console.log({changes,count,modes:modes.length});
