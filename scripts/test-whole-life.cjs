// 从空档走正式的起始伙伴、版本上手指南、桌宠和三维入口。只模拟桌面桥接与日历，不注入物资、位置或主角。
// DESKTOPIA_GPU=1 node scripts/test-whole-life.cjs ../Desktopia-evidence/B9/life [--hat|--fish|--garden|--menu|--ring|--market|--home|--guest] [--natural] [--small]
// --ring 检查当前的三项桌宠工具。--guest 不再额外领养，实际跟着榛果去森林并回家。
// --guest 可加 --follow 换跟随视角，加 --snap 在穿门第一刻按 Q、重开，加 --takeover 测手动接管。
// --guest --follow --lens-audit 对照每帧真实眼点、相机与主角提交的头部网格。
// 默认和 --hat 也可加 --follow。面包的烘盖由炉台自动闭合与揭开，仅投料、翻拌和端锅按 E。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const guideBounds=require('./guide-bounds.cjs');
const kitchenSteps=require('./kitchen-steps.cjs');
const dir=path.resolve(process.argv.slice(2).find(s=>!s.startsWith('--'))||'../Desktopia-evidence/B9/life');
const option=flag=>process.argv.includes('--'+flag);
const version=require('../package.json').version;
const routes=['hat','fish','garden','menu','ring','market','home','guest'].filter(option);
assert(routes.length<=1,'一次只走一条路线，每次以独立空档开始');
const url=pathToFileURL(path.resolve(__dirname,'../renderer/index.html')).href;
const viewport={width:1176,height:786};
async function run(){
  if(process.env.DESKTOPIA_GPU!=='1')throw Error('先启用硬件加速再运行这轮测试');
  const report={started:new Date().toISOString(),version,route:routes[0]||'default',options:process.argv.filter(a=>a.startsWith('--')),
    checks:[],walks:[],layouts:[],insets:[],purchases:[],errors:[],passed:false};
  let starter;
  fs.mkdirSync(dir,{recursive:true});
  const record=()=>fs.writeFileSync(path.join(dir,'report.json'),JSON.stringify(report,null,2)+'\n');
  const browser=await chromium.launch({headless:true,executablePath:process.env.BROWSER_PATH||undefined,
    ignoreDefaultArgs:['--enable-unsafe-swiftshader'],args:['--disable-background-networking','--disable-software-rasterizer']});
  const page=await browser.newPage({viewport});
  page.setDefaultTimeout(15000);
  const js=(fn,v)=>page.evaluate(fn,v);
  const wait=(fn,arg=null,timeout=22000)=>page.waitForFunction(fn,arg,{polling:125,timeout});
  const one=s=>page.locator(s).first();
  const click=sel=>one(sel).click();
  const press=k=>page.keyboard.press(k);
  const select=(sel,value)=>one(sel).selectOption(String(value));
  const journal='.journal-book';
  const sidebar=k=>click('.jr-tabs [data-topic="'+k+'"]');
  const pick=value=>select('.jr-hero [data-pick]',value);
  const bay=k=>click('.metro-book [data-bay="'+k+'"]');
  const action=(k,contains)=>page.locator('[data-kind="'+k+'"]').filter({hasText:contains}).first().click();
  const item=id=>js(k=>PP.econ.count(k),id);
  const pause=ms=>page.waitForTimeout(ms);
  const check=(name,info)=>{
    report.checks.push({name,time:new Date().toISOString(),info});record();console.log('通过',name,JSON.stringify(info??''));
  };
  const shot=async name=>{
    await js(()=>Promise.all([...document.images].map(e=>e.decode().catch(()=>null))));
    await pause(120);
    await page.screenshot({path:path.join(dir,name+'.png'),animations:'disabled',omitBackground:true,timeout:14000});
  };
  const layout=async (name,target=journal)=>{
    const result=await js(({name,target})=>{
      const el=document.querySelector(target);
      if(!el)throw Error('没有找到 '+target);
      const r=el.getBoundingClientRect(),wide=[];
      for(const child of el.querySelectorAll('.jr-leaf,.jr-actions,.jr-list,.jr-picks,.mb-checklist,.mb-main,.mb-head,.mb-detail,.mb-step,.mb-nav,button')){
        if(child.clientWidth&&child.scrollWidth>child.clientWidth+3)
          wide.push([child.className,child.innerText.slice(0,26),child.scrollWidth-child.clientWidth]);
      }
      return {name,w:innerWidth,h:innerHeight,safe:PP.safeB(),x:r.x,y:r.y,right:r.right,bottom:r.bottom,wide};
    },{name,target});
    report.layouts.push(result);
    assert(result.x>=-.5&&result.y>=-.5&&result.right<=result.w+.5&&result.bottom<=result.safe+1,JSON.stringify(result));
    assert.deepEqual(result.wide,[],JSON.stringify(result));return result;
  };
  const sizes=async (name,target=journal)=>{
    for(const [width,height] of [[398,624],[706,418],...(option('small')?[[412,338]]:[])]){
      await page.setViewportSize({width,height});await pause(320);
      await shot(name+'-'+width);await layout(name+'-'+width,target);
    }
    await page.setViewportSize(viewport);await pause(280);
  };
  const inspect=()=>js(()=>{
    const p=window.PP;if(!p?.started)return {ready:false};
    const f=p.isle.fpState(),h=f&&p.isle.fpDebug.hot(),s=p.G.save,j=p.journal;
    return {mode:s.settings.mode,pos:j.here(),view:p.curView(),lastPoint:s.settings.worldPoint,guide:p.GUIDE.active(),hot:h&&[h.k,h.pk,h.label],q:f?.q,
      debug:f&&{keys:[...f.keys],swim:f.swim,look:p.isle.looking(),who:f.p?.d?.id,wild:f.p?.d?.wild,
        nav:p.isle.fpDebug.warmSt(),age:p.G.t,goal:[f.mapGoal?.id,f.mapGoal?.site?.pk,f.mapGoal?.address?.pk],
        last:f.last,scene:performance.now(),hud:p.hud?.isOpen?.(),modal:p.ui.modalOpen(),focus:document.hasFocus()},
      auto:!!f?.auto,map:!!f?.mapGoal,bank:f?.bankAim?.id,users:j.companions(),
      panel:document.querySelector('.sf-guide,.walk-card,.journey-family,.journey-care,.journal-book,.ecopanel,.metro-book,.souvenir-book,.seedpick')?.innerText?.slice(0,450),
      last:j.read().rows?.slice(0,3),flags:s.flags?.journalWelcome};
  });
  const point=()=>js(()=>{
    const f=PP.isle.fpState(),q=f?.q;
    return q?{actor:f.p.d.id,dest:PP.isle.dest(),u:q.u,v:q.v,lv:q.lv,z:q.z,swim:!!f.swim}:null;
  });
  function samePlace(a,b){
    assert(a&&b&&a.actor===b.actor&&a.dest===b.dest&&a.lv===b.lv&&!!a.swim===!!b.swim&&
      Math.hypot(a.u-b.u,a.v-b.v)<.15&&Math.abs(a.z-b.z)<.7,JSON.stringify({expected:a,actual:b}));
  }
  async function hover(){
    await wait(()=>{
      const p=PP.mainPet();
      return PP.isMinimal()&&PP.journal.activePet()===p&&p&&!p.held&&!p.doorBusy()&&!p.airborne;
    });
    for(let n=0;n<7;n++){
      const p=await js(()=>{const h=PP.mainPet();return [h.x,Math.max(1,h.y-11*PP.G.S)];});
      await page.mouse.move(...p);await pause(425);
      if(await one('.hoverbar [data-h=expand]').isVisible())return;
    }
    throw Error('停在伙伴身上，未显示「展开世界」');
  }
  async function expand(){
    if(await js(()=>PP.isle.fpOn()))return;
    if(await js(()=>PP.isMinimal())){
      await hover();await click('.hoverbar [data-h=expand]');
    }else{
      await wait(()=>PP.scene.active()&&!PP.scene.hidden()&&PP.scene.vrect());
      const xy=await js(()=>{const b=PP.scene.vrect();return [(b.x0+b.x1)/2,(b.y0+b.y1)/2];});
      await page.mouse.move(...xy);await click('.sdock:not([inert]) [data-h=expand]');
    }
    await wait(()=>PP.isle.fpOn()&&!!PP.isle.fpState()?.q&&!PP.WORLD_WINDOW.spherical()&&!PP.JOURNEY.busy(),null,80000);
    await one('.fpbar [data-a=out]').waitFor();
  }
  async function openBook(){
    if(await one(journal).isVisible())return;
    await expand();
    await press('n');await one(journal).waitFor();
    assert.equal(await page.locator(journal).count(),1);
  }
  async function shelf(topic){
    await openBook();
    if(!await one('.jr-tabs').isVisible())await click('[data-page=today]');
    await sidebar(topic);assert.equal(await js(()=>PP.journal.current()),topic);
  }
  async function mini(expected){
    await wait(()=>{
      const h=PP.mainPet();
      return PP.isMinimal()&&h&&PP.journal.activePet()===h&&!h.doorBusy()&&!h.airborne&&!h.held&&
        h._stamp&&!PP.G.isle&&!PP.isle.fpOn()&&!PP.GUIDE.active()&&!PP.JOURNEY.busy()&&!PP.ui.modalOpen();
    });
    await page.mouse.move(15,12);await pause(390);
    const s=await js(()=>{
      const S=PP.G.save.settings,h=PP.mainPet(),c=document.getElementById('stage');
      const rgba=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
      let visible=0;for(let i=3;i<rgba.length;i+=4)if(rgba[i]>=128)visible++;
      return {id:h.d.id,ids:PP.G.pets.map(p=>p.d.id),main:S.mainId,mini:S.miniMain,
        xy:[h.x,h.y],cover:visible/(c.width*c.height),world:S.worldPoint,open:S.journeyOpen,crystal:S.planetView,
        scene:PP.scene.active(),controls:document.querySelectorAll('.world-frame,.journey-tools,.traveler-seal,.sdock,.dg-in-world,.walk-card,.sf-guide,.journal-book').length};
    });
    assert.deepEqual([s.id,s.main,s.mini,...s.ids],[expected,expected,expected,expected]);
    assert(!s.open&&!s.crystal&&!s.scene&&!s.controls&&s.cover>0&&s.cover<.05,JSON.stringify(s));
    await verifyLeftIsland('收回极简');return s;
  }
  async function walk(place,kind,pk){
    const start=Date.now();
    await wait(site=>PP.isle.dest()===site&&PP.isle.fpOn(),place,70000);
    // 只记录寻路进度，行走和碰撞交由正常帧循环。
    const monitor=setInterval(async()=>{
      const state=await inspect().catch(()=>null);
      if(state?.map)console.log('导航尚在等待',JSON.stringify(state.debug));
    },6500);
    try{await wait(({place,kind,pk})=>{
      const i=PP.isle,f=i.fpState();
      if(!f||i.dest()!==place||f.auto||f.mapGoal)return false;
      if(kind==='shore')return f.bankAim?.id===place;
      const h=i.fpDebug.hot();
      return h&&(!kind||h.k===kind)&&(pk==null||h.pk===pk);
    },{place,kind,pk},34000);
    }finally{clearInterval(monitor);}
    const {q,hot,bank,debug}=await inspect();
    const tr={place,kind,pk,q,hot,bank,nav:debug?.nav,ms:Date.now()-start};report.walks.push(tr);
    console.log('步行抵达',JSON.stringify(tr));
    return tr;
  }
  async function invite(name,species){
    await shelf('desk');await click('.jr-company [data-kind=adopt]');
    const matching=await js(k=>PP.SPECIES[k]?.name,species);
    assert(matching,'无对应物种 '+species);
    await one('.adopt input[type=search]').fill(matching);
    await click('.adopt .card[data-species="'+species+'"]');
    await one('.adopt input.name').fill(name);await click('.adopt .go');
    await wait(n=>PP.journal.companions().some(q=>q.name===n&&!q.wait),name);
    if(await one('.journey-family').isVisible()){
      await press('Escape');await one('.journey-family').waitFor({state:'detached'});
    }
    const pet=await js(n=>{const p=PP.mine().find(o=>o.name===n);return {id:p.d.id,species:p.d.species};},name);
    assert.equal(pet.species,species);assert.notEqual(pet.id,starter.id);
    await shelf('desk');await select('.jr-company [data-main]',pet.id);
    await wait(id=>PP.journal.activePet()?.d.id===id&&PP.G.save.settings.mainId===id&&
      PP.mainPet()?.d.id===id&&PP.isle.fpState()?.p.d.id===id,pet.id);
    assert.equal(await js(()=>PP.mine().length),2);
    return pet.id;
  }
  async function reload(days){
    if(days)await js(n=>{sessionStorage.lifeDays=String(Number(sessionStorage.lifeDays||0)+n);},days);
    await page.reload({waitUntil:'domcontentloaded',timeout:90000});await wait(()=>window.PP?.started,null,70000);
    assert(!await js(()=>window.lifeEmpty));
    await pause(690);
    const identity=await js(()=>({starter:PP.G.save.flags.starter,guide:PP.G.save.settings.guideVersion,
      invited:!!PP.G.save.flags.journalWelcome,onboard:PP.onboard.waiting()}));
    assert.deepEqual(identity,{starter:starter.id,guide:version,invited:true,onboard:false});
    if(await js(()=>PP.G.save.settings.journeyOpen))await wait(()=>PP.isle.fpOn()&&!PP.JOURNEY.busy(),null,65000);
  }
  const stable=()=>js(()=>{
    const j=PP.journal,e=j.econ(),r=j.read(),s=PP.G.save.settings;
    return {main:s.mainId,mini:s.miniMain,people:j.mine().map(p=>[p.d.id,p.name,p.d.outfit,p.d.trip?.ticket]),
      fish:e.fish,bag:e.bag,owned:e.owned,goals:r.projects,meal:e.cooked,stamps:j.places(),
      sent:e.cards?.map(x=>[x.id,x.scene,x.t]),letters:e.mail?.map(x=>[x.id,x.card]),
      returns:r.rows?.filter(x=>x.kind==='return').length,photos:r.photos?.map(x=>[x.name,x.place,x.caption,x.food,x.outfit,!!x.star]),
      // 常温点心的可选 chill 字段为 undefined，写进存档时省略。只把篮子转成真实存档格式。
      basket:JSON.parse(JSON.stringify(j.picnic.basket())),lamp:e.keepsakes?.forest,kept:j.memory('forest'),
      spot:e.layout?.find(q=>PP.FURN.D[q.f]?.souvenir==='forest')};
  });
  async function welcome(){
    await wait(()=>window.PP?.started&&PP.GUIDE?.active()&&!!document.querySelector('.sf-guide'));
    const start=await js(()=>{
      const g=PP.G,h=PP.mainPet(),S=g.save.settings;
      return {blank:window.lifeEmpty,version:S.guideVersion,owned:PP.mine().length,newPet:g.save.flags.starter,
        id:h?.d.id,species:h?.d.species,name:h?.name,leader:S.mainId,tiny:PP.isMinimal(),first:!g.save.flags.journalWelcome};
    });
    assert(start.id&&start.id===start.newPet&&start.id===start.leader);
    assert.deepEqual(start,{blank:true,version,owned:1,newPet:start.id,id:start.id,species:'cat',name:'榛果',leader:start.id,tiny:true,first:true});
    starter=start;
    await shot('00-hello');await layout('初次上手指南','.sf-guide');await sizes('00-hello','.sf-guide');
    await click('[data-guide=pat]');
    assert((await one('.dg-aside').innerText()).includes(start.name));
    for(let n=0;n<4;n++){
      assert.equal(await one('.dg-book').getAttribute('data-page'),String(n));
      if(n===3)assert.match(await one('[data-guide=next]').innerText(),/进世界试试/);
      await click('[data-guide=next]');
    }
    const mark=k=>one('.fpbar [data-a='+k+'].dg-target').waitFor({state:'visible',timeout:65000});
    await mark('view');const initial=await point();
    assert.equal(initial.actor,start.id);assert.equal(initial.dest,null);
    const driver=await js(()=>{
      const gl=PP.g3.canvas().getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info');
      return ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'';
    });
    assert(driver&&!/swiftshader|llvmpipe|software|basic render/i.test(driver),driver);
    report.gpu=driver;
    report.insets.push(await guideBounds(page,'换视角'));
    await shot('00-look');await press('v');await mark('map');
    report.insets.push(await guideBounds(page,'打开地图'));await press('Tab');
    await wait(()=>PP.isle.fpDebug.mapState()&&document.querySelector('.dg-in-world')?.textContent.includes('收起地图'));
    report.insets.push(await guideBounds(page,'收起地图',{map:true}));
    await shot('00-map');await press('Tab');await mark('out');samePlace(initial,await point());
    report.insets.push(await guideBounds(page,'收回桌面'));
    await press('q');const folded=await mini(start.id);samePlace(initial,folded.world);
    await shot('00-minimal');check('空档自动获得榛果，按上手指南换视角、看地图、收回透明桌宠',{...start,driver,initial});
    await expand();samePlace(initial,await point());
    await one('.walk-invite [data-start=walk]').waitFor();
    assert.equal(await page.locator('[data-start]:visible').count(),1);
    assert.equal(await page.locator('.sf-guide,.dg-in-world').count(),0);
    await shot('00-forest-invite');
    if(option('guest'))await forestWalk();
    else await click('.walk-invite [data-walk-pause]');
    await wait(()=>!PP.onboard.waiting()&&!PP.firstWalk.active());
    if(option('follow')&&!option('guest')){
      const following=()=>js(()=>PP.G.save.settings.fpDist>.49&&!PP.G.save.settings.worldHigh);
      for(let n=0;n<3&&!await following();n++)await press('v');
      assert(await following(),'未切换到跟随视角');
    }
    check('重新展开保持原位，只提示一次初次散步');
  }
  async function forestWalk(){
    if(option('lens-audit'))await js(()=>{
      // 只记录正式绘制。捕捉批次会绕开 m.p，所以同时数索引、独立顶点以及回退的非索引顶点。
      const body=PP.FOLK_BODY,put=body.putHero;
      window.lensPass=[];
      body.putHero=function(m,p,f,eyes){
        const fp=PP.isle.fpState(),cam=fp?._cam,hero=fp?._hero;
        if(!cam||!hero||hero.frame!==f||p!==fp.p||!document.querySelector('.walk-card'))
          return put.apply(this,arguments);
        const cap=m.capturePet,before=m.p.length,batches=[];
        if(cap)m.capturePet=function(t){
          const ok=cap.apply(this,arguments);
          batches.push({head:f.face?.headMesh?.t===t,indexed:t.I.length,vertices:t.C.length/3,ok});return ok;
        };
        let result;
        try{result=put.apply(this,arguments);}finally{if(cap)m.capturePet=cap;}
        const info=PP.PROTAGONIST.report(hero);delete info.signature;
        const d=PP.isle.fpDebug,place=PP.isle.dest(),local=d.portalLocal(fp.q,d.portalFrame(place));
        window.lensPass.push({t:performance.now(),step:document.querySelector('.walk-card')?.dataset.step,
          place,local,cam:{eye:[...cam.eye],yaw:cam.yaw,pitch:cam.pitch,third:cam.third,tight:cam.tight},q:{...fp.q},
          gap:Math.hypot(...cam.eye.map((n,i)=>n-hero.eyeWorld[i])),hero:info,eyes,result,
          batches,fallback:(m.p.length-before)/3,head:f.face?.headMesh?.P.length/3});
        if(window.lensPass.length>320)window.lensPass.shift();
        return result;
      };
    });
    const gate=()=>js(()=>{
      const i=PP.isle,id=i.dest(),d=i.fpDebug,f=i.fpState(),p=d.portalFrame(id),pov=d.cam();
      return {id,...d.portalLocal(f.q,p),moving:!!f.through,blocked:d.blocked(f.q.u,f.q.v,f.q.z),
        third:pov.third,eye:pov.eye,reach:d.fpRange({k:id?'dgate':'gate'}),yaw:f.yaw};
    });
    const probe=async()=>{
      const snap=option('snap');
      await page.waitForFunction(()=>PP.isle.dest()==='forest'&&!!PP.isle.fpState()?.through?.exit,null,{polling:'raf',timeout:18000});
      const before=await gate();
      assert(before.moving&&before.id==='forest'&&before.depth> -2.6&&!before.blocked,JSON.stringify(before));
      if(snap){
        await press('q');const folded=await mini(starter.id);
        assert.equal(folded.world.dest,'forest');
        await shot('walk-fold-during');await reload();await mini(starter.id);
        await expand();await pause(290);await shot('walk-resume-at-gate');
        const after=await gate(),reopened=await point();
        const saved=await js(q=>{
          const d=PP.isle.fpDebug;
          return d.portalLocal(q,d.portalFrame('forest'));
        },folded.world);
        assert.equal(after.id,'forest');assert.equal(reopened.actor,starter.id);assert(!after.moving&&!after.blocked);
        // 仅此处故意停在门里。重启后门合拢，若与实体相交应沿法线退出，横向不得偏移。
        assert(Math.abs(after.depth-Math.min(saved.depth,-.455))<.02&&Math.abs(after.side-saved.side)<.02,
          JSON.stringify({saved,after}));
        check('穿门瞬间收回后仍在林边，合门只在碰撞时沿门外法线让位',{before,saved,after});
        await openBook();await click('[data-jr=walk]');
      }else{
        await page.keyboard.down('ArrowLeft');
        try{await page.waitForFunction(()=>!PP.isle.fpState()?.through,null,{polling:'raf',timeout:1000});}
        finally{await page.keyboard.up('ArrowLeft');}
        const stopped=await gate();await pause(430);const after=await gate();
        assert(!after.moving&&after.depth> -2.99&&Math.abs(after.depth-stopped.depth)<.025&&
          Math.abs(stopped.yaw-before.yaw)>.001,JSON.stringify({before,stopped,after}));
        await shot('walk-key-stop');check('穿门中按方向键接管，无多走一步或自动重启',{before,stopped,after});
      }
    };
    const go=async name=>{
      const selector='.walk-card[data-step="'+name+'"] [data-walk-next]';
      await one(selector).waitFor({timeout:62000});
      const at=await point();assert.equal(at.actor,starter.id);
      report.insets.push(await guideBounds(page,name,{walk:true}));
      const room=await gate(),arrived=name==='history'||name==='track'&&!option('snap')&&!option('takeover');
      if(arrived)assert(room.depth<=-3.075&&room.depth>=-3.45&&!room.blocked&&!room.moving&&!room.reach,JSON.stringify(room));
      if(['open','reopen','through','return'].includes(name))assert(!room.reach&&room.depth<-.449,JSON.stringify(room));
      report.walks.push({guide:name,place:at.dest||'castle',label:await one(selector).innerText(),at,room});
      if(option('lens-audit')&&['open','through','track','return','history'].includes(name)){
        await pause(620);
        const log=await js(()=>window.lensPass.splice(0));
        fs.writeFileSync(path.join(dir,'lens-'+name+'.json'),JSON.stringify(log));
        const steady=log.filter(a=>a.step===name&&Math.hypot(a.q.u-at.u,a.q.v-at.v)<.01);
        assert(steady.length,'没有收到主角绘制帧');
        const absent=r=>!r.result||!r.head||r.eyes&&(r.gap>1||r.cam.third>=.6)||
          !r.eyes&&!r.batches.some(b=>b.head&&b.ok&&b.indexed>0)&&r.fallback===0;
        const last=steady.at(-1),stats={name,n:steady.length,frames:log.length,
          missing:log.filter(absent).length,stationary:steady.filter(absent).length,
          eyes:last.eyes,third:last.cam.third,gap:last.gap,batches:last.batches};
        (report.lens??=[]).push(stats);record();console.log('lens '+name,JSON.stringify(stats));
      }
      await shot('walk-'+name);
      if(name==='open'||name==='reopen')await press('e');else await click(selector);
      if(name==='through'&&(option('snap')||option('takeover')))await probe();
    };
    await click('.walk-invite [data-start=walk]');
    await one('.walk-card[data-step=gate]').waitFor({timeout:50000});
    const mode=()=>js(()=>{const s=PP.G.save.settings;return s.worldHigh?'high':s.fpDist>.49?'follow':'eyes';});
    const wanted=option('follow')?'follow':'eyes';
    for(let n=0;n<3&&await mode()!==wanted;n++)await press('v');
    assert.equal(await mode(),wanted);
    await click('.walk-card [data-walk-pause]');await one('.walk-card').waitFor({state:'detached'});
    await openBook();await click('[data-jr=walk]');
    for(const id of ['gate','open','through','track','observe','back'])await go(id);
    await one('.walk-card:is([data-step=return],[data-step=reopen])').waitFor({timeout:60000});
    if(await one('.walk-card[data-step=reopen]').isVisible())await go('reopen');
    await go('return');await go('history');await one('.jr-arrived img').waitFor();
    const w=await js(()=>PP.firstWalk.read());
    assert(w.done&&w.home&&!w.on&&w.event.id==='deer'&&w.event.place==='forest'&&w.shot?.startsWith('data:image/webp'));
    assert.equal((await point()).dest,null);
    await shot('walk-account');await click('[data-jr=close]');
    if(option('lens-audit')){
      assert.equal(report.lens.length,5);
      assert(!report.lens.some(s=>s.missing),'相机已经离开双眼，主角却没有头部网格 '+JSON.stringify(report.lens));
      if(option('follow')&&!option('snap')&&!option('takeover'))for(const name of ['track','history']){
        const a=report.lens.find(s=>s.name===name);
        assert(!a.eyes&&a.third>=.6,'跟随视角过门后不能留在眼内 '+JSON.stringify(a));
      }
    }
    check('不用另领养，从散步途中暂停，按 N 找回步骤，遇鹿、返家并翻看相片',{event:w.event,photoBytes:Buffer.byteLength(w.shot.split(',')[1],'base64')});
  }
  async function finish(){
    if(await one(journal).isVisible())await press('Escape');
    if(!await js(()=>PP.isMinimal())){
      await expand();await press('q');
    }
    const id=await js(()=>PP.mainPet().d.id);
    const folded=await mini(id);assert.equal(folded.world?.actor,id);
    const before=await stable();
    await shot('90-fold');await reload();
    const saved=await mini(id);samePlace(folded.world,saved.world);
    assert.deepEqual(await stable(),before);
    await shot('91-reopened');await expand();
    const reopened=await point();samePlace(folded.world,reopened);
    await pause(970);assert(!await js(()=>PP.onboard.waiting()||PP.firstWalk.active()||PP.ui.modalOpen()));
    await shot('92-resume');await click('.fpbar [data-a=out]');
    const end=await mini(id);samePlace(reopened,end.world);
    await shot('93-minimal');check('极简退出重开，主角、物资和记忆不变，再展开回到同一处，收回无残页',{id,reopened,alpha:[folded.cover,saved.cover,end.cover]});
  }
  async function ring(name){
    await hover();await pause(140);
    const state=await js(()=>{
      const p=PP.mainPet(),[x,y]=p.headPos,h=6*PP.G.S*(p.scaleMul||1);
      const buttons=[...document.querySelectorAll('.hoverbar.jy-pair button')].map(b=>{
        const r=b.getBoundingClientRect();
        const cx=r.left+r.width/2,cy=r.top+r.height/2;
        return {id:b.dataset.h,label:b.innerText.trim(),x:r.left,y:r.top,right:r.right,bottom:r.bottom,
          hit:b.contains(document.elementFromPoint(cx,cy)),inside:r.x>=0&&r.y>=0&&r.right<=innerWidth&&r.bottom<=innerHeight};
      });
      let face=Infinity,gap=Infinity;
      for(const [n,b] of buttons.entries()){
        face=Math.min(face,Math.hypot(Math.max(0,b.x-x,x-b.right),Math.max(0,b.y-y,y-b.bottom))-h);
        for(const c of buttons.slice(n+1))gap=Math.min(gap,Math.max(b.x-c.right,b.y-c.bottom,c.x-b.right,c.y-b.bottom));
      }
      return {buttons,head:[x,y],face,gap};
    });
    await shot(name);
    assert.deepEqual(state.buttons.map(b=>[b.id,b.label]),[['expand','展开世界'],['care','照料'],['planet','水晶球']]);
    assert(state.buttons.every(b=>b.inside&&b.hit)&&state.face>=0&&state.gap>=0,JSON.stringify(state));
    await click('.hoverbar [data-h=care]');await one('.journey-care').waitFor();
    await press('Escape');await one('.journey-care').waitFor({state:'detached'});
    assert(await js(()=>PP.isMinimal()&&!PP.ui.modalOpen()));check(name,state);
  }
  async function corner(){
    const id=await invite('松子','dog');
    await action('view','在桌面陪我');await mini(id);await ring('01-start');
    for(const [k,side] of [['02-left',-1],['03-right',1]]){
      await page.mouse.move(15,12);await pause(455);
      const [x,y,a,b]=await js(left=>[...PP.mainPet().headPos,left?36:innerWidth-36,PP.G.ground-24*PP.G.S],side<0);
      await page.mouse.move(x,y);await page.mouse.down();
      await page.mouse.move(a,b,{steps:24});await pause(180);await page.mouse.move(a,b);
      await page.mouse.up();await pause(530);
      await ring(k);
      assert(await js(left=>left?PP.mainPet().x<98:innerWidth-PP.mainPet().x<98,side<0));
    }
    await shelf('picnic');
    await click('.jr-pantry [data-kind=pack]');await pick('desktop');await action('view','去桌面小景');
    await wait(()=>PP.curView()==='band'&&PP.scene.active()&&!PP.scene.hidden()&&document.querySelector('.journal-book [data-kind=spread]'));
    await shot('04-diorama');await press('Escape');await openBook();await shot('05-back');
    check('两侧屏幕边都能照料，主动去桌面小景后可再展开，按 N 找回手记');
  }
  // 选中的主角、麦田、工作间、柜台和照片吃的是同一份库存。
  async function strawHat(){
    await sidebar('desk');await action('panel','做一顶帽子');
    await click('[data-plan=straw]');
    assert.equal(await js(()=>PP.journal.shopping().missing.find(q=>q.id==='wheat').n),4);
    for(let k=0;k<2;k++){
      await shot('04-pick-'+k);await click('[data-field=wheat]');
      await walk('farm','country',7100+k);await shot('04-wheat-'+k);
      await press('e');await wait(n=>PP.econ.count('wheat')===n,(k+1)*2);
      await openBook();await sidebar('city');
    }
    await click('[data-project=straw]');await shot('05-hat-material');
    await click('[data-craft="1"]');
    assert.equal(await item('wheat'),0);assert(!await js(()=>PP.journal.hasProject('craft','straw')));
    await click('.ex-split aside [data-tab=pet]');
    await click('[data-wear=straw]');await click('.ex-journal');
    await sidebar('desk');await shot('06-hat-on');
    assert.equal(await js(()=>PP.journal.activePet()?.d.outfit),'straw');
    check('从麦田收四份麦子、编帽、给主角戴上');
  }
  async function shopping(){
    await sidebar('home');await pick('forest');await click('[data-kind=addProject]');
    await sidebar('meal');await pick('milkbread');await click('[data-kind=addProject]');
    const plans=await js(()=>PP.journal.shopping());
    assert.deepEqual(plans.jobs.map(q=>q.id),['forest','milkbread']);
    assert.equal(plans.missing.length,4);assert.equal(plans.cash,30);
    assert.equal(new Set(plans.missing.map(q=>q.pk)).size,3);
    check('合并面包和旅行灯的缺料',{cash:plans.cash,estimate:plans.cost,parts:plans.missing.map(q=>[q.id,q.n,q.pk])});
    await shot('11-list');await layout('采购单');await sizes('11-list');
    // 此时重新打开，保留采购意向和在途伙伴。让保存由游戏的 beforeunload 完成。
    const before=await stable();await reload(0);
    assert.deepEqual(await stable(),before);
    await openBook();await sidebar('city');
    assert.equal(await one('.jr-projects').locator('[data-project]').count(),2);
    check('尚未付款的采购单和未到期的旅行重开后都在');
    let id='freshmilk',counter=null;
    await click('[data-part=freshmilk]');
    for(let k=0;k<plans.missing.length;k++){
      const sale=plans.missing.find(x=>x.id===id);assert(sale,id);
      if(counter!==sale.pk){
        await walk('metro','harbor',sale.pk);await shot('12-store-'+sale.pk);await press('e');
        counter=sale.pk;
      }
      await one('.metro-book [data-bay="sel:'+id+'"][aria-pressed=true]').waitFor();
      if(!k){
        await shot('13-dairy');await layout('奶柜','.metro-book');
        await bay('trace');await shot('13-source');await bay('back');
      }
      const start=await item(id),cash=await js(()=>PP.journal.econ().fish);
      assert.equal(start,0,id);
      if(!k)await one('.metro-book [data-bay=buy]').dblclick();
      else await bay('buy');
      await wait(item=>PP.econ.count(item)===1,id);
      if(!k)assert.equal(await item(id),1,'重复扣款');
      const now=await js(()=>PP.journal.shopping());assert(!now.missing.some(p=>p.id===id));
      const amount=cash-now.cash;
      assert(amount>0);assert.equal(now.missing.length,plans.missing.length-k-1);
      report.purchases.push({id,counter,amount,balance:now.cash});
      await shot('14-take-'+id);
      if(now.missing.length){
        const next=await one('[data-bay^="listed:"]').getAttribute('data-bay');
        id=next.split(':')[1];await bay(next);
      }
    }
    await bay('checklist');await shot('15-full');
    assert.equal(await js(()=>PP.journal.shopping().missing.length),0);
    check('三个柜台按 E，四次确认购买，连点没有重复付款',report.purchases);
  }
  async function kitchen(recipe,name){
    const selector='[data-cook="'+recipe+'"]';
    const pantry=()=>js(id=>{
      const I=PP.isle,f=I.fpState(),pr=I.fpDebug.props().find(o=>o.do==='cookp'),item=k=>PP.econ.count(k);
      return {station:pr?.id,target:pr?.at,actor:f.p.d.id,out:item('d_'+id),cooked:PP.journal.econ().cooked?.[id]||0,
        need:Object.entries(PP.LIFE.DISH[id].need).map(([key,n])=>[key,n,item(key)])};
    },recipe);
    await one(selector).waitFor({timeout:70000});
    const before=await pantry();
    assert(before.target&&before.need.every(([,n,have])=>have>=n));
    await shot(name);
    async function stove(cancelAt){
      assert(await one(selector).isEnabled());
      // 不改变手、材料和配方。每帧记录正式骨骼的前爪位置、器具和灶台状态。
      await one(selector).evaluate((button,id)=>{
        button.addEventListener('click',()=>{
          const log=window.mealWatch={running:true,frames:0,states:[],start:performance.now(),handFrames:0,poses:[]};
          requestAnimationFrame(function read(){
            if(!log.running)return;
            const f=PP.isle.fpState(),h=f?.hearth,hero=f?._hero;
            const ms=Math.round(performance.now()-log.start),count=PP.econ.count('d_'+id);
            const state=[h?.kind,h?.state,!!document.querySelector('[data-cook]'),count].join('/');
            log.frames++;
            if(log.states.at(-1)?.[1]!==state)log.states.push([ms,state]);
            if(h?.kind==='cook'&&hero?.frame?.fore){
              log.handFrames++;
              const pose=hero.frame.fore.flat().map(n=>+n.toFixed(4));
              // 只量正式骨架。换握时爪子正在离开材料碟或木匙，满握时才比对掌心与器械握点。
              const grips=hero.frame.rig?.cook?.map(({kind,grip,gap,hub},i)=>{
                const goal=hero.targets?.[i];
                const offset=goal&&Math.hypot(hub[0]-goal[0],hub[1]-goal[1],hub[2]-goal[2]);
                return {kind,grip,gap,offset};
              });
              const oven=h.recipe.oven?{baked:h.tools.baked,cover:h.tools.cover}:null;
              log.poses.push({ms,at:h.state,age:h.time,pose,grips,oven,props:hero.objects?.map(o=>o.key||o.shape?.I?.length)});
            }
            requestAnimationFrame(read);
          });
        },{capture:true,once:true});
      },recipe);
      await click(selector);
      const key=name+(cancelAt?'-cancel':'');
      const steps=await kitchenSteps(page,{
        recipe,cancelAt,
        onOven:async phase=>shot(key+'-oven-'+phase),
        onReady:async phase=>{
          const p=await point();
          assert.equal(p.actor,before.actor);assert.equal(p.dest,null);
          assert.equal(p.lv,before.target[2]);assert(Math.hypot(before.target[0]-p.u,before.target[1]-p.v)<=3.4);
          assert.deepEqual(await pantry(),before,'尚未装盘前就扣料或发放成品');
          await shot(key+'-'+phase);
        },
        onAct:async phase=>{
          await pause(232);await shot(key+'-'+phase+'-act');
          if(phase!=='serve'){await pause(370);await shot(key+'-'+phase+'-middle');}
        }
      });
      await pause(615);await shot(key+'-after');
      const result=await js(()=>{
        const log=window.mealWatch;log.running=false;
        const span=log.poses[0]?.pose.map((_,i)=>{
          const values=log.poses.map(a=>a.pose[i]);
          return +(Math.max(...values)-Math.min(...values)).toFixed(4);
        })||[];
        const held={},motion={},actor=PP.isle.fpState().p.d.species;
        let peak=0,invalid=0;
        for(const {at,pose,grips} of log.poses){
          motion[at]=(motion[at]||0)+1;
          if(!pose.every(Number.isFinite))invalid++;
          for(const [i,g] of (grips||[]).entries()){
            if(g.grip!==1)continue;
            const k=(i?'right.':'left.')+g.kind;
            if(!Number.isFinite(g.gap)||!Number.isFinite(g.offset))invalid++;
            else peak=Math.max(peak,g.gap,g.offset);
            held[k]=(held[k]||0)+1;
          }
        }
        const oven=log.poses.filter(q=>q.at==='oven'),range=oven.map(q=>q.oven?.cover);
        const baking=oven.length?{
          shut:range.filter(q=>q===1).length,closed:Math.max(...range),open:Math.min(...range),
          brown:[oven[0].oven?.baked,oven.at(-1).oven?.baked],
          dropped:oven.filter(q=>q.grips?.length!==2||q.grips.some(g=>g.kind!=='ear'||g.grip!==1)).length,
          backwards:oven.filter((q,i)=>i&&q.oven?.baked<oven[i-1].oven?.baked).length,
          seconds:oven.at(-1).age-oven[0].age
        }:null;
        const settings=PP.G.save.settings;
        return {ms:Math.round(performance.now()-log.start),frames:log.frames,
          view:settings.worldHigh?'high':settings.fpDist>.49?'follow':'eyes',baking,
          handFrames:log.handFrames,actor,states:log.states,span,held,motion,peak,invalid};
      });
      fs.writeFileSync(path.join(dir,key+'-poses.json'),JSON.stringify(await js(()=>window.mealWatch.poses)));
      (report.cooking??=[]).push({recipe,cancelAt,before,result,steps});record();
      assert(result.frames>0&&result.handFrames>5&&result.span.length>=6,JSON.stringify(result));
      assert(result.span.some(v=>v>.06),'有状态却没有实际前爪运动');
      assert(result.invalid===0&&result.peak<=1e-6,'完全握紧时手柄和掌心偏离 '+JSON.stringify(result));
      assert(result.held['left.dish']&&result.held['right.spoon'],'没看到握住食材盘、木匙');
      if(cancelAt!=='tend')assert(result.held['left.ear']&&result.held['right.ear'],'没看到换手握锅耳');
      const expected=cancelAt==='tend'?['prep','pour','tend']:['prep','pour','tend','stir','serve'];
      if(!cancelAt)expected.push('plate','finish');
      if(option('follow'))assert.equal(result.view,'follow');
      if(recipe==='milkbread'&&cancelAt!=='tend'){
        expected.splice(expected.indexOf('serve'),0,'oven');
        const b=result.baking;
        assert(b&&b.shut>0&&b.seconds>2.3&&b.closed===1&&b.open<.08,JSON.stringify(b));
        assert.deepEqual(b.brown,[0,1]);assert.equal(b.backwards,0);assert.equal(b.dropped,0);
      }else assert.equal(result.baking,null);
      assert(expected.every(s=>result.motion[s]),'缺少过程帧 '+JSON.stringify(result.motion));
      assert.deepEqual(Object.keys(result.motion).filter(k=>expected.includes(k)),expected,'实测动作顺序不符');
      assert.equal((await point()).actor,before.actor);
      if(cancelAt){
        assert.deepEqual(await pantry(),before,'中断后食材或成品数量改变');
        check('灶台中途退出，原料、成品和制作次数保持原数',{cancelAt,recipe,result});
      }else{
        const after=await pantry();assert.equal(after.out,before.out+1);assert.equal(after.cooked,before.cooked+1);
        for(const [k,n,stock] of before.need)assert.equal(await item(k),stock-n,k);
        assert(!(await js(()=>PP.ui.modalOpen())),'出菜后自动弹出其他页面');
        check('灶前亲自加料、翻拌和出菜。库存只结算一次',{recipe,result});
      }
      await openBook();await sidebar('meal');await pick(recipe);
    }
    if(!option('hat')){
      await stove(option('garden')?'serve':'tend');
      await action('go','去厨房');await one(selector).waitFor({timeout:70000});
    }
    await stove(null);
  }
  async function dinner(){
    await click('[data-project=milkbread]');await action('go','去厨房');
    await kitchen('milkbread','16-cook');
    assert.equal(await item('freshmilk'),0);assert.equal(await item('breadflour'),0);
    assert.equal(await item('d_milkbread'),1);
    assert.deepEqual(await js(()=>PP.journal.shopping().jobs.map(q=>q.id)),['forest']);
    await action('pack','装一份');
    await pick('desktop');await action('view','去桌面小景');
    await wait(()=>!PP.G.isle&&PP.journal.activePet()&&PP.scene.active()&&!PP.scene.hidden()&&
      document.querySelectorAll('.journal-book').length===1&&!!document.querySelector('.journal-book [data-kind=spread]'));
    await openBook();await sidebar('picnic');
    await shot('17-basket');await layout('野餐篮');
    assert.equal(await item('d_milkbread'),0);
    await click('[data-kind=spread]');await shot('18-table');
    await verifyLeftIsland('野餐桌');
    await click('[data-kind=eat]');await click('[data-jr=photo]');
    await one('[data-caption]').fill('路上带回的奶香');await press('Enter');
    await click('[data-kind=favorite]');await shot('19-memory');
    const saved=await stable();
    assert.equal(saved.basket.length,0);
    assert.deepEqual(saved.photos[0],['松子','desktop','路上带回的奶香',['d_milkbread'],option('hat')?'straw':undefined,true]);
    check('做饭、装篮、去桌面小景、和主角分食并收藏合影',saved.photos[0]);
    await click('[data-page=today]');await sidebar('city');
  }
  async function furniture(){
    await click('[data-project=forest]');await click('[data-kind=build]');
    await click('[data-finish="2"]');await click('[data-glaze="1"]');
    await select('.sv-room select','living');await shot('20-design');
    await click('[data-do=make]');
    assert.equal(await item('kit_oak'),0);assert.equal(await item('kit_clay'),0);
    assert.equal(await js(()=>PP.journal.shopping()),null);
    await click('[data-do=place]');
    await wait(()=>PP.SOUVENIR.catalog().some(x=>x.place==='forest'&&x.placed),null,85000);
    await pause(500);await shot('21-living');
    const lamp=await js(()=>PP.SOUVENIR.catalog().find(x=>x.place==='forest'));
    assert.equal(lamp.room,'living');
    const stableNow=await stable();
    assert.equal(stableNow.lamp.finish,2);assert.equal(stableNow.lamp.glaze,1);assert(stableNow.kept);
    check('制成旅行灯，釉色与灯光保存在起居室',{piece:stableNow.lamp,room:lamp.room,kept:stableNow.kept});
    const control=k=>click('.furnbar [data-a='+k+']');
    await control('switchLamp');assert.equal((await stable()).lamp.off,true);await shot('21-unlit');
    await control('switchLamp');assert.equal((await stable()).lamp.off,false);
    await control('rot');const rotated=(await stable()).spot;
    assert.notEqual(rotated.r,stableNow.spot.r);
    await control('undo');assert.deepEqual((await stable()).spot,stableNow.spot);
    await control('redo');assert.deepEqual((await stable()).spot,rotated);
    await click('.fd-options [data-a=souvenir]');await click('[data-finish="1"]');await click('[data-do=apply]');
    await press('Escape');await one('.souvenir-book').waitFor({state:'detached'});
    const colored=await stable();assert.equal(colored.lamp.finish,1);assert.deepEqual(colored.bag,stableNow.bag);
    await shot('21-turn');check('旅行灯熄灭再点亮，转向后撤销并重做，换釉色不再扣材料',{first:stableNow.spot,rotated,final:colored.lamp});
  }
  // 城堡出发、靠自己的双脚走过门再回来。只读位置和取景，输入用真实鼠标、键盘。
  async function mapPin(kind){
    await press('Tab');await wait(()=>PP.isle.fpDebug.mapState()?.r?.X instanceof Function);
    // 小窗先点地图里的目录图标，逐页找可见行。直接取地图坐标可能命中遮在它上方的另一处标记。
    const read=()=>js(kind=>{
      const m=PP.isle.fpDebug.mapState();
      const deer=kind==='deer'&&PP.DEST.wildPositions('forest').filter(a=>a.species==='deer').map(a=>a.pk);
      const row=m?.links?.find(({p})=>deer?deer.includes(p.animal):p.kind===kind);
      const control=k=>m?.controls?.find(b=>b[4]===k);
      return {open:!!m?.open,page:m?.page,pages:m?.pages,list:control('list'),next:control('next'),
        pin:row&&{x:row.x+row.w/2,y:row.y+row.h/2,name:row.p.t,pk:row.p.animal}};
    },kind);
    const hit=async([x,y,w,h])=>page.mouse.click(x+w/2,y+h/2);
    let book=await read();
    if(book.list&&!book.open){
      await hit(book.list);await wait(()=>PP.isle.fpDebug.mapState()?.links?.length>0);
      book=await read();
    }
    for(let n=1;!book.pin&&n<book.pages;n++){
      assert(book.next,'地图目录缺少下一页');await hit(book.next);
      await wait(i=>{const b=PP.isle.fpDebug.mapState();return b?.page===i&&b.links?.length>0;},n);
      book=await read();
    }
    const {pin}=book;assert(pin,'地图步行目录缺少 '+kind+' '+JSON.stringify(book));
    await shot('map-'+kind);await page.mouse.click(pin.x,pin.y);
    await wait(()=>!PP.isle.fpDebug.mapState());
    if(kind==='deer')assert.equal(await js(()=>{
      const f=PP.isle.fpState();return f?.mapGoal?.animal??f?.auto?.animal??f?.bankAim?.animal??PP.isle.fpDebug.hot()?.pk;
    }),pin.pk);
    return pin;
  }
  async function passDoor(dest,first){
    if(first)await press('e');
    await wait(id=>{const s=PP.isle.fpDebug.portalStatus();return s.ready&&s.id===id;},dest,70000);
    if(first)await pause(980);
    await shot(dest?'03-open':'07-come-home');
    await page.keyboard.down('w');
    try{
      await wait(id=>PP.isle.dest()===id,dest,8200);
      // 同一次按住 W 既要切入目标地点，也要走出门槛，站到另一侧的地面上。
      await wait(()=>{
        const i=PP.isle,d=i.fpDebug;
        return d.portalLocal(i.fpState().q,d.portalFrame(i.dest())).depth< -2.72;
      },null,4200);
    }
    finally{await page.keyboard.up('w');}
    await pause(280);
    const f=await js(()=>{
      const I=PP.isle,f=I.fpState(),d=I.fpDebug,q=f.q;
      return {id:I.dest(),at:q,fade:f.fade,actor:f.p.d.id,swim:f.swim,
        depth:d.portalLocal(q,d.portalFrame(I.dest())).depth,blocked:d.bodyHits(q.u,q.v,q.z,7.78)};
    });
    assert.equal(f.id,dest);assert(f.depth< -2.5&&!f.fade&&!f.blocked&&!f.swim,JSON.stringify(f));
    check(dest?'亲手推门出发':'从已开的门走回家',f);
    return f;
  }
  async function firstHome(guest){
    const author=starter.id;
    assert.equal(await js(()=>PP.mine().length),1);
    await shot('01-together');
    await wait(()=>PP.isle.fpOn()&&!PP.isle.dest(),null,70000);
    await pause(420);
    await shot('02-castle');await openBook();await sidebar('home');await shot('02-home');
    assert.equal(await one('.jr-hero h2').innerText(),'浮岛城堡');
    assert.equal(await one('.jr-hero [data-pick]').inputValue(),'');
    await sizes('02-home');
    if(guest){
      assert.equal(await js(()=>PP.mine().length),1);
      await action('go','自由布置');await one('.furnbar [data-a=done]').waitFor();
      await shot('03-room');
      const items=await js(()=>PP.FURN.layout(PP.econ.E()).length);
      assert(items>0);await click('.furnbar [data-a=done]');
      assert.equal(await js(()=>PP.mine().length),1);
      await shelf('desk');await action('view','在桌面陪我');
      await mini(author);check('不用额外领养，跟榛果散步回家，打开自由布置后收回桌面',{items});return;
    }
    assert.equal(await js(()=>PP.isle.fpState().p.d.id),author);
    await click('[data-jr=close]');await press('g');
    await click('.routebook [data-group="1"]');await click('.routebook [data-dest=forest]');
    await click('.routebook [data-cmd=choose]');
    await walk(null,'gate');await shot('03-gate');
    assert.equal((await passDoor('forest',true)).actor,author);
    assert(!await js(()=>PP.journal.has('forest')));
    await shot('04-forest');
    const animal=await mapPin('deer');
    await walk('forest','resident',animal.pk);await shot('05-animal');
    assert(!await js(()=>PP.journal.has('forest')));
    await press('e');
    await wait(a=>PP.journal.memories(a).some(e=>e.id==='deer'),author);
    await press('e');await openBook();await sidebar('desk');
    assert.equal(await js(a=>PP.journal.memories(a).filter(e=>e.id==='deer').length,author),1);
    await action('memories','一起回想');await action('keep','留给旅行灯');
    const event=await js(()=>PP.journal.moment('forest'));
    assert.equal(event.id,'deer');assert.equal(event.pet,author);await shot('06-remember');
    await sizes('06-remember');await click('[data-jr=close]');
    await mapPin('gate');
    await wait(()=>{const i=PP.isle,f=i.fpState(),d=i.fpDebug;return !f.auto&&!f.mapGoal&&Math.abs(d.portalLocal(f.q,d.portalFrame('forest')).depth+2.62)<.33;},null,37000);
    assert.equal((await passDoor(null,false)).actor,author);
    await shot('08-return');
    await openBook();await sidebar('desk');await action('view','在桌面陪我');await ring('09-ring');
    const maker=await invite('松子','dog');
    assert.equal(await js(k=>PP.journal.memories(k).length,maker),0);
    await sidebar('home');await pick('forest');await click('[data-kind=addProject]');
    const materials=await js(()=>PP.journal.shopping().missing.map(m=>m.id));assert.equal(materials.length,2);
    await click('[data-part='+materials[0]+']');await walk('metro','harbor',7403);await press('e');
    for(const [index,id] of materials.entries()){
      if(index)await bay('listed:'+id);
      await one('.metro-book [data-bay="sel:'+id+'"][aria-pressed=true]').waitFor();
      await bay('buy');await wait(k=>PP.econ.count(k)===1,id);
    }
    await bay('checklist');await shot('10-ingredients');await furniture();await click('.furnbar [data-a=done]');
    const made=await stable();assert.equal(made.lamp.owner,maker);
    assert.deepEqual(await js(()=>PP.journal.moment('forest')),event);
    await reload(1);await openBook();await click('[data-page=history]');await select('[data-actor]',author);
    assert.equal(await one('.jr-visit b').innerText(),event.text);await shot('11-tomorrow');
    await action('go','去起居室');
    await walk(null,'prop');
    assert.equal(await js(()=>PP.isle.fpDebug.hot().pr.f),'voyage_forest');
    await shot('12-at-lamp');await press('e');
    await one('.souvenir-book [data-do=lamp]').waitFor();await shot('13-visit');
    const witness=await one('.sv-makers').innerText();assert(witness.includes(starter.name)&&witness.includes('松子'),witness);
    await click('[data-do=lamp]');assert((await stable()).lamp.off);
    await wait(()=>!document.querySelector('.souvenir-book'));await reload(1);
    const after=await stable();assert.equal(after.lamp.off,true);
    assert.deepEqual(made.bag,after.bag);assert.equal(made.fish,after.fish);assert.deepEqual(made.spot,after.spot);
    assert.deepEqual(await js(()=>PP.journal.moment('forest')),event);
    check('甲在森林遇见鹿，乙进城购料制灯，隔日从甲的经历走到起居室点灯',{author,maker,event,witness,spot:after.spot});
  }
  async function journey(){
    const a=starter.id;
    await shelf('desk');await shot('01-first');await sidebar('meal');
    assert.equal(await one('[data-pick]').inputValue(),'carrotsoup');
    await shot('02-soup');await sidebar('desk');
    const b=await invite('松子','dog');
    const selected=await js(()=>[PP.G.save.settings.mainId,PP.journal.activePet()?.d.id,PP.mainPet()?.d.id]);
    assert.deepEqual(selected,[b,b,b]);
    await shot('03-partners');await sizes('03-partners');check('第一顿浓汤有现成食材，选了另一位主角',[a,b]);
    if(option('hat'))await strawHat();
    await sidebar('travel');await pick('beach');await action('panel','看伙伴远行');
    await select('[data-select=duration]','15');
    assert.equal(await one('[data-go=beach]').getAttribute('data-flyer'),a);
    await click('[data-go=beach]');await shot('07-letter-start');
    assert(!await js(()=>PP.journal.has('beach')));
    await click('.ex-journal');await sidebar('desk');
    assert(await one('.jr-company [data-main] option[value="'+a+'"]').evaluate(o=>o.disabled));
    await sidebar('travel');await pick('forest');await action('go','去地标');
    await walk('forest','lmk');await shot('08-forest');
    assert(!await js(()=>PP.journal.has('forest')));
    await press('e');await wait(()=>PP.CIV.has('smoke'));
    await openBook();await shot('09-next-lesson');
    assert((await one('.jr-leaf').innerText()).includes('可以学到 · 堆肥养地'));
    await click('[data-jr=close]');await press('e');await wait(()=>PP.CIV.has('compost'));
    const visit=await js(()=>{
      const j=PP.journal,k='r_'+PP.LIFE.rareAt('forest');
      return {plant:k,count:PP.econ.count(k),memory:j.memory('forest'),actor:PP.isle.fpState().p.name,
        stamps:j.read().rows.filter(r=>r.kind==='landmark').map(r=>r.id)};
    });
    assert.equal(visit.count,1);assert.equal(visit.actor,'松子');assert.deepEqual(visit.stamps,['compost','smoke']);
    check('主角在森林学习两门手艺，伙伴独自去海边',visit);
    await openBook();await shot('10-return');await shopping();await dinner();await furniture();
    const old=await stable();assert.equal(old.returns,0);assert(old.people[0][3]);
    await reload(1);
    await wait(()=>PP.journal.read().rows.some(r=>r.kind==='return'));
    const arrived=await stable();
    assert.equal(arrived.sent.length,1);assert.equal(arrived.sent[0][1],'beach');
    assert.equal(arrived.returns,1);assert.equal(arrived.letters.length,1);
    const posted=await js(()=>[PP.journal.econ().mail[0].t,PP.journal.read().rows.find(r=>r.kind==='return').at]);
    assert(posted.every(t=>t===arrived.sent[0][2]));
    assert.equal(arrived.letters[0][1],arrived.sent[0][0]);assert(arrived.fish>old.fish);
    assert(arrived.stamps.includes('beach'));assert.equal(arrived.main,b);
    assert.deepEqual(arrived.photos,old.photos);assert.deepEqual(arrived.lamp,old.lamp);assert.deepEqual(arrived.spot,old.spot);
    await openBook();await sidebar('desk');await shot('22-next-day');
    await action('topic','看海岸的旅行灯');assert.equal(await one('[data-pick]').inputValue(),'beach');
    await shot('23-letter-lamp');await click('[data-page=history]');await shot('24-history');
    check('关掉游戏度过一夜，收信后能直接看对应旅行灯',{before:old.fish,now:arrived.fish,card:arrived.sent[0]});
    await reload();const twice=await stable();assert.deepEqual(twice,arrived);
    assert(await js(()=>PP.SOUVENIR.catalog().some(v=>v.place==='forest'&&v.placed&&v.room==='living')));
    await openBook();await click('[data-page=album]');await shot('25-reload');
    check('再次重开没有重复发信或扣料，主角、照片和灯的位置保持一致',twice);
    await click('[data-page=today]');await sidebar('desk');await action('view','在桌面陪我');
    await wait(id=>PP.G.save.settings.mode==='mini'&&PP.G.save.settings.miniMain===id&&PP.journal.activePet()?.d.id===id,b);
    await ring('26-mini');await verifyLeftIsland('透明桌宠');check('回到极简桌宠，伙伴身份没有变化');
  }
  async function verifyLeftIsland(label){
    const left=await page.evaluate(()=>PP.G.all.filter(p=>
      String(p.action||'').startsWith('isle')||p.action==='fp'||p.iw||p.bubble?.islandPath||
      /^(过不去……|那边走不过去|咦，路被挡住了)$/.test(p.bubble?.text||'')
    ).map(p=>[p.d.id,p.action,p.bubble?.text]));
    assert.deepEqual(left,[],label+' 保留了岛内旧动作');
  }
  async function fish(){
    await shelf('fish');await pick('brook');await shot('01-fish');
    assert.equal(await one('[data-pick]').inputValue(),'brook');
    await click('.jr-offer [data-kind=go]');await walk('brook','shore');
    await shot('02-pier');await press('l');await one('.baitpick').waitFor();await shot('03-no-bait');
    await click('.baitpick [data-dismiss]');
    assert(!await js(()=>PP.journal.has('brook')));
    await openBook();await action('go','听瀑亭');
    await walk('brook','tackle',7300);await press('e');await one('.creek-box').waitFor();
    const offer=await js(()=>{
      const q=PP.METRO.quickQuote('brook','bait_worm');
      return {cash:PP.journal.econ().fish,price:q.unit,stock:q.stock,source:q.source,available:q.ok};
    });
    assert(offer.available&&offer.stock>0);assert.equal(offer.price,2);
    assert((await one('[data-stock=worm] small').innerText()).includes('买一份 · '+offer.price));
    await click('[data-stock=worm]');assert.equal(await item('bait_worm'),1);
    assert.equal(await js(()=>PP.journal.econ().fish),offer.cash-offer.price);
    assert.equal(await js(()=>PP.METRO.quickQuote('brook','bait_worm').stock),offer.stock-1);
    await shot('04-bait');
    await click('[data-spot=pier]');await walk('brook','shore');await press('l');
    await click('.baitpick [data-b=worm]');await wait(()=>!!PP.isle.fpState()?.fish);
    await shot('05-cast');
    await wait(()=>PP.isle.fpState()?.fish?.ph==='bite',null,47000);await press('e');
    await wait(()=>PP.journal.read().rows?.some(x=>x.kind==='fish'));
    await shot('06-fishcard');
    const result=await js(()=>{
      const j=PP.journal,r=j.read().rows.find(x=>x.kind==='fish');
      return {text:r.text,place:r.place,stamp:j.has('brook'),kind:PP.FISHDEX.BY[r.id].eff,adopted:j.mine().length};
    });
    assert.equal(result.place,'brook');assert.equal(result.stamp,result.kind!=='junk');assert.equal(result.adopted,1);
    assert.equal((await point()).actor,starter.id);
    assert.equal(await item('bait_worm'),0);
    await openBook();await shot('07-back');check('带初始伙伴走到栈桥、去饵箱买蚯蚓、等浮漂沉下按 E 收竿',result);
  }
  async function garden(){
    await shelf('field');await pick('garden');await shot('01-ready');
    await action('go','去1号地');await walk('garden','country',7110);
    await shot('02-bed');await press('e');await one('[data-k=s_carrot]').waitFor();await shot('03-seed');
    const before=await item('s_carrot');
    await click('[data-k=s_carrot]');await wait(()=>PP.econ.plotInfo(0)?.crop==='carrot');
    assert.equal(await item('s_carrot'),before-1);
    const wet=await js(()=>PP.journal.econ().farm[0].water);
    await press('e');await wait(n=>PP.journal.econ().farm[0].water>n,wet);
    await openBook();await shot('04-grown');await layout('播种和浇水');
    assert.equal(await js(()=>PP.journal.mine().length),1);assert.equal((await point()).actor,starter.id);
    const roots=await item('carrot');
    await reload(1);await openBook();await sidebar('field');await shot('05-ready');
    assert.equal(await js(()=>PP.econ.plotInfo(0)?.stage),3);
    await action('go','去收获');await walk('garden','country',7110);
    await press('e');await wait(n=>PP.econ.count('carrot')>n,roots);
    const have=await item('carrot');await openBook();await shot('06-after');
    await sidebar('meal');await action('go','去厨房');
    await kitchen('carrotsoup','07-soup');
    assert.equal(await item('carrot'),have-2);assert.equal(await item('d_carrotsoup'),1);
    await action('pack','装一份');
    const id=await invite('豆花','rabbit');
    await sidebar('picnic');await pick('castle');
    assert(await js(()=>PP.isle.fpOn()&&!PP.isle.dest()));
    assert.equal((await one('.jr-offer [data-kind=spread]').innerText()).trim(),'铺开野餐布');
    await click('[data-kind=spread]');await shot('08-blanket');await click('[data-kind=eat]');
    await click('[data-jr=camera]');await click('[data-camera=in]');await shot('09-crop');
    await click('[data-camera=save]');await click('[data-jr=photo]');await shot('10-photo');
    const record=await js(()=>{const c=PP.journal.read().photos[0];return {name:c.name,id:c.pet,food:c.food,shot:c.shot?.length};});
    assert.deepEqual(record.food,['d_carrotsoup']);assert.equal(record.id,id);assert(record.shot>100);
    check('跟榛果种菜浇水，隔夜收成后回厨房，邀来伙伴分享浓汤并重拍',{before,roots,have,record});
  }
  async function menu(){
    await shelf('meal');
    const ids=await js(()=>Object.keys(PP.LIFE.DISH));
    const images=new Set();
    for(const id of ids){
      await pick(id);
      const svg=await one('.jr-dish svg').evaluate(node=>node.outerHTML);
      assert(!images.has(svg),id);images.add(svg);
      await one('.jr-hero').screenshot({path:path.join(dir,'dish-'+id+'.png'),animations:'disabled'});
    }
    assert.equal(ids.length,22);
    const missing=await js(()=>Object.keys(PP.LIFE.DISH).find(id=>!PP.LIFE.canCook(id)&&!PP.econ.count('d_'+id)));
    assert(missing);await pick(missing);
    const before=await stable();
    await action('panel','看看菜谱');
    const disabled=one('[data-cook="'+missing+'"]');
    await disabled.waitFor();assert(await disabled.isDisabled());await disabled.scrollIntoViewIfNeeded();
    await shot('no-ingredients');
    const r=await disabled.boundingBox();
    await page.mouse.click(r.x+r.width/2,r.y+r.height/2);await pause(390);
    assert(!await js(()=>PP.isle.fpState()?.hearth));
    assert.deepEqual(await stable(),before,'缺材料时不能扣料或出菜');
    await click('.ex-journal');await sidebar('meal');
    check('材料未齐的菜谱只能查看，不启动灶台或改变物资',missing);
    for(const k of ['field','meal','fish','home','city','travel','picnic','desk']){
      await sidebar(k);await shot(k);await layout(k);await sizes(k);
    }
    check('收起散步提示后按 N 翻开手记，22 道菜分开画，8 个分页均可在窄窗阅读');
  }
  async function market(){
    await shelf('city');await shot('01-city');
    assert.equal(await js(()=>PP.journal.current()),'city');
    for(const food of ['tomatoegg','salad']){
      await sidebar('meal');await pick(food);await click('[data-kind=addProject]');
    }
    const due=await js(()=>PP.journal.shopping());
    assert.equal(due.missing.find(q=>q.id==='tomato').n,3);
    assert(!due.missing.find(q=>q.id==='radish').pk);
    await shot('02-together');await click('[data-part=tomato]');
    await walk('metro','harbor',7400);await press('e');
    await one('.metro-book [data-bay=portions]').waitFor();
    await shot('03-portions');await sizes('03-market','.metro-book');
    await bay('portions');await shot('04-three');
    const priced=await js(()=>{
      const v=PP.METRO.source('tomato');return {count:PP.econ.count('tomato'),stock:v.available,cash:PP.journal.econ().fish,unit:v.price};
    });
    assert.equal(priced.cash,due.cash);assert.equal(priced.count,0);assert(priced.stock>=3);
    await bay('buy');await wait(()=>PP.econ.count('tomato')===3);
    assert.equal(await js(()=>PP.journal.econ().fish),due.cash-3*priced.unit);
    await bay('checklist');await shot('05-bought');
    await one('[data-project=tomatoegg] + .jr-cross').click();await shot('06-cancel');
    assert.equal(await item('tomato'),3);
    const remaining=await js(()=>PP.journal.shopping());
    assert.deepEqual(remaining.jobs.map(q=>q.id),['salad']);
    assert(!remaining.missing.some(q=>q.id==='henegg'));
    await click('[data-part=radish]');await walk('garden','country',7110);await press('e');
    await one('[data-k=s_radish]').waitFor();await shot('07-pick-radish');
    const labels=await js(()=>[...document.querySelectorAll('.seedpick [data-k]')].map(btn=>{
      const id=PP.econ.ITEMS[btn.dataset.k].crop;
      const minutes=Math.ceil(PP.econ.CROPS[id].min*PP.cropSpeed(id));
      const label=btn.querySelector('small').innerText.split(' · ')[0];
      const shown=/^约 (\d+) (小时|分钟)$/.exec(label);
      return {id,label,minutes,actual:shown&&Number(shown[1])*(shown[2]==='小时'?60:1)};
    }));
    assert(labels.length>=22&&labels.every(x=>x.minutes===x.actual),JSON.stringify(labels));
    assert.equal(labels[0].id,'radish');
    if(remaining.missing.some(q=>q.id==='cabbage'))assert.equal(labels[1].id,'cabbage');
    const checkPicker=async title=>{
      await pause(300);await shot(title);await layout(title,'.jr-seeds');
      const r=await js(title=>{
        const el=document.querySelector('.jr-seeds'),first=el.querySelector('.sp'),b=first.getBoundingClientRect();
        const nearby=[...document.querySelectorAll('#ui :is(.toast,.fphot,.fpbar,.cutbar,.hud)')]
          .filter(q=>q.clientHeight&&getComputedStyle(q).visibility!=='hidden').map(q=>q.className);
        const keys=[...el.querySelectorAll('.sp .kn')].map(n=>n.innerText).join('');
        const inside=first.contains(document.elementFromPoint(b.left+b.width/2,b.top+b.height/2));
        const has=el.querySelectorAll('.sp>svg').length;
        return {title,keys,has,zoom:getComputedStyle(el).zoom,first:first.dataset.k,nearby,inside};
      },title);
      assert.equal(r.first,'s_radish');assert.equal(r.keys,'123456789');assert.equal(r.has,labels.length);
      assert(r.inside);assert.deepEqual(r.nearby,[]);return r;
    };
    const pickerSizes=[await checkPicker('07-normal')];
    await page.setViewportSize({width:412,height:338});
    pickerSizes.push(await checkPicker('07-small'));
    const visibleRows=await js(()=>{
      const box=document.querySelector('.jr-seeds .sp-list').getBoundingClientRect();
      return [...document.querySelectorAll('.jr-seeds .sp')].filter(b=>b.getBoundingClientRect().bottom<=box.bottom).length;
    });
    assert(visibleRows>=6,'小窗未放下三整行种袋');
    await press('ArrowLeft');await pause(120);
    assert(await one('.jr-seeds .sp.kfocus').evaluate(b=>b===b.parentNode.querySelector('.sp:last-child')&&b.parentNode.scrollTop>0));
    await shot('07-small-end');await press('ArrowRight');
    assert.equal(await one('.jr-seeds .sp.kfocus').getAttribute('data-k'),'s_radish');
    await page.setViewportSize(viewport);await pause(260);
    // 当下的窗口与字号，还要与已移除的旧浮岛大倍率档分开检查。两者都不参与播种扣款。
    await page.setViewportSize({width:1680,height:945});
    pickerSizes.push(await checkPicker('07-large'));
    await page.setViewportSize(viewport);await pause(260);
    const legacy=await js(()=>{
      const css=document.documentElement.style,old=css.getPropertyValue('--isk');
      css.setProperty('--isk','1.8');return old;
    });
    try{
      const old=await checkPicker('07-legacy');
      assert(Number.parseFloat(old.zoom)>=1.3);pickerSizes.push(old);
    }finally{
      await js(value=>document.documentElement.style.setProperty('--isk',value),legacy);
    }
    check('播种框按选中菜地和清单排序，图、价格、按键与触控区',pickerSizes);
    const funds=await js(()=>{
      const q=PP.METRO.quickQuote('garden','s_radish');
      return {balance:PP.journal.econ().fish,price:q.unit,stock:q.stock,ok:q.ok,source:q.source,first:q.first};
    });
    assert(funds.ok&&funds.stock>0&&funds.price>0&&!funds.first);
    const shown=await one('[data-k=s_radish] em').innerText();
    assert(shown.includes(funds.price+' 小鱼干')&&shown.includes('余 '+funds.stock),shown);
    await press('1');await wait(()=>PP.econ.plotInfo(0)?.crop==='radish');
    assert.equal(await js(()=>PP.journal.econ().fish),funds.balance-funds.price);
    assert.equal(await js(()=>PP.METRO.quickQuote('garden','s_radish').stock),funds.stock-1);
    check('种袋标明的是维洛拉当前的售价，钱包与货架各减一次',funds);
    assert.equal(await js(()=>Math.ceil(PP.journal.econ().farm[0].duration/60000)),labels.find(x=>x.id==='radish').minutes);
    check('播种框按实际季节显示预计用时',labels);
    assert(await js(()=>PP.journal.shopping().missing.some(q=>q.id==='radish')));
    await reload(1);await openBook();await sidebar('city');
    await click('[data-part=radish]');await walk('garden','country',7110);await press('e');
    await wait(()=>PP.econ.count('radish')>0);await openBook();await sidebar('city');await shot('08-harvest');
    assert(!await js(()=>PP.journal.shopping().missing.some(q=>q.id==='radish')));
    assert.equal(await item('tomato'),3);
    check('合并番茄用量、按缺口选购、划掉一道菜，种下并隔天收获城里没有的萝卜',{unit:priced.unit,count:3,remaining:await js(()=>PP.journal.shopping().missing.map(q=>q.id))});
  }
  try{
    page.on('pageerror',e=>report.errors.push(e.stack));
    page.on('crash',()=>{report.errors.push('渲染页面意外退出');record();});
    page.on('console',m=>{
      if(m.type()==='error'||/GL_INVALID|context lost|contextlost|save failed|\[Desktopia\] .*Error/i.test(m.text())){
        report.errors.push(m.text().slice(0,360));record();
      }
    });
    await page.context().setOffline(true);
    await page.addInitScript(({version,natural})=>{
      for(const type of ['webglcontextlost','webglcontextrestored'])window.addEventListener(type,e=>{
        const p=window.PP,f=p?.isle?.fpState?.();
        console.error(type,JSON.stringify({dim:[innerWidth,innerHeight],q:f?.q,place:p?.isle?.dest?.(),msg:e.statusMessage}));
      },true);
      const key='pixelpets.save.v1';window.lifeEmpty=localStorage.getItem(key)===null;
      window.petAPI={
        platform:'win32',load:async()=>localStorage.getItem(key),save:text=>localStorage.setItem(key,text),
        onWindowHidden(){},setInteractive(){},onCursor(){},onIdle(){},onHotkey(){},onTray(){},setTrayMenu(){},setOnTop(){},
        appVersion:async()=>version,changelog:async()=>[],onUpdate(){},updateCheck:async()=>({status:'latest'}),
        getAutostart:async()=>false,setAutostart(){},setAppIcon:async()=>({ok:true})
      };
      const Real=Date;
      if(!sessionStorage.lifeStart)sessionStorage.lifeStart=String(Real.now());
      const delta=+new Real(2026,5,12,11,30)+Number(sessionStorage.lifeDays||0)*86400000-Number(sessionStorage.lifeStart);
      window.Date=class extends Real{
        constructor(...args){super(...(args.length?args:[Real.now()+delta]));}
        static now(){return Real.now()+delta;}
      };
      if(!natural)window.addEventListener('load',()=>{
        const prepare=()=>{
          if(!window.PP?.started){setTimeout(prepare,45);return;}
          // 固定可重现的天气和声音，保留正式版默认窗口、视角和操作习惯。
          Object.assign(PP.G.save.settings,{sound:false,ambient:false,autoQuiet:false,weather:'sun'});
        };
        prepare();
      },{once:true});
    },{version,natural:option('natural')});
    await page.goto(url,{waitUntil:'domcontentloaded',timeout:90000});
    await welcome();
    if(option('home')||option('guest'))await firstHome(option('guest'));
    else if(option('fish'))await fish();
    else if(option('garden'))await garden();
    else if(option('ring'))await corner();
    else if(option('market'))await market();
    else if(option('menu'))await menu();
    else await journey();
    await finish();
    assert.deepEqual(report.errors,[]);report.passed=true;
  }catch(error){
    report.failure=String(error.stack);report.state=await inspect().catch(String);
    if(await js(()=>!!window.mealWatch?.running).catch(()=>false)){
      const log=await js(()=>{window.mealWatch.running=false;return window.mealWatch;}).catch(String);
      fs.writeFileSync(path.join(dir,'failed-cook.json'),JSON.stringify(log));
    }
    await shot('failed').catch(()=>{});
    console.error('现场',JSON.stringify(report.state),'报错',report.errors.slice(0,4));
    throw error;
  }finally{
    report.finished=new Date().toISOString();record();await browser.close();
  }
}
run().catch(error=>{console.error(error.stack);process.exitCode=1;});
