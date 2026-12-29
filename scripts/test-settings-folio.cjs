// 使用隔离浏览器档。--bridge 只模拟桌面消息，不读系统键盘、不改自启/图标、不联网更新。
'use strict';
const {runPlaytest}=require('./playtest-browser.cjs');
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const dir=path.resolve(process.argv[2]||'../Desktopia-evidence/B9/settings/run');
const flag=k=>process.argv.includes('--'+k),bridge=flag('bridge'),mac=flag('mac'),world=flag('world');
const sizes=flag('short')?[[350,342],[930,645]]:[[350,342],[344,258],[312,278],[444,348],[531,397],[650,486],[692,508],[812,684],[1088,736],[1600,900]];
fs.mkdirSync(dir,{recursive:true});
const report={bridge,mac,world,scrollbars:!flag('hidden-bars'),steps:[],frames:[],errors:[]};
const main=fs.readFileSync(path.join(__dirname,'../main.js'),'utf8');
assert.match(main,/\bshowCaps\s*=\s*false\s*,/,'其他应用键帽应在每次启动时关闭');
assert.match(main,/showCaps\s*=\s*response\s*===\s*1\s*&&/,'须在原生端收到明确同意');
assert.doesNotMatch(fs.readFileSync(path.join(__dirname,'../preload.js'),'utf8'),/\b(setCaps|showCaps|externalCaps)\s*:/);
report.privacy='静态检查原生默认关和确认门槛，运行时隔离档不存键帽开关';
function save(){fs.writeFileSync(path.join(dir,'report.json'),JSON.stringify(report,null,2));}
const add=txt=>{report.steps.push(txt);save();};
async function setup(page){
  await page.route(/^https?:/i,r=>r.abort());
  await page.emulateMedia({reducedMotion:flag('reduce')?'reduce':'no-preference'});
  await page.addInitScript(({bridge,mac})=>{
    // 布局批量检查不占用绘图芯片。--world 另走一次真实漫游视角。
    const raf=window.requestAnimationFrame;
    window.requestAnimationFrame=f=>f.name==='loop'?0:raf(f);
    window.sf={requests:[],icons:[],autostart:false,tray:[],notice:0};
    const a=window.sf;
    const key='pixelpets.save.v1';
    if(bridge){
      window.petAPI={
        platform:mac?'darwin':'win32',load:async()=>localStorage.getItem(key),save:t=>localStorage.setItem(key,t),setInteractive(){},
        setBarMode:async inBar=>{if(mac)throw Error('Darwin 不应尝试停靠');a.bar=!!inBar;return inBar?{h:44}:null;},
        onCursor(){},onIdle(){},onHotkey:f=>{a.hot=f;},onTray:fn=>{a.emit=fn;},setTrayMenu:t=>{a.tray=JSON.parse(t);},
        appVersion:async()=>'0.45.0-beta.1',
        changelog:async()=>[{date:'2026-12-19',version:'0.45.0-beta.1',title:'试验档',notes:Array(10).fill('用完整段落验证小窗里的更新条目能翻到最后，不要求改变窗口尺寸。')}],
        onUpdate:f=>{a.update=f;},updateCheck:async()=>{a.requests.push('check');a.update({status:'latest'});return {status:'latest'};},
        getAutostart:async()=>a.autostart,setAutostart:v=>{a.autostart=v;},
        setAppIcon:async o=>{a.icons.push(o?.png?.length||0);return {ok:!a.failIcon};}
      };
    }
  },{bridge,mac});
}

