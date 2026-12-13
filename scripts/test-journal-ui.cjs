// 只开全新的浏览器档。禁用逐帧循环，3D 只在确认硬件后由测试手动绘出需要的那几帧。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const out=path.resolve(process.argv[2]||'../Desktopia-evidence/B8journal');
const url=pathToFileURL(path.resolve(__dirname,'../renderer/index.html')).href;
const native=process.env.DESKTOPIA_GPU==='1';
async function run(){
  if(!native)throw Error('先指定 DESKTOPIA_GPU=1，禁止软件模拟');
  const browser=await chromium.launch({headless:true,executablePath:process.env.BROWSER_PATH||undefined,
    ignoreDefaultArgs:['--enable-unsafe-swiftshader'],args:['--disable-background-networking']});
  const errors=[],report={};
  fs.mkdirSync(out,{recursive:true});
  try {
    const page=await browser.newPage({viewport:{width:1080,height:760}});
    page.on('pageerror',e=>{errors.push(e.stack);console.error(e.stack);});
    page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error(m.text().slice(0,250));}});
    page.setDefaultTimeout(20000);
    await page.addInitScript(daylight=>{
      window.requestAnimationFrame=()=>0;
      if(daylight){
        const Real=Date,delta=+new Real(2026,5,12,10,45)-Real.now();
        window.Date=class extends Real{
          constructor(...a){super(...(a.length?a:[Real.now()+delta]));}
          static now(){return Real.now()+delta;}
        };
      }
      let seed=9991;Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    },process.argv.includes('--daylight'));
    const js=async (fn,v)=>page.evaluate(fn,v);
    const wait=async(fn)=>page.waitForFunction(fn,null,{polling:40});
    const click=async sel=>{
      if(sel.startsWith('[data-start=') && sel!=='[data-start=more]' && await js(()=>!!document.querySelector('#jr-other[hidden]')))await click('[data-start=more]');
      const xy=await js(s=>{
        const el=document.querySelector(s);if(!el || el.disabled)throw Error('找不到操作 '+s);
        el.scrollIntoView({block:'nearest',inline:'nearest'});
        const r=el.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2;
        if(!el.contains(document.elementFromPoint(x,y)))throw Error('点击被遮挡 '+s+' '+x+' '+y);
        return {x,y};
      },sel);
      await page.mouse.click(xy.x,xy.y);
    };
    const shot=async name=>{
      await js(()=>Promise.all(Array.from(document.images,el=>el.decode())));
      await page.screenshot({path:path.join(out,name+'.png'),animations:'disabled',timeout:10000});
    };
    const layout=async()=>{
      const geometry=await js(()=>{
        const el=document.querySelector('.journal-book'),r=el.getBoundingClientRect(),node=el.querySelector('.jr-leaf')||el;
        return {x:r.x,y:r.y,right:r.right,bottom:r.bottom,w:innerWidth,h:PP.safeB(),ow:node.scrollWidth-node.clientWidth};
      });
      assert(geometry.x>=0 && geometry.y>=0 && geometry.right<=geometry.w+.1 && geometry.bottom<=geometry.h+.1 && geometry.ow<2,JSON.stringify(geometry));
      return geometry;
    };
    await page.goto(url);
    await wait(()=>window.PP?.started);
    await js(()=>{
      const G=PP.G;
      if(G.all.some(p=>!p.d.wild))throw Error('初始档不是空档');
      PP.noWarm=true;Object.assign(G.save.settings,{sound:false,ambient:false,autoQuiet:false,weather:'sun'});
      PP.debug.render();
    });
    await wait(()=>PP.onboard.active());
    await shot('00-invitation');
    if(process.argv.includes('--field')){
      const begin=Date.now();
      await click('[data-start=field]');
      assert.equal(await js(()=>PP.journal.current()),'field');
      await shot('01-first-garden');
      report.driver=await js(()=>{
        const g=PP.g3;
        if(!g.init())throw Error('无法初始化 WebGL');
        const gl=g.canvas().getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info');
        const str=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'';
        if(!str||/swiftshader|llvmpipe|software|basic render/i.test(str))throw Error('禁止软件渲染 '+str);
        Object.assign(PP.G.save.settings,{fpKeysHide:true,fpFull:true,fpHands:true,fpMouse:false,fpDist:0,fpQ:'fine',islePix:false});
        return str;
      });
      const go=await js(()=>PP.journal.plan().rows[0].acts[0]);
      assert.equal(go.value,'garden');assert.equal(go.goal,7110);
      await click('[data-kind=go]');
      await js(()=>{
        if(!PP.F.main())throw Error('访客没有可用主角 '+JSON.stringify({pets:PP.G.pets.length,all:PP.G.all.length,isle:PP.G.isle}));
      });
      await page.waitForFunction(()=>PP.isle.fpOn()&&PP.isle.dest()==='garden',null,{polling:80,timeout:75000});
      report.garden=await js(()=>{
        const i=PP.isle,j=PP.journal,c=PP.COUNTRY;
        i.fpDebug.tick(1/60);PP.debug.render();
        if(j.mine().length||j.has('garden'))throw Error('新手步骤提前结算');
        const p=c.byPk('garden',7110),before=PP.econ.count('s_carrot');
        if(!c.perform('garden',p,'sow','s_carrot'))throw Error('访客不能种菜');
        if(!j.has('garden')||PP.econ.count('s_carrot')!==before-1)throw Error('田园物资或经历未生效');
        PP.debug.render();return {first:j.read().rows[0].text,adopted:j.mine().length};
      });
      await page.keyboard.press('n');
      await shot('02-working');
      if(process.argv.includes('--roam')){
        await click('[data-topic=picnic]');
        await click('[data-kind=pack]');
        const packed=await js(()=>PP.journal.picnic.basket()[0].id);
        await click('[data-kind=adopt]');
        await js(()=>{document.querySelector('.adopt .name').value='银杏';PP.debug.render();});
        await click('.adopt .go');
        report.retarget=await js(()=>{
          for(let i=0;i<120&&!PP.journal.activePet();i++){
            PP.debug.update(1/30);
            PP.isle.fpDebug.tick(1/30);
          }
          PP.debug.render();
          const q=PP.journal.activePet(),s=PP.G.save.settings;
          return {name:q?.name,same:q&&s.miniMain===q.d.id&&s.mainId===q.d.id&&PP.isle.fpState().p===q,
            fp:PP.isle.fpOn(),place:PP.journal.here(),wild:!!q?.d.wild};
        });
        assert.deepEqual(report.retarget,{name:'银杏',same:true,fp:true,place:'garden',wild:false});
        await page.keyboard.press('n');await shot('03-new-guide');
        await click('[data-kind=spread]');
        await js(()=>{PP.isle.fpDebug.tick(1/60);PP.debug.render();});
        await shot('04-here');await click('[data-kind=eat]');
        await click('[data-jr=photo]');await shot('05-summer');
        report.first=await js(()=>{
          const j=PP.journal,r=j.read(),photo=r.photos[0];
          return {foods:photo.food,person:photo.name,place:photo.place,shot:photo.shot?.length,matched:photo.matched,
            basket:r.basket.length,timeline:r.rows.slice().reverse().map(x=>x.kind)};
        });
        assert.deepEqual(report.first.foods,[packed]);assert.equal(report.first.person,'银杏');
        assert.equal(report.first.place,'garden');assert(report.first.shot>100);assert.equal(report.first.basket,0);
        assert.deepEqual(errors,[]);report.ms=Date.now()-begin;
        fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));
        console.log(JSON.stringify(report,null,2));return;
      }
      await click('[data-topic=meal]');
      await js(()=>{const el=document.querySelector('[data-pick]');el.value='carrotsoup';el.dispatchEvent(new Event('change',{bubbles:true}));});
      await shot('03-ready');await click('[data-kind=go]');
      await page.waitForFunction(()=>!PP.isle.dest()&&document.querySelector('[data-cook=carrotsoup]'),null,{polling:80,timeout:75000});
      await js(()=>PP.debug.render());
      await shot('04-kitchen');await click('[data-cook=carrotsoup]');
      await js(()=>{
        if(PP.econ.count('carrot')||PP.econ.count('d_carrotsoup')!==1)throw Error('厨房结算有误');
        PP.ui.closePanel();PP.menuRun('journal');
      });
      await shot('05-soup');await click('[data-kind=pack]');
      assert.equal(await js(()=>PP.journal.picnic.basket()[0].id),'d_carrotsoup');
      await shot('06-carry');await click('[data-kind=adopt]');
      await js(()=>{document.querySelector('.adopt .name').value='豆花';PP.debug.render();});
      await click('.adopt .go');
      report.adopt=await js(()=>{
        if(PP.isle.fpOn())PP.isle.fpDebug.tick(1/60);
        for(let n=0;n<180&&!PP.journal.activePet();n++)PP.debug.update(1/30);
        PP.debug.render();
        PP.journal.open('picnic','castle');
        const q=PP.journal.main(),j=PP.journal;
        const state={name:q?.name,active:!!j.activePet(),visible:PP.G.pets.includes(q),hidden:q?.isleHide,door:q?.inDoor,
          trip:q?.d.trip,outing:!!q?.outing,mode:q?.action,fp:PP.isle.fpOn(),actions:j.plan().rows.map(row=>row.acts.map(a=>a.kind))};
        if(!state.active)throw Error('俯瞰视角邀请失败 '+JSON.stringify(state));
        return state;
      });
      await shot('06-invite');
      if(!await js(()=>PP.isle.fpOn())){
        await click('[data-kind=go]');
        await wait(()=>PP.isle.fpOn());await js(()=>{PP.isle.fpDebug.tick(1/60);PP.debug.render();});
        await page.keyboard.press('n');
      }
      await click('[data-kind=spread]');
      await js(()=>{PP.isle.fpDebug.tick(1/60);PP.debug.render();});
      await shot('07-on-the-mat');await click('[data-kind=eat]');
      await click('[data-jr=photo]');await shot('08-memory');
      report.first=await js(()=>{
        const j=PP.journal,r=j.read();
        if(!r.photos?.length||r.photos[0].name!=='豆花'||j.picnic.basket().length)throw Error('分享失败');
        if(PP.econ.E().quest||PP.econ.E().starter)throw Error('旧委托仍在');
        return {foods:r.photos[0].food,timeline:r.rows.slice().reverse().map(x=>x.kind),places:j.places()};
      });
      assert(report.first.timeline.indexOf('plant')<report.first.timeline.indexOf('adopt'));
      assert.deepEqual(report.first.foods,['d_carrotsoup']);assert.deepEqual(errors,[]);
      report.ms=Date.now()-begin;
      fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));
      console.log(JSON.stringify(report,null,2));return;
    }
    await click('[data-start=fish]');
    assert.equal(await js(()=>PP.journal.current()),'fish');
    assert.equal(await js(()=>PP.journal.plan().select.id),'brook');
    assert.equal(await js(()=>PP.journal.read().rows?.length||0),0);
    await shot('01-water');
    await click('[data-topic=desk]');
    await click('[data-kind=adopt]');
    await js(()=>{document.querySelector('.adopt .name').value='小绒';PP.debug.render();});
    await click('.adopt .go');
    report.adopt=await js(()=>{
      const p=PP.mainPet();
      if(p.name!=='小绒')throw Error('认养失败');
      const j=PP.journal;
      if(j.read().rows[0].kind!=='adopt')throw Error('认养没有记一笔');
      for(let n=0;n<180&&!j.activePet();n++)PP.debug.update(1/30);
      if(!j.activePet())throw Error('伙伴没有走出小门');
      PP.debug.render();
      PP.menuRun('journal');
      return {name:p.name,where:j.here(),present:!!j.activePet(),all:PP.G.pets.length};
    });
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
    await click('[data-kind=pack]');await click('.jr-pantry [data-kind=pack]:last-child');
    await shot('04-basket');
    const saved=await js(()=>JSON.stringify(PP.journal.read().basket));
    await click('[data-kind=spread]');await shot('05-spread');
    await page.keyboard.press('Escape');
    assert.equal(await js(()=>document.querySelectorAll('.journal-book').length),0);
    assert.equal(await js(()=>JSON.stringify(PP.journal.read().basket)),saved);
    await js(()=>PP.menuRun('journal'));
    await click('[data-kind=spread]');await click('[data-kind=eat]');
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
    for(const [width,height] of [[360,566],[648,406],[816,611]]){
      await page.setViewportSize({width,height});await js(()=>PP.debug.render());
      for(const k of ['picnic','meal','fish','home','city','travel','desk','field']){
        await click('[data-topic='+k+']');
        await layout();
        if(['picnic','city'].includes(k))await shot('09-'+width+'-'+k);
      }
      await click('[data-topic=picnic]');await click('[data-kind=spread]');
      await layout();await shot('09-'+width+'-spread');await click('[data-jr=close]');
      await js(()=>PP.menuRun('journal'));
    }
    await page.setViewportSize({width:1000,height:684});
    report.driver=await js(async()=>{
      PP.journal.dismiss();const g=PP.g3;
      if(!g.init())throw Error('无法初始化 WebGL');
      const gl=g.canvas().getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info');
      const str=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'';
      if(!str||/swiftshader|llvmpipe|software|basic render/i.test(str))throw Error('禁止软件渲染 '+str);
      Object.assign(PP.G.save.settings,{fpKeysHide:true,fpFull:true,fpHands:true,fpMouse:false,fpFov:78,fpDist:0,isleBg:true,fpQ:'fine',islePix:false});
      await PP.HORIZON?.prepare(null).ready;
      PP.setView('isle');PP.syncPets();PP.isle.sync();PP.isle.fpStart();PP.debug.render();
      return str;
    });
    await page.keyboard.press('n');
    await click('[data-topic=picnic]');
    await js(()=>{
      const el=document.querySelector('[data-pick]');el.value='orchard';el.dispatchEvent(new Event('change',{bubbles:true}));
    });
    await click('[data-kind=go]');
    await wait(()=>PP.isle.fpOn()&&PP.isle.dest()==='orchard');
    await js(()=>{
      PP.isle.fpDebug.tick(1/60);PP.debug.render();
      if(PP.journal.has('orchard'))throw Error('传送就算经历');
    });
    await page.keyboard.press('n');
    await shot('10-arrival');
    await click('[data-kind=spread]');
    await js(()=>{PP.isle.fpDebug.tick(1/60);PP.debug.render();});
    await shot('11-place');
    await click('[data-kind=eat]');
    await js(()=>{
      if(!PP.journal.has('orchard')||!PP.journal.read().photos[0].shot)throw Error('实地野餐没有留下回忆或照片');
      PP.debug.render();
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
    await click('[data-kind=shop]');
    await wait(()=>PP.isle.fpOn()&&PP.isle.dest()==='metro');
    report.metropolis=await js(()=>{
      PP.isle.fpDebug.tick(1/60);PP.debug.render();
      const M=PP.METRO,j=PP.journal,v=PP.SOUVENIR.catalog().find(x=>x.place==='orchard');
      if(j.has('metro'))throw Error('进城就算经历');
      const prior=j.count('fish');
      let paid=0;
      for(const [id,n]of Object.entries(v.materials)){
        const s=M.source(id),r=M.buy(M.view(s.pk),id,n);
        if(!r.ok)throw Error('工房购料失败 '+r.why);
        paid+=r.total;
        if(!j.has('metro')||j.read().rows[0].id!==id)throw Error('城市交易没有写入手记 '+id);
      }
      if(prior-paid!==j.count('fish'))throw Error('购料核算出错');
      return {paid,materials:v.materials,lamp:v.name};
    });
    await page.keyboard.press('n');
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
    report.lamp=await js(()=>{
      PP.debug.render();const s=PP.SOUVENIR,j=PP.journal,v=s.catalog().find(x=>x.place==='orchard');
      if(!s.toggle('orchard')||!s.toggle('orchard'))throw Error('灯光切换失败');
      const rows=j.read().rows.filter(x=>['build','place','use'].includes(x.kind));
      if(rows.map(r=>r.kind).join('/')!=='use/place/build')throw Error('旅行灯经历不全 '+JSON.stringify(rows));
      return {lamp:v.name,room:v.room,events:rows.map(r=>r.text)};
    });
    await js(()=>{for(let i=0;i<24;i++)PP.debug.update(1/30);PP.debug.render();});
    report.furnbar=await js(()=>{
      const el=document.querySelector('.furnbar'),r=el.getBoundingClientRect();
      const done=el.querySelector('[data-a=done]').getBoundingClientRect();
      return {x:r.x,y:r.y,right:r.right,bottom:r.bottom,scale:getComputedStyle(el).zoom,done:done.right<PP.G.W&&done.bottom<PP.safeB()};
    });
    await shot('17-at-home');
    await js(()=>PP.journal.open('history'));await shot('18-return');
    const snapshot=()=>js(()=>{
      const j=PP.journal,c=j.read(),lamp=PP.SOUVENIR.catalog().find(v=>v.place==='orchard');
      return {caption:j.memory('orchard'),photos:c.photos.map(x=>[x.key,x.caption,!!x.star,x.shot?.length||0]),
        basket:c.basket.map(o=>[o.key,o.id]),money:j.count('fish'),stamps:j.places(),room:lamp.room,placed:lamp.placed};
    });
    const savedState=await snapshot();
    await js(()=>{PP.journal.dismiss();PP.setView('band');PP.save.write();});
    await page.reload();
    await wait(()=>window.PP?.started);
    report.reopened=await snapshot();
    assert.deepEqual(report.reopened,savedState,'重开后手记、库存、照片或家具变化');
    await js(()=>{PP.debug.render();PP.journal.open('album');});
    await shot('19-after-reload');
    assert.deepEqual(errors,[]);
    fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));
    console.log(JSON.stringify(report,null,2));
  } finally {await browser.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
