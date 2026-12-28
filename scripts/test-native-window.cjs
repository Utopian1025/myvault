// node scripts/test-native-window.cjs [证据目录] [--live|--host|--controls] [--scale=1.5]
// --controls 只验输入和布局。开启减少动态效果并跳过 GPU 绘制与 3D 恢复。--live 保留真实动画、合成图和重启。
// DESKTOPIA_DEV_EXE 选开发版 Electron，DESKTOPIA_TEST_EXE 选已打包的可执行文件。
// 全程隐藏，屏幕变化只在本次应用进程内模拟。绝不触碰操作系统的屏幕配置、鼠标或其他应用。
'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict');
const {_electron}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const root=path.resolve(__dirname,'..'),dev=process.env.DESKTOPIA_DEV_EXE;
const live=process.argv.includes('--live'),hostOnly=process.argv.includes('--host');
const controls=(!live&&!hostOnly)||process.argv.includes('--controls');
assert(!(live&&controls),'--live 与 --controls 互斥');
const scale=Number(process.argv.find(s=>s.startsWith('--scale='))?.slice(8)||0);
const exe=dev||process.env.DESKTOPIA_TEST_EXE||path.join(root,'dist/win-unpacked/PixelNest.exe');
const out=path.resolve(process.argv.slice(2).find(s=>!s.startsWith('--'))||os.tmpdir());
fs.mkdirSync(out,{recursive:true});
const folder=fs.mkdtempSync(path.join(out,'shell-')),data=path.join(folder,'PixelNest');
const file=path.join(data,'save.json'),journal={folder,live,scale,checks:[],passes:[],issues:[]};
fs.mkdirSync(data);
fs.writeFileSync(file,JSON.stringify({v:1,savedAt:Date.now(),settings:{
  mode:'mini',guideVersion:require('../package.json').version,isle:false,mainId:'qa-window',silent:true,sound:false,quiet:true,ambient:false,weather:'sun',autoQuiet:false,
  fpMouse:false,fpFull:false,sleepMode:{on:false}},flags:{journalWelcome:true,welcomed:1,onboard:9},
  pets:[{id:'qa-window',name:'露台',coat:'orange',species:'cat',born:Date.now(),wild:false,ownHome:'castle',traits:{},
    needs:{},affection:7,trust:57,rel:{},stats:{},memories:[],adapt:Array(24).fill(0),stash:0,x:null}]}));
function mark(ok,what,actual){
  const c={what,ok:!!ok,...(actual==null?{}:{actual})};
  journal.checks.push(c);
  if(!ok){journal.issues.push(c);console.error('FAIL',what,JSON.stringify(actual??null).slice(0,570));}
}
const nap=ms=>new Promise(r=>setTimeout(r,ms));
const coord=['x','y','width','height'];
const same=(a,b,n=1)=>a&&b&&coord.every(k=>Math.abs(a[k]-b[k])<=n);
const documentFrame=async page=>page.evaluate(()=>({
  w:innerWidth,h:innerHeight,dpr:devicePixelRatio,stage:[PP.G.W,PP.G.H],
  backing:[document.getElementById('stage')?.width,document.getElementById('stage')?.height],
  candidate:PP.F?.main?.()?.d?.id,mouse:[PP.G.mouse.x,PP.G.mouse.y]}));
