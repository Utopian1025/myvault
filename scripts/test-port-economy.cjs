// node scripts/test-port-economy.cjs
// B9-27。隔离内存存档，真实天气、物品、工种与城镇时钟。任何一笔收支不符都会中止。
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const {performance}=require('node:perf_hooks');
process.env.TZ='Asia/Shanghai';
const copy=v=>JSON.parse(JSON.stringify(v));
const day=86400000,base=+new Date(2026,6,13,14,1);
let now=base,where='metro',saved=0,checks=0;
const G={save:null,isle:true,all:[],pets:[],items:[]};
class Clock extends Date{
  constructor(...a){super(...(a.length?a:[now]));}
  static now(){return now;}
}
const P={G,ACTIONS:{},SCENES:{},mainPet:()=>null,holiday:()=>null,
  isle:{dest:()=>where},ui:{toast(){}},save:{soon(){saved++;}},
  U:{uid:()=>String(now),clamp:(n,a,b)=>Math.min(b,Math.max(n,a)),rand:(a,b)=>(a+b)/2,pick:a=>a[0]}};
const window={PP:P,addEventListener(){}};
const sandbox=vm.createContext({window,Date:Clock,console,setTimeout(){},clearTimeout(){},setInterval(){}});
for(const name of ['env','econ','fishdex','angling','craft','civ','life','coffee','country','vellora','metroGoods','portEconomy','metro']){
  const file=path.resolve(__dirname,'../renderer/js',name+'.js');
  vm.runInContext(fs.readFileSync(file,'utf8'),sandbox,{filename:file});
}
const M=P.METRO,E=M.ecology,R=P.VELLORA.roster,natural=P.env.weatherAt,step=M.STEP;
const keys=Object.keys,all=()=>JSON.stringify(G.save),current=()=>G.save.econ.metro;
const sum=a=>a.reduce((x,y)=>x+y,0),total=o=>sum(Object.values(o));
const parts=['food','water','fuel'];
const start=(time=base,settings={})=>{
  now=time;where='metro';P.env.weatherAt=natural;G.save={settings};
  const e=P.econ.E();e.fish=0;e.bag={};e.farm=[null,null,null,null,null,null];
  const m=M.tick();assert.equal(m.port.v,1);return m;
};
const move=ms=>{now+=ms;return M.advance(now,true);};
const plain=()=>{const e={...G.save.econ};delete e.metro;return JSON.stringify(e);};
const stats=m=>copy(m.port.need);
const net=o=>Object.fromEntries(parts.map(k=>[k,o[k].need-o[k].met]));
const good=(m,prev=null)=>{
  for(const k of parts)assert.equal(m.port.need[k].need-(prev?.[k].need||0),m.port.need[k].met-(prev?.[k].met||0),k+' 发生短缺');
};
const same=(fn,why)=>{
  const before=all(),times=saved,result=fn();
  assert(!result?.ok,why+' 被允许');assert.equal(before,all(),why+' 改写了存档');assert.equal(times,saved,why+' 触发了保存');
};
const zero=(x,id)=>x[id]||0;
const route=['grain','crop','orchard','honey','wax','herd','egg','fleece','straw','wood','river','shrimp','seed','flower'];
const raw=keys(M.resources);
const price={fleece:3,wax:2,straw:1,wood:2,metal:4,beans:2,sugar:2};
const value=o=>sum(Object.entries(o||{}).map(([k,n])=>n*price[k]));
function check(m){
  checks++;
  const s=m.port,c=s.counter,p=m.pool;
  for(const k of raw){
    assert(Number.isSafeInteger(p[k])&&p[k]>=0&&p[k]+s.pending[k]<=M.resources[k][1],k+' 仓位溢出');
    assert.equal(s.initial[k]+c.in[k]-c.out[k]-c.loss[k],p[k],k+' 公仓收支不平');
    const loads=sum(s.loads.filter(b=>b.k===k).map(b=>b.n))+(s.trade?.pack[k]||0);
    assert.equal(loads,s.pending[k],k+' 在途量与预留不同');
    if(s.bins[k]){
      assert.equal(total(s.bins[k]),m.pool[k],k+' 品系总账不平');
      assert(Object.values(s.bins[k]).every(n=>Number.isSafeInteger(n)&&n>=0));
    }
    if(route.includes(k))assert.equal(c.harvest[k],c.in[k]+loads+zero(c.fieldLoss,k),k+' 产地丢件');
  }
  const freight=m.work.concat(m.road,m.carry||[]);
  assert.equal(m.boxes+m.totes+m.dirty+freight.length,M.CRATES,'周转箱不守恒');
  for(const id of M.ids){
    const received=s.initialStock[id]+zero(c.made,id)+zero(c.orders,id);
    const spent=zero(c.used,id)+zero(c.processed,id)+zero(c.waste,id)+zero(c.sales,id)+zero(c.workLoss,id);
    const reserved=sum(freight.filter(b=>b.id===id).map(b=>b.n));
    assert.equal(received-spent,m.stock[id]+reserved+zero(s.pantry,id),id+' 成品账不平');
    assert(Number.isSafeInteger(m.stock[id])&&m.stock[id]>=0&&m.stock[id]+reserved<=M.goods[id].cap,id+' 超卖');
  }
  assert.equal(value(c.exports),value(c.imports)+value(s.trade?.pack)+s.credits,'外海换货收支不平');
  for(const k of ['beans','sugar','metal'])assert.equal(c.in[k],zero(c.imports,k),'外来原料凭空出现 '+k);
  assert.equal(c.burn*6,c.in.power+s.pending.power+(s.kiln?.n||0),'烧炭产率不符');
  assert.equal(c.fetch,c.in.water+s.pending.water,'净水去向不明');
  assert(Math.abs(480+c.recharge-c.fetch+c.rain-s.spring.head)<1e-6,'泉眼水量不守恒');
  assert(Math.abs(c.roof-c.rain-s.spring.roof)<1e-6,'集雨损益不平');
  assert.equal(c.milled,c.in.flour+s.pending.flour,'磨粉账不平');
  assert.equal(c.cooked,c.in.meal+s.pending.meal,'灶间出餐量不平');
  const homes=Object.values(s.homes);
  assert.equal(homes.length,10);
  for(const k of parts){
    const carry=k==='fuel'?homes.length*2:R.length*2;
    const extra=k==='food'?c.staples:k==='fuel'?(c.split||0)*2:0;
    assert.equal(carry+zero(c.rations,k)+extra-s.need[k].met,sum(homes.map(a=>a[k])),k+' 家庭收支不平');
    assert(homes.every(h=>h[k]>=0&&Number.isSafeInteger(h[k])));
  }
  assert.equal(m.grove.cut,4*(m.grove.mulch+m.grove.spread+sum(m.grove.curing.map(b=>b.n)))+m.grove.scraps,'果皮被重复回收');
  assert.equal(c.harvest.wood,s.forest.woodcut);
  assert.equal(c.harvest.grain,s.grain.harvest);assert.equal(c.harvest.crop,s.crop.harvest);
  assert(s.shore.school>=24&&s.shore.school<=82&&s.shore.shrimp>=16&&s.shore.shrimp<=48);
  assert(s.grain.beds.every(n=>n>=-1&&n<=100)&&s.forest.stands.every(n=>n>=-1&&n<=100));
  assert(s.grain.reserve>=0&&s.crop.reserve>=0&&s.nursery.reserve>=0);
}
const overview=m=>{
  const s=m.port,p=m.pool,c=s.counter;
  const pair=k=>[s.need[k].met,s.need[k].need];
  const balance=k=>[c.in[k],c.out[k],c.loss[k],p[k],s.pending[k]];
  return {season:m.season,food:pair('food'),water:pair('water'),fuel:pair('fuel'),
    raw:Object.fromEntries(['grain','crop','herd','wood','earth','sand','water','power','meal','beans','sugar','metal'].map(k=>[k,balance(k)])),
    roasts:m.stock.beansLight+m.stock.beansMedium+m.stock.beansDark,sweets:m.stock.biscuit+m.stock.cake,
    voyages:c.voyages,repairs:c.repairs,reused:c.boxes,reforged:c.reforged,recoveredGlass:c.reclaimed,
    harvested:s.grain.harvest,delivered:c.cart,spoiled:total(c.waste),worked:total(c.processed),offered:copy(c.exports),
    energyByWood:c.split||0,litByLogs:c.stoveLogs||0,gears:Math.floor(s.tools.gears),hull:Math.floor(s.tools.hull),
    rainfall:c.rain,waterSource:Math.floor(s.spring.head),deposits:[Math.floor(s.shore.clay),Math.floor(s.shore.sand)]};
};
function seasons(month,closed,days){
  const m=start(+new Date(2026,month,13,14,1)),snapshot=plain(),result={},sky=new Set(),allSeasons=new Set();
  if(closed)assert(E.act(m,'pier','close').ok);
  where='forest';
  for(let d=1;d<=days;d++){
    move(day);check(m);good(m);
    sky.add(m.sky);allSeasons.add(m.season);
    assert.equal(m.port.need.food.need,R.length*3*d);
    assert(m.port.need.water.need>=R.length*2*d&&m.port.need.fuel.need>=10*d);
    if([7,30,90,365].includes(d))result[d]=overview(m);
  }
  assert.equal(plain(),snapshot,'无人值守时动用了玩家私产');
  assert(allSeasons.size>=2&&sky.size>=5);
  assert(m.port.counter.repairs>0&&m.port.counter.reforged>0&&m.port.forest.planted>0);
  assert(m.port.counter.milled>0&&m.port.counter.cooked>0&&m.port.counter.cart>0);
  assert(m.port.counter.harvest.grain>0&&m.port.counter.harvest.herd>0&&m.port.counter.harvest.wood>0);
  if(closed){
    assert.equal(m.port.counter.voyages,0);
    assert.equal(result[90].roasts+result[90].sweets+m.pool.beans+m.pool.sugar+m.pool.metal,0);
    assert.equal(result[90].raw.grain[1]>0,true);
  }else{
    assert(m.port.counter.voyages>0&&m.port.counter.reforged>0&&m.port.counter.reclaimed>0);
    assert(result[90].roasts>0&&result[90].sweets>0);
    for(const k of ['beans','sugar','metal'])assert(m.port.counter.imports[k]>0);
  }
  return {month:month+1,closed,seasons:[...allSeasons],sampledSkies:[...sky],records:result,bytes:Buffer.byteLength(JSON.stringify(m))};
}
function endOfStock(m,k){
  if(k==='coffee')return !m.stock.beansLight&&!m.stock.beansMedium&&!m.stock.beansDark;
  if(k==='sweets')return !m.stock.biscuit&&!m.stock.cake;
  return !m.pool[k];
}
const hr=n=>n/4;
function embargo(){
  const m=start(),s=m.port,pre=plain(),first={},emptySince={},again={};
  const options=['beans','sugar','metal','pin','coffee','sweets'];
  assert(E.act(m,'pier','close').ok);
  same(()=>E.act(m,'pier','close'),'重复禁航');
  for(let i=1;i<=90*96;i++){
    move(step);if(i%24===0)check(m);
    for(const k of options){
      if(endOfStock(m,k)){first[k]??=hr(i);emptySince[k]??=hr(i);}
      else delete emptySince[k];
    }
    assert.equal(total(s.counter.imports),0);
    if(i===20*96){
      const raw=E.snapshot(m).imports;
      assert.equal(raw.beans+raw.sugar,0);
      assert(raw.metal>0&&raw.metal<s.initial.metal,'可回收铜坯应比豆、糖更耐用');
      where=null;
      for(const k of ['beansLight','beansMedium','beansDark']){
        const quote=M.quickQuote('coffee',k);
        assert(!quote.ok&&quote.why.includes('咖啡园'),quote.why);
      }
      where='metro';
    }
  }
  assert(first.coffee>first.beans&&first.sweets>first.sugar&&emptySince.pin>emptySince.metal);
  assert(options.every(k=>endOfStock(m,k)));
  const before=overview(m);
  assert(E.act(m,'pier','open').ok);assert.equal(s.counter.voyages,0);
  for(let i=1;i<=10*96;i++){
    move(step);if(i%24===0)check(m);
    for(const k of options)if(!endOfStock(m,k))again[k]??=hr(i);
    if(s.trade)again.sailed??=hr(i);
    if(s.counter.voyages)again.landed??=hr(i);
  }
  assert(again.landed>=again.sailed+8);
  for(const k of options)assert(again[k]>=again.landed,k+' 未等返航就恢复');
  assert(s.counter.imports.beans&&s.counter.imports.sugar&&s.counter.imports.metal);
  assert.equal(plain(),pre);good(m);return {firstEmptyHours:first,outSinceHours:emptySince,afterOpeningHours:again,before,after:overview(m)};
}
function disruption(ids,sky){
  const m=start(),s=m.port,initial=plain(),first={},last={};
  for(const id of ids)assert(E.act(m,id,'pause').ok);
  if(sky)P.env.weatherAt=()=>sky;
  const hunger=()=>Object.fromEntries(parts.map(k=>[k,s.need[k].need-s.need[k].met]));
  const stages=[30,10],sample=[];
  for(let part=0;part<2;part++){
    let previous=hunger(),days0=null;
    if(part){
      P.env.weatherAt=natural;
      for(const id of ids)assert(E.act(m,id,'resume').ok);
    }
    for(let i=1;i<=stages[part]*96;i++){
      move(step);
      if(i%96===0)check(m);
      if(i%4===0){
        const lost=hunger();
        for(const k of parts)if(lost[k]>previous[k]){
          const hour=hr(i)+(part?stages[0]*24:0);
          first[k]??=hour;last[k]=hour;
        }
        previous=lost;
      }
      if(part&&i===96*5)days0=stats(m);
    }
    sample.push({loss:net(s.need),state:overview(m)});
    if(part===0){
      for(const id of ids){assert.equal(s.staff[id].turns,0);assert(!E.worker(m,id).active&&E.worker(m,id).paused);}
      if(ids.includes('farmer'))assert.equal(s.counter.harvest.grain,0);
      if(ids.includes('spring'))assert.equal(s.counter.fetch,0);
      if(ids.includes('coppice'))assert.equal(s.counter.harvest.wood,0);
      if(ids.includes('charcoal')){assert.equal(s.counter.burn,0);assert(s.counter.stoveLogs>0);}
      if(ids.includes('cook'))assert.equal(s.counter.cooked,0);
      if(ids.includes('tiller'))assert.equal(s.counter.harvest.crop,0);
      if(ids.includes('miller')){assert.equal(s.counter.milled,0);assert(s.counter.cooked>0);}
      if(ids.includes('courier')){assert.equal(s.counter.cart,0);assert(total(s.counter.fieldLoss)>0&&total(s.counter.workLoss)>0);}
      if(ids.includes('keeper'))assert.equal(s.counter.harvest.honey,0);
      if(ids.includes('herder'))assert.equal(s.counter.harvest.herd+s.counter.harvest.egg+s.counter.harvest.fleece,0);
      if(ids.includes('pier')||sky?.kind==='storm')assert.equal(s.counter.voyages,0);
      if(sky?.temp===38)assert(s.spring.head<24);
    }else{
      good(m,days0);for(const id of ids)assert(s.staff[id].turns>0,id+' 未恢复');
    }
  }
  assert.equal(plain(),initial);
  const deficit=sample[0].loss;
  if(ids.some(id=>['cook','spring','courier','coppice'].includes(id))||sky)assert(deficit.food>0);
  if(ids.includes('spring')||sky?.temp===38)assert(deficit.water>0);
  if(ids.includes('coppice')||sky?.kind==='storm')assert(deficit.fuel>0);
  return {ids,sky,firstMissHours:first,lastMissHours:last,sample};
}
function help(){
  const results={};
  for(const member of R){
    const id=member.id,m=start(),snapshot=plain();
    same(()=>E.act(m,id,'resume'),'重复复工');
    assert(E.act(m,id,'pause').ok);
    assert(!E.worker(m,id).active&&E.worker(m,id).paused);
    same(()=>E.act(m,id,'pause'),'重复停工');
    const before=all(),r=E.act(m,id,'help');
    if(r.ok){same(()=>E.act(m,id,'help'),'重复帮工');assert.equal(m.port.counter.aid,1);}
    else{assert.equal(before,all(),id+' 无法帮忙却动了账');assert(r.why);}
    results[id]=r;
    assert(E.act(m,id,'resume').ok);
    assert(!E.worker(m,id).paused);
    assert.equal(plain(),snapshot);check(m);
  }
  assert(results.spring.ok&&results.coppice.ok&&results.farmer.ok&&results.tiller.ok&&results.cook.ok);
  const m=start();assert(E.act(m,'spring','pause').ok);move(day*3);
  assert(m.port.need.water.met<m.port.need.water.need);const before=m.pool.water;
  assert(E.act(m,'spring','help').ok);
  assert.equal(m.pool.water,before);assert(m.port.pending.water>0);
  move(step);assert(m.port.counter.in.water>0);assert.equal(m.port.staff.spring.turns,0);
  same(()=>E.act(m,'tourist','pause'),'游客冒充劳力');
  same(()=>E.act(m,'__proto__','help'),'未知工种');
  same(()=>E.act(m,'after_market','pause'),'下班别名二次计数');
  same(()=>E.act(m,'cook','close'),'厨娘控制航线');
  same(()=>E.act(m,'spring','boost'),'不存在的帮工');
  const seen=all(),view=E.snapshot(m);
  assert.equal(keys(view.workers).length,27);assert.equal(sum(view.homes.map(h=>h.n)),27);
  assert.equal(view.homes.length,10);assert.equal(E.worker(m,'tourist'),null);
  assert(R.every(p=>view.sites[p.job]&&view.workers[p.id].home===p.home));
  assert(Object.values(view.sites).every(q=>q.progress>=0&&q.progress<=1&&q.cap>=q.stock&&q.stock>=0));
  view.workers.spring.paused=false;view.homes[0].food=-3;view.imports.beans=444;
  assert.equal(all(),seen,'预览与存档共享了可变对象');
  const old=current();G.save=copy(G.save);same(()=>E.act(old,'spring','resume'),'旧档遥控');
  return results;
}
function goodsTest(){
  let tested=0;
  for(const id of M.ids){
    const m=start(),e=G.save.econ,g=M.goods[id],worker=g.recipe.worker;
    e.fish=1000;
    const plan=copy(g.recipe),cash=e.fish;
    assert(P.VELLORA.roster.some(p=>p.id===worker));
    const n=g.own?1:m.stock[id];assert(M.buy(M.view(g.shop),id,n).ok);
    const before=copy(m),ticket=M.view('civic');
    const result=M.practice(ticket,id,M.lesson(id).map(q=>q.answer));
    assert(result.ok&&result.batch>0,id+' 无法按配方生产');
    same(()=>M.practice(ticket,id,M.lesson(id).map(q=>q.answer)),'重复学徒结算');
    const runs=Math.ceil(result.batch/plan.out);
    for(const k of raw){
      const debit=(plan.batch[k]||0)+runs*(g.perUnit?.[k]||0);
      assert.equal(before.pool[k]-m.pool[k],debit,id+' 公仓领料不符 '+k);
    }
    for(const k of M.ids)assert.equal(before.stock[k]-m.stock[k],runs*(plan.take[k]||0),id+' 柜台原料不符 '+k);
    assert(e.fish<cash||result.pay>0);
    assert.equal(m.stock[id],before.stock[id]);
    assert(m.work.some(q=>q.id===id&&q.n===result.batch));
    check(m);move(step);check(m);move(step);check(m);
    tested++;
  }
  return tested;
}
function passages(){
  const m=start(base,{weather:'clear'}),s=m.port;
  const driver={u:0,v:0,z:0};
  P.METRO3D={find:()=>driver};P.isle.fpState=()=>({q:{...driver}});
  const voyage=M.manifest();assert(voyage.items.some(x=>x.id==='d_fruitcup'));
  const sent=M.launch(voyage,'d_fruitcup');assert(sent.ok);const cargo=copy(M.activeBoat(m));
  assert(E.act(m,'pier','close').ok);
  const old=m.stock.d_fruitcup;
  move(54000);assert(M.activeBoat(m));assert.equal(m.stock.d_fruitcup,old);
  assert(E.act(m,'pier','open').ok);M.tick();
  assert(!M.activeBoat(m));assert.equal(m.stock.d_fruitcup,old+cargo.n);
  const once=all();M.tick();assert.equal(once,all());check(m);
  for(let i=0;i<5*96&&!s.trade;i++)move(step);
  assert(s.trade);const ship=copy(s.trade),imports=copy(s.counter.imports);
  const weather=P.env.weatherAt;
  P.env.weatherAt=()=>({kind:'storm',wind:3,temp:23});
  // 未跨刻就变为风暴，驾驶台也要立即停航。已经装船的货不重扣、不提前到。
  assert(M.manifest().sea.closed&&!M.manifest().items.length);
  assert(E.act(m,'pier','close').ok);assert(E.act(m,'pier','open').ok);assert(E.snapshot(m).sea.closed);
  move(day*2);check(m);
  assert.deepEqual(copy(s.counter.imports),imports);
  assert.deepEqual(copy(s.trade.offer),ship.offer);assert.deepEqual(copy(s.trade.pack),ship.pack);
  assert.equal(s.trade.ready,ship.ready+192);
  P.env.weatherAt=weather;
  for(let i=0;i<96&&!s.counter.voyages;i++)move(step);
  assert.equal(s.counter.voyages,1);check(m);
  return {heldBoat:cargo.id,heldShip:ship.pack,landed:copy(s.counter.imports)};
}
function replay(){
  let m=start(base,{weather:'clear'});
  const manifest=M.manifest(),sent=M.launch(manifest,'freshmilk');
  assert(sent.ok);const seed=copy(G.save),target=base+90*day;
  const reset=()=>{G.save=copy(seed);now=base;where='orchard';return current();};
  now=sent.until;M.advance(now,true);
  for(let i=1;i<=90*96;i++){
    now=base+i*step;M.advance(now,true);
    if(i%96===0){G.save=copy(G.save);M.advance(now,true);check(current());}
  }
  const expected=all();
  reset();const a=performance.now();now=target;M.advance(now,true);
  const elapsed=performance.now()-a;assert.equal(all(),expected,'离线与逐刻重开不同');
  now-=day;M.advance(now,true);assert.equal(all(),expected,'回拨重算');
  m=reset();const queue=[],times=[];
  window.setTimeout=fn=>queue.push(fn);window.performance=performance;
  function run(fn){const t=performance.now();fn();times.push(performance.now()-t);}
  now=target;run(()=>M.advance(now));assert(M.pending()>0);
  same(()=>E.act(m,'pier','close'),'追时期间改变航线');
  while(queue.length){
    run(queue.shift());
    if(times.length===5){
      G.save=copy(G.save);const stopped=all();
      while(queue.length)queue.shift()();
      assert.equal(all(),stopped);M.advance(now);
    }
    assert(times.length<3000);
  }
  delete window.setTimeout;delete window.performance;
  assert.equal(all(),expected,'追时重入重复交货');
  const ms=n=>+n.toFixed(2);
  times.sort((a,b)=>a-b);
  return {days:90,steps:8640,slices:times.length,ms:ms(elapsed),p95:ms(times[Math.floor(.95*times.length)]),
    max:ms(times.at(-1)),bytes:Buffer.byteLength(JSON.stringify(current()))};
}
function oldStock(){
  const m=start();
  const order=M.tasks(M.view('pier')).run;assert(M.job(M.view('pier'),'take').ok);
  const q=M.view('civic'),id='kit_oak';
  assert(M.practice(q,id,M.lesson(id).map(k=>k.answer)).ok);
  delete m.port;delete m.day.spoiled;
  for(const k of raw)if(!['seed','orchard','herd','wood','earth','river','water','power'].includes(k))delete m.pool[k];
  const old=copy(m);
  G.save=copy(G.save);const restored=M.tick();
  assert.deepEqual(copy(restored.stock),old.stock);
  assert.deepEqual(copy(restored.carry),old.carry);
  assert.deepEqual(copy(restored.work),old.work);
  assert.equal(restored.boxes,old.boxes);check(restored);
  assert(M.job(M.view(order.to),'drop').ok);check(restored);
  move(2*day);check(restored);
  const stable=all();M.tick();assert.equal(all(),stable);
  return {held:order.id,work:id};
}
function regionAndBell(){
  const regions=['farm','garden','pasture','forest','orchard'];
  for(const id of regions){
    now=base;G.save={settings:{}};where=id;G.isle=false;
    const before=all();
    assert.equal(M.visitRegion(id),null);assert.equal(all(),before);
    G.isle=true;where='metro';assert.equal(M.visitRegion(id),null);assert.equal(all(),before);
    where=id;const first=M.visitRegion(id);assert(first);const snap=all();
    assert.equal(M.visitRegion(id),first);assert.equal(all(),snap);
    assert.equal(M.tick(),null);
    now+=step;M.visitRegion(id);assert.equal(first.slot,Math.floor(now/step));check(first);
    where='metro';assert.equal(M.tick(),first);same(()=>{where=id;return M.makeSample(first,'clay');},'腹地远程挪用风铃材料');
  }
  for(const id of ['metro','tourist','__proto__',null,'brook']){
    G.save={settings:{}};where=id;assert.equal(M.visitRegion(id),null);assert(!G.save.econ);
  }
  let trials=0;
  for(const [weather] of P.WEATHER)for(let hour=0;hour<24;hour++){
    let m=start(+new Date(2026,11,1,hour,3),{weather});
    // 新档先过半小时。三个动作各隔一刻，覆盖收工、交班、跨日与天气变化。
    move(2*step);
    const before=plain();
    let index=0;
    for(const part of ['clay','sand','pin']){
      const plan=M.sampleState(m);
      assert.equal(plan.next,part);assert(plan.available>0&&!plan.why,weather+' '+hour+' '+plan.why);
      const wrong=part==='clay'?'sand':'clay';
      same(()=>M.makeSample(m,wrong),'风铃乱序领料');
      const state=copy(m.pool),scrap=m.port.scrap;
      const done=M.makeSample(m,part);assert(done.ok);
      assert.equal(done.stage,++index);
      for(const k of raw)assert.equal(state[k]-m.pool[k],Number(k===done.used));
      assert.equal(scrap-m.port.scrap,Number(done.used==='scrap'));
      same(()=>M.makeSample(m,part),'风铃重复领料');
      G.save=copy(G.save);same(()=>M.makeSample(m,part),'旧档风铃领料');
      m=M.tick();assert.equal(M.sampleState(m).stage,index);
      move(step);check(m);
    }
    assert(M.sampleState(m).done);assert.equal(M.sampleState(m).next,null);
    assert.equal(plain(),before);trials++;
  }
  const m=start(base,{weather:'clear'});
  m.pool.earth=1;m.port.tools.condition=35;
  same(()=>M.makeSample(m,'clay'),'挪用最后的维修陶土');
  assert(M.sampleState(m).why.includes('维修'));
  m.pool.earth=0;
  assert(E.act(m,'potter','pause').ok);
  assert(M.sampleState(m).why.includes('停工'));
  assert(E.act(m,'potter','help').ok);
  const expected=M.sampleState(m).eta;assert(expected>now);
  same(()=>M.makeSample(m,'clay'),'未到货的陶土');
  move(expected-now-1);same(()=>M.makeSample(m,'clay'),'提前一毫秒取陶土');
  move(1);assert(M.makeSample(m,'clay').ok);
  m.pool.sand=0;
  same(()=>M.makeSample(m,'sand'),'缺彩釉砂');
  assert(E.act(m,'glazier','help').ok);
  move(2*step);assert(M.makeSample(m,'sand').ok);
  m.pool.pin=1;m.port.scrap=0;m.port.tools.gears=39;
  assert(M.sampleState(m).why.includes('维修'));
  same(()=>M.makeSample(m,'pin'),'挪用最后的维修铜环');
  m.port.scrap=1;assert.equal(M.makeSample(m,'pin').used,'scrap');assert.equal(m.pool.pin,1);
  assert.equal(m.port.scrap,0);
  return {regions,trials,weather:P.WEATHER.length,discardedCopper:true,heldForRepair:true};
}
function manualCarry(){
  const m=start(base,{weather:'clear'});assert(E.act(m,'courier','pause').ok);
  const id='kit_oak',lesson=M.lesson(id).map(q=>q.answer);
  assert(M.practice(M.view('civic'),id,lesson).batch);
  const wait=M.goods[id].recipe.ticks;
  assert(!M.tasks(M.view('pier')).run.queued,'提前拿走正在晾干的木板');
  move(step*wait);check(m);
  const a=M.view('pier'),run=M.tasks(a).run;
  assert(run.queued&&run.id===id);
  const crates=m.boxes,raw=copy(m.pool),money=G.save.econ.fish;
  assert(M.job(a,'take').ok);assert.deepEqual(copy(m.pool),raw);assert.equal(m.boxes,crates);
  const before=m.stock[id];
  assert(M.job(M.view(run.to),'drop').ok);assert.equal(m.stock[id],before+run.n);
  assert.equal(G.save.econ.fish,money+3);
  assert(E.act(m,'courier','resume').ok);
  move(3*step);check(m);assert.equal(m.stock[id],before+run.n);
  return {id,quantity:run.n,wait,extraDebit:0};
}
const result={};
result.roster=R.length;
result.region=regionAndBell();
result.carried=manualCarry();
result.aid=help();
result.goods=goodsTest();
result.seasons=[];
for(const month of [0,3,6,9])for(const closed of [false,true])result.seasons.push(seasons(month,closed,month===0?365:90));
result.embargo=embargo();
result.disruption=[];
for(const ids of [['spring'],['farmer','reaper'],['cook'],['miller'],['coppice'],['charcoal'],['courier'],
  ['keeper'],['grower'],['herder','dairy'],['tiller'],['builder'],['pier'],['civic'],['ringer'],['boatwright']]){
  result.disruption.push(disruption(ids));
}
for(const sky of [{kind:'storm',wind:3,temp:23},{kind:'clear',wind:0,temp:38}]){
  result.disruption.push(disruption([],sky));
}
result.passages=passages();
result.clock=replay();
result.migration=oldStock();
console.log(JSON.stringify({passed:true,checks,...result},null,2));
