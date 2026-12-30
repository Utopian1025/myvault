// 启动 & 主循环
(function () {
  const PP = (window.PP = window.PP || {});
  const U = PP.U, G = PP.G;
  const api = window.petAPI;
  let cv, ctx;

  function resize() {
    G.W = window.innerWidth; G.H = window.innerHeight;
    const dpr = window.devicePixelRatio || 1;
    cv.width = Math.round(G.W * dpr); cv.height = Math.round(G.H * dpr);
    cv.style.width = G.W + 'px'; cv.style.height = G.H + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = false;
    const bar = document.body.classList.contains('web') ? 44 : 2;
    G.ground = G.bar ? G.H - Math.max(2, Math.round(G.bar.h * 0.1)) : G.H - bar; G._g0 = G.H - bar;
    if (G.isle && PP.isle) { PP.isle.layout(); G.ground = PP.isle.groundY(); }
    for (const p of G.pets) { p.x = U.clamp(p.x, 20, G.W - 20); if (!p.airborne && !p.held) p.y = p.floor; }
    for (const it of G.items) { const edge=it.inset(); it.x = U.clamp(it.x, edge, G.W - edge); if (!it.held) it.y = Math.min(it.y, G.ground); }
  }

  function defaultItems() {
    const R = G.W;
    PP.addItem({ type: 'bed', x: R - 330 });
    PP.addItem({ type: 'food', x: R - 230, level: 1 });
    PP.addItem({ type: 'water', x: R - 180, level: 1 });
    PP.addItem({ type: 'litter', x: R - 90, data: { dirty: 0 } });
  }

  async function boot() {
    try { await boot0(); }
    catch (e) {
      // 启动到一半出错：记下来，但画面和按钮照样跑起来，不留一块空白
      oops(e, 'boot');
      try { if (!PP.started) { PP.started = true; PP.syncPets && PP.syncPets(); loop(); } } catch (x) { oops(x, 'boot2'); }
    }
  }
  async function boot0() {
    if (!api) document.body.classList.add('web');
    cv = document.getElementById('stage'); ctx = cv.getContext('2d');
    resize();
    window.addEventListener('resize', resize);
    const had = await PP.save.load();
    const s = G.save;
    if (s.items && s.items.length) s.items.filter((o) => !['food', 'water', 'bed', 'litter', 'poop', 'cup'].includes(o.type)).forEach((o) => PP.addItem(o));
    G.all = (s.pets || []).filter((d) => PP.SPECIES[d.species]).map((d) => new PP.Pet(d));
    for (const p of G.all) { p.y = G.ground; if (p.d.lane != null) p.lane = p.d.lane; p.d.hidden = false; p.d.calm = false; p.d.headOnly = false; }
    if(!had)PP.JOURNEY.seed();
    // 过去的“展开”存档也从主角接着走，保留原有选择过的控制方式和镜头。
    if(s.settings.isle&&s.settings.mode==='mini'&&!s.settings.taskbar&&s.settings.journeyOpen==null)
      s.settings.journeyOpen=true;
    G.save.settings.headOnly = false;
    G.save.settings.allAway = false; // 每次打开大家都在（以前“都回电脑里”会被记住，下次打开就一只都看不见）
    // 在场景预热、手记和离线照料之前，整个世界先走到同一刻。
    safe(() => PP.worldTime.resume(), 'world.load');
    // 入住时就备好材料，打开咖啡角只查看库存，已领过的存档不再发放。
    safe(() => PP.COFFEE?.greet(), 'coffee.starter');
    safe(() => PP.wild.populate(), 'wild');
    safe(() => PP.eco && PP.eco.init(), 'eco.init');
    PP.syncPets();
    if(s.settings.mode==='mini'&&s.settings.isle&&!s.settings.taskbar)
      await PP.PET3DM?.startWarm?.(PP.mainPet?.(),s.settings.dest||null);
    PP.ui.init();
    PP.modes.init();
    safe(() => PP.update && PP.update.init(), 'update.init');
    PP.bindInput();
    let away = 0; safe(() => { away = PP.save.catchUp(); }, 'catchUp');
    PP.started = true;
    // 只预备初次进入所用的场景材质。用户一直留在桌面时，不编译完整三维程序。
    if(s.settings.mode!=='mini'||s.settings.isle) safe(()=>PP.g3?.primeWorld?.(),'world.prepare');
    // 打开时：极简模式下主角从小门里走出来；场景里大家本来就在各自的地方过日子
    if (s.settings.mode === 'mini') {
      // 存档就在浮岛时先恢复岛内站位，不让主角先在桌面走一次门，再由定时检查打断。
      safe(()=>PP.isle?.sync(),'isle.resume');
      if(!G.isle)G.pets.forEach((p,i)=>PP.petEmerge(p,p.x,300+i*650));
    }
    else PP.eco && PP.eco.onView(PP.scene.view());
    const emergeT = 300 + G.pets.length * 650 + 2600;
    // 第一次玩：场景稍微放大一点（原来缩在右下角很小），再给一张引导卡片
    if (!PP.mine().length && !s.flags.welcomed) { s.flags.welcomed = 1; if (!s.settings.sceneZ) s.settings.sceneZ = 1.35; PP.onboard ? PP.onboard.start() : setTimeout(() => PP.ui.toast('这里住满了野生动物：指着喜欢的那只，点“认养”就能给它取名字', 'egg'), 1200); }
    else if (PP.onboard && !PP.mine().length) PP.onboard.start()
    else if (away > 5 * 60000) {
      // 然后发现你回来了
      G.user.lastActive = Date.now() - away;
      setTimeout(() => { G.mouse.onScreen = true; PP.events.onUserReturn(away); G.user.lastActive = Date.now(); }, emergeT);
    }
    G.user.activeSince = Date.now();
    // 按下一分钟调度，设备休眠或窗口降频后按实际时间接着算。
    const pulse = () => {
      safe(() => PP.worldTime.advance(), 'world.minute');
      setTimeout(pulse, 60000 - Date.now() % 60000);
    };
    setTimeout(pulse, 60000 - Date.now() % 60000);
    const wake = () => safe(() => PP.worldTime.resume(), 'world.resume');
    window.addEventListener('focus', wake);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(); });
    setInterval(() => PP.events.tick(), 5000);
    setInterval(() => PP.F.second(), 1000);
    setInterval(() => PP.save.write(), 20000);
    window.addEventListener('beforeunload', () => {
      safe(() => PP.worldTime.flush(), 'world.exit');
      PP.save.write();
    });
    PP.events.tick();
    setInterval(() => { try { guard(); } catch (e) { oops(e, 'guard'); } }, 1000);
    if (api && api.onRescue) api.onRescue((force) => { try { rescue(force); } catch (e) { oops(e, 'rescue'); } });
    // 给已就绪的伙伴网格一次回填机会，加载慢或不支持 Worker 仍然直接进世界。
    if(G.isle){
      if(s.settings.journeyOpen)safe(()=>PP.JOURNEY.enter(true),'world.reopen');
      else if(PP.firstWalk?.active())safe(PP.firstWalk.resume,'walk.resume');
      else safe(()=>PP.isle?.primeView?.(),'isle.prime');
      if(PP.PET3DM?.warm)await new Promise(resolve=>setTimeout(resolve,0));
    }
    loop();
  }

  // ---------- 看门狗：任何情况下主角都不能“凭空消失” ----------
  // 每秒查一遍：坐标坏了 / 跑出屏幕 / 卡在门里 / 极简模式下主角没在画面上（又不是你让它走的）→ 自动纠正，并写进日志
  const LOG = (m) => { try { console.warn('[guard]', m); api && api.log && api.log('[guard] ' + m); } catch (e) {} };
  PP.log = LOG;
  let missing = 0;
  function guard() {
    if (!G.save || !PP.started) return;
    if (cv && (Math.abs(window.innerWidth - G.W) > 1 || Math.abs(window.innerHeight - G.H) > 1)) { LOG(`画布尺寸不对 ${G.W}x${G.H} → ${window.innerWidth}x${window.innerHeight}`); resize(); }
    for (const p of G.pets) {
      if (p.held) continue;
      const bad = !Number.isFinite(p.x) || !Number.isFinite(p.y);
      // 纵谷与远岛的桌面投影应当可以在屏幕外。喂食和执行任务时仍是同一位主角。
      const inWorld=G.isle&&PP.fpOwns?.(p);
      if(inWorld&&!bad)continue;
      if (bad || p.x < -60 || p.x > G.W + 60 || p.y < -300 || p.y > G.H + 80) {
        LOG(`${p.name} 位置异常 (${p.x}, ${p.y})，拉回来`);
        if (!inWorld) {
          p.interrupt(true); p.airborne = false; p.target = null;
        }
        p.x = U.clamp(Number.isFinite(p.x) ? p.x : G.W * 0.7, 40, G.W - 40); p.y = p.floor != null && Number.isFinite(p.floor) ? p.floor : G.ground;
        if (!Number.isFinite(p.y)) p.y = G.H - 2;
      }
    }
    const s = G.save.settings, m = PP.mainPet && PP.mainPet();
    // 极简：主角应该在；不在的正当理由只有：出门探险、被你选成不显示、你让大家都回电脑里、被你拎着
    if (s.mode === 'mini' && m && !s.allAway && !m.d.trip && !m.d.hidden && !m.held && (!G.pets.includes(m) || m.outing)) {
      if (++missing >= 4) {
        missing = 0; LOG(`极简模式主角 ${m.name} 不在画面上（inDoor=${!!m.inDoor} outing=${!!m.outing} inHome=${!!m.d.inHome}），叫回来`);
        m.outing = null; m.d.inHome = false; PP.syncPets();
        if (G.pets.includes(m)) PP.petEmerge(m, U.clamp(m.x, 60, G.W - 60));
      }
    } else missing = 0;
  }
  // 托盘“看不见宠物？点这里找回” / 又双击了一次图标 / 睡眠唤醒（force=0：只做检查）
  function rescue(force) {
    resize();
    if (!force) { guard(); return; }
    const s = G.save.settings;
    LOG('找回宠物：mode=' + s.mode + ' allAway=' + !!s.allAway + ' pets=' + G.pets.map((p) => p.name + '@' + Math.round(p.x) + ',' + Math.round(p.y)).join(' '));
    s.allAway = false;
    document.querySelectorAll('.panel').forEach((e) => e.style.removeProperty('display'));
    PP.summonMain && PP.summonMain();
    PP.refreshInteractive && PP.refreshInteractive();
    PP.ui.toast('在这儿呢～');
  }

  // 30fps 足够像素风，也更省电
  let last = performance.now(), acc = 0, lastBeat = 0;
  const STEP = 1 / 30;
  let displayTimer=0,recentRAF=-Infinity;
  // 刷新偶尔迟到时只补一帧。合成队列仍在消化旧画面，紧接着再交一帧容易卡住。
  // 两段等待都从最后一次真实刷新开始。还没收到过刷新时，沿用启动时钟。
  // 轻负荷时继续跟随高刷屏。若一张画面已用去近一半的 60 Hz 帧预算，
  // 当次展开或收拢留出合成时间，避免玻璃和方窗连续交图把透明窗口的队列堵住。
  // 只记在这段行程里，折返沿用，结束即丢弃。正常游玩和桌宠不受影响。
  // 连续丢失约三个游戏节拍才补画，避免透明窗口正在缩放时把队列塞满。
  const bridgeSilence=108,bridgeResume=370;
  let bridgeDelay=bridgeSilence;
  // 桌面版恢复上次的水晶球后，第一条刷新信号可能还没送到。先接好通知，切换时才开时钟。
  if(typeof api?.beat==='function')PP.bridgeFrames=bridgeFrames;
  // 有些 Windows 透明窗口在鼠标不动时会暂停投递刷新信号，此时普通时钟仍然准时。
  // 只有两种取景之间才启用后备节拍。沿用上次真正绘制的时间，每一刻最多推进一次。
  function bridgeFrames(enable){
    if(displayTimer)clearTimeout(displayTimer);
    displayTimer=0;
    if(enable)displayTimer=setTimeout(rescueFrame,34);
  }
  function rescueFrame(){
    displayTimer=0;
    if(!PP.WORLD_WINDOW?.transition?.())return;
    const now=performance.now();
    if(now-recentRAF>=bridgeDelay&&now-last>=31.5){
      bridgeDelay=bridgeResume;
      tickFrame(now);
    }
    if(!displayTimer&&PP.WORLD_WINDOW?.transition?.()){
      const at=performance.now();
      displayTimer=setTimeout(rescueFrame,Math.max(6,bridgeDelay-(at-recentRAF),33.34-(at-last)));
    }
  }
  function loop(stamp){
    requestAnimationFrame(loop);
    // 网页等浏览器真正开始刷新再接管，保留手动逐帧预览。首帧前已动身时从当前位置接上。
    if(stamp!=null&&!PP.bridgeFrames){
      PP.bridgeFrames=bridgeFrames;
      if(PP.WORLD_WINDOW?.transition?.())bridgeFrames(true);
    }
    const now=performance.now();
    if(stamp!=null){
      recentRAF=now;
      // 哪怕这次与上一帧太近而跳过绘制，也要重新计时，以免刚恢复一次又断流。
      if(bridgeDelay!==bridgeSilence){
        bridgeDelay=bridgeSilence;
        if(displayTimer){
          clearTimeout(displayTimer);
          displayTimer=setTimeout(rescueFrame,bridgeSilence);
        }
      }
    }
    const travel=PP.WORLD_WINDOW?.transition?.();
    if(travel&&now-last<(travel.paced?23:13))return;
    tickFrame(now);
    if(travel&&!travel.paced&&performance.now()-now>=7)travel.paced=true;
  }
  function tickFrame(now){
    acc += Math.min(0.25, (now - last) / 1000); last = now;
    if (api && api.beat && now - lastBeat > 2000) { lastBeat = now; api.beat(); } // 报平安：主进程 15 秒收不到就重新载入页面
    // 保留显示器刷新和游戏节拍的余数，避免 60Hz 下两帧、三帧交替。
    // 499.5 ms 等恰好落在容差边缘的帧，减去既往步长后可能低几个浮点末位。
    const steps = Math.floor((acc + 0.0005 + 1e-10) / STEP);
    if (steps < 1) {
      // 遛宠和经济仍按 30Hz 推进，玻璃行程期间跟随显示刷新。fpTick 自行累计实际帧间隔。
      if(PP.WORLD_WINDOW?.transition?.())safe(render,'world travel');
      return;
    }
    const elapsed = steps * STEP;
    acc -= elapsed;
    const dt = Math.min(elapsed, 0.1);
    try { update(dt); } catch (e) { oops(e, 'update'); }
    try { render(); } catch (e) { oops(e, 'render'); }
    if(PP.WORLD_WINDOW?.spherical()||PP.WORLD_WINDOW?.transition?.())return;
    if(PP.GUIDE?.inField())safe(PP.GUIDE.tick,'guide');
    if(PP.firstWalk?.active())safe(PP.firstWalk.tick,'walk');
    else if(PP.onboard.active())safe(PP.onboard.tick,'invitation');
  }
  // 某一处出错不能让整个画面停掉：记下来、提示一次、接着跑
  const seen = {};
  function oops(e, where) {
    const msg = where + ': ' + ((e && e.message) || e), k = msg.slice(0, 80);
    seen[k] = (seen[k] || 0) + 1;
    if (seen[k] > 1) return;
    console.error(where, e);
    try { api && api.log && api.log(msg + ' | ' + String((e && e.stack) || '').split('\n').slice(1, 5).join(' | ')); } catch (x) {}
    try { const f = G.save.flags; f.errs = (f.errs || []).slice(-9); f.errs.push({ t: Date.now(), m: msg, s: String((e && e.stack) || '').split('\n').slice(1, 4).join(' | ').slice(0, 300) }); } catch (x) {}
    try { PP.ui.toast('遇到一个小故障，已自动跳过（' + msg.slice(0, 60) + '）', 'system'); } catch (x) {}
  }
  PP.oops = oops;
  window.addEventListener('error', (e) => oops(e.error || e.message, 'window'));
  window.addEventListener('unhandledrejection', (e) => oops(e.reason, 'promise'));
  const safe = (fn, where) => { try { fn(); } catch (e) { oops(e, where); } };

  function update(dt) {
    G.t += dt;
    for (const p of G.pets) safe(() => p.update(dt), 'pet');
    if (G.bar && PP.barZone) { const [a, b] = PP.barZone(); for (const p of G.pets) if (!p.held && (p.x < a - 6 || p.x > b + 6)) { p.x = U.clamp(p.x, a, b); p.target = U.clamp(p.target != null ? p.target : p.x, a, b); } }
    // 竖着的小场景：大家只在那一块地上活动
    const vz = !G.bar && !G.isle && PP.scene && PP.scene.vzone && PP.scene.vzone();
    if (vz) {
      G.ground = PP.scene.vground() || G._g0 || G.ground;
      for (const p of G.pets) if (!p.held && !p.airborne && !p.edgePeek && !p.inDoor && (p.x < vz[0] - 6 || p.x > vz[1] + 6)) {
        // 只放行当前场景已验证的入水、泳道和返岸范围。
        const w=p.swimLane;
        if (w && p.action==='eco' && (p.surf?.swimming || p.transit) && w.scene===PP.scene.view() &&
          p.x>=Math.max(0,Math.min(w.bank,w.left)-1) && p.x<=Math.min(G.W,Math.max(w.bank,w.right)+1)) continue;
        p.x = U.clamp(p.x, vz[0], vz[1]); if (p.target != null) p.target = U.clamp(p.target, vz[0], vz[1]);
      }
      for (const it of G.items) if (!it.held && PP.itemShown(it) && (it.x < vz[0] || it.x > vz[1])) it.x = U.clamp(it.x, vz[0], vz[1]);
    } else if (!G.bar && !G.isle && G._g0) G.ground = G._g0;
    separate();
    for (const it of G.items) if (PP.itemHere(it)) it.update(dt);
    safe(() => PP.eco && PP.eco.tick(dt), 'eco');
    G.items = G.items.filter((i) => !i.dead);
    PP.world.updateParticles(dt);
    PP.doorsUpdate(dt);
    safe(() => PP.scene.update(dt), 'scene');
    PP.world.updateAmbient(dt);
    PP.interactTick(dt);
    PP.F.tick(dt);
    PP.typingTick();
    for (const it of G.items) if (it.data && it.data.wobble > 0) it.data.wobble -= dt;
  }

  // 别叠在一起（伙伴、挤着睡的除外）
  function separate() {
    const S = G.S;
    for (let i = 0; i < G.pets.length; i++) for (let j = i + 1; j < G.pets.length; j++) {
      const a = G.pets[i], b = G.pets[j];
      if (a.outing || b.outing || a.held || b.held || a.airborne || b.airborne || a.partner === b || a.sleeping || b.sleeping) continue;
      if (a.target != null || b.target != null || a.transit || b.transit || a.surf || b.surf || Math.abs(a.y - b.y) > 8 * S) continue; // 前后排错开的不用挤
      const dx = b.x - a.x;
      if (Math.abs(dx) < 12 * S) { const push = (12 * S - Math.abs(dx)) * 0.05 * (dx >= 0 ? 1 : -1); a.x -= push; b.x += push; }
    }
  }

  function render() {
    // isContextLost 可能比事件早数帧变成 true，清屏后再截取只剩恢复提示。
    if (G.isle && PP.g3?.lost?.()) PP.isle?.holdLastFrame?.();
    ctx.clearRect(0, 0, G.W, G.H);
    if((PP.WORLD_WINDOW?.spherical()||PP.WORLD_WINDOW?.transition?.())&&PP.isle.fpOn()){
      safe(()=>PP.isle.renderBack(ctx),'crystal');
      PP.ui.tick();
      return;
    }
    safe(() => PP.scene.render(ctx), 'scene.render');
    const order = { bed: 0, litter: 1, food: 2, water: 2 };
    const items = G.items.filter((i) => PP.itemShown(i)).sort((a, b) => (order[a.type] ?? 5) - (order[b.type] ?? 5) || a.y - b.y);
    for (const it of items) if ((order[it.type] ?? 5) < 5) it.render(ctx);
    PP.doorsRenderBack(ctx);
    for (const it of items) if ((order[it.type] ?? 5) >= 5 && !it.held) it.render(ctx);
    // 远的先画、近的后画（场景里有前后排）；被拎着的最后画
    const pets = G.pets.filter(p=>!PP.ui.atPortrait(p)).sort((a, b) => (a.held ? 1 : 0) - (b.held ? 1 : 0) || (a.airborne ? 0 : a.y) - (b.airborne ? 0 : b.y));
    if (G.isle && PP.isle) safe(() => PP.isle.renderBack(ctx), 'isle');
    if (G.bar && PP.barDecor) PP.barDecor(ctx);
    // 任务栏视图：鼠标在任务栏上时动物变淡，不挡你看图标（停在某只身上一会儿它才会亮起来接住点击）
    const fade = G.bar && G.mouse.onScreen && G.mouse.y > G.H - G.bar.h && !G.barDwell;
    if (fade) ctx.globalAlpha = 0.4;
    for (const p of pets) safe(() => p.render(ctx), 'pet.render');
    if (fade) ctx.globalAlpha = 1;
    PP.F.render(ctx);
    for (const it of items) if (it.held) it.render(ctx);
    PP.world.renderAmbient(ctx);
    PP.world.renderParticles(ctx);
    PP.scene.renderFront(ctx);
    if (G.isle && PP.isle) safe(() => PP.isle.renderFront(ctx), 'isle.front');
    for (const p of pets) p.renderOverlay(ctx);
    PP.ui.tick();
  }

  PP.debug = { update, render };
  window.addEventListener('DOMContentLoaded', boot);
})();
