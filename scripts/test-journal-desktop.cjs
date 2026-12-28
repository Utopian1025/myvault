// node scripts/test-journal-desktop.cjs <证据目录> [--bar [--slow]|--win|--mac]。隔离档，实际点击桌宠、手记和野餐界面。
// 三个选项模拟 Windows 紧凑停靠、桌上不进任务栏、macOS。均不调用玩家电脑上的系统任务栏。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {runPlaytest}=require('./playtest-browser.cjs');
const out=path.resolve(process.argv[2]);
const mac=process.argv.includes('--mac'),bar=!mac&&process.argv.includes('--bar');
const slow=process.argv.includes('--slow');
assert(!slow||bar,'--slow 需要搭配 --bar');
const bridge=mac||bar||process.argv.includes('--win');
const report={profile:mac?'mac':bar?'win-bar':bridge?'win-desk':'web',snapshots:[],checks:[]};
fs.mkdirSync(out,{recursive:true});
const write=()=>fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));
const step=t=>{report.checks.push(t);write();};
async function run(page){
  const wait=f=>page.waitForFunction(f,null,{polling:65,timeout:30000});
  const js=f=>page.evaluate(f),el=s=>page.locator(s);
  const shot=async(name)=>{
    const state=await js(async()=>{
      await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)));
      const P=PP,doc=s=>document.querySelectorAll(s).length;
      const f=P.isle.fpState(),s=P.G.save.settings;
      // scene.active() 只代表选中了小景。旧隐藏偏好仍可能让实际画面完全透明。
      let coverage=null;
      if(!P.G.isle){
        const c=document.getElementById('stage'),q=c.width/innerWidth;
        const b=P.scene.vrect()||{x0:0,y0:0,x1:innerWidth,y1:innerHeight};
        const d=c.getContext('2d').getImageData(Math.round(b.x0*q),Math.round(b.y0*q),
          Math.round((b.x1-b.x0)*q),Math.round((b.y1-b.y0)*q)).data;
        let opaque=0;
        for(let i=3;i<d.length;i+=4)if(d[i]>=128)opaque++;
        coverage=Math.round(opaque*40000/d.length)/10000;
      }
      return {view:P.curView(),pet:P.mainPet()?.d.id,here:P.journal.here(),world:P.isle.dest(),w:P.WORLD_WINDOW.bounds(),
        calls:window.testDock?.calls||[],bar:!!P.G.bar,lastMini:s.lastMini,
        coverage,hidden:!!s.sceneHidden,
        point:f&&[f.q.u,f.q.v,f.q.lv],book:doc('.journal-book'),panel:doc('#ui>.panel'),
        scene:!!P.scene.active(),frames:doc('.world-frame,.journey-tools,.traveler-seal'),isle:!!P.G.isle,
        open:s.journeyOpen,planet:s.planetView,toast:[...document.querySelectorAll('.toast:not(.out)')].map(n=>n.textContent),
        basket:P.journal.picnic.basket().map(o=>o.id),made:window.watchBook?.made,peak:window.watchBook?.peak};
    });
    report.snapshots.push({name,...state});write();
    await page.screenshot({path:path.join(out,name+'.png'),omitBackground:true,animations:'disabled'});
    return state;
  };
  const anchor=async (action)=>{
    await wait(()=>{const p=PP.mainPet();return p&&PP.G.pets.includes(p)&&!p.held&&!p.outing&&!p.inDoor;});
    const button=el('.hoverbar [data-h='+action+']');
    for(let n=0;n<6&&!await button.isVisible();n++){
      const q=await js(()=>{const h=PP.mainPet();return PP.G.bar?h.headPos:[h.x,h.y-11*PP.G.S];});
      await page.mouse.move(...q);await page.waitForTimeout(405);
    }
    assert(await button.isVisible(),'指向桌宠后未出现 '+action);
    await button.click();
    await wait(()=>PP.isle.fpOn()&&!PP.WORLD_WINDOW.spherical()&&!PP.JOURNEY.busy()&&document.querySelector('.world-frame[data-view=world]'));
  };
  async function desktop(){
    await wait(()=>PP.isMinimal()&&!PP.G.isle&&!PP.scene.active()&&!PP.ui.modalOpen()&&!document.querySelector('.world-frame,.journey-tools,.traveler-seal,.journal-book,.sdock'));
    assert(!await js(()=>PP.WORLD_WINDOW.bounds()));
    if(bridge){
      await page.waitForFunction(docked=>!!PP.G.bar===docked,bar,{timeout:8000});
      assert.equal(await js(()=>PP.curView()),bar?'in':'top');
    }
    // 鼠标压在系统按钮行时伙伴本就半透明。先离开那一行，再按实际画布检查透明面积。
    await page.mouse.move(9,13);
  }
  async function checkDoor(){
    if(!bar)return;
    await wait(()=>window.testDock.opening.length&&!PP.mainPet().inDoor&&!PP.mainPet().doorBusy()&&!PP.doors.length);
    const frames=await js(()=>window.testDock.opening);
    (report.openings??=[]).push(frames);write();
    assert(frames.length>=4,'未看到完整的启动开门动作');
    assert(frames.some(f=>f.phase==='open'),'看不到开门后的伙伴');
    for(const f of frames){
      assert(f.bar&&f.x>=f.a&&f.x<=f.b,'门在任务栏空位外 '+JSON.stringify(f));
      assert(Math.abs(f.x-f.pet)<=f.limit,'伙伴和门出现在屏幕的两端 '+JSON.stringify(f));
    }
    assert.equal(new Set(frames.map(f=>f.x)).size,1,'出场中小门变换位置');
    if(slow){
      await wait(()=>window.testDock.goal!=null);
      const delayed=await js(()=>window.testDock);
      (report.delayed??=[]).push(delayed);write();
      assert.equal(delayed.lags[0],915);
      assert(delayed.walk.length>8&&delayed.walk.some(f=>f.anim==='walk'||f.anim==='run'),'没有步行前往空位');
      const {from,goal,walk}=delayed;
      assert(goal.x>=goal.a&&goal.x<=goal.b&&goal.x-from>130,JSON.stringify({from,goal}));
      let x=from;
      for(const f of walk.concat(goal)){
        assert(f.x>=x-.1&&f.x-x<20,'走到任务栏空位时突然变换位置 '+JSON.stringify({x,f}));
        x=f.x;
      }
    }
  }
  try{
    await js(()=>{
      PP.noWarm=true;PP.G.save.flags.journalWelcome=1;
      Object.assign(PP.G.save.settings,{fpFull:false,fpMouse:false,fpBox:{size:406,cx:.61,cy:.48}});
      if(!PP.econ.give('apple',3))throw Error('隔离档的苹果没有装进背包');
    });
    await desktop();await checkDoor();await anchor('expand');
    // 先走离初始点，让返回原地的检查能区分重新出生。
    const start=await js(()=>{const {u,v}=PP.isle.fpState().q;return [u,v];});
    await page.keyboard.down('w');await page.waitForTimeout(465);await page.keyboard.up('w');
    await page.waitForTimeout(440);
    const a=await shot('01-world');
    assert(Math.hypot(a.point[0]-start[0],a.point[1]-start[1])>.02,'主角尚未走离原地');
    if(bridge)assert.deepEqual(a.calls,bar?[true,false]:[]);
    if(bridge)assert.equal(a.hidden,bar||mac);
    step('指向桌宠，左键展开世界并走离初始点');
    await page.keyboard.press('n');
    await el('.journal-book [data-topic=picnic]').click();
    const apple=el('.jr-pantry [data-kind=pack]').filter({hasText:'苹果'}).first();
    for(let i=1;i<=2;i++){
      await apple.click();
      await page.waitForFunction(n=>PP.journal.picnic.basket().length===n,i,{timeout:4000});
    }
    assert.deepEqual(await js(()=>PP.journal.picnic.basket().map(o=>o.id)),['apple','apple']);
    const select=el('.journal-book [data-pick]');
    assert.equal(await select.locator('[value=desktop]').textContent(),'桌面小景');
    await select.selectOption('desktop');
    await shot('02-invite');
    assert.doesNotMatch(await el('.journal-book').innerText(),/右键翻开手记/);
    await js(()=>{
      const root=document.getElementById('ui');
      const info=window.watchBook={made:0,peak:root.querySelectorAll('.journal-book').length};
      const ob=new MutationObserver(events=>{
        for(const e of events)for(const child of e.addedNodes)if(child.matches?.('.journal-book'))info.made++;
        info.peak=Math.max(info.peak,root.querySelectorAll('.journal-book').length);
      });
      ob.observe(root,{childList:true});
    });
    await el('.journal-book [data-kind=view]').filter({hasText:'去桌面小景'}).click();
    await wait(()=>PP.curView()==='band'&&PP.scene.active()&&!!document.querySelector('.journal-book [data-kind=spread]'));
    await page.waitForTimeout(1390);
    const p=await shot('03-diorama');
    assert.equal(p.pet,a.pet);assert.deepEqual(p.basket,['apple','apple']);
    assert.deepEqual([p.book,p.panel,p.made,p.peak,p.frames],[1,1,1,1,0]);
    assert(!p.w&&!p.isle&&!p.open&&!p.planet);assert(!p.toast.includes('风景'));
    assert.deepEqual(p.calls,a.calls,'从世界去小景不应请求任务栏过渡');
    assert(!p.bar&&p.lastMini===(bar?'in':'top'));
    assert(!p.hidden&&p.coverage>.15,'桌面小景只有菜单，实际场景没有显示');
    assert.equal(await select.inputValue(),'desktop');
    const spread=el('.journal-book [data-kind=spread]');
    assert.equal((await spread.innerText()).trim(),'铺开野餐布');
    step('野餐页只续开一次，桌面小景里没有残留的三维控件');
    await spread.click();await el('[data-kind=eat]').first().waitFor();
    assert.match(await el('.jr-pic-bottom small').innerText(),/桌面小景/);
    await shot('04-picnic');await el('[data-kind=eat]').first().click();
    await wait(()=>PP.journal.picnic.basket().length===1);
    assert.equal(await js(()=>PP.journal.read().photos?.[0]?.place),'desktop');
    await page.keyboard.press('Escape');await el('.journal-book').waitFor({state:'detached'});
    step('小景分享一颗苹果，野餐相片保留正确地点');
    const middle=await js(()=>{const b=PP.scene.vrect();return [(b.x0+b.x1)/2,(b.y0+b.y1)/2];});
    await page.mouse.move(...middle);
    await el('.sdock:not([inert]) [data-h=fold]').click();await desktop();
    await wait(()=>!!PP.journal.activePet()&&!!PP.mainPet()?._stamp);
    const b=await shot('05-mini');assert.equal(b.pet,a.pet);assert.deepEqual(b.basket,['apple']);
    if(bridge)assert.deepEqual(b.calls,bar?[true,false,true]:[]);
    // 旧存档的两种地点共用 desktop，保持透明时仍应能分清「去小景」和「就在这里吃」。
    const acts=await js(()=>PP.journal.plan('picnic').rows.flatMap(r=>r.acts).map(a=>a.label));
    assert(acts.includes('去桌面小景')&&acts.includes('就在这里吃'));
    const desk=await js(()=>PP.journal.plan('desk').rows.flatMap(r=>r.acts).filter(a=>a.kind==='view').map(a=>a.label));
    assert.deepEqual(desk,['去桌面小景']);
    assert(!await js(()=>PP.ui.modalOpen()||PP.scene.active()));
    await anchor('expand');const c=await shot('06-return');
    assert.equal(c.pet,a.pet);assert.equal(c.world,a.world);assert.deepEqual(c.basket,['apple']);assert(!c.book);
    assert.equal(c.point[2],a.point[2]);
    assert(Math.hypot(c.point[0]-a.point[0],c.point[1]-a.point[1])<.05,'重新展开时位置发生改变');
    step('小景收回极简，再展开世界，主角、地点与野餐篮连续');
    await page.keyboard.press('n');await el('.journal-book [data-topic=desk]').click();
    await el('.journal-book [data-kind=view]').filter({hasText:'在桌面陪我'}).click();
    await desktop();await page.waitForTimeout(510);const d=await shot('07-desk');
    assert.equal(d.pet,a.pet);assert(!d.book&&!d.panel&&!d.planet&&!d.open&&!d.frames&&!d.scene);
    if(bridge)assert.deepEqual(d.calls,bar?[true,false,true,false,true]:[]);
    await page.reload();await wait(()=>PP.started);await desktop();await checkDoor();
    // 重开时先等真实开门动作结束，否则即使内存里已经有主角，立绘可能还没有走进画面。
    await wait(()=>{const p=PP.mainPet();return PP.G.pets.includes(p)&&!p.inDoor&&!p.outing&&!p.held&&!!p._stamp&&
      p.x>0&&p.x<innerWidth&&p.y>0&&p.y<=innerHeight;});
    await page.waitForTimeout(295);
    const end=await shot('08-reopen');
    assert.equal(end.pet,a.pet);assert.deepEqual(end.basket,['apple']);assert(!end.book&&!end.w);
    for(const snap of [b,d,end])assert(snap.coverage>0&&snap.coverage<.05,'桌宠没有出现或收回后仍保留背景 '+snap.name);
    step('在桌面陪我与重开都回极简，保留剩余食物，不打开手记');
    return {profile:report.profile,steps:report.checks.length,shots:report.snapshots.length,calls:d.calls};
  }catch(error){
    report.error=String(error);write();
    await shot('error').catch(()=>{});throw error;
  }
}
runPlaytest(run,{nativeGPU:process.env.DESKTOPIA_GPU==='1',persistOnReload:true,viewport:{width:946,height:627},
   async setup(page){
     page.setDefaultTimeout(14000);await page.route(/^https?:/i,r=>r.abort());
     if(!bridge)return;
     await page.addInitScript(({bar,mac,slow})=>{
       const id='pixelpets.save.v1',first=!sessionStorage.getItem('journal-profile');
       const bridge=window.testDock={calls:[],opening:[],walk:[],lags:[]};
       if(bar)requestAnimationFrame(function watch(){
         const P=window.PP;
         if(P?.G?.isle)return;
         if(P?.started&&P.doors.length){
           const p=P.mainPet(),[a,b]=P.miniZone(),{x,phase}=P.doors[0];
           bridge.opening.push({a,b,x,phase,bar:!!P.G.bar,pet:p.x,limit:42*P.G.S});
         }
         if(slow&&P?.started&&P.G.bar&&!bridge.goal){
           const p=P.mainPet(),[a,b]=P.miniZone();
           if(P.G.bar.walkIn){
             bridge.from??=P.G.bar.walkIn.from;
             bridge.walk.push({x:p.x,t:Math.round(performance.now()),anim:p.anim,action:p.action});
           }else if(bridge.walk.length&&p.target==null)bridge.goal={x:p.x,a,b,t:Math.round(performance.now())};
         }
         requestAnimationFrame(watch);
       });
       window.petAPI={
         platform:mac?'darwin':'win32',
         load:async()=>{
           const source=localStorage.getItem(id);
           if(!first)return source;
           sessionStorage.setItem('journal-profile','1');
           const s=JSON.parse(source),pref=bar||mac?'in':'top';
           // 模拟旧版可停靠偏好。macOS 即使读到 Windows 档也不得请求系统停靠。
           Object.assign(s.settings,{mode:'mini',lastMini:pref,taskbar:pref==='in',deskLook:pref,miniMain:s.settings.mainId,sceneHidden:bar||mac});
           return JSON.stringify(s);
         },
         save:t=>localStorage.setItem(id,t),
         async setBarMode(on){bridge.calls.push(on);await new Promise(f=>setTimeout(f,35));return on&&!mac?{h:44}:null;},
         barScan:async()=>{
           const lag=slow&&!bridge.lags.length?915:330;
           bridge.lags.push(lag);
           // 启动退路最右可达 284px，第二次开门还可能朝右走。两轮都要实走超过 130px。
           await new Promise(f=>setTimeout(f,lag));return {w:innerWidth,free:[lag===915?[426,712]:[12,286]]};
         },
         onWindowHidden(){},setInteractive(){},onCursor(){},onIdle(){},onHotkey(){},onTray(){},setTrayMenu(){},setOnTop(){}
       };
     },{bar,mac,slow});
   }
}).catch(e=>{console.error(e);process.exitCode=1;});
