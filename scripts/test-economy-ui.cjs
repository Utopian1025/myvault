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
    // 真正的新档已经有起始伙伴。再创建一只会把双人档误测为单人档。
    const starter=await page.evaluate(()=>{
      const p=PP.mainPet(),s=PP.G.save;
      return {owned:PP.mine().length,leader:p?.d.id===s.flags.starter&&p===PP.econ.main(),atHome:p?.d.ownHome==='castle'};
    });
    assert.deepEqual(starter,{owned:1,leader:true,atHome:true});
    await page.evaluate(()=>{
      PP.onboard?.hide();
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
      const ids=PP.econ.allPlaces().flatMap(k=>PP.econ.SOUV[k].map(r=>r[0]));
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
    const plated=await page.evaluate(()=>{
      const foods=[...document.querySelectorAll('.ecopanel .ex-item[data-dish]')].map(b=>b.querySelector('.ex-image').innerHTML);
      return [foods.length,new Set(foods).size,Object.keys(PP.LIFE.DISH).length];
    });
    assert.equal(plated[1],plated[2]);assert.equal(plated[0],plated[2]);
    await click('[data-cook="carrotsoup"]');
    assert.equal(await cnt('d_carrotsoup'),1);assert.equal(await cnt('carrot'),0);
    await click('[data-lunch="d_carrotsoup"]');await inspect('04-flight',true);
    assert.deepEqual(await page.evaluate(()=>[...document.querySelectorAll('.ecopanel [data-go]')].map(b=>
      PP.mine().find(p=>p.d.id===b.dataset.flyer)?.name)),['云杉']);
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
        if(tab==='bag')for(const seed of ['carrot','berry','moonfern']){
          const drawn=await page.locator('.ex-item canvas.herb-plate[data-part="'+seed+':0:3"]').first().evaluate(cv=>{
            const r=cv.getBoundingClientRect(),p=cv.getContext('2d').getImageData(0,0,cv.width,cv.height).data;
            let n=0;
            for(let j=3;j<p.length;j+=4)if(p[j]>128)n++;
            return [r.width,r.height,n*4/p.length];
          });
          assert(drawn[0]>=28&&drawn[1]>=28&&drawn[2]>.36,'行囊里的种苗太小 '+seed+' '+drawn);
        }
      }
      if(width<620){
        for(const key of ['bag','shop','cook','craft']){
          await open(key);
          const visible=sel=>page.locator('.ecopanel '+sel).first().isVisible();
          assert(await visible('.ex-item')&&!await visible('aside'),key+' 应先见清单');
          await click('.ex-item');
          assert(await visible('[data-shelf]')&&!await visible('.ex-item'),key+' 应看到详情');
          await inspect(width+'-detail-'+key,true);
          await page.keyboard.press('Escape');
          assert(await visible('.ex-item')&&!await visible('aside'),key+' 退回列表');
          assert(await page.evaluate(()=>document.activeElement.classList.contains('ex-item')));
        }
        await open('shop');
        await page.locator('.ecopanel input').fill('玻璃');
        await click('[data-product="kit_glass"]');await click('[data-shelf]');
        assert.equal(await page.locator('.ecopanel .ex-query').inputValue(),'玻璃');
        await page.keyboard.press('Escape');assert.equal(await page.locator('.ex-item').count(),70);
      }
      // 从首页真的翻进草木图，不靠传入页签跳过导航。
      await open('bag');
      await click('.ex-tabs [data-tab="plant"]');
      assert.equal(await page.locator('.pcell').count(),35);
      await click('.pcell[data-plant="orchid"]');
      await inspect(width+'-orchid',true);
      await click('.p-turn [aria-label="下一株"]');
      assert.equal(await page.locator('.p-plate canvas').getAttribute('data-part'),'seagrape:3:5');
      const art=new Set();
      for(const step of [2,1,0,3]){
        await click('[data-illustration="'+step+'"]');
        const info=await page.evaluate(()=>{
          const active=document.querySelector('[data-illustration][aria-pressed=true]'),cv=document.querySelector('.p-plate canvas');
          return [active.dataset.illustration,cv.dataset.part,cv.toDataURL().length];
        });
        assert.deepEqual(info.slice(0,2),[String(step),'seagrape:'+step+':5']);
        art.add(info[2]);
      }
      assert.equal(art.size,4);
      await inspect(width+'-seagrape',true);
      await page.keyboard.press('Escape');
      assert.equal(await page.evaluate(()=>document.activeElement.dataset.plant),'seagrape');
      await page.keyboard.press('Enter');await page.keyboard.press('Tab');
      assert.equal(await page.evaluate(()=>document.activeElement.getAttribute('aria-label')),'上一株');
      for(const id of ['orchid','cactus']){
        await page.keyboard.press('Enter');
        assert.equal(await page.locator('.p-plate canvas').getAttribute('data-part'),id+':3:5');
        assert.equal(await page.evaluate(()=>document.activeElement.getAttribute('aria-label')),'上一株');
      }
      await click('.p-index');
      assert.equal(await page.locator('.pcell').count(),35);
      await click('.ex-tabs [data-tab="cook"]');
      await click('.ex-nav [data-tab="gh"]');
      const pots=await page.evaluate(()=>Array.from(document.querySelectorAll('.pot canvas'),c=>[c.hasAttribute('data-empty'),c.width,c.classList.contains('herb-plate')]));
      assert.equal(pots.every(c=>c[1]===224&&c[2]),true);
      assert.equal(pots.filter(c=>c[0]).length,2);
      const shown=await page.evaluate(()=>{
        const b=document.querySelector('.ecobody').getBoundingClientRect();
        const c=document.querySelector('.pot .herb-plate').getBoundingClientRect();
        return [Math.min(c.bottom,b.bottom)-Math.max(c.top,b.top),c.height];
      });
      assert(shown[0]>shown[1]*.7,'花房打开只看到说明 '+width+' '+shown);
      const tally=(await page.locator('.ex-summary [data-tab=plant]').innerText()).match(/\d+\s*\/\s*\d+/)?.[0];
      await click('.ex-summary [data-tab=plant]');
      assert(tally&&tally.endsWith('35')&&(await page.locator('.ex-summary small').innerText()).includes(tally),'花房与图鉴观察数不一');
      await page.keyboard.press('Escape');assert.equal(await page.locator('.ecopanel').count(),0);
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
    // 首次入住第四盆是会自行授粉长成的风铃草。收一盆不能清除另一盆，也不能重复领。
    const ready=()=>page.locator('.ecopanel [data-ghharv]').evaluateAll(a=>a.map(b=>b.dataset.ghharv));
    assert.deepEqual(await ready(),['0','3']);
    for(const [i,id,remaining] of [['0','moonfern',['3']],['3','bellflower',[]]]){
      const kind='p_'+id,seeds='r_'+id,flowers=await cnt(kind),kept=await cnt(seeds);
      await click('[data-ghharv="'+i+'"]');
      assert.deepEqual(await ready(),remaining);
      const n=await cnt(kind),m=await cnt(seeds);
      assert.ok([1,2].includes(n-flowers)&&[1,2].includes(m-kept));
      assert.equal(await page.evaluate(t=>PP.LIFE.potHarvest(+t),i),false);
      assert.equal(await cnt(kind),n);assert.equal(await cnt(seeds),m);
    }
    assert.equal(await page.locator('[data-ghharv]').count(),0);
    await inspect('14b-greenhouse-collected',true);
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
    catches.push(...await require('./angler-receipts.cjs')(page,out));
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
