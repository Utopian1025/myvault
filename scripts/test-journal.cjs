// node scripts/test-journal.cjs。进程内空白档，只执行游戏规则，不创建图形上下文。
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
let now=+new Date(2026,5,1,12,30),weather='sun',dest=null,fp=null,writes=0,id=0,view='forest';
const DAY=86400000,events={},report={};
class Clock extends Date{
  constructor(...args){super(...(args.length?args:[now]));}
  static now(){return now;}
}
class Channel{constructor(type,opts){this.type=type;this.detail=opts.detail;}}
const env=()=>({time:{phase:'day',hour:new Clock().getHours(),name:'午后'},season:'summer',weather:{kind:weather}});
const G={save:{},pets:[],all:[],isle:null};
const P={G,U:{uid:()=>String(++id),pick:list=>list[0],rand:a=>a,clamp:(n,a,b)=>Math.max(a,Math.min(n,b))},
  ACTIONS:{},g3:{MAT:{}},SCENES:{},F:{main:()=>G.all[0],pomo:{phase:'off'}},mainPet:()=>G.all[0],
  scene:{view:()=>view},isle:{dest:()=>dest,fpOn:()=>!!fp,fpState:()=>fp,
    journalPose(on){if(!fp||on&&(fp.swim||fp.air||fp.fish))return false;
      fp.pose=on?'sit':null;fp.picnic=!!on;return true;}},
  season:()=>'summer',env:{get:env,at:env,weatherName:s=>s},
  ui:{toast(){}},diary:{add(){}},save:{soon(){},write(){writes++;}}};
const window={PP:P,addEventListener(type,fn){(events[type]||=[]).push(fn);},dispatchEvent(ev){for(const fn of events[ev.type]||[])fn(ev);}};
const sandbox=vm.createContext({window,Date:Clock,CustomEvent:Channel,console,setTimeout(){},setInterval(){}});
function load(name){
  const file=path.resolve(__dirname,'../renderer/js',name+'.js');
  vm.runInContext(fs.readFileSync(file,'utf8'),sandbox,{filename:file});
}
for(const mod of ['econ','fishdex','angling','craft','civ','quest','life','coffee','country','vellora','metroGoods','portEconomy','metro','metroArt',
  'furn','fort_city','fort','country3d','wildlands3d','isleRoots','metroTerrain','coveHouses','tideGardens','craftyards','metro3d','brook3d','gateCrown3d','dest3d','routes','fieldwork','souvenir','journal','journalPlans','journalArt'])load(mod);
