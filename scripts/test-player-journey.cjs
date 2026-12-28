// 真正的空档。只用鼠标、键盘、菜单和界面走到终点。PP 仅用于读取伙伴图元位置和事后核验。
// node scripts/test-player-journey.cjs [证据目录] [--world] [--size=1056x695] [--dpr=1.25]
// --menu 用世界菜单打开旅行与手记，从状态卡换主角。配 --looks 继续检查透明桌面、位置设置及重启。
// --looks-only 单独检查从桌面多次展开、收回、重启时角色和地点的连续性。
// --planet 在此基础上从桌宠打开水晶球、从球展开、从世界切回球，再收回桌宠。
// --world 在桌宠段之后进入三维，和其他浏览器验收一样可用 DESKTOPIA_GPU=1。
// 无 Electron 桥，不接触真实玩家的档案、键盘、任务栏或系统通知。
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const assert = require('node:assert/strict');
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');

const inputs = process.argv.slice(2);
const arg = (name, fallback) => inputs.find(v => v.startsWith('--'+name+'='))?.split('=')[1] ?? fallback;
const [width,height] = arg('size','1056x695').split('x').map(Number);
const dpr = Number(arg('dpr',1));
const output = inputs.find(a=>!a.startsWith('--'));
const looksOnly=inputs.includes('--looks-only');
const planet=inputs.includes('--planet');
const withWorld = inputs.includes('--world')||inputs.includes('--menu')||inputs.includes('--looks')||looksOnly||planet, native = process.env.DESKTOPIA_GPU === '1';
const report = {viewport:{width,height,dpr},world:withWorld,menu:inputs.includes('--menu'),driver:native?'native':'swiftshader',steps:[],actions:[],checks:[],errors:[]};
if (output) fs.mkdirSync(output,{recursive:true});
const write = () => {if (output) fs.writeFileSync(path.join(output,'report.json'),JSON.stringify(report,null,2));};
const verify = (condition,message) => {report.checks.push({message,ok:!!condition});assert.ok(condition,message);};
const entry = pathToFileURL(path.resolve(__dirname,'../renderer/index.html')).href;

