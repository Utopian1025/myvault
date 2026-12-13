// 界面：黑白像素风（参考 Comnyang 官网的粗边框 + 硬阴影 + 黄色点缀）
(function () {
  const PP = (window.PP = window.PP || {});
  const U = PP.U, G = PP.G;
  const $ = (h) => { const t = document.createElement('template'); t.innerHTML = h.trim(); return t.content.firstChild; };
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  let root, menuEl = null, panelEl = null, anims = [], menus = [];

  // 快速旅行只保留最后一个地名。其余通知按换行后的真实高度留空，不盖住伙伴和桌面操作。
  let notices;
  function arrangeToasts(){
    const all=[...root.querySelectorAll('.toast')];
    let offset=0;
    for(let i=all.length-1;i>=0;i--){
      const t=all[i],h=t.offsetHeight;
      if(t.classList.contains('out')&&i!==all.length-1||offset&&offset+h>Math.max(98,Math.floor(innerHeight*.43))){
        discardToast(t);continue;
      }
      t.style.transform='translate(-50%,'+offset+'px)';
      offset+=h+7;
    }
  }
  function discardToast(t){
    clearTimeout(t.hideTimer);clearTimeout(t.popTimer);
    notices?.unobserve(t);t.remove();
  }
  function seal(kind){
    // 取 16 格的剪影。礼盒、斑点蛋、路牌和小信封在浅色壁纸上也有深边。
    const icon={
      gift:'<path fill="#342738" d="M2 5h2V4H3V2h1V1h3v1h2V1h3v1h1v2h-1v1h2v4h-1v6H3V9H2z"/><path fill="#ef8464" d="M3 6h10v2H3zM4 9h8v5H4z"/><path fill="#ffd675" d="M7 5h2v9H7zM5 2h2v2H5zM9 2h2v2H9z"/><path fill="#ffefbe" d="M4 6h2v1H4zM4 9h1v4H4z"/>',
      egg:'<path fill="#39283a" d="M6 1h4v1h1v1h1v2h1v2h1v5h-1v1h-1v1h-2v1H6v-1H4v-1H3v-1H2V7h1V5h1V3h1V2h1z"/><path fill="#f9f2d5" d="M6 2h4v1h1v2h1v2h1v5h-2v1H5v-1H3V7h1V5h1V3h1z"/><path fill="#e88b50" d="M7 5h3v2H7zM4 10h2v2H4zM10 9h3v2h-3z"/><path fill="#a294ac" d="M6 13h4v1H6zM10 12h2v1h-2zM12 11h1v1h-1z"/>',
      arrival:'<path fill="#283336" d="M7 1h2v1h4v1h1v1h1v2h-1v1h-1v1H9v1h4v4H9v2H7v-2H3v-1H2v-1H1v-1h1V9h5V8H3V2h4z"/><path fill="#85c7ae" d="M4 3h9v1h1v2h-1v1H4z"/><path fill="#efac4e" d="M3 10h9v2H3zM8 8h1v1H8zM8 13h1v2H8z"/><path fill="#fff4c5" d="M5 4h6v1H5zM5 5h2v1H5zM4 10h4v1H4z"/>',
      info:'<path fill="#26353d" d="M2 3h12v1h1v9H1V4h1z"/><path fill="#fff7d2" d="M2 4h12v8H2z"/><path fill="#cf9258" d="M2 5h2v1H2zM4 6h2v1H4zM6 7h4v1H6zM10 6h2v1h-2zM12 5h2v1h-2zM2 11h2v1H2zM4 10h2v1H4zM10 10h2v1h-2zM12 11h2v1h-2z"/><path fill="#d45844" d="M7 7h2v2H7z"/>'
    };
    return '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" shape-rendering="crispEdges">'+icon[kind]+'</svg>';
  }

  const ui = (PP.ui = {
    init() {
      root = document.getElementById('ui');
      root.addEventListener('mouseover', PP.refreshInteractive);
      root.addEventListener('mouseout', () => setTimeout(PP.refreshInteractive, 0));
      if (window.petAPI) window.petAPI.onTray((cmd) => ui.command(cmd));
    },
    modalOpen() { return !!panelEl || !!menuEl; },
    closeMenu() { if (menuEl || menus.length) { menus.forEach((m) => m.remove()); menus = []; menuEl = null; PP.refreshInteractive(); } },
    closeAll() { ui.closeMenu(); ui.closePanel(); },
    closePanel() { if (panelEl) { panelEl.remove(); panelEl = null; anims = []; PP.refreshInteractive(); } },

    toast(text, kind = 'info', cancellable = false) {
      const seconds=typeof kind==='number'?U.clamp(kind,.75,5):0;
      if(!['arrival','egg','gift'].includes(kind))kind='info';
      const line=String(text);
      const active=[...root.querySelectorAll('.toast')];
      for(const t of active){
        if(G.isle||t.classList.contains('out')||t.dataset.layer==='3d'||
           (kind==='arrival'&&t.classList.contains('arrival'))||t.textContent===line)discardToast(t);
      }
      const el=$('<div class="toast '+kind+'" role="status" aria-atomic="true">'+(G.isle?'':seal(kind))+'<span>'+esc(line)+'</span></div>');
      el.dataset.layer=G.isle?'3d':'2d';
      root.append(el);
      const old=root.querySelectorAll('.toast');if(old.length>4)discardToast(old[0]);
      if(typeof ResizeObserver==='function'){
        if(!notices)notices=new ResizeObserver(arrangeToasts);
        notices.observe(el);
      }
      arrangeToasts();
      const duration=seconds?seconds*1000:kind==='egg'||kind==='gift'?3500:Math.min(4500,Math.max(2000,500+line.length*60));
      el.hideTimer=setTimeout(()=>el.classList.add('out'),duration);
      el.popTimer=setTimeout(()=>{discardToast(el);arrangeToasts();},duration+340);
      if(cancellable)return ()=>{if(el.isConnected){discardToast(el);arrangeToasts();}};
    },

    // ---------- 菜单（托盘图标 / 左下角爪子 / 宠物右键 共用同一份菜单，可多级） ----------
    menu(items, x, y) {
      ui.closeMenu();
      menus = [];
      openLevel(items, 0, x, y, 'up');
      menuEl = menus[0]; PP.refreshInteractive();
    },

    dockMenu(anchor) {
      const r = anchor.getBoundingClientRect();
      ui.menu(PP.menuModel(null), r.left, r.top - 4);
    },
    petMenu(p, x, y) { ui.menu(PP.menuModel(p), x, y); },
    command(cmd) { PP.menuRun(cmd); },

    itemMenu(it, x, y) {
      const names = { food: '饭碗', water: '水碗', bed: '小窝', litter: '猫砂盆', ball: '球', poop: '便便', gift: '礼物', egg: '神秘的蛋', cup: '杯子', treat: '零食' };
      const items = [{ label: names[it.type] || '东西', disabled: true }];
      if (it.type === 'food' || it.type === 'water') items.push({ label: '添满', fn: () => { it.level = 1; } });
      if (it.type === 'litter') items.push({ label: `清理（${it.data.dirty || 0}）`, fn: () => { it.data.dirty = 0; } });
      if (['ball', 'cup', 'poop', 'treat'].includes(it.type)) items.push({ label: '收起来', fn: () => { it.dead = true; } });
      if (['food', 'water', 'bed', 'litter'].includes(it.type)) items.push({ label: '（可以拖动摆放位置）', disabled: true });
      ui.menu(items, x, y);
    },

    // ---------- 面板 ----------
    panel(title, body, opts = {}) {
      ui.closeAll();
      const el = $(`<div class="panel ${opts.wide ? 'wide' : ''} ${opts.corner ? 'corner' : ''}"><div class="bar"><span>${esc(title)}</span>${opts.onMin ? '<button class="x mn" title="最小化：收到右下角的小条">－</button>' : ''}<button class="x">×</button></div><div class="body"></div></div>`);
      el.querySelector('.x:not(.mn)').onclick = () => ui.closePanel();
      if (opts.onMin) el.querySelector('.mn').onclick = () => { ui.closePanel(); opts.onMin(); };
      const b = el.querySelector('.body');
      if (typeof body === 'string') b.innerHTML = body; else b.appendChild(body);
      root.appendChild(el);
      panelEl = el; PP.refreshInteractive();
      // 拖动标题栏
      const bar = el.querySelector('.bar');
      bar.onmousedown = (e) => {
        if (e.target.classList.contains('x')) return; el.classList.remove('corner');
        const r = el.getBoundingClientRect(), ox = e.clientX - r.left, oy = e.clientY - r.top;
        G.uiDrag = true;
        const mv = (ev) => { el.style.left = ev.clientX - ox + 'px'; el.style.top = ev.clientY - oy + 'px'; el.style.transform = 'none'; };
        const up = () => { G.uiDrag = false; window.removeEventListener('mousemove', mv); window.removeEventListener('mouseup', up); PP.refreshInteractive(); };
        window.addEventListener('mousemove', mv); window.addEventListener('mouseup', up);
      };
      return el;
    },

    adopt(preset) {
      const box = $(`<div class="adopt"><p class="lead">选一只回家吧。每一只的性格都是独一无二的，花色之后还可以照着你家的调。</p><div class="grid"></div>
        <div class="form"><label>名字 <input maxlength="8" class="name"></label><button class="dice" title="随机名字">⚄</button></div>
        <div class="coat"></div><div class="desc"></div><button class="primary go">带它回家</button></div>`);
      const grid = box.querySelector('.grid');
      const nameIn = box.querySelector('.name');
      nameIn.value = PP.randomName();
      box.querySelector('.dice').onclick = () => (nameIn.value = PP.randomName());
      let pick = preset || 'cat', coatIdx = 0;
      const list = PP.SPECIES_LIST.slice();
      if (G.save.flags.eggHatched) list.push('dragon');
      const cards = {};
      for (const s of list) {
        const c = $(`<button class="card"><canvas width="96" height="96"></canvas><b>${PP.SPECIES[s].name}</b></button>`);
        c.onclick = () => { pick = s; coatIdx = 0; refresh(); };
        grid.appendChild(c); cards[s] = c;
        const cv = c.querySelector('canvas');
        anims.push(() => { const ctx = cv.getContext('2d'); ctx.clearRect(0, 0, 96, 96); const coats = PP.SPECIES[s].coats; const co = s === pick ? coats[coatIdx] : coats[0];
          PP.SPR.blit(ctx, PP.SPR.drawPet({ species: s, pal: PP.SPR.PAL[s][co], coatKey: co, facing: 1, anim: s === pick ? 'idle' : 'sit', jelly: { sy: 1 + Math.sin(G.t * 2.4) * 0.03, sx: 1, skew: 0, sway: Math.sin(G.t * 1.5) }, t: G.t, eyes: s === pick ? (Math.floor(G.t * 0.5) % 5 === 0 ? 'happy' : 'open') : 'open', look: [Math.sin(G.t * 0.9), Math.cos(G.t * 0.7) * 0.6], mouth: 'w' }), 0, 0, 3); });
      }
      const refresh = () => {
        for (const s in cards) cards[s].classList.toggle('on', s === pick);
        const sp = PP.SPECIES[pick];
        const coatBox = box.querySelector('.coat');
        coatBox.innerHTML = '花色：' + sp.coats.map((c, i) => `<button class="chip ${i === coatIdx ? 'on' : ''}" data-i="${i}">${PP.SPR.PAL[pick][c].name}</button>`).join('');
        coatBox.querySelectorAll('.chip').forEach((b) => (b.onclick = () => { coatIdx = +b.dataset.i; refresh(); }));
        box.querySelector('.desc').textContent = sp.desc;
      };
      refresh();
      box.querySelector('.go').onclick = () => {
        const name = nameIn.value.trim() || PP.randomName();
        const p = PP.Pet.create(pick, PP.SPECIES[pick].coats[coatIdx], name);
        if(!G.save.settings.mainId||!G.all.some(q=>q.d.id===G.save.settings.mainId&&!q.d.wild))G.save.settings.mainId=p.d.id;
        if(!p.d.ownHome&&PP.canMoveIn?.(p))p.d.ownHome='castle';
        PP.addPet(p);
        PP.onboard?.step('adopted',p);PP.syncTray?.(true);
        PP.petEmerge(p, U.rand(G.W * 0.3, G.W * 0.7));
        if (!G.save.flags.firstAdopt) G.save.flags.firstAdopt = Date.now();
        PP.diary.add(p, `来到了新家，名字叫${name}。`, 'love');
        if (p.d.shiny) { PP.events.found('shiny'); ui.toast(`哇！${name}是罕见的闪光个体！`, 'egg'); }
        ui.closePanel();
        setTimeout(() => { p._forceSay = true; p.say(U.pick(['这里是哪里？', '你好…', '（好奇地看着你）'])); p._forceSay = false; }, 2600);
        PP.save.write();
      };
      ui.panel('领养', box, { wide: true });
    },

    petPanel(p) {
      const box = $(`<div class="profile"><div class="top"><canvas width="128" height="128"></canvas><div class="info"></div></div><div class="needs"></div><div class="more"></div></div>`);
      const cv = box.querySelector('canvas');
      anims.push(() => {
        const ctx = cv.getContext('2d'); ctx.clearRect(0, 0, 128, 128);
        const rect=cv.getBoundingClientRect();
        const face=PP.SPR.drawPet({
          species:p.d.species, pal:p.pal, coatKey:p.d.shiny?'shiny':p.d.coat, facing:1,
          anim:p.sleeping?'sleep':'idle', t:G.t, eyes:p.sleeping?'closed':PP.SPR.blinkEyes('open',p.blinking),
          look:[G.mouse.x>rect.left+64?1:-1,G.mouse.y<rect.top+30?-1:0], mouth:'w', blush:p.affLevel>=3, lop:p.d.lop
        });
        PP.SPR.blitProfile(ctx,face);
      });
      const render = () => {
        const days = U.daysBetween(new Date(U.dateKey(new Date(p.d.born))).getTime(), new Date(U.dateKey()).getTime()) + 1;
        const traits = PP.TRAITS.map(([k, hi, lo]) => { const v = p.tr[k]; return v > 0.68 ? hi : v < 0.32 ? lo : null; }).filter(Boolean).slice(0, 4);
        const hearts = '♥'.repeat(p.affLevel + 1) + '♡'.repeat(4 - p.affLevel);
        box.querySelector('.info').innerHTML = `
          <div class="nm"><b>${esc(p.name)}</b> <button class="rename small">改名</button></div>
          <div>${PP.SPECIES[p.d.species].name} · ${esc(p.pal.name)}${p.d.shiny ? ' <span class="tag gold">闪光</span>' : ''}</div>
          <div>相伴第 <b>${days}</b> 天</div>
          <div class="tags">${traits.map((t) => `<span class="tag">${t}</span>`).join('')}</div>
          <div>对你：<span class="hearts">${hearts}</span> ${p.affName}</div>
          ${!p.d.wild && PP.econ ? `<div>成长足迹　<b>${esc(PP.econ.growth(p).title)}</b> <small>${esc(PP.econ.growth(p).detail)}${p.d.trip ? ' · 正在远行' : ''}</small> <button class="small grow">背包 / 远行</button></div>` : ''}
          <div>现在：${p.moodName}${p.action === 'eco' && p.ecoTask ? ` · ${esc(p.ecoTask.label || '')}` : p.action ? ` · ${actName(p.action)}` : ''}</div>`;
        const gb = box.querySelector('.grow'); if (gb) gb.onclick = () => PP.econ.openPanel('bag', { pet: p.d.id });
        box.querySelector('.rename').onclick = () => {
          const nm = box.querySelector('.nm');
          nm.innerHTML = `<input maxlength="8" value="${esc(p.name)}"> <button class="small ok">好</button>`;
          const inp = nm.querySelector('input'); inp.focus(); inp.select();
          const done = () => { const v = inp.value.trim(); if (v) { p.d.name = v.slice(0, 8); PP.diary.add(p, `有了新名字：${p.d.name}。`, 'note'); PP.save.soon(); } render(); };
          nm.querySelector('.ok').onclick = done; inp.onkeydown = (e) => { if (e.key === 'Enter') done(); };
        };
        box.querySelector('.needs').innerHTML = Object.entries(PP.NEED_NAMES).map(([k, nm]) => {
          const v = Math.round(p.n[k]);
          return `<div class="need"><span>${nm}</span><i><em style="width:${v}%" class="${v < 25 ? 'low' : ''}"></em></i></div>`;
        }).join('');
        const rels = G.pets.filter((o) => o !== p).map((o) => { const r = p.relWith(o); return `${esc(o.name)} ${r > 70 ? '好朋友' : r > 45 ? '朋友' : r > 25 ? '一般' : '不太合'}`; });
        const eco = PP.eco ? PP.eco.describe(p) : null;
        box.querySelector('.more').innerHTML = `
          ${eco ? `<div class="eco"><div><b>家</b>：${esc(eco.home)}</div><div><b>现在</b>：${esc(eco.now)}</div>
            <div><b>醒着的时候</b>：${esc(eco.active)}${eco.hibernate ? ' · 冬天会冬眠' : ''}</div>
            <div><b>吃什么</b>：${esc(eco.diet)}</div><div><b>喜欢</b>：${esc(eco.likes)}</div><div><b>讨厌</b>：${esc(eco.hates)}</div>
            <details><summary>它的一天</summary><div class="muted" style="line-height:1.6">${esc(eco.about)}</div></details>
            ${eco.year ? `<details><summary>一年四季</summary><div class="muted" style="line-height:1.7">${eco.year.map(([n, t]) => `<b>${n}</b>：${esc(t)}`).join('<br>')}</div></details>` : ''}</div>` : ''}
          <div>最爱吃：${p.sp.favName} · 才艺：${p.sp.trick}（双击）</div>
          ${p.sp.sig ? `<div>它的习性：${p.sp.sig}</div>` : ''}
          <div>被摸了 ${p.d.stats.pets} 次 · 被戳了 ${p.d.stats.pokes} 次 · 送过你 ${p.d.stats.gifts} 份礼物</div>
          ${rels.length ? `<div>关系：${rels.join('，')}</div>` : ''}
          ${p.d.species === 'hamster' ? `<div>秘密粮仓：${p.d.stash} 颗</div>` : ''}
          <div class="row"><button class="small diary">看它的日记</button><button class="small bye">送养…</button></div>`;
        box.querySelector('.diary').onclick = () => ui.diaryPanel(p);
        box.querySelector('.bye').onclick = (e) => {
          if (e.target.dataset.c !== '1') { e.target.dataset.c = '1'; e.target.textContent = '真的要送走它吗？再点一次'; return; }
          PP.removePet(p);
          PP.diary.add(null, `${p.name}去了新的家。`, 'note');
          ui.closePanel(); PP.save.write();
        };
      };
      render();
      const iv = setInterval(() => { if (!document.body.contains(box)) clearInterval(iv); else if (!box.querySelector('.nm input')) render(); }, 3000);
      ui.panel(`${p.name}的档案`, box);
    },

    overview() {
      const box = $(`<div class="census"></div>`);
      const c = PP.wild.census();
      for (const k of Object.keys(PP.SCENES)) {
        const t = PP.wild.censusText(k, c[k]);
        const r = $(`<div class="sc"><button class="small">${esc(PP.SCENES[k].name)}</button><span>${t ? esc(t) : '<i class="muted">现在没人</i>'}</span></div>`);
        r.querySelector('button').onclick = () => { ui.closePanel(); if (PP.scene.inside()) PP.scene.leave(); if (G.save.settings.mode === 'mini') PP.setMode('band'); PP.scene.go(k); };
        box.appendChild(r);
      }
      const mine = PP.mine();
      box.appendChild($(`<p class="muted" style="margin-top:6px">${mine.length ? '我认养的：' + mine.map((p) => esc(p.name) + '（' + esc(p.sp.name) + '）').join('、') : '还没有认养：指着喜欢的动物，点“认养”就能给它取名字。'}</p>`));
      ui.panel('每个地方都有谁', box);
    },

    diaryPanel(only) {
      const keys = Object.keys(G.save.diary).sort();
      let idx = keys.length - 1;
      const box = $(`<div class="diary"><div class="nav"><button class="small prev">‹</button><b class="date"></b><button class="small next">›</button></div><div class="pages"></div></div>`);
      const render = () => {
        const k = keys[idx];
        box.querySelector('.date').textContent = k ? `${k}${k === U.dateKey() ? '（今天）' : ''}` : '还没有日记';
        const pages = box.querySelector('.pages'); pages.innerHTML = '';
        if (!k) return;
        const pets = only ? [only] : G.all;
        let any = false;
        for (const p of pets) {
          const lines = PP.diary.compose(k, p);
          if (!lines) continue;
          any = true;
          pages.appendChild($(`<div class="page"><h4>${esc(p.name)}的日记</h4>${lines.map((l) => `<p>${esc(l)}</p>`).join('')}</div>`));
        }
        const shared = G.save.diary[k].events.filter((e) => !e.pid && (e.kind === 'egg' || e.kind === 'love' || e.kind === 'note'));
        if (!only && shared.length) { any = true; pages.appendChild($(`<div class="page shared"><h4>这一天</h4>${shared.slice(-8).map((e) => `<p>${PP.timeWord(new Date(e.t))}，${esc(e.text)}</p>`).join('')}</div>`)); }
        if (!any) pages.innerHTML = '<p class="muted">这天它们没写什么。</p>';
        box.querySelector('.prev').disabled = idx <= 0;
        box.querySelector('.next').disabled = idx >= keys.length - 1;
      };
      box.querySelector('.prev').onclick = () => { idx = Math.max(0, idx - 1); render(); };
      box.querySelector('.next').onclick = () => { idx = Math.min(keys.length - 1, idx + 1); render(); };
      render();
      ui.panel(only ? `${only.name}的日记` : '日记', box, { wide: true });
    },

    collectionPanel() {
      const box = $(`<div class="collection"><p class="lead">宠物们送给你的东西。它们足够喜欢你的时候，会去屏幕边上找礼物。</p><div class="shelf"></div></div>`);
      const shelf = box.querySelector('.shelf');
      for (const [k, g] of Object.entries(PP.GIFTS)) {
        const n = G.save.collection[k] || 0;
        const c = $(`<div class="slot ${n ? '' : 'empty'}"><canvas width="48" height="48"></canvas><b>${n ? g.name : '？？？'}</b><span>${n ? `${g.desc}${n > 1 ? ` ×${n}` : ''}` : '还没收到'}</span></div>`);
        if (n) { const ctx = c.querySelector('canvas').getContext('2d'); const [w, h] = PP.SPR.itemSize(k); PP.drawItemWithRim(ctx, k, 24 - w * 2, 24 - h * 2, 4); }
        shelf.appendChild(c);
      }
      ui.panel('收藏柜', box, { wide: true });
    },

    eggPanel() {
      const found = G.save.eggs;
      const box = $(`<div class="eggs"><p class="lead">已发现 ${Object.keys(found).length} / ${Object.keys(PP.EGGS).length}</p><div class="list"></div></div>`);
      const list = box.querySelector('.list');
      for (const [k, e] of Object.entries(PP.EGGS)) {
        list.appendChild($(`<div class="egg ${found[k] ? 'on' : ''}"><b>${found[k] ? '★ ' + esc(e.name) : '？？？'}</b><span>${esc(e.hint)}</span></div>`));
      }
      ui.panel('彩蛋图鉴', box, { wide: true });
    },

    /* 统一的设置页：分成几页，所有设置都在这儿（右键菜单里的那些也还在） */
    settings(tab) {
      const s = G.save.settings, R = (id) => PP.menuRun(id);
      const TABS = [['base', '基本'], ['sound', '声音'], ['rem', '提醒'], ['quiet', '勿扰'], ['weather', '天气'], ['fp', '第一人称']];
      let cur = tab || ui._setTab || 'base';
      const box = $('<div class="settings setall"><div class="ecotabs stabs"></div><div class="sbody"></div></div>');
      const opt = (list, v) => list.map(([k, n]) => `<option value="${k}" ${String(k) === String(v) ? 'selected' : ''}>${esc(n)}</option>`).join('');
      const chk = (cls, on, txt) => `<label><input type="checkbox" class="${cls}" ${on ? 'checked' : ''}> ${txt}</label>`;
      const sleepV = s.sleepMode && s.sleepMode.on ? `${s.sleepMode.from}:${s.sleepMode.to}` : 'off';
      const pages = {
        base: () => `<label>宠物大小 <select class="size">${opt(PP.SIZES.map(([v, n, d]) => [v, `${n}（${d}）`]), s.size)}</select></label>
          <label>菜单大小 <select class="ms">${opt(PP.MENU_SCALES || [], s.menuScale || 0.8)}</select></label>
          <label>生活节奏 <select class="pace">${opt([[0.6, '慢（更贴近真实）'], [1, '正常'], [1.6, '快']], s.pace)}</select></label>
          <label>名字牌 <select class="names">${opt([['hover', '鼠标经过时'], ['always', '一直显示']], s.names)}</select></label>
          <label>它们怎么称呼你 <input class="owner" maxlength="6" placeholder="主人" value="${esc(s.ownerName || '')}"></label>
          ${window.petAPI ? '<label><input type="checkbox" class="autostart"> 开机自动启动</label>' : ''}
          <div class="row"><button class="small" data-r="appIcon">换软件图标…</button><button class="small" data-r="about">关于 & 检查更新${PP.APP_VERSION ? '（v' + PP.APP_VERSION + '）' : ''}</button></div>
          <div class="row"><button class="small reset">清空存档…</button></div>`,
        sound: () => `${chk('sound', s.sound, '宠物的声音（很小声的叫声和呼噜）')}${chk('amb', s.ambient, '环境声音（雨声、鸟叫、溪水……）')}
          <label>环境声音量 <select class="avol" ${s.ambient ? '' : 'disabled'}>${opt([[0.25, '很轻'], [0.5, '适中'], [0.8, '大一点']], s.ambientVol != null ? s.ambientVol : 0.5)}</select></label>`,
        rem: () => `<label>喝水提醒 每 <input type="number" class="water" min="0" max="240" step="5" style="width:64px" value="${s.rem.water}"> 分钟（0 = 关）</label>
          <label>站立提醒 每 <input type="number" class="stretch" min="0" max="240" step="5" style="width:64px" value="${s.rem.stretch}"> 分钟（0 = 关）</label>
          <label><input type="checkbox" class="care" ${s.care ? 'checked' : ''}> 久坐提醒 每 <input class="brk" type="number" min="20" max="240" step="10" style="width:56px" value="${s.breakMin}"> 分钟</label>
          <div class="row"><button class="small" data-r="reminders">定时提醒（每天 / 每周）& 番茄钟…</button></div>`,
        quiet: () => `${chk('autoq', s.autoQuiet !== false, '工作时自动安静（打字时不说话、不来找你、声音调小）')}${chk('quiet', s.quiet, '工作模式（不说话、不找你、不乱动，只跟着你的操作动）')}
          <label>睡眠时间 <select class="sleep">${opt([['off', '关闭'], ['22:7', '22:00 – 7:00'], ['23:7', '23:00 – 7:00'], ['0:8', '0:00 – 8:00'], ['12:14', '12:00 – 14:00（午休）']].concat(sleepV !== 'off' && !['22:7', '23:7', '0:8', '12:14'].includes(sleepV) ? [[sleepV, sleepV.replace(':', ':00 – ') + ':00']] : []), sleepV)}</select> <button class="small" data-r="sleepCustom">自定义…</button></label>
          <div class="muted">老板键：连按两下 Esc，马上收成最小。</div>`,
        weather: () => `<label>天气 <select class="weather">${opt([['auto', s.city ? `跟随实时天气（${s.city.name}）` : '按季节模拟']].concat(PP.WEATHER.map(([k, n]) => [k, '一直' + n])), s.weather || 'auto')}</select></label>
          <label>季节 <select class="season">${opt([['auto', '跟随日历和节气'], ['spring', '一直是春天'], ['summer', '一直是夏天'], ['autumn', '一直是秋天'], ['winter', '一直是冬天']], s.seasonFix || 'auto')}</select></label>
          <div class="row"><button class="small" data-r="city">${s.city ? '换城市…（现在：' + esc(s.city.name) + '）' : '设置所在城市（实时天气）…'}</button></div>
          <div class="muted">每个风景有自己的季节：沙漠、丛林一年都热，南极一直是冬天。</div>`,
        fp: () => `<div class="muted">在浮岛里按 F 进第一人称。下面这些在第一人称的 ☰ 菜单里也能改。</div>
          ${chk('fpmouse', s.fpMouse !== false, '动鼠标就转头（关掉的话按住拖动才转）')}${chk('fpinvx', s.fpInvX, '左右反过来')}${chk('fpinvy', s.fpInvY, '上下反过来')}
          ${chk('fpmap', s.fpMap !== false, '显示小地图')}${chk('fpajump', s.fpAutoJump !== false, '自动跳（碰到矮东西自己跳上去）')}${chk('fpfull', s.fpFull, '进去就全屏（游戏里点右上角 ⛶ 切换）')}
          <label>屋里的灯 <select class="lmode">${opt([['auto', '自动（天一暗就开）'], ['time', '按时段开'], ['on', '一直开着'], ['off', '一直关着']], s.lightMode || 'auto')}</select></label>
          ${(s.lightMode || 'auto') === 'time' ? `<label>从 <select class="lfrom">${opt(Array.from({ length: 24 }, (_, h) => [String(h), h + ':00']), String(s.lightFrom != null ? s.lightFrom : 18))}</select> 开到 <select class="lto">${opt(Array.from({ length: 25 }, (_, h) => [String(h), h === 24 ? '24:00' : h + ':00']), String(s.lightTo != null ? s.lightTo : 24))}</select></label>` : ''}
          <div class="muted">每间房门边的墙上有个电灯开关，第一人称里对准它点一下就能开 / 关这间的灯。</div>
          <label>第一人称画质 <select class="fpq">${opt([['fine', '精细'], ['pixel', '像素风']], s.fpQ || 'fine')}</select></label>
          <label>浮岛视图画质 <select class="isleq">${opt([['fine', '精细（按屏幕实际像素画）'], ['pixel', '像素风（一块块的）']], s.islePix === true ? 'pixel' : 'fine')}</select></label>
          <label>视野 <select class="fpfov">${(() => { const v = U.clamp(+s.fpFov || 78, 50, 110), L = [[60, '窄 60°'], [78, '适中 78°'], [90, '宽 90°'], [105, '很宽 105°']]; if (!L.some(([k]) => k === v)) L.push([v, '现在 ' + v + '°']); return opt(L.sort((a, b) => a[0] - b[0]), v); })()}</select></label>`,
      };
      const draw = () => {
        ui._setTab = cur;
        box.querySelector('.stabs').innerHTML = TABS.map(([k, n]) => `<button class="tab ${cur === k ? 'on' : ''}" data-t="${k}">${n}</button>`).join('');
        const b = box.querySelector('.sbody'); b.innerHTML = pages[cur]();
        const q = (c) => b.querySelector(c), on = (c, ev, fn) => { const el = q(c); if (el) el[ev] = fn; };
        const sv = () => PP.save.soon();
        on('.size', 'onchange', (e) => R('size:' + e.target.value)); on('.ms', 'onchange', (e) => R('ms:' + e.target.value));
        on('.pace', 'onchange', (e) => { s.pace = +e.target.value; sv(); }); on('.names', 'onchange', (e) => { s.names = e.target.value; sv(); });
        on('.owner', 'oninput', (e) => { s.ownerName = e.target.value.trim(); sv(); });
        if (q('.autostart') && window.petAPI) { const a = q('.autostart'); window.petAPI.getAutostart().then((v) => (a.checked = v)); a.onchange = (e) => window.petAPI.setAutostart(e.target.checked); }
        on('.reset', 'onclick', (e) => { if (e.target.dataset.c !== '1') { e.target.dataset.c = '1'; e.target.textContent = '会删掉所有宠物和日记，再点一次确认'; return; } PP.save.reset(); });
        on('.sound', 'onchange', (e) => { s.sound = e.target.checked; if (s.sound) PP.audio.unlock(); sv(); });
        on('.amb', 'onchange', (e) => { if (!!s.ambient !== e.target.checked) R('ambient'); sv(); draw(); }); on('.avol', 'onchange', (e) => R('avol:' + e.target.value));
        on('.water', 'onchange', (e) => R('rem:water:' + U.clamp(+e.target.value || 0, 0, 240))); on('.stretch', 'onchange', (e) => R('rem:stretch:' + U.clamp(+e.target.value || 0, 0, 240)));
        on('.care', 'onchange', (e) => { s.care = e.target.checked; sv(); }); on('.brk', 'onchange', (e) => { s.breakMin = U.clamp(+e.target.value || 90, 20, 240); sv(); });
        on('.autoq', 'onchange', (e) => { s.autoQuiet = e.target.checked; sv(); }); on('.quiet', 'onchange', (e) => { s.quiet = e.target.checked; sv(); });
        on('.sleep', 'onchange', (e) => R(e.target.value === 'off' ? 'sleep:off' : 'sleep:' + e.target.value));
        on('.weather', 'onchange', (e) => R('weather:' + e.target.value)); on('.season', 'onchange', (e) => R('season:' + e.target.value));
        on('.fpmouse', 'onchange', (e) => { s.fpMouse = e.target.checked; sv(); }); on('.fpinvx', 'onchange', (e) => { s.fpInvX = e.target.checked; sv(); }); on('.fpinvy', 'onchange', (e) => { s.fpInvY = e.target.checked; sv(); });
        on('.lmode', 'onchange', (e) => { s.lightMode = e.target.value; sv(); draw(); }); on('.lfrom', 'onchange', (e) => { s.lightFrom = +e.target.value; sv(); }); on('.lto', 'onchange', (e) => { s.lightTo = +e.target.value; sv(); });
        on('.fpmap', 'onchange', (e) => { s.fpMap = e.target.checked; sv(); }); on('.fpajump', 'onchange', (e) => { s.fpAutoJump = e.target.checked; sv(); }); on('.fpfull', 'onchange', (e) => { s.fpFull = e.target.checked; sv(); });
        on('.fpq', 'onchange', (e) => { s.fpQ = e.target.value; sv(); }); on('.isleq', 'onchange', (e) => { s.islePix = e.target.value === 'pixel'; sv(); PP.isle && PP.isle.redraw && PP.isle.redraw(); }); on('.fpfov', 'onchange', (e) => { s.fpFov = +e.target.value; sv(); });
        b.querySelectorAll('[data-r]').forEach((x) => (x.onclick = () => R(x.dataset.r)));
      };
      box.querySelector('.stabs').addEventListener('click', (e) => { const t = e.target.closest('[data-t]'); if (t) { cur = t.dataset.t; draw(); } });
      draw();
      ui.panel('设置', box, { wide: true });
    },

    notePanel(p) {
      const box = $(`<div class="settings"><label>便签内容 <input class="t" maxlength="14" placeholder="比如：今天要交周报"></label><div class="row"><button class="primary ok">贴上</button></div></div>`);
      const inp = box.querySelector('.t');
      const done = () => { p.d.note = inp.value.trim(); ui.closePanel(); PP.save.soon(); };
      box.querySelector('.ok').onclick = done; inp.onkeydown = (e) => { if (e.key === 'Enter') done(); };
      ui.panel('贴一张便签', box); setTimeout(() => inp.focus(), 50);
    },

    coatPanel(p) {
      const sp = p.d.species, P = PP.SPR.PAL[sp];
      const presets = Object.keys(P).filter((k) => k !== 'shiny');
      const cu = Object.assign({ base: P[presets[0]].base, stripe: P[presets[0]].dark, belly: P[presets[0]].light, pattern: sp === 'cat' ? 'tabby' : 'solid' }, p.d.custom || {});
      const pats = sp === 'cat' ? '<option value="tabby">虎斑</option><option value="mackerel">狸花（白围兜）</option><option value="tux">奶牛（白胸口）</option><option value="point">重点色（暹罗）</option><option value="solid">纯色</option>' : '<option value="solid">默认</option>';
      const box = $(`<div class="coat-ed"><div class="top"><canvas width="144" height="144"></canvas><div class="right">
        <div>现成花色</div><div class="chips"></div>
        <div style="margin-top:8px">或者照着你家的调一个：</div>
        <label>底色 <input type="color" class="base"></label>
        <label>深色/花纹 <input type="color" class="stripe"></label>
        <label>浅色/肚皮 <input type="color" class="belly"></label>
        <label>样式 <select class="pat">${pats}</select></label>
      </div></div><div class="row"><button class="primary ok">就这样</button></div></div>`);
      const cv = box.querySelector('canvas');
      anims.push(() => { const ctx = cv.getContext('2d'); ctx.clearRect(0, 0, 144, 144); PP.SPR.blit(ctx, PP.SPR.drawPet({ species: sp, pal: p.pal, facing: 1, anim: 'idle', t: G.t, eyes: 'open', look: [Math.sin(G.t * 0.8), Math.cos(G.t * 0.6) * 0.6], mouth: 'w', lop: p.d.lop, jelly: { sy: 1 + Math.sin(G.t * 3) * 0.02, sx: 1, skew: 0, sway: 0 } }), 8, 8, 4); });
      const chips = box.querySelector('.chips');
      chips.innerHTML = presets.map((k) => `<button class="chip ${!p.d.custom && p.d.coat === k ? 'on' : ''}" data-k="${k}">${P[k].name}</button>`).join('');
      chips.querySelectorAll('.chip').forEach((b) => (b.onclick = () => { p.d.coat = b.dataset.k; p.d.custom = null; chips.querySelectorAll('.chip').forEach((x) => x.classList.toggle('on', x === b)); }));
      const q = (s) => box.querySelector(s);
      q('.base').value = cu.base; q('.stripe').value = cu.stripe; q('.belly').value = cu.belly; q('.pat').value = cu.pattern;
      const upd = () => { p.d.custom = { base: q('.base').value, stripe: q('.stripe').value, belly: q('.belly').value, pattern: q('.pat').value }; chips.querySelectorAll('.chip').forEach((x) => x.classList.remove('on')); };
      ['.base', '.stripe', '.belly', '.pat'].forEach((s) => (q(s).oninput = upd));
      q('.ok').onclick = () => { ui.closePanel(); PP.save.soon(); };
      ui.panel(`${p.name}的花色`, box);
    },

    reminders() {
      const s = G.save.settings;
      const box = $(`<div class="settings">
        <label>它怎么叫你 <input class="owner" maxlength="6" placeholder="比如：小王"></label>
        <label>喝水提醒 每 <input type="number" class="water" min="0" max="240" step="5" style="width:64px"> 分钟（0 = 关）</label>
        <label>站立提醒 每 <input type="number" class="stretch" min="0" max="240" step="5" style="width:64px"> 分钟（0 = 关）</label>
        <label>番茄钟 专注 <input type="number" class="pf" min="5" max="120" style="width:56px"> 分钟，休息 <input type="number" class="pb" min="1" max="60" style="width:56px"> 分钟</label>
        <div><b>定时提醒</b>（每天，或者每周固定几天）</div><div class="list"></div>
        <div class="row"><input class="nt" type="time" value="15:00"><input class="nx" maxlength="16" placeholder="提醒内容，比如：周会"><button class="small add">添加</button></div>
        <div class="row weekdays"><span class="muted">重复：</span>${['一', '二', '三', '四', '五', '六', '日'].map((d, i) => `<label class="wd"><input type="checkbox" value="${i + 1}">周${d}</label>`).join('')}<span class="muted">（都不勾 = 每天）</span></div>
        <div class="muted">提醒由“主角”宠物来做（右键宠物 → 设为主角）：喝水时它先跑去喝一口再叫你；站立提醒时它会变大、伸个大懒腰。只在你在电脑前时提醒，番茄钟专注期间不打扰。</div>
      </div>`);
      const q = (c) => box.querySelector(c);
      q('.owner').value = s.ownerName || ''; q('.water').value = s.rem.water; q('.stretch').value = s.rem.stretch; q('.pf').value = s.pomo.focus; q('.pb').value = s.pomo.brk;
      q('.owner').oninput = (e) => { s.ownerName = e.target.value.trim(); PP.save.soon(); };
      q('.water').onchange = (e) => { s.rem.water = U.clamp(+e.target.value || 0, 0, 240); PP.F.lastWater = Date.now(); PP.save.soon(); };
      q('.stretch').onchange = (e) => { s.rem.stretch = U.clamp(+e.target.value || 0, 0, 240); PP.F.lastStretch = Date.now(); PP.save.soon(); };
      q('.pf').onchange = (e) => { s.pomo.focus = U.clamp(+e.target.value || 25, 5, 120); PP.save.soon(); };
      q('.pb').onchange = (e) => { s.pomo.brk = U.clamp(+e.target.value || 5, 1, 60); PP.save.soon(); };
      const renderList = () => {
        const L = q('.list');
        const when = (r) => !r.days || !r.days.length || r.days.length === 7 ? '每天' : r.days.length === 5 && [1, 2, 3, 4, 5].every((d) => r.days.includes(d)) ? '工作日' : '每周' + r.days.slice().sort().map((d) => '一二三四五六日'[d - 1]).join('、');
        L.innerHTML = (s.rem.list || []).map((r, i) => `<div class="row" style="margin:2px 0"><label><input type="checkbox" data-i="${i}" ${r.on ? 'checked' : ''}> <b>${when(r)}</b> ${esc(r.time)} ${esc(r.text)}</label><button class="small del" data-i="${i}">删除</button></div>`).join('') || '<div class="muted">还没有</div>';
        L.querySelectorAll('input[type=checkbox]').forEach((c) => (c.onchange = () => { s.rem.list[+c.dataset.i].on = c.checked; PP.save.soon(); }));
        L.querySelectorAll('.del').forEach((b) => (b.onclick = () => { s.rem.list.splice(+b.dataset.i, 1); renderList(); PP.save.soon(); }));
      };
      renderList();
      q('.add').onclick = () => {
        const t = q('.nt').value, x = q('.nx').value.trim(); if (!t || !x) return;
        const days = [...box.querySelectorAll('.weekdays input:checked')].map((c) => +c.value);
        s.rem.list.push({ time: t, text: x, on: true, days: days.length && days.length < 7 ? days : null });
        q('.nx').value = ''; box.querySelectorAll('.weekdays input').forEach((c) => (c.checked = false)); renderList(); PP.save.soon();
      };
      ui.panel('提醒 & 番茄钟', box, { wide: true });
    },

    // 软件图标：托盘、桌面快捷方式、开始菜单的图标换成喜欢的动物
    appIconPanel() {
      const s = G.save.settings, api = window.petAPI;
      const opts = [];
      // 一种动物只出现一次：认养过的用它自己的花色，没认养过的用默认花色
      for (const k of PP.SPECIES_LIST) {
        const mine = G.all.find((p) => p.d.species === k && !p.d.wild);
        if (mine) { opts.push({ key: 'sp:' + k, label: PP.SPECIES[k].name, species: k, pal: mine.pal, coat: mine.d.shiny ? 'shiny' : mine.d.coat, lop: mine.d.lop }); continue; }
        const P = PP.SPR.PAL[k]; const c = Object.keys(P).find((x) => x !== 'shiny'); opts.push({ key: 'sp:' + k, label: PP.SPECIES[k].name, species: k, pal: P[c], coat: c });
      }
      const draw = (o, size) => PP.iconCanvas(o, size);
      const box = $(`<div class="appicon"><p class="lead">选一只，托盘图标${navigator.platform.startsWith('Win') ? '、桌面和开始菜单的快捷方式' : ''}就会变成它。</p><div class="grid"></div><div class="row"><button class="small reset">恢复默认图标</button></div><p class="muted tip"></p></div>`);
      const grid = box.querySelector('.grid');
      for (const o of opts) {
        const b = $(`<button class="ic ${s.appIcon === o.key ? 'on' : ''}" title="${esc(o.label)}"><span>${esc(o.label)}</span></button>`);
        b.prepend(draw(o, 64));
        b.onclick = async () => {
          s.appIcon = o.key; PP.save.soon();
          grid.querySelectorAll('.ic').forEach((x) => x.classList.toggle('on', x === b));
          if (!api || !api.setAppIcon) { box.querySelector('.tip').textContent = '网页试玩版不能换软件图标，安装桌面版后可以。'; return; }
          const r = await api.setAppIcon({ png: draw(o, 256).toDataURL('image/png') });
          box.querySelector('.tip').textContent = r.ok ? `换好了！${r.shortcuts ? '桌面图标如果没马上变，刷新一下桌面（F5）就好。' : ''}` : '没换成：' + (r.msg || '');
        };
        grid.appendChild(b);
      }
      box.querySelector('.reset').onclick = async () => { s.appIcon = null; PP.save.soon(); grid.querySelectorAll('.ic').forEach((x) => x.classList.remove('on')); if (api && api.setAppIcon) await api.setAppIcon(null); box.querySelector('.tip').textContent = '已恢复默认图标'; };
      ui.panel('软件图标', box, { wide: true });
    },
    dropTreat(x, sprite) { dropTreat(x, sprite); },
    thoughts(p) { thoughts(p); },

    tick() { for (const f of anims) f(); },
  });

  // 画一级菜单；带子菜单的项鼠标移上去就在旁边展开
  function openLevel(items, level, x, y, mode) {
    while (menus.length > level) menus.pop().remove();
    const el = $(`<div class="menu ${level ? 'sub' : ''}"></div>`);
    for (const it of items) {
      if (it === '-') { el.appendChild($('<div class="sep"></div>')); continue; }
      const mark = it.type ? `<i class="ck">${it.checked ? (it.type === 'radio' ? '●' : '✓') : ''}</i>` : '';
      const b = $(`<button ${it.enabled === false ? 'disabled' : ''} class="${it.sub ? 'has-sub' : ''} ${it.type ? 'tick' : ''}">${mark}${esc(it.label)}${it.hint ? `<span>${esc(it.hint)}</span>` : ''}${it.sub ? '<em>▸</em>' : ''}</button>`);
      b.addEventListener('mouseenter', () => {
        if (it.sub && it.enabled !== false) { const r = b.getBoundingClientRect(); openLevel(it.sub, level + 1, r.right - 2, r.top - 4, 'side'); }
        else while (menus.length > level + 1) menus.pop().remove();
      });
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        if (it.sub) { const r = b.getBoundingClientRect(); openLevel(it.sub, level + 1, r.right - 2, r.top - 4, 'side'); return; }
        ui.closeMenu(); if (it.id) PP.menuRun(it.id);
      });
      el.appendChild(b);
    }
    root.appendChild(el);
    menus.push(el);
    const r = el.getBoundingClientRect();
    if (mode === 'side') {
      const left = x + r.width > G.W - 6 ? x - r.width - (menus[level - 1] ? menus[level - 1].getBoundingClientRect().width - 4 : 0) : x;
      el.style.left = U.clamp(left, 6, G.W - r.width - 6) + 'px';
      el.style.top = U.clamp(y, 6, G.H - r.height - 6) + 'px';
    } else {
      el.style.left = U.clamp(x, 6, G.W - r.width - 6) + 'px';
      el.style.top = U.clamp(y - r.height, 6, G.H - r.height - 6) + 'px';
    }
    PP.refreshInteractive();
  }

  function actName(a) {
    return ({ idle: '发呆', wander: '闲逛', explore: '到处闻闻', eat: '吃饭', drink: '喝水', toilet: '上厕所', sleep: '睡觉', play: '自己玩', cursor_play: '和你玩', seek_user: '想你了', social: '和朋友玩', with: '和朋友玩', alone: '独处', groom: '理毛', bug: '追蝴蝶', ball: '玩球', treat: '吃零食', gift: '找礼物', special: '玩耍', dirty: '嫌弃便便', stash: '藏粮食', knock: '干坏事', petted: '被摸摸', poked: '被戳了', trick: '表演', greet: '迎接你', knead: '陪你打字', kneadSolo: '踩奶', hunt: '狩猎中', agentThink: '陪 AI 一起想', agentDone: '庆祝', rollPaper: '扒卷纸', bigStretch: '伸大懒腰', remindDrink: '提醒你喝水', remind: '提醒你', peekIdle: '偷看', handNap: '在你手心睡觉', lateNight: '催你睡觉', breakCare: '提醒你休息', dance: '跳舞', howl: '对月亮嚎叫', lookUp: '看天上', zoomies: '跑酷', landing: '落地', holiday_food: '过节', follow: '跟着走', peck: '啄地', soak: '泡水', root: '用鼻子拱地', forage: '到处嗅嗅', curl: '缩成刺球', emerge: '从门里出来', enterDoor: '回家', agentWait: '等你确认' })[a] || (a ? '忙' : '发呆');
  }

  function thoughts(p) {
    const n = p.n;
    const lows = Object.entries(n).filter(([k, v]) => v < 35).map(([k]) => k);
    const map = { hunger: 'bowl', thirst: 'drop', bladder: 'poop', energy: 'zzz', fun: 'ball', social: 'heart', battery: 'cloud' };
    if (p.sleeping && p.d.memories.length) { const m = U.pick(p.d.memories); p.think(m, 3, '做梦中…'); PP.events.found('dream'); return; }
    if (lows.length) p.think(map[U.pick(lows)], 3);
    else { p._forceSay = true; PP.events.musing(p); p._forceSay = false; }
  }

  function dropTreat(x, sprite) {
    PP.addItem({ type: 'treat', x: U.clamp(x, 30, G.W - 30), y: G.ground - 220, data: { sprite } });
  }
  function throwBall(x, y) {
    const old = PP.findItem('ball'); if (old) old.dead = true;
    PP.addItem({ type: 'ball', x: U.clamp(x, 30, G.W - 30), y, vx: U.rand(-300, 300), vy: -200 });
  }
  PP.throwBall = throwBall;

  function drawPaw(cv) {
    const ctx = cv.getContext('2d');
    const rows = ['.kk...kk.', '.kk...kk.', '.........', 'kk.kkk.kk', '..kkkkk..', '..kkkkk..', '...kkk...'];
    ctx.fillStyle = '#111';
    rows.forEach((r, j) => [...r].forEach((c, i) => { if (c === 'k') ctx.fillRect(i * 1.5 + 0.2, j * 1.6, 1.5, 1.6); }));
  }

  // ---------- 声音（WebAudio 合成，默认关闭） ----------
  let ac = null;
  PP.audio = {
    instrument(){
      if(!G.save.settings.sound||G.save.settings.quiet||PP.sleepTime?.())return null;
      PP.audio.unlock();
      if(ac?.state==='suspended')ac.resume().catch(()=>{});
      return ac;
    },
    coffee(verb,ms,iced=false){
      PP.coffeeSound?.stop();
      const ctx=PP.audio.instrument();
      if(ctx)PP.coffeeSound?.play(ctx,verb,ms,iced);
    },
    unlock() { if (!ac) try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { } },
    chirp(p) {
      if (PP.sleepTime && PP.sleepTime()) return;
      if (!G.save.settings.sound) return;
      PP.audio.unlock(); if (!ac) return;
      const o = ac.createOscillator(), g = ac.createGain();
      const f0 = p.sp.pitch * U.rand(0.9, 1.1);
      o.type = 'triangle'; o.frequency.setValueAtTime(f0, ac.currentTime);
      o.frequency.exponentialRampToValueAtTime(f0 * U.rand(1.15, 1.5), ac.currentTime + 0.08);
      o.frequency.exponentialRampToValueAtTime(f0 * 0.8, ac.currentTime + 0.22);
      g.gain.setValueAtTime(0.0001, ac.currentTime); g.gain.exponentialRampToValueAtTime(0.05, ac.currentTime + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + 0.25);
      o.connect(g).connect(ac.destination); o.start(); o.stop(ac.currentTime + 0.3);
    },
    meow(p, sad) {
      if (PP.sleepTime && PP.sleepTime()) return;
      if (!G.save.settings.sound) return;
      PP.audio.unlock(); if (!ac) return;
      // 合成一声“喵”：音高先升后降，加一点颤音
      const t0 = ac.currentTime, o = ac.createOscillator(), g = ac.createGain(), f = ac.createBiquadFilter();
      const base = sad ? 520 : 640 + Math.random() * 80;
      o.type = 'triangle'; f.type = 'lowpass'; f.frequency.value = 2200; f.Q.value = 0.7; // 不用锯齿波，避免“滋滋”电流感
      o.frequency.setValueAtTime(base * 0.8, t0);
      o.frequency.linearRampToValueAtTime(base * 1.35, t0 + 0.12);
      o.frequency.linearRampToValueAtTime(base * (sad ? 0.7 : 0.95), t0 + 0.45);
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.06, t0 + 0.05); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.5);
      o.connect(f).connect(g).connect(ac.destination); o.start(t0); o.stop(t0 + 0.55);
    },
    purr() { /* 已移除：低频锯齿波听起来像电流声 */ },
    pour() {
      if (!G.save.settings.sound) return;
      PP.audio.unlock(); if (!ac) return;
      for (let i = 0; i < 5; i++) {
        const o = ac.createOscillator(), g = ac.createGain();
        o.type = 'sine'; o.frequency.value = U.rand(700, 1100);
        const t = ac.currentTime + i * 0.05;
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.02, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
        o.connect(g).connect(ac.destination); o.start(t); o.stop(t + 0.07);
      }
    },
  };

  // 软件图标：圆角方块底色（取这只动物的毛色，调浅）+ 半身像从底边探出来，铺满整个图标
  (function () {
    const PP = window.PP;
    const hex = (c) => { const n = parseInt(c.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
    const mixc = (a, b, t) => { const A = hex(a), B = hex(b); return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(',')})`; };
    PP.iconCanvas = function (o, size) {
      const buf = PP.SPR.drawPet({ species: o.species, pal: o.pal, coatKey: o.coat, facing: 1, anim: 'idle', t: 0, eyes: 'open', look: [0, 0], mouth: 'w', lop: o.lop, portrait: true });
      const tmp = document.createElement('canvas'); tmp.width = buf.w; tmp.height = buf.h; const tc = tmp.getContext('2d'); tc.imageSmoothingEnabled = false;
      PP.SPR.blit(tc, buf, (buf.tx || 0), (buf.ty || 0), buf.res || 1);
      const W = tmp.width, H = tmp.height, img = tc.getImageData(0, 0, W, H), d = img.data;
      // 去掉贴纸似的白边：最外圈的白色像素删掉，只留动物本身和深色轮廓
      const A = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? 0 : d[(y * W + x) * 4 + 3]);
      const kill = [];
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const k = (y * W + x) * 4; if (d[k + 3] && d[k] > 235 && d[k + 1] > 235 && d[k + 2] > 235 && (!A(x - 1, y) || !A(x + 1, y) || !A(x, y - 1) || !A(x, y + 1))) kill.push(k); }
      for (const k of kill) d[k + 3] = 0;
      tc.putImageData(img, 0, 0);
      let x0 = W, y0 = H, x1 = 0, y1 = 0;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (d[(y * W + x) * 4 + 3] > 20) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
      const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
      // 只要头（再带一点肩膀），脸尽量大，透明底、没有框
      // 正脸头像的头大约到第 20 行（再往下是身子和爪子）
      const ch = Math.max(8, Math.min(bh, Math.round(20.5 + (buf.ty || 0) - y0)));
      // 像素更细：用 Scale2x 放大两次（每个大像素变成 4×4 小像素，斜边和圆角会变圆滑，但仍是像素风）
      let src = document.createElement('canvas'); src.width = bw; src.height = ch; src.getContext('2d').drawImage(tmp, x0, y0, bw, ch, 0, 0, bw, ch);
      const s2x = (cnv) => {
        const w = cnv.width, h = cnv.height, a = cnv.getContext('2d').getImageData(0, 0, w, h).data;
        const o = document.createElement('canvas'); o.width = w * 2; o.height = h * 2; const oc = o.getContext('2d'), od = oc.createImageData(w * 2, h * 2), D = od.data;
        const px = (x, y) => { x = Math.max(0, Math.min(w - 1, x)); y = Math.max(0, Math.min(h - 1, y)); return (y * w + x) * 4; };
        const eq = (i, j) => a[i] === a[j] && a[i + 1] === a[j + 1] && a[i + 2] === a[j + 2] && a[i + 3] === a[j + 3];
        const put = (x, y, i) => { const k = (y * w * 2 + x) * 4; D[k] = a[i]; D[k + 1] = a[i + 1]; D[k + 2] = a[i + 2]; D[k + 3] = a[i + 3]; };
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
          const P = px(x, y), A = px(x, y - 1), B = px(x + 1, y), C = px(x - 1, y), Dd = px(x, y + 1);
          let e0 = P, e1 = P, e2 = P, e3 = P;
          if (!eq(A, Dd) && !eq(C, B)) { if (eq(A, C)) e0 = A; if (eq(A, B)) e1 = B; if (eq(Dd, C)) e2 = C; if (eq(Dd, B)) e3 = B; }
          put(2 * x, 2 * y, e0); put(2 * x + 1, 2 * y, e1); put(2 * x, 2 * y + 1, e2); put(2 * x + 1, 2 * y + 1, e3);
        }
        oc.putImageData(od, 0, 0); return o;
      };
      let f = 1; if (size >= 64) { src = s2x(s2x(src)); f = 4; }
      const cv = document.createElement('canvas'); cv.width = cv.height = size;
      const c = cv.getContext('2d'); c.imageSmoothingEnabled = false;
      const sc = size * (size >= 64 ? 0.94 : 1) / Math.max(bw * f, ch * f);
      const w = bw * f * sc, h = ch * f * sc;
      c.drawImage(src, 0, 0, bw * f, ch * f, Math.round((size - w) / 2), Math.round((size - h) / 2), Math.round(w), Math.round(h));
      return cv;
    };
  })();
})();
