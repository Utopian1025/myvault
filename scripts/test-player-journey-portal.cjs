// 从空白桌面按 Tab 展开 → 旅行 → 走到门前。按 E 推门，按住 W 跨过，再转身回头。
// node scripts/test-player-journey-portal.cjs <证据目录> [forest|sea|...] [--follow]
// 不改状态、不预热、不关闭游戏时钟。只读取游戏的公开位置与门槛坐标作判据。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const out=process.argv[2],route=process.argv[3]||'forest',follow=process.argv.includes('--follow');
const native=process.env.DESKTOPIA_GPU==='1';
const viewport={width:1136,height:720},movie=path.join(out,'walk');
const report={route,follow,viewport,steps:[],keys:[],frames:[],errors:[]};
fs.mkdirSync(movie,{recursive:true});
const save=()=>fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));
async function play(page){
  const js=(fn,arg)=>page.evaluate(fn,arg),wait=ms=>page.waitForTimeout(ms);
  const key=async k=>{report.keys.push(k);await page.keyboard.press(k);};
  const center=()=>page.mouse.move(viewport.width/2,viewport.height/2);
  const click=s=>page.locator(s).first().click();
  const until=(fn,timeout=12000,arg)=>page.waitForFunction(fn,arg,{polling:40,timeout});
  const state=()=>js(()=>{
    const I=PP.isle,D=I.fpDebug,f=I.fpState(),id=I.dest(),s=PP.G.save.settings;
    if(!f)return {at:'桌面',t:Date.now()};
    const p=D.portalFrame(id),q=f.q,local=D.portalLocal(q,p),v=D.portalStatus();
    const target=Math.atan2(p.v-q.v,p.u-q.u),da=target-f.yaw;
    return {t:Date.now(),at:id||'castle',q,yaw:f.yaw,pitch:f.pitch,goal:!!f.mapGoal,auto:!!f.auto,fade:f.fade,keys:[...f.keys],
      range:Math.hypot(q.u-p.u,q.v-p.v),...local,turn:Math.atan2(Math.sin(da),Math.cos(da)),
      camera:s.worldHigh?'俯瞰':s.fpDist?'跟随':'眼前',ready:v.ready,worker:v.background,error:v.error,fallback:v.fallback,
      target:typeof f.aim?.k==='string'?f.aim.k:null};
  });
  const snap=async(id,ms=0)=>{
    if(ms)await wait(ms);
    const s={id,...await state()};
    report.steps.push(s);save();
    await page.screenshot({path:path.join(out,id+'.png'),timeout:25000});
    return s;
  };
  const held=async(k,fn)=>{
    report.keys.push('+'+k);await page.keyboard.down(k);
    try{await fn();}finally{report.keys.push('-'+k);await page.keyboard.up(k);}
  };
  // 直接留存浏览器合成帧的时间戳，不做插帧或后期美化。
  const cdp=await page.context().newCDPSession(page);
  let segment;
  cdp.on('Page.screencastFrame',frame=>{
    cdp.send('Page.screencastFrameAck',{sessionId:frame.sessionId}).catch(()=>{});
    if(!segment)return;
    const label=segment+'-'+String(report.frames.length).padStart(4,'0')+'.jpg';
    report.frames.push({segment,file:label,t:Math.round(frame.metadata.timestamp*1000)});
    fs.writeFileSync(path.join(movie,label),Buffer.from(frame.data,'base64'));
  });
  const record=async(id,action)=>{
    segment=id;
    await cdp.send('Page.startScreencast',{format:'jpeg',quality:89,maxWidth:viewport.width,maxHeight:viewport.height,everyNthFrame:1});
    try{await action();}finally{
      await cdp.send('Page.stopScreencast');segment=null;save();
    }
  };
  async function face(){
    for(let i=0;i<4;i++){
      const delta=(await state()).turn;
      if(Math.abs(delta)<.062)break;
      const sign=Math.sign(delta);
      await held(sign>0?'ArrowRight':'ArrowLeft',()=>until(sign=>{
        const I=PP.isle,p=I.fpDebug.portalFrame(I.dest()),f=I.fpState(),q=f.q,da=Math.atan2(p.v-q.v,p.u-q.u)-f.yaw;
        const rem=sign*Math.atan2(Math.sin(da),Math.cos(da));
        return rem<.084&&rem>-.5;
      },6200,sign));
    }
  }
  async function crossing(id,arrival){
    const leaving=await state();
    assert.ok(leaving.range<3.95&&Math.abs(leaving.turn)<.24,'离门太远或没有朝着门');
    await record(id,async()=>{
      await key('e');await wait(480);
      await snap(id+'-01-push');
      await until(()=>PP.isle.fpDebug.portalStatus().ready,58000);
      await snap(id+'-02-across',950);
      await wait(590);
      await held('w',async()=>{
        await until(dest=>(PP.isle.dest()||'castle')===dest,8100,arrival);
        await until(()=>{
          const I=PP.isle,p=I.fpDebug.portalFrame(I.dest());
          return I.fpDebug.portalLocal(I.fpState().q,p).depth< -2.72;
        },3300);
      });
      await snap(id+'-03-arrive',220);
    });
    const reached=await state();
    assert.equal(reached.at,arrival);
    assert.ok(reached.depth< -2.5&&!reached.fade,'同一按键连续越过门槛');
  }
  try{
    await page.goto(pathToFileURL(path.resolve(__dirname,'../renderer/index.html')).href);
    await until(()=>window.PP?.started&&PP.mainPet?.()&&!PP.mainPet().inDoor&&!PP.mainPet().doorBusy?.(),39000);
    await key('Tab');await wait(330);
    await click('.hoverbar [data-h=expand]');
    await until(()=>!!PP.isle.fpState()?.q,99000);
    await center();await snap('01-arrive',1020);
    await key('g');await page.locator('.routebook').waitFor();
    for(const group of await page.locator('.routebook [data-group]').all()){
      if(await page.locator('.routebook [data-dest="'+route+'"]').isVisible())break;
      await group.click();
    }
    await click('.routebook [data-dest="'+route+'"]');
    await snap('02-book',550);
    await click('.routebook [data-cmd=choose]');await center();
    for(let i=0;i<140;i++){
      const s=await state();
      if(i>1&&s.range<3.72&&!s.goal&&!s.auto)break;
      if(i%4===0||s.range<12)await snap('03-walk-'+String(i).padStart(3,'0'));
      await wait(220);
      if(i>15&&!s.goal&&!s.auto&&s.range>=3.72)throw Error('走到门前引导中断 '+s.range.toFixed(2));
    }
    const door=await snap('04-door',700);
    assert.equal(door.at,'castle');
    assert.ok(door.depth<-.5&&Math.abs(door.side)<.72,'在城堡门正前方');
    await key('v');await snap('05-eyes',550);
    await key('v');await snap('06-above',650);
    await key('v');await snap('07-behind',590);
    if(!follow)await key('v');
    await snap('08-ready',465);
    await crossing('09-depart',route);
    await face();
    await snap('10-back',750);
    await crossing('11-return','castle');
    await face();await snap('12-back',695);
    assert.ok(report.frames.some(a=>a.segment==='09-depart')&&report.frames.some(a=>a.segment==='11-return'),'双向连续帧');
    assert.equal(report.errors.length,0,report.errors.join('\n'));
    report.passed=true;
    console.log(JSON.stringify({steps:report.steps.length,frames:report.frames.length,dest:route,follow}));
  }catch(e){await snap('error').catch(()=>{});throw e;}
  finally{await cdp.detach().catch(()=>{});}
}
async function run(){
  const browser=await chromium.launch({headless:true,executablePath:process.env.BROWSER_PATH||undefined,
    args:['--disable-background-networking',...(native?[]:['--use-angle=swiftshader','--enable-unsafe-swiftshader'])],
    ignoreDefaultArgs:['--hide-scrollbars',...(native?['--enable-unsafe-swiftshader']:[])]});
  try{
    const page=await browser.newPage({viewport});
    page.setDefaultTimeout(7500);
    await page.route(/^https?:/,r=>r.abort());
    page.on('pageerror',e=>report.errors.push(e.stack||e.message));
    page.on('console',m=>{if(m.type()==='error')report.errors.push(m.text());});
    await play(page);
  }finally{await browser.close();}
}
run().catch(e=>{report.passed=false;report.errors.push(e.stack||e.message);process.exitCode=1;console.error(e);}).finally(save);
