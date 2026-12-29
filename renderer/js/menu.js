// 桌面托盘只保留常用操作。照顾、领养和装扮从对应伙伴进入。
(function () {
  const PP = (window.PP = window.PP || {});
  const U = PP.U, G = PP.G;
  const api = window.petAPI;

  PP.SIZES = [[1, '迷你', '32 像素'], [2, '小', '64 像素'], [3, '中', '96 像素'], [4, '大', '128 像素'], [5, '特大', '160 像素'], [6, '巨大', '192 像素']];

  const worldActions=()=>{
    const open={id:'expand',label:'展开世界'},fold={id:'fold',label:'收回桌面'},ball={id:'planet',label:'水晶球'};
    return !G.isle?[open,ball]:PP.WORLD_WINDOW?.spherical()?[open,fold]:[ball,fold];
  };
  const work=s=>({id:'quiet',label:'工作模式',type:'checkbox',checked:!!s.quiet});
  const clock=s=>({id:'pomo',label:PP.F?.pomo?.phase&&PP.F.pomo.phase!=='off'?'停止番茄钟':'专注 '+s.pomo.focus+' 分钟'});
  // 托盘只管软件和陪伴。即使有几百位伙伴，原生菜单的长度也不变。
  // 外部键帽仍只能由用户从原生托盘确认，渲染页没有代开权限。
  function trayMenu(s){
    return [
      ...worldActions(),{id:'family',label:'伙伴'},'-',
      work(s),{label:'提醒与计时',sub:[clock(s),{id:'reminders',label:'管理提醒…'},'-',
        {id:'hideWin',label:'隐藏 30 分钟'}]},
      {label:'设置与帮助',sub:[
        {id:'settings',label:'设置…'},{id:'externalCaps',label:'其他应用显示键帽…'},
        {id:'rescue',label:'找回伙伴'},{id:'about',label:'关于与更新'}
      ]},'-',
      {id:'quit',label:'退出 Desktopia'}
    ];
  }
  // 右键不再向左右展开子菜单。要照顾谁、换谁当主角，都在有肖像的页面上看。
  PP.menuModel=function(focus,forTray){
    const s=G.save.settings;
    if(forTray)return trayMenu(s);
    const items=worldActions();
    if(focus?.d.wild)items.unshift({id:'pet:'+focus.d.id+':adopt',label:'认养'+focus.sp.name});
    else if(focus)items.push({id:'pet:'+focus.d.id+':care',label:'照料',hint:focus.name});
    items.push({id:'family',label:'伙伴'},'-');
    items.push(work(s),{id:'reminders',label:'提醒与计时'},{id:'settings',label:'设置'});
    return items;
  };

  PP.menuRun = function (id) {
    const s = G.save.settings, ui = PP.ui;
    const [a, b, c] = id.split(':');
    if (a === 'pet') { petCmd(G.all.find((p) => p.d.id === b), c); PP.save.soon(); syncTray(true); return; }
    if (a === 'rem') { s.rem[b] = +c; if (b === 'water') PP.F.lastWater = Date.now(); else PP.F.lastStretch = Date.now(); ui.toast(+c ? `${b === 'water' ? '喝水' : '站立'}提醒：每 ${c} 分钟` : `${b === 'water' ? '喝水' : '站立'}提醒已关闭`); PP.save.soon(); syncTray(true); return; }
    if (a === 'size') { s.size = +b; G.pets.forEach((p) => { p.y = G.ground; }); PP.save.soon(); syncTray(true); return; }
    if(a==='expand')return PP.JOURNEY.expand();
    if(a==='fold')return PP.JOURNEY.fold();
    if(a==='family')return PP.JOURNEY.family();
    if(a==='planet'||a==='scenery')return PP.JOURNEY.planet();
    if(a==='journal'){PP.journal?.open();return;}
    if (a === 'coffee') { PP.isle.questGo('coffee'); return; }
    if (a === 'mode'&&(b==='isle'||b==='house'))return PP.JOURNEY.expand();
    if (a === 'mode') {
      if(b==='band'||b==='full')return PP.JOURNEY.planet();
      if(b==='mini'||b==='bar'){
        s.lastMini=b==='bar'?'in':'top';
        return PP.JOURNEY.fold();
      }
      return;
    }
    if (a === 'econ') { PP.econ.openPanel(b); return; }
    if (a === 'isle') { PP.isle && PP.isle.cmd(b, c, id.split(':')[3]); return; }
    if (a === 'scene') { PP.scene.go(b); return; }
    if (a === 'weather') { PP.worldTime.change(() => { s.weather = b; }); if (b === 'auto' && !s.city) PP.ui.toast('还没设城市：天气会按季节模拟'); PP.save.soon(); syncTray(true); return; }
    if (a === 'season') { PP.worldTime.change(() => { s.seasonFix = b === 'auto' ? null : b; }); PP.save.soon(); syncTray(true); return; }
    if (a === 'avol') { s.ambientVol = +b; PP.save.soon(); syncTray(true); return; }
    if (a === 'ms') { s.menuScale = +b; PP.applyMenuScale(); PP.save.soon(); syncTray(true); return; }
    if (a === 'bgh') { s.bgH = +b; PP.save.soon(); syncTray(true); return; }
    if (a === 'sleep') { s.sleepMode = b === 'off' ? Object.assign({}, s.sleepMode || {}, { on: false }) : { on: true, from: +b, to: +c }; ui.toast(b === 'off' ? '睡眠时间：关' : `睡眠时间：${b}:00–${c}:00，这段时间大家都去睡觉，不出声`); PP.save.soon(); syncTray(true); return; }
    if (a === 'calmAll') { G.all.forEach((p) => (p.d.calm = false)); PP.save.soon(); syncTray(true); return; }
    switch (id) {
      case 'adopt': ui.adopt(); break;
      case 'sleepCustom': PP.sleepPanel(); break;
      case 'city': PP.cityPanel(); break;
      case 'decorate': PP.scene.edit(true); break;
      case 'ambient': s.ambient = !s.ambient; if (!s.ambient) PP.ambient.stop(); ui.toast(s.ambient ? '环境声音已开启' : '环境声音关了'); break;
      case 'toggleAll': PP.toggleAll(); break;
      case 'overview': ui.overview(); break;
      case 'showAll': { const back = G.all.filter((p) => p.d.hidden); back.forEach((p) => { p.d.hidden = false; PP.hereNow(p); }); PP.syncPets(); back.forEach((p, i) => PP.petEmerge(p, U.rand(G.W * 0.2, G.W * 0.8), i * 600)); break; }
      case 'autoQuiet': s.autoQuiet=s.autoQuiet===false; PP.F.syncQuiet(true); break;
      case 'appIcon': ui.appIconPanel && ui.appIconPanel(); break;
      case 'quiet': s.quiet=!s.quiet; PP.F.syncQuiet(true); break;
      case 'pomo': PP.F.pomo.phase === 'off' ? PP.F.pomoStart() : PP.F.pomoStop(); break;
      case 'reminders': ui.reminders(); break;
      case 'feedAll': {
        const home=G.all.filter(p=>!p.d.wild&&!p.d.trip);
        const fed=home.filter(p=>PP.feedPet(p,'both')).length;
        ui.toast(!home.length?'家里暂时没有伙伴':fed?'给 '+fed+' 位伙伴添了饭和水':'大家都吃饱喝足了');
        break;
      }
      case 'ball': PP.throwBall(G.W / 2, G.ground - 200); break;
      case 'diary': ui.diaryPanel(); break;
      case 'collection': ui.collectionPanel(); break;
      case 'eggs': ui.eggPanel(); break;
      case 'guide': PP.GUIDE.open(); break;
      case 'settings': ui.settings(); break;
      case 'about': PP.update.about(); break;
      case 'hideWin': api && api.hideWindow(); break;
      case 'quit': PP.save.write(); api && api.quit(); break;
    }
    PP.save.soon(); syncTray(true);
  };

  function petCmd(p, c) {
    if (!p) return;
    const d = p.d, ui = PP.ui;
    switch (c) {
      case 'care': return PP.JOURNEY.care(p);
      case 'main': {
        if(d.trip||d.wild||d.hidden||p.held||p.doorBusy?.()){ui.toast('等它回来再换主角吧。');break;}
        const was=PP.mainPet(),shown=G.pets.includes(p);
        // 首次出门动画只在前台走秒。切到另一位伙伴前，不让已离场的动画锁死换回入口。
        if(was&&was!==p&&!G.isle&&was.action==='emerge'&&was.doorBusy?.()){
          was.interrupt(true);was.inDoor=false;was.doorClip=was.desktopArrival=null;
        }
        G.save.settings.mainId=d.id;
        if(G.save.settings.mode==='mini'){G.save.settings.miniMain=d.id;PP.syncPets();}
        else if(PP.eco?.onView && !PP.scene.inside())PP.eco.onView(PP.scene.view());
        else PP.syncPets();
        const changed=PP.isle?.fpRetarget?.();
        if(!shown&&G.pets.includes(p)&&!G.isle&&G.save.settings.mode==='mini'){
          p.eco=null;p.d.inHome=false;p.outing=null;p.surf=null;
          const [lo,hi]=PP.miniZone();p.x=U.clamp(was?.x??hi,lo,hi);p.y=G.ground;
          // 换到它便立刻可以触摸，反复切换也不会遗留后台的小门。
          p.interrupt(true);p.held=p.airborne=p.inDoor=false;p.doorClip=p.desktopArrival=null;
          p.run('trail',PP.ACTIONS.cornerWalk);
          PP.puff(p.x,p.y-3,4);
        }
        ui.toast(changed?`现在由${p.name}带你探索`:`${p.name}是你的主角了，提醒、陪打字都由它来`);
        break;
      }
      case 'feed': case 'fav': PP.feedPet(p, 'food'); break;
      case 'snack': PP.econ.openPanel('bag', { pet: d.id }); break;
      case 'trip': PP.econ.openPanel('trip', { pet: d.id }); break;
      case 'water': PP.feedPet(p, 'water'); break;
      case 'pat': if (G.pets.includes(p)) { p.run('petted', PP.ACTIONS.petted); if (PP.quest && !p.d.wild) PP.quest.on('pat',{pet:p}); } break;
      case 'adopt': PP.wild.adoptPanel(p); break;
      case 'move': PP.moveHome(p); break;
      case 'release': if (confirm(`让${p.name}回到野外吗？它还会在${PP.SCENES[PP.HAB[d.species].home].name}生活，只是不再是你认养的了。`)) PP.wild.release(p); break;
      case 'rename': PP.renamePanel(p); break;
      case 'goto': PP.JOURNEY.expand();break;
      case 'ball': PP.throwBall(p.x, p.y - 200); break;
      case 'sleep': if (p.sleeping) p.run('poked', PP.ACTIONS.poked); else p.run('sleep', PP.ACTIONS.sleep); break;
      case 'think': ui.thoughts(p); break;
      case 'note': if (d.note) d.note = ''; else ui.notePanel(p); break;
      case 'coat': ui.coatPanel(p); break;
      case 'profile': ui.petPanel(p); break;
    }
  }

  // 一键召唤 / 送回：所有（没在放假的）宠物走进小门，或者从小门里出来
  // 一批只认自己的回调。在等待最后几只同伴时，最早进门的不应触发普通小门的三秒自救。
  let toggling=null;
  PP.walkingHome=p=>!!toggling?.members.has(p);
  PP.cancelWalkHome=function(skip,changeView=false){
    const batch=toggling;
    if(!batch)return;
    toggling=null;
    for(const timer of batch.timers)clearTimeout(timer);
    for(const p of batch.members){
      const entered=p.inDoor;
      if(p.action==='isleIn'||p.action==='enterDoor'){
        p.interrupt(true);p.iw=null;p.anim='idle';p.hopY=0;
      }
      if(!entered&&!p.doorClip)continue;
      p.inDoor=false;p.doorClip=null;p.inDoorT=0;
      if(p!==skip&&!changeView&&G.pets.includes(p))PP.petEmerge(p);
    }
  };
  PP.toggleAll = function (want) {
    const s=G.save.settings;
    if(toggling){
      if(want==='summon')PP.cancelWalkHome();
      return;
    }
    const away=!!s.allAway;
    if(want==='summon'&&!away)return;
    if(!away){
      const list=G.pets.slice();
      if(!list.length){s.allAway=true;return;}
      const batch=toggling={members:new Set(list),timers:[],waiting:new Set(list)};
      const finish=()=>{
        if(toggling!==batch)return;
        toggling=null;
        for(const timer of batch.timers)clearTimeout(timer);
        // 个别被拦住的伙伴没等到进门帧时，结束本批剩余动作，避免旧生成器在重新召回后执行。
        for(const p of batch.waiting)if(p.action==='isleIn'||p.action==='enterDoor'){
          p.interrupt(true);p.iw=null;p.hopY=0;p.anim='idle';p.inDoor=true;p.doorClip=null;
        }
        s.allAway=true;PP.syncPets();PP.save.soon();syncTray(true);
      };
      // 小群仍相隔四分之一秒。伙伴较多时最迟三秒开始最后一只，避免超时后又从桌面抓走新召回的伙伴。
      const gap=Math.min(250,3000/Math.max(1,list.length-1));
      list.forEach((p,i)=>{
        const timer=setTimeout(()=>{
          if(toggling!==batch)return;
          const done=()=>{
            if(toggling===batch&&batch.waiting.delete(p)&&!batch.waiting.size)finish();
          };
          if(!G.pets.includes(p)||p.d.trip||p.d.hidden){done();return;}
          PP.petEnter(p,done);
        },gap*i);
        batch.timers.push(timer);
      });
      batch.timers.push(setTimeout(finish,9000));
    }else{
      s.allAway=false;PP.syncPets();
      G.pets.forEach((p,i)=>PP.petEmerge(p,U.rand(G.W*.2,G.W*.8),i*500));
      PP.save.soon();syncTray(true);
    }
  };
  // 老板键：一键收成极简。
  // 窗口有焦点（你正点着浮岛 / 风景）时按一下 Esc；在别的软件里干活时连按两下 Esc（只是“听到”，不拦截，那个软件照样收到 Esc）
  let escT = 0;
  PP.panic = function () {
    const v = PP.curView && PP.curView(); if ((v === 'top' || v === 'in') && !PP.fpOn) return false;
    try { PP.ui.closeAll && PP.ui.closeAll(); } catch (e) {}
    try { PP.update && PP.update.hush && PP.update.hush(); } catch (e) {}
    if (G.isle&&PP.JOURNEY)return PP.JOURNEY.fold(true);
    if (G.save.settings.mode === 'full' && PP.exitFull) PP.exitFull();
    PP.setView(G.save.settings.lastMini==='in'?'in':'top');return true;
  };
  window.addEventListener('mousedown', () => { PP.lastUse = performance.now(); }, true);
  window.addEventListener('wheel', () => { PP.lastUse = performance.now(); }, { capture: true, passive: true });
  // 手册、选种等有明确取消动作的弹窗先收起，避免把整座岛切回桌面。
  const closePrompt=()=>{
    if(document.querySelector('.menu')){PP.ui.closeMenu();return true;}
    if(PP.SETTINGS_FOLIO?.dismiss?.())return true;
    if(PP.COMPANION_HUD?.dismiss?.()||PP.JOURNEY?.dismiss?.())return true;
    if(PP.onboard?.active() && !PP.ui.modalOpen()){PP.onboard.hide();return true;}
    if(PP.PET_FOLIO?.dismiss?.())return true;
    if(PP.ui.modalOpen()||document.querySelector('.ecopanel,.herb-page,.pet-folio')){PP.ui.closePanel();return true;}
    if(document.querySelector('.journal-book')&&PP.journal?.dismiss){PP.journal.dismiss();return true;}
    if(!document.querySelector('.routebook,.seedpick,.coffee-book,.actor-book,.metro-book,.souvenir-book,.journal-book'))return !!PP.isle?.dismissRoamPanel?.();
    PP.hud.close();return true;
  };
  let closedAt=-1e9;
  function dismissPrompt(){
    if(!closePrompt())return false;
    closedAt=performance.now();PP.lastEscTap=-1e9;escT=0;return true;
  }
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !e.isComposing && !e.repeat) { if(dismissPrompt()){e.preventDefault();e.stopImmediatePropagation();escT=0;return;} if (PP.panic()) e.preventDefault(); escT = 0; } }, true);
  if (api && api.onHotkey) api.onHotkey((k) => {
    if (k === 'escTap') {
      // escTap 仅是原生按键观察，实际关闭由 DOM 或全屏命令处理。两个通知可能乱序到达。
      if(performance.now()-closedAt<420||document.querySelector('#ui>.settings-folio,#ui>.pet-folio,#ui>.herb-page,#ui>.petbar.is-open,#ui>.journey-card')){
        PP.lastEscTap=-1e9;escT=0;return;
      }
      PP.lastEscTap = performance.now(); if (document.hasFocus()) { if (PP.lookLostRecently && PP.lookLostRecently()) PP.panic(); return; } /* 窗口没拿到键盘焦点，但你刚刚还在点它（15 秒内）：单按一下也收起来 */ if (performance.now() - (PP.lastUse || -1e9) < 15000) { escT = 0; PP.panic(); return; } const t = performance.now(); if (t - escT < 450) { escT = 0; PP.panic(); } else escT = t; return; }
    if (k === 'exitFull') { dismissPrompt() || PP.panic() || (PP.exitFull && PP.exitFull()); return; }
    else PP.toggleAll(k === 'summon' ? 'summon' : null);
  });

  // 托盘菜单：把菜单树（不含函数）发给主进程，变了才发
  let lastTray = '';
  function syncTray(force) {
    if (!api || !api.setTrayMenu || !G.save) return;
    const json = JSON.stringify(PP.menuModel(null, true));
    if (!force && json === lastTray) return;
    if (json === lastTray) return;
    lastTray = json; api.setTrayMenu(json);
  }
  PP.syncTray = syncTray;
  setInterval(() => { if (PP.started) syncTray(); }, 1500);
})();
