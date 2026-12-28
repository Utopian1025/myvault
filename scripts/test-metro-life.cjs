// node scripts/test-metro-life.cjs  不依赖浏览器，无外部存档。用真实经济、种植、咖啡和城市模块。
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
let now=+new Date(2026,6,13,14,1),where='metro',weather='sun',saved=0,season='summer';
class Clock extends Date{
  constructor(...a){super(...(a.length?a:[now]));}
  static now(){return now;}
}
const PP={U:{clamp:(n,l,h)=>Math.max(l,Math.min(n,h))},ACTIONS:{},G:{save:{},all:[],pets:[]},SCENES:{},isle:{dest:()=>where},
  env:{get:()=>({weather:{kind:weather}})},season:()=>season,save:{soon:()=>saved++},ui:{toast(){}}};
const sandbox=vm.createContext({window:{PP,addEventListener(){}},setInterval(){},setTimeout(){},console,Date:Clock});
function load(name){
  const file=path.resolve(__dirname,'../renderer/js',name+'.js');
  vm.runInContext(fs.readFileSync(file,'utf8'),sandbox,{filename:file});
}
for(const name of ['econ','craft','civ','life','coffee','country','vellora','metroGoods','portEconomy'])load(name);
load('metro');
const M=PP.METRO,E=PP.econ.E;

