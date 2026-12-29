// 在真实浏览器中由菜单、键盘、触控按钮制作和喝完，隔离存档。动画可按比例推进，结算走正式逻辑。
const {runPlaytest}=require('./playtest-browser.cjs'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const out=path.resolve(process.argv[2]||'dist/coffee-play');
const viewport={width:Number(process.argv[3])||1060,height:Number(process.argv[4])||704};
const narrow=viewport.width<785,quick=process.argv.includes('--quick'),ui=process.argv.includes('--ui'),natural=process.argv.includes('--live');
const opts={viewport,nativeGPU:process.env.DESKTOPIA_GPU==='1',setup:async page=>{
  page.on('console',e=>{if(e.type()==='error')console.error(e.text().slice(0,430));});
  page.on('pageerror',e=>console.error(e.stack?.slice(0,600)));
  page.setDefaultTimeout(18000);
}};
fs.mkdirSync(out,{recursive:true});
runPlaytest(async page=>{
  const tap=a=>page.locator('.coffee-book [data-cf="'+a+'"]').first().click();
  const key=k=>page.keyboard.press(k);
  const take=async name=>{await page.screenshot({path:path.join(out,name+'.png')});};
  const state=()=>page.evaluate(()=>{
    const f=PP.isle.fpState(),s=PP.COFFEE.record(),e=PP.econ.E();
    return {q:f?.q,job:f?.work?.verb,cup:s.cup,brew:s.brew,last:s.last,fav:s.favorite,amount:e.bag,
      fish:e.fish,n:s.count,done:s.history?.filter(x=>x.finished).length,history:s.history,fp:f?.p.action,
      target:f?.aim,where:PP.isle.dest(),auto:f?.auto?.i,goal:!!f?.mapGoal,manual:f?.cafeManual,err:f?._herr};
  });
  const panels=[];
  const menu=async name=>{
    await page.locator('.coffee-book').waitFor();
    const extent=await page.evaluate(async()=>{
      const root=document.querySelector('.coffee-book');
      await document.fonts.ready;
      for(const [target,face] of [['h2','Brush'],['.cf-drink','Ledger'],['.cf-sense','Ledger']]){
        const node=root.querySelector(target);if(!node)continue;
        if(!getComputedStyle(node).fontFamily.includes('Desktopia '+face)||![...document.fonts].some(f=>f.family.includes(face)&&f.status==='loaded'))
          throw Error('中文手写体未加载 '+target+'/'+face);
      }
      if(!getComputedStyle(root,'::before').backgroundImage.includes(PP.VELLUM))throw Error('纸张底纹缺失');
      const end=performance.now()+5200;let first;
      while(performance.now()<end){
        const f=PP.isle.fpState(),v=PP.COFFEE_UI.preview();
        if(f?._herr)throw Error(f._herr);
        if(f?.cafePage&&v&&f.cafePage===v&&v.seen===v.q&&v.available>108&&f._hero?.tastingPage===v){
          first??=f._hero.time;
          // 冷启动可能先等待地形，需从真正端起杯子的首帧计时。
          if(f._hero.time-first>.34&&performance.now()-v.at>400)break;
        }
        await new Promise(r=>setTimeout(r,35));
      }
      const view=PP.COFFEE_UI.preview();
      if(!view||view.seen!==view.q||view.available<110)throw Error('没有可见的游戏杯体 '+view?.available+' '+view?.q?.drink);
      // 读取 draw 的透视和画布已经实际采用的目标矩形，将握在掌中的杯面与把手逐点投回窗口。
      const sample=window.cupLens,f=PP.isle.fpState(),actor=f._hero;
      if(!sample?.box||sample?.actor!==actor||actor.tastingPage!==view)throw Error('没有实际提交预览的杯体');
      const body=actor.objects[0],{yaw,pitch,fov,eye}=sample.fp,cs=Math.cos(yaw),sn=Math.sin(yaw),
        cp=Math.cos(pitch),sp=Math.sin(pitch),tan=Math.tan(fov/2),[X,Y,W,H]=sample.box;
      const pos=body.shape.P,fr=body.transform;
      const ext={l:1e6,r:-1e6,t:1e6,b:-1e6};
      for(let i=0;i<pos.length;i+=3){
        const p=PP.TRAVEL_KIT.pt(fr,[pos[i],pos[i+1],pos[i+2]]),s=body.scale;
        const at=PP.EQUIPMENT.world(actor.frame,[body.at[0]+(p[2]-fr.p[2])*s,body.at[1]+(p[0]-fr.p[0])*s,body.at[2]+(p[1]-fr.p[1])*s]);
        const x=(at[0]-eye[0])*2.83/1.155,y=(at[1]-eye[1])*2.83/1.155,z=at[2]-eye[2];
        const flat=x*cs+y*sn,D=cp*flat+sp*z;
        const u=X+W*(.5+.5*(y*cs-x*sn)*sample.h/(D*tan*sample.w)),v=Y+H*(.5-.5*(cp*z-sp*flat)/(D*tan));
        ext.l=Math.min(ext.l,u);ext.r=Math.max(ext.r,u);ext.t=Math.min(ext.t,v);ext.b=Math.max(ext.b,v);
      }
      const area=PP.isle.rect(),paper=root.getBoundingClientRect();
      if(!(ext.l>=area.vx0-1&&ext.r<=paper.left+1&&ext.t>=area.vy0-1&&ext.b<=area.vy1+1&&ext.r-ext.l>=42))
        throw Error('杯身或提耳被纸页裁切 '+JSON.stringify({ext,area:[area.vx0,area.vy0,area.vx1,area.vy1],paper:paper.left,box:sample.box,eye,yaw,pitch,fov,frame:actor.frame.eye,at:body.at,scale:body.scale}));
      if(root.querySelector('img,.cf-art')||getComputedStyle(root).backgroundImage.includes('url('))throw Error('混入旧图片');
      const b=root.getBoundingClientRect();
      const wide=[...root.querySelectorAll('button,.cf-title,.cf-page,.cf-row,.cf-layout,.cf-trays>div,header,footer')].filter(q=>q.scrollWidth>q.clientWidth+1).map(q=>[q.getAttribute('data-cf')||q.className||q.tagName,q.scrollWidth,q.clientWidth]);
      const crop=root.querySelector('.cf-page').getBoundingClientRect();
      for(const action of root.querySelectorAll('.cf-fine,.cf-settings .cf-row button,.cf-drink')){
        const rect=action.getBoundingClientRect();
        if(rect.bottom>crop.bottom+1||rect.top<crop.top-1)throw Error('未显示完整 '+action.textContent+' '+[rect.top,rect.bottom,crop.top,crop.bottom]);
      }
      const visible=b.left>=0&&b.top>=0&&b.right<=innerWidth&&b.bottom<=innerHeight;
      return {bounds:[b.x,b.y,b.width,b.height],wide,visible,model:view.q.drink,clearance:view.available,ext};
    }).catch(async e=>{await take('failed-'+name);throw e;});
    await take(name);
    panels.push({name,...extent});
    if(!extent.visible||extent.wide.length)console.error('PLAYTEST check panel',name,extent);
  };
  const arrive=async()=>{
    if(!natural)await page.evaluate(()=>{
      const D=PP.isle.fpDebug,f=PP.isle.fpState();if(!f)return;
      let n=0;
      while((f.mapGoal||f.auto)&&n++<6000)D.tick(1/30);
    });
    try{await page.locator('.coffee-book').waitFor({timeout:natural?40000:4200});}
    catch(e){await take('failed-arrival');throw Error('没有到柜前 '+JSON.stringify(await state()));}
  };
  const k=async()=>{await key('k');await arrive();};
  const g=await page.evaluate(()=>{
    const env=PP.env.get();
    PP.env.get=()=>({...env,time:{...env.time,phase:'day'},fx:{}});
    PP.season=()=>'summer';Object.assign(PP.G.save.settings,{fpDist:0,fpHands:true,fpKeysHide:true,fpQ:'fine',fpFull:true,fpMouse:false});
    PP.setView('top');
    const e=PP.econ.E();
    // 入住时领到的三份材料必须已在背包里。开面板不补发，也不清掉保鲜批次。
    if(!e.coffee?.welcome||e.bag.beansMedium!==3||e.bag.coffeeDairy!==3)throw Error('入住材料缺失');
    e.fish=50;
    const draw=PP.g3.draw,paint=CanvasRenderingContext2D.prototype.drawImage;
    PP.g3.draw=function(scene,o,...args){
      const actor=PP.isle.fpState()?._hero;
      const src=draw.call(this,scene,o,...args);
      if(src&&actor?.tastingPage&&o?.fp&&!o.pickAt){
        window.cupLens={actor,src,fp:o.fp,w:o.w,h:o.h};
      }
      return src;
    };
    CanvasRenderingContext2D.prototype.drawImage=function(src,...r){
      const s=window.cupLens;
      if(s&&s.src===src&&r.length===4)s.box=r.slice();
      return paint.call(this,src,...r);
    };
    PP.menuRun('coffee');
    return {f:!!PP.isle.fpState(),v:PP.G.save.settings.mode};
  });
  assert(g.f,'桌面菜单没有进入第一人称');
  if(!natural)await page.evaluate(()=>{const D=PP.isle.fpDebug;D.rebuild();D.nav();});
  await arrive();await menu('latte');
  assert.equal(await page.locator('.cf-drink[aria-pressed=true]').getAttribute('data-cf'),'drink:latte');
  assert.equal((await state()).amount.beansMedium,3);
  assert.equal((await state()).amount.coffeeDairy,3);
  await tap('adjust');await menu('custom');
  await tap('art:heart');await menu('heart');
  await tap('art:leaf');await tap('adjust');
  await tap('drink:cappuccino');await menu('cappuccino');
  await tap('drink:icedLatte');await menu('icedLatte');
  await tap('drink:flash');await menu('flash');
  await tap('tab:1');await menu('pantry');
  await tap('tab:2');await menu('journalEmpty');
  await key('Escape');assert.equal(await page.locator('.coffee-book').count(),0);
  assert(await page.evaluate(()=>PP.isle.fpOn()));
  // 合卷时视场角和手柄方向都要交还。下一帧才看拾取，以免把菜单悬停当成世界拾取。
  await page.waitForFunction(()=>{
    const f=PP.isle.fpState();
    return f?._hero&&!f.cafePage&&!f._hero.tastingPage&&!f._hero.gaze;
  });
  const back=await page.evaluate(()=>{
    const D=PP.isle.fpDebug,f=PP.isle.fpState(),cam=D.camera();
    const fov=(PP.G.save.settings.fpFov||78)*Math.PI/180;
    if(Math.abs(cam.yaw-f.yaw)+Math.abs(cam.pitch-f.pitch)+Math.abs(cam.fov-fov)>.0001)throw Error('合卷后视线仍偏移');
    const hot=D.hot()?.pr?.id;
    if(hot!==PP.FORT.PK.coffee)throw Error('合卷后中央拾取错位 '+hot);
    const area=PP.isle.rect();
    return {yaw:cam.yaw,pitch:cam.pitch,fov:cam.fov,hot,x:(area.vx0+area.vx1)/2,y:(area.vy0+area.vy1)/2};
  });
  // 用刚才的准星位置点击场景里的实物。不得借菜单快捷键回到咖啡簿。
  await page.mouse.click(back.x,back.y);
  await arrive();
  await key('Escape');
  await page.waitForFunction(()=>!PP.isle.fpState()?.cafePage);
  fs.writeFileSync(path.join(out,'view.json'),JSON.stringify({back,panels},null,2));
  if(ui){
    assert.deepEqual(panels.filter(p=>!p.visible||p.wide.length),[]);
    return {g,panels};
  }
  const log=[];
  const checkJob=async(verb,shot,ratio=.56)=>{
    const job=await page.evaluate(({ratio,freeze})=>{
      const f=PP.isle.fpState(),w=f.work;
      if(!w?.cafeJob)return {err:'缺少工序',action:f.p.action,aim:f.aim,hot:PP.isle.fpDebug.hot()?.pr?.do,q:f.q,brew:PP.COFFEE.record().brew};
      if(freeze)w.t0=performance.now()-w.dur*ratio;
      return {verb:w.verb,held:PP.COFFEE.record().brew?.held,manual:f.cafeManual,yaw:f.yaw,pitch:f.pitch};
    },{ratio,freeze:!natural});
    if(job.verb!==verb){await take('expected-'+verb);throw Error('期望 '+verb+' 实际 '+JSON.stringify(job));}
    log.push(verb);
    if(shot){
      await page.waitForTimeout(natural?Math.max(50,Math.round((await page.evaluate(()=>PP.isle.fpState().work?.dur||500))*ratio)):110);
      await take(shot);
    }
    if(natural)await page.waitForFunction(v=>PP.isle.fpState()?.work?.verb!==v,verb);
    else await page.evaluate(v=>{
      const f=PP.isle.fpState(),w=f.work;
      if(w?.verb===v){w.t0=performance.now()-w.dur-1;PP.isle.fpDebug.tick(1/30);}
    },verb);
    assert(!(await state()).err,'手部渲染异常');
  };
  const testSip=async(drink,shoot=false)=>{
    let s=await state();
    assert.equal(s.cup?.drink,drink);
    assert(!s.brew);
    assert.equal(s.cup.sips,3);
    if(shoot){await page.waitForTimeout(360);await take('hold-'+drink);}
    for(let n=3;n>0;n--){
      if(n===2&&shoot){
        // 手头动作已归入世界菜单。用实际按钮开目录，再点“喝一口”，仍要拦住快速重复按键。
        await page.locator('.fphud [data-a=menu]').click();
        await page.locator('.fphud [data-a=sip]').click();
      }
      else await key('j');
      await key('j');
      await checkJob('sip',n===3&&shoot?'sip-'+drink:'');
      s=await state();
      assert.equal(s.cup?.sips||0,n-1);
    }
    assert.equal(s.cup,undefined);assert.equal(s.history[0].drink,drink);assert(s.history[0].finished);
  };
  await k();assert.equal((await state()).amount.coffeeDairy,3);
  await tap('favorite');
  assert.equal((await state()).fav.drink,'latte');
  await tap('start');
  const milkSteps=['grindBeans','tamp','espresso','steam','art'];
  for(const v of milkSteps)await checkJob(v,'latte-'+v);
  await testSip('latte',true);
  let s=await state();
  assert.equal(s.amount.beansMedium,2);assert.equal(s.amount.coffeeDairy,2);assert.equal(s.amount.coffeeGrounds,1);
  await k();await tap('drink:cappuccino');await tap('manual');await tap('start');
  for(const [i,v] of milkSteps.entries()){
    if(i===2){
      await k();await menu('halfway');await tap('resume');
    }else if(i){
      await key('e');
    }
    await checkJob(v,v==='art'||v==='steam'?'cap-'+v:'');
    if(i<4)assert((await state()).manual,'分步做不应自动跳过下一步');
  }
  await k();await menu('cup');await tap('put');
  assert.equal((await state()).cup.stowed,true);
  await key('j');assert.equal((await state()).cup.sips,3);
  await k();await tap('take');
  await testSip('cappuccino',true);
  await k();await tap('tab:2');await menu('journal');await tap('load:0');
  assert.equal(await page.locator('.cf-drink[aria-pressed=true]').getAttribute('data-cf'),'drink:cappuccino');
  s=await state();
  assert.equal(s.amount.beansMedium,1);assert.equal(s.amount.coffeeDairy,1);assert.equal(s.n,2);assert.equal(s.done,2);
  console.error('PLAYTEST 热拿铁和卡布奇诺制作成功，收藏、暂存、品饮和重做均通过');
  if(quick||natural)return {log,checks:panels.length,overflow:panels.filter(p=>!p.visible||p.wide.length)};
  await tap('start');await checkJob('grindBeans');
  await page.keyboard.down('s');
  await page.evaluate(()=>{for(let j=0;j<17;j++)PP.isle.fpDebug.tick(1/30);});
  await page.keyboard.up('s');
  s=await state();
  assert(!s.job,'走开应停下');assert.equal(s.brew?.at,1);assert.equal(s.amount.beansMedium||0,0);
  await k();await tap('cancel');await menu('refund');await tap('discard');
  s=await state();assert(!s.brew);assert.equal(s.amount.beansMedium,1);assert.equal(s.amount.coffeeDairy,1);
  await tap('drink:icedLatte');await tap('start');
  for(const v of ['grindBeans','tamp','espresso','art'])await checkJob(v,v==='art'?'iced-pour':'');
  await testSip('icedLatte');
  await k();await menu('outOfStock');
  await tap('buy:beansMedium');await tap('buy:coffeeDairy');
  s=await state();assert.equal(s.fish,46);assert.equal(s.amount.beansMedium,1);assert.equal(s.amount.coffeeDairy,1);
  await page.evaluate(()=>PP.econ.give('coffeeGreen',2));
  await tap('tab:1');await tap('roast:dark');await tap('roastOnly');await checkJob('roastBeans','roast');
  s=await state();assert.equal(s.amount.beansDark,5);assert.equal(s.amount.coffeeGreen,1);
  const more=[
    ['espresso',['grindBeans','tamp','espresso']],
    ['americano',['grindBeans','tamp','espresso','dilute']],
    ['icedAmericano',['grindBeans','tamp','espresso','dilute']],
    ['filter',['roastBeans','grindBeans','bloom','pour']],
    ['flash',['grindBeans','bloom','pour']]
  ];
  for(const [id,steps] of more){
    await k();await tap('drink:'+id);await tap('adjust');await tap('roast:'+(id==='filter'||id==='flash'?'light':'dark'));await tap('start');
    for(const v of steps)await checkJob(v,v==='pour'?id+'-pour':'');
    await testSip(id);
  }
  s=await state();
  assert.equal(s.n,8);assert.equal(s.done,8);assert.equal(s.amount.beansDark,2);
  assert.equal(s.amount.coffeeGreen||0,0);assert.equal(s.amount.beansLight,3);assert.equal(s.amount.coffeeGrounds,8);
  await k();await tap('tab:2');await menu('journalFull');await tap('recall');
  await tap('start');await checkJob('grindBeans');await checkJob('tamp');
  await k();await menu('resume');
  const save=await page.evaluate(()=>{PP.save.write();return localStorage.getItem('pixelpets.save.v1');});
  const freshPage=await page.context().browser().newPage({viewport});
  const errors=[];
  try{
    freshPage.on('pageerror',e=>errors.push(e.message));
    freshPage.on('console',e=>{if(e.type()==='error')errors.push(e.text());});
    await freshPage.addInitScript(raw=>{
      const oldDate=Date;
      window.Date=class extends oldDate {
        constructor(...args){if(args.length)super(...args);else super(oldDate.now()+86400000);}
        static now(){return oldDate.now()+86400000;}
      };
      localStorage.setItem('pixelpets.save.v1',raw);
    },save);
    await freshPage.goto(page.url());
    await freshPage.waitForFunction(()=>window.PP?.started);
    await freshPage.evaluate(()=>{
      PP.menuRun('coffee');const D=PP.isle.fpDebug;D.rebuild();D.nav();
      const f=PP.isle.fpState();let n=0;while((f.mapGoal||f.auto)&&n++<4100)D.tick(1/30);
    });
    await freshPage.locator('.coffee-book [data-cf=resume]').click({timeout:6800});
    const after=await freshPage.evaluate(()=>{
      const s=PP.COFFEE.record(),f=PP.isle.fpState(),verbs=[];
      for(let i=0;i<6&&f.work?.cafeJob;i++){
        verbs.push(f.work.verb);f.work.t0=performance.now()-f.work.dur-10;PP.isle.fpDebug.tick(1/30);
      }
      return {verbs,cup:s.cup,n:s.count,bag:PP.econ.E().bag};
    });
    assert.deepEqual(after.verbs,['espresso','steam','art']);assert.equal(after.n,9);assert.equal(after.cup.drink,'latte');assert.equal(after.bag.coffeeGrounds,9);
    assert.equal(after.bag.beansMedium||0,0);assert.equal(after.bag.coffeeDairy||0,0);
    assert.deepEqual(errors,[]);
  }finally{await freshPage.close();}
  const overflow=panels.filter(p=>!p.visible||p.wide.length);assert.deepEqual(overflow,[]);
  return {drinks:s.n,done:s.done,steps:log.length,panels:panels.length,overflow,refund:true,restart:true};
},opts).catch(e=>{console.error(e);process.exitCode=1;});
