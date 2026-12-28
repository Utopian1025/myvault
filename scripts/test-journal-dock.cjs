// node scripts/test-journal-dock.cjs。用真实的视图和旅程控制器，延迟或拒绝系统停靠请求。
// 三维绘制和物理不在本项范围，完整界面路径另见 test-journal-desktop.cjs。
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const scripts=['modes','journey','door'].map(id=>new vm.Script(
  fs.readFileSync(path.resolve(__dirname,'../renderer/js',id+'.js'),'utf8'),{filename:id+'.js'}));
const noop=()=>{};
// 不启动 Electron，不读屏。将真实主进程的扫描函数接到一条纯色空白位和可控时钟。
const native=fs.readFileSync(path.resolve(__dirname,'../main.js'),'utf8');
const scan=new vm.Script(native.slice(native.indexOf('function barFree('),native.indexOf("ipcMain.handle('bar-scan'"))+'\nscanBar',{filename:'main.js'});
async function opacity(lag){
  const faces=[],timers=[];let now=0;
  const wait=(cb,ms)=>{const t={cb,at:now+ms};timers.push(t);return t;};
  const win={isDestroyed:()=>false,isVisible:()=>true,setOpacity:v=>faces.push([v,now])};
  const screen={getPrimaryDisplay:()=>({id:17,scaleFactor:1,bounds:{width:320,height:200}})};
  const thumbnail={isEmpty:()=>false,getSize:()=>({width:320,height:200}),crop:()=>({toBitmap:()=>Buffer.alloc(320*36*4)})};
  const desktopCapturer={getSources:()=>new Promise((resolve,reject)=>{
    wait(()=>lag<0?reject(Error('模拟拒绝')):resolve([{display_id:'17',thumbnail}]),Math.abs(lag));
  })};
  const work=scan.runInNewContext({win,desktopCapturer,screen,barMode:true,hidden:false,process:{platform:'win32'},console:{warn:noop},
    taskbarInfo:()=>({h:36}),setTimeout:wait,clearTimeout:t=>{if(t)t.cancel=true;},Date:class{static now(){return now;}}});
  const result=work();
  assert.equal(await work(),null,'一次尚未完成，不应再隐藏第二次');
  while(timers.length){
    const t=timers.sort((a,b)=>a.at-b.at).shift();if(t.cancel)continue;
    now=t.at;t.cb();await new Promise(setImmediate);
  }
  const answer=await result;
  assert.deepEqual(faces.map(v=>v[0]),[0,1]);
  assert(faces[1][1]<=450,'过长的停靠空白 '+JSON.stringify({lag,faces}));
  if(lag===100)assert.deepEqual(Array.from(answer.free[0]),[0,320]);
  if(lag<0||lag>2500)assert.equal(answer,null);
  return {lag,hidden:faces[1][1],valid:!!answer};
}
function fixture(platform,dock,reject){
  const mode=dock?'in':'top',calls=[],pending=[],writes=[],tips=[],asked=dock&&platform==='win32';
  const hero={d:{id:'qa-cat'},x:820,name:'茶栗',interrupt:noop,run:noop};
  const node={style:{setProperty:noop},appendChild:noop,addEventListener:noop,querySelectorAll:()=>[],classList:{toggle:noop}};
  const document={documentElement:node,getElementById:()=>node,createElement:()=>({content:{firstChild:node}}),querySelector:()=>null,querySelectorAll:()=>[]};
  const api={platform,setBarMode(on){
    calls.push(on);return new Promise(done=>pending.push(()=>done(on&&!reject?{h:44}:null)));
  }};
  const G={all:[hero],pets:[hero],W:1024,H:650,S:2,ground:642,bar:asked?{h:44}:null};
  const s={mode:'mini',mainId:hero.d.id,miniMain:hero.d.id,taskbar:dock,lastMini:mode,deskX:.81,sceneHidden:true};
  let fp=false,frame=false,position;
  const P={G,mainPet:()=>hero,MODES:[['mini','桌面'],['band','小景']],ACTIONS:{cornerWalk:noop},
    U:{clamp:(v,a,b)=>Math.min(Math.max(v,a),b)},refreshInteractive:noop,syncPets:noop,syncTray:noop,
    ui:{toast:t=>tips.push(t),modalOpen:()=>false,closeAll:noop},
    save:{soon:noop,write:()=>writes.push([s.mode,s.lastMini,s.taskbar])},
    firstWalk:{active:()=>false},onboard:{hide:noop},scene:{view:()=>'forest'},
    eco:{onView(){assert(!G.isle,'小景恢复生态时仍在三维世界');}},
    WORLD_WINDOW:{clear(){frame=false;}},
    isle:{inside:()=>null,fpOn:()=>fp,checkpoint(){if(fp)position='brook';},
      fpStart(){fp=true;frame=true;},fpStop(){fp=false;},crystalView(on){s.planetView=on;},
      sync(){G.isle=!!s.isle&&s.mode==='mini'&&!s.taskbar;}}
  };
  const listeners={};
  const w={PP:P,petAPI:api,addEventListener:(name,fn)=>{(listeners[name]??=[]).push(fn);},dispatchEvent:noop};
  const timers=new Map(),intervals=new Map();
  const vmEnv=vm.createContext({window:w,document,Event,performance,console,setInterval:(f,ms)=>intervals.set(ms,f),setTimeout:(f,ms)=>timers.set(ms,f),
    requestAnimationFrame:noop,clearTimeout:noop});
  for(const file of scripts)file.runInContext(vmEnv);
  G.save={settings:s,flags:{journalWelcome:1}};
  const settle=async()=>{for(let i=0;pending.length&&i<5;i++){pending.shift()();await new Promise(setImmediate);}assert(!pending.length);};
  return {G,s,P,asked,calls,writes,tips,settle,hero,api,timers,intervals,active:()=>fp||frame,location:()=>position,
    fire:(type,e={})=>listeners[type]?.at(-1)?.(e)};
}
async function noRepeat(){
  const {P,G,api,intervals,hero:p}=fixture('win32',true,false);
  const free=G.bar.free=[[550,930]],refresh=intervals.get(180000);
  let calls=0;
  for(const first of [null,{},true,{free:[]},{w:1024,free:[null,[],[0,Infinity],['a',25],[88,74],[-3,155],[87,1099]]}]){
    const n=++calls;
    let seen=0;api.barScan=async()=>{seen++;return first;};
    await P.scanBar();refresh();refresh();await new Promise(setImmediate);
    assert.equal(seen,1,'空响应后仍定期隐藏 '+n);
    assert.equal(G.bar.free,free);
  }
  let recovered=0;
  api.barScan=async()=>{recovered++;return {w:2048,free:[[1010,1912]]};};
  await P.scanBar();assert.deepEqual(Array.from(G.bar.free[0]),[505,956]);
  p.held=true;refresh();assert.equal(recovered,1);
  p.held=false;refresh();await new Promise(setImmediate);assert.equal(recovered,2);
  return {empty:calls,recovered};
}
async function opening(kind){
  const {G,P,s,api,timers,settle,hero:p,calls}=fixture('win32',true,false);
  let finish;
  G.bar=null;p.d.species='cat';
  api.barScan=()=>new Promise(done=>finish=done);
  p.run=(name,action)=>{assert.equal(name,'emerge');p.gen=action.call(p);p.gen.next();};
  p.doorBusy=()=>!!p.gen;
  P.modes.init();
  P.petEmerge(p,818,300);
  await settle();assert.deepEqual(calls,[true]);
  timers.get(120)();timers.get(300)();
  assert.equal(P.doors.length,0,'空位尚未确定，先不要在桌面另一头开门');
  if(kind==='drag'){p.held=true;p.x=775;}
  if(kind==='switched'){s.miniMain='other';G.pets=[];}
  if(kind==='timeout'){
    timers.get(500)();await new Promise(setImmediate);
    assert.equal(P.doors.length,1,'系统尚未反馈时不能继续隐藏主角');
  }
  const old=p.x;
  finish({w:G.W,free:[[382,588]]});await new Promise(setImmediate);
  if(kind==='drag'||kind==='switched'){
    assert.equal(P.doors.length,0);assert.equal(p.x,old);assert(!p.inDoor);
  }else{
    assert.equal(P.doors.length,1);assert.equal(P.doors[0].x,p.x);
    if(kind==='timeout')assert.equal(old,p.x,'迟到的扫描结果拉走了开门中的主角');
    else assert.equal(p.x,485);
  }
  return {kind,x:p.x,door:P.doors[0]?.x};
}
// 生成器按真实顺序走完开门、探头、走出和收尾，只将等待时间与横向步速折为固定步数。
async function late(kind){
  const {G,P,s,api,timers,settle,hero:p,calls,fire}=fixture('win32',true,false);
  G.bar=null;G.user={lastKey:0};P.U.pick=a=>a[0];
  p.calm=true; // 实际 Pet.calm 在极简中恒为真，代表放慢步速。
  if(kind==='right')s.barSide='right';
  let answer,n=0;
  api.barScan=()=>new Promise(done=>answer=done);
  Object.assign(p,{
    say:noop,
    interrupt(){this.gen?.return();this.gen=this.action=this.target=null;},
    doorBusy(){return this.action==='emerge'&&!!this.gen;},
    goto(x){this.target=P.U.clamp(x,...P.miniZone());return ()=>this.target==null;},
    run(k,fn){this.action=k;this.gen=fn.call(p);this.wait=this.gen.next().value;}
  });
  p.d.species='cat';
  const tick=()=>{
    if(p.target!=null){
      const delta=p.target-p.x;
      p.x+=P.U.clamp(delta,-8,8);
      if(Math.abs(delta)<=8)p.target=null;
    }
    const [a,b]=P.barZone();
    assert(p.x>=a&&p.x<=b,'逐帧边界将拽走主角 '+JSON.stringify({kind,x:p.x,a,b}));
    if(p.gen&&(typeof p.wait!=='function'||p.wait())){
      const step=p.gen.next();
      if(step.done)p.gen=p.action=null;
      p.wait=step.value;
    }
    assert(++n<150,'开门动作没有结束');
  };
  P.modes.init();P.petEmerge(p,818,300);await settle();
  timers.get(120)();timers.get(300)();timers.get(500)();await new Promise(setImmediate);
  const start=p.x;
  assert(p.doorBusy());assert.equal(P.doors[0].x,start);
  answer({w:G.W,free:kind==='right'?[[32,232],[252,580]]:[kind==='already'?[0,305]:[380,820]]});await new Promise(setImmediate);
  const bar=G.bar;
  assert(bar.landing);assert(!bar.free);assert.equal(p.x,start);
  if(kind==='pointer')fire('pointerdown');
  if(kind==='key')fire('keydown',{key:'s'});
  if(kind==='type')G.user.lastKey=1;
  if(kind==='settings')s.taskbar=false;
  if(kind==='switched')G.pets=[];
  if(kind==='new-session')G.bar={h:44,free:null};
  if(kind==='held')p.held=true;
  if(kind==='hover')G.hoverPet=p;
  if(kind==='calm')p.d.calm=true;
  if(kind==='cancel'){p.gen.return();p.gen=p.action=null;}
  P.doors[0].phase='open';
  while(p.doorBusy()){
    tick();assert.equal(bar.free,null,'开门尚未结束就切换活动区');
  }
  const out=p.x;await new Promise(setImmediate);assert.equal(p.x,out);
  if(['walk','right','during','take-over'].includes(kind)){
    const goal=kind==='right'?542:418;
    assert.equal(p.action,'trail');assert.equal(p.target,goal);assert.equal(P.miniZone()[kind==='right'?1:0],kind==='right'?546:414);
    const before=p.x;tick();assert.equal(p.x,before+(kind==='right'?-8:8));
    if(kind==='during')G.user.typing=true;
    if(kind==='take-over')fire('pointerdown');
    while(p.gen)tick();
    if(kind==='during'||kind==='take-over'){
      const stop=before+(kind==='during'?16:8);
      assert.equal(p.x,stop);assert.equal(p.target,null);tick();assert.equal(p.x,stop);
    }else{assert.equal(p.x,goal);assert.equal(bar.walkIn,null);}
  }else{
    assert.equal(p.action,null);assert.equal(p.x,out);
    if(kind==='already')assert.equal(bar.free[0][0],0);else assert(!bar.free);
  }
  assert.deepEqual(calls,[true]);
  return {kind,start,out,end:p.x,n};
}
async function check(platform,dock,quick,reject,legacy){
  const {G,s,P,asked,calls,writes,tips,settle,hero,active,location}=fixture(platform,dock,reject);
  const goal=asked&&!reject?'in':'top';
  assert(P.JOURNEY.enter(false,true));assert(active()&&G.isle);
  if(!quick)await settle();
  assert(s.sceneHidden,'只打开三维水晶球不能更改二维小景偏好');
  const prior=s.deskX;
  assert(P.JOURNEY.fold('band'));
  await settle();
  assert.deepEqual(calls,asked?[false]:[],'去桌面小景时不该先进入任务栏，又离开一次');
  assert.equal(P.curView(),'band');assert.equal(s.lastMini,asked?'in':'top');
  assert(!s.sceneHidden,'旧存档让指定打开的桌面小景消失了');
  assert.equal(s.deskX,prior,'三维坐标覆盖了桌面位置');
  assert(!active()&&!G.isle&&!G.bar&&!s.isle&&!s.taskbar&&!s.planetView&&!s.journeyOpen);
  assert.equal(location(),'brook');assert.equal(s.mainId,hero.d.id);
  assert.deepEqual(writes,[['band',asked?'in':'top',false]],'不应写入中间桌面状态');
  assert.deepEqual(tips,[]);
  P.JOURNEY.fold();await settle();
  assert.equal(P.curView(),goal);assert.equal(!!G.bar,goal==='in');
  assert.deepEqual(calls,asked?[false,true]:[]);assert.equal(tips.length,asked&&reject?1:0);
  assert(P.JOURNEY.enter());await settle();
  // 老板键一直传 true，另有事件回调传入 Event；只有字面量 band 能请求独立小景。
  assert(P.JOURNEY.fold(legacy));await settle();
  assert.equal(P.curView(),goal);assert.equal(!!G.bar,goal==='in');
  assert(!active()&&!G.isle&&!s.planetView&&!s.journeyOpen);
  assert.deepEqual(calls,asked?reject?[false,true]:[false,true,false,true]:[]);
  const summary={platform,dock,quick,reject,goal,calls:[...calls]};
  s.sceneHidden=true;P.setMode('band',true);await settle();
  assert(s.sceneHidden,'旧版自动刷新路径不应覆盖原有可见性');
  return summary;
}
(async()=>{
  const rows=[];
  for(const [platform,dock,reject] of [['win32',true,false],['win32',false,false],['win32',true,true],['darwin',true,false],['darwin',false,false]]){
    for(const quick of [true,false])for(const legacy of [true,false,undefined,{type:'click',target:'band'}]){
      rows.push(await check(platform,dock,quick,reject,legacy));
    }
  }
  const openings=[];
  for(const k of ['settled','timeout','drag','switched'])openings.push(await opening(k));
  const visibility=[];
  for(const lag of [100,-100,910,2600])visibility.push(await opacity(lag));
  const delayed=[];
  for(const k of ['walk','right','already','held','switched','new-session','settings','type','key','pointer','hover','calm','cancel','during','take-over'])delayed.push(await late(k));
  console.log(JSON.stringify({passed:true,cases:rows.length,samples:rows.filter((r,i)=>i%8===0),openings,scan:await noRepeat(),visibility,delayed}));
})().catch(e=>{console.error(e);process.exitCode=1;});
