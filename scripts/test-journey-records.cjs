// node scripts/test-journey-records.cjs
// 只跑游戏规则和正式的 save.write/load。用内存替代浏览器储存，无系统文件接口和图形上下文。
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.join(__dirname,'..','renderer');
let now=+new Date(2026,5,15,12),nextId=0,storage='',view=null,fp=null,hero=null;
const report={},events=new Map();
class Clock extends Date {
  constructor(...args){super(...(args.length?args:[now]));}
  static now(){return now;}
}
class Signal { constructor(type,{detail}){Object.assign(this,{type,detail});} }
const G={all:[],pets:[],items:[],isle:null};
const env=()=>({time:{phase:'day',hour:12,name:'午后'},season:'summer',weather:{kind:'sun'}});
const P={G,SPR:{PAL:{}},ACTIONS:{},g3:{MAT:{}},SCENES:{},ui:{toast(){}},fx(){},diary:{add(){}},
  U:{uid:()=>String(++nextId),pick:a=>a[0],rand:a=>a,clamp:(x,a,b)=>Math.max(a,Math.min(b,x))},
  F:{main:()=>hero,pomo:{phase:'off'}},mainPet:()=>hero,
  isle:{dest:()=>view,fpState:()=>fp,fpOn:()=>!!fp,voyageChange(){},
    journalPose(on){if(!fp)return false;fp.pose=on?'sit':null;fp.picnic=on;return true;}},
  env:{at:env,get:env,weatherName:k=>k},scene:{view:()=>'forest'},season:()=>'summer'};
const window={PP:P,addEventListener(k,f){if(!events.has(k))events.set(k,[]);events.get(k).push(f);},
  dispatchEvent(ev){for(const cb of events.get(ev.type)||[])cb(ev);}};
const context=vm.createContext({window,Date:Clock,CustomEvent:Signal,console,setTimeout(){},clearTimeout(){},setInterval(){},
  localStorage:{setItem(k,v){storage=v;},getItem(){return storage;}}});
const modules=new Set(['data','beasts','econ','fishdex','angling','craft','civ','quest','life','coffee',
  'country','vellora','metroGoods','portEconomy','metro','metroArt','furn','fort_city','fort','country3d','wildlands3d','isleRoots',
  'metroTerrain','coveHouses','tideGardens','craftyards','metro3d','brook3d','gateCrown3d','dest3d','routes','save','souvenir','journal']);
for(const [,name]of fs.readFileSync(path.join(root,'index.html'),'utf8').matchAll(/<script src="js\/(\w+)\.js"/g)){
  if(!modules.delete(name))continue;
  vm.runInContext(fs.readFileSync(path.join(root,'js',name+'.js'),'utf8'),context,{filename:name+'.js'});
}
assert.deepEqual([...modules],[]);
const J=P.journal,B=J.picnic,M=P.METRO,C=P.econ,H=P.SOUVENIR,E=()=>C.E();
const pet=(id,d)=>({name:'松子',d:d||{id,name:'松子',species:'cat',coat:'orange',stats:{feeds:0},trust:60},
  x:1,lane:0,n:{hunger:65,thirst:75,energy:80,fun:20,social:30},sp:{},tr:{},say(){},setExpr(){},remember(){},addAff(){}});
function enter(place,p){
  now+=1000;hero=p;view=J.placeOK(place)?place:null;G.isle=place==='desktop'?null:{};
  fp=G.isle?{p,pose:null}:null;
}
async function fresh(){
  storage='';await P.save.load();
  G.all=G.pets=[pet('A'),pet('B')];enter('desktop',G.all[0]);E();P.CIV.st();P.FURN.layout(E());
}
async function reopen(){
  P.save.write();
  G.save=null;G.all=G.pets=[];hero=fp=null;now+=86400000;
  assert(await P.save.load());
  G.all=G.pets=G.save.pets.map(d=>pet(d.id,d));
  enter('desktop',G.all[0]);
  return G.all;
}
const json=JSON.stringify;
const state=()=>json([G.save,G.all.map(p=>p.d)]);
function unchanged(fn){
  const before=state();
  fn();
  assert.equal(state(),before,'只读或失败的操作改动了存档');
}
function meet(place,p,i=0){
  const a=P.DEST.wildPositions(place)[i];
  return {place,id:a.species,pk:a.pk,pet:p};
}
function roll(p){
  for(let i=0;i<45;i++){now+=61000;assert(J.note('pat',{pet:p}));}
  assert.equal(J.read().rows.length,40);assert(J.read().rows.every(r=>r.kind==='pat'));
}
function meal(place,p){
  enter(place,p);
  C.give('biscuit',1);
  const packed=B.pack('biscuit');assert(packed.ok);
  const {session}=B.start();assert(session);
  const served=B.eat(session,packed.key);assert(served.ok);assert(B.stop(session));
  return served.card.key;
}

