// 云上古树。圆屋、凸窗和树心回廊共用一座可游览的城堡，室内切层与整岛视图使用同一组坐标。
// 一层的码头、花廊和看海露台围住东南岸。二层地窖屋顶可观鸟，三层浴室由木柱支撑。
// 田园生产在传送目的地运行。温室观赏盆栽、工坊、钓鱼和自然生境留在家里。
(function loadFort(){
  const PP = (window.PP = window.PP || {});
  const g3 = PP.g3, Mesh = g3.Mesh, M = g3.MAT;
  const H = (a, b) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };
  const shade = (hex, k) => { const n = parseInt(hex.slice(1), 16), r = Math.min(255, Math.round(((n >> 16) & 255) * k)), g = Math.min(255, Math.round(((n >> 8) & 255) * k)), b = Math.min(255, Math.round((n & 255) * k)); return '#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1); };
  const P2 = () => (PP.isleModels && PP.isleModels.parts) || {};

  // ---------- 尺寸 ----------
  const Z = [-16, 0, 15, 30], NAME = ['地下层', '甲板层', '二层', '三层'];
  const WH = 14, FS = 0.8, DOOR_H = 10;
  const CEN = [24, 24];
  // ---------- 甲板：不是方的，是一块歪歪扭扭的多边形，外加几条斜着伸出去的栈桥 ----------
  // POLY 在所有模块都摆好之后由 makeDeck() 根据它们的位置算出来（见下面）
  let POLY = [], JETS = [];
  const DK = { v1: 48 };
  const HT = -5; // 船体顶面（土和石头）的高度：比小院、房子的地面低一截
  const inPoly = (u, v, m = 0) => { let ins = false; const n = POLY.length; for (let i = 0, j = n - 1; i < n; j = i++) { const [a, b] = POLY[i], [c, d] = POLY[j]; if ((b > v) !== (d > v) && u < ((c - a) * (v - b)) / (d - b) + a) ins = !ins; } if (!ins || m <= 0) return ins; for (let i = 0, j = n - 1; i < n; j = i++) { const [a, b] = POLY[j], [c, d] = POLY[i], du = c - a, dv = d - b, L = du * du + dv * dv || 1, t = Math.max(0, Math.min(1, ((u - a) * du + (v - b) * dv) / L)); if (Math.hypot(u - a - du * t, v - b - dv * t) < m) return false; } return true; };
  const jetLocal = (J, u, v) => { const du = u - J.u, dv = v - J.v, c = Math.cos(J.a), s = Math.sin(J.a); return [du * c + dv * s, -du * s + dv * c]; };
  const inJet = (u, v, m = 0) => JETS.some((J) => { const [x, y] = jetLocal(J, u, v), mm = Math.min(m, 0.7); return x >= -3 && x <= J.len - mm && Math.abs(y) <= J.w / 2 - mm; });
  const inDeck = (u, v, m = 0) => inPoly(u, v, m) || inJet(u, v, m);
  const polyR = (th) => { const du = Math.cos(th), dv = Math.sin(th); let best = 0; const n = POLY.length; for (let i = 0; i < n; i++) { const [a, b] = POLY[i], [c, d] = POLY[(i + 1) % n], ex = c - a, ey = d - b, den = du * ey - dv * ex; if (Math.abs(den) < 1e-9) continue; const t = ((a - CEN[0]) * ey - (b - CEN[1]) * ex) / den, s2 = ((a - CEN[0]) * dv - (b - CEN[1]) * du) / den; if (t > 0 && s2 >= -1e-6 && s2 <= 1 + 1e-6) best = Math.max(best, t); } return best; };
  const deckEdge = (n = 120, m = 0, wob = true) => { const pts = []; for (let i = 0; i < n; i++) { const th = (i / n) * Math.PI * 2, w = wob ? Math.sin(i * 0.9) * 0.3 + Math.sin(i * 0.23 + 1) * 0.5 : 0, r = polyR(th) - m + w; pts.push([CEN[0] + Math.cos(th) * r, CEN[1] + Math.sin(th) * r]); } return pts; };

  // ---------- 配色 ----------
  /* 配色「林间白石城」：石灰白的墙、浅色石头的圆塔（长着苔藓）、石板蓝和苔绿的屋顶、生了铜绿的铜件、深胡桃木、白色的翅膀。
     整体是森林里的淡色石头房子：颜色不抢，靠绿植、暖灯、花点缀 */
  const C = {
    CREAM: '#f7ebd0', CREAM2: '#ecd8b4', STONE: '#dcc9a2', STONE2: '#b59c74', BRICK: '#c49478', IRON: '#9a978c', IRON2: '#7e7c74', RUST: '#9a8268', RUST2: '#857058', COP: '#78a89a', COP2: '#628f84',
    TILE: '#6283a0', TILE2: '#56758f', SHING: '#c08066', TIMBER: '#5c3b26', WOOD: '#c29a6c', WOOD2: '#a9845c', GOLD: '#d8bc78', GLASS: '#cce6ee', WING: '#f4f0e6', WING2: '#d6cfbf', PLANK: '#a8805a', MOSS: '#86a868',
    TOWER: '#e8d8b4', TOWER2: '#d6c39c',
  };

  // ---------- 房间 ----------
  const R = (id, nm, lv, o) => Object.assign({ id, nm, lv, out: C.CREAM, om: M.plaster, in: '#efe0c4', im: M.wallpaper, fl: C.WOOD, fm: M.plank, h: WH }, o);
  // ---------- 古树水城：房间（施工图 docs/古树水城-施工图.md） ----------
  // 房间都是圆的木头小屋，围着大树，贴着树腰回廊；有的一摞摞叠起来（下面那间的屋顶就是上面那间的地板）
  const D2R = Math.PI / 180, TC = [24, 24], polarW = (deg, rc) => [TC[0] + Math.cos(deg * D2R) * rc, TC[1] + Math.sin(deg * D2R) * rc];
  const A = TC, B = TC; // 老代码里的塔心：现在就是树心
  const GAL = { 1: 11.5, 2: 11, 3: 11 }; // 树腰回廊的外半径（L1 树脚平台、L2、L3）
  const TRUNK = { r: 8, hole: 6, post: 1.6 };
  const POD = (id, nm, lv, deg, rad, o = {}) => { const rc = o.rc != null ? o.rc : GAL[lv] + rad - 0.6, [u, v] = polarW(deg, rc); return R(id, nm, lv, Object.assign({ c: [u, v, rad], r: [u - rad, v - rad, u + rad, v + rad] /* 外接正方形：给按长方形算的家具代码用 */, deg, rc, pod: true, out: '#f7ebd0', om: M.plaster, in: '#f0d6a8', im: M.plaster, fl: '#b88a5a', fm: M.plank, roof: 'cone', h: 11 }, o)); };
  const ROOMS = [
    POD('hall', '门厅', 1, 90, 5.5, { fl: '#9a8a78', fm: M.stone }),
    POD('kitchen', '厨房', 1, 36, 5, { rc: 15.9, h: WH, fl: '#c8b098', fm: M.tile }),
    POD('dining', '餐厅', 1, 0, 5, { rc: 15.9 }),
    POD('laundry', '洗衣房', 1, -54, 4.5, { in: '#e8f0f0', im: M.tile, fl: '#9aa8a8', fm: M.tile }),
    POD('store', '地窖', 1, -126, 5.5, { h: WH, flat: true, out: '#c8bea6', om: M.stone, in: '#d8c8a8', im: M.stone, fl: '#8a7e6a', fm: M.stone }),
    POD('shed', '柴房', 1, 143, 4.5, { rc: 15.4, out: '#9a7652', om: M.plank, in: '#c8a878', im: M.plank, fl: '#7a5a3e' }),
    POD('workshop', '工坊', 1, 180, 6, { rc: 16.9, h: WH, in: '#e0ccb0', im: M.plank, fl: '#a8845a' }),
    POD('green', '温室', 1, 115, 5.5, { rc: 23.5, glass: true, noShell: true, fl: '#9a8a70', fm: M.stone, h: 14.5 }),
    POD('living', '起居室', 2, 180, 6, { rc: 16.9, shut: '#4a7a6a' }),
    POD('library', '图书室', 2, 36, 5, { rc: 15.9, h: WH, in: '#d9b98a', fl: '#8a5e3c' }),
    POD('bedroom', '卧室', 3, -90, 6, { in: '#f3d8c4' }),
    POD('bath', '浴室', 3, -126, 5.5, { rc: 16.4, stilts: true, in: '#cfe6ee', im: M.tile, fl: '#d8e8ec', fm: M.tile }),
    POD('attic', '阁楼', 3, 36, 5, { rc: 15.9, out: '#d8c4a0', om: M.plank, in: '#d8c4a0', im: M.plank, fl: '#9a7a58' }),
    POD('cockpit', '驾驶室', 3, 135, 5, { rc: 15.4, in: '#e6cfa4', fl: '#7a5a3e' }),
  ];
  const RM = {}; ROOMS.forEach((r) => { RM[r.id] = r; if (r.rot) r.rot *= Math.PI / 180; });
  const TERRACE = { lv: 2, c: RM.store.c.slice(0, 2), r0: 0, r1: RM.store.c[2] + .2 }; // 地窖的平屋顶是观鸟平台
  const isRound = (r) => !!r.c;
  // ---------- 斜着插的房间：每间房有自己的“局部坐标” ----------
  // 房间、门洞、家具、陈设都按没转之前的坐标写；画的时候整体绕房间中心转 rot，寻路时把世界坐标转回局部再判断
  const FRM = { garden: 'dining', balcony: 'bedroom' };
  const ctr = (r) => [(r.r[0] + r.r[2]) / 2, (r.r[1] + r.r[3]) / 2];
  const frameOf = (id) => { const r = RM[FRM[id] || id] || MD[FRM[id] || id]; if (r && r.fr) return frameOf(r.fr); return r && r.rot ? r : null; };
  const toW = (fr, u, v) => { if (!fr) return [u, v]; const [cu, cv] = ctr(fr), c = Math.cos(fr.rot), s = Math.sin(fr.rot), du = u - cu, dv = v - cv; return [cu + du * c - dv * s, cv + du * s + dv * c]; };
  const toL = (fr, u, v) => { if (!fr) return [u, v]; const [cu, cv] = ctr(fr), c = Math.cos(fr.rot), s = Math.sin(fr.rot), du = u - cu, dv = v - cv; return [cu + du * c + dv * s, cv - du * s + dv * c]; };
  const inFrame = (m, fr, fn) => { const W = P2().warp; if (fr && W) W(m, [...ctr(fr), 0], fr.rot, 0, 0, fn); else fn(); };
  const rotN = (fr, nu, nv) => (fr ? [nu * Math.cos(fr.rot) - nv * Math.sin(fr.rot), nu * Math.sin(fr.rot) + nv * Math.cos(fr.rot)] : [nu, nv]);
  const wBox = (fr, q) => { if (!fr) return q; const P = [[q[0], q[1]], [q[2], q[1]], [q[2], q[3]], [q[0], q[3]]].map(([u, v]) => toW(fr, u, v)); return [Math.min(...P.map((p) => p[0])), Math.min(...P.map((p) => p[1])), Math.max(...P.map((p) => p[0])), Math.max(...P.map((p) => p[1]))]; };
  // 局部坐标里的一段墙 / 一块挡路的东西 → 世界坐标里的一串小圆（寻路用）
  const segCircles = (fr, lv, a, b, rad) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(L / (rad * 1.1))), out = []; for (let i = 0; i <= n; i++) { const p = toW(fr, a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n); out.push(lv == null ? ['c', p[0], p[1], rad] : [lv, 'c', p[0], p[1], rad]); } return out; };
  const rectObs = (fr, lv, q) => { if (!fr) return [lv == null ? q.slice() : [lv, ...q]]; const w = q[2] - q[0], h = q[3] - q[1], rad = Math.min(w, h) / 2; return w >= h ? segCircles(fr, lv, [q[0] + rad, q[1] + rad], [q[2] - rad, q[1] + rad], rad) : segCircles(fr, lv, [q[0] + rad, q[1] + rad], [q[0] + rad, q[3] - rad], rad); };
  const bbox = (r) => (r.c ? [r.c[0] - r.c[2], r.c[1] - r.c[2], r.c[0] + r.c[2], r.c[1] + r.c[2]] : wBox(r.rot ? r : null, r.r));
  const inRoom = (r, u, v, m = 0) => { if (r.c) return Math.hypot(u - r.c[0], v - r.c[1]) <= r.c[2] - m; if (r.rot) [u, v] = toL(r, u, v); return u >= r.r[0] + m && u <= r.r[2] - m && v >= r.r[1] + m && v <= r.r[3] - m; };
  const RAMP = null; // 塔楼直楼梯没有了
  /* 树心螺旋楼梯：踏步在半径 1.8～5.6 的环带里，一层转 450°（坡度约 27°），两头各留 ±12° 的平台；门开在平台那个方向的树干壁上 */
  const spiral = (a, b, deg0) => { const a0 = (deg0 + 12) * D2R, a1 = (deg0 + 438) * D2R, mid = 3.7, P2 = (deg, r) => polarW(deg, r);
    return { spiral: true, a, b, cu: TC[0], cv: TC[1], r0: 1.8, r1: 5.6, ang0: a0, ang1: a1, deg0, u0: TC[0] - 5.6, v0: TC[1] - 5.6, u1: TC[0] + 5.6, v1: TC[1] + 5.6,
      landA: P2(deg0, mid), landB: P2(deg0 + 450, mid), doorA: P2(deg0, 9.6), doorB: P2(deg0 + 450, 9.6) }; };
  const RAMPS = [spiral(1, 2, 90), spiral(2, 3, 180)];
  // 环形 / 圆形的地面：三层树腰回廊；地窖屋顶的平台（L2）
  const RINGS = [TERRACE, { lv: 1, c: TC, r0: TRUNK.r - 0.1, r1: GAL[1] }, { lv: 2, c: TC, r0: TRUNK.r - 0.1, r1: GAL[2] }, { lv: 3, c: TC, r0: TRUNK.r - 0.1, r1: GAL[3] }];
  // ---------- 斜插的小屋：都是真的小房间，从大房间的墙上开个门走进去 ----------
  // 地板跟大房间一样平（所以能走），墙和屋顶往外歪着长、整间再斜着转一点，底下用斜撑托着
  // [大房间, 哪面墙 / 圆房间的角度, 墙上的位置 0~1, 宽（沿墙）, 进深（往外）, 高, 往外歪, 往旁边歪, 额外斜转, 墙色, 顶色, 名字, 用途]
  const HUT_SPEC = [ // 圆房间：第二项是朝外的角度（弧度）
    ['living', 220 * D2R, 0, 4.6, 4, 8, 0, 0, 0, '#e8d0b8', C.SHING, '起居室的小凸窗间', 'sit'],
    ['bedroom', -48 * D2R, 0, 5, 4.4, 8.4, 0, 0, 0, '#e8d0b8', C.TILE, '卧室的小书房', 'read'],
    ['attic', 80 * D2R, 0, 4.6, 4, 7.6, 0, 0, 0, C.CREAM2, C.TILE, '阁楼的观景窗', 'sit'],
    ['library', -6 * D2R, 0, 4.6, 4, 7.4, 0, 0, 0, C.CREAM, C.SHING, '图书室的读书角', 'read'],
    ['dining', -60 * D2R, 0, 4.8, 4.2, 8, 0, 0, 0, '#e2cdb0', C.TILE2, '餐厅的茶水间', 'drink'],
    ['workshop', 218 * D2R, 0, 5, 4.4, 8.4, 0, 0, 0, C.CREAM2, C.TILE, '工作间的零件仓', 'rummage'],
    ['cockpit', 180 * D2R, 0, 4.4, 4, 7.4, 0, 0, 0, C.CREAM, C.TILE2, '驾驶室的小画室', 'read'],
    ['cockpit', 135 * D2R, 0, 4.4, 4.2, 9, 0, 0, 0, '#e8d0b8', C.TILE2, '瞭望小屋', 'sit'],
    ['cockpit', 92 * D2R, 0, 4.2, 4, 7.4, 0, 0, 0, C.CREAM2, C.TILE, '海图室', 'read'],
    ['hall', 28 * D2R, 0, 4.8, 4.2, 8, 0, 0, 0, C.CREAM, C.TILE2, '门厅的雨具间', 'rummage'],
    ['bath', -166 * D2R, 0, 4.4, 4, 7.4, 0, 0, 0, C.CREAM, C.SHING, '浴室的蒸汽间', 'sit'],
    ['store', -84 * D2R, 0, 4.6, 4, 7.6, 0, 0, 0, C.CREAM2, C.SHING, '储藏间的腌菜间', 'rummage'],
  ];
  const HUTS = [], HUT_PASS = [];
  /* 贴在大房间外墙上的 12 个小隔间：每一间按名字单独布置（见 hutInterior），想临时关掉哪些就把要留的名字放进 HUT_KEEP */
  const HUT_KEEP = null; // null = 全部都要（小隔间是浮岛的灵魂：凌乱、别有洞天）
  HUT_SPEC.filter((h) => !HUT_KEEP || HUT_KEEP.has(h[11])).forEach(([pid, side, t, w, d, h, lu, lv2, yx, wc, rc, nm, use], k) => {
    h = Math.max(h, 10.4); // 小隔间至少 10.4 高：人站着（7.8）能进去，屋檐也高过从外面走过的人的头
    const P = RM[pid]; if (!P) return;
    let Pl, nl, pfr = P.rot ? P : null;
    if (P.c) { nl = [Math.cos(side), Math.sin(side)]; Pl = [P.c[0] + nl[0] * P.c[2], P.c[1] + nl[1] * P.c[2]]; }
    else { const [a, b, c, e] = P.r; ({ v1: () => { Pl = [a + (c - a) * t, e]; nl = [0, 1]; }, v0: () => { Pl = [a + (c - a) * t, b]; nl = [0, -1]; }, u1: () => { Pl = [c, b + (e - b) * t]; nl = [1, 0]; }, u0: () => { Pl = [a, b + (e - b) * t]; nl = [-1, 0]; } })[side](); }
    yx = 0; const off = P.c ? d / 2 - 0.5 : d / 2 - 0.1, cl = [Pl[0] + nl[0] * off, Pl[1] + nl[1] * off], cw = toW(pfr, ...cl);
    const yaw = (P.rot || 0) + Math.atan2(nl[1], nl[0]) + yx, id = 'hut' + k;
    const r = R(id, nm, P.lv, { r: [cw[0] - d / 2, cw[1] - w / 2, cw[0] + d / 2, cw[1] + w / 2], h, out: wc, om: wc === '#8a5e3c' ? M.plank : M.plaster, in: '#f2e6d0', fl: '#b88a5a', roof: 'steep', ax: 'u', hut: true, parent: pid, use, rc });
    r.rot = yaw; ROOMS.push(r); RM[id] = r; HUTS.push(r);
    // 门：小屋这边一段（伸进大房间里），大房间那边一段（在大房间的墙上开口）
    HUT_PASS.push([P.lv, [cw[0] - d / 2 - 1.6, cw[1] - 1.1, cw[0] - d / 2 + 1.1, cw[1] + 1.1], null, id]);
    if (!P.c) { const tu = Math.abs(nl[0]) ? [Pl[0] - 1.1 * Math.abs(nl[0]) + nl[0] * 0, 0] : 0; const q = nl[1] ? [Pl[0] - 1.1, Pl[1] - 1, Pl[0] + 1.1, Pl[1] + 1] : [Pl[0] - 1, Pl[1] - 1.1, Pl[0] + 1, Pl[1] + 1.1]; HUT_PASS.push([P.lv, q, null, pfr ? pid : null]); }
  });
  // 两座平台以半角相交。把转角也放进实测轮廓，木板、地图、伙伴与第一人称公用接缝。
  const patioR = 24.6, patioHalf = 6.95, patioDepth = 3.6;
  const patio = (id,name,deg,read) => {
    const [u,v]=polarW(deg,patioR), l=patioHalf, w=patioDepth;
    return {id,name,lv:1,r:[u-l,v-w,u+l,v+w],rot:(deg+90)*D2R,kind:'patio',read};
  };
  const bower=patio('bower','临水花廊',7,true), seaview=patio('seaview','看海露台',42,false);
  const angleHalf=Math.tan((seaview.rot-bower.rot)*.5);
  function patioEdge(q,y){
    const [u,v]=ctr(q), joint=(patioR+v-y)*angleHalf;
    return q.read?[q.r[0],u+joint]:[u-joint,q.r[2]];
  }
  // 北端顺露台端面斜切，南端与木栈道齐平。
  const [joinX,joinY]=toW(seaview,seaview.r[2],seaview.r[3]);
  const walkJoinY=x=>joinY-(x-joinX)*Math.cos(seaview.rot)/Math.sin(seaview.rot);
  const MODS = [
    {id:'dock', name:'码头',lv:1,r:[22.2,45.4,25.8,56.5],kind:'dock'},
    bower, seaview,
    {id:'walk1',name:'沿岸栈道',lv:1,r:[25.8,48.4,joinX,50.6],kind:'walk',rails:['v1']},
    {id:'walk2',name:'沿岸栈道',lv:1,r:[joinX,joinY,38.2,50.6],kind:'walk',rails:['u1'],railFrom:walkJoinY(38.2)},
  ];
  const MD = Object.fromEntries(MODS.map(q=>[q.id,q]));
  const mFrame = (q) => (q.fr ? frameOf(q.fr) : q.rot ? q : null);
  MODS.forEach(q=>{
    const [a,b,c,d]=q.r, low=q.kind==='patio'?patioEdge(q,b):[a,c], high=q.kind==='patio'?patioEdge(q,d):[a,c];
    q.poly=[[low[0],b],[low[1],q.id==='walk2'?walkJoinY(c):b],[high[1],d],[high[0],d]].map(p=>toW(mFrame(q),...p));
  });
  function inMod(q,u,v,m=0) {
    [u,v]=toL(mFrame(q),u,v);
    const [a,b,c,d]=q.r, [x,X]=q.kind==='patio'?patioEdge(q,v):[a,c];
    return u>=x+m&&u<=X-m&&v>=(q.id==='walk2'?walkJoinY(u):b)+m&&v<=d-m;
  }
  // 门洞 / 走廊：fr 是它所在的房间（跟着那间房一起转）；两间转法不同的房间之间的门，两边各放一段
  const P = (lv, r, walls, fr) => ({ lv, r, walls: walls || null, fr: fr || null });
  // 门：树干上三扇（每层楼梯平台那个方向）；每间小屋朝树的那一面一扇（通回廊）；挨着的两间之间一扇；门厅南门通码头
  const sq = ([u, v], h = 1.3) => [u - h, v - h, u + h, v + h];
  const mid2 = (a, b) => [(RM[a].c[0] + RM[b].c[0]) / 2, (RM[a].c[1] + RM[b].c[1]) / 2];
  const gardenDoor = () => {
    const [u,v,r]=RM.green.c, t=Math.atan2(40.4-v,24-u)+Math.PI*.85;
    return [u+r*Math.cos(t),v+r*Math.sin(t)];
  };
  const PASS = [
    P(1, [22.7, 29.4, 25.3, 32.6]), P(2, [15.4, 22.7, 18.6, 25.3]), P(3, [22.7, 15.4, 25.3, 18.6]),
    ...ROOMS.filter((r) => r.pod && !r.noShell).map((r) => P(r.lv, sq(polarW(r.deg, r.rc - r.c[2] + 0.1), 1.35))),
    P(1, sq(mid2('kitchen', 'dining'))), P(3, sq(mid2('bedroom', 'bath'))), P(1, sq(mid2('hall', 'green'), 1.4)), P(1, sq(gardenDoor(), 1.26)),
    P(1, [22.7, 44.8, 25.3, 47.2]),
    P(1, sq(polarW(40, 20.9), 1.35)), P(1, sq(polarW(6, 20.9), 1.35)), // 厨房、餐厅的后门：直通露台和花廊
  ];
  for (const [lv, q, wl, fr] of HUT_PASS) PASS.push(P(lv, q, wl, fr));
  PASS.forEach((p) => (p.F = p.fr ? frameOf(p.fr) : null));
  // 露天的地方：屋顶花园跟着餐厅转，卧室阳台跟着卧室转
  const OPEN = []; // 屋顶花园、卧室阳台都没有了（现在是树腰回廊和地窖屋顶的平台）
  const inOpen = (o, u, v) => { [u, v] = toL(frameOf(o[6]), u, v); return u >= o[1] && u <= o[3] && v >= o[2] && v <= o[4]; };
  const inPass = (p, u, v, m = 0) => { [u, v] = toL(p.F, u, v); return u >= p.r[0] - m && u <= p.r[2] + m && v >= p.r[1] - m && v <= p.r[3] + m; };
  const passAt = (lv, u, v, m = 0) => PASS.some((p) => p.lv === lv && inPass(p, u, v, m));
  const roomAt = (u, v, lv) => ROOMS.find((r) => r.lv === lv && inRoom(r, u, v)) || null;
  const roomLv = (id) => (RM[id] ? RM[id].lv : MD[id] ? MD[id].lv : id === 'garden' ? 2 : id === 'balcony' ? 3 : 1);
  const ENTRIES = PASS.filter((p) => !p.walls).map((p) => { const c = [(p.r[0] + p.r[2]) / 2, (p.r[1] + p.r[3]) / 2], w = p.r[2] - p.r[0] < p.r[3] - p.r[1] ? 'u' : 'v', d = 1.6, a = toW(p.F, ...(w === 'u' ? [c[0] - d, c[1]] : [c[0], c[1] - d])), b = toW(p.F, ...(w === 'u' ? [c[0] + d, c[1]] : [c[0], c[1] + d])), ra = roomAt(a[0], a[1], p.lv), rb = roomAt(b[0], b[1], p.lv); return (ra && rb) || (!ra && !rb) ? null : Object.assign({}, p, { r: wBox(p.F, p.r), loc: p.r, room: ra || rb, inP: ra ? a : b, outP: ra ? b : a }); }).filter(Boolean);

  // ---------- 插在浮岛上的小模块（不再有一整片甲板） ----------
  // 每块都是一个小平台，有自己的高度（哪一层）、自己的歪法；fr 表示跟着某间房一起转
  const mW = (id, u, v) => toW(mFrame(MD[id]), u, v);
  // 城堡没有生产区。保留只读查询接口，旧农田进度仍属于经济存档。
  const PS=4.4, PLOTS=[], HIVES=[];
  // 林中湖（模块 id 还叫 cistern，老存档、伙伴的去处都认这个名字）
  // 林中湖：形状是一圈不规则的圆，水面比岸低一点，湖底 19 格深
  // 古树水城：水 = 整个盆地（第①步底层在 fort_city.js）
  const CITY = PP.CITY, LAKE = CITY ? { u: CITY.CEN[0], v: CITY.CEN[1], rx: CITY.RB, ry: CITY.RB, z: CITY.WL, bot: CITY.FLOOR } : { u: 42.4, v: 37.9, rx: 6.8, ry: 7.0, z: -0.8, bot: -19 };
  const lakeR = (a) => 1 + 0.07 * Math.sin(3 * a + 1.3) + 0.05 * Math.sin(5 * a + 0.4);
  const inLake = CITY ? (u, v, m = 0) => CITY.inBasin(u, v, m) : (u, v, m = 0) => { const x = (u - LAKE.u) / LAKE.rx, y = (v - LAKE.v) / LAKE.ry; return Math.hypot(x, y) < lakeR(Math.atan2(y, x)) - m / 7; };
  // 每间圆屋子自己的方向：f 往外（背对大树），s 往右；家具、陈设都按这个摆
  const lp = (id, f, s2) => { const r = RM[id], a = r.deg * D2R; return [r.c[0] + Math.cos(a) * f - Math.sin(a) * s2, r.c[1] + Math.sin(a) * f + Math.cos(a) * s2]; };
  const lb = (id, f, s2, hf, hs) => { const P = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => lp(id, f + x * hf, s2 + y * hs)); return [Math.min(...P.map((q) => q[0])), Math.min(...P.map((q) => q[1])), Math.max(...P.map((q) => q[0])), Math.max(...P.map((q) => q[1]))]; };
  // 钓鱼：码头东边的水面（岸边那段码头上站着，往东抛）
  const POOL_L = CITY ? { u0: CITY.POND.u0, v0: CITY.POND.v0, u1: CITY.POND.u1, v1: CITY.POND.v1 } : { u0: 26.6, v0: 40.5, u1: 33.5, v1: 49 }; // 0.36：只有古城之池能钓鱼
  const POOL = { z: LAKE.z, lv: 1 };
  const FISH = CITY ? { lv: 1, u: 22.6, v: 9.6 } : { lv: 1, u: 25.4, v: 47.4 }, BOB = CITY ? { u: 22.8, v: 6.2 } : { u: 29.6, v: 46.8 };
  const MAILB = (([u, v]) => ({ u, v }))([22.6, 52.6]), TAP = (([u, v]) => ({ u, v }))([25.5, 53.6]);
  const mailStand = () => [MAILB.u + 1.4, MAILB.v - 0.6], tapStand = () => [TAP.u - 1.4, TAP.v - 0.6];
  const LAMPS = [[21.816,45.8],[26.184,45.8],polarW(71.05,11.064),polarW(-152,11.1)];
  const SLOTS = [20, 62, 124, 160, -30, -100].map((d) => polarW(d, 10.1));
  // 热气球停在码头尽头；鸟巢在地窖屋顶平台的角上
  const BAL_L = { u: 24, v: 55.2 }, NEST_L = (([u, v]) => ({ u, v }))(lp('store', -1.6, -3.4));
  const BALLOON = { u: BAL_L.u, v: BAL_L.v }, NEST = { u: NEST_L.u, v: NEST_L.v };
  // 四盆沿窗弧从内侧照看。沿用各自的存档序号，给门厅至外门留出走道。
  const potAt = (i, r) => { const a = [88, 127, 49, 166][i] * D2R; return lp('green', r * Math.cos(a), r * Math.sin(a)); };
  const GPOTS = Array.from({length: 4}, (_, i) => potAt(i, 3.79));
  const PK = { balloon: 6, fish: 8, mail: 3, tap: 4, deco: 30, lamp: 400, nest: 13, lift: 170, relic: 180, shrine: 175, workshop: 190, coffee:192, gate: 200, globe: 203, lever: 204, rest:205 };
  // 遗物站位随古城几何走，八个存档键及拾取编号的顺序保持不变。
  const RELICS = (() => { if (!PP.CITY) return []; const Cc = PP.CITY, L2 = Cc.LM, at = (deg, r) => { const u = TC[0] + Math.cos(deg * D2R) * r, v = TC[1] + Math.sin(deg * D2R) * r; return [u, v, Cc.groundZ(u, v) + 0.4]; };
    return [['candle', '教堂的银烛台', '烛台底下刻着一行小字：「愿灯火替我们守着这座城。」', 'cath', '#e8eef8'], ['seal', '市政厅的铜印章', '印章上是一棵大树——原来这座城的城徽就是头顶这棵古树。', 'hall', '#e0a050'],
      ['shield', '领主的家徽盾', '盾上画着一块浮在云上的石头，下面写着「它托起了我们」。', 'keep', '#c8504a'], ['jar', '集市的钱罐', '罐子里是一枚枚刻着鱼的小铜币——那时候大家也拿小鱼干当钱吗？', 'mkt', '#d8b050'],
      ['bell', '圆殿里的钟锤', '钟锤上缠着水草。据说城沉下去那天，钟一直响到最后——后来有人把它搬进了圆殿，放在正中间。', 'rotunda', '#b0a080'], ['astro', '天文台的星盘', '星盘上的星星连起来，正好是今晚头顶的那几颗。', 'obs', '#90c0f0'],
      ['boat', '桥下的船铃', '小船早就朽了，只剩一个铃。摇一下，声音在水里传得很远。', 'bridge', '#a0d0c0'], ['shard', '浮石的碎片', '一小块会发光的石头，轻得像羽毛——就是它让整座岛浮在天上。', null, '#7fd8ff']].map(([id, nm, desc, lmK, col], i) => {
      const p = Cc.relicSites?.[id] || (lmK === 'rotunda' ? [Cc.ROTUNDA.u, Cc.ROTUNDA.v, Cc.groundZ(Cc.ROTUNDA.u, Cc.ROTUNDA.v) + 3.2] : lmK ? at(L2[lmK][0], L2[lmK][1] - (lmK === 'obs' ? 9.5 : lmK === 'mkt' ? 0 : 4)) : at(Cc.CRACK.t, Cc.CRACK.r - 2.4));
      return { i, id, nm, desc, col, u: p[0], v: p[1], z: p[2] }; }); })();
  const GAL_LAMPS = () => { const out = []; for (const lv of [1, 2, 3]) { const R1 = GAL[lv], gaps = ROOMS.filter((q) => q.pod && q.lv === lv && !q.noShell).map((q) => q.deg * D2R).concat(lv === 2 ? [RM.store.deg * D2R] : []).concat([LIFT.yaw]);
      for (let i = 4; i < 48; i += 8) { const am = ((i + 0.5) / 48) * 6.2832; if (gaps.some((g) => Math.abs(Math.atan2(Math.sin(am - g), Math.cos(am - g))) < 0.24)) continue; out.push([TC[0] + Math.cos(am) * (R1 - 0.15), TC[1] + Math.sin(am) * (R1 - 0.15), Z[lv] + 4.85, 450 + (lv - 1) * 6 + (i - 4) / 8]); } } return out; };
  /* 神龛（0.36）：岛西边草地上一座小小的石台神龛，朝着大树；里面供着一尊小佛像，前面一张供桌、一只铜香炉、一块挂许愿牌的木架。
     平时来这里上香、许愿，愿望实现了回来还愿（互动在 island.js 的 shrinePop） */
  const SHRINE = { u: 3.719, v: 32.873 }; // 两级石台避让工坊外墙和柴房窗脚
  // 厨房与门厅之间的空隙贯通到树冠，旧站位正对门厅的屋檐。
  const LIFT = (() => {
    const deg=61.5, yaw=deg*D2R, dx=Math.cos(yaw),dy=Math.sin(yaw), r=10;
    const at=(x,y,z=0)=>[TC[0]+dx*x-dy*y,TC[1]+dy*x+dx*y,z];
    const [u,v]=at(r,0);
    const radius=12.74,[cu,cv]=at(radius,0),gate=11.697;
    const z=[null,Z[1]+.5,Z[2]+.25,Z[3]+.25],stops=[1,2,3];
    // 栅门随篮移动，不能烘进静态楼板。走路时只封住栅门和导柱之间的井道。
    function hits(x,y,h,tall) {
      if(Math.abs(x-cu)>2.2||Math.abs(y-cv)>2.2||h>39.6||h+tall<.09)return false;
      const X=x-cu,Y=y-cv,d=X*dx+Y*dy,w=Math.abs(Y*dx-X*dy);
      if(d<gate-radius-.3||d>1.218||w>1.222)return false;
      return h<4.31||stops.some(l=>h<z[l]+4.19&&h+tall>z[l]-.52);
    }
    return {deg,yaw,dx,dy,r,u,v,at,radius,cu,cv,gate,z,stops,hits,bell:[gate-.407,1.067]};
  })();
  const TREES_L = [];
  const bowerPosts=[[-6.076,-2.65],[-6.076,2.504],[2.518,-2.65],[2.518,2.504]];
  const deckSeat=[
    {room:'bower',id:168,x:-3.154,y:1.739,w:1.74,read:true},
    {room:'seaview',id:169,x:-3.841,y:1.662,w:1.975},
  ];
  const roofSeat={x:14.411,y:7.433,w:1.723,id:159};
  const FIXED = [
    ...bowerPosts.map(([x,y])=>{const [u,v]=ctr(bower);return [1,'c',...toW(bower,u+x,v+y),.264]}),
    [1,'c',MAILB.u,MAILB.v,.6], [1,'c',TAP.u,TAP.v,.8],
    ...LAMPS.map(([u,v])=>[1,'c',u,v,.35]),
    ...LIFT.stops.map(lv=>[lv,'c',LIFT.cu,LIFT.cv,1.231]),
    [2,'c',NEST.u,NEST.v,.97], [1,BAL_L.u-1.6,BAL_L.v-1.4,BAL_L.u+1.6,BAL_L.v+1.4],
  ];

  // ---------- 屋里的固定陈设 ----------
  const FIX = [];
  const fx = (room, id, at, d, label, cur, ob, o) => FIX.push(Object.assign({ room, id, at, do: d, label, cur, ob: ob || [] }, o));
  fx('hall', 140, lp('hall', 0, -2.6), 'sit', '门厅长凳：坐一会儿', 'rest', [lb('hall', -.61, -4.3, 1.36, .6)], { spot: (([u, v]) => ({ u, v, dz: 1.946, yaw: RM.hall.deg * D2R }))(lp('hall', -.627, -4.068)) });
  fx('kitchen', 141, lp('kitchen', 1.9, -1.5), 'cookp', '灶台：做菜（打开菜谱）', 'cook', [lb('kitchen', 3.7, -1.5, 0.8, 1.2)]);
  fx('kitchen', 142, lp('kitchen', 1.9, 1.5), 'drink', '水槽：喝口水', 'water', [lb('kitchen', 3.012, 2.144, .331, .698)]);
  fx('dining', 143, lp('dining', -2.8, 0), 'dine', '餐桌：吃一份做好的菜', 'cook', [lb('dining', -0.4, 0, 1.3, 2.4)]);
  fx('library', 145, lp('library', 2.2, 0), 'dex', '书架：翻图鉴（植物、特产、钓鱼）', 'use', [lb('library', 3.93, .475, .61, 1.994)]);
  // 从扶手左前方靠近，避开地球仪底座。起跳和下椅使用同一块通行网格。
  fx('library', 146, lp('library', -.83, 2.03), 'read', '阅读椅：坐着看书', 'rest', [lb('library', 1.0, 3.2, 0.9, 0.9)], { spot: (([u, v]) => ({ u, v, dz: 1.913, yaw: RM.library.deg * D2R + Math.PI }))(lp('library', .801, 3.2)) });
  fx('bath', 144, lp('bath', -.63, 0), 'bath', '浴缸：洗个泡泡澡（水是树冠里接的雨水）', 'use', [sq(lp('bath',2.33,0),1.93),sq(lp('bath',4.336,0),.16)]);
  fx('workshop', 147, lp('workshop', 2.8, 0), 'craft', '工作台：用材料做东西', 'use', [lb('workshop', 4.5, -0.45, 0.8, 2.15)]);
  fx('store', 148, lp('store', 2.6, 0.4), 'store', '储物柜：看看背包里的东西', 'use', [lb('store', 4.3, 0.4, 0.6, 1.1)]);
  fx('store', 152, lp('store', 2.0, -2.0), 'stoke', '石炉：添柴（全屋的热水和暖气都靠它）', 'use', [lb('store', 3.7, -2.4, 0.9, 1.0)]);
  fx('attic', 149, lp('attic', 1.6, 1.4), 'rummage', '旧木箱：翻一翻（说不定有小鱼干）', 'use', [lb('attic', 3.26, .803, .888, .668)]);
  const helmShift=.93;
  fx('cockpit', 150, lp('cockpit',-1.52,1.52), 'chart', '海图桌：摊开旅行地图', 'use', [lb('cockpit',-1.52,2.93,1.16,.72)]);
  fx('cockpit', 151, lp('cockpit', .253-helmShift, 0), 'helm', '舵轮：看看浮岛往哪飘', 'use', [lb('cockpit', 2.2-helmShift, 0, 0.8, 1.2)]);
  fx('cockpit', 158, lp('cockpit', 1.81-helmShift, -2.47), 'tele', '望远镜：看看天上', 'use', [lb('cockpit', 2.367-helmShift, -1.641, .285, .274)]);
  fx('shed', 155, lp('shed', 0.5, 0), 'wood', '柴堆：抱一捆柴去地窖的石炉', 'use', [lb('shed', 2.5, 0, 1.2, 2.6)]);
  fx('green', 156, lp('green', 2.4, -2.4), 'drink', '温室的水桶：喝口水', 'water', [lb('green', 3.4, -2.8, 0.5, 0.5)]);
  fx('green', 157, lp('green', -1.38, -2.90), 'tend', '花架：照看花草', 'water', [lb('green', -1.36, -4.13, 1.55, 0.35)]);
  fx('green', 165, lp('green', 0.6, -2.61), 'valve', '暖气阀门（点开调）', 'use', [lb('green', 0.6, -4.7, 0.3, 0.3)]);
  {
    const {x,y,w}=roofSeat;
    fx('garden',roofSeat.id,[x,y+1.82],'sit','平台长椅：晒太阳','rest',[[x-w,y-.76,x+w,y+.76]],{spot:{u:x,v:y,dz:2.386}});
    fx('garden',PK.nest,[NEST.u+1.583,NEST.v-1.277],'nest','鸟巢：安静地看小鸟','use',[]);
  }
  for (const seat of deckSeat) {
    const {room,id,x,y,w,read}=seat, [cx,cy]=ctr(MD[room]), u=cx+x,v=cy+y;
    fx(room,id,[u,v-1.844],read?'read':'sit',read?'临水花廊：在花荫下看书':'看海露台：坐下看云海','rest',
      [[u-w,v-.763,u+w,v+.787]],{spot:{u,v:v-.064,dz:2.462}});
  }
  fx('bedroom', 166, lp('bedroom', 1.6, -1.2), 'sleep', '卧室的床：睡一觉', 'rest', [lb('bedroom', 3.7, 0, 1.3, 2.4)], {
    // 床脚与书桌之间的横向空地。长身伙伴在地面蜷卧，避免头尾悬到床铺外。
    beside:[
      {at:lp('bedroom',1.356,-1.2),yaw:0,space:[2.4,3.15,1.045]},
      {at:lp('bedroom',.95,-2.72),yaw:Math.PI/2,space:[1.4,1.76,1.11]}
    ],
    spot: (([u, v]) => ({ u, v, dz: 2.247, yaw: 0 }))(lp('bedroom', 3.242, -.146))
  });
  fx('laundry', 167, lp('laundry', 1.0, 0), 'wash', '洗衣盆：搓搓洗洗', 'use', [lb('laundry', 2.7, 0, 0.9, 1.3)]);
  GPOTS.forEach(([u, v], i) => fx('green', 160 + i, potAt(i, 1.64), 'pot', '花盆', 'water', [[u - 0.9, v - 0.9, u + 0.9, v + 0.9]], { i }));
  const HUT_ACT = {
    '起居室的小凸窗间': { act: '窝在窗台上看云' }, '卧室的小书房': { act: '在书桌前写写画画' }, '阁楼的观景窗': { act: '抱着毯子窝在窗台上，数星星' }, '图书室的读书角': { act: '窝进扶手椅看书' },
    '餐厅的茶水间': { act: '泡一壶茶' }, '工作间的零件仓': { act: '在零件盒里找螺丝' }, '驾驶室的小画室': { act: '画一幅画' }, '瞭望小屋': { act: '拿望远镜看看远处' },
    '海图室': { act: '看看海图，浮岛飘到哪儿了' }, '门厅的雨具间': { act: '穿雨衣、拿把伞' }, '浴室的蒸汽间': { act: '蒸一蒸，暖洋洋' }, '储藏间的腌菜间': { act: '尝一口腌菜' },
  };
  HUTS.forEach((r,k)=>{
    const [a,b,c,d]=r.r,cv=(b+d)/2,use=r.use;
    const act=HUT_ACT[r.nm]?.act || (use==='sit'?'坐在窗边':use==='read'?'看看书':use==='drink'?'喝口水':'翻一翻');
    // 坐面位于旋转前的小屋坐标内。到落地和跳回走道时，使用与建模相同的房间变换。
    let spot;
    if(r.nm==='起居室的小凸窗间')spot={u:c-.945,v:cv,dz:2.195,yaw:Math.PI/2};
    else if(r.nm==='卧室的小书房')spot={u:c-2.211,v:cv,dz:2.113,yaw:0};
    else if(r.nm==='图书室的读书角')spot={u:c-1.251,v:b+1.06,dz:1.913,yaw:Math.PI};
    else if(r.nm==='浴室的蒸汽间')spot={u:c-.825,v:cv,dz:3,yaw:Math.PI/2};
    else if(use==='sit')spot={u:c-.841,v:cv,dz:2.045,yaw:Math.PI/2};
    // 小屋走道只有一条，长身的伙伴在窗下或书桌前横向休息，给茶几、书箱和热石桶让位。
    const desk=r.nm==='卧室的小书房',steam=r.nm==='浴室的蒸汽间',watch=r.nm==='瞭望小屋';
    const beside={
      at:toW(r,a+(desk ? 1.915 : 1.74),cv+(desk ? -1.43 : steam ? .23 : watch ? -.573 : -.23)),
      yaw:r.rot+(desk ? Math.PI : steam||watch ? Math.PI/2 : -Math.PI/2),
      space:[desk||steam ? 1.15 : 1.25,1.698,desk||steam ? .73 : .78]
    };
    fx(r.id,110+k,[a+1.3,cv],use,r.nm+'：'+act,use==='sit'?'rest':'use',
      [[c-1.4,b+.3,c-.3,d-.3]],spot?{spot,beside:[beside]}:undefined);
  });
  // 老茶水间保留壶的泡茶操作，在同一间房加入可实际出杯的意式机。
  const CAFE=(()=>{
    const hut=HUTS.find(r=>r.nm==='餐厅的茶水间');
    if(!hut)return null;
    const [a,b,c,d]=hut.r, cv=.5*(b+d), u=c-1.185;
    const tea=FIX.find(item=>item.id===110+HUTS.indexOf(hut));
    if(tea)tea.ob=[];
    fx(hut.id,PK.coffee,[u-2.55,cv],'coffee','晨雾咖啡角：研磨、冲煮、品饮','use',[[u-1.1*FS,cv-2.4*FS,u+1.1*FS,cv+2.4*FS]]);
    return {room:hut.id,u,v:cv,r:1};
  })();
  FIX.forEach((f) => { f.lv = roomLv(f.room); const fr = frameOf(f.room); f.F = fr; f.obL = f.ob; if (!fr) return; f.atL = f.at; f.at = toW(fr, ...f.at); f.ob = f.ob.flatMap((b) => rectObs(fr, null, b)); if (f.spot) { const w = toW(fr, f.spot.u, f.spot.v); f.spot = Object.assign({}, f.spot, { u: w[0], v: w[1] }); } });
  // 旋转后的矩形外包框会封住蒸汽间与两间凸窗。行走使用实物截面，装修保留较宽的防叠放范围。
  for(const f of FIX){
    // 厨房和露台成 36° 夹角。让灶台和水槽的行走轮廓跟随柜身，避免两个世界坐标外框封死过道。
    if(f.id===141)f.ob=[3.162,3.512,3.862].flatMap(x=>[-2.139,-1.759,-1.378,-.997,-.617].map(y=>['c',...lp('kitchen',x,y),.35]));
    if(f.id===142)f.ob=[1.757,2.144,2.531].map(y=>['c',...lp('kitchen',3.012,y),.366]);
    if(f.id===144)f.ob=[['c',...lp('bath',2.33,0),1.93],['c',...lp('bath',4.336,0),.154]];
    if(f.id===151)f.ob=[-.47,0,.47].flatMap(t=>[-.94,-.52,0,.52,.94].map(y=>['c',...lp('cockpit',2.2+t-helmShift,y),.39]));
    if(f.id===150)f.ob=[-.84,-.42,0,.42,.84].flatMap(t=>[-.39,0,.39].map(y=>['c',...lp('cockpit',-1.52+t,2.93+y),.44]));
  }
  // obL 用于布置校验。预留站位和穿过花架的走道，不能把预留区当成实体障碍。
  for(const f of FIX)if(f.room==='green'){
    f.obL=[...f.obL,sq(f.at,.54)];
    if(f.id===157)for(const p of [[-2.8,-1.98],[-1.36,-1.09],[0,-.51],[1.43,-.12],[2.72,.45]])
      f.obL.push(sq(lp('green',...p),.715));
  }

  // ---------- 寻路 ----------
  const WT = 0.5;
  const RSEG = (r) => Math.max(24, Math.round(r.c[2] * 5));
  const ringGap = (r, i) => { const n = RSEG(r), a = ((i + 0.5) / n) * 6.2832, u = r.c[0] + Math.cos(a) * r.c[2], v = r.c[1] + Math.sin(a) * r.c[2]; return passAt(r.lv, u, v, 0.15); };
  function sideSegs(lv, ax, at, a0, a1, fr) {
    let segs = [[a0, a1]];
    for (const p of PASS) { if (p.lv !== lv || p.F !== (fr || null)) continue; const [u0, v0, u1, v1] = p.r; let g0, g1; if (ax === 'v' && at >= v0 - 0.01 && at <= v1 + 0.01) { g0 = u0; g1 = u1; } else if (ax === 'u' && at >= u0 - 0.01 && at <= u1 + 0.01) { g0 = v0; g1 = v1; } else continue;
      segs = segs.flatMap(([s, e]) => { if (g1 <= s || g0 >= e) return [[s, e]]; const o = []; if (g0 > s) o.push([s, g0]); if (g1 < e) o.push([g1, e]); return o; }); }
    return segs;
  }
  const sideHoles = (lv, ax, at, a0, a1, fr) => { const segs = sideSegs(lv, ax, at, a0, a1, fr), out = []; let cur = a0; for (const [s, e] of segs) { if (s > cur + 0.01) out.push([cur, s]); cur = e; } if (cur < a1 - 0.01) out.push([cur, a1]); return out; };
  function wallObs(lv) {
    const out = [];
    for (const r of ROOMS) {
      if (r.lv !== lv) continue;
      if (isRound(r)) { const n = RSEG(r); for (let i = 0; i < n; i++) { if (ringGap(r, i)) continue; const a = ((i + 0.5) / n) * 6.2832; out.push([lv, 'c', r.c[0] + Math.cos(a) * r.c[2], r.c[1] + Math.sin(a) * r.c[2], 0.32]); } continue; }
      const [u0, v0, u1, v1] = r.r, fr = r.rot ? r : null;
      for (const [ax, at, a0, a1] of [['v', v0, u0, u1], ['v', v1, u0, u1], ['u', u0, v0, v1], ['u', u1, v0, v1]]) for (const [s, e] of sideSegs(lv, ax, at, a0, a1, fr)) {
        if (fr) { if (e - s > 0.05) out.push(...(ax === 'v' ? segCircles(fr, lv, [s, at], [e, at], 0.34) : segCircles(fr, lv, [at, s], [at, e], 0.34))); continue; }
        out.push(ax === 'v' ? [lv, s - WT / 2, at - WT / 2, e + WT / 2, at + WT / 2] : [lv, at - WT / 2, s - WT / 2, at + WT / 2, e + WT / 2]);
      }
    }
    for (const p of PASS) { if (p.lv !== lv || !p.walls) continue; const [u0, v0, u1, v1] = p.r, L = p.walls === 'v' ? [[[u0, v0], [u1, v0]], [[u0, v1], [u1, v1]]] : [[[u0, v0], [u0, v1]], [[u1, v0], [u1, v1]]];
      for (const [a, b] of L) { if (p.F) out.push(...segCircles(p.F, lv, a, b, 0.34)); else out.push([lv, Math.min(a[0], b[0]) - (p.walls === 'u' ? WT / 2 : 0), Math.min(a[1], b[1]) - (p.walls === 'v' ? WT / 2 : 0), Math.max(a[0], b[0]) + (p.walls === 'u' ? WT / 2 : 0), Math.max(a[1], b[1]) + (p.walls === 'v' ? WT / 2 : 0)]); } }
    return out;
  }
  function floorAt(lv, u, v) {
    for (const q of MODS) if (q.lv === lv && inMod(q, u, v, 0.45)) { if (q.kind === 'pool' && inLake(u, v, -0.7)) continue; return true; } // 湖里不算地面（伙伴不往水里走）
    for (const r of ROOMS) if (r.lv === lv && inRoom(r, u, v)) return true;
    for (const o of OPEN) if (o[0] === lv && inOpen(o, u, v)) return true;
    for (const g of RINGS) if (g.lv === lv) { const d = Math.hypot(u - g.c[0], v - g.c[1]); if (d >= g.r0 && d <= g.r1) return true; } // 树腰回廊、地窖屋顶平台、树心楼梯的落脚台
    if (CITY && lv === 1 && CITY.inBasin(u, v, 0.4) && !CITY.inPond(u, v, 1.1) && Math.hypot(u - TC[0], v - TC[1]) > 7.6) return true; // 0.36：盆地填成地面了，伙伴也能在地上走
    return passAt(lv, u, v);
  }
  // 量一圈：每个方向上最远的东西有多远，甲板就伸到那儿再多一点；顶点之间是直边，所以甲板是一块块折出来的
  function makeDeck() {
    if (CITY) { POLY = []; for (let k = 0; k < 120; k++) { const t = (k / 120) * Math.PI * 2, r = CITY.rimR(t); POLY.push([CEN[0] + Math.cos(t) * r, CEN[1] + Math.sin(t) * r]); } JETS = []; return; } // 古树水城：甲板的边就是岛的岩顶外沿
    const S = [], add = (u, v, pad = 0) => S.push([u, v, pad]);
    for (const r of ROOMS) { if (r.lv > 1 || r.id === 'green') continue; if (r.c) { for (let i = 0; i < 24; i++) add(r.c[0] + Math.cos(i / 24 * 6.2832) * r.c[2], r.c[1] + Math.sin(i / 24 * 6.2832) * r.c[2], 0.6); continue; } const fr = r.rot ? r : null, [a, b, c, d] = r.r; for (let k = 0; k <= 6; k++) { const t = k / 6; for (const q of [[a + (c - a) * t, b], [a + (c - a) * t, d], [a, b + (d - b) * t], [c, b + (d - b) * t]]) add(...toW(fr, ...q), -2.6); } }
    for (const p of PASS) if (p.lv === 1) { const q = wBox(p.F, p.r); add(q[0], q[1], -1.5); add(q[2], q[3], -1.5); add(q[0], q[3], -1.5); add(q[2], q[1], -1.5); }
    { const [a, b, c, d] = MD.cistern.r; for (const [u, v] of [[a, b], [c, b], [a, d], [c, d], [(a + c) / 2, d], [c, (b + d) / 2]]) add(u, v, -1.2); } // 湖也在甲板上
    add(4.2, -4.6, 4); // 守护树的树脚也要落在船体上
    for (const id of ['courtA', 'courtB', 'courtC']) { const q = MD[id], [a, b, c, d] = q.r; for (const [u, v] of [[a, b], [c, b], [a, d], [c, d], [(a + c) / 2, d]]) add(...mW(id, u, v), -2.4); }
    const N = 17, V = [];
    for (let k = 0; k < N; k++) {
      const th = ((k + (H(k, 7) - 0.5) * 0.5) / N) * Math.PI * 2; let need = 12;
      for (const [u, v, pad] of S) { const d = Math.atan2(v - CEN[1], u - CEN[0]) - th, dd = Math.abs(Math.atan2(Math.sin(d), Math.cos(d))); if (dd < (Math.PI / N) * 1.6) need = Math.max(need, Math.hypot(u - CEN[0], v - CEN[1]) * Math.cos(Math.min(dd, 1.2)) + pad + 1.2); }
      V.push([th, need + H(k, 3) * 1.6 * (k % 3 === 1 ? 1.6 : 1)]);
    }
    for (let it = 0; it < 40; it++) { POLY = V.map(([th, r]) => [CEN[0] + Math.cos(th) * r, CEN[1] + Math.sin(th) * r]); let ok = true; for (const [u, v, pad] of S) if (pad >= 0 && !inPoly(u, v, Math.max(1.5, pad))) { ok = false; const th = Math.atan2(v - CEN[1], u - CEN[0]); V.forEach((q) => { const d = Math.abs(Math.atan2(Math.sin(q[0] - th), Math.cos(q[0] - th))); if (d < (Math.PI * 2 / N) * 1.05) q[1] += 0.5; }); } if (ok) break; }
    POLY = V.map(([th, r]) => [CEN[0] + Math.cos(th) * r, CEN[1] + Math.sin(th) * r]);
    // 斜着伸出去的栈桥：从甲板边上往外，方向故意歪一点
    JETS = []; // 栈桥早就不画了，原来还偷偷算作能走的地方（宠物会走到半空）：不再算
  }
  makeDeck();
  // 栏杆（局部坐标，跟着花园 / 阳台转）
  const PARA = []; // 老的屋顶花园 / 卧室阳台的石栏杆都没有了
  const PARA_OB = PARA.flatMap((q) => rectObs(frameOf(q[5]), q[0], q.slice(1, 5)));
  // 第一人称和伙伴的障碍范围。细立柱不可穿行，长椅可坐可跳上。
  const SOLID_H = (o) => (o[1] === 'c' && o[4] < 0.5 ? 9 : 3);
  const solid = (extra) => [
    ...[0, 1, 2, 3].flatMap((l) => wallObs(l).map((o) => ({ o, h: WH - 0.2, wall: 1 }))),
    ...PARA_OB.map((o) => ({ o, h: 2.4, rail: 1 })),
    ...FIXED.map(o=>({o,h:SOLID_H(o)})),
    ...FIX.flatMap((f) => f.ob.map((b) => ({ o: [f.lv, ...b], h: 3 }))),
    ...TREES_L.map(([id, u, v]) => { const w = mW(id, u, v); return { o: [MD[id].lv, 'c', w[0], w[1], 0.75], h: 12, wall: 1 }; }),
    ...(MD.pergola ? [{ o: [2, 'c', ...mW('pergola', -3.4, 15.2), 0.6], h: 7, wall: 1 }] : []),
    ...(extra || []).map((o) => ({ o, h: SOLID_H(o) })),
  ];
  const AREA = { z: Z, inF: floorAt, ramps: RAMPS, solid, obst: (extra) => [...wallObs(0), ...wallObs(1), ...wallObs(2), ...wallObs(3), ...PARA_OB, ...FIXED, ...FIX.flatMap((f) => f.ob.map((b) => [f.lv, ...b])), ...(extra || [])] };

  // ---------- 画 ----------
  const showLv = (cut, lv) => !cut || lv <= cut.lv;
  const LOW = (cut) => (cut && cut.low != null ? cut.low : 2.2); // 朝镜头那面墙压到多高（详细视图里几乎全拆掉）
  const facing = (cut, nu, nv) => !!cut && nu * cut.vu + nv * cut.vv > 0.01;
  const roomH = (r) => (r.h || WH);
  // ---------- 温暖、塞得满满的手工小屋风格：每面墙没门窗的空段（放壁炉、置物架用） ----------
  const SPANS = {};
  function wallSpans(r, noWin) {
    const key = r.id + (noWin ? '#' : ''); if (SPANS[key]) return SPANS[key]; const out = []; if (r.c || r.glass) return (SPANS[key] = out);
    const fr = r.rot ? r : null, [u0, v0, u1, v1] = r.r;
    const minus = (lo, hi, cuts) => { let segs = [[lo, hi]]; for (const [s0, e0] of cuts) segs = segs.flatMap(([x, y]) => (e0 <= x || s0 >= y ? [[x, y]] : [[x, s0], [e0, y]].filter(([p0, q0]) => q0 - p0 > 0.05))); return segs; };
    for (const [ax, at, a0, a1, nu, nv] of [['v', v0, u0, u1, 0, -1], ['v', v1, u0, u1, 0, 1], ['u', u0, v0, v1, -1, 0], ['u', u1, v0, v1, 1, 0]]) {
      const sg = ax === 'v' ? nv : nu, doors = sideHoles(r.lv, ax, at, a0, a1, fr), ext = exteriorParts(r, ax, at, a0, a1), wins = noWin ? [] : ext.flatMap(([a, b]) => windowsOn(r, ax, at, a, b, doors.map(([s0, e0]) => [s0, e0, 0, DOOR_H])));
      for (const [s0, e0] of minus(a0 + 0.6, a1 - 0.6, doors.map(([a, b]) => [a - 1.1, b + 1.1]).concat(wins.map((w) => [w[0] - 0.2, w[1] + 0.2])))) if (e0 - s0 > 1.3) out.push({ ax, at, sg, s: s0, e: e0, f: at - sg * (WT / 2) });
    }
    return (SPANS[key] = out);
  }
  // 壁炉：起居室、卧室各一个，砌在最长的一段空墙上
  const HEARTH = {};
  for (const id of ['living', 'bedroom']) { const r = RM[id]; if (!r || r.c) continue; for (const sp of wallSpans(r, true).filter((q) => q.e - q.s >= 3.6).sort((a, b) => (b.e - b.s) - (a.e - a.s))) { if (HEARTH[id]) break;
    const W2 = id === 'living' ? 2.5 : 1.5, d = 1.5, near = sp.f, far = sp.f - sp.sg * d, P = (a, b) => (sp.ax === 'v' ? [a, b] : [b, a]);
    /* 在这段墙上挑一个不碰到房间里固定摆设（床、桌子……）的位置 */
    const obs = FIX.filter((f) => f.room === id).flatMap((f) => f.obL || f.ob), hit = (cc) => obs.some((o) => { const rc2 = sp.ax === 'v' ? [cc - W2 - 0.2, Math.min(near, far) - 0.2, cc + W2 + 0.2, Math.max(near, far) + 0.2] : [Math.min(near, far) - 0.2, cc - W2 - 0.2, Math.max(near, far) + 0.2, cc + W2 + 0.2]; if (o[0] === 'c') return o[2] > rc2[0] - o[4] && o[2] < rc2[2] + o[4] && o[3] > rc2[1] - o[4] && o[3] < rc2[3] + o[4]; return o[2] > rc2[0] && o[0] < rc2[2] && o[3] > rc2[1] && o[1] < rc2[3]; });
    let c = null; for (let cc = sp.e - W2 - 0.2; cc >= sp.s + W2 + 0.2; cc -= 0.25) if (!hit(cc)) { c = cc; break; } if (c == null) continue;
    const rc = sp.ax === 'v' ? [c - W2, Math.min(near, far), c + W2, Math.max(near, far)] : [Math.min(near, far), c - W2, Math.max(near, far), c + W2];
    HEARTH[id] = { sp, c, W2, d, front: P(c, sp.f - sp.sg * (d + 1.4)), fire: P(c, sp.f - sp.sg * (d * 0.45)), rc };
    fx(id, id === 'living' ? 170 : 171, HEARTH[id].front, 'warm', '壁炉：烤烤火，暖和一下', 'rest', [rc]); const f = FIX[FIX.length - 1], fr = frameOf(id); f.lv = roomLv(id); f.F = fr; f.obL = f.ob; if (fr) { f.atL = f.at; f.at = toW(fr, ...f.at); f.ob = f.ob.flatMap((q) => rectObs(fr, null, q)); } } }
  function wallPiece(m, ax, at, a0, a1, z0, z1, side, col, mat, holes) {
    const w0 = side > 0 ? at : at - WT / 2, w1 = side > 0 ? at + WT / 2 : at;
    const Bx = (s, e, zz0, zz1) => { if (e - s < 0.01 || zz1 - zz0 < 0.01) return; if (ax === 'v') m.box(s, w0, zz0, e, w1, zz1, col, mat); else m.box(w0, s, zz0, w1, e, zz1, col, mat); };
    const hs = (holes || []).filter((h) => h[1] > a0 && h[0] < a1).sort((p, q) => p[0] - q[0]);
    let cur = a0;
    for (const h of hs) { const s = Math.max(a0, h[0]), e = Math.min(a1, h[1]); Bx(cur, s, z0, z1); if (h[2] > 0) Bx(s, e, z0, Math.min(z1, z0 + h[2])); if (z0 + h[3] < z1) Bx(s, e, Math.max(z0, z0 + h[3]), z1); cur = Math.max(cur, e); }
    Bx(cur, a1, z0, z1);
  }
  function exteriorParts(r, ax, at, a0, a1) {
    let segs = [[a0, a1]];
    for (const o of ROOMS) {
      if (o === r || o.lv !== r.lv || isRound(o) || (o.rot || 0) !== (r.rot || 0)) continue; const [u0, v0, u1, v1] = o.r; let s, e;
      if (ax === 'v' && (Math.abs(v0 - at) < 0.01 || Math.abs(v1 - at) < 0.01)) { s = u0; e = u1; } else if (ax === 'u' && (Math.abs(u0 - at) < 0.01 || Math.abs(u1 - at) < 0.01)) { s = v0; e = v1; } else continue;
      segs = segs.flatMap(([p, q]) => { if (e <= p || s >= q) return [[p, q]]; const out = []; if (s > p) out.push([p, s]); if (e < q) out.push([e, q]); return out; });
    }
    return segs;
  }
  function windowsOn(r, ax, at, a0, a1, doors) {
    const L = a1 - a0, n = Math.max(1, Math.floor(L / 3.8)), out = [], tall = roomH(r) >= 13;
    const hr = typeof HEARTH !== 'undefined' && HEARTH[r.id] && HEARTH[r.id].sp.ax === ax && Math.abs(HEARTH[r.id].sp.at - at) < 0.01 ? HEARTH[r.id] : null;
    for (let i = 0; i < n; i++) { const c = a0 + (L * (i + 0.5)) / n; if (doors.some((d) => c > d[0] - 1.6 && c < d[1] + 1.6)) continue; if (hr && c > hr.c - hr.W2 - 1.2 && c < hr.c + hr.W2 + 1.2) continue; /* 壁炉那一段不开窗 */ const w = (i + r.lv + Math.round(at)) % 3 === 0 ? 0.7 : 0.95, top = tall ? (i % 2 ? 10.4 : 11) : 9; out.push([c - w, c + w, 4.4, top]); }
    return out;
  }
  /* 室内收边：踢脚线（门口断开）、腰线、顶角线、窗帘、挂画——让房间看起来精致一点 */
  const LAMP_ROOMS = { living: '#e8c890', bedroom: '#f0c8d0', library: '#c8d8a8', hall: '#e8d8b0', kitchen: '#f0e0b0', bath: '#d0e4ec' };
  const ART_ROOMS = new Set(['living', 'bedroom', 'dining', 'library', 'hall', 'kitchen']);
  const CURT = { living: '#8a5a4a', bedroom: '#c87a8a', dining: '#6a8a5a', library: '#5a6a8a', hall: '#8a6a4a', kitchen: '#c8a060', bath: '#7aaab8', laundry: '#9ab0b0', store: '#8a7a5a', shed: '#7a6a4a' };
  const ARTS = [['#a8d0e8', '#7aa860', '#4f7a4a'], ['#f0c8a0', '#d89060', '#8a5a4a'], ['#c8d8f0', '#e8eef4', '#7a8aa0'], ['#f4e0a8', '#e8b860', '#6a8a4a'], ['#b8c8e8', '#3f6a9a', '#e8d8a0']];
  function interiorTrim(m, r, ax, at, a0, a1, sg, holes, z, top, full) {
    if (r.glass || r.c) return;
    const f = at - sg * WT / 2;
    const B = (s, e, z0, z1, d, col, mat) => { if (e - s < 0.05 || z1 - z0 < 0.02) return; const p1 = f - sg * d, w0 = Math.min(f, p1), w1 = Math.max(f, p1); if (ax === 'v') m.box(s, w0, z0, e, w1, z1, col, mat); else m.box(w0, s, z0, w1, e, z1, col, mat); };
    const minus = (lo, hi, cuts) => { let segs = [[lo, hi]]; for (const [s0, e0] of cuts) segs = segs.flatMap(([x, y]) => (e0 <= x || s0 >= y ? [[x, y]] : [[x, s0], [e0, y]].filter(([p0, q0]) => q0 - p0 > 0.05))); return segs; };
    const wood = shade(r.fl, 0.68), lo = a0 + WT / 2 + 0.05, hi = a1 - WT / 2 - 0.05;
    const doorCuts = holes.filter((hh) => hh[2] < 0.7).map((hh) => [hh[0] - 0.34, hh[1] + 0.34]);
    const wain = !r.hut && top > z + 3.6, pan = shade(r.in, 0.86), stile = shade(r.in, 0.76), winCuts = holes.filter((hh) => hh[2] >= 0.7 && hh[2] < 3.2).map((hh) => [hh[0] - 0.1, hh[1] + 0.1]);
    for (const [s0, e0] of minus(lo, hi, doorCuts)) { B(s0, e0, z, z + 0.55, 0.14, wood, M.plank); if (top > z + 3.6) B(s0, e0, z + 3.05, z + 3.3, 0.09, wood, M.plank);
      // 护墙板：踢脚线到腰线之间一块漆过的木板，竖着一格一格分开，每格中间一圈细压条
      if (wain) for (const [s1, e1] of minus(s0, e0, winCuts)) { B(s1, e1, z + 0.55, z + 3.05, 0.04, pan, 0); const n = Math.max(1, Math.round((e1 - s1) / 1.6)), wd = (e1 - s1) / n;
        for (let k = 0; k <= n; k++) { const c = s1 + k * wd; B(Math.max(s1, c - 0.07), Math.min(e1, c + 0.07), z + 0.55, z + 3.05, 0.07, stile, 0); }
        for (let k = 0; k < n; k++) { const a = s1 + k * wd + 0.32, b = s1 + (k + 1) * wd - 0.32; if (b - a < 0.3) continue; B(a, b, z + 0.95, z + 1.02, 0.06, stile, 0); B(a, b, z + 2.58, z + 2.65, 0.06, stile, 0); B(a, a + 0.07, z + 0.95, z + 2.65, 0.06, stile, 0); B(b - 0.07, b, z + 0.95, z + 2.65, 0.06, stile, 0); } } }
    if (full) for (const [s0, e0] of minus(lo, hi, holes.filter((hh) => hh[3] > top - z - 0.5).map((hh) => [hh[0] - 0.1, hh[1] + 0.1]))) B(s0, e0, top - 0.42, top, 0.22, shade(r.in, 0.9), 0); // 顶角线遇到比墙还高的门（小隔间的门）就断开，不横穿门洞
    if (!r.hut && top > z + 9.5) for (const hh of holes) if (hh[2] > 1) { const col = CURT[r.id] || '#8a7a6a', zb = z + hh[2] - 0.7, zt = z + hh[3] + 0.3;
      B(hh[0] - 0.95, hh[0] - 0.35, zb, zt, 0.16, col, M.cloth); B(hh[1] + 0.35, hh[1] + 0.95, zb, zt, 0.16, col, M.cloth); B(hh[0] - 1.1, hh[1] + 1.1, zt + 0.05, zt + 0.2, 0.22, '#5a4030', M.metal); }
    if (ART_ROOMS.has(r.id) && top > z + 8.2) { const free = minus(lo + 0.5, hi - 0.5, holes.map((hh) => [hh[0] - 1.2, hh[1] + 1.2])).sort((p0, q0) => (q0[1] - q0[0]) - (p0[1] - p0[0]))[0];
      if (free && free[1] - free[0] > 2.8) { const c = (free[0] + free[1]) / 2, w = Math.min(1.5, (free[1] - free[0]) / 2 - 0.4), A = ARTS[Math.abs(Math.round(at * 7 + c * 3)) % ARTS.length];
        B(c - w, c + w, z + 4.8, z + 7.4, 0.1, '#5a3a24', M.plank); B(c - w + 0.18, c + w - 0.18, z + 6.0, z + 7.22, 0.13, A[0], 0); B(c - w + 0.18, c + w - 0.18, z + 5.5, z + 6.05, 0.135, A[1], 0); B(c - w + 0.18, c + w - 0.18, z + 4.98, z + 5.55, 0.14, A[2], 0); } }
  }
  // 哪几间房要「塞满」：架子上放什么、梁上挂什么
  const COZY = { living: { shelf: 'mix', hang: 'flowers' }, kitchen: { shelf: 'jars', hang: 'kitchen' }, bedroom: { shelf: 'mix', hang: 'flowers' }, library: { shelf: 'books', hang: 'flowers' }, dining: { shelf: 'jars', hang: 'herbs' }, attic: { shelf: 'mix', hang: 'herbs' }, store: { shelf: 'jars', hang: 'herbs' } };
  function cozy(m, r, z, h, o) {
    const cfg = COZY[r.id], [u0, v0, u1, v1] = r.r, R = (a, b) => H(a + r.id.length * 7, b), hr = HEARTH[r.id];
    const JAR = ['#c8e0d8', '#e8d0a0', '#d8a878', '#a8c8a0', '#f0e4c8', '#b8a0c8', '#e8b8a0'], BOOK = ['#8a3a3a', '#3a5a8a', '#4a7a4a', '#8a6a2a', '#5a3a6a', '#a85a3a', '#2a4a5a', '#c8a050'];
    // 壁炉：石头砌的炉膛、木头炉台、往上收的烟囱；炉台上摆着蜡烛、小钟、瓶子
    if (hr) { const { sp, c, W2, d } = hr, B = (a, b, za, zb, din, dout, col, mt) => { const p0 = sp.f - sp.sg * din, p1 = sp.f - sp.sg * dout, w0 = Math.min(p0, p1), w1 = Math.max(p0, p1); if (sp.ax === 'v') m.box(a, w0, z + za, b, w1, z + zb, col, mt); else m.box(w0, a, z + za, w1, b, z + zb, col, mt); };
      const stone = '#9a8a7a', stone2 = '#b0a090';
      B(c - W2, c - W2 + 0.9, 0, 4.6, 0, d, stone, M.stone); B(c + W2 - 0.9, c + W2, 0, 4.6, 0, d, stone, M.stone); B(c - W2 + 0.9, c + W2 - 0.9, 3.2, 4.6, 0, d, stone2, M.stone); B(c - W2 + 0.9, c + W2 - 0.9, 0, 0.35, 0, d, '#3a2a24', M.stone);
      B(c - W2 + 0.9, c + W2 - 0.9, 0.35, 3.2, 0, 0.25, '#2a1e1a', 0); B(c - W2 - 0.3, c + W2 + 0.3, 4.6, 5.0, 0, d + 0.35, '#7a5030', M.plank); B(c - W2 + 0.3, c + W2 - 0.3, 5.0, h - 0.8, 0, d * 0.7, stone, M.stone);
      B(c - W2 - 0.5, c + W2 + 0.5, 0, 0.2, d, d + 1.0, '#8a7a6a', M.stone);
      for (let k = 0; k < 5; k++) { const a = c - W2 + 0.2 + k * (W2 * 2 - 0.4) / 4, P = sp.ax === 'v' ? [a, sp.f - sp.sg * (d + 0.15)] : [sp.f - sp.sg * (d + 0.15), a]; if (k === 2) continue; if (k % 2) m.cyl(P[0], P[1], z + 5.0, z + 5.0 + 0.6 + R(k, 1) * 0.5, 0.14, 0.14, k === 1 ? '#f4ecd8' : '#e8d8b0', 0, 6); else m.cyl(P[0], P[1], z + 5.0, z + 5.6 + R(k, 2) * 0.6, 0.2, 0.12, JAR[k % JAR.length], 0, 8); }
      for (let k = 0; k < 6; k++) { const a = c - W2 + 1.1 + k * 0.42, P = sp.ax === 'v' ? [a, sp.f - sp.sg * 0.12] : [sp.f - sp.sg * 0.12, a]; m.box(P[0] - 0.12, P[1] - 0.12, z + 0.35, P[0] + 0.12, P[1] + 0.12, z + 0.6 + (k % 2) * 0.2, '#6a4a2e', M.plank); } }
    // 墙上的置物架：没门窗的空段钉两层木架子，摆满东西
    let nSh = 0;
    for (const sp of wallSpans(r)) { if (nSh >= 4) break; let segs = [[sp.s, sp.e]]; if (hr && hr.sp === sp) segs = [[sp.s, hr.c - hr.W2 - 0.6], [hr.c + hr.W2 + 0.6, sp.e]].filter(([a, b]) => b - a > 1.8);
      for (const [s0, e0] of segs) { if (nSh >= 4) break; const L = Math.min(e0 - s0, 4.5), a0 = (s0 + e0) / 2 - L / 2, a1 = a0 + L; nSh++;
        const B = (a, b, za, zb, din, dout, col, mt) => { const p0 = sp.f - sp.sg * din, p1 = sp.f - sp.sg * dout, w0 = Math.min(p0, p1), w1 = Math.max(p0, p1); if (sp.ax === 'v') m.box(a, w0, z + za, b, w1, z + zb, col, mt); else m.box(w0, a, z + za, w1, b, z + zb, col, mt); };
        for (const zz of [7.4, 8.9]) { B(a0, a1, zz - 0.12, zz, 0, 0.6, '#8a5a36', M.plank); for (const a of [a0 + 0.25, a1 - 0.35]) B(a, a + 0.1, zz - 0.7, zz - 0.12, 0, 0.45, '#6a4428', M.plank);
          let a = a0 + 0.12; let k = 0; while (a < a1 - 0.3) { const kind = cfg.shelf === 'books' ? 'b' : cfg.shelf === 'jars' ? (R(k, zz) < 0.8 ? 'j' : 'b') : ['b', 'b', 'j', 'x', 'j'][Math.floor(R(k, zz * 3) * 5)];
            if (kind === 'b') { const n = 3 + Math.floor(R(k, 4) * 5); for (let q = 0; q < n && a < a1 - 0.2; q++) { const wb = 0.12 + R(q, k) * 0.08, hb = 0.7 + R(k, q) * 0.45, tilt = q === n - 1 && R(q, 9) < 0.4; B(a, a + wb, zz, zz + hb - (tilt ? 0.15 : 0), 0.06, 0.5, BOOK[(q + k) % BOOK.length], 0); a += wb + 0.02; } a += 0.15; }
            else if (kind === 'j') { const P = sp.ax === 'v' ? [a + 0.2, sp.f - sp.sg * 0.3] : [sp.f - sp.sg * 0.3, a + 0.2], hj = 0.45 + R(k, 5) * 0.5; m.cyl(P[0], P[1], z + zz, z + zz + hj, 0.18, 0.15, JAR[k % JAR.length], 0, 8); m.cyl(P[0], P[1], z + zz + hj, z + zz + hj + 0.1, 0.12, 0.12, '#8a5a36', 0, 6); a += 0.45; }
            else { B(a, a + 0.5, zz, zz + 0.35, 0.08, 0.5, ['#c8a070', '#7a8a6a', '#a8604a'][k % 3], M.plank); a += 0.6; } k++; } } } }
    // 梁上挂下来的东西：厨房是铜锅、一串串蒜和辣椒、一把把香草；别的房间挂干花束
    const alongU = (u1 - u0) <= (v1 - v0), Lb = alongU ? v1 - v0 : u1 - u0, nb = Math.max(2, 2 * Math.round(Lb / 6.8)), zt = z + h - 0.75;
    for (let k = 1; k <= nb; k++) { const cb = (alongU ? v0 : u0) + (Lb * k) / (nb + 1), span = alongU ? u1 - u0 : v1 - v0, st = alongU ? u0 : v0;
      for (let q = 1; q < 6; q++) { if (R(k * 7, q) < 0.35) continue; const a = st + span * q / 6 + (R(q, k) - 0.5) * 0.6, [pu, pv] = alongU ? [a, cb] : [cb, a], len = 1.1 + R(k, q * 3) * 0.8, kind = cfg.hang === 'kitchen' ? ['pot', 'garlic', 'chili', 'herb'][Math.floor(R(q, k * 5) * 4)] : cfg.hang === 'herbs' ? 'herb' : (R(q, k) < 0.6 ? 'flower' : 'herb');
        m.box(pu - 0.02, pv - 0.02, zt - len * 0.5, pu + 0.02, pv + 0.02, zt, '#5a4a3a', 0);
        if (kind === 'pot') { m.cyl(pu, pv, zt - len - 0.5, zt - len * 0.5, 0.45, 0.4, '#c87a4a', M.metal, 10); m.box(pu - 0.04, pv - 0.6, zt - len * 0.5 - 0.1, pu + 0.04, pv - 0.4, zt - len * 0.5, '#5a3a24', 0); }
        else if (kind === 'garlic' || kind === 'chili') { for (let g = 0; g < 6; g++) m.ball(pu + (g % 2 ? 0.08 : -0.08), pv, zt - len * 0.5 - 0.2 - g * 0.22, kind === 'garlic' ? 0.15 : 0.08, kind === 'garlic' ? 0.13 : 0.16, kind === 'garlic' ? '#f0e8d8' : '#c8302a', 0, 3, 6); }
        else { const fc = kind === 'flower' ? ['#e8a0b8', '#f0d070', '#b8a0e0', '#f4f0e8'][Math.floor(R(q, 11) * 4)] : '#7a9a5a'; for (let g = 0; g < 7; g++) { const an = g * 0.9, rr = 0.12 + (g % 3) * 0.05; m.box(pu + Math.cos(an) * rr - 0.025, pv + Math.sin(an) * rr - 0.025, zt - len * 0.5 - 0.9, pu + Math.cos(an) * rr + 0.025, pv + Math.sin(an) * rr + 0.025, zt - len * 0.5, kind === 'flower' ? '#6a8a4a' : '#5a7a3a', 0); m.ball(pu + Math.cos(an) * rr, pv + Math.sin(an) * rr, zt - len * 0.5 - 0.95, 0.12, 0.12, fc, 0, 3, 5); }
          m.box(pu - 0.08, pv - 0.08, zt - len * 0.5 - 0.1, pu + 0.08, pv + 0.08, zt - len * 0.5 + 0.05, '#c8503a', 0); } } }
  }
  function rectRoom(m, r, cut, o) {
    const fr = r.rot ? r : null, fac = (nu, nv) => facing(cut, ...rotN(fr, nu, nv));
    const z = Z[r.lv], [u0, v0, u1, v1] = r.r, cutHere = cut && cut.lv === r.lv, h = roomH(r);
    const detail=o.focus===r.id,pal=roomPalette(r,o);
    const interior=pal[1]||r.in,panel=pal[1]?pal[2]:roomColor(r);
    m.pk(0);
    // 凸窗地板与主屋在门内相接，压低板面消除两个水平面的深度争用。
    const x0=u0-WT/2,x1=u1+WT/2,y0=v0-WT/2,y1=v1+WT/2;
    const outline=[[x0,y0],[x1,y0],[x1,y1],[x0,y1]],base=z-(detail?0:.015);
    layFloor(m,r,base,outline,pal);
    if(detail)cutRim(m,r,z,pal);
    else{
      m.quad(...outline.map(p=>[...p,z-1]),HOME.dark,M.plank);
      for(let i=0;i<4;i++){
        const a=outline[i],b=outline[(i+1)%4];
        m.quad([...a,z-1],[...b,z-1],[...b,base],[...a,base],HOME.wood,M.plank);
      }
    }
    for (const [ax, at, a0, a1, nu, nv] of [['v', v0, u0, u1, 0, -1], ['v', v1, u0, u1, 0, 1], ['u', u0, v0, v1, -1, 0], ['u', u1, v0, v1, 1, 0]]) {
      const sg = ax === 'v' ? nv : nu, ext = r.hut && ax === 'u' && at === u0 ? [] /* 小隔间正面那堵墙在大房间里：不是外墙，不画外墙装饰 */ : exteriorParts(r, ax, at, a0, a1), doors = sideHoles(r.lv, ax, at, a0, a1, fr).map(([s, e]) => [s, e, 0, DOOR_H]);
      const wins = r.glass ? [] : ext.flatMap(([s, e]) => windowsOn(r, ax, at, s, e, doors)), holes = doors.concat(wins);
      const back = !fac(nu, nv), lowZ = z + LOW(cut), fullZ = z + h;
      if(detail&&!back)continue;
      if (r.glass) { glassWall(m, ax, at, a0, a1, z, cutHere && !back ? lowZ : z + h, doors); continue; }
      const topIn = cutHere && !back ? lowZ : fullZ;
      wallPiece(m, ax, at, a0 - (ax === 'v' ? WT / 2 : 0), a1 + (ax === 'v' ? WT / 2 : 0), z, topIn, -sg, interior, r.im, holes);
      for (const [s, e] of ext) {
        wallPiece(m, ax, at, s - (ax === 'v' ? WT / 2 : 0), e + (ax === 'v' ? WT / 2 : 0), z, topIn, sg, r.out, r.om, holes);
        if (!detail && topIn===fullZ) facade(m, r, ax, at, s, e, sg, z, wins, doors, o);
      }
      const pt=(t,h,d)=>ax==='v'?[t,at+sg*d,z+h]:[at+sg*d,t,z+h];
      if(cutHere){
        const Y=topIn-z;
        m.quad(pt(a0,Y+.018,-.268),pt(a1,Y+.018,-.268),pt(a1,Y+.018,.266),pt(a0,Y+.018,.266),HOME.honey,M.flat);
        if(back) for(const t of [a0,a1]){
          const x=t===a0?t+.125:t-.125;
          m.quad(pt(t,0,-.292),pt(x,0,-.292),pt(x,h,-.292),pt(t,h,-.292),HOME.wood,M.plank);
        }
      }
      for (const hh of holes) {
        if (cutHere && z + hh[3] > topIn) continue;
        const [s,e,zb,zt]=hh,mid=(s+e)/2,half=(e-s)/2;
        if (r.hut && zb) m.pk(110 + HUTS.indexOf(r));
        frame(m,ax,at,hh,z,zb===0,r);
        if(detail && !zb)insetDoor(m,(x,h,d)=>pt(mid+x*half,h,-d),e-s,pal,panel);
        if(r.hut && zb) {
          for(const side of [-1,1]){
            const p=(t,h,d)=>pt(mid+side*(half+.414)*t,h,d);
            if(detail)windowView(m,(t,h,d)=>pt(mid+side*half*t,h,d),1,zb,zt,Math.floor(mid));
            linenTie(m,p,zb,zt+.223,panel);
          }
          m.pk(0);
        }
      }
      interiorTrim(m, r, ax, at, a0, a1, sg, holes, z, topIn, topIn === fullZ);
      if (!cutHere || back) for (const hh of wins) if (r.shut && (Math.round(hh[0] * 7) % 2)) shutters(m, ax, at + sg * (WT / 2 + 0.02), hh, z, sg, r.shut);
    }
    // 天花板上几根木梁（顺着短边搭过去），屋里看着更像有人住
    if (!r.hut && !r.glass && !cutHere && h >= 10) { const alongU = (u1 - u0) <= (v1 - v0), L = alongU ? v1 - v0 : u1 - u0, n = Math.max(2, 2 * Math.round(L / 6.8)), bw = shade(r.fl, 0.62); // 双数根：正中间留给吊灯
      for (let k = 1; k <= n; k++) { const c = (alongU ? v0 : u0) + (L * k) / (n + 1); if (alongU) m.box(u0 + WT / 2, c - 0.22, z + h - 0.75, u1 - WT / 2, c + 0.22, z + h - 0.03, bw, M.plank); else m.box(c - 0.22, v0 + WT / 2, z + h - 0.75, c + 0.22, v1 - WT / 2, z + h - 0.03, bw, M.plank); } }
    if (!cutHere && COZY[r.id]) cozy(m, r, z, h, o);
    if (r.hut) for (const v of [v0, v1]) {
      const tall=!cutHere || !fac(1,0) || !fac(0,v===v0?-1:1);
      if(detail&&!tall)continue;
      const top=z+(tall ? h : LOW(cut));
      m.box(u1-.29,v-.31,z,u1+.31,v+.31,top,'#75482f',M.plank);
      for (const t of [z+.24,top-.34]) {
        m.box(u1-.33,v-.34,t,u1+.34,v+.34,t+.22,'#523a32',M.metal);
        m.box(u1-.33,v-.35,t+.12,u1+.35,v+.35,t+.17,'#d9a254',M.metal);
      }
    } else if (!r.glass) for (const [cu, cv] of [[u0, v0], [u1, v0], [u0, v1], [u1, v1]]) { const tall = cutHere ? LOW(cut) : h; for (let k = 0.5; k < tall - 0.6; k += 1.5) m.box(cu - 0.4, cv - 0.4, z + k, cu + 0.4, cv + 0.4, z + k + 0.85, shade(r.om === M.plaster ? r.out : C.STONE, 0.82), M.stone); }
    // 吊灯：住人的房间天花板中间垂一盏（剖开看的时候不画，免得飘在半空）
    if (!r.glass && LAMP_ROOMS[r.id] && !cutHere && h >= 10.5) { const cu = (u0 + u1) / 2, cv = (v0 + v1) / 2, top = z + h, lo = Math.max(z + 8.6, top - 2.2); /* 灯罩底边不低于 8.6，站着的眼睛（7.2）不会钻进灯里 */ m.cyl(cu, cv, top - 0.18, top - 0.02, 0.38, 0.3, '#c8a060', M.metal, 10); m.box(cu - 0.04, cv - 0.04, lo + 1.0, cu + 0.04, cv + 0.04, top - 0.18, '#3a2a20', M.metal); m.cyl(cu, cv, lo + 0.95, lo + 1.12, 0.22, 0.16, '#c8a060', M.metal, 8);
      m.cyl(cu, cv, lo, lo + 1.0, 1.0, 0.36, LAMP_ROOMS[r.id], M.cloth, 14, false); m.cyl(cu, cv, lo - 0.06, lo + 0.06, 1.03, 1.03, '#c8a060', M.metal, 14, false); } // 吊灯：铜灯座、布灯罩带铜边；里面的灯泡在 dyn() 里画（跟着开关亮灭）
  }
  // 同一房间的墙、护墙板、地面和金属嵌条共用一套材料，不修改寻路使用的房间对象。
  const finishes = {
    original: ['原色', null, '#ad784a', null, '#deae68'],
    pine: ['松林', '#d6e1c4', '#476c62', '#ac825b', '#efcb86'],
    tide: ['海盐', '#e5efee', '#507390', '#bc9b78', '#a7d6d4'],
    rose: ['蔷薇', '#ffe4d5', '#a65e63', '#92654e', '#ffd295'],
    dusk: ['暮紫', '#e5d9e5', '#615375', '#856253', '#efbd74']
  };
  // 栗木的深浅两侧、磨亮的铜与铜绿。叶扣从门楣一路用到灯座、楼梯和拉手。
  const HOME = { dark:'#55372d', wood:'#906049', honey:'#bb8453', copper:'#ca9552',
    edge:'#edc27e', green:'#4f8178', oxide:'#375f60', clay:'#ba6955', ivory:'#f0dfbe', lamp:'#ffdfa2' };
  const roomColors={
    hall:'#567c74',living:'#63877a',library:'#53717c',bedroom:'#a35d5a',
    kitchen:'#477776',dining:'#628274',attic:'#65798b',laundry:'#50888b',
    workshop:'#47747a',store:'#996346',shed:'#9b603b',cockpit:'#3b6b78',
    bath:'#4c8184',green:'#568573'
  };
  const roomColor=r=>roomColors[r.parent||r.id]||HOME.green;
  const roomPalette=(r,o)=>finishes[o.finishes?.[r.id]] || finishes.original;
  // 在已有地面多边形上分板。不同圆屋保持共弦，凸窗沿自己的轴线铺，不叠第二个实心地板。
  function cropFloor(poly,distance) {
    const out=[];
    for(let j=0;j<poly.length;j++){
      const a=poly[j],b=poly[(j+1)%poly.length],h=distance(a),k=distance(b);
      if(h<=0)out.push(a);
      if(h*k<0){
        const t=h/(h-k);
        out.push([a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])]);
      }
    }
    return out;
  }
  function layFloor(m,r,z,outline,pal) {
    const [cx,cy]=r.c||ctr(r),wood=r.fm===M.plank,stone=r.fm===M.stone;
    const angle=(r.deg||0)*D2R+(wood?0:Math.PI/4);
    const c=Math.cos(angle),s=Math.sin(angle);
    const floor=outline.map(([x,y])=>[(x-cx)*c+(y-cy)*s,(y-cy)*c-(x-cx)*s]);
    const P=([x,y])=>[cx+c*x-s*y,cy+s*x+c*y,z];
    const range=(path,axis)=>path.reduce(([a,b],p)=>[Math.min(a,p[axis]),Math.max(b,p[axis])],[Infinity,-Infinity]);
    const cut=(p,i,a,b)=>cropFloor(cropFloor(p,v=>a-v[i]),v=>v[i]-b);
    const paint=(patch,color,k=1,mt=M.flat)=>{
      if(patch.length<3)return;
      const [a,...others]=patch.map(P),up=[0,0,1];
      for(let j=1;j<others.length;j++){
        const b=others[j-1],d=others[j];
        if(Math.abs((b[0]-a[0])*(d[1]-a[1])-(b[1]-a[1])*(d[0]-a[0]))<1e-9)continue;
        if(k===1)m.tri(a,b,d,color,mt);
        else m.triN(a,b,d,up,up,up,shade(color,k),color,color,mt);
      }
    };
    const color=pal[3]||r.fl, seam=shade(color,wood?.719:.756);
    const w=r.hut ? .478 : wood ? .594 : stone ? 1.175 : .803,len=wood ? 3.278 : w;
    const [low,high]=range(floor,1),grout=wood?.017:.023;
    for(let j=Math.floor(low/w);j*w<high;j++){
      const y=j*w,row=cut(floor,1,y+grout,y+w);
      paint(cut(floor,1,y,y+grout),seam);
      if(row.length<3)continue;
      const [left,right]=range(row,0), shift=wood?len*(.25*(j%4)+.06*H(j,37)):0;
      for(let i=Math.floor((left-shift)/len);i*len+shift<right;i++){
        const x=i*len+shift, cell=cut(row,0,x+grout,x+len);
        paint(cut(row,0,x,x+grout),seam);
        const k=H(i+23,j+47), tint=shade(color,wood?.922+k*.148:.953+k*.07);
        if(wood){
          // 沿板长留一道磨亮的薄边和两层木色过渡。远看仍读得出每块板的方向。
          const y0=y+grout+.029;
          paint(cut(cell,1,y,y0),shade(tint,1.08));
          paint(cut(cell,1,y0,y+w),tint,.925);
        }else{
          paint(cell,tint,.934);
          if(!stone && (i-j)%3===0 && cell.length===4 && cell.every(p=>p[0]>x+.001)){
            const a=x+.5*w,b=y+.5*w,sz=.096;
            if(cell.some(p=>Math.abs(p[0]-a)<sz||Math.abs(p[1]-b)<sz))continue;
            // 瓷砖细节压在砖心，留出所有拼缝和浴缸脚边。
            const pt=(dx,dy)=>{const q=P([a+dx,b+dy]);q[2]+=.005;return q;};
            const inside=cell.every((p,j)=>{
              const q=cell[(j+1)%4],dx=q[0]-p[0],dy=q[1]-p[1];
              return dx*(b-p[1])-dy*(a-p[0])>sz*Math.hypot(dx,dy);
            });
            if(inside)m.quad(pt(-sz,0),pt(0,-sz),pt(sz,0),pt(0,sz),pal[1]?pal[2]:roomColor(r),M.flat);
          }
        }
      }
    }
  }
  function cutRim(m,r,z,pal) {
    const accent=pal[1]?pal[2]:roomColor(r),edge=pal[4];
    // 完整的截面从阴影底托起笔，木框、铜线、内侧地脚线沿同一外轮廓转角。
    const section=[[-.193,-1,HOME.dark],[-.068,-.933,HOME.wood],[.036,-.709,accent],
      [.036,-.589,HOME.copper],[.026,-.516,accent],[.026,-.239,HOME.wood],
      [.054,-.139,HOME.honey],[.054,.093,HOME.dark],[-.057,.161,HOME.honey],
      [-.452,.161,HOME.dark],[-.53,.069,edge],[-.63,.069,HOME.honey],[-.667,0,HOME.wood]];
    const n=r.c?RSEG(r):4;
    for(let i=0;i<n;i++){
      const p=(k,[offset,h])=>{
        if(r.c){
          const a=k*2*Math.PI/n,R=r.c[2]+WT/2+offset;
          return [r.c[0]+R*Math.cos(a),r.c[1]+R*Math.sin(a),z+h];
        }
        const [a,b,c,d]=r.r,g=WT/2+offset* (offset<-.4?.54:1);
        return [k%4===0||k%4===3?a-g:c+g,k%4<2?b-g:d+g,z+h];
      };
      for(let j=0;j<section.length-1;j++){
        const A=section[j],B=section[j+1];
        m.quad(p(i,A),p(i+1,A),p(i+1,B),p(i,B),A[2],A[2]===HOME.copper||A[2]===edge?M.metal:M.flat);
      }
      const mid=r.c?r.c.slice(0,2):ctr(r);
      m.tri([...mid,z-1],p(i+1,section[0]),p(i,section[0]),HOME.dark,M.plank);
    }
  }
  // 依据平面方向切出实心梁。纵向和水平单位不同，宽度与高度分开取。
  function beam(m, a, b, w, h, col, mat = M.plank) {
    const dx=b[0]-a[0], dy=b[1]-a[1], L=Math.hypot(dx,dy);
    if (L < .0001) return;
    const side=[-dy*w/L,dx*w/L];
    const ring=p=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([s,v])=>[p[0]+s*side[0],p[1]+s*side[1],p[2]+v*h]);
    const A=ring(a), B=ring(b);
    for(let i=0;i<4;i++) { const j=(i+1)%4; m.quad(A[i],A[j],B[j],B[i],col,mat); }
    m.quad(...A,col,mat); m.quad(...B,col,mat);
  }
  // 在曲面/平面上做有叶脊的浮雕，p(横向,高度,离墙) 返回本地或世界坐标。
  function leafClasp(m,p,x,z,w,h,d,lean=0,color=HOME.copper) {
    const q=(u,v,k=0)=>p(x+u*w+v*lean,z+v*h,d+k*w);
    const tip=q(0,1),base=q(0,-1),vein=q(0,-.14,.34);
    for(const side of [-1,1]){
      const lo=q(.91*side,-.43,.04),hi=q(.75*side,.32,.04);
      const c=side<0?shade(color,1.14):shade(color,.87);
      m.tri(base,lo,vein,c,M.metal);m.quad(lo,hi,tip,vein,c,M.metal);
    }
  }
  // 单层半透明玻璃置于真实墙洞中。每扇占相邻两块扇板，左右共用中梃和起拱高度。
  function windowBays(r) {
    const [cu,cv,rad]=r.c,n=RSEG(r),grid=new Int8Array(n);
    const clear=i=>{
      if (ringGap(r,(i+n)%n)) return false;
      const a=(i+.5)*Math.PI*2/n,u=cu+Math.cos(a)*(rad+.6),v=cv+Math.sin(a)*(rad+.6);
      return !ROOMS.some(q=>q.id!==r.id && q.lv===r.lv && inRoom(q,u,v,-.38));
    };
    for(let i=0;i<n-1;i++) {
      if (![i-1,i,i+1,i+2].every(clear) || (i===n-2&&grid[0])) continue;
      grid[i]=-1;grid[i+1]=1;i+=3;
    }
    return grid;
  }
  // 一整扇窗、一道门同时开合剖面。第 0 片可能是跨越正东的门洞的后半段。
  // 按原墙格计算朝向，开关、窗帘、门楣和两侧套线也查这份表。
  const profiles=new Map();
  function wallProfile(r) {
    if(profiles.has(r.id))return profiles.get(r.id);
    const n=RSEG(r), step=2*Math.PI/n, bays=windowBays(r), doors=[], groups=[];
    for(let i=0;i<n;i++){
      if(ringGap(r,i)){
        if(ringGap(r,(i+n-1)%n))continue;
        let count=1;
        while(count<n && ringGap(r,(i+count)%n))count++;
        const door={first:i,count,door:true};
        doors.push(door); groups.push(door);
      }else if(bays[i]!==1)groups.push({first:i,count:bays[i]?2:1});
    }
    const cells=[];
    for(const g of groups){
      const a=(g.first+g.count*.5)*step;
      g.x=Math.cos(a);g.y=Math.sin(a);
      for(let k=0;k<g.count;k++)cells[(g.first+k)%n]=g;
    }
    const data={n,step,bays,cells,doors};
    profiles.set(r.id,data);
    return data;
  }
  function fullPanel(cut,r,index){
    if(cut?.lv!==r.lv)return true;
    const {n,cells}=wallProfile(r),g=cells[(index+n)%n];
    return !facing(cut,g.x,g.y);
  }
  function attached(cut,r,x,y) {
    if(cut?.lv!==r.lv)return true;
    if(!r.c)return !facing(cut,...rotN(r,x,y));
    return fullPanel(cut,r,Math.floor(Math.atan2(y,x)/wallProfile(r).step));
  }
  function fixtureVisible(cut,r,kind) {
    if(cut?.focus)return false; // 外墙花箱和壁灯不属于单间
    return !r || (kind==='flowers'?attached(cut,r,1,0):attached(cut,r,0,1));
  }
  // 只在单间模型背墙放门扇。回廊和第一人称继续使用真实的通路。
  // p 的两个端点与两侧墙格对齐，d 朝屋内。门扇走弦，弧墙与上槛之间另封一圈门楣。
  function insetDoor(m,p,width,pal,tone) {
    const side=width>3.17?2:1, mid=width*.5;
    const wood=pal[1]?pal[2]:tone,edge=pal[4],shadeWood=shade(wood,.72);
    const face=(l,r,a,b,d,col,mat=M.flat)=>m.quad(p(l,a,d),p(r,a,d),p(r,b,d),p(l,b,d),col,mat);
    const spring=7.684,rise=1.952;
    face(-1,1,0,10,.018,HOME.dark,M.plank);
    for(const s of [-1,1]){
      face(s*.882,s,0,10,.09,HOME.wood,M.plank);
      face(s*.901,s*.927,.29,9.93,.112,edge,M.metal);
      for(const h of [.21,7.42])face(s*.844,s,h,h+.274,.134,HOME.honey);
      m.quad(p(s,0,-.231),p(s,0,.1),p(s,10,.1),p(s,10,-.231),HOME.dark,M.plank);
    }
    // 有透光扇窗的上楣。上方铜片按扇形辐射，玻璃内外都有实体框。
    const arc=(j,f,d)=>p(.885*f*Math.sin(j*Math.PI/12),spring+rise*f*Math.cos(j*Math.PI/12),d);
    for(let j=-6;j<6;j++){
      const band=(f,g,d,col,mt)=>m.quad(arc(j,f,d),arc(j+1,f,d),arc(j+1,g,d),arc(j,g,d),col,mt);
      m.tri(p(0,spring,.062),arc(j,.857,.062),arc(j+1,.857,.062),Math.abs(j+.5)<2?'#ffe1a0':'#e9ab65',M.glow);
      band(.847,1.052,.087,HOME.wood,M.plank);
      band(.87,.913,.101,edge,M.metal);
      if(j%2===0 && j!==-6){
        m.quad(arc(j-.126,.179,.107),arc(j+.126,.179,.107),arc(j+.066,.867,.107),arc(j-.066,.867,.107),HOME.dark,M.metal);
      }
    }
    face(-.885,.885,spring-.312,spring+.045,.129,HOME.honey,M.plank);
    face(-.88,.88,spring-.308,spring-.253,.147,edge,M.metal);
    leafClasp(m,p,0,spring+.211,.115,.398,.142,0,HOME.green);
    for(let i=0;i<side;i++) {
      const a=-.87+1.74*i/side,b=a+1.74/side, u=t=>a+(b-a)*t;
      face(a,b-.008,.121,spring-.334,.065,wood);
      for(const [lo,hi] of [[.524,3.161],[3.683,6.973]]){
        face(u(.124),u(.876),lo,hi,.084,shadeWood);
        face(u(.153),u(.846),lo+.094,hi-.123,.102,shade(wood,1.11));
        for(let j=1;j<=2;j++)face(u(.151+j*.232),u(.163+j*.232),lo+.102,hi-.129,.115,shade(wood,.93));
        face(u(.107),u(.892),lo-.023,lo+.078,.124,shade(wood,1.28));
      }
      const swing=i===0?1:-1,hinge=u(swing>0?.065:.935),handle=u(swing>0?.844:.156);
      for(const h of [1.084,6.456]){
        face(hinge-.048/mid,hinge+.048/mid,h,h+.53,.129,HOME.oxide,M.metal);
        face(hinge,hinge+swing*.263/mid,h+.18,h+.36,.14,HOME.oxide,M.metal);
        leafClasp(m,p,hinge+swing*.208/mid,h+.271,.038/mid,.085,.149,0,edge);
      }
      leafClasp(m,p,handle,3.557,.126/mid,.482,.151,0,HOME.dark);
      m.ball(...p(handle,3.673,.214),.094,.216,edge,M.metal,3,6);
    }
    face(-1,1,0,.171,.184,HOME.honey,M.plank);
    m.quad(p(-1,.172,.182),p(1,.172,.182),p(1,.172,.303),p(-1,.172,.303),edge,M.metal);
  }
  function podDoor(m,r,door,z,step,pal) {
    const [x,y,R]=r.c,{x:c,y:s,count}=door;
    const half=step*count/2, depth=R*Math.cos(half), span=R*Math.sin(half);
    const p=(t,h,d)=>[x+c*(depth-d)-s*t*span,y+s*(depth-d)+c*t*span,z+h];
    insetDoor(m,p,span*2,pal,roomColor(r));
    for(let j=0;j<count;j++){
      const a=-half+step*j,b=a+step;
      const edge=t=>p(Math.sin(t)/Math.sin(half),10,depth-R*Math.cos(t));
      const top=t=>p(t,10,.111);
      m.quad(edge(a),edge(b),top(Math.sin(b)/Math.sin(half)),top(Math.sin(a)/Math.sin(half)),HOME.dark,M.plank);
    }
  }
  // 起居室西壁的一幅山色小画。横框贴着两根立柱之间的弦，玻璃和门洞留空。
  function mountainPanel(m,r,z){
    const [x,y,rad]=r.c,a=168*D2R,c=Math.cos(a),s=Math.sin(a);
    const p=(u,h,d=0)=>[x+(rad-.511-d)*c-u*s,y+(rad-.511-d)*s+u*c,z+6.728+h];
    const mat=(w,h,d,col,mt)=>m.quad(p(-w,-h,d),p(w,-h,d),p(w,h,d),p(-w,h,d),col,mt);
    mat(1.458,2.043,0,HOME.dark,M.plank);mat(1.406,1.934,.015,HOME.honey,M.plank);
    mat(1.381,1.872,.022,'#eddab6',M.cloth);mat(1.265,1.601,.039,'#91b8b9',M.flat);
    for(const sign of [-1,1]){
      m.quad(p(1.458*sign,-2.043),p(1.458*sign,2.043),p(1.458*sign,2.043,-.107),p(1.458*sign,-2.043,-.107),HOME.dark,M.plank);
      m.quad(p(-1.458,2.043*sign),p(1.458,2.043*sign),p(1.458,2.043*sign,-.107),p(-1.458,2.043*sign,-.107),HOME.wood,M.plank);
    }
    const sun=k=>p(.65+.203*Math.cos(k*Math.PI/8),.768+.497*Math.sin(k*Math.PI/8),.045);
    for(let i=0;i<16;i++)m.tri(p(.65,.768,.045),sun(i),sun(i+1),'#ffe3ab',M.flat);
    const ridge=(heights,d,col)=>{
      const x=i=>-1.265+2.53*i/(heights.length-1);
      for(let i=1;i<heights.length;i++)m.quad(p(x(i-1),-1.601,d),p(x(i),-1.601,d),p(x(i),heights[i],d),p(x(i-1),heights[i-1],d),col,M.flat);
    };
    ridge([.12,.67,.43,1.08,.371,.228,-.266,.167,.36],.059,'#779193');
    ridge([.052,-.216,-.132,-.711,-.538,-.367,-.625,-.265,-.048],.073,'#507478');
    ridge([-.438,-.861,-.765,-1.136,-1.222,-1.124,-.947,-.841,-.275],.087,'#385556');
    for(const [u,h] of [[-1.126,.273],[-.914,.048],[.817,-.123],[.994,.247],[1.143,.024]]){
      for(let j=0;j<3;j++){
        const w=.072+.024*j;
        m.tri(p(u,h-j*.39,.101),p(u-w,Math.max(-1.59,h-.84-j*.39),.101),p(u+w,Math.max(-1.59,h-.84-j*.39),.101),'#304b48',M.flat);
      }
    }
  }
  // 单间窗外仍保留透光的天空，低处铺两层远山和树线，近景的玻璃仍然独立混合。
  // 位于封闭房间的实景中时，玻璃外就是树冠和回廊，不画远景片。
  function windowView(m,p,span,bottom,top,seed) {
    const side=p(0,bottom,0),h=top-bottom;
    const color=seed%2?['#a1bfbc','#668b85','#446f62']:['#a7c2c7','#749493','#547c70'];
    const edge=(i,j)=>{
      const x=span*i/6,t=.32+.054*Math.sin(seed*.91+side[0]*.15+x*4);
      const height=[t+.21*H(i,seed),t-.08+.119*H(i,seed+3),.082+.086*H(i,seed+9)][j];
      return p(x,bottom+h*height,.126-.018*j);
    };
    for(let j=0;j<3;j++)for(let i=0;i<6;i++){
      const a=edge(i,j),b=edge(i+1,j);
      m.quad(p(span*i/6,bottom,.126-.018*j),p(span*(i+1)/6,bottom,.126-.018*j),b,a,color[j],M.flat);
    }
    for(const i of [1,3,4,7]) {
      const x=(i+.7)*span*.116,H0=.274+.097*H(seed,i);
      for(let k=0;k<2;k++){
        const w=span*(.06+.023*k),b=bottom+h*(H0-.184-.061*k);
        m.tri(p(x-w,b,.065),p(x+w,b,.065),p(x,b+h*.184,.065),color[2],M.flat);
      }
    }
  }
  // 温室在单间不建古城。圆屋的原门向和玻璃拱架在同一扇区收口。
  function glassPanel(m,r,i,step,z,h,pal) {
    const [x,y,R]=r.c;
    const p=(u,s,d=0)=>{
      const a=i*step,b=a+step,rad=R+d;
      return [x+rad*(Math.cos(a)*(1-u)+Math.cos(b)*u),y+rad*(Math.sin(a)*(1-u)+Math.sin(b)*u),z+s];
    };
    const span=(a,b,c,d,o,color,mat)=>m.quad(p(a,c,o),p(b,c,o),p(b,d,o),p(a,d,o),color,mat);
    span(0,1,.071,1.231,-.1,HOME.wood,M.plank);
    span(0,1,1.212,h-.41,0,'#b9ded9',M.glass);
    windowView(m,p,1,1.203,6.95,i+2);
    for(const y of [1.178,3.431,7.724,h-.379]){
      span(0,1,y,y+(y>9?.378:.139),-.089,HOME.oxide,M.metal);
      span(0,1,y,y+.045,-.101,pal[4],M.metal);
    }
    for(const u of [0,1]){
      const d=i%2===0?.06:.043;
      span(u-d,u+d,.045,h,-.107,HOME.green,M.metal);
      span(u-d,u-d*.45,.058,h,-.111,HOME.honey,M.metal);
      m.quad(p(u,.05,-.115),p(u,h,-.115),p(u,h,.089),p(u,.05,.089),HOME.oxide,M.metal);
      m.stem(p(u,7.761,-.068),p(.5,h-.392,-.071),.033,.037,HOME.copper,M.metal,4);
    }
    m.quad(p(0,h,-.124),p(1,h,-.124),p(1,h,.121),p(0,h,.121),HOME.copper,M.metal);
  }
  function linenTie(m,p,from,to,col) {
    // 下摆略长于窗台，两片包着窗框收束。褶子的明暗由折面承担。
    const rows=[[from-.31,.663,.995],[from+.481,.727,.998],[from+1.389,.818,.998],[to-.091,.626,.998],[to,.64,.988]];
    const pleat=(i,t)=>{
      const [h,a,b]=rows[i],k=Math.sin(t*5*Math.PI);
      return p(a+t*(b-a),h+(i===0?.096*k:0),-.345-.044*k-(i===2?0:.037));
    };
    for(let j=0;j<8;j++){
      const a=j/8,b=(j+1)/8;
      for(let i=0;i<4;i++){
        m.quad(pleat(i,a),pleat(i,b),pleat(i+1,b),pleat(i+1,a),shade(col,j%3===0?1.12:.957),M.cloth);
      }
    }
    const band=(a,b,y,h,d,c)=>m.quad(p(a,y,d),p(b,y,d),p(b,y+h,d),p(a,y+h,d),c,M.metal);
    band(.797,1,from+1.236,.212,-.421,HOME.honey);
    band(.787,1,from+1.299,.101,-.436,HOME.edge);
    band(.581,1,to-.058,.159,-.431,HOME.wood);
    leafClasp(m,p,.652,to,.093,.252,-.481,0,HOME.edge);
  }
  function bayHalf(m, r, a, b, z, h, side, pal, detail) {
    const [cu,cv,rad]=r.c;
    const point=(x,y,d)=>{
      const t=side===1?x:1-x,R=rad+d;
      return [cu+R*(Math.cos(a)*(1-t)+Math.cos(b)*t),cv+R*(Math.sin(a)*(1-t)+Math.sin(b)*t),z+y];
    };
    const band=(x0,x1,y0,y1,d,col,mt)=>m.quad(point(x0,y0,d),point(x1,y0,d),point(x1,y1,d),point(x0,y1,d),col,mt);
    const privacy=r.id==='bath'||r.id==='store',bottom=privacy?5.85:4.14;
    const spring=privacy?7.78:7.28, rise=h>12?2.86:2.08, span=.8, cap=5;
    // 实心墙脚、侧壁、窗台与拱券内侧。不留背面白片。
    for(const s of [-1,1]){
      const c=s<0?r.in:r.out,mt=s<0?r.im:r.om, d=s*WT*.5;
      band(0,1,0,bottom,d,c,mt);
      band(span,1,bottom,h,d,c,mt);
      band(span-.005,span+.102,bottom,spring,d+s*.035,HOME.dark,M.plank);
      band(span-.008,span+.012,bottom,spring,d+s*.048,pal[4],M.metal);
      band(0,.045,bottom,spring,d+s*.023,HOME.dark,M.plank);
      band(0,span,spring-.13,spring+.035,d+s*.046,HOME.wood,M.plank);
      band(0,.97,bottom-.3,bottom+.01,d+s*.138,HOME.wood,M.plank);
      band(0,.97,bottom-.29,bottom-.225,d+s*.145,HOME.honey,M.plank);
    }
    band(0,span,bottom,spring,0,'#c8e0de',M.glass);
    if(detail)windowView(m,point,span,bottom,spring,Math.round(a*11));
    const reveal=(x0,y0,x1,y1,d,col)=>m.quad(point(x0,y0,-d),point(x1,y1,-d),point(x1,y1,d),point(x0,y0,d),col,M.plank);
    reveal(0,bottom,.97,bottom,.393,HOME.honey);reveal(span,bottom,span,spring,.292,HOME.wood);
    reveal(.045,bottom,.045,spring,.273,HOME.wood);
    for (let i=0;i<cap;i++) {
      const t=i*Math.PI/(2*cap),t1=(i+1)*Math.PI/(2*cap);
      const x=span*Math.sin(t),X=span*Math.sin(t1), y=spring+rise*Math.cos(t),Y=spring+rise*Math.cos(t1);
      for(const s of [-1,1]){
        const d=s*WT*.5;
        m.quad(point(x,y,d),point(X,Y,d),point(X,h,d),point(x,h,d),s<0?r.in:r.out,s<0?r.im:r.om);
        const p=(s0,w,dd)=>point((span+w)*Math.sin(s0),spring+(rise+w*2.8)*Math.cos(s0),s*dd);
        m.quad(p(t,0,.287),p(t1,0,.287),p(t1,.106,.287),p(t,.106,.287),HOME.dark,M.plank);
        m.quad(p(t,0,.302),p(t1,0,.302),p(t1,.024,.302),p(t,.024,.302),pal[4],M.metal);
      }
      reveal(x,y,X,Y,.287,HOME.wood);
      m.tri(point(0,spring,0),point(x,y,0),point(X,Y,0),C.GLASS,M.glass);
    }
    const to=point(.51,spring+rise*.77,.062);
    m.stem(point(0,spring,.062),to,.031,.024,HOME.copper,M.metal,5);
    leafClasp(m,point,.15,spring+.53,.105,.38,.083,.085,pal[4]);
    if(['living','bedroom','dining','library','attic','hall'].includes(r.id)){
      const fabric=pal[1]?pal[2]:roomColor(r);
      linenTie(m,point,bottom,spring+rise*.82,fabric);
    }
  }
  // 门厅南门单独收口。门侧沿真实圆墙半径，双层弧面、拱腹和梁腋构成有厚度的拱。
  function frontPortal(m,cut) {
    if (cut && (cut.lv<1 || (cut.lv===1 && facing(cut,0,1)))) return;
    const r=RM.hall,[u,v,R]=r.c,edge=2*Math.PI/RSEG(r)*R;
    const p=(x,h,d)=>[u+(R+d)*Math.sin(x/R),v+(R+d)*Math.cos(x/R),h];
    const plane=(s,e,h0,h1,d,c,mt)=>m.quad(p(s,h0,d),p(e,h0,d),p(e,h1,d),p(s,h1,d),c,mt);
    const post=(x,y,b,t,d,c,mt=M.plank)=>{
      plane(x,y,b,t,d,c,mt);
      for(const w of [x,y])m.quad(p(w,b,d),p(w,t,d),p(w,t,.185),p(w,b,.185),shade(c,.79),mt);
      for(const z of [b,t])m.quad(p(x,z,d),p(y,z,d),p(y,z,.185),p(x,z,.185),shade(c,1.08),mt);
    };
    const spring=8.6, rise=1.53;
    for (const s of [-1,1]) {
      const x=edge*s;
      post(x,x+s*.42,0,spring,.466,HOME.dark);
      post(x+s*.067,x+s*.346,.82,spring-.41,.498,HOME.wood);
      post(x,x+s*.49,.06,.89,.55,'#b79c7f',M.stone);
      post(x,x+s*.48,.84,1.04,.567,HOME.copper,M.metal);
      post(x,x+s*.49,spring-.37,spring+.035,.567,HOME.honey);
      post(x,x+s*.47,spring-.38,spring-.27,.58,HOME.edge,M.metal);
      plane(x+s*.047,x+s*.079,1.2,spring-.4,.526,HOME.edge,M.metal);
      leafClasp(m,p,x+s*.214,7.36,.115,.5,.531,-.032*s);
      // 灯台位于拱侧。下部收成一根薄托架，宽度不占门洞。
      const w=2.03*s;
      post(w-.155,w+.155,4.01,6.72,.354,HOME.wood);
      post(w-.123,w+.123,4.07,6.59,.377,HOME.oxide,M.metal);
      leafClasp(m,p,w,4.49,.095,.366,.394);
    }
    const A=(t,w,d)=>p((edge+w)*Math.sin(t),spring+(rise+w*1.88)*Math.cos(t),d);
    const N=20;
    for(let i=0;i<N;i++) {
      const t=(i/N-.5)*Math.PI,T=((i+1)/N-.5)*Math.PI;
      const rib=(w0,w1,d,col,mat)=>m.quad(A(t,w0,d),A(T,w0,d),A(T,w1,d),A(t,w1,d),col,mat);
      // 门楣原本是平顶。拱腋补到横梁，拱腹最低 8.60，高过站立与迈步时的头顶。
      for(const d of [-.263,.317]) {
        const upper=(a)=>p(edge*Math.sin(a),10.25,d);
        m.quad(A(t,0,d),A(T,0,d),upper(T),upper(t),HOME.dark,M.plank);
      }
      m.quad(A(t,0,-.304),A(T,0,-.304),A(T,0,.55),A(t,0,.55),HOME.wood,M.plank);
      rib(0,.42,.488,HOME.dark,M.plank);rib(.036,.081,.55,HOME.edge,M.metal);
      rib(.109,.331,.525,i%5===0?HOME.oxide:HOME.green,M.metal);
      rib(.333,.369,.548,HOME.copper,M.metal);
      rib(0,.208,-.307,HOME.wood,M.plank);rib(.028,.066,-.335,HOME.copper,M.metal);
      m.quad(A(t,.42,.485),A(T,.42,.485),A(T,.42,.164),A(t,.42,.164),HOME.dark,M.plank);
    }
    for (const s of [-1,1])leafClasp(m,p,.241*s,10.525,.116,.208,.559,s*.139,HOME.copper);
    leafClasp(m,p,0,10.53,.148,.438,.574,0,HOME.edge);
    // 门槛贴齐踏板，铜压条在室外一边。
    m.box(u-1.29,45.75,.012,u+1.29,46.365,.095,'#bfa788',M.stone);
    m.box(u-1.28,46.255,.091,u+1.28,46.312,.1,HOME.copper,M.metal);
  }
  // 对应可悬挂的整片弦墙。卧室第 16 块紧贴衣柜背面，留白，避免只露出半个画框。
  const prints={
    bedroom:{4:'crane',10:'cat',19:'balloon',28:'meadow'},
    library:{10:'moth',22:'ginkgo'}, dining:{4:'fruit'}, hall:{4:'beacon',25:'compass'}
  };
  function woodcut(m,p,base,name,pal){
    // 原创套色木刻。纸面坐标 0…100，按印色分层，最外层仍落在 0.09 格的旧浮雕范围内。
    const ink='#304153',jade='#357671',pine='#254e53',sand='#edc68b',cream='#ffefd1',
      russet='#b85042',ochre='#d78949',blue='#609ba9',gold=pal[4],accent=pal[1]?pal[2]:jade;
    const at=(x,y,d)=>p(.214+x*.00577,base+2.741-y*.0201,.045+.004*d);
    const paint=(d,c,...pts)=>{
      const pt=i=>at(pts[i],pts[i+1],d);
      const a=pt(0);
      for(let i=2;i+3<pts.length;i+=2)m.tri(a,pt(i),pt(i+2),c,M.flat);
    };
    const box=(d,c,x,y,X,Y)=>paint(d,c,x,y,X,y,X,Y,x,Y);
    const oval=(d,c,x,y,w,h=w,n=12)=>{
      const pt=i=>at(x+w*Math.cos(i*Math.PI*2/n),y+h*.833*Math.sin(i*Math.PI*2/n),d);
      for(let k=1;k<n-1;k++)m.tri(pt(0),pt(k),pt(k+1),c,M.flat);
    };
    const line=(d,c,x,y,X,Y,w=1.4)=>{
      const k=.5*w/Math.hypot(X-x,Y-y),a=k*(Y-y),b=k*(x-X);
      paint(d,c,x-a,y-b,x+a,y+b,X+a,Y+b,X-a,Y-b);
    };
    const leaf=(d,c,x,y,X,Y,w)=>{
      const u=x*.45+X*.55,v=y*.45+Y*.55,k=w/Math.hypot(X-x,Y-y),a=k*(Y-y),b=k*(x-X);
      paint(d,shade(c,.83),x,y,u-a,v-b,X,Y);
      paint(d,c,x,y,u+a,v+b,X,Y);
    };
    const ridge=(d,c,...pts)=>{
      for(let i=0;i<pts.length-2;i+=2)paint(d,c,pts[i],pts[i+1],pts[i+2],pts[i+3],pts[i+2],100,pts[i],100);
    };
    const star=(x,y,w,c=cream)=>{leaf(4,c,x,y-w,x,y+w,w*.21);leaf(5,c,x-w*.76,y,x+w*.76,y,w*.16);};
    const sky=(c,air,far,near)=>{
      box(0,c,0,0,100,100);
      box(1,air,0,53,100,100);
      ridge(2,far,0,54,19,62,45,49,68,66,87,58,100,62);
      ridge(3,near,0,80,13,72,23,74,59,84,100,67);
    };
    if(name==='balloon'){
      sky('#78a5af','#ffe5b8','#8d9ca0','#49697a');
      for(const [x,y] of [[8,37],[69,20],[63,72]]){
        box(4,cream,x,y,x+23,y+2);
        paint(4,cream,x+5,y,x+11,y-5,x+16,y-5,x+19,y);
      }
      for(const s of [-1,1]){
        line(4,ink,46+s*7,54,46+s*4,65);
        paint(5,s===1?'#b1483b':'#d16a49',46,8,46+s*14,12,46+s*22,23,
          46+s*21,34,46+s*7,55,46,55);
        paint(6,s===1?sand:cream,46,8,46+s*7,14,46+s*11,26,46+s*10,35,46+s*3,55,46,55);
      }
      leaf(7,russet,46,8,46,55,4.9);
      box(8,ink,39,54,53,58);box(8,ink,40,64,52,72);box(9,ochre,42,65,49,69);
      for(const x of [8,17,82,92])paint(5,pine,x-7,94,x,63+x%9,x+7,94);
    }else if(name==='cat'){
      sky('#30455b','#628798','#3e6476',pine);
      oval(4,'#f9d486',65,33,21);
      oval(5,'#ffe9b1',64,31,18);
      for(const [x,y,w] of [[13,17,4],[37,9,3],[21,32,2],[84,62,3]])star(x,y,w);
      box(6,ink,0,88,100,100);
      oval(6,ink,44,74,17,19);
      paint(6,ink,28,53,26,34,39,43,47,43,59,36,57,55);
      oval(7,ink,43,51,16,13,10);
      paint(8,russet,30,40,36,44,31,47);paint(8,russet,56,41,50,44,55,47);
      for(const s of [-1,1])for(const y of [53,56])line(9,sand,43+11*s,y,43+19*s,y+(y-54)*.72,1.2);
      for(const x of [37,49]){oval(8,sand,x,50,3.2,1.9,6);box(9,ink,x-.7,48,x+.7,52);}
      paint(7,russet,32,61,55,59,55,64,31,66);
      leaf(8,russet,54,62,73,72,3);
      const tail=[57,84,67,83,75,78,77,71,74,65];
      for(let i=0;i<8;i+=2)line(8,ink,tail[i],tail[i+1],tail[i+2],tail[i+3],5.7);
    }else if(name==='beacon'){
      box(0,'#88b9be',0,0,100,100);
      oval(1,'#ffdfa3',33,35,23);
      box(2,blue,0,54,100,100);
      for(let i=0;i<6;i++){
        const x=6+(i*11)%24;
        box(3,i%2?sand:cream,x,57+i*6,x+14-i,59+i*6);
      }
      paint(3,cream,57,25,70,25,78,76,50,76);
      paint(4,russet,55,36,72,36,74,46,54,46);
      paint(4,russet,52,58,75,58,76,66,51,66);
      box(4,ink,50,22,77,27);box(4,ink,56,13,71,21);box(5,gold,59,15,68,21);
      paint(4,russet,52,13,64,5,75,13);
      box(5,ink,61,47,66,54);box(5,ink,60,66,68,77);
      ridge(6,pine,0,96,23,90,35,84,46,75,76,72,100,58);
      ridge(7,ink,0,99,34,91,44,87,56,79,74,81,100,73);
      for(const [x,y] of [[17,16],[31,23]]){line(6,ink,x-5,y-2,x,y+1,2);line(6,ink,x,y+1,x+7,y-3,2);}
    }else if(name==='meadow'){
      sky('#eaba91','#f7d8a0','#96966f','#4d8570');
      oval(4,cream,68,28,16);box(5,sand,54,30,95,32);box(5,sand,41,36,79,37);
      for(const [x,y,w] of [[21,31,8],[42,48,11],[77,66,7],[59,75,6],[20,69,6]]){
        line(5,pine,x+6,100,x,y,2);
        leaf(6,jade,x+5,y+24,x+18,y+11,4.8);
        oval(7,russet,x,y,w,w,8);oval(8,ochre,x-2,y-2,w*.71,w*.69,7);
        oval(9,ink,x,y,w*.4,w*.4,6);
      }
    }else if(name==='crane'){
      box(0,'#97b3ae',0,0,100,100);
      oval(1,'#dd8057',63,35,24);
      ridge(2,blue,0,78,31,76,54,85,100,73);
      for(const [x,y] of [[6,23],[71,69],[44,81]])line(3,cream,x,y,x+21,y-1,1.5);
      // 折纸鹤的两翼分别压在躯干的前后。
      paint(3,cream,39,57,24,12,62,48);
      paint(4,ink,31,35,24,12,41,28);
      paint(5,cream,10,44,36,48,63,49,44,63);
      paint(6,'#d8e6cc',23,81,40,52,57,51);
      paint(7,ink,23,81,31,67,40,68);
      paint(5,cream,55,53,69,32,75,31,65,53);
      paint(5,ink,73,31,91,39,74,37);
      for(const x of [12,23,83,92])leaf(7,pine,x,100,x-6,73+x%17,3.8);
    }else if(name==='compass'){
      box(0,ink,0,0,100,100);
      oval(1,accent,50,50,40,40,16);
      oval(2,gold,50,50,35,35,16);
      oval(3,ink,50,50,33,33,16);
      for(let i=0;i<8;i++){
        const a=i*Math.PI*.25,dx=Math.sin(a),dy=Math.cos(a),length=i%2?27:44,w=i%2?5:8;
        for(const s of [-w,w])paint(i%2?4:5,s<0?cream:ochre,50,50,50+dx*length,50+dy*length,50+dy*s+dx*9,50-dx*s+dy*9);
      }
      oval(6,russet,50,50,7,7,8);oval(7,gold,50,50,3,3,6);
      for(const x of [10,90])for(const y of [10,90])star(x,y,4,gold);
    }else if(name==='fruit'){
      box(0,'#ecd5a9',0,0,100,100);
      box(1,'#c59568',0,67,100,100);
      oval(2,'#8f6748',54,85,39,4);
      for(const [x,y,r,c] of [[50,31,16,ochre],[28,46,13,russet],[67,49,15,'#859354']]){
        line(3,ink,x,y-r+3,x+3,y-r-5,2);
        leaf(3,jade,x,y-r+2,x+17,y-r-5,4);
        oval(4,c,x,y,r,r,10);oval(5,shade(c,1.23),x-4,y-5,4,5,7);
      }
      paint(6,accent,12,55,88,55,78,71,62,82,38,82,22,71);
      box(7,cream,12,54,88,58);box(7,ink,34,81,66,86);
      for(const x of [30,43,56,69])leaf(7,sand,x-5,65,x+5,65,3.5);
    }else if(name==='moth'){
      box(0,'#eed9ac',0,0,100,100);
      for(const s of [-1,1]){
        const X=u=>50+s*u;
        line(1,ink,50,39,X(8),18);
        oval(2,ochre,X(8),18,2,2,6);
        paint(2,accent,50,45,X(22),26,X(43),24,X(39),45,X(24),56,X(6),54);
        paint(3,ink,50,51,X(23),49,X(34),65,X(23),74,X(13),81);
        leaf(4,blue,X(2),47,X(36),29,5);
        oval(4,sand,X(21),61,7,6,8);
        oval(5,russet,X(21),61,4,4,6);
        oval(6,ink,X(21),61,2,2,6);
        for(let j=0;j<3;j++)oval(5,cream,X(35-j*5),40+j*4,1.7,1.7,5);
      }
      leaf(7,ink,50,35,50,76,4);
      box(7,ink,38,90,62,91);box(7,ochre,45,94,55,95);
    }else{
      box(0,'#315954',0,0,100,100);
      line(1,sand,30,91,59,22,2.1);line(1,sand,38,73,73,55);
      for(const [x,y,s,c] of [[41,62,-1,ochre],[55,32,1,gold],[67,58,1,'#d59348']]){
        const X=w=>x+w*s;
        paint(2,c,x,y,X(2),y-19,X(11),y-27,X(22),y-25,X(26),y-16);
        paint(2,c,x,y,X(26),y-14,X(29),y-6,X(25),y+2,X(13),y+3);
        for(const [u,v] of [[9,-23],[20,-19],[25,-5]])line(3,sand,x,y,X(u),y+v,1.1);
      }
      for(const [x,y] of [[54,69],[67,76],[56,82]]){
        oval(4,russet,x,y,6,6,8);oval(5,ochre,x-2,y-2,2,2,5);
      }
    }
  }
  // 一块弦墙上的装饰均从内表面量起。画幅和瓷砖都留在墙厚里，不伸到玩家摆家具的区域。
  function panelArt(m,r,i,step,z,h,pal){
    const [x,y,R]=r.c,rad=R-WT/2;
    const a=i*step,b=a+step;
    const p=(t,H,d)=>[x+(rad-d)*(Math.cos(a)*(1-t)+Math.cos(b)*t),
      y+(rad-d)*(Math.sin(a)*(1-t)+Math.sin(b)*t),z+H];
    const face=(a,b,y,Y,d,col,mt=M.flat)=>m.quad(p(a,y,d),p(b,y,d),p(b,Y,d),p(a,Y,d),col,mt);
    if(r.id==='bath'||r.id==='laundry'){
      const glaze=pal[1]?pal[2]:roomColor(r);
      face(0,1,3.467,3.944,.033,glaze);
      face(0,1,3.83,3.914,.055,pal[4],M.metal);
      for(let k=0;k<3;k++){
        const y=4+k*2.039;
        face(.014,.987,y,y+1.968,.029,shade(pal[1]||r.in,.941+.071*H(i,k)));
        if(k===0 && !(i%2)){
          const pt=(u,v)=>p(.5+.217*u,4.931+.589*v,.041);
          m.quad(pt(-1,0),pt(0,1),pt(1,0),pt(0,-1),glaze,M.flat);
          leafClasp(m,p,.5,4.94,.081,.261,.049,0,HOME.ivory);
        }
      }
      return;
    }
    if(r.id==='shed'){
      // 柴棚挂一卷捆扎绳和一件旧围裙。每样都固定在一块原墙板上，随板一起剖去。
      if(![12,14,16].includes(i))return;
      face(.041,.962,7.729,8.276,.045,HOME.wood,M.plank);
      for(const t of [.16,.837])m.stem(p(t,7.984,.011),p(t,7.984,.106),.042,.044,HOME.oxide,M.metal,6);
      m.stem(p(.5,8.001,.032),p(.5,8.151,.286),.061,.055,HOME.copper,M.metal,6);
      if(i===14){
        const q=(x,y,k=0)=>p(.5+x,y,.112+k);
        for(const s of [-1,1]){
          m.stem(q(0,8.137),q(s*.149,7.50),.034,.031,HOME.honey,M.cloth,5);
          m.quad(q(0,7.515),q(.172*s,7.515),q(.274*s,6.132),q(0,6.132),HOME.green,M.cloth);
          m.quad(q(0,6.132),q(.274*s,6.132),q(.368*s,4.205),q(0,4.281),HOME.green,M.cloth);
          for(const y of [4.517,4.682])m.quad(q(0,y,.018),q(.327*s,y-.069,.018),
            q(.324*s,y+.014,.018),q(0,y+.083,.018),HOME.ivory,M.cloth);
        }
        face(.254,.757,5.013,5.816,.127,HOME.oxide,M.cloth);
        face(.254,.757,5.728,5.835,.135,HOME.honey,M.cloth);
        leafClasp(m,p,.499,5.357,.085,.271,.148,.021,HOME.edge);
      }else if(i===12){
        for(let k=0;k<3;k++){
          const rope=j=>p(.491+(.314-.047*k)*Math.sin(j*Math.PI/8),
            6.523+(1.628-.027*k)*Math.cos(j*Math.PI/8),.103+.048*k);
          for(let j=0;j<16;j++)m.stem(rope(j),rope(j+1),.048,.048,k%2?HOME.honey:'#d6b276',M.cloth,4);
        }
        face(.361,.657,7.824,8.207,.251,HOME.oxide,M.cloth);
      }else{
        for(const s of [-1,1])m.stem(p(.5,8.073,.122),p(.5+s*.309,7.33,.076),.022,.023,HOME.dark,M.plank,4);
        face(.112,.889,4.998,7.464,.073,HOME.dark,M.plank);
        face(.149,.855,5.127,7.349,.079,HOME.oxide,M.flat);
        for(let j=0;j<4;j++){
          const x=.233+j*.156;
          for(let k=0;k<(j===3?2:4);k++){
            const u=x+k*.026;
            m.quad(p(u,5.825,.102),p(u+.013,5.839,.102),p(u+.001,6.863,.102),p(u-.012,6.849,.102),HOME.ivory,M.flat);
          }
          if(j<3)m.quad(p(x-.023,6.594,.113),p(x-.023,6.689,.113),p(x+.113,6.063,.113),p(x+.113,5.967,.113),HOME.ivory,M.flat);
        }
      }
      return;
    }
    const name=prints[r.id]?.[i];
    if(!name)return;
    const {cells,n}=wallProfile(r);
    if([i-1,i+1].some(k=>cells[(k+n)%n].door))return;
    const top=Math.min(8.764,h-1.82),base=top-3.737;
    // 挂绳收在原墙板上，胡桃木内沿镶铜。下方压一枚与相框同色的菱形印记。
    const low=base+.18,high=top-.742;
    for(const s of [-1,1]){
      const x=.5+s*.302;
      m.quad(p(.489,top-.142,.016),p(.511,top-.142,.016),p(x+.011,high-.083,.019),p(x-.011,high-.083,.019),HOME.wood,M.plank);
    }
    m.stem(p(.5,top-.141,.001),p(.5,top-.141,.062),.017,.021,HOME.copper,M.metal,5);
    leafClasp(m,p,.5,top-.141,.046,.126,.062,0,pal[4]);
    const loop=(w,h,d)=>[p(w,low+h,d),p(1.005-w,low+h,d),p(1.005-w,high-h,d),p(w,high-h,d)];
    const shell=loop(.158,0,0),rim=loop(.158,0,.081),liner=loop(.18,.083,.067),gilt=loop(.188,.123,.06),edge=loop(.188,.123,.031);
    for(let j=0;j<4;j++){
      const k=(j+1)%4;
      m.quad(shell[j],shell[k],rim[k],rim[j],HOME.dark,M.plank);
      m.quad(rim[j],rim[k],liner[k],liner[j],j===2?HOME.honey:HOME.wood,M.plank);
      m.quad(liner[j],liner[k],gilt[k],gilt[j],pal[4],M.metal);
      m.quad(gilt[j],gilt[k],edge[k],edge[j],HOME.dark,M.plank);
    }
    face(.179,.826,low+.08,high-.08,.031,'#efe1c6',M.flat);
    face(.202,.803,base+.691,base+2.781,.037,HOME.dark);
    face(.342,.453,base+.457,base+.483,.047,HOME.honey);
    face(.552,.663,base+.457,base+.483,.047,HOME.honey);
    m.quad(p(.468,base+.47,.049),p(.5,base+.539,.049),p(.535,base+.47,.049),p(.5,base+.402,.049),HOME.clay,M.flat);
    woodcut(m,p,base,name,pal);
  }
  function roundRoom(m, r, cut, o) {
    const pal = roomPalette(r,o),detail=o.focus===r.id;
    if (pal[1] || r.im===M.tile) r = { ...r, in: pal[1]||r.in, fl: pal[3]||r.fl,im:r.im===M.tile?M.plaster:r.im };
    const z = Z[r.lv], [cu, cv, rad] = r.c, cutHere = cut && cut.lv === r.lv;
    const {n,bays,step,cells,doors}=wallProfile(r);
    const h = r.noShell && detail ? 10.684 : roomH(r);
    m.pk(0);
    const fl = (a, rr) => [cu + Math.cos(a) * rr, cv + Math.sin(a) * rr];
    // 塔里的楼梯井：楼梯正上方的楼板是真的开洞（原来是画一块深色冒充，人走楼梯会顶到楼板）
    const hole = r.lv > 0 && cu === A[0] ? RAMP : null;
    if (hole) { const R0 = rad + WT / 2, cuts = [hole.v0, hole.v1]; for (let v = cv - R0; v < cv + R0; v += 0.5) cuts.push(v); cuts.push(cv + R0); cuts.sort((x, y) => x - y);
      for (let k = 0; k + 1 < cuts.length; k++) { const va = cuts[k], vb = cuts[k + 1]; if (vb - va < 0.01) continue; const vm = (va + vb) / 2, hw = Math.sqrt(Math.max(0, R0 * R0 - (vm - cv) ** 2)); if (hw <= 0) continue;
        let segs = [[cu - hw, cu + hw]]; if (vm > hole.v0 && vm < hole.v1) segs = [[cu - hw, Math.min(cu + hw, hole.u0)], [Math.max(cu - hw, hole.u1), cu + hw]].filter(([x, y]) => y - x > 0.01);
        for (const [x, y] of segs) m.quad([x, va, z], [y, va, z], [y, vb, z], [x, vb, z], r.fl, r.fm); } }
    // 相邻两个圆厅的地面会交叠。共弦两侧各留自己的地材，保持角色脚下同一高度。
    const seams=[];
    if(!o.focus)for(const other of ROOMS){
      if(!other.c||other.id===r.id||other.lv!==r.lv)continue;
      const x=other.c[0]-cu,y=other.c[1]-cv,d2=x*x+y*y,R=rad+WT/2,S=other.c[2]+WT/2;
      if(d2>=(R+S)**2 || d2<=(R-S)**2)continue;
      const cut=(d2+R*R-S*S)*.5;
      seams.push(p=>(p[0]-cu)*x+(p[1]-cv)*y-cut);
    }
    if(!hole){
      let floor=Array.from({length:n},(_,i)=>fl(i*step,rad+WT/2));
      for(const side of seams)floor=cropFloor(floor,side);
      layFloor(m,r,z,floor,pal);
    }
    if(detail)cutRim(m,r,z,pal);
    else for(let i=0;i<n;i++){
      const p0=fl(i*step,rad+WT/2),p1=fl((i+1)*step,rad+WT/2);
      m.quad([...p0,z-1],[...p1,z-1],[...p1,z],[...p0,z],shade(r.out,.8),M.metal);
    }
    if (r.lv>1 && !hole && !detail) {
      for(let i=0;i<n;i++){
        const a=i*2*Math.PI/n,b=(i+1)*2*Math.PI/n;
        const p=(t,d)=>[...fl(t,d),z-1];
        m.tri([cu,cv,z-1],p(b,rad+WT/2),p(a,rad+WT/2),HOME.wood,M.plank);
        if(i%4===0)beam(m,[cu,cv,z-.999],p(a,rad+.18),.107,.184,HOME.dark);
      }
    }
    if(r.id==='living' && [13,14,15].every(i=>fullPanel(cut,r,i)&&!bays[i]&&!cells[i].door))mountainPanel(m,r,z);
    const pi = (t, rr) => [cu + Math.cos(t) * rr, cv + Math.sin(t) * rr];
    if (r.noShell && !detail) return; // 实景里温室的墙和穹顶由 fort_city.js 画
    if (r.stilts && !detail) for(let k=0;k<4;k++){
      const [x,y]=pi(Math.PI*(.25+k*.5),rad-.6), base=Z[r.lv-1];
      m.cyl(x,y,base,z-1,.252,.226,HOME.dark,M.plank,8);
      for(const h of [base+.083,z-2.098]){
        m.cyl(x,y,h-.066,h+.292,.314,.287,HOME.oxide,M.metal,8);
        m.cyl(x,y,h+.281,h+.396,.294,.281,HOME.copper,M.metal,8);
      }
      m.cyl(x,y,z-1.612,z-.752,.254,.484,HOME.wood,M.plank,8);
    }
    if(detail)for(const door of doors)if(fullPanel(cut,r,door.first))podDoor(m,r,door,z,step,pal);
    for (let i = 0; i < n; i++) {
      const a = i*step, b = (i+1)*step, am = (a + b) / 2, fc = !fullPanel(cut,r,i);
      if(fc && detail)continue;
      // 两个剖切端面用实心木包边，不让外皮和护墙板在斜视时露出缝隙。
      if(cutHere && !fc){
        for(const sign of [-1,1]){
          if(fullPanel(cut,r,i+sign))continue;
          const edge=sign<0?a:b;
          const P=(R,y)=>[...pi(edge,rad+R),z+y];
          const band=(r0,r1,y0,y1,c,mt)=>m.quad(P(r0,y0),P(r1,y0),P(r1,y1),P(r0,y1),c,mt);
          band(-.357,.316,0,h,HOME.wood,M.plank);
          for(const y of [.388,h-.44])band(-.357,.316,y,y+.129,pal[4],M.metal);
          for(const r0 of [-.354,.272])band(r0,r0+.04,.181,h-.108,HOME.dark,M.plank);
        }
      }
      // 门楣与墙使用相同的扇区端点。沿圆弧连续封口，杜绝门顶悬挂一排孤立方块。
      if (cells[i].door) {
        if (!fc && h > DOOR_H) {
          const P = (angle, offset, ht) => [...pi(angle, rad + offset), z + ht];
          const strip = (offset, bottom, upper, color, mat) => m.quad(P(a,offset,bottom), P(b,offset,bottom), P(b,offset,upper), P(a,offset,upper), color, mat);
          const w = WT / 2;
          for (const sign of [-1, 1]) {
            strip(sign*w, DOOR_H, h, '#795039', M.plank);
            strip(sign*(w+.035), DOOR_H+.055, DOOR_H+.15, '#d8af64', M.metal);
            strip(sign*(w+.025), h-.16, h, C.TIMBER, M.plank);
          }
          for (const ht of [DOOR_H, h]) m.quad(P(a,-w,ht),P(b,-w,ht),P(b,w,ht),P(a,w,ht),C.TIMBER,M.plank);
        }
        continue;
      }
      const top = fc ? z + LOW(cut) : z + h;
      const ri = rad - WT / 2, ro = rad + WT / 2, A0 = pi(a, ri), A1 = pi(b, ri), B0 = pi(a, ro), B1 = pi(b, ro);
      if(detail && r.noShell){
        glassPanel(m,r,i,step,z,h,pal);
        continue;
      }
      const hasBay=!fc && bays[i];
      if (hasBay) bayHalf(m,r,a,b,z,h,bays[i],pal,detail);
      else {
        m.quad([...A0,z],[...A1,z],[...A1,top],[...A0,top],r.in,r.im);
        m.quad([...B0,z],[...B1,z],[...B1,top],[...B0,top],r.out,r.om);
        if(!fc)panelArt(m,r,i,step,z,h,pal);
      }
      m.quad([A0[0], A0[1], top], [A1[0], A1[1], top], [B1[0], B1[1], top], [B0[0], B0[1], top], cutHere?HOME.honey:shade(r.out, 0.75), cutHere?M.flat:r.om);
      // 门套完全铺在门边既有墙面上，不往通行轮廓里扩张。
      for (const edge of [0,1]) {
        if (!cells[(i + (edge ? 1 : n-1)) % n].door) continue;
        const angle = edge ? b : a, dir = edge ? -1 : 1;
        const at = (t, offset, ht) => [...pi(angle+dir*t*(b-a), rad+offset), z+ht];
        const cap = Math.min(top-z, DOOR_H);
        m.quad(at(0,-WT/2,0),at(0,WT/2,0),at(0,WT/2,cap),at(0,-WT/2,cap),C.TIMBER,M.plank);
        if (!detail && r.id==='hall' && Math.sin(angle)>.95) continue;
        for (const sg of [-1,1]) {
          const edgeBand = (lo, hi, h0, h1, radius, color, mat) => {
            const d = sg * (WT/2 + radius);
            m.quad(at(lo,d,h0),at(hi,d,h0),at(hi,d,h1),at(lo,d,h1),color,mat);
          };
          edgeBand(0,.28,0,cap,.032,C.TIMBER,M.plank);
          edgeBand(.045,.23,.22,cap-.15,.056,'#925a36',M.plank);
          edgeBand(.25,.28,0,cap,.065,'#d3a666',M.metal);
          if (!fc) {
            for (const h0 of [.5,cap-1.15,cap-.48]) edgeBand(0,.3,h0,h0+.16,.076,'#d9b57c',M.metal);
            const d = sg*(WT/2+.085);
            m.quad(at(.14,d,7.52),at(.22,d,7.83),at(.14,d,8.14),at(.06,d,7.83),'#ddba73',M.metal);
          }
        }
      }
      if (r.pod && !fc && !r.glass) { /* 屋里（0.31）：下半截一圈木护墙板 + 一道木线，每隔几段一根木柱；外面开窗的地方屋里也有一扇亮窗（白天透进天光、夜里是深蓝的夜色），带窗框窗台——屋里不再是一圈光秃秃的白墙 */
        const W0 = pi(a, ri - 0.04), W1 = pi(b, ri - 0.04), wz = Math.min(3.2, top - z - 0.5); m.quad([W0[0], W0[1], z], [W1[0], W1[1], z], [W1[0], W1[1], z + wz], [W0[0], W0[1], z + wz], i % 2 ? shade(pal[2], 1.07) : pal[2], M.plank);
        // 在同一面板上插值，花纹沿墙贴合，门洞自然断开。
        const inset = (t, h) => [cu + ((W0[0]-cu)*(1-t)+(W1[0]-cu)*t)*0.993, cv + ((W0[1]-cv)*(1-t)+(W1[1]-cv)*t)*0.993, z+h];
        const line = (x,y,X,Y,col) => m.quad(inset(x,y),inset(X,y),inset(X,Y),inset(x,Y),col,0);
        const trim = shade(pal[2],0.74);
        line(0,0.12,1,0.35,trim); line(0,wz-0.16,1,wz-0.09,pal[4]);
        line(0.11,0.56,0.89,wz-0.38,trim);
        const face = (t,h) => [cu+(inset(t,h)[0]-cu)*0.992,cv+(inset(t,h)[1]-cv)*0.992,z+h];
        m.quad(face(.15,.64),face(.85,.64),face(.85,wz-.46),face(.15,wz-.46),pal[2],M.plank);
        if (i%3===1) {
          const jewel = (t,h) => [...pi(am+(t-.5)*(b-a),ri-.23),z+h];
          m.quad(jewel(.33,1.64),jewel(.5,1.27),jewel(.67,1.64),jewel(.5,2.01),pal[4],M.metal);
        }
        const R0 = pi(a, ri - 0.1), R1 = pi(b, ri - 0.1); m.quad([R0[0], R0[1], z + wz], [R1[0], R1[1], z + wz], [R1[0], R1[1], z + wz + 0.28], [R0[0], R0[1], z + wz + 0.28], '#6e4a2c', M.plank);
        if (i % 4 === 0 && bays[i]!==1 && !ringGap(r,(i+n-1)%n)) {
          const pp=pi(a,ri-.12);
          m.box(pp[0]-.114,pp[1]-.114,z,pp[0]+.114,pp[1]+.114,top,HOME.wood,M.plank);
        }
        const ledge=(y0,y1,d,col,mt)=>m.quad([...pi(a,d),z+y0],[...pi(b,d),z+y0],[...pi(b,d),z+y1],[...pi(a,d),z+y1],col,mt);
        ledge(h-.57,h,ri-.043,HOME.dark,M.plank);
        ledge(h-.61,h-.515,ri-.063,pal[4],M.metal);
      }
      if (r.pod && !detail) {
        // 同一面墙有厚度相同的勒脚、压顶，隔几跨立柱。与窗、门共用分段，不穿过窗洞。
        const border=(lo,hi,r0,r1,col,mat)=>m.quad([...pi(a,r0),z+lo],[...pi(b,r0),z+lo],[...pi(b,r1),z+hi],[...pi(a,r1),z+hi],col,mat);
        border(0,1.18,ro+.052,ro+.052,'#aa9076',M.stone);
        border(1.18,1.42,ro+.056,ro+.012,'#c9b499',M.stone);
        if (!fc) {
          border(3.48,3.78,ro+.041,ro+.041,HOME.wood,M.plank);
          border(3.72,3.79,ro+.046,ro+.046,HOME.honey,M.plank);
          border(h-.48,h,ro+.04,ro+.04,HOME.dark,M.plank);
        }
        if (i%4===0 && bays[i]!==1 && !ringGap(r,(i+n-1)%n)) {
          const p=pi(a,ro+.051);
          m.box(p[0]-.133,p[1]-.133,z+.19,p[0]+.133,p[1]+.133,top,HOME.dark,M.plank);
          if(!fc) {
            // 梁腋斜撑落在窗顶上方，向两边渐收。
            const fore=pi(a,ro+.102);
            for(const sign of [-1,1]){
              if(sign<0 && ringGap(r,(i+n-1)%n)) continue;
              const q=pi(a+sign*.65*(b-a),ro+.088);
              beam(m,[...fore,top-1.81],[...q,top-.24],.074,.251,HOME.wood);
            }
          }
        }
      }
    }
    if (r.id==='hall') {
      // 八角铜叶拼花贴在门厅石板上，周边留空给玩家的地毯和立柜。
      for(let i=0;i<32;i++){
        const p=(j,r)=>[...pi(j*Math.PI/16,r),z+.009];
        m.quad(p(i,3.24),p(i,3.313),p(i+1,3.313),p(i+1,3.24),i%4===0?HOME.copper:HOME.dark,M.metal);
        if(i%4===0)m.quad(p(i,3.34),p(i+.22,3.53),p(i,3.76),p(i-.22,3.53),HOME.copper,M.metal);
      }
    }
    // 封闭层间板底面。向内的椽梁从圆墙汇合到灯座，不挤压头顶净高。
    if (!cutHere) {
      const ht=z+h-.075;
      for(let i=0;i<n;i++){
        const p0=pi(i*2*Math.PI/n,rad), p1=pi((i+1)*2*Math.PI/n,rad);
        m.tri([cu,cv,ht],[...p0,ht],[...p1,ht],i%4<2?'#ac815d':'#b58b65',M.plank);
      }
      for(let i=0;i<8;i++) {
        const a=i*Math.PI/4 + r.deg*D2R;
        beam(m,[...pi(a,.31),ht-.23],[...pi(a,rad-.22),ht-.23],.115,.25,HOME.dark);
      }
      m.cyl(cu,cv,ht-.57,ht,.47,.57,HOME.wood,M.plank,7);
      m.cyl(cu,cv,ht-.65,ht-.565,.388,.456,HOME.copper,M.metal,7);
    }
  }
  function frame(m, ax, at, h, z, isDoor, r) {
    const [s, e, zb, zt] = h, w0 = at - WT / 2 - 0.08, w1 = at + WT / 2 + 0.08, col = r.om === M.metal ? '#3a3448' : C.TIMBER, mt = r.om === M.metal ? M.metal : M.plank;
    const Bx = (a, b, zz0, zz1, cl, mm) => (ax === 'v' ? m.box(a, w0, z + zz0, b, w1, z + zz1, cl, mm) : m.box(w0, a, z + zz0, w1, b, z + zz1, cl, mm));
    Bx(s - 0.3, s, zb, zt + 0.3, col, mt); Bx(e, e + 0.3, zb, zt + 0.3, col, mt); Bx(s - 0.3, e + 0.3, zt, zt + 0.45, col, mt);
    if (!isDoor && r.hut) {
      const sg = at === (ax === 'v' ? r.r[1] : r.r[0]) ? -1 : 1;
      const p = (u, ht, depth) => ax === 'v' ? [u,at+sg*depth,z+ht] : [at+sg*depth,u,z+ht];
      const rail = (u0, u1, h0, h1, d, color, mat) => m.quad(p(u0,h0,d),p(u1,h0,d),p(u1,h1,d),p(u0,h1,d),color,mat);
      const wood='#996039', edge='#d1a469', bronze='#836441', mid=(s+e)*.5;
      // 凸窗的外侧有一副打开的木百叶，靠墙外翻，不伸进玻璃或花箱。
      if(ax==='u' && sg===1){
        const slat=r.use==='read'?'#587780':r.use==='rummage'?'#935741':HOME.green;
        for(const dir of [-1,1]){
          const x=dir<0?s-.332:e+.332,q=x+dir*.505;
          const a=Math.min(x,q),b=Math.max(x,q);
          rail(a,b,zb,zt,.348,HOME.oxide,M.plank);
          rail(a+.021,b-.021,zb+.048,zt-.046,.364,slat,M.plank);
          for(let i=0;i<6;i++){
            const h=zb+.441+i*(zt-zb-.784)/6;
            m.quad(p(a+.049,h,.416),p(b-.049,h,.416),p(b-.049,h+.422,.37),p(a+.049,h+.422,.37),shade(slat,1.083),M.plank);
          }
          for(const h of [zb+.172,zt-.298])rail(x-dir*.149,x+dir*.252,h,h+.099,.385,HOME.copper,M.metal);
        }
      }
      // 外侧窗套分成压边、内金线与过梁，窄菱格只布置在上半扇。
      for (const x of [s-.3,e]) {
        rail(x+.045,x+.255,zb,zt+.3,.355,wood,M.plank);
        rail(x+.07,x+.09,zb,zt+.3,.364,edge,M.metal);
        for (const ht of [zb+.21,zt-.12]) rail(x+.1,x+.2,ht,ht+.125,.372,edge,M.metal);
      }
      rail(s-.34,e+.34,zt+.09,zt+.23,.36,wood,M.plank);
      rail(s-.34,e+.34,zt+.23,zt+.3,.37,edge,M.metal);
      rail(s-.37,e+.37,zb-.27,zb-.16,.36,'#a48769',M.stone);
      for (const x0 of [s,mid]) {
        const half=(e-s)*.25, y0=zt-.92;
        const diamond=[[x0,y0],[x0+half,zt],[x0+2*half,y0],[x0+half,zt-1.84]];
        for(let i=0;i<4;i++) {
          const [x,y]=diamond[i], [xx,yy]=diamond[(i+1)%4];
          m.quad(p(x-.015,y,.085),p(x+.015,y,.085),p(xx+.015,yy,.085),p(xx-.015,yy,.085),bronze,M.metal);
        }
        const cx=x0+half;
        m.quad(p(cx-.077,y0,.1),p(cx,y0+.185,.1),p(cx+.077,y0,.1),p(cx,y0-.185,.1),'#68a9a3',M.metal);
      }
    }
    if (!isDoor) { Bx(s - 0.4, e + 0.4, zb - 0.4, zb, '#d8ccb4', 0); const g0 = at - 0.04, g1 = at + 0.04; ax === 'v' ? m.box(s, g0, z + zb, e, g1, z + zt, C.GLASS, M.glass) : m.box(g0, s, z + zb, g1, e, z + zt, C.GLASS, M.glass); const mid = (s + e) / 2; Bx(mid - 0.06, mid + 0.06, zb, zt, col, mt); Bx(s, e, (zb + zt) / 2 - 0.08, (zb + zt) / 2 + 0.08, col, mt); }
  }
  function shutters(m, ax, w, h, z, sg, col) { const [s, e, zb, zt] = h, Bx = (a, b) => (ax === 'v' ? m.box(a, Math.min(w, w + sg * 0.12), z + zb - 0.1, b, Math.max(w, w + sg * 0.12), z + zt + 0.1, col, M.plank) : m.box(Math.min(w, w + sg * 0.12), a, z + zb - 0.1, Math.max(w, w + sg * 0.12), b, z + zt + 0.1, col, M.plank)); Bx(s - 0.75, s - 0.3); Bx(e + 0.3, e + 0.75); }
  function facade(m, r, ax, at, s, e, sg, z, wins, doors, o) {
    const w = at + sg * (WT / 2 + 0.02), h = roomH(r), Bx = (a, b, zz0, zz1, col, mt, d = 0.1) => (ax === 'v' ? m.box(a, Math.min(w, w + sg * d), z + zz0, b, Math.max(w, w + sg * d), z + zz1, col, mt) : m.box(Math.min(w, w + sg * d), a, z + zz0, Math.max(w, w + sg * d), b, z + zz1, col, mt));
    // 横着的一条（墙脚、木梁）遇到门就断开，不横穿门洞
    const Band = (a, b, zz0, zz1, col, mt) => { let cur = a; for (const hh of [...doors].sort((p, q) => p[0] - q[0])) { if (hh[1] <= cur || hh[0] >= b) continue; Bx(cur, Math.max(cur, hh[0] - 0.3), zz0, zz1, col, mt); cur = Math.max(cur, hh[1] + 0.3); } if (cur < b) Bx(cur, b, zz0, zz1, col, mt); };
    const seed = r.lv * 13 + s, clear = (a) => !wins.some((hh) => a > hh[0] - 0.6 && a < hh[1] + 0.6) && !doors.some((hh) => a > hh[0] - 0.6 && a < hh[1] + 0.6);
    if (r.om === M.plaster) {
      Bx(s, e, h - 0.9, h - 0.4, C.TIMBER, M.plank); Band(s, e, 0.3, 0.9, shade(r.out, 0.75), M.stone); Band(s, e, 3.4, 3.7, C.TIMBER, M.plank);
      for (let a = s + 0.1; a < e - 0.2; a += 2.6) if (clear(a)) Bx(a, a + 0.3, 0.9, h - 0.9, C.TIMBER, M.plank);
      if (!r.hut) for (let k = 0; k < 4; k++) { const a = s + 0.6 + H(seed, k) * (e - s - 2), zz = 1.2 + H(k, seed) * (h - 3.6); if (wins.concat(doors).some((hh) => a + 1.6 > hh[0] - 0.3 && a < hh[1] + 0.3 && zz + 1 > hh[2] && zz < hh[3])) continue; Bx(a, a + 0.7 + H(k, 3) * 0.8, zz, zz + 0.45, shade(r.out, k % 2 ? 0.9 : 1.06), 0, 0.05); }
    }
    if (r.om === M.stone) for (let k = 0; k < 8; k++) { const a = s + 0.4 + H(seed + 7, k) * (e - s - 1.6), zz = 0.8 + H(k, seed + 7) * (h - 2); if (wins.some((hh) => a + 1 > hh[0] && a < hh[1] && zz + 1 > hh[2] && zz < hh[3])) continue; Bx(a, a + 1.1, zz, zz + 0.55, shade(r.out, k % 2 ? 0.86 : 1.12), M.stone, 0.06); }
    if (r.om === M.plank) for (let a = s + 0.6; a < e - 0.2; a += 1.1) if (clear(a)) Bx(a, a + 0.08, 0.2, h - 0.2, shade(r.out, 0.75), 0, 0.05); // 木板墙的竖条：避开门窗
    if (!r.hut && r.lv >= 1 && !o.snow) for (const hh of wins) { if ((Math.floor(hh[0] * 3) + r.lv) % 3) continue; Bx(hh[0] - 0.2, hh[1] + 0.2, hh[2] - 1.8, hh[2] - 0.8, '#8a5a3a', M.plank, 0.7); for (let i = 0; i < 4; i++) { const t = hh[0] + (i + 0.5) * (hh[1] - hh[0]) / 4, Pp = ax === 'v' ? [t, w + sg * 0.4] : [w + sg * 0.4, t]; m.blob(Pp[0], Pp[1], z + hh[2] - 0.4, 0.3, 0.9, i % 2 ? ['#f2a6c2', '#ffd95a', '#e8705a'][i % 3] : '#5aa64e', 8, i + seed, 3, 5); } }
    if (r.lv >= 1 && e - s > 5) { const a = s + 0.5; if (!doors.some((hh) => a + 0.8 > hh[0] && a - 0.4 < hh[1])) Bx(a, a + 0.35, 0, h + 0.4, C.COP, M.metal, 0.4); } // 落水管避开门
  }
  function glassWall(m, ax, at, a0, a1, z, top, doors) {
    const fr = '#f4f0e6', Bx = (a, b, zz0, zz1, col, mt) => (ax === 'v' ? m.box(a, at - 0.12, zz0, b, at + 0.12, zz1, col, mt) : m.box(at - 0.12, a, zz0, at + 0.12, b, zz1, col, mt));
    let cur0 = a0; for (const d of doors) { if (d[0] > cur0) Bx(cur0, d[0], z, z + 1.4, '#a8a296', M.stone); cur0 = d[1]; } if (cur0 < a1) Bx(cur0, a1, z, z + 1.4, '#a8a296', M.stone);
    const n = Math.max(2, Math.round((a1 - a0) / 2.2));
    for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; if (doors.some((d) => a > d[0] && a < d[1])) continue; Bx(a - 0.1, a + 0.1, z + 1.4, top, fr, 0); }
    if (top > z + 3) { Bx(a0, a1, top - 0.2, top, fr, 0); let cur = a0; for (const d of doors) { if (d[0] > cur) Bx(cur, d[0], z + 1.4, top - 0.2, C.GLASS, M.glass); Bx(d[0], d[1], z + DOOR_H, top - 0.2, C.GLASS, M.glass); cur = d[1]; } if (cur < a1) Bx(cur, a1, z + 1.4, top - 0.2, C.GLASS, M.glass); }
  }
  function passage(m, p, cut, o) {
    const z = Z[p.lv], [u0, v0, u1, v1] = p.r, cutHere = cut && cut.lv === p.lv;
    if (p.lv === 0 || p.walls) m.box(u0, v0, z - 1, u1, v1, z, p.lv === 0 ? '#5a5466' : C.PLANK, p.lv === 0 ? M.metal : M.plank);
    if (!p.walls) return;
    const sides = p.walls === 'v' ? [['v', v0, u0, u1, 0, -1], ['v', v1, u0, u1, 0, 1]] : [['u', u0, v0, v1, -1, 0], ['u', u1, v0, v1, 1, 0]];
    const h = p.lv === 0 ? 11 : 11.5, cIn = p.lv === 0 ? '#7a7280' : '#d8c4a0', cOut = p.lv === 0 ? C.IRON2 : C.WOOD2, mat = p.lv === 0 ? M.metal : M.plank;
    for (const [ax, at, a0, a1, nu, nv] of sides) { const sg = ax === 'v' ? nv : nu, top = cutHere && facing(cut, ...rotN(p.F, nu, nv)) ? z + LOW(cut) : z + h, win = p.lv > 0 && top > z + 6 ? [[(a0 + a1) / 2 - 0.6, (a0 + a1) / 2 + 0.6, 4.6, 8.6]] : []; wallPiece(m, ax, at, a0, a1, z, top, sg, cOut, mat, win); wallPiece(m, ax, at, a0, a1, z, top, -sg, cIn, mat, win); for (const hh of win) frame(m, ax, at, hh, z, false, { om: M.plank }); }
    if (!cutHere) {
      if (p.lv > 0) m.gable(u0, v0, u1, v1, z + h, 1.8, p.walls === 'v' ? 'u' : 'v', o.snow ? '#e4ecf4' : C.SHING, o.snow ? M.snow : M.tile, 0.3, C.WOOD2, M.plank);
      else m.box(u0, v0, z + h, u1, v1, z + h + 0.6, C.IRON2, M.metal);
    }
    if (p.lv >= 2) { const mu = (u0 + u1) / 2, mv = (v0 + v1) / 2, dv = p.walls === 'v' ? 0 : 1.8, du = p.walls === 'v' ? 0 : 0; m.quad([mu - 0.15, mv, z - 1], [mu + 0.15, mv, z - 1], [mu + 0.15 + du, mv + dv, z - 6], [mu - 0.15 + du, mv + dv, z - 6], C.TIMBER, M.plank); }
  }

  // ---------- 屋顶 ----------
  // 上面一层压在这间房顶上的东西：同一个转角的按局部坐标精确扣掉；转角不一样的只要碰到，就整片做平顶
  const sameFr = (a, b) => (a || null) === (b || null);
  const coverOf = (r) => { const fr = r.rot ? r : null, bb = bbox(r), hit = (q) => q[2] > bb[0] && q[0] < bb[2] && q[3] > bb[1] && q[1] < bb[3]; let mixed = false; const list = [];
    const add = (F, q) => { if (sameFr(F, fr)) list.push(q); else if (hit(wBox(F, q))) mixed = true; };
    for (const q of ROOMS) if (q.lv === r.lv + 1) { if (q.c) { if (hit(bbox(q))) mixed = true; } else add(q.rot ? q : null, q.r); }
    for (const o of OPEN) if (o[0] === r.lv + 1) add(frameOf(o[6]), o.slice(1, 5));
    for (const p of PASS) if (p.lv === r.lv + 1) add(p.F, p.r);
    return { list, mixed }; };
  function subtract(rect, list) {
    let out = [rect];
    for (const c of list) out = out.flatMap((r) => { const [a, b, cc, d] = r; if (c[2] <= a || c[0] >= cc || c[3] <= b || c[1] >= d) return [r]; const o = []; if (c[1] > b) o.push([a, b, cc, c[1]]); if (c[3] < d) o.push([a, c[3], cc, d]); const y0 = Math.max(b, c[1]), y1 = Math.min(d, c[3]); if (c[0] > a) o.push([a, y0, c[0], y1]); if (c[2] < cc) o.push([c[2], y0, cc, y1]); return o; });
    return out.filter((r) => r[2] - r[0] > 0.3 && r[3] - r[1] > 0.3);
  }
  function roofs(m, cut, o) {
    for (const r of ROOMS) {
      if (!showLv(cut, r.lv) || (cut && cut.lv === r.lv)) continue;
      const z = Z[r.lv] + roomH(r);
      if (isRound(r)) { roundTop(m, r, cut, o); continue; }
      if (r.glass) { inFrame(m, r.rot ? r : null, () => glassRoof(m, r, o)); continue; }
      const cv = r.lv < 3 ? coverOf(r) : { list: [], mixed: false }, left = cv.mixed ? [r.r] : subtract(r.r, cv.list);
      inFrame(m, r.rot ? r : null, () => leanWrap(m, Z[r.lv], r.lean, () => {
        if (r.hut) { hutRoof(m,r,z,o,cv.mixed || cv.list.length>0); return; }
        if (!cv.mixed && r.roof && left.length === 1 && Math.abs(left[0][0] - r.r[0]) < 0.01 && Math.abs(left[0][2] - r.r[2]) < 0.01 && Math.abs(left[0][1] - r.r[1]) < 0.01 && Math.abs(left[0][3] - r.r[3]) < 0.01) { tallRoof(m, r, z, o); return; }
        for (const q of left) flatRoof(m, q, z, o);
      }));
    }
  }
  // 凸窗由一根通脊和两段折坡组成。叠在别屋下面时收成短坡，最高处不越过楼板。
  function hutRoof(m,r,z,o,covered){
    const [a,b,c,d]=r.r,w=(d-b)/2,mid=(b+d)/2;
    const h=covered?2.83:r.use==='read'?6.21:r.use==='sit'?5.28:4.48;
    const hip=covered ? .64 : r.use==='rummage' ? .95 : r.use==='drink' ? .55 : 0;
    const skin=o.snow?'#e5eeee':r.rc===C.SHING?'#a45f4f':r.rc===C.TILE?'#597986':'#536b76';
    const tile=o.snow?M.snow:M.tile,e=c+.47,back=a+.07;
    // 檐底留在 10.4 的水平线上，梁头不会再压窗。
    for(const y of [b,d])m.box(a,y-.305,z-.61,c+.405,y+.305,z,HOME.dark,M.plank);
    m.box(c-.25,b+.26,z-.61,c+.415,d-.26,z,HOME.dark,M.plank);
    const rise=covered ? .31 : .41;
    for(const s of [-1,1]){
      const point=(u,t,lift=0)=>{
        const y=mid+s*(w+.54)*(1-t);
        const Zt=t<.5?rise*t*2:rise+(1-rise)*(t-.5)*2;
        return [u,y,z+Zt*h+lift];
      };
      const front=(t,l=0)=>point(e-Math.max(0,t-.5)*2*hip,t,l);
      // 凸窗起点埋在圆屋墙内半格。后坡沿弧墙缩进，山墙和脊帽均须止于墙芯。
      const pitch=(t,l=0)=>point(back+.45*t*(2-t),t,l);
      const tip=front(0);
      beam(m,[back,tip[1],z-.028],tip,.079,.132,HOME.oxide,M.metal);
      beam(m,[back,tip[1],z-.143],[e,tip[1],z-.143],.075,.037,HOME.copper,M.metal);
      for(let j=0;j<6;j++){
        const t=j/6,T=(j+1)/6;
        const p0=pitch(t),p1=front(t),p2=front(T),p3=pitch(T);
        m.quad(p0,p1,p2,p3,shade(skin,.937+.079*H(j,r.rot)),tile);
        m.quad(p0,p1,front(t,-.108),pitch(t,-.108),HOME.oxide,M.metal);
        for(const u of [-1,1]){
          const x=u===1?c+.241:back+.45;
          const pt=(k)=>u===1?front(k,-.061):pitch(k,-.061);
          const corner=[x,mid,z-.11];
          m.tri(corner,pt(t),pt(T),r.out,M.plaster);
          if(j===0&&u===1)m.tri(corner,[x,p1[1],z-.085],pt(0),r.out,M.plaster);
        }
      }
      for(const t of [0,.5]){
        beam(m,front(t,-.063),front(t+.5,-.063),.086,.192,HOME.dark);
        beam(m,front(t,.13),front(t+.5,.13),.055,.052,HOME.honey);
      }
      for(const t of [.14,.72]){
        const p0=point(back+(e-back)*t,0,-.044),p1=[p0[0],mid+s*(w+.235),z-.57];
        beam(m,p0,p1,.096,.083,HOME.wood);
      }
    }
    beam(m,[back+.38,mid,z+h],[e-hip+.127,mid,z+h],.115,.19,HOME.oxide,M.metal);
    if(hip===0){
      const face=(x,y,k)=>[e+.012+k,mid+x,z+y];
      m.box(e-.156,mid-.1,z-.5,e+.013,mid+.1,z+h-.065,HOME.wood,M.plank);
      const rh=w*.263;
      m.disc(e+.025,mid,z+h*.392,rh,'u',HOME.dark,M.plank,14);
      m.disc(e+.037,mid,z+h*.392,rh*.833,'u',HOME.green,M.metal,14);
      leafClasp(m,face,0,.411*h,rh*.389,rh*1.41,.06,.033,HOME.edge);
    }
  }
  function tallRoof(m, r, z, o) {
    const [u0, v0, u1, v1] = r.r, ax = r.ax || 'u', span = ax === 'u' ? v1 - v0 : u1 - u0, hh = span * (r.roof === 'steep' ? 1.5 : 0.9), col = o.snow ? '#e4ecf4' : r.lv % 2 ? C.TILE : C.TILE2, warp = P2().warp, tilt = r.hut ? 0 : (H(r.lv, u0) < 0.5 ? -1 : 1) * 0.14;
    /* 屋顶上长着一块块苔藓和小草（林子里的老房子） */
    const mossOn = () => { if (o.snow) return; const n = r.hut ? 2 : 6; for (let k = 0; k < n; k++) { const a1 = H(k + r.id.length, 3.3), b1 = H(k * 2 + 1, r.id.length + 7), half = span / 2;
        const [mu, mv] = ax === 'u' ? [u0 + 0.6 + a1 * (u1 - u0 - 1.2), (v0 + v1) / 2 + (b1 - 0.5) * span * 0.85] : [(u0 + u1) / 2 + (b1 - 0.5) * span * 0.85, v0 + 0.6 + a1 * (v1 - v0 - 1.2)], off = ax === 'u' ? Math.abs(mv - (v0 + v1) / 2) : Math.abs(mu - (u0 + u1) / 2);
        m.blob(mu, mv, z + hh * (1 - off / half) - 0.1, 0.7 + a1 * 0.7, 0.28, ['#6f9a4a', '#7fa85a', '#5f8a44'][k % 3], M.grass, k); } };
    const fr0 = r.hut ? 0 : 0.3, draw = () => { mossOn(); if (r.hut) { /* 小隔间：屋顶下面只是一圈梁，不封顶（不然就是一块 6.8 高的天花板，人得弯腰） */ m.box(u0, v0 - 0.3, z - 0.6, u1 + 0.3, v0 + 0.25, z, C.TIMBER, M.plank); m.box(u0, v1 - 0.25, z - 0.6, u1 + 0.3, v1 + 0.3, z, C.TIMBER, M.plank); m.box(u1 - 0.25, v0 + 0.25, z - 0.6, u1 + 0.41, v1 - 0.25, z, C.TIMBER, M.plank); } else m.box(u0 - fr0, v0 - 0.3, z - 0.6, u1 + 0.3, v1 + 0.3, z, C.TIMBER, M.plank); m.gable(u0, v0, u1, v1, z, hh, ax, col, o.snow ? M.snow : M.tile, r.hut ? .46 : .7, r.out, r.om, r.hut ? 0 : undefined); tileRows(m, r.r, z, hh, ax, o, r.hut ? 0 : 0.7); }; // 小隔间：前面（贴着大房间那头）不出檐，不然屋檐、木梁会伸进大房间里
    if (warp) warp(m, [(u0 + u1) / 2, (v0 + v1) / 2, z], 0, ax === 'u' ? 0 : tilt, ax === 'u' ? tilt : 0, draw); else draw();
    if (ax === 'u') { const cu = (u0 + u1) / 2 + 1.5, wv = v1 - span * 0.28, wz = z + hh * 0.42; m.box(cu - 1.1, wv - 0.6, wz - 1.6, cu + 1.1, wv + 0.6, wz + 1.6, r.out, r.om); m.box(cu - 0.6, wv + 0.6, wz - 0.9, cu + 0.6, wv + 0.65, wz + 1, C.GLASS, M.glass); m.gable(cu - 1.2, wv - 0.8, cu + 1.2, wv + 0.8, wz + 1.6, 1.2, 'v', col, M.tile, 0.2); }
    else { const cv = (v0 + v1) / 2 - 1.2, wu = u1 - span * 0.28, wz = z + hh * 0.42; m.box(wu - 0.6, cv - 1.1, wz - 1.6, wu + 0.6, cv + 1.1, wz + 1.6, r.out, r.om); m.box(wu + 0.6, cv - 0.6, wz - 0.9, wu + 0.65, cv + 0.6, wz + 1, C.GLASS, M.glass); m.gable(wu - 0.8, cv - 1.2, wu + 0.8, cv + 1.2, wz + 1.6, 1.2, 'u', col, M.tile, 0.2); }
    if (r.id === 'laundry') { /* 只有洗衣房（烧水煮衣服）有烟囱；别的屋顶下面没有炉子，就不画烟囱 */ const cu = u0 + 1.4, cv = v0 + 1.4; m.box(cu - 0.55, cv - 0.55, z, cu + 0.55, cv + 0.55, z + hh * 0.8 + 2.5, C.BRICK, M.stone); m.box(cu - 0.7, cv - 0.7, z + hh * 0.8 + 2.5, cu + 0.7, cv + 0.7, z + hh * 0.8 + 3, '#3a3448', M.metal); }
  }
  function flatRoof(m, q, z, o) {
    m.box(q[0] - 0.25, q[1] - 0.25, z - 1, q[2] + 0.25, q[3] + 0.25, z, '#8a7e70', M.stone, o.snow ? '#eef4fa' : '#9a8e7e', o.snow ? M.snow : M.stone);
    if (q[2] - q[0] < 1.2 || q[3] - q[1] < 1.2) return;
    m.box(q[0] - 0.25, q[3] - 0.1, z, q[2] + 0.25, q[3] + 0.25, z + 0.9, C.STONE2, M.stone); m.box(q[2] - 0.1, q[1] - 0.25, z, q[2] + 0.25, q[3] + 0.25, z + 0.9, C.STONE2, M.stone);
    m.box(q[0] - 0.3, q[3] + 0.25, z - 0.5, q[2] + 0.3, q[3] + 0.6, z - 0.1, C.COP, M.metal);
  }
  function tileRows(m, q, z, hh, ax, o, fo = 0.7) { if (o.snow) return; const [u0, v0, u1, v1] = q, dk = '#8a3a26'; for (let t = 0.15; t < 0.95; t += 0.14) { if (ax === 'u') { const vm = (v0 + v1) / 2; for (const [ve, s2] of [[v0 - 0.7, 1], [v1 + 0.7, -1]]) { const vv = ve + (vm - ve) * t, zz = z - 0.7 * hh / ((v1 - v0) / 2) + (hh + 0.7 * hh / ((v1 - v0) / 2)) * t + 0.08; m.quad([u0 - fo, vv, zz], [u1 + 0.7, vv, zz], [u1 + 0.7, vv + s2 * 0.16, zz + 0.14], [u0 - fo, vv + s2 * 0.16, zz + 0.14], dk, M.tile); } } else { const um = (u0 + u1) / 2; for (const [ue, s2] of [[u0 - 0.7, 1], [u1 + 0.7, -1]]) { const uu = ue + (um - ue) * t, zz = z - 0.7 * hh / ((u1 - u0) / 2) + (hh + 0.7 * hh / ((u1 - u0) / 2)) * t + 0.08; m.quad([uu, v0 - 0.7, zz], [uu, v1 + 0.7, zz], [uu + s2 * 0.16, v1 + 0.7, zz + 0.14], [uu + s2 * 0.16, v0 - 0.7, zz + 0.14], dk, M.tile); } } } }
  function glassRoof(m, r, o) {
    const [u0, v0, u1, v1] = r.r, z = Z[r.lv] + roomH(r), hh = 5.5, mu = (u0 + u1) / 2;
    m.box(u0 - 0.2, v0 - 0.2, z - 0.3, u1 + 0.2, v1 + 0.2, z, '#f4f0e6', 0);
    for (const [a, b] of [[u0 - 0.3, mu], [u1 + 0.3, mu]]) m.quad([a, v0 - 0.3, z], [a, v1 + 0.3, z], [b, v1 + 0.3, z + hh], [b, v0 - 0.3, z + hh], o.snow ? '#eef4fa' : C.GLASS, o.snow ? M.snow : M.glass);
    for (let v = v0; v <= v1 + 0.01; v += (v1 - v0) / 6) { m.quad([u0 - 0.3, v - 0.1, z + 0.05], [u0 - 0.3, v + 0.1, z + 0.05], [mu, v + 0.1, z + hh + 0.05], [mu, v - 0.1, z + hh + 0.05], '#f4f0e6', 0); m.quad([u1 + 0.3, v - 0.1, z + 0.05], [u1 + 0.3, v + 0.1, z + 0.05], [mu, v + 0.1, z + hh + 0.05], [mu, v - 0.1, z + hh + 0.05], '#f4f0e6', 0); }
    for (const v of [v0, v1]) m.tri([u0, v, z], [u1, v, z], [mu, v, z + hh], C.GLASS, M.glass);
    m.box(mu - 0.2, v0 - 0.5, z + hh - 0.1, mu + 0.2, v1 + 0.5, z + hh + 0.4, '#f4f0e6', 0);
  }
  // 不同用途的屋顶有不同的肩线与收顶。高度是竖直单位，换算后上层尖顶的坡角约为 50°。
  const crowns={
    hall:    [9.35,'#b26851','vent'],
    dining:  [7.5, '#a95e49','bud'],
    laundry: [8.55,'#668889','vent'],
    shed:    [5.8, '#895d4d','low'],
    living:  [11.4,'#527580','bud'],
    bedroom: [12.5,'#596f82','bud'],
    bath:    [8.5, '#62928a','vent'],
    attic:   [15.7,'#a35644','spire'],
    cockpit: [16.8,'#416d73','spire']
  };
  function towerCrown(m,r,z,o) {
    const [x,y,R]=r.c, [rise,clay,style]=crowns[r.id], snow=o.snow;
    const shadeTile=snow?'#e3ebed':clay, roofMat=snow?M.snow:M.tile;
    const vent=style==='vent', spire=style==='spire', n=32;
    const eave=R+.852, top=vent ? 1.11 : spire ? .34 : .29;
    const profile=spire?[[0,1],[.061,.77],[.21,.545],[.54,.28],[.82,.093],[1,0]]:
      vent?[[0,1],[.07,.77],[.24,.53],[.55,.33],[.87,.12],[1,0]]:
      [[0,1],[.086,.77],[.36,.52],[.66,.23],[.885,.081],[1,0]];
    // 双塔交界处，同高屋面在天花上方合拢，较矮一侧的铜檐止于邻塔的墙芯。
    // 用同一条径向边界约束瓦片和托木，避免餐厅的绿檐穿入厨房。
    const near=ROOMS.filter(q=>q.c&&q.lv===r.lv&&q.id!==r.id&&!q.noShell&&
      Math.hypot(x-q.c[0],y-q.c[1])<eave+q.c[2]+.37);
    const rays=new Map();
    const ray=i=>{
      if(rays.has(i))return rays.get(i);
      const c=Math.cos(i*Math.PI*2/n),s=Math.sin(i*Math.PI*2/n);
      let end=eave+.12,flush=false;
      for(const q of near){
        const dx=q.c[0]-x,dy=q.c[1]-y,along=dx*c+dy*s,side=dx*s-dy*c;
        const reach=q.c[2]*q.c[2]-side*side;
        if(along<=0||reach<0)continue;
        const dist=along-Math.sqrt(reach);
        if(roomH(q)>roomH(r)+.1)end=Math.min(end,dist+.037);
        else if(Math.abs(roomH(q)-roomH(r))<.1&&dist<eave+.55)flush=true;
      }
      const result={c,s,end,flush};
      rays.set(i,result);
      return result;
    };
    const P=(i,rad,h)=>{
      const {c,s,end,flush}=ray(i);
      const t=Math.max(0,(rad-(R-1.128))/(eave+.12-(R-1.128)));
      const d=rad-(eave+.12-end)*t;
      return [x+c*d,y+s*d,z+(flush&&h<.183?.139+h*.115:h)];
    };
    const frieze=(r0,z0,r1,z1,c,mt)=>{for(let i=0;i<n;i++)m.quad(P(i,r0,z0),P(i+1,r0,z0),P(i+1,r1,z1),P(i,r1,z1),c,mt);};
    frieze(R-.2,-.32,eave,-.07,HOME.dark,M.plank);
    frieze(eave,-.07,eave,.27,HOME.wood,M.plank);
    frieze(eave+.015,.17,eave+.015,.27,HOME.copper,M.metal);
    frieze(eave,.27,eave+.064,.42,HOME.oxide,M.metal);
    // 木檐下的榫头、灰蓝铜瓦的垂边和清水滴槽共用檐线。雪景也保留露在雪下的金属。
    for(let i=0;i<n;i++){
      const A=P(i,eave+.009,.016),B=P(i+1,eave+.009,.016);
      const lower=(t,d)=>P(i+t,eave+.015,-.164-d);
      const c=i%2?HOME.oxide:'#4c7770';
      m.quad(A,B,lower(.835,.027),lower(.165,.027),c,M.metal);
      m.tri(lower(.165,.027),lower(.835,.027),lower(.5,.213),c,M.metal);
      if(i%4===0 && !ray(i).flush && ray(i).end>R+.623){
        const low=P(i,R+.181,-.781),tip=P(i,eave-.081,-.184);
        beam(m,low,tip,.076,.115,HOME.dark);
        beam(m,P(i,eave-.297,-.401),tip,.086,.048,HOME.copper,M.metal);
      }
    }
    // 退台沿圆周收小，瓦片下端探出一层阴影线，雨雪天仍看得见铜檐与屋脊。
    for(let k=0;k<profile.length-1;k++) {
      const [t0,s0]=profile[k],[t1,s1]=profile[k+1];
      const r0=top+(eave-top)*s0,r1=top+(eave-top)*s1,z0=.42+rise*t0,z1=.42+rise*t1;
      frieze(r0,z0,r0+.063,z0+.101,shade(clay,.71),M.tile);
      for(let i=0;i<n;i++){
        const color=shade(shadeTile,.948+H(Math.floor((i+(k&1))/2),r.deg+k)*.087);
        m.quad(P(i,r0+.063,z0+.101),P(i+1,r0+.063,z0+.101),P(i+1,r1,z1),P(i,r1,z1),color,roofMat);
        if((spire||vent)&&i%4===0){
          // 随坡度逐段收窄的铜棱，不穿过瓦面。
          const a=P(i,r0+.08,z0+.123),b=P(i,r1+.026,z1+.07);
          m.stem(a,b,.046,.036,spire?HOME.copper:HOME.oxide,M.metal,4);
        }
      }
    }
    let zz=z+.42+rise;
    const cylinder=(dz,a,b,c,mat=M.metal,count=7,cap=true)=>{
      m.cyl(x,y,zz,zz+dz,a,b,c,mat,count,cap); zz+=dz;
    };
    if(vent) {
      cylinder(.21,1.18,1.19,HOME.dark,M.plank,12);
      cylinder(.19,1.2,1.12,HOME.copper,M.metal,12);
      // 八边形通风亭，木百叶藏在檐下。房屋主屋面封口，室内不多出空楼层。
      const lo=zz, coll=p=>[x+Math.cos(p)*.997,y+Math.sin(p)*.997];
      cylinder(1.63,1.012,1.012,'#483733',M.plank,7,false);
      for (let j=0;j<8;j++) {
        const a=j*Math.PI/4,[u,v]=coll(a);
        m.cyl(u,v,lo,zz,.096,.081,HOME.honey,M.plank,5,false);
      }
      for(let i=0;i<3;i++)m.cyl(x,y,lo+i*.41+.245,lo+i*.41+.425,1.07,.994,HOME.wood,M.plank,12,false);
      cylinder(.19,1.32,1.34,HOME.copper,M.metal,12);
      cylinder(.58,1.41,.66,snow?'#eaf3f5':HOME.green,snow?M.snow:M.metal,12,false);
      cylinder(1.55,.66,.175,HOME.oxide,M.metal,12);
    }
    cylinder(.37,top<1?top+.087:.268,.15,HOME.copper);
    if(style==='low')return;
    cylinder(.63,.144,.114,HOME.oxide);
    m.ball(x,y,zz,.235,.49,HOME.copper,M.metal,4,7);
    cylinder(spire?2.05:.825,.118,.034,HOME.copper);
    if(spire) {
      // 舵塔和阁楼迎风飘的双尾小旗。布条贴住旗杆，以分段弧线展开。
      const prev=m.sway; m.sway=.37;
      const pt=(t,d)=>[x+t*2.68,y-.62*t+.29*Math.sin(t*4.7),zz-.21-.63*t+.26*Math.sin(t*5.67)-d*(1.51-.87*t)];
      for(let j=0;j<6;j++){
        const a=j/6,b=(j+1)/6;
        for (const [lo,hi] of [[0,.418],[.582,1]])m.quad(pt(a,lo),pt(b,lo),pt(b,hi),pt(a,hi),HOME.clay,M.cloth);
        if(j<4)m.quad(pt(a,.418),pt(b,.418),pt(b,.582),pt(a,.582),HOME.ivory,M.cloth);
      }
      m.sway=prev;
    }
  }
  function roundTop(m, r, cut, o) {
    const [cu, cv, rad] = r.c, z = Z[r.lv] + roomH(r), up = ROOMS.find((q) => q.lv === r.lv + 1 && q.c && Math.hypot(q.c[0] - cu, q.c[1] - cv) < 1), Pt = P2();
    if (r.pod) { if (r.noShell) return; const snow = o.snow;
      if (up || r.flat) { m.cyl(cu, cv, z, Z[r.lv + 1], rad + WT / 2, rad + WT / 2, r.out, r.om, 28, false); // 楼板：上面那间的地板 / 地窖屋顶平台
        if (r.flat && !up) { m.cyl(cu, cv, Z[r.lv + 1] - 0.35, Z[r.lv + 1], rad + WT / 2 + 0.15, rad + WT / 2 + 0.15, '#9a7452', M.plank, 28, true, '#b88a5a'); /* 地窖的平屋顶（= 二层的小平台）以前没封顶，从上面看就是一个敞口的筒 */ const n = 40, gate = (r.deg + 180) * D2R; for (let k = 0; k < n; k++) { const a = (k / n) * 6.2832; if (Math.abs(Math.atan2(Math.sin(a - gate), Math.cos(a - gate))) < 0.42) continue; const p = [cu + Math.cos(a) * (rad - 0.1), cv + Math.sin(a) * (rad - 0.1)]; if (k % 2 === 0) m.box(p[0] - 0.1, p[1] - 0.1, Z[r.lv + 1], p[0] + 0.1, p[1] + 0.1, Z[r.lv + 1] + 3.2, C.TIMBER, M.plank); const q = [cu + Math.cos(a + 6.2832 / n) * (rad - 0.1), cv + Math.sin(a + 6.2832 / n) * (rad - 0.1)]; m.quad([p[0], p[1], Z[r.lv + 1] + 3.0], [q[0], q[1], Z[r.lv + 1] + 3.0], [q[0], q[1], Z[r.lv + 1] + 3.3], [p[0], p[1], Z[r.lv + 1] + 3.3], C.TIMBER, M.plank); } } // 平台四周一圈栏杆（朝回廊那边开口）
        return; }
      towerCrown(m,r,z,o);
      return;
    }
    m.cyl(cu, cv, z, z + 1, rad + 0.6, rad + 0.6, C.STONE2, M.stone, 28, !up, o.snow ? '#eef4fa' : '#9a8e7e'); // 上面还有房间：不封口（楼上的地板就是顶，楼梯井那儿是空的）
    if (up) { const n = Math.round(rad * 4); for (let i = 0; i < n; i += 2) { const a = (i / n) * 6.2832, x = cu + Math.cos(a) * (rad + 0.3), y = cv + Math.sin(a) * (rad + 0.3); m.box(x - 0.4, y - 0.4, z + 1, x + 0.4, y + 0.4, z + 2, C.STONE, M.stone); } return; }
    if (r.roof === 'dome') { if (Pt.dome) Pt.dome(m, cu, cv, z + 1.2, rad - 0.4, 1, [[2.4, 0.4, 3, 0.6], [3.4, 0.55, 2.4, 0.5], [1.2, 0.7, 2, 0.45]]); m.cyl(cu, cv, z + 1 + (rad - 0.4) * 3.6, z + 4 + (rad - 0.4) * 3.6, 0.3, 0.12, C.GOLD, M.metal, 6); return; }
    if (r.roof === 'tank') {
      for (const [du, dv] of [[-2.6, -2.6], [2.6, -2.6], [-2.6, 2.6], [2.6, 2.6]]) m.box(cu + du - 0.25, cv + dv - 0.25, z + 1, cu + du + 0.25, cv + dv + 0.25, z + 6, C.IRON2, M.metal);
      m.ball(cu, cv, z + 12, 4.2, 9, o.snow ? '#e8eef6' : C.COP, M.metal, 8, 18, 0.03, 5); for (const zz of [7, 12, 17]) { const k = Math.sqrt(Math.max(0, 1 - ((zz - 12) / 9) ** 2)); m.cyl(cu, cv, z + zz, z + zz + 0.4, 4.2 * k + 0.08, 4.2 * k + 0.08, '#3a3448', M.metal, 16, false); }
      m.cyl(cu, cv, z + 20.6, z + 23, 0.5, 0.2, C.GOLD, M.metal, 8); m.box(cu + 3.9, cv - 0.4, z + 9, cu + 4.3, cv + 0.4, z + 14, C.GLASS, M.glass);
    }
  }

  // ---------- 甲板、船体、浮岩 ----------
  // 底舱：船肋、浮石核心、水管、杂物——让地下层不是一块空地
  function hold(m, o) {
    const z = Z[0], busy = (u, v, pad) => ROOMS.some((r) => r.lv === 0 && inRoom(r, u, v, -pad)) || PASS.some((p) => p.lv === 0 && u > p.r[0] - pad && u < p.r[2] + pad && v > p.r[1] - pad && v < p.r[3] + pad);
    // 木地板条
    for (let v = -6; v < 54; v += 2.2) { let u0 = null; for (let u = -8; u <= 56; u += 0.5) { const inn = inPoly(u, v, 0.8); if (inn && u0 == null) u0 = u; if ((!inn || u >= 56) && u0 != null) { m.box(u0, v, z + 0.02, u, v + 0.12, z + 0.06, '#3a3240', 0); u0 = null; } } }
    // 船肋：沿 u 一道道拱起的弧形木梁（遇到房间就断开）
    for (let u = -7; u < 56; u += 5) for (let v = -8; v < 56; v += 1) { if (!inPoly(u, v, 1) || busy(u, v, 0.8)) continue; const e = Math.abs(v - 24) / 23, h = 1.2 + e * e * 6; m.box(u - 0.35, v, z, u + 0.35, v + 1, z + h, v % 2 ? '#6a4a30' : '#5a3e28', M.plank); }
    // 纵梁
    for (const v of [14, 34]) for (let u = -8; u < 56; u += 1) if (inPoly(u, v, 1) && !busy(u, v, 0.6)) m.box(u, v - 0.3, z + 2.6, u + 1, v + 0.3, z + 3.2, '#4a3424', M.plank);
    // 浮石核心：整座浮岛浮着的原因，冷光从底舱里透出来
    const fu = 24, fv = 30;
    m.cyl(fu, fv, z, z + 0.8, 5, 5.4, '#3a3448', M.metal, 14);
    for (let i = 0; i < 9; i++) { const a = i * 0.7, r = i ? 1.4 + (i % 3) * 1.1 : 0, cu = fu + Math.cos(a) * r, cv = fv + Math.sin(a) * r, h = i ? 3 + (i % 4) * 1.6 : 9; m.cyl(cu, cv, z + 0.8, z + 0.8 + h * 1.2, 1.1 - (i ? 0.3 : 0), 0.05, i % 2 ? '#9fe8ff' : '#c8f4ff', M.glow, 5); }
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.4; m.box(fu + Math.cos(a) * 4.6 - 0.2, fv + Math.sin(a) * 4.6 - 0.2, z, fu + Math.cos(a) * 4.6 + 0.2, fv + Math.sin(a) * 4.6 + 0.2, z + 6, '#3a3448', M.metal); }
    m.cyl(fu, fv, z + 6, z + 6.4, 4.8, 4.8, C.COP, M.metal, 14, false);
    // 水管：水泵 → 储水池底 → 锅炉（铜管贴着地面走）
    const pipe = (pts, col) => { for (let i = 0; i + 1 < pts.length; i++) { const [a, b] = [pts[i], pts[i + 1]], u0 = Math.min(a[0], b[0]) - 0.3, u1 = Math.max(a[0], b[0]) + 0.3, v0 = Math.min(a[1], b[1]) - 0.3, v1 = Math.max(a[1], b[1]) + 0.3; m.box(u0, v0, z + 1.2, u1, v1, z + 1.8, col, M.metal); } for (const q of pts) m.box(q[0] - 0.45, q[1] - 0.45, z + 1.1, q[0] + 0.45, q[1] + 0.45, z + 1.9, '#3a3448', M.metal); };
    pipe([[36.6, 14.2], [36.6, 30.5]], C.COP);
    pipe([[30, 10.8], [21, 10.8]], '#8a9aa8');
    // 杂物：煤堆、木桶、箱子、挂灯
    /* 柴堆：柴房就在正上方，劈好的柴从地板上的活板口滑下来，堆在这儿，锅炉就近添 */
    for (let k = 0; k < 14; k++) { const row = Math.floor(k / 5), u = 3.2 + (k % 5) * 0.62 + (row % 2) * 0.3, zz = z + 0.32 + row * 0.56; m.box(u - 0.24, 21.34, zz - 0.24, u + 0.24, 21.4, zz + 0.24, '#d8aa70', M.plank); m.box(u - 0.28, 21.4, zz - 0.28, u + 0.28, 23.8, zz + 0.28, k % 3 ? '#7a5030' : '#8a5e3a', M.plank); }
    m.box(2.6, 20.8, z, 6.6, 21.1, z + 2.0, C.TIMBER, M.plank); m.box(2.6, 24.1, z, 6.6, 24.4, z + 2.0, C.TIMBER, M.plank);
    [[6, 31, 1], [8.4, 32, 0], [41, 22, 1], [43, 24.4, 0], [42, 32, 1], [15, 42, 0]].forEach(([u, v, k]) => { if (busy(u, v, 1)) return; k ? m.cyl(u, v, z, z + 2.6, 1, 1, '#7a5030', M.plank, 10) : m.box(u - 1.1, v - 1.1, z, u + 1.1, v + 1.1, z + 2.2, '#9a7048', M.plank); });
    [[18, 27], [31, 18], [8, 38], [41, 38]].forEach(([u, v]) => { m.cyl(u, v, z + 9, z + 14, 0.05, 0.05, '#3a3448', 0, 4); m.box(u - 0.35, v - 0.35, z + 8, u + 0.35, v + 0.35, z + 9, '#ffcf7a', M.glow); });
  }
  function deckAndHull(m, cut, o) {
    const pts = deckEdge(120), n = pts.length, snow = o.snow;
    // 船体顶面不再是一整片铺好的甲板：压低成一层长着苔藓的土和石头，各个房子、小院都是自己一块块立在上面的
    if (showLv(cut, 1)) {
      // 船体顶面：地下室的房间、去地下室的楼梯正上方要留洞（原来整块铺过去，地下室半腰多出一层板，楼梯也下不去）
      const holeAt = (u, v) => inLake(u, v, -0.6) || ROOMS.some((r) => r.lv === 0 && inRoom(r, u, v, -0.3)) || RAMPS.some((r) => (r.a === 0 || r.b === 0) && u > r.u0 - 0.3 && u < r.u1 + 0.3 && v > r.v0 - 0.3 && v < r.v1 + 0.3);
      const col = snow ? '#eef4fa' : '#6a7a4a', mt = snow ? M.snow : M.grass, K = 18;
      for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n], c0 = CEN, P = (x, y) => [c0[0] + (a[0] - c0[0]) * x + (b[0] - c0[0]) * y, c0[1] + (a[1] - c0[1]) * x + (b[1] - c0[1]) * y, HT];
        for (let x = 0; x < K; x++) for (let y = 0; y < K - x; y++) {
          const p0 = P(x / K, y / K), p1 = P((x + 1) / K, y / K), p2 = P(x / K, (y + 1) / K); if (!holeAt((p0[0] + p1[0] + p2[0]) / 3, (p0[1] + p1[1] + p2[1]) / 3)) m.tri(p0, p1, p2, col, mt);
          if (x + y + 1 < K) { const p3 = P((x + 1) / K, (y + 1) / K); if (!holeAt((p1[0] + p3[0] + p2[0]) / 3, (p1[1] + p3[1] + p2[1]) / 3)) m.tri(p1, p3, p2, col, mt); } } }
      for (let u = -9; u < 57; u += 3.1) for (let v = -9; v < 57; v += 3.1) { const k = H(u * 1.3, v); if (!inPoly(u, v, 0.8) || k > 0.5 || roomAt(u, v, 1) || MODS.some((q) => q.lv === 1 && inMod(q, u, v, -0.5))) continue; const z = HT; if (k < 0.18) m.blob(u, v, z, 0.7 + k * 2, 0.5 + k, ['#7a7268', '#8e8478', '#6a6460'][Math.floor(k * 30) % 3], M.stone, Math.floor(u * 7 + v), 4, 6); else if (k < 0.34) m.tuft(u, v, z, 1.2 + k * 2, 6, k < 0.26 ? '#5aa64e' : '#78b860', Math.floor(u * 3 + v)); else if (k < 0.42) m.foliage(u, v, z + 0.6, 0.8, 0.7, ['#4c8a40', '#5aa64e', '#6aa858'], 14, Math.floor(u + v * 5), 0.55); else m.box(u - 0.9, v - 0.9, z, u + 0.9, v + 0.9, z + 0.08, '#5a6a3a', M.grass); }
      // 每间一层的房子：底下垫一截石头地基，一直插到土里
      for (const r of ROOMS) { if (r.lv !== 1 || r.c) continue; inFrame(m, r.rot ? r : null, () => { const [a, b, c, d] = r.r; m.box(a + 0.2, b + 0.2, -3.4, c - 0.2, d - 0.2, -1, '#8a7e70', M.stone); for (const [u, v] of [[a + 0.6, b + 0.6], [c - 0.6, b + 0.6], [a + 0.6, d - 0.6], [c - 0.6, d - 0.6]]) m.box(u - 0.3, v - 0.3, HT - 6, u + 0.3, v + 0.3, -3.4, C.TIMBER, M.plank); for (let u = a + 0.6; u < c - 0.4; u += 1.9) for (const vv of [b + 0.18, d - 0.18]) m.box(u, vv - 0.06, HT + 0.4 + (u % 2) * 0.6, u + 1.5, vv + 0.06, HT + 1.6 + (u % 2) * 0.6, '#9e917c', M.stone); }); }
    }
    const ring = (k, z, jag) => pts.map(([u, v], i) => [CEN[0] + (u - CEN[0]) * k, CEN[1] + (v - CEN[1]) * k, z - (jag ? (Math.sin(i * 1.7) * 0.8 + Math.sin(i * 0.53) * 1.4) : 0)]);
    const top = ring(1, HT, true).map((q, i) => [q[0], q[1], Math.min(HT, q[2] + 1.6)]), bot = ring(0.97, -18);
    for (let i = 0; i < n; i++) { const j = (i + 1) % n, mu = (pts[i][0] + pts[j][0]) / 2 - CEN[0], mv = (pts[i][1] + pts[j][1]) / 2 - CEN[1], low = cut && cut.lv <= 0 && facing(cut, mu, mv), t0 = low ? -15 : HT;
      const k = Math.floor(i / 5) % 4, iron = k === 2, col = iron ? C.IRON : ['#7a6450', '#6e5a48', '#857060', '#7a6450'][k]; m.quad([top[i][0], top[i][1], low ? t0 : top[i][2]], [top[j][0], top[j][1], low ? t0 : top[j][2]], bot[j], bot[i], col, iron ? M.metal : M.stone);
      if (!low && !snow) m.quad([top[i][0], top[i][1], top[i][2]], [top[j][0], top[j][1], top[j][2]], [top[j][0] * 1.0 + (top[j][0] - CEN[0]) * 0.012, top[j][1] + (top[j][1] - CEN[1]) * 0.012, top[j][2] - 1.4], [top[i][0] + (top[i][0] - CEN[0]) * 0.012, top[i][1] + (top[i][1] - CEN[1]) * 0.012, top[i][2] - 1.4], '#5a8a40', M.grass); }
    if (!(cut && cut.lv <= 0)) {
      for (const zz of [-4, -10]) for (let i = 0; i < n; i += 2) { const [u, v] = pts[i]; m.box(u - 0.1, v - 0.1, zz, u + 0.1, v + 0.1, zz + 0.3, '#e0b070', M.metal); }
      for (let i = 4; i < n; i += 11) { const [u, v] = pts[i], d = Math.hypot(u - CEN[0], v - CEN[1]); m.disc(u + (u - CEN[0]) / d * 0.08, v + (v - CEN[1]) / d * 0.08, -8, 0.8, Math.abs(u - CEN[0]) / d > Math.abs(v - CEN[1]) / d ? 'u' : 'v', i % 2 ? '#ffe9a8' : '#3a3448', i % 2 ? M.glow : M.metal, 10); }
    }
    if (cut && cut.lv === 0) { const inner = ring(0.965, -16); for (let i = 0; i < n; i++) m.tri([CEN[0], CEN[1], -16], inner[i], inner[(i + 1) % n], '#4a4450', M.metal); }
    if (cut && cut.lv === 0) hold(m, o);
    const RINGS = [[0.9, -21], [0.76, -25], [0.56, -29], [0.34, -33], [0.14, -36.5]];
    let prev = bot;
    RINGS.forEach(([k, z], ri) => { const rg = ring(k, z, true); for (let i = 0; i < n; i++) { const j = (i + 1) % n; m.quad(prev[i], prev[j], rg[j], rg[i], ['#7a7268', '#8e8478', '#6a6460'][(i + ri) % 3], M.stone); } prev = rg; });
    for (let i = 0; i < n; i++) m.tri(prev[i], prev[(i + 1) % n], [CEN[0], CEN[1], -39], '#6a6460', M.stone);
    for (let i = 0; i < 10; i++) { const a = i * 0.63 + 0.3, rr = 18 - (i % 3) * 3, z = -22 - (i % 4) * 3; m.box(CEN[0] + Math.cos(a) * rr - 0.25, CEN[1] + Math.sin(a) * rr - 0.25, z, CEN[0] + Math.cos(a) * rr + 0.25, CEN[1] + Math.sin(a) * rr + 0.25, z + 2.4, '#9fe8ff', M.glow); }
  }

  // ---------- 甲板上的东西 ----------
  // ---------- 各个小模块：每块自己一块台子、自己的托架 ----------
  // 木板从同一组斜切端点生成。四边收口到托梁底面，拐角处不穿插。
  function boardSkin(m, corners, thickness) {
    const side=(p,h)=>[...p,h];
    for(let i=0;i<4;i++){
      const a=corners[i],b=corners[(i+1)%4];
      m.quad(side(a,-thickness),side(b,-thickness),side(b,0),side(a,0),HOME.dark,M.plank);
    }
    m.quad(...corners.map(p=>side(p,0)),'#755340',M.plank);
    m.quad(...corners.slice().reverse().map(p=>side(p,-thickness)),HOME.dark,M.plank);
  }
  function patioFloor(m,q,o) {
    const [u,v]=ctr(q), [a,b,c,d]=q.r, low=patioEdge(q,b), high=patioEdge(q,d);
    boardSkin(m,[[low[0],b],[low[1],b],[high[1],d],[high[0],d]],.691);
    const mat=o.snow?M.snow:M.plank;
    const board=(y,j,h)=>{
      const x=patioEdge(q,y)[j];
      return [x,y,h];
    };
    for(let k=0;k<12;k++){
      const y=b+k*.6+.005, Y=y+.59, col=o.snow?'#e5e8eb':['#c59974','#c3966f','#b98e69','#b38563','#c0926b'][k%5];
      const plank=(s,t,h,H,color)=>m.quad(board(s,0,h),board(s,1,h),board(t,1,H),board(t,0,H),color,mat);
      plank(y,y+.022,.009,.084,shade(col,.862));
      plank(y+.022,Y-.022,.084,.084,col);
      plank(Y-.022,Y,.084,.009,shade(col,.926));
    }
    const edge=(x,X,y,z)=>beam(m,[x,y,z],[X,y,z],.086,.032,HOME.wood);
    edge(low[0],low[1],b+.086,.094);
    edge(high[0],high[1],d-.086,.094);
    // 两个圆屋的门洞与斜切木台相接。沿真实扇段向内伸入门槛，内高归零。
    const room=q.read?RM.dining:RM.kitchen,n=RSEG(room);
    const join=i=>{
      const a=2*Math.PI*i/n, r=room.c[2]-.047;
      return toL(q,room.c[0]+Math.cos(a)*r,room.c[1]+Math.sin(a)*r);
    };
    for(let i=0;i<n;i++){
      if(!ringGap(room,i))continue;
      const [x,y]=join(i),[X,Y]=join(i+1);
      if(Math.max(y,Y)>d+1.48)continue;
      m.quad([x,d-.031,.124],[X,d-.031,.124],[X,Y,.026],[x,y,.026],q.read?'#a37858':'#aa967d',q.read?M.plank:M.stone);
      for(const [a,b] of [[x,y],[X,Y]])m.quad([a,d,-.5],[a,b,-.5],[a,b,.026],[a,d,.124],HOME.wood,M.plank);
      beam(m,[x,d+.017,.141],[X,d+.017,.141],.043,.029,HOME.copper,M.metal);
    }
    if(q.read)beam(m,[low[1],b,.088],[high[1],d,.088],.114,.034,HOME.honey);
    else beam(m,[c,b,.088],[c,d,.088],.093,.034,HOME.honey);
    // 护绳绕过拐角，给靠树一侧的两道门和码头方向留空。
    boardRail(m,low[0]+.106,b+.131,low[1]-.106,b+.131,3.22);
    if(q.read)boardRail(m,a+.106,b+.353,a+.106,d-1.093,3.22);
    else boardRail(m,c-.106,b+.353,c-.106,b+2.824,3.22);
    for(const x of [low[0]+.6,u,low[1]-.6]){
      m.cyl(x,b+.53,dockBase(q,x,b+.53,-3.86),-.55,.231,.278,HOME.dark,M.plank,7);
      beam(m,[x,b+.53,-1.172],[x,b+1.53,-.654],.116,.182,HOME.wood);
    }
  }
  // 同一组腿与扶手分别托起花廊、露台和屋顶的三张长椅。
  function gardenBench(m,seat,X,Y,z,roof=false) {
    const {w,id,read}=seat, dir=roof?-1:1;
    const p=(x,y,h)=>[X+x,Y+dir*y,z+h];
    const box=(a,b,c,d,l,h,col,mat=M.plank)=>{
      m.box(X+a,Y+Math.min(b*dir,d*dir),z+l,X+c,Y+Math.max(b*dir,d*dir),z+h,col,mat);
    };
    m.pk(id);
    for(const side of [-1,1]){
      const x=(w-.141)*side;
      for(const t of [-1,1]){
        const y=t*.568;
        m.cyl(X+x,Y+y,z,z+.319,.118,.104,HOME.oxide,M.metal,6);
        box(x-.093,y-.093,x+.093,y+.093,.306,t===1?4.661:3.238,HOME.dark);
        box(x-.096,y-.096,x+.096,y+.096,1.55,1.694,HOME.copper,M.metal);
      }
      box(x-.127,-.706,x+.127,.633,3.067,3.289,HOME.honey);
    }
    box(-w,-.654,w,.669,1.694,1.986,HOME.wood);
    box(-w+.054,-.685,w-.054,-.629,1.895,2.049,HOME.honey);
    const col=read?'#6f9187':roof?'#b97155':'#67858e';
    upholstered(m,p,-w+.23,-.724,w-.23,.501,1.978,2.417,col);
    for(let i=0;i<=10;i++){
      const x=(i-5)*(w-.375)*.193;
      const h=4.422+.447*(1-Math.pow(x/w,2));
      box(x-.096,.488,x+.096,.611,1.971,h,i%2?HOME.wood:HOME.honey);
    }
    for(let k=0;k<8;k++){
      const top=t=>p(t*w,.533,4.946-t*t*.436);
      beam(m,top(k*.25-1),top(k*.25-.75),.112,.155,HOME.dark);
    }
    if(read||roof){
      upholstered(m,p,-w+.26,.232,w-.26,.49,2.397,4.371,col);
      for(const x of [-.933,0,.933])for(const h of [2.91,3.819])m.ball(...p(x,.233,h),.038,.071,HOME.honey,M.flat,3,5);
    }
    // 细叶扣箍住靠背最上面一根弧木。花廊留一本书横搁在扶手上。
    leafClasp(m,(x,h,d)=>p(x,.417-d,h),0,4.887,.135,.259,.013,.082,HOME.edge);
    if(read){
      const x=w-.172;
      box(x-.279,-.559,x+.279,.203,3.289,3.329,HOME.clay);
      box(x-.254,-.538,x+.26,.182,3.329,3.458,'#edd9af',M.flat);
      box(x-.279,-.559,x+.279,.203,3.458,3.498,HOME.clay);
      box(x-.278,-.567,x-.235,.214,3.292,3.497,'#894b36');
      for(const y of [-.414,.079])box(x-.281,y,x+.277,y+.021,3.496,3.505,HOME.honey);
      leafClasp(m,(a,h,d)=>p(a,h,3.506+d),x,-.156,.063,.139,.005,.068,HOME.edge);
      box(x-.043,-.609,x+.043,-.525,3.366,3.392,HOME.oxide,M.cloth);
      box(x-.043,-.612,x+.043,-.597,3.02,3.389,HOME.oxide,M.cloth);
    }
    m.pk(0);
  }
  // 一根主藤沿檐口攀缘，下垂的花序从叶腋分叉。雪季只留枝条与积雪。
  function blossomTrail(m,o,path,n,seed){
    const colors=o.season==='autumn'?['#c06e46','#dd9e46','#9f8852']:['#6f915f','#8ba765','#81a66c','#719466'];
    const bloom=o.season==='spring'?['#e9acaf','#f5daca','#f1bdb1']:['#b39dc7','#d5c1e5','#f1dbea'];
    let a=path(0);
    for(let k=1;k<=n;k++){
      const t=k/n,b=path(t), ang=H(seed,k)*6.28;
      m.stem(a,b,.056-t*.025,.061-t*.026,'#876c42',M.bark,5);
      if(o.snow){
        if(k%2)m.stem([a[0],a[1],a[2]+.075],[b[0],b[1],b[2]+.075],.079,.046,'#eef0f2',M.snow,4);
      } else {
        for(let j=0;j<2;j++)m.leaf(b,ang+j*2.773,.66-j*.96,.411+H(k+seed,j)*.301,colors[(j+k)%colors.length],.24);
        if((k+seed)%3===0&&o.season!=='autumn'){
          const l=1.297+.818*H(seed,k+91), point=(f,r=0,theta=0)=>[b[0]+.16*f+r*Math.cos(theta),b[1]+.097*f+r*Math.sin(theta),b[2]-f*l];
          m.stem(b,point(.951),.032,.016,'#668551',M.flat,4);
          for(let j=0;j<9;j++){
            const f=(j+1)/10,r=.235-f*.138,w=r*.804,theta=j*2.38;
            const c=bloom[Math.min(2,Math.floor(j/3))];
            const left=point(f,r,theta-.742),right=point(f,r,theta+.742),tip=point(f+w,r*1.28,theta+.373);
            m.quad(point(f-.111),left,tip,point(f+.093),c,M.flat);
            m.tri(left,right,tip,shade(c,1.055),M.flat);
            m.quad(point(f-.111),right,tip,point(f+.093),shade(c,.851),M.flat);
          }
        }
      }
      a=b;
    }
  }
  function shadedBower(m,u,v,o) {
    const [l,front]=bowerPosts[0], [r,back]=bowerPosts[3];
    const p=(x,y,h)=>[u+x,v+y,h];
    for(const [x,y] of bowerPosts){
      m.cyl(u+x,v+y,.048,9.883,.177,.156,HOME.wood,M.plank,9);
      for(const h of [.081,8.947]){
        m.cyl(u+x,v+y,h,h+.597,.222,.208,HOME.oxide,M.metal,8);
        m.cyl(u+x,v+y,h+.558,h+.698,.219,.212,HOME.copper,M.metal,8);
      }
      const S=x===l?1:-1,T=y===front?1:-1;
      for(const [a,b] of [[S,0],[0,T]]){
        beam(m,p(x,y,8.285),p(x+1.014*a,y+1.014*b,b?11.072:9.83),.091,.184,HOME.wood);
      }
      if(y===front)blossomTrail(m,o,t=>p(x+Math.sin(t*13)*.238,y+Math.cos(t*13)*.241,9.917*t),11,S+3);
    }
    // 檐梁上弯成弓形，保留通往厨房的视线。廊下有意留空，不垂到人物头顶。
    for(const y of [front,back]){
      beam(m,p(l-.34,y,9.758),p(r+.34,y,9.758),.179,.233,HOME.dark);
      beam(m,p(l-.37,y,9.964),p(r+.37,y,9.964),.218,.058,HOME.honey);
    }
    const crown=(x,t,extra=0)=>p(x,front+(back-front)*t,10+1.725*4*t*(1-t)+extra);
    for(let i=0;i<=5;i++){
      const x=l+(r-l)*i/5, edge=i===0||i===5;
      for(let k=0;k<8;k++)beam(m,crown(x,k/8),crown(x,(k+1)/8),edge?.128:.073,edge?.161:.109,edge?HOME.green:HOME.wood);
      if(edge)blossomTrail(m,o,t=>crown(x,t,.167),10,5+i);
      if(i===5)continue;
      const X=l+(r-l)*(i+1)/5;
      for(let j=0;j<8;j++){
        const f=j/8,g=(j+1)/8;
        if(!o.snow&&(i===0||i===4)&&j!==3&&j!==4)continue;
        const c=o.snow?'#eef1f5':i%2?'#d7c697':'#f2e5c6';
        m.quad(crown(x,f,.022),crown(X,f,.022),crown(X,g,.022),crown(x,g,.022),c,o.snow?M.snow:M.cloth);
      }
    }
    beam(m,crown(l-.226,.5,.156),crown(r+.226,.5,.156),.112,.112,HOME.honey);
    for(const y of [front,back]){
      const f=y===front?-1:1;
      blossomTrail(m,o,t=>p(l-.24+(r-l+.48)*t,y+f*(.218+.104*Math.sin(t*23)),10.109+.254*Math.cos(t*14)),17,f+6);
    }
  }
  // 指北星嵌进露台木板，铜色指针在世界坐标中指向北方。
  function deckCompass(m,u,v,q) {
    const pt=(a,r,z=.113)=>[u+r*Math.cos(a),v+r*Math.sin(a),z], north=-Math.PI/2-q.rot;
    for(let i=0;i<36;i++){
      const a=north+Math.PI*i/18,b=north+Math.PI*(i+1)/18;
      for(const [out,inR,c] of [[1.788,1.702,HOME.honey],[1.689,1.506,HOME.oxide],[1.514,1.472,HOME.edge]]){
        m.quad(pt(a,out),pt(b,out),pt(b,inR),pt(a,inR),c,M.metal);
      }
      m.tri(pt(a-.016,1.697,.122),pt(a+.016,1.697,.122),pt(a,i%3===0?1.516:1.595,.122),HOME.edge,M.metal);
    }
    for(let i=0;i<8;i++){
      const a=north+i*Math.PI/4,base=pt(a,.147),tip=pt(a,i%2?.812:1.378);
      m.tri(base,pt(a-.436,.496),tip,i===0?HOME.clay:HOME.oxide,M.metal);
      m.tri(base,pt(a+.436,.496),tip,i===0?'#e69266':HOME.ivory,M.metal);
    }
    m.cyl(u,v,.094,.128,.254,.235,HOME.copper,M.metal,10);
    m.cyl(u,v,.126,.142,.145,.131,HOME.oxide,M.metal,10);
  }
  function lookout(m,u,v,q,o) {
    if(!o.snow)deckCompass(m,u+1.267,v-.464,q);
    // 风标立在栈桥转角，帆叶沿绳栏伸向天空，布带随风。
    const x=q.r[2]-.106,y=q.r[1]+.329;
    m.cyl(x,y,.053,8.282,.103,.082,HOME.dark,M.plank,8);
    for(const z of [1.16,5.768,7.391])m.cyl(x,y,z,z+.153,.157,.138,HOME.copper,M.metal,7);
    m.cyl(x,y,8.16,8.561,.126,.016,HOME.oxide,M.metal,7);
    const sw=m.sway;
    // 整幅布带共享摆幅，相邻布片和刺绣的接边在风中也不分离。
    const band=(s,d)=>[x-1.854*s,y+.175*Math.sin(s*5.317),7.371-.369*s-.156*Math.sin(s*4.179)-d];
    m.sway=.248;
    for(let k=0;k<12;k++){
      const a=k/12,b=(k+1)/12;
      for(const [f,g,c] of [[0,.132,HOME.ivory],[.132,1.269,HOME.clay],[1.269,1.397,HOME.ivory]]){
        m.quad(band(a,f),band(b,f),band(b,g),band(a,g),c,M.cloth);
      }
      if(k>1&&k<9)for(const s of [-1,1]){
        const edge=(t,dir)=>{
          const f=(12*t-2)/7, d=.362+.727*f+dir*.287*Math.sin(f*Math.PI);
          const P=band(t,d);
          P[1]+=.012*s;
          return P;
        };
        const p=edge(a,-1),q=edge(b,-1),r=edge(b,1),t=edge(a,1);
        if(k>2)m.tri(p,r,t,HOME.ivory,M.cloth);
        if(k<8)m.tri(p,q,r,HOME.ivory,M.cloth);
      }
    }
    m.sway=sw;
    // 伸出栏杆的窄槽不占据步道，近看可以看到托架。
    for(const along of [-5.793,4.168]){
      const X=u+along, Y=q.r[1]-.181;
      for(const s of [-1,1]){
        const t=X+.883*s;
        beam(m,[t,Y+.275,1.224],[t,Y-.169,2.296],.058,.112,HOME.oxide,M.metal);
      }
      m.box(X-1.183,Y-.251,2.213,X+1.183,Y+.236,2.889,HOME.green,M.plank);
      m.box(X-1.216,Y-.276,2.817,X+1.216,Y+.259,2.973,HOME.honey,M.plank);
      m.box(X-1.117,Y-.212,2.967,X+1.117,Y+.208,3.018,o.snow?'#edf1f2':'#674434',o.snow?M.snow:M.soil);
      if(!o.snow)for(let k=0;k<5;k++){
        const a=X+(k-2)*.419, z=3.315+.435*H(k,along);
        m.stem([a,Y,2.991],[a,Y,z],.029,.017,'#4c774f',M.flat,4);
        for(let j=0;j<2;j++)m.leaf([a,Y,3.087],k+j*2.14,.761,.318,'#689152',.26);
        for(let j=0;j<5;j++){
          const a0=j*1.257;
          m.tri([a,Y,z],[a+.168*Math.cos(a0),Y+.158*Math.sin(a0),z+.102],
            [a+.144*Math.cos(a0+.981),Y+.153*Math.sin(a0+.981),z+.206],k%2?'#eca78d':'#fff0ca',M.flat);
        }
      }
    }
  }
  function patioGarden(m,q,o){
    const [u,v]=ctr(q), seat=deckSeat.find(s=>s.room===q.id);
    gardenBench(m,seat,u+seat.x,v+seat.y,.081);
    if(q.read)shadedBower(m,u,v,o);
    else lookout(m,u,v,q,o);
  }
  function watchBirds(m,o){
    const z=Z[2], {u,v}=NEST;
    gardenBench(m,roofSeat,roofSeat.x,roofSeat.y,z,true);
    // 缠在原木杈上的野鸟巢。巢壁分三层编进短树枝，空出的中间供雏鸟藏身。
    m.pk(PK.nest);
    const p=(x,y,h)=>[u+x,v+y,z+h];
    m.stem(p(-.292,.085,0),p(-.429,-.047,1.277),.378,.254,'#73513a',M.bark,9);
    m.stem(p(-.429,-.047,1.172),p(.094,.081,2.842),.293,.198,'#856244',M.bark,9);
    for(const [x,y,h] of [[-.754,-.467,2.95],[-.648,.787,3.269],[.661,.389,2.837],[.631,-.411,2.756]]){
      m.stem(p(-.307,.001,1.664),p(x,y,h),.14,.052,'#926045',M.bark,6);
      if(!o.snow)m.leaf(p(x,y,h),Math.atan2(y,x),.616,.308,'#718752',.26);
    }
    const rad=(i,r,h)=>p(Math.cos(i)*r,Math.sin(i)*r,h);
    for(let k=0;k<14;k++){
      const a=k*Math.PI/7,b=(k+1)*Math.PI/7;
      const ring=(ang,r,h)=>rad(ang,r+.021*Math.sin(3*ang),h+.052*Math.sin(5*ang));
      m.quad(ring(a,.379,2.537),ring(b,.379,2.537),ring(b,.926,3.272),ring(a,.926,3.272),'#876045',M.bark);
      m.quad(ring(a,.926,3.272),ring(b,.926,3.272),ring(b,.671,3.214),ring(a,.671,3.214),'#c59863',M.bark);
      m.tri(ring(a,.671,3.214),ring(b,.671,3.214),p(0,0,2.991),'#795237',M.bark);
      for(let j=0;j<3;j++){
        const h=2.861+j*.184, r=.673+.133*j;
        m.stem(ring(a-.065,r,h),ring(b+.104,r+.049,h+.047+.058*H(k,j)),.047,.019,
          ['#cc965d','#946348','#a77850','#dfb579'][(k+j)%4],M.bark,4);
      }
      if(k%3===0)m.leaf(ring(a,.868,3.226),a+.786,-.289,.212,'#e6cf9c',.09);
    }
    // 头顶、浅色喉斑、短翅与翘起的小嘴。两只朝向不同，都朝可停留的台面看。
    for(const side of [-1,1]){
      const angle=side<0?-.469:-1.024,c=Math.cos(angle),s=Math.sin(angle),h=side<0?3.472:3.643;
      const b=(x,y,d)=>p(.301*side+x*c-y*s,.208*side+x*s+y*c,h+1.555*d);
      m.ball(...b(-.026,0,-.179),.314,.639,'#906a48',M.flat,5,8);
      m.ball(...b(.078,0,.244),.297,.561,'#ad8051',M.flat,5,9);
      m.ball(...b(.18,0,.031),.205,.491,'#efd39d',M.flat,4,7);
      for(const d of [-1,1]){
        m.ball(...b(.295,d*.166,.298),.052,.103,'#372d31',M.flat,3,6);
        m.ball(...b(.316,d*.181,.326),.022,.034,'#fff8db',M.flat,3,5);
        m.leaf(b(-.113,d*.259,-.079),angle+Math.PI,-.816,.237,'#765646',0);
      }
      m.stem(b(.32,0,.187),b(.536,0,.311),.105,.016,'#e8a24d',M.flat,5);
      m.stem(b(.327,0,.165),b(.507,0,.168),.066,.013,'#c77743',M.flat,5);
    }
    m.pk(0);
  }
  // 栈道边缘的一条退台、两面倒角。板缝由横板本身形成，码头端头止于石门槛。
  function boardedWalk(m,q,o,th) {
    const dock=q.id==='dock',cross=q.id==='walk1';
    const [a,b,c,d]=q.r,z=Z[q.lv];
    boardSkin(m,q.poly,th);
    const lo=cross?b:a, hi=cross?d:c;
    const start=dock?46.31:cross?MD.dock.r[2]:b, end=cross?MD.walk2.r[0]:d;
    const steps=Math.ceil((end-start)/.67), pitch=(end-start)/steps;
    const point=(x,y,h)=>cross?[y,x,z+h]:[x,q.id==='walk2'?y+(walkJoinY(x)-b)*(d-y)/(d-b):y,z+h];
    const panel=(x,X,y,Y,h,H,c,mt)=>m.quad(point(x,y,h),point(X,y,h),point(X,Y,H),point(x,Y,H),c,mt);
    const col=['#ad8059','#bf9269','#b28660','#b98a62','#b68c67'];
    for(let k=0;k<steps;k++){
      const y=start+pitch*k+.006,Y=y+pitch-.012;
      const wood=col[(k*3+q.id.length)%5], c=o.snow?shade('#e5e8eb',.967+H(k,19)*.033):wood;
      const mat=o.snow?M.snow:M.plank;
      const x=lo+.112,X=hi-.112;
      panel(x,X,y,y+.021,.021,.081,shade(c,.85),mat);
      panel(x,X,y+.021,Y-.021,.081,.081,c,mat);
      panel(x,X,Y-.021,Y,.081,.021,shade(c,.89),mat);
      if(k%2===0&&!o.snow) for(const u of [x+.19,X-.19]){
        const [px,py,pz]=point(u,(y+Y)/2,.091);
        const pin=t=>[px+Math.cos(t)*.036,py+Math.sin(t)*.036,pz];
        for(let j=0;j<6;j++)m.tri([px,py,pz],pin(j*Math.PI/3),pin((j+1)*Math.PI/3),'#604536',M.metal);
      }
    }
    for(const x of [lo+.05,hi-.05]){
      panel(x-.05,x+.05,start,end,.091,.091,HOME.wood,M.plank);
      panel(x-.017,x+.017,start,end,.097,.097,HOME.copper,M.metal);
    }
  }
  function boardRail(m,x,y,X,Y,h) {
    const n=Math.max(1,Math.round(Math.hypot(X-x,Y-y)/1.6));
    const p=(t,d)=>[x+(X-x)*t,y+(Y-y)*t,d];
    beam(m,p(0,h-.17),p(1,h-.17),.096,.195,HOME.dark);
    beam(m,p(0,h+.015),p(1,h+.015),.106,.076,HOME.honey);
    for(let i=0;i<=n;i++){
      const [a,b]=p(i/n,0);
      const edge=i===0||i===n, r=edge ? .114 : .084;
      m.box(a-r,b-r,0,a+r,b+r,h-.025,HOME.wood,M.plank);
      if(edge) {
        m.cyl(a,b,h-.16,h+.13,.156,.156,HOME.oxide,M.metal,7);
        m.cyl(a,b,h+.13,h+.318,.155,.056,HOME.copper,M.metal,7);
        m.cyl(a,b,.07,.49,.15,.129,HOME.oxide,M.metal,7);
      }
      if(i===n) continue;
      // 麻绳绕柱后下垂，中部不穿过横梁。
      const rope=t=>p((i+t)/n,h-1.08-.34*4*t*(1-t));
      for(let k=0;k<4;k++)m.stem(rope(k/4),rope((k+1)/4),.034,.034,'#b49b6b',M.cloth,4);
    }
  }
  // 灯罩、灯骨留在静态网格。切换时只有里面的蜜蜡灯芯重建。
  function lantern(m,u,v,z,r,h){
    const collar=(y0,y1,b,t,col,cap=false)=>m.cyl(u,v,z+y0,z+y1,r*b,r*t,col,M.metal,6,cap);
    collar(-h-.313,-h-.09,.26,1.08,HOME.oxide);
    collar(-h-.09,-h+.04,1.08,1.08,HOME.copper,true);
    collar(h-.04,h+.06,1.21,1.24,HOME.edge,true);
    collar(h+.06,h+.24,1.24,.73,HOME.oxide);
    collar(h+.24,h+.43,.73,.25,HOME.green);
    collar(h+.42,h+.52,.25,.25,HOME.copper,true);
    for(let j=0;j<6;j++){
      const a=j*Math.PI/3,c=r*Math.cos(a),s=r*Math.sin(a);
      m.stem([u+c*.96,v+s*.96,z-h],[u+c*1.115,v+s*1.115,z+h],.018,.023,HOME.dark,M.metal,4);
    }
  }
  function lampPost(m,u,v,i){
    m.pk(PK.lamp+i);
    if(i<2){
      beam(m,[u,v-.25,5.99],[u,v+.5,5.99],.053,.082,HOME.oxide,M.metal);
      m.stem([u,v-.16,6.53],[u,v+.38,6],.037,.047,HOME.copper,M.metal,5);
    } else {
      m.cyl(u,v,0,6.04,.112,.087,HOME.dark,M.metal,7);
      m.cyl(u,v,0,.66,.241,.162,HOME.oxide,M.metal,7);
      m.cyl(u,v,.63,.82,.164,.162,HOME.copper,M.metal,7);
      beam(m,[u,v,6],[u,v+.5,6],.052,.066,HOME.oxide,M.metal);
      m.stem([u,v,5.43],[u,v+.4,6],.043,.032,HOME.copper,M.metal,5);
    }
    lantern(m,u,v+.5,5.1,.244,.41);
    m.pk(0);
  }
  // 岛内的短承台只托住木板，避免长桩伸入古城穹顶。
  function dockBase(q,x,y,bottom){
    const [u,v]=toW(mFrame(q),x,y);
    return CITY?.inBasin(u,v,0)?-1.05:bottom;
  }
  function modules(m, cut, o) {
    const Pt=P2();
    for (const q of MODS) { if (!showLv(cut, q.lv)) continue; const z = Z[q.lv];
      inFrame(m, mFrame(q), () => {
        const [a, b, c, d] = q.r;
        if (q.kind === 'dock') { // 码头：木板铺面，桩子插进水里 / 岩顶，两边栏杆（钓鱼的地方东边断开），西边一道石阶下水
          boardedWalk(m,q,o,.6);
          for (let v = b + 1; v < d; v += 2.6) for (const u of [a + 0.25, c - 0.25]) m.cyl(u, v, dockBase(q,u,v,-14), z - 0.6, 0.28, 0.28, '#5a4030', M.plank, 8);
          boardRail(m,a+.12,46.31,a+.12,46.95,3.07);
          boardRail(m,c-.12,46.31,c-.12,48.02,3.07);
          boardRail(m,a+.12,50.17,a+.12,56.22,3.07);
          boardRail(m,c-.12,51.02,c-.12,56.22,3.07);
          m.box(a-1.2,47.2,z-.72,a,49.6,z-.18,'#bdb39d',M.stone);
        }
        if (q.kind === 'walk') { boardedWalk(m,q,o,.5);
          for (let u = a + 0.6; u < c; u += 2.4) for (const v of [(q.id==='walk2'?walkJoinY(u):b)+.31,d-.31]) m.cyl(u, v, dockBase(q,u,v,-8), z - 0.5, 0.22, 0.22, '#5a4030', M.plank, 7);
          for(const side of q.rails || []){
            if(side==='v1') boardRail(m,a,d-.12,MD.walk2.r[2]-.12,d-.12,2.69);
            if(side==='u1') boardRail(m,c-.12,q.railFrom||b,c-.12,d-.27,2.69);
          }
        }
        if(q.kind==='patio'){
          patioFloor(m,q,o);
          patioGarden(m,q,o);
        }
        if (q.kind === 'pool' && !CITY) lakeScene(m, q, o);
      });
    }
    // 小院上的东西（世界坐标）
    if (showLv(cut, 1)) {
      landingPost(m);
      LAMPS.forEach(([u,v],i)=>lampPost(m,u,v,i));
      if (Pt.deco) (o.deco || []).forEach((id, i) => { if (id && SLOTS[i]) Pt.deco(m, id, SLOTS[i][0], SLOTS[i][1], 0, PK.deco + i); });
    }
    // 露天楼梯：一段一段，带扶手和立柱
    for (const S of RAMPS) { if (!S.out || !(showLv(cut, S.a) && showLv(cut, S.b))) continue; const za = Z[S.a], zb = Z[S.b], ax = S.axis, [b0, b1] = ax === 'u' ? [S.v0, S.v1] : [S.u0, S.u1];
      m.stairs(S.lo, S.hi, b0, b1, za, zb, ax, '#8a7a6a', 14, true);
      const P3 = (a, b, z) => (ax === 'u' ? [a, b, z] : [b, a, z]);
      for (const b of [b0 - 0.1, b1 + 0.1]) m.quad(P3(S.lo, b, za + 2.6), P3(S.hi, b, zb + 2.6), P3(S.hi, b, zb + 2.3), P3(S.lo, b, za + 2.3), C.TIMBER, M.plank);
      for (let k = 0; k <= 4; k++) { const a = S.lo + (S.hi - S.lo) * k / 4, zz = za + (zb - za) * k / 4; for (const b of [b0 - 0.1, b1 + 0.1]) { const [u, v] = ax === 'u' ? [a, b] : [b, a]; m.box(u - 0.1, v - 0.1, Math.min(za, zb) - 1 + (k ? 0 : 1), u + 0.1, v + 0.1, zz + 2.6, C.TIMBER, M.plank); } } }
    if (showLv(cut, 1)) {
    }
  }
  // ---------- 屋里 ----------
  /* 屋里的陈设：每间圆屋子按自己的方向画（f 往外 = 背对大树的那面墙，s 往右），位置和 FIX 的占地一一对上 */
  // 固定家具也沿房间的局部坐标摆放。用圆角断面衔接面料与座框，保留原来占地。
  function upholstered(m,P,a,b,c,d,lo,hi,color,mat=M.cloth,round=.147) {
    const R=Math.min(round,(c-a)*.444,(d-b)*.444), H=hi-lo;
    const center=[(a+c)/2,(b+d)/2];
    const corner=[[c-R,d-R],[a+R,d-R],[a+R,b+R],[c-R,b+R]];
    const ring=(f,t)=>Array.from({length:16},(_,k)=>{
      const i=Math.floor(k/4), angle=(i+k%4/3)*Math.PI/2;
      return P(corner[i][0]+Math.cos(angle)*R*f,corner[i][1]+Math.sin(angle)*R*f,lo+t*H);
    });
    const edges=[ring(.69,0),ring(1,.221),ring(1,.73),ring(.71,.962)];
    for(let i=0;i<16;i++) {
      const j=(i+1)%16;
      for(let k=0;k<3;k++) {
        const low=edges[k],high=edges[k+1];
        m.quad(low[i],low[j],high[j],high[i],k===0?shade(color,.86):color,mat);
      }
      m.tri(edges[3][i],edges[3][j],P(...center,hi),color,mat);
      m.tri(edges[0][j],edges[0][i],P(...center,lo),shade(color,.85),mat);
    }
  }
  // 中央吊灯的灯骨和灯罩由同一条折线构成。室内开关只更新透光的罩面。
  const lampProfile=[[.22,.03],[.7,.26],[1,.68],[.79,1.02],[.27,1.37]];
  const lampSpec={hall:[.85,HOME.green],living:[.61,'#7a9687'],library:[.65,'#566d78'],
    bedroom:[.58,'#ab7664'],bath:[.53,'#769b93'],kitchen:[.52,'#805436'],dining:[.76,HOME.green]};
  const lampBase=r=>Z[r.lv]+roomH(r)-(r.id==='living' ? 1.18 : roomH(r)>12 ? 3.79 : 2.37);
  const lampSource=r=>lampSpec[r.id] ? lampBase(r)+(r.id==='living' ? .193 : .338) :
    r.glass?undefined:Z[r.lv]+roomH(r)-(r.hut?.574:.813);
  // 低矮的凸窗间用梁托吸顶灯。其余工作间沿用现有椽座，留足站立与转身的净高。
  function ceilingDisc(m,r,lit){
    if(r.glass)return;
    const [x,y]=r.c||ctr(r),height=lampSource(r),radius=r.hut?.337:.407;
    if(lit==null){
      if(r.hut)inFrame(m,r,()=>{
        const top=Z[r.lv]+roomH(r);
        m.box(x-.124,r.r[1]+.181,top-.179,x+.124,r.r[3]-.181,top-.021,HOME.dark,M.plank);
      });
      m.cyl(x,y,height+.089,height+(r.hut?.46:.261),radius*.74,radius*.559,HOME.oxide,M.metal,7);
      m.cyl(x,y,height+.062,height+.179,radius,radius*.895,HOME.copper,M.metal,7,false);
      return;
    }
    const point=i=>[x+Math.cos(i*Math.PI/4)*radius,y+Math.sin(i*Math.PI/4)*radius,height+.064];
    for(let i=0;i<8;i++)m.tri([x,y,height-.117],point(i),point(i+1),lit?HOME.lamp:'#d4b692',lit?M.glow:M.flat);
  }
  function homeLamp(m,r,lit) {
    if(!lampSpec[r.id])return ceilingDisc(m,r,lit);
    // 起居室中间可以迈上坐垫，缩短吊杆和罩面，把净高留给站在软垫上的人。
    const flush=r.id==='living',scale=flush ? .574 : 1;
    const [R,cap]=lampSpec[r.id],[x,y]=r.c, top=Z[r.lv]+roomH(r);
    const z=lampBase(r);
    const p=(k,f,h)=>[x+Math.cos(k*Math.PI/8)*R*f,y+Math.sin(k*Math.PI/8)*R*f,z+h*scale];
    const shadeRing=lampProfile;
    if(lit!=null) {
      const color=lit?HOME.lamp:'#e3cda0',mat=lit?M.glow:M.cloth;
      for(let i=0;i<16;i++)for(let k=0;k<2;k++){
        const a=shadeRing[k],b=shadeRing[k+1];
        m.quad(p(i,...a),p(i+1,...a),p(i+1,...b),p(i,...b),color,mat);
      }
      return;
    }
    if(!flush)m.cyl(x,y,z+1.33,top-.34,.039,.039,HOME.dark,M.metal,6,false);
    m.cyl(x,y,z+1.26*scale,z+1.48*scale,R*.32,R*.18,HOME.copper,M.metal,10);
    for(let i=0;i<16;i++) {
      const next=i+1;
      for(let k=2;k<4;k++){
        const a=shadeRing[k],b=shadeRing[k+1];
        m.quad(p(i,...a),p(next,...a),p(next,...b),p(i,...b),cap,M.metal);
      }
      m.quad(p(i,1.025,.623),p(next,1.025,.623),p(next,1.025,.723),p(i,1.025,.723),HOME.edge,M.metal);
      if(i%2===0){
        for(let k=0;k<4;k++){
          const a=shadeRing[k],b=shadeRing[k+1];
          m.stem(p(i,...a),p(i,...b),.024,.023,HOME.copper,M.metal,5);
        }
        const tip=p(i,.78,.369),root=p(i,1.025,.684);
        m.quad(root,p(i+.432,.965,.566),tip,p(i-.432,.965,.566),HOME.copper,M.metal);
      }
    }
    m.cyl(x,y,z-.052,z+.103,.099,R*.35,HOME.copper,M.metal,10);
    m.ball(x,y,z-.079,.088,.143,HOME.oxide,M.metal,3,6);
  }
  // 陶器剖面回转，土面和水面都留在开口内。上沿的槽口能在斜视时读出厚度。
  function basin(m,P,x,y,r,h,outer,fill,material){
    const n=r>1.5?24:16,p=(i,w,s)=>P(x+w*r*Math.cos(i*2*Math.PI/n),y+w*r*Math.sin(i*2*Math.PI/n),h*s);
    const profile=[[.762,0],[.803,.096],[.953,.781],[1,.808],[1,.961],[.972,1],[.867,1],[.847,.861]];
    for(let i=0;i<n;i++){
      for(let j=0;j<profile.length-1;j++){
        const a=profile[j],b=profile[j+1];
        const col=j===2||j===0?HOME.copper:j===3?shade(outer,.93):j===6?shade(outer,.73):outer;
        m.quad(p(i,...a),p(i+1,...a),p(i+1,...b),p(i,...b),col,j===2||j===0?M.metal:M.plaster);
      }
      m.tri(P(x,y,h*.87),p(i,.856,.87),p(i+1,.856,.87),fill,material);
    }
  }
  function landingPost(m){
    const {u,v}=MAILB;
    m.pk(PK.mail);
    m.cyl(u,v,0,.66,.24,.18,HOME.oxide,M.metal,7);
    m.cyl(u,v,.51,4.89,.156,.137,HOME.wood,M.plank,7);
    for(const z of [.61,3.937,4.443])m.cyl(u,v,z,z+.16,.19,.19,HOME.copper,M.metal,7);
    m.box(u-.651,v-.462,4.594,u+.651,v+.462,4.891,HOME.dark,M.plank);
    m.box(u-.577,v-.449,4.819,u+.577,v+.449,6.074,HOME.clay,M.metal);
    // 信箱卷顶、前后两片包铜板，朝码头的一面有信封浮雕和投信缝。
    const roof=(i,y,extra=0)=>{
      const a=i*Math.PI/12;
      return [u+(.604+extra)*Math.cos(a),v+y,6.052+(.808+extra)*Math.sin(a)];
    };
    for(let i=0;i<12;i++){
      m.quad(roof(i,-.49),roof(i,.49),roof(i+1,.49),roof(i+1,-.49),'#a85343',M.metal);
      for(const s of [-1,1]){
        m.tri([u,v+s*.449,6.052],roof(i,s*.449),roof(i+1,s*.449),HOME.clay,M.metal);
        m.quad(roof(i,s*.451,.012),roof(i,s*.493,.012),roof(i+1,s*.493,.012),roof(i+1,s*.451,.012),HOME.copper,M.metal);
      }
    }
    m.box(u-.423,v-.479,5.855,u+.423,v-.445,6.088,HOME.dark,M.metal);
    m.box(u-.471,v-.567,6.049,u+.471,v-.447,6.169,HOME.copper,M.metal);
    m.box(u-.289,v-.474,5.061,u+.289,v-.441,5.661,HOME.ivory,M.metal);
    for(const s of [-1,1])m.stem([u+.269*s,v-.489,5.606],[u,v-.491,5.326],.017,.019,HOME.clay,M.metal,4);
    m.cyl(u+.61,v,5.51,7.24,.041,.044,HOME.copper,M.metal,6);
    m.box(u+.58,v-.02,6.721,u+.935,v+.053,7.23,HOME.clay,M.cloth);
    m.pk(0);
    const x=TAP.u,y=TAP.v;
    m.pk(PK.tap);
    m.cyl(x,y,0,.61,.336,.314,HOME.oxide,M.metal,10);
    m.cyl(x,y,.6,3.633,.235,.206,HOME.green,M.metal,10);
    for(const z of [.61,2.923,3.471])m.cyl(x,y,z,z+.165,.299,.295,HOME.copper,M.metal,9);
    m.cyl(x,y,3.634,3.923,.296,.096,HOME.oxide,M.metal,10);
    m.stem([x,y,3.156],[x,y-1.036,3.156],.139,.123,HOME.green,M.metal,8);
    m.cyl(x,y-1.037,2.786,3.222,.142,.121,HOME.oxide,M.metal,7);
    m.cyl(x,y-1.037,2.743,2.836,.143,.143,HOME.copper,M.metal,7);
    beam(m,[x,y,3.748],[x,y+.611,4.486],.057,.092,HOME.oxide,M.metal);
    m.stem([x-.153,y+.601,4.486],[x+.15,y+.601,4.486],.069,.071,HOME.wood,M.plank,6);
    basin(m,(x,y,z)=>[x,y,z],x,y-1,.621,1.306,HOME.wood,'#83aeb2',M.water);
    m.pk(0);
  }
  function travelBalloon(m,o){
    const x=BAL_L.u,y=BAL_L.v;
    m.box(x-1.8,y-1.6,0,x+1.8,y+1.6,.287,HOME.wood,M.plank);
    if(o.tripping)return;
    m.pk(PK.balloon);
    // 吊篮、索具、承重环和气囊共用中轴。最低裙边收至篮子上方，码头取水点保持净空。
    const p=(a,r,z)=>[x+r*Math.cos(a),y+r*Math.sin(a),z],tau=Math.PI*2;
    for(let j=0;j<12;j++){
      const a=tau*j/12,b=tau*(j+1)/12;
      for(let k=0;k<6;k++){
        const z=.29+k*.385,w=.89+k*.052;
        m.quad(p(a,w,z),p(b,w,z),p(b,w+.067,z+.39),p(a,w+.067,z+.39),k%2?HOME.honey:'#aa7748',M.plank);
      }
      m.tri([x,y,.46],p(a,.965,.46),p(b,.965,.46),HOME.wood,M.plank);
      m.stem(p(a,1.217,2.64),p(b,1.217,2.64),.082,.082,HOME.dark,M.plank,6);
      if(j%2===0){
        m.stem(p(a,.943,.42),p(a,1.221,2.78),.048,.049,HOME.dark,M.plank,5);
        m.stem(p(a,1.221,2.78),p(a,.693,7.016),.038,.042,'#d0a672',M.cloth,5);
        m.stem(p(a,.693,7.016),p(a,2.421,11.2),.036,.043,HOME.dark,M.cloth,5);
      }
    }
    m.cyl(x,y,6.655,7.037,.76,.725,HOME.oxide,M.metal,10);
    m.cyl(x,y,6.649,6.843,.767,.756,HOME.copper,M.metal,10,false);
    const shape=[[7,.692],[8.44,1.229],[11.159,2.428],[13.84,3.01],[16.489,3.117],
      [18.892,2.826],[21.133,2.053],[22.423,1.147],[22.924,.286]];
    // 经线之间的布向外拱起，下部的拼布和封口沿分瓣对齐。
    for(let j=0;j<12;j++){
      const edge=(k,t)=>p((j+t)*tau/12,shape[k][1]*(1+.036*Math.sin(t*Math.PI)),shape[k][0]);
      for(let k=0;k<shape.length-1;k++){
        const col=k===0?HOME.oxide:k===2||k===6?j%2?'#c58253':'#ead2a2':j%2?'#ae5142':'#db8059';
        for(let t=0;t<3;t++)m.quad(edge(k,t/3),edge(k,(t+1)/3),edge(k+1,(t+1)/3),edge(k+1,t/3),col,M.cloth);
        m.stem(edge(k,0),edge(k+1,0),.026,.026,'#edc699',M.cloth,4);
      }
    }
    m.cyl(x,y,22.871,23.16,.361,.271,HOME.copper,M.metal,8);
    m.pk(0);
  }
  function coatStand(m,B,CY,P,pad,mounted) {
    m.pk(140);
    const [u,v,z]=P(0,0,0);
    PP.FURN.fixed.hallBench(new PP.FURN.TM(m,u,v,0,z));
    m.pk(0);
    // 挂衣钩和弧形短斗篷。领口挂在铜钩上，底摆沿凳背留缝。
    if(mounted(-1.82,-4.87) && mounted(.71,-4.87)){
    B(-1.841,-4.847,.723,-4.718,5.81,6.18,HOME.wood,M.plank);
    for(const x of [-1.739,.576]){
      B(x-.054,-4.777,x+.054,-4.682,3.229,6.182,HOME.dark,M.plank);
      B(x-.068,-4.85,x+.068,-4.682,5.609,5.816,HOME.copper,M.metal);
    }
    for(let i=0;i<3;i++) {
      const x=(i-1)*.855-.536,color=[HOME.clay,'#5b797e','#ac9056'][i];
      m.stem(P(x,-4.796,5.933),P(x,-4.526,6.152),.057,.047,HOME.copper,M.metal,6);
      const seam=[HOME.honey,'#83aba6','#e5b670'][i], length=[.168,0,.306][i];
      const fabric=(u,w,z,d,edge=0)=>{
        const curl=.048*Math.cos(9*u+i*.438),sweep=1-Math.abs(u);
        return P(x+w*u,-4.75+d+curl+edge,z+(z<4.3?.113*(1-sweep)+length:0));
      };
      const rings=[[.394,3.411,.098],[.393,3.502,.098],[.39,3.561,.099],[.359,4.246,.078],
        [.278,5.05,.084],[.252,5.431,.109],[.111,5.735,.125],[.061,6.004,.091]];
      for(let j=0;j<12;j++){
        const s=j/6-1,t=s+1/6;
        for(let q=0;q<rings.length-1;q++){
          const a=rings[q],b=rings[q+1],c=q===1?seam:shade(color,(j===5||j===6?.877:1)*(.973+.061*Math.cos(j*2.21)));
          m.quad(fabric(s,...a),fabric(t,...a),fabric(t,...b),fabric(s,...b),c,M.cloth);
        }
        const hem=(u,z,w,d)=>P(x+w*u,-4.626+d+.037*Math.cos(8*u),z+.358*u*u);
        const cape=(u,d)=>hem(u,4.892+d,.388,.032);
        const neck=(u)=>hem(u,5.716-.234*u*u,.164,.053);
        m.quad(cape(s,.034),cape(t,.034),neck(t),neck(s),shade(color,1.213),M.cloth);
        m.quad(cape(s,-.046),cape(t,-.046),cape(t,.047),cape(s,.047),seam,M.cloth);
      }
      // 翻领在肩线处向里收，上端的帽袢钩住木架。
      for(const side of [-1,1]){
        const c=side*.176;
        m.quad(P(x,-4.526,5.308),P(x+c,-4.558,5.668),P(x+c*.66,-4.571,5.946),P(x,-4.538,5.679),seam,M.cloth);
        m.stem(P(x+side*.019,-4.531,5.182),P(x+side*.086,-4.518,4.714),.012,.014,HOME.honey,M.cloth,5);
      }
      for(const h of [4.038+length,4.44+length*.55]){
        const y=-4.665+.048*Math.cos(i*.438);
        m.stem(P(x-.063,y+.022,h),P(x+.063,y+.022,h),.017,.022,seam,M.plank,6);
      }
      leafClasp(m,(u,z,d)=>P(x+u,-4.562+d,z),0,5.302,.057,.176,.057,0,HOME.edge);
    }
    }
    PP.FURN.fixed.shoeCase(new PP.FURN.TM(m,u-.536,v+4.306,2,z));
  }
  // 梁下成束的香草从麻绳、束口到叶尖连在一起。不会在剖去吊杆后留下叶片。
  function driedHerb(m,P,x,y,h,k) {
    const p=(a,b,z)=>P(x+a,y+b,h-z);
    const stalk=k%2===0?'#718652':'#b18b51',leaf=k%2===0?'#6f8e56':'#c78a47';
    m.stem(p(0,0,0),p(0,0,.51),.027,.026,HOME.honey,M.cloth,4);
    m.stem(p(0,0,.446),p(0,0,.758),.059,.051,HOME.ivory,M.cloth,5);
    for(let j=0;j<5;j++){
      const t=j*1.257+k,c=Math.cos(t),s=Math.sin(t),end=1.441+.42*H(j,k);
      const q=(r,d,h)=>p(r*c-d*s,r*s+d*c,h);
      const base=q(0,0,.717),tip=q(.188,0,end),mid=q(.157,0,1.146);
      m.quad(base,q(.079,-.085,1.053),tip,mid,leaf,M.flat);
      m.quad(base,mid,tip,q(.089,.088,1.106),stalk,M.flat);
    }
  }
  // 器皿剖面按从圈足、外壁、唇口到内底的次序回转。最后一层封在口沿下方。
  function vessel(m,p,profile,n=12) {
    const point=(j,i)=>{
      const [w,h]=profile[j],t=i*Math.PI*2/n;
      return p(w*Math.cos(t),w*Math.sin(t),h);
    };
    for(let j=1;j<profile.length;j++){
      const [r,,col,mat]=profile[j],mt=mat??M.flat;
      for(let i=0;i<n;i++){
        if(!r)m.tri(point(j-1,i),point(j-1,i+1),point(j,0),col,mt);
        else m.quad(point(j-1,i),point(j-1,i+1),point(j,i+1),point(j,i),col,mt);
      }
    }
  }
  function teacup(m,p,side=1,s=1){
    const P=(x,y,h)=>p(x*s,y*s,h*s);
    vessel(m,P,[[.098,0],[.107,.052,HOME.oxide],[.142,.138,'#c3baa4'],
      [.16,.353,'#e7dac1'],[.161,.391,HOME.copper,M.metal],[.139,.391,'#fff2d2'],
      [.128,.333,'#d8c6ac'],[0,.333,'#8e532f']],10);
    const grip=t=>P(side*(.151+.078*Math.sin(t)),0,.237+.096*Math.cos(t));
    for(let i=0;i<5;i++)m.stem(grip(i*Math.PI/5),grip((i+1)*Math.PI/5),.021,.021,HOME.ivory,M.flat,4);
  }

  function interiors(m, cut, o) {
    const show = id => (!o.focus || id===o.focus) && showLv(cut, roomLv(id)) && RM[id], Pt = P2();
    const pod = (id, fn) => { if (!show(id)) return; const r = RM[id], z = Z[r.lv], [cu, cv] = r.c, W = Pt.warp;
      const B = (f0, s0, f1, s1, z0, z1, col, mat, tc, tm) => m.box(cu + Math.min(f0, f1), cv + Math.min(s0, s1), z + z0, cu + Math.max(f0, f1), cv + Math.max(s0, s1), z + z1, col, mat, tc, tm);
      const CY = (f, s2, z0, z1, r0, r1, col, mat, n, cap) => m.cyl(cu + f, cv + s2, z + z0, z + z1, r0, r1, col, mat, n, cap);
      const P=(f,s,h)=>[cu+f,cv+s,z+h];
      const pad=(...args)=>upholstered(m,P,...args);
      const a=r.deg*D2R,c=Math.cos(a),s=Math.sin(a);
      const mounted=(f,t)=>attached(cut,r,c*f-s*t,s*f+c*t);
      const go=()=>fn({B,CY,P,pad,mounted,z,cu,cv,R:r.c[2],at:(f,s)=>[cu+f,cv+s]});
      if(W) W(m,[cu,cv,z],r.deg*D2R,0,0,go);
      else go();
    };
    pod('hall',({B,CY,P,pad,mounted})=>coatStand(m,B,CY,P,pad,mounted));
    // 可移动地毯的位置和图案由装潢系统决定，固定石板边缘保留铜嵌条。
    for (const r of ROOMS) if (show(r.id) && cut?.lv!==r.lv) homeLamp(m,r);
    pod('kitchen',({B,CY,P,pad,mounted})=>{
      m.pk(141);
      const [u,v,z]=P(0,0,0);
      PP.FURN.fixed.kitchenRange(new PP.FURN.TM(m,u,v,0,z));
      m.pk(142);
      // 右边通露台的门斜切过厨房，水槽移到门扇右侧，边框围住低于台面的水面。
      pad(2.695,1.451,3.333,2.841,.051,3.104,'#bda88a',M.stone);
      for(const y of [1.513,2.779])B(2.692,y-.061,3.336,y+.061,3.075,3.257,'#d8c4a5',M.stone);
      for(const x of [2.741,3.287])B(x-.051,1.565,x+.051,2.723,3.074,3.253,'#d8c4a5',M.stone);
      B(2.785,1.57,3.243,2.719,3.094,3.139,'#86b9be',M.water);
      CY(3.285,2.15,3.211,4.894,.056,.057,HOME.copper,M.metal,7);
      m.stem(P(3.285,2.15,4.809),P(2.960,2.15,4.809),.061,.066,HOME.copper,M.metal,7);
      CY(2.960,2.15,4.563,4.832,.069,.061,HOME.oxide,M.metal,6);
      m.pk(0);
      // 旧罐架左半截横在餐厅门洞里。罐架缩至窗下实墙的半径，挂钩入木。
      if(mounted(1.116,-4.481)&&mounted(2.553,-3.846)){
        for(let j=0;j<3;j++){
          const t=-1.286+j*.137,x=Math.cos(t),y=Math.sin(t);
          const frame=(u,d,h)=>P(x*d-y*u,y*d+x*u,h);
          beam(m,frame(-.318,4.298,3.742),frame(.318,4.298,3.742),.279,.088,HOME.wood);
          beam(m,frame(0,4.512,2.824),frame(0,4.147,3.721),.038,.091,HOME.dark);
          const jar=(u,v,h)=>frame(u,4.225-v,3.829+h);
          const col=[HOME.ivory,HOME.clay,HOME.green][j];
          vessel(m,jar,[[.146,0],[.19,.091,col],[.186,.768,col],[.139,.851,HOME.honey],
            [.184,.876,HOME.dark],[.18,.98,HOME.wood],[.054,1.03,HOME.wood],[0,1.096,HOME.copper]],9);
          m.quad(jar(-.108,.178,.261),jar(.108,.178,.261),jar(.108,.178,.611),jar(-.108,.178,.611),HOME.ivory,M.cloth);
          leafClasp(m,(u,t,d)=>jar(u,.195+d,t),0,.443,.062,.129,.011,.026,j%2?HOME.green:HOME.honey);
        }
      }
      if(mounted(-1.46,4.25)&&mounted(1.46,4.25)){
      B(-1.463,4.169,1.443,4.341,8.149,8.341,HOME.wood,M.plank);
      for(const x of [-1.343,1.343])B(x-.052,4.241,x+.052,4.514,8.093,8.417,HOME.oxide,M.metal);
      for(let k=0;k<5;k++){
        const x=-1.118+k*.556;
        driedHerb(m,P,x,4.243,8.219,k);
      }
      }
    });
    pod('dining',({B,P,pad})=>{
      const [u,v,z]=P(0,0,0), F=PP.FURN;
      m.pk(143);
      F.fixed.mealTable(new F.TM(m,u-.4,v,1,z));
      m.pk(0);
      for(const y of [-1.2,0,1.2])for(const f of [-2.5,1.7])
        F.fixed.mealChair(new F.TM(m,u+f,v+y,f<0?3:1,z));
      // 配餐柜只占厨房门和窗台之间的实墙。碗、罐收进同一块窄台面上。
      pad(.335,3.952,1.686,4.256,0,3.247,HOME.dark,M.plank);
      pad(.301,3.899,1.721,4.266,3.222,3.398,HOME.honey,M.plank);
      for(const side of [-1,1]){
        const f=1.011+.326*side;
        B(f-.315,3.913,f+.315,3.99,.256,3.158,HOME.wood,M.plank);
        B(f-.252,3.905,f+.252,3.934,.501,2.287,'#719084',M.flat);
        B(f-.249,3.901,f+.249,3.941,2.531,3.051,HOME.honey,M.plank);
        m.ball(...P(f,3.881,2.83),.051,.115,HOME.copper,M.metal,3,6);
        if(side<0){
          vessel(m,(x,y,h)=>P(f+x,4.083+y,3.397+h),[[.126,0],[.168,.153,HOME.green],
            [.157,.693,'#779a88'],[.106,.824,HOME.ivory],[.121,.973,HOME.green],[0,.973,HOME.oxide]],10);
        }else for(let j=0;j<3;j++){
          const pt=(x,y,h)=>P(f+x,4.083+y,3.397+.127*j+h);
          vessel(m,pt,[[.103,0],[.162,.166,'#dfcba7'],[.177,.232,HOME.green],[.137,.233,HOME.ivory],[0,.132,'#e1d6bf']],10);
        }
      }
    });
    pod('library',({B,CY,P,pad})=>{
      m.pk(145);
      const [u,v,z]=P(0,0,0);
      PP.FURN.fixed.windowCase(new PP.FURN.TM(m,u,v,1,z));
      m.pk(146);
      PP.FURN.fixed.readingChair(new PP.FURN.TM(m,u+1,v+3.2,1,z));
      m.pk(0);
      // 阅读灯的灯座、立柱、罩裙分开，按竖横方向的真实比例放高灯罩。
      CY(-.6,3.6,0,.39,.41,.332,HOME.dark,M.plank,9);
      CY(-.6,3.6,.39,2.36,.155,.134,HOME.wood,M.plank,7);
      CY(-.6,3.6,2.36,2.6,.482,.476,HOME.honey,M.plank,12);
      CY(-.6,3.6,2.59,2.799,.235,.202,HOME.oxide,M.metal,10);
      CY(-.6,3.6,2.786,4.012,.073,.056,HOME.copper,M.metal,8);
      CY(-.6,3.6,3.761,5.014,.454,.271,'#f1d6a3',M.glow,12);
      CY(-.6,3.6,3.733,3.868,.473,.456,HOME.oxide,M.metal,12);
      CY(-.6,3.6,4.939,5.086,.296,.276,HOME.oxide,M.metal,12);
      CY(-.6,3.6,5.063,5.219,.094,.063,HOME.copper,M.metal,8);
      for(let j=0;j<6;j++){
        const a=j*Math.PI/3,q=(d,h)=>P(-.6+d*Math.cos(a),3.6+d*Math.sin(a),h);
        m.stem(q(.456,3.845),q(.278,4.975),.015,.015,HOME.honey,M.metal,4);
      }
      CY(.5,0,.015,.038,2.4,2.4,'#67765a',M.cloth,16);
      const mat=(i,r)=>P(.5+Math.cos(i*Math.PI/20)*r,Math.sin(i*Math.PI/20)*r,.046);
      for(let i=0;i<40;i++){
        m.quad(mat(i,2.188),mat(i,2.318),mat(i+1,2.318),mat(i+1,2.188),'#ccaa71',M.cloth);
        if(i%2===0)m.quad(mat(i-.628,1.933),mat(i,2.117),mat(i+.628,1.933),mat(i,1.687),'#dbc195',M.cloth);
      }
    });
    pod('bath',({B,CY,P,pad,mounted})=>{
      m.pk(144);
      // 水面低于卷边，不能把浴盆的口封成实心白柱。
      basin(m,P,2.33,0,1.926,2.375,'#e6dcc8','#83babb',M.water);
      for(const [x,y,r] of [[1.13,.16,.22],[1.411,.039,.182],[3.633,-.512,.169],[3.26,-.719,.267],[2.084,1.076,.148],[3.01,-.26,.129]]){
        m.ball(...P(x,y,2.148),r,r*1.274,'#e3f1ee',M.flat,4,7);
      }
      CY(4.336,0,.21,10.65,.117,.116,HOME.oxide,M.metal,7);
      for(const h of [1.511,4.527,7.789,10.051])CY(4.336,0,h,h+.193,.148,.148,HOME.copper,M.metal,7);
      beam(m,P(4.336,0,8.823),P(3.412,0,8.823),.092,.138,HOME.oxide,M.metal);
      CY(3.41,0,8.189,8.794,.398,.119,HOME.copper,M.metal,8);
      CY(3.41,0,8.12,8.208,.417,.418,HOME.oxide,M.metal,9);
      m.pk(0);
      if(mounted(-1.32,-4.82)&&mounted(1.32,-4.82)){
      pad(-1.33,-4.869,1.31,-4.762,2.926,7.511,HOME.wood,M.plank);
      pad(-1.171,-4.79,1.171,-4.701,3.211,7.223,'#acc6c6',M.metal);
      const reflection=(u,h,d)=>P(u,-4.694+d,h);
      // 斜切银边和上下两组冷暖色。以低反差的窗光交代玻璃，避免白条切断镜面。
      const colorStops=['#c3cec3','#a3b9b9','#b3c6bf','#a2bbba','#8eaeb5','#a2b8bd'];
      for(let j=0;j<colorStops.length;j++){
        const a=3.301+j*.637,b=a+.637;
        m.quad(reflection(-1.119,a,.009),reflection(1.119,a,.009),
          reflection(1.119,b,.009),reflection(-1.119,b,.009),colorStops[j],M.metal);
      }
      for(const side of [-1,1]){
        const u=1.15*side;
        B(u-.027,-4.706,u+.027,-4.649,3.219,7.218,HOME.honey,M.metal);
        B(u-.012,-4.681,u+.011,-4.638,3.23,7.21,HOME.ivory,M.flat);
      }
      for(const h of [3.21,7.085])B(-1.138,-4.709,1.138,-4.654,h,h+.129,HOME.honey,M.metal);
      for(const [a,b,w,l,col] of [[-.991,4.522,.099,2.313,'#cedcce'],[-.898,4.362,.026,2.513,'#bacfc9'],
        [.224,3.734,.177,2.638,'#bdcfc6'],[.455,3.864,.029,2.266,'#d7e0d6']]){
        m.quad(reflection(a,b,.018),reflection(a+w,b,.018),reflection(a+w+.21*l,b+l,.018),
          reflection(a+.21*l,b+l,.018),col,M.metal);
      }
      for(const x of [-1.235,1.235])leafClasp(m,reflection,x,5.164,.069,.312,.017,0,HOME.edge);
      for(const x of [-.709,.709]){
        B(x-.046,-4.832,x+.046,-4.789,.153,6.24,HOME.dark,M.metal);
        CY(x,-4.776,0,.211,.117,.112,HOME.copper,M.metal,8);
      }
      B(-1.172,-4.792,1.172,-4.491,2.806,2.967,HOME.wood,M.plank);
      for(const side of [-1,1]){
        const x=.816*side;
        const jar=(u,v,h)=>P(x+u,-4.587+v,2.967+h);
        vessel(m,jar,[[.071,0],[.091,.094,HOME.ivory],[.089,.384,side>0?'#527d79':'#b97c60'],
          [.078,.429,HOME.ivory],[.041,.469,HOME.copper],[.043,.503,HOME.oxide],
          [.071,.504,HOME.copper],[.055,.599,HOME.honey],[0,.605,HOME.copper]],10);
        B(x-.03,-4.498,x+.03,-4.494,3.141,3.261,HOME.ivory,M.flat);
      }
      }
      // 毛巾落在门边的独立铜架上，避开连接卧室的门扇。
      const [u,v,z]=P(.824,4.423,0);
      PP.FURN.fixed.towelRail(new PP.FURN.TM(m,u,v,2,z,.64));
    });
    pod('workshop',({B,CY,P,pad,mounted})=>{
      m.pk(147);
      const [u,v,z]=P(0,0,0);
      PP.FURN.fixed.workshopTable(new PP.FURN.TM(m,u,v,0,z));
      // 工作台上留着一盏在修的铜灯，旁边是量尺和半摊开的剖面图。
      CY(4.4,-1.6,3.4,3.606,.295,.295,HOME.oxide,M.metal,7);
      CY(4.4,-1.6,3.61,3.98,.279,.199,HOME.copper,M.metal,7,false);
      for(const y of [-.672,.413])m.stem(P(4.073,y,3.462),P(4.879,y,3.462),.076,.073,HOME.ivory,M.cloth,6);
      B(4.113,-.653,4.859,.394,3.401,3.421,'#a3c0b7',M.flat);
      const plan=(x,y)=>P(4.474+x,y-.139,3.435);
      for(const r of [.172,.223])for(let i=0;i<12;i++){
        const pt=(j,w)=>plan((r+w)*Math.cos(j*Math.PI/6),(r+w)*Math.sin(j*Math.PI/6));
        m.quad(pt(i,0),pt(i+1,0),pt(i+1,.017),pt(i,.017),HOME.oxide,M.flat);
      }
      B(3.909,-.875,3.991,.849,3.405,3.481,HOME.copper,M.metal);
      for(let j=0;j<12;j++)B(3.926,j*.134-.773,j%3===0?3.989:3.964,j*.134-.746,3.482,3.49,HOME.dark,M.flat);
      m.pk(0);
      // 铜灯两侧的量具留在窗与门套之间，挂板底座落在工作台后缘。
      if(mounted(5.49,-1.129)&&mounted(5.49,.948)){
        for(const y of [-.971,.817])B(4.861,y-.056,5.388,y+.056,3.4,4.418,HOME.dark,M.plank);
        B(5.324,-1.135,5.528,.949,4.059,7.591,HOME.wood,M.plank);
        for(const h of [4.054,7.431])B(5.287,-1.188,5.551,.984,h,h+.173,HOME.honey,M.plank);
        // 直角尺、弹簧分规、量径卡尺和墨线轮。一排同形把手很难辨认，留出各自的轮廓。
        const gauge=(y,z,r,col,depth=5.174)=>m.disc(...P(depth,y,z),r,'u',col,M.metal,10);
        const tick=(y,z,len)=>m.quad(P(5.194,y,z),P(5.194,y+len,z),
          P(5.194,y+len,z+.026),P(5.194,y,z+.026),HOME.dark,M.flat);
        for(const y of [-.94,-.43,.039,.66]){
          m.stem(P(5.368,y,7.014),P(5.181,y,7.014),.037,.043,HOME.oxide,M.metal,6);
          gauge(y,7.014,.041,HOME.edge);
        }
        B(5.201,-1.008,5.259,-.839,4.616,7.119,HOME.copper,M.metal);
        B(5.15,-1.041,5.291,-.681,6.676,6.941,HOME.oxide,M.plank);
        for(let i=0;i<14;i++)tick(-.999,4.763+i*.136,i%4===1?.112:.066);
        for(const y of [-.99,-.755])gauge(y,6.808,.029,HOME.edge,5.139);
        const div=(y,h,d)=>P(5.229,y+d,h);
        for(const s of [-1,1]){
          const a=div(-.43,6.858,s*.028),b=div(-.43,5.552,s*.123);
          m.stem(a,b,.045,.028,HOME.edge,M.metal,5);
          m.stem(b,div(-.43,4.903,s*.179),.036,.002,HOME.oxide,M.metal,5);
        }
        m.stem(div(-.43,5.937,-.155),div(-.43,5.937,.155),.018,.023,HOME.copper,M.metal,5);
        gauge(-.43,6.922,.103,HOME.oxide,5.188);
        gauge(-.43,6.92,.054,HOME.copper,5.18);
        B(5.201,.021,5.262,.128,4.485,7.131,'#91a49f',M.metal);
        for(let i=0;i<7;i++)tick(.026,4.597+i*.157,.058);
        for(const z of [5.723,6.754]){
          B(5.182,-.097,5.289,.344,z-.102,z+.081,HOME.oxide,M.metal);
          B(5.194,.291,5.272,.364,z>6?6.547:5.621,z>6?6.829:5.96,HOME.copper,M.metal);
          gauge(.052,z,.043,HOME.edge);
        }
        // 木柄墨轮上的亚麻线绕过黄铜盘，线坠落在挂板前。
        m.stem(P(5.226,.66,7.026),P(5.226,.66,6.001),.052,.068,HOME.dark,M.plank,6);
        m.stem(P(5.268,.66,5.964),P(5.184,.66,5.964),.184,.186,HOME.copper,M.metal,10);
        gauge(.66,5.964,.157,HOME.oxide);
        gauge(.66,5.964,.109,HOME.ivory,5.165);
        gauge(.66,5.964,.069,HOME.dark,5.157);
        gauge(.691,6.021,.026,HOME.copper,5.146);
        m.stem(P(5.156,.765,5.97),P(5.156,.765,5.061),.011,.013,HOME.ivory,M.cloth,4);
        m.stem(P(5.156,.765,5.126),P(5.156,.765,4.735),.065,.014,HOME.copper,M.metal,6);
      }
      CY(-1.6,3.6,0,1.6,.6,.65,HOME.wood,M.plank,10);
      for(const h of [.21,1.329])CY(-1.6,3.6,h,h+.151,.66,.659,HOME.oxide,M.metal,7,false);
    });
    pod('store',({B,CY,P,pad})=>{
      m.pk(148);
      B(4.431,-.684,4.623,1.486,.116,8.646,HOME.dark,M.plank);
      for(const y of [-.652,1.437])B(3.776,y-.067,4.538,y+.067,.12,8.587,HOME.wood,M.plank);
      for(let q=0;q<=4;q++){
        const h=.474+q*1.961;
        B(3.71,-.692,4.628,1.513,h,h+.198,HOME.honey,M.plank);
        if(q===4)continue;
        for(let k=0;k<4;k++){
          const v=-.326+k*.482, up=h+1.034+H(k,q)*.364;
          CY(4.119,v,h+.195,up,.197,.221,['#bf9969','#a9654c','#8c9d68','#56817c'][(k+q)%4],M.plaster,7);
          CY(4.119,v,up,up+.21,.227,.198,HOME.dark,M.plank,7);
          m.disc(...P(3.904,v,h+.737),.113,'u',HOME.ivory,M.cloth,7);
        }
      }
      m.pk(152);
      const [u,v,z]=P(0,0,0);
      PP.FURN.fixed.storageHeater(new PP.FURN.TM(m,u,v,0,z));
      m.pk(0);
      for(let k=0;k<4;k++){
        const x=-1.962+k*1.202,y=-4.151+.15*(x/1.962)**2;
        CY(x,y,0,2.312,.531,.538,HOME.wood,M.plank,9);
        for(const h of [.231,1.997])CY(x,y,h,h+.146,.563,.563,HOME.oxide,M.metal,9,false);
      }
      if(cut?.lv===1)return;
      beam(m,P(-2.3,4.134,11.567),P(2.29,4.134,11.567),.075,.123,HOME.wood);
      for(const x of [-2.14,2.14])CY(x,4.134,11.52,14,.047,.047,HOME.dark,M.metal,5);
      for(let k=0;k<6;k++)driedHerb(m,P,-2+k*.8,4.134,11.58,k+4);
    });
    pod('attic',({B,CY,P,pad})=>{
      // 中央和靠内墙的空地留给画架与摇马。旧箱的尺寸仍落在原互动边界内。
      m.pk(149);
      pad(2.422,.148,4.105,1.452,.12,2.044,HOME.wood,M.plank);
      for(const x of [2.631,3.878])for(const y of [.299,1.298])CY(x,y,0,.342,.137,.106,HOME.dark,M.plank,6);
      for(const h of [.314,1.885])B(2.39,.13,4.127,1.468,h,h+.155,HOME.dark,M.plank);
      const lid=(i,y,r=1)=>P(3.266-.859*r*Math.cos(i*Math.PI/8),y,2.036+r*1.093*Math.sin(i*Math.PI/8));
      for(let i=0;i<8;i++){
        m.quad(lid(i,.148),lid(i,1.452),lid(i+1,1.452),lid(i+1,.148),i%2?HOME.wood:'#9e6849',M.plank);
        for(const y of [.148,1.452])m.tri(P(3.266,y,2.036),lid(i,y),lid(i+1,y),HOME.wood,M.plank);
        for(const y of [.299,1.173])m.quad(lid(i,y,1.034),lid(i,y+.13,1.034),
          lid(i+1,y+.13,1.034),lid(i+1,y,1.034),HOME.oxide,M.metal);
      }
      for(const y of [.299,1.173]){
        B(2.361,y,2.447,y+.13,.289,2.055,HOME.oxide,M.metal);
        for(const z of [.473,1.784])m.disc(...P(2.343,y+.065,z),.033,'u',HOME.edge,M.metal,6);
      }
      B(2.344,.616,2.447,.984,1.557,2.13,HOME.copper,M.metal);
      leafClasp(m,(y,z,d)=>P(2.332-d,y,z),.8,1.854,.087,.229,0,0,HOME.dark);
      m.pk(0);
    });
    pod('cockpit',({CY,P:point,pad:padDesk})=>{
      const P=(x,y,z)=>point(x-helmShift,y,z);
      const pad=(...args)=>upholstered(m,P,...args);
      m.pk(151);
      pad(1.462,-1.17,2.937,1.17,.12,.623,HOME.dark,M.plank);
      pad(1.927,-.61,2.621,.61,.624,5.077,HOME.wood,M.plank);
      m.stem(P(1.531,0,5.11),P(2.437,0,5.11),.238,.238,HOME.oxide,M.metal,8);
      // 舵轮的轴沿房间朝向。局部基准只转一次，手柄、轮辋与辐条都连到同一轮心。
      const spoke=(t,r,s=0)=>P(1.74+s,Math.sin(t)*r,5.11+2.45*Math.cos(t)*r);
      for(let i=0;i<32;i++){
        const a=i*Math.PI/16,b=(i+1)*Math.PI/16;
        for(const d of [-.089,.089]){
          m.quad(spoke(a,.874,d),spoke(b,.874,d),spoke(b,1.044,d),spoke(a,1.044,d),HOME.wood,M.plank);
        }
        for(const r of [.876,1.044]){
          m.quad(spoke(a,r,-.089),spoke(a,r,.089),spoke(b,r,.089),spoke(b,r,-.089),HOME.honey,M.plank);
        }
        if(i%4===0){
          m.stem(spoke(a,.093),spoke(a,1.282),.086,.064,HOME.wood,M.plank,7);
          m.stem(spoke(a,.836),spoke(a,1.128),.093,.088,HOME.copper,M.metal,6);
          m.ball(...spoke(a,1.283),.078,.193,HOME.dark,M.plank,3,6);
        }
      }
      m.disc(...P(1.602,0,5.11),.251,'u',HOME.oxide,M.metal,14);
      m.disc(...P(1.578,0,5.11),.166,'u',HOME.copper,M.metal,12);
      m.pk(0);
      // 折起海图的一角，等深线围绕树岛；不在桌面下另插一只悬空三脚架。
      m.pk(150);
      padDesk(-2.68,2.21,-.36,3.65,2.49,2.916,HOME.wood,M.plank);
      for(const f of [-2.51,-.53]) for(const y of [2.37,3.49])CY(f,y,0,2.538,.079,.124,HOME.dark,M.plank,6);
      const map=(f,s,h=0)=>point(-1.52+s*.92,2.93-.707*f,2.931+h);
      m.quad(map(-.846,-1.067),map(.846,-1.067),map(.846,1.067),map(-.846,1.067),'#c8d6cb',M.cloth);
      const coast=(t,r)=>map(Math.cos(t)*r*(.985+.15*Math.sin(3*t)),Math.sin(t)*r*(1.214+.14*Math.sin(5*t)),.018);
      for(let j=0;j<18;j++){
        const a=j*Math.PI/9,b=(j+1)*Math.PI/9;
        m.tri(map(0,0,.017),coast(a,.347),coast(b,.347),'#8ba178',M.flat);
        for(const d of [.42,.527])m.quad(coast(a,d),coast(b,d),coast(b,d+.017),coast(a,d+.017),HOME.green,M.flat);
      }
      for(const s of [-1,1])m.stem(map(-.884,1.074*s,.094),map(.884,1.074*s,.094),.075,.075,HOME.ivory,M.cloth,7);
      m.pk(158);
      // 固定望远镜收在舵台侧面，三脚架让出左边小画室的门道。
      const tripod=(x,y,z)=>P(x,y-.458,z);
      const mount=tripod(2.361,-1.187,4.785);
      for(const [f,y] of [[2.126,-1.216],[2.471,-1.417],[2.531,-.994]]){
        m.stem(tripod(f,y,.053),mount,.054,.035,HOME.dark,M.plank,6);
      }
      const scope=t=>tripod(2.361+t*.597,-1.187+t*.095,4.955+t*.686);
      m.stem(scope(-.563),scope(.886),.083,.133,HOME.copper,M.metal,9);
      for(const [t,r] of [[-.61,.093],[-.06,.133],[.408,.138],[.845,.156]]){
        m.stem(scope(t),scope(t+.119),r,r,HOME.oxide,M.metal,8);
      }
      m.disc(...scope(-.612),.079,'u','#405863',M.metal,8);
      m.pk(0);
    });
    pod('shed',({B,CY,P})=>{
      m.pk(155);
      // 柴火横放在架上，截面用与相机一致的竖向比例。尾部收短，避免穿出弧形墙脚。
      const log=(x,y,z,end,k)=>{
        const n=8,ring=(x,i,r)=>P(x,y+r*Math.cos(i*2*Math.PI/n),z+2.45*r*Math.sin(i*2*Math.PI/n));
        const bark=['#7f503c','#97623f','#765340','#704631'][k%4];
        for(let i=0;i<n;i++){
          m.quad(ring(x,i,.217),ring(x,i+1,.217),ring(end,i+1,.214),ring(end,i,.214),bark,M.bark??M.plank);
          m.quad(ring(x,i,.217),ring(x,i+1,.217),ring(x,i+1,.184),ring(x,i,.184),HOME.dark,M.plank);
          m.tri(P(x,y,z),ring(x,i,.184),ring(x,i+1,.184),k%2?'#d5a66a':'#c38a52',M.flat);
        }
        m.disc(...P(x-.007,y+.019,z+.013),.111,'u',k%2?'#c18f59':'#b3794b',M.flat,7);
        m.disc(...P(x-.013,y+.038,z+.03),.052,'u',HOME.honey,M.flat,6);
        m.disc(...P(end,y,z),.214,'u',HOME.honey,M.flat,8);
      };
      for(const x of [1.677,2.989])B(x-.095,-2.307,x+.095,2.307,.019,.326,HOME.dark,M.plank);
      for(const y of [-2.262,2.262])for(const x of [1.677,2.989]){
        B(x-.093,y-.084,x+.093,y+.084,.114,2.056,HOME.wood,M.plank);
        B(x-.112,y-.098,x+.112,y+.098,1.766,1.996,HOME.oxide,M.metal);
      }
      for(let j=0;j<3;j++)for(let k=0;k<10-j;k++){
        const y=(k-(9-j)*.5)*.432,z=.836+j*.921;
        log(1.4+H(k+6,j)*.26,y,z,3.604-Math.abs(y)*.155,k+3*j);
      }
      m.pk(0);
    });
    pod('green',({B,CY,P})=>{
      m.pk(157);
      // 长架贴着暖气阀一侧的窗弧，留出外门和四个花盆的照看位置。
      for(const x of [-2.779,.059]){
        CY(x,-4.13,0,3.865,.076,.072,HOME.wood,M.plank,6);
        CY(x,-4.13,3.829,3.97,.089,.073,HOME.copper,M.metal,6);
      }
      for(let k=0;k<2;k++)B(-2.90,-4.461,.122,-3.79,1.209+k*2.175,1.443+k*2.175,HOME.honey,M.plank);
      // 花架上方是三株郁金香，下层留给刚发叶的小苗。
      for(let k=0;k<6;k++){
        const x=-2.35+k%3*.987,y=-4.092,z=1.443+Math.floor(k/3)*2.175,h=z+.794;
        CY(x,y,z,h,.209,.303,k%2?HOME.clay:'#975746',M.plaster,10);
        CY(x,y,h-.083,h+.077,.314,.312,k%2?HOME.ivory:HOME.oxide,M.plaster,10);
        CY(x,y,h+.076,h+.091,.272,.275,'#51392d',M.soil,10);
        CY(x,y,z+.481,z+.523,.27,.276,k%2?'#e2b998':'#ca8f69',M.plaster,10,false);
        const foot=P(x,y,h+.057);
        for(let j=0;j<5;j++){
          const a=j*1.2566+k*.58,dx=Math.sin(a),dy=Math.cos(a);
          const point=(d,s,v)=>P(x+dx*d-dy*s,y+dy*d+dx*s,h+v);
          const reach=k<3?.687:1.09;
          const last=reach*(1+.153*Math.sin(j*2.1+k)),bend=.077*Math.sin(a*2.7);
          const mid=point(.136,0,.351*last),peak=point(.182,bend*.62,.784*last);
          const tip=point(.34+.046*Math.sin(k+j),bend,last);
          for(const side of [-1,1]){
            const edge=point(.094,.086*side,.377*last),shoulder=point(.155,bend*.62+.068*side,.753*last);
            m.tri(foot,mid,edge,'#37654b',M.flat);
            m.quad(mid,peak,shoulder,edge,side<0?'#47834f':'#73a25a',M.flat);
            m.tri(peak,tip,shoulder,side<0?'#6e9c54':'#92ae67',M.flat);
          }
        }
        if(k<3)continue;
        const s=(k-4)*.091,v=h+(k===4?1.973:1.548),base=P(x+s,y,v),mid=P(x+s*.23,y+.041,h+.784);
        m.stem(foot,mid,.026,.023,'#477336',M.flat,5);m.stem(mid,base,.023,.018,'#628644',M.flat,5);
        const col=['#eb8f75','#ebcc68','#d65949'][k-3];
        // 花被片从花托到杯腹共边，只在圆唇分开。相邻花瓣弧度不同，转动视角时不互相穿过。
        const bloom=k===3?.793:k===4?.897:1;
        const around=(j,r,h)=>{
          const a=j*Math.PI/3+.397*k;
          return P(x+s+Math.cos(a)*r,y+Math.sin(a)*r,v+h);
        };
        for(let j=0;j<6;j++){
          const outer=j%2===0,w=(outer?.039:.012)*bloom;
          const lift=outer?-.006:.044,c=shade(col,(outer?1.04:.96)+.036*Math.cos(j*1.53+k));
          const rib=around(j,.112,.161),belly=around(j,.168+w*.74,.439);
          const lip=around(j,.154*bloom+w,.696+lift),tip=around(j,.169*bloom+w,.771+lift);
          for(const side of [-1,1]){
            const t=j+side*.5,a=around(t,.103,.174),b=around(t,.161,.43),d=around(t,.154*bloom,.622);
            const edge=around(j+side*.348,.161*bloom+w*.72,.728+lift);
            m.tri(base,a,rib,shade(c,.791),M.flat);
            m.quad(rib,a,b,belly,shade(c,.907+side*.037),M.flat);
            m.quad(belly,b,d,lip,shade(c,1+side*.049),M.flat);
            m.tri(lip,d,edge,shade(c,1.109+side*.026),M.flat);
            m.tri(lip,edge,tip,shade(c,1.156+side*.016),M.flat);
          }
        }
        CY(x+s,y,v+.163,v+.581,.034,.043,HOME.edge,M.flat,6);
      }
      // 斜撑和双扣固定花架。藤蔓只从顶层花盆边垂落，不越过阀门。
      for (const [x,s] of [[-2.779,1],[.059,-1]]) {
        m.stem(P(x,-4.13,.42),P(x+s*.576,-4.13,1.346),.052,.053,HOME.wood,M.plank,4);
        for(let j=0;j<2;j++)m.disc(...P(x,-3.769,1.326+j*2.175),.047,'v',HOME.edge,M.metal,6);
      }
      for(const a of [-2.35,-.376]){
        const tip=i=>P(a+.176*Math.sin(.684*i),-4.05+Math.min(i*.157,.624),4.492+.356*Math.sin(Math.min(i,4)*.79)-.236*Math.max(0,i-4));
        for(let k=0;k<10;k++) {
          const p=tip(k),q=tip(k+1);
          m.stem(p,q,.018,.015,'#4c733e',M.flat,4);
          if(k>1){
            const side=(k%2?1:-1)*.14;
            const edge=[p[0]+side*.69,p[1]+.063,p[2]-.19],end=[p[0]+side*1.08,p[1]+.078,p[2]-.42];
            m.tri(p,edge,end,'#839954',M.leaf);
            m.tri(end,q,p,'#527946',M.leaf);
          }
        }
      }
      m.pk(156);
      basin(m,P,3.4,-2.8,.487,1.46,HOME.wood,'#9ac6c9',M.water);
      // 注水桶的铜提梁靠向窗侧，不会挡住桶口。
      const handle=i=>{
        const h=Math.sin(i*Math.PI/10);
        return P(3.4+.472*Math.cos(i*Math.PI/10),-2.8-.247*h,1.254+1.129*h);
      };
      for(let i=0;i<10;i++){
        const grip=i>=4&&i<6,r=grip?.047:.023;
        m.stem(handle(i),handle(i+1),r,r,grip?HOME.dark:HOME.copper,grip?M.plank:M.metal,5);
      }
      m.pk(165);
      // 暖管沿矮墙转弯入地，阀杆水平穿过手轮，四条轮辐均可从室内看见。
      const pipe=[[.6,-4.7,1.185],[1.602,-4.553,1.185],[2.391,-4.267,1.185],
        [2.48,-4.179,.881],[2.48,-4.179,.081]];
      for(let k=1;k<pipe.length;k++)m.stem(P(...pipe[k-1]),P(...pipe[k]),.073,.073,HOME.copper,M.metal,7);
      CY(.6,-4.7,0,3.32,.115,.115,HOME.oxide,M.metal,8);
      for(const h of [.13,1.04,2.653,3.281])CY(.6,-4.7,h,h+.163,.147,.146,HOME.copper,M.metal,8);
      m.stem(P(.6,-4.7,3.23),P(.6,-4.246,3.23),.109,.117,HOME.copper,M.metal,8);
      const rim=(i,r)=>P(.6+r*Math.cos(i*Math.PI/8),-4.343,3.23+r*2.45*Math.sin(i*Math.PI/8));
      for(let k=0;k<16;k++){
        m.stem(rim(k-.066,.39),rim(k+1.066,.39),.061,.061,HOME.clay,M.metal,5);
        if(k%4===0)m.stem(rim(k,.074),rim(k,.39),.052,.043,HOME.clay,M.metal,5);
      }
      m.disc(...P(.6,-4.239,3.23),.069,'v',HOME.edge,M.metal,6);
      m.pk(0);
    });
    if (show('green')){
      const P=(x,y,h)=>[x,y,Z[1]+h];
      GPOTS.forEach(([x,y],i)=>{
        const pot=o.pots?.[i],plant=pot&&PP.LIFE?.PL[pot.id];
        const aquatic=plant?.water||plant?.id==='seagrape';
        m.pk(160+i);
        basin(m,P,x,y,1.125,2.124,i%2?'#bc7156':'#a35c47',
          aquatic?'#568f93':pot?.wet?'#463931':'#714939',aquatic?M.water:M.soil);
        // 编号跟随旧档的盆位，釉色和木牌上的刻线在换植后都保持不变。
        const glaze=[HOME.green,'#b47449','#56718a','#995347'][i];
        const strip=(k,h,r)=>P(x+r*Math.cos(k*Math.PI/8),y+r*Math.sin(k*Math.PI/8),h);
        for(let j=0;j<16;j++) {
          m.quad(strip(j,1.769,1.132),strip(j+1,1.769,1.132),strip(j+1,2.008,1.132),strip(j,2.008,1.132),glaze,M.plaster);
          if(j%2!==i%2)continue;
          m.tri(strip(j+.088,1.984,1.125),strip(j+.912,1.984,1.125),strip(j+.5,1.793,1.125),HOME.ivory,M.flat);
        }
        const [u,v]=RM.green.c,t=Math.atan2(v-y,u-x),a=Math.cos(t),b=Math.sin(t);
        const label=(s,h,d=0)=>{
          const r=-.562-.082*(h-2.636)+d;
          return P(x+a*r-b*(s+.319),y+b*r+a*(s+.319),h);
        };
        m.stem(label(0,1.812),label(0,2.942),.04,.043,HOME.honey,M.plank,4);
        const face=(s,h,d)=>m.quad(label(-s,2.954-h,d),label(s,2.954-h,d),label(s,2.954+h,d),label(-s,2.954+h,d),d>.04?HOME.ivory:glaze,M.flat);
        face(.262,.331,.032);face(.225,.251,.048);
        for(const s of [-1,1]){
          m.quad(label(-.262,2.954+s*.331,.032),label(.262,2.954+s*.331,.032),label(.262,2.954+s*.331,-.037),label(-.262,2.954+s*.331,-.037),HOME.wood,M.plank);
          m.quad(label(s*.262,2.623,.032),label(s*.262,3.285,.032),label(s*.262,3.285,-.037),label(s*.262,2.623,-.037),HOME.wood,M.plank);
        }
        face(.262,.331,-.037);
        for(let j=0;j<=i;j++){
          const s=(j-i*.5)*.082;
          m.quad(label(s-.017,2.782,.059),label(s+.017,2.782,.059),label(s+.017,3.126,.059),label(s-.017,3.126,.059),HOME.dark,M.flat);
        }
        if(!aquatic)for(let j=0;j<11;j++){
          const q=i*11+j,p=strip(j*1.463+H(q,7),1.822,.494+H(q,1)*.361),r=.023+.041*H(q,5);
          const k=(u,v)=>[p[0]+r*u,p[1]+r*v,p[2]],top=[p[0],p[1],1.928+.075*H(q,4)];
          const col=j%4===0?'#b39569':pot?.wet?'#302b2a':'#8c6346';
          m.tri(k(-1,0),k(.32,1),top,col,M.flat);
          m.tri(k(.32,1),k(1,-1),top,col,M.flat);
          m.tri(k(1,-1),k(-1,0),top,col,M.flat);
        }
        if(plant?.rare&&CITY)CITY.specimen(m,plant,pot.stage,x,y,Z[1]+1.846,t);
        else if(plant&&Pt.lifePlant)Pt.lifePlant(m,plant,pot.stage,x,y,Z[1]+1.846,i*3+1,.711);
        m.pk(0);
      });
    }
    pod('bedroom',({P,pad,B,CY})=>{
      m.pk(166);
      for(const x of [2.635,4.739])for(const y of [-1.99,1.594]){
        CY(x,y,0,1.35,.103,.124,HOME.wood,M.plank,6);
        CY(x,y,.133,.306,.131,.136,HOME.copper,M.metal,6);
      }
      pad(2.407,-2.307,5.012,1.856,.499,1.213,HOME.wood,M.plank);
      pad(2.425,-2.267,4.986,1.816,1.166,1.87,HOME.ivory);
      pad(2.397,-2.31,4.021,1.849,1.511,2.247,'#ad6357');
      pad(3.664,-2.313,4.02,1.854,1.972,2.353,'#d49476');
      // 被面缝补花与滚边只铺在软垫内部，避开床头和躺下时的肩线。
      for(let j=0;j<7;j++){
        const y=-1.749+j*.507;
        const pt=(u,v,lift=0)=>P(3.174+u,y+v,2.254+lift);
        for(const sign of [-1,1]){
          const x=sign*.194;
          m.quad(pt(x-.155,0),pt(x,.166),pt(x+.155,0),pt(x,-.166),j%2?'#d59675':'#e1ac81',M.cloth);
          m.quad(pt(x-.079,0,.006),pt(x,.081,.006),pt(x+.079,0,.006),pt(x,-.081,.006),HOME.ivory,M.cloth);
        }
      }
      for(const s of [-1,1]){
        pad(4.113,.943*s-1.034,4.876,.943*s+.596,1.807,2.551,'#f4e5c9',M.cloth,.275);
        B(2.677,1.921*s-.264,3.669,1.921*s-.178,2.21,2.243,HOME.ivory,M.cloth);
      }
      pad(4.937,-2.299,5.126,1.842,.411,3.876,HOME.dark,M.plank);
      pad(4.859,-2.118,4.97,1.671,2.248,3.677,'#649087');
      for(let i=-2;i<=2;i++)m.disc(...P(4.843,i*.731-.217,3.037),.051,'u',HOME.copper,M.metal,6);
      m.pk(0);
      // 另一侧是浴室的斜门，床头柜只置于靠窗一侧。
      {
        const v=-3.012;
        pad(3.517,v-.509,4.288,v+.509,.174,2.047,HOME.wood,M.plank);
        pad(3.483,v-.54,4.32,v+.54,2.03,2.274,HOME.honey,M.plank);
        for(const ht of [.703,1.55])m.disc(...P(3.505,v,ht),.069,'u',HOME.copper,M.metal,7);
        CY(3.841,v,2.27,2.395,.204,.176,HOME.oxide,M.metal,7);
        CY(3.841,v,2.37,2.938,.053,.055,HOME.copper,M.metal,6);
        CY(3.841,v,2.903,3.51,.345,.219,HOME.ivory,M.cloth,8);
        CY(3.841,v,2.879,2.945,.357,.357,HOME.copper,M.metal,8);
      }
      // 靠墙收窄的衣柜侧面避开浴室门，双扇各有一片相向开合的铜叶。
      pad(-.104,-4.911,2.659,-4.007,.046,7.335,HOME.dark,M.plank);
      for(const s of [-1,1]){
        const x=1.278+.633*s;
        B(x-.602,-4.05,x+.602,-3.946,.41,7.199,HOME.wood,M.plank);
        for(const z of [.72,3.761])B(x-.521,-3.969,x+.521,-3.926,z,z+2.87,'#a16c46',M.plank);
        leafClasp(m,(f,h,k)=>P(f,-3.91+k,h),1.278+s*.161,3.639,.082,.328,.04,-.06*s,HOME.copper);
      }
    });
    pod('laundry',({B,CY,P,pad})=>{
      m.pk(167);
      basin(m,P,2.694,0,1.163,2.224,HOME.wood,'#9ac9cf',M.water);
      for(let k=0;k<5;k++)m.ball(...P(2.263+(k%3)*.37,(k-2)*.26,2.01),.188,.231,'#ecf1e9',M.flat,4,7);
      m.pk(0);
      // 晾衣杆在窗边，从两根挂绳落下，中间走道不再横穿整排布。
      pad(.62,-3.523,1.776,-2.796,.15,3.17,HOME.wood,M.plank);
      if(cut?.lv===1)return;
      for(const x of [-2.71,2.71])CY(x,-2.437,9.412,10.928,.03,.03,HOME.copper,M.metal,5);
      beam(m,P(-2.865,-2.437,9.461),P(2.865,-2.437,9.461),.064,.107,HOME.wood);
      for(let k=0;k<5;k++){
        const x=-2.566+k*1.046,h=6.194+H(k,43)*1.152,c=['#cfcdad','#79a29b','#c28170','#eee0c6','#7b8c93'][k];
        const pt=(t,z)=>P(x+t*.849,-2.466+.085*Math.cos(t*10+k),z);
        for(let j=0;j<7;j++){
          const a=j/7,b=(j+1)/7;
          m.quad(pt(a,h),pt(b,h),pt(b,9.495),pt(a,9.495),c,M.cloth);
        }
        for(const a of [.16,.69])B(x+a,-2.612,x+a+.072,-2.329,9.119,9.618,HOME.honey,M.plank);
      }
    });
    if(!o.focus && showLv(cut,2))watchBirds(m,o);
    // 码头：热气球
    if(!o.focus && showLv(cut,1))travelBalloon(m,o);
    addFurniture(m,o,show);
  }
  // 整岛视图把能移动的陈设单独上传。单间、剖面和整岛沿用相同变换和拾取编号。
  function furnitureMesh(o) {
    const m=new Mesh();
    addFurniture(m,o,id=>RM[id]);
    return m;
  }
  function addFurniture(m,o,show){
    // 拖拽物只在动态批次出现一次。按房间分组后仍然使用背包中原始的拾取编号。
    if (o.furn && PP.FURN) {
      const groups=new Map();
      o.furn.forEach((it,i)=>{
        const id=it.room || 'living';
        if(i===o.skip || !show(id))return;
        if(!groups.has(id))groups.set(id,[]);
        groups.get(id).push(it);
      });
      for(const [id,items] of groups)inFrame(m,frameOf(id),()=>PP.FURN.build(m,items,{
        S:FS,zOf:()=>Z[roomLv(id)],pinkBed:o.pinkBed,idx:it=>o.furn.indexOf(it)
      }));
    }
  }
  // ---------- 外面挂着的东西 ----------
  const WING_ROOTS = [[2.4, 8.2, Math.PI * 0.92], [44.4, 10.8, -0.08]]; // 东边那根往外挪一格，不戳进浴室 // 西边那根原来正好挡在工作间去葡萄架的门口
  // 朝外歪的墙：越往上越往外斜（只歪墙和屋顶，地板不动，所以照样能走）
  function leanWrap(m, z0, k, fn) {
    if (!k) return fn();
    const own = Object.prototype.hasOwnProperty.call(m, 'tri'), o = m.tri;
    m.tri = function (a, b, c, col, mat) { const T = (q) => { const dz = Math.max(0, q[2] - z0); return [q[0] + k[0] * dz, q[1] + k[1] * dz, q[2]]; }; return o.call(this, T(a), T(b), T(c), col, mat); };
    try { fn(); } finally { if (own) m.tri = o; else delete m.tri; }
  }
  // ---------- 植物：浮岛和植物长在一起 ----------
  // 爬山虎顺着墙往上爬、小树从台子边上斜着长出来、根和藤从底下垂下去、平屋顶和檐口上长草开花
  const LEAF = (o) => (o.season === 'autumn' ? ['#d8823a', '#c8582e', '#e0a040', '#8a9a3a'] : o.season === 'spring' ? ['#8cc06a', '#a8cc7c', '#74ac5e', '#f2cad6'] : ['#5f9a4c', '#78b25a', '#94c46a', '#548c46']);
  /* 这个点在不在某间屋子里面（爬藤、树叶不能长进屋里：墙外贴着别的房间或小隔间的地方，藤就不长） */
  // 先看藤茎的路径，再按叶面实际伸展距离留出墙脚、窗洞和座椅。
  function ivyBlocked(x,y,z,pad){
    if(z < 9 && (inMod(bower,x,y,-pad)||inMod(seaview,x,y,-pad)))return true;
    return ROOMS.some(r=>z>Z[r.lv]-.47 && z<Z[r.lv]+roomH(r)+.52 && inRoom(r,x,y,-pad));
  }
  function vine(m,o,pts,seed,r=.55) {
    const cols=LEAF(o);
    const bad=(q,pad=.052)=>ivyBlocked(q[0]+(m.ox||0),q[1]+(m.oy||0),q[2]+(m.oz||0),pad);
    pts = pts.filter((q) => !bad(q)); if (pts.length < 2) return;
    const sw0 = m.sway; m.sway = Math.max(sw0, 0.15); // 藤和叶子都轻轻摆（人能从垂下来的藤里穿过去）
    for (let i = 0; i + 1 < pts.length; i++) { const [a, b] = [pts[i], pts[i + 1]], t0 = i / pts.length, t1 = (i + 1) / pts.length; m.stem(a, b, 0.11 * (1 - t0 * 0.6), 0.11 * (1 - t1 * 0.6), i % 2 ? '#5a4a2a' : '#665434', 2); /* 圆圆的藤茎，越往上越细 */ }
    // 叶子一片一片贴着藤长，不是一团一团的球：每个节点一小簇，越往上越稀
    pts.forEach((q, i) => { const n = Math.round((5 + r * 8) * (1 - (i / pts.length) * 0.4)); for (let k = 0; k < n; k++) { const h1 = H(seed + i * 7, k), h2 = H(k + 3, seed + i), a = h1 * 6.2832, d = r * (0.3 + h2 * 0.9);
      const c = cols[Math.floor(H(seed, i * 11 + k) * cols.length)], up = H(i, k + seed);
      const lp = [q[0] + Math.cos(a) * d, q[1] + Math.sin(a) * d, q[2] + (up - 0.5) * r * 1.6]; if (bad(lp,.473)) continue;
      m.leaf(lp, a + (h2 - 0.5), 0.35 + up * 0.7, 0.42 + h1 * 0.22, shade(c, 0.78 + up * 0.35), 0.8); } });
    m.sway = sw0;
  }
  // 沿着一面墙往上爬：从地面起，左右摆着往上，越往上越散
  function ivyOnWall(m, o, p0, along, out, z0, hh, seed) {
    const pts = []; let x = 0;
    for (let k = 0; k <= 7; k++) { x += (H(seed, k) - 0.5) * 1.6; const t = k / 7; pts.push([p0[0] + along[0] * x + out[0] * 0.35, p0[1] + along[1] * x + out[1] * 0.35, z0 + hh * t]); }
    vine(m, o, pts, seed, 0.85); if (H(seed, 40) < 0.75) vine(m, o, pts.slice(2).map((q, i) => [q[0] + along[0] * (1 + i * 0.4), q[1] + along[1] * (1 + i * 0.4), q[2]]), seed + 5, 0.45);
  }
  /* 松树：笔直的树干，一层层往上收的针叶（0.40 树种随机） */
  function pine(m, o, u, v, z, h, seed) { m.stem([u, v, z - 0.3], [u, v, z + h], 0.32 * Math.min(1.3, h / 8), 0.06, '#5a4030', M.bark != null ? M.bark : M.plank); const N = Math.max(3, Math.round(h / 2.2)); for (let i = 0; i < N; i++) { const t = i / N, zz = z + h * (0.28 + t * 0.66), r = h * 0.3 * (1 - t * 0.8) + 0.4; m.foliage(u, v, zz, r, 0.75 + r * 0.18, ['#2f5a3a', '#3a6a44', '#467a4c'], 18, seed * 3 + i, 0.5); if (o.snow) m.ball(u, v, zz + 0.4, r * 0.8, 0.2, '#eef4fa', M.snow, 4, 9); } }
  function tree(m, o, u, v, z, h, seed, lean = 0.3, sp = 'oak') {
    if (sp === 'pine') return pine(m, o, u, v, z, h, seed);
    // 一棵树：树干分三四根枝，每根枝再分两根小枝；叶子一簇一簇包住枝头（簇压在枝上，不会飘在空中）；冬天是光秃秃的枝，雪积在枝的上面
    const cols = sp === 'birch' ? (o.season === 'autumn' ? ['#e8c048', '#f0d060', '#d8a838'] : ['#8ac06a', '#a0cc78', '#b4d888']) : sp === 'maple' ? (o.season === 'autumn' ? ['#d8402a', '#e86a3a', '#c83020', '#f09040'] : ['#5a9a4a', '#6aa858', '#4a8a3e']) : LEAF(o), bark = sp === 'birch' ? '#e6e2d8' : '#6a4a2e', bark2 = sp === 'birch' ? '#3a3430' : '#4e3622', R = (k) => H(seed, k), th = Math.max(h * 0.48, 10) /* 最低的枝杈要比人头高，走到树下不会被枝挡住 */, top = [u + lean * 1.2, v, z + th], g = Math.min(1.3, h / 8);
    const limb = (a, b, r0, r1, c1 = bark, c2 = bark2) => { /* 0.38：枝干是圆的（沿着枝的方向套圆环），不是一节节五棱柱 */ const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], n = 3; for (let k = 0; k < n; k++) { const t0 = k / n, t1 = (k + 1) / n, P0 = [a[0] + d[0] * t0, a[1] + d[1] * t0, a[2] + d[2] * t0], P1 = [a[0] + d[0] * t1, a[1] + d[1] * t1, a[2] + d[2] * t1]; m.stem(P0, P1, r0 + (r1 - r0) * t0, r0 + (r1 - r0) * t1, k % 2 ? c1 : c2, M.bark != null && c1 !== '#eef4fa' ? M.bark : M.plank); } };
    limb([u, v, z - 0.3], top, 0.5 * g, 0.3 * g);
    for (let k = 0; k < 4; k++) { const a = k * 1.57 + R(k) * 0.8; m.quad([u, v, z + 0.6], [u + 0.15, v, z + 0.6], [u + Math.cos(a) * 1.3 * g, v + Math.sin(a) * 1.3 * g, z - 0.3], [u + Math.cos(a) * 1.15 * g, v + Math.sin(a) * 1.15 * g, z - 0.3], bark2, 0); }
    const nb = h > 7 ? 4 : 3, tips = [], snow = !!o.snow, segs = [];
    for (let k = 0; k < nb; k++) { const a = (k / nb) * 6.2832 + R(k + 10) * 1.1, out = h * (0.15 + R(k + 20) * 0.08), up = h * (0.18 + R(k + 30) * 0.14), from = [top[0] - lean * 0.3 * (k / nb), top[1], top[2] - h * 0.08 * (k % 2)], mid = [from[0] + Math.cos(a) * out, from[1] + Math.sin(a) * out, from[2] + up];
      limb(from, mid, 0.24 * g, 0.12 * g); segs.push([from, mid]);
      for (const s2 of [-0.6, 0.6]) { const b2 = a + s2 + (R(k + 40) - 0.5) * 0.4, tip = [mid[0] + Math.cos(b2) * h * 0.1, mid[1] + Math.sin(b2) * h * 0.1, mid[2] + h * (0.06 + R(k + 50) * 0.08)]; limb(mid, tip, 0.11 * g, 0.05 * g); segs.push([mid, tip]); tips.push(tip); } }
    const crown = [top[0] + lean * 0.6, top[1], top[2] + h * 0.42]; limb(top, crown, 0.22 * g, 0.08 * g); segs.push([top, crown]); tips.push(crown);
    if (snow) { // 雪积在每根枝的上面一条，枝杈里窝一小团
      for (const [a, b] of segs) limb([a[0], a[1], a[2] + 0.16 * g], [b[0], b[1], b[2] + 0.12 * g], 0.12 * g, 0.05 * g, '#eef4fa', '#dfe8f2');
      for (const [a] of segs) m.ball(a[0], a[1], a[2] + 0.18 * g, 0.26 * g, 0.16 * g, '#eef4fa', M.snow, 3, 6); }
    /* 0.38：浮岛上的树是神树，冬天也不掉叶子——叶簇照样在，顶上压一层薄雪 */
    // 叶簇：中心压在枝头往下一点，半径盖过小枝，所以簇和枝连在一起
    return tips.map((t, k) => { const last = k === tips.length - 1, rr = h * (last ? 0.2 : 0.14 + R(k + 60) * 0.04); m.foliage(t[0], t[1], t[2] - rr * 0.15, rr, rr * 0.82, cols, 40, seed * 3 + k, 0.5); if (snow) m.ball(t[0], t[1], t[2] + rr * 0.45, rr * 0.7, rr * 0.28, '#eef4fa', M.snow, 4, 9); return [t[0], t[1], t[2] - rr * 0.15, rr]; });
  }
  // 垂下去的根 / 藤：从一个点往下荡
  function dangle(m, o, u, v, z, len, seed, green = true) {
    const pts = []; for (let k = 0; k <= 6; k++) pts.push([u + Math.sin(k * 0.9 + seed) * 0.5, v + Math.cos(k * 0.7 + seed) * 0.4, z - len * k / 6]);
    if (green) vine(m, o, pts, seed, 0.38); else { const sw0 = m.sway; m.sway = Math.max(sw0, 0.15); /* 垂下来的根：会摆，人能穿过去 */ for (let i = 0; i + 1 < pts.length; i++) m.quad(pts[i], [pts[i][0] + 0.12, pts[i][1], pts[i][2]], [pts[i + 1][0] + 0.1, pts[i + 1][1], pts[i + 1][2]], pts[i + 1], '#5a4028', 0); m.sway = sw0; }
  }
  /* 守护树：浮岛背后（西北角）一棵很老很老的大树，浮岛就是贴着它长起来的——
     几股树干拧在一起往上长，树冠撑在屋顶上面；粗根抓着船体边沿翻下去，一直垂到岛底下的云里；
     有两条根顺着地面爬到圆塔脚下，又绕着塔壁往上爬（像《天空之城》里树和城长在一起，但这是我们自己的树） */
  const GTREE = { u: 4.2, v: -4.6, z: HT };
  function giantTree(m, cut, o) {
    const { u, v, z } = GTREE, snow = o.snow, cols = LEAF(o), bark = '#6b5442', bark2 = '#57432f', mossC = '#6f8f4e', R = (k) => H(k * 1.7 + 3, 9.1);
    const seg = (a, b, r0, r1, col) => { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(d[0], d[1], d[2]) || 1, n = Math.max(2, Math.ceil(L / 1.6)); for (let k = 0; k < n; k++) { const t0 = k / n, t1 = (k + 1) / n, P0 = [a[0] + d[0] * t0, a[1] + d[1] * t0, a[2] + d[2] * t0], P1 = [a[0] + d[0] * t1, a[1] + d[1] * t1, a[2] + d[2] * t1], rr = r0 + (r1 - r0) * t0;
      if (Math.abs(d[2]) / L > 0.7) m.cyl((P0[0] + P1[0]) / 2, (P0[1] + P1[1]) / 2, Math.min(P0[2], P1[2]), Math.max(P0[2], P1[2]) + rr * 0.3, rr, rr * 0.96, k % 3 ? col : bark2, M.plank, 9, false);
      else { const ux = -d[1] / L, uy = d[0] / L; m.quad([P0[0] - ux * rr, P0[1] - uy * rr, P0[2] + rr * 0.6], [P0[0] + ux * rr, P0[1] + uy * rr, P0[2] + rr * 0.6], [P1[0] + ux * rr, P1[1] + uy * rr, P1[2] + rr * 0.6], [P1[0] - ux * rr, P1[1] - uy * rr, P1[2] + rr * 0.6], col, M.plank); for (const sd of [-1, 1]) m.quad([P0[0] + sd * ux * rr, P0[1] + sd * uy * rr, P0[2] + rr * 0.6], [P1[0] + sd * ux * rr, P1[1] + sd * uy * rr, P1[2] + rr * 0.6], [P1[0] + sd * ux * rr * 0.8, P1[1] + sd * uy * rr * 0.8, P1[2] - rr * 0.5], [P0[0] + sd * ux * rr * 0.8, P0[1] + sd * uy * rr * 0.8, P0[2] - rr * 0.5], bark2, M.plank); } } };
    const curve = (pts, r0, r1, col = bark) => { for (let i = 0; i + 1 < pts.length; i++) seg(pts[i], pts[i + 1], r0 + (r1 - r0) * i / (pts.length - 1), r0 + (r1 - r0) * (i + 1) / (pts.length - 1), col); };
    // 三股树干拧着往上
    const TOP = z + 56;
    for (let s2 = 0; s2 < 3; s2++) { const pts = []; for (let k = 0; k <= 12; k++) { const t = k / 12, a = s2 * 2.094 + t * 2.6, r = 2.0 * (1 - t * 0.55); pts.push([u + Math.cos(a) * r - t * 2.2, v + Math.sin(a) * r - t * 2.6, z + t * (TOP - z)]); } curve(pts, 2.1, 0.8, s2 === 1 ? '#735b47' : bark); }
    for (let k = 0; k < 14; k++) { const a = k * 1.3, zz = z + 2 + k * 2.2; m.blob(u + Math.cos(a) * 2.2 - (zz - z) * 0.055, v + Math.sin(a) * 2.2 - (zz - z) * 0.065, zz, 0.6, 0.35, mossC, M.grass, k); } // 树皮上一块块苔藓
    // 板根：树脚往四周撑开
    for (let k = 0; k < 7; k++) { const a = k * 0.9 + 0.3, L = 4 + R(k) * 3; curve([[u + Math.cos(a) * 1.2, v + Math.sin(a) * 1.2, z + 3.5], [u + Math.cos(a) * L * 0.6, v + Math.sin(a) * L * 0.6, z + 1.2], [u + Math.cos(a) * L, v + Math.sin(a) * L, z - 0.6]], 0.9, 0.35); }
    // 大枝：往外、往上撑开，枝头是一团团叶子（树冠在屋顶上面，不往塔和烟囱那边伸）
    const tips = [];
    for (let k = 0; k < 9; k++) { const a = -2.9 + k * 0.62 + R(k + 5) * 0.3, z0 = z + 34 + k * 2.2, L = 12 + R(k + 7) * 6, base = [u - (z0 - z) / (TOP - z) * 2.2, v - (z0 - z) / (TOP - z) * 2.6, z0], mid = [base[0] + Math.cos(a) * L * 0.55, base[1] + Math.sin(a) * L * 0.55, z0 + 4 + R(k) * 3], tip = [base[0] + Math.cos(a) * L, base[1] + Math.sin(a) * L, z0 + 7 + R(k + 2) * 5];
      curve([base, mid, tip], 0.75, 0.25); tips.push(tip, mid); }
    tips.push([u - 2.2, v - 2.6, TOP + 3]);
    tips.forEach((t, k) => { const rr = k === tips.length - 1 ? 9 : k % 2 ? 5.6 : 7.4; m.foliage(t[0], t[1], t[2], rr, rr * 0.7, o.season === 'autumn' ? cols : ['#4f8a44', '#5e9a4c', '#6aa858', '#3f7a3c'], 70, k * 7 + 3, 0.9); });
    // 粗根：顺着船体顶面爬到边上，翻下去，一路垂到岛底下
    const edge = (a) => { let r = 2; while (r < 30 && inPoly(u + Math.cos(a) * r, v + Math.sin(a) * r, 0)) r += 0.5; return r; };
    for (let k = 0; k < 6; k++) { const a = -2.9 + k * 0.5, e = edge(a) + 0.6, x = u + Math.cos(a) * e, y = v + Math.sin(a) * e, len = 18 + R(k + 30) * 16;
      curve([[u + Math.cos(a) * 1.4, v + Math.sin(a) * 1.4, z + 1], [x - Math.cos(a) * 1.2, y - Math.sin(a) * 1.2, z + 0.2], [x, y, z - 2], [x + Math.cos(a) * 1.2, y + Math.sin(a) * 1.2, z - 9], [x + Math.cos(a) * 1.6 + Math.sin(k) * 1.4, y + Math.sin(a) * 1.6, z - 9 - len * 0.5], [x + Math.cos(a) * 1.2, y + Math.sin(a) * 1.2 + Math.cos(k) * 1.2, z - 9 - len]], 0.75, 0.2);
      for (let j = 0; j < 3; j++) dangle(m, o, x + Math.cos(a) * 1.4 + (j - 1) * 0.7, y + Math.sin(a) * 1.4, z - 12 - j * 4, 10 + R(k + j) * 12, k * 3 + j, j === 1); }
    // 两条根爬到圆塔（门厅）脚下，绕着塔壁往上爬（避开门洞那一侧）
    for (const [a0, turn] of [[-2.36, 0.9], [-1.75, -0.5]]) { const pts = [[u, v, z + 1.5]]; const A0 = [12 + Math.cos(a0) * 8.9, 12 + Math.sin(a0) * 8.9]; pts.push([(u + A0[0]) / 2, (v + A0[1]) / 2, z + 0.4]); for (let k = 0; k <= 8; k++) { const t = k / 8, a = a0 + turn * t; pts.push([12 + Math.cos(a) * 8.95, 12 + Math.sin(a) * 8.95, z + 1 + t * 15]); } /* 爬到二层楼板下面为止，不钻进二层的小隔间 */ curve(pts, 0.6, 0.22); }
  }
  /* 林子：岛的外沿一圈种上树（后面那半圈多、前面少，不挡着看浮岛），树下有蕨和小灌木 */
  function forest(m, cut, o) {
    const pts = deckEdge(64, 0, true);
    pts.forEach(([pu, pv], i) => { const a = Math.atan2(pv - CEN[1], pu - CEN[0]), u = CEN[0] + (pu - CEN[0]) * 0.93, v = CEN[1] + (pv - CEN[1]) * 0.93, back = Math.sin(a + 0.8) < 0.25; if (!back && i % 3) return;
      if (ROOMS.some((r) => r.lv <= 2 && inRoom(r, u, v, -3)) || MODS.some((q) => inMod(q, u, v, -2.2)) || inLake(u, v, -3) || PASS.some((p) => { const b = wBox(p.F, p.r); return u > b[0] - 3 && u < b[2] + 3 && v > b[1] - 3 && v < b[3] + 3; }) || Math.hypot(u - GTREE.u, v - GTREE.v) < 8) return;
      if (H(i, 41) < 0.35) return; const h = 9 + H(i, 42) * 6; if (ROOMS.some((r) => r.lv <= 2 && inRoom(r, u, v, -(h * 0.5 + 1.5)))) return; /* 树冠不伸进房子 */ tree(m, o, u, v, HT, h, i * 13 + 5, (H(i, 43) - 0.5) * 0.6);
      for (let k = 0; k < 3; k++) { const x = u + (H(i, k + 50) - 0.5) * 4, y = v + (H(k, i + 50) - 0.5) * 4; if (!inPoly(x, y, 0.5) || roomAt(x, y, 1)) continue; P2().bush ? P2().bush(m, x, y, HT, 0.5 + H(i, k) * 0.4, LEAF(o), i + k, true) : m.foliage(x, y, HT + 0.6, 0.7, 0.6, LEAF(o), 12, k); } });
  }
  /* 植物：岩顶外沿一圈林子（避开码头、花廊、出水口和树根），小屋墙上的爬藤，回廊外沿垂下来的藤 */
  function plants(m, cut, o) {
    if (cut && cut.lv < 1) return;
    /* 0.38：树不再整整齐齐围岛一圈——按「一片片小树林 + 中间的空地」随机长：低频起伏决定哪儿是林子，林子里几棵挤在一起、高矮不一，空地上偶尔一棵孤树 */
    if (CITY && !cut) { const grove = (u, v) => Math.sin(u * 0.19 + 1.3) * Math.cos(v * 0.23 - 0.7) + Math.sin((u + v) * 0.11 + 2.1) * 0.6, placed = [];
      const busyAt = (u, v, pad) => (CITY.BUSY || []).some(([bu, bv, br]) => Math.hypot(u - bu, v - bv) < br + pad) || (CITY.FLAT || []).some((q) => u > q[0] - pad && u < q[2] + pad && v > q[1] - pad && v < q[3] + pad) || (CITY.inPond && CITY.inPond(u, v, pad + 1)) || ROOMS.some((q) => q.lv === 1 && inRoom(q, u, v, -pad - 1)) || ROOT_DEG.some((d) => { const a = d * D2R, du = u - TC[0], dv = v - TC[1], along = du * Math.cos(a) + dv * Math.sin(a), side = Math.abs(-du * Math.sin(a) + dv * Math.cos(a)); return along > 8 && side < 2.2; });
      const EG = o.eco && o.eco.grove; PP.FORT && (PP.FORT.GROVE_XY = placed); for (let k = 0; k < 300 && placed.length < 40; k++) { const t = H(k, 3) * 6.2832, rim = CITY.rimR(t), r0 = Math.max(15, CITY.basR(t) - 5), r = r0 + Math.sqrt(H(k, 5)) * Math.max(0.5, rim - 1.2 - r0), /* 只长在外圈（靠岛边那一带，但不排成一圈）：里面是走路、去花廊的地方 */ u = TC[0] + Math.cos(t) * r, v = TC[1] + Math.sin(t) * r, g = grove(u, v);
        if (g < 0.15 && H(k, 7) > 0.08) continue; const h = 6 + H(k, 42) * 8 * (g > 0.6 ? 1.2 : 0.8), pad = h * 0.22 + 2.5;
        if (busyAt(u, v, pad) || placed.some(([x, y, hh]) => Math.hypot(x - u, y - v) < (hh + h) * 0.16 + 1.6)) continue;
        const zg = r < CITY.basR(t) ? CITY.GT : 0.4, gi = placed.length, gl = EG ? EG[gi] : gi < 26 ? 0.8 : 0; placed.push([u, v, h]);
        /* 0.39 每个位置上的树有自己的年纪（PP.ECO）：0 = 这儿还没长树，-1 = 老树倒了（倒木长苔长蘑菇），其余按长到几成画：小树苗、小树、大树 */
        if (!gl) continue;
        if (gl === -2) { m.stem([u, v, zg - 0.2], [u + 0.2, v, zg + h * 0.45], 0.5, 0.25, '#2a2420', M.bark != null ? M.bark : M.plank, 10); m.stem([u + 0.1, v, zg + h * 0.3], [u + 1.2, v + 0.4, zg + h * 0.42], 0.15, 0.05, '#2a2420', M.plank, 6); continue; } // 雷劈过的焦黑树桩
        if (gl < 0) { const a = H(k, 47) * 6.28, L2 = h * 0.55, e2 = [u + Math.cos(a) * L2, v + Math.sin(a) * L2, zg + 0.35]; m.stem([u, v, zg + 0.45], e2, 0.5, 0.35, '#5a4a38', M.bark != null ? M.bark : M.plank, 10); m.moss([(u + e2[0]) / 2, (v + e2[1]) / 2, zg + 0.8], [0, 0, 1], 0.7, 0.22, k); for (let j = 0; j < 4; j++) { const f = 0.2 + j * 0.2, x = u + (e2[0] - u) * f + 0.4, y = v + (e2[1] - v) * f; m.cyl(x, y, zg + 0.3, zg + 0.75, 0.05, 0.04, '#e8dcc0', M.flat, 6); m.ball(x, y, zg + 0.78, 0.16, 0.08, j % 2 ? '#b84a32' : '#a8784a', M.flat, 4, 8); } continue; }
        const hh = h * (0.12 + 0.88 * gl);
        if (hh < 4.5) { m.stem([u, v, zg], [u + 0.1, v, zg + hh], 0.12 * (hh / 4) + 0.04, 0.03, '#6a4a2e', M.plank, 6); m.foliage(u + 0.1, v, zg + hh * 0.8, 0.4 + hh * 0.18, 0.35 + hh * 0.15, LEAF(o), 14, k, 0.42); if (o.snow) m.ball(u + 0.1, v, zg + hh, 0.35, 0.12, '#eef4fa', M.snow, 4, 8); continue; } // 小树苗
        const GS = o.eco && o.eco.gsp && o.eco.gsp[gi]; tree(m, o, u, v, zg, hh * (GS ? GS[2] : 1), k * 13 + 5, GS ? GS[1] : (H(k, 43) - 0.5) * 0.6, GS ? GS[0] : 'oak');
        for (let j = 0; j < 2; j++) if (H(k, 44 + j) < 0.55) { const x = u + (H(k, 50 + j) - 0.5) * 4, y = v + (H(k, 60 + j) - 0.5) * 4; if (!busyAt(x, y, 0.5)) P2().bush && P2().bush(m, x, y, zg, 0.45 + H(k, j) * 0.4, LEAF(o), k + j, true); } } }
    for (const r of ROOMS) { if (!r.pod || r.noShell || (cut && cut.lv < r.lv)) continue; const z0 = Z[r.lv]; for (let k = 0; k < 2; k++) { const a = (r.deg + (k ? 50 : -50)) * D2R, cu = r.c[0] + Math.cos(a) * (r.c[2] + 0.15), cv = r.c[1] + Math.sin(a) * (r.c[2] + 0.15); if(!cut||cut.lv!==r.lv||attached(cut,r,Math.cos(a),Math.sin(a)))ivyOnWall(m, o, [cu, cv], [-Math.sin(a), Math.cos(a)], [Math.cos(a), Math.sin(a)], z0, (7 + H(k, r.id.length) * 3) * (o.eco ? 0.55 + 0.6 * o.eco.vine : 1), r.id.length * 7 + k); } } // 藤蔓按年头越爬越高
    if (!o.snow) for (const lv of [2, 3]) { if (cut && cut.lv < lv) continue; for (let k = 0; k < 10; k++) { const a = k * 0.63 + lv, rr = GAL[lv] - 0.2; dangle(m, o, TC[0] + Math.cos(a) * rr, TC[1] + Math.sin(a) * rr, Z[lv] - 0.8, 3 + H(k, lv) * 5, k + lv * 10, true); } }
  }
  // 斜插小屋外面的东西：底下两根斜撑、窗台里的小摆设（屋子本身按普通房间画）
  function hutExtras(m, cut, o) {
    for (const r of HUTS) { if (!showLv(cut, r.lv) || o.focus && r.id!==o.focus) continue; inFrame(m, r, () => { const [a, b, c, d] = r.r, z = Z[r.lv];
      // 柱的重量经双肋落回圆屋。上一层的支点贴近楼板，避免刺进楼下房间。
      if(!o.focus && r.lv>1)for(const v of [b+.31,d-.31]){
        const end=[a+.1,v,z-1.15];
        const blocked=ROOMS.some(q=>q.lv===r.lv-1 && inRoom(q,...toW(r,a+.94,v),-.32));
        const ht=blocked?1.79:3.65;
        m.box(a-.018,v-.139,z-ht-.169,a+.223,v+.139,z-1.131,HOME.wood,M.plank);
        beam(m,[c-.24,v,z-1.17],[a+.1,v,z-ht],.123,.287,HOME.dark);
        beam(m,[c+.11,v,z-1.23],end,.167,.235,HOME.wood);
        m.box(c-.47,v-.176,z-1.511,c-.28,v+.176,z-.93,HOME.copper,M.metal);
      }
      if(!o.focus)m.box(a,b,z-1.2,c,d,z-1,HOME.dark,M.plank);
      const cv = (b + d) / 2, use = r.use;
      if (hutInterior(m, r, z, a, b, c, d, cut)) { m.pk(0); return; }
      if (use === 'sit') { m.box(c - 1.3, b + 0.4, z, c - 0.35, d - 0.4, z + 1.6, '#a8784a', M.plank); m.box(c - 1.2, b + 0.5, z + 1.6, c - 0.4, d - 0.5, z + 2, '#e8a0b0', M.cloth); m.box(c - 1.1, cv - 0.6, z + 2, c - 0.5, cv + 0.6, z + 2.8, '#f6e0a0', M.cloth); }
      else if (use === 'read') { m.box(c - 1.3, b + 0.4, z, c - 0.35, d - 0.4, z + 6, '#7a5030', M.plank); for (let i = 0; i < 2; i++) for (let j = 0; j < 4; j++) m.box(c - 1.25, b + 0.6 + j * (d - b - 1.2) / 4, z + 1 + i * 2.6, c - 0.5, b + 0.9 + j * (d - b - 1.2) / 4, z + 2.8 + i * 2.6, ['#c85a4a', '#5a8ad8', '#e8c860', '#7fc8a8'][(i + j) % 4], 0); }
      else if (use === 'drink') { m.box(c - 1.3, b + 0.4, z, c - 0.35, d - 0.4, z + 4.4, '#c8a878', M.plank); m.cyl(c - 0.8, cv, z + 4.4, z + 5.6, 0.4, 0.35, '#f4f0e8', 0, 8); m.cyl(c - 0.8, cv + 0.9, z + 4.4, z + 5, 0.3, 0.25, '#e8a0b0', 0, 8); }
      else { m.box(c - 1.3, b + 0.4, z, c - 0.35, d - 0.4, z + 2.6, '#8a5a3a', M.plank); m.box(c - 1.2, b + 0.6, z + 2.6, c - 0.4, cv, z + 4, '#a8784a', M.plank); m.cyl(c - 0.8, d - 1, z + 2.6, z + 4.2, 0.45, 0.45, '#8a5a3a', M.plank, 8); } m.pk(0);
    }); }
  }
  /* 每个小隔间按名字单独布置：东西都靠尽头墙（c 那边）和两侧墙的后半段，门口（a 那边）进来的路空着；外面窗下挂花箱、门边一盏小灯 */
  function hutInterior(m, r, z, a, b, c, d, cut) {
    const cv = (b + d) / 2, W = d - b, nm = r.nm, B = (...x) => m.box(...x), CY = (...x) => m.cyl(...x);
    const WOODc = '#a8784a', DK = '#5a3a24', CL = ['#ae6352','#57788c','#c69949','#708978','#816979','#bd8057'];
    // 外面：尽头墙外的花箱 + 门边小灯（从屋里看不到，从外面看小屋更精致）
    const k = HUTS.indexOf(r);
    if (fixtureVisible(cut,r,'flowers')) {
    m.pk(430 + k);
    B(c+.25,cv-1.1,z+3.6,c+.72,cv+1.1,z+4.16,'#995535',M.plank);
    B(c+.27,cv-1.14,z+4.08,c+.76,cv+1.14,z+4.2,'#ce8e51',M.plank);
    B(c+.37,cv-1.04,z+4.2,c+.69,cv+1.04,z+4.23,'#533526',M.flat);
    for (const y of [cv-.83,cv+.83]) {
      B(c+.26,y-.055,z+3.5,c+.748,y+.055,z+4.08,'#514339',M.metal);
      m.stem([c+.28,y,z+2.91],[c+.68,y,z+3.57],.047,.047,'#614538',M.metal,5);
      m.stem([c+.74,y,z+3.85],[c+.766,y,z+3.85],.05,.042,'#e6ab55',M.metal,6);
    }
    }
    if (fixtureVisible(cut,r,'wall')) {
    m.pk(410 + k);
    // 青铜提灯，背板和挂臂接到墙面。上下收口压住玻璃，留出窗框的宽度。
    const lx=a+.59, ly=d+.49, bronze='#574235', brass='#dda85d';
    B(lx-.12,d+.22,z+6.72,lx+.12,d+.31,z+7.55,bronze,M.metal);
    B(lx-.045,d+.28,z+7.37,lx+.045,ly+.04,z+7.49,brass,M.metal);
    CY(lx,ly,z+7.11,z+7.46,.045,.045,bronze,M.metal,6);

    lantern(m,lx,ly,z+6.55,.182,.366);
    }
    m.pk(110 + k);
    // 这两间小仓里，三格物料架止于窗台下方，给两面窗帘和背后的踢脚线留空。
    const shelf=(u0,u1,v0,v1,fn)=>{
      for(const u of [u0,u1-.082])B(u,v0,z,u+.082,v1,z+3.624,DK,M.plank);
      for(let i=0;i<3;i++){
        const h=z+.226+i*1.099;
        B(u0+.082,v0,h,u1-.082,v1,h+.12,WOODc,M.plank);
        fn(h+.12,i);
      }
    };
    const P=(x,y,h)=>[x,y,z+h],pad=(...args)=>upholstered(m,P,...args);
    const color=roomColor(r);
    // 矮柜前沿朝读者，背后给窗帘和踢脚线留出厚度。
    const volumes=(x,y,w,across)=>{
      const F=PP.FURN;
      F.fixed.sillCase(new F.TM(m,across?x+w:x,y,across?2:1,z),w,across?7:4);
    };
    const readingLamp=(u,v,base,top,w)=>{
      const foot=(x,y,h)=>P(u+x,v+y,base+h);
      vessel(m,foot,[[w*.548,0],[w*.578,.097,HOME.oxide,M.metal],[w*.48,.158,HOME.copper,M.metal],
        [.071,.213,color],[.046,top-base-.522,HOME.wood,M.plank],[.105,top-base-.47,HOME.copper,M.metal]],8);
      const light=(x,y,h)=>P(u+x,v+y,top+h);
      vessel(m,light,[[w,-.583],[w,-.496,HOME.copper],[w*.551,.289,HOME.lamp,M.cloth],
        [w*.543,.381,HOME.copper,M.metal],[.081,.452,color],[0,.495,HOME.copper]],10);
      CY(u,v,z+top-.573,z+top-.463,.205,.182,HOME.lamp,M.glow,9);
      for(let i=0;i<10;i+=2){
        const t=i*Math.PI/5,x=w*Math.cos(t),y=w*Math.sin(t);
        m.stem(light(x,y,-.497),light(x*.554,y*.554,.319),.013,.012,HOME.honey,M.metal,4);
      }
    };
    switch (nm) {
      case '起居室的小凸窗间': {
        const F=PP.FURN;
        F.fixed.windowSeat(new F.TM(m,c-.905,cv,1,z),W,'#c68473');
        const u=c-2.4,v=d-.941;
        CY(u,v,z,z+2.2,.117,.083,HOME.dark,M.plank,7);
        CY(u,v,z+2.196,z+2.347,.598,.591,HOME.honey,M.plank,11);
        teacup(m,(x,y,h)=>P(u+x+.167,v+y+.046,2.347+h));
        B(u-.314,v-.298,z+2.35,u-.078,v+.239,z+2.48,HOME.green,M.cloth);
        B(u-.297,v-.272,z+2.38,u-.069,v+.238,z+2.447,HOME.ivory,M.flat);
        return true;
      }
      case '卧室的小书房': {
        pad(c-1.4,cv-1.4,c-.399,cv+1.384,2.8,3.1,HOME.wood,M.plank,.076);
        for(const x of [c-1.3,c-.511])for(const v of [cv-1.3,cv+1.247]){
          CY(x,v,z,z+2.812,.084,.102,HOME.dark,M.plank,7);
          CY(x,v,z+.07,z+.259,.097,.092,HOME.copper,M.metal,7,false);
        }
        readingLamp(c-.833,cv+.798,3.094,4.497,.347);
        B(c-1.287,cv-.543,z+3.112,c-.416,cv+.382,z+3.158,HOME.green,M.cloth);
        B(c-1.199,cv-.468,z+3.153,c-.558,cv+.127,z+3.218,HOME.ivory,M.flat);
        for(let i=0;i<5;i++)B(c-.708-.089*i,cv-.382,z+3.218,c-.697-.089*i,cv-.008-.157*H(i,3),z+3.23,'#8c7060',M.flat);
        m.stem(P(c-1.166,cv+.257,3.192),P(c-.643,cv+.219,3.192),.033,.031,HOME.wood,M.plank,6);
        for(let i=0;i<3;i++){
          const x=c-1.173+.037*(i%2),h=z+3.094+i*.224;
          B(x,cv-1.288,h,x+.533,cv-.764,h+.225,CL[i],M.cloth);
          B(x-.012,cv-1.262,h+.049,x+.511,cv-.755,h+.179,HOME.ivory,M.flat);
        }
        pad(c-2.6,cv-.501,c-1.823,cv+.489,1.758,2.113,HOME.clay);
        for(const x of [c-2.479,c-1.931])for(const v of [cv-.363,cv+.363])CY(x,v,z,z+1.822,.072,.078,HOME.dark,M.plank,6);
        volumes(c-2.201,d-.884,1.697,true);
        return true;
      }
      case '阁楼的观景窗': case '瞭望小屋': {
        const watch=nm==='瞭望小屋';
        pad(c-1.2,b+.407,c-.411,d-.409,0,1.713,HOME.wood,M.plank);
        pad(c-1.157,b+.46,c-.353,d-.461,1.687,2.045,color);
        if(watch){
          const x=c-2.0,y=d-1.169,head=P(x,y,3.663);
          for(let i=0;i<3;i++){
            const t=i*2.094;
            m.stem(P(x+Math.cos(t)*.768,y+Math.sin(t)*.768,.019),head,.052,.066,HOME.dark,M.plank,5);
          }
          const line=t=>P(x+t,y,3.862+t*.921);
          CY(x,y,z+3.576,z+3.848,.234,.154,HOME.copper,M.metal,7);
          m.stem(line(-.209),line(1.28),.083,.153,HOME.copper,M.metal,8);
          for(const t of [-.232,.026,.618,1.233])m.stem(line(t),line(t+.094),.159,.161,HOME.oxide,M.metal,7);
          m.disc(...line(-.239),.099,'u','#68a4a4',M.metal,8);
        }else{
          pad(c-1.124,b+.533,c-.42,b+1.414,2.017,2.523,'#cc8074');
          pad(c-1.114,d-1.438,c-.419,d-.531,2.017,2.317,HOME.ivory);
          const u=c-1.9,v=d-.9;
          CY(u,v,z,z+1.603,.443,.452,HOME.wood,M.plank,8);
          B(u-.307,v-.352,z+1.606,u+.283,v+.336,z+1.789,color,M.cloth);
          teacup(m,(x,y,h)=>P(u+x,v+y,1.79+h),1,.86);
        }
        if(attached(cut,r,0,-1)){
          B(c-2.606,b+.395,z+1.936,c-1.2,b+.413,z+3.832,HOME.wood,M.plank);
          const p=(u,h,d)=>P(c-1.903+u,b+.414+d,h+2.901);
          const face=(w,h,d,col)=>m.quad(p(-w,-h,d),p(w,-h,d),p(w,h,d),p(-w,h,d),col,M.flat);
          face(.71,.968,0,HOME.wood);face(.667,.892,.018,'#324860');
          const stars=[[-.51,.25],[-.32,.516],[-.104,.046],[.171,.264],[.32,-.146],[.517,-.331]];
          for(const [i,[x,y]] of stars.entries()){
            if(i){
              const [X,Y]=stars[i-1];
              m.quad(p(x-.009,y,.021),p(x+.009,y,.021),p(X+.009,Y,.021),p(X-.009,Y,.021),HOME.honey,M.metal);
            }
            m.quad(p(x,y-.106,.036),p(x-.036,y,.036),p(x,y+.106,.036),p(x+.036,y,.036),HOME.edge,M.glow);
          }
        }
        return true;
      }
      case '图书室的读书角': {
        const F=PP.FURN;
        F.fixed.readingChair(new F.TM(m,c-1.017,b+1.06,1,z),true);
        readingLamp(c-.983,b+2.154,.008,5.993,.394);
        volumes(c-.889,cv+.297,d-cv-.812,false);
        return true;
      }
      case '餐厅的茶水间': {
        m.pk(PK.coffee);
        PP.COFFEE3D.build(new PP.FURN.TM(m,CAFE.u,CAFE.v,CAFE.r,z,FS),{teaPK:110+k});
        return true;
      }
      case '工作间的零件仓': case '储藏间的腌菜间': { const jar = nm === '储藏间的腌菜间';
        for(const [v0,v1] of [[b+.425,b+.839],[d-.839,d-.425]])shelf(a+2.1,c-.441,v0,v1,(zz,k)=>{
          for(let i=0;i<3;i++){
            const x=a+2.209+i*(c-a-2.75)/3,v=(v0+v1)/2,side=v<cv?1:-1;
            const col=[HOME.clay,HOME.green,'#b69d5e','#95715d','#647f91'][(i+2*k)%5];
            if(jar){
              const u=x+.179;
              vessel(m,(f,s,h)=>[u+f,v+s,zz+h],[[.139,0],[.176,.107,col],[.181,.623,col],
                [.135,.746,HOME.ivory],[.173,.78,HOME.dark],[.168,.912,HOME.wood],[0,.92,HOME.honey]],7);
              B(u-.079,v+side*.16-.014,zz+.314,u+.079,v+side*.16+.014,zz+.521,HOME.ivory,M.cloth);
            }else{
              B(x,v0+.021,zz,x+.389,v1-.021,zz+.642,col,M.plank);
              B(x+.132,v+side*.19-.019,zz+.239,x+.273,v+side*.19+.019,zz+.418,HOME.copper,M.metal);
            }
          }
        });
        if(jar){
          for(let i=0;i<2;i++){
            const v=cv-.616+i*1.232;
            CY(c-.931,v,z,z+1.6,.491,.418,HOME.wood,M.plank,9);
            for(const h of [.146,1.203])CY(c-.931,v,z+h,z+h+.157,.489-h*.036,.489-h*.036,HOME.oxide,M.metal,7,false);
          }
        }else if(attached(cut,r,1,0)){
          // 齿轮与托钩都沿木墙竖挂，不穿出玻璃窗。
          B(c-.354,cv-.77,z+1.165,c-.286,cv+.731,z+3.011,HOME.wood,M.plank);
          for(const [x,h,rad] of [[-.313,2.093,.35],[.364,2.385,.234]]){
            const q=(k,d)=>P(c-.375,cv+x+Math.cos(k*Math.PI/10)*d,h+2.45*Math.sin(k*Math.PI/10)*d);
            for(let j=0;j<20;j++)m.quad(q(j,rad*.38),q(j+1,rad*.38),q(j+1,rad*(j%2?1:.844)),q(j,rad*(j%2?1:.844)),HOME.copper,M.metal);
            m.stem(P(c-.437,cv+x,h),P(c-.287,cv+x,h),rad*.41,rad*.36,HOME.oxide,M.metal,6);
          }
        }
        return true;
      }
      case '驾驶室的小画室': {
        const eu=c-1.1,ev=cv-.4;
        for (const dv of [-.6,.6])m.stem(P(eu+.067,ev+dv,.023),P(eu+.341,ev+dv*.3,5.798),.063,.053,HOME.wood,M.plank,5);
        m.stem(P(c-.476,ev,.031),P(eu+.313,ev,5.487),.07,.074,HOME.wood,M.plank,5);
        const pt=(u,h,d=0)=>P(eu+.207-d+h*.053,ev+u,h+3.563);
        B(eu-.041,ev-.948,z+2.225,eu+.276,ev+.948,z+2.401,HOME.wood,M.plank);
        const frame=(w,h,d,col)=>m.quad(pt(-w,-h,d),pt(w,-h,d),pt(w,h,d),pt(-w,h,d),col,M.cloth);
        frame(.9,1.198,.031,HOME.ivory);
        PP.FURN.landscape(m,(x,y,h)=>pt(.831*x,1.042*y,.041+.083*h),false);
        B(c - 0.9, d - 1.4, z + 2.4, c - 0.3, d - 0.3, z + 2.6, WOODc, M.plank); B(c - 0.85, d - 1.35, z, c - 0.41, d - 0.41, z + 2.4, DK, M.plank); for (let i = 0; i < 4; i++) CY(c - 0.6, d - 1.2 + i * 0.25, z + 2.6, z + 3.0, 0.1, 0.1, CL[i], 0, 6);
        CY(c - 1.0, b + .865, z, z + 2.4, .427, .435, WOODc, M.plank, 8); return true; }
      case '海图室': { B(c - 1.9, cv - 1.1, z + 3.0, c - .419, cv + 1.1, z + 3.3, DK, M.plank); for (const [uu, vv] of [[c - 1.8, cv - 1.0], [c - .536, cv - 1.0], [c - 1.8, cv + 1.0], [c - .536, cv + 1.0]]) B(uu - 0.1, vv - 0.1, z, uu + 0.1, vv + 0.1, z + 3, DK, M.plank);
        // 海图沿桌卷展开。水深线跟着每座岛的海岸走，避开航线、指北针和两边的轴头。
        const page=(x,y,h)=>P(c-1.137+x,cv+y,3.319+h);
        const ink=(u,v,h)=>page(.589*v,.841*u,h);
        const line=(u,v,x,y,k,col,h)=>{
          const s=k/Math.hypot(x-u,y-v),a=(y-v)*s,b=(u-x)*s;
          m.quad(ink(u+a,v+b,h),ink(x+a,y+b,h),ink(x-a,y-b,h),ink(u-a,v-b,h),col,M.flat);
        };
        const stroke=(u,v,width,height,k,col)=>{
          for(const s of [-1,1]){
            line(u-width,v+s*height,u+width,v+s*height,k,col,.013);
            line(u+s*width,v-height,u+s*width,v+height,k,col,.013);
          }
        };
        m.quad(page(-.614,-.906,0),page(.614,-.906,0),page(.614,.906,0),page(-.614,.906,0),'#f0dda9',M.flat);
        for(const s of [-1,1]){
          m.stem(page(-.578,s*.894,.078),page(.578,s*.894,.078),.063,.063,HOME.ivory,M.cloth,8);
          for(const a of [-1,1])
            m.stem(page(.568*a,s*.894,.078),page(.634*a,s*.894,.078),.069,.061,HOME.honey,M.plank,8);
        }
        stroke(0,0,.973,.978,.008,'#805e48');
        m.quad(ink(-.936,-.935,.013),ink(.936,-.935,.013),ink(.936,.935,.013),ink(-.936,.935,.013),'#93babb',M.flat);
        for(let j=-2;j<=2;j++){
          line(j*.316,-.925,j*.316,.925,.003,'#aac7be',.018);
          line(-.925,j*.315,.925,j*.315,.004,'#aac7be',.018);
        }
        const coast=[1,.913,.883,.676,1.051,.725,.934,.618,.946,1.144,.893,1.092,.808,.727,1.099,1.056];
        for(const [cx,cy,w,l,phase] of [[.383,-.158,.415,.501,1],[-.362,.011,.261,.331,7],[.113,.628,.198,.179,4],[-.566,-.643,.168,.146,9]]){
          const p=(j,r,h)=>{
            const th=j*Math.PI/8,R=coast[(j+phase)%16]*r;
            return ink(cx+w*R*Math.cos(th),cy+l*R*Math.sin(th),h);
          };
          for(let i=0;i<16;i++){
            m.quad(p(i,.951,.023),p(i,1.178,.023),p(i+1,1.178,.023),p(i+1,.951,.023),'#bad3c7',M.flat);
            m.quad(p(i,.861,.028),p(i,1.009,.028),p(i+1,1.009,.028),p(i+1,.861,.028),'#f4dd9b',M.flat);
            m.tri(ink(cx,cy,.033),p(i,.897,.033),p(i+1,.897,.033),'#749976',M.flat);
          }
        }
        for(const [x,y,h] of [[.248,-.292,.128],[.403,-.171,.183],[.533,-.107,.086],[-.389,.014,.111],[-.272,-.069,.071],[.086,.601,.078]]){
          m.tri(ink(x-h*.618,y,.041),ink(x,y+h,.041),ink(x,y,.041),'#48675a',M.flat);
          m.tri(ink(x,y,.041),ink(x,y+h,.041),ink(x+h*.724,y,.041),'#bfad76',M.flat);
          m.tri(ink(x-h*.198,y+h*.668,.046),ink(x,y+h,.046),ink(x+h*.244,y+h*.668,.046),'#f0e7c5',M.flat);
        }
        const wind=(j,r,h)=>ink(-.657+.164*r*Math.cos(j*Math.PI/4),.582+.233*r*Math.sin(j*Math.PI/4),h);
        for(let j=0;j<8;j++){
          m.tri(wind(j,0,.036),wind(j-.5,.268,.036),wind(j,j%2?.62:1,.036),j===2?'#be5141':'#456571');
          m.tri(wind(j,0,.036),wind(j+.5,.268,.036),wind(j,j%2?.62:1,.036),'#f4da97');
        }
        const route=[[-.485,-.578],[-.323,-.438],[-.082,-.623],[.044,-.523],[.009,-.309],[-.063,.194],[.21,.349],[.477,.249]];
        for(let i=1;i<route.length;i++){
          const [u,v]=route[i-1],[x,y]=route[i],d=Math.ceil(Math.hypot(x-u,y-v)*9);
          for(let j=0;j<d;j++){
            const a=j/d,b=(j+.536)/d;
            line(u+(x-u)*a,v+(y-v)*a,u+(x-u)*b,v+(y-v)*b,.011,'#a24d40',.061);
          }
        }
        line(.44,.197,.525,.294,.019,'#9d4239',.071);
        line(.436,.289,.522,.188,.019,'#9d4239',.071);
        for(let j=0;j<4;j++){
          const u=.564+.078*j;
          line(u,-.823,u+.078,-.823,.019,j%2?'#f2ddaf':'#395763',.026);
        }
        const tube=(x,y,h)=>P(c-.751+x,d-.704+y,h);
        vessel(m,tube,[[.244,0],[.282,.143,HOME.copper,M.metal],[.259,2.31,HOME.wood,M.plank],
          [.282,2.396,HOME.honey],[.236,2.406,HOME.edge],[0,2.341,HOME.dark]],10);
        for(let i=0;i<4;i++){
          const x=c-.751+(i%2-.5)*.174,y=d-.704+(i>1?.083:-.083),h=3.184+.167*Math.sin(4*i);
          CY(x,y,z+2.337,z+h,.073,.075,HOME.ivory,M.cloth,7);
          CY(x,y,z+h-.01,z+h+.013,.043,.044,HOME.honey,M.cloth,7);
        }
        return true;
      }
      case '门厅的雨具间': {
        const um=(x,y,h)=>P(c-.991+x,b+.948+y,h);
        vessel(m,um,[[.376,0],[.406,.112,HOME.oxide],[.376,.219,HOME.copper,M.metal],
          [.419,1.666,'#5c7985'],[.433,1.786,HOME.copper,M.metal],[.35,1.788,HOME.honey],[0,1.728,HOME.dark]],10);
        for(let i=0;i<3;i++){
          const s=i-1,t=i===1?.137:-.115;
          const p=(x,y,h)=>um(x+t*h,y+s*.123*h,h);
          const h=3.003+i*.167;
          vessel(m,p,[[.073,1.366],[.188,1.978,CL[i],M.cloth],[.212,h-.48,CL[i],M.cloth],
            [.189,h-.348,HOME.ivory],[.204,h,CL[i],M.cloth],[.035,h+.031,HOME.dark]],8);
          const hook=k=>k<0?p(0,0,h-.02):p(0,.113*(1-Math.cos(k*Math.PI/5)),h+.338+.287*Math.sin(k*Math.PI/5));
          for(let j=-1;j<6;j++)m.stem(hook(j),hook(j+1),.036,.037,HOME.wood,M.plank,5);
        }
        if(attached(cut,r,1,0)){
          B(c-.448,b+1.554,z+3.711,c-.359,d-.438,z+3.992,HOME.wood,M.plank);
          for(let j=0;j<2;j++){
            const v=b+2.196+j*1.322,col=j?HOME.clay:'#cb9250';
            const q=(x,y,h)=>P(c-.647-x,v+y,h);
            m.stem(q(-.256,0,3.872),q(.012,0,3.834),.055,.043,HOME.copper,M.metal,6);
            pad(c-.689,v-.393,c-.381,v+.393,.993,3.633,col,M.cloth,.083);
            pad(c-.741,v-.202,c-.441,v+.202,3.111,3.882,shade(col,.878),M.cloth,.133);
            for(const side of [-1,1]){
              const sleeve=(x,h)=>q(.074,x*side,h);
              m.quad(sleeve(.154,3.47),sleeve(.389,3.391),sleeve(.604,1.651),sleeve(.384,1.573),shade(col,.946),M.cloth);
              m.quad(q(.132,0,2.651),sleeve(.289,3.234),sleeve(.145,3.518),q(.132,0,3.142),shade(col,1.231),M.cloth);
            }
            for(let k=0;k<3;k++)m.ball(...q(.044,0,1.77+k*.394),.033,.081,HOME.edge,M.metal,3,6);
            for(const h of [1.273,1.408])B(c-.701,v-.364,z+h,c-.687,v+.361,z+h+.046,HOME.ivory,M.cloth);
          }
        }
        for(const u of [c-2.2,c-1.7]){
          pad(u-.17,d-1.07,u+.17,d-.464,.031,.431,HOME.oxide);
          vessel(m,(x,y,h)=>P(u+x,d-.673+y,h),[[.142,.268],[.157,1.161,HOME.green],
            [.165,1.276,HOME.copper],[.121,1.279,HOME.edge],[0,1.221,HOME.dark]],8);
        }
        B(a+1,cv-.8,z,a+2,cv+.8,z+.073,HOME.green,M.cloth);
        for(let k=0;k<4;k++){
          const y=cv-.718+k*.466;
          B(a+1.021,y,z+.073,a+1.973,y+.062,z+.083,HOME.ivory,M.cloth);
        }
        return true;
      }
      case '浴室的蒸汽间': {
        for(let k=0;k<2;k++){
          const lo=c-1-k*.632,hi=c-.3-k*.727,h=3-k*1.4;
          B(lo+.048,b+.424,z,hi-.114,d-.424,z+h-.182,HOME.wood,M.plank);
          for(let j=0;j<4;j++){
            const x=lo+j*(hi-lo)/4;
            B(x,b+.3,z+h-.187,x+(hi-lo)/4-.016,d-.3,z+h,shade('#c7945f',j%2?1:.922),M.plank);
          }
          for(const y of [b+.47,d-.47])B(lo+.015,y-.053,z+.018,lo+.056,y+.053,z+h-.148,HOME.honey,M.plank);
        }
        // 毛巾放在长凳一端，留出原来的坐点。
        for(let j=0;j<2;j++){
          const h=3+j*.297;
          pad(c-.921,d-1.361,c-.371,d-.414,h,h+.309,j?HOME.ivory:HOME.green,M.cloth,.11);
          for(const v of [d-.613,d-.708])B(c-.927,v,z+h+.066,c-.921,v+.037,z+h+.235,j?HOME.green:HOME.ivory,M.cloth);
        }
        const pot=(x,y,h)=>P(c-2.421+x,b+.938+y,h);
        vessel(m,pot,[[.368,0],[.426,.188,HOME.oxide],[.482,1.06,'#615c64',M.metal],
          [.476,1.144,HOME.copper,M.metal],[.39,1.144,HOME.dark],[0,1.021,'#db6a45',M.glow]],9);
        for(let i=0;i<6;i++){
          const t=i*Math.PI*.4;
          m.ball(...pot(Math.cos(t)*.241,Math.sin(t)*.241,1.183),.141,.271,i%2?'#9c7a69':'#6c5a54',M.stone,4,6);
        }
        const pail=(x,y,h)=>P(c-2.411+x,d-.829+y,h);
        vessel(m,pail,[[.321,0],[.331,.138,HOME.copper,M.metal],[.381,.829,HOME.wood,M.plank],
          [.393,.934,HOME.copper,M.metal],[.328,.934,HOME.honey],[.314,.718,HOME.dark],[0,.721,'#95baba']],10);
        m.stem(pail(.027,.196,.716),pail(-.426,.173,2.121),.046,.041,HOME.wood,M.plank,6);
        return true;
      }
    }
    return false;
  }
  // 悬空的部分要有东西托着：转了角度的上层房间，角落如果悬在下面房间外面，就加一根斜撑顶回下面的墙
  // 房子挨着房子（尤其是贴着圆塔转了角度的房间）之间不能留缝：沿着墙往对面那栋投过去，把这条楔形的缝砌实
  // 门洞那一段只砌门楣以上，底下铺地板，变成一小段过道
  let JOINS = null;
  function joinRuns() {
    if (JOINS) return JOINS; JOINS = [];
    const solid = ROOMS.filter((r) => !r.hut && !r.glass);
    const nearOn = (B, u, v) => { if (B.c) { const [cu, cv, rr] = B.c, dd = Math.hypot(u - cu, v - cv); if (dd <= rr) return null; return [[cu + (u - cu) * rr / dd, cv + (v - cv) * rr / dd], dd - rr]; }
      const [x, y] = toL(B.rot ? B : null, u, v), [a, b, c, d] = B.r; if (x > a && x < c && y > b && y < d) return null; const cx = Math.min(c, Math.max(a, x)), cy = Math.min(d, Math.max(b, y)); return [toW(B.rot ? B : null, cx, cy), Math.hypot(x - cx, y - cy)]; };
    const isDoor = (lv, u, v) => PASS.some((p) => { if (p.lv !== lv) return false; const [x, y] = toL(p.F, u, v); return x > p.r[0] - 0.3 && x < p.r[2] + 0.3 && y > p.r[1] - 0.3 && y < p.r[3] + 0.3; });
    for (const A of solid) { if (A.c) continue; const fr = A.rot ? A : null, [a, b, c, d] = A.r;
      for (const B of solid) { if (B === A || B.lv !== A.lv || (!B.c && B.id < A.id)) continue;
        for (const [p0, p1] of [[[a, b], [c, b]], [[c, b], [c, d]], [[c, d], [a, d]], [[a, d], [a, b]]]) {
          const L = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]), n = Math.max(2, Math.round(L / 0.3)); let run = null;
          for (let i = 0; i <= n; i++) { const t = i / n, P = toW(fr, p0[0] + (p1[0] - p0[0]) * t, p0[1] + (p1[1] - p0[1]) * t), q = nearOn(B, P[0], P[1]);
            const mm = q && [(P[0] + q[0][0]) / 2, (P[1] + q[0][1]) / 2], dr = q && isDoor(A.lv, ...mm);
            if (q && q[1] > 0.04 && q[1] < 2.9 && (dr || !floorAt(A.lv, ...mm))) { if (!run) { run = { A, B, lv: A.lv, pts: [] }; JOINS.push(run); } run.pts.push([P, q[0], dr]); }
            else run = null; }
        } } }
    JOINS = JOINS.filter((r) => r.pts.length >= 2); return JOINS;
  }
  function joins(m, cut, o) {
    for (const J of joinRuns()) { if (!showLv(cut, J.lv)) continue;
      const z0 = Z[J.lv], top = cut && cut.lv === J.lv ? z0 + 2.2 : z0 + Math.min(roomH(J.A), roomH(J.B)), col = J.A.out, mt = J.A.om, pts = J.pts;
      const side = (P, q, za, zb) => m.quad([P[0], P[1], za], [q[0], q[1], za], [q[0], q[1], zb], [P[0], P[1], zb], col, mt);
      for (let i = 0; i + 1 < pts.length; i++) { const [P0, Q0, d0] = pts[i], [P1, Q1, d1] = pts[i + 1], door = d0 || d1;
        m.quad([P0[0], P0[1], top], [P1[0], P1[1], top], [Q1[0], Q1[1], top], [Q0[0], Q0[1], top], shade(col, 0.8), mt);
        m.quad([P0[0], P0[1], z0 - 1], [Q0[0], Q0[1], z0 - 1], [Q1[0], Q1[1], z0 - 1], [P1[0], P1[1], z0 - 1], shade(col, 0.6), mt);
        if (door) m.quad([P0[0], P0[1], z0 + 0.02], [Q0[0], Q0[1], z0 + 0.02], [Q1[0], Q1[1], z0 + 0.02], [P1[0], P1[1], z0 + 0.02], J.A.fl, J.A.fm);
        if (door && top > z0 + DOOR_H) m.quad([P0[0], P0[1], z0 + DOOR_H], [Q0[0], Q0[1], z0 + DOOR_H], [Q1[0], Q1[1], z0 + DOOR_H], [P1[0], P1[1], z0 + DOOR_H], shade(col, 0.7), mt);
        if (d0 !== d1) { const [P, Q] = d0 ? [P1, Q1] : [P0, Q0]; side(P, Q, z0, Math.min(top, z0 + DOOR_H)); } }
      const [Pa, Qa, da] = pts[0], [Pb, Qb, db] = pts[pts.length - 1];
      side(Pa, Qa, da ? z0 + DOOR_H : z0 - 1, top); side(Pb, Qb, db ? z0 + DOOR_H : z0 - 1, top);
      if (da && top > z0 + DOOR_H) side(Pa, Qa, z0 + DOOR_H, top);
    }
  }
  function supports(m, cut, o) {
    for (const r of ROOMS) { if (r.c || r.lv < 2 || r.hut || !showLv(cut, r.lv)) continue; const fr = r.rot ? r : null, [a, b, c, d] = r.r, z = Z[r.lv];
      for (const [lu, lv2] of [[a + 0.3, b + 0.3], [c - 0.3, b + 0.3], [a + 0.3, d - 0.3], [c - 0.3, d - 0.3], [(a + c) / 2, d - 0.3], [(a + c) / 2, b + 0.3]]) {
        const [u, v] = toW(fr, lu, lv2); if (roomAt(u, v, r.lv - 1) || OPEN.some((q) => q[0] === r.lv - 1 && inOpen(q, u, v))) continue;
        // 往房间中心方向找最近的下层房间的墙
        const [cu, cv] = toW(fr, (a + c) / 2, (b + d) / 2); let tu = u, tv = v, ok = false; for (let k = 1; k <= 12; k++) { tu = u + (cu - u) * k / 12; tv = v + (cv - v) * k / 12; if (roomAt(tu, tv, r.lv - 1)) { ok = true; break; } }
        const zb = ok ? z - 7 : z - 9; m.quad([u - 0.18, v, z - 1], [u + 0.18, v, z - 1], [tu + 0.18, tv, zb], [tu - 0.18, tv, zb], C.TIMBER, M.plank); m.quad([u, v - 0.18, z - 1], [u, v + 0.18, z - 1], [tu, tv + 0.18, zb], [tu, tv - 0.18, zb], C.TIMBER, M.plank);
        m.box(u - 0.3, v - 0.3, z - 1.6, u + 0.3, v + 0.3, z - 0.9, '#3a3448', M.metal);
      } }
    // 斜插小屋：底下三角托架
    for (const r of HUTS) { if (!showLv(cut, r.lv) || roomAt(...ctr(r), r.lv - 1)) continue; /* 底下正好是别的房间（坐在它屋顶上）就不用三角托架 */ inFrame(m, r, () => { const [a, b, c, d] = r.r, z = Z[r.lv]; for (const v of [b + 0.5, (b + d) / 2, d - 0.5]) { m.box(a, v - 0.15, z - 1.6, c + 0.3, v + 0.15, z - 1, C.TIMBER, M.plank); m.quad([c, v - 0.15, z - 1.4], [c, v + 0.15, z - 1.4], [a - 0.3, v + 0.15, z - 1 - (c - a) * 1.1], [a - 0.3, v - 0.15, z - 1 - (c - a) * 1.1], C.TIMBER, M.plank); } }); }
  }
  function extras(m, cut, o) { hutExtras(m, cut, o); } // 铁塔、烟囱、桁架、尾鳍、翅膀根都没有了（古树水城靠浮石浮着）
  // 翅膀：一根铜主骨从轴承伸出去，下面一片片红色鳞片像羽毛一样叠着垂下来；蒸汽足扇得有劲
  function wings(m, t, o) {
    const pw = o.power == null ? 0.6 : o.power;
    WING_ROOTS.forEach(([u, v, base], k) => {
      const flap = Math.sin(t * (0.5 + pw * 1.3) + k * 0.4) * (0.05 + pw * 0.16), z0 = Z[2] + 6, ca = Math.cos(base), sa = Math.sin(base), L = 17, N = 9;
      // 主骨上的点：往外伸、往上翘，扇动时绕根部上下转
      const sp = (f) => { const r = L * f, up = (Math.sin(f * 2.4) * 6 + f * 4) + r * Math.sin(flap) / 0.408; return [u + ca * r * Math.cos(flap), v + sa * r * Math.cos(flap), z0 + up]; };
      for (let j = 0; j < 14; j++) { const A0 = sp(j / 14), A1 = sp((j + 1) / 14), w = 0.32 - j * 0.015; m.quad([A0[0] - sa * w, A0[1] + ca * w, A0[2]], [A1[0] - sa * w, A1[1] + ca * w, A1[2]], [A1[0] + sa * w, A1[1] - ca * w, A1[2]], [A0[0] + sa * w, A0[1] - ca * w, A0[2]], C.GOLD, M.metal); m.quad([A0[0], A0[1], A0[2] - 0.5], [A1[0], A1[1], A1[2] - 0.4], [A1[0], A1[1], A1[2] + 0.4], [A0[0], A0[1], A0[2] + 0.5], '#a8803a', M.metal); }
      // 羽片：一根根分开的长羽，从根部的“往下垂”扇形展开到翼尖的“往外伸”
      const feather = (P, dx, dy, dz, len, w0, col, tip) => {
        const nx = -dy, ny = dx, nl = Math.hypot(nx, ny) || 1, wx = nx / nl, wy = ny / nl;
        const E = [P[0] + dx * len, P[1] + dy * len, P[2] + dz * len], Mi = [P[0] + dx * len * 0.72, P[1] + dy * len * 0.72, P[2] + dz * len * 0.72];
        m.quad([P[0] - wx * w0, P[1] - wy * w0, P[2]], [P[0] + wx * w0, P[1] + wy * w0, P[2]], [Mi[0] + wx * w0 * 0.8, Mi[1] + wy * w0 * 0.8, Mi[2]], [Mi[0] - wx * w0 * 0.8, Mi[1] - wy * w0 * 0.8, Mi[2]], col, M.cloth);
        m.tri([Mi[0] - wx * w0 * 0.8, Mi[1] - wy * w0 * 0.8, Mi[2]], [Mi[0] + wx * w0 * 0.8, Mi[1] + wy * w0 * 0.8, Mi[2]], E, tip, M.metal);
        m.quad([P[0], P[1], P[2] + 0.05], [Mi[0], Mi[1], Mi[2] + 0.05], [Mi[0] + 0.08, Mi[1] + 0.08, Mi[2] + 0.05], [P[0] + 0.08, P[1] + 0.08, P[2] + 0.05], '#d8b060', M.metal);
      };
      for (let j = 0; j < N; j++) {
        const f = (j + 0.6) / N, P = sp(f), th = (0.12 + f * 0.62) * Math.PI / 2 + flap * 0.6, back = 0.35;
        // 方向 = 往下 cos(th) + 沿主骨往外 sin(th)，再往后（+v）一点
        let dx = ca * Math.sin(th), dy = sa * Math.sin(th) + back, dz = -Math.cos(th) / 0.408;
        const l = Math.hypot(dx, dy, dz * 0.408); dx /= l; dy /= l; dz /= l;
        const len = 7 + f * 7;
        feather(P, dx, dy, dz, len, 0.85, j % 2 ? '#e8e2d4' : C.WING, '#c8bea8');
        // 覆羽：短一点、深一点，盖在长羽根部
        const P2 = sp(Math.min(1, f + 0.05));
        feather([P2[0], P2[1] - 0.1, P2[2] + 0.2], dx, dy, dz, len * 0.45, 0.7, C.WING2, '#b8ae98');
      }
      // 根部的活塞：一伸一缩
      m.box(u - 0.25, v - 0.25, z0 - 4 + Math.sin(flap * 5) * 0.8, u + 0.25, v + 0.25, z0, '#c0c0c8', M.metal);
    });
  }

  // ---------- 整体 ----------
  /* ---------- 古树：空心的树干（里面是螺旋楼梯）、四条大根、三层树腰回廊、树冠 ---------- */
  const ROOT_DEG = [-33, 62, 120, 207]; // 0.36：北边那条根去掉了（那儿是古城之池） // 四条大根都从两间小屋之间的空档拱出水面，不顶着谁的墙和门
  // 树心风铃梯。静态部分与实心体素一起烘焙。活动护栏、绳长和轿厢只跟随同一个行程。
  // 翻口、瓷胎、铜线和锤芯分别成型。最下端的结是悬着的，不用木柱代替绳子。
  function liftBell(m,lv,z){
    const [r,w]=LIFT.bell,[u,v]=LIFT.at(r,w),at=(a,d,h)=>[u+d*Math.cos(a),v+d*Math.sin(a),z+h];
    const ring=(lo,hi,c,n=11,caps=false)=>m.cyl(u,v,z+lo[0],z+hi[0],lo[1],hi[1],c,M.metal,n,caps);
    const gold='#f6cc72',shine='#ffe298',bronze='#bd7439',slate='#294944';
    const tint=['','#359183','#487fab','#b46751'][lv];
    const rim=[[7.357,.018],[7.238,.018],[7.215,.043],[7.167,.044],
      [7.142,.061],[7.106,.058],[7.085,.079],[7.051,.085],[6.997,.113],[6.94,.125],[6.896,.128],
      [6.871,.137],[6.827,.137],[6.811,.131],[6.74,.132],[6.619,.143],[6.537,.156],[6.492,.172],
      [6.466,.174],[6.45,.181],[6.41,.19],[6.36,.192],[6.327,.18]];
    const colors=[slate,gold,bronze,shine,tint,gold,bronze,shade(tint,1.23),tint,slate,gold,shine,bronze,
      tint,shade(tint,1.08),tint,slate,gold,bronze,shine,gold,bronze];
    for(let i=1;i<rim.length;i++)ring(rim[i],rim[i-1],colors[i-1]);
    ring([6.327,.165],[6.562,.116],slate);
    ring([6.324,.165],[6.327,.18],bronze);
    ring([6.49,.02],[7.16,.02],slate,6);
    ring([6.171,.018],[6.54,.019],bronze,6);
    ring([6.187,.067],[6.292,.042],gold,9);
    ring([6.109,.044],[6.187,.067],shine,9);
    ring([6.077,.022],[6.109,.044],bronze,7);
    // 铃身绕一圈叶形掐丝纹，铃口与顶帽各加一道窄亮边。
    for(let j=0;j<12;j++){
      const a=Math.PI*j/6,mid=at(a,.147,6.66);
      for(const side of [-1,1]){
        const tip=at(a,.133,6.806),base=at(a,.16,6.529);
        m.tri(tip,at(a+.109*side,.141,6.708),mid,side>0?gold:shine,M.metal);
        m.tri(mid,at(a-.135*side,.15,6.602),base,side>0?shine:gold,M.metal);
      }
      m.tri(at(a,.115,6.998),at(a+.087,.129,6.905),at(a-.087,.129,6.905),gold,M.metal);
    }
    // 朱红绳结绕着玉珠收口，下端分成几束不同长度的丝穗。
    for(let j=0;j<2;j++)for(let i=0;i<7;i++){
      const h=k=>at(j*Math.PI+1.25*k,.012,6.086-k*.066);
      m.stem(h(i),h(i+1),.009,.009,j?'#dc7145':'#a3352e',M.cloth,4);
    }
    ring([5.597,.057],[5.647,.021],gold,7);
    ring([5.49,.074],[5.598,.057],shade(tint,1.22),8);
    ring([5.414,.045],[5.49,.074],tint,8);
    ring([5.378,.047],[5.425,.052],gold,7);
    for(let i=0;i<9;i++){
      const a=Math.PI*2*i/9;
      const end=at(a+.26,.053+.018*H(lv,i),4.957+.108*H(i,lv+42));
      const p=at(a,.038,5.383);
      m.stem(p,end,.014,.025,['#b93f31','#e36d3e','#d85432'][i%3],M.cloth,4);
    }
  }
  function liftStation(m,cut,snow) {
    if(cut?.focus||cut?.lv===0)return;
    const {radius:R,gate:G,stops,z:heights,at:P}=LIFT;
    const {dark,wood,honey,edge,copper,oxide,green}=HOME;
    const post=(r,w,z,t,b,e,col,mat=M.metal,n=7,caps=true)=>{
      const [u,v]=P(r,w);m.cyl(u,v,z,t,b,e,col,mat,n,caps);
    };
    const rail=(a,b,w,h,c,k=M.plank)=>beam(m,P(...a),P(...b),w,h,c,k);
    const top=cut?Z[cut.lv]+4.31:40.32;
    // 两根通长的青铜导柱固定在层板挑梁上，吊索在柱内侧，顶部有独立的滑轮槽。
    for(const side of [-1,1]){
      const w=side*1.077;
      post(R,w,-.16,.693,.158,.112,dark);
      post(R,w,.68,top,.075,.075,oxide);
      post(R-.059,w-side*.049,.68,top,.019,.019,edge,M.metal,5);
      for(const lv of stops){
        if(!showLv(cut,lv))continue;
        const z=heights[lv];
        rail([10.73,w,z-.433],[R+.123,w,z-.433],.096,.228,dark);
        rail([10.77,w,z-.311],[R+.097,w,z-.311],.099,.05,honey);
        if(lv>1)rail([10.41,w,z-3.813],[R,w,z-.52],.096,.224,wood);
        post(R,w,z-.521,z+.395,.12,.104,green);
        post(R,w,z+.33,z+.472,.124,.124,copper);
      }
      if(!cut){
        rail([7.39,w,39.329],[R,w,40.197],.102,.16,wood);
        rail([7.78,w,36.337],[10.633,w,39.627],.105,.167,dark);
        post(R,w,39.947,40.395,.125,.164,copper);
      }
    }
    if(!cut){
      rail([R,-1.19,40.278],[R,1.19,40.278],.187,.164,oxide,M.metal);
      for(const w of [-.556,.556]){
        for(const [s,t] of [[-.108,-.068],[.068,.108],[-.068,.068]]){
          const k=t-s>.09;
          m.stem(P(R,w+s,39.971),P(R,w+t,39.971),k?.132:.169,k?.132:.169,k?dark:copper,M.metal,12);
        }
      }
    }
    for(const lv of stops){
      if(!showLv(cut,lv))continue;
      const z=heights[lv],low=cut?.lv===lv;
      m.pk(PK.lift+lv);
      // 外挑的窄栈台，左右通道复接回廊扶手。入口前沿压一条黄铜止滑边。
      rail([10.547,0,z-.37],[11.831,0,z-.37],1.047,.175,dark);
      for(let i=-4;i<=4;i++){
        const w=i*.231;
        rail([10.538,w,z-.103],[11.833,w,z-.103],.114,.103,i%2?'#b1794d':'#c78c57');
      }
      for(const r of [10.52,11.83])rail([r,-1.037,z-.123],[r,1.037,z-.123],.027,.122,copper,M.metal);
      for(const sg of [-1,1]){
        const w=sg*.998,stop=low?top:z+9.365;
        post(G,w,z-.41,stop,.088,.079,wood,M.plank);
        for(const [j,hi,lo,col] of [[0,.497,.137,oxide],[.447,.643,.128,copper],[3.13,3.423,.112,copper]]){
          post(G,w,z+j,z+hi,lo,lo,col);
        }
        const angle=((sg<0?52.5:lv===1?75:67.5)-LIFT.deg)*D2R;
        const a=(GAL[lv]-.15)*Math.cos(angle),b=(GAL[lv]-.15)*Math.sin(angle);
        const end=sg>0&&lv===1?[10.956,1.757]:[a,b];
        for(const [h,width,col] of [[1.46,.05,dark],[3.15,.087,wood],[3.326,.073,honey]]){
          rail([end[0],end[1],Z[lv]+h],[G,w,z+h],width,h>3.2?.043:.13,col);
        }
        if(low)continue;
        post(G,w,z+6.689,z+7.234,.091,.145,oxide);
        post(G,w,z+7.159,z+7.266,.139,.152,edge);
        rail([G,w,z+7.194],[G,w*.311,z+9.283],.071,.189,copper,M.metal);
        rail([G,w,z+7.77],[G,w*.48,z+9.233],.065,.113,green,M.metal);
        const face=(x,y,d)=>P(G-.081-d,x,z+y);
        leafClasp(m,face,w,7.972,.139,.593,.007,-sg*.084,edge);
        // 两面洒金的风铃和自己的撞锤。绳结位置低于铃唇。
        if(sg===1){
          const [r,w0]=LIFT.bell;
          rail([G,w,z+7.347],[r,w0,z+7.347],.048,.09,oxide,M.metal);
          liftBell(m,lv,z);
        }
      }
      if(low)continue;
      rail([G,-1.102,z+9.347],[G,1.102,z+9.347],.126,.335,oxide);
      rail([G,-1.16,z+9.721],[G,1.16,z+9.721],.147,.071,honey);
      if(snow&&lv===3)rail([G,-1.084,z+9.856],[G,1.107,z+9.856],.138,.065,'#ecf4f6',M.snow);
      for(let j=0;j<lv;j++){
        const x=.179*(j-(lv-1)/2);
        leafClasp(m,(w,y,d)=>P(G-.136-d,w,z+y),x,9.346,.082,.275,.006,.01,edge);
      }
    }
    m.pk(0);
  }
  const liftBodies=[];
  function liftBody(low) {
    const m=new Mesh(),{at:P,radius:R}=LIFT;
    const {dark,wood,honey,copper,edge,green,oxide}=HOME;
    const side=(a,b,w,h,c,k=M.plank)=>beam(m,P(...a),P(...b),w,h,c,k);
    // 一体托盘和七道榆木面。四角立柱围住三块两面可看的竹编裙板。
    side([R-.864,0,-.357],[R+.864,0,-.357],.921,.202,oxide,M.metal);
    for(let i=-3;i<=3;i++){
      const w=i*.259;
      side([R-.864,w,-.083],[R+.859,w,-.083],.128,.083,i%2?'#b67e54':'#d29b60');
    }
    side([R-.868,-.91,-.115],[R-.868,.91,-.115],.032,.113,copper,M.metal);
    for(const x of [-1,1])for(const y of [-1,1]){
      const [u,v]=P(R+x*.81,y*.834);
      m.cyl(u,v,-.421,low?3.56:8.923,.069,.053,wood,M.plank,6);
      for(const z of [.025,3.23])m.cyl(u,v,z,z+.276,.081,.084,copper,M.metal,6);
      if(!low){
        m.cyl(u,v,8.34,8.779,.067,.131,green,M.metal,6);
        m.cyl(u,v,8.773,8.917,.131,.134,edge,M.metal,6);
      }
    }
    for(const sg of [-1,0,1]){
      const pos=(x,z,d=0)=>sg?P(R+x,sg*(.845+d),z):P(R+.811+d,x,z);
      const bar=(z,w,h,col,k)=>beam(m,pos(-.82,z),pos(.82,z),w,h,col,k);
      bar(.196,.052,.195,dark);
      bar(2.48,.054,.11,oxide,M.metal);
      bar(3.36,.076,.119,honey);
      bar(3.49,.068,.036,edge,M.metal);
      for(let i=0;i<10;i++){
        const x=(i-4.5)*.156;
        const [u,v]=pos(x,.31);
        m.cyl(u,v,.312,2.487,.021,.021,'#8a5036',M.plank,4,false);
      }
      // 经纬相间，丝带的前后两面错开，不会与木框重面。
      for(let j=0;j<8;j++){
        const z=.385+j*.25;
        const vertex=(i,dz)=>pos((i-5.5)*.149,z+dz,(i+j)%2?.037:-.037);
        for(let i=0;i<11;i++)m.quad(vertex(i,0),vertex(i+1,0),vertex(i+1,.216),vertex(i,.216),
          ['#d79750','#bd7a46','#ddab6b','#cf884b'][j%4],M.cloth);
      }
      for(const x of [-.585,0,.585])leafClasp(m,pos,x,2.898,.112,.45,-.018,x*.154,copper);
    }
    for(const sg of [-1,1]){
      side([R,sg*.851,.142],[R,sg*.998,.142],.086,.26,green,M.metal);
      if(low)continue;
      side([R,sg*.851,8.905],[R,sg*.998,8.905],.086,.182,green,M.metal);
      for(const z of [1.506,8.431]){
        const [u,v]=P(R,sg*.945);
        m.cyl(u,v,z-.225,z+.225,.051,.051,edge,M.metal,5);
      }
    }
    if(!low){
      side([R-.894,0,8.959],[R+.894,0,8.959],.912,.119,oxide,M.metal);
      for(const sg of [-1,1]){
        side([R-.889,sg*.895,8.794],[R+.889,sg*.895,8.794],.04,.073,copper,M.metal);
        side([R+sg*.861,-.883,8.794],[R+sg*.861,.883,8.794],.04,.073,copper,M.metal);
        side([R-.681,sg*.556,9.199],[R+.681,sg*.556,9.199],.076,.121,honey);
      }
    }
    return m;
  }
  function liftMotion(m,cut,ride,eye){
    if(cut?.focus||cut?.lv===0)return;
    const {radius:R,cu,cv,gate:G,at:P,stops,z:H}=LIFT;
    if(eye&&eye[2]<-8&&Math.hypot(eye[0]-cu,eye[1]-cv)>27)return;
    const at=ride?.z??H[1],cap=cut?Z[cut.lv]+4.35:42;
    for(const lv of stops){
      if(!showLv(cut,lv))continue;
      const z=H[lv],turn=ride?.door===lv?ride.open*Math.PI/2:0;
      m.pk(PK.lift+lv);
      const c=Math.cos(turn),s=Math.sin(turn);
      for(const sg of [-1,1]){
        const p=(x,h,d=0)=>P(G-x*s-c*d,sg*(.994-x*c+s*d),z+h);
        for(const h of [1.118,3.239]){
          beam(m,p(.052,h),p(.97,h),.057,.121,h>2?HOME.copper:HOME.oxide,M.metal);
        }
        beam(m,p(.11,1.19),p(.889,3.185),.035,.126,HOME.green,M.metal);
        const [u,v]=p(.92,0);
        m.cyl(u,v,z+.99,z+3.391,.044,.044,HOME.oxide,M.metal,6);
        leafClasp(m,p,.516,2.247,.143,.542,.057,.086,HOME.edge);
      }
    }
    m.pk(0);
    if(at+.1>cap)return;
    // 复用轿厢顶点和法线。每帧只改高度和停靠层的拾取号。
    const low=Number(at+9.6>cap),body=liftBodies[low]||=liftBody(!!low);
    const lv=stops.find(i=>Math.abs(at-H[i])<.02);
    const pick=lv?32*(PK.lift+lv):0;
    for(let i=0,j=0;i<body.p.length;i+=3,j++){
      m.p.push(body.p[i],body.p[i+1],body.p[i+2]+at);
      m.n.push(body.n[i],body.n[i+1],body.n[i+2]);
      m.c.push(body.c[i],body.c[i+1],body.c[i+2]);
      m.m.push(body.m[j]+pick);m.w.push(body.w[j]);
    }
    if(!low){
      for(const w of [-.556,.556]){
        const [x,y]=P(R,w),z=at+9.235;
        m.cyl(x,y,z,Math.min(39.956,cap),.026,.026,'#ddb87d',M.cloth,6,false);
        m.cyl(x,y,z,z+.191,.066,.045,HOME.copper,M.metal,6);
      }
    }
  }
  // 圆环与碰撞取样保持一致，以相邻经纬线在真实比例下的切向求共享法线。
  function branchSkin(m,pts,rings,col,mo,sd,frost){
    const last=rings.length-1,n=rings[0].length,Z=.408127;
    const rgb=parseInt(col.slice(1),16),wood=[rgb>>16,(rgb>>8)&255,rgb&255];
    const clamp=x=>Math.min(1,Math.max(0,x));
    const ring=rings.map((row,i)=>row.map((p,k)=>{
      const a=row[(k+1)%n],b=row[(k+n-1)%n],c=rings[Math.min(last,i+1)][k],d=rings[Math.max(0,i-1)][k];
      const x=a[0]-b[0],y=a[1]-b[1],z=(a[2]-b[2])*Z,dx=c[0]-d[0],dy=c[1]-d[1],dz=(c[2]-d[2])*Z;
      let u=y*dz-z*dy,v=z*dx-x*dz,w=x*dy-y*dx,t=Math.hypot(u,v,w);
      if(t<1e-7){u=p[0]-pts[i][0];v=p[1]-pts[i][1];w=(p[2]-pts[i][2])*Z;t=Math.hypot(u,v,w);}
      if(t<1e-7){t=w=1;u=v=0;}
      if((p[0]-pts[i][0])*u+(p[1]-pts[i][1])*v+(p[2]-pts[i][2])*w*Z<0)t=-t;
      const normal=[u/t,v/t,w/t],up=normal[2];
      // 纹理沿树枝连续绕回，苔只在上坡积水处连成片，不在四边形之间掷骰子。
      const theta=k*2*Math.PI/n;
      const vein=Math.sin(theta*4+sd+i*.11),damp=.48+.21*Math.sin(p[0]*1.1+p[1]*.37+.05*sd)+
        .19*Math.cos(p[1]*1.86-p[0]*.29+p[2]*.47)+.075*vein;
      const diff=(.77+.091*vein+.182*damp+.132*up);
      const cover=frost&&p[2]>-.2?clamp((up-.62)*2.71+(damp-.5)*.68)*.87:
        clamp((up-.39)*1.56+(damp-.5)*.73)*Math.min(1,mo*1.42);
      const moss=frost?[204,221,225]:[76+damp*51,112+damp*54,56+damp*23];
      const color=wood.map((q,j)=>(q*diff*(1-cover)+moss[j]*cover)/255);
      return {normal,color};
    }));
    for(let i=0;i<last;i++)for(let k=0;k<n;k++){
      const j=(k+1)%n,A=rings[i][k],B=rings[i][j],C=rings[i+1][j],D=rings[i+1][k];
      if(CITY&&(A[2]+B[2]+C[2]+D[2])*.25<CITY.CEIL+.2){m.quad(A,B,C,D,'#826144',M.flat);continue;}
      const a=ring[i][k],b=ring[i][j],c=ring[i+1][j],d=ring[i+1][k];
      m.triN(A,B,C,a.normal,b.normal,c.normal,a.color,b.color,c.color,M.bark);
      m.triN(A,C,D,a.normal,c.normal,d.normal,a.color,c.color,d.color,M.bark);
    }
  }
  // 板根背面的小巢蕨和白星花。根脚贴在真实三角面，顺根脉聚生，避开脚下楼板。
  function rootFronds(m,rings,seed,season){
    const n=rings[0].length,old=m.sway;
    const autumn=season==='autumn';
    const gap=(p)=>p[2]>.41&&p[2]<5.53&&Math.hypot(p[0]-24,p[1]-24)>14.36&&
      !(CITY?.BUSY||[]).some(([x,y,r])=>Math.hypot(x-p[0],y-p[1])<r-.51)&&
      !(CITY?.FLAT||[]).some(([x,y,u,v])=>p[0]>x-.24&&p[0]<u+.24&&p[1]>y-.24&&p[1]<v+.24);
    for(let i=7;i<rings.length-1;i++){
      const k=1+Math.floor(H(seed,i+83)*3);
      const a=rings[i][k],b=rings[i][(k+1)%n],c=rings[i+1][(k+1)%n];
      const p=a.map((v,j)=>v*.48+b[j]*.18+c[j]*.34);
      if(!gap(p)||H(seed+13,i)<.32)continue;
      const sc=.46+H(i,seed)*.52;
      const P=(r,w,z,t)=>[p[0]+sc*(r*Math.cos(t)-w*Math.sin(t)),p[1]+sc*(w*Math.cos(t)+r*Math.sin(t)),p[2]+sc*z];
      m.sway=.076;
      for(let j=0;j<7;j++){
        const t=j*2.39+seed+.11*i,sz=.19+.235*H(i,j),ht=j%3===0?.95:.61;
        const low=P(0,0,-.081,t),bud=P(sz*.37,0,ht*.75,t),tip=P(sz,0,ht*(1-.14*(j%3)),t);
        for(const sg of [-1,1]){
          const col=autumn?(sg<0?'#cd9042':'#a5743d'):sg<0?'#abbf52':'#65924e';
          const edge=P(sz*.48,.068*sg,ht*.615,t);
          m.tri(low,edge,bud,sg<0?'#55783e':'#3f653d',M.leaf);
          m.tri(bud,edge,tip,col,M.leaf);
        }
      }
      if((i+seed)%3===0)continue;
      for(let j=0;j<2;j++){
        const t=seed+j*2.29+i*.26,h=1.03-j*.22;
        const [x,y,z]=P(.141,0,h,t),r=.066*sc;
        m.stem(p,[x,y,z],.008,.006,'#91aa54',M.leaf,4);
        const pt=(a,d,ht)=>[x+r*d*Math.cos(a),y+r*d*Math.sin(a),z+ht*r];
        for(let k=0;k<5;k++){
          const a=t+k*Math.PI*.4;
          m.quad(pt(a,0,0),pt(a-.49,.626,.45),pt(a,1.18,1),pt(a+.49,.626,.45),
            autumn?'#eeae55':season==='spring'?'#ffd3bb':'#fff3c3',M.leaf);
        }
        m.cyl(x,y,z,z+r*.79,r*.38,r*.252,'#eab74c',M.leaf,5);
      }
    }
    m.sway=old;
  }
  function treeHome(m, cut, o) {
    const [cx, cy] = TC, snow = o.snow, bark = '#7d5b3e', bark2 = '#664730', inner = '#c09060', N = 36, top = 46;
    const rOut = (z) => (z < -2 ? 8 + Math.min(1.15, (-2 - z) * .058) : z > 32 ? 8 - (z - 32) * 0.16 : 8); // 古城广场旁树体半径不超过 9.83，32 往上慢慢收
    const lim=cut?Z[cut.lv]+(cut.lv?4.364:WH):1e9;
    const DOORS = [[1, 90], [2, 180], [3, 270]].map(([lv, deg]) => ({ z0: Z[lv], z1: Math.min(lim,Z[lv]+10), a: deg * D2R }));
    const isDoor = (a, z) => DOORS.some((d) => z >= d.z0 - 0.01 && z < d.z1 && Math.abs(Math.atan2(Math.sin(a - d.a), Math.cos(a - d.a))) < 0.2);
    const MB = M.bark != null ? M.bark : M.plank, MS = M.moss != null ? M.moss : M.grass;
    const MOSS = ['#5f8a3e', '#6e9846', '#557e38', '#7aa04e'], HANGC = ['#9aae78', '#8aa46a', '#a6b884', '#94aa70'], pk4 = (A, i) => A[((Math.floor(i) % 4) + 4) % 4];
    /* 0.37 树干不再是一根圆柱：一道道板根似的竖棱（大的 7 道、小的 11 道）顺着树干慢慢拧着往上长，树脚往外鼓成板根；门洞那一圈收平 */
    const ang = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
    const flute = (a, z) => { const tw = a + z * 0.012; let f = 0.36 * Math.pow(Math.max(0, Math.cos(tw * 7 + 0.6)), 2) + 0.2 * Math.pow(Math.max(0, Math.cos(tw * 11 + 2.1 + Math.sin(z * 0.07) * 0.6)), 3) + 0.06 * Math.sin(a * 23 + z * 0.31) + 0.07;
      if (z < 3) f += Math.min(1.3, (3 - z) * 0.1) * Math.pow(Math.max(0, Math.cos(tw * 5 + 0.3)), 1.5);
      if (z > 34) f *= 1 + (z - 34) * 0.05;
      for (const d of DOORS) if (z > d.z0 - 2 && z < d.z1 + 2.5) { const da = ang(a, d.a); f *= Math.min(1, Math.max(0, (da - 0.24) / 0.3)); }
      if (z < -2) f = Math.min(f, .68 + Math.max(0, 8 + z) * .16);
      return Math.max(0, f); };
    const rr = (a, z) => rOut(z) + flute(a, z), pt3 = (a, r, z) => [cx + Math.cos(a) * r, cy + Math.sin(a) * r, z];
    /* 光滑的枝 / 根：Catmull-Rom 曲线上套圆环；flat 把断面压扁（根是扁的）；朝上的那几面按 moss 的概率长苔；flare 让起点（长出来的地方）鼓一点 */
    const tubeP = (pts0, r0, r1, col, op = {}) => { const pts = []; for (let i = 0; i + 1 < pts0.length; i++) { const p0 = pts0[Math.max(0, i - 1)], p1 = pts0[i], p2 = pts0[i + 1], p3 = pts0[Math.min(pts0.length - 1, i + 2)]; const ns = op.seg || 4; for (let k = 0; k < ns; k++) { const t = k / ns, t2 = t * t, t3 = t2 * t; pts.push([0, 1, 2].map((j) => 0.5 * (2 * p1[j] + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3))); } } pts.push(pts0[pts0.length - 1]);
      const n = op.n || 8, fl = op.flat || 1, mo = snow ? 0 : op.moss != null ? op.moss : 0.45, sd = op.seed || (pts0[0][0] * 7.1 + pts0[0][1] * 3.3), last = pts.length - 1;
      const rings = pts.map((p, i) => { const q = pts[Math.min(last, i + 1)], o2 = pts[Math.max(0, i - 1)], d = [q[0] - o2[0], q[1] - o2[1], q[2] - o2[2]], L = Math.hypot(...d) || 1, t = d.map((x) => x / L), up = Math.abs(t[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0]; let x = [t[1] * up[2] - t[2] * up[1], t[2] * up[0] - t[0] * up[2], t[0] * up[1] - t[1] * up[0]]; const xl = Math.hypot(...x); x = x.map((v) => v / xl); const y = [t[1] * x[2] - t[2] * x[1], t[2] * x[0] - t[0] * x[2], t[0] * x[1] - t[1] * x[0]], tt = i / last; let r = r0 + (r1 - r0) * tt; if (op.flare && tt < 0.2) r *= 1 + op.flare * (1 - tt / 0.2) ** 2;
        return Array.from({ length: n }, (_, k) => { const a2 = (k / n) * 6.2832, wb = 1 + 0.07 * Math.sin(k * 2.3 + i * 0.9 + sd), dx = x.map((v) => v * Math.cos(a2)), dy = y.map((v) => v * Math.sin(a2) * fl); return [p[0] + (dx[0] + dy[0]) * r * wb, p[1] + (dx[1] + dy[1]) * r * wb, p[2] + (dx[2] + dy[2]) * r * wb]; }); });
      branchSkin(m,pts,rings,col,mo,sd,!!snow);
      if(op.fronds&&!snow&&!cut)rootFronds(m,rings,sd,o.season);
      return pts;
    };
    /* 一缕垂下来的苔（松萝）：几段细长的面一节节往下垂，有点随风晃；人能从里面穿过 */
    const hang = (p, len, sd) => { const sw0 = m.sway; m.sway = 0.7; const nS = 5 + Math.floor(H(sd, 4) * 3);
      for (let j = 0; j < nS; j++) { const a = H(sd, j + 2) * 6.2832, ca = Math.cos(a), sa = Math.sin(a), off = H(sd, j + 30) * 0.35, ln = len * (0.45 + H(sd, j + 40) * 0.55), segs = Math.max(2, Math.round(ln / 0.6)); let x = p[0] + ca * off, y = p[1] + sa * off, z = p[2] + H(sd, j + 50) * 0.2;
        for (let k = 0; k < segs; k++) { const z1 = z - ln / segs, dx = (H(sd * 3 + j, k + 3) - 0.5) * 0.14, x1 = x + dx * ca, y1 = y + dx * sa, w = 0.05 * (1 - (k / segs) * 0.75), w1 = 0.05 * (1 - ((k + 1) / segs) * 0.75), col = pk4(HANGC, k + j + sd);
          m.tri([x - sa * w, y + ca * w, z], [x + sa * w, y - ca * w, z], [x1 + sa * w1, y1 - ca * w1, z1], col, M.leaf); m.tri([x - sa * w, y + ca * w, z], [x1 + sa * w1, y1 - ca * w1, z1], [x1 - sa * w1, y1 + ca * w1, z1], col, M.leaf); x = x1; y = y1; z = z1; } }
      m.sway = sw0; };
    /* 贴在树皮上的一块苔：两三个半埋进树干的扁球挤在一起，只露出鼓鼓的一层 */
    const cushion = (a, z, k, sd) => { const r0 = rr(a, z) - 0.08, out = [Math.cos(a), Math.sin(a), 0.35]; m.moss([cx + Math.cos(a) * r0, cy + Math.sin(a) * r0, z], out, (0.55 + H(sd, 31) * 0.4) * k, (0.3 + H(sd, 32) * 0.18) * k, sd); };
    const zs = CITY ? [-1, 0] : [-26, -22, -18, -14, -10, -7, -4, -2, -1, 0]; for (let z = 1.5; z < top; z += 1.5) zs.push(z); zs.push(top); const N2 = 72;
    for (let k = 0; k < zs.length - 1; k++) { const z0 = zs[k], z1 = Math.min(lim,zs[k+1]); if (z0 >= lim) break;
      for (let i = 0; i < N2; i++) { const a0 = (i / N2) * 6.2832, a1 = ((i + 1) / N2) * 6.2832, am = (a0 + a1) / 2; if (isDoor(am, z0)) continue;
        const sk=Math.floor(i/3+H(i,3)*.79), cr=H(sk,41);
        const col=cr<.34?bark:cr<.63?'#81634e':cr<.87?'#75543d':'#624735';
        m.quad(pt3(a0, rr(a0, z0), z0), pt3(a1, rr(a1, z0), z0), pt3(a1, rr(a1, z1), z1), pt3(a0, rr(a0, z1), z1), col, MB); }
      if (z0 >= -1 && z1 <= 40) for (let i = 0; i < N; i++) { const a0 = (i / N) * 6.2832, a1 = ((i + 1) / N) * 6.2832, am = (a0 + a1) / 2; if (isDoor(am, z0)) continue; const ri = TRUNK.hole; m.quad([cx + Math.cos(a0) * ri, cy + Math.sin(a0) * ri, z0], [cx + Math.cos(a1) * ri, cy + Math.sin(a1) * ri, z0], [cx + Math.cos(a1) * ri, cy + Math.sin(a1) * ri, z1], [cx + Math.cos(a0) * ri, cy + Math.sin(a0) * ri, z1], i % 2 ? inner : '#a8825a', M.plank); }
    }
    // 按层查看时只留下回廊高的树心。年轮沿树皮的真实断面封口，楼梯入口留空。
    if(cut?.lv){
      const line=[[0,HOME.wood],[.076,'#d2955b'],[.298,'#ac7043'],[.322,'#cc8852'],
        [.587,'#a36d48'],[.622,'#d29962'],[.849,'#9c6a45'],[.927,'#694732'],[1,HOME.dark]];
      const p=(a,w)=>pt3(a,TRUNK.hole+(rr(a,lim)-TRUNK.hole)*w,lim);
      for(let i=0;i<N2;i++){
        const a=i*2*Math.PI/N2,b=(i+1)*2*Math.PI/N2;
        if(isDoor((a+b)*.5,lim-.01))continue;
        for(let j=1;j<line.length;j++){
          const [t,col]=line[j-1],T=line[j][0];
          m.quad(p(a,t),p(a,T),p(b,T),p(b,t),col,M.flat);
        }
      }
      m.cyl(cx,cy,lim-.089,lim+.043,TRUNK.post+.016,TRUNK.post,HOME.copper,M.metal,12);
      m.cyl(cx,cy,lim+.042,lim+.079,TRUNK.post-.077,TRUNK.post-.077,HOME.green,M.flat,12);
      const crown=(t,d)=>pt3(t,d,lim+.093);
      for(let j=0;j<8;j++){
        const a=j*Math.PI/4;
        m.quad(crown(a,.121),crown(a+.351,.571),crown(a,j%2?.884:1.214),crown(a-.351,.571),HOME.edge,M.metal);
      }
    }
    /* 树皮：28 道弯弯的厚皮棱（三角形断面，一面亮一面暗），贴着有起伏的树干、顺着它拧着往上长；门洞那儿断开 */
    if (!snow) for (let q = 0; q < 28; q++) { const a0 = (q / 28) * 6.2832 + H(q, 71) * 0.15, wob = 0.08 + H(q, 72) * 0.12, dl = 0.05 + H(q, 73) * 0.05, out = 0.18 + H(q, 74) * 0.2;
      const A = (z) => a0 + Math.sin(z * 0.11 + q) * wob + z * 0.012, light = '#9a7450', dk = '#5a4130';
      for (let z = -2; z < Math.min(top - 2, lim); z += 2) { const z1 = Math.min(z + 2, top - 2, lim), aa = A(z), ab = A(z1); if (isDoor(aa, z) || isDoor(ab, z1 - 0.01) || isDoor(aa + dl, z) || isDoor(aa - dl, z) || H(q * 5, Math.floor(z / 4)) < 0.12) continue;
        const ra = rr(aa, z) - 0.06, rb = rr(ab, z1) - 0.06, ka = rr(aa, z) - 0.06; void ka; m.quad(pt3(aa - dl, ra, z), pt3(aa, ra + out, z), pt3(ab, rb + out, z1), pt3(ab - dl, rb, z1), light, MB); m.quad(pt3(aa, ra + out, z), pt3(aa + dl, ra, z), pt3(ab + dl, rb, z1), pt3(ab, rb + out, z1), dk, MB); } }
    if (!snow && !cut && o.eco && o.eco.scars) for (let q = 0; q < o.eco.scars; q++) { const a = (H(q, 401) * 360) * D2R, z0 = 14 + H(q, 402) * 20; for (let j = 0; j < 6; j++) { const zz = z0 + j * 1.4, aa = a + Math.sin(j * 1.3) * 0.05; m.quad(pt3(aa - 0.03, rr(aa, zz) + 0.04, zz), pt3(aa + 0.03, rr(aa, zz) + 0.04, zz), pt3(aa + 0.03, rr(aa, zz + 1.4) + 0.04, zz + 1.4), pt3(aa - 0.03, rr(aa, zz + 1.4) + 0.04, zz + 1.4), '#241c16', MB); } } // 雷劈的焦痕
    /* 树瘤：几处鼓起来的老疤，中间一个黑黑的树洞眼（都在人头顶上，不挡路） */
    if (!cut) for (const [deg, z] of [[150, 10.5], [330, 11.5], [30, 25.5], [250, 26], [110, 41], [300, 42.5]]) { const a = deg * D2R; if (isDoor(a, z)) continue; const r0 = rr(a, z); m.ball(cx + Math.cos(a) * (r0 - 0.2), cy + Math.sin(a) * (r0 - 0.2), z, 0.95, 1.25, '#6c4e36', MB, 6, 10, 0.18, deg); m.ball(cx + Math.cos(a) * (r0 + 0.5), cy + Math.sin(a) * (r0 + 0.5), z - 0.1, 0.36, 0.5, '#2e2218', M.flat, 5, 8); m.moss([cx + Math.cos(a) * (r0 + 0.1), cy + Math.sin(a) * (r0 + 0.1), z + 0.9], [Math.cos(a), Math.sin(a), 0.8], 0.5, 0.3, deg); }
    /* 苔藓（0.37）：树干背阴的北面一大片、树脚一圈、每层回廊底下（照不到太阳、雨水顺着往下淌）一块块鼓鼓的苔 */
    if (!snow && !cut) { let id = 0; const spots = [], mk = o.eco ? 0.6 + 0.8 * o.eco.moss : 1, nk = (n) => Math.round(n * mk); /* 苔藓按年头越长越多 */
      for (let q = 0; q < nk(44); q++) spots.push([Math.PI * 1.5 + (H(q, 91) - 0.5) * 2.6, 0.4 + H(q, 92) * 4.2, 1.1]);
      for (let q = 0; q < nk(26); q++) spots.push([H(q, 93) * 6.2832, 0.3 + H(q, 94) * 2.2, 1.2]);
      for (const lv of [2, 3]) for (let q = 0; q < nk(16); q++) spots.push([H(q + lv * 40, 95) * 6.2832, Z[lv] - 1.4 - H(q, 96) * 3.5, 0.9]);
      for (let q = 0; q < nk(30); q++) spots.push([Math.PI * 1.5 + (H(q, 97) - 0.5) * 1.8, 5 + H(q, 98) * 36, 0.8]);
      for (const [a, z, k] of spots) { if (isDoor(a, z) || isDoor(a, z + 1) || isDoor(a, z - 1)) continue; cushion(a, z, k, id++ * 3.7 + 1); }
      /* 树脚和回廊相接的地方长一圈蕨（叶子能穿过去） */
      for (let q = 0; q < 14; q++) { const a = (q / 14) * 6.2832 + H(q, 99) * 0.3; if (isDoor(a, 0.5) || ROOMS.some((r) => r.pod && r.lv === 1 && ang(a, r.deg * D2R) < 0.3)) continue; const r0 = rr(a, 0.5) + 0.5; m.foliage(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0, 0.7, 0.85, 0.6, ['#4e7a34', '#5e8a3e', '#6a9446'], 16, q * 13 + 5, 0.55); }
      /* 回廊底下垂着的苔 */
      for (const lv of [2, 3]) { const R1 = GAL[lv], gaps = ROOMS.filter((r) => r.pod && r.lv === lv).map((r) => r.deg * D2R).concat([LIFT.yaw]); for (let q = 0; q < nk(34); q++) { const a = H(q + lv * 70, 101) * 6.2832; if (gaps.some((g) => ang(a, g) < 0.3)) continue; const r0 = R1 - 0.3 - H(q, 102) * 1.6; hang([cx + Math.cos(a) * r0, cy + Math.sin(a) * r0, Z[lv] - 0.85], 1.2 + H(q, 103) * 2.4, q * 5.3 + lv); } } }
    // 门洞：门槛（树干壁那么厚的一段地板）、门框、门洞两侧的树干厚度
    for (const d of DOORS) { if (d.z0 >= lim) continue; for (let k = 0; k < 4; k++) { const a0 = d.a - 0.22 + k * 0.11, a1 = a0 + 0.11, P1 = (a, r) => [cx + Math.cos(a) * r, cy + Math.sin(a) * r], [p0, p1, p2, p3] = [P1(a0, 5.4), P1(a1, 5.4), P1(a1, 8.3), P1(a0, 8.3)]; m.quad([p0[0], p0[1], d.z0], [p1[0], p1[1], d.z0], [p2[0], p2[1], d.z0], [p3[0], p3[1], d.z0], '#a07a52', M.plank); m.quad([p0[0], p0[1], d.z0 - 0.6], [p3[0], p3[1], d.z0 - 0.6], [p2[0], p2[1], d.z0 - 0.6], [p1[0], p1[1], d.z0 - 0.6], '#6a4a30', M.plank); } for (const s2 of [-1, 1]) { const a = d.a + s2 * 0.2; for (const rr of [TRUNK.hole, 7.9]) void rr; m.quad([cx + Math.cos(a) * TRUNK.hole, cy + Math.sin(a) * TRUNK.hole, d.z0], [cx + Math.cos(a) * 8, cy + Math.sin(a) * 8, d.z0], [cx + Math.cos(a) * 8, cy + Math.sin(a) * 8, d.z1], [cx + Math.cos(a) * TRUNK.hole, cy + Math.sin(a) * TRUNK.hole, d.z1], inner, M.plank); }
      if(d.z1<lim)for (const rr of [TRUNK.hole, 8]) { const A0 = [cx + Math.cos(d.a - 0.2) * rr, cy + Math.sin(d.a - 0.2) * rr], A1 = [cx + Math.cos(d.a + 0.2) * rr, cy + Math.sin(d.a + 0.2) * rr]; m.quad([A0[0], A0[1], d.z1], [A1[0], A1[1], d.z1], [A1[0], A1[1], d.z1 + 0.6], [A0[0], A0[1], d.z1 + 0.6], C.TIMBER, M.plank); } }
    // 楼梯门好找：门两边一对暖黄的灯笼，门楣上挂一块木牌（上面刻着往上的箭头）
    for (const d of DOORS) { if (d.z1 >= lim) continue; const P1 = (a, r) => [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
      for(const s of [-1,1]){
        const a=d.a+s*.3;
        beam(m,[...P1(a,7.963),d.z0+8.454],[...P1(a,8.716),d.z0+8.363],.074,.084,HOME.oxide,M.metal);
        beam(m,[...P1(a,7.977),d.z0+7.383],[...P1(a,8.594),d.z0+8.35],.046,.081,HOME.copper,M.metal);
      }
      for (const sg of [-1, 1]) { const p = P1(d.a + sg * 0.3, 8.7); m.box(p[0] - 0.05, p[1] - 0.05, d.z0 + 7.45, p[0] + 0.05, p[1] + 0.05, d.z0 + 8.4, C.TIMBER, M.metal); m.cyl(p[0], p[1], d.z0 + 6.7, d.z0 + 7.0, 0.14, 0.22, '#f2c070', M.glow, 8, false); m.cyl(p[0], p[1], d.z0 + 7.0, d.z0 + 7.3, 0.22, 0.14, '#f2c070', M.glow, 8, false); m.box(p[0] - 0.27, p[1] - 0.27, d.z0 + 7.3, p[0] + 0.27, p[1] + 0.27, d.z0 + 7.45, C.TIMBER, M.metal); m.box(p[0] - 0.25, p[1] - 0.25, d.z0 + 6.55, p[0] + 0.25, p[1] + 0.25, d.z0 + 6.7, C.TIMBER, M.metal); }
      const s0 = P1(d.a - 0.17, 8.55), s1 = P1(d.a + 0.17, 8.55); m.quad([s0[0], s0[1], d.z1 + 0.6], [s1[0], s1[1], d.z1 + 0.6], [s1[0], s1[1], d.z1 + 2.0], [s0[0], s0[1], d.z1 + 2.0], '#c89a5a', M.plank);
      const am = P1(d.a, 8.6), up = (zz, w) => { const q0 = P1(d.a - w, 8.6), q1 = P1(d.a + w, 8.6); m.quad([q0[0], q0[1], zz], [q1[0], q1[1], zz], [q1[0], q1[1], zz + 0.22], [q0[0], q0[1], zz + 0.22], '#5a3a22', M.plank); };
      up(d.z1 + 1.55, 0.03); up(d.z1 + 1.25, 0.07); up(d.z1 + 0.95, 0.1); m.box(am[0] - 0.05, am[1] - 0.05, d.z1 + 0.75, am[0] + 0.05, am[1] + 0.05, d.z1 + 1.6, '#5a3a22', M.plank); }
    liftStation(m,cut,snow);
    // 树心里：一楼的地板、心柱、楼梯每层到达的平台、顶上的天花板
    if (Z[1] < lim) for (let i = 0; i < N; i++) { const a0 = (i / N) * 6.2832, a1 = ((i + 1) / N) * 6.2832; m.tri([cx, cy, 0], [cx + Math.cos(a0) * TRUNK.hole, cy + Math.sin(a0) * TRUNK.hole, 0], [cx + Math.cos(a1) * TRUNK.hole, cy + Math.sin(a1) * TRUNK.hole, 0], '#9a7a58', M.plank); }
    m.cyl(cx, cy, -1, Math.min(40, lim), TRUNK.post, TRUNK.post, '#8a6a4a', M.plank, 12);
    // 从每层楼梯口看向心柱，铜叶下的短横杠对应楼层数。饰件贴在踏步内缘以内。
    for(let lv=1;lv<=3;lv++){
      const z=Z[lv],angle=lv*Math.PI/2,c=Math.cos(angle),s=Math.sin(angle);
      if(z+7.8>=Math.min(lim,40))continue;
      const p=(u,h,d)=>[cx+c*d-s*u,cy+s*d+c*u,z+h];
      const rail=(w,y,h,d,col,mat)=>m.quad(p(-w,y,d),p(w,y,d),p(w,y+h,d),p(-w,y+h,d),col,mat);
      rail(.375,4.121,3.54,1.601,HOME.copper,M.metal);
      rail(.346,4.181,3.429,1.609,HOME.oxide,M.metal);
      leafClasp(m,p,0,6.457,.159,.809,1.622,0,HOME.edge);
      for(const q of [-1,1])leafClasp(m,p,q*.178,6.224,.086,.504,1.622,q*.074,HOME.honey);
      for(let j=0;j<lv;j++)rail(.207,4.669+j*.294,.141,1.634,HOME.lamp,M.glow);
      for(const h of [4.028,7.717])m.cyl(cx,cy,z+h,z+h+.129,1.623,1.625,HOME.copper,M.metal,12,false);
    }
    if (!cut) for (let i = 0; i < N; i++) { const a0 = (i / N) * 6.2832, a1 = ((i + 1) / N) * 6.2832; m.tri([cx, cy, 40], [cx + Math.cos(a1) * TRUNK.hole, cy + Math.sin(a1) * TRUNK.hole, 40], [cx + Math.cos(a0) * TRUNK.hole, cy + Math.sin(a0) * TRUNK.hole, 40], inner, M.plank); }
    // 螺旋楼梯：一级 0.6 高，木踏板下面有一道托梁；两头 ±12° 的平台
    const wedge = (a0, a1, z, th, col) => { const P1 = (a, r) => [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; const [p0, p1, p2, p3] = [P1(a0, 1.8), P1(a1, 1.8), P1(a1, 5.6), P1(a0, 5.6)];
      m.quad([p0[0], p0[1], z], [p1[0], p1[1], z], [p2[0], p2[1], z], [p3[0], p3[1], z], col, M.plank); m.quad([p0[0], p0[1], z - th], [p3[0], p3[1], z - th], [p3[0], p3[1], z], [p0[0], p0[1], z], '#7a5a3e', M.plank); m.quad([p1[0], p1[1], z], [p2[0], p2[1], z], [p2[0], p2[1], z - th], [p1[0], p1[1], z - th], '#7a5a3e', M.plank); m.quad([p3[0], p3[1], z - th], [p2[0], p2[1], z - th], [p2[0], p2[1], z], [p3[0], p3[1], z], '#7a5a3e', M.plank); m.quad([p0[0], p0[1], z - th], [p1[0], p1[1], z - th], [p2[0], p2[1], z - th], [p3[0], p3[1], z - th], '#6a4a30', M.plank); };
    for (const r of RAMPS) { if (!r.spiral || Z[r.a] >= lim) continue; const za = Z[r.a], zb = Z[r.b], n = 25, rise = (zb - za) / n;
      for (let i = 0; i < n; i++) { const t0 = r.ang0 + (r.ang1 - r.ang0) * i / n, t1 = r.ang0 + (r.ang1 - r.ang0) * (i + 1) / n, z = za + rise * (i + 1); if (z > lim) break; wedge(t0, t1, z, 0.9, i % 2 ? '#c49a6a' : '#b88e60'); }
      if (r.b !== 1 && zb < lim) wedge(r.ang1, r.ang1 + 24 * D2R, zb, 0.9, '#c49a6a'); // 楼上到达的平台
      // 内侧扶手跟着楼梯逐级抬升，不在楼层平台横挡。
      let last=null;
      for(let i=0;i<=24;i++){
        const t=r.ang0+(r.ang1-r.ang0)*i/24,z=za+(zb-za)*i/24+3.23;
        const p=[cx+Math.cos(t)*1.937,cy+Math.sin(t)*1.937];
        if(z>=lim)break;
        if(i%2===0){
          m.box(p[0]-.068,p[1]-.068,z-3.22,p[0]+.068,p[1]+.068,z,HOME.wood,M.plank);
          m.cyl(p[0],p[1],z-.441,z-.271,.097,.104,HOME.copper,M.metal,6);
        }
        const tip=[...p,z];
        if(last)beam(m,last,tip,.077,.162,HOME.wood);
        last=tip;
      }
    }
    // 四股板根越过岩顶后沿断崖收回，末段和苔藓一起跟随各自方向的真实岛沿。
    for (const deg of ROOT_DEG) { const a = deg * D2R, P1 = (r, z, w = 0) => [cx + Math.cos(a) * r - Math.sin(a) * w, cy + Math.sin(a) * r + Math.cos(a) * w, z];
      const rim = CITY?.rimR ? CITY.rimR(a) : 30.5;
      // 东南根从栈桥下穿过，西南根从温室地坪下绕行。
      const pts = [P1(8.5,-3), P1(13,-2.2), P1(16,deg===120?.733:1.4,.6), P1(19,deg===120?-1.682:2.2,-.4),
        P1(22,-1.6,.3), P1(25,-3), P1(27.6,deg===62||deg===120?-1.8:1.2),
        P1(rim+.1,deg===62?-1.91:.4), P1(rim+.28,-6,.46), P1(rim-1.55,-15,1.15)];
      tubeP(pts, 1.6, 0.42, '#6b5442', { n: 10, flat: 0.72, moss: 0.75, flare: 0.7, seg: 5, seed: deg, fronds:true });
      if(!CITY)tubeP([P1(8.4, -4), P1(9.5, -14), P1(9.6, -24)], 1.7, 1.0, '#5f4a38', { n: 10, moss: 0.9, flare: 0.5, seed: deg + 1 });
      /* 0.37：大根拱出地面的地方再分出几条侧根，扭着钻回地里；拱顶上一块块苔 */
      if (!cut && CITY) { const busy = (q) => (CITY.BUSY || []).some(([bu, bv, br]) => Math.hypot(q[0] - bu, q[1] - bv) < br + 0.6) || (CITY.FLAT || []).some(([a0, b0, a1, b1]) => q[0] > a0 && q[0] < a1 && q[1] > b0 && q[1] < b1) || (CITY.inPond && CITY.inPond(q[0], q[1], 1.2));
        // 侧根不伸上步行板面。
        for(const k of [2,3,6,7]){
          const q=pts[k];
          if(q[2]>0&&!busy(q))m.moss([q[0],q[1],q[2]+.69],[0,0,1],.9+H(deg,3)*.4,.42,deg*7+k);
        }
      }
    }
    // 树腰回廊：三层，一圈木板（往外的板缝），外沿栏杆（小屋门口断开），下面一圈斜撑顶着树干
    for (const lv of [1, 2, 3]) { if (Z[lv] >= lim + 0.01 && !(cut && cut.lv === lv)) continue; if (cut && cut.lv < lv) continue; const z = Z[lv], R1 = GAL[lv], R0 = TRUNK.r - 0.75; /* 回廊铺进树皮底下：树皮有起伏，以前最凹的地方和回廊之间漏一条缝，从缝里看得到下面 */
      const gaps = ROOMS.filter((q) => q.pod && q.lv === lv && !q.noShell).map((q) => q.deg * D2R).concat(lv === 2 ? [RM.store.deg * D2R] : []);
      const nearOpening=theta=>gaps.some(g=>ang(theta,g)<.24)||ang(theta,LIFT.yaw)<(lv===1?.21:.13);
      for (let i = 0; i < 48; i++) { const a0 = (i / 48) * 6.2832, a1 = ((i + 1) / 48) * 6.2832, am = (a0 + a1) / 2, P1 = (a, r) => [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
        const [p0, p1, p2, p3] = [P1(a0, R0), P1(a1, R0), P1(a1, R1), P1(a0, R1)];
        m.quad([p0[0], p0[1], z], [p1[0], p1[1], z], [p2[0], p2[1], z], [p3[0], p3[1], z], snow ? '#eef4fa' : i % 2 ? '#b88a5a' : '#a87a4a', snow ? M.snow : M.plank); m.quad([p3[0], p3[1], z - 0.8], [p2[0], p2[1], z - 0.8], [p2[0], p2[1], z], [p3[0], p3[1], z], '#7a5a3e', M.plank); m.quad([p0[0], p0[1], z - 0.8], [p1[0], p1[1], z - 0.8], [p2[0], p2[1], z - 0.8], [p3[0], p3[1], z - 0.8], '#6a4a30', M.plank);
        const gap=nearOpening(am);
        if (!gap) {
          const q0=P1(a0,R1-.15),q1=P1(a1,R1-.15);
          // 回廊内外都看得到扶手的厚度。每跨都接到立柱，开口端另放独立端头。
          beam(m,[...q0,z+3.128],[...q1,z+3.128],.082,.172,HOME.wood);
          beam(m,[...q0,z+3.295],[...q1,z+3.295],.088,.048,HOME.honey);
          beam(m,[...q0,z+1.461],[...q1,z+1.461],.045,.105,HOME.dark);
          const nearGap=nearOpening;
          const post=(q,edge)=>{
            const [x,y]=q;
            m.box(x-.086,y-.086,z,x+.086,y+.086,z+3.266,HOME.dark,M.plank);
            if(edge){
              m.cyl(x,y,z+3.181,z+3.424,.125,.137,HOME.oxide,M.metal,6);
              m.cyl(x,y,z+3.424,z+3.655,.132,.043,HOME.copper,M.metal,6);
            }
          };
          const first=nearGap(am-2*Math.PI/48), last=nearGap(am+2*Math.PI/48);
          if(i%2===0||first)post(q0,first);
          if(last)post(q1,true);
          if(i%8===4&&!cut){
            m.pk(450+(lv-1)*6+(i-4)/8);
            const [u,v]=P1(am,R1-.15);
            m.cyl(u,v,z+3.31,z+4.416,.067,.057,HOME.wood,M.plank,6);
            lantern(m,u,v,z+4.847,.214,.347);
            m.pk(0);
          }
        }
        if(i%6===0 && lv>1){
          const b0=P1(am,R1-1.6), b1=P1(am,R0+.2);
          beam(m,[...b0,z-.8],[...b1,z-4.5],.125,.235,HOME.wood);
        }
      }
    }
    /* 树托着房子（0.34）：每间圆木屋底下，从树干长出一根粗枝，到屋子下面分成三根「手指」，往上捧住屋子的底边，指尖冒出一小撮叶子——
       房子是长在树上的，不是挂在回廊上的 */
    for (const r of ROOMS) { if (!r.pod || r.noShell || !r.c || cut && (r.lv>cut.lv || r.lv===1)) continue; if (ROOMS.some((q) => q !== r && q.c && q.lv === r.lv - 1 && Math.hypot(q.c[0] - r.c[0], q.c[1] - r.c[1]) < 1)) continue; // 叠在别的屋子上面的不用托
      const z0 = Z[r.lv], a = r.deg * D2R, ux = Math.cos(a), uy = Math.sin(a), nx = -uy, ny = ux, rc = r.rc, rad = r.c[2], P1 = (rr, z, w = 0) => [cx + ux * rr + nx * w, cy + uy * rr + ny * w, z];
      const hub = P1(rc - rad * 0.15, z0 - 1.9); tubeP([P1(7.4, z0 - 7), P1(9.5, z0 - 5.2), P1(rc - rad * 0.7, z0 - 2.8), hub], 0.95, 0.5, bark, { n: 10, moss: 0.6, flare: 0.8, seed: r.deg });
      if (r.lv > 1) for (let j = 0; j < 4; j++) { const q = P1(9.2 + j * (rc - rad * 0.4 - 9.2) / 3, z0 - 5.2 + j * 1.0 - 0.8, (H(r.deg, j) - 0.5) * 0.6); hang(q, 1.0 + H(r.deg, j + 9) * 1.8, r.deg + j * 7); }
      for(const ph of [-.95,0,.95]){
        const tip=P1(rc+Math.cos(ph)*(rad+.3),z0-.73,Math.sin(ph)*(rad+.3));
        const mid=P1(rc+Math.cos(ph)*rad*.62,z0-1.25,Math.sin(ph)*rad*.62);
        tubeP([hub,mid,tip],.42,.136,bark,{n:8,moss:.48,seed:r.deg+ph*10});
        const crowded=r.lv===1||passAt(r.lv,tip[0],tip[1],.85)||ROOMS.some(q=>q!==r&&q.lv===r.lv&&inRoom(q,tip[0],tip[1],-1.15));
        if(!cut&&!crowded)m.foliage(tip[0]+ux*.43,tip[1]+uy*.43,z0-.21,.81,.61,LEAF(o),14,Math.round(r.deg*7+ph*10),.55);
      }
    }
    if (!cut && CITY) { const { u, v } = SHRINE, z0 = CITY.GT, RED = '#a8423a', WD = '#7a4a30';
      m.box(u - 2.6, v - 2.4, z0 - 0.2, u + 2.6, v + 2.4, z0 + 0.35, '#bdb39c', M.stone); m.box(u - 2.2, v - 2.0, z0 + 0.35, u + 2.2, v + 2.0, z0 + 0.7, '#c8bea8', M.stone); m.box(u + 2.2, v - 0.8, z0 - 0.2, u + 3.0, v + 0.8, z0 + 0.35, '#b3a992', M.stone); // 两级石台 + 前面一级踏步
      for (const [du, dv] of [[-1.9, -1.6], [-1.9, 1.6], [0.1, -1.6], [0.1, 1.6]]) m.cyl(u + du, v + dv, z0 + 0.7, z0 + 4.6, 0.16, 0.16, RED, M.plank, 8); // 四根红漆柱
      m.box(u - 2.1, v - 1.7, z0 + 0.7, u - 1.85, v + 1.7, z0 + 4.4, WD, M.plank); for (const sg of [-1, 1]) m.box(u - 1.95, v + sg * 1.6 - 0.07, z0 + 0.7, u + 0.05, v + sg * 1.6 + 0.07, z0 + 4.4, WD, M.plank); // 后墙、两边的板墙
      m.box(u - 2.0, v - 1.7, z0 + 4.4, u + 0.2, v + 1.7, z0 + 4.7, RED, M.plank); m.gable(u - 2.6, v - 2.3, u + 0.8, v + 2.3, z0 + 4.7, 1.9, 'v', '#5e6670', M.tile, 0.4, '#7a4a30', M.plank); // 檐枋 + 两坡的瓦顶
      for (const sg of [-1, 1]) m.box(u - 2.7, v + sg * 2.3 - 0.12, z0 + 4.55, u + 0.9, v + sg * 2.3 + 0.12, z0 + 4.8, '#4e565e', M.tile); m.box(u - 0.95, v - 0.15, z0 + 6.5, u - 0.75, v + 0.15, z0 + 6.9, '#c8a858', M.metal); // 檐口、屋脊上的小宝珠
      m.cyl(u - 1.4, v, z0 + 0.7, z0 + 1.2, 0.75, 0.6, '#e8a8b8', M.flat, 12); m.cyl(u - 1.4, v, z0 + 1.2, z0 + 2.4, 0.5, 0.36, '#c8a858', M.metal, 12); m.ball(u - 1.4, v, z0 + 2.75, 0.34, 0.36, '#c8a858', M.metal, 8, 12); // 莲花座上的小佛像
      m.box(u - 0.7, v - 1.0, z0 + 0.7, u - 0.1, v + 1.0, z0 + 1.7, '#8a2a24', M.cloth); for (let k = 0; k < 4; k++) m.ball(u - 0.4, v - 0.6 + k * 0.4, z0 + 1.85, 0.16, 0.15, ['#f0a040', '#f4c8a0', '#e85a4a', '#f0a040'][k], M.flat, 5, 8); // 供桌和果子
      m.pk(PK.shrine); m.cyl(u + 1.3, v, z0 + 0.7, z0 + 1.2, 0.18, 0.18, '#7a5a3a', M.metal, 6); m.cyl(u + 1.3, v, z0 + 1.2, z0 + 1.9, 0.55, 0.62, '#9a7a4a', M.metal, 12); m.cyl(u + 1.3, v, z0 + 1.9, z0 + 2.05, 0.66, 0.66, '#b8985a', M.metal, 12); m.cyl(u + 1.3, v, z0 + 2.05, z0 + 2.1, 0.5, 0.5, '#d8d0c0', M.soil, 12); m.pk(0); // 铜香炉（点它）
      m.box(u + 1.5, v + 2.0, z0 + 0.7, u + 1.65, v + 2.15, z0 + 3.2, WD, M.plank); m.box(u - 0.3, v + 2.0, z0 + 0.7, u - 0.15, v + 2.15, z0 + 3.2, WD, M.plank); m.box(u - 0.4, v + 1.98, z0 + 3.0, u + 1.75, v + 2.17, z0 + 3.2, WD, M.plank);
      for (let k = 0; k < 5; k++) m.box(u - 0.15 + k * 0.32, v + 2.04, z0 + 2.2, u + 0.05 + k * 0.32, v + 2.11, z0 + 2.95, ['#e8d8b0', '#f0c8c8', '#e8d8b0', '#d8e8c8', '#e8d8b0'][k], M.plank); // 挂着许愿木牌的架子
      { m.foliage(u - 3.2, v - 2.6, z0 + 2.2, 1.6, 1.4, LEAF(o), 26, 51, 0.6); m.foliage(u - 3.0, v + 2.8, z0 + 1.6, 1.3, 1.1, LEAF(o), 20, 52, 0.6); m.blob(u + 2.215, v - 1.479, z0 + 0.3, 0.6, 0.3, '#6a9a4a', M.grass, 5); } } // 旁边两丛灌木
    // 白帆：两根横桅从树干上伸出去，挂着两面帆（替代原来的翅膀：岛靠浮石浮着，帆借风转向，舵台拉绳）
    if(!cut)for(const [deg,zTop,zBot,len] of [[0,46,24,25],[205,46,35,23]]){
      const a=deg*D2R,ux=Math.cos(a),uy=Math.sin(a),nx=-uy,ny=ux;
      const P=(r,z,w=0)=>[cx+ux*r+nx*w,cy+uy*r+ny*w,z];
      // 桅杆从树干里面伸出，帆耳吊住上沿，底部的两角各有一条绷紧的牵索。
      const spar=P(4.85,zTop+.43), tip=P(len,zTop);
      m.stem(spar,tip,.309,.121,HOME.wood,M.plank,9);
      m.stem(P(5.415,zTop+4.44),tip,.059,.045,'#a2885a',M.cloth,5);
      m.ball(...tip,.181,.385,HOME.copper,M.metal,4,7);
      const cloth=(t,v,k=0)=>{
        const x=8.95+(len-9.44)*t+.76*v-.98*v*t;
        const hem=zBot+(zTop-zBot)*(.06+.292*t-.057*Math.sin(t*Math.PI));
        const top=zTop-.34+.196*(1-t);
        const puff=Math.sin(v*Math.PI)*(1.83+1.09*Math.sin(t*Math.PI))+.074*Math.sin(t*Math.PI*16)*Math.sin(v*Math.PI);
        return P(x,top*(1-v)+hem*v,puff+.37*v+k);
      };
      for(let i=0;i<12;i++){
        const s=i/12,t=(i+1)/12;
        if(i%2===0)m.stem(cloth(s,0),P(8.95+(len-9.44)*s,zTop+.19*(1-s)),.042,.041,HOME.copper,M.metal,5);
        for(let j=0;j<8;j++){
          const v=j/8,V=(j+1)/8;
          const col=snow?'#e6eced':j===7?(i%3===2?'#a35d4c':'#b46a52'):i%2?'#f0e4cc':'#e6d7ba';
          m.quad(cloth(s,v),cloth(t,v),cloth(t,V),cloth(s,V),col,M.cloth);
          if(i===0||i===11||i===5){
            const edge=i===11?1:s;
            m.stem(cloth(edge,v),cloth(edge,V),.029,.032,'#ab8e65',M.cloth,4);
          }
        }
        m.stem(cloth(s,1),cloth(t,1),.047,.047,HOME.honey,M.cloth,5);
      }
      m.stem(cloth(0,1),P(6.96,zBot-1.3),.039,.04,'#947346',M.cloth,5);
      m.stem(cloth(1,1),P(11.28,zBot-2.16),.043,.043,'#947346',M.cloth,5);
      // 顺弧面缝上的一对叶片，不用打在帆外面的硬片。
      for(const s of [-1,1])for(let i=0;i<6;i++){
        const edge=(k,w)=>{
          const t=k/6, broad=.045*Math.sin(t*Math.PI)*w;
          return cloth(.5+s*(.16*t+broad),.66-.356*t+1.97*broad,.059);
        };
        const shape=(w,c)=>{
          if(i===0)m.tri(edge(0,0),edge(1,w),edge(1,0),c,M.cloth);
          else if(i===5)m.tri(edge(5,w),edge(6,0),edge(5,0),c,M.cloth);
          else m.quad(edge(i,0),edge(i,w),edge(i+1,w),edge(i+1,0),c,M.cloth);
        };
        shape(-1,HOME.green);shape(1,HOME.oxide);
      }
    }
    /* 树冠（0.37 重做）：树干顶上分出七根大枝，每根大枝半路再分出两根侧枝、侧枝头上再分小枝；叶子长在枝头上一团一团的，团与团之间看得见枝干；
       大枝朝上的那面长着苔、挂着一缕缕松萝，枝杈的窝里长着蕨 */
    if (!cut) {
      // 低的一枝伸向背岛，面向码头的两枝往上抬，给舵楼、阁楼和帆桁让出天光。
      const spans=[[-8,17.4,10.8],[63,9.8,16.9],[109,8.5,12.7],[166,14.6,11.1],
        [214,19.6,8.5],[260,14.2,11.6],[310,15.6,14.6]];
      const leafColors=o.season==='summer'?['#46755b','#638f57','#91af64','#568754']:LEAF(o);
      const fern=['#4e7a34','#5e8a3e','#6a9446'];
      const age=o.eco?.tree||0, growth=1+age*.12;
      const n=spans.length+Math.floor(age*5.5);
      const cluster=(q,r,h,i,ls=1.31)=>{
        // 把密叶留在枝梢，缩小内层遮挡。仍由生态系统控制年龄、花期、季节和风。
        m.foliage(...q,r,h,leafColors,45,i,ls);
      };
      for(let k=0;k<n;k++){
        const [deg,riseOut,rise]=spans[k]||[[233,245,157,284,339][(k-7)%5],10+H(k,61)*3,9+H(k,62)*8];
        const a=deg*D2R, len=riseOut*growth, ux=Math.cos(a), uy=Math.sin(a);
        const P=(r,h,w=0)=>[cx+ux*r-uy*w,cy+uy*r+ux*w,top+h];
        const side=(H(k,64)-.5)*3;
        const base=P(2.35,-4),elbow=P(5.15,rise*.23,side*.33),fork=P(len*.64,rise*.69,side);
        const tip=P(len,rise,side*1.46);
        const path=tubeP([base,elbow,fork,tip],2.25,.46,bark,{n:11,moss:.5,flare:.53,seg:5,seed:k*11+3});
        const scale=(k===1||k===2 ? .84 : 1)*growth, radius=(4.3+H(k,44)*1.33)*scale;
        cluster([tip[0],tip[1],tip[2]+1.1],radius,3.76*scale,k*9+1,1.4);
        if(o.eco?.bloom)m.foliage(tip[0],tip[1],tip[2]+3,radius*.8,2.56,
          ['#fcf2ef','#edcccb','#fffaf4','#f7dcde'],42,k*9+300,1.16);
        for(let j=0;j<3;j++){
          const q=path[5+j*3];
          hang([q[0],q[1],q[2]-1.03],1.85+H(k,j+70)*3.2,k*13+j);
        }
        m.foliage(elbow[0],elbow[1],elbow[2]+1.15,1.17,.68,fern,14,k*7+40,.6);
        for(const s of [-1,1]) {
          const start=path[Math.floor(path.length*(.43+.21*H(k,s+66)))];
          const dir=a+s*(.54+H(k,s+67)*.54), L=(3.9+H(k,s+68)*3.1)*scale;
          const up=3.5+H(k,s+69)*5.15, dx=Math.cos(dir)*L,dy=Math.sin(dir)*L;
          const mid=[start[0]+dx*.42,start[1]+dy*.42,start[2]+up*.57];
          const end=[start[0]+dx,start[1]+dy,start[2]+up];
          tubeP([start,mid,end],.856,.19,bark,{n:8,moss:.53,seed:k*17+s});
          cluster([end[0],end[1],end[2]+1.31],(3.3+H(k,s+71)*.89)*scale,2.87,k*9+4+s);
          hang([mid[0],mid[1],mid[2]-.45],1.75+H(k,s+80)*2.2,k*23+s);
        }
      }
      // 最高的一簇有连续树心托住，原先从低角度能看见叶团下方悬空。
      tubeP([[cx,cy,top-4],[cx+.55,cy-.8,top+4],[cx-.68,cy-1.9,top+11],[cx-2.3,cy-2.8,top+16.9]],3.2,.58,bark,{n:14,flare:.45,seg:6,seed:350});
      cluster([cx-2.3,cy-2.8,top+17.4],6.76,5.15,77,1.43);
    }
  }
  /* 加工工坊（0.38）：古城之池东边一座敞开的木棚子，正面朝着池子（西）。石头地坪、四根柱子、草顶；
     靠后墙一张长工作台（点它开始做东西：上面有装鱼饵的罐子、石臼、刻了一半的木头小鱼），北侧的修理箱和绕线架（做鱼饵），
     南边一个晾架（挂着玉米、干花和几条熏鱼），墙上挂着工具，地上一个水桶、两袋玉米 */
  const WORKSHOP = { u: 36.0, v: 3.2, bench: [37.2, 3.2] };
  function workshop(m, o) {
    if (!CITY) return; const { u, v } = WORKSHOP, z0 = CITY.GT, W = '#7a5a3a', W2 = '#6a4a30', TH = '#c8aa6a', TOP = z0 + 9.2;
    m.box(u - 2.7, v - 2.5, z0 - 0.3, u + 2.7, v + 2.5, z0 + 0.15, '#a89c86', M.stone, '#b4a890');
    for (const [dx, dy] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) m.box(u + dx * 2.4 - 0.16, v + dy * 2.2 - 0.16, z0 + 0.15, u + dx * 2.4 + 0.16, v + dy * 2.2 + 0.16, TOP, W, M.plank);
    for (let i = 0; i < 9; i++) m.box(u + 2.3, v - 2.2 + i * 0.49, z0 + 0.15, u + 2.48, v - 2.2 + i * 0.49 + 0.46, TOP, i % 2 ? W2 : '#735236', M.plank); // 后墙一块块竖板
    for (const sd of [-1, 1]) { m.box(u - 2.4, v + sd * 2.2 - 0.08, TOP - 0.3, u + 2.4, v + sd * 2.2 + 0.08, TOP, W, M.plank); for (let i = 0; i < 4; i++) m.box(u + 0.3 + i * 0.5, v + sd * 2.2 - 0.06, z0 + 0.15, u + 0.7 + i * 0.5, v + sd * 2.2 + 0.06, z0 + 3.2, W2, M.plank); } // 两边矮栏
    m.gable(u - 2.9, v - 2.9, u + 2.9, v + 2.9, TOP, 2.6, 'u', TH, M.plank, 0.5, W2, M.plank); m.box(u - 3.2, v - 0.2, TOP + 2.4, u + 3.2, v + 0.2, TOP + 2.75, '#8a6a40', M.plank);
    if (!o.snow) { m.moss([u - 1.5, v - 1.8, TOP + 0.9], [0, -0.6, 1], 0.9, 0.25, 191); m.moss([u + 1.2, v + 1.9, TOP + 1.0], [0, 0.6, 1], 0.7, 0.22, 192); }
    // 工作台
    m.pk(PK.workshop); const bx0 = u + 0.9, bx1 = u + 2.25, bz = z0 + 5.0; m.box(bx0, v - 1.9, bz - 0.25, bx1, v + 1.9, bz, '#8a6a46', M.plank, '#9a7a52');
    for (const [x, y] of [[bx0 + 0.15, v - 1.75], [bx0 + 0.15, v + 1.75], [bx1 - 0.15, v - 1.75], [bx1 - 0.15, v + 1.75]]) m.box(x - 0.1, y - 0.1, z0 + 0.15, x + 0.1, y + 0.1, bz - 0.25, W2, M.plank);
    m.box(bx0 + 0.05, v - 1.85, z0 + 1.6, bx1 - 0.05, v + 1.85, z0 + 1.75, W2, M.plank); // 下面一层搁板
    const jar = (x, y, z, r, col, lid) => { m.cyl(x, y, z, z + r * 2.2, r, r * 0.9, col, M.glass, 10); m.cyl(x, y, z + r * 2.2, z + r * 2.5, r * 0.75, r * 0.75, lid, M.plank, 10); };
    jar(bx0 + 0.45, v - 1.4, bz, 0.28, '#d8c8a8', '#8a5a34'); jar(bx0 + 0.45, v - 0.75, bz, 0.25, '#e8d070', '#8a5a34'); jar(bx0 + 0.45, v - 0.15, bz, 0.24, '#8ab070', '#8a5a34'); // 面团、蜜玉米、菜叶团
    m.cyl(bx0 + 0.6, v + 0.7, bz, bz + 0.35, 0.42, 0.36, '#9a9286', M.stone, 12); m.cyl(bx0 + 0.6, v + 0.7, bz + 0.3, bz + 0.36, 0.3, 0.3, '#5a5248', M.stone, 12); m.cyl(bx0 + 0.75, v + 0.85, bz + 0.3, bz + 0.95, 0.07, 0.1, '#8a8276', M.stone, 6); // 石臼和杵
    m.box(bx0 + 0.3, v + 1.3, bz, bx0 + 0.95, v + 1.55, bz + 0.14, '#c89a5a', M.plank); m.box(bx0 + 0.95, v + 1.38, bz + 0.02, bx0 + 1.1, v + 1.47, bz + 0.1, '#e05a3a', M.plank); m.box(bx0 + 0.2, v + 1.6, bz, bx0 + 0.7, v + 1.68, bz + 0.03, '#b8b8c0', M.metal); m.pk(0); // 刻了一半的木头小鱼、小刀
    for (let i = 0; i < 4; i++) { const y = v - 1.6 + i * 0.9; m.box(u + 2.28, y - 0.04, z0 + 6.4, u + 2.3, y + 0.04, z0 + 7.6, '#5a4a3a', M.metal); } m.box(u + 2.2, v - 1.7, z0 + 7.5, u + 2.3, v + 1.7, z0 + 7.6, W2, M.plank); // 墙上挂工具的横杆
    m.cyl(u + 2.0, v - 1.0, z0 + 6.1, z0 + 6.4, 0.25, 0.25, '#8a8a90', M.metal, 8); m.box(u + 2.0, v + 0.9, z0 + 5.8, u + 2.25, v + 1.1, z0 + 7.4, '#8a6a46', M.plank); // 挂着的小锅、木锯
    // 工坊北墙挂一只浅工具匣，工具可点选，给工作台前留出转身空间。
    m.pk(PK.workshop);
    {
      const x=u-1.02,y=v-1.98,z=z0+.13, copper='#b37641', dark='#4f3930';
      for(const s of [-1,1]){
        m.box(x+s*.921-.076,y-.161,z,x+s*.921+.076,y+.563,z+2.42,W2,M.plank);
        m.box(x+s*.921-.083,y-.176,z+.127,x+s*.921+.083,y+.565,z+.246,copper,M.metal);
      }
      m.box(x-1.016,y-.158,z+.367,x+1.017,y+.489,z+2.061,dark,M.plank);
      m.box(x-1.112,y-.206,z+2.061,x+1.112,y+.572,z+2.288,'#b68452',M.plank);
      for(let i=0;i<3;i++){
        const t=z+.413+i*.541;
        m.box(x-.843,y+.489,t,x+.843,y+.567,t+.49,i===2?'#557365':W,M.plank);
        for(const s of [-1,1])m.stem([x+s*.267,y+.553,t+.25],[x+s*.267,y+.635,t+.25],.041,.041,copper,M.metal,5);
        m.stem([x-.267,y+.635,t+.25],[x+.267,y+.635,t+.25],.043,.043,'#dab575',M.metal,7);
      }
      for(let i=0;i<3;i++){
        const cx=x-.757+i*.361, cy=y+.161, sz=z+2.288, t=sz+.533-.079*i;
        m.cyl(cx,cy,sz,t,.068,.072,'#b48348',M.plank,8);
        m.cyl(cx,cy,sz+.028,t-.112,.149,.151,['#ad5948','#437b78','#ded6b2'][i],M.cloth,10);
        for(const dz of [sz,t-.112])m.cyl(cx,cy,dz,dz+.063,.176,.175,W2,M.plank,10);
      }
      m.box(x+.28,y-.043,z+2.288,x+.923,y+.379,z+2.532,'#785440',M.plank);
      m.box(x+.29,y-.038,z+2.532,x+.914,y+.372,z+2.589,'#d5bb8e',M.plank);
      for(const s of [-1,1])m.stem([x+.6+s*.086,y+.153,z+2.583],[x+.6+s*.213,y+.158,z+2.897],.034,.037,'#6b7678',M.metal,6);
    }
    m.pk(0);
    // 晾架（南边）：玉米、干花、熏鱼
    { const cy = v + 1.6; m.box(u - 2.0, cy - 0.06, z0 + 6.6, u + 0.4, cy + 0.06, z0 + 6.75, W, M.plank); const sw0 = m.sway; m.sway = 0.25;
      for (let i = 0; i < 5; i++) { const x = u - 1.8 + i * 0.5; m.box(x - 0.01, cy - 0.01, z0 + 5.9, x + 0.01, cy + 0.01, z0 + 6.6, '#c8b088', M.cloth); if (i % 2 === 0) m.cyl(x, cy, z0 + 5.0, z0 + 5.9, 0.12, 0.16, '#e8c040', M.flat, 7); else m.ball(x, cy, z0 + 5.5, 0.18, 0.5, i === 1 ? '#b8865a' : '#c87a8a', M.flat, 4, 7); } m.sway = sw0; }
    m.cyl(u - 1.8, v + 1.6, z0 + 0.15, z0 + 1.3, 0.38, 0.34, '#7a5a3a', M.plank, 10); m.cyl(u - 1.8, v + 1.6, z0 + 1.2, z0 + 1.25, 0.32, 0.32, '#5a8ab0', M.water, 10); // 水桶
    for (let i = 0; i < 2; i++) m.ball(u + 0.2 + i * 0.7, v + 1.7, z0 + 0.75, 0.38, 0.6, '#c8b088', M.cloth, 5, 9); // 两袋玉米
    m.box(u - 2.75, v - 2.4, z0 + 5.6, u - 2.6, v - 1.0, z0 + 6.6, '#c89a5a', M.plank); m.box(u - 2.78, v - 2.1, z0 + 5.8, u - 2.74, v - 1.3, z0 + 6.4, '#5a3a22', M.plank); // 门口的小木牌
  }
  // 星环亭。中轴自吊桥贯穿门槛，地球和签筒分置两翼。机械的护栏、铜箍也参与碰撞。
  const GATE_A=235*D2R, GD=[Math.cos(GATE_A),Math.sin(GATE_A)];
  const GATEI=(()=>{
    if(!CITY)return null;
    const R0=CITY.rimR(GATE_A),c=[TC[0]+GD[0]*(R0+12),TC[1]+GD[1]*(R0+12)];
    const at=(d,s=0)=>[c[0]+GD[0]*d-GD[1]*s,c[1]+GD[1]*d+GD[0]*s];
    return {R0,c,r:7,z:.45,globe:at(-.04,-2.88),lever:at(-.28,2.64),seats:[-1,1].map(s=>({at:at(-2.13,4.777*s),front:at(-2.13,3.88*s)})),door:at(4.6),front:at(-4.1),yaw:Math.atan2(GD[0],-GD[1])};
  })();
  const poleGold='#d8b377',poleBronze='#94704a',poleBlue='#315862',poleDark='#253d49';
  function starPortico(m,G,snow){
    const [cx,cy]=G.c,Z=G.z,[gx,gy]=G.globe,[lx,ly]=G.lever;
    const TAU=Math.PI*2, ag=poleGold,dk=poleDark,br=poleBronze,teal=poleBlue,iv='#efe1bb',verd='#699588';
    const at=(d,s,h)=>[cx+GD[0]*d-GD[1]*s,cy+GD[1]*d+GD[0]*s,Z+h];
    const arc=(a,r,h)=>at(Math.cos(a)*r,Math.sin(a)*r,h);
    const sheet=(a,b,r,R,h,k,c,mat=M.metal)=>m.quad(arc(a,r,h),arc(a,R,k),arc(b,R,k),arc(b,r,h),c,mat);
    function ring(r,R,h,k,c,mat=M.metal,n=56){
      for(let j=0;j<n;j++)sheet(j*TAU/n,(j+1)*TAU/n,r,R,h,k,c,mat);
    }
    const cinch=(x,y,z,h,r,R,c,mat=M.metal,n=18)=>m.cyl(x,y,Z+z,Z+h,r,R,c,mat,n);
    // 灰浆填满拼缝，碎石亮边沿半径变化。暗青琉璃、黄铜和象牙石嵌一枚八方星。
    cinch(cx,cy,-.04,.066,5.26,5.23,'#8a8677',M.flat,56);
    for(let j=0;j<4;j++){
      const r=[1.78,2.48,3.34,4.17][j],R=[2.47,3.33,4.16,5.19][j],n=16+8*j;
      for(let i=0;i<n;i++){
        const a=TAU*(i+.013+j*.355)/n,b=a+.974*TAU/n;
        const col=['#dbd0ba','#d3cabc','#c0b8a7','#e1d4bc','#cfbfac'][(j*5+i*3+Math.floor(i/4))%5];
        sheet(a,b,r+.012,R-.014,.084,.084,col,M.stone);
        sheet(a,b,R-.014,R,.084,.067,'#b0a796',M.flat);
        if(j===0||j===3){
          const w=(a+b)*.5,e=j===0?.04:.028,rr=(r+R)/2;
          m.quad(arc(w-e,rr,.091),arc(w,r+.074,.091),arc(w+e,rr,.091),arc(w,R-.078,.091),i%2?verd:br,M.flat);
        }
      }
    }
    ring(2.451,2.496,.091,.091,br);
    ring(4.151,4.191,.091,.091,'#947855');
    ring(5.135,5.194,.091,.091,verd);
    cinch(cx,cy,.067,.081,1.81,1.81,teal,M.flat,48);
    for(const [a,b,c] of [[1.727,1.78,ag],[1.55,1.568,iv],[1.334,1.369,ag],[.39,.482,br],[.361,.397,iv]])ring(a,b,.096,.096,c);
    for(let j=0;j<64;j++){
      const t=TAU*j/64,w=j%4?.005:.016;
      sheet(t-w,t+w,j%4?1.635:1.578,1.71,.099,.099,j%4?ag:iv);
    }
    for(let j=0;j<16;j++){
      const a=TAU*j/16,tip=arc(a,j%2?.936:j%4?1.223:1.506,.109),b=arc(a,.32,.104);
      const h=j%2?.104:.198;
      m.tri(arc(a-h,.575,.104),tip,b,j%2?'#82b4a8':j%4?ag:iv,M.flat);
      m.tri(b,tip,arc(a+h,.575,.104),j%2?'#5d9289':j%4?br:'#c3995f',M.metal);
      if(j%2)m.ball(...arc(a,1.16,.098),.041,.034,iv,M.flat,3,6);
    }
    cinch(cx,cy,.103,.127,.398,.37,ag);
    cinch(cx,cy,.125,.137,.303,.276,'#58a496');
    for(let j=0;j<8;j++)m.tri(arc(j*TAU/8,.245,.139),arc((j+.5)*TAU/8,.099,.139),arc((j+1)*TAU/8,.245,.139),iv,M.flat);
    // 雨檐以上是敞开的环形穹桁。细脊从柱顶拢到天窗，不遮门上时钟。
    const rb=3.53,raise=4.57;
    for(const side of [-1,1])for(const end of [-1,1]){
      const [x,y]=at(end*2.29,side*2.686,0);
      const trim=(h,k,r,R,c,mat,n)=>cinch(x,y,h,k,r,R,c,mat,n);
      trim(0,.36,.495,.46,'#aa9a80',M.stone,12);
      trim(.36,.485,.46,.418,br);
      trim(.482,1.26,.412,.367,teal,M.metal,12);
      trim(1.25,1.48,.42,.365,ag);
      trim(1.48,1.88,.361,.305,'#e2ceaa',M.stone,12);
      trim(1.88,9.15+raise,.302,.251,'#ecdfc4',M.stone,12);
      for(let j=0;j<8;j++){
        const a=TAU*j/8,pt=(h,r)=>[x+Math.cos(a)*r,y+Math.sin(a)*r,Z+h];
        m.stem(pt(1.888,.292),pt(9.093+raise,.246),.029,.024,'#d1b994',M.flat,5);
        m.ball(...pt(.84,.384),.046,.109,ag,M.metal,3,6);
      }
      trim(1.795,1.89,.326,.326,ag);
      trim(2.005,2.1,.326,.326,br);
      m.oz+=raise;
      trim(8.731,8.826,.287,.287,br);
      trim(9.021,9.116,.287,.287,ag);
      trim(9.15,9.63,.29,.437,teal);
      trim(9.62,9.765,.463,.466,ag);
      trim(9.765,10.35,.378,.58,'#dbc9ab',M.stone,12);
      trim(10.30,10.55,.593,.611,br);
      const angle=Math.atan2(side*2.686,end*2.29);
      for(const s of [-1,1]){
        let prev=arc(angle+s*.065,rb,8.73);
        for(let j=1;j<=6;j++){
          const f=j/6,next=arc(angle+s*(.065+.237*(1-Math.cos(f*TAU/4))),rb,8.73+1.84*Math.sin(f*TAU/4));
          m.stem(prev,next,.075,.074,teal,M.metal,7);prev=next;
        }
        m.ball(...arc(angle+.126*s,rb,10.06),.083,.227,ag,M.metal,3,6);
      }
      m.oz-=raise;
    }
    m.oz+=raise;
    // 内檐的藏蓝天花、铜星点和窗棂
    for(let i=0;i<48;i++){
      const a=i*TAU/48,b=(i+1)*TAU/48,mid=(a+b)/2;
      sheet(a,b,3.933,3.07,10.53,10.53,i%2?dk:teal,M.flat);
      sheet(a,b,3.07,3.07,10.53,11.17,i%2?teal:dk);
      sheet(a,b,3.933,3.933,10.53,11.19,i%2?teal:dk);
      sheet(a,b,3.07,3.932,11.17,11.19,teal);
      for(const rr of [3.058,3.95]){
        const r=rr<3.4?rr-.015:rr+.014;
        sheet(a,b,r,rr,10.486,10.593,ag);
        sheet(a,b,rr,r,11.011,11.151,br);
      }
      m.quad(arc(a+.02,3.058,10.849),arc(mid,3.045,10.65),arc(b-.02,3.058,10.849),arc(mid,3.045,11.005),i%4?ag:iv,M.flat);
      if(i%2===0)m.ball(...arc(a,3.49,10.462),.082,.143,'#ffcf84',M.glow,3,6);
    }
    ring(3.18,3.235,10.502,10.502,ag);
    ring(3.78,3.815,10.502,10.502,br);
    for(let i=0;i<16;i++){
      const a=TAU*i/16;
      let p=arc(a,3.56,11.16);
      for(let j=1;j<=8;j++){
        const w=j*1.179/8,q=arc(a,3.56*Math.cos(w),11.16+5.77*Math.sin(w));
        m.stem(p,q,i%2?.062:.087,.061,i%2?br:verd,M.metal,8);p=q;
      }
      const tip=arc(a,1.35,16.58);
      m.stem(p,tip,.074,.069,ag,M.metal,6);
      m.ball(...tip,.1,.267,ag,M.metal,4,7);
    }
    for(const [r,h,c]of [[3.334,13.177,br],[2.557,15.182,verd],[1.358,16.57,ag]]){
      ring(r,r,h-.15,h+.149,c);
      ring(r-.04,r+.04,h+.149,h+.194,snow?'#eaf2f1':ag);
    }
    for(const sd of [-1,1]){
      const point=(h,r)=>arc(sd*TAU/4,r,h);
      m.stem(point(10.56,3.38),point(8.92,3.38),.029,.031,br,M.metal,6);
      const [x,y]=point(0,3.38);
      cinch(x,y,8.565,8.921,.31,.06,teal);
      cinch(x,y,8.517,8.608,.31,.313,ag);
      cinch(x,y,7.89,8.523,.193,.244,'#ffcd79',M.glow,8);
      cinch(x,y,7.803,7.945,.114,.251,br);
      m.ball(x,y,Z+7.736,.073,.187,ag,M.metal,4,7);
      for(let j=0;j<4;j++){
        const a=j*TAU/4,v=(h,r)=>[x+r*Math.cos(a),y+r*Math.sin(a),Z+h];
        m.stem(v(7.91,.222),v(8.55,.269),.024,.024,br,M.metal,5);
      }
    }
    m.oz-=raise;
    // 静态天球仪。黄铜护圈和子午环支撑在青金石底座上；转动时复用这里的刻度。
    m.pk(PK.globe);
    const cg=(z,h,r,R,c,mat,n=24)=>cinch(gx,gy,z,h,r,R,c,mat,n);
    cg(.055,.295,1.189,1.111,br);cg(.29,.59,1.09,.972,dk);cg(.58,.697,.99,.93,ag);
    cg(.697,1.035,.884,.496,verd);cg(1.027,2.108,.447,.356,teal);
    cg(2.1,2.291,.474,.448,ag);cg(2.281,2.568,.49,.803,'#975939',M.plank);
    cg(2.56,2.693,.869,.908,ag);cg(2.69,2.806,.887,.84,dk);cg(2.806,2.935,.224,.124,ag);
    const pos=(a,r,h)=>[gx+r*Math.cos(a),gy+r*Math.sin(a),Z+h];
    for(let i=0;i<48;i++){
      const a=TAU*i/48,b=TAU*(i+1)/48;
      m.quad(pos(a,1.29,5.274),pos(b,1.29,5.274),pos(b,1.29,5.425),pos(a,1.29,5.425),i%6?br:ag,M.metal);
      m.quad(pos(a,1.29,5.425),pos(b,1.29,5.425),pos(b,1.134,5.425),pos(a,1.134,5.425),i%3?ag:iv,M.metal);
      m.quad(pos(a,1.134,5.425),pos(b,1.134,5.425),pos(b,1.134,5.274),pos(a,1.134,5.274),teal,M.metal);
      m.stem(pos(a,1.279,5.439),pos(a,i%3?1.213:1.15,5.439),.009,.009,dk,M.flat,4);
      if(i%6===0){
        m.stem(pos(a,.386,2.128),pos(a,.458,1.017),.04,.055,ag,M.metal,6);
        m.ball(...pos(a,1.041,.448),.061,.115,ag,M.metal,4,6);
      }
      if(i%12===3){
        m.stem(pos(a,.746,2.54),pos(a,1.213,3.818),.069,.06,teal,M.metal,8);
        m.stem(pos(a,1.213,3.818),pos(a,1.217,5.318),.06,.04,ag,M.metal,6);
        m.ball(...pos(a,1.217,4.503),.094,.165,verd,M.metal,4,6);
      }
      const mer=t=>pos(GATE_A+.382,1.153*Math.cos(t),5.35+2.865*Math.sin(t));
      m.stem(mer(a),mer(b),.033,.034,ag,M.metal,6);
    }
    cg(7.77,8.31,.064,.061,br);
    m.ball(gx,gy,Z+8.344,.11,.21,ag,M.metal,5,8);
    m.pk(PK.lever);
    const cl=(z,h,r,R,c,mat,n=16)=>cinch(lx,ly,z,h,r,R,c,mat,n);
    cl(.042,.284,.989,.964,br);cl(.267,.559,.929,.732,dk);
    cl(.544,.69,.757,.744,ag);cl(.688,2.671,.718,.612,'#825041',M.plank);
    cl(2.666,2.889,.701,.788,br);cl(2.877,3.035,.801,.806,teal);
    cl(3.019,3.151,.813,.79,ag);cl(3.141,3.192,.737,.715,dk);
    cl(3.186,3.255,.624,.616,br);cl(3.251,3.296,.569,.565,'#6ba59a');
    for(let i=0;i<16;i++){
      const a=TAU*i/16,p=(r,h)=>[lx+r*Math.cos(a),ly+r*Math.sin(a),Z+h];
      m.stem(p(.75,3.207),p(i%4?.668:.569,3.319),.023,.023,ag,M.metal,6);
      m.stem(p(.707,.694),p(.621,2.737),.044,.038,teal,M.metal,6);
      m.ball(...p(.643,2.528),.042,.108,ag,M.metal,4,5);
    }
    for(const sign of [-1,1]){
      const at=(h,s)=>[lx-GD[1]*s*sign,ly+GD[0]*s*sign,Z+h];
      m.stem(at(3.281,.305),at(3.736,.231),.093,.098,br,M.metal,8);
      m.stem(at(3.685,.069),at(3.685,.269),.104,.131,ag,M.metal,10);
      m.ball(...at(3.685,.306),.084,.191,teal,M.metal,5,7);
    }
    m.pk(0);
  }
  // 星环亭下是两段侧向错动的玄武岩，下有露出的青晶。入口与旧地面保持同一个轮廓。
  function starCrag(m,G,rr,snow){
    const [cx,cy]=G.c,z=G.z,count=40,TAU=2*Math.PI;
    const pt=(a,r,h)=>[cx+Math.cos(a)*r,cy+Math.sin(a)*r,h];
    const tone=(palette,k,n)=>palette[Math.min(palette.length-1,Math.floor(H(k,n)*palette.length))];
    const cap=snow?'#eef4fa':'#7a9f5f',base=snow?'#c8d8e4':'#73704c';
    const band=[
      [1,z,0,0,0,[cap]],
      [1.002,z-.304,.002,.163,.0,[base,'#8c7854']],
      [.993,-.791,.009,.206,.04,['#a28a62','#ad9268','#967d57']],
      [.963,-1.46,.027,.511,.056,['#7c6657','#887068','#80645a']],
      [.884,-2.04,.017,.845,.043,['#746858','#5f5951']],
      [.936,-2.26,.021,.87,.057,['#9c8872','#938276','#998574']],
      [.885,-4.21,.056,1.37,.16,['#76675b','#957f68','#887362','#987e6c']],
      [.727,-5.684,.084,1.644,.31,['#685953','#655753','#675850']],
      [.761,-6.26,.079,1.691,.37,['#8a7566','#80695b','#786259']],
      [.635,-8.32,.11,1.68,.47,['#5c5557','#6e5c56','#68564f']],
      [.374,-10.409,.13,2.066,.177,['#554947','#5f5050','#595054']],
      [.296,-12.285,.126,1.495,-.05,['#525059','#5c4b47','#3e4049']],
      [.088,-13.987,.068,.76,-.099,['#3f404a','#544e54']]
    ];
    const rows=band.map(([mult,h,jitter,w,shear],row)=>Array.from({length:count},(_,k)=>{
      const a=TAU*k/count;
      const trait=.42*Math.sin(5*a+4)+.31*Math.cos(9*a)+.65*(H(812,k)-.5);
      const layer=row<5?.58*Math.sin(3*a-.14)+.54*(H(319,k)-.5):
        .61*Math.sin(2*a+2.3)+.402*Math.cos(5*a+.8)+.48*(H(913,k)-.5);
      const shift=row<5?0:.021*Math.sin(a*6+row*.62);
      const p=pt(a+shift,rr(a)*(mult+trait*jitter),h+layer*w);
      p[0]+=shear;p[1]-=.572*shear;return p;
    }));
    for(let row=1;row<rows.length;row++)for(let i=0;i<count;i++){
      rows[row][i][2]=Math.min(rows[row][i][2],rows[row-1][i][2]-.127);
    }
    for(let k=0;k<count;k++){
      const j=(k+1)%count;
      m.tri([cx,cy,z],rows[0][k],rows[0][j],cap,snow?M.snow:M.grass);
      for(let row=1;row<band.length;row++){
        const a=rows[row-1],b=rows[row];
        const ink=tone(band[row][5],k,row<4?114:row<7?29:150);
        m.quad(a[k],b[k],b[j],a[j],ink,row===1&&snow?M.snow:M.rock);
      }
      const last=rows[rows.length-1];
      m.tri(last[k],[-.08+cx,.08+cy,-14.82],last[j],'#393b46',M.rock);
    }
    // 层间出露的晶簇。每根从岩石内长出，六块晶面共用一圈，尖端亮边向外。
    const jewel=(a,r,h,w,length,seed)=>{
      const side=H(seed,4)*.547-.223,drift=.4+.397*H(seed,199);
      const at=(k,radius,p)=>{
        const q=pt(a,r+drift*p,h-length*p);
        const b=k*TAU/6+a;
        return [q[0]+Math.cos(b)*w*radius+side*p,q[1]+Math.sin(b)*w*radius-side*p*.732,q[2]];
      };
      for(let j=0;j<6;j++){
        m.quad(at(j,1,0),at(j,.944,.705),at(j+1,.944,.705),at(j+1,1,0),
          ['#41958a','#386e72','#497e7b','#55a99a','#6ebba6','#387f80'][j],M.metal);
        m.tri(at(j,.944,.705),at(0,0,1),at(j+1,.944,.705),j%2?'#85d4c2':'#b9eddb',j===1?M.glow:M.flat);
      }
    };
    for(const k of [2,3,11,19,24,34,36]){
      const a=Math.atan2(rows[8][k][1]-cy,rows[8][k][0]-cx);
      const h=rows[8][k][2]+.146;
      const r=Math.hypot(rows[8][k][0]-cx,rows[8][k][1]-cy)-.471;
      jewel(a,r,h,.231+H(k,31)*.296,2.94+H(k,309)*2.47,k);
      jewel(a-.046,r-.188,h+.23,.231,2.15+H(k,394)*1.96,k+108);
    }
    jewel(.33,.24,-11.46,.68,4.74,192);
    jewel(.61,.916,-11.75,.38,3.895,193);
    // 顶缘少量苔藓，长根由同一条岩缝伸出。背风侧藤叶一年四季都有不同长度。
    for(let k=0;k<count;k++){
      const a=TAU*k/count,near=Math.cos(a-GATE_A);
      if(near<-.903)continue;
      const r=rr(a),P=(d,h,t=0)=>pt(a+t,r+d,z+h);
      if(k%4===1&&!snow)m.moss(P(-.113,-.648),[Math.cos(a),Math.sin(a),.18],.412,.228,k+916);
      if(k%3===1||H(k,98)<.12)continue;
      const sw=m.sway;
      let p=P(-.56,-.29);
      const len=3.628+H(k,917)*5.964,az=.02+.071*H(k,13);
      for(let j=0;j<7;j++){
        const w=j/6;
        const q=P(.128-Math.sin(w*2.7)*.195,-.702-len*w,Math.sin(j*.706+.37*k)*az);
        const R=.103*(1-.81*w);
        m.stem(p,q,R,R*.76,k%3?'#785844':'#56483b',M.bark,6);
        if(j===2||j===5){
          const t=P(.128,-.927-len*w-1.195,az*(j===2?-1:1));
          m.stem(q,t,R*.662,.013,'#775038',M.bark,4);
        }
        if(!snow&&j<6&&(k+j)%3){
          m.sway=.154;
          for(let l=0;l<3;l++)m.leaf(q,a-.96+l,-.788+.092*l,.283+H(j+k,l)*.242,
            ['#5b8368','#8faa70','#629369'][l],.258);
          m.sway=sw;
        }
        p=q;
      }
    }
  }
  function gateIsle(m, o) {
    const G = GATEI; if (!G) return; const [cx, cy] = G.c, z = G.z, snow = o.snow;
    const rr=t=>G.r*(1+.06*Math.sin(3*t+1)+.04*Math.sin(5*t));
    starCrag(m,G,rr,snow);
    starPortico(m,G,snow);
    // 门：石头拱券是固定的，两扇门板会开（gateDyn）
    const [dx, dy] = G.door, warp = P2().warp; if (warp && PP.DEST) warp(m, [dx, dy, z], G.yaw+Math.PI, 0, 0, () => PP.DEST.doorFrame(m, dx, dy, z, PK.gate));
    // 旅人的小花园：把入口、转盘和门前的通道留出来，树荫与歇脚处放在两侧。
    const gp = (d, s, h) => [cx + GD[0] * d - GD[1] * s, cy + GD[1] * d + GD[0] * s, z + h];
    const gb = (d0, s0, h0, d1, s1, h1, col, mat) => {
      const p = (d, s, h) => gp(d, s, h);
      m.quad(p(d0, s0, h1), p(d1, s0, h1), p(d1, s1, h1), p(d0, s1, h1), col, mat);
      m.quad(p(d0, s0, h0), p(d1, s0, h0), p(d1, s0, h1), p(d0, s0, h1), col, mat);
      m.quad(p(d1, s1, h0), p(d0, s1, h0), p(d0, s1, h1), p(d1, s1, h1), col, mat);
      m.quad(p(d0, s1, h0), p(d0, s0, h0), p(d0, s0, h1), p(d0, s1, h1), col, mat);
      m.quad(p(d1, s0, h0), p(d1, s1, h0), p(d1, s1, h1), p(d1, s0, h1), col, mat);
    };
    for (const side of [-1, 1]) {
      const sd=side+979,autumn=o.season==='autumn',spring=o.season==='spring';
      const hues=autumn?['#c27c38','#da9847','#ebc168','#b56133']:side<0?
        ['#548164','#708f54','#93ac66','#b5bd73']:['#406d5d','#669674','#81a777','#a2b77c'];
      const low=autumn?['#8d7843','#b08c4f','#8a7046']:['#547763','#668954','#93ad77'];
      const petals=autumn?['#eab65f','#db8740','#fbd495']:side<0?
        ['#fbdbca','#f3b7ab','#e89a91']:['#d4c3ed','#aa9cd9','#f1dbed'];
      const local=(d,s,h)=>gp(d,s*side,h);
      const wood=(a,b,r,t)=>m.stem(a,b,r,t,'#795643',M.bark,r>.13?10:6);
      function floret(p,n,sc=1){
        const [x,y,h]=p;
        for(let j=0;j<5;j++){
          const a=(j+n)*1.25664,b=a+.61;
          m.tri([x,y,h],[x+Math.cos(a)*.119*sc,y+Math.sin(a)*.119*sc,h+.092*sc],
            [x+Math.cos(b)*.137*sc,y+Math.sin(b)*.137*sc,h+.131*sc],petals[(j+n)%3],M.flat);
        }
        m.ball(x,y,h+.063*sc,.039*sc,.076*sc,'#ffdf90',M.flat,3,5);
      }
      // 枝梢按簇展开。每片叶有弯曲的叶脊，根部暗、叶尖亮，树荫里保留柔和的体积。
      // 用连续四个三角面表达叶片的翻折，两面都能看到，不重复提交正反两层棱柱。
      function spray(center,r,rz,palette,seed,large,flower){
        const sw=m.sway,rr=large?5:3,hue=palette.map(c=>g3.hex(c));
        function normal(u,v,w){
          const d=Math.hypot(u,v,w)||1;
          return [u/d,v/d,w/d];
        }
        const amp=large?.28:.183;
        m.sway=amp;
        for(let j=0;j<rr;j++){
          const a=2.4*j+seed*.624;
          const span=(.376+.211*H(seed,j))*r,up=(.812-j*.36+H(j,seed)*.448)*rz;
          const v=[center[0]+Math.cos(a)*span,center[1]+Math.sin(a)*span,center[2]+up];
          const w=r*(.325+.103*H(j,39+seed)),h=rz*(.612+.226*H(seed+28,j));
          const color=hue[0].map(x=>x*(.791+.044*(rr-j)));
          m.stem(center,v,.035*r,.017*r,'#705340',M.bark,4);
          m.blob(...v,w*.97,h*.79,color,M.leaf,seed+j*473,3,7);
          const n=large?33:12;
          for(let l=0;l<n;l++){
            const turn=2.4*l+a,dz=2*(l+.5)/n-1,rad=Math.sqrt(1-dz*dz);
            const x=Math.cos(turn),y=Math.sin(turn);
            const root=[v[0]+w*x*rad*.827,v[1]+w*y*rad*.827,v[2]+h*dz*.699];
            const len=w*(.793+.336*H(l+77,seed+j));
            const slope=dz*.972+.523*H(seed,j+l);
            const p=(d,side,rise)=>[root[0]+len*(x*d-y*side),root[1]+len*(y*d+x*side),root[2]+len*(d*slope+rise)*1.817];
            const lift=.221*H(j+seed,l);
            const tip=p(.89,0,lift-.119),mid=p(.38,0,lift+.163);
            const c=hue[Math.min(hue.length-1,Math.floor((.307+.29*dz+.399*H(l+seed,j))*hue.length))];
            const lo=c.map(x=>.807*x),hi=c.map(x=>Math.min(1,.036+x*1.081));
            const base=normal(x,y,.4+dz),upper=normal(x,y,1.01+dz);
            for(const side of [-1,1]){
              const edge=p(.441,side*.368,lift);
              const normalAt=normal(x-.337*y*side,y+.337*x*side,.717+dz);
              m.triN(root,mid,edge,base,upper,normalAt,lo,c,c,M.leaf);
              m.triN(mid,tip,edge,upper,base,normalAt,c,hi,c,M.leaf);
            }
            if(flower&&l===17+j%4)floret(mid,seed+j,1.021);
          }
        }
        m.sway=sw;
      }
      // 冬天叶子落尽，积雪沿枝杈起伏。每条雪脊两端收住，前后颜色不同，露出树皮和越冬的果实。
      function rime(a,b,r,n){
        const dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy);
        if(len<.149||Math.abs(a[2]-b[2])>len*4.27)return;
        const lx=dy/len,ly=-dx/len,steps=len>.808?6:4;
        let before;
        for(let i=0;i<=steps;i++){
          const t=i/steps,k=.049+t*.88;
          const w=r*(.78+.33*H(n,sd+i))*(.134+.911*Math.sin(Math.PI*t)**.52);
          const p=(side,up)=>[a[0]+dx*k+lx*side*w,a[1]+dy*k+ly*side*w,
              a[2]+(b[2]-a[2])*k+w*up+r*.431];
          const cur=[p(-.966,.088),p(-.614,1.117),p(.109,1.632),p(.796,1.135),p(1,-.173),p(.067,-.586)];
          if(before)for(let j=0;j<6;j++){
            const k=(j+1)%6;
            m.quad(before[j],before[k],cur[k],cur[j],j>3?'#acbfd0':j===0||j===3?'#cfdfeb':i%3?'#ecf4f4':'#f7f6f0',M.snow);
          }
          if(!i||i===steps)for(let j=2;j<6;j++)m.tri(cur[0],cur[i?j-1:j],cur[i?j:j-1],'#c7d8e3',M.snow);
          before=cur;
        }
      }
      function hips(p,n,size=1){
        const count=3+n%2;
        for(let j=0;j<count;j++){
          const a=j*2.405+n,r=size*(.049+.027*H(sd+j,n));
          const q=[p[0]+Math.cos(a)*size*.079,p[1]+Math.sin(a)*size*.078,p[2]-size*(.09+.23*H(sd+n,j))];
          m.stem(p,q,.009,.007,'#7f4736',M.bark,3);
          m.ball(...q,r,r*2.684,['#d84833','#ff8352','#ae3231'][(j+n)%3],M.flat,3,6);
        }
      }
      // 两株向岛外伸展的花木，靠近亭柱的一面人工修过枝。枝尖不跨越旅客的座位和通路。
      const dz=side<0?1.29:-.19;
      const trunk=[local(1.13,5.63,-.16),local(1.21,5.59,2.67),
        local(1.03,5.786,5.97),local(1.347,5.62,8.59+dz),local(1.271,5.939,10.47+dz)];
      const bark=[.42,.273,.198,.139,.043];
      for(let j=1;j<trunk.length;j++)wood(trunk[j-1],trunk[j],bark[j-1],bark[j]);
      for(let j=0;j<6;j++){
        const a=j*1.047+sd;
        wood(local(1.15,5.62,1.51),local(1.15+Math.cos(a)*.828,5.62+Math.sin(a)*.619,.128),.185,.046);
      }
      const tops=[[.375,5.194,9.867,.737],[2.716,5.29,8.853,1.056],
        [-.493,6.081,7.53,1.024],[1.877,6.637,10.53,1.186],[1.26,5.724,11.819,.901],
        [2.381,5.62,11.11,.839],[.21,5.931,12.281,.798]];
      for(let j=0;j<tops.length;j++){
        const [d,s,h,r]=tops[side<0?j:(j+3)%tops.length],q=local(d,s,h+dz);
        const base=trunk[h<9?2:3],f=j*.522-.82;
        const elbow=[(base[0]+q[0])*.5+.19*Math.sin(f),(base[1]+q[1])*.5+.148*Math.cos(f),(base[2]+q[2])*.5-.42];
        wood(base,elbow,.138,.097);wood(elbow,q,.093,.047);
        if(snow){
          const n=sd*13+j*17;
          rime(base,elbow,.159,n+47);rime(elbow,q,.125,n);
          for(let k=0;k<4;k++){
            const a=(k+.48*H(n,k))*1.572+n*.182;
            const breath=r*(.56+.38*H(k+4,n));
            const dir=Math.cos(a),out=Math.sin(a);
            const w=H(n+14,k),h0=h+dz;
            const pos=(l,m,rise)=>local(d+breath*(dir*l-out*m),
                Math.max(h0<8.5?5.736:4.847,s+breath*(out*l+dir*m)),h0+rise);
            const pivot=pos(.56,w*.31-.17,.083+w*.793);
            const end=pos(.975,.054-w*.124,.4+w*1.197);
            const twig=pos(.77,(k%2?1:-1)*.432,.34+w*.624);
            wood(q,pivot,.048,.029);wood(pivot,end,.031,.008);wood(pivot,twig,.024,.008);
            rime(q,pivot,.079,n+k*8);
            if(k!==j%4)rime(pivot,end,.043,n+k*14);
            if(w>.523){
              const split=pos(1.135,w*.384,1.69+w*.421);
              wood(end,split,.014,.005);
            }
            if((n+k)%3===0)hips(twig,n+k,.961);
            else if(w<.33)m.ball(...end,.025,.082,'#e39565',M.flat,3,5);
          }
        }else{
          const bloom=spring&&(side<0?j%3!==1:j%4===1);
          const leafy=bloom?[side<0?'#a36468':'#725986',...petals.slice().reverse()]:hues;
          spray(q,r,r*(.854+.482*H(j+31,sd)),leafy,sd+71*j,true,bloom);
          for(let k=0;k<4;k++){
            const a=k*1.66+j+sd;
            const tip=local(d+Math.sin(a)*r*.772,s+Math.cos(a)*r*.7,h+dz-.163);
            wood(q,tip,.044,.022);
            if(!autumn&&(k+j)%3===0){
              const sway=m.sway;m.sway=.265;
              for(let n=0;n<5;n++){
                const t=local(d+Math.sin(a)*r*.772+n*.027,s+Math.cos(a)*r*.7,h+dz-.16-.283*n);
                if(n>0)m.stem(tip,t,.013,.008,low[0],M.leaf,3);
                floret(t,n+sd,1.21-n*.111);
              }
              m.sway=sway;
            }
          }
        }
      }
      // 柚木靠背椅。扶手间、椅面前沿和靠背都能点选，两侧的坐面共用相同的碰撞轮廓。
      const center=-2.13;
      m.pk(PK.rest+(side>0?1:0));
      const bar=(d,s,h,e,b,k,c,mat=M.plank)=>gb(d+center,Math.min(s*side,b*side),h,e+center,Math.max(s*side,b*side),k,c,mat);
      for(let j=0;j<4;j++)bar(-1.193,4.394+j*.236,1.094,1.193,4.618+j*.236,1.284,j%2?'#a36843':'#af7748');
      for(const d of [-1.004,1.004]){
        for(const off of [4.54,5.156])bar(d-.066,off-.066,.011,d+.066,off+.066,1.118,poleBlue,M.metal);
        bar(d-.09,4.452,.853,d+.09,5.245,1.122,poleDark,M.metal);
        bar(d-.052,5.26,1.241,d+.052,5.374,3.311,poleBlue,M.metal);
        bar(d-.067,4.563,1.266,d+.067,4.662,2.104,poleBlue,M.metal);
        bar(d-.121,4.431,2.074,d+.121,5.33,2.229,'#a66c46');
        m.ball(...local(d+center,4.46,2.093),.087,.12,poleGold,M.metal,4,8);
      }
      for(let j=0;j<3;j++)bar(-1.161,5.248,1.746+j*.465,1.16,5.334,2.145+j*.465,j%2?'#a06542':'#9c5f3e');
      bar(-1.196,5.216,3.151,1.196,5.367,3.309,poleBlue,M.metal);
      for(let j=-3;j<=3;j++){
        const x=center+j*.297;
        m.quad(local(x-.105,5.231,2.433),local(x,5.229,2.617),local(x+.105,5.231,2.433),local(x,5.229,2.245),poleGold,M.metal);
      }
      m.pk(0);
      // 风口两端的矮树篱、石楠和报春花。桥头留空，沿岛缘的花随风错落起伏。
      for(let i=0;i<26;i++){
        const a=i<18?.406+.754*i/17:2.285+.473*(i-18)/7;
        const rad=5.584+H(i+14,sd)*.572,d=Math.cos(a)*rad,s=Math.sin(a)*rad;
        const p=local(d,s,.041);
        if(Math.hypot(p[0]-cx,p[1]-cy)>rr(Math.atan2(p[1]-cy,p[0]-cx))-.243)continue;
        const h=.328+H(i,sd)*.479;
        m.blob(...p,.259+.252*H(sd,i),h*.558,snow?'#e1eef4':'#7a8066',snow?M.snow:M.rock,i+sd);
        if(snow){
          if(i%4===0){
            const p1=local(d+.067,s+.058,h+.579),p2=local(d+.161,s-.093,h+1.024);
            wood(p,p1,.031,.014);wood(p1,p2,.017,.007);hips(p2,i+sd,.859);
            const split=local(d-.223,s+.147,h+.897);
            wood(p1,split,.014,.006);rime(p1,split,.048,i+sd);
          }else if(i%3){
            const sw=m.sway;m.sway=.074;
            const tuft=local(d,s,h*.322);
            for(let j=0;j<5;j++){
              const a=i+j*2.477+side;
              m.leaf(tuft,a,.49+H(i,sd+j)*.527,.242+H(i+3,sd+j)*.237,['#547466','#78907a','#96ac8d'][j%3],.158);
            }
            m.sway=sw;
          }
          continue;
        }
        spray(local(d,s,h*.757),.36+.128*H(sd,i),.87*h,low,sd+23*i,false,false);
        const sw=m.sway;m.sway=.27;
        for(let k=0;k<3;k++){
          const b=local(d+(k-1)*.178,s-.159+h*.028*k,h*1.672+.218+H(sd+36,i+k)*.412);
          m.stem(p,b,.017,.01,low[1],M.leaf,4);
          m.leaf(b,1.42*k+sd+i,-.697,.263,hues[k],.14);
          floret(b,sd+k,i%3===0?1.16:.892);
        }
        m.sway=sw;
      }
    }
    // 石铺面的罗盘嵌线指向吊桥和门，旅人一眼能看明白往哪边走。
    for (const side of [-1, 1]) {
      const p = gp(side * 3.6, 0, 0.1), a = gp(side * 4.2, 0, 0.1), b = gp(side * 3.4, -0.28, 0.1), c = gp(side * 3.4, 0.28, 0.1);
      m.tri(a, b, p, '#8fa69b', M.stone); m.tri(a, p, c, '#ad9170', M.stone);
    }
    // 城市模块与岸线共用同一组桥端坐标。
    CITY.gateBridge(m,o,G);
  }
  /* 随机长出来、落下来的东西（0.40，PP.ECO 的 feat）：野花一小片一小片、蘑菇圈、陨石、神树的果子、野蜂窝、挂在树上的风筝 */
  function ecoFeats(m, o) {
    const L = (o.eco && o.eco.feat) || []; if (!L.length || !CITY) return; const GX = (PP.FORT && PP.FORT.GROVE_XY) || [], zAt = (u, v) => { const t = Math.atan2(v - TC[1], u - TC[0]), r = Math.hypot(u - TC[0], v - TC[1]); return r < CITY.basR(t) ? CITY.GT : 0.4; };
    for (const f of L) { const k = f.k;
      if (k === 'meteor' && f.u != null) { const z = zAt(f.u, f.v); m.blob(f.u, f.v, z, 0.45, 0.3, '#3a3438', M.stone, 7); m.ball(f.u, f.v, z + 0.15, 0.22, 0.2, '#9ad8ff', M.glow, 5, 8); m.blob(f.u + 0.3, f.v - 0.2, z, 0.9, 0.06, '#5a4a3a', M.soil, 3); }
      else if (k === 'fairy' && f.u != null) { const z = zAt(f.u, f.v), n = 11; for (let i = 0; i < n; i++) { const a = (i / n) * 6.28, x = f.u + Math.cos(a) * 1.6, y = f.v + Math.sin(a) * 1.6, hh = 0.25 + H(i, f.u) * 0.25; m.cyl(x, y, z, z + hh, 0.06, 0.05, '#efe6d0', M.flat, 6); m.ball(x, y, z + hh, 0.2, 0.1, H(i, 7) < 0.5 ? '#c89a6a' : '#e8d8b8', M.flat, 4, 8); } }
      else if (k === 'fruit' && f.u != null) for (let i = 0; i < (f.n || 3); i++) m.ball(f.u + (H(i, 3) - 0.5) * 1.6, f.v + (H(i, 4) - 0.5) * 1.6, 0.18, 0.2, 0.2, '#f0c040', M.metal, 5, 8);
      else if (k === 'wild' && f.u != null) { const z = zAt(f.u, f.v), N = Math.round(8 + f.r * 10), sw0 = m.sway; m.sway = 0.4;
        for (let i = 0; i < N; i++) { const a = H(i, f.u * 3) * 6.28, rr = Math.sqrt(H(i, f.v * 3)) * f.r, x = f.u + Math.cos(a) * rr, y = f.v + Math.sin(a) * rr;
          if (f.sp === 'berry') { m.foliage(x, y, z + 0.15, 0.3, 0.15, ['#4a8a3a', '#5a9a44'], 8, i, 0.25); if (f.ripe && i % 2 === 0) m.ball(x + 0.1, y, z + 0.22, 0.07, 0.08, '#e83a3a', M.flat, 4, 6); }
          else if (f.sp === 'sun') { const hh = 2.2 + H(i, 9) * 1.2; m.stem([x, y, z], [x, y, z + hh], 0.05, 0.035, '#5a8a3a', M.leaf); m.leaf([x, y, z + hh * 0.5], a, 0.3, 0.5, '#5a9a44'); m.cyl(x, y, z + hh, z + hh + 0.08, 0.38, 0.38, '#f0c020', M.flat, 12); m.cyl(x + 0.01, y, z + hh + 0.08, z + hh + 0.12, 0.18, 0.18, '#5a3a20', M.flat, 10); }
          else { const hh = f.sp === 'poppy' ? 0.7 : f.sp === 'daisy' ? 0.45 : 0.35; m.stem([x, y, z], [x, y, z + hh], 0.02, 0.015, '#5a8a3a', M.leaf, 4); const col = f.sp === 'poppy' ? '#e8402a' : f.sp === 'daisy' ? '#ffffff' : i % 3 ? '#f4d030' : '#f0f0ea'; if (f.sp === 'dandelion' && i % 3 === 0) m.ball(x, y, z + hh + 0.12, 0.14, 0.14, '#f4f4ee', M.flat, 5, 8); else { for (let p2 = 0; p2 < 5; p2++) { const b = p2 * 1.2566 + i; m.leaf([x + Math.cos(b) * 0.07, y + Math.sin(b) * 0.07, z + hh], b, 0.15, 0.16, col, 0.4); } m.ball(x, y, z + hh + 0.03, 0.05, 0.04, f.sp === 'poppy' ? '#2a1a20' : '#f0b020', M.flat, 3, 6); } } }
        m.sway = sw0; }
      else if (k === 'hive' && GX[f.gi]) { const [x, y, hh] = GX[f.gi], z = zAt(x, y) + Math.max(5, hh * 0.45); for (let i = 0; i < 4; i++) m.ball(x + 0.9, y, z - i * 0.35, 0.45 - i * 0.07, 0.22, i % 2 ? '#c89848' : '#b88838', M.flat, 5, 10); m.ball(x + 1.0, y, z - 1.2, 0.08, 0.06, '#2a2018', M.flat, 3, 6); if (f.ripe) m.cyl(x + 0.9, y + 0.5, zAt(x, y), zAt(x, y) + 0.4, 0.2, 0.18, '#e8a830', M.glass, 8); }
      else if (k === 'kite' && GX[f.gi]) { const [x, y, hh] = GX[f.gi], z = zAt(x, y) + Math.max(8, hh * 0.85); m.quad([x + 1.2, y, z + 1.0], [x + 1.9, y + 0.1, z], [x + 1.2, y, z - 1.2], [x + 0.5, y - 0.1, z], f.col || '#e85a4a', M.cloth); const sw0 = m.sway; m.sway = 0.6; for (let i = 0; i < 5; i++) m.quad([x + 1.2, y, z - 1.2 - i * 0.5], [x + 1.3, y, z - 1.2 - i * 0.5], [x + 1.35 + Math.sin(i) * 0.2, y, z - 1.7 - i * 0.5], [x + 1.25 + Math.sin(i) * 0.2, y, z - 1.7 - i * 0.5], i % 2 ? '#f4f0e6' : (f.col || '#e85a4a'), M.cloth); m.sway = sw0; } }
  }
  /* 住在岛上的大家添置的东西（0.39，按浮岛长了多少年解锁：PP.ECO.ADDS） */
  function adds(m, o) {
    const A = new Set((o.eco && o.eco.add) || []); if (!A.size || !CITY) return; const WD = '#8a6a46', WD2 = '#6a4a30';
    if (A.has('birdhouse')) for (const [lv, deg] of [[2, 20], [2, 150], [3, 100], [3, 230]]) { const a = deg * D2R, r = GAL[lv] - 0.15, x = TC[0] + Math.cos(a) * r, y = TC[1] + Math.sin(a) * r, z = Z[lv] + 5.4; m.box(x - 0.04, y - 0.04, Z[lv] + 3.3, x + 0.04, y + 0.04, z, WD2, M.plank); m.box(x - 0.35, y - 0.35, z, x + 0.35, y + 0.35, z + 0.6, ['#c87a5a', '#6a9ab0', '#d8b05a', '#8ab06a'][deg % 4], M.plank); m.gable(x - 0.45, y - 0.45, x + 0.45, y + 0.45, z + 0.6, 0.35, 'u', '#7a5a3a', M.plank, 0.05); m.cyl(x + Math.cos(a) * 0.36, y + Math.sin(a) * 0.36, z + 0.25, z + 0.27, 0.11, 0.11, '#2a2018', M.flat, 10); } // 鸟屋
    if (A.has('bunting')) { const sw0 = m.sway; m.sway = 0.4; const P0 = [25.9, 47.2, 6.2], P1 = [36.8, 49.6, 6.0], n = 18; for (let i = 0; i < n; i++) { const t0 = i / n, t1 = (i + 0.7) / n, sag = (t) => -Math.sin(t * Math.PI) * 1.2, a = [P0[0] + (P1[0] - P0[0]) * t0, P0[1] + (P1[1] - P0[1]) * t0, P0[2] + (P1[2] - P0[2]) * t0 + sag(t0)], b = [P0[0] + (P1[0] - P0[0]) * t1, P0[1] + (P1[1] - P0[1]) * t1, P0[2] + (P1[2] - P0[2]) * t1 + sag(t1)]; m.tri(a, b, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2 - 0.9], ['#e85a4a', '#f0c040', '#5aa0d8', '#6ac06a', '#f4f0e6'][i % 5], M.cloth); } m.sway = sw0; for (const P of [P0, P1]) m.box(P[0] - 0.08, P[1] - 0.08, CITY.GT, P[0] + 0.08, P[1] + 0.08, P[2] + 0.2, WD2, M.plank); } // 彩旗
    if (A.has('lanterns')) for (const [x, y] of [[21.3, 46.6], [26.7, 46.6], [21.3, 52.5]]) { const z = CITY.GT; m.box(x - 0.35, y - 0.35, z, x + 0.35, y + 0.35, z + 0.3, '#a8a090', M.stone); m.cyl(x, y, z + 0.3, z + 1.6, 0.14, 0.12, '#b0a898', M.stone, 8); m.box(x - 0.4, y - 0.4, z + 1.6, x + 0.4, y + 0.4, z + 1.75, '#a8a090', M.stone); m.box(x - 0.28, y - 0.28, z + 1.75, x + 0.28, y + 0.28, z + 2.35, '#f2c070', M.glow); m.cyl(x, y, z + 2.35, z + 2.9, 0.6, 0.06, '#9a9284', M.stone, 8); m.moss([x - 0.2, y, z + 2.5], [0, 0, 1], 0.25, 0.08, x * 7); } // 石灯笼
    if (A.has('swing')) { const sw0 = m.sway; m.sway = 0.3; const a = 150 * D2R, r = GAL[1] - 0.6, x = TC[0] + Math.cos(a) * r, y = TC[1] + Math.sin(a) * r, tx = -Math.sin(a), ty = Math.cos(a); for (const sd of [-0.5, 0.5]) m.box(x + tx * sd - 0.03, y + ty * sd - 0.03, 2.4, x + tx * sd + 0.03, y + ty * sd + 0.03, Z[2] - 0.8, '#c8b088', M.cloth); m.box(x - 0.6 * Math.abs(tx) - 0.2 * Math.abs(ty), y - 0.6 * Math.abs(ty) - 0.2 * Math.abs(tx), 2.3, x + 0.6 * Math.abs(tx) + 0.2 * Math.abs(ty), y + 0.6 * Math.abs(ty) + 0.2 * Math.abs(tx), 2.45, WD, M.plank); m.sway = sw0; } // 秋千
    if (A.has('bridge2') && CITY.POND) { const P0 = CITY.POND, x = P0.u1 - 1.8, z = CITY.WL + 0.7; for (let y = P0.v0 - 0.6; y < P0.v1 + 0.6; y += 0.42) m.box(x - 0.7, y, z, x + 0.7, y + 0.36, z + 0.12, (Math.round(y * 3) % 2) ? WD : '#9a7a52', M.plank); for (const sd of [-1, 1]) m.box(x + sd * 0.72 - 0.05, P0.v0 - 0.6, z + 0.9, x + sd * 0.72 + 0.05, P0.v1 + 0.6, z + 1.0, WD2, M.plank); } // 池上的小木桥
    if (A.has('treehut')) { const a = 25 * D2R, r = 12, x = TC[0] + Math.cos(a) * r, y = TC[1] + Math.sin(a) * r, z = 52; m.box(x - 1.4, y - 1.4, z, x + 1.4, y + 1.4, z + 0.2, WD, M.plank); m.box(x - 1.2, y - 1.2, z + 0.2, x + 1.2, y + 1.2, z + 2.4, '#b8945a', M.plank); m.gable(x - 1.6, y - 1.6, x + 1.6, y + 1.6, z + 2.4, 1.3, 'u', '#8a5a3a', M.plank, 0.2); m.box(x + 1.21, y - 0.3, z + 1.0, x + 1.25, y + 0.3, z + 1.7, '#2a2018', 0); } // 观鸟屋
  }
  function build(o) {
    const m = new Mesh(), F1 = RM[o.focus || o.cut?.focus];
    // 单间自成一只剖面模型。门窗收口、壁饰、灯具和摆件都用同一层、同一个房间。
    // 不让别层屋檐、门外的挂灯、树枝或其它房间的家具参与深度、阴影和拾取。
    if (F1) {
      const cut={vu:1,vv:1,low:.3,...o.cut,lv:F1.lv,focus:F1.id};
      o={...o,cut,focus:F1.id};
      if(F1.c)roundRoom(m,F1,cut,o);
      else inFrame(m,F1,()=>rectRoom(m,F1,cut,o));
      interiors(m,cut,o);
      if(F1.hut)hutExtras(m,cut,o);
      return m;
    }
    if (CITY) CITY.BUSY = ROOMS.filter((r) => r.c && r.lv === 1).map((r) => [r.c[0], r.c[1], r.c[2] + 1.2]).concat([[TC[0], TC[1], 12.2], [SHRINE.u, SHRINE.v, 3.6], [WORKSHOP.u, WORKSHOP.v, 3.6]].concat(GATEI ? [[TC[0] + GD[0] * (GATEI.R0 - 2), TC[1] + GD[1] * (GATEI.R0 - 2), 2.4]] : []));
    if(CITY)CITY.FLAT=MODS.map(({poly})=>{
      const x=poly.map(p=>p[0]), y=poly.map(p=>p[1]);
      return [Math.min(...x)-.8,Math.min(...y)-.8,Math.max(...x)+.8,Math.max(...y)+.8];
    });
    if(CITY){
      // 温室和码头外侧压低土面。把石块、苔藓和岸边芦苇留在入口之外。
      const [x,y,r]=RM.green.c;
      CITY.FLAT.push([x-r-.27,y-r-.27,x+r+.27,y+r+.27],[20.56,44.11,27.704,49.706]);
      for(const hut of HUTS)if(hut.lv===1){
        const [a,b,c,d]=bbox(hut);
        CITY.FLAT.push([a-.417,b-.417,c+.417,d+.417]);
        CITY.BUSY.push([(a+c)/2,(b+d)/2,Math.hypot(c-a,d-b)*.5]);
      }
      CITY.BUSY.push([24,47.051,4.314]);
    }
    const cut = o.cut || null;
    if (CITY) CITY.build(m, o, { pkFish: PK.fish, pkRelic: PK.relic, quayLamps: true });
    else deckAndHull(m, cut, o);
    if (o.cityOnly || PP.CITY_ONLY) return m;
    treeHome(m, cut, o);
    if (showLv(cut,1)) { workshop(m, o); adds(m, o); gateIsle(m, o); }
    modules(m, cut, o);
    for (const r of ROOMS) if (showLv(cut, r.lv)) { if (isRound(r)) roundRoom(m, r, cut, o); else inFrame(m, r.rot ? r : null, () => leanWrap(m, Z[r.lv], r.lean, () => rectRoom(m, r, cut, o))); }
    for (const p of PASS) if (showLv(cut, p.lv)) inFrame(m, p.F, () => passage(m, p, cut, o));
    for (const op of OPEN) { if (!showLv(cut, op[0])) continue; const z = Z[op[0]]; inFrame(m, frameOf(op[6]), () => { m.box(op[1], op[2], z - 1, op[3], op[4], z, '#8a7e70', M.stone, o.snow ? '#eef4fa' : '#9a8a6e', o.snow ? M.snow : M.stone); for (let a = op[1] + 1.2; a < op[3] - 0.6; a += 2.6) for (const b of [op[2] + 1, op[4] - 1]) if (!roomAt(...toW(frameOf(op[6]), a, b), op[0] - 1)) /* 底下就是房间（屋顶花园在餐厅顶上）就不用斜撑 */ m.quad([a, b, z - 1], [a + 0.25, b, z - 1], [a + 0.25 + (a - (op[1] + op[3]) / 2) * 0.12, b, z - 7], [a + (a - (op[1] + op[3]) / 2) * 0.12, b, z - 7], C.TIMBER, M.plank); }); }
    for (const p of PARA) { if (!showLv(cut, p[0])) continue; const [lv, a, b, c, d] = p, z = Z[lv]; inFrame(m, frameOf(p[5]), () => { m.box(a, b, z, c, d, z + 1.4, C.STONE2, M.stone); const L = Math.max(c - a, d - b), n = Math.floor(L / 1.3); for (let i = 0; i < n; i += 2) { const t = i / n, t2 = (i + 1) / n; c - a > d - b ? m.box(a + (c - a) * t, b, z + 1.4, a + (c - a) * t2, d, z + 2.3, C.STONE, M.stone) : m.box(a, b + (d - b) * t, z + 1.4, c, b + (d - b) * t2, z + 2.3, C.STONE, M.stone); } }); }
    for (const r of RAMPS) { if (r.out || r.spiral || !showLv(cut, r.a)) continue; const z0 = Z[r.a], z1 = Z[r.b], part = cut && cut.lv === r.a; m.stairs(r.lo, part ? r.lo + (r.hi - r.lo) * 0.4 : r.hi, r.v0, r.v1, z0, part ? z0 + (z1 - z0) * 0.4 : z1, 'u', '#8a7a6a', part ? 8 : 20, true); if (!part) stairRails(m, r, cut); }
    roofs(m, cut, o);
    interiors(m, cut, o);
    extras(m, cut, o);
    plants(m, cut, o);
    if (showLv(cut,1)) ecoFeats(m, o);
    carveDoors(m);
    frontPortal(m,cut);
    return m;
  }
  // 门洞一定是通的：完全落在门洞里（离地 0.45 以上、门楣以下）的东西都拿掉——
  // 墙上的木筋、横梁、垂下来的装饰偶尔会画到门洞里，人走不过去，看着也像门被堵死了
  /* 池塘：池岸是圆润、有点不规整的一圈，水从边上的浅色慢慢变到中间的深色；岸上一圈大小不一的石头和青苔，
     角上长芦苇和香蒲，水面漂着带缺口的睡莲叶和小花；西边一个伸进水里的小木栈台，站在上面能钓鱼 */
  /* 林中湖：岸是草地和圆石头，水清得能看见底；湖底是一座被遗弃的古城——石柱、拱门、塌了一半的房子、一座斜斜的小塔，长满水草。
     北边一道石阶从岸上一路伸进水里，往下走就到古城广场；东边水满了从缺口流出去，挂成瀑布落到船体外面 */
  function lakeScene(m, q, o) {
    const snow = o.snow, [a, b, c, d] = q.r, L = LAKE, N = 64, zb = L.bot, H2 = (x, y) => H(x * 3.1 + 7, y * 1.7 + 2);
    const P = (k, f, zz) => { const t = (k / N) * 6.2832, w = lakeR(t) * f; return [L.u + Math.cos(t) * L.rx * w, L.v + Math.sin(t) * L.ry * w, zz]; };
    const angOf = (u, v) => Math.atan2((v - L.v) / L.ry, (u - L.u) / L.rx);
    const STEP_A = -Math.PI / 2, OUT_A = 0.05, FISH_A = angOf(FISH.u, FISH.v), near = (t, a0, w) => Math.abs(Math.atan2(Math.sin(t - a0), Math.cos(t - a0))) < w;
    // 岸：湖外面那圈草地（一条条拼起来，不压到水上）
    const gt = snow ? '#eef4fa' : '#7e9e5a', gm = snow ? M.snow : M.grass;
    for (let v = b; v < d - 0.01; v += 0.5) { const v1 = Math.min(d, v + 0.5); let u0 = null; for (let u = a; u < c + 0.25; u += 0.5) { const out = u < c - 0.01 && !inLake(u + 0.25, v + 0.25, -0.2); if (out && u0 == null) u0 = u; if ((!out || u >= c - 0.01) && u0 != null) { m.box(u0, v, -1.2, Math.min(u, c), v1, 0, '#6a5a48', M.stone, gt, gm); u0 = null; } } }
    // 湖壁：上半截长着苔藓的土石，下面是古城的旧城墙（一块块大石砖）；越往下越收
    for (let k = 0; k < N; k++) { const A0 = P(k, 1.04, 0), A1 = P(k + 1, 1.04, 0), M0 = P(k, 0.99, -4), M1 = P(k + 1, 0.99, -4), B0 = P(k, 0.8, zb), B1 = P(k + 1, 0.8, zb);
      m.quad(A0, A1, M1, M0, snow ? '#dfe8ee' : (k % 2 ? '#5f7a4e' : '#6a8452'), M.grass); m.quad(M0, M1, B1, B0, ['#6e7a78', '#66726e', '#727e76'][k % 3], M.stone); }
    for (let k = 0; k < N; k++) m.tri([L.u, L.v, zb], P(k, 0.8, zb), P(k + 1, 0.8, zb), '#b6ac8c', M.stone); // 湖底的细沙
    // 水面（能点：对着水面点一下就抛竿）
    m.pk(PK.fish); for (let k = 0; k < N; k++) m.tri([L.u, L.v, L.z], P(k, 1.0, L.z), P(k + 1, 1.0, L.z), snow ? '#7fb8c8' : '#3f9aa8', M.lake); /* 冬天也不结冰（湖底有发光的石头，水是温的），照样能潜水 */ m.pk(0);
    // 岸边：一圈圆石头、芦苇、几片睡莲（石阶、出水口、钓鱼的位置空着）
    for (let k = 0; k < N; k += 2) { const t = (k / N) * 6.2832; if (near(t, STEP_A, 0.32) || near(t, OUT_A, 0.2) || near(t, FISH_A, 0.22)) continue; const [u, v] = P(k + H2(k, 1), 1.06, 0), r = 0.38 + H2(k, 2) * 0.45; m.blob(u, v, -0.25, r, r * 0.6, snow ? '#e8eef4' : ['#9a9488', '#8a857a', '#a8a090'][k % 3], M.stone, k);
      if (!snow && H2(k, 3) < 0.4) { const sw0 = m.sway; m.sway = 0.35; for (let j = 0; j < 5; j++) { const ru = u + (H2(k, j + 5) - 0.5) * 1.2, rv = v + (H2(j, k) - 0.5) * 1.2, h = 2 + H2(j, k + 9) * 1.6; m.cyl(ru, rv, -0.6, h - 0.6, 0.06, 0.03, '#6a8a3a', M.leaf, 4, false); m.cyl(ru, rv, h - 1.3, h - 0.5, 0.11, 0.08, '#7a5030', M.leaf, 5); } m.sway = sw0; } }
    if (!snow) { const sw0 = m.sway; m.sway = 0.3; for (let i = 0; i < 9; i++) { const t = i * 0.83 + 0.4; if (near(t, STEP_A, 0.4) || near(t, OUT_A, 0.3)) continue; const f = 0.62 + H2(i, 4) * 0.26, [u, v] = P((t / 6.2832) * N, f, 0); m.cyl(u, v, L.z + 0.02, L.z + 0.06, 0.55 + H2(i, 6) * 0.3, 0.55, '#4f8a44', M.leaf, 9, true); if (i % 3 === 0) { m.ball(u + 0.2, v, L.z + 0.2, 0.18, 0.14, '#f4b8c8', 0, 3, 6); m.ball(u + 0.2, v, L.z + 0.28, 0.07, 0.07, '#ffe9a8', 0, 3, 5); } } m.sway = sw0; }
    // 北边的石阶：从岸上一级级伸进水里，一直通到湖底古城的广场（潜水下去的路）
    { const [su, sv] = P((STEP_A / 6.2832) * N, 1.05, 0); for (let i = 0; i < 16; i++) { const v0 = sv + i * 0.62, zt = -0.6 - i * 1.15; if (zt < zb + 0.4) break; m.box(su - 1.6, v0, Math.max(zb, zt - 1.4), su + 1.6, v0 + 0.62, zt, i % 2 ? '#c2b8a4' : '#b4ab98', M.stone); if (i % 4 === 1) for (const x of [su - 1.75, su + 1.75]) m.box(x - 0.22, v0, zt, x + 0.22, v0 + 0.5, zt + (i < 3 ? 1.6 : 0.6 + H2(i, x) * 1.6), '#a8a090', M.stone); } }
    // ---- 湖底的古城 ----
    const ST = '#cfc6b4', ST2 = '#b8b0a0', MOSS = '#5f8a52', cu = L.u, cv = L.v;
    m.cyl(cu, cv, zb, zb + 0.4, 4.4, 4.4, ST2, M.stone, 20, true); // 广场
    for (let i = 0; i < 9; i++) { const a2 = i * 0.7 + 0.2, r = 1.2 + (i % 3) * 1.1, u = cu + Math.cos(a2) * r, v = cv + Math.sin(a2) * r; m.box(u - 0.6, v - 0.6, zb + 0.4, u + 0.6, v + 0.6, zb + 0.5 + H2(i, 1) * 0.25, i % 2 ? '#c8c0ae' : '#a8a090', M.stone); } // 翘起来的石板
    const HS = [7.5, 3.6, 10, 2.2, 8.6, 5, 2.8];
    HS.forEach((h, i) => { const a2 = (i / HS.length) * 6.2832 + 0.3, u = cu + Math.cos(a2) * 4.7, v = cv + Math.sin(a2) * 4.7; m.box(u - 0.7, v - 0.7, zb + 0.4, u + 0.7, v + 0.7, zb + 1.1, ST2, M.stone); m.cyl(u, v, zb + 1.1, zb + 1.1 + h, 0.46, 0.42, ST, M.stone, 10);
      if (h > 6) { m.box(u - 0.66, v - 0.66, zb + 1.1 + h, u + 0.66, v + 0.66, zb + 1.6 + h, ST2, M.stone); m.box(u - 0.5, v - 0.5, zb + 1.6 + h, u + 0.5, v + 0.5, zb + 1.75 + h, MOSS, M.grass); } else m.blob(u, v, zb + 1.1 + h, 0.42, 0.25, MOSS, M.grass, i); });
    { const a2 = 2.7, u0 = cu + Math.cos(a2) * 2.6, v0 = cv + Math.sin(a2) * 2.6; for (let k = 0; k < 6; k++) m.box(u0 + k * 0.62 - 0.32, v0 - 0.38 + k * 0.1, zb + 0.4, u0 + k * 0.62 + 0.32, v0 + 0.38 + k * 0.1, zb + 1.1, k % 2 ? ST : '#c4bcaa', M.stone); } // 倒下的一根柱子
    // 拱门：两根方柱 + 一圈拱券
    { const u = cu + 0.4, v = cv + 5.6; for (const x of [-1.9, 1.9]) m.box(u + x - 0.5, v - 0.5, zb, u + x + 0.5, v + 0.5, zb + 6.4, ST, M.stone); for (let k = 0; k <= 8; k++) { const t = (k / 8) * Math.PI, x = -Math.cos(t) * 1.9, zz = zb + 6.4 + Math.sin(t) * 1.6; m.box(u + x - 0.42, v - 0.5, zz - 0.3, u + x + 0.42, v + 0.5, zz + 0.45, k % 2 ? ST : ST2, M.stone); } m.box(u - 0.6, v - 0.55, zb + 7.9, u + 0.6, v + 0.55, zb + 8.4, MOSS, M.grass); }
    // 塌了一半的房子：两面墙，墙上有窗洞
    { const u = cu - 4.4, v = cv + 1.4, W = '#d6ccb6';
      m.box(u - 0.3, v - 2.2, zb, u + 0.3, v - 0.6, zb + 6.2, W, M.stone); m.box(u - 0.3, v + 0.6, zb, u + 0.3, v + 2.2, zb + 4.4, W, M.stone); m.box(u - 0.3, v - 0.6, zb, u + 0.3, v + 0.6, zb + 1.6, W, M.stone); m.box(u - 0.3, v - 0.6, zb + 3.6, u + 0.3, v + 0.6, zb + 4.4, W, M.stone);
      m.box(u - 0.3, v - 2.2, zb, u + 2.8, v - 1.6, zb + 5.0, W, M.stone); m.box(u + 0.9, v - 2.25, zb + 1.6, u + 1.9, v - 1.55, zb + 3.4, '#3a4a50', 0);
      m.box(u - 0.4, v - 2.3, zb + 6.2, u + 0.4, v - 1.0, zb + 6.5, MOSS, M.grass); }
    // 一座小塔：圆的，顶上塌了一圈，里面还亮着一块会发光的蓝石头
    { const u = cu + 3.4, v = cv - 3.0, top = zb + 12.6; m.cyl(u, v, zb, top, 1.9, 1.7, '#c4baa6', M.stone, 14, false);
      for (let k = 0; k < 10; k++) { const t = (k / 10) * 6.2832, hh = 0.4 + H2(k, 7) * 1.6; m.box(u + Math.cos(t) * 1.55 - 0.3, v + Math.sin(t) * 1.55 - 0.3, top, u + Math.cos(t) * 1.55 + 0.3, v + Math.sin(t) * 1.55 + 0.3, top + hh, k % 3 ? '#c4baa6' : MOSS, k % 3 ? M.stone : M.grass); }
      for (const [t, zz] of [[0.4, 3], [2.4, 6.4], [4.2, 9.4]]) m.box(u + Math.cos(t) * 1.75 - 0.35, v + Math.sin(t) * 1.75 - 0.35, zb + zz, u + Math.cos(t) * 1.75 + 0.35, v + Math.sin(t) * 1.75 + 0.35, zb + zz + 1.4, '#2e3a40', 0);
      m.cyl(u, v, top - 1.2, top + 0.9, 0.45, 0.05, '#9fe8ff', M.glow, 6); }
    // 半埋在沙里的石像的头
    { const u = cu - 1.6, v = cv - 4.6; m.ball(u, v, zb + 0.9, 1.15, 1.0, '#d0c6b0', M.stone, 6, 10); for (const x of [-0.4, 0.4]) m.box(u + x - 0.12, v + 0.95, zb + 1.2, u + x + 0.12, v + 1.1, zb + 1.4, '#5a5048', 0); m.blob(u, v, zb + 1.8, 0.6, 0.3, MOSS, M.grass, 3); }
    // 水草：一丛丛从湖底往上长，轻轻摆
    if (!snow) { const sw0 = m.sway; m.sway = 0.5; for (let i = 0; i < 22; i++) { const t = i * 0.97 + 0.5, f = 0.35 + H2(i, 11) * 0.42, [u, v] = P((t / 6.2832) * N, f, 0), h = 4 + H2(i, 12) * 7; if (Math.hypot(u - (cu + 3.4), v - (cv - 3.0)) < 2.6 || Math.hypot(u - (cu - 4.4), v - (cv + 1.4)) < 2.2 || Math.hypot(u - (cu + 0.4), v - (cv + 5.6)) < 2.4) continue;
      for (let j = 0; j < 3; j++) { const x = u + (H2(i, j) - 0.5) * 0.8, y = v + (H2(j, i) - 0.5) * 0.8; let px = x, py = y, pz = zb + 0.3; for (let k = 0; k < 6; k++) { const nx = x + Math.sin(k * 0.9 + i) * 0.35, ny = y + Math.cos(k * 0.7 + j) * 0.3, nz = zb + 0.3 + h * (k + 1) / 6; m.quad([px - 0.13, py, pz], [px + 0.13, py, pz], [nx + 0.1, ny, nz], [nx - 0.1, ny, nz], k % 2 ? '#3f7a4a' : '#4a8a52', M.leaf); px = nx; py = ny; pz = nz; } } } m.sway = sw0; }
    // 出水口：东边岸上开一道缺口，水顺着石槽流到甲板边上，挂成瀑布落下去
    { const [u0, v0] = P((OUT_A / 6.2832) * N, 0.96, 0); let u1 = u0; while (u1 < 60 && inPoly(u1, v0, 0)) u1 += 0.25; u1 = Math.max(u1, c);
      m.box(u0, v0 - 1.0, -1.6, u1 + 0.2, v0 + 1.0, -1.0, '#8a8478', M.stone); m.box(u0, v0 - 0.75, -1.05, u1 + 0.3, v0 + 0.75, L.z - 0.1, snow ? '#cfe2f0' : '#4aa8d8', snow ? M.snow : M.water);
      for (const y of [v0 - 1.05, v0 + 0.75]) m.box(u0, y, -1.6, u1 + 0.2, y + 0.3, -0.2, '#9a9488', M.stone);
      if (!snow) { m.box(u1 + 0.2, v0 - 0.75, -30, u1 + 0.6, v0 + 0.75, L.z - 0.1, '#7ac8e8', M.water); for (let k = 0; k < 9; k++) m.ball(u1 + 0.4 + (H2(k, 1) - 0.5) * 1.6, v0 + (H2(k, 2) - 0.5) * 2.6, -30 + H2(k, 3) * 2, 0.6 + H2(k, 4) * 0.6, 0.4, '#f4f8fc', 0, 3, 6); } }
  }
  function pond(m, P, zz, Q, WC, WM, snow) {
    const cu = (P.u0 + P.u1) / 2, cv = (P.v0 + P.v1) / 2, hu = (P.u1 - P.u0) / 2 - 0.35, hv = (P.v1 - P.v0) / 2 - 0.35, N = 44, DOCK = [P.v0 + 1.0, P.v0 + 3.0], wu = cu;
    const keep = (u, v) => !(u < cu && v > DOCK[0] - 0.6 && v < DOCK[1] + 0.6) && !(v > cv && Math.abs(u - wu) < 1.1); // 栈台和出水口那儿不摆石头
    const edge = (k, f = 1) => { const a = (k / N) * 6.2832, c = Math.cos(a), s2 = Math.sin(a), w = 1 + 0.05 * Math.sin(3 * a + 1.3) + 0.035 * Math.sin(5 * a + 0.4);
      return [cu + hu * f * w * Math.sign(c) * Math.pow(Math.abs(c), 0.55), cv + hv * f * w * Math.sign(s2) * Math.pow(Math.abs(s2), 0.55)]; };
    const mix = (a, b, t) => { const A = parseInt(a.slice(1), 16), B = parseInt(b.slice(1), 16), ch = (x, sh) => (x >> sh) & 255, r = (sh) => Math.round(ch(A, sh) + (ch(B, sh) - ch(A, sh)) * t); return '#' + ((1 << 24) | (r(16) << 16) | (r(8) << 8) | r(0)).toString(16).slice(1); };
    // 池底（从岸边往下斜进去，看水边时不会看到直上直下的槽）
    m.box(P.u0, P.v0, zz - 0.4, P.u1, P.v1, Q - 1.3, '#23414c', M.stone);
    for (let k = 0; k < N; k++) { const a0 = edge(k), a1 = edge(k + 1), b0 = edge(k, 0.82), b1 = edge(k + 1, 0.82); m.quad([a0[0], a0[1], Q - 0.05], [a1[0], a1[1], Q - 0.05], [b1[0], b1[1], Q - 1.25], [b0[0], b0[1], Q - 1.25], '#5a6a50', M.stone); }
    // 水面：四圈，边上浅（透出沙底的黄绿）中间深
    const deep = snow ? '#b8d4e8' : '#2f7f9e', shallow = snow ? '#dceaf4' : '#6cc0c8', F4 = [0, 0.38, 0.66, 0.86, 1];
    m.pk(PK.fish);
    for (let r = 0; r + 1 < F4.length; r++) { const col = mix(deep, shallow, (r + 0.5) / (F4.length - 1));
      for (let k = 0; k < N; k++) { const p0 = edge(k, F4[r]), p1 = edge(k + 1, F4[r]), q0 = edge(k, F4[r + 1]), q1 = edge(k + 1, F4[r + 1]);
        if (r === 0) m.tri([cu, cv, Q], [q0[0], q0[1], Q], [q1[0], q1[1], Q], col, WM); else m.quad([p0[0], p0[1], Q], [q0[0], q0[1], Q], [q1[0], q1[1], Q], [p1[0], p1[1], Q], col, WM); } }
    m.pk(0);
    // 岸：水边到外框之间铺一圈草地（比水面高一点），外沿是一圈叠起来的圆石
    const bankZ = Q + 0.3, grass = snow ? '#eef4fa' : '#6a9a4e', R0 = [P.u0 - 0.7, P.v0 - 0.7, P.u1 + 0.7, P.v1 + 0.7];
    const onRect = (k) => { const a = (k / N) * 6.2832, c = Math.cos(a), s2 = Math.sin(a), tu = c ? ((c > 0 ? R0[2] : R0[0]) - cu) / c : 1e9, tv = s2 ? ((s2 > 0 ? R0[3] : R0[1]) - cv) / s2 : 1e9, t = Math.min(Math.abs(tu), Math.abs(tv)); return [cu + c * t, cv + s2 * t]; };
    for (let k = 0; k < N; k++) { const a0 = edge(k), a1 = edge(k + 1), o0 = onRect(k), o1 = onRect(k + 1); m.quad([a0[0], a0[1], bankZ], [o0[0], o0[1], bankZ], [o1[0], o1[1], bankZ], [a1[0], a1[1], bankZ], k % 3 ? grass : shade(grass, 0.92), snow ? M.snow : 0);
      m.quad([a0[0], a0[1], Q - 0.05], [a0[0], a0[1], bankZ], [a1[0], a1[1], bankZ], [a1[0], a1[1], Q - 0.05], '#6a5a44', M.stone); }
    for (const [e0, e1, e2, e3] of [[R0[0], R0[1], R0[2], P.v0 - 0.45], [R0[0], P.v1 + 0.45, R0[2], R0[3]], [R0[0], R0[1], P.u0 - 0.45, R0[3]], [P.u1 + 0.45, R0[1], R0[2], R0[3]]]) m.box(e0, e1, zz, e2, e3, bankZ - 0.02, '#8a8070', M.stone);
    const SC = ['#9a948a', '#a8a298', '#8e887e', '#b0a898', '#857e74'];
    { let k = 0; const per = 2 * (R0[2] - R0[0] + R0[3] - R0[1]); for (let d = 0; d < per; d += 0.9, k++) { let u, v; const W = R0[2] - R0[0], Hh = R0[3] - R0[1];
        if (d < W) { u = R0[0] + d; v = R0[1]; } else if (d < W + Hh) { u = R0[2]; v = R0[1] + d - W; } else if (d < 2 * W + Hh) { u = R0[2] - (d - W - Hh); v = R0[3]; } else { u = R0[0]; v = R0[3] - (d - 2 * W - Hh); }
        const r = 0.42 + H(k, 61) * 0.2; if (keep(u, v)) m.ball(u, v, zz + 0.55 + H(k, 62) * 0.3, r, r * 0.8, SC[k % 5], M.stone, 4, 7, 0.12, k); } }
    // 水边一圈半泡在水里的石头，有的顶上长着青苔
    for (let k = 0; k < N; k += 2) { const e = edge(k + H(k, 71) * 0.8, 1.02), r = 0.3 + H(k, 72) * 0.25; if (!keep(e[0], e[1])) continue; m.ball(e[0], e[1], Q + 0.12, r, r * 0.7, SC[(k / 2) % 5], M.stone, 4, 7, 0.15, k + 3); if (!snow && H(k, 73) < 0.45) m.ball(e[0], e[1], Q + 0.12 + r * 0.45, r * 0.75, r * 0.3, '#6f9a4a', 0, 3, 7, 0.2, k, true); }
    if (snow) return;
    // 芦苇、香蒲：一丛一丛长在三个角上
    for (const [k0, n] of [[4, 7], [17, 6], [31, 8]]) for (let i = 0; i < n; i++) { const e = edge(k0 + i * 0.45, 0.93 + H(i, k0) * 0.12), hh = 2.2 + H(i, k0 + 1) * 1.6, lu = e[0] + (H(i, 5) - 0.5) * 0.3, lv = e[1] + (H(i, 6) - 0.5) * 0.3;
      m.tuft(lu, lv, Q, hh, 3, '#5f8f42', i + k0); if (i % 2 === 0) { m.box(lu - 0.03, lv - 0.03, Q, lu + 0.03, lv + 0.03, Q + hh + 0.3, '#6a8a40', 0); m.box(lu - 0.09, lv - 0.09, Q + hh - 0.25, lu + 0.09, lv + 0.09, Q + hh + 0.3, '#6a4228', 0); } }
    // 睡莲：叶子是带一个缺口的圆片，有几片上开着花
    for (let i = 0; i < 9; i++) { const a = H(i, 81) * 6.2832, f = 0.25 + H(i, 82) * 0.5, lu = cu + Math.cos(a) * hu * f, lv = cv + Math.sin(a) * hv * f, r = 0.45 + H(i, 83) * 0.35, gap = H(i, 84) * 6.2832, col = i % 3 ? '#4f9a48' : '#5fae52';
      if (Math.hypot(lu - (P.u0 + 2.2), lv - (DOCK[0] + DOCK[1]) / 2) < 1.8) continue; // 栈台前面留出来
      for (let j = 0; j < 9; j++) { const b0 = gap + 0.35 + (j / 9) * (6.2832 - 0.7), b1 = gap + 0.35 + ((j + 1) / 9) * (6.2832 - 0.7); m.tri([lu, lv, Q + 0.04], [lu + Math.cos(b0) * r, lv + Math.sin(b0) * r, Q + 0.04], [lu + Math.cos(b1) * r, lv + Math.sin(b1) * r, Q + 0.04], col, 0); }
      if (i % 3 === 1) { const fc = i % 2 ? '#f6f0f4' : '#f4a8c4'; for (let j = 0; j < 6; j++) { const b = j * 1.047 + i; m.ball(lu + Math.cos(b) * 0.16, lv + Math.sin(b) * 0.16, Q + 0.22, 0.13, 0.18, fc, 0, 3, 5); } m.ball(lu, lv, Q + 0.3, 0.09, 0.09, '#ffd95a', 0, 3, 5); } }
    // 小木栈台：从岸上伸进水里，两根木桩撑着，头上挂一盏小灯
    const du0 = P.u0 - 0.9, du1 = P.u0 + 2.4, dv0 = DOCK[0], dv1 = DOCK[1], dz = Q + 0.55;
    for (let k = 0; k < 6; k++) { const v0 = dv0 + k * (dv1 - dv0) / 6; m.box(du0, v0 + 0.02, dz - 0.2, du1, v0 + (dv1 - dv0) / 6 - 0.02, dz, ['#a8784a', '#9a6a40', '#b08250'][k % 3], M.plank); }
    for (const [u, v] of [[du1 - 0.2, dv0 + 0.2], [du1 - 0.2, dv1 - 0.2], [P.u0 + 0.6, dv0 + 0.2], [P.u0 + 0.6, dv1 - 0.2]]) m.box(u - 0.14, v - 0.14, Q - 1.2, u + 0.14, v + 0.14, dz - 0.2, '#6a4a2e', M.plank);
    m.box(du0 - 0.7, dv0 + 0.2, zz, du0, dv1 - 0.2, zz + 0.8, '#9a8e7e', M.stone); // 上栈台的一级石阶
    m.cyl(du1 - 0.2, dv1 - 0.2, dz, dz + 2.6, 0.08, 0.08, '#3a3448', M.metal, 5); m.box(du1 - 0.2, dv1 - 0.24, dz + 2.5, du1 + 0.4, dv1 - 0.16, dz + 2.6, '#3a3448', M.metal); m.cyl(du1 + 0.4, dv1 - 0.2, dz + 1.9, dz + 2.5, 0.2, 0.16, '#ffe9a8', M.glow, 6);
  }
  // 塔楼楼梯两边的扶手（顺着台阶斜上去），楼上楼梯井三面围一圈栏杆（到达那头敞开）
  function stairRails(m, r, cut) {
    const z0 = Z[r.a], z1 = Z[r.b], col = '#3a3448', wood = '#8a5a3a', zAt = (u) => z0 + (z1 - z0) * Math.min(1, Math.max(0, (u - r.lo) / (r.hi - r.lo)));
    for (const vv of [r.v0 + 0.12, r.v1 - 0.12]) {
      for (let i = 0; i <= 8; i++) { const u = r.lo + 0.15 + (r.hi - r.lo - 0.3) * i / 8, zt = zAt(u + 0.2); m.box(u - 0.07, vv - 0.07, zt, u + 0.07, vv + 0.07, zt + 3.3, col, M.metal); }
      const a = r.lo + 0.15, b = r.hi - 0.15, za = zAt(a + 0.2) + 3.3, zb = zAt(b + 0.2) + 3.3, w = 0.11, h = 0.22;
      m.quad([a, vv - w, za + h], [b, vv - w, zb + h], [b, vv + w, zb + h], [a, vv + w, za + h], wood, M.plank);
      m.quad([a, vv - w, za], [a, vv + w, za], [b, vv + w, zb], [b, vv - w, zb], wood, M.plank);
      m.quad([a, vv - w, za], [b, vv - w, zb], [b, vv - w, zb + h], [a, vv - w, za + h], wood, M.plank);
      m.quad([a, vv + w, za], [a, vv + w, za + h], [b, vv + w, zb + h], [b, vv + w, zb], wood, M.plank);
    }
    if (cut && cut.lv < r.b) return;
    const top = !RAMPS.some((q) => !q.out && q.a === r.b);
    for (const vv of [r.v0 - 0.28, r.v1 + 0.28]) m.rail(r.lo + 0.4, vv, r.hi, vv, z1, 3.2, col);
    if (top) m.rail(r.lo, r.v0 - 0.28, r.lo, r.v1 + 0.28, z1, 3.2, col);
  }
  // 门洞固定，先按四格宽的柱列分组。斜门仍逐点转回同一局部坐标。
  const doorCells=(()=>{
    const cells=Object.create(null);
    for (const p of PASS) {
      const bb=wBox(p.F,p.r), door={p,bb,z0:Z[p.lv]+.45,z1:Z[p.lv]+DOOR_H-.05};
      for(let x=Math.floor(bb[0]/4);x<=Math.floor(bb[2]/4);x++){
        const col=cells[x]||(cells[x]=Object.create(null));
        for(let y=Math.floor(bb[1]/4);y<=Math.floor(bb[3]/4);y++)(col[y]||(col[y]=[])).push(door);
      }
    }
    return cells;
  })();
  function doorPoint(x,y,z,center) {
    if(z<=.45 || z>=Z[3]+DOOR_H-.05)return false;
    const col=doorCells[Math.floor(x/4)], list=col&&col[Math.floor(y/4)];
    if(!list)return false;
    const inset=center ? .2 : .05;
    for (let i=0;i<list.length;i++){
      const {p,bb,z0,z1}=list[i];
      if(z<=z0 || z>=z1-(center ? .3 : 0) || x<bb[0]||x>bb[2]||y<bb[1]||y>bb[3])continue;
      const local=p.F&&toL(p.F,x,y),u=local?local[0]:x,v=local?local[1]:y,r=p.r;
      if(u>r[0]+inset && u<r[2]-inset && v>r[1]+inset && v<r[3]-inset){
        if(!center || !p.walls || center===2) return true;
      }
    }
    return false;
  }
  function carveDoors(m) {
    const P=m.p, W=m.w, n=P.length/9;
    let dst=0;
    for(let t=0;t<n;t++){
      const i=t*9;
      if(doorPoint(P[i],P[i+1],P[i+2],0)&&doorPoint(P[i+3],P[i+4],P[i+5],0)&&doorPoint(P[i+6],P[i+7],P[i+8],0))continue;
      const cx=(P[i]+P[i+3]+P[i+6])/3,cy=(P[i+1]+P[i+4]+P[i+7])/3,cz=(P[i+2]+P[i+5]+P[i+8])/3;
      const leaf=W[t*3]>0||W[t*3+1]>0||W[t*3+2]>0;
      if(doorPoint(cx,cy,cz,leaf?2:1)) {
        if(leaf) continue;
        const short=(a,b)=>Math.hypot(P[i+a]-P[i+b],P[i+a+1]-P[i+b+1],P[i+a+2]-P[i+b+2])<3;
        if(short(3,0)&&short(6,0)&&short(6,3))continue;
      }
      // 网格尚未上传，目标下标总在源下标之前。顺拷一次，保留法线、拾取与摆动顺序。
      if(dst!==t){
        for(let k=0;k<9;k++){const j=dst*9+k;P[j]=P[i+k];m.n[j]=m.n[i+k];m.c[j]=m.c[i+k];}
        for(let k=0;k<3;k++){const j=dst*3+k;W[j]=W[t*3+k];m.m[j]=m.m[t*3+k];}
      }
      dst++;
    }
    P.length=m.n.length=m.c.length=dst*9;
    m.m.length=W.length=dst*3;
  }
  // ---------- 屋里的灯：每间房一盏（范围就是这间房），门边墙上一个开关 ----------
  const SW_PK = 220; // 开关的点选编号：220 + 房间序号
  const lampLo = (r) => { const z = Z[r.lv], top = z + roomH(r); return Math.max(z + 8.6, top - 2.2); };
  const hasPendant = (r) => !r.glass && !r.c && LAMP_ROOMS[r.id] && roomH(r) >= 10.5;
  let LBOX = null;
  function lightBoxes() {
    if (LBOX) return LBOX;
    LBOX = ROOMS.map((r, i) => { const z0 = Z[r.lv], z1 = z0 + roomH(r);
      if (r.c) return { i, id: r.id, nm: r.nm, a: [r.c[0], r.c[1], 1, 0], b: [-r.c[2], 0, z0, z1],lampZ:lampSource(r) };
      const fr = r.rot ? r : null, [u0, v0, u1, v1] = r.r, c = toW(fr, (u0 + u1) / 2, (v0 + v1) / 2), th = r.rot || 0;
      return { i, id: r.id, nm: r.nm, a: [c[0], c[1], Math.cos(th), Math.sin(th)], b: [(u1 - u0) / 2, (v1 - v0) / 2, z0, z1],lampZ:lampSource(r) }; });
    return LBOX;
  }
  // 开关装在这间房第一个门的旁边（墙的里面那一面，离地 4 格，伸手就够得着）
  let SWS = null;
  function switches() {
    if (SWS) return SWS;
    SWS = ROOMS.map((r, i) => { const z = Z[r.lv];
      if (r.c) { const [cu, cv, rad] = r.c, n = RSEG(r); for (let k = 0; k < n; k++) if (ringGap(r, k) && !ringGap(r, (k + n - 1) % n)) { const a = (k / n) * 6.2832 - 0.17, rr = rad - WT / 2 - 0.1; return { i, fr: null, u: cu + Math.cos(a) * rr, v: cv + Math.sin(a) * rr, z, round: true }; } return null; }
      const fr = r.rot ? r : null, [u0, v0, u1, v1] = r.r;
      for (const [ax, at, a0, a1, nu, nv] of [['v', v0, u0, u1, 0, -1], ['v', v1, u0, u1, 0, 1], ['u', u0, v0, v1, -1, 0], ['u', u1, v0, v1, 1, 0]]) {
        const sg = ax === 'v' ? nv : nu, doors = sideHoles(r.lv, ax, at, a0, a1, fr); if (!doors.length) continue; const hh = doors[0];
        const gap = r.hut ? 0.62 : 0.75, edge = r.hut ? 0.15 : 0.7; let sAt = hh[1] + gap; if (sAt > a1 - edge) sAt = hh[0] - gap; if (sAt < a0 + edge) continue; // 小隔间窄：开关贴着门框
        return { i, fr, ax, at: at - sg * (WT / 2), sg, s: sAt, z }; }
      return null; });
    return SWS;
  }
  function drawLights(m, o) {
    const L = o.lights || [], cut = o.cut; switches().forEach((w, i) => { const r = ROOMS[i];
      if (!w || !showLv(cut, r.lv) || cut?.focus && cut.focus!==r.id) return;
      if(w.round ? !attached(cut,r,w.u-r.c[0],w.v-r.c[1]) :
          !attached(cut,r,w.ax==='u'?w.sg:0,w.ax==='v'?w.sg:0))return;
      const on = (L[i] || 0) > 0.5;
      inFrame(m, w.fr, () => { m.pk(SW_PK + i);
        // 开关贴墙，铜叶拨片朝房内。内外两面不再共用一块白色方盒。
        let p;
        if(w.round){
          const a=Math.atan2(w.v-r.c[1],w.u-r.c[0]),c=Math.cos(a),s=Math.sin(a);
          p=(x,h,d)=>[w.u-s*x-c*d,w.v+c*x-s*d,w.z+h];
        }else p=(x,h,d)=>w.ax==='v'?[w.s+x,w.at-w.sg*d,w.z+h]:[w.at-w.sg*d,w.s+x,w.z+h];
        const plate=(a,h,H,d,col)=>m.quad(p(-a,h,d),p(a,h,d),p(a,H,d),p(-a,H,d),col,M.metal);
        const front=w.round ? .042 : .062, back=w.round?-.075:0;
        plate(.176,3.922,4.817,front,HOME.copper);
        plate(.149,3.973,4.762,front+.01,HOME.oxide);
        for(const x of [-.176,.176])m.quad(p(x,3.922,front),p(x,4.817,front),p(x,4.817,back),p(x,3.922,back),HOME.dark,M.plank);
        for(const h of [3.922,4.817])m.quad(p(-.176,h,back),p(.176,h,back),p(.176,h,front),p(-.176,h,front),HOME.dark,M.plank);
        leafClasp(m,p,0,on?4.445:4.232,.088,.227,front+.023,0,on?HOME.lamp:HOME.honey);
        m.pk(0); });
      // 灯泡 / 蜡烛火苗：开着才发光
      if (cut?.lv===r.lv) return; const k = L[i] || 0;
      if (hasPendant(r)) inFrame(m, r.rot ? r : null, () => { const [u0, v0, u1, v1] = r.r; m.ball((u0 + u1) / 2, (v0 + v1) / 2, lampLo(r) + 0.2, 0.26, 0.32, k > 0.5 ? '#fff3c4' : '#d8d2c0', k > 0.5 ? M.glow : 0, 4, 8); });
      homeLamp(m,r,k>.5);
    });
  }
  /* 水下的一整个生态（0.38）：图鉴里的鱼一种种都在（常见的多、稀有的少，传说中的只在它出没的时候），按各自的习性游——
     麦穗鱼、青鳉一群一群在街上空游，鲤鱼草鱼在屋顶上空绕大圈，小鱼躲在屋里的窗边，泥鳅在壁炉灰里扭，螃蟹在桌子底下横着走，
     田螺在架子上慢慢爬，乌龟趴在床上、祭坛上打盹，桃花水母在天文台里一张一合地飘；池塘里有蝌蚪，睡莲叶上蹲着青蛙。
     离你远的画得简单一点，看不见的地方不画 */
  /* 会动的随机生灵（0.40）：池里的野鸭一家、初夏夜里的萤火虫（每年多少不一样）、白天在野花上飞的蝴蝶 */
  function ecoDyn(m, o, t) {
    const E0 = PP.ECO && PP.ECO.st(); if (!E0 || !CITY) return; const feat = E0.feat || [], h = new Date().getHours(), mo = new Date().getMonth(), night = h >= 20 || h < 4, P0 = CITY.POND;
    const ducks = feat.find((f) => f.k === 'ducks'); if (ducks && PP.AQUA && P0) { const cu = (P0.u0 + P0.u1) / 2, cv = (P0.v0 + P0.v1) / 2; for (let i = 0; i < (ducks.n || 2); i++) { const a = t * 0.07 + i * (i < 2 ? 0.5 : 0.25), r = 2.4 - (i > 1 ? 0.3 : 0), u = cu + Math.cos(a) * r, v = cv + Math.sin(a) * r * 0.8, s2 = i < 2 ? 1.1 : 0.55; PP.AQUA.put(m, i === 0 ? 'duckM' : 'duckF', u, v, LAKE.z - 0.05 + Math.sin(t * 2 + i) * 0.03, a + 1.57, s2, { lod: 1 }); } }
    if (night && (mo === 4 || mo === 5) && (E0.ff || 0) > 0.05) { const n = Math.round(E0.ff * 40); for (let i = 0; i < n; i++) { const a = H(i, 501) * 6.28, r = 13 + H(i, 502) * 12, u = TC[0] + Math.cos(a + t * 0.02) * r + Math.sin(t * 0.7 + i) * 0.8, v = TC[1] + Math.sin(a + t * 0.02) * r + Math.cos(t * 0.6 + i) * 0.8, on = Math.sin(t * 2.3 + i * 1.7) > 0.2; if (on) m.ball(u, v, 1.2 + H(i, 503) * 4 + Math.sin(t + i) * 0.4, 0.06, 0.06, '#e8ff7a', M.glow, 3, 5); } }
    if (!night && h > 7 && h < 18 && mo >= 3 && mo <= 8) for (const f of feat) { if (f.k !== 'wild' || f.u == null) continue; for (let i = 0; i < 2; i++) { const a = t * 0.6 + i * 3 + f.u, u = f.u + Math.cos(a) * 1.2, v = f.v + Math.sin(a * 1.3) * 1.2, z = CITY.GT + 1.0 + Math.sin(t * 1.7 + i) * 0.4, fl = Math.sin(t * 18 + i) * 0.8, col = ['#f4f0e0', '#f0c040', '#e88a3a'][(i + Math.round(f.u)) % 3]; m.tri([u, v, z], [u + 0.18, v + 0.05, z + 0.18 * fl], [u + 0.05, v + 0.2, z + 0.12 * fl], col, M.flat); m.tri([u, v, z], [u - 0.18, v + 0.05, z + 0.18 * fl], [u - 0.05, v + 0.2, z + 0.12 * fl], col, M.flat); } }
  }
  /* 传送门的转盘地球（真的模型：陆地、海、冰盖按真实的地图上色；每个能去的地方插着一颗小金钉，选中的那个插一面小红旗），
     会转到选中的地方正对着你；拉杆拉下去时地球飞快地转；门板按 open 打开 */
  function gateDyn(m, o) {
    const G = GATEI, gs = o.gate; if (!G || !gs || !PP.GLOBE || !PP.GLOBE.biome) return; const [cx, cy] = G.globe, z = G.z, cz = z + 5.35, R = 1.0, rot = gs.rot || 0, cr = Math.cos(rot), sr = Math.sin(rot);
    const P = (lat, lon, r = R) => { const la = lat * D2R, lo = lon * D2R, x = Math.cos(la) * Math.cos(lo) * r, y = Math.cos(la) * Math.sin(lo) * r; return [cx + x * cr - y * sr, cy + x * sr + y * cr, cz + Math.sin(la) * r * 2.45]; };
    m.pk(PK.globe);PP.GLOBE.putOrb(m,cx,cy,cz,rot);
    for(const k in PP.GLOBE.GEO){
      const [lat,lon]=PP.GLOBE.GEO[k],active=k===gs.sel,a=lon*D2R+rot;
      const root=P(lat,lon,.995),bead=P(lat,lon,1.027);
      m.ball(...bead,active?.058:.034,active?.14:.083,active?'#fce2a1':'#dfb461',M.metal,4,7);
      if(!active)continue;
      // 小旗和定位钉始终附在球面，经度方向为旗幅。铜钉与球体转动，旗尖分叉。
      const tip=P(lat,lon,1.177);
      m.stem(root,tip,.016,.013,poleBronze,M.metal,6);
      const h=lat>=0?.468:-.468;
      const pin=(s,f,lift=0)=>[tip[0]-.93*s*Math.sin(a)+Math.cos(a)*lift,tip[1]+.93*s*Math.cos(a)+Math.sin(a)*lift,tip[2]+f*h];
      m.stem(pin(0,-.08),pin(0,1.04),.014,.013,poleGold,M.metal,7);
      m.ball(...pin(0,1.07),.028,.066,'#ffe09c',M.metal,4,6);
      m.quad(pin(0,.092),pin(.133,.109,.033),pin(.133,.959,.036),pin(0,.971),'#b23331',M.cloth);
      m.quad(pin(.133,.109,.033),pin(.215,.159,.022),pin(.215,.993,.015),pin(.133,.959,.036),'#df5641',M.cloth);
      m.tri(pin(.215,.159,.022),pin(.32,.122,-.028),pin(.215,.671,.013),'#ca4731',M.cloth);
      m.tri(pin(.215,.398,.023),pin(.317,1.008,-.026),pin(.215,.993,.015),'#ac342a',M.cloth);
      m.quad(pin(.046,.515,.026),pin(.079,.286,.039),pin(.117,.518,.05),pin(.083,.811,.047),'#ffe0a1',M.glow);
    }
    const [lx,ly]=G.lever,la=(gs.lever||0)*1.03-.14;
    const lever=(r,w=0)=>[lx+GD[0]*Math.sin(la)*r-GD[1]*w,ly+GD[1]*Math.sin(la)*r+GD[0]*w,z+3.685+2.45*Math.cos(la)*r];
    m.pk(PK.lever);
    m.stem(lever(0),lever(.827),.073,.052,poleGold,M.metal,8);
    m.stem(lever(.039),lever(.282),.095,.082,poleBlue,M.metal,8);
    m.stem(lever(.713),lever(.836),.091,.127,poleBronze,M.metal,8);
    m.stem(lever(.812,-.315),lever(.812,.315),.102,.102,'#ac4834',M.plank,12);
    for(const s of [-1,1]){
      m.stem(lever(.812,.236*s),lever(.812,.292*s),.116,.118,poleGold,M.metal,10);
      m.ball(...lever(.812,.313*s),.091,.217,'#9d3629',M.flat,5,8);
    }
    m.pk(0);
    const [dx, dy] = G.door, warp = P2().warp; if (!gs.remote && warp && PP.DEST) warp(m, [dx, dy, z], G.yaw+Math.PI, 0, 0, () => PP.DEST.doorLeaves(m, dx, dy, z, gs.open || 0, PK.gate,undefined,gs.sel));
  }
  function gateVista(gate,capture){
    const m=new Mesh();m.capturePet=capture;
    gateDyn(m,{gate:{...gate,remote:true}});
    return m;
  }
  let aquaRoster = null, aquaKey = '', aquaGrid = null, aquaPaths = null, aquaFrame = [];
  const AQZ = 2.83 / 1.155, aquaShapes = new Map();
  // 与正在使用和门另一侧的碰撞网格一起存活，场景淘汰时不会额外保留整座岛。
  const habitatCache=new WeakMap();
  let aquaVersion=null;
  const habitatStats={calculated:0,restored:0,prepared:0};
  function aquaReset(){aquaRoster=null;aquaKey='';aquaGrid=null;aquaPaths=null;aquaFrame=[];aquaVersion=null;}
  function retainHabitats(version,data){
    if(!data||!version||typeof version!=='object'||!Array.isArray(data.paths))return;
    habitatCache.set(version,data);
    habitatStats.prepared++;
  }
  // 把已经完成的碰撞体素压成水下局部占用前缀。任意包围盒只查八次，路径不会每帧扫描城市。
  function aquaSpace(collision) {
    if(aquaGrid && aquaGrid.version===collision.version)return aquaGrid;
    const step=.5,u0=-5,v0=-5,z0=CITY.FLOOR-3,nx=116,ny=116,nz=Math.ceil((LAKE.z+1.5-z0)/step),sx=nx+1,sy=ny+1,plane=sx*sy,sum=new Uint32Array(plane*(nz+1)),layer=nx*ny,cells=new Uint8Array(layer*nz),queue=new Uint32Array(cells.length);
    let tail=0;
    for(let k=0;k<nz;k++)for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
      const u=u0+i*step,v=v0+j*step,z=z0+k*step,cu=u+.25,cv=v+.25,cz=z+.25,at=k*layer+j*nx+i;
      // 只让池口连通的水域成为栖息地；树心、封闭墙体和地板下面的空体素都不是水。
      const trunk=8+Math.min(4,Math.max(0,(-2-cz)*.16));
      let hit=cz<CITY.FLOOR||!CITY.inBasin(cu,cv,.25)||Math.hypot(cu-CITY.CEN[0],cv-CITY.CEN[1])<trunk||cz>(CITY.inPond(cu,cv,-.1)?LAKE.z+1.1:CITY.CEIL);
      for(let dz=0;dz<2&&!hit;dz++)for(let dy=0;dy<2&&!hit;dy++)for(let dx=0;dx<2;dx++)if(collision.solid(u+.125+dx*.25,v+.125+dy*.25,z+.125+dz*.25)){hit=true;break;}
      if(hit)cells[at]=1;else if(CITY.inPond(cu,cv,-1)&&cz>LAKE.z-4&&cz<LAKE.z-.5){cells[at]=2;queue[tail++]=at;}
    }
    const visit=(at)=>{if(cells[at]===0){cells[at]=2;queue[tail++]=at;}};
    for(let head=0;head<tail;head++){const at=queue[head],i=at%nx,j=Math.floor(at/nx)%ny,k=Math.floor(at/layer);if(i)visit(at-1);if(i<nx-1)visit(at+1);if(j)visit(at-nx);if(j<ny-1)visit(at+nx);if(k)visit(at-layer);if(k<nz-1)visit(at+layer);}
    for(let k=1;k<=nz;k++)for(let j=1;j<=ny;j++){let row=0;for(let i=1;i<=nx;i++){
      row+=cells[(k-1)*layer+(j-1)*nx+i-1]===2?0:1;const at=k*plane+j*sx+i;sum[at]=row+sum[at-plane]+sum[at-sx]-sum[at-plane-sx];
    }}
    const box=(u,v,z,r,down,up,orbit=0,vertical=0,surface=false)=>{
      const rx=r+orbit,ry=r+orbit*.72,zlo=z-down-vertical,zhi=z+up+vertical;
      // 树根往下逐渐变宽。只采半格中心会漏掉掠过圆弧边缘的小螺和蟹脚。
      const dx=Math.max(0,Math.abs(u-CITY.CEN[0])-rx),dy=Math.max(0,Math.abs(v-CITY.CEN[1])-ry);
      if(Math.hypot(dx,dy)<8+Math.min(4,Math.max(0,(-2-zlo)*.16)))return false;
      // 把未拾取的器物计进整条游动轨迹，拾走后不强制重置居民的位置。
      if(zlo<-18&&CITY.hitsTreasure(u,v,z,null,rx,zlo-z,zhi-z,null))return false;
      if(!CITY.inBasin(u-rx,v-ry,.5)||!CITY.inBasin(u+rx,v+ry,.5)||!CITY.inBasin(u-rx,v+ry,.5)||!CITY.inBasin(u+rx,v-ry,.5))return false;
      const inOpening=CITY.inPond(u-rx,v-ry,-.05)&&CITY.inPond(u+rx,v+ry,-.05);
      if(zhi>(surface&&inOpening?LAKE.z+1.1:inOpening?LAKE.z-.10:CITY.CEIL-.12))return false;
      const x1=Math.floor((u-rx-u0)/step),x2=Math.floor((u+rx-u0)/step)+1,y1=Math.floor((v-ry-v0)/step),y2=Math.floor((v+ry-v0)/step)+1,z1=Math.floor((zlo-z0)/step),z2=Math.floor((zhi-z0)/step)+1;
      if(x1<0||y1<0||z1<0||x2>nx||y2>ny||z2>nz)return false;
      const at=(x,y,z)=>sum[z*plane+y*sx+x];
      return at(x2,y2,z2)-at(x1,y2,z2)-at(x2,y1,z2)-at(x2,y2,z1)+at(x1,y1,z2)+at(x1,y2,z1)+at(x2,y1,z1)-at(x1,y1,z1)===0;
    };
    return (aquaGrid={version:collision.version,box,collision});
  }
  function aquaBounds(id,len,wag=.18,pitch=.06,squash=0) {
    const key=[id,len,wag,pitch,squash].join('|');if(aquaShapes.has(key))return aquaShapes.get(key);
    const model=PP.AQUA.tpl(id,1);let r=0,down=0,up=0;
    for(let i=0;i<model.P.length;i+=3){const x=model.P[i],y=model.P[i+1],z=model.P[i+2],sway=wag*Math.pow(Math.max(0,.35-x),2)*2.4;
      r=Math.max(r,Math.hypot(x,Math.abs(y)+sway)*(1+Math.abs(squash)*.3)+Math.abs(z)*pitch);
      down=Math.max(down,(-z*(1+Math.abs(squash))+Math.abs(x)*pitch)*AQZ);up=Math.max(up,(z*(1+Math.abs(squash))+Math.abs(x)*pitch)*AQZ);
    }
    const out={r:r*len+.09,down:down*len+.07,up:up*len+.07};aquaShapes.set(key,out);return out;
  }
  // 栖息地先按半格体积留出游动空间。腹足、蚌壳和蟹脚再按两档模型的受力点
  // 向下找实际支撑它的四分之一格桌面或河床。只在碰撞图更新时求解一次。
  function settleShell(c,space) {
    if (!['crab','mussel','snail'].includes(c.id)) return;
    const h=space.collision.height||.25, yaw=c.yaw??H(c.seed,1200)*Math.PI*2;
    const cy=Math.cos(yaw)*c.len,sy=Math.sin(yaw)*c.len;
    let drop=.72;
    for(const lod of [1,0]){
      const {P,src}=PP.AQUA.tpl(c.id,lod);
      for(const j of src){
        const u=c.u+P[j]*cy-P[j+1]*sy,v=c.v+P[j]*sy+P[j+1]*cy,z=c.z+P[j+2]*c.len*AQZ;
        const r=Math.hypot(u-CITY.CEN[0],v-CITY.CEN[1]);
        drop=Math.min(drop,z-CITY.FLOOR,r<12?z+2+(r-8)/.16:drop);
        for(let h0=Math.floor(z/h)*h;h0>z-drop;h0-=h){
          if(space.collision.solid(u,v,h0-.01)){drop=Math.min(drop,z-h0);break;}
        }
      }
    }
    c.z-=Math.max(0,drop-.012);
  }
  function aquaHomes(space) {
    const paths=[];
    for(let ix=0;ix<aquaRoster.length;ix++){
      const c=aquaRoster[ix],h=c.home,benthic=!!c.fixed&&!c.frog||h&&['crab','snail','turtle','loach'].includes(h.kind),surface=!!c.frog;
      const wag=benthic?c.id==='loach'?.16:0:c.eel?.24:.16,pitch=benthic||surface?0:.055,squash=c.id==='jelly'?.10:surface?.025:0,shape=aquaBounds(c.id,c.len,wag,pitch,squash),spread=c.school?Math.min(.40,c.len*.85+.08):0;
      const origin=c.fixed||h&&[h.u,h.v,h.z]||[c.cu,c.cv,c.z],anchor=[...origin];let accepted=null;
      for(let trial=0;trial<(h?42:surface?1:58);trial++){
        let u=anchor[0],v=anchor[1],z=anchor[2];
        if(trial){const a=H(ix*73+trial,1101)*Math.PI*2,r=h?(.4+trial*.075):trial<20?(.5+trial*.35):3+H(ix*41+trial,1102)*20;u=h||trial<20?anchor[0]+Math.cos(a)*r:CITY.CEN[0]+Math.cos(a)*r;v=h||trial<20?anchor[1]+Math.sin(a)*r:CITY.CEN[1]+Math.sin(a)*r;z=h?anchor[2]+(H(ix+trial,1103)-.5)*1.2:CITY.FLOOR+2+H(ix*37+trial,1104)*(CITY.CEIL-CITY.FLOOR-4);}
        let orbit=benthic?0:surface?0:h?c.id==='jelly'?.25:.36:Math.max(.45,Math.min(2.0,(c.rad||1)*.45)),vertical=benthic||surface?0:h?.16:.28;
        if(!h && !surface && trial>30)orbit*=.6;
        if(benthic){ // 按画出来的桌面、石台或水底落脚，不使用猜测的地面高度。
          let floor=null;for(let zz=Math.min(CITY.CEIL-.3,z+1.5);zz>=Math.max(CITY.FLOOR-1,z-4);zz-=.125)if(space.collision.solid(u,v,zz)){floor=zz+.25;break;}
          if(floor===null)continue;z=Math.ceil((floor+shape.down+.02)*8)/8;
        }
        if(space.box(u,v,z,shape.r+spread,shape.down,shape.up,orbit,vertical,surface)){accepted={...c,u,v,z,orbit,vertical,spread,wag,pitch,squash,shape,category:surface?'shore':benthic?'bottom':h?'room':c.school?'school':'fish',seed:ix};break;}
      }
      if(accepted){
        if(benthic)settleShell(accepted,space);
        if(c.school)accepted.spread=Math.min(spread,accepted.orbit*.36);
        paths.push(accepted);
      }
    }
    return paths;
  }
  function waterStock(o){
    const D=PP.FISHDEX;
    if(!D||!PP.AQUA)return null;
    const season=o.snow?'winter':o.season||PP.ECO?.seasonOf(new Date().getMonth())||'summer';
    const live=D.pool?D.pool().map(([f])=>f.id):[];
    const stock=PP.ECO?Object.fromEntries(D.FISH.filter(f=>!f.waters).map(f=>[f.id,PP.ECO.fishK(f.id)])):null;
    // 雨天只会调整咬钩权重。季节、出没物种、种群丰度改变时才重新安排栖地。
    const key=live.join(',')+'|'+season+'|'+(stock?Object.values(stock).map(k=>Math.round(k*5)).join(','):'-');
    return {season,live,stock,key};
  }
  function solveHabitats(collision,input){
    const D=PP.FISHDEX,live=new Set(input.live),stock=input.stock,season=input.season,spring=season==='spring';
    const P0=CITY.POND,pc=[(P0.u0+P0.u1)/2,(P0.v0+P0.v1)/2],WLz=LAKE.z;
    const R=[];let k=0;
    for (const f of D.FISH) { if(f.waters)continue; const sh = f.look[4]; if (sh === 'b' || sh === 'o') continue; if (f.rare >= 3 && !live.has(f.id)) continue; const n = sh === 'c' ? 0 : Math.round(([0, 4, 2, 1, 1][f.rare] + (f.id === 'minnow' || f.id === 'medaka' ? 5 : 0)) * (stock ? .35+.9*stock[f.id] : 1)), /* 水里这种鱼多不多（PP.ECO 的种群） */ len = Math.max(.28,Math.min(2.4,(f.size[0]+f.size[1])/44));
      for (let i = 0; i < n; i++, k++) { const school = f.id === 'minnow' || f.id === 'medaka', a = H(k, 901) * 6.2832, r = 9 + H(k, 902) * 14, hi = len > 1 ? 1 : 0;
        R.push({ id: f.id, len, cu: CITY.CEN[0] + Math.cos(a) * r, cv: CITY.CEN[1] + Math.sin(a) * r, rad: school ? 3 + H(k, 903) * 2 : 2.5 + H(k, 904) * (hi ? 7 : 4), z: hi ? -11 + H(k, 905) * 7 : CITY.FLOOR + 1.5 + H(k, 906) * 9, sp: (0.25 + H(k, 907) * 0.25) * (H(k, 908) < 0.5 ? 1 : -1) / Math.max(1, len * 0.6), ph: H(k, 909) * 6.28, school: school ? 6 : 0, eel: f.look[4] === 'e' }); } }
    const smalls = D.FISH.filter((f) => !f.waters && f.rare <= 2 && f.size[1] <= 16 && f.look[4] !== 'c' && f.look[4] !== 'b').map((f) => f.id);
    for (const h of CITY.HOMES) R.push({ home: h, id: h.kind === 'fish' ? smalls[Math.floor(H(h.sd, 3) * smalls.length)] : h.kind === 'loach' ? 'loach' : h.kind, len: h.kind === 'fish' ? 0.5 : h.kind === 'turtle' ? 1.3 : h.kind === 'loach' ? 0.7 : h.kind === 'crab' ? 0.7 : h.kind === 'snail' ? 0.32 : h.kind === 'jelly' ? 0.9 : 0.6 });
    for (let i = 0; i < 10; i++) { const a = H(i, 920) * 6.2832, r = 10 + H(i, 921) * 13, u = CITY.CEN[0] + Math.cos(a) * r, v = CITY.CEN[1] + Math.sin(a) * r; if (!CITY.inBasin(u, v, 2)) continue; R.push({ fixed: [u, v, CITY.groundZ(u, v) + 0.05], id: 'mussel', len: 0.5, yaw: a }); if (i % 2 === 0) R.push({ id: 'bitterling', len: 0.28, cu: u, cv: v, rad: 0.8, z: CITY.groundZ(u, v) + 0.6, sp: 0.9, ph: i, school: 4 }); } // 河蚌和绕着它产卵的鳑鲏
    if (spring) for (let i = 0; i < 5; i++) { const a = H(i, 960) * 6.28, r = 12 + H(i, 961) * 10; R.push({ id: ['crucian', 'carp', 'grass', 'crucian', 'minnow'][i], len: 0.14, cu: CITY.CEN[0] + Math.cos(a) * r, cv: CITY.CEN[1] + Math.sin(a) * r, rad: 1.2, z: CITY.FLOOR + 2 + H(i, 962) * 3, sp: 0.9, ph: i * 2, school: 12 }); } // 春天产卵后的一群群小鱼苗
    if(spring||season==='summer')for (let i = 0; i < 8; i++) R.push({ id: 'tadpole', len: 0.22, cu: pc[0] + (H(i, 930) - 0.5) * 5, cv: pc[1] + (H(i, 931) - 0.5) * 5, rad: 0.5 + H(i, 932), z: WLz - 0.6 - H(i, 933) * 1.5, sp: 0.8 + H(i, 934), ph: i, school: 0 });
    if(season!=='winter')for (const [i,[u,v]] of CITY.FROG_PADS.entries()) R.push({ fixed: [u, v, WLz + 0.06], id: 'frog', len: 0.7, yaw: H(i, 942) * 6.28, frog: 1 }); // 睡莲叶上的青蛙
    for (let i = 0; i < 6; i++) R.push({ id: 'shrimp', len: 0.35, cu: P0.u0 + 0.4 + H(i, 950) * (P0.u1 - P0.u0 - 0.8), cv: i % 2 ? P0.v0 + 0.4 : P0.v1 - 0.4, rad: 0.3, z: WLz - 1 - H(i, 951) * 2, sp: 0.4, ph: i, school: 0 });
    aquaRoster=R;
    const paths=aquaHomes(aquaSpace(collision));
    habitatStats.calculated++;
    return {key:input.key,paths};
  }
  function habitats(collision,input){
    if(aquaVersion===collision.version&&aquaPaths&&aquaKey===input.key)return;
    const stored=habitatCache.get(collision.version);
    const data=stored?.key===input.key?stored:solveHabitats(collision,input);
    if(stored===data)habitatStats.restored++;
    else if(collision.version&&typeof collision.version==='object')habitatCache.set(collision.version,data);
    aquaVersion=collision.version;aquaPaths=data.paths;aquaKey=data.key;
  }
  function aquaLife(m,o,t) {
    const A=PP.AQUA,D=PP.FISHDEX,U=PP.U;if(!A||!D||!CITY)return;
    const eye=o.eye,P0=CITY.POND,pc=[(P0.u0+P0.u1)/2,(P0.v0+P0.v1)/2],WLz=LAKE.z;
    const nearPond=eye&&Math.hypot(eye[0]-pc[0],eye[1]-pc[1])<26,under=!!o.under,iso=!eye;
    if(!under&&!nearPond&&!iso)return;
    const collision=PP.isle&&PP.isle.aquaCollision&&PP.isle.aquaCollision();if(!collision){aquaFrame=[];return;}
    // 玩家在地面、还看不见池面的远处，等本轮预热即可。近岸或水下始终给出可玩的完整场景。
    if(!under&&!iso&&Math.hypot(eye[0]-pc[0],eye[1]-pc[1])>13&&PP.GATE_BUILDER?.preparing?.(collision.version)){
      aquaFrame=[];return;
    }
    habitats(collision,waterStock(o));
    const groups={bottom:[],room:[],school:[],fish:[],shore:[]};
    for(const c of aquaPaths){const n=c.school||1;for(let i=0;i<n;i++){
      const phase=t*(c.sp||.2)+(c.ph||c.seed*.71),a=phase+i*(c.school?Math.min(.97, Math.max(.21,1.02*c.len/c.orbit)):0),side=c.school?Math.sin(i*2.1)*c.spread:0;
      const u=c.u+Math.cos(a)*(c.orbit+side),v=c.v+Math.sin(a)*(c.orbit*.72+side*.65),z=c.z+Math.sin(t*.4+c.seed*.3+i*.4)*c.vertical;
      const distance=eye?Math.hypot(u-eye[0],v-eye[1],(z-eye[2])/AQZ):Math.hypot(u-pc[0],v-pc[1]);
      if(eye?distance>38:distance>9||z<WLz-11)continue;
      const yaw=c.orbit?Math.atan2((c.orbit*.72+side*.65)*Math.cos(a),-(c.orbit+side)*Math.sin(a))+(c.sp<0?Math.PI:0):c.yaw!=null?c.yaw:H(c.seed,1200)*Math.PI*2;
      groups[c.category].push({c,i,u,v,z,yaw,distance});
    }}
    // 各生态层都有自己的名额；近处优先，鱼再多也不能把屋里的龟、蟹和螺挤掉。
    const limits={bottom:26,room:18,school:36,fish:22,shore:8};aquaFrame=[];
    for(const category of ['bottom','room','school','fish','shore']){
      const list=groups[category].sort((a,b)=>a.distance-b.distance);
      for(const q of list.slice(0,limits[category])){const c=q.c,lod=q.distance<Math.min(14,4+12*c.len)?1:0;
        if(c.frog)q.z=CITY.drawFrogPad(m,q.u,q.v,WLz,t,q.yaw);
        const pose={lod,wag:c.wag,phase:t*(c.eel?6:7)+c.seed*.7+q.i*.22,pitch:c.pitch*Math.cos(t*.4+c.seed*.3+q.i*.4),squash:c.squash*Math.sin(t*2+c.seed)};
        if(A.swim)A.swim(c.id,pose,c.len,t,c.seed*.7+q.i*.97);
        const animal={id:c.id,category,u:q.u,v:q.v,z:q.z,yaw:q.yaw,len:c.len,pose,shape:c.shape};
        // 游戏画面只提交姿态，图鉴、几何回归和未启用实例绘制的调用保留 CPU 版本。
        if(o.schoolGPU)(m.school||(m.school=[])).push({...animal,template:A.tpl(c.id,lod),pick:m.pick||0});
        else A.put(m,c.id,q.u,q.v,q.z,q.yaw,c.len,pose);
        aquaFrame.push(animal);
      }
    }
    if(o.bite){
      // 栖地可能由工作线程预先解出，咬钩时仍要用当前水域的碰撞体检验鱼身。
      const b=o.bite,shape=aquaBounds(b.id,b.len,b.wag||.2,Math.abs(b.pitch||0));
      if(aquaSpace(collision).box(b.u,b.v,b.z,shape.r,shape.down,shape.up))
        A.put(m,b.id,b.u,b.v,b.z,b.yaw,b.len,A.bitePose?A.bitePose(b,t):{lod:1,wag:b.wag||.2,phase:t*10,pitch:b.pitch||0});
    }
  }
  function dyn(o) {
    const m = new Mesh(), t = o.t, cut = o.cut, focus=cut?.focus;
    m.capturePet=o.capturePet;
    liftMotion(m,cut,o.lift,o.eye);
    if (showLv(cut,1) && (!focus || focus==='store')) {
      const fire=Math.max(0,Math.min(1,o.fire??.6));
      for(let i=0; i<4 && fire>.002; i++){
        const phase=t*6.1+i*2.31, sway=.039*Math.sin(phase);
        const h=.461+.184*Math.sin(phase*.81)+fire*(i===1?.791:.635);
        const hot=(u,v,core=false)=>{
          const [x,y]=lp('store',core?2.779:2.791,-2.712+i*.242+u);
          return [x,y,.846+v*h];
        };
        const baseL=hot(-.078,.013),baseR=hot(.076,.012);
        const midL=hot(sway*.3-.099,.288),midR=hot(sway*.3+.089,.228);
        const crest=hot(.026-sway,.547),bend=hot(-.041-sway*.81,.632);
        m.quad(baseL,baseR,midR,midL,'#ef6331',M.glow);
        m.quad(midL,midR,crest,bend,'#e96c32',M.glow);
        m.tri(bend,crest,hot(sway,.963),'#ec8040',M.glow);
        m.tri(midR,hot(.034,.241),hot(.079+sway*.517,.657),'#e56f36',M.glow);
        const a=hot(-.061,.02,true), b=hot(.066,.021,true);
        const c=hot(sway*.54+.034,.289,true), d=hot(sway*.54-.059,.244,true);
        m.quad(a,b,c,d,'#ffd369',M.glow);
        m.tri(c,d,hot(-sway,.525,true),'#ffb045',M.glow);
      }
    }
    if (o.cooking && showLv(cut,1) && (!focus || focus==='kitchen')) {
      for(const y of [-1.919,-.961])for(let i=0;i<8;i++){
        const a=i*Math.PI/4,[x,v]=lp('kitchen',3.541+.361*Math.cos(a),y+.361*Math.sin(a));
        m.cyl(x,v,3.282,3.533+Math.sin(t*9+i*2.1)*.081,.057,.009,i%2?'#ffc572':'#f67c36',M.glow,4);
      }
    }
    drawLights(m,o);
    if (o.drag && PP.FURN && (!focus || focus===(o.drag.room||'living'))) inFrame(m, frameOf(o.drag.room || 'living'), () => PP.FURN.build(m, [o.drag], { S: FS, zOf: (it) => Z[roomLv(it.room || 'living')], pinkBed: o.pinkBed, idx: () => -1 }));
    if(focus)return m;
    if (o.incense && showLv(cut, 1) && CITY) { const { u, v } = SHRINE, z0 = CITY.GT + 2.05; /* 香炉里三炷香在烧：亮着的香头，一缕缕青烟往上飘、慢慢散开 */
      for (let k = 0; k < 3; k++) { const x = u + 1.3 + (k - 1) * 0.16; m.box(x - 0.025, v - 0.025, z0, x + 0.025, v + 0.025, z0 + 1.1, '#a8523a', M.plank); m.box(x - 0.045, v - 0.045, z0 + 1.1, x + 0.045, v + 0.045, z0 + 1.2, '#ff7a30', M.glow);
        for (let j = 0; j < 6; j++) { const ph = (t * 0.25 + j / 6 + k * 0.33) % 1, zz = z0 + 1.25 + ph * 3.2, dx = Math.sin(t * 0.9 + j + k) * 0.3 * ph, sz = 0.06 + ph * 0.22; m.box(x + dx - sz, v - sz * 0.5, zz, x + dx + sz, v + sz * 0.5, zz + 0.12, ph < 0.5 ? '#d8d8dc' : '#e8e8ec', M.flat); } } }
    if (showLv(cut,1)) for(const r of RELICS){
      if(o.relics?.[r.id])continue;
      m.pk(PK.relic+r.i);
      CITY.drawRelic(m,r,t,o.eye);
      m.pk(0);
    }
    if (CITY && showLv(cut,1) && !o.under) CITY.drawSpray(m,t,o.eye);
    if (showLv(cut, 1)) aquaLife(m, o, t);
    if (showLv(cut, 1)) try { ecoDyn(m, o, t); } catch (e) {}
    if (!cut || cut.lv >= 1) try { gateDyn(m, o); } catch (e) { console.error(e); }
    // 壁炉里的火（一直在跳）；炉台正中一座座钟，指着现在的时间
    for (const id in HEARTH) { const r = RM[id], hr = HEARTH[id]; if (!showLv(cut, r.lv) || (cut && cut.lv > r.lv && false)) continue; inFrame(m, r.rot ? r : null, () => { const zz = Z[r.lv], [fu, fv] = hr.fire, along = hr.sp.ax === 'v';
      for (let i = 0; i < 6; i++) { const off = (i - 2.5) * 0.42, hh = 1.0 + Math.sin(t * 8 + i * 1.7) * 0.35 + Math.sin(t * 13 + i) * 0.2, [x, y] = along ? [fu + off, fv] : [fu, fv + off]; m.cyl(x, y, zz + 0.6, zz + 0.6 + hh, 0.32, 0.02, i % 2 ? '#ffb040' : '#ff7a30', M.glow, 5); }
      for (let i = 0; i < 3; i++) { const off = (i - 1) * 0.5, [x, y] = along ? [fu + off, fv] : [fu, fv + off]; m.box(x - 0.45, y - 0.12, zz + 0.35, x + 0.45, y + 0.12, zz + 0.6, '#5a3a24', 0); m.box(x - 0.3, y - 0.08, zz + 0.38, x + 0.3, y + 0.08, zz + 0.55, '#ff8a3a', M.glow); }
      if (id === Object.keys(HEARTH)[0]) { /* 炉台上的座钟：指针就是现在的真实时间（睡前看一眼几点了） */ const sp = hr.sp, P = (a, b) => (along ? [a, b] : [b, a]), f0 = sp.f - sp.sg * (hr.d * 0.7 + 0.45), cz = zz + 5.15, d0 = new Date(), hh = (d0.getHours() % 12 + d0.getMinutes() / 60) / 12 * 6.283, mm = d0.getMinutes() / 60 * 6.283;
        const bx = (a0, a1, w0, w1, z0, z1, col, mat) => { const [x0, y0] = P(hr.c + a0, f0 + w0), [x1, y1] = P(hr.c + a1, f0 + w1); m.box(Math.min(x0, x1), Math.min(y0, y1), z0, Math.max(x0, x1), Math.max(y0, y1), z1, col, mat); };
        bx(-0.7, 0.7, -0.35, 0.35, cz, cz + 1.7, '#6a3e26', M.plank); bx(-0.55, 0.55, -0.4 * sp.sg, -0.36 * sp.sg, cz + 0.45, cz + 1.55, '#f4ead0', 0);
        const hand = (a, len, w, col) => { const ca = Math.cos(a), sa = Math.sin(a), fz = f0 - 0.42 * sp.sg; for (let q = 0; q < 6; q++) { const t2 = q / 6 * len, cc = hr.c + Math.sin(a) * t2 * (sp.sg > 0 ? -1 : 1), zc = cz + 1.0 + ca * t2, [x, y] = P(cc, fz); m.box(x - w, y - w, zc - w, x + w, y + w, zc + w, col, 0); } void sa; };
        hand(hh, 0.32, 0.05, '#2a2030'); hand(mm, 0.45, 0.035, '#2a2030'); { const [x, y] = P(hr.c, f0 - 0.43 * sp.sg); m.box(x - 0.05, y - 0.05, cz + 0.95, x + 0.05, y + 0.05, cz + 1.05, C.GOLD, M.metal); } } }); }

    if (o.bob && showLv(cut, 1)) { const b = o.bob, z = POOL.z + 0.12 - (b.dip || 0); m.ball(b.u, b.v, z + 0.18, 0.16, 0.16, '#e84a3a', 0, 4, 8); m.ball(b.u, b.v, z - 0.02, 0.17, 0.12, '#f4f0e6', 0, 3, 8); m.box(b.u - 0.025, b.v - 0.025, z + 0.3, b.u + 0.025, b.v + 0.025, z + 0.62, '#2a2030', 0); } // 浮漂：红白两截，咬钩时往下一沉
    return m;
  }
  const FALL = CITY ? (([u, v]) => [u, v])(polarW(-8, 31)) : [50, 38]; // 东边的瀑布
  const DECK = { v1: DK.v1 };
  // 静态框架保留碰撞。只在改灯、换花或切换楼层时更新这批小网格。
  const outdoorFixtures = {};
  function fixture(id, [u,v], z, lv, name, kind, room) {
    outdoorFixtures[id] = {id,u,v,z,lv,name,kind,room};
  }
  for(const l of CITY?.QUAY_LAMPS||[])fixture(l.pk,[l.u,l.v],l.z,1,'池桥铜荷灯','quay');
  LAMPS.forEach(([u,v], i) => fixture(PK.lamp+i, [u,v+.5], 5.1, 1, '路灯', 'street'));
  GAL_LAMPS().forEach(([u,v,z,id]) => fixture(id, [u,v], z, 1+Math.floor((id-450)/6), '回廊提灯', 'gallery'));
  HUTS.forEach((r,i) => {
    const [a,b,c,d] = r.r, z = Z[r.lv];
    fixture(410+i, toW(r,a+.59,d+.49), z+6.55, r.lv, r.nm+'壁灯', 'wall', r.id);
    fixture(430+i, toW(r,c+.5,(b+d)/2), z+4.2, r.lv, r.nm+'花箱', 'flowers', r.id);
  });
  const bouquets = [
    ['#ce726b','#f0d3ad','#e6a355','#dc9e92','#be6867'],
    ['#b45569','#e99095','#fff2da','#e69599','#c96a83'],
    ['#849fc4','#d5d9e9','#a393bd','#f8fbff','#7b92b3']
  ];
  // 花冠朝窗外微微仰起，近景能看到花心。叶片和花瓣各折出一条中脊。
  function windowGarden(m, x, y, z, colors, seed) {
    function blade(a,b,w,color) {
      const center=a.map((v,j)=>(v+b[j])*.5);
      const l=center.map((v,j)=>v-w[j]), r=center.map((v,j)=>v+w[j]);
      center[0]+=.027;
      m.quad(a,l,b,center,color,M.flat);
      m.quad(a,center,b,r,shade(color,.86),M.flat);
    }
    colors.forEach((color,i)=>{
      const v=y+(i-2)*.415, u=x+.06*Math.sin(i+seed);
      const h=z+[.55,.93,.73,1.03,.62][i]+.1*Math.sin(seed+i);
      const bud=[u+.055,v,h];
      m.stem([u,v,z],bud,.024,.016,'#538346',M.flat,4);
      for (const side of [-1,1]) {
        blade([u,v,z+.18],[u+.09,v+.26*side,z+.48],[.025,.035*side,-.14],'#86b656');
        blade([u,v,z+.19],[x+.33,v+.18*side,z-.14],[0,.086,.12*side],'#539359');
      }
      for (let j=0;j<6;j++) {
        const a=j*Math.PI/3+i*.45, c=Math.cos(a), s=Math.sin(a);
        const petal=(t,w,d)=>[bud[0]+d-.045*s,v+.182*t*c-.094*w*s,h+.397*t*s+.22*w*c];
        const l=petal(.539,-1,.052),r=petal(.539,1,.052),tip=petal(.982,0,.117);
        m.quad(bud,l,petal(.882,-.59,.091),tip,color,M.flat);
        m.quad(bud,tip,petal(.882,.59,.091),r,shade(color,.873),M.flat);
      }
      m.ball(bud[0]+.063,v,h+.043,.062,.126,'#ffce67',M.flat,3,6);
    });
  }
  function fixtureMesh(cut, focus, state) {
    const m = new Mesh();
    if(focus || cut?.focus)return m;
    for (const {id,u,v,z,lv,kind,room} of Object.values(outdoorFixtures)) {
      if (!showLv(cut,lv) || (cut && kind==='gallery') || !fixtureVisible(cut,RM[room],kind)) continue;
      const off = state[id], mat = off ? M.metal : M.glow;
      m.pk(id);
      if (kind==='flowers') {
        const r=RM[room], [,b,c,d]=r.r, colors=bouquets[off] || bouquets[0];
        inFrame(m,r,()=>windowGarden(m,c+.5,(b+d)/2,z,colors,id));
      } else if(kind==='quay'){
        CITY.quayGlass(m,u,v,z,off);
      } else if (kind==='street') {
        m.cyl(u,v,z-.4,z+.4,.224,.266,off?'#524e47':HOME.lamp,mat,6);
      } else if (kind==='wall') {
        m.cyl(u,v,z-.37,z+.38,.161,.185,off?'#524e47':'#ffd18a',mat,8);
      } else {
        const col=off?'#524e47':'#f2c070';
        m.cyl(u,v,z-.35,z,.16,.24,col,mat,8,false);
        m.cyl(u,v,z,z+.35,.24,.16,col,mat,8,false);
      }
    }
    return m;
  }
  PP.FORT = { CAFE, furnitureMesh, outdoorFixtures, fixtureMesh, finishes, waterStock, solveHabitats, hasHabitats:v=>habitatCache.has(v), retainHabitats, aquaReset, aquaState: () => ({...habitatStats,ready:!!aquaPaths,habitats:aquaPaths?aquaPaths.length:0,poses:aquaFrame.map(q=>({...q}))}), GATEI, gateVista, WORKSHOP, SHRINE, GAL_LAMPS, RELICS, LIFT, LAKE, inLake, wallSpans, HEARTH, POOL_L, pondFrame: () => null, lightBoxes, switches, SW_PK, _tree: (m, o, u, v, z, h, seed, l) => tree(m, o, u, v, z, h, seed, l), roomH, joinRuns, FALL, MODS, MD, inMod, mailStand, tapStand, toW, toL, frameOf, rectObs, wBox, Z, NAME, WH, FS, DECK, CEN, inDeck, ROOMS, RM, OPEN, PASS, ENTRIES, RAMPS, PLOTS, PS, POOL, FISH, BOB, HIVES, MAILB, TAP, LAMPS, SLOTS, BALLOON, NEST, GPOTS, FIX, PK, AREA, WING_ROOTS, build, dyn, roomAt, roomLv, floorAt, inRoom, bbox, C, shade };
  (window.PP.geometryModules ||= {}).fort=loadFort;
})();
