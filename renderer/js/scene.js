// 桌面风景。15 个微缩场景与伙伴之家共用投影、生态点和水面命中。
// 每只动物在其中一个地方有自己的家（见 places.js），每天在各处觅食、玩、回家睡觉（见 eco.js）
// 画面跟着季节·节气、节日、天气、一天中的时刻变化；场景里的装饰可以自己重新布置。
// 显示模式：mini 极简（只留主角）/ band 小场景（任务栏上方一条）/ full 全屏
(function () {
  const PP = (window.PP = window.PP || {});
  const U = PP.U, G = PP.G;

  // 九个地方，一条路串起来（从左到右）
  const SCENES = {}; (PP.WORLD || []).forEach(([k, n]) => (SCENES[k] = { name: n, out: true }));
  const EXITS = {}, LINKS = {};
  const CH = PP.CHAIN || PP.WORLD.map((w) => w[0]);
  PP.WORLD.forEach(([k]) => { EXITS[k] = []; LINKS[k] = []; });
  CH.forEach((k, i) => { if (i > 0) { EXITS[k].push([-1, CH[i - 1]]); LINKS[k].push(CH[i - 1]); } if (i < CH.length - 1) { EXITS[k].push([1, CH[i + 1]]); LINKS[k].push(CH[i + 1]); } });
  // 套在父场景里的次场景：只有一个路牌回父场景；父场景里有个入口
  for (const [sub, parent] of Object.entries(PP.NEST || {})) { EXITS[sub] = [[-1, parent]]; LINKS[sub] = [parent]; LINKS[parent].push(sub); }
  if (SCENES.cave) SCENES.cave.out = false;
  if (SCENES.undergrove) SCENES.undergrove.out = false;
  PP.ROUTE = PP.WORLD.map((w) => w[0]);
  PP.LINKS = LINKS;
  // 两个地方之间要走几段路、下一站去哪
  const pathCache = {};
  function path(a, b) {
    const key = a + '>' + b; if (pathCache[key]) return pathCache[key];
    const prev = { [a]: null }, q = [a];
    while (q.length) { const c = q.shift(); if (c === b) break; for (const n of LINKS[c] || []) if (!(n in prev)) { prev[n] = c; q.push(n); } }
    const out = []; let c = b; if (!(b in prev)) return (pathCache[key] = [a, b]);
    while (c != null) { out.unshift(c); c = prev[c]; }
    return (pathCache[key] = out);
  }
  PP.hops = (a, b) => (a === b ? 0 : path(a, b).length - 1);
  PP.nextHop = (a, b) => (a === b ? b : path(a, b)[1] || b);
  PP.SCENES = SCENES; PP.EXITS = EXITS;
  // 每种动物的家在哪个场景
  PP.SCENE_FAV_OLD = { turtle: 'sea', crab: 'sea', octopus: 'sea', cat: 'farm', dog: 'farm', chick: 'farm', pig: 'farm', rabbit: 'meadow', hamster: 'meadow', fox: 'forest', hedgehog: 'forest', dragon: 'forest', frog: 'lake', duck: 'lake', capybara: 'lake', penguin: 'snow' };
  // 两大类：极简（只留主角）= 任务栏上 / 任务栏中；场景 = 小屋 / 小岛 / 风景
  const miniModes = window.petAPI?.platform === 'darwin'
    ? [['mini', '桌面边缘', '极简：主角在桌面边缘活动，避开程序坞']]
    : [['mini', '任务栏上', '极简：主角在任务栏上面溜达'], ['bar', '任务栏中', '极简：主角住进任务栏里，不挡图标']];
  PP.MODES = [...miniModes, ['house', '小屋', '场景：浮岛里的小屋'], ['isle', '浮岛', '场景：漫游浮空城堡，钓鱼、布置房间，穿过传送门去种菜'], ['band', '风景', '场景：各地的风景（森林、海边、雪原……），用地图换地方']];

  // 装饰：k → [名字, 室内?]
  const DECOR = {
    pine: ['松树'], oak: ['大树'], apple: ['苹果树'], bush: ['灌木'], flower: ['小花'], mushroom: ['蘑菇'], rock: ['石头'], stump: ['树桩'],
    lamp: ['路灯'], bench: ['长椅'], fence: ['栅栏'], hay: ['草垛'], reed: ['芦苇'], lily: ['荷叶'], snowman: ['雪人'], pumpkin: ['南瓜'],
    palm: ['椰子树'], cactus: ['仙人掌'], bamboo: ['竹子'],
  };
  PP.DECOR = DECOR;
  // 默认布置：树在后排、和家错开；小东西零星点缀，不挤在一起
  function defaultDecor(scene) {
    const L = (k, xs, v) => xs.map((x, i) => ({ k, x, v: v != null ? v : ((i * 37) % 10) / 10 }));
    const winter = PP.season() === 'winter';
    switch (scene) {
      case 'snow': return [...L('pine', [0.035, 0.27, 0.565, 0.975], 0.5), ...L('rock', [0.33, 0.705], 0.3), ...L('snowman', [0.42], 0.2)];
      case 'mountain': return [...L('pine', [0.04, 0.16, 0.56, 0.72], 0.4), ...L('rock', [0.27, 0.66], 0.5), ...L('bush', [0.39], 0.2)];
      case 'forest': return [...L('pine', [0.035, 0.205, 0.585, 0.785], 0.6), ...L('oak', [0.075, 0.68, 0.98], 0.4), ...L('bush', [0.17, 0.52, 0.9], 0.3), ...L('flower', [0.25, 0.44, 0.8], 0.6), ...L('lamp', [0.61], 0.1), ...(winter ? L('snowman', [0.92], 0.1) : [])];
      case 'lake': return [...L('pine', [0.02, 0.97], 0.6), ...L('oak', [0.6], 0.8), ...L('reed', [0.22, 0.38, 0.73], 0.2), ...L('lily', [0.18, 0.47, 0.56, 0.68], 0.5), ...L('rock', [0.2, 0.76], 0.3), ...L('bench', [0.62], 0.1), ...L('flower', [0.35, 0.71], 0.7)];
      case 'meadow': return [...L('oak', [0.04], 0.5), ...L('bush', [0.11, 0.4, 0.72], 0.3), ...L('flower', [0.08, 0.15, 0.28, 0.36, 0.55, 0.74, 0.84, 0.97], 0.5), ...L('bench', [0.5], 0.1)];
      case 'farm': return [...L('oak', [0.025], 0.4), ...L('fence', [0.06], 0.1), ...L('flower', [0.465, 0.62, 0.84], 0.7), ...L('lamp', [0.405], 0.1), ...(PP.env && PP.env.get().holiday && PP.env.get().holiday.id === 'halloween' ? L('pumpkin', [0.82]) : [])];
      case 'desert': return [...L('rock', [0.36, 0.86], 0.4), ...L('cactus', [0.05], 0.5)];
      case 'beach': return [...L('rock', [0.17], 0.4), ...L('palm', [0.97], 0.4)];
      case 'savanna': return [...L('rock', [0.06, 0.55], 0.4), ...L('bush', [0.26], 0.2)];
      case 'sea': return [...L('rock', [0.3, 0.78], 0.3)];
      case 'antarctic': return [];
      case 'cave': return [];
      case 'skyisle': case 'academy': case 'undergrove': return [];
      case 'jungle': return [...L('bush', [0.15, 0.38, 0.62], 0.4), ...L('flower', [0.2, 0.55], 0.5)];
    }
    return [];
  }
  const settings = () => G.save.settings;
  const decorOf = (scene) => settings().decor[scene] || defaultDecor(scene);

  // ---------- 几何 ----------
  function mode() { const m = (G.save && settings().mode) || 'band'; return m === 'full' ? 'band' : m; }
  function active() { return mode() === 'band'; }
  // 场景像素和宠物像素一样大（1 格 = G.S 屏幕像素），画面更细
  // 小场景：右下角一块竖着的矩形（宽 M 格、高 N 格，1 格 = 宠物的 1 个像素），贴着任务栏
  function vrect(u) {
    // 框在屏幕上的大小（像素）固定，和宠物大小无关；格子数 = 屏幕像素 / 场景像素
    const k = [0, 0.82, 1, 1.2][(G.save && settings().bgH) || 2] || 1, wpx = Math.round(320 * k * U.clamp((G.save && settings().size || 2) / 2, 0.8, 1.3) * U.clamp((G.save && settings().sceneZ) || 1, 0.6, 2.2));
    const M=Math.max(12,Math.min(Math.round(wpx*1.18/u),Math.floor((G.W-40)/u),Math.floor((G.H-40)/(.92*u))));
    const N=Math.round(M*.92);
    const ox = Math.max(0, Math.floor((G.W - 14) / u) - M), y0 = G.H - N * u - 2;
    return { M, N, ox, y0 };
  }
  function geo() {
    const m = mode();
    const u = Math.max(1, G.S);
    if (m !== 'band') return null;
    const v = vrect(u);
    return { m, y0: v.y0, H: v.N * u, u, vert: true, ox: v.ox, cols: v.M, x0: v.ox * u, W: v.M * u };
  }
  function height() { const g = geo(); return g ? g.H : 0; }
  function bandHeight() { return vrect(Math.max(1, G.S)).N * Math.max(1, G.S); }
  // 小场景里能走的横向范围（屏幕像素）和“最前排”的地面高度
  function vzone() { const g = geo(); if (!g || !L || G.isle) return null; if (L.room) return [(L.room.x0 + 10) * g.u, (L.room.x1 - 10) * g.u]; if (!L.v) return null; return [L.v.walk[0] * g.u, L.v.walk[1] * g.u]; }
  function vground() { const g = geo(); if (!g || !L || !L.v) return null; return g.y0 + (L.v.T3 - 2) * g.u; }
  function vdepth() { const g = geo(); if (!g || !L || !L.v) return 0; return Math.max(1, (L.v.T3 - 2 - (L.base + 1)) * g.u); }
  function vrectPx() { const g = geo(); return g ? { x0: g.x0, x1: g.x0 + g.W, y0: g.y0, y1: g.y0 + g.H } : null; }

  // 固定种子的伪随机
  function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

  // ---------- 静态层：画在一张和宠物同样像素大小的画布上（季节/节日/布置变了才重画） ----------
  let cache = null, key = '', L = null, inside = null; // inside: 正在看谁的家（物种） // L: 布局信息（地面行、热点、灯、装饰框、家…）
  let outside=null; // 只保留本次进屋前的街景，防止每出一次门都重新上传地形。
  function build(scene, g, env) {
    const A = PP.ART, u = g.u, H = g.H;
    const cols = Math.ceil(G.W / u), rows = Math.ceil(H / u);
    const P = new A.Pix(cols, rows);
    const R = rng(cols * 31 + rows + scene.length * 7);
    const full = g.m === 'full';
    const season = scene === 'snow' ? 'winter' : env.season, hol = env.holiday && env.holiday.id;
    const gh = Math.round(rows * (full ? 0.3 : 0.34));
    const gy = rows - gh, base = gy + 2;
    const lay = { cols, rows, gy, base, hots: [], lights: [], lanterns: [], xmas: [], boxes: [], items: [], season, hol, scene, full, water: null, spots: {}, homes: [] };
    PP.BIOMES[scene](P, lay, R, env);
    scatter(lay, R);
    // 自己布置的装饰
    decorOf(scene).forEach((d, i) => { const it = decorItem(d, lay, R); if (it) { it.decor = d; it.di = i; lay.items.push(it); } });
    // 路牌：只有套在别的场景里的次场景（洞穴）留一个“出去”的牌子；其它地方用场景按钮里的地图直接去
    for (const [side, to] of (PP.NEST && PP.NEST[scene] ? EXITS[scene] : [])) {
      const sg = A.sign(SCENES[to].name, season === 'winter');
      const c = side < 0 ? 16 : cols - 16, r = base + 3;
      lay.items.push({ s: sg, c, r });
      lay.hots.push({ x0: c - 14, y0: r - sg.h, x1: c + 14, y1: r + 1, tip: `${side < 0 ? '← ' : ''}回到${SCENES[to].name}${side > 0 ? ' →' : ''}`, go: to, sign: { x: c - 13, y: r - sg.h + 1, side, label: SCENES[to].name } });
    }
    // 从后往前贴
    lay.items.sort((a, b) => a.r - b.r);
    for (const it of lay.items) {
      // 显示不全的检查：东西顶上不能超出画面（小场景顶上还有一段渐隐，再多留几格），放不下就整体按比例缩小
      const room = it.r + 1 - (full ? 1 : 4);
      if (it.s.h > room && room >= 6) it.s = it.s.scaled(room / it.s.h);
      const bx = it.s.stamp(P, it.c, it.r + 1, 0.5, 1, !!it.flip);
      if (it.decor) lay.boxes.push({ i: it.di, x0: bx.x0, y0: bx.y0, x1: bx.x1, y1: bx.y1 });
      if (it.light) lay.lights.push({ x: bx.x0 + it.light[0], y: bx.y0 + it.light[1], w: it.light[2], h: it.light[3], r: 7 });
      if (it.top) lay.treeTop = [it.c, bx.y0];
      if (it.lantern) lay.lanterns.push([it.c + 3, bx.y0 + Math.round(it.s.h * 0.45)]);
    }
    // 小场景：顶上用抖动渐隐，和桌面自然衔接
    lightPass(P.d, P.w, P.h, lay.gy);
    if (!full && !lay.cave && !lay.under) for (let y = 0; y < 6; y++) for (let x = 0; x < cols; x++) if (!A.dith(x, y, (y + 1) / 7)) P.d[y * cols + x] = 0;
    PP.gradePix && PP.gradePix(P.d); return { cv: P.canvas(), lay };
  }
  // 生态位置与场景几何独立。缩放、摆件或从家中返回时，复用该地区当季的设施表。
  const ecology=new Map();
  function vbuild(scene, g, env) {
    const A = PP.ART, cols = 400, rows = 85, gh = Math.round(rows * 0.34), gy = rows - gh, base = gy + 2;
    const season = scene === 'snow' ? 'winter' : env.season;
    const dl = { cols, rows, gy, base, hots: [], lights: [], lanterns: [], xmas: [], boxes: [], items: [], season, hol: env.holiday && env.holiday.id, scene, full: false, water: null, spots: {}, homes: [] };
    const R = rng(cols * 31 + rows + scene.length * 7);
    const stamp=[scene,season,dl.hol||''].join('|');
    let region=ecology.get(scene);
    if(region?.stamp!==stamp){
      PP.BIOMES[scene](new A.Pix(cols,rows),dl,rng(cols*31+rows+scene.length*7),env);
      const homes=dl.homes.map(h=>({species:h.species}));
      const hots=dl.hots.filter(h=>h.door).map(({tip,go})=>({door:true,tip,go}));
      for(const [,to] of PP.NEST?.[scene]?EXITS[scene]:[])hots.push({label:SCENES[to].name,tip:'回到'+SCENES[to].name,go:to});
      region={stamp,homes,hots,spots:dl.spots};
      ecology.set(scene,region);
    }
    const {homes,hots,spots}=region;
    const decor = [];
    (settings().decor[scene] || []).forEach((d, i) => {
      if(d.k==='lily'){
        if(canPlant(scene,season))decor.push({s:A.lily(season),fx:d.x,fv:d.v,di:i,pond:true});
        return;
      }
      const it=decorItem(d,dl,R);
      if(it)decor.push({s:it.s,fx:d.x,fv:d.v??0,di:i,light:it.light});
    });
    return PP.VSCENE.build(scene, { u: g.u, H: g.H, ox: g.ox, cols: g.cols }, env, { homes, hots, spots, dims: { cols, rows, base }, decor });
  }
  // 地面上的零碎：前后错落，越靠前越大一点，避开小路、水和房子门口
  function scatter(lay, R) {
    const A = PP.ART, sc = lay.scene, s = lay.season, w = s === 'winter' || sc === 'snow';
    if (lay.under || lay.cave || lay.noScatter) return;
    const depth = lay.rows - lay.base - 2; if (depth < 4) return;
    const bad = (c, r) => (lay.path && Math.abs(r - lay.path) < 6) || (lay.water && r >= lay.water.y0 - 1 && r <= lay.water.y1 + 2) || lay.homes.some((h) => c > h.x0 - 4 && c < h.x1 + 4 && r < h.y1 + 6) || c < 30 || c > lay.cols - 30;
    // 一丛一丛地长，不是均匀撒满
    const groups = Math.round(lay.cols / (lay.full ? 28 : 85) * (sc === 'desert' || sc === 'beach' || w ? 0.5 : 1));
    for (let g = 0; g < groups; g++) {
      const gc = 30 + R() * (lay.cols - 60), gr = lay.base + 3 + Math.pow(R(), 0.9) * depth, m = 2 + Math.floor(R() * 4);
      const fl = R() < 0.5; // 这一丛主要是花还是草
      for (let i = 0; i < m; i++) {
        const c = Math.round(gc + (R() - 0.5) * 14), r = Math.round(Math.min(lay.rows - 1, gr + (R() - 0.5) * 4));
        if (bad(c, r)) continue;
        const k = R(), big = lay.full && (r - lay.base) / depth > 0.5;
        let sp = null;
        if (sc === 'desert') sp = k < 0.6 ? A.rock(2, R, false, '#c8a070') : A.grassTuft('autumn', R);
        else if (sc === 'beach') sp = k < 0.5 ? A.rock(1, R, false, '#e8d8c0') : null;
        else if (w) sp = k < 0.3 ? A.rock(2, R, true) : A.grassTuft('winter', R);
        else if (i === 0 && k < 0.3) sp = big ? A.bush(4 + Math.floor(R() * 2), s, R, sc === 'forest' ? '#c8283a' : null) : A.rock(2 + Math.floor(R() * 2), R, false);
        else sp = fl && k < 0.6 ? A.flower(s, R) : A.grassTuft(s, R, big && k > 0.7);
        if (sp) lay.items.push({ s: sp, c, r });
      }
    }
  }
  // 家里面
  function buildInside(sp, scene, g, env) {
    // 新画风：小窝也是一块微缩模型（和小场景一样的光影和描边）
    if (PP.DHOMES && PP.DMAPS && PP.VSCENE) {
      try {
        const key = 'home:' + sp; PP.DMAPS[key] = PP.DHOMES.make(sp);
        const r = PP.VSCENE.build(key, { u: g.u, H: g.H, ox: g.ox, cols: g.cols }, env, { homes: [], hots: [{ tip: '← 出去', leave: true }], spots: { door:{},bed:{},eat:{},play:{},treasure:{} }, dims: { cols: 400, rows: 85, base: 58 }, decor: [] });
        r.lay.inside = sp; r.lay.scene = scene;
        return r;
      } catch (e) { console.error(e); }
    }
    const A = PP.ART, u = g.u, cols = Math.ceil(G.W / u), rows = Math.ceil(g.H / u), full = false;
    // 屋子像一个剖开的小房子：摆在小场景那块地方的下面，上面盖个屋顶
    const rw = g.cols, ox = g.ox;
    const rh = Math.min(rows - 30, Math.max(90, Math.round(rw * 0.78))), top = rows - rh;
    const gh = Math.round(rh * (full ? 0.32 : 0.38)), gy = rh - gh, base = gy + 2;
    const season = scene === 'snow' ? 'winter' : env.season;
    const lay = { cols: rw, rows: rh, gy, base, hots: [], lights: [], lanterns: [], xmas: [], boxes: [], items: [], season, scene, full, water: null, spots: {}, homes: [], inside: sp };
    const Q = new A.Pix(rw, rh);
    PP.INTERIOR[sp](Q, lay, rng(cols * 7 + sp.length), env);
    lay.items.sort((a, b) => a.r - b.r);
    for (const it of lay.items) { if (it.s.h > it.r && it.r >= 6) it.s = it.s.scaled(it.r / it.s.h); const bx = it.s.stamp(Q, it.c, it.r + 1, 0.5, 1); if (it.light) lay.lights.push({ x: bx.x0 + it.light[0], y: bx.y0 + it.light[1], w: it.light[2], h: it.light[3], r: 7, col: it.col }); }
    const P = new A.Pix(cols, rows);
    if (full) P.rect(0, 0, cols, rows, '#1a1418');
    // 外框 + 影子
    P.rect(ox + 3, top + 3, rw, rh, '#00000055');
    Q.stamp(P, ox, top, 0, 0);
    P.rect(ox - 2, top, 2, rh, '#2a2026'); P.rect(ox + rw, top, 2, rh, '#2a2026');
    // 屋顶：一片片瓦（剖面），屋脊上一根烟囱
    const rf = Math.min(top - 2, Math.round(rw * 0.22)), rc = ox + rw / 2, roof = ['#7a3a2e', '#94493a', '#ac5a46', '#c27058'];
    const den = /洞|窝|巢|穴|窟|泉|叶/.test(PP.HOME_NAME[sp] || '');
    if (den) { // 洞、窝：上面是一个长满草的小土坡
      const gc = PP.ART.LEAF ? ['#3f7c30', '#4f9438', '#68ae46', '#8ece62'] : roof, soil = ['#5a3e2c', '#6a4a34'];
      for (let y = 0; y < rf; y++) { const half = (rw / 2 + 3) * Math.sqrt(1 - ((rf - y) / rf) ** 2), yy = top - rf + y; for (let x = Math.floor(rc - half); x <= Math.ceil(rc + half); x++) { const n = PP.ART.hash(x, yy, 3); P.set(x, yy, y < rf - 3 ? (season === 'winter' ? (n < 0.2 ? '#dce6f2' : '#ffffff') : gc[n < 0.15 ? 0 : n < 0.5 ? 1 : n < 0.85 ? 2 : 3]) : soil[n < 0.5 ? 0 : 1]); } }
    } else for (let y = 0; y < rf; y++) { const half = (rw / 2 + 4) * (y + 1) / rf, yy = top - rf + y; for (let x = Math.floor(rc - half); x <= Math.ceil(rc + half); x++) { const edge = Math.abs(x - rc) > half - 2; P.set(x, yy, edge ? '#3a2020' : roof[((Math.floor((x - rc + 400) / 4) + y) % 4 === 0 || y % 4 === 3) ? 0 : (x < rc ? 3 : 1) - (y % 4 === 2 ? 1 : 0)]); } }
    if (!den) P.rect(ox - 6, top - 2, rw + 12, 2, '#3a2020');
    const chx = Math.round(rc + rw * 0.22), chy = top - Math.round(rf * 0.55); if (!den) { P.rect(chx, chy - 12, 7, 12, '#8a5a4a'); P.rect(chx - 1, chy - 13, 9, 2, '#5a3a34'); P.rect(chx + 1, chy - 9, 2, 6, '#a06a56'); lay.chimneyIn = [chx + 3, chy - 14]; }
    // 坐标挪到整张画布上
    const sh = (o) => { if (!o) return o; if (o.c != null) o.c += ox; if (o.r != null) o.r += top; return o; };
    Object.values(lay.spots).forEach(sh);
    lay.lights.forEach((l) => { l.x += ox; l.y += top; });
    lay.cols = cols; lay.rows = rows; lay.gy += top; lay.base += top; lay.room = { x0: ox, x1: ox + rw, top };
    const d = lay.door || { c: 22, top: gy - 20 };
    lay.hots.push({ x0: ox + d.c - 9, y0: top + d.top, x1: ox + d.c + 9, y1: lay.gy + 1, tip: '← 出去', leave: true });
    const sg = A.sign('出去', season === 'winter'), c = ox + rw - 16, r = lay.base + 3;
    sg.stamp(P, c, r + 1, 0.5, 1);
    lay.hots.push({ x0: c - 14, y0: r - sg.h, x1: c + 14, y1: r + 1, tip: '回到外面', leave: true, sign: { x: c - 13, y: r - sg.h + 1, side: 1, label: '出去' } });
    if (lay.steam) sh(lay.steam);
    lay.bubblesX = lay.bubbles ? [ox, rw] : null;
    lightPass(P.d, P.w, P.h, lay.gy); PP.gradePix && PP.gradePix(P.d); return { cv: P.canvas(), lay };
  }
  // 装饰 → 精灵
  function decorItem(d, lay, R) {
    const A = PP.ART, s = lay.season, w = s === 'winter', v = d.v || 0, c = Math.round(d.x * lay.cols);
    const room = Math.max(16, lay.base - 3), z = lay.full ? 1.35 : 1;
    const tall = (n) => Math.min(room, Math.round(n * z));
    const back = lay.base + Math.round(v * 2), front = lay.base + 3 + Math.round(v * Math.max(1, lay.rows - lay.base - 6));
    switch (d.k) {
      case 'pine': return { s: A.pine(tall(42 + v * 22), s, R, w || lay.scene === 'snow'), c, r: back, top: true, lantern: true };
      case 'oak': return { s: A.broadleaf(tall(38 + v * 16), s, R, v > 0.6 ? 'birch' : v > 0.3 && s === 'autumn' ? 'maple' : 'oak'), c, r: back, lantern: true };
      case 'apple': return { s: A.broadleaf(tall(36 + v * 10), s, R, 'apple'), c, r: back, lantern: true };
      case 'palm': return { s: A.palm(tall(40 + v * 12), R), c, r: back };
      case 'cactus': return { s: A.cactus(tall(16 + v * 12), R), c, r: back + 2 };
      case 'bamboo': return { s: A.bamboo(tall(34 + v * 14), s, R), c, r: back };
      case 'bush': return { s: A.bush(Math.round((5 + v * 3) * z), s, R), c, r: back + 2 };
      case 'flower': return { s: A.flower(s, R), c, r: front };
      case 'mushroom': return { s: A.mushrooms(s), c, r: back + 3 };
      case 'rock': return { s: A.rock(Math.round((3 + v * 4) * z), R, w || lay.scene === 'snow'), c, r: back + 3 };
      case 'stump': return { s: A.stump(w), c, r: back + 2 };
      case 'lamp': return { s: A.lamp(w), c, r: back + 1, light: [1, 2, 6, 4] };
      case 'bench': return { s: A.bench(w), c, r: back + 2 };
      case 'fence': return { s: A.fence(24, w), c, r: back + 1 };
      case 'hay': return { s: A.hayBale(w), c, r: back + 2 };
      case 'reed': return { s: A.reeds(Math.round(14 * z), s), c, r: back + 1 };
      case 'lily': return lay.water && !lay.water.ice ? { s: A.lily(s), c, r: Math.round(lay.water.y0 + (lay.water.y1 - lay.water.y0) * (0.35 + v * 0.4)) } : null;
      case 'snowman': return { s: A.snowman(), c, r: back + 3 };
      case 'pumpkin': return { s: A.pumpkin(), c, r: front };
    }
    return null;
  }
  // 兼容旧代码
  const BIG = {};

  // ---------- 动态层 ----------
  const fxs = []; // 天气粒子（雨、雪、烟花、落叶…）
  let flash = 0, nextBolt = 6, fadeTo = null, hover = null;
  let bats = [], nextRocket = 2, birds = [], nextBirds = 20, fish = null, ripples = [], lampsOff = {}, shoot = null;
  let fogCv = null;
  // 画面精修：天光从上面打下来——所有东西朝天的那一圈亮边（树冠、屋顶、山头），地面越往前越深一点，有景深
  function lightPass(d, w, h, gy) {
    const lit = (v, k, tr, tg, tb) => { const r = v & 255, g = (v >>> 8) & 255, b = (v >>> 16) & 255; return ((v >>> 24) << 24 | (Math.round(b + (tb - b) * k) << 16) | (Math.round(g + (tg - g) * k) << 8) | Math.round(r + (tr - r) * k)) >>> 0; };
    const src = d.slice();
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x, v = src[i]; if (!(v >>> 24)) continue;
      const up = y > 0 ? src[i - w] >>> 24 : 255, up2 = y > 1 ? src[i - 2 * w] >>> 24 : 255;
      if (!up) d[i] = lit(v, 0.2, 255, 246, 222);
      else if (!up2) d[i] = lit(v, 0.08, 255, 246, 222);
      if (gy && y > gy + 2) { const k = Math.min(1, (y - gy - 2) / Math.max(6, h - gy - 2)) * 0.12; d[i] = lit(d[i], k, 58, 40, 70); }
    }
  }

  function skyCols(e) {
    const W = e.fx, ph = e.time.phase;
    let top = { dawn: '#f6b0a0', day: '#7fc8f8', dusk: '#f08a60', night: '#0e1433' }[ph];
    let bot = { dawn: '#ffe3b8', day: '#d5efff', dusk: '#6a5ca8', night: '#28305f' }[ph];
    const grey = Math.min(0.7, W.cloud * 0.4 + W.rain * 0.35 + W.snow * 0.3 + W.fog * 0.3);
    if (grey > 0) { top = mix(top, ph === 'night' ? '#1c2030' : '#7a8494', grey); bot = mix(bot, ph === 'night' ? '#2a2e3c' : '#b4bcc6', grey); }
    return PP.gradeHex ? [PP.gradeHex(top), PP.gradeHex(bot)] : [top, bot];
  }
  function mix(a, b, t) {
    const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
    const r = Math.round(((pa >> 16) & 255) * (1 - t) + ((pb >> 16) & 255) * t), g = Math.round(((pa >> 8) & 255) * (1 - t) + ((pb >> 8) & 255) * t), bl = Math.round((pa & 255) * (1 - t) + (pb & 255) * t);
    return '#' + ((1 << 24) | (r << 16) | (g << 8) | bl).toString(16).slice(1);
  }

  function ensure() {
    const g = geo(); if (!g) return null;
    const s = settings(), scene = SCENES[s.scene] ? s.scene : 'forest', e = PP.env.at(scene);
    if (inside && !PP.DHOMES && !(PP.INTERIOR && PP.INTERIOR[inside])) inside = null;
    const k = [scene, inside || '', g.m, G.W, g.H, g.u, g.ox, g.cols, PP.KT && PP.KT.ready ? 'kt' : '', e.season, e.holiday ? e.holiday.id : '', JSON.stringify(s.decor[scene] || 0), s.ownerName, PP.ownSpecies ? PP.ownSpecies(scene).join(',') : ''].join('|');
    if(k!==key){
      dropFocus();
      let r;
      if(inside)r=buildInside(inside,scene,g,e);
      else if(outside?.key===k)r=outside;
      else r=vbuild(scene,g,e);
      cache=r.cv;L=r.lay;key=k;lampsOff={};
      if(!inside)outside=null;
      PP.VSCENE.reset();
      if(L.chimneyIn)L.chimney=L.chimneyIn;
    }
    return { g, e, scene };
  }

  // 场景按钮点一下：把场景画面藏起来（动物还在），再点一下显示
  const hidden = () => !!(G.save && settings().sceneHidden && !inside);
  function render(ctx) { if (hidden()) return; renderInner(ctx); }
  PP.sceneFade = () => 1;
  // 与地图缩略图共用桌面地台的昼夜底图。晨昏只在预制图间叠色，不重传网格。
  function drawPlate(ctx,day,lay,e,x,y,w,h){
    const night=lay.cvN,light=PP.HORIZON?.paperLight?.(e,lay.scene||view());
    const k=lay.dark?1:!light?(e.time.phase==='night'?1:0):Math.min(1,light.night+
        light.twilight*(light.morning?.217:.316)+.145*light.cloud*light.day);
    if(night&&k>.998){ctx.drawImage(night,x,y,w,h);return;}
    ctx.drawImage(day,x,y,w,h);
    if(night&&k>.002){
      ctx.save();ctx.globalAlpha=k;
      ctx.drawImage(night,x,y,w,h);ctx.restore();
    }
  }
  function renderInner(ctx) {
    if (!G.save) return;
    const st = ensure(); if (!st) return;
    const { g, e, scene } = st, u = g.u, y0 = g.y0, W = G.W, t = G.t, F = e.fx;
    const out = SCENES[scene].out && !inside && !L.under, ph = e.time.phase, night = ph === 'night';
    const R = (x, y, col, w = 1, h = 1) => { ctx.fillStyle = col; ctx.fillRect(Math.round(x) * u, y0 + Math.round(y) * u, w * u, h * u); };
    ctx.save();
    ctx.beginPath();ctx.rect(g.x0,y0,g.W,g.H);ctx.clip();
    ctx.imageSmoothingEnabled = false;
    const sc=cache.px||u;
    drawPlate(ctx,cache,L,e,cache.ox||0,y0,cache.width*sc,cache.height*sc);
    if (L.v) { ctx.save(); ctx.beginPath(); ctx.rect(g.x0, y0, g.W, g.H); ctx.clip(); PP.VSCENE.anim(ctx, L, g, e, t, R); ctx.restore(); }

    // 湖：波光、倒影里的涟漪、跳起来的鱼
    if (L.water && !L.water.ice) {
      ctx.fillStyle = 'rgba(255,255,255,.7)';
      for (let x = 0; x < L.cols; x += 11) { const o = Math.round(Math.sin(t * 1.3 + x / 7) * 2), yy = L.water.y0 + 1 + ((x * 7) % Math.max(1, L.water.y1 - L.water.y0 - 2)); ctx.fillRect((x + o) * u, y0 + yy * u, 3 * u, u); }
      for (const r of ripples) { const a = 1 - r.t / r.max, rr = 1 + r.t * 6; ctx.globalAlpha = a * 0.8; R(r.x - rr, r.y, '#e6f6ff', 1, 1); R(r.x + rr, r.y, '#e6f6ff', 1, 1); R(r.x - rr * 0.6, r.y - 1, '#e6f6ff', 1, 1); R(r.x + rr * 0.6, r.y - 1, '#e6f6ff', 1, 1); ctx.globalAlpha = 1; }
      if (fish) { const a = fish.t / fish.max, fx = fish.x + (a - 0.5) * 10 * fish.dir, fy = fish.y - Math.sin(a * Math.PI) * 9; R(fx, fy, '#ff9a4a', 3, 2); R(fx - 2 * fish.dir, fy, '#e8751a', 1, 2); }
      if (e.holiday && e.holiday.id === 'dragon') { const bx = ((t * 6) % (L.cols + 40)) - 20, by = L.water.y0 + 2; R(bx, by + 1, '#c8552a', 16, 2); R(bx + 15, by - 1, '#e8c03a', 2, 2); R(bx + 16, by - 2, '#c8552a', 2, 1); for (let i = 0; i < 4; i++) R(bx + 3 + i * 3, by - 1 + (Math.floor(t * 4 + i) % 2), '#ffd890', 1, 2); }
    }
    // 草地的风车（风大转得快）
    // 风车：四片带格子帆布的叶片（木梁 + 一格一格的帆布，帆布受光面亮、背光面暗），中间是铁轮毂
    if (L.windmill) {
      const [mx, my] = L.windmill, a0 = t * (0.6 + F.wind * 0.9), N = 12;
      for (let k = 0; k < 4; k++) {
        const a = a0 + (k * Math.PI) / 2, ca = Math.cos(a), sa = Math.sin(a), px = -sa, py = ca;
        for (let j = 1; j <= N; j++) {
          const x = mx + ca * j, y = my + sa * j;
          R(Math.round(x), Math.round(y), '#5a3a24');
          if (j > 2) for (let q = 1; q <= 3; q++) { const lat = j % 3 === 0 || q === 3; R(Math.round(x + px * q), Math.round(y + py * q), lat ? '#8a6a4a' : (sa > 0 ? '#e8dcc4' : '#fbf4e2')); }
        }
      }
      R(mx - 1, my - 1, '#3a3440', 3, 3); R(mx, my, '#a8a0b0');
    }
    // 温泉冒热气
    if (L.spring) for (let k = 0; k < 7; k++) { const a = ((t * 0.35 + k / 7) % 1); ctx.globalAlpha = 0.55 * (1 - a); R(L.spring.c - 6 + k * 2 + Math.round(Math.sin(t * 1.5 + k) * 1.5 - F.wind * a * 4), L.spring.r - Math.round(a * 12), '#ffffff', 2, 2); ctx.globalAlpha = 1; }
    // 冰窟窿：水面一闪一闪
    if (L.icehole && Math.floor(t * 2) % 3 === 0) R(L.icehole.c - 1, L.icehole.r, '#7ab8e8', 2, 1);
    // 海底：一群群小鱼游过、泡泡往上冒、水面的光斑晃动
    if (L.under && !L.v) {
      for (let k = 0; k < 4; k++) {
        const dir = k % 2 ? 1 : -1, sp = 8 + k * 3, span = L.cols + 80, x0 = ((t * sp + k * 211) % span) - 40, fx = dir > 0 ? x0 : L.cols - x0;
        const fy = L.gy * (0.25 + k * 0.17) + Math.sin(t * 0.7 + k) * 3, col = ['#ffcf33', '#ff8a5a', '#9fe0ff', '#ffffff'][k];
        for (let j = 0; j < 5 + k; j++) { const jx = fx - dir * (j % 3) * 5 - dir * Math.floor(j / 3) * 2, jy = fy + ((j * 5) % 7) - 3 + Math.round(Math.sin(t * 3 + j) * 0.6); R(jx, jy, col, 2, 1); R(jx - dir, jy, col); R(jx - dir * 2, jy - 1, col); R(jx - dir * 2, jy + 1, col); if (dir > 0) R(jx + 1, jy, '#1a2a3a'); else R(jx, jy, '#1a2a3a'); }
      }
      for (let k = 0; k < 18; k++) { const a = ((t * 0.12 + k / 18) % 1), bx = (k * 97) % L.cols + Math.round(Math.sin(t * 1.6 + k) * 1.5), by = L.base - a * (L.base + 4); ctx.globalAlpha = 0.85; R(bx, by, '#e6f6ff'); if (k % 4 === 0) R(bx + 1, by - 1, '#ffffff'); ctx.globalAlpha = 1; }
      ctx.globalAlpha = 0.18; for (let x = 0; x < L.cols; x += 9) { const o = Math.round(Math.sin(t * 0.9 + x / 13) * 3); R(x + o, 2 + ((x * 3) % 5), '#ffffff', 4, 1); } ctx.globalAlpha = 1;
    }
    // 家里：湖底冒泡泡、温泉冒热气
    if (L.bubbles) for (let k = 0; k < 14; k++) { const a = ((t * 0.18 + k / 14) % 1), bx = (L.bubblesX ? L.bubblesX[0] + (k * 53) % L.bubblesX[1] : (k * 53) % L.cols) + Math.round(Math.sin(t * 2 + k) * 1.5); R(bx, L.gy - a * (L.gy - (L.room ? L.room.top : 0)), a > 0.9 ? '#ffffff' : '#bfe6ff', 1, 1); if (k % 3 === 0) R(bx + 1, L.gy - a * (L.gy - (L.room ? L.room.top : 0)) - 1, '#e6f6ff'); }
    if (L.steam) for (let k = 0; k < 16; k++) { const a = ((t * 0.3 + k / 16) % 1); ctx.globalAlpha = 0.5 * (1 - a); R(L.steam.c - L.steam.w / 2 + (k * 37) % L.steam.w + Math.round(Math.sin(t + k) * 2), L.steam.r - a * 30, '#ffffff', 3, 2); ctx.globalAlpha = 1; }
    // 动物们的家：谁在里面、在干嘛（睡觉冒 zZ，夜里醒着会看到一对亮眼睛）
    if (PP.eco) PP.eco.renderHomes(ctx, R, L, e, t);
    // 灯笼（春节 / 元宵 / 中秋）
    const festLantern = e.holiday && ['spring', 'lantern', 'midautumn'].includes(e.holiday.id);
    if (festLantern) for (const [lx, ly] of L.lanterns) { const sw = Math.round(Math.sin(t * 1.6 + lx) * (0.6 + F.wind * 0.5)); R(lx + sw, ly, '#3a2010', 1, 2); R(lx - 1 + sw, ly + 2, e.holiday.id === 'midautumn' ? '#ffb040' : '#d9262b', 3, 3); R(lx + sw, ly + 5, '#ffd84a', 1, 1); }
    // 烟囱冒烟（风大时斜着飘）
    if (L.chimney) for (let i = 0; i < 6; i++) { const a = ((t * 0.5 + i / 6) % 1); R(L.chimney[0] + Math.round(Math.sin(t + i) * 1.5 + a * (3 + F.wind * 8)), L.chimney[1] - Math.round(a * (14 - F.wind * 3)), `rgba(220,220,230,${0.6 * (1 - a)})`, 2, 2); }

    // 调色：清晨 / 傍晚 / 夜里 / 阴雨（只染场景本身）
    ctx.save(); ctx.globalCompositeOperation = 'source-atop';
    const light=PP.HORIZON?.paperLight?.(e,scene);
    if(light&&!L.dark&&!L.under){
      // 亮暗由两张预制底图过渡，薄暮和天气只留一层环境色。桌宠、文字与提醒保持可读。
      const wash=(a,color)=>{
        if(a<=.001)return;
        ctx.globalAlpha=Math.min(1,a);ctx.fillStyle=color;ctx.fillRect(g.x0,y0,g.W,g.H);
      };
      wash(light.twilight*(out?.101:.061),light.evening);
      if(!L.cvN)wash(light.night*(out?.49:.22),light.sky);
      if(out)wash(light.cloud*(.053+.086*light.day),light.shade);
    }
    ctx.restore();
    // 屋内剖面上方和真正镂空的窗洞，仍看得见所在地区的山河与昼夜。
    if(L.v&&PP.DIORAMA_SKY){
      const backdrop=PP.DIORAMA_SKY.draw(L.v,scene,e);
      ctx.save();ctx.globalCompositeOperation='destination-over';
      PP.DIORAMA_SKY.drift(ctx,g,backdrop,t,F.wind||0);
      ctx.drawImage(backdrop.cv,g.x0,y0,g.W,g.H);ctx.restore();
    }
    // 雾在天色之后盖上，雷光只在场景里生效。
    if (out && F.fog) drawFog(ctx, g, F, t, ph,light?.fog);
    ctx.save(); ctx.globalCompositeOperation = 'source-atop';
    if (flash > 0 && out) { ctx.globalAlpha = Math.min(0.55, flash); ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, W, G.H); }
    ctx.restore();

    // 灯：天暗了亮起来（画在调色之后，所以是亮的）
    const level=L.cave||L.dark?1:(light?.lantern??(night||ph==='dusk'?1:0));
    const dark=level>.087;
    ctx.save(); if (L.v) { ctx.beginPath(); ctx.rect(g.x0, y0, g.W, g.H); ctx.clip(); }
    L.lights.forEach((l, i) => {
      if (lampsOff[i]) return;
      ctx.globalAlpha=l.always?1:Math.min(1,level*1.741);
      if (l.win) { if (!dark) return; R(l.x, l.y, '#ffd27a', l.w, l.h); R(l.x + 3, l.y, '#5a3a24', 1, l.h); R(l.x, l.y + 2, '#5a3a24', l.w, 1); }
      else if (!dark && !l.always) return;
      const radius=L.v?Math.max(9,(l.r+l.w)*g.W/340):(l.r+l.w)*u;
      glow(ctx,(l.x+l.w/2)*u,y0+(l.y+l.h/2)*u,radius,l.col||'#ffd27a',(.43+Math.sin(t*3+l.x)*.04)*(l.always?1:level));
      if(!l.win&&!L.v)R(l.x,l.y,l.col||'#ffe08a',l.w,l.h);
    });
    ctx.restore();
    if (festLantern && dark) for (const [lx, ly] of L.lanterns) { glow(ctx, (lx + 0.5) * u, y0 + (ly + 3.5) * u, 6 * u, '#ff6040', 0.5); R(lx - 1, ly + 2, e.holiday.id === 'midautumn' ? '#ffd070' : '#ff4a3a', 3, 3); }
    if (e.holiday && e.holiday.id === 'xmas') {
      L.xmas.forEach(([x, y], i) => { if (Math.floor(t * 2 + i) % 3) R(x, y, ['#ff4a4a', '#ffd84a', '#5ad1ff', '#7be07b'][i % 4]); });
      if (L.treeTop) { R(L.treeTop[0] - 1, L.treeTop[1] - 2, '#ffd84a', 3, 1); R(L.treeTop[0], L.treeTop[1] - 3, '#ffd84a', 1, 3); }
    }
    // 萤火虫（夏天晚上、没下雨）
    if (out && !L.v && e.season === 'summer' && dark && !F.rain) for (let i = 0; i < 10; i++) { const fx = (Math.sin(t * 0.3 + i * 7.1) * 0.5 + 0.5) * L.cols, fy = L.gy - 4 - (Math.sin(t * 0.7 + i * 3.3) * 0.5 + 0.5) * Math.min(20, L.gy); if (Math.sin(t * 2.5 + i) > 0) R(fx, fy, '#f6ff8a'); }
    labels(ctx, g, L);
    if (G.editing) drawEditOverlay(ctx, g);
    ctx.restore();
  }

  // 雾：低分辨率画布上画柔和的圆团，放大后自然就是软的
  function drawFog(ctx, g, F, t, ph,localTint) {
    const fw = Math.max(32, Math.round(g.W / 8)), fh = Math.max(12, Math.round(g.H / 8));
    if (!fogCv || fogCv.width !== fw || fogCv.height !== fh) { fogCv = document.createElement('canvas'); fogCv.width = fw; fogCv.height = fh; }
    const c = fogCv.getContext('2d'); c.clearRect(0, 0, fw, fh);
    // 雾带横过后山和树腰，留下近处的小路、门牌和伙伴。夜里只反射冷色天光。
    const tint = localTint || {dawn:'238,217,213', dusk:'226,173,166', night:'102,133,180'}[ph] || '211,231,239';
    const haze = a => 'rgba(' + tint + ',' + a + ')';
    const r = rng(19), sp = .86 + (F.wind || 0) * 1.12;
    for (let i = 0; i < 12; i++) {
      const rad = fh * (.28 + r() * .51), y = fh * (.21 + r() * .42);
      const x = ((r() * (fw + rad * 2) + t * sp * (.55 + r())) % (fw + rad * 2)) - rad;
      c.save(); c.translate(x, y); c.scale(1, .172 + r() * .25);
      const gr = c.createRadialGradient(0, 0, 0, 0, 0, rad);
      gr.addColorStop(0, haze(.175 + r() * .133)); gr.addColorStop(1, haze(0));
      c.fillStyle = gr; c.fillRect(-rad, -rad, rad * 2, rad * 2); c.restore();
    }
    const lg = c.createLinearGradient(0, 0, 0, fh);
    for (const [y,a] of [[0,0],[.19,.052],[.39,.214],[.53,.168],[.74,.062],[1,.012]]) lg.addColorStop(y,haze(a));
    c.fillStyle = lg; c.fillRect(0, 0, fw, fh);
    ctx.save(); ctx.globalCompositeOperation = g.m === 'full' ? 'source-over' : 'source-atop'; ctx.imageSmoothingEnabled = true;
    ctx.globalAlpha = Math.max(0, Math.min(1, F.fog));
    ctx.drawImage(fogCv, g.x0, g.y0, g.W, g.H); ctx.restore();
  }

  function glow(ctx, x, y, r, col, a) {
    const gr = ctx.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = gr; ctx.fillRect(x - r, y - r, r * 2, r * 2); ctx.restore();
  }

  function drawSkyBodies(ctx, g, e, R) {
    const t = G.t, ph = e.time.phase, F = e.fx, cols = Math.ceil(G.W / g.u), rows = Math.ceil(G.H / g.u);
    const clearish = F.cloud < 0.6 && !F.rain && !F.snow;
    if (ph === 'night' && clearish) {
      const r = rng(cols + 5);
      for (let i = 0; i < cols / 4; i++) { const x = r() * cols, y = r() * rows * 0.55, p = r() * 9; if (Math.sin(t * (0.6 + r()) + p) > -0.3) R(x, y, i % 7 ? '#fff6c2' : '#ffffff'); }
      const big = e.holiday && e.holiday.id === 'midautumn', mr = big ? 9 : 6, mx = cols * 0.78, my = rows * 0.14;
      if (big) { ctx.globalAlpha = 0.15; ctx.fillStyle = '#fff3b0'; ctx.beginPath(); ctx.arc(mx * g.u, my * g.u, mr * g.u * 2.2, 0, 7); ctx.fill(); ctx.globalAlpha = 1; }
      for (let yy = -mr; yy <= mr; yy++) for (let xx = -mr; xx <= mr; xx++) if (xx * xx + yy * yy <= mr * mr && (big || (xx - 3) * (xx - 3) + (yy + 2) * (yy + 2) > mr * mr * 0.8)) R(mx + xx, my + yy, '#fff3b0');
      if (shoot) { const a = shoot.t / shoot.max; for (let k = 0; k < 8; k++) { ctx.globalAlpha = (1 - k / 8) * (1 - a); R(shoot.x + (a * 60 - k) * 1, shoot.y + (a * 60 - k) * 0.45, '#ffffff'); } ctx.globalAlpha = 1; }
    } else if (ph !== 'night' && clearish) {
      const h = e.time.hour, aa = U.clamp((h - 6) / 12.5, 0, 1);
      const sx = cols * (0.1 + aa * 0.8), sy = rows * (0.5 - Math.sin(aa * Math.PI) * 0.38), sr = 5;
      ctx.globalAlpha = 0.18; ctx.fillStyle = '#fff2b0'; ctx.beginPath(); ctx.arc(sx * g.u, sy * g.u, sr * g.u * 2.4, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
      for (let yy = -sr; yy <= sr; yy++) for (let xx = -sr; xx <= sr; xx++) if (xx * xx + yy * yy <= sr * sr) R(sx + xx, sy + yy, ph === 'day' ? '#fff2a0' : '#ffb070');
    }
    // 云：云量越大越多越灰，风越大飘得越快
    const n = Math.round(3 + F.cloud * 10), darkc = F.rain || F.snow || F.storm;
    const col = darkc ? '#8a94a4' : ph === 'night' ? '#3a4470' : ph === 'dusk' ? '#ffc0a0' : '#ffffff';
    const r = rng(77), speed = 0.6 + F.wind * 1.4;
    for (let i = 0; i < n; i++) {
      const w = 14 + Math.floor(r() * 22), y = rows * (0.04 + r() * 0.3), x = ((r() * cols + t * speed * (0.6 + r() * 0.8)) % (cols + 60)) - 40;
      R(x, y, col, w, 3); R(x + 3, y - 2, col, w - 8, 2); R(x + w * 0.4, y - 4, col, w * 0.35, 2);
      if (darkc) R(x + 2, y + 3, mix(col, '#5a6474', 0.4), w - 4, 1);
    }
    // 一群小鸟飞过
    for (const bd of birds) for (let k = 0; k < bd.n; k++) { const bx = bd.x + k * 6 * -bd.dir, by = bd.y + (k % 2) * 3 + Math.sin(t * 3 + k) * 1, f = Math.floor(t * 6 + k) % 2; R(bx - 1, by - f, '#2a2a33'); R(bx, by, '#2a2a33'); R(bx + 1, by - f, '#2a2a33'); }
  }

  function labels(ctx, g, L) {
    ctx.save(); labels0(ctx, g, L); ctx.restore();
  }
  function labels0(ctx, g, L) {
    const u = g.u, y0 = g.y0;
    const fs = Math.max(10, Math.min(13, u * 5.5));
    ctx.font = `${fs}px "Zpix","Fusion Pixel 12px Proportional SC","PingFang SC","Microsoft YaHei",monospace`;
    ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
    tagRects=[];
    const plaque=(x,y,title,accent='#ffcf77')=>{
      const max=g.W-32;
      while(title.length>1&&ctx.measureText(title).width>max)title=title.slice(0,-2)+'…';
      const w=Math.ceil(ctx.measureText(title).width/2)*2+24;
      x=Math.round(U.clamp(x,g.x0+w/2+3,g.x0+g.W-w/2-3)); y=Math.round(U.clamp(y,y0+13,y0+g.H-13));
      const l=x-w/2;
      // 深色胡桃木匾，浅色木心与阶梯状榫头。雪地和灯下都留足小号字的对比。
      const plate=(pad,col)=>{
        const a=l+pad,b=y-11+pad;
        ctx.fillStyle=col;ctx.fillRect(a+3,b,w-6-2*pad,22-2*pad);ctx.fillRect(a,b+3,w-2*pad,16-2*pad);
      };
      plate(0,'#312735');plate(1,'#95674e');plate(2,'#463235');
      ctx.fillStyle='#543e3b';ctx.fillRect(l+3,y-6,w-6,5);
      ctx.fillStyle='#b88960';ctx.fillRect(l+7,y-9,w-14,1);
      for(const k of [l+6,l+w-7]){
        ctx.fillStyle=accent;ctx.fillRect(k,y-2,1,5);ctx.fillRect(k-1,y-1,3,3);
      }
      ctx.fillStyle='#fff2d3';ctx.fillText(title,x,y);
    };
    if(L.inside) {
      const owners=[...new Set(G.all.filter(p=>p.d.species===L.inside&&!p.d.hidden).map(p=>p.name))];
      const room=PP.HOME_NAME[L.inside]||'小窝';
      const title=owners.length?owners.slice(0,2).join('、')+' · '+room:room;
      const top=L.v?.gableY??g.H*.1,x=Math.round(g.x0+g.W*.5);
      const y=Math.round(y0+Math.max(14,top-8));
      for(const d of [-1,1]){
        ctx.fillStyle='#382836';ctx.fillRect(x+d*11-2,y+3,4,15);
        ctx.fillStyle='#996247';ctx.fillRect(x+d*11-1,y+3,2,14);
      }
      plaque(x,y,title,'#d7b88f');
    } else if(settings().sceneInfo){
      const sc=view(),e=PP.env.at(sc),w=e.weather;
      plaque(g.x0+g.W*.5,y0+14,SCENES[sc].name+' · '+PP.env.seasonName(e.season)+' · '+PP.env.weatherName(w.kind)+(w.temp!=null?' '+w.temp+'°':''));
    }
    // 门楣只挂一枚可点的小木牌。家里有人就亮灯，完整名字与状态留在菜单里。
    const s=g.W<335?1:2,ink=(x,y,w,h,col)=>{ctx.fillStyle=col;ctx.fillRect(x,y,w*s,h*s);};
    const sign=(x,y,lit,back=false)=>{
      const edge='#372738',tile=lit?'#97503e':'#4f6462',face=lit?'#eac484':'#c3b295',gleam=lit?'#fff8b6':'#a88756';
      const box=(a,b,w,h,col)=>ink(x+a*s,y+b*s,w,h,col);
      if(back){
        box(-5,-4,10,8,edge);box(-4,-5,8,10,edge);box(-4,-3,8,6,'#966445');box(-3,-4,6,8,'#bd8652');
        box(-3,0,6,1,edge);box(-2,-1,1,3,edge);box(-1,-2,1,1,edge);box(-1,2,1,1,edge);
        box(-3,-1,6,1,gleam);box(-2,-2,1,3,gleam);box(-1,-3,1,1,gleam);box(-1,1,1,1,gleam);
        return;
      }
      // 不再用遮住屋檐的大气泡。屋脊下的一扇小窗，归家时点灯，命中区保持独立。
      box(-4,-1,8,5,edge);box(-3,0,6,3,face);box(-1,0,2,3,edge);
      box(-5,-2,10,2,edge);box(-4,-3,8,1,edge);box(-3,-4,6,1,edge);box(-1,-5,2,1,edge);
      box(-4,-2,8,1,tile);box(-3,-3,6,1,tile);box(-1,-4,2,1,tile);
      box(-3,-2,2,1,gleam);box(-1,1,2,2,lit?gleam:'#775743');
      box(-1,4,2,1,edge);box(0,4,1,1,gleam);
    };
    // 物件在鼠标靠近时闪一次小星光，门牌和漂在水面上的钩线始终优先。
    if(L.v?.parts&&G.mouse&&!settings().quiet&&!PP.ANGLING?.active?.()&&!popEl){
      let near=null,best=Infinity;
      for(const part of L.v.parts){
        if(!part.action||!part.n)continue;
        const dx=(part.x0+part.x1)*u*.5-G.mouse.x,dy=y0+(part.y0+part.y1)*u*.5-G.mouse.y;
        const d=dx*dx+dy*dy;
        if(d<best&&d<Math.max(52,g.W*.16)**2){best=d;near=part;}
      }
      if(near){
        const x=Math.round(near.x1*u)-4*s,y=Math.round(y0+near.y0*u)+s;
        const a=Math.sin(G.t*4)>0?1:0;
        ink(x-2*s,y,5,1,'#6c4c46');ink(x,y-2*s,1,5,'#6c4c46');
        ink(x-(1+a)*s,y,3+2*a,1,'#ffe27d');ink(x,y-(1+a)*s,1,3+2*a,'#ffe27d');ink(x,y,1,1,'#fffbeb');
      }
    }
    for(const h of L.homes){
      const lit=PP.eco?.residentsOf(h.species).length>0;
      const within=G.mouse&&G.mouse.x>=g.x0&&G.mouse.x<g.x0+g.W&&G.mouse.y>=y0&&G.mouse.y<y0+g.H;
      if(!lit&&!within||PP.ANGLING?.active?.())continue;
      const [px,py]=h.peg||[(h.x0+h.x1)*.5*u,h.y0*u];
      let x=Math.round(U.clamp(px+2*s,g.x0+7*s,g.x0+g.W-7*s)),y=Math.round(y0+Math.max(7*s,py-4*s));
      for(const r of tagRects)if(x>=r.x0-6*s&&x<=r.x1+6*s&&y>=r.y0-6*s&&y<=r.y1+6*s)y=Math.max(y0+6*s,r.y0-7*s);
      const v=L.v;
      if(v?.dryTagY) {
        const bottom=y0+7*s,topScale=1/v.p;
        for(let i=0;i<3&&y>bottom;i++){
          const shore=v.dryTagY((x-6*s-v.cx0)*topScale,(x+6*s-v.cx0)*topScale,
            (y-6*s-y0)*topScale,(y+7*s-y0)*topScale);
          if(shore==null)break;
          y=Math.max(bottom,Math.floor(y0+shore*v.p-7*s-1));
        }
      }
      tagRects.push({h,x0:x-6*s,x1:x+6*s,y0:y-6*s,y1:y+7*s});
      const foot=Math.round(y0+py+s);
      ink(x-3*s,y+2*s,2,Math.max(1,Math.ceil((foot-y)/s)-1),'#432e2c');
      ink(x-3*s,y+3*s,1,Math.max(1,Math.ceil((foot-y)/s)-2),'#a98053');
      sign(x,y,lit);
    }
    for(const h of L.hots)if(h.leave||h.go){
      const x=Math.round((h.x0+h.x1)*u*.5),y=Math.round(y0+(h.y0+h.y1)*u*.5);
      sign(x,y,true,true);
    }
    // 有竿时的提示只跟着浮漂。收竿后若鼠标没动，不要把前一帧的咬钩提示再画到鱼签旁边。
    if(hover?.tip&&!hover.onLine&&!popEl&&!PP.ANGLING?.active?.()&&
       (!hover.water||!PP.hud?.isOpen?.()&&!PP.FISHDEX?.readingDesk?.())){
      const x=(hover.x0+hover.x1)*.5*u,y=y0+hover.y0*u-(hover.water?31:16);
      plaque(x,y,hover.tip,hover.water&&!hover.empty?'#92e3e0':'#ffcf77');
      if(hover.water&&!hover.empty){
        const {x:cx,y:cy}=hover.water;
        ctx.strokeStyle='#ffe7a0';ctx.lineWidth=1.5;ctx.beginPath();ctx.ellipse(cx,cy,9,4,0,0,Math.PI*2);ctx.stroke();
      }
    }
  }

  // 前景：雨、雪、落叶、烟花、蝙蝠（画在宠物前面）
  function renderFront(ctx) {
    if(!G.save||!L||hidden()||G.isle)return;
    const g=geo();if(!g){fxs.length=0;return;}
    ctx.save();ctx.beginPath();ctx.rect(g.x0,g.y0,g.W,g.H);ctx.clip();
    PP.ANGLING?.drawDesktop?.(ctx,G.t);
    if(fxs.length)ctx.globalCompositeOperation='source-atop';
    for (const p of fxs) {
      if (p.k === 'rain') { ctx.strokeStyle = p.sleet ? 'rgba(220,235,255,.8)' : 'rgba(180,205,255,.7)'; ctx.lineWidth = Math.max(1, g.u / 2); ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + p.vx * 0.012, p.y + p.len); ctx.stroke(); }
      else if (p.k === 'snow') { ctx.fillStyle = '#ffffff'; ctx.fillRect(p.x, p.y, p.s, p.s); }
      else if (p.k === 'leaf') { ctx.fillStyle = p.col; ctx.fillRect(p.x, p.y, g.u, g.u); ctx.fillRect(p.x + g.u * Math.sign(Math.sin(p.ph)), p.y + g.u, g.u, g.u); }
      else if (p.k === 'spark') { ctx.globalAlpha = Math.max(0, p.life / p.max); ctx.fillStyle = p.col; ctx.fillRect(p.x, p.y, g.u, g.u); ctx.globalAlpha = 1; }
      else if (p.k === 'rocket') { ctx.fillStyle = '#fff2c0'; ctx.fillRect(p.x, p.y, g.u, g.u * 2); }
      else if (p.k === 'splash') { ctx.fillStyle = 'rgba(200,220,255,.8)'; ctx.fillRect(p.x - g.u, p.y, g.u, g.u); ctx.fillRect(p.x + g.u, p.y, g.u, g.u); }
    }
    for (const b of bats) { const f = Math.floor(G.t * 8 + b.ph) % 2; ctx.fillStyle = '#1a1424'; ctx.fillRect(b.x - g.u, b.y, g.u * 3, g.u); ctx.fillRect(b.x - g.u * 2, b.y - (f ? g.u : -g.u), g.u, g.u); ctx.fillRect(b.x + g.u * 2, b.y - (f ? g.u : -g.u), g.u, g.u); }
    ctx.restore();
    if(crossing)curtain(ctx,g);
  }

  // 把场景自己画出的最后一帧留在右侧，沿像素云边交给新风景。只暂存游戏的小场景，
  // 不读桌面、不存盘；切换尺寸或进入极简模式便丢弃。整个过程不铺黑色遮罩。
  let crossing=null;
  function takeView(reverse=false){
    crossing=null;
    if(!L||G.isle||hidden()||!active()||G.save?.settings?.reduceMotion||
       window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches)return;
    const stage=typeof document==='object'&&document.getElementById?.('stage');
    const b=geo();
    if(!stage?.width||!stage.height||!b||b.W<16||b.H<16||!G.W||!G.H)return;
    const cv=document.createElement('canvas');
    cv.width=b.W;cv.height=b.H;
    const c=cv.getContext('2d'),sx=stage.width/G.W,sy=stage.height/G.H;
    c.imageSmoothingEnabled=false;
    c.drawImage(stage,b.x0*sx,b.y0*sy,b.W*sx,b.H*sy,0,0,b.W,b.H);
    crossing={b,cv,age:0,reverse};
  }
  function curtain(ctx,g){
    if(!crossing)return;
    const {b,age,cv,reverse}=crossing;
    if(b.x0!==g.x0||b.y0!==g.y0||b.W!==g.W||b.H!==g.H){crossing=null;return;}
    const p=Math.min(1,age/.39),k=p*p*(3-2*p),u=g.u,w=g.W,h=g.H;
    const width=w/u,rim=width*.109,lead=k*(width+2.6*rim)-rim*1.3;
    ctx.save();ctx.translate(g.x0,g.y0);
    ctx.beginPath();
    // 宽十来个像素的过渡带交错交给下一景，保留像素的硬边，也不会在夜里闪白。
    const order=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5];
    const band=Math.max(3,Math.min(12,Math.round(rim*.53)));
    for(let i=0;i<h/u;i+=2){
      const y=i*u,dy=y/h;
      const curve=.42*Math.sin(dy*9+p*1.75)+.33*Math.cos(dy*19-p*.87)+.115*Math.cos(dy*41.6);
      const front=Math.round(lead+curve*rim);
      const x=U.clamp((front+band)*u,0,w),hh=Math.min(u*2,h-y);
      ctx.rect(reverse?0:x,y,w-x,hh);
      for(let j=Math.max(0,front-band);j<front+band&&j<w/u;j++){
        if((j-front+band)*8<order[4*((i>>1)&3)+(j&3)])continue;
        ctx.rect(reverse?w-u*(j+1):u*j,y,u,hh);
      }
    }
    ctx.clip();ctx.clearRect(0,0,w,h);ctx.drawImage(cv,0,0);
    ctx.restore();
  }

  // 指着家就弹出“叫出来 / 进去看看”，不用再点
  let homeHov = null, homeHovT = 0, popAway = 0;
  function homeHover(dt) {
    const h = G.hoverHot && G.hoverHot.home ? G.hoverHot : null;
    if (h && (!homeHov || homeHov.home !== h.home)) { homeHov = h; homeHovT = 0; }
    if (!h) homeHov = null;
    if (homeHov) { homeHovT += dt; if (homeHovT > 0.25 && (!popEl || popEl.dataset.sp !== homeHov.home)) homeMenu(homeHov); }
    if (popEl) {
      const over = popEl.matches(':hover') || (h && popEl.dataset.sp === h.home);
      popAway = over ? 0 : popAway + dt;
      if (popAway > 0.6) { popEl.remove(); popEl = null; popAway = 0; PP.refreshInteractive && PP.refreshInteractive(); }
    }
  }
  let deskWasVisible=false;
  function update(dt) {
    if (!G.save) return;
    const desktop=active()&&!G.isle&&!hidden();
    if(!desktop){
      if(deskWasVisible||popEl||hover||fxs.length||PP.ANGLING?.active?.())dropFocus();
    }else{
      if(PP.hud?.isOpen()){
        const pick=document.querySelector('.tidepick[data-desk]');
        if(pick&&pick.dataset.owner!==(PP.mainPet?.()?.d.id||''))PP.ANGLING?.leaveDesk?.();
      }
      homeHover(dt);
    }
    deskWasVisible=desktop;
    if(fadeTo)arrive(fadeTo);
    if(crossing&&(!desktop||(crossing.age+=dt)>=.39))crossing=null;
    const g = geo(); if (!g || !L) return;
    const scene=view(),e=PP.env.at(scene),out=SCENES[scene].out&&!inside&&!L.under&&!hidden();
    const F=scene==='snow'||scene==='antarctic'?{...e.fx,snow:Math.max(e.fx.snow||0,e.fx.rain||0),rain:0}:e.fx;
    const top = Math.max(0, g.y0 - 10), bottom = g.y0 + g.H - 2, XA = g.x0, XW = g.W;
    const low = settings().quiet ? 0.4 : 1, fullK = 0.87;
    const windVx = -(F.wind * 70);
    if (out) {
      // 雨：雨量决定密度、长度、速度；风让雨斜着下
      if (F.rain) {
        const want = (XW / 22) * (0.4 + F.rain * 2.2) * low * fullK, cur = fxs.filter((p) => p.k === 'rain').length;
        for (let i = 0; i < Math.min(40, (want - cur) * dt * 3); i++) fxs.push({ k: 'rain', x: XA + Math.random() * (XW + 60) - (windVx < 0 ? 0 : 60), y: top - Math.random() * 40, vy: 300 + F.rain * 260 + Math.random() * 80, vx: windVx - 20, len: g.u * (2 + F.rain * 3), sleet: e.weather.kind === 'sleet' });
      }
      if (F.snow) {
        const want = (XW / 26) * (0.5 + F.snow * 1.6) * low * fullK, cur = fxs.filter((p) => p.k === 'snow').length;
        for (let i = 0; i < Math.min(20, (want - cur) * dt * 2); i++) fxs.push({ k: 'snow', x: XA - 20 + Math.random() * (XW + 40), y: top - Math.random() * 30, vy: 18 + F.snow * 20 + Math.random() * 18, s: g.u * (Math.random() < 0.3 + F.snow * 0.3 ? 2 : 1), ph: Math.random() * 9 });
      }
      // 落叶 / 花瓣 / 风里的叶子（风越大越多）
      const leafRate = L.v?.meta.noSeason || L.v?.snowy || ['desert','beach','savanna'].includes(scene) ? 0 : ((e.season === 'autumn' || e.season === 'spring') && !F.rain ? 0.6 : 0) + (F.wind >= 1 && e.season !== 'winter' ? F.wind * 0.8 : 0);
      if (Math.random() < dt * leafRate * low * fullK)
        fxs.push({ k: 'leaf', x: windVx < -60 ? XA + XW : XA + Math.random() * XW, y: top + Math.random() * 30, vy: 16 + Math.random() * 14, ph: Math.random() * 9, col: e.season === 'autumn' ? U.pick(['#e8913a', '#d9662a', '#c9a23a']) : e.season === 'spring' ? U.pick(['#ffc4d8', '#ffb0c8', '#fff0f4']) : U.pick(['#5fae4a', '#7cc35a']) });
      if (F.storm) { nextBolt -= dt; if (nextBolt <= 0) { flash = 0.7; nextBolt = U.rand(7, 18); setTimeout(() => (flash = 0.45), 120); PP.ambientThunder && PP.ambientThunder(true); } }
      // 湖面：下雨时到处是小涟漪，偶尔有鱼跳出来
      if (L.water && !L.water.ice) {
        if (F.rain && Math.random() < dt * (3 + F.rain * 10)) ripples.push({ x: Math.random() * L.cols, y: L.water.y0 + 1 + Math.random() * (L.water.y1 - L.water.y0 - 2), t: 0, max: 0.6 });
        if (!fish && Math.random() < dt * 0.02) jumpFish(Math.random() * L.cols);
      }
      // 小鸟：白天、不下雨时偶尔一群飞过（全屏模式）
      const fw = e.holiday && ['spring', 'lantern', 'newyear', 'nye'].includes(e.holiday.id) && e.time.phase === 'night';
      if (fw) { nextRocket -= dt; if (nextRocket <= 0) { nextRocket = U.rand(1.5, 4); fxs.push({ k: 'rocket', x: XA + U.rand(XW * 0.15, XW * 0.85), y: g.y0 + g.H * 0.6, vy: -U.rand(220, 300), top: g.y0 + U.rand(10, g.H * 0.3) }); } }
      if (e.holiday && e.holiday.id === 'halloween' && e.time.phase !== 'day' && bats.length < 4 && Math.random() < dt * 0.3) bats.push({ x: XA - 10, y: g.y0 + U.rand(5, Math.max(10, g.H * 0.3)), vx: U.rand(40, 70), ph: Math.random() * 9 });
    }
    flash = Math.max(0, flash - dt * 2.5);
    for (const p of fxs) {
      if (p.k === 'snow') { p.y += p.vy * dt; p.x += (Math.sin(G.t * 1.3 + p.ph) * 14 + windVx * 0.6) * dt; if (p.y > bottom) p.dead = true; }
      else if (p.k === 'rain') { p.y += p.vy * dt; p.x += p.vx * dt; if (p.y > bottom - 2) { p.dead = true; if (Math.random() < 0.12) fxs.push({ k: 'splash', x: p.x, y: bottom - g.u * 2, life: 0.12 }); } }
      else if (p.k === 'leaf') { p.y += p.vy * dt; p.ph += dt * 2; p.x += (Math.sin(p.ph) * 22 + windVx * 1.2) * dt; if (p.y > bottom || p.x < -20 || p.x > G.W + 20) p.dead = true; }
      else if (p.k === 'splash') { p.life -= dt; if (p.life <= 0) p.dead = true; }
      else if (p.k === 'spark') { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 60 * dt; p.life -= dt; if (p.life <= 0) p.dead = true; }
      else if (p.k === 'rocket') {
        p.y += p.vy * dt; if (p.y <= p.top) {
          p.dead = true; const col = U.pick(['#ff4a4a', '#ffd84a', '#5ad1ff', '#7be07b', '#ff8fd0']);
          for (let i = 0; i < 26; i++) { const a = (i / 26) * Math.PI * 2, sp = U.rand(50, 90); fxs.push({ k: 'spark', x: p.x, y: p.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 1.3, max: 1.3, col }); }
        }
      }
    }
    for (let i = fxs.length - 1; i >= 0; i--) if (fxs[i].dead) fxs.splice(i, 1);
    if (fxs.length > 1800) fxs.splice(0, fxs.length - 1800);
    for (const b of bats) { b.x += b.vx * dt; b.y += Math.sin(G.t * 3 + b.ph) * 20 * dt; }
    bats = bats.filter((b) => b.x < XA + XW + 10);
    for (const r of ripples) r.t += dt; ripples = ripples.filter((r) => r.t < r.max);
    if (fish) { fish.t += dt; if (fish.t > fish.max) { ripples.push({ x: fish.x + 5 * fish.dir, y: fish.y, t: 0, max: 0.8 }); fish = null; } }
    for (const bd of birds) bd.x += bd.dir * bd.v * dt;
    birds = birds.filter((bd) => bd.x > -40 && bd.x < L.cols + 40);
    if (shoot) { shoot.t += dt; if (shoot.t > shoot.max) shoot = null; }
  }
  function jumpFish(x) { if (!L || !L.water) return; fish = { x, y: L.water.y0 + 2 + Math.random() * 3, t: 0, max: 0.9, dir: Math.random() < 0.5 ? 1 : -1 }; ripples.push({ x, y: fish.y, t: 0, max: 0.7 }); }
  function flock(y) { const rows = Math.ceil(G.H / (geo() || { u: 4 }).u), dir = Math.random() < 0.5 ? 1 : -1; birds.push({ x: dir > 0 ? -20 : L.cols + 20, y: y != null ? y : rows * (0.08 + Math.random() * 0.25), dir, v: 18 + Math.random() * 10, n: 3 + Math.floor(Math.random() * 4) }); }

  // ---------- 热点：门、路牌；全屏模式下还能点树、湖、灯、天空…… ----------
  let tagRects = [];
  // 入参和返回值均为桌面 CSS 像素，u/v/z 只用于标识水面；绝不复用前一幕的深度缓存。
  // 在起步那一刻避开已经站在那里的伙伴。其后的定点检查仍用静态岸线，旁人走动不会使鱼线乱跳。
  function crowded(x,y,p,step){
    const dx=Math.min(36*G.S,step*21),dy=Math.min(25*G.S,step*15);
    let penalty=0;
    for(const other of G.pets){
      if(other===p||other.held||other.airborne||other.inDoor)continue;
      const d2=((x-other.x)/dx)**2+((y-other.y)/dy)**2;
      if(d2<1.84)penalty+=dx*dx*(1.84-d2)*4;
    }
    return penalty;
  }
  function waterAt(x,y,pet) {
    if(!G.save||!active()||G.editing||G.isle||inside||hidden()||fadeTo||!Number.isFinite(x)||!Number.isFinite(y))return null;
    const V=L?.v;
    if(!V?.waterAt||L.scene!==view())return null;
    const g=geo(), xx=(x-V.cx0)/V.p,yy=(y-g.y0)/V.p;
    if(xx<0||yy<0||xx>=V.cw||yy>=V.ch||V.cx0!==g.x0||V.cw*V.p!==g.W)return null;
    const hit=V.waterAt(Math.floor(xx),Math.floor(yy),pet?(a,b)=>crowded(V.cx0+a*V.p,g.y0+b*V.p,pet,g.u)/(V.p*V.p):null);if(!hit)return null;
    const c=x/g.u,r=(y-g.y0)/g.u;
    if(L.boxes.some(b=>c>=b.x0&&c<=b.x1&&r>=b.y0&&r<=b.y1)||
      L.hots.some(h=>c>=h.x0&&c<=h.x1&&r>=h.y0&&r<=h.y1)||
      tagRects.some(b=>x>=b.x0&&x<=b.x1&&y>=b.y0&&y<=b.y1))return null;
    return {...hit,x,y,shoreY:g.y0+hit.shoreY};
  }
  function dropFocus(){
    endArrival();stopVisit();if(L?.v)L.v.pulse=null;
    PP.ANGLING?.leaveDesk?.();hover=null;tagRects=[];homeHov=null;
    if(popEl){popEl.remove();popEl=null;PP.refreshInteractive?.();}
    fxs.length=0;bats.length=0;flash=0;
  }
  function hot(x,y) {
    hover = null;
    if(G.editing||hidden()||G.isle||fadeTo)return null;
    const g = geo(); if (!g || !L) return null;
    const lx = x / g.u, ly = (y - g.y0) / g.u;
    hover = L.hots.find((h) => lx >= h.x0 && lx <= h.x1 && ly >= h.y0 && ly <= h.y1) || null;
    if (hover) return hover;
    const rotor=L.v?.rotor;
    if(rotor){
      const x0=(x-L.v.cx0)/L.v.p-rotor.mx,y0=(ly*g.u/L.v.p-rotor.my)/.93;
      for(let j=0;j<4;j++){
        const a=rotor.a+j*Math.PI/2,along=Math.cos(a)*x0+Math.sin(a)*y0,width=Math.cos(a)*y0-Math.sin(a)*x0;
        if(along<0||along>rotor.r+1||width< -1||width>(along<rotor.r*.24?1:rotor.w+1))continue;
        const mill=L.v.parts?.find(h=>h.action==='mill');
        if(mill)return hover=mill;
      }
    }
    const water=waterAt(x,y);
    if(water){
      const f=PP.ANGLING?.active?.(),warn=!f&&PP.ANGLING?.deskAdvice?.(water);
      const tip=warn?warn:f?.ph==='walk'?'正在赶往岸边 · 再点取消':f?PP.ANGLING.phrase(f):water.ice?'凿冰垂钓':'点水面垂钓';
      return hover={water,tip,onLine:!!f,empty:!!warn,x0:lx,x1:lx,y0:ly,y1:ly};
    }
    // 门牌优先；多个屋檐投影相交时，选择门口更近的那一家。
    /* 门口的小牌子也能点（牌子就是「谁在家」） */
    const tr = tagRects.find((r) => x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1);
    const V=L.v;
    const xx=V&&Math.floor((x-V.cx0)/V.p),yy=V&&Math.floor((y-g.y0)/V.p);
    const pick=V?.pick&&xx>=0&&yy>=0&&xx<V.cw&&yy<V.ch?V.parts[V.pick[yy*V.cw+xx]-1]:null;
    const hm=tr?.h||(V?.pick?L.homes.find(h=>h.species===pick?.home):L.homes.find(h=>lx>=h.x0&&lx<=h.x1&&ly>=h.y0&&ly<=h.y1));
    if (hm) { hover = { x0: hm.x0, x1: hm.x1, y0: hm.y0, y1: hm.y1, tip: PP.HOME_NAME[hm.species]||'伙伴的小窝', home: hm.species }; return hover; }
    if(pick?.action)return hover=pick;
    if (x >= g.x0 && x <= g.x0 + g.W && y >= g.y0 && y <= g.y0 + g.H && opaqueAt(x, y)) return { pad: true, x, y, cur: onGround(y) ? 'pointer' : 'default', tip: onGround(y) && !pTip ? '点地面：主角走过去' : null };
    return null;
  }
  let opq = null, opqKey = null;
  function opaqueAt(x, y) {
    const g = geo(); if (!g || !cache) return false;
    if(L.v?.opaque&&!L.boxes.length){
      const V=L.v,xx=Math.floor((x-V.cx0)/V.p),yy=Math.floor((y-g.y0)/V.p);
      return xx>=0&&xx<V.cw&&yy>=0&&yy<V.ch&&!!V.opaque[yy*V.cw+xx];
    }
    if (opqKey !== cache) { opqKey = cache; try { const c = document.createElement('canvas'); c.width = cache.width; c.height = cache.height; const cx = c.getContext('2d'); cx.drawImage(cache, 0, 0); opq = { d: cx.getImageData(0, 0, c.width, c.height).data, w: c.width, h: c.height }; } catch (e) { opq = null; } }
    if (!opq) return true;
    const sc = cache.px || g.u, ox = cache.ox || 0, cx = Math.floor((x - ox) / sc), cy = Math.floor((y - g.y0) / sc);
    if (cx < 0 || cy < 0 || cx >= opq.w || cy >= opq.h) return false;
    return opq.d[(cy * opq.w + cx) * 4 + 3] > 20;
  }
  // 滚轮缩放小场景（停下来才重画，滚的时候先把框按比例放大缩小）
  let zT = 0, zPend = 0, zTip = false;
  window.addEventListener('wheel', (e) => {
    if (G.isle || mode() !== 'band' || !G.save || G.editing) return;
    if (e.target && e.target.closest && e.target.closest('.panel,.menu,.orb-pop,.hud,.sdock,.hoverbar')) return;
    const g = geo(); if (!g || e.clientX < g.x0 || e.clientX > g.x0 + g.W || e.clientY < g.y0 || e.clientY > g.y0 + g.H) return;
    e.preventDefault();
    PP.ANGLING?.leaveDesk?.();
    const s = settings(); zPend = U.clamp((zPend || s.sceneZ || 1) * (e.deltaY < 0 ? 1.08 : 1 / 1.08), 0.6, 2.2);
    if (!zTip) { zTip = true; PP.ui.toast('滚轮缩放风景（停一下就按新大小重画）'); }
    clearTimeout(zT); zT = setTimeout(() => { s.sceneZ = zPend; zPend = 0; key = ''; PP.save.soon(); PP.eco && PP.eco.onView && PP.eco.onView(view()); PP.placeOrb && PP.placeOrb(); }, 160);
  }, { passive: false });
  // 点风景里的地面：主角走过去（左右 + 前后都算）
  let pTip = false;
  function onGround(y) { const g = geo(); if (!g || !L || !L.v || inside) return false; const front = G.ground, back = front - vdepth(); return y >= back - 8 * g.u && y <= front + 6 * g.u; }
  function walkHere(x, y) {
    const p = [PP.F && PP.F.main && PP.F.main(), PP.mainPet && PP.mainPet()].find((q) => q && G.pets.includes(q)) || G.pets.find((q) => !q.d.wild); if (!p || p.held || !onGround(y)) return;
    if (p.sleeping) { PP.ui.toast(`${p.d.name}在睡觉，等它醒了再说`, 1.4); return; }
    pTip = true;
    const front = G.ground, vd = vdepth(), lane = vd > 0 ? U.clamp((y - (front - vd)) / vd, 0, 1) : null, far = Math.abs(x - p.x) > G.W * 0.25;
    for (let i = 0; i < 5; i++) PP.fx({ kind: 'dot', x: x + U.rand(-6, 6), y: y + U.rand(-2, 2), vx: U.rand(-30, 30), vy: U.rand(-60, -20), grav: 260, life: 0.5, col: '#fff2b0', size: G.S });
    p.interrupt(true);
    p.run('goHere', function* () { const me = this; yield me.goto(x, far, lane); me.anim = 'idle'; yield U.rand(2, 4); });
  }
  // 仅在主动点击时合成。画面上的动作和声音使用同一物件，静音和休息时不创建音频设备。
  let deskAudio=null,visitPet=null,tideNoise=null;
  function touchSound(part){
    const s=settings(),vol=U.clamp(s.ambientVol??.5,0,1);
    if(!s.sound||s.ambient===false||!vol||s.quiet||PP.F?.hushed?.()||PP.sleepTime?.())return;
    const cue=part.action==='treasure'?inside:part.action;
    const notes={well:[405,550,335],ice:[240,460,390],echo:[629,608,586],macaw:[975,1340,1090],
      crystal:[930,1175,1397],light:[495,743],log:[238,171],camel:[332,451,317],otter:[523,412],
      hippo:[168,149],duck:[743,970,1303],cow:[330,511,323],zebra:[218,147,232]}[cue]||
      (part.pattern==='music'?[659,830,990]:null);
    const AC=window.AudioContext||window.webkitAudioContext;
    if(!AC||(!notes&&cue!=='crab'))return;
    try{
      const a=deskAudio||(deskAudio=new AC());
      if(a.state==='suspended')a.resume().catch(()=>{});
      if(cue==='crab'){
        // 贴耳的海螺。过滤同一小段噪声，潮起、回落，最后留下短尾音。
        if(!tideNoise){
          tideNoise=a.createBuffer(1,Math.ceil(a.sampleRate*1.17),a.sampleRate);
          const data=tideNoise.getChannelData(0),R=rng(108);
          for(let i=0;i<data.length;i++)data[i]=2*R()-1;
        }
        const src=a.createBufferSource(),wave=a.createBiquadFilter(),gain=a.createGain(),t=a.currentTime;
        src.buffer=tideNoise;wave.type='bandpass';wave.Q.value=1.1;
        wave.frequency.setValueAtTime(338,t);wave.frequency.exponentialRampToValueAtTime(788,t+.31);
        wave.frequency.exponentialRampToValueAtTime(263,t+1.12);
        gain.gain.setValueAtTime(.0001,t);gain.gain.linearRampToValueAtTime(.15*vol,t+.27);
        gain.gain.exponentialRampToValueAtTime(.0001,t+1.15);
        src.connect(wave).connect(gain).connect(a.destination);src.start(t);src.stop(t+1.16);
        return;
      }
      const drop=part.pattern==='drops',beat=cue==='log'||cue==='zebra';
      notes.forEach((f,i)=>{
        const osc=a.createOscillator(),gain=a.createGain(),t=a.currentTime+i*(drop?.131:.115);
        osc.type=cue==='macaw'?'triangle':'sine';osc.frequency.setValueAtTime(f,t);
        osc.frequency.exponentialRampToValueAtTime(f*(drop?1.78:beat?.51:cue==='macaw'?1.32:1.011),t+(drop?.067:.08));
        gain.gain.setValueAtTime(.0001,t);
        gain.gain.exponentialRampToValueAtTime(.07*vol/(i+1),t+.013);
        gain.gain.exponentialRampToValueAtTime(.0001,t+(drop?.14:beat?.18:.37));
        osc.connect(gain).connect(a.destination);osc.start(t);osc.stop(t+.4);
      });
    }catch{} // 无音频设备时照常保留动效
  }
  function stopVisit(){
    const p=visitPet;visitPet=null;
    if(p&&p.action==='deskVisit')p.interrupt(true);
  }
  function standingAt(h,g,p){
    const V=L.v,u=g.u,[lo,hi]=vzone(),depth=Math.max(1,V.T3-L.base-3);
    const near=inside?L.spots[h.action]:null;
    const cx=(h.x0+h.x1)*u*.5,feet=(near?.r??h.y1)*u;
    // 躺下时希望在软垫上。其余动作选物件左右的空地，并给屋主和竖立的物件留出轮廓。
    if(h.action==='bed'&&near)return {px:U.clamp(near.c*u,lo,hi),lane:U.clamp((near.r-L.base-1)/depth,.015,.98)};
    const margin=Math.min(15*u,g.W*.057),half=Math.min((h.x1-h.x0)*u*.5,g.W*.093);
    const behind=h.y1<L.base-2,reach=behind?margin*.8:half+margin+2;
    let best=Infinity,px=U.clamp(cx,lo,hi),py=feet;
    for(const [x,y,occlusion] of V.banks){
      const tx=V.cx0+x*V.p,ty=y*V.p;
      const dx=Math.abs(tx-cx),dy=ty-feet,overlap=!behind&&ty>(h.y0-1)*u&&ty-23*u<h.y1*u;
      if(L.boxes.some(b=>tx>=(b.x0-5)*u&&tx<=(b.x1+5)*u&&ty>=b.y0*u&&ty<=(b.y1+1)*u))continue;
      const score=(dx-reach)**2+dy*dy*1.24+occlusion*margin*margin+
        (overlap?Math.max(0,reach-dx)**2*15:0)+Math.abs(tx-p.x)*.23+crowded(tx,g.y0+ty,p,u);
      if(score<best){best=score;px=tx;py=ty;}
    }
    return {px:U.clamp(px,lo,hi),lane:U.clamp((py/u-L.base-1)/depth,.015,.98)};
  }
  function visit(h){
    const V=L?.v,g=geo();
    if(!V?.parts?.includes(h)||!g||G.editing||G.isle||hidden()||fadeTo)return;
    if(V.pulse?.part===h&&G.t-V.pulse.at<.25)return;
    if(popEl){popEl.remove();popEl=null;PP.refreshInteractive?.();}
    PP.ANGLING?.leaveDesk?.();
    stopVisit();
    const x=(h.x0+h.x1)*g.u*.5,y=(h.y0*.76+h.y1*.24)*g.u;
    const pulse=()=>{V.pulse={part:h,at:G.t,life:h.action==='mill'?3.5:2.5,x:(x-V.cx0)/V.p,y:y/V.p};};
    pulse();touchSound(h);
    const p=inside?G.pets.find(p=>p.d.species===inside&&p.d.inHome&&!p.sleeping):
      [PP.mainPet?.(),PP.F?.main?.(),...G.pets].find(p=>p&&!p.d.wild&&G.pets.includes(p));
    // 主人不在家或正在休息，物件本身仍可看；不强制唤回、喂食或更改生活状态。
    if(!p||p.sleeping||p.peek||p.held||p.airborne||p.doorBusy?.()||PP.F?.busy?.(p)||p.carry)return;
    const {px,lane}=standingAt(h,g,p);
    const bed=h.action==='bed',look=h.action==='eat';
    p.interrupt(true);visitPet=p;
    p.run('deskVisit',function*(){
      try{
        yield this.goto(px,Math.abs(this.x-px)>g.W*.28,lane);
        if(L?.v!==V||visitPet!==this||!G.pets.includes(this))return;
        if(V.pulse?.part!==h||G.t-V.pulse.at>1.8)pulse();
        this.facing=x<this.x?-1:1;
        this.anim=bed?'lie':look?'sit':'idle';
        if(!bed)this.emote(h.pattern==='music'?'music':look?'heart':'star');
        yield bed?2.85:1.3;
      }finally{
        if(visitPet===this)visitPet=null;
        this.anim='idle';
      }
    });
  }
  function click(h) {
    if (!h) return;
    if(h.water){
      stopVisit();
      const hit=waterAt(h.water.x,h.water.y);
      if(hit&&hit.scene===h.water.scene){
        if(popEl){popEl.remove();popEl=null;}
        const p=[PP.mainPet?.(),PP.F?.main?.()].find(p=>p&&!p.d.wild&&G.pets.includes(p))||G.pets.find(p=>!p.d.wild);
        PP.ANGLING?.desktop?.(hit,p);
      }
      return;
    }
    if(h.action){visit(h);return;}
    if(h.pad){PP.ANGLING?.leaveDesk?.();walkHere(h.x,h.y);return;}
    if (h.go) { go(h.go); return; }
    if (h.leave) { leave(); return; }
    if (h.home) { homeMenu(h); return; }
  }

  // ---------- 换场景（只是换个地方看看，大家各过各的） ----------
  function view() { const sc = G.save && settings().scene; return SCENES[sc] ? sc : 'forest'; }
  function go(to) {
    // 旧窗口的迟到点击不能在已经收回桌面之后重新铺上风景。
    if (!SCENES[to] || !active()) return;
    const s = settings();
    if(s.scene===to&&!inside){if(fadeTo){fadeTo=null;crossing=null;}return;}
    takeView();dropFocus();fadeTo=to;
  }
  // 点到水面后，进景时的地区名已经过时。只收这封短笺，提醒、收获和其他系统通知照常显示。
  let arrivalNote=null;
  function endArrival(){
    if(typeof arrivalNote==='function')arrivalNote();
    arrivalNote=null;
  }
  function arrive(to) {
    dropFocus();fadeTo=null;
    const s = settings();
    s.scene = to; key = ''; inside = null; fxs.length = 0; ripples = []; fish = null;
    PP.eco && PP.eco.onView(to);
    const here = PP.eco ? PP.eco.countAt(to) : 0;
    arrivalNote=PP.ui.toast(`${SCENES[to].name}${here ? `　·　${here} 只在这里` : ''}`,'arrival',true);
    PP.save.soon(); PP.syncTray && PP.syncTray(true);
  }
  function fav(p) { return (PP.HOME_SCENE && PP.HOME_SCENE[p.d.species]) || 'forest'; }
  function exitX(to) {
    const door = L && L.hots.find((h) => h.go === to && h.door);
    if (door) { const g = geo(); return ((door.x0 + door.x1) / 2) * (g ? g.u : G.S); }
    const ex = (EXITS[view()] || []).find((x) => x[1] === to) || (EXITS[view()] || [])[0];
    return ex && ex[0] > 0 ? G.W - 25 : 25;
  }
  // 进家里看看 / 出来
  function enter(sp) {
    if (!active()) return;
    const s = settings();
    if(!inside&&L?.v&&key&&cache)outside={key,cv:cache,lay:L};
    const home = PP.HAB && PP.HAB[sp] ? PP.HAB[sp].home : s.scene;
    if (home !== s.scene) { s.scene = home; }
    dropFocus();
    fadeTo=null;takeView();inside=sp;key=''; ripples = []; fish = null;
    PP.eco && PP.eco.onView(view());
    const n = PP.eco ? PP.eco.residentsOf(sp).length : 0;
    PP.ui.toast(n ? `悄悄走进了${PP.HOME_NAME[sp]}` : `${PP.HOME_NAME[sp]}里现在没人`,'arrival');
    PP.save.soon();
  }
  function leave() {
    if (!inside) return;
    dropFocus();
    fadeTo=null;takeView(true);inside=null;key='';
    PP.eco && PP.eco.onView(view());
  }
  // 点家：弹个小菜单
  let popEl = null;
  function homeMenu(h) {
    if (popEl) popEl.remove();
    const sp = h.home, g = geo(), who = PP.eco ? PP.eco.residentsOf(sp) : [];
    popEl = document.createElement('div'); popEl.className = 'homepop'; popEl.dataset.sp = sp;
    popEl.innerHTML = `<div class="t"></div><div class="row">${PP.DHOMES || (PP.INTERIOR && PP.INTERIOR[sp]) ? '<button class="small" data-a="in">进去看看</button>' : ''}<button class="small" data-a="out" ${who.length ? '' : 'disabled'}>叫出来</button></div>`;
    popEl.querySelector('.t').textContent=PP.eco.homeTip(sp).replace(/ · 点一下叫出来$/,'');
    document.getElementById('ui').appendChild(popEl);
    const x = ((h.x0 + h.x1) / 2) * g.u, y = g.y0 + h.y0 * g.u, r = popEl.getBoundingClientRect();
    popEl.style.left = U.clamp(x - r.width / 2, 4, G.W - r.width - 4) + 'px'; popEl.style.top = Math.max(4, y - r.height - 6) + 'px';
    popEl.addEventListener('click', (ev) => { const b = ev.target.closest('button'); if (!b) return; ev.stopPropagation(); popEl.remove(); popEl = null; if (b.dataset.a === 'in') enter(sp); else PP.eco.callOut(sp); });
    PP.refreshInteractive && PP.refreshInteractive();
  }
  // 场景布局（给 eco.js 用）：当前场景的几何和设施位置
  function layout() { const st = ensure(); return st && L ? { g: st.g, L, scene: st.scene } : null; }

  // ---------- 布置模式 ----------
  let editEl = null, pick = null, dragD = null, ghostX = null;
  function edit(on) {
    if (on && !active()) return;
    dropFocus();
    G.editing = !!on;
    const s = settings(), scene = s.scene || 'forest';
    if (editEl) { editEl.remove(); editEl = null; }
    pick = null; dragD = null;
    if (!on) { PP.refreshInteractive(); PP.save.soon(); return; }
    if (!s.decor[scene]) s.decor[scene] = defaultDecor(scene);
    const kinds=Object.entries(DECOR).filter(([k])=>k!=='lily'||canPlant(scene,PP.env.at(scene).season));
    editEl = document.createElement('div'); editEl.className = 'editbar';
    editEl.innerHTML = `<b>布置${SCENES[scene].name}</b><div class="kinds">${kinds.map(([k, v]) => `<button class="small" data-k="${k}">${v[0]}</button>`).join('')}</div>
      <div class="hint">先点上面的东西，再点场景里放下 · 拖动可以挪位置 · 右键删掉</div>
      <div class="row"><button class="small" data-a="reset">恢复默认</button><button class="small" data-a="clear">全部清空</button><button class="small primary" data-a="done">完成</button></div>`;
    editEl.addEventListener('click', (ev) => {
      const b = ev.target.closest('button'); if (!b) return;
      if (b.dataset.k) { pick = pick === b.dataset.k ? null : b.dataset.k; editEl.querySelectorAll('[data-k]').forEach((x) => x.classList.toggle('on', x.dataset.k === pick)); return; }
      if (b.dataset.a === 'reset') { s.decor[scene] = defaultDecor(scene); }
      if (b.dataset.a === 'clear') { s.decor[scene] = []; }
      if (b.dataset.a === 'done') { edit(false); PP.ui.toast('布置好了'); }
    });
    document.getElementById('ui').appendChild(editEl);
    PP.refreshInteractive();
  }
  function decorAt(x, y) {
    const g = geo(); if (!g || !L) return null;
    const lx = x / g.u, ly = (y - g.y0) / g.u;
    for (let i = L.boxes.length - 1; i >= 0; i--) { const b = L.boxes[i]; if (lx >= b.x0 && lx <= b.x1 && ly >= b.y0 && ly <= b.y1) return b; }
    return null;
  }
  function editDown(x, y, btn) {
    const g = geo(); if (!g) return;
    const s = settings(), list = s.decor[s.scene || 'forest'];
    if (y < g.y0 - 20) return;
    const hitB = decorAt(x, y);
    if (btn === 2) { if (hitB) list.splice(hitB.i, 1); return; }
    if(pick){
      const pond=pick==='lily';
      if(pond&&!canPlant(view(),PP.env.at(view()).season))return;
      list.push({k:pick,x:fracX(x,pond),v:pond?U.clamp((y-g.y0)/g.H,0,1):Math.round(Math.random()*10)/10});
      return;
    }
    if(hitB){
      const d=list[hitB.i],pond=d.k==='lily';
      dragD={i:hitB.i,pond,dx:fracX(x,pond)-d.x,dy:pond?(y-g.y0)/g.H-(d.v??.5):0};
    }
  }
  // 屏幕横坐标 → 装饰在场景里的横向位置（0~1）
  function canPlant(scene,season){
    return season!=='winter'&&['river','lake'].includes(PP.ANGLING?.kindOf(scene));
  }
  function fracX(x,pond){
    const g=geo();
    if(!g||!L?.v)return U.clamp(x/G.W,0,1);
    if(pond)return U.clamp((x-g.x0)/g.W,0,1);
    const [a,b]=L.v.walk;
    return U.clamp((x/g.u-a)/Math.max(1,b-a),0,1);
  }
  function editMove(x,y){
    ghostX=x;if(!dragD)return;
    const d=settings().decor[view()]?.[dragD.i],g=geo();if(!d||!g)return;
    d.x=U.clamp(fracX(x,dragD.pond)-dragD.dx,0,1);
    if(dragD.pond&&Number.isFinite(y))d.v=U.clamp((y-g.y0)/g.H-dragD.dy,0,1);
  }
  function editUp() { dragD = null; }
  function drawEditOverlay(ctx, g) {
    ctx.save(); ctx.strokeStyle = 'rgba(17,17,17,.6)'; ctx.setLineDash([4, 3]); ctx.lineWidth = 1;
    const hb = decorAt(G.mouse.x, G.mouse.y);
    for (const b of L.boxes) { ctx.strokeStyle = hb === b ? '#ffcf33' : 'rgba(17,17,17,.5)'; ctx.lineWidth = hb === b ? 2 : 1; ctx.strokeRect(b.x0 * g.u, g.y0 + b.y0 * g.u, (b.x1 - b.x0) * g.u, (b.y1 - b.y0) * g.u); }
    if (pick && ghostX != null) { ctx.setLineDash([]); ctx.strokeStyle = '#ffcf33'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(ghostX, g.y0); ctx.lineTo(ghostX, g.y0 + g.H); ctx.stroke(); }
    ctx.restore();
  }

  // 地图用的小画面：每个地方的全景缩略图（按季节缓存）
  const thumbs = {};
  function thumb(sc, w, h) {
    const e = PP.env.at(sc);
    const k = [sc, e.season, e.time.phase, Math.floor((e.time.hour||0)*12),e.weather.kind, e.holiday ? e.holiday.id : '', w, h, JSON.stringify(settings().decor[sc] || 0)].join('|');
    if (thumbs[sc] && thumbs[sc].k === k) return thumbs[sc].cv;
    // 用和小场景同一套 3D 模型渲染一张小图
    const r = vbuild(sc, { u: 2, H: 2 * Math.round(h * 1.6), ox: 0, cols: Math.round(w * 1.6) }, e);
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const c = cv.getContext('2d'); c.imageSmoothingEnabled = false;
    const [top, bot] = sc === 'cave' || sc === 'undergrove' ? ['#2a2430', '#3a3242'] : sc === 'sea' ? ['#2a6a9a', '#4a9ac8'] : skyCols(e);
    const gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, top); gr.addColorStop(1, bot); c.fillStyle = gr; c.fillRect(0, 0, w, h);
    if(PP.DIORAMA_SKY)c.drawImage(PP.DIORAMA_SKY.draw(r.lay.v,sc,e).cv,0,0,w,h);
    drawPlate(c,r.cv,r.lay,e,0,0,w,h);
    thumbs[sc] = { k, cv };
    return cv;
  }
  PP.scene = { endArrival, invalidate() { key='';outside=null; }, waterAt, vzone, vground, vdepth, vrect: vrectPx, thumb, hidden, render, renderFront, update, hot, click, go, active, height, bandHeight, geo, fav, exitX, view, layout, edit, editDown, editMove, editUp, get hover() { return hover; }, defaultDecor, splash(x, y) { ripples.push({ x, y, t: 0, max: 0.7 }); }, fishAt(x) { jumpFish(x); }, enter, leave, inside: () => inside };

})();
