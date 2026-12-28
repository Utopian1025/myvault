// 快速连点地图目录。在两次真实鼠标点击之间暂停绘制，模拟下一帧尚未提交的窗口。
'use strict';
const {runPlaytest}=require('./playtest-browser.cjs');
const assert=require('node:assert/strict');
async function run(page){
  await page.evaluate(()=>{
    const I=PP.isle;
    if(!PP.g3.init())throw Error('WebGL2 不可用');
    Object.assign(PP.G.save.settings,{fpMouse:false,fpFull:true,fpDist:0,fpAdaptive:false});
    PP.setView('isle');I.sync();I.fpStart();I.travel('metro');
  });
  await page.waitForFunction(()=>PP.isle.dest()==='metro'&&PP.isle.fpDebug.warmSt().vox);
  await page.keyboard.press('m');
  await page.waitForFunction(()=>PP.isle.fpDebug.mapState()?.links?.length);
  // 商街页只有七项。漫游分册有两页以上，使用真实页签切换，首屏仍需显示商街。
  const walk=await page.evaluate(()=>{
    const m=PP.isle.fpDebug.mapState(),s=m.controls.find(x=>x[4]==='shelf:walk');
    if(!s||m.shelf&&m.shelf!=='fair'||!m.links.some(l=>l.p.address?.pk))throw Error('首屏没有港镇目录');
    return [s[0]+s[2]*.5,s[1]+s[3]*.5];
  });
  await page.mouse.click(...walk);
  await page.waitForFunction(()=>{const m=PP.isle.fpDebug.mapState();return m?.shelf==='walk'&&m.links?.length>0;});
  const controls=await page.evaluate(async()=>{
    const raf=window.requestAnimationFrame.bind(window),pending=[];
    window.requestAnimationFrame=fn=>pending.push(fn);
    await new Promise(resolve=>raf(resolve));
    window.redraw=()=>{window.requestAnimationFrame=raf;pending.forEach(fn=>raf(fn));};
    const m=PP.isle.fpDebug.mapState(),p=m.links[0],c=m.controls.find(x=>x[4]==='next');
    if(!(m.pages>1)||!c||!p||m.page!==0)throw Error('首屏没有可翻页目录');
    return {next:[c[0]+c[2]/2,c[1]+c[3]/2],old:[p.x+p.w/2,p.y+p.h/2],oldName:p.p.t};
  });
  await page.mouse.click(...controls.next);
  await page.mouse.click(...controls.old);
  const mid=await page.evaluate(()=>{
    const I=PP.isle,m=I.fpDebug.mapState(),f=I.fpState();
    const s={page:m?.page,links:m?.links?.length,walking:!!(f.mapGoal||f.auto)};
    window.redraw();return s;
  });
  assert.deepEqual(mid,{page:1,links:0,walking:false},'新页未完成时点击了旧页目标');
  await page.waitForFunction(()=>PP.isle.fpDebug.mapState()?.links?.length);
  // 港镇地址和当班居民会改变回程门排在哪一页。验证新一页能用，再翻到导航入口。
  const pages=await page.evaluate(()=>{
    const m=PP.isle.fpDebug.mapState();
    if(m.page!==1||!m.links.length)throw Error('页码跳动或空页');
    return m.pages;
  });
  for(let turn=0;turn<pages;turn++){
    const ctl=await page.evaluate(()=>{
      const m=PP.isle.fpDebug.mapState();
      if(m.links.some(x=>x.p.kind==='gate'))return null;
      const c=m.controls.find(x=>x[4]==='next');
      return {x:c[0]+c[2]/2,y:c[1]+c[3]/2,page:(m.page+1)%m.pages};
    });
    if(!ctl)break;
    await page.mouse.click(ctl.x,ctl.y);
    await page.waitForFunction(p=>{const m=PP.isle.fpDebug.mapState();return m?.page===p&&m.links?.length;},ctl.page);
  }
  const gate=await page.evaluate(()=>{
    const m=PP.isle.fpDebug.mapState(),p=m.links.find(x=>x.p.kind==='gate');
    if(!p)throw Error('漫游目录没有回程门');
    return [p.x+p.w/2,p.y+p.h/2];
  });
  await page.mouse.click(...gate);
  await page.waitForFunction(()=>{const I=PP.isle,f=I.fpState();return !I.fpDebug.mapState()&&!!(f.mapGoal||f.auto?.address?.gate);});
  return {controls,mid,gate};
}
runPlaytest(run,{viewport:{width:1280,height:720}}).catch(err=>{console.error(err);process.exitCode=1;});
