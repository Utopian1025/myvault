// 极简陪伴。只用隔离页面，鼠标和键盘由 Playwright 发入该页，绝不读取当前桌面。
// node scripts/test-pet-principal.cjs ../Desktopia-evidence/B9/tiny/after
// --from=源码快照目录 复拍旧版。--probe 允许负例。分组可用 --gestures、--surface 或 --detail。
'use strict';
const fs=require('node:fs'),path=require('node:path');
const {runPlaytest}=require('./playtest-browser.cjs');
const out=path.resolve(process.argv[2]||'../Desktopia-evidence/B9/tiny/new');
const before=process.argv.find(a=>a.startsWith('--from='))?.slice(7);
const probe=process.argv.includes('--probe');
const only=process.argv.includes('--gestures');
fs.mkdirSync(out,{recursive:true});
function png(name,url){fs.writeFileSync(path.join(out,name+'.png'),Buffer.from(url.split(',')[1],'base64'));}
const served=[];
async function setup(page){
  if(before)for(const file of ['pet','sprites','beasts','quad','interact','features']){
    const src=path.join(before,file+'.js');
    if(fs.existsSync(src))await page.route('**/js/'+file+'.js*',r=>{served.push(file);return r.fulfill({path:path.resolve(src),contentType:'application/javascript'});});
  }
  await page.addInitScript(()=>{
    let x=642166;
    Math.random=()=>((x=Math.imul(x,1664525)+1013904223>>>0)/4294967296);
    const raf=requestAnimationFrame;
    window.requestAnimationFrame=fn=>fn.name==='loop'?(window._loop=fn,0):raf(fn);
  });
}
async function play(page){
  const result={source:before?'对照':'工作树',checks:0,probe,fail:[],moves:[],inputs:[]};
  const check=(cond,f)=>{result.checks++;if(!cond)result.fail.push(f);};
  const write=()=>fs.writeFileSync(path.join(out,'desk.json'),JSON.stringify(result,(_,v)=>typeof v==='number'?+v.toFixed(4):v,2));
  if(before){
    if(!served.includes('pet')||!served.includes('interact')||!served.includes('sprites'))throw Error('未加载对照脚本 '+JSON.stringify(served));
    result.served=served;
  }
  await page.bringToFront();
  await page.waitForFunction(()=>!!window._loop);
  result.enter=await page.evaluate(()=>{
    if(window.petAPI)throw Error('需独立试玩窗口');
    const {G,F}=PP,s=G.save.settings,stage=document.querySelector('#stage');
    PP.onboard?.hide();
    PP.ui.closeAll();
    Object.assign(s,{isle:false,taskbar:false,quiet:false,autoQuiet:false,sound:false,size:2,sceneZ:1,names:'hover',reduceMotion:false});
    const elapsed=Date.now()-performance.now();
    let time=performance.now(),grid;
    Date.now=()=>Math.round(elapsed+time);
    Object.defineProperty(performance,'now',{value:()=>time,configurable:true});
    const advance=ms=>{time+=ms;};
    function view(id){
      const a=PP.curView(),target=id==='mini'?'top':'band';
      // 原生菜单已移除“风景”入口，旧存档还会在这两种模式间切换，直接验同一个视图接口。
      PP.setView(target,true);
      const b=PP.curView(),tray=PP.menuModel(null,true);
      return {a,b,id:target,alone:G.pets.length,checked:b===target&&(b!=='top'||tray.some(x=>x.id==='expand'))};
    }
    const trip=view('mini'), p=PP.mainPet();
    if(!p)throw Error('未找到桌宠');
    function paint(){PP.debug.render();if(!p._stamp)throw Error('没有角色像素 '+p.anim+' '+p.action);}
    function reset(species,size,mode='normal',coat){
      advance(1400);F.pomoStop();F.clearCap();F.keys.length=0;PP.ui.closeAll();
      Object.assign(s,{size,quiet:mode==='quiet',autoQuiet:mode==='work',reduceMotion:mode==='still'});
      if(mode==='work')for(let i=12;i>0;i--)F.keys.push(Date.now()-i*480);
      p.interrupt(true);p.d.stats.pokes=0;
      Object.assign(p.d,{species,coat:coat||PP.SPECIES[species].coats[0],name:'小麦',trust:55,affection:18,shiny:false,custom:null,lop:false,outfit:'',note:''});
      Object.assign(p.tr,{timid:.12,curious:.75});
      Object.assign(p.n,{battery:89,energy:94,hunger:81,thirst:91,social:87,fun:75});
      Object.assign(p,{x:G.W-172,y:G.ground,vx:0,vy:0,t:3.08,anim:'idle',eyes:'open',mouth:'w',facing:1,held:false,
        inDoor:false,inDen:false,isleHide:false,sleeping:false,peek:false,blush:false,airborne:false,hat:null,
        petting:0,purr:0,bubble:null,expr:null,edgePeek:null,transit:false,target:null,outing:null,pokeTimes:[],
        vyaw:null,look:[0,0],eyeS:null,lastBeat:null,leftBeat:false,heat:0,touchPose:null,jy:0,jvy:0,jsk:0,jvsk:0,tsw:0,tvs:0,
        wiggle:0,stretch:0,squash:0,blinkT:15,blinking:0,sulk:0,dizzy:0,thrown:false,carry:null,flying:false,wade:0,
        hunting:false,_resume:null,_head:null,_stamp:null,grabPeek:null,partner:null,transform:null,struggle:false,scaleMul:1,_purrText:null});
      G.hoverPet=null;G.particles.length=0;Object.assign(G.mouse,{onScreen:false,vx:0,vy:0});
      G.user.typing=false;G.user.lastKey=0;
      p.run('idle',PP.ACTIONS.idle);
      document.activeElement?.blur();paint();
      return p.headPos.map(Math.round);
    }
    function tick(ms,hz=30){
      const n=Math.ceil(ms*hz/1000);
      for(let i=0;i<n;i++){advance(ms/n);PP.debug.update(ms/n/1000);}
    }
    function chamber(k,n,w=214,h=176){
      const el=document.createElement('canvas');el.width=k*w;el.height=n*h;
      grid={el,ctx:el.getContext('2d'),k,w,h};
    }
    function record(i,anchor='feet'){
      paint();
      const {ctx,k,w,h}=grid, x=i%k*w,y=Math.floor(i/k)*h;
      ctx.fillStyle=(i%k+Math.floor(i/k))%2?'#ece5d5':'#354353';ctx.fillRect(x,y,w,h);
      const [u,v]=anchor==='tip'?[G.mouse.x,G.mouse.y]:[p.x,p.y];
      const px=Math.round(u-w/2),py=Math.round(v-(anchor==='tip'?h*.468:anchor==='full'?h-33:h-9));
      ctx.drawImage(stage,px,py,w,h,x,y,w,h);
      // 蓝点记下事件坐标。移除蓝点后就是原画布裁切。
      if(anchor==='tip'){
        const sx=x+u-px,sy=y+v-py;
        ctx.fillStyle='#2cbfdc';ctx.fillRect(sx-1,sy-1,2,2);
      }
    }
    const url=()=>grid.el.toDataURL();
    function sample(){
      paint();
      const head=p.headPos,b=p._stamp,m=G.mouse;
      return {x:p.x,y:p.y,f:p.facing,v:[p.vx,p.vy],time:G.t,act:p.action,anim:p.anim,held:p.held,flight:p.airborne,
        edge:p.edgePeek?.side,look:p.look,trust:p.d.trust,pokes:p.d.stats.pokes,expr:p.expr?.eyes,grip:b.head,turn:[p.eyeS?.headX,p.eyeS?.headY],stretch:p.stretch,swing:p.heldSwing,jsk:p.jsk,scale:G.S,focus:G.hoverPet===p,tip:[m.x,m.y],speed:[m.vx,m.vy],
        eyes:b.eyes,near:Math.hypot(m.x-head[0],m.y-head[1])/G.S,hit:p.hit(...head),key:p.keyPhase,chat:p.bubble?.kind||null,soundText:!!p._purrText,
        working:F.working(),silent:F.hushed()};
    }
    window.tiny={p,G,F,s,stage,view,reset,paint,tick,advance,sample,chamber,record,url};
    return trip;
  });
  check(result.enter.b==='top'&&result.enter.checked&&result.enter.alone===1,'视图接口未进入极简');
  const reset=(sp,size,mode,coat)=>page.evaluate(xs=>tiny.reset(...xs),[sp,size,mode,coat]);
  const clock=ms=>page.evaluate(dt=>tiny.advance(dt),ms);
  const tick=(ms,hz=30)=>page.evaluate(([dt,h])=>tiny.tick(dt,h),[ms,hz]);
  const state=()=>page.evaluate(()=>tiny.sample());
  const move=async(x,y,ms=36)=>{await clock(ms);await page.mouse.move(Math.round(x),Math.round(y));};
  const record=(i,a)=>page.evaluate(([i,a])=>tiny.record(i,a),[i,a]);
  const chamber=(...args)=>page.evaluate(args=>tiny.chamber(...args),args);
  const atlas=async name=>png(name,await page.evaluate(()=>tiny.url()));
  await tick(100); // 新模式按自身桌面基线归位
  const actions={reset,tick,move,clock,state,record,chamber,atlas,write};
  const detailOnly=process.argv.includes('--detail'), surfaceOnly=process.argv.includes('--surface');
  if(!only&&!detailOnly)await surface(page,result,check,actions);
  if(!surfaceOnly&&!only){
    await detail(page,result,check,actions);
    await clockCases(page,result,check,actions);
  }
  if(!detailOnly&&!surfaceOnly){
    await grips(page,result,check,actions);
    if(!only)await inputs(page,result,check,actions);
    await boundaries(page,result,check,actions);
  }
  result.exit=await page.evaluate(()=>{
    const go=tiny.view('band');
    const back=tiny.view('mini');
    return {go,back};
  });
  check(result.exit.go.b==='band'&&result.exit.back.b==='top'&&result.exit.back.alone===1&&result.exit.back.checked,'模式往返未恢复');
  write();
  if(!probe&&result.fail.length)throw Error(result.fail.join('，'));
  return {checks:result.checks,fail:result.fail};
}
async function grips(page,result,check,{reset,tick,move,state,record,chamber,atlas,write}){
  const samples=[
    ['cat',2,'wait',30],['frog',1,'wait',15],['rabbit',3,'wait',60],['camel',2,'wait',24],
    ['otter',3,'flick',30],['duck',2,'slow',30],['hippo',2,'away',30],['fox',2,'blur',30],
    ['shark',3,'wait',120],['dog',2,'quick',30],['crab',1,'edge',30],['octopus',4,'wait',24]
  ];
  await chamber(6,samples.length,181,189);
  for(const [r,[sp,S,kind,hz]] of samples.entries()){
    const [x,y]=await reset(sp,S,'work');
    await move(x,y,500);
    const before=await state();
    check(before.hit&&before.focus,sp+' 抓起前点击未命中');
    await record(r*6);
    await page.mouse.down();
    for(let j=1;j<=4;j++){
      const dx=kind==='slow'?23:59,dy=kind==='slow'?24:54;
      await move(x-j*dx,y-j*dy,kind==='slow'?135:17);
      if(kind!=='quick')await tick(16,hz);
      if(j===2)await record(r*6+1,'tip');
    }
    if(kind==='away'){await move(-45,135);await tick(90,hz);await move(410,185);await tick(33,hz);}
    if(kind==='edge'){await move(3,157);await tick(48,hz);}
    await record(r*6+2,'tip');
    const grab=await state();
    if(!['quick','slow','flick'].includes(kind))await tick(520,hz);
    await record(r*6+3,'tip');
    const rest=await state();
    if(kind==='blur')await page.evaluate(()=>window.dispatchEvent(new Event('blur')));
    await page.mouse.up();
    const release=await state();
    await tick(100,hz);await record(r*6+4);
    let n=0;
    while(n++<Math.ceil(1.8*hz)&&await page.evaluate(()=>tiny.p.airborne))await tick(1000/hz,hz);
    await record(r*6+5);
    const end=await state();
    result.moves.push({sp,S,kind,hz,grab,rest,release,end});
    check(grab.held&&!release.held&&!end.held&&!end.flight,sp+' 抓放状态未恢复');
    check(![grab,rest,release,end].some(x=>x.chat||x.soundText),sp+' 工作中出现普通闲聊');
    if(kind==='wait'||kind==='away'||kind==='blur'){
      check(Math.hypot(...release.v)<.01&&release.trust===before.trust,sp+' 停留误抛');
      check(Math.abs(end.x-rest.tip[0])<3,sp+' 落地横移');
      check(rest.near<3.2,sp+' 头部离开落指点过远');
    }
    if(kind==='edge')check(release.edge==='left'&&!release.flight,sp+' 躲到桌面边缘失效');
    if(kind==='flick')check(release.v[0]<-200&&release.trust<before.trust,'明确抛掷行为丢失');
    if(kind==='quick')check(Math.abs(release.x-rest.tip[0])<5,'帧间快速松手，角色留在起点');
    if(kind==='slow')check(release.trust===before.trust&&Math.abs(release.v[0])<130,'慢拖误扣信任');
    write();
  }
  await atlas('grip');
}
async function clockCases(page,result,check,{reset,tick,move,state,record,chamber,atlas,write}){
  const L=c=>{
    if(c.length===4)c='#'+c.slice(1).split('').map(v=>v+v).join('');
    const [r,g,b]=[1,3,5].map(i=>{
      const x=parseInt(c.slice(i,i+2),16)/255;
      return x<=.04045?x/12.92:((x+.055)/1.055)**2.4;
    });
    return r*.2126+g*.7152+b*.0722;
  };
  result.clock=[];
  await chamber(4,3,339,226);
  for(const [i,S] of [1,2,4].entries()) {
    const [x,y]=await reset('rabbit',S,'quiet');
    await move(x,y,850);
    // 等停留短笺展开，核对当前按钮与底纸的完整覆盖范围。
    await tick(327);await state();await tick(42);await state();
    for(let j=0;j<4;j++){
      const labels=await page.evaluate(j=>{
        const {p,s,F,paint}=tiny,draw=PP.drawPixelLabel,labels={};
        s.names=j%2===1?'always':'hover';
        if(!j)F.pomoStart();
        if(j===2)F.pomo={phase:'break',start:Date.now(),end:Date.now()+s.pomo.brk*60000};
        PP.drawPixelLabel=(ctx,label,x,y,style)=>{
          const [w,h]=draw(ctx,label,x,y,style),rect={x,y,w,h,bg:style?.bg,fg:style?.fg};
          if(label===p.d.name)labels.name=rect;
          if(/^(专注|休息)/.test(label))labels.timer=rect;
          return [w,h];
        };
        try{paint();}finally{PP.drawPixelLabel=draw;}
        const host=document.querySelector('.hoverbar[role="toolbar"]');
        const buttons=[...host?.querySelectorAll('button[data-h]')||[]].map(b=>b.getBoundingClientRect());
        if(host)buttons.push(host.getBoundingClientRect());
        const overlaps=a=>a&&buttons.some(b=>b.left<a.x+a.w/2&&b.right>a.x-a.w/2&&b.top<a.y+a.h&&b.bottom>a.y);
        labels.ring=host?buttons.length-1:0;
        labels.overlap=!!(overlaps(labels.timer)||overlaps(labels.name));
        return labels;
      },j);
      const {name,timer}=labels;
      const contrast=timer?.bg?(L(timer.bg)+.05)/(L(timer.fg)+.05):0;
      const {ring,overlap}=labels;
      result.clock.push({S,j,name,timer,contrast,ring,overlap});
      check(ring===3&&!overlap,S+' 计时器与停留短笺 '+j);
      check(!!name===(j%2===1),S+' 名字牌偏好 '+j);
      check(contrast>=7 && timer.x-timer.w/2>=0&&timer.y>=0,S+' 专注或休息计时 '+j);
      await record(i*4+j,'full');
      if(S===2&&j===0)await page.screenshot({path:path.join(out,'focus-screen.png'),omitBackground:true,clip:{x:510,y:234,width:418,height:338}});
      await tick(63);
    }
  }
  await atlas('timer');
  await page.evaluate(()=>{tiny.s.names='hover';tiny.F.pomoStop();tiny.F.syncQuiet();});
  write();
}
async function boundaries(page,result,check,{reset,tick,move,state,record,chamber,atlas,write}){
  result.limits=[];
  for(const [sp,S,hz,kind] of [
    ['rabbit',4,15,'top'],['shark',2,30,'top'],['cat',1,120,'top'],
    ['pig',2,60,'blur'],['duck',2,24,'reverse'],['dog',2,60,'brief'],
    ['otter',2,30,'wait'],['penguin',3,30,'still'],['cat',1,30,'sleep']
  ]){
    const [x,y]=await reset(sp,S,kind==='still'?'still':'work');
    await move(x,y,800);await page.mouse.down();
    await move(x-115,y-121,33);await tick(32,hz);
    if(kind==='reverse')await tick(340,hz);
    if(kind==='sleep')await tick(6150,hz);
    const isTop=kind==='top';
    const tx=kind==='blur'?-58:kind==='reverse'?x+60:x-210;
    const ty=kind==='blur'?-116:isTop?35:y-240;
    await move(tx,ty,22);await tick(16,hz);
    if(kind==='brief')await tick(21,hz);
    if(kind==='wait'||kind==='still')await tick(145,hz);
    const held=await state();
    if(kind==='blur')await page.evaluate(()=>window.dispatchEvent(new Event('blur')));
    await page.mouse.up();
    const release=await state();
    const path=await page.evaluate(hz=>{
      const {p,G,paint,tick}=tiny;
      let minTop=Infinity,inside=true,t=0;
      while(t<2200&&p.airborne){
        tick(1000/hz,hz);t+=1000/hz;paint();
        const e=p._stamp.extent;
        minTop=Math.min(minTop,p.y-G.S*e.top);
        inside=inside&&p.x-e.left*G.S>=0&&p.x+e.right*G.S<=G.W;
      }
      return {minTop,inside,t,flight:p.airborne};
    },hz);
    const end=await state();
    result.limits.push({sp,S,hz,kind,held,release,path,end});
    check(path.inside&&!path.flight&&!release.edge&&!end.held,sp+' '+kind+' 未正确回到桌面');
    if(isTop)check(path.minTop>=-1,sp+' 抛掷时离开屏幕上缘');
    if(kind==='blur')check(!release.edge&&release.trust===55&&path.minTop>=-1,'越界失焦误藏或误抛');
    if(kind==='reverse')check(release.v[0]>250,'停住再反向抛出失效');
    if(kind==='brief')check(release.v[0]<-220,'轻甩手势丢失');
    if(kind==='wait')check(release.v[0]===0&&release.trust===55,'拖停 145ms 误抛');
    if(kind==='still')check(held.swing===0,'减少动效仍在摇摆');
    if(kind==='sleep')check(!held.chat&&!end.chat,'长时间拎起后出现闲聊');
    write();
  }
}
async function surface(page,result,check,{reset,write}){
  await reset('cat',2,'quiet');
  const data=await page.evaluate(()=>{
    const {p,s,G}=tiny,list=[];
    G.hoverPet=null;p.x=132.35;p.y=201.3;
    const canvas=document.createElement('canvas');canvas.width=264;canvas.height=232;
    const ctx=canvas.getContext('2d',{willReadFrequently:true});
    for(let size=1;size<=4;size+=.25){
      s.size=size;
      const row={size,frames:0,ink:0,miss:0,blocked:0};
      for(const sp of Object.keys(PP.SPECIES)){
        p.d.species=sp;p.d.coat=PP.SPECIES[sp].coats[0];
        const n=44*size, m=45*size|0, lo=Math.floor(p.x-22*size), top=Math.round(p.y-41*size);
        ctx.clearRect(0,0,canvas.width,canvas.height);
        p.render(ctx);
        const pix=ctx.getImageData(lo,top,n,m).data, b=p._stamp;
        if(!b||!p.hit(...p.headPos))throw Error('找不到互动点 '+sp+' '+size);
        row.frames++;
        for(let y=0;y<m;y++)for(let x=0;x<n;x++){
          const u=x+lo,v=y+top,ink=pix[(y*n+x)*4+3]>=127;
          const hit=p.hit(u,v);
          if(ink){row.ink++;if(!hit)row.miss++;}
          else if(hit)row.blocked++;
        }
      }
      list.push(row);
    }
    return list;
  });
  result.surface=data;
  // 一只留在桌上、一只被拖起。单独统计同尺寸循环时 blit 新分配的像素缓冲。
  result.buffers=await page.evaluate(()=>{
    const ctx=document.createElement('canvas').getContext('2d',{willReadFrequently:true});
    const make=(species,anim)=>PP.SPR.drawPet({
      species,anim,t:.45,facing:1,eyes:'open',look:[0,0],mouth:'w',stretch:.18,
      pal:PP.SPR.PAL[species][PP.SPECIES[species].coats[0]],coatKey:PP.SPECIES[species].coats[0]
    });
    const a=make('dog','idle'),b=make('cat','held');
    const both=()=>{
      ctx.clearRect(0,0,300,150);
      PP.SPR.blit(ctx,a,25,24,2);PP.SPR.blit(ctx,b,140,24,2);
    };
    both();
    const expected=ctx.getImageData(0,0,300,150).data;
    const api=CanvasRenderingContext2D.prototype,original=api.createImageData;
    let created=0;
    api.createImageData=function(...args){created++;return original.apply(this,args);};
    try{for(let i=0;i<180;i++)both();}finally{api.createImageData=original;}
    const current=ctx.getImageData(0,0,300,150).data;
    return {blits:360,created,same:expected.every((v,i)=>v===current[i])};
  });
  check(result.buffers.created===0&&result.buffers.same,'常规和悬空交替反复重建像素缓冲或留旧帧');
  for(const r of data)check(r.miss===0 && (r.size===1||r.blocked===0),r.size+'× 有可见处未命中或挡住透明处');
  write();
}
async function detail(page,result,check,{reset,tick,move,clock,state,record,chamber,atlas,write}){
  // 把呼噜的生成、绘制、提醒的到达分开验，不依赖听浏览器扬声器。
  result.purr=[];
  const modes=['normal','quiet','work','focus','transition'];
  await chamber(4,modes.length,334,286);
  for(const [r,mode] of modes.entries()){
    const [x,y]=await reset('cat',3,mode);
    await page.evaluate(mode=>{
      const {p,F}=tiny;
      p.cooldown.purrText=0;
      if(mode==='focus')F.pomoStart();
      F.syncQuiet(true);
    },mode);
    await move(85,137,500);
    await move(x,y,452);
    await tick(18);
    await record(r*4,'full');
    for(const dx of [-8,8,-8,8]){
      await move(x+dx,y,132);
      await tick(23);
    }
    const read=()=>page.evaluate(()=>{
      const {p,F,paint,G}=tiny,actual=PP.drawPixelLabel;
      let visible=false,name=false;
      PP.drawPixelLabel=(ctx,label,...args)=>{
        if(p._purrText?.text===label)visible=true;
        if(p.d.name===label)name=true;
        return actual(ctx,label,...args);
      };
      try{paint();}finally{PP.drawPixelLabel=actual;}
      return {visible,name,purr:p.purr,stroke:p.petting,bubble:p.bubble?.kind,quiet:F.hushed(),queued:!!p._purrText,
        voiced:G.particles.some(f=>f.kind==='text')};
    });
    const stroke=await read();await record(r*4+1,'full');
    if(mode==='transition')await page.evaluate(()=>PP.menuRun('quiet'));
    await tick(85);
    const touch=await read();await record(r*4+2,'full');
    let notice;
    if(mode!=='normal'){
      notice=await page.evaluate(()=>{
        const {G,p,s,F}=tiny;
        Object.assign(s.rem,{water:1,stretch:0,list:[]});F.lastWater=Date.now()-120000;
        G.user.lastActive=Date.now();
        F.second();s.rem.water=0;
        return p.bubble?.kind==='remind'&&p.bubble.text.includes('喝水');
      });
      await tick(249);
    }else await tick(921);
    await record(r*4+3,'full');
    result.purr.push({mode,stroke,touch,notice});
    check(stroke.purr>0&&stroke.stroke>0,mode+' 没有抚摸动作');
    if(['normal','transition'].includes(mode))check(stroke.visible&&!stroke.quiet,mode+' 普通失去呼噜');
    if(mode!=='normal'){
      check(!touch.name,mode+' 工作中自动弹出名牌');
      check(touch.quiet&&!touch.queued&&!touch.visible&&!touch.bubble&&!touch.voiced,mode+' 安静后仍有呼噜或闲聊文字');
      check(notice,mode+' 抚摸中未收到喝水提醒');
    }
    write();
  }
  await atlas('quiet');
  result.cycles=await page.evaluate(()=>{
    const {p,F,G,s,paint}=tiny, rows=[];
    F.keys.length=0;s.autoQuiet=false;
    if(s.quiet)PP.menuRun('quiet');
    F.pomoStop();
    for(const via of ['quiet','work','focus']){
      const flip=on=>{
        if(via==='quiet')PP.menuRun('quiet');
        if(via==='work'){
          s.autoQuiet=on;F.keys.length=0;
          if(on)for(let i=0;i<12;i++)F.keys.push(Date.now()-600*i);
        }
        if(via==='focus')on?F.pomoStart():F.pomoStop();
        F.syncQuiet();paint();
      };
      p.cooldown.purrText=0;
      p.say('测试提醒',9,'remind');
      F.purr(p);
      const before=!!p._purrText;
      flip(true);F.purr(p);
      const hush=F.hushed()&&!p._purrText&&p.purr>0;
      const notice=p.bubble?.kind==='remind'&&p.bubble.text==='测试提醒';
      flip(false);
      const cleared=!F.hushed()&&!p._purrText;
      F.purr(p);const resumed=!!p._purrText;
      flip(true);
      const twice=!p._purrText&&p.bubble?.text==='测试提醒';
      flip(false);
      rows.push({via,before,hush,notice,cleared,resumed,twice});
    }
    p.bubble=null;
    return rows;
  });
  for(const r of result.cycles)check(['before','hush','notice','cleared','resumed','twice'].every(k=>r[k]),r.via+' 取消和重开未正确保留提醒或恢复呼噜');
  write();
}
async function inputs(page,result,check,{reset,tick,move,clock,state,record,chamber,atlas,write}){
  const roster = [
    ['cat',1,'work'],['rabbit',2,'quiet'],['dog',3,'normal'],['shark',3,'normal'],
    ['duck',1,'quiet'],['turtle',2,'work'],['camel',3,'quiet'],['penguin',4,'work']
  ];
  await chamber(8,roster.length,161,194);
  for(const [r,[sp,S,mode]] of roster.entries()){
    const seq=[];
    const snap=async()=>{await record(r*8+seq.length,'full');seq.push(await state());};
    const [x,y]=await reset(sp,S,mode);
    await snap();
    await move(x+120,y-66,400);
    await tick(122);await snap();
    await move(x-174,y,350);
    await tick(120);await snap();
    await tick(400);await snap();
    await move(x-18,Math.min(568,y+78),300);await tick(397);await snap();
    await move(x,y-166,290);await tick(425);await snap();
    const [mx,my]=await page.evaluate(()=>tiny.p.headPos.map(Math.round));
    await move(mx,my,410);await tick(71);await page.mouse.down();
    await clock(65);await page.mouse.up();await tick(50);await snap();
    await tick(230);await snap();
    result.inputs.push({sp,S,mode,seq});
    check(seq[0].scale===S,sp+' 尺寸错误');
    check(seq[1].look[0]>.24&&seq[2].look[0]<-.24,sp+' 未向鼠标追视');
    check(seq[2].f===1&&seq[3].f===-1,sp+' 转身时机');
    check(seq[4].look[1]>.32&&seq[5].look[1]<-.36,sp+' 未追踪上下');
    check(seq[4].turn[1]===1&&seq[5].turn[1]===-1,sp+' 稳定注视后未俯仰');
    check(seq[6].pokes===1&&(seq[6].act==='poked'||seq[6].flight||seq[6].expr),sp+' 点击动作未生效');
    if(mode!=='normal')check(seq.every(f=>f.silent&&!f.chat&&!f.soundText),sp+' 安静或工作时出现文字');
    write();
  }
  await atlas('attend');
  await chamber(7,roster.length,281,174);
  for(const [r,[sp,S,mode]] of roster.entries()){
    const seq=[];
    const snap=async()=>{await record(r*7+seq.length);seq.push(await state());};
    const [x,y]=await reset(sp,S,mode);
    await move(x+120,y-130,950);await tick(135);await snap();
    await page.keyboard.press('a');await tick(48);await snap();await tick(164);await snap();
    await page.keyboard.press('z');await tick(57);await snap();await tick(102);await snap();
    await page.keyboard.press('Enter');await tick(52);await snap();await tick(523);await snap();
    result.inputs.push({sp,S,mode,keys:seq});
    check(seq[1].key===1&&seq[3].key===3&&seq[5].key===1,sp+' 按键落爪错误');
    check(seq[1].look[0]<-.25&&seq[3].look[0]>.25&&seq[5].look[1]>.51,sp+' 按键视线错误');
    if(mode!=='normal')check(seq.every(f=>f.silent&&!f.chat&&!f.soundText),sp+' 安静或工作时敲字出现文字');
    write();
  }
  await atlas('key');
  // 真正的多宠模式。先在场景里让两只叠放，再用不同的鼠标按压逐只拖走。
  result.pairs=[];
  for(const dy of [1,0]) {
    await reset('cat',3,'work');
    const {x,y,stop,at}=await page.evaluate(dy=>{
      const {G,p,paint,view}=tiny;
      if(PP.curView()!=='band')view('band');
      const b=tiny.other=PP.Pet.create('dog',null,'小满',{shiny:false});
      G.all.push(b);PP.hereNow(p);PP.hereNow(b);PP.syncPets();
      if(!G.pets.includes(p)||!G.pets.includes(b))throw Error('多宠场景不可见');
      const [l,r]=PP.scene.vzone(),at=Math.round(l*.22+r*.78),stop=Math.round(l*.75+r*.25);
      for(const q of [p,b]){
        q.interrupt(true);q.x=at;q.y=q.floor;q.inDoor=q.inDen=q.isleHide=q.transit=false;q.wade=0;q.surf=null;
        q.anim='idle';q.run('idle',PP.ACTIONS.idle);
      }
      b.y=p.y+dy;b.facing=1;paint();
      const [x,y]=b.headPos.map(Math.round);
      if(!p.hit(x,y)||!b.hit(x,y))throw Error('两只未叠放');
      return {x,y,stop,at};
    },dy);
    await move(x,y,980);await page.mouse.down();await move(stop,y-146,37);
    await tick(264);await page.mouse.up();await tick(460);
    const pair=await page.evaluate(()=>{
      const {G,p,other:b,paint}=tiny;paint();
      const sample=a=>({visible:G.pets.includes(a),name:a.d.name,x:a.x,y:a.y,act:a.action,held:a.held,flight:a.airborne});
      return {under:sample(p),top:sample(b),next:p.headPos.map(Math.round)};
    });
    check([pair.top,pair.under].every(a=>a.visible&&!a.flight&&!a.held)&&Math.abs(pair.under.x-at)<5&&Math.abs(pair.top.x-stop)<5,'层叠宠物跟错对象 '+dy);
    const target=Math.round((at+stop)*.5);
    await move(...pair.next,960);await page.mouse.down();await move(target,y-94,44);
    await tick(166);await page.mouse.up();await tick(415);
    const again=await state();
    check(Math.abs(again.x-target)<4&&!again.held&&!again.flight,'多宠再抓后错位 '+dy);
    result.pairs.push({dy,x,y,at,stop,target,pair,again});
    await page.evaluate(()=>{
      const {G,other,view}=tiny;
      G.all.splice(G.all.indexOf(other),1);PP.syncPets();view('mini');
    });
    write();
  }
}
runPlaytest(play,{nativeGPU:false,setup,viewport:{width:928,height:572}}).catch(e=>{console.error(e);process.exitCode=1;});
