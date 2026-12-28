// 与 test-field-journey.cjs --return 组合。两个地点都从无记录开始，不写入预设成果或物资。
// 既定的切景接口负责进入场景。场内则点正式地图，按 E 或 Shift+E，用真实掌心接触提交。
'use strict';
const assert=require('node:assert/strict');
module.exports=async({page,checks,place,boot,data,pic,walk,part,press,detail})=>{
  const fine=process.argv.includes('--fine');
  const show=async()=>{
    if(fine)await page.evaluate(async()=>{
      if(!await PP.g3.fullWorld()||PP.g3.worldStage()!=='full')throw Error('新地点材质未完成');
      await trip.aim();
    });
  };
  // 已并入谷中的伙伴只通过 home 到达。用同一隔离旅人的恢复入口切到路标，
  // 切换前后不写入手艺状态。靠近、按键、实际挥动与二次归来均走正式逻辑。
  let below='';
  const enter=async id=>{
    const result=await page.evaluate(async key=>{
      const {I,D,F}=trip,b=F.chambers[key];
      const f=I.fpState(),S=PP.G.save.settings,V=D.vale;
      if(f.depth){
        if(f.depth.work||f.depth.pending)throw Error('离谷时工序或场景未结束');
        V.persist(false);V.dispose();f.depth=null;
      }
      if(!b)return false;
      if(F.sites(key).length)throw Error('旧外景入口仍在');
      I.travel(null);D.rebuild();
      const pin=PP.DEPTH_LAND.level(b.id).pins[b.i];
      S.worldPoint={rev:1,dest:null,actor:f.p.d.id,depth:{rev:2,id:b.id,u:pin.u,v:pin.v,z:pin.z,yaw:0,pitch:-.27}};
      V.restore();
      if(!f.depth||I.dest())throw Error('谷内地址没有恢复 '+key);
      const start=performance.now();
      while(f.depth.pending){
        D.tick(1/35);
        await new Promise(r=>setTimeout(r,11));
        if(performance.now()-start>80000)throw Error('谷内地形超时 '+key);
      }
      if(V.land().id!==b.id)throw Error('抵达了错误的地层');
      for(let i=0;i<26;i++)D.tick(1/48);
      trip.world=key;trip.state=()=>F.state(key);
      trip.frame();return true;
    },id);
    below=result?id:'';
    if(!result){await boot(id);await show();assert.equal(await page.evaluate(()=>trip.I.dest()),id);}
  };
  const depthApproach=async i=>page.evaluate(i=>{
    const {f,F,world:id,D}=trip,site=D.vale.land().craftData.sites[i];
    f.yaw=Math.atan2(site.v-f.q.v,site.u-f.q.u);f.pitch=-.341;
    const action=D.vale.nearby();
    if(action?.type!=='craft'||action.pick.i!==i||action.pick.site!==site)
      throw Error('没有对准谷内手艺 '+id+'/'+i+' '+JSON.stringify(action));
    trip.frame();
    return F.state(id).rev;
  },i);
  const depthPart=async pc=>page.evaluate(pc=>{
    const {f,world:id,D,state,frame}=trip;
    if(pc>0&&pc<1){
      for(let i=0;i<142&&!f.depth.work;i++)D.tick(1/48);
      if(!f.depth.work)throw Error(id+' 没有到达工位 '+JSON.stringify(f.q));
    }
    const w=f.depth.work;
    if(!w?.choice)throw Error(id+' 没有工序');
    const s=w.choice.site;
    if(Math.hypot(f.q.u-s.x,f.q.v-s.y)>.012)throw Error(id+' 站位错误');
    const phase=pc<0?.53:pc;
    for(let i=0;i<96&&f.depth.work&&w.t<phase;i++)D.tick(w.time/96);
    frame();
    const a=f._hero?.fieldTool;
    if(pc<0&&(!a?.active||a.tipGap>.014))throw Error(id+' 工具接触失败 '+JSON.stringify(a));
    return {rev:state().rev,at:w.t,tipGap:a?.tipGap,station:s.i,step:1};
  },pc);
  const trader=()=>page.evaluate(()=>{
    const {world:id,F,state}=trip;
    const here=F.exchange(id),there=F.exchange(here.craft||here.to);
    const visit=F.revisit(id),items=F.list(id);
    return {id,here,there,visit,phase:F.ecology(id).phase,round:state().round,
      marker:items.find(p=>p.returning)?.t,destination:visit?.site.nm};
  });
  const choose=async(id,opening,step,s)=>{
    if(opening&&step===0){
      const pick={forest:2,sea:2,lake:2,meadow:1,undergrove:2,desert:2,cave:1};
      if(pick[id]!=null)return pick[id];
      return (await trader()).visit.i;
    }
    if(opening&&step===1){
      if(id==='jungle'||id==='savanna')return 2;
      if(id==='mountain')return 0;
    }
    if(opening&&step===2&&id==='forest')return 0;
    return s.guide;
  };
  let steps=0;
  const perform=async(id,opening,first)=>{
    const moment=below?depthPart:part;
    let old;
    const prior=await data();
    for(let j=0;j<32;j++){
      const s=await data(),i=await choose(id,opening,j,s);
      assert([0,1,2].includes(i),id+' 没有可执行的下一步 '+JSON.stringify(s));
      if(below)assert.equal(await depthApproach(i),s.rev);
      else if(old!==i)await walk(i,first+j);
      else await page.evaluate(()=>trip.aim());
      const prefix='visit-'+id+'-'+first+'-'+j;
      const backward=opening&&['desert','academy','antarctic'].includes(id)&&j===(id==='antarctic'?1:0);
      await press(backward?'Shift+e':'e');
      const before=await moment(.231);
      assert.equal(before.rev,s.rev,id+' 提前扣除');
      if(backward)assert.equal(before.step,-1);
      await moment(-1);if(opening)await pic(prefix+'-touch');
      const acted=await moment(1.071),next=await data();
      assert.equal(acted.rev,s.rev+1,id+' 没有提交');
      if(opening&&j===0){
        assert(next.imported&&next.received===s.offer,id+' 伙伴岛物料没有交接');
        assert.equal((await trader()).there.ready,false,id+' 同一份物料仍未用掉');
      }
      checks.push({id,opening,step:j,acted,load:next.load,a:next.a,form:next.form,goal:next.guide});
      steps++;old=i;
      if(next.done){
        assert.equal(next.round,(prior.round||0)+1);
        if(opening)assert.equal(next.award,prior.award,id+' 同日重复发奖');
        if(opening&&id==='snow')assert.equal(next.pours,4,id+' 花蕊没有入茶');
        if(below)await page.evaluate(()=>trip.frame());
        else await page.evaluate(()=>trip.aim());
        await pic('finished-'+id+'-'+first);
        return next;
      }
    }
    throw Error(id+' 32 步还没有闭合');
  };
  const inspectArrival=async id=>{
    const x=await trader();
    assert(x.here.ready&&x.there.ready&&x.visit.ready,id+' 未发现两岸手艺 '+JSON.stringify(x));
    assert(x.marker?.includes(x.destination)&&x.marker?.startsWith('◇'),id+' 地图缺少返乡线索 '+JSON.stringify(x));
    checks.push({arrival:x});return x;
  };
  const grow=async(id,s)=>{
    const key=({forest:s.start,jungle:s.form,savanna:2,beach:2,lake:s.form,sea:s.form,undergrove:s.form,
      meadow:3-s.start-s.second,snow:1,academy:0,cave:s.last,antarctic:1,mountain:2,desert:s.start})[id];
    if(below)await depthApproach(key);
    else if(key!==s.last)await walk(key,79);
    const clock=async(ms)=>{
      const status=await page.evaluate(async ms=>{
        window.advanceFieldClock(ms);
        if(trip.f.depth)trip.frame();else await trip.aim();
        const {F,world:id,f,state}=trip;
        return {phase:F.ecology(id).phase,rate:F.fishingRate(id),rev:state().rev,
          q:[f.q.u,f.q.v,f.q.z,f.yaw,f.pitch]};
      },ms);
      await pic(id+(ms>3000?'-established':'-fresh'));
      if(!below)await detail(key,id+(ms>3000?'-old-crouch':'-new-crouch'));
      return status;
    };
    const fresh=await clock(2100),grown=await clock(45*60000);
    assert.equal(fresh.rev,grown.rev,id+' 自然时间改动了工序');
    assert.deepEqual(fresh.q,grown.q,id+' 两幅时间对照的机位不一致');
    assert(grown.phase>fresh.phase,id+' 离开后植物未生长');
    if(['lake','sea','antarctic'].includes(id))assert(grown.rate<fresh.rate,id+' 环境成长不影响鱼群');
    if(process.argv.includes('--walk')){
      for(const [side,angle] of [['left',-.947],['right',.936],['rear',Math.PI-.127]]){
        const q=await page.evaluate(({origin,angle})=>{
          const {f,frame}=trip;f.yaw=origin[3]+angle;f.pitch=-.154;f._cam=f._camT=null;
          frame();return [f.q.u,f.q.v,f.q.z,f.yaw,f.pitch];
        },{origin:grown.q,angle});
        await pic(id+'-look-'+side);
        checks.push({look:id,side,q});
      }
      await page.evaluate(async origin=>{
        const {f}=trip;f.yaw=origin[3];f.pitch=origin[4];if(f.depth)trip.frame();else await trip.aim();
      },grown.q);
    }
    checks.push({id,key,fresh,grown});
  };
  const start=await trader(),partner=start.here.craft||start.here.to;
  assert(start.here.ready&&!start.there.ready);
  await enter(partner);
  assert.equal((await data()).rev,0,partner+' 首次到访已有进度');
  await perform(partner,false,20);
  await enter(place);
  await inspectArrival(place);
  const mine=await perform(place,true,40);
  await grow(place,mine);
  await enter(partner);
  const back=await trader();
  assert(back.there.ready&&back.visit.ready&&!back.here.ready,partner+' 来料没有更新或旧货被重复送走');
  assert.equal(back.there.goods,start.here.goods);
  checks.push({arrival:back});
  const theirs=await perform(partner,true,60);
  await grow(partner,theirs);
  await enter(place);
  const end=await data();
  assert.equal(end.rev,mine.rev,place+' 再次返回后进度变化');
  assert.equal(end.offer,theirs.round,place+' 没找到下一轮可用的新物料');
  assert.equal((await trader()).there.ready,true);
  assert.equal((await trader()).here.ready,false);
  await walk((await trader()).visit.i,89);
  await pic('next-'+place);
  checks.push({pair:[place,partner],steps,local:end,partner:theirs});
  return {steps,end};
};
