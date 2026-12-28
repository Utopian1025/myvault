// 真实浏览器窗口里的桌面伙伴。合成测试档和测试按键，不连接 Electron 或桌面事件源。
'use strict';
const assert=require('node:assert/strict');
const path=require('node:path'), fs=require('node:fs');
const {runPlaytest}=require('./playtest-browser.cjs');
const out=path.resolve(process.argv[2]||'../Desktopia-evidence/B8pixel-stage');
fs.mkdirSync(out,{recursive:true});
const report={rings:[],scenes:[]};
const save=()=>fs.writeFileSync(path.join(out,'stage.json'),JSON.stringify(report,null,2));

async function play(page) {
  await page.bringToFront();
  await page.evaluate(()=>{
    if(window.petAPI) throw Error('请用浏览器隔离档');
    const {G,F}=PP,s=G.save.settings;
    PP.ui.closeAll();
    Object.assign(s,{isle:false,taskbar:false,autoQuiet:false,sound:false,quiet:false,sceneHidden:false,sceneZ:1.35});
    PP.setMode('mini',true);
    const p=PP.mainPet();
    const init=(species,size)=>{
      p.interrupt(true);
      Object.assign(p.d,{name:PP.SPECIES[species].name,species,coat:PP.SPECIES[species].coats[0],note:'记得浇水',outfit:null});
      Object.assign(p,{x:G.W-140,y:G.ground,blinkT:12,blinking:0,t:.32,look:[0,0],eyes:'open',facing:1,
        mouth:'w',anim:'idle',held:false,airborne:false,inDoor:false,inDen:false,outing:null,isleHide:false,expr:null,
        target:null,surf:null,wade:0,carry:null,sleeping:false,peek:false,bubble:null,petting:0});
      s.size=size; s.names='always';
      p.run('idle',PP.ACTIONS.idle);
      F.pomo={phase:'focus',start:Date.now(),end:Date.now()+730000};
      PP.debug.render();
      return p.headPos.map(Math.round);
    };
    window.test2D={G,F,s,p,init};
  });
  const shot=async(name,full=false)=>{
    await page.screenshot({path:path.join(out,name+'.png'),...(full?{}:{clip:{x:640,y:270,width:480,height:450}})});
  };
  for (const [sp,size] of [['arctichare',1],['shark',2],['yak',3],['albatross',4]]) {
    await page.mouse.move(35,35);
    await page.evaluate(()=>PP.debug.render());
    await page.waitForTimeout(480);
    await page.evaluate(()=>PP.debug.render());
    const [x,y]=await page.evaluate(([sp,size])=>test2D.init(sp,size),[sp,size]);
    await page.mouse.move(x,y);
    await page.evaluate(()=>PP.debug.render());
    await page.waitForTimeout(310);
    await page.evaluate(()=>PP.debug.render());
    await page.waitForTimeout(450);
    await page.keyboard.press('v');
    const row=await page.evaluate(()=>{
      const {G,F,p}=test2D;
      PP.debug.render();
      const c=document.createElement('canvas'); c.width=G.W;c.height=G.H;
      const ctx=c.getContext('2d',{willReadFrequently:true});
      F.render(ctx);p.renderOverlay(ctx);
      const buttons=[...document.querySelectorAll('.hoverbar.jy-pair button')];
      let overlap=0;
      for (const el of buttons) {
        const r=el.getBoundingClientRect();
        const pixels=ctx.getImageData(Math.floor(r.left),Math.floor(r.top),Math.ceil(r.width),Math.ceil(r.height)).data;
        for(let k=3;k<pixels.length;k+=4) if(pixels[k]) overlap++;
      }
      const extent=p._stamp?.extent;
      return {species:p.d.species,size:G.S,hover:G.hoverPet===p,buttons:buttons.length,expected:PP.JOURNEY.planet?3:2,
        overlap,anim:p.anim,extent};
    });
    report.rings.push(row);save();
    await shot('ring-'+sp);
    assert.ok(row.hover && row.buttons===row.expected && row.extent && !row.overlap && row.anim==='type',JSON.stringify(row));
  }
  await page.mouse.move(30,30);
  // 在前景普通时钟下测量，每帧让伙伴自然更新。独立列出提交画布所需的时间。
  report.live=await page.evaluate(async()=>{
    const {p,G,F,s,init}=test2D;
    init('cat',3); F.pomoStop();p.d.note='';s.names='hover';
    let start=performance.now(),prev=start;
    const active=[],intervals=[];
    await new Promise(end=>{
      const next=now=>{
        if(now-prev>=32) {
          const t=performance.now();
          PP.debug.update(1/30); PP.debug.render();
          active.push(performance.now()-t);
          intervals.push(now-prev);prev=now;
        }
        if (now-start>3000) end(); else requestAnimationFrame(next);
      };
      requestAnimationFrame(next);
    });
    const quantile=(arr,f)=>+arr.sort((a,b)=>a-b)[Math.floor(arr.length*f)].toFixed(2);
    return {frames:active.length,viewport:[G.W,G.H],medianMs:quantile(active,.5),p95Ms:quantile(active,.95),
      medianIntervalMs:quantile(intervals,.5),p95IntervalMs:quantile(intervals,.95)};
  });
  save();
  await page.evaluate(()=>{
    const {p,s}=test2D;
    p.interrupt(true);
    PP.setView('band');
    Object.assign(s,{size:4,names:'hover',sceneZ:1.45,weather:'clear',seasonFix:'summer'});
    const src=PP.env.at;
    PP.env.at=id=>{const v=src(id);return {...v,holiday:null,time:{...v.time,phase:'day',hour:12,light:1}};};
  });
  for(const id of ['forest','beach','sea','antarctic','savanna','farm']) {
    const sample=await page.evaluate(id=>{
      const {G,scene:S}=PP;
      if(S.view()!==id) { S.go(id); S.update(.45); }
      for(let i=0;i<28;i++) PP.debug.update(1/30);
      PP.debug.render();
      const pets=G.pets.filter(p=>p._stamp?.extent&&!p.inDen&&!p.inDoor&&!p.outing&&!p.isleHide);
      return {id:S.view(),isle:!!G.isle,pets:pets.map(p=>[p.d.species,p.anim,Math.round(p.x),Math.round(p.y)])};
    },id);
    report.scenes.push(sample); save();
    await shot('band-'+id,true);
    assert.ok(sample.id===id && !sample.isle && sample.pets.length>0,JSON.stringify(sample));
  }
  // 在同一个屏幕坐标上先转动工具条，再转动其后的风景，只有第二次应改变风景比例。
  const target=await page.evaluate(()=>{
    const {s,p,init}=test2D;
    PP.modes.hideBar();
    init('cat',2);s.names='hover';
    const g=PP.scene.geo();
    p.x=Math.round(g.x0+g.W*.55);p.y=Math.round(g.y0+g.H*.73);
    PP.debug.render();return p.headPos.map(Math.round);
  });
  await page.mouse.move(...target);
  const button=page.locator('.hoverbar.jy-pair button').first();
  await button.waitFor({state:'visible',timeout:2300});
  await page.waitForTimeout(190);
  report.wheel=await button.evaluate(b=>{
    const r=b.getBoundingClientRect(),g=PP.scene.geo();
    const x=r.left+r.width*.5,y=r.top+r.height*.5;
    if(x<g.x0||x>g.x0+g.W||y<g.y0||y>g.y0+g.H)throw Error('测试操作条没有落到可缩放区域');
    const turn=el=>el.dispatchEvent(new WheelEvent('wheel',{bubbles:true,cancelable:true,clientX:x,clientY:y,deltaY:100}));
    const before=PP.G.save.settings.sceneZ;
    return {before,bar:turn(b),behind:turn(document.querySelector('#stage'))};
  });
  assert.ok(report.wheel.bar&&!report.wheel.behind,JSON.stringify(report.wheel));
  await page.waitForTimeout(245);
  report.wheel.after=await page.evaluate(()=>PP.G.save.settings.sceneZ);
  assert.ok(Math.abs(report.wheel.before/1.08-report.wheel.after)<.00001,JSON.stringify(report.wheel));
  save();
  return report;
}
runPlaytest(play,{viewport:{width:1120,height:720},setup:page=>page.addInitScript(()=>{
  let seed=831;
  Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const raf=requestAnimationFrame.bind(window);
  window.requestAnimationFrame=fn=>fn.name==='loop'?0:raf(fn);
})}).catch(e=>{report.failure=String(e);save();console.error(e);process.exitCode=1;});
