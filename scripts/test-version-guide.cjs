// 模拟桌面存档桥接、真实鼠标和按键。临时浏览器无网络、无玩家文件。
// --crystal 复测球面实操，指定 DESKTOPIA_GPU=1 时用硬件。--world --crystal 在硬件上连测。
// --crystal --mill 继续从手记走到风车磨坊，以第一人称重看指南，拖到最窄方窗再核地图。
'use strict';
const {runPlaytest}=require('./playtest-browser.cjs');
const guideBounds=require('./guide-bounds.cjs');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const dir=path.resolve(process.argv[2]),world=process.argv.includes('--world'),mac=process.argv.includes('--mac');
const crystal=process.argv.includes('--crystal');
const slow=process.argv.includes('--slow');
assert(!slow||world,'慢启动实操搭配 --world');
const mill=process.argv.includes('--mill');
assert(!mill||crystal,'磨坊回归从水晶球收回后开始，请同时指定 --crystal');
const native=world||crystal&&process.env.DESKTOPIA_GPU==='1';
const screenshots=[],checks=[],insets=[];
fs.mkdirSync(dir,{recursive:true});
function evidence(){fs.writeFileSync(path.join(dir,'evidence.json'),JSON.stringify({world,mac,crystal,native,slow,checks,screenshots,insets},null,2));}
const step=(what)=>{checks.push(what);evidence();};
runPlaytest(async page=>{
  page.setDefaultTimeout(17500);
  const gl=[];
  page.on('crash',()=>console.error('page crashed'));
  page.on('console',m=>{if(/context.*lost|webgl.*(error|reset|restore)/i.test(m.text()))gl.push(m.text().slice(0,280));});
  const js=(fn,arg)=>page.evaluate(fn,arg),el=s=>page.locator(s),button=k=>el('[data-guide='+k+']');
  const opened=()=>el('.sf-guide').waitFor({state:'visible'}),shut=()=>el('.sf-guide').waitFor({state:'detached'});
  const read=()=>js(()=>JSON.parse(localStorage.getItem('installation')));
  const handoffs=[];
  const point=async name=>{
    handoffs.push(await js(name=>{const s=JSON.parse(localStorage.getItem('installation')||'null');return {name,app:PP.APP_VERSION,v:localStorage.getItem('build'),stored:s?.settings?.guideVersion,loaded:PP.G.save.settings.guideVersion,pet:PP.mainPet()?.d.name,raw:s?.pets?.[0]?.name,read:window.lastRead};},name));
    fs.writeFileSync(path.join(dir,'opens.json'),JSON.stringify(handoffs,null,2));
  };
  const shot=async name=>{
    await js(()=>document.getAnimations().filter(a=>a.effect?.getTiming().iterations!==Infinity).forEach(a=>a.finish()));
    await page.screenshot({path:path.join(dir,name+'.png')});screenshots.push(name);evidence();
  };
  const fresh=async (v='')=>{
    if(v)await js(v=>{localStorage.setItem('build',v);},v);
    await point('before');
    await page.reload();
    await page.waitForFunction(()=>PP?.started&&PP.APP_VERSION===localStorage.getItem('build'),null,{polling:60});
    await point('after');
  };
  const menu=async()=>{
    await js(()=>PP.menuRun('settings'));
    await el('[data-t=base]').click();await el('[data-r=guide]').click();
    await opened();
  };
  const clip=async()=>{
    const c=await js(()=>{
      const panel=document.querySelector('.sf-guide'),r=panel.getBoundingClientRect();
      const rows=[panel,...panel.querySelectorAll('button,.body,.dg-book,.dg-art,p,h2')].filter(b=>b.clientWidth>0&&b.scrollWidth>b.clientWidth+3)
        .map(b=>[b.className||b.textContent.slice(0,12),b.clientWidth,b.scrollWidth]);
      const body=panel.querySelector('.body').getBoundingClientRect();
      const next=panel.querySelector('[data-guide=next]').getBoundingClientRect();
      const leaf=panel.querySelector('.dg-leaf'),note=leaf.querySelector('.dg-aside'),range=document.createRange();
      range.selectNodeContents(note);
      const bottom=range.getBoundingClientRect().bottom,limit=leaf.getBoundingClientRect().bottom;
      const readable=bottom<=limit+1||innerHeight<258&&getComputedStyle(leaf).overflowY==='auto'&&bottom-limit<=leaf.scrollHeight-leaf.clientHeight+1;
      return {rows,fit:readable&&next.bottom<=body.bottom+1&&next.top>=body.top-1&&r.left>=-1&&r.top>=-1&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1,alerts:document.querySelectorAll('.walk-card,.updchip').length};
    });
    assert.deepEqual(c,{rows:[],fit:true,alerts:0});step('sheet '+page.viewportSize().width+' page '+await el('.dg-book').getAttribute('data-page'));
    const index=Number(await el('.dg-book').getAttribute('data-page')),copy=await el('.dg-book').innerText();
    const hidden=await js(index=>{
      const host=document.querySelector('.sf-guide'),main=PP.mainPet(),G=PP.G;
      if(G.isle||G.bar||G.save.settings.mode!=='mini')return [];
      const r=host.getBoundingClientRect(),errors=[];
      if(!index&&main&&(host.visitor!==main||!host.querySelector('.dg-habitat[data-sheet]')))errors.push('首页缺少主角或栖地');
      for(const p of G.pets){
        const b=PP.F.spriteBounds(p);
        if(!b||p.held||p.inDoor||p.outing||p.inDen)continue;
        const over=b.left<r.right&&b.top<r.bottom&&b.right>r.left&&b.bottom>r.top;
        if(!over&&(index||p!==main))continue;
        if(!PP.ui.atPortrait(p)||PP.F.petBounds(p)||p.hit(p.x,p.y-10))errors.push('画册下残留'+p.d.species);
      }
      return errors;
    },index);
    assert.deepEqual(hidden,[],'画面下没有半头、重复伙伴和不可见点击区');
    for(const phrase of [['双击它看才艺'],['指向桌宠','展开世界','水晶球用滚轮缩放','双击展开','按 P 选「水晶球」','方窗边缘','拖动视角'],['W A S D','按 V','旅行','生活手记','潮汐线车站','上车看海'],['按 Q 回桌面','保留地点','按回车可折返','工作模式']][index]){
      assert(copy.includes(phrase),'第 '+(index+1)+' 页缺少操作说明 '+phrase);
    }
  };
  const next=()=>button('next').click();
  try{
    await opened();assert.equal((await read()).settings.guideVersion,'0.45.0-beta.1');
    assert.equal((await read()).pets[0].species,'cat');
    step('first open without save');await clip();await shot('a-welcome');
    await button('pat').click();assert.match(await el('.dg-aside').innerText(),/榛果/);
    step('greet');await shot('b-pat');
    await next();await clip();await page.keyboard.press('ArrowRight');await clip();
    await page.keyboard.press('ArrowLeft');assert.equal(await el('.dg-book').getAttribute('data-page'),'1');
    await button('skip').click();await shut();step('arrow keys and skip');
    await fresh();await page.waitForTimeout(750);assert.equal(await el('.sf-guide').count(),0);step('same version silent');
    for(const [w,h] of [[350,342],[320,258],[768,590],[1240,769]]){
      await page.setViewportSize({width:w,height:h});await menu();
      for(let i=0;i<4;i++){await clip();if(w<=350||w===1240)await shot('page-'+w+'-'+i);if(i<3)await next();}
      await button('skip').click();await shut();
      assert(await el('.sf-main').isVisible());assert.equal(await js(()=>document.activeElement.dataset.r),'guide');
      await page.keyboard.press('Escape');await el('.sf-main').waitFor({state:'detached'});
      step('settings round trip '+w);
    }
    const hero=await js(()=>{
      const s=PP.G.save.settings;s.quiet=true;
      PP.mainPet().d.name='茶栗';
      PP.save.write();return s.mainId;
    });
    await fresh('0.45.0-beta.2');await opened();await shot('c-update');
    await point('visible');
    let copy=await read();assert.equal(copy.settings.guideVersion,'0.45.0-beta.2');assert.equal(copy.settings.quiet,true);
    assert.equal(copy.settings.mainId,hero);assert.equal(copy.pets[0].name,'茶栗');assert.match(await el('.dg-text h2').innerText(),/接着走/);
    step('update while quiet retains pet');await el('.sf-guide .bar .x').click();await shut();
    await fresh();await page.waitForTimeout(800);assert.equal(await el('.sf-guide').count(),0);step('closed version stays closed');
    await fresh('0.45.0');await opened();await next();await page.keyboard.press('Escape');
    assert.equal(await el('.dg-book').getAttribute('data-page'),'0');step('beta to stable, escape back');
    if(world){
      await js(()=>{PP.G.save.settings.quiet=false;PP.G.save.settings.fpFull=true;});
      if(slow){
        // 使用真实按钮、输入处理和建模器。取消试验不启动巨型网格，之后再让实际准备结果迟到。
        await js(()=>{
          const I=PP.isle,original=I.arrivalPrep;
          window.cancelled=0;
          I.arrivalPrep=()=>({landReady:false,step:()=>false,stop:()=>window.cancelled++});
          window.holdScene=()=>{
            I.arrivalPrep=(...xs)=>{
              const real=original(...xs),at=performance.now();
              window.arrivalAt=at;
              return {
                get landReady(){return real?.landReady??true;},
                stop:()=>real?.stop(),
                step:()=>performance.now()-at>14750&&(real?.step()??true)
              };
            };
          };
        });
        for(const cancel of ['click','Escape']){
          await next();await next();await next();await next();
          const tag=el('.journey-arrival');
          await tag.waitFor({state:'visible'});
          await el('.journey-arrival[data-phase=land]').waitFor();
          assert(await js(()=>PP.GUIDE.inField()&&!PP.G.isle));
          if(cancel==='click'){
            await tag.screenshot({path:path.join(dir,'c-arrival.png')});
            const stop=tag.getByRole('button',{name:'取消前往'});
            await stop.hover();
            assert(await js(()=>{
              const r=document.querySelector('.journey-arrival button').getBoundingClientRect();
              return r.width>=28&&r.height>=28&&!!document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('.journey-arrival button');
            }));
            await stop.click();
          }else await page.keyboard.press(cancel);
          await tag.waitFor({state:'detached'});
          await page.waitForTimeout(200);
          assert(await js(()=>!PP.JOURNEY.busy()&&!PP.GUIDE.active()&&!PP.G.isle&&!document.querySelector('.dg-in-world')));
          step('cancel while preparing via '+cancel);
          await js(()=>PP.menuRun('guide'));await opened();
        }
        assert.equal(await js(()=>window.cancelled),2);await js(()=>window.holdScene());
      }
      await next();await next();await next();await next();
      if(slow){
        await page.waitForFunction(()=>performance.now()-window.arrivalAt>12500);
        assert(await js(()=>PP.GUIDE.inField()&&PP.JOURNEY.busy()&&!PP.G.isle&&document.querySelector('.dg-in-world').hidden));
        await shot('c-wait');
        step('trial retained past 12s, waiting on actual scene');
      }
      await page.waitForFunction(()=>PP.isle.fpOn()&&document.querySelector('.dg-target')?.dataset.a==='view',null,{timeout:45000});
      const pt=()=>js(()=>{const q=PP.isle.fpState().q;return [q.u,q.v,q.z];});
      const start=await pt();insets.push(await guideBounds(page,'world-view'));await shot('d-first');
      await el('.dg-target').click();await el('.fpbar [data-a=map].dg-target').waitFor();
      step('real camera by mouse');await page.keyboard.press('Tab');await page.waitForFunction(()=>document.querySelector('.dg-in-world')?.textContent.includes('收起地图'));
      insets.push(await guideBounds(page,'world-map',{map:true}));await shot('e-map');
      const [x,y,w,h]=await js(()=>PP.isle.fpDebug.mapState().close);
      assert(x>=0&&y>=0&&x+w<=page.viewportSize().width&&y+h<=page.viewportSize().height);
      await page.mouse.click(x+w/2,y+h/2);
      await el('.fpbar [data-a=out].dg-target').waitFor();insets.push(await guideBounds(page,'world-fold'));
      await shot('f-fold');step('real map by keyboard and mouse');
      assert.deepEqual((await pt()).slice(0,2),start.slice(0,2));
      // 再入期间既记录存档也记录每一次实际位移，区分落点修复和输入穿进世界。
      await js(()=>{
        let prev='',active=true;
        const hops=[];
        const watch=(label='frame')=>{
          const fp=PP.isle.fpState(),s=PP.G.save.settings,p=PP.mainPet();
          const pos=q=>q&&[q.u,q.v,q.z];
          const hit={q:pos(fp?.q),last:pos(s.worldPoint),old:pos(s.fpLast),mode:s.mode,
            action:p.action,keys:fp&&[...fp.keys],walking:!!fp?.auto,goal:!!fp?.mapGoal,
            pier:!!fp?.pierApproach,grip:!!fp?.cancelTurn,cooking:!!fp?.cookApproach,meal:!!fp?.hearth,
            trial:!!PP.GUIDE.active(),page:document.querySelector('.dg-book')?.dataset.page};
          const k=JSON.stringify(hit);
          if((label!=='frame'||k!==prev)&&hops.length<150)hops.push({label,at:Math.round(performance.now()),...hit});
          prev=k;
        };
        const run=()=>{if(active){watch();requestAnimationFrame(run);}};
        const ac=new AbortController();
        for(const name of ['keydown','pointerdown','click'])window.addEventListener(name,e=>{
          watch(name+' '+(e.key||e.target.closest?.('button')?.dataset.guide||e.target.tagName));
        },{capture:true,signal:ac.signal});
        window.guideHops=()=>{watch('finish');active=false;ac.abort();return hops;};
        run();
      });
      await page.keyboard.press('q');await page.waitForFunction(()=>!PP.G.isle&&!PP.GUIDE.active());
      assert.equal(await el('.dg-in-world').count(),0);step('fold with actual key');
      await menu();await next();await next();await next();await next();
      await el('.fpbar [data-a=view].dg-target').waitFor();
      await page.keyboard.press('v');await el('.fpbar [data-a=map].dg-target').waitFor();
      await button('leave').click();assert(await js(()=>PP.isle.fpOn()&&!PP.GUIDE.active()));
      await js(async()=>{for(let i=0;i<6;i++)await new Promise(requestAnimationFrame);});
      const afterSkip=await pt(),hops=await js(()=>window.guideHops());
      fs.writeFileSync(path.join(dir,'location.json'),JSON.stringify(hops,null,2));
      assert(!hops.some(h=>h.pier||h.cooking||h.meal||h.grip||h.walking||h.goal),'跳过时响应了纸面后面的行动');
      assert.deepEqual(afterSkip.slice(0,2),start.slice(0,2));step('replay, skip midway, stay here');
      await page.waitForTimeout(1460);assert.equal(await el('.walk-card').count(),0);
      await fresh('0.45.1');await opened();await shot('g-world');
      assert(await js(()=>PP.isle.fpOn()&&PP.isle.dest()===null));step('world reopens after version change');
    }
    await el('.sf-guide .bar .x').click();await shut();
    if(crystal){
      page.setDefaultTimeout(60000);
      if(await js(()=>!!PP.G.isle)){await page.keyboard.press('q');await page.waitForFunction(()=>!PP.G.isle);}
      await page.setViewportSize({width:748,height:526});
      await js(()=>{
        document.activeElement?.blur?.();
        PP.noWarm=true;PP.G.save.flags.journalWelcome=1;
        Object.assign(PP.G.save.settings,{fpFull:false,fpMouse:false,fpKeysHide:false,reduceMotion:false,quiet:false,autoQuiet:false,
          planetBox:{size:185,cx:.27,cy:.71},fpBox:{size:324,cx:.72,cy:.44}});
      });
      // 版本升级页关闭时，主角可能仍在开门。和真实用户一样，等它落到桌面才打开工具栏。
      await page.waitForFunction(()=>{
        const h=PP.mainPet();
        return PP.G.W===innerWidth&&PP.G.pets.includes(h)&&!h.held&&!h.outing&&!h.inDoor&&!PP.ui.modalOpen();
      },null,{timeout:8000});
      await page.keyboard.press('Tab');
      const toolbar=el('.hoverbar');
      await toolbar.waitFor({timeout:3000});
      // Playwright 的 visible 允许 opacity=0，实际桌面会拦截还没淡入的透明按钮。
      const waitEntry=()=>page.waitForFunction(()=>{
        const bar=document.querySelector('.hoverbar.in');
        return !!bar&&PP.seen(bar)&&PP.seen(bar.firstElementChild);
      },null,{timeout:3500});
      await waitEntry();
      assert.equal((await toolbar.locator('[data-h=expand]').textContent()).trim(),'展开世界');
      // 冬至当天从桌面立刻进入球面，尚未消失的节气提示曾盖住三个按钮。任意日期均重演此路径。
      const checkHint=async layer=>{
        const v=await js(layer=>{
          const h=document.querySelector('.toast.info[data-layer="'+layer+'"]:not(.out)');
          if(!h||getComputedStyle(h).visibility!=='visible')return {missing:true};
          const r=h.getBoundingClientRect(),b=PP.WORLD_WINDOW.bounds(),hits=[];
          for(const el of document.querySelectorAll('[data-pw],.dg-in-world:not([hidden])')){
            const k=el.getBoundingClientRect();
            if(k.left<r.right&&r.left<k.right&&k.top<r.bottom&&r.top<k.bottom)hits.push(el.dataset.pw||'实操');
          }
          return {inView:r.width>0&&r.height>0&&r.left>=b.x-1&&r.right<=b.x+b.w+1&&r.top>=b.y-1&&r.bottom<=b.y+b.h+1,hits};
        },layer);
        if(v.missing&&layer==='2d'){
          const history=await js(()=>window.hintSample);
          step({probe:'2d',history});
          // 冷开时，Playwright 可能等到「冬至」开始淡出后才取得控制权。
          // 只认在第一帧有球面控件且纸签仍可见时实测的边界，不将过期视作成功。
          assert.deepEqual(history?.first,{inView:true,hits:[]});
        }else assert.deepEqual(v,{inView:true,hits:[]});
      };
      await toolbar.locator('[data-h=planet]').evaluate(node=>{
        node.addEventListener('pointerdown',()=>{
          PP.ui.toast('今天冬至',5);
          const h=document.querySelector('.toast.info[data-layer="2d"]:not(.out)'),t=performance.now();
          const log=window.hintSample={created:!!h};
          if(!h)return;
          requestAnimationFrame(function sample(){
            log.elapsed=Math.round(performance.now()-t);
            if(!h.isConnected||h.classList.contains('out'))return;
            const b=PP.WORLD_WINDOW.bounds(),controls=document.querySelectorAll('[data-pw]');
            if(!b||b.type!=='planet'||!controls.length||!PP.WORLD_WINDOW.spherical()||PP.WORLD_WINDOW.transition()||
              !document.querySelector('[data-pw=expand]')||getComputedStyle(h).visibility!=='visible')
              return requestAnimationFrame(sample);
            const r=h.getBoundingClientRect(),hits=[];
            for(const el of controls){
              const k=el.getBoundingClientRect();
              if(k.left<r.right&&r.left<k.right&&k.top<r.bottom&&r.top<k.bottom)hits.push(el.dataset.pw);
            }
            log.first={inView:r.width>0&&r.height>0&&r.left>=b.x-1&&r.right<=b.x+b.w+1&&r.top>=b.y-1&&r.bottom<=b.y+b.h+1,hits};
          });
        },{capture:true,once:true});
      });
      await toolbar.locator('[data-h=planet]').click();
      const ball=async()=>{
        await page.waitForFunction(()=>PP.WORLD_WINDOW.spherical()&&!PP.WORLD_WINDOW.transition()&&
          !!document.querySelector('[data-pw=expand]'),null,{polling:200,timeout:120000});
        assert(await js(()=>!PP.GUIDE.active()),'回到球面后，隐藏的上手实操还在等待');
      };
      const at=()=>js(()=>{const f=PP.isle.fpState();return [f.p.d.id,PP.isle.dest(),f.q.u,f.q.v];});
      await ball();const before=await at();await checkHint('2d');await shot('h-crystal');
      step('desktop seasonal note clears crystal controls');
      assert.match(await el('[data-pw=fold]').getAttribute('title'),/收回桌面.*Q/);
      assert.match(await el('[data-pw=expand]').getAttribute('title'),/展开世界.*双击.*回车/);
      step('desktop toolbar to crystal');
      const start=async()=>{
        await menu();await next();await next();await next();await clip();
        assert.equal((await button('next').textContent()).trim(),'展开试试');
        assert(await js(()=>PP.WORLD_WINDOW.spherical()));
        await next();await shut();
        await page.waitForFunction(()=>PP.WORLD_WINDOW.transition()?.goal===0,null,{polling:25,timeout:5000});
        assert(await js(()=>PP.GUIDE.inField()&&document.querySelector('.dg-in-world').hidden));
      };
      await start();step('start from crystal, reverse');await page.keyboard.press('Enter');await ball();
      assert.equal(await el('.dg-in-world,.dg-target').count(),0);
      assert.deepEqual(await at(),before);step('reverse in-flight, no stranded trial');
      await start();step('start from crystal, complete');
      await page.waitForFunction(()=>!PP.WORLD_WINDOW.spherical()&&!PP.WORLD_WINDOW.transition()&&
        document.querySelector('.fpbar .dg-target')?.dataset.a==='view'&&document.querySelector('.dg-in-world')?.hidden===false,
        null,{polling:200,timeout:180000});
      assert.deepEqual(await at(),before);insets.push(await guideBounds(page,'crystal-view'));await shot('i-crystal-trial');
      step('crystal unfolds into active trial');
      await page.keyboard.press('v');await el('.fpbar [data-a=map].dg-target').waitFor();
      await page.keyboard.press('Tab');await page.waitForFunction(()=>document.querySelector('.dg-in-world')?.textContent.includes('收起地图'));
      insets.push(await guideBounds(page,'crystal-map',{map:true}));await shot('i-crystal-map');
      await page.keyboard.press('Tab');await el('.fpbar [data-a=out].dg-target').waitFor();
      insets.push(await guideBounds(page,'crystal-fold'));
      assert.match(await el('.fpbar [data-a=out]').getAttribute('title'),/收回桌面.*Q/);
      // 视角反馈的正常时长很短。若慢速设备在两次地图切换后已经过时，重放同一条提示检查避让。
      await js(()=>{if(!document.querySelector('.toast.info[data-layer="3d"]:not(.out)'))PP.ui.toast('跟随主角');});
      await checkHint('3d');step('camera hint clears guide controls');
      await shot('j-crystal-fold');await page.keyboard.press('q');
      await page.waitForFunction(()=>!PP.G.isle&&!PP.GUIDE.active());
      assert.equal(await el('.dg-in-world,.dg-target,.world-frame').count(),0);
      step('V, map, Q from crystal guide');
      if(mill){
        await page.setViewportSize({width:1168,height:745});
        await page.waitForFunction(()=>PP.isMinimal()&&PP.G.W===innerWidth&&!PP.mainPet().doorBusy());
        await page.keyboard.press('Tab');await waitEntry();await toolbar.locator('[data-h=expand]').click();
        await page.waitForFunction(()=>PP.isle.fpOn()&&!PP.JOURNEY.busy());
        await page.keyboard.press('n');
        await el('.jr-tabs [data-topic=travel]').click();
        await el('.jr-hero [data-pick]').selectOption('farm');
        // 看山海先选「风车农场」，进入物产页才可指定农场内的磨坊。
        await el('[data-kind=topic]').filter({hasText:'看物产'}).first().click({timeout:6000});
        await el('[data-kind=go]').filter({hasText:'去风车磨坊'}).first().click();
        await page.waitForFunction(()=>{
          const f=PP.isle.fpState(),d=PP.isle.fpDebug;
          if(!f||f.auto||f.mapGoal||PP.isle.dest()!=='farm')return false;
          const target=d.hot();
          return target?.k==='lmk'&&!d.fpRange(target);
        },null,{timeout:65000});
        const atBench=await at();await shot('k-mill');
        for(let i=0;i<3&&await js(()=>PP.G.save.settings.fpDist>.499);i++)await page.keyboard.press('v');
        await page.waitForFunction(()=>PP.isle.fpDebug.cam().third===0);
        await menu();await next();await next();await next();await next();
        await el('.fpbar [data-a=view].dg-target').waitFor();
        insets.push(await guideBounds(page,'mill-eyes'));await shot('k-mill-eyes');
        assert.equal(insets.at(-1).third,0);assert.equal(insets.at(-1).place,'farm');
        const b=await js(()=>PP.WORLD_WINDOW.bounds());assert.equal(b.type,'world');assert(b.w>240);
        await page.mouse.move(b.x+2,b.y+b.h*.65);await page.mouse.down();
        await page.mouse.move(b.x+b.w-164,b.y+b.h*.65,{steps:13});await page.mouse.up();
        await page.waitForFunction(()=>PP.WORLD_WINDOW.bounds().w===240,null,{timeout:4000});
        insets.push(await guideBounds(page,'mill-240'));await shot('k-mill-narrow');
        await js(()=>{
          const {G,F}=PP;G.user.lastActive=Date.now();G.save.settings.rem.water=1;F.lastWater=Date.now()-120000;F.second();
        });
        const drink=el('.toast.remind').filter({hasText:'喝水'});
        await drink.waitFor({timeout:4000});assert.equal(await drink.count(),1);
        await shot('k-mill-water');
        const gap=await drink.evaluate(el=>{
          const r=el.getBoundingClientRect(),g=document.querySelector('.dg-in-world').getBoundingClientRect();
          return r.width>0&&r.height>0&&r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight&&
            (r.bottom<=g.top||r.top>=g.bottom||r.left>=g.right||r.right<=g.left);
        });
        assert(gap,'喝水提醒离屏或遮住了上手指南');step('narrow guide keeps water reminder readable');
        await page.keyboard.press('v');await el('.fpbar [data-a=map].dg-target').waitFor();
        await page.keyboard.press('Tab');
        await page.waitForFunction(()=>document.querySelector('.dg-in-world')?.textContent.includes('收起地图'));
        insets.push(await guideBounds(page,'mill-map',{map:true}));await shot('l-mill-map');
        const [x,y,w,h]=await js(()=>PP.isle.fpDebug.mapState().close);
        await page.mouse.click(x+w/2,y+h/2);await el('.fpbar [data-a=out].dg-target').waitFor();
        insets.push(await guideBounds(page,'mill-fold'));await shot('m-mill-fold');
        assert.deepEqual(await at(),atBench);
        await page.keyboard.press('q');await page.waitForFunction(()=>PP.isMinimal()&&!PP.GUIDE.active());
        const saved=await js(()=>PP.G.save.settings.worldPoint);
        assert.deepEqual([saved.actor,saved.dest,saved.u,saved.v],atBench);
        assert.equal(await el('.dg-in-world,.dg-target,.world-frame,.journal-book').count(),0);
        step('windmill via travel diary, eyes, drag edge to minimum, map, fold in place');
      }
    }
    await fresh('0.44.0');await page.waitForTimeout(620);
    assert.equal(await el('.sf-guide').count(),0);step('no false welcome on rollback');
    return {world,mac,crystal,checks:checks.length,shots:screenshots.length};
    // 任何意外状态都要留下实际点击位置和图形上下文记录。
  }catch(e){
    const state=await js(()=>({
      isle:!!PP.G.isle,fp:PP.isle.fpOn(),busy:PP.JOURNEY.busy(),guide:PP.GUIDE.active(),
      front:document.activeElement?.outerHTML.slice(0,200),who:PP.mainPet()?.action,
      controls:[...document.querySelectorAll('.hoverbar,.journey-arrival,.toast,.sf-guide,.fpbar,.panel')].map(x=>[x.className,PP.seen(x),x.innerText.slice(0,80)])
    })).catch(()=>null);
    fs.writeFileSync(path.join(dir,'failed.json'),JSON.stringify({gl,state,step:checks.at(-1),error:e.message},null,2));
    await shot('error').catch(()=>{});console.error(checks.at(-1),e.message);throw e;
  }
},{nativeGPU:native,persistOnReload:true,scrollbars:true,viewport:{width:1136,height:739},setup:async page=>{
  await page.route(/^https?:/i,r=>r.abort());
  await page.addInitScript(({world,mac})=>{
    if(!localStorage.getItem('build'))localStorage.setItem('build','0.45.0-beta.1');
    const k='installation';
    window.petAPI={
      platform:mac?'darwin':'win32',load:async()=>{const s=localStorage.getItem(k),o=JSON.parse(s);window.lastRead=[localStorage.getItem('build'),o?.settings?.guideVersion,o?.pets?.[0]?.name];return s;},save:t=>localStorage.setItem(k,t),
      onWindowHidden(){},setInteractive(){},onCursor(){},onIdle(){},onHotkey(){},onTray(){},setTrayMenu(){},
      appVersion:async()=>localStorage.getItem('build'),changelog:async()=>[],onUpdate(){},updateCheck:async()=>({status:'latest'}),
      getAutostart:async()=>false,setAutostart(){},setAppIcon:async()=>({ok:true})
    };
  },{world,mac});
}}).catch(e=>{console.error(e);process.exitCode=1;});
