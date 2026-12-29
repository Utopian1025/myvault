// 同时出现的专注、便签、名字、提醒以及右键。使用桌面临时存档，不采集用户文字。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {runPlaytest}=require('./playtest-browser.cjs');
const out=process.argv[2],before=process.argv.includes('--before');
fs.mkdirSync(out,{recursive:true});
runPlaytest(async page=>{
  const js=(fn,data)=>page.evaluate(fn,data),snap=name=>page.screenshot({path:path.join(out,name+'.png'),animations:'disabled'});
  const faults=[],rows=[],check=(good,why,data)=>{if(!good)faults.push([why,data]);};
  await js(async()=>{
    PP.onboard?.hide();PP.ui.closeAll();const {G,F}=PP,p=PP.mainPet();
    Object.assign(G.save.settings,{quiet:false,autoQuiet:false,names:'always',size:2,reduceMotion:true});
    p.interrupt(true);Object.assign(p,{inDoor:false,desktopArrival:null,held:false,airborne:false,anim:'idle',bubble:null,scaleMul:1});
    p.d.name='阿梨';p.run('stay',function*(){yield 600;});PP.doors.length=0;
    window.deskLabels=(phase,size,cmd,dx)=>{
      PP.ui.closeAll();
      G.save.settings.size=size;
      p.d.note='去花房看看新芽';G.hoverPet=p;
      p.x=Math.round(G.W*dx);p.y=G.ground;
      const len=G.save.settings.pomo[phase==='focus'?'focus':'brk']*60000;
      F.pomo={phase,start:Date.now()-.4*len,end:Date.now()+len*.6};
      p.bubble=null;p._purrText=null;
      if(cmd==='menu')PP.ui.petMenu(p,p.x,p.y-12*size);
      if(cmd==='remind')p.say('该喝水了。',30,'remind');
      const rows=[],old=PP.drawPixelLabel;
      PP.drawPixelLabel=(ctx,text,cx,y,style)=>{
        const a=old(ctx,text,cx,y,style),[w,h]=a;
        const isTime=/^(专注|休息) /.test(text);
        const left=Math.round(Math.max(2,Math.min(cx-w/2,G.W-w-3)));
        rows.push({text,left,top:y-(style.bg==='#fff3a6'?3:0),right:left+w,bottom:y+h,bg:style.bg,fg:style.fg,
          kind:isTime?'timer':text===p.d.name?'name':text===p.d.note?'note':'other'});
        return a;
      };
      try{PP.debug.render();}finally{PP.drawPixelLabel=old;}
      const box=PP.F.petBounds(p),el=document.querySelector('.menu'),m=el?.getBoundingClientRect();
      const all=[box,...rows,...(m?[m]:[])],hits=[];
      for(let i=1;i<all.length;i++)for(let j=0;j<i;j++){
        const a=all[i],b=all[j];
        if(a.top<b.bottom&&b.top<a.bottom&&a.left<b.right&&b.left<a.right)hits.push([i,j]);
      }
      return {rows,hits,box,menu:!!el,safe:G.H,shown:!!p.bubble||!!document.querySelector('.toast.remind')};
    };
    await document.fonts.ready;
  });
  for(const [width,height,size] of [[350,342,2],[424,362,3],[626,470,5],[922,626,6]]){
    await page.setViewportSize({width,height});
    await page.waitForFunction(()=>PP.G.W===innerWidth&&PP.G.H===innerHeight);
    for(const phase of ['focus','break'])for(const cmd of ['all','menu','restore','remind']){
      const dx=phase==='focus'?.51:.72;
      const rec=await js(args=>deskLabels(...args),[phase,size,cmd,dx]);
      const key=[width,phase,cmd].join('-');
      rows.push({key,...rec});
      if(cmd==='remind')await page.waitForTimeout(320);
      if(width===350||cmd==='all'||rec.hits.length)await snap(key);
      const names=rec.rows.map(x=>x.kind);
      check(!rec.hits.length,'遮挡',key);
      check(rec.rows.every(r=>r.left>0&&r.right<width&&r.top>=0&&r.bottom<rec.safe),'越界',key);
      check(cmd==='menu'?rec.menu&&!names.includes('name'):names.includes('name'),'名字偏好或菜单重复',key);
      check(cmd==='menu'||names.includes('note')&&names.includes('timer'),'便签和计时',key);
      check(cmd!=='remind'||rec.shown,'提醒可达',key);
    }
  }
  // 从桌宠身体上真正按右键。菜单里的按键不触发桌宠陪打。关掉后首次按 A 就要画出 A。
  await page.setViewportSize({width:424,height:362});
  await page.waitForFunction(()=>PP.G.W===424);
  const hit=await js(()=>{
    const {G,F}=PP,p=PP.mainPet();
    PP.ui.closeAll();F.pomoStop();F.clearCap();PP.doors.length=0;
    Object.assign(G.save.settings,{size:3,names:'hover',quiet:true});
    Object.assign(p,{inDoor:false,desktopArrival:null,inDen:false,peek:false,held:false,
      airborne:false,transit:false,isleHide:false,x:226,y:G.ground,scaleMul:1,petting:0,
      anim:'idle',sleeping:false,look:[0,0],lastBeat:null,carrying:false,bubble:null,target:null});
    p.d.note='';p.interrupt(true);p.run('idle',function*(){yield 300;});
    PP.debug.render();
    if(!p.hit(...p.headPos))throw Error('未找到头像');
    const key=F.onKey;
    window.strokes=[];
    F.onKey=function(name){
      const ret=key.call(F,name);
      const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
      canvas.width=G.W;canvas.height=G.H;
      const pixels=Array(7).fill(0),rect=ctx.fillRect;
      ctx.fillRect=function(x,y,w,h){
        if(w===3&&h===3&&ctx.fillStyle==='#39293e'){
          const i=x/3-3,j=y/3-2;
          if(i>=0&&i<5&&j>=0&&j<7)pixels[j]|=16>>i;
        }
        return rect.call(this,x,y,w,h);
      };
      F.render(ctx);
      strokes.push({name,pixels,anim:p.anim});
      return ret;
    };
    return p.headPos;
  });
  await page.mouse.click(...hit,{button:'right'});
  await page.locator('.menu [data-command=quiet]').waitFor({timeout:4400});
  await page.mouse.move(8,7);
  await page.keyboard.press('End');
  const paused=await js(()=>{const p=PP.F.main();return {frozen:p.frozen,menu:PP.ui.namesPet(p),held:p.held};});
  check(paused.menu&&!paused.held&&paused.frozen,'向外移鼠标后保留伙伴',paused);
  await snap('close-before');
  await page.keyboard.press('Escape');
  await page.keyboard.press('a');
  const typed=await js(()=>({strokes,closed:!PP.ui.modalOpen(),released:!PP.ui.namesPet(PP.F.main())}));
  await snap('close-typing');
  check(typed.closed&&typed.released&&typed.strokes.length===1&&typed.strokes[0].name==='A'&&
    typed.strokes[0].anim==='type'&&typed.strokes[0].pixels.join(',')==='14,17,17,31,17,17,17','关闭后的第一次陪打',typed);
  fs.writeFileSync(path.join(out,'labels.json'),JSON.stringify({rows,hit,paused,typed,faults},null,2));
  if(!before)assert.deepEqual(faults.slice(0,6),[]);
  return {frames:rows.length,faults};
},{nativeGPU:false,viewport:{width:350,height:342},initialSettings:{sound:false,mode:'mini'}}).catch(e=>{console.error(e);process.exitCode=1;});
