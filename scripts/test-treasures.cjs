// node scripts/test-treasures.cjs [证据目录]
// 只用隔离存档。早期八个展柜退场，旅灯、手作、城镇与渔获记录应原样保留。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {boot,hour}=require('./isolated-habitats.cjs');
require('node:os').setPriority(16);
const retired=['candle','seal','shield','jar','bell','astro','boat','shard'];
const canonical=q=>JSON.parse(JSON.stringify(q));
const out=process.argv[2],report={layouts:0,removed:0,fish:[],travel:0};
async function furniture(){
  const {P,load}=require('./isolated-castle.cjs')(),D=P.FURN;
  load('js/souvenir');
  assert(!D.CATS.some(v=>v[0]==='archive'));
  assert(!Object.keys(D.D).some(k=>k.startsWith('display_')));
  const a=await boot(),{e}=a;
  const previous=['home','sea','metro','lake'];
  const ids=['medaka','reef','mackerel','carp'];
  for(let i=0;i<ids.length;i++)a.catch(previous[i],ids[i]);
  e.layoutV=10;
  e.room.c2='shelf';
  e.owned.shelf=1;
  e.keepsakes={
    forest:{glaze:2,finish:1,off:false,room:'library'},
    metro:{glaze:0,finish:2,off:true,room:'living'},
    sea:{glaze:1,finish:0,off:false,room:'cockpit'}
  };
  e.journal={v:1,stamp:{metro:1,forest:1}};
  const normal=[
    {f:'shelf',room:'library',u:34.82,v:9.3,r:1},
    {f:'voyage_forest',room:'library',u:30.2,v:9.3,r:1},
    {f:'voyage_metro',room:'living',u:8.1,v:24.6,r:2},
    {f:'rocker0',room:'living',u:8,v:26.5,r:2}
  ];
  const displays=retired.map((id,i)=>({f:'display_'+id,room:i%2?'library':'living',u:12+i,v:21,r:i%4,tone:i%4}));
  e.layout=[displays[0],normal[0],...displays.slice(1,5),normal[1],null,normal[2],normal[3],...displays.slice(5)];
  e.relics=Object.fromEntries(retired.map(id=>[id,true]));
  e.chartRead=true;
  const legacy=a.copy(),before=JSON.parse(legacy).econ;
  const old=await boot({raw:legacy,at:a.at()});
  assert(!D.startHome(old.e));
  assert.deepEqual(canonical(D.layout(old.e)),normal);
  assert.strictEqual(D.layout(old.e),old.e.layout);
  assert(!old.e.relics&&!Object.hasOwn(old.e,'chartRead'));
  for(const name of ['dex','bag','owned','room','journal','keepsakes','metro','fish','tank']){
    assert.deepEqual(canonical(old.e)[name],before[name],name+' 迁移后有变化');
  }
  assert.equal(old.e.layoutV,10);
  P.econ.E=()=>old.e;
  const all=P.SOUVENIR.catalog(),owned=D.owned(old.e);
  assert(all.length>=21&&all.some(x=>x.id==='voyage_metro'&&x.placed));
  assert(!owned.includes('voyage_forest')&&!owned.includes('voyage_metro'));
  assert(owned.includes('voyage_sea')&&owned.includes('shelf'));
  const second=await boot({raw:old.copy(),at:a.at()});
  assert.deepEqual(canonical(D.layout(second.e)),normal);
  assert.deepEqual(canonical(second.e.dex),before.dex);
  assert(!second.e.relics&&!Object.hasOwn(second.e,'chartRead'));
  report.travel=all.length;report.fish=Object.keys(second.e.dex);
  report.layouts++;report.removed+=retired.length;
  for(const id of retired){
    const mixed={layout:[{f:'display_'+id},...normal],relics:{[id]:true,elsewhere:17},chartRead:false};
    assert.deepEqual(D.layout(mixed),normal);
    assert.deepEqual(mixed.relics,{elsewhere:17});
    report.layouts++;report.removed++;
  }
  const empty={layout:displays,layoutV:10};
  assert.equal(D.layout(empty).length,0);
  assert(!D.startHome(empty),'不能把旧存档误当新家');
  report.layouts++;report.removed+=retired.length;
}
async function ordinaryPond(){
  const a=await boot(),{P,e}=a,C=P.CRAFT;
  assert(C.SHRIMP.how.includes('林间泉'));
  assert(C.FIND.some(q=>q.where==='pond'&&q.pop==='blood'&&q.how.includes('林间泉')));
  e.eco.log.unshift({t:a.at(),msg:'一对野鸭落到了古城之池里'},{t:a.at()-1,msg:'树根泉池边留下了鸭脚印'});
  const history=P.ECO.html();
  assert(history.includes('林间泉边留下了鸭脚印')&&history.includes('一对野鸭落到了林间泉里')&&!/古城之池|树根泉池/.test(history));
  P.econ.give('bait_shrimp',20);
  const population=e.eco.pop.shrimp;
  C.trapSet();a.advance(-4*hour);
  const rewind=C.trapGet();
  assert(rewind.h===0&&rewind.n===0&&e.bag.bait_shrimp===20);
  assert.equal(e.eco.pop.shrimp,population);
  C.trapSet();a.advance(4*hour);
  const empty=C.trapGet();
  assert(empty.h===0&&empty.n===0);
  assert.equal(e.eco.pop.shrimp,population);
  C.trapSet();a.advance(2*hour);
  const placed=C.trap().t;
  C.trapSet();assert.equal(C.trap().t,placed);
  const loaded=await boot({raw:a.copy(),at:a.at()+2*hour});
  const p=loaded.e.eco.pop.shrimp,basket=loaded.P.CRAFT.trapGet();
  assert(basket.n>0&&basket.h===4);
  assert.equal(loaded.e.bag.bait_shrimp,20+basket.n);
  assert(loaded.e.eco.pop.shrimp<p);
  assert.equal(loaded.P.CRAFT.trapGet(),null);
  report.trap={rewind,empty,basket};
}
(async()=>{
  await furniture();
  await ordinaryPond();
  if(out){
    fs.mkdirSync(out,{recursive:true});
    fs.writeFileSync(path.join(out,'legacy-layout.json'),JSON.stringify(report,null,2));
  }
  console.log('PASS',JSON.stringify(report));
})().catch(err=>{console.error(err);process.exitCode=1;});
