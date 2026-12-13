// 只模拟时钟、存档和背包。真实 WebGL/DOM 的制作与品饮在 test-coffee-play.cjs。
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
let now=Date.UTC(2026,6,9),state,where='coffee',saved=0,trained=false;
class Clock extends Date{static now(){return now;}}
const PP={econ:{ITEMS:{},E:()=>state,give(id,n=1){
  state.bag[id]=(state.bag[id]||0)+n;
  assert(state.bag[id]>=0,'负库存 '+id);if(!state.bag[id])delete state.bag[id];
},has:id=>(state.bag[id]||0)>0},isle:{dest:()=>where},save:{soon:()=>saved++},CIV:{has:()=>trained,tally(){}},ui:{toast(){}}};
const ctx=vm.createContext({window:{PP},console,Date:Clock});
for(const f of ['coffee','country'])vm.runInContext(fs.readFileSync(path.join(__dirname,'..','renderer','js',f+'.js'),'utf8'),ctx);
const C=PP.COFFEE,country=PP.COUNTRY,A=PP.econ;
const list=['coffeeTree','coffeeTree','coffeeTree','coffeeBed','coffeeMill'].map((kind,i)=>({kind,i,pk:7140+i}));
PP.COUNTRY3D={sites:id=>id==='coffee'?list:[]};
const reload=()=>{state=JSON.parse(JSON.stringify(state));};
const reset=()=>{state={bag:{},fish:6};};
const field=(i,verb,expect=true)=>{
  assert.equal(country.perform('coffee',list[i],verb),expect,verb);
  if(expect)assert(!country.perform('coffee',list[i],verb),'重复领取 '+verb);
};
reset();
for(const s of list)country.action(s);
assert(!state.coffee,'仅看地图就写档');
field(2,'cplant');assert(C.field(list[2]).sapling);field(2,'cpick',false);
field(0,'cpick');field(1,'cpick');assert(!C.field(list[0]).sapling);
field(3,'cdry');field(3,'cturn',false);
now+=24000;field(3,'cturn');reload();
now+=41000;field(3,'ccollect',false);now+=1000;field(3,'ccollect');
where=null;field(4,'chull',false);where='coffee';field(4,'chull');assert.equal(C.amount('coffeeGreen'),1);
field(3,'cdry');now+=89999;field(3,'ccollect',false);
now+=1;field(3,'ccollect');field(4,'chull');
now+=3*3600000;field(0,'cpick');field(2,'cpick',false);now+=3*3600000;field(2,'cpick');
assert(C.greet());reload();assert(!C.greet());assert.equal(C.amount('beansMedium'),3);
const next=()=>{
  const t=C.pending();assert(t);reload();assert(C.finish(t));
  assert(!C.finish(t),'动画重复结算');return t;
};
assert(C.start({roast:'light'},{roastOnly:true}));next();
assert.equal(C.amount('beansLight'),5);assert.equal(C.amount('coffeeGreen'),1);
assert(!C.record().brew);assert(!C.record().cup);
assert(C.start({roast:'dark',drink:'latte'}));next();next();
assert.equal(C.amount('beansDark'),4);assert.equal(C.milk(),2);assert(C.cancel());assert(!C.cancel());
assert.equal(C.amount('beansDark'),5);assert.equal(C.milk(),3);
assert(C.start({drink:'latte'}));const stale=C.pending();assert(C.cancel());
assert(C.start({drink:'latte'}));assert(!C.finish(stale));assert(C.cancel());
assert.equal(C.recipe({drink:'latte',art:'rosette'}).art,'leaf');trained=true;
assert.equal(C.recipe({drink:'latte',art:'rosette'}).art,'rosette');
assert(!C.restock('__proto__'));assert(C.restock('beansMedium'));assert(C.restock('coffeeDairy'));
assert(C.restock('beansLight'));assert(!C.restock('beansDark'));assert.equal(state.fish,0);
reset();where=null;
let recipes=0,steps=0;
for(const [drink,opt]of Object.entries(C.drinks))for(const roast of Object.keys(C.beans))for(const grind of Object.keys(C.grinds)){
  for(const art of opt.art?Object.keys(C.arts):['']){
    const opts={drink,roast,grind,art};
    assert(!C.start(opts));A.give(C.beans[roast]);
    if(opt.milk){assert(!C.start(opts));A.give('freshmilk');}
    assert(C.start(opts,{manual:!!(recipes%2)}));assert(!C.start(opts));
    while(C.pending()){next();steps++;}
    const c=C.record().cup;
    assert.equal(c.sips,3);assert.equal(c.drink,drink);assert.equal(c.art,art);
    assert(C.details(c).length);assert(C.flavour(c).length);
    assert(!C.start(opts),'已有杯时重复开工');assert(!C.cancel());
    C.favorite(c);reload();assert(C.same(c,C.record().favorite));C.favorite(c);
    assert(!C.record().favorite);
    assert.equal(C.serveTime(c),opt.ice?'冰爽':'热饮');
    now+=24*60000;assert.equal(C.serveTime(c),opt.ice?'冰已融化':'常温');
    assert(C.hold(false));assert(!C.sip(c.id,3));assert(C.hold(true));
    for(let i=3;i>0;i--){
      assert(C.sip(c.id,i));assert(!C.sip(c.id,i));reload();
    }
    recipes++;
    assert(!C.record().cup);assert.equal(C.amount(C.beans[roast]),0);assert.equal(C.amount('freshmilk'),0);
    assert.equal(C.amount('coffeeGrounds'),recipes);assert(C.record().history[0].finished);
  }
}
assert.equal(C.record().history.length,21);assert.equal(C.record().count,recipes);
console.log(JSON.stringify({passed:true,drinks:Object.keys(C.drinks).length,recipes,steps,sips:3*recipes,saved}));
