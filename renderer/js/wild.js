// 野生动物 & 认养：世界里默认住满了野生动物，喜欢哪只就认养它、给它取名字（不限数量）
(function () {
  const PP = (window.PP = window.PP || {});
  const U = PP.U, G = PP.G;
  const $ = (h) => { const t = document.createElement('template'); t.innerHTML = h.trim(); return t.content.firstChild; };
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  // 每种动物在世界里大概有几只（喜欢成群的多一点）
  const TARGET = { bat: 3, penguin: 3, zebra: 3, antelope: 3, sheep: 3, meerkat: 3, gardeneel: 4, chick: 3, duck: 2, parrot: 2, seagull: 2, cow: 2, monkey: 2, deer: 2, yak: 2, alpaca: 2, hippo: 2, lion: 2 };
  const SKIP = new Set(['dragon']); // 小龙只能从蛋里孵出来
  const mine = (p) => p && !p.d.wild;
  PP.isMine = mine;
  PP.mine = () => G.all.filter(mine);

  // 以前认养的：搬进小天地（离不开水的除外）
  function moveInOld() { for (const p of G.all) if (!p.d.wild && !p.d.ownHome && PP.canMoveIn && PP.canMoveIn(p)) { p.d.ownHome = PP.MINE[0]; p.d.scene = PP.MINE[0]; p.d.inHome = false; } }
  // 原来住在浮空岛的：浮空岛变成了你的浮岛，它们搬到魔法学院（野外的回森林）
  function fromSkyisle() { for (const p of G.all) { if (p.d.ownHome === 'skyisle') p.d.ownHome = PP.MINE[0]; if (p.d.scene === 'skyisle') { p.d.scene = p.d.wild ? 'forest' : p.d.ownHome || PP.MINE[0]; p.d.inHome = false; p.eco = null; } } }
  // 浮岛建好了：认养的伙伴都搬回浮岛住（只搬一次；以后想住魔法学院 / 地底森林，右键它 → 搬家）
  function toCastle() { const f = G.save.flags || (G.save.flags = {}); if (f.castleHome) return; f.castleHome = 1; for (const p of G.all) if (!p.d.wild && PP.canMoveIn && PP.canMoveIn(p) && (!p.d.ownHome || (PP.MINE || []).includes(p.d.ownHome))) { p.d.ownHome = 'castle'; p.d.scene = 'castle'; p.d.inHome = false; p.eco = null; } }
  // 能住的地方：浮岛（默认）+ 你的几个小天地
  const HOMES = () => ['castle', ...(PP.MINE || [])];
  const homeName = (k) => (k === 'castle' ? '浮岛' : PP.SCENES[k] ? PP.SCENES[k].name : k);
  PP.homeName = homeName;
  function populate() {
    fromSkyisle(); moveInOld(); toCastle();
    let made = 0;
    for (const sp of PP.SPECIES_LIST) {
      if (SKIP.has(sp) || !PP.HAB || !PP.HAB[sp]) continue;
      const want = TARGET[sp] || 1, have = G.all.filter((p) => p.d.species === sp).length;
      for (let i = have; i < want; i++) {
        const p = PP.Pet.create(sp, null, PP.SPECIES[sp].name, { shiny: Math.random() < 1 / 60 });
        p.d.wild = true;
        G.all.push(p);
        PP.eco && PP.eco.adopted(p);
        made++;
      }
    }
    return made;
  }

  // 认养：给它取个名字，从此它就是你的了（还是住在自己的家里、过自己的日子）
  function adoptPanel(p) {
    const ui = PP.ui;
    const box = $(`<div class="adopt-wild"><div class="top"><div class="painting"><canvas width="192" height="192"></canvas></div><div><p><b>${esc(p.sp.name)}</b>${p.d.shiny ? ' ✨罕见花色' : ''}<br><span class="muted">${esc(PP.SPR.PAL[p.d.species][p.d.coat] ? PP.SPR.PAL[p.d.species][p.d.coat].name : '')} · 住在${esc(PP.SCENES[PP.HAB[p.d.species].home].name)}的${esc(PP.HOME_NAME[p.d.species] || '家')}</span></p>
      <p class="muted" style="line-height:1.5">${PP.canMoveIn(p) ? '认养后先陪在身边，再住进选好的地方。' : '它离不开水。认养后仍住在水里，可以取名字、去探望。'}</p>
      ${PP.canMoveIn(p) ? `<div class="row homes"><span class="muted">住在：</span>${HOMES().map((k, i) => `<button class="small ${i === 0 ? 'on' : ''}" data-h="${k}">${esc(homeName(k))}</button>`).join('')}</div>` : ''}</div></div>
      <div class="row"><input class="nm" maxlength="12" placeholder="给它取个名字"><button class="small dice" title="随机一个">换一个</button></div>
      <div class="row"><button class="primary go">认养</button></div></div>`);
    const nm = box.querySelector('.nm'); nm.value = PP.randomName();
    box.querySelector('.dice').onclick = () => (nm.value = PP.randomName());
    PP.PET_FOLIO.habitat(box.querySelector('.painting'),p.d.species);
    PP.PET_FOLIO.portrait(box.querySelector('canvas'),p.d.species,p.d.shiny&&!p.d.coatOverride?'shiny':p.d.coat,p.pal,p,true);
    let where = 'castle';
    box.querySelectorAll('.homes button').forEach((b) => (b.onclick = () => { where = b.dataset.h; box.querySelectorAll('.homes button').forEach((x) => x.classList.toggle('on', x === b)); }));
    box.querySelector('.go').onclick = () => {
      if(!box.isConnected||!p.d.wild)return;
      const name = nm.value.trim() || PP.randomName();
      p.d.wild = false; p.d.name = name; p.d.adoptedAt = Date.now();
      // 刚认养的先留在你眼前（等你换了地方它才回家），不会一认养就不见了
      if (PP.canMoveIn(p)) { p.d.ownHome = where; if (where !== 'castle') { p.d.scene = where; PP.eco.adopted(p); } if (G.pets.includes(p) && PP.scene.view() !== where) p.hidden = false; }
      p.d.affection = Math.max(p.d.affection, 15); p.d.trust = Math.max(p.d.trust, 60);
      if (!G.save.flags.firstAdopt) G.save.flags.firstAdopt = Date.now();
      PP.diary.add(p, `今天被认养了，名字叫${name}。`, 'love');
      if (G.pets.includes(p)) { PP.hearts(p.x, p.y - 30 * G.S, 4); p._forceSay = true; p.say(U.pick(['以后就叫我' + name + '啦', '（开心地转圈）', '你好呀～']), 2.5); p._forceSay = false; }
      // 没有指定陪伴你的那只：就是它了
      if (!G.save.settings.mainId || !G.all.some((q) => q.d.id === G.save.settings.mainId && mine(q))) G.save.settings.mainId = p.d.id;
      ui.closePanel(); ui.toast(p.d.ownHome === 'castle' ? `认养了${name}！它会住进你的浮岛（地图上点「浮岛」就能去看它）` : p.d.ownHome ? `认养了${name}（${p.sp.name}），它搬去了你的${homeName(p.d.ownHome)}` : `认养了${name}（${p.sp.name}）`, 3.5);
      if (PP.onboard) PP.onboard.step('adopted', p);
      PP.save.write(); PP.syncTray && PP.syncTray(true);
    };
    nm.setAttribute('aria-label','给伙伴取名字');
    const el=ui.panel('认养', box);
    el.visitor=p;
    queueMicrotask(()=>{if(nm.isConnected){nm.focus();nm.select();}});
  }
  // 放生：回到野外（名字和日记留着）
  function release(p) {
    p.d.wild = true; p.d.name = p.sp.name; if (p.d.ownHome) { p.d.ownHome = null; PP.eco.adopted(p); }
    if (G.save.settings.mainId === p.d.id) G.save.settings.mainId = (PP.mine()[0] || {}).d ? PP.mine()[0].d.id : null;
    PP.ui.toast(`${p.sp.name}回到了野外`); PP.save.soon(); PP.syncTray && PP.syncTray(true);
  }

  // 搬家：在你的几个小天地之间换地方住
  PP.moveHome = function (p) {
    if (!PP.canMoveIn(p)) { PP.ui.toast('它离不开水，没法搬进「我的」'); return; }
    const box = $(`<div class="adopt-wild"><p>让${esc(p.name)}搬到哪里住？</p><div class="row homes">${HOMES().map((k) => `<button class="small ${p.d.ownHome === k ? 'on' : ''}" data-h="${k}">${esc(homeName(k))}</button>`).join('')}</div></div>`);
    box.querySelectorAll('.homes button').forEach((b) => (b.onclick = () => { const k = b.dataset.h; p.d.ownHome = k; p.d.scene = k; if (k !== 'castle') PP.eco.adopted(p); else { p.d.inHome = false; p.eco = null; } PP.ui.closePanel(); PP.ui.toast(`${p.name}搬去了${homeName(k)}`); PP.syncPets && PP.syncPets(); PP.save.soon(); }));
    PP.ui.panel('搬家', box);
  };
  // 现在每个地方都有谁（按物种合在一起，认养的写名字）
  function census() {
    const out = {};
    for (const k of Object.keys(PP.SCENES)) out[k] = {};
    for (const p of G.all) {
      if (p.d.hidden) continue;
      const sc = p.d.scene || PP.HOME_SCENE[p.d.species];
      if (!sc || !out[sc]) continue;
      const k = p.d.species, o = (out[sc][k] = out[sc][k] || { n: 0, names: [], home: 0 });
      o.n++; if (mine(p)) o.names.push(p.name); if (p.d.inHome) o.home++;
    }
    return out;
  }
  function censusText(sc, c) {
    const parts = Object.entries(c || census()[sc] || {}).map(([k, o]) => `${PP.SPECIES[k].name}${o.n > 1 ? '×' + o.n : ''}${o.names.length ? '（' + o.names.join('、') + '）' : ''}`);
    return parts.join(' · ');
  }

  // ---------- 喂食 / 喂水：直接喂到它嘴边（不用你去添碗） ----------
  PP.feedPet = function (p, what) {
    const food = what !== 'water', water = what !== 'food';
    if (food) p.n.hunger = 100;
    if (water) p.n.thirst = 100;
    p.d.stats.feeds = (p.d.stats.feeds || 0) + 1;
    p.addAff && p.addAff(food ? 1.5 : 0.8);
    p.d.trust = Math.min(100, (p.d.trust || 50) + 1);
    if (G.pets.includes(p) && !p.held) { p.interrupt(true); p.run('fed', A.fed, what); }
    PP.save.soon();
  };
  const A = PP.ACTIONS;
  A.fed = function* (what) {
    const p = this;
    // 主角做完用餐动作就应交回走跑。桌面伙伴仍跟随原来的动画节拍。
    // 某一帧卡住时只推进到下一姿势，至少让咀嚼和收手各出现一帧。
    let due=PP.fpOwns?.(p)?performance.now():null;
    const wait=seconds=>{
      if(due!=null){due+=seconds*1000;p.mealUntil=due;}
      return seconds;
    };
    try {
      if (p.sleeping) { p.sleeping = false; p.eyes = 'open'; yield wait(.4); }
      const icon = what === 'water' ? 'drop' : p.sp.favIcon || 'heart';
      const hx = p.x + p.facing * 6 * G.S, hy = p.y - 30 * G.S;
      PP.fx({ kind: 'icon', icon, x: hx, y: hy - 40, vx: 0, vy: 60, life: 0.7, s: Math.max(1, G.S) });
      yield wait(.6);
      p.anim = what === 'water' ? 'drink' : 'eat'; p.mouth = 'chew'; p.eyes = 'closed';
      yield wait(what==='both'?2.6:1.8);
      p.anim = 'idle'; p.mouth = 'w'; p.eyes = 'happy';
      PP.hearts(p.x, p.y - 30 * G.S, what === 'water' ? 1 : 2);
      if (Math.random() < 0.6) { p._forceSay = true; p.say(what === 'water' ? U.pick(['咕嘟咕嘟', '好解渴！', '（舔舔嘴）']) : U.pick(PP.LINES.fav || ['好吃！']), 2); p._forceSay = false; }
      yield wait(1.2); p.eyes = 'open';
    } finally {
      p.mealUntil=null;p.fpFood=null;p.mouth='w';p.eyes='open';
    }
  };

  // ---------- 改名字 ----------
  PP.renamePanel = function (p) {
    const box = $(`<div class="pet-memo"><div class="row"><input class="t" maxlength="12" value="${esc(p.name)}"><button class="small dice">换一个</button></div><div class="row"><button class="primary ok">好了</button></div></div>`);
    const inp=box.querySelector('.t');
    inp.setAttribute('aria-label','伙伴的新名字');
    const update=PP.PET_FOLIO.field(box,name=>{
      if(name!==p.d.name){
        p.d.name=name;
        PP.diary.add(p,'有了新名字，叫'+name+'。','note');
        PP.save.soon();PP.syncTray?.(true);
      }
    },Boolean);
    box.querySelector('.dice').onclick=()=>{inp.value=PP.randomName();update();inp.focus();inp.select();};
    PP.ui.panel(`给${p.sp.name}改名字`, box);
  };
  // ---------- 睡眠时间（自定义） ----------
  PP.sleepPanel=function(){
    const s=G.save.settings,sm=s.sleepMode||{from:23,to:7};
    const opt=v=>Array.from({length:24},(_,h)=>'<option value="'+h+'" '+(h===v?'selected':'')+'>'+String(h).padStart(2,'0')+':00</option>').join('');
    const box=$('<div class="sf-sleep">'+
      '<p class="lead">伙伴会在这个时段入睡，环境声和铃声暂停。提醒仍会显示。</p>'+
      '<div class="sf-pair"><label class="sf-field">入睡<select class="a">'+opt(sm.from)+'</select></label><label class="sf-field">醒来<select class="b">'+opt(sm.to)+'</select></label></div>'+
      '<p role="status" class="sf-say"></p><div class="row"><button class="primary ok">启用时段</button><button class="off">关闭时段</button></div></div>');
    const get=cls=>box.querySelector('.'+cls);
    const page=PP.SETTINGS_FOLIO.attach(PP.ui.panel('睡眠时段',box),'sleep');
    const hint=()=>{
      const a=+get('a').value,b=+get('b').value;
      get('ok').disabled=a===b;
      get('sf-say').textContent=a===b?'入睡和醒来需要选不同的时间。':a>b?'次日醒来':'当日醒来';
    };
    get('a').onchange=hint;get('b').onchange=hint;hint();
    get('ok').onclick=()=>{PP.menuRun('sleep:'+get('a').value+':'+get('b').value);page.back();};
    get('off').onclick=()=>{PP.menuRun('sleep:off');page.back();};
  };
  // 现在是不是睡眠时间
  PP.sleepTime = function () {
    const sm = G.save && G.save.settings.sleepMode;
    if (!sm || !sm.on) return false;
    const h = new Date().getHours();
    return sm.from <= sm.to ? h >= sm.from && h < sm.to : h >= sm.from || h < sm.to;
  };

  PP.wild = { populate, adoptPanel, release, census, censusText, TARGET };
})();