const J=P.journal, B=J.picnic, M=P.METRO, E=P.econ.E, C=P.econ, L=P.LIFE, H=P.SOUVENIR;
const json=x=>JSON.stringify(x),copy=x=>JSON.parse(json(x));
function pet(who){
  return {name:who,d:{name:who,id:who,species:'cat',coat:'orange',wild:false,stats:{feeds:0},trust:60,affection:0},
    n:{hunger:80,thirst:85,energy:80,fun:40,social:20},sp:{favIcon:'fish'},tr:{playful:.3},
    addAff(n){this.d.affection+=n;},say(){},setExpr(){},remember(){}};
}
function fresh(){
  G.save={settings:{pomo:{focus:25,brk:5}},flags:{}};G.pets=G.all=[];
  fp=null;dest=null;view='forest';G.isle=null;weather='sun';E();
  P.CIV.st();P.FURN.layout(E());
}
function enter(place,p=G.pets[0]){
  G.isle={};dest=place==='castle'?null:place;fp={p,pose:null};
  if(p)p.isleHide=true;
}
const set=(k,v)=>assert(J.choose(k,v),'无法选择 '+k+' '+v);
const typeCount=k=>J.read().rows?.filter(x=>x.kind===k).length||0;
const snapshot=()=>json({save:G.save,pets:G.pets.map(p=>[p.n,p.d]),writes});
const rejected=fn=>{
  const before=snapshot(),res=fn();assert(!res||!res.ok,'错误地允许了操作');
  assert.equal(snapshot(),before,'无效操作仍然动了背包、档案或伙伴状态');
};
function verifyPlan(topic){
  const p=J.plan(topic);
  assert(p?.title&&p.picture&&p.body,topic+' 说明不完整');
  if(p.select)assert(p.select.values.some(([id])=>id===p.select.id),p.select.label+' 选中项缺失');
  for(const row of p.rows)for(const a of row.acts){
    assert(!/undefined|null|NaN/.test(a.label),a.label);
    if(a.kind==='go'){
      assert(a.value==='castle'||J.placeOK(a.value),a.value);
      if(typeof a.goal==='number')assert(a.value==='metro'?M.site(a.goal):a.value==='brook'?
        P.BROOK.sites.some(x=>x.pk===a.goal):P.COUNTRY.byPk(a.value,a.goal),a.value+' '+a.goal);
      if(a.goal?.address)assert(a.value==='brook'&&P.BROOK.spots.some(x=>x.id===a.goal.address));
      if(a.goal==='learn')assert(P.CIV.KNOW[P.DEST.B[a.value].know],a.value+' 缺少地标知识');
    }
    if(a.kind==='shop')assert(M.source(a.value),a.value+' 没有对应的柜台');
    if(a.kind==='topic')assert(J.hints[a.value]);
  }
  return p;
}
fresh();
assert.equal(J.sites().length,18);assert.equal(J.routes().length,21);
assert.deepEqual(copy(J.sites()).sort(),copy(P.ROUTES.groups.flatMap(g=>g.ids)).sort());
assert.deepEqual(copy(J.routes()).sort(),copy(H.catalog().map(a=>a.place)).sort());
assert.equal(J.current(),'desk');
const base=snapshot();
for(const k of Object.keys(J.hints))verifyPlan(k);
assert.equal(snapshot(),base,'翻看手记改变了存档');
assert(!E().journal&&!E().quest&&!E().starter);
for(const k of ['','arbitrary','__proto__','toString'])if(k)rejected(()=>J.choose(k));
rejected(()=>J.choose('meal','apple'));rejected(()=>J.choose('fish','unknown'));
for(const place of J.sites()){
  assert(fs.existsSync(path.resolve(__dirname,'../renderer/art/routes',place+'.webp')),place+' 没有实景画片');
  for(const topic of ['home','travel','picnic']){set(topic,place);verifyPlan(topic);}
  if(P.DEST.B[place].country){set('field',place);verifyPlan('field');}
  if(J.water(place)){set('fish',place);verifyPlan('fish');}
  J.note('visit',{place});assert(!J.has(place));
}
for(const k of Object.keys(L.DISH)){
  set('meal',k);const meal=verifyPlan('meal');
  assert.equal(meal.title,L.DISH[k].name);
  for(const need of meal.needs)assert(C.ITEMS[need.id],k+' 缺失 '+need.id);
}
assert(!J.places().length);
{
  assert(J.art.scene('castle').includes('art/handbook/castle.webp'));
  assert(fs.existsSync(path.resolve(__dirname,'../renderer/art/handbook/castle.webp')));
  const deep=require('./test-depth-craft.cjs')(P.FIELDWORK,Clock),calls=[];
  P.isle.journalGo=(place,goal)=>{calls.push(copy({place,goal}));return true;};
  for(const [key,where] of Object.entries(P.FIELDWORK.chambers)){
    assert.equal(J.water(key),null);assert(!C.tripPlaces().includes(key));assert(!P.DEST.B[key]);
    rejected(()=>J.choose('picnic',key));
    set('travel',key);const plan=verifyPlan('travel');
    assert.equal(plan.picture,key);assert(plan.rows[0].title.includes(where.label));
    assert(plan.rows[0].body.includes('天坑'));assert(!plan.rows.some(r=>r.acts.some(a=>a.value==='trip')));
    // 谷层的工位沿用深度目标，绝不能被当作外岛路线；新画片在独立目录。
    const art=J.art.scene(key);
    assert(art.includes('<img')&&art.includes('src="art/handbook/'+where.id+'.webp"')&&!art.includes('routes/'));
    assert(fs.existsSync(path.resolve(__dirname,'../renderer/art/handbook',where.id+'.webp')));
    assert(!J.has(key));assert(J.travel(key));
    assert.deepEqual(calls.at(-1),{place:'castle',goal:{depth:{id:where.id,pin:where.i,craft:key}}});
    assert(plan.rows[0].acts.some(a=>a.value==='castle'&&json(a.goal)===json(calls.at(-1).goal)));
    G.isle=true;dest=null;G.all=G.pets=[pet('故友')];fp={p:G.all[0]};
    let n=0;
    while(!P.FIELDWORK.state(key).done){
      const s=P.FIELDWORK.state(key);
      assert(deep.operation(key,P.FIELDWORK.guide(key,s),s)().changed);assert(++n<20);
    }
    assert(J.has(key));const mark=J.read().atlas[key].stamp;
    assert.equal(mark.kind,'work');assert(mark.text.includes(where.label));assert(mark.text.includes(C.SOUV[key][0][1]));
    assert(H.catalog().find(i=>i.place===key).ready);
    for(const [id,n] of Object.entries(H.materials(key)))assert(C.give(id,n));
    assert(H.make(key));assert(!H.make(key));set('home',key);verifyPlan('home');
    const before=J.memory(key);assert(before);G.save=copy(G.save);assert.equal(J.memory(key),before);
    assert(H.catalog().find(i=>i.place===key).owned);assert(J.moment(key).text.includes(where.label));
  }
  assert.equal(J.places().length,3);assert(P.CIV.has('logshroom'));
  report.valley={lanes:calls,stamps:J.places()};delete P.isle.journalGo;fresh();
}
rejected(()=>J.note('picnic',{place:'forest',id:'carrot'}));
rejected(()=>J.note('landmark',{place:'metro',id:'mills'}));
rejected(()=>J.note('fish',{place:'lake',id:'carrot'}));
set('');enter('pasture');assert.equal(J.current(),'field');assert.equal(J.plan().select.id,'pasture');
report.browse={places:J.sites().length,recipes:Object.keys(L.DISH).length,water:['castle',...J.sites().filter(J.water)],topics:Object.keys(J.hints)};