const sceneHome=JSON.stringify({pets:[{id:'cat',name:'伴伴'}],econ:{fish:19,bag:{s_carrot:1,carrot:3},owned:{lamp:1},welcomed:1,layout:[{f:'lamp',u:12,v:10}]}});
const begin=(money=50)=>{
  PP.G.save=JSON.parse(sceneHome);where='metro';E().fish=money;
  return M.tick();
};
const reload=()=>{PP.G.save=JSON.parse(JSON.stringify(PP.G.save));return M.tick();};
const all=()=>JSON.stringify(PP.G.save);
const noChange=(f,msg)=>{
  const before=all(),out=f();assert(!out.ok,msg+' 被错误地允许');assert.equal(all(),before,msg+' 修改了存档');
};
const read=(k,id)=>k[id]||0;
function invariant(m){
  const onWay=m.work.concat(m.road,m.carry||[]);
  assert.equal(m.boxes+m.totes+m.dirty+onWay.length,M.CRATES,'周转箱守恒');
  for(const k of ['boxes','totes','dirty','merit','humus','compost'])assert(Number.isSafeInteger(m[k])&&m[k]>=0,k);
  for(const [id,[,cap]] of Object.entries(M.resources))assert(m.pool[id]>=0&&m.pool[id]<=cap,id);
  for(const id of M.ids){
    const p=M.trade(m,id);
    assert(p.stock>=0&&p.stock+p.arriving<=M.goods[id].cap,id+' 超售或溢出');
    assert.equal(p.arriving,onWay.filter(a=>a.id===id).reduce((n,b)=>n+b.n,0));
    assert(Number.isSafeInteger(p.unit)&&p.unit>0&&p.unit>=(PP.econ.ITEMS[id].sell||0),id+' 价格异常');
  }
  assert(m.ledger.length<=12);
}
where='forest';
const initial=all();assert.equal(M.tick(),null);assert.equal(M.view(7400),null);
assert.equal(M.site(7402).name,'百合花房');assert.equal(M.site('__proto__'),undefined);
for(const p of M.sites){
  assert(!M.staffed(p.id,p.start-1));assert(M.staffed(p.id,p.start));assert(!M.staffed(p.pk,p.end));
  if(p.home)for(let h=0;h<24;h++)assert(!(M.staffed(p.id,h)&&M.staffed(p.home,h)),'店员同时在路上和店里');
  assert(M.label(p.id).length>0);
}
assert.equal(initial,all(),'地图预览或离城时产生数据');
let m=begin();
assert.equal(E().fish,50);assert.equal(E().bag.s_carrot,1);assert.equal(E().owned.lamp,1);assert.equal(E().layout[0].f,'lamp');
assert.equal(M.ids.length,Object.keys(M.goods).length);assert.equal(new Set(M.ids).size,M.ids.length);
assert.deepEqual([...M.ids].filter(id=>M.goods[id].plant).sort(),Array.from(PP.LIFE.CROPS_IDS,k=>PP.LIFE.PL[k].seed).sort());
const used=new Set();
let edges=0,allActions=0,questions=0;
for(const id of M.ids){
  const g=M.goods[id], chain=M.chain(id),seen=new Set(),item=PP.econ.ITEMS[id];
  assert.equal(g.name,item.name);
  assert(g.use&&g.group&&g.freight.length===3&&g.freight.every(Boolean));
  assert.equal(chain.at(-1).id,id);
  assert(chain[0].resource);
  for(const n of chain){
    assert(!seen.has(n.id),id+' 重复或循环');
    assert(n.name&&n.place&&n.role&&n.tool&&n.how&&n.how.length>10,n.id);
    for(const dep of n.from){assert(seen.has(dep),id+' 断链 '+dep);edges++;}
    if(!n.from.length)assert(M.resources[n.resource],id+' 来源未到自然原料');
    seen.add(n.id);used.add(n.id);
  }
  assert(g.resources.length);
  const q=M.lesson(id);
  assert.equal(q.length,3);
  for(const row of q){
    assert.equal(new Set(row.choices).size,3);assert(row.choices.includes(row.answer));questions++;
  }
  m=begin(0);
  const v=M.view(g.shop);
  const src=M.source(id);assert.equal(src.pk,v.p.pk);assert.equal(src.price,M.trade(m,id).unit);
  assert.equal(src.available,m.stock[id]);assert.equal(src.id,id);assert.equal(src.shop,g.shop);
  assert.equal(M.preselect(id),true);
  noChange(()=>M.buy(v,id),'余额不足');E().fish=1000;
  noChange(()=>M.buy(M.view('civic'),id),'公所远程付款');
  for(const n of [0,-1,1.5,Infinity,NaN,'1',g.cap+1,m.stock[id]+1])noChange(()=>M.buy(v,id,n),id+' 数量 '+n);
  const n=g.own?1:Math.min(m.stock[id],2),stock=m.stock[id],onHand=read(E().bag,id);
  const price=M.quote(v,id,n),out=M.buy(v,id,n);
  assert(out.ok&&price.ok);assert.equal(E().fish,1000-price.total);
  assert.equal(M.source(id).owned,src.owned+n);
  assert.equal(m.stock[id],stock-n);assert.equal(m.life.spent,price.total);
  noChange(()=>M.buy(v,id,n),'重复付款');allActions++;
  if(g.own){
    assert(E().owned[id]);noChange(()=>M.buy(M.view(g.shop),id),'重复购置家具装扮');
    assert.equal(JSON.stringify(E().layout),JSON.stringify(JSON.parse(sceneHome).econ.layout));
  }else assert.equal(E().bag[id],onHand+n);
  const before=all();m=reload();assert.equal(all(),before);
  noChange(()=>M.buy(v,id),'跨存档报价');
  noChange(()=>M.practice(M.view('civic'),id,[]),'空白答卷');
  noChange(()=>M.practice(M.view('civic'),id,['错','错','错']),'错误答卷');
  const a=q.map(t=>t.answer),result=M.practice(M.view(g.shop),id,a);
  assert(result.ok&&m.stamps[id]);assert.equal(result.pay,1);allActions++;
  noChange(()=>M.practice(M.view('civic'),id,a),'重复学徒奖励');
  invariant(m);
}
assert.equal(used.size,Object.keys(M.nodes).length,'有未展示的原料和工序');
assert.equal(M.chain('unknown').length,0);
assert.equal(M.preselect(null),false);assert.equal(M.source('none'),null);
for(const [id,cost] of [['kit_oak',3],['kit_glass',3],['kit_clay',2]]){
  m=begin(30);m.stock[id]=1;
  const from=M.source(id);assert.equal(from.price,cost);assert.equal(from.pk,7403);
  assert(M.buy(M.view(from.pk),id).ok);assert.equal(E().bag[id],1);assert.equal(M.source(id).available,0);
  assert(!PP.econ.edible(id));assert(!PP.econ.ITEMS[id].sell);
}
m=begin(200);
for(const bad of ['__proto__','unknown','constructor','toString',null])noChange(()=>M.buy(M.view('market'),bad),'未知物资');
const offer=M.view('market');
where='forest';noChange(()=>M.buy(offer,'henegg'),'离城交易');
where='metro';now+=M.STEP;M.tick();noChange(()=>M.buy(offer,'henegg'),'跨时段报价');
const emptied=M.view('market'),milkPrice=M.trade(m,'freshmilk').unit;
assert(M.buy(emptied,'freshmilk',m.stock.freshmilk).ok);
assert(M.trade(m,'freshmilk').unit>milkPrice);
noChange(()=>M.buy(M.view(7400),'freshmilk'),'库存不足');
now+=8*M.STEP;M.tick();assert(m.stock.freshmilk>0,'售罄后未能补货');
const p={name:'伴伴',d:{id:'m',lv:2,xp:0},n:{hunger:1,thirst:2},aff:0,addAff(n){this.aff+=n;},think(){}};
PP.F={main:()=>p};
const purchase=id=>{const g=M.goods[id];assert(M.buy(M.view(g.shop),id).ok,id);};
purchase('apple');assert(M.quickUse(M.view('market'),'apple').ok);assert.equal(p.n.hunger,21);
purchase('tulip');assert(M.quickUse(M.view('garden'),'tulip').ok);assert.equal(p.n.hunger,21);assert(p.aff>=4);
purchase('s_rose');noChange(()=>M.quickUse(M.view('garden'),'s_rose'),'将种子当食物');
purchase('breadflour');assert(PP.LIFE.cook('milkbread'));assert.equal(E().bag.d_milkbread,1);
purchase('beansMedium');purchase('coffeeDairy');assert(!PP.COFFEE.lack(PP.COFFEE.DEFAULT),'采购咖啡材料未进入咖啡角');
purchase('bait_lure');assert(PP.econ.has('bait_lure'));
purchase('combedwool');purchase('combedwool');
PP.LIFE.craft(PP.LIFE.CRAFT.findIndex(r=>r.id==='beanie'));assert(E().owned.beanie);
invariant(m);
const loaded=M.view('pier'),run=M.tasks(loaded).run,moneyBefore=E().fish;
assert(run.to&&run.allowed);assert(M.job(loaded,'take').ok);
noChange(()=>M.job(loaded,'take'),'旧单重复接单');noChange(()=>M.job(M.view('pier'),'take'),'带货时再次领货');
noChange(()=>M.job(M.view('pier'),'drop'),'驿站自行结算');invariant(m);
where='forest';now+=10*M.STEP;assert.equal(M.tick(),null);
where='metro';m=reload();invariant(m);assert.equal(m.carry.id,run.id);
const onShelf=m.stock[run.id];assert(M.job(M.view(run.to),'drop').ok);
assert.equal(m.stock[run.id],onShelf+run.n);assert.equal(E().fish,moneyBefore+3);assert(!m.carry);
noChange(()=>M.job(M.view(run.to),'drop'),'重复领取运费');noChange(()=>M.job(M.view('pier'),'take'),'运费冷却');
const order=M.tasks(M.view(7411)).order;
delete E().bag[order.id];noChange(()=>M.job(M.view(7411),'order'),'采购委托无货');
PP.econ.give(order.id,1);const balance=E().fish;assert(M.job(M.view(7411),'order').ok);
assert(!E().bag[order.id]);assert.equal(E().fish,balance+order.pay);
noChange(()=>M.job(M.view(order.to),'order'),'其他站重复领报酬');
assert(m.totes>0);assert(M.job(M.view('civic'),'boxes').ok);
noChange(()=>M.job(M.view('pier'),'boxes'),'空箱重复归还');invariant(m);
m.compost=0;PP.econ.give('coffeeGrounds');
assert(M.job(M.view('garden'),'grounds').ok);assert(!E().bag.coffeeGrounds);assert.equal(m.compost,2);
noChange(()=>M.job(M.view('civic'),'grounds'),'重复兑换咖啡渣');
const exercise=id=>M.practice(M.view('civic'),id,M.lesson(id).map(t=>t.answer));
for(const id of M.ids)assert(exercise(id).ok);assert.equal(m.day.paid,3);
noChange(()=>M.sponsor(M.view('works'),'solar'),'越过公所审批');
for(const k of Object.keys(M.projects)){
  for(let n=1;n<=2;n++){
    const v=M.view(7405),money=E().fish,points=m.merit;
    assert(M.sponsor(v,k).ok);assert.equal(m.projects[k],n);assert.equal(E().fish,money);
    assert.equal(points-m.merit,n*3);noChange(()=>M.sponsor(v,k),'重复建设');
  }
  noChange(()=>M.sponsor(M.view('civic'),k),'越过最高等级');
}
invariant(m);
const start=now,beforeRewind=all();now-=24*3600000;M.tick();assert.equal(all(),beforeRewind,'倒拨时钟重复结算');now=start;
const variants=8;
let steps=0,stockSeen=new Set(),harvested=0,spent=0;
for(let w=0;w<variants;w++){
  weather=['clear','storm','rain','fog','snow','windy','cloudy','heavysnow'][w];season=['winter','spring','summer','autumn'][w%4];
  for(let i=0;i<96;i++){
    now+=M.STEP;M.tick();const stable=all();M.tick();assert.equal(all(),stable);
    if(i%16===0)m=reload();
    invariant(m);for(const id of M.ids)if(M.trade(m,id).trend)stockSeen.add(id);
    harvested=Math.max(harvested,m.day.produced);spent=Math.max(spent,m.day.served);steps++;
  }
}
assert(stockSeen.size>15);assert(harvested>0&&spent>0,'城市没有自主生产消费');
const locked=E().fish;
now+=90*86400000;M.tick();invariant(m);assert.equal(E().fish,locked);assert.equal(m.slot,Math.floor(now/M.STEP));
const after=all();m=reload();assert.equal(all(),after,'长时间离线后重复结算');assert(m.request&&!m.request.done);
const answer=E().metro;E().metro={v:77,record:'future'};const f=all();
assert.equal(M.tick(),null);assert.equal(f,all());E().metro=answer;

