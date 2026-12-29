// 隔离存档与浏览器，调用和真实宠物右键相同的入口。无外部键盘、联网或原生权限。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {runPlaytest}=require('./playtest-browser.cjs');
const out=process.argv[2]&&path.resolve(process.argv[2]);
if(out)fs.mkdirSync(out,{recursive:true});
const quick=process.argv.includes('--quick');
const setup=async page=>{
  await page.route(/^https?:/,r=>r.abort());
  // 保留浏览器真实桌面重绘，切换后不能拿到上一个模式的画面。
  await page.emulateMedia({reducedMotion:'reduce'});
};
runPlaytest(async page=>{
  const trace=[],errors=[];
  const js=(fn,arg)=>page.evaluate(fn,arg);
  const shot=async name=>out&&page.screenshot({path:path.join(out,name+'.png'),animations:'disabled'});
  const check=(ok,why,item)=>{if(!ok)errors.push([why,item]);};
  await js(async()=>{
    PP.onboard?.hide(); PP.setView('top');
    const p=PP.mine()[0];p.d.name='小桃';
    window.paperQA={p};
    for(const f of ['woodcut','trail','pawseal','porthole','quill','penroll','waxstroke','waymarks']){
      const a=new Image();a.src='art/'+f+'.svg';await a.decode();
    }
    await document.fonts.ready;
  });
  for(const [w,h] of quick?[[350,342],[942,673]]:[[312,278],[350,342],[424,300],[612,440],[942,673],[1280,720],[1536,810]]){
    await page.setViewportSize({width:w,height:h});await page.waitForTimeout(75);
    for(const size of quick?[.8]:[.62,.7,.8,.9,1.05]){
      const row=await js(async size=>{
        const p=paperQA.p;PP.ui.closeAll();
        PP.G.save.settings.menuScale=size;PP.applyMenuScale();
        PP.ui.petMenu(p,innerWidth-8,innerHeight-44);await document.fonts.ready;
        const m=document.querySelector('.menu'),r=m.getBoundingClientRect();
        const list=[...m.querySelectorAll('button')];
        const items=list.map(b=>{
          const q=b.getBoundingClientRect(),art=b.querySelector(':scope > svg'),icon=art?.getBoundingClientRect();
          const name=art?.getAttribute('aria-hidden')==='true'&&icon.width>=16&&icon.height>=16&&
            art.getBBox().width>8&&art.getBBox().height>8?b.dataset.art:null;
          return {text:b.textContent,w:q.width,h:q.height,x:q.left,y:q.top,icon:name,cmd:b.dataset.command,
            overflow:b.scrollWidth>b.clientWidth+1||b.scrollHeight>b.clientHeight+1};
        });
        return {w:innerWidth,h:innerHeight,size,x:r.left,y:r.top,width:r.width,height:r.height,items,
          scroll:m.scrollHeight-m.clientHeight,safe:PP.safeB?.()||innerHeight,first:document.activeElement?.dataset.command};
      },size);
      trace.push(row);
      check(row.x>=0&&row.x+row.width<=w+.2&&row.y>=0&&row.y+row.height<=row.safe+.5,'窗口越界',row);
      const commands=row.items.map(a=>a.cmd?.replace(/^pet:.*:care$/,'care'));
      check(commands.join(',')==='expand,planet,care,family,quiet,reminders,settings'&&row.items[0].cmd===row.first,'顺序与首个命令',row);
      check(!row.items.some(i=>i.overflow||i.h<22)&&row.items.map(i=>i.icon).join(',')==='expand,planet,care,family,quiet,remind,settings','图标或命中范围',row);
      if(h>=342)check(row.scroll<=1,'七项应一屏看完',row);
      if(w===350||w===942)await shot(w+'-'+size+'-menu');
      for(const [key,k] of [['ArrowDown',1],['Tab',2],['End',6],['Shift+Tab',5],['Home',0],['ArrowUp',6]]){
        await page.keyboard.press(key);
        const focused=await js(()=>{
          const b=document.activeElement,r=b.getBoundingClientRect(),f=getComputedStyle(b);
          return {cmd:b.dataset.command,outline:f.outlineStyle,hit:b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))};
        });
        check(focused.cmd===row.items[k]?.cmd&&focused.outline!=='none'&&focused.hit,'聚焦 '+key,{w,h,size,focused});
        if(k===1&&size===.8&&(w===350||w===942))await shot(w+'-focus');
      }
      await page.keyboard.press('Escape');
      check(await js(()=>!document.querySelector('.menu')),'回到桌面',{w,h});
    }
    await js(async()=>{
      PP.ui.petPanel(paperQA.p);PP.ui.tick();await document.fonts.ready;PP.SCROLLWORK.place();
    });
    // 新版把近况放在“状态”页，检查真正点击翻页后的图标和可见区域，不能量隐藏节点。
    const profile=await js(()=>{
      const host=document.querySelector('.pet-folio'),hero=host.querySelector('.meadow .greet canvas');
      const label=host.querySelector('.nm b')?.textContent;
      const tap=token=>host.querySelector('[data-leaf="'+token+'"]').click();
      tap('state');PP.ui.tick();
      const last=host.querySelector('.needs .need:last-child');
      const body=last.closest('.body'),page=last.closest('.pet-page');
      const pos=n=>n.getBoundingClientRect(),b=pos(last).bottom;
      const result={margin:Math.min(pos(body).bottom,pos(page).bottom)-b,visible:pos(last).height>0&&pos(page).height>0,
        spill:body.scrollHeight-body.clientHeight,line:label,bg:!!(hero&&hero.width>=192&&pos(hero).width&&label==='小桃')};
      tap('now');
      return result;
    });
    trace.push({w,h,profile});
    check(profile.bg&&profile.visible,'肖像、名字或状态缺失',profile);
    if(w>=350&&h>=342)check(profile.margin>0,'近况未能一屏显示',{w,h,profile});
    if(w===350||w===942||profile.margin<=0)await shot(w+'-profile');
    await js(()=>PP.ui.closeAll());
  }
  if(!quick){
    const anchors=[];
    await js(()=>PP.setMode('mini'));
    for(const [w,h,size] of [[966,647,3],[350,342,2],[530,353,5],[610,367,6]]){
      await page.setViewportSize({width:w,height:h});
      await page.waitForFunction(()=>PP.G.W===innerWidth&&PP.G.H===innerHeight);
      for(const edge of ['left','right']){
        await js(({size,edge})=>{
          const {G,ui}=PP,p=paperQA.p;ui.closeAll();
          G.save.settings.size=size;G.save.settings.menuScale=1.05;PP.applyMenuScale();
          p.d.name='克莉丝蒂娜·玛格丽特和她带回来的花';
          p.interrupt(true);p.inDoor=false;p.desktopArrival=null;PP.doors.length=0;
          p.y=G.ground;p.x=edge==='right'?G.W-19*size:19*size;
          p.anim='idle';p.look=[0,0];p.inDen=false;p.held=false;p.bubble=null;G.hoverPet=p;
          p.run('standing',function*(){yield 20});
          ui.petMenu(p,p.x,p.y-12*size);
          paperQA.changed=G.t;
        },{size,edge});
        // 页面布局在当前任务里已生效，像素画在下一拍才会重绘。必须等到实际画布追上。
        await page.waitForFunction(()=>PP.G.t>paperQA.changed+.06);
        const view=await js(()=>{
          const m=document.querySelector('.menu'),p=paperQA.p,r=m.getBoundingClientRect(),pad=17*PP.G.S;
          const overlap=Math.max(0,Math.min(p.x+pad,r.right)-Math.max(p.x-pad,r.left))*Math.max(0,Math.min(p.y,r.bottom)-Math.max(p.y-2*pad,r.top));
          const room=innerWidth-2*pad-18>r.width||p.y-2*pad-16>r.height;
          const names=m.querySelector('span');
          const care=m.querySelector('[data-command$=\":care\"]'),peer=m.querySelector('[data-command=family]');
          return {room,oneLine:care.offsetHeight<=peer.offsetHeight+1,overlap,left:r.left,top:r.top,right:r.right,bottom:r.bottom,safe:PP.safeB(),overflow:m.scrollWidth>m.clientWidth+1,clipped:names?.scrollWidth>names?.clientWidth};
        });
        const item={w,h,size,edge,...view};anchors.push(item);
        check(view.oneLine&&view.overlap===0&&view.left>=0&&view.right<=w+.1&&view.bottom<=view.safe+.1&&!view.overflow,'边缘与长名',item);
        if(edge==='right')await shot('pet-'+w);
        await page.keyboard.press('End');
        await page.setViewportSize({width:w-32,height:h-20});
        await page.waitForFunction(()=>Math.abs(PP.G.W-innerWidth)<1);
        const focus=await js(()=>{const m=document.querySelector('.menu'),r=m?.getBoundingClientRect();return {cmd:document.activeElement?.dataset.command,r:r?.right,b:r?.bottom,safe:PP.safeB()};});
        check(focus.cmd==='settings'&&focus.r<=w-32+.1&&focus.b<=focus.safe+.1,'缩窗保留命令',{w,h,edge,focus});
        await page.keyboard.press('Escape');
        await page.setViewportSize({width:w,height:h});await page.waitForFunction(()=>PP.G.W===innerWidth);
      }
    }
    trace.push({anchors});
    // 门框展开时，即使窗口小且居中也要避开真正的门。门走视觉边界，伙伴走可点击边界。
    const openings=[];
    for(const [w,h,size] of [[350,342,2],[424,406,3],[580,516,5],[702,542,6]]){
      await page.setViewportSize({width:w,height:h});
      await page.waitForFunction(()=>PP.G.W===innerWidth&&PP.G.H===innerHeight);
      for(const scale of [.62,.8,1.05]){
        const item=await js(({size,scale})=>{
          const {G,ui}=PP,p=paperQA.p;ui.closeAll();
          G.save.settings.size=size;G.save.settings.menuScale=scale;PP.applyMenuScale();
          p.d.name='小桃';p.interrupt(true);p.inDoor=false;p.desktopArrival=null;PP.doors.length=0;
          p.scaleMul=1;p.y=G.ground;p.x=G.W*.5;p.run('standing',function*(){yield 60});
          const door=PP.openDoor(p.x,{petId:p.d.id});
          Object.assign(door,{phase:'open',hold:30,t:3});
          ui.petMenu(p,p.x,p.y-14*G.S);
          const m=document.querySelector('.menu'),r=m.getBoundingClientRect(),a=PP.doorBounds(p);
          const list=[...m.querySelectorAll('button')];
          const cuts=list.filter(b=>b.scrollWidth>b.clientWidth+1||b.scrollHeight>b.clientHeight+1);
          const touch=list.filter(b=>{
            const r=b.getBoundingClientRect();
            return !b.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
          });
          const overlap=Math.max(0,Math.min(a.right,r.right)-Math.max(a.left,r.left))*Math.max(0,Math.min(a.bottom,r.bottom)-Math.max(a.top,r.top));
          PP.debug.render();
          return {x:r.x,y:r.y,w:r.width,h:r.height,door:a,overlap,paired:!!m.dataset.pairs,commands:list.length,
            overflow:m.scrollWidth>m.clientWidth+1||m.scrollHeight>m.clientHeight+1,cuts:cuts.map(b=>b.dataset.command),touch:touch.map(b=>b.dataset.command)};
        },{size,scale});
        const r={viewport:[w,h],size,scale,...item};openings.push(r);
        if(w<=424||r.overlap)await shot('door-'+w+'-'+scale);
        check(r.commands===7&&!r.overlap&&!r.overflow&&!r.cuts.length&&!r.touch.length,'门前的菜单',r);
        if(r.paired){
          await page.keyboard.press('ArrowRight');
          check(await js(()=>document.activeElement?.dataset.command)==='planet','并排向右移到水晶球',r);
          await page.keyboard.press('ArrowLeft');
          check(await js(()=>document.activeElement?.dataset.command)==='expand','并排向左回到展开世界',r);
        }
        await page.keyboard.press('Escape');
      }
    }
    trace.push({openings});

  }
  if(out)fs.writeFileSync(path.join(out,'report.json'),JSON.stringify({trace,errors},null,2));
  assert.deepStrictEqual(errors.slice(0,4),[]);
  return {cases:trace.length,focus:trace.filter(a=>a.items).length*6};
},{viewport:{width:350,height:342},setup,scrollbars:true}).catch(e=>{console.error(e);process.exitCode=1;});
