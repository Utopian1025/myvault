// node scripts/test-living-world.cjs <证据目录> [--full]
// 隔离、本地、无图形。用正式存读档、时间、居民、生产、渔获与地形代码，不读真实玩家数据。
// --full 将各生产季和离线追时扩展到十二年。水资源守恒及干预实验另见 test-watershed.cjs。
'use strict';
process.env.TZ='Asia/Shanghai';
const os=require('node:os'),assert=require('node:assert/strict');
const {boot,start,day,hour}=require('./isolated-habitats.cjs');
const {audit,show,obs,near,tick}=require('./test-watershed.cjs');
const {ground}=require('./survey-fisheries.cjs');
os.setPriority(16);
const out=process.argv.slice(2).find(x=>!x.startsWith('--')),full=process.argv.includes('--full');
const {metric,check}=audit(),report={full,audit:metric,success:false};
const {min,max,abs}=Math;
const verify=a=>{
  assert.equal(a.m.slot,a.b.slot);
  check(a.P,a.b);
  assert.equal(a.b.passes,Math.floor(a.b.slot/4)-Math.floor(a.b.born/4));
  const captured=a.m.port.counter.harvest;
  near(a.b.nutrients.landed,.014*captured.river+.006*captured.shrimp,'河鲜与虾笼');
  for(const [id,n] of Object.entries(a.m.pool))assert(Number.isFinite(n)&&n>=0,'库存透支 '+id+' '+n);
  for(const [id,n] of Object.entries(a.m.stock))assert(Number.isInteger(n)&&n>=0,'柜台透支 '+id+' '+n);
};
const encode=x=>JSON.stringify(x);
const match=(q,r,where)=>{
  if(encode(q)===encode(r))return;
  // 跳过仅由 JSON 丢弃的 undefined 属性。溯到具体的字段再报差异。
  const diff=(x,y,k)=>{
    if(x===y)return;
    if(!x||!y||typeof x!=='object'||typeof y!=='object')assert.equal(x,y,where+' '+k);
    for(const name of new Set([...Object.keys(x),...Object.keys(y)]))diff(x[name],y[name],k+'.'+name);
  };
  diff(q,r,'');
};
function pair(a,c,where){
  verify(a);verify(c);
  match(a.m,c.m,where+' 生态与居民');
  match(a.e.bag,c.e.bag,where+' 背包');
  match(a.e.dex,c.e.dex,where+' 图鉴');
}
async function isolation(raw){
  const stable=await boot({raw}),{P,b,m,e}=stable;
  const q=report.isolation={birth:b.seed,slot:b.slot,readOnly:0};
  const ref=encode(e);
  for(let j=0;j<8;j++)for(const [id,s] of Object.entries(b.sites)){
    assert.equal(P.BIOME.get(id),s);
    P.BIOME.supply(m);
    P.BIOME.exposure(id);
    P.env.weatherAt(start+j*day,id);
    P.FISHERY.reserve(id);
    P.BIOME.fishing(id,P.FISHDEX.BY.minnow);
    P.METRO.ecology.snapshot(m);
    q.readOnly++;
  }
  assert.equal(encode(e),ref,'读取改变世界');
  const old=JSON.parse(raw);
  delete old.econ.metro.watershed;
  const migrated=await boot({raw:encode(old),at:start,seed:.71463});
  const twin=await boot({raw:encode(old),at:start,seed:.21});
  pair(migrated,twin,'同一旧档的接入种子');
  const retained=JSON.parse(encode(migrated.m));
  delete retained.watershed;
  match(retained,old.econ.metro,'旧档接入保留原账');
  q.legacy=migrated.b.seed;
  const same=await boot(),other=await boot({seed:.875}),coast=await boot({raw,settings:{city:{lat:34.455,lon:135.352,name:'西岸'}}});
  pair(stable,same,'同条件开局');
  assert.notEqual(other.b.seed,b.seed);
  assert.equal(coast.b.seed,b.seed);
  match(coast.b.sites,b.sites,'更改地理位置不重抽已生长的地表');
  const forecast=a=>Array.from({length:48},(_,n)=>a.P.env.weatherAt(start+n*day/2));
  const baseline=forecast(stable);
  q.geography=Object.fromEntries([['seed',other],['city',coast]].map(([name,v])=>{
    const delta=forecast(v).filter((c,i)=>encode(c)!==encode(baseline[i])).length;
    assert(delta>0);
    return [name,{delta,seed:v.b.seed,total:baseline.length}];
  }));
  for(const a of [stable,same,other,coast])a.advance(14*day+tick);
  pair(stable,same,'同条件无人停留');
  for(const [k,a] of [['seed',other],['city',coast]]){
    q.geography[k].different=Object.keys(b.sites).filter(id=>a.S[id].pool!==b.sites[id].pool||a.S[id].green!==b.sites[id].green).length;
    assert(q.geography[k].different>0);
  }
  const checkpoint=encode(stable.m);
  stable.advance(-3*day);
  stable.resume(2*day);
  stable.advance(day);
  assert.equal(encode(stable.m),checkpoint,'回拨后重复生产');
  const restore=await boot({raw:stable.copy(),at:stable.at(),seed:.019});
  pair(restore,same,'存读后使用本档的出生种子');
  stable.P.worldTime.advance(NaN);
  stable.P.worldTime.advance(Infinity);
  assert.equal(encode(stable.m),checkpoint);
  q.unvisited=obs(stable.S.jungle,'root heat shoal spawn digest');
  q.metro=obs(stable.m.port.counter,'voyages repairs fetch cooked carried');
  assert(stable.S.jungle.spawn>0&&q.metro.cooked>0&&!stable.G.isle);
}
async function clock(raw){
  const block=await boot({raw}),short=await boot({raw}),queued=await boot({raw,queue:true});
  let disk=await boot({raw}),n=0,jobs=0;
  report.clock=[];
  const original=block.P.BIOME.step;
  let nested=0;
  block.P.BIOME.step=function(...args){
    if(++nested===1)block.P.worldTime.advance(block.at()+day,true);
    return original.apply(this,args);
  };
  for(const [steps,kind] of [[37,'storm'],[235,'snow'],[389,'clear'],[147,'rain'],[1175,'auto'],[1398,'auto']]){
    const span=steps*tick+512371;
    block.advance(span);
    let left=span;
    while(left>=1170110){short.play(1170110);left-=1170110;n++;}
    short.advance(left);
    disk=await boot({raw:disk.copy(),at:disk.at()+span});
    queued.resume(span);
    const pending=queued.P.METRO.pending();
    if(steps>queued.P.METRO.MAX_STEPS)assert(pending>0);
    // 切天气之前先在旧条件下核完。取消的旧回调即使后来被调度也不得再发货。
    for(const a of [block,short,disk,queued])a.weather(kind);
    jobs+=queued.jobs.length;
    while(queued.jobs.length)queued.jobs.shift()();
    assert(!queued.P.METRO.pending());
    for(const [id,a] of [['短步',short],['存读',disk],['追时',queued]])pair(block,a,id+' '+kind);
    report.clock.push({steps,kind,pending,slot:block.b.slot,passes:block.b.passes,left:block.b.sky.length});
  }
  assert.equal(nested,block.m.slot-block.b.born);
  assert(jobs>0&&n>500);
  report.schedule={jobs,nested,updates:n};
  const partial=await boot({raw,queue:true,at:block.at()}),overnight=await boot({raw,at:block.at()});
  const saved=partial.b.slot;
  assert(partial.P.METRO.pending()>0);
  const resumed=await boot({raw:partial.copy(),queue:true,at:partial.at()});
  assert(resumed.b.slot>saved);
  const cost=[];
  while(resumed.jobs.length){
    const before=resumed.b.slot,then=performance.now();
    resumed.jobs.shift()();
    cost.push(performance.now()-then);
    assert(resumed.b.slot-before<=resumed.P.METRO.MAX_STEPS);
  }
  pair(overnight,resumed,'追时中断后再启动');
  const abandoned=encode(partial.m);
  partial.G.save=structuredClone(resumed.G.save);
  while(partial.jobs.length)partial.jobs.shift()();
  assert.equal(encode(partial.m),abandoned);
  match(partial.G.save.econ.metro,resumed.m,'换档后撤销旧回调');
  cost.sort((a,b)=>a-b);
  report.schedule.slice={count:cost.length,max:cost.at(-1),p50:cost[cost.length>>1],p95:cost[Math.floor(.95*cost.length)]};
}
async function parcels(raw){
  const hands=await boot({raw}),alone=await boot({raw}),short=await boot({raw});
  const test=report.country={};
  function tend(a){
    const {P,S,e,b}=a,n=P.CIV.st().water;
    const fields=obs(S.garden,'root care');
    assert(a.work('farm','wheat','wheat'));
    assert(a.work('farm','wheat','bundle'));
    assert(a.work('orchard','fruit','fruit'));
    assert(a.work('orchard','fruit','layStraw'));
    assert(!a.work('orchard','fruit','layStraw'));
    assert.equal(e.bag.wheat,2);
    assert.equal(e.bag.apple,1);
    assert(!e.bag.fieldMulch);
    assert(a.work('garden','plot','sow','s_carrot'));
    assert(a.work('garden','plot','water'));
    assert(a.work('garden','pump','pump'));
    assert(a.work('garden','pump','pump'));
    const previous=encode(b);
    assert(!a.work('garden','pump','pump'));
    assert.equal(encode(b),previous,'空操作重复领取');
    near(n-P.CIV.st().water,15,'灌溉耗水');
    near(S.garden.root-fields.root,1.02,'水量换算');
    near(b.water.given,1.02);
    near(b.nutrients.given,.34,'麦秸覆盖');
    near(b.nutrients.crop,.071*2*.69);
    near(S.orchard.care,.24,'覆盖维护');
    verify(a);
    return {harvest:b.nutrients.crop,given:b.nutrients.given,irrigation:b.water.given,spent:n-P.CIV.st().water,
      cover:S.orchard.care,inventory:{...e.bag}};
  }
  test.action=tend(hands);
  tend(short);
  assert.equal(alone.S.orchard.care,0);
  const original=hands.copy();
  hands.advance(8*day+13*tick);
  alone.advance(8*day+13*tick);
  for(let i=0;i<8*96+13;i++)short.play(tick);
  short.advance(0);
  const saved=await boot({raw:original,at:start+38*tick});
  const restored=await boot({raw:saved.copy(),at:hands.at()});
  pair(hands,short,'田园短步');
  pair(hands,restored,'田园中途存读');
  function state(a){
    const list={};
    for(const [id,kind] of [['orchard','fruit'],['farm','wheat'],['garden','plot']]){
      const site=a.P.COUNTRY.sites(id).find(q=>q.kind===kind);
      list[id]=obs(a.P.COUNTRY.state(site),'k crop count stage water ripeSeason');
    }
    return list;
  }
  const ref=state(hands);
  test.zip=[hands,short,restored].map(a=>{
    match(ref,state(a),'真实可采量与成熟度');
    const c=a.e.country.cycles;
    const crop=a.e.farm[0];
    return {ripeAt:crop.ripeAt,deltaMs:crop.ripeAt-hands.e.farm[0].ripeAt,
      stored:Object.fromEntries(Object.entries(c).map(([k,v])=>[k,obs(v,'g through count ripeSeason')]))};
  });
  assert(test.zip.every(q=>abs(q.deltaMs)<1),'菜畦成熟时差超过毫秒');
  test.ready=ref;
  test.results=[hands,alone].map(a=>({
    orchard:obs(a.S.orchard,'care cover fruit visits digest fallen returned'),
    garden:obs(a.S.garden,'root cover digest'),
    farm:obs(a.S.farm,'green harvest fallen'),
    next:a.P.BIOME.supply(a.m)
  }));
  assert(test.results[0].next.fruit>test.results[1].next.fruit);
  assert(test.results[0].orchard.returned>test.results[1].orchard.returned);
  for(const a of [hands,short,restored]){
    assert(a.work('garden','plot','pick'));
    assert(!a.work('garden','plot','pick'));
    assert(a.work('orchard','fruit','fruit'));
  }
  pair(hands,short,'重复取用');
  pair(hands,restored,'重开取用');
  test.bag=hands.e.bag;
}
async function residents(raw){
  const village=await boot({raw}),paused=await boot({raw});
  const data=report.residents=[];
  const staff=(a,v)=>a.P.METRO.ecology.act(a.m,'netter',v);
  assert(staff(paused,'pause').ok);
  assert(!staff(paused,'pause').ok);
  const detail=a=>{
    verify(a);
    const {P,b,m,S}=a,staff=P.METRO.ecology.worker(m,'netter');
    return {slot:m.slot,paused:staff.paused,turns:staff.turns,
      harvest:obs(m.port.counter.harvest,'river shrimp orchard grain'),
      fishDinner:m.port.counter.fishDinner,catch:b.nutrients.landed,
      compost:b.nutrients.given,market:obs(m.grove,'picked spread used ripe'),stock:obs(m.pool,'river shrimp'),
      harbor:obs(S.metro,'shoal air digest bed settled'),beach:obs(S.beach,'shoal arrivals')};
  };
  for(const n of [1,5,9]){
    village.advance(n*day);paused.advance(n*day);
    data.push([detail(village),detail(paused)]);
  }
  const [here,there]=data.at(-1);
  assert(there.paused&&there.turns===0&&there.catch===0);
  assert(here.catch>0&&here.harbor.shoal<there.harbor.shoal&&here.fishDinner>there.fishDinner);
  assert(here.beach.shoal!==there.beach.shoal,'休渔差异没有沿海扩散');
  assert(here.market.picked&&here.market.spread&&here.compost&&here.harvest.orchard&&here.harvest.grain);
  assert(staff(paused,'resume').ok);
  const restore=await boot({raw:paused.copy(),at:paused.at()});
  assert(!staff(restore,'resume').ok);
  paused.advance(3*day);restore.advance(3*day);village.advance(3*day);
  pair(paused,restore,'渔夫复工');
  data.push([detail(village),detail(paused)]);
  assert(data.at(-1)[1].catch>0);
}
async function fishing(raw){
  const terrain=ground();
  async function open(data=raw,at=start){
    const a=await boot({raw:data,at});
    Object.assign(a.P,{CITY:terrain.CITY,DEST:terrain.DEST});
    return a;
  }
  const keep=await open(),free=await open(),quiet=await open();
  const oasis={scene:'desert',kind:'lake',u:15.05,v:18.19,firstPerson:true};
  const quota=a=>{
    const {P,b,S,e}=a,q=S.desert;
    const h=P.FISHERY.place(oasis.scene,oasis),f=P.FISHDEX.BY.medaka;
    const stock=P.BIOME.fishing(oasis.scene,f,h);
    return {kept:q.kept,freed:q.freed,removed:b.nutrients.angler,live:e.bag.bait_minnow||0,tank:e.tank?.length||0,fresh:e.bag.fish_fresh||0,shoal:q.shoal,fry:q.fry,
      pressure:q.species.medaka||0,alarm:q.spooked?.medaka||0,remaining:stock.remaining,closed:stock.closed};
  };
  const count=report.fishing={days:[],rest:[],tries:0,misses:0,naturalRelease:0};
  const cast=(a,letGo)=>{
    const A=a.P.ANGLING,line=A.start(oasis,null,0);
    count.tries++;
    if(!line){count.misses++;return;}
    assert.equal(line.sp.id,'medaka');
    const y=a.S.desert.shoal,before=a.b.nutrients.angler;
    const fish=A.reel(Object.assign(line,{ph:'bite',biteEnd:200,letGo}),null,100);
    assert(fish&&line.receipt&&fish._size===line.body.cm&&fish._size<=5);
    assert(!A.reel(line,null,100));
    if(letGo)assert(fish.release);
    if(!letGo&&fish.release){
      if(line.receipt.reward.includes('鱼缸已满'))count.full=(count.full||0)+1;
      else count.naturalRelease++;
    }
    const price=fish.release?0:.042+.000195*min(105,fish._size)**1.76;
    near(y-a.S.desert.shoal,price);
    near(a.b.nutrients.angler-before,price);
  };
  for(let d=0;d<24;d++){
    for(let i=0;i<8;i++){cast(keep,false);cast(free,true);}
    const [k,f,u]=[keep,free,quiet].map(quota);
    assert.equal(f.shoal,u.shoal);
    assert.equal(f.removed,0);
    assert.equal(f.live,0);
    assert(!free.e.tank?.length);
    assert.equal(k.live,0,'青鳉不能再作为活麦穗鱼进桶');
    assert.equal(k.fresh,0,'观赏鱼不多出鲜鱼');
    assert.equal(k.tank,k.kept);
    assert(k.tank<=6&&keep.e.tankOrigins?.length===k.tank);
    assert(keep.e.tankOrigins.every(x=>x.site==='desert'&&x.id==='medaka'));
    assert.equal(k.kept+k.freed,keep.e.dex.medaka.n);
    assert.equal(f.freed,free.e.dex.medaka.n);
    if(d===0)assert(k.kept>0&&k.closed&&!u.closed);
    count.days.push({d,keep:k,free:f,quiet:u});
    for(const a of [keep,free,quiet]){verify(a);a.advance(day);}
  }
  assert(count.misses>0&&count.naturalRelease>0);
  const restart=await open(keep.copy(),keep.at());
  pair(keep,restart,'反复作业后重开');
  const first=quota(keep);
  for(const d of [1,6,21,31,90]){
    for(const a of [keep,free,quiet,restart])a.advance(d*day);
    pair(keep,restart,'栖息地修复');
    const [k,f,u]=[keep,free,quiet].map(quota);
    count.rest.push({d:(keep.at()-start)/day-24,keep:k,free:f,quiet:u});
    assert.equal(f.shoal,u.shoal);
    assert.equal(k.kept,first.kept);
    if(d===1)assert(k.pressure>first.pressure*.7&&k.alarm<.12,'惊动消退不等于压力已消');
  }
  assert(quota(keep).pressure<first.pressure*.25);
  assert(!quota(keep).closed);
  // 海岸与港镇。用实测水深选取能活动的青花鲭，以真实体长和本刻可用性做高频收竿对照。
  const bay=await open(),released=await open(),plain=await open();
  const {P}=bay,sp=P.FISHDEX.BY.mackerel;
  let point;
  for(let y=0;y<49&&!point;y++)for(let x=0;x<49;x++){
    const p={u:x+.5,v:y+.5,scene:'metro',kind:'sea',firstPerson:true};
    const h=P.FISHERY.place('metro',p);
    if(h.depth>=5&&P.FISHERY.room(h,sp)>25){point=p;break;}
  }
  assert(point);
  const harbor=a=>({kept:a.S.metro.kept,freed:a.S.metro.freed,fresh:a.e.bag.fish_fresh||0,
    tide:a.S.metro.arrivals,shoal:a.S.metro.shoal,coast:a.S.beach.shoal,
    catch:a.b.nutrients.landed,angler:a.b.nutrients.angler,dinner:a.m.port.counter.fishDinner});
  const results=report.bay={point,days:[]};
  const atSea=(a,letGo)=>{
    const {ANGLING:A,FISHDEX:D}=a.P,sp=D.BY.mackerel;
    const line={...point,sp,letGo,ph:'bite',t0:0,biteEnd:120};
    const available=D.available(sp,line),before=harbor(a);
    if(available)line.body=D.individual(sp,line);
    const fish=A.reel(line,null,90);
    if(!available){
      assert(!fish&&!line.receipt);match(before,harbor(a),'无鱼不得获利');
      return;
    }
    assert(fish&&line.receipt&&fish._size===line.body.cm);
    if(letGo)assert(fish.release);
    const price=fish.release?0:.042+.000195*min(105,fish._size)**1.76;
    near(before.shoal-a.S.metro.shoal,price);
    near(a.b.nutrients.angler-before.angler,price);
    assert.equal((a.e.bag.fish_fresh||0)-before.fresh,fish.release?0:1);
  };
  for(let d=0;d<21;d++){
    for(let i=0;i<6;i++){atSea(bay,false);atSea(released,true);}
    for(const a of [bay,released,plain]){verify(a);a.advance(day);}
    const [k,f,u]=[bay,released,plain].map(harbor);
    assert.equal(f.shoal,u.shoal);assert.equal(f.catch,u.catch);
    assert.equal(f.fresh,0);assert.equal(f.angler,0);
    if(d===0)assert(k.shoal<u.shoal&&k.coast!==u.coast);
    results.days.push({d:d+1,keep:k,free:f,quiet:u});
  }
  assert(harbor(bay).angler>0&&harbor(bay).tide!==harbor(plain).tide);
}
async function longRun(raw){
  const duration=(full?12*365:60)*day;
  const coarse=await boot({raw}),daily=await boot({raw,queue:true});
  const data=report.longRun={days:duration/day,checkpoints:[]};
  const now=performance.now();
  const block=full?365:30;
  for(let d=1;d<=duration/day/block;d++){
    const t=performance.now();
    coarse.advance(block*day);
    verify(coarse);
    const {b,m,S}=coarse,pre=encode(m);
    const checkPoint={day:d*block,cost:performance.now()-t,saveBytes:Buffer.byteLength(coarse.copy(),'utf8'),
      counts:obs(m.port.counter,'fishDinner cooked fetch boxes repairs voyages litter'),
      harvest:obs(m.port.counter.harvest,'grain seed river shrimp fruit orchard herd'),
      soil:obs(S.garden,'earth fallen fungi digest returned'),
      harbor:obs(S.metro,'shoal fry air flow bed arrivals'),
      ice:obs(S.antarctic,'shoal roe fry spawn air'),nutrients:{...b.nutrients}};
    data.checkpoints.push(checkPoint);
    if(d===1||d===duration/day/block){
      const reload=await boot({raw:coarse.copy(),at:coarse.at()});
      assert.equal(encode(reload.m),pre);
      pair(coarse,reload,'跨年后的再次启动');
    }
    console.log('settled',d*block,checkPoint.counts.voyages,checkPoint.saveBytes);
  }
  data.blocksMs=performance.now()-now;
  const begin=performance.now();
  daily.resume(duration);
  const after=performance.now();
  data.pending=daily.P.METRO.pending();
  const slices=[after-begin];
  while(daily.jobs.length){
    const s=daily.m.slot,then=performance.now();
    daily.jobs.shift()();
    const elapsed=performance.now()-then;
    assert(daily.m.slot>s&&daily.m.slot-s<=daily.P.METRO.MAX_STEPS,'追时未前进或单帧超步');
    slices.push(elapsed);
  }
  assert.equal(daily.P.METRO.pending(),0);
  pair(coarse,daily,'跨年整段与逐日队列');
  const head=data.checkpoints[0],tail=data.checkpoints.at(-1);
  assert(tail.harvest.river>head.harvest.river&&tail.harvest.grain>head.harvest.grain);
  assert(tail.counts.cooked>head.counts.cooked&&tail.counts.repairs>head.counts.repairs);
  assert(tail.ice.spawn>head.ice.spawn&&tail.ice.fry>0);
  data.splitMs=performance.now()-begin;
  data.initialMs=slices[0];
  const costs=slices.slice(1).sort((a,b)=>a-b);
  data.queue={slices:slices.length,max:costs.at(-1),p50:costs[costs.length>>1],p95:costs[Math.floor(.95*costs.length)]};
}
(async()=>{
  const now=performance.now();
  try{
    const raw=(await boot()).copy();
    await isolation(raw);
    await clock(raw);
    await parcels(raw);
    await residents(raw);
    await fishing(raw);
    await longRun(raw);
    report.success=true;
  }finally{
    report.elapsed=performance.now()-now;
    show(out,'living-world',report);
  }
})().catch(err=>{console.error(err);process.exitCode=1;});