// 禁止带默认宠物的回归夹具。第一次进入全新浏览器上下文，重载仍读同一个页面自己写出的档。
async function scenario(page) {
  const pause = ms => page.waitForTimeout(ms);
  const until = (test,timeout=12000) => page.waitForFunction(test,null,{timeout,polling:75});
  const press = async key => {report.actions.push({key});await page.keyboard.press(key);};
  const element = selector => typeof selector==='string' ? page.locator(selector).first() : selector;
  const present = selector => element(selector).isVisible();
  const click = async (selector,label) => {
    const node=element(selector);
    await node.waitFor({state:'visible'});
    await node.scrollIntoViewIfNeeded();
    const info=await node.evaluate(el=>{
      const r=el.getBoundingClientRect();
      return {name:el.getAttribute('aria-label')||el.innerText||el.title,rect:[r.x,r.y,r.width,r.height].map(Math.round)};
    });
    report.actions.push({click:label,...info});
    await node.click();
  };
  const current = () => page.evaluate(()=>{
    const g=PP.G,p=PP.mainPet?.(),f=PP.isle.fpState?.(),s=g.save.settings;
    const owned=PP.mine().map(a=>({name:a.name,species:a.d.species,seen:g.pets.includes(a),door:!!(a.inDoor||a.doorBusy?.())}));
    const visible=el=>{
      const r=el.getBoundingClientRect();
      if(!r.width||!r.height||r.right<0||r.bottom<0||r.left>innerWidth||r.top>innerHeight)return false;
      for(let n=el;n;n=n.parentElement){
        const cs=getComputedStyle(n);
        if(cs.visibility==='hidden'||+cs.opacity===0||cs.display==='none')return false;
      }
      return true;
    };
    const describe=b=>{
      const r=b.getBoundingClientRect(),h=document.elementFromPoint(r.x+r.width*.5,r.y+r.height*.5);
      return {name:(b.getAttribute('aria-label')||b.innerText||b.title).trim().slice(0,42),center:b.contains(h),
        rect:[r.x,r.y,r.width,r.height].map(Math.round),disabled:b.disabled};
    };
    return {
      view:PP.curView(),dest:PP.isle.dest()||'castle',mini:s.mode==='mini'&&!g.isle,world:!!g.isle,
      idOnSave:s.mainId,box:PP.WORLD_WINDOW?.bounds()||null,spherical:!!PP.WORLD_WINDOW?.spherical(),
      actor:p?.name,species:p?.d.species,owned,visible:g.pets.filter(p=>!p.d.wild).length,
      food:p?.n.hunger,water:p?.n.thirst,touched:(p?.d.stats?.pets||0)+(p?.d.stats?.pokes||0),
      action:p?.action,main:f?.p===p,camera:s.fpDist||0,high:!!s.worldHigh,yaw:f?.yaw,pitch:f?.pitch,position:f?.q,swim:!!f?.swim,
      map:document.body.classList.contains('reading-map'),focus:document.activeElement?.tagName==='BUTTON'?describe(document.activeElement):null,
      menu:!!document.querySelector('.menu'),buttons:[...document.querySelectorAll('#ui button')].filter(visible).map(describe)
    };
  });
  const snap = async (id,delay=185)=>{
    await pause(delay);
    const step={id,...await current()};
    report.steps.push(step);
    write();
    if(output)await page.screenshot({path:path.join(output,id+'.png'),timeout:48000,omitBackground:true});
    return step;
  };
  const rest = () => page.mouse.move(Math.min(width/4,54),Math.min(height/5,45));
  const hero = () => until(()=>{
    const p=PP.mainPet?.();
    return !!p && PP.G.pets.includes(p) && !p.inDoor && !p.held && !p.doorBusy?.();
  },30000);
  // 画布里的宠物没有 DOM 触点。只读取它在屏幕上的脚点，不调用 poke、菜单或走位函数。
  const point = async action => {
    await hero();
    const [x,y]=await page.evaluate(()=>{
      const p=PP.mainPet();
      return [p.x,Math.max(1,p.y-11*PP.G.S)];
    });
    await page.mouse.move(x,y);
    if (action==='right'||action==='tap') {
      await page.mouse.click(x,y,{button:action==='right'?'right':'left'});
    }
    report.actions.push({pet:action});
  };
  const expand='.hoverbar [data-h="expand"]',care='.hoverbar [data-h="care"]';
  const hover = async () => {
    for(let i=0;i<4;i++){
      await point('hover');
      await pause(435);
      if(await present(expand)&&await present(care))return;
    }
    throw Error('等在伙伴旁边，没有出现展开与照料。');
  };
  const family=async()=>{
    if(await present('.journey-family'))return;
    await point('right');
    await click('[data-command="family"]','伙伴');
    await element('.journey-family').waitFor();
  };
  const reload=async()=>{
    await rest();
    await page.reload({waitUntil:'load'});
    await until(()=>window.PP?.started===true);
    await hero();
  };
  try {
    await page.goto(entry);
    await until(()=>window.PP?.started===true);
    report.firstAppearance=await page.evaluate(()=>{
      const p=PP.mainPet?.(),[left,right]=PP.miniZone();
      return {left,right,x:p?.x,emerging:!!p?.inDoor,t:performance.now()};
    });
    const seen=report.firstAppearance;
    verify(seen.x>=seen.left-1&&seen.x<=seen.right+1,'首次开门的位置在极简活动区内');
    await rest();
    await hero();
    seen.durationMs=Math.round(await page.evaluate(()=>performance.now())-seen.t);
    const first=await snap('01-start',1530);
    verify(first.mini&&first.actor&&first.visible===1,'首次启动只有一只可互动的桌面伙伴');
    const clear=await page.evaluate(()=>[document.documentElement,document.body].every(node=>{
      const cs=getComputedStyle(node);
      return cs.backgroundImage==='none'&&cs.backgroundColor==='rgba(0, 0, 0, 0)'&&getComputedStyle(node,'::before').content==='none';
    })&&!document.querySelector('.taskbar')?.offsetHeight&&!PP.scene.active());
    verify(clear,'桌面网页自身不再铺底色、伪元素或模拟任务栏');
    verify(!first.buttons.some(b=>b.center&&/出发去看鹿|浮岛（|任务栏上（/.test(b.name)),'新档没有选择玩法或显示模式的阻拦');
    if(looksOnly)return await visitWorld(first.actor);
    await point('tap');
    const tap=await snap('02-greet',420);
    verify(tap.touched>first.touched && tap.mini,'轻点伙伴得到回应，留在桌面');
    await hover();
    const hovering=await snap('03-hover');
    const tools=hovering.buttons.filter(b=>b.center&&!b.disabled);
    verify(tools.length===3&&['展开','照料','水晶球'].every(t=>tools.some(b=>b.name.includes(t))),'极简悬停只出现展开、照料和水晶球');
    const labels=await page.locator('.hoverbar button').evaluateAll(buttons=>buttons.map(button=>{
      const bounds=button.getBoundingClientRect(),range=document.createRange();
      range.selectNodeContents(button);
      const content=range.getBoundingClientRect();
      return {name:button.innerText,w:Math.round(bounds.width),h:Math.round(bounds.height),
        clipped:content.left<bounds.left-1||content.right>bounds.right+1||content.top<bounds.top-1||content.bottom>bounds.bottom+1};
    }));
    hovering.labels=labels;
    verify(labels.length===3&&labels.every(b=>!b.clipped),'展开、照料和水晶球的文字与图标都在各自的按钮边框内');
    for(const [what,kind,number] of [['喂食','feed','04'],['喂水','water','05']]){
      const cmd='[data-act="'+kind+'"]';
      if(!await present(cmd)){
        if(!await present(care))await hover();
        await click(care,'照料');
      }
      const old=await snap(number+'-care',310);
      const field=kind==='feed'?'food':'water';
      verify(await present(cmd),what+'从照料页可见');
      if(await element(cmd).isEnabled())await click(cmd,what);
      const fed=await snap(number+'-'+kind,435);
      verify(fed.actor===first.actor&&fed.mini&&old[field]<=fed[field]+.1&&fed[field]>99,what+'作用于眼前的伙伴');
    }
    if(await present('[data-act="water"]'))await press('Escape');
    await rest();await pause(460);
    await point('right');
    const menu=await snap('06-menu');
    verify(menu.menu&&!(await page.locator('.menu .has-sub').count()),'右键各项直接操作，没有悬停嵌套');
    await click('[data-command="family"]','伙伴');
    await snap('07-family',330);
    await click('.journey-family [data-act="adopt"]','领养');
    await snap('08-adopt',320);
    const search=page.locator('.adopt input[type="search"]');
    await search.fill('找不到的伙伴');
    const none=await snap('09-none');
    verify(!none.buttons.some(b=>b.center&&!b.disabled&&/带它回家/.test(b.name)),'无匹配时不会领养已隐藏的物种');
    const other=first.species==='dog'?'猫咪':'柴犬';
    await search.fill(other);
    await click(page.locator('.adopt .card:visible').filter({hasText:other}).first(),other);
    const nickname=first.actor==='松果'?'南风':'松果';
    await page.locator('.adopt input.name').fill(nickname);
    await click('.adopt .go','带它回家');
    const pair=await snap('10-pair',1750);
    verify(pair.owned.length===first.owned.length+1&&pair.owned.some(a=>a.name===nickname&&!a.door),'新伙伴可立即选用，没有卡在画面外的小门里');
    if(pair.actor!==nickname){
      await family();
      await snap('11-leader',290);
      await click('.journey-family [data-act="main"]:not([disabled]):visible','换主角');
    }
    if(await present('.journey-family'))await press('Escape');
    await hero();
    await rest();
    const switched=await snap('12-switched',845);
    verify(switched.mini&&switched.actor===nickname&&switched.visible===1,'换主角后桌面只出现新的伙伴');
    await reload();
    const again=await snap('13-again',625);
    verify(again.actor===nickname&&again.mini&&again.visible===1,'重载保留主角及极简状态');
    await press('Tab');
    const tab=await snap('13-key-enter',380);
    verify(tab.focus?.center&&/展开/.test(tab.focus?.name),'键盘首先到达可见的展开按钮');
    await press('ArrowRight');
    const careFocus=await snap('13-key-care',240);
    verify(careFocus.focus?.center&&/照料/.test(careFocus.focus?.name),'方向键到达照料按钮');
    await press('ArrowRight');
    const crystal=await snap('13-key-planet',240);
    verify(crystal.focus?.center&&/水晶球/.test(crystal.focus?.name),'方向键到达水晶球，按左键能回到照料');
    await press('ArrowLeft');
    await press('Enter');
    await element('.journey-care').waitFor();
    await snap('13-key-card',320);
    await press('Escape');
    await element('.journey-care').waitFor({state:'hidden'});
    verify((await current()).mini,'关闭照料卡片留在桌面');
    if(withWorld)await visitWorld(nickname);
  } catch(error) {
    try{await snap('failure',0);}catch{}
    throw error;
  }

  async function visitWorld(name) {
    const viaMenu=inputs.includes('--menu');
    const choose=async(key,act,label,id)=>{
      if(!viaMenu)return press(key);
      await click('.fpbar [data-a="menu"]','世界菜单');
      await snap(id,410);
      await click('.jy-index [data-a="'+act+'"]',label);
    };
    const enter=async id=>{
      await hover();
      await click(expand,'展开世界');
      await until(()=>!!PP.G.isle&&!!PP.isle.fpState()?.q,100000);
      await page.mouse.move(width/2,height/2);
      const step=await snap(id,850);
      verify(step.main&&step.world&&!step.mini&&step.actor===name,'展开跟随当前主角 '+id);
      return step;
    };
    const fold=async id=>{
      await click('.fpbar [data-a="out"]','收回桌面');
      await until(()=>!PP.G.isle&&!PP.isle.fpState());
      await rest();
      await hero();
      const step=await snap(id,840);
      verify(step.mini&&step.actor===name&&step.visible===1,'收回桌面保留同一位伙伴 '+id);
    };
    const here=(a,b,checkCamera=false)=>{
      const v=a.position,w=b.position;
      const d=v&&w?Math.hypot(v.u-w.u,v.v-w.v):Infinity;
      verify(a.dest===b.dest&&v&&w&&v.lv===w.lv&&d<.15&&Math.abs(v.z-w.z)<.7&&a.swim===b.swim,
        a.id+' → '+b.id+' 场景、楼层、水陆及位置连续，偏移 '+d.toFixed(3));
      if(checkCamera){
        const turn=Math.atan2(Math.sin(a.yaw-b.yaw),Math.cos(a.yaw-b.yaw));
        verify(a.high===b.high&&Math.abs(a.camera-b.camera)<.05,a.id+' → '+b.id+' 视角连续');
        verify(Math.abs(turn)<.05&&Math.abs(a.pitch-b.pitch)<.05,a.id+' → '+b.id+' 面朝的方向与抬头角度连续');
      }
    };
    const start=await enter('14-expand');
    if(native){
      report.renderer=await page.evaluate(()=>{
        const gl=PP.g3.canvas().getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info');
        return gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER);
      });
      verify(report.renderer&&!/swiftshader|warp|software|llvmpipe|basic render/i.test(report.renderer),'启用硬件 3D 渲染');
    }
    verify(start.dest==='castle','首次展开在家中');
    if(looksOnly){await fold('39-end');return revisit(start);}
    await click('.fpbar [data-a="view"]','视角');
    const turn=await snap('15-perspective',735);
    here(start,turn);
    verify(!start.high&&start.camera>.5&&!turn.high&&turn.camera<.5,'单击视角从跟随切到第一人称');
    await press('v');
    const keyboard=await snap('16-view-key',655);
    here(turn,keyboard);
    verify(keyboard.high&&keyboard.camera>.5,'V 从眼前切到俯瞰');
    if(viaMenu)await click('.fpbar [data-a="map"]','地图');
    else await press('m');
    await until(()=>document.body.classList.contains('reading-map'));
    const atlas=await snap('17-map',395);
    verify(atlas.map,'展开地图');
    const painted=await page.evaluate(()=>{
      const m=PP.isle.fpDebug.mapState();
      return m&&{w:m.r?.w||0,h:m.r?.h||0,labels:m.stops?.length||0,close:!!m.close};
    });
    atlas.cartography=painted;
    verify(painted?.w>32&&painted.h>32&&painted.labels>0&&painted.close,'地图已画出内容、景点和关闭位置');
    await press('Escape');
    const mapClosed=await snap('18-close-map',460);
    verify(!mapClosed.map,'按 Escape 只关闭地图');
    here(keyboard,mapClosed,true);
    await choose('n','journal','生活手记','19-menu');
    await element('.journal-book').waitFor();
    await snap('19-journal',440);
    await press('Escape');
    await element('.journal-book').waitFor({state:'hidden'});
    const closed=await snap('20-close-book',335);
    here(mapClosed,closed,true);
    // 坐下休息以后，直接用方向键起身，在家绕开出发点。
    await press('z');
    await until(()=>PP.isle.fpState()?.pose==='sit');
    await snap('21-rest',440);
    const walk=async (key='w',ms=840)=>{
      report.actions.push({hold:key,ms});
      await page.keyboard.down(key);
      try{await pause(ms);}finally{await page.keyboard.up(key);}
      await pause(250);
    };
    await walk();
    await until(()=>!!PP.isle.fpState()&&!PP.isle.fpState().pose);
    const home=await snap('22-stand');
    await fold('23-mini');
    const homeReturn=await enter('24-home');
    here(home,homeReturn,true);
    await choose('g','gate','旅行','25-menu');
    await element('.routebook').waitFor();
    await click(page.locator('.routebook nav button').filter({hasText:'山海风光'}),'山海风光');
    await click('.routebook [data-dest="forest"]','温带森林');
    await snap('25-route',435);
    await click('.routebook [data-cmd="go"]','直接前往');
    await until(()=>PP.isle.dest()==='forest'&&!!PP.isle.fpState(),95000);
    await page.mouse.move(width/2,height/2);
    const atGate=await snap('26-forest',970);
    const gap=s=>Math.hypot(s.position.u-atGate.position.u,s.position.v-atGate.position.v);
    await walk('w',1050);
    if(gap(await current())<1.25)await walk('a',855);
    const away=await snap('27-outside');
    verify(away.dest==='forest'&&gap(away)>1,'离开出生点，避免把默认落点误判为续玩成功');
    if(viaMenu){
      await click('.petbar .petcard-emblem','主角近况');
      await snap('28-status',345);
      await click('.petbar [data-pet-action="exchange"]','换主角');
    }else await press('y');
    const other='.actor-list button[aria-pressed=false]:not([disabled])';
    await element(other).waitFor();
    await snap('28-companions',355);
    await click(other,'在异地接替主角');
    await hero();
    const replaced=await snap('29-new-leader',480);
    verify(replaced.main&&replaced.actor!==name,'主角和身体在原地接替');
    name=replaced.actor;
    here(away,replaced,true);
    await fold('30-mini');
    const same=await enter('31-forest');
    here(replaced,same,true);
    await walk('w',970);
    const before=await snap('32-before-reload',440);
    verify(gap(before)>1,'第二次离开起点');
    await fold('33-mini');
    await reload();
    const loaded=await snap('34-reload',640);
    verify(loaded.mini&&loaded.actor===name,'重载后继续陪伴原来的主角');
    const reenter=await enter('35-forest');
    here(before,reenter,true);
    // 游戏窗口打开时直接刷新，独立验证不经过「收回桌面」的落盘路径。
    await walk('d',605);
    const open=await snap('36-open',645);
    await reload();
    await until(()=>!!PP.isle.fpState()?.q,90000);
    const resumed=await snap('37-open-reload',1060);
    verify(resumed.main&&resumed.actor===name,'直接重载没有复制或更换主角');
    here(open,resumed,true);
    await choose('g','gate','旅行','38-menu');
    await click('.routebook [data-cmd="home"]','回城堡');
    await until(()=>!PP.isle.dest()&&!!PP.isle.fpState(),95000);
    const end=await snap('38-home',835);
    verify(end.actor===name&&end.main&&end.dest==='castle','明确选择回城堡才回家');
    await fold('39-end');
    if(inputs.includes('--looks')||planet)await revisit(end);
    async function revisit(end){
      // 极简只保留透明桌面。位置设置不再提供铺开旧的桌面风景或底座的入口。
      await rest();await point('right');
      await click('[data-command="settings"]','设置');
      const look=page.locator('select.desklook');
      await page.locator('.settings-folio').waitFor({state:'visible'});
      await snap('40-choose-look',275);
      verify(await look.count()===0,'无原生任务栏的浏览器隐藏不可用的停靠选项');
      const titles=await page.locator('.settings-folio').innerText();
      verify(!/桌面风景|全屏风景|微缩景观|切换场景/.test(titles),'桌面设置不再给出旧风景入口');
      if(await present('.settings-folio'))await press('Escape');
      await until(()=>PP.curView()==='top'&&!PP.ui.modalOpen());
      const plain=await snap('41-desktop',860);
      verify(plain.mini&&plain.visible===1&&plain.actor===name,'关闭设置后只剩原始动物');
      const same=await enter('42-reopen');
      here(end,same,true);
      await fold('43-after');
      await reload();
      const mini=await snap('44-simple',895);
      verify(mini.mini&&mini.actor===name&&mini.visible===1&&mini.view==='top','从桌面重启后依然只留相同的动物');
      const expanded=await enter('45-again');
      here(same,expanded,true);
      await fold('46-simple');
      if(planet){
        const crystal=async id=>{
          await until(()=>!!PP.WORLD_WINDOW?.spherical()&&!PP.WORLD_WINDOW.transition()&&!!PP.isle.fpState()?.q,95000);
          const b=await page.evaluate(()=>PP.WORLD_WINDOW.bounds());
          await page.mouse.move(b.cx,b.cy);
          const shot=await snap(id,710);
          verify(shot.spherical&&shot.actor===name&&shot.idOnSave===expanded.idOnSave&&shot.main&&shot.box?.type==='planet',id+' 水晶球保留主角');
          const alpha=await page.evaluate(()=>{
            const b=PP.WORLD_WINDOW.bounds(),c=document.getElementById('stage'),g=c.getContext('2d');
            const sample=(x,y)=>g.getImageData(Math.floor(x*c.width/innerWidth),Math.floor(y*c.height/innerHeight),1,1).data[3];
            return [sample(b.cx,b.cy),sample(b.x+3,b.y+3),sample(b.x+b.size-4,b.y+3),sample(b.x+3,b.y+b.size-4),sample(b.x+b.size-4,b.y+b.size-4)];
          });
          shot.alpha=alpha;
          verify(alpha[0]>100&&alpha.slice(1).every(n=>!n),id+' 球心有像素、四角透明');
          here(expanded,shot);
          verify(shot.buttons.some(v=>v.name==='拖动视角'&&v.center),id+' 有独立可用的拖动视角按钮');
          verify(!shot.buttons.some(v=>/地图|换主角/.test(v.name)&&v.center),id+' 水晶球不叠加展开界面的地图与状态');
        };
        await hover();
        await click('.hoverbar [data-h="planet"]','水晶球');
        await crystal('47-from-pet');
        await click('.world-frame [data-pw="expand"]','展开世界');
        await until(()=>!!PP.isle.fpState()&&!PP.WORLD_WINDOW.spherical()&&!PP.WORLD_WINDOW.transition());
        const square=await snap('48-to-square',735);
        here(expanded,square,true);
        verify(square.actor===name&&square.box?.type==='world'&&square.box.w===square.box.h,'水晶球展开为方形世界，原主角仍在');
        verify(square.buttons.some(v=>v.name==='拖动视角'&&v.center),'方形世界的拖动视角按钮未被挡住');
        await click('.fpbar [data-a="menu"]','世界菜单');
        await click('.jy-index [data-a="planet"]','水晶球');
        await crystal('49-from-world');
        await click('.world-frame [data-pw="fold"]','收回桌面');
        await until(()=>!PP.G.isle&&!PP.isle.fpState());
        await rest();await hero();
        const pet=await snap('50-from-crystal',970);
        verify(pet.mini&&pet.visible===1&&pet.actor===name&&pet.idOnSave===expanded.idOnSave&&!pet.box,'水晶球收回到同一个原始动物');
        const after=await enter('51-back');
        here(expanded,after,true);
        await fold('52-end');
      }
    }

  }
}

async function run(){
  const browser=await chromium.launch({
    headless:true,executablePath:process.env.BROWSER_PATH||undefined,
    args:['--disable-background-networking',...(native?[]:['--use-angle=swiftshader','--enable-unsafe-swiftshader'])],
    ignoreDefaultArgs:['--hide-scrollbars',...(native?['--enable-unsafe-swiftshader']:[])]
  });
  try{
    const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:dpr});
    page.setDefaultTimeout(11500);
    page.setDefaultNavigationTimeout(95000);
    await page.route(/^https?:/,route=>route.abort());
    page.on('pageerror',e=>report.errors.push(e.stack||e.message));
    page.on('console',message=>{if(message.type()==='error') report.errors.push(message.text());});
    page.on('crash',()=>report.errors.push('浏览器进程意外退出'));
    await scenario(page);
    assert.equal(report.errors.length,0,report.errors.join('\n'));
    report.passed=true;
    console.log(JSON.stringify({checks:report.checks.length,steps:report.steps.length,world:withWorld,viewport:report.viewport}));
  }finally{await browser.close();}
}
run().catch(e=>{report.passed=false;report.errors.push(e.stack||e.message);console.error(e);process.exitCode=1;}).finally(write);
