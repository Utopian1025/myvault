// 实测世界物资能走到哪一步。node scripts/test-world-supply.cjs
// 独立内存档、固定本地日历、真实生活规则。无显卡、无网络，不使用玩家数据或机器时钟。
// 报告同时记录已连通和待接通的环节，数值对照用于观察因果，不把当前价签或货架数量写成验收标准。
'use strict';
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const epoch=+new Date(2026,6,13,14,1),copy=obj=>JSON.parse(JSON.stringify(obj)),report={};
let now=epoch,place=null,sky='clear',temp=23,season='summer',uid=0;
class Clock extends Date{
  constructor(...args){super(...(args.length?args:[now]));}
  static now(){return now;}
}
const events={},history=new Map();
class Event {constructor(type,{detail}){Object.assign(this,{type,detail});}}
const G={save:{settings:{}},isle:true,all:[],pets:[]};
const P={G,mainPet:()=>G.all[0],U:{uid:()=>String(++uid),clamp:(n,l,h)=>Math.max(l,Math.min(n,h)),pick:a=>a[0],rand:(l,h)=>(l+h)/2},
  g3:{MAT:{}},ACTIONS:{},SCENES:{},season:()=>season,env:{get:()=>({weather:{kind:sky,temp},season}),
    weatherAt:at=>({kind:history.get(Math.floor(at/900000))||sky,temp,wind:0,source:'manual'})},
  isle:{dest:()=>place,fort:()=>G.save.econ.fort||={fuel:20}},save:{soon(){},write(){}},ui:{toast(){}}};
const window={PP:P,addEventListener(key,fn){(events[key]||=[]).push(fn);},dispatchEvent(ev){for(const fn of events[ev.type]||[])fn(ev);}};
const sandbox=vm.createContext({window,CustomEvent:Event,Date:Clock,console:{...console,error(...a){throw Error(a.join(' '));}},
  setInterval(){},setTimeout(){}});
for(const name of ['econ','fishdex','angling','craft','civ','quest','life','coffee','country','ecology','vellora','metroGoods','portEconomy','metro','furn',
  'fort_city','fort','country3d','wildlands3d','isleRoots','metroTerrain','coveHouses','tideGardens','craftyards','metro3d','brook3d','gateCrown3d','dest3d','routes','souvenir','journal','journalPlans']){
  const file=path.resolve(__dirname,'../renderer/js',name+'.js');
  vm.runInContext(fs.readFileSync(file,'utf8'),sandbox,{filename:file});
}
const M=P.METRO,C=P.econ,E=C.E,I=C.ITEMS,L=P.LIFE,J=P.journal,R=P.COUNTRY;
const nOf=(id)=>I[id].name;
const keys=Object.keys;
const sum=arr=>arr.reduce((a,b)=>a+b,0);
const total=goods=>sum(Object.values(goods));
const diff=(x,y)=>keys(x).filter(id=>JSON.stringify(x[id])!==JSON.stringify(y[id]));
const entry=(from,id)=>R.sites(from).find(s=>s.pk===id);
function reset(at='metro'){
  history.clear();now=epoch;sky='clear';season='summer';temp=23;place=at;
  G.save={settings:{}};G.isle=true;G.all=[];G.pets=[];
  const e=E();P.ECO.st().rs=323035;P.CIV.st();
  return e;
}
function invariant(m){
  const inTransit=m.work.concat(m.road,m.carry||[]);
  assert.equal(m.boxes+m.dirty+m.totes+inTransit.length,M.CRATES,'周转箱未闭合');
  for(const [k,[,cap]]of Object.entries(M.resources))assert(m.pool[k]>=0&&m.pool[k]<=cap,'原料越界 '+k);
  for(const id of M.ids){
    const t=M.trade(m,id);
    assert(Number.isSafeInteger(t.stock)&&t.stock>=0&&t.stock+t.arriving<=M.goods[id].cap,'货架越界 '+id);
    assert.equal(t.arriving,sum(inTransit.filter(q=>q.id===id).map(q=>q.n)));
    assert(Number.isSafeInteger(t.unit)&&t.unit>0,'单价异常 '+id);
    assert(t.unit>=(I[id].sell||0),'同一件商品立即原样卖出有正收益 '+id);
  }
  const g=m.grove;
  assert(g.wet>=0&&g.wet<=12&&g.bees>=0&&g.bees<=8&&g.ripe>=0&&g.ripe<=16);
  assert.equal(g.cut,g.scraps+4*(sum(g.curing.map(q=>q.n))+g.mulch+g.spread),'果皮没有回到土壤或被重复使用');
  return total(m.stock)+sum(inTransit.map(q=>q.n));
}
function daily(){
  // 用日内时刻积算，跨日的第一刻从零开始。
  let prev=null;
  const accumulated={produced:0,served:0,missed:0,sold:0,reused:0,processed:0,spoiled:0,picked:0,watered:0,cut:0,landed:0,eaten:0,spread:0};
  return {accumulated,add(m){
    for(const k of keys(accumulated))accumulated[k]+=m.day[k]-(prev?.date===m.day.date?prev[k]:0);
    prev={...m.day};
  }};
}
function sample(e,m){
  return {sky,home:{water:+e.civ.water.toFixed(3),wet:+e.eco.wet.toFixed(4)},pool:{...m.pool},
    peach:m.stock.peach,cups:m.stock.d_fruitcup,compost:m.compost,humus:m.humus};
}

