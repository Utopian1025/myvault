// node scripts/test-dew-keeper.cjs [证据目录] [--full]
// 正式流域、世界时钟与隔离存档。无浏览器，不读个人资料。
// --full 逐日和分批对照两个完整年。数十年鱼群与人口压力另见 test-living-world。
'use strict';
process.env.TZ='Asia/Shanghai';
require('node:os').setPriority(16);
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {boot,hour,day,start}=require('./isolated-habitats.cjs');
const tick=hour/4,out=process.argv[2]?.startsWith('--')?null:process.argv[2];
const full=process.argv.includes('--full'),span=full?730:43;
const report={isolated:[],scenarios:{},attempts:[],clock:{},conservation:{checks:0,keeper:0,basin:0}};
const j=JSON.stringify,small=n=>+n.toFixed(7),close=(a,b,m)=>assert(Number.isFinite(a-b)&&Math.abs(a-b)<1e-9,m+' '+a+' != '+b);
function audit(P,b){
  const W=P.WATERSHED,K=P.DEW_KEEPER,s=b.sites.home,k=s.dew,t=report.conservation;
  t.checks++;
  for(const [id,site] of Object.entries(b.sites))if(id!=='home')assert(!site.dew);
  for(const key of ['spring','springLeft','mist','net','jar','use','care','intercepted','escaped','ground','condensed','overflow','drank','guest','watered']){
    const x=k[key];assert(Number.isFinite(x)&&x>=0,key+' 负值或无效 '+x+'，刻钟 '+b.slot);
  }
  assert(k.springLeft<=k.jar+1e-12&&k.springLeft<=k.spring&&k.spring<=2*K.CUP);
  assert(k.net<=K.NET+1e-12&&k.jar<=K.JAR&&k.mist<=K.MIST+1e-12&&k.care<=1);
  assert(k.condensed<=k.intercepted+1e-12);
  assert(k.guest<=k.drank&&s.root<=41&&s.pool>=0&&s.aquifer>=0);
  const stock=k.mist+k.net+k.jar+k.use;
  close(K.stored(s),stock,'小屋存量');
  const residual=k.spring+k.intercepted-k.escaped-k.ground-stock;
  t.keeper=Math.max(t.keeper,Math.abs(residual));close(residual,0,'集雾网去向');
  const under=W.balance(b);
  t.basin=Math.max(t.basin,Math.abs(under.water));
  assert(Math.abs(under.water)<1e-8+b.water.rain*5e-11,'全流域水量差 '+under.water);
  assert(Math.abs(under.sediment)<1e-7&&Math.abs(under.nutrients)<1e-7);
}
function checkView(a){
  const {P,b,S}=a,K=P.DEW_KEEPER;
  const before=j(b),v=K.read(),s=S.home.dew;
  assert.equal(j(b),before,'只读观察扣了水');
  assert.equal(v.action,s.action);assert.equal(v.away,v.action==='away');
  const h=new Date(s.slot*tick).getHours();
  assert.equal(v.asleep,v.action==='rest'&&(h<5||h>=21));
  assert.equal(v.spot,{rest:'bed',away:'path',wring:'net',draw:'jar',tend:'bedside'}[v.action]);
  assert.equal(v.cups,Math.floor(s.jar/K.CUP));
  assert(v.slotProgress>=0&&v.slotProgress<=1&&v.seedlings>=0&&v.seedlings<=1);
  assert(v.since<=v.slot*tick&&v.until>v.slot*tick&&v.previous);
  assert(v.sourceLine&&v.line&&v.line.length<40);
  return v;
}
async function player(){
  const original=await boot(),{P,S,b}=original,W=P.WATERSHED,K=P.DEW_KEEPER;
  const cup=K.CUP,s=S.home,k=s.dew,initial=checkView(original);
  const raw=original.copy();
  assert.equal(initial.cups,2);assert.equal(initial.source,'spring');assert.match(initial.sourceLine,/山泉/);
  close(initial.slotProgress,2/60,'首档时刻');
  // 相同种子、未接小屋的一份控制，证明初始水在地下水账上真实扣除了。
  const install=K.settle;
  let blank;
  try{K.settle=()=>{};blank=W.create(b.seed,b.born);}
  finally{K.settle=install;}
  close(blank.sites.home.aquifer-s.aquifer,2*cup,'泉水来源');
  close(blank.water.start,b.water.start,'入住不增加初始水量');
  for(let i=0;i<100;i++)assert.equal(j(K.read()),j(initial));
  const before=j(b);
  assert(!K.act('ghost').ok);assert.equal(j(b),before);
  const serve=K.act('sip');
  assert(serve.ok&&serve.amount===cup&&/山泉/.test(serve.line));assert.equal(k.use,cup);
  const roots=s.root;
  const water=K.act('water');
  assert(water.ok&&water.amount===cup);
  close(s.root-roots,cup,'浇水进根层');assert.equal(k.watered,cup);
  assert.equal(checkView(original).cups,0);
  for(const op of ['wring','water','sip']){
    const snapshot=j(b),q=K.act(op);
    assert(!q.ok&&q.line&&q.amount===0);assert.equal(j(b),snapshot);
  }
  const empty=original.copy(),back=await boot({raw:empty,at:original.at()});
  assert.equal(j(back.b),j(b));assert(!back.P.DEW_KEEPER.act('sip').ok);
  const stock=j(b),elapsed=3*hour;original.advance(-elapsed);
  assert.equal(j(b),stock);assert(!K.act('sip').ok);original.advance(elapsed);
  assert.equal(j(b),stock);audit(P,b);
  original.advance(3*hour);
  assert(k.use<cup&&k.ground>cup,'取用后的水没有回到土壤');
  audit(P,b);
  // 没有该模块的开发档先还原旧地下水存量，补算一次后再开，不能反复打来两杯。
  const old=JSON.parse(raw),home=old.econ.metro.watershed.sites.home;
  home.aquifer+=home.dew.spring;delete home.dew;
  const loaded=await boot({raw:j(old),at:start+hour});
  assert(loaded.S.home.dew.spring===2*cup);audit(loaded.P,loaded.b);
  const reopened=await boot({raw:loaded.copy(),at:start+hour});
  assert.equal(j(loaded.b),j(reopened.b));audit(reopened.P,reopened.b);
  report.attempts.push({source:initial.source,consumed:k.drank,watered:k.watered,restoredEmpty:true,legacy:true});
}

