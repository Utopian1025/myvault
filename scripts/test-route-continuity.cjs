// 从新档地图第一次割麦起，随后只用 G、同一个指路按钮、E 和堆肥菜单。
// 不改主角的坐标、视线、农作物或指路目标。时钟拨到次晨和 8 小时后检验换日。
// 可选 --bait 独立携带指定一处鱼群的饵，检查实走带路、抛竿、咬钩、收竿与鱼情。
// node scripts/test-route-continuity.cjs <目录> [宽度] [高度] [--creek] [--coffee] [--bait=pier|willow|maple]
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {runPlaytest}=require('./playtest-browser.cjs');
const [dir,w='1000',h='666']=process.argv.slice(2),out=path.resolve(dir);
fs.mkdirSync(out,{recursive:true});
runPlaytest(async page=>{
  const stages=[],book=page.locator('.routebook'),press=key=>page.keyboard.press(key);
  await page.evaluate(async()=>{
    const P=PP,I=P.isle,D=I.fpDebug,C=P.COUNTRY;
    if(!P.g3.init()||!await P.g3.fullWorld())throw Error('WebGL2 或完整材质未启动');
    Object.assign(P.G.save.settings,{sound:false,quiet:true,fpKeysHide:true,fpFull:true,fpHands:true,fpMouse:false,
      fpDist:0,isleBg:true,fpQ:'fine',islePix:false,fpAdaptive:false,weather:'clear'});
    P.setView('isle');I.sync();I.fpStart();
    const f=I.fpState(),stage=document.getElementById('stage');
    const gl=P.g3.canvas().getContext('webgl2'),ctx=stage.getContext('2d');
    stage.width=P.G.W;stage.height=P.G.H;
    const render=()=>{
      f.last=performance.now();ctx.clearRect(0,0,stage.width,stage.height);
      I.renderBack(ctx);I.renderFront(ctx);
      if(f._herr||f._err||gl.isContextLost()||gl.getError())throw Error(f._herr||f._err||'画面错误');
    };
    async function see(){
      for(let i=0;i<4;i++){
        render();gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
        await new Promise(r=>setTimeout(r,24));
      }
    }
    const inv=()=>{const e=P.econ.E();return {bag:{...e.bag},country:JSON.parse(JSON.stringify(e.country||{})),soil:{...e.civ?.soil}};};
    window.j={P,I,D,C,f,ctx,gl,render,see,inv};
    D.rebuild();D.nav();for(let i=0;i<14;i++)D.tick(1/30);
    await see();
  });
  const save=()=>fs.writeFileSync(path.join(out,'tour.json'),JSON.stringify(stages,null,2));
  const photo=async id=>page.screenshot({path:path.join(out,id+'.jpg'),quality:89,timeout:15000});
  const idle=async(id,point=true)=>{
    await page.waitForFunction(([id,point])=>{const {I,f}=j;
      return I.dest()===id&&(!point||f.mapGoal||f.auto);},[id,point],{timeout:95000,polling:54});
    await page.evaluate(()=>{j.render();j.D.nav();});
  };
  async function go(id,label,first=false){
    await press('g');await book.waitFor();
    const n=await page.evaluate(id=>PP.ROUTES.groupOf(id),id);
    await book.locator('[data-group="'+n+'"]').click();
    await book.locator('[data-dest="'+id+'"]').click();
    const goal=await page.evaluate(id=>{
      const q=PP.ROUTES.outing(id);
      return {goal:q?.goal?.site?.pk??q?.goal?.address,title:q?.title,story:q?.story};
    },id);
    const button=book.locator(first?'[data-cmd="go"]':'.rt-hike');
    if(!first)assert((await button.innerText()).includes(goal.title),'手册未刷新 '+label);
    await photo(label+'-book');
    await button.click();await book.waitFor({state:'detached'});await idle(id,!first);
    if(first){
      await page.evaluate(async()=>{
        const {I,D,C,ctx}=j;
        await PP.ATLAS.warm('farm',1).ready;
        const site=C.byPk('farm',7100);D.mapToggle();D.mapRender(ctx,ctx.canvas.width,ctx.canvas.height);
        const m=D.mapState(),link=m.links?.find(a=>a.p.site===site);
        if(link)D.mapClick(link.x+45,link.y+15);else D.mapClick(m.r.X(site.u),m.r.Y(site.v));
        if(I.fpState().mapGoal?.site!==site)throw Error('麦田没有被选中');
      });
      goal.goal=7100;
    }
    const result=await page.evaluate(async pk=>{
      const {I,D,f,see,inv}=j,from={...f.q};
      let frames=0,blocked=0;
      for(;frames<4800&&(f.mapGoal||f.auto);frames++){
        D.tick(1/30);if(D.blocked(f.q.u,f.q.v,f.q.z))blocked++;
      }
      for(let k=0;k<18;k++)D.tick(1/30);
      await see();
      const hit=D.hot(),bank=PP.BROOK.spots.find(a=>a.id===pk);
      return {frames,blocked,from,to:{...f.q},aim:f.aim,hit:hit?.pk,bank:bank&&
        {dist:Math.hypot(f.q.u-bank.u,f.q.v-bank.v),locked:!!f.bankAim},start:inv(),world:I.dest()};
    },goal.goal);
    const record={id,label,...goal,...result};stages.push(record);save();await photo(label+'-aim');
    assert(result.frames<4800&&!result.blocked&&result.world===id,label+': '+JSON.stringify(result).slice(0,416));
    if(result.bank)assert(result.bank.dist<.24&&result.bank.locked,JSON.stringify(record.bank));
    else assert.equal(result.hit,goal.goal,'准星 '+label+' '+result.aim);
    console.log(id,label,goal.goal,result.frames,goal.title||'');
    return record;
  }
  async function act(id,verb,pk,first=false){
    const label=verb==='nest'&&stages.some(t=>t.label==='nest')?'used-bedding':verb;
    const r=await go(id,label,first);assert.equal(r.goal,pk,'引错地点 '+verb);
    await press('e');
    if(pk===7117)await page.locator('.soilpick [data-soil="'+verb+'"]').click();
    await page.evaluate(async verb=>{
      const {D,f,render}=j;
      for(let n=0;n<160&&!f.work&&(f.mapGoal||f.auto);n++)D.tick(1/30);
      const w=f.work;
      if(w?.verb!==verb)throw Error('动作不符 '+verb+'/'+w?.verb+' '+f.aim);
      await new Promise(ok=>setTimeout(ok,Math.max(0,w.t0+w.dur*.54-performance.now())));
      D.tick(1/30);render();
    },verb);
    await photo(label+'-act');
    r.end=await page.evaluate(async()=>{
      const {D,f,see,inv}=j,w=f.work;
      if(w)await new Promise(ok=>setTimeout(ok,Math.max(0,w.t0+w.dur-performance.now()+36)));
      for(let k=0;k<20;k++)D.tick(1/30);await see();if(f.work)throw Error('未收工');
      return inv();
    });
    save();assert.notDeepEqual(r.start,r.end,'没有结算 '+verb);return r;
  }
  const later=ms=>page.evaluate(ms=>{window.skipClock+=ms;PP.worldTime.advance();},ms);
  const item=(r,id,n)=>assert.equal((r.end.bag[id]||0)-(r.start.bag[id]||0),n,id);
  try{
    const pool=process.argv.find(a=>a.startsWith('--bait='))?.split('=')[1];
    if(pool){
      const bait=await page.evaluate(pool=>{
        const P=PP,A=P.ANGLING.feeding().find(a=>a.id===pool);
        const b=P.FISHDEX.BAIT[A.bait];
        if(!P.econ.give(b.item,2))throw Error('饵袋已满');
        return A.bait;
      },pool);
      const spot=await go('brook',pool);
      assert.equal(spot.goal,pool);
      await press('l');
      const option=page.locator('.baitpick [data-b="'+bait+'"]');
      await option.waitFor({timeout:4800});
      await photo(pool+'-bait');
      await option.click();
      await page.waitForFunction(()=>j.f.fish!=null,null,{timeout:2800,polling:28});
      spot.fishing=await page.evaluate(async()=>{
        const {f,D,see}=j;
        for(let i=0;i<12;i++)D.tick(1/30);
        await see();
        const {bait,u,v,scene,ph}=f.fish;
        const nearest=PP.ANGLING.feeding().map(a=>({id:a.id,d:Math.hypot(u-a.u,v-a.v)})).sort((a,b)=>a.d-b.d)[0];
        return {bait,u,v,scene,ph,...nearest};
      });
      await photo(pool+'-cast');
      const a=spot.fishing;
      assert.equal(a.scene,'brook');assert.equal(a.bait,bait);
      assert(a.d<4.64&&a.id===pool,'抛竿错过指定鱼群 '+JSON.stringify(a));
      // 跟到鱼真正咬钩。用浏览器实时时钟和同一根线轮询，按键由真实页面接收。
      const bite=await page.waitForFunction(pool=>{
        const {D,f}=j,now=performance.now();
        D.fishTick(now);
        const line=f.fish;if(!line)throw Error('未咬钩已经强制收竿');
        const phases=j.phases||=[];
        if(phases.at(-1)?.name!==line.ph)phases.push({name:line.ph,t:now-line.t0});
        if(line.ph!=='bite')return;
        const item=PP.FISHDEX.BAIT[line.bait].item,e=PP.econ.E();
        j.line=line;
        return {phases,item,left:e.bag[item],id:line.sp.id,effect:line.sp.eff,
          old:e.creekPools?.[pool]?.landed||0,near:D.bobNow(now)?.dip};
      },pool,{timeout:47000,polling:29});
      await press('l');
      const check=await bite.jsonValue();
      spot.reel=await page.evaluate(async([pool,check])=>{
        const {line,f,see,D}=j;
        D.tick(1/30);await see();
        const e=PP.econ.E();
        return {...check,landed:e.creekPools?.[pool]?.landed||0,receipt:f.catchShow,
          closed:!!line.closed,used:!!line.consumed,clear:!f.fish,now:e.bag[check.item]||0};
      },[pool,check]);
      const got=spot.reel;
      save();await photo(pool+'-catch');
      assert(got.closed&&got.used&&got.clear&&got.near>.2,'鱼线/漂未恢复 '+JSON.stringify(got));
      assert.equal(got.receipt?.id,got.id);assert(got.receipt.size>0);
      const gift=got.item==='bait_minnow'&&['minnow','medaka'].includes(got.id);
      assert.equal(got.left-got.now,gift?0:1);
      if(['junk','letter'].includes(got.effect))assert.equal(got.old,got.landed);
      else assert(got.landed>got.old,'已钓到鱼，但本地鱼情没有更新');
    }else if(process.argv.includes('--coffee')){
      item(await act('coffee','cpick',7140),'coffeeCherry',1);
      item(await act('coffee','cdry',7143),'coffeeCherry',-1);
      await later(96000);item(await act('coffee','ccollect',7143),'coffeeDried',1);
      const hulled=await act('coffee','chull',7144);item(hulled,'coffeeGreen',1);item(hulled,'coffeeHusk',1);
    }else if(process.argv.includes('--creek')){
      await go('brook','look');
    }else{
      item(await act('farm','wheat',7100,true),'wheat',2);
      item(await act('farm','bundle',7100),'fieldMulch',1);
      item(await act('farm','grind',7103),'breadflour',1);
      item(await act('pasture','nest',7130),'henegg',2);
      item(await act('pasture','lineNest',7130),'fieldMulch',-1);
      await later(24*3600000);
      const r=await act('pasture','nest',7130);assert.equal(r.end.country.litter,1);
      assert.equal((await act('garden','mixLitter',7117)).end.country.litter,0);
      await later(8*3600000);const g=await act('garden','spreadGrounds',7117);
      assert(!g.end.country.brewCompost&&g.start.country.brewCompost);
      for(let i=0;i<6;i++)assert(+g.end.soil[i]>+(g.start.soil[i]||0));
    }
    return {n:stages.length,steps:stages.reduce((n,s)=>n+s.frames,0)};
  }finally{save();}
},{nativeGPU:true,viewport:{width:+w,height:+h},async setup(page){
  page.setDefaultTimeout(35000);
  await page.addInitScript(()=>{
    window.requestAnimationFrame=()=>0;
    const Native=Date,start=+new Date(2026,6,12,9,30),zero=Native.now();
    window.skipClock=0;
    window.Date=class extends Native{
      static now(){return Native.now()-zero+start+window.skipClock;}
      constructor(...a){super(...(a.length?a:[window.Date.now()]));}
    };
  });
}}).catch(e=>{console.error(e);process.exitCode=1;});