// 暗潭只在独立桌面小景中。手记直接引往相应水面，不承诺一处不存在的三维钓位。
{
  const real=P.scene,seen=[],journeys=P.JOURNEY,view0=P.setView;
  const file=path.resolve(__dirname,'../renderer/js/journalUI.js');
  vm.runInContext(fs.readFileSync(file,'utf8').replace('Object.assign(J,{open,dismiss});','P.qaJournal=handle;'),sandbox,{filename:file});
  P.scene={...real,inside:()=>false,go:id=>seen.push(id)};
  P.JOURNEY={fold:view=>seen.push('fold '+view)};
  P.setView=view=>seen.push('view '+view);
  for(const mode of ['mini','isle']){
    fresh();
    if(mode==='isle')enter('castle');
    set('fish','castle');
    const spot=()=>verifyPlan('fish').rows.flatMap(r=>r.acts).find(x=>x.goal==='undergrove');
    const before=snapshot(),a=spot();
    assert.equal(a?.kind,'view');assert.equal(a.value,'band');
    assert.equal(snapshot(),before);
    P.qaJournal({},a);
    assert.equal(J.water('undergrove'),null);
    E().dex={caver:{n:1,water:'cave',site:'undergrove'}};
    assert(!spot(),'已经记录的盲鱼不应反复提醒');
  }
  assert.deepEqual(seen,['view band','undergrove','fold band','undergrove']);
  report.darkWater=seen;
  P.scene=real;P.JOURNEY=journeys;P.setView=view0;delete P.qaJournal;
}

// 实际收成、制作、买卖和跨日都会改变缺口。手记只保存菜名和旅行灯来源。
fresh();
assert.equal(verifyPlan('meal').select.id,'carrotsoup');
assert.equal(J.shopping(),null);
assert.equal(J.listForShop(7400).length,0);
for(const bad of [['home','castle'],['home','__proto__'],['meal','__proto__'],['meal','carrot'],['bag','bread'],['meal',null]])
  rejected(()=>J.addProject(...bad));
assert(!E().journal);
rejected(()=>J.note('cook',{id:42}));
const illustrations=new Set(),ingredients=new Set();
const shareable=Object.keys(C.ITEMS).filter(B.canEat);
assert.equal(new Set(shareable.map(J.art.food)).size,shareable.length,'野餐食物画成了同一样东西');
for(const [id,dish] of Object.entries(L.DISH)){
  const svg=J.art.food('d_'+id);
  assert(svg.startsWith('<svg')&&!/undefined|NaN/.test(svg),id);
  assert(!illustrations.has(svg),'菜谱图片重复 '+id);illustrations.add(svg);
  for(const material of Object.keys(dish.need)){
    const art=J.art.food(material);
    assert(art.startsWith('<svg')&&!/undefined|NaN/.test(art),material);
    ingredients.add(material);
  }
  assert(J.addProject('meal',id));
  rejected(()=>J.addProject('meal',id));
}
for(const id of J.routes())assert(J.addProject('home',id));
for(const craft of L.CRAFT)assert(J.addProject('craft',craft.id));
const beforeLook=snapshot(),everything=J.shopping();
assert.equal(everything.jobs.length,51);
const need={};
for(const d of [...Object.values(L.DISH).map(o=>o.need),...J.routes().map(id=>H.materials(id)),...L.CRAFT.map(x=>x.need)])
  for(const [id,n] of Object.entries(d))need[id]=(need[id]||0)+n;
