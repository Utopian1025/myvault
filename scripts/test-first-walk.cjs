// 隔离的新档。从极简桌宠展开，沿途只点击可见控件，或按控件上写的键。
// DESKTOPIA_GPU=1 node scripts/test-first-walk.cjs ../Desktopia-evidence/walk [--resume] [--keys] [--small] [--night] [--nursery] [--break] [--retry] [--pot] [--engine]
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const out=path.resolve(process.argv[2]||'../Desktopia-evidence/first-walk');
const url=pathToFileURL(path.resolve(__dirname,'../renderer/index.html')).href;
const arg=k=>process.argv.includes('--'+k),small=arg('small'),keys=arg('keys');
const report={passed:false,errors:[],steps:[]};
async function run(){
  assert.equal(process.env.DESKTOPIA_GPU,'1');
  fs.mkdirSync(out,{recursive:true});
  const viewport=small?{width:602,height:432}:{width:1230,height:818};
  const engine=arg('engine');
  let browser,page;
  if(engine){
    const {_electron}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
    const dir=fs.mkdtempSync(path.join(out,'engine-'));
    fs.writeFileSync(path.join(dir,'.isolated-render-test'),'ok');
    browser=await _electron.launch({executablePath:process.env.DESKTOPIA_DEV_EXE||require('electron'),
      args:[path.join(__dirname,'isolated-render-test.cjs'),'--user-data-dir='+dir,'--disable-software-rasterizer','--disable-background-networking'],
      env:{...process.env,DESKTOPIA_QA_DIR:dir,DESKTOPIA_QA_SIZE:viewport.width+'x'+viewport.height},timeout:90000});
    page=await browser.firstWindow();
    report.engine=await browser.evaluate(()=>process.versions.electron);
  }else{
    browser=await chromium.launch({headless:true,executablePath:process.env.BROWSER_PATH||undefined,
      ignoreDefaultArgs:['--enable-unsafe-swiftshader'],args:['--disable-software-rasterizer','--disable-background-networking']});
    page=await browser.newPage({viewport});
    report.engine=browser.version();
  }
  page.setDefaultTimeout(42000);
  const js=f=>page.evaluate(f),one=s=>page.locator(s).first(),click=sel=>one(sel).click();
  const save=()=>fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));
  const shot=async name=>page.screenshot({path:path.join(out,name+'.png'),animations:'disabled'});
  page.on('pageerror',e=>report.errors.push(e.stack||e.message));
  let notices=0;
  page.on('console',m=>{
    if(notices<12&&m.type()==='warning'){console.log('warning',m.text().slice(0,436));notices++;}
    if(m.type()==='error'||/GL_INVALID|save failed|\[Desktopia\] .*Error/i.test(m.text()))report.errors.push(m.text().slice(0,220));
  });
  await page.addInitScript(({night,term})=>{
    const get=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(k,...args){
      const gl=get.call(this,k,...args);
      if(k==='webgl2'&&!this.observed){
        this.observed=true;
        for(const evt of ['webglcontextlost','webglcontextrestored'])
          this.addEventListener(evt,e=>console.warn(e.type,Math.round(performance.now()),e.statusMessage));
        if(!gl)console.warn('webgl2 unavailable',Math.round(performance.now()));
      }
      return gl;
    };
    const Native=Date,delta=+new Native(2026,night?11:5,term?21:12,night?22:13,10)-Native.now();
    window.Date=class extends Native{constructor(...a){super(...(a.length?a:[Native.now()+delta]));}static now(){return Native.now()+delta;}};
    if(term){
      const poll=()=>{
        const p=window.PP,g=p?.G,env=p?.env;
        if(!g?.save?.flags||!env||!p?.started)return;
        const e=env.get(),today=p.U.dateKey(e.date);
        if(g.save.flags['term:'+today]&&!window.__termWhen){
          window.__termWhen={at:Math.round(performance.now()),today,active:!!p.firstWalk?.active(),
            pending:!!p.JOURNEY?.busy(),modal:!!p.ui?.modalOpen?.(),view:g.isle?'world':'desktop',
            hint:!!p.onboard?.waiting?.(),welcome:g.save.flags.journalWelcome};
        }
      };
      setInterval(poll,137);
    }
  },{night:arg('night'),term:arg('term')});
  const step=async()=>{
    const info=await js(()=>{
      const b=document.querySelector('.walk-card [data-walk-next]'),el=b?.parentNode,r=el?.getBoundingClientRect();
      const q=PP.isle.fpState()?.q,w=PP.firstWalk.read();
      return {t:Math.round(performance.now()),step:el?.dataset.step,label:b?.innerText,place:PP.isle.dest()||'castle',
        here:q&&[q.u,q.v,q.z].map(v=>+v.toFixed(2)),observed:w?.event?.id,home:w?.home,done:w?.done,photo:w?.shot?.length,
        height:r&&Math.round(r.height),covered:el&&[...document.querySelectorAll('.toast')].some(t=>{
          const a=t.getBoundingClientRect();return a.left<r.right&&a.right>r.left&&a.top<r.bottom&&a.bottom>r.top;
        }),width:r&&Math.round(r.width),fits:r&&r.x>=0&&r.y>=0&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1&&el.scrollWidth<=el.clientWidth+2,
        lock:!!document.pointerLockElement,stage:PP.g3.worldStage()};
    });
    if(arg('term')&&info.step){
      report.term=await js(()=>{
        PP.env.tick();
        const e=PP.env.get(),dk=PP.U.dateKey(e.date);
        return {target:e.term.today?.name,date:dk,flag:!!PP.G.save.flags['term:'+dk],when:window.__termWhen,
          toast:[...document.querySelectorAll('.toast')].some(x=>x.textContent.startsWith('今天'))};
      });
      assert(report.term.target&&!report.term.flag&&!report.term.toast,'节气不应抢在引导上方 '+JSON.stringify(report.term));
    }
    report.steps.push(info);console.log(JSON.stringify(info));save();return info;
  };
  const act=async (id,mode=keys)=>{
    const name='.walk-card[data-step="'+id+'"]';
    await one(name+' [data-walk-next]').waitFor({state:'visible'});
    await page.waitForTimeout(187);
    const here=await step();
    assert.equal(here.step,id);assert.equal(here.fits,true);assert.ok(here.height<=72);assert.equal(here.covered,false);assert.equal(here.lock,false);
    await shot(String(report.steps.length).padStart(2,'0')+'-'+id);
    if(mode){
      const key=(await one(name+' kbd').textContent()).trim();
      if(key==='W'){
        await page.keyboard.down('w');
        try{await one(name).waitFor({state:'hidden',timeout:16000});}
        finally{await page.keyboard.up('w');}
      }else await page.keyboard.press(key==='↵'?'Enter':key.toLowerCase());
    }else await click(name+' [data-walk-next]');
  };
  try{
    await page.goto(url,{waitUntil:'domcontentloaded'});
    const layout=report.viewport=await js(()=>({width:innerWidth,height:innerHeight,dpr:devicePixelRatio,bridge:!!window.petAPI}));
    assert.equal(layout.bridge,false,'需要隔离渲染器');
    assert.equal(layout.width,viewport.width);assert.equal(layout.height,viewport.height);
    await page.waitForFunction(()=>window.PP?.started&&PP.isMinimal()&&PP.mainPet()&&!PP.mainPet().inDoor);
    assert.equal(await page.locator('[data-start]:visible').count(),0);
    await page.keyboard.press('Tab');
    const expand='.hoverbar [data-h=expand]';
    await one(expand).waitFor({state:'visible'});
    report.toolbar=await page.locator('.hoverbar button:visible').evaluateAll(nodes=>
      nodes.map(el=>[el.dataset.h,el.textContent.trim()]));
    assert.deepEqual(report.toolbar,[['expand','展开世界'],['care','照料'],['planet','水晶球']]);
    assert.ok(await one(expand).evaluate(el=>document.activeElement===el));
    await shot('00-desktop');
    if(keys)await page.keyboard.press('Enter');else await click(expand);
    await one('[data-start=walk]').waitFor({state:'visible'});
    await page.waitForTimeout(320);
    assert.equal(await page.locator('[data-start]:visible').count(),1);
    assert.ok(await js(()=>PP.isle.fpOn()&&!PP.isle.dest()&&!PP.firstWalk.active()));
    if(arg('retry')){
      await js(()=>{
        const start=PP.firstWalk.resume;window.wtries=0;
        PP.firstWalk.resume=()=>++window.wtries===1?false:start();
      });
      await click('[data-start=walk]');
      await one('.walk-invite:not([aria-busy]) [role=status]').waitFor();
      await shot('00-unavailable');
      assert.equal(await js(()=>window.wtries),1);
    }
    await js(()=>{
      const el=document.querySelector('[data-start=walk]');
      el.addEventListener('click',()=>{
        requestAnimationFrame(()=>{
          window.inviteStatus=[el.disabled,el.innerText,el.isConnected,!!document.querySelector('.walk-invite[aria-busy="true"]')];
          el.click();
        });
      },{once:true});
    });
    await shot('00-invitation');await click('[data-start=walk]');
    await page.waitForFunction(()=>window.inviteStatus);
    report.firstReaction=await js(()=>window.inviteStatus);
    assert.deepEqual(report.firstReaction,[true,'准备中…',true,true]);
    if(arg('retry')){
      // 按钮立刻变成“准备中”，实际启动刻意排在这帧之后。先等散步真正开始再核对双击次数。
      await page.waitForFunction(()=>PP.firstWalk.active()&&window.wtries>=2);
      assert.equal(await js(()=>window.wtries),2);
    }
    if(arg('resume')){
      await act('gate',false);await one('[data-step=approaching]').waitFor();
      await click('[data-walk-pause]');await page.waitForTimeout(1100);
      assert.equal(await one('.walk-card').count(),0);
      await page.keyboard.press('n');await click('[data-jr=walk]');
    }
    await act('gate');await act('open');await act('through');
    await act('track');await act('observe');
    await one('[data-step=back]').waitFor();
    const ev=await js(()=>PP.firstWalk.read().event);
    assert.equal(ev.id,'deer');assert.equal(ev.place,'forest');
    if(arg('resume')){
      await page.waitForTimeout(1440);await page.reload({waitUntil:'domcontentloaded'});
      await page.waitForFunction(()=>window.PP?.started);
      await one('.walk-card').waitFor({state:'visible',timeout:60000});
      assert.ok(await js(()=>PP.isle.fpOn()));
    }
    if(arg('nursery')){
      await one('.walk-card[data-step=back]').waitFor();await shot('06-forest');
      await click('[data-walk-detour]');
      if(arg('break')){
        await one('[data-step=seeking]').waitFor();
        await click('[data-walk-next]');
        await act('seek');
      }
      await act('plant');
      await act('seek');
      await act('plant');
      if(arg('break')){
        await one('[data-step=seek]').waitFor();await page.waitForTimeout(1240);
        await page.reload({waitUntil:'domcontentloaded'});
        await page.waitForFunction(()=>window.PP?.started);
      }
      await act('seek');await act('plant');await act('seek');await act('plant');
      await one('[data-step=back]').waitFor();
      report.grown=await js(()=>PP.FIELDWORK.state('forest'));
      assert.ok(report.grown.done);assert.deepEqual(report.grown.a,[0,1,2]);
      assert.equal(await one('[data-walk-detour]').isVisible(),false);
    }
    await act('back');
    await one('[data-step=return],[data-step=reopen]').waitFor();
    if(await one('[data-step=reopen]').isVisible())await act('reopen');
    await act('return');await act('history');
    await one('.jr-arrived img').waitFor();
    await page.waitForTimeout(350);await shot('10-footprints');
    assert.equal(await js(()=>PP.isle.dest()),null);
    const w=await js(()=>PP.firstWalk.read());
    if(arg('nursery'))assert.equal(w.seeded,true);
    assert.equal(w.home,true);assert.equal(w.on,false);assert.equal(w.done,true);assert.deepEqual(w.event,ev);
    assert.match(w.shot,/^data:image\/webp;base64,/);
    fs.writeFileSync(path.join(out,'photo.webp'),Buffer.from(w.shot.split(',')[1],'base64'));
    if(arg('pot')){
      assert.ok(arg('nursery'),'--pot 需要同时带 --nursery');
      const count=await js(()=>PP.econ.count('r_moonfern'));
      assert.ok(count>0);
      await click('.jr-arrived [data-jr=grow]');
      await page.waitForFunction(()=>{
        const f=PP.isle.fpState();
        return f&&!f.mapGoal&&!f.auto&&f.aim&&PP.isle.fpDebug.hot()?.pr?.id===160;
      },null,{timeout:42000});
      await shot('11-arrive');report.greenhouse=await step();
      const card=async(mode)=>{
        await page.keyboard.press('e');
        await one('.herb-page [data-herb='+mode+']').waitFor({timeout:4200});
        await page.waitForTimeout(454);await shot('12-'+mode);
        await click('.herb-page [data-herb='+mode+']');
        await page.waitForFunction(v=>PP.isle.fpState().work?.verb===v,mode,{timeout:3500});
        await page.waitForTimeout(mode==='sow'?692:983);await shot('13-'+mode);
        await page.waitForFunction(()=>!PP.isle.fpState().work,null,{timeout:4088});
        await page.waitForTimeout(428);
        const f=await js(()=>PP.LIFE.potInfo(0));
        assert.equal(f?.id,'moonfern');assert.equal(f.wet,mode==='water');
        const aim=await js(()=>{
          const I=PP.isle,D=I.fpDebug,f=I.fpState();
          return {id:D.hot()?.pr?.id,label:f.aim,eye:f._cam?.eye,pitch:f._cam?.pitch,third:f._cam?.third};
        });
        (report.potAim??=[]).push({mode,...aim});
        assert.equal(aim.id,160,'动作完成后准星应仍然指向一号盆');
        assert.equal(await js(()=>PP.econ.count('r_moonfern')),count-1);
        return f;
      };
      report.fern=[await card('sow'),await card('water')];
      await shot('14-watered');
    }else await click('.jr-arrived [data-jr=close]');
    await page.waitForTimeout(600);await shot('11-free');
    assert.equal(await one('.walk-card').count(),0);
    if(arg('term')){
      assert(await js(()=>{
        PP.env.tick();const e=PP.env.get();
        return !!PP.G.save.flags['term:'+PP.U.dateKey(e.date)];
      }),'首次散步后未补发节气');
    }
    await page.keyboard.press('g');await one('.routebook').waitFor();
    await page.keyboard.press('Escape');await one('.routebook').waitFor({state:'detached'});
    await page.keyboard.press('n');await click('[data-page=history]');await one('.jr-walk-finish').waitFor();
    assert.equal(await one('.jr-arrived').count(),0);
    assert.equal(await one('[data-jr=walk]').count(),0);
    assert.deepEqual(report.errors,[]);
    if(arg('pot')){
      assert.equal(await one('[data-jr=grow]').count(),0);
      await js(()=>PP.save.write());
      await page.reload({waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.PP?.started);
      const f=await js(()=>PP.LIFE.potInfo(0));
      assert.equal(f?.id,'moonfern');assert.equal(f.wet,true);
      assert.equal(await js(()=>PP.firstWalk.read().done),true);
      assert.deepEqual(report.errors,[]);
    }
    report.passed=true;
  }catch(e){
    report.fail=String(e);await step().catch(()=>{});await shot('failed').catch(()=>{});throw e;
  }finally{save();await browser.close();}
  console.log('PASS',out);
}
run().catch(e=>{console.error(e);process.exitCode=1;});
