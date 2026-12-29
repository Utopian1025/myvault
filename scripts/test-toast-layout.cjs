// 软件绘制、隔离档、真实页面。逐个检查提醒前后、提醒同到、滚动、按住按钮和地图点击。
// node scripts/test-toast-layout.cjs [输出目录]
'use strict';
const {runPlaytest}=require('./playtest-browser.cjs');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const out=process.argv[2];
if(out)fs.mkdirSync(out,{recursive:true});
async function desktop(){
  const P=PP,{G,F,ui}=P,s=G.save.settings;
  P.setMode('mini',true);
  Object.assign(s,{autoQuiet:false,quiet:true,sound:false,sleepMode:{on:false}});
  const p=F.main();p.interrupt(true);
  Object.assign(p,{x:175,y:251,action:'idle',held:false,airborne:false,inDoor:false,inDen:false,
    isleHide:false,outing:null,peek:false,sleeping:false,bubble:null});
  p.run('idle',P.ACTIONS.idle);F.keys.length=0;
  P.journal.open('travel');
  const d=new Date(),time=[d.getHours(),d.getMinutes()].map(n=>String(n).padStart(2,'0')).join(':');
  const text='记得去图书馆';
  Object.assign(s.rem,{water:0,stretch:0,list:[{on:true,time,text}]});
  G.user.lastActive=Date.now();F.second();ui.toast('临时闲聊');
  if(p.bubble||!G.pets.includes(p)||document.querySelectorAll('.toast').length!==1)throw Error('安静模式下有闲聊或将提醒画在书后');
  async function check(){
    await document.fonts.ready;await new Promise(r=>setTimeout(r,30));
    const pop=document.querySelector('#ui>.panel,#ui>.pet-folio,#ui>.jr-welcome'),tip=document.querySelector('.toast.remind');
    if(!pop||!tip||tip.textContent!==text||getComputedStyle(tip).visibility!=='visible')throw Error('极简模式打开面板后漏掉提醒 '+JSON.stringify({book:pop?.className,text:tip?.textContent,visibility:tip&&getComputedStyle(tip).visibility}));
    const a=pop.getBoundingClientRect(),b=tip.getBoundingClientRect();
    if(a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top||b.bottom>P.safeB()+.8)throw Error('极简模式提醒挡住 '+pop.className);
  }
  await check();window.gameFrame?.();window.deskCheck=check;
}
async function init(){
  const P=PP,I=P.isle,G=P.G,D=I.fpDebug;
  Object.assign(G.save.settings,{fpFull:true,fpMouse:false,fpDist:0,fpMap:true,fpKeysHide:true});
  P.setView('isle');I.sync();I.fpStart();I.travel('metro');
  P.econ.give('r_bellflower',2);P.LIFE.potSow(1,'bellflower');
  P.econ.E().econBees=false;Object.assign(P.econ.E().gh.pots[1],{g:.75,wet:Date.now()+360000});
  const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)];
  const host=()=>$('#ui > :is([data-scroll],.walk-card,.panel,.orb-pop,.pet-folio,.jr-welcome)');
  const rect=el=>el.getBoundingClientRect();
  const visible=el=>el.offsetHeight&&getComputedStyle(el).visibility==='visible'&&+getComputedStyle(el).opacity>0;
  const overlap=(a,b)=>a.right>b.left+.6&&a.left<b.right-.6&&a.bottom>b.top+.6&&a.top<b.bottom-.6;
  const wait=()=>new Promise(done=>setTimeout(done,25));
  let name,remove=[],expected=[];
  const check=(v,why)=>{if(!v)throw Error([innerWidth,innerHeight,name,why].join('/'));};
  const clear=()=>{for(const undo of remove)undo();remove=[];expected=[];};
  function close(){
    clear();P.hud.close();P.journal.dismiss();P.ui.closeAll();
    if(P.firstWalk.active()){P.firstWalk.read().on=false;P.firstWalk.clear();}
    if(D.mapState())D.mapToggle();
    g.clearRect(0,0,innerWidth,innerHeight);
  }
  function add(n=2){
    const timer=window.setTimeout,delays=[];
    try{
      window.setTimeout=(fn,ms,...a)=>{delays.push(ms);return timer(fn,ms,...a);};
      for(const t of ['该喝水啦～','起来站一站，伸个懒腰～','专注结束！休息一下～','去书店，替小朋友带回一本植物图鉴','记得打开窗户'].slice(0,n)){
        expected.push(t);remove.push(P.ui.toast(t,'remind',true));
      }
    }finally{window.setTimeout=timer;}
    for(const ms of [9000,9340])check(delays.filter(m=>m===ms).length===n,'提醒时长变化 '+delays);
  }
  function open(kind,before=0){
    close();name=kind;
    if(before)add(before);
    const f=I.fpState();
    function beside(site){Object.assign(f.q,{u:site.u,v:site.v,z:site.z});}
    switch(kind){
      case 'herb':P.HERBARIUM.page(1,()=>{});break;
      case 'profile':P.ui.petPanel(P.F.main());break;
      case 'adopt':P.ui.adopt();break;
      case 'coffee':P.COFFEE_UI.open({canUse:()=>true,begin(){},go(){},carry(){},sip(){}});break;
      case 'route':I.gatePop();break;
      case 'journal':P.journal.open('travel');break;
      case 'album':P.journal.open('album');break;
      case 'metro':beside(P.METRO3D.find(7400));P.METRO.open(7400,()=>{});break;
      case 'harbor':beside(P.METRO3D.find(7420));P.HARBOR.open(7420,()=>{});break;
      case 'letter':{
        const yard=P.QUARTER.find('potter');beside(yard);P.VILLAGE_BOOK.open(yard,()=>{});break;
      }
      case 'desk':P.DESK_LEAF.open(f.p,f);break;
      case 'workshop':D.workshop();break;
      case 'souvenir':P.SOUVENIR.open('forest');break;
      case 'supply':P.econ.openPanel('gh');break;
      case 'walk':P.firstWalk.resume();break;
      case 'map':D.mapToggle();break;
      default:throw Error(kind);
    }
    if(kind!=='map')check(host(),'页面未打开');
    for(const el of all('#ui>*'))for(const a of el.getAnimations())a.finish();
  }
  function inspectTips(blockers=[],blocked='压到纸页 '){
    const H=P.safeB(),W=innerWidth;
    const tips=all('#ui>.toast').filter(visible),rects=tips.map(rect);
    const contents=tips.map(t=>t.textContent);
    check(expected.every(t=>contents.includes(t)),'漏掉提醒 '+contents);
    for(const [i,b]of rects.entries()){
      check(b.left>=0&&b.right<=W+1&&b.top>=0&&b.bottom<=H+.8,'提醒越界 '+JSON.stringify(b));
      check(!blockers.some(p=>overlap(b,p)),blocked+JSON.stringify([b,...blockers]));
      check(!rects.slice(i+1).some(o=>overlap(b,o)),'压到另一条提醒');
      check(getComputedStyle(tips[i]).pointerEvents==='none','提醒抢点击');
      check(tips[i].scrollWidth<=tips[i].clientWidth+1,'提醒文字溢出');
    }
    return rects;
  }
  function inspect(){
    const el=host(),r=rect(el),H=P.safeB(),W=innerWidth;
    const blockers=[r,...all('.scrollwork>svg').map(rect)];
    const rects=inspectTips(blockers);
    if(el.matches('.herb-page,.pet-folio')&&(innerHeight<=520||W<=530))check(!all('#ui>.fpbar,#ui>.petbar,#ui>.fphot').some(visible),'悬浮条在卷端后露出');
    const hits=[...el.querySelectorAll('button,input,textarea,select')].filter(visible).filter(b=>{
      const p=rect(b),x=p.left+p.width*.5,y=p.top+p.height*.5;
      return x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom&&b.contains(document.elementFromPoint(x,y));
    });
    check(hits.length,'可见按钮全部丢失');
    return {w:W,h:innerHeight,name,scale:+getComputedStyle(el).scale||1,tips:rects.length,hits:hits.length};
  }
  async function exercise(kind){
    open(kind,2);await document.fonts.ready;await wait();
    const row=inspect();
    clear();await wait();
    const el=host(),start=rect(el);
    const justInfo=P.ui.toast('已把种苗放进花篮。',2.5,true);await wait();inspect();justInfo();
    add(4);await wait();
    const many=inspect();row.crowded=many.scale;
    clear();await wait();const end=rect(el);
    check(Math.hypot(start.left-end.left,start.top-end.top,start.width-end.width,start.height-end.height)<.6,'还原后纸面漂移');
    check(!el.hasAttribute('data-notice-fit'),'纸面缩放残留');add(2);await wait();inspect();
    return row;
  }
  const canvas=document.getElementById('stage'),g=canvas.getContext('2d');
  function draw(){
    const w=innerWidth,h=P.safeB();
    g.clearRect(0,0,w,h);D.mapRender(g,w,h);
    return D.mapState();
  }
  async function map(){
    open('map');await wait();
    const original=draw().frame.join('/');
    function press(k){
      const b=D.mapState().controls.find(b=>b[4]===k);
      if(!b&&k==='list')return;
      check(b,'缺少地图按钮 '+k);D.mapClick(b[0]+b[2]/2,b[1]+b[3]/2);draw();
    }
    for(const count of [2,4,0]){
      if(!D.mapState())D.mapToggle();
      clear();add(count);await wait();
      const m=draw(),[x,y,w,h]=m.frame;
      for(const t of all('.toast.remind'))check(!overlap(rect(t),{left:x,top:y,right:x+w,bottom:y+h}),'地图被压');
      if(!count)check(m.frame.join('/')===original,'地图还原失败');
      press('in');check(m.z>1,'放大失败');press('home');check(m.z===1,'复位失败');
      canvas.dispatchEvent(new WheelEvent('wheel',{deltaY:-75,clientX:m.r.x+m.r.w*.55,clientY:m.r.y+m.r.h*.5,bubbles:true,cancelable:true}));
      draw();check(m.z>1,'滚轮放大失败');press('home');check(m.z===1,'滚轮放大后复位失败');
      press('list');const {x:a,y:b,p}=m.links[0];
      D.mapClick(a+9,b+9);check(!D.mapState()&&I.fpState().mapGoal?.address===p.address,'走错商铺');
      I.fpState().mapGoal=null;
    }
  }
  async function actual(){
    open('herb');
    const s=G.save.settings,d=new Date(),time=[d.getHours(),d.getMinutes()].map(n=>String(n).padStart(2,'0')).join(':');
    s.quiet=true;Object.assign(s.rem,{water:1,stretch:1,list:[{on:true,time,text:'该出发了'}]});
    P.F.lastWater=P.F.lastStretch=Date.now()-120000;
    G.user.lastActive=Date.now();P.F.pomo={phase:'focus',end:Date.now()-5};P.F.second();
    const tips=all('.toast.remind');
    check(tips.length===4,'喝水、伸展、日程和专注未同时提醒');
    expected=tips.map(t=>t.textContent);P.F.second();check(all('.toast.remind').length===4,'同分钟重复');
    const events=tips.filter(t=>!t.dataset.routine);
    check(events.length===2,'日程或专注误被标为通用提醒');
    // 模拟睡眠恢复，时间到了而旧淡出回调尚未派发。两项日程不能在刷新饮水时丢失。
    P.F.lastWater=P.F.lastStretch=Date.now()-120000;P.F.second();
    const wake=all('.toast.remind');
    check(wake.length===4&&events.every(t=>t.isConnected)&&tips.filter(t=>t.dataset.routine).every(t=>!t.isConnected),'唤醒重复或误吞日程');
    expected=wake.map(t=>t.textContent);
    // 卷端用 MutationObserver 在浏览器绘制前跟随纸面。
    await wait();inspect();return expected;
  }
  // 四条通知在桌面、低位小窗和球的上下位置间往返时保留同一节点和剩余时长。
  let timers=[];
  async function view(key){
    const s=G.save.settings;
    name=key;
    if(key==='full'){
      close();P.onboard?.hide();P.modes.hideBar();
      Object.assign(s,{quiet:true,autoQuiet:false,fpFull:true,planetBox:{cx:.5,cy:.87,size:156},fpBox:{cx:.5,cy:.87,size:240}});
      if(!G.isle){P.setView('isle');I.sync();I.fpStart();}
      I.crystalView(false);add(4);
      timers=all('#ui>.toast.remind').map(t=>[t,t.hideTimer,t.popTimer]);
    }else if(key==='world'){s.fpFull=false;I.frameChange();}
    else if(key==='planet'){I.crystalView(true);}
    else if(key==='move'){s.planetBox.cy=.08;I.frameChange();}
    else if(key==='fold'){P.JOURNEY.fold();}
    else if(key==='work'){
      clear();s.quiet=false;s.autoQuiet=true;Object.assign(G.user,{typing:true,typingSince:Date.now()-4400});
      P.F.syncQuiet();check(P.F.working()&&P.F.hushed(),'未进入自动工作模式');
      P.ui.toast('临时的闲聊');check(!all('#ui>.toast.info').length,'工作模式有闲聊');
      add(4);
    }
    await document.fonts.ready;await wait();
    if(key!=='work'){
      check(timers.length===4&&timers.every(([t,a,b])=>t.isConnected&&a===t.hideTimer&&b===t.popTimer),'切换窗口重置提醒或计时器');
    }
    const frame=$('.world-frame'),desktop=key==='fold'||key==='work';
    check(desktop?!frame&&!G.isle:frame?.dataset.view===(key==='move'?'planet':key),'窗口错误');
    const controls=all('.world-frame [data-pw],.fpbar button,.petbar,.hoverbar,.walk-card')
      .filter(t=>t.offsetHeight&&getComputedStyle(t).visibility==='visible');
    const boxes=inspectTips(controls.map(rect),'遮住控件 ');
    check(boxes.length===4,'提醒数量变化');
    for(const el of all('#ui>.toast.remind')){
      const style=getComputedStyle(el);
      check(parseFloat(style.fontSize)>=12,'字号过小');
      check(style.backgroundImage!=='none'||style.backgroundColor!=='rgba(0, 0, 0, 0)','提醒没有底色');
      if(desktop)check(el.querySelector('svg')&&el.dataset.layer==='2d','收回未恢复桌面提醒');
    }
    return {key,width:innerWidth,height:innerHeight,safe:P.safeB(),controls:controls.length,
      tips:boxes.map(r=>[r.left,r.top,r.right,r.bottom])};
  }
  function hover(){
    clear();
    const p=P.F.main();
    p.interrupt(true);
    Object.assign(p,{x:innerWidth/2,y:P.safeB()*.63,action:'idle',held:false,airborne:false,inDoor:false,
      inDen:false,isleHide:false,outing:null,peek:false,sleeping:false,bubble:null});
    p.run('idle',P.ACTIONS.idle);add(5);document.activeElement?.blur();
  }
  function littleCard(open){
    const bar=$('.petbar'),dial=$('[data-pw=orbit]');
    if(open){
      const target=bar.querySelector('header button');
      target.focus({preventScroll:true});
      target.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true,isComposing:true}));
    }
    check(bar.classList.contains('is-open')===open,'近况展开状态异常');
    const controls=all('.world-frame [data-pw],.fpbar').filter(visible).map(rect);
    check(!controls.some(b=>overlap(rect(bar),b)),'近况与视角或快捷按钮相交');
    check(visible(dial)||open&&overlap(rect(bar),rect(dial)),'视角按钮未恢复');
    const hit=el=>{
      const r=rect(el);check(r.width>=24&&r.height>=24,'按钮热点不足');
      for(const [u,v] of [[.5,.5],[.21,.35],[.79,.65]]){
        check(el.contains(document.elementFromPoint(r.x+r.width*u,r.y+r.height*v)),'近况或视角按钮未能点击');
      }
    };
    for(const el of all('.petbar button').filter(visible))hit(el);
    if(visible(dial))hit(dial);
    inspectTips([...controls,rect(bar)],'挡住近况或视角按钮 ');
    return {open,size:bar.dataset.size,dial:visible(dial),width:innerWidth,safe:P.safeB()};
  }
  window.testNotice={exercise,add,open,clear,close,inspect,map,draw,actual,view,inspectTips,hover,littleCard};
}
runPlaytest(async page=>{
  const report={panels:[],map:0};
  const photo=async name=>{if(out)await page.screenshot({path:path.join(out,name+'.png')});};
  const edges=process.argv.includes('--edges'),quick=process.argv.includes('--quick');
  if(!edges){
  await page.evaluate(desktop);await photo('350-desktop');
  for(const key of ['adopt','petPanel','diaryPanel']){
    await page.evaluate(async k=>{
      PP.journal.dismiss();PP.ui.closeAll();
      if(k==='adopt')PP.ui.adopt();else PP.ui[k](PP.F.main());
      await deskCheck();
    },key);
    await photo('350-'+key);
  }
  await page.reload();await page.waitForFunction(()=>PP.started,null,{polling:35});
  await page.evaluate(init);
  const sizes=quick?[[1366,768],[350,342]]:[[350,342],[472,390],[685,472],[940,688],[1366,768]];
  for(const [width,height]of sizes){
    await page.setViewportSize({width,height});
    await page.waitForFunction(()=>PP.G.W===innerWidth&&PP.G.H===innerHeight,null,{polling:35});
    const books=quick?['supply','herb','profile','walk']:['herb','coffee','route','journal','album','metro','harbor','letter','desk','workshop','souvenir','supply','walk','profile','adopt'];
    for(const name of books){
      report.panels.push(await page.evaluate(k=>testNotice.exercise(k),name));
      if(width===350||width===940&&['herb','coffee','metro','journal','profile'].includes(name))await photo(width+'-isle-'+name);
    }
    await page.evaluate(()=>testNotice.map());report.map+=3;
  }
  // 实际按下关闭按钮后收到提醒，在松开之前不允许按钮位移。
  await page.setViewportSize({width:350,height:342});
  await page.waitForFunction(()=>PP.G.W===innerWidth&&PP.G.H===innerHeight,null,{polling:35});
  await page.evaluate(()=>testNotice.open('herb'));
  const close=page.locator('.herb-page .bar button.x'),b=await close.boundingBox();
  await page.mouse.move(b.x+b.width/2,b.y+b.height/2);await page.mouse.down();
  const pressed=await close.boundingBox(); // 游戏已有按下按钮时下沉 2px 的动效
  await page.evaluate(()=>testNotice.add(2));await page.waitForTimeout(42);
  assert.deepEqual(await close.boundingBox(),pressed);await page.mouse.up();assert.equal(await close.count(),0);
  await page.evaluate(()=>testNotice.open('map'));await page.waitForTimeout(40);
  const before=await page.evaluate(()=>testNotice.draw().frame);
  await page.evaluate(()=>{window.dispatchEvent(new PointerEvent('pointerdown',{buttons:1}));testNotice.add(2);});
  await page.waitForTimeout(42);assert.deepEqual(await page.evaluate(()=>testNotice.draw().frame),before);
  await page.evaluate(()=>window.dispatchEvent(new PointerEvent('pointerup')));await page.waitForTimeout(42);
  const withAlerts=await page.evaluate(()=>testNotice.draw().frame);
  assert.notDeepEqual(withAlerts,before);await photo('350-map');
  await page.evaluate(()=>{window.dispatchEvent(new PointerEvent('pointerdown',{buttons:1}));testNotice.clear();});
  await page.waitForTimeout(42);assert.deepEqual(await page.evaluate(()=>testNotice.draw().frame),withAlerts);
  await page.evaluate(()=>window.dispatchEvent(new PointerEvent('pointerup')));await page.waitForTimeout(42);
  assert.deepEqual(await page.evaluate(()=>testNotice.draw().frame),before);
  await page.evaluate(()=>testNotice.open('journal',5));await page.waitForTimeout(50);
  report.five=await page.evaluate(()=>testNotice.inspect());assert.equal(report.five.tips,5);await photo('350-five');
  report.resizes=[];report.resizeStart=[];
  for(const name of ['route','coffee']){
    await page.evaluate(k=>testNotice.open(k,4),name);
    for(const [width,height]of [[472,390],[685,472],[1024,410],[350,342]]){
      await page.setViewportSize({width,height});
      await page.waitForFunction(()=>PP.G.W===innerWidth&&PP.G.H===innerHeight,null,{polling:35});
      // 先验画布改好时的真实坐标，再保留原来 80 毫秒后的整页检查。不能靠多等一个计时器掩盖尺寸错误。
      report.resizeStart.push(await page.evaluate(()=>{
        const tips=testNotice.inspectTips();
        return {w:innerWidth,h:innerHeight,safe:PP.safeB(),bottom:Math.max(...tips.map(r=>r.bottom))};
      }));
      await page.waitForTimeout(80);
      report.resizes.push(await page.evaluate(()=>testNotice.inspect()));
      if(name==='route'){
        const box=await page.locator('.routebook').boundingBox();
        assert(Math.abs(box.x+box.width*.5-width*.5)<=1,'旅行卷缩放后没有居中');
      }
    }
  }
  // 真实拖动。收拢期间切换成手动定位，标题栏必须跟着光标，不能跳到卷端以外。
  report.drags=[];
  for(const kind of ['herb','profile','adopt']){
    await page.evaluate(k=>testNotice.open(k,4),kind);await page.waitForTimeout(60);
    const bar=page.locator('#ui > .panel > .bar'),start=await bar.boundingBox();
    const x=start.x+start.width*.3,y=start.y+start.height*.5;
    await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x+6,y+6,{steps:3});
    const held=await bar.boundingBox();
    assert(Math.abs(held.x-start.x-6)<2&&Math.abs(held.y-start.y)<=7,'标题栏跳动 '+kind);
    assert(await page.evaluate(()=>PP.G.uiDrag));await page.evaluate(()=>testNotice.inspect());
    if(kind==='profile'){
      await page.evaluate(()=>window.dispatchEvent(new Event('blur')));
      assert.equal(await page.evaluate(()=>PP.G.uiDrag),false);
    }
    await page.mouse.up();await page.waitForTimeout(60);
    assert.equal(await page.evaluate(()=>PP.G.uiDrag),false);
    await page.evaluate(()=>testNotice.inspect());
    for(const [width,height]of [[685,472],[350,342]]){
      await page.setViewportSize({width,height});
      await page.waitForFunction(()=>PP.G.W===innerWidth&&PP.G.H===innerHeight,null,{polling:35});
      await page.waitForTimeout(80);await page.evaluate(()=>testNotice.inspect());
    }
    await page.evaluate(()=>testNotice.clear());await page.waitForTimeout(60);
    const end=await bar.boundingBox();assert(end.x>=0&&end.y>=0&&end.x+end.width<=351,'拖动后标题栏越界 '+kind);
    report.drags.push({kind,start,held,end});
    await bar.locator('button.x:not(.mn)').click({timeout:2400});assert.equal(await bar.count(),0);
  }
  report.actual=await page.evaluate(()=>testNotice.actual());await photo('350-same-second');
  if(!quick){
    await page.waitForTimeout(6700);
    const sheet=page.locator('.herb-page'),box=await sheet.boundingBox();
    assert.equal(await page.locator('.toast.remind').count(),4);
    await page.evaluate(()=>window.dispatchEvent(new PointerEvent('pointerdown',{buttons:1})));
    await page.waitForFunction(()=>!document.querySelector('.toast.remind'),null,{polling:60,timeout:4500});
    assert.deepEqual(await sheet.boundingBox(),box);
    await page.evaluate(()=>window.dispatchEvent(new PointerEvent('pointerup')));await page.waitForTimeout(50);
    assert.equal(await page.locator('[data-notice-fit]').count(),0);
    report.expiredWhilePressed=true;
  }
  await page.reload();await page.waitForFunction(()=>PP.started,null,{polling:35});
  }
  await page.evaluate(init);report.views=[];report.cards=[];report.hover=[];
  const windows=edges?[[288,230],[240,240],[240,284],[302,244],[316,237]]:quick?[[350,342],[1024,410]]:[[350,342],[685,472],[1024,410],[288,230],[240,240],[240,284],[1366,768]];
  for(const [width,height]of windows){
    await page.setViewportSize({width,height});
    await page.waitForFunction(()=>PP.G.W===innerWidth&&PP.G.H===innerHeight,null,{polling:35});
    for(const key of ['full','world','planet','move','fold','work']){
      try{
        report.views.push(await page.evaluate(k=>testNotice.view(k),key));
      }catch(e){
        await photo(width+'-blocked-'+key);
        const shape=await page.evaluate(()=>[...document.querySelectorAll('#ui>.toast,.world-frame [data-pw],.petbar,.fpbar')].map(t=>{
          const {x,y,width,height}=t.getBoundingClientRect(),s=getComputedStyle(t);
          return [t.dataset.pw||t.className,x,y,width,height,s.opacity,s.visibility,t.style.getPropertyValue('--notice-w')];
        }));
        if(out)fs.writeFileSync(path.join(out,'blocked.json'),JSON.stringify(shape,null,2));
        throw e;
      }
      if(width===350||width===288)await photo(width+'-window-'+key);
      if(width<=288&&(key==='full'||key==='world')){
        const check=async open=>{
          try{report.cards.push(await page.evaluate(v=>testNotice.littleCard(v),open));}
          catch(e){await photo(width+'x'+height+'-blocked-'+key+(open?'-open':''));throw e;}
        };
        await check(false);
        await page.locator('.petcard-emblem').click();await check(true);
        await photo(width+'x'+height+'-brief-'+key);
        await page.locator('.petbar header button').click();await check(false);
      }
      if(key==='work'&&(width===350||width===288)){
        await page.evaluate(()=>testNotice.hover());await page.keyboard.press('Tab');
        await page.locator('.hoverbar.in').waitFor({state:'visible',timeout:2200});
        const count=await page.evaluate(()=>testNotice.inspectTips([document.querySelector('.hoverbar').getBoundingClientRect()],'挡住陪伴条 ').length);
        assert.equal(count,5);report.hover.push({width,count});await photo(width+'-hover');
        await page.keyboard.press('Escape');
      }
    }
  }
  if(out)fs.writeFileSync(path.join(out,'toast-layout.json'),JSON.stringify(report,null,2));
  return {layouts:report.panels.length,map:report.map,views:report.views.length,actual:report.actual,buttons:report.panels.reduce((sum,p)=>sum+p.hits,0)};
},{nativeGPU:false,viewport:{width:350,height:342},async setup(page){
  await page.route(/^https?:/,r=>r.abort());
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.addInitScript(()=>{
    const frame=window.requestAnimationFrame;
    window.requestAnimationFrame=fn=>{
      if(fn.name!=='loop')return frame(fn);
      window.gameFrame=fn;return 0;
    };
  });
}}).catch(e=>{console.error(e);process.exitCode=1;});