assert.deepEqual(copy(Object.fromEntries(everything.parts.map(x=>[x.id,x.total]))),need);
const missing=verifyPlan('city').shopping.missing;
assert(missing.some(x=>!x.pk));
for(const x of missing)assert(x.pk?M.source(x.id).pk===x.pk:x.source?.action?.label,x.id);
for(const {farm} of missing.filter(x=>x.farm)){
  const {value,goal}=farm.action;assert(P.COUNTRY.byPk(value,goal));
}
assert.equal(missing.find(q=>q.id==='wheat').farm.action.value,'farm');
assert.equal(missing.find(q=>q.id==='freshmilk').farm.action.value,'pasture');
assert(!missing.find(q=>q.id==='kit_oak').farm);
const selectedCrop=missing.find(q=>q.id==='radish').source.action;
assert.equal(selectedCrop.crop,'radish');assert.equal(selectedCrop.goal,7110);
J.planSeed(7110,'radish');assert.equal(J.seedAt(7110),'s_radish');assert.equal(J.seedAt(7110),null);
J.planSeed(7110,'radish');assert.equal(J.seedAt(7111),null);assert.equal(J.seedAt(7110),null);
J.planSeed(7110,'not-a-plant');assert.equal(J.seedAt(7110),null);
J.planSeed(7110,'radish');const home=G.save;G.save=copy(home);assert.equal(J.seedAt(7110),null);G.save=home;
const counters=[...new Set(missing.map(x=>x.pk).filter(Boolean))];
for(const pk of counters){
  const list=J.listForShop(pk);
  assert.deepEqual(copy(list),copy(missing.filter(x=>x.pk===pk).map(({id,n})=>({id,n}))));
  list[0].n+=40;
  assert.notEqual(list[0].n,J.listForShop(pk)[0].n);
}
assert.equal(snapshot(),beforeLook);
report.list={recipes:illustrations.size,ingredients:ingredients.size,picnicArt:shareable.length,goals:everything.jobs.length,
  counters,byHand:missing.filter(x=>!x.pk).map(x=>x.id)};