// 先测无人经手的一天。每笔投产放进待发箱，途中和店内仍是同一批货。
function quiet(hours,mode,weather){
  const e=reset(),m=M.tick(),start=invariant(m),tracker=daily(),local=mode==='city';
  const before=copy(G.save),calendar=hours*3600000/M.STEP;
  const initial=copy(m.stock),demand={},delivery={};
  let changed=0;
  if(!local)place='orchard';
  for(let t=1;t<=calendar;t++){
    now+=M.STEP;
    sky=weather==='shower'?(t>=28&&t<80?'rain':'clear'):weather;
    history.set(Math.floor(now/M.STEP),sky);
    if(mode!=='closed')P.ECO.liveTick();
    if(!local){
      if(mode==='out'){
        assert.equal(M.tick(),null);
        M.advance(now);assert.equal(m.slot,Math.floor(now/M.STEP));
      }
      continue;
    }
    const old=copy(m);M.tick();
    tracker.add(m);
    const stats=tracker.accumulated;
    const left=invariant(m);
    assert.equal(left,start+stats.produced-stats.served-stats.sold-stats.processed-stats.spoiled,'日内成品收支不平 '+t);
    // 本对照不做公共建设，没有快艇和手动配送。下一刻送达的就是上一刻的 road。
    const bill=m.port.counter,prev=old.port.counter;
    assert.equal(m.pool.orchard+m.port.pending.orchard+(bill.fieldLoss.orchard||0),
      before.econ.metro.pool.orchard+m.grove.picked-m.grove.used,'果园仓与在途、损耗不相符');
    // B9 起所有加工都可能领成品。账本既要核对完整品类，也单查蜜盏三种原料。
    assert.equal(total(bill.processed),stats.processed);
    for(const [id,n] of Object.entries(M.goods.d_fruitcup.recipe.take)){
      assert((bill.processed[id]||0)>=m.grove.cut*n,id+' 鲜切原料未过账');
      if(id==='pear'||id==='peach')assert.equal(bill.processed[id]||0,m.grove.cut*n);
    }
    assert.equal(total(bill.waste)+total(bill.workLoss),stats.spoiled);
    const delivered={};
    for(const q of old.road)delivered[q.id]=(delivered[q.id]||0)+q.n;
    for(const id of M.ids){
      delivery[id]=(delivery[id]||0)+(delivered[id]||0);
      const used=(bill.processed[id]||0)-(prev.processed[id]||0);
      const spoiled=(bill.waste[id]||0)-(prev.waste[id]||0);
      const customers=(delivered[id]||0)+old.stock[id]-m.stock[id]-used-spoiled;
      assert.equal(customers,(bill.used[id]||0)-(prev.used[id]||0),id+' 领货与消费账不同');
      assert(customers>=0,id+' 自动添货失去来历');
      demand[id]=(demand[id]||0)+customers;
      if(old.stock[id]!==m.stock[id])changed++;
    }
  }
  if(!local){
    if(mode==='closed'){
      G.save=copy(before);P.ECO.catchUp();P.ECO.liveTick();
    }
    place='metro';M.tick();
  }
  const account=E().metro;
  const after=copy(account),save=copy(G.save);
  G.save=copy(save);M.tick();
  assert.equal(JSON.stringify(E().metro),JSON.stringify(after),'同刻重开重复进货');
  now-=M.STEP;M.tick();
  assert.equal(JSON.stringify(E().metro),JSON.stringify(after),'回拨时钟重复进货');
  assert.equal(E().fish,before.econ.fish,'无人交易时动用玩家余额');
  if(local){
    assert.equal(total(demand),tracker.accumulated.served);
    assert(tracker.accumulated.served>0&&tracker.accumulated.produced>0&&tracker.accumulated.reused>0);
    assert.equal(total(after.stock)-total(initial),total(delivery)-total(demand)-tracker.accumulated.processed-total(after.port.counter.waste));
  }
  return {account:after,observed:{...sample(E(),after),...(local?{...tracker.accumulated,changed,
      perishable:{eaten:demand.d_fruitcup,delivered:delivery.d_fruitcup},
      noResidentSalesToday:M.ids.filter(id=>!demand[id])}:{}),playerLedgerEntries:after.ledger.length}};
}
function compare(a,b){
  assert.deepEqual(a,b,'连续运行、离开、重开城市账不同');
  return {differentFields:diff(a,b),stockDifferences:diff(a.stock,b.stock).length,
    reservoir:[a.pool.water,b.pool.water],power:[a.pool.power,b.pool.power]};
}
function natural(){
  const a=quiet(24,'city','clear'),r=quiet(24,'city','rain'),s=quiet(24,'city','storm');
  const w=quiet(24,'city','shower'),o=quiet(24,'out','shower');
  const cold=hours=>compare(quiet(hours,'city','clear').account,quiet(hours,'closed','clear').account);
  report.unattended={
    clear:a.observed,rain:r.observed,storm:s.observed,
    sameWeatherDifferentPlace:{present:w.observed,absent:o.observed,comparison:compare(w.account,o.account),closed:compare(w.account,quiet(24,'closed','shower').account)},
    constantWeather:{oneDay:cold(24),threeDays:cold(72),fourDays:cold(96),oneWeek:cold(168)}
  };
}
function weatherWindow(dry=false){
  reset('garden');
  const field=entry('garden',7110);
  assert(R.perform('garden',field,'sow','s_wheat'));
  const plant=entry('orchard',7122);
  place='orchard';assert(R.perform('orchard',plant,'fruit'));
  place='garden';sky=dry?'clear':'rain';
  const records=[];
  for(let i=0;i<4;i++){now+=M.STEP;P.ECO.liveTick();records.push({wet:+P.ECO.st().wet.toFixed(4),
    water:+P.CIV.st().water.toFixed(3),wheat:R.state(field).k,waters:R.state(field).water,
    peach:R.state(plant).k});}
  return records.at(-1);
}