function drySource(K){
  // 同时有雾和其他地区的大量蒸发。此地没有水就不能结露，也不能从其它岛扣。
  for(const aquifer of [0,K.CUP*.27]){
    const s={aquifer,heat:16,shade:.51,cover:.6,root:0,pool:0},b={slot:0,water:{evap:348},sites:{home:s},sky:[{kind:'fog'}]};
    K.settle(s,0);
    for(let h=1;h<=96;h++){
      b.slot+=4;
      const c={T:h%24<8?6:19,wind:.2,rain:0,sun:.67,storm:false};
      K.step(b,s,c,1/24,h%24,0);
      const first=j(s);
      K.step(b,s,c,1/24,h%24,1);assert.equal(j(s),first,'同一小时重复结露');
    }
    close(b.water.evap,348,'不能借别处的雾水');
    close(s.dew.spring,aquifer,'泉眼干涸时的初始量');assert.equal(s.aquifer,0);
    close(K.stored(s),aquifer,'无湿气时的存量');assert.equal(s.dew.condensed,0);
    report.isolated.push({aquifer,jar:s.dew.jar,intercepted:s.dew.intercepted,turns:s.dew.turns});
  }
}
function climate(P,model){
  const W=P.WATERSHED,K=P.DEW_KEEPER;
  const step=K.step;
  K.step=(b,s,c,d,h,emitted)=>{
    const ledger=b.water.evap,used=s.dew.intercepted,received=K.stored(s)+s.root+s.pool;
    assert(s===b.sites.home&&Number.isFinite(emitted)&&emitted>=0);
    step(b,s,c,d,h,emitted);
    const delta=s.dew.intercepted-used;
    assert(delta>=-1e-12&&delta<=emitted+1e-12,'截留超过本时段真实蒸发量');
    close(s.root+s.pool+K.stored(s)+b.water.evap-ledger,received,'雾、缸、根、蒸发交换');
  };
  try{
    for(const kind of ['fog','clear','coolNight','storm','windy','snow','drizzle']){
      const b=W.create(model.seed,model.born),s=b.sites.home,k=s.dew,actions=new Set();
      let maxFill=0,departed=0,returns=0,ice=0;
      const t0=performance.now();
      for(let i=0;i<14*96;i++){
        const slot=b.slot+1,h=new Date(slot*tick).getHours(),cold=h<=7||h>=19;
        const current=kind==='coolNight'?'clear':kind;
        const weather={kind:current,temp:kind==='coolNight'?(cold?6:24):kind==='snow'?-5:17,
          wind:['windy','storm'].includes(kind)?3:0};
        const prev=k.action;
        W.advance(b,slot,weather,'spring',h);
        if(slot%4)continue;
        if(k.action!==prev){
          assert.equal(k.since,slot*tick);
          if(k.action==='away')departed++;
          if(prev==='away')returns++;
        }
        if(k.frozen)ice++;
        actions.add(k.action);maxFill=Math.max(maxFill,k.jar);
        audit(P,b);
      }
      const cost=performance.now()-t0,final={...k};
      assert.equal(k.turns,14*24);
      if(kind==='fog'){
        assert(k.overflow>0&&k.ground>=k.overflow+k.watered);
        assert.equal(maxFill,K.JAR);assert.equal(departed,0);
      }
      if(kind==='clear'){
        assert.equal(departed,14);assert.equal(returns,14);
        assert.equal(actions.size,5);
      }
      if(['windy','storm','snow'].includes(kind)){
        assert.equal(k.condensed,0);assert.equal(departed,0);
        if(kind==='snow'){
          assert.equal(ice,14*24);assert.equal(k.drank,0);
          const first=K.stored(s);
          for(let i=0;i<8;i++)W.advance(b,b.slot+1,{kind:'fog',temp:20,wind:0},'spring',9);
          assert(!k.frozen&&K.stored(s)>0&&first>0,'解冻后未恢复');
        }
      }
      report.scenarios[kind]={actions:[...actions],departed,returns,ice,ms:small(cost),
        ...Object.fromEntries(['intercepted','escaped','ground','condensed','overflow','drank','watered'].map(x=>[x,small(final[x])]))};
    }
  }finally{K.step=step;}
  const x=report.scenarios;
  assert(x.fog.condensed>x.coolNight.condensed&&x.coolNight.condensed>x.clear.condensed);
}
async function operation(){
  const settings={weather:'fog',seasonFix:'spring'};
  const a=await boot({settings}),{P,b,S}=a,K=P.DEW_KEEPER,k=S.home.dew;
  for(let i=0;i<12&&!K.read().canWring;i++)a.advance(hour);
  const v=checkView(a);assert(v.canWring);
  const before={jar:k.jar,net:k.net};
  const action=K.act('wring');
  assert(action.ok);
  assert.equal(k.net,0);
  close(k.jar-before.jar,before.net,'网布拧水只落一遍');
  assert.equal(K.read().source,'mixed');assert(!K.act('wring').ok);
  audit(P,b);
  const save=a.copy(),at=a.at(),again=await boot({raw:save,at});
  assert.equal(j(b),j(again.b));assert(!again.P.DEW_KEEPER.act('wring').ok);
  for(let i=0;i<72&&k.jar<K.JAR;i++)a.advance(hour);
  assert.equal(k.jar,K.JAR);
  a.advance(23*hour);
  assert(k.overflow>0);audit(P,b);
  // 初次开档离下个整点只有两个刻钟，不能当作一小时蒸发。
  const partial=await boot({at:start+2*tick,settings}),fullHour=await boot({settings});
  partial.advance(2*tick);fullHour.advance(hour);
  const half=partial.S.home.dew,whole=fullHour.S.home.dew;
  assert.equal(half.turns,1);assert.equal(whole.turns,1);
  assert(half.intercepted>0&&half.intercepted<whole.intercepted*.59);
  report.attempts.push({wrung:small(action.amount),overflow:small(k.overflow),mixed:true,firstHalf:small(half.intercepted),fullHour:small(whole.intercepted)});
}

