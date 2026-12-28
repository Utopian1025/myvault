// node scripts/test-native-transition.cjs [证据目录] [--quick|--film|--input|--showcase] [--cold] [--idle] [--scale=1.5] [--reflow] [--startup]
// 仅测本次隐藏 QA 进程。第一组记录实际绘制和鼠标事件。另起一组录制原生合成帧，避免捕获图像干扰帧时。
// --cold 只测一轮直接往返。--idle 输入验收保留隐藏窗口的默认慢节拍，用来检验丢帧补偿。
// --startup 追加隔离存盘重载，恢复至水晶球后立即展开，不主动唤醒隐藏窗口的合成器。
// --entries 在输入验收里追加方窗与球面按钮、实际托盘菜单回调、双击连续反转和从桌面重开。
// --showcase 保存 664 方窗、299 水晶球的原生分辨率连续帧。--camera=方位,俯仰,球方位,球俯仰 使用弧度。
// --showcase --grab 另测约 30 Hz 主动读取同一块原生画面，单次读取完成才会发起下一次，不强制重绘。
// 使用 DESKTOPIA_DEV_EXE 指向 Electron，或 DESKTOPIA_TEST_EXE 指向支持 DESKTOPIA_QA_DIR 的安装包。
'use strict';
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),assert=require('node:assert/strict');
const {crc32}=require('node:zlib');
const {_electron}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const args=process.argv.slice(2),dev=process.env.DESKTOPIA_DEV_EXE,root=path.resolve(__dirname,'..');
const out=path.resolve(args.find(a=>!a.startsWith('--'))||os.tmpdir());
const showcase=args.includes('--showcase');
const entries=args.includes('--entries');
const cold=args.includes('--cold'),quick=cold||args.includes('--quick'),film=!args.includes('--input'),input=!showcase&&!args.includes('--film');
const scale=Number(args.find(a=>a.startsWith('--scale='))?.slice(8)||0);
assert(film||input);assert(Number.isFinite(scale)&&scale>=0&&scale<=4);
assert(!entries||input,'--entries 需在输入验收时使用');
if(film)assert.equal(typeof crc32,'function','录制透明 PNG 动画需要 Node 22.2 及以上版本');
fs.mkdirSync(out,{recursive:true});
const folder=fs.mkdtempSync(path.join(out,'flight-')),data=path.join(folder,'PixelNest');
const executablePath=dev||process.env.DESKTOPIA_TEST_EXE||path.join(root,'dist/win-unpacked/PixelNest.exe');
const result={folder,scale,quick,input,film,showcase,entries,clock:args.includes('--idle')?'idle':args.includes('--subscription')?'subscription':'cdp',checks:[],trips:[],issues:[],errors:[]};
const save=()=>fs.writeFileSync(path.join(folder,'native.json'),JSON.stringify(result,null,2));
const nap=ms=>new Promise(r=>setTimeout(r,ms));
const mark=(ok,what,observed)=>{
  const item={ok:!!ok,what,observed};
  result.checks.push(item);
  if(!item.ok){result.issues.push(item);console.error('FAIL',what,JSON.stringify(observed??'').slice(0,440));}
};
const close=(a,b,tol=.6)=>Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<=tol;
const same=(a,b)=>a&&b&&['x','y','w','h','cx','cy'].every(k=>close(a[k],b[k],.02));
const round=x=>Math.round(x*1000)/1000;
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const pairs=(a,f)=>a.slice(1).map((p,i)=>f(p,a[i]));
const peak=a=>round(Math.max(0,...a));
const pct=(a,q)=>round([...a].sort((u,v)=>u-v)[Math.floor((a.length-1)*q)]||0);
function fixture(){
  fs.mkdirSync(data);
  fs.writeFileSync(path.join(data,'save.json'),JSON.stringify({v:1,savedAt:Date.now(),settings:{
    mode:'mini',guideVersion:require('../package.json').version,isle:false,mainId:'qa-flight',silent:true,sound:false,quiet:true,ambient:false,weather:'clear',seasonFix:showcase?'spring':null,autoQuiet:false,
    fpMouse:false,fpFull:false,fpDist:7,fpFov:78,worldHigh:false,fpBox:{cx:.255,cy:.415,size:523},planetBox:{cx:.848,cy:.736,size:204},
    crystalAngle:{yaw:.344,pitch:.46},worldOrbit:{yaw:-1.438,pitch:-.155},sleepMode:{on:false}},
    flags:{journalWelcome:true,welcomed:1,onboard:9},
    pets:[{id:'qa-flight',name:'环屿',coat:'orange',species:'cat',born:Date.now(),wild:false,ownHome:'castle',traits:{},
      needs:{},affection:7,trust:57,rel:{},stats:{},memories:[],adapt:Array(24).fill(0),stash:0,x:null}]}));
}
// 演示用同一工作区的两个真实落点。只截取并集和透明余边，应用自身的界面全部保留。
function configureFilm({camera,custom}){
  const P=PP,G=P.G,W=G.W,H=P.safeB?.()||G.H,J=P.WORLD_WINDOW;
  if(W<772||H<712)throw Error('展示录制需至少 772 × 712 可用桌面像素');
  const cx=Math.round(W/2)-29,cy=Math.round(H/2),s=G.save.settings;
  s.fpBox={cx:cx/W,cy:cy/H,size:664};
  s.planetBox={cx:(cx+240)/W,cy:(cy+70)/H,size:299};
  const [yaw,pitch,ballYaw,ballPitch]=camera;
  s.worldOrbit=custom?{yaw,pitch}:null;s.crystalAngle={yaw:ballYaw,pitch:ballPitch};
  // 仅为这一份 QA 的天空与光照选春天午后。实际运行时钟、计时器、系统日期和存档时间保持原样。
  const get=P.env.get,base=new Date(2026,3,9,13).getTime(),start=performance.now();
  P.env.get=()=>{
    const e=get(),date=new Date(base+performance.now()-start);
    const hour=date.getHours()+date.getMinutes()/60;
    return {...e,date,time:{...e.time,name:'下午',phase:'day',hour,light:1,rise:6,set:18.8}};
  };
  const world=J.shape('world',W,H,s.fpBox),planet=J.shape('planet',W,H,s.planetBox);
  const x=Math.min(world.x,planet.x)-24,y=Math.min(world.y,planet.y)-24;
  const w=Math.max(world.x+world.w,planet.x+planet.w)+24-x;
  const h=Math.max(world.y+world.h,planet.y+planet.h)+24-y;
  return {world,planet,clip:{x,y,w,h},custom,W:G.W,H:G.H,camera,separation:Math.hypot(world.cx-planet.cx,world.cy-planet.cy)};
}
function filmState(){
  const f=PP.isle.fpState(),env=PP.env.get(),cam=PP.isle.fpDebug.cam(),s=PP.G.save.settings;
  return {id:PP.isle.dest(),point:[f.q.u,f.q.v],yaw:f.yaw,pitch:f.pitch,dist:s.fpDist,orbital:!!f.orbit,
    camera:[cam.yaw,cam.pitch],fov:cam.fov*180/Math.PI,third:cam.third,
    planet:PP.WORLD_WINDOW.crystalAngles(),season:env.season,phase:env.time.phase,hour:env.time.hour,
    environment:+env.date,weather:env.weather.kind,source:env.weather.source};
}
// 每个方法都执行原实现。激活状态由真实 IPC 接收端和原生 setIgnoreMouseEvents 同时记录。
function hostProbe({BrowserWindow,app,screen,ipcMain}){
  const wins=BrowserWindow.getAllWindows(),win=wins[0],wc=win.webContents;
  const probe=globalThis.flightProbe={win,wc,events:[],actions:[],ipc:[]};
  // 真实隐藏窗口的合成器默认只在约 1 Hz 送钟。空订阅让它依照显示器节拍绘制，不保存图像。
  probe.pulse=on=>{
    if(on===!!probe.active)return;
    if(on){wc.beginFrameSubscription(false,()=>{probe.presents++;});}else wc.endFrameSubscription();
    probe.active=on;
  };
  probe.presents=0;
  probe.state=()=>({bounds:win.getBounds(),content:win.getContentBounds(),visible:win.isVisible(),
    top:win.isAlwaysOnTop(),zoom:wc.getZoomFactor(),windows:BrowserWindow.getAllWindows().length});
  probe.snap=()=>({state:probe.state(),last:probe.events.at(-1),n:probe.events.length});
  const note=k=>(...a)=>probe.actions.push({ts:Date.now(),k,a});
  for(const name of ['setIgnoreMouseEvents','setShape','setBounds','setContentBounds','setSize','setFullScreen']){
    const impl=win[name];
    if(!impl)continue;
    win[name]=function(...args){
      if(name==='setIgnoreMouseEvents')probe.events.push({ts:Date.now(),ignore:!!args[0],forward:!!args[1]?.forward});
      else note(name)(...args);
      return impl.apply(this,args);
    };
  }
  ipcMain.on('set-interactive',(e,v)=>{if(e.sender===wc)probe.ipc.push({ts:Date.now(),on:!!v});});
  probe.saves=[];
  const pending=new WeakMap();
  ipcMain.prependListener('save-sync',(event,data)=>{
    if(event.sender!==wc)return;
    const r={enter:Date.now(),chars:data?.length};pending.set(event,r);probe.saves.push(r);
  });
  ipcMain.on('save-sync',event=>{const r=pending.get(event);if(r)r.exit=Date.now();});
  for(const name of ['move','resize','show','hide','unresponsive','enter-full-screen','leave-full-screen'])
    win.on(name,()=>note(name)(win.getBounds()));
  wc.on('render-process-gone',(_e,d)=>note('gone')(d.reason));
  return {version:app.getVersion(),electron:process.versions.electron,os:process.platform,packaged:app.isPackaged,
    data:app.getPath('userData'),state:probe.state(),workArea:screen.getPrimaryDisplay().workArea,scale:screen.getPrimaryDisplay().scaleFactor};
}
// QA 模式不会注册系统托盘。读本次启动的 main.js，沿用真实模板和发送函数，
// 用 Electron Menu 在内存中建菜单并调用这一项。只接受来自该测试窗口的渲染页菜单和三条世界指令。
function trayProbe({app,ipcMain,Menu}){
  const q=globalThis.flightProbe,w=q.win,wc=q.wc;
  const builtin=name=>process.getBuiltinModule?.(name)||process.mainModule?.require(name);
  const source=builtin('fs').readFileSync(builtin('path').join(app.getAppPath(),'main.js'),'utf8');
  const start=source.indexOf('function toTemplate(items)'),stop=source.indexOf('function rebuildTray()',start);
  const send=source.match(/^function send\(ch, data\).*$/m)?.[0];
  if(start<0||stop<=start||!send)throw Error('主菜单结构已变，请检查原生托盘验收入口');
  const labels={planet:'水晶球',expand:'展开世界',fold:'收回桌面'};
  const observed={model:null,updates:0,sent:[],expected:null};
  ipcMain.on('tray-menu',(e,text)=>{
    if(e.sender!==wc)return;
    observed.model=JSON.parse(text);observed.updates++;
  });
  const guard={
    isDestroyed:()=>w.isDestroyed(),
    webContents:{send(ch,id){
      if(ch!=='tray'||!labels[id]||id!==observed.expected)throw Error('不能从隔离菜单发送 '+ch+'/'+id);
      wc.send(ch,id);
      observed.sent.push({id,ts:Date.now()});
    }}
  };
  const create=builtin('vm').runInNewContext(send+'\n'+source.slice(start,stop)+'\ntoTemplate',{
    win:guard,hidden:false,hookReady:false,showCaps:false,toggleCaps(){throw Error('禁止测试外部按键');}
  },{timeout:1200});
  q.trayItem=(id,invoke)=>{
    const model=observed.model||[],index=model.findIndex(x=>x.id===id);
    const top=model.slice(0,2).map(x=>x.id);
    if(index<0||!invoke)return {ready:index>=0,updates:observed.updates,top};
    if(!labels[id]||model[index].label!==labels[id])throw Error('托盘项不符 '+id);
    const menu=Menu.buildFromTemplate(create(model)),item=menu.items[index];
    if(!item?.enabled||item.label!==labels[id]||typeof item.click!=='function')throw Error('托盘项不可用 '+id);
    const n=observed.sent.length;
    observed.expected=id;
    try{item.click(item,w,{});}finally{observed.expected=null;}
    return {label:item.label,top,updates:observed.updates,sent:observed.sent.slice(n)};
  };
  return {actualMenu:true,openedInSystemTray:false,packaged:app.isPackaged};
}
function pageProbe({traceGL}){
  const P=window.PP,I=P.isle,W=P.WORLD_WINDOW,G=P.G,stage=document.getElementById('stage');
  const probe=window.flightProbe={frames:[],record:false,errors:[]};
  const gl=P.g3.canvas().getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info');
  for(const type of ['webglcontextlost','webglcontextrestored'])gl.canvas.addEventListener(type,e=>{
    probe.errors.push({ts:Date.now(),event:type,at:performance.now(),reason:String(e.statusMessage||'').slice(0,160)});
  },{passive:true});
  // 初次进入时，分清着色器准备、地表／玻璃资源、首次 GL 提交和图像交给桌面画布的耗时。
  // 仅记录正常程序自己调用的方法，不调用 finish、readPixels 或额外的着色器查询。
  const crystal=()=>{
    const r=P.CRYSTAL?.report||{},v={};
    for(const k of ['prepared','primed','rockMs','lensMs','firstImpact','frames','samples','hits'])
      if(r[k]!=null)v[k]=r[k];
    return v;
  };
  const watch=(owner,key,kind=key,detail=false)=>{
    const fn=owner?.[key];if(typeof fn!=='function')return;
    owner[key]=function(...args){
      if(!probe.record)return fn.apply(this,args);
      const at=performance.now(),last=probe.phase;
      if(!detail)probe.phase=kind;
      try{return fn.apply(this,args);}
      finally{
        const cost=performance.now()-at;
        if(!detail)probe.phase=last;
        if(!detail||cost>=1.8){
          const event={frame:probe.frames.length,name:kind,at:at-probe.started,cost,within:last};
          if(key==='draw')Object.assign(event,{lens:!!args[1]?.crystal,sample:!!args[1]?.lensSample});
          if(key==='optics'||key==='bed'||key==='polish')event.report=crystal();
          if(probe.timings.length<2600)probe.timings.push(event);
        }
      }
    };
  };
  probe.jobs=[];probe.saves=[];
  const tick=(raf)=>{
    if(probe.record)probe.raf.push([raf,performance.now()]);
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  setInterval(()=>{if(probe.record)probe.timers.push(performance.now());},20);
  new PerformanceObserver(list=>{
    for(const r of list.getEntries())probe.jobs.push({start:r.startTime,duration:r.duration,ts:performance.timeOrigin+r.startTime});
  }).observe({type:'longtask',buffered:true});
  const write=P.save.write;
  P.save.write=function(...args){
    const ts=Date.now(),start=performance.now();
    try{return write.apply(this,args);}
    finally{probe.saves.push({ts,start,duration:performance.now()-start,exit:Date.now()});}
  };
  for(const k of ['prelink','depths','bed','polish','actors','camera','optics','paint'])watch(P.CRYSTAL,k);
  for(const k of ['draw','primeCrystal'])watch(P.g3,k);
  for(const k of ['planet','expand','fold'])watch(P.JOURNEY,k);
  if(traceGL){
    for(const k of ['compileShader','linkProgram','getProgramParameter','getShaderParameter','getActiveUniform',
      'getUniformLocation','drawArrays','drawElements','useProgram','bindFramebuffer','clear','texStorage2D','bufferData','bufferSubData','renderbufferStorageMultisample','texImage2D','copyTexImage2D'])
      watch(gl,k,'gl.'+k,true);
    watch(stage.getContext('2d'),'drawImage','stage.drawImage',true);
    watch(stage.getContext('2d'),'clearRect','stage.clearRect',true);
    for(const [owner,k,name] of [[P.ui,'tick','ui.tick'],[P.scene,'update','scene.update'],[P,'interactTick','interactTick'],
      [P.F,'tick','F.tick'],[P.eco,'tick','eco.tick'],[P,'refreshInteractive','refreshInteractive'],[P.isle,'step','isle.step']])watch(owner,k,name,true);
    for(const dimension of ['width','height']){
      const source=gl.canvas,prop=Object.getOwnPropertyDescriptor(Object.getPrototypeOf(source),dimension);
      if(!prop?.set||Object.hasOwn(source,dimension))continue;
      Object.defineProperty(source,dimension,{...prop,set(value){
        const at=performance.now();
        prop.set.call(this,value);
        const cost=performance.now()-at;
        if(probe.record&&cost>1)probe.timings.push({frame:probe.frames.length,name:'canvas.'+dimension,at:at-probe.started,cost,value});
      }});
    }
  }
  const config=()=>{
    const s=G.save.settings;
    return JSON.stringify([s.fpBox,s.planetBox,s.crystalAngle,s.worldOrbit,s.fpDist,s.worldHigh,s.fpFull]);
  };
  const hero=()=>I.fpState()?.p;
  probe.sample=()=>{
    const a=W.transition(),b=W.bounds(),r=I.rect(),f=I.fpState(),m=G.mouse;
    const v=a&&{from:a.from,locked:!!document.querySelector('.world-frame')?.inert,to:a.to,t:a.t,u:a.u,duration:a.duration,orb:a.orb,radius:a.radius,inset:a.inset||0,box:{...a.box}};
    return {ts:Date.now(),at:performance.now(),clock:G.t,b:b&&{...b},v,
      L:r&&[r.vx0,r.vy0,r.vw,r.vh],screen:[G.W,P.safeB?.()||G.H,stage.width,stage.height],
      drag:W.dragging(),ui:!!G.uiDrag,person:hero()?.d?.id,region:I.dest(),uv:f&&[f.q.u,f.q.v],
      move:!!(f?.auto||f?.mapGoal||f?.through||f?.keys?.size),same:f===probe.fp&&hero()===probe.p,prefs:config()===probe.prefs,
      hot:!!G.hoverHot?.isle,pointer:[m.x,m.y],mouse:m.onScreen!==false,
      cursor:a&&W.hit(m.x,m.y),alive:!!f&&I.fpOn(),hidden:document.hidden};
  };
  probe.arm=()=>{
    Object.assign(probe,{fp:I.fpState(),p:hero(),prefs:config(),frames:[],timers:[],raf:[],record:true,phase:null,started:performance.now(),timings:[],reportAtStart:crystal()});
    return probe.sample();
  };
  probe.stop=()=>{
    probe.record=false;
    const frame=document.querySelector('.world-frame');
    return {end:probe.sample(),frames:probe.frames,raf:probe.raf,timers:probe.timers,timings:probe.timings,reportAtStart:probe.reportAtStart,reportAtEnd:crystal(),settings:config(),controls:frame?.dataset.view,
      stale:!!document.querySelector('body.world-changing,.world-frame[inert],.world-frame.pull,.world-frame.turning'),errors:[...probe.errors]};
  };
  const render=I.renderBack;
  I.renderBack=function(...args){
    if(!probe.record)return render.apply(this,args);
    const begin=performance.now(),value=render.apply(this,args);
    const elapsed=performance.now()-begin;
    if(probe.frames.length<400)probe.frames.push({...probe.sample(),begin,elapsed});
    return value;
  };
  return {W:innerWidth,H:innerHeight,dpr:devicePixelRatio,stage:[stage.width,stage.height],hidden:document.hidden,reduced:matchMedia('(prefers-reduced-motion: reduce)').matches,
    driver:gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER),settings:config()};
}

