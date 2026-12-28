// B8-07 世界时间和物质流对照。只读渲染端源码，时钟、宠物、存档只活在内存中。
// node scripts/test-world-time.cjs [--strict] [--json] [--long]
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
process.env.TZ='Asia/Shanghai';
const MIN=60000,HOUR=60*MIN,DAY=24*HOUR,START=+new Date(2026,6,10,8);
const files=['save','env','econ','craft','civ','life','coffee','country','country3d','fishdex','ecology','worldTime'].map(name=>{
  const filename=path.resolve(__dirname,'../renderer/js/'+name+'.js');
  return new vm.Script(fs.readFileSync(filename,'utf8'),{filename});
});
const round=n=>Number(n.toFixed(6));
async function boot(raw=null,now=START){
  let dest='garden',uid=0;
  class Clock extends Date{constructor(...args){super(...(args.length?args:[now]));}static now(){return now;}}
  const G={all:[],pets:[],items:[],isle:false,W:960};
  const P={G,g3:{MAT:{}},ACTIONS:{},SCENES:{},started:true,holiday:()=>null,mainPet:()=>G.all[0],
    isle:{dest:()=>dest,fort:()=>P.econ.E().fort||={}},ui:{toast(){}},diary:{add(){}},
    U:{clamp:(x,l,h)=>Math.min(h,Math.max(l,x)),uid:()=>'u'+(++uid),rand:(a,b)=>(a+b)/2,pick:a=>a[0]}};
  const requests=[];
  const fetch=()=>new Promise(resolve=>requests.push(resolve));
  const reply=(i,code,temp)=>requests[i]({json:async()=>({current:{
    temperature_2m:temp,weather_code:code,wind_speed_10m:6}})});
  const ctx=vm.createContext({fetch,window:{PP:P,addEventListener(){}},Date:Clock,performance:{now:()=>now},
    localStorage:{getItem:()=>raw,setItem:(_,text)=>{raw=text;}},setTimeout(){},clearTimeout(){},setInterval(){},
    console:{...console,error(e){throw e;}}});
  let chance=.375;
  ctx.random=()=>chance;
  vm.runInContext('Math.random=random',ctx);
  const odds=value=>{chance=value;P.U.rand=(lo,hi)=>lo+(hi-lo)*chance;};
  for(const script of files)script.runInContext(ctx);
  assert.equal(await P.save.load(),!!raw);
  if(!raw)G.save.pets=[{id:'cat1',name:'豆苗',species:'cat',
    needs:{energy:80,hunger:63,thirst:70,bladder:64,battery:89,fun:62,social:78}}];
  G.pets=G.all=G.save.pets.map(d=>({d,n:d.needs,x:1,lane:0}));
  const {save,ECO:X,CIV:V,econ:C,COUNTRY:R,LIFE:L}=P;
  const plot=R.byPk('garden',7110),peach=R.byPk('orchard',7122),hive=R.byPk('orchard',7123);
  const use=(id,site,verb,seed)=>{dest=id;return R.perform(id,site,verb,seed);};
  const at=t=>{now=t;};
  const copy=()=>{save.write();return raw;};
  const online=(dt,interval=5*MIN)=>{
    const end=now+dt;
    while(now<end){at(Math.min(end,now+interval));P.worldTime.advance();}
  };
  const settle=()=>{P.worldTime.resume();save.catchUp();};
  const sample=()=>{
    const s=X.st(),p=R.state(plot);
    return {days:round(s.days),growth:round(s.gd),wet:round(s.wet),tank:round(V.st().water),soil:round(V.soil(0)),
      plotWet:p.wet,plotK:round(p.k),plotStage:p.stage,peachK:round(R.state(peach).k),worm:round(s.pop.worm)};
  };
  return {P,G,save,X,V,C,R,L,plot,peach,hive,use,at,copy,online,settle,sample,reply,odds};
}
async function fixture(){
  const w=await boot(),{G,V,X,C,plot,peach,use}=w;
  X.snap();
  V.st().water=1;
  assert(C.give('s_wheat',1));
  assert(use('garden',plot,'sow','s_wheat'));
  assert(use('orchard',peach,'fruit'));
  return w.copy();
}