async function calendar(){
  const init=await boot({at:start+2*tick});
  init.advance(tick);assert.equal(init.b.sky.length,1);
  const raw=init.copy(),at=init.at();
  const whole=await boot({raw,at}),short=await boot({raw,at}),queued=await boot({raw,at,queue:true});
  const stamp=performance.now();whole.advance(span*day);
  const ms=small(performance.now()-stamp);audit(whole.P,whole.b);
  const compare=a=>{
    assert.equal(j(whole.S.home.dew),j(a.S.home.dew),'居民用水与长期推进不一致');
    assert.equal(j(whole.b.water),j(a.b.water),'水量账面有差异');
    assert.equal(j(whole.b),j(a.b),'下游库存或气候未对齐');
    assert.equal(j(whole.P.DEW_KEEPER.read()),j(a.P.DEW_KEEPER.read()),'当日活动未对齐');
  };
  for(let i=0;i<span;i++){
    if(i<7)for(let j=0;j<96;j++)short.advance(tick);
    else short.advance(day);
    if(!(i%31))audit(short.P,short.b);
  }
  compare(short);
  queued.resume(span*day);
  assert(queued.P.METRO.pending()>0);
  // 多年离线刚打开，按键不能同步耗完队列，也不能拿过时的存量重复扣水。
  const queueCount=queued.P.METRO.pending(),old=j(queued.b),K=queued.P.DEW_KEEPER;
  const busy=checkView(queued);assert(busy.pending&&!busy.canDraw&&!busy.canWring&&!busy.canWater);
  for(const verb of ['wring','sip','water']){
    const r=K.act(verb);
    assert(!r.ok&&r.amount===0&&r.line===busy.line&&/稍后/.test(r.line));
    assert.equal(j(queued.b),old);assert.equal(queued.P.METRO.pending(),queueCount);
  }
  const half=await boot({raw:queued.copy(),at:queued.at(),queue:true});
  let slices=1,maxWait=0;
  for(const a of [queued,half]){
    while(a.jobs.length){
      const begin=performance.now();
      a.jobs.shift()();
      maxWait=Math.max(maxWait,performance.now()-begin);
      if(a===queued)slices++;
      audit(a.P,a.b);
    }
    compare(a);
  }
  const state=j(whole.b);
  whole.advance(-7*day);assert.equal(j(whole.b),state);
  whole.advance(7*day);assert.equal(j(whole.b),state);
  const k=queued.S.home.dew;
  assert.equal(k.turns,24*span);
  assert(k.condensed>k.spring&&k.drank>k.spring&&k.ground>k.spring);
  assert(j(k).length<1250,'小屋存档不能按日追加');
  report.clock={days:span,hours:k.turns,quarterSteps:span*96,queueSlices:slices,flushMs:ms,
    maxSliceMs:small(maxWait),bytes:Buffer.byteLength(j(k)),sample:checkView(whole),ledger:k};
}
async function run(){
  await player();
  const {P,b}=await boot();
  drySource(P.DEW_KEEPER);climate(P,b);await operation();
  if(typeof calendar==='function')await calendar();
  if(out){fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'dew-keeper.json'),j(report,null,2));}
  console.log('dew-keeper PASS',j(report.clock),j(report.conservation));
}
run().catch(e=>{console.error(e.stack);process.exitCode=1;});
