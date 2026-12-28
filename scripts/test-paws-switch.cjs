// node scripts/test-paws-switch.cjs [截图目录] [宽度] [可见高度]
// 只在隔离的浏览器上下文内导入早期存档。走游戏内菜单、换色器、B 背包、J 品饮和真实钓饵选择。
// 测试只定位相机、安排背包和活动，控制计时。手部投影和切换逻辑均由游戏执行。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {runPlaytest}=require('./playtest-browser.cjs');
const out=path.resolve(process.argv[2]||'../Desktopia-evidence/B8paws-live');
const width=+process.argv[3]||920,height=(+process.argv[4]||Math.round(width*.603))+44;
const options={viewport:{width,height},nativeGPU:process.env.DESKTOPIA_GPU==='1',setup};
async function setup(page){
  page.setDefaultTimeout(120000);
  await page.addInitScript(()=>{
    window.requestAnimationFrame=()=>0;
    let seed=34969;Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  });
}
async function checkGame(page){
  fs.mkdirSync(out,{recursive:true});
  page.on('pageerror',e=>console.error('页面脚本异常',e.message));
  page.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(0,360));});
  await page.evaluate(require('./observe-traveler.cjs'),true);
  const begin=await page.evaluate(async()=>{
    const I=PP.isle,D=I.fpDebug,G=PP.G,S=G.save.settings,g=PP.g3;
    const check=(ok,name)=>{if(!ok)throw Error(name);};
    check(g.init(),'无法初始化 WebGL 2');
    const gl=g.canvas().getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info');
    const driver=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);
    const env=PP.env.get();
    PP.env.get=()=>({...env,time:{...env.time,phase:'day'},fx:{}});PP.season=()=>'summer';
    Object.assign(S,{fpKeysHide:true,fpFull:true,pet3d:true,worldHigh:false,fpMouse:false,fpFov:78,fpDist:0,
      isleBg:true,fpQ:'fine',islePix:false});
    check(S.mainId==='qa-cat','未载入旧档');
    const roster=['deer','parrot','turtle','crab','albatross','octopus','penguin','dog','sheep'];
    const names=['星枝','小彩','团藻','阿钳','远舟','丸子','雪球','黄桃','云朵'];
    for(const sp of roster){
      const p=PP.Pet.create(sp,PP.SPECIES[sp].coats[0],names[roster.indexOf(sp)],{shiny:sp==='sheep'});
      p.d.id='qa-'+sp;p.d.wild=false;p.d.ownHome='castle';
      PP.addPet(p);
    }
    await PP.HORIZON?.prepare(null).ready;
    PP.syncPets();if(!PP.JOURNEY.enter(true))throw Error('无法进入世界');
    const fp=I.fpState();
    check(fp?.p?.d.id==='qa-cat','进入时主角不符');
    const c=document.getElementById('stage');
    const x=c.getContext('2d'),probe=window.travelerProbe;
    let changes=0;
    const frames=[];
    function paint(name,progress){
      const n=probe.frames;fp.last=performance.now();fp.fade=0;
      if(progress!=null&&fp.work)fp.work.t0=fp.last-progress*fp.work.dur;
      if(progress!=null&&fp.p.fpFood)fp._wt=fp.last-progress*2500;
      x.clearRect(0,0,c.width,c.height);I.renderBack(x);I.renderFront(x);
      check(!fp._herr,fp._herr);check(!gl.isContextLost()&&!gl.getError(),'WebGL 错误');
      const last=probe.last;
      check(probe.frames>n&&last.id===fp.p.d.id&&last.sp===fp.p.d.species,name+' 当前主角未送显');
      check(last.eyes===(fp.camD<.6),name+' 相机与角色头部不对应');
      if(name)frames.push({name,...last});
      return last;
    }
    function snap(name){
      const r=I.rect(),b=document.createElement('canvas');b.width=r.vw;b.height=r.vh;
      b.getContext('2d').drawImage(c,-r.vx0,-r.vy0);
      return {name,png:b.toDataURL().split(',')[1]};
    }
    function pick(p,cmd){
      const key='pet:'+p.d.id+':'+cmd;
      const items=PP.menuModel(p),ix=items.findIndex(it=>it.id==='family');
      check(ix>=0,'找不到伙伴菜单 '+key);
      PP.ui.menu(items,36,G.H-14);
      const entry=document.querySelector('.menu')?.querySelectorAll('button')[items.slice(0,ix).filter(it=>it!=='-').length];
      check(entry&&!entry.disabled,'伙伴入口不可用 '+key);entry.click();
      const row=[...document.querySelectorAll('.journey-family .jy-stamp')].find(el=>el.querySelector('b')?.textContent===p.name);
      const option=row?.querySelector('[data-act="'+cmd+'"]');
      check(option&&!option.disabled,'伙伴卡片没有可用按钮 '+key);option.click();
    }
    function swap(sp,name,progress){
      const id='qa-'+sp,p=G.all.find(p=>p.d.id===id),old=fp.p;
      const state=JSON.stringify([fp.q,fp.yaw,fp.pitch,fp.swim,fp.air,fp.glide,Array.from(fp.keys)]);
      const work=fp.work,cup=fp.cup,fish=fp.fish;
      if(name==='idle-parrot'||name==='walk'||name==='idle-dog')pick(p,'main');
      else{
        if(name==='idle-turtle'){
          key('KeyP');paint();
          const options=document.querySelector('.jy-actions [data-a="roam0"]');
          check(options,'P 选单未提供游戏设置');options.click();paint();
          const a=document.querySelector('.fpmenu [data-a="actor"]');
          check(a,'P 选单未提供更换主角');a.click();
        }else key('KeyY');
        const b=document.querySelector('.actor-book [data-actor="'+id+'"]');
        check(b&&!b.disabled,name+' Y 未提供可用选项 '+id);b.click();
        check(!document.querySelector('.actor-book'),'切换后角色簿未关闭');
      }
      check(I.fpState()===fp&&fp.p===p&&PP.fpOwns(p)&&S.mainId===id,'第一人称没跟随菜单 '+id);
      check(PP.F.main()===p&&p.action==='fp'&&G.pets.includes(p),'操作权未交接 '+id);
      if(old!==p){
        check(!PP.fpOwns(old)&&old.action!=='fp'&&!old.tool&&!old.fpFood,'旧人物动作未清 '+old.d.id);
        check(!fp._vmPose,'旧手部姿态没有失效 '+id);changes++;
      }
      check(state===JSON.stringify([fp.q,fp.yaw,fp.pitch,fp.swim,fp.air,fp.glide,Array.from(fp.keys)]),'切换改变视角或位置 '+id);
      check(work===fp.work&&cup===fp.cup&&fish===fp.fish,'切换吞掉持物或劳动 '+id);
      if(fish)check(p.tool?.k==='rod','鱼竿未交接');
      const f=paint(name,progress);
      if(fish)check(f.tip?.every(Number.isFinite)&&f.bob,'钓线没有绑定竿尖');
      return f;
    }
    function put(u,v,z,yaw,pitch){
      Object.assign(fp.q,{u,v,z,lv:1});
      Object.assign(fp,{yaw,pitch,camD:0,camZ:null,eyeH:null,_cam:null,_camT:null,
        aim:null,aimT:-Infinity,waitPick:null,auto:null,mapGoal:null,vz:0,air:false,swim:false,under:false,glide:false});
      g.cancelHover?.();paint();
    }
    const key=(code)=>window.dispatchEvent(new KeyboardEvent('keydown',{key:code.at(-1).toLowerCase(),code,bubbles:true,cancelable:true}));
    const route=[];
    function show(sp,name,progress){
      const f=swap(sp,name,progress);route.push(snap(name));return f;
    }
    put(24.6,50.42,.25,-1.594,-.12);
    const first=paint('orange');route.push(snap('orange'));
    const st=new Set([first.digest]);
    const dog=G.all.find(p=>p.d.id==='qa-dog');
    dog.held=true;key('KeyY');
    check(document.querySelector('.actor-book [data-actor="qa-dog"]')?.disabled,'拖动中的伙伴可被选中');
    const closer=document.querySelector('.actor-book header button');closer.click();dog.held=false;
    key('KeyY');
    const book=document.querySelector('.actor-book'),r=book.getBoundingClientRect();
    check(book.querySelector('[data-actor="qa-cat"]')?.getAttribute('aria-pressed')==='true','主角勾选错误');
    check(r.left>=0&&r.top>=0&&r.right<=G.W+1&&r.bottom<=G.H+1,'切换菜单超出画面 '+JSON.stringify(r.toJSON()));
    const cat=fp.p;
    window.continueSwitch=async()=>{
    check(!document.querySelector('.actor-book')&&fp.p.d.id==='qa-deer'&&!PP.fpOwns(cat),'真实点击未换角');
    changes++;st.add(paint('idle-deer').digest);route.push(snap('idle-deer'));
    for(const sp of roster.slice(1))st.add(show(sp,'idle-'+sp).digest);
    check(st.size===roster.length+1,'物种共用了颜色和模型');
    key('KeyV');check(S.fpDist>=.6,'未进入第三人称');
      S.worldHigh=false;
    fp.camD=S.fpDist;fp._cam=null;fp._camT=null;
    show('deer','body-deer');show('cat','body-cat');
    S.fpDist=0;fp.camD=0;fp._cam=null;fp._camT=null;
    const again=show('cat','return-cat');
    check(first.digest===again.digest&&first.n===again.n,'切回原主角时没有恢复');
    pick(fp.p,'coat');
    document.querySelector('.coat-ed [data-k="tux"]').click();
    document.querySelector('.coat-ed .ok').click();
    const tux=paint('tux');check(tux.digest!==first.digest&&tux.coat==='tux','原地换花色无效');route.push(snap('tux'));
    pick(fp.p,'coat');
    const base=document.querySelector('.coat-ed input.base');base.value='#6378a9';base.dispatchEvent(new Event('input',{bubbles:true}));
    document.querySelector('.coat-ed .ok').click();
    const custom=paint('custom');check(custom.digest!==tux.digest&&custom.coat==='custom','自定义毛色没有刷新');route.push(snap('custom'));
      const body=show('parrot','switch-first');
      S.fpDist=7;fp.camD=7;fp._cam=null;fp._camT=null;
      const back=paint('switch-third');
      check(back.digest===body.digest&&back.n>body.n,'第三视角没有共用同体模型');
      S.fpDist=0;fp.camD=0;fp._cam=null;fp._camT=null;
      check(paint('switch-return').digest===body.digest,'返回原视角后毛色发生变化');
    check(show('cat','return-custom').digest===custom.digest,'自定义毛色未恢复');
    fp.keys.add('f');D.tick(1/60);show('dog','walk');fp.keys.clear();
    PP.econ.give('apple',1);const left=PP.econ.E().bag.apple;
    key('KeyB');const b=document.querySelector('.seedpick [data-k="apple"]');
    check(b,'背包没有苹果按钮');b.click();paint();
    check(fp.p.action==='fed'&&fp.p.fpFood==='apple','没有真实进食');
    check(paint('apple',.426).kind==='eat','进食动作没有播放');route.push(snap('apple'));
    show('crab','fed-swap');
    check((PP.econ.E().bag.apple||0)===left-1&&!fp.p.fpFood,'进食被重复结算或转移');
    put(24,9.8,0,-1.54,-.44);
    D.fish();document.querySelector('.baitpick button[data-b=""]')?.click();check(fp.fish,'未抛竿');
    fp.fish.t0-=820;D.fishTick(performance.now());
    show('octopus','fishing-arm');show('albatross','fishing-wing');show('crab','fishing-claw');
    D.fish();check(!fp.fish&&!fp.p.tool,'收竿失败');
    D.dive();check(fp.swim,'下潜失败');
    show('turtle','swim-turtle');show('penguin','swim-penguin');show('deer','swim-deer');
    check(fp.swim,'换角色导致游泳状态丢失');
    fp.keys.add('up');fp.keys.add('run');
    for(let i=0;i<125&&!fp.atPond;i++)D.tick(1/60);
    fp.keys.clear();check(fp.atPond,'未抵达可上岸水面');
    key('KeyE');
    for(let step=0;fp.stair&&step<360;step++)D.tick(1/60);
    check(!fp.stair&&!fp.swim,'出水失败');
    put(24.6,50.42,.25,-1.594,-.12);
    for(let j=0;j<45;j++)D.tick(1/60);
    const cup={id:'test-latte',drink:'latte',roast:'medium',grind:'fine',art:'leaf',ice:false,sips:3,totalSips:3,brewed:Date.now()};
    (PP.econ.E().coffee||={}).cup=cup;D.tick(1/60);
    check(fp.cup===cup,'未将存档杯子交到角色手中');
    for(const sp of ['cat','parrot','octopus','deer'])check(show(sp,'latte-'+sp).action==='carry','端杯中断');
    key('KeyJ');check(fp.work?.verb==='sip','无法品饮 '+JSON.stringify({air:fp.air,swim:fp.swim,fish:!!fp.fish,wood:fp.wood,glide:fp.glide,work:fp.work?.verb,cup:fp.cup?.sips,overlay:PP.hud.isOpen(),q:fp.q,keys:Array.from(fp.keys)}));
    check(show('cat','sip-cat',.43).action==='sip','换人时品饮丢失');
    check(show('deer','sip-deer',.59).action==='sip','切回时品饮丢失');
    fp.work.t0=performance.now()-fp.work.dur-1;D.tick(1/60);paint();
    check(!fp.work&&PP.COFFEE.record().cup?.sips===2,'中途换主角后品饮结算错误');
    PP.save.write();
    const data=JSON.parse(localStorage.getItem('pixelpets.save.v1'));
    check(data.settings.mainId==='qa-deer'&&data.econ.coffee.cup?.sips===2,'写盘错误');
    return {driver,changes,paints:probe.frames,frames,route,oldId:'qa-cat',finalId:'qa-deer',sips:2,custom:custom.digest};
    };
    return {actors:book.querySelectorAll('[data-actor]').length};
  });
  assert(begin.actors>=10);
  await page.evaluate(()=>Promise.all(document.getAnimations().filter(a=>a.effect?.target?.closest?.('.actor-book')&&a.effect.getTiming().iterations===1).map(a=>a.finished.catch(()=>{}))));
  await page.screenshot({path:path.join(out,'actor-menu.png')});
  const actor=page.locator('.actor-book [data-actor="qa-deer"]');
  const rect=await actor.boundingBox();assert(rect);
  await page.mouse.click(rect.x+rect.width*.5,rect.y+rect.height*.5);
  const result=await page.evaluate(()=>window.continueSwitch());
  const {route,...report}=result;
  for(const {name,png} of route)fs.writeFileSync(path.join(out,name+'.png'),Buffer.from(png,'base64'));
  // 浏览器的初始页独占上下文。另开空白测试档，只迁移实际写回的游戏存档。
  const saved=await page.evaluate(()=>localStorage.getItem('pixelpets.save.v1'));
  const fresh=await page.context().browser().newPage({viewport:options.viewport}),errors=[];
  await fresh.addInitScript(raw=>localStorage.setItem('pixelpets.save.v1',raw),saved);
  fresh.on('pageerror',error=>errors.push(error.message));
  try{
    await setup(fresh);await fresh.goto(page.url());
    // setup 冻结了动画帧，重开时存档解码若还没结束，需要用独立时钟继续等。
    await fresh.waitForFunction(()=>window.PP?.started,null,{polling:40});
    const state=await fresh.evaluate(async()=>{
      const I=PP.isle,S=PP.G.save.settings;
      if(!PP.g3.init())throw Error('重启后 WebGL 初始化失败');
      await PP.HORIZON?.prepare(null).ready;if(!PP.JOURNEY.enter(true))throw Error('重开世界失败');I.fpDebug.tick(1/60);
      const f=I.fpState(),id=f?.p?.d.id;
      const coffee=PP.COFFEE.record().cup;
      const cat=PP.G.all.find(p=>p.d.id==='qa-cat');
      if(!f||!cat||!PP.fpOwns(f.p))throw Error('重启后主角不可用');
      const ctx=document.createElement('canvas').getContext('2d');
      ctx.canvas.width=PP.G.W;ctx.canvas.height=PP.G.H;I.renderBack(ctx);I.renderFront(ctx);
      if(f._herr||!f._hero?.frame?.face||!f._hero.frame.mesh||f._hero.frame.p!==f.p)throw Error(f._herr||'重启后未生成角色');
      return {id,mainId:S.mainId,cat:cat.pal.base,sips:coffee?.sips,held:f.cup?.sips,base:f._hero.frame.p.pal.base};
    });
    assert.equal(state.id,result.finalId);assert.equal(state.id,state.mainId);
    assert.equal(state.cat,'#6378a9');assert.equal(state.sips,2);assert.equal(state.held,2);assert.deepEqual(errors,[]);
    report.reopened=state;
  }finally{await fresh.close();}
  fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));
  return {driver:report.driver,changes:report.changes,paints:report.paints,shots:route.length,reopened:report.reopened};
}
runPlaytest(checkGame,options).catch(err=>{console.error(err);process.exitCode=1;});
