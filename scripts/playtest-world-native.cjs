// 给桌宠真实入口、地图与乘车测试提供独立原生环境。禁用全局钩子、自动更新和系统设置写入。
// 只打开新建的隐藏验收窗口。用合成回调唤醒其正常绘制，回调中不读取画面。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {_electron}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const pollPage=require('./native-poll.cjs');
const version=require('../package.json').version,root=path.resolve(__dirname,'..');

// 同一轮的两次进程启动只能复用本函数刚建的测试目录。保留浏览器缓存，存档仍从相同的极简入口开始。
async function nativeWorld(run,out,{width,height,relaunch,configure}){
  const folder=fs.mkdtempSync(path.join(out,'test-'));
  await launch(run,out,folder,false,width,height,configure);
  if(relaunch){
    const next=path.join(out,'relaunch');
    fs.mkdirSync(next);
    await launch(page=>relaunch(page,next),next,folder,true,width,height,configure);
  }
}
async function launch(run,out,folder,again,width,height,configure){
  const data=path.join(folder,'PixelNest');
  const dev=process.env.DESKTOPIA_DEV_EXE;
  const executablePath=dev||process.env.DESKTOPIA_TEST_EXE||path.join(root,'dist/win-unpacked/PixelNest.exe');
  if(!again)fs.mkdirSync(data);
  else assert(fs.existsSync(path.join(data,'save.json')));
  const seed={v:1,savedAt:Date.now(),settings:{
    mode:'mini',guideVersion:version,isle:false,mainId:'rider',sound:false,quiet:true,ambient:false,
    autoQuiet:false,weather:'clear',fpMouse:false,fpFull:false,fpQ:'balanced',fpAdaptive:true,fpDist:7,
    worldHigh:false,fpBox:{cx:.5,cy:.5,size:Math.min(width,height)},planetBox:{cx:.5,cy:.5,size:421},sleepMode:{on:false}},
    flags:{journalWelcome:true,welcomed:1,onboard:9},
    pets:[{id:'rider',name:'小麦',species:'cat',coat:'orange',wild:false,ownHome:'castle',born:Date.now(),
      needs:{},traits:{},affection:7,trust:57,rel:{},stats:{},memories:[],adapt:Array(24).fill(0),stash:0,x:null}]};
  if(configure)configure(seed);
  fs.writeFileSync(path.join(data,'save.json'),JSON.stringify(seed));
  const args=['--mute-audio','--disable-background-timer-throttling','--disable-backgrounding-occluded-windows',
    '--disable-renderer-backgrounding','--disable-features=CalculateNativeWinOcclusion'];
  if(dev)args.push(root);
  const begin=Date.now(),app=await _electron.launch({executablePath,env:{...process.env,DESKTOPIA_QA_DIR:folder},args,timeout:100000});
  const report={version,again,errors:[]};
  try{
    const page=await app.firstWindow();
    page.on('pageerror',e=>report.errors.push(e.message));page.on('crash',()=>report.errors.push('渲染进程退出'));
    page.on('console',e=>{if(e.type()==='error')report.errors.push(e.text().slice(0,260));});
    await pollPage(page,()=>!!window.PP?.started,null,{polling:90,timeout:80000});
    const host=report.host=await app.evaluate(({app,BrowserWindow})=>{
      const win=BrowserWindow.getAllWindows()[0];
      return {packaged:app.isPackaged,version:app.getVersion(),data:app.getPath('userData'),visible:win.isVisible(),bounds:win.getContentBounds()};
    });
    assert.equal(path.resolve(host.data),data);assert.equal(host.packaged,!dev);assert.equal(host.version,version);assert(!host.visible);
    await app.evaluate(({BrowserWindow})=>{
      const wc=BrowserWindow.getAllWindows()[0].webContents;
      globalThis.pulseCount=0;wc.beginFrameSubscription(false,()=>{globalThis.pulseCount++;});
    });
    report.started=Date.now()-begin;console.log('native ready',report.started);
    await run(page,app);
    report.pulses=await app.evaluate(()=>globalThis.pulseCount);
    assert(report.pulses>3);
    assert.deepEqual(report.errors,[]);
    report.passed=true;
  }finally{
    report.elapsed=Date.now()-begin;
    fs.writeFileSync(path.join(out,'native.json'),JSON.stringify(report,null,2));
    await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows()[0]?.webContents.endFrameSubscription()).catch(()=>{});
    await app.close();
  }
}
module.exports={nativeWorld};
