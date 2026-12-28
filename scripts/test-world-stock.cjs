// node scripts/test-world-stock.cjs
// 实际存取档和游戏规则。只替代浏览器存储、时钟、场景地点和显示层，不读取用户数据。
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
process.env.TZ='Asia/Shanghai';
const epoch=+new Date(2026,6,13,14,1),copy=o=>JSON.parse(JSON.stringify(o));
let at=epoch,place=null,raw=null,seed;
class Clock extends Date{
  constructor(...a){super(...(a.length?a:[at]));}
  static now(){return at;}
}
const G={save:null,isle:true,all:[],pets:[],items:[]};
const P={G,ACTIONS:{},SCENES:{},g3:{MAT:{}},ui:{toast(){}},started:true,
  isle:{dest:()=>place,fort:()=>G.save.econ.fort||={}},mainPet:()=>null,holiday:()=>null,
  U:{uid:()=>String(at),clamp:(v,l,h)=>Math.max(l,Math.min(v,h)),rand:(l,h)=>(l+h)/2,pick:a=>a[0]}};
const sandbox=vm.createContext({window:{PP:P,addEventListener(){}},Date:Clock,console,performance:{now:()=>at},
  localStorage:{getItem:()=>raw,setItem:(_,s)=>{raw=s;}},setTimeout(){},setInterval(){},clearTimeout(){}});
