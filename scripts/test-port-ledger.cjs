// node scripts/test-port-ledger.cjs [证据目录]
// Edge 临时上下文。只在城堡门外设出发站位。W 穿门，之后全程按地图实走、准星拾取与鼠标按键。
// 日程用预设游戏钟推进，天气由测试输入。仓库、工班、换货与货架全用正式结算。
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {runPlaytest}=require('./playtest-browser.cjs');
const out=path.resolve(process.argv[2]||'../Desktopia-evidence/B9/main/port-ledger');
fs.mkdirSync(out,{recursive:true});
const options={
  nativeGPU:process.env.DESKTOPIA_GPU==='1',viewport:{width:920,height:680},
  async setup(page){
    page.setDefaultTimeout(150000);
    await page.addInitScript(()=>{
      window.requestAnimationFrame=()=>0;
      const Real=Date;
      window.portNow=+new Real(2026,6,14,11,2);
      window.Date=class extends Real{
        constructor(...args){super(...(args.length?args:[window.portNow]));}
        static now(){return window.portNow;}
      };
    });
  }
};
async function test(page){
  const history=[],panels=[],walk=[];
  const photo=async k=>page.screenshot({path:path.join(out,k+'.png')});
  // 正式世界在开档时已经运行，预览、过门和看菜单都不能重置或改变同一刻的生产。
  const ledger=()=>page.evaluate(()=>JSON.stringify(PP.G.save.econ.metro));
  const before=await ledger();
  assert(JSON.parse(before).watershed,'从未造访小镇时也应有当地水土和生产');
  const start=await page.evaluate(async()=>{
    const I=PP.isle,D=I.fpDebug;
    if(!PP.g3.init()||!await PP.g3.fullWorld())throw Error('未载入完整三维场景');
    Object.assign(PP.G.save.settings,{gateSel:'metro',fpKeysHide:true,fpFull:true,fpHands:true,fpMouse:false,isleBg:true,fpQ:'fine',fpAdaptive:false,islePix:false,fpDist:0,fpFov:78,fpSpeed:1});
    PP.setView('isle');I.sync();I.fpStart();
    const f=I.fpState(),p=D.portalFrame(null);
    const u=p.u-p.nx*2.41-p.ny*.13,v=p.v-p.ny*2.41+p.nx*.13,g=D.surf(u,v,p.z+2.1);
    if(I.dest()||!Number.isFinite(g.z)||D.bodyHits(u,v,g.z,7.8))throw Error('城堡出发点不通');
    Object.assign(f.q,{u,v,z:g.z,lv:1});
    Object.assign(f,{yaw:Math.atan2(p.ny,p.nx),pitch:.123,air:false,vz:0,swim:false,under:false,auto:null,pose:null,crouch:false,crouchT:false,eyeH:null,camZ:null,_cam:null});
    f.keys.clear();D.doorPush(false);D.doorWalk();
    const ctx=document.querySelector('#stage').getContext('2d'),gl=PP.g3.canvas().getContext('webgl2');
    window.paintPort=async()=>{
      for(let j=0;j<3;j++){
        ctx.clearRect(0,0,PP.G.W,PP.G.H);f.last=performance.now();I.renderBack(ctx);I.renderFront(ctx);
        if(f._herr||gl.isContextLost()||gl.getError())throw Error('绘制失败 '+f._herr);
        gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
        await new Promise(r=>setTimeout(r,5));
      }
      const h=D.hot();
      return {target:h?.pk,kind:h?.k,at:{...f.q},id:I.dest(),fade:f.fade,room:PP.METRO3D.sites.find(a=>a.room===PP.METRO3D.room(f.q.u,f.q.v))?.id};
    };
    const debug=gl.getExtension('WEBGL_debug_renderer_info');
    return {driver:gl.getParameter(debug?.UNMASKED_RENDERER_WEBGL??gl.RENDERER),at:{...f.q}};
  });
  console.info('船港账册 穿门前',start);
  await page.waitForFunction(()=>{
    const a=PP.isle.fpDebug.portalStatus();
    if(a.error||a.fallback)throw Error('预览降级 '+JSON.stringify(a));
    return a.ready;
  },null,{polling:120});
  await page.waitForTimeout(550);
  assert((await ledger())===before,'过门前预览改写了公仓');
  await page.evaluate(()=>paintPort());
  await photo('00-castle');
  await page.keyboard.down('w');
  const passage=await page.evaluate(()=>{
    const I=PP.isle,D=I.fpDebug,f=I.fpState();
    if(!f.keys.has('f'))throw Error('W 未进入步行');
    let steps=0;
    for(;steps<240&&!I.dest();steps++){D.tick(1/60);D.doorWalk();}
    if(I.dest()!=='metro'||f.fade||D.bodyHits(f.q.u,f.q.v,f.q.z,7.8))throw Error('穿门失败');
    return {steps,at:{...f.q}};
  });
  await page.keyboard.up('w');
  await page.evaluate(()=>paintPort());await photo('01-vellora');
  assert((await ledger())===before,'过门改变了同一刻的生产');
  const enter=async(id,key='visit')=>{
    const leg=await page.evaluate(async id=>{
      const P=PP,I=P.isle,D=I.fpDebug,f=I.fpState(),C=P.METRO3D,site=C.find(id);
      if(id)D.walkAddress(site);
      const target=f.mapGoal?.address,spot=target?.stand||[target?.u,target?.v];
      if(!target)throw Error('未收到实际路径目标');
      let n=0,hits=0,waiting=0;
      for(;n<3400&&(f.mapGoal||f.auto);n++){
        // 跨季需要重新分帧生成碰撞网格，实际游戏会在两帧间让出时间。
        if(f.mapGoal){waiting++;await new Promise(r=>setTimeout(r,16));}
        D.tick(1/60);if(D.bodyHits(f.q.u,f.q.v,f.q.z+.1,7.69))hits++;
      }
      for(let j=0;j<10;j++)D.tick(1/60);
      const a=await paintPort();
      return {...a,n,hits,waiting,pk:target.pk,title:target.name||target.nm,to:spot,
        distance:Math.hypot(spot[0]-f.q.u,spot[1]-f.q.v),warm:D.warmSt(),inside:!!site&&C.room(f.q.u,f.q.v)===site.room,finished:!f.mapGoal&&!f.auto&&!f.swim&&I.dest()==='metro'};
    },id);
    walk.push(leg);console.info('实走',id,leg);
    await photo('02-room-'+(id||key));
    assert(leg.n&&leg.finished&&!leg.hits&&!leg.fade&&leg.distance<.7,'到达前受阻');
    if(!id)return;
    assert(leg.inside&&leg.target===leg.pk&&leg.kind==='harbor','未在室内对准对应柜台');
    await page.keyboard.press('e');
    assert(await page.locator('.metro-book').count(),'按 E 未能开簿');
    // 服务簿已经独立展开，不等旧版的两道卷端。必须等标题、当前分页和第一处操作一起到屏。
    await page.waitForFunction(id=>{
      const book=document.querySelector('.metro-book[data-district="'+id+'"]');
      const first=id==='civic'?'.mb-ration':'.mb-nav button[data-bay="tab:city"]';
      return book?.querySelector('.mb-head .mb-x')&&book.querySelector(first)&&
        book.getAnimations().every(a=>a.playState==='finished');
    },id,{polling:40,timeout:12000});
  };
  await enter('civic');
  const click=async key=>{
    const pos=await page.evaluate(key=>{
      const a=document.querySelector('.metro-book [data-bay="'+key+'"]');
      if(!a||a.disabled)throw Error(key+' 不可用 '+document.querySelector('.mb-town')?.innerText);
      a.scrollIntoView({block:'nearest'});
      const r=a.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;
      if(!a.contains(document.elementFromPoint(x,y)))throw Error(key+' 中心被遮挡');
      return {x,y};
    },key);
    await page.mouse.click(pos.x,pos.y);
  };
  const inspect=async(name,keep=true)=>{
    const details=await page.evaluate(async()=>{
      const book=document.querySelector('.metro-book');
      await document.fonts.ready;
      const bad=[],r=book.getBoundingClientRect(),port=book.querySelector('.mb-scroll').getBoundingClientRect();
      for(const el of book.querySelectorAll('div,button,span,p,strong,small,header,footer,nav,section,main,h2,h3')){
        if(el.clientWidth&&el.scrollWidth-el.clientWidth>2)bad.push([el.className,el.textContent.slice(0,12),el.clientWidth,el.scrollWidth]);
      }
      // 同小窗的真实书面。横幅、分页与支出栏目必须各有留白，任一按钮的中心都能点到本身。
      const top=book.querySelector('.mb-head')?.getBoundingClientRect();
      const tabs=book.querySelector('.mb-nav')?.getBoundingClientRect();
      const index=book.querySelector('.mb-categories')?.getBoundingClientRect();
      const footer=book.querySelector('.mb-foot')?.getBoundingClientRect();
      const foot=footer?.height>0?footer:null;
      if(document.querySelector('#ui .scrollwork.sw-ledger')||!top||!tabs||!index)bad.push(['沿用了上一版卷端或遗漏导航']);
      else{
        if(top.top<-.5||top.bottom>tabs.top+.5||tabs.bottom>index.top+.5||index.bottom>port.top+.5||
           port.bottom>(foot?.top??r.bottom)+.5||r.bottom>(PP.safeB?.()??innerHeight)+.5)
           bad.push(['顶端/页签/操作栏挤压',top.bottom,tabs.top,tabs.bottom,index.top,index.bottom,port.top,port.bottom,foot?.top]);
        const close=book.querySelector('.mb-head .mb-x').getBoundingClientRect();
        for(const el of book.querySelectorAll('.mb-where h2,.mb-by,.mb-wallet,.mb-foot .mb-note,.mb-head button,.mb-foot button,.mb-nav button,.mb-categories button')){
          if(!el.clientWidth)continue;
          const range=document.createRange();range.selectNodeContents(el);
          const lines=range.getBoundingClientRect();
          if(lines.width&&(lines.bottom>r.bottom+.5||lines.top<r.top-.5||lines.left<r.left-.5||lines.right>r.right+.5))
            bad.push(['标题或页签外溢',el.className,lines.toJSON()]);
          if(el.closest('.mb-head')&&!el.matches('.mb-x')&&lines.width&&lines.right>close.left+.5)
            bad.push(['标题与关闭相压',el.className,lines.right,close.left]);
          if(el.matches('button:not(:disabled)')){
            const q=el.getBoundingClientRect();
            if(!el.contains(document.elementFromPoint(q.x+q.width/2,q.y+q.height/2)))bad.push(['按钮被遮挡',el.dataset.bay]);
          }
        }
      }
      const visible=[...book.querySelectorAll('.mb-letter button,.mb-ration,.mb-letter h3')].map(n=>{
        const r=n.getBoundingClientRect();return [n.dataset.bay||n.innerText,r.top>=port.top-1&&r.bottom<=port.bottom+1];
      });
      return {width:innerWidth,height:innerHeight,regions:[top?.height,tabs?.height,index?.height,foot?.height||0],viewport:r.left>=0&&r.top>=0&&r.right<=innerWidth&&r.bottom<=(PP.safeB?.()??innerHeight)+1,bad,visible,
        label:book.querySelector('.mb-letter')?.innerText,controls:book.querySelector('.mb-categories button[aria-pressed=true]')?.innerText};
    });
    panels.push({name,...details});
    if(keep)await photo(name);
    assert(details.viewport,name+' 书册溢出');assert.deepEqual(details.bad,[],name+' 行内溢出');
    return details;
  };
  const state=async(label,hours=0)=>{
    const a=await page.evaluate(hours=>{
      window.portNow+=hours*3600e3;
      const M=PP.METRO,m=M.advance(Date.now(),true),s=M.ecology.snapshot(m);
      return {clock:Date.now(),slot:m.slot,season:m.season,totals:m.port.need,needs:s.needs,imports:s.imports,sea:s.sea,weather:m.sky,voyages:m.port.counter.voyages,turns:s.workers.spring.turns,
        paused:s.workers.spring.paused,coffee:m.stock.beansMedium+m.stock.beansDark+m.stock.beansLight,sweets:m.stock.cake+m.stock.biscuit};
    },hours);
    history.push({label,...a});
    if(history.length<=12||label.startsWith('停工'))fs.writeFileSync(path.join(out,'clock.json'),JSON.stringify(history,null,2));
    return a;
  };
  const first=await state('初访');
  assert.equal(first.needs.food.stock,first.needs.food.store+first.needs.food.home);
  const checkCount=async()=>{
    const a=await state('实物对照');
    const shown=await page.evaluate(()=>Object.fromEntries([...document.querySelectorAll('.mb-ration[data-need]')].map(el=>[el.dataset.need,Number(el.querySelector('b').textContent)])));
    assert.deepEqual(shown,Object.fromEntries(Object.entries(a.needs).map(([k,v])=>[k,v.stock])));
  };
  await checkCount();
  const initial=await inspect('03-daily');
  assert(initial.visible.every(a=>a[1]),'初访首屏按钮或领用行不可见');
  const sizes=[[920,680],[392,600],[760,372],[350,420]];
  for(const [width,height] of sizes){
    if(width!==920){await page.setViewportSize({width,height});await page.waitForTimeout(175);}
    await click('sub:news');const name=width+'x'+height;
    const result=await inspect(name+'-news');
    assert(result.visible.every(a=>a[1]),name+' 民生首屏看不完 '+JSON.stringify(result.visible));
    await click('sub:crew');await click('crew:日用');await inspect(name+'-crew');
    await click('staff:spring');await click('leave:spring');await inspect(name+'-confirm');
    await page.keyboard.press('Escape');
    assert.equal((await state('撤回停工')).paused,false);
    await click('sub:sea');const sea=await inspect(name+'-sea');
    assert(sea.visible.every(a=>a[1]),name+' 首屏船况或三件原料未展示 '+JSON.stringify(sea.visible));
    const raws=await page.evaluate(()=>{
      const art=PP.METRO_ART;
      const old={beans:'beansMedium',sugar:'cake',metal:'bait_lure'};
      return [...document.querySelectorAll('button[data-import]')].map(el=>{
        const k=el.dataset.import;
        const parse=source=>new DOMParser().parseFromString(source,'image/svg+xml').documentElement;
        const svg=el.querySelector('.mb-cover svg');
        return [k,!!svg&&svg.isEqualNode(parse(art.cargo(k)))&&!svg.isEqualNode(parse(art.item(old[k])))];
      });
    });
    assert.deepEqual(raws,[['beans',true],['sugar',true],['metal',true]],name+' 原料与加工品图案不符');
    await click('flag:pier');const seal=await inspect(name+'-seal');
    for(const [view,actions] of [[sea,['staff:pier','flag:pier']],[seal,['cancelSign','seal:pier']]]){
      for(const act of actions)assert(view.visible.some(([id,seen])=>id===act&&seen),name+' 船况首屏缺少 '+act);
    }
    await click('cancelSign');assert.equal((await state('撤回封航')).sea.manual,false);
    await click('sub:stock');await inspect(name+'-stock');
    await click('ware:货箱');await inspect(name+'-freight');
    if(width!==920)continue;
    for(const a of ['日用','农牧','山海','手艺','街市']){
      await click('sub:crew');await click('crew:'+a);
      const ids=await page.locator('.mb-roll').evaluateAll(list=>list.map(b=>b.dataset.bay));
      for(const key of ids){
        await click(key);const result=await inspect('worker-'+key.slice(6),false);
        assert(!/undefined|NaN/.test(result.label));
      }
    }
    await click('sub:stock');
    for(const a of ['公灶','田园','牧渔','工料','外海']){
      await click('ware:'+a);
      const ids=await page.locator('.mb-roll').evaluateAll(list=>list.map(b=>b.dataset.bay));
      for(const key of ids){
        await click(key);const result=await inspect('store-'+key.slice(7),false);
        assert(!/undefined|NaN/.test(result.label));
      }
    }
  }
  await page.setViewportSize({width:920,height:680});await page.waitForTimeout(175);
  await click('sub:crew');await click('crew:日用');await click('staff:spring');
  await click('leave:spring');await click('pause:spring');
  const pause=await state('实际停工');
  assert(pause.paused);await inspect('04-paused');
  await click('sub:news');await inspect('05-cause');
  // 每户本来就有两次饮水的存量。炎热的日子多喝一次，凉天到第 30 小时仍可能有存水。
  // 始终核算停工后的去向，逐小时等到真的有人缺水，最迟不得超过三天。
  const reserve=pause.needs.water.stock+pause.needs.water.arriving;
  let water;
  for(let h=30;h<=72;h++){
    water=await state('停工'+h+'小时',h===30?30:1);
    const a=water.needs.water,served=water.totals.water.met-pause.totals.water.met;
    assert.equal(water.turns,pause.turns,'停工后仍在生产');
    assert.equal(a.stock,a.store+a.home);
    assert(0<=served&&served+a.stock+a.arriving<=reserve,'停工后净水增加');
    if(a.met<a.need)break;
  }
  assert(water.needs.water.met<water.needs.water.need,'三天内断水未传到家庭需求');
  assert.equal(water.needs.water.store,0,'公池还有净水却取用不到');
  assert(water.totals.water.met<water.totals.water.need,'每日和累计缺水记录不符');
  await click('sub:news');await checkCount();
  const empty=await inspect('06-shortage');
  assert.match(empty.label,/洛伦佐/);
  await click('resume:spring');assert.equal((await state('恢复排班')).paused,false);
  const restored=await state('恢复两天',48);
  assert(restored.turns>pause.turns&&restored.needs.water.met===restored.needs.water.need&&restored.needs.water.stock);
  await click('sub:news');await checkCount();await inspect('07-recovered');
  await click('sub:sea');await click('flag:pier');await click('seal:pier');
  const stop=await state('禁航');
  assert(stop.sea.closed&&stop.sea.manual&&!stop.sea.eta);
  const dry=await state('禁航50天',50*24);
  assert(dry.sea.closed&&dry.voyages===stop.voyages);
  assert.equal(dry.sweets+dry.coffee+dry.imports.beans+dry.imports.sugar+dry.imports.metal,0,'封航未波及外购物品');
  for(const a of Object.values(dry.needs))assert.equal(a.met,a.need);
  await click('sub:news');await inspect('08-isolated');
  await click('sub:sea');await inspect('09-closed');
  await click('unseal:pier');
  const released=await state('解除禁航');
  assert(!released.sea.closed);assert.deepEqual(released.imports,dry.imports,'解禁瞬间凭空入仓');
  let cargo;
  for(let j=0;j<96;j++){
    cargo=await state('试航 '+j,.25);
    if(cargo.sea.waiting)break;
  }
  assert(cargo.sea.eta&&cargo.sea.waiting);await click('sub:sea');await inspect('10-sailing');
  const open=await state('复航四天',4*24);
  assert(open.voyages>dry.voyages&&open.coffee&&open.sweets);
  await click('sub:sea');await inspect('11-reopened');
  await page.evaluate(()=>{window.realPortWeather=PP.env.weatherAt;PP.env.weatherAt=(t,id)=>({...window.realPortWeather(t,id),kind:'storm'});});
  const storm=await state('风暴',1);
  assert(storm.sea.closed&&!storm.sea.manual);await click('sub:sea');await inspect('12-storm');
  await click('flag:pier');await click('seal:pier');await click('unseal:pier');
  assert((await state('风暴未过，解禁仍封港')).sea.closed);
  await page.evaluate(()=>{PP.env.weatherAt=window.realPortWeather;});
  assert(!(await state('风暴过境',1)).sea.closed);
  await click('sub:crew');await click('crew:日用');await click('staff:cook');
  await page.evaluate(()=>paintPort());
  await click('visit:cook');
  assert.equal(await page.locator('.metro-book').count(),0);
  assert.equal(await page.locator('.scrollwork').count(),0,'带路时残留旧卷端');
  await enter(null);
  assert.equal(walk.at(-1).target,walk.at(-1).pk,'带路未对准目标');
  // 面包坊的账只能查阅。回到议事厅与铁锚驿站后，才可办理相应事务。
  await enter('bakery');await click('tab:city');await click('sub:sea');
  await inspect('13-shop');
  assert.equal(await page.locator('[data-bay="flag:pier"]').count(),0);
  await click('go:civic');await enter(null,'back-civic');
  assert.equal(walk.at(-1).target,7405);
  await enter('pier');await click('tab:city');await click('sub:sea');
  await click('flag:pier');await click('seal:pier');
  assert((await state('驿站封航')).sea.manual);
  await click('unseal:pier');assert(!(await state('驿站解禁')).sea.manual);
  await click('sub:crew');await click('staff:spring');
  assert.equal(await page.locator('[data-bay="leave:spring"]').count(),0,'驿站不可改其他工种排班');
  await inspect('14-pier');
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('.metro-book,.scrollwork').count(),0);
  const report={start,passage,walk,history,panels};
  fs.writeFileSync(path.join(out,'ledger.json'),JSON.stringify(report,null,2));
  return {start,passage,walk,n:panels.length,checks:history.length};
}
runPlaytest(test,options).catch(e=>{console.error(e);process.exitCode=1;});
