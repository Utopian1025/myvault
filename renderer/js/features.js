// 桌面猫的功能：追鼠标、摸头呼噜、打字拍键盘/过热、滚动扒卷纸、伸懒腰/喝水提醒、
// 自定义提醒、番茄钟、头顶便签、看视频时躲角落偷看
(function () {
  const PP = (window.PP = window.PP || {});
  const U = PP.U, G = PP.G, A = PP.ACTIONS;

  // 动效只保留正在显示的一个字形，桌面全局输入始终只提供节拍。
  let cap = null, expiry;
  function clearCap() { cap = null; clearTimeout(expiry); }
  window.addEventListener('blur', clearCap);
  document.addEventListener('visibilitychange', clearCap);
  document.addEventListener('focusin', clearCap);
  function tap(p, now, letter) {
    const prev = p.lastBeat;
    p.keyBeat(now);
    if (G.isle) return;
    if (prev === p.lastBeat) return;
    clearCap();
    cap = { pet: p, letter, born: performance.now(), dir: p.leftBeat ? -1 : 1 };
    expiry = setTimeout(clearCap, 440);
  }
  function renderKey(ctx, p, S) {
    if (!cap) return;
    const t = (performance.now() - cap.born) / 420;
    if (!p || cap.pet !== p || p.anim !== 'type' || p.inDoor || p.outing || p.inDen || p.isleHide || G.isle || t >= 1) {
      clearCap(); return;
    }
    // 从键盘侧端向外抛物，先弹起、再轻落。键帽固定在脸的外侧。
    const u = Math.min(1, t * 3.4), spring = 1 + (u-1)**2 * (3*(u-1) + 2);
    const size = Math.max(14, Math.round(9*S)), r = Math.round(size * (.34 + .16 * spring));
    let dir = cap.dir;
    const dist = (12 + 6 * (1-(1-t)**3)) * S + r;
    if (p.x + dir*dist < r+2 || p.x + dir*dist > G.W-r-2) dir = -dir;
    const x = Math.round(U.clamp(p.x + dir*dist, r+2, G.W-r-2));
    const y = Math.round(p.y - 4*S - r - S*13*(2.65*t-1.85*t*t));
    const dark = '#553d43', shade = cap.dir < 0 ? '#e5a25a' : '#74bfb3';
    ctx.save();
    ctx.globalAlpha *= Math.min(1, (1-t)*3);
    ctx.translate(x,y);
    ctx.fillStyle = dark;
    ctx.fillRect(-r+1,-r,2*r-2,2*r+2); ctx.fillRect(-r,-r+1,2*r,2*r);
    ctx.fillStyle = shade; ctx.fillRect(-r+1,-r+1,2*r-2,2*r);
    ctx.fillStyle = '#fff6dc'; ctx.fillRect(-r+1,-r+1,2*r-2,2*r-3);
    if (cap.letter) {
      ctx.fillStyle = dark; ctx.textAlign='center'; ctx.textBaseline='middle';
      ctx.font = 'bold '+Math.floor(1.45*r)+'px monospace';
      ctx.fillText(cap.letter,0,-.5);
    } else {
      ctx.fillStyle = shade;ctx.fillRect(-Math.floor(r/2),0,2*Math.floor(r/2),1);
    }
    if (t < .48) {
      const d = Math.round(r*(1.2+t)), a = Math.max(1,Math.round(S));
      ctx.fillStyle = shade; ctx.fillRect(dir*d-a,-d,3*a,a); ctx.fillRect(dir*d,-d-a,a,3*a);
    }
    ctx.restore();
  }

  const F = (PP.F = {
    keys: [], heat: 0, heatSaid: false,
    roll: { len: 0, last: 0 },
    pomo: { phase: 'off', end: 0, start: 0 },
    lastWater: Date.now(), lastStretch: Date.now(), firedToday: {},

    main() {
      // 主角：你指定的那只（负责提醒、陪打字）；没指定就是第一只
      const vis = G.pets.filter((p) => !p.held);
      if (!vis.length) return null;
      const mp = PP.mainPet && PP.mainPet();
      if (mp && G.pets.includes(mp)) return mp;
      const id = G.save.settings.mainId;
      return vis.find((p) => p.d.id === id) || vis.find((p) => !p.d.wild) || vis[0];
    },
    S() { return G.save.settings; },
    name() { return (G.save.settings.ownerName || '').trim(); },
    call(text) { const n = F.name(); return n ? `${n}，${text}` : text; },

    // 你在工作吗？（最近 40 秒内一直在打字）——“工作时自动安静”打开时，大家就不来打扰你
    working() {
      if (!G.save || G.save.settings.autoQuiet === false) return false;
      const now = Date.now();
      return F.keys.filter((t) => now - t < 40000).length >= 12 || (G.user.typing && now - G.user.typingSince > 3000);
    },
    // ---------- 输入 ----------
    labelBeat(letter) {
      // 同一次按键，匿名节拍先到时仅补字形，不重复计数。
      if (cap && !cap.letter && performance.now()-cap.born < 40) cap.letter = letter;
    },
    onKey(letter = '') {
      const now = Date.now();
      F.keys.push(now);
      if (F.keys.length > 80) F.keys.shift();
      const s = F.S();
      // 全屏场景时开始打字：说明你要干活了，场景自动收起来
      if (s.mode === 'full' && s.autoQuiet !== false && F.keys.filter((t) => now - t < 4000).length >= 8) {
        PP.setMode('band', true); PP.ui.toast('开始打字了，全屏场景自动收起（Esc 也能退出）');
      }
      const p = F.main();
      if (!p || p.held || p.sleeping || p.peek || p.doorBusy() || p.petting > 0) return;
      if (p.action === 'knead' && p.anim === 'type') { tap(p,now,letter); return; }
      if (s.mode === 'mini' && !G.isle) {
        // 极简模式只在空闲时响应，不打断喂食、抚摸、进出门等操作。
        if (p.airborne || p.target != null || (p.action && !['idle','cornerWalk'].includes(p.action))) return;
        p.run('knead', A.knead);
        if (p.anim === 'type') tap(p,now,letter);
        return;
      }
      if (F.working() && !s.quiet) return;
      if (p && !p.sleeping && !p.peek && p.action !== 'knead' && !F.busy(p) && !(p.cooldown.type > 0)) {
        const recent = F.keys.filter((t) => now - t < 1500).length;
        if (recent >= 4) { p.cooldown.type = 20; p.run('knead', A.knead); if (p.anim === 'type') tap(p,now,letter); }
      }
    },
    onWheel(dy) {
      const p = F.main();
      if (!p || p.sleeping || p.peek) return;
      if (!G.isle && F.S().mode === 'mini' && (G.hoverPet === p || p.petting > 0 || p.doorBusy() ||
          (p.action && !['idle','cornerWalk','rollPaper','knead'].includes(p.action)))) return;
      F.roll.len = Math.min(F.roll.max(), F.roll.len + Math.min(10, Math.abs(dy) * 0.06 + 2));
      F.roll.last = Date.now();
      if (p.action !== 'rollPaper' && !F.busy(p)) p.run('rollPaper', A.rollPaper);
    },
    busy(p) { return ['bigStretch', 'remind', 'remindDrink', 'held', 'landing', 'hunt', 'fishDesk'].includes(p.action) || p.held || p.airborne; },

    // ---------- 每帧 ----------
    tick(dt) {
      const now = Date.now();
      const p = F.main();
      // 打字过热：每秒键数持续很高 → 变红冒烟
      const kps = F.keys.filter((t) => now - t < 3000).length / 3;
      if (kps > 6) F.heat = Math.min(1, F.heat + dt * 0.18 * (kps / 6));
      else F.heat = Math.max(0, F.heat - dt * 0.12);
      if (p) {
        p.heat = F.heat;
        if (F.heat > 0.55 && Math.random() < dt * 6) {
          const [hx, hy] = p.headPos;
          PP.fx({ kind: 'dot', x: hx + U.rand(-8, 8) * G.S / 2, y: hy - 12 * G.S, vx: U.rand(-8, 8), vy: -U.rand(25, 45), life: 1.1, col: '#ffffff', size: G.S * 2 });
        }
        if (F.heat > 0.95 && !F.heatSaid) { F.heatSaid = true; p._forceSay = true; p.say(U.pick(['好烫好烫！打太快啦', '键盘要冒烟了…', '慢一点慢一点']), 3); p._forceSay = false; PP.events.found('overheat'); }
        if (F.heat < 0.3) F.heatSaid = false;
      }
      // 卷纸：停止滚动后慢慢卷回去
      if (now - F.roll.last > 900) F.roll.len = Math.max(0, F.roll.len - dt * 120);
    },

    // 每秒检查：提醒、番茄钟
    second() {
      const s = F.S(), now = Date.now(), p = F.main();
      const userHere = now - G.user.lastActive < 3 * 60000;
      const quietPomo = F.pomo.phase === 'focus';
      // 提醒一定要送到：工作模式 / 勿扰 / 主角躲着、出门、被收起来，都照样提醒，只是换个“安静”的提醒方式
      //  · 主角在画面上、正常模式：跑去喝水 / 伸懒腰 / 跳一下，再说话
      //  · 工作模式：原地小跳一下 + 冒一句话（不跑来跑去打扰你）
      //  · 主角不在画面上：屏幕上弹一条提示
      const seen = p && G.pets.includes(p) && !p.inDoor && !p.held;
      const hiding = seen && (p.action === 'edgePeek' || p.action === 'peekIdle');
      const remind = (text, full) => {
        if (!seen) { PP.ui.toast((p ? p.name + '：' : '') + text, 'remind'); return; }
        if (hiding || s.quiet) { p.bubble = null; p._forceSay = true; p.say(text, 9); p._forceSay = false; if (!hiding && !p.airborne) p.jolt(-2.5, 0); PP.audio && PP.audio.meow && PP.audio.meow(p); return; }
        full();
      };
      // 喝水
      if (s.rem.water > 0 && userHere && now - F.lastWater > s.rem.water * 60000 && !quietPomo) {
        F.lastWater = now; const t = F.call('该喝水啦～'); remind(t, () => { p.peekPop = 1; p.run('remindDrink', A.remindDrink); });
      }
      // 站起来活动 / 伸懒腰
      if (s.rem.stretch > 0 && userHere && now - F.lastStretch > s.rem.stretch * 60000 && !quietPomo) {
        F.lastStretch = now; const t = F.call(U.pick(['坐太久啦，站起来活动一下吧！', '起来站一站，伸个懒腰～', '站起来走两步吧！'])); remind(t, () => { p.peekPop = 1; p.run('bigStretch', A.bigStretch, t); });
      }
      // 自定义提醒（每天 / 每周几 HH:MM）
      const d = new Date(), hm = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`, day = U.dateKey(d);
      const wd = d.getDay() === 0 ? 7 : d.getDay(); // 1=周一 … 7=周日
      for (const r of s.rem.list || []) {
        if (!r.on || r.time !== hm) continue;
        if (r.days && r.days.length && !r.days.includes(wd)) continue;
        const k = day + r.time + r.text;
        if (F.firedToday[k]) continue;
        F.firedToday[k] = true;
        const t = F.call(r.text); remind(t, () => { p.peekPop = 1; p.run('remind', A.remind, t); });
      }
      // 番茄钟
      if (F.pomo.phase !== 'off' && now >= F.pomo.end) {
        if (F.pomo.phase === 'focus') {
          F.pomo = { phase: 'break', start: now, end: now + s.pomo.brk * 60000 };
          { const t = F.call('专注结束！休息一下～'); remind(t, () => { p.peekPop = 1; p.run('bigStretch', A.bigStretch, t); }); }
          if (p) PP.diary.add(p, '陪主人专注了一个番茄钟。', 'love');
          PP.econ && PP.econ.onFocusDone(s.pomo.focus);
          PP.journal?.note('focus',{pet:p,n:s.pomo.focus});
        } else {
          F.pomo = { phase: 'focus', start: now, end: now + s.pomo.focus * 60000 };
          { const t = F.call('休息结束，继续加油！'); remind(t, () => { p.peekPop = 1; p.run('remind', A.remind, t); }); }
        }
      }
    },
    pomoStart() { const s = F.S(); F.pomo = { phase: 'focus', start: Date.now(), end: Date.now() + s.pomo.focus * 60000 }; const p = F.main(); if (p) { p._forceSay = true; p.say('开始专注！我在旁边陪你', 2.5); p._forceSay = false; } },
    pomoStop() { F.pomo = { phase: 'off', end: 0, start: 0 }; },

    // ---------- 画 ----------
    render(ctx) {
      const p = F.main();
      const S = G.S;
      renderKey(ctx,p,S);
      // 卷纸
      if (p && p.action === 'rollPaper' && F.roll.len > 1) {
        const dir = p.facing || 1;
        const rx = p.x + dir * 3 * S, ry = p.y - 7 * S;
        const len = F.roll.len;
        ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#2a2026';
        // 从爪子垂到地上，再沿地面铺开
        const drop = Math.min(len, p.y - ry);
        const run = Math.max(0, len - drop);
        const w = 5 * S;
        px(ctx, rx - w / 2, ry, w, drop, '#ffffff');
        px(ctx, dir > 0 ? rx - w / 2 : rx + w / 2 - run, p.y - S * 2, run + (dir > 0 ? 0 : 0), S * 2, '#ffffff');
        // 虚线打孔
        ctx.fillStyle = '#d7d2dc';
        for (let y = ry + 6 * S; y < ry + drop; y += 6 * S) ctx.fillRect(rx - w / 2, y, w, Math.max(1, S / 2));
        for (let i = 6 * S; i < run; i += 6 * S) ctx.fillRect(dir > 0 ? rx - w / 2 + i : rx + w / 2 - i, p.y - S * 2, Math.max(1, S / 2), S * 2);
        // 描边
        ctx.fillStyle = '#2a2026';
        ctx.fillRect(rx - w / 2 - 1, ry, 1, drop); ctx.fillRect(rx + w / 2, ry, 1, drop);
        // 纸卷本体
        px(ctx, rx - 4 * S, ry - 3 * S, 8 * S, 5 * S, '#ffffff', true);
        px(ctx, rx - 1 * S, ry - 1.5 * S, 2 * S, 2 * S, '#c9c4d2');
      }
      // 番茄钟
      if (p && F.pomo.phase !== 'off') {
        const left = Math.max(0, F.pomo.end - Date.now());
        const mm = String(Math.floor(left / 60000)).padStart(2, '0'), ss = String(Math.floor((left % 60000) / 1000)).padStart(2, '0');
        const label = (F.pomo.phase === 'focus' ? '专注 ' : '休息 ') + mm + ':' + ss;
        const x = U.clamp(p.x + (p.x > G.W - 140 ? -60 : 60) * S / 2, 50, G.W - 50), y = p.y - 30 * S;
        const [w] = PP.drawPixelLabel(ctx, label, x, y, { size: 12, bg: F.pomo.phase === 'focus' ? '#ff6b5a' : '#7be0a0', fg: '#111' });
        const total = (F.pomo.phase === 'focus' ? F.S().pomo.focus : F.S().pomo.brk) * 60000;
        const prog = 1 - left / total;
        ctx.fillStyle = '#111'; ctx.fillRect(x - w / 2, y + 23, w, 4);
        ctx.fillStyle = '#ffffff'; ctx.fillRect(x - w / 2 + 1, y + 24, (w - 2) * prog, 2);
      }
      // 头顶便签
      for (const q of G.pets) {
        if (!q.d.note) continue;
        const [hx, hy] = q.headPos;
        const top = q.y - (q.scaleMul || 1) * 37 * S - (q.bubble ? 34 : 0) + q.sinkPx();
        PP.drawPixelLabel(ctx, q.d.note, Math.round(q.x), Math.round(top), { size: 12, bg: '#fff3a6' });
        // 小图钉
        ctx.fillStyle = '#ff5a5a'; ctx.fillRect(Math.round(q.x) - 2, Math.round(top) - 3, 4, 4);
      }
    },
  });
  // 卷纸最长：从爪子垂到地上，再往前铺出去，末端离开身体不超过 1 厘米（约 38 个屏幕像素）
  F.roll.max = () => 7 * G.S + 12 * G.S + 38;

  function px(ctx, x, y, w, h, col, outline) {
    if (outline) { ctx.fillStyle = '#2a2026'; ctx.fillRect(Math.round(x) - 1, Math.round(y) - 1, Math.round(w) + 2, Math.round(h) + 2); }
    ctx.fillStyle = col; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }

  // ---------- 行为 ----------
  // 追鼠标：鼠标甩得快，猫压低身子、瞳孔放大、扭屁股，然后扑过去
  A.hunt = function* () {
    const p = this;
    p.hunting = true;
    for (let k = 0; k < 3; k++) {
      const M = G.mouse;
      p.facing = Math.sign(M.x - p.x) || p.facing;
      p.anim = 'crouch'; yield U.rand(0.5, 0.9);
      p.airborne = true; p.thrown = false;
      p.vy = -Math.min(900, 300 + Math.max(0, G.ground - M.y) * 2.6); p.vx = U.clamp((M.x - p.x) * 2.4, -700, 700); p.fallFrom = p.y;
      yield () => !p.airborne;
      p.jolt(-3, 0);
      yield 0.3;
      if (Math.hypot(G.mouse.vx, G.mouse.vy) < 900) break;
    }
    p.hunting = false; p.anim = 'idle';
    if (Math.random() < 0.4) p.say(U.pick(['抓到了！', '差一点…', '（假装没在追）']), 1.8);
    p.n.fun = Math.min(100, p.n.fun + 15);
    PP.events.found('hunt');
  };

  // AI 在思考：托腮、眼睛往上看、头上冒点点点
  A.rollPaper = function* () {
    const p = this;
    p.anim = 'roll'; p.eyes = 'open'; p.look = [0, 1];
    while (F.roll.len > 1) {
      p.anim = Date.now() - F.roll.last < 500 ? 'roll' : 'idle';
      yield 0.1;
    }
    p.anim = 'idle';
    PP.events.found('roll');
  };

  // 伸懒腰提醒：猫一下子变大，伸个大懒腰
  A.bigStretch = function* (text) {
    const p = this;
    p.peek = false;
    p.scaleMul = 2; p.jolt(4, 0);
    p.anim = 'idle'; p.eyes = 'open';
    PP.audio.meow(p);
    p._forceSay = true; p.say(text || F.call('起来伸个懒腰吧！'), 6); p._forceSay = false;
    yield 1.2;
    p.anim = 'stretch'; p.eyes = 'closed'; p.mouth = 'yawn'; yield 2.2;
    p.anim = 'idle'; p.eyes = 'happy'; p.mouth = 'w'; yield 1.6;
    p.scaleMul = 1; p.jolt(-4, 0);
    p.eyes = 'open'; yield 0.6;
    PP.events.found('break_care');
  };

  // 喝水提醒：自己先去喝，再回头提醒你
  A.remindDrink = function* () {
    const p = this;
    p.peek = false;
    const bowl = PP.findItem('water');
    if (bowl) {
      yield p.goto(bowl.x);
      p.anim = 'drink'; p.eyes = 'closed'; yield 2.4;
      bowl.level = Math.max(0, bowl.level - 0.05); p.n.thirst = 100;
    }
    p.anim = 'idle'; p.eyes = 'open'; p.look = [0, -1];
    PP.audio.meow(p);
    p._forceSay = true; p.say(F.call('该喝水啦～'), 6); p._forceSay = false;
    p.jolt(-2.5, 0);
    yield 4;
  };

  // 通用提醒：跳一下、喵一声、叫你的名字
  A.remind = function* (text) {
    const p = this;
    p.peek = false;
    p.eyes = 'wide'; p.jolt(-3, 0); yield 0.15;
    if (!PP.canJump || PP.canJump(p.d.species)) { p.airborne = true; p.thrown = false; p.vy = -420; p.fallFrom = p.y; yield () => !p.airborne; } else { p.jolt(-4, 0); yield 0.4; }
    p.eyes = 'open'; p.look = [0, -1];
    PP.audio.meow(p);
    p._forceSay = true; p.say(text, 8); p._forceSay = false;
    yield 6;
  };

  // 躲猫猫：被拖到屏幕最下面 / 最边上，就躲在那儿只露个头偷看你；过一会儿自己出来
  A.edgePeek = function* () {
    const p = this, e = p.edgePeek; if (!e) return;
    if (!G.save.eggs || !G.save.eggs.edge_peek) { PP.events.found('edge_peek'); }
    p.facing = e.side === 'left' ? 1 : e.side === 'right' ? -1 : p.facing;
    p.anim = 'idle'; p.eyes = 'wide'; yield 0.6;
    if (!G.save.settings.quiet && Math.random() < 0.6) { p._forceSay = true; p.say(U.pick(['（偷看）', '你看不见我～', '嘘…', '…（探头）']), 2); p._forceSay = false; }
    // 一直躲着，直到你把它拖出来 / 点它一下
    while (p.edgePeek) {
      if (e.side !== 'bottom') p.x = e.side === 'left' ? 4 * G.S : G.W - 4 * G.S;
      p.look = [U.clamp((G.mouse.x - p.x) / 300, -1, 1), U.clamp((G.mouse.y - p.y) / 300, -1, 1)];
      if (G.hoverPet === p) { p.eyes = 'happy'; yield 0.5; p.eyes = 'open'; }
      yield 0.5; if (Math.random() < 0.04) p.setExpr('closed', 'w', 0.2);
    }
    // 出来
    p.edgePeek = null; p.eyes = 'open';
    if (e.side !== 'bottom') yield p.goto(e.side === 'left' ? 60 : G.W - 60);
    p.anim = 'idle'; yield 0.5;
  };
  // 看视频模式：躲到屏幕右下角，只露半个脑袋偷看
  A.peekIdle = function* () {
    const p = this;
    yield p.goto(G.W - 26 * G.S / 2);
    p.facing = -1; p.anim = 'idle';
    while (G.save.settings.peek) { yield 1; if (Math.random() < 0.05) p.setExpr('closed', 'w', 0.2); }
  };

  // 摸头呼噜（在 interact 里调用）
  F.purr = function (p) {
    p.purr = Math.max(p.purr, 1.4);
    if (!(p.cooldown.purrText > 0)) {
      p.cooldown.purrText = 1.2;
      const [hx, hy] = p.headPos;
      PP.fx({ kind: 'text', text: U.pick(['呼噜', '咕噜噜', '呼噜噜']), x: hx + U.rand(-10, 10), y: hy - 18 * G.S, vy: -18, life: 1, style: { size: 10, shadow: false } });
      PP.events.found('purr');
    }
    if (G.save.settings.sound) PP.audio.purr(p);
  };
})();
