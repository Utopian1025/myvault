// 时间、候选池和库存用有种子的模拟。结算与真实图鉴、页面另由 test-brook-play 覆盖。
'use strict';
const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
let hour=12,season='summer',wet=0,abundance=1,n=0,seed=3987;
const controls=Object.create(Math);
controls.random=()=>((seed=Math.imul(48271,seed)>>>0)/4294967296);
const e={bag:{}},log=[];
const P={U:{},G:{save:{settings:{}}},ui:{toast:s=>log.push(s)},econ:{E:()=>e,give:(id,m)=>{
  if((e.bag[id]||0)+m<0)throw Error('负库存 '+id);
  e.bag[id]=(e.bag[id]||0)+m;
}},save:{soon(){}},ECO:{fishK:()=>abundance},env:{at:()=>({season,fx:{rain:wet}})}};
const context=vm.createContext({window:{PP:P},Math:controls,Date:class extends Date{getHours(){return hour;}}});
for(const k of ['fishdex','angling'])vm.runInContext(fs.readFileSync(path.join(__dirname,'../renderer/js/'+k+'.js'),'utf8'),context,{filename:k});
const A=P.ANGLING,D=P.FISHDEX;
const ledger=[];
D.caught=(p,sp,f)=>{ledger.push([sp.id,f.scene,f.kind]);return sp;};
const types={home:'pond',brook:'river',forest:'river',mountain:'river',jungle:'river',lake:'lake',desert:'lake',
  savanna:'lake',snow:'polar',antarctic:'polar',cave:'cave',undergrove:'cave',metro:'sea',sea:'sea',beach:'sea'};
const ids=new Set(),water={};
function bite(f){
  assert.equal(f.ph,'fly');A.tick(f,f.t0+601);assert.equal(f.ph,'wait');
  A.tick(f,f.come);assert.equal(f.ph,'come');A.tick(f,f.arrive);
  for(let tries=0;f.ph==='nibble'&&tries<10;tries++)A.tick(f,f.probe);
  assert.equal(f.ph,'bite');assert(f.biteEnd>f.arrive);
  return f;
}
for(const [scene,kind] of Object.entries(types)){
  assert.equal(A.kindOf(scene),kind);
  for(season of ['spring','summer','autumn','winter'])for(hour of [6,12,18,22])for(wet of [0,1]){
    const pool=D.pool(kind,scene),real=pool.filter(([f])=>!['junk','letter'].includes(f.eff));
    assert(real.length,'没有对应生物 '+JSON.stringify({scene,kind,season,hour,wet}));
    (water[kind]??=new Set());
    for(const [f,w] of pool){
      assert(D.lives(f,kind)&&w>0);
      assert(!f.season||f.season.includes(season));
      ids.add(f.id);water[kind].add(f.id);
    }
    for(const k of [null,...Object.keys(D.BAIT)]){
      e.bag={};e.lureUses=0;
      if(k)e.bag[D.BAIT[k].item]=1;
      const f=bite(A.start({scene,kind},k,123));
      const old=ledger.length,got=A.reel(f,{},f.biteEnd);
      assert(pool.some(([sp])=>sp===got),scene+' 物种错误');
      assert.equal(A.reel(f,{},f.biteEnd),null);A.tick(f,f.biteEnd+1);
      assert.equal(ledger.length,old+1);
      if(k==='lure')assert.equal(e.lureUses,7);
      else if(k)assert.equal(e.bag[D.BAIT[k].item],+(k==='minnow'&&['minnow','medaka'].includes(got.id)));
      n++;
    }
  }
}
assert.deepEqual(D.FISH.map(f=>f.id).filter(k=>!ids.has(k)).join(','),'');
const here={scene:'brook',kind:'river'};
const old=ledger.length;
e.bag={bait_worm:1};
for(const bad of [null,{scene:'home',kind:'river'},{scene:'metro',kind:'cave'},{kind:'sea'},{scene:'constructor',kind:'toString'}])
  assert.equal(A.start(bad,'worm',0),null);
for(const k of ['toString','constructor','madeUp','lure','',{},[]])assert.equal(A.start(here,k,0),null);
const early=A.start(here,'worm',1);
assert.equal(A.reel(early,{},200),null);assert.equal(e.bag.bait_worm,1);
const late=bite(A.start(here,'worm',1));
assert.equal(A.reel(late,{},late.biteEnd+1),null);
assert.equal(e.bag.bait_worm,0);assert.equal(A.start(here,'worm',124),null);
e.bag={bait_lure:2};e.lureUses=0;
for(let i=0;i<16;i++){
  const f=bite(A.start(here,'lure',100));A.tick(f,f.biteEnd+1);A.tick(f,f.biteEnd+100);
  assert.equal(f.ph,'flee');assert.equal(e.bag.bait_lure,Math.ceil((15-i)/8));assert.equal(e.lureUses,(15-i)%8);
  A.tick(f,f.biteEnd+3000);
  assert.equal(f.closed,i===15);
  assert.equal(A.reel(f,{},f.biteEnd+3000),null);
}
assert.equal(A.start(here,'lure',0),null);
e.bag={bait_worm:1};
const missing=bite(A.start(here,'worm',0));e.bag.bait_worm=0;
assert.equal(A.reel(missing,{},missing.biteEnd),null);
assert.equal(ledger.length,old);
const empty=bite(A.start(here,null,0));
abundance=0;
assert.equal(A.start(here,null,0),null);
A.tick(empty,empty.biteEnd+100);A.tick(empty,empty.biteEnd+3500);
assert(empty.closed);assert.equal(ledger.length,old);
console.log(JSON.stringify({passed:true,cycles:n,kindPools:Object.fromEntries(Object.entries(water).map(([k,set])=>[k,set.size])),species:ids.size,lure:16,empty:true,early:true,late:true}));