function production(){
  // 走游戏里“学徒体验”的正式收货路径，测图上的原料与真实收支是否相符。
  const lots=[];
  for(const id of ['d_fruitcup','d_milkbread','kit_oak','kit_glass']){
    reset();const m=M.tick(),before=copy(m),v=M.view(7405),answers=M.lesson(id).map(q=>q.answer);
    const made=M.practice(v,id,answers);
    assert(made.ok&&made.batch);
    assert(!M.practice(v,id,answers).ok);
    assert.equal(m.work.find(b=>b.id===id)?.n,made.batch);
    const debit=Object.fromEntries(diff(before.pool,m.pool).map(k=>[k,before.pool[k]-m.pool[k]]));
    const graph=M.chain(id);
    assert.equal(graph.at(-1).id,id);
    const spent=Object.fromEntries(diff(before.stock,m.stock).map(k=>[k,before.stock[k]-m.stock[k]]));
    const stock=m.stock[id];
    const ticks=M.goods[id].recipe.ticks;
    assert(ticks>=1);
    for(let i=1;i<ticks;i++){
      now+=M.STEP;M.tick();invariant(m);
      assert(m.work.some(q=>q.id===id&&q.n===made.batch),id+' 未等醒发、冷却或干燥就发货');
      assert(!m.road.some(q=>q.id===id));
    }
    now+=M.STEP;M.tick();invariant(m);
    assert(m.road.some(q=>q.id===id&&q.n===made.batch),id+' 未从工序转入运输');
    now+=M.STEP;M.tick();invariant(m);
    assert(!m.road.some(q=>q.id===id),'未按班次到货');
    lots.push({id,n:made.batch,graph:graph.map(g=>g.id),debit,spent,stockBefore:stock,productionTicks:ticks,afterArrival:m.stock[id]});
  }
  report.production=lots;
}
function bindCompanion(d){
  const p={name:'阿梨',d:d||{name:'阿梨',species:'cat',id:'pear-cat',stats:{},needs:{hunger:27,thirst:20,energy:60}}};
  p.n=p.d.needs;G.all=[p];G.pets=[p];G.save.pets=[p.d];return p;
}
function oneRecipe(method){
  const e=reset(),p=bindCompanion(),m=M.tick(),item='d_fruitcup',before=copy(m);
  const base=e.fish;
  const need=L.DISH.fruitcup.need;
  const bill=[];
  if(method==='harvest'){
    place='orchard';
    for(const [pk,action] of [[7121,'fruit'],[7122,'fruit'],[7123,'hive']]){
      assert(R.perform('orchard',entry('orchard',pk),action));
      assert(!R.perform('orchard',entry('orchard',pk),action));
    }
  }else{
    const list=method==='shop'?{[item]:1}:need;
    for(const [id,n]of Object.entries(list)){
      const v=M.view(M.source(id).pk),result=M.buy(v,id,n);
      assert(result.ok,id+' 购买失败');
      assert(!M.buy(v,id,n).ok,'旧报价重放');
      bill.push({id,n,price:result.total});
    }
  }
  assert.equal(base-e.fish,sum(bill.map(a=>a.price)));
  place=null;
  const beforeCook=copy(e.bag);
  if(method!=='shop'){
    assert(L.cook('fruitcup'));
    assert(!L.cook('fruitcup'));
    for(const [id,n]of Object.entries(need))assert.equal(beforeCook[id]-C.count(id),n);
  }
  assert.equal(C.count(item),1);
  const age=P.CIV.storage(item);
  assert(C.feedItem(p,item));
  assert(!C.feedItem(p,item));
  assert.equal(C.count(item),0);
  const lent=m.totes;
  if(lent){
    place='metro';const v=M.view('pier');
    assert(M.job(v,'boxes').ok);assert(!M.job(v,'boxes').ok);
    assert.equal(m.dirty,lent);assert.equal(m.totes,0);
    now+=M.STEP;M.tick();
    assert(m.day.reused>=lent);
  }
  invariant(m);
  // 保存整个经济状态和角色记录，销毁当前模型，再读入同一份内存档。
  const state=JSON.stringify(G.save);
  G.save=JSON.parse(state);
  const after=bindCompanion(G.save.pets[0]);
  place='metro';M.tick();
  assert.equal(C.growth(after).foods.filter(x=>x===item).length,1);
  assert.equal(C.count(item),0);assert.equal(E().fish,e.fish);
  const rows=J.read().rows.filter(row=>row.kind==='feed'&&row.pet===after.d.id);
  assert.equal(rows.length,1);
  return {method,bill,spent:base-e.fish,borrowed:lent,washed:m.day.reused,foodStorage:age,
    events:J.read().rows.map(r=>r.kind),remembered:C.growth(after).foods,
    cityFieldsChanged:diff(before,m),hunger:after.n.hunger,thirst:after.n.thirst};
}