// 独立用圆角矩形有符号距离检查命中。界内、界外与刚好落在边缘分开处理。
function distance(frame,x,y){
  const b=frame.b,r=frame.v?.radius??(b.type==='planet'?b.size*.494:0);
  const d=frame.v?.inset||0,dx=Math.abs(x-b.cx)-b.w/2+r+d,dy=Math.abs(y-b.cy)-b.h/2+r+d;
  return Math.hypot(Math.max(0,dx),Math.max(0,dy))+Math.min(0,Math.max(dx,dy))-r;
}
function analyze(trip){
  const {label,frames,start,end,target,events,before,after,reverse,fold,still,capture}=trip;
  const active=frames.filter(r=>r.v),prefix=label+' · ',sign=target==='planet'?1:-1;
  const audit=(ok,what,n)=>mark(ok,prefix+what,n);
  const check=(set,rule,what)=>{
    const bad=set.filter(r=>!rule(r));
    audit(!bad.length,what,bad.length?{n:bad.length,first:bad[0]}:set.length);
  };
  const seq=[start,...active,...(fold?[]:[end])];
  const orb=r=>r.v?.orb??Number(r.b?.type==='planet');
  const first=frames.indexOf(active[0]),last=frames.lastIndexOf(active.at(-1));
  const drawing=active.length?frames.slice(first,last+2):[];
  const intervals=pairs(drawing,(b,a)=>b.begin-a.begin),submissions=pairs(drawing,(b,a)=>b.at-a.at);
  const steps=pairs(seq,(b,a)=>orb(b)-orb(a));
  const stats=trip.stats={frames:active.length,ms:round((drawing.at(-1)?.at??end.at)-start.at),first:round((drawing[0]?.at??end.at)-start.at),med:pct(intervals,.5),
    p95:pct(intervals,.95),max:peak(intervals),submit95:pct(submissions,.95),submitMax:peak(submissions),render95:pct(active.map(r=>r.elapsed),.95),renderMax:peak(active.map(r=>r.elapsed)),
    orbStep:peak(steps.map(Math.abs)),min:Math.min(...seq.map(orb)),maxOrb:Math.max(...seq.map(orb))};
  console.log(label,JSON.stringify(stats));
  audit(!trip.errors.length&&!trip.stale&&!end.drag&&!end.ui,'没有残留捕获、过渡样式和图形异常',trip.errors);
  audit(fold?!end.b&&!end.alive&&!trip.controls:end.b?.type===target&&trip.controls===target&&!end.v,'停到正确视图',end.b);
  if(still){
    audit(active.length<=4&&stats.ms<520,'减少动态效果生效',stats);
  }else{
    audit(active.length>=(fold?5:reverse?10:18),'观察到连续真实过渡帧',active.length);
    audit(stats.orbStep<.083,'曲面权重没有跳变',stats.orbStep);
    if(reverse){
      audit(seq.some(r=>Math.abs(orb(r)-orb(start))>.22)&&steps.some(k=>k>.005)&&steps.some(k=>k<-.005),'反向折返沿用现有位置',stats);
      if(reverse===2){
        const signs=steps.filter(k=>Math.abs(k)>.002).map(Math.sign);
        audit(pairs(signs,(x,y)=>x!==y).filter(Boolean).length===2,'两次反向均实际生效',stats);
      }
    }else if(!fold)audit(steps.every(k=>k*sign>=-1e-6),'单向进度不回跳',steps);
    if(!capture)audit(stats.max<200&&stats.p95<110&&stats.submitMax<200&&stats.submit95<110,'实际绘制步距不出现大停顿',stats);
  }
  check(active,r=>Number.isFinite(r.v.t)&&r.v.t>=0&&r.v.t<=1&&r.v.orb>=0&&r.v.orb<=1&&
    r.v.radius>=0&&r.v.radius<=Math.min(r.b.w,r.b.h)/2&&same(r.v.box,r.b),'进度、圆角及合成边界一致');
  check(seq,r=>r.b&&r.b.x>=-.01&&r.b.y>=-.01&&r.b.w>0&&r.b.h>0&&
    r.b.x+r.b.w<=r.screen[0]+.01&&r.b.y+r.b.h<=r.screen[1]+.01&&
    [r.b.x,r.b.y,r.b.w,r.b.h].every((k,i)=>close(k,r.L[i],.51))&&(trip.reflow||r.screen.every((k,i)=>k===start.screen[i])),'画面和主画布未超出可用桌面');
  if(trip.reflow)audit(active.some(r=>r.screen[0]!==start.screen[0]&&r.screen[1]!==start.screen[1]),'实际动画中完成工作区重排',{start:start.screen,end:end.screen});
  check(seq,r=>r.same&&r.prefs&&r.alive&&!r.move&&r.person===start.person&&r.region===start.region&&dist(start.uv,r.uv)<.025,
    '同一主角、现场和偏好，没有误走');
  if(!still)audit(pairs(seq,(r,previous)=>r.clock>=previous.clock).every(Boolean)&&seq.at(-1).clock>start.clock,
    '同一世界时钟持续向前',round(seq.at(-1).clock-start.clock));
  check(active,r=>!r.drag&&!r.ui,'过渡开始即交还拖动');
  check(active,r=>r.v.locked,'过渡时旧控件及新出现的控件均不能接管键盘');
  check(active,r=>{
    const d=distance(r,...r.pointer);
    return Math.abs(d)<.02||!!r.cursor===(d<0)&&r.hot===(r.mouse&&d<0);
  },'静止指针对准实际可见轮廓');
  if(trip.pointer&&!fold){
    const [x,y]=trip.pointer;
    check(seq,r=>r.pointer[0]===x&&r.pointer[1]===y,'穿越轮廓期间不移动指针');
    const touches=seq.map(r=>distance(r,x,y)<=0),crossings=seq.filter((r,i)=>i&&touches[i]!==touches[i-1]);
    const changes=touches.filter((x,i)=>i&&x!==touches[i-1]);
    const ok=(ev,hit)=>ev&&ev.ignore===!hit&&(hit||ev.forward);
    trip.delivery=events.map((e,i)=>crossings[i]&&({on:!e.ignore,frame:crossings[i].ts,ipc:e.ts,after:e.ts-crossings[i].ts}));
    if(label.startsWith('corner-'))audit(changes.length===2&&changes[0]&&!changes[1],'两端都透明，经过视窗时短暂接住指针',changes);
    audit(ok(before.last,touches[0])&&ok(after.last,touches.at(-1)),'起点和终点经过真实鼠标穿透 IPC',{before:before.last,after:after.last});
    audit(changes.length===events.length&&events.every((e,i)=>ok(e,changes[i])),'只有轮廓经过指针时才切换原生命中',{changes,events});
    audit(trip.delivery.every(x=>x&&x.after<85),'原生鼠标不会滞留在已移走的画面上',trip.delivery);
  }
}
function chunk(name,body){
  const out=Buffer.alloc(body.length+12);out.writeUInt32BE(body.length);out.write(name,4,4,'ascii');
  body.copy(out,8);out.writeUInt32BE(crc32(out.subarray(4,-4)),out.length-4);return out;
}
// 保留 Electron 实际输出的颜色与透明度，将完整 PNG 帧无损合并为按呈现时间播放的 APNG。
function recordPNG(frames,dest){
  const head=Buffer.alloc(8);head.writeUInt32BE(frames.length);
  const output=fs.openSync(dest,'w');
  const emit=(...chunks)=>{for(const bytes of chunks)fs.writeFileSync(output,bytes);};
  let seq=0,header=null;
  try{
    for(let index=0;index<frames.length;index++){
      const {png,ts}=frames[index],bytes=Buffer.from(png,'base64');
      const idat=[];
      for(let i=8;i+12<=bytes.length;){
        const size=bytes.readUInt32BE(i),type=bytes.toString('ascii',i+4,i+8),data=bytes.subarray(i+8,i+8+size);
        if(type==='IHDR'){
          if(!index){header=data;emit(bytes.subarray(0,8),chunk('IHDR',data),chunk('acTL',head));}
          else assert(header.equals(data),'原生帧颜色通道或大小改变');
        }else if(type==='IDAT')idat.push(data);
        else if(!index&&['PLTE','tRNS','gAMA','sRGB','iCCP','cHRM'].includes(type))emit(chunk(type,data));
        i+=12+size;
      }
      assert(header&&idat.length);
      const control=Buffer.alloc(26);
      control.writeUInt32BE(seq++);header.copy(control,4,0,8);
      const delay=frames[index].duration??Math.max(1,Math.min(65535,(frames[index+1]?.ts??(ts+100))-ts));
      control.writeUInt16BE(delay,20);
      control.writeUInt16BE(1000,22);emit(chunk('fcTL',control));
      for(const data of idat){
        if(!index)emit(chunk('IDAT',data));
        else{const k=Buffer.alloc(4);k.writeUInt32BE(seq++);emit(chunk('fdAT',Buffer.concat([k,data])));}
      }
    }
    emit(chunk('IEND',Buffer.alloc(0)));
  }finally{fs.closeSync(output);}
}
async function startCapture(_electron,view){
  const q=globalThis.flightProbe,w=q.win,c=q.wc;
  q.pulse(false);
  const cine=q.cine={pictures:[],started:Date.now(),mode:'subscription',stop:false,errors:[],max:230};
  const add=(image,requested)=>{
    if(cine.stop||!image||image.isEmpty())return;
    const ts=Date.now(),size=image.getSize();
    if(cine.pictures.length>=cine.max){cine.overflow=true;return;}
    // 合成期间不编码。普通验收保留完整工作区，演示只取原生像素大小的两窗并集。
    let raster;
    if(view?.grab)raster=image;
    else if(view){
      const {clip,W,H}=view,sx=size.width/W,sy=size.height/H;
      const x=Math.round(clip.x*sx),y=Math.round(clip.y*sy);
      const bounds={x,y,width:Math.round((clip.x+clip.w)*sx)-x,height:Math.round((clip.y+clip.h)*sy)-y};
      raster=image.crop(bounds);cine.bounds=bounds;
    }else raster=size.width<=800?image:image.resize({width:800,quality:'good'});
    cine.pictures.push({ts,requested,size,raster,hidden:!w.isVisible()});
  };
  try{
    if(view?.grab){
      const {x,y,w:width,h:height}=view.clip,d=view.dpr;
      cine.mode='capturePage';
      cine.bounds={x:Math.round(x*d),y:Math.round(y*d),width:Math.round(width*d),height:Math.round(height*d)};
      cine.task=(async()=>{
        while(!cine.stop){
          const requested=Date.now();
          try{add(await c.capturePage({x,y,width,height},{stayHidden:true}),requested);}
          catch(e){cine.errors.push(e.message);break;}
          await new Promise(r=>setTimeout(r,Math.max(2,33.34-(Date.now()-requested))));
        }
      })();
      await new Promise(r=>setTimeout(r,620));
      return {mode:cine.mode,warm:cine.pictures.length,errors:cine.errors};
    }
    c.beginFrameSubscription(false,(image)=>{try{add(image);}catch(e){cine.errors.push(e.message);}});
    await new Promise(r=>setTimeout(r,view?620:450));
    if(cine.pictures.length){
      const sample=cine.pictures.at(-1).raster.toBitmap();
      let clear=0;
      for(let i=3;i<sample.length;i+=116)if(sample[i]<12)clear++;
      if(!clear){cine.errors.push('合成订阅丢失透明度，改用 capturePage');cine.pictures.length=0;}
    }
    if(!cine.pictures.length)c.endFrameSubscription();
  }catch(e){cine.errors.push(e.message);}
  if(!cine.pictures.length){
    cine.mode='capturePage';
    const {width,height}=w.getContentBounds();
    cine.task=(async()=>{
      while(!cine.stop){
        try{add(await c.capturePage({x:0,y:0,width,height},{stayHidden:true}));}
        catch(e){cine.errors.push(e.message);break;}
        await new Promise(r=>setTimeout(r,24));
      }
    })();
    await new Promise(r=>setTimeout(r,320));
  }
  return {mode:cine.mode,warm:cine.pictures.length,errors:cine.errors};
}
async function stopCapture(){
  const q=globalThis.flightProbe,cine=q.cine;
  cine.stop=true;cine.stopped=Date.now();
  if(cine.mode==='subscription')q.wc.endFrameSubscription();
  else await cine.task;
  return {mode:cine.mode,bounds:cine.bounds,stopped:cine.stopped,count:cine.pictures.length,overflow:!!cine.overflow,errors:cine.errors};
}
function decodeFrame(_arg,{index,px,py}){
  const {ts,requested,raster,size,hidden}=globalThis.flightProbe.cine.pictures[index];
  globalThis.flightProbe.cine.pictures[index]=null;
  const png=raster.toPNG(),w=png.readUInt32BE(16),h=png.readUInt32BE(20);
  let raw=raster.toBitmap();
  if(raw.length!==w*h*4)raw=_arg.nativeImage.createFromBuffer(png).toBitmap();
  if(raw.length!==w*h*4)throw new Error('原生图像行距与预期不符 '+[w,h,raw.length]);
  let x=0,y=0,count=0,black=0,white=0,clear=0;
  const bins=new Uint8Array(4096);let colors=0;
  for(let j=0,i=0;j<h;j++)for(let k=0;k<w;k++,i+=4){
    const a=raw[i+3];
    if(a<12)clear++;
    if(a<161)continue;
    x+=k+.5;y+=j+.5;count++;
    const v=raw[i]+raw[i+1]+raw[i+2];
    if(v<31)black++;
    if(v>746)white++;
    const color=(raw[i]>>4)*256+(raw[i+1]>>4)*16+(raw[i+2]>>4);
    if(!bins[color]){bins[color]=1;colors++;}
  }
  const n=Math.max(1,count),cx=x/n/w,cy=y/n/h;
  const center=raw[4*(Math.floor(cy*h)*w+Math.floor(cx*w))+3];
  const pointerAlpha=px<0||py<0||px>=1||py>=1?0:raw[4*(Math.floor(py*h)*w+Math.floor(px*w))+3];
  const alpha=[],stride=Math.max(2,Math.round(w/145));
  for(let j=2;j<h;j+=stride)for(let k=2;k<w;k+=stride)alpha.push(raw[4*(j*w+k)+3]);
  return {ts,requested,hidden,size,w,h,cx,cy,center,pointerAlpha,area:count/w/h,black:black/n,white:white/n,clear:clear/w/h,colors,alpha,stride,png:png.toString('base64')};
}
async function finishFilm(app,trips,page){
  const record=result.capture=await app.evaluate(stopCapture),pictures=[];
  if(showcase)result.afterFilm=await page.evaluate(filmState);
  console.log('收图结束',record.mode,record.count,record.bounds||'');
  mark(!record.overflow&&record.count>=14,'录到原生透明窗口连续帧',record);
  if(!record.count)return;
  const {x:x0,y:y0,w:W,h:H}=result.view?.clip||{x:0,y:0,w:result.page.W,h:result.page.H};
  const [px,py]=trips[0].start.pointer;
  const candidates=trips.flatMap(trip=>[trip.start,...trip.frames,trip.end]).filter(r=>r.b);
  for(let i=0;i<record.count;i++){
    const pic=await app.evaluate(decodeFrame,{index:i,px:(px-x0)/W,py:(py-y0)/H});
    let diff=Infinity,fit,shape;
    for(const r of candidates){
      const b=r.b,m=r.v?.inset||0,l=r.v?.radius??(b.type==='planet'?b.w*.49:0);
      const area=((b.w-2*m)*(b.h-2*m)-(4-Math.PI)*l*l)/(W*H);
      const dx=pic.cx-(b.cx-x0)/W,dy=pic.cy-(b.cy-y0)/H;
      const score=Math.hypot(dx,dy)+.086*Math.abs(Math.log(Math.max(1e-6,pic.area)/area));
      if(score<diff){diff=score;shape=r;fit={x:(b.cx-x0)/W,y:(b.cy-y0)/H,area,orb:r.v?.orb??Number(b.type==='planet')};}
    }
    let interior=0,inside=0,exterior=0,spill=0,n=0;
    const pad=Math.max(5,3*W/pic.w);
    for(let j=2;j<pic.h;j+=pic.stride)for(let k=2;k<pic.w;k+=pic.stride){
      const alpha=pic.alpha[n++],d=distance(shape,x0+(k+.5)/pic.w*W,y0+(j+.5)/pic.h*H);
      if(d<-pad){interior++;if(alpha>=168)inside++;}
      if(d>2*pad){exterior++;if(alpha>=168)spill++;}
    }
    delete pic.alpha;
    pictures.push({...pic,fit,diff,fill:inside/Math.max(1,interior),spill:spill/Math.max(1,exterior),crc:crc32(Buffer.from(pic.png,'base64'))});
  }
  for(let i=0;i<pictures.length;i++)pictures[i].duration=Math.max(1,Math.min(65535,(pictures[i+1]?.ts??record.stopped)-pictures[i].ts));
  recordPNG(pictures,path.join(folder,'composition.apng'));
  if(showcase){
    const dest=path.join(folder,'frames'),csv=['file,epoch_ms,start_ms,duration_ms,estimated_globe_weight'];
    fs.mkdirSync(dest);
    for(let i=0;i<pictures.length;i++){
      const p=pictures[i],file='frame-'+String(i).padStart(4,'0')+'.png';
      fs.writeFileSync(path.join(dest,file),Buffer.from(p.png,'base64'));
      csv.push([file,p.ts,p.ts-pictures[0].ts,p.duration,p.fit.orb].join(','));
    }
    fs.writeFileSync(path.join(dest,'timestamps.csv'),csv.join('\n')+'\n');
    const ref=record.bounds;
    mark(ref&&pictures.every(p=>p.w===ref.width&&p.h===ref.height),'保存原生像素连续帧与真实接收时间，画面未缩放',ref);
  }
  record.frames=pictures.map(({png,...r})=>r);
  const rejected=pictures.map(({png,...r},i)=>({...r,i})).filter(r=>!r.hidden||r.area<.005||r.clear<.55*(1-r.fit.area)||
    r.colors<18||r.black+r.white>.92||r.center<125||r.diff>.085||r.fill<.84||r.spill>.075);
  mark(!rejected.length,'原生呈现没有全透、全黑、全白或异常偏离主体的帧',{rejected:rejected.length,first:rejected[0]});
  const saveFrames=new Set(rejected.slice(0,4).map(r=>r.i));
  for(const trip of trips){
    const next=trips[trips.indexOf(trip)+1];
    const times=pictures.map((p,i)=>({...p,i})).filter(p=>p.ts>=trip.start.ts&&p.ts<(next?.start.ts||Infinity));
    const steps=pairs(times,(b,a)=>Math.abs(b.fit.orb-a.fit.orb)),gaps=pairs(times,(b,a)=>b.ts-a.ts);
    const bins=new Set(times.map(p=>Math.round(p.fit.orb*8)));
    const moving=times.filter(p=>p.fit.orb>.018&&p.fit.orb<.982);
    const unique=moving.filter((p,i)=>p.crc!==moving[i-1]?.crc);
    const movingIntervals=pairs(unique,(b,a)=>b.ts-a.ts);
    const edges=times.filter((p,i)=>i&&(p.pointerAlpha>=128)!==(times[i-1].pointerAlpha>=128));
    const edgeTiming=edges.map((p,i)=>({on:p.pointerAlpha>=128,at:p.ts,ipc:trip.events[i]?.ts,offset:p.ts-trip.events[i]?.ts}));
    mark(edges.length===(showcase?0:2)&&trip.events.length===edges.length&&edges.every((p,i)=>(p.pointerAlpha>=128)===!trip.events[i].ignore),
      trip.label+(showcase?' · 两窗外的空白桌面始终穿透':' · 实际合成像素与原生鼠标按相同顺序移入、移出'),edgeTiming);
    const report={n:times.length,hold:peak(movingIntervals),active95:pct(movingIntervals,.95),unique:new Set(moving.map(p=>p.crc)).size,minFill:round(Math.min(...times.map(p=>p.fill))),maxSpill:peak(times.map(p=>p.spill)),levels:bins.size,step:peak(steps),p95:pct(gaps,.95),max:peak(gaps)};
    console.log('合成',trip.label,JSON.stringify(report));
    mark(report.levels>=7&&report.unique>=10&&report.step<.27,trip.label+' · 实际呈现经过中间画面',report);
    mark(report.hold<250&&report.active95<130,trip.label+' · 真实呈现中间帧无长时间停顿',report);
    if(times.length)for(const t of [0,.25,.5,.75,1])saveFrames.add(times.reduce((v,p)=>Math.abs(p.fit.orb-t)<Math.abs(v.fit.orb-t)?p:v).i);
  }
  for(const i of saveFrames)fs.writeFileSync(path.join(folder,'display-'+String(i).padStart(3,'0')+'.png'),Buffer.from(pictures[i].png,'base64'));
  await app.evaluate(()=>{globalThis.flightProbe.cine=null;});
}