async function verifyShell(app,page,record){
  const before=await app.evaluate(({BrowserWindow,screen})=>{
    const w=BrowserWindow.getAllWindows()[0],contents=w.webContents,display=screen.getPrimaryDisplay();
    const q=globalThis.shellProbe={events:[],moves:[],display,ignore:w.setIgnoreMouseEvents,move:w.setBounds,
      primary:screen.getPrimaryDisplay,originalZoom:contents.getZoomFactor()};
    // 仍调用真正的原生方法，记录参数。隐藏应用无法用点击其他应用的办法检验穿透。
    w.setIgnoreMouseEvents=function(ignore,extra){
      q.events.push({ignore,forward:!!extra?.forward});return q.ignore.call(this,ignore,extra);
    };
    w.setBounds=function(bounds,...args){
      q.moves.push({...bounds});return q.move.call(this,bounds,...args);
    };
    return {bounds:w.getBounds(),content:w.getContentBounds(),color:w.getBackgroundColor(),
      primary:display.bounds,work:display.workArea,zoom:q.originalZoom,dpr:display.scaleFactor,
      screens:screen.getAllDisplays().map(d=>({id:d.id,b:d.bounds,w:d.workArea,s:d.scaleFactor}))};
  });
  record.host=before;
  mark(same(before.content,before.work,2),'启动时透明壳对齐主屏工作区',before);
  const pulse=async ask=>page.evaluate(async request=>{
    if(request==='focus')window.petAPI.focusWin();
    else window.petAPI.setInteractive(request);
    await window.petAPI.appVersion();
  },ask);
  await pulse(true);await pulse(false);await pulse('focus');
  const mouse=await app.evaluate(()=>globalThis.shellProbe.events.splice(0));
  mark(mouse.some(e=>!e.ignore)&&mouse.some(e=>e.ignore&&e.forward),'鼠标进出实物时原生穿透开关可达',mouse);
  mark(mouse.at(-1)?.ignore,'键盘焦点不得单独截获透明区的鼠标',mouse);
  const size=async label=>{
    const began=Date.now();
    const outer=await app.evaluate(({BrowserWindow})=>{
      const w=BrowserWindow.getAllWindows()[0];
      return {bounds:w.getBounds(),client:w.getContentBounds(),zoom:w.webContents.getZoomFactor(),
        requested:globalThis.shellProbe.moves.at(-1),visible:w.isVisible()};
    });
    // 隐藏窗口与显示器热插拔会让 DOM 的 resize 落后于原生消息。等系统真正重排，不代发 resize。
    let inner,ready=false;
    do{
      inner=await documentFrame(page);
      const pixel=inner.backing,p=inner.dpr;
      ready=!outer.visible&&Math.abs(inner.w*outer.zoom-outer.client.width)<=2&&Math.abs(inner.h*outer.zoom-outer.client.height)<=2&&
        inner.stage[0]===inner.w&&inner.stage[1]===inner.h&&Math.abs(inner.w*p-pixel[0])<1&&Math.abs(inner.h*p-pixel[1])<1;
      if(!ready)await nap(49);
    }while(!ready&&Date.now()-began<5700);
    mark(ready,label+' · 工作区与画布坐标一致',{outer,inner,elapsed:Date.now()-began});
    return outer;
  };
  try{
    await size('初始');
    for(const zoom of [1.25,.875,1]){
      await app.evaluate(({BrowserWindow},k)=>BrowserWindow.getAllWindows()[0].webContents.setZoomFactor(k),zoom);
      await size('页面缩放 '+zoom);
    }
    // 只覆盖本次进程看到的显示器对象。对坐标为负的虚拟副屏检查提交给系统的请求，保留系统实际接受值。
    const fixtures=[
      ['display-metrics-changed',{x:0,y:0,width:1024,height:768},1.5],
      ['display-added',{x:-1502,y:-238,width:1344,height:836},1.25],
      ['display-removed',{x:18,y:38,width:812,height:656},2]
    ];
    for(const [event,bounds,k] of fixtures){
      const work={x:bounds.x+17,y:bounds.y+24,width:bounds.width-17,height:bounds.height-66};
      await app.evaluate(({screen},a)=>{
        const q=globalThis.shellProbe;
        q.mock={...q.display,bounds:a.bounds,workArea:a.work,scaleFactor:a.k};
        screen.getPrimaryDisplay=()=>q.mock;
        screen.emit(a.event,{},q.mock,['bounds','workArea','scaleFactor']);
      },{event,bounds,work,k});
      const a=await size(event);
      mark(same(a.requested,work,0),event+' · 按新主屏工作区定位',{wanted:work,got:a.requested});
      if(event==='display-added'){
        const bar=await page.evaluate(()=>petAPI.setBarMode(true));
        const b=await size('尝试切入任务栏');
        const can=record.os==='win32';
        mark(can?!!bar&&bar.h===42&&same(b.requested,bounds,0):!bar&&same(b.requested,work,0),'按系统处理底部任务栏',{bar});
        await page.evaluate(()=>petAPI.setBarMode(false));
        const c=await size('返回工作区');
        mark(same(c.requested,work,0),'任务栏到原工作区',{target:work,actual:c.requested});
      }
    }
  }finally{
    await app.evaluate(({BrowserWindow,screen})=>{
      const q=globalThis.shellProbe,w=BrowserWindow.getAllWindows()[0];
      screen.getPrimaryDisplay=q.primary;w.webContents.setZoomFactor(q.originalZoom);
      screen.emit('display-metrics-changed',{},q.display,['bounds','workArea','scaleFactor']);
    });
  }
  const last=await size('复原原生工作区');
  mark(same(last.client,before.content,2),'恢复初始画布尺寸',last.client);
  if(hostOnly){
    // 在刚好接住一次点击后重载页面。空白窗口不能阻塞桌面直至首帧和命中系统重新就绪。
    await pulse(true);
    await app.evaluate(({BrowserWindow})=>{
      const q=globalThis.shellProbe,w=BrowserWindow.getAllWindows()[0];
      q.events=[];
      w.webContents.once('did-start-navigation',e=>{q.reloading={main:e.isMainFrame,same:e.isSameDocument,last:q.events.at(-1)};});
    });
    await page.reload({waitUntil:'domcontentloaded',timeout:60000});
    await page.waitForFunction(()=>!!window.PP?.started,null,{polling:110,timeout:90000});
    const reloading=await app.evaluate(()=>globalThis.shellProbe.reloading);
    mark(reloading?.main&&!reloading.same&&reloading.last?.ignore&&reloading.last.forward,'主文档重新加载时立即归还鼠标',reloading);
  }
}
async function pass(index){
  const args=['--mute-audio'];
  if(!live)args.push('--use-angle=swiftshader','--enable-unsafe-swiftshader');
  if(scale>0)args.push('--force-device-scale-factor='+scale);
  if(dev)args.push(root);
  const application=await _electron.launch({executablePath:exe,args,timeout:110000,env:{...process.env,DESKTOPIA_QA_DIR:folder}});
  try{
    const page=await application.firstWindow(),errors=[];
    const problem=text=>{if(errors.length<32&&!errors.includes(text))errors.push(text);};
    page.on('pageerror',e=>problem(e.message));
    page.on('crash',()=>problem('渲染进程中止'));
    page.on('console',m=>{if(m.type()==='error')problem(m.text().slice(0,500));});
    await page.waitForFunction(()=>!!window.PP?.started,null,{polling:90,timeout:90000});
    const r=await application.evaluate(({app,BrowserWindow})=>({
      version:app.getVersion(),electron:process.versions.electron,os:process.platform,packaged:app.isPackaged,
      data:app.getPath('userData'),visible:BrowserWindow.getAllWindows().some(w=>w.isVisible())}));
    assert.equal(path.resolve(r.data),data);assert.equal(r.visible,false);assert.equal(r.packaged,!dev);
    r.errors=errors;
    journal.passes.push(r);console.log('原生隔离窗口',index,r.os,r.electron);
    await page.evaluate(()=>{window.PP.ui.closeAll();});
    if(controls){
      await application.evaluate(({BrowserWindow})=>{
        const w=BrowserWindow.getAllWindows()[0],ignore=w.setIgnoreMouseEvents,q=globalThis.shellProbe={events:[]};
        w.setIgnoreMouseEvents=function(v,o){q.events.push({ignore:v,forward:!!o?.forward});return ignore.call(this,v,o);};
      });
      await page.evaluate(()=>{PP.G.save.settings.reduceMotion=true;PP.isle.renderBack=()=>{};PP.isle.renderFront=()=>{};});
    }else if(index===0)await verifyShell(application,page,r);
    if(!hostOnly){
      // Windows 的隐藏合成器可能每秒只请求一帧。空订阅不改变游戏时钟，也不保存桌面画面。
      await application.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows()[0].webContents.beginFrameSubscription(false,()=>{}));
      try{await verifyJourney(application,page,r,index);}
      finally{await application.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows()[0].webContents.endFrameSubscription());}
    }
    mark(!errors.length,'页面无未捕获异常',errors);
    assert(!await application.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows().some(w=>w.isVisible())));
  }finally{await application.close();}
}
// 用应用自身入口切模式，鼠标和键盘通过 Chromium 输入管线发给此次隔离窗口。
// 所有原生穿透检查都要真正经过 preload、命中判断、set-interactive 和 setIgnoreMouseEvents。
async function verifyJourney(app,page,record,index){
  const wait=async view=>page.waitForFunction(t=>{
    const P=window.PP,W=P.WORLD_WINDOW,b=W?.bounds();
    return !P.JOURNEY.busy()&&!W?.transition?.()&&(t?b?.type===t&&document.querySelector('.world-frame')?.dataset.view===t:!b);
  },view,{polling:61,timeout:60000});
  const open=async type=>{
    await page.evaluate(t=>{PP.JOURNEY[t]();},type);
    await wait(type==='planet'?'planet':type==='expand'?'world':null);
    await page.evaluate(()=>{PP.onboard?.hide?.();});
  };
  const read=()=>page.evaluate(live=>{
    const P=PP,W=P.WORLD_WINDOW,b=W.bounds(),f=P.isle.fpState(),r=P.isle.rect(),s=P.G.save.settings;
    const cam=live&&b?.type==='world'&&f?.orbit&&P.isle.fpDebug.cam();
    const controls={};
    for(const el of document.querySelectorAll('[data-pw]')){
      const z=el.getBoundingClientRect(),x=Math.floor(z.x+z.width/2),y=Math.floor(z.y+z.height/2);
      const top=document.elementFromPoint(x,y);
      controls[el.dataset.pw]={x,y,active:el.contains(top)&&P.seen(el),target:top?.dataset?.pw||top?.className||top?.tagName};
    }
    return {b,cam:cam&&{yaw:cam.yaw,pitch:cam.pitch,back:cam.third,eye:cam.eye},W:P.G.W,H:P.safeB?.()||P.G.H,a:b&&W.angles(),controls,drag:W.dragging(),ui:!!P.G.uiDrag,
      fpBox:s.fpBox,planetBox:s.planetBox,worldOrbit:s.worldOrbit,crystalAngle:s.crystalAngle,
      person:f?.p?.d?.id,region:P.isle.dest(),uv:f&&[f.q.u,f.q.v],move:!!(f?.auto||f?.mapGoal||f?.keys?.size||f?.through),
      panels:Array.from(document.querySelectorAll('.panel,.menu,.guide,.orbit,.journal-book')).map(v=>v.className),
      rect:r&&[r.vx0,r.vy0,r.vw,r.vh],focus:document.activeElement?.dataset?.pw,modal:P.ui.modalOpen?.()};
  },live);
  const close=(x,y,e=.00001)=>Number.isFinite(x)&&Number.isFinite(y)&&Math.abs(x-y)<=e;
  const diff=(x,y)=>Math.atan2(Math.sin(x-y),Math.cos(x-y));
  const angle=(a,b)=>a&&b&&close(diff(a.yaw,b.yaw),0)&&close(a.pitch,b.pitch);
  const equal=(a,b)=>a&&b&&['x','y','w','h','size'].every(k=>close(a[k],b[k],1))&&a.type===b.type;
  const still=(a,b)=>a.person===b.person&&a.region===b.region&&a.uv&&b.uv&&Math.hypot(a.uv[0]-b.uv[0],a.uv[1]-b.uv[1])<.02&&!b.move;
  const valid=s=>s.b&&s.rect&&s.b.x>=0&&s.b.y>=0&&s.b.x+s.b.w<=s.W&&s.b.y+s.b.h<=s.H&&
    (s.b.type==='full'?s.b.w===s.W&&s.b.h===s.H:s.b.w===s.b.size&&s.b.h===s.b.size)&&
    [s.b.x,s.b.y,s.b.w,s.b.h].every((v,i)=>close(s.rect[i],v,1));
  const trigger=async (x,y)=>{
    const pt={x:Math.round(x),y:Math.round(y)};
    await app.evaluate(({BrowserWindow},p)=>{BrowserWindow.getAllWindows()[0].webContents.send('cursor',p);},pt);
    await page.waitForFunction(p=>PP.G.mouse.x===p.x&&PP.G.mouse.y===p.y,pt,{polling:24,timeout:8000});
    return page.evaluate(async()=>{await petAPI.appVersion();return {hot:PP.G.hoverHot?.k,item:!!PP.G.hoverItem,pet:!!PP.G.hoverPet};});
  };
  const pierce=async (x,y,clear,label)=>{
    const hover=await trigger(x,y),mouse=await app.evaluate(()=>globalThis.shellProbe.events.at(-1));
    mark(clear?mouse?.ignore&&mouse.forward:mouse&&!mouse.ignore,label,{x,y,mouse,hover});
  };
  const centers=async ()=>{
    const b=(await read()).b;
    await trigger(b.cx,b.cy);await nap(193);
    return read();
  };
  const drag=async (p,dx,dy,stop='pointerup')=>{
    const x=Math.floor(p.x),y=Math.floor(p.y);
    await trigger(x,y);
    await page.mouse.move(x,y);
    await page.mouse.down();
    const initial=await read();
    await page.mouse.move(x+dx,y+dy,{steps:3});
    const held=await read();
    if(stop==='blur')await page.evaluate(()=>window.dispatchEvent(new Event('blur')));
    await page.mouse.up();
    const end=await read();
    return {held,end,down:initial.drag&&initial.ui,ok:initial.drag&&initial.ui&&held.drag&&held.ui&&!end.drag&&!end.ui};
  };
  const coverage=async label=>{
    await centers();
    const list=await page.evaluate(()=>Array.from(document.querySelectorAll('[data-pw]'),el=>{
      const r=el.getBoundingClientRect(),bad=[];
      for(const a of [.28,.5,.72])for(const b of [.23,.5,.77]){
        const x=r.x+r.width*a,y=r.y+r.height*b,top=document.elementFromPoint(x,y);
        if(!el.contains(top))bad.push([a,b,top?.closest?.('[data-a]')?.dataset.a||top?.className||top?.tagName]);
      }
      return {key:el.dataset.pw,size:[r.width,r.height],bad};
    }));
    mark(list.length>=2&&list.every(q=>q.size[0]>0&&q.size[1]>0&&!q.bad.length),label+' · 按钮与拖柄内部各九点无遮挡',list);
  };
  const reflow=async (label,s)=>{
    if(!live)return;
    const saved=JSON.stringify([s.fpBox,s.planetBox]);
    const layout=async area=>{
      const shell=await app.evaluate(({BrowserWindow,screen},work)=>{
        const w=BrowserWindow.getAllWindows()[0],q=globalThis.shellProbe;
        const screenInProcess=work?{...q.display,workArea:work,bounds:{...work,height:work.height+41}}:q.display;
        screen.getPrimaryDisplay=work?()=>screenInProcess:q.primary;
        screen.emit('display-metrics-changed',{},screenInProcess,['bounds','workArea']);
        const bounds=w.getContentBounds();
        return {width:bounds.width,height:bounds.height,visible:w.isVisible()};
      },area);
      await page.waitForFunction(size=>Math.abs(innerWidth-size.width)<=2&&Math.abs(innerHeight-size.height)<=2&&
        PP.G.W===innerWidth&&PP.G.H===innerHeight,shell,{polling:69,timeout:16000});
      const t=await centers(),unchanged=JSON.stringify([t.fpBox,t.planetBox])===saved;
      const ok=!shell.visible&&unchanged&&valid(t)&&still(s,t)&&angle(s.a,t.a);
      if(area)mark(ok&&t.b.size<=Math.min(t.W,t.H)&&t.controls.orbit?.active,label+' · 工作区缩小且移位后控件仍可操作',
        {area,shell,b:t.b,unchanged,controls:t.controls});
      else mark(ok&&equal(s.b,t.b),label+' · 恢复原主屏及手调尺寸',{before:s.b,after:t.b,unchanged});
    };
    try{await layout({x:-409,y:16,width:406,height:312});}
    finally{await layout(null);}
  };
  const touch=async label=>{
    // Chromium 触摸注入同样经过 PointerEvent、捕获及兼容鼠标事件。未使用触屏硬件。
    const before=await centers(),p=before.controls.orbit;
    let cdp;
    try{
      cdp=await page.context().newCDPSession(page);
      await cdp.send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:3});
      const send=(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:x==null?[]:[{x,y,id:1,radiusX:3,radiusY:3,force:.7}]});
      await send('touchStart',p.x,p.y);const down=await read();
      await send('touchMove',p.x-31,p.y-17);
      await send('touchMove',p.x-69,p.y-38);
      const held=await read();
      await send('touchCancel');const clear=await read();
      mark(p.active&&down.drag&&down.ui&&held.drag&&!angle(before.a,held.a)&&!clear.drag&&!clear.ui&&
        still(before,clear)&&equal(before.b,clear.b)&&angle(clear.a,held.a),label+' · 触摸旋转后 pointercancel 正确释放',
        {focused:p,down:down.drag,held:held.drag,clear:!clear.drag,from:before.a,angle:held.a,after:clear.a,uv:clear.uv});
    }catch(e){
      mark(false,label+' · Chromium 触控事件',String(e));
    }finally{
      if(cdp){await cdp.send('Emulation.setTouchEmulationEnabled',{enabled:false});await cdp.detach();}
    }
  };
  const menu=async label=>{
    const before=await centers();
    const point=async selector=>page.evaluate(sel=>{
      const el=document.querySelector(sel);
      if(!el)return null;
      el.scrollIntoView({block:'nearest'});
      const b=el.getBoundingClientRect(),x=Math.floor(b.x+b.width/2),y=Math.floor(b.y+b.height/2),top=document.elementFromPoint(x,y);
      return {x,y,active:el.contains(top)&&PP.seen(el),target:top?.closest?.('[data-a]')?.dataset.a||top?.className};
    },selector);
    const click=async(selector,title)=>{
      const p=await point(selector);
      mark(p?.active,label+' · '+title+' 可点击',p);
      if(!p?.active)return false;
      await page.mouse.move(p.x,p.y);await pierce(p.x,p.y,false,label+' · '+title+' 接收原生鼠标');
      await page.mouse.click(p.x,p.y);await nap(151);return true;
    };
    const inspect=async title=>{
      const result=await page.evaluate(()=>{
        const el=document.querySelector('.journey-tools .fpmenu');
        if(!el)return null;
        const b=el.getBoundingClientRect();
        const buttons=Array.from(el.querySelectorAll('button:not(:disabled)')).filter(t=>t.offsetWidth>0&&t.offsetHeight>0);
        const misses=[];
        for(const t of buttons){
          t.scrollIntoView({block:'nearest'});
          const z=t.getBoundingClientRect(),top=document.elementFromPoint(z.x+z.width/2,z.y+z.height/2);
          if(!t.contains(top))misses.push(t.dataset.a||t.title||t.textContent);
        }
        return {box:[b.x,b.y,b.right,b.bottom],safe:b.x>=-.5&&b.y>=-.5&&b.right<=innerWidth+.5&&b.bottom<=innerHeight+.5,
          n:buttons.length,misses,orbit:PP.seen(document.querySelector('[data-pw=orbit]'))};
      });
      mark(result?.safe&&result.n>2&&!result.misses.length&&!result.orbit,label+' · '+title+' 无裁切和遮挡',result);
    };
    if(!await click('.journey-tools > [data-a=menu]','菜单'))return;
    await inspect('世界菜单');
    if(await click('.journey-tools .fpmenu [data-a=roam0]','设置'))await inspect('漫游设置');
    await page.keyboard.press('p');await nap(116);
    if(await page.locator('.journey-tools .fpmenu').count())await page.keyboard.press('Escape');
    const end=await centers();
    mark(equal(before.b,end.b)&&still(before,end)&&!end.modal&&!await page.locator('.journey-tools .fpmenu').count(),label+' · 关闭设置后恢复原窗口和操作',end);
  };
  const snap=async (label,s)=>{
    if(!live)return;
    const b=s.b;
    if(['square-default','world-opposite','square-balloon','crystal-custom'].includes(label)){
      const raw=await page.evaluate(box=>{
        const stage=document.getElementById('stage'),k=stage.width/innerWidth;
        const canvas=document.createElement('canvas');
        canvas.width=Math.round(box.w*k);canvas.height=Math.round(box.h*k);
        canvas.getContext('2d').drawImage(stage,-Math.round(box.x*k),-Math.round(box.y*k));
        const f=PP.isle.fpState(),camera=!PP.WORLD_WINDOW.spherical()&&PP.isle.fpDebug.cam();
        return {png:canvas.toDataURL('image/png').split(',')[1],trace:{position:f.q,clock:f.last,
          orbit:f.orbit,body:f._hero?.eyeWorld,eye:camera?.eye,back:camera?.third,yaw:camera?.yaw,pitch:camera?.pitch}};
      },b);
      (record.raw??={})[label]=raw.trace;
      fs.writeFileSync(path.join(folder,label+'-stage.png'),Buffer.from(raw.png,'base64'));
    }
    const pixels=async()=>page.evaluate(b=>{
      const canvas=document.getElementById('stage'),ctx=canvas.getContext('2d'),ratio=canvas.width/innerWidth;
      const sample=(x,y)=>Array.from(ctx.getImageData(Math.floor(x*ratio),Math.floor(y*ratio),1,1).data);
      const points=[[b.cx,b.cy],[b.cx-11,b.cy],[b.cx+11,b.cy],[b.cx,b.cy-13],[b.cx,b.cy+13]];
      const outside=b.type==='planet'?[[b.x+2,b.y+2],[b.x+b.w-3,b.y+3],[b.x+2,b.y+b.h-3],[b.x+b.w-3,b.y+b.h-3]]:
        [[b.x-14,b.cy],[b.x+b.w+14,b.cy],[b.cx,b.y-14],[b.cx,b.y+b.h+14]];
      return {points:points.map(p=>sample(...p)),corners:outside.filter(([x,y])=>x>=0&&y>=0&&x<innerWidth&&y<innerHeight).map(p=>sample(...p))};
    },b);
    let sample;
    for(let i=0;i<18;i++){
      await nap(139);sample=await pixels();
      if(sample.points.every(p=>p[3]>180)&&sample.corners.every(p=>!p[3]))break;
    }
    mark(sample.points.every(p=>p[3]>180)&&sample.corners.every(p=>!p[3]),label+' · 实际画布中心与透明外沿',sample);
    // 绘制主画布与提交合成树是两次操作。仅出现外框和按钮的第一张图不能作为实景验收。
    let picture;
    const attempts=[];
    for(let n=0;n<4;n++){
      await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(true)))));
      picture=await app.evaluate(async ({BrowserWindow},box)=>{
        const win=BrowserWindow.getAllWindows()[0];
        const image=await win.webContents.capturePage(box,{stayHidden:true});
        const size=image.getSize(),data=image.toBitmap(),stride=size.width*4;
        let hits=0;
        const colors=new Set();
        for(const x of [.31,.39,.5,.61,.69])for(const y of [.31,.39,.5,.61,.69]){
          const i=Math.floor(y*size.height)*stride+4*Math.floor(x*size.width);
          if(data[i+3]>164){hits++;colors.add(data.readUInt32LE(i));}
        }
        const content=hits>=21&&colors.size>=4&&!win.isVisible();
        if(!content)win.webContents.invalidate();
        return {png:image.toPNG().toString('base64'),size,hits,colors:colors.size,content};
      },{x:b.x,y:b.y,width:b.w,height:b.h});
      attempts.push({opaque:picture.hits,colors:picture.colors});
      if(picture.content)break;
      await nap(139);
    }
    mark(picture.content,label+' · 合成图包含实景且原生窗口保持隐藏',{size:picture.size,attempts});
    fs.writeFileSync(path.join(folder,label+'.png'),Buffer.from(picture.png,'base64'));
    console.log('合成图',label,picture.size.width,picture.size.height);
  };
  if(index){
    await wait('planet');const first=await read(),r=journal.passes[0];
    record.restore=first;
    mark(valid(first)&&equal(r.planet.b,first.b)&&angle(r.planet.a,first.a)&&still(r.planet,first),'原生进程重启恢复水晶球、姿态和主角',first);
    await open('expand');const second=await read();
    mark(valid(second)&&equal(r.square.b,second.b)&&angle(r.square.a,second.a)&&still(r.square,second),'还原上次方窗及独立镜头',second);
    await open('fold');return;
  }
  mark(!(await read()).b,'极简模式无世界外框',null);
  await open('expand');
  const start=record.initial=await centers();
  mark(valid(start)&&start.person==='qa-window'&&start.controls.move?.active&&start.controls.orbit?.active,'默认正方形及两个独立控件均可见可点',start);
  console.log('方窗',JSON.stringify(start.b));
  await pierce(start.b.cx,start.b.cy,false,'方窗内部不穿透');
  await pierce(1,1,true,'窗外空白桌面穿透');
  if(live){
    await page.waitForFunction(()=>!!PP.isle.fpState()?._hero?.frame&&PP.g3?.ok(),null,{polling:109,timeout:60000});
    record.driver=await page.evaluate(()=>{
      const gl=PP.g3.canvas().getContext('webgl2'),info=gl.getExtension('WEBGL_debug_renderer_info');
      return info?gl.getParameter(info.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);
    });
    mark(!!record.driver&&!/swiftshader|llvmpipe|software rasterizer/i.test(record.driver),'原生三维由实际显卡绘制',record.driver);
  }
  await coverage('初始方窗');
  await snap('square-default',start);
  const side=async (edge,delta)=>{
    const t=await read(),b=t.b;
    const dx=edge.includes('w')?-1:edge.includes('e')?1:0,dy=edge.includes('n')?-1:edge.includes('s')?1:0;
    // 直边选 31% 处，避开上边中央的移动把手。
    const x=Math.round(b.x+(dx<0?3:dx>0?b.w-3:b.w*.31));
    const y=Math.round(b.y+(dy<0?3:dy>0?b.h-3:b.h*.49));
    const hit=await page.evaluate(p=>PP.WORLD_WINDOW.hit(...p),[x,y]);
    const trace=await drag({x,y},dx*delta,dy*delta),z=trace.end;
    const anchor=(dx===0||dx>0&&z.b.x===b.x||dx<0&&z.b.x+z.b.w===b.x+b.w)&&
      (dy===0||dy>0&&z.b.y===b.y||dy<0&&z.b.y+z.b.h===b.y+b.h);
    const diff=z.b.w-b.w;
    mark(hit===edge+'-resize'&&trace.ok&&valid(z)&&anchor&&Math.sign(diff)===Math.sign(delta)&&still(t,z),
      '拖动边缘 '+edge+' '+delta,{hit,ok:trace.ok,from:b,to:z.b,uv:z.uv});
    return z;
  };
  for(const edge of ['nw','n','ne','e','se','s','sw','w'])await side(edge,-13);
  const compact=await side('se',-3000);
  mark(compact.b.size===Math.min(240,compact.W,compact.H),'最小方窗仍是正方形',compact);
  await coverage('最小方窗');
  await snap('square-small',compact);
  await menu('最小方窗');
  const shift=async (x,y,why)=>{
    const before=await centers(),p=before.controls.move;
    const trace=await drag(p,x,y),s=trace.end;
    const k=(value,n,cap)=>Math.min(Math.max(0,value+n),cap-before.b.size);
    mark(p.active&&trace.ok&&valid(s)&&s.b.size===before.b.size&&s.b.x===k(before.b.x,x,s.W)&&s.b.y===k(before.b.y,y,s.H)&&still(before,s),
      why,{from:before.b,p,down:trace.down,ok:trace.ok,to:s.b});
    return s;
  };
  await shift(3445,2397,'把手拖到工作区右下角');
  await shift(-3445,-2397,'把手拖到工作区左上角');
  const wide=await side('se',3200);
  mark(wide.b.size===Math.min(wide.W,wide.H),'最大正方形匹配工作区短边',wide.b);
  const custom=await side('se',-Math.max(1,Math.floor(wide.b.size*.34)));
  const moved=await shift(Math.floor((custom.W-custom.b.size)*.43),Math.floor((custom.H-custom.b.size)*.69),'移动到桌面中部');
  await page.locator('[data-pw=move]').focus();
  await page.keyboard.press('Shift+ArrowRight');
  const stepped=await read();
  mark(stepped.b.x===Math.min(stepped.W-stepped.b.size,moved.b.x+24)&&stepped.b.y===moved.b.y&&still(moved,stepped),'移动按钮 Shift 与方向键单步微调',stepped);
  const rotate=async (label,dx,dy,stop)=>{
    const before=await centers(),p=before.controls.orbit;
    // 第一次按下时默认跟随镜头还会随角色的目光微动。按钮获得焦点与捕获指针是同一事件。
    const first=before.b.type==='world'&&!before.worldOrbit;
    if(first)await page.evaluate(()=>{
      window.orbitAtFocus=null;
      document.querySelector('[data-pw=orbit]').addEventListener('focus',()=>{window.orbitAtFocus=PP.WORLD_WINDOW.angles();},{once:true});
    });
    const trace=await drag(p,dx,dy,stop),s=trace.end;
    const from=first?await page.evaluate(()=>window.orbitAtFocus)||before.a:before.a;
    const size=Math.min(844,Math.max(235,before.b.size)),k=before.b.type==='planet'?-1:1;
    const a={yaw:from.yaw+dx*2*Math.PI/size,pitch:Math.min(1.539,Math.max(-1.539,from.pitch+dy*k*Math.PI/size))};
    mark(p.active&&trace.ok&&equal(s.b,before.b)&&valid(s)&&still(before,s)&&angle(s.a,a)&&
      (!live||s.b.type!=='world'||s.cam&&close(diff(s.cam.yaw,a.yaw),0)&&Number.isFinite(s.cam.pitch)),label,
      {control:p,cam:s.cam,beforeFocus:before.a,from,to:s.a,expected:a,down:trace.down,held:trace.held.drag,released:!s.drag&&!s.ui,position:s.uv,move:s.move});
    return s;
  };
  const sweep=async label=>{
    if(!live)return;
    const start=await read(),f=Math.min(844,Math.max(235,start.b.size));
    for(const sign of [-1,1]){
      let end=start;
      for(let n=1;n<=4;n++){
        const dx=sign*(Math.round(n*f/4)-Math.round((n-1)*f/4));
        end=await rotate(label+' · '+(sign<0?'向左':'向右')+'环看 '+n+'/4',dx,0);
        if(sign<0&&n===2)await snap(start.b.type+'-opposite',end);
      }
      mark(angle(end.a,start.a)&&equal(start.b,end.b)&&still(start,end),label+' · 环绕一整圈回到原视角',{first:start.a,last:end.a});
    }
  };
  const around=await rotate('拖出相机按钮半圈，松开保持方向且不挪窗、不走路',-Math.round(stepped.b.size*.5),-61);
  await page.locator('[data-pw=orbit]').focus();
  await page.keyboard.press('ArrowRight');
  const keyed=await read();
  mark(angle(keyed.a,{yaw:around.a.yaw+.054,pitch:around.a.pitch})&&still(around,keyed)&&equal(around.b,keyed.b),'相机按钮方向键不驱动角色',keyed);
  await rotate('仰视上限时失焦，释放拖动',-92,744,'blur');
  await rotate('反向越过水平线至接近顶视',-123,-998);
  await touch('方窗');
  const set=await rotate('选定倾角和方位',-73,Math.round(stepped.b.size*.37));
  await sweep('方窗');
  if(live){
    const pose=await read(),k=Math.min(844,Math.max(235,pose.b.size));
    const dx=Math.round(diff(1.09415,pose.a.yaw)*k/(2*Math.PI)),dy=Math.round((-.37834-pose.a.pitch)*k/Math.PI);
    const probe=Math.hypot(dx,dy)>=3?await rotate('甲板屋临飞艇的一侧',dx,dy):pose;
    mark(probe.cam?.back>0,'临飞艇回看时镜头与主角身体分离',probe.cam);
    await snap('square-balloon',probe);
    if(probe!==pose)await rotate('由飞艇一侧转回原视角',-dx,-dy);
  }
  // F11 属于游戏内部的主动全屏，透明外壳从未离开主屏工作区。
  await page.keyboard.press('F11');const full=await read();
  mark(full.b?.type==='full'&&valid(full)&&still(set,full),'F11 占满可用工作区',full);
  await page.keyboard.press('F11');const back=await read();
  mark(equal(set.b,back.b)&&angle(set.a,back.a)&&still(set,back),'F11 恢复原位置和尺寸',back);
  if(back.b?.type==='full')await open('fold'),await open('expand');
  record.square=await read();
  await snap('square-custom',record.square);
  await menu('自定方窗');
  await reflow('方窗',record.square);
  await open('planet');
  const globe=await centers();
  console.log('水晶球',JSON.stringify(globe.b));
  mark(valid(globe)&&still(record.square,globe)&&['move','orbit','expand','fold'].every(k=>globe.controls[k]?.active),'切入球面后保留同一位主角，四个控件都能点到',globe);
  const b=globe.b;
  await pierce(b.cx,b.cy,false,'球心接住鼠标');
  for(const [x,y] of [[b.x+3,b.y+3],[b.x+b.w-3,b.y+3],[b.x+3,b.y+b.h-3],[b.x+b.w-3,b.y+b.h-3]]){
    await pierce(x,y,true,'球壳四角桌面穿透');
  }
  await snap('crystal-default',globe);
  await shift(-117,-83,'单独移动水晶球');
  const zoom=async amount=>{
    const z=(await centers()).b;
    await page.mouse.move(z.cx,z.cy);await page.mouse.wheel(0,amount);
    const expected=Math.round(Math.max(156,Math.min(globe.W,globe.H,z.size*Math.exp(-Math.max(-180,Math.min(amount,180))*.0011))));
    let s;
    for(let i=0;i<9;i++){await nap(70);s=await read();if(Math.abs(s.b.size-expected)<=1)break;}
    mark(valid(s)&&Math.abs(s.b.size-expected)<=1,'滚轮调整球径 '+amount,{from:z,to:s.b,expected});
    return s;
  };
  await zoom(120);await zoom(-180);
  const wheelTo=async (bound,direction,label)=>{
    const init=await centers();
    const dx=init.b.cx,dy=init.b.cy;
    await page.mouse.move(dx,dy);
    let before=init;
    for(let step=0;step<21&&before.b.size!==bound;step++){
      if(Math.hypot(dx-before.b.cx,dy-before.b.cy)>before.b.size*.45)await page.mouse.move(before.b.cx,before.b.cy);
      await page.mouse.wheel(0,direction*180);
      try{await page.waitForFunction(n=>PP.WORLD_WINDOW.bounds()?.size!==n,before.b.size,{polling:39,timeout:2200});}
      catch{break;}
      before=await read();
      if(!before.b||before.b.type!=='planet')break;
    }
    const last=await centers();
    const points=Object.values(last.controls);
    const within=points.every(p=>p.active&&Math.hypot(p.x-last.b.cx,p.y-last.b.cy)<last.b.size*.494);
    mark(last.b.size===bound&&valid(last)&&points.length===4&&within&&still(init,last)&&angle(init.a,last.a),
      label+' · 四个按钮中心可见且在球壳内',{before:init.b,after:last.b,controls:last.controls});
    return last;
  };
  const tiny=await wheelTo(156,1,'最小水晶球');
  await coverage('最小水晶球');
  await snap('crystal-small',tiny);
  await wheelTo(Math.min(globe.W,globe.H),-1,'最大水晶球');
  // 不写入测试专用尺寸。从最大尺寸按真实滚轮逐档回到便于拖动的范围。
  for(let i=0;i<12;i++){
    const now=await read();
    if(now.b.size<=Math.min(462,globe.H*.63))break;
    await zoom(180);
  }
  const btn=async (key,want)=>{
    const now=await centers(),p=now.controls[key];
    await page.mouse.move(p.x,p.y);
    await pierce(p.x,p.y,false,'水晶球按钮 '+key+' 点击命中');
    await page.mouse.click(p.x,p.y);await wait(want);
    const after=await read();
    mark(p.active&&(after.b?.type||null)===want,'水晶球按钮 '+key+' 正确切换',{control:p,view:after.b});
    if(after.b?.type==='planet')await open(want?'expand':'fold');
    await open('planet');
  };
  await btn('expand','world');await btn('fold',null);
  await shift(-72,-52,'切换后仍可移动水晶球');
  await sweep('水晶球');
  await touch('水晶球');
  const ball=await rotate('水晶球按钮拖出边缘仍能跨方向旋转',-209,-109);
  await page.locator('[data-pw=orbit]').focus();
  await page.keyboard.press('ArrowLeft');const left=await read();
  mark(angle(left.a,{yaw:ball.a.yaw-.054,pitch:ball.a.pitch})&&still(left,ball)&&equal(ball.b,left.b),'水晶球方向键微调',left);
  await page.keyboard.press('q');await nap(98);
  const mini=await read();
  mark(!mini.b&&!mini.drag&&!mini.ui,'操作完水晶球可直接按 Q 收回',mini);
  if(mini.b)await open('fold');
  await open('planet');
  const reopened=await centers();
  mark(equal(reopened.b,left.b)&&angle(reopened.a,left.a)&&still(reopened,left),'极简模式与水晶球往返保留尺寸和视角',reopened);
  await page.mouse.dblclick(reopened.b.cx,reopened.b.cy);await wait('world');
  const expanded=await read();
  mark(equal(record.square.b,expanded.b)&&angle(record.square.a,expanded.a)&&still(record.square,expanded),'双击球体展开并还原方形窗口',expanded);
  if(expanded.b?.type!=='world')await open('expand');
  await open('planet');
  record.planet=await centers();
  await snap('crystal-custom',record.planet);
  await reflow('水晶球',record.planet);
  await page.evaluate(()=>{PP.save.write();});
  const saved=JSON.parse(fs.readFileSync(file,'utf8')).settings;
  mark(saved.isle&&saved.journeyOpen&&saved.planetView&&angle(saved.crystalAngle,record.planet.a)&&angle(saved.worldOrbit,record.square.a)&&
    saved.planetBox?.size===record.planet.b.size&&saved.fpBox?.size===record.square.b.size,'两个窗口与镜头写入独立存档',
    {square:saved.fpBox,planet:saved.planetBox,crystalAngle:saved.crystalAngle,worldOrbit:saved.worldOrbit});
}
(async()=>{
  try{
    await pass(0);
    if(!hostOnly&&!controls)await pass(1);
    assert.equal(journal.issues.length,0,'工作区与窗口检查有未通过项');
    console.log('通过',journal.checks.length,folder);
  }catch(e){journal.error=String(e.stack||e);throw e;}
  finally{fs.writeFileSync(path.join(folder,'window.json'),JSON.stringify(journal,null,2));}
})().catch(e=>{console.error(e);process.exitCode=1;});
