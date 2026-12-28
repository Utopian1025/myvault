// 用打包后的 Electron 和全新临时用户目录。实际写盘、退出、再次启动、设置重开。
// DESKTOPIA_TEST_EXE=<应用路径> node scripts/test-native-guide.cjs <证据目录>
'use strict';
const pollPage=require('./native-poll.cjs');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {_electron}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const version=require('../package.json').version;
const exe=process.env.DESKTOPIA_TEST_EXE||path.resolve(__dirname,'../dist/win-unpacked/PixelNest.exe');
const out=path.resolve(process.argv[2]||os.tmpdir());
fs.mkdirSync(out,{recursive:true});
const dir=fs.mkdtempSync(path.join(out,'guide-')),home=path.join(dir,'PixelNest'),file=path.join(home,'save.json');
const report={version,platform:process.platform,passes:[],errors:[]};
const write=()=>fs.writeFileSync(path.join(dir,'guide.json'),JSON.stringify(report,null,2));
const read=()=>JSON.parse(fs.readFileSync(file,'utf8'));
async function check(key,automatic){
  const app=await _electron.launch({executablePath:exe,env:{...process.env,DESKTOPIA_QA_DIR:dir},
    args:['--mute-audio','--use-angle=swiftshader','--enable-unsafe-swiftshader'],timeout:100000});
  try{
    const page=await app.firstWindow();
    await page.waitForLoadState('domcontentloaded');
    page.on('pageerror',e=>report.errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error')report.errors.push(m.text().slice(0,270));});
    await pollPage(page,()=>window.PP?.started&&PP.APP_VERSION,null,{polling:140,timeout:50000});
    const runtime=await app.evaluate(({app,BrowserWindow})=>{
      const win=BrowserWindow.getAllWindows()[0];
      const hidden=!win.isVisible();
      win.setOpacity(0);win.setIgnoreMouseEvents(true);win.setFocusable(false);win.showInactive();
      return {hidden,version:app.getVersion(),packaged:app.isPackaged,dir:app.getPath('userData')};
    });
    assert(runtime.hidden&&runtime.packaged);
    // 比对最终目录，兼容临时目录是符号链接的安装环境。
    assert.equal(fs.realpathSync(runtime.dir),fs.realpathSync(home));assert.equal(runtime.version,version);
    const book=page.locator('.sf-guide'),click=s=>page.locator(s).evaluate(el=>el.click());
    await pollPage(page,()=>!document.hidden,null,{polling:125,timeout:10000});
    if(!automatic){
      await page.waitForTimeout(1600);
      assert.equal(await book.count(),0,'普通重启不应自动打开');
      assert.equal(await page.evaluate(()=>PP.GUIDE.active()),false);
      await page.evaluate(()=>PP.menuRun('settings'));
      await click('[data-t=base]');await click('[data-r=guide]');
    }
    await book.waitFor({state:'visible',timeout:12000});
    assert.equal(await book.count(),1);
    const item=await page.evaluate(()=>{
      const b=document.querySelector('.sf-guide'),r=b.getBoundingClientRect();
      return {version:PP.G.save.settings.guideVersion,main:PP.G.save.settings.mainId,
        quiet:!!PP.G.save.settings.quiet,name:PP.mainPet()?.d.name,
        title:b.querySelector('.dg-text h2')?.textContent,
        visible:r.top>=-1&&r.left>=-1&&r.bottom<=innerHeight+1&&r.right<=innerWidth+1,
        start:b.querySelector('.dg-book').dataset.page,alerts:document.querySelectorAll('.walk-card,.updchip').length};
    });
    assert.equal(item.version,version);assert(item.visible&&item.start==='0'&&!item.alerts);
    if(key==='upgrade')assert.match(item.title,/接着走/);
    if(key==='fresh')assert.doesNotMatch(item.title,/接着走/);
    if(key.startsWith('upgrade')){assert.equal(item.name,'云栗');assert(item.quiet);assert.equal(item.main,report.passes[0].main);}
    const pic=await app.evaluate(async({BrowserWindow})=>{
      const web=BrowserWindow.getAllWindows()[0].webContents;
      const image=await web.capturePage();return image.toPNG().toString('base64');
    });
    fs.writeFileSync(path.join(dir,key+'.png'),Buffer.from(pic,'base64'));
    await click('[data-guide=next]');assert.equal(await page.locator('.dg-book').getAttribute('data-page'),'1');
    await click('.sf-guide .bar .x');await book.waitFor({state:'detached'});
    await page.evaluate(()=>PP.save.write());
    await page.waitForTimeout(400);
    assert.equal(read().settings.guideVersion,version);
    report.passes.push({key,automatic,...item});write();
  }finally{await app.close();}
}
(async()=>{
  await check('fresh',true);
  await check('reopen',false);
  const data=read();
  assert(data.pets.length);
  data.settings.lastVersion='0.44.0';delete data.settings.guideVersion;
  data.settings.quiet=true;data.settings.mainId=data.pets[0].id;
  data.pets[0].name='云栗';data.savedAt=Date.now();
  fs.writeFileSync(file,JSON.stringify(data));
  await check('upgrade',true);
  await check('upgrade-reopen',false);
  assert.deepEqual(report.errors,[]);
  console.log('指南首开与设置重进通过',report.passes.map(s=>s.key),dir);
})().catch(e=>{report.errors.push(String(e));write();console.error(e);process.exitCode=1;});
