// node scripts/test-depth-eco.cjs [证据目录] [--full]。仅使用内存存档，不读写玩家资料。
'use strict';process.env.TZ='Asia/Shanghai';require('node:os').setPriority(16);
const assert=require('node:assert/strict'),{boot,hour,day}=require('./isolated-habitats.cjs');
const {audit,show,near}=require('./test-watershed.cjs');
const j=JSON.stringify,args=process.argv.slice(2),out=args.find(x=>!x.startsWith('--')),full=args.includes('--full');
const A=audit(),report={full,actions:[],audit:A.metric,success:false};
const ids=['canopy','wind','grotto','spill','meadow','fen','hearth','vortex'];
const order=[4,0,1,5,2,6,7],tiers=[2,3,5,3.5,1,4,6,7];
const numbers=['mineral','heat','fuel','ash','bed','wick','larvae','eddy','wet','flow','mist','cover','food','fauna','bloom','glow','shelter','silt','air','wind','channel','pollen','shoots','litter','humus'];
function examine(x){
  const {P,b}=x,D=P.DEPTH_ECO,before=j(x.S.home.depths);
  for(const [i,id] of ids.entries()){
    const r=D.read(id);
    assert.equal(j(r),j(D.read(i)));assert(r.ready&&!r.pending&&r.line);
    assert.equal(r.tier,tiers[i]);assert.equal(r.actions.length,i===3?0:3);for(const a of r.actions)assert(a.verb&&a.label&&a.can===!a.why);
    for(const key of numbers)assert(r[key]>=0&&r[key]<=1,id+'/'+key+' '+r[key]);
    r.actions.length=0;r.air=6;assert(D.read(i).actions.length===(i===3?0:3)&&D.read(i).air<=1);
  }
  assert.equal(j(x.S.home.depths),before);A.check(P,b);
}
async function main(){
  const x=await boot(),{P,b,S}=x,D=P.DEPTH_ECO,raw=x.copy(),at=x.at();
  const base=()=>boot({raw,at}),sample=y=>y.S.home.depths.layers;
  examine(x);assert.equal(D.read('not-a-layer'),null);
  assert(!D.act('grotto','sow').ok);
  const variation=await boot({seed:.275});assert.notEqual(j(sample(x)),j(sample(variation)));
  const restore=async y=>boot({raw:y.copy(),at:y.at()});
  const old=JSON.parse(raw),former=old.econ.metro.watershed.sites.home;
  const stock=D.balance(former);delete former.depths;
  former.aquifer+=stock.water;former.fallen+=stock.nutrients;former.bank+=stock.sediment;
  const upgraded=await boot({raw:j(old),at});examine(upgraded);
  const loaded=await restore(upgraded);assert.equal(j(loaded.b),j(upgraded.b));report.legacy=true;
  // 将一份活档移回仅有前三个内部编号的版本，其余四层库存逐项还给主岛。
  const old3=JSON.parse(raw),past=old3.econ.metro.watershed.sites.home,prior=sample(x).slice(0,3);
  past.depths={v:1,slot:past.depths.slot,layers:prior};
  const remain=D.balance(past);
  past.aquifer+=stock.water-remain.water;past.fallen+=stock.nutrients-remain.nutrients;
  past.bank+=stock.sediment-remain.sediment;
  const v2=await boot({raw:j(old3),at});examine(v2);
  assert.equal(j(sample(v2).slice(0,3)),j(prior),'旧层被重置');
  assert.equal(j((await restore(v2)).b),j(v2.b),'重复移交旧库存');
  assert.equal(j(D.flowOrder),j(order));assert.equal(j(D.order),j([4,0,1,3,5,2,6,7]));assert(!D.act('spill','vent').ok);report.migration=true;
  const empty=JSON.parse(raw),zero=empty.econ.metro.watershed.sites.home;
  delete zero.depths;for(const key of ['aquifer','fallen','bank','mud'])zero[key]=0;
  // 输入是故意断水的老档，不拿改写后的试验基准验证守恒。
  const dry=await boot({raw:j(empty),at});
  for(const i of order){
    const q=dry.P.DEPTH_ECO.read(i);assert(!q.wet&&!q.cover&&!q.fauna&&!q.food&&!q.glow);
    for(const a of q.actions)assert(!a.can&&!dry.P.DEPTH_ECO.act(i,a.verb).ok);
  }
  const direct={rill:'bar',sow:'sprout',brushwood:'sticks',vent:'bar',pollen:'dust',weave:'sticks',
    sluice:'bar',mulch:'soil',shelve:'rim',ridge:'rim',brush:'sprout',rot:'soil',
    reeds:'sticks',wick:'pad',hatch:'brood',crust:'bar',fire:'sticks',ash:'ash',seep:'bar',skim:'dust',shoal:'rim'};
  for(const i of order)for(const {verb} of D.read(i).actions){
    const y=await base(),e=y.P.DEPTH_ECO;
    const z=await base(),op=sample(y),oq=sample(z),key=direct[verb],original=op[i][key];
    const result=e.act(i,verb);assert(result.ok&&result.amount>0,verb+' '+result.line);
    assert.notEqual(op[i][key],original);examine(y);
    const delta=op[i][key]-original;
    if(verb==='rill'){
      for(const k of order)near(op[k].water,oq[k].water);
      const rows=[];
      for(let count=1;count<=7;count++){
        y.advance(hour);z.advance(hour);examine(y);
        const diff=order.map(k=>op[k].water-oq[k].water).concat(y.S.home.run-z.S.home.run,y.S.metro.into-z.S.metro.into);
        rows.push(diff);report.delay=rows;
        assert.equal(diff[0],0,'上游水被下游倒改');
        // 每小时只跨一处物理边界，过渡岩阶不能凭空产生一级延迟。
        const first=1+count;
        assert(diff[first]>0,'水没走到第 '+first+' 道边界 '+j(diff));
        for(let k=first+1;k<diff.length;k++)assert(Math.abs(diff[k])<Number.EPSILON,'水提前越过岩坎');
      }
    }else{
      y.advance(hour);z.advance(hour);
      if(verb==='pollen')assert(op[5].leaf>oq[5].leaf&&op[1].dust<result.amount,'余粉没有落进云沼台');
      if(verb==='vent')assert(op[1].wind>oq[1].wind&&op[1].heat>oq[1].heat,'风口没带来暖风');
      if(verb==='sluice')assert(op[6].water>oq[6].water&&op[2].water<oq[2].water);
      if(verb==='shelve')assert(op[2].air>oq[2].air&&op[2].water>oq[2].water);
      if(verb==='mulch')assert(op[2].plant>oq[2].plant);
      if(verb==='sow')assert(op[0].plant>oq[0].plant&&op[0].fruit<oq[0].fruit);
      if(verb==='ridge')assert(op[i].rim>oq[i].rim&&op[i].plant>oq[i].plant&&op[0].water<oq[0].water,'坡地浅畦没留住水');
      if(verb==='brush')assert(op[i].plant>oq[i].plant&&op[i].fruit>oq[i].fruit);
      if(verb==='rot')assert(op[i].soil>oq[i].soil&&op[0].soil>oq[0].soil);
      if(verb==='wick')assert(op[i].pad>oq[i].pad&&op[i].water<oq[i].water&&op[i].mist>oq[i].mist&&op[i].heat<oq[i].heat);
      if(verb==='hatch')assert(op[i].animals>oq[i].animals&&op[i].brood<oq[i].brood);
      if(verb==='crust')assert(op[i].heat>oq[i].heat&&op[7].water>oq[7].water);
      if(verb==='fire')assert(op[i].kiln>oq[i].kiln&&op[i].ash>oq[i].ash&&op[i].rim>oq[i].rim);
      if(verb==='ash')assert(op[i].soil>oq[i].soil&&op[7].soil>oq[7].soil);
      if(verb==='seep')assert(op[i].eddy>oq[i].eddy&&op[i].heat<oq[i].heat&&y.S.home.run>z.S.home.run);
      if(verb==='skim')assert(op[i].dust>oq[i].dust&&y.S.home.cargo>z.S.home.cargo);
      if(verb==='shoal')assert(op[i].eddy<oq[i].eddy&&op[i].water>oq[i].water);
      if(verb==='reeds')assert(op[i].sticks>oq[i].sticks&&op[i].pad>oq[i].pad&&op[i].water+op[i].pad>oq[i].water+oq[i].pad);
      if(verb==='weave'||verb==='brushwood')assert(op[i].sticks>oq[i].sticks&&op[i].water>oq[i].water);
    }
    let again=0;
    while(e.act(i,verb).ok){again++;assert(again<24,'无限转移 '+verb);}
    const stop=j(y.b);assert(!e.act(i,verb).ok);assert.equal(j(y.b),stop);
    const replay=await restore(y);assert.equal(j(y.b),j(replay.b),'重载重复操作 '+verb);
    examine(y);report.actions.push({verb,amount:result.amount,key,delta,again,after:e.read(i).line});
  }
  const compare=await base(),skip=await base(),period=full?42:5;
  // 同一台机器上跨小时、穿插存档、一步补齐、时钟回拨，物理库存均应相同。
  for(let t=0;t<period*96;t++)compare.advance(hour/4);
  skip.advance(period*day);
  assert.equal(j(skip.b),j(compare.b),'短步与离线被动推进不一致');examine(skip);
  const back=await restore(skip);back.advance(-2*day);back.advance(2*day);
  assert.equal(j(skip.b),j(back.b),'回拨重复更新了流域');
  report.replay={days:period,quarters:period*96,bytes:Buffer.byteLength(j(skip.S.home.depths))};
  // 被冲开的沟会重新淤积。水位转低时，操作不会直接改写下层参数。
  const y=await base(),q=y.P.DEPTH_ECO;
  q.act('canopy','rill');q.act('wind','vent');q.act('grotto','sluice');
  for(let d=0;d<35;d++){y.advance(day);examine(y);}
  const barriers=[0,1,2].map(i=>sample(y)[i].bar);
  assert(barriers.every(x=>x>.016),'风口和水沟没有重新沉积');report.recovery=barriers;
  if(full){
    // 不到场和定期来访走同一只时钟。所有动词必须能在首季之后自然再生，不能只在初次库存里存在。
    const wild=await base(),visit=await base(),season={},incidences={};
    for(const id of order)for(const {verb} of D.read(id).actions){
      season[verb]={days:0,yearTwo:0,longest:0,last:0};incidences[verb]=0;
    }
    for(let d=0;d<=730;d++){
      if(d){wild.advance(day);visit.advance(day);}
      for(const i of order){
        for(const choice of wild.P.DEPTH_ECO.read(i).actions){
          const record=season[choice.verb];
          if(choice.can){record.days++;record.last=d;if(d>365)record.yearTwo++;}
          else record.longest=Math.max(record.longest,d-record.last);
        }
        if(d%8===0)for(const a of visit.P.DEPTH_ECO.read(i).actions){
          if(visit.P.DEPTH_ECO.act(i,a.verb).ok&&d>365)incidences[a.verb]++;
        }
      }
      if(d%17===0){examine(wild);examine(visit);}
    }
    report.season=season;report.returned=incidences;
    for(const [k,v] of Object.entries(season)){
      assert(v.yearTwo>0,k+' 初季过后无法自然再生');
      assert(incidences[k]>0,k+' 第二年来访时始终不能使用');
    }
    assert.notEqual(j(sample(visit)),j(sample(wild)),'主动干预和自然生长相同');
  }
  const long=await base(),W=P.WATERSHED,land=long.b;
  const start=performance.now(),days=full?365*6:180;
  const counts=order.map(id=>({id,least:1,peak:0,dry:0,howl:0}));
  for(let i=0;i<days;i++){
    const drought=i%120<45,storm=i%120>=45&&i%120<58;
    const sky={kind:drought?'clear':storm?'storm':'rain',temp:drought?39:21,wind:drought?2.86:.32};
    for(let j=0;j<96;j++){
      const next=land.slot+1;
      W.advance(land,next,sky,'summer',new Date(next*hour/4).getHours());
    }
    examine(long);
    for(const m of counts){
      const s=long.P.DEPTH_ECO.read(m.id);
      m.least=Math.min(m.least,s.wet);m.peak=Math.max(m.peak,s.wet);
      if(s.wet<.21)m.dry++;if(s.wind>.664)m.howl++;
    }
  }
  assert(counts.every(m=>m.peak-m.least>.47),'深层对旱涝没有响应');
  report.extremes={days,counts,elapsed:performance.now()-start};report.success=true;
}
main().catch(e=>{report.error=String(e.stack).slice(0,1153);console.error(report.error);process.exitCode=1;})
 .finally(()=>{show(out,'depth-eco',report);console.log(j(report).slice(-850));});
