// 已打包 Windows 程序的独立存档、IPC 与重启迁移验收。
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {_electron}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const root=path.resolve(__dirname,'..'),out=path.resolve(process.env.DESKTOPIA_QA_DIR||path.join(root,'../Desktopia-evidence/native-profile'));
fs.mkdirSync(path.join(out,'PixelNest'),{recursive:true});
const saveFile=path.join(out,'PixelNest/save.json');
if(!fs.existsSync(saveFile))fs.writeFileSync(saveFile,JSON.stringify({v:1,savedAt:Date.now(),settings:{mode:'band',isle:false,scene:'forest',sound:false,ambient:false,weather:'sun',mainId:'qa-cat',fpMouse:false},pets:[{id:'qa-cat',species:'cat',coat:'orange',name:'验收伙伴',wild:false,ownHome:'castle',born:Date.now(),traits:{},needs:{},affection:5,trust:50,rel:{},stats:{pets:0,pokes:0,feeds:0,gifts:0,fetch:0,tricks:0},memories:[],adapt:new Array(24).fill(0),stash:0,x:null}],flags:{welcomed:1,onboard:9}}));
const existing=JSON.parse(fs.readFileSync(saveFile,'utf8'));existing.settings.isle=false;existing.settings.mode='band';fs.writeFileSync(saveFile,JSON.stringify(existing));
(async()=>{let baseline;const report=[];for(let pass=0;pass<2;pass++){
 const app=await _electron.launch({executablePath:process.env.DESKTOPIA_TEST_EXE || path.join(root,'dist/win-unpacked/PixelNest.exe'),args:['--use-angle=swiftshader','--enable-unsafe-swiftshader'],env:{...process.env,DESKTOPIA_QA_DIR:out},timeout:120000});
 try{const page=await app.firstWindow(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 const deadline=Date.now()+120000;
 await page.waitForLoadState('domcontentloaded');
 while(!await page.evaluate(()=>Boolean(window.PP?.started))){
   if(Date.now()>deadline)throw Error('应用启动超时 '+errors.join(' / '));
   await new Promise(resolve=>setTimeout(resolve,100));
 }
 const runtime=await app.evaluate(({app,BrowserWindow})=>({packaged:app.isPackaged,data:app.getPath('userData'),visible:BrowserWindow.getAllWindows()[0].isVisible()}));assert(runtime.packaged);assert.equal(path.resolve(runtime.data),path.join(out,'PixelNest'));assert(!runtime.visible);
 // 先验证平台 IPC，再暂停动画。暂停后不再发心跳，不能等待下一帧。
 if(process.platform==='darwin')assert(await page.evaluate(async()=>petAPI.platform==='darwin' && !PP.MODES.some(m=>m[0]==='bar') && await petAPI.setBarMode(true)===null));
 const state=await page.evaluate(async()=>{window.requestAnimationFrame=()=>0;if(!PP.g3.init())throw Error('原生 WebGL2 不可用');PP.setView('isle');PP.isle.fpStart();const e=PP.econ.E();PP.G.save.flags.nativeQA='persisted';PP.G.save.settings.isle=false;PP.save.write();const disk=JSON.parse(await petAPI.load());return{version:await petAPI.appVersion(),layoutV:e.layoutV,owned:e.owned,layout:e.layout,marker:disk.flags.nativeQA,pets:disk.pets.map(p=>p.id),diskOwned:disk.econ.owned};});
 assert.equal(state.marker,'persisted');assert(state.pets.includes('qa-cat'));assert.equal(state.layoutV,10);assert.deepEqual(state.owned,state.diskOwned);
 if(baseline){assert.deepEqual(state.owned,baseline.owned);assert.deepEqual(state.layout,baseline.layout);}else baseline=state;
 assert.deepEqual(errors,[]);report.push({pass,runtime,version:state.version,layoutV:state.layoutV,furniture:state.layout.length,errors});
 }finally{await app.close();}
 }console.log(JSON.stringify({passed:true,report},null,2));})().catch(e=>{console.error(e);process.exitCode=1;});