// 真正载入刚保存的水晶球，首个主循环回调之前立刻展开。保留原始 RAF 与应用的时钟。
function reopenProbe(){
  window.addEventListener('DOMContentLoaded',()=>{
    const P=window.PP,W=P.WORLD_WINDOW,I=P.isle,J=P.JOURNEY,enter=J.enter;
    const boot=window.flightOpen={frames:[],raf:[],initial:performance.now()};
    J.enter=function(...args){
      J.enter=enter;
      const ok=enter.apply(this,args);
      if(!ok||!args[0])return ok;
      const f=I.fpState(),render=I.renderBack;
      const original=[];
      boot.firstWork=[];
      for(const [owner,keys] of [[P.CRYSTAL,['optics','actors','camera','polish','bed']],[P.g3,['draw','primeWorld','primeCrystal']]]){
        for(const key of keys){
          const fn=owner?.[key];if(typeof fn!=='function')continue;
          original.push(()=>{owner[key]=fn;});
          owner[key]=function(...a){
            const t=performance.now();
            try{return fn.apply(this,a);}
            finally{boot.firstWork.push({key,at:t,ms:performance.now()-t,report:key==='optics'?{...P.CRYSTAL.report}:null});}
          };
        }
      }
      const sample=()=>{
        const state=I.fpState(),a=W.transition();
        return {at:performance.now(),view:W.bounds()?.type,orb:a?.orb??Number(W.spherical()),clock:P.G.t,
          same:f===state&&state?.p===f?.p,id:state?.p?.d?.id,point:state&&[state.q.u,state.q.v],where:I.dest(),
          pending:!!a,locked:document.querySelector('.world-frame')?.inert};
      };
      boot.bridge=typeof P.bridgeFrames==='function';
      boot.from=sample();
      I.renderBack=function(...a){
        const begin=performance.now(),res=render.apply(this,a),s=sample();
        if(!boot.frames.length){
          boot.base=boot.duration;boot.duration=W.transition()?.duration||boot.duration;
          for(const restore of original)restore();
        }
        if(boot.frames.length<360)boot.frames.push({...s,begin});
        if(!s.pending&&boot.started!=null){I.renderBack=render;boot.done=s.at;}
        return res;
      };
      const report=()=>{boot.raf.push(performance.now());if(!boot.done)requestAnimationFrame(report);};
      requestAnimationFrame(report);
      queueMicrotask(()=>{
        boot.started=performance.now();J.expand();boot.sent=sample();
        boot.duration=W.transition()?.duration;
      });
      return ok;
    };
  },{capture:true,once:true});
}
async function testReopen(page){
  await page.evaluate(()=>{PP.JOURNEY.planet();});
  await page.waitForFunction(()=>!PP.WORLD_WINDOW.transition()&&PP.WORLD_WINDOW.bounds()?.type==='planet',null,{polling:28,timeout:15000});
  await page.evaluate(()=>{PP.save.write();});
  const s=JSON.parse(fs.readFileSync(path.join(data,'save.json'),'utf8')).settings;
  assert(s.isle&&s.journeyOpen&&s.planetView,'临时存档没有记住水晶球');
  await page.addInitScript(reopenProbe);
  try{
    await page.reload({waitUntil:'domcontentloaded',timeout:60000});
    await page.waitForFunction(()=>window.flightOpen?.done,null,{polling:80,timeout:30000});
  }finally{
    result.boot=await page.evaluate(()=>window.flightOpen).catch(()=>null);
    save();
  }
  const b=result.boot,{frames,from,sent}=b,last=frames.at(-1);
  const ms=pairs(frames,(a,v)=>a.at-v.at),step=pairs([sent,...frames],(a,v)=>v.orb-a.orb);
  const stats=b.stats={ms:round(b.done-b.started),expected:round(b.duration),frames:frames.length,raf:b.raf.length,
    beforeFirst:frames.filter(r=>!b.raf.length||r.at<b.raf[0]).length,first:round(frames[0].at-b.started),
    firstRAF:b.raf.length?round(b.raf[0]-b.started):null,p95:pct(ms,.95),max:peak(ms),draw:peak(frames.map(r=>r.at-r.begin))};
  console.log('原生恢复首帧',JSON.stringify(stats));
  mark(b.bridge&&from.view==='planet'&&sent.pending&&(!b.raf.length||b.raf[0]>sent.at),'恢复时通知桥已接通，首次刷新前能发起去方窗的行程',stats);
  mark(last.view==='world'&&!last.pending&&frames.length>=18&&step.every(k=>k>=-1e-6&&k<.083),'原生重新打开后完整平滑展开',stats);
  mark(frames.every(r=>r.same&&r.id===from.id&&r.where===from.where&&dist(r.point,from.point)<.025)&&last.clock>from.clock,
    '原生重新打开后同一世界和主角继续运行',stats);
  mark(stats.first<200&&stats.max<200&&stats.p95<110,'原生恢复首帧与后续提交间隔无大停顿',stats);
}

