// 独立存档。由真实键鼠打开纸页，检查按键、滚动、卷轴、准星以及关页恢复。
// node scripts/test-b9-paper-ui.cjs [证据目录] [宽] [高]
'use strict';
const {runPlaytest}=require('./playtest-browser.cjs');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const [dest='',w='980',h='680']=process.argv.slice(2);
const out=dest&&path.resolve(dest),viewport={width:+w,height:+h};
if(out)fs.mkdirSync(out,{recursive:true});
const setup=async page=>{
  await page.addInitScript(()=>{window.requestAnimationFrame=f=>f.name==='placePop'?setTimeout(f,0):0;});
  if(+w<440)await page.emulateMedia({reducedMotion:'reduce'});
};
runPlaytest(async page=>{
  const ev=(fn,value)=>page.evaluate(fn,value),press=k=>page.keyboard.press(k),shots=[];
  await ev(()=>{
    const P=PP,I=P.isle,D=I.fpDebug;
    if(!P.g3.init())throw Error('需要 WebGL 2');
    Object.assign(P.G.save.settings,{fpKeysHide:true,fpFull:true,fpHands:true,fpDist:0,fpMouse:false,fpQ:'fine',quiet:true,petBar:true});
    P.setView('isle');I.sync();I.fpStart();D.rebuild();
    const f=I.fpState(),can=document.querySelector('#stage'),ctx=can.getContext('2d');
    can.width=P.G.W;can.height=P.G.H;
    const drawn=[],t=ctx.translate;
    ctx.translate=function(x,y){
      const l=I.rect();
      if(Math.abs(x-l.vx0-l.vw/2)<.01&&Math.abs(y-l.vy0-l.vh/2)<.01)drawn.push('准星');
      return t.call(this,x,y);
    };
    for(const name of ['keys','prompt']){
      const draw=P.ROAM_SETTINGS[name];
      P.ROAM_SETTINGS[name]=function(...args){drawn.push(name);return draw(...args);};
    }
    function frame(){
      drawn.length=0;ctx.clearRect(0,0,can.width,can.height);
      f.last=performance.now()-17;I.renderBack(ctx);I.renderFront(ctx);
      if(f._err||f._herr)throw Error(f._err||f._herr);
      return drawn.slice();
    }
    async function aim(){
      f.mx=f.my=null;f.overUI=false;f.aimT=-Infinity;
      for(let j=0;j<4;j++){frame();await new Promise(r=>setTimeout(r,65));}
    }
    const walk=()=>{for(let j=0;(f.auto||f.mapGoal)&&j<6000;j++)D.tick(1/30);};
    window.ink={P,I,D,f,frame,aim,walk};
    for(let j=0;j<17;j++)D.tick(1/30);
    return aim();
  });
  async function click(sel){
    const point=await ev(sel=>{
      const b=document.querySelector(sel);
      if(!b||b.disabled)throw Error('缺少可点入口 '+sel);
      b.scrollIntoView({block:'nearest',inline:'nearest'});
      const r=b.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;
      const hit=document.elementFromPoint(x,y);
      if(!b.contains(hit))throw Error('入口被挡住 '+sel+' '+hit?.outerHTML.slice(0,130));
      return [x,y];
    },sel);
    await page.mouse.click(...point);
  }
  async function inspect(name,sel,kind='book'){
    const report=await ev(async sel=>{
      ink.frame();
      await document.fonts.ready;
      // 独立 GPU 排队时，定时器可能先于 CSS 展开结束。按动画本身的结束点测量卷端。
      await new Promise(r=>setTimeout(r,65));
      const unseal=document.getAnimations().filter(a=>a.animationName?.startsWith('unseal-'));
      await Promise.all(unseal.map(a=>a.finished.catch(()=>{})));
      const drawn=ink.frame(),root=document.querySelector(sel);
      if(!root)throw Error('缺少窗口 '+sel);
      const r=root.getBoundingClientRect(),rolls=document.querySelectorAll('#ui>.scrollwork');
      const aligned=[...rolls].every(el=>{
        const a=el.getBoundingClientRect();
        return !el.hidden&&Math.abs(a.x-r.x)<1.5&&Math.abs(a.y-r.y)<1.5&&Math.abs(a.width-r.width)<1.5&&Math.abs(a.height-r.height)<1.5;
      });
      const overflow=[...root.querySelectorAll('button')].filter(b=>b.clientWidth&&
        (b.scrollWidth>b.clientWidth+2||b.scrollHeight>b.clientHeight+2)).map(b=>b.innerText.slice(0,12));
      // 单页保留自己的纸边，不应多叠一重书口。
      const motion=[root,...rolls].map(b=>getComputedStyle(b).animationName);
      const rollBounds=[...rolls].map(el=>{const a=el.getBoundingClientRect();return [a.x,a.y,a.width,a.height].map(Math.round);});
      return {drawn,aligned,motion,rolls:rolls.length,rollBounds,overflow,rect:[r.x,r.y,r.width,r.height].map(Math.round),
        fits:r.x>=-1&&r.y>=-1&&r.right<=innerWidth+1&&r.bottom<=PP.safeB()+1&&root.scrollWidth<=root.clientWidth+1};
    },sel);
    shots.push({name,...report});
    if(out)await page.screenshot({path:path.join(out,name+'.jpg'),type:'jpeg',quality:95});
    const why=name+' '+JSON.stringify(report);
    assert(report.fits&&report.aligned,why);assert.deepEqual(report.overflow,[],why);
    assert.equal(report.rolls,kind==='book'?1:0,why);
    if(kind==='book'){
      if(+w<440)assert(report.motion.every(x=>x==='none'),why);
      else assert(report.motion.includes('unseal-roll'),why);
    }
    if(kind==='world')assert(report.drawn.includes('准星'),why);
    else assert.deepEqual(report.drawn,[],why);
    return report;
  }
  const esc=async sel=>{
    await press('Escape');await page.waitForTimeout(45);
    assert(await ev(sel=>!document.querySelector(sel+',.scrollwork')&&PP.isle.fpOn(),sel),'Esc 收起 '+sel);
  };
  try{
    await inspect('arrival','.fpbar','world');
    await click('.petcard-emblem');
    await click('.petcard-feed');
    await inspect('bag','.ecopanel','sheet');
    await click('.ecopanel .ex-journal');
    await inspect('journal','.journal-book');
    await esc('.journal-book');
    if(await ev(()=>ink.f.petExpanded))await click('.petcard-emblem');
    await press('p');
    await inspect('index','.fpmenu.jy-index','settings');
    const focused=selector=>ev(s=>document.activeElement?.matches(s),selector);
    assert(await focused('.fpmenu.jy-index button'),'打开世界菜单时焦点应进入菜单');
    const n=await ev(()=>document.querySelectorAll('.fpmenu.jy-index button:enabled').length);
    for(let i=0;i<n&&!await focused('.jy-index [data-a=roam3]');i++)await press('Tab');
    assert(await focused('.jy-index [data-a=roam3]'),'Tab 应可到达查看按键');
    await press('Enter');
    await inspect('keys','.fpmenu:not(.jy-index)','settings');
    await press('Escape');
    assert(await focused('.fpmenu.jy-index button'),'第一次 Esc 应回到世界菜单并保留焦点');
    await inspect('index-return','.fpmenu.jy-index','settings');
    await esc('.fpmenu');
    await press('y');await inspect('actor','.actor-book');
    await press('Shift+Tab');assert(await ev(()=>document.activeElement.matches('.actor-book header button')),'键盘不能到达主角页关闭按钮');
    await press('Tab');assert(await ev(()=>document.activeElement.matches('.actor-list button')),'键盘不能回到当前主角');
    await esc('.actor-book');
    await press('g');await inspect('gate','.routebook');await click('.routebook [data-group="1"]');
    await inspect('routes','.routebook');await esc('.routebook');
    // 城堡水城已退场。以现有的旅行灯手作簿检查从工坊换页再收起。
    await ev(()=>ink.D.workshop());
    await click('.craftpick [data-souvenir]');
    await inspect('lamp','.souvenir-book');await esc('.souvenir-book');
    await ev(()=>ink.D.workshop());
    await inspect('workshop','.craftpick');
    const place=await ev(()=>{const r=document.querySelector('.craftpick .sp-list').getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2];});
    await page.mouse.move(...place);await page.mouse.wheel(0,413);await page.waitForTimeout(210);
    assert(await ev(()=>document.querySelector('.craftpick .sp-list').scrollTop>12),'工坊列表没有滚动');
    await inspect('scrolled','.craftpick');await click('.craftpick .sp-close');
    assert(await ev(()=>!document.querySelector('.craftpick')),'工坊关闭按钮无效');
    await ev(()=>ink.D.shrine());await inspect('shrine','.shrinepop');
    await click('.shrinepop [data-a=wish]');
    await page.keyboard.insertText('愿山谷的风铃长鸣');
    assert.equal(await ev(()=>document.querySelector('.wishin').value),'愿山谷的风铃长鸣');
    await inspect('wish','.shrinepop');await esc('.shrinepop');
    await press('k');await ev(()=>ink.walk());
    await inspect('coffee','.coffee-book','sheet');await esc('.coffee-book');
    await ev(async()=>{
      const {I,D,walk,aim}=ink;
      if(PP.HORIZON)await PP.HORIZON.prepare('metro').ready;
      I.travel('metro');D.rebuild();
      D.walkAddress(PP.QUARTER.find('glazier'));walk();await aim();
    });
    const at=await inspect('at-counter','.fpbar','world');
    assert(at.drawn.includes('prompt'),'到柜台应看见动作提示');
    await press('e');await inspect('workbench','.vl-leaf','sheet');await esc('.vl-leaf');
    await ev(()=>ink.aim());
    const exit=await inspect('return','.fpbar','world');
    assert(exit.drawn.includes('prompt'),'合上卷轴应恢复动作提示');
    return {viewport,shots:shots.length};
  }finally{
    if(out)fs.writeFileSync(path.join(out,'checks.json'),JSON.stringify(shots,null,2));
  }
},{nativeGPU:process.env.DESKTOPIA_GPU==='1',viewport,setup}).catch(e=>{console.error(e);process.exitCode=1;});
