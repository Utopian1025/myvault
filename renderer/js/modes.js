// 显示模式 + 悬浮小按钮 + 宠物头顶的快捷工具条 + 多选显示/隐藏 + 天气城市设置
(function () {
  const PP = (window.PP = window.PP || {});
  const U = PP.U, G = PP.G;
  const api = window.petAPI;
  const mac = api?.platform === 'darwin';
  const canUseBar = !mac && typeof api?.setBarMode === 'function';
  const $ = (h) => { const t = document.createElement('template'); t.innerHTML = h.trim(); return t.content.firstChild; };
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const S = () => G.save.settings;
  const MODE_NAME = Object.assign(Object.fromEntries(PP.MODES.map((m) => [m[0], m[1]])), { full: '全屏风景' });

  // ---------- 显示模式 ----------
  PP.setMode = function (m, quiet, refresh) {
    const s = S(), old = s.mode;
    // 收起时的三种样子：极简（右下角）/ 任务栏 / 小岛
    if (m === 'bar' || m === 'isle') {
      s.taskbar = m === 'bar'; s.isle = m === 'isle';
      if (old === 'mini') { applyBar(); PP.isle && PP.isle.sync(); drawOrb(); placeOrb(); PP.save.soon(); PP.syncTray && PP.syncTray(true); if (!quiet && m === 'isle') PP.ui.toast('浮岛：点地面让主角走过去，点菜箱选种子，点门进屋；按住浮岛可以拖动'); return; }
      m = 'mini';
    }
    if (refresh && old === 'mini') { PP.syncPets(); applyBar(); PP.isle && PP.isle.sync(); drawOrb(); placeOrb(); PP.save.soon(); PP.syncTray && PP.syncTray(true); return; }
    if (!MODE_NAME[m] || old === m) return;
    if (m === 'mini') {
      // 主角：你指定的那只；没指定就挑一只醒着、在外面的
      const main = (PP.mainPet && (s.miniMain = null, PP.mainPet())) || (s.mainId && G.all.find((p) => p.d.id === s.mainId)) || G.all.find((p) => !p.d.wild && G.pets.includes(p)) || G.all.find((p) => !p.d.wild) || PP.F.main() || G.all[0];
      s.miniMain = main ? main.d.id : null;
      // 场景里的动物继续在后台过日子，只有主角跟你来
      for (const p of G.pets) if (p !== main) PP.eco.toOffscreen(p);
      s.mode = 'mini';
      if (main) {
        const wasShown = G.pets.includes(main);
        if (main.d.inHome) { main.d.inHome = false; main.eco = null; }
        main.eco = null; main.surf = null; main.wade = 0; main.interrupt(true);
        PP.syncPets();
        if (!wasShown) PP.petEmerge(main, G.W - 120, 200);
        else { main.y = G.ground; main.run('trail', PP.ACTIONS.cornerWalk); }
      } else PP.syncPets();
    } else {
      s.lastMode = m; s.mode = m;
      if (old === 'mini') {
        // 主角回到你正在看的这个场景，其他动物原本就在各自的地方
        const main = G.all.find((p) => p.d.id === s.miniMain);
        if (main) { main.d.scene = PP.scene.view(); main.d.inHome = false; main.eco = null; main.lane = 0.8; }
      }
      PP.eco.onView(PP.scene.view());
    }
    if (!quiet) PP.ui.toast({ full: '全屏场景（Esc 退出，开始打字会自动收起）', band: '风景', mini: s.taskbar ? '任务栏中：主角住进任务栏里，只待在没有图标的空白处（停在它身上一会儿才能点它）' : s.isle ? '浮岛：点地面让主角走过去，点菜箱选种子，点门进屋；按住浮岛可以拖动' : '极简：只留主角在右下角' }[m]);
    drawOrb(); placeOrb(); setFullFlag(); applyBar(); PP.isle && PP.isle.sync(); PP.refreshInteractive(); PP.save.soon(); PP.syncTray && PP.syncTray(true); hideBar();
  };
  function setFullFlag() { if (api && api.setFullMode) api.setFullMode(S().mode === 'full'); applyOnTop(); }
  // 置顶：极简 / 全屏时在最前面；小场景默认也置顶（以前不置顶，点别的窗口它就被盖住，看起来像莫名其妙消失了），可以在场景的设置里改
  let onTopNow = null;
  function applyOnTop() { if (!G.save || !api || !api.setOnTop) return; const s = S(), v = s.mode !== 'band' || !s.bandBehind; if (v !== onTopNow) { onTopNow = v; api.setOnTop(v); } }
  PP.applyOnTop = applyOnTop;
  setInterval(applyOnTop, 1500);
  PP.exitFull = () => { if (S().mode === 'full') PP.setMode('band'); };
  // 极简模式里，主角只在右下角这一小块活动（不跑到你干活的地方去）
  PP.miniZone = () => {
    if(G.bar)return barZone();
    if(G.isle)return PP.isle.zone();
    // 窄屏放大到四倍时，起步点、散步终点和脚下位置都需要给尾巴留足半幅像素。
    const scale=Math.max(1,G.S),pad=Math.max(20,17*scale+2);
    const right=Math.max(G.W/2,G.W-Math.max(70,pad));
    return [Math.min(right,Math.max(pad,G.W-150*scale)),right];
  };
  // 任务栏视图：动物只在任务栏一侧的空白处活动（默认左边，Win11 图标在中间、托盘在右边）
  // 扫描过任务栏，就在真正空着的那几段里挑一段（够放动物 + 三个按钮的）；左 / 右 偏好决定挑最左边还是最右边那段
  function barZone() {
    const fr = G.bar && G.bar.free;
    if (fr && fr.length) {
      const ok = fr.filter(([a, b]) => b - a >= 190), list = ok.length ? ok : fr.slice().sort((p, q) => (q[1] - q[0]) - (p[1] - p[0])).slice(0, 1);
      const pick = S().barSide === 'right' ? list[list.length - 1] : list[0];
      const pad=Math.min((pick[1]-pick[0])*.5,Math.max(18,Math.ceil(16*G.S+2)));
      const a=pick[0]+pad,b=Math.max(a,pick[1]-pad);
      return S().barSide==='right'?[Math.max(a,b-520),b]:[a,Math.min(a+520,b)];
    }
    return S().barSide === 'right' ? [G.W * 0.6, G.W * 0.8] : [G.W * 0.012 + 20, G.W * 0.3];
  }
  PP.barZone = () => {
    const zone=barZone(),walk=G.bar?.walkIn;
    if(!walk)return zone;
    const [a,b]=zone,p=walk.pet;
    // 普通寻路只能去新空位。画面边界另留出已经走到的位置，避免每一帧的越界保护把它传送过去。
    if(!G.pets.includes(p)||p.x>=a&&p.x<=b||p.target==null&&p.x>=a-3&&p.x<=b+3){G.bar.walkIn=null;return zone;}
    const x=U.clamp(p.x,Math.min(a,walk.from),Math.max(b,walk.from));
    return [Math.min(a,x),Math.max(b,x)];
  };
  // 进 / 出任务栏视图：窗口要盖住任务栏那一条
  let barBusy = false;
  async function applyBar() {
    if (!G.save) return;
    if (!canUseBar) { S().taskbar = false; S().lastMini = 'top'; return; }
    const want = S().mode === 'mini' && !!S().taskbar;
    if (want === !!G.bar || barBusy) return;
    barBusy = true;
    let info;
    try { info = await api.setBarMode(want); }
    catch (e) { console.warn('桌宠位置', e); }
    finally { barBusy = false; }
    if (want && !info && S().taskbar) {
      Object.assign(S(),{taskbar:false,lastMini:'top',deskLook:'top'});
      const choice=document.querySelector('select.desklook');
      if(choice)choice.value='top';
      PP.save.soon();PP.ui.toast('当前任务栏无法停靠，伙伴留在任务栏上方。');
    }
    G.bar = want && info ? { h: info.h, free: null } : null;
    // 系统返回之前用户可能又切换了桌宠位置，或已经展开世界。
    if ((S().mode === 'mini' && !!S().taskbar)!==!!G.bar)return applyBar();
    const scan=G.bar?scanBar():null;
    setTimeout(() => {
      window.dispatchEvent(new Event('resize'));
      if(G.isle || !isMini())return;
      const [a,b]=PP.miniZone();
      for(const p of G.pets)if(!p.held && !p.airborne){p.y=G.ground;p.x=U.clamp(p.x,a,b);}
      placeOrb();
    },120);
    return scan;
  }
  PP.applyBar = applyBar;
  // 看一眼任务栏哪里是空的（开新软件 / 关软件，图标会变，所以隔几分钟再看一次）
  async function scanBar() {
    if (!G.bar || !api || !api.barScan) return;
    const bar=G.bar;
    const input=bar.input,key=G.user?.lastKey,side=S().barSide;
    const r = await api.barScan().catch(() => null);
    // 慢扫描可能已经跨过一次收放、拖拽或开门。不要移动玩家手里的伙伴，也不要留下空门。
    if (bar!==G.bar || G.isle) return;
    const w=Number.isFinite(r?.w)&&r.w>0?r.w:G.W;
    const spaces=Array.isArray(r?.free)?r.free.filter(q=>Array.isArray(q)&&q.length===2&&q.every(Number.isFinite)&&
      q[0]>=0&&q[1]<=w+1&&q[1]-q[0]>=2*G.S):[];
    // 没读到可用空位，沿用原来位置。自动轮询不会每隔三分钟把窗口再隐藏一次。
    bar.skipScan=!spaces.length;
    if(!spaces.length||G.pets.some(p=>p.held||p.airborne))return;
    const free=spaces.map(([a,b])=>[a*G.W/w,Math.min(w,b)*G.W/w]);
    if(G.pets.some(p=>p.doorBusy?.())){
      // 仅首次停靠可能比小门慢。保留本次开门的空位，不打断出场，也不在收回或换角后重放。
      const p=G.pets[0];
      if(!bar.free&&G.pets.length===1&&p.action==='emerge'&&p===PP.mainPet())
        bar.landing={pet:p,gen:p.gen,width:G.W,free,input,key,side};
      return;
    }
    bar.free=free;
    const [a, b] = barZone();
    for (const p of G.pets) if (p.x < a || p.x > b) { p.interrupt(true); p.x = U.clamp(p.x, a, b); }
    placeOrb();
  }
  PP.scanBar = scanBar;
  function landed(p,complete){
    const bar=G.bar,item=bar?.landing;
    if(!item||item.pet!==p||item.gen!==p.gen)return;
    bar.landing=null;
    if(!complete)return;
    const moved=()=>G.bar!==bar||G.isle||!isMini()||!S().taskbar||S().barSide!==item.side||G.W!==item.width||
      p!==PP.mainPet()||G.pets.length!==1||G.pets[0]!==p||p.held||p.airborne||p.frozen||p.d?.calm||G.hoverPet||
      G.uiDrag||G.editing||PP.ui.modalOpen()||bar.input!==item.input||G.user?.typing||G.user?.lastKey!==item.key;
    // 等出场生成器完全退出。鼠标、打字、换角和主动操作始终优先于自动找空位。
    Promise.resolve().then(()=>{
      if(moved()||bar.free||p.gen||p.action||p.inDoor)return;
      bar.free=item.free;
      const [a,b]=barZone();
      if(p.x>=a&&p.x<=b)return;
      // 桌宠在离目标不足三像素时自然停步，目标稍微留在边线里面。
      const margin=Math.min(4,(b-a)/2),x=U.clamp(p.x,a+margin,b-margin);
      const walk=bar.walkIn={pet:p,from:p.x};
      p.run('trail',function*(){
        const done=this.goto(x,Math.abs(x-this.x)>125*G.S);
        yield ()=>{
          if(!moved())return done();
          this.target=this._resume=null;return true;
        };
      });
      walk.gen=p.gen;
    });
  }
  setInterval(() => {
    if(G.bar&&!G.bar.skipScan&&!G.hoverPet&&!G.uiDrag&&!G.pets.some(p=>p.held||p.airborne||p.doorBusy?.()))scanBar();
  }, 3 * 60000);
  setInterval(applyBar, 2000);
  // 现在在哪一种：极简（任务栏上 top / 任务栏中 in）或场景（小屋 house / 小岛 isle / 风景 band）
  function curView() { const s = S(); if (s.mode === 'mini' && !s.isle) return s.taskbar ? 'in' : 'top'; if (s.mode === 'mini' && s.isle) return PP.isle && PP.isle.inside && PP.isle.inside() === 'house' ? 'house' : 'isle'; return 'band'; }
  PP.curView = curView;
  const isMini = () => { const v = curView(); return v === 'top' || v === 'in'; };
  function setView(v,quiet=false) {
    if(!['top','in','isle','house','band'].includes(v))return;
    if (!canUseBar && v === 'in') v = 'top';
    if(v!==curView())PP.cancelWalkHome?.(null,true);
    const s=S(),back=!!G.isle,old=anchorPet();
    if(!back&&isMini()&&old&&!G.bar&&Number.isFinite(old.x))s.deskX=old.x/G.W;
    if (v === 'top' || v === 'in') { s.taskbar = v === 'in'; s.isle = false; if (s.mode === 'mini') PP.setMode('mini', true, true); else PP.setMode('mini', true); s.lastMini = v; }
    else if (v === 'isle' || v === 'house') {
      s.isle = true; s.taskbar = false; if (s.mode === 'mini') PP.setMode('mini', true, true); else PP.setMode('mini', true);
      const want = v === 'house' ? 'house' : false;
      const t0 = performance.now(), go = () => { try { if (performance.now() - t0 < 1500 && G.isle && PP.isle.inside && (PP.isle.inside() === 'house' ? 'house' : false) !== want) PP.isle.setInside(want); } catch (e) {} };
      // 首次初始化尚未同步视图时才补一次。已进入房间后再执行“回外景”会打断新开的家具编辑。
      if(G.isle)go();else if(want==='house')setTimeout(go,60);
      s.lastScene = v;
    } else {
      // 从世界直接转入独立小景。先释放岛内站位，再接回原来的二维生态。
      // lastMini 和 deskX 留给下一次真的收回，避免短暂进出系统任务栏。
      s.isle=false;s.taskbar=false;
      if(back)PP.isle.sync();
      // 只有明确点开小景时才解除旧版的隐藏偏好。启动、自动刷新和普通极简不改它。
      if(s.sceneHidden)s.sceneHidden=false;
      s.lastScene='band';PP.setMode('band',quiet);
    }
    if(v==='in'||v==='top'||v==='band')s.journeyOpen=false;
    if(back&&isMini()){
      const p=PP.mainPet?.();
      if(p){
        const [left,right]=PP.miniZone();
        p.x=U.clamp(G.bar||!Number.isFinite(s.deskX)?(left+right)/2:s.deskX*G.W,left,right);
        p.held=p.inDoor=p.airborne=false;p.surf=p.doorClip=p.desktopArrival=null;p.y=G.ground;
        p.interrupt(true);p.anim='idle';
      }
    }
    PP.save.soon(); hudKey = ''; hideBar();
  }
  PP.setView = setView;
  // 极简 ⇄ 场景：一键切换，回到上次用的那一种
  PP.toggleMinimal=()=>isMini()?PP.JOURNEY.expand():PP.JOURNEY.fold();
  PP.toggleMini = PP.toggleMinimal;
  PP.showItems = () => true;
  const isPure = isMini;
  PP.isMinimal = isMini;
  // 菜单 / 托盘里的“视图”也走这里
  const setMode0 = PP.setMode;
  PP.setMode = function (m, quiet, refresh) {
    if (m === 'house' || (m === 'isle' && !refresh)) { setView(m); return; }
    setMode0(m, quiet, refresh);
  };

  // ---------- HUD：一条小工具栏，所有按钮都在这里（不再到处冒小按钮） ----------
  // 视图 / 地图 / 背包 / （小岛上）进出小屋 / 菜单。点一下打开它的小窗，再点一下或点别处就关；同一时间只开一个。
  // 出现的规则只有一条：鼠标在“它管的那块地方”（小岛、宠物身边、场景里）或者在工具栏上 → 出现；离开 1.2 秒 → 淡出。
  // 位置：小岛 → 岛的正上方；极简 / 任务栏 → 主角旁边；小场景 / 全屏 → 场景右上角（可以拖动换位置）
  let hud = null, pop = null, popKind = null, nearUntil = 0, lastNear = '';
  const HICON = {
    journal:['..kkkkkkk.','.kggggggk.','kggkwgggk.','kggkwwwgk.','kggkwwggk.','kggkggggk.','kggkyyggk.','kkkkkkkkk.','kwwwwywwk.','.kkkkkkkk.'],
    view: ['..kkkkkk..', '..kyyyyk..', '..kyyyyk..', '..kygyyk..', '..kgggyk..', '..kggggk..', '..kggyok..', '..kggggk..', '..kggggk..', '.kkkkkkkk.'],
    bag: ['...kkkk...', '..k....k..', '.kkkkkkkk.', 'koooooooOk', 'koooyyooOk', 'kooykkyoOk', 'koooyyooOk', 'koooooooOk', '.kOOOOOOk.', '..kkkkkk..'],
    home: ['....kk....', '...krrk...', '..krrrrk..', '.krrrrrrk.', 'kkkkkkkkkk', '.kwwwwwwk.', '.kwbkkwwk.', '.kwwkykwk.', '.kwwkkkwk.', '.kkkkkkkk.'],
    out: ['kkkkk.....', 'kwwwk.....', 'kwwwk..k..', 'kwwyk..kk.', 'kwwwkkkkkk', 'kwwwkkkkkk', 'kwwwk..kk.', 'kwwwk..k..', 'kwwwk.....', 'kkkkk.....'],
    mini: ['..........', '..........', '..k....k..', '.kok..kok.', '.kook.kook', '.koookoook', '.kowooowok', '.kooooooook'.slice(0, 10), '..kkkkkkk.', '..........'],
    expand: ['kkkk..kkkk', 'kyy....yyk', 'ky......yk', 'k...kk...k', '...kyyk...', '...kyyk...', 'k...kk...k', 'ky......yk', 'kyy....yyk', 'kkkk..kkkk'],
    menu: ['..........', '.kk....kk.', 'kook..kook', 'kook..kook', '.kk.kk.kk.', '...kook...', '..kooook..', '..kooook..', '...kkkk...', '..........'],
  };
  HICON.furn = ['..........', '.kkkkkkk..', '.kOOOOOk..', '.kOOOOOk..', '.kkkkkkkkk', '.koooooook', '.kkkkkkkkk', '.kO.....Ok', '.kO.....Ok', '.kk.....kk'];
  HICON.call = ['..........', '.k......k.', '.kk....kk.', '.kwkkkkwk.', '.kwwwwwwk.', 'kwkwwwwkwk', 'kwwwrrwwwk', '.kwwwwwwk.', '..kkkkkk..', '..........'];
  const HCOL = { k: '#231c20', y: '#ffcf33', g: '#7cc35a', o: '#e8a060', O: '#b8703a', r: '#e0604a', w: '#fff6e0', b: '#8ac8f0' };
  function hIcon(cv, name) {
    const c = cv.getContext('2d'); c.clearRect(0, 0, 20, 20); c.imageSmoothingEnabled = false;
    if (name === 'map') { c.drawImage(icon((PP.SCENE_ICON || {})[PP.scene.view()]), 0, 0, 10, 10, 0, 0, 20, 20); return; }
    (HICON[name] || HICON.menu).forEach((row, y) => [...row].forEach((ch, x) => { if (HCOL[ch]) { c.fillStyle = HCOL[ch]; c.fillRect(x * 2, y * 2, 2, 2); } }));
  }
  // 兜底按钮：只有主角不在画面上（回窝了、出门了、进了电脑）超过 2.5 秒才出现，就一个“叫主角出来”
  function hudButtons() { const p = PP.mainPet && PP.mainPet(); return [['call', p ? `叫${p.name}出来` : '叫主角出来']]; }
  let hudKey = '';
  function buildHud() {
    const btns = hudButtons(), key = btns.map((b) => b.join(':')).join('|') + '|' + PP.scene.view() + '|' + (PP.econ && PP.econ.unread() ? 1 : 0);
    if (hud && key === hudKey) return;
    hudKey = key;
    if (!hud) {
      hud = $(`<div class="hud far" inert></div>`);
      document.getElementById('ui').appendChild(hud);
      hud.addEventListener('mousedown', (e) => e.stopPropagation());
      hud.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) hudClick(b.dataset.h, b); });
      hud.addEventListener('contextmenu', (e) => { e.preventDefault(); e.stopPropagation(); hidePop(); const r = hud.getBoundingClientRect(); PP.ui.menu(PP.menuModel(null), r.left, r.top - 4); });
    }
    hud.innerHTML = btns.map(([k, tip]) => `<button data-h="${k}" class="callbtn"><canvas width="20" height="20"></canvas>${esc(tip)}</button>`).join('');
    hud.querySelectorAll('button').forEach((b) => hIcon(b.querySelector('canvas'), b.dataset.h));
    PP.refreshInteractive();
  }
  // 把主角叫回画面上
  function summonMain() {
    const p = PP.mainPet && PP.mainPet(); if (!p) return;
    if (p.d.trip) { PP.ui.toast(`${p.name}出门旅行了，回来会给你写信`); return; }
    // 叫它出来：不管它是回窝了、在冬眠、躲雨，还是大家都被收回电脑里，都直接出来
    if (S().allAway) S().allAway = false;
    p.outing = null; p.d.hidden = false; p.d.inHome = false; p.eco = null; p.homeEco = null; p.ecoTask = null; p.sleeping = false;
    if (S().mode !== 'mini') PP.hereNow(p);
    PP.syncPets();
    if (!G.pets.includes(p) && S().mode !== 'mini' && PP.eco && PP.eco.onView) { PP.eco.onView(PP.scene.view()); }
    if (!G.pets.includes(p)) { PP.ui.toast(`${p.name}暂时出不来`); return; }
    if (G.pets.includes(p) && !p.held) PP.petEmerge(p, PP.miniZone ? (PP.miniZone()[0] + PP.miniZone()[1]) / 2 : G.W - 120);
  }
  PP.summonMain = summonMain;
  function hudClick(k) {
    if(k!=='call')return;
    if(PP.mainPet())summonMain();else PP.JOURNEY.family();
    absentSince=0;setNear(false);
  }
  function anchorPet() {
    const p = PP.mainPet && PP.mainPet();
    return p && G.pets.includes(p) && !p.inDoor && !p.outing && !p.held ? p : null;
  }
  function setNear(v) {
    const k = v ? '1' : '0'; if (k === lastNear) return; lastNear = k;
    hud.classList.toggle('far', !v);hud.inert=!v;PP.refreshInteractive();
  }
  const rectsHit = (a, b) => a && b && a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
  let absentSince = 0;
  function placeHud() {
    if (!hud || !G.save) return;
    buildHud();
    const p = PP.mainPet && PP.mainPet(), now = performance.now();
    // 主角在画面上（或者正被你拎着）：所有按钮都在它身边那一圈里，这里什么都不显示
    if (G.isle || PP.ui.modalOpen() || anchorPet() || (p && p.held) || G.uiDrag || G.editing || dockOn()) { absentSince = 0; setNear(false); if (pop) placePop(); return; }
    if (!absentSince) absentSince = now;
    const W = hud.offsetWidth || 120, Hh = hud.offsetHeight || 32, sb = PP.safeB ? PP.safeB() : G.H;
    let x, y;
    if (G.isle && PP.isle.rect()) { const L = PP.isle.rect(); x = L.x1 - W - 8; y = L.y0 - Hh - 6; if (y < 4) y = L.y0 + 4; }
    else if (S().mode === 'band' && PP.scene.vrect && PP.scene.vrect()) { const r = PP.scene.vrect(); x = r.x1 - W - 6; y = r.y0 - Hh - 8; }
    else if (G.bar) { const [a, b] = barZone(); x = (a + b) / 2 - W / 2; y = G.H - G.bar.h / 2 - Hh / 2; }
    else { x = G.W - W - 16; y = sb - Hh - 24; }
    hud.style.left = Math.round(U.clamp(x, 4, G.W - W - 4)) + 'px'; hud.style.top = Math.round(U.clamp(y, 2, sb - Hh - 2)) + 'px';
    setNear(now - absentSince > 2500);
    if (pop) placePop();
  }
  // 只有桌面背景和独立布置台有外侧工具。漫游时所有操作都在同一处。
  function dockRect(){
    if(G.isle)return PP.isle.fpOn()?null:PP.isle.rect();
    return S().mode==='band'?PP.scene.vrect?.():null;
  }
  function dockOn(){return !!(G.save&&dockRect());}
  PP.dockOn=dockOn;
  let dock=null,dockKey='',dockUntil=0;
  function placeDock(){
    if(!G.save)return;
    const r=dockRect();
    if(!r||G.editing||PP.isle?.furnEditing?.()){
      if(dock){dock.remove();dock=null;dockKey='';PP.refreshInteractive();}
      return;
    }
    const key=G.isle?'isle':'band';
    if(!dock||dockKey!==key){
      dock?.remove();dockKey=key;
      const items=[['expand','展开世界','expand'],...(PP.JOURNEY.planet?[['planet','水晶球','planet']]:[]),['fold','收回桌面','fold']];
      dock=$('<div class="sdock journey-dock far" inert role="toolbar" aria-label="场景">'+
        items.map(([id,t,k])=>'<button data-h="'+id+'" title="'+t+'" aria-label="'+t+'">'+PP.JOURNEY.icon(k,20)+'</button>').join('')+'</div>');
      document.getElementById('ui').appendChild(dock);
      dock.onmousedown=e=>e.stopPropagation();
      dock.onclick=e=>{const b=e.target.closest('button');if(b)b.dataset.h==='planet'?PP.JOURNEY.planet():PP.menuRun(b.dataset.h);};
    }
    const h=dock.offsetHeight||100,w=dock.offsetWidth||34,b=PP.safeB?.()||G.H;
    const left=U.clamp(r.x0-w>=9?r.x0-w-6:r.x1+6,5,G.W-w-5),top=U.clamp(r.y1-h-6,4,b-h-4);
    dock.style.left=Math.round(left)+'px';dock.style.top=Math.round(top)+'px';
    const m=G.mouse,now=performance.now();
    if((m.onScreen&&m.x>Math.min(r.x0,left)-20&&m.x<Math.max(r.x1,left+w)+20&&m.y>Math.min(r.y0,top)-20&&m.y<r.y1+8)||dock.matches(':hover'))dockUntil=now+870;
    const show=now<dockUntil&&!pop&&!PP.ui.modalOpen();
    if(dock.classList.contains('far')===show){dock.classList.toggle('far',!show);dock.inert=!show;PP.refreshInteractive();}
  }
  (function dockLoop(){if(G.save)placeDock();requestAnimationFrame(dockLoop);})();
  const placeOrb = placeHud, drawOrb = () => { hudKey = ''; buildHud(); };
  PP.placeOrb = placeHud;
  (function follow() { try { if (G.save && hud) placeHud(); } catch (e) {} requestAnimationFrame(follow); })();
  let popAt = null, pendAt = null;
  function openPop(kind, at) {
    popKind = kind; popAt = at || pendAt || null; pendAt = null;
    document.getElementById('ui').appendChild(pop);
    pop.addEventListener('mousedown', (e) => e.stopPropagation());
    placePop(); PP.SCROLLWORK?.bind(pop); hudKey = ''; buildHud(); PP.refreshInteractive();
  }
  function placePop() {
    if(pop?.matches('.coffee-book,.vl-leaf,.desk-leaf,.tidepick')&&pop.layout){pop.layout();return;}
    // 避让期间已经按实际可用高度定位。不可把收拢后的宽高再次当原始纸张居中。
    if (!pop || pop.matches('.actor-book,.souvenir-book,[data-notice-fit]')) return;
    { const sb0 = PP.safeB ? PP.safeB() : G.H, zk0 = parseFloat(getComputedStyle(pop).zoom) || 1, lst = pop.querySelector('.sp-list'), r0 = pop.getBoundingClientRect(); if (lst && r0.height > sb0 - 8) { const lr = lst.getBoundingClientRect(); lst.style.maxHeight = Math.max(60, (lr.height - (r0.height - (sb0 - 8))) / zk0) + 'px'; lst.style.overflowY = 'auto'; } } // 窗口比屏幕还高：列表那一块变矮、可以滚动，整个窗口留在屏幕里
    const pr = pop.getBoundingClientRect(), sb = PP.safeB ? PP.safeB() : G.H, zk = parseFloat(getComputedStyle(pop).zoom) || 1; /* 0.38：弹窗跟着场景缩放（zoom）时，left/top 也要按缩放换算，不然会跑到屏幕外面、显示不全 */
    const setXY = (x, y) => { pop.style.left = Math.round(U.clamp(x, 4, Math.max(4, G.W - pr.width - 4)) / zk) + 'px'; pop.style.top = Math.round(U.clamp(y, 4, Math.max(4, sb - pr.height - 4)) / zk) + 'px'; };
    /* 大地图、选种子 / 鱼饵 / 做东西这类选择窗：放在浮岛画面（没有就屏幕）的正中间，整个窗口都在屏幕里 */
    if ((pop.classList.contains('map2') && pop.classList.contains('size-L')) || pop.classList.contains('seedpick')) { const R = !pop.classList.contains('routebook') && G.isle && PP.isle && PP.isle.rect && PP.isle.rect(), cx = R ? (R.vx0 + R.vx1) / 2 : G.W / 2, cy = R ? (R.vy0 + R.vy1) / 2 : sb / 2; setXY(cx - pr.width / 2, cy - pr.height / 2); return; }
    let ax, ay0, ay1;
    if (popAt) { ax = popAt.x; ay0 = popAt.y - 8; ay1 = popAt.y + 8; }
    else { const b = (hud && hud.querySelector(`[data-h="${popKind}"]`)) || hud, r = b.getBoundingClientRect(); ax = r.left + r.width / 2; ay0 = r.top; ay1 = r.bottom; }
    setXY(ax - pr.width / 2, ay0 - pr.height - 8 > 4 ? ay0 - pr.height - 8 : Math.min(ay1 + 8, sb - pr.height - 4));
  }
  // 选择页共用看得见的顺序。不能用的项保留自己的号码，折起的表单不占号。
  const shown=b=>!b.hidden&&!!b.getClientRects().length&&getComputedStyle(b).visibility==='visible';
  function optionList(){
    if(!pop)return [];
    const all=[...pop.querySelectorAll('button.sp')],visible=all.filter(shown);
    for(const b of all){
      const i=visible.indexOf(b),digit=i>=0&&i<9?String(i+1):'';
      let n=b.querySelector(':scope > .kn');
      if(!digit)n?.remove();
      else{
        if(!n){
          n=document.createElement('i');n.className='kn';n.setAttribute('aria-hidden','true');b.prepend(n);
        }
        if(n.textContent!==digit)n.textContent=digit;
      }
      if(i<0||b.disabled)b.classList.remove('kfocus');
    }
    return visible;
  }
  function popFocus(b,B,focus=true){
    if(!b||!pop||b.disabled)return;
    const panel=pop;
    B.forEach(q=>q.classList.toggle('kfocus',q===b));
    panel._ki=B.indexOf(b);
    if(focus&&document.activeElement!==b)b.focus({preventScroll:true});
    b.scrollIntoView({block:'nearest',inline:'nearest'});
    if(pop===panel)panel._preview?.(b);
  }
  function optionStep(B,i,dx,dy){
    if(!B.length)return;
    if(i<0)return B[0];
    if(dx)return B[(i+dx+B.length)%B.length];
    // 同一行可有禁用项、跨列项和按钮以外的说明。按实际位置移向下一行最靠近的格子。
    const rects=B.map(b=>b.getBoundingClientRect()),from=rects[i],x=from.x+from.width/2;
    const rows=rects.map((r,j)=>({j,y:(r.y-from.y)*dy,dx:Math.abs(r.x+r.width/2-x)}))
      .filter(p=>Math.abs(p.y)>3);
    const next=rows.filter(p=>p.y>0),pool=next.length?next:rows;
    const first=Math.min(...pool.map(p=>p.y));
    const pick=pool.filter(p=>p.y<first+3).sort((a,b)=>a.dx-b.dx)[0];
    return pick?B[pick.j]:B[(i+dy+B.length)%B.length];
  }
  window.addEventListener('keydown',e=>{
    if(e.defaultPrevented||!pop||!pop.querySelector('button.sp')||e.isComposing||e.keyCode===229||
      e.ctrlKey||e.altKey||e.metaKey)return;
    const focused=document.activeElement,k=e.key;
    const hit=()=>{e.preventDefault();e.stopImmediatePropagation();};
    const edit=focused?.matches('input,textarea,select,[contenteditable=true]');
    if(k==='Tab'){
      const cycle=[...pop.querySelectorAll('button:enabled,input:enabled,select:enabled,textarea:enabled,a[href],[tabindex]')]
        .filter(b=>b.tabIndex>=0&&shown(b));
      hit();if(cycle.length){
        const j=cycle.indexOf(focused),b=cycle[(j<0?(e.shiftKey?cycle.length-1:0):j+(e.shiftKey?-1:1)+cycle.length)%cycle.length];
        b.focus({preventScroll:true});b.scrollIntoView({block:'nearest',inline:'nearest'});
      }
      return;
    }
    if(edit&&!pop._passKeys?.(focused,e)&&k!=='Escape')return;
    if(k==='Escape'){hit();if(!e.repeat)hidePop();return;}
    if((k==='Enter'||k===' ')&&focused?.matches('button:not(.sp)')&&pop.contains(focused))return;
    if(e.repeat&&/^(Enter| |[eEfF1-9])$/.test(k)){hit();return;}
    if(!/^(?:Arrow(?:Right|Left|Down|Up)|[dDaAsSwW1-9eEfF ]|Enter)$/.test(k))return;
    const rows=optionList(),B=rows.filter(b=>!b.disabled);
    const i=B.findIndex(b=>b.classList.contains('kfocus'));
    hit();
    if(/^[1-9]$/.test(k)){
      const b=rows[+k-1];if(b&&!b.disabled){popFocus(b,B);b.click();}
    }else if(/^(Enter| |[eEfF])$/.test(k)){
      if(i<0)popFocus(B[0],B);else B[i].click();
    }else{
      const code=k.toLowerCase(),dx=code==='arrowright'||code==='d'?1:code==='arrowleft'||code==='a'?-1:0;
      popFocus(optionStep(B,i,dx,code==='arrowup'||code==='w'?-1:1),B);
    }
  },true);
  PP.hud = {
    resettle(el) { if(el&&el===pop)placePop(); },
    refreshOptions(el){if(el&&el===pop){optionList();placePop();}},
    pop(el,at){
      hidePop();PP.ui.closeMenu();PP.ui.clearSceneHints?.();pop=el;pop.classList.add('orb-pop');
      openPop('custom',at);
      if(!el.querySelector('button.sp'))return;
      const B=optionList().filter(b=>!b.disabled);
      el.addEventListener('focusin',e=>{
        if(el!==pop||!e.target.matches('button.sp:enabled')||e.target.classList.contains('kfocus'))return;
        popFocus(e.target,optionList().filter(b=>!b.disabled),false);
      });
      popFocus(B.find(b=>b.classList.contains('kfocus'))||B[0],B,false);
      requestAnimationFrame(()=>{if(el===pop)placePop();});
    },
    close: () => hidePop(), isOpen: () => !!pop, refresh: () => { hudKey = ''; buildHud(); },
  };
  // ---------- 场景按钮：按主场景分组的场景切换 + 场景设置 ----------
  // 10x10 像素小图标：k 黑 w 白 y 黄 r 红 g 绿 G 深绿 b 蓝 B 深蓝 c 浅蓝 o 橙 p 粉 n 棕 N 深棕 s 沙 e 灰 E 深灰 v 紫
  const PAL = { k: '#231c20', w: '#ffffff', y: '#ffcf33', r: '#e0453a', g: '#6cc04a', G: '#2f7a3a', b: '#4a9ad8', B: '#1e4a7a', c: '#bfe6f8', o: '#f08a3a', p: '#ff9ab8', n: '#a8703a', N: '#5a3a20', s: '#f0d090', e: '#9a9aa8', E: '#5a5a68', v: '#9a6ad8' };
  const SICON = {
    isleIco: ['..........', '..w.....w.', '.www..ww..', '....rr....', '...rwwr...', '..gggggg..', '.gGgggGgg.', '..nnnnnn..', '...nnnn...', '....nn....'],
    castleIco: ['..v....v..', '..e....e..', '.eee..eee.', '.eye..eye.', '.eee..eee.', 'eeeeeeeeee', 'eyeeyyeeye', 'eeeeNNeeee', 'eeeeNNeeee', 'gggggggggg'],
    shroomIco: ['..........', '..pppppp..', '.pwpppwpp.', 'pppppppppp', '..kwwwwk..', '....ww..c.', '....ww.ccc', '....ww..c.', 'GGGGwwGGGG', 'NNNNNNNNNN'],
    penguinIco: ['...kkkk...', '..kkkkkk..', '..kwkkwk..', '..kwwwwk..', '.kkwyywkk.', '.kkwwwwkk.', '..kwwwwk..', '..kwwwwk..', '...kwwk...', '..yy..yy..'],
    ice: ['..........', '....w.....', '...wwc....', '..wwwcc...', '.wwwwwcc..', 'wwwwwwccc.', 'bbbbbbbbbb', 'bBbbbBbbbb', 'BBbBBBbBBB', 'BBBBBBBBBB'],
    peak: ['....w.....', '...www....', '..wweew...', '..eeeeee..', '.eeEeeeee.', '.eEEEeeEe.', 'eeEEEEeEEe', 'eEEEEEEEEe', 'GGGGGGGGGG', 'GGGGGGGGGG'],
    caveIco: ['EEEEEEEEEE', 'EeeeeeeeeE', 'Eek.k.keeE', 'Eekkkkkkee', 'eekkkkkkee', 'eekkcckkee', 'eekkkkkkee', 'eekkkkkkee', 'EEkkkkkkEE', 'EEEEEEEEEE'],
    tree: ['....G.....', '...GgG....', '...GgG....', '..GggGG...', '..GgggG...', '.GgggggG..', '.GggggggG.', 'GGGGGGGGG.', '....N.....', '....N.....'],
    palmIco: ['.GG...GG..', 'GggG.GggG.', '...GgG....', '..GgGgG...', '.G..n..G..', '....n.....', '....n.....', '...n......', '...n......', '..nnn.....'],
    flowerIco: ['..........', '...pp.....', '..pyyp....', '..pyyp....', '...pp..y..', '....g.yoy.', '.g..g..y..', '..g.g.gg..', 'ggggggggg.', 'GGGGGGGGGG'],
    acaciaIco: ['..........', '.GGGGGGGG.', 'GggggggggG', '.GGGGGGGG.', '...N..N...', '....NN....', '....N.....', '....N.....', 'ssssNsssss', 'ssssssssss'],
    cactusIco: ['....g.....', '...gGg....', '.g.gGg....', '.g.gGg.g..', '.ggggGgg..', '...gGg....', '...gGg....', '...gGg....', 'ssssssssss', 'ssssssssss'],
    barnIco: ['....rr....', '...rrrr...', '..rrrrrr..', '.rrrrrrrr.', 'wwwwwwwwww', '.rrwwwwrr.', '.rrwrrwrr.', '.rrwrrwrr.', '.rrwrrwrr.', 'gggggggggg'],
    lakeIco: ['..........', '..........', '..gg......', '.gGgg..p..', '..gg..ggg.', 'bbbbbbbbbb', 'bccbbbbccb', 'bbbbbbbbbb', 'BbbBbbbBbb', 'BBBBBBBBBB'],
    shellIco: ['..........', '...ppp....', '..pwpwp...', '.pwpwpwp..', '.pwpwpwp..', '.pppppppp.', '..pppppp..', '...pppp...', 'ssssssssss', 'ssssssssss'],
    coralIco: ['B.r....v.B', 'B.r.r.vv.B', 'Brrr.r.v.B', 'B.rrr.vvvB', 'B..r..v..B', 'B..r..v.yB', 'Bb.r..v.yB', 'BbbbbbbbbB', 'sssssssss', 'ssssssssss'],
  };
  function icon(name, px) {
    const cv = document.createElement('canvas'); cv.width = 10; cv.height = 10; cv.className = 'sico'; if (px) cv.style.width = cv.style.height = px + 'px';
    const c = cv.getContext('2d'), rows = SICON[name] || SICON.tree;
    rows.forEach((r, y) => [...r].forEach((ch, x) => { if (PAL[ch]) { c.fillStyle = PAL[ch]; c.fillRect(x, y, 1, 1); } }));
    return cv;
  }
  PP.sceneIcon = (k, px) => icon((PP.SCENE_ICON || {})[k], px);
  function hidePop() { if (pop) { PP.SCROLLWORK?.clear(pop); pop.remove(); pop = null; popKind = null; popAt = null; hudKey = ''; buildHud(); PP.refreshInteractive(); } }

  // ---------- 指着宠物时：一圈像素小图标环绕着它（不用文字，一眼就懂） ----------
  // 图标：10x10 像素图，k=黑 w=白 y=黄 r=红 g=绿 b=蓝 o=橙 p=粉
  // 宠物可直接摸、双击和拖动。停留时才出现此处可用的入口。
  let ring=null,ringPet=null,lastHover=null,hoverSince=0,hideT=0,locked=false;
  Object.defineProperty(PP,'ringPet',{get:()=>ringPet});
  function hideBar(){
    if(!ring)return;
    ring.remove();ring=ringPet=null;hideT=0;locked=false;lastHover=null;
    PP.refreshInteractive();
  }
  function barPlace(){
    if(!ring||!ringPet)return;
    const w=ring.offsetWidth,h=ring.offsetHeight,p=ringPet,edge=PP.safeB?.()||G.H;
    const high=p.y-p.bodyH()-h-8,limit=Math.max(6,G.W-w-6);
    let top=high>=4?high:p.y+6,x=U.clamp(p.x-w/2,6,limit);
    // 高倍像素在矮窗里可能上下都放不下，给头和耳尖让出一整条侧边。
    if(high<4&&top+h>edge-4){
      const e=p._stamp?.extent,s=G.S*(p.scaleMul||1);
      const left=p.x-(e?.left||16)*s-w-8,right=p.x+(e?.right||16)*s+8;
      x=U.clamp(left>=6?left:right,6,limit);
      top=p.y-(p.bodyH()+h)/2;
    }
    ring.style.left=Math.round(x)+'px';
    ring.style.top=Math.round(U.clamp(top,4,Math.max(4,edge-h-4)))+'px';
  }
  function barBounds(){
    if(!ring||!ringPet)return null;
    const p=ringPet,b=ring.getBoundingClientRect(),s=G.S*(p.scaleMul||1),e=p._stamp?.extent;
    // 从小号切到大号时，头部可能在两次 barTick 之间钻进按钮，鼠标反过来锁住纸签。
    // 用本帧真实轮廓在绘制标签前纠正一次。正常停留和按下中的按钮仍留在原地。
    if(!locked&&b.bottom>p.y-p.bodyH()-2&&b.top<p.y+3&&
        b.left<p.x+(e?.right||16)*s&&b.right>p.x-(e?.left||16)*s){
      barPlace();
      return ring.getBoundingClientRect();
    }
    return b;
  }
  function barTick(){
    if(!G.save)return;
    if(G.isle||G.editing||G.uiDrag||PP.ui.modalOpen()||pop||PP.JOURNEY?.busy()||PP.onboard?.active?.()){
      if(ring)hideBar();
      return;
    }
    const hp=G.hoverPet,now=performance.now();
    if(hp!==lastHover){lastHover=hp;hoverSince=now;}
    if(!ring){
      if(hp&&!hp.held&&!hp.inDoor&&G.pets.includes(hp)&&G.mouse.onScreen!==false&&now-hoverSince>260)showBar(hp);
      return;
    }
    if(!G.pets.includes(ringPet)||ringPet.inDoor||ringPet.held){hideBar();return;}
    const focused=ring.contains(document.activeElement),hovered=ring.matches(':hover');
    const over=hovered||focused||G.mouse.onScreen!==false&&hoverBridge(G.mouse.x,G.mouse.y);
    if(hp!==ringPet&&!over){
      if(!hideT)hideT=now;
      if(now-hideT>360){hideBar();return;}
    }else hideT=0;
    if(!locked&&!hovered&&!focused)barPlace();
  }
  function showBar(p,keyboard=false){
    hideBar();
    if(!p||p.held||p.inDoor)return;
    ringPet=p;
    const wild=p.d.wild,here=PP.mainPet?.()===p;
    const pair=wild?[['adopt','认养','care'],['info','档案','info']]:
      here?[['expand','展开世界','expand'],['care','照料','care']]:[['care','照料','care'],['main','换主角','family']];
    if(here&&isMini()&&PP.JOURNEY.planet)pair.push(['planet','水晶球','planet']);
    ring=$('<div class="hoverbar jy-pair" role="toolbar" aria-label="陪伴">'+pair.map(([k,t,art])=>
      '<button type="button" data-h="'+k+'" title="'+(k==='expand'?esc('回到'+PP.JOURNEY.where()):t)+'">'+PP.littleArt(art,20)+t+'</button>'
    ).join('')+'</div>');
    const el=ring;
    if(G.save.settings.reduceMotion)el.classList.add('jy-still');
    document.getElementById('ui').appendChild(el);
    el.onmousedown=e=>{e.stopPropagation();locked=true;};
    el.onmouseup=()=>{locked=false;};
    el.onpointercancel=el.onmouseleave=()=>{locked=false;};
    el.addEventListener('click',ev=>{
      const b=ev.target.closest('button');if(!b||ring!==el)return;
      const k=b.dataset.h;
      hideBar();
      if(k==='expand')PP.JOURNEY.expand();
      else if(k==='planet')PP.JOURNEY.planet();
      else if(k==='care')PP.JOURNEY.care(p);
      else if(k==='info')PP.ui.petPanel(p);
      else if(k==='adopt')PP.wild.adoptPanel(p);
      else if(k==='main')PP.menuRun('pet:'+p.d.id+':main');
    });
    el.onkeydown=e=>{
      if(e.key==='Escape'){hideBar();e.stopPropagation();e.preventDefault();}
      else if(['Tab','ArrowRight','ArrowLeft'].includes(e.key)){
        e.preventDefault();e.stopPropagation();
        const sign=e.key==='ArrowLeft'||e.key==='Tab'&&e.shiftKey?-1:1;
        const index=[...el.children].indexOf(document.activeElement);
        el.children[(index+el.children.length+sign)%el.children.length].focus();
      }
    };
    el.oncontextmenu=e=>{e.preventDefault();e.stopPropagation();hideBar();PP.ui.petMenu(p,e.clientX,e.clientY);};
    barPlace();
    if(keyboard)el.firstChild.focus({preventScroll:true});
    requestAnimationFrame(()=>{if(ring===el)el.classList.add('in');});
    PP.refreshInteractive();
  }
  window.addEventListener('keydown',e=>{
    if(!G.save||G.isle||e.isComposing||e.altKey||e.metaKey||e.ctrlKey||e.repeat||
       !isMini()||PP.ui.modalOpen()||pop||PP.JOURNEY?.busy())return;
    if((e.key==='ContextMenu'||e.shiftKey&&e.key==='F10')&&anchorPet()){
      const p=anchorPet();e.preventDefault();hideBar();
      PP.ui.petMenu(p,p.x,p.y-p.bodyH());
      const menu=document.querySelector('.menu');if(menu)menu.dataset.keyboard='true';
      return;
    }
    if(e.key==='Tab'&&e.target===document.body&&anchorPet()){
      e.preventDefault();showBar(anchorPet(),true);
    }
  });
  window.addEventListener('blur',hideBar);
  window.addEventListener('resize',barPlace);
  // 移动到纸签途中可以留住入口，透明的过道仍需穿透，不能拦住桌面的点击。
  PP.ringZone=(x,y)=>{
    if(!ring||x==null||!PP.seen(ring))return false;
    const r=ring.getBoundingClientRect();
    return x>=r.left&&x<r.right&&y>=r.top&&y<r.bottom;
  };
  const hoverBridge=(x,y)=>{
    if (!ring || !ringPet || x == null) return false;
    let x0 = ringPet.x - 20 * G.S, x1 = ringPet.x + 20 * G.S, y0 = ringPet.y - ringPet.bodyH() - 6, y1 = ringPet.y + 4;
    for (const b of ring.querySelectorAll('button')) { const r = b.getBoundingClientRect(); if (!r.width) continue; x0 = Math.min(x0, r.left); x1 = Math.max(x1, r.right); y0 = Math.min(y0, r.top); y1 = Math.max(y1, r.bottom); }
    return x > x0 - 10 && x < x1 + 10 && y > y0 - 10 && y < y1 + 10;
  };

  // 极简固定跟随主角，换同伴统一走名册。独立 2D 场景仍能查看各地活动。
  PP.pickPets = () => PP.ui.overview();

  // ---------- 天气：设置所在城市 ----------
  function cityPanel(){
    const s=S(),body=$('<div class="city">'+
      '<p class="lead">风景里的天气和日出日落会随当地变化。</p>'+
      '<div class="row"><input class="q" aria-label="城市名称" placeholder="城市名，如泰安或杭州"><button data-a="s">搜索</button></div>'+
      '<p class="now muted"></p><div class="res" role="status"></div>'+
      '<button data-a="clear">改用季节模拟</button>'+
      '<p class="sf-note">先查内置地名。需要联网时，搜索词或所选城市的坐标会发往 Open-Meteo。</p></div>');
    const res=body.querySelector('.res'),q=body.querySelector('.q'),clear=body.querySelector('[data-a=clear]');
    const now=()=>{body.querySelector('.now').textContent='当前 · '+PP.env.label();clear.disabled=!s.city;};
    q.value=s.city?.name||'';now();
    let request=0;
    const current=n=>n===request&&body.isConnected&&S()===s;
    q.oninput=()=>{request++;res.textContent='';};
    async function choose(c){
      if(!body.isConnected||S()!==s)return;
      const n=++request;
      PP.worldTime.change(()=>{s.city=c;s.weather='auto';});
      PP.save.soon();PP.syncTray?.(true);
      q.value=c.name;clear.disabled=false;
      res.textContent='正在获取天气…';
      try{
        await PP.env.refresh();
        if(!current(n))return;
        res.textContent='已设为'+c.name+(PP.env.liveError?'，'+PP.env.liveError:'。');
      }catch{
        if(!current(n))return;
        res.textContent='城市已保存，天气暂时无法更新。';
      }
      now();
    }
    async function search(){
      const n=++request,value=q.value.trim();
      if(!value){res.textContent='先写下想查的城市名。';q.focus();return;}
      res.textContent='正在查找…';
      try{
        const list=await PP.env.searchCity(value);
        if(!current(n))return;
        res.textContent=list.length?'':'没找到，试试只写城市名。';
        for(const c of list){
          const b=$('<button class="city-pick">'+esc(c.name)+' <span class="muted">'+esc(c.area||'')+'</span></button>');
          b.onclick=()=>{if(current(n))choose(c);};
          res.appendChild(b);
        }
      }catch{
        if(current(n))res.textContent='暂时无法联网，请稍后再试。';
      }
    }
    const page=PP.SETTINGS_FOLIO.attach(PP.ui.panel('天气与位置',body),'city');
    body.querySelector('[data-a=s]').onclick=search;
    clear.onclick=()=>{
      request++;
      PP.worldTime.change(()=>{s.city=null;s.weather='auto';});
      PP.save.soon();PP.syncTray?.(true);
      page.back();PP.ui.toast('天气已改用季节模拟。');
    };
    q.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();search();}});
    q.focus();
  }
  PP.cityPanel = cityPanel;

  // ---------- 菜单大小 ----------
  PP.MENU_SCALES = [[0.62, '很小'], [0.7, '小'], [0.8, '适中'], [0.9, '标准'], [1.05, '大']];
  function applyMenuScale() { document.documentElement.style.setProperty('--ms', String(S().menuScale || 0.8)); }
  PP.applyMenuScale = applyMenuScale;

  // ---------- 菜单：点别处就收起（点击会穿透到你的其他窗口） ----------
  let outsideSince = 0, watchedMenu=null;
  function menuWatch() {
    const menus = document.querySelectorAll('.menu');
    if(menus[0]!==watchedMenu){outsideSince=0;watchedMenu=menus[0];}
    if (!menus.length) return;
    const over=[...menus].some(m=>m.matches(':hover')||(m.dataset.keyboard&&m.contains(document.activeElement)));
    if (over) { outsideSince = 0; return; }
    if (!outsideSince) outsideSince = performance.now();
    if (performance.now() - outsideSince > 2500) { PP.ui.closeMenu(); outsideSince = 0; }
  }
  if (api && api.onGlobalDown) api.onGlobalDown(() => {
    // 同一次右键的原生通知和页面事件顺序不固定。只允许收起点击前已经展开的菜单。
    const current=document.querySelector('.menu'),time=performance.now();
    setTimeout(() => {
      if (current?.isConnected && time-current.openedAt>130 &&
        ![...document.querySelectorAll('.menu')].some(m=>m.matches(':hover'))) PP.ui.closeMenu();
      if (pop && !pop.matches(':hover') && !(hud && hud.matches(':hover'))) hidePop();
    }, 30);
  });

  PP.modes = {
    init() {
      applyMenuScale(); buildHud(); window.addEventListener('keydown', (e) => { if (e.key === 'Escape'&&!e.isComposing&&e.keyCode!==229&&!e.defaultPrevented) hidePop(); });
      const touched=()=>{
        const bar=G.bar;
        if(!bar)return;
        bar.input=(bar.input||0)+1;
        const walk=bar.walkIn;
        if(walk?.gen&&walk.pet.gen===walk.gen){
          walk.pet.interrupt();walk.pet._resume=null;
        }
      };
      window.addEventListener('pointerdown',touched,true);window.addEventListener('keydown',touched,true);
      setInterval(barTick, 50); setInterval(menuWatch, 300); setFullFlag();
      // 先找任务栏空位，再在那一处开门。启动不等两秒轮询，慢系统最多多等约两百毫秒。
      if(S().mode==='mini'&&S().taskbar){
        PP.modes.initialDock=Promise.race([applyBar(),new Promise(done=>setTimeout(done,500))])
          .finally(()=>{PP.modes.initialDock=null;});
      }
    },
    drawOrb,hideBar,hidePop,barBounds,placeOrb,landed,showMap: () => PP.isle.gatePop(),
  };
})();