async function check(){
  await fresh();
  let [a,b]=G.all;
  unchanged(()=>{
    for(const q of [undefined,null,'',{},'unknown',a])assert.equal(J.memories(q).length,0);
    assert.equal(J.moment('forest'),null);
    assert(!J.note('observe',meet('forest',a)),'桌面背景误算实地观察');
  });
  assert(J.choose('home','forest'));assert.equal(J.read().picks.home,'forest');
  unchanged(()=>assert(!J.choose('home','castle')));
  assert(J.choose('travel','lake'));assert(J.choose('home'));
  assert.equal(J.read().picks.home,undefined);assert.equal(J.read().picks.travel,'lake');
  const guest=pet('访客');guest.d.wild=true;G.pets.push(guest);
  enter('forest',guest);assert(J.note('observe',meet('forest',guest)));
  assert.equal(J.moment('forest').pet,undefined);
  guest.d.wild=false;assert.equal(J.memories(guest).length,0,'事后认养不倒填身份');
  await fresh();[a,b]=G.all;
  enter('forest',a);const deer=meet('forest',a);
  assert(J.note('visit',{place:'forest'}));assert(!J.has('forest'));
  unchanged(()=>{
    for(const patch of [{id:'fox'},{id:'__proto__'},{pk:9999},{pk:String(deer.pk)},
      {place:'meadow'},{place:'castle'},{place:null},{pet:b},{pet:null},{pet:'ghost'},{pet:{...a}}]){
      assert(!J.note('observe',{...deer,...patch}),json(patch));
    }
  });
  const possessions=()=>json([E().bag,E().owned,E().fish,E().farm,E().keepsakes]);
  const before=possessions();
  for(let i=0;i<120;i++){
    now+=6;assert(J.note('observe',deer));
    if(i===38)assert(J.note('pat',{pet:a}));
  }
  assert.equal(behaviors('observe'),1);assert.equal(J.memories(a).length,1);
  const event=J.moment('forest');assert.equal(event.pet,'A');assert.equal(event.pk,deer.pk);
  assert.equal(event.id,'deer');assert.match(event.text,/鹿/);
  assert.equal(J.memories(b).length,0);
  assert.equal(possessions(),before);
  unchanged(()=>{
    const x=J.moment('forest'),y=J.memories('A');
    x.pet='B';y[0].text='改写';y.length=0;
    assert.equal(J.moment('forest').pet,'A');assert.equal(J.memories('A')[0].text,event.text);
  });

  // 乙见过狐狸后，仍能自己挑甲遇见鹿的那一次。忽略界面送回的文字，只信已有经历。
  enter('forest',b);assert(J.note('observe',meet('forest',b,1)));
  assert.equal(J.moment('forest').id,'fox');
  const earlier=J.memories(a)[0];
  unchanged(()=>{
    for(const patch of [{pet:'B'},{place:'orchard'},{at:earlier.at-1},{id:'fox'},
      {pk:earlier.pk+1},{photo:1},{kind:'landmark'},{verb:'buy'}]){
      assert(!J.rememberEvent({...earlier,...patch}),json(patch));
    }
    for(const bad of [null,{},'',{place:'forest',pet:'A'}])assert(!J.rememberEvent(bad));
  });
  assert(J.rememberEvent({...earlier,text:'伪造文字',secret:'不应收进存档'}));
  assert.equal(json(J.moment('forest')),json(event));
  assert.equal(J.read().atlas.forest.stamp.id,'fox');
  // 乙买材料、制灯、再次游历同地，观察记录和制作者应有各自的归属。
  enter('metro',b);
  for(const [id,n] of Object.entries(H.materials('forest'))){
    const sale=M.buy(M.view(M.source(id).pk),id,n);assert(sale.ok,sale.why);
  }
  enter('castle',b);assert(H.make('forest',{room:'living'}));
  const after=possessions();assert(!H.make('forest'));assert.equal(possessions(),after);
  enter('forest',b);assert(J.note('observe',meet('forest',b,1)));
  assert.equal(E().keepsakes.forest.owner,'B');
  assert.equal(J.read().atlas.forest.stamp.pet,'B');
  assert.equal(J.moment('forest').pet,'A');assert.equal(J.moment('forest').id,'deer');
  roll(b);[a,b]=await reopen();
  assert.equal(json(J.moment('forest')),json(event));
  assert.equal(J.memories(a)[0].id,'deer');assert.equal(J.memories('B')[0].id,'fox');
  assert(J.memories('B').every(r=>r.pet==='B'));assert.equal(J.memories('A').length,1);
  assert.equal(possessions(),after);
  report.reopened={witness:event.pet,craft:E().keepsakes.forest.owner,animal:J.moment('forest').id,
    latest:J.read().atlas.forest.stamp.id,rows:J.read().rows.length};

  // 两门手艺、同物种的不同个体、同名伙伴都不应合并成一条。
  enter('forest',a);
  for(const id of ['smoke','compost']){assert(J.note('landmark',{place:'forest',id}));now+=350;}
  assert.equal(J.memories(a).filter(r=>r.kind==='landmark').length,2);
  const oldLesson=J.memories(a).find(r=>r.id==='smoke');
  assert(J.note('landmark',{place:'forest',id:'smoke'}));
  unchanged(()=>assert(!J.rememberEvent(oldLesson),'过期经历不能覆盖原题字'));
  const count=J.sites().reduce((n,id)=>n+P.DEST.wildPositions(id).length,0);
  for(const place of J.sites()){
    enter(place,a);
    for(const [idx,resident] of P.DEST.wildPositions(place).entries()){
      now+=250;
      const what=meet(place,a,idx);assert(J.note('observe',what));assert(J.note('observe',what));
      const last=J.memories(a)[0];assert.equal(last.pk,resident.pk);
      assert(last.text.includes(P.SPECIES[resident.species].name));
    }
  }
  const encounters=J.memories(a).filter(r=>r.kind==='observe');
  assert.equal(encounters.length,count);assert.equal(encounters.filter(r=>r.place==='antarctic').length,2);
  assert(encounters.every((r,i)=>!i||encounters[i-1].at>=r.at));
  assert.equal(J.moment('forest').at,event.at);
  report.observations={places:J.sites().length,individuals:count,repeated:120,penguins:2};
  function behaviors(k){return J.read().rows.filter(r=>r.kind===k).length;}

  // 选中照片后可改题字。照片滚出影集，灯上也要保留原稿、原来的同伴和食物。
  await fresh();[a,b]=G.all;
  const photo=meal('orchard',a);assert(J.remember('orchard',photo));assert(B.caption(photo,'树下的午餐').ok);
  const title=J.moment('orchard');
  assert.equal(title.kind,'picnic');assert.equal(title.pet,'A');assert.equal(title.photo,photo);
  assert.equal(title.place,'orchard');assert.equal(title.id,'biscuit');
  const other=meal('orchard',b);assert(B.caption(other,'今天的午餐').ok);
  assert(J.rememberEvent(J.memories(b)[0]));assert.equal(J.moment('orchard').photo,other);
  assert(J.rememberEvent({...title,text:'旧标题'}));assert.equal(J.moment('orchard').text,'树下的午餐');
  unchanged(()=>assert(!J.remember('forest',photo)));
  for(let i=0;i<14;i++)meal('garden',b);
  assert(!J.read().photos.some(x=>x.key===photo));
  roll(b);[a,b]=await reopen();
  assert.equal(J.moment('orchard').text,'树下的午餐');
  assert.equal(J.memories(a).length,1);assert.equal(J.memories(a)[0].text,'树下的午餐');
  assert.equal(J.memories(b).filter(q=>q.photo===photo).length,0);
  assert(J.remember('orchard'));assert.equal(J.moment('orchard').pet,'B');
  assert.equal(J.memories(a)[0].text,'树下的午餐');
  report.photos={actor:title.pet,place:title.place,caption:title.text,photos:J.read().photos.length};
  // 旧题字只有文字，后来制灯或改名不能补出一位推测的亲历者。
  J.read().atlas.orchard.kept={at:now,text:'一段旧题字'};
  unchanged(()=>{
    assert(!J.moment('orchard').pet);
    assert(!J.memories(a).concat(J.memories(b)).some(m=>m.text==='一段旧题字'));
  });

  // 直接经过图鉴发放鱼获。firstPerson 只让渲染端收取回执以便脱离 DOM，不改变钓获结算。
  await fresh();[a,b]=G.all;
  const caught=desktop=>P.FISHDEX.caught(a,P.FISHDEX.BY.crucian,{firstPerson:true,desktop,scene:'lake',kind:'lake'});
  const funds=E().fish;
  caught(true);
  assert.equal(J.read().rows[0].place,'desktop');assert.equal(J.read().rows[0].scene,'lake');
  assert.match(J.read().rows[0].text,/桌面小景/);
  assert(!J.has('lake'));assert.equal(J.memories(a).length,0);
  assert.equal(E().dex.crucian.n,1);assert.equal(C.count('fish_fresh'),1);assert.equal(E().fish,funds+1);
  enter('lake',a);caught(false);const water=J.moment('lake');
  assert.equal(water.kind,'fish');assert.equal(J.memories(a)[0].id,'crucian');
  enter('desktop',a);caught(true);
  assert.equal(json(J.moment('lake')),json(water));
  assert.equal(E().dex.crucian.n,3);assert.equal(C.count('fish_fresh'),3);
  report.fish={desktop:2,travel:1,food:C.count('fish_fresh'),dex:E().dex.crucian.n};

  // 伙伴独自去远方，另一位亲自在同地看动物。晚结算的信不能顶替更新的相遇。
  await fresh();[a,b]=G.all;assert(C.startTrip(b,'forest',15));
  const t=b.d.trip.end;
  now=t+1000;enter('forest',a);assert(J.note('observe',meet('forest',a)));
  const recent=J.moment('forest');
  assert.equal(C.settle(),1);const once=state();assert.equal(C.settle(),0);assert.equal(state(),once);
  assert.equal(json(J.moment('forest')),json(recent));
  assert.equal(J.memories(b)[0].kind,'return');assert.equal(J.memories(b)[0].at,t);
  report.arrival={pet:J.memories('B')[0].pet,latest:recent.pet,letters:E().mail.length};
  console.log(json({passed:true,report}));
}
check().catch(err=>{console.error(err);process.exitCode=1;});
