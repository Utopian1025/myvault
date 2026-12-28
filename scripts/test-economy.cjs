// 全部使用内存中的隔离存档。模拟时钟前进、回拨和读档，不读玩家数据。
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
let now=+new Date(2026,6,10,11,1),where=null,main=null,fp=null,uid=0,raw=null,saves=0,events=[],toasts=[],notes=[];
const MIN=60000,DAY=86400000,hours=h=>h*60*MIN;
class Clock extends Date{constructor(...a){super(...(a.length?a:[now]));}static now(){return now;}}
const PP={
  U:{clamp:(x,l,h)=>Math.min(h,Math.max(l,x)),uid:()=>'u'+(++uid),rand:(a,b)=>(a+b)/2,pick:v=>v[0]},
  g3:{MAT:{}},WILDLANDS:{},G:{all:[],pets:[],items:[],isle:false,W:1000},ACTIONS:{},SCENES:{},started:true,
  env:{get:()=>({weather:{kind:'sun'}})},season:()=>'summer',
  isle:{dest:()=>where,fpState:()=>fp,fpCanEat:()=>fp?.ready},fpOwns:p=>fp?.p===p,mainPet:()=>main,
  ui:{toast:(s,k)=>toasts.push(s)},diary:{add:(p,s,k)=>notes.push([p.d.id,s,k])},
  journal:{note:(kind,data)=>events.push({kind,...data})},quest:{on:(kind,data)=>events.push({kind,...data})},
  SPECIES:{cat:{name:'小猫'},rabbit:{name:'兔子'},dog:{name:'小狗'}},Pet:{create:sp=>pet('u'+(++uid),sp)},
  addPet(p){G.all.push(p);PP.syncPets();},syncPets(){G.pets=G.all.filter(p=>!p.d.trip);},randomName:()=>'小小'
};
const G=PP.G, storage={getItem:()=>raw,setItem(k,data){raw=data;saves++;}};
const sandbox=vm.createContext({window:{PP,addEventListener(){}},setTimeout(){},clearTimeout(){},setInterval(){},localStorage:storage,Date:Clock,console});
function load(name){
  const full=path.resolve(__dirname,'../renderer/js/'+name+'.js');
  vm.runInContext(fs.readFileSync(full,'utf8'),sandbox,{filename:full});
}
for(const name of ['save','econ','craft','civ','life','coffee','country','vellora','metroGoods','portEconomy','metro','isleRoots','metroTerrain','coveHouses','tideGardens','craftyards','metro3d','brook3d','gateCrown3d','dest3d','fieldwork'])load(name);
const C=PP.econ,E=C.E,L=PP.LIFE,V=PP.CIV,M=PP.METRO;
function pet(id,species='cat',saved){
  const d=saved||{id,name:id,species,stats:{feeds:0,gifts:0,tricks:0},affection:20,trust:80,needs:{
    hunger:58,thirst:60,energy:90,bladder:88,battery:72,fun:70,social:52
  }};
  return {d,name:d.name,n:d.needs,x:10,lane:0,addAff(n){d.affection+=n;},
    interrupt(){this.action=null;},run(name){this.action=name;this.allowed=PP.fpAllow;}};
}
function fresh(){
  where=null;fp=null;events=[];toasts=[];notes=[];
  G.isle=false;G.save={settings:{pace:1},savedAt:now,pets:[],diary:{},flags:{}};
  main=pet('麦芽');G.all=[main,pet('云杉','rabbit')];PP.syncPets();
  return {p:main,q:G.all[1],e:E()};
}
function reload(){
  G.save=JSON.parse(raw);G.all=G.save.pets.map(d=>pet(d.id,d.species,d));main=G.all[0];PP.syncPets();
  return {p:main,q:G.all[1],e:E()};
}
const report={};
function section(key,run){
  try{report[key]=run()??true;}
  catch(error){console.error('未通过 '+key);throw error;}
}
function last(kind,p,id,place){
  const ev=events.at(-1);assert.equal(ev.kind,kind);assert.equal(ev.pet,p);
  assert.equal(ev.id,id);assert.equal(ev.place,place);
}
function stable(f){
  const bag=JSON.stringify(E().bag),fish=E().fish,n=events.length;
  assert(!f());assert.equal(JSON.stringify(E().bag),bag);assert.equal(E().fish,fish);assert.equal(events.length,n);
}
section('新家花房只送一株可照看的风铃草',()=>{
  const {e}=fresh();
  G.isle=true;
  for(const k of [0,1,2])assert.equal(L.potInfo(k),null);
  const seed=L.potInfo(3);
  assert.equal(seed.id,'bellflower');assert.equal(seed.stage,2);assert(!seed.pol&&!seed.wet);
  assert(L.potWater(3));assert(L.potPollinate(3));
  now+=hours(1);
  assert.equal(L.potInfo(3).stage,3);
  assert(L.potHarvest(3));assert(C.has('r_bellflower')&&C.has('p_bellflower'));
  const saved=JSON.parse(JSON.stringify(e));
  G.save.econ=saved;
  assert.equal(L.potInfo(3),null);
  assert(L.potSow(3,'bellflower'));assert.equal(L.potInfo(3).stage,0);
  delete saved.welcomed;E();
  assert.equal(L.potInfo(3).stage,0,'不覆盖已经用过的花盆');
});
section('新档与库存',()=>{
  const {e}=fresh();
  assert.equal(e.fish,30);assert.equal(C.count('s_carrot'),2);assert.equal(C.count('biscuit'),2);
  assert.equal(V.storage('carrot').fresh,2);assert(V.st().batches.carrot);
  assert(C.give('biscuit',-2));e.fish=0;now+=3*DAY;
  assert.equal(E().fish,0);assert.equal(C.count('biscuit'),0);
  assert(!C.onFocusDone(NaN));assert(C.onFocusDone(25));assert.equal(e.fish,5);
  for(const n of [0,-20,3.5,NaN,Infinity,'8',Number.MAX_SAFE_INTEGER]){
    stable(()=>C.give('carrot',n));stable(()=>C.sell('carrot',n));stable(()=>C.make({carrot:n},'biscuit'));
  }
  for(const k of ['none','constructor','toString','__proto__','']){
    stable(()=>C.give(k));stable(()=>C.sell(k));stable(()=>C.buy(k));
    stable(()=>C.make({carrot:1},k||'invalid'));
  }
  stable(()=>C.make({carrot:1,henegg:1},'biscuit'));stable(()=>C.buy('bed'));stable(()=>C.buy('painting'));
  assert(C.sell('carrot',1));assert.equal(e.fish,9);assert.equal(C.count('carrot'),1);
  assert(C.give('berry',Number.MAX_SAFE_INTEGER));stable(()=>C.make({carrot:1},'berry'));
  assert(C.give('berry',-Number.MAX_SAFE_INTEGER));assert.equal(C.count('berry'),0);
  return {starter:30,food:C.count('carrot')};
});
section('维洛拉采购与价格',()=>{
  const {p,e}=fresh();where='metro';G.isle=true;e.fish=600;
  const m=M.tick();assert.equal(M.ids.length,70);
  for(const id of M.ids){
    assert(M.source(id)?.pk);stable(()=>C.buy(id));
    const g=M.goods[id],old=m.stock[id];
    for(const q of [0,1,g.cap]){
      m.stock[id]=q;assert(M.trade(m,id).unit>=(C.ITEMS[id].sell||0),id+' 可反复倒卖');
    }
    m.stock[id]=old;
  }
  for(const id of ['kit_oak','kit_clay','kit_glass'])assert.equal(M.source(id).pk,7403);
  assert(C.buy('bow'));assert(C.wear(p,'bow'));assert.equal(p.d.outfit,'bow');stable(()=>C.buy('bow'));
  for(const [k] of C.TRICKS){assert(C.chooseTrick(p,k));assert.equal(p.d.trick,k);}
  stable(()=>C.chooseTrick(p,'prototype'));stable(()=>C.wear(p,'crown'));
  return {goods:M.ids.length,sites:new Set(M.ids.map(id=>M.source(id).pk)).size};
});
section('喂食与主角控制',()=>{
  const {p,q,e}=fresh();where='lake';G.isle=true;fp={p,ready:true};PP.fpAllow=false;
  assert(PP.feedPet(p,'water'));assert.equal(events.length,0);assert(!PP.feedPet(p,'water'));
  assert(PP.feedPet(p,'food'));last('feed',p,'food','lake');assert(!PP.feedPet(p,'food'));
  const n=events.length,stats=p.d.stats.feeds;
  C.give('honey');assert(C.feedItem(p,'honey'));assert.equal(events.length,n);assert.equal(p.d.stats.feeds,stats);
  C.give('sunflower');stable(()=>C.feedItem(p,'sunflower'));assert(C.offerGift(p,'sunflower'));last('gift',p,'sunflower','lake');
  for(const id of ['fish_fresh','kit_oak','bait_leaf','coffeeDairy','s_carrot']){
    C.give(id);stable(()=>C.feedItem(p,id));stable(()=>C.offerGift(p,id));
  }
  const t=toasts.length;
  assert(C.feedItem(p,'biscuit',{silent:true}));last('feed',p,'biscuit','lake');assert.equal(toasts.length,t);
  assert(p.allowed);assert.equal(PP.fpAllow,false);assert.equal(p.fpFood,'biscuit');assert.equal(p.action,'fed');
  p.action='fish';fp.ready=false;assert(C.feedItem(p,'biscuit'));assert.equal(p.action,'fish');
  assert.equal(C.growth(p).foods.length,1);assert.equal(C.growth(p).gifts.length,1);
  assert.equal(C.growth(q).count,0);stable(()=>C.offerGift(q,'carrot'));
  fp={p:q,ready:true};assert.equal(C.main(),q);assert(L.cook('carrotsoup'));last('cook',q,'d_carrotsoup','castle');
  assert(!C.startTrip(q,'forest',15));assert(!C.startTrip(p,'forest',15));
  assert.equal(e.cooked.carrotsoup,1);
  return {feeds:p.d.stats.feeds,gifts:p.d.stats.gifts,actor:q.name};
});
section('封坛与揭盖只各结算一次',()=>{
  const {e}=fresh(),r=PP.CRAFT,t=now;
  const batch=r.RECIPES.find(k=>k.id==='pickle');
  C.give('cabbage',2);
  const prev=C.count('cabbage'),food=C.count('pickle');
  assert.equal(r.jar(),'learn');assert(!r.tendJar('pack'));assert(!r.make(batch));
  V.st().know.ferment=now;
  assert.equal(r.jar(),'pack');assert(r.tendJar('pack'));assert(!r.tendJar('pack'));
  assert.equal(C.count('cabbage'),prev-2);
  const waited=now+30*MIN;
  assert.equal(e.pickleAt,waited);
  PP.save.write();reload();now=waited-1;
  assert.equal(r.jar(),'rest');assert(!r.tendJar('lift'));assert.equal(C.count('pickle'),food);
  now++;assert.equal(r.jar(),'lift');assert(r.tendJar('lift'));assert(!r.tendJar('lift'));
  assert.equal(C.count('pickle'),food+3);assert(!E().pickleAt);
  now=t;return {offline:true,cabbage:2,pickle:3};
});
section('餐桌的两口与腌菜间的一小碟',()=>{
  let {p,q}=fresh();
  p.action='fp';p.n.hunger=0;
  const id='d_carrotsoup',cal=C.ITEMS[id].hunger;
  C.give(id,2);C.give('pickle',1);
  assert(!C.tableBite(p,id,{finish:true}));
  assert(C.tableBite(p,id));
  assert.equal(C.count(id),1);assert.equal(p.n.hunger,cal*.5);assert.equal(C.tableLeft(p),id);
  assert.equal(p.action,'fp');
  assert(!C.tableBite(p,id));assert.equal(C.count(id),1);
  assert(!C.tableBite(q,id,{finish:true}));assert.equal(C.tableLeft(q),null);
  assert.equal(p.d.stats.feeds,1);assert(!C.tableBite(p,'stone'));
  PP.save.write();({p,q}=reload());
  assert.equal(C.tableLeft(p),id);assert.equal(C.tableLeft(q),null);
  assert(C.tableBite(p,id,{finish:true}));assert.equal(C.count(id),1);
  assert.equal(p.n.hunger,cal);assert.equal(p.d.stats.feeds,1);assert.equal(C.tableLeft(p),null);
  assert(!C.tableBite(p,id,{finish:true}));assert.equal(C.count(id),1);
  assert(C.tableBite(q,id));assert(!C.tableBite(q,'pickle',{finish:true}));
  assert(!C.tableBite(p,id));assert.equal(C.tableLeft(p),null);
  assert(C.tableBite(q,'pickle'));assert.equal(C.count('pickle'),0);
  assert.equal(C.tableLeft(q),id);assert(!C.tableBite(q,'pickle'));
  const t=now;now+=240*MIN;assert.equal(C.tableLeft(q),null);assert(!C.tableBite(q,id,{finish:true}));now=t;
  return {reloaded:true,feeds:p.d.stats.feeds,sample:q.d.stats.feeds};
});
section('逐批保鲜与野餐篮',()=>{
  const {p,e}=fresh();
  const milk='freshmilk';
  C.give(milk,2);const old=V.batch(milk);assert.equal(old[1]-old[0],2*DAY);
  now+=hours(38);assert.equal(V.storage(milk).soon,2);
  C.give(milk);const newer=V.st().batches[milk].at(-1).slice(0,2);
  assert.equal(V.storage(milk).fresh,1);
  assert(C.give(milk,-1));now+=hours(11);
  assert.equal(V.storage(milk).frozen,1);assert.equal(V.storage(milk).fresh,1);
  assert(C.give(milk,1,old));
  assert(C.give(milk,1,newer));
  assert(C.feedItem(p,milk,{chill:newer,silent:true}));
  assert.equal(V.storage(milk).frozen,2);assert.equal(V.storage(milk).fresh,1);
  C.give('breadflour');assert(L.cook('milkbread'));
  assert.equal(V.storage(milk).frozen,1);assert.equal(V.storage(milk).fresh,1);
  assert(V.learn('pottery'));V.learn('icehouse');V.st().ice=7;
  C.give('fish_fresh');assert.equal(V.batch('fish_fresh')[1]-V.batch('fish_fresh')[0],3*DAY);
  for(let i=0;i<50;i++){now+=3*MIN;C.give('berry');}
  assert.equal(C.count('berry'),50);assert(V.st().batches.berry.length<=32);
  assert.equal(V.st().batches.berry.reduce((s,r)=>s+r[2],0),50);
  PP.save.write();reload();now+=30*DAY;
  assert.equal(V.storage('d_milkbread').frozen,1);
  assert.equal(V.storage('berry').frozen,50);
  assert(C.give('berry',-50));assert(!V.st().batches.berry);
  return {expiryHours:48,freezeOnly:e.bag[milk],basketKeptDate:true};
});
section('作息与离线重逢',()=>{
  const {p,q,e}=fresh();
  G.isle=true;where='garden';p.n.hunger=2;p.n.thirst=9;
  const s=V.st();s.water=300;e.fort={fuel:50};
  const bag=JSON.stringify(e.bag),money=e.fish;
  V.liveTick();assert.equal(s.water,300);assert(p.n.hunger>35&&p.n.thirst>35);
  V.day(1,4,false,false,0,true,0);
  assert.equal(s.water,296);assert.equal(e.fort.fuel,46);
  V.day(.5,12,false,false,0,false,0);assert.equal(s.water,294);
  for(let i=0;i<30;i++){p.n.thirst=30;q.n.hunger=25;V.liveTick();}
  assert.equal(V.has('rotation'),true);
  G.isle=false;where='desert';for(let i=0;i<5;i++)V.liveTick();assert(!V.has('cistern'));
  V.day(1,18,true,false,0,true,20);assert.equal(s.water,400);assert(V.learn('cistern'));
  V.day(2,5,true,false,0,true,30);assert.equal(s.water,1500);
  assert(V.learn('logshroom'));
  PP.ECO={st:()=>({grove:[{dead:true},{dead:true}]}),seasonOf:()=>'summer'};
  V.day(90,11,false,false,0,false);V.day(90,11,false,false,0,false);
  assert.equal(s.mushrooms,2);
  assert.equal(JSON.stringify(e.bag),bag);assert.equal(e.fish,money);
  const aff=p.d.affection;now+=400*DAY;const away=PP.save.catchUp();assert.equal(away,400*DAY);
  const needs=JSON.stringify(p.n);
  assert(Object.values(p.n).every(v=>Number.isFinite(v)&&v>=0&&v<=100));
  assert.equal(notes.length,2);assert.equal(events.length,0);assert.equal(p.d.stats.feeds,0);
  assert.equal(p.d.affection,aff);assert.equal(JSON.stringify(e.bag),bag);assert.equal(e.fish,money);
  assert.equal(PP.save.catchUp(),0);assert.equal(JSON.stringify(p.n),needs);
  now-=20*DAY;assert.equal(PP.save.catchUp(),0);assert.equal(JSON.stringify(p.n),needs);now+=20*DAY;
  assert(V.pickMushrooms());assert.equal(C.count('mushroom'),2);stable(()=>V.pickMushrooms());
  delete PP.ECO;
  return {awayDays:away/DAY,mushrooms:C.count('mushroom'),automaticFeeds:p.d.stats.feeds};
});
section('四季菜畦',()=>{
  const {p,e}=fresh();where='garden';G.isle=true;
  const s=V.st();s.water=400;
  for(const id of L.CROPS_IDS){
    const seed=L.PL[id].seed;C.give(seed,1);
    for(const i of [-1,6,1.5,NaN])stable(()=>C.plant(i,seed));
    assert(C.plant(0,seed));last('plant',p,seed,where);
    stable(()=>C.plant(0,seed));stable(()=>C.harvest(0));
    const t=e.farm[0].duration,before=s.water;
    for(let j=1;j<=3;j++){assert(C.waterPlot(0));assert.equal(s.water,before-V.waterCost()*j);last('water',p,id,where);}
    stable(()=>C.waterPlot(0));assert(Math.abs(C.plotInfo(0).left-t*.7)<.1);
    now+=Math.ceil(t*.7)+5;assert.equal(C.plotInfo(0).stage,3);
    stable(()=>C.waterPlot(0));const n=C.count(id);
    assert(C.harvest(0));last('harvest',p,id,where);assert(C.count(id)>n);stable(()=>C.harvest(0));
  }
  V.learn('drip');assert.equal(V.waterCost(),1.5);s.water=0;
  C.give('s_carrot');assert(C.plant(2,'s_carrot'));stable(()=>C.waterPlot(2));
  now+=DAY;assert(C.harvest(2));assert(s.soil[0]<1);V.day(140,10,false,false,0,false);
  assert.equal(s.soil[0],1);
  return {crops:L.CROPS_IDS.length,watered:events.filter(e=>e.kind==='water').length,soil:s.soil[0]};
});
section('地标取种与花房',()=>{
  const {p,e}=fresh();
  let manual=0;
  for(const id of L.RARE_IDS){
    const plant=L.PL[id];where=plant.from;G.isle=false;
    stable(()=>L.takeSeed(where));G.isle=true;
    assert(L.takeSeed(where),id);stable(()=>L.takeSeed(where));
    assert(L.setTemp(plant.temp));assert(L.potSow(0,id));last('plant',p,'r_'+id,'castle');
    stable(()=>L.potSow(0,id));assert(L.potWater(0));last('water',p,'p_'+id,'castle');
    stable(()=>L.potWater(0));stable(()=>L.potPollinate(0));stable(()=>L.potHarvest(0));
    if(['moonfern','glowshroom','seagrape','mossball'].includes(id)){
      e.econBees=false;
      now+=Math.ceil(plant.min*.6*MIN);
      assert.equal(L.potInfo(0).stage,2);assert(!L.potInfo(0).flowering);
      assert(!e.gh.pots[0].visitor);stable(()=>L.potPollinate(0));
      now+=Math.ceil(plant.min*.46*MIN);
      e.econBees=true;
    }else if(++manual%2===1){
      now+=Math.ceil(plant.min*.6*MIN);assert.equal(L.potInfo(0).stage,2);
      assert(L.potPollinate(0));stable(()=>L.potPollinate(0));
      now+=Math.ceil(plant.min*.46*MIN);
    }else{
      now+=Math.ceil(plant.min*MIN)+39*MIN;
      assert.equal(L.potInfo(0).stage,2);assert.equal(e.gh.pots[0].pol,'bee');now+=2*MIN;
    }
    assert.equal(L.potInfo(0).stage,3);assert(L.potHarvest(0));last('harvest',p,'p_'+id,'castle');
    assert(C.has('r_'+id)&&C.has('p_'+id));stable(()=>L.potHarvest(0));
  }
  assert(L.potSow(2,'moonfern'));const actions=events.length;assert(L.potWater(2,{auto:true}));assert.equal(actions,events.length);
  now+=DAY*7;assert(L.potHarvest(2));stable(()=>L.potHarvest(2));
  assert(L.potSow(1,'moonfern'));e.econBees=false;
  // 兼容旧档的 .55 花期锁定状态，野蜂禁用也会继续抽叶。
  e.gh.pots[1].g=.55;e.gh.pots[1].visitor=now+40*MIN;
  now+=10*DAY;assert.equal(L.potInfo(1).stage,3);assert(!L.potInfo(1).pol);
  assert(L.potHarvest(1));
  assert(L.potSow(1,'bellflower'));now+=10*DAY;assert.equal(L.potInfo(1).stage,2);
  assert(L.potPollinate(1));now+=5*DAY;assert(L.potHarvest(1));
  return {samples:L.RARE_IDS.length,independent:L.RARE_IDS.length-manual,manual:Math.ceil(manual/2),bees:Math.floor(manual/2)};
});
section('厨房和手作',()=>{
  const {p,e}=fresh();
  stable(()=>L.cook('grilledfish'));stable(()=>L.cook('constructor'));stable(()=>L.craft(-1));
  for(const [id,d] of Object.entries(L.DISH)){
    const before={};
    for(const [k,n] of Object.entries(d.need)){assert(C.give(k,n),id+' 缺少物品 '+k);before[k]=C.count(k);}
    assert(L.canCook(id),id);assert(L.cook(id));last('cook',p,'d_'+id,'castle');
    assert.equal(C.count('d_'+id),1);
    for(const [k,n] of Object.entries(d.need))assert.equal(C.count(k),before[k]-n);
    assert(C.preview('forest',30,'d_'+id));assert(C.edible('d_'+id),id);
  }
  for(const [i,c] of L.CRAFT.entries()){
    for(const [k,n] of Object.entries(c.need))assert(C.give(k,n));
    assert(L.craft(i));assert(e.owned[c.id]);last('work',p,c.id,'castle');stable(()=>L.craft(i));
  }
  return {dishes:Object.keys(L.DISH).length,fish:Object.values(L.DISH).filter(d=>d.need.fish_fresh).length,craft:L.CRAFT.length};
});
section('溪湾钓场鱼饵箱',()=>{
  const {e}=fresh();
  const prices={bait_worm:2,bait_dough:2,bait_cricket:3,bait_lure:6};
  for(const id of ['__proto__','bait_corn','tuna',null]){
    assert.equal(C.baitQuote(id),0);stable(()=>C.buyBait(id));
  }
  for(const [id,price] of Object.entries(prices)){
    assert.equal(C.baitQuote(id),price);
    where='brook';G.isle=false;stable(()=>C.buyBait(id));
    G.isle=true;where='metro';stable(()=>C.buyBait(id));
    where='brook';const start=e.fish;assert(C.buyBait(id));assert.equal(C.count(id),1);assert.equal(e.fish,start-price);
  }
  assert.equal(e.fish,17);e.fish=1;stable(()=>C.buyBait('bait_worm'));return prices;
});
section('热气球规则和召回',()=>{
  const {p,q,e}=fresh(),r=pet('云团','dog');PP.addPet(r);where='sea';G.isle=true;
  assert.equal(C.tripPlaces().length,18);assert.deepEqual([...C.tripPlaces()],[...PP.DEST.LIST]);
  const tr=(target=p,place='forest',duration=30,bento)=>()=>C.startTrip(target,place,duration,bento);
  stable(tr());stable(tr(q,'castle'));stable(tr(q,'no'));stable(tr(q,'forest',5));stable(tr(q,'forest',30,'carrot'));
  q.held=true;stable(tr(q));q.held=false;q.d.wild=true;stable(tr(q));q.d.wild=false;
  assert(L.cook('carrotsoup'));const pack='d_carrotsoup',stamp=V.batch(pack);
  assert(C.startTrip(q,'forest',30,pack));last('trip',q,'forest','forest');assert.equal(where,'sea');
  const t=q.d.trip;
  assert(!C.has(pack));stable(tr(r));stable(tr(q));stable(()=>C.recall(r,t.ticket));stable(()=>C.recall(q,t.ticket+1));
  now-=DAY;assert.equal(C.settle(),0);assert.equal(q.d.trip,t);now+=DAY+10*MIN;
  assert(C.recall(q,t.ticket));last('recall',q,pack,'forest');assert(!q.d.trip);assert(G.pets.includes(q));
  assert.equal(e.fish,30);assert.equal(C.count(pack),1);assert.deepEqual(V.batch(pack),stamp);
  assert.equal(C.growth(q).count,0);assert.equal(e.mail.length,0);
  stable(()=>C.recall(q,t.ticket));assert(C.startTrip(q,'forest',15,pack));
  const old={...q.d.trip};now=q.d.trip.end;
  stable(()=>C.recall(q,old.ticket));assert.equal(C.settle(),1);assert.equal(C.settle(),0);
  last('return',q,e.cards[0].memento,'forest');assert.equal(events.at(-1).key,old.start);
  assert.equal(q.d.stats.feeds,0);assert.equal(C.count(pack),0);assert.equal(e.mail.length,1);
  const coins=e.fish;q.d.trip=old;assert.equal(C.settle(),0);assert.equal(e.fish,coins);assert(!q.d.trip);
  assert(C.startTrip(q,'forest',30));q.d.trip.end=now-1;assert.equal(C.settle(),0);assert(!q.d.trip);
  return {recall:true,repeatReward:false,staleTicket:false};
});
section('旧三岛在途票据',()=>{
  const found={};
  for(const id of Object.keys(C.valley)){
    const {q,e}=fresh();assert(L.cook('carrotsoup'));const pack='d_carrotsoup';
    stable(()=>C.startTrip(q,id,30,pack));assert.equal(C.preview(id,15),null);
    // 旧版中该票在待撤岛仍可售；造一张已扣便当的在途票，除目的地外不改变票号与签发时间。
    for(const action of ['recall','arrive']){
      assert(C.startTrip(q,'forest',30,pack));q.d.trip.to=id;
      const t={...q.d.trip};
      if(action==='recall'){
        assert(C.recall(q,t.ticket));assert(C.has(pack));assert(!e.mail.length);
      }else{
        now=t.end;assert.equal(C.settle(),1);assert.equal(C.settle(),0);
        assert.equal(e.cards[0].scene,id);assert.equal(e.mail.length,1);assert(!C.has(pack));
        assert(C.SOUV[id].some(([k])=>k===e.cards[0].memento));
        found[id]=e.cards[0].memento;
        q.d.trip=t;assert.equal(C.settle(),0);assert.equal(e.mail.length,1);
      }
    }
  }
  return found;
});
section('全部航线与纪念物',()=>{
  const {p,q,e}=fresh();G.isle=true;where='metro';
  const wanted=new Set();let trips=0;
  for(const place of C.tripPlaces()){
    const ids=C.SOUV[place].map(row=>row[0]);
    for(const id of ids){assert(!wanted.has(id),'重复纪念物 '+id);wanted.add(id);}
    for(let i=0;i<3;i++){
      assert(C.startTrip(q,place,15));last('trip',q,place,place);assert(!G.pets.includes(q));
      now+=15*MIN-1;assert.equal(C.settle(),0);const a=e.fish;now+=1;
      assert.equal(C.settle(),1);assert.equal(e.fish,a+2);
      assert(ids.includes(e.cards[0].memento));last('return',q,e.cards[0].memento,place);
      assert.equal(C.settle(),0);assert(G.pets.includes(q));assert.equal(where,'metro');assert.equal(C.main(),p);trips++;
    }
    for(const id of ids)assert.equal(e.book[id],1);
  }
  assert.equal(wanted.size,54);assert.equal(C.allPlaces().length,21);
  const F=PP.FIELDWORK,deep=require('./test-depth-craft.cjs')(F,Clock);
  deep.P.econ=C;where=null;
  for(const id of Object.keys(C.valley)){
    assert(!C.tripPlaces().includes(id));assert(!PP.DEST.B[id]);assert(!C.preview(id,15));
    let day=0;
    for(const [key] of C.SOUV[id]){
      assert(!wanted.has(key));wanted.add(key);
      const row=C.findDepth(id);assert.equal(row[0],key);assert.equal(e.book[key],undefined);
      const i=C.SOUV[id].indexOf(row),{L}=deep.rooms[id],m=new deep.P.g3.Mesh();
      deep.D.dyn(m,L,{t:3.14});const before=deep.mesh(m,i).length;
      const snap=JSON.stringify(e);
      assert.equal(C.findDepth(id,{}),null);assert.equal(JSON.stringify(e),snap);
      let n=0;
      while(!F.state(id).done){
        const s=F.state(id),act=deep.operation(id,F.guide(id,s),s),res=act();
        assert(res.changed);assert.equal(act(),null);
        if(res.finished){assert.equal(res.found,key);assert(res.text.includes(row[1]));}
        else assert.equal(e.book[key],undefined);
        assert(++n<23);
      }
      assert.equal(C.findDepth(id),null);assert.equal(e.book[key],1);
      assert.equal(C.findDepth(id,e.fieldwork[id]),null);
      // 同一日换起手也不能再拿一件旧物。
      const g=F.revisit(id);assert(deep.operation(id,g.i,F.state(id))().changed);
      for(let k=0;k<23&&!F.state(id).done;k++){
        const s=F.state(id);assert(deep.operation(id,F.guide(id,s),s)().changed);
      }
      assert(F.state(id).done&&C.findDepth(id)===null);
      const seen=C.SOUV[id].filter(([k])=>e.book[k]);assert.equal(seen.length,++day);
      assert(before>0);now+=DAY;
    }
    assert.equal(C.findDepth(id),null);
    assert(e.samples[L.rareAt(id)]);assert(C.has('r_'+L.rareAt(id)));
    for(const [k] of C.SOUV[id])assert.equal(e.book[k],1);
  }
  assert(V.has('logshroom'));assert.equal(wanted.size,63);assert.equal(e.mail.length,40);assert.equal(e.cards.length,40);assert.equal(C.unread(),40);
  assert.equal(C.growth(q).places.length,18);assert.equal(C.growth(p).places.length,0);
  for(const id of L.RARE_IDS)assert(C.has('r_'+id),id);
  for(const [dish,d] of Object.entries(L.DISH)){
    const id='d_'+dish,t=trips%2?60:120;
    assert(C.give(id));const spec=C.preview('beach',t,id);
    assert.equal(spec.effect,d.trip);assert.equal(spec.souvenirs,d.trip==='souv'?3:2);
    const money=e.fish,seed=C.count('r_seagrape'),snack=C.count('biscuit'),salt=C.count('salt');
    const n=C.SOUV.beach.reduce((n,[k])=>n+e.book[k],0);
    assert(C.startTrip(q,'beach',t,id));now+=t*MIN;
    assert.equal(C.settle(),1);assert.equal(e.fish,money+spec.fish);
    assert.equal(C.count('r_seagrape'),seed+(d.trip==='seed'?2:1));
    assert.equal(C.count('biscuit'),snack+(d.trip==='supply'?2:0));assert.equal(C.count('salt'),salt+2);
    assert.equal(C.SOUV.beach.reduce((n,[k])=>n+e.book[k],0)-n,spec.souvenirs);trips++;
  }
  return {destinations:C.tripPlaces().length,souvenirs:wanted.size,flights:trips,packed:Object.keys(L.DISH).length};
});
section('离线归来、重进与孵化',()=>{
  const {p,q,e}=fresh();G.isle=true;
  C.give('d_fishsoup');assert(C.startTrip(q,'forest',120,'d_fishsoup'));
  const startSave=raw,trip=JSON.parse(raw).pets.find(k=>k.id===q.d.id).trip;
  assert.equal(trip.end,now+120*MIN);assert(!JSON.parse(raw).econ.bag.d_fishsoup);
  now+=3*DAY;
  const complete=()=>{
    const {e,q}=reload();const first=PP.save.catchUp();
    assert(!q.d.trip);assert(q.n.hunger>=75);assert(q.n.thirst>=75);assert.equal(q.d.stats.feeds,0);
    assert.equal(e.fish,42);assert.equal(e.mail.length,1);assert.equal(e.cards.length,1);
    assert.equal(PP.save.catchUp(),0);assert.equal(C.settle(),0);
    return {first,bag:{...e.bag},card:e.cards[0].memento,mail:e.mail[0].text};
  };
  const one=complete();assert.equal(one.first,3*DAY);
  assert.equal(complete().first,0);
  raw=startSave;const repeat=complete();assert.deepEqual(one,repeat);
  const back=reload();assert.equal(back.e.fish,42);assert.equal(back.e.mail.length,1);
  C.give('egg',2);assert(C.incubate());stable(()=>C.incubate());const egg=C.count('egg');
  now+=19*MIN;C.settle();assert.equal(G.all.length,2);
  now+=MIN;C.settle();C.settle();assert.equal(G.all.length,3);assert.equal(G.all[2].d.species,'dog');
  assert.equal(C.count('egg'),egg);assert.equal(E().mail.length,2);
  return {sameReward:true,hatched:G.all[2].d.species,saves};
});
console.log(JSON.stringify({passed:true,report},null,2));
