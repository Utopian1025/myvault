// node scripts/test-journey-tools.cjs OUT [--island=...] [--roam=...] [--audit] [--scale=1.5] [--entries]
// 原生图形后端的实窗游戏与 DOM 合照。测量顶部四键的实际按压范围和焦点。
'use strict';
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const {runPlaytest}=require('./playtest-browser.cjs');
const arg=k=>process.argv.find(a=>a.startsWith('--'+k+'='))?.slice(k.length+3);
const out=process.argv[2],audit=process.argv.includes('--audit'),scale=Number(arg('scale'))||1;
fs.mkdirSync(out,{recursive:true});
// 在同一局依次打开实际功能，测量可见范围。鼠标点击不调用内部操作函数。
async function tryEntries(page,width,shot,settle){
  const log=[],timeout=12000;
  const state=()=>page.evaluate(()=>{
    const f=PP.isle.fpState(),s=PP.G.save.settings;
    return {pos:f&&[f.q.u,f.q.v,f.q.lv],id:PP.isle.dest(),full:s.fpFull,planet:s.planetView};
  });
  const at=async(sel,visible=true)=>page.locator(sel).first().waitFor({state:visible?'visible':'hidden',timeout});
  const tap=async sel=>page.locator(sel).first().click({timeout});
  const menu='.fpbar .jy-index',bar='.journey-tools > button[data-a=menu]';
  const screens={gate:'.routebook',journal:'.journal-book',bag:'.ecopanel',roam0:'.fpbar[data-tab="0"] .fpmenu nav',
    roam3:'.fpbar[data-tab="3"] .fpmenu nav',full:'.world-frame[data-view="world"]',planet:'.world-frame[data-view="planet"]',furn:'.furnbar'};
  const record=async (entry,selector)=>{
    await at(selector);await settle();
    const box=await page.locator(selector).first().evaluate(el=>{
      const rect=n=>{
        const b=n.getBoundingClientRect();
        return [b.x,b.y,b.width,b.height].map(Math.round);
      };
      const active=[...el.querySelectorAll('button')].filter(n=>n.getBoundingClientRect().width>0);
      const closers=active.filter(n=>/关闭|合上|收起|完成布置|返回|展开世界|×/.test(n.getAttribute('aria-label')||n.title||n.textContent));
      return {bounds:rect(el),closers:closers.map(n=>{
        const b=n.getBoundingClientRect();
        return {name:n.getAttribute('aria-label')||n.title||n.textContent,rect:rect(n),
          ok:n.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2))};
      })};
    });
    await shot(width+'-open-'+entry);
    return box;
  };
  try{
    for(const [entry,sel]of Object.entries(screens)){
      const initial=await state(),q={entry,initial};
      log.push(q);
      await tap(bar);await at(menu);
      await tap(menu+' [data-a='+entry+']');
      q.opened=await record(entry,sel);
      if(entry==='planet'){
        await tap(sel+' [data-pw=expand]');
      }else if(entry==='full'){
        await tap(bar);await tap(menu+' [data-a=full]');
      }else if(entry==='furn'){
        await tap(sel+' [data-a=done]');
      }else{
        await page.keyboard.press('Escape');await at(sel,false);
        if(entry.startsWith('roam')){await at(menu);await tap(menu+' [data-a=closeMenu]');}
      }
      await at(sel,false);await at(menu,false);await at(bar);await settle();
      q.after=await state();
      const [x,y,z]=q.initial.pos,[u,v,w]=q.after.pos;
      assert.equal(q.initial.id,q.after.id,entry+' 换了地点');
      assert(Math.hypot(x-u,y-v)<.035&&z===w,entry+' 主角位置变化 '+[x,y,z]+' → '+[u,v,w]);
      assert.equal(!!q.initial.full,!!q.after.full,entry+' 窗口模式未能恢复');
      assert.equal(!!q.initial.planet,!!q.after.planet,entry+' 水晶球模式未能恢复');
    }
  }catch(e){await shot(width+'-fail-'+log.at(-1).entry).catch(()=>{});throw e;}
  finally{fs.writeFileSync(path.join(out,width+'-entries.json'),JSON.stringify(log,null,2));}
}
async function test(page){
  const rows=[];
  await page.evaluate(async()=>{
    const P=PP,I=P.isle;
    if(!P.g3.init())throw Error('需要 WebGL 2');
    Object.assign(P.G.save.settings,{fpMouse:false,fpFull:true,journeyOpen:true,fpKeysHide:true,fpDist:0,fpMap:true,fpAdaptive:false});
    const env=P.env.get();P.season=()=>'summer';
    P.env.get=()=>({...env,time:{...env.time,phase:'day',light:.97},fx:{}});
    P.setView('isle');I.sync();I.fpStart();
    await document.fonts.ready;
    if(!await P.g3.fullWorld())throw Error('尚无完整地表');
  });
  await page.waitForFunction(()=>PP.isle.fpDebug.warmSt().vox&&PP.isle.fpState()?._cam,null,{timeout:98000});
  const shot=async id=>page.screenshot({path:path.join(out,id+'.png'),omitBackground:true});
  const keys=page.locator('.journey-tools > button[data-a]');
  const settle=async()=>page.evaluate(async()=>{
    for(let j=0;j<5;j++)await new Promise(requestAnimationFrame);
  });
  const state=async()=>page.evaluate(()=>{
    const host=document.querySelector('.journey-tools');
    const {x,y,width:w,height:h}=host.getBoundingClientRect(),L=PP.isle.rect();
    return {x,y,w,h,view:[L.vx0,L.vy0,L.vw,L.vh],s:devicePixelRatio,
      keys:Array.from(host.querySelectorAll(':scope > button[data-a]')).map(el=>{
        const b=el.getBoundingClientRect(),hits=[];
        for(const dx of [.14,.5,.86])for(const dy of [.23,.5,.77]){
          const at=document.elementFromPoint(b.x+b.width*dx,b.y+b.height*dy);
          hits.push(!!at&&el.contains(at));
        }
        const text=el.querySelector('small'),label=text.getBoundingClientRect();
        return {key:el.dataset.a,w:b.width,h:b.height,name:el.getAttribute('aria-label'),
          shortcut:el.getAttribute('aria-keyshortcuts'),hit:hits.filter(Boolean).length,
          title:el.title,text:label.height?text.textContent:null,width:label.width};
      })};
  });
  try{
    for(const [width,height]of [[344,258],[277,181],[320,295],[380,510],[718,344],[1004,688]]){
      await page.setViewportSize({width,height});await page.mouse.move(10,height-22);await settle();
      await page.evaluate(()=>{const p=PP.isle.fpState();p.mx=p.my=null;p.freeMouse=false;p.yaw=-1.635;p.pitch=.056;});
      await settle();
      const q=await state(),[, ,W,H]=q.view;
      rows.push(q);await shot(width+'-walk');assert(Math.abs(scale-q.s)<.001,'实际缩放与选项不一致');
      assert.deepEqual(q.keys.map(e=>e.key),['map','view','menu','out']);
      assert(q.x>=0&&q.y>=0&&q.x+q.w<=width&&q.y+q.h<=height);
      for(const k of q.keys)assert(k.hit===9&&k.w>=25&&k.h>=28&&k.name&&k.shortcut&&k.title,k.key+' 命中或读屏失败');
      if(!audit&&H<304)assert(q.h<=36&&q.keys.every(k=>!k.text),'小窗挡住视野');
      if(H>380&&W>360)assert(q.keys.every(k=>k.text),'宽窗应保留动作名称');
      const b=keys.nth(2);await b.hover();await settle();
      const hot=await state();
      assert(hot.w===q.w&&hot.h===q.h,'悬停后位置变了');
      if(!audit&&q.keys[2].w>=29)assert(hot.keys[2].text==='菜单'&&hot.keys[2].width<=q.keys[2].w);
      await shot(width+'-hover');
      await b.click();await page.locator('.fpbar .fpmenu').waitFor({state:'visible'});
      await shot(width+'-menu');
      const readMenu=async()=>page.evaluate(()=>{
        const menu=document.querySelector('.fpbar .jy-index'),body=menu.querySelector('.roam-body');
        const m=menu.getBoundingClientRect(),p=body.getBoundingClientRect();
        const issues=[],options=[];
        if(body.scrollHeight>body.clientHeight+1)issues.push('卷起 '+(body.scrollHeight-body.clientHeight));
        if(m.top<0||m.left<0||m.bottom>innerHeight+1||m.right>innerWidth+1)issues.push('外框');
        for(const el of body.querySelectorAll('button')){
          const b=el.getBoundingClientRect();
          options.push(el.dataset.a);
          if(b.top<p.top-1||b.bottom>p.bottom+1||b.height<23||el.scrollWidth>el.clientWidth+1||el.scrollHeight>el.clientHeight+1)
            issues.push([el.dataset.a,b.width,b.height,el.scrollWidth,el.scrollHeight]);
          if(!el.contains(document.elementFromPoint(b.x+b.width*.5,b.y+b.height*.5)))issues.push(el.dataset.a+' 命中');
        }
        return {options,issues};
      });
      q.menu=await readMenu();
      if(!audit){assert.equal(q.menu.options.length,8);assert.deepEqual(q.menu.issues,[],'初始目录有隐藏项');}
      if(width===277||width===344||width===320||width===380){
        await page.locator('.fpbar .jy-index [data-a=roam0]').click();
        await page.locator('.fpbar .fpmenu nav').waitFor({state:'visible',timeout:7500});
        await shot(width+'-settings');
      }
      await page.keyboard.press('Escape');await settle();
      if(await page.locator('.fpbar .jy-index').count())await page.keyboard.press('Escape');
      await page.locator('.fpbar .fpmenu').waitFor({state:'detached',timeout:6800});
      await settle();
      if(width===344||width===380){
        await keys.first().click();
        await page.waitForFunction(()=>PP.isle.fpDebug.mapState()?.r,null,{timeout:12500});
        await page.keyboard.press('Escape');
        await page.waitForFunction(()=>!PP.isle.fpDebug.mapState());
      }
      if(process.argv.includes('--entries')&&(width===277||width===380||width===1004))await tryEntries(page,width,shot,settle);
      console.log(width,height,q.w,q.h);
    }
    return {sizes:rows.length,scale};
  }finally{fs.writeFileSync(path.join(out,'keys.json'),JSON.stringify(rows,null,2));}
}
runPlaytest(test,{nativeGPU:true,deviceScaleFactor:scale,viewport:{width:866,height:624},setup:async page=>{
  page.setDefaultTimeout(185000);
  for(const [name,type]of [['island','js'],['roam','css']])if(arg(name)){
    await page.route('**/'+name+'.'+type+'*',r=>r.fulfill({status:200,body:fs.readFileSync(arg(name),'utf8'),
      contentType:(type==='js'?'application/javascript':'text/css')+';charset=utf-8'}));
  }
}}).catch(e=>{console.error(e);process.exitCode=1;});
