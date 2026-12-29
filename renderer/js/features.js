// 桌面猫的功能：追鼠标、摸头呼噜、打字拍键盘/过热、滚动扒卷纸、伸懒腰/喝水提醒、
// 自定义提醒、番茄钟、头顶便签、看视频时躲角落偷看
(function () {
  const PP = (window.PP = window.PP || {});
  const U = PP.U, G = PP.G, A = PP.ACTIONS;

  // 一次只保留屏幕上这一枚键帽。匿名节拍或未识别按键只画爪印，不猜字。
  // 五列七行，最低位在右。不同系统、缩放和中文字体下，字母都落在相同的整格上。
  const glyphs = [
    [14,17,17,31,17,17,17], [30,17,17,30,17,17,30], [14,17,16,16,16,17,14], // ABC
    [30,17,17,17,17,17,30], [31,16,16,30,16,16,31], [31,16,16,30,16,16,16],
    [14,17,16,23,17,17,14], [17,17,17,31,17,17,17], [14,4,4,4,4,4,14],
    [7,2,2,2,2,18,12], [17,18,20,24,20,18,17], [16,16,16,16,16,16,31],
    [17,27,21,21,17,17,17], [17,17,25,21,19,17,17], [14,17,17,17,17,17,14],
    [30,17,17,30,16,16,16], [14,17,17,17,21,18,13], [30,17,17,30,20,18,17],
    [15,16,16,14,1,1,30], [31,4,4,4,4,4,4], [17,17,17,17,17,17,14],
    [17,17,17,17,17,10,4], [17,17,17,21,21,21,10], [17,17,10,4,10,17,17],
    [17,17,10,4,4,4,4], [31,1,2,4,8,16,31],
  ];
  const paw = [10,10,17,4,14,31,27];
  const symbols = {
    0:[14,17,19,21,25,17,14],1:[4,12,4,4,4,4,14],2:[14,17,1,2,4,8,31],
    3:[30,1,1,14,1,1,30],4:[2,6,10,18,31,2,2],5:[31,16,16,30,1,1,30],
    6:[14,16,16,30,17,17,14],7:[31,1,2,4,8,8,8],8:[14,17,17,14,17,17,14],9:[14,17,17,15,1,1,14],
    Space:[0,0,0,0,17,31,0],Backspace:[0,0,8,31,8,0,0],Enter:[0,1,9,31,8,0,0],Tab:[0,1,5,31,5,1,0],
    ArrowLeft:[0,4,8,31,8,4,0],ArrowRight:[0,4,2,31,2,4,0],ArrowUp:[0,4,14,21,4,4,0],ArrowDown:[0,4,4,21,14,4,0],
    Comma:[0,0,0,0,6,4,8],Period:[0,0,0,0,0,6,6],Slash:[1,1,2,4,8,16,16],Semicolon:[0,6,6,0,6,4,8],
    Quote:[6,4,8,0,0,0,0],BracketLeft:[14,8,8,8,8,8,14],BracketRight:[14,2,2,2,2,2,14],
    Backslash:[16,16,8,4,2,1,1],Backquote:[8,4,0,0,0,0,0],Minus:[0,0,0,31,0,0,0],Equal:[0,0,31,0,31,0,0],
    NumpadAdd:[0,4,4,31,4,4,0],NumpadMultiply:[0,0,10,4,10,0,0]
  };
  const glyph = key => /^[A-Z]$/.test(key) ? glyphs[key.charCodeAt(0)-65] : Object.hasOwn(symbols,key) ? symbols[key] : paw;
  const capTime = 480;
  let cap = null, expiry;
  function clearCap() { cap = null; clearTimeout(expiry); }
  window.addEventListener('blur', clearCap);
  document.addEventListener('visibilitychange', clearCap);
  document.addEventListener('focusin', clearCap);
  function tap(p, now, letter) {
    const prev = p.lastBeat;
    p.keyBeat(now);
    if (G.isle) return;
    if (prev === p.lastBeat && cap?.pet === p && cap.mode === F.S().mode && cap.bar === !!G.bar) {
      // 连打合拍只更新仍可见的字形。失焦已经擦掉键帽时，要给新键重新绘制，
      // 不补播爪子动作，也不恢复焦点变化前的键。
      cap.glyph = glyph(letter);
      return;
    }
    const born = performance.now(), side = p.leftBeat ? -1 : 1;
    const fast = cap?.pet === p && born - cap.born < 180;
    // 快速连打时留在同一侧，只让键面轻轻下沉，避免在脸的两边闪烁。
    const dir = fast ? cap.dir : side;
    clearCap();
    cap = { pet:p, glyph:glyph(letter), born, fast, dir, side, mode:F.S().mode, bar:!!G.bar };
    expiry = setTimeout(clearCap, capTime);
  }
  // 每帧在实际可见的伙伴周围留空。名字、便签、计时器和气泡只占用尚未被画过的位置。
  const occupied=[];
  function spriteBounds(p){
    if(!p)return;
    const scale=G.S*(p.scaleMul||1),extent=p._stamp?.extent;
    return {
      left:p.x-Math.max(16,extent?.left||0)*scale,right:p.x+Math.max(16,extent?.right||0)*scale,
      top:p.y-(p.bodyH?.()??38*G.S),bottom:p.y+Math.max(3,(extent?.foot||0)*scale)
    };
  }
  function petBounds(p){
    if(p.inDoor||p.inDen||p.outing||p.isleHide||PP.ui?.atPortrait?.(p))return;
    return spriteBounds(p);
  }
  function prepareLabels() {
    occupied.length=0;
    if (G.isle) return;
    PP.ui?.reservePaper?.(occupied);
    for (const p of G.pets) {
      const b=petBounds(p);
      if(b)occupied.push([b.left,b.top,b.right,b.bottom]);
    }
    if (PP.ringPet) {
      // 图标环改为双按钮小笺。连纸边和出现时向上移动的 4px 一并留空。
      const bar=PP.modes?.barBounds?.();
      if (bar) {
        const {left,top,right,bottom}=bar;
        occupied.push([left-2,top-6,right+4,bottom+4]);
      }
    }
  }
  function collision(x,y,w,h) {
    return occupied.find(a=>a[0]<x+w && a[2]>x && a[1]<y+h && a[3]>y);
  }
  function above(y,x,w,h) {
    let hit;
    while (y>=2 && (hit=collision(x,y,w,h))) y=Math.floor(hit[1]-h-4);
    return y;
  }
  function labelPosition(p,cx,w,h,below=false,pin=0) {
    const bottom=G.H-(G.bar?.h||0)-3;
    if (w>G.W-10 || h+pin>bottom-3) return null;
    const left=Math.round(U.clamp(cx-w/2,4,G.W-w-6));
    const feet=Math.round(p.y+Math.max(6,(p._stamp?.extent?.foot||0)*G.S*(p.scaleMul||1)+4));
    const top=Math.min(bottom-h,Math.round(p.y-p.bodyH()-h-4));
    const place=(x,y)=>{
      if(y-pin<3 || y+h>bottom || collision(x-1,y-pin,w+4,h+pin)) return null;
      occupied.push([x-1,y-pin,x+w+3,y+h]);
      return [x+w/2,y];
    };
    const overhead=x=>place(x,above(top-pin,x-1,w+4,h+pin)+pin);
    const first=below?place(left,feet)||overhead(left):overhead(left)||place(left,feet);
    if(first) return first;
    // 矮窗或一排伙伴都在说话时，从最近的空隙开始找。宁可暂时收起挤不下的牌子，也不盖住脸。
    const sides=new Set([4,G.W-w-6]);
    for(const [x0,,x1] of occupied) {
      sides.add(Math.floor(x0-w-6)); sides.add(Math.ceil(x1+4));
    }
    const y=Math.round(U.clamp(p.y-p.bodyH()*.65-h/2,3+pin,bottom-h));
    for(const x of [...sides].sort((a,b)=>Math.abs(a-left)-Math.abs(b-left))) {
      if(x<4 || x+w>G.W-6) continue;
      const open=place(x,y)||overhead(x)||place(x,feet)||place(x,above(bottom-h-pin,x-1,w+4,h+pin)+pin);
      if(open) return open;
    }
    return null;
  }
  function capPosition(p,S,w,h,t) {
    const free = G.bar?.free?.find(([a,b]) => p.x >= a && p.x <= b);
    const [lo,hi] = free || (G.bar ? PP.barZone() : [0,G.W]);
    const ceiling = G.bar ? G.H-G.bar.h : 0;
    const lift = cap.fast ? 8 - Math.max(0,1-6*t) : 9*(1-Math.max(0,1-t*2.6)**2) - Math.max(0,4*t-1.6);
    const y = Math.max(ceiling+1,Math.round(p.y - (1+lift)*S - h));
    if (y+h>G.H || hi-lo<w+4) return;
    const extent = p._stamp?.extent;
    const dist = (Math.max(16,extent?.left||0,extent?.right||0) + (cap.fast ? 4 : 1+4*(1-(1-t)**3)))*S;
    for (const dir of [cap.dir,-cap.dir]) {
      const x = Math.round(U.clamp(p.x+dir*dist-(dir<0?w:0),lo+2,hi-w-2));
      if (x<lo || x+w>hi || (dir<0 ? p.x-x-w : x-p.x) < 16*S) continue;
      if (collision(x,y,w,h)) continue;
      cap.dir=dir;
      return [x,y];
    }
    // 两侧都有伙伴时举到头顶。窄任务栏放不下时只保留落键，不能挡系统图标。
    const x=Math.round(U.clamp(p.x-w/2,lo+2,hi-w-2));
    const top=above(Math.round(p.y-40*S-h),x,w,h);
    if (top>=ceiling+1 && hi-lo>=w+4) return [x,top];
  }
  function renderKey(ctx,p,S) {
    if (!cap) return;
    const t = (performance.now()-cap.born)/capTime;
    if (!p || cap.pet !== p || p.anim !== 'type' || p.held || p.inDoor || p.outing || p.inDen ||
        p.isleHide || G.isle || cap.mode !== F.S().mode || cap.bar !== !!G.bar || t>=1) {
      clearCap(); return;
    }
    S *= p.scaleMul || 1;
    const k = U.clamp(Math.round(.9*S),1,4), pad = k===1 ? 1 : 0;
    const w = k*11+2*pad, h = k*13+2*pad;
    const pos = capPosition(p,S,w,h,t);
    if (!pos) return;
    const [x,y] = pos, left = cap.side<0;
    occupied.push([x,y,x+w,y+h]);
    const ink='#39293e', glaze=left?'#ffe3bc':'#cff6e2';
    ctx.save();
    ctx.globalAlpha *= Math.min(1,(1-t)*3.4);
    ctx.translate(x,y);
    const fill = (col,x,y,w,h) => { ctx.fillStyle=col; ctx.fillRect(x,y,w,h); };
    // 键帽的下沿保留对应实体键的颜色，侧边留一格反光。
    fill(ink,k,0,w-2*k,h); fill(ink,0,k,w,h-2*k);
    fill(left?'#f88f55':'#42c4b3',k,k,w-2*k,h-2*k);
    fill(glaze,k,k,w-2*k,h-4*k);
    fill('#fff9e8',2*k,k,w-4*k,k);
    fill('#fff9e8',k,2*k,k,h-6*k);
    fill('#fff9e8',2*k,h-3*k,2*k,k);
    ctx.fillStyle=ink;
    for (let j=0;j<7;j++) for (let i=0;i<5;i++) {
      if (cap.glyph[j] & (16 >> i)) ctx.fillRect((3+i)*k+pad,(2+j)*k+pad,k,k);
    }
    ctx.restore();
  }

  let silenced=false, hidden=false;
  window.petAPI?.onWindowHidden?.(v=>{hidden=v;if(v)clearCap();});
  // 同一条提醒只响一次。还在泡泡里的内容遇到遮挡、换角或折起桌面时转到纸签上。
  const reminders=new Map();
  function moveReminder(p,bubble){
    if(!bubble||bubble.kind!=='remind'||bubble.posted)return;
    bubble.posted=true;
    if(reminders.get(p)===bubble)reminders.delete(p);
    if(p.bubble===bubble)p.bubble=null;
    const left=bubble.dur-bubble.t;
    if(left<=0)return;
    if(hidden&&window.petAPI?.hiddenReminder)window.petAPI.hiddenReminder(bubble.text);
    else PP.ui.toast(bubble.text,'remind',false,bubble.routine,Math.ceil(left*1000));
  }
  function followReminder(p,bubble){
    if(reminders.has(p))moveReminder(p,reminders.get(p));
    reminders.set(p,bubble);
  }
  function checkReminders(){
    for(const [p,bubble] of reminders){
      if(p.bubble!==bubble||bubble.t>=bubble.dur)reminders.delete(p);
      else if(G.isle||G.bar||hidden||p.inDoor||p.inDen||p.outing||p.isleHide||p.held||!G.pets.includes(p)||
        PP.ui?.modalOpen?.()||PP.hud?.isOpen?.())moveReminder(p,bubble);
    }
  }
  const F = (PP.F = {
    followReminder,moveReminder,petBounds,spriteBounds,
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
      if (!G.save || G.isle || G.save.settings.autoQuiet === false) return false;
      const now = Date.now();
      return now-F.keys[F.keys.length-12]<40000 || !!(G.user.typing && now-G.user.typingSince>3000);
    },
    hushed() { return !!G.save?.settings.quiet || F.working() || F.pomo.phase==='focus'; },
    syncQuiet(force=false) {
      const active=F.hushed();
      if (!force && active===silenced) return;
      const resumed=silenced&&!active;
      silenced=active;
      // 拟声词另走名字牌和飘字两条路径，切换时单独清理，不动提醒和动作。
      if (resumed) for (const q of G.all||G.pets) if(q.cooldown)q.cooldown.purrText=0;
      if (!active) return;
      for(let i=G.particles.length-1;i>=0;i--) if(G.particles[i].purrLabel)G.particles.splice(i,1);
      for (const q of G.all || G.pets) {
        q._purrText=null;
        if (q.bubble?.kind!=='remind') q.bubble=null;
        if (G.save.settings.quiet && !G.isle && !q.held && !q.airborne &&
          ['wander','explore','seek_user','social','zoomies','greet','bug','lateNight','dance','howl'].includes(q.action)) q.interrupt();
      }
      PP.audio?.silencePets?.();
      PP.ui?.clearChatter?.();
      if (G.save.settings.quiet) PP.ambient?.stop?.();
    },
    // ---------- 输入 ----------
    clearCap,
    endTyping(p) { if (cap?.pet === p) clearCap(); },
    onKey(letter = '') {
      if (G.isle) return;
      const now = Date.now();
      F.keys.push(now);
      if (F.keys.length > 80) F.keys.shift();
      F.syncQuiet();
      const s = F.S();
      // 全屏场景时开始打字：说明你要干活了，场景自动收起来
      if (s.mode === 'full' && s.autoQuiet !== false && F.keys.filter((t) => now - t < 4000).length >= 8) {
        PP.setMode('band', true); PP.ui.toast('开始打字了，全屏场景自动收起（Esc 也能退出）');
      }
      const p = F.main();
      if (!p || p.held || p.sleeping || p.peek || p.doorBusy() || p.petting > 0) return;
      if (!G.isle && (p.inDoor || p.inDen || p.outing || p.isleHide || p.airborne || p.transit || p.wade || p.carry)) return;
      if (p.action === 'knead' && p.anim === 'type') { tap(p,now,letter); return; }
      if (!G.isle && (s.mode === 'mini' || (s.mode === 'band' && letter))) {
        // 极简陪打或游戏内单键，只在空闲时响应。保留主动互动、行走和进出门。
        if (p.target != null || (p.action && !['idle','cornerWalk','trail'].includes(p.action))) return;
        p.run('knead', A.knead);
        if (p.anim === 'type') tap(p,now,letter);
        return;
      }
      if (F.working() && !s.quiet) return;
      if (p && !p.sleeping && !p.peek && p.action !== 'knead' && !F.busy(p) && !(p.cooldown.type > 0)) {
        const recent = F.keys.filter((t) => now - t < 1500).length;
        if (!G.isle && (p.target != null || (p.action && p.action!=='idle'))) return;
        if (recent >= 4) { p.cooldown.type = 20; p.run('knead', A.knead); if (p.anim === 'type') tap(p,now,letter); }
      }
    },
    onWheel(dy) {
      const p = F.main();
      if (!p || p.sleeping || p.peek) return;
      if (!G.isle && F.S().mode === 'mini' && (G.hoverPet === p || p.petting > 0 || p.doorBusy() ||
          (p.action && !['idle','cornerWalk','trail','rollPaper','knead'].includes(p.action)))) return;
      F.roll.len = Math.min(F.roll.max(), F.roll.len + Math.min(10, Math.abs(dy) * 0.06 + 2));
      F.roll.last = Date.now();
      if (p.action !== 'rollPaper' && !F.busy(p)) p.run('rollPaper', A.rollPaper);
    },
    busy(p) { return ['bigStretch', 'remind', 'remindDrink', 'held', 'landing', 'hunt', 'fishDesk', 'deskVisit'].includes(p.action) || p.held || p.airborne; },

    // ---------- 每帧 ----------
    tick(dt) {
      if(reminders.size)checkReminders();
      const now = Date.now();
      const p = F.main();
      F.syncQuiet();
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
      // 定时内容单独投递。工作时保留动作，已有提醒不被第二条覆盖，也不因主角正在移动而漏掉。
      const seen=p && G.pets.includes(p) && !p.inDoor && !p.inDen && !p.outing && !p.isleHide && !p.held;
      const remind = (text, full, routine='') => {
        if (hidden && window.petAPI?.hiddenReminder) { window.petAPI.hiddenReminder(text); PP.audio?.chime?.(); return; }
        if (!seen || G.isle || G.bar || PP.ui?.modalOpen?.() || PP.hud?.isOpen?.() || p.bubble?.kind==='remind' || F.busy(p) || p.sleeping) {
          PP.ui.toast(text,'remind',false,routine); PP.audio?.chime?.(); return;
        }
        if (F.hushed() || p.peek || p.action==='edgePeek'||p.action==='peekIdle') {
          p.say(text,9,'remind',routine); PP.audio?.chime?.();
          if (!p.peek&&!p.airborne) p.jolt(-2.5,0);
          return;
        }
        full();
      };
      // 喝水
      if (s.rem.water > 0 && userHere && now - F.lastWater > s.rem.water * 60000) {
        F.lastWater = now; const t = F.call('该喝水啦～'); remind(t, () => { p.peekPop = 1; p.run('remindDrink', A.remindDrink); }, 'water');
      }
      // 站起来活动 / 伸懒腰
      if (s.rem.stretch > 0 && userHere && now - F.lastStretch > s.rem.stretch * 60000) {
        F.lastStretch = now; const t = F.call(U.pick(['坐太久啦，站起来活动一下吧！', '起来站一站，伸个懒腰～', '站起来走两步吧！'])); remind(t, () => { p.peekPop = 1; p.run('bigStretch', A.bigStretch, t,'stretch'); }, 'stretch');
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
    pomoStart() {
      const s=F.S();
      F.pomo={phase:'focus',end:Date.now()+s.pomo.focus*60000,start:Date.now()};
      F.syncQuiet();
    },
    pomoStop() { F.pomo = { phase: 'off', end: 0, start: 0 }; },

    // ---------- 画 ----------
    labelPosition,
    render(ctx) {
      const p = F.main();
      const S = G.S;
      prepareLabels();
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
        let x=U.clamp(p.x+(p.x>G.W-140?-60:60)*S/2,50,G.W-50), y=p.y-30*S;
        if (!G.isle) {
          ctx.font=PP.FONT(12);
          const pos=labelPosition(p,x,Math.ceil(ctx.measureText(label).width)+12,28);
          if (pos) [x,y]=pos;
          else y=null;
        }
        if (y!==null) {
          const [w] = PP.drawPixelLabel(ctx, label, x, y, { size: 12, bg: F.pomo.phase === 'focus' ? '#edd2ae' : '#c7d7bc', fg: '#39292c' });
          const total = (F.pomo.phase === 'focus' ? F.S().pomo.focus : F.S().pomo.brk) * 60000;
          const prog = U.clamp(1 - left / Math.max(1,total),0,1);
          ctx.fillStyle = '#111'; ctx.fillRect(x - w / 2, y + 23, w, 4);
          ctx.fillStyle = '#ffffff'; ctx.fillRect(x - w / 2 + 1, y + 24, Math.round((w - 2) * prog), 2);
        }
      }
      // 头顶便签
      for (const q of G.pets) {
        if (!q.d.note) continue;
        let x=Math.round(q.x), top=Math.round(q.y-(q.scaleMul||1)*37*S-(q.bubble?34:0)+q.sinkPx());
        if (!G.isle) {
          if (q.inDoor||q.outing||q.inDen||q.isleHide||PP.ui?.atPortrait?.(q)) continue;
          ctx.font=PP.FONT(12);
          const pos=labelPosition(q,x,Math.ceil(ctx.measureText(q.d.note).width)+12,22,false,3);
          if (!pos) continue;
          [x,top]=pos;
        }
        PP.drawPixelLabel(ctx,q.d.note,x,top,{size:12,bg:'#fff3a6'});
        // 小图钉
        ctx.fillStyle='#ff5a5a'; ctx.fillRect(x-2,top-3,4,4);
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
  A.bigStretch = function* (text,routine) {
    const p = this;
    p.peek = false;
    p.scaleMul = 2; p.jolt(4, 0);
    p.anim = 'idle'; p.eyes = 'open';
    PP.audio.chime?.();
    p.say(text || F.call('起来伸个懒腰吧！'), 6, 'remind',routine);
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
    PP.audio.chime?.();
    p.say(F.call('该喝水啦～'), 6, 'remind','water');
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
    PP.audio.chime?.();
    p.say(text, 8, 'remind');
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
    const quiet=F.hushed();
    if (!(p.cooldown.purrText > 0)) {
      p.cooldown.purrText = 1.2;
      if(!quiet) {
        const text=U.pick(['呼噜', '咕噜噜', '呼噜噜']);
        if(G.isle){
          const [hx,hy]=p.headPos;
          PP.fx({kind:'text',purrLabel:true,text,x:hx+U.rand(-10,10),y:hy-18*G.S,vy:-18,life:1,style:{size:10,shadow:false}});
        } else p._purrText={text,born:performance.now()};
      }
      PP.events.found('purr');
    }
    if (!quiet && G.save.settings.sound) PP.audio.purr(p);
  };
})();
