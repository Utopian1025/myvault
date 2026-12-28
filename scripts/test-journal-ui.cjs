// 临时空白存档，启用真实游戏循环和硬件渲染，按玩家实际入口进出生活手记。
// 缺省验证两地野餐、合影与灯。--field 验证种菜和浓汤，--field --roam 留在菜园邀请另一位伙伴。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const kitchenSteps=require('./kitchen-steps.cjs');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const out=path.resolve(process.argv.slice(2).find(x=>!x.startsWith('--'))||'../Desktopia-evidence/B9/journal');
const url=pathToFileURL(path.resolve(__dirname,'../renderer/index.html')).href;
const native=process.env.DESKTOPIA_GPU==='1',version=require('../package.json').version;
const fieldRoute=process.argv.includes('--field'),roam=process.argv.includes('--roam');
assert(!roam||fieldRoute,'--roam 用于菜园里的第二位伙伴，请一起指定 --field');
async function run(){
  if(!native)throw Error('先指定 DESKTOPIA_GPU=1，禁止软件模拟');
  const browser=await chromium.launch({headless:true,executablePath:process.env.BROWSER_PATH||undefined,
    ignoreDefaultArgs:['--enable-unsafe-swiftshader'],args:['--disable-background-networking','--disable-software-rasterizer']});
  const errors=[],report={version,passed:false,route:roam?'roam':fieldRoute?'field':'default',shots:[],errors};
  const write=()=>fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));
  fs.mkdirSync(out,{recursive:true});
  let page;
  try{
    page=await browser.newPage({viewport:{width:1080,height:760}});
    await page.context().setOffline(true);
    page.on('pageerror',e=>{errors.push(e.stack);console.error(e.stack);});
    page.on('crash',()=>{errors.push('页面崩溃');write();});
    page.on('console',m=>{
      if(m.type()==='error'||/context.*lost|GL_INVALID|save failed/i.test(m.text())){
        errors.push(m.text());console.error(m.text().slice(0,250));write();
      }
    });
    page.setDefaultTimeout(16500);
    await page.addInitScript(({daylight,version})=>{
      const key='pixelpets.save.v1';
      window.freshJournal=localStorage.getItem(key)===null;
      window.petAPI={
        platform:'win32',load:async()=>localStorage.getItem(key),save:text=>localStorage.setItem(key,text),
        onWindowHidden(){},setInteractive(){},onCursor(){},onIdle(){},onHotkey(){},onTray(){},setTrayMenu(){},setOnTop(){},
        appVersion:async()=>version,changelog:async()=>[],onUpdate(){},updateCheck:async()=>({status:'latest'}),
        getAutostart:async()=>false,setAutostart(){},setAppIcon:async()=>({ok:true})
      };
      if(daylight){
        const Real=Date;
        if(!sessionStorage.journalStart)sessionStorage.journalStart=String(Real.now());
        const delta=+new Real(2026,5,12,10,45)-Number(sessionStorage.journalStart);
        window.Date=class extends Real{
          constructor(...a){super(...(a.length?a:[Real.now()+delta]));}
          static now(){return Real.now()+delta;}
        };
      }
      let seed=9991;Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    },{version,daylight:process.argv.includes('--daylight')});
    const js=(fn,v)=>page.evaluate(fn,v);
    const wait=(fn,v=null,timeout=20000)=>page.waitForFunction(fn,v,{polling:95,timeout});
    const el=s=>page.locator(s).first(),press=k=>page.keyboard.press(k);
    const click=async(sel,words)=>{
      const b=words?page.locator(sel).filter({hasText:words}).first():el(sel);
      await b.waitFor();await b.scrollIntoViewIfNeeded();
      const ok=await b.evaluate(async button=>{
        const end=performance.now()+900;
        while(performance.now()<end&&!PP.seen(button))await new Promise(requestAnimationFrame);
        const r=button.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;
        return !button.disabled&&PP.seen(button)&&button.contains(document.elementFromPoint(x,y));
      });
      assert(ok,'实际点击位置不可用 '+sel+' '+(words||''));
      await b.click();
    };
    const shot=async name=>{
      await js(()=>Promise.all(Array.from(document.images,el=>el.decode())));
      await page.waitForTimeout(90);
      await page.screenshot({path:path.join(out,name+'.png'),animations:'disabled',omitBackground:true,timeout:14000});
      report.shots.push(name);write();
    };
    const layout=async()=>{
      const geometry=await js(()=>{
        const el=document.querySelector('.journal-book'),r=el.getBoundingClientRect(),node=el.querySelector('.jr-leaf')||el;
        return {x:r.x,y:r.y,right:r.right,bottom:r.bottom,w:innerWidth,h:PP.safeB(),ow:node.scrollWidth-node.clientWidth};
      });
      assert(geometry.x>=0 && geometry.y>=0 && geometry.right<=geometry.w+.1 && geometry.bottom<=geometry.h+.1 && geometry.ow<2,JSON.stringify(geometry));
      return geometry;
    };
    const enter=async()=>{
      if(await js(()=>PP.scene.active())){
        const xy=await js(()=>{const r=PP.scene.vrect();return [(r.x0+r.x1)/2,(r.y0+r.y1)/2];});
        await page.mouse.move(...xy);await click('.sdock:not([inert]) [data-h=expand]');
      }else if(await js(()=>PP.isMinimal())){
        await wait(()=>!PP.mainPet().doorBusy()&&PP.journal.activePet()===PP.mainPet());
        await page.mouse.move(16,12);
        await press('Tab');await click('.hoverbar.in [data-h=expand]');
      }
      await wait(()=>PP.isle.fpOn()&&!PP.JOURNEY.busy()&&!PP.WORLD_WINDOW.spherical(),null,65000);
    };
    const openBook=async()=>{
      if(!await el('.journal-book').isVisible()){
        await enter();await press('n');await el('.journal-book').waitFor();
      }
      assert.equal(await page.locator('.journal-book').count(),1);
    };
    const section=async k=>{
      await openBook();
      if(!await el('.jr-tabs').isVisible())await click('[data-page=today]');
      await click('.jr-tabs [data-topic='+k+']');assert.equal(await js(()=>PP.journal.current()),k);
    };
    const pick=value=>el('.jr-hero [data-pick]').selectOption(value);
    const desktop=async()=>{
      await section('picnic');await pick('desktop');
      if(!await js(()=>PP.scene.active()))await click('[data-kind=view]','去桌面小景');
      await wait(()=>PP.scene.active()&&!PP.scene.hidden()&&!!PP.journal.activePet()&&
        document.querySelectorAll('.journal-book').length===1&&!!document.querySelector('.journal-book [data-kind=spread]'));
      assert.equal(await el('.jr-hero [data-pick]').inputValue(),'desktop');
    };
    const walk=async(place,kind,pk)=>{
      await wait(({place,kind,pk})=>{
        const I=PP.isle,f=I.fpState();
        if(!f||I.dest()!==place||f.auto||f.mapGoal)return false;
        const hit=I.fpDebug.hot();
        return hit?.k===kind&&hit.pk===pk&&!I.fpDebug.fpRange(hit);
      },{place,kind,pk},45000);
    };
    async function invite(name){
      // 现有伙伴会留下。通过手记的「邀伙伴」认养第二只，再从「主角」选择它。
      const from=await js(()=>PP.journal.here());
      await section('desk');await click('.jr-company [data-kind=adopt]');
      await el('.adopt input[type=search]').fill(await js(()=>PP.SPECIES.rabbit.name));
      await click('.adopt .card[data-species=rabbit]');
      await el('.adopt input.name').fill(name);await click('.adopt .go');
      await wait(n=>PP.journal.companions().some(p=>p.name===n&&!p.wait),name);
      if(await el('.journey-family').isVisible()){await press('Escape');await el('.journey-family').waitFor({state:'detached'});}
      const next=await js(n=>PP.mine().find(p=>p.name===n)?.d.id,name);
      assert(next&&next!==report.start.id);
      await section('desk');await el('.jr-company [data-main]').selectOption(next);
      await wait(id=>PP.journal.activePet()?.d.id===id&&PP.G.save.settings.mainId===id&&
        PP.mainPet()?.d.id===id&&PP.isle.fpState()?.p.d.id===id,next);
      const result=await js(id=>{
        const p=PP.mainPet(),j=PP.journal;
        return {name:p.name,id:p.d.id,species:p.d.species,all:PP.mine().length,where:j.here(),
          previous:PP.mine().some(q=>q.d.id===id),present:j.activePet()===p&&!p.doorBusy()&&!p.inDoor,
          remembered:j.read().rows.some(q=>q.kind==='adopt'&&q.pet===p.d.id)};
      },report.start.id);
      assert.deepEqual(result,{name,id:next,species:'rabbit',all:2,where:from,previous:true,present:true,remembered:true});
      return result;
    }
    await page.goto(url,{waitUntil:'domcontentloaded',timeout:80000});
    await wait(()=>window.PP?.started&&PP.GUIDE?.active()&&document.querySelector('.sf-guide'));
    report.start=await js(()=>{
      const g=PP.G,p=PP.mainPet();
      return {blank:window.freshJournal,version:g.save.settings.guideVersion,owned:PP.mine().length,
        id:p?.d.id,starter:g.save.flags.starter,leader:g.save.settings.mainId,animal:p?.d.species,name:p?.name,mini:PP.isMinimal()};
    });
    const id=report.start.id;
    assert(id);assert.deepEqual(report.start,{blank:true,version,owned:1,id,starter:id,leader:id,animal:'cat',name:'榛果',mini:true});
    await shot('00-invitation');
    // 另一套完整经历测试负责 V / Tab / Q 四页实操。这里独立验「跳过」仍可立即探索。
    await click('[data-guide=skip]');await wait(()=>!PP.GUIDE.active()&&!PP.ui.modalOpen());
    await enter();await el('.walk-invite [data-start=walk]').waitFor();
    await shot('00-walk');await click('.walk-invite [data-walk-pause]');
    await wait(()=>!PP.onboard.waiting()&&!PP.firstWalk.active());
    report.driver=await js(()=>{
      const gl=PP.g3.canvas().getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info');
      return ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'';
    });
    assert(report.driver&&!/swiftshader|llvmpipe|software|basic render|WARP/i.test(report.driver),report.driver);
    assert.equal(await js(()=>PP.isle.fpState().p.d.id),id);
    if(fieldRoute){
      const begin=Date.now();await section('field');await pick('garden');await shot('01-first-garden');
      const go=await js(()=>PP.journal.plan().rows[0].acts[0]);
      assert.equal(go.value,'garden');assert.equal(go.goal,7110);
      await click('[data-kind=go]','去1号地');await walk('garden','country',7110);
      const stock=await js(()=>{
        if(PP.journal.mine().length!==1||PP.journal.has('garden'))throw Error('新手尚未播种就获得了田园经历');
        return PP.econ.count('s_carrot');
      });
      await press('e');await click('.jr-seeds [data-k=s_carrot]');
      await wait(()=>PP.econ.plotInfo(0)?.crop==='carrot'&&PP.journal.has('garden'));
      report.garden=await js(()=>{
        const j=PP.journal,entry=j.read().rows.find(x=>x.kind==='plant');
        return {first:entry?.text,actor:entry?.pet,place:entry?.place,seeds:PP.econ.count('s_carrot'),adopted:j.mine().length};
      });
      assert.equal(report.garden.seeds,stock-1);assert.equal(report.garden.adopted,1);
      assert.equal(report.garden.actor,id);assert.equal(report.garden.place,'garden');
      await openBook();await shot('02-working');
      if(roam){
        await section('picnic');await pick('garden');await click('.jr-pantry [data-kind=pack]');
        const packed=await js(()=>PP.journal.picnic.basket()[0].id);
        report.adopt=await invite('银杏');
        report.retarget=await js(()=>{
          const q=PP.journal.activePet(),s=PP.G.save.settings;
          return {name:q?.name,same:q&&s.miniMain===q.d.id&&s.mainId===q.d.id&&PP.isle.fpState().p===q,
            fp:PP.isle.fpOn(),place:PP.journal.here(),wild:!!q?.d.wild};
        });
        assert.deepEqual(report.retarget,{name:'银杏',same:true,fp:true,place:'garden',wild:false});
        await section('picnic');await pick('garden');await shot('03-new-guide');
        await click('[data-kind=spread]','铺开野餐布');
        await shot('04-here');await click('[data-kind=eat]');
        await click('[data-jr=photo]');await shot('05-summer');
        report.first=await js(()=>{
          const j=PP.journal,r=j.read(),photo=r.photos[0];
          return {foods:photo.food,person:photo.name,place:photo.place,shot:photo.shot?.length,matched:photo.matched,
            basket:r.basket.length,timeline:r.rows.slice().reverse().map(x=>x.kind)};
        });
        assert.deepEqual(report.first.foods,[packed]);assert.equal(report.first.person,'银杏');
        assert.equal(report.first.place,'garden');assert(report.first.shot>100);assert.equal(report.first.basket,0);
        assert(report.first.timeline.indexOf('plant')>=0&&report.first.timeline.indexOf('plant')<report.first.timeline.indexOf('adopt'));
        assert.deepEqual(errors,[]);report.ms=Date.now()-begin;report.passed=true;
        write();console.log(JSON.stringify(report,null,2));return;
      }
      await section('meal');await pick('carrotsoup');
      await shot('03-ready');await click('[data-kind=go]','去厨房');
      await wait(()=>!PP.isle.dest()&&!!document.querySelector('[data-cook=carrotsoup]'),null,75000);
      await shot('04-kitchen');await click('[data-cook=carrotsoup]');
      report.soup=await kitchenSteps(page,{recipe:'carrotsoup',onReady:phase=>shot('04-kitchen-'+phase)});
      assert.equal(await js(()=>PP.econ.count('carrot')),0);assert.equal(await js(()=>PP.econ.count('d_carrotsoup')),1);
      await section('meal');await pick('carrotsoup');await shot('05-soup');await click('[data-kind=pack]','装一份');
      assert.equal(await js(()=>PP.journal.picnic.basket()[0].id),'d_carrotsoup');
      await shot('06-carry');report.adopt=await invite('豆花');
      assert.equal(report.adopt.where,'castle');await section('picnic');await pick('castle');
      await shot('06-invite');await click('[data-kind=spread]','铺开野餐布');
      await shot('07-on-the-mat');await click('[data-kind=eat]');
      await click('[data-jr=photo]');await shot('08-memory');
      report.first=await js(()=>{
        const j=PP.journal,r=j.read();
        if(!r.photos?.length||r.photos[0].name!=='豆花'||j.picnic.basket().length)throw Error('分享失败');
        if(PP.econ.E().quest||PP.econ.E().starter)throw Error('旧委托仍在');
        return {foods:r.photos[0].food,timeline:r.rows.slice().reverse().map(x=>x.kind),places:j.places()};
      });
      assert(report.first.timeline.indexOf('plant')>=0&&report.first.timeline.indexOf('plant')<report.first.timeline.indexOf('adopt'));
      assert.deepEqual(report.first.foods,['d_carrotsoup']);assert.deepEqual(errors,[]);
      report.ms=Date.now()-begin;report.passed=true;write();
      console.log(JSON.stringify(report,null,2));return;
    }
    const prior=await js(()=>PP.journal.read().rows||[]);
    await section('fish');
    // 展开世界在城堡。钓场默认跟随身处的水域，仍可直接选溪湾。
    assert.deepEqual(await js(()=>[PP.journal.here(),PP.journal.plan().select.id]),['castle','castle']);
    await shot('01-pool');await pick('brook');
    assert.equal(await js(()=>PP.journal.plan().select.id),'brook');
    assert.deepEqual(await js(()=>PP.journal.read().rows||[]),prior,'仅浏览钓场就写入进度');
    assert.equal(prior.length,0);
    await shot('01-water');
    report.adopt=await invite('小绒');
    await shot('02-companion');
    report.topics=await js(()=>{
      const j=PP.journal;
      return Object.keys(j.hints).map(k=>{
        const p=j.plan(k);
        if(!p.title || !p.rows || JSON.stringify(p).includes('undefined'))throw Error('内容不完整 '+k);
        return [k,p.rows.length];
      });
    });
    const inspect=await js(()=>{
      const J=PP.journal,from=JSON.stringify([J.read().rows,J.count('fish'),J.places()]);
      const elapsed={},errors=[],select=t=>document.querySelector(t);
      for(const topic of ['field','travel','fish','home','meal','picnic']){
        select('[data-topic='+topic+']').click();
        const optionIds=Array.from(select('[data-pick]').options,x=>x.value);
        const begin=performance.now();
        for(const id of optionIds){
          const p=select('[data-pick]');p.value=id;p.dispatchEvent(new Event('change',{bubbles:true}));
          const txt=select('.jr-leaf').innerText;
          if(/undefined|NaN|null/.test(txt)||!select('[data-pick]')||select('[data-pick]').value!==id)
            errors.push(topic+' '+id+' '+txt.slice(0,80));
        }
        elapsed[topic]=[optionIds.length,Math.round(performance.now()-begin)];
      }
      if(from!==JSON.stringify([J.read().rows,J.count('fish'),J.places()]))throw Error('浏览改动了地点进度或金钱');
      for(const [k,id]of Object.entries({field:'garden',fish:'brook',meal:'milkbread',home:'forest',picnic:'desktop',travel:'forest'}))
        J.choose(k,id);
      return {errors,elapsed};
    });
    assert.deepEqual(inspect.errors,[]);report.browse=inspect.elapsed;
    for(const topic of ['field','meal','home','city','travel','picnic']){
      await click('[data-topic='+topic+']');
      await layout();await shot('03-'+topic);
    }
    // 两份不同口味的小食。退到小景，关闭再用同一条可见路径回来。
    await click('.jr-pantry [data-kind=pack]',await js(()=>PP.journal.item('biscuit')));
    await click('.jr-pantry [data-kind=pack]',await js(()=>PP.journal.item('carrot')));
    assert.deepEqual(await js(()=>PP.journal.picnic.basket().map(x=>x.id)),['biscuit','carrot']);
    await desktop();await shot('04-basket');
    const saved=await js(()=>JSON.stringify(PP.journal.read().basket));
    await click('[data-kind=spread]','铺开野餐布');await shot('05-spread');
    await press('Escape');await el('.journal-book').waitFor({state:'detached'});
    assert.equal(await js(()=>JSON.stringify(PP.journal.read().basket)),saved);
    await desktop();
    await click('[data-kind=spread]','铺开野餐布');await click('[data-kind=eat]');
    await shot('06-tasted');
    await click('[data-kind=eat]');await click('[data-jr=photo]');
    await click('[data-caption]');
    await page.keyboard.insertText('初见的饼干');
    await page.keyboard.press('n');
    await page.keyboard.press('Enter');
    assert.equal(await js(()=>PP.journal.read().photos[0].caption),'初见的饼干n');
    await js(()=>{const input=document.querySelector('[data-caption]');input.focus();input.select();});
    await page.keyboard.insertText('初见的饼干');
    await page.keyboard.press('Enter');
    await click('[data-kind=favorite]');await shot('07-album');
    report.photo=await js(()=>{
      const j=PP.journal.read(),c=j.photos[0];
      if(!c.star||c.shot||c.food.length!==2||j.rows.filter(r=>r.kind==='picnic').length!==1||j.rows.some(r=>r.kind==='feed'))
        throw Error('影集结算错误');
      return {foods:c.food,place:c.place,reply:c.reply};
    });
    await click('[data-kind=repeat]');
    await click('[data-page=history]');await shot('08-history');
    await click('[data-page=today]');
    report.variants=[];
    for(const [width,height] of [[360,566],[648,406],[816,611]]){
      await page.setViewportSize({width,height});await wait(()=>PP.G.W===innerWidth&&PP.G.H===innerHeight);
      for(const k of ['picnic','meal','fish','home','city','travel','desk','field']){
        await section(k);report.variants.push({page:k,...await layout()});
        if(['picnic','city'].includes(k))await shot('09-'+width+'-'+k);
      }
      await section('picnic');await click('[data-kind=spread]','铺开野餐布');
      report.variants.push({page:'spread',...await layout()});
      await shot('09-'+width+'-spread');await click('[data-jr=close]');
      await el('.journal-book').waitFor({state:'detached'});
      // 恢复普通桌面宽度再经过同一入口，下一轮只改变可用面积。
      await page.setViewportSize({width:1000,height:684});await wait(()=>PP.G.W===innerWidth&&PP.G.H===innerHeight);
      if(width!==816)await desktop();
    }
    await enter();await section('picnic');await pick('orchard');
    await click('[data-kind=go]','去'+await js(()=>PP.journal.name('orchard')));
    await wait(()=>PP.isle.fpOn()&&PP.isle.dest()==='orchard',null,61000);
    assert.equal(await js(()=>PP.journal.has('orchard')),false,'传送就算经历');
    await openBook();
    await shot('10-arrival');
    await click('[data-kind=spread]','铺开野餐布');
    await shot('11-place');
    await click('[data-kind=eat]');
    await js(()=>{
      if(!PP.journal.has('orchard')||!PP.journal.read().photos[0].shot)throw Error('实地野餐没有留下回忆或照片');
    });
    await shot('12-taste');
    const original=await js(()=>PP.journal.read().photos[0].shot);
    await click('[data-jr=camera]');await click('[data-camera=in]');
    await page.keyboard.press('ArrowLeft');await click('[data-camera=back]');
    assert.equal(await js(()=>PP.journal.read().photos[0].shot),original);
    await click('[data-jr=camera]');
    const point=await js(()=>{const r=document.querySelector('.jr-frame').getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2];});
    await page.mouse.move(...point);await page.mouse.down();await page.mouse.move(point[0]+87,point[1]-31,{steps:5});await page.mouse.up();
    await page.mouse.wheel(0,-132);await page.keyboard.press('ArrowRight');
    await shot('12-zoom');
    await click('[data-camera=save]');
    assert.notEqual(await js(()=>PP.journal.read().photos[0].shot),original);
    await click('[data-jr=photo]');await shot('13-photos');
    const field=await js(()=>document.querySelector('.jr-souvenir:has([data-kind=remember]) input')?.dataset.caption);
    assert(field);
    await click('[data-caption="'+field+'"]');
    await page.keyboard.insertText('和小绒在果园的第一顿野餐');
    await page.keyboard.press('Enter');await shot('13-signed');
    await click('[data-kind=remember]');await shot('14-home');
    assert(await js(()=>PP.journal.memory('orchard').endsWith('和小绒在果园的第一顿野餐')));
    report.regions=await js(()=>{
      if(PP.isle.fpState().picnic)throw Error('坐姿没有释放');
      const j=PP.journal,r=j.read(),photos=r.photos.map(x=>({place:x.place,star:x.star,size:x.shot?.length||0}));
      return {places:j.places(),rows:r.rows.length,photos,catalog:PP.SOUVENIR?.catalog().length,pantry:r.basket.length};
    });
    // 选购沿用旅行灯缺料清单，走到真实柜台再按 E。没有把购买或材料直接写入存档。
    const lamp=await js(()=>{
      const q=PP.SOUVENIR.catalog().find(x=>x.place==='orchard');
      return {name:q.name,materials:q.materials,cash:PP.journal.count('fish')};
    });
    let spent=0;const purchases=[];
    for(const [material,n] of Object.entries(lamp.materials)){
      const shop=await js(id=>{
        const j=PP.journal,offer=j.plan().rows.flatMap(r=>r.acts).find(a=>a.kind==='shop');
        return {id:offer?.value,pk:PP.METRO.source(id)?.pk,before:j.count(id),cash:j.count('fish')};
      },material);
      assert.equal(shop.id,material,'缺料页的下一件与灯所需的材料不符');assert.equal(shop.before,0);
      await click('.jr-offer [data-kind=shop]');await walk('metro','harbor',shop.pk);
      if(!purchases.length)assert(!await js(()=>PP.journal.has('metro')),'进城就算经历');
      await press('e');await el('.metro-book [data-bay="sel:'+material+'"][aria-pressed=true]').waitFor();
      for(let k=1;k<=n;k++){
        await click('.metro-book [data-bay=buy]');
        await wait(([id,want])=>PP.journal.count(id)===want,[material,k]);
      }
      const receipt=await js(id=>{
        const j=PP.journal;
        return {item:id,count:j.count(id),cash:j.count('fish'),last:j.read().rows[0].id,stamped:j.has('metro')};
      },material);
      assert(receipt.stamped);assert.equal(receipt.last,material);
      assert.equal(receipt.count,n);assert(shop.cash>receipt.cash);
      spent+=shop.cash-receipt.cash;purchases.push(receipt);
      await press('Escape');await el('.metro-book').waitFor({state:'detached'});
      await section('home');await pick('orchard');
    }
    assert.equal(await js(()=>PP.journal.count('fish')),lamp.cash-spent);
    report.metropolis={paid:spent,materials:lamp.materials,lamp:lamp.name,purchases};
    await shot('15-ready');await click('[data-kind=build]');
    await click('[data-finish="1"]');await click('[data-glaze="1"]');await shot('16-craft');
    await click('[data-do=make]');
    await js(()=>{
      const v=PP.SOUVENIR.catalog().find(x=>x.place==='orchard'),j=PP.journal,r=j.read().rows[0];
      if(!v.owned || v.placed || r.kind!=='build' || !r.text.includes(v.name) || r.text.includes('摆进'))throw Error('制作与放置混淆');
    });
    await js(()=>{
      const obs=new MutationObserver(ms=>{for(const m of ms)for(const el of m.addedNodes)if(el.classList?.contains('toast'))window.furnitureReport.push(el.textContent);});
      window.furnitureReport=[];window.furnitureObserver=obs;
      obs.observe(document.querySelector('#ui'),{childList:true});
      const j=PP.journal,note=j.note;
      window.placementTimes={};
      document.addEventListener('click',()=>{window.placementTimes.start=performance.now();},{capture:true,once:true});
      window.placementEnd=()=>{j.note=note;};
      j.note=(kind,data)=>{
        if(kind==='visit'||kind==='place')window.placementTimes[kind]=performance.now();
        return note(kind,data);
      };
    });
    await click('[data-do=place]');
    try{
      await page.waitForFunction(()=>!PP.isle.dest() && PP.SOUVENIR.catalog().find(x=>x.place==='orchard').placed,
        null,{polling:100,timeout:80000});
    }catch(error){
      console.error('放灯失败',await js(()=>{
        const i=PP.isle,v=PP.SOUVENIR.catalog().find(x=>x.place==='orchard'),layout=PP.FURN.layout(PP.econ.E());
        return {destination:i.dest(),fp:i.fpOn(),edit:i.furnEditing(),room:v.room,warnings:window.furnitureReport,active:!!document.querySelector('.souvenir-book'),
          total:layout.length,limit:PP.FURN.MAXN,sameRoom:layout.filter(item=>item.room===v.room).map(q=>q.f)};
      }));
      throw error;
    }finally {await js(()=>window.furnitureObserver.disconnect());}
    report.placementBreakdown=await js(()=>{
      const unblocked=performance.now();
      window.placementEnd();
      PP.debug.render();
      const {start,visit,place}=window.placementTimes;
      if(!start||!visit||!place)throw Error('缺少放灯时间标记 '+JSON.stringify(window.placementTimes));
      return {clickToCastle:Math.round(visit-start),castleToPlace:Math.round(place-visit),placeToWait:Math.round(unblocked-place),
        firstRender:Math.round(performance.now()-unblocked)};
    });
    report.placementMs=Object.values(report.placementBreakdown).reduce((sum,x)=>sum+x,0);
    await click('.furnbar [data-a=switchLamp]');
    assert.equal(await js(()=>PP.journal.econ().keepsakes.orchard.off),true);
    await click('.furnbar [data-a=switchLamp]');
    assert.equal(await js(()=>PP.journal.econ().keepsakes.orchard.off),false);
    report.lamp=await js(()=>{
      const j=PP.journal,v=PP.SOUVENIR.catalog().find(x=>x.place==='orchard');
      const rows=j.read().rows.filter(x=>['build','place','use'].includes(x.kind));
      if(rows.map(r=>r.kind).join('/')!=='use/place/build')throw Error('旅行灯经历不全 '+JSON.stringify(rows));
      return {lamp:v.name,room:v.room,events:rows.map(r=>r.text)};
    });
    report.furnbar=await js(()=>{
      const el=document.querySelector('.furnbar'),r=el.getBoundingClientRect();
      const done=el.querySelector('[data-a=done]').getBoundingClientRect();
      return {x:r.x,y:r.y,right:r.right,bottom:r.bottom,scale:getComputedStyle(el).zoom,done:done.right<PP.G.W&&done.bottom<PP.safeB()};
    });
    assert(report.furnbar.done,'布置完成按钮超出可视范围');
    await shot('17-at-home');await click('.furnbar [data-a=done]');
    await el('.furnbar').waitFor({state:'detached'});
    await openBook();await click('[data-page=history]');await shot('18-return');
    const snapshot=()=>js(()=>{
      const j=PP.journal,c=j.read(),lamp=PP.SOUVENIR.catalog().find(v=>v.place==='orchard');
      return {caption:j.memory('orchard'),photos:c.photos.map(x=>[x.key,x.caption,!!x.star,x.shot?.length||0]),
        basket:c.basket.map(o=>[o.key,o.id]),money:j.count('fish'),stamps:j.places(),room:lamp.room,placed:lamp.placed};
    });
    // 记录完整材质可用的时刻，单独核对存档与重新加载。
    const before=await js(()=>PP.g3.worldStage()),startWarm=Date.now();
    await page.waitForFunction(async()=>{
      if(!await PP.g3.fullWorld())throw Error('完整材质未能就绪');
      return true;
    },null,{polling:150,timeout:160000});
    report.preReload={before,stage:await js(()=>PP.g3.worldStage()),waitMs:Date.now()-startWarm};
    const savedState=await snapshot();
    await press('Escape');await el('.journal-book').waitFor({state:'detached'});
    await press('q');await wait(()=>PP.isMinimal()&&!PP.ui.modalOpen()&&!PP.G.isle);
    const startReload=Date.now();
    await page.reload();
    await wait(()=>window.PP?.started);
    report.reloadMs=Date.now()-startReload;
    await wait(()=>PP.isMinimal()&&!PP.mainPet().doorBusy()&&!!PP.mainPet()._stamp);
    assert(!await js(()=>window.freshJournal||PP.GUIDE.active()||PP.onboard.waiting()||PP.ui.modalOpen()));
    report.reopened=await snapshot();
    assert.deepEqual(report.reopened,savedState,'重开后手记、库存、照片或家具变化');
    assert.equal(await js(()=>PP.mainPet().d.id),report.adopt.id);
    await enter();await openBook();await click('[data-page=album]');
    await shot('19-after-reload');await press('Escape');await press('q');
    await wait(()=>PP.isMinimal()&&!PP.ui.modalOpen()&&!PP.G.isle);
    assert.deepEqual(errors,[]);report.passed=true;write();
    console.log(JSON.stringify(report,null,2));
  }catch(error){
    report.issue=String(error.stack);
    report.state=await page?.evaluate(()=>{
      const p=window.PP,f=p?.isle?.fpState?.(),h=p?.mainPet?.(),j=p?.journal;
      return {view:p?.curView?.(),tab:j?.current?.(),dest:p?.isle?.dest?.(),who:h?.name,action:h?.action,
        coordinates:f?[f.q.u,f.q.v,f.q.lv]:null,auto:!!f?.auto,goal:!!f?.mapGoal,at:f&&p.isle.fpDebug.hot()?.k,
        journal:j?.read()?.rows?.slice(0,3),focus:document.activeElement?.className,
        panel:[...document.querySelectorAll('.toast,.panel,.walk-invite,.journal-book,.metro-book,.furnbar')].map(x=>[x.className,x.innerText.slice(0,245)])};
    }).catch(String);
    write();console.error('现场',JSON.stringify(report.state));
    await page?.screenshot({path:path.join(out,'failed.png'),omitBackground:true,timeout:12000}).catch(()=>{});
    throw error;
  }finally{await browser.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