// 只保留隔离 Electron 的线程名称和事件用时，不采图像或页面正文。追踪会增加开销，单独跑 --cold --input。
async function clockTrace(cdp,page){
  if(!args.includes('--trace'))return;
  assert(cold&&!film,'--trace 只在 --cold --input 对照组开启');
  const events=[],names={},stacks={};
  let phase=null,seen=0;
  const saveEvent=e=>{
    if(e.dur>=2500&&events.length<15000)events.push({tid:e.tid,at:e.ts,ms:round(e.dur/1e3),name:e.name});
  };
  cdp.on('Tracing.dataCollected',batch=>{
    for(const e of batch.value){
      seen++;
      if(e.name==='qa-clock-epoch')phase=e.ts;
      if(e.ph==='M'&&e.name==='thread_name')names[e.tid]=e.args?.name;
      if(e.ph==='X')saveEvent(e);
      if(e.ph==='B')(stacks[e.tid]??=[]).push({tid:e.tid,ts:e.ts,name:e.name});
      if(e.ph==='E'){
        const s=stacks[e.tid]?.pop();if(s)saveEvent({...s,dur:e.ts-s.ts});
      }
    }
  });
  await cdp.send('Tracing.start',{transferMode:'ReportEvents',categories:'blink.user_timing,devtools.timeline,toplevel,renderer.scheduler,cc,viz,gpu,v8.execute'});
  const epoch=await page.evaluate(()=>performance.mark('qa-clock-epoch').startTime);
  return async()=>{
    const done=new Promise(resolve=>cdp.once('Tracing.tracingComplete',resolve));
    await cdp.send('Tracing.end');await done;
    assert(phase!=null,'没有找到追踪的时钟原点');
    for(const e of events)e.at=round(epoch+(e.at-phase)/1000);
    events.sort((a,b)=>a.at-b.at);
    fs.writeFileSync(path.join(folder,'trace.json'),JSON.stringify({epoch,events,names,seen},null,2));
    result.trace={count:events.length,seen,epoch};
  };
}