fresh();G.all=G.pets=[pet('茶花')];
assert(J.addProject('meal','tomatoegg'));assert(J.addProject('meal','salad'));
const tomato=()=>J.listForShop(M.source('tomato').pk).find(x=>x.id==='tomato')?.n||0;
assert.equal(tomato(),3);assert(C.give('tomato'));assert.equal(tomato(),2);
G.save=copy(G.save);assert.equal(tomato(),2);
assert(C.give('tomato'));assert(C.give('henegg'));
assert.equal(tomato(),1);assert(L.cook('tomatoegg'));assert.equal(tomato(),1);
assert(!J.hasProject('meal','tomatoegg'));assert(J.hasProject('meal','salad'));
assert(J.addProject('meal','tomatoegg'));
J.note('cook',{id:'d_tomatoegg'});assert(J.hasProject('meal','tomatoegg'));
rejected(()=>L.cook('tomatoegg'));
assert(J.removeProject('meal','salad'));assert.equal(tomato(),2);
rejected(()=>J.removeProject('meal','salad'));assert(J.removeProject('meal','tomatoegg'));
assert.equal(J.shopping(),null);assert.equal(tomato(),0);
fresh();G.all=G.pets=[pet('阿柚')];enter('forest');
assert(J.note('landmark',{place:'forest',id:'smoke'}));
assert(J.addProject('meal','milkbread'));assert(J.addProject('home','forest'));
const opening=J.shopping();assert.equal(opening.missing.length,4);
enter('metro');
const spent=E().fish;
for(const {id,pk,n} of opening.missing){
  const ticket=M.view(pk),sale=M.buy(ticket,id,n);
  assert(sale.ok,sale.why);
  const bag=C.count(id),wallet=E().fish;
  assert(!M.buy(ticket,id,n).ok);assert.equal(E().fish,wallet);assert.equal(C.count(id),bag);
  assert(!J.listForShop(pk).some(q=>q.id===id));
}
assert(!J.shopping().missing.length);assert.equal(J.shopping().cost,0);
enter('castle');
assert(L.cook('milkbread'));assert.equal(J.shopping().jobs.length,1);
assert(H.make('forest',{room:'living',finish:1,glaze:0}));assert.equal(J.shopping(),null);
rejected(()=>J.addProject('home','forest'));assert(C.has('d_milkbread'));
report.checkout={estimate:opening.cost,spent:spent-E().fish,missing:J.shopping(),balance:E().fish};
fresh();G.all=G.pets=[pet('小灯')];
const hatNames=[],decor=[];
for(const [index,craft] of L.CRAFT.entries()){
  assert(J.addProject('craft',craft.id));assert(!L.craft(index));
  const needs=J.shopping().missing;
  for(const q of needs)assert(C.give(q.id,q.n));
  assert.equal(J.shopping().missing.length,0);
  assert(L.craft(index));assert.equal(J.shopping(),null);
  assert(!L.craft(index));rejected(()=>J.addProject('craft',craft.id));
  if(C.ITEMS[craft.id].kind==='hat'){
    assert(C.wear(G.pets[0],craft.id));assert.equal(G.pets[0].d.outfit,craft.id);hatNames.push(craft.id);
  }else decor.push(craft.id);
}
fresh();G.all=G.pets=[pet('小星')];enter('metro');
assert(J.addProject('craft','straw'));
assert(M.buy(M.view(M.source('straw').pk),'straw',1).ok);
assert.equal(J.shopping(),null);assert(C.wear(G.pets[0],'straw'));
report.workshop={hatNames,decor,boughtInstead:G.pets[0].d.outfit};
// 每个目的地从头学习，记录次要手艺。避免在 A 学过的通用技能掩盖 B 的推荐缺口。
const visits={};
for(const place of J.sites().filter(id=>P.DEST.B[id].know)){
  const page=P.DEST.B[place].country?'field':'travel';
  fresh();enter(place);set(page,place);
  const options=Object.keys(P.CIV.KNOW).filter(id=>P.CIV.KNOW[id].where.includes(place));
  visits[place]=[];
  for(let n=0;n<options.length;n++){
    const id=n===0?P.DEST.B[place].know:options.find(k=>!P.CIV.has(k));
    assert(verifyPlan(page).rows.some(r=>r.title==='可以学到 · '+P.CIV.KNOW[id].name),place+' '+id);
    assert(J.note('landmark',{place,id}));assert.equal(J.read().atlas[place].stamp.id,id);
    assert(P.CIV.learn(id));visits[place].push(id);
  }
  assert(verifyPlan(page).rows.some(r=>r.title.startsWith('已经学会 · ')),place);
}
report.knowledge={places:Object.keys(visits).length,lessons:Object.values(visits).flat().length,
  more:Object.fromEntries(Object.entries(visits).filter(([,keys])=>keys.length>1))};
