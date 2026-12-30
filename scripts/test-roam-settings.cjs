// node scripts/test-roam-settings.cjs ../Desktopia-evidence/roam
// Exercise visible settings with keyboard, pointer, small windows, selection, repeat keydown and canvas picking.
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {runPlaytest}=require('./playtest-browser.cjs');
const out=process.argv[2]||'../Desktopia-evidence/roam';
fs.mkdirSync(out,{recursive:true});
runPlaytest(async page=>{
  page.setDefaultTimeout(10000);
  await page.evaluate(async()=>{
    const P=window.PP,I=P.isle,S=P.G.save.settings;
    Object.assign(S,{fpFull:true,fpQ:'fine',fpMouse:false,fpHands:true,fpMap:true,fpDist:0,worldHigh:false,fpAdaptive:true,fpKeysHide:true});
    P.season=()=>'summer';
    const env=P.env.get();P.env.get=()=>({...env,time:{...env.time,phase:'day'},fx:{}});
    await P.HORIZON.prepare('forest').ready;
    P.setView('isle');I.sync();I.fpStart();I.travel('forest');
    const f=I.fpState(),D=I.fpDebug;
    D.rebuild();D.nav();f.keys.clear();f.mx=f.my=null;
    const [u,v]=P.DEST.lamps('forest')[0];
    const start=P.DEST.spawn('forest');
    const z=P.DEST.surfZ('forest',u,v)+3;
    f.yaw=Math.atan2(v-start.v,u-start.u);
    f.pitch=Math.atan2((z-f.q.z-7.2)*1.155,Math.hypot(u-start.u,v-start.v)*2.83);
    const original=P.g3.draw;
    window.audit={renders:0,maps:0,errors:[]};
    P.g3.draw=function(s,o){
      if(o.fp&&!o.pickAt&&!o.mode){
        audit.renders++;audit.dims=[o.w,o.h,!!o.msaa,!!o.cel];
      }
      return original.apply(this,arguments);
    };
    const chart=P.ATLAS.panel;
    P.ATLAS.panel=function(){audit.maps++;return chart.apply(this,arguments);};
  });
  const state=()=>page.evaluate(()=>{const f=PP.isle.fpState(),s=PP.G.save.settings;return {
    ...audit,yaw:f.yaw,pitch:f.pitch,world:PP.isle.dest(),mode:s.fpQ,adaptive:s.fpAdaptive,free:f.freeMouse,mouse:s.fpMouse,
    dist:s.fpDist,high:s.worldHigh,follow:s.followDist,mini:s.fpMap,page:f.roamTab,keys:s.fpKeysHide,menu:!!document.querySelector('.fpmenu'),map:!!PP.isle.fpDebug.mapState(),
    hands:s.fpHands,viewport:[PP.G.W,PP.G.H],hot:PP.isle.fpDebug.hot()?.pk};
  });
  const button=a=>page.locator('.fpmenu button[data-a="'+a+'"]');
  const press=async a=>{await button(a).click({timeout:4000});};
  const openSettings=async(tab=0)=>{
    await page.keyboard.press('p');
    assert.equal((await state()).page,-1);
    await press('roam0');
    if(tab)await press('roam'+tab);
  };
  const photo=name=>page.screenshot({path:path.join(out,name+'.png')});
  const frames=async n=>{
    const count=await page.evaluate(()=>audit.renders);
    await page.waitForFunction(goal=>audit.renders>=goal,count+n);
  };
  await frames(4);
  await page.mouse.move(492,384);
  const wheel=async delta=>{
    await page.mouse.wheel(0,delta);
    await frames(2);
    return (await state()).dist;
  };
  for(const [delta,want] of [[16,0],[120,4],[120,6],[-120,4],[-120,0],[-120,0]]){
    assert.equal(await wheel(delta),want,'滚轮切换');
  }
  await page.keyboard.down('v');await page.keyboard.down('v');await page.keyboard.up('v');
  // V 的三档和滚轮的连续档位要互相记住。长按一次不应从眼视角直接越过俯瞰。
  const high=await state();
  assert.equal(high.dist,14);assert.equal(high.high,true);assert.equal(high.follow,4);
  await page.keyboard.press('v');assert.equal((await state()).high,false);assert.equal((await state()).dist,4);
  assert.equal(await wheel(120),6);
  for(const [name,want] of [['eyes',0],['high',14],['follow',6]]){
    await page.keyboard.press('v');assert.equal((await state()).dist,want,name);
  }
  await wheel(-120);await wheel(-120);
  await page.keyboard.press('p');
  assert.equal(await wheel(120),0,'菜单不能拉动镜头');
  await page.keyboard.press('Escape');
  assert.equal((await state()).menu,false);
  assert.equal((await state()).world,'forest');
  await page.keyboard.down('p');await page.keyboard.down('p');await page.keyboard.up('p');
  assert.ok((await state()).menu,'长按 P 不应收起');
  const checks=[];
  const check=async(tab,w,h)=>{
    const layout=await page.evaluate(()=>{
      const q=s=>document.querySelector('.fpmenu'+s),el=q(''),body=q(' .roam-body');
      const r=el.getBoundingClientRect(),b=body.getBoundingClientRect();
      const overlap=[...el.querySelectorAll('button')].some(btn=>{
        const a=btn.getBoundingClientRect();return a.x<r.x-1||a.right>r.right+1;
      });
      const row=q(' .roam-line:has([data-a="slow"])');
      const tips=row?.querySelector('small'),note=tips?.getBoundingClientRect();
      const steps=Array.from(el.querySelectorAll('.roam-steps button'),x=>x.getBoundingClientRect());
      const readable=!row||[...body.querySelectorAll('button')].every(btn=>{
        const a=btn.getBoundingClientRect();
        return a.width>=24&&a.top>=b.top-1&&a.bottom<=b.bottom+1;
      })&&tips.innerText.includes('Shift')&&note.height>12&&note.bottom<=b.bottom+1&&
        tips.scrollWidth<=tips.clientWidth+1&&steps.every(a=>a.bottom<=note.top+1)&&
        !steps.some((a,i)=>steps.slice(i+1).some(b=>Math.min(a.right,b.right)-Math.max(a.left,b.left)>1&&
          Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1));
      const maxHeight=Math.max(...Array.from(el.querySelectorAll('button'),x=>x.getBoundingClientRect().height));
      const style=getComputedStyle(q(' nav [aria-pressed=true]'));
      const lum=color=>color.match(/\d+/g).slice(0,3).reduce((n,c,i)=>n+[.2126,.7152,.0722][i]*((c/255+.055)/1.055)**2.4,0)+.05;
      const ratio=lum(style.color)/lum(style.backgroundColor);
      const contrast=Math.max(ratio,1/ratio);
      const clearance=r.top-el.closest('.fpbar').getBoundingClientRect().bottom;
      const end=q(' button[data-a="leave"]')?.getBoundingClientRect();
      const spill=end?Math.ceil(end.bottom-r.bottom):0;
      return {contrast,clearance,spill,readable,ok:readable&&clearance>=0&&spill<=0&&contrast>=4.5&&r.x>=-1&&r.top>=-1&&r.bottom<=innerHeight+1.1&&r.right<=innerWidth+1.1&&body.scrollWidth<=body.clientWidth+1&&b.height>53&&!overlap&&maxHeight>29,
        box:[r.x,r.y,r.width,r.height].map(n=>Math.round(n)),body:[body.clientWidth,body.clientHeight,body.scrollWidth,body.scrollHeight],overlap};
    });
    checks.push({w,h,tab,...layout});
    if(!layout.ok)console.log('PLAYTEST 菜单越界',JSON.stringify(checks.at(-1)));
  };
  await photo('index');await press('roam0');await photo('first');
  await press('third');await press('dp');
  assert.equal((await state()).dist,6);
  await press('dp');await press('dp');assert.equal((await state()).dist,10);
  await press('god');assert((await state()).high);
  await press('third');assert.equal((await state()).dist,10);
  await press('first');await press('roam1');
  await press('mouse');let s=await state();
  assert(s.mouse&&!s.free);
  await press('mouse');s=await state();assert(!s.mouse&&s.free);
  await press('roam2');await press('qfull');await frames(2);
  const fine=await state();
  assert.equal(fine.adaptive,false);assert(fine.dims[2]);
  await press('qpix');await frames(3);
  const pixel=await state();
  assert(pixel.dims[3]&&!pixel.dims[2]&&pixel.dims[0]<fine.dims[0]);
  await press('qfine');await press('qauto');await frames(2);
  const auto=await state();assert.equal(auto.adaptive,true);
  assert.equal(await button('hands').count(),0,'手和身体由同一个角色提供，不应再给第一人称单列开关');
  await press('mini');assert.equal((await state()).mini,false);
  await press('mini');assert.equal((await state()).mini,true);await press('keys');assert.equal((await state()).keys,false);
  await press('keys');
  await photo('screen');
  for(const [width,height]of [[277,277],[315,342],[412,338],[639,428],[925,646],[1440,900]]){
    await page.setViewportSize({width,height});
    await frames(4);
    for(const tab of [0,1,2,3]){
      await press('roam'+tab);
      if(width<=412||width===925)await photo(width+'-'+tab);
      await check(tab,width,height);
      if(tab===0){
        await press('third');await press('slow');
        if(width<=412)await photo(width+'-follow');
        await check('follow',width,height);
        await press('fast');await press('first');
      }
    }
  }
  await press('roam0');
  await button('actor').focus();await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(()=>document.activeElement.dataset.a),'third');
  await press('index');assert.equal((await state()).page,-1);
  await page.keyboard.press('n');
  await page.locator('.journal-book').waitFor({timeout:5000});
  assert(!(await state()).menu,'世界菜单显示 N 时可直接打开生活手记');
  await page.keyboard.press('Escape');
  await page.locator('.journal-book').waitFor({state:'hidden',timeout:5000});
  await page.keyboard.press('p');await press('closeMenu');
  await page.locator('.fpbar > button[data-a=map]').click();
  const read=await state();assert(read.map&&!read.menu);
  await page.waitForFunction(n=>audit.maps>=n+27,read.maps);
  const end=await state();
  const mapUpdates=end.maps-read.maps,worldUpdates=end.renders-read.renders;
  console.log('PLAYTEST 地图和场景',mapUpdates,worldUpdates);
  await photo('reading');
  await page.keyboard.down('Tab');await page.keyboard.down('Tab');await page.keyboard.up('Tab');
  await frames(3);
  const after=await state();assert(!after.map&&!after.menu&&after.world==='forest');
  await page.keyboard.press('m');
  assert((await state()).map);
  await page.keyboard.press('Escape');
  assert(!(await state()).map);
  assert.equal((await state()).world,'forest');
  await openSettings();await press('leave');assert(!(await state()).menu);
  await openSettings(1);await press('mouse');await press('closeMenu');
  await frames(3);
  const locked=await page.evaluate(()=>!!document.pointerLockElement);
  let rotation=null;
  if(locked){
    const yaw=(await state()).yaw;
    for(let i=0;i<5;i++){
      await page.mouse.move(700-i*65,480);
      await frames(2);
    }
    rotation=(await state()).yaw-yaw;
    assert(Math.abs(rotation)>.003,'鼠标转头方向');
    await page.keyboard.down('Alt');await frames(2);
    assert(!(await page.evaluate(()=>!!document.pointerLockElement)));
    await page.keyboard.up('Alt');
  }
  console.log('PLAYTEST pointerlock',locked,rotation);
  const report={checks,locked,rotation,fine,pixel,auto,mapUpdates,worldUpdates,after};
  fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));
  assert.ok(checks.every(k=>k.ok),'设置面板没有适配窗口');
  assert(worldUpdates>0&&worldUpdates<mapUpdates*.73);
  return {sizes:checks.length,mapUpdates,worldUpdates};
},{viewport:{width:1110,height:764},nativeGPU:true})
.catch(e=>{console.error(e);process.exitCode=1;});