async function inspect(page){
  const js=(f,v)=>page.evaluate(f,v),k=x=>page.keyboard.press(x),one=s=>page.locator(s);
  const root='.settings-folio',item=s=>one(root+' '+s);
  const click=async s=>item(s).click({timeout:4000});
  const checked=s=>item(s).isChecked();
  const state=()=>js(()=>PP.G.save.settings);
  const until=()=>page.waitForTimeout(227);
  const shot=name=>page.screenshot({path:path.join(dir,name+'.png')});
  const next=()=>js(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true)))));
  const open=tab=>js(t=>{if(t.startsWith('!'))PP.menuRun(t.slice(1));else PP.ui.settings(t);},tab);
  const tab=id=>click('[data-t="'+id+'"]');
  const on=()=>js(()=>document.querySelector('.settings-folio .tab.on')?.dataset.t||'');
  const command=cmd=>js(c=>{if(window.sf.emit)sf.emit(c);else PP.ui.command(c);},cmd);
  const close=async()=>{
    await k('Escape');
    await next();
    assert.equal(await one(root).count(),0,'Esc 关掉纸页');
    assert.equal(await one('.scrollwork').count(),0,'末页没有遗留的卷端');
  };
  const measure=async tag=>{
    const row=await js(tag=>{
      const q=s=>document.querySelector(s),p=q('.settings-folio'),body=q('.settings-folio .sbody')||q('.settings-folio .body');
      if(!p||!body)throw Error('未开启设置 '+tag);
      const visible=e=>!!e.getClientRects().length;
      const clip=Array.from(p.querySelectorAll('button,select,label,.sf-note,.sf-say,.sf-sky,.stabs,.sbody,.body,.sf-cycle,span,p,.sf-actions')).filter(e=>visible(e)&&e.clientWidth>5&&e.scrollWidth>e.clientWidth+2).map(e=>[e.tagName,e.className,e.innerText?.slice(0,24),e.clientWidth,e.scrollWidth]);
      const box=p.getBoundingClientRect(),[bar,h]=[p.querySelector('.bar'),PP.safeB()];
      const controls=[...p.querySelectorAll('button,input,select,summary')].filter(e=>visible(e)&&!e.disabled);
      let miss=[];
      const start=body.scrollTop;
      for(const e of controls){
        e.scrollIntoView({block:'nearest',inline:'nearest'});
        const r=e.getBoundingClientRect(),x=r.left+r.width*.5,y=r.top+r.height*.5,hit=document.elementFromPoint(x,y);
        if(!hit||!e.contains(hit)||x<0||x>innerWidth||y<0||y>h||r.height<16||r.width<16)miss.push([e.className,e.innerText?.slice(0,10),hit?.className,x,y,r.width,r.height]);
      }
      body.scrollTop=start;
      const cn=Math.round,inside=r=>r.left>=-1&&r.right<=innerWidth+1&&r.top>=-1&&r.bottom<=h+1;
      const rolls=[...document.querySelectorAll('.scrollwork')].filter(e=>visible(e)&&getComputedStyle(e).visibility!=='hidden');
      const tabs=[...p.querySelectorAll('button[role=tab]')],bd=body.getBoundingClientRect();
      const tidy=tabs.length===0||tabs.length===6&&tabs.every((b,i)=>{
        const r=b.getBoundingClientRect();
        return inside(r)&&r.right<=bd.left+1&&r.top>=bar.getBoundingClientRect().bottom-1&&
          (!i||tabs[i-1].getBoundingClientRect().bottom<=r.top+1)&&!!b.querySelector('svg')&&
          String(b.classList.contains('on'))===b.getAttribute('aria-selected');
      })&&tabs.filter(b=>b.tabIndex===0&&b.classList.contains('on')).length===1;
      const letters=getComputedStyle(p).fontFamily.includes('Desktopia Ledger')&&getComputedStyle(bar).fontFamily.includes('Desktopia Brush');
      const good=inside(box)&&inside(bd)&&!rolls.length&&tidy&&letters&&bd.height>40;
      return {tag,w:innerWidth,h:innerHeight,safe:h,box:[box.x,box.y,box.width,box.height].map(cn),rows:controls.length,rest:body.scrollHeight-body.clientHeight,rolls:rolls.length,tidy,letters,topOk:bar.getBoundingClientRect().top>=0,clip,miss,good};
    },tag);
    report.frames.push(row);save();
    if(tag==='1088-base')assert.equal(row.rest,0,'大窗口基本页全部露出，包括底部存档确认入口');
    if(row.clip.length||row.miss.length||!row.good||!row.topOk){
      report.errors.push(tag);console.error(JSON.stringify(row).slice(0,1210));await shot('err-'+tag);
    }
  };
  try{
    if(bridge){
      await one('.sf-guide [data-guide=skip]').click({timeout:6500});
      await next();assert.equal(await one('.sf-guide').count(),0,'首次指南已关闭');
      add('隔离版本首次打开出现指南，可以跳过');
    }
    await js(async()=>{
      await Promise.all(['Desktopia Brush','Desktopia Ledger'].map(f=>document.fonts.load('17px "'+f+'"')));
      PP.ui.closeAll();PP.setMode('mini',true);
      window.sf.privacy=()=>[PP.G.save.settings.externalCaps,PP.G.save.settings.showCaps].every(v=>v===undefined||v===false);
      window.sf.reset=0;PP.save.reset=()=>{sf.reset++;};
      window.sf.focus=()=>document.activeElement.className;
    });
    add('隔离档从极简模式开始');
    if(world){
      await js(async()=>{
        const P=PP;
        Object.assign(P.G.save.settings,{fpFull:true,fpDist:0,fpMouse:false,fpHands:true,isleBg:true,fpQ:'fine'});
        P.setView('isle');P.isle.sync();P.isle.fpStart();
        const f=P.isle.fpState();if(!f)throw Error('漫游启动失败');
        const ctx=document.querySelector('#stage').getContext('2d');
        P.isle.renderBack(ctx);P.isle.renderFront(ctx);
        if(f._err||f._herr)throw Error('漫游画面错误');
        sf.fp=f;
      });
      await open('quiet');await until();await shot('roam-work');
      await k('ArrowRight');assert.equal(await on(),'weather');
      await k('Tab');await k('g');await k('k');await k('n');
      assert.equal(await js(()=>!!document.querySelector('.journal-book,.routebook,.coffee-book')),false);
      await close();
      assert(await js(()=>PP.isle.fpState()===sf.fp),'设置关闭后仍在原漫游中');
      add('进入漫游，切页和按键不误开其他纸面，退出回到原地');
      // 浮岛全屏有独立的原生 Escape 命令。按键观察消息会先到或后到，都只能合一层。
      if(bridge){
        await js(()=>{sf.oldLost=PP.lookLostRecently;PP.lookLostRecently=()=>true;});
        for(const via of ['dom','exitFull'])for(const first of [true,false]){
          await open('quiet');await until();
          await click('[data-r=sleepCustom]');await until();
          await js(()=>window.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',isComposing:true})));
          assert(await item('.ok').isVisible());
          const quit=async()=>via==='dom'?k('Escape'):js(()=>sf.hot('exitFull'));
          if(first)await js(()=>sf.hot('escTap'));
          await quit();
          if(!first)await js(()=>sf.hot('escTap'));
          assert.equal(await on(),'quiet');
          assert.equal(await js(()=>document.activeElement.dataset.r),'sleepCustom');
          await page.waitForTimeout(440);
          if(first)await js(()=>sf.hot('escTap'));
          await quit();
          if(!first)await js(()=>sf.hot('escTap'));
          assert.equal(await one(root).count(),0);
          assert(await js(()=>PP.isle.fpState()===sf.fp),'两路 Esc 通知不应误退漫游');
        }
        await js(()=>{PP.lookLostRecently=sf.oldLost;});
        add('模拟桌面桥，DOM、全屏命令和原生 Esc 观察双向乱序及输入法取消');
      }
      await js(()=>{
        const recipe=PP.COFFEE_UI.open({canUse:()=>true});
        sf.recipe=recipe;
        sf.held=recipe.querySelector('button:not(:disabled)')||recipe;
        sf.held.focus({preventScroll:true});
      });
      await until();
      assert.equal(await one('.coffee-book[data-scroll=recipe]').count(),1);
      await command('settings');await until();
      const heldOff=()=>js(()=>{
        const key=sf.held,book=sf.recipe;
        if(!book.isConnected||!book.inert)return false;
        key.focus({preventScroll:true});
        const r=key.getBoundingClientRect(),top=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
        return !book.contains(top)&&!book.contains(document.activeElement);
      });
      assert(await heldOff(),'设置应暂时阻止配方控件接收焦点或点击');
      await tab('weather');await click('[data-r=city]');await until();
      await k('Escape');await until();await shot('roam-settings-over-recipe');
      assert(await heldOff(),'设置子页返回时配方仍不能接收按键');
      assert.equal(await on(),'weather');
      assert.equal(await one('.scrollwork:visible').count(),0,'底下的配方卷轴不会伸出设置页');
      if(bridge)await js(()=>sf.hot('exitFull'));else await k('Escape');
      await until();
      assert.equal(await one(root).count(),0);
      assert.equal(await one('.coffee-book[data-scroll=recipe]').count(),1);
      assert.equal(await one('.scrollwork.sw-recipe').count(),1);
      assert(await js(()=>!sf.recipe.inert&&document.activeElement===sf.held),'应回到原先正在操作的咖啡角控件');
      await shot('roam-restore-recipe');await k('Escape');await next();
      assert.equal(await one('.scrollwork').count(),0);
      assert(await js(()=>PP.isle.fpState()===sf.fp));
      add('从咖啡角经托盘打开设置和天气，退出后原配方卷端、焦点和漫游位置均恢复');
      return report.steps;
    }
    const tabs=['base','sound','quiet','weather','fp','rem','!reminders','!appIcon','!sleepCustom','!city',...(bridge?['!about']:[])];
    if(!flag('only-controls'))for(const [w,h]of sizes){
      await page.setViewportSize({width:w,height:h});await next();
      for(const t of tabs){
        await open(t);await next();
        await js(()=>{for(const e of document.querySelectorAll('.settings-folio,.scrollwork'))for(const a of e.getAnimations())a.finish();});
        if([350,344,692,1088].includes(w))await shot(w+'-'+t.replace('!',''));
        await measure(w+'-'+t.replace('!',''));
      }
      await close();
    }
    add('检查各页可操作控件命中、字体、固定目录、正文滚动及工作区边界');
    if(!flag('only-layout'))await actions();
    assert.equal(await js(()=>[PP.G.save.settings.externalCaps,PP.G.save.settings.showCaps].some(Boolean)),false);
    assert.deepEqual(report.errors,[]);
    report.actions=report.frames.reduce((s,x)=>s+x.rows,0);save();
    return {screens:report.frames.length,actions:report.actions,steps:report.steps};
  }catch(e){
    report.failure=String(e);
    await shot('failed').catch(()=>{});
    save();throw e;
  }
  async function actions(){
    await page.setViewportSize({width:350,height:342});await next();
    await js(()=>{
      const s=PP.G.save.settings;
      Object.assign(s,{quiet:false,autoQuiet:false,sound:false,ownerName:'',ambient:false,sleepMode:{on:false}});
      Object.assign(s.rem,{water:60,stretch:50,chime:false,list:[]});
      PP.F.pomoStop();PP.F.keys.length=0;PP.F.syncQuiet(true);
    });
    const pick=(cls,value)=>item('.'+cls).selectOption(String(value));
    const fill=async(cls,v)=>{await item('.'+cls).fill(String(v));await k('Tab');};
    const quietFlag=()=>js(()=>PP.menuModel(null,true).find(x=>x.id==='quiet').checked);
    await open('base');await until();
    assert.equal(await on(),'base');
    await k('ArrowLeft');assert.equal(await on(),'fp');
    await k('Home');assert.equal(await on(),'base');
    await k('ArrowRight');assert.equal(await on(),'sound');
    await k('End');assert.equal(await on(),'fp');
    await k('ArrowRight');assert.equal(await on(),'base');
    await k('Tab');assert.equal(await js(()=>document.activeElement?.dataset.r),'guide');
    const windows=bridge&&!mac;
    if(windows){
      await k('Tab');assert.equal(await js(()=>sf.focus()),'desklook');
      assert.deepEqual(await item('.desklook option').evaluateAll(ops=>ops.map(o=>o.value)),['top','in']);
      assert.equal(await item('.desklook').inputValue(),'top');
      for(const v of ['in','top']){
        await k(v==='top'?'Home':'ArrowDown');
        assert.equal(await js(()=>PP.curView()),v,'任务栏位置随选择变化');
        assert.equal(await js(()=>window.sf.bar),v==='in');
        assert.equal((await state()).deskLook,v);
        assert.equal(await item('.desklook').inputValue(),v);
        assert.equal(await js(()=>sf.focus()),'desklook');
      }
    }else assert.equal(await item('.desklook').count(),0);
    add(windows?'桌宠位置仅含任务栏上方和任务栏内，切换时保留焦点。':'此平台不支持任务栏停靠，隐藏无用选项。');
    await k('Tab');assert.equal(await js(()=>sf.focus()),'size');
    if(windows){await k('Shift+Tab');assert.equal(await js(()=>sf.focus()),'desklook');}
    await k('Shift+Tab');assert.equal(await js(()=>document.activeElement?.dataset.r),'guide');
    await k('Shift+Tab');await k('Shift+Tab');assert.equal(await js(()=>sf.focus()),'x');
    await k('Shift+Tab');assert.equal(await js(()=>sf.focus()),'reset');
    await k('Tab');assert.equal(await js(()=>sf.focus()),'x');
    add('键盘首尾、箭头、Tab 和 Shift+Tab 焦点始终在当前卷内');
    const pointer=await item('.sbody').boundingBox();
    await page.mouse.move(pointer.x+35,pointer.y+24);
    await page.mouse.wheel(0,340);
    await page.waitForFunction(()=>document.querySelector('.settings-folio .sbody')?.scrollTop>0,null,{timeout:2400});
    await tab('quiet');await click('.quiet');
    if(bridge){
      const group=await js(()=>PP.menuModel(null,true).find(x=>Array.isArray(x.sub)&&x.sub.some(y=>y.id==='externalCaps')));
      assert(group&&group.label==='设置与帮助');
      const label=group.sub.find(x=>x.id==='externalCaps').label.replace(/…$/,'');
      assert((await js(()=>document.querySelector('.sf-main .sbody').innerText)).includes('托盘 → '+group.label+' → '+label));
    }
    assert.equal((await state()).quiet,true);assert(await quietFlag());
    assert(await js(()=>PP.F.hushed()));
    await command('quiet');assert.equal(await checked('.quiet'),false);
    await command('quiet');assert.equal(await checked('.quiet'),true);
    await click('.autoq');assert.equal((await state()).autoQuiet,true);
    if(bridge)assert(await js(()=>sf.tray.find(x=>x.id==='quiet').checked));
    assert(await js(()=>sf.privacy()));
    await shot('working');
    add('设置与托盘双向同步工作模式，连续打字的开关独立');
    await click('.sf-sound-link');assert.equal(await on(),'sound');assert.equal(await js(()=>sf.focus()),'chime');
    await click('.sound');
    assert.equal((await state()).rem.chime,false);
    await click('.chime');await click('.sound');
    assert.equal((await state()).sound,false);assert.equal((await state()).rem.chime,true);
    assert(await item('.avol').isDisabled());
    await click('.amb');assert(await item('.avol').isEnabled());await pick('avol',.25);
    assert.equal((await state()).ambientVol,.25);
    await click('.amb');assert(await item('.avol').isDisabled());
    add('关闭互动声保留提醒铃声，环境声与音量联动');
    await tab('quiet');await pick('sleep','23:7');
    assert.deepEqual((await state()).sleepMode,{on:true,from:23,to:7});
    await click('[data-r=sleepCustom]');await until();
    await pick('a',6);await pick('b',6);
    assert(await item('.ok').isDisabled());
    await pick('a',21);await shot('sleep');await click('.ok');
    assert.equal(await on(),'quiet');assert.equal(await item('.sleep').inputValue(),'21:6');
    await click('[data-r=sleepCustom]');await click('.off');assert.equal((await state()).sleepMode.on,false);
    await click('[data-r=sleepCustom]');await k('Escape');
    assert.equal(await on(),'quiet');assert.equal(await js(()=>document.activeElement.dataset.r),'sleepCustom');
    add('睡眠时段同点无效、跨日保存、关闭与子页返回');
    await tab('weather');
    const paints=new Set();
    for(const season of ['spring','summer','winter','autumn']){
      await pick('season',season);
      assert.equal(await item('.sf-sky').getAttribute('data-season'),season);
      paints.add(await js(()=>{
        const box=document.querySelector('.sf-sky'),s=getComputedStyle(box,'::before');
        return [s.backgroundImage,s.backgroundPosition].join(':');
      }));
      await shot('forecast-'+season);
    }
    assert.equal(paints.size,4,'春草地、夏湖、冬雪、秋收分别跟随本地季节');
    await pick('weather','drizzle');
    assert.equal((await state()).seasonFix,'autumn');assert.equal((await state()).weather,'drizzle');
    assert.match(await item('.sf-forecast').innerText(),/秋/);
    await js(()=>{
      sf.calls=[];
      PP.env.searchCity=q=>new Promise(resolve=>{sf.calls.push({q,resolve});});
      PP.env.refresh=async()=>{};
      sf.city={name:'风铃谷',area:'虚构地区与很长的地名，不读取或发送用户所在位置',lat:36,lon:120};
    });
    await click('[data-r=city]');await until();
    assert(await item('[data-a=clear]').isDisabled());
    await item('.q').fill('山');await k('Enter');
    await item('.q').fill('河');await click('[data-a=s]');
    await js(()=>{sf.calls[1].resolve([sf.city]);sf.calls[0].resolve([{...sf.city,name:'过期结果'}]);});
    assert.equal(await item('.city-pick').count(),1);
    assert.match(await item('.city-pick').innerText(),/风铃谷/);await shot('city');
    await click('.city-pick');assert.equal((await state()).city.name,'风铃谷');
    assert.equal((await state()).weather,'auto');
    assert(await item('[data-a=clear]').isEnabled());
    await click('[data-a=clear]');assert.equal((await state()).city,null);assert.equal(await on(),'weather');
    add('手动天气和季节、搜索乱序、首次选城后当页恢复季节模拟');
    await tab('fp');await pick('lmode','time');await pick('lfrom',21);await pick('lto',3);
    await pick('fpq','pixel');await pick('isleq','pixel');await pick('fpfov',90);
    const full=(await state()).fpFull;
    assert.equal(await item('.fpfull').count(),0);
    const help=await js(()=>document.querySelector('.sf-main .sbody').innerText);
    for(const term of ['行走与视角','世界画质','布置画质','按 V 切换','拖动视角','F11 切换全屏'])assert(help.includes(term),term);
    assert.doesNotMatch(help,/按 F 进入|进入时自动全屏/);
    for(const c of ['fpmouse','fpinvx','fpinvy','fpmap','fpajump'])await click('.'+c);
    const f=await state();
    assert.equal(f.lightMode,'time');assert.equal(f.lightFrom,21);assert.equal(f.lightTo,3);
    assert.equal(f.fpQ,'pixel');assert.equal(f.fpFov,90);assert.equal(f.islePix,true);
    assert.equal(f.fpMouse,true);assert.equal(f.fpMap,false);assert.equal(f.fpFull,full);
    assert.equal(f.fpAutoJump,false);assert(f.fpInvX&&f.fpInvY);
    await pick('lmode','off');assert(await item('.lfrom').isHidden());await pick('lmode','time');
    assert.equal(await item('.lfrom').inputValue(),'21');
    add('行走与视角、方窗和全屏说明、地图、跳跃、世界与布置画质、跨日灯光');
    await tab('base');
    await pick('size',3);await pick('ms',.9);await pick('pace',.6);await pick('names','always');
    await fill('owner','豆&<山>');
    assert.equal((await state()).ownerName,'豆&<山>');
    if(bridge){
      await click('.autostart');assert(await js(()=>sf.autostart));
      await click('[data-r=about]');await until();await shot('about');
      assert(await item('.about').isVisible());
      const local='.about .upd-local';
      assert.equal(await item(local+'[open]').count(),0);
      await click(local+' summary');await until();
      assert.equal(await item(local+'[open] li').count(),10);
      await js(()=>sf.update({status:'checking'}));await until();
      assert.equal(await item(local+'[open] li').count(),10);
      assert.equal(await js(()=>document.activeElement.dataset.a),'edition');
      await item(local+' li').last().scrollIntoViewIfNeeded();await shot('this-version');
      await click(local+' summary');await until();
      assert.equal(await item(local+'[open]').count(),0);
      await click('[data-a=auto]');
      assert.equal(await js(()=>document.activeElement.dataset.a),'auto');
      assert.equal((await state()).autoUpdate,false);
      assert.equal(await item('[data-a=quiet]').count(),mac?0:1);
      if(!mac)assert(await item('[data-a=quiet]').isDisabled());
      await k('Space');assert.equal((await state()).autoUpdate,true);
      if(!mac){
        await k('Tab');assert.equal(await js(()=>document.activeElement.dataset.a),'quiet');
        for(const v of [false,true]){await k('Space');assert.equal((await state()).quietUpdate,v);}
      }
      await js(async()=>{
        sf.updateLong={status:'downloading',progress:.11,latest:{...(await petAPI.changelog())[0],version:'999.0.0'}};
        sf.update(sf.updateLong);
      });
      await until();
      // macOS 只有一个更新偏好，焦点一直留在 auto，重复 focus 不会自动滚动。
      // 先验证焦点仍在原控件，再把说明滚到非零阅读位置，避免平台差异掩盖滚动回跳。
      assert.equal(await js(()=>document.activeElement.dataset.a),mac?'auto':'quiet');
      await item('[data-a=auto]').focus();
      await item('.body').hover();await page.mouse.wheel(0,156);
      await page.waitForFunction(()=>document.querySelector('.settings-folio .body').scrollTop>0);
      await page.waitForTimeout(120);
      const top=await item('.body').evaluate(b=>b.scrollTop);
      assert(top>0);
      await js(()=>sf.update({...sf.updateLong,progress:.48}));
      assert.equal(await item('.body').evaluate(b=>b.scrollTop),top);
      assert.equal(await js(()=>document.activeElement.dataset.a),'auto');
      await measure('about-notes');await shot('about-reader');
      await js(()=>sf.update({status:'latest'}));
      add('模拟自动更新开关与长说明，下载进度改变时键盘焦点和阅读位置保留');
      await click('.bar .mn');
      assert(await one('.updchip').isVisible());
      await one('.updchip .go').click();await until();await close();
      await open('base');
    }
    await click('[data-r=appIcon]');await until();
    assert.equal(await item('.ic').count(),await js(()=>PP.SPECIES_LIST.length));
    if(bridge){
      await item('.ic').first().click();const id=await item('.ic').first().getAttribute('data-icon');
      assert.equal((await state()).appIcon,id);
      await js(()=>{sf.failIcon=true;});await item('.ic').last().click();assert.equal((await state()).appIcon,id);
      await js(()=>{sf.failIcon=false;});await click('.reset');assert.equal((await state()).appIcon,null);
    }else{
      await item('.ic').first().click();assert.equal((await state()).appIcon,null);
    }
    await k('Escape');assert.equal(await on(),'base');assert.equal(await js(()=>document.activeElement.dataset.r),'appIcon');
    assert.equal(await item('.owner').inputValue(),'豆&<山>');
    await item('.reset').dblclick();assert.equal(await js(()=>sf.reset),0);
    if(await item('.sf-confirm').isVisible()){await k('Escape');assert.equal(await on(),'base');}
    add('大小、菜单、节奏、名牌和称呼保留，图标失败不改档，双击不会清空存档');
    await close();
    await command('reminders');await until();
    assert.equal(await on(),'rem');assert((await js(()=>sf.focus())).includes('sf-pomo'));
    await fill('pf',44);await fill('pb',3);await click('.sf-pomo');
    assert.equal(await js(()=>PP.F.pomo.phase),'focus');
    await command('pomo');assert.equal(await item('.sf-pomo').innerText(),'开始专注');
    await fill('water',999);assert.equal(await item('.water').inputValue(),'240');
    await fill('stretch',-1);assert.equal((await state()).rem.stretch,0);
    await fill('water',30);await fill('water','');assert.equal((await state()).rem.water,30);
    await item('.nt').fill('06:10');await item('.nx').fill('复查水壶');
    for(const i of [1,2,3,4,5])await click('.wd input[value="'+i+'"]');
    assert.equal(await item('.sf-cycle').innerText(),'工作日提醒');
    await shot('repeat-days');await click('.add');
    assert.deepEqual((await state()).rem.list,[{time:'06:10',text:'复查水壶',on:true,days:[1,2,3,4,5]}]);
    await item('.nx').fill('回港');await k('Enter');assert.equal((await state()).rem.list[1].days,null);
    await item('.nx').fill('回港');await k('Enter');assert.equal((await state()).rem.list.length,2);
    await item('.list input').first().uncheck();assert.equal((await state()).rem.list[0].on,false);
    await item('.list .del').first().click();assert.equal((await state()).rem.list.length,1);
    await click('.sf-say button');assert.equal((await state()).rem.list.length,2);
    await shot('reminders');add('计时页直达，输入限值、重复日期、自定义提醒、开关、删除与撤销');
    await js(()=>{for(let i=0;i<22;i++)PP.G.save.settings.rem.list.push({days:[1,3,5,7],on:true,time:'11:21',text:'十六字的长标题与底部多行折行验证'+i});});
    await command('reminders');await until();
    await measure('long-reminders');await item('.list .del').last().click();
    assert.equal((await state()).rem.list.length,23);
    await tab('quiet');
    await js(()=>{sf.notice=PP.ui.toast('该喝水啦～','remind',true);});
    await until();await shot('quiet-notice');await measure('quiet-notice');
    await js(()=>sf.notice());await until();
    const holdTab=item('.tab[data-t=quiet]');
    const pressed=await holdTab.boundingBox();
    await page.mouse.move(pressed.x+7,pressed.y+7);
    await page.mouse.down();const during=await holdTab.boundingBox();
    await js(()=>{sf.batch=['一杯温水','向远处看','站起来活动','记下返回时间'].map(x=>PP.ui.toast(x,'remind',true));});
    await page.waitForTimeout(51);
    assert.deepEqual(await holdTab.boundingBox(),during,'按住页签时，不因提醒而挪开');
    await page.mouse.up();await until();
    assert.equal(await one('.toast.remind').count(),4);
    const header=await item('.bar').boundingBox();
    const x=header.x+header.width*.3,y=header.y+header.height*.5;
    await page.mouse.move(x,y);await page.mouse.down();
    await page.mouse.move(x+6,y+6,{steps:3});
    const moved=await item('.bar').boundingBox();
    assert(Math.abs(moved.x-header.x-6)<2&&Math.abs(moved.y-header.y)<=7,'多条提醒时标题栏不应跳动');
    await page.mouse.up();await page.waitForTimeout(61);
    await shot('held-batch');
    await js(()=>sf.batch.forEach(stop=>stop()));await until();
    assert.equal(await one('.toast.remind').count(),0);
    assert(!await js(()=>PP.G.uiDrag));
    add('四条提醒同时出现，按住页签位置稳定、标题栏可拖动，解除后回到原比例');
    await page.setViewportSize({width:938,height:674});await until();
    const bar=await item('.bar').boundingBox();
    await page.mouse.move(bar.x+18,bar.y+11);await page.mouse.down();
    await page.mouse.move(931,659,{steps:3});await page.mouse.up();await until();
    await measure('drag-room');await shot('drag-room');
    await page.setViewportSize({width:350,height:342});await until();await measure('drag-shrunk');await shot('drag-shrunk');
    await click('.bar .x');assert.equal(await one(root).count(),0);
    assert(await js(()=>sf.privacy()));
    await js(()=>{PP.save.write();});
    const prev=await state();
    await page.reload({waitUntil:'domcontentloaded'});await page.waitForFunction(()=>window.PP?.started,null,{polling:40});
    const curr=await state();
    for(const k of ['ownerName','quiet','autoQuiet','rem','pomo','size','pace','menuScale','sound','city','weather','seasonFix','sleepMode','ambient','ambientVol','fpInvX','fpMouse','fpInvY','fpFull','fpMap','fpQ','fpFov','lightFrom','lightTo','lightMode','islePix','names','deskLook'])assert.deepEqual(curr[k],prev[k],k+' 重开后不应丢失');
    await js(()=>{PP.setMode('band',true);});
    await command('settings');await until();await measure('band');await close();
    assert.equal(await js(()=>PP.G.save.settings.mode),'band');
    add('长列表、提醒、拖动和缩窗，隔离档重开核对 26 项，再单独检查内建 2D 场景的设置页');
  }

}
runPlaytest(inspect,{setup,viewport:world?{width:710,height:498}:{width:350,height:342},persistOnReload:true,scrollbars:report.scrollbars,nativeGPU:world&&process.env.DESKTOPIA_GPU==='1'}).catch(err=>{console.error(err);process.exitCode=1;});