fresh();
const mo=pet('桃子'),lin=pet('青叶');
for(const id of ['s_carrot','egg','coffeeGrounds','fish_fresh','not-food','__proto__',20,null])rejected(()=>B.pack(id));
assert(B.pack('carrot',0).ok);assert.equal(C.count('carrot'),1);
rejected(()=>B.pack('biscuit',0));
rejected(()=>B.start());
G.pets=G.all=[mo,lin];
mo.inDoor=true;
assert.equal(J.activePet(),null);rejected(()=>B.start());
assert.equal(verifyPlan('desk').pet,null);
assert(J.companions().find(x=>x.id===mo.d.id).wait);
mo.inDoor=false;assert.equal(J.activePet(),mo);
assert(P.quest.on('adopt',{pet:mo}));assert(!P.quest.on('feed',{id:'carrot',pet:mo,auto:true}));
assert(B.pack('biscuit').ok);assert.equal(C.count('biscuit'),1);
rejected(()=>B.pack('biscuit'));
const held=copy(B.basket()),first=held[0].key,second=held[1].key;
const start=B.start();assert(start.ok);
rejected(()=>B.unpack(first));rejected(()=>B.pack('carrot'));
view='lake';rejected(()=>B.eat(start.session,first));assert(B.stop(start.session));
assert.equal(typeCount('picnic'),0);assert.equal(mo.d.stats.feeds,0);
view='forest';
const detached=B.start();assert(detached.ok);
G.save=copy(G.save);rejected(()=>B.eat(detached.session,first));
assert(B.stop(detached.session));assert.deepEqual(copy(B.basket()),held);
const running=B.start().session,feed=C.feedItem;
mo.d.outfit='straw';
C.feedItem=()=>false;
rejected(()=>B.eat(running,first));
C.feedItem=feed;
const starter=B.eat(running,second,'<img onload=alert(1)>');assert(starter.ok);
mo.d.outfit=null;assert.equal(starter.card.outfit,'straw');
rejected(()=>B.retake(running,'data:image/webp;base64,MTIz'));
assert.equal(J.read().photos[0].shot,undefined);
rejected(()=>B.eat(running,second));
assert.equal(mo.d.stats.feeds,1);assert.equal(mo.n.social,32);
assert.equal(C.count('biscuit'),1);assert.equal(B.basket().length,1);
assert(B.eat(running,first).pair);assert(B.stop(running));
assert.equal(typeCount('picnic'),1);assert.equal(typeCount('feed'),0);
assert.equal(J.places().length,0);
assert.equal(mo.d.stats.feeds,2);assert.equal(mo.n.fun,48);assert.equal(mo.n.social,32);
assert.equal(J.read().photos[0].food.length,2);assert.equal(B.basket().length,0);
assert(J.read().rows[0].text.includes('小饼干、胡萝卜'),'第二道菜没有写进同一餐');
assert.equal(C.count('carrot'),1);assert.equal(C.count('biscuit'),1);
assert(C.feedItem(mo,'biscuit'));assert.equal(typeCount('feed'),1);
rejected(()=>B.unpack(first));
report.meal={shared:mo.d.stats.feeds,fun:mo.n.fun,social:mo.n.social,picnics:typeCount('picnic')};
const card=starter.card,rev=J.read().rev;
assert.equal(C.count('biscuit'),0);
assert(B.repack(card.key,rev).pending);assert.equal(B.basket().length,0);
assert.equal(C.count('carrot'),1);
assert(J.plan('picnic').rows[0].title.includes('饼干'));
assert(C.give('biscuit',1));assert.equal(B.replay().lack.length,0);
assert(B.repack(card.key,rev).ok);assert.equal(B.basket().length,2);
assert(!B.replay());rejected(()=>B.repack(card.key,rev));
assert.equal(C.count('biscuit')+C.count('carrot'),0);
for(const o of B.basket().slice())assert(B.unpack(o.key).ok);
assert.equal(C.count('biscuit')+C.count('carrot'),2);
assert(B.pack('jerky').ok===false);
assert(C.give('apple'));assert(B.pack('apple').ok);
assert(B.repack(card.key,J.read().rev).pending);assert(B.replay().extra);
B.cancelReplay();assert(!B.replay());assert.equal(B.basket()[0].id,'apple');
report.repeat={first:'缺一份不动背包',second:'一次装入两份',mixed:'保留玩家准备的苹果'};

