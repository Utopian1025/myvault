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
  const Z = [-18, 0, 15, 30], NAME = ['雾岬林谷', '崖顶庭院', '二层起居', '三层寝室'];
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
  // 大面由云母白、雨灰石、风化栗木和青灰陶瓦分层。红铜、烤陶与灯火只在手能摸到的地方提暖。
  const C = {
    CREAM:'#ecebe0', CREAM2:'#d8d6c7', STONE:'#b5b8b1', STONE2:'#91928c', BRICK:'#b58574',
    IRON:'#828986', IRON2:'#626c70', RUST:'#957a66', RUST2:'#7f6556', COP:'#67948c', COP2:'#5d817d',
    TILE:'#53788c', TILE2:'#426677', SHING:'#a86a59', TIMBER:'#53413a', WOOD:'#af957e', WOOD2:'#927a69',
    GOLD:'#c5ac76', GLASS:'#cbe3e9', WING:'#e8ede7', WING2:'#c6ccc6', PLANK:'#947965', MOSS:'#779267',
    TOWER:'#d6d9ce', TOWER2:'#bec1b8',
  };

  // ---------- 房间 ----------
  const R = (id, nm, lv, o) => Object.assign({ id, nm, lv, out: C.CREAM, om: M.plaster, in: '#e4ded1', im: M.wallpaper, fl: C.WOOD, fm: M.plank, h: WH }, o);
  // ---------- 崖顶聚落：房间 ----------
  // 南面进家，东面用餐与出门，西面花园和手艺，北面接水和储藏。
  // 主楼的瞭望台正对实际码头，舵台离开私卧层；画室和起居窗共用西楼。
  const D2R = Math.PI / 180, TC = [24, 24], polarW = (deg, rc) => [TC[0] + Math.cos(deg * D2R) * rc, TC[1] + Math.sin(deg * D2R) * rc];
  const A = TC, B = TC; // 老代码里的塔心：现在就是树心
  const GAL = { 1: 11.5, 2: 11, 3: 11 }; // 崖顶三道回廊的外半径
  const POD = (id, nm, lv, deg, rad, o = {}) => { const rc = o.rc != null ? o.rc : GAL[lv] + rad - 0.6, [u, v] = polarW(deg, rc); return R(id, nm, lv, Object.assign({ c: [u, v, rad], r: [u - rad, v - rad, u + rad, v + rad] /* 外接正方形：给按长方形算的家具代码用 */, deg, rc, pod: true, out: '#f7ebd0', om: M.plaster, in: '#f0d6a8', im: M.plaster, fl: '#b88a5a', fm: M.plank, roof: 'cone', h: 11 }, o)); };
  const flowerCourt=PP.CITY?.FLOWER_COURT||{deg:123.5,rc:24.55,r:5.5};
  const ROOMS = [
    POD('hall', '门厅', 1, 90, 5.5, { h: WH, fl: '#989790', fm: M.stone }),
    POD('kitchen', '厨房', 1, 36, 5, { rc: 15.9, h: WH, fl: '#c8b098', fm: M.tile }),
    POD('dining', '餐厅', 1, 0, 5, { rc: 15.9 }),
    POD('laundry', '洗衣房', 1, -54, 4.5, { in: '#e8f0f0', im: M.tile, fl: '#9aa8a8', fm: M.tile }),
    POD('store', '地窖', 1, -126, 5.5, { h: WH, flat: true, out: '#c8bea6', om: M.stone, in: '#d8c8a8', im: M.stone, fl: '#8a7e6a', fm: M.stone }),
    POD('shed', '柴房', 1, 143, 4.5, { rc: 15.4, out: '#9a7652', om: M.plank, in: '#c8a878', im: M.plank, fl: '#7a5a3e' }),
    POD('workshop', '工坊', 1, 180, 6, { rc: 16.9, h: WH, in: '#e0ccb0', im: M.plank, fl: '#a8845a' }),
    POD('green', '花房', 1, flowerCourt.deg, flowerCourt.r, { rc: flowerCourt.rc, glass: true, noShell: true, fl: '#9a8a70', fm: M.stone, h: 14.5 }),
    POD('living', '起居室', 2, 180, 6, { rc: 16.9, shut: '#4a7a6a' }),
    POD('library', '图书室', 2, 36, 5, { rc: 15.9, h: WH, in: '#d9b98a', fl: '#8a5e3c' }),
    POD('bedroom', '卧室', 3, 180, 6, { rc: 16.9, in: '#f3d8c4' }),
    POD('bath', '浴室', 3, -126, 5.5, { rc: 16.4, stilts: true, in: '#cfe6ee', im: M.tile, fl: '#d8e8ec', fm: M.tile }),
    POD('attic', '阁楼', 3, 36, 5, { rc: 15.9, out: '#d8c4a0', om: M.plank, in: '#d8c4a0', im: M.plank, fl: '#9a7a58' }),
    POD('cockpit', '驾驶室', 2, 90, 5.5, { rc: 16.4, in: '#e6cfa4', fl: '#7a5a3e' }),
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
  // 沿天坑边缘逆向转过四分之三圈。相邻梯段共用平台，通向各层崖道。
  // 两端各留半个平台，角度连续递减，跨过正东方向也不把末端截回 0 到 2π。
  const spiral=(a,b,deg0)=>{
    const r0=6,r1=8.1,mid=(r0+r1)/2,edge=8.26,pad=8*D2R;
    const ang0=deg0*D2R-pad,ang1=(deg0-270)*D2R+pad,deg1=deg0+90;
    return {spiral:true,a,b,cu:TC[0],cv:TC[1],r0,r1,mid,edge,pad,steps:25,deg0,ang0,ang1,
      length:mid*Math.abs(ang1-ang0),u0:TC[0]-r1,v0:TC[1]-r1,u1:TC[0]+r1,v1:TC[1]+r1,
      landA:polarW(deg0,mid),landB:polarW(deg1,mid),doorA:polarW(deg0,9.6),doorB:polarW(deg1,9.6)};
  };
  const RAMPS=[spiral(0,1,0),spiral(1,2,90),spiral(2,3,180)];
  // 环廊和入口之间只在各层的落脚台相接，井口不是一整块可站立的地板。
  const RINGS=[TERRACE,...[1,2,3].map(lv=>({lv,c:TC,r0:RAMPS[0].edge,r1:GAL[lv]}))];
  // ---------- 斜插的小屋：都是真的小房间，从大房间的墙上开个门走进去 ----------
  // 地板跟大房间一样平（所以能走），墙和屋顶往外歪着长、整间再斜着转一点，底下用斜撑托着
  // [大房间, 哪面墙 / 圆房间的角度, 墙上的位置 0~1, 宽（沿墙）, 进深（往外）, 高, 往外歪, 往旁边歪, 额外斜转, 墙色, 顶色, 名字, 用途]
  const HUT_SPEC = [ // 圆房间：第二项是朝外的角度（弧度）
    ['living', 220 * D2R, 0, 4.6, 4, 8, 0, 0, 0, '#e8d0b8', C.SHING, '起居室的小凸窗间', 'sit'],
    ['bedroom', 220 * D2R, 0, 5, 4.4, 8.4, 0, 0, 0, '#e8d0b8', C.TILE, '卧室的小书房', 'read'],
    ['attic', 80 * D2R, 0, 4.6, 4, 7.6, 0, 0, 0, C.CREAM2, C.TILE, '阁楼的观景窗', 'sit'],
    ['library', -6 * D2R, 0, 4.6, 4, 7.4, 0, 0, 0, C.CREAM, C.SHING, '图书室的读书角', 'read'],
    ['dining', -60 * D2R, 0, 4.8, 4.2, 8, 0, 0, 0, '#e2cdb0', C.TILE2, '餐厅的茶水间', 'drink'],
    ['workshop', 218 * D2R, 0, 5, 4.4, 8.4, 0, 0, 0, C.CREAM2, C.TILE, '工坊的零件仓', 'rummage'],
    ['living', 158 * D2R, 0, 4.4, 4, 7.4, 0, 0, 0, C.CREAM, C.TILE2, '西廊画室', 'read'],
    ['cockpit', 90 * D2R, 0, 4.4, 4.2, 9, 0, 0, 0, '#e8d0b8', C.TILE2, '瞭望小屋', 'sit'],
    ['cockpit', 28 * D2R, 0, 4.8, 4.2, 7.4, 0, 0, 0, C.CREAM2, C.TILE, '海图室', 'read'],
    ['hall', 28 * D2R, 0, 4.8, 4.2, 8, 0, 0, 0, C.CREAM, C.TILE2, '门厅的雨具间', 'rummage'],
    ['bath', -166 * D2R, 0, 4.4, 4, 7.4, 0, 0, 0, C.CREAM, C.SHING, '浴室的蒸汽间', 'sit'],
    ['store', -84 * D2R, 0, 4.6, 4, 7.6, 0, 0, 0, C.CREAM2, C.SHING, '地窖的腌菜间', 'rummage'],
  ];
  const HUTS = [], HUT_PASS = [];
  // 靠海的木窗和背风的石灰墙用同一种土色调和，却保留每间屋自己的辨识色。
  const nookWash=['#bb8666','#dead8a','#cfaa74','#a7ac8e','#cb9e6f','#ae926d',
    '#afae82','#c3aa89','#b8b4a0','#cdb286','#87a8a1','#aaa28a'];
  // 窗间随所属楼层和房间移动；入口、室内动作与地图轮廓都取相同变换。
  HUT_SPEC.forEach(([pid, side, t, w, d, h, lu, lv2, yx, wc, rc, nm, use], k) => {
    h = Math.max(h, 10.4); // 小隔间至少 10.4 高：人站着（7.8）能进去，屋檐也高过从外面走过的人的头
    const P = RM[pid]; if (!P) return;
    let Pl, nl, pfr = P.rot ? P : null;
    if (P.c) { nl = [Math.cos(side), Math.sin(side)]; Pl = [P.c[0] + nl[0] * P.c[2], P.c[1] + nl[1] * P.c[2]]; }
    else { const [a, b, c, e] = P.r; ({ v1: () => { Pl = [a + (c - a) * t, e]; nl = [0, 1]; }, v0: () => { Pl = [a + (c - a) * t, b]; nl = [0, -1]; }, u1: () => { Pl = [c, b + (e - b) * t]; nl = [1, 0]; }, u0: () => { Pl = [a, b + (e - b) * t]; nl = [-1, 0]; } })[side](); }
    yx = 0; const off = P.c ? d / 2 - 0.5 : d / 2 - 0.1, cl = [Pl[0] + nl[0] * off, Pl[1] + nl[1] * off], cw = toW(pfr, ...cl);
    const yaw = (P.rot || 0) + Math.atan2(nl[1], nl[0]) + yx, id = 'hut' + k;
    const r = R(id, nm, P.lv, { r: [cw[0] - d / 2, cw[1] - w / 2, cw[0] + d / 2, cw[1] + w / 2], h, out: wc, om: wc === '#8a5e3c' ? M.plank : M.plaster, in: '#f2e6d0', fl: '#b88a5a', roof: 'steep', ax: 'u', hut: true, parent: pid, use, rc });
    r.out=nookWash[k]||r.out;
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
    {id:'walk1',name:'沿岸栈道',lv:1,r:[25.8,48.4,joinX,50.6],kind:'walk'},
    {id:'walk2',name:'沿岸栈道',lv:1,r:[joinX,joinY,38.2,50.6],kind:'walk'},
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
  function facingDoor(id,other,extra=0){
    const [u,v,r]=RM[id].c,[x,y]=RM[other].c,ang=Math.atan2(y-v,x-u);
    return [u+(r+extra)*Math.cos(ang),v+(r+extra)*Math.sin(ang)];
  }
  const gardenDoor = () => {
    const [u,v,r]=RM.green.c, t=Math.atan2(40.4-v,24-u)+Math.PI*.85;
    return [u+r*Math.cos(t),v+r*Math.sin(t)];
  };
  const PASS = [
    P(1, [22.7, 29.4, 25.3, 32.6]), P(2, [15.4, 22.7, 18.6, 25.3]), P(3, [22.7, 15.4, 25.3, 18.6]),
    ...ROOMS.filter((r) => r.pod && !r.noShell).map((r) => P(r.lv, sq(polarW(r.deg, r.rc - r.c[2] + 0.1), 1.35))),
    P(1, sq(mid2('kitchen', 'dining'))),
    // 两扇门中间是一间通风的户外庭院。不能以一块方形碰撞豁口贯穿两幢房子。
    P(1, sq(facingDoor('hall','green'), 1.408)), P(1, sq(facingDoor('green','hall',.479),1.338)),
    P(1, sq(gardenDoor(), 1.26)),
    P(1, [22.7, 44.8, 25.3, 47.2]),
    P(1, sq(polarW(40, 20.9), 1.35)), P(1, sq(polarW(6, 20.9), 1.35)), // 厨房、餐厅的后门：直通露台和花廊
  ];
  for (const [lv, q, wl, fr] of HUT_PASS) PASS.push(P(lv, q, wl, fr));
  PASS.forEach((p) => (p.F = p.fr ? frameOf(p.fr) : null));
  // 露天的地方：屋顶花园跟着餐厅转，卧室阳台跟着卧室转
  const OPEN = []; // 屋顶花园、卧室阳台都没有了（现在是崖顶回廊和地窖屋顶的平台）
  const inOpen = (o, u, v) => { [u, v] = toL(frameOf(o[6]), u, v); return u >= o[1] && u <= o[3] && v >= o[2] && v <= o[4]; };
  const inPass = (p, u, v, m = 0) => { [u, v] = toL(p.F, u, v); return u >= p.r[0] - m && u <= p.r[2] + m && v >= p.r[1] - m && v <= p.r[3] + m; };
  const passAt = (lv, u, v, m = 0) => PASS.some((p) => p.lv === lv && inPass(p, u, v, m));
  const roomAt = (u, v, lv) => ROOMS.find((r) => r.lv === lv && inRoom(r, u, v)) || null;
  const roomGround=id=>id==='green'?(CITY?.FLOWER_COURT?.floor??.25):Z[roomLv(id)];
  const roomLv = (id) => (RM[id] ? RM[id].lv : MD[id] ? MD[id].lv : id === 'garden' ? 2 : id === 'balcony' ? 3 : 1);
  const ENTRIES = PASS.filter((p) => !p.walls).map((p) => { const c = [(p.r[0] + p.r[2]) / 2, (p.r[1] + p.r[3]) / 2], w = p.r[2] - p.r[0] < p.r[3] - p.r[1] ? 'u' : 'v', d = 1.6, a = toW(p.F, ...(w === 'u' ? [c[0] - d, c[1]] : [c[0], c[1] - d])), b = toW(p.F, ...(w === 'u' ? [c[0] + d, c[1]] : [c[0], c[1] + d])), ra = roomAt(a[0], a[1], p.lv), rb = roomAt(b[0], b[1], p.lv); return (ra && rb) || (!ra && !rb) ? null : Object.assign({}, p, { r: wBox(p.F, p.r), loc: p.r, room: ra || rb, inP: ra ? a : b, outP: ra ? b : a }); }).filter(Boolean);

  // ---------- 插在浮岛上的小模块（不再有一整片甲板） ----------
  // 每块都是一个小平台，有自己的高度（哪一层）、自己的歪法；fr 表示跟着某间房一起转
  const mW = (id, u, v) => toW(mFrame(MD[id]), u, v);
  // 城堡没有生产区。保留只读查询接口，旧农田进度仍属于经济存档。
  const PS=4.4, PLOTS=[], HIVES=[];
  // 林中湖（模块 id 还叫 cistern，老存档、伙伴的去处都认这个名字）
  // 林中湖：形状是一圈不规则的圆，水面比岸低一点，湖底 19 格深
  // 岩壳只决定陆地边界，水域由北崖泉床决定。
  const CITY=PP.CITY,LAKE=CITY?{u:CITY.SPRING.u,v:CITY.SPRING.v,rx:CITY.SPRING.ru,ry:CITY.SPRING.rv,z:CITY.WL,bot:CITY.FLOOR}:null;
  const inLake=(u,v,m=0)=>!!CITY&&CITY.inSpring(u,v,m);
  // 每间圆屋子自己的方向：f 往外（背对大树），s 往右；家具、陈设都按这个摆
  const lp = (id, f, s2) => { const r = RM[id], a = r.deg * D2R; return [r.c[0] + Math.cos(a) * f - Math.sin(a) * s2, r.c[1] + Math.sin(a) * f + Math.cos(a) * s2]; };
  const lb = (id, f, s2, hf, hs) => { const P = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => lp(id, f + x * hf, s2 + y * hs)); return [Math.min(...P.map((q) => q[0])), Math.min(...P.map((q) => q[1])), Math.max(...P.map((q) => q[0])), Math.max(...P.map((q) => q[1]))]; };
  // 钓鱼：码头东边的水面（岸边那段码头上站着，往东抛）
  const POOL_L = CITY ? { u0: CITY.POND.u0, v0: CITY.POND.v0, u1: CITY.POND.u1, v1: CITY.POND.v1 } : { u0: 26.6, v0: 40.5, u1: 33.5, v1: 49 }; // 0.36：只有林间泉能钓鱼
  const POOL = { z: LAKE.z, lv: 1 };
  const FISH = CITY ? { lv: 1, u: 22.6, v: 9.6 } : { lv: 1, u: 25.4, v: 47.4 }, BOB = CITY ? { u: 22.8, v: 6.2 } : { u: 29.6, v: 46.8 };
  const MAILB = {u:22.6,v:52.6}, TAP = {u:25.027,v:53.452};
  // 木盆与泵柱同时落在栏杆内。伙伴沿两者的轮廓绕行，留出通向吊篮的中缝。
  const trough = {u:TAP.u+.036,v:TAP.v-1,r:.498};
  const mailStand = () => [MAILB.u + 1.4, MAILB.v - 0.6], tapStand = () => [TAP.u - 1.4, TAP.v - 0.6];
  const LAMPS = [[21.816,45.8],[26.184,45.8],polarW(71.05,11.064),polarW(-141.25,11.118)];
  const SLOTS = [20, 62, 124, 160, -30, -100].map((d) => polarW(d, 10.1));
  // 热气球停在码头尽头；鸟巢在地窖屋顶平台的角上
  const BAL_L = { u: 24, v: 55.2 }, NEST_L = (([u, v]) => ({ u, v }))(lp('store', -1.6, -3.4));
  const BALLOON = { u: BAL_L.u, v: BAL_L.v }, NEST = { u: NEST_L.u, v: NEST_L.v };
  const SPYGLASS=(()=>{
    const r=RM.hut7,[,b,c,d]=r.r;
    const [x,y]=toW(r,c+.453,(b+d)*.5-1.119);
    const mount=[x,y,Z[r.lv]+r.h+11.52],yaw=Math.atan2(BALLOON.v-y,BALLOON.u-x);
    const pitch=Math.atan2((15.421-mount[2])*1.155,Math.hypot(x-BALLOON.u,y-BALLOON.v)*2.83);
    const lens=(t,l=0,h=0)=>{
      const f=Math.cos(pitch)*t-Math.sin(pitch)*h;
      return [x+Math.cos(yaw)*f-Math.sin(yaw)*l,y+Math.sin(yaw)*f+Math.cos(yaw)*l,
        mount[2]+2.45*(Math.sin(pitch)*t+Math.cos(pitch)*h)];
    };
    return {mount,lens,eye:lens(1.094),yaw,pitch};
  })();
  function roofOptic(m){
    const {mount:[x,y,z],lens}=SPYGLASS;
    // 铜塔架随瞭望窗移动，三脚落在同一片有坡度的瓦面。
    const room=RM.hut7,[,b,c,d]=room.r;
    for(const [u,v,offset] of [[-.38,-1.16,12.94],[-.297,-.34,14.883],[-.297,-1.82,11.543]]){
      const h=Z[room.lv]+offset;
      const a=toW(room,c+u,(b+d)*.5+v);
      m.stem([...a,h],[...a,h+.284],.156,.147,HOME.copper,M.metal,9);
      m.stem([...a,h+.253],[x,y,z-2.305],.071,.046,HOME.oxide,M.metal,8);
    }
    const post=[[.188,-9.035],[.188,-8.401,HOME.oxide],[.135,-8.218,HOME.copper],
      [.112,-4.367,HOME.dark],[.218,-4.287,HOME.copper],[.243,-3.684,HOME.oxide],[.163,-3.581,HOME.copper],
      [.162,-1.127,HOME.oxide],[.248,-1.104,HOME.copper],[.236,-.798,HOME.edge],
      [.159,-.684,HOME.dark],[.119,0,HOME.copper]];
    vessel(m,(a,b,h)=>[x+a,y+b,z+h],post.map(([r,z,c])=>[r,z,c,M.metal]),11);
    vessel(m,(a,b,t)=>lens(t,a,b),[[.173,-.446],[.235,-.32,HOME.copper],[.186,-.214,HOME.dark],
      [.194,.493,HOME.oxide],[.244,.559,HOME.copper],[.279,.906,HOME.oxide],
      [.315,.923,HOME.copper],[.315,.991,HOME.edge],[.258,.983,HOME.copper],[.244,.907,HOME.dark],[0,.911,'#486975']],13);
    m.tri(lens(.913,.091,.062),lens(.913,.021,.194),lens(.913,-.139,.137),HOME.ivory,M.flat);
  }

  // 四盆沿窗弧从内侧照看。沿用各自的存档序号，给门厅至外门留出走道。
  const potAt = (i, r) => { const a = [87, 128, 50, 164.5][i] * D2R; return lp('green', r * Math.cos(a), r * Math.sin(a)); };
  // 花台按窗前的光照退进，背后给香草畦、篱笆与小水槽留出一整圈。
  const GPOTS = [3.459,3.558,3.474,3.546].map((r,i)=>potAt(i,r));
  const POT_SCALES = [.843,.769,.913,.822];
  const POT_TOE=[.61,.556,.715,.64];
  // 釉盆的土面、起栽水线和补满水线同时用于种子的实际落点。
  const bedLevel=(aquatic,wet)=>aquatic?(wet?1.871:1.793):1.846;
  // 浇水后水面和落水回弹共用同一条曲线。换人、翻开手记或关掉动效不应改变水位。
  function bedRise(work,part){
    if(work.still)return Number(part>=work.hit);
    const t=Math.min(1,Math.max(0,(part-work.hit)/.256));
    return t*t*(3-2*t);
  }
  const PK = { balloon: 6, fish: 8, mail: 3, tap: 4, deco: 30, lamp: 400, nest: 13, lift: 170, shrine: 175, workshop: 190, coffee:192, gate: 200, globe: 203, lever: 204, rest:205 };
  // 回廊在真实通路开口，灯和栏杆采用同一组角度。旧护栏原本横在出岛的正路上。
  const galleryGaps=lv=>ROOMS.filter(q=>q.pod&&q.lv===lv&&!q.noShell).map(q=>q.deg*D2R)
    .concat(lv===2?[RM.store.deg*D2R]:lv===1?[GATE_A,-Math.PI/2,62.5*D2R]:[]);
  // 挂灯按靠近相邻门洞的完整栏跨选位。实体、点灯拾取和照明读取同一个灯位。
  const galleryLampBay=[null,[2,15,33],[20,36,44],[12,20,44]];
  const galleryLampKey=(lv,i)=>{
    const ordinal=galleryLampBay[lv].indexOf(i);
    // 451–455 是崖下采露人及其四件器物。灯的实体、火芯、开关均用同一专属编号。
    return ordinal<0?null:lv===1?470+ordinal:450+(lv-1)*6+(i-4)/8;
  };
  function GAL_LAMPS(){
    const out=[];
    for(const lv of [1,2,3])for(const i of galleryLampBay[lv]){
      const a=(i+.5)*Math.PI/24,r=GAL[lv]-.15;
      out.push([TC[0]+Math.cos(a)*r,TC[1]+Math.sin(a)*r,Z[lv]+4.847,galleryLampKey(lv,i),lv]);
    }
    return out;
  }
  // 林间小龛。石铺台阶、陶香炉、木刻守芽人。供桌和两侧的心愿架由 island.js 的 shrinePop 操作。
  const SHRINE = { u: 3.719, v: 32.873 }; // 两级石台避让工坊外墙和柴房窗脚
  // 西北货梯沿工坊、地窖的山墙升到起居和浴室。东南保留从门厅到岸边的散步口。
  const LIFT = (() => {
    const deg=207.35, yaw=deg*D2R, dx=Math.cos(yaw),dy=Math.sin(yaw), r=10;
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
    return {deg,yaw,dx,dy,r,u,v,at,radius,cu,cv,gate,z,stops,hits,bell:[gate-.284,1.324]};
  })();
  const TREES_L = [];
  const bowerPosts=[[-6.076,-2.65],[-6.076,2.504],[2.518,-2.65],[2.518,2.504]];
  const deckSeat=[
    // 给餐厅后门留出能从椅背后走通的内廊。平台外侧在坐面前仍留三格。
    {room:'bower',id:168,x:-3.154,y:.394,w:1.74,read:true},
    {room:'seaview',id:169,x:-3.841,y:1.662,w:1.975},
  ];
  const roofSeat={x:14.411,y:7.433,w:1.723,id:159};
  const FIXED = [
    ...bowerPosts.map(([x,y])=>{const [u,v]=ctr(bower);return [1,'c',...toW(bower,u+x,v+y),.264]}),
    [1,'c',MAILB.u,MAILB.v,.6], [1,'c',TAP.u,TAP.v,.522], [1,'c',trough.u,trough.v,trough.r],
    ...LAMPS.map(([u,v])=>[1,'c',u,v,.35]),
    ...LIFT.stops.map(lv=>[lv,'c',LIFT.cu,LIFT.cv,1.231]),
    [2,'c',NEST.u,NEST.v,.97], [1,BAL_L.u-1.6,BAL_L.v-1.4,BAL_L.u+1.6,BAL_L.v+1.4],
  ];

  // ---------- 屋里的固定陈设 ----------
  const FIX = [];
  const fx = (room, id, at, d, label, cur, ob, o) => FIX.push(Object.assign({ room, id, at, do: d, label, cur, ob: ob || [] }, o));
  fx('hall', 140, lp('hall', -.42, -2.198), 'sit', '门厅长凳：坐一会儿', 'rest', [lb('hall', -.61, -3.914, 1.36, .864)], { spot: (([u, v]) => ({ u, v, dz: 1.946, yaw: RM.hall.deg * D2R + Math.PI/2 }))(lp('hall', -.627, -3.548)) });
  fx('kitchen', 141, lp('kitchen', 1.9, -1.5), 'cookp', '灶台：做菜（打开菜谱）', 'cook', [lb('kitchen', 3.7, -1.5, 0.8, 1.2)],
    {target:[...lp('kitchen',3.423,-1.347),Z[1]+3.163]});
  // 水槽顺着弧墙避开外门，台面、铜管、占地和取水点都以槽心为准。
  const sinkX=2.736,sinkY=2.654;
  fx('kitchen',142,lp('kitchen',sinkX-1.527,sinkY-.886),'drink','水槽：喝口水','water',
    [lb('kitchen',sinkX,sinkY,.331,.698)],{target:[...lp('kitchen',sinkX-.12,sinkY+.004),Z[1]+4.522]});
  // 凳面每边 .89，系带最外端 .449。布置、伙伴寻路和实际座点共用同一排间距。
  const mealPlaces=[-2.5,1.7].flatMap(x=>PP.FURN.fixed.mealColumns.map(y=>[x,y]));
  fx('dining', 143, lp('dining', -3.58, 0), 'dine', '餐桌 · 坐下用餐', 'cook',
    [lb('dining',-.4,0,1.3,2.4),...mealPlaces.map(([x,y])=>lb('dining',x,y,.449,.449))],{
    chairs:mealPlaces.map(([x,y])=>{
      const [u,v]=lp('dining',x,y);
      return {u,v,z:Z[1]+1.824,yaw:(x<0?0:Math.PI)+RM.dining.deg*D2R};
    })
  });
  fx('library', 145, lp('library', 2.2, 0), 'dex', '书架：翻图鉴（植物、特产、钓鱼）', 'use', [lb('library', 3.93, .475, .61, 1.994)]);
  // 从扶手左前方靠近，避开地球仪底座。起跳和下椅使用同一块通行网格。
  const lampByChair=[-1.198,3.631];
  fx('library', 146, lp('library', -.83, 2.03), 'read', '阅读椅：坐着看书', 'rest', [lb('library', 1.0, 3.2, 0.9, 0.9),sq(lp('library',...lampByChair),.486)], { spot: (([u, v]) => ({ u, v, dz: 1.913, yaw: RM.library.deg * D2R + Math.PI }))(lp('library', .801, 3.2)) });
  fx('bath', 144, lp('bath', -.198, 1.694), 'bath', '浴缸：洗个泡泡澡（水是树冠里接的雨水）', 'use', [sq(lp('bath',2.33,0),1.93),sq(lp('bath',4.336,0),.16)]);
  fx('workshop', 147, lp('workshop', 2.8, 0), 'craft', '工作台：用材料做东西', 'use', [lb('workshop', 4.5, -0.45, 0.8, 2.15)]);
  fx('store', 148, lp('store', 2.6, 0.4), 'store', '储物柜：看看背包里的东西', 'use', [lb('store', 4.3, 0.4, 0.6, 1.1)]);
  fx('store', 152, lp('store', .874, -2.374), 'stoke', '石炉：添柴（全屋的热水和暖气都靠它）', 'use', [lb('store', 3.7, -2.4, 0.9, 1.0)],{target:[...lp('store',2.778,-2.43),1.466]});
  fx('attic', 149, lp('attic', 1.6, 1.4), 'rummage', '旧木箱 · 查看遗城藏品', 'use', [lb('attic', 3.26, .803, .888, .668)]);
  const helmShift=.93;
  fx('cockpit', 150, lp('cockpit',-1.52,1.52), 'chart', '海图桌：摊开旅行地图', 'use', [lb('cockpit',-1.52,2.93,1.16,.72)]);
  fx('cockpit', 151, lp('cockpit', .253-helmShift, 0), 'helm', '舵轮 · 选择航向', 'use', [lb('cockpit', 2.2-helmShift, 0, 0.8, 1.2)]);
  fx('cockpit', 158, lp('cockpit', 1.81-helmShift, -2.47), 'tele', '望远镜 · 看码头和天际', 'use', [lb('cockpit', 2.367-helmShift, -1.641, .285, .274)]);
  fx('shed', 155, lp('shed', -.355, 0), 'wood', '柴堆：抱一捆柴去地窖的石炉', 'use', [lb('shed', 2.5, 0, 1.2, 2.6)],{target:[...lp('shed',1.527,0),3.264],cuts:[-1.305,1.305,0].map(y=>[...lp('shed',1.492,y),3.23])});
  fx('green', 156, lp('green', 2.4, -2.4), 'drink', '温室的水桶：喝口水', 'water', [lb('green', 3.4, -2.8, 0.5, 0.5)]);
  fx('green', 157, lp('green', -1.201, -2.62), 'tend', '花架：照看花草', 'water', [lb('green', -1.181, -3.85, 1.55, 0.35)]);
  fx('green', 165, lp('green', .6, -1.93), 'valve', '暖气阀门（调室温）', 'use', [lb('green', .6, -4.62, .47, .44)]);
  {
    const {x,y,w}=roofSeat;
    fx('garden',roofSeat.id,[x,y+1.82],'sit','平台长椅：晒太阳','rest',[[x-w,y-.76,x+w,y+.76]],{spot:{u:x,v:y+.064,dz:2.386}});
    fx('garden',PK.nest,[NEST.u+1.583,NEST.v-1.277],'nest','鸟巢：安静地看小鸟','use',[]);
  }
  for (const seat of deckSeat) {
    const {room,id,x,y,w,read}=seat, [cx,cy]=ctr(MD[room]), u=cx+x,v=cy+y;
    fx(room,id,[u,v-1.844],read?'read':'sit',read?'临水花廊：在花荫下看书':'看海露台：坐下看云海','rest',
      [[u-w,v-.763,u+w,v+.787]],{spot:{u,v:v-.064,dz:2.462}});
  }
  fx('bedroom', 166, lp('bedroom', 1.307, -1.2), 'sleep', '卧室的床：睡一觉', 'rest', [lb('bedroom', 3.754, -.39, 1.38, 1.943)], {
    // 床脚与书桌之间的横向空地。长身伙伴在地面蜷卧，避免头尾悬到床铺外。
    beside:[
      {at:lp('bedroom',1.356,-1.2),yaw:0,space:[2.4,3.15,1.045]},
      {at:lp('bedroom',.95,-2.72),yaw:Math.PI/2,space:[1.4,1.76,1.11]}
    ],
    // 伙伴横向蜷睡。第一人称顺着床脚到近侧枕头的方向躺下，不能借用横向的坐标轴。
    sleeper: (([u,v])=>({u,v,dz:2.247,yaw:RM.bedroom.deg*D2R}))(lp('bedroom',3.242,-1.162)),
    spot: (([u, v]) => ({ u, v, dz: 2.247, yaw: 0 }))(lp('bedroom', 3.242, -.146))
  });
  fx('laundry', 167, lp('laundry', 1.0, 0), 'wash', '洗衣盆：搓搓洗洗', 'use', [lb('laundry', 2.7, 0, 0.9, 1.3)]);
  GPOTS.forEach(([u, v], i) => fx('green', 160 + i, potAt(i, 1.64), 'pot', '花盆', 'water', [[u - 0.9, v - 0.9, u + 0.9, v + 0.9]], { i }));
  const HUT_ACT = {
    '起居室的小凸窗间': { act: '坐下看云', activity:'view' }, '卧室的小书房': { act: '在书桌前写日记', activity:'desk' }, '阁楼的观景窗': { act: '倚窗远眺', activity:'view' }, '图书室的读书角': { act: '窝进扶手椅看书' },
    '餐厅的茶水间': { act: '铜壶 · 泡茶', activity:'tea' }, '工坊的零件仓': { act: '备料和加工', activity:'parts' }, '西廊画室': { act: '在画架上画一幅画', activity:'paint' }, '瞭望小屋': { act: '转动望远镜', activity:'tele' },
    '海图室': { act: '展开海图，选个去处', activity:'chart' }, '门厅的雨具间': { act: '试穿雨披', activity:'cloak' }, '浴室的蒸汽间': { act: '给炉石浇水，蒸一蒸', activity:'steam' }, '地窖的腌菜间': { act: '看看腌菜坛', activity:'taste' },
  };
  HUTS.forEach((r,k)=>{
    const [a,b,c,d]=r.r,cv=(b+d)/2,use=r.use;
    const act=HUT_ACT[r.nm]?.act || (use==='sit'?'坐在窗边':use==='read'?'看看书':use==='drink'?'喝口水':'翻一翻');
    // 坐面位于旋转前的小屋坐标内。到落地和跳回走道时，使用与建模相同的房间变换。
    let spot;
    if(r.nm==='起居室的小凸窗间')spot={u:c-1.238,v:cv,dz:2.195,yaw:Math.PI/2};
    else if(r.nm==='卧室的小书房')spot={u:c-2.211,v:cv,dz:2.113,yaw:0};
    else if(r.nm==='图书室的读书角')spot={u:c-1.251,v:b+1.389,dz:1.913,yaw:Math.PI};
    else if(r.nm==='浴室的蒸汽间')spot={u:c-1.286,v:cv,dz:3,yaw:Math.PI/2};
    else if(use==='sit')spot={u:c-(r.nm==='阁楼的观景窗'?1.416:.841),v:cv,dz:2.045,yaw:Math.PI/2};
    // 小屋走道只有一条，长身的伙伴在窗下或书桌前横向休息，给茶几、书箱和热石桶让位。
    const desk=r.nm==='卧室的小书房',steam=r.nm==='浴室的蒸汽间',watch=r.nm==='瞭望小屋';
    const beside={
      at:toW(r,a+(desk ? 1.915 : 1.74),cv+(desk ? -1.43 : steam ? .23 : watch ? -.573 : -.23)),
      yaw:r.rot+(desk ? Math.PI : steam||watch ? Math.PI/2 : -Math.PI/2),
      space:[desk||steam ? 1.15 : 1.25,1.698,desk||steam ? .73 : .78]
    };
    const bay=r.nm==='起居室的小凸窗间',loft=r.nm==='阁楼的观景窗';
    // 长凳以外的茶案、星图和蒸汽炉不应被新家具覆盖。局部边界只管试摆，
    // 行走仍使用下方的实物截面，避免旋转长方形的外包框整块封死小屋。
    const reserveL=bay?[[c-3.036,d-1.584,c-1.759,d-.31]]:
      loft?[[c-2.832,d-1.338,c-1.816,d-.316],[c-2.643,b+.31,c-1.152,b+.455]]:
      steam?[[c-2.963,b+.384,c-1.877,b+1.514]]:null;
    // 走到坐垫前，先留出转身时长尾扫过的位置，再朝里落座。
    const nook=r.nm==='图书室的读书角';
    const step=desk?.894:steam?1.094:nook?1.265:1.3,cross=bay?-.491:steam?.139:nook?.317:0;
    fx(r.id,110+k,[a+step,cv+cross],use,r.nm+'：'+act,use==='sit'?'rest':'use',
      [[c-(steam?2.077:bay||loft?1.782:1.4),b+.3,c-.3,d-.3]],{
        activity:HUT_ACT[r.nm]?.activity,
        ...(reserveL?{reserveL}:{}),
        ...(steam?{target:[...toW(r,c-2.421,b+.938),Z[r.lv]+1.436]}:{}),
        ...(spot?{spot,beside:[beside]}:{})});
  });
  // 老茶水间保留壶的泡茶操作，在同一间房加入可实际出杯的意式机。
  const CAFE=(()=>{
    const hut=HUTS.find(r=>r.nm==='餐厅的茶水间');
    if(!hut)return null;
    const [a,b,c,d]=hut.r, cv=.5*(b+d), u=c-1.185;
    const tea=FIX.find(item=>item.id===110+HUTS.indexOf(hut));
    // 茶台的铜壶在右侧。斜跨咖啡机取壶时，左袖会撞进承杯台，靠近点与抽出的托板正对。
    if(tea){tea.ob=[];tea.at=[u-2.071,cv+1.175*FS];}
    fx(hut.id,PK.coffee,[u-2.55,cv],'coffee','晨雾咖啡角：研磨、冲煮、品饮','use',[[u-1.1*FS,cv-2.4*FS,u+1.1*FS,cv+2.4*FS]]);
    return {room:hut.id,u,v:cv,r:1};
  })();
  FIX.forEach((f) => { f.lv = roomLv(f.room); const fr = frameOf(f.room); f.F = fr; f.obL = f.ob; if (!fr) return; f.atL = f.at; f.at = toW(fr, ...f.at); f.ob = f.ob.flatMap((b) => rectObs(fr, null, b)); if (f.spot) { const w = toW(fr, f.spot.u, f.spot.v); f.spot = Object.assign({}, f.spot, { u: w[0], v: w[1] }); } });
  // 旋转后的矩形外包框会封住蒸汽间与两间凸窗。行走使用实物截面，装修保留较宽的防叠放范围。
  for(const f of FIX){
    // 厨房和露台成 36° 夹角。让灶台和水槽的行走轮廓跟随柜身，避免两个世界坐标外框封死过道。
    if(f.id===141)f.ob=[3.162,3.512,3.862].flatMap(x=>[-2.139,-1.759,-1.378,-.997,-.617].map(y=>['c',...lp('kitchen',x,y),.35]));
    if(f.id===142)f.ob=[-.387,0,.387].map(y=>['c',...lp('kitchen',sinkX,sinkY+y),.366]);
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
  // 每层的平台只在梯口所在扇区接上外侧步道。井口不能当作一整块可站立的地板。
  function stairLanding(lv,u,v){
    const x=u-TC[0],y=v-TC[1],d=Math.hypot(x,y);
    for(const r of RAMPS)if(r.a===lv||r.b===lv){
      const [u0,v0]=r.a===lv?r.doorA:r.doorB;
      const a=u0-TC[0],b=v0-TC[1],radius=Math.hypot(a,b);
      if(d>=r.r0+.34&&d<=radius+.6&&x*a+y*b>0&&
        Math.abs(x*b-y*a)<radius*(d*Math.sin(r.pad)-.22))return true;
    }
    return false;
  }
  // 古道从东侧梯口绕向西侧谷底。两处虽都在 0 层，脚下高度相差一整层。
  function floor0(u,v){
    if(stairLanding(0,u,v))return Z[0];
    const z=PP.RAVINE?.floor(u,v);
    if(!Number.isFinite(z))return null;
    // 最初几级踏板下的狭缝和外侧栏脚不能单独被选为低层地面。
    // 西侧穿过楼梯下方的崖道则有完整的站立净高。
    const r=RAMPS[0],x=u-r.cu,y=v-r.cv,d=x*x+y*y;
    if(z>Z[0]-8.55&&d>=(r.r0-.28)**2&&d<=(r.r1+.32)**2){
      const turn=r.ang1-r.ang0,a=Math.atan2(y,x)-r.ang0,tau=Math.PI*2;
      const t=(a+tau*Math.round((turn*.5-a)/tau))/turn;
      if(t>=0&&t<=1&&Z[r.a]+t*(Z[r.b]-Z[r.a])<z+8.55)return null;
    }
    return z;
  }
  function petFloor(lv,u,v,live=false){
    if(lv!==0)return floorAt(lv,u,v);
    const hut=PP.RAVINE?.home;
    if(!live&&hut&&Math.abs(u-hut.x)<=hut.half+.34&&Math.abs(v-hut.y)<=hut.wide+.34)return false;
    const h=floor0(u,v);
    return h!=null&&Math.abs(h-Z[0])<=.48;
  }
  function floorAt(lv, u, v) {
    if(lv===0)return floor0(u,v)!=null;
    for (const q of MODS) if (q.lv === lv && inMod(q, u, v, 0.45)) { if (q.kind === 'pool' && inLake(u, v, -0.7)) continue; return true; } // 湖里不算地面（伙伴不往水里走）
    for (const r of ROOMS) if (r.lv === lv && inRoom(r, u, v)) return true;
    for (const o of OPEN) if (o[0] === lv && inOpen(o, u, v)) return true;
    for(const g of RINGS)if(g.lv===lv){
      const d=Math.hypot(u-g.c[0],v-g.c[1]);
      if(d>=g.r0&&d<=g.r1)return true;
    }
    if(stairLanding(lv,u,v))return true;
    const d=Math.hypot(u-TC[0],v-TC[1]);
    if(CITY&&lv===1&&d>RAMPS[0].edge&&CITY.inBasin(u,v,.4)&&!CITY.inPond(u,v,1.1))return true;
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
  const AREA = { z: Z, inF: floorAt, floor0, petFloor, ramps: RAMPS, solid, obst: (extra) => [...wallObs(0), ...wallObs(1), ...wallObs(2), ...wallObs(3), ...PARA_OB, ...FIXED, ...(PP.HIGHFRAME?.obstacles(RM.store,RM.bath)||[]), ...FIX.flatMap((f) => f.ob.map((b) => [f.lv, ...b])), ...(extra || [])] };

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
  // 附屋的墙板保留真实孔深。窗下的外侧只铺一次石灰，背面和四条折边封合到木框。
  function lowerReveal(m,ax,at,s,e,z0,z1,sg,col,owner){
    const L=PP.LIME,span=e-s;
    if(!owner||!L||span<1.29||z1-z0<4.19)return false;
    const {room:r,base}=owner;
    const bay=z1-z0<5.18;
    const seed=s*7.2+at*28.17+9*sg;
    const gutter=r.id==='hut9'&&ax==='v'&&sg>0;
    const wet=.38+.383*H(at,s);
    const pt=(x,y,d=0)=>ax==='v'?[s+x*span,at+sg*(WT*.5+d),z0+y]:[at+sg*(WT*.5+d),s+x*span,z0+y];
    if(z0!==base||!bay&&!gutter)return false;
    const chip=gutter?bay:H(seed,17)>(r.lv===1?.62:.821);
    const opt={seed,color:col,wet,shade:wet,raised:r.lv>1,lo:.915,hi:3.399,underSill:bay,
      at:gutter?.744:.264+.47*H(at,47),up:gutter?.281:.203+.572*H(at,294),
      w:gutter?1.038:.471+H(span,39)*.449,h:gutter?.483:.252+.318*H(s,43),ash:!gutter&&H(seed,48)>.49};
    const cut=chip&&L.paint(m,pt,0,1,.908,3.411,opt);
    if(cut){
      const pane=(a,b,d)=>m.quad(pt(0,a,d),pt(1,a,d),pt(1,b,d),pt(0,b,d),col,M.plaster);
      const H=z1-z0,b=-WT/2;
      pane(0,H,b);pane(0,.908,0);pane(3.411,H,0);
      for(const h of [0,H])m.quad(pt(0,h,0),pt(1,h,0),pt(1,h,b),pt(0,h,b),col,M.plaster);
      for(const a of [0,1])m.quad(pt(a,0,b),pt(a,0,0),pt(a,H,0),pt(a,H,b),col,M.plaster);
    }
    L.stain(m,pt,opt);
    return !!cut;
  }
  function wetFooting(m,r,ax,at,w,sg,s,e,z,doors,o){
    if(!r.hut||r.lv!==1||e-s<1.98)return;
    const seed=r.r[2]*17.3+at+sg*.27;
    const wet=r.id==='hut9'&&ax==='v'&&sg>0;
    const pt=(x,h,d)=>ax==='v'?[x,w+sg*d,z+h]:[w+sg*d,x,z+h];
    const R=k=>H(k+34,seed);
    const tone=(a,b,t)=>shade(t<.5?a:b,.92+H(seed,t)*.147);
    const palette=['#8d887f','#a29e91','#888782','#b0b0a2','#9f9d92','#928e87'];
    for(const row of [0,1]){
      const z0=row?.497:-.084,z1=row?.928:.471;
      const cuts=[s+.023];
      for(let j=0;j<8;j++){
        const x=cuts[cuts.length-1]+(.666+.522*R(j+147*row))*(j===0&&row?.63:1);
        if(x+.497>e)break;
        cuts.push(x);
      }
      cuts.push(e-.034);
      for(let i=1;i<cuts.length;i++){
        const lo=cuts[i-1]+.013,hi=cuts[i]-.012;
        if(doors.some(h=>hi>h[0]-.28&&lo<h[1]+.28))continue;
        const id=47*row+i,depth=.115+.021*R(id*7);
        const c=palette[Math.floor(R(id)*palette.length)],moss=R(id+19);
        const front=[pt(lo,z0+.123,depth),pt(lo+.042,z0+.023,depth),pt(hi-.079,z0+.014,depth),
          pt(hi,z0+.096,depth),pt(hi-.009,z1-.108,depth),pt(hi-.065,z1-.029,depth),
          pt(lo+.068,z1-.044+.049*R(id+1),depth),pt(lo,z1-.157,depth)];
        const back=[pt(lo,z0+.048,.058),pt(lo+.02,z0,.062),pt(hi-.013,z0,.073),
          pt(hi,z0+.043,.075),pt(hi,z1-.041,.073),pt(hi-.026,z1,.022),
          pt(lo+.032,z1,.024),pt(lo,z1-.053,.062)];
        const center=pt((lo+hi)*.5,(z0+z1)/2,depth+.012);
        for(let j=0;j<8;j++){
          const next=(j+1)%8;
          const foot=(j<3&&!row),slope=j===5&&row;
          m.tri(center,front[j],front[next],shade(c,(foot?.802:.956)+R(13*id+j)*.095),M.flat);
          m.quad(back[j],back[next],front[next],front[j],slope?shade(c,1.186):shade(c,row?.778:.676),M.flat);
        }
        if(!o.snow&&moss>(wet?.19:.61)){
          const x=(lo*.6+hi*.4);
          for(let l=0;l<6;l++){
            const a=Math.min(hi-.046,Math.max(lo+.022,x+.46*(R(1.53*id+l)-.51)));
            const [u,v,h]=pt(a,z0+.072+.054*R(11*id+l),depth+.005);
            const radius=.018+.048*R(1.251*id+l);
            m.ball(u,v,h,radius,.044+.093*R(44+l),tone('#606e39','#787c44',R(l)),M.leaf,2,6);
          }
        }
      }
    }
    if(!wet)return;
    // 压窗板迎雨一面用随木梁包住的铜角，外沿有滴水槽和两处补钉。
    const mid=(s+e)*.5;
    for(const sign of [-1,1]){
      const X=mid+1.061*sign;
      const piece=(a,b,l,h,d,c)=>m.quad(pt(X+a,l,d),pt(X+b,l,d),pt(X+b,h,d),pt(X+a,h,d),c,M.metal);
      piece(-.077,.077,3.286,3.738,.129,'#55564b');
      piece(-.053,.061,3.311,3.731,.146,'#77624f');
      for(const h of [3.369,3.659]){
        const a=pt(X,h,.174);
        m.ball(...a,.022,.057,'#c09c6a',M.metal,3,6);
      }
    }
    // 下端的裂纹和积灰沿木筋走。别让木梁在窗台和外墙间透光。
    for(let k=0;k<29;k++){
      const u=s+.276+R(25.3+k)*(e-s-.556),y=3.437+R(51+k)*.224;
      const w=.024+R(81+7*k)*.162;
      m.tri(pt(u-w,y,.103),pt(u,y+.015,.104),pt(u+w*.714,y+.011,.104),k%3?'#694531':'#bf8a51',0);
    }
  }
  function wallPiece(m, ax, at, a0, a1, z0, z1, side, col, mat, holes, local) {
    const w0 = side > 0 ? at : at - WT / 2, w1 = side > 0 ? at + WT / 2 : at;
    const Bx = (s, e, zz0, zz1) => { if (e - s < 0.01 || zz1 - zz0 < 0.01) return; if(local&&lowerReveal(m,ax,at,s,e,zz0,zz1,side,col,local))return; if (ax === 'v') m.box(s, w0, zz0, e, w1, zz1, col, mat); else m.box(w0, s, zz0, w1, e, zz1, col, mat); };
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
  // 柱身削角，柱皮的长纹与木本色共同着色。用条铁和桐油木收住转角，避开百叶、雨篷及玻璃。
  function nookPost(m,u,v,s,z,top,r,detail){
    const tint=r.use==='read'?'#597078':r.use==='sit'?'#90664b':'#78674c';
    const section=[[1,.58],[.58,1],[-.58,1],[-1,.58],[-1,-.58],[-.58,-1],[.58,-1],[1,-.58]];
    const P=(i,h,t=.31)=>[u+t*section[i%8][0],v+s*t*section[i%8][1],h];
    const rim=(a,b,A,B,color,mat)=>{
      for(let i=0;i<8;i++){
        const k=i%2?.912+.095*H(i,r.lv):1.143;
        m.quad(P(i,a,A),P(i+1,a,A),P(i+1,b,B),P(i,b,B),shade(color,k),mat);
      }
    };
    // 通长橡木柱。按八个实面记横纹，纵纹贯穿每一层柱皮，迎雨面下深上浅。
    const key=Math.floor(H(u+v,r.lv+7)*27),axis=[0,1,1,0,1,0];
    for(let i=0;i<8;i++){
      const first=m.w.length,side=i%2?.867+.123*H(i,v):1.011+.076*H(i,u);
      const a=P(i,z+.071,.314),b=P(i+1,z+.071,.314),c=P(i+1,top,.312),d=P(i,top,.312);
      const dir=Math.PI*i/4;
      const N=point3(Math.cos(dir+Math.PI*.25),s*Math.sin(dir+Math.PI*.25),.002);
      const low=shade('#6c4b39',side),high=shade('#8e654e',side);
      m.triN(a,b,c,N,N,N,low,low,high,M.plank);
      m.triN(a,c,d,N,N,N,low,high,high,M.plank);
      const root=-64.2-2*(64+(key+i)%32);
      for(let j=0;j<6;j++)m.w[first+j]=root-.061-(i%2?.314:.827)*axis[j];
    }
    rim(z+.067,z+.465,.35,.337,'#604033',M.plank);
    rim(z+.451,z+.503,.338,.307,'#805742',M.plank);
    rim(z+.192,z+.224,.339,.358,'#493d36',M.flat);
    rim(z+.224,z+.297,.358,.356,'#525252',M.metal);
    rim(z+.297,z+.314,.356,.338,'#8e7864',M.metal);
    rim(top-.692,top-.312,.297,.371,HOME.dark,M.plank);
    rim(top-.319,top,.341,.357,tint,M.flat);
    for(let i=0;i<8;i++)m.tri([u,v,top],P(i,top,.357),P(i+1,top,.357),HOME.wood,M.plank);
    if(top-z<9.57||detail)return;
    // 两道打箍分别接窗台枋和过梁，铁面只在弯折处留一线磨光。
    for(const h of [z+3.431,top-1.308]){
      rim(h-.153,h-.126,.309,.322,'#473832',M.flat);
      rim(h-.126,h+.097,.322,.325,'#4a413a',M.flat);
      rim(h+.097,h+.135,.325,.309,'#917a64',M.metal);
    }
    for(const sd of [0,1]){
      const point=(x,y,k)=>sd?[u+x,v+s*(.312+k),y]:[u+.312+k,v+s*x,y];
      // 榫钉与相接的枋同高，旧钉头磨成圆角，小裂痕沿纹理从钉眼下方引出。
      for(const [i,h] of [z+3.431,top-1.308].entries()){
        const x=.104*(H(v+sd,i+8)-.5);
        const p=(j,k,R)=>point(x+R*Math.cos(j*Math.PI/3),h-.017+R*2.41*Math.sin(j*Math.PI/3),k);
        for(let j=0;j<6;j++){
          const a=p(j,-.004,.043),b=p(j+1,-.004,.043),c=p(j,.035,.035),d=p(j+1,.035,.035);
          m.quad(a,b,d,c,j<3?'#796452':'#3a302a',M.flat);
          m.tri(c,d,point(x+.004,h-.019,.039),j===1?'#ac9070':'#937459',M.flat);
        }
        if(i===0&&H(v,3*sd)<.377)continue;
        const d=i?-1:1,L=.731+.711*H(key+7,sd+i);
        const f=(u,t)=>point(x+u,h+d*t,.004);
        m.tri(f(0,.116),f(.026,.116),f(-.033,L*.55),'#442f26',0);
        m.tri(f(.026,.122),f(-.021,L*.56),f(-.033,L*.55),'#604234',0);
        m.tri(f(-.033,L*.55),f(-.021,L*.545),f(-.014,L),'#4f382c',0);
      }
    }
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
        wallPiece(m, ax, at, s - (ax === 'v' ? WT / 2 : 0), e + (ax === 'v' ? WT / 2 : 0), z, topIn, sg, r.out, r.om, holes, !detail&&r.hut&&r.om===M.plaster&&topIn===fullZ?{room:r,base:z}:null);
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
        // 只有坐在窗边眺望时，窗框本身才是物件。茶壶、画架和望远镜必须对准实体。
        if(r.hut&&zb)m.pk(r.id==='hut0'?110:r.id==='hut2'?112:0);
        frame(m,ax,at,hh,z,zb===0,r,!detail&&r.hut&&PP.HIGHFRAME?.hinged(r));
        if(detail && !zb)insetDoor(m,(x,h,d)=>pt(mid+x*half,h,-d),e-s,pal,panel);
        if(r.hut && zb) {
          for(const side of [-1,1]){
            const p=(t,h,d)=>pt(mid+side*(half+.414)*t,h,d);
            if(detail)windowView(m,(t,h,d)=>pt(mid+side*half*t,h,d),1,zb,zt,Math.floor(mid));
            nookWindow(m,r,p,zb,zt+.223,pal,panel,ax==='v',side);
          }
          m.pk(0);
          if(!detail&&ax==='u'&&sg>0){
            const outside=(x,d,h)=>pt(mid+x,zb+h,WT*.5+d);
            PP.HIGHFRAME?.nook(m,o,r,outside,half,zt-zb);
          }
        }
      }
      interiorTrim(m, r, ax, at, a0, a1, sg, holes, z, topIn, topIn === fullZ);
      if (!cutHere || back) for (const hh of wins) if (r.shut && (Math.round(hh[0] * 7) % 2)) shutters(m, ax, at + sg * (WT / 2 + 0.02), hh, z, sg, r.shut);
    }
    // 天花板上几根木梁（顺着短边搭过去），屋里看着更像有人住
    if (!r.hut && !r.glass && !cutHere && h >= 10) { const alongU = (u1 - u0) <= (v1 - v0), L = alongU ? v1 - v0 : u1 - u0, n = Math.max(2, 2 * Math.round(L / 6.8)), bw = shade(r.fl, 0.62); // 双数根：正中间留给吊灯
      for (let k = 1; k <= n; k++) { const c = (alongU ? v0 : u0) + (L * k) / (n + 1); if (alongU) m.box(u0 + WT / 2, c - 0.22, z + h - 0.75, u1 - WT / 2, c + 0.22, z + h - 0.03, bw, M.plank); else m.box(c - 0.22, v0 + WT / 2, z + h - 0.75, c + 0.22, v1 - WT / 2, z + h - 0.03, bw, M.plank); } }
    if(!cutHere&&r.hut)nookJoinery(m,r,u0,v0,u1,v1,z,h,panel);
    if (!cutHere && COZY[r.id]) cozy(m, r, z, h, o);
    if (r.hut) for (const v of [v0, v1]) {
      const tall=!cutHere || !fac(1,0) || !fac(0,v===v0?-1:1);
      if(detail&&!tall)continue;
      const top=z+(tall ? h : LOW(cut));
      nookPost(m,u1,v,v===v0?-1:1,z,top,r,detail);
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
  const HOME = { dark:'#493b36', wood:'#805e4c', honey:'#ad825d', copper:'#b68355',
    edge:'#dabb85', green:'#537d76', oxide:'#355862', clay:'#ac6356', ivory:'#e6e0cd', lamp:'#fce1ad' };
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
  // 回廊的外沿由 96 块板和板缝各自的弦拼成。整栋建筑按这些真实边线收口，
  // 单间布置时外围没有回廊，保留完整的地板。任何一侧都不靠垫高遮住另一侧。
  const galleryPlanks=96;
  function galleryPlank(i){
    const step=Math.PI*2/galleryPlanks,a=i*step,b=(i+1)*step;
    return [a,b-.0011,b];
  }
  // 返回逆时针板缝的内缘折线，按平台从大角度向小角度遍历。首尾落在弦上。
  function galleryLip(start,end,edge){
    const step=Math.PI*2/galleryPlanks,lip=[];
    const add=(t,u,v)=>{
      const r=edge*Math.cos((v-u)*.5)/Math.cos(t-(u+v)*.5);
      lip.push([TC[0]+r*Math.cos(t),TC[1]+r*Math.sin(t)]);
    };
    for(let i=Math.floor(start/step);i>=Math.floor(end/step);i--){
      const [a,gap,b]=galleryPlank(i);
      for(const [u,v]of [[gap,b],[a,gap]]){
        const hi=Math.min(start,v),lo=Math.max(end,u);
        if(hi-lo<1e-8)continue;
        if(!lip.length)add(hi,u,v);
        add(lo,u,v);
      }
    }
    return lip;
  }
  function floorJoint(r,cx,cy,angle){
    const radius=GAL[r.lv],dx=cx-TC[0],dy=cy-TC[1],axis=Math.atan2(dy,dx);
    const offset=Math.hypot(dx,dy)-radius;
    if(!radius||!r.pod||!r.c||offset>=r.c[2]+WT/2)return null;
    const planes=[],ca=Math.cos(axis-angle),sa=Math.sin(axis-angle);
    const chord=(a,b)=>{
      const mid=(a+b)*.5;
      if(Math.cos(mid-axis)<.83)return;
      const x=Math.cos(mid-angle),y=Math.sin(mid-angle);
      const c=radius*Math.cos((b-a)*.5)-dx*Math.cos(mid)-dy*Math.sin(mid);
      planes.push({near:Math.cos(mid-axis),side:p=>c-x*p[0]-y*p[1]});
    };
    for(let i=0;i<galleryPlanks;i++){
      const [a,end,b]=galleryPlank(i);
      chord(a,end);chord(end,b);
    }
    const edges=planes.sort((a,b)=>b.near-a.near).map(s=>s.side);
    return (p,add)=>{
      if(p.every(v=>offset+v[0]*ca+v[1]*sa>=0)||edges.some(f=>p.every(v=>f(v)<=0)))return add(p);
      // 每次剪下一块凸片，再处理余下区域。向内转弯的地砖不能整块扇形三角化。
      for(const f of edges){
        if(!p.some(v=>f(v)<0))continue;
        add(cropFloor(p,f));
        p=cropFloor(p,v=>-f(v));
        if(p.length<3)return;
      }
    };
  }
  function layFloor(m,r,z,outline,pal,joinGallery=false) {
    const [cx,cy]=r.c||ctr(r),wood=r.fm===M.plank,stone=r.fm===M.stone;
    const angle=(r.deg||0)*D2R+(wood?0:Math.PI/4);
    const c=Math.cos(angle),s=Math.sin(angle);
    const floor=outline.map(([x,y])=>[(x-cx)*c+(y-cy)*s,(y-cy)*c-(x-cx)*s]);
    const P=([x,y])=>[cx+c*x-s*y,cy+s*x+c*y,z];
    const range=(path,axis)=>path.reduce(([a,b],p)=>[Math.min(a,p[axis]),Math.max(b,p[axis])],[Infinity,-Infinity]);
    const cut=(p,i,a,b)=>cropFloor(cropFloor(p,v=>a-v[i]),v=>v[i]-b);
    const joint=joinGallery&&floorJoint(r,cx,cy,angle);
    const board=(patch,color,k,mt)=>{
      if(patch.length<3)return;
      const [a,...others]=patch.map(P),up=[0,0,1];
      for(let j=1;j<others.length;j++){
        const b=others[j-1],d=others[j];
        if(Math.abs((b[0]-a[0])*(d[1]-a[1])-(b[1]-a[1])*(d[0]-a[0]))<1e-9)continue;
        if(k===1)m.tri(a,b,d,color,mt);
        else m.triN(a,b,d,up,up,up,shade(color,k),color,color,mt);
      }
    };
    const paint=(patch,color,k=1,mt=M.flat)=>{
      if(patch.length<3)return;
      if(joint)joint(patch,p=>board(p,color,k,mt));
      else board(patch,color,k,mt);
    };
    const floorTone=r.id==='bath'?'#b2b6a6':r.id==='laundry'?'#adb3a3':r.fl;
    const color=pal[3]||floorTone, seam=shade(color,wood?.719:.756);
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
            if(inside){
              const loz=[pt(-sz,0),pt(0,-sz),pt(sz,0),pt(0,sz)];
              if(!joint||loz.every(p=>Math.hypot(p[0]-TC[0],p[1]-TC[1])>GAL[r.lv]+.02)){
                const save=m.sway;
                m.sway=.0001;
                m.quad(...loz,pal[1]?pal[2]:roomColor(r),M.flat);
                m.sway=save;
              }
            }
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
    const wood=pal[1]?pal[2]:tone,edge='#987359',shadeWood=shade(wood,.72);
    const face=(l,r,a,b,d,col,mat=M.flat)=>m.quad(p(l,a,d),p(r,a,d),p(r,b,d),p(l,b,d),col,mat);
    const spring=7.684,rise=1.952;
    face(-1,1,0,10,.018,HOME.dark,M.plank);
    for(const s of [-1,1]){
      face(s*.882,s,0,10,.09,HOME.wood,M.plank);
      face(s*.896,s*.925,.29,9.93,.112,shade(HOME.wood,1.203),M.plank);
      for(const h of [.21,7.42])face(s*.844,s,h,h+.274,.134,HOME.honey);
      m.quad(p(s,0,-.231),p(s,0,.1),p(s,10,.1),p(s,10,-.231),HOME.dark,M.plank);
    }
    // 有透光扇窗的上楣。上方窗棂按扇形辐射，玻璃内外都有实体框。
    const arc=(j,f,d)=>p(.885*f*Math.sin(j*Math.PI/12),spring+rise*f*Math.cos(j*Math.PI/12),d);
    for(let j=-6;j<6;j++){
      const band=(f,g,d,col,mt)=>m.quad(arc(j,f,d),arc(j+1,f,d),arc(j+1,g,d),arc(j,g,d),col,mt);
      m.tri(p(0,spring,.062),arc(j,.857,.062),arc(j+1,.857,.062),Math.abs(j+.5)<2?'#aec5bc':'#95aca6',M.glass);
      band(.847,1.052,.087,HOME.wood,M.plank);
      band(.87,.918,.101,HOME.honey,M.plank);
      if(j%2===0 && j!==-6){
        m.quad(arc(j-.126,.179,.107),arc(j+.126,.179,.107),arc(j+.066,.867,.107),arc(j-.066,.867,.107),HOME.dark,M.flat);
      }
    }
    face(-.885,.885,spring-.312,spring+.045,.129,HOME.honey,M.plank);
    face(-.88,.88,spring-.308,spring-.224,.147,HOME.wood,M.plank);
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
    m.quad(p(-1,.172,.182),p(1,.172,.182),p(1,.172,.303),p(-1,.172,.303),HOME.wood,M.plank);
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
  function linenTie(m,p,from,to,col) {
    // 窗沿上方束起，帘脚越过窗台后自然松落。布纹、法线和下摆沿同一组曲线。
    const origin=p(0,0,0),seed=origin[0]*14.387+origin[1]*8.617+origin[2]*.427;
    const tone=g3.hex(col),cream=g3.hex('#efe0ba'),shade=dye(tone,g3.hex('#242936'),.206);
    const tie=from+1.192+.229*H(seed,4),phase=H(seed,9)*.706-.381;
    const center=.886+.008*H(seed,6),left=center-.083,right=center+.083;
    const waist=t=>.420+.018*Math.sin(2*Math.PI*t+phase);
    const caul=(t)=>tie+.112*t-.139*Math.sin(Math.PI*t);
    // 每行依次为上缘高度、内外边、深度、折幅与悬挑量。
    const rows=[
      [from-.266,.664,.987,.478,.053,.117],[from-.175,.667,.986,.478,.053,.114],
      [from+.474,.736,.975,.456,.061,.059],[tie-.198,left-.014,right+.003,.425,.027,0],
      [tie+.053,left,right,.417,.017,0],[tie+.336,left-.046,right+.005,.423,.029,0],
      [tie+(to-tie)*.54,.659,.987,.435,.063,.082],[to-.051,.597,.985,.414,.048,0]
    ];
    const wave=t=>Math.PI*(t*4.43+.114*Math.sin(4.18*t+.975*phase))+phase;
    const N=11;
    const strip=rows.map(([y,a,b,depth,amp,slack],i)=>Array.from({length:N+1},(_,j)=>{
      const t=j/N,theta=wave(t)+(t-.716)*.237*Math.sin(i*.882);
      const crease=Math.sin(theta),edge=1-t;
      const h=y+slack*(.546*Math.cos(theta)-.477*Math.sin(Math.PI*t)+.197*t)+(i===4?caul(t)-tie:0);
      const d=i===4?waist(t):depth+amp*crease;
      const base=i===0?dye(tone,cream,.366):i===1?dye(tone,cream,.163):dye(shade,tone,.839+.16*edge);
      const c=base.map(v=>v*((i===3?.828:i===7?.847:.979)+.131*crease+.034*Math.sin(theta*2.19)));
      return {p:p(a+(b-a)*t,h,-d),c};
    }));
    const axis=(a,b)=>[b[0]-a[0],b[1]-a[1],(b[2]-a[2])*.408];
    const inward=axis(p(.8,0,0),p(.8,0,-1));
    for(let i=0;i<rows.length;i++)for(let j=0;j<=N;j++){
      const [x,y,z]=axis(strip[i][Math.max(0,j-1)].p,strip[i][Math.min(N,j+1)].p);
      const [a,b,c]=axis(strip[Math.max(0,i-1)][j].p,strip[Math.min(rows.length-1,i+1)][j].p);
      const u=y*c-z*b,v=z*a-x*c,h=x*b-y*a,k=u*inward[0]+v*inward[1]<0?-1:1;
      strip[i][j].n=point3(k*u,k*v,k*h);
    }
    const cloth=(a,b,c)=>m.triN(a.p,b.p,c.p,a.n,b.n,c.n,a.c,b.c,c.c,M.cloth);
    for(let i=0;i+1<strip.length;i++)for(let j=0;j<N;j++){
      const a=strip[i][j],b=strip[i][j+1],c=strip[i+1][j+1],d=strip[i+1][j];
      cloth(a,b,c);cloth(a,c,d);
    }
    // 束带沿帘腰向窗钩上提。系带的压边和长短尾从同一结点落下。
    const sash=dye(tone,cream,.706),rim=dye(tone,cream,.292);
    const band=(t,y,d=0)=>p(left-.016+.198*t,caul(t)+y,-.469-.021*Math.sin(Math.PI*t)-d);
    for(let i=0;i<6;i++){
      const a=i/6,b=(i+1)/6;
      m.quad(band(a,-.068),band(b,-.068),band(b,.148),band(a,.148),sash,M.cloth);
      m.quad(band(a,-.048,.003),band(b,-.048,.003),band(b,-.025,.003),band(a,-.025,.003),rim,M.cloth);
    }
    for(const j of [0,1]){
      const a=left-.016+.198*j,k=j?1:-1,y=caul(j);
      const side=h=>p(a+k*.009,y+h,-.389);
      const back=h=>p(a-k*.054,y+h,-.361);
      m.quad(band(j,-.068),side(-.068),side(.148),band(j,.148),dye(sash,tone,.27),M.cloth);
      m.quad(side(-.068),back(-.068),back(.148),side(.148),dye(sash,tone,.48),M.cloth);
    }
    const t=.347+.164*H(seed,3),knot=band(t,.023,.015);
    for(const j of [-1,1]){
      const len=.326+.279*H(seed+3,j);
      const tail=(s,w)=>p(left-.016+.198*t+s*j*(j>0?.055:.085)+.012*Math.sin(5.4*s)+w*(1+.197*s),
        caul(t)+.038-len*s+w*j*.967,-.505-.056*s-.029*Math.sin(s*3.44+j*.392)-w*1.43);
      for(let i=0;i<3;i++){
        const a=i/3,b=(i+1)/3;
        m.quad(tail(a,-.012),tail(b,-.012),tail(b,.012),tail(a,.012),i===2?dye(sash,tone,.136):sash,M.cloth);
      }
    }
    m.ball(...knot,.033,.086,dye(sash,cream,.17),M.cloth,3,5);
    // 帘头包在木杆下，杆端与窗框的托木彼此咬合。
    const cap=p(.569,to-.044,-.419),seat=p(.967,to-.042,-.419);
    m.stem(cap,seat,.064,.064,HOME.wood,M.plank,7);
    m.ball(...cap,.079,.153,HOME.dark,M.plank,3,6);
    m.stem(p(.967,to-.042,-.232),seat,.044,.059,HOME.dark,M.plank,5);
  }
  // 每扇窗仍用原来的拾取编号。上方的遮阳帘、窗纱和铅条都依局部坐标收边，不压住中央视野。
  function nookWindow(m,r,p,from,to,pal,panel,sideWindow,face){
    const high=r.use==='read'||r.use==='drink',work=r.use==='rummage';
    const tint=pal[1]?pal[2]:r.id==='hut7'?'#8a5d42':r.id==='hut8'?'#556d80':
      r.id==='hut5'?'#856340':r.id==='hut10'?'#7d625b':panel;
    const cord=pal[1]?pal[4]:HOME.honey,hem='#e1c193';
    const band=(a,b,y,Y,depth,c,mt)=>m.quad(p(a,y,depth),p(b,y,depth),p(b,Y,depth),p(a,Y,depth),c,mt);
    const glass=(t,y,d)=>p(t*.705,y,d);
    if(work){
      const reed=r.id==='hut11'?'#b68b5b':r.id==='hut5'?'#7e684d':'#9f7c55';
      const bottom=to-(sideWindow?1.565:.823);
      band(0,.911,bottom,to,-.359,reed,M.plank);
      for(let y=bottom;y<to-.051;y+=.192)band(0,.911,y,y+.057,-.373,shade(reed,.67),M.plank);
      band(.712,.752,bottom-.24,to+.037,-.395,tint,M.cloth);
      band(0,.936,bottom-.105,bottom+.033,-.389,HOME.dark,M.plank);
      leafClasp(m,p,.737,bottom-.174,.067,.19,-.442,0,cord);
      for(let i=0;i<2;i++)band(.789+i*.111,.825+i*.111,from,to-.427,-.351,HOME.wood,M.plank);
      return;
    }
    if(!sideWindow||face===1||high)linenTie(m,p,from,to,tint);
    if(high||!sideWindow){
      const k=high?.751:.543,sz=r.use==='drink'?.461:.28;
      const edge=(t,h,d=0)=>p(t,to+h-k*(.308+.677*Math.sin(t*2.904))-
        .068*Math.sin(t*11),-.438-.036*Math.cos(t*17)+d);
      for(let j=0;j<8;j++){
        const t=j/8,T=(j+1)/8;
        m.quad(p(t,to+.026,-.43),p(T,to+.026,-.43),edge(T,.032),edge(t,.032),shade(tint,1+.103*Math.sin(j*2.211)),M.cloth);
        m.quad(edge(t,.091,-.018),edge(T,.091,-.018),edge(T,.023,-.018),edge(t,.023,-.018),hem,M.cloth);
      }
      const a=edge(.515,.014),b=edge(.515,-sz);
      m.stem(a,b,.015,.015,cord,M.cloth,4);
      m.cyl(b[0],b[1],b[2]-.172,b[2],.062,.026,hem,M.cloth,6);
    }
    if(r.use==='sit'&&!sideWindow){
      const D=.019;
      for(let j=0;j<7;j++){
        const side=(t,f)=>glass(t,from+2.817+1.311*Math.sqrt(Math.max(0,1-t*t))+f,-.102);
        m.quad(side(j/7,-D),side((j+1)/7,-D),side((j+1)/7,D),side(j/7,D),cord,M.metal);
      }
    }
  }
  function nookJoinery(m,r,a,b,c,d,z,h,panel){
    const color=r.use==='rummage'?HOME.wood:panel;
    const inlay='#be945d',thin='#97684b';
    for(const v of [b,d]){
      const sg=v===b?1:-1,at=v+sg*.282;
      for(const x of [a+.283,c-.29]){
        const y=v+sg*.315;
        m.box(x-.071,y-.075,z+.319,x+.071,y+.075,z+h-.144,HOME.dark,M.plank);
        for(const t of [z+2.859,z+8.818]){
          m.cyl(x,y,t,t+.15,.109,.122,thin,M.plank,6);
          m.cyl(x,y,t+.041,t+.081,.123,.123,HOME.copper,M.metal,6);
        }
      }
      const beamAt=(x,y,H)=>[x,y,z+h-H];
      beam(m,beamAt(c-.287,at,1.408),beamAt(c-.287,at+sg*.644,.536),.072,.136,HOME.wood);
      beam(m,beamAt(c-.287,at,1.408),beamAt(c-.942,at,.536),.072,.136,HOME.wood);
    }
    for(const [lo,hi,point] of [[a+.365,c-.301,(x,h,k)=>[x,b+k,z+h]],
      [a+.365,c-.301,(x,h,k)=>[x,d-k,z+h]],[b+.321,d-.321,(x,h,k)=>[c-k,x,z+h]]]){
      const q=(x,y,X,Y,depth,c,mt)=>m.quad(point(x,y,depth),point(X,y,depth),point(X,Y,depth),point(x,Y,depth),c,mt);
      q(lo,.423,hi,3.206,.271,shade(color,.806),M.plank);
      const count=Math.max(2,Math.round((hi-lo)/1.322)),w=(hi-lo)/count;
      for(let i=0;i<count;i++){
        const start=lo+i*w;
        q(start+.057,.789,start+w-.057,2.862,.278,shade(color,.938+.059*H(i,r.lv)),M.plank);
        q(start+.107,2.726,start+w-.107,2.792,.284,inlay,M.flat);
        q(start,.427,start+.049,3.206,.292,HOME.wood,M.plank);
      }
      q(lo,h-.916,hi,h-.497,.283,color,M.plank);
      q(lo,h-.958,hi,h-.907,.291,HOME.honey,M.plank);
    }
  }
  // 地面的一圈砖托和楼上的灰墙不是同龄。潮气沿石灰层下缘向上，檐下留小面积旧补。
  function wornPanel(m,r,i,p,windowSide){
    if(!PP.LIME||r.om!==M.plaster||r.lv===0||r.noShell)return false;
    const n=RSEG(r),ang=(i+.5)*Math.PI*2/n,front=r.id==='hall'&&Math.sin(ang)>.717;
    const side=windowSide||0,seed=r.c[0]*7.223+r.c[1]*.513+27*i+r.lv*95;
    const wet=.156+.285*(1-Math.cos(ang+.218))+(r.lv===1?.192:.028);
    const k=H(seed,14),doorway=front&&(i===5||i===10);
    const age=doorway||(front?i===3:(k<.053+wet*(r.lv===1?.158:.066)&&!(i%4===0&&!side)));
    const x=.313+H(seed,392)*.381;
    const opt={seed,color:r.out,raised:r.lv>1,shade:wet,wet,underSill:!!side,lo:1.362,hi:3.52,
      at:doorway?.46:x,up:doorway?.398:.169+H(seed,9)*.52,w:doorway?.935:.337+.53*H(seed,28),
      h:doorway?.61:.185+.462*H(seed,129),ash:r.id==='laundry'||r.id==='library'||H(i,58)>.71,
      small:!doorway};
    // 先切掉整个受损格。剖面、室内和真实的窗洞自有各自的厚度。
    const split=age&&PP.LIME.paint(m,p,0,1,1.29,3.53,opt);
    if(k>.61||side||front)PP.LIME.stain(m,p,opt);
    return split;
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
      const broken=s>0&&!detail&&wornPanel(m,r,Math.round(a*RSEG(r)/(2*Math.PI)),(x,y,w)=>point(x,y,d+w),side);
      if(broken){band(0,1,0,1.29,d,c,mt);band(0,1,3.53,bottom,d,c,mt);}
      else band(0,1,0,bottom,d,c,mt);
      band(span,1,bottom,h,d,c,mt);
      band(span-.005,span+.102,bottom,spring,d+s*.035,HOME.dark,M.plank);
      band(span-.008,span+.012,bottom,spring,d+s*.048,'#896044',M.flat);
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
        m.quad(p(t,0,.302),p(t1,0,.302),p(t1,.024,.302),p(t,.024,.302),'#90684f',M.flat);
      }
      reveal(x,y,X,Y,.287,HOME.wood);
      m.tri(point(0,spring,0),point(x,y,0),point(X,Y,0),C.GLASS,M.glass);
    }
    const to=point(.51,spring+rise*.77,.062);
    m.stem(point(0,spring,.062),to,.033,.026,'#654537',M.flat,5);
    if(['living','bedroom','dining','library','attic','hall'].includes(r.id)){
      const fabric=pal[1]?pal[2]:roomColor(r);
      linenTie(m,point,bottom,spring+rise*.82,fabric);
    }
  }
  // 门厅南门单独收口。门侧沿真实圆墙半径，双层弧面、拱腹和梁腋构成有厚度的拱。
  function briar(m,foot,turn,size,down,bend,shade,steps=2,rootWind=0){
    // 让同一份叶轴在颜色、前置深度和拾取里裁边。叶柄共用母枝的风权，变化留在叶梢。
    const k=foot[0]*31.8+foot[1]*17.4+foot[2]*1.77+turn*3.37+bend*9;
    const base=dye(shade,g3.hex('#283e35'),.414);
    const tip=dye(shade,g3.hex('#687758'),.234+.124*H(k,14));
    const width=size*(.343+.055*H(k,5));
    const first=m.w.length;
    PP.BOTANY.leaf(m,foot,turn+.58*bend,size,down-size*.327,size*(1.59+.319*H(k,3)),width,
      base,tip,k,3,steps,rootWind?2:3);
    if(rootWind)for(let i=first;i<m.w.length;i++)m.w[i]+=rootWind*262144;
  }
  // 花从同一根托萼向外开。正面对人时也能看到卷边和深一些的花喉。
  function florets(m,p,angle,scale,tone,seed,tilt=0){
    const col=g3.hex(tone),shadow=dye(col,g3.hex('#985549'),.48),light=dye(col,g3.hex('#f8e6cf'),.172);
    const c=Math.cos(angle),s=Math.sin(angle),C=Math.cos(tilt),S=Math.sin(tilt);
    const pt=(x,y,w)=>{
      const along=C*w-S*y,rise=C*y+S*w;
      return [p[0]+scale*(along*c-x*s),p[1]+scale*(along*s+x*c),p[2]+scale*2.45*rise];
    };
    const core=pt(0,0,0),heart=pt(0,.042,.336),gold=g3.hex('#da9b49');
    const n=point3(C*c,C*s,.417+.983*S);
    const centre=i=>pt(.247*Math.cos((i-.5)*1.256637+seed),.247*Math.sin((i-.5)*1.256637+seed),.128);
    for(let i=0;i<5;i++){
      const a=i*1.256637+seed,k=.837+.218*H(seed,i);
      const lift=.132+.178*H(seed,i+153),turn=.092*(H(seed,31+i)-.5);
      const P=(r,t,d)=>pt(k*r*Math.cos(a+t+turn),k*r*Math.sin(a+t+turn),d);
      // 一侧先卷、相邻花瓣错开，花口浅浅一凹，花心贴共同的托萼。
      const l=P(.516,-.681,.113),u=P(.909,-.432,lift+.055),v=P(.958,-.117,lift-.051);
      const t=P(1.014,.211,lift+.029),w=P(.872,.501,lift+.106),r=P(.521,.716,.13);
      const edge=b=>point3(C*c-.423*s*Math.cos(b),C*s+.423*c*Math.cos(b),.379+.861*S+.605*Math.sin(b));
      const L=edge(a-.76),N=edge(a),R=edge(a+.68);
      m.triN(core,l,u,n,L,L,shadow,col,light,M.flat);
      m.triN(core,u,v,n,L,N,shadow,light,col,M.flat);
      m.triN(core,v,t,n,N,N,shadow,col,light,M.flat);
      m.triN(core,t,w,n,N,R,shadow,light,col,M.flat);
      m.triN(core,w,r,n,R,R,shadow,col,light,M.flat);
      // 花药向上鼓，花盘背面与花瓣共点，侧看不会漏一道天光。
      const A=centre(i),B=centre((i+1)%5);
      m.triN(heart,A,B,n,N,N,'#f1ce75',gold,gold,M.flat);
      m.triN(core,B,A,n,N,N,'#b3774a',gold,gold,M.flat);
    }
  }
  function doorwayRose(m,p,o){
    const sw=m.sway;
    const greens=(o.season==='autumn'?['#965645','#b68043','#8a8149']:['#3d6150','#588053','#829459']).map(g3.hex);
    const bloom=['#c97e73','#e2b2a0','#dc9a93','#edd6c8'];
    const wintry=o.snow||o.season==='winter';
    for(const sign of [-1,1]){
      const Q=(x,y,d)=>p(sign*x,y,d);
      // 主斜材落在拱脚上，翼尖嵌在屋檐底，前后两层塞实榫眼。
      const over=[[1.47,8.536],[2.831,10.712],[3.17,10.694],[1.68,8.389]];
      const plate=(i,d)=>Q(over[i][0],over[i][1],d);
      m.quad(...over.map((_,i)=>plate(i,.438)),'#6e4d37',M.plank);
      for(let i=0;i<4;i++){
        const j=(i+1)%4;
        m.quad(plate(i,.438),plate(i,.195),plate(j,.195),plate(j,.438),i%2?'#4d392c':'#856647',M.plank);
      }
      for(const x of [1.78,2.697]) {
        const y=8.492+1.495*(x-1.576);
        m.stem(Q(x,y,.421),Q(x,y,.464),.052,.046,'#483530',M.metal,7);
      }
      m.sway=0;
      const pts=[];
      const start=sign>0?3.267:3.512,stop=sign>0?1.426:.589;
      for(let i=0;i<=14;i++){
        const t=i/14,h=10.651-.723*Math.sin((1-t)*Math.PI*.97);
        pts.push(Q(start-(start-stop)*t,h+.282*Math.sin(t*8+sign*1.99),.501+.108*Math.sin(5*t)));
      }
      for(let j=0;j<3;j++){
        const count=j===0?14:j===1?10:6;
        const start=j===1?2:6;
        const trail=j===0?pts:[pts[start]];
        if(j)for(let k=1;k<=count;k++){
          const t=k/count,x=(j===1?2.874:2.267)+.163*Math.cos(t*7)+.127*t;
          const d=.436+.076*Math.sin(t*8);
          trail.push(Q(x,trail[0][2]-t*(j===1?(sign>0?2.497:4.37):1.869),d));
        }
        for(let k=1;k<trail.length;k++){
          const a=trail[k-1],b=trail[k];
          if(ivyBlocked(...b,.132,'hall'))break;
          m.stem(a,b,.034,.026,'#715d38',M.leaf,4);
          const seed=sign*39+j*73+k*16;
          for(const side of [-1,1]){
            const l=.168+.221*H(seed,side),angle=1.581+side*(.54+H(seed,side+7)*1.36);
            const tint=greens[(k+j+side+1)%3];
            if(wintry&&k%4!==0)continue;
            const h=.693*(H(seed,side+8)-.668);
            briar(m,b,angle,l,h,side*.109,wintry?dye(tint,g3.hex('#cbd2d7'),.423):tint);
          }
          const pick=H(seed,271);
          // 初花跟着枝条朝向开，靠下的小枝更垂。秋冬留几颗果和干萼，不在雪天再开一墙夏花。
          if(k===1||pick<(wintry?.815:o.season==='autumn'?.593:.504))continue;
          const angle=1.57-.31*sign+.998*(H(seed,709)-.5),tilt=.896*(H(seed,183)-.43);
          const length=.163+.117*H(seed,16);
          const bud=[b[0]+length*Math.cos(angle),b[1]+length*Math.sin(angle),b[2]-.067+.39*tilt];
          m.stem(b,bud,.021,.013,greens[1],M.leaf,4);
          if(wintry||o.season==='autumn'){
            const hip=wintry?'#945345':pick>.833?'#ae4932':'#c47542';
            const q=(i,y,r)=>[bud[0]+Math.cos(i*1.256637)*r,bud[1]+Math.sin(i*1.256637)*r,bud[2]-y];
            const foot=q(0,.314,0),eye=q(0,.411,0);
            for(let i=0;i<5;i++){
              const a=q(i,.106,.062),c=q(i+1,.106,.062),d=q(i,.24,.051),e=q(i+1,.24,.051);
              m.tri(bud,a,c,hip,M.flat);m.quad(a,c,e,d,i===1?shade(hip,1.078):hip,M.flat);
              m.tri(d,e,foot,shade(hip,.847),M.flat);
              if(!(i%2))m.tri(foot,q(i,.295,.023),eye,'#594437',M.flat);
            }
          }else florets(m,bud,angle,.11+.062*H(seed,72),bloom[(k+j)%bloom.length],seed,tilt);
        }
      }
    }
    m.sway=sw;
  }
  function frontPortal(m,cut,o) {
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
      // 护脚是旧铸铁。受力处露出两枚木楔和浅色磨边，门洞内侧仍按原弦长留空。
      post(x,x+s*.48,.826,1.003,.561,'#504d46',M.metal);
      post(x,x+s*.465,spring-.33,spring+.015,.548,'#745742');
      post(x+s*.017,x+s*.448,spring-.399,spring-.31,.566,'#503e33');
      plane(x+s*.057,x+s*.078,1.054,spring-.449,.501,'#9b7659',M.plank);
      for(const [y,offset] of [[7.831,.159],[7.561,.282],[1.51,.198]]){
        const t=x+s*offset;
        const plug=(i,d,r)=>p(t+r*Math.cos(i*Math.PI/3),y+r*2.45*Math.sin(i*Math.PI/3),d);
        const tip=p(t,y,.529);
        for(let i=0;i<6;i++){
          const A=plug(i,.52,.034),B=plug(i+1,.52,.034);
          m.quad(plug(i,.492,.042),plug(i+1,.492,.042),B,A,'#46362c',M.plank);
          m.tri(A,B,tip,i>2?'#725341':'#916d51',M.flat);
        }
      }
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
      rib(0,.42,.488,HOME.dark,M.plank);rib(.036,.078,.541,'#997456',M.plank);
      rib(.109,.331,.525,i%5===0?'#6c5040':'#865742',M.plank);
      if(i%5===2){
        const a=(t+T)*.5,b=.069;
        m.quad(A(a-b,.22,.538),A(a,.124,.541),A(a+b,.22,.538),A(a,.288,.541),'#674f3f',M.plank);
      }
      rib(.333,.369,.548,'#503d32',M.plank);
      rib(0,.208,-.307,HOME.wood,M.plank);rib(.028,.066,-.335,'#977052',M.plank);
      m.quad(A(t,.42,.485),A(T,.42,.485),A(T,.42,.164),A(t,.42,.164),HOME.dark,M.plank);
    }
    for (const s of [-1,1])leafClasp(m,p,.241*s,10.525,.116,.208,.559,s*.139,'#5f6760');
    leafClasp(m,p,0,10.53,.148,.438,.574,0,'#978163');
    doorwayRose(m,p,o);
    if(!o.focus&&showLv(cut,2))gatehouseVault(m,o);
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
  // 水房的彩釉只铺到容易溅湿的腰线，向上过渡到石灰墙。按真实弦墙拼花，避开门窗与开关。
  function washTiles(m,wall,pal,r,i){
    const {cells,n}=wallProfile(r);
    const a=cells[(i+n-1)%n].door?.215:.022,b=cells[(i+1)%n].door?.203:.019;
    const p=(u,y,d)=>wall(a+(1-a-b)*u,y,d*.516);
    const tint=pal[1]?pal[2]:roomColor(r),linen=pal[1]||'#e1d5bc';
    const band=(a,b,y,Y,d,c,mt=M.flat)=>m.quad(p(a,y,d),p(b,y,d),p(b,Y,d),p(a,Y,d),c,mt);
    const glaze=r.id==='kitchen'?'#78947d':'#75a195',chalk=pal[1]?shade(linen,.861):'#b7c3ae';
    const L=r.id==='kitchen'?4.261:3.467;
    band(0,1,L,7.593,.017,chalk);
    for(const t of [L+.062,L+.226,7.26,7.509])band(0,1,t,t+.062,.039,t>7.49?HOME.honey:tint);
    for(let k=0;k<3;k++){
      const a=L+.349+k*(6.96-L)/3,b=a+(6.96-L)/3-.049;
      const seam=k%2?.478:.991;
      band(.006,seam,a,b,.027,shade(linen,.967+.039*H(i,k)));
      if(k%2)band(.488,.993,a,b,.027,shade(linen,.977+.035*H(k,i)));
    }
    const neck=(u,z,v,y,w,c)=>{
      const x=.006*w;
      m.quad(p(u-x,z,.047),p(u+x,z,.047),p(v+x,y,.047),p(v-x,y,.047),c,M.flat);
    };
    for(let j=0;j<5;j++){
      const t=j/5,T=(j+1)/5;
      const base=(x,y)=>p(x,7.113+.091*Math.sin(x*6.283)+y,.037);
      m.quad(base(t,0),base(T,0),base(T,.062),base(t,.062),shade(tint,1.052),M.flat);
    }
    // 隔跨的一枝香草沿水线生长。叶子是两片弯曲的平涂，颜色随灰泥和玩家选的饰面变化。
    if(i%3===0&&r.id!=='kitchen')return;
    const q=(x,y,d=.044)=>p(x,L+y*(6.872-L),d);
    const base=.535+.115*Math.cos(i*.851);
    for(let k=0;k<5;k++){
      const dir=k%2===0?-1:1,t=.179+k*.127;
      const at=y=>base+.097*Math.sin(i+y*3.027);
      const point=(dx,dy)=>q(at(t)+dx*dir,t+dy,.051);
      const w=.166+.076*H(i,k);
      m.quad(point(0,0),point(w*.47,.021),point(w,.14),point(w*.529,.144),k%2?glaze:tint,M.flat);

      neck(at(t),L+t*(6.872-L),at(t+.127),L+(t+.127)*(6.872-L),2.7,tint);
    }
    const x=base+.097*Math.sin(i+2.467);
    for(let k=0;k<5;k++){
      const a=k*1.257,tip=(d,f)=>q(x+d*Math.cos(a+f),.822+d*1.166*Math.sin(a+f),.06);
      m.quad(q(x,.822,.061),tip(.061,-.649),tip(.108,0),tip(.061,.61),i%2?HOME.clay:HOME.copper,M.flat);
    }
  }
  // 一块弦墙上的装饰均从内表面量起。画幅和瓷砖都留在墙厚里，不伸到玩家摆家具的区域。
  function panelArt(m,r,i,step,z,h,pal){
    const [x,y,R]=r.c,rad=R-WT/2;
    const a=i*step,b=a+step;
    const p=(t,H,d)=>[x+(rad-d)*(Math.cos(a)*(1-t)+Math.cos(b)*t),
      y+(rad-d)*(Math.sin(a)*(1-t)+Math.sin(b)*t),z+H];
    const face=(a,b,y,Y,d,col,mt=M.flat)=>m.quad(p(a,y,d),p(b,y,d),p(b,Y,d),p(a,Y,d),col,mt);
    if(r.id==='bath'||r.id==='laundry'||(r.id==='kitchen'&&i===5)){
      washTiles(m,p,pal,r,i);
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
  // 日照相邻屋落在同一色带。靠水的石灰偏冷，起居和灶台一侧有稻草与陶土的暖色。
  const lime={
    hall:'#d6c198',kitchen:'#c29368',dining:'#d6ae86',laundry:'#a0b5a6',
    workshop:'#b5a285',living:'#adae86',bedroom:'#d4a082',bath:'#8eafa7',
    library:'#b99165',cockpit:'#9da99a',attic:'#b9976f'
  };
  // 沿真实弦墙落墨。横向参数使用墙格内比例，竖向参数为离地高度。
  function sillFrame(m,p,h,i,solid,seed,upper,damp) {
    const rim=(a,b,c,d,width,depth,wood)=>{
      const outer=depth+.028;
      const A=p(a,b,depth),B=p(c,d,depth),C=p(c,d+width,depth),D=p(a,b+width,depth);
      const G=p(a,b,outer),H=p(c,d,outer),I=p(c,d+width,outer),J=p(a,b+width,outer);
      m.quad(G,H,I,J,wood,M.plank);
      m.quad(A,B,H,G,shade(wood,.64),M.plank);
      m.quad(C,D,J,I,shade(wood,1.218),M.plank);
    };
    const timber=upper?'#55463e':'#6c5244';
    const noise=H(seed,i+4);
    const ash=damp?'#78827c':'#9f9d90';
    // 斑驳的石脚。邻块错缝，打散正下方贯穿整圈的直线。
    const cut=.29+.42*noise;
    for(const [a,b,y] of [[.004,.995,.067],[.004,cut-.009,.604],[cut+.009,.996,.604]]){
      const k=H(seed+i,a+y),c=shade(ash,.93+.142*k);
      const t=y+.465+.038*k;
      m.quad(p(a,y,.061),p(b,y,.061),p(b,t,.061),p(a,t-.018,.061),c,M.stone);
      if(k>.646)m.tri(p(a,t-.1,.066),p(a+.086,t-.029,.066),p(a,t-.019,.066),shade(c,1.16),M.flat);
    }
    if(solid){
      if((i+seed)%3!==0){
        // 胸墙承重斜榫只落在实墙，拱窗与门洞前不竖交叉木。
        const left=(i+seed)%2===0;
        // 斜木攀在窗台枋和窗楣枋之间。两端必须咬住横枋，避免在粉墙上无处着力。
        const low=3.561;
        const top=h>12.45?10.687:h-.641;
        rim(0,left?low:top,1,left?top:low,.399,.067,timber);
      }
    }
    if(h>12.45){
      // 高屋檐多一层半木构，木筋稳稳压住窗洞上方。
      const stagger=(i+seed)%2===0;
      rim(0,10.847,1,10.847,.294,.046,timber);
      if(i%4<2)rim(0,stagger?11.08:h-.833,1,stagger?h-.833:11.08,.416,.052,timber);
      if(i%2===0)m.quad(p(0,11.028,.074),p(.188,11.028,.074),p(.188,h-.368,.074),p(0,h-.368,.074),timber,M.plank);
    }
  }
  function wallWashes(m,p,h,coating,mt,inside) {
    // 还未上色时先分明暗。近墙的勒脚、木筋下方藏灰，避免室内白墙和梁口直接硬切。
    const c=g3.hex(coating),n0=p(0,0),n1=p(1,0),d=inside?-1:1;
    const N=point3((n1[1]-n0[1])*d,(n0[0]-n1[0])*d,0);
    const shade0=dye(c,g3.hex(inside?'#66504b':'#635955'),.219),shade1=dye(c,g3.hex('#786953'),.158);
    const cuts=inside?[[0,shade0],[3.31,shade1],[4.24,c],[h-1.57,c],[h,shade0]]:
      [[0,shade0],[2.65,c],[h-2.05,c],[h,shade0]];
    for(let i=1;i<cuts.length;i++){
      const [y,lo]=cuts[i-1],[Y,hi]=cuts[i],a=p(0,y),b=p(1,y),e=p(1,Y),f=p(0,Y);
      m.triN(a,b,e,N,N,N,lo,lo,hi,mt);m.triN(a,e,f,N,N,N,lo,hi,hi,mt);
    }
  }
  // 不改变屋内净高。木肋从柱头抬起，在灯座下收成一只花心。厨房、工坊的灰白板与卧室暖杉木分开。
  // 一幅护墙在同一条弦上做板心、倒角、压腰与踢脚。转角按半径收拢，
  // 不再往圆壁前方单挂一块有空隙的亮饰片。
  function oakLining(m,r,i,a,b,z,h,ri,pal,post){
    const [cx,cy]=r.c,ax=Math.cos(a),ay=Math.sin(a),bx=Math.cos(b),by=Math.sin(b);
    const P=(u,y,d)=>[cx+(ri-d)*(ax+u*(bx-ax)),cy+(ri-d)*(ay+u*(by-ay)),z+y];
    const seed=r.id.length+r.lv*5+i;
    const stained=pal[1]!=null;
    const bath=r.id==='bath'||r.id==='laundry';
    const face=shade(stained?pal[2]:bath?'#807669':r.id==='library'?'#865e4b':'#966b50',.932+.112*H(i,seed));
    const dark=shade(face,.66),edge=shade(face,1.147),base=shade(face,.843);
    const rail=(u,v,d,D,c,mat=M.flat)=>m.quad(P(0,u,d),P(1,u,d),P(1,v,D),P(0,v,D),c,mat);
    const top=Math.min(3.147,h-.658),left=.081+.022*H(seed,5),right=.93-.029*H(11,seed);
    // 按实际板宽沿竖向铺纹理，颜色随每块木料与房间油漆变化。
    const plank=(u,v,x,y,d,c)=>{
      const code=192.2+2*(seed%23),s=m.w.length;
      m.quad(P(u,x,d),P(v,x,d),P(v,y,d),P(u,y,d),c,M.plank);
      for(let j=0;j<6;j++)m.w[s+j]=-code-(j===1||j===2||j===4?.989:.011);
    };
    plank(0,1,0,top,.023,dark);
    rail(0,.298,.095,.095,base,M.plank);
    rail(.298,.414,.095,.029,edge);
    const low=.456,high=top-.206;
    const bevel=(x,y,X,Y,c)=>m.quad(P(x,y,.029),P(X,Y,.029),P(.5+(X-.5)*.922,Y+(Y===low?.074:-.074),.066),
      P(.5+(x-.5)*.922,y+(y===low?.074:-.074),.066),c);
    bevel(left,low,right,low,base);
    bevel(right,low,right,high,shade(face,.868));
    bevel(right,high,left,high,edge);
    bevel(left,high,left,low,shade(face,.948));
    plank(.5+(left-.5)*.922,.5+(right-.5)*.922,low+.074,high-.074,.066,face);
    rail(top-.137,top+.086,.029,.116,base);
    rail(top+.086,top+.262,.116,.116,face,M.plank);
    rail(top+.262,top+.329,.116,0,edge);
    if(i%5===seed%3){
      const x=.23+.36*H(2,seed);
      for(let j=0;j<3;j++){
        const u=x+.074*j,d=.119;
        m.tri(P(u,top+.23,d),P(u+.049,top+.217,d),P(u+.084,top+.241,d),shade(face,1.208),M.flat);
      }
    }
    if(post){
      // 靠着转角的立柱随弧面转，不把方柱侧角戳进室内。
      const row=(w,d,q)=>[cx+(ri-d)*ax-w*ay,cy+(ri-d)*ay+w*ax,z+q];
      const section=[[-.109,-.012],[-.109,.141],[-.082,.177],[.082,.177],[.109,.141],[.109,-.012]];
      for(let j=1;j<section.length;j++){
        const a=section[j-1],b=section[j];
        m.quad(row(...a,0),row(...b,0),row(...b,h),row(...a,h),j===3?'#684636':j%2?HOME.dark:'#83563f',M.plank);
      }
    }
    rail(h-.575,h,.047,.046,HOME.dark,M.plank);
  }
  function ribbedCeiling(m,r,z,h,n,pal){
    const [cx,cy,R]=r.c,top=z+h-.073,a0=r.deg*D2R;
    const work=['shed','store','workshop','kitchen'].includes(r.id),wet=r.id==='bath'||r.id==='laundry';
    const roof=wet?'#d7d9c9':work?'#c4b79f':r.id==='bedroom'?'#ddc9b6':'#d6c9b1';
    const oak=work?'#5c4034':wet?'#70554a':'#694836';
    const P=(a,t,y)=>[cx+t*Math.cos(a),cy+t*Math.sin(a),top-y];
    const spoke=work?6:8,shadow=g3.hex('#574941'),lower=pal[1]?shade(pal[2],.774):'#754e39';
    // 室内用浅石灰灰泥填梁间。檐下回边压进墙顶，不在顶板下悬一圈彩带。
    const inner=g3.hex(roof),outer=dye(inner,shadow,.386),N=[0,0,-1];
    for(let i=0;i<n;i++){
      const a=i*2*Math.PI/n,b=(i+1)*2*Math.PI/n;
      m.triN(P(a,0,0),P(b,R,0),P(a,R,0),N,N,N,inner,outer,outer,M.plaster);
      const rim=(t,y,T,Y,c,mt=M.plank)=>m.quad(P(a,t,y),P(a,T,Y),P(b,T,Y),P(b,t,y),c,mt);
      rim(R-.216,1.108,R-.347,.849,lower);
      rim(R-.347,.849,R-.471,.545,HOME.dark,M.flat);
      rim(R-.471,.545,R-.494,.484,'#9a7155',M.flat);
      rim(R-.494,.484,R-.495,-.013,oak);
    }
    for(let i=0;i<spoke;i++){
      const a=i*Math.PI*2/spoke+a0,c=Math.cos(a),s=Math.sin(a);
      const p=(t,y,d)=>[cx+t*c-d*s,cy+t*s+d*c,top-y];
      const timber=shade(oak,.923+.135*H(r.lv,i)),end=R-.217;
      // 两道刨棱顺着梁走。只沿自然磨损的边角提亮，主梁底面连续。
      const beamSection=[[-.123,-.042],[-.123,.41],[-.087,.497],[.084,.497],[.123,.417],[.123,-.042]];
      for(let j=1;j<beamSection.length;j++){
        const [d,y]=beamSection[j-1],[D,Y]=beamSection[j],k=m.w.length;
        const col=j===3?timber:j%2?shade(timber,.817):shade(timber,1.123);
        m.quad(p(.303,y,d),p(end,y,d),p(end,Y,D),p(.303,Y,D),col,M.plank);
        const code=64.2+2*((i*3+j)%32+(Math.abs(s)>Math.abs(c)?32:0)),start=j===3?.04:.12;
        const span=j%2?1-start*2:.172;
        for(let l=0;l<6;l++)m.w[k+l]=-code-start-(l===2||l>=4?span:0);
      }
      // 弧撑的两头分别压入墙枋和梁腹。工作间的撑臂更短，让出檐下储物位置。
      const elbow=(j,d,u)=>{
        const k=j/5;
        return p(end-(work?1.21:1.668)*k*k,.459+1.867*(1-k)*(1-k)+u,d);
      };
      for(let j=0;j<5;j++){
        for(const s of [-1,1]){
          m.quad(elbow(j,.093*s,0),elbow(j+1,.093*s,0),elbow(j+1,.093*s,-.381),elbow(j,.093*s,-.381),timber,M.plank);
        }
        m.quad(elbow(j,-.093,0),elbow(j+1,-.093,0),elbow(j+1,.093,0),elbow(j,.093,0),HOME.wood,M.plank);
        if(j<3)m.quad(elbow(j,.093,-.381),elbow(j+1,.093,-.381),elbow(j+1,-.093,-.381),elbow(j,-.093,-.381),HOME.dark,M.flat);
      }
      // 榫孔旁露出木销端面。每跨长度由相邻两梁的真正方向求出。
      const d=R*(work?.549:.494),Q=(f,v)=>P(a+f*2*Math.PI/spoke,d,v);
      const A=Q(0,.166),B=Q(1,.166);
      beam(m,A,B,.064,.177,shade(timber,1.081));
      for(const k of [d-.127,d+.127]){
        const u=(x,y)=>p(k+x,.502,y);
        m.quad(u(-.026,-.035),u(.028,-.035),u(.028,.035),u(-.026,.035),'#46352a',M.flat);
      }
    }
    m.cyl(cx,cy,top-.538,top,.487,.615,HOME.wood,M.plank,spoke);
    m.cyl(cx,cy,top-.631,top-.537,.399,.465,HOME.dark,M.flat,spoke);
  }

  function transom(m,point,i,group,n,h,pal,r){
    const ht=h-DOOR_H;
    if(ht<1.19)return;
    const k=(i+n-group.first)%n;
    for(const s of [-1,1]){
      const P=(t,y,d=0)=>point(t,DOOR_H+y,s*(WT*.5+d));
      const tip=(t,Y,d)=>{
        const f=(k+t)/group.count,curve=1-Math.pow(2*f-1,2);
        return P(t,.268+(ht-.794)*curve+Y,d);
      };
      for(let j=0;j<3;j++){
        const x=j/3,y=(j+1)/3;
        m.quad(tip(x,0,.018),tip(y,0,.018),P(y,ht-.212,.018),P(x,ht-.212,.018),shade('#cca077',1-.088*j),M.plaster);
        m.quad(tip(x,-.18,.031),tip(y,-.18,.031),tip(y,.116,.031),tip(x,.116,.031),HOME.dark,M.plank);
        m.quad(tip(x,-.036,.043),tip(y,-.036,.043),tip(y,.102,.043),tip(x,.102,.043),HOME.wood,M.plank);
        if(j===1){
          const w=.019;
          m.quad(tip(.5-w,-.022,.05),tip(.5+w,-.022,.05),tip(.5+w,.043,.05),tip(.5-w,.043,.05),HOME.dark,M.flat);
        }
      }
    }
  }
  function roundRoom(m, r, cut, o) {
    if(lime[r.id])r={...r,out:lime[r.id]};
    const pal = roomPalette(r,o),detail=o.focus===r.id;
    if (pal[1] || r.im===M.tile) r = { ...r, in: pal[1]||r.in, fl: pal[3]||r.fl,im:r.im===M.tile?M.plaster:r.im };
    const z = Z[r.lv], [cu, cv, rad] = r.c, cutHere = cut && cut.lv === r.lv;
    const {n,bays,step,cells,doors}=wallProfile(r);
    const h = roomH(r);
    m.pk(0);
    if(r.noShell&&r.id==='green'&&CITY?.greenDoor){
      // 实景地面在 CITY.build。装修也直接画同一块石坪，不在盆土下多铺一块圆屋地板。
      if(detail)CITY.greenDoor(m,o);
      m.pk(0);return;
    }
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
      layFloor(m,r,z,floor,pal,!o.focus&&!cut?.focus);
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
    if (r.noShell) return; // 温室的墙、花畦和穹顶由 fort_city.js 共用一套实景结构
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
          for(const y of [.388,h-.44])band(-.357,.316,y,y+.129,HOME.honey,M.plank);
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
            strip(sign*(w+.035), DOOR_H+.055, DOOR_H+.15, HOME.dark, M.plank);
            strip(sign*(w+.025), h-.16, h, C.TIMBER, M.plank);
          }
          if(!detail&&!(r.id==='hall'&&Math.sin(am)>.768)){
            const pt=(t,y,d)=>{
              const f=(i+t)*step,offset=(f/step-Math.floor(f/step)-.5)*step;
              return P(f,(rad+d)*Math.cos(step*.5)/Math.cos(offset)-rad,y);
            };
            transom(m,pt,i,cells[i],n,h,pal,r);
          }
          for (const ht of [DOOR_H, h]) m.quad(P(a,-w,ht),P(b,-w,ht),P(b,w,ht),P(a,w,ht),C.TIMBER,M.plank);
        }
        continue;
      }
      const top = fc ? z + LOW(cut) : z + h;
      const ri = rad - WT / 2, ro = rad + WT / 2, A0 = pi(a, ri), A1 = pi(b, ri), B0 = pi(a, ro), B1 = pi(b, ro);
      const hasBay=!fc && bays[i];
      if (hasBay){
        bayHalf(m,r,a,b,z,h,bays[i],pal,detail);
        if(!detail&&bays[i]===1)PP.HIGHFRAME?.arch(m,o,r,a,i,z);
      }
      else {
        if(!fc){
          for(const outer of [false,true]){
            const [left,right]=outer?[B0,B1]:[A0,A1];
            const p=(t,y)=>[left[0]+(right[0]-left[0])*t,left[1]+(right[1]-left[1])*t,z+y];
            const skin=(t,y,d)=>{
              const pt=p(t,y),f=1+d/ro;
              return [cu+(pt[0]-cu)*f,cv+(pt[1]-cv)*f,pt[2]];
            };
            if(outer&&!detail&&wornPanel(m,r,i,skin,0)){
              m.quad(p(0,0),p(1,0),p(1,1.29),p(0,1.29),r.out,r.om);
              m.quad(p(0,3.53),p(1,3.53),p(1,h),p(0,h),r.out,r.om);
            }else wallWashes(m,p,h,outer?r.out:r.in,outer?r.om:r.im,!outer);
          }
        }else{
          m.quad([...A0,z],[...A1,z],[...A1,top],[...A0,top],r.in,r.im);
          m.quad([...B0,z],[...B1,z],[...B1,top],[...B0,top],r.out,r.om);
        }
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
          edgeBand(.042,.238,.22,cap-.15,.056,'#866049',M.plank);
          edgeBand(.24,.271,0,cap,.065,'#926b50',M.plank);
          if(!fc){
            for(const h0 of [.42,cap-.623]){
              edgeBand(.009,.291,h0,h0+.231,.079,HOME.dark,M.plank);
              for(const x of [.066,.177])edgeBand(x,x+.041,h0+.072,h0+.149,.084,'#9a7557',M.flat);
            }
          }
        }
      }
      if(r.pod&&!fc&&!r.glass){
        const post=i%4===0&&bays[i]!==1&&!ringGap(r,(i+n-1)%n);
        oakLining(m,r,i,a,b,z,h,ri,pal,post);
      }
      if (r.pod && !detail) {
        // 同一面墙有厚度相同的勒脚、压顶，隔几跨立柱。与窗、门共用分段，不穿过窗洞。
        const border=(lo,hi,r0,r1,col,mat)=>m.quad([...pi(a,r0),z+lo],[...pi(b,r0),z+lo],[...pi(b,r1),z+hi],[...pi(a,r1),z+hi],col,mat);
        if(!fc){
          const pt=(t,y,d)=>{
            const radius=ro+d;
            return [cu+radius*(Math.cos(a)*(1-t)+Math.cos(b)*t),cv+radius*(Math.sin(a)*(1-t)+Math.sin(b)*t),z+y];
          };
          // 躲开正门的弧形门套和承灯托架。
          const front=r.id==='hall'&&Math.sin(am)>.791;
          const plain=!front&&!hasBay&&!cells[(i+n-1)%n].door&&!cells[(i+1)%n].door;
          sillFrame(m,pt,h,i,plain,r.id.length+r.lv,r.lv>1,r.id==='bath'||r.id==='laundry'||r.id==='store');
        }
        border(0,1.18,ro+.052,ro+.052,'#7a6859',M.stone);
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
      // 翻修留下的青灰石片与深窄填缝，八处贝壳白和赤褐色碎片接出小叶。
      // 石片与踏板上的木花都嵌平，不能把 0.009 格的绘制间隙当作台阶。
      const save=m.sway;m.sway=.0001;
      for(let i=0;i<32;i++){
        const p=(j,r)=>[...pi(j*Math.PI/16,r),z+.009];
        const a=i+.007,b=i+.993,c=H(41,i);
        m.quad(p(a,3.24),p(a,3.317),p(b,3.317),p(b,3.24),c<.09?'#875c4c':c<.58?'#5c6661':'#495654',M.flat);
        if(i%4)continue;
        const base=p(i,3.33),tip=p(i+.016,3.767);
        for(const side of [-1,1]){
          const shoulder=p(i+side*.145,3.47),knee=p(i+side*.139,3.613);
          const stone=side<0?(c<.32?'#ad735a':'#986c56'):'#dcc6a3';
          if(side<0)m.quad(base,shoulder,knee,tip,stone,M.flat);
          else m.quad(base,tip,knee,shoulder,stone,M.flat);
          const ax=i+side*.192;
          const wing=[p(ax,3.362),p(ax+side*.153,3.493),p(ax+side*.124,3.351)];
          m.tri(...(side<0?wing.reverse():wing),'#708782',M.flat);
        }
      }
      m.sway=save;
    }
    if(!cutHere)ribbedCeiling(m,r,z,h,n,pal);
  }
  function hutShutter(m,p,x,dir,zb,zt,slat){
    // 百叶本身离开灰墙，由两只折页接在门梃上。外缘留一条细窄的露木斜面。
    const at=(u,h,d)=>p(x+dir*u,h,d);
    const board=(a,b,y,Y,d,D,wood,mat,back=true)=>{
      const A=at(a,y,d),B=at(b,y,d),C=at(b,Y,d),E=at(a,Y,d);
      const F=at(a,y,D),G=at(b,y,D),J=at(b,Y,D),K=at(a,Y,D);
      if(back)m.quad(A,E,C,B,shade(wood,.76),mat);
      m.quad(F,G,J,K,wood,mat);
      m.quad(A,F,K,E,shade(wood,.821),mat);
      m.quad(G,B,C,J,shade(wood,.92),mat);
      m.quad(E,K,J,C,shade(wood,1.129),mat);
      m.quad(A,B,G,F,shade(wood,.64),mat);
    };
    board(0,.505,zb,zt,.274,.352,HOME.oxide,M.plank);
    board(.019,.489,zb+.046,zt-.047,.349,.373,slat,M.plank,false);
    const stride=(zt-zb-.761)/6;
    for(let i=0;i<6;i++){
      // 每一片的厚下缘朝外压水、上缘咬进背板，侧面看不到悬起来的薄片。
      const y=zb+.392+i*stride;
      const tone=shade(slat,.956+.158*H(i,zb+dir));
      const A=at(.044,y,.371),B=at(.464,y,.371),C=at(.464,y+.045,.415),D=at(.044,y+.045,.415);
      const E=at(.044,y+stride-.016,.371),F=at(.464,y+stride-.016,.371);
      m.quad(A,B,C,D,shade(tone,.724),M.plank);
      m.quad(D,C,F,E,tone,M.plank);
      m.tri(A,D,E,shade(tone,.897),M.plank);
      m.tri(B,F,C,shade(tone,.893),M.plank);
    }
    for(const y of [zb+.202,zt-.202]){
      board(-.156,.317,y-.049,y+.049,.324,.392,'#584d43',M.metal);
      // 穿销的端部和旧铆钉受光，不在漆面上再贴一层亮金片。
      board(-.055,.024,y-.106,y+.11,.351,.409,'#514842',M.metal);
      for(const b of [-.105,.233]){
        const nail=(u,h)=>at(b+u,y+h,.391);
        const tip=at(b,y+.008,.414);
        m.tri(nail(-.022,0),nail(0,.052),tip,'#b7a087',M.metal);
        m.tri(nail(0,.052),nail(.022,0),tip,'#897566',M.metal);
        m.tri(nail(.022,0),nail(0,-.052),tip,'#61564c',M.flat);
        m.tri(nail(0,-.052),nail(-.022,0),tip,'#8d8273',M.flat);
      }
    }
  }
  function frame(m, ax, at, h, z, isDoor, r, hinged=false) {
    const [s, e, zb, zt] = h, w0 = at - WT / 2 - 0.08, w1 = at + WT / 2 + 0.08, col = r.om === M.metal ? '#3a3448' : C.TIMBER, mt = r.om === M.metal ? M.metal : M.plank;
    const Bx = (a, b, zz0, zz1, cl, mm) => (ax === 'v' ? m.box(a, w0, z + zz0, b, w1, z + zz1, cl, mm) : m.box(w0, a, z + zz0, w1, b, z + zz1, cl, mm));
    Bx(s - 0.3, s, zb, zt + 0.3, col, mt); Bx(e, e + 0.3, zb, zt + 0.3, col, mt); Bx(s - 0.3, e + 0.3, zt, zt + 0.45, col, mt);
    if (!isDoor && r.hut) {
      const sg = at === (ax === 'v' ? r.r[1] : r.r[0]) ? -1 : 1;
      const p = (u, ht, depth) => ax === 'v' ? [u,at+sg*depth,z+ht] : [at+sg*depth,u,z+ht];
      const rail = (u0, u1, h0, h1, d, color, mat) => m.quad(p(u0,h0,d),p(u1,h0,d),p(u1,h1,d),p(u0,h1,d),color,mat);
      const wood='#85563d', edge='#a58362', bronze='#554f4a', mid=(s+e)*.5;
      // 凸窗的外侧有一副打开的木百叶，靠墙外翻，不伸进玻璃或花箱。
      if(ax==='u' && sg===1&&!hinged){
        const slat=r.use==='read'?'#587780':r.use==='rummage'?'#935741':HOME.green;
        for(const dir of [-1,1])hutShutter(m,p,dir<0?s-.332:e+.332,dir,zb,zt,slat);
      }
      // 窄铅条只留在上亮，压边和过梁都是木本色。
      for (const x of [s-.3,e]) {
        rail(x+.045,x+.255,zb,zt+.3,.355,wood,M.plank);
        rail(x+.07,x+.09,zb,zt+.3,.364,edge,M.flat);
        for (const ht of [zb+.21,zt-.12]) rail(x+.1,x+.2,ht,ht+.125,.372,edge,M.metal);
      }
      rail(s-.34,e+.34,zt+.09,zt+.23,.36,wood,M.plank);
      rail(s-.34,e+.34,zt+.23,zt+.3,.37,edge,M.flat);
      rail(s-.37,e+.37,zb-.27,zb-.16,.36,'#a48769',M.stone);
      for (const x0 of [s,mid]) {
        const half=(e-s)*.25, y0=zt-.92;
        const diamond=[[x0,y0],[x0+half,zt],[x0+2*half,y0],[x0+half,zt-1.84]];
        for(let i=0;i<4;i++) {
          const [x,y]=diamond[i], [xx,yy]=diamond[(i+1)%4];
          m.quad(p(x-.015,y,.085),p(x+.015,y,.085),p(xx+.015,yy,.085),p(xx-.015,yy,.085),bronze,M.metal);
        }
        const cx=x0+half;
        m.quad(p(cx-.077,y0,.1),p(cx,y0+.185,.1),p(cx+.077,y0,.1),p(cx,y0-.185,.1),'#6b8d87',M.glass);
      }
    }
    if(!isDoor){
      Bx(s-.4,e+.4,zb-.4,zb,'#d8ccb4',0);
      const g0=at-.04,g1=at+.04;
      if(ax==='v')m.box(s,g0,z+zb,e,g1,z+zt,C.GLASS,M.glass);
      else m.box(g0,s,z+zb,g1,e,z+zt,C.GLASS,M.glass);
      const mid=(s+e)/2;
      const view=(r.id==='hut0'||r.id==='hut2')&&ax==='u'&&Math.abs(at-r.r[2])<.01;
      if(view){
        // 两处观景凳正对的扇面像小屋的天窗。铅花和分格留在上方，视平线以下整片透光。
        const transom=zt-1.894;
        Bx(s,e,transom-.053,transom+.053,col,mt);
        Bx(mid-.044,mid+.044,transom+.051,zt,col,mt);
      }else{
        Bx(mid-.06,mid+.06,zb,zt,col,mt);
        Bx(s,e,(zb+zt)/2-.08,(zb+zt)/2+.08,col,mt);
      }
    }
  }
  function shutters(m, ax, w, h, z, sg, col) { const [s, e, zb, zt] = h, Bx = (a, b) => (ax === 'v' ? m.box(a, Math.min(w, w + sg * 0.12), z + zb - 0.1, b, Math.max(w, w + sg * 0.12), z + zt + 0.1, col, M.plank) : m.box(Math.min(w, w + sg * 0.12), a, z + zb - 0.1, Math.max(w, w + sg * 0.12), b, z + zt + 0.1, col, M.plank)); Bx(s - 0.75, s - 0.3); Bx(e + 0.3, e + 0.75); }
  function facade(m, r, ax, at, s, e, sg, z, wins, doors, o) {
    const w = at + sg * (WT / 2 + 0.02), h = roomH(r), Bx = (a, b, zz0, zz1, col, mt, d = 0.1) => (ax === 'v' ? m.box(a, Math.min(w, w + sg * d), z + zz0, b, Math.max(w, w + sg * d), z + zz1, col, mt) : m.box(Math.min(w, w + sg * d), a, z + zz0, Math.max(w, w + sg * d), b, z + zz1, col, mt));
    // 横着的一条（墙脚、木梁）遇到门就断开，不横穿门洞
    const Band = (a, b, zz0, zz1, col, mt) => { let cur = a; for (const hh of [...doors].sort((p, q) => p[0] - q[0])) { if (hh[1] <= cur || hh[0] >= b) continue; Bx(cur, Math.max(cur, hh[0] - 0.3), zz0, zz1, col, mt); cur = Math.max(cur, hh[1] + 0.3); } if (cur < b) Bx(cur, b, zz0, zz1, col, mt); };
    const seed = r.lv * 13 + s, clear = (a) => !wins.some((hh) => a > hh[0] - 0.6 && a < hh[1] + 0.6) && !doors.some((hh) => a > hh[0] - 0.6 && a < hh[1] + 0.6);
    if (r.om === M.plaster) {
      Bx(s, e, h - 0.9, h - 0.4, C.TIMBER, M.plank); Band(s, e, 0.3, 0.9, shade(r.out, 0.63), M.stone); Band(s, e, 3.4, 3.7, C.TIMBER, M.plank);
      wetFooting(m,r,ax,at,w,sg,s,e,z,doors,o);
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
  // 凸窗与树龛各自定义坡度和前后沿。逐排搭接、半瓦错缝，檐底能看见木板背面和瓦唇。
  // p 是坡面坐标，横向从后墙到正面，纵向由水槽到屋脊。
  function shingleRun(m,p,base,snow,rows,cols,seed){
    const tile=g3.hex(snow?'#d7e0e1':base),lichen=dye(tile,g3.hex('#77805c'),snow?.046:.349);
    for(let j=0;j<rows;j++){
      const t=j/rows,T=(j+1)/rows;
      m.quad(p(0,t,-.117),p(0,T,-.117),p(1,T,-.117),p(1,t,-.117),shade('#785440',.901+.09*H(j,seed)),M.plank);
      const half=(j%2)*.5;
      for(let i=0;i<cols+half;i++){
        const a=Math.max(0,(i-half)/cols),b=Math.min(1,(i+1-half)/cols);
        const tone=H(i*2+seed,j),glaze=dye(tile,lichen,Math.max(0,(.661-a)*1.102+(.433-t)*.681));
        const c=glaze.map(x=>x*(.875+.153*tone+.039*t));
        const lip=.116+tone*.092,x=a+.004,y=b-.004;
        const t0=t+.006*H(seed,i+j),h=.011+.033*tone;
        const A=p(x,t0,lip),B=p(y,t0,lip),C=p(y,T,h),D=p(x,T,h),E=p((a+b)*.5,t0-.011,lip-.041);
        m.quad(A,B,C,D,c,snow?M.snow:M.flat);
        m.tri(A,E,B,c.map(k=>k*.913),snow?M.snow:M.flat);
        const low=j===0?-.118:-.039;
        // 瓦唇的暗面一片封住，瓦缝透出底下的椽板。
        m.quad(A,p(x,t,low),p(y,t,low),B,c.map(k=>k*.66),M.flat);
      }
      for(const x of [0,1]){
        // 连续封檐。相邻段只共用截面，不在相交处堆叠一对盒盖。
        const face=(t,h,front=true)=>{
          const q=p(x,t,h);q[0]+=(front?.061:-.043)*(x?1:-1);return q;
        };
        for(const [a,b,col] of [[-.147,.121,HOME.wood],[.121,.164,HOME.honey],[.164,.227,HOME.dark]])
          m.quad(face(t,a),face(T,a),face(T,b),face(t,b),col,M.plank);
        for(const h of [-.147,.227])m.quad(face(t,h),face(T,h),face(T,h,false),face(t,h,false),HOME.dark,M.plank);
        m.quad(face(t,-.147,false),face(T,-.147,false),face(T,.227,false),face(t,.227,false),HOME.wood,M.plank);
        if(!j)m.quad(face(t,.227),face(t,.227,false),face(t,-.147,false),face(t,-.147),HOME.honey,M.plank);
      }
    }
  }
  // 门厅上叠海图室，工坊的零件间上叠起居凸窗。上下开间并非一律对齐，
  // 随各自的外墙与柱网逐跨收分，两面对角处的柱心共享一条线。
  function jettyBelt(m,r,z,upper){
    const [a,b,c,d]=r.r,top=Z[upper.lv]-1.003;
    const [A,B,C,D]=upper.r;
    const frame=HOME.wood,plaster=r.id==='hut9'?'#d6d5c5':'#cac6b6',edge='#a58052';
    const seam=(lo,hi,span,n)=>{
      const point=(s,h,t=0)=>{
        const [x,y]=lo(s/span,t);
        const [u,v]=toL(r,...toW(upper,...hi(s/span,t)));
        const w=Math.max(0,Math.min((h-z)/(top-z),1));
        return [x+(u-x)*w,y+(v-y)*w,h];
      };
      return [point,span,n];
    };
    for(const [p,len,n] of [
      seam((t,w)=>[c+w,b+(d-b)*t],(t,w)=>[C+w,B+(D-B)*t],d-b,5),
      seam((t,w)=>[c-(c-a)*t,b-w],(t,w)=>[C-(C-A)*t,B-w],c-a,4),
      seam((t,w)=>[c-(c-a)*t,d+w],(t,w)=>[C-(C-A)*t,D+w],c-a,4)
    ]){
      const plate=(t,u,h,k,color,y=0,mat=M.plank)=>m.quad(p(t,h,y),p(u,h,y),p(u,k,y),p(t,k,y),color,mat);
      const ledge=(s,e,h,k,d0,d1,col)=>{
        const quad=(a,b,c,d,ink)=>m.quad(p(...a),p(...b),p(...c),p(...d),ink,M.plank);
        plate(s,e,h,k,col,d1);
        quad([s,h,d0],[s,h,d1],[e,h,d1],[e,h,d0],shade(col,.738));
        quad([s,k,d0],[s,k,d1],[e,k,d1],[e,k,d0],shade(col,1.141));
        for(const x of [s,e])quad([x,h,d0],[x,h,d1],[x,k,d1],[x,k,d0],col);
      };
      const pitch=len/n;
      for(let j=0;j<n;j++){
        const t=j*pitch,s=t+pitch;
        plate(t,s,z-.217,top+.02,shade(plaster,.968+H(j,26)*.056),.078,M.plaster);
        const mid=t+pitch*.5;
        for(const k of [-1,1]){
          beam(m,p(mid,z+.296,.169),p(mid+k*pitch*.437,top-.354,.169),.048,.172,frame);
          beam(m,p(mid,z+.328,.213),p(mid+k*pitch*.436,top-.348,.213),.014,.049,k>0?'#977652':'#6e4c37');
        }
        ledge(t-.074,t+.074,z-.263,top-.224,.053,.274,frame);
        // 逐根挑梁和下部燕尾托木，在上一层窗边也能看到伸出的梁头。
        const o=t+.053;
        ledge(o-.117,o+.117,top-.863,top-.024,.18,.386,HOME.dark);
        ledge(o-.105,o+.105,top-.423,top+.123,.23,.451,frame);
        plate(o-.092,o+.092,top-.322,top-.231,edge,.46,M.metal);
      }
      ledge(len-.1,len+.081,z-.229,top-.09,.03,.263,frame);
      ledge(-.124,len+.147,z-.302,z+.201,.057,.281,HOME.dark);
      ledge(-.126,len+.146,z+.163,z+.269,.051,.307,HOME.honey);
      ledge(-.122,len+.162,top-.324,top+.077,.063,.301,frame);
    }
    m.box(a,b,z-.185,c,d,z+.038,frame,M.plank);
    const corner=(x,y,h)=>[...toL(r,...toW(upper,x,y)),top+h];
    const ledge=h=>[corner(A,B,h),corner(C,B,h),corner(C,D,h),corner(A,D,h)];
    const L=ledge(-.174),H1=ledge(.062);
    m.quad(...L,HOME.dark,M.plank);
    m.quad(...H1,HOME.wood,M.plank);
    for(let i=0;i<4;i++){
      const j=(i+1)%4;
      m.quad(L[i],L[j],H1[j],H1[i],HOME.dark,M.plank);
    }
  }

  // 正门的上层是瞭望台。由码头两侧的石墩托起曲肋，把舵台的荷载送回地面；
  // 横梁上收的净高和过人的宽度与码头最窄处对应，门顶没有独立的悬空盒子。
  function gatehouseVault(m,o){
    const [u,v]=RM.hall.c,front=v+8.15,span=2.076,beamZ=Z[RM.cockpit.lv]-1.296;
    const p=(x,z,t=0)=>[u+x,front+t,z],z0=CITY?.GT??-.15,oak='#6e4c38',steel='#465e60',sun='#b98f57';
    const base=beamZ-6.141,scroll=beamZ-1.015;
    for(const sign of [-1,1]){
      const x=u+span*sign;
      const ring=[[z0-.212,.331,'#7e8176'],[.371,.317,'#9a9b87'],[.599,.34,'#beb99f'],[.796,.291,'#b7ae97'],
        [1.781,.246,'#a8a790'],[1.87,.283,'#8d8a74'],[1.981,.263,'#c3c0a7'],[2.181,.214,steel,M.metal],
        [2.363,.212,oak,M.plank],[base-.706,.169,steel,M.metal],[base-.544,.181,sun,M.metal],
        [base-.453,.202,oak,M.plank],[base-.158,.238,HOME.dark,M.plank],[base+.146,.28,oak,M.plank],
        [beamZ-.208,.188,HOME.dark,M.plank],[beamZ+.04,.291]];
      const hoops=[2.676,base-1.044,base+.713,beamZ-1.192];
      // 木身、箍与翻边组成连续的八面剖面。各道窄箍随立柱收分，不透出空圈或穿过木面。
      for(const h of hoops){
        const i=ring.findIndex(t=>t[0]>h);
        const [lo,a,wood]=ring[i-1],[hi,b]=ring[i];
        const r=t=>a+(b-a)*(t-lo)/(hi-lo);
        ring.splice(i,0,[h-.018,r(h-.018),'#513e35',M.flat],
          [h+.013,r(h+.013)+.013,'#494848',M.flat],
          [h+.127,r(h+.127)+.013,'#897563',M.metal],
          [h+.156,r(h+.156),wood,M.plank]);
      }
      const angle=Math.PI/4,facet=Math.cos(angle*.5);
      const side=(j,h,r)=>[x+r*Math.cos(j*angle),front+r*Math.sin(j*angle),h];
      const bias=[.092,.915,.915,.092,.915,.092];
      const at=(j,h,r,t,off=0)=>{
        const a=(j+.5)*angle,d=r*facet+off,s=(t-.5)*2*r*Math.sin(angle*.5);
        return [x+d*Math.cos(a)-s*Math.sin(a),front+d*Math.sin(a)+s*Math.cos(a),h];
      };
      const timber=sign<0?6:17;
      for(let j=0;j+1<ring.length;j++){
        const [h,r,c,mat=M.stone]=ring[j],[end,R]=ring[j+1];
        for(let k=0;k<8;k++){
          const a=side(k,h,r),b=side(k+1,h,r),d=side(k,end,R),e=side(k+1,end,R),start=m.w.length;
          const key=H(k,timber),gain=.934+.11*key;
          if(mat!==M.plank){
            m.quad(a,b,e,d,shade(c,gain),mat);
            if(mat===M.stone)for(let q=start;q<m.w.length;q++)m.w[q]=-64;
            continue;
          }
          // 木纹与细裂沿同一实面走。迎雨的棱留一点干灰，檐底和下箍压深。
          const axis=k+.5,norm=t=>point3(Math.cos(t*angle),Math.sin(t*angle),(r-R)*2.45/(end-h));
          const n=norm(axis-.28),N=norm(axis+.28);
          const warm=dye(g3.hex(c),g3.hex('#988775'),.155+.158*key);
          const low=warm.map(t=>t*.869*gain),high=warm.map(t=>t*(end>beamZ-1.24?.912:1.039)*gain);
          const rim=dye(low,g3.hex('#ad967e'),.109);
          m.triN(a,b,e,n,N,N,rim,low,high,mat);m.triN(a,e,d,n,N,n,rim,high,high,mat);
          const code=-64.2-2*(64+timber+k);
          for(let q=0;q<6;q++)m.w[start+q]=code-bias[q];
          if(end-h<2.8||k!==(sign>0?3:1)&&H(k+3,sign)>.57)continue;
          const dir=H(k,j+8)>.58?1:-1,L=(end-h)*(.326+.418*H(sign+k,j+17));
          const from=dir>0?h:end,centre=.245+.482*H(k+sign,j+7);
          const scar=(t,w)=>{
            const z=from+dir*L*t,rr=r+(R-r)*(z-h)/(end-h);
            const tilt=.126*t*(key-.5)+.041*Math.sin(t*8+timber+k);
            return at(k,z,rr,centre+tilt+w*(1-t),.0017);
          };
          let f=0;
          for(const t of [.27,.484,.811,1]){
            if(t===1)m.tri(scar(f,-.018),scar(t,0),scar(f,.023),'#644c3e',M.flat);
            else m.quad(scar(f,-.018),scar(t,-.016),scar(t,.019),scar(f,.023),'#402d26',M.flat);
            if(t<.6)m.quad(scar(f,.023),scar(t,.019),scar(t,.032),scar(f,.037),'#a58368',M.flat);
            f=t;
          }
        }
      }
      // 箍口在外侧接榫，销头只磨亮最外一线。端头封实，不留能看穿的黑洞。
      for(const [i,h] of hoops.entries()){
        const rr=ring.find(q=>q[0]===h+.013)[1];
        for(const k of [1,5]){
          const n=7,mid=.5+(H(k,sign+i)-.5)*.124;
          const pin=(q,R,off)=>at(k,h+.068+2.45*R*Math.sin(q*Math.PI*2/n),rr,
            mid+R*Math.cos(q*Math.PI*2/n)/(2*rr*Math.sin(angle*.5)),off);
          for(let q=0;q<n;q++){
            const a=pin(q,.023,-.007),b=pin(q+1,.023,-.007),c=pin(q,.017,.016),d=pin(q+1,.017,.016);
            m.quad(a,b,d,c,q<3?'#826e56':'#423931',M.flat);
            m.tri(c,d,pin(0,0,.018),q===1?'#a28669':'#705748',M.metal);
          }
        }
      }
      for(const d of [-1,1]){
        m.stem([x,front,base-.061],[x,front+d*(d<0?2.282:.905),beamZ-.137],.114,.152,oak,M.plank,5);
      }
      m.box(x-.12,v+5.163,beamZ-.392,x+.12,v+9.469,beamZ+.091,HOME.dark,M.plank);
      const upper=(t,i,offset)=>{
        const angle=t*1.179;
        const x=sign*(span-.036+.153*i)*(Math.cos(angle)-Math.cos(1.179))/(1-Math.cos(1.179));
        const z=base+Math.sin(angle)*(scroll-base+.776*i)/Math.sin(1.179);
        return p(x,z,offset);
      };
      const n=12;
      for(let j=0;j<n;j++){
        const a=j/n,b=(j+1)/n,col=shade(oak,.968+.099*H(j,sign));
        for(const side of [-.149,.149]){
          m.quad(upper(a,0,side),upper(b,0,side),upper(b,1,side),upper(a,1,side),col,M.plank);
          for(const y of [.096,.816])m.quad(upper(a,y,side*1.061),upper(b,y,side*1.061),
            upper(b,y+.106,side*1.063),upper(a,y+.106,side*1.063),y<.4?sun:'#c3884c',M.metal);
        }
        for(const y of [0,1])m.quad(upper(a,y,-.149),upper(b,y,-.149),
          upper(b,y,.149),upper(a,y,.149),y?HOME.honey:HOME.dark,M.plank);
        if(j===5||j===8||j===10){
          const [ux,uy,h]=upper(a,.848,0);
          m.box(ux-.054,uy-.061,h,ux+.054,uy+.061,beamZ-.108,oak,M.plank);
          m.stem([ux,uy+.136,h-.244],[ux,uy+.188,h-.244],.054,.037,sun,M.metal,6);
        }
      }
      // 藤跨过石础、箍圈和收分的木身。每个节按同一剖面求附着半径，叶柄朝柱外分开。
      const wrap=(h,a)=>{
        const i=ring.findIndex(q=>q[0]>=h);
        const [A,r]=ring[i-1],[B,R]=ring[i];
        const offset=(r+(R-r)*(h-A)/(B-A))*facet/Math.cos((a/angle-Math.floor(a/angle)-.5)*angle)+.011;
        return p(sign*(span+offset*Math.cos(a)),h,offset*Math.sin(a));
      };
      const curve=[],angles=[];
      for(let i=0;i<=17;i++){
        const angle=i*.682+.205*Math.sin(.704*i+sign)+.376*sign;
        angles.push(Math.atan2(Math.sin(angle),sign*Math.cos(angle)));
        curve.push(wrap(.18+i*.54+.096*Math.sin(i*2.161+sign),angle));
      }
      const sway=m.sway;
      m.sway=0;
      const autumn=o.season==='autumn';
      for(let j=0;j<curve.length-1;j++){
        const next=curve[j+1],sd=(j+37)*sign,away=angles[j+1];
        m.stem(curve[j],next,.028,.023,'#65503a',M.bark,4);
        if(o.snow||o.season==='winter'||j<2)continue;
        const aim=away+(H(sd,17)-.5)*.53,run=.058+.048*H(sd,2);
        const node=[next[0]+run*Math.cos(aim),next[1]+run*Math.sin(aim),next[2]+.075*Math.sin(sd)];
        m.stem(next,node,.016,.008,autumn?'#80563c':'#596143',M.bark,3);
        for(const d of [-1,1]){
          const spread=.624+.438*H(sd,d);
          const tint=autumn?(H(sd,d+7)>.43?'#926245':'#957c49'):(H(sd,d+7)>.39?'#506c53':'#64794c');
          briar(m,node,aim+d*spread,.179+.096*H(sd,d+27),-.066-.235*H(sd+41,d),d*.127,g3.hex(tint),3);
        }
        if(!autumn&&H(sd,21)>.721)florets(m,node,aim,.131+.043*H(sd,3),j%2?'#e4ba9c':'#c78473',sd,-.306+.637*H(sd,17));
      }
      m.sway=sway;
    }
    m.box(u-2.298,front-.18,beamZ-.525,u+2.298,front+.18,beamZ+.047,HOME.dark,M.plank);
    for(let j=0;j<5;j++){
      const y=v+5.642+.849*j;
      m.box(u-1.989,y-.086,beamZ-.273,u+1.989,y+.086,beamZ+.153,oak,M.plank);
      if(j<4){
        for(const d of [-1,1]){
          const a=u+d*.062,b=u+d*1.796;
          beam(m,[a,y+.092,beamZ+.067],[b,y+.773,beamZ+.067],.043,.069,'#84583a');
        }
      }
    }
    // 镂铜风向星挂在车道正上方，轮辐随八向分宽窄。
    const q=(t,d,f)=>p(Math.cos(t)*d,beamZ-.852+Math.sin(t)*d*2.45,.194+f);
    for(let j=0;j<16;j++){
      const a=j*Math.PI/8,b=a+Math.PI/8;
      m.tri(q(a,.433,0),q(b,.433,0),q(0,0,.036),steel,M.metal);
      m.stem(q(a,.43,0),q(b,.43,0),.029,.026,sun,M.metal,4);
      m.tri(q(0,0,.133),q(a,j%2?.123:j%4?.28:.389,.05),q(b,j%2?(j%4===3?.389:.28):.123,.05),j%2?sun:'#e5c481',M.metal);
    }
  }
  function hutRoof(m,r,z,o,covered){
    if(r.id==='hut9')return jettyBelt(m,r,z,RM.hut8);
    if(r.id==='hut5')return jettyBelt(m,r,z,RM.hut0);
    if(r.id==='hut0')return jettyBelt(m,r,z,RM.hut1);
    const [a,b,c,d]=r.r,w=(d-b)/2,mid=(b+d)/2,rad=RM[r.parent].c[2],use=r.use;
    // 读书角起山墙、起居窗留宽檐、茶水间和储物间做低收山。正梁在窗顶以上。
    const height=covered?2.863:use==='read'?6.263:use==='sit'?5.413:use==='drink'?4.387:4.159;
    const hip=covered||use==='rummage'?.286:use==='drink'?.185:0;
    const slate=r.rc===C.SHING?'#a65f49':r.rc===C.TILE?'#536e7f':'#536e6f';
    const trim=use==='rummage'?HOME.copper:use==='sit'?HOME.clay:HOME.oxide;
    const e=c+.553,X=c+.203,seed=r.r[0]*.891+r.lv;
    for(const y of [b,d])m.box(a,y-.305,z-.61,c+.405,y+.305,z,HOME.dark,M.plank);
    m.box(c-.25,b+.26,z-.61,c+.415,d-.26,z,HOME.dark,M.plank);
    const lift=t=>z+(.546+.454*t)*t*height;
    for(const s of [-1,1]){
      const eave=w+.488;
      const y=t=>mid+s*eave*(1-t);
      const end=t=>e-hip*t*t*t;
      // 逐坡与圆屋的真实外壁相接。后檐与墙同弧，阁楼内不留悬空斜墙。
      const rear=t=>a+.536+Math.sqrt(rad*rad-Math.pow(y(t)-mid,2))-rad;
      const p=(x,t,h=0)=>[rear(t)+(end(t)-rear(t))*x,y(t),lift(t)+h];
      shingleRun(m,p,slate,o.snow,o.snow?4:6,o.snow?5:7,seed+s);
      const q=(x,t,d=0)=>[x,y(t),lift(t)+d];
      for(const x of [X,a+.298]){
        const center=[x,mid,z-.131];
        for(let j=0;j<6;j++)m.tri(center,q(x,j/6,-.064),q(x,(j+1)/6,-.064),r.out,M.plaster);
      }
      for(const x of [a+.88,c-.263]){
        for(let j=0;j<3;j++)beam(m,q(x,j/3,-.186),q(x,(j+1)/3,-.186),.078,.154,HOME.wood);
        beam(m,q(x,0,-.198),[x,mid+s*w,z-.816],.101,.145,HOME.dark);
      }
      // 米字撑与临窗内壁的弧角有厚度，雨水汇入檐口而不会透到室内。
      for(const j of [-1,1]){
        const x=X+.068*j;
        beam(m,[x,mid+s*w*.741,z-.09],[x,mid,z+height*.691],.073,.168,HOME.wood);
        for(let k=0;k<3;k++)beam(m,q(x,k/3,-.181),q(x,(k+1)/3,-.181),.064,.14,HOME.dark);
      }
      const t=p(1,0);
      beam(m,p(0,0,-.121),p(1,0,-.121),.084,.13,HOME.oxide,M.metal);
      beam(m,p(0,0,-.016),p(1,0,-.016),.094,.032,HOME.copper,M.metal);
      const A=p(1,0,-.298),B=p(1,0,-.176);
      m.cyl(A[0],A[1],A[2]-.12,B[2],.066,.082,trim,M.metal,7);
      if(!o.snow&&s===(r.lv%2?-1:1)){
        const vine=i=>[t[0]-.043*i,t[1]-s*.178*Math.sin(i*.52),z+.043-.389*i];
        for(let i=0;i<7;i++){
          m.stem(vine(i),vine(i+1),.017,.016,'#657a47',M.leaf,4);
          briar(m,vine(i),s*(i%2?2.638:1.571),.243+.161*H(i,seed),-.354,.134,g3.hex(i%3?'#627848':'#879760'));
          if(i===2||i===4)florets(m,vine(i),s*1.346,.121,use==='read'?'#e8bda9':'#d69371',i);
        }
      }
    }
    beam(m,[a+.432,mid,z+height+.078],[e-hip+.119,mid,z+height+.078],.112,.196,HOME.oxide,M.metal);
    beam(m,[a+.421,mid,z+height+.241],[e-hip+.114,mid,z+height+.241],.083,.054,o.snow?'#e6edef':trim,M.metal);
    m.box(X-.131,mid-.091,z-.554,X+.131,mid+.091,z+height-.064,HOME.wood,M.plank);
    const face=(x,y,k)=>[X+.139+k,mid+x,z+y],rh=Math.min(.517,height*.118),Y=height*.356;
    for(const [k,L,col] of [[0,1,HOME.dark],[.025,.899,HOME.honey],[.039,.784,trim]])
      m.disc(...face(0,Y,k),rh*L,'u',col,M.plank,18);
    if(use==='rummage'||use==='drink'){
      for(let i=-1;i<=1;i++)beam(m,face(-rh*.645,Y+i*rh*.665,.06),face(rh*.645,Y+i*rh*.665,.06),.022,.069,HOME.dark);
    }else leafClasp(m,face,0,Y,rh*.382,rh*1.416,.06,.034,HOME.edge);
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
    hall:    [10.72,'#b97054','vent'],
    dining:  [8.65, '#996049','bud'],
    laundry: [8.32,'#567173','vent'],
    shed:    [5.8, '#895d4d','low'],
    living:  [11.8,'#577283','bud'],
    bedroom: [12.5,'#596f82','bud'],
    bath:    [8.5, '#62928a','vent'],
    attic:   [16.92,'#a35946','spire'],
    cockpit: [16.8,'#416d73','spire']
  };
  function layShingles(m,point,n,row,base,salt,snow,ink){
    const col=g3.hex(snow?'#cfdde3':base),moss=g3.hex(snow?'#edf1f1':'#758172');
    for(let r=0;r<row;r++){
      const lo=r/row,hi=(r+1)/row,N=Math.max(2,Math.round(n*(1-lo*.578))),off=r%2?.5:0;
      const f=(t,rise,d=0)=>point(t,lo+(hi-lo)*rise,d);
      for(let j=0;j<4;j++)m.quad(f(j/4,0,-.11),f((j+1)/4,0,-.11),f((j+1)/4,1,-.11),f(j/4,1,-.11),ink,M.metal);
      for(let j=0;j<N+off;j++){
        const a=Math.max(0,(j-off)/N),b=Math.min(1,(j+1-off)/N),d=H(j+salt,r+101);
        const c=dye(col,moss,Math.min(.646,d*d*.438+lo*.132));
        const rim=.112+.073*d;
        const A=f(a+.003,-.012,rim),B=f(b-.003,-.012,rim),C=f(b-.003,1,.017),D=f(a+.003,1,.017);
        const lip=f((a+b)/2,-.087,rim-.012);
        m.quad(A,B,C,D,c,snow?M.snow:M.plaster);
        m.tri(A,lip,B,dye(c,moss,.131),snow?M.snow:M.flat);
        m.quad(A,f(a,0,-.104),f(b,0,-.104),B,ink,M.metal);
      }
    }
  }
  // 木构厅、阁楼、眠室与柴房的受力方向不同。先在圆形老石基上收四角挑檐，
  // 再排屋架、封山墙，最后按坡长放弧瓦。横向为格，竖向按角色坐标换算。
  const ridges={
    living:  {steps:16,hip:4.72,wall:1.17,rise:8.634,k:.599,w:.478,clay:'#546f78',edge:'#547272',louvre:3},
    bedroom: {steps:-8,hip:3.56,wall:1.55,rise:10.04,k:.61,w:.451,clay:'#57687b',edge:'#6d5063',louvre:1},
    attic:   {steps:3,hip:4.63,wall:.87,rise:11.22,k:.616,w:.517,clay:'#a05e49',edge:'#4b676d',louvre:2},
    shed:    {steps:13,hip:2.96,wall:.316,rise:4.349,k:.592,w:.502,clay:'#82634d',edge:'#735842',louvre:0}
  };
  function crossFrame(m,r,P,eave,z,snow){
    const {steps,hip,wall,rise,k,w,clay,edge,louvre}=ridges[r.id];
    const a=steps*Math.PI/16,co=Math.cos(a),si=Math.sin(a),[x,y]=r.c;
    const p=(u,v,h)=>[x+u*co-v*si,y+u*si+v*co,z+h];
    const L=k*eave,W=w*eave,deck=hip+wall;
    const light='#dfd5bf',stain=louvre?'#564434':'#463930',heart='#8e6d50',brass='#ae8152';
    const culm=(a,b,w,ink=stain,mat=M.plank)=>m.stem(a,b,w,w,ink,mat,5);
    const count=snow?6:10;
    for(let side=0;side<4;side++){
      const u=side===0?1:side===2?-1:0,v=side===1?1:side===3?-1:0;
      const heel=(t,h)=>p(L*(u-v*(2*t-1)),W*(v+u*(2*t-1)),h);
      const panel=(t,f,d=0)=>{
        const i=steps+8*side-4+t*8,j=Math.floor(i),u=i-j;
        const A=P(j,eave,.414),B=P(j+1,eave,.414),C=heel(t,hip);
        const X=A[0]+(B[0]-A[0])*u,Y=A[1]+(B[1]-A[1])*u;
        return [X+(C[0]-X)*f,Y+(C[1]-Y)*f,z+.414+(hip-.414)*(.634*f+.366*f*f)+d];
      };
      layShingles(m,panel,count+4,snow?4:6,clay,steps+81+side*3,snow,stain);
      for(let j=0;j<5;j++)culm(panel(0,j/5,.093),panel(0,(j+1)/5,.093),.071,edge,M.metal);
      m.quad(heel(0,hip-.236),heel(1,hip-.236),heel(1,deck+.076),heel(0,deck+.076),louvre?light:heart,louvre?M.plaster:M.plank);
      for(const [h,c]of [[hip+.067,stain],[deck-.122,heart]])beam(m,heel(0,h),heel(1,h),.115,.124,c);
      for(let j=0;j<(louvre?5:4);j++){
        const t=j/(louvre?5:4);
        m.stem(heel(t,hip-.152),heel(t,deck+.084),.096,.103,stain,M.plank,6);
      }
    }
    const outer=L+.378,wide=W+.181,peak=deck+rise;
    const slope=t=>deck-.201+(rise+.201)*(.806*t+.194*t*t);
    for(const dir of [-1,1]){
      const til=(t,f,d=0)=>p((2*t-1)*outer,dir*(1-f)*wide,slope(f)+d+.071*Math.cos(t*6.283));
      const rows=Math.max(6,Math.round(Math.hypot(rise*.408,W)/(snow?.76:.49)));
      const hue=dir===1?shade(clay,.973):clay;
      layShingles(m,til,count+6,rows,hue,91+dir,snow,stain);
      // 收口向下包住瓦唇，勾瓦下的雨槽从两端向排水口略倾。
      beam(m,til(0,0,-.069),til(1,0,-.069),.097,.175,stain);
      for(let j=0;j<6;j++){
        const t=j/6;
        const A=til(t,0,.106),B=til(t+1/6,0,.106);
        beam(m,A,B,.073,.065,edge,M.metal);
      }
      for(const t of [0,1])for(let j=0;j<rows;j++){
        const u=j/rows,v=(j+1)/rows;
        // 木封檐沿原坡切角，端面也封住。
        const B=(f,d=0)=>til(t,f,d);
        m.quad(B(u,-.319),B(v,-.319),B(v,.178),B(u,.178),stain,M.plank);
        culm(B(u,.121),B(v,.121),.082,snow?'#e0e9eb':edge,snow?M.snow:M.metal);
        culm(B(u,-.178),B(v,-.178),.043,HOME.honey);
      }
    }
    const pillar=(x,h,H,c,w)=>m.stem(x(h),x(H),w,w,c,M.plank,6);
    const inside=(h)=>{
      let f=(h-deck+.201)/(rise+.201);
      f=(Math.sqrt(.806**2+4*.194*f)-.806)/(.388);
      return Math.max(.016,(1-f)*wide);
    };
    // 山墙向内退至檐口下，百叶与灰泥之间留木边。暗面留给悬木和通气缝。
    for(const sign of [-1,1]){
      const g=(u,h,d=0)=>p(sign*(L+d),-sign*u,h);
      const render=louvre?'#d9cdb6':'#856349';
      const rows=8;
      for(let i=0;i<rows;i++){
        const lo=deck-.134+i*(rise+.236)/rows,hi=deck-.134+(i+1)*(rise+.236)/rows;
        const U=inside(lo),V=inside(hi);
        m.quad(g(-U,lo),g(U,lo),g(V,hi),g(-V,hi),render,louvre?M.plaster:M.plank);
        for(const j of [-1,1]){
          const a=g(j*U,lo,.056),b=g(j*V,hi,.056);
          culm(a,b,.109,stain);
          m.quad(a,b,g(j*V,hi,.391),g(j*U,lo,.391),stain,M.plank);
        }
      }
      const edgeBeam=(s,h,H)=>pillar(v=>g(s,v,.079),h,H,stain,.081);
      const tie=deck+.456*rise,span=inside(tie);
      beam(m,g(-span,tie,.094),g(span,tie,.094),.103,.163,stain);
      edgeBeam(0,tie,peak);
      for(const j of [-1,1]){
        const base=deck+.034;
        beam(m,g(j*W*.652,base,.08),g(j*span*.586,tie,.091),.073,.122,stain);
        beam(m,g(j*span*.783,tie,.096),g(.023*j,tie+rise*.299,.105),.054,.088,heart);
      }
      const vent=(s,width,h,k)=>{
        const y=tie-.266;
        const v=(u,z,t=0)=>g(s+u,y+z,.098+t);
        m.quad(v(-width,-h),v(width,-h),v(width,-.15),v(-width,-.15),'#473e37',M.plank);
        const bent=(t,d)=>v(-Math.cos(t)*width,Math.sin(t)*width*1.69-.161,d);
        for(let j=0;j<8;j++){
          const tri=t=>bent(t*Math.PI/8,.019);
          m.tri(v(0,-.219),tri(j),tri(j+1),edge,M.plank);
          culm(tri(j),tri(j+1),.052,stain);
        }
        for(const j of [-1,1])edgeBeam(s+width*j,y-h-.107,y-.107);
        for(let i=0;i<k;i++){
          const hh=-(h-.183)*(i+.5)/k;
          m.quad(v(-width+.015,hh-.14,.072),v(width-.015,hh-.14,.072),v(width-.015,hh+.073,.014),v(-width+.015,hh+.073,.014),i%2?edge:shade(edge,.885),M.plank);
        }
        beam(m,v(-width-.137,-h,.075),v(width+.137,-h,.075),.162,.1,heart);
      };
      if(louvre&&sign>0){
        const N=louvre,W0=N===3?.351:N===2?.427:.581;
        for(let i=0;i<N;i++)vent((i-(N-1)/2)*(W0*2+.193),W0,rise*.373,N===2?9:7);
      }else{
        edgeBeam(0,deck,tie);
        for(const q of [-1,1])edgeBeam(q*.764,deck,tie);
      }
      const iron=(s,h,d)=>g(s,h,outer-L+d);
      leafClasp(m,iron,0,peak-.29,.24,.859,.086,0,brass);
      // 穿脊的燕尾木，错开山墙厚度。
      for(const j of [-1,1])beam(m,iron(j*.438,peak-1.071,.043),iron(-j*.272,peak+.799,.056),.074,.085,edge);
    }
    const ridge=t=>p((t*2-1)*(outer+.09),0,peak+.139+.071*Math.cos(t*6.283));
    for(let i=0;i<14;i++)m.stem(ridge(i/14),ridge((i+1)/14),.171,.135,snow?'#d7e2e6':i%4===0?brass:edge,snow?M.snow:M.metal,7);
    // 烟道从起居室后坡穿出。远看是一对陶烟帽，不堵近处的采光窗。
    if(r.id==='living'||r.id==='attic'){
      const u=r.id==='attic'?-L*.693:-L*.253,v=W*.577;
      const roof=slope(1-v/wide),cap=peak+(r.id==='attic'?1.316:2.033);
      const square=(w,d,h)=>[p(u-w,v-d,h),p(u+w,v-d,h),p(u+w,v+d,h),p(u-w,v+d,h)];
      let prev=square(.617,.366,roof-3.117);
      for(const [w,d,h,c,mat]of [[.491,.332,cap-.681,'#a98871',M.stone],[.572,.397,cap-.5,stain,M.metal],
        [.572,.397,cap-.267,'#997361',M.stone],[.537,.361,cap-.103,light,M.stone]]){
        const next=square(w,d,h);
        for(let j=0;j<4;j++)m.quad(prev[j],prev[(j+1)%4],next[(j+1)%4],next[j],c,mat);
        prev=next;
      }
      m.quad(...prev,snow?'#dfe3ef':light,M.stone);
      for(const j of [-1,1]){
        const [x,y]=p(u+j*.238,v,cap),h=z+cap;
        m.cyl(x,y,h-.12,h+.746,.197,.139,'#815139',M.plaster,8);
        m.cyl(x,y,h+.711,h+.91,.196,.187,'#ac7458',M.plaster,8,true,'#483734');
      }
    }
  }
  // 舵塔的下檐服从旧圆仓的轮廓，八面木构从圈梁上起步，钟盘面向南码头。
  // 顶端的标枪和双尾旗从侧面辨认风隼艇的家。空气百叶是机械层的通风口。
  const tideClock=(s,h,d)=>{
    const r=RM.cockpit;
    return [r.c[0]+s,r.c[1]+2.623+d,Z[r.lv]+roomH(r)+8.322+h*(2.83/1.155)];
  };
  function clockwork(m,hour){
    const face=tideClock;
    for(const [time,rise,w,k]of [[hour/12,.509,.056,.122],[hour,.743,.038,.144]]){
      const a=time*Math.PI*2,s=Math.sin(a),c=Math.cos(a);
      const p=(x,y)=>face(s*y+c*x,c*y-s*x,k);
      const gold='#fbe2a3';
      m.quad(p(0,-.184),p(w,rise*.54),p(0,rise),p(-w,rise*.54),gold,M.pcrys);
      m.tri(p(-w*.67,rise*.766),p(w*.67,rise*.766),p(0,rise*1.122),gold,M.pcrys);
    }
  }
  function pilotBell(m,P,eave,snow){
    const {c:[x,y],lv}=RM.cockpit,z=Z[lv]+roomH(RM.cockpit);
    const p=(i,s,h,r)=>{const a=i*Math.PI/4,c=Math.cos(a),v=Math.sin(a);return [x+r*c+v*s,y+r*v-c*s,z+h];};
    const tangent=Math.tan(Math.PI/8),hem=(i,t,h,r)=>p(i,(1-2*t)*tangent*r,h,r);
    const shell=(i,r,h,R,H,c,mt=M.plank)=>{
      m.quad(hem(i,0,h,r),hem(i,1,h,r),hem(i,1,H,R),hem(i,0,H,R),c,mt);
    };
    const rib=(A,B,w,ink,mat=M.metal)=>m.stem(A,B,w,w,ink,mat,5);
    const seam='#4b413d',copper='#ad7c4c',spruce='#466c71',ink='#2b454d',ivory='#e0dcca';
    const roofs=['#486673','#496d72','#4f7480','#486773','#3f616b','#4e6d75','#456974','#4a7174'];
    for(let i=0;i<8;i++){
      const oak=(s,h,d=0)=>p(i,s,h,2.61+d);
      // 棚瓦从低处的圆弧收进八面承座，弧形外缘以原檐口的 32 个撑点为准。
      const mantle=(t,f,d)=>{
        const A=P(i*4-2+4*t,eave,.42),B=hem(i,t,5.18,2.551);
        return [A[0]+(B[0]-A[0])*f,A[1]+(B[1]-A[1])*f,A[2]+(B[2]-A[2])*(.323*f+.677*f*f)+d];
      };
      layShingles(m,mantle,snow?6:10,snow?4:6,roofs[i],83+i,snow,ink);
      for(let j=0;j<5;j++)rib(mantle(0,j/5,.115),mantle(0,(j+1)/5,.115),.047,HOME.oxide);
      const f=(u,h,d)=>p(i,u,h,2.61+d);
      for(const [r,h,R,H,c]of [[2.558,4.87,2.764,5.192,seam],[2.764,5.19,2.821,5.483,copper],
        [2.821,5.483,2.61,5.69,HOME.wood],[2.61,5.69,2.61,10.892,i===2?ivory:'#6f6558'],
        [2.61,10.892,2.934,11.268,HOME.wood],[2.934,11.268,3.119,11.452,ink],
        [3.119,11.452,3.119,11.798,spruce],[3.119,11.798,3.127,11.891,copper]])shell(i,r,h,R,H,c);
      const pillar=hem(i,0,5.38,2.61),head=hem(i,0,11.284,2.61);
      m.stem(pillar,head,.134,.162,seam,M.plank,7);
      rib(hem(i,0,9.28,2.609),hem(i,0,11.599,3.063),.095,HOME.wood,M.plank);
      for(const sn of [-1,1]){
        const j=sn*(2.61*tangent-.098);
        beam(m,oak(j,10.094,.044),oak(sn*.563,10.926,.042),.047,.101,seam);
        beam(m,oak(j,6.248,.052),oak(sn*.658,5.594,.06),.051,.119,seam);
      }
      if(i!==2){
        for(let l=0;l<8;l++){
          const h=5.883+l*.608;
          const a=l>5?.672:l>4?.802:.861;
          m.quad(f(-a,h,.116),f(a,h,.116),f(a,h+.438,.012),f(-a,h+.438,.012),l%2?'#644d42':'#714f3e',M.plank);
          m.quad(f(-a,h,.116),f(a,h,.116),f(a,h-.079,.123),f(-a,h-.079,.123),seam,M.plank);
        }
        const a=f(0,5.643,.148),b=f(0,10.885,.148);
        m.stem(a,b,.044,.052,'#594235',M.plank,5);
      }
      const top=(t,f,d=0)=>{
        const r=3.142-2.897*(1-(1-f)**2.265);
        return hem(i,t,11.853+9.873*f+d,r);
      };
      layShingles(m,top,snow?4:6,snow?5:9,roofs[(i+2)%8],114+i,snow,ink);
      for(let j=0;j<9;j++)rib(top(0,j/9,.129),top(0,(j+1)/9,.129),.046,j<3?ink:'#406568');
      if(!(i%2))leafClasp(m,(a,h,d)=>p(i,a,h,d),0,11.489,.122,.413,3.137,0,copper);
    }
    // 有厚度的铜圈、偏绿的搪瓷表芯、十二枚朝内的嵌钉。针在 dyn 中按同一份日照时钟移动。
    const n=28,face=tideClock,mark=(i,r,d)=>face(Math.sin(2*Math.PI*i/n)*r,Math.cos(2*Math.PI*i/n)*r,d);
    for(let i=0;i<n;i++){
      for(const [a,b,k,l,c,mt]of [[.974,.967,-.034,.068,seam,M.plank],[.967,.901,.068,.094,copper,M.metal],
        [.901,.871,.094,.066,'#ecd08c',M.metal],[.871,.595,.066,.072,'#365661',M.metal],
        [.595,.573,.072,.067,'#b39a62',M.metal]]){
        m.quad(mark(i,a,k),mark(i+1,a,k),mark(i+1,b,l),mark(i,b,l),c,mt);
      }
      m.tri(mark(i,.573,.067),mark(i+1,.573,.067),face(0,0,.066),'#385257',M.metal);
    }
    for(let j=0;j<12;j++){
      const i=n*j/12,w=j%3?.173:.294;
      m.quad(mark(i-w,.768,.102),mark(i,.842,.102),mark(i+w,.768,.102),mark(i,j%3?.678:.613,.102),'#f4dc9b',M.pcrys);
    }
    m.stem(face(0,0,.08),face(0,0,.176),.075,.061,HOME.copper,M.metal,8);
    const post=(a,b,w,t,c)=>m.cyl(x,y,z+a,z+b,w,t,c,M.metal,8);
    post(21.53,21.94,.351,.31,HOME.oxide);
    post(21.93,22.59,.33,.106,HOME.copper);
    post(22.58,26.712,.091,.063,seam);
    post(26.592,26.917,.164,.149,copper);post(26.915,27.293,.145,0,'#e6bf81');
    const sway=m.sway;m.sway=.486;
    const flag=(t,v)=>[x+.061+t*3.301,y-.72*t+.23*Math.sin(6.21*t),z+26.558-.419*t+.338*Math.sin(t*5.79)-v*(2.096-t*.673)];
    for(let i=0;i<11;i++){
      const a=i/11,b=(i+1)/11;
      for(const [u,v]of [[0,.5],[.5,1]]){
        const pinch=(t,h)=>h===.5?Math.min(t,.716):t;
        const at=(t,h)=>flag(pinch(t,h),h);
        if(a>=.716)m.tri(at(a,u===0?0:1),at(b,u===0?0:1),at(a,.5),'#a44c42',M.cloth);
        else m.quad(at(a,u),at(b,u),at(b,v),at(a,v),i===1||i===2?'#e2c48b':'#a44c42',M.cloth);
      }
    }
    m.sway=sway;
  }
  function towerCrown(m,r,z,o) {
    const [x,y,R]=r.c, [rise,clay,style]=crowns[r.id], snow=o.snow;
    const shadeTile=snow?'#ced6de':clay;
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
        // 防水压边进入半格厚的墙芯，到内壁还留约一掌。仅压入 .037 时，两个弦段中间会漏出窄缝。
        if(roomH(q)>roomH(r)+.1)end=Math.min(end,dist+WT*.331);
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
      const c=i%2?'#564133':'#73563f';
      m.quad(A,B,lower(.835,.027),lower(.165,.027),c,M.metal);
      m.tri(lower(.165,.027),lower(.835,.027),lower(.5,.213),c,M.metal);
      if(i%4===0 && !ray(i).flush && ray(i).end>R+.623){
        const low=P(i,R+.181,-.781),tip=P(i,eave-.081,-.184);
        beam(m,low,tip,.076,.115,HOME.dark);
        beam(m,P(i,eave-.297,-.401),tip,.086,.048,HOME.copper,M.metal);
      }
    }
    if(r.id==='cockpit')return pilotBell(m,P,eave,snow);
    if(ridges[r.id])return crossFrame(m,r,P,eave,z,snow);
    // 一道斜坡按实际弧长决定瓦垄密度。上排压在下排，瓦唇微拱，背阴檐口别再与向阳面同色。
    const pigment=g3.hex(shadeTile),aged=dye(pigment,g3.hex('#70765b'),snow?.031:.166);
    const collar=style==='spire'?12:8;
    const ribs=spire||vent;
    let band=0;
    for(let k=0;k<profile.length-1;k++) {
      const [t0,s0]=profile[k],[t1,s1]=profile[k+1];
      const r0=top+(eave-top)*s0,r1=top+(eave-top)*s1,z0=.42+rise*t0,z1=.42+rise*t1;
      // 雪季瓦垄上覆成片积雪，只在檐口透出一排瓦唇。
      const rows=Math.max(1,Math.round(Math.hypot(r0-r1,(z1-z0)*.408)/(snow?.976:.56)));
      const tier=(i,j,push=0,lift=0)=>P(i,r0+(r1-r0)*j/rows+push,z0+(z1-z0)*j/rows+lift);
      // 密封底层，不把高低接缝当作透光的孔。瓦面使用石灰细纹，避免世界坐标的整块假平瓦。
      for(let i=0;i<n;i++)m.quad(P(i,r0,z0),P(i+1,r0,z0),P(i+1,r1,z1),P(i,r1,z1),shade(clay,.613),M.flat);
      for(let j=0;j<rows;j++,band++){
        const rad=r0+(r1-r0)*j/rows;
        const count=snow&&band?(rad>4.6?34:rad>3.2?28:rad>2.25?24:16):rad>4.6?56:rad>3.2?40:rad>2.25?32:rad>1.18?20:12;
        const stride=n/count;
        const center=(i)=>stride*(i+(band%2===0?.5:0));
        const base=(i)=>tier(center(i),j,.042,.126);
        for(let i=0;i<count;i++){
          const rv=H(r.deg+band,i+63),gap=snow?.001:.003+rv*.009;
          const edge=(d,h)=>tier(center(i+d),j,.058,h);
          const a=edge(gap,.151),b=edge(.49,.085+.018*rv),c=edge(1-gap,.151);
          const e=tier(center(i+gap),j+1,.017,.056),d=tier(center(i+1-gap),j+1,.017,.056);
          const wear=H(i+r.deg*3,band+8),col=dye(pigment,aged,wear).map(x=>x*((snow?.923:.869)+rv*(snow?.08:.148)));
          const dark=col.map(x=>x*(snow&&band?.844:.697));
          // 下沿弧线的阴影留在陶土面，收口处只露细窄暖边。
          const l=dye(base(i),a,.058),h=dye(base(i+1),c,.058);
          l[2]-=.114;h[2]-=.114;
          m.tri(a,b,e,col,M.plaster);m.tri(b,c,d,col,M.plaster);m.tri(b,d,e,col,M.plaster);
          m.tri(a,b,l,dark,M.flat);m.tri(b,c,h,dark,M.flat);m.tri(b,l,h,dark,M.flat);
          if(wear>.756&&!snow){
            const p=dye(a,b,.026),t=dye(a,b,.761),q=dye(p,e,.043);
            p[2]+=.008;t[2]+=.008;q[2]+=.015;
            m.tri(p,t,q,dye(col,g3.hex('#e3c698'),.351),M.flat);
          }
        }
      }
      if(ribs)for(let i=0;i<collar;i++){
        // 铜棱跟随坡面收细，止于屋顶的排气座。
        const a=P(i*n/collar,r0+.079,z0+.197),b=P(i*n/collar,r1+.037,z1+.149);
        m.stem(a,b,.046,.034,spire?'#9d744e':'#476567',M.metal,5);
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
        if(r.flat&&!up){
          const top=Z[r.lv+1];
          if(PP.HIGHFRAME)PP.HIGHFRAME.terrace(m,r,top,o);
          else m.cyl(cu,cv,top-.35,top,rad+.4,rad+.4,'#9a7452',M.plank,28,true,'#b88a5a');
        }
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
  // 横纹坐标直接沿真实窄边、倒角和裁切面。长轴只选世界投影较长的一边取结疤频率。
  // 这里的板带会随平台整体旋转，不能再沿世界坐标多切一层假木缝。
  function milledRow(m,first,k,cross){
    const code=64.2+2*(k%32+(cross?32:0)),uv=[0,0,1,0,1,1];
    for(let j=first;j<m.w.length;j++){
      const index=Math.floor((j-first)/6),v=uv[(j-first)%6];
      const across=index===0?v*.038:index===1?.038+.924*v:.962+.038*v;
      m.w[j]=-code-across;
    }
  }
  // 收边条的首条边垂直于长边。保留板心内较窄的一段纹理，防止地板日晒细纹被压成十几道黑线。
  function milledRim(m,first,k,cross,beam=true){
    const code=64.2+2*(k%32+(cross?32:0)),uv=[0,1,1,0,1,0];
    for(let i=0;i<(beam?4:1);i++){
      const s=first+i*6,size=i%2?.072:.287,offset=[.551,.834,.157,.084][i];
      for(let j=0;j<6;j++)m.w[s+j]=-code-offset-size*uv[j];
    }
  }
  function patioRim(m,q,A,B,w,h,color,k){
    const first=m.w.length;
    beam(m,A,B,w,h,color);
    if(m.w.length!==first+36)return;
    const a=q.rot+Math.atan2(B[1]-A[1],B[0]-A[0]);
    milledRim(m,first,k,Math.abs(Math.sin(a))>Math.abs(Math.cos(a)));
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
      const y=b+k*.6+.005, Y=y+.59, col=o.snow?'#e5e8eb':['#b29d8a','#ac9880','#a79581','#998572','#ad967f'][k%5];
      const first=m.w.length;
      const plank=(s,t,h,H,color)=>m.quad(board(s,0,h),board(s,1,h),board(t,1,H),board(t,0,H),color,mat);
      plank(y,y+.022,.009,.084,shade(col,.862));
      plank(y+.022,Y-.022,.084,.084,col);
      plank(Y-.022,Y,.084,.009,shade(col,.926));
      if(!o.snow)milledRow(m,first,k+(q.read?5:18),Math.abs(Math.sin(q.rot))>Math.abs(Math.cos(q.rot)));
    }
    const edge=(x,X,y,z)=>patioRim(m,q,[x,y,z],[X,y,z],.086,.032,HOME.wood,y<v?3:28);
    edge(low[0],low[1],b+.086,.094);
    edge(high[0],high[1],d-.086,.094);
    // 两个圆屋的门洞与斜切木台相接。沿真实扇段向内伸入门槛，内高归零。
    const room=q.read?RM.dining:RM.kitchen,n=RSEG(room);
    const join=i=>{
      const a=2*Math.PI*i/n, r=room.c[2]-.047;
      return toL(q,room.c[0]+Math.cos(a)*r,room.c[1]+Math.sin(a)*r);
    };
    const opened=i=>{
      const k=(i+n)%n;
      return ringGap(room,k)&&Math.max(join(k)[1],join(k+1)[1])<=d+1.48;
    };
    for(let i=0;i<n;i++){
      if(!opened(i))continue;
      // 圆厅与外平台斜交。踏步的外边沿两侧各多托一根门柱，收住从斜向俯看时两侧露出的草地尖角。
      const pad=(j,delta)=>{
        const A=join(j),B=join(j+delta);
        if(!delta)return A;
        const k=Math.min(1,1.021/Math.max(.01,Math.abs(B[0]-A[0])));
        return A.map((v,index)=>v+(B[index]-v)*k);
      };
      const left=!opened(i-1),right=!opened(i+1);
      const [x,y]=pad(i,left?-1:0),[X,Y]=pad(i+1,right?1:0);
      const tan=q.read?'#a37858':'#aa967d';
      m.quad([x,d-.031,.124],[X,d-.031,.124],[X,Y,.026],[x,y,.026],tan,q.read?M.plank:M.stone);
      for(const [a,b,outer] of [[x,y,left],[X,Y,right]])if(outer){
        m.quad([a,d,-.5],[a,b,-.5],[a,b,.026],[a,d,.124],HOME.wood,M.plank);
        beam(m,[a,d+.017,.122],[a,b,.031],.042,.022,HOME.honey);
      }
      beam(m,[x,d+.017,.141],[X,d+.017,.141],.043,.029,HOME.copper,M.metal);
    }
    if(q.read)patioRim(m,q,[low[1],b,.088],[high[1],d,.088],.114,.034,HOME.honey,2);
    else patioRim(m,q,[c,b,.088],[c,d,.088],.093,.034,HOME.honey,17);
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
      // 扶手用一短一长两片木料压成，书封平搁在宽面。端头收成圆弧。
      box(x-.124,-.616,x+.124,.638,3.071,3.254,HOME.wood);
      box(x-.142,-.616,x+.142,.669,3.216,3.289,HOME.honey);
      m.cyl(X+x,Y-dir*.616,z+3.072,z+3.256,.121,.124,HOME.wood,M.plank,10);
      m.cyl(X+x,Y-dir*.616,z+3.214,z+3.29,.142,.142,HOME.honey,M.plank,10);
      for(const h of [2.933,3.026]){
        m.cyl(X+x,Y-dir*.568,z+h,z+h+.042,.136,.132,HOME.copper,M.metal,8);
      }
      beam(m,p(x,-.388,3.105),p(x,-.552,2.468),.064,.092,HOME.wood);
    }
    box(-w,-.654,w,.669,1.694,1.986,HOME.wood);
    box(-w+.054,-.685,w-.054,-.629,1.895,2.049,HOME.honey);
    const col=read?'#738c8c':roof?'#ae765f':'#708798';
    const seam=read?'#ba9d75':roof?'#7b5347':'#495765';
    softPillow(m,(x,y,h)=>p(x*dir,y,h),-w+.231,-.721,w-.231,.514,1.961,2.416,col,
      {seed:seat.id*.188,flat:.827,seam,segments:24});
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
      const depth=roof?.168:.212;
      // 三片带滚边的靠垫随拱背升降。包布扣把棉絮压进坐褥，扣眼留一圈深线。
      const width=(2*w-.466)/3;
      for(const j of [-1,0,1]){
        const h0=2.379,h1=4.349+(j===0?.242:.014*j);
        const mid=(h0+h1)*.5,tone=shade(col,j<0?.984:j>0?1.036:1);
        const quilt=(x,h,d)=>{
          const f=(x/(width*.5))**2+((h-mid)/.94)**2;
          return p(dir*(x+j*width),.496-d+.25*d*Math.exp(-9*f),h);
        };
        softPillow(m,quilt,-width*.491,h0,width*.491,h1,0,depth,tone,
          {seed:j+id,flat:.62,seam,segments:16});
        const [x,y,h]=quilt(0,mid,depth);
        m.stem([x,y+dir*.044,h],[x,y-dir*.034,h],.073,.059,shade(tone,.645),M.cloth,8);
        m.ball(x,y-dir*.03,h,.049,.098,'#c4a474',M.flat,4,7);
      }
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
  function blossomTrail(m,o,path,n,seed,eave=0){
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
          // 两条走道上方的侧枝先沿檐伸出，再垂向廊外。靠柱两端仍可留长花序。
          const spread=eave&&t>.054&&t<.942;
          const l=spread?Math.max(.348,(b[2]-9.439-.116*H(seed,k))*.952):1.297+.818*H(seed,k+91);
          const lean=spread?(k%2?1:-1)*(.498+.374*H(seed,k+91)):.16;
          const point=(f,r=0,theta=0)=>{
            const bow=spread?f*(1-f):0;
            return [b[0]+lean*(f+.73*bow)+r*Math.cos(theta),
              b[1]+(spread?eave*(.327*f+.462*bow):.097*f)+r*Math.sin(theta),b[2]-l*(f-.537*bow)];
          };
          if(spread){
            m.stem(b,point(.38),.032,.026,'#668551',M.flat,4);
            m.stem(point(.38),point(.951),.027,.016,'#6c9053',M.flat,4);
          }else m.stem(b,point(.951),.032,.016,'#668551',M.flat,4);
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
      blossomTrail(m,o,t=>p(l-.24+(r-l+.48)*t,y+f*(.218+.104*Math.sin(t*23)),10.109+.254*Math.cos(t*14)),17,f+6,f);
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
    const [x,y]=mastFoot();
    m.cyl(x,y,3.404,8.282,.103,.082,HOME.dark,M.plank,8);
    for(const z of [3.416,5.768,7.391])m.cyl(x,y,z,z+.153,z<4?.119:.147,z<4?.116:.137,HOME.copper,M.metal,8);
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
    const col=['#a67d59','#bd8f62','#ab805c','#b08761','#ad8461'];
    for(let k=0;k<steps;k++){
      const y=start+pitch*k+.006,Y=y+pitch-.012;
      const wood=col[(k*3+q.id.length)%5], c=o.snow?shade('#e5e8eb',.967+H(k,19)*.033):wood;
      const mat=o.snow?M.snow:M.plank;
      const x=lo+.112,X=hi-.112;
      const first=m.w.length;
      panel(x,X,y,y+.021,.021,.081,shade(c,.85),mat);
      panel(x,X,y+.021,Y-.021,.081,.081,c,mat);
      panel(x,X,Y-.021,Y,.081,.021,shade(c,.89),mat);
      if(!o.snow)milledRow(m,first,k,cross);
      if(k%2===0&&!o.snow) for(const u of [x+.19,X-.19]){
        const [px,py,pz]=point(u,(y+Y)/2,.091);
        const pin=t=>[px+Math.cos(t)*.036,py+Math.sin(t)*.036,pz];
        for(let j=0;j<6;j++)m.tri([px,py,pz],pin(j*Math.PI/3),pin((j+1)*Math.PI/3),'#604536',M.metal);
      }
    }
    for(const x of [lo+.05,hi-.05]){
      panel(x-.05,x+.05,start,end,.091,.091,HOME.wood,M.plank);
      milledRim(m,m.w.length-6,x<hi-.3?4:26,!cross,false);
      panel(x-.017,x+.017,start,end,.097,.097,HOME.copper,M.metal);
    }
  }
  const railLip=q=>q.r[1]+.131;
  const mastFoot=()=>[seaview.r[2]-.106,railLip(seaview)];
  // 每个转角只有一个承重柱心。两座露台在各自的局部坐标里裁边，
  // 栏杆则先还原到世界坐标再接合，斜接、直角、两种高度都共用同一个柱头。
  function shoreLayout(){
    const [a,,c]=MD.dock.r, west=a+.12, east=c-.12;
    const X=MD.walk2.r[2]-.12,Y=MD.walk1.r[3]-.12;
    const near=[east,Y], far=[X,Y];
    const lip=railLip;
    const seam=q=>toW(q,patioEdge(q,lip(q))[q.read?1:0],lip(q));
    const elbow=seam(bower);
    const vane=toW(seaview,...mastFoot());
    const slope=Math.cos(seaview.rot)/Math.sin(seaview.rot);
    const knee=[X,vane[1]-(X-vane[0])*slope];
    const rose=toW(bower,bower.r[0]+.106,lip(bower));
    // 北岸来路正对花架的中间。栏杆在踏步外留出双人宽的过门，内侧柱不动。
    const end=toW(bower,bower.r[0]+.106,bower.r[3]-4.775);
    const runs=[
      [[west,46.31],[west,46.95],3.07], [[east,46.31],[east,48.02],3.07],
      [[west,50.17],[west,56.22],3.07], [[east,56.22],near,3.07],
      // 潮汐线的桥口在沿岸栈道上。开口两端就是桥栏的起柱，不能再铺一根拦腰横杆。
      [near,[31.92,Y],2.69], [[35.08,Y],far,2.69], [far,knee,2.69], [knee,vane,3.22],
      [vane,elbow,3.22], [elbow,rose,3.22], [rose,end,3.22]
    ];
    return {runs,vane};
  }

  function shoreRails(m){
    const {runs,vane}=shoreLayout(),posts=new Map();
    for(const [A,B,h] of runs){
      for(const key of [A,B])posts.set(key,Math.max(posts.get(key)||0,h));
      boardRail(m,A,B,h);
    }
    for(const [key,h] of posts){
      const [x,y]=key;
      // 八角木柱与铜套同一截面，折边与木料之间不再露出方角。
      const section=(r,z)=>Array.from({length:8},(_,i)=>{
        const a=(i+.5)*Math.PI/4;
        return [x+r*Math.cos(a),y+r*Math.sin(a),z];
      });
      let prev=section(.153,.012);
      const rim=(r,z,c,mt=M.metal)=>{
        const ring=section(r,z);
        for(let i=0;i<8;i++){const j=(i+1)%8;m.quad(prev[i],prev[j],ring[j],ring[i],c,mt);}
        prev=ring;
      };
      rim(.153,.193,HOME.oxide);
      rim(.139,.413,HOME.oxide);
      rim(.128,.455,'#68645b');
      rim(.123,h-.231,'#926246',M.plank);
      rim(.143,h-.18,HOME.dark);
      rim(.143,h+.098,HOME.oxide);
      // 柱头顺着年轮削成木帽。靠近手的一侧浅亮，雨水沿外圈滴下。
      const grain=H(x,y);
      const cap=grain<.34?'#7a5744':grain<.67?'#946c51':'#856046';
      rim(.148,h+.144,'#62564b');
      rim(.141,h+.197,'#6f5241',M.plank);
      if(key===vane)rim(.103,h+.229,HOME.oxide);
      else{
        rim(.119,h+.237,cap,M.plank);
        rim(.061,h+.269+.022*grain,'#a47d5d',M.plank);
        for(let i=1;i<7;i++)m.tri(prev[0],prev[i],prev[i+1],cap,M.plank);
      }
    }
  }

  function boardRail(m,[x,y],[X,Y],h) {
    const len=Math.hypot(X-x,Y-y),dx=(X-x)/len,dy=(Y-y)/len;
    const n=Math.max(1,Math.round(len/1.6)),span=len/n;
    const p=(t,w,z)=>[x+dx*t-dy*w,y+dy*t+dx*w,z];
    // 扶手侧面留一道凹线，磨亮的上缘倒圆。两端埋入柱心，接头藏在铜套下。
    const shape=[[-.077,-.336],[.077,-.336],[.084,-.128],[.098,-.096],
      [.098,.024],[.076,.072],[-.076,.072],[-.098,.024],[-.098,-.096],[-.084,-.128]];
    const col=[HOME.dark,'#724934',HOME.dark,'#9e6a42','#c2905d',
      '#c49465','#c2905d','#9e6a42',HOME.dark,'#724934'];
    for(let i=0;i<shape.length;i++){
      const [w,z]=shape[i],[W,Z]=shape[(i+1)%shape.length];
      m.quad(p(.044,w,h+z),p(.044,W,h+Z),p(len-.044,W,h+Z),p(len-.044,w,h+z),col[i],M.plank);
    }
    for(let i=0;i<n;i++){
      const t=i*span;
      if(i){
        beam(m,p(t-.067,0,(h-.284)/2),p(t+.067,0,(h-.284)/2),.066,(h-.343)/2,HOME.wood);
        // 铜箍挡住绳孔两侧，柱脚包铁。
        for(const [z,height,c] of [[.212,.155,HOME.oxide],[h-1.103,.099,'#97724b']]){
          beam(m,p(t-.072,0,z),p(t+.072,0,z),.072,height,c,M.metal);
        }
      }
      // 麻绳穿过柱身。用同一截面逐段放样，按跨度下垂，短跨不再垂成尖角。
      const sag=Math.min(.348,.213*span);
      let last;
      for(let j=0;j<=6;j++){
        const f=j/6,s=t+span*f,z=h-1.103-sag*4*f*(1-f);
        const ring=[p(s,0,z-.065),p(s,.026,z),p(s,0,z+.065),p(s,-.026,z)];
        if(last)for(let k=0;k<4;k++){
          const b=(k+1)%4;
          m.quad(last[k],last[b],ring[b],ring[k],k===1||k===2?'#bea073':'#8e714b',M.cloth);
        }
        last=ring;
      }
    }
  }
  // 灯罩、灯骨留在静态网格。切换时只有里面的蜜蜡灯芯重建。
  function lantern(m,u,v,z,r,h){
    const collar=(y0,y1,b,t,col,cap=false)=>m.cyl(u,v,z+y0,z+y1,r*b,r*t,col,M.metal,6,cap);
    collar(-h-.313,-h-.09,.26,1.08,HOME.oxide);
    collar(-h-.09,-h+.04,1.08,1.08,'#705448',true);
    collar(h-.04,h+.06,1.21,1.24,'#6f6253',true);
    collar(h+.06,h+.24,1.24,.73,'#5d4540');
    collar(h+.24,h+.43,.73,.25,'#69534a');
    collar(h+.42,h+.52,.25,.25,HOME.copper,true);
    for(let j=0;j<6;j++){
      const a=j*Math.PI/3,c=r*Math.cos(a),s=r*Math.sin(a);
      m.stem([u+c*.96,v+s*.96,z-h],[u+c*1.115,v+s*1.115,z+h],.018,.023,HOME.dark,M.metal,4);
      const q=(t,k)=>{
        const theta=a+t*Math.PI/3,d=r*(1.096+.108*k);
        return [u+Math.cos(theta)*d,v+Math.sin(theta)*d,z+h*k];
      };
      // 锻铁卷角收住上缘，既不挡住玻璃也能看到灯芯明灭。
      m.quad(q(0,.785),q(.32,.882),q(.46,.987),q(0,.976),HOME.dark,M.metal);
      m.quad(q(1,.785),q(.68,.882),q(.54,.987),q(1,.976),HOME.dark,M.metal);
    }
  }
  function lampPost(m,u,v,i){
    m.pk(PK.lamp+i);
    if(i<2){
      const bend=[[0,5.79],[.18,6.057],[.39,6.128],[.503,6.063],[.498,5.991]];
      for(let k=1;k<bend.length;k++){
        const A=bend[k-1],B=bend[k];
        m.stem([u,v+A[0],A[1]],[u,v+B[0],B[1]],.043,.041,HOME.dark,M.metal,6);
      }
      m.stem([u,v-.16,6.53],[u,v+.381,6.14],.036,.036,'#a6774c',M.metal,5);
      m.cyl(u,v+.498,5.923,6.027,.063,.091,HOME.copper,M.metal,8);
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
  // 岛内的短承台只托住木板，避免长桩伸入岩下泉潭。
  function dockBase(q,x,y,bottom){
    const [u,v]=toW(mFrame(q),x,y);
    return CITY?.inBasin(u,v,0)?-1.05:bottom;
  }
  function modules(m, cut, o) {
    const Pt=P2();
    for (const q of MODS) { if (!showLv(cut, q.lv)) continue; const z = Z[q.lv];
      inFrame(m, mFrame(q), () => {
        const [a, b, c, d] = q.r;
        if (q.kind === 'dock') { // 码头：木板铺面，桩子插进水里 / 岩顶，两边栏杆（东侧接栈道），西边石阶通往温室外的草坡
          boardedWalk(m,q,o,.6);
          for (let v = b + 1; v < d; v += 2.6) for (const u of [a + 0.25, c - 0.25]) m.cyl(u, v, dockBase(q,u,v,-14), z - 0.6, 0.28, 0.28, '#5a4030', M.plank, 8);
        }
        if (q.kind === 'walk') { boardedWalk(m,q,o,.5);
          for (let u = a + 0.6; u < c; u += 2.4) for (const v of [(q.id==='walk2'?walkJoinY(u):b)+.31,d-.31]) m.cyl(u, v, dockBase(q,u,v,-8), z - 0.5, 0.22, 0.22, '#5a4030', M.plank, 7);
        }
        if(q.kind==='patio'){
          patioFloor(m,q,o);
          patioGarden(m,q,o);
        }
      });
    }
    // 小院上的东西（世界坐标）
    if (showLv(cut, 1)) {
      shoreRails(m);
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
  // 真实床罩。沿十八块填棉布间的绗线收紧，近肩的一层另翻回来。
  // 与盖到身上的被子共用茜草、杏与棉白。四边包缝、底面和顶片用同一圈顶点。
  // 一套床与灯柜共用实木的分格、削角和木栓。按朝向铺纹，木芯只在退让的细边露出来。
  function chamberOak(m,P,B,CY,pad){
    const {cos,sin,PI}=Math;
    const walnut='#684839',rim='#925f45',cut='#bb906a',shadeWood='#50372e';
    const grain=(a,b,c,d,color,axis,key)=>{
      const start=m.w.length;
      m.quad(a,b,c,d,color,M.plank);
      const uv=64.242+2*(axis+(key%31));
      for(let j=0;j<6;j++)m.w[start+j]=-uv-(j===1||j===2||j===4?.865:0);
    };
    // 三层收进的镶板。前缘磨光，里沿背光，下面有通长的牙板接四只木脚。
    const panel=(p,A,C,y,Y,depth,key,board,axis)=>{
      const row=(u,v,h)=>[p(A+u,y+v,h),p(C-u,y+v,h),p(C-u,Y-v,h),p(A+u,Y-v,h)];
      const border=row(0,0,-.004),arris=row(.021,.046,depth),inside=row(.056,.121,depth*.326);
      for(let i=0;i<4;i++){
        const j=(i+1)%4;
        m.quad(border[i],border[j],arris[j],arris[i],[walnut,rim,cut,rim][i],M.flat);
        m.quad(arris[i],arris[j],inside[j],inside[i],[rim,walnut,shadeWood,walnut][i],M.flat);
      }
      const [a,b,c,d]=inside;
      if(axis===64)grain(a,b,c,d,board,64,key);
      else grain(a,d,c,b,board,axis,key);
    };
    const tack=(p,y,h,d,size)=>{
      const at=i=>p(y+size*cos(i*PI/3),h+size*2.31*sin(i*PI/3),d-.004);
      for(let i=0;i<6;i++)m.tri(at(i),at(i+1),p(y,h+.006,d+.018),i===1?'#b1916d':i>2?'#5f4230':'#896044',M.flat);
    };
    for(const x of [2.557,4.881])for(const y of [-2.14,1.32]){
      CY(x,y,0,.184,.119,.106,walnut,M.plank,7);
      CY(x,y,.172,.251,.105,.129,rim,M.plank,7);
      CY(x,y,.242,.496,.131,.092,shadeWood,M.plank,7);
    }
    B(2.431,-2.277,4.977,1.449,.444,1.188,walnut,M.plank);
    B(2.413,-2.296,4.987,1.478,.393,.506,shadeWood,M.plank);
    B(2.399,-2.297,5.003,1.485,1.102,1.219,rim,M.plank);
    const front=(u,h,d)=>P(2.431-d,u,h);
    for(let i=0;i<5;i++)panel(front,-2.209+i*.72,-1.54+i*.72,.544,1.073,.042,i+4,shade(walnut,1.042+.172*H(i,17)),32);
    for(const side of [-1,1]){
      const y=side<0?-2.277:1.449,edge=(u,h,d)=>P(u,y+d*side,h);
      for(let i=0;i<3;i++)panel(edge,2.484+i*.805,3.241+i*.805,.541,1.069,.046,i+6,shade(walnut,1.15+.097*H(i,side)),0);
      for(const x of [2.463,4.899])tack(edge,x,.809,0,.026);
      tack(front,y-side*.035,.839,0,.024);
    }
    // 凹进的背板和向上抽长的三瓣浅雕。床柱落在床帮以内，倚靠处不露钉头。
    const back=(u,h,d)=>P(5.001-d,u,h),mid=-.399;
    B(4.993,-2.197,5.093,1.407,.416,4.574,shadeWood,M.plank);
    B(4.941,-2.193,5.11,1.409,1.158,2.627,walnut,M.plank);
    const step=.848;
    for(let k=0;k<4;k++){
      const v=mid+step*(k-1.5),tone=['#85583f','#764d39','#855540','#835741'][k];
      const curved=(u,h,d)=>back(u,h,d+.011);
      panel(curved,v-.412,v+.412,2.445,4.535,.042,13+k,tone,64);
      // 门廊尖拱的轮廓在这里收成花萼，不重复雕满整张板。
      const ridge=(u,h,d)=>back(v+u,h,.032+d);
      for(const side of [-1,1]){
        let prev=null;
        for(const [x,y,wd] of [[0,4.314,.051],[.122,4.156,.045],[.246,4.043,.041],[.298,3.865,.034],[.302,3.125,.021],[.293,2.765,.017]]){
          const row=[ridge(side*x,y,.018),ridge(side*(x+wd),y,.002),ridge(side*(x+wd*1.27),y,-.01)];
          if(prev){
            m.quad(prev[0],row[0],row[1],prev[1],shade(tone,side===1?1.301:1.173),M.flat);
            m.quad(prev[1],row[1],row[2],prev[2],shade(tone,.633),M.flat);
          }
          prev=row;
        }
      }
      for(const s of [-1,0,1]){
        const tip=ridge(s*.207,s===0?3.951:3.637,-.009);
        const low=ridge(.003,3.039,-.009);
        const L=ridge(s*.109-(s?.031:.069),s===0?3.642:3.448,-.011);
        const R=ridge(s*.109+(s?.031:.069),s===0?3.642:3.448,-.011);
        const vein=ridge(s*.132,s===0?3.614:3.414,.031);
        m.tri(low,L,vein,shade(tone,.891),M.flat);m.tri(vein,L,tip,shade(tone,1.216),M.flat);
        m.tri(tip,R,vein,shade(tone,1.316),M.flat);m.tri(vein,R,low,shade(tone,.783),M.flat);
      }
    }
    // 檐顶的木条依次上抬，榫肩越过两端柱子。压边在中间最亮。
    let last=null;
    for(let i=0;i<=12;i++){
      const u=(i-6)/6,y=mid+1.814*u,L=.425*(1-u*u)**2;
      const row=[[4.45,.035],[4.56+L,.049],[4.652+L,.095],[4.725+L,.105],[4.814+L,.073],[4.814+L,-.122],[4.45,-.118]]
        .map(([h,d])=>back(y,h,d));
      if(last)for(let j=0;j<row.length;j++){
        const l=(j+1)%row.length;
        grain(last[j],last[l],row[l],row[j],[shadeWood,walnut,rim,cut,rim,walnut,shadeWood][j],32,20+j);
      }
      last=row;
    }
    for(const y of [mid-1.782,mid+1.782]){
      const x=5.;
      B(4.914,y-.097,5.123,y+.097,.035,4.88,walnut,M.plank);
      for(const [h,H,r,R,col] of [[.008,.344,.115,.099,shadeWood],[2.438,2.56,.112,.121,rim],
        [4.413,4.596,.103,.13,rim],[4.594,4.87,.131,.132,shadeWood],[4.865,4.933,.131,.11,cut],
        [4.931,5.012,.105,.061,walnut],[5.009,5.136,.059,.114,rim],[5.135,5.228,.115,.097,rim],
        [5.226,5.378,.098,.017,walnut]]){
        CY(x,y,h,H,r,R,col,M.plank,7);
      }
      tack(back,y,4.123,.087,.031);
    }
    pad(2.425,-2.267,4.986,1.464,1.166,1.87,'#e4ceac');
    madderCover(m,P);
    softPillow(m,P,3.666,-2.302,4.023,1.485,1.986,2.344,'#d7926c',{seam:'#954e40',flat:.811});
    softPillow(m,P,4.042,-1.977,4.894,-.347,1.807,2.684,'#f0e2ce',{seam:'#a98065',seed:-2.31,sink:.116});
    softPillow(m,P,4.042,-.196,4.894,1.35,1.807,2.684,'#ebd8bb',{seam:'#a98065',seed:2.31,sink:.096});
    m.pk(0);
    // 窗边只有一张灯柜，柜脚落地。两个下垂的锻铁拉环都穿在自己的木座上。
    const v=-3.012,face=(u,h,d)=>P(3.531-d,u,h);
    for(const a of [-1,1])for(const b of [-1,1])CY(3.907+.284*a,v+.396*b,.0,.352,.067,.087,shadeWood,M.plank,6);
    B(3.531,v-.494,4.291,v+.494,.28,2.098,walnut,M.plank);
    B(3.507,v-.512,4.307,v+.512,.17,.302,shadeWood,M.plank);
    B(3.493,v-.537,4.32,v+.537,2.068,2.221,rim,M.plank);
    B(3.477,v-.546,4.341,v+.546,2.184,2.275,'#976a4b',M.plank);
    for(const [k,h] of [.769,1.61].entries()){
      panel(face,v-.442,v+.443,h-.391,h+.395,.051,k+2,k?'#925f46':'#86563e',32);
      const pin=face(v,h+.071,.094);
      m.stem(face(v,h+.071,.009),pin,.032,.026,'#57443b',M.metal,6);
      const loop=i=>face(v+.069*sin(i*PI/5),h-.056+.145*cos(i*PI/5),.079+.009*sin(i*PI/5));
      for(let i=0;i<10;i++)m.stem(loop(i),loop(i+1),.011,.011,i<4?'#876958':'#534742',M.metal,4);
    }
  }
  function madderCover(m,P){
    const {min,max,sin,cos,PI}=Math;
    const w=12,h=24,dy=3.801/h,dx=1.624/w;
    const dye=['#85473e','#a35648','#bb7056','#b2604d','#af6156','#b05b4c'];
    const edge='#d5a57d';
    const sheet=Array.from({length:h+1},(_,j)=>Array.from({length:w+1},(_,i)=>{
      const x=2.397+dx*i,y=-2.31+dy*j;
      const u=min(i,w-i),v=min(j,h-j),rim=min(u,v);
      const end=(u===0&&v===0),seam=i%4===0||j%4===0;
      const fold=sin(i*1.17+.401*j)+.72*cos(.561*i-.856*j);
      // 躺卧处靠近承托面，外侧自由蓬起。离肩处朝外翻回，不掩住枕头。
      const pressed=1-min(1,max(0,(y+.634)*2));
      const drop=.054*(rim===0)+.018*(rim===1);
      const fill=sin(i*.25*PI)**2*sin(j*.25*PI)**2;
      const lift=2.226+.021*pressed+(.041-.014*pressed)*fill+.011*fold-.021*seam-drop;
      const X=x+(.009*fold+(end?.065:0))*(i===0?1:i===w?-1:0);
      const Y=y+(.014*fold+(end?.075:0))*(j===0?1:j===h?-1:0);
      const z=lift+(i===w?.06:0);
      return {p:P(X,Y,z),n:null,X,Y,z};
    }));
    for(let j=0;j<=h;j++)for(let i=0;i<=w;i++){
      const a=sheet[j][i],L=sheet[j][max(0,i-1)],R=sheet[j][min(w,i+1)];
      const T=sheet[max(0,j-1)][i],B=sheet[min(h,j+1)][i];
      a.n=point3((L.z-R.z)/((R.X-L.X)*2.45)+(i===0?-.806:i===w?.809:0),
        (T.z-B.z)/((B.Y-T.Y)*2.45)+(j===0?-.82:j===h?.81:0),1);
    }
    const loop=[];
    for(let j=0;j<h;j++)for(let i=0;i<w;i++){
      const a=sheet[j][i],b=sheet[j][i+1],c=sheet[j+1][i+1],d=sheet[j+1][i];
      const ix=Math.floor(i/4),iy=Math.floor(j/4),col=dye[1+(ix*3+iy*4)%5];
      const tone=(u,v)=>{
        const gather=(u%4===0||v%4===0);
        const light=.918+.054*sin(u*.722+v*.383)+.094*H(u-6,v+80);
        const selvage=min(u,v,w-u,h-v);
        return shade(selvage===0?dye[0]:selvage===1?edge:col,light*(gather?.858:1.04));
      };
      const A=tone(i,j),B=tone(i+1,j),C=tone(i+1,j+1),D=tone(i,j+1);
      m.triN(a.p,b.p,c.p,a.n,b.n,c.n,A,B,C,M.cloth);
      m.triN(a.p,c.p,d.p,a.n,c.n,d.n,A,C,D,M.cloth);
      // 针脚嵌在相邻的两片三角形上，布弯向床沿时仍贴合。布心留一圈四瓣杏花。
      const stitch=(a,b,c,t,u,v)=>{
        const p=a.p.map((x,k)=>x+(b.p[k]-x)*t+(c.p[k]-x)*u);
        p[2]+=v;return p;
      };
      if(i%4===0||j%4===0){
        const side=i%4===0?d:b;
        const t=stitch(a,side,c,.139,0,.008),u=stitch(a,side,c,.709,0,.008);
        m.quad(t,u,stitch(a,side,c,.674,.043,.009),stitch(a,side,c,.11,.044,.009),'#cd9067',M.flat);
      }
      const r=i%4,s=j%4;
      if((r===1||r===2)&&(s===1||s===2)){
        const O=r===1?s===1?c:b:s===1?d:a;
        // 同样长的一根针落在经、纬两边，穿过三角形公共边时把一瓣拆成两半。
        // 长度随这朵花的四次落针微变，两半沿瓣脉逐点相合，布面起伏时不翘起。
        const k=(ix+3*iy)*9,tone=H(k,134),span=.81+.147*H(k+2*r+s,117);
        const base=.061,reach=span*.489;
        const left=shade(iy%2?'#e8c29b':'#efd3a8',.92+.119*tone);
        const right=shade(iy%2?'#cf936b':'#d39c73',.951+.095*tone);
        const half=(L,R,across,shade)=>{
          const at=(u,v,h=.009)=>stitch(O,L,R,across?u-v:u,v,h);
          const start=at(base,base),side=at(.376*span,.128*span),end=at(.498*span,.299*span);
          const tip=at(reach,reach),vein=at(.31*span,.31*span,.016);
          m.tri(start,side,vein,shade,M.flat);
          m.tri(vein,side,end,shade,M.flat);
          m.tri(vein,end,tip,shade,M.flat);
        };
        if(r===s){
          const other=O===c?a:c;
          half(b,other,true,left);half(d,other,true,right);
        }else{
          half(a,c,false,right);half(c,a,false,left);
        }
      }
    }
    for(let i=0;i<w;i++)loop.push(sheet[0][i]);
    for(let j=0;j<h;j++)loop.push(sheet[j][w]);
    for(let i=w;i>0;i--)loop.push(sheet[h][i]);
    for(let j=h;j>0;j--)loop.push(sheet[j][0]);
    const ctr=P(3.221,-.387,1.519);
    const rolled=loop.map(({p,X,Y,z},i)=>{
      const t=.015*sin(.969*i),u=3.209-X,v=-.404-Y;
      return [p,P(X-.022*u,Y-.018*v,z-.115),P(X-.017*u,Y-.011*v,1.721+t),P(X+.087*u,Y+.05*v,1.519)];
    });
    for(let i=0;i<loop.length;i++){
      const a=rolled[i],b=rolled[(i+1)%loop.length];
      for(let j=0;j<3;j++)m.quad(a[j],a[j+1],b[j+1],b[j],j===0?edge:j===1?'#a35b4d':'#804638',M.cloth);
      m.tri(b[3],a[3],ctr,'#7f463b',M.cloth);
    }
  }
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
    const point=(i,k,d)=>[x+Math.cos(i*Math.PI/6)*radius*k,y+Math.sin(i*Math.PI/6)*radius*k,height+d];
    for(let i=0;i<12;i++){
      const glow=lit?(i%2?'#e6b973':'#ebc284'):(i%2?'#caa778':'#d8b98c');
      m.tri([x,y,height-.145],point(i,.886,.061),point(i+1,.886,.061),glow,lit?M.glow:M.flat);
      m.quad(point(i,.843,.036),point(i+1,.843,.036),point(i+1,1.007,.047),point(i,1.007,.047),HOME.dark,M.metal);
      if(i%2===0)m.quad(point(i,.176,-.125),point(i-.126,.463,-.062),point(i,.853,.035),
        point(i+.126,.463,-.062),HOME.copper,M.metal);
    }
    m.cyl(x,y,height-.206,height-.112,.069,.088,HOME.oxide,M.metal,6);
  }
  // 和门侧同一把拨片。罩与架取同一个截面，壁灯被剖开时也能留下床边灯。
  const nightLamp={id:448,room:ROOMS.indexOf(RM.bedroom),x:3.841,y:-3.012};
  nightLamp.at=lp('bedroom',nightLamp.x,nightLamp.y);
  function bedsideLamp(m,on){
    const [u,v]=nightLamp.at,z=Z[RM.bedroom.lv];
    const p=(i,r,h)=>[u+r*Math.cos(i*Math.PI/6),v+r*Math.sin(i*Math.PI/6),z+h];
    const body='#435957',iron='#56473e',dark='#463936',rim='#956c50';
    m.pk(nightLamp.id);
    if(on==null){
      // 涂釉灯盏、底托和窄颈。底盘收回桌缘以内，下面和深色木座相接。
      m.cyl(u,v,z+2.268,z+2.356,.214,.24,iron,M.metal,7);
      const profile=[[.224,2.338],[.229,2.436],[.164,2.619],[.088,2.678],[.088,2.735],[.281,2.759],[.293,2.843]];
      for(let i=0;i<12;i++){
        for(let j=0;j+1<profile.length;j++){
          const a=profile[j],b=profile[j+1];
          const col=[dark,body,'#647774',dark,iron,rim][j];
          m.quad(p(i,...a),p(i+1,...a),p(i+1,...b),p(i,...b),col,j<3?M.flat:M.metal);
        }
        m.tri(p(i,.293,2.843),p(i+1,.293,2.843),p(i,0,2.842),iron,M.metal);
        if(i%3===0)m.stem(p(i,.269,2.797),p(i,.223,3.565),.017,.014,iron,M.metal,5);
        m.quad(p(i,.233,3.489),p(i+1,.233,3.489),p(i+1,.224,3.558),p(i,.224,3.558),iron,M.metal);
        m.quad(p(i,.224,3.558),p(i+1,.224,3.558),p(i+1,.078,3.692),p(i,.078,3.692),i%3===0?rim:dark,M.metal);
      }
      m.cyl(u,v,z+3.677,z+3.749,.078,.071,iron,M.metal,7);
    }else{
      const upper=on?'#f5d6a2':'#bf9e79',lower=on?'#ffe4ba':'#edd3ac';
      for(let i=0;i<12;i++){
        const a=p(i,.263,2.832),b=p(i+1,.263,2.832),c=p(i+1,.207,3.536),d=p(i,.207,3.536);
        const angle=(i+.5)*Math.PI/6,N=point3(Math.cos(angle),Math.sin(angle),.21),mat=on?M.glow:M.cloth;
        m.triN(a,b,c,N,N,N,lower,lower,upper,mat);
        m.triN(a,c,d,N,N,N,lower,upper,upper,mat);
      }
    }
    m.pk(0);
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
  // 软枕、靠包与厚坐垫用同一个封闭表面。底部与座面相接，褶子收进原来的占地，
  // 顶面始终不超过 z1。P 使用本房间的坐标变换，flat 越大承托面越宽。
  function softPillow(m,P,x0,y0,x1,y1,z0,z1,color,options={}){
    const {sin,cos,abs,sign,PI}=Math,flat=Math.max(0,Math.min(1,options.flat??.32));
    const seed=options.seed??(x0*1.11+y0*3.2),seam=options.seam||shade(color,.762);
    const n=4*Math.max(3,Math.round((options.segments||20)/4)),h=z1-z0;
    const ux=(x1-x0)*.5,uy=(y1-y0)*.5,x=x0+ux,y=y0+uy;
    const power=t=>sign(t)*abs(t)**(.496-.247*flat);
    const ring=[
      [.756,0,.726],[.921,.164,.865],[.982,.418,.93],
      [1,.478,.98],[.984,.529,1],[.955,.712,1.012],
      [.771+.126*flat,.914+.067*flat,1.045],[.444+.143*flat,.979+.018*flat,1.044]
    ];
    // 寝枕中心略低，近脸的褶线顺着承托面内收。座垫、靠背沿用未受压的轮廓。
    const sink=Math.min(.22,Math.max(0,options.sink||0));
    const top=P(x,y,z1-h*sink),bottom=P(x,y,z0);
    const rows=ring.map(([r,w,k],j)=>Array.from({length:n},(_,i)=>{
      const a=i*2*PI/n,A=power(cos(a)),B=power(sin(a));
      const crease=sin(7*a+seed)+.47*sin(11*a-seed);
      const fold=sin(PI*w)*(1-.66*flat);
      const side=r*(1-.012*(1+crease*.654)*fold);
      const dimple=j===7?sink*(.434+.056*crease):0;
      const dz=.053*sin(2*a+seed)*fold+.021*crease*fold-dimple;
      const p=P(x+ux*A*side,y+uy*B*side,z0+h*Math.max(0,Math.min(1,w+dz)));
      return {p,c:shade(color,k+.018*fold*crease-1.729*dimple)};
    }));
    // 侧面的纤维沿充棉轮廓连续受光，绲边不另叠共面贴片。
    const normal=(a,b,c,d)=>{
      const x=b[0]-a[0],y=b[1]-a[1],z=(b[2]-a[2])/2.45;
      const u=d[0]-c[0],v=d[1]-c[1],w=(d[2]-c[2])/2.45;
      const X=y*w-z*v,Y=z*u-x*w,Z=x*v-y*u,l=Math.hypot(X,Y,Z)||1;
      return [X/l,Y/l,Z/l];
    };
    // 竖靠与斜靠时，底面和上表面的法线要随枕头转动。竖坐标按真实比例换算。
    const dx=top[0]-bottom[0],dy=top[1]-bottom[1],dz=(top[2]-bottom[2])/2.45;
    const d=Math.hypot(dx,dy,dz)||1;
    const axis=dx||dy||dz<0?[dx/d,dy/d,dz/d]:[0,0,1];
    const crest={p:top,n:axis,c:shade(color,1.036-1.281*sink)};
    const base={p:bottom,n:axis.map(x=>-x),c:shade(color,.717)};
    const tri=(a,b,c,t)=>m.triN(a.p,b.p,c.p,a.n,b.n,c.n,t||a.c,t||b.c,t||c.c,M.cloth);
    rows.forEach((row,j)=>{
      for(let i=0;i<n;i++)row[i].n=normal(row[(i+n-1)%n].p,row[(i+1)%n].p,
        j?rows[j-1][i].p:bottom,j===rows.length-1?top:rows[j+1][i].p);
      for(let i=0;i<n;i++){
        const a=row[i],b=row[(i+1)%n];
        if(j===0)tri(base,b,a);
        if(j===rows.length-1)tri(crest,a,b);
        if(!j)continue;
        const u=rows[j-1][i],v=rows[j-1][(i+1)%n];
        const pipe=j===3?seam:j===4?shade(seam,1.143):null;
        tri(u,v,b,pipe);tri(u,b,a,pipe);
      }
    });
  }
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
  // 信旗的角度、信件和箱中真实未读数相连。未读信只画露在槽口的一角，不显示私人正文。
  function postFlag(m,count){
    const x=MAILB.u-.305,u=x+.689,v=MAILB.v+.029,z=5.416;
    const angle=count?-.1:1.713;
    const point=(d,w=0,r=0)=>[u+r,v+.408*(d*Math.sin(angle)+w*Math.cos(angle)),z+d*Math.cos(angle)-w*Math.sin(angle)];
    const bronze='#ac7444';
    m.stem([u-.132,v,z],[u+.042,v,z],.061,.047,'#9c774f',M.metal,8);
    m.stem(point(-.16),point(1.936),.026,.017,bronze,M.metal,7);
    m.stem(point(1.849),point(2.017),.042,.024,'#ddb36e',M.metal,7);
    const vtx=(a,b)=>point(1.772-b-.065*a,.044+a,.049*Math.sin(5.56*a));
    for(let j=0;j<5;j++){
      const a=j*.206,b=a+.206;
      for(const [y,h,col]of [[0,.083,'#f7d59a'],[.083,.481,'#ac4630'],[.481,.538,'#d2a05e']])
        m.quad(vtx(a,y),vtx(b,y),vtx(b,h),vtx(a,h),col,M.cloth);
    }
    if(!count)return;
    for(let i=0;i<Math.min(count,3);i++){
      const X=x+(i-1)*.049,Z=5.913+.056*i;
      const h=(t,a)=>[X+t,MAILB.v-.495-.104*a-.018*i,Z+.23*a+.178*t];
      m.quad(h(-.242,0),h(.268,0),h(.268,1),h(-.242,1),i===2?'#f0ca91':'#eedeb4',M.flat);
      m.tri(h(-.242,.02),[X,MAILB.v-.554-.012*i,Z+.078],h(.268,.02),'#b89765',M.flat);
    }
  }
  function landingPost(m){
    const {u:post,v}=MAILB;
    m.pk(PK.mail);
    m.cyl(post,v,0,.66,.24,.18,HOME.oxide,M.metal,8);
    m.cyl(post,v,.51,4.89,.156,.137,HOME.wood,M.plank,8);
    for(const z of [.61,3.937,4.443])m.cyl(post,v,z,z+.16,.19,.19,HOME.copper,M.metal,8);
    // 箱体悬挑到栏杆上方，爪和肩从内侧经过时不会撞上箱檐。
    const u=post-.305;
    for(const side of [-1,1]){
      const y=v+.285*side;
      beam(m,[u-.536,y,4.519],[post+.131,y,4.519],.078,.087,HOME.dark);
      beam(m,[post,v+.075*side,3.572],[u-.493,y,4.503],.068,.117,HOME.wood);
    }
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
    // 在投递面制出压线与能转动的轴承。侧板是从栈桥走来时首先看到的一面。
    const amber='#b7824f',edge='#dfb375',oxide='#6b6050',red='#984b3b',green='#496b61';
    const rod=(a,b,r,c,n=6)=>m.stem(a,b,r,r,c,M.metal,n);
    const panel=(x,h,d=0)=>[u+x,v-.462-d,h];
    const rivet=(x,h,w=.016)=>rod(panel(x,h,.017),panel(x,h,.046),w,edge,7);
    for(const s of [-1,1]){
      const p=(t,h,r=0)=>[u+s*(.581+r),v+t,h];
      const band=(a,b,h,H,r,c)=>m.quad(p(a,h,r),p(b,h,r),p(b,H,r),p(a,H,r),c,M.metal);
      band(-.406,.406,4.955,6.02,.003,red);
      for(const [h,H,c]of [[4.943,4.987,amber],[4.987,5.006,edge],[5.989,6.041,oxide],[6.009,6.028,amber]])
        band(-.42,.42,h,H,.008,c);
      for(const t of [-.389,.383]){
        band(t-.028,t+.028,4.96,6.054,.013,amber);
        band(t-.028,t-.013,4.963,6.054,.024,edge);
        for(const h of [5.055,5.435,5.928])rod(p(t,h,.015),p(t,h,.031),.015,amber,8);
      }
      // 锤出的双层花形铆座，从中央轴向两边收口。
      const center=p(.029,5.416,.029);
      const arc=(j,r,depth)=>p(.029+r*Math.sin(j*Math.PI/9),5.416+r*2.19*Math.cos(j*Math.PI/9),depth);
      for(let j=0;j<18;j++){
        m.tri(center,arc(j,.128,.022),arc(j+1,.128,.022),green,M.metal);
        m.quad(arc(j,.134,.026),arc(j+1,.134,.026),arc(j+1,.146,.029),arc(j,.146,.029),j<8?edge:amber,M.metal);
      }
      rod(p(.029,5.416,.029),p(.029,5.416,.066),.068,oxide,12);
      for(let j=0;j<4;j++){
        const t=.118+.04*j,w=.121-j*.012,h=5.282+j*.096;
        const shape=(a,d)=>p(-t-a,h+d,.024);
        m.quad(shape(0,0),shape(w,.19),shape(.081,.186),shape(.016,.087),j%2===0?amber:edge,M.metal);
      }
      for(let i=0;i<19;i++){
        const t=H(i,19)*.74-.37,h=4.957+H(i,17)*.172;
        m.tri(p(t,h,.016),p(t+.022,h+.016,.017),p(t+.047,h+.006,.017),i%3?amber:green,M.flat);
      }
      if(s===1)for(const t of [-.421,.418]){
        for(let i=0;i<12;i++){
          m.quad(roof(i,t-.017,.017),roof(i,t+.017,.017),roof(i+1,t+.017,.017),roof(i+1,t-.017,.017),amber,M.metal);
          if(i%3===1)rod(roof(i,t,.012),roof(i,t,.028),.012,edge);
        }
      }
      // 一侧是实铰页，一侧留旋钮。口沿磨亮，向下的面藏在铰片后。
      const x=s*.448;
      m.quad(panel(x-.079,5.118,.009),panel(x+.079,5.126,.009),panel(x+.073,5.699,.009),panel(x-.077,5.71,.009),oxide,M.metal);
      for(const h of [5.157,5.615])rivet(x,h,.026);
      for(const h of [5.194,5.386])rod(panel(x+.11*s,h,.015),panel(x+.11*s,h+.143,.015),.039,amber,8);
      for(let i=1;i<7;i++)rod(panel(s*(.017+.018*i),6.176+.053*i,.007),panel(s*(.069+.011*i),6.194+.053*i,.008),.006,i%2?edge:amber);
    }
    m.box(u-.458,v-.485,4.985,u+.459,v-.451,5.808,oxide,M.metal);
    m.box(u-.424,v-.503,5.023,u+.424,v-.481,5.771,'#904133',M.metal);
    m.box(u-.381,v-.521,5.056,u+.381,v-.481,5.731,'#ab5439',M.metal);
    const envelope=(x,h,d=0)=>panel(x,h,.069+d);
    const paper='#e4c796';
    m.quad(envelope(-.273,5.128,.001),envelope(.273,5.128,.001),envelope(.273,5.624,.001),envelope(-.273,5.624,.001),paper,M.plaster);
    for(const s of [-1,1]){
      const a=envelope(.273*s,5.128,.002),b=envelope(0,5.391,.003);
      m.tri(a,b,envelope(.273*s,5.598,.002),'#c8ac85',0);
      rod(a,b,.007,amber);
    }
    m.tri(envelope(-.272,5.624,.005),envelope(.272,5.624,.005),envelope(0,5.314,.007),'#f5dcaa',0);
    rod(envelope(0,5.351,.009),envelope(0,5.351,.047),.059,'#8c352d',12);
    rod(envelope(0,5.351,.048),envelope(0,5.351,.056),.024,edge);
    // 卷盖向前挑，雨滴从下翻边落下。信槽内留深阴影。
    m.box(u-.414,v-.489,5.885,u+.414,v-.448,6.125,'#432827',M.metal);
    for(const s of [-1,1])rivet(.455*s,5.985,.023);
    for(const [a,b,h,H,c] of [[.019,.053,5.871,5.897,amber],[.018,.095,6.228,6.179,amber],[.095,.161,6.179,6.092,edge],[.161,.164,6.092,6.053,oxide]])
      m.quad(panel(-.443,h,a),panel(.443,h,a),panel(.443,H,b),panel(-.443,H,b),c,M.metal);
    for(let i=0;i<13;i++){
      const x=(H(i,51)-.5)*.679,d=.976+H(i,42)*.057;
      rod([u+x,v-.465,5+d],[u+x+.031,v-.47,5+d+.025],.0035,'#2e211e',4);
    }
    // 门背积灰、氧化铜束箍、拧在立柱底的木楔。
    for(const y of [-.363,.363])for(const x of [-.587,.587]){
      m.stem([u+x,v+y,4.469],[u+x,v+y,4.805],.048,.036,amber,M.metal,6);
    }
    for(const h of [1.131,3.882,4.352]){
      m.cyl(post,v,h,h+.075,.169,.164,green,M.metal,10,false);
      m.cyl(post,v,h+.075,h+.091,.171,.173,edge,M.metal,10,false);
    }
    m.pk(0);
    m.pk(PK.tap);
    PP.PIER_PUMP.shell(m);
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
        m.stem(p(a,.961,.354),p(a,1.037,.628),.076,.081,HOME.copper,M.metal,6);
      }
    }
    m.cyl(x,y,6.655,7.037,.76,.725,HOME.oxide,M.metal,10);
    m.cyl(x,y,6.649,6.843,.767,.756,HOME.copper,M.metal,10,false);
    // 每一瓣球囊从吊篮上方的金属箍张开，收于顶部排气盖。经线两侧略内收。
    // 弧面、缝边和几何绣片共用同一轮廓，侧看不会成为悬在半空的贴片。
    const shape=[[6.972,.698],[7.68,.783],[8.461,1.052],[9.55,1.542],[10.836,2.106],
      [12.119,2.586],[13.641,2.924],[14.619,3.064],[15.1,3.111],[16.26,3.152],
      [17.25,3.089],[18.198,2.97],[19.34,2.718],[20.418,2.363],[21.461,1.861],
      [22.291,1.236],[22.742,.691],[22.926,.293]];
    const soot='#44424b',oak='#84543b',oat='#f1d29d',rust='#aa4535',berry='#cc694a',blue='#355668';
    const sector=tau/12;
    for(let j=0;j<12;j++){
      const strand=(t,k,depth=0)=>{
        const i=Math.min(Math.floor(k),shape.length-2),u=k-i,a=(j+t)*sector;
        const [z,r]=dye(shape[i],shape[i+1],u);
        const slope=l=>{
          const [z1,r1]=shape[Math.max(l-1,0)],[z2,r2]=shape[Math.min(l+1,shape.length-1)];
          return 2.45*(r2-r1)/(z2-z1);
        };
        const wave=Math.sin(t*Math.PI),lift=1+.0284*wave,grad=.164*Math.cos(t*Math.PI);
        const n=point3(Math.cos(a)+grad*Math.sin(a),Math.sin(a)-grad*Math.cos(a),-(slope(i)*(1-u)+slope(i+1)*u)*lift);
        return [p(a,r*lift+depth,z),n,.89+.108*wave+.018*H(i,j)];
      };
      const shell=(A,B,C,col)=>{
        const color=g3.hex(col);
        const [a,b,c]=[A,B,C].map(v=>color.map(q=>Math.min(1,q*v[2])));
        m.triN(A[0],B[0],C[0],A[1],B[1],C[1],a,b,c,M.cloth);
      };
      const piece=(A,B,C,D,col)=>{shell(A,B,C,col);shell(A,C,D,col);};
      const rows=shape.map((_,k)=>Array.from({length:7},(_,t)=>strand(t/6,k)));
      for(let k=0;k<shape.length-1;k++){
        const shade=j%2?rust:berry;
        const col=k===0?soot:k===1||k===14?blue:
          k===2||k===7||k===10||k===13||k===15?oat:
          k===8||k===9?j%2?'#557683':blue:k===16?oak:shade;
        for(let t=0;t<6;t++)piece(rows[k][t],rows[k][t+1],rows[k+1][t+1],rows[k+1][t],col);
        const seam=(t,h)=>strand(t,h,.012);
        piece(seam(0,k),seam(.021,k),seam(.021,k+1),seam(0,k+1),k>1?oat:oak);
      }
      const stitch=(t,k)=>strand(t,k,.026);
      // 翼叶、星芒、下摆的锯齿边在近看时仍与六条吊索逐组相衔。
      const gold='#f5c879',iv='#ffebba';
      const star=(u,v,w,h)=>{
        const mid=stitch(u,v);
        const points=[[0,-h],[w*.24,-h*.23],[w,0],[w*.24,h*.23],[0,h],[-w*.24,h*.23],[-w,0],[-w*.24,-h*.23]];
        const q=points.map(([a,b])=>stitch(u+a,v+b));
        for(let i=0;i<8;i++)shell(mid,q[i],q[(i+1)%8],i%2?iv:gold);
      };
      star(.493,8.952,.122,j%2?.619:.832);
      for(const side of [-1,1]){
        const tip=stitch(.5+side*.417,9.481),base=stitch(.5+side*.072,8.46);
        piece(base,stitch(.5+side*.296,8.73),tip,stitch(.5+side*.23,9.001),side===1?iv:gold);
        shell(stitch(.5+side*.322,9.394),stitch(.5+side*.397,9.781),stitch(.5+side*.268,9.768),iv);
      }
      for(let i=0;i<3;i++){
        shell(stitch(i/3,11),stitch((i+1)/3,11),stitch((i+.5)/3,11.335),oat);
        shell(stitch(i/3,7),stitch((i+.5)/3,6.66),stitch((i+1)/3,7),oat);
      }
      // 衔接篮沿与喉口的张索。双股斜索在铜环上分开，两脚接下摆。
      const a=j*sector;
      if(j%2===0){
        const pin=p(a,1.209,2.728),fork=p(a,.888,6.81);
        m.stem(pin,fork,.027,.028,'#c29558',M.cloth,6);
        m.stem(p(a,.693,6.81),fork,.06,.045,HOME.copper,M.metal,7);
        m.stem(pin,p(a,1.156,3.432),.066,.051,HOME.oxide,M.metal,7);
        for(const s of [-1,1]){
          const v=p(a+s*.18,1.112,8.51);
          m.stem(fork,v,.023,.019,'#775334',M.cloth,5);
        }
        for(let k=0;k<3;k++){
          const mid=stitch(.521,12.814+k*.96);
          const x=mid[0],a=.025+k*.004;
          m.ball(...x,a,.079,'#fbe2aa',M.flat,3,5);
        }
      }
    }
    // 铜箍内拉一圈翻边，球顶保留可见的深色排气活瓣。
    vessel(m,(u,v,z)=>[x+u,y+v,z],[[.225,22.866],[.397,22.91,oak],[.39,23.034,HOME.copper,M.metal],
      [.332,23.091,HOME.oxide],[.274,23.119,HOME.honey],[.12,23.126,soot],[0,23.141,HOME.dark]],18);
    m.pk(0);
  }
  function coatStand(m,B,CY,P,pad,mounted) {
    m.pk(140);
    const [u,v,z]=P(0,0,0);
    PP.FURN.fixed.hallBench(new PP.FURN.TM(m,u,v+.149,0,z));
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
  // 阴干的叶片沿中肋微卷，梗向上拢在扎口，下面疏落。穗头、药叶和香茎分束收。
  function driedHerb(m,P,x,y,h,k) {
    const p=(a,b,d)=>P(x+a,y+b,h-d);
    const blossom=k%3===0,straw=k%3===2;
    const leaf=straw?'#b9a36b':blossom?'#78876a':'#829779',twig=straw?'#a87947':'#847c4e';
    const t=new PP.FURN.TM(m,0,0,0,0);
    // 给既有吊点一股回绕的麻绳。方向由各自房间变换。
    PP.FURN.cord(t,[p(-.019,0,.013),p(-.028,.004,.205),p(.006,0,.476),p(.032,0,.227),p(.017,0,.012)],.009,'#b58557',M.cloth,4);
    const knot=.468+.094*H(k,132);
    for(let j=0;j<4;j++){
      const a=j*2.398+k*.933,c=Math.cos(a),s=Math.sin(a);
      const R=.053+H(k,j)*.069,d=.61+.359*H(j,k+81);
      const pt=(r,v,u)=>p(r*c-v*s,r*s+v*c,u);
      const stem=v=>pt(.014+R*v,.012*Math.sin(v*4+k),knot+d*v);
      PP.FURN.cord(t,[pt(-.018,.005,knot-.201-H(j,k)*.145),stem(0),stem(.45),stem(1)],.0075,twig,M.flat,4);
      for(let side of [-1,1]){
        const g=H(k*4+j,side+11),base=side===-1?.161:.432,len=.397+g*.321,w=(straw?.036:.048)+.026*H(j+8,k);
        const tint=shade(leaf,.82+.277*g),vein=shade(tint,1.177),edge=shade(tint,.828);
        const bands=[],colors=[];
        for(const [u,f] of [[0,.061],[.28,.784],[.64,1],[.865,.671],[1,.158]]){
          const reach=.014+base*R+(.091+.035*g)*Math.sin(u*1.929);
          const dx=.012*Math.sin(base*4+k)+side*(.065*u+.023*Math.sin(u*4.07));
          const level=knot+base*d+u*len;
          bands.push([-1,0,1].map(r=>pt(reach-.022*f*f*r*r,
            dx+w*f*r*(.97-.21*u),level+w*f*r*(.43-u)+.043*f*r*r)));
          colors.push([side>0?tint:edge,vein,side>0?edge:tint]);
        }
        PP.FURN.surface(t,bands,colors,M.flat,false);
      }
      if(blossom||straw){
        // 干燥后仍留着少量花苞。小花沿穗轴错身伸出，圆顶、窄根，不在一条线上串珠。
        const tip=pt(.014+R*1.049,.01,knot+d*1.063);
        m.stem(stem(.825),tip,.006,.004,twig,M.flat,4);
        for(let i=0;i<3;i++){
          const f=.777+.112*i,side=i===2?0:i%2?1:-1;
          const c=straw?['#cda06a','#ba8c4c','#d1ad75']:['#948197','#837392','#b99fba'];
          // 两圈共享的花被围住尖细的花梗，端部向下收拢。省掉藏在重叠花冠内的两圈。
          const rr=.014+R*f,shift=.012*Math.sin(4*f+k),stemTop=knot+d*f;
          const base=pt(rr,shift,stemTop);
          const head=pt(rr,shift+side*.033,stemTop+.14);
          const rim=(dy,w)=>Array.from({length:5},(_,idx)=>{
            const a=Math.PI*.4*idx+.39*i,r=w*(1-.12*i);
            return pt(rr+Math.cos(a)*r,shift+side*dy*.243+Math.sin(a)*r,stemTop+dy);
          });
          const lo=rim(.042,.023),hi=rim(.108,.018);
          PP.FURN.surface(t,[lo,hi],[Array(5).fill(c[i%2]),Array(5).fill(c[2])],M.flat);
          for(let a=0;a<5;a++){
            const b=(a+1)%5;
            m.tri(base,lo[b],lo[a],c[1],M.flat);
            m.tri(hi[a],hi[b],head,c[2],M.flat);
          }
        }
      }
    }
    for(let j=0;j<3;j++)m.stem(p(0,0,knot-.12+.043*j),p(0,0,knot-.074+.043*j),
      .039,.038,j===1?'#966846':'#dec18d',M.cloth,8);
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
        else if(!profile[j-1][0])m.tri(point(j-1,0),point(j,i+1),point(j,i),col,mt);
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

  // 鹅颈的圆环共用截面，弯头连续，管径按世界纵横比例还原。
  function rainSpout(m,P,x,y,z,R,H,w,c){
    const n=14,sides=9,profile=[];
    for(let i=0;i<=n;i++){
      const a=i*Math.PI/n,u=Math.cos(a),v=Math.sin(a);
      const p=Array.from({length:sides},(_,j)=>{
        const b=j*2*Math.PI/sides,k=Math.cos(b),s=Math.sin(b);
        return {pos:P(x+u*(R+w*k),y+w*s,z+v*(H+w*2.45*k)),normal:point3(u*k,s,v*k)};
      });
      profile.push(p);
    }
    const tri=(A,B,C)=>m.triN(A.pos,B.pos,C.pos,A.normal,B.normal,C.normal,c,c,c,M.metal);
    for(let i=0;i<n;i++)for(let j=0;j<sides;j++){
      const k=(j+1)%sides,A=profile[i],B=profile[i+1];
      tri(A[j],A[k],B[k]);tri(A[j],B[k],B[j]);
    }
  }
  function suds(m,P,x,y,z,r,seed){
    const n=9,N=[0,0,1];
    for(let i=0;i<5;i++){
      const a=i*2.398+seed,b=.65+.385*H(seed,i);
      const s=r*(i===0?.641:.284*H(seed,i+2)+.133);
      const X=x+(i===0?0:r*b*Math.cos(a)),Y=y+(i===0?0:r*b*Math.sin(a));
      const pt=(q,t,d)=>P(X+Math.cos(q)*t*s,Y+Math.sin(q)*t*s,z+d*s*2.45);
      const C=pt(0,0,.617);
      for(let j=0;j<n;j++){
        const a=j*6.283/n,b=(j+1)*6.283/n;
        const side=t=>point3(Math.cos(t),Math.sin(t),.309);
        const dark='#97c0c1',white='#e6e9d9';
        m.triN(C,pt(a,1,.021),pt(b,1,.021),N,side(a),side(b),white,dark,dark,M.flat);
        const rim=t=>pt(t,.967,.123);
        m.quad(rim(a),rim(b),pt(b,1.134,.014),pt(a,1.134,.014),'#daebdd',M.flat);
        if(j===1||j===2)m.quad(pt(a,.366,.488),pt(b,.366,.488),pt(b,.688,.332),pt(a,.688,.332),'#f5edde',M.flat);
      }
    }
  }
  // 双层育苗架。下层薄荷、紫苏和银斑香草，上层三种开度的杯形郁金香。
  // 位置在花房局部坐标，沿用同一套透视、光照、摆放与拾取。
  function glasshouseBench(m,P){
    const {sin,cos,PI}=Math,turn=2*PI,hex=g3.hex;
    const V=(p,n,c,uv,style=0)=>({p,n,c,uv,style});
    const face=(a,b,c,mat=M.flat)=>{
      m.triN(a.p,b.p,c.p,a.n,b.n,c.n,a.c,b.c,c.c,mat);
      if(a.uv&&b.uv&&c.uv)m.gardenUV?.(a.style,a.uv,b.uv,c.uv);
    };
    const seam=(a,b,mat)=>{
      for(let i=1;i<b.length;i++){
        face(a[i-1],a[i],b[i],mat);
        face(a[i-1],b[i],b[i-1],mat);
      }
    };
    const clay=hex('#b76449'),slip=hex('#f4d6a1');
    function crock(k,x,y,z){
      const cool=k===1||k===3||k===5;
      const glaze=hex(['#506f76','#44736a','#b57051','#a76249','#467374','#c27857'][k]);
      const clay0=dye(clay,hex('#754235'),.33*H(73,k)),terra=dye(clay0,slip,.187);
      const white=dye(glaze,slip,.816),rimShade=glaze.map(q=>q*.744);
      const lip=cool?white:glaze,foot=clay0.map(q=>q*.639);
      const round=(k===0||k===4)?.028:0;
      const rows=[
        [.181,.002,foot,-.66],[.207,.043,clay0,-.62],[.211,.103,terra,.13],
        [.218,.138,clay0,-.261],[.273+round,.42,terra,-.329],[.281+round,.516,clay0,-.069],
        [.284+round,.559,glaze,-.061],[.29+round,.618,white,-.113],[.294,.714,glaze,.16],
        [.284,.735,rimShade,.37],[.323,.759,glaze,-.53],[.327,.837,lip,.06],
        [.314,.878,lip,.863],[.286,.878,white,1.24],[.267,.851,glaze,3.027],[.264,.764,foot,3.18]
      ];
      let last;
      const profile=(a,r,h)=>P(x+r*cos(a),y+r*sin(a),z+h);
      for(const [r,h,c,slope] of rows){
        const band=[];
        for(let i=0;i<=18;i++){
          const a=i*turn/18;
          const brush=1+.036*cos(4*a+k)+.013*sin(7*a+5*h);
          const p=profile(a,r*(1+.008*cos(a*3+k)),h);
          const n=point3(cos(a)*cos(slope),sin(a)*cos(slope),sin(slope));
          band.push(V(p,n,c.map(v=>Math.min(1,v*brush)),[i/9-1,h],3));
        }
        if(last)seam(last,band,M.flat);
        last=band;
      }
      // 花盆足底嵌在一圈接水浅碟里。亮釉只留在唇口，内壁靠近盆足的地方积了一圈深色水痕。
      const tray=dye(glaze,terra,.57);
      let saucer;
      for(const [r,h,c,slope] of [[.193,.006,foot,-.35],[.232,.037,tray,-.76],[.246,.102,lip,.58],
         [.23,.105,white,2.449],[.215,.063,foot,2.16],[.194,.056,foot,1.587]]){
        const band=[];
        for(let i=0;i<=16;i++){
          const a=i*turn/16;
          band.push(V(profile(a,r,h),point3(cos(a)*cos(slope),sin(a)*cos(slope),sin(slope)),c));
        }
        if(saucer)seam(saucer,band,M.flat);
        saucer=band;
      }
      // 细碎树皮和淡色蛭石在近处才看得出。土壤实际是向中心微凸的。
      for(let i=0;i<13;i++){
        const a=turn*i/13+k*1.139,dist=.154+.083*H(i+34,k*7);
        const size=.008+.019*H(k+18,i),h=.807-.148*dist;
        const p=profile(a,dist,h+.017);
        const edge=(t,f)=>profile(a+t*size/dist,dist+f*size,h-f*.15*size-.008);
        const left=edge(-.674,-.739),right=edge(.961,-.547),end=edge(.259,1);
        const bark=i%6===2?'#aa885f':i%3===1?'#633f2e':'#80553d';
        m.tri(p,left,right,bark,M.flat);m.tri(p,right,end,shade(bark,.767),M.flat);
        m.tri(p,end,left,shade(bark,1.137),M.flat);
      }
      const top=P(x,y,z+.804);
      for(let i=0;i<18;i++){
        m.tri(top,last[i].p,last[i+1].p,i%3?'#544035':'#473427',M.soil);
        if(i%2)continue;
        const a=(i+.5)*turn/18;
        const u=(w,h)=>{
          const t=a+w;
          const r=h<.42?.218+(.055+round)*(h-.138)/.282:.273+round+.008*(h-.42)/.096;
          return profile(t,r*(1+.008*cos(3*t+k))+.0021,h);
        };
        // 双笔稻穗蘸浅色化妆土，贴住盆腹。壶形较圆的两只用深灰青釉。
        const ink=round?'#794c36':i%4?'#ebbd82':'#ffe1ae';
        const spot=u(0,.36);
        for(const s of [-1,1])m.tri(spot,u(s*.118,.434),u(s*.082,.346),ink,M.flat);
      }
    }
    function blade(x,y,z,az,r,h,width,fold,seed,pale,mid,round=false){
      // 绕茎生长，根收拢。叶尖反卷，薄荷的侧齿与剑叶的纵褶采用不同的轮廓。
      const a=az,c=cos(a),s=sin(a),ink=mid.map(x=>x*.604);
      let prev;
      const n=round?7:6;
      for(let i=0;i<=n;i++){
        const t=i/n;
        const curl=fold*t*t*t,reach=r*(.283*t+.717*t*t);
        const offset=width*(.392*sin(3.57*t)*sin(seed)+.223*t*cos(seed));
        const up=h*(t+.117*sin(PI*t))-curl;
        const span=width*(.019+(round?sin(PI*t)**.75*(i%2?1.057:.912):sin(PI*t**1.17)**.77));
        const z0=z+up,theta=az+.42*sin(seed)*t,stretch=sin(PI*t);
        const N=point3(-h*c,-h*s,r*2.45+3*fold*t*t);
        const row=[-1,0,1].map(j=>{
          const dip=(round?-.168:.527)*span*Math.abs(j)+j*t*span*sin(az+seed);
          const p=P(x+c*reach-s*offset-sin(theta)*j*span,
            y+s*reach+c*offset+cos(theta)*j*span,z0+dip);
          const u=j===0?.121:.421*j;
          const n=point3(N[0]-u*s,N[1]+u*c,N[2]);
          const center=dye(ink,mid,Math.min(1,.078+t*1.113));
          const light=.12*t+.156*t*t+(j===0?.248:round?.11:.04)*stretch;
          return V(p,n,dye(center,pale,light),[j,t]);
        });
        if(prev)seam(prev,row,M.leaf);
        prev=row;
      }
    }
    function herb(x,y,z,k){
      const dark=hex(['#4e8163','#6a7059','#54877b'][k]),sun=hex(['#c3cc73','#dda17e','#d6dfbd'][k]);
      for(let j=0;j<8;j++){
        const a=turn*j/8+k*1.24+.163*H(k,j),h=.281+H(j,k)*.382;
        const w=.104+.042*H(j+10,k),r=.283+.103*H(k+10,j);
        const x0=x+.133*cos(a),y0=y+.133*sin(a),h0=z+.277*h;
        m.stem(P(x,y,z-.03),P(x0,y0,h0),.018,.011,'#62835a',M.flat,4);
        blade(x0,y0,h0,a,r-.063,h,w,h*(.479+.343*H(k,j+31)),j*4.19+k,sun,dark,true);
      }
      for(let j=0;j<3;j++)blade(x,y,z,k+j*2.41,.174,.826+.18*H(k,j),.081,.208,j+.741,sun,dark,true);
    }
    // 长叶从花梗不同高度包出。叶片沿中脉轻卷，外沿再翻出一线粉绿。
    function sword(root,az,reach,h,wide,dip,twist,key,green){
      const shade0=dye(green,hex('#214143'),.46),rim=dye(green,hex('#f7ea98'),.359);
      const forward=[cos(az),sin(az)],side=[-sin(az),cos(az)];
      let last;
      for(let i=0;i<=8;i++){
        const t=i/8,wave=sin(t*PI),curl=t*t*t,sw=wave*twist;
        const a=az+twist*(.24+.665*t),r=reach*(.172*t+.828*t*t);
        const width=wide*(.027+.153*(1-t)+.907*sin(PI*t**1.14)**.72);
        const y=wide*(.935*twist*t+.304*sin(key+4.32*t)*wave);
        const z=h*t-dip*curl+.075*h*wave;
        const dz=h-3*dip*t*t+PI*.075*h*cos(t*PI);
        const dr=reach*(.172+1.656*t);
        const N=point3(-forward[0]*dz,-forward[1]*dz,dr);
        const base=dye(shade0,green,Math.min(1,.02+1.316*t));
        const row=[];
        for(let j=-2;j<=2;j++){
          const u=j*.5,e=Math.abs(u),c=cos(a),s=sin(a);
          const cup=(.486+.43*(1-t))*(u*u+.094*e)+.4*sw*u;
          const lean=(.216+.347*(1-t))*u+.155*sw;
          const p=[root[0]+forward[0]*r+side[0]*y-s*width*u+N[0]*width*cup,
             root[1]+forward[1]*r+side[1]*y+c*width*u+N[1]*width*cup,root[2]+z+N[2]*width*cup];
          const n=point3(N[0]+s*lean,N[1]-c*lean,N[2]);
          const ink=dye(base,rim,.513*t*t+(e===0?.328:e===1?.194:.015)*wave);
          row.push(V(p,n,ink,[u,t],1));
        }
        if(last)seam(last,row,M.leaf);
        last=row;
      }
    }
    function tulip(x,y,z,k){
      const seed=k*5+4.19,lift=[1.527,2.083,1.304][k];
      const tip=hex(['#ffe3a8','#fff8cc','#ffe0bf'][k]),tone=hex(['#ed8473','#f6bf54','#d85b67'][k]);
      const throat=hex(['#9b354a','#c0702d','#8d3349'][k]),stem0=hex('#547452');
      const opp=[-.122,.056,-.017][k],swing=[.063,-.064,.073][k];
      const stalk=t=>P(x+opp*t*t+.049*sin(t*PI+seed)*sin(t*PI),y+swing*t+.031*sin(t*PI),z+lift*t);
      for(let i=0;i<5;i++){
        m.stem(stalk(i/5),stalk((i+1)/5),.027-.0014*i,.027-.0014*(i+1),dye(stem0,hex('#a8c572'),i/5),M.flat,7);
      }
      for(let j=0;j<(k===1?5:4);j++){
        const f=H(k*3+17,j),a=seed+.42+j*2.584+.31*H(j,k);
        const deep=dye(hex('#31655c'),hex('#7fa969'),.192+.527*f);
        const h1=Math.min(lift*(.865-j*.086),.895+.456*H(j,28+k));
        const reach=(.375+.071*f)*(1-.097*j);
        sword(stalk(.012+j*.091),a,reach,h1,.089+.032*H(k,13+j),
          (.524+.195*H(j,k+23))*h1/(1+j*.567),(.263+.71*H(k+2,j))*(j%2?-1:1),seed+j,deep);
      }
      const [x0,y0,h0]=stalk(1);
      // 六片离生花被分成内外两轮。每盆有自己的开放度，外片先向光翻，内片仍裹住花蕊。
      const opening=[.554,.084,.875][k],incline=[-.048,.029,.068][k];
      const height=[.868,.883,.748][k];
      const core=(u,r=0,a=0)=>[x0+incline*u+r*cos(a),y0+swing*.535*u+r*sin(a),h0+height*u];
      const thin=(a,b,r,d,col,n=7)=>m.stem(a,b,r,d,col,M.flat,n);
      thin(core(-.11),core(.087),.022,.042,'#89974f');
      thin(core(.073),core(.207),.039,.036,'#b8b05d');
      thin(core(.148),core(.687),.029,.017,'#f2c96a');
      for(let j=0;j<3;j++){
        const a=seed+j*turn/3;
        thin(core(.645),core(.724,.024,a),.011,.012,'#fff09d',5);
      }
      for(let j=0;j<6;j++){
        const inner=!!(j%2),drift=H(k+17,j)-.5;
        const yaw=seed+j*PI/3+drift*.077;
        const v=(inner?1.029:.992)+.096*drift;
        const flare=opening*(inner?.69:1)*(.917+.185*H(k,j+23));
        const hue=dye(tone,tip,.036+.139*H(k+31,j)+(inner?.125:0));
        const width=(inner?1.071:1.142)*(1+.079*drift);
        // 花梗、腰腹、卷口四个控制点。法线随径向导数弯曲，窄复色条从基部贯穿至花尖。
        const b=.151+opening*.032,c=.183+opening*.018,end=.064+flare*.174;
        const size=inner?.869:1.01;
        let last;
        for(const u of [0,.114,.249,.421,.609,.756,.856,.937,.982,1]){
          const row=[],rim=u**4,belly=sin(u*PI),l=1-u;
          const radius=.024*l*l*l+3*b*u*l*l+3*c*u*u*l+end*u**3;
          const slope=3*((b-.024)*l*l+2*(c-b)*u*l+(end-c)*u*u);
          for(let i=-4;i<=4;i++){
            const t=i/4,e=t*t;
            const a=yaw+t*width*(.66+.372*belly-.157*rim)+.074*u+.153*drift*rim;
            const vein=cos(PI*t*3.53+u*.415+j*.214);
            const rib=(.0058*vein+.0023*cos(PI*t*7))*belly;
            const lip=.014*sin(j*1.1+seed+4.12*t)+.009*cos(t*6.172+seed);
            const r=(radius+rib+rim*lip)*size*(1-(inner?.118:.077)*e);
            const q=core(u,r,a);
            const notch=inner?.011*Math.exp(-t*t*15):-.011*(1-e);
            q[2]+=height*((v-1)*u+rim*(lip-.047*e-.207*e*e-notch-.119*flare**2));
            const twist=t*(.168+.235*rim)+.061*sin(t*PI*3.825);
            const N=point3(cos(a)-twist*sin(a),sin(a)+twist*cos(a),-slope/height+.256*e-.207*rim*rim);
            const base=dye(throat,hue,Math.min(1,.085+1.265*u));
            const glow=(.079+.047*vein+.084*(1-e))*belly;
            const flame=(t===0?.193:0)*Math.max(0,1-1.29*u);
            const bright=.079*u+.096*rim+.54*u**24+.077*e+glow+flame;
            row.push(V(q,N,dye(base,tip,Math.min(.964,bright)),[t,u],2));
          }
          if(last)seam(last,row,M.flat);
          last=row;
        }
        const axis=yaw+.141;
        const length=inner?.625:.578;
        thin(core(.121),core(length-.087,.079,axis),.008,.005,'#e8ba5b',4);
        thin(core(length-.107,.079,axis),core(length+.043,.066,axis),.014,.011,'#764131',5);
      }
    }
    for(let k=0;k<6;k++){
      const x=-2.35+k%3*.987,y=-4.092,z=1.443+Math.floor(k/3)*2.175;
      crock(k,x,y,z);
      if(k<3)herb(x,y,z+.781,k);
      else tulip(x,y,z+.781,k-3);
    }
    // 枝条先越过釉口再向下生长。叶柄各从藤上的一个节点分出，
    // 叶心和翻折边共用一条中肋。右侧沿着架面转弯，给手轮让出完整的圆。
    function cascade(x,hand,nodes){
      const ink=hex('#305847'),glaze=hex('#75a05b'),sun=hex('#c6d275');
      const point=t=>{
        const top=Math.min(1,t/.34),rest=Math.max(0,t-.34);
        const y=-4.012+.438*(1-(1-top)**2)+.023*sin(t*9.24);
        const h=4.393+.423*sin(top*2.512)-rest*(hand<0?2.808:2.413);
        return [x+hand*(.042+.114*sin(6.12*t)-.087*t+.083*sin(3.53*t)),y,h];
      };
      let prev=P(...point(0));
      for(let j=1;j<=nodes*2;j++){
        const t=j/(2*nodes),tip=point(t),q=P(...tip);
        m.stem(prev,q,.0135-t*.007,.013-t*.007,'#60814b',M.flat,5);
        prev=q;
        if(j%2||j<4)continue;
        const seed=H(j+42,hand+37),dir=(j%4?1:-1)*hand;
        const size=(1-.337*t)*(.816+.205*seed),w=.138*size;
        const lean=dir*(.084+.101*seed),roll=dir*(.175+.417*H(71,j+hand));
        const start=[tip[0]+.067*dir,tip[1]+.041,tip[2]-.071];
        m.stem(q,P(...start),.009,.006,'#779458',M.flat,4);
        const deep=dye(ink,glaze,.066+.413*seed),green=dye(deep,glaze,.491);
        const ridge=dye(glaze,sun,.154+.294*seed);
        let last;
        for(const [a,width,ear] of [[0,.007,0],[.058,.439,.112],[.153,.804,.135],[.281,1,.092],
          [.449,.952,.033],[.657,.655,0],[.824,.327,0],[1,.005,0]]){
          const d=sin(a*PI);
          const row=[-1,-.51,0,.51,1].map(side=>{
            const s=side*w*width,off=s*roll,e=Math.abs(side);
            const p=P(start[0]+s+lean*(.745*a+.255*a*a),
              start[1]+.061*d+off+.04*a*a-.043*e*d,
              start[2]-.497*size*a+e*size*ear+.063*d+.361*off);
            const N=point3(-roll+side*.447,1,.24-.851*a+.247*d);
            const pigment=side===0?dye(green,ridge,.273+.298*d):dye(deep,green,.197+.41*a+.217*side);
            return V(p,N,pigment,[side,a]);
          });
          if(last)seam(last,row,M.leaf);
          last=row;
        }
      }
    }
    cascade(-2.35,-1,11);
    cascade(-.376,1,9);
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
      // 黄铜鹅颈从石台抬起，龙头口对准槽心。
      const cx=sinkX,cy=sinkY;
      // 磨钝的石脚、釉陶束腰和烧在釉下的水草纹。细节在槽唇的投影内，
      // 不往走道上加柜门把手。转角插值比直段密，靠近水面也不会像折纸。
      const shape=(i,X,Y,h,n=28,curve=.432)=>{
        const a=i*2*Math.PI/n,c=Math.cos(a),s=Math.sin(a);
        const g=t=>Math.sign(t)*Math.pow(Math.abs(t)<1e-8?0:Math.abs(t),curve);
        return P(cx+X*g(c),cy+Y*g(s),h);
      };
      const shell=(X,Y,h,x,y,t,col,mat=M.stone,n=28,curve=.432)=>{
        const pt=(k,a,b,e)=>shape(k,a,b,e,n,curve);
        let p=pt(0,X,Y,h),q=pt(0,x,y,t);
        for(let j=1;j<=n;j++){
          const r=pt(j,X,Y,h),s=pt(j,x,y,t);
          m.quad(p,r,s,q,col,mat);p=r;q=s;
        }
      };
      const band=(X,Y,h,x,y,t,col,mat)=>shell(X,Y,h,x,y,t,col,mat,16,.257);
      band(.309,.672,.025,.315,.676,.217,'#776249');
      band(.315,.676,.217,.291,.649,.324,'#c0a181');
      band(.291,.649,.324,.282,.637,.426,'#7d5d47',M.plank);
      band(.282,.637,.426,.286,.641,2.505,'#487375',M.flat);
      band(.286,.641,2.505,.313,.663,2.627,'#a7804e',M.metal);
      band(.313,.663,2.627,.313,.663,2.796,'#89694c',M.plank);
      B(cx-.29,cy-.486,cx-.262,cy+.486,.557,2.336,'#3d6564',M.flat);
      const mark=(y,h,deep=0)=>P(cx-.291-deep,cy+y,h);
      // 细腰上的水草和蓬松的小穗随釉面微弯。上下压边与两道暗槽齐平。
      for(const h of [.475,2.346])band(.285,.64,h,.288,.645,h+.064,'#d5b985',M.flat);
      for(const d of [-1,1]){
        const a=.26*d;
        for(let j=0;j<5;j++){
          const level=.66+j*.281,y=a+.061*d*Math.sin(j*1.04),v=a+.061*d*Math.sin((j+1)*1.04);
          m.quad(mark(y+.009,level),mark(y-.009,level),mark(v-.008,level+.281),mark(v+.008,level+.281),'#b6ba94',M.flat);
          const sign=d*(j%2?1:-1),len=.132+.02*(j%3);
          const tail=mark(y,level+.008,.002),tip=mark(y+sign*len,level+.228,.003);
          const mid=mark(y+.56*sign*len,level+.14,.005);
          const light=mark(y+.276*sign*len,level+.184,.002),shadow=mark(y+.826*sign*len,level+.064,.002);
          m.quad(tail,sign>0?light:mid,tip,sign>0?mid:light,'#d1c190',M.flat);
          m.quad(tail,sign>0?mid:shadow,tip,sign>0?shadow:mid,'#7e9b86',M.flat);
        }
        const crown=mark(a-.051*d,2.079,.003);
        for(let j=0;j<5;j++){
          const t=2*Math.PI*j/5;
          const petal=(x,y)=>mark(a-.051*d+.097*(x*Math.sin(t)+y*Math.cos(t)),2.079+.217*(x*Math.cos(t)-y*Math.sin(t)),.004);
          m.quad(crown,petal(.553,-.224),petal(1,0),petal(.553,.224),'#d6c7a3',M.flat);
        }
        m.ball(...mark(a-.051*d,2.079,.004),.026,.052,'#bc854a',M.metal,3,6);
      }
      shell(.312,.666,2.761,.35,.706,2.914,'#836547');
      shell(.35,.706,2.914,.357,.721,3.217,'#b19773');
      shell(.357,.721,3.217,.356,.719,3.256,'#dab991');
      shell(.356,.719,3.256,.342,.704,3.301,'#cfb28b');
      shell(.342,.704,3.301,.318,.679,3.319,'#d8c8ac');
      shell(.318,.679,3.319,.278,.622,3.301,'#e2d4bc');
      shell(.278,.622,3.301,.259,.603,3.247,'#aa9272');
      shell(.259,.603,3.247,.245,.59,3.064,'#817660');
      // 水槽是室内浅水。釉色从落水处向内壁积深，不借用外海的大波法线。
      const up=[0,0,1],origin=P(cx-.012,cy,3.105);
      for(let i=0;i<28;i++){
        const tint=j=>['#8fb8aa','#96bdaf','#77a89e','#74a099','#7caaa2','#94b7a9','#a4c1b0'][Math.floor(j%28/4)];
        const a=shape(i,.252,.599,3.123),b=shape(i+1,.252,.599,3.123);
        const c=shape(i,.192,.505,3.108),d=shape(i+1,.192,.505,3.108);
        const edge=i<5||i>21?'#3c6260':'#577f75';
        m.triN(a,b,c,up,up,up,edge,edge,tint(i),M.metal);
        m.triN(c,b,d,up,up,up,tint(i),edge,tint(i+1),M.metal);
        m.triN(origin,c,d,up,up,up,'#b0c5b3',tint(i),tint(i+1),M.metal);
      }
      // 龙头下方的小漪和竖窗反光被桶沿打断，避开中心接水处。
      for(const [r,t,width,len] of [[.072,.34,.011,2.8],[.11,2.74,.008,1.2],[.156,-.43,.009,2.18],[.239,-2.7,.006,1.5]]){
        const pt=(i,k)=>P(cx-.098+(r+.64*k)*.561*Math.cos(t+len*i/9),cy+(r+k)*Math.sin(t+len*i/9),3.117);
        for(let j=0;j<9;j++){
          const w=i=>width*(.096+Math.sin(i*Math.PI/9));
          m.quad(pt(j,0),pt(j,w(j)),pt(j+1,w(j+1)),pt(j+1,0),'#d3dbc3',M.metal);
        }
      }
      const gold='#bf8b51',dark='#745133',verdigris='#406963';
      const tapX=cx+.271,tapY=cy+.004;
      CY(tapX,tapY,3.201,3.477,.113,.097,dark,M.metal,10);
      CY(tapX,tapY,3.47,4.671,.078,.063,gold,M.metal,10);
      for(const h of [3.421,3.617,4.132,4.556])
        CY(tapX,tapY,h,h+.059,.094,.098,h<3.5?HOME.edge:verdigris,M.metal,9);
      rainSpout(m,P,cx+.075,tapY,4.667,.195,.639,.061,gold);
      CY(cx-.12,tapY,4.52,4.822,.069,.074,verdigris,M.metal,10);
      for(const h of [4.517,4.683])CY(cx-.12,tapY,h,h+.048,.08,.077,gold,M.metal,10);
      m.stem(P(tapX,tapY-.013,3.961),P(tapX,tapY+.17,3.961),.041,.044,dark,M.metal,7);
      for(let j=0;j<3;j++){
        const angle=j*2.094,q=P(tapX+.102*Math.cos(angle),tapY+.169,3.961+.219*Math.sin(angle));
        m.stem(P(tapX,tapY+.169,3.961),q,.031,.027,gold,M.metal,5);
        m.ball(...q,.042,.074,verdigris,M.metal,3,5);
      }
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
      for(const [i,y] of F.fixed.mealColumns.entries())for(const f of [-2.5,1.7])
        F.fixed.mealStool(new F.TM(m,u+f,v+y,f<0?3:1,z),i);
      m.pk(0);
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
      CY(...lampByChair,0,.39,.41,.332,HOME.dark,M.plank,9);
      CY(...lampByChair,.39,2.36,.155,.134,HOME.wood,M.plank,7);
      CY(...lampByChair,2.36,2.6,.482,.476,HOME.honey,M.plank,12);
      CY(...lampByChair,2.59,2.799,.235,.202,HOME.oxide,M.metal,10);
      CY(...lampByChair,2.786,4.012,.073,.056,HOME.copper,M.metal,8);
      CY(...lampByChair,3.761,5.014,.454,.271,'#f1d6a3',M.glow,12);
      CY(...lampByChair,3.733,3.868,.473,.456,HOME.oxide,M.metal,12);
      CY(...lampByChair,4.939,5.086,.296,.276,HOME.oxide,M.metal,12);
      CY(...lampByChair,5.063,5.219,.094,.063,HOME.copper,M.metal,8);
      for(let j=0;j<6;j++){
        const a=j*Math.PI/3,q=(d,h)=>P(lampByChair[0]+d*Math.cos(a),lampByChair[1]+d*Math.sin(a),h);
        m.stem(q(.456,3.845),q(.278,4.975),.015,.015,HOME.honey,M.metal,4);
      }
      PP.FURN.fixed.woolRug(new PP.FURN.TM(m,u+.5,v,0,z+.009),2.4,.037);
    });
    pod('bath',({B,CY,P,pad,mounted})=>{
      m.pk(144);
      // 水面低于卷边，不能把浴盆的口封成实心白柱。
      basin(m,P,2.33,0,1.926,2.375,'#e6dcc8','#83babb',M.water);
      for(const [x,y,r] of [[.995,.293,.139],[1.029,-.262,.142],[3.563,.549,.169],[3.26,-.719,.267],[2.641,1.334,.141],[3.306,-1.093,.129]]){
        suds(m,P,x,y,2.066,r,x+y);
      }
      // 墙边的弯铜管接向屋顶集雨槽。开口向着盆里，辘轳朝外，所有部件和原浴盆共用拾取编号。
      const ceiling=roomH(RM.bath);
      CY(4.336,0,.11,ceiling-.071,.101,.092,'#86603d',M.metal,9);
      for(const h of [.321,1.951,4.281,7.913,ceiling-.463]){
        CY(4.336,0,h,h+.303,.136,.134,HOME.oxide,M.metal,9);
        CY(4.336,0,h+.084,h+.156,.138,.137,HOME.copper,M.metal,9);
      }
      rainSpout(m,P,3.879,0,8.201,.456,1.117,.078,HOME.copper);
      CY(3.422,0,8.117,8.457,.133,.107,HOME.oxide,M.metal,9);
      CY(3.422,0,7.848,8.132,.419,.113,HOME.copper,M.metal,12);
      CY(3.422,0,7.736,7.857,.415,.425,HOME.oxide,M.metal,12);
      for(let j=0;j<10;j++){
        const a=j*.62832;
        CY(3.422+.294*Math.cos(a),.294*Math.sin(a),7.693,7.783,.039,.039,'#bc8653',M.metal,5);
      }
      const rim=(j,h,r)=>P(2.33+r*Math.cos(j*.2618),r*Math.sin(j*.2618),h);
      for(let j=0;j<24;j++){
        m.quad(rim(j,.761,1.662),rim(j+1,.761,1.662),rim(j+1,1.473,1.793),rim(j,1.473,1.793),
          j%2?'#708e84':'#65897f',M.flat);
        const top=(t,h)=>rim(j+t,1.102+h,1.747+h*.181);
        m.quad(top(.135,0),top(.5,.264),top(.866,0),top(.5,-.254),j%2?HOME.honey:'#b5bfa4',M.flat);
      }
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
    pod('store',({B,CY,P})=>{
      m.pk(148);
      // 下层陶坛瓶腹宽，上层装常用的香料，釉面留一圈没有上色的粗胎。
      B(4.431,-.684,4.623,1.486,.116,8.646,HOME.dark,M.plank);
      for(const y of [-.652,1.437]){
        B(3.776,y-.067,4.538,y+.067,.12,8.587,HOME.wood,M.plank);
        B(3.716,y-.094,3.884,y+.094,.04,.625,HOME.dark,M.plank);
      }
      for(let q=0;q<=4;q++){
        const h=.474+q*1.961;
        B(3.71,-.692,4.628,1.513,h,h+.198,HOME.honey,M.plank);
        B(3.693,-.665,3.731,1.477,h+.014,h+.092,HOME.wood,M.plank);
        for(const y of [-.621,1.42])m.disc(...P(3.684,y,h+.079),.036,'u',HOME.copper,M.metal,7);
        if(q===4)continue;
        const count=q===2?4:3;
        for(let k=0;k<count;k++){
          const i=(q*3+k)%7;
          const r=(q===2?.202:.254)*(.844+.151*H(k+13,q)),t=(q===2?.931:1.135)+.373*H(k+22,q);
          const x=4.052+.088*H(k+38,q),v=-.53+(k+.5)*(1.877/count),z=h+.199;
          const glaze=['#bf8f59','#b26952','#81976c','#5e847e','#85534a','#857a50','#967251'][i];
          const paler=shade(glaze,1.184),earth=shade(glaze,.742),size=i%3===2?.76:.665;
          const jar=(a,b,l)=>P(x+r*a,v+r*b,z+l*t);
          vessel(m,jar,[[.61,0],[.71,.069,earth],[.985,.236,glaze],[1,.529,paler],
            [.921,.631,glaze],[size,.69,earth],[size+.074,.742,paler],
            [size+.1,.839,HOME.dark,M.plank],[size,.891,HOME.wood,M.plank],[0,.891,HOME.honey,M.plank]],10);
          const cap=(a,b,l)=>jar(a,b,l+.891);
          vessel(m,cap,[[.213,0],[.24,.087,HOME.copper,M.metal],[0,.104,HOME.edge]],7);
          const label=(y,w,d)=>jar(-1.028+.44*y*y-d,y,w);
          for(let k=-2;k<2;k++){
            const a=k*.302,b=a+.302;
            m.quad(label(a,.244,0),label(b,.244,0),label(b,.513,0),label(a,.513,0),i%2?HOME.ivory:'#e6c790',M.flat);
          }
          const mark=i%3===1?HOME.clay:i%3===2?'#6d633b':HOME.oxide;
          leafClasp(m,label,-.107,.373,.089,.103,.025,-.174,mark);
          leafClasp(m,label,.133,.396,.093,.079,.041,.098,mark);
        }
      }
      m.pk(152);
      const [u,v,z]=P(0,0,0);
      PP.FURN.fixed.storageHeater(new PP.FURN.TM(m,u,v,0,z));
      // 陶管束箍、压接片与温度计。刻度盘的中心和活动指针同轴。
      for(const h of [3.777,5.539,6.936,9.126]){
        CY(3.508,-2.329,h,h+.092,.378,.389,HOME.copper,M.metal,14,false);
        CY(3.508,-2.329,h+.092,h+.15,.388,.376,HOME.dark,M.metal,14,false);
      }
      const dial=(u,v,d)=>P(3.181-d,-2.329+u,4.699+v*2.45);
      vessel(m,dial,[[.176,0],[.218,.135,HOME.dark,M.metal],[.278,.143,HOME.copper,M.metal],
        [.277,.198,HOME.edge,M.metal],[.243,.213,HOME.copper,M.metal],[.223,.204,HOME.dark,M.metal],[0,.204,HOME.ivory]],22);
      for(let j=0;j<=10;j++){
        const a=1.254*Math.PI-j*.151*Math.PI;
        const p=(r,k)=>dial(Math.cos(a+k)*r,Math.sin(a+k)*r,.209);
        m.tri(p(.206,-.049),p(.206,.049),p(j%5?.154:.117,0),j>7?HOME.clay:HOME.dark,M.flat);
      }
      for(const y of [-2.961,-1.78]){
        const p=(u,h,d)=>P(2.747-d,y+u,h);
        leafClasp(m,p,0,2.789,.075,.166,.026,-.018,HOME.copper);
      }
      m.pk(0);
      for(let k=0;k<4;k++){
        const x=-1.962+k*1.202,y=-4.151+.15*(x/1.962)**2;
        const oak=k===1?'#ab7551':k===2?'#875235':HOME.wood;
        vessel(m,(a,b,h)=>P(x+a,y+b,h),[[.466,0],[.539,.356,oak,M.plank],[.562,1.175,oak,M.plank],
          [.517,2.154,oak,M.plank],[.485,2.356,HOME.dark,M.plank],[.423,2.369,HOME.honey,M.plank],[.397,2.276,HOME.dark,M.plank],[0,2.276,oak,M.plank]],12);
        for(const [h,r]of [[.294,.551],[1.134,.574],[2.041,.542]])
          CY(x,y,h,h+.125,r,r-.006,HOME.oxide,M.metal,12,false);
        const bung=.181*Math.cos(k),off=.179*Math.sin(k);
        CY(x+bung,y+off,2.271,2.341,.074,.083,HOME.honey,M.plank,9);
        for(const dy of [-.23,0,.227]){
          const w=Math.sqrt(.381*.381-dy*dy);
          m.quad(P(x-w,y+dy,2.281),P(x+w,y+dy,2.281),P(x+w,y+dy+.014,2.281),P(x-w,y+dy+.014,2.281),HOME.dark,M.flat);
        }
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
        B(x-.093,y-.084,x+.093,y+.084,.114,3.565,HOME.wood,M.plank);
        B(x-.112,y-.098,x+.112,y+.098,1.766,1.996,HOME.oxide,M.metal);
      }
      // 下层湿木在通风，干柴单独放在架顶，能看见搬走的空缺。
      for(const x of [1.608,2.99]){
        B(x-.118,-2.27,x+.118,2.27,2.312,2.486,HOME.wood,M.plank);
      }
      for(let j=0;j<2;j++)for(let k=0;k<10-j;k++){
        const y=(k-(9-j)*.5)*.432,z=.836+j*.921;
        log(1.4+H(k+6,j)*.26,y,z,3.604-Math.abs(y)*.155,k+3*j);
      }
      m.pk(0);
    });
    pod('green',({B:box,CY:post,P:base})=>{
      // 窗边木架避开东门第一根束柱。底脚落在花房抬高的一层石板上，
      // 手柄和通到屋脊的机构仍以世界标高安装。
      const floor=roomGround('green');
      const B=(a,b,c,d,h,k,...args)=>box(a+.179,b+.28,c+.179,d+.28,h,k,...args);
      const CY=(x,y,h,k,...args)=>post(x+.179,y+.28,h===0?floor:h,k,...args);
      const P=(x,y,h)=>base(x+.179,y+.28,h);
      m.pk(157);
      // 长架贴着暖气阀一侧的窗弧，留出外门和四个花盆的照看位置。
      for(const x of [-2.779,.059]){
        CY(x,-4.13,0,3.865,.076,.072,HOME.wood,M.plank,6);
        CY(x,-4.13,3.829,3.97,.089,.073,HOME.copper,M.metal,6);
      }
      for(let k=0;k<2;k++){
        const h=1.209+k*2.175;
        B(-2.90,-4.461,.122,-3.816,h,1.443+k*2.175,HOME.honey,M.plank);
        // 圆边、阴线和前沿。两层的侧边都封口，朝门与朝水桶看不到空壳。
        const mould=[[0,.003,'#69402c'],[.035,.021,'#966144'],[.049,.063,'#ab7355'],[.05,.094,'#c5925c'],
          [.035,.115,'#794631'],[.038,.135,'#70412e'],[.058,.154,'#daa565'],[.06,.191,'#bd854e'],
          [.049,.22,'#d5a665'],[.017,.234,'#cc965a'],[0,.234,'#bb8453']];
        const side=(x,i)=>P(x,-3.816+mould[i][0],h+mould[i][1]);
        for(let j=1;j<mould.length;j++){
          m.quad(side(-2.9,j-1),side(.122,j-1),side(.122,j),side(-2.9,j),mould[j][2],M.plank);
          for(const x of [-2.9,.122])m.tri(P(x,-3.801,h+.134),side(x,j-1),side(x,j),mould[j][2],M.plank);
        }
        for(const x of [-2.9,.122])m.tri(P(x,-3.801,h+.134),side(x,0),side(x,mould.length-1),HOME.wood,M.plank);
      }
      glasshouseBench(m,P);
      // 斜撑和双扣固定花架。藤蔓只从顶层花盆边垂落，不越过阀门。
      for (const [x,s] of [[-2.779,1],[.059,-1]]) {
        m.stem(P(x,-4.13,.42),P(x+s*.576,-4.13,1.346),.052,.053,HOME.wood,M.plank,4);
        for(let j=0;j<2;j++){
          const stud=(r,z)=>P(x,-3.756+r,1.326+j*2.175+z);
          m.stem(stud(-.049,0),stud(.021,0),.066,.058,HOME.oxide,M.metal,8);
          m.stem(stud(.019,0),stud(.034,0),.047,.039,HOME.edge,M.metal,8);
          m.disc(...stud(.034,0),.039,'v',HOME.copper,M.metal,8);
        }
      }
      m.pk(156);
      const water=(x,y,h)=>base(x,y,h+floor);
      basin(m,water,3.4,-2.8,.487,1.46,HOME.wood,'#9ac6c9',M.water);
      // 注水桶的铜提梁靠向窗侧，不会挡住桶口。
      const handle=i=>{
        const h=Math.sin(i*Math.PI/10);
        return water(3.4+.472*Math.cos(i*Math.PI/10),-2.8-.247*h,1.254+1.129*h);
      };
      for(let i=0;i<10;i++){
        const grip=i>=4&&i<6,r=grip?.047:.023;
        m.stem(handle(i),handle(i+1),r,r,grip?HOME.dark:HOME.copper,grip?M.plank:M.metal,5);
      }
      m.pk(165);
      // 暖管沿矮墙转弯入地，阀杆水平穿过手轮，四条轮辐均可从室内看见。
      const pipe=[[.6,-4.7,1.185],[1.602,-4.553,1.185],[2.391,-4.267,1.185],
        [2.48,-4.179,.881],[2.48,-4.179,floor+.074]];
      for(let k=1;k<pipe.length;k++)m.stem(base(...pipe[k-1]),base(...pipe[k]),.073,.073,HOME.copper,M.metal,7);
      post(.6,-4.7,floor,3.32,.115,.115,HOME.oxide,M.metal,8);
      for(const h of [floor+.037,1.04,2.653,3.281])post(.6,-4.7,h,h+.163,.147,.146,HOME.copper,M.metal,8);
      m.stem(base(.6,-4.7,3.23),base(.6,-4.246,3.23),.109,.117,HOME.copper,M.metal,8);
      m.pk(0);
    });
    if (show('green')){
      heatingMeter(m);
      if(!o.livePots)heatingLink(m,o.thermostat||0,false);
      GPOTS.forEach(([x,y],i)=>{
        m.pk(160+i);
        nurseryPot(m,i);
        if(!o.livePots)petalsInPot(m,i,o.pots?.[i]);
        m.pk(0);
      });
    }
    pod('bedroom',({P,pad,B,CY})=>{
      m.pk(166);
      // 浴室斜门内角在 (3.695,1.664)。床帮、褥子、被面与碰撞都在门槛以内。
      chamberOak(m,P,B,CY,pad);
    });
    if(show('bedroom'))bedsideLamp(m,null);
    pod('laundry',({B,CY,P,pad})=>{
      m.pk(167);
      basin(m,P,2.694,0,1.163,2.224,HOME.wood,'#9ac9cf',M.water);
      for(let k=0;k<4;k++)suds(m,P,2.263+(k%3)*.37,(k-2)*.26,1.936,.169,k);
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
    if(!o.focus&&cut==null){m.pk(0);roofOptic(m);}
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
        S:FS,zOf:()=>roomGround(id),pinkBed:o.pinkBed,idx:it=>o.furn.indexOf(it)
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
  // 一丛叶先有背光的体积，再在朝光面用小笔触描叶缘。主树、岸树、檐下吊兰各有自己的尺度。
  const LEAF=o=>o.season==='autumn'?['#784f3e','#aa6846','#ca914f','#ac8a57']:
    o.season==='spring'?['#3c6c59','#628356','#8faf68','#719255']:
    o.season==='winter'?['#37555a','#4d6966','#88a590','#677f76']:['#385c53','#506f54','#8aa25d','#677f51'];
  const dye=(a,b,k)=>a.map((v,i)=>v+(b[i]-v)*k);
  const point3=(x,y,z)=>{const d=Math.hypot(x,y,z)||1;return [x/d,y/d,z/d];};
  // 叶缘先展到圆肩，再拢向弯尖。中脉与纸薄的两侧共用一条脊，避免近看只剩两块三角。
  function brushLeaf(m,base,a,length,width,rise,tint,normal,tipDip=.16,fruit=false){
    const c=Math.cos(a),s=Math.sin(a),ridge=tipDip*length;
    const twist=Math.sin(2.27*a+14.83*base[0]+.712*base[2]);
    const q=(t,k,h)=>{
      const y=width*(k+twist*.119*t*t);
      return [base[0]+length*c*t-s*y,base[1]+length*s*t+c*y,base[2]+rise*t+h];
    };
    const up=point3(normal[0],normal[1],normal[2]+.214);
    const mat=fruit?M.flat:M.leaf;
    const dye=k=>tint.map(v=>Math.min(1,v*k));
    const v=(p,n,c)=>({p,n,c}),pt=(t,w,h,j,k)=>v(q(t,w,h),
      point3(normal[0]-.372*j*s,normal[1]+.372*j*c,normal[2]-.098),dye(k));
    const root=v(base,normal,dye(.712)),tip=v(q(1,0,-ridge*.372),normal,dye(1.148));
    const mid=v(q(.473,0,ridge*.902),up,dye(fruit?1.255:1.048));
    const tri=(a,b,c)=>m.triN(a.p,b.p,c.p,a.n,b.n,c.n,a.c,b.c,c.c,mat);
    for(const j of [-1,1]){
      const bias=j*twist;
      const k=.936+.081*j+.041*bias;
      const A=pt(.208+.024*bias,j*.721,ridge*.258+.123*width*bias,j,k*.887);
      const B=pt(.456-.026*bias,j*(1-.043*bias),ridge*.42+.174*width*bias,j,k);
      const C=pt(.736+.036*bias,j*(.712+.087*bias),ridge*.196+.128*width*bias,j,k*1.098);
      if(j<0){tri(root,A,mid);tri(A,B,mid);tri(B,C,mid);tri(C,tip,mid);}
      else{tri(A,root,mid);tri(B,A,mid);tri(C,B,mid);tri(tip,C,mid);}
    }
    if(fruit){
      m.stem(base,mid.p,.0047,.0038,'#a7b274',M.flat,4);
      m.stem(mid.p,tip.p,.0036,.0017,'#a4b367',M.flat,4);
    }
  }
  function bough(m,q,r,h,colors,seed,opts={}){
    const {snow=false,blossom=false,large=false,portico=false,grove=false}=opts;
    const prev=m.sway, c=colors.map(g3.hex);
    const dark=dye(c[0],g3.hex('#304951'),.24),mid=dye(c[1],c[3]||c[1],.23);
    const light=blossom?g3.hex('#edccc0'):dye(c[2],g3.hex('#c4c786'),.14),ice=g3.hex('#d0d8df');
    const tau=Math.PI*2,n=large?8:portico?5:r>1.21?3:1,curves=large?13:9,rows=large?6:4;
    const lobes=[];
    for(let j=0;j<n;j++){
      const a=seed*.813+j*2.399,d=j===0?0:large?.415+H(j,seed)*.347:portico?.435+H(j,seed)*.224:.507;
      const s=n===1?1:portico?(!j?.681:.415+H(j,seed+3)*.124):!j?.734:large?.403+H(j,seed+3)*.18:.615;
      const up=n===1?0:!j?.29:.53*(H(seed,j+3)-.725);
      const xyz=[q[0]+Math.cos(a)*d*r,q[1]+Math.sin(a)*d*r,q[2]+up*h];
      lobes.push({xyz,r:r*s,h:h*s*(.81+.356*H(seed+2,j)),id:seed*91+j*267});
    }
    for(const L of lobes){
      const {xyz,id}=L;
      const orient=(a,up)=>{
        const d=Math.sqrt(Math.max(0,1-up*up));
        return point3(d*Math.cos(a),d*Math.sin(a),up*.927+.255);
      };
      const at=(a,up)=>{
        const l=Math.sqrt(Math.max(0,1-up*up)),w=1+.112*Math.sin(3*a+up*1.61+id)+.077*Math.cos(6*a+.72*id);
        const z=up+.128*l*Math.cos(a*3+id+up*2.07),wx=L.r*l*w;
        const p=[xyz[0]+wx*Math.cos(a),xyz[1]+.944*wx*Math.sin(a),xyz[2]+L.h*z];
        const n=orient(a,up),k=.44+.37*up+.072*Math.sin(a*3+id)+.065*Math.cos(z*8+a);
        let ink=k<.559?dye(dark,mid,Math.max(0,k*1.62)):dye(mid,light,Math.min(.87,(k-.559)*2.1));
        if(snow&&up>.41)ink=dye(ink,ice,Math.min(1,.458+1.31*(up-.41)));
        return {p,n,ink};
      };
      m.sway=large?.409:.241;
      const cloth=[];
      for(let i=0;i<=rows;i++){
        const row=[];
        for(let k=0;k<curves;k++)row.push(at(k*tau/curves+.28*i/rows,-Math.cos(Math.PI*i/rows)));
        cloth.push(row);
      }
      const plate=(a,b,c)=>m.triN(a.p,b.p,c.p,a.n,b.n,c.n,a.ink,b.ink,c.ink,M.leaf);
      for(let i=0;i<rows;i++)for(let k=0;k<curves;k++){
        const t=(k+1)%curves;
        if(i)plate(cloth[i][k],cloth[i][t],cloth[i+1][k]);
        if(i<rows-1)plate(cloth[i+1][k],cloth[i][t],cloth[i+1][t]);
      }
      // 随体积而变的钩笔。用邻近颜色和小叶组切开轮廓，避开两团叶冠重合的内部面。
      const count=large?(snow?37:63):portico?32:n===1?31:grove&&!snow?22:18;
      for(let i=0;i<count;i++){
        const a=i*2.399+id,up=(i+.47)/count*1.951-.975;
        const {p,n,ink}=at(a,up);
        const buried=lobes.some(B=>B!==L&&((p[0]-B.xyz[0])**2+(p[1]-B.xyz[1])**2)/B.r**2+((p[2]-B.xyz[2])/B.h)**2<.856);
        if(buried)continue;
        const foot=dye(p,xyz,portico||grove?.141:.103);
        const first=i%4===0?-1:1;
        m.sway=portico?.273:large?.413+H(id,i)*.21:.259+H(id,i)*.134;
        const span=L.r*(portico?.443+H(id,i+99)*.234:grove?.396+H(id,i+99)*.179:.255+H(id,i+99)*.138);
        const hue=dye(ink,light,snow||up<.19?.118:.28);
        for(let j=first;j<=1;j+=2){
          const len=span*(j===1?1:.741);
          brushLeaf(m,foot,a+j*.43,len,len*.422,len*(.72*up+.183+.283*Math.sin(a+id)),hue,n,.391);
        }
      }
    }
    m.sway=prev;
  }
  // 挂藤沿母枝垂直向下生长。先检查整条枝条，遇到邻屋就截断，不能隔着房间把两端连起来。
  function ivyBlocked(x,y,z,pad,host){
    // 两处敞开设施的东、西出入口靠近楼墙，给人、手持物和准星留净空。
    if(z<10&&Math.abs(x-SHRINE.u-1.224)<2.34+pad&&Math.abs(y-SHRINE.v)<1.92+pad)return true;
    if(z<10&&Math.abs(x-WORKSHOP.u)<2.784+pad&&Math.abs(y-WORKSHOP.v)<2.307+pad)return true;
    if(z<9&&(inMod(bower,x,y,-pad)||inMod(seaview,x,y,-pad)))return true;
    return ROOMS.some(r=>r.id!==host&&z>Z[r.lv]-.47&&z<Z[r.lv]+roomH(r)+.52&&inRoom(r,x,y,-pad));
  }
  function vine(m,o,pts,seed,r=.55,host=null,front=null) {
    const colors=(o.season==='autumn'?['#804e39','#aa6743','#a58448','#8e6444']:['#3e6754','#5f7850','#789259','#567357']).map(g3.hex);
    const sw=m.sway;
    const blocked=(q,pad)=>ivyBlocked(q[0]+m.ox,q[1]+m.oy,q[2]+m.oz,pad,host);
    for(let i=1;i<pts.length;i++){
      const a=pts[i-1],b=pts[i],scale=1-(i-.5)/pts.length*.524,d=r*scale;
      if(blocked(a,.174)||blocked(b,.174))break;
      m.sway=host?.078125:.113;
      m.stem(a,b,.05*scale,.043*scale,'#6e583c',M.leaf,4);
      const n=front===null?5:6;
      for(let j=0;j<n;j++){
        const p=dye(a,b,(j+.29)/n),rv=H(seed+i,j),rt=H(j+27,seed+i);
        if(blocked(p,.725*d))continue;
        const t=front===null?(i*13+j)*2.399+seed:front+(j%2?1:-1)*(.64+rt*.806);
        const len=d*(.395+.455*rv);
        const tint=colors[(j+i)%colors.length];
        const normal=point3(Math.cos(t)*.593,Math.sin(t)*.593,.672);
        m.sway=.193+.165*rt;
        const h=front===null?-.285-rv*.251:.145-.596*rt;
        if(host)briar(m,p,t,len,h,(j%2?-.11:.17),tint,2,5);
        else brushLeaf(m,p,t,len,len*(j%3===0?.55:.391),h,tint,normal,.323);
      }
    }
    m.sway=sw;
  }
  function ivyOnWall(m,o,r,side,seed,height,cut){
    const {n,step,bays,cells}=wallProfile(r);
    const [u,v,R]=r.c,z=Z[r.lv],dir=side===0?1:-1;
    const base=Math.round((r.deg+dir*53)*D2R/step+n);
    for(let j=0;j<5;j++){
      const k=(base+dir*(j%2?1:-1)*Math.ceil(j/2)+n)%n;
      if(cells[k].door||bays[k]||!fullPanel(cut,r,k))continue;
      // 藤根咬进石台，侧向摆动不越过一跨。上层从木托板外侧沿竖筋爬。
      const a=(k+.5)*step,dx=Math.cos(a),dy=Math.sin(a);
      const pts=[];
      for(let i=0;i<=10;i++){
        const t=i*.1,w=R+.263+.094*Math.sin(1.96*t)+.03*Math.sin(19*t+seed);
        const off=.255*Math.sin(i*.871+seed)*(.33+.67*t);
        pts.push([u+w*dx-off*dy,v+w*dy+off*dx,z+.086+t*height]);
      }
      if(ivyBlocked(...pts[0],.468,r.id))continue;
      vine(m,o,pts,seed,.672,r.id,a);
      break;
    }
  }
  /* 松树：笔直的树干，一层层往上收的针叶（0.40 树种随机） */
  function pine(m, o, u, v, z, h, seed) { m.stem([u, v, z - 0.3], [u, v, z + h], 0.32 * Math.min(1.3, h / 8), 0.06, '#5a4030', M.bark != null ? M.bark : M.plank); const N = Math.max(3, Math.round(h / 2.2)); for (let i = 0; i < N; i++) { const t = i / N, zz = z + h * (0.28 + t * 0.66), r = h * 0.3 * (1 - t * 0.8) + 0.4; m.foliage(u, v, zz, r, 0.75 + r * 0.18, ['#2f5a3a', '#3a6a44', '#467a4c'], 18, seed * 3 + i, 0.5); if (o.snow) m.ball(u, v, zz + 0.4, r * 0.8, 0.2, '#eef4fa', M.snow, 4, 9); } }
  function tree(m, o, u, v, z, h, seed, lean = 0.3, sp = 'oak') {
    if (sp === 'pine') return pine(m, o, u, v, z, h, seed);
    // 岛缘树木沿用生态系统给出的种类、年龄、倾斜和实际落点。最低的枝杈要比人头高。
    const autumn=o.season==='autumn',birch=sp==='birch',snow=!!o.snow;
    const cols=birch?(autumn?['#837348','#b4934e','#deb875']:['#5c7a56','#819e5d','#a9bc7c']):
      sp==='fruit'?(autumn?['#866138','#b58442','#d7ab64']:['#425f48','#657e4a','#99aa60']):
      sp==='maple'?(autumn?['#783b31','#af573c','#cb8253','#bb7049']:['#3f6153','#648753','#91a465']):LEAF(o);
    const bark=birch?'#e2d6bc':'#826046',R=k=>H(seed,k),th=Math.max(h*.48,10),g=Math.min(1.3,h/8);
    const top=[u+lean*1.2,v,z+th],sway=m.sway;
    // 按枝的实际长轴取截面。树干靠近地面渐宽，外露根沿斜坡收进土中。雪色留在向上的面。
    function limb(a,b,r0,r1,sd,trunk=false){
      const n=trunk?11:6,steps=trunk?13:4,tau=Math.PI*2;
      const dx=b[0]-a[0],dy=b[1]-a[1],dz=(b[2]-a[2])*.408,run=Math.hypot(dx,dy),len=Math.hypot(run,dz)||1;
      const c=run?dx/run:Math.cos(sd),s=run?dy/run:Math.sin(sd);
      const pts=[],rings=[],bend=trunk?.294+.152*R(sd):.082+.061*R(sd);
      const center=t=>{
        const drift=Math.sin(t*Math.PI),lateral=bend*drift*Math.sin(t*6.059+sd);
        const dip=trunk?.146*drift*Math.cos(t*9.323+sd):-drift*.179;
        return [a[0]+dx*t-s*lateral+c*dip*dz/len,a[1]+dy*t+c*lateral+s*dip*dz/len,
          a[2]+(b[2]-a[2])*t+dip*run/(.408*len)];
      };
      for(let j=0;j<=steps;j++){
        const t=j/steps,q=center(t),r=r0+(r1-r0)*t;
        pts.push(q);
        rings.push(Array.from({length:n},(_,i)=>{
          const b=i*tau/n+sd+.365*t,flare=trunk?Math.pow(1-t,8)*(.38+R(i+sd)*.742):.022;
          const w=r*(1+.142*Math.cos(5*b+t*1.416)+flare);
          const x=w*Math.cos(b),y=w*Math.sin(b);
          return [q[0]-s*x-c*y*dz/len,q[1]+c*x-s*y*dz/len,q[2]+y*run/(.408*len)];
        }));
      }
      branchSkin(m,pts,rings,bark,.368,sd,snow);
      return center;
    }
    const spine=limb([u,v,z-.36],top,.519*g,.282*g,seed,true);
    const tips=[],nb=h>7?4:3;
    for(let k=0;k<nb;k++){
      const a=k*6.2832/nb+R(k+10)*1.1,out=h*(.15+R(k+20)*.08),up=h*(.18+R(k+30)*.14);
      const from=spine(1-h*.08*(k%2)/th),mid=[from[0]+Math.cos(a)*out,from[1]+Math.sin(a)*out,from[2]+up];
      limb(from,mid,.264*g,.124*g,seed+k);
      for(const sign of [-1,1]){
        const b=a+sign*.6+(R(k+40)-.5)*.4;
        const tip=[mid[0]+Math.cos(b)*h*.1,mid[1]+Math.sin(b)*h*.1,mid[2]+h*(.06+R(k+sign+50)*.104)];
        limb(mid,tip,.115*g,.033*g,seed+2*k+sign);tips.push(tip);
      }
    }
    const crown=[top[0]+lean*.6,top[1],top[2]+h*(birch?.513:.42)];
    limb(top,crown,.226*g,.074*g,seed+112);tips.push(crown);
    m.sway=sway;
    return tips.map((t,k)=>{
      const last=k===tips.length-1,rr=h*(last?.214:.145+R(k+60)*.04);
      const p=[t[0],t[1],t[2]-.15*rr];
      bough(m,p,rr,rr*(birch?1.364:1.098+.38*R(k+11)),cols,seed*3+k,{grove:true,snow});
      return [...p,rr];
    });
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
  // 场景线程和主线程从相同的结构边界选地。不依赖上一次画树时留下的全局坐标。
  function gardenBounds(){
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
  }
  const margins=[
    [5.27,8.46,8.74,43,-1], // 落金果的林缘老树，年轮沿用老档的长期生长量
    [8.312,4.72,6.92,27,0],
    [2.917,11.841,6.49,118,1]
  ];
  const herbs=[
    [6.79,6.487,1.27],[5.163,11.307,1.33],[4.15,9.783,1.126],[7.526,8.197,.637],
    [9.824,3.931,.628],[3.739,7.735,.572],[5.132,12.45,.754],[6.577,10.819,.726],
    [39.188,8.437,.723],[40.531,10.336,.789],[39.968,11.278,.602],
    [-.809,28.479,.57],[3.457,37.527,.861],[4.115,37.282,.768],[.092,29.9,.418]
  ];
  const traceBeds=[[6.331,10.059,.218],[39.659,9.711,.588],[7.23,11.819,.468],[5.288,9.337,.484]];
  function groundClear(x,y,pad){
    if(!CITY||!Number.isFinite(x+y+pad))return false;
    if(!CITY.BUSY||!CITY.FLAT)gardenBounds();
    if(!CITY.inBasin(x,y,.86+pad)||CITY.inPond(x,y,pad+.9)||CITY.inSpring(x,y,-pad-.2)||
       CITY.verge(x,y)<pad+.036||CITY.BUSY.some(([u,v,r])=>(x-u)**2+(y-v)**2<(r+pad)**2)||
       CITY.FLAT.some(([a,b,c,d])=>x>a-pad&&x<c+pad&&y>b-pad&&y<d+pad))return false;
    if(y<6.7&&x>5){
      const trail=CITY.SHORE_PATH;
      for(let i=1;i<trail.length;i++){
        const [u,v]=trail[i-1],dx=trail[i][0]-u,dy=trail[i][1]-v;
        const t=Math.max(0,Math.min(1,((x-u)*dx+(y-v)*dy)/(dx*dx+dy*dy||1)));
        if((x-u-dx*t)**2+(y-v-dy*t)**2<(.84+pad)**2)return false;
      }
    }
    return true;
  }
  function groveSites(){
    return margins.filter(([x,y])=>groundClear(x,y,.674));
  }
  // 只投影可见状态。天数、随机序列与旧样本中保存的落点不因进出场景改变。
  // 原树位若已被房间或泉池取代，蜂巢与风筝都随林缘实树，不在空中另造支撑。
  function forage(features){
    const sites=groveSites(),fruit=sites.find(t=>t[4]<0),points=[];
    const clear=(u,v,pad)=>groundClear(u,v,pad)&&!sites.some(([x,y])=>(x-u)**2+(y-v)**2<(pad+.574)**2)&&
      !traceBeds.some(([x,y,r])=>(x-u)**2+(y-v)**2<(r+pad)**2);
    for(let index=0;index<features.length;index++){
      const f=features[index],{id,k,n,sp,col}=f;
      if(!['wild','fruit','hive','fairy','meteor','kite'].includes(k))continue;
      const seed=Number.isFinite(id)?id:index*197+41,tree=k==='fruit'||k==='hive'||k==='kite';
      let best=-1,at;
      const near=f.near==null?null:points.find(q=>q.id===f.near);
      const wish=k==='wild'?Math.min(1.52,Math.max(.4,f.r||.7)):k==='fairy'?.94:k==='meteor'?.42:k==='fruit'?.51:.31;
      const consider=(x,y,bias)=>{
        const u=Math.round(x*1000)/1000,v=Math.round(y*1000)/1000;
        let r=wish;
        while(r>.254&&!clear(u,v,r))r*=.76;
        if(r<=.254)return;
        let gap=3;
        for(const q of points)if(q.k!=='kite')gap=Math.min(gap,Math.hypot(u-q.u,v-q.v)/(q.r+r));
        const affinity=near?1/(1+Math.abs(1.74-Math.hypot(near.u-u,near.v-v))):0;
        const score=r/wish+Math.min(gap,1)*1.46+affinity*.5+bias;
        if(score>best){best=score;at={u,v,z:CITY.GT,r};}
      };
      if(Number.isFinite(f.u+f.v)&&(!tree||fruit&&Math.hypot(f.u-fruit[0],f.v-fruit[1])<2.16))consider(f.u,f.v,4);
      if(tree&&fruit&&!at){
        const [x,y]=fruit,angle=k==='fruit'?.371:k==='hive'?2.77:-.76;
        for(let j=0;j<12;j++){
          const a=angle+j*2.4,d=(k==='fruit'?1.569:1.27)+.319*H(seed,j);
          consider(x+d*Math.cos(a),y+d*Math.sin(a),.6/(1+j));
          if(best>2.96)break;
        }
      }
      if(!at||(!tree&&best<2)){
        const start=Math.floor(H(seed,17)*herbs.length);
        for(let j=0;j<48;j++){
          const [x,y,w]=herbs[(start+j)%herbs.length],a=6.283*H(seed,j+13),d=w*Math.sqrt(H(seed,j+123));
          consider(x+d*Math.cos(a),y+d*Math.sin(a),.041*H(seed,j+65));
          if(best>2.47)break;
        }
      }
      if(at)points.push({k,id,index,...at,sp,col,ripe:!!f.item,n});
    }
    return points;
  }
  /* 植物：岩顶外沿一圈林子（避开码头、花廊、出水口和树根），小屋墙上的爬藤，回廊外沿垂下来的藤 */
  // 果树的老枝伸向林外。蜂蜡包着同一根树枝，风筝尾带从真实枝梢垂下。
  function orchardCanopy(m,o,x,y,z,h,lean,tips){
    const home=o.eco||{},features=home.feat||[],bark='#654634';
    const crown=[x+lean*1.2,y,z+Math.max(h*.48,10)];
    const arm=[x-.864,y+.31,z+10.67],fork=[x-1.426,y+.756,z+10.441];
    m.stem(crown,arm,.201,.133,bark,M.bark,7);
    m.stem(arm,fork,.151,.082,bark,M.bark,6);
    for(let j=0;j<(home.scars||0);j++){
      const t=.07+j*.148;
      const along=f=>arm.map((v,i)=>v+(fork[i]-v)*f+[.028,.028,-.089][i]);
      m.stem(along(t),along(t+.132),.034,.019,'#392e2a',M.bark,4);
    }
    if(home.bloom&&!o.snow)for(let i=0;i<tips.length;i++){
      const [a,b,c,r]=tips[i],theta=Math.atan2(b-y,a-x);
      const source=[a,b,c+.15*r],twig=[a+.846*r*Math.cos(theta),b+.846*r*Math.sin(theta),c-.419*r];
      m.stem(source,twig,.062,.018,bark,M.bark,5);
      for(const sign of [-1,1]){
        const u=theta+.742*sign,petal=[twig[0]+.187*Math.cos(u),twig[1]+.187*Math.sin(u),twig[2]+.158*sign];
        m.stem(twig,petal,.018,.013,'#805537',M.bark,4);
        florets(m,petal,u,.153+.039*H(i,363),sign<0?'#f6e7d7':'#f2ddcf',i*19+sign);
      }
    }
    if(features.some(f=>f.k==='hive')){
      const [a,b,c]=fork;
      for(let i=0;i<5;i++){
        const r=[.226,.351,.384,.319,.222][i];
        m.blob(a+.033*i,b-.012*i,c-.282*i,r,.282,i%2?'#a67442':'#bf8f55',M.bark,33+i,4,10);
      }
      m.ball(a+.403,b-.015,c-.814,.062,.127,'#463321',M.bark,4,6);
    }
    const kites=features.filter(f=>f.k==='kite');
    for(let j=0;j<kites.length;j++){
      const [a,b,c,r]=tips[(2*j+1)%tips.length],d=Math.atan2(b-y,a-x);
      const origin=[a,b,c+.15*r],pt=(u,v,w=0)=>[a+(r*.978+w)*Math.cos(d)-Math.sin(d)*u,b+(r*.978+w)*Math.sin(d)+Math.cos(d)*u,c+v];
      const tint=dye(g3.hex(kites[j].col||'#bb6451'),g3.hex('#a98b6c'),.449),rim='#ead5b7';
      const top=pt(0,.152),bottom=pt(.047,-1.684),cross=pt(.021,-.584,.096);
      m.stem(origin,top,.014,.012,'#bd9959',M.cloth,4);
      for(const sign of [-1,1]){
        const side=pt(.447*sign,-.525);
        m.tri(top,side,cross,sign>0?tint:rim,M.cloth);
        m.tri(bottom,cross,side,sign<0?tint:rim,M.cloth);
        m.stem(side,cross,.011,.012,'#87664b',M.plank,4);
      }
      m.stem(top,cross,.011,.012,'#87664b',M.plank,4);
      m.stem(cross,bottom,.012,.009,'#87664b',M.plank,4);
      const sw=m.sway;m.sway=.419;
      let last=bottom;
      for(let i=0;i<6;i++){
        const p=pt(.054+.119*Math.sin(i*.923+.37*j),-2-i*.317,.057*Math.sin(i));
        m.quad(last,[last[0]+.059,last[1]+.041,last[2]], [p[0]+.059,p[1]+.041,p[2]],p,i%2?tint:rim,M.cloth);
        last=p;
      }
      m.sway=sw;
    }
  }
  function coppiceStump(m,x,y,h,k,burnt){
    const z=CITY.GT,bark=burnt?'#4c3832':'#73563d';
    m.stem([x,y,z-.16],[x+.058,y,z+.946],.375,.26,bark,M.bark,8);
    if(burnt){
      for(let j=0;j<5;j++){
        const a=1.257*j,c=.194*Math.cos(a),s=.194*Math.sin(a),q=[x+c,y+s,z+.744];
        m.stem(q,[x+c*1.1+.158,y+s*.92,z+1.124+1.243*H(k,j)],.107,.031,j%2?'#605042':'#382e2b',M.bark,5);
      }
      return;
    }
    // 落木朝林隙内倒，避开房基、步道和崖线。两端分别入土，菌盖与木心相接。
    const a=k===27?2.408:-.083,v=Math.sin(a),u=Math.cos(a);
    let L=0;
    while(L+.25<h*.43&&groundClear(x+u*(L+.25),y+v*(L+.25),.383)&&
       Math.hypot(x+u*(L+.25)-margins[0][0],y+v*(L+.25)-margins[0][1])>1.26)L+=.25;
    if(L<.62)return;
    const p=(t,w,d)=>[x+u*t-v*w,y+v*t+u*w,z+.216+d];
    m.stem(p(.11,0,.073),p(L,0,0),.321,.228,bark,M.bark,8);
    m.stem(p(L-.067,0,0),p(L+.011,0,0),.182,.163,'#b58554',M.plank,8);
    m.blob(...p(L*.48,0,.257),.289,.14,'#78804c',M.moss,6,4,9);
    for(let i=0;i<3;i++){
      const q=p(L*(.381+.161*i),-.148,.137),tip=p(L*(.381+.161*i),-.194,.49+.128*H(k,i));
      m.stem(q,tip,.029,.036,'#cdb185',M.bark,5);
      m.ball(...tip,.108,.089,i%2?'#945036':'#af7745',M.flat,4,7);
    }
  }
  function plants(m, cut, o) {
    if (cut && cut.lv < 1) return;
    if(CITY&&!cut)for(const [x,y,size,seed,gi] of groveSites()){
      const fruit=gi<0,z=CITY.GT,eco=o.eco;
      const growth=fruit?.918+.118*(eco?.tree||0):eco?.grove?.[gi]??.8;
      if(!growth)continue;
      if(growth<0){coppiceStump(m,x,y,size,seed,growth===-2);continue;}
      const [species,lean,scale]=fruit?['fruit',.119,1]:eco?.gsp?.[gi]||['oak',.221,1];
      const h=size*(.12+.88*growth)*Math.min(1.07,scale);
      if(h<4.5){
        m.stem([x,y,z-.127],[x+.107,y,z+h],.12*(h/4)+.04,.03,'#714e37',M.bark,6);
        bough(m,[x+.107,y,z+h*.8],.4+h*.18,.35+h*.15,LEAF(o),seed,{snow:o.snow});
      }else{
        const tips=tree(m,o,x,y,z,h,seed*13+5,lean,species);
        if(fruit)orchardCanopy(m,o,x,y,z,h,lean,tips);
      }
    }
    for(const r of ROOMS) {
      if(!r.pod||r.noShell||(cut&&cut.lv<r.lv))continue;
      for(let k=0;k<2;k++){
        const growth=.55+.6*(o.eco?.vine??.75),height=(7+H(k,r.id.length)*3)*growth;
        ivyOnWall(m,o,r,k,r.id.length*7+k,Math.min(height,roomH(r)-.62),cut);
      }
    }
    if (!o.snow) for (const lv of [2, 3]) { if (cut && cut.lv < lv) continue; for (let k = 0; k < 10; k++) { const a = k * 0.63 + lv, rr = GAL[lv] - 0.2; dangle(m, o, TC[0] + Math.cos(a) * rr, TC[1] + Math.sin(a) * rr, Z[lv] - 0.8, 3 + H(k, lv) * 5, k + lv * 10, true); } }
  }
  // 凸窗的底板不能只画一块平木板。从主屋的梁架挑出两根悬臂，
  // 平直上弦落在圆墙边的压枋上，弯撑从外端回抱墙脚。二层最低处也高过站立眼高。
  function cantilever(m,r){
    const [a,b,c,d]=r.r,z=Z[r.lv],mid=(b+d)/2;
    const carrier=RM[r.parent],R=carrier.c[2],cx=a+.5-R;
    const lap=(v,pad=.247)=>cx+Math.sqrt((R+pad)**2-(v-mid)**2);
    const main='#62493b',heart='#8b694f',tar='#433a36',grain='#ac8359',shoe='#425051';
    const tie=(x,y,h,X,Y,H,w,k,t,mat=M.plank)=>beam(m,[x,y,z-h],[X,Y,z-H],w,k,t,mat);
    // 上层落在另一间屋的墙头时收成圈梁。门厅上方已有一整跨挑廊。
    if(r.lv<2||r.id==='hut8'||r.id==='hut7'){
      m.box(a,b,z-1.2,c,d,z-1,HOME.dark,M.plank);
      return;
    }
    const sill=c+.068,below=ROOMS.find(q=>q.lv===carrier.lv-1&&q.c&&Math.hypot(q.c[0]-carrier.c[0],q.c[1]-carrier.c[1])<.5);
    const ledge=carrier.stilts,stack=r.id==='hut0'||r.id==='hut1';
    const overhang=(x,v,h)=>[x,v,z-h];
    const plank=(v,h,w,k,tip,c,mat=M.plank)=>tie(lap(v,-.372),v,h,tip,v,h,w,k,c,mat);
    const beamEnds=[b+.287,d-.287];
    // 不从下方看见空壳。板端略微错开，远处仍是一整块暗面。
    for(let j=0;j<9;j++){
      const v=b+(d-b)*j/9,w=b+(d-b)*(j+1)/9;
      m.box(a+.021,v+.003,z-1.15,c+.063+.015*H(j,19),w-.003,z-.992,shade(heart,.705+.156*H(j,a)),M.plank);
    }
    for(const v of [b+.06,mid,d-.06])plank(v,1.234,.067,.138,c+.18,tar);
    tie(sill,b-.218,1.32,sill,d+.218,1.32,.179,.391,main);
    tie(sill+.119,b-.205,1.024,sill+.119,d+.205,1.024,.086,.098,grain);
    tie(sill,b-.115,1.681,sill,d+.115,1.681,.173,.069,tar);
    if(stack){
      for(const v of beamEnds)plank(v,1.268,.177,.287,c+.31,heart);
      return;
    }
    const pin=(u,v,h,side,r0=.067)=>{
      const A=overhang(u,v,h),B=overhang(u,v+side*.089,h);
      m.stem(A,B,r0,r0*.681,'#b79264',M.metal,7);
    };
    // 观景窗和东侧书角的支座下方有拱窗。先检查每只铁靴实际覆盖的下层墙格，
    // 任一只遇到窗洞就把整对牛腿收至窗楣枋，保留窗冠、玻璃和采光。
    const onOpening=below&&beamEnds.some(v=>{
      const p=toW(r,lap(v,.294),v),{step,n,cells,bays}=wallProfile(below);
      const theta=Math.atan2(p[1]-below.c[1],p[0]-below.c[0]);
      return [-.31,0,.31].some(d=>{
        const k=(Math.floor((theta+d/(R+.25))/step)+n)%n;
        return cells[k].door||bays[k];
      });
    });
    const heel=below?(onOpening?z-Z[below.lv]-11.417:5.166):ledge?4.178:4.849;
    for(const v of beamEnds){
      const sign=v<mid?-1:1,s=lap(v,.294);
      const reach=sill-s;
      // 低楼墙头给横梁让榫。没有下层墙的高窗直接连到母屋下的承重木柱。
      plank(v,1.498,.183,.382,c+.357,main);
      plank(v,1.724,.197,.078,c+.365,heart);
      m.box(s-.163,v-.17,z-heel-.154,s+.121,v+.17,z-1.146,main,M.plank);
      if(!below){
        const root=ledge?1.748:2.683;
        tie(s-root,mid+(v-mid)*.761,1.523,s-.037,v,1.523,.178,.319,main);
        tie(s-root,mid+(v-mid)*.761,1.727,s,v,heel-.151,.162,.338,main);
        tie(s-root,mid+(v-mid)*.761,1.779,s,v,heel+.154,.178,.078,heart);
      }
      // 两榀带脊弯材与穿销。截面跟着曲线渐窄，不把平面斜片当梁。
      const layout=(t,side,extra=0)=>{
        const w=.174+.061*(1-t)+extra;
        return [s+.021+t*(reach-.156),v+side*w,z-heel+(heel-1.749)*(.596*t+.404*(t*(2-t)))+.322*Math.sin(Math.PI*t)];
      };
      const arc=(t,side,k)=>{const pt=layout(t,side,k===2?.021:0);pt[2]+=[.321,.164,-.238,-.354][k];return pt;};
      for(let i=0;i<5;i++){
        const l=i/5,h=(i+1)/5;
        for(const dir of [-1,1]){
          for(let k=0;k<3;k++)m.quad(arc(l,dir,k),arc(h,dir,k),arc(h,dir,k+1),arc(l,dir,k+1),[grain,main,heart][k],M.plank);
        }
        for(const k of [0,3])m.quad(arc(l,-1,k),arc(h,-1,k),arc(h,1,k),arc(l,1,k),k?tar:heart,M.plank);
      }
      for(const t of [0,1])m.quad(arc(t,-1,0),arc(t,-1,3),arc(t,1,3),arc(t,1,0),main,M.plank);
      const collar=(u,h,G)=>{
        m.box(u-.102,v-.212,z-h-G,u+.123,v+.212,z-h+G,shoe,M.metal);
        m.box(u-.109,v-.222,z-h+G-.085,u+.13,v+.222,z-h+G-.012,HOME.copper,M.metal);
        for(const d of [-1,1])pin(u,v+.196*d,h,d);
      };
      collar(c+.18,1.442,.405);
      collar(s+.029,heel-.152,.426);
      const infill=layout(.438,1)[2];
      m.box(s+reach*.434-.091,v-.118,infill,s+reach*.434+.074,v+.118,z-1.576,main,M.plank);
      pin(s+reach*.434,v+sign*.111,z-infill-.644,sign,.058);
      const X=layout(.072,-sign);
      tie(X[0],X[1],z-X[2],s+reach*.435,mid-.506*sign,1.302,.099,.183,heart);
    }
    const V=beamEnds;
    for(let j=0;j<2;j++){
      const v=V[j],x=lap(v,-.025);
      tie(x,v,1.407,sill-.36,V[1-j],1.407,.09,.178,heart);
    }
    // 下弦外端倒角，向上挂进窗角柱。
    for(const v of [b-.091,d+.091]){
      m.box(sill-.174,v-.113,z-1.527,sill+.213,v+.113,z+.077,tar,M.plank);
      m.box(sill-.185,v-.127,z-.935,sill+.226,v+.127,z-.826,HOME.copper,M.metal);
    }
  }

  function hutExtras(m, cut, o) {
    for (const r of HUTS) { if (!showLv(cut, r.lv) || o.focus && r.id!==o.focus) continue; inFrame(m, r, () => { const [a, b, c, d] = r.r, z = Z[r.lv];
      if(!o.focus)cantilever(m,r);
      const cv = (b + d) / 2, use = r.use;
      if (hutInterior(m, r, z, a, b, c, d, cut)) { m.pk(0); return; }
      if (use === 'sit') { m.box(c - 1.3, b + 0.4, z, c - 0.35, d - 0.4, z + 1.6, '#a8784a', M.plank); m.box(c - 1.2, b + 0.5, z + 1.6, c - 0.4, d - 0.5, z + 2, '#e8a0b0', M.cloth); m.box(c - 1.1, cv - 0.6, z + 2, c - 0.5, cv + 0.6, z + 2.8, '#f6e0a0', M.cloth); }
      else if (use === 'read') { m.box(c - 1.3, b + 0.4, z, c - 0.35, d - 0.4, z + 6, '#7a5030', M.plank); for (let i = 0; i < 2; i++) for (let j = 0; j < 4; j++) m.box(c - 1.25, b + 0.6 + j * (d - b - 1.2) / 4, z + 1 + i * 2.6, c - 0.5, b + 0.9 + j * (d - b - 1.2) / 4, z + 2.8 + i * 2.6, ['#c85a4a', '#5a8ad8', '#e8c860', '#7fc8a8'][(i + j) % 4], 0); }
      else if (use === 'drink') { m.box(c - 1.3, b + 0.4, z, c - 0.35, d - 0.4, z + 4.4, '#c8a878', M.plank); m.cyl(c - 0.8, cv, z + 4.4, z + 5.6, 0.4, 0.35, '#f4f0e8', 0, 8); m.cyl(c - 0.8, cv + 0.9, z + 4.4, z + 5, 0.3, 0.25, '#e8a0b0', 0, 8); }
      else { m.box(c - 1.3, b + 0.4, z, c - 0.35, d - 0.4, z + 2.6, '#8a5a3a', M.plank); m.box(c - 1.2, b + 0.6, z + 2.6, c - 0.4, cv, z + 4, '#a8784a', M.plank); m.cyl(c - 0.8, d - 1, z + 2.6, z + 4.2, 0.45, 0.45, '#8a5a3a', M.plank, 8); } m.pk(0);
    }); }
  }
  /* 每个小隔间按名字单独布置：东西都靠尽头墙（c 那边）和两侧墙的后半段，门口（a 那边）进来的路空着；外面窗下挂花箱、门边一盏小灯 */
  // 橡果扣皮靴。外底、鞋帮和翻出的衬里共用脚型，前掌比后跟宽，鞋尖略上翘。
  function rainBoot(m,p,side){
    const leather=side===1?'#36565b':'#385b60',sole='#4e3530',rim='#a67448',silk='#d2b586';
    const last=[
      [.014,.37,.176,-.118],[.057,.378,.186,-.118,sole],[.12,.379,.185,-.118,'#362928'],
      [.153,.374,.182,-.119,rim],[.167,.369,.18,-.12,sole],[.219,.354,.175,-.121,leather],
      [.306,.323,.167,-.118,'#446b69'],[.352,.261,.163,-.081,leather],[.42,.185,.138,-.026,'#2f5153'],
      [.51,.154,.135,-.006,leather],[.556,.156,.146,-.006,'#4a7070'],
      [.594,.139,.141,0,leather],[.844,.165,.155,.013,'#436868'],
      [.881,.158,.157,.009,leather],[.923,.169,.158,.003,sole],
      [1.018,.171,.158,-.001,rim],[1.058,.168,.159,-.003,sole],
      [1.113,.177,.169,-.003,leather],[1.18,.192,.177,-.003,'#385657'],[1.193,.204,.185,-.007,sole],
      [1.225,.202,.185,-.007,silk],[1.312,.205,.181,-.007,'#cba273'],
      [1.361,.184,.165,-.007,silk],[1.36,.145,.131,-.007,'#956440'],
      [1.304,.142,.128,-.007,'#5c3931'],[1.133,.14,.125,-.007,'#372627'],[1.11,0,0,0,'#302320']];
    const pt=(j,i)=>{
      const [z,w,r,d]=last[j],t=i*Math.PI/8,a=Math.cos(t),k=Math.sin(t),foot=j<8;
      return p(d+w*a,r*k*(1-(foot?.178:.043)*a),z+
        (foot?Math.max(0,-a-.51)**2*.226+.023*(1-j/9)*Math.max(0,a-.57):.016*a-.008*k*side));
    };
    for(let j=1;j<last.length;j++)for(let i=0;i<16;i++){
      const col=last[j][4],cloth=j===21||j===22;
      const c=cloth&&!(i%2)?shade(col,.906):col;
      if(j===last.length-1)m.tri(pt(j-1,i),pt(j-1,i+1),p(0,0,1.11),c,M.flat);
      else m.quad(pt(j-1,i),pt(j-1,i+1),pt(j,i+1),pt(j,i),c,M.flat);
    }
    for(const f of [-1,1]){
      for(let i=0;i<2;i++){
        const x=-.101+i*.122;
        m.stem(p(x,side*.165,.968+f*.048),p(x+.111,side*.165,.968+f*.048),.009,.009,HOME.edge,M.metal,5);
      }
      m.stem(p(.009+f*.106,side*.165,.919),p(.009+f*.106,side*.165,1.017),.009,.009,HOME.edge,M.metal,5);
    }
    m.stem(p(.182,.015,1.021),p(.203,.015,1.387),.022,.033,sole,M.flat,5);
    m.stem(p(.203,.015,1.387),p(.139,.015,1.373),.033,.031,rim,M.flat,5);
    for(let i=0;i<5;i++){
      const x=-.342+i*.103;
      m.stem(p(x,-.122,.041),p(x,.122,.041),.024,.024,'#342422',M.flat,5);
    }
  }
  function furled(m,p,col,edge,leanX,leanY){
    const wood='#754734',seam=shade(col,.68),brass=HOME.edge;
    const v=(x,y,h)=>p(x+leanX*h,y+leanY*h,h);
    const lower=1.68,high=2.958+leanX*1.43;
    const point=(i,j)=>{
      const a=i*Math.PI/12+.14*j,k=(j/7),r=[.123,.144,.157,.153,.133,.143,.183,.243,.202,.059][j];
      const petal=(i%3===0?.74:i%3===2?1.02:.986),w=petal*r*(1+.04*Math.sin(a*3+k));
      return v(w*Math.cos(a),w*Math.sin(a),lower+(high-lower)*[0,.14,.41,.48,.514,.58,.88,1,.994,.94][j]+
        (j>=6?.123*(petal-.901):0)+.022*Math.sin(a*4+k));
    };
    const levels=[null,seam,col,shade(col,.89),seam,edge,col,col,edge,seam];
    for(let j=1;j<levels.length;j++)for(let i=0;i<24;i++){
      const tone=j===5||j===8?levels[j]:shade(levels[j],i%3===0?.81:i%3===1?1.024:.927);
      m.quad(point(i,j-1),point(i+1,j-1),point(i+1,j),point(i,j),tone,M.flat);
    }
    for(let i=0;i<24;i+=3){
      m.stem(point(i,7),point(i,6),.014,.006,brass,M.metal,4);
    }
    m.stem(v(0,0,1.4),v(0,0,high+.056),.046,.051,wood,M.plank,9);
    m.stem(v(0,0,high+.039),v(0,0,high+.143),.059,.063,brass,M.metal,9);
    // 弯把蒸弯为一段，留掌宽的开口，并把搭扣朝前露出。
    function handle(i){
      if(i===0)return v(0,0,high+.122);
      const a=(i-1)*Math.PI/12;
      return v(-.034*(1-Math.cos(a)),.167*(1-Math.cos(a)),high+.239+.407*Math.sin(a));
    }
    for(let i=0;i<16;i++)m.stem(handle(i),handle(i+1),.054,.054,i===15?brass:wood,i===15?M.metal:M.plank,7);
    m.ball(...handle(16),.058,.121,wood,M.flat,4,8);
    m.ball(...v(-.146,.017,lower+(high-lower)*.548),.027,.069,brass,M.metal,3,7);
  }
  // 穿的是门厅里左侧的蜂蜡披风，扣在衣钩的皮圈和收拢的前襟都与布料接触。
  function waxCape(m,p,red){
    const clay=red?'#a65c4d':'#c28a4b',lining=red?'#653336':'#633f30';
    const accent=red?'#de9b76':'#edc58c',braid=red?'#deb88a':'#e7c791';
    const n=22,turn=Math.PI*2;
    function pleat(section){
      function at(j,i){
        const [h,rx,ry,depth]=section[j],a=i*turn/n;
        const wave=(.23*Math.sin(a*3-1.8)+.48*Math.cos(6*a+.4*h)+.24*Math.sin(8*a-.27*h));
        const y=ry*Math.sin(a),f=1+wave*.153;
        return p(depth+rx*Math.cos(a)*f,y*f,h+.054*wave-.129*Math.abs(y));
      }
      for(let j=1;j<section.length;j++){
        const [h,,,,ink=clay]=section[j];
        for(let i=0;i<n;i++){
          const a=(i+.5)*turn/n;
          const dye=shade(ink,.947+.118*Math.sin(6*a+h*.41)-.043*Math.sin(8*a-.26*h)+.04*Math.cos(a));
          m.quad(at(j-1,i+1),at(j-1,i),at(j,i),at(j,i+1),dye,M.flat);
        }
      }
    }
    const delta=red?.126:0;
    pleat([[1.012+delta,.15,.492,-.026],[.94+delta,.21,.504,-.009,lining],
      [.988+delta,.223,.513,-.004,accent],[1.062+delta,.222,.512,-.004,lining],
      [1.102+delta,.219,.509,-.011,braid],[1.798,.184,.429,-.022],
      [2.386,.167,.399,-.023],[2.919,.168,.412,-.037],[3.372,.118,.418,-.087],
      [3.628,.079,.236,-.078],[3.68,.054,.094,-.064,lining]]);
    // 两袖有重力下垂的弧度。袖口做反折和里布，透出皮袢和铜扣。
    for(const side of [-1,1]){
      const u=(x,y,h)=>{
        const f=(h-1.386)*.5;
        return p(-.014+x+.021*Math.sin(2*h),
          side*(.521-.15*f*f+.034*Math.sin(f*4+side*.46))+y,h+.105*side*y);
      };
      vessel(m,u,[[0,1.49],[.085,1.406,lining],[.102,1.392,HOME.dark],[.112,1.448,accent],
        [.116,1.526,lining],[.108,1.563,braid],[.105,1.691,clay],[.12,2.213,shade(clay,.92)],
        [.106,2.382,shade(clay,.81)],[.136,2.574,clay],[.13,3.123,shade(clay,1.04)],
        [.093,3.372,clay],[0,3.458,clay]],10);
      m.ball(...u(.114,0,1.524),.029,.057,HOME.copper,M.metal,4,7);
    }
    pleat([[2.619,.218,.526,.005],[2.564,.244,.534,.01,lining],
      [2.614,.255,.547,.017,accent],[2.654,.251,.534,.017,lining],[2.71,.251,.534,.016,braid],
      [2.872,.246,.503,.017,clay],[3.142,.234,.474,.017],[3.395,.144,.374,-.096],
      [3.536,.096,.321,-.137,accent]]);
    // 兜帽靠后折在衣领上，开口绕成椭圆后凹回暗衬。
    const lip=[[-.219,3.593,.041,.062],[-.174,3.585,.199,.288],[.014,3.58,.26,.366],
      [.202,3.539,.258,.34],[.272,3.511,.222,.298],[.264,3.503,.196,.281],
      [.236,3.517,.183,.249],[.209,3.541,.119,.176],[.197,3.539,0,0]];
    const brim=(i,j)=>{
      const a=j*turn/16,[x,h,y,z]=lip[i];
      return p(x+z*Math.sin(a)*.285,y*Math.cos(a),h+z*Math.sin(a)+.015*Math.cos(4*a));
    };
    for(let i=1;i<lip.length;i++)for(let j=0;j<16;j++){
      const col=i===4?accent:i===5?braid:i>5?(i===6?lining:HOME.dark):clay;
      if(i===lip.length-1)m.tri(brim(i-1,j+1),brim(i-1,j),p(.197,0,3.539),col,M.flat);
      else m.quad(brim(i-1,j+1),brim(i-1,j),brim(i,j),brim(i,j+1),shade(col,1+.047*Math.sin(j*1.54)),M.flat);
    }
    for(const side of [-1,1]){
      const at=t=>p(.263+.036*Math.sin(t*4.1),side*(.041+.071*t+.028*Math.sin(t*5)),3.245-t*.453);
      for(let i=0;i<5;i++)m.stem(at(i/5),at((i+1)/5),.013,.012,braid,M.flat,5);
      m.ball(...at(1),.029,.086,HOME.copper,M.metal,3,7);
      for(let i=0;i<6;i++)m.ball(...p(.265,side*(.085+i*.061),2.716-i*.017+.04*Math.sin(i*.7)),.012,.044,braid,M.flat,2,5);
    }
    for(let i=0;i<3;i++){
      const h=1.423+i*.406,x=.224-i*.015;
      m.stem(p(x,-.065,h-.025),p(x,.065,h+.025),.021,.027,HOME.wood,M.plank,6);
      m.ball(...p(x+.019,0,h),.026,.063,HOME.edge,M.metal,3,7);
    }
  }
  // 城堡玻璃花房。外层是拉坯的红陶，口沿浸釉，再用泥浆勾一圈小叶。
  // 铭牌与盆位一起制作，翻种时只更换土、水和植株。
  function nurseryPot(m,i){
    const [x,y]=GPOTS[i],[u,v]=RM.green.c,t=Math.atan2(v-y,u-x),a=Math.cos(t),b=Math.sin(t);
    const glaze=['#6b8274','#8a6552','#54757c','#956157'][i],clay=['#ac775d','#b17c5d','#955941','#ac674a'][i];
    const foot=shade(clay,.71),edge=shade(glaze,.68);
    const steps=32,d=Math.PI*2/steps;
    const size=POT_SCALES[i],floor=roomGround('green');
    // 每只罐用不同的肩、腹、足和釉边。足下浅接水碟落在石板上，
    // 把釉唇留给种苗，培土面和手指摘花的位置不随机改变。
    const shape=[[.743,.887,1.016],[.655,.79,.983],[.948,1.069,.983],[.832,.839,1.012]][i];
    const [haunch,belly,neck]=shape,toe=POT_TOE[i],n=i===2?8:12;
    const point=(k,r,h)=>{
      const theta=k*d+t;
      const groove=i>0&&h>.482&&h<1.552?(.015+.006*i)*Math.cos(k*d*n):0;
      const width=(r+groove)*size;
      return [x+width*Math.cos(theta),y+width*Math.sin(theta),h];
    };
    const salt=['#caa378','#c4b99b','#87a29c','#d4a680'][i],enamel=shade(glaze,.921);
    const profile=[
      [toe+.038,floor,foot],[toe+.137,.319,shade(clay,.812)],[toe+.229,.491,clay],
      [toe+.238,.542,shade(clay,1.189)],[toe+.184,.546,enamel],[toe+.131,.433,HOME.dark],
      [toe+.039,.429,foot],[toe-.012,.557,foot],[haunch,.665,shade(clay,.889)],
      [belly,1.139,clay],[neck,1.482,clay],[neck-.021,1.527,shade(clay,.875)],
      [neck,1.561,salt],[1.047,1.616,edge],[1.062,1.708,glaze],
      [1.115,1.769,shade(glaze,.844)],[1.129,1.822,glaze],[1.129,1.876,salt],
      [1.129,1.904,glaze],[1.124,2.024,shade(glaze,1.143)],
      [1.081,2.118,shade(glaze,1.223)],[1.039,2.135,HOME.ivory],[1.022,2.135,glaze],
      [.989,2.094,edge],[.951,1.993,shade(clay,.748)],[.936,1.733,foot]
    ];
    for(let j=0;j<steps;j++){
      const kiln=.969+.022*H(14*i+j,7)+.031*Math.cos(j*d*i+1.56);
      for(let k=0;k<profile.length-1;k++){
        const [r,h,c]=profile[k],[r1,h1]=profile[k+1];
        m.quad(point(j,r,h),point(j+1,r,h),point(j+1,r1,h1),point(j,r1,h1),shade(c,kiln),k<12?M.plaster:M.flat);
      }
      if(j%2===0){
        // 手绘的枝、蓓蕾、水滴与羽叶。大笔触顺着弧面，末尾轻轻提笔。
        const ink='#f3dfaf',p=(s,h)=>point(j+s,1.133,h);
        const p0=p(0,1.937),tip=p(.031,2.012),rt=p(-.184,1.987);
        if(i===0||i===2){
          m.tri(p0,tip,rt,ink,M.flat);
          m.tri(p0,tip,p(.213,1.985),salt,M.flat);
          m.tri(p(-.796,1.991),p(-.192,1.94),p(-.279,1.979),ink,M.flat);
          m.tri(p(.796,1.991),p(.192,1.94),p(.279,1.979),ink,M.flat);
        }else{
          for(const k of [-1,1]){
            const a=p(.408*k,1.926);
            m.tri(p0,tip,a,ink,M.flat);m.tri(a,p(.638*k,1.997),p(.28*k,1.968),salt,M.flat);
          }
        }
      }
      m.tri(point(0,0,1.728),point(j,.943,1.738),point(j+1,.943,1.738),foot,M.soil);
    }
    // 承水碟正上方的回弯铜口。换床时排水，不给 3D 盆额外加按钮。
    const pipe=(r,z)=>point(2.43,toe+r,z);
    m.stem(pipe(-.064,.68),pipe(.143,.69),.056,.046,'#846049',M.metal,8);
    m.stem(pipe(.097,.69),pipe(.195,.676),.051,.041,'#b88349',M.metal,8);
    m.stem(pipe(.173,.689),pipe(.178,.607),.041,.033,'#ad7645',M.metal,8);
    m.stem(pipe(.177,.634),pipe(.178,.603),.045,.048,'#d9b274',M.metal,9);
    m.stem(pipe(.178,.608),pipe(.178,.602),.029,.029,'#503c30',M.flat,8);
    if(i%2===1)for(const hand of [-1,1]){
      // 窑烧圆耳畅通，耳根熔入胎土。大拇指能从上侧伸过。
      const grip=step=>{
        const a=.133+Math.PI*.924*step;
        return point(hand*(5.75+.293*Math.sin(a)),neck-.182+.302*Math.sin(a),1.365+.337*Math.cos(a));
      };
      for(let k=0;k<7;k++)m.stem(grip(k/7),grip((k+1)/7),.055,.055,k>1&&k<6?glaze:clay,M.flat,5);
    }
    const tag=(s,h,r=0)=>{
      const y0=h+2.866,off=-.538*size-.064*(y0-2.636)+r;
      return [x+a*off-b*(.319-s),y+b*off+a*(.319-s),Z[1]+y0];
    };
    m.stem(tag(0,-1.214),tag(0,-.099),.044,.038,HOME.honey,M.plank,6);
    // 牌子的上缘起小拱，正反面都封边，使用细衬线刻字。四号刻作 IV。
    const path=[[-.217,-.311],[.217,-.311],[.281,-.221],[.277,.212],[.199,.282],[0,.352],[-.201,.286],[-.277,.212],[-.281,-.221]];
    const back=k=>tag(...path[k],-.043),rim=k=>tag(...path[k],.029);
    const slip=k=>tag(path[k][0]*.86,path[k][1]*.81,.046);
    for(let k=0;k<path.length;k++){
      const n=(k+1)%path.length;
      m.tri(tag(0,0,-.043),back(k),back(n),HOME.wood,M.plank);
      m.quad(back(k),rim(k),rim(n),back(n),k>2&&k<7?HOME.honey:HOME.wood,M.plank);
      m.quad(rim(k),slip(k),slip(n),rim(n),glaze,M.flat);
      m.tri(tag(0,0,.046),slip(n),slip(k),HOME.ivory,M.flat);
    }
    const mark=(c,y,w,h)=>m.quad(tag(c-w,y-h,.054),tag(c-w,y+h,.054),tag(c+w,y+h,.054),tag(c+w,y-h,.054),HOME.dark,M.flat);
    const roman=s=>{
      mark(s,0,.0134,.143);mark(s,-.151,.035,.014);mark(s,.151,.038,.014);
    };
    if(i<3)for(let k=0;k<=i;k++)roman((k-i*.5)*.087);
    else{
      roman(-.118);
      for(const side of [-1,1]){
        const s=.061+.076*side;
        m.quad(tag(.054,-.162,.054),tag(s-.015,.149,.054),tag(s+.015,.149,.054),tag(.072,-.162,.054),HOME.dark,M.flat);
        mark(s,.151,.032,.014);
      }
    }
    for(const sign of [-1,1]){
      const z=sign*.191;
      m.tri(tag(z-.021,.034,.055),tag(z,.083,.055),tag(z+.021,.034,.055),glaze,M.flat);
      m.tri(tag(z+.021,.034,.055),tag(z,-.019,.055),tag(z-.021,.034,.055),edge,M.flat);
    }
  }
  function petalsInPot(m,i,pot) {
    const [x,y]=GPOTS[i],[u,v]=RM.green.c,plant=pot&&PP.LIFE?.PL[pot.id];
    const aquatic=plant?.water||plant?.id==='seagrape'||pot?.pool,t=Math.atan2(v-y,u-x);
    const plane=bedLevel(aquatic,pot?.wet);
    const at=(a,r,z)=>[x+Math.cos(a)*r*POT_SCALES[i],y+Math.sin(a)*r*POT_SCALES[i],Z[1]+z];
    const edge=(k,h,r)=>at(k*Math.PI/16+t,r,h);
    const earth=pot?.wet?'#514037':pot?.mulch?'#634b38':'#83573f';
    const cap=at(0,0,plane);
    // 培土与水线交会时，短波纹沿着泥面延续，避免露出从盆心向外伸出的三角尖。
    const soil=(X,Y)=>plane-.023*(X*X+Y*Y)+.0045*Math.sin(4.1*X-2.3*Y)*Math.cos(5.1*Y+1.15*i)
      +.0026*Math.sin(7.7*Y+2*X)*Math.sin(5*X+i);
    // 真实叶片的投影映在釉底。无浮叶时维持单个扇面。
    const canopy=plant?.id==='lotus'&&pot.stage>0&&CITY?.lilyCanopy?.(plant,pot.stage);
    if(pot?.stalks){
      if(plant&&CITY)CITY.specimen(m,plant,pot.stage,x,y,Z[1]+1.846,t,plane-1.846,null,false,'stalks');
      return;
    }
    if(canopy){
      const up=[0,0,1],tint=pot.wet?'#6c7765':'#736449';
      const spot=(j,r)=>{
        const a=t+j*Math.PI/16,d=POT_SCALES[i]*.952*r,ao=canopy(d*Math.sin(a-t),d*Math.cos(a-t));
        return {p:edge(j,plane,.952*r),uv:[Math.cos(a)*r,.5+.5*Math.sin(a)*r,0],c:shade(tint,ao)};
      };
      const fill=(a,b,c)=>{
        m.triN(a.p,b.p,c.p,up,up,up,a.c,b.c,c.c,M.water);
        m.gardenUV(3,a.uv,b.uv,c.uv);
      };
      const hub=spot(0,0);
      let prev;
      for(let j=0;j<=32;j++){
        const row=Array.from({length:11},(_,k)=>k?spot(j%32,k/10):hub);
        if(prev)for(let k=1;k<=10;k++){
          fill(prev[k-1],prev[k],row[k]);
          if(k>1)fill(prev[k-1],row[k],row[k-1]);
        }
        prev=row;
      }
    }else if(aquatic){
      const uv=k=>[Math.cos(k*Math.PI/16+t),.5+.5*Math.sin(k*Math.PI/16+t),0];
      for(let j=0;j<32;j++){
        m.tri(cap,edge(j,plane,.952),edge(j+1,plane,.952),pot?.wet?'#6c7765':'#736449',M.water);
        m.gardenUV(3,[0,.5,0],uv(j),uv(j+1));
      }
    }else{
      // 水迹压在盆壁下，泥炭、细砂和叶屑在中间的落种位置周围形成软团。
      const stem=1.155/(2.83*POT_SCALES[i]),eps=.006;
      const point=(j,k)=>{
        const r=.956*k/7,a=j*Math.PI/16+t,X=Math.cos(a)*r,Y=Math.sin(a)*r;
        const dx=stem*(soil(X-eps,Y)-soil(X+eps,Y))/(2*eps);
        const dy=stem*(soil(X,Y-eps)-soil(X,Y+eps))/(2*eps);
        const den=Math.hypot(dx,dy,1);
        const lump=.082*Math.cos(7*X+5*Y+i)*Math.sin(6*Y-2*X+t);
        const mix=.983-.209*r*r*r+lump+.089*(H(j+k*7,i+31)-.5);
        return {p:at(a,r,soil(X,Y)),n:[dx/den,dy/den,1/den],c:shade(earth,mix)};
      };
      const fill=(a,b,c)=>m.triN(a.p,b.p,c.p,a.n,b.n,c.n,a.c,b.c,c.c,M.soil);
      let prev=Array(32).fill(point(0,0));
      for(let k=1;k<=7;k++){
        const ring=Array.from({length:32},(_,j)=>point(j,k));
        for(let j=0;j<32;j++){
          const next=(j+1)%32;
          fill(prev[j],ring[j],ring[next]);
          if(k>1)fill(prev[j],ring[next],prev[next]);
        }
        prev=ring;
      }
    }
    if(!aquatic)for(let j=0;j<48;j++){
      // 带湿气的土粒、扁石和木屑，沿盆周稀疏散落，中心给苗腾地方。
      const q=i*57+j,a=j*2.398+t,r=.286+.589*Math.sqrt(H(q,1));
      const [u,v]=at(a,r,0),b=H(q,5),s=.014+.047*b*b,ang=H(q,2)*6.283,l=Math.cos(ang),n=Math.sin(ang);
      const height=Z[1]+soil(r*Math.cos(a),r*Math.sin(a));
      const p=(x,y,z)=>[u+s*(l*x-n*y),v+s*(n*x+l*y),height+s*z];
      const light=H(q,4),color=j%9===0?'#c09d6c':j%5===0?'#79614e':shade(earth,.677+.723*light);
      const e=p(.188,.019,.542+.427*light);
      const corners=[p(-1.086,-.391,-1.627),p(.925,-.632,-1.077),p(.803,.507,-.508),p(-.757,.536,-1.282)];
      for(let k=0;k<4;k++)m.tri(corners[k],corners[(k+1)%4],e,color,M.flat);
    }
    if(pot?.mulch){
      // 贴着泥面的是斜伏的断叶脉，与睡莲仍在生长时的圆叶区分。
      for(let j=0;j<5;j++){
        const a=t+j*2.71,r=.34+.183*H(j,i+5),tip=at(a+.182,r+.091,1.886);
        const base=at(a-.134,r-.039,1.81),mid=at(a+.051,r+.039,1.87);
        m.tri(base,at(a+.023,r+.074,1.857),tip,'#8a764b',M.flat);
        m.tri(base,tip,at(a+.099,r+.002,1.84),'#615537',M.flat);
        m.stem(base,mid,.008,.007,'#b8945a',M.flat,3);
      }
    }
    if(pot?.spent&&plant?.id!=='lotus'||pot?.rafts&&!canopy)return;
    if(plant?.rare&&CITY)CITY.specimen(m,plant,pot.stage,x,y,Z[1]+1.846,t,plane-1.846,null,!!pot.spent,pot.rafts?'rafts':null);
    else if(plant)P2().lifePlant?.(m,plant,pot.stage,x,y,Z[1]+1.846,i*3+1,.711);
  }
  // 花盆根垫与培土面分开做缓存。只在换种的约一秒里移动它们，保持花、叶影、水面三者同位。
  function potContents(m,pots,only){
    for(const [i,pot] of pots.entries()){
      if(only!=null&&i!==only)continue;
      const put=(p,motion)=>{
        const key='bloom-'+i+'-'+(p?.id||'bare')+(p?.stage||0)+(p?.wet?'-wet':'')
          +(p?.spent?'-spent':p?.mulch?'-mulch':p?.pool?'-pool':p?.rafts?'-rafts':p?.stalks?'-stalks':'')+(motion?'-lift':'');
        const mk=q=>petalsInPot(q,i,p);
        if(g3.detail)g3.detail(m,key,mk,160+i,undefined,motion);
        else {
          const start=m.p.length;
          m.pk(160+i);mk(m);m.pk(0);
          if(motion){
            const a=m.p.slice(start),b=m.n.slice(start);
            motion(a,b,a,b);
            for(let k=0;k<a.length;k++){m.p[start+k]=a[k];m.n[start+k]=b[k];}
          }
        }
      };
      if(pot?.rise!=null){
        // 水流落进盆中时，只抬高水和浮叶，栽在盆底的花梗不跟着浮起来。
        put({...pot,stalks:true});
        put({...pot,rafts:true},(p,n,src,normal)=>{
          const dz=(bedLevel(true,true)-bedLevel(true,false))*(1-pot.rise);
          for(let j=0;j<p.length;j+=3){p[j]=src[j];p[j+1]=src[j+1];p[j+2]=src[j+2]-dz;}
          if(n!==normal)n.set(normal);
        });
        continue;
      }
      const turn=pot?.turn;
      if(!turn){put(pot);continue;}
      const {bed,aqua,k}=turn,[x,y]=GPOTS[i];
      // 水面停在盆底之上。转种陆生时原叶垫下降、新泥床升起，反向换水则露出浅水。
      const water=bedLevel(true,bed?.wet),a=bed?water:1.737,b=aqua?bedLevel(true,false):1.736;
      const level=a+(b-a)*k,slip=Math.min(1,k/.602),settle=slip*slip*(3-2*slip);
      const [u,v]=RM.green.c,t=Math.atan2(v-y,u-x);
      if(!aqua||!bed)put(bed?{mulch:true}:null,(p,n,src,normal)=>{
        // 斜托从一边翻起，水退向排水孔。整圈水平交叠会露出三角扇的尖片。
        const dz=.145*(aqua?k:1-k),s=.149*Math.sin(Math.PI*k)/POT_SCALES[i];
        const dx=s*Math.sin(t+.233),dy=-s*Math.cos(t+.233),scale=1.155/2.83;
        for(let j=0;j<p.length;j+=3){
          const a=normal[j]-normal[j+2]*dx*scale,b=normal[j+1]-normal[j+2]*dy*scale;
          const c=normal[j+2],len=Math.sqrt(a*a+b*b+c*c)||1;
          n[j]=a/len;n[j+1]=b/len;n[j+2]=c/len;
          const side=(src[j]-x)*dx+(src[j+1]-y)*dy;
          p[j]=src[j];p[j+1]=src[j+1];p[j+2]=src[j+2]-dz+side;
        }
      });
      // 叶托退入盆中，浮叶和侧芽随之合拢。叶片没入水下后撤去叶影。
      const tray=bed&&k<.602?bed:{pool:true};
      put(tray,(p,n,src,normal)=>{
        const line=bedLevel(true,tray.wet);
        for(let j=0;j<p.length;j+=3){
          const h=src[j+2]-line,leaf=Math.abs(h)>.000005;
          p[j]=src[j];p[j+1]=src[j+1];
          p[j+2]=level+(leaf?h*(1-.986*settle)-.062*settle:0);
        }
        if(n!==normal)n.set(normal);
      });
      if(bed&&!aqua&&k>.077&&k<.917){
        const angle=t+2.43*Math.PI/16,r=(POT_TOE[i]+.178)*POT_SCALES[i];
        const size=Math.min(1,8*(k-.077),9*(.917-k));
        m.pk(160+i);
        const drop=z=>[x+r*Math.cos(angle),y+r*Math.sin(angle),z];
        m.stem(drop(.605),drop(.467),.019*size,.013*size,'#93b9b6',M.glass,5);
        m.pk(0);
      }
    }
  }
  function cloakHook(m,o,only){
    const r=RM.hut9;
    if(!showLv(o.cut,r.lv)||(o.cut?.focus&&o.cut.focus!==r.id))return;
    const [,b,c,d]=r.r,z=Z[r.lv],worn=o.rainRack||{};
    // 相同车缝和布色只生成一次，换装后衣架、空伞筒和放鞋的地方仍可归还。
    const piece=(item,fn)=>{
      if(only!=null&&item!==only)return;
      const make=q=>inFrame(q,r,()=>fn(q,(x,y,h)=>[x,y,h+z])),id=206+item;
      if(PP.g3.detail)PP.g3.detail(m,'hall-wet-'+id,make,id);
      else {m.pk(id);make(m);m.pk(0);}
    };
    if(attached(o.cut,r,1,0)){
      if(!worn.rainCape||worn.rainCape==='madder')
        piece(1,(q,p)=>waxCape(q,(x,y,h)=>p(c-.647-x,b+2.196+y,h),false));
      if(worn.rainCape!=='madder')
        piece(2,(q,p)=>waxCape(q,(x,y,h)=>p(c-.647-x,b+3.522+y,h),true));
    }
    if(!worn.rainBoots)piece(3,(q,p)=>{
      for(const side of [-1,1]){
        const a=side*.127,dx=Math.cos(a),dy=Math.sin(a);
        rainBoot(q,(x,y,h)=>p(c-1.764+x*dx-y*dy,d-.712+side*.253+x*dy+y*dx,h+.017),side);
      }
    });
    const show=(item,dx,dy,col)=>{
      if(item!==worn.rainParasol)piece(item,(q,p)=>furled(q,(x,y,h)=>p(c-.991+x,b+.948+y,h),col,HOME.ivory,dx,dy));
    };
    show(4,-.122,-.032,'#ae6350');show(5,.1,-.095,'#5d8188');show(6,.045,.126,'#ba8643');
  }
  function flowerTray(m,r,c,cv,z,key){
    // 内外墙共用 x=0；外灰面在 .25。底板向外斜削，硬木沿削角收口。
    const pt=(x,y,h)=>[c+x,cv+y,z+h];
    const section=(h,x,w,b,back=.239)=>[
      pt(back,-w,h),pt(x-b,-w,h),pt(x,-w+b,h),
      pt(x,w-b,h),pt(x-b,w,h),pt(back,w,h)];
    const left=section(3.572,.674,1.053,.043),lower=section(3.653,.696,1.075,.047);
    const slot=section(3.841,.713,1.088,.052);
    const ledge=section(4.099,.728,1.101,.062),lip=section(4.137,.759,1.137,.067);
    const bead=section(4.186,.76,1.14,.066),crown=section(4.2,.748,1.129,.06);
    const tone=['#8a5037','#7e503e','#815440','#8c593e'][key%4];
    const axis=Math.abs(Math.cos(r.rot||0))>.705?32:0;
    const axisUV=[0,0,1,0,1,1];
    function link(A,B,t,k){
      for(let i=0;i<6;i++){
        const j=(i+1)%6,start=m.w.length;
        const a=shade(t,i===1||i===3?1.081:i===2?1.:.91);
        m.quad(A[i],A[j],B[j],B[i],a,M.plank);
        const grain=(i===2||i===5?axis:32-axis)+(7*key+k)%32;
        for(let j=0;j<6;j++)m.w[start+j]=-64.231-2*grain-.906*axisUV[j];
      }
    }
    link(left,lower,'#5c4033',1);
    link(lower,slot,shade(tone,.9),3);
    link(slot,section(3.865,.709,1.086,.05),'#47362b',5);
    link(section(3.865,.709,1.086,.05),ledge,tone,6);
    link(ledge,lip,'#644133',8);link(lip,bead,'#a76f44',9);
    link(bead,crown,'#c0905c',10);
    for(const [loop,h,col] of [[left,3.572,'#593b2f'],[crown,4.2,'#966742']]){
      for(let i=0;i<6;i++)m.tri(loop[i],loop[(i+1)%6],pt(.518,0,h),col,M.plank);
    }
    // 土接到内沿，留下深色的槽缝。整个轮廓与换花时枝条的越沿高度一致。
    const soil=section(4.228,.69,1.04,.024,.37);
    const bed=section(4.193,.701,1.058,.028,.359);
    for(let i=0;i<6;i++){
      const j=(i+1)%6;
      m.quad(bed[i],bed[j],soil[j],soil[i],'#4d382a',M.flat);
      m.tri(soil[i],soil[j],pt(.535,0,4.245),shade('#513829',.81+.126*H(key,i)),M.flat);
    }
    // 二道锻铁托架由墙脚弯到板底。铆钉的根插进铁片，头部封口，周围一圈轻磨亮。
    for(const s of [-1,1]){
      const y=.83*s,hook=(x,h,t)=>pt(x,y+t,h),iron='#504641';
      m.box(...hook(.226,3.481,-.049),...hook(.727,3.61,.049),iron,M.metal);
      m.box(...hook(.218,2.782,-.052),...hook(.29,3.562,.052),'#5e4b3f',M.metal);
      m.stem(hook(.247,2.89,0),hook(.629,3.568,0),.034,.047,'#4b413a',M.metal,6);
      const strip=[[.704,3.482],[.742,3.536],[.747,3.703],[.761,4.076],[.751,4.133]];
      for(let j=1;j<strip.length;j++){
        const [x,h]=strip[j-1],[X,H]=strip[j];
        const k=j===1?'#6d5646':j===4?'#867162':'#473f3c';
        m.quad(hook(x,h,-.054),hook(x,h,.054),hook(X,H,.054),hook(X,H,-.054),k,M.metal);
        for(const t of [-.054,.054])m.quad(hook(x,h,t),hook(x-.057,h,t),hook(X-.057,H,t),hook(X,H,t),iron,M.metal);
      }
      for(const h of [3.682,3.969]){
        const at=(i,x,R)=>hook(x,h+R*2.45*Math.sin(i*Math.PI/3),R*Math.cos(i*Math.PI/3));
        for(let i=0;i<6;i++){
          m.quad(at(i,.738,.032),at(i+1,.738,.032),at(i+1,.773,.023),at(i,.773,.023),'#887060',M.flat);
          m.tri(at(i,.773,.023),at(i+1,.773,.023),hook(.779,h,0),i<3?'#b69570':'#745748',M.metal);
        }
      }
    }
  }
  function hutInterior(m, r, z, a, b, c, d, cut) {
    const cv = (b + d) / 2, W = d - b, nm = r.nm, B = (...x) => m.box(...x), CY = (...x) => m.cyl(...x);
    const WOODc = '#a8784a', DK = '#5a3a24', CL = ['#ae6352','#57788c','#c69949','#708978','#816979','#bd8057'];
    // 外面：尽头墙外的花箱 + 门边小灯（从屋里看不到，从外面看小屋更精致）
    const k = HUTS.indexOf(r);
    if (fixtureVisible(cut,r,'flowers')) {
      m.pk(430+k);
      flowerTray(m,r,c,cv,z,k);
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
        F.fixed.windowSeat(new F.TM(m,c-1.219,cv,1,z),W,'#c68473');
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
        pad(c-(watch?1.2:1.768),b+.407,c-.411,d-.409,0,1.713,HOME.wood,M.plank);
        pad(c-(watch?1.157:1.735),b+.46,c-.353,d-.461,1.687,2.045,color);
        if(watch){
          // 三脚架靠墙收脚，给窗下卧着的伙伴留下转头的宽度。镜片、皮革握环和黄铜筒同轴倾斜。
          const x=c-1.903,y=d-.895,head=P(x,y,3.724);
          for(let i=0;i<3;i++){
            const t=i*2.0944,foot=P(x+Math.cos(t)*.476,y+Math.sin(t)*.466,.017);
            const along=f=>dye(foot,head,f);
            m.stem(foot,head,.045,.083,HOME.dark,M.plank,7);
            for(const h of [.04,.48,.912])m.stem(along(h-.023),along(h),.063+.039*h,.065+.04*h,HOME.copper,M.metal,7);
            m.stem(along(.508),P(x,y,2.083),.021,.026,HOME.oxide,M.metal,5);
          }
          CY(x,y,z+3.576,z+3.844,.198,.154,HOME.copper,M.metal,10);
          // 沿倾斜的视轴旋转剖面，末端保留较暗的遮光罩。
          const theta=.543,cs=Math.cos(theta),sn=Math.sin(theta);
          const barrel=(u,v,t)=>P(x+t*cs-u*sn,y+v,3.937+t*sn+u*cs);
          const gold=HOME.copper,ink=HOME.oxide;
          vessel(m,barrel,[[.072,-.371],[.114,-.38,'#56848b'],[.138,-.38,ink],[.132,-.26,ink],
            [.108,-.255,gold],[.097,-.169,gold],[.129,-.164,ink],[.135,.107,ink],[.14,.157,gold],
            [.146,.473,gold],[.167,.477,HOME.honey],[.167,.543,HOME.honey],[.151,.543,gold],
            [.157,1.178,gold],[.171,1.18,HOME.honey],[.174,1.25,HOME.honey],[.165,1.25,ink],
            [.178,1.451,ink],[.198,1.455,HOME.honey],[.202,1.516,gold],[.149,1.516,ink],
            [.148,1.429,HOME.dark],[0,1.427,'#608b94']],12);
          for(const t of [.219,.321,.419])vessel(m,barrel,[[.151,t],[.152,t+.026,ink]],12);
          vessel(m,barrel,[[.079,-.375],[0,-.441,'#40697c']],12);
          m.tri(barrel(-.051,-.033,-.407),barrel(-.026,-.035,-.434),barrel(-.026,.012,-.438),'#e8eddf',M.metal);
        }else{
          pad(c-1.124,b+.533,c-.42,b+1.414,2.017,2.523,'#cc8074');
          pad(c-1.114,d-1.438,c-.419,d-.531,2.017,2.317,HOME.ivory);
          const u=c-2.324,v=d-.842;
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
        F.fixed.readingChair(new F.TM(m,c-1.017,b+1.389,1,z),true);
        readingLamp(c-.923,b+2.629,.008,5.993,.354);
        volumes(c-.889,cv+.932,d-cv-1.447,false);
        return true;
      }
      case '餐厅的茶水间': {
        m.pk(PK.coffee);
        PP.COFFEE3D.build(new PP.FURN.TM(m,CAFE.u,CAFE.v,CAFE.r,z,FS),{teaPK:110+k});
        return true;
      }
      case '工坊的零件仓': case '地窖的腌菜间': { const jar = nm === '地窖的腌菜间';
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
      case '西廊画室': {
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
        m.pk(213);
        const um=(x,y,h)=>P(c-.991+x,b+.948+y,h);
        const clay='#52717c';
        vessel(m,um,[[.328,.016],[.389,.034,HOME.dark],[.389,.14,HOME.oxide,M.metal],
          [.375,.178,HOME.honey],[.364,.24,clay],[.411,1.369,clay],[.418,1.424,HOME.oxide],
          [.426,1.462,HOME.copper,M.metal],[.431,1.518,'#4a6469'],[.433,1.666,'#789497'],
          [.45,1.712,HOME.oxide,M.metal],[.453,1.779,HOME.copper,M.metal],[.408,1.801,HOME.honey],
          [.386,1.775,HOME.oxide],[.373,1.543,'#344148'],[0,1.504,'#2f3037']],20);
        for(let j=0;j<16;j++){
          const pe=(i,h)=>um(.436*Math.cos(i*Math.PI/8),.436*Math.sin(i*Math.PI/8),h);
          m.quad(pe(j,1.59),pe(j+.5,1.528),pe(j+1,1.59),pe(j+.5,1.655),j%2?HOME.ivory:HOME.oxide,M.flat);
        }
        m.pk(119);
        if(attached(cut,r,1,0)){
          B(c-.448,b+1.554,z+3.711,c-.359,d-.438,z+3.992,HOME.wood,M.plank);
          for(let j=0;j<2;j++){
            m.pk(207+j);
            const v=b+2.196+j*1.326;
            const q=(x,y,h)=>P(c-.647-x,v+y,h);
            m.stem(q(-.256,0,3.872),q(.012,0,3.834),.055,.043,HOME.copper,M.metal,6);
            m.stem(q(.012,0,3.834),q(.056,0,3.937),.043,.032,HOME.copper,M.metal,7);
            m.ball(...q(.056,0,3.943),.05,.111,HOME.edge,M.metal,4,8);
            m.pk(119);
          }
        }
        // 鞋底下的排水木托贯穿在用和归还两态。
        m.pk(209);
        for(let i=0;i<7;i++){
          const x=c-2.342+i*.138;
          B(x,d-1.21,z+.006,x+.12,d-.2,z+.031,i%2?HOME.wood:HOME.oxide,M.plank);
        }
        m.pk(119);
        B(a+1,cv-.8,z,a+2,cv+.8,z+.073,HOME.green,M.cloth);
        for(let k=0;k<4;k++){
          const y=cv-.718+k*.466;
          B(a+1.021,y,z+.073,a+1.973,y+.062,z+.083,HOME.ivory,M.cloth);
        }
        return true;
      }
      case '浴室的蒸汽间': {
        for(let k=0;k<2;k++){
          const lo=c-1.45-k*.431,hi=c-.3-k*1.167,h=3-k*1.4;
          B(lo+.048,b+.424,z,hi-.114,d-.424,z+h-.182,HOME.wood,M.plank);
          for(let j=0;j<4;j++){
            const x=lo+j*(hi-lo)/4;
            B(x,b+.3,z+h-.187,x+(hi-lo)/4-.016,d-.3,z+h,shade('#c7945f',j%2?1:.922),M.plank);
          }
          for(const y of [b+.47,d-.47])B(lo+.015,y-.053,z+.018,lo+.056,y+.053,z+h-.148,HOME.honey,M.plank);
        }
        // 座板后缘包一道防滴木边，盖住末端板缝。高个子俯视长凳时也能按到木边。
        B(c-.358,b+.354,z+2.978,c-.193,d-.354,z+3.094,HOME.honey,M.plank);
        B(c-.324,b+.373,z+3.094,c-.206,d-.373,z+3.126,HOME.wood,M.plank);
        for(const y of [b+.612,b+1.53,d-1.53,d-.612])
          B(c-.359,y-.031,z+3.002,c-.353,y+.031,z+3.061,HOME.copper,M.metal);
        // 毛巾放在长凳一端，留出原来的坐点。
        for(let j=0;j<2;j++){
          const h=3+j*.297;
          pad(c-.921,d-1.361,c-.371,d-.414,h,h+.309,j?HOME.ivory:HOME.green,M.cloth,.11);
          for(const v of [d-.613,d-.708])B(c-.927,v,z+h+.066,c-.921,v+.037,z+h+.235,j?HOME.green:HOME.ivory,M.cloth);
        }
        // 炉石四周留出指宽的通气隙。石面在内胆上方，余火和归架的木勺单独按使用状态绘制。
        const pot=(x,y,h)=>P(c-2.421+x,b+.938+y,h);
        const band='#8f5e43',edge='#e1b070',iron='#4c5052',patina='#5d7b77';
        vessel(m,pot,[[.349,0],[.403,.041,HOME.oxide,M.metal],[.409,.131,iron,M.metal],
          [.414,.175,band,M.metal],[.398,.216,edge,M.metal],[.397,.267,patina,M.metal],
          [.439,.317,iron,M.metal],[.469,.805,'#58565a',M.metal],[.482,.878,patina,M.metal],
          [.482,.951,band,M.metal],[.475,1.015,iron,M.metal],[.494,1.079,band,M.metal],
          [.487,1.146,HOME.copper,M.metal],[.451,1.173,edge,M.metal],[.406,1.161,band,M.metal],
          [.39,1.036,'#45312d'],[0,1.027,'#392d2b']],18);
        for(let i=0;i<9;i++){
          const t=i*Math.PI*2/9,at=(r,h,q=t)=>pot(Math.cos(q)*r,Math.sin(q)*r,h);
          m.stem(at(.444,.317),at(.472,.831),.015,.013,'#70645d',M.metal,5);
          m.stem(at(.469,.913),at(.502,.913),.028,.022,edge,M.metal,6);
          if(!(i%3)){
            for(const side of [-1,1])m.stem(at(.463,1.002,t+side*.248),at(.57,1.168,t+side*.195),.022,.023,band,M.metal,5);
            m.stem(at(.57,1.168,t-.195),at(.57,1.168,t+.195),.029,.029,edge,M.metal,6);
          }
        }
        const rock=['#685f5a','#817268','#584d4a','#9f8671','#5a5656','#725c51','#887567','#504344'];
        for(let i=0;i<8;i++){
          const t=i*.897+.138,rad=i===7?.024:.262+.028*Math.sin(3*t);
          m.ball(...pot(Math.cos(t)*rad,Math.sin(t)*rad,i===7?1.233:1.104+.056*Math.sin(2*t)),
            i===7?.158:.093+H(i,31)*.052,.174+H(i,193)*.063,rock[i],M.stone,4,7,.124,140+i);
        }
        // 备用桶放在高凳靠炉的端头。另一头留毛巾，下方的角落留给屋主摆灯。
        const pail=(x,y,h)=>P(c-.911+x,b+.807+y,3+h);
        vessel(m,pail,[[.267,0],[.288,.054,HOME.dark],[.291,.131,HOME.copper,M.metal],
          [.325,.691,HOME.wood,M.plank],[.343,.712,band],[.343,.773,edge,M.metal],[.329,.783,band],
          [.346,.927,HOME.wood,M.plank],[.284,.933,HOME.honey],[.275,.716,HOME.dark],[0,.716,'#84a6ad']],14);
        for(const s of [-1,1]){
          m.stem(pail(.299*s,0,.745),pail(.434*s,0,1.166),.033,.037,band,M.metal,7);
          m.stem(pail(.434*s,0,1.166),pail(.136*s,0,1.278),.037,.039,band,M.metal,7);
        }
        m.stem(pail(-.154,0,1.278),pail(.154,0,1.278),.062,.062,HOME.honey,M.plank,8);
        return true;
      }
    }
    return false;
  }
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
  function extras(m, cut, o) { hutExtras(m, cut, o); }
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
  /* ---------- 古树：空心的树干（里面是螺旋楼梯）、四条大根、三层崖顶回廊、树冠 ---------- */
  const ROOT_DEG = [-33, 62, 120, 207]; // 0.36：北边那条根去掉了（那儿是林间泉） // 四条大根都从两间小屋之间的空档拱出水面，不顶着谁的墙和门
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
    const ang=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));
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
        // 最高一层的拉索架在回廊内缘落脚，立柱向上接到滑轮座。
        const face=8.626,heel=8.32,shoe=face+.362;
        post(face,w,29.348,39.034,.151,.119,wood,M.plank,7);
        rail([face,w,35.57],[10.307,w,39.681],.115,.194,dark);
        const join=10.827,cap=40.197-(R-join)*.868/(R-heel);
        rail([heel,w,38.998],[shoe,w,38.998],.228,.799,wood);
        rail([heel,w,39.329],[R,w,40.197],.115,.171,wood);
        rail([heel,w,38.567],[join,w,cap],.108,.169,dark);
        for(const h of [38.342,39.706]){
          rail([face-.259,w,h],[shoe+.043,w,h],.242,.088,oxide,M.metal);
          for(const s of [-1,1]){
            const d=w+s*.132;
            m.stem(P(shoe+.04,d,h),P(shoe+.084,d,h),.046,.036,copper,M.metal,6);
          }
        }
        // 接合处用一对销钉夹板。下缘高于最厚的帽子，滑轮和导轨两侧仍可检修。
        for(const s of [-1,1]){
          const d=w+s*.115;
          rail([join-.344,d,cap-.076],[join+.214,d,cap+.033],.023,.184,oxide,M.metal);
          for(const [r,z] of [[join-.225,cap-.054],[join+.103,cap+.028]]){
            m.stem(P(r,d,z),P(r,d+s*.05,z),.069,.047,copper,M.metal,7);
          }
        }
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
        // 当房门与吊篮连成一个大开口时，扶手只管吊篮本身这一跨。
        // 不能一直延伸到下一个完整护栏，否则会拦住工坊或浴室的门。
        const edgeDeg=7.5*Math.round((LIFT.deg+sg*9.3)/7.5);
        const angle=(edgeDeg-LIFT.deg)*D2R;
        const a=(GAL[lv]-.15)*Math.cos(angle),b=(GAL[lv]-.15)*Math.sin(angle);
        const end=[a,b];
        const next=edgeDeg*D2R+sg*3.75*D2R;
        if(galleryGaps(lv).some(g=>ang(next,g)<.24)){
          const toe=Z[lv];
          post(a,b,toe-.03,toe+3.42,.093,.084,wood,M.plank);
          post(a,b,toe+3.36,toe+3.516,.121,.118,copper);
        }
        for(const [h,width,col] of [[1.46,.05,dark],[3.15,.087,wood],[3.326,.073,honey]]){
          rail([end[0],end[1],Z[lv]+h],[G,w,z+h],width,h>3.2?.043:.13,col);
        }
        if(low)continue;
        post(G,w,z+6.689,z+7.234,.091,.145,oxide);
        post(G,w,z+7.159,z+7.266,.139,.152,edge);
        rail([G,w,z+8.492],[G,w*.311,z+9.283],.071,.151,copper,M.metal);
        rail([G,w,z+8.796],[G,w*.48,z+9.233],.065,.093,green,M.metal);
        const face=(x,y,d)=>P(G-.081-d,x,z+y);
        leafClasp(m,face,w,8.712,.139,.463,.007,-sg*.084,edge);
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
    // 停靠时整组复用轿厢和栅门。每一扇门的拾取号都保留到亮点检测。
    const stop=stops.find(i=>at===H[i]);
    if(!cut&&m.capturePet&&g3.detail&&stop!=null&&(!ride?.door||!ride.open||ride.open===1)){
      const revision=[stop,ride?.door||0,ride?.open||0].join('/');
      g3.detail(m,'hall-elevator',q=>liftMotion(q,cut,ride,eye),null,revision);
      return;
    }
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
  // 支路的方向来自几何门洞。地板的嵌线和两张地图共享环廊半径、实际吊篮位置和出入口。
  const galleryPlans=[null];
  function galleryPlan(lv){
    if(galleryPlans[lv])return galleryPlans[lv];
    const radius=(RAMPS[0].edge+GAL[lv])*.5+.242;
    const exits=galleryGaps(lv).concat([LIFT.yaw]);
    return galleryPlans[lv]={center:TC,radius,edge:GAL[lv],exits};
  }
  // 木匠把一整圈踏面分成扇板榫接，顺着人走出来的亮边嵌一圈浅榉木。
  // 支巷取自真实舱门与桥向，圆钉、木榫与板缝齐平，不会生出可撞的路标。
  function galleryTread(m,lv,snow){
    const plan=galleryPlan(lv),z=Z[lv],inner=RAMPS[0].edge,outer=plan.edge,radius=plan.radius-.242;
    const exits=plan.exits;
    const dark=g3.hex('#584236'),grain=g3.hex('#ad8967'),wet=g3.hex('#635648');
    const palette=(lv===1?['#876d53','#85684e','#80725e','#906f54','#89715a']:
      lv===2?['#ae8662','#a38464','#9b7a5c','#97684a','#9c8062']:
        ['#af9874','#a38b6f','#b09472','#a48a6b','#ab9170']).map(s=>g3.hex(s));
    const tau=2*Math.PI,n=galleryPlanks,up=[0,0,1];
    const p=(a,r,h=0)=>[TC[0]+Math.cos(a)*r,TC[1]+Math.sin(a)*r,z+h];
    const strip=(a,b,r,t,c,d=c,m0=M.plank)=>{
      const A=p(a,r),B=p(a,t),C=p(b,t),D=p(b,r),start=m.w.length;
      m.triN(A,B,C,up,up,up,c,d,d,m0);
      m.triN(A,C,D,up,up,up,c,d,c,m0);
      if(m0===M.plank){
        // 板纹朝向随每块踏板的长边转，不能在嵌线下方再横切一层方格。
        const board=Math.round(a*n/tau)%32+(Math.abs(Math.sin(a))>.707?32:0);
        const root=64.2+2*board;
        for(let j=0;j<6;j++)m.w[start+j]=-root-(j===2||j>3?.998:.002);
      }
    };
    const white=g3.hex('#e5eceb');
    for(let i=0;i<n;i++){
      const [a,end,b]=galleryPlank(i),k=i+lv*307,h=H(k,42);
      const c=palette[Math.floor(H(189,k)*palette.length)];
      const exposed=exits.every(t=>Math.cos(t-(a+b)/2)<.959);
      const drift=snow&&exposed;
      const stain=dye(c,wet,.61-.23*h),polished=dye(c,grain,.185+.09*H(k,31));
      const rim=drift?white:dye(c,dark,.26);
      strip(a,end,inner,radius-.24,stain,polished);
      strip(a,end,radius-.24,radius+.177,polished);
      if(!exposed){
        strip(a,end,radius+.177,radius+.241,dark,wet,M.flat);
        strip(a,end,radius+.241,radius+.309,dye(grain,c,.14+.43*h),grain);
      }else strip(a,end,radius+.177,radius+.309,polished,c);
      strip(a,end,radius+.309,outer-.215,c,drift?white:c,drift?M.snow:M.plank);
      strip(a,end,outer-.215,outer,rim,rim,drift?M.snow:M.plank);
      strip(end,b,inner,outer,dark,drift?white:dark,M.flat);
      if(!(i%2)){
        // 刻纹属于表面，不是高出地面一格的台阶。沿用非承重的绘制标识，脚底只取原踏板。
        const save=m.sway;m.sway=.0001;
        // 磨亮的榫头与随木纹延伸的燕尾裂缝。
        const t=(a+b)/2,R=outer-.121,dl=.0057;
        if(!drift)m.quad(p(t,R-.055,.007),p(t+dl,R,.007),p(t,R+.055,.007),p(t-dl,R,.007),dye(dark,c,h*.63),M.flat);
        if(h>.16){
          const r=radius-.37-.254*h,l=Math.min(r-inner-.072,.29+.576*H(k,51));
          m.tri(p(t+.002,r-l,.008),p(t+.0005,r,.008),p(t-.002,r-.018,.008),dye(c,wet,.65),M.flat);
        }
        m.sway=save;
      }
    }
    const save=m.sway;m.sway=.0001;
    for(const a of exits){
      const cos=Math.cos(a),sin=Math.sin(a),r=radius+.242;
      const q=(x,y,d=0)=>[TC[0]+(r+x)*cos-y*sin,TC[1]+(r+x)*sin+y*cos,z+.013+d];
      // 把门向嵌在踏板里。深胡桃木压住板缝，浅果木的纹向随两片叶面折转。
      // 从外侧看叶尖始终朝门，颜色只区分通往室外、生活用房与升降台的支路。
      const gate=lv===1&&a===GATE_A,home=(lv===1||lv===2)&&Math.cos(a-RM.hall.deg*D2R)>.9999;
      const turn=Math.round(243+lv*103+a*53),v=H(turn,29);
      const darkWood='#4f4038',pear=home?'#cd9e72':gate?'#a4b0a2':'#c7ab84';
      const mid=home?'#b77b55':gate?'#788e8b':'#a18564';
      const bed=dye(g3.hex(home?'#704839':gate?'#47525a':'#554e40'),wet,.088+.142*v);
      const leafBase=(w,l,h,mat)=>{
        const left=q(-l,0,h),right=q(l,0,h);
        for(const sign of [-1,1]){
          const arc=[left,q(-l*.66,w*.71*sign,h),q(-l*.253,w*sign,h),
            q(l*.213,w*.974*sign,h),q(l*.66,w*.553*sign,h),right];
          for(let j=2;j<arc.length;j++){
            if(sign===1)m.tri(left,arc[j],arc[j-1],mat,M.flat);
            else m.tri(left,arc[j-1],arc[j],mat,M.flat);
          }
        }
      };
      leafBase(.333,.526,0,darkWood);
      leafBase(.295,.461,.009,v>.78?'#9f815e':'#927755');
      leafBase(.264,.421,.017,bed);
      function blade(x,y,l,w,t,k){
        const dx=Math.cos(t),dy=Math.sin(t);
        const pt=(u,b)=>q(x+u*dx-b*dy,y+u*dy+b*dx,.026);
        const stem=pt(0,0),tip=pt(l,0);
        for(const s of [-1,1]){
          const hi=pt(l*.28,s*w),lo=pt(l*.654,s*w*.812);
          const col=s===k?pear:mid;
          if(s===1)m.quad(stem,tip,lo,hi,col,M.flat);
          else m.quad(stem,hi,lo,tip,col,M.flat);
        }
      }
      blade(-.024,0,.333,.078,.038-v*.076,1);
      for(const sign of [-1,1]){
        blade(-.145,.027*sign,.225+H(turn,sign)*.034,.061,sign*(.632+.096*v),sign);
      }
      m.quad(q(-.296,-.019,.026),q(-.018,-.012,.026),q(-.018,.012,.026),q(-.296,.016,.026),mid,M.flat);
      // 步行磨浅的对缝到下一条踏板为止。门内留空，避免两条亮线跨进房间。
      for(const sign of [-1,1]){
        const d=sign*(.421+v*.016),e=Math.min(.698,outer-r-.18);
        m.quad(q(.044,d-.014),q(e,d-.008),q(e,d+.008),q(.044,d+.014),'#967859',M.flat);
      }
    }
    m.sway=save;
  }
  function galleryGuild(m,lv){
    const home=RM.hall.deg,turns=lv===1?
      [[GATE_A,'home','spring'],[(home-22.5)*D2R,'home','gate'],[(home+22.5)*D2R,'hammer','home']]:
      lv===2?[[116*D2R,'lounge','boat'],[GATE_A,'book','stair']]:
        [[GATE_A,'coffer','moon'],[-175.5*D2R,'moon','coffer']];
    const icons={
      home:'#945346',spring:'#446569',gate:'#505574',hammer:'#8d5e42',boat:'#41676e',
      book:'#695776',lounge:'#557364',stair:'#884e39',coffer:'#915b36',moon:'#435674'
    };
    const wood='#4c392e',light='#e8d39b',edge='#b1895a',mid='#8b6546';
    for(const [a,left,right] of turns){
      if(Math.cos(a-lv*Math.PI/2)>.962)continue;
      const z0=Z[lv]+5.384,k=2.83/1.155;
      const x=Math.cos(a),y=Math.sin(a);
      const q=(s,t,w=0)=>[TC[0]+x*(8.469+w)+y*s,TC[1]+y*(8.469+w)-x*s,z0+k*t];
      const face=(coords,u)=>coords.map(([x,y])=>q(x,y,u));
      const plate=(path,paint,w,d,mat=M.plank)=>{
        const f=face(path,w),b=face(path,w-d);
        for(let i=0;i<f.length;i++){
          const j=(i+1)%f.length;
          if(i>0&&j)m.tri(f[0],f[i],f[j],paint,mat);
          if(i>0&&j&&d>.067)m.tri(b[0],b[i],b[j],wood,M.plank);
          if(d>0)m.quad(f[i],b[i],b[j],f[j],i===0?edge:mid,M.plank);
        }
      };
      for(const s of [-.622,.636]){
        const points=[[-.07,.724],[0,.83],[.07,.724],[.07,-.72],[0,-.828],[-.07,-.72]];
        plate(points.map(([u,v])=>[s+u,v]),mid,-.052,.124);
        const [x,y]=q(s,0,-.115);
        m.cyl(x,y,Z[lv]-.146,z0+1.643,.061,.067,wood,M.plank,6);
      }
      for(const [dir,icon] of [[-1,left],[1,right]]){
        const h=-dir*.343,c=icons[icon];
        const arrow=(width,tall)=>[
          [width*dir,h],[width*.621*dir,h+tall],[-width*.74*dir,h+tall],
          [-width*.839*dir,h+tall*.79],[-width*.83*dir,h-.75*tall],[-.762*width*dir,h-tall],
          [width*.621*dir,h-tall]];
        plate(arrow(1.114,.331),wood,.055,.173);
        plate(arrow(1.065,.306),edge,.068,.014);
        plate(arrow(1.019,.276),c,.081,.015,M.flat);
        // 从下层拾级而上会先望见背面。沿箭头方向烧出两道木纹，穿栓一直露到板背。
        for(const s of [-1,1]){
          const t=h+.185*s;
          plate([[-.501,t],[.386,t-.036],[.544,t+.015],[-.443,t+.019]],mid,-.121,0);
          m.stem(q(s*.626,h,-.112),q(s*.626,h,-.204),.053,.039,edge,M.metal,5);
        }
        for(const s of [-.626,.626])m.stem(q(s,h,.066),q(s,h,.119),.048,.039,edge,M.metal,6);
        const scale=.537,w=.093;
        const draw=(shape,color=light,d=0,mat=M.pcrys)=>{
          const p=shape.map(([x,y])=>[x*scale-.122*dir,h+y*scale]);
          plate(p,color,w+d,0,mat);
        };
        const rect=(a,b,c,e,col,h)=>draw([[a,b],[a,e],[c,e],[c,b]],col,h);
        if(icon==='home'){
          draw([[-.458,-.029],[-.031,.448],[-.031,.253],[-.342,-.029]]);
          draw([[-.031,.448],[.387,-.029],[.273,-.029],[-.031,.253]]);
          draw([[-.313,-.087],[-.03,.214],[.258,-.087],[.258,-.373],[-.313,-.373]]);
          rect(-.097,-.381,.031,-.117,c,.005);rect(.172,.104,.253,.331);
          rect(.095,-.133,.184,-.033,'#ffe08d',.011);
        }else if(icon==='spring'||icon==='boat'){
          draw([[-.467,-.163],[.458,-.163],[.213,-.37],[-.268,-.37]]);
          if(icon==='boat'){
            draw([[-.382,-.111],[-.08,.401],[-.055,-.111]]);
            draw([[.002,-.111],[.002,.338],[.378,-.111]],'#c8b077');
          }else{
            draw([[-.441,.212],[-.066,.07],[-.034,-.113],[-.317,-.064]]);
            draw([[.443,.199],[.071,.094],[.018,-.114],[.309,-.05]]);
            draw([[-.115,.228],[0,.459],[.115,.228],[0,.096]],'#bcdac3');
          }
        }else if(icon==='gate'){
          for(const side of [-1,1]){
            const sideBar=s=>side*s;
            draw([[sideBar(.439),-.365],[sideBar(.437),.027],[sideBar(.304),.233],[sideBar(.304),-.365]]);
            draw([[sideBar(.404),.101],[sideBar(.385),.251],[0,.43],[0,.298]]);
          }
          draw([[0,.242],[.066,.025],[0,-.281],[-.066,.024]],'#e5c290');
          draw([[-.237,0],[0,.077],[.226,0],[0,-.072]],'#edd29a',.004);
        }else if(icon==='hammer'){
          draw([[-.242,-.338],[-.157,-.419],[.226,.209],[.133,.28]]);
          draw([[-.23,.421],[-.317,.274],[.339,-.111],[.451,.054]]);
        }else if(icon==='book'){
          for(const side of [-1,1])draw([[side*.056,-.314],[side*.417,-.223],[side*.417,.334],[side*.056,.261]]);
        }else if(icon==='moon'){
          for(let i=0;i<9;i++){
            const at=(k,r)=>{const a=1.191+k*.452,d=Math.sin(Math.PI*k/9);return [.026+Math.cos(a)*.366+r*d*.24,Math.sin(a)*.367];};
            const path=[at(i,0),at(i,1),at(i+1,1),at(i+1,0)];
            draw(i===0?path.slice(1):i===8?path.slice(0,3):path);
          }
          draw([[.19,.327],[.271,.169],[.19,.049],[.112,.186]]);
        }else if(icon==='coffer'){
          rect(-.401,-.313,.403,.069);draw([[-.397,.125],[.401,.125],[.281,.314],[-.305,.314]]);
          rect(-.053,-.112,.047,.152,c,.009);
        }else if(icon==='stair'){
          for(let j=0;j<4;j++)rect(-.471+j*.214,-.376+j*.194,.452,-.276+j*.194);
        }else{
          draw([[-.426,.237],[-.273,-.208],[.127,-.208],[.264,.237]]);
          rect(-.441,-.378,.245,-.261);rect(.2,.057,.404,.184);
        }
        // 铁木端头的浅纹与包边有不同深度，侧面经过也有轮廓。
        for(const side of [-1,1]){
          const b=s=>[dir*(.657+.213*s),h+side*(.142-.14*s)];
          plate([b(0),b(.917),[.745*dir,h+.004*side]],light,.102,0,M.pcrys);
          const q1=dir*-.683;
          plate([[q1,h],[q1-.059,h+side*.104],[q1,h+side*.178],[q1+.062,h+side*.104]],'#ad825c',.097,0,M.metal);
        }
        for(const y of [h-.217,h+.228]){
          plate([[-.55,y-.007],[.554,y-.007],[.553,y+.006],[-.55,y+.006]],'#bb9066',.092,0,M.metal);
        }
      }
    }
  }
  // 听风岩的眼高接近一层地板。从井内能看到榆木踏板、地基和洞顶之间的一整圈空腔。
  // 上边逐块对齐 96 块踏板的板缝，石座接入原岩。沿径向不越过阶梯外扶手。
  function galleryFoot(m,inner,z){
    const tau=2*Math.PI,n=48;
    const p=(a,d,h)=>[TC[0]+Math.cos(a)*(inner+d),TC[1]+Math.sin(a)*(inner+d),z+h];
    for(let i=0;i<n;i++){
      const a=tau*i/n,b=tau*(i+1)/n,t=tau*(i+.5)/n;
      const lip=p(a,-.021,-.136),end=p(b,-.021,-.136);
      const rim=shade('#bd996c',.925+.124*H(i,53));
      const top=[a,t-.0011,t,b-.0011,b].map(w=>p(w,0,0));
      for(let k=0;k<4;k++)m.tri(top[k],top[k+1],lip,rim,M.plank);
      m.tri(top[4],end,lip,rim,M.plank);
      // 封边之间共用棱线，直接铺两面，不占用原踏板、墙板重叠面的深度顺序。
      const layer=(h,d,l,r,c,mat)=>{
        const A=p(a,d,h),B=p(b,d,h),C=p(b,r,l),D=p(a,r,l);
        m.tri(A,B,C,c,mat);m.tri(A,C,D,c,mat);
      };
      layer(-.136,-.021,-.706,-.019,shade('#75503d',.899+.168*H(5,i)),M.plank);
      layer(-.706,-.019,-.796,-.007,'#493a32',M.flat);
      layer(-.796,-.007,-1.236,-.021,shade('#7d7761',.883+.171*H(36,i)),M.stone);
      layer(-1.236,-.021,-1.343,.047,'#515149',M.stone);
    }
  }
  // 聚落搭在崖缘，阳光从开口一直落进下层的雾林。
  function rimVillage(m,cut,o){
    const [cx,cy]=TC,snow=!!o.snow,R0=RAMPS[0].edge;
    const ang=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));
    PP.RAVINE_ART?.build(m,o,{RAMPS,Z});
    liftStation(m,cut,snow);
    for(const lv of [1,2,3]){
      if(!showLv(cut,lv)||cut?.focus)continue;
      const z=Z[lv],R1=GAL[lv],innerExit=lv*Math.PI/2;
      galleryTread(m,lv,snow);
      if(lv===1)galleryFoot(m,R0,z);
      if(!cut||cut.lv>lv){
        galleryGuild(m,lv);
        PP.HIGHFRAME?.gallery(m,lv,o);
      }
      const gaps=galleryGaps(lv);
      const nearOpening=theta=>gaps.some(g=>ang(theta,g)<.24)||ang(theta,LIFT.yaw)<9.3*D2R;
      for (let i = 0; i < 48; i++) { const a0 = (i / 48) * 6.2832, a1 = ((i + 1) / 48) * 6.2832, am = (a0 + a1) / 2, P1 = (a, r) => [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
        const [p0, p1, p2, p3] = [P1(a0, R0), P1(a1, R0), P1(a1, R1), P1(a0, R1)];
        m.quad([p3[0], p3[1], z - 0.8], [p2[0], p2[1], z - 0.8], [p2[0], p2[1], z], [p3[0], p3[1], z], '#7a5a3e', M.plank); m.quad([p0[0], p0[1], z - 0.8], [p1[0], p1[1], z - 0.8], [p2[0], p2[1], z - 0.8], [p3[0], p3[1], z - 0.8], '#6a4a30', M.plank);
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
          const light=galleryLampKey(lv,i);
          if(light&&!cut){
            m.pk(light);
            const [u,v]=P1(am,R1-.15);
            // 旧灯杆一直穿到灯罩中，底座只压住半截扶手。改为铆接在栏木上的铜足与上托。
            m.cyl(u,v,z+3.312,z+3.403,.143,.142,HOME.oxide,M.metal,6);
            m.cyl(u,v,z+3.403,z+3.527,.128,.066,HOME.copper,M.metal,6,false);
            m.cyl(u,v,z+3.519,z+4.201,.067,.057,HOME.wood,M.plank,6,false);
            m.cyl(u,v,z+4.115,z+4.214,.073,.092,HOME.oxide,M.metal,6);
            lantern(m,u,v,z+4.847,.214,.347);
            m.pk(0);
          }
        }
        const B=(t,h,d=R0)=>[cx+Math.cos(t)*d,cy+Math.sin(t)*d,z+h];
        if(lv>1){
          // 步道内缘也是拾级而上的近景。外包榆木护口，木销压在承重枋上，檐下收暗。
          const lip=(a,r,h)=>B(a,h,R0+r);
          const fascia=(h,t,w,W,c,mat)=>m.quad(lip(a0,w,h),lip(a1,w,h),lip(a1,W,t),lip(a0,W,t),c,mat);
          fascia(0,-.132,0,-.046,'#b69166',M.plank);
          fascia(-.132,-.32,-.046,-.053,shade('#906548',.94+H(i,lv)*.109),M.plank);
          fascia(-.32,-.36,-.053,0,'#503e34',M.flat);
          fascia(-.36,-.748,0,0,lv===2?'#60433a':'#655043',M.plank);
          fascia(-.748,-.82,0,.093,'#47362b',M.plank);
          if(i%3===1){
            const at=s=>am+s*.018;
            m.quad(lip(at(-1),-.069,-.127),lip(at(1),-.069,-.127),lip(at(.794),-.026,-.786),lip(at(-.794),-.026,-.786),HOME.oxide,M.metal);
            m.stem(lip(am,.023,-.505),lip(am,-.115,-.505),.051,.043,HOME.copper,M.metal,5);
          }
        }
        const open=t=>ang(t,innerExit)<.183;
        // 沿崖低扶手在真正的楼梯接岸处让行。向下的空隙足以看清几层后的岩岸。
        if(!open(am)){
          const A=B(a0,3.071,R0+.074),B0=B(a1,3.071,R0+.074);
          m.stem(A,B0,.065,.065,HOME.wood,M.plank,6);
          const sag=B(am,1.53,R0+.085);
          m.stem(B(a0,1.663,R0+.085),sag,.023,.023,HOME.edge,M.plank,4);
          m.stem(sag,B(a1,1.663,R0+.085),.023,.023,HOME.edge,M.plank,4);
          const upright=t=>{
            const [u,v]=B(t,0,R0+.074);
            m.cyl(u,v,z-.095,z+3.155,.068,.074,HOME.dark,M.plank,6);
            m.cyl(u,v,z+2.959,z+3.124,.083,.084,HOME.oxide,M.metal,6);
          };
          if(i%2===0||open(am-.131))upright(a0);
          if(open(am+.131))upright(a1);
        }
        if(lv>1&&i%3===1&&!open(am)){
          // 钉在上下相接的立木上。落脚处略偏向山体一侧，给人让出完整步宽。
          const bottom=Z[lv-1],toe=R0+.231,[x,y]=B(am,0,toe);
          if(ang(am,(lv-1)*Math.PI/2)<.19)continue;
          m.cyl(x,y,bottom-.13,z-.32,.162,.125,HOME.wood,M.plank,8);
          m.cyl(x,y,bottom-.023,bottom+1.091,.221,.162,HOME.oxide,M.metal,8);
          m.cyl(x,y,z-3.832,z-3.527,.157,.156,HOME.copper,M.metal,8);
          m.stem([x,y,z-3.661],B(am,-.675,R1-.293),.119,.121,HOME.wood,M.plank,7);
          for(const w of [-.21,.21])m.stem([x,y,z-3.677],B(am+w,-.723,toe),.081,.092,HOME.dark,M.plank,6);
        }
      }
    }
    if(!cut&&CITY)votiveHouse(m,o);
  }
  /* 加工工坊（0.38）：林间泉东边一座敞开的木棚子，正面朝着池子（西）。石头地坪、四根柱子、草顶；
     靠后墙一张长工作台（点它开始做东西：上面有装鱼饵的罐子、石臼、刻了一半的木头小鱼），北侧的修理箱和绕线架（做鱼饵），
     南边一个晾架（挂着玉米、干花和几条熏鱼），墙上挂着工具，地上一个水桶、两袋玉米 */
  const WORKSHOP = { ...(CITY?.BANK_SHOP||{u:36,v:2.073}) };
  WORKSHOP.bench=[WORKSHOP.u+1.2,WORKSHOP.v];
  const lampOverBench=CITY?[WORKSHOP.u+.461,WORKSHOP.v+.129,CITY.GT+9.048]:null;
  // 两根短横木各挂五片。满架后清单仍保留全部心愿。木牌在横梁内侧，绳结朝外。
  function votiveVisit(m,vow,t,eye){
    if(!vow||!vow.count&&!vow.left)return;
    const {u,v}=SHRINE,z=CITY.GT;
    const dist=eye?Math.hypot(eye[0]-u,eye[1]-v):15;
    if(dist>56)return;
    const old=m.pick,detailed=dist<13;
    m.pk(PK.shrine);
    for(let i=0;i<vow.count;i++){
      const side=i<5?1:-1,r=i%5;
      const a=u-1.008+[0,.26,-.26,.52,-.52][r],b=v+side*1.551;
      const cy=z+3.762-.107*H(i,4),w=.103+.011*H(i,6);
      const turn=(H(i,33)-.5)*.268,rock=.024*Math.sin(.974*t+i*2.33)+.008*Math.sin(2.12*t+.42*i);
      const p=(x,y=0,d=0)=>[a+x+(y-.1)*.038*(H(i,15)-.5),b+side*(d+x*turn+rock*y),cy-y];
      const wood=['#d5ad7f','#e4bf91','#c3926a','#e2b58c'][i%4],cord=['#a44d3e','#466f73','#b66b4d'][i%3];
      const lace=(d)=>m.stem(p(0,.048,d*.039),[a,b+d*side*.066,z+4.115],.012,.013,cord,M.cloth,4);
      lace(1);if(detailed)lace(-1);
      const rim=[[0,-.036],[w,.083],[w,.566],[-w,.566],[-w,.083]];
      const front=rim.map(([x,y])=>p(x,y,.037)),back=rim.map(([x,y])=>p(x,y,-.037));
      for(let k=0;k<5;k++){
        const j=(k+1)%5;
        m.quad(front[k],back[k],back[j],front[j],k===0||k===4?'#e5c6a6':'#976647',M.plank);
      }
      for(const face of [front,back]){
        m.tri(face[4],face[0],face[1],wood,M.plank);
        m.quad(face[1],face[2],face[3],face[4],wood,M.plank);
      }
      if(!detailed)continue;
      // 只雕刻叶芽与落款，背面保留原木。
      const ink=(x,y)=>p(x,y,.04);
      m.ball(...p(0,.05,.041),.022,.049,cord,M.cloth,3,5);
      m.quad(ink(-.058,.465),ink(-.011,.42),ink(.06,.19),ink(.033,.341),'#607b6a',M.flat);
      m.tri(ink(-.011,.389),ink(-.072,.204),ink(-.022,.244),'#5a766a',M.flat);
      m.tri(ink(-.009,.394),ink(.069,.356),ink(.032,.423),'#537364',M.flat);
      m.quad(ink(.023,.456),ink(.064,.446),ink(.067,.522),ink(.025,.534),'#ac5343',M.flat);
    }
    if(vow.left>0)incenseDrift(m,vow.left,t,eye,detailed);
    m.pk(old);
  }
  function incenseDrift(m,left,t,eye,detailed){
    const {u,v}=SHRINE,x=u+1.3,z=CITY.GT+1.982;
    const sway=m.sway,az=eye?Math.atan2(eye[1]-v,eye[0]-x):.872;
    const cos=Math.cos,sin=Math.sin;
    // 近香头一线，随后两侧浓淡分开。烟采用泉雾的顶点透明度，不写入深度或拾取。
    const haze=(A,B,C)=>{
      m.tri(A.p,B.p,C.p,'#e5e9e8',M.glass);
      const n=m.w.length;
      m.w[n-3]=-997-A.a;m.w[n-2]=-997-B.a;m.w[n-1]=-997-C.a;
    };
    for(let i=-1;i<=1;i++){
      const h=.217+left*(.879+.067*i),lean=i*.061;
      const p=a=>[x+(i?.045:-.061)+a*.013,v+i*.127+lean*a,z+a];
      m.pk(PK.shrine);
      m.stem(p(0),p(h-.058),.014,.012,'#914d31',M.plank,7);
      m.stem(p(h-.063),p(h-.041),.012,.014,'#5e423f',M.flat,7);
      m.stem(p(h-.043),p(h),.014,.016,'#eb7042',M.glow,7);
      m.ball(...p(h+.006),.0164,.038,'#beb3a5',M.flat,4,7);
      m.pk(0);
      const [X,Y,Z]=p(h+.044),n=detailed?19:9;
      let prev;
      for(let j=0;j<=n;j++){
        const k=j/n,age=t-2.192*k,roll=1.338*age-1.385*k+i*.47;
        const eddy=sin(3.973*age+i*.913)*k*k;
        const U=X+k*k*(.132*sin(roll)-.79)+k*(.116*sin(2.74*age)+.132*eddy);
        const V=Y+k*k*(.52*cos(roll)+.24)+k*(.138*cos(1.775*age+i)+.124*eddy);
        const H=Z+k*(3.265+.166*i),a=az+1.571+.27*sin(roll*1.5);
        const r=(.011+.081*k+.125*k*k)*(1+.244*cos(roll*2.745));
        const density=(.974-.17*k)*(1-k*k)*(.931+.069*sin(roll));
        const q=d=>({p:[U+cos(a)*r*d,V+sin(a)*r*d,H],a:d||!j?0:density});
        const row=[q(-1),q(0),q(1)];
        if(prev)for(let k=0;k<2;k++){
          haze(prev[k],prev[k+1],row[k+1]);haze(prev[k],row[k+1],row[k]);
        }
        prev=row;
      }
    }
    m.sway=sway;
  }
  // 用实物的纵截面转出器形。端点法向用邻接的两段求取，釉色过渡随胎体而弯。
  // r 是地面格，h 是层高。果实可沿周向起伏，顶、底收口只留一颗顶点。
  function turnedClay(m,p,profile,n,material,glazed=false,lobe=0){
    const N=profile.length,step=Math.PI*2/n,ratio=2.83/1.155;
    const rows=profile.map(([r,z,col],k)=>{
      const [ra,za]=profile[Math.max(0,k-1)],[rb,zb]=profile[Math.min(N-1,k+1)];
      const up=(ra-rb)*ratio,nz=zb-za,ink=g3.hex(col);
      return Array.from({length:n+1},(_,j)=>{
        const a=j% n*step,c=Math.cos(a),s=Math.sin(a);
        const rib=lobe*Math.cos(5*a+.243*k);
        const rad=r*(1+rib),h=z+rib*r*(1.64-3*k/N);
        const normal=r?point3(c*nz,s*nz,up):[0,0,Math.sign(up)];
        return {p:p(c*rad,s*rad,h),normal,ink,uv:[j*2/n-1,(z-.65)/1.46,0]};
      });
    });
    const tri=(A,B,C)=>{
      m.triN(A.p,B.p,C.p,A.normal,B.normal,C.normal,A.ink,B.ink,C.ink,material);
      if(glazed)m.gardenUV(3,A.uv,B.uv,C.uv);
    };
    for(let i=1;i<N;i++)for(let j=0;j<n;j++){
      const a=rows[i-1],b=rows[i];
      if(profile[i-1][0])tri(a[j],a[j+1],b[j+1]);
      if(profile[i][0])tri(a[j],b[j+1],b[j]);
    }
  }
  function ashBowl(m,p){
    // 三足青瓷。宽唇内卷，薄口露出棕色胎，腹下与双耳的接缝积釉发深。
    const at=(x,y,z)=>p(1.3+x,y,z),copper='#99694e',cool='#546e6c';
    for(let j=0;j<3;j++){
      const a=2.094395*j+.213,c=Math.cos(a),s=Math.sin(a);
      const foot=(r,h)=>at(c*r,s*r,h);
      m.cyl(...foot(.347,.67),foot(.347,.726)[2],.109,.112,copper,M.flat,8,false);
      m.stem(foot(.347,.697),foot(.334,.949),.11,.083,'#738b80',M.flat,9);
      m.stem(foot(.334,.94),foot(.299,1.182),.081,.11,cool,M.flat,9);
    }
    turnedClay(m,at,[
      [0,1.036,cool],[.214,1.018,cool],[.343,1.04,'#54736f'],[.452,1.091,'#66857c'],
      [.537,1.188,'#77948a'],[.581,1.311,'#729b90'],[.612,1.475,'#86a99b'],
      [.607,1.657,'#9abbab'],[.574,1.834,'#adc8b8'],[.529,1.923,'#658882'],
      [.538,1.97,'#819d8e'],[.577,1.99,'#a3bbaa'],[.591,2.047,'#99b2a3'],
      [.578,2.091,'#e5dac4'],[.557,2.096,'#d4cab5'],[.539,2.088,'#e2d4bb'],
      [.519,2.072,'#9b7860'],[.504,2.035,'#556e68'],[.501,1.94,'#59645e'],
      [.496,1.844,'#827363'],[0,1.789,'#695f53']
    ],40,M.flat,true);
    // 沉灰小堆中央稍低。三根香的根部埋在灰里，迎风面有薄薄一层烧尽的灰片。
    const ash=(a,r,h)=>at(r*Math.cos(a),r*Math.sin(a),h);
    const rim=Array.from({length:40},(_,j)=>{
      const a=j*Math.PI/20;
      return [ash(a,.168,2.039+.014*Math.cos(3*a)),ash(a,.396,2.036+.027*Math.sin(5*a)),ash(a,.504,1.993+.012*Math.sin(4*a))];
    });
    const core=at(0,0,2.015),up=[0,0,1];
    // 炉灰细而干，烧剩的梗留下小堆与穴。低频起伏来自剖面，灰面不能有泥土的大块石砾。
    const layer=(a,b,c,d,e,f)=>m.triN(a,b,c,up,up,up,d,e,f,M.flat);
    const colours=rim.map((row,k)=>['#bcb2a6','#cfc2af','#948778'].map((col,s)=>
      shade(col,.962+.073*H(k,81+s)+.034*Math.sin(11.853*k+s))));
    for(let j=0;j<40;j++){
      const k=(j+1)%40,A=rim[j],B=rim[k],C=colours[j],D=colours[k];
      layer(core,A[0],B[0],'#a7998c',C[0],D[0]);
      for(let r=0;r<2;r++){
        layer(A[r],A[r+1],B[r+1],C[r],C[r+1],D[r+1]);
        layer(A[r],B[r+1],B[r],C[r],D[r+1],D[r]);
      }
    }
    // 不同长短的断梗和剥下的香灰聚在两处。先在真实灰面上取一点，半截留在灰里。
    const grain=(j,r,a)=>{
      const [A,B]=[rim[j],rim[(j+1)%40]],k=r<1?0:1,v=r-k;
      const mix=(p,u,q,t)=>p.map((x,i)=>x*(1-t-u)+u*q[i]+t*B[k+1][i]);
      return v>=a?mix(A[k],v-a,A[k+1],a):mix(A[k],a-v,B[k],v);
    };
    // 贴着三角面放下扫灰后的细粉和炭末。小色差随距离退成暖灰，不追加每像素材质分支。
    for(let i=0;i<122;i++){
      const j=Math.floor(H(i,218)*40),k=i%3?0:1;
      const a=.093+.811*H(46,i);
      let b=.06+.826*H(36,i);
      if(Math.abs(a-b)<.089)b=a<.5?a+.092:a-.092;
      const small=i%6?.018:.031;
      const speck=(t,r)=>{
        const v=grain(j,k+b+t,a+r);
        v[2]+=.00164;
        return v;
      };
      const hue=i%11===0?'#857970':i%4===1?'#dbd0bd':'#aa9e8d';
      m.tri(speck(-small*.86,-.051),speck(small,-.024),speck(small*.23,.061),hue,M.flat);
    }
    for(let i=0;i<17;i++){
      const j=Math.floor(i<11?6+H(i,71)*8:27+H(i,71)*6);
      const root=grain(j,.233+1.166*H(19,i),.112+.738*H(21,i));
      const a=H(46,i)*3.467+(i<11?1.76:-.577);
      const length=.015+.054*H(i,26),r=.009+.008*H(i,3);
      const off=(k,t,h)=>[root[0]+length*Math.cos(a)*k-t*Math.sin(a),root[1]+length*Math.sin(a)*k+t*Math.cos(a),root[2]+h];
      const c=i%4===1?'#746658':i%4===3?'#a69683':'#d6c9ae';
      if(i%3===1)m.stem(off(-.103,0,-.019),off(.822,0,.034),r*.483,r*.698,c,M.flat,5);
      else{
        const A=off(0,0,-.016),B=off(.533,-r,.013),C=off(1,0,.021),D=off(.365,r,.029);
        m.tri(A,B,D,c,M.flat);m.tri(B,C,D,shade(c,.902),M.flat);
      }
    }
    for(const s of [-1,1]){
      const ear=t=>at(.018*Math.sin(t*2),s*(.561+.226*Math.sin(t)),1.726+.289*Math.cos(t));
      for(let k=0;k<16;k++){
        const a=(k+.08)*.195;
        m.stem(ear(a),ear(a+.195),.035,.036,k<6?'#8aa99a':'#68877d',M.flat,7);
      }
      for(const h of [1.474,2.018])m.ball(...at(.007,s*.581,h),.057,.103,h>2?'#a6b7a1':cool,M.flat,4,8);
    }
  }
  // 林间祈愿亭。木刻的守芽人垂眼护住一株幼苗，披肩从颈根一直压到坐垫。
  function sproutKeeper(m,place){
    const K=2.83/1.155,pi=Math.PI,tau=2*pi;
    const p=(x,y,h)=>place(x-1.129,y,h);
    const cut='#422f2b',dark='#3a2928',twig='#795139',light='#c5996d';
    const ink='#354350',cloth='#506171',seam='#8a9383',fold='#465664';
    // 横截面共享一列顶点。Z 高与平面比例不同，法线先在物理空间里算，
    // 领口的刻线与向内吃光的袖褶留出实际的凹凸。
    const facet=(a,b,c)=>m.triN(a.q,b.q,c.q,a.n,b.n,c.n,a.c,b.c,c.c,M.flat);
    const form=(rows,n,shape,axis=2)=>{
      const unit=(a,b)=>[b[0]-a[0],b[1]-a[1],(b[2]-a[2])/K];
      const grid=rows.map((d,i)=>Array.from({length:n},(_,j)=>{
        const a=j*tau/n*(axis===2?1:-1),[x,y,h,tint=1]=shape(d,Math.cos(a),Math.sin(a),a,i);
        return {q:p(x,y,h),c:shade(d[3],tint),pole:d[0]===0};
      }));
      for(let i=0;i<grid.length;i++)for(let j=0;j<n;j++){
        const q=grid[i][j];
        if(q.pole){
          const sign=i===0?-1:1;
          q.n=axis===2?[0,0,sign]:[-sign,0,0];continue;
        }
        const a=unit(grid[i][(j+n-1)%n].q,grid[i][(j+1)%n].q);
        const d=unit(grid[Math.max(0,i-1)][j].q,grid[Math.min(grid.length-1,i+1)][j].q);
        q.n=point3(a[1]*d[2]-a[2]*d[1],a[2]*d[0]-a[0]*d[2],a[0]*d[1]-a[1]*d[0]);
      }
      for(let i=1;i<grid.length;i++)for(let j=0;j<n;j++){
        const a=grid[i-1],b=grid[i],k=(j+1)%n;
        if(!a[j].pole)facet(a[j],a[k],b[j]);
        if(!b[j].pole)facet(a[k],b[k],b[j]);
      }
    };
    const pillar=(rows,n,side=0)=>form(rows,n,([rx,ry,h,col,x=0,y=0,w=0],c,s,a,i)=>{
      const wave=Math.sin(7*a+h*.538)+.42*Math.sin(11*a-.736*h);
      const f=1+w*wave;
      const wash=.966+.036*Math.cos(3*a+.107*i)+w*1.37*wave;
      return [x+rx*c*f,side*y+ry*s*f,h+rx*w*.951*c,wash];
    });
    // 果木底座，边沿露出磨白的木胎。上面的绳编坐垫压成扁圆形。
    pillar([[0,0,.614,cut],[.497,.658,.614,cut],[.573,.726,.734,'#6f5545'],
      [.562,.712,1.056,'#79543a'],[.523,.674,1.182,cut],[.561,.719,1.229,'#a97952'],
      [.566,.724,1.314,'#92664b'],[.529,.674,1.383,'#623e31'],[0,0,1.384,cut]],24);
    pillar([[0,0,1.354,dark],[.493,.628,1.348,cut],[.557,.721,1.404,'#774739'],
      [.579,.751,1.517,'#a25b44'],[.548,.725,1.649,'#b86f4e'],[.501,.682,1.703,'#bc8d6d'],
      [.454,.608,1.731,'#723f33'],[0,0,1.731,cut]],28);
    pillar([[0,0,1.689,dark],[.443,.586,1.654,'#2e353a',-.067,0,.023],
      [.517,.67,1.776,fold,-.091,0,.031],[.525,.676,1.854,'#83948b',-.093,0,.04],
      [.518,.659,1.937,'#374855',-.09,0,.03],[.472,.604,2.065,cloth,-.126,0,.062],
      [.419,.564,2.269,fold,-.119,0,.061],[.386,.508,2.533,'#374756',-.091,0,.092],
      [.353,.463,2.801,'#435561',-.06,0,.079],[.341,.431,3.155,cloth,-.045,0,.061],
      [.337,.425,3.386,'#566a74',-.032,0,.047],[.269,.334,3.72,ink,-.04,0,.03],
      [.184,.218,3.865,cut,-.028],[0,0,3.891,cut]],36);
    for(const s of [-1,1]){
      // 坐姿的膝弯从同一层衣摆翻起，髋到膝前留一条下陷的褶。
      pillar([[0,0,1.716,ink,.147,.337],[.227,.213,1.747,ink,.158,.338],
        [.276,.249,1.943,'#647776',.182,.347,.033],[.258,.252,2.173,'#677b78',.241,.339,.041],
        [.252,.246,2.365,'#637273',.267,.346,.066],[.237,.205,2.521,cloth,.246,.376,.038],
        [.164,.178,2.684,'#566375',.256,.376,.052],[.077,.101,2.747,fold,.264,.382],
        [0,0,2.788,fold,.282,.378]],15,s);
      // 宽袖从肘下回收，在手腕处露出两层布缘。
      pillar([[0,0,2.38,ink,.233,.393],[.144,.16,2.46,'#38474e',.231,.416],
        [.251,.202,2.618,'#5f7073',.208,.399,.055],[.282,.203,2.856,cloth,.174,.392,.051],
        [.269,.179,3.145,'#677a7c',.112,.379,.047],[.237,.183,3.322,'#738583',.068,.369,.034],
        [.147,.139,3.471,fold,.02,.352],[0,0,3.541,ink,0,.318]],14,s);
      pillar([[0,0,2.657,ink,.308,.377],[.121,.137,2.674,fold,.348,.344],
        [.172,.149,2.805,'#556c72',.364,.334,.047],[.154,.146,2.986,'#738282',.382,.293],
        [.149,.138,3.022,ink,.398,.28],[.139,.142,3.06,'#b4a280',.407,.261],
        [.128,.122,3.115,'#69503c',.418,.253],[0,0,3.134,cut,.42,.25]],12,s);
    }
    // 围巾盖住头颈和肩部的接缝，褪色茜草红在外侧折出一条亮边。
    pillar([[0,0,3.247,cut],[.269,.309,3.251,'#743e3a',.042],
      [.391,.444,3.389,'#9c5041',.055,0,.032],[.393,.469,3.505,'#b6604b',.037,0,.026],
      [.378,.442,3.571,'#6c3934',.033],[.385,.436,3.627,'#b26d53',.04],
      [.384,.412,3.717,'#c48260',.04],[.327,.383,3.914,cut,.031],[0,0,3.914,cut]],24);
    // 由眉骨到斗篷后脑的一体截面。切口内压暗，沿额头被摸亮的翻边露出浅木色。
    const mask=(v,h,d=0)=>[.266+.216*Math.sqrt(Math.max(0,1.-v*v-h*h))-.043*h+d,
      .343*v-.021*h-.011,4.468+.756*h-.044*v];
    const front=(v,h,d=0)=>p(...mask(v,h,d));
    const faceRings=[[0,0,0,'#dfac79'],[.242,0,0,'#dea370'],[.537,0,0,'#e0ab7c'],
      [.724,0,0,'#d8a070'],[.859,0,0,'#c68e61'],[.948,0,0,'#a0684f'],[1,0,0,twig]];
    form([...faceRings,[.349,.764,.318,dark],[.362,.802,.327,'#493633'],
      [.377,.855,.351,'#a68355'],[.392,.876,.348,'#b9a078'],[.414,.921,.319,'#647665'],
      [.453,.979,.244,'#728370'],[.482,1.052,.124,'#617568'],[.526,1.132,-.031,'#566858'],
      [.498,1.119,-.179,'#495954'],[.451,1.05,-.286,'#415351'],[.391,.944,-.389,'#3d504e'],
      [.278,.768,-.481,'#334448'],[.147,.486,-.535,'#344041'],[0,0,-.566,ink]],
      32,([ry,rz,x],v,h,a,i)=>{
        if(i<faceRings.length){
          return [...mask(ry*v,ry*h),
            1+.021*Math.cos(7*a)*ry-.044*h*ry];
        }
        const b=ry?1+i*.0009*Math.sin(5*a-.5):1;
        const H=h*rz*b,V=v*ry*b,fall=Math.max(i-10,0)*.009;
        return [x-H*.045,V-.011-.023*H,4.468+H-.118*V+fall,
          1+(ry?.057*Math.sin(9*a+i*.176)+.074*h:0)];
      },0);
    // 眉眼刻线直接取木面高度，在眼梢收尖。两侧的旧腮红只剩短小的扫痕。
    const stroke=(fn,n,w,color)=>{
      for(let j=0;j<n;j++){
        const a=j/n,b=(j+1)/n;
        const r=t=>w*(.136+.861*Math.sin(pi*t));
        m.quad(fn(a,-r(a)),fn(b,-r(b)),fn(b,r(b)),fn(a,r(a)),color,M.flat);
      }
    };
    for(const s of [-1,1]){
      stroke((a,w)=>front(s*(.132+.521*a),-.019-.127*Math.sin(pi*a)-.025*a+w,.006),9,.051,dark);
      stroke((a,w)=>front(s*(.192+.376*a),.253+.073*Math.sin(pi*a)+w,.005),6,.022,twig);
      for(let i=0;i<3;i++)stroke((a,w)=>front(s*(.384+.108*i+.127*a),-.329+.097*a+.041*i+w,.005),
        3,.027,'#aa5d48');
    }
    stroke((a,w)=>front(.322*(a-.5),-.394-.069*Math.sin(pi*a)+w,.007),7,.027,'#783d30');
    // 拇指放在沿下，弯起的指节沿盆壁收拢，宁可露出一点弯曲的掌纹。
    const pot=(x,y,h)=>p(.604+x,y,h);
    turnedClay(m,pot,[[0,2.894,cut],[.111,2.894,'#685449'],[.138,2.944,'#89533d'],
      [.177,3.249,'#aa664c'],[.173,3.267,'#593e30'],[.199,3.282,'#b77453'],
      [.201,3.365,'#be835f'],[.191,3.389,'#deae7c'],[.169,3.376,'#82513b'],
      [.16,3.324,'#563c30'],[0,3.34,'#44322a']],16,M.flat);
    for(const s of [-1,1]){
      pillar([[0,0,2.926,cut,.522,.171],[.072,.057,2.936,twig,.534,.172],
        [.115,.074,3.059,'#be8457',.544,.179],[.087,.076,3.196,'#c58c63',.547,.195],
        [.041,.048,3.241,'#b67553',.539,.204],[0,0,3.247,twig,.501,.218]],11,s);
      m.stem(p(.524,.208*s,3.095),p(.608,.19*s,3.229),.049,.036,'#d8a174',M.flat,8);
      for(let k=0;k<3;k++){
        const h=3.139-.079*k;
        const l=.138+.039*(h-2.944)/.305+.023;
        const grip=t=>pot(l*Math.sin(t),s*l*Math.cos(t),h-.023*Math.cos(3.6*t));
        const t=.805-.079*k;
        m.stem(grip(.038),grip(t*.61),.041,.038,light,M.flat,6);
        m.stem(grip(t*.61),grip(t),.038,.023,'#cf9668',M.flat,6);
      }
    }
    const leaf=(q,a,dz,w,col)=>{
      const [x,y,z]=q;
      const at=(u,k)=>[x+.064*u+w*k,y+a*u-.016*k,z+dz*u+.144*Math.sin(pi*u)-.034*Math.abs(k)];
      const edge=[at(0,0),at(.354,.92),at(.66,.882),at(1,0),at(.658,-.934),at(.341,-1)];
      const mid=at(.515,0);
      for(let i=0;i<6;i++)m.tri(mid,edge[i],edge[(i+1)%6],shade(col,i<3?1.128:.868),M.flat);
      m.stem(q,mid,.009,.008,'#c1b671',M.flat,4);
    };
    m.stem(pot(0,0,3.273),pot(.021,-.037,3.691),.021,.013,'#748349',M.flat,7);
    leaf(pot(.009,-.016,3.46),.213,.132,.1,'#a7b369');
    leaf(pot(.016,-.032,3.632),-.203,.117,.094,'#829755');
    // 帽子收口上系着两片细小的山林叶，沿前额留针脚。
    m.stem(p(-.016,.04,5.451),p(-.082,.201,5.731),.041,.017,twig,M.flat,6);
    leaf(p(-.067,.166,5.669),.267,.059,.108,'#94a165');
    leaf(p(-.043,.111,5.588),-.169,.157,.078,'#9b874e');
  }
  // 原石面和铺石在同一层取颗粒、细裂和干湿。踏过的部分磨浅，靠墙的孔隙里可蓄水。
  function walkedStone(m,a,b,c,A,B,C,k,u,v){
    const up=[0,0,1],start=m.w.length;
    m.triN(a,b,c,up,up,up,A,B,C,M.rock);
    const code=h=>-982-(Math.round(127*(1-h))+128*Math.round(127*h))/16384;
    m.w[start]=code(k);m.w[start+1]=code(u);m.w[start+2]=code(v);
  }
  // 屋檐下的石席。边角被脚、扫帚和雨水磨圆，落脚处干燥浅亮，墙根常年覆着薄地衣。
  function votivePaving(m,p){
    const top=[0,0,1];
    const run=(X0,X1,Y0,Y1,h,seed,base,step)=>{
      const chip=H(9,seed),tone=H(seed,177);
      const tint=shade(base,.93+.125*tone);
      const half=(X1-X0)/2,span=(Y1-Y0)/2,xc=X0+half,yc=Y0+span;
      const middle=p(xc+(tone-.418)*half*.274,yc+(chip-.5)*span*.381,h);
      const plate=[];
      for(let j=0;j<4;j++){
        const sx=j===0||j===3?-1:1,sy=j<2?-1:1;
        const k=H(seed,48+j),u=H(j+14,seed);
        const nick=(j===seed%4&&k>.441?.049:.014)*u;
        const point=(s,t)=>{
          const x=xc+(half-.008-s)*sx,y=yc+(span-.008-t)*sy;
          const edge=.009+.011*H(seed+9,plate.length)+nick*.317;
          const dark=Math.min(.78,Math.max(.075,(.6-x)*.173+Math.abs(y)*.127)+nick*2);
          plate.push({A:p(x-edge*sx,y-edge*sy,h),B:p(x,y,h-.012-.019*k-nick*.49),
            C:p(x-.002*sx,y-.002*sy,h-(step?.089:.077)),dark});
        };
        const a=.015+.048*k+nick,b=.01+.038*u+nick;
        if(sx===sy){point(0,b);point(a,0);}else{point(a,0);point(0,b);}
      }
      for(let j=0;j<plate.length;j++){
        const u=plate[j],v=plate[(j+1)%plate.length];
        const outward=point3(v.B[1]-u.B[1],u.B[0]-v.B[0],0);
        const n=point3(outward[0],outward[1],1.437);
        const b=shade(tint,.972-u.dark*.093),c=shade(tint,.972-v.dark*.093);
        const side=shade(tint,.864-.157*u.dark);
        walkedStone(m,middle,u.A,v.A,tint,b,c,.063,u.dark,v.dark);
        m.triN(u.A,u.B,v.B,top,n,n,b,side,side,M.rock);
        m.triN(u.A,v.B,v.A,top,n,top,b,side,c,M.rock);
        m.quad(u.B,u.C,v.C,v.B,side,M.rock);
      }
    };
    const rows=[[-2.25,-1.338,-1.922,-.724,.312,1.192,1.922],
      [-1.338,-.519,-1.922,-1.235,.062,.842,1.922],[-.519,.074,-1.922,-.75,.372,1.922],
      [.074,.854,-1.922,-1.103,-.297,.718,1.922],[.854,1.889,-1.922,-1.25,-.666,.688,1.922]];
    let seed=0;
    for(const [x,X,...ys] of rows)for(let i=1;i<ys.length;i++){
      run(x,X,ys[i-1],ys[i],.672,++seed,'#b4a897',false);
    }
    for(const [y,Y] of [[-1.171,-.263],[-.263,.663],[.663,1.176]]){
      run(1.883,2.386,y,Y,.303,++seed,'#b6a891',true);
    }
  }
  function votiveHouse(m,o){
    const {u,v}=SHRINE,z=CITY.GT;
    const stone='#a49986',marble='#b4ad9d',red='#8e4e44',brass='#78604c',edge='#aa8866',ink='#395464';
    const oak=HOME.dark,p=(x,y,h)=>[u+x,v+y,z+h];
    const ledge=(x,y,z0,X,Y,z1,c,mt)=>m.box(...p(x,y,z0),...p(X,Y,z1),c,mt);
    const stoneCap=(x,y,r,h,k,c)=>m.cyl(u+x,v+y,z+h,z+h+k,r,r*.973,c,M.stone,8);
    const strip=(a,b,w,h,c,mt)=>beam(m,p(...a),p(...b),w,h,c,mt);
    ledge(-2.4,-2.037,-.251,1.86,2.031,.346,'#94846f',M.stone);
    ledge(1.85,-1.181,-.144,2.393,1.188,.243,stone,M.stone);
    ledge(-2.254,-1.934,.323,1.889,1.934,.633,stone,M.stone);
    votivePaving(m,p);
    // 一小座压低的石墙承接木柱，敞开的侧面借树影。棚下轮廓不碰柴房和工作间。
    const top=8.578;
    ledge(-2.16,-1.6,.618,-1.902,1.6,top,'#a78564',M.plaster);
    for(const h of [.763,3.327,7.693,8.327])strip([-2.17,-1.608,h],[-2.17,1.608,h],.054,.13,oak);
    for(const s of [-1,1]){
      strip([-2.175,0,3.37],[-2.175,s*1.457,7.678],.05,.124,oak);
      ledge(-2.24,s*1.498-.093,.713,-2.136,s*1.498+.093,8.359,oak,M.plank);
    }
    leafClasp(m,(a,h,d)=>p(-2.167-d,a,h),0,6.912,.303,.61,.038,0,edge);
    for(const side of [-1,1]){
      const y=side*1.573;
      ledge(-2.036,y-.088,.656,.241,y+.088,2.533,stone,M.stone);
      strip([-2.23,y,2.602],[.32,y,2.602],.137,.106,oak);
      strip([-2.314,y,top],[.622,y,top],.145,.156,oak);
      for(const x of [-1.987,.145]){
        stoneCap(x,y,.271,.631,.531,'#87735f');stoneCap(x,y,.232,1.159,.295,marble);
        m.cyl(...p(x,y,1.437),z+top,.157,.143,'#83523b',M.plank,8);
        m.cyl(...p(x,y,7.811),z+8.408,.15,.264,oak,M.plank,8);
        for(const a of [1.547,2.186,7.673,8.371])m.cyl(...p(x,y,a),z+a+.119,a>8?.264:.174,a>8?.264:.174,brass,M.metal,8);
        strip([x,y,6.861],[x+(x>0?-.697:.697),y,top],.086,.145,red);
      }
      const face=(x,t,l=0)=>p(-2.42+3.129*x,side*(1.998-.1*x)*(1-t),top+.213+2.692*t+2.439*t*t+l);
      shingleRun(m,face,'#526d77',o.snow,o.snow?4:6,o.snow?5:6,32+side);
      for(const x of [.143,.458,.816])for(let j=0;j<3;j++)beam(m,face(x,j/3,-.215),face(x,(j+1)/3,-.215),.079,.138,oak);
      for(const x of [.071,.801]){
        const mid=face(x,1,-.121);
        for(let j=0;j<4;j++)m.tri(face(x,j/4,-.084),face(x,(j+1)/4,-.084),[mid[0],v,z+top],stone,M.plaster);
      }
      // 尖拱木肋从正柱长出，浅木在内侧折回。拱中不额外加玻璃，香炉上方留空。
      const arc=t=>p(.148,side*1.474*(1-t*t),5.864+4.033*t-.451*t*t);
      for(let i=0;i<9;i++){
        const A=arc(i/9),B=arc((i+1)/9),q=(j,dx,h)=>[j[0]+dx,j[1],j[2]+h];
        m.quad(A,B,q(B,0,.427),q(A,0,.427),oak,M.plank);
        m.quad(q(A,.017,.054),q(B,.017,.054),q(B,.017,.137),q(A,.017,.137),'#96775e',M.plank);
        m.quad(A,B,q(B,-.159,0),q(A,-.159,0),red,M.plank);
      }
      if(!o.snow){
        const twig=j=>p(.552-j*.088,y*1.115+.073*Math.sin(j),8.754-j*.385);
        for(let j=0;j<10;j++){
          m.stem(twig(j),twig(j+1),.026,.021,'#516349',M.leaf,4);
          for(const d of [-1,1])briar(m,twig(j),side*d*(.573+.714*H(d,j)),.195+.149*H(j,d),-.553-.15*H(j,9),.163,g3.hex(j%2?'#647853':'#8fa269'));
          if(j===3||j===5||j===6)florets(m,twig(j),side*.19,.173,j===5?'#d28a75':'#ecc9aa',j);
        }
      }
    }
    strip([-2.581,0,13.935],[.812,0,13.935],.116,.147,ink,M.metal);
    strip([-2.562,0,14.097],[.813,0,14.097],.068,.042,o.snow?'#e6e9e2':brass,M.metal);
    for(const [d,r,c] of [[0,.457,oak],[.019,.384,edge],[.034,.347,ink]])m.disc(...p(.141+d,0,10.631),r,'u',c,M.metal,18);
    leafClasp(m,(a,h,k)=>p(.181+k,a,h),0,10.631,.164,.747,.014,0,edge);
    // 背板是一块饱经烟熏的凹龛。远坡、两层浅色木嵌叶和顶梢，轮廓顺着拱。
    const face=(x,h,d)=>p(-1.875+d,x,h);
    const bead=(k,r,d)=>face(Math.cos(k*Math.PI/24)*r,4.327+2.45*r*Math.sin(k*Math.PI/24),d);
    const frames=[[-.044,1.164,oak],[-.007,1.181,oak],[.028,1.139,'#82614d'],
      [.035,1.114,'#a97c58'],[.031,1.088,'#7a5b46'],[.016,1.078,'#443b39'],[.022,1.034,'#425f68']];
    for(let j=1;j<frames.length;j++){
      const [d0,r0]=frames[j-1],[d,r,c]=frames[j];
      for(let i=0;i<48;i++)m.quad(bead(i,r0,d0),bead(i+1,r0,d0),bead(i+1,r,d),bead(i,r,d),c,M.flat);
    }
    m.disc(...face(0,4.327,.022),1.034,'u','#425f68',M.flat,48);
    m.disc(...face(-.273,5.551,.024),.41,'u','#cfbc93',M.flat,24);
    for(let j=0;j<3;j++){
      const f=j*.0023+.027;
      const h=t=>4.37-.513*j+.618*Math.sin(3.477*t+j*1.365)+.129*Math.cos(10.371*t-j*1.681);
      const a=i=>-1+i*.05;
      const row=k=>{
        const x=a(k),z=Math.sqrt(Math.max(0,1-x*x))*2.413;
        return [face(x,Math.min(4.327+z,h(x)),f),face(x,4.327-z,f)];
      };
      for(let i=0;i<40;i++){
        const [A,B]=row(i),[C,D]=row(i+1);
        const col=['#849583','#617d75','#415756'][j];
        if(A[2]>B[2]&&C[2]>D[2])m.quad(A,B,D,C,col,M.flat);
      }
    }
    for(const side of [-1,1]){
      const axis=t=>[side*.951*Math.cos(t),4.33+2.324*Math.sin(t)];
      for(let j=0;j<17;j++){
        const a=j*.145-1.11,b=a+.145,[x,h]=axis(a);
        const A=face(x,h,.037),B=face(...axis(b),.037);
        m.stem(A,B,.012,.012,'#ae946b',M.plank,5);
        if(j%2===1){
          const R=(w,y,d)=>face(x+Math.cos(a)*w-side*.406*y*Math.sin(a),h+Math.cos(a)*y+side*2.45*Math.sin(a)*w,d);
          const dark=j%3===1?'#76907d':'#93a07c',light=j%3===1?'#afb48b':'#c4b888';
          m.quad(R(0,0,.038),R(-side*.076,.065,.0385),R(-side*.158,.246,.041),R(-side*.041,.21,.0385),light,M.flat);
          m.tri(R(0,.008,.04),R(-side*.069,.173,.043),R(-side*.154,.242,.041),dark,M.flat);
        }
      }
    }
    m.pk(PK.shrine);
    sproutKeeper(m,p);
    for(const s of [-1,1]){
      const ax=-1.413,y=s*.99;
      m.stem(p(ax,y,8.398),p(ax,y,5.192),.023,.024,brass,M.metal,5);
      strip([-2.024,y,8.363],[ax+.067,y,8.363],.071,.09,oak);
      lantern(m,u+ax,v+y,z+4.383,.193,.293);
      m.cyl(...p(ax,y,4.094),z+4.683,.176,.184,'#edb36a',M.glow,6);
    }
    // 红褐亚麻在木案上绷平，绕过圆角，前边略有波折。压住深靛短帘，帘下缘有细穗。
    ledge(-.513,-1.182,.667,.142,1.185,1.862,HOME.wood,M.plank);
    ledge(-.616,-1.218,1.844,.187,1.219,2.095,oak,M.plank);
    const stitch=(fn,n,rows)=>{
      for(let i=0;i<n;i++)for(let j=1;j<rows.length;j++){
        const [a]=rows[j-1],[b,color]=rows[j];
        const band=(s,t)=>fn((i+s)/n,t),A=band(0,a),B=band(0,b),C=band(1,b),D=band(1,a);
        m.quad(A,B,C,D,shade(color,1+.026*Math.sin(i*1.25+j*.16)),M.cloth);
      }
    };
    const table=(s,t)=>{
      const y=2.476*s-1.238,dip=Math.sin(16.884*y+.814)+.496*Math.sin(8.9*y);
      if(t===0)return p(-.616,y,2.119);
      if(t===1)return p(.177,y,2.119);
      if(t===2)return p(.209,y,2.089);
      if(t===3)return p(.216,y,2.038);
      const a=(t-3)/5;
      return p(.213+a*(.011+.014*dip),y,2.038-a*(.244+.044*dip+.085*y*y));
    };
    stitch(table,37,[[0],[1,red],[2,'#a86653'],[3,'#94483d'],[6.24,'#793939'],
      [6.88,'#a16a50'],[7.25,'#c39165'],[8,'#803b35']]);
    for(const side of [0,1]){
      const s=2*side-1,y=s*1.238;
      m.quad(table(side,0),table(side,1),p(.177,y,1.92),p(-.616,y,1.92),'#763c38',M.cloth);
      const anchor=p(.177,y,1.92);
      for(const t of [1,2,3])m.tri(table(side,t),table(side,t===3?8:t+1),anchor,'#844335',M.cloth);
    }
    const apron=(t,f,off=0)=>{
      const y=1.183*t-.596;
      const twist=Math.sin(23.638*y+.476*f)+.384*Math.cos(18.713*y-1.076*f);
      const drop=1.16-.321*y*y+.042*twist-.031*Math.cos(y*9.913);
      const lip=.183+Math.min(1,f/.057)*.073;
      return p(lip+f*(.041+.027*twist)+off,y,2.075-f*drop);
    };
    stitch(apron,28,[[0],[.057,'#213338'],[.148,'#3c5555'],[.781,ink],[.822,'#789293'],
      [.863,'#435d5f'],[.883,'#bf926b'],[.963,'#40545c'],[1,'#21343f']]);
    for(let i=0;i<19;i++){
      const k=.016+.054*i,[x,y,h]=apron(k,.989);
      const d=H(i,231);
      m.stem([x,y,h],[x+.003+.008*d,y+.024*(d-.456),h-.072-.071*d],.013,.008,
        i%3===1?'#978b72':'#465759',M.cloth,5);
    }
    // 在皱褶上缀一枝沿叶脉展开的芽纹，位置跟随实际布面，不用矩形贴花。
    const sew=(a,b,width,c)=>{
      const pos=(t,s)=>apron(.498+t,.455+s,.0062);
      const d=Math.hypot(a[1]-b[1],a[0]-b[0]),x=width*(a[1]-b[1])/d,y=width*(b[0]-a[0])/d;
      m.quad(pos(a[0]+x,a[1]+y),pos(a[0]-x,a[1]-y),pos(b[0]-x,b[1]-y),pos(b[0]+x,b[1]+y),c,M.cloth);
    };
    const silk='#d1b380';
    for(let i=0;i<5;i++)sew([0,.211-i*.071],[0,.14-i*.071],.0055,silk);
    for(const side of [-1,1]){
      const point=(t,j)=>[side*(.007+.152*t),.068-.224*t+.062*j*Math.sin(Math.PI*t)];
      for(let i=0;i<8;i++)for(const j of [-1,1])
        sew(point(i/8,j),point((i+1)/8,j),.0058,i%3===1?'#aa9572':silk);
    }
    // 黑樱桃、秋果和金梨压在矮陶托里。果蒂放在凹口，不从果实上方空出一截。
    for(let j=0;j<5;j++){
      const X=[-.135,-.073,-.14,-.038,-.131][j],Y=[-.919,-.462,.006,.47,.914][j];
      const plate=(a,b,h)=>p(X+a,Y+b,2.119+h);
      vessel(m,plate,[[.098,-.004],[.112,.021,'#775847'],[.177,.052,'#9e8066'],[.191,.102,'#98a7a0'],[.181,.111,'#e1d8b9'],[.153,.073,'#829992'],[0,.051,'#82938b']],15);
      const pear=j===1||j===4;
      const skin=['#bb5940','#d6a552','#b8634d','#754962','#c5b36a'][j],r=pear?.132:j===3?.124:.163;
      const shape=pear?
        [[0,.048],[.517,.057],[.857,.103],[1,.191],[.991,.242],[.911,.317],[.67,.404],[.537,.482],[.486,.561],[.394,.599],[.237,.616],[0,.588]]:
        [[0,.083],[.389,.053],[.596,.056],[.762,.102],[.917,.189],[.984,.261],[1,.361],[.95,.457],[.834,.541],[.65,.591],[.411,.575],[0,.502]];
      const factor=j===3?.78:1;
      turnedClay(m,(a,b,h)=>plate(a+(j===3?.037:0),b,.053+(h-.053)*factor),
        shape.map(([k,h],i)=>[k*r,h,shade(skin,[.61,.677,.777,.825,.873,.947,1.025,1.077,1.134,1.182,.961,.684][i])]),16,M.flat,false,pear?.018:.038);
      const tip=.053+((pear?.588:.502)-.053)*factor,root=j===3?.037:0;
      const A=plate(root,0,tip-.036),k=j%2?1:-1;
      const elbow=plate(root+.014,k*.013,tip+.082);
      const B=plate(root-.014,k*.032,tip+.169);
      m.stem(A,elbow,.018,.013,'#6b492c',M.flat,6);
      m.stem(elbow,B,.013,.011,'#795532',M.flat,5);
      // 让果托上方看见叶面、卷边与叶背，每一枚受光方向略不同。
      const axis=[1.249,-1.014,1.89,1.153,-2.021][j];
      brushLeaf(m,B,axis,.165+j%3*.022,.059,pear?.024:.063,g3.hex(j%2?'#7f934f':'#778e50'),
        [.149,-.079*k,.978],.441,true);
      if(j!==1&&j!==3)brushLeaf(m,elbow,axis+2.639,.125,.046,.035,g3.hex('#5f8047'),
        [.214,.116*k,.94],.41,true);
      if(j===3){
        m.ball(...plate(-.071,.096,.237),.075,.157,'#854f64',M.flat,5,7);
        m.stem(plate(-.071,.097,.365),B,.007,.008,'#6b6836',M.flat,4);
      }
    }
    for(const s of [-1,1]){
      for(const a of [-1.658,-.374])m.stem(p(a,1.567*s,2.548),p(a,1.567*s,4.128),.042,.041,oak,M.plank,6);
      strip([-1.755,1.55*s,4.081],[-.276,1.55*s,4.081],.069,.127,oak);
      for(const a of [-1.658,-.374]){
        m.stem(p(a,s*1.566,3.814),p(a,s*1.566,4.028),.055,.055,'#695e4d',M.metal,6);
        m.cyl(...p(a,s*1.566,2.586),z+2.731,.079,.066,oak,M.plank,6);
      }
    }
    ashBowl(m,p);
    m.pk(0);
  }
  // 池东的熏鱼坊是间举架敞开的木构，西面留空。沿岸先看见有铜鱼的山花，进棚能见光从脊窗落下来。
  function smokeRoof(m,u,v,z,o) {
    const eaves=z+9.927,dark='#573d32',old='#815641',warm='#bf8957',rim='#638076';
    const post=(x,y)=>{
      m.cyl(x,y,z+.12,z+.92,.313,.258,'#8f8174',M.stone,8,false);
      m.cyl(x,y,z+.91,z+1.11,.265,.272,'#b6a38b',M.stone,8);
      m.cyl(x,y,z+1.109,eaves-.129,.187,.164,old,M.plank,8,false);
      for(const h of [z+1.227,eaves-1.433]){
        m.cyl(x,y,h-.104,h+.098,.207,.207,dark,M.plank,8);
        m.cyl(x,y,h-.028,h+.027,.211,.211,'#ba8853',M.metal,8,false);
      }
      m.cyl(x,y,eaves-.752,eaves-.43,.187,.315,dark,M.plank,8,false);
      m.box(x-.264,y-.261,eaves-.46,x+.264,y+.261,eaves-.111,old,M.plank);
    };
    const ridge=eaves+5.163;
    for(const side of [-1,1]){
      const y=v+2.2*side;
      beam(m,[u-2.883,y,eaves-.173],[u+2.811,y,eaves-.173],.125,.187,dark);
      for(const d of [-1,1]){
        const x=u+d*2.4;
        post(x,y);
        for(const [a,b] of [[-d,0],[0,-side]]){
          beam(m,[x,y,eaves-1.325],[x+a*.911,y+b*.911,eaves-.151],.091,.17,old);
          beam(m,[x,y,eaves-1.168],[x+a*.911,y+b*.911,eaves],.069,.019,warm,M.metal);
        }
      }
      // 阴坡苔色从一端漫起，屋脊略下垂，椽头处保留手扎茅梢。
      const at=(x,t,l=0)=>[u+x,v+side*(3.04-.066*Math.cos(x*.9))*(1-t),
        eaves+5.54*t*t*.57+2.57*t-.669+.218*x*x/8.8+l];
      const bottom=(x,t,l=0)=>at(x,t,l-.23);
      const reed=o.snow?'#d4dee3':'#bc9361',N=21,rows=7;
      for(let j=0;j<rows;j++){
        const a=j/rows,b=(j+1)/rows;
        for(let i=0;i<N;i++){
          const x=6.049*(i/N-.5),X=x+6.049/N,k=H(i+7*side,j),K=H(i+1+7*side,j);
          const l=(i/N>.57&&j<3&&side<0);
          const c=shade(l&&!o.snow?'#899065':reed,.878+.161*H(j+side,i)+j*.008);
          const p=at(x,a,.12+k*.112),q=at(X,a,.12+K*.112);
          const f=at(x,b,.041),g=at(X,b,.041);
          m.quad(p,q,g,f,c,o.snow?M.snow:M.plank);
          m.quad(p,q,at(X,a,j?.033:-.287),at(x,a,j?.033:-.287),shade(c,j?.68:.78),M.plank);
          if(j===0&&k>.31)m.tri(p,q,bottom(x+.21,a,-.142-.233*k),c,M.plank);
        }
        for(const x of [-3.025,3.025]){
          m.quad(at(x,a,.235),at(x,b,.217),bottom(x,b),bottom(x,a),dark,M.plank);
          beam(m,at(x,a),at(x,b),.064,.168,old);
          beam(m,at(x,a,.168),at(x,b,.168),.069,.041,warm);
        }
        for(let i=0;i<3;i++){
          const x=-3.025+i*6.05/3,X=x+6.05/3;
          m.quad(bottom(x,a),bottom(x,b),bottom(X,b),bottom(X,a),shade(old,.85+.066*H(side,j)),M.plank);
        }
      }
      for(const x of [-2.81,-2.4,-1.2,0,1.2,2.4]){
        for(let j=0;j<4;j++)beam(m,bottom(x,j/4,-.181),bottom(x,(j+1)/4,-.181),.066,.138,dark);
      }
      const top=y+side*.164;
      m.box(u+.147,y-.094,z+.379,u+2.42,y+.094,z+3.179,'#a18869',M.plaster);
      beam(m,[u+.015,y,z+3.208],[u+2.371,y,z+3.208],.129,.156,old);
      beam(m,[u+.049,y,z+.426],[u+2.371,y,z+.426],.129,.128,dark);
      m.box(u+.012,y-.14,z+.225,u+.232,y+.14,z+3.281,dark,M.plank);
      beam(m,[u+.123,top,z+.451],[u+2.217,top,z+3.111],.051,.112,old);
    }
    for(const x of [-2.404,2.404]){
      const X=u+x;
      beam(m,[X,v-2.41,eaves-.122],[X,v+2.41,eaves-.122],.103,.154,dark);
      m.box(X-.098,v-.111,eaves-.15,X+.098,v+.111,ridge-.21,old,M.plank);
      for(const s of [-1,1]){
        beam(m,[X,v+s*1.657,eaves],[X,v,ridge-1.44],.078,.144,old);
        m.box(X-.078,v+s*.926-.073,eaves-.094,X+.078,v+s*.926+.073,eaves+1.647,old,M.plank);
      }
    }
    beam(m,[u-3.238,v,ridge-.028],[u+3.184,v,ridge-.028],.152,.207,rim,M.metal);
    beam(m,[u-3.253,v,ridge+.17],[u+3.265,v,ridge+.17],.085,.081,o.snow?'#e7eef3':warm,M.metal);
    const front=(t,h,k)=>[u-2.777-k,v+t,eaves+h];
    for(const s of [-1,1]){
      const x=u+s*2.825;
      beam(m,[x,v-2.282,eaves+.225],[x,v+2.282,eaves+.225],.076,.161,dark);
      for(const d of [-1,1])beam(m,[x,v+d*2.196,eaves+.177],[x-s*.428,v+d*2.2,eaves-.172],.063,.141,old);
    }
    beam(m,[u-2.327,v,eaves+1.828],[u-2.911,v,eaves+1.828],.101,.229,dark);
    for(const [d,r,c] of [[0,.736,dark],[.024,.665,warm],[.044,.58,'#416463']])
      m.disc(u-2.903-d,v,eaves+1.548,r,'u',c,M.plank,22);
    // 牌匾与后墙雕刻沿同一条鱼的造型。梁底的暖灯靠柱偏置，留出直行区。
    pondFish(m,(a,b,d)=>front(a,1.439+b,.175+d),.496,'#ddb679','#95613a');
    const x=u-2.355,y=v-1.355,l=eaves-1.401;
    m.stem([x,y,eaves-.229],[x,y,l+.86],.029,.028,warm,M.metal,5);
    lantern(m,x,y,l,.255,.402);
    m.cyl(x,y,l-.401,l+.409,.231,.268,'#efb566',M.glow,6);
    if(!o.snow){
      for(const side of [-1,1]){
        const pc=(i)=>[u-2.911+i*.143,v+side*(2.792-.175*Math.cos(i*.89)),eaves-.616-i*.162];
        for(let i=0;i<9;i++){
          m.stem(pc(i),pc(i+1),.021,.024,'#536441',M.bark,4);
          for(const d of [0,1])briar(m,pc(i),Math.PI*d+side*.498,.24+.129*H(i,side),-.34-.287*H(i,2),.127,g3.hex(i%3===1?'#799051':'#537049'));
          if(i===2||i===4||i===7)florets(m,pc(i),3.16,.176,'#f6d8a9',i);
        }
      }
    }
  }
  // 同一种溪鱼。牌匾和木坯只雕单面，晾在檐下的鱼绕脊线缝成整尾。
  function pondFish(m,P,sz,c,w,whole=false){
    const pt=(x,y,l=0)=>P(x*sz,2.45*y*sz,l*sz);
    const TAU=Math.PI*2,T=new PP.FURN.TM(m,0,0,0,0);
    const belly=whole?'#e6c39d':shade(c,1.21),skin=shade(w,.81);
    // 鼻、鳃、肩、腹、尾柄，四列依次为沿脊的位置、中线、半身高、半身厚。
    const rows=[[-.946,.024,.017,.013],[-.904,.039,.073,.048],[-.784,.037,.151,.096],
      [-.643,.025,.211,.137],[-.482,.016,.248,.155],[-.348,.005,.271,.169],
      [-.14,.013,.278,.174],[.062,.026,.253,.153],[.276,.036,.174,.101],
      [.451,.024,.103,.062],[.579,.006,.066,.041],[.659,-.003,.067,.026]];
    const ys=[-1,-.892,-.632,-.274,.105,.494,.773,.931,1];
    const base=whole?[shade(w,1.13),'#dfb38d',belly,'#ca9b7d',c,'#887269','#5a5c65',w,skin]:
      [w,c,belly,shade(c,1.09),c,shade(c,.96),shade(c,.84),w,skin];
    // 扇面由根向外长，根部埋入腹侧或尾柄，扇缘留有轻微起伏。
    const fan=(root,edge,dye,lip)=>{
      let prev;
      for(let i=0;i<edge.length;i++){
        const a=edge[i],b=root(i/(edge.length-1)),p=pt(...b),q=pt(...a);
        const mid=pt(...a.map((v,j)=>v*.69+b[j]*.31+(j===2?.009*(i%2):0)));
        if(prev){
          const f=i%3===1?shade(dye,.931):dye;
          m.quad(prev[0],p,mid,prev[1],f,M.flat);
          m.quad(prev[1],mid,q,prev[2],i%2?lip:shade(lip,.94),M.flat);
        }
        prev=[p,mid,q];
      }
    };
    fan(t=>[.565+.031*Math.sin(t*3.14),.068-.129*t,0],
      [[.768,.168,.002],[.924,.266,-.014],[.992,.264,-.021],[.952,.181,-.012],
      [.866,.074,.014],[.832,-.006,.027],[.857,-.102,.035],[.943,-.229,.018],
      [.893,-.231,.011],[.757,-.143,.005]],w,whole?'#aa7459':shade(w,1.166));
    fan(t=>[-.292+.434*t,.23-.051*t,0],
      [[-.314,.28,0],[-.168,.384,.01],[-.08,.414,.027],[.043,.366,.016],[.16,.227,.012]],w,skin);
    fan(t=>[.119+.261*t,-.163+.074*t,0],
      [[.15,-.211,0],[.263,-.266,-.032],[.384,-.225,-.023],[.371,-.119,0]],w,shade(w,1.22));
    for(const side of whole?[1,-1]:[1]){
      const grid=rows.map(([x,h,r,d])=>ys.map(t=>pt(x,h+r*t,side*d*Math.sqrt(1-t*t))));
      const colors=rows.map((_,i)=>base.map((v,j)=>{
        if(whole&&i<5&&j>2&&j<7)return [w,'#926850','#a77860','#ab7d60','#9c6a52'][i];
        return shade(v,1+(H(i,j+15)-.5)*.077);
      }));
      // 墙面法线朝外，案面朝上，悬挂时两面相反。附着的纹理采样同一组实三角面。
      const flip=whole?side>0:P(0,0,1)[2]>P(0,0,0)[2];
      const rings=flip?grid.map(r=>r.slice().reverse()):grid;
      PP.FURN.surface({m},rings,flip?colors.map(r=>r.reverse()):colors,M.flat,false);
      function on(x,t,lift=.006){
        let k=0,j=0;
        while(k<rows.length-2&&x>rows[k+1][0])k++;
        while(j<ys.length-2&&t>ys[j+1])j++;
        const u=(x-rows[k][0])/(rows[k+1][0]-rows[k][0]),v=(t-ys[j])/(ys[j+1]-ys[j]);
        const base=grid[k][j],a=grid[k+1][j],b=grid[k][j+1],d=grid[k+1][j+1];
        const uv=flip?Math.max(0,u+v-1):Math.min(u,v);
        const lo=pt(x,0),hi=pt(x,0,side*lift);
        return base.map((s,i)=>s*(1-u-v+uv)+a[i]*(u-uv)+b[i]*(v-uv)+d[i]*uv+hi[i]-lo[i]);
      }
      const crease=(line,col,r)=>PP.FURN.cord(T,line.map(([x,t])=>on(x,t,.003)),sz*r,col,M.flat,4);
      crease([[-.532,.814],[-.416,.52],[-.39,.16],[-.418,-.321],[-.517,-.706]],skin,.01);
      crease([[-.936,-.276],[-.821,-.22],[-.711,-.34]],skin,.009);
      // 短胸鳍顺伏在侧线下，前硬后软。反侧鳍稍微错开。
      const root=on(-.36,.093,-.006),ray=[[-.329,.094],[-.211,.023],[-.085,-.199],
        [-.026,-.407],[-.122,-.549],[-.243,-.523],[-.336,-.246],[-.36,.093]];
      let prev;
      for(let j=0;j<ray.length;j++){
        const [x,y]=ray[j],p=on(x,y,.016+.044*Math.sin(j*.45)+(side<0?.005:0));
        if(prev)m.tri(root,prev,p,j===4?shade(w,1.29):j<4?shade(w,1.07):w,M.flat);
        prev=p;
      }
      // 侧线的断续反光贴着每一排鳞片向后收细。
      for(let i=0;i<8;i++){
        const x=-.231+i*.093,t=.29-.024*i+.04*Math.sin(i*.81);
        const tone=whole?(i%3===0?'#dbc5aa':'#cca98b'):shade(c,1.159);
        m.quad(on(x,t),on(x+.028,t+.092),on(x+.064,t+.046),on(x+.04,t-.019),tone,M.flat);
        if(i<6)m.tri(on(x+.057,.61),on(x+.102,.553),on(x+.036,.463),skin,M.flat);
      }
      const spot=(x,y,z,r,col,n)=>{
        const center=on(x,y,z+.004),q=t=>on(x+r*Math.cos(t*TAU/n),y+4.93*r*Math.sin(t*TAU/n),z);
        for(let i=0;i<n;i++)m.tri(center,q(i),q(i+1),col,M.flat);
      };
      spot(-.708,.234,.008,.057,whole?'#dfba85':belly,10);
      spot(-.712,.228,.016,.039,'#35282a',9);
      spot(-.722,.296,.024,.012,'#fcf2d7',5);
    }
  }
  // 手折的柄、提耳和绳结。在拐角加半径，两个端点不动，仍埋在连接面里。
  function softenBends(path){
    const out=[path[0]];
    for(let i=1;i<path.length-1;i++){
      const a=path[i-1],b=path[i],c=path[i+1];
      out.push(b.map((q,k)=>q*.74+a[k]*.26),b.map((q,k)=>q*.74+c[k]*.26));
    }
    out.push(path.at(-1));
    return out;
  }
  // 同一个转台上捏出的器物。半径以地面格为单位，高度仍用游戏的层高。
  // 让相邻截面共用光照法线。拉坯时留下转痕，粘釉在下腹停住，内外口缘连成一圈。
  function spunProfile(m,xy,profile,seed,mat=M.flat,shape,n=24,covered=false) {
    const strike=mat===M.metal?.127:mat===M.stone?.528:1;
    const colors=[],rings=profile.map(([r,h,color],i)=>{
      const dye=[];colors.push(dye);
      return Array.from({length:n},(_,j)=>{
        const a=2*Math.PI*j/n,clay=H(j,seed+i);
        const w=r*(1+.016*Math.cos(2*a+seed)+.008*Math.sin(3*a+5*h-seed));
        // 靠近转轴时敲击痕迹随半径衰减。固定振幅会让锅底法线扇开，出现风车状高光。
        const press=i?Math.min(1,(r/.173)**2)*strike:0;
        const z=h+press*(.007*Math.cos(a*3+seed)+.003*Math.sin(2*a-h));
        dye.push(shade(color,.964+.034*Math.sin(a*3+seed+h)+.079*clay));
        return xy(...(shape?shape(w,z,a,i):[w*Math.cos(a),w*Math.sin(a),z]));
      });
    });
    // 一块石头凿成的臼和杵沿用整石矿纹，不能套墙面的砖缝。
    const old=m.sway;
    if(mat===M.stone)m.sway=-62;
    PP.FURN.surface({m},rings,colors,mat);
    // 小内圈的收口用扇面，避免零半径的退化三角面。
    const [,h,c]=profile.at(-1),last=rings.at(-1),center=xy(0,0,h);
    if(!covered)for(let i=0;i<n;i++)m.tri(last[i],last[(i+1)%n],center,c,mat);
    m.sway=old;
    return rings;
  }
  function pantryWare(m,x,y,z) {
    const {cord,TM}=PP.FURN;
    const base=(u,v)=>(a,b,d)=>[x+u+a,y+v+b,z+d];
    // 壶向右捏出流口。提耳两头按进肩和颈，手指能从中间穿过。
    const jug=base(.836,-1.455),red='#a5553e',clay='#bd7358';
    const body=spunProfile(m,jug,[
      [.157,0,'#694333'],[.17,.074,'#93533b'],[.166,.131,'#794a3a'],
      [.208,.236,'#b9704e'],[.248,.423,clay],[.265,.638,clay],[.25,.86,red],
      [.202,1.022,'#b2573a'],[.138,1.164,'#cb7853'],[.117,1.263,red],
      [.127,1.443,red],[.147,1.486,clay],[.15,1.531,'#dca885'],
      [.123,1.551,'#e7bf93'],[.1,1.493,'#90513a'],[.09,1.235,'#4c2e2c'],
      [.038,1.221,'#402a28']
    ],2,M.flat,(r,h,a)=>{
      const lip=Math.max(0,Math.sin(a-.29))**11*Math.max(0,(h-1.25)/.3);
      return [r*Math.cos(a)-lip*.025,r*Math.sin(a)+lip*.105,h+lip*.044];
    });
    const ear=new TM(m,x+.836,y-1.455,0,z);
    cord(ear,softenBends([[0,-.081,1.39],[.006,-.196,1.434],[.015,-.285,1.423],[.012,-.34,1.317],
      [.006,-.352,1.153],[.004,-.319,.951],[0,-.237,.781],[0,-.206,.743]]),.034,'#ad5c42',M.flat,8);
    // 贴塑泥条随壶腹起伏，过肩处用指肚抹平。
    for(const j of [8,11,14,17]){
      const line=body.slice(4,10).map((row,i)=>{
        const a=row[j],b=row[j+1],t=.36+.32*Math.sin(i*1.75+j);
        return a.map((v,k)=>v+(b[k]-v)*t);
      });
      const stamp=new TM(m,0,0,0,0);
      cord(stamp,softenBends(line),.0092,'#edbc8b',M.flat,5);
      for(const q of [line[0],line.at(-1)])stamp.ball(...q,.014,.049,'#e9b585',M.flat,3,6);
    }
    // 有盖矮罐。透火的土色露在底脚，淡黄釉积在口沿与盖钮，盖缝压暗。
    const pot=base(.532,-.926);
    spunProfile(m,pot,[
      [.167,0,'#815638'],[.172,.07,'#a2704a'],[.214,.134,'#c19263'],[.24,.278,'#cb9555'],
      [.235,.436,'#dbb978'],[.205,.533,'#e5c989'],[.184,.549,'#875e3d'],
      [.195,.597,'#d19956'],[.177,.634,'#ecc88d'],[.143,.614,'#79533b']
    ],3,M.flat,null,20,true);
    spunProfile(m,pot,[
      [.156,.619,'#684631'],[.175,.656,'#ab6f3a'],[.166,.69,'#d29d61'],[.082,.737,'#edcb88'],
      [.04,.757,'#956139'],[.033,.814,'#ac693c'],[.057,.876,'#cb8942'],[.045,.927,'#f4cb89'],
      [.023,.929,'#deb16e']
    ],5,M.flat,null,16);
    // 小青釉瓶蒙一层旧麻布。布角垂在扎绳以下，几处不同长度，保留一只侧结。
    const jar=base(.69,-.268);
    spunProfile(m,jar,[
      [.135,0,'#534036'],[.147,.053,'#875f42'],[.145,.121,'#915d49'],
      [.176,.169,'#68968a'],[.204,.309,'#739f99'],[.208,.515,'#9bbbb0'],
      [.198,.679,'#a7c5b5'],[.171,.776,'#7da098'],[.131,.817,'#597f7b'],
      [.129,.862,'#688883']
    ],9,M.flat,null,20,true);
    spunProfile(m,jar,[
      [.173,.792,'#b6966d'],[.166,.851,'#dcc397'],[.141,.924,'#bba984'],
      [.156,.981,'#dfcda6'],[.158,1.064,'#e7d9b5'],[.126,1.117,'#fff3d5'],[.03,1.13,'#f4e1c4']
    ],4,M.cloth,(r,h,a,i)=>{
      const q=1+([.12,.076,.013,.043,.023,0,0][i])*Math.sin(a*8+3*h);
      return [q*r*Math.cos(a),q*r*Math.sin(a),h+(i===0?.076:i===1?.034:0)*Math.sin(4*a+1)];
    });
    const knot=new TM(m,x+.69,y-.268,0,z);
    cord(knot,Array.from({length:19},(_,j)=>{
      const a=j*Math.PI/9;
      return [-.143*Math.cos(a),.143*Math.sin(a),.921+.015*Math.sin(a-.8)];
    }),.014,'#86513d',M.cloth);
    for(const s of [-1,1]){
      cord(knot,softenBends([[-.146,.002,.916],[-.179,.027*s,.965],[-.173,.108*s,.999+.084*s],
        [-.184,.134*s,.931+.073*s],[-.206,.09*s,.876+.055*s],[-.165,-.006,.922]]),.009,'#ac7147',M.cloth);
      cord(knot,softenBends([[-.158,0,.916],[-.19,.015*s,.942],[-.205,.029*s,.83],
        [-.196,.072*s,.746],[-.202,.078*s,.591+.072*s],[-.212,.066*s,.545+.085*s]]),.009,'#a96d41',M.cloth);
    }
    knot.ball(-.173,.001,.925,.025,.059,'#c58d57',M.cloth,4,8);
  }
  function workMortar(m,x,y,z){
    // 臼的上唇留有厚度，两侧一道窄耳。杵的接触点在臼底，向后倾斜贴住内唇。
    const put=(a,b,h)=>[x+a,y+b,z+h];
    spunProfile(m,put,[
      [.206,0,'#5f5147'],[.209,.072,'#887668'],[.199,.126,'#625749'],
      [.249,.185,'#958476'],[.309,.329,'#aca090'],[.347,.519,'#c6b9a3'],
      [.362,.667,'#bdb19a'],[.352,.743,'#d1c5af'],[.317,.77,'#f4e9cc'],
      [.287,.73,'#c4baa6'],[.262,.539,'#7c7267'],[.221,.402,'#74665a'],
      [.146,.304,'#56493c'],[.054,.266,'#4c4035']
    ],1,M.stone,(r,h,a,i)=>{
      const f=r+([.029,.07,.076,.049][i-4]||0)*Math.sin(a)**32;
      return [f*Math.cos(a),r*Math.sin(a)+Math.sin(a)*(f-r),h];
    },28);
    const tilt=.704,c=Math.cos(tilt),s=Math.sin(tilt),twist=.54,C=Math.cos(twist),S=Math.sin(twist);
    const pestle=(a,b,t)=>{
      const h=t/2.45,v=h*s+a*c;
      return put(.025+v*C-S*b,-.021+v*S+C*b,.265+2.45*(h*c-a*s));
    };
    spunProfile(m,pestle,[
      [.017,.014,'#473d36'],[.084,.099,'#736555'],[.116,.267,'#92836b'],
      [.105,.453,'#b9ac93'],[.076,.628,'#c5baa1'],[.081,1.202,'#c2b7a0'],
      [.094,1.299,'#ae9f8a'],[.105,1.393,'#b6aa91'],[.088,1.453,'#d4c7ad'],
      [.045,1.501,'#e9dec1'],[.016,1.512,'#e1d2b7']
    ],6,M.stone,null,16);
  }
  function forgePull(m,x,y,z,i){
    // 垫片收在屉面以内。两个短销穿过一只锻弯的铁提手，外圈磨出了偏暖的浅边。
    const t=new PP.FURN.TM(m,0,0,0,0);
    const hinge=(u,v,h)=>[x-h,y+u,z+v*2.45];
    for(const side of [-1,1]){
      const face=(u,v,h)=>hinge(u+.139*side,-v,h);
      spunProfile(m,face,[
        [.057,-.004,'#472f2b'],[.057,.009,'#594438'],[.048,.015,'#846856'],
        [.023,.018,'#514035'],[.021,.072,'#665549'],[.031,.078,'#9c7c5e'],[.012,.088,'#aa8968']
      ],i+side,M.metal,null,9);
    }
    const ir=[[-.14,0,.064],[-.133,-.029,.083],[-.103,-.045,.108],[-.066,-.047,.115],
      [.063,-.048,.116],[.103,-.044,.11],[.133,-.026,.084],[.14,.003,.064]];
    PP.FURN.cord(t,ir.map(q=>hinge(...q)),.018,'#564941',M.metal,7);
    PP.FURN.cord(t,ir.slice(2,-2).map(q=>hinge(...q)),.021,'#8e735c',M.metal,7);
  }
  // 板面有真实的倒角与端面。用同一段横纹坐标贯穿一整块板，
  // 屉面与台沿不能受立墙的竖向木纹和接缝影响。
  function joinerBench(m,x,v,z,wood){
    const trim=(pts,k,c)=>{
      const start=m.w.length;
      m.quad(...pts,c,M.plank);
      milledRim(m,start,k,true,false);
    };
    function board(i,a,b,lo,hi,face){
      const k=i+(face?21:9),base=face?(i===2?'#637f76':'#986444'):['#b07b53','#ad784f','#9c6948','#a8734e'][i];
      const ya=v+lo,yb=v+hi;
      const profile=(wear=0)=>face?[
        [x+.119,z-.71],[x+.057,z-.71],[x+.042,z-.667],[x+.042,z-.325],
        [x+.056,z-.283],[x+.119,z-.283]
      ]:[
        [a,z-.245],[a,z-.054-wear],[a+.015+wear*.44,z-.021],
        [b-.011,z-.021],[b,z-.046],[b,z-.245]
      ];
      const p=(s,j)=>[s.p[j][0],s.y,s.p[j][1]];
      function run(s,e){
        const first=m.w.length;
        for(let j=1;j<=3;j++){
          const col=j===2?base:shade(base,face?(j===1?.68:1.16):j===1?1.114:.926);
          m.quad(p(e,j),p(s,j),p(s,j+1),p(e,j+1),col,M.plank);
        }
        milledRow(m,first,k,true);
        for(const j of [0,4,5]){
          const n=(j+1)%6;
          trim([p(s,j),p(s,n),p(e,n),p(e,j)],k,face?shade(base,.69):wood);
        }
      }
      // 不按等间距刻刀痕。只有常握的前棱在磨臼、木胚与抽屉上方有缺口。
      const edge=[[ya,.002],[yb,.004]];
      if(!face&&i===0){
        for(const [y,h,w] of [[-1.284,.039,.074],[-.354,.027,.094],[.507,.044,.157],[1.182,.062,.096],[1.276,.03,.06]]){
          edge.splice(-1,0,[v+y-w*.63,.003],[v+y,h],[v+y+w*.36,.007]);
        }
      }
      const cuts=edge.map(([y,h])=>({y,p:profile(h)}));
      for(let j=1;j<cuts.length;j++)run(cuts[j-1],cuts[j]);
      for(const s of [cuts[0],cuts.at(-1)]){
        for(let j=1;j<5;j++){
          const u=p(s,j),q=p(s,j+1);
          m.tri(p(s,0),s===cuts[0]?u:q,s===cuts[0]?q:u,shade(base,.752),M.flat);
        }
      }
    }
    for(let i=0;i<3;i++){
      const off=1.239-i*1.24;
      board(i,0,0,off-.583,off+.583,true);
      forgePull(m,x+.042,v+off,z-.478,i);
    }
    for(let i=0;i<4;i++){
      const a=x+i*.324;
      board(i,a,a+.322,-1.938+H(i,3)*.014,1.935+H(i,6)*.014,false);
    }
    for(const j of [-1,1])for(const i of [0,3]){
      const cx=x+.156+i*.324,cy=v+j*1.75;
      m.cyl(cx,cy,z-.027,z-.017,.027,.024,'#644634',M.flat,7);
      m.cyl(cx,cy,z-.019,z-.013,.019,.017,'#976948',M.flat,7);
    }
  }
  function hangingTools(m,x,v,z){
    const T=new PP.FURN.TM(m,0,0,0,0),{cord}=PP.FURN;
    const bar='#493931',iron='#596068',bright='#a49e8c',rivet='#cd8c63';
    const line=(q,r,c=bar,mat=M.metal,n=6)=>cord(T,q,r,c,mat,n);
    const peg=y=>{
      // 木销穿过挂环。末端稍稍翘起，以防拿取别的器具时把它推落。
      line([[x-.052,y,z+7.719],[x-.138,y,z+7.72],[x-.283,y,z+7.72],[x-.324,y,z+7.761]],.023,'#745240',M.flat,7);
      m.ball(x-.325,y,z+7.761,.03,.073,'#af7850',M.flat,4,7);
      line(Array.from({length:13},(_,k)=>{
        const a=k*Math.PI/6;
        return [x-.231,y+.06*Math.sin(a),z+7.645-.147*Math.cos(a)];
      }),.019,iron);
    };
    for(const i of [0,1]){
      const y=v+(i?-1.124:1.097),r=i?.247:.338,h=z+(i?6.658:6.464),base=x-.129;
      const at=(a,b,d)=>[base-d,y+a,h-2.45*b];
      const tin=i?'#c1b3a5':'#7d685c',edge=i?'#87939f':'#cc8766';
      // 先绕锅底，再跨过卷边折回内壁，锅沿接住一线天光。内膛不使用发光材质。
      spunProfile(m,at,[
        [.023,0,'#3d312b'],[r*.61,.002,'#503c31'],[r*.76,.011,'#6d4839'],
        [r*.89,.055,i?iron:'#95624c'],[r*.96,.105,i?'#72808a':'#b67954'],
        [r,.123,edge],[r,.143,i?bright:'#dda37a'],[r*.954,.151,tin],
        [r*.931,.138,edge],[r*.87,.069,i?'#5e6571':'#956047'],
        [r*.755,.04,i?'#414758':'#b87b58'],[r*.51,.03,i?'#4d515c':'#c18e67'],
        [r*.29,.027,i?'#55565c':'#b07352'],[.021,.027,i?'#585856':'#a86c4d']
      ],i+21,M.metal,null,23);
      m.disc(base+.001,y,h,.024,'u','#49372f',M.metal,12);
      // 锻造连接片与穿透的铆钉都落在锅壁上。末端的环套住实际墙销。
      peg(y);
      const top=h+r*2.45;
      line([[x-.193,y,top-.085],[x-.213,y,top+.067],[x-.237,y,z+7.378],[x-.231,y,z+7.523]],.034,i?'#51443b':'#504239');
      line([[x-.222,y,top+.06],[x-.249,y,z+7.376],[x-.242,y,z+7.435]],.039,i?'#915e41':'#72513c',M.flat,7);
      for(const s of [-1,1]){
        const a=at(.048*s,-r*.836,.047),b=at(.047*s,-r*.836,.084);
        m.stem(a,b,.015,.015,rivet,M.metal,6);
        m.ball(...b,.017,.043,rivet,M.metal,3,6);
      }
      m.ball(...at(0,-r*.936,.136),.016,.04,bright,M.metal,3,6);
    }
    // 铲与刷子的系绳从同一横梁垂下。柄在铲背和刷冠中止，不能出现悬空的截面。
    for(const i of [0,1]){
      const y=v+(i?-.265:.373),a=x-.232;
      peg(y);
      line([[a,y,z+7.51],[a,y,z+7.296]],.019,bar,M.cloth);
      spunProfile(m,(u,b,d)=>[a+u,y+b,z+d],[
        [.038,6.663,bar],[.041,6.739,bar],[.055,6.78,i?'#789089':'#bb8755'],
        [.052,7.17,i?'#51786c':'#9a5a37'],[.058,7.26,i?'#809684':'#b97246'],
        [.032,7.321,bar],[.02,7.349,'#866247']
      ],31+i,M.flat,null,11);
      if(i){
        for(let j=0;j<9;j++){
          const dy=(j-4)*.019,tip=z+6.228+.084*H(j,22);
          const q=(t,k,h)=>[a+t,y+k*dy,h];
          const b=q(-.029*H(j,82),1.53,tip);
          m.stem(q(0,.53,z+6.728),b,.02,.018,j%3===0?'#ab8757':'#cbab72',M.flat,5);
          m.ball(...b,.018,.036,'#ba935b',M.flat,3,5);
        }
        for(let k=0;k<3;k++)m.cyl(a,y,z+6.64+k*.053,z+6.703+k*.053,.063,.061,k===1?'#8c553c':'#c89365',M.cloth,9);
      }else{
        const q=(h,t,off)=>[a-off,y+t,z+h];
        const rows=[[6.728,.027,.013],[6.595,.055,.025],[6.517,.107,.042],
          [6.334,.13,.061],[6.237,.118,.074],[6.214,.089,.079]];
        for(let j=1;j<rows.length;j++){
          const [h,w,off]=rows[j-1],[k,b,d]=rows[j];
          for(const s of [-1,1]){
            m.quad(q(h,0,off+.013),q(h,w*s,off),q(k,b*s,d),q(k,0,d+.013),j===5?bright:s===1?'#68757e':'#858980',M.metal);
            m.quad(q(h,s*w,off),q(k,s*b,d),q(k,s*b,d-.016),q(h,s*w,off-.016),bar,M.metal);
          }
          m.quad(q(h,w,off-.016),q(h,-w,off-.016),q(k,-b,d-.016),q(k,b,d-.016),iron,M.metal);
        }
        for(const s of [-1,1])m.quad(q(6.214,.089*s,.079),q(6.214,0,.092),q(6.214,0,.063),q(6.214,.089*s,.063),bright,M.metal);
      }
    }
  }
  function smokerRack(m,u,v,z){
    const y=v+1.73,top=z+7.01,iron='#735042';
    // 晾架的两端自檩木垂下，熏鱼和谷穗只在南墙边，不悬在过道中。
    for(const x of [u-1.96,u+.167]){
      beam(m,[x,v+2.2,z+9.73],[x,y,top-.083],.047,.053,iron);
      m.cyl(x,y,top-.181,top+.088,.076,.076,HOME.copper,M.metal,6);
    }
    beam(m,[u-2.121,y,top],[u+.35,y,top],.052,.088,HOME.wood);
    const P=(a,b,c)=>[u+a,y+b,c];
    for(let i=0;i<5;i++){
      const x=-1.898+.485*i;
      if(i===2||i===3){driedHerb(m,P,x,.008,top,i);continue;}
      // 麻绳从梁上绕到尾柄，尾鳍留在绳圈上方。鱼头受重力向下，
      // 主脊只在两侧稍微错开，同一排的反光随身偏转。
      const length=.332+H(35,i)*.055,angle=i===0?-.31:i===1?.21:-.14;
      const ca=Math.cos(angle),sa=Math.sin(angle),bias=i===1?-.156:.115;
      const mid=top-1.211-.299*H(i,37);
      const fish=(a,b,d)=>{
        const t=a/length;
        const across=b/2.45+bias*length*(.615-t)*(.683+.58*t);
        const side=d+length*.058*(.615-t)*(.39+t);
        return P(x+ca*across-sa*side,sa*across+ca*side,mid+a*2.45);
      };
      pondFish(m,fish,length,i===1?'#b47e67':'#b38973',i===4?'#554e55':'#51505a',true);
      const loop=(t,r=.0)=>fish(length*(.589+.009*Math.sin(t)),2.45*length*(.009+(.067+r)*Math.cos(t)),
        length*(.041+r)*Math.sin(t));
      const cord=(pts,r)=>PP.FURN.cord(new PP.FURN.TM(m,0,0,0,0),pts,r,'#c49a69',M.cloth,5);
      const knot=loop(-1.39);
      cord(Array.from({length:11},(_,j)=>loop(-1.39+j*.62831853)),.008);
      const hitch=P(x+.013,-.031,top-.022);
      cord([knot,fish(.872*length,.045,-.041),hitch],.009);
      cord([P(x,.021,top-.047),P(x,.039,top+.04),P(x-.006,-.038,top+.068),hitch,
        P(x+.033,-.04,top-.124)],.009);
      cord([knot,fish(.59*length,.063,-.022),fish(.448*length,.149,-.023)],.007);
    }
    const b=u-1.814;
    m.cyl(b,y,z+.1,z+1.527,.303,.363,iron,M.plank,12,false);
    m.cyl(b,y,z+1.31,z+1.331,.361,.362,'#476979',M.water,12);
    for(const h of [.319,1.427])m.cyl(b,y,z+h-.071,z+h+.055,.312+h*.04,.318+h*.041,'#b58550',M.metal,12,false);
    for(let i=0;i<2;i++){
      const x=u-.638+i*.652,S=(a,b,r,R,c)=>m.cyl(x,y,z+a,z+b,r,R,c,M.cloth,10,false);
      S(.141,.631,.279,.341,'#bda881'); S(.63,1.224,.34,.277,'#dbc39b');
      S(1.224,1.471,.277,.112,'#c7ac81'); S(1.47,1.61,.122,.123,'#804334');
      S(1.604,1.789,.121,.204,'#d6bf93');
      m.cyl(x,y,z+1.731,z+1.741,.181,.181,'#8b6541',M.cloth,9);
      for(let k=0;k<5;k++)m.ball(x+.082*Math.cos(k*1.29),y+.081*Math.sin(k*1.29),z+1.748,.058,.105,'#d2ab5f',M.flat,3,5);
    }
  }
  // 工作台里的搁架。格架自带背板，朝台下看不会透过空档点到墙外。
  // 材料按真的收纳关系摆放，裂口磨旧，常换的横拉档颜色浅一些。
  function workshopShelf(m,front,back,v,z) {
    const P=(a,b,h)=>[front+a,v+b,z+h];
    const timber=(a,b,h,A,B,H,c,top)=>m.box(...P(a,b,h),...P(A,B,H),c,M.plank,top||c);
    const rail=(a,b,h,A,B,H,r,c,mat=M.plank,n=6)=>m.stem(P(a,b,h),P(A,B,H),r,r,c,mat,n);
    const foot='#584239',edge='#b28c68',joint='#483631',tin='#646360';
    const wide=back-front,base=1.75;
    timber(wide-.149,-1.804,1.718,wide-.048,1.803,4.319,foot);
    for(let i=0;i<7;i++){
      const d=-1.783+i*.51;
      timber(wide-.177,d,1.73,wide-.141,d+.499,4.304,shade('#725340',.87+.19*H(i,113)));
    }
    timber(.157,-1.695,1.72,.226,1.672,1.865,'#886243',edge);
    for(const d of [-.558,.638])timber(.193,d,1.756,wide-.151,d+.061,4.325,'#80563d');
    // 工匠收着劈好的薄板，横断面有树心、木钉和两三道退色的粉笔线。
    for(let i=0;i<5;i++){
      const x=.245+H(i,31)*.105,y=-1.553+(i===2?-.027:1)*.035,h=base+i*.237,dh=.235;
      const c=['#9e6d46','#785038','#b18460','#725347','#8f6240'][i];
      timber(x,y,h,wide-.201,y+.793-.077*H(i,43),h+dh,c,shade(c,1.12));
      for(let j=0;j<2;j++){
        const o=y+.12+j*.379+.091*H(i,j);
        rail(x-.002,o,h+.092,x-.003,o+.122,h+.139,.008,shade(c,j?1.23:.74),M.flat,4);
      }
    }
    // 废木料做成的提匣。两片铁箍压住转角，凹进去的把手能看见后面的刨子。
    const amber='#926045', t=.302, plane='#b5865e', bottom=base+.099;
    timber(t,-.416,base,1.082,.53,bottom,foot);
    for(const s of [-.428,.494]){
      timber(t,s,base,1.076,s+.052,base+1.207,amber,edge);
      timber(t+.27,s,base+1.18,t+.521,s+.052,base+1.633,amber);
    }
    rail(t+.396,-.493,base+1.546,t+.396,.609,base+1.546,.056,plane,M.plank,10);
    for(const x of [t,1.011]){
      timber(x,-.403,base,x+.044,.525,base+.716,amber);
      for(const [a,b] of [[-.41,-.158],[.27,.55]])timber(x,a,base+.706,x+.044,b,base+1.096,amber);
      timber(x,-.419,base+.983,x+.044,.545,base+1.241,shade(amber,1.18),edge);
    }
    for(const d of [-.412,.461]){
      timber(t-.021,d,base+.067,t+.004,d+.08,base+1.204,tin);
      for(const h of [.22,1.081])m.disc(...P(t-.028,d+.037,base+h),.021,'u','#ab9177',M.metal,7);
    }
    timber(.413,-.223,bottom,.612,.387,bottom+1.254,plane);
    rail(.499,-.141,base+1.18,.403,-.183,base+1.866,.054,'#73523c');
    rail(.495,.16,base+1.24,.378,.295,base+1.746,.061,tin,M.metal);
    // 木料的两层都以水平格计半径。锯口沿用树皮的同一圈顶点，切口里的年轮偏心。
    for(const d of [.743,1.572])timber(.181,d,base,.956,d+.051,base+.392,foot);
    const k=2.83/1.155;
    const logs=[[1,.196,.198,.256],[1.384,.183,.185,.366],[1.212,.4924,.176,.314]];
    for(const [i,[d,h,r,x]] of logs.entries()){
      const bark=['#624539','#776050','#554138'][i],cut=['#c58e60','#d1a170','#b88557'][i];
      const point=(j,f,depth)=>{
        const a=j*Math.PI/6,s=f*(1+.031*(1-f)*Math.cos(3*a-.93*i));
        const u=s*Math.cos(a)+.149*(1-f)*Math.cos(i*2.3),w=s*Math.sin(a)+.126*(1-f)*Math.sin(i*2.3);
        return P(depth,d+r*u,base+k*(h+r*w));
      };
      const core=point(0,0,x+.004),back=point(0,0,1.08);
      for(let j=0;j<12;j++){
        const j1=(j+1)%12,A=point(j,1,x),B=point(j1,1,x),C=point(j1,1,1.08),D=point(j,1,1.08);
        const lit=.904+.127*Math.sin((j+.5)*Math.PI/6),c=shade(bark,lit+.08*H(i,j));
        m.tri(A,B,C,c,M.bark);m.tri(A,C,D,c,M.bark);m.tri(back,D,C,bark,M.plank);
        let a=A,b=B,gap=null;
        const growth=.529+.135*H(i,34),hub=.215+.117*H(77,i);
        const split=[1,-1,7][i];
        for(const [f,dv,t] of [[.839,-.003,bark],[growth,.001,cut],[growth-.057,.003,'#855537'],
          [hub,.003,cut],[hub-.041,.004,'#966440']]){
          const u=point(j,f,x+dv),v=point(j1,f,x+dv),col=shade(t,lit+.096);
          // 朝外干透的两截各有一条短端裂。裂缝只分开锯口内部的面，不悬挂在木头前方。
          const w=j===split&&f>hub?.221*(f-hub):0;
          const sliver=w?u.map((h,k)=>h+(v[k]-h)*w):null;
          if(sliver||gap){
            m.tri(a,u,sliver||gap,'#49352b',M.flat);
            if(sliver&&gap)m.tri(a,sliver,gap,'#543830',M.flat);
          }
          m.tri(gap||a,sliver||u,v,col,M.flat);m.tri(gap||a,v,b,col,M.flat);
          a=u;b=v;gap=sliver;
        }
        m.tri(core,b,a,shade(cut,.917),M.flat);
      }
    }
  }

  function workshop(m, o) {
    if (!CITY) return;
    const {u,v}=WORKSHOP,z0=CITY.GT,W='#8e6248',W2='#633f30',W3='#b48252',iron='#6f7074';
    m.box(u-2.7,v-2.5,z0-.3,u+2.7,v+2.5,z0+.132,'#887567',M.stone);
    for(let i=0;i<7;i++)for(let j=0;j<6;j++){
      const x=u-2.7+i*5.4/7,y=v-2.5+j*5/6;
      m.quad([x,y,z0+.144],[x+5.4/7-.017,y,z0+.144],[x+5.4/7-.017,y+.816,z0+.144],[x,y+.816,z0+.144],
          shade('#b6a284',.896+H(i,j)*.137),M.flat);
    }
    smokeRoof(m,u,v,z0,o);
    const x=u+2.294;
    // 从后墙梁上悬一盏小工作灯，光源与灯芯取同一个坐标，保留从门口看向器皿的视线。
    const [lx,ly,lz]=lampOverBench;
    beam(m,[x,ly,z0+9.816],[lx-.159,ly,z0+9.816],.058,.093,W2);
    beam(m,[x-.163,ly,z0+9.237],[lx+.921,ly,z0+9.806],.046,.06,W2);
    m.stem([lx,ly,lz+.454],[lx,ly,z0+9.846],.014,.016,HOME.oxide,M.metal,5);
    lantern(m,lx,ly,lz,.182,.255);
    m.cyl(lx,ly,lz-.251,lz+.259,.176,.182,'#f4cb87',M.glow,8);
    for(let i=0;i<10;i++){
      const a=v-2.2+i*.44;
      m.box(x,a,z0+.15,x+.134,a+.43,z0+9.61,shade('#906549',.853+H(i,73)*.251),M.plank);
    }
    // 后墙内面嵌淡石灰泥，横撑和铜钩承担悬挂的锅柄、刨刀、干花。
    m.box(x-.068,v-2.201,z0+5.01,x+.002,v+2.2,z0+9.723,'#cbb393',M.plaster);
    for(const h of [5.119,7.764,9.291])beam(m,[x-.081,v-2.19,z0+h],[x-.081,v+2.18,z0+h],.063,.094,W2);
    for(const s of [-1,1]){
      beam(m,[x+.145,v+s*2.157,z0+5.231],[x+.145,v,z0+9.273],.047,.151,W2);
      m.box(x-.133,v+s*.537-.064,z0+5.038,x-.066,v+s*.537+.064,z0+9.569,W2,M.plank);
      for(const j of [-1,1])beam(m,[x+.16,v+s*(1.642+j*.281),z0+8.97],[x+.16,v+s*1.642,z0+8.711],.034,.046,W3);
      const P=(a,b,c)=>[x-.144-a,b,c];driedHerb(m,P,.028,v+s*1.791,z0+7.761,s===1?2:3);
    }
    m.pk(PK.workshop);
    const bx0=u+.91,bx1=u+2.215,bz=z0+5.023;
    for(const a of [bx0+.135,bx1-.119])for(const j of [-1,1]){
      const b=v+j*1.76;
      m.cyl(a,b,z0+.121,bz-.188,.097,.139,W2,M.plank,7);
      m.cyl(a,b,z0+.231,z0+.553,.142,.129,'#76533e',M.metal,7);
      m.cyl(a,b,bz-.763,bz-.171,.125,.172,W3,M.plank,7);
    }
    m.box(bx0+.097,v-1.854,z0+1.6,bx1-.03,v+1.854,z0+1.75,W2,M.plank);
    workshopShelf(m,bx0,bx1,v,z0);
    m.box(bx0+.094,v-1.865,bz-.735,bx1-.062,v+1.865,bz-.231,W,M.plank);
    joinerBench(m,bx0,v,bz,W2);
    // 食材罐、石杵和一只还没刻完的小鱼，各由工作台统一拾取。
    pantryWare(m,bx0,v,bz-.021);
    workMortar(m,bx0+.576,v+.476,bz-.021);
    m.box(bx0+.118,v+1.038,bz-.024,bx1-.111,v+1.788,bz+.043,'#81573e',M.plank);
    pondFish(m,(a,b,d)=>[bx0+.651+a,v+1.484+b*.408,bz+.04+d*1.427],.473,'#d69c62','#924732');
    beam(m,[bx0+.231,v+1.174,bz+.079],[bx0+.587,v+1.223,bz+.078],.054,.033,W2);
    beam(m,[bx0+.582,v+1.223,bz+.066],[bx0+.878,v+1.271,bz+.066],.043,.013,'#c6c0af',M.metal);
    hangingTools(m,x,v,z0);
    // 工坊北墙挂一只浅工具匣，工具可点选，给工作台前留出转身空间。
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
    smokerRack(m,u,v,z0);
  }
  // 山风驿。桥石接到钟楼屋檐，地球仪有遮雨廊，签筒在花架下。
  // 桥接东翼两幢房子之间的巷，桥心能直接看见古树回廊。
  const GATE_A=CITY?.EAST_LANE??(-30.375*D2R), GD=[Math.cos(GATE_A),Math.sin(GATE_A)];
  const GATEI=(()=>{
    if(!CITY)return null;
    const R0=CITY.rimR(GATE_A),c=[TC[0]+GD[0]*(R0+12),TC[1]+GD[1]*(R0+12)];
    const at=(d,s=0)=>[c[0]+GD[0]*d-GD[1]*s,c[1]+GD[1]*d+GD[0]*s];
    return {R0,c,r:7,z:.45,outward:GATE_A,inward:GATE_A+Math.PI,globe:at(-.04,-2.88),lever:at(-.28,2.64),seats:[-1,1].map(s=>({at:at(-2.13,4.777*s),front:at(-2.13,3.88*s)})),// 斜门的内止口避开格角，门前落脚点与门心沿同一条法线。
      door:at(4.495,.054),front:at(-4.1,.054),yaw:Math.atan2(GD[0],-GD[1])};
  })();
  // 收入灯光网格的常明灯。最后两列为光强与所在楼层，亮度跟随昼夜。
  const fixedLamps=CITY?[
    // 山风驿外的两盏灯在钟面下方。光心离开灯纸半掌，避开自身铁架的遮光。
    ...[-1,1].map(s=>[GATEI.door[0]-GD[0]*.913-GD[1]*1.758*s,GATEI.door[1]-GD[1]*.913+GD[0]*1.758*s,(g3.gateBase?.(GATEI.z)??GATEI.z)+7.29,.829,1]),
    [...lampOverBench,1.174,1],
    [WORKSHOP.u-2.355,WORKSHOP.v-1.355,CITY.GT+8.526,.683,1],
    ...[-1,1].map(s=>[SHRINE.u-1.413,SHRINE.v+.99*s,CITY.GT+4.383,.64,1]),
    ...[1,2,3].flatMap(lv=>[-1,1].map(s=>{
      const a=lv*Math.PI/2;
      return [TC[0]+6.883*Math.cos(a)-s*1.306*Math.sin(a),TC[1]+6.883*Math.sin(a)+s*1.306*Math.cos(a),Z[lv]+5.741,.51,lv];
    })),
    ...[-1,1].map(s=>[...porticoLantern(GATEI,s),.819,1])
  ]:[];
  function porticoLantern(g,s){
    const d=s<0?1.055:.412,t=3.381*s;
    return [g.c[0]+GD[0]*d-GD[1]*t,g.c[1]+GD[1]*d+GD[0]*t,g.z+8.681];
  }
  const poleBronze='#88604a';
  // 旅行地球仪在廊下。底架是和椽木同一批栗木车成的，厚柱收腰，铁圈托住纸面。
  // 拉杆只在承力、分度或手会摸到的地方露出铜。两处使用相同的刨边、油蜡和装配顺序。
  function travellersStand(m,G){
    const [gx,gy]=G.globe,[lx,ly]=G.lever,Z=G.z;
    const pi=Math.PI,rad=pi*2;
    const wood='#774832',rub='#956041',dark='#4b3430',smoke='#533933';
    const iron='#3f4043',slate='#525654',copper='#936346',bronze='#ac8056',ink='#483931';
    const turn=(x,y,profile,n=12,mt=M.flat)=>turnedClay(m,(d,s,h)=>[x+d,y+s,Z+h],profile,n,mt);
    const collar=(x,y,z,h,r,R,color,n=12,mat=M.metal)=>m.cyl(x,y,Z+z,Z+h,r,R,color,mat,n,false);
    const planet=Math.atan2(G.front[1]-gy,G.front[0]-gx),meridian=planet+pi*.5;
    const circle=(x,y,a,r,h)=>[x+r*Math.cos(a),y+r*Math.sin(a),Z+h];
    const dial=(a,r,h)=>circle(gx,gy,a,r,h),p=(s,d,h)=>[lx+GD[0]*s-GD[1]*d,ly+GD[1]*s+GD[0]*d,Z+h];
    m.pk(PK.globe);
    // 四只矮球足分别压在石上，搁板边开小座。立柱避开来客正前方的图钉。
    for(let i=0;i<4;i++){
      const a=planet+pi*(.25+.5*i),[x,y]=dial(a,1.249,0);
      turn(x,y,[[.083,.032,iron],[.109,.115,ink],[.148,.186,wood],[.153,.291,rub],
        [.112,.428,wood],[.089,.502,dark],[.114,.54,dark]],10);
      turn(x,y,[[.105,.737,dark],[.128,.843,wood],[.09,.968,dark],
        [.08,1.071,rub],[.076,1.904,smoke],[.082,2.461,wood],[.079,3.768,wood],
        [.072,4.442,rub],[.076,4.748,dark],[.096,5.058,wood],[.101,5.214,dark]],10,M.plank);
      collar(x,y,.901,.997,.102,.092,copper,10);
      collar(x,y,1.971,2.053,.082,.086,'#806149',10);
      collar(x,y,4.701,4.789,.086,.091,bronze,10);
      collar(x,y,5.068,5.227,.104,.111,iron,10);
      const leg=(s,d,h)=>[x+Math.cos(a)*s-d*Math.sin(a),y+Math.sin(a)*s+d*Math.cos(a),Z+h];
      for(let j=0;j<8;j++){
        const at=(angle,h)=>leg(Math.cos(angle)*.214-.073,Math.sin(angle)*.203,h);
        const b=rad*j/8,c=rad*(j+1)/8;
        const A=at(b,.479),B=at(c,.479),C=at(c,.805),D=at(b,.805);
        m.quad(A,B,C,D,wood,M.plank);
        m.tri(leg(-.073,0,.805),D,C,rub,M.plank);
        m.tri(leg(-.073,0,.479),B,A,dark,M.plank);
      }
      m.stem(leg(.095,0,.622),leg(.148,0,.622),.032,.035,copper,M.metal,7);
      m.ball(...leg(.136,0,.622),.028,.061,bronze,M.metal,4,6);
    }
    turn(gx,gy,[[0,.512,dark],[1.079,.512,dark],[1.17,.564,smoke],[1.184,.638,wood],
      [1.154,.699,rub],[1.151,.765,smoke],[1.094,.785,wood],[0,.785,'#593830']],32,M.plank);
    // 底层旋座在子午圈下方托起轴颈。舍去从球体穿出的装饰横梁。
    turn(gx,gy,[[.526,.773,dark],[.546,.848,wood],[.496,.934,rub],[.398,.955,dark],
      [.36,1.049,wood],[.239,1.057,smoke],[.183,1.136,wood],[.14,1.27,dark],
      [.159,1.398,wood],[.195,1.658,rub],[.177,1.829,wood],[.119,2.046,dark],
      [.11,2.221,wood],[.132,2.299,rub],[.126,2.391,dark],[0,2.391,dark]],18,M.plank);
    collar(gx,gy,2.278,2.371,.147,.146,copper,16);
    // 精简经圈。侧面是烧黑的铁，迎人的窄面磨得更亮，分度嵌在圈面上。
    const rail=(a,r,h)=>[gx+Math.cos(meridian)*Math.cos(a)*r+Math.cos(planet)*h,
      gy+Math.sin(meridian)*Math.cos(a)*r+Math.sin(planet)*h,Z+5.35+2.45*r*Math.sin(a)];
    for(let j=0;j<72;j++){
      const a=j*rad/72,b=(j+1)*rad/72;
      const edge=(r,h,R,H,col)=>m.quad(rail(a,r,h),rail(b,r,h),rail(b,R,H),rail(a,R,H),col,M.metal);
      edge(1.151,.024,1.207,.024,j%12===0?'#99735a':'#79604a');
      edge(1.207,.024,1.207,-.024,'#9d805d');
      edge(1.207,-.024,1.151,-.024,'#614c3e');
      edge(1.151,-.024,1.151,.024,iron);
      // 两端均落在同一根弦上，细分刻线不会横穿空气。
      const mark=(t,r)=>dye(rail(a,r,.0258),rail(b,r,.0258),t);
      const end=j%3===0?1.198:1.182;
      m.quad(mark(.04,1.157),mark(.111,1.157),mark(.111,end),mark(.04,end),ink,M.flat);
    }
    for(const s of [-1,1]){
      const joint=h=>Z+5.35+s*h*2.45;
      const shaft=(lo,hi,r,R,c)=>m.cyl(gx,gy,joint(s===1?lo:hi),joint(s===1?hi:lo),r,R,c,M.metal,10);
      shaft(.985,1.176,.031,.029,iron);
      shaft(1.023,1.069,.046,.043,bronze);
      shaft(1.126,1.222,.053,.049,slate);
    }
    m.ball(gx,gy,Z+8.36,.072,.103,copper,M.metal,5,7);
    // 水平木圈嵌一条印有风向的旧纸，磨亮的是外沿。木圈下方封底，低头回望也能见到木纹。
    for(let j=0;j<64;j++){
      const a=meridian+j*rad/64,b=meridian+(j+1)*rad/64;
      const side=(r,h,R,H,col,mt=M.plank)=>{
        m.quad(dial(a,r,h),dial(b,r,h),dial(b,R,H),dial(a,R,H),col,mt);
      };
      side(1.139,5.195,1.284,5.195,smoke);
      side(1.284,5.195,1.315,5.242,dark);
      side(1.315,5.242,1.317,5.369,j%8>4?'#694131':wood);
      side(1.317,5.369,1.302,5.407,rub);
      side(1.302,5.407,1.267,5.409,dark);
      side(1.267,5.409,1.159,5.409,shade('#c5ad84',.958+.064*H(j,93)),M.flat);
      side(1.159,5.409,1.139,5.398,wood);
      side(1.139,5.398,1.139,5.195,'#56332c');
      const k=(f,r)=>dye(dial(a,r,5.411),dial(b,r,5.411),f);
      const length=j%4===0?1.181:j%2===0?1.213:1.236;
      m.quad(k(.291,1.262),k(.385,1.262),k(.385,length),k(.291,length),ink,M.flat);
      if(j%8===4)m.tri(k(.451,1.17),k(.707,1.17),k(.594,1.242),'#a4533c',M.flat);
    }
    m.pk(PK.lever);
    // 抽签杆。实木腹板向上收，铸铁掌座夹着转轴。浅浮雕的罗盘只在站到杆边时读得到。
    turn(lx,ly,[[.758,.011,iron],[.861,.121,iron],[.88,.223,slate],[.821,.312,dark],
      [.767,.347,smoke],[.717,.575,rub],[.731,.634,dark],[.64,.759,wood],
      [.596,1.947,'#694031'],[.603,2.508,wood],[.669,2.647,rub],[.667,2.77,dark],
      [.72,2.842,wood],[.735,2.997,smoke],[.778,3.071,rub],[.788,3.23,wood],
      [.746,3.295,dark],[.628,3.312,iron],[0,3.312,'#4d5250']],28,M.plank);
    for(const [h,H,r,R,c] of [[.066,.178,.869,.889,iron],[.401,.468,.761,.747,'#754a33'],
      [.652,.733,.72,.678,iron],[2.731,2.819,.692,.72,slate],[3.087,3.143,.792,.795,copper]])
      collar(lx,ly,h,H,r,R,c,28);
    for(let i=0;i<12;i++){
      const a=i*rad/12+G.outward;
      const q=(r,h)=>circle(lx,ly,a,r,h);
      m.stem(q(.626,.78),q(.596,2.491),.028,.022,i%2?smoke:dark,M.plank,6);
      m.ball(...q(.696,2.783),.037,.087,'#866046',M.metal,4,6);
    }
    const wind=(a,r,h)=>circle(lx,ly,a+G.outward,r,h);
    for(let j=0;j<32;j++){
      const a=j*rad/32,b=(j+1)*rad/32,r=j%8===0?.611:j%4?.572:.592;
      m.quad(wind(a,.641,3.328),wind(b,.641,3.328),wind(b,.517,3.332),wind(a,.517,3.332),'#8a7359',M.metal);
      m.quad(wind(a-.018,r,3.334),wind(a+.018,r,3.334),wind(a+.018,.529,3.334),wind(a-.018,.529,3.334),ink,M.flat);
      if(j%4===0){
        const end=wind(a,j%8?.386:.493,3.324),mid=wind(a,.113,3.324),k=j===16;
        m.tri(mid,wind(a+.435,.178,3.324),end,k?'#ac4639':'#ae956a',M.flat);
        m.tri(mid,end,wind(a-.435,.178,3.324),k?'#cf7950':'#83765f',M.flat);
      }
    }
    // 两片架子的外侧有两个轴端，手柄根部和轮轴在同一中心，不留镂空的管口。
    const pivot=(q,r)=>p(0,q,3.685+r);
    m.stem(pivot(-.411,0),pivot(.411,0),.089,.089,iron,M.metal,12);
    for(const sign of [-1,1]){
      const pos=(r,d,h)=>p(r,d*sign,h);
      const edge=[[-.25,3.287],[-.219,3.381],[-.119,3.633],[-.101,3.819],
        [-.064,3.891],[.051,3.904],[.099,3.834],[.135,3.601],[.209,3.378],[.236,3.287]];
      for(let i=0;i<edge.length;i++){
        const A=edge[i],B=edge[(i+1)%edge.length];
        const pt=([x,h],d)=>pos(x,d,h);
        m.quad(pt(A,.218),pt(A,.34),pt(B,.34),pt(B,.218),i%3?slate:iron,M.metal);
        for(const d of [.218,.34])m.tri(pos(0,d,3.557),pt(A,d),pt(B,d),d>.3?iron:'#374749',M.metal);
      }
      m.stem(pivot(.314*sign,0),pivot(.384*sign,0),.138,.125,copper,M.metal,10);
      m.ball(...pivot(.397*sign,0),.086,.171,slate,M.flat,5,7);
      m.stem(pos(0,.435,3.613),pos(0,.454,3.75),.019,.017,dark,M.flat,5);
    }
    m.pk(0);
  }
  // 面桥两柱落到长椅外端，给斜穿到座位的人和仪器让路。柱脚、斜撑、藤根与草石避让共用放样。
  const porchPost=end=>end<0?[-4.023,3.857]:[2.29,2.686];
  function starPortico(m,G,snow){
    const [cx,cy]=G.c,Z=G.z,TAU=Math.PI*2;
    const at=(d,s,h)=>[cx+GD[0]*d-GD[1]*s,cy+GD[1]*d+GD[0]*s,Z+h];
    const cinch=(x,y,z,h,r,R,c,mat=M.metal,n=18)=>m.cyl(x,y,Z+z,Z+h,r,R,c,mat,n);
    // 廊下铺石不做同心图案。灰缝转折顺着脚下通往门，两翼留几处让草从缝里钻出来。
    const timber='#694434',heart='#533733',lightWood='#936346',walnut='#815039',iron='#4a4140',moss='#637452';
    cinch(cx,cy,-.041,.058,5.244,5.219,snow?'#c2ced4':'#8d846f',M.flat,56);
    const path=(d,s,h)=>at(d,s+.16*Math.sin(d*.87)*Math.exp(-s*s*.08),h);
    const pavers=['#c8b49a','#d2bea2','#beac94','#c3b39b','#cebea7','#c4afa0','#c7b9a3'];
    for(let j=0;j<13;j++){
      const a=-5.14+j*.79,b=a+.781;
      const w=Math.sqrt(5.215**2-Math.max(a*a,b*b));
      const n=Math.max(2,Math.round(w*1.71+H(j,41)));
      let lo=-w;
      for(let k=0;k<n;k++){
        const hi=k===n-1?w:(-1+2*(k+1)/n)*w+(H(k+33,j)-.5)*.46;
        const t=k+47*j,edge=Math.abs(lo+hi)*.5,wear=H(t,64),z=.081+.035*wear,slope=.014+H(t,2)*.045;
        const co=pavers[Math.floor(H(t,43)*7)];
        const vec=[[a+.011,lo+.018+H(t,55)*.15],[a+.008,hi-.105],[a+.075,hi-.018],[b-.095,hi-.009],
          [b-.007,hi-.108],[b-.013,lo+.086],[b-.102,lo+.021],[a+.105,lo+.014]];
        const pl=(i,h,inset=0)=>{
          const [x,y]=vec[i];
          return path(x+(a+b-2*x)*inset,y+(lo+hi-2*y)*inset,h);
        };
        for(let i=0;i<8;i++){
          const l=(i+1)%8;
          const A=pl(i,z,.013),B=pl(l,z,.013);
          const mid=path((a+b)*.5,(lo+hi)*.5,z);
          if(snow&&edge>3.892)m.tri(B,A,mid,'#d7e1e8',M.rock);
          else{
            const tint=shade(co,.964-.038*wear),damp=.237+Math.min(.417,edge*.061);
            walkedStone(m,mid,B,A,co,tint,tint,.075+.027*edge,damp,damp*(.614+.364*wear));
          }
          m.quad(A,pl(i,.056),pl(l,.056),B,i===0||i>=6?'#beb19b':'#958a77',M.flat);
        }
        if(wear>.751){
          const q=(d,e)=>path(a+d,(hi+lo)*.5+e,z+.003);
          m.tri(q(.021,0),q(.314,slope),q(.018,.023),'#96816f',M.flat);
          m.tri(q(.314,slope),q(.444,.236),q(.307,slope+.011),'#ac9980',M.flat);
        }
        // 矮的酢浆草钻在石缝里。给拉杆脚、地球仪四足和廊柱让位，最外一片叶也不穿木。
        if(edge>1.59&&wear>.437&&!snow){
          const gap=lo+.167+.34*H(t,104);
          const root=path(b+.004,gap,.047);
          const clear=([x,y],r)=>Math.hypot(root[0]-x,root[1]-y)>r+.259;
          const free=clear(G.lever,.893)&&clear(G.globe,1.459)&&
            [-1,1].every(e=>{
              const [a,b]=porchPost(e);
              return [-1,1].every(side=>clear(at(a,side*b,0),.556));
            });
          if(free){
            const a=t*2.399+GATE_A;
            const n=2+(t%3);
            for(let i=0;i<n;i++){
              const k=a+i*2.357,reach=.058+.067*H(t+4,i),size=.062+.041*H(i,t-5);
              const tip=[root[0]+Math.cos(k)*reach,root[1]+Math.sin(k)*reach,Z+.173+H(t-i,j)*.183];
              m.stem(root,tip,.013,.008,i%2?'#7e884b':moss,M.leaf,3);
              // 三个倒心形小叶共用叶托，切口带浅色脊。
              for(let l=0;l<3;l++){
                const dir=k+l*2.0944;
                const point=(x,y,h)=>[tip[0]+size*(Math.cos(dir)*x-Math.sin(dir)*y),
                  tip[1]+size*(Math.sin(dir)*x+Math.cos(dir)*y),tip[2]+size*h];
                const colour=[moss,'#758446','#889850','#62784c'][(l+i+t)%4];
                const fold=point(.48,0,.353);
                for(const sign of [-1,1]){
                  const rim=[tip,point(.508,.423*sign,.38),point(.861,.412*sign,.511),point(1,.182*sign,.447),point(.798,0,.406)];
                  for(let k=0;k<4;k++)m.tri(fold,rim[k],rim[k+1],shade(colour,.907+sign*.086+.071*k),M.leaf);
                }
              }
            }
            if(wear>.861){
              const tip=[root[0]+.064,root[1]-.031,Z+.556];
              m.stem(root,tip,.012,.008,moss,M.leaf,4);florets(m,tip,GATE_A,.063,'#efe4bc',j);
            }
          }
        }
        lo=hi;
      }
    }
    const beam=(a,b,w,h,c,mat=M.plank)=>{
      const dx=b[0]-a[0],dy=b[1]-a[1],l=Math.hypot(dx,dy);
      const q=([x,y,z],p,r)=>at(x+p*(l?dy/l:1)*w,y-p*(l?dx/l:0)*w+(l?0:r*h),z+(l?r*h:0));
      for(const f of [-1,1]){
        m.quad(q(a,f,-1),q(a,f,1),q(b,f,1),q(b,f,-1),c,mat);
        m.quad(q(a,-1,f),q(a,1,f),q(b,1,f),q(b,-1,f),c,mat);
      }
      for(const p of [a,b])m.quad(q(p,-1,-1),q(p,1,-1),q(p,1,1),q(p,-1,1),c,mat);
    };
    const beamUp=(d,s,z,h,w,b,c,mat)=>beam([d,s,z],[d,s,h],w,b,c,mat);
    // 西边给地图遮雨，东边只架葡萄棚。桥面来的旅人始终能看到钟和前方的路。
    for(const side of [-1,1]){
      const shed=side===-1;
      const p=(d,s,h)=>at(d,s*side,h);
      const l=(d,s,h)=>[d,side*s,h],roofH=shed?11.805:10.632;
      for(const end of [-1,1]){
        const [d,rise]=porchPost(end),S=side*rise;
        if(end<0)beamUp(d,S,-.426,.116,.454,.443,snow?'#acb8b9':'#766e62',M.rock);
        for(const [a,b,w,c] of [[.014,.43,.398,'#a3907d'],[.426,1.536,.301,'#bfaa8c'],[1.53,1.827,.353,'#907763'],[1.826,1.979,.307,'#c1ad8c']])
          beamUp(d,S,a,b,w,w,c,M.rock);
        beamUp(d,S,1.948,roofH+.381,.199,.216,timber);
        beamUp(d,S,2.094,2.346,.215,.232,iron,M.metal);
        beamUp(d,S,roofH-.816,roofH-.413,.231,.241,heart);
        for(const e of [-1,1]){
          beamUp(d+e*.159,S-side*.216,2.38,roofH-.823,.013,.009,lightWood);
          if(end>0)beam(l(d,rise,roofH-2.968),l(d,rise+.922*e,roofH-.133),.094,.244,walnut);
          for(const h of [2.207,roofH-.638])m.ball(...p(d+e*.119,rise-.247,h),.04,.088,'#98745c',M.metal,3,6);
        }
        if(end<0){
          // 从长椅外的同一柱肩分出两条承重斜撑，一条入檐梁、一条入横枋。
          const cross=-2.673;
          beam(l(d,rise,roofH-2.533),l(cross-.027,2.681,roofH-.166),.108,.235,walnut);
          beam(l(d,rise,roofH-2.114),l(cross+.039,3.859,roofH-.131),.12,.24,heart);
          beam(l(cross,1.449,roofH-.118),l(cross,4.208,roofH-.118),.117,.219,timber);
          beamUp(d,S,roofH+.364,roofH+.496,.212,.226,timber);
        }else{
          beam(l(d,rise,roofH-2.369),l(d-end*1.162,2.681,roofH+.062),.131,.247,walnut);
          beam(l(d,1.449,roofH-.118),l(d,4.208,roofH-.118),.117,.219,timber);
        }
      }
      for(const y of [1.757,2.681,3.873])beam(l(y===3.873?porchPost(-1)[0]-.272:-2.852,y,roofH+.266),l(3.125,y,roofH+.266),.105,.21,y===2.681?walnut:heart);
      for(let i=0;i<10;i++){
        const d=-2.643+i*.619;
        beam(l(d,1.412,roofH+.568),l(d,4.24,roofH+.568),.056,.131,i%3?walnut:timber);
      }
      if(shed){
        // 旧瓦层叠在木椽上。靠门一端是最高的一角，桥头一侧露出压瓦条。
        const pt=(d,s,h=0)=>p(d,s,roofH+.716+(s-1.429)*.662+.083*d+h);
        for(let j=0;j<7;j++){
          const y=1.397+j*.413,Y=y+.463;
          for(let i=0;i<=15;i++){
            const x=Math.max(-2.981,-2.981+(i-(j%2)*.53)*.397),X=Math.min(3.204,-2.981+(i+1-(j%2)*.53)*.397);
            if(X<=x)continue;
            const t=H(j+41,i),c=snow?'#d6e1e9':['#59626a','#676768','#564e51','#656067'][Math.floor(t*4)];
            const q=y-.03*t;
            m.quad(pt(x,q,.143),pt(X-.009,q,.143),pt(X-.009,Y),pt(x,Y),c,snow?M.snow:M.flat);
            m.quad(pt(x,q,.143),pt(X-.009,q,.143),pt(X-.009,q,.013),pt(x,q,.013),snow?'#b7c4d4':'#443f43',M.flat);
          }
        }
        for(let j=0;j<11;j++){
          const x=-2.976+j*.561;
          m.quad(pt(x,1.407,-.094),pt(x+.559,1.407,-.094),pt(x+.559,4.323,-.094),pt(x,4.323,-.094),j%2?heart:timber,M.plank);
          if(j%2===1)beam(l(x,1.439,roofH+.53+.083*x),l(x,4.296,roofH+2.416+.083*x),.062,.151,walnut);
        }
        for(const y of [1.41,4.288])beam(l(-3.115,y,roofH+.283+.656*(y-1.41)),l(3.228,y,roofH+.824+.656*(y-1.41)),.08,.232,timber);
        for(const d of [-2.997,3.129])beam(l(d,1.309,roofH+.593+.083*d),l(d,4.414,roofH+2.598+.083*d),.079,.216,walnut);
        for(const d of [-2.673,porchPost(1)[0]]){
          // 两处坡顶标高不同。柱头斜切，四角一同压入瓦底的内衬。
          const corners=[[-.1,-.105],[.1,-.105],[.1,.105],[-.1,.105]];
          const top=corners.map(([x,y])=>pt(d+x,3.871+y,-.081));
          const foot=corners.map(([x,y])=>p(d+x,3.871+y,roofH+.445));
          for(let i=0;i<4;i++){
            const j=(i+1)%4;
            m.quad(foot[i],foot[j],top[j],top[i],timber,M.plank);
          }
        }
      }else{
        // 只在枝条经过的两三格里结花，保留透过格间的天空与落到路书上的斑影。
        for(let j=0;j<4;j++){
          const y=2.467+j*.427;
          const q=k=>p(-2.639+k*.307,y+.097*Math.sin(k+j),roofH+.794+.104*Math.cos(k*.974+j));
          for(let k=0;k<18;k++){
            m.stem(q(k),q(k+1),.043,.036,timber,M.bark,5);
            if(snow){
              if(k%7<3)m.stem(q(k).map((v,i)=>v+(i===2?.141:0)),q(k+1).map((v,i)=>v+(i===2?.151:0)),.083,.062,'#e0e8ea',M.snow,6);
              continue;
            }
            const r=H(j,k);
            if(j===1&&k>7&&k<12||r<.186)continue;
            for(let a=0;a<4;a++)briar(m,q(k),a*1.573+r,.183+.293*r,(a%2?-1:1)*.313,.164,g3.hex(['#728457','#9f9f59','#556c44','#657c53'][a]));
            if(r>.641&&j!==1){
              const [x,y,z]=q(k);let cur=[x,y,z];
              for(let f=1;f<=7;f++){
                const next=[x+.079*Math.sin(f*.767+k),y-.015*f,z-.257*f*(.599+r)];
                m.stem(cur,next,.02,.012,moss,M.leaf,4);
                const w=(1-f/9)*.121;
                for(let a=0;a<4;a++){
                  const t=f*.947+a*1.571,pt=i=>[next[0]+w*Math.cos(t+i),next[1]+w*Math.sin(t+i),next[2]-.273*w];
                  m.tri(cur,pt(0),pt(1.574),a%2?'#b3a4c5':'#d4c1cb',M.flat);
                }
                cur=next;
              }
            }
          }
        }
      }
      // 一盏暖灯挂在担梁下。灯芯、玻璃和投光位置取同一个挂点。
      const hz=8.681;
      const [x,y]=porticoLantern(G,side),post=(x-cx)*GD[0]+(y-cy)*GD[1];
      beam(l(post,2.681,roofH+.386),l(post,3.869,roofH+.386),.116,.083,walnut);
      cinch(x,y,hz+.932,roofH+.386,.019,.023,iron,M.metal,6);
      cinch(x,y,hz+.537,hz+.952,.243,.093,iron,M.metal,8);
      cinch(x,y,hz-.518,hz+.529,.183,.21,'#f1ca86',M.glow,8);
      cinch(x,y,hz-.674,hz-.508,.093,.237,iron,M.metal,8);
      for(let i=0;i<4;i++){
        const a=TAU*i/4;
        m.stem([x+.195*Math.cos(a),y+.195*Math.sin(a),Z+hz-.52],[x+.211*Math.cos(a),y+.211*Math.sin(a),Z+hz+.54],.018,.019,iron,M.metal,5);
      }
    }
    travellersStand(m,G);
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
  // 桥侧的两把旧长椅。板条沿腿弯和背脊转折，铁脚朝外生出短卷枝，磨亮处只留在手掌下。
  function gardenSeat(m,local,side){
    const dark='#503631',timber='#865239',elm='#9c6344',bare='#b7875d',metal='#414747',rub='#68564a';
    const seat=(x,y,z)=>local(x-2.13,y,z);
    const tau=2*Math.PI,K=2.45;
    m.pk(PK.rest+(side>0?1:0));
    // 端头和侧棱都倒圆。最宽的两条板是落座面，沿用原坐高。
    function plank(y,z,w,depth,angle,len,color,bow=0){
      const A=Math.cos(angle),B=Math.sin(angle),edge=Math.min(.029,w*.28,depth*.5);
      const cut=[[-w+edge,-depth],[w-edge,-depth],[w,-depth+edge],[w,depth-edge],[w-edge,depth],
        [-w+edge,depth],[-w,depth-edge],[-w,-depth+edge]];
      const ring=(x,f)=>{
        const drop=bow*(1-(x/len)**2);
        return cut.map(([a,b])=>seat(x,y+f*(a*A-b*B),z+drop+K*f*(a*B+b*A)));
      };
      const sections=[[-len,.788],[-len+.031,1],[-len+.121,1]];
      if(bow)sections.push([-.57,1],[0,1],[.57,1]);
      sections.push([len-.121,1],[len-.031,1],[len,.788]);
      let prior;
      for(const [i,[x,f]] of sections.entries()){
        const row=ring(x,f),end=i===0||i===sections.length-1;
        for(let j=0;j<8;j++){
          const k=(j+1)%8;
          if(end)m.tri(row[j],row[k],seat(x,y,z),dark,M.plank);
          if(!prior)continue;
          const bevel=i===1||i===sections.length-1;
          const hue=j===0?dark:(j===3||j===5)&&i!==1?bare:j===6?timber:color;
          m.quad(prior[j],prior[k],row[k],row[j],shade(hue,bevel?.874:1),M.plank);
        }
        prior=row;
      }
    }
    plank(4.495,1.179,.105,.038,.096,1.174,'#966245');
    plank(4.719,1.186,.108,.04,0,1.188,'#9c6646');
    plank(4.95,1.186,.108,.04,0,1.184,'#8c583f');
    plank(5.17,1.197,.094,.035,.116,1.167,'#85513d');
    const boards=[[5.245,1.677,.091,.036],[5.279,2.173,.089,.039],[5.32,2.669,.091,.041],[5.365,3.165,.107,.044]];
    for(const [i,[y,z,r,b]] of boards.entries())plank(y,z,r,b,1.429,1.16,i%2?timber:elm,i===3?.073:.024);
    // 在扶手垂直面内扫出铸件，接头共享截面，肘下的卷叶与撑杆连成整体。
    const sweep=(x,profile,d=7,mat=M.metal)=>{
      let prev;
      for(const [i,[y,z,r,shade=metal]] of profile.entries()){
        const a=profile[Math.max(0,i-1)],b=profile[Math.min(profile.length-1,i+1)];
        const du=b[0]-a[0],dz=(b[1]-a[1])/K,hypot=Math.hypot(du,dz)||1;
        const points=Array.from({length:d},(_,k)=>{
          const v=tau*k/d,u=Math.cos(v),s=Math.sin(v),B=-dz*s/hypot,C=du*s/hypot;
          return {p:seat(x+u*r,y+B*r,z+C*K*r),n:[u*GD[0]-side*B*GD[1],u*GD[1]+side*B*GD[0],C],c:shade};
        });
        const tri=(a,b,c)=>m.triN(a.p,b.p,c.p,a.n,b.n,c.n,a.c,b.c,c.c,mat);
        for(let j=0;j<d;j++){
          const k=(j+1)%d;
          if(prev){tri(prev[j],points[j],points[k]);tri(prev[j],points[k],prev[k]);}
          if(!i||i===profile.length-1)m.tri(points[j].p,points[k].p,seat(x,y,z),rub,mat);
        }
        prev=points;
      }
    };
    for(const dir of [-1,1]){
      const x=dir*1.008;
      sweep(x,[[4.418,-.04,.082],[4.411,.17,.094],[4.457,.337,.057],[4.58,.763,.051],[4.582,1.079,.079]]);
      sweep(x,[[5.299,-.043,.076],[5.313,.171,.087],[5.26,.37,.059],[5.153,.803,.053],[5.195,1.14,.078],
        [5.278,1.579,.057],[5.312,2.066,.046],[5.352,2.612,.048],[5.399,3.237,.063]]);
      sweep(x,[[4.444,1.028,.069],[4.82,.964,.081],[5.268,1.028,.066]]);
      sweep(x,[[4.586,1.244,.047],[4.649,1.473,.047],[4.623,1.665,.05],[4.56,1.741,.056],
        [4.498,1.783,.049],[4.455,1.887,.051],[4.464,2.018,.057],[4.571,2.026,.045],
        [4.77,2.011,.047],[5.207,2.013,.052],[5.335,2.172,.047]]);
      sweep(x,[[4.635,1.605,.036],[4.739,1.626,.033],[4.828,1.775,.028],
        [4.82,1.882,.026],[4.762,1.924,.021],[4.724,1.88,.014]],5);
      // 旧木扶手中央更浅。卡箍与前厅拉杆同一批黑铁，不沿所有板边贴亮线。
      sweep(x,[[4.461,2.116,.031,'#744931'],[4.477,2.116,.065,timber],[4.511,2.116,.081,timber],
        [4.7,2.121,.083,elm],[4.844,2.136,.089,'#b67851'],[5.106,2.124,.075,elm],
        [5.251,2.116,.071,timber],[5.329,2.159,.043,dark]],10,M.plank);
      for(const [y,z,r,b] of boards)m.ball(...seat(x,y-b+.004,z+.018),.027,.063,'#644537',M.metal,4,6);
      for(const [y,z] of [[4.588,.969],[5.166,.981],[4.576,1.754]])
        m.ball(...seat(x+dir*.059,y,z),.037,.084,'#84674c',M.metal,4,6);
    }
    m.pk(0);
  }
  function gateIsle(m, o) {
    const G = GATEI; if (!G) return; const [cx, cy] = G.c, z = G.z, snow = o.snow;
    const rr=t=>G.r*(1+.06*Math.sin(3*t+1)+.04*Math.sin(5*t));
    starCrag(m,G,rr,snow);
    starPortico(m,G,snow);
    // 门：石头拱券是固定的，两扇门板会开（gateDyn）
    const [dx, dy] = G.door, warp = P2().warp; if (warp && PP.DEST) warp(m, [dx, dy, z], G.yaw+Math.PI, 0, 0, () => PP.DEST.doorFrame(m, dx, dy, g3.gateBase(z), PK.gate,'',o));
    // 旅人的小花园：把入口、转盘和门前的通道留出来，树荫与歇脚处放在两侧。
    const gp = (d, s, h) => [cx + GD[0] * d - GD[1] * s, cy + GD[1] * d + GD[0] * s, z + h];
    for (const side of [-1, 1]) {
      const sd=side+979,autumn=o.season==='autumn',spring=o.season==='spring';
      const hues=autumn?['#c27c38','#da9847','#ebc168','#b56133']:side<0?
        ['#548164','#708f54','#93ac66','#b5bd73']:['#406d5d','#669674','#81a777','#a2b77c'];
      const low=autumn?['#8d7843','#b08c4f','#8a7046']:['#547763','#668954','#93ad77'];
      const petals=autumn?['#eab65f','#db8740','#fbd495']:side<0?
        ['#fbdbca','#f3b7ab','#e89a91']:['#d4c3ed','#aa9cd9','#f1dbed'];
      const local=(d,s,h)=>gp(d,s*side,h);
      const wood=(a,b,r,t)=>m.stem(a,b,r,t,'#795643',M.bark,r>.13?10:6);
      function floret(p,n,sc=1,upright=false){
        const view=GATE_A-side*(Math.PI/2+.514*Math.sin(n*1.26));
        const tilt=upright?1.106+.189*Math.sin(n):-.133+.373*Math.cos(n);
        florets(m,p,view,.122*sc,petals[(n+side+3)%3],n,tilt);
      }
      // 沿风口一侧的柱脚、柱头攀藤。朝外生长，收在外廊，不妨碍对准转盘或门环。
      if(!snow){
        for(const end of [-1,1]){
          const len=end===1?16:11;
          const [d,rise]=porchPost(end);
          const p=i=>{
            const a=Math.sin(i*.41+side*.441),r=end===1?.284:.343;
            return local(d+a*r,rise+r*Math.sqrt(Math.max(0,1-a*a)),end===1?(side<0?12.112:11.102)-i*.276:.241+i*.394);
          };
          for(let i=0;i<len;i++){
            m.stem(p(i),p(i+1),.026,.021,'#58764a',M.leaf,4);
            const turn=GATE_A+Math.PI/2*side+(i%2?1.173:-1.253);
            const leaf=g3.hex(low[(i+sd)%3]),v=p(i);
            if(i%3!==1)briar(m,v,turn,.178+.121*H(sd,i),-.359,.162,leaf);
            else{
              const a=GATE_A+Math.PI-.61*side;
              const head=[v[0]+.106*Math.cos(a),v[1]+.106*Math.sin(a),v[2]+.069];
              m.stem(v,head,.014,.01,'#60723e',M.leaf,4);
              florets(m,head,a,.105,petals[(i+sd+end)%3],i,.328);
            }
          }
        }
      }
      // 冬天叶子落尽，积雪沿枝杈起伏。每条雪脊两端收住，前后颜色不同，露出树皮和越冬的果实。
      function rime(a,b,r,n){
        const dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy);
        if(len<.149||Math.abs(a[2]-b[2])>len*4.27)return;
        const lx=dy/len,ly=-dx/len,steps=len>.808?5:r<.08?2:3;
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
      // 各段共用截面，不再用粗细不同的圆锥在树肘处硬碰。迎光面带浅树皮，背阴侧留深色裂隙。
      const trunkRings=[];
      for(let i=0;i<4;i++){
        const A=trunk[Math.max(0,i-1)],B=trunk[i],C=trunk[i+1],D=trunk[Math.min(4,i+2)];
        for(let k=0;k<=(i===3?4:3);k++){
          const t=k/4,s=t*t;
          const x=B.map((b,j)=>b+.5*t*((C[j]-A[j])+t*(2*A[j]-5*b+4*C[j]-D[j])+s*(3*b+D[j]-A[j]-3*C[j])));
          const r=bark[i]*(1-t)+bark[i+1]*t;
          trunkRings.push(Array.from({length:10},(_,j)=>{
            const a=j*.628319+.028*(i*4+k),c=Math.cos(a),b=Math.sin(a),d=r*(1+.12*Math.sin(a*4.01+.2*i));
            return {p:[x[0]+d*c,x[1]+d*b,x[2]],n:point3(c,b,r*.386),t:j%3===1?'#674c39':'#896345'};
          }));
        }
      }
      const shell=(a,b,c)=>m.triN(a.p,b.p,c.p,a.n,b.n,c.n,a.t,b.t,c.t,M.bark);
      for(let i=1;i<trunkRings.length;i++){
        const A=trunkRings[i-1],B=trunkRings[i];
        for(let j=0;j<10;j++){
          const k=(j+1)%10;
          shell(A[j],A[k],B[k]);shell(A[j],B[k],B[j]);
        }
      }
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
          bough(m,q,r*.99,r*(.968+.454*H(j+31,sd)),leafy,sd+71*j,{portico:true,blossom:bloom});
          if(bloom){
            const mid=local(d-.387*r,s-.396*r,h+dz+.451*r);
            for(const a of [-.237,.053,.297]){
              const v=[mid[0]+a,mid[1]+a*.452,mid[2]+a*.214];
              m.stem(q,v,.023,.011,'#78583d',M.bark,4);
              florets(m,v,GATE_A+Math.PI-.57*side,.165,petals[j%3],j+a);
            }
          }
          for(let k=0;k<4;k++){
            const a=k*1.66+j+sd;
            const tip=local(d+Math.sin(a)*r*.772,s+Math.cos(a)*r*.7,h+dz-.163);
            wood(q,tip,.044,.022);
            if(!autumn&&(k+j)%3===0){
              const sway=m.sway;m.sway=.265;
              let prev=tip;
              for(let n=1;n<=4;n++){
                const t=local(d+Math.sin(a)*r*.772+Math.sin(a+n)*.092,s+Math.cos(a)*r*.7+n*.016,h+dz-.163-.177*n);
                m.stem(prev,t,.019-.002*n,.017-.002*n,low[0],M.leaf,4);
                briar(m,t,GATE_A+.92*side-1.75*(n%2),.295-n*.047,-.043,.136,g3.hex(low[n%3]));
                if(n>1)floret(t,n+sd,1.169-n*.091);
                prev=t;
              }
              m.sway=sway;
            }
          }
        }
      }
      gardenSeat(m,local,side);
      // 风口两端的矮树篱、石楠和报春花。桥头留空，沿岛缘的花随风错落起伏。
      for(let i=0;i<26;i++){
        const a=i<18?.406+.754*i/17:2.285+.473*(i-18)/7;
        const rad=5.584+H(i+14,sd)*.572,d=Math.cos(a)*rad,s=Math.sin(a)*rad;
        const p=local(d,s,.041);
        const [peg,bay]=porchPost(-1);
        if(Math.hypot(d-peg,s-bay)<.971||Math.hypot(p[0]-cx,p[1]-cy)>rr(Math.atan2(p[1]-cy,p[0]-cx))-.243)continue;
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
        // 岛沿用贴着真实岩面的蕨草，保留前后景叶脊与间隙，不再在每片石头上堆三颗叶球。
        const foot=local(d,s,h*.344),bush=m.sway;
        m.sway=.163;
        for(let j=0;j<19;j++){
          const a=i+2.398*j,normal=point3(Math.cos(a),Math.sin(a),.91);
          const length=.195+.278*H(sd+i,j),rise=h*(.163+1.112*H(j,i+sd));
          brushLeaf(m,foot,a,length,.138,rise,g3.hex(low[j%3]),normal,.723);
        }
        m.sway=bush;
        const sw=m.sway;m.sway=.27;
        for(let k=0;k<3;k++){
          const b=local(d+(k-1)*.178,s-.159+h*.028*k,h*1.672+.218+H(sd+36,i+k)*.412);
          m.stem(p,b,.017,.01,low[1],M.leaf,4);
          const bud=p.map((v,j)=>v+(b[j]-v)*.842);
          briar(m,bud,1.42*k+sd+i,.246,-.31,.123,g3.hex(low[(k+i)%3]));
          floret(b,sd+k+i,i%3===0?1.16:.892,true);
        }
        m.sway=sw;
      }
    }
    // 城市模块与岸线共用同一组桥端坐标。
    CITY.gateBridge(m,o,G);
  }
  // 落果、巢脾与湿土共用真实落点，茎叶根部略入土。亮色只留给小果和花心。
  function fallenFruit(m,f){
    const n=Math.max(1,Math.min(9,f.n||3)),seed=f.id||0;
    for(let j=0;j<n;j++){
      const a=2.39996*j+seed*.001,r=f.r*.769*Math.sqrt((j+.39)/n),c=Math.cos(a),s=Math.sin(a);
      const x=f.u+c*r,y=f.v+s*r,z=f.z,R=.096+.024*H(j,seed);
      const tint=['#cf8c40','#dda747','#c9813d','#e2b35d'][j%4];
      m.blob(x,y,z+R*1.75,R,2.11*R,tint,M.flat,seed+j,5,9);
      const p=[x+.036*c,y+.036*s,z+R*4.361];
      m.stem([x,y,z+R*3.25],p,.018,.009,'#79502e',M.bark,5);
      if(j%3!==1)brushLeaf(m,p,a+.583,.149,.059,-.06,g3.hex('#718046'),[.1,.13,1],.31);
      m.ball(x-c*.049,y-s*.049,z+R*3.271,.031,.038,'#f7cc7d',M.flat,3,5);
    }
  }
  function windflowers(m,f,o){
    const old=m.sway,k=f.id||0,berry=f.sp==='berry';
    const n=Math.max(berry?f.n||1:3,Math.round(4+f.r*(berry?4.21:3.612)));
    const fall=o.season==='autumn',green=g3.hex(fall?'#8c823e':'#61864f');
    m.sway=.18;
    for(let j=0;j<n;j++){
      const a=H(k,18)*6.28+j*2.39996,d=(f.r-.149)*Math.sqrt((j+.427)/n);
      const x=f.u+Math.cos(a)*d,y=f.v+Math.sin(a)*d,z=f.z,p=[x,y,z-.028];
      const tone=dye(green,g3.hex('#cad07b'),H(j,k+6)*.34);
      if(berry){
        for(let h=0;h<3;h++)brushLeaf(m,p,a+2.094*h,.132+.056*H(h,j),.086,.159+H(j,37)*.16,tone,[0,0,1],.384);
        if(f.ripe&&j<(f.n||1)){
          const q=[x+.097*Math.cos(a),y+.097*Math.sin(a),z+.218];
          m.stem(p,q,.014,.008,'#496445',M.leaf,4);
          m.ball(...q,.068,.134,j%2?'#b74338':'#ca5041',M.flat,4,7);
          for(let h=0;h<3;h++)brushLeaf(m,[q[0],q[1],q[2]+.095],a+h*2.094,.077,.026,.024,green,[0,0,1]);
        }else if(o.season==='spring'&&j%3===0){
          const tip=[x+.06,y,z+.372];m.stem(p,tip,.012,.008,'#648151',M.leaf,4);florets(m,tip,a,.071,'#efe7d6',k+j);
        }
        continue;
      }
      const sun=f.sp==='sun',h=(sun?1.73:f.sp==='poppy'?.862:.578)*(.727+.56*H(k,j+65));
      const t=[x+.107*Math.cos(a),y+.107*Math.sin(a),z+h];
      m.stem(p,t,sun?.035:.017,sun?.023:.011,'#648153',M.leaf,4);
      const base=t.map((v,i)=>.491*v+.509*p[i]);
      brushLeaf(m,base,a+.74,sun?.227:.126,sun?.093:.049,sun?.153:.091,tone,[0,0,1]);
      if(f.sp==='dandelion'&&j%3===1){
        m.ball(...t,.084,.178,'#e3dcca',M.flat,4,7);continue;
      }
      const col=sun?'#e9b54f':f.sp==='poppy'?'#c35447':f.sp==='daisy'?'#f4e7d6':'#d9ad49';
      florets(m,t,a,sun?.171:.083,col,k+j);
      if(sun){
        florets(m,t,a+.7,.163,'#d09b32',k+j+2);
        m.ball(t[0]+.035*Math.cos(a),t[1]+.035*Math.sin(a),t[2]+.018,.078,.127,'#704328',M.flat,4,7);
      }
    }
    m.sway=old;
  }
  function ecoFeats(m,o){
    if(!CITY)return;
    for(const f of o.eco?.feat||[]){
      const {k,u,v,z,r}=f;
      if(!Number.isFinite(u+v+z)||!groundClear(u,v,r))continue;
      if(k==='fruit')fallenFruit(m,f);
      if(k==='wild')windflowers(m,f,o);
      if(k==='meteor'){
        m.blob(u,v,z+.062,.286,.276,'#5c4f48',M.rock,7);
        m.blob(u-.058,v-.043,z+.231,.174,.226,'#453e43',M.rock,4);
        for(let j=0;j<4;j++){
          const q=j*1.47,x=Math.cos(q)*.117,y=Math.sin(q)*.117;
          m.stem([u+x*.39,v+y*.39,z+.34],[u+x,v+y,z+.524-.061*j],.043,.013,j%2?'#92b6bb':'#9ac7ce',M.glow,5);
        }
        for(let j=0;j<5;j++)m.blob(u+.294*Math.cos(j),v+.264*Math.sin(j),z,.072,.09,j%2?'#716252':'#71675a',M.rock,j,3,6);
      }
      if(k==='fairy'){
        const n=Math.max(3,Math.min(9,f.n||3)),seed=f.id||0;
        for(let i=0;i<n;i++){
          const a=(i/n)*6.283+.31*H(i,seed),d=r*(.61+.177*H(seed,67+i));
          const x=u+d*Math.cos(a),y=v+d*Math.sin(a),h=.264+.22*H(i+177,seed);
          const tip=[x+.04*Math.cos(a+.8),y+.04*Math.sin(a+.8),z+h];
          m.stem([x,y,z-.039],tip,.063,.036,'#ceb68c',M.bark,6);
          m.ball(...tip,.134,.069,'#e3c79f',M.flat,4,8);
          m.blob(tip[0],tip[1],tip[2]+.066,.152,.156,i%2?'#a86939':'#bf8357',M.flat,i,4,9);
        }
      }
      if(k==='hive'&&f.ripe){
        m.blob(u,v,z+.023,.201,.12,'#967249',M.bark,14,4,8);
        for(let i=0;i<7;i++){
          const x=u+(i?.103:0)*Math.cos(1.047*i),y=v+(i?.103:0)*Math.sin(1.047*i);
          const top=z+.157+.059*H(i,152);
          m.cyl(x,y,z+.033,top,.063,.059,'#c48e49',M.flat,6);
          m.ball(x,y,top,.041,.037,i%2?'#eaac4a':'#efbc61',M.flat,3,6);
        }
      }
    }
  }
  // 藏风的墙角留有去年卷起的叶，石上的地衣循着朝阴的裂纹生长。
  function seedBed(m,o,x,y,k){
    const z=CITY.GT,green=g3.hex(o.season==='autumn'?'#ac8f58':'#88a659');
    for(let j=0;j<5;j++){
      const a=j*2.39+k,s=Math.sin(a),c=Math.cos(a),d=.193*Math.sqrt(j/5);
      const base=[x+c*d,y+s*d,z-.038],tip=[base[0]+.082*c,base[1]+.082*s,z+.186+.363*H(k,j)];
      m.stem(base,tip,.017,.011,'#6f874b',M.leaf,4);
      for(const side of [-1,1])brushLeaf(m,tip,a+1.429*side,.137+.026*side,.05,.143,green,[.076,.083,1],.371);
    }
  }
  function lichenStone(m,o,x,y){
    const z=CITY.GT;
    const old=m.sway;m.sway=0;
    m.blob(x,y,z+.047,.519,.619,'#747365',M.rock,72,6,11);
    m.blob(x+.252,y+.303,z+.063,.227,.269,'#7f796d',M.rock,39,4,8);
    for(let j=0;j<13;j++){
      const a=2.398*j,d=Math.sqrt((j+.7)/13)*.379;
      const u=x-.057+d*Math.cos(a),v=y+.022+d*Math.sin(a);
      const h=z+.022+.576*Math.sqrt(Math.max(.026,1-((u-x)**2+(v-y)**2)/.273));
      m.blob(u,v,h,.064+.082*H(j,69),.121,j%3?'#899151':'#9f9f63',M.moss,43+j,3,6);
    }
    if(o.snow)m.blob(x,y,z+.601,.332,.131,'#e2e8e0',M.snow,17,4,9);
    m.sway=old;
  }
  function leafDrift(m,o,x,y){
    const old=m.sway;m.sway=0;
    const z=CITY.GT,tones=['#856143','#a76e45','#bf8f50','#895939','#887047'].map(g3.hex);
    m.blob(x,y,z-.018,.394,.131,'#795b42',M.soil,24,4,8);
    for(let i=0;i<28;i++){
      const a=2.397*i,d=.431*Math.sqrt(i/28),q=[x+d*Math.cos(a),y+.82*d*Math.sin(a),z+.078-.126*d+.041*H(77,i)];
      const b=a+.87*H(38,i),c=tones[i%5],w=.116+H(i,554)*.114;
      brushLeaf(m,q,b,w,.061,.014+.034*H(54,i),c,[.13,.06,1],.317);
      if(i%5===0)m.stem([q[0]-.033,q[1]-.11,q[2]-.077],q,.011,.009,'#705039',M.bark,4);
    }
    if(o.snow)m.blob(x,y,z+.096,.317,.076,'#d0daca',M.snow,61,4,8);
    m.sway=old;
  }
  function wornTrail(m,o){
    // 一条从岸路斜切进背风草地的小径，肩边断成几处。色带贴着土面，草茎从两旁收住。
    const d=t=>[39.117+1.757*t+.124*Math.sin(t*8),7.111+4.701*t];
    const z=CITY.GT,soil=g3.hex(o.snow?'#ccd0be':'#987252'),edge=g3.hex(o.snow?'#e2e6da':o.season==='autumn'?'#9e8958':'#788353');
    const old=m.sway;m.sway=0;
    let prior=null;
    for(let i=0;i<=29;i++){
      const t=i/29,[x,y]=d(t),r=(.1+.152*Math.sin(t*Math.PI))*(.85+.316*H(i,78));
      if(!groundClear(x,y,r)||Math.hypot(x-traceBeds[1][0],y-traceBeds[1][1])<.49){
        prior=null;continue;
      }
      const p=[-1,0,1].map(j=>[x+j*r,y-j*r*.36,z+(j===0?.033+.011*H(i,74):-.012)]);
      if(prior)for(const j of [0,1]){
        const a=prior[j],b=prior[j+1],c=p[j+1],e=p[j],N=[0,0,1],lo=j?soil:edge,hi=j?edge:soil;
        m.triN(a,b,c,N,N,N,lo,hi,hi,M.soil);
        m.triN(a,c,e,N,N,N,lo,hi,lo,M.soil);
      }
      if(i%3===0){
        const a=p[i%2?0:2];
        m.blob(...a,.042+.039*H(i,58),.058,i%2?'#91816a':'#b29b78',M.rock,51+i,3,6);
      }
      prior=p;
    }
    m.sway=old;
  }
  function shadeFern(m,o,x,y){
    const old=m.sway;m.sway=.123;
    const green=g3.hex(o.season==='autumn'?'#8e8747':'#557448'),sun=g3.hex('#bfc76a');
    for(let i=0;i<7;i++){
      const a=2.39*i+.307,c=Math.cos(a),s=Math.sin(a),R=.42+.391*H(i,173),h=.68+.511*H(i,371);
      const P=t=>[x+c*R*t*(.62+.38*t),y+s*R*t*(.62+.38*t),CITY.GT-.038+h*(2.294*t-1.872*t*t)];
      let last=P(0);
      for(let j=1;j<=9;j++){
        const t=j/9,q=P(t),l=R*(.059+.213*Math.sin(.234+t*2.72));
        m.stem(last,q,.013*(1.16-.7*t),.009*(1.2-.8*t),'#68824e',M.leaf,4);
        if(j>1)for(const sign of [-1,1]){
          const col=dye(green,sun,.079+.304*t+.059*H(i,j+sign));
          brushLeaf(m,q,a+sign*(1.364-.419*t),l,.037,l*(.827-.719*t),col,[.132,.056,1],.333);
        }
        last=q;
      }
    }
    m.sway=old;
  }
  function eaveNest(m,o){
    // 用实际檐下的一跨木梁作挂点。泥杯背面嵌进梁内，碗口、燕尾均留在窗扇上方。
    const r=RM.laundry;
    if(!r?.c||r.noShell||o.cut)return;
    const {step,cells,bays}=wallProfile(r),[x,y,radius]=r.c;
    let pick=-1,best=-2;
    for(let i=0;i<cells.length;i++){
      if(cells[i].door||bays[i])continue;
      const look=Math.cos((i+.5)*step+.46);
      if(look>best){best=look;pick=i;}
    }
    if(pick<0)return;
    const a=(pick+.5)*step,c=Math.cos(a),s=Math.sin(a),h=Z[r.lv]+roomH(r)-.269;
    const R=(radius+.278)*Math.cos(step*.5);
    const p=(u,v,z)=>[x+c*(R+v)-s*u,y+s*(R+v)+c*u,h+z];
    const rim=(i,k)=>{
      const t=Math.PI*i/14,f=.52+.48*k;
      return p(.373*f*Math.cos(t),-.026+(.347+.334*k)*Math.sin(t),-.736+.518*k+.037*Math.sin(i*2.197));
    };
    for(let i=0;i<14;i++){
      const a=rim(i,0),b=rim(i+1,0),c=rim(i+1,1),d=rim(i,1);
      m.tri(a,b,p(0,-.014,-.692),'#745037',M.bark);
      m.quad(a,b,c,d,i%2?'#9a7256':'#916245',M.bark);
      m.tri(c,d,p(0,-.014,-.277),'#5b4536',M.bark);
      m.stem(c,d,.044,.043,i%2?'#b48055':'#835534',M.bark,5);
      if(i%3===1)m.stem(c,rim(i-1,.641),.011,.008,'#be9159',M.leaf,4);
    }
    // 秋末和积雪时只留修补过的空巢。
    if(o.snow||o.season==='winter'||o.season==='autumn')return;
    const ink='#35434a',wing='#495861',chest='#e3cead';
    m.ball(...p(-.064,.402,-.139),.159,.264,wing,M.flat,5,9);
    m.ball(...p(-.041,.486,-.163),.129,.197,chest,M.flat,5,8);
    m.ball(...p(-.026,.51,.053),.112,.163,ink,M.flat,5,8);
    m.ball(...p(-.026,.566,.013),.081,.087,'#a36145',M.flat,4,7);
    for(const sign of [-1,1]){
      m.ball(...p(-.026+.091*sign,.557,.083),.019,.032,'#1e2b31',M.flat,3,6);
      m.tri(p(-.037,.353,-.139),p(-.134,.383,-.112),p(-.272+sign*.057,.249,-.341),ink,M.flat);
      m.tri(p(-.026,.644,.068),p(-.02+.036*sign,.572,.089),p(-.026,.585,.023),'#946241',M.flat);
    }
    const beak=p(-.026,.628,.059);
    m.stem(beak,p(.173,.662,.113),.01,.007,'#caa462',M.leaf,4);
    m.stem(beak,p(-.198,.671,-.031),.01,.007,'#d0a461',M.leaf,4);
  }
  function adds(m,o) {
    const A=new Set(o.eco?.add||[]);
    if(!A.size||!CITY)return;
    const render=(key,i,fn)=>{
      const [x,y,r]=traceBeds[i];
      if(A.has(key)&&groundClear(x,y,r))fn(m,o,x,y,121+i);
    };
    render('shoot',0,seedBed);render('lichen',1,lichenStone);render('drift',2,leafDrift);
    if(A.has('track'))wornTrail(m,o);
    render('fronds',3,shadeFern);
    if(A.has('nestling'))eaveNest(m,o);
  }
  function build(o,m=new Mesh()) {
    const F1 = RM[o.focus || o.cut?.focus];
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
    gardenBounds();
    const cut = o.cut || null;
    if (CITY) CITY.build(m, o, { pkFish: PK.fish });
    else deckAndHull(m, cut, o);
    if (o.cityOnly || PP.CITY_ONLY) return m;
    rimVillage(m, cut, o);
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
    PP.HIGHFRAME?.build(m,o);
    carveDoors(m);
    frontPortal(m,cut,o);
    return m;
  }
  // 门洞一定是通的：完全落在门洞里（离地 0.45 以上、门楣以下）的东西都拿掉——
  // 墙上的木筋、横梁、垂下来的装饰偶尔会画到门洞里，人走不过去，看着也像门被堵死了
  /* 池塘：池岸是圆润、有点不规整的一圈，水从边上的浅色慢慢变到中间的深色；岸上一圈大小不一的石头和青苔，
     角上长芦苇和香蒲，水面漂着带缺口的睡莲叶和小花；西边一个伸进水里的小木栈台，站在上面能钓鱼 */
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
    // 清门洞会移走地表顶点。球面分层保存的是清理前的半开区间，必须和
    // 颜色、法线一起重排，否则门前的缺口会平移到遗物底座和树根处。
    // 只记录少量边界。用旧坐标命中边界时记下当前写头，不分配逐面索引。
    const layers=Object.values(m.globeLayers||{}).flat();
    const stops=[...new Set(layers.flatMap(([lo,hi])=>[lo,hi]).filter(x=>x>0))].sort((a,b)=>b-a);
    const offsets=new Map();
    // 只在门洞剔面前后搬运保留下来的连续段。写头始终不超过源段起点，
    // copyWithin 的重叠语义保证连着几面门楣时也不会读到被覆盖的值。
    let dst=0,stop=stops.pop(),run=0;
    function flush(end){
      const len=end-run;
      if(len>0&&dst!==run){
        for(const channel of [P,m.n,m.c])channel.copyWithin(dst*9,run*9,end*9);
        for(const channel of [W,m.m])channel.copyWithin(dst*3,run*3,end*3);
      }
      dst+=len;
      run=end+1;
    }
    const high=Z[3]+DOOR_H;
    for(let t=0;t<n;t++){
      if(t*3===stop){
        offsets.set(stop,(dst+t-run)*3);
        stop=stops.pop();
      }
      const i=t*9;
      // 避开远低于门槛的整座岩腹。两端都留有比浮点误差大的余量。
      if(P[i+2]<.4&&P[i+5]<.4&&P[i+8]<.4||P[i+2]>high&&P[i+5]>high&&P[i+8]>high)continue;
      if(doorPoint(P[i],P[i+1],P[i+2],0)&&doorPoint(P[i+3],P[i+4],P[i+5],0)&&doorPoint(P[i+6],P[i+7],P[i+8],0)){
        flush(t);continue;
      }
      const cx=(P[i]+P[i+3]+P[i+6])/3,cy=(P[i+1]+P[i+4]+P[i+7])/3,cz=(P[i+2]+P[i+5]+P[i+8])/3;
      const leaf=W[t*3]>0||W[t*3+1]>0||W[t*3+2]>0;
      if(doorPoint(cx,cy,cz,leaf?2:1)) {
        const short=(a,b)=>Math.hypot(P[i+a]-P[i+b],P[i+a+1]-P[i+b+1],P[i+a+2]-P[i+b+2])<3;
        if(leaf||short(3,0)&&short(6,0)&&short(6,3))flush(t);
      }
    }
    flush(n);
    offsets.set(W.length,dst*3);
    for(const part of layers){
      for(let k=0;k<2;k++)if(part[k]>0)part[k]=offsets.get(part[k]);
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
      if (r.c) {
        const info={ i, id: r.id, nm: r.nm, a: [r.c[0], r.c[1], 1, 0], b: [-r.c[2], 0, z0, z1],lampZ:lampSource(r) };
        if(r.id==='library'){
          // 灯罩朝扶手椅的一面。用和灯座相同的房间变换，投光范围收在圆墙内。
          const [x,y]=lampByChair,point=[x+.251,y-.296],h=z0+4.202;
          const radius=Math.min(.088,r.c[2]-Math.hypot(...point)-1.27);
          if(radius>0)info.reading={a:[...lp(r.id,...point),1,0],b:[-radius,0,h-2.24,h+.341],height:h};
        }
        return info;
      }
      const fr = r.rot ? r : null, [u0, v0, u1, v1] = r.r, c = toW(fr, (u0 + u1) / 2, (v0 + v1) / 2), th = r.rot || 0;
      return { i, id: r.id, nm: r.nm, a: [c[0], c[1], Math.cos(th), Math.sin(th)], b: [(u1 - u0) / 2, (v1 - v0) / 2, z0, z1],lampZ:lampSource(r) }; });
    return LBOX;
  }
  // 开关装在这间房第一个门的旁边（墙的里面那一面，离地 4 格，伸手就够得着）
  let SWS = null;
  function switches() {
    if (SWS) return SWS;
    SWS = ROOMS.map((r, i) => { const z = Z[r.lv];
      if(r.c){
        const [cu,cv,rad]=r.c,n=RSEG(r);
        for(let k=0;k<n;k++){
          if(!ringGap(r,k)||ringGap(r,(k+n-1)%n))continue;
          // 三处洞口的前缘分别压着门厅梁、床柱和阁楼护板。沿同一洞口走到另一侧的实墙。
          const after=r.id==='hall'||r.id==='attic'||r.id==='bedroom';
          let j=k;
          if(after)while(j<k+n&&ringGap(r,j%n))j++;
          // 门套占去边跨 .28；避开母柱、床头和灶台，拨钮离开门洞，整块木座都看得见。
          const step=2*Math.PI/n;
          const span=r.id==='bedroom'||r.id==='hall'?1.51:r.id==='kitchen'?-1.63:
            r.id==='workshop'?-.572:r.id==='living'?-.89:after?.632:-.631;
          // 花房的支承落在实有的 15 号肋条和石槛，不能钉在玻璃上。
          const a=r.id==='green'?Math.atan2(40.4-cv,24-cu)+14.76*2*Math.PI/40:(j+span)*step;
          const rr=rad-WT/2-.1;
          return {i,fr:null,u:cu+Math.cos(a)*rr,v:cv+Math.sin(a)*rr,z,round:true};
        }
        return null;
      }
      const fr = r.rot ? r : null, [u0, v0, u1, v1] = r.r;
      for (const [ax, at, a0, a1, nu, nv] of [['v', v0, u0, u1, 0, -1], ['v', v1, u0, u1, 0, 1], ['u', u0, v0, v1, -1, 0], ['u', u1, v0, v1, 1, 0]]) {
        const sg = ax === 'v' ? nv : nu, doors = sideHoles(r.lv, ax, at, a0, a1, fr); if (!doors.length) continue; const hh = doors[0];
        const gap = r.hut ? 0.62 : 0.75, edge = r.hut ? 0.15 : 0.7; let sAt = hh[1] + gap; if (sAt > a1 - edge) sAt = hh[0] - gap; if (sAt < a0 + edge) continue; // 小隔间窄：开关贴着门框
        // 小屋建在圆塔外。按内墙与塔楼木肋交会的位置落座，拨杆不贴着帘边、窗台或门梃。
        let reveal=0;
        if(r.hut){
          // 距洞口、木衬伸入室内的距离。短衬用在没有母墙包边的两间窗室。
          const [edge,embed]=({
            hut0:[-.724,.29],hut1:[.62,.266],hut2:[.504,.056],hut3:[.495,.056],
            hut4:[.627,.285],hut5:[.62,.264],hut6:[.533,.28],hut7:[-.683,.218],
            hut8:[.62,.239],hut9:[.62,.239],hut10:[.635,.236],hut11:[.62,.251]
          })[r.id];
          reveal=embed;
          sAt=(edge<0?hh[0]:hh[1])+edge;
        }
        return { i, fr, ax, at: at - sg * (WT / 2+reveal), sg, s: sAt, z, reveal }; }
      return null; });
    return SWS;
  }
  function drawLights(m, o) {
    if(m.capturePet&&g3.detail&&!o.cut){
      // 发光颜色与朝向只取决于开关是否拨过中点。仍由原有的灯光时钟控制室内亮度。
      const litKey=ROOMS.map((_,i)=>o.lights?.[i]>.5?1:0).join('');
      g3.detail(m,'house-lamps',q=>drawLights(q,o),null,litKey);
      return;
    }
    const L = o.lights || [], cut = o.cut; switches().forEach((w, i) => { const r = ROOMS[i];
      if (!w || !showLv(cut, r.lv) || cut?.focus && cut.focus!==r.id) return;
      if(i===nightLamp.room)bedsideLamp(m,(L[i]||0)>.5);
      if(w.round ? !attached(cut,r,w.u-r.c[0],w.v-r.c[1]) :
          !attached(cut,r,w.ax==='u'?w.sg:0,w.ax==='v'?w.sg:0))return;
      const on = (L[i] || 0) > 0.5;
      inFrame(m, w.fr, () => { m.pk(SW_PK + i);
        // 旧木底座托着一块磨暗的铁面和铜叶拨片。指腹常碰到的一侧，露出窄亮边。
        let p;
        if(w.round){
          const a=Math.atan2(w.v-r.c[1],w.u-r.c[0]),c=Math.cos(a),s=Math.sin(a);
          p=(x,h,d)=>[w.u-s*x-c*d,w.v+c*x-s*d,w.z+h];
        }else p=(x,h,d)=>w.ax==='v'?[w.s+x,w.at-w.sg*d,w.z+h]:[w.at-w.sg*d,w.s+x,w.z+h];
        // 横向单位约是竖向的 2.45 倍。所有圆件在同一块面板的小坐标系里车削。
        const front=w.round?.051:.067,back=w.round?-.121:-.118,mid=4.36;
        if(r.id==='green'){
          // 石勒上起一根短木挺，夹在 15 号门肋上。隔开玻璃和拨钮的背座，转到室外也有收口。
          m.pk(0);
          const rib=(u,v,h,k,col,b=.304,d=.07)=>{
            const A=p(u,h,-b),B=p(v,h,-b),C=p(v,h,-d),D=p(u,h,-d);
            const E=p(u,k,-b),F=p(v,k,-b),G=p(v,k,-d),H=p(u,k,-d);
            m.quad(A,B,F,E,col,M.plank);m.quad(B,C,G,F,shade(col,.82),M.plank);
            m.quad(C,D,H,G,col,M.plank);m.quad(D,A,E,H,shade(col,.89),M.plank);
            m.quad(E,F,G,H,shade(col,1.24));m.quad(A,B,C,D,shade(col,.57));
          };
          rib(-.09,.134,1.31,7.87,'#755337',.227,.088);
          for(const y of [1.44,3.46,5.044,7.29])rib(-.109,.222,y,y+.161,'#51463d',y>6?.229:.298,.061);
          m.pk(SW_PK+i);
        }
        // 旧橡木、陶釉和氧化的铰座。拨杆绕同一销轴仰俯，只有指腹磨过的地方发亮。
        function turn(pivot,profiles,n){
          let ring;
          for(const [radius,d,col,mat=M.metal] of profiles){
            const row=radius?Array.from({length:n},(_,j)=>{
              const a=(j+.5)*Math.PI*2/n;
              return pivot(radius*Math.cos(a),radius*Math.sin(a),d);
            }):null;
            if(ring){
              const tip=!row&&pivot(0,0,d);
              for(let j=0;j<n;j++){
                const k=(j+1)%n;
                if(row)m.quad(ring[j],ring[k],row[k],row[j],col,mat);
                else m.tri(ring[j],ring[k],tip,col,mat);
              }
            }
            ring=row;
          }
        }
        const trim=r.hut?.742:1,at=(u,v,d)=>p(u*trim,mid+v*2.45*trim,d);
        // 树脂封住木座背面的铆脚。窗外和单间剖面从背面看也有真实收边。
        turn(at,[[.189,back],[0,back,'#4a3529',M.plank]],12);
        turn(at,[[.189,back],[.189,front-.021,'#5b4031',M.plank],[.173,front,'#946443',M.plank],
          [.139,front,'#80533b',M.plank],[.134,front+.014,'#443833'],[.112,front+.024,'#c6ad8b',M.flat],
          [.104,front+.045,'#efe1bf',M.flat],[.087,front+.048,'#cfba95',M.flat],
          [.078,front+.068,'#68533f'],[.042,front+.091,'#91755a'],[0,front+.079,'#352e2a']],12);
        for(const sign of [-1,1]){
          const u=sign*.157;
          turn((x,y,d)=>at(u+x,y,front+d),[[.011,-.001],[0,.007,'#403730']],5);
        }
        const sense=on?1:-1,c=.767,s=.642*sense;
        const along=(x,y,d)=>at(x,y*c+s*d,front+.075+d*c-y*s);
        turn(along,[[.019,0],[.017,.059,'#584638'],[.029,.066,'#b18f69'],[.036,.102,'#d6bf98',M.flat],
          [.032,.118,'#efddbc',M.flat],[0,.125,on?'#fff0ca':'#cab28a',on?M.glow:M.flat]],7);
        m.pk(0); });
      // 灯泡 / 蜡烛火苗：开着才发光
      if (cut?.lv===r.lv) return; const k = L[i] || 0;
      if (hasPendant(r)) inFrame(m, r.rot ? r : null, () => { const [u0, v0, u1, v1] = r.r; m.ball((u0 + u1) / 2, (v0 + v1) / 2, lampLo(r) + 0.2, 0.26, 0.32, k > 0.5 ? '#fff3c4' : '#d8d2c0', k > 0.5 ? M.glow : 0, 4, 8); });
      homeLamp(m,r,k>.5);
    });
  }
  // 野鸭按同一条弯水路前后跟随。雏鸭有独立间距，转动按行进方向，腹部压入实际水位。
  const broodMemory=new WeakMap();
  function pondBrood(ducks,o,t){
    const {eye,bob}=o,wet=eye&&eye[2]>CITY.WL-1.9&&eye[2]<CITY.WL+3.15;
    const p=broodMemory.get(ducks),dt=p&&p.t<=t&&t-p.t<.59?t-p.t:0;
    const swimmer=wet&&[eye[0],eye[1],.571],float=bob&&[bob.u,bob.v,.212];
    const dx=dt&&wet&&p.player?(eye[0]-p.player[0])/dt:0,dy=dt&&wet&&p.player?(eye[1]-p.player[1])/dt:0;
    const lead=Math.min(.237,1.171/(Math.hypot(dx,dy)||1)),list=[];
    const theta=t*.143+.173*Math.sin(t*.147)+1.714;
    const family=[0,1.221,2.086,2.693,3.301];
    const avoid=(q,x,y,min,k=1)=>{
      const a=q.u-x,b=q.v-y,d2=a*a+b*b;
      if(d2>=min*min)return false;
      const d=Math.sqrt(d2);
      if(d<.00001){q.u+=min*Math.cos(q.turn);q.v+=min*Math.sin(q.turn);}
      else{const w=k*(min-d)/d;q.u+=w*a;q.v+=w*b;}
      return true;
    };
    for(let i=0;i<Math.min(5,ducks.n||2);i++){
      const a=theta-family[i]+.024*Math.sin(t*.617+i*1.81),c=Math.cos(a),s=Math.sin(a);
      const u=25.163+2.087*c+.082*Math.sin(2*a),v=4.214+1.284*s+.053*Math.sin(3*a);
      const len=i===0?1.074:i===1?1.019:.482+.026*(i-2),r=.509*len;
      const yaw=Math.atan2(1.284*c+.159*Math.cos(3*a),-2.087*s+.164*Math.cos(2*a));
      const q={id:i?'duckF':'duckM',u,v,U:u,V:v,r,len,yaw,turn:a,
        z:CITY.WL+len*(-.054+.023*Math.sin(t*2.158+i*2.068)),pitch:.023*Math.sin(t*1.94+i)};
      const prev=dt&&p.list[i];
      if(prev){
        const keep=Math.exp(-dt*2.93);
        q.u+=keep*(prev.u-prev.U);q.v+=keep*(prev.v-prev.V);
      }
      // 对横穿的游泳者预留短短一步，避开眼位后带一点水上的惯性，回到原来的水路。
      if(swimmer){
        const speed=Math.hypot(dx,dy),gap=q.r+.746;
        if(speed>.396){
          const fx=dx/speed,fy=dy/speed,nx=-fy,ny=fx;
          const along=fx*(u-eye[0])+fy*(v-eye[1]),side=nx*(u-eye[0])+ny*(v-eye[1]),reach=1.179+speed*.566;
          if(along>=-1.11&&along<reach&&Math.abs(side)<gap+.342){
            // 提前看交会点两侧。岸壁与睡莲间的狭隙宁可绕过，也不能到跟前再突然换边。
            const score=sign=>{
              const d=gap*sign-side,x=u+nx*d,y=v+ny*d;
              let space=-CITY.shoreDist(x,y)-q.r;
              for(const [a,b] of CITY.FROG_PADS)space=Math.min(space,Math.hypot(x-a,y-b)-q.r-.318);
              return Math.min(.688,space)*2.025-.387*Math.abs(d)+.517*sign*(nx*(q.u-u)+ny*(q.v-v));
            };
            const sign=score(1)>score(-1)?1:-1;
            const k=Math.min(1,(reach-along)/(reach-.782),(along+1.11)/.647);
            const shift=nx*(q.u-u)+ny*(q.v-v),wish=(gap*sign-side)*k;
            const move=Math.min(dt*4.081,Math.max(-dt*4.081,(wish-.523*shift)*(1-Math.exp(-dt*5.373))));
            q.u+=move*nx;q.v+=move*ny;
          }
        }else avoid(q,eye[0]+lead*dx,eye[1]+lead*dy,q.r+.821,dt?Math.min(1,dt*6):.8);
      }
      list.push(q);
    }
    for(let pass=0;pass<12;pass++){
      let adjusted=false;
      for(let i=0;i<list.length;i++){
        const q=list[i];
        if(swimmer)adjusted=avoid(q,swimmer[0],swimmer[1],q.r+swimmer[2])||adjusted;
        if(float)adjusted=avoid(q,float[0],float[1],q.r+float[2])||adjusted;
        for(const [x,y] of CITY.FROG_PADS)adjusted=avoid(q,x,y,q.r+.612)||adjusted;
        // 岸线按真实样条逐点检查，不从矩形池口推水域。修正仅在玩家把队伍挤向岸边时需要。
        const shore=CITY.shoreDist(q.u,q.v)+q.r+.392;
        if(shore>0){
          const x=q.u-25,y=q.v-4.388,k=shore/(Math.hypot(x,y)||1);
          q.u-=x*k;q.v-=y*k;adjusted=true;
        }
        for(let j=0;j<i;j++){
          const w=list[j],u=q.u,v=q.v;
          if(!avoid(q,w.u,w.v,q.r+w.r+.048,.587))continue;
          w.u-=(q.u-u)*.704;w.v-=(q.v-v)*.704;adjusted=true;
        }
      }
      if(!adjusted)break;
    }
    if(dt)for(let i=0;i<list.length;i++){
      const prev=p.list[i],q=list[i];if(!prev)continue;
      const x=q.u-prev.u,y=q.v-prev.v,s=Math.hypot(x,y)/dt;
      const look=s>.31?Math.atan2(y,x):q.yaw;
      const turn=Math.atan2(Math.sin(look-prev.yaw),Math.cos(look-prev.yaw));
      q.yaw=prev.yaw+Math.max(-dt*4.2,Math.min(dt*4.2,turn));
    }
    broodMemory.set(ducks,{t,list,player:swimmer});return list;
  }
  function meadowMoth(m,f,i,t){
    const a=t*.738+i*3.123+f.u,d=Math.min(.422,f.r*.49);
    const u=f.u+d*Math.cos(a),v=f.v+d*Math.sin(1.931*a),z=f.z+(f.sp==='sun'?2.143:1.158)+.231*Math.sin(a*2.12);
    const ang=Math.atan2(1.931*Math.cos(1.931*a),-Math.sin(a)),c=Math.cos(ang),s=Math.sin(ang);
    const point=(x,y,h)=>[u+x*c-y*s,v+x*s+y*c,z+h],root=point(0,0,0);
    const flap=.61+.486*Math.sin(t*18.348+a),lift=Math.sin(flap),open=Math.cos(flap);
    const wing=['#e6d8ab','#cca061','#cd7541'][(i+Math.round(f.u))%3];
    for(const sign of [-1,1]){
      const q=(x,r)=>point(x,sign*r*open,r*lift*2.09);
      const mid=q(.034,.111),tip=q(.063,.167),after=q(-.064,.113);
      m.tri(root,q(.097,.139),mid,wing,M.flat);
      m.tri(q(.097,.139),tip,mid,'#765648',M.flat);
      m.tri(root,after,mid,wing,M.flat);
      m.tri(root,q(-.105,.048),after,'#bf8a5f',M.flat);
      m.tri(tip,after,mid,'#eac78b',M.flat);
    }
    m.stem(point(-.061,0,.003),point(.056,0,.004),.007,.011,'#473635',M.flat,4);
  }
  function ecoDyn(m,o,t){
    const s=PP.ECO?.st();if(!s||!CITY)return;
    const now=new Date(),clock=PP.env?.get?.(),hour=clock?.time?.hour??now.getHours();
    const month=now.getMonth(),night=hour>=20||hour<4,eye=o.eye;
    const close=(x,y,r)=>!eye||(x-eye[0])**2+(y-eye[1])**2+(eye[2]/2.45)**2<r*r;
    const ducks=s.feat?.find(f=>f.k==='ducks'),A=PP.AQUA;
    if(ducks&&A&&close(25,4.388,26))for(const q of pondBrood(ducks,o,t)){
      const lod=eye&&close(q.u,q.v,10)?1:0;
      A.ambient(m,o.schoolGPU,q.id,q.u,q.v,q.z,q.yaw,q.len,{lod,pitch:q.pitch});
    }
    if(o.under||o.snow||clock?.fx?.rain>.483)return;
    if(night&&(month===4||month===5)&&(s.ff||0)>.05){
      const n=Math.round(s.ff*35);
      for(let i=0;i<n;i++){
        const [x,y,r]=herbs[i%herbs.length],a=i*2.331+t*.27;
        if(!close(x,y,18)||Math.sin(t*2.29+i*1.74)<.213)continue;
        const u=x+Math.cos(a)*r*.467,v=y+Math.sin(a*1.713)*r*.42;
        if(groundClear(u,v,.112))m.ball(u,v,.856+H(i,503)*2.44+Math.sin(t+i)*.397,.041,.072,'#d9df8d',M.glow,3,5);
      }
    }
    if(hour>=8&&hour<18&&month>=3&&month<=8)for(const f of PP.ECO.placeFeats()){
      if(f.k!=='wild'||!close(f.u,f.v,14))continue;
      for(let i=0;i<(f.r>.631?2:1);i++)meadowMoth(m,f,i,t);
    }
  }
  // 地球、站点标识、拉杆和门扇共用当帧的旅行进度，静止时复用各自的几何。
  function gateDyn(m, o) {
    const G = GATEI, gs = o.gate; if (!G || !gs || !PP.GLOBE || !PP.GLOBE.biome) return; const [cx, cy] = G.globe, z = G.z, cz = z + 5.35, R = 1.0, rot = gs.rot || 0, cr = Math.cos(rot), sr = Math.sin(rot);
    const P = (lat, lon, r = R) => { const la = lat * D2R, lo = lon * D2R, x = Math.cos(la) * Math.cos(lo) * r, y = Math.cos(la) * Math.sin(lo) * r; return [cx + x * cr - y * sr, cy + x * sr + y * cr, cz + Math.sin(la) * r * 2.45]; };
    m.pk(PK.globe);PP.GLOBE.putOrb(m,cx,cy,cz,rot);
    const pinSet=m=>{
      m.pk(PK.globe);
      for(const k of PP.GLOBE.gatePins()){
        const [lat,lon]=PP.GLOBE.GEO[k],active=k===gs.sel,a=lon*D2R+rot,b=lat*D2R;
        const ca=Math.cos(a),sa=Math.sin(a),cb=Math.cos(b),sb=Math.sin(b);
        const root=P(lat,lon,.984),bead=P(lat,lon,1.012);
        // 针脚只略高于纸面。能从桥头读出的小旗沿当地经纬弯曲，在南北极也不抬过子午圈。
        m.ball(...bead,active?.043:.021,active?.097:.05,active?'#802e2a':'#9d6947',M.flat,4,7);
        if(!active)continue;
        // 北半球的高纬站点向赤道垂下，南极的旗向上。横坐标以旗杆为零。
        const toward=lat>0?-1:1,side=lat<0?-1:1;
        const pin=(s,t,lift=0)=>{
          const h=.066+t*.153;
          const x=s*side,y=h*toward,r=(1.076+lift)/Math.hypot(1,x,y);
          const u=r*(cb-sb*y);
          return [cx+u*ca-r*x*sa,cy+u*sa+r*x*ca,cz+2.45*r*(sb+cb*y)];
        };
        const foot=pin(0,-.431);
        m.stem(root,foot,.018,.013,poleBronze,M.metal,6);
        m.stem(foot,pin(0,1.038),.011,.009,'#654336',M.plank,7);
        m.ball(...pin(0,1.037),.016,.037,'#dfb573',M.metal,4,6);
        const roll=s=>.014*Math.sin(27*s-.67)+.003;
        const Q=(s,t,st=0)=>pin(s,t+.094*Math.sin(16.52*s)-.52*s,roll(s)+st);
        const wave=[0,.043,.092,.139,.185,.219];
        const bands=[[0,.11,'#f0c18c'],[.11,.493,'#bb4335'],[.493,.901,'#9e2f30'],[.901,1,'#e19b69']];
        for(let i=1;i<wave.length;i++)for(const [low,high,col] of bands){
          const a=wave[i-1],b=wave[i];
          m.quad(Q(a,low),Q(b,low),Q(b,high),Q(a,high),shade(col,.926+.116*Math.sin(i+.17)),M.cloth);
        }
        for(const top of [0,1]){
          const a=top?.493:0,b=top?1:.493;
          m.tri(Q(.219,a),Q(.281,top),Q(.219,b),top?'#9a3434':'#ce553e',M.cloth);
        }
        // 指路星在褪色的旗布上，光从环境来。
        m.quad(Q(.057,.48,.004),Q(.092,.205,.005),Q(.131,.48,.004),Q(.092,.785,.005),'#f2dbad',M.flat);
      }
      // 静置时握柄、杆轴与罗盘同心，沿着底座向上看到的就是可按的杆身。
      const [lx,ly]=G.lever,la=(gs.lever||0)*.89;
      const cs=Math.cos(la),sn=Math.sin(la);
      const lever=(r,w=0,d=0)=>[lx+GD[0]*(sn*r+cs*d)-GD[1]*w,ly+GD[1]*(sn*r+cs*d)+GD[0]*w,z+3.685+2.45*(cs*r-sn*d)];
      m.pk(PK.lever);
      m.stem(lever(0),lever(.829),.078,.061,'#443d37',M.metal,10);
      m.stem(lever(.005),lever(.183),.09,.071,'#77513c',M.metal,9);
      m.stem(lever(.664),lever(.787),.074,.091,'#9e6b42',M.metal,10);
      // 手心下的漆木微鼓、两端圆收。用同一根销轴的局部坐标作旋转，拨杆时握处不再变细。
      const half=[[0,.082,'#984437'],[.077,.088,'#b45940'],[.19,.092,'#b75b42'],
        [.244,.086,'#934433'],[.258,.081,'#74342b'],[.262,.092,'#845641'],
        [.283,.092,'#ac8057'],[.29,.082,'#692c29'],[.313,.094,'#9c4131'],
        [.346,.092,'#ae4a36'],[.378,.063,'#984030'],[.386,.031,'#90372e'],[.388,0,'#72372e']];
      for(const side of [-1,1]){
        let prev;
        for(let j=0;j<half.length;j++){
          const [s,r,col]=half[j];
          const row=[];
          const [a,b]=half[Math.max(0,j-1)],[c,d]=half[Math.min(j+1,half.length-1)];
          const dy=side*(b-d),l=c-a;
          for(let i=0;i<10;i++){
            const t=i*Math.PI*.2,A=Math.cos(t),B=Math.sin(t),F=sn*A+cs*B;
            row.push({q:lever(.813+A*r,s*side,B*r),c:shade(col,1+.059*Math.sin(2*t)),
              n:point3(l*F*GD[0]-dy*GD[1],l*F*GD[1]+dy*GD[0],l*(cs*A-sn*B))});
          }
          if(prev){
            const mt=j===6?M.metal:M.flat;
            const tri=(a,b,c)=>m.triN(a.q,b.q,c.q,a.n,b.n,c.n,a.c,b.c,c.c,mt);
            for(let i=0;i<10;i++){
              const a=(i+1)%10;
              tri(prev[i],prev[a],row[i]);
              if(r)tri(prev[a],row[a],row[i]);
            }
          }
          prev=row;
        }
      }
    };
    // 球体、钟针和通路始终单独驱动。转动或拉下拉杆期间保留每个动作。
    if(m.capturePet&&g3.detail&&!gs.moving&&!gs.lever){
      g3.detail(m,'travel-pins',pinSet,null,[cx,cy,z,gs.sel,rot].join('/'));
    }else pinSet(m);
    m.pk(0);
    const [dx, dy] = G.door, warp = P2().warp; if (!gs.remote && warp && PP.DEST) warp(m, [dx, dy, z], G.yaw+Math.PI, 0, 0, () => PP.DEST.doorLeaves(m, dx, dy, g3.gateBase(z), gs.open || 0, PK.gate,undefined,gs.sel,G.yaw+Math.PI));
  }
  function gateVista(gate,capture){
    const m=new Mesh();m.capturePet=capture;
    gateDyn(m,{gate:{...gate,remote:true}});
    return m;
  }
  let aquaKey = '', aquaGrid = null, aquaPaths = null, aquaFrame = [];
  const AQZ = 2.83 / 1.155, aquaShapes = new Map();
  // 与正在使用和门另一侧的碰撞网格一起存活，场景淘汰时不会额外保留整座岛。
  const habitatCache=new WeakMap();
  let aquaVersion=null,aquaFar=null;
  const habitatStats={calculated:0,restored:0,prepared:0};
  function aquaReset(){aquaKey='';aquaGrid=null;aquaPaths=null;aquaFrame=[];aquaVersion=aquaFar=null;}
  function retainHabitats(version,data){
    if(!data||!version||typeof version!=='object'||!Array.isArray(data.paths))return;
    habitatCache.set(version,data);
    habitatStats.prepared++;
  }
  // 一格四分，和实际碰撞体素对齐。泉眼外缘的弧形岸与斜坡都可能切过一个方格；
  // 取顶点和中心的最高床面，再排除岩架、根系等实体。只保留从池口能连着游到的水。
  function aquaSpace(collision) {
    if(aquaGrid&&aquaGrid.version===collision.version)return aquaGrid;
    const {u,v,ru,rv}=CITY.SPRING,step=collision.cell||.25,h=collision.height||.25;
    const u0=Math.floor((u-ru-1)/step)*step,v0=Math.floor((v-rv-1)/step)*step,z0=Math.floor(CITY.FLOOR/h)*h;
    const nx=Math.ceil((u+ru+1-u0)/step),ny=Math.ceil((v+rv+1-v0)/step),nz=Math.ceil((CITY.WL-z0)/h);
    const sx=nx+1,plane=sx*(ny+1),layer=nx*ny,sum=new Uint32Array(plane*(nz+1));
    const cells=new Uint8Array(layer*nz),queue=new Uint32Array(cells.length),bed=new Float32Array(plane);
    const P=CITY.POND,px=(P.u0+P.u1)/2,py=(P.v0+P.v1)/2;
    let origin=-1,best=Infinity,tail=0;
    for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
      const x=u0+i*step,y=v0+j*step;
      bed[j*sx+i]=CITY.inSpring(x,y)?CITY.groundZ(x,y):CITY.WL;
    }
    for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
      const x=u0+(i+.5)*step,y=v0+(j+.5)*step,k0=j*sx+i;
      if(!CITY.inSpring(x,y,step*.72))continue;
      const bottom=Math.max(bed[k0],bed[k0+1],bed[k0+sx],bed[k0+sx+1],CITY.groundZ(x,y));
      const seed=CITY.inPond(x,y,-.3),top=seed?CITY.WL:CITY.CEIL;
      for(let k=Math.max(0,Math.ceil((bottom-z0)/h));k<nz;k++){
        const z=z0+(k+.5)*h,at=k*layer+j*nx+i;
        if(z>top||collision.solid(x,y,z))continue;
        cells[at]=1;
        if(!seed||z>CITY.WL-.25||z<CITY.WL-3)continue;
        const d=(x-px)**2+(y-py)**2+(z-CITY.WL+1.37)**2;
        if(d<best){best=d;origin=at;}
      }
    }
    const visit=at=>{if(cells[at]===1){cells[at]=2;queue[tail++]=at;}};
    if(origin>=0)visit(origin);
    for(let head=0;head<tail;head++){
      const at=queue[head],i=at%nx,j=Math.floor(at/nx)%ny,k=Math.floor(at/layer);
      if(i)visit(at-1);if(i<nx-1)visit(at+1);if(j)visit(at-nx);if(j<ny-1)visit(at+nx);
      if(k)visit(at-layer);if(k<nz-1)visit(at+layer);
    }
    // 用三维前缀和检查整条游弧，包括鱼群散开的余量，避免只检查鱼头或几个采样点。
    for(let k=1;k<=nz;k++)for(let j=1;j<=ny;j++){let row=0;for(let i=1;i<=nx;i++){
      row+=cells[(k-1)*layer+(j-1)*nx+i-1]===2?0:1;
      const at=k*plane+j*sx+i;sum[at]=row+sum[at-plane]+sum[at-sx]-sum[at-plane-sx];
    }}
    const at=(x,y,z)=>sum[z*plane+y*sx+x];
    const box=(u,v,z,r,down,up,orbit=0,vertical=0,surface=false,breath=false)=>{
      const rx=r+orbit,ry=r+orbit*.72,zlo=z-down-vertical,zhi=z+up+vertical;
      if(surface){
        // 荷叶上方也要能放下整只青蛙，空中通路不参与水域连通。
        if(!CITY.inPond(u,v,-r)||!aquaClear(collision,u,v,z,r,down+vertical,up+vertical))return false;
      }else if(breath){
        // 龟抬头时鼻孔会越过水线。与水下体素相同，按完整椭圆的两条轴加
        // 身体余量检查，避免把短轴外的石檐也当成换气时会碰到的障碍。
        if(!CITY.inPond(u-rx,v-ry,-.02)||!CITY.inPond(u+rx,v+ry,-.02)||
          !aquaClear(collision,u,v,CITY.WL,rx,.39,Math.max(.14,zhi-CITY.WL),false,ry))return false;
      }else if(zhi>CITY.WL-.10)return false;
      const x1=Math.floor((u-rx-u0)/step),x2=Math.floor((u+rx-u0)/step)+1;
      const y1=Math.floor((v-ry-v0)/step),y2=Math.floor((v+ry-v0)/step)+1;
      const z1=Math.floor(((surface?CITY.WL-.36:zlo)-z0)/h),z2=Math.floor(((surface||breath?CITY.WL-.23:zhi)-z0)/h)+1;
      if(x1<0||y1<0||z1<0||x2>nx||y2>ny||z2>nz)return false;
      return at(x2,y2,z2)-at(x1,y2,z2)-at(x2,y1,z2)-at(x2,y2,z1)+at(x1,y1,z2)+at(x1,y2,z1)+at(x2,y1,z1)-at(x1,y1,z1)===0;
    };
    return (aquaGrid={version:collision.version,box,collision});
  }
  // 鱼群已由后台算好时，追饵只需检查漂旁的小段水，不能在首口鱼咬钩时重扫整个泉潭。
  function aquaClear(collision,u,v,z,r,down,up,round=false,ry=r){
    const step=collision.cell||.25,h=collision.height||.25;
    for(let i=Math.floor((u-r)/step);i<=(u+r)/step;i++)for(let j=Math.floor((v-ry)/step);j<=(v+ry)/step;j++){
      const x=(i+.5)*step,y=(j+.5)*step;
      if(round){
        // 抛竿按圆柱给鱼体留净空。圆外的角格即使是桥脚，也没有碰到摇尾和转身的范围。
        const dx=Math.max(0,Math.abs(x-u)-step*.5),dy=Math.max(0,Math.abs(y-v)-step*.5);
        if(dx*dx+dy*dy>r*r)continue;
      }
      if(!CITY.inSpring(x,y,step*.72)||z-down<CITY.groundZ(x,y))return false;
      for(let k=Math.floor((z-down)/h);k<=(z+up)/h;k++)if(collision.solid(x,y,(k+.5)*h))return false;
    }
    return true;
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
  // 石缘的螺、河蚌和小蟹按两档模型的实际着地点落下。静态网格留出的安全余量
  // 不能成为把它们架在水中的支架。若形体没有靠到床面或石头，就另选落脚点。
  function settleShell(c,space) {
    const h=space.collision.height||.25,cy=Math.cos(c.yaw)*c.len,sy=Math.sin(c.yaw)*c.len;
    let drop=Infinity,bed=Infinity;
    for(const lod of [1,0]){
      const {P,src}=PP.AQUA.tpl(c.id,lod);
      for(const j of src){
        const u=c.u+P[j]*cy-P[j+1]*sy,v=c.v+P[j]*sy+P[j+1]*cy,z=c.z+P[j+2]*c.len*AQZ;
        bed=Math.min(bed,z-CITY.groundZ(u,v));drop=Math.min(drop,bed);
        for(let h0=Math.floor(z/h)*h;h0>z-drop;h0-=h){
          if(space.collision.solid(u,v,h0-.01)){drop=Math.min(drop,z-h0);break;}
        }
      }
    }
    if(drop<0||drop>2.61||bed-drop>.048)return false;
    c.z-=Math.max(0,drop-.012);
    return true;
  }
  function aquaHomes(space,aquaRoster) {
    const paths=[],zones=[],shells=new Map(),S=CITY.SPRING;
    // 先为叶片和底栖居民选址，再定浅水鱼道和洄游弧。短时来访的小群不会挤走老住户。
    const rank=c=>c.frog?0:c.fixed?1:c.breath?1.5:c.id==='minnow'?6:c.shellBed!=null?5:c.bank?2:c.silt?4:3;
    const order=aquaRoster.slice().sort((a,b)=>rank(a)-rank(b));
    for(const c of order){
      const ix=c.seed,surface=!!c.frog,benthic=!!c.fixed;
      const wag=benthic||surface||c.id==='turtle'?0:c.id==='loach'?.24:.16;
      const pitch=benthic||surface?0:c.breath?.392:.167,squash=surface?.025:0;
      const shape=aquaBounds(c.id,c.len,wag,pitch,squash);
      const bed=c.shellBed==null?null:shells.get(c.shellBed);
      if(c.shellBed!=null&&!bed)continue;
      const orbit=c.turn||0,vertical=c.breath?1.55:!orbit?0:Math.min(.28,.053+c.len*.39);
      const spread=c.school?Math.min(.40,c.len*.85+.08,orbit*.36):0;
      const x=Math.max(surface?.59:0,shape.r+orbit+spread),y=Math.max(surface?.59:0,shape.r+orbit*.72+spread);
      for(let trial=0;trial<(surface?1:bed?38:benthic?20:c.breath?324:96);trial++){
        let u=bed?.u??c.cu,v=bed?.v??c.cv;
        if(trial){
          const a=H(ix*73+trial,1101)*Math.PI*2;
          if(c.breath){
            // 岸形不规则，能容整个换气弧的水带有时只有一列体素宽。围绕候选中心逐格往外找。
            const k=Math.ceil((Math.sqrt(trial+1)-1)/2),side=2*k,j=trial-(2*k-1)**2,cell=space.collision.cell||.25;
            u=(Math.round(u/cell)+(j<side?j-k:j<2*side?k:j<3*side?5*k-j:-k))*cell;
            v=(Math.round(v/cell)+(j<side?-k:j<2*side?j-3*k:j<3*side?k:7*k-j))*cell;
          }else if(benthic){u+=Math.cos(a)*trial*.022;v+=Math.sin(a)*trial*.022;}else if(!bed&&!c.bank&&trial>42){
            const r=.16+H(ix*47+trial,1102)*.716;
            u=S.u+Math.cos(a)*r*S.ru;v=S.v+Math.sin(a)*r*S.rv;
          }else{
            const r=bed?.43*H(trial,338):.1+trial*(c.bank?.042:.071);
            u+=Math.cos(a)*r;v+=Math.sin(a)*r;
          }
        }
        if(!CITY.inSpring(u,v,.12)||c.bank&&!CITY.inPond(u,v,-.096))continue;
        if(c.shallow&&(!CITY.inPond(u-x,v-y)||!CITY.inPond(u+x,v+y)))continue;
        const floor=CITY.groundZ(u,v),depth=CITY.WL-floor;
        if(depth<.5)continue;
        let z=c.z??CITY.WL-depth*c.tier;
        if(bed)z=bed.z+bed.shape.up+.85+trial*.093;
        else if(!benthic&&!c.breath&&!c.silt&&trial)z+=(H(ix+trial,1103)-.5)*(c.bank?Math.min(1.6,c.len*3+.49):3.71);
        if(benthic||c.silt){
          // 觅食弧在泥底或石缘上方，顺斜坡抬高至整条身体和摇尾余量都能通过。
          const low=floor+shape.down+vertical+(benthic?.024:.217);
          z=low;
          while(z<low+2.41&&!space.box(u,v,z,shape.r,shape.down,shape.up,orbit,vertical))z+=.25;
          if(z>=low+2.41)continue;
        }else if(!space.box(u,v,z,shape.r+spread,shape.down,shape.up,orbit,vertical,surface,c.breath))continue;
        const candidate={...c,u,v,z,orbit,vertical,spread,wag,pitch,squash,shape,
          category:surface?'shore':benthic?'bottom':c.school?'school':c.sizes?'fish':'spring'};
        if(benthic&&!settleShell(candidate,space))continue;
        // 睡莲与底栖动物按实际姿态占位。鱼道高度要同时顾到外形和半体长，
        // 只在中心轨迹挨近时补这份距离。拿整个包围盒加高会挤掉邻近的浅水鱼群。
        const beneath=surface?Math.max(shape.down,c.len*AQZ*.5+.097):shape.down;
        const low=candidate.z-beneath-vertical,high=candidate.z+shape.up+vertical;
        const rx=orbit+spread,ry=orbit*.72+spread,r=c.len*.5+.007;
        const blocked=zones.some(q=>{
          const dx=Math.abs(q.u-u),dy=Math.abs(q.v-v);
          if(dx>x+q.x||dy>y+q.y)return false;
          if(q.high>=low&&q.low<=high)return true;
          const a=Math.max(0,dx-rx-q.rx),b=Math.max(0,dy-ry-q.ry);
          const dz=Math.max(0,Math.abs(candidate.z-q.z)-vertical-q.vertical)/AQZ;
          return a*a+b*b+dz*dz<(r+q.r)**2;
        });
        if(blocked)continue;
        zones.push({u,v,x,y,low,high,z:candidate.z,vertical,rx,ry,r});
        paths.push(candidate);
        if(c.shell!=null)shells.set(c.shell,candidate);
        break;
      }
    }
    return paths;
  }
  // 体长和实际存量由该水域的鱼谱和承载计算。这里给出同帧能看到的代表名额，
  // 不增加可捕捞的存量，也不会用其他水域的鱼填补当季或缺氧时的空位。
  const pondRoom={medaka:11,minnow:7,crucian:8,bitterling:6,loach:5,goldfish:5,koi:1};
  function waterStock(o={}){
    const D=PP.FISHDEX,F=PP.FISHERY;if(!D||!PP.AQUA)return null;
    const local=PP.env?.at?.('home'),phase=local?.time?.phase||D.phase?.()||'day';
    const season=o.snow?'winter':o.season||local?.season||PP.ECO?.seasonOf(new Date().getMonth())||'summer';
    const basin=F?.place('home'),r=F?.reserve('home'),live=[],stock={};
    let key=season;
    for(const id of Object.keys(pondRoom)){
      const f=D.BY[id];
      if(!f||!D.active(f,'pond',phase,season))continue;
      const limit=F?Math.min(f.size[1],F.room(basin,f,r)):f.size[1];
      if(limit<f.size[0])continue;
      const a=PP.BIOME?.fishing('home',f,basin);
      if(a?.closed)continue;
      const share=(a?.presence??1)*(r?.s ? .375+.625*Math.min(r.adults,r.air*1.24):1);
      // 池内原有的放养和捕捞仍影响出没。新存档的食物与缺氧限制优先于旧记录。
      const localK=Math.min(1,PP.ECO?.fishK?.(id,'home')??1);
      const quota=Math.min(Math.ceil(a?.remaining??Infinity),
        Math.max(1,Math.round(pondRoom[id]*share*(a ? .74+.26*localK:localK))));
      if(!quota)continue;
      stock[id]={lo:f.size[0],hi:limit,n:quota};
      live.push(id);key+='|'+id+':'+limit+','+quota;
      if(!a)key+=','+Math.round(localK*5);
    }
    const young=season==='spring'&&(!r?.s||r.s.fry>.15*r.k&&r.cover>.11);
    // 图鉴以外的居民也要有藏身与觅食的条件。硬壳仍会留在池底，活动个体退到避难处。
    const visits=r?.s?{
      tadpole:Math.min(1,r.depth*4,r.cover*4,r.air*3.3),
      shrimp:Math.min(1,r.depth*3.4,r.food*4,r.air*3.6),
      turtle:Math.min(1,r.depth*4)
    }:null;
    return {season,live,stock,young,visits,key:key+(young?'|fry':'')};
  }
  function solveHabitats(collision,input){
    const {season,stock,young}=input,WLz=CITY.WL,P0=CITY.POND,S=CITY.SPRING;
    const R=[],pace=season==='winter'?.684:1;
    let next=0;
    const place=c=>{
      const seed=next++;
      if(c.len){R.push({...c,seed});return;}
      const slot=stock[c.id];if(!slot)return;
      const sizes=[];
      for(let i=0;i<(c.school||1);i++){
        const ratio=c.young?.085:.171+.662*H(seed*37+i,916);
        sizes.push(Math.round(slot.lo+ratio*(slot.hi-slot.lo)));
      }
      R.push({...c,seed,sizes,len:Math.max(...sizes)/45,sp:(c.sp||.217)*pace,
        eel:c.id==='loach',ph:H(seed,909)*6.2832});
    };
    const shallows=(a,b,d)=>({bank:true,cu:P0.u0+(P0.u1-P0.u0)*a,cv:P0.v0+(P0.v1-P0.v0)*b,z:WLz-d});
    const reach=(a,b,tier)=>({cu:S.u+S.ru*a,cv:S.v+S.rv*b,tier});
    const run=(id,n,where,turn,sp)=>place({id,school:n>1?n:0,...where,turn,sp});

    // 叶片随水面起伏，幼蛙、蝌蚪和青鳉靠池口的浅光。每一格和追饵共用 45 厘米的量尺。
    for(const [i,[cu,cv]] of CITY.FROG_PADS.entries())
      place({cu,cv,z:WLz+.06,id:'frog',len:.229,yaw:H(i,942)*6.28,frog:1});
    // 蚌床沿几处背流面散开。砂台来自同一份地形，台旁的小螺或蟹朝向不同，
    // 若新障碍挡住脚下的砂面就另找落点，不悬在斜坡的体素顶端。
    const ledges=CITY.SHELVES;
    const spot=(i,side)=>{
      const [u,v]=ledges[i],a=H(i,921)*6.2832+side,r=.224+H(i+side,922)*.071;
      return {cu:u+Math.cos(a)*r,cv:v+Math.sin(a)*r,fixed:true,yaw:a+H(i,921)*2.47};
    };
    for(let i=0;i<ledges.length;i++)place({...spot(i,0),id:'mussel',len:.283,shell:i});
    for(let i=0;i<ledges.length;i++){
      const crab=i%3===1;
      place({...spot(i,Math.PI+(H(i,912)-.5)*.61),id:crab?'crab':'snail',len:crab?.269:.144});
    }
    place({...reach(-.083,.02),fixed:true,id:'snail',len:.144,yaw:2.7});
    // 泉边有浅滩和根须，青鳉按体长留约六至十倍的半径转身，不挤占潭心的换气通道。
    run('medaka',4,{...shallows(.33,.391,.673),shallow:true,young},.713,.179);
    run('medaka',4,{...shallows(.67,.706,.812),shallow:true},.594,-.237);
    run('medaka',3,{...shallows(.566,.301,1.667),shallow:true},.677,.239);
    run('minnow',5,shallows(.5,.862,3.19),1.752,-.251);
    run('minnow',2,shallows(.5,.25,4.55),1.34,.206);
    run('goldfish',1,shallows(.27,.682,1.882),.915,.307);
    run('crucian',1,shallows(.433,.659,4.23),1.721,-.181);
    // 潭心在北侧树根之上有一整层连通净空，长尾锦鲤留在这里回转。
    run('koi',1,reach(0,-.257,.371),2.067,.209);
    // 最高点抬头约 22 度，取模板上两处鼻孔的位置定水线，甲背仍在水下。
    const nose=(.693*Math.sin(.392)+.208*Math.cos(.392))*.617*AQZ;
    place({...shallows(.519,.37,1.55+nose-.011),id:'turtle',breath:true,turn:1.083,len:.617,sp:.196*pace});

    // 春夏的鳑鲏围着实际落定的河蚌游动。泥鳅顺底觅食，另一部分鲫鱼在深处越冬。
    for(let i=0;i<ledges.length;i++)run('bitterling',2,{shellBed:i},.971,(i%2?1:-1)*.193);
    for(let i=0;i<7;i++){
      const a=i*2.39996323,r=.28+.28*H(i,925);
      run('crucian',1,reach(Math.cos(a)*r,Math.sin(a)*r,.29+H(i,926)*.447),1.174+.55*H(i,927),(i%2?1:-1)*.191);
      run('loach',1,{...reach(.53*Math.cos(a),.48*Math.sin(a)),silt:true},.81+.18*H(i,929),.213);
      if(i<4)run('goldfish',1,reach(.51*Math.cos(a),.53*Math.sin(a),.239+H(i,915)*.228),1.29,-.154);
    }
    // 冬眠和水况只影响本帧是否出来，不重排叶片、蚌床和其它常住生物的位置。
    for(let i=0;i<8;i++)place({...shallows(.18+.62*H(i,930),.18+.62*H(i,931),.39+H(i,933)*1.5),
      id:'tadpole',len:.081,turn:.227+H(i,932)*.246,sp:.496+H(i,934)*.43,ph:i,need:(i+.5)/8});
    for(let i=0;i<6;i++)place({...shallows(.112+H(i,950)*.76,i%2?.11:.89,.725+H(i,951)*2),
      id:'shrimp',len:.147,turn:.213,sp:.359,ph:i,need:(i+.5)/6});

    // 某处被新摆的盆栽或树根挡住，顺延到下一处可游的弧线。合计不超出同一份库存。
    const paths=aquaHomes(aquaSpace(collision),R),used={};
    for(const c of paths){
      if(!c.sizes)continue;
      c.first=used[c.id]||0;
      const count=Math.min(c.sizes.length,Math.max(0,stock[c.id].n-c.first));
      c.sizes.length=count;if(c.school)c.school=count;
      used[c.id]=c.first+count;
    }
    habitatStats.calculated++;
    return {key:input.key,paths:paths.filter(c=>!c.sizes||c.sizes.length)};
  }
  function habitats(collision,input){
    if(aquaVersion===collision.version&&aquaPaths&&aquaKey===input.key)return;
    const stored=habitatCache.get(collision.version);
    // 只在同一张网格沿用旧群。天亮时新群在后台排路，换好后再一起现身。
    const changing=stored&&stored.key!==input.key&&PP.GATE_BUILDER?.refreshPond?.(collision.version,input);
    if(changing&&aquaVersion===collision.version&&aquaPaths)return;
    const data=(stored?.key===input.key||changing)?stored:solveHabitats(collision,input);
    if(stored===data)habitatStats.restored++;
    else if(collision.version&&typeof collision.version==='object')habitatCache.set(collision.version,data);
    aquaVersion=collision.version;aquaPaths=data.paths;aquaKey=data.key;
  }
  function aquaLife(m,o,t) {
    const A=PP.AQUA,D=PP.FISHDEX,U=PP.U;if(!A||!D||!CITY)return;
    const eye=o.eye,P0=CITY.POND,pc=[(P0.u0+P0.u1)/2,(P0.v0+P0.v1)/2],WLz=LAKE.z;
    const nearPond=eye&&Math.hypot(eye[0]-pc[0],eye[1]-pc[1])<26,under=!!o.under,iso=!eye;
    const collision=PP.isle?.aquaCollision?.();
    if(!collision||collision.version?.dest){if(aquaVersion||aquaFar)aquaReset();return;}
    if(aquaVersion&&aquaVersion!==collision.version)aquaReset();
    if(!under&&!nearPond&&!iso){
      // 山风驿离池心已超过 26 格。返程先核对这张网格预热的鱼群，仍不绘制远处的鱼。
      // 换日、换季或工作线程回复时马上重核。缺少对应路径时不在门口同步扫描全岛。
      if(aquaFrame.length)aquaFrame=[];
      const cached=habitatCache.get(collision.version);
      if(!cached){aquaFar=null;return;}
      const now=Date.now(),clock=new Date(now),hour=clock.getHours(),season=o.snow?'winter':o.season;
      if(aquaFar?.data===cached&&aquaFar.season===season&&aquaFar.hour===hour&&now>=aquaFar.now&&now-aquaFar.now<1000)return;
      const stock=waterStock(o);
      if(cached.key===stock.key)habitats(collision,stock);
      else{
        if(aquaPaths)aquaReset();
        PP.GATE_BUILDER?.refreshPond?.(collision.version,stock);
      }
      aquaFar={data:cached,season,hour,now};
      return;
    }
    aquaFar=null;
    // 玩家在地面、还看不见池面的远处，等本轮预热即可。近岸或水下始终给出可玩的完整场景。
    if(!under&&!iso&&Math.hypot(eye[0]-pc[0],eye[1]-pc[1])>13&&!habitatCache.has(collision.version)&&PP.GATE_BUILDER?.preparing?.(collision.version)){
      aquaFrame=[];return;
    }
    const stock=waterStock(o);
    habitats(collision,stock);
    const groups={bottom:[],spring:[],school:[],fish:[],shore:[]};
    // 追饵的那条鱼占用本来的种群名额。避开鱼线旁的短通道，防止同帧又在漂下画一尾。
    let bite=o.bite;
    if(bite){
      // 日出入前已经追上浮漂的一尾可以游完本次试饵。鱼谱中的大个体也受当地水深上限约束。
      const f=D.BY[bite.id],F=PP.FISHERY,h=F?.place('home',bite);
      const cap=f&&pondRoom[f.id]?(F?F.room(h,f):f.size[1]):0;
      if(!cap||bite.len*45>cap+.0001||bite.len*45<f.size[0]-.0001||PP.BIOME?.fishing('home',f,h)?.closed)bite=null;
      else{
        const a=aquaBounds(bite.id,bite.len,.14,.186);
        if(bite.z+a.up>WLz+1e-6||!aquaClear(collision,bite.u,bite.v,bite.z,a.r,a.down,a.up,true))bite=null;
      }
    }
    for(const c of aquaPaths){
      if(c.frog&&stock.season==='winter'||c.id==='tadpole'&&stock.season!=='spring'&&stock.season!=='summer')continue;
      const presence=stock.visits?.[c.id];
      if(presence!=null&&presence<(c.need??.5))continue;
      // 工作线程仍在排路时，已经带走的鱼、被惊散的群和过季的鱼当帧就退回隐蔽处。
      const slot=stock.stock[c.id];
      const n=c.sizes?(slot?Math.min(c.sizes.length,slot.n-c.first-Number(bite?.id===c.id)):0):1;
      if(n<1)continue;
      // 成群的鱼一起加速、滑游，个体摆尾仍错相。缓慢换气的龟按当下身高避让潜水者。
      const mean=c.sp||.2,hz=.629+.071*Math.sin(c.seed),beat=t*hz+c.seed*1.61;
      const speed=mean*(1+.317*Math.cos(beat)),phase=t*mean+(c.ph??c.seed*.71)+.317*mean/hz*Math.sin(beat);
      const breath=c.breath?t*Math.abs(mean)*.419-.811:0,rise=c.breath?Math.cos(breath):0;
      const viewer=under&&eye&&c.breath?[eye[0],eye[1],eye[2]-c.vertical*rise]:under?eye:null;
      const wake=CITY.swimWake?.(c,t,viewer,phase);
      const r=c.orbit*(wake?.scale??1),stride=c.school?Math.min(.97,Math.max(c.school>7?.159:.21,1.02*c.len/c.orbit)):0;
      for(let i=0;i<n;i++){
        const cm=c.sizes?.[i];
        if(cm&&cm>slot.hi)continue;
        const len=cm?cm/45:c.len;
        const a=phase+(wake?.extra||0)+i*stride,side=c.school?Math.sin(i*2.1)*c.spread:0;
        const ca=Math.cos(a),sa=Math.sin(a),x=r+side,y=r*.72+side*.65;
        const u=c.u+(wake?.x||0)+ca*x,v=c.v+(wake?.y||0)+sa*y;
        const bob=t*.4+c.seed*.3+i*.4,z=c.z+(c.breath?rise:Math.sin(bob))*c.vertical;
        const distance=eye?Math.hypot(u-eye[0],v-eye[1],(z-eye[2])/AQZ):Math.hypot(u-pc[0],v-pc[1]);
        if(eye?distance>38:distance>9||z<WLz-11)continue;
        if(bite&&c.orbit&&Math.hypot(u-bite.u,v-bite.v,(z-bite.z)/AQZ)<.04+.63*(bite.len+len))continue;
        const yaw=c.orbit?Math.atan2(y*ca,-x*sa)+(speed<0?Math.PI:0)+(wake?.steer[i]||0):c.yaw??H(c.seed,1200)*Math.PI*2;
        const dz=c.vertical/AQZ*(c.breath?-.419*Math.abs(mean)*Math.sin(breath):.4*Math.cos(bob));
        let pitch=Math.max(-c.pitch,Math.min(c.pitch,Math.atan2(dz,Math.max(.081,Math.abs(speed)*Math.hypot(y*ca,x*sa)))));
        if(c.breath){
          const k=Math.max(0,Math.min(1,(rise-.791)/.2));
          pitch+=(c.pitch-pitch)*k*k*(3-2*k);
        }
        groups[c.category].push({c,i,u,v,z,yaw,distance,len,cm,pitch});
      }
    }
    // 各生态层都有自己的名额。小群和底栖生物共用同一片水，按深度和距离展示。
    const limits={bottom:19,spring:15,school:24,fish:19,shore:3};aquaFrame=[];
    for(const category of ['bottom','spring','school','fish','shore']){
      const list=groups[category];
      if(category==='school'){
        // 同一支小群按整条泳道争取绘制名额。不能让它的尾鱼每游半圈就换成另一群的头鱼。
        const range=new Map();
        for(const q of list)if(!range.has(q.c)){
          const p=q.c;
          range.set(p,eye?Math.hypot(p.u-eye[0],p.v-eye[1],(p.z-eye[2])/AQZ):Math.hypot(p.u-pc[0],p.v-pc[1]));
        }
        list.sort((a,b)=>range.get(a.c)-range.get(b.c)||a.c.seed-b.c.seed||a.i-b.i);
      }else list.sort((a,b)=>a.distance-b.distance);
      for(const q of list.slice(0,limits[category])){
        const c=q.c,lod=q.distance<Math.min(14,4+12*q.len)?1:0;
        if(c.frog)q.z=CITY.drawFrogPad(m,q.u,q.v,WLz,t,q.yaw);
        const pose={lod,wag:c.wag,phase:t*(c.eel?6:7)+c.seed*.7+q.i*.22,pitch:q.pitch,squash:c.squash*Math.sin(t*2+c.seed)};
        if(A.swim)A.swim(c.id,pose,q.len,t,c.seed*.7+q.i*.97);
        const animal={id:c.id,category,u:q.u,v:q.v,z:q.z,yaw:q.yaw,len:q.len,pose,shape:c.shape,cm:q.cm,lane:c.seed,index:q.i};
        // 游戏画面只提交姿态，图鉴、几何回归和未启用实例绘制的调用保留 CPU 版本。
        if(o.schoolGPU)(m.school||(m.school=[])).push({...animal,template:A.tpl(c.id,lod),pick:m.pick||0});
        else A.put(m,c.id,q.u,q.v,q.z,q.yaw,q.len,pose);
        aquaFrame.push(animal);
      }
    }
    if(bite)A.put(m,bite.id,bite.u,bite.v,bite.z,bite.yaw,bite.len,
      A.bitePose?A.bitePose(bite,t):{lod:1,wag:bite.wag||.2,phase:t*10,pitch:bite.pitch||0});
  }
  function playerCanvas(m,o){
    const room=RM.hut6;
    if(!PP.EASEL||!room||!showLv(o.cut,room.lv)||o.cut?.focus&&o.cut.focus!==room.id)return;
    const [,b,c,d]=room.r,x=c-.893,y=(b+d)/2-.4,z=Z[room.lv]+3.563;
    if(o.eye){
      const [u,v]=toW(room,x,y);
      if(Math.abs(z-o.eye[2])>13||Math.hypot(u-o.eye[0],v-o.eye[1])>13)return;
    }
    // 与 hutInterior 画布相同的支点和仰角，正面朝过道。
    PP.EASEL.mounted(m,(u,h,depth)=>[...toW(room,x-depth+h*.053,y+u),z+h],room.id);
  }
  function readyFirewood(m,o){
    const dry=Math.min(105,o.woodStack??105);
    let count=dry>=.5?Math.max(1,Math.round(dry*3/35)):0;
    if(!count)return;
    const [u,v]=RM.shed.c;
    if(o.eye&&(Math.abs(o.eye[2])>17||Math.hypot(u-o.eye[0],v-o.eye[1])>12))return;
    const build=r=>{
      const P=(x,y,z)=>[...lp('shed',x,y),z];
      for(const c of [-1.305,1.305,0]){
        const used=Math.min(count,3);
        if(!used)break;
        for(let j=0;j<used;j++){
          const y=c+(used===1||j===2?0:j?.236:-.236),z=j===2?3.997:3.041;
          const X=1.35+.089*Math.cos(c*3+j),L=3.357-.147*Math.abs(y);
          const A=(x,k,r)=>P(x,y+r*Math.cos(k*Math.PI/5),z+2.45*r*Math.sin(k*Math.PI/5));
          for(let k=0;k<10;k++){
            r.quad(A(X,k,.228),A(X,k+1,.228),A(L,k+1,.222),A(L,k,.222),['#845333','#88573a','#734631'][(j+k)%3],M.bark??M.plank);
            r.tri(P(X,y,z),A(X,k,.228),A(X,k+1,.228),HOME.dark,M.plank);
            r.tri(P(L,y,z),A(L,k,.222),A(L,k+1,.222),HOME.honey,M.plank);
            for(const [x,d,col] of [[.009,.193,'#d5a96c'],[.016,.136,'#bc8753'],[.023,.102,'#d39b60'],[.029,.047,'#9c6343']]){
              r.tri(P(X-x,y,z),A(X-x,k,d),A(X-x,k+1,d),col,M.flat);
            }
          }
        }
        if(used>1)for(const x of [1.862,2.749]){
          const rope=[[-.245,2.513],[-.44,2.778],[-.454,3.312],[-.184,used===3?4.393:3.605],[0,used===3?4.567:3.605],[.184,used===3?4.393:3.605],[.454,3.312],[.44,2.778],[.245,2.513],[-.245,2.513]];
          for(let j=1;j<rope.length;j++){
            const [a,b]=rope[j-1],[d,e]=rope[j];
            r.quad(P(x-.056,c+a,b),P(x+.056,c+a,b),P(x+.056,c+d,e),P(x-.056,c+d,e),'#c49753',M.plank);
          }
        }
        count-=used;
      }
    };
    if(PP.g3.detail)PP.g3.detail(m,'dry-wood-'+count,build,155);
    else {m.pk(155);build(m);m.pk(0);}
  }
  function ironGrate(m,open){
    const a=1.73*open,c=Math.cos(a),s=Math.sin(a);
    const at=(y,h,x=0)=>[...lp('store',2.712-y*s-x*c,-3.005+y*c-x*s),h];
    const bar=(y,z,r,h,color)=>m.stem(at(y,z),at(y,h),r,r,color,M.metal,7);
    for(let j=0;j<5;j++){
      const y=.164+.237*j;
      bar(y,.84,.036,2.348,'#493f3b');
      for(const z of [.856,2.223])bar(y,z,.044,z+.11,HOME.copper);
    }
    for(const z of [.851,2.362]){
      m.stem(at(0,z),at(1.305,z),.053,.056,HOME.oxide,M.metal,7);
      bar(.008,z-.18,.068,z+.127,HOME.copper);
    }
    bar(1.273,.838,.046,2.352,HOME.dark);
    m.stem(at(1.272,1.678),at(1.272,1.678,.175),.046,.062,HOME.copper,M.metal,7);
    m.stem(at(1.272,1.678,.174),at(1.02,1.678,.174),.051,.042,HOME.wood,M.plank,7);
  }
  function steamTools(m,o){
    const r=RM.hut10;
    if(!showLv(o.cut,r.lv)||(o.cut?.focus&&o.cut.focus!==r.id))return;
    const [,b,c,d]=r.r,z=Z[r.lv],heat=Math.min(1,o.fire??.6);
    if(heat>.08){
      m.pk(120);
      inFrame(m,r,()=>{
        const flame=Math.pow((heat-.08)/.92,.49)*(.923+.075*Math.sin((o.t||0)*4.8));
        const p=(x,y,h)=>[c-2.421+x,b+.938+y,z+h];
        const hot=dye(g3.hex('#562c24'),g3.hex('#f59353'),flame);
        vessel(m,p,[[.389,1.052],[.318,1.077,hot,M.glow],[0,1.043,hot,M.glow]],18);
      });
    }
    if(!o.dipper){
      const shelved=q=>inFrame(q,r,()=>{
        q.pk(120);
        const U=(x,y,h)=>[c-2.109+x,d-.704+y,z+h];
        vessel(q,(x,y,h)=>U(x,y+.094,h),[[.026,.583],[.148,.706,HOME.dark],[.158,.787,HOME.honey],
          [.163,.811,HOME.copper,M.metal],[.137,.817,HOME.ivory],[.118,.744,HOME.dark],[0,.723,'#89a5ac']],10);
        const at=f=>U(.085+.288*f,.162+.119*f,.751+1.29*f);
        q.stem(at(0),at(1),.039,.032,HOME.honey,M.plank,7);
        q.stem(at(.616),at(.932),.041,.048,HOME.dark,M.plank,7);
        for(const t of [.396,.589,.929])q.stem(at(t),at(t+.023),.046,.049,HOME.copper,M.metal,6);
      });
      if(g3.detail)g3.detail(m,'dipper-hut',shelved,120);
      else shelved(m);
    }
    m.pk(0);
  }
  // 在阀门的真实轴上车出黄铜件。轴线始终沿温室局部 +Y，转动房间不能把端盖留在世界坐标系。
  // 每一圈同时描述离轴距离、进深和接到这一圈的釉色，轴心收成一点。
  function gaugeSpindle(m,point,n,rings,turn=0){
    const yaw=RM.green.deg*D2R,ex=Math.cos(yaw),ey=Math.sin(yaw),up=2.83/1.155;
    const edge=([r,y],i)=>{
      const a=turn+i*2*Math.PI/n,[x,v,z]=point(y);
      return [x+ex*r*Math.cos(a),v+ey*r*Math.cos(a),z+up*r*Math.sin(a)];
    };
    let last;
    for(const row of rings){
      const circle=Array.from({length:n},(_,i)=>edge(row,i));
      if(last){
        for(let i=0;i<n;i++){
          const j=(i+1)%n;
          if(last.r)m.tri(last.p[i],circle[i],last.p[j],row[2],M.metal);
          if(row[0])m.tri(last.p[j],circle[i],circle[j],row[2],M.metal);
        }
      }
      last={r:row[0],p:circle};
    }
  }
  // 温室里调的就是这只手轮。盘上三档刻符与实际花期计算共用一个设定。
  // 嵌件是静态实体。回转时只动轮辐、配重、表针和窗扇。
  // 表座、轮辐和主角的掌心共享这组本地坐标。竖直单位与水平单位不同，
  // 只在换到世界坐标时缩放，柄绕一圈仍是圆而不是扁椭圆。
  function heatFrame(setting){
    const [u,v]=RM.green.c,a=RM.green.deg*D2R,c=Math.cos(a),s=Math.sin(a);
    const P=(x,y,h)=>[u+c*x-s*y,v+s*x+c*y,h];
    const k=2.83/1.155;
    const spin=-1.02*setting;
    const wheel=(t,r,y=0)=>P(.6+r*Math.cos(t),-4.343+y,3.23+k*r*Math.sin(t));
    const grip=y=>wheel(spin+.858,.39,y);
    return {spin,wheel,grip,k,P};
  }
  const heatGrip=setting=>heatFrame(setting).grip(.203);
  const heatAim=()=>[...lp('green',.639,-4.428),4.12];
  const heatDial=()=>[...lp('green',.60,-4.569),5.43];
  function heatingLink(m,setting,vent=true){
    const old=m.pick;
    m.pk(165);
    const {spin,wheel,grip,k,P}=heatFrame(setting);
    for(let i=0;i<4;i++){
      const t=spin+i*Math.PI/2;
      m.stem(wheel(t,.069),wheel(t,.39),.048,.057,HOME.clay,M.metal,5);
    }
    // 带皮垫的黄铜摇柄穿过轮圈。握住的小枣木把手与盘上的红叶针一起转。
    gaugeSpindle(m,grip,9,[
      [0,-.073],[.067,-.073,'#895538'],[.072,.081,'#ac693b'],[.054,.116,'#f1c37d'],
      [.054,.14,'#733731'],[.075,.202,'#854031'],[.079,.224,'#994838'],[.069,.251,'#b05b43'],
      [.048,.262,'#cb7c4b'],[.026,.262,'#8b4631'],[.019,.275,HOME.edge],[0,.275,HOME.copper]
    ],spin);
    const b=1.02*setting;
    const pt=(r,w,depth=0)=>P(.6+r*Math.sin(b)+w*Math.cos(b),-4.7+.119+depth,5.43+k*(r*Math.cos(b)-w*Math.sin(b)));
    // 叶尖指向符号根部，不挡住雪晶、日轮和嫩叶。
    const left=pt(.073,-.027),right=pt(.073,.027),tip=pt(.139,0),heel=pt(-.104,0);
    const rib=pt(.085,0,.015);
    m.tri(left,rib,tip,'#73342a',M.flat);
    m.tri(right,rib,tip,'#a1432b',M.flat);
    m.quad(left,right,pt(-.094,.019),pt(-.094,-.019),'#60342a',M.flat);
    m.stem(heel,pt(-.079,0),.028,.033,'#a66546',M.metal,7);
    gaugeSpindle(m,d=>pt(0,0,d),10,[
      [.043,-.029],[.043,.027,'#a56342'],[.034,.042,'#e8aa66'],
      [.023,.043,'#d99a5a'],[.019,.047,'#835035'],[0,.047,'#633933']
    ],-b);
    m.pk(old);
    if(vent)CITY?.glassTransom?.(m,setting);
  }
  // 表背的温包沿半个圆弯上来，接进上方的铜套。折线的各个拐角共用
  // 截面和法线；在玻璃房外绕行，也不会看见短管间的豁口或悬空接头。
  function thermalPipe(m){
    const {k,P}=heatFrame(0),a=RM.green.deg*D2R,c=Math.cos(a),s=Math.sin(a);
    const line=[[-4.884,5.43,0]];
    for(let i=0;i<=4;i++){
      const a=i*Math.PI/8;
      line.push([-4.929-.108*Math.sin(a),5.43+.108*k*(1-Math.cos(a)),a]);
    }
    for(let i=4;i<=8;i++){
      const a=i*Math.PI/8;
      line.push([-4.886-.151*Math.sin(a),6.616-.151*k*Math.cos(a),a]);
    }
    line.push([-4.723,6.616,Math.PI]);
    const previous=m.pick;
    m.pk(165);
    let last;
    const tri=(a,b,c)=>m.triN(a.p,b.p,c.p,a.n,b.n,c.n,a.tint,b.tint,c.tint,M.metal);
    for(const [y,z,b] of line){
      const wall=Array.from({length:7},(_,i)=>{
        const angle=i*2*Math.PI/7,x=Math.cos(angle),v=Math.sin(angle)*Math.sin(b),h=Math.sin(angle)*Math.cos(b);
        const n=[c*x-s*v,s*x+c*v,h];
        const tint=i===5?'#794334':i===1?'#bd8558':HOME.copper;
        return {p:P(.6+.026*x,y+.026*v,z+.026*k*h),n,tint};
      });
      if(last)for(let i=0;i<wall.length;i++){
        const j=(i+1)%wall.length;
        tri(last[i],last[j],wall[j]);
        tri(last[i],wall[j],wall[i]);
      }
      last=wall;
    }
    m.pk(previous);
  }
  function heatingMeter(m){
    const [u,v]=lp('green',.6,-4.7);
    if(PP.ATELIER?.has('castleThermoscope')){
      PP.ATELIER.draw(m,'castleThermoscope',u,v,5.43,.77,RM.green.deg*D2R,{pick:165});
    }
    // 两道铜套把仪表固定在阀杆上，背面的小管沿花架上行，在拱窗下接入支管。
    const old=m.pick;
    m.pk(165);
    const P=(x,y,z)=>[...lp('green',x,y),z];
    // 一体铸圈，前面接光，向下与内沿略深。几何缝与法线缝闭合。
    const a=RM.green.deg*D2R,c=Math.cos(a),s=Math.sin(a),k=2.83/1.155;
    const ring=[];
    for(let i=0;i<32;i++){
      const t=Math.PI*i/16,x=Math.cos(t),z=Math.sin(t);
      ring.push(Array.from({length:8},(_,j)=>{
        const w=j*Math.PI/4,r=.39+.058*Math.cos(w),nx=Math.cos(w)*x,ny=Math.sin(w);
        const p=P(.6+r*x,-4.343+.062*ny,3.23+k*r*z);
        const n=[nx*c-ny*s,ny*c+nx*s,Math.cos(w)*z];
        const color=['#ad5140','#d17655','#cd664d','#bf5038','#833b35','#733a35','#7a4033','#923734'][j];
        return {p,n,color};
      }));
    }
    const tri=(a,b,c)=>m.triN(a.p,b.p,c.p,a.n,b.n,c.n,a.color,b.color,c.color,M.metal);
    for(let i=0;i<ring.length;i++)for(let j=0;j<8;j++){
      const l=ring[i],r=ring[(i+1)%ring.length],h=(j+1)%8;
      tri(l[j],l[h],r[h]);tri(l[j],r[h],r[j]);
    }
    // 黄铜轴套与六角螺帽靠在辐条前，接头保留一圈氧化的冷光。
    const axis=y=>P(.6,y,3.23);
    gaugeSpindle(m,axis,24,[
      [.111,-4.409],[.151,-4.384,HOME.oxide],[.153,-4.312,'#954b31'],
      [.146,-4.27,'#bc7840'],[.133,-4.246,HOME.edge],[.102,-4.246,HOME.copper],
      [.096,-4.252,'#75402a'],[0,-4.252,'#4c342b']
    ]);
    gaugeSpindle(m,axis,6,[
      [.088,-4.263],[.089,-4.204,'#a66236'],[.077,-4.183,'#f4cc8a'],
      [.036,-4.183,'#c98a54'],[.031,-4.189,'#9b603c'],[0,-4.189,'#6a3d31']
    ],Math.PI/6);
    const post=z=>P(.6,-4.7,z);
    m.stem(post(3.37),post(4.637),.074,.074,HOME.copper,M.metal,9);
    m.stem(post(3.914),post(4.231),.101,.095,HOME.oxide,M.metal,9);
    m.stem(post(4.219),post(4.448),.093,.128,HOME.copper,M.metal,10);
    const foot=post(6.312),neck=post(7.36);
    m.stem(foot,neck,.047,.047,HOME.copper,M.metal,7);
    m.stem(foot,post(6.623),.088,.071,HOME.oxide,M.metal,8);
    m.stem(post(6.565),post(6.672),.09,.069,HOME.edge,M.metal,8);
    thermalPipe(m);
    const socket=CITY?.ventSocket?.();
    if(socket)m.stem(neck,socket,.047,.047,HOME.copper,M.metal,7);
    m.pk(old);
  }

  // 盆里的水只对正在发生的动作作出反应。波源跟脚底和巾边走，离开时波痕随人消退。
  // 直接并入城堡已有的动态批次，不增加贴图、单独计时器或持久粒子。
  function bathRipples(m,h,actor){
    const bath=actor?.bath,basin=h?.pr?.basin||h?.pr?.spot;
    if(!bath||!basin)return;
    const {u,v}=basin,z=h.waterLine,t=h.time,leave=h.state==='finish'||h.state==='backToPump',soak=h.state==='rub';
    const wet=bath.feet.filter(p=>p[2]<z&&Math.hypot(p[0]-u,p[1]-v)<1.614);
    if(!wet.length)return;
    const {sin,cos,PI,max,min}=Math,old=m.pick;
    m.pk(h.pr.id);
    const circle=(p,r,w,theta,col)=>{
      // 水面是 24 边形的内切盘。整段在水面上才能画，波纹不会爬上陶边。
      const edge=(a,k)=>{
        const d=r+.021*sin(5*a+3*h.t)+k;
        return [p[0]+d*cos(a),p[1]+d*sin(a),z+.021+.005*sin(2*a+h.t*7)];
      };
      const inside=e=>(e[0]-u)**2+(e[1]-v)**2<1.604**2;
      for(let i=0;i<3;i++){
        const a=theta+i*2*PI/3;
        let l=edge(a,0),b=l;
        for(let j=1;j<=11;j++){
          const angle=a+j*.151,weight=w*.79*sin(j*PI/11);
          const o=edge(angle,weight),q=edge(angle,-weight);
          if(inside(l)&&inside(b)&&inside(o)&&inside(q)){
            if(j!==11)m.tri(l,o,q,col,M.flat);
            if(j!==1)m.tri(l,q,b,col,M.flat);
          }
          l=o;b=q;
        }
      }
    };
    const depth=min(1,(z-wet[0][2])/.69);
    const landing=soak?max(0,t-.45):leave?.64-t:h.state==='soap'&&!h.soakedHere?max(0,t-.471):1;
    if(landing<.87){
      const p=wet[0],q=wet[1]||p;
      const c=[.5*(p[0]+q[0]),.5*(p[1]+q[1])];
      const w=depth*(1-landing/.87);
      circle(c,.244+1.67*landing,.054*w,.13,'#c9e5d8');
      circle(c,.127+1.16*landing,.034*w,1.18,'#b2d9d1');
    }
    const wetTime=soak?t:h.state==='soap'&&h.soakedHere?1.03+t:0;
    const [left,mid,right]=bath.hem;
    if(wetTime>.611&&wetTime<1.633){
      const k=min(1,max(0,(z+.037-min(left[2],right[2]))/.17));
      const weight=wetTime<.83?k:1-(wetTime-.83)/.803;
      if(weight>.003)circle(mid,.218+1.16*(wetTime-.611),.042*weight,wetTime,'#dcebdd');
    }
    // 出水时沿巾角下坠，落到水面才出现细圈。水滴不能从还没浸湿的毛巾上冒出来。
    const drip=h.state==='wring'?t:wetTime-.963;
    if(h.wet&&drip>=0&&drip<1.003){
      for(const [i,p]of [left,right,mid].entries()){
        const fall=(drip-.094*i)/.468;
        if(fall<0||fall>1.91||p[2]<z+.051||Math.hypot(p[0]-u,p[1]-v)>1.427)continue;
        const a=fall%1;
        if(a<.654){
          const y=z+(p[2]-z)*(1-(a/.654)**2);
          m.ball(p[0],p[1],y,.021,.074,'#cce8da',M.flat,3,5);
        }else{
          const f=(a-.654)/.346;
          circle(p,.081+.242*f,.021*(1-f),2*i,'#d6eadd');
        }
      }
    }
    m.pk(old);
  }
  // 返岛时先各做一件原本要在落地帧创建的室内摆件。沿用 detail 的版本、
  // 深度相位和容量。只准备只读顶点，不上传角色、不推进时钟和任何居民状态。
  // 未走完这几步也不影响交回操作，常态 dyn 始终按当前衣着和花期取真实部件。
  function warmLanding(i,o){
    if(!g3.detail)return true;
    const m=new Mesh();
    m.capturePet=()=>true;
    if(i===0)liftMotion(m,null,o.lift);
    else if(i<=6)cloakHook(m,o,i);
    else{
      const pots=o.pots();
      potContents(m,pots,i-7);
      return i-6>=pots.length;
    }
    return false;
  }
  function dyn(o) {
    const m = new Mesh(), t = o.t, cut = o.cut, focus=cut?.focus;
    m.capturePet=o.capturePet;
    if(!focus&&PP.DEW_KEEPER&&o.eye&&o.eye[2]<4.5&&o.eye[0]>16){
      const state=PP.DEW_KEEPER.read();
      PP.DEW_HOUSE?.dyn(m,o,state);
      PP.DEW_KEEPER_ART?.dyn(m,o,state);
      m.pk(0);
    }
    liftMotion(m,cut,o.lift,o.eye);
    if(!focus&&(!cut||cut.lv>RM.cockpit.lv))clockwork(m,o.hour??PP.env?.get?.()?.time?.hour??12);
    if(!focus&&showLv(cut,1)){
      m.pk(PK.mail);postFlag(m,PP.econ?.unread?.()||0);m.pk(0);
      const use=o.pumpAt;
      if(use?.dock&&['pump','pour'].includes(use.state)){
        m.pk(PK.tap);PP.PIER_PUMP.motion(m,use);m.pk(0);
      }else if(g3.detail)g3.detail(m,'pier-pump-rest',q=>PP.PIER_PUMP.motion(q,null),PK.tap);
      else{m.pk(PK.tap);PP.PIER_PUMP.motion(m,null);m.pk(0);}
    }
    playerCanvas(m,o);
    steamTools(m,o);
    cloakHook(m,o);
    if(!cut&&o.livePots){
      potContents(m,o.livePots);
      const t=o.thermostat||0;
      // 常驻仅三种档位，共用一批静态顶点。中途反向的临时姿态不占用缓存。
      if(m.capturePet&&g3.detail&&Number.isInteger(t))g3.detail(m,'heat-vent-'+t,q=>heatingLink(q,t),165,t);
      else heatingLink(m,t);
    }
    if(CAFE&&PP.COFFEE3D&&PP.FURN&&!o.teapot&&showLv(cut,RM[CAFE.room].lv)&&(!focus||focus===CAFE.room)){
      const r=RM[CAFE.room],z=Z[r.lv];
      const kettle=q=>inFrame(q,r,()=>{
        const t=new PP.FURN.TM(q,CAFE.u,CAFE.v,CAFE.r,z,FS);
        PP.COFFEE3D.build(t,{kettleOnly:true,teaPK:114});
      });
      if(PP.g3.detail)PP.g3.detail(m,'copper-kettle-hut',kettle,114);
      else kettle(m);
    }
    if(showLv(cut,1)&&(!focus||focus==='shed'))readyFirewood(m,o);
    if (showLv(cut,1) && (!focus || focus==='store')) {
      m.pk(152);
      const fire=Math.max(0,Math.min(1,o.fire??.6));
      const angle=1.254*Math.PI-fire*1.51*Math.PI;
      const meter=(a,w)=>{
        const y=a*Math.cos(angle)-w*Math.sin(angle),z=a*Math.sin(angle)+w*Math.cos(angle);
        return [...lp('store',2.953,-2.329+y),4.699+z*2.45];
      };
      m.tri(meter(-.066,-.024),meter(-.064,.024),meter(.17,0),'#8a3325',M.flat);
      if(o.grate||!PP.g3.detail)ironGrate(m,o.grate||0);
      else PP.g3.detail(m,'grate-shut',q=>ironGrate(q,0),152);
      for(let i=0; i<4 && fire>.002; i++){
        const phase=t*6.1+i*2.31, sway=.039*Math.sin(phase);
        const h=.337+.16*Math.sin(phase*.81)+Math.sqrt(fire)*(i===1?1.27:.979);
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
        const spark=(t*.967+i*.628)%1, drift=.144*Math.sin(phase*.624)*spark;
        if(fire>.14&&spark>.521)
          m.tri(hot(drift-.019,spark,true),hot(drift+.023,spark,true),hot(drift-.005,spark+.068,true),'#ffbb6c',M.glow);
      }
      m.pk(0);
    }
    if(o.cookingAt&&showLv(cut,1)&&(!focus||focus==='kitchen'))PP.COOKERY.draw(m,o.cookingAt);
    if (o.cooking && showLv(cut,1) && (!focus || focus==='kitchen')) {
      for(const y of [-1.919,-.961])for(let i=0;i<8;i++){
        const a=i*Math.PI/4,[x,v]=lp('kitchen',3.541+.361*Math.cos(a),y+.361*Math.sin(a));
        m.cyl(x,v,3.282,3.533+Math.sin(t*9+i*2.1)*.081,.057,.009,i%2?'#ffc572':'#f67c36',M.glow,4);
      }
    }
    drawLights(m,o);
    if (o.drag && PP.FURN && (!focus || focus===(o.drag.room||'living'))) inFrame(m, frameOf(o.drag.room || 'living'), () => PP.FURN.build(m, [o.drag], { S: FS, zOf: (it) => roomGround(it.room || 'living'), pinkBed: o.pinkBed, idx: () => -1 }));
    if(focus)return m;
    if(!cut&&CITY&&!o.under&&o.votive)votiveVisit(m,o.votive,t,o.eye);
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

    if (o.bob && showLv(cut, 1)) PP.AQUA?.bobber?.(m,o.bob,t,o);
    return m;
  }
  const FALL = CITY ? (([u, v]) => [u, v])(polarW(-8, 31)) : [50, 38]; // 东边的瀑布
  const DECK = { v1: DK.v1 };
  // 静态框架保留碰撞。只在改灯、换花或切换楼层时更新这批小网格。
  const outdoorFixtures = {};
  function fixture(id, [u,v], z, lv, name, kind, room) {
    outdoorFixtures[id] = {id,u,v,z,lv,name,kind,room};
  }
  LAMPS.forEach(([u,v], i) => fixture(PK.lamp+i, [u,v+.5], 5.1, 1, '路灯', 'street'));
  GAL_LAMPS().forEach(([u,v,z,id,lv]) => fixture(id, [u,v], z, lv, '回廊提灯', 'gallery'));
  for(const {id,nm,u,v,z} of PP.RAVINE?.wick||[])fixture(id,[u,v],z,0,nm,'trail');
  HUTS.forEach((r,i) => {
    const [a,b,c,d] = r.r, z = Z[r.lv];
    fixture(410+i, toW(r,a+.59,d+.49), z+6.55, r.lv, r.nm+'壁灯', 'wall', r.id);
    fixture(430+i, toW(r,c+.5,(b+d)/2), z+4.2, r.lv, r.nm+'花箱', 'flowers', r.id);
  });
  const bouquets = [
    ['#c75d59','#ffe5c4','#eeab65','#d98876','#e89f8c'],
    ['#ad5160','#cb7782','#fff1ce','#dc9293','#b9556a'],
    ['#758ab0','#c2c4e0','#9487bc','#eae3ee','#7792b3']
  ];
  // 窗台育着四簇错瓣花。靠外的老茎越过箱唇才下垂，朝里的一枝从座位上也看得见。
  // 箱内土面高于标记点 .03，外沿在 x+.26。转动小屋时所有点与法线一同变换。
  function windowGarden(m,x,y,z,colors,seed){
    const {sin,cos,PI}=Math,tau=PI*2,K=2.83/1.155;
    const cream=g3.hex('#fff2d5'),amber=g3.hex('#eaa04e'),straw=g3.hex('#ffe7a1');
    const tips=g3.hex('#a8bb71'),heart=g3.hex('#527650'),dark=g3.hex('#234c41');
    const young=g3.hex('#7d9959'),old=g3.hex('#3b6858'),wood=g3.hex('#694539');
    const blade=M.leaf;
    function stalk(a,b,w,col){
      m.stem(a,b,w,.772*w,col,blade,3);
    }
    const point=(a,r,t,h)=>[a[0]+r*cos(t),a[1]+r*sin(t),a[2]+K*h];
    // 掌状脉的叶片蓄水后向下卷。在叶柄两侧留下浅裂口，叶脉沿弧面逐渐变细。
    function leaf(at,angle,L,tilt,k,edge=false){
      const a=cos(angle),b=sin(angle),c=cos(tilt),s=sin(tilt);
      const R=H(seed+34,k),lean=.179*(R-.5),n=point3(-s*a,-s*b,c);
      const p=(u,v,w)=>{
        const d=L*(u*c-w*s),side=L*v;
        return [at[0]+a*d-b*side,at[1]+b*d+a*side,
          at[2]+K*L*(u*s+w*c)];
      };
      const root=dye(dark,heart,.416+.386*R),green=dye(edge?old:heart,tips,.114+.379*R);
      const bright=dye(green,tips,.314),vein=dye(tips,cream,.221);
      const crown=p(.341,0,.159),a0=point3(n[0]-.128*a,n[1]-.128*b,n[2]+.126);
      const ring=[],N=edge?12:10;
      for(let i=0;i<=N;i++){
        const f=i/N,q=(f-.5)*4.91,t=sin(PI*f);
        const wave=.957+(i%2?-.083:.056)+.061*H(i,k);
        const u=.336+cos(q)*wave*(.388+.258*t),v=sin(q)*wave*(.403+.069*t);
        const shade=point3(n[0]+.491*(a*(u-.21)-b*v),n[1]+.491*(b*(u-.21)+a*v),n[2]+.028);
        const w=.065-.193*v*v+lean*v+.046*(i%2)-.208*u*u;
        ring.push({p:p(u,v,w),n:shade,c:dye(root,i%2?green:bright,.379+.589*t)});
      }
      const q={p:at,n:a0,c:root};ring.push(q);ring.unshift(q);
      for(let i=1;i<ring.length;i++){
        const prev=ring[i-1],u=ring[i];
        m.triN(crown,prev.p,u.p,a0,prev.n,u.n,green,prev.c,u.c,blade);
      }
      for(const i of [N/2-1,N/2+1,N/2+3]){
        const v=ring[i],w=ring[i+1];
        const a=dye(crown,v.p,.948),b=dye(a,dye(crown,w.p,.948),.084);
        // 贴在折面上的近端嫩脉，末端缩进叶边。
        const d=dye(crown,b,.74);
        const e=dye(crown,v.p,.167);e[2]+=.006;
        const g=dye(crown,w.p,.148);g[2]+=.005;
        m.triN(e,g,d,a0,a0,v.n,vein,tips,v.c,blade);
      }
    }
    // 花面一侧向窗外，另一侧从屋里对着晨光。萼与花心同茎共点，不漂在茎顶。
    function flower(center,r,angle,rise,ink,k,open){
      const A=cos(angle),B=sin(angle),U=cos(rise),V=sin(rise);
      // 薄瓣两面的光由花冠顶面散入，不能沿向内的花梗采样到砖墙的遮蔽。
      const norm=point3(.263+.439*A*U,.537*B*U,.691+.548*V);
      const petal=dye(g3.hex(ink),cream,.083+.171*H(k,seed));
      const tip=dye(petal,cream,.461),base=dye(petal,wood,.398),glow=dye(amber,petal,.593);
      const P=(u,v,w)=>[center[0]+r*(-B*u+A*(U*w-V*v)),
        center[1]+r*(A*u+B*(U*w-V*v)),center[2]+r*K*(U*v+V*w)];
      const pollen=P(0,0,.266);
      const N=5;
      for(let j=0;j<N;j++){
        const t=tau*j/N+k*2.617,fold=.17+.19*H(k,j+61);
        const L=.846+.182*H(j,k)+.103*sin(t);
        const p=(f,d,z)=>P(L*f*cos(t+d),L*f*sin(t+d),z);
        const left=p(.586,-.748,fold),l=p(.929,-.397,fold+.019);
        const right=p(.621,.695,fold-.017),q=p(.924,.388,fold+.039);
        const top=p(1.037,.028,fold-.016+.091*H(k+68,j));
        const normal=point3(.226+.511*A*U+.291*(B*cos(t)+A*V*sin(t)),
          .572*B*U+.352*(-A*cos(t)+B*V*sin(t)),.606+.544*V-.311*U*sin(t));
        const mid=p(.477,-.061,.033);
        if(open){
          m.triN(center,left,mid,norm,normal,norm,base,tip,glow,blade);
          m.triN(mid,left,l,norm,normal,normal,petal,tip,petal,blade);
          m.triN(mid,l,top,norm,normal,normal,glow,petal,tip,blade);
          m.triN(mid,top,q,norm,normal,normal,glow,tip,petal,blade);
          m.triN(mid,q,right,norm,normal,normal,petal,petal,tip,blade);
          m.triN(mid,right,center,norm,normal,norm,glow,tip,base,blade);
        }else{
          m.triN(center,left,l,norm,normal,normal,glow,tip,petal,blade);
          m.triN(center,l,top,norm,normal,normal,base,petal,tip,blade);
          m.triN(center,top,q,norm,normal,normal,base,tip,petal,blade);
          m.triN(center,q,right,norm,normal,normal,glow,petal,tip,blade);
        }
        const e=P(.173*cos(t-PI/N),.173*sin(t-PI/N),.032);
        const f=P(.173*cos(t+PI/N),.173*sin(t+PI/N),.032);
        m.triN(e,f,pollen,norm,norm,norm,amber,amber,j%2?straw:cream,blade);
      }
    }
    for(let i=0;i<4;i++){
      const k=seed*13+i*3,R=H(k,43),rear=i===1||i===3&&seed%2;
      const base=[x+.086*(R-.11),y+(i-1.5)*.476+.119*(H(11,k)-.5),z+.011];
      const dir=rear?(i===1?1:-1)*(2.254+.77*R):(R-.5)*1.827;
      const joint=point(base,.037,dir,.132+.097*H(k,17));
      const reach=[.219,.352,.316,.232][i]+.233*(H(k,29)-.463);
      const crown=point(joint,.067+.088*H(k,27),dir+.39,reach);
      if(rear)crown[0]+=.144;
      stalk(base,joint,.024,dark);stalk(joint,crown,.016,heart);
      const side=H(k+2,18)>.41?1:-1;
      for(const d of [-1,1]){
        leaf(joint,d*(.532+.81*R),.279+.116*H(k,d),.324+.588*H(k+4,d),k+2*d);
        leaf(dye(joint,crown,.371),PI+d*(.724+.667*H(k,d)),.209+.056*R,
          .342+.478*H(k+8,d),k+19*d);
      }
      // 由土面向箱唇伸出的老枝。叶丛中穿出的长短不同，越过木边才转向下方。
      const turn=side*(.132+.393*R),T=H(k,93);
      const over=[x+.331+.061*T,y+(i-1.44)*.446+turn*.311,z+.107+.249*R];
      stalk(joint,over,.015,old);
      leaf(dye(joint,over,.596),turn+side*1.116,.273+.051*R,.078+.291*T,k+6);
      leaf(dye(joint,over,.417),turn-side*1.337,.242+.104*T,.133+.269*R,k+7);
      leaf(over,turn,.179+.204*T,-.423-.579*H(k+3,91),k+5,true);
      leaf(over,turn-1.482*side,.174+.103*H(k,44),-.529+.625*T,k+12,true);
      const tip=point(crown,.052,dir,.052);
      stalk(crown,tip,.012,young);
      flower(tip,.147+.042*R,dir,.564+.347*R,colors[i],k,true);
      for(const d of [-1,1]){
        const a=dir+1.577*d;
        const spot=point(crown,.129+.05*H(k,d),a,-.037+.027*d);
        stalk(crown,spot,.009,young);
        flower(spot,.092+.032*H(d,k),dir+1.154*d,.467+.391*H(k,d),d<0?colors[4]:colors[i],k+d,false);
      }
    }
  }
  // 不动原有灯位。磨砂玻璃逐面嵌入六根铁骨，底座上是琥珀色灯芯，罩口压着烟影。
  function streetPane(m,u,v,z,off){
    const mat=off?M.metal:M.glow;
    const color=(a,h,t)=>dye(g3.hex(a),g3.hex(h),t);
    const radius=y=>.244*(.96+.155*(y+.41)/.82)-.012;
    const pt=(i,y)=>{
      const a=i*Math.PI/3,d=radius(y);
      return [u+d*Math.cos(a),v+d*Math.sin(a),z+y];
    };
    for(let i=0;i<6;i++){
      const ang=(i+.5)*Math.PI/3,front=.5-.5*Math.sin(ang-.34);
      const N=point3(Math.cos(ang),Math.sin(ang),-.092);
      const rows=[-.382,-.237,-.046,.213,.372];
      const glass=off?['#514a42','#65706e','#7f8780','#89938d','#534e45']:
        ['#916343','#d69553','#ffda88','#e1b77b','#93654b'];
      const inside=off?'#b4b2a5':'#fff0ba';
      const edge=(k,j)=>color(glass[k],inside,(k<1||k===4?.066:.114)+.227*front+.054*j);
      for(let k=1;k<rows.length;k++){
        const l=rows[k-1],h=rows[k],a=pt(i,l),b=pt(i+1,l),c=pt(i+1,h),d=pt(i,h);
        const A=edge(k-1,0),B=edge(k-1,1),C=edge(k,1),D=edge(k,0);
        m.triN(a,b,c,N,N,N,A,B,C,mat);m.triN(a,c,d,N,N,N,A,C,D,mat);
      }
    }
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
      } else if (kind==='street') {
        streetPane(m,u,v,z,off);
      } else if (kind==='wall') {
        m.cyl(u,v,z-.37,z+.38,.161,.185,off?'#524e47':'#ffd18a',mat,8);
      } else if (kind==='gallery'||kind==='trail') {
        // 沿静态六根灯骨的内侧嵌入玻璃，不能再让中部鼓肚穿出框线。上沿略暗，脚下泛琥珀色。
        const glass=(lo,hi,col)=>{
          const radius=h=>.214*(.96+.155*(h+.347)/.694)-.008;
          m.cyl(u,v,z+lo,z+hi,radius(lo),radius(hi),col,mat,6,false);
        };
        glass(-.324,-.233,off?'#564d42':'#d9934c');
        glass(-.233,.207,off?'#65605b':'#f5c375');
        glass(.207,.324,off?'#4a4641':'#e9ac5b');
      } else {
        const col=off?'#524e47':'#f2c070';
        m.cyl(u,v,z-.35,z,.16,.24,col,mat,8,false);
        m.cyl(u,v,z,z+.35,.24,.16,col,mat,8,false);
      }
    }
    return m;
  }
  // 星环亭东移，西侧角楼与码头仍留出页边。离线楼层纸、缩略图和点击换算共用。
  const HOME_ATLAS=Object.freeze([[4,4,50,50],[-12,-16,72,68],[-7,-8,55,54],[-7,-8,55,54]].map(Object.freeze));
  // 不把楼梯、沿岸、飞行器和传送桥统称为「室外」。几何判断沿用建筑实际的半径和朝向。
  function precinct(u,v,lv,z){
    const dx=u-TC[0],dy=v-TC[1],r=Math.hypot(dx,dy);
    if(lv===0){
      const R=PP.RAVINE,L=R.home;
      // 两片错开的岩舌都投影到萤石泉上；先用与脚下判定相同的高度、边缘余量分层。
      // 不知道脚高的旧平面查询仍按谷底图查找，不能把泉边同一位置也改成听风岩。
      if(Number.isFinite(z)){
        const lip=r<6.15&&R.outcrop(u,v,z,.35);
        if(lip)return lip.frame.nm;
        if(z>=Z[0]-1){
          if(stairLanding(0,u,v))return '沿崖石阶';
          if(r>=RAMPS[0].r0&&r<RAMPS[0].edge){
            const foot=floor0(u,v);
            if(foot==null||z>foot+1)return '沿崖石阶';
          }
          if(r<RAMPS[0].r0)return '雾岬林谷';
        }
        if(u>7.1&&u<16.96&&Math.abs(dy)<1.27&&z<Z[0]-1)return '西壁隘口';
      }
      if(Math.abs(u-L.x)<L.half&&Math.abs(v-L.y)<L.wide)return '采露人小屋';
      if(r<R.yonder(Math.atan2(dy,dx))-.26)return r<4.34?'萤石泉':'谷底石滩';
      if(dx>11.48&&dy< -2.68)return '迎雾坡';
      if(dx>11.73&&dy>3.27)return '露水苗圃';
      return dy>4.21&&r>7.1?'南坡林道':'雾岬林谷';
    }
    if(r<RAMPS[0].edge)return '沿崖石阶';
    if(r<=GAL[lv]+.34)return lv===1?'崖顶环廊':lv===2?'书房回廊':'月台回廊';
    if(lv!==1)return lv===2?'观鸟露台':'阁顶露台';
    const gate=GATEI,berth=PP.AIRWAYS?.get(null)?.berth;
    if(gate){
      if(Math.hypot(u-gate.c[0],v-gate.c[1])<=gate.r+.35)return '星环亭';
      const d=dx*GD[0]+dy*GD[1];
      if(d>GAL[1]&&Math.abs(dx*GD[1]-dy*GD[0])<2.53)return d>=gate.R0-1.53?'东桥':'东桥石巷';
    }
    if(berth&&Math.hypot(berth.u-u,berth.v-v)<4.572)return '风隼艇泊位';
    if(u<19.8&&v>38.386)return u>14.82&&v<47.31?'花房连廊':'西岬花径';
    if(v<13.32&&u>30.39)return '北岸工坊';
    if(v<13.32&&u>17)return '林间泉';
    return u<17?'西岸林地':v>38?'南岸花园':v<15?'北岸林地':'东岸庭园';
  }
  PP.FORT = { bedLevel, bedRise, warmLanding, groveSites, forage, aquaBounds, HOME_ATLAS, bathRipples, softPillow, galleryPlan, galleryLip, wallProfile, precinct, trough, CAFE, SPYGLASS, heatGrip, heatAim, heatDial, furnitureMesh, outdoorFixtures, fixedLamps, fixtureMesh, finishes, waterStock, solveHabitats, hasHabitats:v=>habitatCache.has(v), retainHabitats, aquaReset, aquaState: () => ({...habitatStats,ready:!!aquaPaths,habitats:aquaPaths?aquaPaths.length:0,poses:aquaFrame.map(q=>({...q}))}), GATEI, gateVista, WORKSHOP, SHRINE, GAL_LAMPS, LIFT, LAKE, inLake, wallSpans, HEARTH, POOL_L, pondFrame: () => null, lightBoxes, switches, SW_PK, nightLamp, _tree: (m, o, u, v, z, h, seed, l) => tree(m, o, u, v, z, h, seed, l), roomH, joinRuns, FALL, MODS, MD, inMod, mailStand, tapStand, toW, toL, frameOf, rectObs, wBox, Z, NAME, WH, FS, DECK, CEN, inDeck, ROOMS, RM, OPEN, PASS, ENTRIES, RAMPS, PLOTS, PS, POOL, FISH, BOB, HIVES, MAILB, TAP, LAMPS, SLOTS, BALLOON, NEST, GPOTS, FIX, PK, AREA, WING_ROOTS, build, dyn, roomAt, roomLv, roomGround, floorAt, inRoom, bbox, C, shade };
  (window.PP.geometryModules ||= {}).fort=loadFort;
})();
