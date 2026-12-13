// 用全新临时浏览器上下文操作真实行囊。静态验收禁用 WebGL，不会触发软件 3D。
'use strict';
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const out=process.argv[2]&&path.resolve(process.argv[2]);
if(out)fs.mkdirSync(out,{recursive:true});
const url=pathToFileURL(path.join(__dirname,'../renderer/index.html')).href;
async function run(){
  const browser=await chromium.launch({headless:true,executablePath:process.env.BROWSER_PATH||undefined,
    args:['--disable-gpu','--disable-webgl','--disable-background-networking']});
  const issues=[],frames=[],snapshots=[],catches=[];
  try{
    const page=await browser.newPage({viewport:{width:970,height:712}});
    page.setDefaultTimeout(12000);
    page.on('pageerror',e=>issues.push(e.stack||String(e)));
    page.on('console',m=>{if(m.type()==='error')issues.push(m.text()+' '+m.location().url);});
    await page.addInitScript(()=>{
      window.requestAnimationFrame=()=>0;
      const D=Date;
      window.now=+new D(2026,4,6,11,30);
      window.Date=class extends D{static now(){return window.now;}constructor(...a){super(...(a.length?a:[window.now]));}};
    });
    const boot=async()=>{await page.goto(url);await page.waitForFunction(()=>window.PP?.started,undefined,{polling:100});};
    await boot();
    await page.evaluate(()=>{
      const p=PP.Pet.create('cat','orange','麦芽');p.d.ownHome='castle';
      PP.G.save.settings.mainId=p.d.id;PP.addPet(p);PP.G.save.flags.welcomed=1;
      PP.G.save.settings.sound=false;PP.G.save.settings.ambient=false;PP.ui.closeAll();PP.hud.close();
    });
    const open=(tab,opts={})=>page.evaluate(([k,o])=>{if(!PP.econ.openPanel(k,o))throw Error('打不开 '+k);},[tab,opts]);
    const click=async selector=>{
      const spot=await page.evaluate(sel=>{
        const b=document.querySelector('.ecopanel '+sel);
        if(!b||b.disabled)throw Error('不可用 '+sel+' '+b?.outerHTML);
        b.scrollIntoView({block:'nearest'});
        const r=b.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;
        if(!b.contains(document.elementFromPoint(x,y)))throw Error('被遮挡 '+sel+' '+document.elementFromPoint(x,y)?.outerHTML.slice(0,80));
        return {x,y};
      },selector);
      await page.mouse.click(spot.x,spot.y);
    };
    const inspect=async(name,shot=false)=>{
      const r=await page.evaluate(async()=>{
        const root=document.querySelector('.ecopanel');
        if(!root)throw Error('面板消失');
        await Promise.all(Array.from(root.querySelectorAll('img'),im=>im.decode().catch(()=>{})));
        const rect=root.getBoundingClientRect(),overflow=[];
        for(const n of root.querySelectorAll('button,.ecobody,.body,.ex-tabs,.ex-nav,.ex-summary,.ex-item,.ex-pair,.ex-filter,.ex-grid,aside,article,.ex-places,.row,.ecofish,.pot,.fd,.ex-partner')){
          if(!n.clientWidth||n.scrollWidth-n.clientWidth<=2)continue;
          overflow.push([n.className,n.textContent.slice(0,20),n.scrollWidth,n.clientWidth]);
        }
        return {x:rect.x,y:rect.y,width:rect.width,height:rect.height,vw:innerWidth,vh:innerHeight,overflow,
          missing:[...root.querySelectorAll('img')].filter(im=>!im.naturalWidth).map(im=>im.src),text:root.textContent.trim()};
      });
      const {text,...result}=r;
      frames.push({name,...result});assert.ok(text.length>16&&!/undefined|NaN|\[object Object\]/.test(text),name+' '+text);
      assert.ok(r.x>=0&&r.y>=0&&r.x+r.width<=r.vw&&r.y+r.height<=r.vh,name+' 边界错误');
      if(out&&shot){await page.screenshot({path:path.join(out,name+'.png'),clip:{x:r.x,y:r.y,width:r.width,height:r.height}});snapshots.push(name);}
    };
    const stamps=await page.evaluate(()=>{
      const ids=PP.econ.tripPlaces().flatMap(k=>PP.econ.SOUV[k].map(r=>r[0]));
      const arts=ids.map(k=>PP.expeditionArt.svg(k));
      return {n:ids.length,pictures:new Set(arts).size,missing:ids.filter(id=>!PP.expeditionArt.ids.includes(id))};
    });
    assert.deepEqual(stamps,{n:63,pictures:63,missing:[]});
    const cnt=id=>page.evaluate(k=>PP.econ.count(k),id);
    await open('bag');await inspect('01-new',true);
    await open('shop',{id:'tuna'});assert.equal(await page.locator('.ecopanel [data-buy="tuna"]').count(),1);
    await open('shop',{id:'kit_oak'});assert.equal(await page.locator('.ecopanel [data-counter="kit_oak"]').count(),1);
    await open('trip');await inspect('02-together',true);
    assert.equal(await page.locator('.ecopanel [data-go]').count(),0);
    await page.evaluate(()=>{
      const p=PP.Pet.create('rabbit',null,'云杉');p.d.ownHome='castle';PP.addPet(p);
    });
    await open('cook',{dish:'carrotsoup'});await inspect('03-recipe',true);
    await click('[data-cook="carrotsoup"]');
    assert.equal(await cnt('d_carrotsoup'),1);assert.equal(await cnt('carrot'),0);
    await click('[data-lunch="d_carrotsoup"]');await inspect('04-flight',true);
    await click('[data-go]');assert.equal(await cnt('d_carrotsoup'),0);await inspect('05-underway',true);
    await click('[data-ask]');await click('[data-recall]');assert.equal(await cnt('d_carrotsoup'),1);
    await open('trip',{bento:'d_carrotsoup',to:'forest'});await click('[data-go]');
    await page.evaluate(()=>{window.now+=31*60000;PP.econ.settle();PP.econ.settle();});
    assert.equal(await page.evaluate(()=>PP.econ.unread()),1);
    await open('mail');await inspect('06-letter',true);
    assert.equal(await page.evaluate(()=>PP.econ.unread()),0);
    await open('shop');await inspect('07-shop',true);
    await page.locator('.ecopanel input').fill('玻璃');
    assert.equal(await page.locator('.ecopanel [data-product="kit_glass"]').count(),1);
    await inspect('08-search',true);await page.keyboard.press('Escape');
    assert.equal(await page.locator('.ecopanel [data-product]').count(),70);
    await page.keyboard.press('Escape');assert.equal(await page.locator('.ecopanel').count(),0);
    await page.evaluate(()=>{
      PP.econ.give('fish_fresh',3);PP.econ.give('kit_glass',2);PP.econ.give('combedwool',2);
      PP.econ.give('r_moonfern',2);PP.econ.give('d_milkbread');PP.econ.give('rose',2);
    });
    await open('bag');await click('[data-item="rose"]');await click('[data-offer="rose"]');assert.equal(await cnt('rose'),1);
    await open('bag');await click('[data-item="d_milkbread"]');await click('[data-pack="d_milkbread"]');
    assert.equal(await cnt('d_milkbread'),0);assert.equal(await page.evaluate(()=>PP.journal.picnic.basket().length),1);
    await open('craft');await click('[data-craft="0"]');await open('pet');await click('[data-wear="beanie"]');
    await click('[data-trick="bow"]');await inspect('09-pet',true);
    await open('gh');await click('[data-ghsow="0:moonfern"]');await click('[data-ghwater="0"]');
    await inspect('10-greenhouse',true);
    await open('cook',{dish:'grilledfish'});await click('[data-cook="grilledfish"]');
    assert.equal(await cnt('fish_fresh'),2);assert.equal(await cnt('d_grilledfish'),1);
    await page.waitForFunction(()=>!document.querySelector('.toast'),undefined,{polling:100,timeout:6000});
    const tabs=['bag','shop','pet','cook','craft','home','gh','civ','trip','mail','book','plant','fish','eco'];
    for(const [width,height] of [[970,712],[666,504],[360,368]]){
      await page.setViewportSize({width,height});
      for(const tab of tabs){
        await open(tab);await inspect(width+'-'+tab,width!==666&&['bag','shop','cook','trip','civ','book','plant','gh','eco'].includes(tab));
      }
    }
    await page.setViewportSize({width:970,height:712});
    await page.evaluate(()=>{window.now+=20*3600000;PP.econ.give('fish_fresh',1);});
    await open('civ');await inspect('11-cellar-soon',true);
    assert.equal(await page.locator('.ecopanel [data-stock="soon"]').count(),1);
    await page.evaluate(()=>{window.now+=6*3600000;});
    await open('civ');await inspect('12-cellar-frozen',true);
    assert.equal(await page.locator('.ex-frozen [data-item="fish_fresh"]').count(),1);
    await click('.ex-frozen [data-item="fish_fresh"]');await inspect('13-defrost',true);
    assert.equal(await page.locator('[data-item="fish_fresh"][aria-pressed="true"]').count(),1);
    await click('aside [data-dish="grilledfish"]');await click('[data-cook="grilledfish"]');
    const stock=await page.evaluate(()=>PP.CIV.storage('fish_fresh'));assert.equal(stock.frozen,1);assert.equal(stock.fresh,1);
    await open('gh');await inspect('14-greenhouse-ready',true);
    await click('[data-ghharv="0"]');assert.equal(await page.locator('[data-ghharv]').count(),0);
    const before=await page.evaluate(()=>{
      PP.save.write();
      return JSON.parse(JSON.stringify({bag:PP.econ.E().bag,mail:PP.econ.E().mail,fish:PP.econ.E().fish,basket:PP.journal.picnic.basket(),
        growth:PP.econ.growth(PP.mainPet()),wear:PP.mainPet().d.outfit,trick:PP.mainPet().d.trick}));
    });
    await page.reload();await page.waitForFunction(()=>window.PP?.started,undefined,{polling:100});
    const after=await page.evaluate(()=>JSON.parse(JSON.stringify({bag:PP.econ.E().bag,mail:PP.econ.E().mail,fish:PP.econ.E().fish,
      basket:PP.journal.picnic.basket(),growth:PP.econ.growth(PP.mainPet()),wear:PP.mainPet().d.outfit,trick:PP.mainPet().d.trick})));
    assert.deepEqual(before,after,'重开变动');
    await page.setViewportSize({width:970,height:712});
    catches.push(...await page.evaluate(()=>{
      const p=PP.mainPet(),C=PP.econ,fd=PP.FISHDEX;
      return fd.FISH.map(f=>{
        const initial=C.count('fish_fresh'),tins=C.count('tuna');
        fd.caught(p,f,{kind:'pond',scene:'home',desktop:true});
        const effect=document.querySelector('.fishcard .eff')?.textContent||'';
        const gain=C.count('fish_fresh')-initial;
        if(!effect||gain!==Number(effect.includes('鲜鱼'))||tins!==C.count('tuna'))throw Error('鱼获不符 '+f.id);
        return {id:f.id,effect,gain};
      });
    }));
    for(const id of ['medaka','puffer','caver','boot','bottle','reef','crayfish'])assert.equal(catches.find(x=>x.id===id)?.gain,0,id);
    for(const id of ['crucian','mandarin','snapper'])assert.equal(catches.find(x=>x.id===id)?.gain,1,id);
    await open('fish');await inspect('15-fish-full',true);
    assert.deepEqual(frames.filter(f=>f.overflow.length||f.missing.length).map(({name,overflow,missing})=>({name,overflow,missing})),[]);
    assert.deepEqual(issues,[]);
    console.log(JSON.stringify({passed:true,frames:frames.length,snapshots:snapshots.length,reloaded:true,issues}));
  }finally{
    if(out)fs.writeFileSync(path.join(out,'report.json'),JSON.stringify({issues,frames,snapshots,catches},null,2));
    await browser.close();
  }
}
run().catch(err=>{console.error(err);process.exitCode=1;});
