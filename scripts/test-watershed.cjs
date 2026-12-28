// node scripts/test-watershed.cjs <证据目录> [--full]
// 纯 CPU。隔离档里的正式地理、气候与自然调节，不读用户资料，不加载浏览器。
// --full 另用七个初始种子各推七年；居民和玩家另见 test-living-world.cjs。
'use strict';
process.env.TZ='Asia/Shanghai';
const os=require('node:os'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {boot,hour,day}=require('./isolated-habitats.cjs');
const tick=hour/4;
const {min,max,abs}=Math;
const obs=(s,keys)=>Object.fromEntries(keys.split(' ').map(k=>[k,s[k]]));
const near=(a,b,label='')=>assert.ok(Number.isFinite(a)&&abs(a-b)<=1e-8+max(abs(a),abs(b))*2e-12,label+' '+a+' ≠ '+b);
const inventory={
  water:'snow root aquifer pool run',
  nutrients:'earth fallen fungi green flowers fruit bees grazer hunter food siltFood weeds algae roe fry shoal cargo',
  sediment:'bank bed mud plume'
};
for(const k in inventory)inventory[k]=inventory[k].split(' ');
const depth={water:['water'],nutrients:'soil leaf plant fruit flower sprout animals sticks dust'.split(' '),
  sediment:'stone bar mud rim'.split(' ')};
function audit(){
  const metric={snapshots:0,sites:0,water:0,nutrients:0,sediment:0};
  function check(P,b){
    const W=P.WATERSHED,expected=W.balance(b);
    assert.equal(W.ids.length,22);
    assert.equal(Object.keys(b.sites).length,22);
    assert.equal(b.sky.length<=3,true);
    const stock={water:0,nutrients:0,sediment:0};
    for(const id of W.ids){
      const s=b.sites[id],a=W.atlas[id];
      for(const key in inventory){
        for(const k of inventory[key]){
          const x=s[k];
          if(!Number.isFinite(x)||x<0)throw Error(id+'.'+k+' 为 '+x+'，刻钟 '+b.slot);
          stock[key]+=x;
        }
      }
      if(s.depths){
        assert.equal(id,'home');
        assert.equal(s.depths.layers.length,8);
        assert.equal(s.depths.layers[3],null,'回流岩阶不单独存水');
        for(const i of [4,0,1,5,2,6,7]){
          const q=s.depths.layers[i];
          if(i===5){
            assert(q.pad>=0&&q.brood>=0&&Number.isFinite(q.pad+q.brood));
            stock.water+=q.pad;stock.nutrients+=q.brood;
          }
          if(i===6){assert(q.ash>=0&&Number.isFinite(q.ash));stock.nutrients+=q.ash;}
          for(const [name,values] of Object.entries(depth)){
            for(const k of values){
              assert(Number.isFinite(q[k])&&q[k]>=0,id+' 深层 '+k);
              stock[name]+=q[k];
            }
          }
        }
      }
      if(s.dew){
        assert.equal(id,'home');
        for(const k of ['mist','net','jar','use']){
          const amount=s.dew[k];
          if(!Number.isFinite(amount)||amount<0)throw Error('雾林水量异常 '+k+' '+amount);
          stock.water+=amount;
        }
      }
      for(const k of ['air','cover','care','bloom','forage']){
        if(!(s[k]>=0&&s[k]<=1))throw Error(id+'.'+k+' 超界 '+s[k]);
      }
      assert(s.history.length<=5&&s.history.every(x=>x.slot<=b.slot));
      assert(s.root<=41&&s.weeds<=max(17*a.pond*s.shelter,13.6*a.pond)+1e-7);
      assert(s.green<=a.capacity*max(.75,s.fertile)+1e-7);
      for(const key of ['species','pools','spooked']){
        if(s[key])for(const x of Object.values(s[key]))assert(Number.isFinite(x)&&x>=0);
      }
      metric.sites++;
    }
    // 再按每个实际库存项独立求和，不以正式 balance() 自证。
    const w=b.water,m=b.nutrients,k=b.sediment;
    const input={water:w.start+w.rain+w.springs+w.given,nutrients:m.start+m.dust+m.given,sediment:k.start+k.worn};
    const output={water:w.evap+w.sea+w.ice,nutrients:m.beyond+m.landed+m.crop+m.angler,sediment:k.beyond+k.kiln};
    for(const x of Object.keys(stock)){
      for(const value of Object.values(b[x]))assert(Number.isFinite(value)&&value>=0);
      const residual=abs(input[x]-output[x]-stock[x]);
      // 七年内每项累计百余万次小额加法。分账单次误差仍按 near 检查，
      // 总账另允许数值量级相关的舍入，绝对上限与 test-fisheries 一致为 1e-5。
      assert(residual<min(1e-5,1e-8+input[x]*5e-11),x+' 收支差额 '+residual+' 总流量 '+input[x]);
      near(expected[x],input[x]-output[x]-stock[x],x+' 两次求和');
      metric[x]=max(metric[x],residual);
    }
    metric.snapshots++;
    return stock;
  }
  return {metric,check};
}
const show=(out,name,report)=>{
  const data=JSON.stringify(report,(k,v)=>typeof v==='number'&&abs(v)>.0001?+v.toFixed(8):v,2);
  if(out){
    fs.mkdirSync(out,{recursive:true});
    fs.writeFileSync(path.join(out,name+'.json'),data+'\n');
  }
  console.log(name,report.success?'PASS':'FAIL',JSON.stringify(report.audit));
};
module.exports={audit,near,obs,show,tick};
if(require.main===module)main().catch(err=>{console.error(err);process.exitCode=1;});

async function main(){
  os.setPriority(16);
  const out=process.argv.slice(2).find(x=>!x.startsWith('--')),full=process.argv.includes('--full');
  const {check,metric}=audit(),report={audit:metric,full,success:false};
  const began=performance.now(),bundle=await boot(),{P,b}=bundle,W=P.WATERSHED;
  const sea=W.ids.filter(id=>W.atlas[id].shore);
  const copy=()=>structuredClone(b);
  const sky=(kind,temp=21,wind=0)=>({kind,temp,wind});
  const bright=sky('clear'),dryAir=sky('clear',36,3),storm=sky('storm',23,3);
  const mix=(t,i)=>i%288<96?sky('rain'):bright;
  function run(state,hours,weather=bright,before,after,season='summer'){
    for(let i=0;i<hours*4;i++){
      const next=state.slot+1,ms=next*tick,h=new Date(ms).getHours();
      if(next%4===0&&before)before(state);
      W.advance(state,next,typeof weather==='function'?weather(ms,i):weather,season,h);
      if(next%4===0){
        if(after)after(state);
        if(next%96===0||hours<=72)check(P,state);
      }
    }
    check(P,state);
    return state;
  }
  function withdraw(s,from,to,amount){
    const n=W.take(s,from,amount);
    s[to]+=n;near(n,amount,from+'→'+to);
    return n;
  }
  try{
    check(P,b);
    const data=report.geography={land:W.ids.length,sea,surveyed:{}};
    for(const [id,a] of Object.entries(P.BASINS.sites)){
      data.surveyed[id]=obs(a,'open area volume top capacity');
      near(W.atlas[id].pond,a.capacity,id);
      assert.equal(W.atlas[id].shore,a.open,id+' 与实测通海性不符');
    }
    assert.equal(Object.keys(data.surveyed).length,10);
    assert.deepStrictEqual(copy(),structuredClone(W.create(b.seed,b.born)));
    const other=W.create((b.seed+1234567)>>>0,b.born);
    assert(W.ids.every(id=>other.sites[id].seed!==b.sites[id].seed));
    const one=copy(),two=copy();
    for(let h=1;h<=3;h++){
      W.advance(one,one.slot+1,bright,'spring',9);
      const before=structuredClone(one);
      W.advance(one,one.slot,storm,'winter',4);
      W.advance(one,one.slot-12,storm,'winter',4);
      assert.deepStrictEqual(before,structuredClone(one));
      assert.equal(one.sky.length,h);
      assert.equal(one.passes,0);
    }
    W.advance(one,one.slot+1,bright,'spring',9);
    run(two,1,bright,null,null,'spring');
    assert.deepStrictEqual(one,two);
    assert.equal(two.sky.length,0);
    assert.equal(two.passes,1);
    // 从同档分出一股泥水。供给端实际扣减，按水量而非沿岸鱼群的即时反应判断前锋。
    const upstream=copy(),control=copy(),p=upstream.sites.farm;
    withdraw(p,'aquifer','run',7);
    withdraw(p,'earth','cargo',.61);
    withdraw(p,'bank','plume',.49);
    check(P,upstream);
    report.current=[];
    for(let i=1;i<=5;i++){
      run(upstream,1);run(control,1);
      const entry={h:i};
      for(const [j,id] of ['metro','beach','sea'].entries()){
        const q=upstream.sites[id],z=control.sites[id];
        entry[id]={water:q.into-z.into,sediment:q.mud-z.mud,nutrients:q.food-z.food};
        for(const delta of Object.values(entry[id])){
          if(i<=j)assert.equal(delta,0,id+' 过早收到支流');
          if(i===j+1)assert(delta>0,id+' 没有收到支流');
        }
      }
      assert.deepStrictEqual(upstream.sites.cave,control.sites.cave);
      report.current.push(entry);
    }
    const compare=(a,c,id,keys)=>[a.sites[id],c.sites[id]].map(x=>obs(x,keys));
    const ordinary=copy(),dry=copy(),wet=copy();
    report.seasons=[];
    const note=t=>{
      const sample={t};
      for(const [key,w] of [['season',ordinary],['drought',dry],['flood',wet]]){
        sample[key]=Object.fromEntries(['garden','forest','lake','desert','sea','antarctic'].map(id=>
          [id,obs(w.sites[id],'rain root pool mud air flow cover fungi bees visits fruit weeds fry shoal bank bed')]));
      }
      report.seasons.push(sample);
    };
    note(0);
    for(const days of [1,5,12,24]){
      run(ordinary,days*24,mix);
      run(dry,days*24,dryAir);
      run(wet,days*24,days<=5?storm:mix);
      note((dry.slot-dry.born)/96);
    }
    const [soil,ref]=compare(dry,ordinary,'garden','root cover fruit visits');
    const [flood,normal]=[report.seasons[2].flood,report.seasons[2].season];
    assert(soil.root<ref.root*.33&&soil.cover<ref.cover&&soil.fruit<ref.fruit,'旱胁迫没有传递到花果');
    assert(flood.forest.mud>normal.forest.mud&&flood.forest.bank<normal.forest.bank);
    assert(flood.garden.flow>normal.garden.flow&&flood.garden.visits<normal.garden.visits);
    assert(flood.antarctic.pool!==normal.antarctic.pool);
    assert.equal(flood.desert.rain,0,'荒漠没有本地暴雨');
    assert(!wet.sites.desert.history.some(v=>v.event==='wash'));
    assert(flood.forest.rain>normal.forest.rain);
    for(const w of [ordinary,dry,wet])run(w,24,sky('rain'));
    note(43);
    assert(dry.sites.garden.root>soil.root&&dry.sites.garden.cover<ref.cover,'来水和长叶必须有时差');
    for(const w of [ordinary,dry,wet])run(w,24*95,mix);
    note(138);
    assert(dry.sites.garden.cover>soil.cover&&dry.sites.garden.fruit>soil.fruit,'雨后没有恢复');
    const garden=dry.sites.garden;
    assert(garden.digest>0&&garden.fungi>0);
    const cold=copy();
    run(cold,72,sky('heavysnow',-5,2),null,null,'winter');
    report.thaw={frozen:obs(cold.sites.forest,'snow root pool flow')};
    run(cold,24,bright,null,null,'spring');
    report.thaw.melted=obs(cold.sites.forest,'snow root pool flow');
    assert(report.thaw.frozen.snow>report.thaw.melted.snow);
    assert(cold.sites.antarctic.snow>0);
    assert(cold.sites.forest.history.some(a=>a.event==='thaw'||a.event==='wash'));
    // 受损的传粉带与相同无操作地块。把失去的蜂量归入腐殖层，林缘来蜂不能改变第三地。
    const deprived=copy(),nectar=copy(),orchard=deprived.sites.orchard;
    withdraw(orchard,'bees','fallen',orchard.bees*.97);
    run(deprived,1);run(nectar,1);
    assert(orchard.db>0&&deprived.sites.farm.bees<nectar.sites.farm.bees);
    assert.deepStrictEqual(deprived.sites.lake,nectar.sites.lake);
    report.pollination=[];
    const pollen=()=>report.pollination.push({h:(deprived.slot-b.born)/4,
      orchard:compare(deprived,nectar,'orchard','bees visits flowers fruit digest grazer hunter fallen earth'),
      farm:compare(deprived,nectar,'farm','bees visits flowers fruit hunter')});
    pollen();
    for(const h of [23,72,96,192]){run(deprived,h,mix);run(nectar,h,mix);pollen();}
    const [vs,ok]=report.pollination[2].orchard;
    assert(vs.visits<ok.visits&&vs.fruit<ok.fruit&&vs.digest>ok.digest);
    assert(orchard.bees>report.pollination[0].orchard[0].bees);
    const hunted=copy(),safe=copy();
    const marsh=hunted.sites.lake;
    withdraw(marsh,'green','hunter',2.5);
    run(hunted,72);run(safe,72);
    report.predator=compare(hunted,safe,'lake','hunter grazer fry shoal loss fallen');
    const [wolf,plain]=report.predator;
    assert(wolf.loss>plain.loss&&wolf.grazer<plain.grazer&&wolf.fry<plain.fry);
    // 断食实验只把现有食源隔入土壤，水深、供水、天气和初始成鱼量相同。
    const poor=copy(),feeding=copy(),site=poor.sites.lake,k=W.atlas.lake.pond;
    const cut=()=>{
      for(const n of ['food','siltFood','algae','weeds']){
        const floor=n==='algae'?.15:n==='weeds'?.75:.06;
        withdraw(site,n,'earth',max(0,site[n]-k*floor));
      }
    };
    const fish=()=>compare(poor,feeding,'lake','shoal fry roe air algae weeds food siltFood hunter spawn');
    report.feeding=[fish()];
    for(const h of [24,72,240]){run(poor,h,mix,cut);run(feeding,h,mix);report.feeding.push(fish());}
    const [starved,fed]=fish();
    assert(starved.fry<fed.fry&&starved.shoal<fed.shoal&&starved.spawn<fed.spawn);
    for(const h of [72,24*41,24*84]){run(poor,h,mix);run(feeding,h,mix);report.feeding.push(fish());}
    assert(site.spawn>starved.spawn&&site.weeds>starved.weeds);
    // 复现旧冰湾跌到亲鱼保护量的档。没有人为补鱼或凭时间删掉压力。
    const ice=copy(),icy=ice.sites.antarctic,scale=W.atlas.antarctic.pond;
    withdraw(icy,'shoal','siltFood',icy.shoal-.16*scale);
    for(const k of ['roe','fry'])withdraw(icy,k,'siltFood',icy[k]);
    withdraw(icy,'food','algae',min(icy.food,10.13*scale-icy.algae));
    icy.air=.595;
    report.ice=[];
    const census=()=>report.ice.push({days:(ice.slot-b.slot)/96,
      ...obs(icy,'roe fry shoal air spawn algae weeds food siltFood flow')});
    census();
    for(const days of [1,6,21,62,90,185]){
      run(ice,days*24,t=>P.env.weatherAt(t));census();
    }
    assert(icy.shoal>.183*scale&&icy.fry>0&&icy.spawn>0,'冰缘没有新一代');
    // 长期无人取用。以每个自然日核对库存，记录暂时休养和失去全部鱼苗的最长天数。
    const seeds=full?[0,.099,.192,.375,.623,.88,.999]:[.375];
    const span=full?365*7:120;
    report.longevity=[];
    for(const seed of seeds){
      const {P,b}=await boot({seed}),W=P.WATERSHED,ledger=Object.keys(P.BASINS.sites),years=[];
      const diary={seed:b.seed,days:span,years,low:{},closed:{},barren:{},closedRun:{},barrenRun:{},peaks:{}};
      report.longevity.push(diary);
      const start=performance.now();
      for(let i=1;i<=span;i++){
        for(let j=0;j<96;j++){
          const next=b.slot+1,d=new Date(next*tick);
          W.advance(b,next,P.env.weatherAt(+d),P.season(d),d.getHours());
        }
        check(P,b);
        for(const id of W.ids){
          const v=b.sites[id];
          for(const k of ['fallen','food','bank','bed','pond','mud','earth','aquifer','root']){
            const q=k==='pond'?v.pool/W.atlas[id].pond:v[k];
            if(q>(diary.peaks[k]?.value??-1))diary.peaks[k]={id,day:i,value:q};
          }
        }
        for(const id of ledger){
          const s=b.sites[id],k=W.atlas[id].pond;
          const d=s.shoal/k;
          diary.low[id]=min(diary.low[id]??Infinity,d);
          for(const [key,short] of [['closed',d<=.183],['barren',s.fry+s.roe<.0001*k]]){
            const active=diary[key+'Run'],total=diary[key];
            active[id]=short?(active[id]||0)+1:0;
            total[id]=max(total[id]||0,active[id]);
          }
        }
        if(i%365===0||i===span)years.push({day:i,ice:obs(b.sites.antarctic,'fry roe shoal air flow'),
          adults:Object.fromEntries(ledger.map(id=>[id,b.sites[id].shoal/W.atlas[id].pond]))});
      }
      diary.elapsed=performance.now()-start;
      diary.perHourMs=diary.elapsed/(span*24);
      console.log('world',b.seed,span,years.at(-1).adults.antarctic.toFixed(3),diary.elapsed.toFixed(1)+'ms');
      assert(max(...Object.values(diary.barren))<365,'连续一年没有幼鱼');
      assert(max(...Object.values(diary.closed))<365,'全年没有恢复可持续作业的鱼群');
    }
    report.success=true;
  }finally{
    report.elapsed=performance.now()-began;
    show(out,'watershed',report);
  }
}