// 原料耗尽是压力分支。除指定水库起点和购买预算，所有价格、库存和产能都取正常规则。
function dryReservoir(kind){
  const e=reset();sky=kind;
  const m=M.tick(),id='d_milkbread',before=invariant(m),tracker=daily();
  m.pool.water=0;e.fish=1000;
  const n=m.stock[id],ticket=M.view(M.source(id).pk);
  assert(M.buy(ticket,id,n).ok);
  assert(!M.buy(ticket,id,n).ok);
  assert.equal(m.stock[id],0);
  let waiting=0,peak=0;
  const firstHour=[];
  for(let i=1;i<=96;i++){
    now+=M.STEP;
    M.tick();tracker.add(m);
    const d=tracker.accumulated;
    assert.equal(invariant(m),before+d.produced-d.sold-d.served-d.processed-d.spoiled);
    peak=Math.max(peak,m.dirty);
    if(!m.pool.water&&m.dirty)waiting++;
    if(i<=4)firstHour.push([m.stock[id],M.trade(m,id).arriving,m.pool.water]);
  }
  return {n,firstHour,dirtyPeak:peak,waiting,afterDay:m.stock[id]};
}
function routes(){
  const ids=keys(I),mail=ids.filter(C.mailOrder),sale=ids.filter(id=>I[id].sell);
  const homes=Object.values(P.FURN.D).map(q=>q.shop).filter(Boolean);
  const decor=ids.filter(id=>I[id].kind==='deco');
  const e=reset(),m=M.tick(),before=JSON.stringify(m);place=null;
  const allowance=e.fish=2000;
  for(const id of mail){
    const was=e.fish;
    assert(C.buy(id),'邮购未到账 '+id);
    assert.equal(e.fish,was-I[id].price);
    if(e.owned[id])assert(!C.buy(id));else assert(C.count(id)>0);
  }
  const extras={
    stockChanged:JSON.stringify(m)!==before,
    mail,mailUntracked:mail.filter(id=>!M.source(id)),spent:allowance-e.fish,
    feeHouse:homes,mailHouse:homes.filter(id=>mail.includes(id)),decor,mailDecor:decor.filter(id=>mail.includes(id)),
    overlaps:L.CRAFT.filter(r=>mail.includes(r.id)).map(r=>r.id)
  };
  const local={};
  function sampleAt(from,id,run){
    const e=reset();e.fish=2000;
    if(C.count(id))assert(C.give(id,-C.count(id)));
    const m=M.tick(),before=copy(m),price=M.source(id)?.price;
    place=from;
    const start=e.fish;
    assert(run(),from+' '+id);
    const list=local[from]||=([]);
    list.push({id,price:start-e.fish,counterPrice:price,fieldsChanged:diff(before,m)});
  }
  for(const id of keys(P.COFFEE.prices))sampleAt(null,id,()=>P.COFFEE.restock(id));
  for(const id of ids.filter(id=>C.baitQuote(id)))sampleAt('brook',id,()=>C.buyBait(id));
  for(const id of ids.filter(id=>I[id].kind==='seed'))sampleAt('garden',id,()=>R.perform('garden',entry('garden',7110),'sow',id));
  const channels={};
  for(const [from,items] of Object.entries(local)){
    channels[from==='null'?'coffee':from]={
      items:items.map(r=>r.id),withoutSource:items.filter(r=>r.counterPrice==null).map(r=>r.id),
      moreExpensiveAtCounter:items.filter(r=>r.counterPrice>r.price).map(r=>r.id),
      cityAffected:items.filter(r=>r.fieldsChanged.length).map(r=>r.id)
    };
  }
  report.access={available:ids.length,saleable:sale.length,city:M.ids.length,mail:extras,channels};
}
function compareChoices(){
  const choices=[];
  for(const [i,r] of L.CRAFT.entries()){
    reset();M.tick();const e=E();e.fish=0;
    for(const [k,n]of Object.entries(r.need))assert(C.give(k,n));
    const st=copy(G.save);
    assert(L.craft(i));assert(e.owned[r.id]);assert(!L.craft(i));
    const made=e.fish;
    G.save=copy(st);
    const leftovers={};
    for(const [k,n]of Object.entries(r.need)){
      if(I[k].sell)assert(C.sell(k,n));
      else leftovers[k]=n;
    }
    const proceeds=E().fish,q=M.source(r.id),price=q?.price||I[r.id].price;
    const bought=q?M.buy(M.view(q.pk),r.id,1).ok:C.buy(r.id);
    if(bought)assert(E().owned[r.id]);
    choices.push({name:nOf(r.id),source:q?'metro':'mail',made,proceeds,price,bought,after:bought?E().fish:null,leftovers});
  }
  // 这里只对照一次性取得拥有权的两条路。余款差额不能视作可重复套现。
  report.choices=choices;
}


