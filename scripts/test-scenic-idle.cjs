// node scripts/test-scenic-idle.cjs <证据目录> [castle|lake|metro] [--real]
// 首次静置用 --real 等足 14 秒。其他长等待快进本地渲染时钟，不动用户时间或存档。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {runPlaytest}=require('./playtest-browser.cjs');
const [dir,place='castle']=process.argv.slice(2);
const real=process.argv.includes('--real'),checks=[];
fs.mkdirSync(dir,{recursive:true});
runPlaytest(async page=>{
  const js=(fn,p)=>page.evaluate(fn,p),snapshot=()=>js(()=>{
    const p=PP.isle.fpState(),q=p.q,L=PP.isle.rect();
    const style=s=>{
      const e=document.querySelector(s);
      if(!e)return null;
      const r=e.getBoundingClientRect();
      return {show:PP.seen(e),hit:e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)),r:[r.x,r.y,r.width,r.height]};
    };
    return {place:PP.isle.dest(),time:performance.now(),eye:p._cam?.third===0,who:p.p.d.id,q:[q.u,q.v,q.z],
      pos:[L.vx0,L.vy0,L.vw,L.vh],setting:PP.G.save.settings.fpMap,still:document.body.classList.contains('view-at-rest'),
      tools:style('.fpbar > [data-a=view]'),drag:style('[data-pw=orbit]'),seal:style('.traveler-seal'),need:document.querySelector('.petbar')?.dataset.condition,err:p._herr};
  });
  const shoot=async id=>{
    const data=await snapshot();checks.push({id,...data});
    const [x,y,width,height]=data.pos;
    await page.screenshot({path:path.join(dir,id+'.jpg'),type:'jpeg',quality:95,clip:{x,y,width,height}});
    assert(!data.err);return data;
  };
  const ahead=ms=>js(ms=>{window.moreTime+=ms;},ms);
  const settles=async ms=>{await ahead(ms);await page.waitForTimeout(420);};
  const waitRest=()=>page.waitForFunction(()=>document.body.classList.contains('view-at-rest')&&!PP.seen(document.querySelector('.fpbar > button')),null,{timeout:23500});
  const checkQuiet=(d,seal=false)=>{
    assert(d.still&&!d.tools.show&&!d.tools.hit&&!d.drag.show&&!d.drag.hit,JSON.stringify(d));
    assert.equal(d.seal.show,seal);assert.equal(d.setting,true);
  };
  const checkReady=d=>assert(!d.still&&d.tools.show&&d.tools.hit&&d.drag.show&&d.drag.hit&&d.seal.show,JSON.stringify(d));
  try{
    await js(()=>{
      const raw=performance.now.bind(performance);window.moreTime=0;performance.now=()=>raw()+window.moreTime;
      const e=PP.env.get();PP.env.get=()=>({...e,time:{...e.time,phase:'day',light:.91},fx:{}});
      const s=PP.G.save.settings;
      Object.assign(s,{fpMouse:false,fpKeysHide:true,fpFull:false,fpDist:7,fpMap:true,fpBox:{cx:.5,cy:.5,size:650}});
      Object.assign(PP.mainPet().n,{hunger:90,energy:90,thirst:90,fun:90});
      PP.JOURNEY.expand();
    });
    await page.waitForFunction(()=>PP.isle.fpState()?._cam&&!PP.JOURNEY.busy(),null,{timeout:82000});
    if(place!=='castle'){
      await js(id=>PP.isle.travel(id),place);
      await page.waitForFunction(id=>PP.isle.dest()===id&&PP.isle.fpState()?._cam,place,{timeout:56000});
    }
    await page.waitForTimeout(1900);
    const [x,y,w,h]=(await snapshot()).pos;
    await page.mouse.move(x+w*.25,y+h*.65);await page.mouse.move(6,6);
    const fresh=await shoot('01-play');checkReady(fresh);
    if(!real)await ahead(14350);
    await waitRest();await page.waitForTimeout(550);
    const rest=await shoot('02-landscape');checkQuiet(rest);
    assert.equal(fresh.who,rest.who);assert.deepEqual(fresh.q,rest.q);
    await page.mouse.move(55,40);await page.waitForTimeout(190);checkQuiet(await snapshot());
    await page.mouse.move(x+w*.55,y+h*.55);await page.waitForTimeout(320);
    checkReady(await shoot('03-awake'));
    await page.locator('.fpbar > [data-a=view]').click();
    await page.mouse.move(5,5);
    await page.waitForFunction(()=>PP.isle.fpDebug.cam().third===0);
    await settles(15000);await waitRest();
    const eyes=await shoot('04-eyes');checkQuiet(eyes);assert(eyes.eye);
    await js(()=>{PP.mainPet().n.thirst=12;});
    await page.waitForFunction(()=>document.querySelector('.petbar')?.dataset.condition==='low');
    const low=await shoot('05-reminder');checkQuiet(low,true);
    await page.keyboard.press('Tab');await page.waitForFunction(()=>document.body.classList.contains('reading-map'));
    await settles(18500);const map=await shoot('06-atlas');assert(!map.still);
    await page.keyboard.press('Tab');await page.waitForTimeout(450);checkReady(await snapshot());
    await js(()=>{PP.mainPet().n.thirst=90;PP.G.save.settings.reduceMotion=true;});
    await settles(16500);await waitRest();
    checkQuiet(await shoot('07-reduced'));
    await page.keyboard.press('v');await page.waitForTimeout(550);checkReady(await snapshot());
    await page.keyboard.press('h');await settles(17000);assert(!(await snapshot()).still,'明确展开说明时不要再收起');
    await page.keyboard.press('h');
    await page.keyboard.press('p');await settles(17000);assert(!(await snapshot()).still,'世界菜单');
    await page.keyboard.press('Escape');
    await page.waitForFunction(()=>!document.querySelector('.fpmenu'));
    await settles(15500);await waitRest();
    await page.keyboard.press('q');
    await page.waitForFunction(()=>!PP.G.isle&&!document.body.classList.contains('view-at-rest'));
    return {place,real,shots:checks.length};
  }catch(e){
    await page.screenshot({path:path.join(dir,'error.png')}).catch(()=>{});
    console.error(await snapshot().catch(()=>null));throw e;
  }finally{fs.writeFileSync(path.join(dir,'checks.json'),JSON.stringify(checks,null,2));}
},{viewport:{width:1140,height:780}}).catch(e=>{console.error(e);process.exitCode=1;});