// 同一份已播种并采过桃的快照，每个对照组都重新建 VM。两端都走真实模块和读档接口。
async function report(){
  const base=await fixture(),checks={},daily={},hourly={},harvest={};
  const weather=(kind,tank=1)=>{
    const s=JSON.parse(base);
    s.settings.weather=kind;
    s.econ.civ.water=tank;
    return JSON.stringify(s);
  };
  const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  for(const kind of ['clear','heavyrain','auto','sleet']){
    const raw=weather(kind);
    const live=await boot(raw);
    live.settle();live.online(HOUR);
    hourly[kind]=live.sample();
    live.online(23*HOUR);
    const away=await boot(raw,START+DAY);
    away.settle();
    const online=live.sample(),offline=away.sample();
    daily[kind]={online,offline};
    checks['24h '+kind+' online = reload']=equal(online,offline);
    const again=await boot(away.copy(),START+DAY);
    again.settle();again.X.liveTick();
    checks['24h '+kind+' no replay']=equal(again.sample(),offline);
    const success=live.use('garden',live.plot,'pick');
    const second=live.use('garden',live.plot,'pick');
    const count=live.C.E().bag.wheat,soil=live.V.soil(0);
    harvest[kind]={success,second,count,soil};
    checks[kind+' single harvest + soil drawdown']=success&&!second&&count>0&&soil<online.soil;
  }
  checks['rain reaches soil + changes growth']=hourly.heavyrain.plotWet &&
    hourly.heavyrain.plotK!==hourly.clear.plotK;
  checks['sleet adds liquid water to cistern']=hourly.sleet.tank>1;
  const actionOrder={};
  for(const show of [false,true]){
    const w=await boot(weather('heavyrain'),START+HOUR);
    w.settle();
    if(show)w.X.html();
    const before=w.sample(),success=w.use('garden',w.plot,'water');
    actionOrder[show?'panel':'direct']={before,success,after:w.sample()};
  }
  checks['panel has no effect on watering']=equal(actionOrder.direct,actionOrder.panel);
  checks['1h away matches 1h live']=equal(actionOrder.direct.before,hourly.heavyrain);

  const irrigation={};
  for(const drip of [false,true]){
    const field=await boot(weather('clear',100));
    field.settle();
    if(drip)field.V.st().know.drip=true;
    const before=field.sample(),watered=field.use('garden',field.plot,'water');
    const litres=round(before.tank-field.sample().tank);
    field.online(HOUR);
    irrigation[drip?'drip':'regular']={litres,watered,after:field.sample()};
  }
  checks['drip saves water and both help wheat']=irrigation.drip.watered&&irrigation.regular.watered&&
    irrigation.drip.litres>0&&irrigation.regular.litres>irrigation.drip.litres&&
    [irrigation.drip,irrigation.regular].every(x=>x.after.plotK>hourly.clear.plotK);

  const w=await boot(weather('clear',100)),{C,L,V}=w;
  w.settle();
  // 跑两盆月光蕨做阳性对照，一盆手浇、一盆干土。
  const id='moonfern',tank=V.st().water;
  assert(C.give('r_'+id,2)&&L.potSow(0,id)&&L.potSow(1,id)&&L.potWater(0));
  const waterCost=round(tank-V.st().water);
  w.online(40*MIN);
  const greenhouse={waterCost,wet:round(L.potInfo(0).g),dry:round(L.potInfo(1).g)};
  checks['greenhouse integrates moisture']=waterCost===.5&&greenhouse.wet>greenhouse.dry;
  w.online(37*MIN);
  const before=w.sample();
  const success=w.use('garden',w.plot,'water');
  const lateWater={before,success,after:w.sample()};
  checks['watering does not change past growth']=success&&before.plotK===lateWater.after.plotK;
  const q=await boot(weather('clear'));
  q.settle();q.online(4*HOUR);
  const summer=q.R.state(q.peach);
  q.P.worldTime.change(()=>{q.G.save.settings.seasonFix='winter';});
  const winter=q.R.state(q.peach);
  const season={summer,winter};
  checks['mature fruit stays ripe after season change']=summer.k===1&&winter.k===1;
  const first=q.use('orchard',q.hive,'hive');
  const ripe=q.sample().plotK;
  q.at(START-DAY);q.X.liveTick();
  const back=q.use('orchard',q.hive,'hive');
  q.at(START);q.X.liveTick();
  const replay=q.use('orchard',q.hive,'hive');
  const rollback={first,back,replay,honey:q.C.E().bag.honeyjar,ripe,rewound:q.sample().plotK};
  checks['hive no duplicate after rollback']=first&&!back&&!replay;
  checks['wheat keeps accrued growth after rollback']=ripe===rollback.rewound;
  const term=await boot(null,+new Date(2026,4,5,12));
  term.V.st().know.almanac=true;
  term.X.st();
  const summerStart={calendar:term.P.season(),ecology:term.X.reasons(22,'clear')[0],
    tomatoYield:round(term.V.yieldK(0,'tomato'))};
  checks['May 5 almanac follows local season']=summerStart.calendar==='summer'&&summerStart.tomatoYield>1;
  checks['ripeness water yields grain']=harvest.heavyrain.count>harvest.clear.count;
  const waterAccount=w=>{
    const s=w.V.st(),b=s.bedBudget,total=s.beds.reduce((sum,n)=>sum+n,0);
    const balance=b.initial+b.natural+b.irrigation-b.runoff-b.evaporation-b.uptake-total;
    return {initial:round(b.initial),rain:round(b.natural),irrigation:round(b.irrigation),runoff:round(b.runoff),
      evaporation:round(b.evaporation),uptake:round(b.uptake),stored:round(total),error:Math.abs(balance)};
  };
  const field=await boot(weather('heavyrain'));
  field.settle();
  const beforeRain=field.R.key('garden');
  field.online(HOUR);
  const afterRain=field.R.key('garden'),litres=round(field.V.field(0).litres);
  const leaves=field.R.state(field.plot);
  checks['rain on planted and vacant beds']=beforeRain!==afterRain&&afterRain.split('/')[1].includes('m1')&&
    litres>0&&leaves.water===0&&leaves.rainWater>0;
  field.online(4*HOUR);
  const key=field.R.key('garden');
  const full=field.V.field(0),grain=field.R.state(field.plot),cost=field.V.st().water;
  checks['saturation and no irrigation of a ripe plot']=full.moisture===1&&!grain.canWater&&
    !field.C.waterPlot(0)&&cost===field.V.st().water;
  const afterStorm=waterAccount(field);
  checks['soil water accounting in rain']=afterStorm.runoff>0&&afterStorm.error<1e-8;
  field.P.worldTime.change(()=>{field.G.save.settings.weather='clear';});
  field.online(2*DAY,23*MIN);
  const dry=field.V.field(0),dryRipe=field.R.state(field.plot);
  checks['sun dries soil, mature crop keeps grade']=!dry.wet&&field.R.key('garden')!==key&&
    dryRipe.yieldK===grain.yieldK&&dryRipe.rainWater===grain.rainWater;
  assert(field.use('garden',field.plot,'pick'));
  field.V.st().know.rotation=true;
  const soil1=field.V.soil(0),same=field.V.yieldK(0,'corn'),different=field.V.yieldK(0,'carrot');
  field.online(10*DAY,7*HOUR);
  const soil2=field.V.soil(0);
  checks['harvest, rotation and empty bed recovery']=soil1<soil2&&soil2<1&&different>same;
  const recovery={firstHourL:litres,afterStorm,soil1:round(soil1),soil2:round(soil2),
    wheatToCorn:round(same),wheatToCarrot:round(different)};

  const forecast=await boot(weather('clear',100));
  forecast.settle();
  for(let j=0;j<3;j++)assert(forecast.C.waterPlot(0));
  const timeLeft=forecast.C.plotInfo(0).left;
  forecast.at(START+timeLeft);
  forecast.P.worldTime.flush();
  checks['full hand watering ETA accounts for drying']=forecast.C.plotInfo(0).stage===3;
  const water=waterAccount(forecast);
  checks['hand irrigation losses have a destination']=water.irrigation===15&&water.runoff>0&&water.error<1e-8;

  const flurry=await boot(weather('snow'));
  flurry.settle();flurry.online(6*HOUR);
  const snowBefore={mm:flurry.X.st().snowMM,tank:flurry.V.st().water,field:flurry.V.field(0).litres};
  flurry.P.worldTime.change(()=>{flurry.G.save.settings.weather='clear';});
  flurry.online(HOUR);
  const snowAfter={mm:flurry.X.st().snowMM,tank:flurry.V.st().water,field:flurry.V.field(0).litres};
  checks['snow accumulates, melts once']=snowBefore.mm>0&&snowBefore.tank<1&&snowBefore.field===0&&
    snowAfter.mm===0&&snowAfter.tank>1&&snowAfter.field>0&&waterAccount(flurry).error<1e-8;

  const fuel=[];
  for(const lag of [-10,30]){
    const saved=JSON.parse(weather('snow'));
    saved.econ.fort={fuel:70,egg:'',t:START+lag*MIN};
    const burner=await boot(JSON.stringify(saved),START+2*HOUR);
    burner.settle();
    const f=burner.C.E().fort,expected=70-(120-lag)*.12-(12-0)*.5*(2/24);
    burner.at(START);burner.P.worldTime.flush();
    const restored=await boot(burner.copy(),START+2*HOUR);
    restored.settle();
    const remaining=restored.C.E().fort.fuel;
    fuel.push({lag,expected,remaining});
    checks['boiler base and cold, old save '+lag]=Math.abs(expected-remaining)<1e-8&&f.t===START+2*HOUR;
  }

  const weatherLab=await boot(weather('auto'));
  const {env,worldTime}=weatherLab.P,settings=weatherLab.G.save.settings;
  const city1={lat:30,lon:120,name:'甲'},city2={lat:26,lon:118,name:'乙'};
  worldTime.change(()=>{settings.city=city1;});
  const pending1=env.refresh();
  worldTime.change(()=>{settings.city=city2;});
  const pending2=env.refresh();
  weatherLab.at(START+40*MIN);
  weatherLab.reply(1,63,19);
  await pending2;
  weatherLab.reply(0,0,35);
  await pending1;
  const observed=START+40*MIN,expires=observed+3*HOUR;
  const live=env.weatherAt(observed,'metro');
  checks['stale city reply ignored']=live.source==='live'&&live.kind==='rain'&&live.temp===19&&live.city==='乙';
  checks['observation does not rewrite past']=env.weatherAt(observed-1).source==='sim'&&
    env.weatherBoundary(START,expires)===observed&&weatherLab.X.st().last===observed;
  const forecastSave=weatherLab.copy();
  const delayed=await boot(forecastSave,expires+HOUR);
  delayed.settle();
  const historical=delayed.P.env;
  checks['saved weather expiry']=historical.weatherAt(expires-1).source==='live'&&
    historical.weatherAt(expires).source==='sim'&&historical.weatherBoundary(observed,expires+HOUR)===expires;
  weatherLab.online(4*HOUR);
  checks['late reload splits at weather expiry']=equal(weatherLab.sample(),delayed.sample());
  const pending3=env.refresh();
  worldTime.change(()=>{settings.weather='clear';});
  weatherLab.reply(2,95,24);
  await pending3;
  checks['late city reply cannot override manual sky']=env.get().weather.kind==='clear'&&!weatherLab.G.save.weatherSample;
  const sky={live,expiresAfterHours:3,afterExpiry:historical.weatherAt(expires).source};

  const yearA=await boot(base),yearB=await boot(base,START+365*DAY);
  yearA.settle();yearA.online(365*DAY,197*MIN);
  yearB.settle();
  const year=w=>{
    const s=w.X.st();
    return {...w.sample(),seed:s.rs,buildings:s.add,features:s.feat.map(f=>f.k),fish:Object.values(s.fish).map(round),
      beds:w.V.st().beds.map(round),budget:round(waterAccount(w).error),tankFuel:round(w.C.E().fort.fuel)};
  };
  const yearEnd=year(yearB);
  checks['one year irregular ticks = one reload']=equal(year(yearA),yearEnd);
  checks['year end soil water balance']=waterAccount(yearA).error<1e-7&&waterAccount(yearB).error<1e-7;
  const idle=await boot();
  idle.P.worldTime.resume();
  const untouched=JSON.stringify(idle.X.st());
  idle.X.html();idle.X.key();idle.V.field(0);idle.R.key('garden');
  checks['panel and map do not change ecology']=untouched===JSON.stringify(idle.X.st());
  const fish=idle.X.fishPop('crucian');
  idle.X.caught('crucian');
  checks['taking one fish affects the same population']=idle.X.fishPop('crucian')===fish-1;
  idle.online(2*DAY,6*HOUR);
  checks['fish stock recovers without visiting pond']=idle.X.fishPop('crucian')>fish-1;
  // 同一茬播下后，故意把两个读档环境的随机数调到相反两端。
  const planted=await boot(weather('clear'));
  planted.odds(.9);
  assert(planted.use('garden',planted.R.byPk('garden',7111),'sow','s_carrot'));
  const growing=planted.copy();
  async function takeCarrot(raw,value){
    const a=await boot(raw,START+DAY);
    a.odds(value);a.settle();
    const carrot=a.R.byPk('garden',7111),n=a.C.count('carrot'),seed=a.C.count('s_carrot');
    assert(a.use('garden',carrot,'pick'));
    const repeat=a.use('garden',carrot,'pick');
    a.at(START);a.P.worldTime.flush();
    const after=await boot(a.copy(),START+DAY);
    after.settle();
    return {amount:after.C.count('carrot')-n,seeds:after.C.count('s_carrot')-seed,repeat,
      afterReload:after.use('garden',after.R.byPk('garden',7111),'pick')};
  }
  const low=await takeCarrot(growing,.01),high=await takeCarrot(growing,.99);
  checks['same sowing keeps potential and seeds across reloads']=equal(low,high)&&low.amount===3&&low.seeds===0;
  checks['harvested plot stays empty across rewind and reload']=!low.repeat&&!low.afterReload;
  const seeded=await boot(weather('clear'));
  seeded.odds(.1);
  assert(seeded.use('garden',seeded.R.byPk('garden',7111),'sow','s_carrot'));
  const other=seeded.copy(),seedLow=await takeCarrot(other,.01),seedHigh=await takeCarrot(other,.99);
  checks['different sowings can mature into different yields']=equal(seedLow,seedHigh)&&
    seedLow.amount===2&&seedLow.seeds===1&&!seedLow.repeat&&!seedLow.afterReload;
  const legacy=JSON.parse(growing);
  legacy.econ.farm[1]={crop:'carrot',t0:START,water:0};
  const oldLow=await takeCarrot(JSON.stringify(legacy),.01),oldHigh=await takeCarrot(JSON.stringify(legacy),.99);
  checks['old sowing cannot reroll on reload']=equal(oldLow,oldHigh)&&!oldLow.repeat&&!oldLow.afterReload;
  const orchard=await boot(weather('clear'));
  orchard.at(START+4*HOUR);
  orchard.V.learn('grafting'); // 学会之前，旧时段内的桃已经成熟。
  const initial=orchard.C.count('peach');
  assert(orchard.use('orchard',orchard.peach,'fruit'));
  const oldPeaches=orchard.C.count('peach')-initial;
  orchard.online(4*HOUR);
  assert(orchard.use('orchard',orchard.peach,'fruit'));
  const newPeaches=orchard.C.count('peach')-initial-oldPeaches;
  checks['grafting applies to next fruit set']=oldPeaches===2&&newPeaches===3;
  const oldGrade=orchard.C.plotInfo(0).yieldK;
  orchard.V.compost();orchard.V.learn('almanac');
  checks['ripe grade ignores later compost and learning']=orchard.V.soil(0)>1&&orchard.C.plotInfo(0).yieldK===oldGrade;
  const harvestLock={low,high,seedLow,seedHigh,oldLow,oldHigh,oldPeaches,newPeaches,oldGrade,newGrade:orchard.C.plotInfo(0).yieldK};
  const performanceRuns=[];
  if(process.argv.includes('--long')){
    // 曾有一次浮点误差令第 560 天的地物提前过期，连带改变多年后的随机事件。
    const decadeA=await boot(base),decadeB=await boot(base,START+3650*DAY);
    decadeA.settle();decadeA.online(3650*DAY,533*MIN);decadeB.settle();
    checks['ten years irregular ticks = one reload']=equal(year(decadeA),year(decadeB));
    checks['ten years harvested goods keep production dates']=equal(decadeA.V.st().batches,decadeB.V.st().batches);
    for(const days of [1,7,30,365,7300,18250]){
      const simulation=await boot(base,START+days*DAY);
      const t=performance.now();simulation.settle();
      const ms=performance.now()-t, state=simulation.X.st(),budget=waterAccount(simulation);
      performanceRuns.push({days,ms:round(ms),fish:Object.keys(state.fish).length,trees:state.grove.length,
        features:state.feat.length,saveBytes:Buffer.byteLength(simulation.copy()),waterError:budget.error});
      checks['long replay '+days]=Math.abs(state.days-days)<1e-6&&state.last===START+days*DAY&&
        Number.isFinite(state.gd)&&budget.error<1e-4;
    }
  }
  const further={harvestLock,recovery,water,snowBefore,snowAfter,fuel,sky,yearEnd,performanceRuns};
  return {hourly,daily,harvest,actionOrder,irrigation,greenhouse,lateWater,season,summerStart,rollback,further,checks};
}
module.exports={boot};
if(require.main===module)report().then(result=>{
  const failed=Object.keys(result.checks).filter(k=>!result.checks[k]);
  if(process.argv.includes('--json'))console.log(JSON.stringify(result,null,2));
  else{
    const {hourly,daily,harvest,actionOrder,irrigation,greenhouse,lateWater,season,summerStart,rollback}=result;
    console.log('B8-07   2026-07-10 08:00   Asia/Shanghai   1 resident   1 L');
    console.log('1h');console.table(hourly);
    console.log('24h');console.table(Object.fromEntries(Object.entries(daily).flatMap(([k,both])=>
      Object.entries(both).map(([name,v])=>[k+' '+name,v]))));
    console.log('Harvest');console.table(harvest);
    console.log('1h offline, watering');console.table(Object.fromEntries(Object.entries(actionOrder).map(([k,v])=>
      [k,{beforeL:v.before.tank,watered:v.success,afterL:v.after.tank}])));
    console.log('Manual watering');console.table(Object.fromEntries(Object.entries(irrigation).map(([k,v])=>
      [k,{litres:v.litres,watered:v.watered,plotK:v.after.plotK}])));
    console.log({greenhouse,lateWater:[lateWater.before.plotK,lateWater.after.plotK],season,summerStart,rollback});
    if(result.further.performanceRuns.length)console.table(result.further.performanceRuns);
    console.log('Unmet checks ('+failed.length+'/'+Object.keys(result.checks).length+')',failed);
  }
  if(process.argv.includes('--strict')&&failed.length)process.exitCode=1;
}).catch(error=>{console.error(error);process.exitCode=1;});