// 只变一项公共设施，真实做三门学徒练习攒贡献。记录一小时的已用水位，避免只读满库终值。
function collector(kind,build){
  reset();sky=kind;
  const m=M.tick();
  for(const id of ['d_milkbread','d_fruitcup','kit_oak']){
    const v=M.view('civic'),answers=M.lesson(id).map(q=>q.answer);
    assert(M.practice(v,id,answers).ok);
  }
  if(build){
    const v=M.view('civic');
    assert(M.sponsor(v,'water').ok);
    assert(!M.sponsor(v,'water').ok);
  }
  const water=[];
  for(let t=1;t<=4;t++){
    now+=M.STEP;M.tick();invariant(m);water.push(m.pool.water);
  }
  return water;
}
// 同一起点各有一袋咖啡渣，只变是否送交花房。按刻比较收集、腐熟和进入原料池的时间。
function compost(donate){
  reset();assert(C.give('coffeeGrounds',1));
  const m=M.tick(),results=[];
  if(donate){
    const v=M.view('garden');assert(M.job(v,'grounds').ok);assert(!M.job(v,'grounds').ok);
  }
  assert.equal(C.count('coffeeGrounds'),donate?0:1);
  for(let t=1;t<=6;t++){
    now+=M.STEP;M.tick();invariant(m);
    if([1,4,6].includes(t))results.push({t,compost:m.compost,humus:m.humus,seed:m.pool.seed,orchard:m.pool.orchard});
  }
  return results;
}
function inputs(){
  reset('orchard');
  for(let t=0;t<4;t++){now+=M.STEP;P.ECO.liveTick();M.tick();}
  const done=JSON.stringify(G.save),q=M.source('beansLight');
  assert.equal(JSON.stringify(G.save),done,'只读商品来历改变世界');
  report.beforeFirstVisit={hadCity:!!E().metro,coffeeStock:q.available};
  report.collector={clear:collector('clear',false),clearBuilt:collector('clear',true),
    rain:collector('rain',false),rainBuilt:collector('rain',true)};
  report.compost={withoutGift:compost(false),withGift:compost(true)};
}
// 观察同品异源和失败分支。相关断点先写入报告，不把尚未打通的旧行为固化成规格。
function shortcuts(){
  const id='beansLight';
  let e=reset(),m=M.tick();
  const source=M.source(id),receipt=M.buy(M.view(source.pk),id,source.available);
  assert(receipt.ok);
  const q=M.source(id),was=e.fish,n=C.count(id),stub=copy(m);
  const again=M.buy(M.view(q.pk),id,1).ok;
  assert.equal(again,false);assert.equal(e.fish,was);assert.equal(n,C.count(id));
  place=null;
  const refilled=P.COFFEE.restock(id);
  report.whenEmpty={id,initial:source.available,normal:source.price,emptyPrice:q.price,again,refilled,spent:was-e.fish,
    added:C.count(id)-n,changed:diff(stub,m)};
  e=reset();m=M.tick();
  const old=copy(m),initial=e.fish;
  assert(C.sell('carrot',1));
  report.bagSale={changed:diff(old,m),income:e.fish-initial};
  const order=m.request.id;
  if(!C.has(order))assert(C.give(order));
  const start=copy(m),bal=e.fish,ticket=M.view('neighbour');
  assert(M.job(ticket,'order').ok);assert(!M.job(ticket,'order').ok);
  report.residentOrder={id:order,changed:diff(start,m),income:e.fish-bal};
  e=reset();m=M.tick();e.bag[id]=Number.MAX_SAFE_INTEGER;
  const cash=e.fish;
  assert(!M.buy(M.view(source.pk),id).ok);assert.equal(e.fish,cash);
  place=null;
  report.boundary={id,reported:P.COFFEE.restock(id),debited:cash-e.fish,added:C.count(id)-Number.MAX_SAFE_INTEGER};
}
// 独立报价矩阵。控制足货与紧缺两种库存，只抽查买入后立即原样卖回，未模拟四季实际收成。
function resale(){
  reset();const m=copy(M.tick()),ids=M.ids.filter(k=>I[k].sell);
  const rights=L.CRAFT.map(r=>r.id);
  let quotes=0,minMargin=Infinity;
  for(const s of ['spring','summer','autumn','winter']){
    m.season=s;
    for(const id of ids){
      for(const n of [1,M.goods[id].cap]){
        m.stock[id]=n;
        const q=M.trade(m,id);
        const delta=q.unit-I[id].sell;
        minMargin=Math.min(minMargin,delta);
        quotes++;
        assert(delta>=0,'同品立即原样转售有正收益 '+s+' '+id);
      }
    }
  }
  report.instantSale={tradable:ids.length,quotes,minMargin,resaleRights:rights.filter(id=>I[id].sell)};
}
// 同一份咖啡渣只能送花房或在菜园处理一次。跨存档测试最后 1 毫秒，覆盖提前催熟和重复施用。
function gardenSoil(){
  reset();M.tick();assert(C.give('coffeeGrounds'));
  place='garden';
  const bin=R.sites(place).find(q=>q.kind==='compost');
  const soil=()=>Array.from({length:6},(_,i)=>P.CIV.soil(i));
  const start=soil();
  assert(R.perform(place,bin,'mixGrounds'));assert.equal(C.count('coffeeGrounds'),0);
  place='metro';assert(!M.job(M.view('garden'),'grounds').ok);
  place='garden';
  const span=E().country.brewCompost.ready-now;
  assert(span>0);now+=span-1;
  assert(!R.perform(place,bin,'spreadGrounds'));
  G.save=copy(G.save);now++;
  assert(R.perform(place,bin,'spreadGrounds'));
  const after=soil();
  assert(!R.perform(place,bin,'spreadGrounds'));assert.deepEqual(soil(),after);
  return {hours:span/3600000,start,after};
}