vm.runInContext('Math.random=()=>0.25',sandbox);
for(const n of ['save','env','econ','fishdex','angling','craft','civ','life','coffee','country',
                'vellora','metroGoods','portEconomy','metro','country3d','ecology','worldTime']){
  const file=path.resolve(__dirname,'../renderer/js',n+'.js');
  vm.runInContext(fs.readFileSync(file,'utf8'),sandbox,{filename:file});
}
const {METRO:M,COUNTRY:R,COFFEE:F,econ:C,CIV:V}=P,E=C.E,report={};
const snapshot=()=>JSON.stringify(G.save);
const dest=channel=>channel==='coffee'?null:channel;
const plots=R.sites('garden').filter(q=>q.kind==='plot');
function reset(city=true){
  G.save=copy(seed);G.isle=true;place=city?'metro':null;at=epoch;
  const e=E();e.fish=2000;
  if(city)M.tick();
  return e;
}
async function reopen(){
  P.save.write();G.save=null;
  assert(await P.save.load());assert(!F.greet(),'重开重复领取咖啡初始包');
  P.worldTime.resume();
  return E();
}
const stable=(fn,note)=>{
  const before=snapshot();assert(!fn(),note+'不应成功');assert.equal(snapshot(),before,note+'改写存档');
};
const merchant=(channel,id)=>M.quickQuote(channel,id);
function purchase(q,plot=0){
  if(q.channel==='garden')return R.perform('garden',plots[plot],'sow',q);
  if(q.channel==='coffee')return F.restock(q.id,q);
  if(q.channel==='brook')return C.buyBait(q.id,q);
  return false;
}
function emptyBag(id){
  if(C.has(id))assert(C.give(id,-C.count(id)));
}
function prepare(id){
  const e=reset(),m=e.metro,channel=M.goods[id].pickup;
  emptyBag(id);place=dest(channel);
  return {e,m,channel};
}
function matrix(){
  // 从实际入口枚举，再和标注了销售地点的城市商品交叉检查。
  const expected={
    garden:Object.keys(C.ITEMS).filter(k=>C.ITEMS[k].kind==='seed'),
    coffee:Object.keys(F.prices),
    brook:Object.keys(C.ITEMS).filter(k=>C.baitQuote(k)&&M.goods[k])
  };
  report.offers={};
  let count=0;
  for(const [channel,ids] of Object.entries(expected)){
    assert.deepEqual([...M.ids].filter(k=>M.goods[k].pickup===channel).sort(),[...ids].sort());
    report.offers[channel]=ids.length;
    for(const id of ids){
      count++;
      let {e,m}=prepare(id);
      const before=snapshot(),q=merchant(channel,id);
      assert.equal(snapshot(),before,'报价写档 '+id);assert(Object.isFrozen(q)&&q.ok&&!q.first);
      assert.equal(q.unit,M.trade(m,id).unit);assert.equal(q.stock,m.stock[id]);
      const cash=e.fish,b=m.boxes,t=m.totes;
      assert(purchase(q),id+' 购买失败');
      assert.equal(e.fish,cash-q.unit);assert.equal(m.stock[id],q.stock-1);
      assert.equal(m.day.sold,1);assert.equal(m.life.spent,q.unit);
      assert.equal(m.boxes,b);assert.equal(m.totes,t);
      assert.deepEqual(copy(m.ledger[0]),{at,event:channel,id,n:1,amount:-q.unit});
      if(channel==='garden'){assert.equal(C.count(id),0);assert.equal(e.farm[0].crop,C.ITEMS[id].crop);}
      else assert.equal(C.count(id),1);
      stable(()=>purchase(q,1),'已成交报价不可重放 '+id);
      stable(()=>M.quickBuy(copy(q),1).ok,'复制报价无效 '+id);
      // 让市民买到仅剩最后一份时检查涨价、售罄和同城双向可见。
      ({e,m}=prepare(id));m.stock[id]=1;
      const scarce=merchant(channel,id);
      assert.equal(scarce.unit,M.trade(m,id).unit);
      assert(scarce.unit>q.unit,id+' 缺货价未同步');
      assert(purchase(scarce));assert.equal(m.stock[id],0);
      place='metro';
      stable(()=>M.buy(M.view(M.goods[id].shop),id).ok,'本地卖空后柜台仍出货 '+id);
      ({e,m}=prepare(id));place='metro';
      const sale=M.buy(M.view(M.goods[id].shop),id,m.stock[id]);assert(sale.ok);
      emptyBag(id);place=dest(channel);
      const sold=merchant(channel,id);
      assert(!sold.ok&&!sold.stock);
      stable(()=>purchase(sold),'柜台卖空后异地仍出货 '+id);
    }
  }
  assert.equal(M.ids.length,70);assert.equal(count,29);
  assert.equal(merchant('coffee','s_wheat'),null);
  assert.equal(merchant('brook','__proto__'),null);
  assert.equal(merchant('brook','bait_cricket'),null);
  const city=reset().metro,unchanged=JSON.stringify(city);place='brook';
  assert(C.buyBait('bait_cricket'));assert.equal(JSON.stringify(city),unchanged);
  report.checked=count;
}
async function startup(){
  const firstStock={};
  for(const [channel,ids] of Object.entries({
    garden:['s_wheat','s_corn','s_rice','s_pumpkin','s_radish','s_potato'],
    coffee:['beansLight','coffeeDairy','beansMedium','coffeeDairy','beansDark','coffeeDairy'],
    brook:['bait_lure','bait_worm','bait_dough','bait_worm','bait_worm','bait_dough']
  })){
    let e=reset(false);place=dest(channel);
    const before=snapshot(),first=merchant(channel,ids[0]);
    for(let i=0;i<25;i++)merchant(channel,ids[i%ids.length]);
    assert.equal(snapshot(),before,'查看首箱发放物品');assert(first.first&&first.stock===ids.length);
    for(const [i,id] of ids.entries()){
      const q=merchant(channel,id),cash=e.fish;
      assert(q.ok);assert.equal(q.stock,ids.length-i);
      assert(purchase(q,i));assert.equal(e.fish,cash-q.unit);
      assert(!e.metro);assert.equal(e.firstBox[channel],i+1);
      if(i===2)e=await reopen();
    }
    assert(!merchant(channel,ids[0]).ok);
    const held=merchant(channel,ids[0]);at+=M.STEP*32;e=await reopen();
    assert.equal(merchant(channel,ids[0]).stock,0);assert(!e.metro);
    firstStock[channel]=e.firstBox[channel];
    if(channel==='garden'){
      assert(e.farm.every(Boolean));assert(C.harvest(0));assert(C.has('s_wheat'));
      const cash=e.fish;
      assert(R.perform('garden',plots[0],'sow',{id:'s_wheat',own:true}));
      assert.equal(e.fish,cash);
    }
    place='metro';M.tick();place=dest(channel);
    assert(!M.quickBuy(held,0).ok);
    const current=merchant(channel,ids[0]);assert(!current.first&&current.stock>0);
    assert.equal(current.unit,M.source(ids[0]).price);
  }
  report.firstStock=firstStock;
}
function guardRails(){
  const id='s_wheat',channel='garden';
  let {e,m}=prepare(id);
  stable(()=>R.perform('garden',plots[0],'sow',{id,own:true}),'袋中种子丢失，不能自动付钱');
  const q=merchant(channel,id);
  place=null;
  stable(()=>M.quickBuy(q,0).ok,'离开销售点购买');
  place=channel;
  stable(()=>M.quickBuy(q,0).ok,'离场旧单据未失效');
  const bad=merchant(channel,id);
  stable(()=>M.quickBuy(bad,-1).ok,'种子送到无效地块');
  const stopped=merchant(channel,id),plant=C.plant;
  C.plant=()=>false;
  try{stable(()=>purchase(stopped),'播种失败未回滚');}finally{C.plant=plant;}
  stable(()=>purchase(stopped),'失败单据被重复使用');
  const self=merchant(channel,id);assert(C.give(id));
  stable(()=>purchase(self),'自留种变化后直接消耗');
  const wallet=e.fish,shelf=m.stock[id];
  assert(R.perform('garden',plots[0],'sow',{id,own:true}));
  assert.equal(e.fish,wallet);assert.equal(m.stock[id],shelf);
  const occupied=merchant(channel,id);
  stable(()=>purchase(occupied),'已种植的地块重复收费');
  const stale=merchant(channel,id);
  at+=M.STEP;P.worldTime.flush();
  stable(()=>purchase(stale,1),'跨刻旧价被接受');
  for(const key of ['s_rice','beansMedium','bait_dough']){
    const {e,m,channel}=prepare(key);
    let offer=merchant(channel,key);
    e.bag[key]=Number.MAX_SAFE_INTEGER;
    stable(()=>purchase(offer),'超量时扣款 '+key);
    assert(!merchant(channel,key).ok);emptyBag(key);
    offer=merchant(channel,key);e.fish=0;
    stable(()=>purchase(offer),'余额变化后成交 '+key);
    e.fish=100;
    offer=merchant(channel,key);
    const oldGive=C.give;
    C.give=()=>false;
    try{stable(()=>purchase(offer),'背包拒收后扣款 '+key);}finally{C.give=oldGive;}
    assert.equal(m.day.sold,0);
    const old=merchant(channel,key);
    place='metro';const v=M.view(M.goods[key].shop);
    assert(M.buy(v,key).ok);emptyBag(key);place=dest(channel);
    stable(()=>purchase(old),'柜台先买后异地报价未失效 '+key);
    const off=merchant(channel,key);
    assert(purchase(off,1));place='metro';
    stable(()=>M.buy(M.view('civic'),key).ok,'绕过柜台位置 '+key);
    stable(()=>M.buy(v,key).ok,'异地成交后柜台旧单可复用 '+key);
  }
  // 购买额度和装备持久性与打开菜单的次数无关。
  const common=prepare('beansLight');
  const n=common.m.stock.beansLight,prices=[],start=common.e.fish;
  for(let i=0;i<n;i++){
    const offer=merchant('coffee','beansLight');
    assert(offer.ok&&offer.stock===n-i);prices.push(offer.unit);assert(purchase(offer));
  }
  assert(!merchant('coffee','beansLight').ok);
  assert.equal(common.e.fish,start-prices.reduce((a,b)=>a+b,0));
  assert.equal(C.count('beansLight'),n);
  report.soldAll=prices;
}
async function waitForFreight(){
  report.restock={};
  for(const id of ['beansLight','s_wheat','bait_dough']){
    let {m,channel}=prepare(id);
    place='metro';
    const ticket=M.view(M.goods[id].shop);
    assert(M.buy(ticket,id,m.stock[id]).ok);
    emptyBag(id);place=dest(channel);
    const empty=merchant(channel,id);assert(!empty.ok&&!empty.stock);
    // 时钟推进后货物先在加工台，再由路运抵店。仅读取报价不提前卸货。
    at+=M.STEP;P.worldTime.flush();
    const packed=merchant(channel,id);assert(!packed.ok&&packed.arriving>0&&packed.eta>at);
    stable(()=>purchase(packed),'加工台提前发货');
    at+=M.STEP;m=(await reopen()).metro;
    const moving=merchant(channel,id);assert(!moving.ok&&moving.arriving>0);
    assert.equal(moving.eta,packed.eta);
    at=moving.eta-1;P.worldTime.flush();
    stable(()=>purchase(moving),'提前一毫秒取在途库存');
    at++;P.worldTime.flush();
    const landed=merchant(channel,id);
    assert(landed.ok&&landed.stock>0);assert(purchase(landed));
    assert.equal(m.stock[id],landed.stock-1);
    const count=m.day.sold,offer=merchant(channel,id),cash=E().fish;
    const loaded=await reopen();assert.equal(loaded.fish,cash);assert.equal(loaded.metro.day.sold,count);
    stable(()=>purchase(offer,1),'重开的旧报价被接受');
    report.restock[id]={packed:packed.arriving,available:landed.stock,arrival:landed.unit,delayMin:(at-epoch)/60000};
  }
}
async function coffeeCold(){
  const {e}=prepare('coffeeDairy');
  emptyBag('beansMedium');emptyBag('freshmilk');
  const buy=id=>assert(purchase(merchant('coffee',id)));
  buy('beansMedium');buy('coffeeDairy');
  const stamp=copy(V.batch('coffeeDairy')),cash=e.fish;
  assert.equal(V.storage('coffeeDairy').fresh,1);
  assert(F.start({roast:'medium',drink:'latte'}));
  const step=F.pending();assert(F.finish(step));assert(!F.finish(step));
  assert.equal(C.count('beansMedium'),0);assert.equal(C.count('coffeeDairy'),0);
  at+=M.STEP*2;await reopen();
  buy('coffeeDairy');const after=copy(E().metro),balance=E().fish;
  assert(balance<cash);assert(F.cancel());assert(!F.cancel());assert(!F.finish(step));
  assert.equal(C.count('beansMedium'),1);assert.equal(C.count('coffeeDairy'),2);
  assert.deepEqual(copy(V.batch('coffeeDairy')),stamp);
  assert.equal(E().fish,balance);assert.deepEqual(copy(E().metro),after,'取消制作重复退回钱款或货架');
  assert(F.start({roast:'medium',drink:'cappuccino'}));
  while(F.pending())assert(F.finish(F.pending()));
  assert.equal(C.count('coffeeDairy'),1);assert.equal(C.count('coffeeGrounds'),1);
  assert(V.batch('coffeeDairy')[0]>stamp[0]);
  assert.equal(E().fish,balance);assert.equal(E().metro.day.sold,3);
  assert(!F.cancel());assert.equal(F.record().cup.sips,3);
  const b=F.record().cup;
  assert(F.sip(b.id,3));assert(!F.sip(b.id,3));
  report.coffee={milkLeft:C.count('coffeeDairy'),milkTimestamp:stamp,remainingStamp:copy(V.batch('coffeeDairy')),paidOutlets:E().metro.day.sold};
}
function frozen(){
  const {e,m}=prepare('beansLight');
  const queue=[];
  const old=merchant('coffee','beansLight'),wallet=e.fish;
  sandbox.window.setTimeout=f=>queue.push(f);sandbox.window.performance={now:()=>0};
  at+=M.STEP*96*4;M.advance(at);
  assert(M.pending()>0);
  const waiting=merchant('coffee','beansLight');
  assert(!waiting.ok);stable(()=>purchase(old),'追时中使用离线旧报价');
  stable(()=>purchase(waiting),'追时中使用临时货架');
  assert.equal(e.fish,wallet);
  while(queue.length)queue.shift()();
  assert.equal(M.pending(),0);assert.equal(e.fish,wallet);
  assert(merchant('coffee','beansLight').ok);
  delete sandbox.window.setTimeout;delete sandbox.window.performance;
  m.v=88;
  const future=merchant('coffee','beansLight');
  assert(!future.ok);stable(()=>purchase(future),'版本不兼容时回到首箱购买');
  m.v=1;m.stock.beansLight=-1;
  const damaged=merchant('coffee','beansLight');
  assert(!damaged.ok);stable(()=>purchase(damaged),'损坏货架继续扣款');
  report.interrupted={days:4,waiting:waiting.short,protected:true};
}
function handmade(){
  const e=reset(false);place=null;
  emptyBag('beansDark');emptyBag('coffeeDairy');emptyBag('beansMedium');
  e.fish=0;e.firstBox={garden:6,coffee:6,brook:6};
  // 自产豆、牧场奶、留种、制饵即使所有商贩都断货也能使用。
  assert(C.give('coffeeGreen'));assert(C.give('freshmilk'));
  const fresh=copy(V.batch('freshmilk'));
  assert(F.start({drink:'latte',roast:'dark'}));
  assert(F.finish(F.pending()));assert(F.finish(F.pending()));
  assert.equal(C.count('beansDark'),4);assert.equal(C.count('freshmilk'),0);
  const held=copy(F.record().brew);
  e.bag.beansDark=Number.MAX_SAFE_INTEGER;
  assert(!F.cancel());assert.deepEqual(copy(F.record().brew),held);assert(!C.has('freshmilk'));
  e.bag.beansDark=4;at+=M.STEP;
  assert(F.cancel());assert.equal(C.count('beansDark'),5);
  assert.deepEqual(copy(V.batch('freshmilk')),fresh);
  assert(C.give('corn'));const dough=P.CRAFT.RECIPES.find(r=>r.id==='dough');
  assert(P.CRAFT.make(dough));assert.equal(C.count('bait_dough'),5);
  place='garden';assert(R.perform('garden',plots[0],'sow',{id:'s_carrot',own:true}));
  assert.equal(C.count('s_carrot'),1);
  assert.equal(e.fish,0);assert(!e.metro);
  report.handmade={cash:e.fish,beans:C.count('beansDark'),milk:C.count('freshmilk'),bait:C.count('bait_dough')};
}
(async()=>{
  assert.equal(await P.save.load(),false);
  const e=E();P.ECO.st();V.st();P.worldTime.resume();
  assert(F.greet());assert(!F.greet());assert(!e.metro&&!e.firstBox);
  seed=copy(G.save);
  matrix();await startup();guardRails();await waitForFreight();await coffeeCold();frozen();handmade();
  console.log(JSON.stringify({passed:true,report},null,2));
})().catch(e=>{console.error(e);process.exitCode=1});