fresh();G.all=G.pets=[mo,lin];enter('orchard',mo);
assert(C.give('freshmilk',1));const stamp=copy(P.CIV.batch('freshmilk'));
assert(B.pack('freshmilk').ok);
now+=DAY*15;
assert(C.give('freshmilk',1));const later=copy(P.CIV.batch('freshmilk'));
assert.notDeepEqual(later,stamp);
const unpackKey=B.basket()[0].key;
assert(B.unpack(unpackKey).ok);rejected(()=>B.unpack(unpackKey));
assert.deepEqual(copy(P.CIV.batch('freshmilk')),stamp);
const milk=B.pack('freshmilk');assert(milk.ok);
for(const state of ['air','fish','swim']){
  fp[state]=true;rejected(()=>B.start());fp[state]=false;
}
const wait=B.start().session;
assert(wait&&fp.picnic&&fp.pose==='sit');
fp.swim=true;rejected(()=>B.eat(wait,milk.key));fp.swim=false;
fp.p=lin;rejected(()=>B.eat(wait,milk.key));fp.p=mo;
assert(B.stop(wait));assert(!fp.picnic&&!fp.pose);
mo.n.energy=23;
const date=B.start().session;assert.equal(date.want.taste,'milk');
const hungry=B.eat(date,milk.key,'data:image/webp;base64,MTIz');
assert(hungry.ok&&hungry.matched);assert.equal(mo.d.picnic.favorite,'freshmilk');
rejected(()=>B.retake(date,'data:image/png;base64,QXNj'));
assert(B.retake(date,'data:image/webp;base64,REVG').ok);
assert(B.stop(date));rejected(()=>B.retake(date,'data:image/webp;base64,MTIz'));
assert.deepEqual(copy(P.CIV.batch('freshmilk')),later);
assert.equal(C.count('freshmilk'),1);
assert(J.has('orchard'));assert.equal(J.read().atlas.orchard.stamp.kind,'picnic');
assert(B.favorite(hungry.card.key,true).ok);
assert.equal(J.read().photos[0].shot,'data:image/webp;base64,REVG');
assert(B.caption(hungry.card.key,'  风过果园  ').ok);
assert(J.memory('orchard').endsWith('风过果园'));
assert(!J.remember('lake',hungry.card.key));
assert(J.remember('orchard',hungry.card.key));
assert(B.caption(hungry.card.key,'一口奶，一阵风').ok);
assert(J.memory('orchard').endsWith('一口奶，一阵风'));
mo.n.energy=80;
assert.equal(B.appetite(mo).taste,'milk','伙伴没有记住所选地点的口味');
assert.equal(B.appetite(lin).taste,'fruit','另一位伙伴的记忆串了');
weather='rain';assert.equal(B.appetite(mo).taste,'hot');weather='sun';
report.freshness={packed:stamp,otherLot:later};