async function exercise(app,page){

  const cdp=await page.context().newCDPSession(page);
  result.framesSent=0;result.presentations=[];
  result.stride=Number(args.find(s=>s.startsWith('--stride='))?.slice(9)||1);
  cdp.on('Page.screencastFrame',e=>{
    result.framesSent++;result.presentations.push([Date.now(),e.metadata?.timestamp*1000]);
    cdp.send('Page.screencastFrameAck',{sessionId:e.sessionId}).catch(()=>{});
  });
  const wake=async(on)=>{
    if(result.clock==='idle')return;
    if(result.clock==='subscription')return app.evaluate((_,on)=>globalThis.flightProbe.pulse(on),on);
    if(on)await cdp.send('Page.startScreencast',{format:'jpeg',quality:15,maxWidth:20,maxHeight:12,everyNthFrame:result.stride});
    else await cdp.send('Page.stopScreencast');
  };
  await wake(true);
  const snap=()=>app.evaluate(()=>globalThis.flightProbe.snap());
  const command=t=>t==='planet'?'planet':t?'expand':'fold';
  const wait=async (t,timeout=15000)=>page.waitForFunction(type=>{
    const P=PP,W=P.WORLD_WINDOW,b=W.bounds(),node=document.querySelector('.world-frame');
    return !P.JOURNEY.busy()&&!W.transition()&&(type?b?.type===type&&node?.dataset.view===type:!b&&!node);
  },t,{polling:28,timeout});
  const invoke=async name=>page.evaluate(n=>{PP.JOURNEY[n]();},name);
  const bounds=()=>page.evaluate(()=>PP.WORLD_WINDOW.bounds());
  const flush=()=>page.evaluate(async()=>{await petAPI.appVersion();});
  const trigger=async(x,y)=>{
    const p={x:Math.round(x),y:Math.round(y)};
    await app.evaluate((_,v)=>globalThis.flightProbe.wc.send('cursor',v),p);
    await page.waitForFunction(v=>PP.G.mouse.x===v.x&&PP.G.mouse.y===v.y,p,{polling:24,timeout:4500});
    await flush();return [p.x,p.y];
  };
  const center=async()=>{const b=await bounds();return trigger(b.cx,b.cy);};
  const trip=async(label,target,options={})=>{
    const {reverse,fold,entry,release,still,capture,pointer,key,reflow,probeClick}=options;
    const before=await snap();
    const start=await page.evaluate(cmd=>{
      const row=flightProbe.arm();if(cmd)PP.JOURNEY[cmd]();return row;
    },entry?null:reverse||fold?'planet':command(target));
    if(entry)await entry();
    if(release)await page.mouse.up();
    if(reverse||fold||reflow||probeClick){
      await page.waitForFunction(()=>{const a=PP.WORLD_WINDOW.transition();return a&&a.t>.43;},null,{polling:20,timeout:5500});
      if(reverse||fold){
        const turn=async()=>{
          if(options.doubleTap){
            const pt=await page.evaluate(()=>{const b=PP.WORLD_WINDOW.bounds();return [Math.round(b.cx),Math.round(b.cy)];});
            await page.mouse.dblclick(...pt,{delay:12});
          }else if(key)await page.keyboard.press(key);
          else await invoke(command(target));
        };
        await turn();
        if(reverse===2){
          await page.waitForFunction(()=>PP.WORLD_WINDOW.transition()?.orb<.24,null,{polling:20,timeout:5000});
          await turn();
        }
      }
      if(probeClick){
        const scene=await page.evaluate(()=>{
          const b=PP.WORLD_WINDOW.bounds(),frame=document.querySelector('.world-frame');
          const controls=[...document.querySelectorAll('[data-pw]')].map(el=>getComputedStyle(el).pointerEvents);
          return {x:b.cx,y:b.cy,fade:+getComputedStyle(frame).opacity,controls};
        });
        mark(scene.fade<.02&&scene.controls.length>0&&scene.controls.every(e=>e==='none'),'中间帧的旧按钮不吞点击',scene);
        const [x,y]=await trigger(scene.x,scene.y);await page.mouse.click(x,y);
      }
      if(reflow)await reflow();
    }
    try{await wait(target);}
    catch(e){
      const partial=await page.evaluate(()=>flightProbe.stop());
      result.tasks=await page.evaluate(()=>({jobs:flightProbe.jobs,saves:flightProbe.saves}));
      result.interrupted={label,start,...partial};
      console.error('未抵达',label,partial.frames.length,JSON.stringify(partial.end),partial.controls);
      throw e;
    }
    await flush();
    const trace=await page.evaluate(()=>flightProbe.stop());
    const after=await snap(),events=await app.evaluate((_,n)=>globalThis.flightProbe.events.slice(n),before.n);
    result.tasks=await page.evaluate(()=>({jobs:flightProbe.jobs,saves:flightProbe.saves}));
    result.saves=await app.evaluate(()=>globalThis.flightProbe.saves);
    const resultTrip={label,target,pointer,reverse,fold,still,capture,reflow:!!reflow,before,start,...trace,after,events};
    result.trips.push(resultTrip);analyze(resultTrip);save();
    return resultTrip;
  };
  const hold=async(control,dx,dy)=>{
    const b=await bounds();await center();await nap(225);
    const button=control==='edge'?{x:b.x+b.w-3,y:b.y+b.h*.34}:await page.evaluate(key=>{
      const btn=document.querySelector('[data-pw='+key+']'),r=btn.getBoundingClientRect();
      const x=r.x+r.width/2,y=r.y+r.height/2;
      return {x,y,active:PP.seen(btn)&&btn.contains(document.elementFromPoint(x,y))};
    },control);
    if(control!=='edge')mark(button.active,control+' 按钮可达',button);
    const [x,y]=await trigger(button.x,button.y);
    await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x+dx,y+dy,{steps:3});
    await trigger(x+dx,y+dy);
    const held=await page.evaluate(()=>({drag:PP.WORLD_WINDOW.dragging(),ui:!!PP.G.uiDrag,b:PP.WORLD_WINDOW.bounds()}));
    mark(held.drag&&held.ui,control+' 切换前确实按住并移动',held);
  };
  const press=async key=>{await page.keyboard.press(key);await nap(110);};
  const releaseFocus=()=>page.evaluate(()=>document.activeElement?.blur?.());
  const entryRoutes=async()=>{
    const log=result.entryLog=[];
    const button=async selector=>{
      await page.locator(selector).waitFor({state:'visible',timeout:4000});
      const p=await page.evaluate(key=>{
        const b=document.querySelector(key);
        b.scrollIntoView({behavior:'instant',block:'nearest',inline:'nearest'});
        const r=b.getBoundingClientRect();return [Math.round(r.x+r.width/2),Math.round(r.y+r.height/2)];
      },selector);
      await trigger(...p);
      await page.mouse.move(...p);
      const available=await page.evaluate(({selector,p})=>{
        const b=document.querySelector(selector);
        return !!b&&!b.disabled&&PP.seen(b)&&b.contains(document.elementFromPoint(...p));
      },{selector,p});
      log.push({selector,p,available});
      mark(available,'视窗入口可以点击 '+selector,p);
      if(!available)throw Error('视窗入口被挡住 '+selector);
      return ()=>page.mouse.click(...p);
    };
    const tray=async id=>{
      const kind=(await bounds())?.type;
      const expected=!kind?['expand','planet']:kind==='planet'?['expand','fold']:['planet','fold'];
      await page.evaluate(()=>PP.syncTray(true));await flush();
      const probe=invoke=>app.evaluate((_,p)=>globalThis.flightProbe.trayItem(p.id,p.invoke),{id,invoke});
      let row;
      for(let i=0;i<16;i++){
        row=await probe(false);
        if(row.ready&&row.top.join('/')===expected.join('/'))break;
        await nap(100);
      }
      if(!row.ready||row.top.join('/')!==expected.join('/'))throw Error('托盘模型未跟随视图 '+JSON.stringify({expected,row,id}));
      return async()=>{
        const r=await probe(true);
        log.push({id,...r});
        mark(r.sent?.length===1&&r.sent[0].id===id&&r.top.join('/')===expected.join('/'),
          '托盘入口 '+r.label+' 只向本次窗口交付一次',r);
      };
    };
    await releaseFocus();await center();await nap(230);
    await (await button('.journey-tools button[data-a=menu]'))();
    await trip('menu-to-orb','planet',{entry:await button('.jy-actions button[data-a=planet]')});
    await center();await nap(250);
    await trip('orb-button-to-world','world',{entry:await button('.world-frame button[data-pw=expand]')});
    await releaseFocus();await center();
    await trip('tray-to-orb','planet',{entry:await tray('planet')});
    await trip('tray-to-square','world',{entry:await tray('expand')});
    await trip('double-two-turns','planet',{reverse:2,doubleTap:true});
    const snapshot=()=>page.evaluate(()=>{
      const p=PP.isle.fpState(),s=PP.G.save.settings;
      return {id:p?.p.d.id,xy:p&&[p.q.u,p.q.v],place:PP.isle.dest(),prefs:[s.fpBox,s.planetBox,s.crystalAngle,s.worldOrbit,s.fpDist,s.worldHigh]};
    });
    const before=await snapshot();
    await (await tray('fold'))();await wait(null);
    const away=await page.evaluate(()=>!PP.G.isle&&!PP.isle.fpOn()&&!PP.WORLD_WINDOW.transition()&&!document.querySelector('.world-frame'));
    mark(away,'托盘收回极简后窗口和转场都已释放');
    await (await tray('planet'))();await wait('planet');
    const restored=await snapshot();
    mark(before.id===restored.id&&before.place===restored.place&&dist(before.xy,restored.xy)<.025&&
      JSON.stringify(before.prefs)===JSON.stringify(restored.prefs),'托盘重新打开水晶球后保留主角、位置与两个窗口偏好',{before,restored});
    await trip('tray-resume','world',{entry:await tray('expand')});
  };
  const cornerProbe=async()=>{
    const position=await page.evaluate(()=>{
      const b=PP.WORLD_WINDOW.shape('planet',PP.G.W,PP.safeB?.()||PP.G.H,PP.G.save.settings.planetBox);
      return [b.x+6,b.y+6];
    });
    return trigger(...position);
  };
  if(showcase){
    const custom=args.some(a=>a.startsWith('--camera='));
    const angles=(args.find(a=>a.startsWith('--camera='))?.slice(9)||'-1.61,-.12,-.295,.455').split(',').map(Number);
    assert(angles.length===4&&angles.every(Number.isFinite));
    result.view=await page.evaluate(configureFilm,{camera:angles,custom});
    console.log('原生像素录制',JSON.stringify(result.view));
  }
  await page.evaluate(()=>{PP.ui.closeAll();PP.onboard?.hide?.();PP.JOURNEY.expand();});
  // 首次进入可能包含完整世界建模。单记启动耗时，后续视窗切换的等待和帧时门槛不变。
  const bootStarted=Date.now();
  await wait('world',65000);
  result.initialWindowWait=Date.now()-bootStarted;
  console.log('首次展开等待毫秒',result.initialWindowWait);
  await page.waitForFunction(()=>!!PP.isle.fpState()?._hero?.frame&&PP.g3?.ok(),null,{polling:101,timeout:65000});
  result.page=await page.evaluate(pageProbe,{traceGL:!showcase});
  console.log('隔离窗口',JSON.stringify(result.page));
  const {W,H,dpr,driver}=result.page;
  mark(!/swiftshader|llvmpipe|software rasterizer/i.test(driver),'实机显卡绘制',driver);
  const {content,zoom}=result.host.state;
  mark(close(W*zoom,content.width,1)&&close(H*zoom,content.height,1)&&close(dpr/zoom,result.host.scale,.02),'工作区、内容尺寸与设备缩放一致',{W,H,dpr,zoom,content});
  await nap(880);await trigger(2,2);await center();await trigger(3,3);
  const outside=await snap();
  mark(outside.last?.ignore&&outside.last.forward,'两窗之外先归还桌面',outside.last);
  if(input){
    const pointer=await center();
    const stopTracing=await clockTrace(cdp,page);
    await trip('far-to-orb','planet',{pointer});
    await trip('far-to-square','world',{pointer});
    if(stopTracing)await stopTracing();
    if(!cold){
      const edgePointer=await cornerProbe();
      await trip('corner-round','planet',{pointer:edgePointer});
      await trip('corner-square','world',{pointer:edgePointer});
      await trigger(...pointer);
      await trip('reverse','world',{pointer,reverse:true,key:'Escape'});
      await hold('move',37,19);await trip('move-interrupted','planet',{release:true});
      await releaseFocus();await center();
      await trip('enter','world',{entry:()=>page.keyboard.press('Enter')});
      if(!quick){
        await hold('edge',44,0);await trip('resize-interrupted','planet',{release:true});
        await hold('orbit',-34,18);await trip('orbit-interrupted','world',{release:true});
        await releaseFocus();await center();
        await trip('two-turns','planet',{reverse:2,key:'Enter'});
        const [x,y]=await center();
        await trip('double','world',{entry:()=>page.mouse.dblclick(x,y,{delay:43})});
        await releaseFocus();await center();
        await trip('before-button','planet',{probeClick:true});await center();await nap(250);
        const p=await page.evaluate(()=>{
          const btn=document.querySelector('[data-pw=expand]'),r=btn.getBoundingClientRect();
          return [r.x+r.width*.5,r.y+r.height*.5];
        });
        await trigger(...p);
        await trip('button','world',{entry:()=>page.mouse.click(...p)});
        await releaseFocus();await center();
        const modes=[];
        for(let i=0;i<3;i++){
          const mode=await page.evaluate(()=>{const s=PP.G.save.settings;return s.worldHigh?'high':s.fpDist<.5?'eyes':'follow';});
          modes.push(mode);const pt=await center();
          await trip(mode+'-to-orb','planet',{pointer:pt});
          await trip(mode+'-to-square','world',{pointer:pt});
          await press('v');
        }
        mark(new Set(modes).size===3,'进入并恢复三种实际镜位',modes);
        await press('F11');await wait('full');
        const full=await center();
        await trip('full-to-orb','planet',{pointer:full});
        await trip('orb-to-full','full',{pointer:full});
        await press('F11');await wait('world');
        await trip('mini-mid-flight',null,{fold:true,key:'q'});
        await nap(220);
        const closed=await page.evaluate(()=>({b:PP.WORLD_WINDOW.bounds(),v:!!PP.WORLD_WINDOW.transition(),w:!!document.querySelector('.world-frame')}));
        mark(!closed.b&&!closed.v&&!closed.w,'极简收起后无迟到的世界画面',closed);
        await invoke('planet');await wait('planet');await center();
        await trip('resume','world');
      }
      if(entries)await entryRoutes();
      await page.evaluate(()=>{PP.G.save.settings.reduceMotion=true;});
      await trip('quiet','planet',{still:true});
      await page.evaluate(()=>{PP.G.save.settings.reduceMotion=false;});
      await page.emulateMedia({reducedMotion:'reduce'});
      await trip('system-quiet','world',{still:true});
      await page.emulateMedia({reducedMotion:'no-preference'});
    }
  }
  if(entries&&cold)await entryRoutes();
  if(film){
    await releaseFocus();const pointer=showcase?await trigger(2,2):await cornerProbe();await nap(650);
    if(showcase)result.beforeFilm=await page.evaluate(filmState);
    if(showcase&&args.includes('--grab'))Object.assign(result.view,{grab:true,dpr});
    else await wake(false);
    result.warm=await app.evaluate(startCapture,result.view||null);console.log('捕获模式',JSON.stringify(result.warm));
    const toBall=await trip('film-to-orb','planet',{capture:true,pointer});
    await nap(showcase?900:265);
    const toWorld=await trip('film-to-square','world',{capture:true,pointer});
    await nap(showcase?720:410);
    if(showcase)mark(same(toBall.start.b,result.view.world)&&same(toBall.end.b,result.view.planet)&&
      same(toWorld.end.b,result.view.world)&&close(result.view.separation,250,1),'原始方窗、球径、中心距离和回程终点',result.view);
    await finishFilm(app,[toBall,toWorld],page);
    if(showcase){
      const t=result.afterFilm;
      const [yaw,pitch,ballYaw,ballPitch]=result.view.camera;
      const a=result.beforeFilm;
      mark([a,t].every(r=>!r.id&&dist(r.point,[25,49.5])<.0001&&r.dist===7&&close(r.fov,78,1e-4)&&
        (result.view.custom||!r.orbital&&close(r.yaw,yaw,.001)&&close(r.pitch,pitch,.001))&&
        close(r.planet.yaw,ballYaw,.0001)&&close(r.planet.pitch,ballPitch,.0001)),
        '甲板屋出生点和默认跟随、球面角度保持一致',{a,t});
      mark([a,t].every(r=>r.weather==='clear'&&r.season==='spring'&&r.phase==='day'&&r.hour>=13)&&
        t.environment>a.environment,'春季晴天下午，场景时钟持续向前',{a,t});
    }
    await wake(true);
  }
  await flush();
  result.native=await app.evaluate(()=>{
    const q=globalThis.flightProbe;
    return {state:q.state(),presents:q.presents,saves:q.saves,actions:q.actions,events:q.events,ipc:q.ipc};
  });
  const {state,actions,events,ipc}=result.native;
  const original=result.host.state;
  mark(!actions.length&&!state.visible&&state.windows===1&&
    ['content','bounds','zoom'].every(k=>JSON.stringify(original[k])===JSON.stringify(state[k])),'只使用原来的透明窗口，无原生移位、裁切、缩放和闪现',{state,actions});
  mark(events.length>1&&events.length===ipc.length&&events.every((e,i)=>e.ignore!==ipc[i].on&&(!e.ignore||e.forward)),
    '渲染端每次请求与主进程原生调用一一对应',{native:events.length,ipc:ipc.length});
  if(args.includes('--reflow')){
    // 仅在普通帧和录像全部结束后，单独模拟当前进程收到的工作区变化。测假的工作区事件、真的隐藏窗口。
    const initial=await bounds();
    const apply=async change=>{
      const shell=await app.evaluate(({screen},change)=>{
        const q=globalThis.flightProbe;
        if(change.zoom){
          q.wc.setZoomFactor(change.zoom);
        }else{
          q.primary??=screen.getPrimaryDisplay;
          const old=q.primary.call(screen),area=change.area;
          const d=area?{...old,workArea:area,bounds:{...area,height:area.height+35}}:old;
          screen.getPrimaryDisplay=area?()=>d:q.primary;
          screen.emit('display-metrics-changed',{},d,['bounds','workArea']);
        }
        return q.state();
      },change);
      await page.waitForFunction(s=>Math.abs(innerWidth*s.zoom-s.content.width)<=2&&Math.abs(innerHeight*s.zoom-s.content.height)<=2&&
        PP.G.W===innerWidth&&PP.G.H===innerHeight,shell,{polling:35,timeout:6000});
      await trigger(6,6);
      mark(!shell.visible&&shell.windows===1,'模拟变化时未显示或新建窗口',{change,shell});
    };
    await trigger(5,5);
    try{
      await trip('zoom-in','planet',{reflow:()=>apply({zoom:1.25})});
      await trip('zoom-out','world',{reflow:()=>apply({zoom:original.zoom})});
      await trip('work-area-small','planet',{reflow:()=>apply({area:{x:-496,y:12,width:507,height:354}})});
      await trip('work-area-return','world',{reflow:()=>apply({area:null})});
    }finally{
      await app.evaluate(({screen},z)=>{
        const q=globalThis.flightProbe;
        if(q.primary&&screen.getPrimaryDisplay!==q.primary){
          screen.getPrimaryDisplay=q.primary;screen.emit('display-metrics-changed',{},q.primary.call(screen),['bounds','workArea']);
        }
        if(Math.abs(q.wc.getZoomFactor()-z)>1e-5)q.wc.setZoomFactor(z);
      },original.zoom);
    }
    const last=await bounds();
    const x=result.reflow=await app.evaluate((_,at)=>{
      const q=globalThis.flightProbe;
      return {state:q.state(),events:q.actions.slice(at)};
    },actions.length);
    mark(!x.state.visible&&x.events.every(e=>['setBounds','move','resize'].includes(e.k))&&
      x.events.filter(e=>e.k==='setBounds').length===2&&same(initial,last)&&
      JSON.stringify(x.state.content)===JSON.stringify(original.content),'恢复工作区、缩放、视窗和原生边界',{initial,last,state:x.state});
  }
  await wake(false);await cdp.detach();
  if(args.includes('--startup'))await testReopen(page);
  await invoke('fold');await wait(null);
}

