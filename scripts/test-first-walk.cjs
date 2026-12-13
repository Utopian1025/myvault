// 隔离的新档。从欢迎卡出发，沿途只点击可见控件，或按控件上写的键。
// DESKTOPIA_GPU=1 node scripts/test-first-walk.cjs ../Desktopia-evidence/walk [--resume] [--keys] [--small] [--night]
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
  const browser=await chromium.launch({headless:true,executablePath:process.env.BROWSER_PATH||undefined,
    ignoreDefaultArgs:['--enable-unsafe-swiftshader'],args:['--disable-software-rasterizer','--disable-background-networking']});
  const page=await browser.newPage({viewport:small?{width:602,height:432}:{width:1230,height:818}});
  page.setDefaultTimeout(42000);
  const js=f=>page.evaluate(f),one=s=>page.locator(s).first(),click=sel=>one(sel).click();
  const save=()=>fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));
  const shot=async name=>page.screenshot({path:path.join(out,name+'.png'),animations:'disabled'});
  page.on('pageerror',e=>report.errors.push(e.stack||e.message));
  page.on('console',m=>{
    if(m.type()==='error'||/GL_INVALID|save failed|\[Desktopia\] .*Error/i.test(m.text()))report.errors.push(m.text().slice(0,220));
  });
  await page.addInitScript(night=>{
    const Native=Date,delta=+new Native(2026,night?11:5,12,night?22:13,10)-Native.now();
    window.Date=class extends Native{constructor(...a){super(...(a.length?a:[Native.now()+delta]));}static now(){return Native.now()+delta;}};
  },arg('night'));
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
    await one('[data-start=walk]').waitFor({state:'visible'});
    await page.waitForTimeout(320);
    assert.equal(await page.locator('[data-start]:visible').count(),3);
    await shot('00-invitation');await click('[data-start=walk]');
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
    await act('back');
    await one('[data-step=return],[data-step=reopen]').waitFor();
    if(await one('[data-step=reopen]').isVisible())await act('reopen');
    await act('return');await act('history');
    await one('.jr-arrived img').waitFor();
    await page.waitForTimeout(350);await shot('10-footprints');
    assert.equal(await js(()=>PP.isle.dest()),null);
    const w=await js(()=>PP.firstWalk.read());
    assert.equal(w.home,true);assert.equal(w.on,false);assert.equal(w.done,true);assert.deepEqual(w.event,ev);
    assert.match(w.shot,/^data:image\/webp;base64,/);
    fs.writeFileSync(path.join(out,'photo.webp'),Buffer.from(w.shot.split(',')[1],'base64'));
    await click('.jr-arrived [data-jr=close]');
    await page.waitForTimeout(600);await shot('11-free');
    assert.equal(await one('.walk-card').count(),0);
    await page.keyboard.press('g');await one('.routebook').waitFor();
    await page.keyboard.press('Escape');await one('.routebook').waitFor({state:'detached'});
    await page.keyboard.press('n');await click('[data-page=history]');await one('.jr-walk-finish').waitFor();
    assert.equal(await one('.jr-arrived').count(),0);
    assert.equal(await one('[data-jr=walk]').count(),0);
    assert.deepEqual(report.errors,[]);
    report.passed=true;
  }catch(e){
    report.fail=String(e);await step().catch(()=>{});await shot('failed').catch(()=>{});throw e;
  }finally{save();await browser.close();}
  console.log('PASS',out);
}
run().catch(e=>{console.error(e);process.exitCode=1;});
