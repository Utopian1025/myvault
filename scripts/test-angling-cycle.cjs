// 时间、候选池和库存用有种子的模拟。结算与真实图鉴、页面另由 test-brook-play 覆盖。
'use strict';
const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
let hour=12,season='summer',wet=0,abundance=1,n=0,seed=3987;
const controls=Object.create(Math);
controls.random=()=>((seed=Math.imul(48271,seed)>>>0)/4294967296);
const e={bag:{}},log=[];
const P={U:{rand:(a,b)=>a+(b-a)*controls.random()},G:{save:{settings:{}}},ui:{toast:s=>log.push(s)},econ:{E:()=>e,give:(id,m)=>{
  if((e.bag[id]||0)+m<0)throw Error('负库存 '+id);
  e.bag[id]=(e.bag[id]||0)+m;return true;
}},save:{soon(){}},ECO:{fishK:()=>abundance},env:{at:()=>({season,fx:{rain:wet}})}};
const context=vm.createContext({window:{PP:P},Math:controls,Date:class extends Date{getHours(){return hour;}}});
for(const k of ['basinSurvey','fisheries','fishdex','angling'])vm.runInContext(fs.readFileSync(path.join(__dirname,'../renderer/js/'+k+'.js'),'utf8'),context,{filename:k});
const A=P.ANGLING,D=P.FISHDEX;
const ledger=[],recordCatch=D.caught;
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
      // 这段仅替换图鉴结算，所以每次真咬钩均扣一份饵。保留小鱼能否回到背包的实测在下方。
      else if(k)assert.equal(e.bag[D.BAIT[k].item],0);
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
// 桌面暗潭有独立的可点水面。三维泉池通过玩家勾选放流，不能借用地下水系的盲鱼。
// 两地的真实水深、热区点击、图鉴画面另见 test-angling-springs.cjs。
assert(water.cave.has('caver'));
for(const kind of ['pond','lake','sea','river','polar'])assert(!water[kind].has('caver'));
const reachable=new Set(['pond','sea','lake','river','polar'].flatMap(kind=>[...water[kind]]));
assert.equal(D.FISH.filter(f=>!reachable.has(f.id)).map(f=>f.id).join(','),'caver');
const moon=D.BY.caver,actor={x:2,y:2,n:{fun:20}},released=[],events=[],depleted=[];
let card;
P.G.pets=[];P.G.S=1;P.fx=()=>{};P.U.rand=(a,b)=>(a+b)/2;
P.ECO.rng=()=>.5;P.ECO.caught=id=>depleted.push(id);
P.quest={on:(k,detail)=>events.push([k,detail.place,detail.desktop,detail.release])};
P.AQUA={paint:id=>id};
// 仅模拟画布和定时器，不改抽取、消耗、图鉴和奖励。3D 走收获签，2D 走卡片。
context.document={createElement:()=>({remove(){},setAttribute(name,value){assert.equal(name,'role');assert.equal(value,'status');},classList:{add(){}},querySelector:()=>({getContext:()=>({drawImage:id=>assert.equal(id,moon.id)})})}),
  getElementById:()=>({appendChild:el=>{card=el.innerHTML;}})};
context.requestAnimationFrame=f=>f();context.clearTimeout=context.setTimeout=()=>{};
D.caught=recordCatch;abundance=1;season='summer';hour=12;wet=0;e.bag={bait_blood:3};
assert.match(D.html(),/桌面小景的林下暗潭或洞穴/);
for(const scene of ['cave','undergrove','home']){
  const kind=A.kindOf(scene),desktop=scene!=='home',before=actor.n.fun;
  const target=desktop?moon:D.BY.medaka;
  let line;
  for(let i=0;i<300;i++){
    line=A.start({scene,kind,desktop,firstPerson:!desktop,letGo:!desktop},'blood',0);
    if(line?.sp===target)break;
  }
  assert.equal(line?.sp,target,'红虫未能引来'+target.name+' '+scene);
  bite(line);card=null;
  const fish=A.reel(line,actor,line.biteEnd);
  assert.equal(fish.id,target.id);assert.equal(fish.release,true);assert.equal(fish._size,line.body.cm);
  assert.notEqual(fish,target);assert.equal(target._size,undefined,'不能把一尾鱼的尺寸写进整类图鉴');
  assert.equal(!!target.release,desktop);
  assert.equal(A.reel(line,actor,line.biteEnd),null);
  assert.equal(actor.n.fun,before+(desktop?target.n:0));
  assert.equal(e.dex[target.id].site,scene);
  assert.equal(e.dex[target.id].water,kind);
  assert.deepEqual(events.at(-1),['fish',desktop?scene:'castle',desktop,true]);
  if(desktop){assert.match(card,/月砂盲鱼/);assert.match(card,/已放流/);assert.equal(line.receipt,undefined);}
  else {assert.equal(card,null);assert.equal(line.receipt.water,'林间泉');assert.match(line.receipt.reward,/已放流/);}
  assert.doesNotMatch(card||line.receipt.reward,/鲜鱼/);
  released.push(scene);
}
assert.equal(e.bag.bait_blood,0);assert.equal(e.bag.fish_fresh,undefined);assert.equal(e.bag.bait_minnow,undefined);
assert.equal(depleted.length,0);
assert.equal(e.dex.caver.n,2);assert.equal(e.dex.caver.waters.cave,2);assert.equal(e.dex.caver.waters.pond,undefined);
assert.equal(e.dex.medaka.n,1);assert.equal(e.dex.medaka.waters.pond,1);
// 同一尾鱼只能有一个去向。真用活鱼饵钓起小鱼，收下、勾选放流、鱼缸满后都不能重领。
const stock=[];
for(const [id,release,full] of [['minnow',false,false],['medaka',false,false],['minnow',true,false],['medaka',true,false],['medaka',false,true]]){
  e.bag={bait_minnow:1};
  e.tank=full?Array(6).fill('medaka'):[];e.tankOrigins=[];
  const scene='home',kind='pond';
  let f;
  for(let attempt=0;attempt<500;attempt++){
    f=A.start({scene,kind,firstPerson:true,letGo:release},'minnow',0);
    if(f?.sp.id===id)break;
  }
  assert.equal(f?.sp.id,id);bite(f);
  const before=depleted.length,got=A.reel(f,actor,f.biteEnd);
  assert.equal(got.id,id);
  const returned=release||full;
  assert.equal(!!got.release,returned);
  assert.equal(e.bag.bait_minnow,+(!returned&&id==='minnow'));
  assert.equal(e.tank.length,full?6:+(!returned&&id==='medaka'));
  assert.equal(e.bag.fish_fresh,undefined);
  assert.equal(depleted.length,before+Number(!returned));
  assert.match(f.receipt.reward,full?/鱼缸已满.*已放流/:release?/已放流/:id==='medaka'?/鱼缸/:/活麦穗鱼/);
  const snapshot=JSON.stringify([e.bag,e.tank,e.tankOrigins,e.dex]);
  assert.equal(A.reel(f,actor,f.biteEnd),null);
  assert.equal(snapshot,JSON.stringify([e.bag,e.tank,e.tankOrigins,e.dex]));
  stock.push([id,!!got.release,e.tank.length,e.bag.bait_minnow,f.receipt.reward]);
}
console.log(JSON.stringify({passed:true,stock,cycles:n,kindPools:Object.fromEntries(Object.entries(water).map(([k,set])=>[k,set.size])),species:ids.size,lure:16,empty:true,early:true,late:true,released}));