async function run(){
  fixture();
  const flags=['--mute-audio','--disable-background-timer-throttling','--disable-backgrounding-occluded-windows','--disable-renderer-backgrounding','--disable-features=CalculateNativeWinOcclusion'];if(scale)flags.push('--force-device-scale-factor='+scale);if(dev)flags.push(root);
  const app=await _electron.launch({executablePath,args:flags,timeout:100000,env:{...process.env,DESKTOPIA_QA_DIR:folder}});
  try{
    const page=await app.firstWindow();
    const add=s=>{if(result.errors.length<24&&!result.errors.includes(s))result.errors.push(s);};
    page.on('pageerror',e=>add(e.message));page.on('crash',()=>add('渲染进程终止'));
    page.on('console',e=>{if(e.type()==='error')add(e.text().slice(0,450));});
    await page.waitForFunction(()=>!!window.PP?.started,null,{polling:100,timeout:80000});
    result.host=await app.evaluate(hostProbe);
    if(entries)result.tray=await app.evaluate(trayProbe);
    assert.equal(path.resolve(result.host.data),data);assert(!result.host.state.visible);assert.equal(result.host.packaged,!dev);
    assert(await page.evaluate(()=>typeof PP.WORLD_WINDOW?.transition==='function'),'该版本尚未实现转场状态查询');
    await exercise(app,page);
    mark(!result.errors.length,'无渲染页异常',result.errors);
  }finally{
    await app.evaluate(()=>{
      const q=globalThis.flightProbe;q?.pulse(false);if(q?.cine&&!q.cine.stop){q.cine.stop=true;if(q.cine.mode==='subscription')q.wc.endFrameSubscription();}
    }).catch(()=>{});
    await app.close();
  }
}
if(require.main===module){
  os.setPriority(16);
  console.log('证据',folder);
  run().catch(e=>{result.fatal=e.stack;console.error(e);process.exitCode=1;}).finally(()=>{
    save();console.log('通过',result.checks.length-result.issues.length,'/',result.checks.length,'证据',folder);
    if(result.issues.length)process.exitCode=1;
  });
}