// 驾驶台和贝雕各自受地点限制。舱单不可代替商店报价、代替玩家，或倒回旧档继续操作。
function quayRegression(){
  const driver={pk:7420,u:41.15,v:19.47,z:1.25},shell={pk:7421,u:30.7,v:15.75,z:1.25};
  PP.METRO3D={find:id=>id===7420?driver:id===7421?shell:null};
  const f={q:{...driver}};PP.isle.fpState=()=>f;
  let voyages=0,samples=0,chimes=0;
  // 前一组是连续大雪，旧规则仍能出海。现在核对雪、风、雷暴和人工禁航，再在晴天逐项验艇。
  for(const k of ['heavysnow','windy','storm','heavyrain']){
    weather=k;const m=begin();const order=M.manifest();
    assert(order.sea.closed&&order.sea.reason&&order.items.length===0,k+' 错误放行');
    noChange(()=>M.launch(order,'freshmilk'),k+' 强行出港');samples++;
    assert(M.ecology.act(m,'pier','close').ok);
    assert(M.ecology.act(m,'pier','open').ok);
    assert(M.manifest().sea.closed,k+' 人工解禁穿过坏天气');
  }
  weather='clear';
  for(const grade of [0,1,2])for(const second of [0,875,898]){
    now=Math.ceil(now/M.STEP)*M.STEP+second*1000;
    let port=begin(25);port.projects.ferry=grade;
    const v=M.manifest(),item=v.items.find(q=>q.id==='freshmilk')||v.items[0];assert(item?.n>0&&item.name);
    const old=port.stock[item.id],charge=port.pool.power;
    f.q={...shell};assert.equal(M.manifest(),null);
    noChange(()=>M.launch(v,item.id),'远程发船');f.q={...driver};
    noChange(()=>M.launch(M.view('pier'),item.id),'柜台冒充舱单');
    noChange(()=>M.launch(v,'constructor'),'非法货号');
    const sent=M.launch(v,item.id);assert(sent.ok);assert.equal(sent.until,now+v.seconds*1000);
    assert.equal(port.stock[item.id],old);assert.equal(port.boxes,M.CRATES-1);assert.equal(E().fish,25);
    assert.equal(charge-port.pool.power,v.charge+item.parts.find(([k])=>k==='薪炭')[1]);
    noChange(()=>M.launch(v,item.id),'重复点击');noChange(()=>M.launch(M.manifest(),item.id),'同艇叠单');
    assert.equal(M.activeBoat(M.tick()).n,item.n);
    invariant(port);
    now=sent.until-1;port=reload();invariant(port);
    assert(M.activeBoat(port));const before=port.stock[item.id],dirty=port.dirty;
    now=sent.until;M.tick();
    assert.equal(M.activeBoat(port),undefined);assert.equal(port.stock[item.id],before+item.n);
    assert.equal(port.dirty,dirty+1);assert.equal(port.lastBoat.id,item.id);assert.equal(port.lastBoat.at,sent.until);
    const done=all();M.tick();port=reload();assert.equal(all(),done,'快艇在重启后被重复结算');invariant(port);
    const ticket=M.manifest();port=reload();
    noChange(()=>M.launch(ticket,item.id),'重读前舱单');
    voyages++;
  }
  let port=begin();const ticket=M.manifest();assert(M.launch(ticket,ticket.items[0].id).ok);
  where=null;now+=7200000;assert.equal(M.tick(),null);where='metro';port=reload();
  invariant(port);assert(!M.activeBoat(port));assert.equal(port.lastBoat.id,ticket.items[0].id);voyages++;
  port=begin();port.pool.power=1;assert.equal(M.manifest().items.length,0);
  port.pool.power=60;port.boxes=0;assert.equal(M.manifest().items.length,0);samples+=2;
  assert(!M.setChime([2,4,3]));f.q={...shell};
  for(const notes of [[-1],[5],[1.5],['0'],[null],Array(2),Array(9).fill(1),{}]){
    const before=all();assert(!M.setChime(notes));assert.equal(all(),before);chimes++;
  }
  const notes=[0,3,2,4,3,0,2,1];assert(M.setChime(notes));notes[0]=1;
  port=reload();assert.equal(port.chime[0],0);assert(M.setChime([]));assert(!port.chime);
  return {voyages,samples,chimes};
}
// 咖啡园和农场都取正式采收入口。给镇上设置两种缺货现场，不跳过工班、装箱或发车。
function harvestRegression(){
  require('./load-landscapes.cjs')(sandbox);PP.G.isle=true;
  const C=PP.COUNTRY,take=(pk,verb)=>{
    const s=C.byPk(where,pk);assert.equal(C.action(s).verb,verb);
    assert.equal(C.perform(where,s,verb),true,where+' '+verb);
  };
  const chains=[];
  for(const coffee of [true,false]){
    now=+new Date(2026,6,13,14,1);weather='sun';season='summer';
    let city=begin();
    const item=coffee?'coffeeGreen':'breadflour',output=coffee?'beansMedium':'d_milkbread',expected=coffee?5:1;
    E().bag={};where=coffee?'coffee':'farm';
    if(coffee){
      take(7140,'cpick');take(7143,'cdry');now+=92000;
      take(7143,'ccollect');take(7144,'chull');
      assert.equal(E().bag.coffeeHusk,1);
    }else{take(7100,'wheat');take(7103,'grind');}
    assert.equal(E().bag[item],1);
    where='metro';city.stock[item]=coffee?0:1;city.stock[output]=0;city.want[output]=6;
    city.request.id='pear';
    const a=M.view('neighbour'),before=all(),{order,alternate}=M.tasks(a);
    assert.equal(all(),before,'打开委托擅自动用背包');
    assert(!order.have&&alternate.allowed);assert.equal(alternate.id,item);
    assert.equal(alternate.product,output);assert(!!alternate.origin);
    for(const k of ['coffeeHusk','fieldMulch','coffeeDried','coffeeCherry','__proto__','apple',null])
      noChange(()=>M.job(a,'order',k),'错领 '+k);
    noChange(()=>M.job(M.view('pier'),'order',item),'错站交货');
    where='farm';noChange(()=>M.job(a,'order',item),'离镇交货');where='metro';
    const first=E().fish;
    assert(M.job(a,'order',item).ok);assert(!E().bag[item]);assert.equal(E().fish,first+alternate.pay);
    assert.equal(city.merit,1);assert.equal(city.life.orders,1);
    noChange(()=>M.job(a,'order',item),'同一柜台连按两次');
    noChange(()=>M.job(M.view('neighbour'),'order',item),'换店领第二次钱');
    const stages=[];
    for(let k=0;k<7;k++){
      city=reload();const info=M.tasks(M.view('neighbour')).receipt;stages.push(info.phase);
      invariant(city);
      if(info.phase==='arrived')break;
      now+=M.STEP;M.tick();
    }
    assert.deepEqual(stages,['shelf',...Array(M.goods[output].recipe.ticks).fill('making'),'driving','arrived']);
    assert.equal(city.harvest.product,output);assert.equal(city.harvest.n,expected);
    assert.equal(city.stock[output],expected);assert.equal(city.port.counter.processed[item],1);
    assert(M.buy(M.view('bakery'),output,1).ok);assert.equal(E().bag[output],1);
    if(coffee)assert.equal(E().bag.coffeeHusk,1);
    now+=17*M.STEP;M.tick();city=reload();
    assert(!city.request.done);assert.equal(M.tasks(M.view('neighbour')).receipt.phase,'arrived');
    const saved=all();reload();assert.equal(all(),saved);
    chains.push({item,output,units:expected,stages});
  }
  for(const id of ['apple','pear','peach','wheat','freshmilk','breadflour','henegg','honeyjar','coffeeGreen','combedwool','berry','melon','cabbage','tomato']){
    const city=begin(50);city.request.id=id;E().bag={[id]:1};
    const order=M.tasks(M.view('neighbour')).order;
    assert(Number.isSafeInteger(order.pay)&&order.pay>0&&order.pay<=M.trade(city,id).unit);
    assert(M.job(M.view(order.to),'order',id).ok,id);
    assert.equal(E().fish,50+order.pay);assert(!E().bag[id]);
  }
  return chains;
}
const dock=quayRegression(),supply=harvestRegression();
console.log(JSON.stringify({passed:true,dock,supply,goods:M.ids.length,nodes:used.size,edges,questions,allActions,steps,stockSeen:stockSeen.size,
  peakProduction:harvested,peakConsumption:spent,saveBytes:Buffer.byteLength(JSON.stringify(m)),saves:saved}));
