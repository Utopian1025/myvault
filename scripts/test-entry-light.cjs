// node scripts/test-entry-light.cjs OUT [--fort=...] [--season=summer] [--baseline=...]
// 走进主岛的第一眼和窄窗。隔离测试档，等待完整材质。灯的开合使用游戏中实际的互动键。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {runPlaytest}=require('./playtest-browser.cjs');
const out=process.argv[2],arg=k=>process.argv.find(x=>x.startsWith('--'+k+'='))?.split('=').slice(1).join('=');
const season=arg('season')||'summer';
fs.mkdirSync(out,{recursive:true});
runPlaytest(async page=>{
  const shots=[];
  const frames=(count=3)=>page.evaluate(async n=>{for(let j=0;j<n;j++)await new Promise(requestAnimationFrame);},count);
  const snap=async name=>{
    await frames(3);
    const q=await page.evaluate(()=>{
      const p=PP.isle.fpState(),c=p._cam,o=document.querySelector('[data-pw=orbit]'),b=o?.getBoundingClientRect(),s=b&&getComputedStyle(o);
      return {eye:c.eye,tilt:c.pitch,heading:c.yaw,here:[p.q.u,p.q.v,p.q.z],scale:devicePixelRatio,gear:p._herr||'',
        orbit:b&&{x:b.x,y:b.y,w:b.width,h:b.height,opacity:s.opacity,bg:s.backgroundImage,fill:s.backgroundColor,pointer:s.pointerEvents,hover:matchMedia('(hover:hover)').matches},
        state:{...PP.econ.E().fixtures},hot:p.hot?.label};
    });
    assert(!q.gear,q.gear);
    await page.screenshot({path:path.join(out,name+'.png'),omitBackground:true});
    shots.push({name,...q});console.log(name,q.here,q.tilt,q.hot||'');
  };
  try{
    const lamp=await page.evaluate(async season=>{
      const P=window.PP,I=P.isle;
      if(!P.g3.init())throw Error('需要 WebGL2');
      Object.assign(P.G.save.settings,{fpMouse:false,fpFull:true,fpKeysHide:true,fpDist:0,fpAdaptive:false,fpMap:true});
      const env=P.env.get();
      window.entryLight=1;
      P.season=()=>season;
      P.env.get=()=>({...env,time:{...env.time,phase:entryLight?'day':'night',light:entryLight?.9:.065},fx:season==='winter'?{snow:.2}:{}});
      P.setView('isle');I.sync();I.fpStart();
      const p=I.fpState();p.mx=p.my=null;p.freeMouse=false;
      if(!await P.g3.fullWorld())throw Error('未取得完整精度的岛');
      await document.fonts.ready;
      return Object.values(P.FORT.outdoorFixtures).find(l=>l.kind==='street'&&l.u>26&&l.v>46);
    },season);
    await page.waitForFunction(()=>PP.isle.fpDebug.warmSt().vox&&PP.isle.fpState()?._cam,null,{timeout:88000});
    await page.mouse.move(6,6);await snap('front');
    await page.setViewportSize({width:380,height:510});await page.mouse.move(180,238);await frames(4);
    await page.evaluate(()=>{const p=PP.isle.fpState();p.mx=p.my=null;p.freeMouse=false;p.yaw=-1.8364;p.pitch=-.01;});
    await frames(4);
    await snap('small');
    const o=page.locator('[data-pw=orbit]');await o.hover();await page.waitForTimeout(254);await snap('hover');
    const [{orbit:idle},{orbit:hot}]=shots.slice(-2);
    assert(idle.w>=39&&idle.h>=39&&hot.w===idle.w&&hot.h===idle.h&&idle.pointer==='auto','小窗观察键有效范围缩小');
    if(idle.hover)assert(+idle.opacity<+hot.opacity&&+hot.opacity===1,'悬停态没有恢复');
    await page.mouse.move(5,5);await page.setViewportSize({width:1112,height:720});await frames(4);
    const look=async target=>{
      await page.evaluate(([x,y,z])=>{
        const p=PP.isle.fpState(),eye=p._cam.eye;
        p.yaw=Math.atan2(y-eye[1],x-eye[0]);
        p.pitch=Math.atan2(z-eye[2],2.45*Math.hypot(x-eye[0],y-eye[1]));p.mx=p.my=null;
      },target);await frames(4);
    };
    await look([24.5,45.96,8.56]);await snap('blossom');
    await look([25.43,46.37,2.017]);await snap('cap');
    assert(lamp&&Number.isFinite(lamp.z));
    await look([lamp.u,lamp.v,lamp.z]);await snap('lamp');
    await page.keyboard.press('e');await frames(4);
    await snap('unlit');
    await page.evaluate(()=>{window.entryLight=0;});
    await frames(10);await snap('dusk');
    await page.keyboard.press('e');await frames(12);await snap('relit');
    const isOff=k=>!!shots.find(q=>q.name===k).state[lamp.id];
    assert(!isOff('lamp')&&isOff('unlit')&&isOff('dusk')&&!isOff('relit'),'E 没有依序关灯、点灯');
    return {season,count:shots.length,lamp:lamp.id};
  }finally{fs.writeFileSync(path.join(out,'entry.json'),JSON.stringify(shots,null,2));}
},{nativeGPU:true,viewport:{width:1112,height:720},setup:async page=>{
  page.setDefaultTimeout(240000);
  for(const [name,file] of [['fort',arg('fort')],['isle3d',arg('baseline')]])if(file){
    await page.route('**/'+name+'.js*',r=>r.fulfill({status:200,contentType:'application/javascript; charset=utf-8',body:fs.readFileSync(file,'utf8')}));
  }
  await page.addInitScript(()=>{let state=29349;Math.random=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296);});
}}).catch(e=>{console.error(e);process.exitCode=1;});