// 四条入口共用可生产数量。最后一份原料留给市民；缺水、缺电、缺箱、满货架不能只扣一半材料。
function freshCutTests(){
  const cup='d_fruitcup',cases={};
  const take=M.goods[cup].recipe.take;
  assert.deepEqual(copy(take),copy(L.DISH.fruitcup.need));
  for(const k of ['pear','peach','honeyjar','power','water','boxes','full','partial']){
    reset();const m=M.tick();
    if(k in take)m.stock[k]=1;
    if(k==='power')m.pool.power=2;
    if(k==='water')m.pool.water=0;
    if(k==='boxes'){m.dirty=m.boxes;m.boxes=0;}
    if(k==='full')m.stock[cup]=M.goods[cup].cap;
    if(k==='partial')m.stock.pear=2;
    const before=copy(m),plan=M.fruitStatus(m);
    const result=M.practice(M.view('civic'),cup,M.lesson(cup).map(q=>q.answer));
    const n=k==='partial'?1:0;
    assert(result.ok);assert.equal(result.batch,n);assert.equal(plan.n,n);
    assert.equal(m.day.processed,n*total(take));assert.equal(m.boxes,before.boxes-n);
    for(const id of M.ids)assert.equal(before.stock[id]-m.stock[id],(take[id]||0)*n);
    for(const key of keys(m.pool))assert.equal(before.pool[key]-m.pool[key],n*({water:1,power:3}[key]||0));
    invariant(m);cases[k]=result.batch;
  }
  reset();let m=M.tick();
  for(const id of M.ids)m.stock[id]=M.goods[id].cap;
  m.stock.pear=0;m.pool.orchard=1;
  Object.assign(m.port.bins.orchard,{apple:0,pear:1,peach:0});
  const courier=M.view('pier'),pick=M.tasks(courier).run;
  assert.equal(pick.id,'pear');assert.equal(pick.n,1);
  assert(M.job(courier,'take').ok);assert.equal(m.pool.orchard,0);
  assert(M.job(M.view(pick.to),'drop').ok);assert.equal(m.stock.pear,1);invariant(m);
  reset();m=M.tick();
  const driver={pk:7420,u:41.15,v:19.47,z:1.25};
  P.METRO3D={find:k=>k===7420?driver:null};P.isle.fpState=()=>({q:driver});
  const bill=M.manifest(),record=bill.items.find(q=>q.id===cup),start=copy(m);
  assert(record?.n>0);
  const trip=M.launch(bill,cup);assert(trip.ok);assert(!M.launch(bill,cup).ok);
  for(const [k,v]of Object.entries(take))assert.equal(start.stock[k]-m.stock[k],v*record.n);
  assert.equal(m.pool.orchard,start.pool.orchard);
  assert.equal(start.pool.power-m.pool.power,3+bill.charge);
  assert.equal(start.pool.water-m.pool.water,1);
  assert.equal(m.stock[cup],start.stock[cup]);
  place='garden';now=trip.until-1;M.advance(now);assert(M.activeBoat(m));
  G.save=copy(G.save);now++;m=M.advance(now);assert(!M.activeBoat(m));
  assert.equal(m.stock[cup],start.stock[cup]+record.n);assert.equal(m.day.landed,record.n);
  const before=copy(m);M.advance(now);assert.deepEqual(copy(m),before);invariant(m);
  report.cutting={cases,courier:pick.n,boat:record.n,parts:record.parts};
}
// 压力分支从公共果蜜、桃、梨、蜜和成品库存均空开始，不向玩家背包求助。
function recover(kind){
  const e=reset();sky=kind;const m=M.tick();
  const cup='d_fruitcup',raw=keys(M.goods[cup].recipe.take);
  m.pool.orchard=0;m.pool.honey=0;
  Object.assign(m.port.bins.orchard,{apple:0,pear:0,peach:0});
  for(const id of [...raw,cup])m.stock[id]=0;
  const first={},track=daily(),cash=e.fish,bag=copy(e.bag),start=invariant(m);
  assert(!M.buy(M.view('market'),cup).ok);
  place='orchard';
  for(let i=1;i<=96;i++){
    now+=M.STEP;M.advance(now);track.add(m);
    const d=track.accumulated,g=m.grove;
    assert.equal(invariant(m),start+d.produced-d.processed-d.served-d.sold-d.spoiled);
    assert.equal(m.pool.orchard+m.port.pending.orchard+(m.port.counter.fieldLoss.orchard||0),g.picked-g.used);
    if(g.picked)first.pick??=i;
    if(m.port.counter.harvest.honey)first.hive??=i;
    for(const k of raw)if(m.stock[k])first[k]??=i;
    if(g.cut)first.cut??=i;
    if(m.road.some(q=>q.id===cup))first.transit??=i;
    if(d.landed)first.received??=i;
    if(d.eaten)first.eaten??=i;
    if(g.curing.length)first.curing??=i;
    if(g.spread)first.spread??=i;
  }
  assert.equal(e.fish,cash);assert.deepEqual(copy(e.bag),bag);
  for(const k of raw)assert((k==='honeyjar'?first.hive:first.pick)<first[k]&&first[k]<=first.cut,k+' 未进货就已加工');
  assert(first.cut<first.transit&&first.transit<first.received&&first.received<=first.eaten);
  assert(first.curing>=first.cut&&first.spread>=first.curing+4);
  const d=track.accumulated;
  assert.equal(m.stock[cup],d.landed-d.eaten-(m.port.counter.waste[cup]||0));
  assert.equal(d.cut,d.landed+M.trade(m,cup).arriving+(m.port.counter.workLoss[cup]||0));
  return {first,harvested:d.picked,cut:d.cut,processed:d.processed,delivered:d.landed,eaten:d.eaten,
    stock:m.stock[cup],fertilized:d.spread};
}
// 同一份天候和季节，换档、跨季、插入补算、门口连按都不能改变本应发生的事件。
function clockTests(){
  const queue=[];
  const install=()=>{window.setTimeout=fn=>queue.push(fn);window.performance={now:()=>0};};
  const drain=()=>{
    let count=0;
    while(queue.length){if(++count>500)throw Error('追时未收敛');queue.shift()();}
    assert.equal(M.pending(),0);return count;
  };
  reset('garden');
  const blank=copy(G.save);assert.equal(M.advance(now),null);assert.deepEqual(copy(G.save),blank);
  place='metro';M.tick();const seed=copy(G.save);
  const days=90,end=epoch+days*86400000;
  const skies=new Set(),seasons=new Set();
  for(let i=1;i<=days*96;i++){
    now+=M.STEP;const m=M.advance(now);
    skies.add(m.sky);seasons.add(m.season);
  }
  const expected=copy(E().metro);
  const rewind=()=>{now=epoch;G.save=copy(seed);place='metro';};
  rewind();now=end;M.advance(now,true);
  assert.deepEqual(copy(E().metro),expected);
  rewind();install();
  const old=M.view('market');
  now=end-M.STEP;const m=M.advance(now);
  const initial=M.pending();
  assert(initial>0&&initial<=days*96);assert.equal(queue.length,1);
  const cash=E().fish,fresh=M.view('market'),before=copy(m);
  assert(!M.buy(old,'pear',1).ok);assert(!M.buy(fresh,'pear',1).ok);
  assert(!M.practice(M.view('civic'),'pear',M.lesson('pear').map(r=>r.answer)).ok);
  assert(!M.job(M.view('pier'),'take').ok);
  assert.equal(M.manifest(),null);assert.equal(M.source('pear').available,null);
  assert.equal(E().fish,cash);assert.deepEqual(copy(m),before);
  now=end;M.advance(now);assert.equal(queue.length,1);
  const chunks=drain();
  assert.deepEqual(copy(m),expected);invariant(m);
  rewind();now=end;
  M.advance(now);queue.shift()();assert(M.pending()>0);
  // 突然切换存档。旧回调既不能改新档，也不能继续推进已放下的旧档。
  const oldSave=G.save,torn=copy(G.save);
  G.save=copy(seed);drain();
  assert.deepEqual(copy(oldSave),torn);assert.deepEqual(copy(G.save),seed);
  G.save=copy(torn);M.advance(now);assert(M.pending()>0);
  // 切换天气前 flush 必须一次收口，异步回调不能在天气变化后重放。
  M.advance(now,true);assert.equal(M.pending(),0);
  G.save.settings.weather='rain';drain();
  assert.deepEqual(copy(E().metro),expected);
  for(const bad of [-1,0,Math.floor(+new Date(1970,6,1)/M.STEP)]){
    rewind();E().metro.slot=bad;const saved=copy(E().metro);
    const awake=M.advance(now);
    assert.equal(awake.slot,Math.floor(now/M.STEP));assert.equal(M.pending(),0);
    assert.deepEqual(copy(awake.stock),saved.stock);
    const done=copy(awake);M.advance(now);assert.deepEqual(copy(awake),done);
  }
  rewind();const prior=E().metro;
  delete prior.grove;
  for(const k of ['processed','picked','watered','cut','landed','eaten','bought','spread'])delete prior.day[k];
  const migrated=M.advance(now);assert(migrated.grove);
  assert.deepEqual(copy(migrated.stock),seed.econ.metro.stock);
  rewind();E().metro.v=77;
  const future=copy(G.save);assert.equal(M.advance(now),null);assert.deepEqual(copy(G.save),future);
  delete window.setTimeout;delete window.performance;
  report.clock={days,skies:[...skies],seasons:[...seasons],initial,chunks,saveBytes:Buffer.byteLength(JSON.stringify(expected))};
}
natural();inputs();shortcuts();
report.weatherGarden={clear:weatherWindow(true),rain:weatherWindow()};
production();
report.oneDish=['harvest','ingredients','shop'].map(oneRecipe);
report.waterStress={clear:dryReservoir('clear'),rain:dryReservoir('rain')};
routes();compareChoices();
resale();
report.gardenSoil=gardenSoil();


freshCutTests();
report.recovery={clear:recover('clear'),rain:recover('rain')};
assert(report.recovery.clear.harvested>report.recovery.rain.harvested);
assert(report.recovery.clear.first.received<report.recovery.rain.first.received);
const envFile=path.resolve(__dirname,'../renderer/js/env.js');
vm.runInContext(fs.readFileSync(envFile,'utf8'),sandbox,{filename:envFile});
clockTests();
console.log(JSON.stringify(report,null,2));
