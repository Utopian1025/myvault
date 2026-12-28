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
    for(const f of ['woodcut','trail','pawseal','porthole','travelSigns','quill','penroll','waxstroke','waymarks']){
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
          const q=b.getBoundingClientRect(),g=getComputedStyle(b,'::before');
          return {text:b.textContent,w:q.width,h:q.height,x:q.left,y:q.top,position:g.backgroundPosition,cmd:b.dataset.command,
            overflow:b.scrollWidth>b.clientWidth+1||b.scrollHeight>b.clientHeight+1};
        });
        return {w:innerWidth,h:innerHeight,size,x:r.left,y:r.top,width:r.width,height:r.height,items,
          scroll:m.scrollHeight-m.clientHeight,safe:PP.safeB?.()||innerHeight,first:document.activeElement?.dataset.command};
      },size);
      trace.push(row);
      check(row.x>=0&&row.x+row.width<=w+.2&&row.y>=0&&row.y+row.height<=row.safe+.5,'窗口越界',row);
      check(row.items.length===6&&row.items[0].cmd===row.first,'首个命令',row);
      check(!row.items.some(i=>i.overflow||i.h<22)&&new Set(row.items.map(i=>i.position)).size===6,'图标或命中范围',row);
      if(h>=342)check(row.scroll<=1,'六项应一屏看完',row);
      if(w===350||w===942)await shot(w+'-'+size+'-menu');
      for(const [key,k] of [['ArrowDown',1],['Tab',2],['End',5],['Shift+Tab',4],['Home',0],['ArrowUp',5]]){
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
    const profile=await js(()=>{
      const host=document.querySelector('.pet-folio'),bar=host.querySelector('.bar'),last=host.querySelector('.needs .need:last-child');
      const body=last.closest('.body'),page=last.closest('.pet-page');
      const pos=n=>n.getBoundingClientRect(),b=pos(last).bottom;
      return {margin:Math.min(pos(body).bottom,pos(page).bottom)-b,spill:body.scrollHeight-body.clientHeight,
        line:bar.innerText.slice(0,28),bg:getComputedStyle(bar,'::before').backgroundImage.includes('pawseal.svg')&&getComputedStyle(bar,'::after').backgroundImage.includes('trail.svg')};
    });
    trace.push({w,h,profile});
    check(profile.bg,'页眉缺失',profile);
    if(w>=350&&h>=342)check(profile.margin>0,'近况未能一屏显示',{w,h,profile});
    if(w===350||w===942||profile.margin<=0)await shot(w+'-profile');
    await js(()=>PP.ui.closeAll());
  }
  if(out)fs.writeFileSync(path.join(out,'report.json'),JSON.stringify({trace,errors},null,2));
  assert.deepStrictEqual(errors.slice(0,4),[]);
  return {cases:trace.length,focus:trace.filter(a=>a.items).length*6};
},{viewport:{width:350,height:342},setup,scrollbars:true}).catch(e=>{console.error(e);process.exitCode=1;});
