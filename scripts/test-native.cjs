// 已打包程序的独立存档、IPC 与重启迁移验收。--live 另在本机默认驱动实绘，检查漫游与心跳。
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const pollPage=require('./native-poll.cjs');
const {_electron}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const root=path.resolve(__dirname,'..'),out=path.resolve(process.env.DESKTOPIA_QA_DIR||path.join(root,'../Desktopia-evidence/native-profile'));
fs.mkdirSync(path.join(out,'PixelNest'),{recursive:true});
const saveFile=path.join(out,'PixelNest/save.json');
if(!fs.existsSync(saveFile))fs.writeFileSync(saveFile,JSON.stringify({v:1,savedAt:Date.now(),settings:{mode:'band',isle:false,scene:'forest',sound:false,ambient:false,weather:'sun',mainId:'qa-cat',fpMouse:false},pets:[{id:'qa-cat',species:'cat',coat:'orange',name:'验收伙伴',wild:false,ownHome:'castle',born:Date.now(),traits:{},needs:{},affection:5,trust:50,rel:{},stats:{pets:0,pokes:0,feeds:0,gifts:0,fetch:0,tricks:0},memories:[],adapt:new Array(24).fill(0),stash:0,x:null}],flags:{welcomed:1,onboard:9}}));
const existing=JSON.parse(fs.readFileSync(saveFile,'utf8'));existing.settings.isle=false;existing.settings.mode='band';fs.writeFileSync(saveFile,JSON.stringify(existing));
const live=process.argv.includes('--live'),trace=process.argv.includes('--trace');
const track=(phase,n)=>{if(trace)console.error(phase,Date.now()-n);};
(async()=>{let baseline;const report=[];for(let pass=0;pass<2;pass++){
 const t0=Date.now();
 const app=await _electron.launch({executablePath:process.env.DESKTOPIA_TEST_EXE || path.join(root,'dist/win-unpacked/PixelNest.exe'),args:live?[]:['--use-angle=swiftshader','--enable-unsafe-swiftshader'],env:{...process.env,DESKTOPIA_QA_DIR:out},timeout:120000});
 try{const page=await app.firstWindow(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 const deadline=Date.now()+120000;
 await page.waitForLoadState('domcontentloaded');track('dom',t0);
 while(!await page.evaluate(()=>Boolean(window.PP?.started))){
   if(Date.now()>deadline)throw Error('应用启动超时 '+errors.join(' / '));
   await new Promise(resolve=>setTimeout(resolve,100));
 }
 track('started',t0);
 const runtime=await app.evaluate(({app,BrowserWindow})=>({packaged:app.isPackaged,data:app.getPath('userData'),visible:BrowserWindow.getAllWindows()[0].isVisible()}));assert(runtime.packaged);assert.equal(path.resolve(runtime.data),path.join(out,'PixelNest'));assert(!runtime.visible);
 // 无硬件的持续集成只跑存档与 IPC。实际显卡另测程序的连续渲染、移动与退出。
 if(process.platform==='darwin')assert(await page.evaluate(async()=>petAPI.platform==='darwin' && !PP.MODES.some(m=>m[0]==='bar') && await petAPI.setBarMode(true)===null));
 const driver=await page.evaluate(()=>{
   if(!PP.g3.init())throw Error('原生 WebGL2 不可用');
   const gl=PP.g3.canvas().getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info');
   return ext&&gl.getParameter(ext.UNMASKED_RENDERER_WEBGL);
 });
 track('ready '+driver,t0);
 if(!live){
   // 停用后还会有一帧已排入队列。在进入下一场景前让它完成，不能让它和 IPC 存档同时争用离屏图形进程。
   await page.evaluate(()=>new Promise(resolve=>{
     const schedule=window.requestAnimationFrame.bind(window);
     window.requestAnimationFrame=()=>0;schedule(()=>resolve());
   }));
 }
 track('settled',t0);
 const prev=await page.evaluate(()=>PP.G.save.flags.nativeQA||null);
 if(pass)assert.equal(prev,'persisted');
 // 默认显卡测试第二次直接从浮岛存档启动，避免仅验证桌面档切换。
 const resumed=await page.evaluate(()=>!!(PP.G.save.settings.isle&&PP.G.isle));
 if(live&&pass)assert(resumed,'原生浮岛档重开没有回到岛上');
 const enter=await page.evaluate(()=>{
   const now=performance.now();if(!PP.G.isle)PP.setView('isle');const view=performance.now();
   PP.isle.fpStart();return [view-now,performance.now()-view,PP.g3.worldStage()];
 });
 if(trace)console.error('setView, fpStart, stage',enter);
 track('entered',t0);
 const frames=[];
 if(live){
   assert(!/swiftshader|llvmpipe/i.test(driver));
   const frame=()=>page.evaluate(()=>({q:PP.isle.fpState()?.q,yaw:PP.isle.fpState()?.yaw,stage:PP.g3.worldStage(),errors:PP.G.save.flags.errs?.length||0}));
   await pollPage(page,()=>PP.isle.fpOn()&&['first','full'].includes(PP.g3.worldStage()),null,{polling:30,timeout:75000});
   // 首次升级的指南会拿走方向键。经实装入口关闭它后再测，不替用户关掉正式会话中的指南。
   const opening=await page.evaluate(()=>({guide:!!PP.GUIDE?.active(),book:!!document.querySelector('.dg-book'),
     modal:!!PP.ui?.modalOpen?.(),hidden:document.hidden,transition:!!PP.WORLD_WINDOW?.transition?.(),planet:!!PP.WORLD_WINDOW?.spherical?.()}));
   if(trace)console.error('before input',opening);
   if(opening.guide){
     assert(!pass,'同版重新启动不应重复指南');
     const skip=page.locator('.dg-book [data-guide=skip]');
     await skip.waitFor({state:'visible',timeout:9000});
     await skip.click({timeout:6000});
     await pollPage(page,()=>!PP.GUIDE.active()&&!PP.ui.modalOpen(),null,{polling:30,timeout:6000});
   }
   // 隐藏验收窗口仅向该页发送 Chromium 键盘事件，交给应用的输入监听和渲染循环处理。
   await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
   frames.push(await frame());
   const key=async down=>{
     if(down)await page.keyboard.down('ArrowRight');else await page.keyboard.up('ArrowRight');
     return page.evaluate(()=>[...PP.isle.fpState().keys]);
   };
   assert.ok((await key(true)).includes('tr'));
   try{await pollPage(page,yaw=>Math.abs(PP.isle.fpState().yaw-yaw)>.04,frames[0].yaw,{polling:30,timeout:8000});}
   finally{await key(false);}
   await page.waitForTimeout(370);frames.push(await frame());assert.notEqual(frames[0].yaw,frames[1].yaw);
   if(!pass)await pollPage(page,()=>PP.g3.worldStage()==='full',null,{timeout:160000,polling:250});
   frames.push(await frame());assert(!frames.some(f=>f.errors||!f.q));
   track('rendered',t0);
 }
 const state=await page.evaluate(async stay=>{
   const e=PP.econ.E();PP.G.save.flags.nativeQA='persisted';
   if(!stay)PP.G.save.settings.isle=false;
   PP.save.write();
   const disk=JSON.parse(await petAPI.load());
   return{version:await petAPI.appVersion(),layoutV:e.layoutV,owned:e.owned,layout:e.layout,
     onIsland:!!disk.settings.isle,marker:disk.flags.nativeQA,pets:disk.pets.map(p=>p.id),diskOwned:disk.econ.owned};
 },live);
 assert.equal(state.onIsland,live);
 track('read',t0);
 assert.equal(state.version,require('../package.json').version);
 assert.equal(state.marker,'persisted');assert(state.pets.includes('qa-cat'));assert.equal(state.layoutV,10);assert.deepEqual(state.owned,state.diskOwned);
 if(baseline){assert.deepEqual(state.owned,baseline.owned);assert.deepEqual(state.layout,baseline.layout);}else baseline=state;
 assert.deepEqual(errors,[]);report.push({pass,runtime,driver,live,resumed,frames,elapsed:Date.now()-t0,version:state.version,layoutV:state.layoutV,furniture:state.layout.length,errors});
 }finally{await app.close();}
 }
 const log=path.join(out,'PixelNest/desktopia.log');
 if(fs.existsSync(log))assert.doesNotMatch(fs.readFileSync(log,'utf8'),/恢复窗口|页面进程退出|GPU crashed|uncaught/);
 console.log(JSON.stringify({passed:true,report},null,2));})().catch(e=>{console.error(e);process.exitCode=1;});
