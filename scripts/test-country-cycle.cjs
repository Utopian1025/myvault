// 独立内存档。走正式采收、背包、存档、土壤和世界时钟，比较置于同一天气下的两排菜。
'use strict';
const assert=require('node:assert/strict');
const {boot}=require('./test-world-time.cjs');
const H=3600000, T=+new Date(2026,6,10,8),food='s_wheat';
const round=n=>+n.toFixed(6);
async function run(){
  let w=await boot(null,T),n=0;
  w.G.save.settings.weather='clear';w.X.snap();w.V.st().water=100;
  const report={},place=pk=>['farm','garden','orchard','pasture','coffee'][Math.floor((pk-7100)/10)];
  const at=pk=>w.R.byPk(place(pk),pk),state=pk=>w.R.state(at(pk)),bag=id=>w.C.E().bag[id]||0;
  const verb=(pk,choice)=>w.R.action(at(pk),choice).verb;
  function use(pk,v,ok=true,seed){
    const old=bag('coffeeHusk')+bag('fieldMulch');
    assert.equal(w.use(place(pk),at(pk),v,seed),ok,pk+' '+v+' 提示 '+verb(pk,v));
    if(!ok)assert.equal(old,bag('coffeeHusk')+bag('fieldMulch'));
    n++;
  }
  async function reload(time){w=await boot(w.copy(),time);w.settle();}
  function budget(){
    const v=w.V.st(),b=v.bedBudget,total=v.beds.reduce((s,x)=>s+x,0),incoming=b.initial+b.natural+b.irrigation;
    const err=Math.abs(incoming-b.uptake-b.evaporation-b.runoff-total);
    assert(err<1e-7,JSON.stringify(b));return err;
  }
  const visual=pk=>w.R.key(place(pk));
  assert.equal(verb(7100),'wheat');assert.equal(verb(7120),'fruit');
  assert.equal(verb(7140),'cpick');assert.equal(verb(7142),'cplant');
  for(const pk of [7100,7101,7102]){
    use(pk,'bundle',false);use(pk,'wheat');use(pk,'wheat',false);
    const k=visual(pk);
    if(pk===7100)await reload(T);
    use(pk,'bundle');assert.notEqual(visual(pk),k);
    use(pk,'bundle',false);
  }
  assert.equal(bag('fieldMulch'),3);assert.equal(bag('wheat'),6);
  use(7103,'grind');assert.equal(bag('breadflour'),1);
  use(7130,'lineNest',false);use(7130,'nest');use(7130,'lineNest');
  use(7130,'lineNest',false);use(7130,'nest',false);
  assert(state(7130).bedded);assert.equal(bag('henegg'),2);
  use(7122,'fruit');assert.equal(bag('peach'),2);use(7122,'layStraw');
  use(7122,'layStraw',false);assert.equal(bag('fieldMulch'),1);
  assert(w.C.give(food,2));
  for(const pk of [7110,7111]){
    use(pk,'sow',true,food);use(pk,'layStraw',false);
    while(verb(pk)==='water')use(pk,'water');
  }
  assert.equal(state(7110).water,state(7111).water);
  const key=visual(7110),before=state(7110),other=state(7111);
  use(7110,'layStraw');assert.notEqual(visual(7110),key);
  assert.equal(state(7110).litres,before.litres);
  assert.equal(state(7110).k,before.k);assert.equal(before.k,other.k);budget();
  use(7140,'cpick');use(7142,'cplant');use(7143,'cdry');use(7144,'chull',false);
  w.at(T+24000);use(7143,'cturn');use(7143,'cturn',false);
  w.at(T+66000);use(7143,'ccollect');assert.equal(bag('coffeeHusk'),0);
  assert(w.C.give('coffeeHusk',Number.MAX_SAFE_INTEGER));
  use(7144,'chull',false);assert.equal(bag('coffeeDried'),1);assert.equal(bag('coffeeGreen'),0);
  assert(w.C.give('coffeeHusk',-Number.MAX_SAFE_INTEGER));
  use(7144,'chull');use(7144,'chull',false);
  assert.equal(bag('coffeeGreen'),1);assert.equal(bag('coffeeHusk'),1);
  use(7130,'lineNest',false);
  const due=T+H/2;await reload(due);
  const a=state(7110),b=state(7111);
  assert(a.litres>b.litres);assert(a.k>=b.k);
  report.water={before:before.litres,covered:round(a.litres),uncovered:round(b.litres),error:budget()};
  const prior=state(7142);assert(prior.sapling);use(7142,'layHusk');
  use(7142,'layHusk',false);assert.equal(bag('coffeeHusk'),0);
  const after=state(7142);assert.equal(prior.k,after.k);
  assert.equal(after.left,Math.round(prior.left*5/6));
  report.coffee={elapsed:round(prior.k),before:prior.left,after:after.left};
  await reload(T+4*H+1);
  assert.equal(state(7122).count,3);
  use(7122,'fruit');use(7122,'fruit',false);assert.equal(bag('peach'),5);
  assert.equal(state(7122).cover,undefined);use(7110,'pick');assert.equal(state(7110),null);
  use(7100,'bundle',false);use(7100,'wheat');use(7100,'bundle');
  assert.equal(bag('fieldMulch'),1);use(7142,'cpick',false);
  await reload(due+after.left);
  use(7142,'cpick');assert.equal(state(7142).cover,undefined);
  await reload(T+21*H+3599000);use(7130,'nest',false);
  await reload(T+22*H);use(7130,'nest');use(7130,'nest',false);
  assert.equal(bag('henegg'),4);assert.equal(w.C.E().country.litter,1);
  assert(w.C.give('coffeeGrounds',1));
  use(7117,'mixLitter');use(7117,'mixLitter',false);use(7117,'spreadGrounds',false);
  assert.equal(bag('coffeeGrounds'),1);
  await reload(T+30*H);const soil=w.V.soil(0);use(7117,'spreadGrounds');use(7117,'spreadGrounds',false);
  assert.equal(w.V.soil(0),Math.min(1.15,soil+.08));
  use(7117,'mixGrounds');assert.equal(bag('coffeeGrounds'),0);
  w.at(T-6*H);use(7130,'nest',false);use(7117,'spreadGrounds',false);
  report.reuse={peach:bag('peach'),egg:bag('henegg'),soil,after:w.V.soil(0),budget:budget()};
  // 产物计数异常时，原料和当日份额不能消失。修正后仍能领取一次。
  const winter=+new Date(2026,0,8,11);
  w=await boot(null,winter);w.X.snap();
  const pop=w.C.E().eco.pop,oldDensity=pop.worm;
  pop.worm=.02;assert.equal(w.R.action(at(7117),'worm').showWorm,false,'不保证收获时不能预演抓到虫');
  pop.worm=.61;assert.equal(w.R.action(at(7117),'worm').showWorm,true,'丰水期要能看见蚯蚓');
  pop.worm=oldDensity;
  w.C.give('apple',1);w.C.give('wheat',1);
  use(7131,'feed');w.at(winter+13000);
  assert.match(w.R.action(at(7123)).text,/冬藏蜜/);
  const outputs=[];
  for(const [pk,work,item,raw]of [[7103,'grind','breadflour','wheat'],[7125,'press','applejuice','apple'],
    [7123,'hive','honeyjar'],[7131,'milk','freshmilk'],[7132,'fleece','combedwool']]){
    const before=raw&&bag(raw),b=w.C.E().bag,prior=bag(item);
    b[item]=Number.MAX_SAFE_INTEGER;
    use(pk,work,false);assert.equal(bag(item),Number.MAX_SAFE_INTEGER);assert.equal(verb(pk),work);
    if(raw)assert.equal(bag(raw),before);
    b[item]=prior;use(pk,work);assert(bag(item)>prior);
    if(raw)assert.equal(bag(raw),before-1);
    outputs.push([pk,item,bag(item)-prior]);
  }
  assert.match(w.R.action(at(7123)).text,/冬藏蜜/);use(7123,'hive',false);use(7124,'hive');use(7124,'hive',false);
  assert.equal(bag('honeyjar'),2);
  report.winter={outputs,boxes:bag('honeyjar')};
  return {tests:n,...report};
}
run().then(x=>console.log(JSON.stringify(x,null,2))).catch(e=>{console.error(e);process.exitCode=1;});