enter('metro',mo);
const entry=H.catalog().find(x=>x.place==='orchard');
rejected(()=>H.make('orchard',{}));
const cash=E().fish;
const markBefore=typeCount('metro');
for(const [id,n] of Object.entries(entry.materials)){
  const src=M.source(id),ticket=M.view(src.pk),sale=M.buy(ticket,id,n);
  assert(sale.ok,sale.why);
  const before=snapshot(),m=E().metro,d={...m.ledger[0],seq:m.seq};
  window.dispatchEvent(new Channel('desktopia:metro',{detail:d}));
  assert.equal(snapshot(),before,'重复交易编号被手记重播');
  assert.equal(J.read().rows[0].id,id);
}
assert.equal(typeCount('metro')-markBefore,Object.keys(entry.materials).length);
assert(J.has('metro'));assert(E().fish<cash);
const ready=J.plan('home');set('home','orchard');
assert(J.plan('home').rows.some(r=>r.acts.some(x=>x.kind==='build')));
assert(H.make('orchard',{room:'living',finish:1,glaze:2}));
assert(J.read().rows[0].text.includes(entry.name));assert(!J.read().rows[0].text.includes('摆进'));
assert.equal(J.read().atlas.orchard.stamp.kind,'picnic');
rejected(()=>H.make('orchard'));assert(!H.make('forest'));
assert(ready.select);
report.souvenir={name:entry.name,cost:cash-E().fish,places:copy(J.places())};
const cityLine=J.memory('metro');
assert(M.job(M.view(7404),'take').ok);
const parcel=E().metro.carry,store=M.source(parcel.id);
assert.equal(J.plan('city').rows[0].acts[0].goal,store.pk);
const fee=E().fish;
now+=DAY*2;
assert(M.job(M.view(store.pk),'drop').ok);assert.equal(E().fish,fee+3);
assert.notEqual(J.memory('metro'),cityLine);
assert(M.job(M.view(7405),'boxes').ok);
assert.equal(E().metro.totes,0);
enter('orchard',mo);
const tree=P.COUNTRY.byPk('orchard',7120);
assert(P.COUNTRY.perform('orchard',tree,'fruit'));
assert(J.memory('orchard').endsWith('一口奶，一阵风'),'做好的灯被新收获冲掉了题字');
const old=J.memory('orchard');assert(J.remember('orchard'));
assert.notEqual(J.memory('orchard'),old);
report.delivery={id:parcel.id,days:2,earned:E().fish-fee};
fresh();G.all=G.pets=[mo,lin];enter('castle',mo);
assert(!C.startTrip(mo,'forest',15));assert(C.startTrip(lin,'forest',15));
assert(!J.has('forest'));assert(C.recall(lin,lin.d.trip.ticket));assert(!J.has('forest'));
assert.equal(typeCount('recall'),1);
assert(C.startTrip(lin,'garden',30));const flight=lin.d.trip;
now=flight.end+DAY*4;
assert(J.note('pat',{pet:mo}));
C.settle();C.settle();
assert.equal(typeCount('return'),1);assert(J.has('garden'));
assert.equal(J.read().rows[0].kind,'pat');
assert.equal(J.read().rows[1].at,flight.end);
assert.equal(J.read().atlas.garden.returned,flight.end);
assert.equal(E().mail[0].t,flight.end);
assert.equal(E().cards[0].t,flight.end);
assert(!J.note('return',{place:'garden',pet:lin,key:flight.start}));assert.equal(typeCount('return'),1);
assert.equal(E().mail.length,1);assert.equal(E().cards.length,1);
assert(verifyPlan('desk').rows.some(r=>r.acts.some(a=>a.kind==='topic'&&a.value==='home'&&a.goal==='garden')));
report.trips={returned:E().mail.length,pay:E().fish-30,arrival:flight.end,opened:now};
fresh();G.all=G.pets=[lin];enter('garden',lin);
lin.n.hunger=90;lin.n.thirst=80;lin.n.fun=20;
assert(C.give('carrot',1));assert(L.cook('carrotsoup'));
assert(B.pack('carrot').ok);assert(B.pack('d_carrotsoup').ok);
const summer=B.start().session;
assert.equal(summer.want.taste,'green');
assert(B.eat(summer,B.basket()[0].key).matched);
const soup=B.eat(summer,B.basket()[0].key);
assert(soup.perfect&&soup.card.pair);
assert.equal(lin.n.fun,40);assert(B.stop(summer));
assert.equal(typeCount('picnic'),1);assert.equal(typeCount('cook'),1);
report.tastes={pair:copy(soup.card.food),favorite:lin.d.picnic.spots.garden};
G.W=1080;G.H=760;
P.isle.rect=()=>({vx0:32,vx1:702,vy0:44,vy1:612,vw:670,vh:568});
for(const x of [-10,0,.5,1,8])for(const y of [0,.55,1])for(const zoom of [.4,1,1.6,2.4]){
  const r=J.art.frame({x,y,zoom});
  assert(r.x>=0&&r.y>=0&&r.x+r.w<=r.width&&r.y+r.h<=r.height);
  assert(Math.abs(r.w/r.h-336/166)<1e-6);
}
fresh();G.all=G.pets=[mo];
assert(C.give('biscuit',40));
for(const [j,place] of J.sites().entries()){
  now+=90000;enter(place,mo);
  assert(B.pack('biscuit').ok);
  const current=B.start().session,r=B.eat(current,B.basket()[0].key,'data:image/webp;base64,'+'A'.repeat(23000));
  assert(r.ok && J.has(place),place);assert(!r.card.shot);
  assert(B.stop(current));
  if(j<6)assert(B.favorite(r.card.key,true).ok);
  else rejected(()=>B.favorite(r.card.key,true));
  if(j===6){assert(B.caption(r.card.key,'趁天亮一起去吧').ok);assert(J.remember(place,r.card.key));}
}
// 18 个外景均有野餐照。三处旧题字随谷中生活保留，另拍三张城堡近照以验证滚动。
for(const key of Object.keys(P.FIELDWORK.chambers)){
  now+=90000;assert(J.note('work',{place:key,verb:'fieldwork',pet:mo}));
  enter(null,mo);assert(B.pack('biscuit').ok);
  const session=B.start().session;assert(session&&B.eat(session,B.basket()[0].key).ok);assert(B.stop(session));
}
assert.equal(J.places().length,21);assert.equal(J.read().photos.length,18);
assert.equal(J.read().photos.filter(c=>c.star).length,6);
assert(!J.read().photos.some(x=>x.place===J.sites()[6]));
assert(J.memory(J.sites()[6]).endsWith('趁天亮一起去吧'),'影集滚动不该清除旅行灯题字');
for(let k=0;k<80;k++){now+=60000;P.quest.on('pat',{pet:mo});}
assert.equal(J.read().rows.length,40);assert.equal(J.places().length,21);
report.album={places:J.places().length,rows:J.read().rows.length,photos:J.read().photos.length,kept:J.read().photos.filter(c=>c.star).length};
assert(writes>0);
console.log(JSON.stringify({passed:true,report},null,2));
