// 小岛视图 = 一整座浮空浮岛（模型 fort.js，引擎 isle3d.js）。这里是玩法：
//   外部视角：整座浮岛；点任何一扇门 → 剖切进那一层（同一个模型，上面拿掉、朝镜头的墙压矮），能转能缩放
//   宠物在“世界坐标”里走路：一层一层的地板、墙上的门洞、楼梯塔里的楼梯；室内室外用同一套寻路
//   鼠标指到的东西按模型精确判定（拾取），鼠标变成对应的手型
(function () {
  const PP = (window.PP = window.PP || {});
  const U = PP.U, G = PP.G, A = PP.ACTIONS, g3 = PP.g3, F = PP.FORT, FURN = PP.FURN;
  FURN.setScale(F.FS);
  const { Z, POOL, FISH, BOB, MAILB, TAP, LAMPS, SLOTS, NEST, GPOTS, PK, CEN, ROOMS, RM } = F;
  const SLOT_NAME = ['田边', '信箱旁', '花房门口', '池子东边', '池子西边', '池子前面'];
  const S = () => G.save.settings, E = () => PP.econ.E();
  let fview={isleYaw:0,islePitch:45,zoom:1};
  const shot=()=>fedit?fview:S();
  let fedit = false, fsel = -1, fdrag = null, fbar = null, cbar = null;
  let fp = null; // 第一人称
  let focus = null; // 详细视图：只看一个房间（房间 id），镜头推近、别的都不画
  let L = null, cut = null, hover = null, dirtyK = 0, smoke = [], cooking = false, mark = null, drops = [], flash = 0, press = null, rips = [];
  const cast3d=g3?.actorBatch?.();
  let meshes = {}, dynMesh = null, glOK = true, lastScenes = null, lastLO = null;
  const mir = () => !!(G.save && S().isleMirror), org = () => (bnd() || { org: [0, 0] }).org;
  // 俯仰角：可以转到底下看浮岛的底部；水平附近（看不出前后）跳过
  const pitchOK = (v) => { v = U.clamp(v, -72, 80); return Math.abs(v) < 10 ? (v < 0 ? -10 : 10) : v; };
  const cam = () => { if (!G.save) return { c: 1, s: 0, A: 1, B: 1, yaw: 0 }; const y = +shot().isleYaw || 0, ph = pitchOK(+shot().islePitch || 45) * Math.PI / 180; return { c: Math.cos(y), s: Math.sin(y), A: Math.SQRT2 * Math.sin(ph), B: Math.SQRT2 * Math.cos(ph), yaw: y }; };
  const rotUV = (u, v, k = cam()) => { const du = u - CEN[0], dv = v - CEN[1]; return [du * k.c - dv * k.s + CEN[0], du * k.s + dv * k.c + CEN[1]]; };
  const depth = (u, v) => { const r = rotUV(u, v); return r[0] + r[1]; };
  const IWf = () => (bnd() || { IW: 200 }).IW, IHf = () => (bnd() || { IH: 200 }).IH;
  const cx = (u, v) => { const k = cam(), [ru, rv] = rotUV(u, v, k), x = org()[0] + 2 * (ru - rv); return mir() ? IWf() - x : x; }, cy = (u, v, z = 0) => { const k = cam(), [ru, rv] = rotUV(u, v, k); return org()[1] + ((ru + rv) * k.A - z * k.B); };
  // 剖切：朝镜头的方向（世界坐标）
  const cutO = () => {
    if(cut==null||fp)return null;
    // 静态壳体、动态帘子和灯具都用缓存键对应的同一个切面。
    const k=cam();
    if(focus){
      const step=Math.PI/12,a=Math.round(k.yaw/step)*step,c=Math.cos(a),s=Math.sin(a);
      const axis=v=>Math.abs(v)<1e-6?0:v;
      return {lv:cut,vu:axis(c+s),vv:axis(c-s),low:.3,focus};
    }
    return {lv:cut,vu:k.c+k.s>0?1:-1,vv:k.c-k.s>0?1:-1,low:2.2,focus:null};
  };
  const quad = () => { const k = cam(); return (k.c + k.s > 0 ? 1 : 0) + (k.c - k.s > 0 ? 2 : 0); };
  // 外面的画框：按整座浮岛（外部）算，进屋剖切时画框不跳
  let bndC = null, extPos = null, extKey = '';
  // 详细视图的画框：按这个房间（连墙、到屋顶）算
  let fbC = null;
  function bndFocus() {
    const r = RM[focus], k = cam(), key = [focus, k.yaw.toFixed(3), k.A.toFixed(3)].join('|'); if (fbC && fbC.key === key) return fbC;
    const z0 = Z[r.lv] - 1.5, z1 = Z[r.lv] + F.roomH(r) + 1, pts = [];
    if (r.c) for (let a = 0; a < 6.28; a += 0.4) pts.push([r.c[0] + Math.cos(a) * (r.c[2] + 1), r.c[1] + Math.sin(a) * (r.c[2] + 1)]);
    else { const [a, b, c, d] = r.r; for (const q of [[a - 1, b - 1], [c + 1, b - 1], [a - 1, d + 1], [c + 1, d + 1]]) pts.push(r.rot ? F.toW(r, ...q) : q); }
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const [u, v] of pts) for (const z of [z0, z1]) { const du = u - CEN[0], dv = v - CEN[1], ru = du * k.c - dv * k.s + CEN[0], rv = du * k.s + dv * k.c + CEN[1], X = 2 * (ru - rv), Y = (ru + rv) * k.A - z * k.B; x0 = Math.min(x0, X); x1 = Math.max(x1, X); y0 = Math.min(y0, Y); y1 = Math.max(y1, Y); }
    return (fbC = { key, IW: Math.ceil(x1 - x0 + 8), IH: Math.ceil(y1 - y0 + 6), org: [-x0 + 4, -y0 + 3] });
  }
  function bnd() { if (focus && RM[focus]) return bndFocus(); return bndExt(); }
  // 详细视图里放大多少倍：让画框和看整座浮岛时差不多大
  function focusK() { if (!focus || !RM[focus]) return 1; const e = bndExt(), f = bndFocus(); return e && f ? U.clamp(Math.min(e.IW / f.IW, e.IH / f.IH), 1, 8) : 1; }
  function bndExt() {
    if (!extPos) return null; const k = cam(), key = [k.yaw.toFixed(3), k.A.toFixed(3), extKey].join('|');
    if (bndC && bndC.key === key) return bndC;
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; const P = extPos;
    for (let i = 0; i < P.length; i += 3) { const du = P[i] - CEN[0], dv = P[i + 1] - CEN[1], ru = du * k.c - dv * k.s + CEN[0], rv = du * k.s + dv * k.c + CEN[1], X = 2 * (ru - rv), Y = (ru + rv) * k.A - P[i + 2] * k.B; if (X < x0) x0 = X; if (X > x1) x1 = X; if (Y < y0) y0 = Y; if (Y > y1) y1 = Y; }
    y0 -= 13; y1 += 8; // 给树梢、烟和下垂的细根都留出画幅。
    return (bndC = { key, IW: Math.ceil(x1 - x0 + 8), IH: Math.ceil(y1 - y0 + 4), org: [-x0 + 4, -y0 + 2] });
  }
  function want() { const s = G.save && S(); return !!(s && s.mode === 'mini' && s.isle && !s.taskbar); }
  const env = () => PP.env.get(), season = () => (PP.season ? PP.season() : 'summer'), phase = () => env().time.phase, night = () => phase() === 'night', wfx = () => {
    const raw=env().fx,id=destId();
    if(!id||!PP.WEATHER3D)return raw;
    const {rain,flakes}=PP.WEATHER3D.climate(id,raw);
    if(id==='undergrove'||id==='cave')return {rain:0,snow:0,wind:0,cloud:0,storm:false,dark:0};
    if(id==='desert')return {...raw,rain:0,snow:0,storm:false,dark:0,cloud:Math.min(.35,raw.cloud||0)};
    return {...raw,rain,snow:flakes,storm:!!raw.storm&&rain>0};
  };
  const snowy = () => season() === 'winter' || wfx().snow > 0.3, tripping = () => G.all.some((p) => p.d.trip);
  const today = () => new Date().toDateString();
  // 浮岛的“身体”：锅炉的柴（0~100）。柴够，翅膀扇得有劲、有热水、花房暖和；没柴了慢慢扇，洗澡水是凉的
  // 时间消耗在 ECO.advance 统一结算，看灯、靠近房间和换镜头不会再烧一份柴。
  const fort = () => E().fort ||= {fuel:70,t:Date.now(),egg:''};
  const power = () => { const f = fort().fuel; return f <= 0 ? 0.08 : 0.25 + 0.75 * Math.min(1, f / 60); };

  // ---------- 地面：每层的地板、墙（门洞）、陈设、家具 ----------
  const furnObs = () => FURN.layout(E()).filter((it) => !FURN.D[it.f].walk && (fdrag ? it !== fdrag.it : true)).flatMap((it) => F.rectObs(F.frameOf(it.room || 'living'), F.roomLv(it.room || 'living'), FURN.rect(it, 0.3)));
  const extraObs = () => furnObs().concat((E().isleDeco || []).map((id, i) => (id && SLOTS[i] ? [1, 'c', SLOTS[i][0], SLOTS[i][1], id === 'lampPost' ? 0.4 : 1.5] : null)).filter(Boolean));
  const AREA = { z: Z, inF: F.AREA.inF, ramps: F.AREA.ramps, obst: () => F.AREA.obst(extraObs()), solid: () => F.AREA.solid(extraObs()) };
  const area = () => AREA;
  const Zf = (a, lv) => a.z[lv];
  const rampT = (r, u, v) => (r.spiral ? 0 : U.clamp(((r.axis === 'u' ? u : v) - r.lo) / (r.hi - r.lo), 0, 1));
  /* 螺旋楼梯（树心里的）：沿着弧线的一串点，每个点带自己的高度；两头是树干外面门口的一点 */
  const spPt = (r, f) => { const ang = r.ang0 + (r.ang1 - r.ang0) * f, rr = (r.r0 + r.r1) / 2; return { u: r.cu + Math.cos(ang) * rr, v: r.cv + Math.sin(ang) * rr, z: Z[r.a] + (Z[r.b] - Z[r.a]) * f }; };
  function rampArc(r, up) { if (!r.spiral) return []; const n = 30, out = [up ? r.landA : r.landB]; for (let k = 0; k <= n; k++) out.push(spPt(r, up ? k / n : 1 - k / n)); out.push(up ? r.landB : r.landA); return out.map((q) => ({ u: q.u != null ? q.u : q[0], v: q.v != null ? q.v : q[1], z: q.z != null ? q.z : Z[up ? (q === r.landA ? r.a : r.b) : (q === r.landB ? r.b : r.a)] })); }
  const endsRaw = (S2) => { if (S2.spiral) return [S2.doorA, S2.doorB]; const mid = S2.axis === 'u' ? (S2.v0 + S2.v1) / 2 : (S2.u0 + S2.u1) / 2; return S2.axis === 'u' ? [[S2.lo, mid], [S2.hi, mid]] : [[mid, S2.lo], [mid, S2.hi]]; };
  const GS = 0.5, GN = 184, G0 = -20; // 包括西北传送门岛（门在 v=-15 附近），桥、门前和阳台都要进寻路图
  const gi = (u) => Math.round((u - G0) / GS), gu = (i) => i * GS + G0;
  let grids = {}, cells = {};
  function grid(a) {
    const key = 'f' + dirtyK;
    if (grids.key !== key) { grids = { key }; cells = {}; }
    if (grids.g) return grids.g;
    const g=PP.HOME_GRID.copy(extraObs());
    return (grids.g = g);
  }
  const free = (a, u, v, lv) => { const i = gi(u), j = gi(v); return i >= 0 && j >= 0 && i < GN && j < GN && !!(grid(a)[lv] || [])[j * GN + i]; };
  function nearFree(a, u, v, lv) {
    if (free(a, u, v, lv)) return [u, v];
    const g = grid(a)[lv], i0 = gi(u), j0 = gi(v); let best = null, bd = 1e9;
    for (let r = 1; r < 60 && (!best || r * GS < bd + 1); r++) for (let j = j0 - r; j <= j0 + r; j++) for (let i = i0 - r; i <= i0 + r; i++) { if (Math.max(Math.abs(i - i0), Math.abs(j - j0)) !== r || i < 0 || j < 0 || i >= GN || j >= GN || !g[j * GN + i]) continue; const d = Math.hypot(gu(i) - u, gu(j) - v); if (d < bd) { bd = d; best = [gu(i), gu(j)]; } }
    return best || [u, v];
  }
  // 连续步行不跳过短暂擦过的格子。经过格角时，两旁都必须能让身体通过。
  function los(a,lv,p,q) {
    const g=grid(a)[lv],dx=q[0]-p[0],dy=q[1]-p[1],sx=Math.sign(dx),sy=Math.sign(dy);
    let x=gi(p[0]),y=gi(p[1]);
    const ex=gi(q[0]),ey=gi(q[1]);
    if(!g||Math.min(x,y,ex,ey)<0||Math.max(x,y,ex,ey)>=GN||!g[y*GN+x])return false;
    const du=sx?GS/Math.abs(dx):Infinity,dv=sy?GS/Math.abs(dy):Infinity;
    let ax=sx?(gu(x)+sx*.5*GS-p[0])/dx:Infinity,ay=sy?(gu(y)+sy*.5*GS-p[1])/dy:Infinity;
    while(x!==ex||y!==ey){
      if(y===ey||x!==ex&&ax<ay-1e-10){x+=sx;ax+=du;}
      else if(x===ex||ay<ax-1e-10){y+=sy;ay+=dv;}
      else{
        if(!g[y*GN+x+sx]||!g[(y+sy)*GN+x])return false;
        x+=sx;y+=sy;ax+=du;ay+=dv;
      }
      if(!g[y*GN+x])return false;
    }
    return true;
  }
  function pathIn(a, lv, s, t) {
    s = nearFree(a, s[0], s[1], lv); t = nearFree(a, t[0], t[1], lv);
    if (los(a, lv, s, t)) return [t];
    const g = grid(a)[lv], si = gi(s[0]) + gi(s[1]) * GN, ti = gi(t[0]) + gi(t[1]) * GN;
    const cost = new Float32Array(GN * GN).fill(1e9), from = new Int32Array(GN * GN).fill(-1), fsc = new Float32Array(GN * GN), inOpen = new Uint8Array(GN * GN), open = [si]; cost[si] = 0; inOpen[si] = 1; const hh = (k) => Math.hypot((k % GN) - (ti % GN), Math.floor(k / GN) - Math.floor(ti / GN));
    fsc[si] = hh(si); let found = false, guard = 0, bestN = si, bestH = hh(si);
    while (open.length && guard++ < 40000) {
      let bi = 0; for (let k = 1; k < open.length; k++) if (fsc[open[k]] < fsc[open[bi]]) bi = k;
      const c = open[bi]; open[bi] = open[open.length - 1]; open.pop(); inOpen[c] = 0; if (c === ti) { found = true; break; } { const h0 = hh(c); if (h0 < bestH) { bestH = h0; bestN = c; } }
      const ci = c % GN, cj = Math.floor(c / GN);
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { if (!di && !dj) continue; const ni = ci + di, nj = cj + dj; if (ni < 0 || nj < 0 || ni >= GN || nj >= GN) continue; const n = nj * GN + ni; if (!g[n] || (di && dj && (!g[cj * GN + ni] || !g[nj * GN + ci]))) continue; const nc = cost[c] + (di && dj ? 1.414 : 1); if (nc < cost[n]) { cost[n] = nc; from[n] = c; fsc[n] = nc + hh(n); if (!inOpen[n]) { open.push(n); inOpen[n] = 1; } } }
    }
    const end = found ? ti : bestN; if (end === si) return [];
    const raw = []; for (let c = end; c !== -1 && c !== si; c = from[c]) raw.unshift([gu(c % GN), gu(Math.floor(c / GN))]);
    if(found&&Math.hypot(t[0]-gu(gi(t[0])),t[1]-gu(gi(t[1])))>.0001)raw.push(t);
    if(Math.hypot(s[0]-gu(gi(s[0])),s[1]-gu(gi(s[1])))>.0001)raw.unshift([gu(gi(s[0])),gu(gi(s[1]))]);
    const out = []; let cur = s, k = 0;
    while (k < raw.length) { let far = k; for (let q = raw.length - 1; q > k; q--) if (los(a, lv, cur, raw[q])) { far = q; break; } out.push(raw[far]); cur = raw[far]; k = far + 1; }
    return out;
  }
  function route(a, from, to) {
    const prev = { [from]: null }, q = [from];
    while (q.length) { const c = q.shift(); if (c === to) break; for (const r of a.ramps) { const n = r.a === c ? r.b : r.b === c ? r.a : null; if (n != null && !(n in prev)) { prev[n] = [c, r]; q.push(n); } } }
    const out = []; let c = to; while (prev[c]) { out.unshift([prev[c][1], c]); c = prev[c][0]; } return out;
  }
  const rampEnds = (r) => { if (r.spiral) return [r.doorA, r.doorB]; const mid = r.axis === 'u' ? (r.v0 + r.v1) / 2 : (r.u0 + r.u1) / 2, sg = Math.sign(r.lo - r.hi), P = (e, s) => (r.axis === 'u' ? [e + s * 0.9, mid] : [mid, e + s * 0.9]); return [P(r.lo, sg), P(r.hi, -sg)]; };
  function plan(a, ip, u, v, lv) {
    const pts = []; let cur = [ip.u, ip.v], cl = ip.lv;
    if (cl !== lv) for (const [r, to] of route(a, cl, lv)) {
      const [lo, hi] = rampEnds(r), [en, ex] = to === r.b ? [lo, hi] : [hi, lo];
      for (const q of pathIn(a, cl, cur, en)) pts.push({ u: q[0], v: q[1], lv: cl });
      for (const q of rampArc(r, to === r.b)) pts.push({ u: q.u, v: q.v, z: q.z, lv: to, ramp: r }); // 螺旋楼梯：沿着弧线一圈圈走
      pts.push({ u: ex[0], v: ex[1], lv: to, ramp: r.spiral ? null : r }); cur = ex; cl = to;
    }
    if (cl === lv) for (const q of pathIn(a, cl, cur, [u, v])) pts.push({ u: q[0], v: q[1], lv: cl });
    return pts;
  }

  // ---------- 位置、缩放 ----------
  function safeB() { let b = G.H - (document.body.classList.contains('web') ? 44 : 0); try { const sc = window.screen; if (sc && sc.availHeight) { const v = (sc.availTop || 0) + sc.availHeight - (window.screenY || 0); if (v > 200 && v < b) b = v; } } catch (e) {} return b; }
  PP.safeB = safeB;
  // 缩放不再被屏幕大小卡住：放大到比屏幕还大时，浮岛框伸出屏幕外，只渲染看得见的那一块（像放大镜），拖动空白处平移
  const ZMIN = 1.4, ZMAX = 18, Z0 = 3;
  function zoomOf(){
    const chosen=+(G.save&&S().isleZ);
    if(chosen || focus)return U.clamp(chosen||Z0,ZMIN,ZMAX);
    // 新存档优先看见完整浮岛，手动缩放与平移仍按玩家保存的数值。
    return U.clamp(Math.min(Z0,(G.W-8)/IWf(),(safeB()-8)/IHf()),ZMIN,ZMAX);
  }
  function layout() {
    if (!extPos) ensureExt();
    const sb=safeB(),desk=fedit&&PP.INTERIOR.geometry(G.W,sb);
    const u=desk?Math.min(desk.ww/IWf(),desk.hh/IHf())*fview.zoom:zoomOf()*focusK(),
      w=Math.round(IWf()*u),h=Math.round(IHf()*u),pos=G.save&&S().islePos;
    let x1 = pos ? pos.x * G.W : G.W - 4, y1 = pos ? pos.y * sb : sb - 2;
    x1 = U.clamp(x1, Math.min(w + 2, G.W - 2), Math.max(w + 2, G.W - 2)); y1 = U.clamp(y1, Math.min(h + 2, sb - 2), Math.max(h + 2, sb - 2));
    if(desk){x1=desk.x+(desk.ww+w)/2;y1=desk.y+(desk.hh+h)/2;}
    L = { u, x0: Math.round(x1 - w), y0: Math.round(y1 - h), x1: Math.round(x1), y1: Math.round(y1), w, h };
    // 看得见的那一块（屏幕坐标）
    L.vx0 = Math.max(0, L.x0); L.vy0 = Math.max(0, L.y0); L.vx1 = Math.min(G.W, L.x1); L.vy1 = Math.min(G.H, L.y1); L.vw = Math.max(1, L.vx1 - L.vx0); L.vh = Math.max(1, L.vy1 - L.vy0);
    /* 第一人称全屏（F）：画面铺满整个屏幕 */
    if (fp && S().fpFull) { L.vx0 = 0; L.vy0 = 0; L.vx1 = G.W; L.vy1 = sb; L.vw = G.W; L.vh = sb; }
    /* 第一人称小窗口：拖边框自由缩放（0.37），大小记在 fpBox（占屏幕的比例） */
    else if (fp && S().fpBox) { const b = S().fpBox; L.vx0 = Math.round(U.clamp(b.x0, 0, 0.95) * G.W); L.vy0 = Math.round(U.clamp(b.y0, 0, 0.95) * sb); L.vx1 = Math.round(U.clamp(b.x1, b.x0 + 0.05, 1) * G.W); L.vy1 = Math.round(U.clamp(b.y1, b.y0 + 0.05, 1) * sb); L.vw = Math.max(160, L.vx1 - L.vx0); L.vh = Math.max(120, L.vy1 - L.vy0); L.vx1 = L.vx0 + L.vw; L.vy1 = L.vy0 + L.vh; }
    // 小窗不一定在桌面正中。通知锚定可见视口，和地图、准星使用同一坐标系。
    if(fp){
      const css=document.documentElement.style;
      css.setProperty('--roam-notice-x',Math.round(L.vx0+L.vw*.5)+'px');
      css.setProperty('--roam-notice-bottom',Math.round(G.H-L.vy1+U.clamp(L.vh*.096,25,96))+'px');
      css.setProperty('--roam-notice-width',Math.max(110,L.vw-20)+'px');
    }
    if(desk)fbPlace();
    const rs = document.documentElement.style; rs.setProperty('--isk', U.clamp(u / Z0, 0.4, 2.6).toFixed(3)); rs.setProperty('--isR', Math.max(4, G.W - L.x1) + 'px'); rs.setProperty('--isB', Math.max(4, G.H - L.y0 + 6) + 'px');
    try { if (cbar) setTimeout(cBar, 0); else if (tagsEl) setTimeout(placeTags, 0); } catch (e) {}
    return L;
  }
  const sx = (x) => L.x0 + x * L.u, sy = (y) => L.y0 + y * L.u;
  const scrU = (u, v) => sx(cx(u, v)), scrV = (u, v, z = 0) => sy(cy(u, v, z));
  function toUV(x, y, z) {
    const k = cam(); let X = (x - L.x0) / L.u; if (mir()) X = IWf() - X; X = X - org()[0]; const Y = ((y - L.y0) / L.u - org()[1] + z * k.B) / k.A;
    const ru = (Y + X / 2) / 2, rv = (Y - X / 2) / 2, du = ru - CEN[0], dv = rv - CEN[1];
    return [du * k.c + dv * k.s + CEN[0], -du * k.s + dv * k.c + CEN[1]];
  }
  const HALL_OUT = { u: 25, v: 49.5, lv: 1 }; // 门厅南门外面的码头（客人、出门回来的伙伴都从码头上岸）
  function groundY() { if (!L) layout(); return Math.round(scrV(HALL_OUT.u, HALL_OUT.v, 0)); }
  function zone() { if (!L) layout(); return [L.vx0 + 4, L.vx1 - 4]; }
  const start = () => HALL_OUT;
  function setIp(p, u, v, lv) { const a = area(); lv = a.z[lv] != null ? lv : 1; p.ip = { u, v, lv, z: Zf(a, lv) }; p.isleLv = lv; p.x = scrU(u, v); }
  /* 0.42：现在人在哪儿——浮岛（null），还是传送门那头的某个地方（风景 id） */
  const destId = () => (G.save && S().dest && PP.DEST && PP.DEST.B[S().dest] ? S().dest : null);
  // 同一张楼层网格负责初始落脚与换角避让。避免在码头、门厅和宠物身上叠放伙伴。
  const companions=PP.HOME_PETS;
  const nearPassage=(u,v,lv)=>{
    if(lv>0&&F.LIFT&&Math.hypot(u-F.LIFT.u,v-F.LIFT.v)<1.14)return true;
    for(const pass of F.PASS){
      if(pass.lv!==lv)continue;
      const [x,y]=F.toL(pass.F,u,v),[x0,y0,x1,y1]=pass.r;
      if(x>x0-.58&&x<x1+.58&&y>y0-.58&&y<y1+.58)return true;
    }
    return false;
  };
  const roomFree=(u,v,lv)=>free(AREA,u,v,lv);
  const clearWalk=(lv,p,q)=>los(AREA,lv,p,q);
  function homeSlot(p,prefer,omit){
    const actor=mainP(),dock=start(),at=fp&&!destId()?fp.q:actor?.ip||dock;
    const m=S().fpLast,previous=m&&Date.now()-m.t<43200000&&m.lv>0&&m.lv<=3?m:null;
    const hero=actor?{p:actor,u:at.u,v:at.v,lv:at.lv}:null;
    return companions.spawn(p,{all:G.pets,free:roomFree,door:nearPassage,start:dock,prefer,omit,hero,camera:previous});
  }
  function ipOf(p){
    if(!p.ip){
      const spot=homeSlot(p),s=start();
      if(spot)setIp(p,...spot);
      else setIp(p,s.u,s.v,s.lv);
      p._3dPrev=null;p._3dYaw=null;
    }
    return p.ip;
  }
  /* 0.38：浮岛里的动物画成 3D（把像素画吹鼓成立体，跟场景一起画：有光照、会被墙和家具挡住）。right / toward：精灵往右、朝镜头的方向 */
  const ZK3 = 2.83 / 1.155;
  function pets3d(dm, right, toward, skip, inFp) {
    for (const p of G.all) p._3d = false; if (!PP.PET3D || S().pet3d === false) return;
    for (const p of G.pets) { if (p.held || (!inFp && p.isleHide) || p.inDoor || p.outing || p.inDen || (skip && skip(p))) continue;
      const me = fp && p === fp.p, sp = p.isleSpot, q = me ? fp.q : sp ? { u: sp.u, v: sp.v, z: sp.z != null ? sp.z : (p.ip ? p.ip.z : 0) } : ipOf(p); if (!q) continue;
      const z = q.z != null ? q.z : Z[q.lv || 1];
      const human=PP.SPR.HUMAN?.has(p.d.species);
      if(PP.PET3DM){
        const prev=p._3dPrev,du=prev?q.u-prev[0]:0,dv=prev?q.v-prev[1]:0;
        // 转身角度取最短弧，换角与楼层切换不拿坐标差当作飞奔方向。
        const hgt=companions.height(p),step=du*du+dv*dv;
        const face=me?fp.yaw:sp?.yaw??(step>.000015&&step<2.25?Math.atan2(dv,du):null);
        if(me||p._3dYaw==null||sp?.yaw!=null&&!sp.ground)p._3dYaw=face??(Math.atan2(right[1],right[0])+(p.facing<0?Math.PI:0));
        else if(face!=null){
          const delta=Math.atan2(Math.sin(face-p._3dYaw),Math.cos(face-p._3dYaw));
          const now=performance.now(),dt=Math.min(.135,Math.max(.004,(now-(p._3dTick||now-16))*.001));
          p._3dYaw+=U.clamp(delta,-6.7*dt,6.7*dt);
        }
        p._3dTick=performance.now();p._3dPrev=[q.u,q.v];
        if(inFp&&!me&&companions.lens(p,q,fpCam().eye)){
          // 镜头在短暂的拥抱、转身中贴到身体内部时，同步略去模型和指向热区。
          p._3d=true;p._insideLens=true;continue;
        }
        p._insideLens=false;
        try{ PP.PET3DM.put(dm,p,q.u,q.v,z,p._3dYaw,hgt); p._3d=true; }catch(e){console.error(e);}
        continue;
      }
      // 仅旧的像素浮雕需要逐帧绘制精灵，原生模型直接读取角色状态。
      const k = (PH / (human ? 37 : 28)) / ZK3 * (p.scale3d || 1), bv = p._backView;
      try { p._backView = !!me; PP.PET3D.put(dm, p.frameBuf(), [q.u, q.v, z], right, toward, k); p._3d = true; }
      catch (e) { console.error(e); } finally { p._backView = bv; } } }
  function uvOf(p) { if (p.isleSpot) return [p.isleSpot.u, p.isleSpot.v]; const q = ipOf(p); return [q.u, q.v]; }
  const seenLv = (lv) => cut == null ? lv >= 1 : lv <= cut;
  function cellList() {
    const a = area(), g = grid(a), ck = L.u + '|' + L.x0 + '|' + L.y0 + '|' + mir() + '|' + (+shot().isleYaw || 0) + ':' + (shot().islePitch || 45) + '|' + cut; if (cells.list && cells.k === ck) return cells.list;
    const list = []; for (let lv = 0; lv < g.length; lv++) { if (!seenLv(lv) || (cut == null && lv === 0)) continue; for (let j = 0; j < GN; j += 2) for (let i = 0; i < GN; i += 2) if (g[lv][j * GN + i]) { const r = F.roomAt(gu(i), gu(j), lv); if (cut == null && r) continue; list.push([scrU(gu(i), gu(j)), scrV(gu(i), gu(j), Z[lv]), gu(i), gu(j), lv]); } }
    cells.k = ck; cells.minX = null; return (cells.list = list);
  }
  function placeAt(p, x, y, below) {
    let best = null, bd = 1e9; for (const c of cellList()) { const dy = c[1] - y, d = Math.abs(c[0] - x) * (below ? 3 : 1) + (dy >= 0 || !below ? Math.abs(dy) : -dy * 4); if (d < bd) { bd = d; best = c; } }
    if (best) { p.ip = { u: best[2], v: best[3], lv: best[4], z: Z[best[4]] }; p.isleLv = best[4]; }
    return best;
  }
  function floorY(p) {
    if (!L) layout();
    if (p.isleSpot) return Math.round(scrV(p.isleSpot.u, p.isleSpot.v, p.isleSpot.z || 0));
    const q = ipOf(p);
    if (p.held) return Math.round(scrV(q.u, q.v, q.z));
    if (p.airborne) { const cl = cellList(); if (cl.length) { if (cells.minX == null) { cells.minX = Math.min(...cl.map((c) => c[0])); cells.maxX = Math.max(...cl.map((c) => c[0])); } p.x = U.clamp(p.x, cells.minX, cells.maxX); } const c = placeAt(p, p.x, p.y, true); return c ? Math.round(c[1]) : Math.round(scrV(q.u, q.v, q.z)); }
    if (!p.iw && Math.abs(scrU(q.u, q.v) - p.x) > 2.5) { placeAt(p, p.x, scrV(q.u, q.v, q.z), false); p.x = scrU(p.ip.u, p.ip.v); }
    return Math.round(scrV(p.ip.u, p.ip.v, p.ip.z));
  }
  // ---------- 走路 ----------
  const SPEED = 8.5, RUN = 15;
  function walkPlan(p, u, v, lv, run) {
    const a = area(), q = ipOf(p); p.isleSpot = null;
    const pts = plan(a, q, u, v, a.z[lv] != null ? lv : 1);
    if (!pts.length) { p.iw = null; return false; }
    let len = 0, c = q; for (const t of pts) { len += Math.hypot(t.u - c.u, t.v - c.v); c = t; }
    // 自主散步与玩家操控分开。远处的目的地不应触发全程冲刺。
    const pace=U.clamp(((p.sp||{}).speed||38)/38,.87,1.11);
    p.iw = { pts, i: 0, run: !!run, pace, len, gen: p.gen, d: 0, t: 0 }; p.target = p.x; return true;
  }
  function step(p, dt) {
    const w = p.iw, a = area(), q = ipOf(p);
    if (!w || w.gen !== p.gen) { p.iw = null; p.target = null; p.hopY = 0; return; }
    w.t += dt;
    const active=fp&&!destId()?fp:null;
    if(!companions.pass(p,w,q,G.pets,roomFree,clearWalk,active)){
      w.pause=(w.pause||0)+dt;
      p.anim='idle';p.hopY=0;
      if(w.pause>1.42){p.iw=null;p.target=null;}
      return;
    }
    const v0=companions.stride(p),cruise=(w.run?Math.min(4.7,v0*1.89):v0)*(w.pace||1)*(p.dizzy>0?.5:1);
    const brake = Math.sqrt(14 * Math.max(0, (w.len ?? Infinity) - w.d));
    let left = Math.min(cruise, 0.45 + w.t * 7, Math.max(0.5, brake)) * dt, moved = 0, du = 0, dv = 0, onRamp = false;
    while (left > 0 && w.i < w.pts.length) {
      const t = w.pts[w.i], d = Math.hypot(t.u - q.u, t.v - q.v); onRamp = !!t.ramp; if (onRamp) left *= 0.8;
      if(!onRamp&&t.lv===q.lv&&G.pets.length>1&&d>.000001){
        const k=Math.min(1,left/d),u=q.u+(t.u-q.u)*k,v=q.v+(t.v-q.v)*k;
        if(!companions.permits(p,q,u,v,G.pets,active)){
          w.bump=(w.bump||0)+dt;
          p.anim='idle';p.hopY=0;
          if(w.bump>1.42){p.iw=null;p.target=null;}
          if(!moved)return;
          break;
        }
        w.bump=0;
      }
      if (d <= left) { du += t.u - q.u; dv += t.v - q.v; q.u = t.u; q.v = t.v; q.lv = t.lv; p.isleLv = t.lv; q.z = t.z != null ? t.z : Zf(a, t.lv); left -= d; moved += d; w.i++; }
      else { const k = left / d; du += (t.u - q.u) * k; dv += (t.v - q.v) * k; q.u += (t.u - q.u) * k; q.v += (t.v - q.v) * k; moved += left; left = 0; if (t.z != null) q.z += (t.z - q.z) * k; else if (t.ramp) { const r = t.ramp; q.z = a.z[r.a] + (a.z[r.b] - a.z[r.a]) * rampT(r, q.u, q.v); } else q.z = Zf(a, q.lv); }
    }
    w.d += moved;
    const rd = rotUV(CEN[0] + du, CEN[1] + dv), sdx = ((rd[0] - CEN[0]) - (rd[1] - CEN[1])) * (mir() ? -1 : 1); if (Math.abs(sdx) > 0.02) p.facing = sdx > 0 ? 1 : -1;
    p.x = scrU(q.u, q.v);
    const sp = p.sp || {}, S2 = G.S;
    if (sp.gait === 'hop') { p.hopP = (p.hopP || 0) + moved / 2.2; const ph = p.hopP % 1; if (ph < 0.66) { p.hopY = -Math.sin((ph / 0.66) * Math.PI) * (sp.hopH || 8) * S2 / 2 * (onRamp ? 1.25 : 1); p.anim = ph < 0.33 ? 'jump' : 'fall'; p._landed = false; } else { p.hopY = 0; p.anim = 'land'; if (!p._landed) { p._landed = true; p.jolt(-1.2, 0); } } }
    else { p.anim = w.run ? 'run' : 'walk'; p.hopY = -Math.abs(Math.sin(w.d * 2.6)) * (w.run ? 1.6 : 0.9) * S2 * (onRamp ? 1.5 : 1); }
    if (w.i >= w.pts.length) { p.iw = null; p.target = null; p.hopY = 0; p.hopP = 0; if (['walk', 'run', 'jump', 'fall', 'land'].includes(p.anim)) p.anim = 'idle'; }
    p.y = Math.round(scrV(q.u, q.v, q.z)) + (p.hopY || 0);
  }
  function gotoX(p, x, run) {
    if (p.iw && p.iw.gen === p.gen && Math.abs((p.iw.gx || 1e9) - x) < 6) return;
    const q = ipOf(p), cs = cellList().filter((c) => c[4] === q.lv), near = cs.filter((c) => Math.abs(c[0] - x) < 5 * L.u), c = near.length ? U.pick(near) : cs.sort((m, n) => Math.abs(m[0] - x) - Math.abs(n[0] - x))[0];
    if (!c) { p.target = null; return; }
    if (walkPlan(p, c[2], c[3], c[4], run)) p.iw.gx = x; else p.target = null;
  }
  // 离岛先结束拥有岛内路径的生成器。清空坐标后再唤醒 waitFn 会把切换模式误报成走不通。
  function leaveIsland(p) {
    const a=p.action||'';
    const local=a==='fp'||a.startsWith('isle')||p._bedSleep||
      a==='social'&&p.gen&&p.iw?.gen===p.gen;
    if(local){
      p.interrupt(true);
      p.anim='idle';p._chore=null;p._usePr=null;p.tool=null;
    }
    if(p.bubble?.islandPath)p.bubble=null;
    p.isleSpot=null;p.ip=null;p.iw=null;p.lane=null;p.isleLv=0;p.isleHide=false;
    if(!p.fishing?.desktop)p.fishing=null;
  }
  function sync() {
    const w = want();
    document.body.classList.toggle('isle', !!w);
    if(w&&!G.isle&&PP.started)g3?.primeWorld?.();
    if (w && !G.isle) { PP.HORIZON?.prepare(destId()); G.isle = {}; PP.PET3DM?.warm?.(mainP(),destId()); cut = null; migrateFurn(); layout(); fit(true); for (const ms of [250, 700, 1500]) setTimeout(() => { if (G.isle) fit(false); }, ms); }
    else if (!w && G.isle) {
      clearOther();g3.releaseWindow?.();
      if(windowActors){g3.release(windowActors);windowActors=windowBatch=null;windowOwner=null;}
      PP.PET3DM?.releaseWarm?.(); if(fedit)furnEdit(false); if (fp) { liftRelease();fpRemember();withdrawRod(); lookFree(); fp = null; PP.fpOn = false; if (fpBarEl) { fpBarEl.remove(); fpBarEl = null; } if (hotEl) { hotEl.remove(); hotEl = null; } document.body.classList.remove('fpon'); } G.isle = null; cut = null; focus = null; fbC = null; cBar(); for(const p of G.all)leaveIsland(p); document.body.style.cursor = 'default'; if (petBarEl) { petBarEl.remove(); petBarEl = null; petBarK = ''; } PP.syncPets && PP.syncPets(); window.dispatchEvent(new Event('resize')); }
  }
  function fit(moveIn) {
    layout(); G.ground = groundY();
    if(moveIn){
      // 两次遍历，后来进入的角色也不会撞上尚未清理的旧坐标。
      if(PP.doors)PP.doors.length=0;
      for(const p of G.pets){
        p.interrupt(true);p.ip=null;p.iw=null;p.isleSpot=null;
        p.doorClip=null;p.desktopArrival=null;p.inDoor=false;
      }
      const first=mainP();if(first)ipOf(first);
    }
    for (const p of G.pets) {
      const q = ipOf(p); p.x = scrU(q.u, q.v);
      if (!p.held) { p.y = p.floor; p.airborne = false; }
    }
    PP.placeOrb && PP.placeOrb(); cBar();
  }
  window.addEventListener('resize', () => { if (G.isle) setTimeout(() => fit(false), 0); });
  function setZoom(z, quiet, ax, ay) {
    if(fedit)return zoomDecor(fview.zoom*z/zoomOf());
    const o = L ? { x0: L.x0, y0: L.y0, u: L.u } : null; z = U.clamp(z, ZMIN, ZMAX);
    // 以鼠标所指的地方为中心缩放：那一点缩放前后在屏幕上不动
    if (o && ax != null) { const r = (z * focusK()) / o.u, nx0 = ax - (ax - o.x0) * r, ny0 = ay - (ay - o.y0) * r; S().islePos = { x: (nx0 + IWf() * z * focusK()) / G.W, y: (ny0 + IHf() * z * focusK()) / safeB() }; }
    S().isleZ = z; PP.save.soon(); layout(); G.ground = groundY();
    for (const p of G.pets) { if (p.held) continue; const [u, v] = uvOf(p); p.x = scrU(u, v); p.y = p.floor; }
    PP.placeOrb && PP.placeOrb(); cBar();
    if (!quiet) PP.ui.toast(`浮岛大小 ${Math.round(L.u / Z0 * 100)}%（在浮岛上滚滚轮也能缩放）`);
  }
  const SIZES = [0, 2.2, 3, 4.2], setSize = (n) => setZoom(SIZES[n] || Z0);
  function resetPos() { S().islePos = null; PP.save.soon(); fit(false); }
  function setMirror(v) { S().isleMirror = !!v; PP.save.soon(); layout(); for (const p of G.pets) { const [u, w] = uvOf(p); p.x = scrU(u, w); } PP.ui.toast(v ? '浮岛朝右' : '浮岛朝左'); }
  function resetCam() { shot().isleYaw = 0; shot().islePitch = 45; PP.save.soon(); camChanged(); PP.ui.toast('回到默认视角'); }
  function camChanged() { bndC = null; cells = {}; layout(); G.ground = groundY(); for (const p of G.pets) { if (p.held) continue; const q = p.isleSpot || ipOf(p); p.x = scrU(q.u, q.v); p.y = p.floor; } PP.placeOrb && PP.placeOrb(); cBar(); }
  let camDrag = null;
  window.addEventListener('mousedown', (e) => {
    // 转视角：按住 Ctrl + 鼠标左键拖
    if (!G.isle || !L || e.button !== 0 || !e.ctrlKey || fp) return;
    if (e.clientX < L.vx0 || e.clientX > L.vx1 || e.clientY < L.vy0 || e.clientY > L.vy1) return;
    e.preventDefault(); e.stopPropagation();
    camDrag = { x: e.clientX, y: e.clientY, yaw: +shot().isleYaw || 0, pitch: +shot().islePitch || 45, moved: false }; G.uiDrag = true; PP.refreshInteractive();
    const mv = (ev) => { if (!camDrag) return; const dx = ev.clientX - camDrag.x, dy = ev.clientY - camDrag.y; if (Math.hypot(dx, dy) > 4) camDrag.moved = true; if (!camDrag.moved) return; if(fedit)fview.manual=true; shot().isleYaw = camDrag.yaw + dx * 0.012; shot().islePitch = pitchOK(camDrag.pitch - dy * 0.25); camChanged(); document.body.style.cursor = 'grabbing'; };
    const up = () => { window.removeEventListener('mousemove', mv); window.removeEventListener('mouseup', up); if (camDrag && camDrag.moved) { PP.save.soon(); window.__noCtx = performance.now(); } camDrag = null; G.uiDrag = false; document.body.style.cursor = 'default'; PP.refreshInteractive(); };
    const upC = (ev) => { window.removeEventListener('mouseup', upC, true); ev.stopPropagation(); ev.preventDefault(); up(); window.__noClick = performance.now(); };
    window.addEventListener('mousemove', mv); window.addEventListener('mouseup', upC, true);
  }, true);
  window.addEventListener('click', (e) => { if (window.__noClick && performance.now() - window.__noClick < 400) { e.preventDefault(); e.stopPropagation(); } }, true);
  window.addEventListener('contextmenu', (e) => { if (window.__noCtx && performance.now() - window.__noCtx < 400) { e.preventDefault(); e.stopPropagation(); } }, true);
  window.addEventListener('wheel', (e) => { if (!G.isle || !L || !hover) return; if (e.target && e.target.closest && e.target.closest('.panel,.menu,.orb-pop,.hud,.cutbar,.furnbar,.rtags')) return; e.preventDefault(); const dy = U.clamp(e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY, -240, 240); setZoom(zoomOf() * Math.exp(-dy * 0.0011), true, e.clientX, e.clientY); }, { passive: false });

  // ---------- 3D 场景 ----------
  const potList = () => [0, 1, 2, 3].map((i) => { const f = PP.LIFE && PP.LIFE.potInfo(i); return f ? { id: f.id, stage: f.stage, wet: f.wet } : null; });
  function opts(c) { const e = E(); return { eco: PP.ECO ? PP.ECO.snap() : null, cut: c, focus: c ? focus : null, season: season(), snow: snowy(), deco: e.isleDeco, tripping: tripping(), finishes: e.finishes, furn: FURN.layout(e), skip: fdrag ? fdrag.i : undefined, pinkBed: !!(e.room || {}).bed, pots: potList() }; }
  function baseKey() { const e = E(); return [PP.ECO ? PP.ECO.key() : '', season(), snowy() ? 1 : 0, (e.isleDeco || []).join(','), tripping() ? 1 : 0, JSON.stringify(FURN.layout(e)), fdrag ? fdrag.i : '', JSON.stringify(potList()), dirtyK].join('|'); }
  // 外部的轮廓（算画框用）：只在季节、摆设变了的时候重算一次
  let stagedHome=null;
  function ensureExt() {
    if (!G.save || !PP.econ) return;
    // 在远方读档只构建当前目的地。全屏漫游和实际穿门途中保持窗口与镜头大小，退出漫游才重新取景。
    if(fp&&extPos)return;
    const id=destId(),k=[id,season(),snowy()?1:0,id?0:tripping()?1:0].join('|');
    if(extPos&&extKey===k)return;
    const key=sceneKey(id,true),keep=meshes.main?.key===key;
    const m=keep?meshes.main.cpu:id?PP.DEST.build(id,{season:season(),snow:snowy()}):F.build(castleShell()),pos=[];
    // 每格保留最高和最低的点，旋转时只需投影外包络。
    if(!keep&&cut==null)stagedHome={key,mesh:m};
    const lo=new Float32Array(65536),hi=new Float32Array(65536);
    lo.fill(Infinity);hi.fill(-Infinity);
    const p=m.p;
    for(let i=0;i<p.length;i+=3){
      const x=Math.round(p[i])+96,y=Math.round(p[i+1])+96,z=p[i+2];
      if(x<0||x>=256||y<0||y>=256){pos.push(p[i],p[i+1],z);continue;}
      const index=x+256*y;
      if(z<lo[index])lo[index]=z;
      if(z>hi[index])hi[index]=z;
    }
    for(let i=0;i<lo.length;i++)if(lo[i]!==Infinity){
      const u=(i&255)-96,v=(i>>8)-96;
      pos.push(u,v,lo[i],u,v,hi[i]);
    }
    if(!id)for (const [u, v] of F.WING_ROOTS) pos.push(u + (u < 20 ? -14 : 14), v - 4, Z[2] + 32, u + (u < 20 ? -12 : 12), v - 3, Z[2] - 8);
    extPos = pos; extKey = k; bndC = null;
  }
  function sceneKey(id = destId(), full = !!fp) {
    return [id || '', full ? null : cut, cut == null || full ? '' : focus ? focus + ':' + Math.round((+shot().isleYaw || 0) / (Math.PI / 12)) : quad(), id ? season() + '|' + snowy() : baseKey()].join('#');
  }
  // 只保留当前场景和门另一头。靠近门时先备好模型、显存和体素，跨门的那一帧只交换引用。
  let portalOther=null;
  function clearOther(){
    const entry=portalOther;
    portalOther=null;
    if(!entry)return;
    entry.stop?.();entry.upload?.cancel();
    if(entry.gpu&&entry.gpu!==meshes.main?.gpu)g3.release(entry.gpu);
  }
  function portalBuild(entry,ms=null) {
    if(!entry.cpu)entry.cpu=entry.id?PP.DEST.build(entry.id,{season:season(),snow:snowy()}):F.build(castleShell());
    if(!entry.id&&!entry.cpu.shell)furnish(entry.cpu);
    if(!entry.gpu) {
      if(entry.upload){
        const start=performance.now();
        entry.gpu=entry.upload.step(ms);
        const stats=entry.background;
        stats.slices++;stats.longestMs=Math.max(stats.longestMs,performance.now()-start);
        if(!entry.gpu)return;
        entry.upload=null;
      }else entry.gpu=g3.upload(entry.cpu);
    }
    if(!entry.vox&&!entry.builder)entry.builder=voxStart(entry.cpu,entry.id);
  }
  function portalPump(entry) {
    if(portalOther!==entry||entry.ready||entry.stop)return;
    try{
      if(entry.key!==sceneKey(entry.id,true)){portalPrepare(entry.id);return;}
      if(!entry.cpu&&!entry.tried&&PP.GATE_BUILDER){
        entry.tried=true;
        const fail=err=>{
          if(portalOther!==entry||entry.ready)return;
          entry.stop=null;entry.fallback=String(err);
          console.warn('使用兼容方式准备目的地',err);
          setTimeout(()=>portalPump(entry),0);
        };
        const options=entry.id?{id:entry.id,season:season(),snow:snowy()}:
          {id:null,house:castleShell(),colors:{keepsakes:E().keepsakes}};
        entry.stop=PP.GATE_BUILDER.start(options,
          {voxStart,fillVox,VX,VZ,MAT_SKIP},data=>{
            entry.stop=null;
            if(portalOther!==entry||entry.ready)return;
            if(entry.key!==sceneKey(entry.id,true)){portalPrepare(entry.id);return;}
            try{
              const cpu=Object.assign(new g3.Mesh(),data.mesh);
              if(entry.id)PP.DEST.restoreTrees(entry.id,data.trees);
              else PP.GATE_BUILDER.restoreHouse(data.castle);
              entry.cpu=cpu;
              entry.builder={m:cpu,t:cpu.p.length,V:{...data.grid,m:cpu},stamped:!!entry.id,res:null};
              if(data.castle?.aquatic)F.retainHabitats(entry.builder.V,data.castle.aquatic);
              entry.background={modelMs:data.modelMs,collisionMs:data.collisionMs,slices:0,longestMs:0};
              if(data.info&&g3.stageUpload)entry.upload=g3.stageUpload(cpu,data.info);
              setTimeout(()=>portalPump(entry),0);
            }catch(e){fail(e);}
          },fail);
        if(entry.stop)return;
      }
      const uploaded=!!entry.gpu;
      portalBuild(entry,3);
      if(!uploaded){setTimeout(()=>portalPump(entry),entry.gpu?8:0);return;}
      voxStep(entry.builder,4);
      if(entry.builder.res){entry.vox=entry.builder.res;entry.builder=null;entry.ready=true;}
      else setTimeout(()=>portalPump(entry),8);
    }catch(err){
      if(entry.upload){
        entry.upload.cancel();entry.upload=null;entry.fallback=String(err);
        setTimeout(()=>portalPump(entry),0);return;
      }
      entry.error=String(err);console.warn('门后场景准备失败',err);
    }
  }
  function portalPrepare(id, immediate = false) {
    id = id || null;
    PP.HORIZON?.prepare(id);
    PP.PET3DM?.warm?.(mainP(),id);
    PP.ATLAS?.warm(id,1);
    const key = sceneKey(id, true);
    if (!portalOther || portalOther.id !== id || portalOther.key !== key) {
      clearOther();
      portalOther = {id, key, ready:false};
    }
    const entry = portalOther;
    if (!entry.ready) {
      if (immediate) { entry.stop?.();entry.stop=null;portalBuild(entry); voxStep(entry.builder, null); entry.vox = entry.builder.res; entry.builder = null; entry.ready = true; }
      else if (!entry.started) { entry.started = true; setTimeout(() => portalPump(entry), 0); }
    }
    return entry;
  }
  // 只有能改变建筑形状和颜色的项目才使整座城堡失效。切到单间时保留一次完整视图，
  // 看完再回来只替换这次动过的陈设。已打开的传送门和正面画面共用同一批陈设。
  let parkedCastle=null, furnitureLayer=null;
  function castleShell(){
    const o=opts(null);
    o.furn=[];delete o.skip;delete o.pinkBed;
    return o;
  }
  function furnish(m,o=opts(null)) {
    if(PP.CITY_ONLY||!F.furnitureMesh)return;
    const key=JSON.stringify([o.furn,o.skip,o.pinkBed,E().keepsakes]);
    if(furnitureLayer?.key!==key){
      const mesh=F.furnitureMesh(o);
      const gpu=mesh.p.length?g3.upload(mesh,furnitureLayer?.gpu||null):null;
      if(!gpu&&furnitureLayer?.gpu)g3.release(furnitureLayer.gpu);
      furnitureLayer={key,mesh,gpu};
    }
    m.fitting=furnitureLayer;
    if(!m.shell)m.shell=JSON.stringify(castleShell());
  }
  function scene() {
    ensureExt();
    const key=sceneKey();
    let s=meshes.main;
    if(s?.key===key)return s;
    const id=destId(),slice=cutO(),full=!id&&!slice;
    if(!id&&slice&&s?.cpu.shell) {
      parkedCastle=s;
      s=null;
    }else if(parkedCastle){
      if(full){
        if(s?.gpu&&s!==parkedCastle)g3.release(s.gpu);
        s=parkedCastle;
        parkedCastle=null;
      }else if(id){
        g3.release(parkedCastle.gpu);
        parkedCastle=null;
      }
    }
    const prepared=stagedHome;
    stagedHome=null;
    const shell=full?castleShell():null;
    if(full&&s?.cpu.shell===JSON.stringify(shell)){
      furnish(s.cpu);
      return meshes.main={...s,key};
    }
    const m=prepared?.key===key ? prepared.mesh : id ? PP.DEST.build(id,{season:season(),snow:snowy()}) : F.build(shell||opts(slice));
    if(full)furnish(m);
    return meshes.main={key,gpu:g3.upload(m,s&&s.gpu),cpu:m};
  }
  // ---------- 屋里的灯 ----------
  /* 设置：S().lightMode = 'auto'（天一暗就开，默认）/ 'time'（S().lightFrom～S().lightTo 点）/ 'on' / 'off'。
     每间房门边有个开关：按一下就跟自动的反过来；等自动那边自己变了（比如天亮了、到点了），开关的手动设定就作废，回到自动 */
  const lightK = [];
  let lightT = 0;
  function autoLight(r) {
    const s = S(), md = s.lightMode || 'auto';
    if (md === 'on') return true; if (md === 'off') return false;
    if (md === 'time') { const h = new Date().getHours() + new Date().getMinutes() / 60, a = +(s.lightFrom != null ? s.lightFrom : 18), b = +(s.lightTo != null ? s.lightTo : 24); return a <= b ? h >= a && h < b : h >= a || h < b; }
    const ph = phase(), fx = wfx(); if (r && r.id === 'bedroom' && ph === 'night' && G.pets.some((p) => p.inBed)) return false; // 有人在床上睡：卧室的灯自己关
    return ph !== 'day' || (fx.dark || 0) > 0.4 || !!fx.storm;
  }
  function lightOn(i) { const r = F.ROOMS[i], a = autoLight(r), sw = (E().lightSw || {})[r.id]; if (sw && sw.base === a) return sw.on; if (sw) delete E().lightSw[r.id]; return a; }
  function toggleLight(i) { const e = E(), r = F.ROOMS[i], a = autoLight(r), now = lightOn(i); e.lightSw = e.lightSw || {}; e.lightSw[r.id] = { on: !now, base: a }; PP.save.soon(); if (PP.audio && PP.audio.sfx) try { PP.audio.sfx('click'); } catch (x) {} PP.ui.toast((now ? '关灯了' : '开灯了') + '：' + r.nm, 1.2); }
  function lightState() { const now = performance.now(), dt = Math.min(0.2, (now - (lightT || now)) / 1000); lightT = now; const B = F.lightBoxes(); for (let i = 0; i < B.length; i++) { const tg = lightOn(i) ? 1 : 0, c = lightK[i] == null ? tg : lightK[i]; lightK[i] = c + (tg - c) * Math.min(1, dt * 5); } return lightK; }
  function rlights(id=destId()) {
    if (id) {
      const k=phase()==='day'?.39:phase()==='night'?.82:.61;
      return PP.DEST.rooms(id).map(room=>({...room,k:k*room.cover}));
    }
    const K = lightState(), B = F.lightBoxes(), dayK = phase() === 'night' ? 1 : phase() === 'day' ? 0.4 : 0.75, out = [], bounce = phase() === 'day' ? 0.36 : phase() === 'night' ? 0 : 0.2; /* 白天屋里有从窗户进来的暖光（原神的室内是暖的，不是阴影里的灰蓝） */ for (let i = 0; i < B.length; i++) { const k = Math.max(K[i] * dayK, bounce); out.push({ a: B[i].a, b: B[i].b, height:B[i].lampZ, k }); /* 关着的灯也传：着色器靠这些范围判断「屋里」（屋里不长苔） */ } return out.slice(0, 40); }
  function sceneBulbs(lit,id=destId()) {
    const out=[];
    const power=.11+.98*lit;
    if(id){
      const off=lampMask(id);
      for(const room of PP.DEST.rooms(id))out.push([...room.bulb,.65+.95*lit]);
      PP.DEST.lamps(id).forEach(([u,v],i)=>out.push([u,v,PP.DEST.surfZ(id,u,v)+3.7,(off&(1<<i))?0:power]));
      return out;
    }
    const switches=E().fixtures||{};
    // 池灯使用固定的前两项给水面做倒影。潜入后改留给古城的灯。
    if(!fp?.under)for(const {u,v,z,pk} of PP.CITY?.QUAY_LAMPS||[])out.push([u,v,z,switches[pk]?0:power*1.57]);
    // 同一盏灯在实际房间局部坐标变换后参与光照，泳池下不调度室内光源。
    if(!fp?.under)for(const l of PP.SOUVENIR?.bulbs()||[]){
      if(cut!=null&&l.lv>cut)continue;
      out.push([l.x,l.y,l.z,l.pink?-5.12:l.blue?-3.02:1.14]);
    }
    for(const a of Object.values(F.outdoorFixtures)){
      if(a.kind==='quay'||a.kind==='flowers'||(cut!=null&&a.lv>cut))continue;
      out.push([a.u,a.v,a.z,switches[a.id]?0:power*(a.kind==='street'?1.65:1.)]);
    }
    // 水下遗物只在尚未取走时反光。
    for(const r of F.RELICS||[]){
      if(!Number.isFinite(r.z))continue;
      out.push([r.u,r.v,r.z+1.55,E().relics?.[r.id]?0:-.34]);
    }
    if(PP.CITY?.lights)out.push(...PP.CITY.lights);
    return out;
  }
  function lightOpts(id=destId()) {
    const ph=phase(),fx=wfx(),fall={rain:fx.rain||0,flakes:fx.snow||0};
    const dim=Math.min(1,(fx.cloud||0)*.5+(fall.rain?.35:0)+(fall.flakes?.25:0)+(fx.dark||0));
    let {sun,sky,gnd,lit,dir,top,bot,solar}=PP.HORIZON?.lighting?.(env(),fx,dim,season(),id)||
      {sun:[1.02,.96,.86],sky:[.58,.63,.74],gnd:[.5,.47,.4],lit:ph==='night'?1:0,dir:[-.55,.42,.72],
        top:[.38,.62,.88],bot:[.8,.9,.97],solar:{day:ph==='night'?0:ph==='day'?1:.5}};
    if (cut != null) { sky = sky.map((x, i) => x * 0.85 + [0.12, 0.1, 0.06][i]); if (ph === 'night') { sun = [0.42, 0.36, 0.3]; sky = [0.36, 0.3, 0.28]; } }
    const b=PP.HORIZON?.profile(id), cave=b?.rock;
    let horizon=null;
    if (b) {
      const air=b.air || [1,1,1];
      const tint=air.map(v=>1+(v-1)*.41);
      const until=PP.ECO?.st()?.rainbow || 0;
      const rainbow=cave ? 0 : U.clamp((until-Date.now())/300000,0,1);
      horizon={id,info:PP.HORIZON.prepare(id),phase:ph,tint,overcast:dim,rainbow,solar};
      if(!cave) {
        top=top.map((v,i)=>v*air[i]);
        bot=bot.map((v,i)=>v*tint[i]);
        sun=sun.map((v,i)=>v*(1+(air[i]-1)*.46));
        sky=sky.map((v,i)=>v*(1+(air[i]-1)*.64));
        gnd=gnd.map((v,i)=>v*tint[i]);
      }
    }
    if(cave){
      // 洞内只保留从裂缝落下的冷光与本地灯火。季节和雨雪不改变洞顶。
      const r=cave===1;
      dir=[.28,-.48,.83];
      top=r?[.016,.056,.128]:[.12,.067,.198];
      bot=r?[.17,.48,.60]:[.36,.35,.64];
      sun=r?[.46,.78,.91]:[.82,.66,.94];
      sky=r?[.22,.37,.50]:[.34,.31,.55];
      gnd=r?[.14,.18,.29]:[.22,.18,.29];
      lit=.94;
    }
    // 睡眠只通过 autoLight 调节卧室，不能改变岛外的月光或其他房间。
    return { horizon, cave, sun: dir, sunCol: sun, sky, gnd, lit, skyTop: top, skyBot: bot, rain:fall.rain,flakes:fall.flakes,immersed:!!fp?.under,wind: cave?.07:Math.min(1, (fx.wind || 0) + (fx.storm ? 0.5 : 0)), inside: false, time: performance.now() / 1000, center: [28, 26, cut == null ? 10 : Z[cut] + 4], radius: 125, rlights: rlights(id), bulbs: sceneBulbs(lit,id),wideLights:!!id,day:solar.day };
  }
  const hidden = (p) => ((fp || (+shot().islePitch || 45) < 0) ? !p.held : false) || cut != null && p.ip && !p.held && (p.ip.lv > cut || (focus && RM[focus] && (p.ip.lv !== RM[focus].lv || !F.inRoom(RM[focus], p.ip.u, p.ip.v, -0.8))));
  function petCuts() {
    const out = [];
    for (const p of G.pets) { if (p.held || p.isleSpot || p.inDoor || p.inDen || p.isleHide) continue; const q = p.ip; if (!q) continue; const h = 30 * G.S * (p.scaleMul || 1); const pq = pixK(); out.push([(p.x - L.vx0) / pq, (p.y - L.vy0 - (p.hopY || 0)) / pq, h / pq, depth(q.u, q.v), q.z]); }
    return out;
  }
  const DPR = () => window.devicePixelRatio || 1;
  // 像素块最多 2 个屏幕点：放大时看得清细节，不会越放越糊
  const pixOn = () => !!(G.save && S().islePix === true), /* 0.32：默认精细（按屏幕实际像素画、平滑光照），像素风要自己在设置里打开 */ pixD = () => (pixOn() ? Math.min(Math.max(2, Math.round(DPR() * 2)), Math.max(1, Math.round(L.u * DPR() * 0.3))) : 1), pixK = () => pixD() / DPR();
  function clipOf() {
    const r = focus && RM[focus]; if (!r) return null; const top = Z[r.lv] + F.roomH(r) + 0.6;
    const lo = Z[r.lv] - 1.2; if (r.c) return [r.c[0], r.c[1], 1, 0, 1, 1, top, r.c[2] + 0.9, lo];
    const a = r.rot || 0, [x0, y0, x1, y1] = r.r, c = r.rot ? F.toW(r, (x0 + x1) / 2, (y0 + y1) / 2) : [(x0 + x1) / 2, (y0 + y1) / 2];
    return [c[0], c[1], Math.cos(a), Math.sin(a), (x1 - x0) / 2 + 0.9, (y1 - y0) / 2 + 0.9, top, 0, lo];
  }
  let voxSent = null;
  function worldWater(id){ return { coast:id==='sea'?1:id==='beach'?2:0, snow: id ? !!PP.DEST.B[id].snowy : snowy(), lake: id ? PP.DEST.waterBounds(id) : F.LAKE ? [F.LAKE.u, F.LAKE.v, Math.max(F.LAKE.rx, F.LAKE.ry) * (PP.CITY && PP.CITY.POND ? 0.99 : 1.12), F.LAKE.z] : null, /* 0.36：水下的光只在水洞里，岛外面的岩壁不算 */ pond: !id && PP.CITY && PP.CITY.POND ? [PP.CITY.POND.u0, PP.CITY.POND.v0, PP.CITY.POND.u1, PP.CITY.POND.v1] : null, day: phase() === 'night' ? 0 : phase() === 'day' ? 1 : 0.5, stone: !id && PP.CITY ? [PP.CITY.CEN[0] + Math.cos(PP.CITY.CRACK.t) * PP.CITY.CRACK.r, PP.CITY.CEN[1] + Math.sin(PP.CITY.CRACK.t) * PP.CITY.CRACK.r, PP.CITY.STONE.z] : null }; }
  function viewOpts() { if (vox && vox !== voxSent && g3.setVox) { voxSent = vox; try { g3.setVox(vox, VX, VZ); } catch (e) { console.warn(e); } }
    const k = cam(), q = pixK(), W = Math.ceil(L.w / q), Wv = Math.ceil(L.vw / q), dx = L.vx0 - L.x0, dy = L.vy0 - L.y0, kk = L.u / q;
    const ox = mir() ? org()[0] - (W - Wv) / kk + dx / L.u : org()[0] - dx / L.u;
    return Object.assign({ w: Wv, h: Math.ceil(L.vh / q), ox, oy: org()[1] - dy / L.u, k: kk, mirror: mir(), yaw: k.yaw, pitch: [k.A, k.B], camC: CEN, posterize: pixOn() ? 26 : 0, cel: pixOn(), msaa: !pixOn(), clip: clipOf() },worldWater(destId()),lastLO); } // lake：湖水半透明、湖底光斑
  function render3d() {
    const s = scene(), t = performance.now() / 1000;
    const dm = destId() ? PP.DEST.dyn(destId(), { schoolGPU:true,capturePet:cast3d?.begin(), t, lampsOff: lampMask(), open: destOpen(performance.now()) }) : F.dyn({ lift:liftImage(),schoolGPU:true,capturePet:cast3d?.begin(), season:season(),snow:snowy(), gate: gateState(performance.now()), t, cut: cutO(), cooking, fire: fort().fuel / 100, power: power(), drag: fdrag ? fdrag.it : null, pinkBed: !!(E().room || {}).bed, lights: lightK.map((k) => (k > 0.5 ? 1 : 0)), relics: E().relics || {}, incense: Date.now() - ((E().shrine || {}).incense || 0) < 30 * 60000 });
    if (!destId()) try { const X0 = L.x0 + L.w / 2, Y0 = L.y0 + L.h / 2, a = toUV(X0, Y0, 0), b = toUV(X0 + 10, Y0, 0), c = toUV(X0, Y0 + 10, 0), nr = (d) => { const l = Math.hypot(d[0], d[1]) || 1; return [d[0] / l, d[1] / l]; }; pets3d(dm, nr([b[0] - a[0], b[1] - a[1]]), nr([c[0] - a[0], c[1] - a[1]])); } catch (e) {}
    dynMesh = (dm.p.length||dm.actorBatch||dm.school?.length) ? Object.assign(g3.upload(dm, dynMesh, true), { noShadow: true }) : null;
    lastScenes = castleScenes(s.gpu, dynMesh); lastLO = lightOpts();
    rips = rips.filter((r) => t - r[2] < 4);
    const vo = viewOpts(), cv = g3.draw(lastScenes, Object.assign({}, vo, { pets: [], rips: rips.slice(-4) }));
    if (!cv || !pixOn()) return cv;
    const out = outline(cv), em = edges(s, vo);
    if (em) out.getContext('2d').drawImage(em, 0, 0);
    return out;
  }
  let edgeKey = '', edgeCv = null;
  function edges(s, vo) {
    const key = [vo.w, vo.h, vo.ox.toFixed(2), vo.oy.toFixed(2), vo.k.toFixed(3), vo.yaw, vo.pitch.join(','), vo.mirror, s.key].join('|');
    if (key === edgeKey) return edgeCv;
    edgeKey = key;
    const ic = g3.draw(s.cpu.fitting?.gpu?[s.gpu,s.cpu.fitting.gpu]:[s.gpu], Object.assign({}, vo, { mode: 2, shadow: false })); if (!ic) return null;
    const w = ic.width, h = ic.height, tmp = document.createElement('canvas'); tmp.width = w; tmp.height = h; const tx = tmp.getContext('2d'); tx.drawImage(ic, 0, 0);
    const f = tx.getImageData(0, 0, w, h).data, N = w * h, dep = new Float32Array(N), has = new Uint8Array(N);
    for (let i = 0; i < N; i++) if (f[i * 4 + 3] > 128) { has[i] = 1; dep[i] = f[i * 4] / 255 + f[i * 4 + 1] / 65025; }
    if (!edgeCv) edgeCv = document.createElement('canvas'); edgeCv.width = w; edgeCv.height = h;
    const ex = edgeCv.getContext('2d'), im = ex.createImageData(w, h), o = im.data, TH = 0.0016;
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x; if (!has[i]) continue; for (const j of [i + 1, i - 1, i + w, i - w]) if (has[j] && dep[i] - dep[j] > TH) { o[i * 4] = 26; o[i * 4 + 1] = 22; o[i * 4 + 2] = 38; o[i * 4 + 3] = 170; break; } }
    ex.putImageData(im, 0, 0); return edgeCv;
  }
  let olCv = null, tintCv = null;
  function outline(cv) {
    const w = cv.width, h = cv.height;
    if (!olCv) { olCv = document.createElement('canvas'); tintCv = document.createElement('canvas'); }
    if (olCv.width !== w || olCv.height !== h) { olCv.width = tintCv.width = w; olCv.height = tintCv.height = h; }
    const t = tintCv.getContext('2d'); t.clearRect(0, 0, w, h); t.globalCompositeOperation = 'source-over'; t.drawImage(cv, 0, 0); t.globalCompositeOperation = 'source-in'; t.fillStyle = night() ? '#141022' : '#2a2030'; t.fillRect(0, 0, w, h);
    const c = olCv.getContext('2d'); c.clearRect(0, 0, w, h); c.imageSmoothingEnabled = false;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) c.drawImage(tintCv, dx, dy);
    c.drawImage(cv, 0, 0);
    return olCv;
  }
  const ripple = (u, v) => rips.push([u, v, performance.now() / 1000]);

  // ---------- 天气 ----------
  function weatherTick(ctx, ar) {
    const fx = wfx(), u = Math.max(1, L.u / 1.5), n = Math.round((fx.rain * 90 + fx.snow * 60) * (ar.w * ar.h) / (480 * 420)), wind = (fx.wind || 0) * 18;
    while (drops.length < n) drops.push({ x: ar.x + Math.random() * (ar.w + 60) - 30, y: ar.y + Math.random() * ar.h, snow: fx.snow > 0 && (fx.rain === 0 || Math.random() < 0.5), v: 0.6 + Math.random() * 0.6 });
    if (drops.length > n) drops.length = n;
    const dt = 1 / 60;
    for (const d of drops) {
      if (d.snow) { d.y += 40 * d.v * dt * u; d.x += (Math.sin(d.y * 0.05 + d.v * 9) * 12 + wind) * dt * u; ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.beginPath(); ctx.arc(d.x, d.y, u * 0.7, 0, 6.3); ctx.fill(); }
      else { d.y += 320 * d.v * dt * u; d.x += wind * 3 * dt * u; ctx.strokeStyle = 'rgba(205,225,255,.5)'; ctx.lineWidth = Math.max(1, u * 0.5); ctx.beginPath(); ctx.moveTo(d.x, d.y); ctx.lineTo(d.x - wind * 0.05 * u, d.y - 5 * u); ctx.stroke(); }
      if (d.y > ar.y + ar.h) { d.x = ar.x + Math.random() * (ar.w + 60) - 30; d.y = ar.y - Math.random() * 30; }
    }
    if (fx.storm && flash <= 0 && Math.random() < 0.003) flash = 0.25;
    if (flash > 0) { flash -= dt; ctx.fillStyle = `rgba(255,255,240,${(flash * 1.2).toFixed(2)})`; ctx.fillRect(ar.x, ar.y, ar.w, ar.h); }
  }
  function glow(ctx, x, y, r, col = 'rgba(255,214,140,', a = 0.45) { const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col + a + ')'); g.addColorStop(1, col + '0)'); ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2); }
  const fishSpr = (() => { let c = null; return () => { if (c) return c; const a = PP.ART, s = a.spr(11, 7); s.ell(5, 3.5, 4.5, 2.6, (nx, ny) => (ny < -0.3 ? '#cfeafa' : ny > 0.4 ? '#7a9ad8' : '#a8c8f8')); s.set(2, 3, '#2a2026'); s.rect(9, 1, 2, 5, '#f2a6c2'); s.set(5, 0, '#f2a6c2'); s.set(5, 6, '#f2a6c2'); return (c = s.outline('#3a3a6a').canvas()); }; })();
  // 烟囱、排气管的顶（外部视角冒烟；锅炉柴越足冒得越多）
  // 古树水城只有一根真烟囱：地窖石炉的烟道，伸出地窖屋顶的平台
  const CHIMS = (() => { const r = F.RM.store; if (!r || !r.c) return []; const a = r.deg * Math.PI / 180, f = 4.35, s2 = -2.4; return [[r.c[0] + Math.cos(a) * f - Math.sin(a) * s2, r.c[1] + Math.sin(a) * f + Math.cos(a) * s2, Z[1] + 14.5]]; })();

  // ---------- 画 ----------
  // ---------- 俯视时的天空和远方（一整幅画：渐变的天、太阳光束或星月、远远在下面的田野、三层慢慢飘的积云） ----------
  const hs2 = (a, b) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };
  // One atlas per light condition, shared by both cameras. Build lobes only on a cache miss.
  const cloudBank=new Map();
  function animeCloud(ctx,cx,cy,R,seed,night,al){
    if(R<1 || cx+R*2.7<0)return;
    const fx=wfx(), ph=phase(), wet=!!(fx.rain||fx.storm||fx.snow||fx.cloud>.65);
    const shape=Math.abs(Math.round(seed))%9,key=ph+'|'+wet+'|'+shape;
    let cloud=cloudBank.get(key);
    if(!cloud){
      const tones=night ? ['#a3bee1','#7389b7','#46588e','#293e70'] :
        wet ? ['#e5e9ec','#cbd5dd','#98acc3','#788eac'] :
        ph==='dusk'?['#fff3b4','#ffca95','#df9d99','#887ca6'] :
        ph==='dawn'?['#fff8e5','#ffe6cf','#e6bfc9','#a49ec7'] :
        ['#fffdf1','#fafcff','#d3e7fc','#9cbde1'];
      cloud=document.createElement('canvas');cloud.width=480;cloud.height=212;
      const b=cloud.getContext('2d'), rand=i=>hs2(shape+1,i+10), peak=.31+rand(0)*.39;
      const lobe=(x,y,rx,ry,color)=>{
        b.fillStyle=color;b.beginPath();b.ellipse(x,y,rx,ry,-.055,0,Math.PI*2);b.fill();
      };
      const cloudLight=b.createLinearGradient(0,47,0,181);
      tones.forEach((col,i)=>cloudLight.addColorStop([0,.42,.8,1][i],col));
      // Wind stretches the windward edges into wisps; lumps share a lit rim.
      for(let i=0;i<9;i++){
        b.globalAlpha=.23+rand(i+510)*.29;
        lobe(64+rand(i+405)*344,136+rand(i+312)*30,28+rand(i+407)*41,2+rand(i+402)*5,tones[1]);
      }
      b.globalAlpha=1;
      lobe(240,157,198,21,cloudLight);
      for(let i=0;i<14;i++){
        const u=i/13,rise=Math.exp(-Math.pow((u-peak)*3.8,2)),r=14+rand(31+i)*13+rise*34;
        const x=62+u*349,y=150-rise*(37+rand(i)*20)-rand(i+17)*7;
        const dome=b.createRadialGradient(x+r*.36,y+r*.62,r*.14,x,y,r*1.18);
        dome.addColorStop(0,tones[2]);dome.addColorStop(.74,tones[1]);dome.addColorStop(.94,tones[0]);
        dome.addColorStop(1,tones[1]);
        lobe(x,y,r*1.33,r,dome);
        lobe(x+r*.54,y-r*.49,r*.57,r*.49,dome);
        for(let j=0;j<3;j++){
          const a=2.84+rand(600+i*3+j)*2.22;
          lobe(x+Math.cos(a)*r*1.13,y+Math.sin(a)*r*.85,r*.31,r*(.15+rand(710+i+j)*.22),dome);
        }
      }
      b.globalCompositeOperation='source-atop';
      b.globalAlpha=.74;b.fillStyle=cloudLight;b.fillRect(0,0,480,212);
      for(let i=0;i<22;i++){
        const x=48+rand(100+i)*386,y=138+rand(140+i)*38;
        b.globalAlpha=.16+rand(170+i)*.24;lobe(x,y,22+rand(50+i)*58,6+rand(70+i)*14,tones[3]);
      }
      b.globalCompositeOperation='source-over';b.globalAlpha=.62;
      for(let i=0;i<6;i++)lobe(60+rand(89+i)*360,174+rand(200+i)*23,15+rand(230+i)*34,1+rand(250+i)*3,tones[2]);
      if(cloudBank.size>=18)cloudBank.delete(cloudBank.keys().next().value);
      cloudBank.set(key,cloud);
    }
    ctx.save();ctx.imageSmoothingEnabled=true;ctx.globalAlpha*=al;
    ctx.drawImage(cloud,cx-R*2.4,cy-R*1.55,R*4.8,R*2.12);ctx.restore();
  }
  function skyline(ctx,x,y,w,h,lo,angleAt){
    if(y<-h*.3 || y>ctx.canvas.height+h*.42)return;
    const fog=lo.skyBot.map(v=>Math.round(255*v)), ph=phase();
    const tones=ph==='night'?[[40,52,91],[25,43,78],[16,36,62]]:
      ph==='dawn'||ph==='dusk'?[[154,135,176],[110,105,152],[71,83,118]]:
      [[126,165,205],[85,141,174],[49,115,135]];
    ctx.save();
    for(let layer=0;layer<3;layer++){
      const a0=layer*2.8, height=h*(.19-.041*layer),bottom=y+h*(.077+.028*layer),points=[];
      for(let i=0;i<=180;i++){
        const u=i/180,a=angleAt(u);
        const fold=(k,p)=>1-Math.abs(Math.sin(k*a+p));
        const crest=.16+.54*fold(3+layer,a0)+.28*fold(7+layer,2*a0)+.1*fold(19,a0)+.05*fold(47,a0*3)+.024*fold(103,2*a0);
        points.push([x+u*w,y+h*layer*.026-height*crest]);
      }
      const g=ctx.createLinearGradient(0,y-height,0,bottom);
      const color=k=>'rgb('+tones[layer].map((v,i)=>Math.round(v+(fog[i]-v)*k)).join(',')+')';
      g.addColorStop(0,color(.09));g.addColorStop(.68,color(.48));g.addColorStop(1,color(1));
      ctx.fillStyle=g;ctx.beginPath();ctx.moveTo(x,bottom);
      for(const p of points)ctx.lineTo(...p);ctx.lineTo(x+w,bottom);ctx.fill();
      ctx.save();ctx.clip();ctx.fillStyle=ph==='night'?'#9ab8ff12':'#fff6d937';ctx.beginPath();
      for(let i=1;i<points.length-1;i++){
        const [px,py]=points[i];
        if(points[i-1][1]<py||points[i+1][1]<py)continue;
        let j=i+1;
        ctx.moveTo(px,py);
        while(j<points.length&&points[j][1]>=points[j-1][1])ctx.lineTo(...points[j++]);
        const drop=points[j-1][1]-py;
        ctx.lineTo(px+drop*.36,py+drop*.68);ctx.lineTo(px-drop*.2,py+drop);
        ctx.lineTo(px+drop*.11,py+drop*.36);ctx.closePath();
      }
      ctx.fill();ctx.restore();
      if(layer===0 && ph!=='night'){
        // Broken snowfields on distant high ridges.
        ctx.fillStyle=ph==='day'?'#f5fcff99':'#ffebd275';
        ctx.beginPath();
        for(let i=1;i<points.length-1;i++){
          const [px,py]=points[i],depth=y-height*.66-py;
          if(depth<=0)continue;
          const jitter=Math.sin(107*angleAt(i/180))*.18;
          ctx.moveTo(...points[i-1]);ctx.lineTo(px,py);ctx.lineTo(...points[i+1]);
          ctx.lineTo(px+depth*.12,py+depth*(.46+jitter));ctx.lineTo(px-1.5,py+depth*(.71-jitter));ctx.closePath();
        }
        ctx.fill();
      }
      if(layer===2){
        // Sample a fixed angular grid so individual conifers stay put during turns.
        const start=angleAt(0),end=angleAt(1),scale=1024/Math.PI;
        if(Math.abs(end-start)<.001||Math.abs(end-start)>6.29)continue;
        ctx.fillStyle=color(.31);ctx.globalAlpha*=.71;ctx.beginPath();
        let i=0,lo=angleAt(0),hi=angleAt(1/180);
        for(let j=Math.ceil(start*scale);j<=end*scale;j++){
          while(i<179 && j/scale>hi){ i++;lo=hi;hi=angleAt((i+1)/180); }
          const v=i+(j/scale-lo)/(hi-lo),u=v/180;
          const a=j/scale, grove=Math.sin(a*48)+Math.sin(a*22);
          if(grove<-.56)continue;
          const px=x+u*w,py=points[i][1]+(points[i+1][1]-points[i][1])*(v-i);
          const ht=h*(.004+.009*hs2((j+8192)%2048,23))*(1+grove*.41);
          ctx.moveTo(px-ht*.31,py+1);ctx.lineTo(px,py-ht);ctx.lineTo(px+ht*.31,py+1);
        }
        ctx.fill();
      }
    }
    ctx.restore();
  }
  function drawIsoSky(ctx, now) {
    ctx.save(); ctx.beginPath(); ctx.rect(L.vx0, L.vy0, L.vw, L.vh); ctx.clip(); try { drawIsoSky0(ctx, now); } finally { ctx.restore(); }
  }
  function drawIsoSky0(ctx, now) {
    const x0 = L.vx0, y0 = L.vy0, w = L.vw, h = L.vh, lo = lightOpts(), ph = phase(), ngt = ph === 'night', c3 = (a) => `rgb(${a.map((v) => Math.round(v * 255)).join(',')})`, t = now / 1000, K = Math.min(w, h) / 500;
    const g = ctx.createLinearGradient(0, y0, 0, y0 + h); g.addColorStop(0, c3(lo.skyTop)); g.addColorStop(0.62, c3(lo.skyBot)); g.addColorStop(1, c3(lo.skyBot.map((v) => v * 0.92))); ctx.fillStyle = g; ctx.fillRect(x0, y0, w, h);
    const painted=PP.HORIZON?.paint(ctx,x0,y0,w,h,lo,cam().yaw);
    if(lo.cave||painted)return;
    if (ngt) { for (let i = 0; i < 120; i++) { const tw = 0.5 + 0.5 * Math.sin(t * 1.3 + i); ctx.globalAlpha = (0.3 + hs2(i, 3) * 0.7) * tw; ctx.fillStyle = '#fff8e8'; const r = (hs2(i, 4) < 0.1 ? 1.6 : 0.9) * K; ctx.fillRect(x0 + hs2(i, 1) * w, y0 + hs2(i, 2) * h * 0.6, r * 2, r * 2); }
      ctx.globalAlpha = 1; const mx = x0 + w * 0.82, my = y0 + h * 0.16, mr = 16 * K, mg = ctx.createRadialGradient(mx, my, mr, mx, my, mr * 5); mg.addColorStop(0, 'rgba(230,236,255,.35)'); mg.addColorStop(1, 'rgba(230,236,255,0)'); ctx.fillStyle = mg; ctx.fillRect(mx - mr * 5, my - mr * 5, mr * 10, mr * 10); ctx.fillStyle = '#f4f2e8'; ctx.beginPath(); ctx.arc(mx, my, mr, 0, 6.283); ctx.fill(); ctx.fillStyle = c3(lo.skyTop); ctx.beginPath(); ctx.arc(mx + mr * 0.45, my - mr * 0.2, mr * 0.85, 0, 6.283); ctx.fill(); }
    else if(!lo.rain && !wfx().storm && !wfx().snow) { const sx = x0 + w * 0.85, sy = y0 + h * (ph === 'dusk' || ph === 'dawn' ? 0.42 : 0.12), sr = h * 0.5, sg = ctx.createRadialGradient(sx, sy, 0, sx, sy, sr); sg.addColorStop(0, 'rgba(255,250,228,.95)'); sg.addColorStop(0.06, 'rgba(255,240,200,.7)'); sg.addColorStop(0.3, 'rgba(255,230,190,.16)'); sg.addColorStop(1, 'rgba(255,230,190,0)'); ctx.fillStyle = sg; ctx.fillRect(x0, y0, w, h);
      ctx.save(); ctx.globalCompositeOperation = 'lighter'; for (let i = 0; i < 5; i++) { const a = 2.2 + i * 0.12 + Math.sin(t * 0.1 + i) * 0.02, len = h * 1.6, wd = h * (0.03 + hs2(i, 7) * 0.05); ctx.fillStyle = `rgba(255,240,200,${0.05 + hs2(i, 8) * 0.04})`; ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + Math.cos(a - 0.02) * len, sy + Math.sin(a - 0.02) * len); ctx.lineTo(sx + Math.cos(a + 0.02) * len + wd, sy + Math.sin(a + 0.02) * len); ctx.closePath(); ctx.fill(); } ctx.restore(); }
    skyline(ctx,x0,y0+h*.68,w,h,lo,u=>u*1.85+t*.00065);
    const mist=ctx.createLinearGradient(0,y0+h*.69,0,y0+h);
    mist.addColorStop(0,'rgba('+lo.skyBot.map(v=>Math.round(v*255)).join(',')+',0)');
    mist.addColorStop(.48,c3(lo.skyBot));mist.addColorStop(1,c3(lo.skyTop));
    ctx.fillStyle=mist;ctx.fillRect(x0,y0+h*.69,w,h*.31);
    // 三层积云：远处小而淡、慢；浮岛背后大一点；最下面一片云海
    for (const [ly, cnt, sz, sp, al] of [[0.28, 5, 0.07, 3, 0.55], [0.5, 4, 0.11, 6, 0.8], [0.86, 7, 0.13, 10, 0.92]]) for (let i = 0; i < cnt; i++) { const R = h * sz * (0.8 + hs2(i, ly * 10) * 0.5), span = w + R * 8, xx = x0 - R * 4 + ((hs2(i, ly * 7) * span + t * sp * K) % span), yy = y0 + h * ly + (hs2(i, ly * 3) - 0.5) * h * 0.08; animeCloud(ctx, xx, yy, R, i * 13 + ly * 100, ngt, al * (ngt ? 0.38 : 1)); }
  }
  // 伙伴卡片：一次看清一位伙伴，左右切换全部已认养伙伴，窄窗口自动收紧。
  let petBarEl = null, petBarK = '', petBarT = 0, petBarId = '', petBarFold = false;
  function petBar() {
    const show=G.isle && L && S().petBar!==false, now=performance.now(), pets=show?G.pets.filter(p=>!p.d.wild):[];
    if(!show || !pets.length){if(petBarEl){petBarEl.remove();petBarEl=null;petBarK='';}return;}
    if(now-petBarT<500 && petBarEl)return;petBarT=now;
    const identity=p=>String(p.d.id || p.uid || p.name);
    let ix=pets.findIndex(p=>identity(p)===petBarId);if(ix<0){ix=Math.max(0,pets.indexOf(fp?fp.p:G.pets.find(p=>p.d.id===S().mainId)));petBarId=identity(pets[ix]);}
    const p=pets[ix],n=p.n||{},why=p.d.trip?null:PP.econ.canTrip?PP.econ.canTrip(p):null,title=PP.econ.growth(p).title;
    const icons={hunger:'M4 13c0-5 4-9 8-9s8 4 8 9v4a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3z M8 8l1 3m6-4-1 3',thirst:'M12 3c-2 4-7 8-7 12a7 7 0 0 0 14 0c0-4-5-8-7-12z M8 15a4 4 0 0 0 3 3',energy:'m13 3-8 11h6l-1 7 9-12h-6z',fun:'M20 9c0 5-8 11-8 11S4 14 4 9a4 4 0 0 1 8-1 4 4 0 0 1 8 1z',paw:'M12 11c-2 0-2 2-4 3-2 1-2 5 1 5l3-1 3 1c3 0 3-4 1-5-2-1-2-3-4-3z M7 7a1.5 2 0 1 0 0 .1z M12 4a1.5 2 0 1 0 0 .1z M17 7a1.5 2 0 1 0 0 .1z'};
    const icon=k=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${icons[k]}"/></svg>`;
    const metric=(key,label)=>{const value=Math.round(U.clamp(Number(n[key])||0,0,100)),low=value<25,warn=value<45;return `<div class="petmetric ${low?'low':warn?'warn':''}" title="${label} ${value}/100"><div class="petmetric-label">${icon(key)}<span>${label}</span><b>${value}</b></div><span class="petmeter" role="meter" aria-label="${label}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${value}"><i style="width:${value}%"></i></span></div>`;};
    const status=p.d.trip?'正在外面探险':why?String(why):'状态很好，可以出门探险',brief=status.replace(/（[^）]*）/g,'');
    const compact=!fp&&(L.vw<320||L.vh<260),collapsed=(fp?!fp.petExpanded:petBarFold)||compact;
    // 小窗口以第一行实际余量排布，头像留在地图和操作按钮之间。不要遮住准星或操作进度。
    const barLeft=fp&&S().fpMap!==false?Math.round(U.clamp(Math.min(L.vw,L.vh)*.23,112,184))+25:8;
    const barRight=fp&&fpBarEl?.isConnected?fpBarEl.getBoundingClientRect().left-L.vx0-8:L.vw-8;
    const room=Math.max(0,barRight-barLeft),tiny=!!fp&&collapsed&&room<194;
    const width=fp&&collapsed?(tiny?40:Math.min(263,room)):Math.max(136,Math.min(360,L.vw-20));
    const left=!fp?L.vw-width/2-10:!collapsed?L.vw*.5:room<width?L.vw-31:
      U.clamp(L.vw*.5,barLeft+width*.5,barRight-width*.5);
    const top=fp&&((!collapsed&&room<width)||(tiny&&room<width))?Math.min(69,L.vh*.23):9;
    const mood=Math.round(Math.min(n.hunger,n.thirst,n.energy,n.fun));
    const info=[p.name,'饱腹 '+Math.round(n.hunger),'水分 '+Math.round(n.thirst),'精力 '+Math.round(n.energy),'心情 '+Math.round(n.fun)].join(' · ');
    const html=`<div class="petcard-head"><button type="button" class="petcard-emblem" data-pet-action="fold" title="${esc(info)}" aria-label="${esc(info)}" aria-expanded="${!collapsed}">${icon('paw')}</button><div class="petcard-name" title="${esc(status)}"><b>${esc(p.name)}</b><span>${esc((PP.SPECIES[p.d.species]||{}).name||'伙伴')}<i>${esc(title)}</i></span></div><div class="petcard-switch">${pets.length>1?`<button data-pet-action="prev" aria-label="上一位伙伴">‹</button><small>${ix+1} / ${pets.length}</small><button data-pet-action="next" aria-label="下一位伙伴">›</button>`:''}</div><button class="petcard-quickfeed" data-pet-action="feed" aria-label="喂食" title="打开背包喂食">＋</button><button class="petcard-fold" data-pet-action="fold" aria-label="${collapsed?'展开':'收起'}状态" aria-expanded="${!collapsed}">${collapsed?'⌄':'⌃'}</button></div><div class="petcard-needs">${metric('hunger','饱腹')}${metric('thirst','水分')}${metric('energy','精力')}${metric('fun','心情')}</div><div class="petcard-foot"><span class="petcard-status ${why?'warn':''}" title="${esc(status)}"><i></i>${esc(brief)}</span><button class="petcard-feed" data-pet-action="feed">喂食<span>＋</span></button></div>`;
    const k=html+'|'+[L.vx0,L.vy0,L.vw,L.vh,!!fp,compact,collapsed,tiny,left,width,top,p.d.species,p.d.coat,mood<25].join(',');
    if(!petBarEl){petBarEl=document.createElement('section');petBarEl.className='petbar';petBarEl.setAttribute('aria-label','伙伴状态');document.getElementById('ui').appendChild(petBarEl);
      petBarEl.addEventListener('mousedown',ev=>ev.stopPropagation());petBarEl.addEventListener('keydown',ev=>{if(!fp||ev.key==='Enter'||ev.key===' ')ev.stopPropagation();});
      petBarEl.addEventListener('click',ev=>{const b=ev.target.closest('button[data-pet-action]');if(!b)return;ev.stopPropagation();const all=G.pets.filter(q=>!q.d.wild),index=all.findIndex(q=>identity(q)===petBarId),action=b.dataset.petAction;
        if(action==='prev'||action==='next'){if(all.length)petBarId=identity(all[(Math.max(0,index)+(action==='next'?1:all.length-1))%all.length]);}
        else if(action==='fold'){if(fp)fp.petExpanded=!fp.petExpanded;else petBarFold=!petBarFold;}
        else if(action==='feed'){const selected=all[index];if(!selected)return;if(fp)lookFree();PP.econ.openPanel('bag',{pet:selected});}
        petBarT=0;petBar();
      });
      petBarEl.addEventListener('mouseenter',()=>{if(fp)fp.overUI=true;});petBarEl.addEventListener('mouseleave',()=>{if(fp)fp.overUI=false;});
    }
    if(k!==petBarK){const active=petBarEl.contains(document.activeElement)?document.activeElement.dataset.petAction:null;petBarK=k;petBarEl.innerHTML=html;
      petBarEl.classList.toggle('is-compact',compact);petBarEl.classList.toggle('is-folded',collapsed);
      petBarEl.classList.toggle('is-tiny',tiny);petBarEl.classList.toggle('needs-help',mood<25);
      petBarEl.style.width=width+'px';petBarEl.style.left=(L.vx0+left)+'px';petBarEl.style.top=(L.vy0+top)+'px';
      try{
        const a=PP.CHART.portrait(p.d);
        if(a){
          const cv=document.createElement('canvas');cv.width=a.width;cv.height=a.height;cv.getContext('2d').drawImage(a,0,0);
          petBarEl.querySelector('.petcard-emblem').replaceChildren(cv);
        }
      }catch(e){/* 自定义伙伴没有标准调色板时沿用爪印。 */}
      if(active){const button=Array.from(petBarEl.querySelectorAll(`[data-pet-action="${active}"]`)).find(b=>b.offsetParent);if(button)button.focus({preventScroll:true});}PP.refreshInteractive&&PP.refreshInteractive();}
  }
  function renderBack(ctx) {
    try { petBar(); } catch (e) {}
    for (const p of G.all) { if (p.inDen && (p.action !== 'isleUse' || !G.isle)) p.inDen = false; p.isleHide = !!G.isle && (destId() ? true : hidden(p)); } // 在传送门那头：2D 形象一律不画（第三人称时主角按 3D 画）
    if (G.isle) { followTick(); watchdog(); }
    if (!G.isle) return;
    if (!fp && !warm.on && !PP.noWarm) { warm.on = true; setTimeout(warmLoop, 400); }
    if (!L) layout();
    if(fp){
      inViewFrame=true;
      try {fpFrame(ctx);} catch(e){console.error(e);}
      finally {inViewFrame=false;frameMesh=null;}
      return;
    }
    const u = L.u, nt = night(), now = performance.now(), fx = wfx(), wind = fx.wind || 0, pw = power();
    ctx.save();
    const cv = glOK && g3.ok() && render3d();
    const bgOn = S().isleBg !== false; /* 浮岛视图可以隐藏背景，只显示浮岛（左上角 🖼） */
    if (cut == null && !focus && bgOn) { try { drawIsoSky(ctx, now); } catch (e) {} }
    // 云海中缓慢飘过的水汽，始终在实体和植被背后，并受浮岛窗口裁剪。
    if (cut==null && !focus && bgOn && !destId()) {
      ctx.save();
      ctx.beginPath();ctx.rect(L.vx0,L.vy0,L.vw,L.vh);ctx.clip();
      for(let i=0;i<5;i++){
        const span=L.vw+140*u,r=(20+hs2(i,2)*26)*u;
        const x=L.vx0-70*u+(hs2(i,3)*span+now*.0008*u*(1+hs2(i,4)*1.8))%span;
        const y=L.vy0+L.vh*(.79+.18*hs2(i,8));
        ctx.save();ctx.translate(x,y);ctx.scale(1,.23);
        const mist=ctx.createRadialGradient(0,0,0,0,0,r);
        mist.addColorStop(0,nt?'rgba(142,177,220,.12)':'rgba(250,253,255,.48)');
        mist.addColorStop(.48,nt?'rgba(142,177,220,.066)':'rgba(226,246,255,.21)');
        mist.addColorStop(1,'rgba(215,246,255,0)');
        ctx.fillStyle=mist;ctx.fillRect(-r,-r,2*r,2*r);ctx.restore();
      }
      ctx.restore();
    }
    if (cv) { ctx.imageSmoothingEnabled = false; const q = pixK(), d = DPR(); ctx.drawImage(cv, Math.round(L.vx0 * d) / d, Math.round(L.vy0 * d) / d, cv.width * q, cv.height * q); }
    if (cv) { try { lifeLayer(ctx); } catch (e) {} }
    else { glOK = false; ctx.fillStyle = 'rgba(40,30,50,.8)'; ctx.fillRect(L.x0 + L.w * 0.1, L.y0 + L.h * 0.45, L.w * 0.8, 40); ctx.fillStyle = '#fff'; ctx.font = PP.FONT(12); ctx.fillText('这台电脑没法开启 3D 渲染（WebGL2），浮岛画不出来', L.x0 + L.w * 0.12, L.y0 + L.h * 0.45 + 24); }
    if (cut == null && !destId()) {
      CHIMS.forEach(([a, b, c], i) => { if (Math.random() < (i === 0 ? 0.04 + pw * 0.1 : cooking && i === 1 ? 0.12 : 0.02)) smoke.push({ x: cx(a, b), y: cy(a, b, c), t: 0 }); });
      const fall=PP.CITY?.fallMist;
      if(fall && Math.random()<.43) smoke.push({
        x:cx(fall[0],fall[1])+U.rand(-2.1,2.1), y:cy(...fall)+U.rand(-1.,1.),
        t:0,mist:true,phase:Math.random()*6.28
      });
      for (const [a, b] of F.WING_ROOTS) if (Math.random() < pw * 0.06) smoke.push({ x: cx(a, b), y: cy(a, b, Z[2] + 13), t: 0 });
      if (nt || phase() === 'dusk') { for (const [i,[a,b]] of LAMPS.entries()) if (!E().fixtures?.[PK.lamp+i]) glow(ctx, scrU(a, b+.5), scrV(a, b+.5, 5.1), 16 * u, 'rgba(255,214,140,', 0.34); (E().isleDeco || []).forEach((id, i) => { if (id === 'lampPost' || id === 'lantern') glow(ctx, scrU(SLOTS[i][0], SLOTS[i][1]), scrV(SLOTS[i][0], SLOTS[i][1], id === 'lampPost' ? 11 : 2), 18 * u); }); }
      if (nt && season() === 'summer' && !fx.rain) { ctx.fillStyle = '#fff6a0'; for (let i = 0; i < 9; i++) { const t = now / 1000 + i * 3.1; if (Math.sin(t * 2.3 + i) > 0) { const pu = 18 + ((i * 13 + Math.sin(t) * 4) % 30), pv = 24 + ((i * 7 + Math.cos(t * 0.8) * 4) % 22); ctx.beginPath(); ctx.arc(scrU(pu, pv), scrV(pu, pv, 4 + Math.sin(t * 2) * 3), u * 0.6, 0, 6.3); ctx.fill(); } } }
    } else {
      if (cut === 0) glow(ctx, scrU(12, 13), scrV(12, 13, Z[0] + 3), (18 + fort().fuel / 6) * u, 'rgba(255,150,70,', 0.32 + Math.sin(now / 150) * 0.04);
      if (cut === 1 && cooking) glow(ctx, scrU(23, 10.6), scrV(23, 10.6, 7), 26 * u, 'rgba(255,170,90,', 0.36);
      if (nt || phase() === 'dusk') for (const it of FURN.layout(E())) { const d = FURN.D[it.f]; if(d.light && (!focus||focus===it.room) && F.roomLv(it.room || 'living') === cut){
        const [a,b]=F.toW(F.frameOf(it.room||'living'),it.u,it.v);
        glow(ctx,scrU(a,b),scrV(a,b,Z[cut]+d.light[2]*F.FS),Math.min(46,3.8*u),'rgba(255,219,162,',.17);
      } }
      if (cut >= 1 && !focus && (nt || phase() === 'dusk')) for (const [i,[a,b]] of LAMPS.entries()) if (!E().fixtures?.[PK.lamp+i]) glow(ctx, scrU(a, b+.5), scrV(a, b+.5, 5.1), 14 * u, 'rgba(255,214,140,', 0.28);
    }
    if (mark && now - mark.t < 700) { const k = (now - mark.t) / 700, x = scrU(mark.u, mark.v), y = scrV(mark.u, mark.v, mark.z); ctx.strokeStyle = `rgba(255,255,255,${1 - k})`; ctx.lineWidth = u; ctx.beginPath(); ctx.ellipse(x, y, (2 + k * 5) * u, (1 + k * 2.5) * u, 0, 0, Math.PI * 2); ctx.stroke(); }
    smoke = smoke.filter((m) => (m.t += 1 / 60) < (m.mist ? 1.6 : 3));
    for (const m of smoke) {
      const fade=1-m.t/(m.mist?1.6:3), speed=mir()?-1:1;
      const x=m.mist?sx(m.x+Math.sin(m.t*2+m.phase)*2.1+m.t*wind*3):sx(m.x+Math.sin(m.t*2)*2+m.t*(3+wind*4)*speed);
      const y=m.mist?sy(m.y+m.t*4):sy(m.y-m.t*8);
      const radius=(m.mist?2.4+m.t*4.6:1.55+m.t*2.2)*u;
      const cloud=ctx.createRadialGradient(x,y,0,x,y,radius);
      const color=m.mist?'200,239,255':nt?'186,184,209':'248,245,234';
      cloud.addColorStop(0,'rgba('+color+','+fade*(nt?.24:.39)+')');
      cloud.addColorStop(.46,'rgba('+color+','+fade*(nt?.105:.18)+')');
      cloud.addColorStop(1,'rgba('+color+',0)');
      ctx.fillStyle=cloud;ctx.fillRect(x-radius,y-radius,2*radius,2*radius);
    }
    ctx.restore();
  }
  function rodTip(p) {
    const S2 = G.S, f = p.fishing, t = (performance.now() - f.t0) / 1000; let a = 0.6;
    if (f.ph === 'cast') a = t < 0.35 ? 0.6 + t * 4 : Math.max(0.5, 2 - (t - 0.35) * 6); else if (f.ph === 'bite') a = 0.4 + Math.sin(t * 30) * 0.1; else if (f.ph === 'reel') a = 1.3;
    const bx = p.x + p.facing * 5 * S2, by = p.y - 11 * S2, len = 20 * S2;
    return [bx, by, bx + p.facing * Math.cos(a) * len, by - Math.sin(a) * len];
  }
  function drawFishing(ctx, p, now) {
    const u = L.u, f = p.fishing, t = (now - f.t0) / 1000, [bx0, by0, tx, ty] = rodTip(p), bobX = scrU(BOB.u, BOB.v), bobY0 = scrV(BOB.u, BOB.v, POOL.z);
    let bobY = bobY0 + Math.sin(now / 400) * u * 0.4, cst = 1;
    if (f.ph === 'cast') cst = U.clamp((t - 0.35) / 0.45, 0, 1); if (f.ph === 'nibble') bobY += (Math.sin(t * 18) > 0.6 ? 1.2 * u : 0); if (f.ph === 'bite') bobY += 2 * u;
    ctx.lineCap = 'round'; ctx.strokeStyle = '#6a4430'; ctx.lineWidth = Math.max(1.5, u * 0.6); ctx.beginPath(); ctx.moveTo(bx0, by0); ctx.lineTo(tx, ty); ctx.stroke();
    if (cst <= 0) return;
    const ex = tx + (bobX - tx) * cst, ey = ty + (bobY - ty) * cst - Math.sin(cst * Math.PI) * 14 * u;
    ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = Math.max(1, u * 0.25); ctx.beginPath(); ctx.moveTo(tx, ty);
    if (f.ph === 'reel' || f.ph === 'bite') ctx.lineTo(ex, ey); else ctx.quadraticCurveTo((tx + ex) / 2, Math.max(ty, ey) + 4 * u, ex, ey); ctx.stroke();
    if (f.ph !== 'reel') { ctx.fillStyle = '#e8405a'; ctx.beginPath(); ctx.arc(ex, ey - u * 0.6, 1.1 * u, Math.PI, 0); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(ex, ey - u * 0.6, 1.1 * u, 0, Math.PI); ctx.fill(); }
    if (f.ph === 'bite') PP.drawPixelLabel(ctx, '快点我！收竿', bobX, bobY0 - 10 * u, { size: 11, bg: '#ffd36a' });
    if (f.ph === 'reel') {
      const k = U.clamp(t / 0.8, 0, 1), fxp = bobX + (p.x - bobX) * k, fyp = bobY0 + (p.y - 20 * G.S - bobY0) * k - Math.sin(k * Math.PI) * 26 * u, fc = fishSpr(), fs = Math.max(1, Math.round(u * 0.6));
      if (f.got) { ctx.imageSmoothingEnabled = false; ctx.save(); ctx.translate(fxp, fyp); ctx.rotate(k * 6); ctx.drawImage(fc, -fc.width * fs / 2, -fc.height * fs / 2, fc.width * fs, fc.height * fs); ctx.restore(); ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(fxp, fyp); ctx.stroke(); }
      if (t < 0.4) for (let i = 0; i < 7; i++) { ctx.fillStyle = 'rgba(255,255,255,.95)'; ctx.beginPath(); ctx.arc(bobX + Math.cos(i * 0.9) * t * 24 * u, bobY0 - Math.abs(Math.sin(i * 0.9)) * t * 22 * u + t * t * 40 * u, u * 0.5, 0, 6.3); ctx.fill(); }
    }
  }
  function drawTool(ctx, p, now) {
    const S2 = G.S, t = (now - p.tool.t0) / 1000, hx = p.x + p.facing * 8 * S2, hy = p.y - 9 * S2, f = p.facing;
    ctx.save(); ctx.translate(hx, hy); ctx.scale(f * S2, S2);
    if (p.tool.k === 'can') { const tilt = Math.min(0.7, t * 2) * (p.tool.pour ? 1 : 0.2); ctx.rotate(tilt); ctx.fillStyle = '#7fb8d8'; ctx.strokeStyle = '#2a3a4a'; ctx.lineWidth = 0.6; ctx.beginPath(); ctx.rect(-3, -3, 6, 5); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.moveTo(3, -1); ctx.lineTo(7, -4); ctx.lineTo(7.6, -3.2); ctx.lineTo(3, 0.6); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.arc(-3.4, -0.6, 2, 1.2, 5); ctx.stroke(); }
    else if (p.tool.k === 'basket') { ctx.fillStyle = '#c89a5a'; ctx.strokeStyle = '#5a3a28'; ctx.lineWidth = 0.6; ctx.beginPath(); ctx.moveTo(-4, -1); ctx.lineTo(4, -1); ctx.lineTo(3, 3); ctx.lineTo(-3, 3); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.arc(0, -1, 3.6, Math.PI, 0); ctx.stroke(); if (p.tool.full) { ctx.fillStyle = p.tool.col || '#f08a3a'; for (const [a, b] of [[-2, -2], [0.4, -2.6], [2, -1.8]]) { ctx.beginPath(); ctx.arc(a, b, 1.4, 0, 6.3); ctx.fill(); } } }
    else if (p.tool.k === 'wood') { ctx.strokeStyle = '#3a2418'; ctx.lineWidth = 0.6; for (let i = 0; i < 4; i++) { ctx.fillStyle = i % 2 ? '#a8784a' : '#8a5a3a'; ctx.beginPath(); ctx.rect(-4 + (i % 2), -3 + i * 1.5, 8, 1.6); ctx.fill(); ctx.stroke(); } }
    else if (p.tool.k === 'egg') { ctx.fillStyle = '#f8f0e0'; ctx.strokeStyle = '#5a4a3a'; ctx.lineWidth = 0.6; ctx.beginPath(); ctx.ellipse(0, -1, 2, 2.6, 0, 0, 6.3); ctx.fill(); ctx.stroke(); }
    ctx.restore();
  }
  // 萤火虫和落花沿着临水花廊飘动。
  const [FCU,FCV] = (()=>{const r=F.MD?.bower?.r;return r ? [(r[0]+r[2])/2,(r[1]+r[3])/2] : CEN;})();
  function lifeLayer(ctx) {
    if (focus) return; // 详细视图只看屋里
    const now = performance.now(), t = now / 1000, s = Math.max(1, Math.round(L.u * 0.42)), e = E();
    if (cut == null) {
      if ((e.glowUntil || 0) > Date.now()) for (let i = 0; i < 22; i++) { const a = t * 0.3 + i * 2.39, u = FCU + Math.cos(a * 0.7 + i) * (4 + (i % 5) * 1.4), v = FCV + Math.sin(a * 0.9 + i * 1.3) * (3.5 + (i % 4) * 1.3), z = 3 + Math.sin(t * 1.3 + i) * 2, k = 0.5 + 0.5 * Math.sin(t * 3 + i * 1.7); if (k < 0.2) continue; const x = scrU(u, v), y = scrV(u, v, z); ctx.fillStyle = `rgba(200,255,140,${0.25 * k})`; ctx.fillRect(x - 2 * s, y - 2 * s, 5 * s, 5 * s); ctx.fillStyle = `rgba(240,255,170,${k})`; ctx.fillRect(x, y, s, s); }
      if ((e.petalUntil || 0) > Date.now()) for (let i = 0; i < 26; i++) { const k = (t * 0.12 + i * 0.137) % 1, x = L.x0 + ((i * 97) % 100) / 100 * L.w + Math.sin(t + i) * 10, y = L.y0 + k * L.h; ctx.fillStyle = i % 3 ? '#f8c8d4' : '#ffe8ee'; ctx.fillRect(Math.round(x), Math.round(y), 2 * s, s); }
    }
  }
  function quilt(ctx, p) {
    const S2 = G.S * (p.scaleMul || 1), w = 30 * S2, h = 9 * S2, x = p.x - w / 2, y = p.y - h - S2 + Math.sin(performance.now() / 700) * S2 * 0.4;
    ctx.fillStyle = '#3a2630'; ctx.fillRect(Math.round(x - S2), Math.round(y - S2), Math.round(w + 2 * S2), Math.round(h + 2 * S2));
    for (let j = 0; j < 3; j++) for (let i = 0; i < 6; i++) { ctx.fillStyle = (i + j) % 2 ? '#f2c6d2' : '#fbe4ec'; ctx.fillRect(Math.round(x + i * w / 6), Math.round(y + j * h / 3), Math.ceil(w / 6), Math.ceil(h / 3)); }
    ctx.fillStyle = '#fffaf2'; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(2 * S2));
  }

  // ---------- 家具：起居室和卧室里，你摆的 ----------
  // 每间能进去的房间都能摆家具（家具坐标是那间房自己的局部坐标）
  const fname = (rid) => (RM[rid] ? RM[rid].nm : rid);
  const rbox = (rid) => { const r = RM[rid]; return r.c ? [r.c[0] - r.c[2], r.c[1] - r.c[2], r.c[0] + r.c[2], r.c[1] + r.c[2]] : r.r; };
  const inRoomL = (rid, q, m = 0.35) => { const r = RM[rid]; if (r.c) return [[q[0], q[1]], [q[2], q[1]], [q[0], q[3]], [q[2], q[3]]].every(([u, v]) => Math.hypot(u - r.c[0], v - r.c[1]) <= r.c[2] - m - 0.2); return q[0] >= r.r[0] + m && q[1] >= r.r[1] + m && q[2] <= r.r[2] - m && q[3] <= r.r[3] - m; };
  const roomsHere = () => F.ROOMS.filter((r) => r.lv === cut).map((r) => r.id);
  let froom = 'living', fcat = 'living';
  const ovl = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
  // 门口要留出来：每扇门往屋里 2.8 格
  const doorKeeps = new Map();
  const doorKeep = (rid) => {
    if (doorKeeps.has(rid)) return doorKeeps.get(rid);
    const r = RM[rid], B = rbox(rid), fr = F.frameOf(rid), out = [];
    for (const p of F.PASS) {
      if (p.lv !== r.lv) continue;
      // 附属小屋的门用小屋坐标保存；也要转换到大房间里预留，不能只比较坐标系是否相同。
      const [a,b,c,d] = p.r, pts = [[a,b],[c,b],[c,d],[a,d]].map(q => F.toL(fr, ...F.toW(p.F, ...q)));
      const q = [Math.min(...pts.map(p=>p[0])),Math.min(...pts.map(p=>p[1])),Math.max(...pts.map(p=>p[0])),Math.max(...pts.map(p=>p[1]))];
      if (q[2] > B[0] - 0.5 && q[0] < B[2] + 0.5 && q[3] > B[1] - 0.5 && q[1] < B[3] + 0.5) out.push([q[0]-1.5,q[1]-1.5,q[2]+1.5,q[3]+1.5]);
    }
    doorKeeps.set(rid, out); return out;
  };
  function fOK(it, i) {
    const d = FURN.D[it.f], rid = it.room || 'living', r = FURN.rect(it);
    if (!RM[rid] || !inRoomL(rid, r)) return (fOK.why = '出了房间', false);
    for (const q of F.RAMPS) if (!q.out && (q.a === RM[rid].lv || q.b === RM[rid].lv) && !F.frameOf(rid) && ovl(r, q.axis === 'u' ? [q.u0 - 3.5, q.v0 - 1.2, q.u1 + 3.5, q.v1 + 1.2] : [q.u0 - 1.2, q.v0 - 3.5, q.u1 + 1.2, q.v1 + 3.5])) return (fOK.why = '楼梯', false); // 楼梯两头的平台也要空着
    // 旧存档的首次比例迁移沿用创建时的摆法，完成后再启用更严格的防穿插检查。
    const migrating=!(E().layoutV>=10);
    if(d.walk&&migrating)return true;
    if (d.walk) {
      // 地毯可以铺在桌脚下。两个同高度的地毯会闪烁，靠垫也不能嵌进墙或柜里。
      const others=FURN.layout(E());
      for(let j=0;j<others.length;j++){
        const o=others[j], type=FURN.D[o.f];
        if(j===i || (o.room||'living')!==rid || !!d.flat!==!!type.flat)continue;
        if(ovl(r,FURN.rect(o,-.035)))return (fOK.why=d.flat?'地毯重叠':'靠垫与家具重叠',false);
      }
      if(!d.flat){
        for(const f of F.FIX) if(f.room===rid && (f.obL||f.ob).some(b=>ovl(r,b)))return (fOK.why='固定陈设',false);
        if(doorKeep(rid).some(b=>ovl(r,b)))return (fOK.why='门口',false);
      }
      return true;
    }
    for (const f of F.FIX) if (f.room === rid) for (const b of f.obL || f.ob) if (ovl(r, b)) return (fOK.why = '固定陈设 ' + f.do, false);
    if (rid === 'bedroom' && ovl(r, [27.4, 6.5, 31.4, 8.4])) return (fOK.why = '壁炉', false); // 壁炉
    // 独立展品占地小，按门框留出实际门洞和肩宽。放下后仍要验每个入口和家具使用面。
    for (const b of doorKeep(rid)) {
      let safe=b;
      if(d.souvenir||d.exhibit){
        // 小附室的开门面在本地 x 轴，固定窗座在对面。门洞本身不缩短。
        const [x,y]=RM[rid].hut?[1.43,1.03]:[.96,.96];
        safe=[b[0]+x,b[1]+y,b[2]-x,b[3]-y];
      }
      if (ovl(r, safe)) return (fOK.why = '门口', false);
    }
    const L0 = FURN.layout(E());
    for (let j = 0; j < L0.length; j++) { if (j === i) continue; const o = L0[j]; if ((o.room || 'living') !== rid) continue; if ((migrating?FURN.D[o.f].walk:FURN.D[o.f].flat)) { if (ovl(r, [o.u - 1.2, o.v - 1.2, o.u + 1.2, o.v + 1.2])) return (fOK.why = '地毯中心 ' + o.f, false); continue; } if (ovl(r, FURN.rect(o, -0.05))) return (fOK.why = '家具 ' + o.f, false); }
    return true;
  }
  function fFree(it, i) {
    const rid = it.room || 'living', R0 = rbox(rid), cu = (R0[0] + R0[2]) / 2, cv = (R0[1] + R0[3]) / 2, c = Object.assign({}, it);
    for (let rad = 0; rad < 14; rad += 0.5) for (let a = 0; a < 16; a++) { c.u = Math.round((cu + Math.cos(a / 8 * Math.PI) * rad) * 2) / 2; c.v = Math.round((cv + Math.sin(a / 8 * Math.PI) * rad) * 2) / 2; for (const r of [it.r, (it.r + 1) % 4]) { c.r = r; if (fOK(c, i)) return Object.assign({}, c); } }
    return null;
  }
  // 只为温室的双门通道做一次修复。其余在用的房间保持原顺序、角度、精确坐标。
  function clearGlasshouse(e){
    if(e.glassWalk || e.layoutV!==10 || !RM.green)return;
    const layout=FURN.layout(e), keep=layout.map((it,i)=>({it,i}))
      .filter(({it})=>it.room==='green' && !FURN.D[it.f]?.flat);
    const moved=[];
    for(let j=keep.length-1;j>=0;j--){
      const {it,i}=keep[j];
      if(fOK(it,i) || !/^(门口|固定陈设|出了房间)/.test(fOK.why||''))continue;
      moved.unshift({it,i});layout.splice(i,1);
    }
    for(const {it,i} of moved){
      // 空位必须仍能抵达所有盆栽。放不下则只收回陈设，仓库的拥有权和购买记录不动。
      if(placeReach(e,it)){
        const placed=layout.pop();
        layout.splice(Math.min(i,layout.length),0,placed);
      }
    }
    e.glassWalk=1;
    if(moved.length){propKey='';dirty();}
    PP.save.soon();
  }
  // 旧的原装厨房把挂锅架放在后门动线上。有人改动过任何一件或添了家具就保留其选择。
  function openStockKitchen(e){
    const items=e.layout?.filter(it=>it.room==='kitchen')||[];
    if(items.length!==2)return;
    const rack=items.find(it=>it.f==='potrack'),vase=items.find(it=>it.f==='vase');
    if(!rack||!vase||rack.u!==37.5||rack.v!==33.5||rack.r||vase.u!==36||vase.v!==35||vase.r)return;
    Object.assign(rack,{u:34.5,v:35,r:3});Object.assign(vase,{v:36.5,r:2});
    propKey='';dirty();PP.save.soon();
  }
  // 老存档：原来的小屋（楼下 + 阁楼）→ 浮岛的起居室和卧室，按比例搬过去，放不下的收起来
  function migrateFurn() {
    const e = E(); if(!e)return; if(FURN.startHome(e)){dirty();PP.save.soon();return;} if(e.layoutV>=10){openStockKitchen(e);return clearGlasshouse(e);} /* 10：附属小屋的旋转门道也要留出，迁移旧存档里挡门的家具 */ if (e.layoutV >= 4) { repairFurn(e); return; } if (e.layoutV === 3) { furnish2(e); return; } if (e.layoutV === 2) { furnishRooms(e); return; }
    const L0 = FURN.layout(e), out = [];
    const map = (it) => { const bed = !!it.lv, rid = bed ? 'bedroom' : 'living', R0 = RM[rid].r, src = bed ? [4, 4, 22, 18] : [4, 4, 37.8, 32.6]; return Object.assign({}, it, { room: rid, lv: undefined, u: R0[0] + 1 + ((it.u - src[0]) / (src[2] - src[0])) * (R0[2] - R0[0] - 2), v: R0[1] + 1 + ((it.v - src[1]) / (src[3] - src[1])) * (R0[3] - R0[1] - 2) }); };
    e.layout = []; for (const it of L0) { const n = map(it); delete n.lv; e.layout.push(n); const i = e.layout.length - 1; if (!fOK(n, i)) { const f = fFree(n, i); if (f) e.layout[i] = f; else e.layout.pop(); } }
    e.layoutV = 2; furnishRooms(e); dirty(); PP.save.soon();
  }
  // 第一次进到浮岛 2.0：给每间房先摆上一套合适的家具（之后随你挪、收、换）
  const ROOM_SET = { kitchen: ['cupboard', 'potrack', 'jars', 'flour'], dining: ['bench', 'pantry', 'candle', 'teacart'], bath: ['washstand', 'towel', 'mirror', 'duck'], hall: ['clock', 'rugrun', 'hangplant', 'screen'], workshop: ['toolwall', 'vise', 'parts', 'anvil'], library: ['globe', 'ladder', 'readlamp', 'bigshelf'], attic: ['easel', 'horse', 'clothtrunk', 'telescope'], store: ['crates', 'jars'], shed: ['crates'], laundry: ['towel', 'hangplant'], cockpit: ['telescope', 'rugsq'], living: ['fern', 'hangplant'], bedroom: ['screen', 'stove0'] };
  // 摆了这件之后，这间房的门、固定陈设、其他家具是不是都还走得到（只在这间房附近做一次小范围的寻路）
  function reachOK(rid) {
    reachOK.why='';
    const r = RM[rid], lv = r.lv, B0 = rbox(rid), fr = F.frameOf(rid), C4 = [[B0[0], B0[1]], [B0[2], B0[1]], [B0[0], B0[3]], [B0[2], B0[3]]].map(([u, v]) => F.toW(fr, u, v));
    const sn = (x) => Math.floor((x - G0) / GS) * GS + G0, B = [sn(Math.min(...C4.map((q) => q[0])) - 3), sn(Math.min(...C4.map((q) => q[1])) - 3), Math.max(...C4.map((q) => q[0])) + 3, Math.max(...C4.map((q) => q[1])) + 3];
    // 试摆不修改当前寻路缓存。用同一张半格地图校验门和家具的实际可达性。
    const floor=PP.HOME_GRID.copy(extraObs())[lv];
    const okc=(u,v)=>{
      // 厨房的三道门通向同一露台。装修时必须能穿过厨房，不能从屋外绕到另一侧。
      if(rid==='kitchen'&&Math.hypot(u-r.c[0],v-r.c[1])>r.c[2]+.36)return false;
      const i=gi(u),j=gi(v);
      return i>=0&&j>=0&&i<GN&&j<GN&&floor[j*GN+i]===1;
    };
    const W = Math.ceil((B[2] - B[0]) / GS), Hh = Math.ceil((B[3] - B[1]) / GS), seen = new Uint8Array(W * Hh), q = [];
    const cell = (u, v) => [Math.round((u - B[0]) / GS), Math.round((v - B[1]) / GS)];
    const ovB = (p) => { const q = F.wBox(p.F, p.r); return q[2] > B[0] + 2 && q[0] < B[2] - 2 && q[3] > B[1] + 2 && q[1] < B[3] - 2; }, doors = F.PASS.filter((p) => p.lv === lv && ovB(p)).map((p) => F.toW(p.F, (p.r[0] + p.r[2]) / 2, (p.r[1] + p.r[3]) / 2));
    const seed = (u, v) => { let best = null, bd = 9; for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) { const uu = u + i * GS, vv = v + j * GS; if (okc(uu, vv)) { const d = Math.hypot(i, j); if (d < bd) { bd = d; best = cell(uu, vv); } } } return best; };
    const s0 = doors.length ? seed(...doors[0]) : seed(...F.toW(fr, (B0[0] + B0[2]) / 2, (B0[1] + B0[3]) / 2)); if (!s0){reachOK.why='无入口';return false;}
    seen[s0[1] * W + s0[0]] = 1; q.push(s0);
    while (q.length) { const [i, j] = q.pop(); for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const ni = i + di, nj = j + dj; if (ni < 0 || nj < 0 || ni >= W || nj >= Hh || seen[nj * W + ni]) continue; if (!okc(B[0] + ni * GS, B[1] + nj * GS)) { seen[nj * W + ni] = 2; continue; } seen[nj * W + ni] = 1; q.push([ni, nj]); } }
    const hit = (u, v) => { const [ci, cj] = cell(u, v); for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) { const ni = ci + i, nj = cj + j; if (ni >= 0 && nj >= 0 && ni < W && nj < Hh && seen[nj * W + ni] === 1 && Math.hypot(i, j) * GS < 2) return true; } return false; };
    if(rid==='kitchen')for(const d of doors){
      const [x,y]=cell(...d);
      if(!seen[y*W+x]){reachOK.why='厨房门道被堵住';return false;}
    }
    for (const d of doors) if (!hit(...d)){reachOK.why='未达入口 '+d;return false;}
    propKey = ''; for (const pr of props()) if (pr.room === rid && !hit(pr.at[0], pr.at[1])){reachOK.why='未达 '+pr.label;return false;}
    return true;
  }
  // 找一个放得下、又不挡路的位置
  // 圆屋沿墙、侧屋沿四壁试摆，最后才用空心地带。已有的手动位置和镜头始终保留。
  function displayNearWall(it,i=-1){
    const room=it.room,r=RM[room],layout=FURN.layout(E());
    if(!r||!reachOK(room))return false;
    const clear=FURN.D[it.f].w*.5*F.FS,pts=[],manual=fedit&&fview.manual;
    const rate=FURN.displayView(room,layout,i,manual?fview.isleYaw:decorAngle(room),manual?fview.islePitch:45);
    const bounds=rbox(room),cx=(bounds[0]+bounds[2])*.5,cy=(bounds[1]+bounds[3])*.5;
    const mid=rate({...it,u:cx,v:cy,r:0}).depth;
    const consider=(u,v,rotation,inset)=>{
      const q={...it,u,v,room,r:rotation};
      const {covered,close,depth}=rate(q);
      const front=(depth-mid)/Math.SQRT2;
      // 放在侧面略靠前的位置。遮住新物件的代价比贴墙间距更高。
      const score=covered*55+close*1.1+inset*.81+Math.abs(front-.25)*.087;
      pts.push({q,score});
    };
    if(r.c){
      const [u,v,rad]=r.c,start=(r.deg||0)*Math.PI/180;
      for(let inset=0;rad-clear-.594-inset>.45;inset+=.28){
        const radius=rad-clear-.594-inset;
        for(let k=0;k<56;k++){
          const a=start+Math.ceil(k/2)*(k%2?-1:1)*Math.PI/28;
          consider(u+radius*Math.cos(a),v+radius*Math.sin(a),(9+Math.round(a*2/Math.PI))%4,inset);
        }
      }
    }else{
      const [x,y,u,v]=bounds;
      if(r.hut)for(const side of [-1,1]){
        const edge=side<0?y+clear+.37:v-clear-.37;
        // 门内侧过了门框，沿两头的窗座留缝，茶水间的咖啡台更宽，仍由 fOK 排除。
        for(let mid=x+1.17+clear;mid<=u-1.4-clear;mid+=.04)consider(mid,edge,side<0?0:2,.6);
      }
      for(let margin=clear+.46;2*margin<Math.min(u-x,v-y);margin+=.5){
        for(let a=x+margin;a<=u-margin;a+=.35){
          consider(a,y+margin,0,margin);consider(a,v-margin,2,margin);
        }
        for(let b=y+margin;b<=v-margin;b+=.35){
          consider(x+margin,b,3,margin);consider(u-margin,b,1,margin);
        }
      }
    }
    pts.sort((a,b)=>a.score-b.score);
    for(const {q} of pts){
      if(i>=0){
        if(clearRoute(q,i)){Object.assign(it,q);return true;}
      }else if(fOK(q,-1)){
        layout.push(q);
        let ok=false;
        try{ok=reachOK(room);if(ok)return true;}
        finally{if(!ok){layout.pop();propKey='';}}
      }
    }
    return false;
  }
  function placeReach(e, it) {
    if(FURN.D[it.f]?.souvenir||FURN.D[it.f]?.exhibit){
      if(displayNearWall(it))return true;
      if(RM[it.room]?.c)return false;
    }
    const R0 = rbox(it.room), cu = (R0[0] + R0[2]) / 2, cv = (R0[1] + R0[3]) / 2, c = Object.assign({}, it), L0 = FURN.layout(e), tried = new Set();
    for (let rad = 0; rad < 12; rad += 0.5) for (let k = 0; k < 16; k++) { c.u = Math.round((cu + Math.cos(k / 8 * Math.PI) * rad) * 2) / 2; c.v = Math.round((cv + Math.sin(k / 8 * Math.PI) * rad) * 2) / 2; for (const r of [0, 1, 2, 3]) { c.r = r; const key = c.u + ',' + c.v + ',' + r; if (tried.has(key)) continue; tried.add(key); if (!fOK(c, -1)) continue; L0.push(Object.assign({}, c)); if (reachOK(it.room)) return true; L0.pop(); } }
    return false;
  }
  function furnishRooms(e) {
    for (const rid in ROOM_SET) { if (!RM[rid]) continue; for (const f of ROOM_SET[rid]) { if (!FURN.D[f] || FURN.layout(e).length >= FURN.MAXN) continue; placeReach(e, { f, u: 0, v: 0, r: 0, room: rid }); } }
    e.layoutV = 3; furnish2(e);
  }
  /* 第二批：让家像家（沙发、茶几、餐椅、衣柜、书架、插花……）；大件靠墙放、面朝屋里，不堆在房间正中间 */
  const WALL_F = new Set(['sofa', 'wardrobe', 'dresser', 'lowshelf', 'nightstand', 'vase', 'sidetable', 'bigshelf', 'pantry', 'cupboard', 'clock', 'toolwall', 'seedrack', 'flowerstand', 'hangplant', 'screen']);
  const ROOM_SET2 = { living: ['sofa', 'coffeetable', 'lowshelf', 'vase', 'sidetable'], bedroom: ['wardrobe', 'nightstand', 'dresser'], dining: ['vase'], library: ['lowshelf', 'lowshelf', 'sidetable'], hall: ['vase', 'lowshelf'], kitchen: ['vase'] };
  function placeWall(e, it) {
    const r = RM[it.room]; if (!r || r.c) return placeReach(e, it);
    const R0 = rbox(it.room), L0 = FURN.layout(e), k0 = FURN.rect({ f: it.f, u: 0, v: 0, r: 0 }), hw = (k0[2] - k0[0]) / 2, hd = (k0[3] - k0[1]) / 2, pad = 0.75;
    const walls = [['v0', 0], ['u0', 3], ['v1', 2], ['u1', 1]], h = Math.abs([...it.f].reduce((a, ch) => a * 31 + ch.charCodeAt(0), 7)) % 4;
    for (let w = 0; w < 4; w++) { const [side, rot] = walls[(w + h) % 4], alongV = side[0] === 'u', lo = (alongV ? R0[1] : R0[0]) + hw + pad, hi = (alongV ? R0[3] : R0[2]) - hw - pad; if (hi < lo) continue;
      const mid = (lo + hi) / 2;
      for (let k = 0; k <= Math.ceil((hi - lo) / 0.5); k++) { const x = mid + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.5; if (x < lo || x > hi) continue;
        const c = Object.assign({}, it, { r: rot }); if (side === 'v0') { c.u = x; c.v = R0[1] + hd + pad; } else if (side === 'v1') { c.u = x; c.v = R0[3] - hd - pad; } else if (side === 'u0') { c.v = x; c.u = R0[0] + hd + pad; } else { c.v = x; c.u = R0[2] - hd - pad; }
        if (!fOK(c, -1)) continue; L0.push(c); if (reachOK(it.room)) return true; L0.pop(); } }
    return placeReach(e, it);
  }
  function furnish2(e) {
    for (const rid in ROOM_SET2) { if (!RM[rid]) continue; for (const f of ROOM_SET2[rid]) { if (!FURN.D[f] || FURN.layout(e).length >= FURN.MAXN) continue; (WALL_F.has(f) ? placeWall : placeReach)(e, { f, u: 0, v: 0, r: 0, room: rid }); } }
    /* 餐桌两边各两把椅子，面朝桌子 */
    if (RM.dining && FURN.D.chair) { const L0 = FURN.layout(e); for (const [u, v, r] of [[33.6, 20.7, 2], [36.4, 20.7, 2], [30.9, 18.1, 3], [39.1, 18.1, 1]]) { const c = { f: 'chair', u, v, r, room: 'dining' }; if (L0.length < FURN.MAXN && fOK(c, -1)) { L0.push(c); if (!reachOK('dining')) L0.pop(); } } }
    e.layoutV = 4; repairFurn(e);
  }
  /* 浮岛改了结构（比如塔楼楼梯挪了位置）：放不下的家具挪到附近空地，实在没地方就收进仓库 */
  function repairFurn(e) {
    const L0 = FURN.layout(e);
    for (let i = L0.length - 1; i >= 0; i--) { if (fOK(L0[i], i)) continue; const f = fFree(L0[i], i); if (f) L0[i] = f; else L0.splice(i, 1); }
    // 哪间屋有门走不到（家具挡在门口，以前是从桌子底下钻过去的）：把挡路的那件挪到能走通的地方
    for (const rid of Object.keys(RM)) { if (RM[rid].hut || reachOK(rid)) continue;
      const idx = L0.map((it, i) => [it, i]).filter(([it]) => it.room === rid).sort((A, B) => { const ra = FURN.rect(A[0], 0), rb = FURN.rect(B[0], 0); return (rb[2] - rb[0]) * (rb[3] - rb[1]) - (ra[2] - ra[0]) * (ra[3] - ra[1]); });
      for (const [it] of idx) { const i = L0.indexOf(it); L0.splice(i, 1); if (!reachOK(rid)) { L0.splice(i, 0, it); continue; } (WALL_F.has(it.f) ? placeWall : placeReach)(e, Object.assign({}, it)); break; } }
    e.layoutV = 10; clearGlasshouse(e); dirty(); PP.save.soon();
  }
  function syncKeepsakes(){
    const e=E();
    if(!e.keepsakes)return;
    for(const item of FURN.layout(e)){
      const id=FURN.D[item.f]?.souvenir;
      if(id&&e.keepsakes[id])e.keepsakes[id].room=item.room;
    }
    glowKey=null;
  }
  function fChanged() { syncKeepsakes();dirty(); PP.save.soon(); for (const p of G.pets) if (p.ip && !p.held && !p.isleSpot) { const a = area(); if (!free(a, p.ip.u, p.ip.v, p.ip.lv)) { const c = nearFree(a, p.ip.u, p.ip.v, p.ip.lv); setIp(p, c[0], c[1], p.ip.lv); p.y = p.floor; } } }
  // 布置只回退本次编辑的房间配色与家具，不回退时间、伙伴需求和玩家物品。
  const edits={past:[],future:[]};
  function recordDecor(){
    const e=E();
    const lampRooms=Object.entries(e.keepsakes||{}).map(([k,item])=>[k,item.room]);
    return {value:JSON.stringify([FURN.layout(e),e.finishes||{}]),room:froom,index:fsel,lampRooms};
  }
  function finishDecor(before){
    if(before.value!==recordDecor().value){
      if(edits.past.length>=40)edits.past.shift();
      edits.past.push(before); edits.future.length=0;
      fChanged();
    }
    fBar();
  }
  function restoreDecor(from,to){
    if(!from.length || fdrag)return;
    const target=from.pop(),e=E();
    to.push(recordDecor());
    [e.layout,e.finishes]=JSON.parse(target.value);
    for(const [k,room] of target.lampRooms){
      if(e.keepsakes?.[k])e.keepsakes[k].room=room;
    }
    fsel=target.index; froom=target.room;
    if(!focus&&RM[froom]&&F.roomLv(froom)!==cut)setCut(F.roomLv(froom),true);
    if(focus && focus!==froom)setFocus(froom,true);
    fChanged();fBar();
  }
  // 暂时替换候选对象，再用真实家具占地检查寻路。无论通过与否，先恢复原对象，
  // 防止布局失败、关闭窗口或寻路抛错时丢掉原来的家具。
  function clearRoute(q,i) {
    if(!fOK(q,i))return false;
    const layout=FURN.layout(E()), old=layout[i];
    layout[i]=q;
    try {return reachOK(q.room||'living');}
    finally {layout[i]=old;propKey='';}
  }
  function relocate(it,i,room,rotate){
    if(!rotate&&(FURN.D[it.f].souvenir||FURN.D[it.f].exhibit)){
      const moved={...it,room};
      if(displayNearWall(moved,i)){Object.assign(it,moved);return true;}
      if(RM[room]?.c)return false;
    }
    const box=rbox(room);
    const x=rotate?it.u:(box[0]+box[2])/2, y=rotate?it.v:(box[1]+box[3])/2;
    const seen=new Set(), turns=rotate?[1]:[0,1,3,2];
    // 转向时先尝试原地，再向周围挪半格，不能把用户摆好的物件突然搬到房间另一端。
    for(let radius=0;radius<=(rotate?1.5:14);radius+=.5){
      for(let k=0;k<(radius?16:1);k++){
        const u=radius?Math.round(2*(x+Math.cos(k*Math.PI/8)*radius))/2:x;
        const v=radius?Math.round(2*(y+Math.sin(k*Math.PI/8)*radius))/2:y;
        const key=u+','+v;
        if(seen.has(key))continue;
        seen.add(key);
        for(const t of turns){
          const q={...it,u,v,room,r:((it.r||0)+t)%4};
          if(clearRoute(q,i)){Object.assign(it,q);return true;}
        }
      }
    }
    return false;
  }
  function fStart(i, x, y) {
    const L0 = FURN.layout(E()), it = L0[i]; if (!it) return;
    fsel = i; froom=it.room||'living'; const z = Z[F.roomLv(it.room || 'living')], ffr = F.frameOf(it.room || 'living'), [gu, gv] = F.toL(ffr, ...toUV(x, y, z));
    fdrag = { i, it: Object.assign({}, it), orig: Object.assign({}, it), du: it.u - gu, dv: it.v - gv, ok: true };
    G.uiDrag = true; PP.refreshInteractive(); fBar();
    const mv = (ev) => { if (!fdrag) return; const [u, v] = F.toL(ffr, ...toUV(ev.clientX, ev.clientY, z)); fdrag.it.u = Math.round((u + fdrag.du) * 2) / 2; fdrag.it.v = Math.round((v + fdrag.dv) * 2) / 2; fdrag.ok = fOK(fdrag.it, i); document.body.style.cursor = 'grabbing'; };
    const up = () => {
      window.removeEventListener('mousemove', mv); window.removeEventListener('mouseup', up);
      const d = fdrag; fdrag = null; G.uiDrag = false; document.body.style.cursor = 'default';
      if(!d || !fedit)return;
      const before=recordDecor(),target=FURN.layout(E())[i];
      if(d.ok && clearRoute(d.it,i))Object.assign(target,{u:d.it.u,v:d.it.v});
      else if(d.it.u!==d.orig.u || d.it.v!==d.orig.v)PP.ui.toast(d.ok?'这里会挡住门或伙伴的路':'这里会碰到墙、家具或门口');
      finishDecor(before); PP.refreshInteractive();
    };
    window.addEventListener('mousemove', mv); window.addEventListener('mouseup', up);
  }
  function voyageChange(){
    glowKey=null;dirty();propKey='';if(fedit)fBar();PP.save.soon();
  }
  function placeVoyage(lamp,room){
    if(!FURN.D[lamp]?.souvenir||!RM[room]||!G.isle||destId())return false;
    const e=E(),list=FURN.layout(e);
    if(!e.keepsakes?.[FURN.D[lamp].souvenir])return false;
    const before=recordDecor(),i=list.findIndex(o=>o.f===lamp),it=list[i],moved=it?.room!==room;
    const ok=it?it.room===room||relocate(it,i,room,false):
      list.length<FURN.MAXN&&placeReach(e,{f:lamp,room,u:0,v:0,r:0});
    if(!ok){
      PP.ui.toast(list.length>=FURN.MAXN?'先收起一件家具，再来安放这盏灯。':fname(room)+'没有不挡路的空位，试试别的房间。',2.1);
      return false;
    }
    e.keepsakes[FURN.D[lamp].souvenir].room=room;
    if(moved)PP.journal?.note('place',{place:FURN.D[lamp].souvenir,id:lamp,room});
    if(!fedit){before.room=room;before.index=-1;}
    setFocus(room,true);froom=room;
    if(!fedit)furnEdit(true);
    fcat='travel';fsel=list.findIndex(o=>o.f===lamp);
    finishDecor(before);
    if(moved)PP.ui.toast(FURN.D[lamp].name+'放进了'+fname(room)+'，拖动可微调位置。');
    return true;
  }
  // 水城档案打开同一个家具编辑器，先选中原件，没放过的由玩家点图放入。
  // 已经陈列的直接定位，反复进出档案不会复制或移动。
  function arrangeRelic(id){
    const e=E(),key=PP.EXHIBIT?.stamp(id),d=FURN.D[key];
    if(!G.isle||destId()||fp?.swim||!d?.exhibit||!e.relics?.[id])return;
    const list=FURN.layout(e),index=list.findIndex(it=>it.f===key);
    const where=list[index]?.room;
    if(fp)fpStop(true);
    const room=RM[where]?where:fedit&&froom?froom:'library';
    setFocus(room,true);froom=room;
    if(!fedit)furnEdit(true);
    fcat='archive';fsel=index;fBar();
    const item=fbar?.querySelector('.fd-library button[data-f="'+key+'"]');
    if(item){
      item.scrollIntoView({block:'nearest'});
      item.focus({preventScroll:true});
    }
    if(index<0)PP.ui.toast('已选中'+d.name+'，点图放入，或先换房间。',2.4);
  }
  function fAct(a, arg) {
    const e = E(), L0 = FURN.layout(e), it = L0[fsel], here = froom;
    if(a==='switchLamp'&&it&&FURN.D[it.f]?.souvenir===arg)return PP.SOUVENIR.toggle(arg);
    if(a==='locate'){
      const i=L0.findIndex(v=>v.f===arg);
      if(i<0||!RM[L0[i].room]||!(FURN.D[arg]?.souvenir||FURN.D[arg]?.exhibit))return;
      froom=L0[i].room;fview.zoom=1;fsel=i;setFocus(froom,true);fBar();return;
    }
    if (a==='souvenir')return PP.SOUVENIR.open(it&&FURN.D[it.f]?.souvenir);
    if(a==='add'&&FURN.D[arg]?.exhibit&&(!e.relics?.[FURN.D[arg].exhibit]||L0.some(v=>v.f===arg)))return;
    if(a==='inspect'&&it&&FURN.D[it.f]?.exhibit)return archiveBook(false,FURN.D[it.f].exhibit);
    if (a==='add'&&FURN.D[arg]?.souvenir&&(!e.keepsakes?.[FURN.D[arg].souvenir]||L0.some(v=>v.f===arg)))return;
    if (a==='undo')return restoreDecor(edits.past,edits.future);
    if (a==='redo')return restoreDecor(edits.future,edits.past);
    if (a==='room' && RM[arg]) {
      froom=arg;
      fview.zoom=1;
      if(focus!==froom)setFocus(froom,true);
      fBar();return;
    }
    if (a==='cat') { fcat=arg; fBar(); return; }
    const before=recordDecor();
    if(a==='caseTone'&&it&&FURN.D[it.f]?.exhibit){
      it.tone=(PP.EXHIBIT.number(it)+1)%PP.EXHIBIT.paints;
      PP.ui.toast('展台漆色 · '+PP.EXHIBIT.title(it),1.3);
    }
    if (a === 'finish' && RM[here]) {
      const finishes = e.finishes || (e.finishes = {});
      if (arg === 'original') delete finishes[here];
      else if (F.finishes[arg]) finishes[here] = arg;
    }
    if (a==='rot' && it && !relocate(it,fsel,it.room||'living',true)) PP.ui.toast('转向后会挡路，先挪开一点');
    if (a==='stash' && it) { L0.splice(fsel,1); fsel=-1; }
    if (a==='mv' && it && RM[arg]) {
      if(relocate(it,fsel,arg,false)){
        froom=arg;
        if(!focus&&cut!==F.roomLv(arg))setCut(F.roomLv(arg),true);
        if(focus && focus!==arg)setFocus(arg,true);
      }else PP.ui.toast(fname(arg)+'里没有不挡路的位置，家具留在原处');
    }
    if (a === 'add') { if (L0.length >= FURN.MAXN) PP.ui.toast('家具太多啦，先收起几件吧'); else { if (placeReach(e, { f: arg, u: 0, v: 0, r: 0, room: here })) fsel = FURN.layout(e).length - 1; else PP.ui.toast(fname(here) + '没地方了，先收起一件吧'); } }
    if (a==='reset'){
      e.finishes={};e.layout=FURN.defaultLayout(e);e.layoutV=0;
      migrateFurn();fsel=-1;
    }
    if(a==='add'||a==='mv'){
      const placed=L0[fsel],place=FURN.D[placed?.f]?.souvenir;
      if(place&&before.value!==recordDecor().value)PP.journal?.note('place',{place,id:placed.f,room:placed.room});
    }
    finishDecor(before);
  }
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function fBar() {
    const open=!!(fedit&&G.isle&&cut!=null);
    document.body.classList.toggle('arranging',open);
    if(!open){
      if(fbar){fbar.remove();fbar=null;PP.refreshInteractive();}
      return;
    }
    const rs=roomsHere();
    if(!rs.includes(froom))froom=rs.includes('living')?'living':rs.includes('bedroom')?'bedroom':rs[0];
    const e=E();
    if(!fbar)fbar=PP.INTERIOR.mount(aDecor);
    PP.INTERIOR.drawBook(fbar,{e,room:froom,cat:fcat,selected:FURN.layout(e)[fsel],index:fsel,edits,rename:fname,level:!focus});
    fbPlace();PP.refreshInteractive();
  }
  function fbPlace(){if(fbar)PP.INTERIOR.position(fbar,G.W,safeB());}
  function zoomDecor(z){
    fview.zoom=U.clamp(z,.67,1.32);
    layout();camFix();
  }
  function aDecor(a,key) {
    if(!fedit||fdrag)return;
    if(a==='done'){furnEdit(false);return;}
    if(a==='choose'||a==='unselect'){
      const i=Number(key),item=FURN.layout(E())[i];
      fsel=a==='choose'&&item&&item.room===froom?i:-1;
      fBar();return;
    }
    if(a==='floor'){
      fview.zoom=1;
      if(focus)setCut(cut,true);else setFocus(froom,true);
      fBar();return;
    }
    if(a==='cw'||a==='ccw'||a==='fit'){
      if(a==='fit')Object.assign(fview,{isleYaw:decorAngle(focus),islePitch:45,zoom:1,manual:false});
      else{fview.isleYaw+=(a==='cw'?1:-1)*Math.PI/4;fview.manual=true;}
      camChanged();return;
    }
    if(a==='larger'||a==='smaller'){zoomDecor(fview.zoom*(a==='larger'?1.12:1/1.12));return;}
    fAct(a,key);
  }
  // 靠墙高书架、橱柜和屋檐可能挡住陈设，仅在玩家尚未手动旋转时选取装修视角。
  const decorAngle = room => RM[room]?.hut?-Math.PI/2-RM[room].rot:room==='library'||room==='kitchen'?Math.PI:room==='attic'?Math.PI*.75:0;
  function furnEdit(on) {
    if(on&&(!G.isle||fp))return;
    if(on&&(cut==null||cut<1))setCut(2,true);
    if(on&&!fedit){
      fview={isleYaw:0,islePitch:45,zoom:1};
      if(fcat==='placed'||fcat==='travel')fcat='living';
    }
    if(on){
      const rs=roomsHere();
      if(!focus)setFocus(rs.includes(froom)?froom:rs.includes('living')?'living':rs[0],true);
      if(focus)froom=focus;
      if(!fedit)fview.isleYaw=decorAngle(froom);
    }
    edits.past.length=edits.future.length=0;
    fedit=!!on;fsel=-1;fdrag=null;hover=null;cells={};
    layout();camFix();fBar();cBar();
    if(!on)PP.save.soon();
  }
  window.addEventListener('keydown',ev=>{
    if(!fedit||!fbar||fdrag||ev.target?.matches('input,textarea,select,[contenteditable]')||
       document.querySelector('.souvenir-book,.journal-book,.metro-book,.coffee-book,.actor-book,.routebook,.relic-book,.menu.open,.panel.show'))return;
    let action;
    if(ev.code==='Escape')action='exit';
    if((ev.ctrlKey||ev.metaKey)&&ev.code==='KeyZ')action=ev.shiftKey?'redo':'undo';
    if((ev.ctrlKey||ev.metaKey)&&ev.code==='KeyY')action='redo';
    if(!action)return;
    ev.preventDefault();ev.stopImmediatePropagation();
    if(ev.repeat)return;
    if(action==='exit'){if(!PP.INTERIOR.close(fbar))furnEdit(false);}
    else aDecor(action);
  },true);
  function fOverlay(ctx) {
    if (!fedit || cut == null) return;
    fbPlace();
    const L0 = FURN.layout(E()), u = L.u, rid = froom;
    // 边线在模型之后绘制，背侧的实线会把细灯杆和展台拦腰截断。
    // 只在底边和两侧落金色角标，在小窗和放大模式下都限制线宽。
    const draw=(it,col,dragging=false)=>{
      const room=it.room||'living',box=FURN.rect(it),z=Z[F.roomLv(room)];
      const [x,y,a,b]=box;
      const points=[[x,y],[a,y],[a,b],[x,b]].map(p=>{
        const [i,j]=F.toW(F.frameOf(room),...p);
        return [scrU(i,j),scrV(i,j,z+.06)];
      });
      const sorted=points.map(p=>p[1]).sort((a,b)=>a-b);
      const middle=(sorted[1]+sorted[2])*.5;
      const length=U.clamp(u*.72,5.6,13);
      ctx.beginPath();
      points.forEach(([x,y],i)=>{
        if(!dragging&&!FURN.D[it.f].flat&&y<middle-1.5)return;
        for(const j of [(i+3)%4,(i+1)%4]){
          const dx=points[j][0]-x,dy=points[j][1]-y;
          const m=Math.min(.26,length/Math.max(.001,Math.hypot(dx,dy)));
          ctx.moveTo(x,y);ctx.lineTo(x+dx*m,y+dy*m);
        }
      });
      const weight=U.clamp(u*.16,1.8,3);
      ctx.lineCap='round';ctx.lineWidth=weight+1.55;ctx.strokeStyle='#432f27ad';ctx.stroke();
      ctx.lineWidth=weight;ctx.strokeStyle=col;ctx.stroke();
    };
    ctx.save();
    /* 只给选中的家具画框；其它家具只在中间点一个小圆点（表示能拖），不再有一堆白色菱形框 */
    L0.forEach((it, i) => { if ((it.room || 'living') !== rid || (fdrag && fdrag.i === i)) return;
      if (i === fsel) { draw(it,'#ffed97'); return; }
      const r = FURN.rect(it), z = Z[F.roomLv(it.room || 'living')], c = F.toW(F.frameOf(it.room || 'living'), (r[0] + r[2]) / 2, (r[1] + r[3]) / 2), X = scrU(c[0], c[1]), Y = scrV(c[0], c[1], z + 0.1);
      const d=U.clamp(u*.285,2.4,4.4);
      ctx.fillStyle='#fff2cddb';ctx.strokeStyle='#392a21a8';ctx.lineWidth=1;
      ctx.beginPath();ctx.arc(X,Y,d,0,Math.PI*2);ctx.fill();ctx.stroke();
    });
    if(fdrag)draw(fdrag.it,fdrag.ok?'#86f6bf':'#ff7668',true);
    ctx.restore();
  }

  // ---------- 剖切：进到哪一层 ----------
  function setCut(lv, quiet, keepFocus) {
    if (fp && lv != null) return; // 第一人称里不剖切
    lv = lv == null ? null : U.clamp(lv, 0, 3);
    if (!keepFocus && focus) { focus = null; fbC = null; bndC = null; if (cut === lv) { cells = {}; for (const p of G.pets) if (!p.held) p.isleHide = hidden(p); layout(); camFix(); cBar(); return; } }
    if (cut === lv) return;
    cut = lv; hover = null; smoke = []; drops = []; cells = {};
    if (fedit) {
      if (!lv) { fedit=false; fsel=-1; fdrag=null; }
      else if(focus)froom=focus;
      fBar();
    }
    if (lv != null && G.save.flags) G.save.flags.isleIn = 1;
    for (const p of G.pets) { if (p.held) continue; p.isleHide = hidden(p); }
    layout(); camFix(); cBar(); PP.placeOrb && PP.placeOrb();
    if (!quiet && lv != null) PP.ui.toast(`${F.NAME[lv]}：${roomsOn(lv)}`, 1.6);
  }
  const roomsOn = (lv) => [...new Set(ROOMS.filter((r) => r.lv === lv).map((r) => r.nm).concat(F.OPEN.filter((o) => o[0] === lv).map((o) => o[5])))].join(' · ');
  // 详细视图：进到一个房间。镜头推近到这个房间，别的房间都不画；从门、走廊、楼梯走到隔壁，镜头跟过去
  function camFix() { for (const p of G.pets) { if (p.held) continue; const q = p.isleSpot || ipOf(p); p.x = scrU(q.u, q.v); p.y = p.floor; } PP.placeOrb && PP.placeOrb(); }
  function setFocus(id, quiet) {
    if (fp) return;
    const r = id && RM[id]; if (!r) { setCut(cut, true); return; }
    if (focus === id) return;
    if(fedit&&!fview.manual)fview.isleYaw=decorAngle(id);
    focus = id; fbC = null; bndC = null; cells = {}; hover = null;
    if (cut !== r.lv) setCut(r.lv, true, true); else { for (const p of G.pets) if (!p.held) p.isleHide = hidden(p); }
    layout(); camFix(); cBar();
    if (!quiet) PP.ui.toast(r.nm, 1.2);
  }
  const roomOfP = (p) => { const q = p && p.ip; return q ? F.roomAt(q.u, q.v, q.lv) : null; };
  // 隔壁：门洞、走廊连着的房间（同一层），楼梯连着的房间（上下层）
  let nbC = null;
  function neighbours(id) {
    if (!nbC) { nbC = {}; const add = (a, b, how) => { if (!a || !b || a === b) return; (nbC[a.id] = nbC[a.id] || new Map()).set(b.id, how); (nbC[b.id] = nbC[b.id] || new Map()).set(a.id, how); };
      for (const P of F.PASS) { const hit = new Set(); for (let i = 0; i <= 6; i++) for (let j = 0; j <= 6; j++) { const x = P.r[0] - 0.6 + (P.r[2] - P.r[0] + 1.2) * i / 6, y = P.r[1] - 0.6 + (P.r[3] - P.r[1] + 1.2) * j / 6, w = P.F ? F.toW(P.F, x, y) : [x, y], r = F.roomAt(w[0], w[1], P.lv); if (r) hit.add(r); } const L2 = [...hit]; for (let i = 0; i < L2.length; i++) for (let j = i + 1; j < L2.length; j++) add(L2[i], L2[j], 'door'); }
      for (const S2 of F.RAMPS) { const [e0, e1] = endsRaw(S2), near = (p0, lv) => { for (const d of [0, 0.8, 1.6, 2.4]) for (let k = 0; k < 8; k++) { const r2 = F.roomAt(p0[0] + Math.cos(k * 0.785) * d, p0[1] + Math.sin(k * 0.785) * d, lv); if (r2) return r2; } return null; };
        add(near(e0, S2.a), near(e1, S2.b), 'stair'); } }
    return [...(nbC[id] || new Map())].map(([k, how]) => ({ id: k, how, r: RM[k] }));
  }
  function goRoom(id) { const p = mainP(), r = RM[id]; setFocus(id); if (p && r) { p.interrupt(true); p.inDoor = false; p.fishing = null; p.tool = null; const q = roomSpot(id); p.run('isleGo', A.isleGo, q.u, q.v, q.lv); p._byYou = true; p._stayUntil = performance.now() + 25000; } }
  // 主角从你正在看的房间走到隔壁，镜头跟过去
  function followTick() {
    if (!focus) return; const p = mainP(); if (!p || p.held) return; const r = roomOfP(p), was = p._rm; p._rm = r ? r.id : null;
    if (r && was && was !== r.id && was === focus) setFocus(r.id, true);
  }
  // 视角按钮：竖排里的 👁，点开向右横着展开：上帝视角（转过了可以一键回默认）/ 第一人称 / 第一人称走路速度
  let vOpen = false;
  const SPDS = [0.5, 0.75, 1, 1.25, 1.5, 2, 2.5];
  function fpSpd() { const v = +S().fpSpeed; return SPDS.includes(v) ? v : 1; }
  function rotated() { return Math.abs(shot().isleYaw || 0) > 0.5 || Math.abs((shot().islePitch != null ? shot().islePitch : 45) - 45) > 0.5; }
  function vKey() { return [vOpen, fpSpd(), rotated(), !!fp].join(','); }
  function viewHTML() {
    const B = (a, t, tip, x = '') => `<button data-a="${a}" title="${tip}" ${x}>${t}</button>`, sp = fpSpd(), i = SPDS.indexOf(sp);
    return B('view', '👁', '切换视角', vOpen ? 'class="on"' : '')
      + (vOpen ? `<div class="vfly">`
        + B('god', '上帝视角', '从天上看整座浮岛：Ctrl+左键拖动转，滚轮缩放', !fp ? 'class="on wide"' : 'class="wide"')
        + (!fp && rotated() ? B('reset', '⟲ 恢复默认', '转回最开始的角度', 'class="wide"') : '')
        + B('fp', '第一人称', '用主角的眼睛走进去（F）：回到上次离开的地方', fp ? 'class="on wide"' : 'class="wide"')
        + B('third', '第三人称', '镜头在主角身后（滚轮拉远拉近）', 'class="wide"')
        + `<div class="row"><span class="spd" title="第一人称里主角走路的速度">速度</span>`
        + B('slow', '−', '慢一点', i <= 0 ? 'disabled' : '') + `<span class="spd v">×${sp}</span>` + B('fast', '+', '快一点', i >= SPDS.length - 1 ? 'disabled' : '') + `</div>`
        + `</div>` : '');
  }
  function viewAct(a) {
    if (a === 'view') vOpen = !vOpen;
    else if (a === 'god') { vOpen = false; if (fp) fpStop(); }
    else if (a === 'reset') { vOpen = false; resetCam(); }
    else if (a === 'fp' || a === 'third') { vOpen = false; S().fpDist = a === 'third' ? (fpDist() >= 0.5 ? fpDist() : 8) : 0; PP.save.soon(); if (!fp) fpStart(); }
    else if (a === 'slow' || a === 'fast') { const i = SPDS.indexOf(fpSpd()) + (a === 'fast' ? 1 : -1); S().fpSpeed = SPDS[U.clamp(i, 0, SPDS.length - 1)]; PP.save.soon(); }
    else return;
    if (fp) fpBar(); else cBar();
  }
  document.addEventListener('mousedown', (ev) => { if (vOpen && !(ev.target.closest && ev.target.closest('.cutbar'))) { vOpen = false; if (fp) fpBar(); else cBar(); } }, true);
  // 剖切条：在浮岛框的左下角：第几层、上一层 / 下一层 / 回到外面
  function cBar() {
    if (!G.isle || !L || fp) { if (cbar) { cbar.remove(); cbar = null; PP.refreshInteractive(); } placeTags(); return; }
    if (!cbar) {
      cbar = document.createElement('div'); cbar.className = 'cutbar'; document.getElementById('ui').appendChild(cbar); S().cbarSeen = (S().cbarSeen || 0) + 1; PP.save.soon();
      cbar.addEventListener('mousedown', (ev) => ev.stopPropagation());
      cbar.addEventListener('click', (ev) => { const b = ev.target.closest('button'); if (!b) return; const a = b.dataset.a; if (a === 'up') setCut(Math.min(3, cut + 1)); else if (a === 'down') setCut(cut - 1); else if (a === 'out') setCut(null); else if (a === 'furn') furnEdit(!fedit); else if (a === 'room') { if (b.dataset.go) goRoom(b.dataset.r); else setFocus(b.dataset.r); } else if (a === 'level') setCut(cut); else if (a === 'in') setCut(1); else if (a === 'bg') { S().isleBg = S().isleBg === false; PP.save.soon(); cBar(); } else viewAct(a, b); });
    }
    const k = [cut, fedit, focus, vKey(), S().isleBg !== false].join('|');
    // 竖着的一列小方块按钮，贴在浮岛框里面的左上角：不占浮岛外面的地方
    if (cbar.dataset.k !== k) { cbar.dataset.k = k; const r = focus && RM[focus], B = (a, t, tip, x = '') => `<button data-a="${a}" title="${tip}" ${x}>${t}</button>`;
      cbar.innerHTML = cut == null ? `<span class="lv" title="浮岛外观">浮岛</span>` + viewHTML() + B('in', '▤', '剖开看每一层（里面）') + B('bg', S().isleBg === false ? '🌤' : '🖼', S().isleBg === false ? '显示背景（天空和云）' : '隐藏背景，只看浮岛', S().isleBg === false ? 'class="on"' : '') : `<span class="lv" title="${r ? esc(r.nm) + ' · ' + F.NAME[r.lv] : F.NAME[cut]}">${r ? esc(r.nm.slice(-3)) : F.NAME[cut]}</span>`
        + (r ? '' : B('up', '▲', '上一层', cut >= 3 ? 'disabled' : '') + B('down', '▼', '下一层', cut <= 0 ? 'disabled' : ''))
        + ((r ? r.lv : cut) >= 1 ? B('furn', '✎', fedit ? '布置中（再点一下结束）' : '布置家具', fedit ? 'class="on"' : '') : '')
        + viewHTML()
        + (r ? B('level', '▦', '看这一整层') : '')
        + B('out', '✕', '回到外面看整座浮岛', 'class="primary"'); }
    cbar.classList.add('vert');
    /* 按钮旁边的文字：前几次进浮岛一直显示，之后鼠标停上去才显示 */
    cbar.querySelectorAll('button[title]').forEach((b) => { if (!b.dataset.l) b.dataset.l = b.title.split('（')[0]; });
    cbar.classList.toggle('tips', (S().cbarSeen || 0) < 4);
    const sc = U.clamp(Math.min(L.vw, L.vh) / 560, 0.4, 2.6);
    /* 每一帧都会来这里：只有按钮内容或位置真的变了才动 DOM，不然按钮一直被重建 → 点不动、一直闪 */
    const pk = [cbar.dataset.k, sc.toFixed(3), L.vx0, L.vy0, cbar.classList.contains('tips')].join('|');
    if (cbar.dataset.pk !== pk) { cbar.dataset.pk = pk; cbar.style.transformOrigin = 'left top'; cbar.style.transform = `scale(${sc.toFixed(3)})`;
      cbar.style.left = Math.max(2, L.vx0 + 6) + 'px'; cbar.style.top = Math.max(2, L.vy0 + 6) + 'px'; tagsKey = ''; PP.refreshInteractive(); }
    placeTags();
  }
  // 画面里的标签：整层看时每个房间头上一个名牌（点了进去）；详细视图里每个门口 / 楼梯口一个门牌（点了走过去）
  let tagsEl = null, tagsKey = '';
  function tagList() {
    if (cut == null || fedit) return [];
    if (focus && RM[focus]) { const r = RM[focus], out = [], seen = new Set();
      for (const P of F.PASS) { if (P.lv !== r.lv) continue; const c = P.F ? F.toW(P.F, (P.r[0] + P.r[2]) / 2, (P.r[1] + P.r[3]) / 2) : [(P.r[0] + P.r[2]) / 2, (P.r[1] + P.r[3]) / 2]; if (!F.inRoom(r, c[0], c[1], -1.6)) continue;
        for (const n of neighbours(r.id)) { if (n.how !== 'door' || seen.has(n.id) || !F.inRoom(n.r, c[0], c[1], -1.6)) continue; seen.add(n.id); out.push({ u: c[0], v: c[1], z: Z[r.lv] + 4.5, t: '→ ' + n.r.nm, go: n.id }); } }
      for (const S2 of F.RAMPS) {
        for (const n of neighbours(r.id)) { if (n.how !== 'stair' || seen.has(n.id)) continue; const [lo, hi] = endsRaw(S2);
          const here = r.lv === S2.a ? lo : r.lv === S2.b ? hi : null, there = n.r.lv === S2.a ? lo : n.r.lv === S2.b ? hi : null; if (!here || !there || !F.inRoom(r, here[0], here[1], -1.5) || !F.inRoom(n.r, there[0], there[1], -1.5)) continue;
          seen.add(n.id); out.push({ u: here[0], v: here[1], z: Z[r.lv] + 5, t: (n.r.lv > r.lv ? '↑ ' : '↓ ') + n.r.nm, go: n.id }); } }
      for (const n of neighbours(r.id)) if (!seen.has(n.id)) out.push({ u: null, t: (n.how === 'stair' ? (n.r.lv > r.lv ? '↑ ' : '↓ ') : '→ ') + n.r.nm, go: n.id });
      return out; }
    return ROOMS.filter((r) => r.lv === cut && !r.hut).map((r) => { const c = r.c ? [r.c[0], r.c[1]] : r.rot ? F.toW(r, (r.r[0] + r.r[2]) / 2, (r.r[1] + r.r[3]) / 2) : [(r.r[0] + r.r[2]) / 2, (r.r[1] + r.r[3]) / 2]; return { u: c[0], v: c[1], z: Z[r.lv] + 6, t: r.nm, room: r.id }; });
  }
  function placeTags() {
    if (!G.isle || !L || cut == null) { if (tagsEl) { tagsEl.remove(); tagsEl = null; } return; }
    const k = [cut, focus, fedit, L.x0, L.y0, L.u, shot().isleYaw, shot().islePitch, mir()].join('|'); if (k === tagsKey && tagsEl) return; tagsKey = k;
    if (!tagsEl) { tagsEl = document.createElement('div'); tagsEl.className = 'rtags'; document.getElementById('ui').appendChild(tagsEl);
      /* 按下就生效（不等 click）：镜头在动、牌子在挪时，click 常常落不到按钮上 → 以前点了没反应 */
      tagsEl.addEventListener('mousedown', (ev) => { ev.stopPropagation(); if (ev.button !== 0) return; const b = ev.target.closest('button'); if (!b) return; ev.preventDefault(); if (b.dataset.go) goRoom(b.dataset.go); else if (b.dataset.room) setFocus(b.dataset.room); }); }
    const fs = U.clamp(Math.min(L.vw, L.vh) / 42, 6, 40), list = tagList(); let spare = 0;
    /* 牌子还是那几块：只挪位置，不重建按钮（镜头在动时重建会让按下去的按钮消失 → 点不动、一直闪） */
    const ck = list.map((t) => (t.go || t.room) + ':' + t.t).join('|') + '|' + fs.toFixed(1);
    const pos = list.map((t) => { let x, y; if (t.u == null) { x = L.vx1 - 10; y = L.vy0 + 10 + (spare++) * (fs + 14); } else { x = scrU(t.u, t.v); y = scrV(t.u, t.v, t.z); } return [x, y, !(x < L.vx0 - 20 || x > L.vx1 + 20 || y < L.vy0 - 10 || y > L.vy1 + 10)]; });
    if (tagsEl.dataset.ck !== ck) { tagsEl.dataset.ck = ck;
      tagsEl.innerHTML = list.map((t) => `<button class="${t.go ? 'go' : 'rm'}" style="font-size:${fs.toFixed(1)}px;${t.u == null ? 'transform:translate(-100%,0)' : ''}" ${t.go ? `data-go="${t.go}" title="走过去"` : `data-room="${t.room}" title="进到${esc(t.t)}里面看"`}>${esc(t.t)}</button>`).join(''); }
    [...tagsEl.children].forEach((b, i) => { const q = pos[i]; if (!q) return; b.style.left = Math.round(q[0]) + 'px'; b.style.top = Math.round(q[1]) + 'px'; b.style.display = q[2] ? '' : 'none'; });
    PP.refreshInteractive();
  }

  // ---------- 第一人称：用主角的眼睛在浮岛里走 ----------
  // 方向键 / WASD 走，Shift 跑，空格跳；按住鼠标拖动转头；E 或单击 = 跟准星（或点到的东西）互动；Q 退出；Esc 老板键（直接收成极简）
  // ======================= 第一人称 / 第三人称 =======================
  // 操作像 CS / 我的世界：WASD 走（A 左 D 右）、鼠标看、空格跳、Shift 跑、E 用、Tab 地图、滚轮拉远拉近（拉远就是第三人称）
  // 走路按“真的地面”算：脚下最高的那个面（楼板、楼梯的坡面、能站上去的家具），墙挡路，栏杆跳起来能翻过去，踩空就往下掉
  let fpBarEl = null, fpMenu = false, bigMap = null, fpHintT = 0;
  const SWH = 1.3, SWE = 0.75; /* 0.38：在水里是平着游的，身子只有这么高（钻得进水下古城的门和房间） */
  const PH = 8, EYE = 7.2, BODYH = 7.8, CROUCH = 4.2, FOV = 1.12, STEP = 1.0, BODY = 0.3, GRAV = 44, JUMP = 17.5; // 主角在世界里多高、眼睛多高：按真人的比例（门 10、桌面 5.3、天花板 14）
  const fpQ = () => (S().fpQ === 'pixel' ? 'pixel' : 'fine');
  function fpK(){
    if(fpQ()==='pixel')return pixK();
    return 1/PP.PACE.density(L?.vw||0,L?.vh||0,DPR(),fp?._pace?.tier||0,S().fpAdaptive!==false);
  }
  const fpDist = () => U.clamp(+S().fpDist || 0, 0, 14);
  // 视野（看得多广）：滚轮调，50°～110°，默认 78°
  const fpFovD = () => U.clamp(+S().fpFov || 78, 50, 110), fpFov = () => fpFovD() * Math.PI / 180;
  const fpSens = () => U.clamp(+S().fpSens || 1, 0.3, 3);
  const SENS = [0.4, 0.6, 0.8, 1, 1.25, 1.5, 2, 2.5];
  // ---- 碰撞：直接用画出来的模型 ----
  // 把浮岛的每个三角面撒点，落进 0.25 格的小方块里：有东西的方块就是实心的（像我的世界）。
  // 看得见的才挡人，看不见的不挡；会随风摆的（树叶、草丛、灌木）和水面能穿过去
  const VX = 0.25, VZ = 0.25, MAT_SKIP = new Set([g3.MAT.water, g3.MAT.pwater, g3.MAT.glow, g3.MAT.lake]); // 水面不算实心（湖里能游泳、潜水）
  let vox = null, voxB = null;
  // 建筑和季节变化分片生成，室内摆设单独覆盖并在首次移动检查前生效
  // 同一帧的头顶、脚底和镜头沿线使用同一组碰撞数据。不为每个采样点重新序列化家具。
  // 跨门替换 meshes.main，物件变化增加 dirtyK，导航切片完成或异常都要释放临时引用。
  let frameMesh=null,frameRevision=-1,inViewFrame=false,routeVox=null;
  function voxels() {
    if(routeVox)return routeVox;
    if(inViewFrame&&frameMesh&&frameMesh===meshes.main&&frameRevision===dirtyK&&vox&&vox.dest===destId())return vox;
    const sc = scene(), m = sc.cpu;
    if(inViewFrame){frameMesh=sc;frameRevision=dirtyK;}
    if(!m)return vox;
    if(vox?.m===m){
      stampFurniture(vox);
      // 预热时切入漫游，或撤销编辑使场景回到已完成的网格，不再等旧任务。
      voxB=null;
      return vox;
    }
    if(!voxB||voxB.m!==m)voxB=voxStart(m);
    const now=performance.now();
    if(!vox||now-(voxB.lastT||0)>12){
      voxB.lastT=now;
      // 首帧接管离线切片继续算，不能重新开一份并把半成品挂在全局。
      voxStep(voxB,vox?5:null);
      if(voxB.res){vox=voxB.res;voxB=null;}
    }
    return vox;
  }
  /* 在浮岛里平时就在后台一点点把碰撞和地图算好：按 F 进第一人称时不卡、地图马上能用 */
  function warm() {
    const m = scene().cpu; if (!m) return false;
    if (!vox) { if (!voxB||voxB.m!==m) voxB = voxStart(m); voxStep(voxB, 6); if (voxB.res) { vox = voxB.res; voxB = null; } return true; }
    return !navReady();
  }
  /* 每 20 毫秒算 6 毫秒，算好就停；季节变化后继续分片重建 */
  function warmLoop() { let more = false; try { more = G.isle && !fp && cut==null && !fedit && warm(); } catch (e) { more = false; } if (more) setTimeout(warmLoop, 20); else warm.on = false; }
  function voxStart(m, destination = destId()) {
    const P = m.p; let u0 = 1e9, v0 = 1e9, z0 = 1e9, u1 = -1e9, v1 = -1e9, z1 = -1e9;
    for (let i = 0; i < P.length; i += 3) { const u = P[i], v = P[i + 1], z = P[i + 2]; if (u < u0) u0 = u; if (u > u1) u1 = u; if (v < v0) v0 = v; if (v > v1) v1 = v; if (z < z0) z0 = z; if (z > z1) z1 = z; }
    u0 = Math.floor((Math.max(u0, -20) - 1) / VX) * VX; v0 = Math.floor((Math.max(v0, -20) - 1) / VX) * VX; z0 = Math.floor((Math.max(z0, -40) - 1) / VZ) * VZ; // 对齐到格子，边界不会平白多出半格
    u1 = Math.min(u1, 80) + 1; v1 = Math.min(v1, 80) + 1; z1 = Math.min(z1, 70) + 1;
    const nx = Math.ceil((u1 - u0) / VX), ny = Math.ceil((v1 - v0) / VX), nz = Math.ceil((z1 - z0) / VZ);
    return { m, t: 0, res: null, V: { m, dest: destination, g: new Uint8Array(nx * ny * nz), u0, v0, z0, nx, ny, nz } };
  }
  // 只依赖网格、步长和材质表的计算与目的地线程共用。
  function fillVox(B, budget) {
    const { m, V } = B, P = m.p, W = m.w, MT = m.m, { g, u0, v0, z0, nx, ny, nz } = V, t0 = performance.now(), sp = VX * 0.6;
    let val = 1; // 1 = 实心（挡人也挡镜头）；2 = 软的（树叶、草丛：人能穿过，镜头不往里钻）
    const undo=B.undo;
    const put = (u, v, z) => { const i = Math.floor((u - u0) / VX), j = Math.floor((v - v0) / VX), k = Math.floor((z - z0) / VZ); if (i >= 0 && j >= 0 && k >= 0 && i < nx && j < ny && k < nz) { const n = (k * ny + j) * nx + i; if (g[n] !== 1 && g[n] !== val) {
        if(undo)undo.push(g[n]===2?~n:n);
        g[n]=val;
      } } };
    for (let t = B.t; t < P.length; t += 9) {
      if (budget != null && ((t / 9) & 255) === 0 && performance.now() - t0 > budget) { B.t = t; return; }
      const vi = t / 3; if (MT && MAT_SKIP.has(MT[vi] % 32)) continue; val = W && (W[vi] > 0 || W[vi + 1] > 0 || W[vi + 2] > 0) ? 2 : 1;
      const ax = P[t], ay = P[t + 1], az = P[t + 2] - 0.001, bx = P[t + 3] - ax, by = P[t + 4] - ay, bz = P[t + 5] - 0.001 - az, cx = P[t + 6] - ax, cy = P[t + 7] - ay, cz = P[t + 8] - 0.001 - az;
      if (az < -40 || az > 70) continue;
      const n = Math.min(400, Math.ceil(Math.max(Math.hypot(bx, by, bz), Math.hypot(cx, cy, cz), Math.hypot(bx - cx, by - cy, bz - cz)) / sp));
      for (let a = 0; a <= n; a++) for (let b = 0; b <= n - a; b++) { const fa = a / n, fb = b / n; put(ax + bx * fa + cx * fb, ay + by * fa + cy * fb, az + bz * fa + cz * fb); }
    }
    B.t=P.length;
  }
  // 只记录覆盖掉的格子。负数表示原来是枝叶，墙面、地板和下方所有水域均保留。
  // 逆序回放能正确撤销多件物品和桌底封口反复覆盖同一个格子的情况。
  function stampFurniture(V){
    const layer=V.m.fitting;
    if(!layer||V.fitting===layer)return;
    const old=V.undo,g=V.g,undo=[];
    if(old)for(let i=old.length-1;i>=0;i--){
      const v=old[i];if(v<0)g[~v]=2;else g[v]=0;
    }
    fillVox({m:layer.mesh,t:0,V,undo},null);
    stampUnder(V,undo);
    V.undo=Int32Array.from(undo);V.fitting=layer;
    if(old){
      if(navC?.V===V)navC=null;
      if(navB?.V===V)navB=null;
      g3.updateVox?.(V,old,V.undo);
    }
  }
  function voxStep(B,budget){
    const t0=performance.now(),V=B.V;
    if(B.t<B.m.p.length)fillVox(B,budget);
    if(B.t<B.m.p.length)return;
    if(V.m.fitting)stampFurniture(V);
    else if(!B.stamped)stampUnder(V);
    B.stamped=true;
    if(g3.prepareVox && !g3.prepareVox(V,VX,VZ,budget==null?null:Math.max(.1,budget-performance.now()+t0)))return;
    B.res = V;
    if(!V.dest&&PP.GATE_BUILDER?.primePond){
      PP.GATE_BUILDER.primePond(V,{season:season(),snow:snowy()},{voxStart,fillVox,VX,VZ,MAT_SKIP});
    }
  }
  /* 桌子、工作台、柜子这些东西底下是空的：身子矮（3.6）能钻进去，可眼睛在 7.2，一钻镜头就穿进桌面。
     把它们占的地方从离地 1 格往上、到碰到它自己为止填实，第一人称就钻不进去了（跟伙伴们找路时的规矩一样） */
  const UNDER_F = new Set(['desk', 'table', 'longtable', 'coffeetable', 'sidetable', 'teacart', 'vise', 'washstand', 'bench', 'piano']); // 底下是空的、人能钻进去的那些
  function stampUnder(V,undo) {
    if (V.dest) return; // 按体素所属场景判断：后台准备门另一头时，玩家还在原场景。
    const { g, u0, v0, z0, nx, ny, nz } = V, list = [];
    try { for (const f of F.FIX) if (f.id === 143 || f.id === 147) for (const b of f.ob) /* 固定摆设里只有餐桌、工作台底下是空的 */ list.push(Object.assign([f.lv, ...b], { src: 'FIX' + f.id })); for (const it of FURN.layout(E())) { if (!UNDER_F.has(it.f)) continue; list.push(...F.rectObs(F.frameOf(it.room || 'living'), F.roomLv(it.room || 'living'), FURN.rect(it, 0)).map((q) => Object.assign(q, { src: it.f }))); } } catch (e) { return; }
    const col = (u, v, lv) => { const i = Math.floor((u - u0) / VX), j = Math.floor((v - v0) / VX); if (i < 0 || j < 0 || i >= nx || j >= ny) return; const ka = Math.floor((Z[lv] + 1.05 - z0) / VZ), kb = Math.floor((Z[lv] + 3.4 - z0) / VZ);
      const ta = Math.floor((Z[lv] + 3.5 - z0) / VZ), tb = Math.floor((Z[lv] + 6 - z0) / VZ); let over = false; for (let k = Math.max(0, ta); k <= tb && k < nz; k++) if (g[(k * ny + j) * nx + i] === 1) { over = true; break; }
      if (!over) return; // 头顶 3.5～6 高处没有桌面一类的东西（细的灯杆、地球仪旁边的空当）：不填，照样能走
      if (window.__stampDbg) window.__stampDbg.push([lv, +u.toFixed(2), +v.toFixed(2), col.src]);
      for (let k = Math.max(0, ka); k <= kb && k < nz; k++) { const n = (k * ny + j) * nx + i; if (g[n] === 1) break; if(undo)undo.push(g[n]===2?~n:n); g[n] = 1; } };
    for (const o of list) { const lv = o[0]; if (Z[lv] == null) continue; col.src = o.src;
      if (o[1] === 'c') { const [, , cu, cv, r0] = o, r = r0 - 0.3; if (r <= 0) continue; for (let u = cu - r; u <= cu + r; u += VX) for (let v = cv - r; v <= cv + r; v += VX) if (Math.hypot(u - cu, v - cv) <= r) col(u, v, lv); }
      else { const [, a0, b0, c0, d0] = o, a = a0 + 0.3, b = b0 + 0.3, c = c0 - 0.3, d = d0 - 0.3; for (let u = a + VX / 2; u < c; u += VX) for (let v = b + VX / 2; v < d; v += VX) col(u, v, lv); } } // 外框往里收一点：外框通常比看得见的东西大一圈
  }
  const vAt = (V, u, v, z) => { const i = Math.floor((u - V.u0) / VX), j = Math.floor((v - V.v0) / VX), k = Math.floor((z - V.z0) / VZ); return i >= 0 && j >= 0 && k >= 0 && i < V.nx && j < V.ny && k < V.nz && V.g[(k * V.ny + j) * V.nx + i] === 1; };
  // 水生动物只读取已完成的静态碰撞，不在动画帧里触发场景或体素重建。
  let aquaV = null, aquaView = null;
  function aquaCollision() {
    if (!vox || !meshes.main || vox.m !== meshes.main.cpu) return null;
    if (aquaV !== vox) { const V = vox; aquaV = V;
      aquaView = { version: V, cell: VX, height: VZ, bounds: [V.u0, V.v0, V.z0, V.u0 + V.nx * VX, V.v0 + V.ny * VX, V.z0 + V.nz * VZ],
        corridor:(a,b,ring)=>clearColumns(V,a,b,ring)&&clearColumns(V,a,b,BODYC)&&
          (!!V.dest||!PP.CITY.hitsTreasure(a[0],a[1],a[2],b,ring.length?.302:.2,ring.length?.069:.08,ring.length?1.312:SWH,E()?.relics)),
        sweep:(x,y,z,ring)=>hitsVolume(V,x,y,z,.069,1.312,ring)||
          (!V.dest&&z<-18&&PP.CITY.hitsTreasure(x,y,z,null,.302,.069,1.312,E()?.relics)),
        solid: (u, v, z) => u < V.u0 || v < V.v0 || z < V.z0 || u >= V.u0 + V.nx * VX || v >= V.v0 + V.ny * VX || z >= V.z0 + V.nz * VZ || vAt(V, u, v, z) };
    }
    return aquaView;
  }
  // ---- 地面、墙 ----
  let solidC = null;
  function solids() { const k = 's' + dirtyK; if (!solidC || solidC.k !== k) { const by = Z.map(() => []); for (const s of area().solid()) (by[s.o[0]] || []).push(s); solidC = { k, by }; } return solidC.by; }
  const hitO = (o, u, v, r) => (o[1] === 'c' ? Math.hypot(u - o[2], v - o[3]) < o[4] + r : u > o[1] - r && u < o[3] + r && v > o[2] - r && v < o[4] + r);
  const inRampF = (r, u, v) => (r.spiral ? (() => { const d = Math.hypot(u - r.cu, v - r.cv); return d >= r.r0 - 0.2 && d <= r.r1 + 0.2; })() : u >= r.u0 && u <= r.u1 && v >= r.v0 && v <= r.v1);
  const rampZ = (r, u, v) => Z[r.a] + (Z[r.b] - Z[r.a]) * rampT(r, u, v);
  // 脚下最高的面（不高过 zmax）：{ z, lv, ramp }；什么都没有 → z = -Infinity
  function surf(u, v, zmax) {
    const a = area(); let z = -Infinity, lv = -1, ramp = null;
    const V = voxels(); // 楼梯也是真的台阶（楼梯上能迈的高度放宽，见 stepAt）
    if (V) { // 脚下（身子中间一小圈）最高的实心方块的顶
      const kmax = Math.min(V.nz - 1, Math.floor((zmax - V.z0) / VZ - 1 + 1e-6)); // 顶不高过 zmax 的那一格往下找
      // 地面采样与碰撞体同半径。窄半径会在下坡、浅滩和舷梯处漏掉脚侧一格。
      for (const [du, dv] of BODYC) { const i = Math.floor((u + du - V.u0) / VX), j = Math.floor((v + dv - V.v0) / VX); if (i < 0 || j < 0 || i >= V.nx || j >= V.ny) continue;
        for (let k = kmax; k >= 0; k--) { const top = V.z0 + (k + 1) * VZ; if (top <= z) break; if (V.g[(k * V.ny + j) * V.nx + i] === 1) { if (top <= zmax + 1e-6) { z = top; ramp = null; } break; } } }
      if (isFinite(z) && !ramp) lv = lvAt(z);
    } else for (let L = 0; L < Z.length; L++) if (Z[L] <= zmax && Z[L] > z && a.inF(L, u, v)) { z = Z[L]; lv = L; }
    return { z, lv, ramp };
  }
  // 身体（脚在 z，高 PH）放在 (u, v) 会不会撞到东西
  /* 自动跳之前看看落脚处够不够宽：前后左右都得是差不多高的平面（箱子、台阶），墙上的压条、窗台这种窄边不算，免得被「跳」到墙上去 */
  // 篮口和松软毛线不是台阶。只在摆放发生变化时重算占地，走近时仍可沿圆边滑过。
  // 若换场或摆放后人已经在边线里，允许向外走，不会把人锁进围圈。
  let basketRevision = -1;
  const baskets = [];
  function entersBasket(u, v) {
    if (!fp || destId()) return false;
    if (basketRevision !== dirtyK) {
      baskets.length = 0;
      for (const it of FURN.layout(E())) if (it.f === 'yarn') {
        const room = it.room || 'living', [x,y] = F.toW(F.frameOf(room), it.u, it.v);
        const radius = FURN.D.yarn.w * F.FS / 2 + BODY + VX * .5;
        baskets.push({x,y,z:Z[F.roomLv(room)],limit:radius*radius});
      }
      basketRevision = dirtyK;
    }
    const q = fp.q;
    for (let i = 0; i < baskets.length; i++) {
      const b = baskets[i];
      if (q.z < b.z-.5 || q.z > b.z+1.66) continue;
      const d = (u-b.x)**2 + (v-b.y)**2;
      if (d < b.limit && d < (q.u-b.x)**2 + (q.v-b.y)**2 - 1e-8) return true;
    }
    return false;
  }
  function wideTop(u, v, z, du, dv) { if (entersBasket(u,v)) return false; const L = Math.hypot(du, dv) || 1, a = du / L, b = dv / L; for (const [x, y] of [[0.3, 0], [-0.1, 0], [0.1, 0.3], [0.1, -0.3]]) { const g = surf(u + a * x - b * y, v + b * x + a * y, z + 0.4); if (!isFinite(g.z) || Math.abs(g.z - z) > 0.35) return false; } return true; }
  let bodyNow = BODYH; // 第一人称蹲着的时候身子矮（只在第一人称每一帧里临时改，算地图的时候还是站着的高度）
  function blocked(u, v, z, height = bodyNow) {
    const V = voxels();
    if (V) {
      if(!routeVox&&V.dest==='metro'&&PP.HARBOR3D?.hit(u,v,z,height))return true;
      if(!V.dest&&F.LIFT?.hits(u,v,z,height)){
        const r=fp?.lift;
        if(!r||Math.abs(z-r.z)>.72||Math.abs(u-fp.q.u)+Math.abs(v-fp.q.v)>.01)return true;
      }
      if(V.dest && PP.DEST.B[V.dest].country && z<2.5 && PP.COUNTRY3D.solid(V.dest,u,v,.2))return true;
      const st = stepAt(u, v);
      for (const [du, dv] of BODYC) { const i = Math.floor((u + du - V.u0) / VX), j = Math.floor((v + dv - V.v0) / VX); if (i < 0 || j < 0 || i >= V.nx || j >= V.ny) continue;
        for (let k = Math.max(0, Math.floor((z + st - V.z0) / VZ)), k1 = Math.min(V.nz - 1, Math.floor((z + height - V.z0) / VZ)); k <= k1; k++) if (V.g[(k * V.ny + j) * V.nx + i] === 1) return true; } // 只算身子（脚到肩）；头顶低就弯腰钻过去
      return false;
    }
    const by = solids();
    for (let L = 0; L < by.length; L++) { const zb = Z[L]; if (z + PH < zb || z > zb + 16) continue; for (const s of by[L]) { if (z + STEP >= zb + s.h || z + PH <= zb) continue; if (hitO(s.o, u, v, BODY)) return true; } }
    for (const r of area().ramps) if (!r.spiral && inRampF(r, u, v)) { const rz = rampZ(r, u, v); if (rz > z + STEP && rz < z + PH) return true; } // 楼梯的侧面
    return false;
  }
  // ---- 第一人称的“能站的地图”：每层每个 0.5 格，按真实模型算能不能站、会不会撞（自动走路、大地图都用它）----
  // 算一遍要一秒多：平时在后台分批算（每帧几毫秒），算好之前地图先用上一份；要自动走路时才当场算完
  let navC = null, navB = null;
  function navRow(B) { const a = area(), { lv, j } = B; for (let i = 0; i < GN; i++) navCell(a, B.g, B.h, lv, i, j); }
  function navAdvance(B, budget) {
    const t0=performance.now(),previous=routeVox;
    routeVox=B.V;
    try {
      while(B.lv<Z.length){
        navRow(B);
        if(++B.j>=GN){B.j=0;B.lv++;}
        if(budget!=null&&performance.now()-t0>budget)break;
      }
      if(B.lv>=Z.length){navC={V:B.V,g:B.g,h:B.h};navB=null;}
    } finally {routeVox=previous;}
  }
  function navReady(budget=4) { const V = voxels(); if (navC && navC.V === V) return navC; if (!navB || navB.V !== V) navB = { V, lv: 0, j: 0, g: Z.map(() => new Uint8Array(GN * GN)), h: Z.map(() => new Float32Array(GN * GN)) }; navAdvance(navB, budget); return navC && navC.V === V ? navC : null; }
  function nav() {
    const V = voxels(); if (navC && navC.V === V) return navC;
    if (!navB || navB.V !== V) navB = { V, lv: 0, j: 0, g: Z.map(() => new Uint8Array(GN * GN)), h: Z.map(() => new Float32Array(GN * GN)) };
    navAdvance(navB, null); return navC;
  }
  function navCell(a, g, h, lv, i, j) {
    const id = destId();
    if (id) {
      if (lv !== 1) return;
      const u = gu(i), v = gu(j), D = PP.DEST;
      if (!D.inside(u, v, 0.4, id)) return;
      const floor = D.walkZ(id, u, v), w = waterAt(u, v), sf = surf(u, v, floor + STEP);
      // 与实际站立用同一个涉水深度。潮间带还要求整个脚掌有支撑，不抄近路横穿深水。
      if (!isFinite(sf.z) || sf.z < floor - 0.5 || sf.z > floor + STEP || !canWade(u,v,sf.z,w)) return;
      h[lv][j * GN + i] = sf.z; g[lv][j * GN + i] = blocked(u, v, sf.z, BODYH) ? 2 : 1;
      return;
    }
    { const u = gu(i), v = gu(j); if (a.ramps.some((r) => u > r.u0 - 0.3 && u < r.u1 + 0.3 && v > r.v0 - 0.3 && v < r.v1 + 0.3)) return;
      const sf = surf(u, v, Z[lv] + STEP); if (!isFinite(sf.z) || sf.z < Z[lv] - 1 || sf.z > Z[lv] + STEP) return; // 只算贴着这层地面的（箱子顶、桌面不算路）
      // 1 能站 2 有东西挡着：按中心点算（拉直路线时会沿线逐点查真实碰撞，不会擦着角走）
      h[lv][j * GN + i] = sf.z; g[lv][j * GN + i] = blocked(u, v, sf.z, BODYH) ? 2 : 1;
    }
  }
  const navFree = (lv, u, v) => { const n = nav(), i = gi(u), j = gi(v); return i >= 0 && j >= 0 && i < GN && j < GN && n.g[lv] && n.g[lv][j * GN + i] === 1; };
  function navNear(lv, u, v) { if (navFree(lv, u, v)) return [u, v]; let best = null, bd = 1e9; for (let r = 1; r < 30 && !best; r++) for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) { if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue; const uu = u + di * GS, vv = v + dj * GS; if (navFree(lv, uu, vv)) { const d = Math.hypot(di, dj); if (d < bd) { bd = d; best = [gu(gi(uu)), gu(gi(vv))]; } } } return best; }
  const navH = (lv, u, v) => nav().h[lv][gi(v) * GN + gi(u)];
  // 两点之间能不能直着走过去：沿线每 0.2 用真实的碰撞查一遍（不只看格子，免得擦着家具的角走）
  const navLos = (lv, p, q) => {
    // 浅水边角可能仅有几厘米宽。水域的步行路段和不同帧率下的实际逐步落脚保持一致。
    const id=destId(),gap=lv===1&&id&&PP.DEST.B[id].wl!=null ? .05 : .2;
    const grid=nav().g[lv],du=q[0]-p[0],dv=q[1]-p[1],n=Math.max(1,Math.ceil(Math.hypot(du,dv)/gap));
    // 刚上岸时脚可能踩在两个格点之间。只在贴水的最后半步跳过格心预筛，仍逐段查真实地形。
    const edge=lv===1&&du*du+dv*dv<.48&&destId()&&waterAt(p[0],p[1]);
    for(let k=1;!edge&&k<n;k++){
      const i=gi(p[0]+du*k/n),j=gi(p[1]+dv*k/n);
      if(i<0||j<0||i>=GN||j>=GN||grid[j*GN+i]!==1)return false;
    }
    let z=null;
    for(let k=0;k<=n;k++){
      const u=p[0]+du*k/n,v=p[1]+dv*k/n;
      const st = stepAt(u, v), base = z == null ? (destId() ? PP.DEST.walkZ(destId(), u, v) : Z[lv]) : z, g = surf(u, v, base + st);
      if (destId() && k > 0 && !canWade(u,v,g.z,waterAt(u,v))) return false;
      if (!isFinite(g.z) || (z != null && (z - g.z > STEP + 0.01 || g.z - z > st + 0.01))) return false;
      // 与实际迈步一致：原高度和落脚高度都得容得下身体，不能先抬高再假定能穿过台沿。
      if (z != null && Math.abs(z - g.z) > 0.001 && blocked(u, v, z, BODYH)) return false;
      if (blocked(u, v, g.z, BODYH)) return false; z = g.z;
    }
    return true;
  };
  // 导航在同一线程中同步寻路。每个格子在堆中只保留一个位置，修改已有代价只需向上调整。
  // 临时数组不持有任何场景，实际的通行记录只属于当前碰撞网格。
  let navScratch;
  function searchGrid(map,lv,si,ti){
    const cells=GN*GN,g=map.g[lv],H=map.h[lv],tx=ti%GN,ty=(ti/GN)|0;
    const {heap,pos,score,cost,from}=navScratch||={
      heap:new Int32Array(cells+1),pos:new Int32Array(cells),score:new Float64Array(cells),
      cost:new Float64Array(cells),from:new Int32Array(cells)
    };
    const edges=((map.edges||=[])[lv]||=new Uint8Array(cells*9));
    const point=k=>[gu(k%GN),gu((k/GN)|0)];
    const precedes=(a,b)=>score[a]<score[b]||
      (score[a]===score[b]&&(cost[a]>cost[b]||cost[a]===cost[b]&&a<b));
    let size=0;
    function put(n,x,y,d,parent){
      // 横竖代价 1、斜走代价 1.414，在空地上能达到的最短路。
      const dx=Math.abs(x-tx),dy=Math.abs(y-ty);
      cost[n]=d;from[n]=parent;
      score[n]=d+dx+dy-.586*Math.min(dx,dy);
      let i=pos[n]||++size;
      while(i>1&&precedes(n,heap[i>>1])){
        const v=heap[i>>1];pos[v]=i;heap[i]=v;i>>=1;
      }
      pos[n]=i;heap[i]=n;
    }
    function take(){
      const n=heap[1],v=heap[size--];pos[n]=-1;
      if(size){
        let i=1;
        while(i*2<=size){
          let j=i*2;
          if(j<size&&precedes(heap[j+1],heap[j]))j++;
          const child=heap[j];if(!precedes(child,v))break;
          heap[i]=child;pos[child]=i;i=j;
        }
        heap[i]=v;pos[v]=i;
      }
      return n;
    }
    const pass=(e,c,n)=>{
      if(!edges[e])edges[e]=navLos(lv,point(c),point(n))?1:2;
      return edges[e]===1;
    };
    // 先用已知格子拟路，再逐段验真身碰撞。沿路的台沿可能只挡住一个方向。
    // 遇到细柱、门槛或岸线，记下所有不可走的边再试。复杂室内最多试四轮便改为逐边验证。
    for(let attempt=0;attempt<=4;attempt++){
      size=0;pos.fill(0);cost.fill(Infinity);
      put(si,si%GN,(si/GN)|0,0,-1);
      let best=si,nearest=Infinity;
      while(size){
        const c=take();
        if(c===ti){best=c;break;}
        const x=c%GN,y=(c/GN)|0,d=(x-tx)**2+(y-ty)**2;
        if(d<nearest){nearest=d;best=c;}
        for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
          if(!dx&&!dy)continue;
          const u=x+dx,v=y+dy,n=v*GN+u;
          if(u<0||u>=GN||v<0||v>=GN||pos[n]===-1||g[n]!==1)continue;
          if(dx&&dy&&(g[c+dx]!==1||g[c+dy*GN]!==1))continue;
          const nc=cost[c]+(dx&&dy?1.414:1);
          if(nc>=cost[n]||Math.abs(H[n]-H[c])>STEP)continue;
          const e=c*9+4+dy*3+dx;
          if(edges[e]===2||attempt===4&&!pass(e,c,n))continue;
          put(n,u,v,nc,c);
        }
      }
      // 走不到目标时保留最近的可达点，但同样要验证每一步。
      const raw=[];
      let valid=true;
      for(let n=best;n!==si;n=from[n]){
        const c=from[n],e=c*9+4+(((n/GN)|0)-((c/GN)|0))*3+n%GN-c%GN;
        if(!pass(e,c,n))valid=false;
        raw.push(point(n));
      }
      if(valid)return {raw:raw.reverse(),reached:best===ti};
    }
    return null;
  }
  function navPath(lv,s,t){
    const map=nav(),prior=routeVox;
    routeVox=map.V;
    try{
      const orig=s;
      let lead=null;
      if(lv===1&&destId()&&map.bank&&waterAt(...s)){
        const floor=shoreAt(s[0],s[1],waterAt(...s));
        if(floor)lead=shoreStart(map,...s,floor.z);
      }
      s=lead||navNear(lv,...s);t=navNear(lv,...t);
      if(!s||!t)return null;
      const first=lead&&Math.hypot(lead[0]-orig[0],lead[1]-orig[1])>1e-5?[lead]:[];
      if(navLos(lv,s,t))return [...first,t];
      const si=gi(s[0])+gi(s[1])*GN,ti=gi(t[0])+gi(t[1])*GN;
      const path=searchGrid(map,lv,si,ti);
      if(!path)return null;
      const {raw,reached}=path;
      // 起终点可能不在半格中心。最后几厘米也要确认能走，不能用精确坐标覆盖安全点。
      const here=[gu(si%GN),gu((si/GN)|0)];
      if(here[0]!==s[0]||here[1]!==s[1])raw.unshift(here);
      if(reached&&(!raw.length||raw.at(-1)[0]!==t[0]||raw.at(-1)[1]!==t[1]))raw.push(t);
      const out=first;
      let cur=s,k=0;
      while(k<raw.length){
        let q=raw.length-1;
        while(q>=k&&!navLos(lv,cur,raw[q]))q--;
        if(q<k)break;
        out.push(cur=raw[q]);k=q+1;
      }
      return out.length?out:null;
    }finally{routeVox=prior;}
  }
  // 从这儿走到 (u,v,lv)：同一层直接找路；换层就先走到楼梯口、走楼梯、再接着走
  function fpPlan(from, u, v, lv) {
    const a = area(), pts = []; let cur = [from.u, from.v], cl = from.lv;
    if (cl !== lv) for (const [r, to] of route(a, cl, lv)) { const [lo, hi] = rampEnds(r), [en, ex] = to === r.b ? [lo, hi] : [hi, lo]; const p1 = navPath(cl, cur, en); if (!p1) return null; for (const q of p1) pts.push({ u: q[0], v: q[1], lv: cl }); for (const q of rampArc(r, to === r.b)) pts.push({ u: q.u, v: q.v, lv: to, ramp: r }); pts.push({ u: ex[0], v: ex[1], lv: to, ramp: r.spiral ? null : r }); cur = ex; cl = to; }
    const p2 = navPath(cl, cur, [u, v]); if (!p2) return null; for (const q of p2) pts.push({ u: q[0], v: q[1], lv: cl });
    return pts;
  }
  // 脚底一小圈（站得住）、身体一圈（撞不撞）
  const FOOT = (() => { const o = [[0, 0]]; for (let a = 0; a < 12; a++) o.push([Math.cos(a / 12 * 6.283) * 0.15, Math.sin(a / 12 * 6.283) * 0.15]); return o; })(); /* 和身子那一圈同方向、往里收一点：墙上的薄护墙板先碰到身子，脚就踩不上去（以前会顺着墙「爬台阶」爬上楼板） */ // 脚底 = 整个身体底面：身子有一部分在箱子上方，就算站在箱子上（不会落到箱子旁边、被箱子夹住）
  // 检测半径比身子小一点：方块会把表面往外“撑”出最多一格（0.25），扣掉一半，贴墙走时不会比看上去更早撞到
  const BODYC = (() => { const R = 0.2, o = []; for (let a = 0; a < 12; a++) o.push([Math.cos(a / 12 * 6.283) * R, Math.sin(a / 12 * 6.283) * R]); o.push([0, 0]); return o; })();
  // 头顶还有多高的空（身子正上方一小圈里最近的实心方块）：门框、雨棚、横梁低了就弯腰
  function headroom(u, v, z) { const V = voxels(); if (!V) return 99; let best = 99; for (const [du, dv] of FOOT) { const i = Math.floor((u + du - V.u0) / VX), j = Math.floor((v + dv - V.v0) / VX); if (i < 0 || j < 0 || i >= V.nx || j >= V.ny) continue; for (let k = Math.max(0, Math.floor((z + BODYH - V.z0) / VZ)), k1 = Math.min(V.nz - 1, Math.floor((z + PH + 1 - V.z0) / VZ)); k <= k1; k++) if (V.g[(k * V.ny + j) * V.nx + i] === 1) { best = Math.min(best, V.z0 + k * VZ - z); break; } } return best; }
  // 能迈上去多高：平地 1 格（一级台阶），楼梯上 1.75（浮岛里的楼梯一级比较高）
  // 螺旋梯只在真实的环带上允许大步高。方形包围盒四角是树壁，不能沿着外壁往上爬。
  const stepAt = (u,v) => !destId() && area().ramps.some(r=>{
    if(r.spiral) {
      const rr=(u-r.cu)**2+(v-r.cv)**2;
      return rr>=(r.r0-.35)**2 && rr<=(r.r1+.35)**2;
    }
    return u>r.u0-.4 && u<r.u1+.4 && v>r.v0-.4 && v<r.v1+.4;
  }) ? 1.75 : STEP;
  const lvAt = (z) => { let lv = 0; for (let L = 0; L < Z.length; L++) if (Z[L] <= z + STEP) lv = L; return lv; };
  // ---- 开始 / 结束 ----
  // 旧存档、换家具和城堡扩建后，平面寻路点可能落在新栏杆或门框里。
  function clearStandingSpot(q) {
    const base=Number.isFinite(q.z)?q.z:Z[q.lv];
    for(let ring=0;ring<=20;ring++){
      const count=Math.max(1,ring*6);
      for(let j=0;j<count;j++){
        const angle=j*Math.PI*2/count;
        const u=q.u+ring*.25*Math.cos(angle),v=q.v+ring*.25*Math.sin(angle);
        const floor=surf(u,v,base+STEP);
        if(!Number.isFinite(floor.z)||Math.abs(floor.z-base)>STEP||blocked(u,v,floor.z,BODYH))continue;
        if(ring && (!area().inF(q.lv,u,v)||waterAt(u,v)?.z>floor.z+.25))continue;
        return {u,v,lv:q.lv,z:floor.z};
      }
    }
    return null;
  }
  function fpStart() {
    if(fp)return;
    if (!G.isle) { PP.setView && PP.setView('isle'); setTimeout(fpStart, 300); return; }
    const p = mainP(); if (!p) { PP.ui.toast('主角现在不在浮岛里'); return; }
    if (fedit) furnEdit(false);
    if (cut != null || focus) setCut(null, true);
    // 位置是连续的：主角现在在哪儿（花廊边、床上、正在走的路上），第一人称就从哪儿开始
    const m = destId() ? Object.assign({ lv: 1, t: Date.now(), z: PP.DEST.surfZ(destId(), PP.DEST.SPAWN.u, PP.DEST.SPAWN.v) }, PP.DEST.spawn(destId())) : S().fpLast, mOK = m && [0, 1, 2, 3].includes(m.lv) && isFinite(m.u) && isFinite(m.v); /* 在传送门那头：第一人称从门口开始 */
    /* 按 Esc（老板键）或 Q 出去，再进来：回到上次第一人称站的地方、朝着上次的方向（像游戏读档），不跟着主角后来自己溜达到哪儿 */
    const recent = mOK && m.t && Date.now() - m.t < 12 * 3600e3;
    const q0 = recent ? m : p.isleSpot ? { u: p.isleSpot.u, v: p.isleSpot.v, lv: p.isleLv != null ? p.isleLv : 1 } : p.ip ? { u: p.ip.u, v: p.ip.v, lv: p.ip.lv } : mOK ? m : ipOf(p);
    p.interrupt(true); p.iw = null; p.fishing = null; p.tool = null; p.isleSpot = null;
    const lv = q0.lv != null ? q0.lv : 1;
    let at = nearFree(area(), q0.u, q0.v, lv), g = surf(at[0], at[1], Z[lv] + STEP);
    if (recent) { const g0 = surf(m.u, m.v, (isFinite(m.z) ? m.z : Z[lv]) + 0.5); if (isFinite(g0.z) && !blocked(m.u, m.v, g0.z)) { at = [m.u, m.v]; g = g0; } } // 原地原样：连站在箱子上、楼梯上也一样
    const same = mOK && m.lv === lv && Math.hypot(m.u - at[0], m.v - at[1]) < 4;
    fp = { p, q: { u: at[0], v: at[1], lv, z: isFinite(g.z) ? g.z : Z[lv] }, yaw: same && isFinite(m.yaw) ? m.yaw : Math.atan2(CEN[1] - at[1], CEN[0] - at[0]), pitch: same && isFinite(m.pitch) ? U.clamp(m.pitch, -1.3, 1.3) : -0.12,
      keys: new Set(), last: performance.now(), t0: performance.now(), vz: 0, air: false, bob: 0, aim: null, aimT: 0, saveT: 0, safe: null, auto: null, camD: fpDist(), fallZ: 0 };
    if(blocked(fp.q.u,fp.q.v,fp.q.z,BODYH)){
      const spot=clearStandingSpot(fp.q);
      if(spot)Object.assign(fp.q,spot);
    }
    if(!blocked(fp.q.u,fp.q.v,fp.q.z,BODYH)){
      fp.safe={...fp.q};
      fp.okUV=[fp.q.u,fp.q.v,fp.q.z];
    }
    PP.ATLAS?.warm(destId(),chartLevel());
    fpSync(); p.run('fp', A.fpCtl);
    PP.fpOn = true; fpMenu = false; bigMap = null; fpHintT = performance.now();
    try { window.petAPI && window.petAPI.focusWin && window.petAPI.focusWin(); } catch (e) {}
    document.body.classList.add('fpon'); layout(); fpBar(); PP.refreshInteractive();
    /* 默认锁住鼠标：移动鼠标就转向，准星对准东西单击就用；按住 Alt 放出鼠标 */
    if (lookPref() && lastPT !== 'touch') lookGrab();
  }
  /* 拖第一人称小窗口的边框改大小：鼠标没锁住时，靠近边框 7 像素内出现双箭头，按住拖 */
  let fpRz = null;
  function fpEdge(x, y) {
    if (!fp || S().fpFull || document.pointerLockElement || !L) return '';
    const d = 7, inX = x > L.vx0 - d && x < L.vx1 + d, inY = y > L.vy0 - d && y < L.vy1 + d; if (!inX || !inY) return '';
    let e = ''; if (Math.abs(y - L.vy0) < d) e += 'n'; else if (Math.abs(y - L.vy1) < d) e += 's'; if (Math.abs(x - L.vx0) < d) e += 'w'; else if (Math.abs(x - L.vx1) < d) e += 'e';
    return e;
  }
  window.addEventListener('mousedown', (ev) => { if (ev.button !== 0) return; const e = fpEdge(ev.clientX, ev.clientY); if (!e) return; ev.stopImmediatePropagation(); ev.preventDefault(); fpRz = { e, x: ev.clientX, y: ev.clientY, r: [L.vx0, L.vy0, L.vx1, L.vy1] }; G.uiDrag = true; }, true);
  window.addEventListener('mousemove', (ev) => {
    if (!fpRz) { if (fp && !document.pointerLockElement) { const e = fpEdge(ev.clientX, ev.clientY); if (e) document.body.style.cursor = (e === 'n' || e === 's' ? 'ns' : e === 'e' || e === 'w' ? 'ew' : e === 'nw' || e === 'se' ? 'nwse' : 'nesw') + '-resize'; else if (/resize/.test(document.body.style.cursor)) document.body.style.cursor = 'default'; } return; }
    ev.stopImmediatePropagation(); const sb = safeB(), dx = ev.clientX - fpRz.x, dy = ev.clientY - fpRz.y; let [x0, y0, x1, y1] = fpRz.r;
    if (fpRz.e.includes('w')) x0 = U.clamp(x0 + dx, 0, x1 - 200); if (fpRz.e.includes('e')) x1 = U.clamp(x1 + dx, x0 + 200, G.W);
    if (fpRz.e.includes('n')) y0 = U.clamp(y0 + dy, 0, y1 - 150); if (fpRz.e.includes('s')) y1 = U.clamp(y1 + dy, y0 + 150, sb);
    S().fpBox = { x0: x0 / G.W, y0: y0 / sb, x1: x1 / G.W, y1: y1 / sb }; layout();
  }, true);
  window.addEventListener('mouseup', () => { if (!fpRz) return; fpRz = null; G.uiDrag = false; document.body.style.cursor = 'default'; camChanged(); PP.save.soon(); if (fp) fpBar(); PP.refreshInteractive(); }, true);
  function fpFullToggle() { S().fpFull = !S().fpFull; PP.save.soon(); layout(); camChanged(); if (fp) fpBar(); PP.refreshInteractive(); PP.ui.toast(S().fpFull ? '全屏（再点右上角 ⛶ 回到小窗口）' : '小窗口（右上角 ⛶ 全屏）', 1.4); }
  function fpStop(quiet) {
    if(!quiet&&guided())PP.firstWalk.suspend();
    PP.firstWalk?.clear();
    PP.HARBOR?.reset();PP.HARBOR3D?.reset();
    PP.coffeeSound?.stop();
    if (!fp) return; liftRelease();withdrawRod(); document.body.classList.remove('reading-map');g3.cancelHover?.(); lookFree(); fpRemember(); const p = fp.p, q = fp.q; fp = null; PP.fpOn = false; vOpen = false; fpMenu = false; bigMap = null;
    if (p && G.pets.includes(p)) { if (p.action === 'fp') p.interrupt(true); if (!p.iw) { const at=destId()?F.GATEI.front:nearFree(area(), q.u, q.v, q.lv); setIp(p,at[0],at[1],destId()?1:q.lv); } }
    if (fpBarEl) { fpBarEl.remove(); fpBarEl = null; }
    if (hotEl) { hotEl.remove(); hotEl = null; }
    document.body.classList.remove('fpon'); layout(); camChanged(); try { window.petAPI && window.petAPI.blurWin && window.petAPI.blurWin(); } catch (e) {} PP.refreshInteractive(); if (!quiet) PP.ui.toast('回到上帝视角');
  }
  // 主角的位置跟着镜头走（屏幕坐标也一起改，不然别的地方会按旧的屏幕位置把它“吸”回去）
  function fpSync() { const p = fp.p, q = fp.q; p.ip = { u: q.u, v: q.v, lv: q.lv, z: q.z }; p.isleLv = q.lv; if (L) p.x = scrU(q.u, q.v); }
  // 玩家与世界的进度留在 fp。身体、脸、声音和左右手随主角一起换。
  // 在异地或游泳时也不能把上一只伙伴留在水底或目的地坐标。
  function fpRetarget() {
    if(!fp)return false;
    const prev=fp.p, next=mainP();
    if(!next || next===prev || next.d.hidden || next.d.trip || next.doorBusy?.())return false;
    PP.PET3DM?.warm?.(next,destId());
    const home=next.ip||start(),lv=home.lv>=1&&home.lv<=3?home.lv:1;
    // 接替后旧角色优先落脚于刚刚空出的区域。前一身体比下一身体大时重新找空地。
    let at=homeSlot(prev,{u:home.u,v:home.v,lv},next);
    if(!at){const h=start();at=[...nearFree(area(),h.u,h.v,h.lv),h.lv];}
    const floor=at[2];
    // 旧角色动作由 interrupt 的 finally 收尾，食物已结算，不在新角色身上重放。
    const rod=fp.fish && prev.tool?.k==='rod' ? prev.tool : null;
    for(const pet of [prev,next]){
      pet.interrupt(true);pet.iw=null;pet.isleSpot=null;pet.fishing=null;pet.tool=null;
      pet.fpFood=null;pet.anim='idle';pet.mouth='w';pet.eyes='open';
    }
    setIp(prev,at[0],at[1],floor);prev._3dPrev=next._3dPrev=null;
    fp.p=next;fp.shoulder=undefined;fp._camT=null;fp._vmPose=null;fp._wa=null;fp._done=null;fp.aim=null;fp.aimAt=null;fp.waitPick=null;
    g3.cancelHover?.();
    fpSync();next.run('fp',A.fpCtl);
    if(fp.fish)next.tool=rod||{k:'rod',t0:fp.fish.t0};
    petBarId=String(next.d.id);petBarT=-Infinity;petBarK='';petBar();fpBar();
    return true;
  }
  function fpRemember() { if (!fp || fp.air || fp.lift || destId()) return; const q = fp.q; S().fpLast = { u: +q.u.toFixed(2), v: +q.v.toFixed(2), lv: q.lv, z: +q.z.toFixed(2), yaw: +fp.yaw.toFixed(3), pitch: +fp.pitch.toFixed(3), t: Date.now() }; PP.save.soon(); }
  PP.fpOwns = (p) => !!fp && fp.p === p;
  A.fpCtl = function* () { const p = this; p.anim = 'idle'; while (fp && fp.p === p) yield 0.25; };
  // ---- 按钮：左上角一列三个小方块（☰ 菜单 / 🗺 地图 / ✕ 退出），菜单展开在画面里，不占外面的地方 ----
  function fpBar() {
    document.body.classList.toggle('reading-map',!!bigMap);
    if (!fpBarEl) { fpBarEl = document.createElement('div'); fpBarEl.className = 'cutbar fpbar fphud'; document.getElementById('ui').appendChild(fpBarEl);
      fpBarEl.addEventListener('mousedown', (ev) => ev.stopPropagation());
      fpBarEl.addEventListener('click', (ev) => { const b = ev.target.closest('[data-a]'); if (b) fpAct(b.dataset.a, b); }); }
    const s = S(), on = (v) => (v ? 'class="on"' : ''), sp = fpSpd(), si = SPDS.indexOf(sp), d = fpDist(), se = fpSens();
    const hasCup=!!(fp.cup||fp.work?.cafeJob&&fp.work.verb==='sip');
    const fk = [s.fpHands, s.fpAutoJump, s.fpFull, s.fpKeysHide, fpMenu, fp.roamTab||0, !!bigMap, sp, d, fpFovD(), se, lookPref(), s.fpInvX, s.fpInvY, s.fpDrag, fpQ(), s.fpAdaptive!==false, s.fpMap !== false,hasCup,fp.p.d.id].join(',');
    const resized=fpBarEl.dataset.k!==fk;
    if (resized) {
      const oldTab=fpBarEl.dataset.tab,oldScroll=fpBarEl.querySelector('.roam-body')?.scrollTop||0;
      const focusKey=fpBarEl.contains(document.activeElement)?document.activeElement.dataset.a:null;
      fpBarEl.dataset.tab=fpMenu?String(fp.roamTab||0):'';
      fpBarEl.dataset.k = fk;
      const I = (a, ic, key, tip, x = '') => `<button data-a="${a}" ${x} title="${tip}"><i>${ic}</i><small>${key}</small></button>`; /* 像原神：右上角一排圆图标，下面标着按键；小地图在左上角，点一下打开大地图 */
      const outline=path=>`<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg>`;
      fpBarEl.innerHTML =
        I('journal',outline('M5 3h14v18H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2ZM7 3v18m4-14h5m-5 4h3'),'N','生活手记')+
        I('map',outline('M2 6l7-3 6 3 7-3v15l-7 3-6-3-7 3ZM9 3v15m6-12v15'),'Tab','展开地图',on(bigMap))+
        I('gate',outline('M5 21V10a7 7 0 0 1 14 0v11M3 21h18M9 21V10a3 3 0 0 1 6 0v11M11 14h2'),'G','选择传送门目的地')+
        I('coffee',outline('M4 9h13v6q0 6-6.5 6T4 15ZM17 10h1.5a3 3 0 0 1 0 6H17M7 6Q5 4 7 2M11 6Q9 4 11 2M15 6Q13 4 15 2'),'K','前往咖啡角 · 做一杯')+
        (hasCup?I('sip',outline('M3 8h13v7q0 6-6.5 6T3 15ZM16 9h2a3 3 0 0 1 0 6h-2M10 1q-3 3 0 5M6 12h7'),'J','喝一口'): '')+
        I('menu',outline('M3 6h8m4 0h6M3 18h3m4 0h11M3 12h13m4 0h1M11 4v4h4V4ZM6 16v4h4v-4Zm10-6v4h4v-4Z'),'P','设置',on(fpMenu))+
        I('full',outline(s.fpFull?'M3 8h5V3m8 0v5h5M8 21v-5H3m18 0h-5v5':'M3 8V3h5m8 0h5v5M8 21H3v-5m18 0v5h-5'),s.fpFull?'窗口':'全屏',s.fpFull?'回到小窗口':'铺满整个窗口')+
        I('out',outline('M5 5l14 14M5 19 19 5'),'Q','回到上帝视角','class="primary"')
        + (fpMenu?PP.ROAM_SETTINGS.markup({s,tab:fp.roamTab||0,d,sp,si,se,precision:fpQ()==='fine',fpMouse:lookPref(),
            zoom:fpFovD(),sensMin:SENS[0],sensMax:SENS.at(-1),speedMax:SPDS.length-1,hero:esc(fp.p.name)}):'');
      if(fpMenu){
        PP.ROAM_SETTINGS.mount(fpBarEl,fp.p.d);
        if(oldTab===fpBarEl.dataset.tab)fpBarEl.querySelector('.roam-body').scrollTop=oldScroll;
        if(focusKey)fpBarEl.querySelector('[data-a="'+focusKey+'"]')?.focus({preventScroll:true});
      }
    }
    const sc = U.clamp(Math.min(L.vw/1080,L.vh/680),.52,1.16), pk = [sc.toFixed(3), L.vx0, L.vy0, L.vw, L.vh,window.innerWidth,window.innerHeight].join('|');
    if (fpBarEl.dataset.pk !== pk) { fpBarEl.dataset.pk = pk; fpBarEl.style.transformOrigin = 'right top'; fpBarEl.style.transform = `scale(${sc.toFixed(3)})`; fpBarEl.style.left = 'auto';
      fpBarEl.style.right = Math.max(2, window.innerWidth - (L.vx0 + L.vw) + 8) + 'px'; fpBarEl.style.top = Math.max(2, L.vy0 + 8) + 'px';
      fpBarEl.style.setProperty('--roam-inverse',1/Number(sc.toFixed(3)));
      fpBarEl.style.setProperty('--roam-width',Math.min(387,Math.max(140,Math.min(L.vw,window.innerWidth)-18))+'px');
      fpBarEl.style.setProperty('--roam-height',Math.max(104,Math.floor(Math.min(window.innerHeight,L.vy0+L.vh)-Math.max(2,L.vy0+8)-56*sc-10))+'px');
    }
    if(resized&&L){petBarT=-Infinity;petBar();}
    fpHot();
  }
  // 不用先离开第一人称；快捷键和设置菜单走与托盘完全相同的主角切换入口。
  function actorBook(){
    if(!fp)return;
    lookFree();fp.keys.clear();fpMenu=false;bigMap=null;fpBar();
    const pets=G.all.filter(p=>!p.d.wild),current=fp.p;
    const book=document.createElement('section');
    book.className='orb-pop actor-book';book.role='dialog';book.setAttribute('aria-label','更换主角');
    book.innerHTML='<header><div><small>同行伙伴</small><strong>换谁来探索？</strong></div><button aria-label="关闭" type="button">×</button></header>'+
      '<div class="actor-list"></div><footer>位置与手中物品会保留，按 Y 也能打开。</footer>';
    const list=book.querySelector('.actor-list'),buttons=[];
    const unavailable=p=>p.d.trip?'探险中':p.d.hidden?'已回家':p.held||p.doorBusy?.()?'正在移动':'';
    for(const p of pets){
      const reason=unavailable(p),b=document.createElement('button');
      b.type='button';b.dataset.actor=p.d.id;b.disabled=!!reason;
      b.setAttribute('aria-pressed',String(p===current));
      b.innerHTML='<i></i><span><b></b><small></small></span><em></em>';
      b.querySelector('b').textContent=p.name;
      b.querySelector('small').textContent=reason||p.sp?.name||'伙伴';
      b.querySelector('em').textContent=p===current?'✓':'';
      const a=PP.CHART.portrait(p.d);
      if(a){const c=document.createElement('canvas');c.width=a.width;c.height=a.height;c.getContext('2d').drawImage(a,0,0);b.firstChild.append(c);}
      b.addEventListener('click',()=>{
        if(!fp||!G.all.includes(p)||unavailable(p)||p.d.wild)return;
        PP.hud.close();
        if(fp.p!==p)PP.menuRun('pet:'+p.d.id+':main');
      });
      list.append(b);if(!b.disabled)buttons.push(b);
    }
    book.querySelector('header button').onclick=()=>PP.hud.close();
    book.addEventListener('keydown',e=>{
      e.stopPropagation();
      if(e.code==='Escape'||e.code==='KeyY'){e.preventDefault();if(!e.repeat)PP.hud.close();return;}
      const dir={ArrowLeft:-1,ArrowRight:1,ArrowDown:2,ArrowUp:-2,Tab:e.shiftKey?-1:1}[e.key];
      if(dir&&buttons.length){e.preventDefault();buttons[(Math.max(0,buttons.indexOf(document.activeElement))+dir+2*buttons.length)%buttons.length].focus();}
    });
    PP.hud.pop(book,null);(book.querySelector('[aria-pressed=true]:not(:disabled)')||buttons[0]||book.querySelector('button')).focus();
  }
  function fpAct(a) {
    if(fp?.lift&&!['full','out','god','mouse'].includes(a))return;
    const s = S(), sv = () => PP.save.soon();
    if(a==='journal'){lookFree();fp.keys.clear();fpMenu=false;bigMap=null;fpBar();return PP.journal?.open();}
    if (a === 'actor')return actorBook();
    if(a==='menu'||a==='leave'||a==='closeMenu'){
      fpMenu=a==='menu'&&!fpMenu;bigMap=null;
      if(fpMenu){fp.roamTab=0;fp.keys.clear();lookFree();}
      else if(lookPref()&&!fp.freeMouse&&lastPT!=='touch')lookGrab();
    }
    else if(/^roam[0-3]$/.test(a))fp.roamTab=Number(a.slice(-1));
    else if(a==='keys'){s.fpKeysHide=s.fpKeysHide===false;sv();}
    else if (a === 'map') { toggleMap(); }
    else if (a === 'gate') { gatePop();return; }
    else if (a === 'coffee') {coffeeShortcut();return;}
    else if (a === 'sip') {coffeeSip();return;}
    else if (a === 'full') { fpFullToggle(); return; }
    else if (a === 'out' || a === 'god') { fpStop(); return; }
    else if (a === 'first') { s.fpDist = 0; sv(); }
    else if (a === 'third') { s.fpDist = fpDist() >= 0.5 ? fpDist() : 8; sv(); }
    else if (a === 'dn' || a === 'dp') { s.fpDist = U.clamp(fpDist() + (a === 'dp' ? 2 : -2), 4, 14); sv(); }
    else if (a === 'fovn' || a === 'fovp') { s.fpFov = U.clamp(fpFovD() + (a === 'fovp' ? 10 : -10), 50, 110); sv(); }
    else if (a === 'slow' || a === 'fast') { const i = SPDS.indexOf(fpSpd()) + (a === 'fast' ? 1 : -1); s.fpSpeed = SPDS[U.clamp(i, 0, SPDS.length - 1)]; sv(); }
    else if (a === 'mouse') { lookToggle(); return; }
    else if (a === 'sn' || a === 'sp') { const cur = SENS.reduce((b, x) => (Math.abs(x - fpSens()) < Math.abs(b - fpSens()) ? x : b), 1), i = SENS.indexOf(cur) + (a === 'sp' ? 1 : -1); s.fpSens = SENS[U.clamp(i, 0, SENS.length - 1)]; sv(); }
    else if (a === 'invx') { s.fpInvX = !s.fpInvX; sv(); }
    else if (a === 'invy') { s.fpInvY = !s.fpInvY; sv(); }
    else if (a === 'drag') { s.fpDrag = s.fpDrag === 'grab' ? 'look' : 'grab'; sv(); }
    else if(a==='qauto'||a==='qfull'){s.fpAdaptive=a==='qauto';sv();}
    else if (a === 'qfine' || a === 'qpix') { s.fpQ = a === 'qpix' ? 'pixel' : 'fine'; sv(); }
    else if (a === 'mini') { s.fpMap = s.fpMap === false; sv(); }
    else if (a === 'hands') { s.fpHands = s.fpHands === false; sv(); }
    else if (a === 'ajump') { s.fpAutoJump = s.fpAutoJump === false; sv(); }
    if (fp) fpBar();
  }
  // ---- 键盘 ----
  // A 往左、D 往右（横着走）；←→ 转身；W/↑ 往前；S/↓ 往后
  const fpKeyMap = { ArrowUp: 'f', KeyW: 'f', ArrowDown: 'b', KeyS: 'b', KeyA: 'l', KeyD: 'r', ArrowLeft: 'tl', ArrowRight: 'tr', ShiftLeft: 'run', ShiftRight: 'run', ControlLeft: 'crouch', ControlRight: 'crouch' };
  window.addEventListener('keydown', (e) => {
    if (e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return;
    if(e.target?.closest?.('.routebook,.coffee-book,.actor-book,.metro-book,.souvenir-book,.journal-book,.relic-book')||document.querySelector('.coffee-book,.actor-book,.metro-book,.souvenir-book,.journal-book,.relic-book'))return;
    if(fp?.lift&& !['ArrowLeft','ArrowRight','AltLeft','AltRight','KeyQ','Escape'].includes(e.code)){
      if(!e.altKey&&!e.metaKey){
        if(e.code==='KeyR'&&!e.repeat)liftRelease();
        e.preventDefault();
      }
      return;
    }
    if(fp&&!destId()&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&!uiOpen()&&!fpMenu){
      if(e.code==='KeyT'&&!fp.fish&&!fp.wood&&!fp.work?.cafeJob&&!fp.cafeManual&&!fp.glide&&!fp.air){
        if(!e.repeat)archiveBook(false);e.preventDefault();return;
      }
      if(e.code==='KeyI'&&fp.under&&!bigMap){
        if(!e.repeat){
          if(fp.beacon){fp._pace=0;fp.keys.add('pilot');fp.mx=fp.my=null;}
          else PP.ui.toast('按 T 或打开海图选一处标记，再按住 I 跟游。',2);
        }
        e.preventDefault();return;
      }
      if(e.code==='KeyU'&&fp.swim){
        if(!e.repeat)setBeacon(chartSites()[0]);e.preventDefault();return;
      }
    }
    if(fp?.swim&&destId()&&!fpMenu&&!bigMap&&!uiOpen()&&!e.altKey&&!e.ctrlKey&&!e.metaKey){
      if(e.code==='KeyU'||e.code==='KeyI'){
        e.preventDefault();
        if(e.repeat)return;
        if(e.code==='KeyU'&&fp.bank)return dropBank();
        if(!fp.bank)seekBank();
        if(e.code==='KeyI'&&fp.bank){fp._pace=0;fp.keys.add('pilot');fp.mx=fp.my=null;}
        return;
      }
    }
    if(fp&&e.code==='KeyY'&&!e.repeat&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&!uiOpen()){
      e.preventDefault();actorBook();return;
    }
    if(G.isle && e.code==='KeyK' && !e.repeat && !e.altKey && !e.ctrlKey && !e.metaKey && !fedit && !uiOpen()){
      coffeeShortcut();e.preventDefault();return;
    }
    if(G.isle && e.code==='KeyG' && !e.repeat && !e.altKey && !e.ctrlKey && !e.metaKey && !fedit && !uiOpen()){
      gatePop();e.preventDefault();return;
    }
    if(!fp&&G.isle&&e.code==='KeyN'&&!e.ctrlKey&&!e.altKey&&!e.metaKey&&!fedit&&!uiOpen()){
      e.preventDefault();if(!e.repeat)PP.journal?.open();return;
    }
    if (!fp && G.isle && e.code === 'KeyF' && !e.ctrlKey && !e.altKey && !e.metaKey && !fedit) { fpStart(); e.preventDefault(); return; }
    if (!fp) return;
    if(fpMenu&&e.target?.closest?.('.fpmenu')&&e.code==='Tab'){
      const all=Array.from(fpBarEl.querySelectorAll('.fpmenu button:not(:disabled)'));
      if(all.length)all[(all.indexOf(e.target)+(e.shiftKey?-1:1)+all.length)%all.length].focus();
      e.preventDefault();return;
    }
    if(fpMenu&&!['KeyP','KeyM','Tab','KeyQ'].includes(e.code))return;
    if(bigMap&&!['KeyP','KeyM','Tab','KeyQ','AltLeft','AltRight'].includes(e.code))return;
    if(guided()&&!e.altKey&&!e.metaKey&&!e.ctrlKey&&['Enter','KeyE','KeyN'].includes(e.code)
      &&!(e.code==='Enter'&&e.target?.closest?.('button:not([data-walk-next])'))&&PP.firstWalk.press(e.code,e.repeat)){
      e.preventDefault();e.stopImmediatePropagation();return;
    }
    if (e.key === 'Alt') { lookFree(); e.preventDefault(); return; } // Alt：先把鼠标放出来点按钮
    { const k = fpKeyMap[e.code]; if (k && !e.altKey && !e.metaKey) { fp.keys.add(k); if (k !== 'run' && k !== 'crouch') fp.auto = null; e.preventDefault(); return; } } // 按住 Ctrl 蹲着也能走
    if (e.code === 'Space' && !e.altKey && !e.metaKey) { if (!e.repeat) fpGlideKey(); fp.keys.add('up'); fpJump(); e.preventDefault(); return; }
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    /* 按键照成熟游戏来：E / F 互动（GTA / 原神）、M 或 Tab 地图、按住 Alt 放出鼠标（原神）、Ctrl / C 蹲（GTA）、V 视角、滚轮镜头远近（原神）；没有快捷栏，看着东西点一下就做对的事、H 或 F1 按键说明 */
    if (e.code === 'Tab' || e.code === 'KeyM') { if(!e.repeat)toggleMap(); e.preventDefault(); return; }
    if(e.code==='KeyN'&&!uiOpen()&&!bigMap&&!fpMenu){if(!e.repeat)fpAct('journal');e.preventDefault();return;}
    if(e.code==='KeyL'&&!uiOpen()&&!bigMap&&!fpMenu){if(!e.repeat)fpFish();e.preventDefault();return;}
    if(e.code==='KeyJ'&&!uiOpen()&&!bigMap&&!fpMenu){if(!e.repeat)coffeeSip();e.preventDefault();return;}
    if (e.code === 'KeyE' || e.code === 'KeyF' || e.code === 'Enter') { if(uiOpen())return; e.preventDefault(); e.stopImmediatePropagation(); if(!e.repeat)fpUse(null); return; }
    if (e.code === 'KeyP') { if(!e.repeat)fpAct('menu'); e.preventDefault(); return; } // P：设置（视角、镜头、画质）
    if(e.repeat&&['KeyH','F1','KeyR','KeyV','KeyC','KeyX','KeyZ','KeyB','KeyQ'].includes(e.code))return;
    if (e.code === 'KeyH' || e.code === 'F1') { fpAct('keys');e.preventDefault();return; }
    if (e.code === 'KeyR') { fpRescue(); e.preventDefault(); return; }
    if (e.code === 'KeyV') { const s = S(), d = fpDist(); s.fpDist = d < 0.5 ? 6 : d < 9 ? 11 : 0; PP.save.soon(); fpBar(); PP.ui.toast(s.fpDist === 0 ? '第一人称' : s.fpDist === 6 ? '第三人称（近）· 再按 V 拉远' : '第三人称（远）· 再按 V 回第一人称', 1.2); e.preventDefault(); return; }
    if (fp.swim && (e.code === 'KeyC' || e.code === 'KeyX')) { fp.keys.add('sink'); e.preventDefault(); return; } /* 水里：按住 C 往下沉（不是蹲） */
    if (e.code === 'KeyC' || e.code === 'KeyX') { fp.crouchT = !fp.crouchT; PP.ui.toast(fp.crouchT ? '蹲下了（再按 C 站起来；按住 Ctrl 也能蹲）' : '站起来了', 1.2); e.preventDefault(); return; }
    if (e.code === 'KeyZ' && !fp.swim && !fp.air) { fp.pose = !fp.pose ? 'sit' : fp.pose === 'sit' ? 'lie' : null; fp.auto = null; PP.ui.toast(fp.pose === 'sit' ? '坐下歇会儿（慢慢回体力，走一步就起来）' : fp.pose === 'lie' ? '躺下（回体力更快，走一步就起来）' : '起来了', 1.4); e.preventDefault(); return; }
    if (e.code === 'KeyB') { foodPop(fp.p, L.vx0 + L.vw / 2, L.vy0 + L.vh / 2, true); e.preventDefault(); return; } // B：自己吃点东西（像原神的背包里点食物）
    if (e.code === 'KeyQ') { fpStop(); e.preventDefault(); }
  });
  window.addEventListener('keyup', (e) => { if (!fp) return; if(e.code==='KeyI')fp.keys.delete('pilot'); if (e.code === 'Space') fp.keys.delete('up'); if (e.code === 'KeyC' || e.code === 'KeyX') fp.keys.delete('sink'); const k = fpKeyMap[e.code]; if (k) fp.keys.delete(k); if (e.key === 'Alt' && lookPref() && !fp.freeMouse && !fpMenu && !bigMap && !uiOpen()) { e.preventDefault(); lookGrab(); } }); // 松开 Alt：鼠标重新锁回画面（像原神）
  window.addEventListener('blur', () => { if (fp) {fp.keys.clear();if(guided())walkControl.stop();} });
  // 滚轮：拉远（第三人称）/ 拉近（第一人称）
  window.addEventListener('wheel', (e) => {
    if(!fp||!e.deltaY||fpMenu||uiOpen()||e.target?.closest?.('.orb-pop,.seedpick,.fpmenu,.panel,.menu'))return;
    e.preventDefault();e.stopImmediatePropagation();
    if(bigMap){mapZoom(bigMap,bigMap.z*(e.deltaY<0?1.15:1/1.15),e.clientX,e.clientY);return;}
    // 触控板一个手势可能连续发出几十个极小事件。来回滑动时不累计旧方向。
    const now=performance.now(),inc=e.deltaY*(e.deltaMode===1?24:e.deltaMode===2?100:1);
    if(now-fp.scrollAt>190||!(fp.scrollY*inc>0))fp.scrollY=0;
    fp.scrollAt=now;
    fp.scrollY+=inc;
    if(Math.abs(fp.scrollY)<48)return;
    fp.scrollY=0;
    // 第一人称占一档，随后是 4、6、8 … 14。首末档不能被最小跟随距离卡死。
    const d=fpDist(),next=inc>0?(d<.5?4:Math.min(14,d+2)):(d<=4?0:Math.max(4,d-2));
    if(next===d)return;
    S().fpDist=next;
    if((d<.5)!==(next<.5))fpBar();
    PP.save.soon();
  }, { capture: true, passive: false });
  /* 跳：站着起跳是普通高度；跑起来再跳更高（助跑越快跳得越高，最快时高出六成） */
  /* 叶子滑翔伞（像原神的风之翼、塞尔达的滑翔伞）：在空中、离地面有点高时按空格打开，慢慢往下飘、往看着的方向飞；再按一次收起；落地、掉进水里自动收起 */
  function fpGlideKey() { if (!fp || fp.swim || !fp.air) return; if (fp.glide) { fp.glide = false; return; } const g = surf(fp.q.u, fp.q.v, fp.q.z); if (isFinite(g.z) && fp.q.z - g.z < 3) return; fp.glide = true; fp.glideT = performance.now(); if (!S().glideKnown) { S().glideKnown = true; PP.save.soon(); PP.ui.toast('打开了叶子滑翔伞：WASD 控制方向，再按空格收起', 2.4); } }
  // 水域跟当前场景走。目的地的水线/范围和画出来的水一致，冰面仍然能走。
  function waterAt(u, v) {
    const id = destId();
    if (id) { const b = PP.DEST.B[id]; return b.wl != null && !b.ice && PP.DEST.inside(u, v, 0.2, id) && (!b.wet || b.wet(u, v)) ? { z: b.wl, city: null } : null; }
    return F.LAKE && F.inLake(u, v, -0.2) ? { z: F.LAKE.z, city: PP.CITY || null } : null;
  }
  // 游泳要查整个矮身子；陆地的 blocked 会略过脚边一格，不能用来检查水下墙和楼板。
  function bodyHits(u, v, z, height = SWH) {
    const V = voxels(); if (!V) return false;
    if(V.dest && PP.DEST.B[V.dest].country && z<2.5 && PP.COUNTRY3D.solid(V.dest,u,v,.2))return true;
    if(V.dest==='metro'&&PP.HARBOR3D?.hit(u,v,z,height))return true;
    if(!V.dest&&z<-18&&PP.CITY.hitsTreasure(u,v,z,null,.2,.08,height,E()?.relics))return true;
    return hitsVolume(V,u,v,z,.08,height,BODYC);
  }
  // 游泳和水道指引用相同的整列体素检查。引导路线比真实半径多留十厘米余量。
  function hitsVolume(V,u,v,z,low,high,ring){
    const row=V.nx,span=row*V.ny;
    const k0=Math.max(0,Math.floor((z+low-V.z0)/VZ)),k1=Math.min(V.nz-1,Math.floor((z+high-V.z0)/VZ));
    for(let a=0;a<ring.length;a++){
      const pp=ring[a];
      const i=Math.floor((u+pp[0]-V.u0)/VX),j=Math.floor((v+pp[1]-V.v0)/VX);
      if(i<0||j<0||i>=row||j>=V.ny)continue;
      let k=i+row*j+span*k0;
      for(let h=k0;h<=k1;h++,k+=span)if(V.g[k]===1)return true;
    }
    return false;
  }
  // 按射线穿过各列的先后取交界。把同一列中的整段高度一起检测，
  // 因此即使只有几毫米掠过窗沿，也不会落在两次等距采样之间。
  function clearColumns(V,a,b,ring){
    // 擦着低拱或台阶时，内圈按物理层同一组脚底、头顶算。外圈才加余量。
    const low=ring===BODYC?.08/VZ:.069/VZ-1e-8,high=ring===BODYC?SWH/VZ:1.312/VZ+1e-8;
    const du=(b[0]-a[0])/VX,dv=(b[1]-a[1])/VX,dz=(b[2]-a[2])/VZ;
    const k=(a[2]-V.z0)/VZ;
    const dx=Math.sign(du),dy=Math.sign(dv),sx=dx?1/Math.abs(du):Infinity,sy=dy?1/Math.abs(dv):Infinity;
    const span=V.nx*V.ny;
    for(let n=0;n<ring.length;n++){
      const x=(a[0]+ring[n][0]-V.u0)/VX,y=(a[1]+ring[n][1]-V.v0)/VX;
      let i=Math.floor(x),j=Math.floor(y);
      let tx=dx?(i+(dx>0?1:0)-x)/du:Infinity,ty=dy?(j+(dy>0?1:0)-y)/dv:Infinity;
      let prev=0;
      while(true){
        if(i<0||j<0||i>=V.nx||j>=V.ny)return false;
        const end=Math.min(1,tx,ty);
        const z0=k+dz*prev,z1=k+dz*end;
        const first=Math.floor(Math.min(z0,z1)+low);
        const last=Math.floor(Math.max(z0,z1)+high);
        let off=i+j*V.nx+first*span;
        for(let z=first;z<=last;z++,off+=span)if(V.g[off]===1)return false;
        if(end>=1)break;
        if(tx<=ty){tx+=sx;i+=dx;}else{ty+=sy;j+=dy;}
        prev=end;
      }
    }
    return true;
  }
  function swimLand(u, v, g) {
    Object.assign(fp.q, { u, v, z: g.z, lv: g.lv < 0 ? 1 : g.lv });
    fp._channel=fp.beacon=null;
    if(fp.bank)dropBank();
    fp.swim = false; fp.under = false; fp.atPond = false; fp.pondHint = false; fp.vz = 0; fp.air = false; fp.glide = false;
    fp.crouch = false; fp.crouchT = false; fp.auto = null; fp.pose = null; fp.safe = Object.assign({}, fp.q); fp.okUV = [u, v]; bodyNow = BODYH;
    fpSync();
  }
  function canWade(u,v,z,w){
    if(!w||z>=w.z)return true;
    if(z<w.z-.55)return false;
    return shoreAt(u,v,w)?.z===z;
  }
  function shoreAt(u, v, water) {
    const g = surf(u, v, water.z + 2.1);
    if (!isFinite(g.z) || g.z < water.z - 0.55 || g.z > water.z + 2.1 || bodyHits(u, v, g.z, BODYH)) return null;
    // 整个脚底都能落地，不能把人放在池沿的尖角或窄窗台上。
    for (const [du, dv] of FOOT) { const f = surf(u + du, v + dv, g.z + 0.15); if (!isFinite(f.z) || Math.abs(f.z - g.z) > 0.55) return null; }
    return g;
  }
  // 只从门前一侧的可走地面找岸。水里的礁柱、独立花台也有平面，不能把它们当作出路。
  function bankAccess(map, id){
    if(map.bank)return map.bank;
    const floor=map.g[1],elevation=map.h[1],seen=new Uint8Array(floor.length);
    const frame=portalFrame(id),gate=navNear(1,frame.u-frame.nx*2.62,frame.v-frame.ny*2.62);
    if(!gate)return seen;
    const queue=new Int32Array(floor.length);
    let read=0,write=1;
    queue[0]=gi(gate[0])+gi(gate[1])*GN;seen[queue[0]]=2;
    map.bankDoor=queue[0];
    // 海岛边界距寻路网格外缘有余地。斜走所需的两侧格也要可过，连通性只需沿四邻求一次。
    const dirs=[1,-1,GN,-GN];
    while(read<write){
      const k=queue[read++];
      for(let i=0;i<4;i++){
        const n=k+dirs[i];
        if(seen[n]||floor[n]!==1||Math.abs(elevation[n]-elevation[k])>STEP)continue;
        seen[n]=1;queue[write++]=n;
      }
    }
    return map.bank=seen;
  }
  // 连通域仅作初筛。着岸点与最近的可走格心、格心至门廊都要通过和步行相同的寻路。
  function shoreStart(map,u,v,z){
    const access=map.bank,heights=map.h[1],i=gi(u),j=gi(v);
    let best=null,dist=.47;
    for(let y=j-1;y<=j+1;y++)for(let x=i-1;x<=i+1;x++){
      const k=x+y*GN;
      if(!access[k]||Math.abs(heights[k]-z)>STEP)continue;
      const a=gu(x),b=gu(y),d=(a-u)**2+(b-v)**2;
      if(d>=dist||bodyHits(a,b,heights[k],BODYH)||!navLos(1,[u,v],[a,b]))continue;
      if(access[k]===1){
        const link=searchGrid(map,1,k,map.bankDoor);
        if(!link?.reached){access[k]=0;continue;}
        access[k]=2;
        for(const pt of link.raw)access[gi(pt[0])+gi(pt[1])*GN]=2;
      }
      best=[a,b];dist=d;
      if(d<=.0625)return best;
    }
    return best;
  }
  function bankServices(map){
    const id=destId(),b=PP.DEST.B[id];
    if(!b||b.wl==null||b.ice)return null;
    map=map||nav();
    const V=map.V,water={z:b.wl};
    function run(fn){
      const last=routeVox;routeVox=V;
      try{return fn();}finally{routeVox=last;}
    }
    run(()=>bankAccess(map,id));
    const dry=(u,v,z)=>!!shoreStart(map,u,v,z);
    return {id,waterZ:b.wl,waterAt,bodyHits,dry,run,shoreAt:(u,v)=>shoreAt(u,v,water),
      clear:(a,b)=>clearColumns(V,a,b,BODYC)};
  }
  function swimStep(nu, nv) {
    const q = fp.q, w = waterAt(q.u, q.v); if (!w) return false;
    if (q.z + SWE > w.z - 0.9 && !fp.keys.has('crouch') && !fp.keys.has('sink')) {
      const g = shoreAt(nu, nv, w); if (g) { swimLand(nu, nv, g); return true; }
    }
    const next = waterAt(nu, nv); if (!next || bodyHits(nu, nv, q.z)) return false;
    q.u = nu; q.v = nv; return true; // 水平游泳不吸到水底，也不使用陆地跳跃状态
  }
  // U 只找路。I 按住才游，松手停在原地。城堡水下古城继续使用水道与池口。
  function dropBank(){
    fp.bank=null;fp.keys.delete('pilot');fp._pace=0;
  }
  function seekBank(goal=null){
    if(!fp?.swim||!destId()||!PP.BANKGUIDE)return;
    if(bigMap){bigMap=null;fpBar();}
    fp.auto=fp.mapGoal=null;fp.mx=fp.my=null;
    fp.bank={id:destId(),goal,retries:0};
    fp._pace=0;
  }
  const bankStopKeys=['sink','crouch','up','l','r','f','b','tl','tr'];
  function bankStroke(dt){
    const b=fp.bank,K=fp.keys,q=fp.q;
    if(!b)return false;
    if(b.id!==destId()||bankStopKeys.some(k=>K.has(k))){dropBank();return false;}
    if(fpMenu||bigMap||uiOpen()){K.delete('pilot');return false;}
    const pressed=K.has('pilot');
    const pos=()=>[q.u,q.v,q.z];
    function retry(){
      if(++b.retries>2){
        dropBank();PP.ui.toast('这里的路被挡住了，换个方向再按 U。按 R 可脱困。',2.6);
        return false;
      }
      b.job=b.path=b.service=null;
      return pressed;
    }
    if(!b.path){
      if(!pressed&&Math.abs(fp.vz)>.01)return false;
      if(pressed)fp.vz=0;
      if(!b.job){
        const map=navReady(1.5);
        if(!map||voxB)return pressed;
        const S=b.service=bankServices(map);
        if(!S){dropBank();return false;}
        const g=b.goal;
        b.job=PP.BANKGUIDE.plan(pos(),S,g&&[g.u,g.v]);
      }
      let result;
      const until=performance.now()+1.45;
      b.service.run(()=>{
        for(let i=0;i<160;i++){
          result=b.job.next();
          if(result.done||performance.now()>=until)break;
        }
      });
      if(!result.done)return pressed;
      const route=result.value;b.job=null;
      if(!route){
        dropBank();PP.ui.toast('这里没有通往岸边的路。可以换个方向，或按 R 脱困。',2.6);
        return false;
      }
      b.path=route.path;b.land=route.land;b.index=1;
      b.here=route.path[0];
    }
    if(!pressed)return false;
    fp.vz=0;
    if(Math.hypot(q.u-b.here[0],q.v-b.here[1],q.z-b.here[2])>.015)return retry();
    let left=Math.min(12,6.3*fpSpd()*(K.has('run')?1.52:1))*dt;
    while(left>0&&b.index<b.path.length){
      const t=b.path[b.index],du=t[0]-q.u,dv=t[1]-q.v,dz=t[2]-q.z,d=Math.hypot(du,dv,dz);
      if(d<.00001){b.index++;continue;}
      const step=Math.min(left,d,.052),k=step/d,at=[q.u+du*k,q.v+dv*k,q.z+dz*k];
      if(!waterAt(at[0],at[1])||!b.service.clear(b.here,at)||bodyHits(...at))return retry();
      if(Math.hypot(du,dv)>.01){
        const turn=Math.atan2(dv,du)-fp.yaw;
        fp.yaw+=U.clamp(Math.atan2(Math.sin(turn),Math.cos(turn)),-step*.93,step*.93);
      }
      q.u=at[0];q.v=at[1];q.z=at[2];b.here=at;left-=step;
      if(step>=d-.00001)b.index++;
    }
    if(b.index===b.path.length){
      const [u,v,z]=b.land,g=shoreAt(u,v,{z:b.service.waterZ});
      if(!g||Math.abs(z-g.z)>.01||Math.hypot(q.u-u,q.v-v)>.075)return retry();
      // 与手动上岸共用最后一步。没有站稳前绝不开始地面寻路。
      if(!swimStep(u,v)||fp.swim)return retry();
      if(b.goal)fp.mapGoal=b.goal;
    }
    return true;
  }
  function drawBank(ctx,X,Y,big){
    const b=fp.bank;
    if(!b?.path||!fp.swim||b.id!==destId())return;
    ctx.save();ctx.lineJoin='round';ctx.lineCap='round';
    ctx.beginPath();ctx.moveTo(X(fp.q.u),Y(fp.q.v));
    for(let j=b.index;j<b.path.length;j++)ctx.lineTo(X(b.path[j][0]),Y(b.path[j][1]));
    const x=X(b.land[0]),y=Y(b.land[1]);
    ctx.lineTo(x,y);ctx.lineWidth=big?6:4;ctx.strokeStyle='#153943bc';ctx.stroke();
    ctx.setLineDash([4,3]);ctx.lineWidth=big?3:2;ctx.strokeStyle='#fff2ac';ctx.stroke();
    ctx.setLineDash([]);ctx.beginPath();ctx.arc(x,y,big?6:4,0,Math.PI*2);
    ctx.fillStyle='#f9c85e';ctx.fill();ctx.strokeStyle='#163f47';ctx.stroke();ctx.restore();
  }
  // I 为持续操作。取样间距小于碰撞体素的三分之一；实际水域变动时当场停下，
  // 不替玩家拾取、读图或上岸，任何手动方向键、松键、开窗、失焦都立刻交还控制。
  function channelStroke(dt){
    const K=fp.keys;
    if(!K.has('pilot'))return false;
    const end=()=>{fp._pace=0;K.delete('pilot');};
    if(!fp.under||!fp.beacon||destId()||fpMenu||bigMap||uiOpen()||
        ['sink','crouch','up','l','r','f','b','tl','tr'].some(k=>K.has(k))){end();return false;}
    const V=aquaCollision(),q=fp.q;
    const speed=Math.min(12,6.3*fpSpd()*(K.has('run')?1.52:1));
    const t=PP.CHANNELS?.strokes(fp,V,dt,speed,performance.now());
    fp.vz=0;
    if(!t||t.stop){end();return !!t;}
    const n=Math.max(1,Math.ceil(Math.max(Math.abs(t.du),Math.abs(t.dv),Math.abs(t.dz))/.074));
    const a=t.du/n,b=t.dv/n,d=t.dz/n;
    for(let i=0;i<n;i++){
      const u=q.u+a,v=q.v+b,z=q.z+d;
      const wet=waterAt(u,v);
      if(!wet?.city||bodyHits(u,v,z)||(!wet.city.inPond(u,v,-.4)&&z>wet.city.CEIL-.15-SWH+.001)){
        end();fp._channel=null;PP.ui.toast('前面被挡住了。稍退一点，再按住 I。',1.9);return true;
      }
      q.u=u;q.v=v;q.z=z;
    }
    return true;
  }
  function swimVertical(nz) {
    const q = fp.q, n = Math.max(1, Math.ceil(Math.abs(nz - q.z) / 0.15)), dz = (nz - q.z) / n;
    for (let i = 0; i < n; i++) { if (bodyHits(q.u, q.v, q.z + dz)) { fp.vz = 0; break; } q.z += dz; }
  }
  function fpJump() { if (!fp || fp.swim || fp.air || fp.p.action !== 'fp') return; const k = U.clamp((fp.spd || 0) / RUN, 0, 1); fp.vz = JUMP * (fp.crouch ? 0.7 : 1 + 0.18 * k * k); fp.air = true; fp.fallZ = fp.q.z; }
  // ---- 鼠标：锁住（转头）/ 拖动 / 触屏滑 ----
  // 鼠标转头：把鼠标锁在画面里（光标藏起来），移动鼠标 = 转头，单击 = 用准星对着的东西；M 或菜单开关；Alt 先松开鼠标；Esc 是老板键
  let lookBye = false, lookT = 0, lookLostT = -1e9, lastPT = 'mouse';
  window.addEventListener('pointerdown', (e) => { lastPT = e.pointerType || 'mouse'; }, true);
  function stageEl() { return document.getElementById('stage'); }
  function lookPref() { return S().fpMouse !== false; }
  function lookOn() { return !!fp && !!document.pointerLockElement && document.pointerLockElement === stageEl(); }
  function lookGrab() {
    if(guided())return;
    if (!fp || lookOn() || fpMenu || bigMap) return; const el = stageEl(); if (!el || !el.requestPointerLock) return;
    try { window.petAPI && window.petAPI.focusWin && window.petAPI.focusWin(); } catch (e) {}
    try { const r = el.requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch (e) {}
  }
  /* 第一人称里弹出了要点的东西（选种子、菜单、面板）：先把鼠标松开让你点，点完关掉再锁回去 */
  const uiOpen = () => !!document.querySelector('.seedpick,.orb-pop,.menu,.panel');
  function popCheck() {
    if (!fp) return; const o = uiOpen();
    if (o && lookOn()) { fp.popFree = true; lookFree(); }
    else if (!o && fp.popFree) { fp.popFree = false; if (lookPref() && !fp.freeMouse && lastPT !== 'touch') lookGrab(); }
  }
  window.addEventListener('click', () => { if (fp && fp.popFree) setTimeout(popCheck, 0); });
  window.addEventListener('keydown', () => { if (fp && fp.popFree) setTimeout(popCheck, 0); });
  function lookFree() { if (document.pointerLockElement) { lookBye = true; try { document.exitPointerLock(); } catch (e) {} } }
  // 打开设置会主动释放指针，因而选择值须来自偏好，不能由此刻的锁定状态推断。
  function lookToggle(){
    const on=!lookPref();
    S().fpMouse=on;
    if(fp)fp.freeMouse=!on;
    if(!on)lookFree();
    else if(!fpMenu&&lastPT!=='touch')lookGrab();
    PP.save.soon();
    if(fp)fpBar();
  }
  document.addEventListener('pointerlockchange', () => {
    const on = lookOn(), self = lookBye; lookBye = false;
    if (document.pointerLockElement && (!fp || !lookPref() || fp.freeMouse || fpMenu || bigMap || uiOpen())) { if (fp && uiOpen()) fp.popFree = true; lookFree(); return; } // 刚锁上时已经关掉 / 退出 / 开了菜单
    if (on) { lookT = performance.now(); PP.ui.toast('鼠标锁在画面里了：移动鼠标转向 · 按住 Alt 放出鼠标', 2.4); } else if (!self && fp) { lookLostT = performance.now(); if (performance.now() - (PP.lastEscTap || -1e9) < 600 && PP.panic) PP.panic(); } // 锁着鼠标时按 Esc：浏览器先吃掉这一下，用全局按键听到的那次来当老板键 // 锁着鼠标时按 Esc：浏览器先吃掉这一下，用全局按键听到的那次来当老板键
    PP.refreshInteractive && PP.refreshInteractive(); if (fp) fpBar();
  });
  PP.lookLostRecently = () => performance.now() - lookLostT < 600;
  /* 不锁鼠标时：记住鼠标在哪（指着什么、要不要在边上转头） */
  window.addEventListener('mousemove', (e) => { if (!fp || lookOn()) return; fp.mx = e.clientX; fp.my = e.clientY; fp.overUI = !!(e.target && e.target.closest && e.target.closest('.fphot,.fpbar,.petbar,.cutbar,.panel,.orb-pop,.menu,.seedpick,.toast')); }, true);
  document.addEventListener('mouseleave', () => { if (fp) fp.mx = null; });
  window.addEventListener('blur', () => { if (fp) fp.mx = null; });
  const turnBy = (dx, dy, k) => { if(Math.abs(dx)+Math.abs(dy)>2){fp.keys.delete('pilot');if(fp.lift)fp.lift.free=true;} if(fp.work?.cafeJob&&fp.work.st)return; const s = S(); fp.yaw += dx * k * (s.fpInvX ? -1 : 1); fp.pitch = U.clamp(fp.pitch - dy * k * (s.fpInvY ? -1 : 1), -1.3, 1.3); };
  window.addEventListener('mousemove', (e) => {
    if (!lookOn()) return;
    turnBy(U.clamp(e.movementX || 0, -150, 150), U.clamp(e.movementY || 0, -150, 150), 0.0024 * fpSens());
  }, true);
  for (const t of ['mousedown', 'mouseup', 'click', 'dblclick']) window.addEventListener(t, (e) => {
    if (!lookOn() || fp.popFree) return; e.stopImmediatePropagation(); e.preventDefault();
    if (t === 'mousedown' && e.button === 0) fpUse(null);
    if (t === 'mousedown' && e.button === 2) fpUse(null); // 右键也是用（像我的世界）
  }, true);
  function fpDown(x, y) {
    if (bigMap) { mapDown(x, y); return; }
    if (fpMenu) { fpMenu = false; fpBar(); return; }
    if (!fp.lift&&miniHit(x, y)) { toggleMap(); return; }
    if (!guided() && lookPref() && !fp.freeMouse && !lookOn() && lastPT !== 'touch') { lookGrab(); return; } // 锁定模式下鼠标被放开了（切窗口回来）：点一下画面重新锁上
    // 拖动 / 触屏滑：默认“转镜头”（往左滑 → 往左看）；菜单里能改成“拽画面”
    const st = { x, y, yaw: fp.yaw, pitch: fp.pitch, moved: false }; G.uiDrag = true;
    const mv = (ev) => { const dx = ev.clientX - st.x, dy = ev.clientY - st.y; if (Math.hypot(dx, dy) > 6) st.moved = true; if (!st.moved) return; const g = S().fpDrag === 'grab' ? -1 : 1; fp.yaw = st.yaw; fp.pitch = st.pitch; turnBy(dx * g, dy * g, 0.006 * fpSens()); document.body.style.cursor = 'grabbing'; };
    const up = (ev) => { window.removeEventListener('mousemove', mv); window.removeEventListener('mouseup', up); G.uiDrag = false; document.body.style.cursor = 'default'; if (!st.moved && fp) fpUse([ev.clientX, ev.clientY]); PP.refreshInteractive(); };
    window.addEventListener('mousemove', mv); window.addEventListener('mouseup', up);
    try { window.petAPI && window.petAPI.focusWin && window.petAPI.focusWin(); } catch (e) {}
  }
  // ---- 走路、跳、掉 ----
  function fpStepTo(nu, nv) {
    if (fp.swim) return swimStep(nu, nv);
    if (!fp.air && entersBasket(nu,nv)) return false;
    const q = fp.q, st = stepAt(nu, nv); if (blocked(nu, nv, q.z)) return false;
    const g = surf(nu, nv, q.z + st); if (!isFinite(g.z)) return false; // 脚下什么都没有（浮岛外面的天空）：过不去
    if ((!fp.air || (fp.vz<=0 && q.z-g.z<.65)) && blocked(nu, nv, g.z)) return false; // 从矮桌/台阶走下来时，身体也不能落进旁边的桌缘或墙里
    q.u = nu; q.v = nv;
    if (!fp.air) { if (q.z - g.z > st) { fp.air = true; fp.vz = 0; fp.fallZ = q.z; } else { q.z = g.z; q.lv = g.lv; } }
    return true;
  }
  function fpMove(du, dv) { const q = fp.q, n = Math.max(1, Math.ceil(Math.hypot(du, dv) / 0.3)); for (let i = 0; i < n; i++) { const a = du / n, b = dv / n; if (!fpStepTo(q.u + a, q.v + b) && !fpStepTo(q.u + a, q.v) && !fpStepTo(q.u, q.v + b)) return false; } return true; }
  /* 站在楼层地面上（不是屋顶、外沿、树上）：只有这种地方才记成「上次站稳的地方」 */
  function onFloor(q) { if (!navC) return true; const i = gi(q.u), j = gi(q.v); if (i < 0 || j < 0 || i >= GN || j >= GN) return false; const k = j * GN + i; return !!navC.g[q.lv] && navC.g[q.lv][k] === 1 && Math.abs(navC.h[q.lv][k] - q.z) < 0.8; }
  /* 脚下这层有地板、只是站在箱子桌子上（不高）：不算跑出去了 */
  function overFloor(q) { if (!navC) return true; const i = gi(q.u), j = gi(q.v); if (i < 0 || j < 0 || i >= GN || j >= GN) return false; const k = j * GN + i, g = navC.g[q.lv]; return !!g && g[k] > 0 && q.z - navC.h[q.lv][k] < 6; }
  function fpRescue() { if (!fp || !fp.safe) return; fp._channel=fp.beacon=fp.mapGoal=fp.bankAim=null; Object.assign(fp.q, fp.safe); fp.okUV=[fp.q.u,fp.q.v,fp.q.z];fp.glide=false;fp.swim = false; fp.under = false; fp.atPond = false; fp.air = false; fp.vz = 0; fp.auto = null; fp.offT = 0; fp._cam = null; PP.ui.toast('回到刚才站的地面了', 1.4); }
  // 脚能踩住窗台边缘时，肩膀不一定放得下。只在身侧一个小范围内滑离障碍，
  // 逐段验算当前高度，不能越过墙面。近处无落点才采用可靠的上一次站位。
  function avoidEdge(q,zMax,nz) {
    const u=q.u,v=q.v;
    const a=fp.okUV?Math.atan2(fp.okUV[1]-v,fp.okUV[0]-u):fp.yaw+Math.PI;
    for(let ring=1;ring<=6;ring++){
      for(let i=0;i<12;i++){
        const angle=a+(i%2?-1:1)*Math.ceil(i/2)*Math.PI/6;
        const du=Math.cos(angle)*.085,dv=Math.sin(angle)*.085;
        let x=u,y=v,clear=true;
        for(let j=0;j<ring;j++){
          x+=du;y+=dv;
          if(blocked(x,y,q.z)){clear=false;break;}
        }
        if(!clear)continue;
        const g=surf(x,y,zMax);
        if(!Number.isFinite(g.z)||Math.abs(g.z-nz)>4||blocked(x,y,g.z)||blocked(x,y,Math.max(g.z,nz)))continue;
        q.u=x;q.v=y;
        return g;
      }
    }
    for(const pt of [fp.okUV,fp.safe&&[fp.safe.u,fp.safe.v,fp.safe.z]]){
      if(!pt)continue;
      const [x,y,z]=pt,g=surf(x,y,(z??q.z)+STEP);
      if(!Number.isFinite(g.z)||blocked(x,y,g.z))continue;
      q.u=x;q.v=y;
      return g;
    }
    return null;
  }
  /* 每一帧：记下水平速度（助跑跳用），蹲着的身高只在这一帧里生效 */
  function fpTick(dt) {
    if(!fp)return;
    const {u,v,z}=fp.q,from=destId();
    const land=!fp.air&&!fp.swim&&!fp.glide&&!fp.lift;
    try {fpTick0(dt);} finally {bodyNow=BODYH;}
    if(!fp||dt<=0)return;
    const id=destId(),speed=Math.hypot(fp.q.u-u,fp.q.v-v)/dt;
    fp.spd=fp.air?fp.spd:(fp.spd||0)+(speed-(fp.spd||0))*Math.min(1,dt*10);
    if(PP.TRACKS&&land&&from===id&&speed>.001){
      const b=id&&PP.DEST.B[id],weather=wfx();
      PP.TRACKS.walk(fp,id,u,v,z,dt,performance.now(),b?.snowy||snowy(),weather.snow>0||weather.rain>0);
    }
  }
  function fpTick0(dt) {
    // 菜单之外的主角变动（出行、回家或收养）也要接管。平时不逐帧筛选所有动物。
    const wanted=S().mode==='mini' && S().miniMain || S().mainId;
    if((wanted && fp.p.d.id!==wanted) || !G.pets.includes(fp.p))fpRetarget();
    if(destId()==='metro')harborTick(dt);
    const p = fp.p; if (!G.pets.includes(p) || p.held) { fpStop(true); return; }
    if (lookOn() && uiOpen()) popCheck();
    if(fp.lift){
      if(destId()||p.action!=='fp'){liftRelease();return;}
      liftStep(dt);return;
    }
    const K = fp.keys, q = fp.q;
    if(fp.work?.site)countryStep();
    if(fp.work?.cafeJob)coffeeStep();
    if(fp.cafeManual&&(destId()||!cafeClose(PP.COFFEE3D.station(coffeeProp(fp.cafeManual)),.64)))fp.cafeManual=null;
    const cup=PP.COFFEE.record().cup;
    if(cup || fp.liveCup){
      fp.liveCup=!!cup;
      fp.cup=cup&&!cup.stowed&&!fp.swim&&!fp.fish&&!fp.wood&&!fp.glide&&(!fp.work||performance.now()>=fp.work.t0+fp.work.dur)?cup:null;
    }
    // 地图可先选点。导航分帧准备，手动移动立即取消，场景切换不继承旧目标。
    if(fp.mapGoal && (K.has('f') || K.has('b') || K.has('l') || K.has('r') || fp.swim || fp.mapGoal.id!==destId()))fp.mapGoal=null;
    if((fp.mapGoal || bigMap || S().fpMap!==false) && (!navC || navC.V!==vox || fp.mapGoal)){
      const ready=navReady(fp.mapGoal?6:2);
      if(ready&&fp.mapGoal&&!voxB){
        const goal=fp.mapGoal;fp.mapGoal=null;
        startMapWalk(goal);
      }
    }
    /* 蹲下：按住 Ctrl 或按 X 切换。身子矮到 2.2，能钻矮门、桌子底下；头顶太低时松开也先不站起来 */
    { const want = !fp.swim && (K.has('crouch') || !!fp.crouchT), hr = headroom(q.u, q.v, q.z); fp.crouch = !fp.swim && (want || (fp.crouch && hr < BODYH + 0.3)); bodyNow = fp.swim ? SWH : fp.crouch ? CROUCH : BODYH; } // 站着是真实身高；矮的地方要自己蹲（不会自动蹲），蹲着的时候头顶太低就先站不起来
    let mv = (K.has('f') ? 1 : 0) - (K.has('b') ? 1 : 0), st = (K.has('r') ? 1 : 0) - (K.has('l') ? 1 : 0); const tn = (K.has('tr') ? 1 : 0) - (K.has('tl') ? 1 : 0);
    if(fp.through){
      if(!guided()||mv||st||tn||fp.air||fp.swim||fpMenu||bigMap||uiOpen()||fp.through.id!==destId()||performance.now()-fp.through.at>8000)fp.through=null;
      else mv=1; // 和按 W 相同的移动、碰撞、开门检查。任意方向键均立即接管。
    }
    // 主角被派去干别的事（你点了床、浴盆……）：镜头跟着它；你一按方向键就收回来
    if (p.action !== 'fp' && !p.action) { fp.q = Object.assign({}, fp.q, (() => { const q0 = ipOf(p); return { u: q0.u, v: q0.v, lv: q0.lv, z: q0.z != null ? q0.z : Z[q0.lv] }; })()); p.isleSpot = null; p.run('fp', A.fpCtl); }
    if (p.action !== 'fp') {
      if (mv || st) { p.interrupt(true); p.iw = null; p.isleSpot = null; const q0 = ipOf(p); fp.q = { u: q0.u, v: q0.v, lv: q0.lv, z: q0.z != null ? q0.z : Z[q0.lv] }; fp.air = false; p.run('fp', A.fpCtl); }
      else { const q0 = p.isleSpot || ipOf(p); fp.q = { u: q0.u, v: q0.v, lv: p.isleLv != null ? p.isleLv : q.lv, z: q0.z != null ? q0.z : Z[p.isleLv || 1] }; fp.air = false; fp.vz = 0; return; }
    }
    const atMachine=!!fp.work?.cafeJob&&!!fp.work.st;
    if(!atMachine)fp.yaw += tn * 2.4 * dt; // → 往右转，← 往左转
    /* 不锁鼠标：鼠标移到画面左右边上就一直转头，上下边上抬头低头（越靠边转得越快） */
    if (!guided() && !atMachine && !K.has('pilot') && !fp.cafeManual && !lookOn() && fp.mx != null && !fp.overUI && !fpMenu && !bigMap && !G.uiDrag && L && !uiOpen()) { const bx = L.vw * 0.12, by = L.vh * 0.12, mx = fp.mx - L.vx0, my = fp.my - L.vy0;
      if (mx >= 0 && mx <= L.vw && my >= 0 && my <= L.vh) { const kx = mx < bx ? -(1 - mx / bx) : mx > L.vw - bx ? 1 - (L.vw - mx) / bx : 0, ky = my < by ? 1 - my / by : my > L.vh - by ? -(1 - (L.vh - my) / by) : 0;
        fp.yaw += kx * 2.2 * dt * fpSens(); fp.pitch = U.clamp(fp.pitch + ky * 1.1 * dt * fpSens(), -1.3, 1.3); } }
    /* 坐下（C）/ 躺下（Z）：一动就起来；坐着、躺着慢慢回体力 */
    if (fp.pose && (mv || st || fp.auto || fp.air)) { fp.pose = null; }
    if (fp.pose) { mv = 0; st = 0; p.n.energy = Math.min(100, p.n.energy + dt * (fp.pose === 'lie' ? 0.6 : 0.25)); }
    // 地图上点了个地方：自己走过去（按方向键就停）
    if (fp.auto && !mv && !st) {
      const au = fp.auto, t = au.pts[au.i];
      // 下台阶时平面坐标会先到。等脚真正站稳再调整视角，避免落地时清掉钓位或门的朝向。
      if (!t&&!fp.air) { fp.auto = null; if(au.lift)liftFace();else if(au.address)faceAddress(au.address);else if(au.cafe)coffeeArrive(au.cafe);else if(au.site)countryFace(au.site);else if(au.animal)faceAnimal(au.animal);else if(au.learn){
        fp.yaw=Math.atan2(PP.DEST.landmark(destId()).v-fp.q.v,PP.DEST.landmark(destId()).u-fp.q.u);fp.pitch=-.162;fp._cam=null;
        PP.ui.toast(destId()==='coffee'?'对准品鉴屋按 E，学习蕨叶拉花':'对准工坊按 E，看看当地的手艺',2.6);
      }else PP.ui.toast('到啦', 1); }
      else if(t) { const du = t.u - q.u, dv = t.v - q.v, d = Math.hypot(du, dv);
        if (d < (destId() ? .001 : .08)) au.i++; // 到达已检查的转角再转弯，不能提前半格抄近路擦进门框/桌边
        else {
          const gate=au.address?.gate&&au.i===au.pts.length-1&&d<1.75?au.address:null;
          const want=gate?Math.atan2(gate.v-q.v,gate.u-q.u):Math.atan2(dv,du);
          const dy=Math.atan2(Math.sin(want-fp.yaw),Math.cos(want-fp.yaw));
          fp.yaw+=U.clamp(dy,-6*dt,6*dt);
          const sp = RUN * 0.8 * fpSpd() * dt, k = Math.min(1, sp / d), u0 = q.u, v0 = q.v; fpMove(du * k, dv * k); fp.bob += dt * 10;
          // 自动跳：被矮东西（低于 3 格，比如花廊的木框、箱子）挡住走不动，就跳过去（像我的世界）
          if (!fp.air && Math.hypot(q.u - u0, q.v - v0) < Math.min(d,sp) * 0.3) { const nu = q.u + du / d * 0.45, nv = q.v + dv / d * 0.45, g2 = surf(nu, nv, q.z + 3.2); if (isFinite(g2.z) && g2.z > q.z + STEP && !blocked(nu, nv, g2.z) && wideTop(nu, nv, g2.z, du / d, dv / d)) fpJump(); }
          au.prog = (au.prog || 0) + Math.hypot(q.u - u0, q.v - v0); au.t = (au.t || 0) + dt; if (au.t > 1.2) { if (au.prog < 0.6) { /* 卡住了：先往左或右让开半步（擦着家具边的时候），再重新找路 */ { const tt = au.pts[au.i] || au.pts[au.pts.length - 1], ddu = tt.u - q.u, ddv = tt.v - q.v, dl = Math.hypot(ddu, ddv) || 1; for (const sd of [1, -1]) { const nu = q.u - ddv / dl * 0.6 * sd, nv = q.v + ddu / dl * 0.6 * sd, gg = surf(nu, nv, q.z + STEP); if (isFinite(gg.z) && Math.abs(gg.z - q.z) <= STEP && !blocked(nu, nv, gg.z)) { const ou = q.u, ov = q.v; fpMove(nu - ou, nv - ov); if (Math.hypot(q.u - ou, q.v - ov) > 0.01) break; } } } const last = au.pts[au.pts.length - 1], np = (au.retry || 0) < 3 && fpPlan(q, last.u, last.v, last.lv); if (np && np.length) fp.auto = { ...au, pts: np, i: 0, prog:0, t:0, retry: (au.retry || 0) + 1 }; else { fp.auto = null; PP.ui.toast('前面过不去了，换个地方试试', 1.6); } } else { au.t = 0; au.prog = 0; } } } }
    }
    if (mv || st) {
      const sp = (fp.swim ? (K.has('run') ? RUN : SPEED) : fp.glide ? 6.5 : fp.crouch ? SPEED * 0.4 : K.has('run') ? RUN : SPEED * 0.8) * fpSpd() * dt, c = Math.cos(fp.yaw), s2 = Math.sin(fp.yaw), n = Math.hypot(mv, st) || 1;
      // 往前 = (cos, sin)；往右 = (-sin, cos)
      const u0 = q.u, v0 = q.v, du = (c * mv - s2 * st) / n, dv = (s2 * mv + c * st) / n;
      fpMove(du * sp, dv * sp); if (!fp.air) fp.bob += dt * (K.has('run') ? 14 : 9);
      /* 自动跳（像我的世界）：被不高的东西（花盆边、长凳、箱子……不到 3 格）挡住、上面又站得下，就自己跳上去 */
      if (!fp.air && S().fpAutoJump !== false && Math.hypot(q.u - u0, q.v - v0) < sp * 0.3) { const nu = q.u + du * 0.45, nv = q.v + dv * 0.45, g2 = surf(nu, nv, q.z + 3.2); if (isFinite(g2.z) && g2.z > q.z + stepAt(q.u, q.v) && !blocked(nu, nv, g2.z) && headroom(nu, nv, g2.z) > bodyNow + 0.3 && wideTop(nu, nv, g2.z, du, dv)) fpJump(); }
    }
    // ---- 游泳 / 潜水：主岛水洞和传送目的地共用水陆转换 ----
    const LK = waterAt(q.u, q.v), groundHere = !fp.swim && LK && q.z >= LK.z - 0.55 ? surf(q.u, q.v, q.z + 0.15) : null;
    const wading = groundHere && Math.abs(q.z - groundHere.z) < 0.15 && !bodyHits(q.u, q.v, q.z, BODYH), inWater = !!(LK && q.z < LK.z - 0.25 && !wading);
    if (inWater && !fp.swim) { fp.glide = false; fp.swim = true; fp.air = false; fp.vz = Math.max(fp.vz || 0, -6); fp.crouchT = false; fp.crouch = false; fp.pose = null; bodyNow = SWH; PP.ui.toast('在游泳：空格上浮，C / Ctrl 下潜；按住 Shift 加速，游到浅岸就能上去', 3); }
    if (fp.bank&&!fp.swim)dropBank();
    if (fp.swim && !inWater) {
      const g = LK && shoreAt(q.u, q.v, LK);
      if (g && Math.abs(q.z - g.z) < 0.8) swimLand(q.u, q.v, g);
      else if (!LK) { fp.swim = false; fp.under = false; fp.atPond = false; bodyNow = BODYH; }
    }
    if (fp.swim && LK) {
      const floatZ = LK.z - SWE + 0.35, down = K.has('crouch') || K.has('sink'), up = K.has('up'), dir = (up ? 1 : 0) - (down ? 1 : 0);
      // 接近水面时带回浮力。潜得较深可悬停观察，松手时吸收一点动量，翻开海图不会漂离门洞。
      const speed=(dir>0?24:22)*fpSpd()*(K.has('run')?1.6:1);
      const assisted=LK.city?channelStroke(dt):bankStroke(dt);
      if(!fp.swim){fpSync();return;}
      const trim=assisted||!dir&&floatZ-q.z>2.16;
      const target=dir?dir*speed:trim?0:U.clamp((floatZ-q.z)*2,-3,3);
      const damping=trim?29:10,prev=fp.vz;
      fp.vz+=(target-fp.vz)*(1-Math.exp(-damping*dt));
      let nz=Math.min(floatZ,q.z+target*dt+(prev-fp.vz)/damping);
      const CY2 = LK.city, underPond = !CY2 || !CY2.POND || CY2.inPond(q.u, q.v, -0.4);
      if (!underPond) nz = Math.min(nz, (CY2.CEIL == null ? -1.25 : CY2.CEIL) - 0.15 - SWH);
      swimVertical(nz);
      if (q.z >= floatZ - 0.01 && fp.vz > 0) fp.vz = 0;
      // 石阶下沿会把游泳身体挡在水面下约 1.6 格，这里也必须允许抓住阶沿上岸。
      fp.atPond = !!(CY2 && CY2.POND && underPond && q.z + SWE > LK.z - 1.9);
      fp.pondHint=fp.atPond;
      q.lv = 1; fp.air = false; fp.under = q.z + SWE < LK.z; fp.bob += dt * 3;
      p.anim = 'walk'; fpSync(); return;
    }
    fp.under = false;
    if (!fp.air && fp.glide) { fp.glide = false; fp.glideT = performance.now(); } // 落地收起滑翔伞
    // 竖直方向：跳起来 / 掉下去 / 落地
    const stH = stepAt(q.u, q.v), g = surf(q.u, q.v, q.z + stH);
    if (fp.air) {
      if (fp.glide) { fp.vz = Math.max(-4.5, fp.vz - GRAV * dt * 0.4); if (fp.vz > 0) fp.vz *= 0.9; } else fp.vz = Math.max(-70, fp.vz - GRAV * dt); let nz = q.z + fp.vz * dt; /* 叶子滑翔伞：慢慢往下飘 */
      if (!fp.glide && !fp.glideTold && fp.vz < -8 && !S().glideKnown) { const gb = surf(q.u, q.v, q.z); if (!isFinite(gb.z) || q.z - gb.z > 8) { fp.glideTold = true; PP.ui.toast('在往下掉——按一下空格，打开叶子滑翔伞慢慢飘下去', 2.6); } }
      /* 往上跳时头顶碰到天花板 / 楼板就停住往下掉（以前会穿过天花板，落到楼上或屋顶上，镜头卡在楼板里看着像屋顶消失、乱闪） */
      if (fp.vz > 0) { const hr = headroom(q.u, q.v, q.z); if (hr < 99) { const lim = q.z + Math.max(0, hr - (bodyNow + 0.2)); if (nz > lim) { nz = lim; fp.vz = 0; } } }
      const zMax=Math.max(nz,q.z)+STEP;
      let g3b=surf(q.u,q.v,zMax);
      if(fp.vz<=0 && Number.isFinite(g3b.z) && blocked(q.u,q.v,Math.max(nz,g3b.z))){
        const target=avoidEdge(q,zMax,nz);
        if(target)g3b=target;
        else {fp.vz=0;fp.auto=null;fpRescue();fpSync();return;}
      }
      if (fp.vz <= 0 && isFinite(g3b.z) && nz <= g3b.z) { q.z = g3b.z; q.lv = g3b.lv; fp.air = false; const h = fp.fallZ - q.z; fp.vz = 0; if (h > 8) { fp.land = performance.now(); p.jolt && p.jolt(0, -3); } }
      else if (!isFinite(g3b.z) || nz < Z[0] - 30) { const s = fp.safe; if (s) { q.u = s.u; q.v = s.v; q.z = s.z; q.lv = s.lv; } fp.air = false; fp.vz = 0; PP.ui.toast('差点掉下去！回到刚才站的地方', 1.6); }
      else { q.z = nz; q.lv = lvAt(q.z); }
    } else if (isFinite(g.z)) { if (q.z - g.z > stH) { fp.air = true; fp.vz = 0; fp.fallZ = q.z; } else { q.z = g.z; q.lv = g.lv;
        // 卡在缝里（站着却被墙夹住）超过半秒：回到刚才站稳的地方
        const want = mv || st || fp.auto, movedNow = fp.lastP ? Math.hypot(q.u - fp.lastP[0], q.v - fp.lastP[1]) : 1; fp.lastP = [q.u, q.v];
        if (blocked(q.u, q.v, q.z) && want && movedNow < 0.01) { fp.stuckT = (fp.stuckT || 0) + dt; if (fp.stuckT > 1 && fp.safe) { Object.assign(q, fp.safe); fp.stuckT = 0; fp.auto = null; PP.ui.toast('卡住了，回到刚才站的地方', 1.4); } } // 想走却一动不动 1 秒才救
        else if (!blocked(q.u, q.v, q.z)) { fp.stuckT = 0; if (!g.ramp && q.z > Z[0] - 1 && onFloor(q) && (!fp.safeT || performance.now() - fp.safeT > 300)) { fp.safe = { u: q.u, v: q.v, z: q.z, lv: q.lv }; fp.safeT = performance.now(); } } } }
    if (!fp.air && !fp.swim && !blocked(q.u,q.v,q.z,BODYH)) fp.okUV=[q.u,q.v,q.z];
    /* 跑到屋顶、外沿上下不来：在地面以外待了一会儿、又不是在楼梯上，就提示按 R 回去 */
    if (!fp.air && !fp.pose && !onFloor(q) && !overFloor(q) && !area().ramps.some((r) => inRampF(r, q.u, q.v))) { fp.offT = (fp.offT || 0) + dt; if (fp.offT > 4 && !fp.offTold) { fp.offTold = true; PP.ui.toast('下不来了？按 R 回到刚才站的地面', 4); } } else { fp.offT = 0; fp.offTold = false; }
    p.anim = fp.air ? (fp.vz > 0 ? 'jump' : 'fall') : fp.pose ? fp.pose : (mv || st || fp.auto) ? (K.has('run') || fp.auto ? 'run' : 'walk') : 'idle';
    fpSync();
    if ((fp.saveT += dt) > 3) { fp.saveT = 0; fpRemember(); }
  }
  // ---- 镜头 ----
  function fpCam(){
    if(fp._camT===fp.last&&fp._cam)return fp._cam;
    fp._camT=fp.last;
    const cam=fp._cam=fpCam1(),a=fp.bankAim,q=fp.q;
    if(!a)return cam;
    // 刚到钓位时头部还在回弹，越肩相机又在角色的侧后方。按实际镜头位置
    // 对准地图约定的浮漂落点。自主移动或转头立刻交回，不改变手动选点的水域规则。
    if(fp.auto||fp.air||fp.swim||fp.pose||destId()!==a.id||fp.yaw!==a.yaw||fp.pitch!==a.pitch||
       Math.hypot(q.u-a.u,q.v-a.v)>.05){
      fp.bankAim=null;return cam;
    }
    const du=a.x-cam.eye[0],dv=a.y-cam.eye[1];
    cam.yaw=Math.atan2(dv,du);
    cam.pitch=Math.atan2((a.z-cam.eye[2])*1.155,Math.hypot(du,dv)*2.83);
    fp.pitch=a.pitch=cam.pitch;
    fp.yaw=a.yaw=cam.yaw;
    return cam;
  }
  function fpCam1() {
    const q = fp.q, walking = !fp.air && (fp.keys.has('f') || fp.keys.has('b') || fp.keys.has('l') || fp.keys.has('r') || fp.auto), b = Math.sin(fp.bob) * 0.16 * (fp._cba = (fp._cba || 0) + ((walking ? 1 : 0) - (fp._cba || 0)) * 0.12);
    const land = fp.land ? (() => { const k = (performance.now() - fp.land) / 420; return k >= 1 ? 0 : -0.9 * Math.sin(Math.min(1, k * 3) * Math.PI / 2) * (1 - k) * (1 - k); })() : 0; /* 落地：往下一沉再慢慢起来，不是一下弹回 */
    // 弯腰：头顶空间不够就把眼睛放低（慢慢低下去、慢慢直起来）
    const want = fp.swim ? SWE : fp.pose === 'sit' ? 4.4 : fp.pose === 'lie' ? 2.0 : fp.crouch ? 3.6 : EYE; /* 眼睛高度只看你是站着、蹲着还是坐着躺着，不再碰到低处就自己矮下去 */ fp.eyeH = fp.swim || fp.eyeH == null ? want : fp.eyeH + (want - fp.eyeH) * 0.25;
    fp.camZ = fp.swim || fp.camZ == null || Math.abs(fp.camZ - q.z) > 4 ? q.z : fp.camZ + (q.z - fp.camZ) * 0.3;
    const head = [q.u, q.v, fp.camZ + fp.eyeH + b + land];
    // 第三人称：镜头往后拉，碰到墙、天花板就停在墙前面
    const brewing=!!fp.work?.cafeJob||!!fp.cafeManual||!!fp.lift;
    fp.camD += ((brewing?0:fpDist()) - fp.camD) * (brewing?.55:.2); const D = fp.camD;
    if (D < 0.3) return { eye: head, yaw: fp.yaw, pitch: fp.pitch, fov: fpFov(), third: 0 };
    // 背后相机跟随实际主角的肩高。避免近镜钻入耳朵、长颈或背后的墙面。
    const cp=Math.cos(fp.pitch),du=-Math.cos(fp.yaw)*cp,dv=-Math.sin(fp.yaw)*cp,dz=-Math.sin(fp.pitch)*2.45;
    const ht=companions.height(fp.p),minBack=Math.max(1.92,companions.radius(fp.p)*1.9,ht*.46);
    const lv=q.lv,ceil=destId()?Infinity:ceilAt(q.u,q.v,lv);
    // 近镜按落脚点构图，拉远后才抬到肩线。高个伙伴留出蹄、尾和下方提示的位置。
    const near=U.clamp(3.61-.16*(ht-3),2.88,3.7),far=U.clamp(ht*.8+.93,3.2,5.6);
    const aim=Math.min(head[2],fp.camZ+near+(far-near)*U.clamp((D-6)/5,0,1)+b+land);
    const step=.18;
    let k=0;
    const lift=U.clamp(1.4-.09*(ht-3),.95,1.5);
    const zAt=n=>aim+dz*n+lift*(n/Math.max(D,1));
    // 活动门扇和门平面不进入静态体素。在后退和探肩两条射线上都检查。
    const gate=F.GATEI&&portalFrame(destId());
    const close=gate&&Math.hypot(gate.u-q.u,gate.v-q.v)<D+3;
    const local=close?portalLocal(q,gate):null;
    const open=close?(destId()?destOpen(performance.now()):homeOpen(performance.now())):0;
    const ang=open*1.55,c=Math.cos(ang),s=Math.sin(ang);
    const doorAt=(u,v,z)=>{
      if(!close||z<gate.z-.45||z>gate.z+10.21)return false;
      const x=Math.abs(-(u-gate.u)*gate.ny+(v-gate.v)*gate.nx);
      const y=(u-gate.u)*gate.nx+(v-gate.v)*gate.ny;
      if(x>1.64||y> .68||y< -1.65)return false;
      if(y>-.314)return true;
      const t=U.clamp((1.3-x)*c-y*s,0,1.3);
      return (x-1.3+c*t)**2+(y+t*s)**2<.093;
    };
    const valid=(u,v,z)=>{
      if(doorAt(u,v,z)||(!destId()&&!fp.lift&&F.LIFT?.hits(u,v,z,.42)))return false;
      if(z<surfTop(u,v,z)+.75||z>Math.min(ceil,destId()?Infinity:ceilAt(u,v,lv))-.54)return false;
      if(wallAt(u,v,z)||wallAt(u-dv*.15,v+du*.15,z)||wallAt(u+dv*.15,v-du*.15,z))return false;
      return true;
    };
    for(let n=step;n<D+step;n+=step){
      const next=Math.min(n,D),z=zAt(next);
      if(!valid(q.u+du*next,q.v+dv*next,z))break;
      k=next;
    }
    // 开门后在最后三步顺着行进方向过渡到眼睛位置，两侧共用相同的相机距离曲线。
    if(local&&open>.08&&Math.abs(local.side)<2.28&&Math.abs(local.depth)<3.52&&Math.abs(q.z-gate.z)<3){
      const t=liftEase(U.clamp((Math.abs(local.depth)-.29)/3.23,0,1));
      const keep=Math.max(t,liftEase(U.clamp((Math.abs(local.side)-1.12)/1.16,0,1)));
      const dist=Math.min(k,keep*D);
      if(dist<minBack){
        const y=liftEase(dist/minBack);
        return {eye:[q.u+du*dist,q.v+dv*dist,head[2]+(zAt(dist)-head[2])*y],
          yaw:fp.yaw,pitch:fp.pitch,fov:fpFov(),third:0};
      }
      k=dist;
    }
    if(k<minBack)return {eye:head,yaw:fp.yaw,pitch:fp.pitch,fov:fpFov(),third:0};
    // 高个主角的背会遮住互动点。镜头沿右肩缓慢探出，遇到细柱或门框就收回到中轴。
    const lateral=U.clamp((ht-2.65)*.32,.13,1.12)*U.clamp((k-2)/3,0,1);
    const rx=-Math.sin(fp.yaw),ry=Math.cos(fp.yaw);
    let side=Math.min(lateral,(fp.shoulder??lateral)+.07);
    for(let m=step;m<k+step&&side>.03;m+=step){
      const n=Math.min(k,m),u=q.u+du*n,v=q.v+dv*n,t=n/k,z=zAt(n);
      for(let x=.14;x<side*t+.14;x+=.14){
        const dx=Math.min(x,side*t);
        if(!valid(u+dx*rx,v+dx*ry,z)){side=Math.max(0,(dx-.16)/t);break;}
      }
    }
    fp.shoulder=side;
    return {eye:[q.u+du*k+rx*side,q.v+dv*k+ry*side,zAt(k)],yaw:fp.yaw,pitch:fp.pitch,fov:fpFov(),third:k};
  }
  const surfTop = (u, v, z) => { const g = surf(u, v, z); return isFinite(g.z) ? g.z : -1e9; };
  const vAny = (V, u, v, z) => { const i = Math.floor((u - V.u0) / VX), j = Math.floor((v - V.v0) / VX), k = Math.floor((z - V.z0) / VZ); return i >= 0 && j >= 0 && k >= 0 && i < V.nx && j < V.ny && k < V.nz && V.g[(k * V.ny + j) * V.nx + i] > 0; };
  const wallAt = (u, v, z) => { const V = voxels(); if (V) return vAny(V, u, v, z) || vAny(V, u, v, z + 0.4) || vAny(V, u, v, z - 0.4); /* 镜头：树叶也算（不钻进树冠） */ const by = solids(); for (let L = 0; L < by.length; L++) { const zb = Z[L]; if (z < zb || z > zb + 15) continue; for (const s of by[L]) if (s.wall && hitO(s.o, u, v, 0.25)) return true; } return false; };
  function ceilAt(u, v, lv) { const r = F.roomAt(u, v, lv); let c = r ? Z[lv] + F.roomH(r) : 1e9; for (let L = lv + 1; L < Z.length; L++) if (area().inF(L, u, v)) { c = Math.min(c, Z[L]); break; } return c; }
  function fpOpts(extra) { const k = fpK(), pix = fpQ() === 'pixel'; return Object.assign({}, viewOpts(), { msaa: !pix, w: Math.ceil(L.vw / k), h: Math.ceil(L.vh / k), trackView:extra?.pickAt?null:PP.TRACKS?.collect(fp.tracks,performance.now()), posterize: pix ? 26 : 0, cel: pix, fp: fpCam(), cut: null, clip: null, mirror: false, pets: [], rips: rips.filter((r) => performance.now() / 1000 - r[2] < 4).slice(-4) }, extra || {}); }
  // 准星 / 点到的地方是什么
  function lampMask(id=destId()) { return E().trailLights?.[id] || 0; }
  function trailTarget(pk) {
    const id=destId(), D=PP.DEST;
    if(!id || pk<D.PK.tree)return null;
    if(pk===D.PK.tea&&id==='snow')return {k:'trail',id,pk,at:[D.landmark(id).u+.8,D.landmark(id).v-2.06],label:'倒一杯热茶',cur:'use',isle:true};
    if(pk===D.PK.station&&id==='antarctic')return {k:'trail',id,pk,at:[D.landmark(id).u,D.landmark(id).v-2.6],label:'读取气象记录仪',cur:'use',isle:true};
    const lamp=pk>=D.PK.lamp, i=pk-(lamp?D.PK.lamp:D.PK.tree);
    const at=lamp?D.lamps(id)[i]:D.trees(id)[i];
    if(!at)return null;
    const label=lamp ? ((lampMask() & (1<<i))?'点亮路灯':'熄灭路灯') :
      at[2]==='cactus'?'仙人掌旁捡干枝':'树下捡柴';
    return {k:'trail',id,lamp,i,at,label,cur:'use',isle:true};
  }
  function useTrail(h) {
    if(h.id!==destId())return;
    const [u,v]=h.at, q=fp?.q || mainP()?.ip;
    if(!q || Math.hypot(q.u-u,q.v-v)>REACH || Math.abs(q.z-PP.DEST.surfZ(h.id,u,v))>8){
      PP.ui.toast('走近些再试',1.4);return;
    }
    const e=E();
    if(h.pk===PP.DEST.PK.station){
      const fx=wfx(),wind=Math.min(1,(fx.wind||0)+(fx.storm ? .5 : 0));
      const weather=fx.storm?'风暴':fx.snow?'降雪':fx.rain?'降雨':fx.cloud>.65?'多云':'晴朗';
      const trend=e.stationWind==null?'首次观测':Math.abs(wind-e.stationWind)<.05?'风势平稳':wind>e.stationWind?'风势增强':'风势减弱';
      e.stationWind=wind;
      PP.ui.toast('观测站 · '+weather+' · 风力指数 '+Math.round(wind*100)+'/100 · '+trend,3.5);
      PP.save.soon();return;
    }
    if(h.pk===PP.DEST.PK.tea){
      const p=fp?.p||mainP(), now=Date.now();
      if(!p?.n)return;
      if(now-(e.teaAt||0)<60000){PP.ui.toast('下一壶还在慢慢煮',1.6);return;}
      if(p.n.energy>=100){PP.ui.toast('现在精神很好，留着回程再喝吧',1.8);return;}
      const gain=Math.min(12,100-p.n.energy);
      p.n.energy+=gain;e.teaAt=now;
      PP.ui.toast('喝了一杯热茶，体力恢复 '+Math.round(gain*10)/10,2);
      PP.save.soon();return;
    }
    if(h.lamp){
      e.trailLights ||= {};
      e.trailLights[h.id]=lampMask()^(1<<h.i);
      PP.ui.toast(lampMask()&(1<<h.i)?'路灯已熄灭':'路灯已点亮',1.2);
    } else {
      PP.worldTime?.flush();
      const f=fort(), key=h.id+'.'+h.i, now=Date.now();
      e.branchTimes ||= {};
      if(now-(e.branchTimes[key] || 0)<1800000){PP.ui.toast('这里的干枝已经捡过了，稍后再来');return;}
      if(f.fuel>=100){PP.ui.toast('柴已经装满了');return;}
      const n=Math.min(4,100-f.fuel);
      f.fuel+=n;e.branchTimes[key]=now;
      PP.ui.toast('捡到干枝，柴火储备 '+Math.round(f.fuel)+'%');
    }
    PP.save.soon();
  }
  let fixtureGpu, fixtureKey;
  // 季节地形与可收取的物产分开。播种或摘一颗果子不会重建整座岛的树、碰撞和导航。
  let produceKey='', produceGPU=null;
  function produceScene(id) {
    const C=PP.COUNTRY, model=PP.COUNTRY3D;
    if(!id || !PP.DEST.B[id].country || !model?.products){
      if(produceGPU) g3.release(produceGPU);
      produceGPU=null;produceKey='';return null;
    }
    const work=id==='coffee'&&['ccollect','chull'].includes(fp?.work?.verb)?fp.work:null;
    const key=[id,season(),snowy(),C.key(id),work?.verb||''].join('|');
    if(key===produceKey)return produceGPU;
    const m=new g3.Mesh();
    model.products(m,id,(u,v)=>PP.DEST.surfZ(id,u,v),{state:C.state,field:PP.CIV?.field,work,season:season(),snow:snowy(),snowy:snowy()});
    if(m.p.length) produceGPU=g3.upload(m,produceGPU);
    else{if(produceGPU)g3.release(produceGPU);produceGPU=null;}
    produceKey=key;
    return produceGPU;
  }
  function castleScenes(base, dynamic) {
    const scenes=[base,dynamic], plants=produceScene(destId());
    if(plants)scenes.push(plants);
    if (destId() || PP.CITY_ONLY) return scenes;
    const fit=meshes.main?.cpu.fitting?.gpu;
    if(fit)scenes.push(fit);
    const slice=cutO(), room=slice && focus, state=E().fixtures || {};
    const key=JSON.stringify([slice?.lv,slice?.vu,slice?.vv,room,state]);
    if (fixtureKey!==key) {
      const mesh=F.fixtureMesh(slice,room,state);
      if (!mesh.p.length) return scenes;
      fixtureGpu=Object.assign(g3.upload(mesh,fixtureGpu),{noShadow:true});
      fixtureKey=key;
    }
    scenes.push(fixtureGpu);
    return scenes;
  }
  function fixtureHot(id) {
    const f=F.outdoorFixtures[id], status=E().fixtures?.[id];
    return {k:'fixture',id:f.id,cur:'use',label:f.name+'：'+(f.kind==='flowers'?'更换花色':status?'点亮':'熄灭')};
  }
  function useFixture(id) {
    const f=F.outdoorFixtures[id];
    if (!f) return;
    if (fp && (Math.hypot(fp.q.u-f.u,fp.q.v-f.v)>REACH || Math.abs(fp.q.z+EYE-f.z)>7)) {
      PP.ui.toast('走近'+f.name+'再试试',1.4);
      return;
    }
    const state=E().fixtures || (E().fixtures={});
    if (f.kind==='flowers') {
      state[id]=((state[id] || 0)+1)%3;
      PP.ui.toast(f.name+' · '+['缤纷花园','蔷薇晨曦','月下鸢尾'][state[id]],1.5);
    } else {
      state[id]=!state[id];
      glowKey='';
      PP.ui.toast(f.name+(state[id]?'已熄灭':'已点亮'),1.4);
    }
    PP.save.soon();
  }
  // 固定柜和 DIY 咖啡柜共用同一加工进度。站在柜前操作，换岛或离开时保留已完成的步骤。
  const coffeeProp=(id=PK.coffee)=>props().find(q=>q.do==='coffee'&&q.id===id);
  const cafeClose=(st,d=.38)=>{
    if(!fp||!st||destId()||fp.swim||fp.air||Math.abs(fp.q.z-st.z)>.66)return false;
    const [u,v]=PP.COFFEE3D.standing(st);
    return Math.hypot(fp.q.u-u,fp.q.v-v)<=d;
  };
  function coffeeShortcut(){
    if(fedit)return;
    if(fp?.swim){PP.ui.toast('先游到岸上，才能去咖啡角',1.7);return;}
    if(fp?.work?.cafeJob){
      const w=fp.work;
      if(w.verb==='sip')return;
      fp.work=null;PP.coffeeSound.stop();
      return coffeePanel(w.st);
    }
    if(!fp||destId())return depart(null,'coffeeHome');
    fp.cafeManual=null;
    const nearest=props().find(p=>p.do==='coffee'&&cafeClose(PP.COFFEE3D.station(p)));
    coffeeUse(nearest||coffeeProp());
  }
  function coffeeUse(pr){
    if(!pr||destId())return;
    if(!fp)fpStart();
    if(!fp||fp.fish||fp.wood||fp.swim||fp.air||fp.work&&performance.now()<fp.work.t0+fp.work.dur){
      PP.ui.toast('先停稳，腾出双手再做咖啡',1.5);return;
    }
    const st=PP.COFFEE3D.station(pr);
    if(!cafeClose(st,.55))return coffeeGo(pr.id);
    if(PP.COFFEE.record().brew?.manual&&PP.COFFEE.pending()&&fp.cafeManual===pr.id)return coffeeBegin(st);
    coffeePanel(st);
  }
  function coffeeGo(id=PK.coffee,open=true){
    if(!fp||destId()||fp.swim)return;
    const st=PP.COFFEE3D.station(coffeeProp(id));
    if(!st)return;
    fp.keys.clear();bigMap=null;fpMenu=false;fpBar();
    fp.pose=null;fp.auto=null;fp.crouchT=false;
    if(fp.p.action!=='fp'){fp.p.interrupt(true);fp.p.iw=null;fp.p.isleSpot=null;fp.p.run('fp',A.fpCtl);}
    fp.mapGoal={id:null,cafe:{id,open}};
  }
  function coffeeRoute(cafe){
    const st=PP.COFFEE3D.station(coffeeProp(cafe.id));
    if(!st||destId())return;
    // 优先正对柜台。自摆贴墙或被挡时不把玩家送进墙里。
    for(const [d,x] of [[2.55,0],[2.41,0],[2.62,-.21],[2.62,.21],[2.29,0]]){
      const [u,v]=PP.COFFEE3D.standing(st,d,x);
      if(!navFree(st.lv,u,v)||blocked(u,v,st.z+.06,BODYH))continue;
      const pts=fpPlan(fp.q,u,v,st.lv);
      if(!pts||!pts.length&&Math.hypot(fp.q.u-u,fp.q.v-v)>.23)continue;
      if(!pts.length)return coffeeArrive(cafe);
      fp.auto={pts,i:0,cafe};PP.ui.toast('去'+(cafe.id===PK.coffee?'餐厅茶水间':'咖啡柜')+' · 方向键可停下',1.65);return;
    }
    PP.ui.toast('柜前没有站稳的地方，试着挪开家具或清出通道',2.4);
  }
  function coffeeFace(st){
    const q=fp.q,d=Math.hypot(st.u-q.u,st.v-q.v);
    fp.yaw=Math.atan2(st.v-q.v,st.u-q.u);fp.pitch=Math.atan2(-2.35,2.45*d);
    fp._cam=null;fp._camT=null;fp.waitPick=null;fp.aim=null;fp.aimT=-Infinity;g3.cancelHover?.();
    fp.pose=null;fp.crouchT=false;
  }
  function coffeeArrive({id,open}){
    const st=PP.COFFEE3D.station(coffeeProp(id));
    if(!cafeClose(st,.51)){PP.ui.toast('请走到咖啡柜正面，再按 E',1.6);return;}
    coffeeFace(st);
    if(open)coffeePanel(st);
  }
  function coffeePanel(st){
    if(!cafeClose(st,.55)||!PP.COFFEE_UI)return;
    if(document.querySelector('.coffee-book'))return;
    ppCloseModes();
    const frame=fp,record=E(),C=PP.COFFEE,fresh=!C.record().introduced;
    if(fresh){C.record().introduced=1; PP.save.soon();}
    PP.COFFEE_UI.open({fresh,
      canUse:()=>fp===frame&&record===E()&&cafeClose(st,.55),
      go:(id,goal)=>depart(id,goal),
      begin:()=>coffeeBegin(st),sip:coffeeSip,carry:()=>{if(fp){const c=C.record().cup;fp.cup=c&&!c.stowed?c:null;fpBar();}}
    });
    popCheck();
    function ppCloseModes(){
      bigMap=null;fpMenu=false;fp.keys.clear();fp.auto=null;fp.mapGoal=null;fp.cafeManual=null;
      coffeeFace(st);fpBar();
    }
  }
  function coffeeBegin(st){
    const C=PP.COFFEE,job=C.pending();
    if(!job||!cafeClose(st,.55)||fp.work?.cafeJob)return;
    coffeeFace(st);fp.keys.clear();fp.cafeManual=null;fp.auto=null;
    fp.work={k:'coffee',cafeJob:job,st,record:E(),verb:job.verb,ms:job.ms,dur:job.ms,
      label:job.label,coffee:{...job.q,station:st,step:job.at},tool:'use',t0:performance.now()};
    PP.audio?.coffee?.(job.verb,job.ms,job.q.ice);
  }
  function coffeeSip(){
    if(!fp||fp.swim||fp.air||fp.fish||fp.glide||fp.wood||fp.work&&performance.now()<fp.work.t0+fp.work.dur)return;
    const C=PP.COFFEE,c=C.record().cup;
    if(!c||c.stowed){PP.ui.toast(c?'杯子放在咖啡角，按 K 去取':'按 K 去咖啡角做一杯',1.65);return;}
    fp.auto=null;fp.mapGoal=null;fp.cup=null;
    document.querySelector('#ui .toast')?.remove();
    const [label,dur]=C.steps.sip;
    fp.work={k:'coffee',verb:'sip',cafeJob:{id:c.id,sips:c.sips},record:E(),coffee:{...c},tool:'use',label,dur,t0:performance.now()};
    PP.audio?.coffee?.('sip',dur);
  }
  function coffeeStep(){
    const w=fp.work,C=PP.COFFEE;
    if(w.record!==E()||fp.air||fp.swim||fp.glide||w.st&&!cafeClose(w.st,.64)){
      fp.work=null;fp.cafeManual=null;PP.coffeeSound.stop();
      if(w.st)PP.ui.toast('咖啡进度已保留 · 回柜台继续',1.75);
      return;
    }
    if(performance.now()-w.t0<w.dur)return;
    fp.work=null;
    if(w.verb==='sip'){
      if(!C.sip(w.cafeJob.id,w.cafeJob.sips))return;
      const c=C.record().cup;
      PP.ui.toast(c?C.flavour(c):'喝完啦 · 这杯记进了风味簿',2.35);
      return;
    }
    if(!C.finish(w.cafeJob)){PP.ui.toast('原料数量变了，请在柜台补齐后继续',1.8);return;}
    const state=C.record(),next=C.pending();
    if(!next){
      fp.cafeManual=null;
      if(state.cup)PP.ui.toast(C.drinks[state.cup.drink].name+'做好了 · 按 J 喝一口',2.1);
      else PP.ui.toast('烘好 5 份'+C.degree[w.coffee.roast]+'咖啡豆',2);
    }else if(state.brew.manual){
      fp.cafeManual=w.st.id;
      PP.ui.toast('E '+next.label+' · K 查看配方',1.8);
    }else coffeeBegin(w.st);
  }

  function soilPicker(h,x,y){
    if(!PP.hud)return;
    const el=document.createElement('div');
    el.className='seedpick soilpick';
    const state=PP.COUNTRY.state(h.site);
    const emblem=verb=>'<svg viewBox="0 0 64 58" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+
      '<ellipse cx="32" cy="51" rx="25" ry="4" fill="#78451828"/>'+
      (verb==='worm'?'<path d="M8 48Q13 32 26 36T55 47Z" fill="#ac714a"/><path d="M6 46Q26 52 58 43" stroke="#79462b" stroke-width="4"/><path d="M22 43C15 26 26 19 34 24S56 28 48 13" stroke="#a55131" stroke-width="9"/><path d="M22 43C15 26 26 19 34 24S56 28 48 13" stroke="#e8a181" stroke-width="6"/><path d="M21 32L24 33M30 22L29 26M38 24L37 28M47 22L50 23" stroke="#ae553b" stroke-width="2"/>':
        '<path d="M10 34Q17 20 26 26Q43 14 55 34" fill="#78462a"/><path d="M7 32H57L54 49H10Z" fill="#d39554" stroke="#764728" stroke-width="2.5"/><path d="M11 41H53M20 33V48M45 33V48" stroke="#965733" stroke-width="2"/>'+
        (verb==='mixGrounds'?'<g transform="rotate(30 32 15)"><path d="M41 11Q57 8 48 17H41" stroke="#225846" stroke-width="3"/><path d="M20 7H44Q45 23 32 23T20 7Z" fill="#ffefc2" stroke="#285949" stroke-width="2"/><ellipse cx="32" cy="7" rx="11" ry="3.4" fill="#68361c"/></g><path d="M20 22L16 19M17 27L20 29" stroke="#a1673f" stroke-width="3"/>':
        '<path d="M32 29Q32 17 39 10" stroke="#38583e" stroke-width="3"/><path d="M33 22Q14 23 14 8Q32 7 33 22M33 18Q33 4 50 4Q49 19 33 18" fill="#5e9951"/><path d="M24 13L31 20M36 15L43 9" stroke="#d6e88a" stroke-width="2"/>'))+'</svg>';
    el.innerHTML=`<div class="sp-head"><b>菜园 · 堆肥箱</b><span class="muted">咖啡渣 ${PP.COFFEE.amount('coffeeGrounds')} 份</span></div>`+
      '<div class="sp-list">'+state.options.map(o=>`<button class="sp" data-soil="${o.verb}" ${o.lack?'disabled':''}>
        ${emblem(o.verb)}<b>${o.text}</b><small>${esc(o.note)}</small><em>${esc(o.lack||'开始 · '+o.ms/1000+' 秒')}</em></button>`).join('')+'</div>';
    el.addEventListener('click',ev=>{
      const b=ev.target.closest('button[data-soil]');
      if(!b||b.disabled)return;
      PP.hud.close();countryUse(h,x,y,null,b.dataset.soil);
    });
    PP.hud.pop(el,{x:x??L.vx0+L.vw/2,y:y??L.vy0+L.vh/2}); popCheck();
  }
  function countryUse(h,x,y,seed,choice) {
    if(!h || h.id!==destId())return;
    if(!fp){fpStart(); if(fp)countryGo(h.site);return;}
    if(fp.work && performance.now()<fp.work.t0+fp.work.dur)return;
    const error=fpRange(h);
    if(error){PP.ui.toast(error,1.5);return;}
    const job=PP.COUNTRY.action(h.site,choice);
    if(job.verb==='soil')return soilPicker(h,x,y);
    if(job.verb==='wait'){PP.ui.toast(job.text,2);return;}
    if(seed && job.verb!=='sow')return;
    if(job.verb==='sow'&&!seed)return seedPicker(h.site.i,x??L.vx0+L.vw/2,y??L.vy0+L.vh/2);
    fp.auto=null;fp.mapGoal=null;fp.pose=null;fp.aim=null;
    if(job.verb==='chull')PP.audio?.coffee?.(job.verb,job.ms);
    fp.work={k:'country',site:h.site,seed,verb:job.verb,label:job.text.split(' · ')[0],t0:performance.now(),dur:job.ms,
      tool:job.tool,id:h.id,pk:h.pk,origin:[fp.q.u,fp.q.v],record:E()};
  }
  function countryStep(){
    const w=fp.work;
    if(w.id!==destId() || w.record!==E() || fpRange(w) || Math.hypot(fp.q.u-w.origin[0],fp.q.v-w.origin[1])>1.05){
      fp.work=null;PP.coffeeSound.stop();PP.ui.toast('离开了'+w.site.nm+'，已停下',1.4);return;
    }
    if(performance.now()<w.t0+w.dur)return;
    fp.work=null;
    if(PP.COUNTRY.perform(w.id,w.site,w.verb,w.seed)){
      fp.aim=null;fp.aimT=-Infinity;fp.waitPick=null;g3.cancelHover?.();
      fp.p.think?.('heart',1);
      PP.DEST.tend?.(w.id,w.verb);
    }
  }
  function countryFace(site){
    const q=fp.q, dx=site.u-q.u+(site.kind==='pump'?-.85:0),dy=site.v-q.v;
    const target=({coffeeTree:3.7,coffeeBed:2.2,coffeeMill:2.4,wheat:1.65,mill:2.6,pump:3.14,compost:1.77,plot:1.25,fruit:8.7,hive:2.4,nest:1.8,fleece:1.65,trough:1.3})[site.kind];
    const eye=q.z+EYE, z=PP.DEST.surfZ(destId(),site.u,site.v)+target;
    fp.yaw=Math.atan2(dy,dx);fp.pitch=Math.atan2(z-eye,Math.max(1,Math.hypot(dx,dy)*2.45));
    fp._camT=null;fp.aimT=-Infinity;
    PP.ui.toast(site.nm+' · 对准后按 E '+PP.COUNTRY.action(site).text,2.2);
  }
  // 在实物边上挑可达、能看到手边物件的落脚点，避免把人带进树干或送上桌面。
  function countryRoute(site){
    const {u,v,kind}=site, q=fp.q;
    const dist=({coffeeTree:2.7,coffeeBed:2.5,coffeeMill:2.5,mill:2.15,wheat:3.55,pump:2.74,compost:2.42,plot:1.86,fruit:4.15,hive:2.57,nest:2.53,trough:2.88,fleece:2.75})[kind];
    const p=kind==='mill'?0:kind==='trough'?-.2:kind==='fleece'?-.2:kind==='nest'?Math.PI*.61:Math.PI/2;
    const candidates=[];
    for(let i=0;i<16;i++){
      // 站在两畦间的过道，留出前后净空，避免踩到邻畦高秆作物或正对花架立柱。
      if(kind==='plot' && i!==0 && i!==8)continue;
      const a=p+i*Math.PI/8, x=u+dist*Math.cos(a)-(kind==='pump'?.67:0), y=v+dist*Math.sin(a);
      if(kind==='plot'&&y>28.2 && Math.abs(x-14.59)<1.36)continue;
      if(!navFree(1,x,y) || blocked(x,y,PP.DEST.surfZ(destId(),x,y)+.08,BODYH))continue;
      const d=Math.hypot(q.u-x,q.v-y),w=Math.min(i,16-i);
      candidates.push({x,y,score:d+w*.67+(['mill','pump','compost','coffeeTree','coffeeBed','coffeeMill'].includes(kind)?w*4:0)});
    }
    for(const c of candidates.sort((a,b)=>a.score-b.score)){
      const path=fpPlan(q,c.x,c.y,1);
      if(path && (path.length || Math.hypot(q.u-c.x,q.v-c.y)<.3))return path;
    }
    return null;
  }
  function countryGo(site) {
    if(!site||!fp || !PP.COUNTRY.sites(destId()).includes(site))return;
    fp.auto=null;fp.mapGoal={u:site.u,v:site.v,lv:1,id:destId(),site};
    if(bigMap){bigMap=null;fpBar();}
  }
  // 对准目的地动物时读取当前个体。移动中的目标按键落下时重新确认位置。
  // 图鉴导航只走到观察距离，动物的脚点、移动和警觉反应不受导航控制。
  function faceAnimal(pk){
    const aim=animalTarget(pk);
    if(!aim)return;
    const q=fp.q,{u,v,height}=aim.a,d=Math.hypot(u-q.u,v-q.v);
    fp.yaw=Math.atan2(v-q.v,u-q.u);
    fp.pitch=Math.atan2(PP.DEST.surfZ(aim.id,u,v)+(height||3)*.44-q.z-EYE,Math.max(1,d*2.45));
    fp._camT=null;fp.aimT=-Infinity;fp.aim=null;
    if(guided()&&aim.id==='forest'&&aim.a.species==='deer'){fp.walkDeer=aim.pk;return;}
    PP.ui.toast(aim.name+' · '+(d<=8?'对准后按 E '+(aim.id==='pasture'?'打招呼':'观察'):'它走远了，可在地图上查看位置'),1.6);
  }
  function watchWalk(pk){
    const aim=animalTarget(pk);if(!aim||!fp||!destId())return;
    const V=voxels(), D=PP.DEST,q=fp.q,{u,v,height}=aim.a,z=D.surfZ(aim.id,u,v)+(height||3)*.44;
    const places=[],dir=Math.atan2(q.v-v,q.u-u);
    // 在不惊动动物的范围外找视线无遮挡的站位。水、围栏和墙不能用作落点。
    for(const r of [4.67,5.75,3.92])for(let j=0;j<16;j++){
      const a=dir+j*Math.PI/8,x=u+r*Math.cos(a),y=v+r*Math.sin(a);
      if(!D.inside(x,y,.66,aim.id)||!navFree(1,x,y))continue;
      const floor=D.surfZ(aim.id,x,y);
      if(floor<(D.B[aim.id].wl??-Infinity)+.04 || blocked(x,y,floor+.08,BODYH))continue;
      let clear=true;
      for(let i=1;i<12;i++){
        const f=i/12;
        if(V&&vAny(V,x+(u-x)*f,y+(v-y)*f,(floor+EYE)*(1-f)+z*f)){clear=false;break;}
      }
      if(clear)places.push({x,y,score:Math.hypot(q.u-x,q.v-y)+2*Math.abs(r-4.67)+Math.min(j,16-j)*.28});
    }
    places.sort((a,b)=>a.score-b.score);
    for(const c of places){
      const pts=fpPlan(q,c.x,c.y,1);
      if(!pts)continue;
      if(pts.length)fp.auto={pts,i:0,animal:pk};
      else faceAnimal(pk);
      return;
    }
    PP.ui.toast('这里看不清'+aim.name+'，沿小路绕到前面看看',1.8);
  }
  function animalTarget(pk) {
    const id=destId(),a=PP.DEST.wildPositions(id).find(p=>p.pk===pk);
    if(!a)return null;
    const name=PP.SPECIES[a.species]?.name || '小动物';
    return {k:'resident',id,pk,name,a,label:name+' · '+(id==='pasture'?'打个招呼':'停下观察'),cur:'use',isle:true};
  }
  function observe(h){
    if(!destId()||destId()!==h.id)return;
    const a=animalTarget(h.pk);
    if(!a||fp&&fpRange(a))return;
    const info=PP.DEST.observe(a.id,a.pk,fp?.q);
    const first=!!info&&!PP.journal?.memories(fp?.p).some(e=>e.kind==='observe'&&e.place===a.id&&e.pk===a.pk);
    const saved=info&&PP.journal?.note('observe',{place:a.id,id:a.a.species,pk:a.pk,pet:fp?.p});
    if(saved&&guided()&&a.id==='forest'&&a.a.species==='deer')return;
    const hint=a.id==='pasture'?({cow:'在谷仓西侧的食槽添草，就能让它过来吃。',sheep:'木台上有梳子，可以收集羊毛。',chick:'早晨六点后看看鸡窝里的蛋。'})[a.a.species]:'';
    PP.ui.toast(a.name+' · '+(info || '它正在散步。')+(hint||'')+(first&&saved?'  已记在足迹里。':''),first&&saved?3.15:2.7);
  }
  function countryTarget(pk) {
    const id=destId(), site=PP.COUNTRY.byPk(id,pk);
    if(!site)return null;
    const job=PP.COUNTRY.action(site);
    return {k:'country',id,site,pk,cur:job.tool||'use',label:site.nm+' · '+job.text,isle:true};
  }
  // 城市柜台、码头与路人使用同一套测绘点。交互前重查位置，避免隔墙购物。
  function tackleUse(h){
    const s=PP.BROOK?.box;
    if(!s||destId()!=='brook'||h.pk!==s.pk)return;
    if(!fp){fpStart();walkAddress(s);return;}
    const error=fpRange(h);
    if(error)return PP.ui.toast(error,1.6);
    if(fp.fish||fp.wood||fp.work&&performance.now()<fp.work.t0+fp.work.dur)return PP.ui.toast('先腾出双手吧',1.5);
    fp.keys.clear();fp.auto=null;fp.mapGoal=null;
    PP.ANGLING.cabinet(walkAddress,()=>!!fp&&destId()==='brook'&&!fpRange(h));popCheck();
  }
  function harborTick(dt){
    const m=E()?.metro,b=m?.v===1&&Array.isArray(m.road)&&PP.METRO?.activeBoat(m);
    const now=performance.now(),time=Date.now();
    PP.HARBOR3D?.advance(fp.q,b,time);
    if(!fp.cityCheck||now>=fp.cityCheck||b&&time>=b.until){
      const next=PP.METRO?.tick();fp.cityCheck=now+15000;
      if(b&&next?.lastBoat?.at===b.until&&!PP.hud?.isOpen()&&!bigMap&&!fpMenu){
        const g=PP.METRO.goods[b.id],shop=PP.METRO.site(g.shop);
        PP.ui.toast(shop.name+' 已收到 '+g.name+' × '+b.n,2.15);
      }
    }
    fp.echoDelay=(fp.echoDelay||0)-dt;
    if(fp.echoDelay<=0){
      fp.echoDelay=.092;
      if(!fpMenu&&!bigMap&&!uiOpen())PP.HARBOR?.approach();
    }
  }
  function harborTarget(pk){
    if(pk===7422)return {k:'harbor',id:'metro',pk,cur:'use',label:PP.HARBOR3D?.detail()||'补给艇',isle:true};
    const s=PP.METRO3D.find(pk);
    if(!s)return null;
    const label=PP.HARBOR?.label(pk)||PP.METRO?.label(pk)||s.nm;
    return {k:'harbor',id:'metro',pk,cur:'use',label,isle:true};
  }
  function harborUse(h){
    if(destId()!=='metro')return;
    const s=PP.METRO3D.find(h.pk===7422?7420:h.pk);
    if(!s)return;
    if(!fp){fpStart();if(fp)walkAddress(s);return;}
    if(h.pk===7422){
      PP.ui.toast(PP.HARBOR3D.detail(),2.5);
      if(!fp.swim&&Array.isArray(E()?.metro?.road)&&!PP.METRO.activeBoat(E().metro))walkAddress(s);
      return;
    }
    const error=fpRange(h);
    if(error)return PP.ui.toast(error,1.6);
    fp.keys.clear();fp.auto=null;fp.mapGoal=null;
    const go=pk=>{
      if(fp&&destId()==='metro'&&pk>=7400&&pk<=7405)walkAddress(PP.METRO3D.find(pk));
    };
    if(h.pk===7420||h.pk===7421)PP.HARBOR.open(h.pk,go);
    else PP.METRO?.open(s.pk,go);
    popCheck();
  }
  // 地图和手记都只领到门前，最后两步交给玩家。站位、朝向和判定沿用同一个门平面。
  function gateAddress(){
    const id=destId(),p=portalFrame(id),stand=[p.u-2.62*p.nx,p.v-2.62*p.ny];
    return {gate:true,id,u:p.u,v:p.v,stand,name:id?'回程传送门':'星环亭'};
  }
  function gatePassage(id){
    return id?'穿过门洞回家':'穿过门洞去'+PP.DEST.N(gSel());
  }
  function faceGate(s){
    if(s.id!==destId())return;
    const q=fp.q,local=portalLocal(q,portalFrame(s.id));
    if(Math.abs(local.side)>.49||local.depth< -3.42||local.depth>-.36||fp.air||fp.swim){
      return PP.ui.toast('门前有遮挡，请沿路走到门槛前。',1.8);
    }
    fp.yaw=Math.atan2(s.v-q.v,s.u-q.u);
    fp.pitch=-.157;
    fp._cam=fp._camT=fp.aim=fp.aimAt=fp.waitPick=null;fp.aimT=-Infinity;
    g3.cancelHover?.();
    const open=s.id?gs.dOpening:gs.opening;
    const verb=open?'向前走':s.id||S().gateSel?'按 E 推门，再向前走':'按 E 选择去处';
    if(!guided())PP.ui.toast(s.name+' · '+verb,2.3);
  }
  function walkAddress(s){
    if(!fp||!s||fp.swim)return;
    fp.bankAim=null;
    const point=s.stand||[s.u,s.v];
    fp.auto=null;fp.mapGoal={id:destId(),u:point[0],v:point[1],lv:s.lv??1,address:s};
    fp.mx=fp.my=null;
    bigMap=null;fpBar();
  }
  function faceAddress(s){
    if(s.gate)return faceGate(s);
    const q=fp.q,site=s.pk?PP.METRO3D.find(s.pk)||s:s;
    if(site.bank&&Math.hypot(site.u-q.u,site.v-q.v)>.86)return PP.ui.toast('到岸的路被挡住了，试试另一处钓位',2);
    fp.yaw=site.yaw??Math.atan2(site.v-q.v,site.u-q.u);
    const d=Math.hypot(site.u-q.u,site.v-q.v);
    fp.pitch=site.pitch??(site.pk?Math.atan2((site.z??q.z)+4.48-q.z-EYE,Math.max(1,d*2.45)):-.47);
    if(site.exhibit){
      if(Math.abs(q.z-Z[site.lv])>2||d>4.3)return PP.ui.toast('前面的路被挡住了，可以在布置里留出空间',2);
      fp.pitch=Math.atan2((Z[site.lv]+site.height-q.z-(fp.crouch?3.6:EYE))*1.155,d*2.83);
    }
    if(site.aim){
      const [x,y]=site.aim,z=destId()?PP.DEST.B[destId()].wl:F.LAKE.z;
      fp.yaw=Math.atan2(y-q.v,x-q.u);
      fp.pitch=-Math.atan2((q.z+(fp.crouch?3.6:EYE)-z)*1.155,Math.hypot(x-q.u,y-q.v)*2.83);
      fp.bankAim={id:destId(),u:q.u,v:q.v,x,y,z,yaw:fp.yaw,pitch:fp.pitch};
    }
    fp._cam=null;fp._camT=null;fp.aimT=-Infinity;
    PP.ui.toast((site.nm||site.name)+(' · '+(site.hint||(site===PP.BROOK?.box?'按 E 打开鱼饵箱':site.pk?'对准柜台或居民按 E':'对准水面按 L 抛竿'))),2);
  }
  function parkSeat(h){
    const g=F.GATEI,seat=g.seats[h.i],q=fp.q;
    // 椅背在斜向的四分之一格上偶尔会覆盖座垫后沿。检查座垫本身和入座沿途的完整身高。
    const nx=seat.at[0]-seat.front[0],ny=seat.at[1]-seat.front[1];
    let u,v,top;
    search:for(const back of [.135,.075,.19,0])for(const side of [0,.162,-.162,.306,-.306]){
      const x=seat.at[0]-nx*back-ny*side,y=seat.at[1]-ny*back+nx*side;
      const ground=surf(x,y,g.z+1.54);
      if(!Number.isFinite(ground.z)||Math.abs(ground.z-(g.z+1.284))>.24)continue;
      let clear=true;
      for(let j=1;j<=8;j++)if(bodyHits(q.u+(x-q.u)*j/8,q.v+(y-q.v)*j/8,ground.z,7.8)){clear=false;break;}
      if(clear){u=x;v=y;top=ground;break search;}
    }
    if(!top){PP.ui.toast('从长椅正面坐下',1.4);return;}
    Object.assign(q,{u,v,z:top.z,lv:1});
    fp.keys.clear();fp.auto=fp.mapGoal=null;fp.crouchT=fp.crouch=false;fp.vz=0;
    fp.pose='sit';fp.p.anim='sit';fp._cam=null;fp.pitch=-.036;
    // 坐稳后望向吊桥与远云，别让最近的柱身占满整个取景框。
    const aim=g.front.map((x,i)=>x+(x-g.c[i])*.85);
    fp.yaw=Math.atan2(aim[1]-v,aim[0]-u);fpSync();
    PP.ui.toast('坐在树下慢慢恢复体力，走一步起身',2);
  }
  function hotFromId(id) {
    if(!destId()&&(id===PK.rest||id===PK.rest+1))return {k:'rest',i:id-PK.rest,label:'星环亭 · 在树下歇一会儿',cur:'use'};
    if(destId()==='brook'&&id===PP.BROOK.box.pk)return {k:'tackle',id:'brook',pk:id,label:'听瀑亭 · 买鱼饵或挑钓位',cur:'use',isle:true};
    if(destId()==='metro' && id>=7400 && id<7450)return harborTarget(id);
    if(destId() && id>=7200 && id<7210)return animalTarget(id);
    if(destId() && id>=7100 && id<7190) return countryTarget(id);
    if(destId() && id>=PP.DEST.PK.tree)return trailTarget(id);
    if (id == null || id < 0) return null;
    if(!destId()&&id===PP.CITY?.ARCHIVE?.pk)return {k:'archive',label:E().chartRead?'翻阅旧水道图':'拓印旧水道图'};
    if (F.RELICS && id >= PK.relic && id < PK.relic + F.RELICS.length) { const r = F.RELICS[id - PK.relic]; return (E().relics || {})[r.id] ? null : { k: 'relic', r, label: `古城遗物：${r.nm}（游过去点一下捡起来）` }; }
    if (destId()) { if (id === PP.DEST.PK.gate) return { k: 'dgate', label: fp&&gs.dOpening?gatePassage(destId()):'推门回浮岛', cur: 'use' }; if (id === PP.DEST.PK.lmk) { const lesson=localLesson(destId()),K=PP.CIV?.KNOW[lesson]; return { k: 'lmk', label: K ? (PP.CIV.has(lesson) ? `${PP.DEST.N(destId())}的人：「${K.name}」你已经会了` : `走近看看当地人怎么做：能学会「${K.name}」`) : '当地人的地方', cur: 'use' }; } return null; }
    if (F.outdoorFixtures[id]) return fixtureHot(id);
    if (FIXK[id]) { const h0 = Object.assign({}, FIXK[id]); if (h0.k === 'gate') h0.label = fp&&gs.opening?gatePassage(null):S().gateSel ? `推门去${PP.DEST.N(gSel())} · G 换去向` : '传送门 · 选择旅行目的地'; if (h0.k === 'globe') h0.label = '传送门 · 田园、风景、奇境、城市'; return h0; }
    if (id >= F.SW_PK && id < F.SW_PK + F.ROOMS.length) { const i = id - F.SW_PK, r = F.ROOMS[i]; return { k: 'switch', i, label: (lightOn(i) ? '电灯开关：关灯' : '电灯开关：开灯') + '（' + r.nm + '）' }; }

    if (id >= PK.deco && id < PK.deco + 6) { const i = id - PK.deco, d = (E().isleDeco || [])[i]; if (['bench', 'swing', 'hay'].includes(d)) return { k: 'deco', i, id: d, label: { bench: '长椅：坐一会儿', swing: '秋千：荡一荡', hay: '干草垛：趴一会儿' }[d] }; return null; }
    const pr = props().find((q) => q.id === id); return pr ? { k: 'prop', pr, label: propLabel(pr) } : null;
  }
  function fpPick(x, y, hover=false) { try { const k = fpK(); return glOK ? g3.draw(lastScenes, fpOpts({ pickAt: [x / k, y / k], hover })) : -1; } catch (e) { return -1; } }
  // 悬停与按下按键共用实际站位、楼层和游泳限制，杜绝隔空拿取、楼下开楼上灯。
  function fpRange(h) {
    if (!h) return '';
    const q = fp.q, D = PP.DEST;
    const far = (u,v,d=REACH) => Math.hypot(q.u-u,q.v-v)>d;
    const onFloor = lv => !Number.isFinite(Z[lv]) || Math.abs(q.z-Z[lv])<8;
    const tooFar = '够不着，走到跟前再用';
    const by = (at,lv) => at && (far(at[0],at[1]) || !onFloor(lv)) ? tooFar : '';
    switch(h.k) {
      case 'prop': return by(h.pr.at,h.pr.at[2]);
      case 'mail': return by(F.mailStand(),1);

      case 'tap': return by(F.tapStand(),1);
      case 'balloon': return far(F.BALLOON.u,F.BALLOON.v,REACH+1) || !onFloor(1) ? tooFar : '';
      case 'deco': return by(SLOTS[h.i],1);

      case 'archive':{
        const [x,y,z]=PP.CITY.ARCHIVE.look;
        return !fp.swim||far(x,y,3.7)||Math.abs(q.z+.75-z)>2.47?'游近档案室的挂图再看':'';
      }
      case 'relic': return far(h.r.u,h.r.v,REACH+2.5)||Math.abs(h.r.z-q.z)>9 ? '游近一点再捡' : '';
      case 'gate':
      case 'dgate': {
        const p=portalFrame(destId());
        return far(p.u,p.v,REACH+1)||Math.abs(q.z-p.z)>8||portalLocal(q,p).depth>.2 ? '走到门前再推开' : '';
      }
      case 'rest':{
        const seat=F.GATEI.seats[h.i];
        return fp.air||fp.swim||Math.abs(q.z-F.GATEI.z)>2.27||far(...seat.front,1.15)?'从树下长椅正面坐下':'';
      }
      case 'globe':
      case 'lever': return far(...F.GATEI[h.k],REACH+1)||Math.abs(q.z-F.GATEI.z)>8 ? (h.k==='lever'?'走到红柄拉杆旁再用':'走到地球转盘旁再用') : '';
      case 'lmk': return far(D.landmark(destId()).u,D.landmark(destId()).v,8.5) ? '走到当地工坊附近再了解' : '';
      case 'resident':{
        const a=h.id===destId() && D.wildPositions(h.id).find(p=>p.pk===h.pk);
        return !a||far(a.u,a.v,8)||Math.abs(q.z-D.surfZ(h.id,a.u,a.v))>10?'靠近些，别惊动它':'';
      }
      case 'tackle': {
        const s=destId()==='brook'&&PP.BROOK?.box;
        return !s||s.pk!==h.pk||fp.air||fp.swim||far(s.u,s.v,3.76)||Math.abs(q.z-s.z)>3.4?'走进听瀑亭再打开鱼饵箱':'';
      }
      case 'harbor': {
        if(h.pk===7422)return destId()==='metro'?'':'回到澄湾市查看补给艇';
        const s=destId()==='metro'&&PP.METRO3D.find(h.pk);
        if(!s||fp.air||fp.swim||far(s.u,s.v,3.95)||Math.abs(q.z-(s.z??PP.METRO3D.walkZ(s.u,s.v)))>3.5)return h.pk===7420?'登上潮光号，走到船头驾驶台':h.pk===7421?'走到潮音贝雕跟前':'靠近一些再交谈';
        if(s.room&&PP.METRO3D.room(q.u,q.v)!==s.room)return '请从门口进店';
        return '';
      }
      case 'country': {
        const s=h.site;
        if(h.id!==destId() || s!==PP.COUNTRY.byPk(h.id,h.pk) || far(s.u,s.v,s.kind==='fruit'?4.56:Math.max(3.15,s.r+2.25)) ||
           Math.abs(q.z-D.surfZ(h.id,s.u,s.v))>4 || fp.air || fp.swim) return '走到'+s.nm+'旁再试';
        return '';
      }
      case 'trail': {
        const [u,v]=h.at;
        return h.id!==destId()||far(u,v)||Math.abs(q.z-D.surfZ(h.id,u,v))>8 ? '走近些再试' : '';
      }
      case 'fixture': {
        const f=F.outdoorFixtures[h.id];
        return !f||far(f.u,f.v)||Math.abs(q.z+EYE-f.z)>7 ? tooFar : '';
      }
      case 'switch': {
        const w=F.switches()[h.i];
        if(!w)return tooFar;
        const [u,v]=w.round?[w.u,w.v]:F.toW(w.fr, w.ax==='v'?w.s:w.at, w.ax==='v'?w.at:w.s);
        return far(u,v,REACH+1)||!onFloor(F.ROOMS[h.i].lv) ? '够不着开关，走到门边再按' : '';
      }
      case 'fish': {
        const p=PP.CITY?.POND;
        return p && far((p.u0+p.u1)/2,(p.v0+p.v1)/2,9) ? '走到池边再用' : '';
      }
      case 'workshop': return F.WORKSHOP && far(...F.WORKSHOP.bench.slice(0,2), REACH+3.5) ? '走到工作台跟前再做' : '';
      case 'shrine': return F.SHRINE && far(F.SHRINE.u+1.3,F.SHRINE.v,REACH+3) ? '走到神龛前面再拜' : '';
      case 'lift': return liftApproach(h.lv)?'':'请站在吊篮正前方的木台边';
      default: return '';
    }
  }
  // 悬停目标隔帧读取。相机或鼠标已经离开目标时丢掉旧结果。
  function aimUpdate(now,cur,x0,y0,w,h){
    const x=cur?cur[0]:w/2,y=cur?cur[1]:h/2;
    const accept=(id,query)=>{
      const dx=query.x-x,dy=query.y-y;
      if(query.dest!==destId() || Math.abs(query.yaw-fp.yaw)>.14 || Math.abs(query.pitch-fp.pitch)>.14 ||
         !!cur!==query.pointer || dx*dx+dy*dy>32*32){
        fp.aim=null;fp.aimT=-Infinity;return;
      }
      const hh=liftTarget(x,y,id),po=aimPet(x0+x,y0+y);
      const canUse=hh && (!fp.swim || hh.k==='relic'||hh.k==='archive'||hh.k==='harbor'&&hh.pk===7422) && !fpRange(hh);
      const spot=!fp.swim&&!po&&!hh&&!fp.fish&&destId()&&castAt(x,y);
      fp.aim=fp.fish?PP.ANGLING.phrase(fp.fish)+' · 收竿':po?(po.d.name||'小伙伴')+' · 摸摸 / 喂食':canUse?hh.label:spot?(spot.ice?'凿孔冰钓':'水边垂钓'):null;
      fp.aimGate=!!(canUse&&!po&&!fp.fish&&(hh.k==='gate'||hh.k==='dgate'));
      fp.aimAt=cur;
    };
    if(fp.waitPick){
      const id=g3.readHover();
      if(id==null && now-fp.aimT<500)return;
      if(id==null){g3.cancelHover();fp.aim=null;}
      else accept(id,fp.waitPick);
      fp.waitPick=null;
    }
    if(now-fp.aimT<132)return;
    fp.aimT=now;
    const query={x,y,dest:destId(),yaw:fp.yaw,pitch:fp.pitch,pointer:!!cur};
    const id=fpPick(x,y,!!g3.readHover);
    if(id==null&&g3.readHover)fp.waitPick=query;
    else accept(id,query);
  }
  function aimChip(ctx,x0,y0,w,h,fs){
    if(bigMap||fpMenu||fp._vmPose?.wk||(fp.work&&performance.now()-fp.work.t0<fp.work.dur))return;
    if(!fp.fish&&(fp.p?.bubble?.text||fp.p?.bubble?.label))return;
    const shore=fp.swim&&fp.atPond&&!destId();
    const cup=fp.cup,cj=cup&&PP.COFFEE?.drinks[cup.drink];
    const passage=fp.aim&&fp.aimGate&&!fp.fish&&!fp.swim&&(destId()?gs.dOpening:gs.opening);
    const shoreHelp=fp.swim&&destId()&&(!fp.aim||fp.bank)&&S().fpKeysHide!==false;
    const guide=shoreHelp?(!fp.bank?'找岸　按住 I 跟游':!fp.bank.path?'正在找岸':fp.keys.has('pilot')?'正在游向岸边 · 松开停下':'按住跟游上岸'):'';
    const label=guide||(fp.fish?PP.ANGLING.phrase(fp.fish):shore?'从池口上岸':passage?gatePassage(destId()):fp.aim||(cj?cj.name+' · '+PP.COFFEE.serveTime(cup)+' · 还剩 '+cup.sips+' 口':null));
    if(!label)return;
    const sip=!fp.fish&&!fp.aim&&!!cj,mouse=fp.aimAt && !shore&&!guide&&!sip&&!fp.fish;
    const sz=Math.max(11,Math.min(16,fs*.92)),key=guide?fp.bank?'I':'U':passage?'W':fp.fish&&['nibble','fly','come','flee','wait'].includes(fp.fish.ph)?'·':sip?'J':mouse?'单击':'E';
    ctx.save();ctx.textAlign='center';ctx.textBaseline='middle';ctx.font=mapFont(sz,500);
    const kh=Math.ceil(sz*1.52),kw=Math.max(kh,ctx.measureText(key).width+12);
    const avail=Math.max(25,w-kw-52);
    const lines=[''];
    for(const ch of label.replace(/：/g,' · ')){
      const index=lines.length-1;
      if(ctx.measureText(lines[index]+ch).width>avail && lines[index]){
        if(index===1){lines[index]=lines[index].slice(0,-1)+'…';break;}
        lines.push(ch);
      }else lines[index]+=ch;
    }
    const bw=Math.min(w-12,Math.ceil(Math.max(...lines.map(t=>ctx.measureText(t).width)))+kw+31);
    const bh=kh+12+(lines.length-1)*(sz+3);
    const bx=Math.round(x0+U.clamp(mouse&&!fp.cup?fp.aimAt[0]+14:(w-bw)/2,6,w-bw-6));
    const by=Math.round(y0+U.clamp(fp.cup?h*(h<490?.319:.277)-bh/2:mouse?fp.aimAt[1]+20:h*(S().fpKeysHide!==false?.737:.589),6,h-bh-8));
    const mid=by+bh/2;
    ctx.shadowColor='rgba(17,24,35,.26)';ctx.shadowBlur=9;ctx.shadowOffsetY=3;
    mapRound(ctx,bx,by,bw,bh,Math.min(15,bh*.42));ctx.fillStyle=fp.fish?.ph==='bite'?'#8c3a22':'rgba(24,43,44,.9)';ctx.fill();
    ctx.shadowColor='transparent';ctx.lineWidth=1;ctx.strokeStyle='#ffdfab99';ctx.stroke();
    mapRound(ctx,bx+7,mid-kh/2,kw,kh,Math.floor(kh*.36));ctx.fillStyle='#f7e7bd';ctx.fill();
    ctx.fillStyle='#344634';ctx.font=mapFont(mouse?sz*.86:sz,700);ctx.fillText(key,bx+7+kw/2,mid+.5);
    ctx.textAlign='left';ctx.fillStyle='#fff9e9';ctx.font=mapFont(sz,500);
    lines.forEach((t,i)=>ctx.fillText(t,bx+kw+16,mid+.5+(i-(lines.length-1)/2)*(sz+3),Math.max(1,bw-kw-23)));
    ctx.restore();
  }
  // ---------- 第一人称钓鱼（像我的世界 / 原神）：对准水面点一下抛竿，浮漂落到你瞄的地方；咬钩时浮漂一沉、溅起水花，这时点一下就钓上来；随时都能收竿 ----------
  // 以镜头中真实指向的水域为准。先与水面求交，再查相同场景的地形、桥梁和投掷路线。
  function columnSolid(u,v,z0,z1=z0) {
    const V=voxels();if(!V)return false;
    const i=Math.floor((u-V.u0)/VX),j=Math.floor((v-V.v0)/VX);
    if(i<0||j<0||i>=V.nx||j>=V.ny)return true;
    const idx=j*V.nx+i,plane=V.ny*V.nx;
    const top=Math.min(V.nz-1,Math.floor((z1-V.z0)/VZ));
    for(let k=Math.max(0,Math.floor((z0-V.z0)/VZ));k<=top;k++)if(V.g[k*plane+idx]===1)return true;
    return false;
  }
  function clearCast(u,v,z,ice) {
    const q=fp.q, d=Math.hypot(u-q.u,v-q.v);
    if(d>13.3||d<(ice?1.04:.92)||Math.abs(q.z-z)>6.5)return false;
    const head=q.z+(fp.crouch?3.4:EYE-.3),n=Math.ceil(d/.18);
    for(let i=1;i<n;i++){
      const a=i/n, h=head*(1-a)+(z+.38)*a;
      if(columnSolid(q.u+(u-q.u)*a,q.v+(v-q.v)*a,h-.07,h+.08))return false;
    }
    return true;
  }
  function openWater(scene,u,v,z,ice=false,pad=.32){
    if(scene==='home') {
      const p=F.POOL_L, [a,b]=F.toL(F.pondFrame(),u,v);
      if(a<p.u0+pad||a>p.u1-pad||b<p.v0+pad||b>p.v1-pad)return false;
      // 拱腹下方有通水的净空，游泳可过，浮标和抛竿线不能夹在桥面之下。
      if(PP.CITY&&Math.abs(b-4)<.851+pad)return false;
    }else{
      const D=PP.DEST,B=D.B[scene];if(!B||B.wl==null||!D.inside(u,v,pad+.16,scene))return false;
      if(B.wet && (!B.wet(u,v)||(!B.special&&!B.wet(Math.floor(u)+.5,Math.floor(v)+.5))))return false;
      const local=D.local(scene), bed=local?.floor?local.floor(u,v):D.surfZ(scene,u,v);
      if(!isFinite(bed)||bed>z-(ice?.68:.42))return false;
    }
    for(const [x,y] of [[u,v],[u-pad,v],[u+pad,v],[u,v-pad],[u,v+pad]]){
      if(ice?columnSolid(x,y,z+.34,z+1.55)||columnSolid(x,y,z-.54,z-.36):columnSolid(x,y,z-.39,z+1.2))return false;
    }
    return true;
  }
  // 选饵前后必须是同一个落点规则。否则紧挨台阶处可以打开选单，选完却拒绝抛竿。
  function validCast(scene,u,v,z,ice){
    return openWater(scene,u,v,z,ice,ice?.49:.32)&&clearCast(u,v,z,ice);
  }
  function castAt(x,y,assist=false) {
    if(!fp||fp.swim||fp.air||fp.glide||fp.wood||fp.work&&performance.now()<fp.work.t0+fp.work.dur)return null;
    const id=destId(),scene=id||'home',kind=PP.ANGLING.kindOf(scene);
    const b=id&&PP.DEST.B[id],z=id?b.wl:F.LAKE.z,ice=!!b?.ice;
    if(z==null||!kind||!id&&(fp.q.lv!==FISH.lv||Math.hypot(fp.q.u-BOB.u,fp.q.v-BOB.v)>11.4))return null;
    const cam=fpCam(), yaw=cam.yaw,cp=Math.cos(cam.pitch),sp=Math.sin(cam.pitch),f=Math.tan(cam.fov/2);
    const dx=(x==null?0:(2*x-L.vw)/L.vh)*f,dy=(y==null?0:1-2*y/L.vh)*f;
    const up=sp+dy*cp,front=cp-dy*sp;
    const test=(u,v)=>{
      if(!validCast(scene,u,v,z,ice))return null;
      return {scene,kind,u,v,z,ice};
    };
    if(up<-.017 && cam.eye[2]>z){
      const t=(z-cam.eye[2])*1.155/2.83/up;
      const u=cam.eye[0]+(front*Math.cos(yaw)-dx*Math.sin(yaw))*t;
      const v=cam.eye[1]+(front*Math.sin(yaw)+dx*Math.cos(yaw))*t;
      const pick=test(u,v);if(pick)return pick;
    }
    if(!assist)return null;
    // L 可向面朝的开阔水面抛竿，点击不会把陆地目标吸附到水中。
    const q=fp.q;
    for(const a of [0,-.175,.175,-.36,.36]){
      const c=Math.cos(yaw+a),s=Math.sin(yaw+a);
      for(const dist of [4.5,3.7,5.5,2.6,6.5,2,7.8,8.8,1.4,10.1,11.3]){
        const pick=test(q.u+c*dist,q.v+s*dist);if(pick)return pick;
      }
    }
    if(!id){
      for(const [du,dv] of [[0,0],[1,0],[-1,0],[0,1],[0,-1]]){
        const pick=test(BOB.u+du,BOB.v+dv);if(pick)return pick;
      }
    }
    return null;
  }
  function shoal(f){
    // 从浮漂沿水道回溯。让来鱼、逃鱼都留在同一段水里。
    let length=0,point=[f.u,f.v];
    const a=Math.random()*Math.PI*2;
    for(let k=0;k<12&&length<4.9;k++){
      const u=Math.cos(a+k*.5236),v=Math.sin(a+k*.5236);
      for(let r=.4;r<=5.1;r+=.36){
        const x=f.u+u*r,y=f.v+v*r;
        if(!openWater(f.scene,x,y,f.z,f.ice,.29))break;
        if(r>length){length=r;point=[x,y];}
      }
    }
    f.from=point;f.school=f.sp;
  }
  // 收竿后只展示一张标本签。记录本次尺寸和品相，避免图鉴下一次结算改写它。
  function catchCard(ctx,x0,y0,w,h,now) {
    const c=fp.catchShow;
    if(!c)return false;
    const age=now-c.t;
    if(age>=3000){fp.catchShow=null;return false;}
    if(bigMap||fpMenu||fp.swim||fp.fish||fp.work?.site)return false;
    const enter=1-Math.pow(1-U.clamp(age/260,0,1),3),exit=U.clamp((age-2670)/330,0,1);
    const scale=Math.min(1.26,Math.max(.81,h/717),(w-18)/370,(h-15)/118);
    if(scale<=0)return false;
    const width=370,height=118;
    const x=x0+(w-width*scale)/2;
    const y=y0+U.clamp(h*.544-height*scale*.5,5,Math.max(5,h-height*scale-5))+(1-enter)*18-exit*6;
    ctx.save();
    try{
      ctx.translate(x,y);ctx.scale(scale,scale);ctx.globalAlpha*=enter*(1-exit);
      ctx.shadowColor='#1322256e';ctx.shadowBlur=16;ctx.shadowOffsetY=5;
      const g=ctx.createLinearGradient(0,0,250,height);
      g.addColorStop(0,'#39645e');g.addColorStop(.46,'#1a4644');g.addColorStop(1,'#132f33');
      mapRound(ctx,0,0,width,height,21);ctx.fillStyle=g;ctx.fill();ctx.shadowColor='transparent';
      ctx.strokeStyle='#e0bd79';ctx.lineWidth=1.25;ctx.stroke();
      mapRound(ctx,4,4,width-8,height-8,17);ctx.strokeStyle='#f2dda338';ctx.lineWidth=.78;ctx.stroke();
      ctx.save();
      mapRound(ctx,5,5,138,108,16);ctx.clip();
      const sea=ctx.createLinearGradient(0,0,0,height);
      sea.addColorStop(0,'#aee0cb');sea.addColorStop(.48,'#70c6be');sea.addColorStop(1,'#499995');
      ctx.fillStyle=sea;ctx.fillRect(0,0,144,height);
      for(let i=0;i<6;i++){
        ctx.strokeStyle=i%2?'#fbf1bf45':'#fff7d347';ctx.lineWidth=1;
        ctx.beginPath();ctx.moveTo(0,80+6*i);
        ctx.bezierCurveTo(38,55+9*i,83,113-3*i,145,76+5*i);ctx.stroke();
      }
      for(let i=0;i<8;i++){
        ctx.strokeStyle='#ffffe9ac';ctx.lineWidth=.88;ctx.beginPath();
        ctx.arc(12+(i*29)%121,116-(i*39+age*.016)%128,1.2+(i*7%5)*.67,0,Math.PI*2);ctx.stroke();
      }
      const im=c.image||(c.image=PP.AQUA?.paint(c.id,324,182,{yaw:.29,pitch:.12})||PP.FISHDEX.sprite(c.id));
      ctx.translate(74,58+Math.sin(age*.006)*2);ctx.rotate(-.112+Math.sin(age*.004)*.038);
      if(c.vr==='gold')ctx.filter='sepia(1) saturate(3) hue-rotate(-12deg) brightness(1.15)';
      if(c.vr==='albino')ctx.filter='grayscale(1) brightness(1.45) sepia(.25) hue-rotate(-30deg)';
      ctx.imageSmoothingEnabled=true;ctx.drawImage(im,-75,-75*im.height/im.width,150,150*im.height/im.width);ctx.restore();
      ctx.textBaseline='middle';ctx.textAlign='left';
      const tag=({gold:'金色个体',albino:'白化个体',giant:'巨型个体'})[c.vr]||(c.isNew?'首次发现':c.record?'新纪录':'');
      ctx.font=mapFont(12,600);ctx.fillStyle='#addcca';
      ctx.fillText(c.water+'  ·  '+c.rare,159,23,tag?120:195);
      if(tag){
        ctx.textAlign='right';ctx.fillStyle='#ffdb89';
        ctx.fillText(tag,350,23,68);ctx.textAlign='left';
      }
      ctx.font=mapFont(21,700);ctx.fillStyle='#fff5d4';ctx.fillText(c.name,158,49,115);
      ctx.textAlign='right';ctx.font=mapFont(15,500);ctx.fillStyle='#e7f3dd';
      ctx.fillText(c.size+' 厘米',349,50,76);ctx.textAlign='left';
      ctx.strokeStyle='#f5dcae62';ctx.beginPath();ctx.moveTo(160,65);ctx.lineTo(348,65);ctx.stroke();
      ctx.font=mapFont(12.5,500);ctx.fillStyle='#d4e8db';
      const lines=[''];
      for(const ch of c.reward){
        if(ctx.measureText(lines[0]+ch).width>189&&lines.length===1)lines.push('');
        lines[lines.length-1]+=ch;
      }
      lines.forEach((line,i)=>ctx.fillText(line.trim(),159,lines.length===1?87:80+i*17,193));
    } finally {ctx.restore();}
    return true;
  }
  function withdrawRod(){
    if(!fp?.fish)return;
    fp.fish.closed=true;fp.fish=null;
    if(fp.p?.tool?.k==='rod')fp.p.tool=null;
  }
  function fpFish(spot) {
    if(!fp)return;
    const f=fp.fish,now=performance.now(),p=fp.p,A=PP.ANGLING;
    if(f){
      const got=A.reel(f,p,now);
      if(got){
        const d=day();if(!['junk','letter'].includes(got.eff)&&d.fish<14)d.fish++;
        fp.catchShow=f.receipt?{...f.receipt,t:now}:null;
      }
      ripple(f.u,f.v);withdrawRod();return;
    }
    fp.catchShow=null;
    const site=spot||castAt(null,null,true);
    if(!site){PP.ui.toast(fp.swim?'先游到岸上，再朝水面抛竿':'走到水边，对准开阔的水面或冰面按 L',1.8);return;}
    const current=fp;
    A.choose(site,bait=>{
      if(fp!==current||fp.fish||fp.swim||fp.air||(destId()||'home')!==site.scene)return;
      if(!validCast(site.scene,site.u,site.v,site.z,site.ice)){PP.ui.toast('落点被挡住了，重新瞄准吧');return;}
      const now=performance.now(),line=A.start(site,bait,now);if(!line)return;
      fp.auto=null;fp.pose=null;fp.catchShow=null;line.firstPerson=true;fp.fish=line;shoal(line);fp.p.tool={k:'rod',t0:now};
    });
    popCheck();
  }
  function fishTick(now){
    const f=fp?.fish;if(!f)return;
    if(fp.swim||fp.air||fp.glide||(destId()||'home')!==f.scene||!clearCast(f.u,f.v,f.z,f.ice)){
      withdrawRod();PP.ui.toast('鱼线已收好',1.2);return;
    }
    PP.ANGLING.tick(f,now,line=>ripple(line.u,line.v));
    if(f.closed)withdrawRod();
    else if(f.school!==f.sp)shoal(f);
  }
  /* 当帧那条鱼在哪儿：游过来（越近越浅）、在钩边打转啄饵、咬住时头朝下扯着、跑掉时一甩尾巴游走 */
  function fishBite(now) { const f = fp && fp.fish; if (!f || !f.sp || !['come', 'nibble', 'bite', 'flee'].includes(f.ph)) return null; const zW = f.z;
    if (f.ph === 'come') { const k = U.clamp(1 - (f.arrive - now) / Math.max(1, f.arrive - f.come), 0, 1), e = k * k * (3 - 2 * k), u = f.from[0] + (f.u - f.from[0]) * e, v = f.from[1] + (f.v - f.from[1]) * e + Math.sin(k * 9) * 0.3 * (1 - k); return { id: f.sp.id, u, v, z: zW - 2.6 + e * 1.6, yaw: Math.atan2(f.v - f.from[1], f.u - f.from[0]), len: f.len, wag: 0.22 }; }
    if (f.ph === 'flee') { const k = U.clamp((now - f.fleeT) / 2200,0,1), a = Math.atan2(f.from[1] - f.v, f.from[0] - f.u); return { id: f.sp.id, u: f.u + (f.from[0]-f.u)*k, v: f.v + (f.from[1]-f.v)*k, z: zW - 1.1 - k * 2.5, yaw: a, len: f.len, wag: 0.4 }; }
    const a = now / 900, dart = f.ph === 'nibble' ? Math.max(0, Math.sin((now - f.nibT) / 140)) * 0.25 : 0, r = f.ph === 'bite' ? 0.15 : 0.45 - dart, u = f.u - Math.cos(a) * r * (1 + f.len * 0.4) - Math.cos(a) * f.len * 0.45, v = f.v - Math.sin(a) * r * (1 + f.len * 0.4) - Math.sin(a) * f.len * 0.45;
    return { id: f.sp.id, u, v, z: zW - 1.0 - (f.ph === 'bite' ? 0.3 + Math.sin(now / 70) * 0.1 : 0), yaw: a, len: f.len, wag: f.ph === 'bite' ? 0.45 : 0.18, pitch: f.ph === 'bite' ? -0.35 : 0 }; }
  function nativeBite(now){
    const b=fishBite(now),f=fp.fish;
    if(!b||f.ice)return null;
    const yaw=b.yaw,c=Math.cos(yaw),s=Math.sin(yaw);
    for(let i=0;i<3;i++){
      const z=f.z-Math.max(.24,Math.min(f.z-b.z,(1-i*.31)*1.9));
      let fits=true;
      for(const k of [-.7,-.43,0,.32,.54]){
        const x=b.u+c*b.len*k,y=b.v+s*b.len*k;
        if(!waterAt(x,y)||columnSolid(x,y,z-b.len*.46,z+b.len*.32)){fits=false;break;}
      }
      if(fits){b.z=z;return b;}
    }
    return null;
  }
  function bobNow(now) {
    const f=fp?.fish;if(!f||f.ph==='fly')return null;
    const dip=PP.ANGLING.dip(f,now);
    return {u:f.u,v:f.v,z:f.z,dip,ice:f.ice,ph:f.ph};
  }
  let hotEl = null;
  function fpSlot() { S().fpSlot = 1; }
  /* 快捷栏去掉了（看着东西点一下就做对的事，像原神 / 塞尔达）：这里只负责把旧存档里留下的快捷栏收掉 */
  function fpHot() { if (hotEl) { hotEl.remove(); hotEl = null; } }
  /* 看不看得见：从眼睛到它身子中间连一条线，路上碰到墙、地板（实心的方块）就看不见。每只 0.15 秒算一次 */
  function sees(o, eye, q) {
    const now = performance.now(); if (o._seeT && now - o._seeT < 150) return o._see; o._seeT = now;
    const ht=o._3d?companions.height(o):PH;
    const V = voxels(), tz = (q.z != null ? q.z : Z[q.lv]) + ht*.45, du = q.u - eye[0], dv = q.v - eye[1], dz = tz - eye[2], d = Math.hypot(du, dv, dz / 2.45);
    if (d > 45) return (o._see = false);
    if (!V) return (o._see = (F.roomAt(q.u, q.v, q.lv) || null) === (F.roomAt(fp.q.u, fp.q.v, fp.q.lv) || null));
    /* 身子中间、左边、右边、头顶四条视线都没被挡才画（伙伴是一张平的图，半个身子在墙后面时整张画在墙前面就像穿模；宁可等它整个走出来再出现） */
    const half=o._3d?Math.min(.7,companions.radius(o)*.61):.7;
    const L0 = Math.hypot(du, dv) || 1, px = -dv / L0 * half, py = du / L0 * half, ray = (tu, tv, tz2) => { const a = tu - eye[0], b = tv - eye[1], c = tz2 - eye[2], dd = Math.hypot(a, b, c / 2.45), n = Math.ceil(dd / 0.2); for (let i = 2; i < n - 3; i++) { const k = i / n; if (vAt(V, eye[0] + a * k, eye[1] + b * k, eye[2] + c * k)) return false; } return true; };
    const z0 = (q.z != null ? q.z : Z[q.lv]);
    return (o._see = ray(q.u, q.v, tz) && ray(q.u + px, q.v + py, tz) && ray(q.u - px, q.v - py, tz) && ray(q.u, q.v, z0 + ht*.8));
  }
  /* 准星对着的伙伴（画在画面上的纸片人：按屏幕位置和远近判断） */
  function aimPet(x, y) {
    let best = null;
    for (const v of fp.vis || []) { if (v.me) continue; const o = v.o, q = o.isleSpot ? { u: o.isleSpot.u, v: o.isleSpot.v } : o.ip; if (!q || Math.hypot(q.u - fp.q.u, q.v - fp.q.v) > REACH + 3) continue;
      if (Math.abs(x - v.sx) < Math.max(14, v.px * 0.4) && y < v.sy + 4 && y > v.sy - Math.max(24, v.px * 1.1) && (!best || v.d < best.d)) best = v; }
    return best && best.o;
  }
  const FOODS = () => { const e = E(); return Object.keys(e.bag).filter(k=>e.bag[k]>0 && PP.econ.edible(k)); };
  /* 对着伙伴点一下：摸摸 / 喂它吃的；按 B 是给自己吃 */
  function foodPop(o, x, y, self) {
    const I = PP.econ.ITEMS, e = E(), fs = FOODS().slice(0, 6);
    if (self && !fs.length) { PP.ui.toast('背包里没有吃的（商店能买零食，传送门能去菜园）', 2); return; }
    const el = document.createElement('div'); el.className = 'seedpick';
    el.innerHTML = `<div class="sp-head"><b>${self ? '吃点什么？' : (o.d.name || '小伙伴')}</b></div><div class="sp-list">${self ? '' : '<button class="sp" data-a="pat">✋<b>摸摸它</b></button>'}${fs.map((k) => `<button class="sp" data-a="feed" data-k="${k}">${I[k].icon || '🍪'}<b>${self ? '' : '喂它'}${I[k].name}</b><small>还有 ${e.bag[k]}</small></button>`).join('')}${!self && !fs.length ? '<div class="muted">背包里没有吃的</div>' : ''}</div>`;
    el.addEventListener('click', (ev) => { const b = ev.target.closest('button.sp'); if (!b) return; PP.hud && PP.hud.close();
      if (b.dataset.a === 'pat') { o.run('petted', PP.ACTIONS.petted); if (PP.quest && !o.d.wild) PP.quest.on('pat',{pet:o,place:destId()||'castle'}); } else PP.econ.feedItem(o, b.dataset.k); });
    if (PP.hud) PP.hud.pop(el, { x, y }); popCheck();
  }
  // 八件遗物的石座已随遗城建模，水道按石座位置烘焙。拾取只移走器物。
  function relicGet(r) {
    const e=E(),got=e.relics||(e.relics={});
    if(got[r.id]||!F.RELICS.includes(r))return;
    const n=1+F.RELICS.filter(q=>got[q.id]).length,all=F.RELICS.length;
    // 集齐和普通拾取在同一次操作结算。末件后立刻保存退出也不会漏发奖励。
    const earned=30+(n===all?200:0);
    if(!PP.econ.addFish(earned,n===all?'古城遗物已集齐，含收藏奖励 200':'找到古城遗物',true))return;
    got[r.id]=true;
    if(fp.beacon?.relic===r){fp.beacon=null;fp._channel=null;fp.keys.delete('pilot');}
    fp.roomPop=null;
    fp.relicShow={r,t:performance.now(),n,all,earned};
    PP.sfx?.('pop');
    PP.save.soon();
  }
  /* 光晕和逆光（0.31）：会发光的东西（码头灯笼、楼梯门灯笼、古城遗物、开着的屋里灯、地窖石炉）在画面上叠一圈柔和的光（看得见才画，用体素视线判断），夜里更亮；
     对着太阳看、太阳没被挡住时，画面上有一团耀光、几道光芒和一串淡淡的镜头光斑（像原神里抬头看太阳） */
  let glowPts = null, glowKey = '';
  // 在世界坐标里画水中细屑与上升的气泡。每个水体单元有稳定的种子，
  // 透视、墙壁遮挡和镜头运动都与真实场景共用，拐到拱门后不能透墙看见。
  function waterMotes(ctx,x0,y0,w,h,now,cam,P,seen,V) {
    const LK=waterAt(fp.q.u,fp.q.v)||F.LAKE, [cx,cy,cz]=cam.eye;
    if(!LK||cz>LK.z+.2)return;
    const clock=now*.001,unit=h/705,step=4,bx=Math.floor(cx/step),by=Math.floor(cy/step);
    const salt=(i,k)=>{let n=Math.imul(i^k,0x45d9f3b);n=Math.imul(n^(n>>>16),0x45d9f3b);return ((n^(n>>>16))>>>0)/4294967296;};
    const fade=(d,r)=>U.clamp((r-d)*.37,0,1)*U.clamp((d-.74)*1.32,0,1);
    const pond=!destId()&&PP.CITY?.POND;
    const light=phase()==='night'?.65:1;
    ctx.save();ctx.globalCompositeOperation='lighter';
    for(let j=by-3;j<=by+3;j++)for(let i=bx-3;i<=bx+3;i++){
      const hash=(i+239)*13471+(j-311)*7151;
      const X=(i+salt(hash,331))*step,Y=(j+salt(hash,128))*step;
      if(Math.abs(X-cx)>14||Math.abs(Y-cy)>14)continue;
      const plumes=salt(hash,529)>.671, max=plumes?14:8;
      for(let k=0;k<max;k++){
        const seed=hash+k*31,bubble=k>=8,d=salt(seed,78);
        const s=clock*(.064+d*.061)+salt(hash,431);
        const life=bubble?(s%1+.008*(k-8)+d*.066)%1:salt(seed,13);
        const u=bubble?X+.152*Math.sin(17*life+k*.68)+.29*life:X+3*salt(seed,312)-1.5+.28*Math.sin(clock*.27+d*17);
        const v=bubble?Y+.142*Math.cos(13*life+seed*.042)+.083*(k-10):Y+2.991*salt(seed,114)-1.5+.16*Math.cos(clock*.282+d*7);
        const bed=pond?PP.CITY.groundZ(u,v):Math.max(LK.bot??(LK.z-22),LK.z-25);
        const height=pond&&!PP.CITY.inPond(u,v)?PP.CITY.CEIL:LK.z;
        const z=bed+.25+(height-bed-.48)*life+(bubble?0:.37*Math.cos(clock*.147+d*54));
        if(z>=height-.09||z<bed+.08)continue;
        const p=P(u,v,z);
        if(!p||p[0]<x0-5||p[0]>x0+w+5||p[1]<y0-5||p[1]>y0+h+5)continue;
        const dist=p[2]/2.83,a=fade(Math.hypot(u-cx,v-cy,(z-cz)*.408),10)*light;
        if(a<.015||V&&vAt(V,u,v,z)||!seen(u,v,z))continue;
        const [x,y]=p,r=unit*U.clamp((4.05+5.7*d)/(dist+.95),.69,5.2);
        if(bubble){
          const rise=Math.min(1,life*9,(1-life)*13);
          ctx.globalAlpha=rise*a*.28;ctx.lineWidth=.42+.135*r;ctx.strokeStyle='#87cee4';
          ctx.beginPath();ctx.ellipse(x,y,r,r*.894,.156,0,2*Math.PI);ctx.stroke();
          ctx.strokeStyle='#e6fff7';ctx.globalAlpha=rise*a*.49;ctx.beginPath();ctx.arc(x,y,r*.85,3.57,4.82);ctx.stroke();
        }else{
          ctx.globalAlpha=(.12+.082*Math.sin(clock*1.34+seed))*a;
          ctx.fillStyle=d>.766?'#ffe29f':'#a0efea';ctx.beginPath();ctx.arc(x,y,r*.505,0,Math.PI*2);ctx.fill();
        }
      }
    }
    ctx.restore();
  }
  function fpGlow(ctx, x0, y0, w, h, now, cam, cyw, syw, cp, sp, f, lo) {
    const V = voxels(), ph = phase(), nightK = lo.cave || ph === 'night' ? 1 : ph === 'dusk' || ph === 'dawn' ? 0.6 : 0.18;
    const P = (u, v, z) => { const mx = (u - cam.eye[0]) * 2.83, my = (v - cam.eye[1]) * 2.83, mz = (z - cam.eye[2]) * 1.155, rx = -mx * syw + my * cyw, fw = mx * cyw + my * syw, u2 = mz * cp - fw * sp, f2 = mz * sp + fw * cp; return f2 < 1 ? null : [x0 + w / 2 + (rx * f / (w / h)) / f2 * (w / 2), y0 + h / 2 - (u2 * f) / f2 * (h / 2), f2]; };
    const seen = (u, v, z) => { if (!V) return true; const du = u - cam.eye[0], dv = v - cam.eye[1], dz = z - cam.eye[2], d = Math.hypot(du, dv, dz / 2.45), n = Math.ceil(d / 0.3); for (let i = 2; i < n - 2; i++) { const k = i / n; if (vAt(V, cam.eye[0] + du * k, cam.eye[1] + dv * k, cam.eye[2] + dz * k)) return false; } return true; };
    if(fp.under)waterMotes(ctx,x0,y0,w,h,now,cam,P,seen,V);
    const id = destId(), K = lightK, got = E().relics || {}, key = id ? id+lampMask() : K.map((k) => (k > 0.5 ? 1 : 0)).join('') + Object.keys(got).join(',');
    if (!glowPts || glowKey !== key) { glowKey = key; glowPts = [];
      if (id) {
        for(const room of PP.DEST.rooms(id))glowPts.push([...room.bulb,[255,205,133],.6]);
        for (const [i,[u,v]] of PP.DEST.lamps(id).entries()) {
          if (lampMask() & (1<<i)) continue;
          glowPts.push([u,v,PP.DEST.surfZ(id,u,v)+3.7,[255,196,102],.86]);
        }
      } else {
      for (const f of Object.values(F.outdoorFixtures)) if (f.kind!=='flowers' && !E().fixtures?.[f.id]) glowPts.push([f.u, f.v, f.z, [255, 214, 140], f.kind==='street'?1:.7]);

      for (const [lv, deg] of [[1, 90], [2, 180], [3, 270]]) for (const sg of [-1, 1]) { const a = deg * Math.PI / 180 + sg * 0.3; glowPts.push([24 + Math.cos(a) * 8.7, 24 + Math.sin(a) * 8.7, Z[lv] + 7, [255, 206, 130], 0.8]); }
      for (const r of F.RELICS || []) if (!got[r.id]) { const n2 = parseInt(r.col.slice(1), 16); glowPts.push([r.u, r.v, r.z + 1.6, [(n2 >> 16) & 255, (n2 >> 8) & 255, n2 & 255], 1.3, true]); }
      F.lightBoxes().forEach((b, i) => { if (K[i] > 0.5 && b.lampZ!=null) { const c2 = b.a; glowPts.push([c2[0], c2[1], b.lampZ, [255, 220, 160], 1.1]); } });
      const st = F.RM.store; if (st && st.c) { const a = st.deg * Math.PI / 180, fu = st.c[0] + Math.cos(a) * 3.2, fv = st.c[1] + Math.sin(a) * 3.2; glowPts.push([fu, fv, Z[1] + 1.5, [255, 150, 70], 1.2]); } } }
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; const S0 = Math.min(w, h);
    for (const [u, v, z, col, pw, under] of glowPts) { const q = P(u, v, z); if (!q || q[2] > 260) continue; if (q[0] < x0 - 80 || q[0] > x0 + w + 80 || q[1] < y0 - 80 || q[1] > y0 + h + 80) continue; if (!seen(u, v, z)) continue;
      const dist = q[2] / 2.83, R2 = U.clamp(S0 * 0.9 / (dist + 4), 6, S0 * 0.22) * pw, al = (under ? .067+.412*U.clamp((dist-2)/7,0,1) : 0.18 + 0.5 * nightK) * pw; const gr = ctx.createRadialGradient(q[0], q[1], 0, q[0], q[1], R2);
      gr.addColorStop(0, `rgba(${col[0]},${col[1]},${col[2]},${Math.min(0.9, al)})`); gr.addColorStop(0.25, `rgba(${col[0]},${col[1]},${col[2]},${al * 0.35})`); gr.addColorStop(1, `rgba(${col[0]},${col[1]},${col[2]},0)`); ctx.fillStyle = gr; ctx.fillRect(q[0] - R2, q[1] - R2, R2 * 2, R2 * 2); }
    // 逆光、天空与阴影使用相同太阳方向；遮挡检测按世界坐标步进。
    if (!lo.horizon?.info?.loaded && nightK < 0.5 && !fp.under && !lo.rain && !wfx().storm && !wfx().snow) { const az = Math.atan2(lo.sun[1],lo.sun[0]), el = Math.atan2(lo.sun[2],Math.hypot(lo.sun[0],lo.sun[1])), dx = Math.cos(az) * Math.cos(el), dy = Math.sin(az) * Math.cos(el), dz = Math.sin(el) / 1.155 * 2.83, q = P(cam.eye[0] + dx * 4000, cam.eye[1] + dy * 4000, cam.eye[2] + dz * 4000);
      if (q && q[0] > x0 - w * 0.3 && q[0] < x0 + w * 1.3 && q[1] > y0 - h * 0.3 && q[1] < y0 + h * 1.3) { let clear = true; if (V) for (let d = 1.5; d < 60; d += 0.5) if (vAt(V, cam.eye[0] + dx * d, cam.eye[1] + dy * d, cam.eye[2] + dz * d)) { clear = false; break; }
        fp._sunK = (fp._sunK || 0) + ((clear ? 1 : 0) - (fp._sunK || 0)) * 0.15; const k = fp._sunK * (1 - Math.min(1, Math.hypot(q[0] - (x0 + w / 2), q[1] - (y0 + h / 2)) / (w * 0.75)));
        if (k > 0.02) { const R3 = S0 * 0.5, g2 = ctx.createRadialGradient(q[0], q[1], 0, q[0], q[1], R3); g2.addColorStop(0, `rgba(255,250,230,${0.85 * k})`); g2.addColorStop(0.12, `rgba(255,236,190,${0.4 * k})`); g2.addColorStop(1, 'rgba(255,230,180,0)'); ctx.fillStyle = g2; ctx.fillRect(q[0] - R3, q[1] - R3, R3 * 2, R3 * 2);
          for (let i = 0; i < 8; i++) { const a = i * 0.785 + 0.2, L2 = S0 * (0.2 + (i % 2) * 0.14); ctx.strokeStyle = `rgba(255,244,214,${0.18 * k})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(q[0], q[1]); ctx.lineTo(q[0] + Math.cos(a) * L2, q[1] + Math.sin(a) * L2); ctx.stroke(); }
          const cx = x0 + w / 2, cy = y0 + h / 2; for (const [t2, r2, c3] of [[0.55, 0.05, '200,230,255'], [0.9, 0.025, '255,220,180'], [1.3, 0.07, '180,255,220'], [1.6, 0.035, '255,200,230']]) { const gx = q[0] + (cx - q[0]) * t2 * 1.4, gy = q[1] + (cy - q[1]) * t2 * 1.4, rr = S0 * r2; const g3b = ctx.createRadialGradient(gx, gy, 0, gx, gy, rr); g3b.addColorStop(0, `rgba(${c3},${0.16 * k})`); g3b.addColorStop(1, `rgba(${c3},0)`); ctx.fillStyle = g3b; ctx.fillRect(gx - rr, gy - rr, rr * 2, rr * 2); } } } }
    ctx.restore();
  }
  let vmGpu = null;
  // 双爪和道具使用当前帧相机与同一个局部坐标系。
  function buildVM() {
    return fp._vmPose && PP.HANDS?.build?.(fp._vmPose,fpCam(),fp);
  }
  /* 神龛（0.36）：上香（一炷香烧半小时，烟袅袅；全家心情变好，每天第一次上香得一点福气）、许愿（写下来挂在许愿架上）、还愿（愿望实现了回来谢一谢） */
  const shrineE = () => { const e = E(); return (e.shrine = e.shrine || { incense: 0, day: '', wishes: [] }); };
  function shrinePop(x, y) {
    const sh = shrineE(), lit = Date.now() - (sh.incense || 0) < 30 * 60000, open2 = sh.wishes.filter((w) => !w.done), done = sh.wishes.filter((w) => w.done).length;
    const el = document.createElement('div'); el.className = 'seedpick shrinepop';
    el.innerHTML = `<div class="sp-head"><b>神龛</b><small>${lit ? '香还在烧，青烟袅袅' : '香炉里是凉的'}</small></div>
      <div class="sp-list"><button class="sp" data-a="incense" ${lit ? 'disabled' : ''}>🪔<b>上香</b></button><button class="sp" data-a="wish">🙏<b>许愿</b></button></div>
      <div class="wishform" style="display:none"><input class="wishin" maxlength="40" placeholder="写下你的心愿（40 字以内）"><button class="sp small" data-a="wishok">挂上许愿牌</button></div>
      ${open2.length ? `<div class="sp-sub">还没还的愿（实现了就点「还愿」）：</div>` + open2.slice(-6).map((w) => `<div class="wishrow"><span>「${esc(w.text)}」<small>${new Date(w.t).toLocaleDateString()}</small></span><button class="sp small" data-a="repay" data-id="${w.id}">还愿</button></div>`).join('') : ''}
      ${done ? `<div class="sp-sub">已经还了 ${done} 个愿 ✓</div>` : ''}`;
    el.addEventListener('click', (ev) => { const b = ev.target.closest('button'); if (!b) return; const a = b.dataset.a, pets = G.pets.filter((q) => !q.d.wild);
      if (a === 'incense') { sh.incense = Date.now(); const today = new Date().toDateString(), first = sh.day !== today; sh.day = today; for (const q of pets) q.n.fun = Math.min(100, q.n.fun + 10); if (first) PP.econ.addFish(10, '上香得到的福气'); PP.save.soon(); PP.hud && PP.hud.close(); PP.ui.toast(`点上三炷香，青烟慢慢飘起来…（全家心情 +10${first ? '，今天的福气 +10 小鱼干' : ''}）`, 3); if (fp) gain(fp.p, '心情 +10'); dirtyK++; return; }
      if (a === 'wish') { const f = el.querySelector('.wishform'); f.style.display = 'flex'; el.querySelector('.wishin').focus(); return; }
      if (a === 'wishok') { const t = (el.querySelector('.wishin').value || '').trim(); if (!t) { PP.ui.toast('先写下心愿', 1.2); return; } sh.wishes.push({ id: Date.now().toString(36), text: t, t: Date.now(), done: false }); PP.save.soon(); PP.hud && PP.hud.close(); PP.ui.toast(`许下心愿：「${t}」——写在木牌上挂好了。愿望实现了记得回来还愿`, 3.4); return; }
      if (a === 'repay') { const w = sh.wishes.find((q) => q.id === b.dataset.id); if (!w) return; w.done = true; w.doneT = Date.now(); for (const q of pets) q.n.fun = Math.min(100, q.n.fun + 15); PP.econ.addFish(20, '还愿'); PP.save.soon(); PP.hud && PP.hud.close(); PP.ui.toast(`还愿：「${w.text}」✓ 谢谢保佑（全家心情 +15，+20 小鱼干）`, 3.4); if (fp) gain(fp.p, '心情 +15'); } });
    el.addEventListener('keydown', (ev) => { ev.stopPropagation(); if (ev.key === 'Enter') { const b = el.querySelector('[data-a=wishok]'); b && b.click(); } }, true);
    if (PP.hud) PP.hud.pop(el, { x, y }); popCheck(); lookFree && fp && lookFree();
  }
  // 站台、护栏、索长和乘客脚底遵循同一个时钟。途中只允许看风景或安全退出。
  let liftFloor=1;
  const liftImage=()=>fp?.lift||{z:F.LIFT.z[liftFloor]};
  function liftApproach(from) {
    if(!fp||destId()||fp.lift||fp.swim||fp.air||fp.glide||fp.fish||fp.wood||
       fp.work?.site||fp.work?.cafeJob||fp.cafeManual||fp.p.action!=='fp')return false;
    const {u,v,stops}=F.LIFT,q=fp.q;
    if(!stops.includes(from)||q.lv!==from||Math.abs(q.z-Z[from])>.8)return false;
    const len=Math.hypot(u-q.u,v-q.v);
    if(len>2.72)return false;
    // 不允许在矮门另一侧或绕过柱子隔墙上车。用实际体素沿接近方向扫一遍。
    const n=Math.max(1,Math.ceil(len/.14));
    for(let i=0;i<=n;i++){
      const x=q.u+(u-q.u)*i/n,y=q.v+(v-q.v)*i/n;
      const g=surf(x,y,Z[from]+.8);
      if(!Number.isFinite(g.z)||Math.abs(g.z-Z[from])>.76||blocked(x,y,g.z,BODYH))return false;
    }
    return true;
  }
  // 木栏中间是空的。在台边看向篮内也可使用，门外远处的灯不会隔着吊篮被操作。
  function liftTarget(x,y,id){
    const picked=hotFromId(id),q=fp.q,lf=F.LIFT;
    if(!lf||picked?.k==='lift'||fp.lift||fp.swim||fp.air||destId()||!lf.stops.includes(q.lv)||
       Math.abs(q.z-Z[q.lv])>.76||Math.abs(q.u-lf.u)>2||Math.abs(q.v-lf.v)>2)return picked;
    const side=(q.v-lf.v)*lf.dx-(q.u-lf.u)*lf.dy;
    if(Math.abs(side)>.886)return picked;
    const cam=fpCam(),[u,v,z]=cam.eye,dx=cam.yaw-lf.yaw;
    const cp=Math.cos(cam.pitch),sp=Math.sin(cam.pitch),f=Math.tan(cam.fov*.5);
    const across=(2*x-L.vw)/L.vh*f,up=(1-2*y/L.vh)*f,front=cp-up*sp;
    const dir=front*Math.cos(dx)-across*Math.sin(dx);
    if(dir<.34)return picked;
    const hit=((lf.u-u)*lf.dx+(lf.v-v)*lf.dy+lf.gate-lf.r)/dir;
    const w=(v-lf.v)*lf.dx-(u-lf.u)*lf.dy+hit*(front*Math.sin(dx)+across*Math.cos(dx));
    const h=z+(sp+up*cp)*hit*ZK3-lf.z[q.lv];
    return hit>0&&Math.abs(w)<.912&&h>=.02&&h<8.91?hotFromId(PK.lift+q.lv):picked;
  }
  function liftFace() {
    const L=F.LIFT,bell=L.at(...L.bell,L.z[fp.q.lv]+6.7);
    const x=bell[0]-fp.q.u,y=bell[1]-fp.q.v;
    fp.yaw=Math.atan2(y,x);
    fp.pitch=Math.atan2(bell[2]-fp.q.z-EYE,ZK3*Math.hypot(x,y));
    fp._cam=null;fp._camT=null;fp.aimT=-Infinity;fp.waitPick=null;
  }
  function liftPop(from,x,y) {
    if(!liftApproach(from)){PP.ui.toast('请站到吊篮正前方的木台边',1.6);return;}
    fp.keys.clear();fp.auto=null;
    const el=document.createElement('div');el.className='seedpick liftpick';
    const guide=['','门厅 · 厨房 · 工坊','起居室 · 图书室','卧室 · 阁楼 · 驾驶室'];
    el.innerHTML='<div class="sp-head"><b>风铃吊篮</b><small>选择要去的楼层</small></div><div class="sp-list">'+
      F.LIFT.stops.map(lv=>'<button type="button" class="sp" data-lv="'+lv+'" '+(lv===from?'disabled':'')+'>'+
        '<span class="lift-number">'+lv+'</span><span><b>'+F.NAME[lv]+'</b><small>'+guide[lv]+'</small></span>'+
        (lv===from?'<em>所在层</em>':'')+'</button>').join('')+'</div>';
    el.addEventListener('click',ev=>{
      const b=ev.target.closest('button.sp');
      if(!b||b.disabled)return;
      PP.hud?.close();
      if(!liftGo(+b.dataset.lv,from))PP.ui.toast('请在风铃旁站稳后再试',1.4);
    });
    PP.hud?.pop(el,{x,y});popCheck();
  }
  const liftEase=t=>t*t*(3-2*t);
  function liftGo(to,from=fp?.q.lv) {
    const L=F.LIFT;
    if(!L.stops.includes(to)||to===from||!liftApproach(from))return false;
    const landing=lv=>{
      const g=surf(L.u,L.v,Z[lv]+.69);
      if(!Number.isFinite(g.z)||Math.abs(g.z-Z[lv])>.5||blocked(L.u,L.v,g.z,BODYH))return null;
      return {u:L.u,v:L.v,z:g.z,lv};
    };
    const entry=landing(from),exit=landing(to);
    if(!entry||!exit)return false;
    const q=fp.q,align=Math.hypot(entry.u-q.u,entry.v-q.v),car=L.z[liftFloor];
    const steps=[],phase=(id,duration)=>{if(duration>0)steps.push({id,duration});};
    const call=liftFloor===from?0:.45+Math.abs(L.z[from]-car)/14;
    const carry=1.22+Math.abs(L.z[to]-L.z[from])/10.6;
    phase('call',Math.max(call,.16+align/3.15));
    phase('open',.43);phase('in',.96);phase('close',.43);
    phase('carry',carry);
    phase('unhook',.43);phase('out',.96);phase('rest',.43);
    fpRemember();
    fp.lift={from,to,steps,entry,exit,initial:{...q},car,z:car,door:0,open:0,idx:0,phase:'call',
      elapsed:0,t:0,total:steps.reduce((v,s)=>v+s.duration,0),yaw:fp.yaw,pitch:fp.pitch,free:false};
    fp.p.anim='idle';fp.safe={...q};fp.pose=null;fp.crouch=false;fp.crouchT=false;fp.useT=0;
    fp.auto=fp.mapGoal=fp.bankAim=fp.aim=fp.aimAt=fp.waitPick=fp.catchShow=null;
    fp.vz=0;fp.land=0;fp.fallZ=0;fp.offT=0;fp.air=false;fp.keys.clear();fp.fade=0;
    fp.mx=fp.my=null;
    g3.cancelHover?.();PP.sfx?.('pop');
    return true;
  }
  function liftRelease(arrive=false) {
    const r=fp?.lift;
    if(!r)return;
    // 退出、救援与换场景时绝不把半空坐标写入存档。
    const q=arrive||['unhook','out','rest'].includes(r.phase)?r.exit:r.phase==='call'?r.initial:r.entry;
    liftFloor=r.phase==='call'&&!arrive?liftFloor:q.lv;
    Object.assign(fp.q,q);
    fp.lift=null;fp.safe={...q};fp.okUV=[q.u,q.v,q.z];fp.vz=0;fp.spd=0;fp.bob=0;
    fp.air=false;fp.p.anim='idle';fp.keys.clear();fp.camZ=q.z;fp._cam=null;fp._camT=null;
    fp.aimT=-Infinity;fp.aim=null;fp.waitPick=null;fp.saveT=0;
    fpSync();fpRemember();
  }
  function liftStep(dt) {
    const r=fp.lift,L=F.LIFT,q=fp.q,z0=L.z[r.from],z1=L.z[r.to];
    const turn=Number(fp.keys.has('tr'))-Number(fp.keys.has('tl'));
    if(turn){fp.yaw+=dt*turn*2.4;r.free=true;}
    const lerp=(a,b,k)=>a+(b-a)*k;
    let left=Math.max(0,dt);
    while(r.idx<r.steps.length){
      const {id,duration}=r.steps[r.idx];
      r.phase=id;
      const step=Math.min(left,duration-r.t);
      r.elapsed+=step;r.t+=step;left-=step;
      const f=liftEase(Math.min(1,r.t/duration));
      const first=r.idx<4,stop=first?r.from:r.to;
      r.z=id==='call'?lerp(r.car,z0,f):id==='carry'?lerp(z0,z1,f):L.z[stop];
      r.door=id==='carry'||id==='call'?0:stop;
      r.open=id==='open'||id==='unhook'?f:id==='close'||id==='rest'?1-f:id==='in'||id==='out'?1:0;
      r.walk=id==='in'||id==='out'||id==='call'&&Math.hypot(r.initial.u-L.u,r.initial.v-L.v)>.12;
      if(id==='call'){
        q.u=lerp(r.initial.u,L.u,f);q.v=lerp(r.initial.v,L.v,f);q.z=lerp(r.initial.z,r.entry.z,f);
      }else if(id==='carry'){
        q.u=L.cu;q.v=L.cv;q.z=r.z;
        q.lv=1+Math.round((r.z-L.z[1])/(L.z[3]-L.z[1])*2);
      }else{
        const k=id==='open'||id==='rest'?0:id==='in'?f:id==='out'?1-f:1;
        const g=first?r.entry:r.exit;
        q.u=lerp(L.u,L.cu,k);q.v=lerp(L.v,L.cv,k);q.lv=stop;
        q.z=lerp(g.z,r.z,liftEase(U.clamp((k-.04)/.176,0,1)));
      }
      // 起步时把视线从铃铛抬到风景。只要自己转过头就不再引导镜头。
      if(!r.free){
        const t=liftEase(Math.min(1,r.elapsed/(r.steps[0].duration+1.25)));
        const da=L.yaw-r.yaw;
        fp.yaw=r.yaw+Math.atan2(Math.sin(da),Math.cos(da))*t;
        fp.pitch=lerp(r.pitch,-.137,t);
      }
      fp.p.anim=r.walk?'walk':'idle';
      if(r.walk)fp.bob+=step*7.9;
      if(r.t<duration-1e-8)break;
      if(id==='carry')PP.sfx?.('pop');
      r.idx++;r.t=0;
      if(r.idx===r.steps.length){liftRelease(true);return;}
      if(left<=1e-8)break;
    }
    fp.camZ=q.z;fp._cam=null;fp._camT=null;fpSync();
  }
  function liftStatus(ctx,x0,y0,w,h) {
    const r=fp.lift;
    const caption=r.phase==='call'&&r.car!==F.LIFT.z[r.from]?'候梯':
      ['out','unhook','rest'].includes(r.phase)?'抵达':r.phase==='carry'?(r.to>r.from?'上行':'下行'):'登篮';
    const scale=Math.min(1.17,Math.max(.85,h/730),(w-20)/235);
    ctx.save();ctx.translate(x0+w*.5,y0+h-43*scale);ctx.scale(scale,scale);
    ctx.font=mapFont(13,600);ctx.textAlign='left';ctx.textBaseline='middle';
    const text=caption+'  ·  '+F.NAME[r.to],wide=ctx.measureText(text).width+120,x=-wide*.5;
    mapRound(ctx,x,-18,wide,36,15);ctx.fillStyle='#183835ee';ctx.fill();
    ctx.strokeStyle='#dec389ba';ctx.lineWidth=1;ctx.stroke();
    ctx.fillStyle='#fff1cd';ctx.fillText(text,x+16,.5);
    const start=-x-84,span=65;
    ctx.fillStyle='#92a98b';ctx.fillRect(start,-.75,span,1.5);
    for(let j=0;j<3;j++){
      ctx.fillStyle='#f3d598';ctx.beginPath();ctx.arc(start+span*j*.5,0,2.63,0,2*Math.PI);ctx.fill();
    }
    const ratio=(r.z-F.LIFT.z[1])/(F.LIFT.z[3]-F.LIFT.z[1]);
    ctx.translate(start+span*ratio,0);ctx.rotate(Math.PI*.25);
    ctx.fillStyle='#fff8bd';ctx.fillRect(-4,-4,8,8);ctx.restore();
  }
  /* 古城之池（0.36）：唯一的入口。站在池边点水面 → 选「钓鱼」还是「下潜」；在水下游回池塘底下、浮到水面 → 按 E「上岸」 */
  // 入水时周围卷进空气，出水后余珠顺着视野边缘滑走。留出中央准星和水道。
  function waterCrossing(g,x,y,w,h,now){
    const deep=fp.swim,t=Math.max(0,now-fp.ripplesAt)/(deep?930:735);
    if(t>=1){fp.ripplesAt=0;return;}
    const s=Math.min(w,h)/550;
    g.save();
    for(let i=0;i<(deep?32:14);i++){
      const a=(i*.61803)%1,b=(i*.4671+.135)%1;
      const x0=x+(i%2?1:-1)*w*(.237+.235*a+.017*Math.sin(34*i+t*5))+.5*w;
      const y0=y+h*(b+(deep?.27-t*(.88+.51*a):-.046+(t*t)*(.16+.7*b)));
      if(y0<y+9||y0>y+h-9)continue;
      const r=s*(1.45+6*((i*.37263)%1))*(deep?.74+.34*t:1-.36*t);
      g.save();g.translate(x0,y0);
      g.scale(1,deep?.89+.165*Math.cos(i+t*14):1+t*.76);
      g.globalAlpha=Math.min(.79,(1-t)*1.44);
      g.strokeStyle='#14688773';g.lineWidth=Math.max(.6,r*.19);
      g.beginPath();g.arc(0,0,r,0,2*Math.PI);g.stroke();
      g.fillStyle='#8ad5d91f';g.fill();
      g.strokeStyle='#c0f3faac';g.lineWidth=Math.max(.5,r*.12);
      g.beginPath();g.arc(0,0,r*.9,.63,2.59);g.stroke();
      g.strokeStyle='#fcffed';g.lineCap='round';g.lineWidth=Math.max(.8,r*.22);
      g.beginPath();g.arc(0,0,r*.74,3.78,4.49);g.stroke();g.restore();
    }
    g.restore();
  }
  function pondOut() {
    const P0 = !destId() && PP.CITY && PP.CITY.POND, w = fp && waterAt(fp.q.u, fp.q.v);
    if (!P0 || !fp || !fp.swim || !w || !PP.CITY.inPond(fp.q.u, fp.q.v, -0.25) || fp.q.z + SWE < w.z - 1.9) return false;
    const cu = (P0.u0 + P0.u1) / 2;
    // 出口在池南侧的石阶；逐个检查完整站立空间，绝不兜底传进屋子或墙里。
    for (const dv of [1.6, 2.1, 2.6]) for (const du of [0, -0.75, 0.75, -1.5, 1.5]) {
      const u = cu + du, v = P0.v1 + dv, g = shoreAt(u, v, w); if (!g) continue;
      swimLand(u, v, g); fp.fade=0;fp.eyeH=null;fp.ripplesAt=performance.now(); fp.yaw = Math.PI / 2; fp.pitch = 0; fp._cam = null; fp.camZ = null;
      PP.ui.toast('爬上岸了，抖一抖身上的水', 1.6); return true;
    }
    PP.ui.toast('石阶出口暂时被挡住了，沿池边换个方向上岸', 2); return false;
  }
  function pondDive() { const P0 = PP.CITY && PP.CITY.POND; if (!P0 || !fp) return; withdrawRod(); fp.q.u = (P0.u0 + P0.u1) / 2 + 1.9; fp.q.v = (P0.v0 + P0.v1) / 2 + 2; fp.q.z = F.LAKE.z - SWE - 2; fp.q.lv = 1; fp.swim = fp.under = true; fp.air = fp.atPond = false; fp.pose = fp.auto = fp.mapGoal = null; fp.vz = -8; fp.pitch = -0.9; fp.eyeH=SWE;fp.fade=0;fp.ripplesAt=performance.now(); fp._cam = null; fp.camZ = null; fpSync(); PP.ui.toast('空格上浮，C 下潜，松手悬停。按 T 看档案，U 找池口', 3.2); }
  /* 加工工坊的工作台：列出能做的东西（缺什么就灰掉、写清楚差什么），点一下（或按数字键）就做 */
  function workshopPop(x, y) {
    const CR = PP.CRAFT; if (!CR) return; const e = E(), I = PP.econ.ITEMS;
    const el = document.createElement('div'); el.className = 'seedpick craftpick';
    el.innerHTML = `<div class="sp-head"><b>加工工坊</b><span class="muted">找鱼饵 · 做东西 · 柴 ${Math.round(fort().fuel)}</span></div><div class="sp-list"><button class="sp" data-souvenir="1"><b>旅行灯</b><small>选料 · 上釉 · 布置</small></button>${CR.FIND.filter((f) => f.where === 'work').map((f) => { const ls = CR.findLack(f); return `<button class="sp find" data-f="${f.id}" ${ls.length ? 'disabled' : ''} title="${esc(f.how)}"><img class="bico" src="${CR.iconURL(f.icon)}"><b>${esc(f.name)}</b><small>${ls.length ? esc(ls.join('、')) : '现在' + (PP.ECO ? ['很少', '不多', '挺多', '很多'][Math.min(3, Math.floor(PP.ECO.st().pop[f.pop] * 4))] : '')}</small><em>岛上找的</em></button>`; }).join('')}<button class="sp" data-garden="compost"><b>去菜园找蚯蚓</b><small>在堆肥箱翻土</small><em>前往四季菜园 ›</em></button>${CR.RECIPES.filter(r=>r.where!=='garden').map((r) => { const ls = CR.lack(r); const ok = Object.keys(r.out)[0]; return `<button class="sp" data-r="${r.id}" ${ls.length ? 'disabled' : ''} title="${esc(r.how)}">${/^bait_/.test(ok) ? `<img class="bico" src="${CR.iconURL(ok)}">` : `<span class="ico">${r.icon}</span>`}<b>${esc(r.name)}</b><small>${esc(CR.inText(r))}</small><em>→ ${esc(CR.outText(r))}</em>${ls.length ? `<small class="lack">还差：${esc(ls.join('、'))}</small>` : ''}</button>`; }).join('')}</div><div class="sp-foot">方向键选 · 回车做 · Esc 关　　背包里的鱼饵：${Object.keys(I).filter((k) => I[k].kind === 'bait' && e.bag[k]).map((k) => I[k].name + ' ' + e.bag[k]).join(' · ') || '还没有'}</div>`;
    el.addEventListener('click', (ev) => { const b = ev.target.closest('button.sp'); if (!b || b.disabled) return; if(b.dataset.souvenir){PP.hud.close();PP.SOUVENIR.open();popCheck();return;} if (b.dataset.garden) { PP.hud.close(); depart('garden','compost'); return; } if (b.dataset.f) { PP.hud && PP.hud.close(); const f = CR.FIND.find((q) => q.id === b.dataset.f), p2 = mainP(); if (fp) fp.work = { t0: performance.now(), dur: f.t * 1000, label: '正在' + f.name }; setTimeout(() => { const r2 = CR.findDo(f); if (r2) { if (p2) gain(p2, r2); else PP.ui.toast(r2, 2); } }, f.t * 1000); return; } const r = CR.RECIPES.find((q) => q.id === b.dataset.r); PP.hud && PP.hud.close(); if (!r) return;
      const p = mainP(); if (p) { p.tool = { k: 'work', t0: performance.now() }; } if (fp) fp.work = { t0: performance.now(), dur: r.t * 1000, label: '正在' + r.name };
      setTimeout(() => { if (p && p.tool && p.tool.k === 'work') p.tool = null; const mr = CR.make(r); if (mr) { const tx = typeof mr === 'string' ? mr : '做好了：' + CR.outText(r); if (p) gain(p, tx); else PP.ui.toast(tx, 2); } else PP.ui.toast('材料不够了', 1.4); }, r.t * 1000); });
    if (PP.hud) PP.hud.pop(el, { x, y }); popCheck();
  }
  /* 抛竿前选鱼饵：背包里有的鱼饵一个个列出来（写着哪些鱼爱吃），上次用的排第一；也能不挂饵（很难有鱼来） */
  /* ---------- 传送门（0.42）----------
     地球就是门的转盘：拖着转、点一个地方，再推门就到了；也可以「随便去哪儿」。去了的地方是一整块 3D 的土地，
     脚下有一扇同款的门，推开就回浮岛。 */
  /* 门和转盘的状态：地球转到选中的地方正对着来人；拉杆拉下去地球飞快地乱转、停下就是去处；门板慢慢推开 */
  const gs = { open: 0, openT: 0, opening: false, rot: 0, spinUntil: 0, leverT: 0, dOpenT: 0, dOpening: false, last: null };
  const gSel = () => { const k = S().gateSel; return PP.DEST && PP.DEST.B[k] ? k : 'forest'; };
  const GATE_FRONT = -12 * Math.PI / 180; // 旗尖面向吊桥通往门扉的步道
  function homeOpen(now){return gs.opening?U.clamp((now-gs.openT)/900,0,1):gs.openT?U.clamp(1-(now-gs.openT)/600,0,1):0;}
  function gateState(now) { const G2 = PP.GLOBE && PP.GLOBE.GEO, sel = gSel(), tgt = GATE_FRONT - ((G2 && G2[sel] ? G2[sel][1] : 0) * Math.PI / 180);
    if (now < gs.spinUntil) gs.rot += 0.35 * Math.min(1, (gs.spinUntil - now) / 800) + 0.02; else { const d = Math.atan2(Math.sin(tgt - gs.rot), Math.cos(tgt - gs.rot)); gs.rot += d * 0.08; }
    const o=homeOpen(now); gs.open = o; const lv = Math.max(0, 1 - Math.abs((now - gs.leverT) / 350 - 1)); return { sel, rot: gs.rot, open: o, lever: lv }; }
  function destOpen(now) { return gs.dOpening ? Math.min(1, (now - gs.dOpenT) / 900) : 0; }
  // 地球打开分组手册。拉杆保留随机路线，手动选择后旧计时器不再抢回选择。
  function globeNext() { gatePop(); }
  function leverPull() { clearTimeout(gs.spinTimer); const now = performance.now(), L2 = PP.DEST.LIST.filter((k) => k !== gSel()), pick = L2[Math.floor(Math.random() * L2.length)]; gs.leverT = now; gs.spinUntil = now + 2400; gs.spinTimer=setTimeout(() => { S().gateSel = pick; S().gateUsed=true; PP.save.soon(); PP.ui.toast(`地球慢慢停下来……停在了「${PP.DEST.N(pick)}」。推开门就过去`, 2.6); }, 2000); PP.ui.toast('哗啦——地球飞快地转起来了', 1.4); }
  function doorPush(home) {
    if(fp&&(home?gs.dOpening:gs.opening)){
      PP.ui.toast(gatePassage(destId()),1.45);
      return;
    }
    const now = performance.now(); if (home) { gs.dOpening = true; gs.dOpenT = now; } else { gs.opening = true; gs.openT = now; }
    portalPrepare(home ? null : gSel()); gs.last = null;
    if (!fp) {
      clearTimeout(gs.hopTimer);const from=destId(), target=home?null:gSel();
      gs.hopTimer=setTimeout(()=>{if(destId()===from && G.isle)travel(target);},1000);
    } else if(!guided())PP.ui.toast(home ? '门开了——走进门洞就回浮岛' : `门开了，穿过这道门，去「${PP.DEST.N(gSel())}」`, 2.2); }
  let windowActors=null,windowBatch=null,windowStamp=0,windowOwner;
  // 附近、开着、门后已有可绘制场景才发起第二视角。真实通行还要等碰撞网格就绪。
  function beyondGate(now){
    const src=destId(),target=src?null:gSel(),entry=portalOther;
    if(!PP.DOORWAY||!F.GATEI||!entry?.gpu||entry.id!==target||
        (src?destOpen(now):homeOpen(now))<=.05||fp?.under)return null;
    const from=portalFrame(src),to=portalFrame(target);
    return {from,to,pk:src?PP.DEST.PK.gate:F.PK.gate,key:entry.gpu.serial,
      frame:(cam,t,depth)=>{
        const opts=Object.assign(lightOpts(target),worldWater(target),{portLight:entry.vox}),meshes=[entry.gpu];
        if(entry.cpu?.fitting?.gpu)meshes.push(entry.cpu.fitting.gpu);
        // 门外居民和门内机械都使用独立流缓冲，镜面场景省略门扇，沿用主画面的铰链。
        if(windowOwner!==entry.gpu.serial||t-windowStamp>(depth<-8?110:35)){
          windowBatch=windowBatch||g3.actorBatch?.();
          const dm=target?PP.DEST.dyn(target,{schoolGPU:true,capturePet:windowBatch?.begin(),t:t/1000,
            lampsOff:lampMask(target),open:1,remote:true}):F.gateVista(gateState(now),windowBatch?.begin());
          windowActors=g3.upload(dm,windowActors,true);
          windowOwner=entry.gpu.serial;windowStamp=t;
        }
        if(windowActors)meshes.push(windowActors);
        return {meshes,options:opts};
      }
    };
  }
  function portalFrame(id) {
    if (id) { const p = PP.DEST.GATE; return {u:p.u, v:p.v, z:PP.DEST.surfZ(id,p.u,p.v-1.5), nx:0, ny:1}; }
    const g = F.GATEI, dx = g.door[0]-g.front[0], dy = g.door[1]-g.front[1], n = Math.hypot(dx,dy);
    return {u:g.door[0], v:g.door[1], z:g.z, nx:dx/n, ny:dy/n};
  }
  const portalLocal = (q, p) => ({depth:(q.u-p.u)*p.nx+(q.v-p.v)*p.ny, side:-(q.u-p.u)*p.ny+(q.v-p.v)*p.nx});
  /* 穿过门平面才换场景；靠近门不再突然被吸走，按住前进会沿同一个方向走出另一扇门。 */
  function doorWalk() {
    if (!fp || !F.GATEI || departure || document.querySelector?.('.routebook')) return;
    const id = destId(), p = portalFrame(id), at = portalLocal(fp.q,p), now = performance.now(), target = id ? null : gSel();
    if (Math.hypot(fp.q.u-p.u,fp.q.v-p.v) < 20) portalPrepare(target);
    const open = id ? gs.dOpening && now-gs.dOpenT>700 : gs.opening && now-gs.openT>700, previous = gs.last;
    if(PP.DOORWAY&&Math.abs(fp.q.z-p.z)<3&&Math.abs(at.side)<1.59&&at.depth>-1.8){
      const hit=PP.DOORWAY.clearance(at,previous?.id===id?previous:null,id?destOpen(now):homeOpen(now));
      if(hit){
        const u=p.u+p.nx*hit.depth-p.ny*hit.side,v=p.v+p.ny*hit.depth+p.nx*hit.side;
        if(!blocked(u,v,fp.q.z)){
          fp.q.u=u;fp.q.v=v;Object.assign(at,hit);fpSync();
        }
      }
    }
    gs.last = {id,depth:at.depth,side:at.side};
    if (!open && previous && previous.id===id && previous.depth<-.22 && at.depth>=-.22 && Math.abs(at.side)<1.15 && Math.abs(fp.q.z-p.z)<2.2) {
      fp.q.u -= p.nx*(at.depth+.24); fp.q.v -= p.ny*(at.depth+.24); gs.last.depth=-.24; fpSync(); return;
    }
    // 只把由正面跨过门槛的一步算作穿越。交换后已把另一端的深度设为负值，
    // 继续向前不会重复触发，而主动倒退可以立即原路折返。
    if(!open||at.depth<0||!previous||previous.id!==id||previous.depth>0)return;
    if(Math.abs(at.side)>.9||Math.abs(fp.q.z-p.z)>2.2){
      if(Math.abs(at.side)<1.42&&Math.abs(fp.q.z-p.z)<9.31){
        fp.q.u-=p.nx*(at.depth+.18);fp.q.v-=p.ny*(at.depth+.18);
        gs.last.depth=-.18;fpSync();
      }
      return;
    }
    const next = portalPrepare(target);
    if (!next.ready) { // 门后还在后台准备时，脚步留在门槛前，画面和转头照常。
      fp.q.u -= p.nx*(at.depth+.06); fp.q.v -= p.ny*(at.depth+.06); gs.last.depth=-.06; fpSync(); return;
    }
    travel(target, {frame:p, local:at});
  }
  let departure=null;
  function chooseRoute(id) {
    if(!PP.DEST.LIST.includes(id))return;
    clearTimeout(gs.spinTimer);clearTimeout(gs.hopTimer);gs.spinUntil=0;
    const s=S();s.gateSel=id;s.gateUsed=true;PP.save.soon();
    if(!G.isle){PP.setView('isle');sync();}
    gs.opening=false;gs.openT=performance.now()-900;gs.last=null;
    portalPrepare(id);
    if(!destId()&&!fp?.swim)depart(null,'gate');
    if(!guided())PP.ui.toast('已选'+PP.DEST.N(id)+' · 走到门前按 E 推开',2.3);
  }
  function depart(id,goal) {
    if(id && !PP.DEST.LIST.includes(id))return;
    if(!G.isle){PP.setView('isle');sync();}
    if(fedit&&!id&&goal?.lamp&&!destId())return placeVoyage(goal.lamp,goal.room);
    if(fedit)furnEdit(false);
    if(!G.isle || !mainP()){PP.ui.toast('等伙伴回到城堡再一起出发',2);return;}
    if(fp){fp.keys.clear();fp.auto=null;fp.mapGoal=null;fp.work=null;PP.coffeeSound.stop();}
    bigMap=null;fpMenu=false;
    const from=destId(), trip=departure={from,id};
    const tick=()=>{
      if(departure!==trip)return;
      if(!G.isle || destId()!==from || !mainP()){departure=null;return;}
      // 打开一间房布置时，不必先装载整座城堡、海底遗城和全岛碰撞，再一帧内清掉。
      const editHome=!id&&(goal?.lamp||goal==='furn');
      if(editHome&&fp)fpStop(true);
      if(from!==id&&editHome){
        travel(null,null,true);
      }else if(from!==id){
        const next=portalPrepare(id);
        if(next.error){departure=null;PP.ui.toast('这条路线暂时没有接通，请重新选一次',2);return;}
        if(!next.ready){setTimeout(tick,16);return;}
        travel(id);
      }
      departure=null;
      if(!id&&goal?.lamp){if(fp)fpStop(true);return placeVoyage(goal.lamp,goal.room);}
      if(!fp && (id || !['furn','cook'].includes(goal)))fpStart();
      if(fp&&!id&&goal==='home'){
        if(!G.save.flags.homeWalk){
          G.save.flags.homeWalk=true;PP.save.soon();
          if(!guided())PP.ui.toast('欢迎回家　·　Tab 找房间　G 出门　N 生活手记',3.8);
        }
      }
      else if(fp&&!id&&goal?.visit){
        const pr=props().find(p=>p.f===goal.visit&&p.do==='voyage');
        if(pr)fp.mapGoal={id:null,lv:pr.at[2],exhibit:pr};
        else PP.ui.toast('这盏灯已经收好，可以在布置里重新摆放。',2);
      }
      else if(fp && goal==='gate')walkAddress(gateAddress());
      else if(fp && goal?.site)countryGo(goal.site);
      else if(!id && goal==='furn'){if(fp)fpStop(true);furnEdit(true);}
      else if(!id && goal==='cook'){if(fp)fpStop(true);questGo('cook');}
      else if(fp && !id && goal==='workshop'){
        const w=F.WORKSHOP;
        walkAddress({u:w.u,v:w.v+1.8,yaw:Math.atan2(w.bench[1]-w.v-1.8,w.bench[0]-w.u),name:'城堡工坊',hint:'靠近工作台按 E 加工'});
      }
      else if(fp && !id && goal==='fish')walkAddress(PP.ANGLING.bankList(null)[0]);
      else if(fp && id==='brook' && goal?.address)walkAddress(PP.BROOK.sites.find(s=>s.pk===goal.address)||PP.BROOK.spots.find(s=>s.id===goal.address));
      else if(fp && id==='metro' && goal?.address)walkAddress(PP.METRO3D.find(goal.address));
      else if(fp && goal==='coffeeHome')coffeeGo();
      else if(fp && goal==='learn')fp.mapGoal={id,u:PP.DEST.landmark(id).u,v:PP.DEST.landmark(id).v+1.5,lv:1,learn:true};
      else if(fp && goal)countryGo(PP.COUNTRY.suggest(id,goal));
    };
    clearTimeout(gs.spinTimer);clearTimeout(gs.hopTimer);gs.spinUntil=0;
    // 手册捷径也走同一套预载，交换前保留眼前画面。
    tick();
  }
  function gatePop() {
    if(!PP.hud || document.querySelector('.routebook'))return;
    departure=null;
    if(fp){fp.keys.clear();fp.auto=null;fp.mapGoal=null;fpMenu=false;bigMap=null;fpBar();}
    PP.ROUTES.open({current:destId(),selected:S().gateSel,go:depart,choose:chooseRoute,preview:id=>{PP.HORIZON?.prepare(id);PP.PET3DM?.warm?.(mainP(),id);}});
    popCheck();
  }
  function travel(id, crossing = null, editHome = false) {
    id = id || null;
    const s = S(), from = destId(); if (id === from || (id && !Object.hasOwn(PP.DEST.B,id))) return;
    liftRelease();
    departure=null;clearTimeout(gs.hopTimer);clearTimeout(gs.spinTimer);gs.spinUntil=0;
    PP.coffeeSound?.stop();
    if(fp && !from)fpRemember();
    if(fp){withdrawRod();fp.tracks=null;fp.catchShow=null;fp.work=null;fp.glide=false;fp.pose=null;fp.crouch=false;fp.crouchT=false;bigMap=null;}
    if(parkedCastle){g3.release(parkedCastle.gpu);parkedCastle=null;}
    const oldScene = meshes.main, oldVox = oldScene && vox && vox.m===oldScene.cpu ? vox : null;
    const previous = oldScene ? {id:from, key:oldScene.key, cpu:oldScene.cpu, gpu:oldScene.gpu, vox:oldVox, ready:!!oldVox, nav:navC} : null;
    const editing=editHome&&!fp&&!id&&!crossing;
    if(editing){
      clearOther();
      stagedHome=null;
    }
    const next = editing?null:portalPrepare(id, true), now = performance.now();
    if(from==='metro'){PP.HARBOR?.reset();PP.HARBOR3D?.reset();}
    if(from==='coffee')PP.COFFEE_GARDEN?.release?.();
    s.dest = id; s.gateSel = id || from; s.gateUsed=true; PP.save.soon(); cut = null; focus = null;
    aquaV = null; aquaView = null; if (F.aquaReset) F.aquaReset(); // 不让旧水生态的闭包额外保留已淘汰的整份主岛网格。
    meshes.main = next?{key:next.key, cpu:next.cpu, gpu:next.gpu}:null; vox = next?.vox||null; voxB = null; voxSent = null;
    navC = next?.nav && next.nav.V===vox ? next.nav : null; navB = null; if(fp)fp.mapGoal=null;
    portalOther = previous; cells = {}; bndC = null;
    gs.opening = !id && !!crossing; gs.dOpening = !!id && !!crossing; gs.openT = gs.dOpenT = now-1000; gs.open = gs.opening ? 1 : 0; gs.last = null;
    const nm = id ? PP.DEST.N(id) : '浮岛';
    if(!fp && !id && from) {
      const g=F.GATEI;
      s.fpLast={u:g.front[0],v:g.front[1],lv:1,z:g.z,yaw:55*Math.PI/180,pitch:0,t:Date.now()};
      const p=mainP();if(p)setIp(p,...g.front,1);
    }
    if (fp) { let q; const oldZ=fp.q.z, oldPitch=fp.pitch, oldCamOffset=fp.camZ==null?0:fp.camZ-oldZ, wasAir=fp.air, oldVz=fp.vz;
      if (crossing) { const to=portalFrame(id), side=U.clamp(crossing.local.side,-.9,.9), depth=Math.max(.005,crossing.local.depth);
        q={u:to.u-to.nx*depth+to.ny*side, v:to.v-to.ny*depth-to.nx*side, lv:1, z:to.z};
        fp.yaw += Math.atan2(-to.ny,-to.nx)-Math.atan2(crossing.frame.ny,crossing.frame.nx);
      } else if (id) { const sp=PP.DEST.spawn(id); q = { u: sp.u, v: sp.v, lv: 1, z: PP.DEST.surfZ(id, sp.u, sp.v) }; fp.yaw = sp.yaw; } else { const G2 = F.GATEI; q = { u: G2.front[0], v: G2.front[1], lv: 1, z: G2.z }; fp.yaw = Math.atan2(-Math.sin(235 * Math.PI / 180), -Math.cos(235 * Math.PI / 180)); }
      // 传送后先用新场景的模型确认落脚点，门亭石柱/台阶不能把玩家卡住。
      let arrival = null;
      for (let r = 0; r <= 2.4 && !arrival; r += 0.4) for (let i = 0; i < (r ? 16 : 1) && !arrival; i++) {
        const a = i * Math.PI / 8, u = q.u + Math.cos(a) * r, v = q.v + Math.sin(a) * r, g = surf(u, v, q.z + 2.1);
        if (isFinite(g.z) && g.z >= q.z - 2 && !bodyHits(u, v, g.z, BODYH)) arrival = { u, v, z: g.z, lv: id ? 1 : g.lv };
      }
      if (arrival) q = arrival;
      if (crossing && wasAir) { const dz=U.clamp(oldZ-crossing.frame.z,0,1.2); if(!bodyHits(q.u,q.v,q.z+dz,BODYH))q.z+=dz; }
      fp._channel=fp.beacon=fp.bank=fp.bankAim=null;fp.ripplesAt=0;
      fp.walkDeer=fp.through=null;
      Object.assign(fp.q, q); fp.safe = Object.assign({}, q); fp.okUV = [q.u, q.v]; fp.air = !!(crossing&&wasAir); fp.vz = crossing&&wasAir?oldVz:0; fp.swim = false; fp.under = false; fp.atPond = false; fp.auto = null;
      fp.pitch = crossing?oldPitch:0; fp.camZ = crossing?q.z+oldCamOffset:null; fp.fade = 0; fp._roomK = null; fp.roomPop = null;
      fp.aim=null;fp.aimAt=null;fp.waitPick=null;fp.aimT=-Infinity;g3.cancelHover?.(); fp._cam = null; fp._camT = null; fp._lastYaw = fp.yaw; fp._lastPit = fp.pitch;
      const frame=portalFrame(id); gs.last={id,...portalLocal(q,frame)}; fpSync(); }
    if(id==='metro')PP.METRO?.tick();
    PP.journal?.note('visit',{place:id||'castle',pet:fp?.p||mainP()});
    // 实走过门时保持取景连续。手册的有目标行程由目的地栏显示下一步。
    if(!crossing){
      const arrival=id==='metro'?'澄湾市 · 按 Tab 选店':id==='brook'?'溪湾钓场 · 面向水面按 L':id?nm+' · Tab 查看地图':'回到浮岛';
      PP.ui.toast(arrival,1.85);
    }
    if (PP.ECO && id) PP.ECO.note(`推开传送门去了一趟${nm}`);
    try { if (PP.CIV && id) PP.CIV.st().seenAt = { id, t: Date.now() }; } catch (e) {}
    camChanged();
  }
  // 同一地有多种手艺时，优先展示还没学过的那一门。停留观察和走访用同一个知识库。
  function localLesson(id){return PP.ROUTES.lesson(id)?.key;}
  function lmkUse(){
    const id=destId(),C=PP.CIV;
    if(!id||!C)return;
    const k=localLesson(id),K=C.KNOW[k];
    if(!K)return;
    PP.journal?.note('landmark',{place:id,id:k,pet:fp?.p||mainP()});
    PP.LIFE?.takeSeed?.(id);
    if(C.has(k))return PP.ui.toast('「'+K.name+'」你已经学会了 · '+K.does,2.4);
    if(!C.learn(k))return;
    const p=mainP();if(p)gain(p,'学会了「'+K.name+'」');
    if(k==='salt'){ PP.econ.give('salt',3);PP.ui.toast('当地人还送了你三包盐',2); }
    const next=localLesson(id);
    if(next!==k&&!C.has(next))PP.ui.toast('学会了「'+K.name+'」，再交谈还能学「'+C.KNOW[next].name+'」。',3);
  }
  function pondPop(x, y) {
    const el = document.createElement('div'); el.className = 'seedpick';
    const CR = PP.CRAFT, tr = CR && CR.trap(), th = tr ? (Date.now() - tr.t) / 3600000 : 0, F2 = CR ? CR.FIND.filter((f) => f.where === 'pond') : [];
    el.innerHTML = `<div class="sp-head"><b>古城之池</b><span class="muted">池边找鱼饵</span></div><div class="sp-list"><button class="sp" data-a="fish">🎣<b>钓鱼</b><small>先选鱼饵</small></button><button class="sp" data-a="dive">🤿<b>下潜</b><small>水下古城</small></button>${F2.map((f) => { const ls = CR.findLack(f); return `<button class="sp" data-f="${f.id}" ${ls.length ? 'disabled' : ''} title="${esc(f.how)}"><img class="bico" src="${CR.iconURL(f.icon)}"><b>${esc(f.name)}</b><small>${ls.length ? esc(ls.join('、')) : '现在' + (PP.ECO ? ['很少', '不多', '挺多', '很多'][Math.min(3, Math.floor(PP.ECO.st().pop[f.pop] * 4))] : '')}</small></button>`; }).join('')}<button class="sp" data-a="trap" title="${esc(CR ? CR.SHRIMP.how : '')}"><img class="bico" src="${CR ? CR.iconURL('bait_shrimp') : ''}"><b>${tr ? '收虾笼' : '放虾笼'}</b><small>${tr ? '放了 ' + (th < 1 ? Math.round(th * 60) + ' 分钟' : th.toFixed(1) + ' 小时') : '过几个小时来收'}</small></button></div>`;
    el.addEventListener('click', (ev) => { const b = ev.target.closest('button.sp'); if (!b || b.disabled) return; PP.hud && PP.hud.close(); const p = mainP();
      if (b.dataset.f) { const f = CR.FIND.find((q) => q.id === b.dataset.f); if (fp) fp.work = { t0: performance.now(), dur: f.t * 1000, label: '正在' + f.name }; setTimeout(() => { const r = CR.findDo(f); if (r) { if (p) gain(p, r); else PP.ui.toast(r, 2); } }, f.t * 1000); return; }
      if (b.dataset.a === 'trap') { if (!CR.trap()) { CR.trapSet(); PP.ui.toast('虾笼放进池子里了，挂了点菜叶——过几个小时再来收', 2.4); } else { const r = CR.trapGet(); PP.ui.toast(r.n ? `收虾笼：小河虾 ×${r.n}` : '笼子放得太短，还没有虾进去', 2.2); } return; }
      if (b.dataset.a === 'fish') fpFish(); else pondDive(); });
    if (PP.hud) PP.hud.pop(el, { x, y }); popCheck();
  }
  function fpUse(at) {
    if(fp.lift||fp.work?.cafeJob||bigMap||fpMenu)return;
    if(fp.catchShow){const active=performance.now()-fp.catchShow.t<3000;fp.catchShow=null;fp.aimT=-Infinity;if(active)return;}
    fp.useT = performance.now();
    const x = at ? at[0] - L.vx0 : L.vw / 2, y = at ? at[1] - L.vy0 : L.vh / 2;
    if (fp.fish) { fpFish(); return; } // 正在钓鱼：点哪儿都是收竿（随时都能收）
    if (fp.swim && fp.atPond && pondOut()) return;
    { const o = aimPet(L.vx0 + x, L.vy0 + y); if (o) { foodPop(o, L.vx0 + x, L.vy0 + y); return; } }
    const h = liftTarget(x,y,fpPick(x, y));
    if (fp.swim && (!h || h.k !== 'relic'&&h.k!=='archive'&&!(h.k==='harbor'&&h.pk===7422))) { PP.ui.toast(destId() ? '空格上浮，向浅岸游。按住 I 可以跟游上岸。' : '朝透光的方形池口游，浮到水面后按 E 上岸', 2); return; }
    const error = fpRange(h);
    if (error) { PP.ui.toast(error,1.4); return; }
    if (h && h.k === 'fish') { pondPop(at ? at[0] : L.vx0 + x, at ? at[1] : L.vy0 + y); return; } // 对着池塘点一下：钓鱼还是下潜
    if(!h&&destId()){const site=castAt(x,y);if(site)return fpFish(site);}
    if(!h&&!at&&fp.cup)return coffeeSip();
    if (!h) { if (!at) PP.ui.toast(fp.swim ? (destId() ? '按住空格浮到水面，再朝浅岸游就能上岸' : '朝透光的方形池口游，浮到水面后按 E 上岸') : '准星对着能用的东西（床、椅子、花盆、鱼塘……）再按 E', 2); return; }
    if(h.k==='archive')return archiveBook(true);
    if(h.k==='rest')return parkSeat(h);
    if (h.k === 'relic') { relicGet(h.r); return; }
    if (h.k === 'gate') { if(S().gateSel)doorPush(false);else gatePop();return; } if (h.k === 'globe') { globeNext(); return; } if (h.k === 'lever') { leverPull(); return; }
    if(h.k==='tackle')return tackleUse(h);
    if(h.k==='harbor')return harborUse(h);
    if(h.k==='resident')return observe(h);
    if (h.k==='country')return countryUse(h,L.vx0+x,L.vy0+y);
    if (h.k === 'trail') return useTrail(h);
    if (h.k === 'dgate') { doorPush(true); return; }
    if (h.k === 'lmk') { lmkUse(); return; }
    if (h.k === 'workshop') { workshopPop(at ? at[0] : L.vx0 + x, at ? at[1] : L.vy0 + y); return; }
    if (h.k === 'shrine') { shrinePop(at ? at[0] : L.vx0 + x, at ? at[1] : L.vy0 + y); return; }
    if (h.k === 'lift') { liftPop(h.lv, at ? at[0] : L.vx0 + x, at ? at[1] : L.vy0 + y); return; }
    if (h.k === 'switch') { toggleLight(h.i); return; }
    fp.auto = null; fpSync(); h.isle = true; PP.fpAllow = true; try { click(h, at ? at[0] : L.vx0 + x, at ? at[1] : L.vy0 + y); } finally { PP.fpAllow = false; }
  }
  // ---- 地图：右上角小地图（点一下打开大地图）；大地图上点哪儿，主角自己走过去 ----
  // 底图直接读取城堡布局，与逐步构建的可行走体素网格独立。四层共用固定坐标系。
  const cityNames={cath:'大教堂',hall:'市政厅',keep:'领主楼',mkt:'集市',clock:'钟塔',obs:'天文台',bridge:'石桥',gate:'城门'};
  // 海图标记来自建模坐标，路径按水下的通行空间重算。玩家可随时不跟随。
  function seaRoute(now=performance.now()){
    if(!fp?.beacon||!fp.under||destId())return null;
    return PP.CHANNELS?.current(fp,aquaCollision(),now);
  }
  function setBeacon(site){
    if(!fp||destId())return;
    fp.keys.delete('pilot');fp.relicShow=null;
    fp.beacon=fp.beacon===site?null:site;fp._channel=null;
    fp._beaconNotice?.();
    fp._beaconNotice=null;
    if(!fp.swim||!fp.beacon)fp._beaconNotice=PP.ui.toast(fp.beacon?'已标记'+site.t+'，入水后跟随罗盘':'已取消标记',1.65,true);
  }
  function archiveBook(chart,selected){
    if(!G.isle||destId()||!PP.ARCHIVE)return;
    if(fp){
      lookFree();fpMenu=false;bigMap=null;fp.keys.clear();fp.auto=null;fp.mapGoal=null;
      if(fp.swim)fp.vz=0;
      fp.mx=fp.my=null;fp.relicShow=null;fpBar();
    }
    if(chart){
      PP.ARCHIVE.remember();
      if(fp.beacon===PP.CITY.ARCHIVE){fp.beacon=null;fp._channel=null;}
    }
    PP.ARCHIVE.open({swim:!!fp?.swim,current:fp?.beacon,selected:selected||fp?.beacon?.relic?.id,display:arrangeRelic,editing:fedit,
      visit(id){
        if(fedit||fp?.swim||!G.isle||destId())return;
        const pr=props().find(p=>p.do==='exhibit'&&p.f===PP.EXHIBIT.stamp(id));
        if(!pr)return;
        if(!fp)fpStart();
        if(!fp)return;
        fp.auto=null;
        fp.mapGoal={id:null,lv:pr.at[2],exhibit:pr};
      },
      follow(site){
        if(!G.isle||destId()||fedit)return;
        if(!fp)fpStart();
        if(!fp)return;
        setBeacon(site);
        if(!fp.swim&&fp.beacon){
          const p=PP.CITY.POND;
          walkAddress({u:(p.u0+p.u1)*.5,v:p.v1+1.6,yaw:-Math.PI/2,pitch:-.659,name:'古城之池',hint:'按 E 选择下潜'});
        }
      }
    });
  }
  let seaSites;
  function chartSites(){
    if(seaSites)return seaSites;
    const C=PP.CITY;
    const landmarks=Object.entries(cityNames).map(([key,t])=>{
      const [u,v]=C.lm(key);return {key,t,u,v};
    });
    const temples=C.TEMPLES.map(([u,v],i)=>({key:'temple'+i,u,v,t:'柱廊神殿 '+(i+1)}));
    return seaSites=[{...C.ROTUNDA,key:'exit',t:'圆殿出口'},...landmarks,...temples];
  }
  const chartGlyph={
    exit:'M0 7V-7M-6 -1L0 -7L6 -1M-7 7Q-4 4 0 7T7 7',
    cath:'M-7 7V-1L-4 -5V0L0 -9L4 0V-5L7 -1V7ZM-2 7V3Q0 0 2 3V7',
    hall:'M-8 -2L0 -8L8 -2ZM-6 0V5M-2 0V5M2 0V5M6 0V5M-8 7H8',
    keep:'M-7 7V-6H-4V-3H-1V-6H2V-3H5V-6H7V7ZM-2 7V3Q0 0 2 3V7',
    mkt:'M-8 0L-5 -6H5L8 0Q6 3 4 0Q2 3 0 0Q-2 3 -4 0Q-6 3 -8 0M-6 2V7H6V2M-1 7V3H3V7',
    clock:'M-5 7V-4L0 -9L5 -4V7ZM0 -3A3 3 0 1 0 .1 -3M0 -1V0L1 1',
    obs:'M-7 1A7 7 0 0 1 7 1ZM-6 1V7H6V1M3 -5L7 -9M5 -10L8 -7',
    bridge:'M-8 6V-2Q0 -7 8 -2V6H5Q0 -5 -5 6ZM-8 -6V-2M8 -6V-2',
    gate:'M-7 7V-6H7V7H3V1A3 3 0 0 0 -3 1V7ZM-8 -8H8'
  };
  const chartIcons=new Map();
  function drawSeaSites(ctx,X,Y,sc,big){
    const hits=[],sites=chartSites(),size=big?U.clamp(sc*1.45,8,15):3;
    ctx.save();ctx.lineCap='round';ctx.lineJoin='round';
    for(const p of sites){
      const px=X(p.u),py=Y(p.v),active=fp.beacon===p;
      const r=p.key.startsWith('temple')?size*.72:size;
      ctx.save();ctx.translate(px,py);
      if(active){
        ctx.beginPath();ctx.arc(0,0,r+4,0,2*Math.PI);ctx.strokeStyle='#ffbe60';ctx.lineWidth=2.5;ctx.stroke();
      }
      ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);
      ctx.fillStyle=active?'#ffa95c':p.key==='exit'?'#9af4d7':'#f8e4b7';ctx.fill();
      ctx.strokeStyle='#203f50';ctx.lineWidth=big?1.6:1;ctx.stroke();
      if(big){
        const key=chartGlyph[p.key]?p.key:'hall';
        if(!chartIcons.has(key))chartIcons.set(key,new Path2D(chartGlyph[key]));
        ctx.scale(r/12,r/12);ctx.stroke(chartIcons.get(key));
      }
      ctx.restore();hits.push({p,px,py,r});
    }
    ctx.restore();return hits;
  }
  const chartLevel=()=>!destId() && fp.under ? 0 : fp.q.lv;
  const shoreLabels=id=>(PP.ANGLING?.bankList?.(id)||[]).map(address=>({...address,t:address.name,address,kind:'fish'}));
  const mapLabels = (lv) => {
    const out = lv===1?shoreLabels(null):[];
    for (const r of ROOMS) { if (r.lv !== lv) continue; const c = r.c ? [r.c[0], r.c[1]] : r.rot ? F.toW(r, (r.r[0] + r.r[2]) / 2, (r.r[1] + r.r[3]) / 2) : [(r.r[0] + r.r[2]) / 2, (r.r[1] + r.r[3]) / 2]; out.push({ u: c[0], v: c[1], t: r.nm || r.name || '',room:r.id,hut:r.hut }); }
    if(lv>=1){
      const ramp=F.RAMPS.find(q=>q.spiral&&(q.a===lv||q.b===lv));
      if(ramp){
        const [u,v]=ramp.a===lv?ramp.doorA:ramp.doorB;
        out.push({u,v,t:'树心楼梯',kind:'stair',labelU:ramp.cu,labelV:ramp.cv});
      }
      if(F.LIFT)out.push({u:F.LIFT.u,v:F.LIFT.v,t:'吊篮',kind:'lift'});
      if(lv===2&&F.RM.store?.c){const [u,v]=F.RM.store.c;out.push({u,v,t:'地窖露台'});}
    }
    for(const q of F.MODS){
      if(q.lv!==lv||!q.name||q.kind==='court'||out.some(p=>p.t===q.name))continue;
      const [l,t,r,b]=q.r,site=F.FIX.find(f=>f.room===q.id&&f.lv===lv);
      const [u,v]=site?.at||(q.id==='dock'?[24,49.52]:[(l+r)/2,(t+b)/2]);
      out.push({u,v,t:q.name,soft:1,outdoor:true});
    }
    return out;
  };
  function mapRound(ctx, x, y, w, h, r = 10) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
  const mapFont = (size, weight = 500) => `${weight} ${Math.round(size)}px "Segoe UI", "Microsoft YaHei", sans-serif`;
  const atlasNames={cabin:'林间木屋',jars:'陶罐棚',strips:'晾晒架',cistern:'蓄水池',pots:'陶器摊',barn:'谷仓',hatch:'孵化场',saltpan:'盐田',drying:'晒场',mill:'水磨坊',kiln:'窑炉',icehouse:'冰屋',tower:'高塔',logs:'木料场'};
  const landmarkName=id=>({metro:'澄湾公所',brook:'听瀑亭',farm:'风车磨坊',garden:'拱顶育苗房',orchard:'蜂蜜亭',pasture:'牧草谷仓',coffee:'山间品鉴屋'})[id] || (id==='snow'?'雪地茶屋':id==='antarctic'?'南极观测站':atlasNames[PP.DEST.B[id].lmk]);
  function atlasScene(ctx,id,X,Y,sc,big,lv,baked) {
    ctx.save();
    ctx.lineJoin='round';ctx.lineCap='round';
    const dot=(x,y,r,col)=>{ctx.fillStyle=col;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill()};
    const path=(points,col,width)=>{ctx.beginPath();for(const [i,p] of points.entries())i?ctx.lineTo(...p):ctx.moveTo(...p);if(width){ctx.strokeStyle=col;ctx.lineWidth=width;ctx.stroke()}else{ctx.closePath();ctx.fillStyle=col;ctx.fill()}};
    if(id){
      PP.CHART.scene(ctx,id,X,Y,sc,big,lampMask(),baked);
    }else if(lv>0&&!baked){
      const cx=X(24),cy=Y(24);
      for(const [radius,width,col] of [[9.6,3.1,'#977859'],[9.6,2.65,'#ddbf8e'],[9.6,.16,'#a7895a']]){
        ctx.beginPath();ctx.arc(cx,cy,radius*sc,0,Math.PI*2);ctx.lineWidth=width*sc;ctx.strokeStyle=col;ctx.stroke();
      }
      for(let i=0;i<48;i++){
        const a=i*Math.PI/24,at=r=>[cx+Math.cos(a)*r*sc,cy+Math.sin(a)*r*sc];
        path([at(8.3),at(10.85)],'#b5976d',.65);
      }
      dot(cx,cy,8*sc,'#7b9065');dot(cx,cy,6.6*sc,'#9eb478');
      for(const room of ROOMS.filter(r=>r.c&&r.lv===lv&&r.pod)){
        const x=X(room.c[0]),y=Y(room.c[1]),a=room.deg*Math.PI/180;
        path([[cx+9.6*sc*Math.cos(a),cy+9.6*sc*Math.sin(a)],[x,y]],'#efd3a6',2.8*sc);
      }
    }
    ctx.restore();
  }
  function drawMap(ctx, x, y, w, h, lv, big) {
    const destination = destId();
    const city=!destination&&lv===0&&PP.CITY;
    const A=PP.ATLAS, art=A.warm(destination,lv);
    const md=destination&&art?.failed?PP.CHART.plate(destination):null;
    const [u0,v0,u1,v1]=A.area(destination,lv);
    const fit=Math.min(w/(u1-u0),h/(v1-v0));
    const sc=big?fit*(bigMap?.z||1):Math.min(w,h)/41.5;
    let cu=(u0+u1)/2,cv=(v0+v1)/2;
    if(big&&bigMap?.z>1){
      if(bigMap.anchor){
        const a=bigMap.anchor;
        bigMap.cu=a.u-(a.x-x-w/2)/sc;bigMap.cv=a.v-(a.y-y-h/2)/sc;bigMap.anchor=null;
      }
      // 展开阅读区后，仍让指针下的地物停在原来的屏幕位置。边界至少保留四分之一视野。
      const rad=(a,b,d)=>-Math.min((b-a)*.29,d*.25/sc);
      const u=rad(u0,u1,w),v=rad(v0,v1,h);
      cu=U.clamp(bigMap.cu??fp.q.u,u0+u,u1-u);
      cv=U.clamp(bigMap.cv??fp.q.v,v0+v,v1-v);
    }else if(!big){
      const d=Math.hypot(fp.q.u-cu,fp.q.v-cv)||1,k=Math.min(.36,8.4/d);
      cu=fp.q.u+(cu-fp.q.u)*k;
      cv=fp.q.v+(cv-fp.q.v)*k;
    }
    const X=u=>x+w/2+(u-cu)*sc,Y=v=>y+h/2+(v-cv)*sc;
    const view={X,Y,sc,cu,cv,x,y,w,h,s:sc,id:destination,full:big,sea:!!city,labels:[],fov:fpFov(),baked:!!art?.loaded};
    ctx.save();
    if(big)mapRound(ctx,x,y,w,h,13);
    else{ctx.beginPath();ctx.arc(x+w/2,y+h/2,w/2,0,Math.PI*2);}
    ctx.clip();A.base(ctx,x,y,w,h,!!city,big,cu,cv,sc);
    const ib=md?.imgBox,drawLayer=L2=>{
      if (!destination && L2 === 1 && PP.CITY) {
        const city=PP.CITY, center=city.CEN;
        ctx.beginPath();
        for(let i=0;i<=180;i++){const a=i/180*Math.PI*2,r=city.rimR(a),u=center[0]+Math.cos(a)*r,v=center[1]+Math.sin(a)*r;i?ctx.lineTo(X(u),Y(v)):ctx.moveTo(X(u),Y(v));}
        ctx.closePath();ctx.fillStyle='#c4d1ad';ctx.fill();ctx.strokeStyle='#a3b58b';ctx.lineWidth=1.5;ctx.stroke();
        const gate=F.GATEI;
        if(gate){const dx=gate.c[0]-center[0],dy=gate.c[1]-center[1],d=Math.hypot(dx,dy),r=city.rimR(Math.atan2(dy,dx));ctx.beginPath();ctx.moveTo(X(center[0]+dx/d*r),Y(center[1]+dy/d*r));ctx.lineTo(X(gate.c[0]),Y(gate.c[1]));ctx.strokeStyle='#b8a887';ctx.lineWidth=2.2*sc;ctx.stroke();ctx.beginPath();ctx.arc(X(gate.c[0]),Y(gate.c[1]),gate.r*sc,0,Math.PI*2);ctx.fillStyle='#d0d9b8';ctx.fill();ctx.strokeStyle='#a3b58b';ctx.lineWidth=1.2;ctx.stroke();}
        return;
      }
      if(!destination){
        if(L2===0 && city){
          const [u,v]=city.CEN, cx=X(u),cy=Y(v);
          const ocean=ctx.createRadialGradient(cx,cy,0,cx,cy,city.RB*sc);
          ocean.addColorStop(0,'#499e9e');ocean.addColorStop(.75,'#236379');ocean.addColorStop(1,'#21475e');
          ctx.beginPath();
          for(let i=0;i<=128;i++){
            const a=i*Math.PI/64,r=city.basR(a)*sc;
            ctx.lineTo(cx+Math.cos(a)*r,cy+Math.sin(a)*r);
          }
          ctx.closePath();ctx.fillStyle=ocean;ctx.fill();ctx.strokeStyle='#8abdb6';ctx.lineWidth=2;ctx.stroke();
          ctx.strokeStyle='#81bdbb78';ctx.lineWidth=sc*1.25;ctx.beginPath();ctx.arc(cx,cy,19*sc,0,Math.PI*2);ctx.stroke();
          for(const a of city.STREETS){
            ctx.beginPath();ctx.moveTo(cx,cy);ctx.lineTo(cx+Math.cos(a)*25*sc,cy+Math.sin(a)*25*sc);ctx.stroke();
          }
          ctx.beginPath();ctx.arc(cx,cy,10*sc,0,Math.PI*2);ctx.fillStyle='#387f87';ctx.fill();
          // 水下栖息地取实景坐标，在环道与街区之间保留方向参照。
          if(big)for(const home of city.HOMES){
            if(!Number.isFinite(home.u+home.v))continue;
            ctx.beginPath();ctx.arc(X(home.u),Y(home.v),sc*.27,0,Math.PI*2);ctx.fillStyle='#d4f4df9c';ctx.fill();
          }
          for(let i=0;i<3;i++){
            ctx.beginPath();ctx.arc(cx,cy,sc*(3.6+i*2),0,Math.PI*2);ctx.lineWidth=1;ctx.strokeStyle='#518884';ctx.stroke();
          }
          for(let j=0;j<16;j++){
            const a=j*Math.PI/8;
            ctx.beginPath();ctx.moveTo(cx+Math.cos(a)*3.6*sc,cy+Math.sin(a)*3.6*sc);ctx.lineTo(cx+Math.cos(a)*7.6*sc,cy+Math.sin(a)*7.6*sc);
            ctx.strokeStyle='#c2e5d4';ctx.stroke();
          }
          if(big){
            ctx.save();ctx.translate(cx,cy);ctx.strokeStyle='#9edddc66';ctx.lineWidth=1;
            for(let i=0;i<120;i++){
              ctx.rotate(Math.PI/60);ctx.beginPath();ctx.moveTo(0,-sc*27.5);ctx.lineTo(0,-sc*(i%5?27.8:28.25));ctx.stroke();
            }
            ctx.restore();
          }
        }else if(L2===2){
          const [u,v,r]=F.RM.store.c;
          ctx.beginPath();ctx.arc(X(u),Y(v),sc*(r+.2),0,Math.PI*2);ctx.fillStyle='#c8d7ae';ctx.fill();
        }
        return;
      }
      ctx.drawImage(big?md.imgs[L2]:md.mini,X(ib[0]),Y(ib[1]),(ib[2]-ib[0])*sc,(ib[3]-ib[1])*sc);
    };
    ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality=big?'high':'medium';
    A.edge(ctx,view,big);
    view.plate=A.paint(ctx,art,X(u0),Y(v0),(u1-u0)*sc,(v1-v0)*sc);
    view.baked=!!view.plate;
    if(!view.baked&&(!destination||md)){
      drawLayer(lv);
    }else if(!view.baked){
      // 加载本地插图的最初一帧已经能看海岸、路线、建筑与动物，避免同步栅格化阻塞门户。
      ctx.save();ctx.translate(X(0),Y(0));ctx.scale(sc,sc);
      ctx.fillStyle='#b2c489';ctx.fill(PP.CHART.coast(destination));
      ctx.beginPath();for(const [u,v]of PP.DEST.roads(destination))ctx.lineTo(u,v);
      ctx.strokeStyle='#f6e3b3';ctx.lineWidth=1.3;ctx.stroke();ctx.restore();
    }
    if(!view.baked&&!destination&&lv===1)for(const q of F.MODS){
      if(q.poly){
        ctx.save();ctx.beginPath();
        q.poly.forEach(([u,v],i)=>{if(!i)ctx.moveTo(X(u),Y(v));else ctx.lineTo(X(u),Y(v));});
        ctx.closePath();ctx.fillStyle=q.kind==='patio'?'#a4ba89':'#c8ad84';ctx.fill();
        ctx.strokeStyle='#f3e3b9';ctx.lineWidth=.9;ctx.stroke();ctx.restore();
        continue;
      }
      const [l,t,r,b]=q.r;ctx.save();ctx.translate(X((l+r)/2),Y((t+b)/2));ctx.rotate(q.rot||0);
      const w=(r-l)*sc,h=(b-t)*sc;
      ctx.fillStyle=q.kind==='patio'?'#a4ba89':'#c8ad84';ctx.fillRect(-w/2,-h/2,w,h);
      ctx.strokeStyle='#f3e3b9';ctx.lineWidth=.8;ctx.beginPath();
      for(let i=-w/2;i<w/2;i+=sc){ctx.moveTo(i,-h/2);ctx.lineTo(i,h/2);}
      ctx.stroke();ctx.restore();
    }
    atlasScene(ctx,destination,X,Y,sc,big,lv,view.baked);
    // 房间轮廓按真实圆舱和旋转平面绘制，家具保留为轻淡的障碍纹理。
    if(!destination)for(const room of ROOMS){
      if(room.lv!==lv||(view.baked&&!E().finishes?.[room.id]))continue;ctx.beginPath();
      if(room.c)ctx.arc(X(room.c[0]),Y(room.c[1]),room.c[2]*sc,0,Math.PI*2);
      else{const q=room.r,points=[[q[0],q[1]],[q[2],q[1]],[q[2],q[3]],[q[0],q[3]]].map(p=>F.toW(F.frameOf(room.id),...p));points.forEach((p,i)=>i?ctx.lineTo(X(p[0]),Y(p[1])):ctx.moveTo(X(p[0]),Y(p[1])));ctx.closePath();}
      const tint=F.finishes[E().finishes?.[room.id]];
      ctx.save();if(view.baked)ctx.globalAlpha=.36;
      ctx.fillStyle=tint?.[1] || ({green:'#c5dbae',kitchen:'#f4d9b5',dining:'#f3c5a4',laundry:'#c7dddb',bedroom:'#e8ccda',store:'#dec6a6',work:'#eac796'}[room.id]||'#fff0cd');
      ctx.fill();ctx.strokeStyle='#937b59';ctx.lineWidth=big?2:1;ctx.stroke();ctx.restore();
      if(room.c&&room.pod&&big){
        const [u,v,r]=room.c,a=room.deg*Math.PI/180;
        ctx.beginPath();ctx.arc(X(u),Y(v),r*sc-3>0?r*sc-3:1,0,Math.PI*2);
        ctx.strokeStyle='rgba(255,255,245,.72)';ctx.lineWidth=1;ctx.stroke();
        ctx.beginPath();ctx.arc(X(u),Y(v),r*sc,a+Math.PI-.23,a+Math.PI+.23);ctx.lineWidth=4;ctx.strokeStyle='#f9e1ad';ctx.stroke();
      }
    }
    if(big&&!destination&&lv>0)for(const it of FURN.layout(E())){
      const room=it.room||'living';
      if(F.roomLv(room)!==lv||!FURN.D[it.f])continue;
      const [l,t,r,b]=FURN.rect(it),fr=F.frameOf(room);
      ctx.beginPath();for(const [x,y] of [[l,t],[r,t],[r,b],[l,b]]){
        const [u,v]=F.toW(fr,x,y);ctx.lineTo(X(u),Y(v));
      }
      ctx.closePath();ctx.fillStyle='rgba(102,76,54,.24)';ctx.fill();
    }
    if(!destination&&lv>0)PP.ATLAS.spiral(ctx,view,lv);
    // 水城入口按实际池口绘制，不能被地表底图吞掉。
    if(!destination && lv===1 && PP.CITY){const p=PP.CITY.POND;ctx.fillStyle='#91b9ba';ctx.strokeStyle='#e9dfc3';ctx.lineWidth=2.5;mapRound(ctx,X(p.u0),Y(p.v0),(p.u1-p.u0)*sc,(p.v1-p.v0)*sc,2);ctx.fill();ctx.stroke();ctx.strokeStyle='rgba(243,250,241,.6)';ctx.lineWidth=1;for(let i=1;i<4;i++){const yy=Y(p.v0+(p.v1-p.v0)*i/4);ctx.beginPath();ctx.moveTo(X(p.u0)+sc,yy);ctx.lineTo(X(p.u1)-sc,yy);ctx.stroke();}}

    const route=city?seaRoute():null;
    if(route)PP.CHANNELS.hud.line(ctx,route,X,Y,big);
    const sites=city?drawSeaSites(ctx,X,Y,sc,big):[];
    const pins=city&&PP.ARCHIVE?PP.ARCHIVE.positions(view,fp,sites):[];
    if(city)PP.ARCHIVE?.marks(ctx,pins);
    view.treasure=pins;
    if(city&&big){
      ctx.save();ctx.textAlign='center';ctx.textBaseline='middle';ctx.font=mapFont(11,600);
      const boxes=[];
      const obstacles=sites.concat(pins);
      if(fp.under)obstacles.push({px:X(fp.q.u),py:Y(fp.q.v),r:12});
      for(const h of sites){
        if(h.p.key.startsWith('temple') && h.p!==fp.beacon)continue;
        const w=ctx.measureText(h.p.t).width+12;
        for(const [dx,dy] of [[0,h.r+12],[0,-h.r-12],[w/2+h.r+3,0],[-w/2-h.r-3,0]]){
          const x=h.px+dx,y=h.py+dy;
          if(x-w/2<view.x+6||x+w/2>view.x+view.w-6||y-9<view.y+5||y+9>view.y+view.h-5||
             obstacles.some(s=>Math.abs(s.px-x)<s.r+w/2+1 && Math.abs(s.py-y)<s.r+10) ||
             boxes.some(b=>Math.abs(b.x-x)<(b.w+w)/2+2 && Math.abs(b.y-y)<21))continue;
          h.box={x,y,w};boxes.push(h.box);
          mapRound(ctx,x-w/2,y-9,w,18,6);ctx.fillStyle='#102d40dd';ctx.fill();
          ctx.fillStyle=h.p===fp.beacon?'#ffc887':'#f9f2d8';ctx.fillText(h.p.t,x,y);break;
        }
      }
      ctx.restore();
    }
    if(!destination&&lv>0&&big){
      for(const f of Object.values(F.outdoorFixtures)){
        if(f.lv!==lv) continue;
        const px=X(f.u),py=Y(f.v),state=E().fixtures?.[f.id];
        ctx.save();ctx.translate(px,py);
        if(f.kind==='flowers'){
          ctx.fillStyle=['#cb655b','#b94e72','#8276bc'][state||0];
          for(let i=0;i<5;i++){
            ctx.rotate(2*Math.PI/5);ctx.beginPath();ctx.arc(0,2.5,1.8,0,2*Math.PI);ctx.fill();
          }
          ctx.fillStyle='#ffe6a6';ctx.beginPath();ctx.arc(0,0,1.5,0,2*Math.PI);ctx.fill();
        }else{
          ctx.fillStyle=state?'#897c6d':'#ffeb90';ctx.strokeStyle='#86643f';ctx.lineWidth=1;
          ctx.beginPath();ctx.arc(0,0,2.6,0,Math.PI*2);ctx.fill();ctx.stroke();
        }
        ctx.restore();
      }
    }
    const labels=city?[]:destination?[
      ...(!PP.DEST.local(destination)?[{...PP.DEST.landmark(destination),t:landmarkName(destination)||'当地工坊',kind:'landmark'}]:[]),
      {...PP.DEST.GATE,t:'回程传送门',kind:'gate'},
      ...(PP.DEST.local(destination)?.sites||[]).map(address=>({...address,t:address.nm,address})),
      ...(PP.DEST.local(destination)?.extras||[]).map(address=>({...address,t:address.nm,address,soft:1})),
      ...shoreLabels(destination)
    ]:mapLabels(lv);
    if(!destination&&lv===1&&PP.CITY&&F.GATEI){
      labels.unshift({u:F.GATEI.door[0],v:F.GATEI.door[1],t:'传送门',kind:'gate'},{u:PP.CITY.ROTUNDA.u,v:4,t:'古城入口',kind:'water'});
    }
    A.route(ctx,view,fp,lv);
    const occupied=[];
    const reserve=(px,py,r)=>occupied.push([px-r,py-r,2*r,2*r]);
    if(chartLevel()===lv||destination)reserve(X(fp.q.u),Y(fp.q.v),12);
    if(destination&&big){
      for(const a of PP.DEST.wildPositions(destination))reserve(X(a.u),Y(a.v),10);
      for(const s of PP.COUNTRY.sites(destination))reserve(X(s.u),Y(s.v),9);
      for(const [u,v]of PP.DEST.lamps(destination))reserve(X(u),Y(v),7);
    }
    const marker=p=>p.kind==='gate'?'gate':p.kind==='landmark'?'home':p.kind==='water'?'water':
      p.address?p.kind==='fish'?'fish':p.soft?'ruin':'shop':null;
    for(const pin of labels){
      const k=marker(pin);
      if(!k)continue;
      const px=X(pin.u),py=Y(pin.v),rad=big?k==='gate'?12:k==='home'?11:9:k==='gate'?6.75:5.17;
      reserve(px,py,rad+1);
      if(!big&&k==='gate'){
        const dx=px-x-w/2,dy=py-y-h/2,d=Math.hypot(dx,dy),len=Math.min(w,h)/2-rad-6;
        if(d>len){A.medallion(ctx,k,x+w/2+dx/d*len,y+h/2+dy/d*len,rad);continue;}
      }
      A.medallion(ctx,k,px,py,rad);
    }
    if(!destination&&lv!==0)for(const o of G.pets){
      if(o===fp.p||o.held)continue;
      const qq=o.isleSpot||o.ip;
      if(!qq||(o.isleLv??qq.lv)!==lv)continue;
      const px=X(qq.u),py=Y(qq.v),r=big?10:4.9;
      A.medallion(ctx,'animal',px,py,r,big?PP.CHART.portrait(o.d):null);
      reserve(px,py,r);
    }
    if(big){
      occupied.push([x+w-53,y,53,68],[x,y+h-36,Math.min(145,w*.5),36]);
      for(const l of labels){
        if(!l.t)continue;
        const fs=U.clamp(sc*1.66,10.8,13.5),px=X(l.labelU??l.u),py=Y(l.labelV??l.v),hasPin=!!marker(l);
        ctx.font=mapFont(fs,l.soft?500:600);
        const tw=ctx.measureText(l.t).width+13,th=fs+8;
        if(px<x||py<y||px>x+w||py>y+h)continue;
        const step=hasPin?Math.max(26,th/2+16):th+2;
        const offsets=[...(hasPin?[]:[[0,0]]),[0,step],[0,-step],[tw/2+17,0],[-tw/2-17,0]];
        if(l.hut&&sc<9)continue;
        for(const [a,b]of offsets){
          const sx=px+a,sy=py+b,rect=[sx-tw/2,sy-th/2,tw,th];
          if(rect[0]<x+6||rect[0]+tw>x+w-6||rect[1]<y+6||rect[1]+th>y+h-6||
              occupied.some(o=>rect[0]<o[0]+o[2]+2&&rect[0]+tw>o[0]-2&&rect[1]<o[1]+o[3]+2&&rect[1]+th>o[1]-2))continue;
          occupied.push(rect);mapRound(ctx,...rect,6);ctx.fillStyle=l.soft?'#fffae4bf':'#fff9e8f0';ctx.fill();
          ctx.strokeStyle='#88774a80';ctx.lineWidth=.81;ctx.stroke();
          ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=l.soft?'#556f60':'#193f3d';
          ctx.fillText(l.t,sx,sy+.5);
          view.labels.push({x:rect[0],y:rect[1],w:tw,h:th,p:l});break;
        }
      }
    }
    if(destination&&fp.bank)drawBank(ctx,X,Y,big);
    if(chartLevel()===lv||destination)A.pilot(ctx,view,fp);
    ctx.restore();
    A.border(ctx,view);
    view.sites=sites;return view;
  }
  let miniR = null;
  function drawMapPanel(ctx, x0, y0, w, h) {
    const m=bigMap,id=destId(),D=PP.DEST,local=D.local(id);
    const guests=id?D.wildPositions(id):[];
    const gate={...D.GATE,t:'回程传送门',kind:'gate'};
    const house=id?{...D.landmark(id),t:landmarkName(id)||'当地工坊',kind:'landmark'}:null;
    const water=m.lv===0&&!id;
    const animals=guests.map(a=>({...a,t:PP.SPECIES[a.species]?.name||'小动物',animal:a.pk,picture:PP.CHART.portrait(a)}));
    const lamps=id?D.lamps(id).map(([u,v],i)=>({u,v,t:D.lampNames?.(id)?.[i]||['南径灯','岔路灯','东径灯','日晒床灯','脱壳机灯'][i]||'路灯 '+(i+1),lamp:i,off:!!(lampMask()&(1<<i))})):[];
    const stops=water?chartSites():local?[
      ...(local.sites||[]).map(address=>({...address,t:address.nm,address})),
      ...shoreLabels(id),
      ...(local.extras||[]).map(address=>({...address,t:address.nm,address})),
      ...animals,gate,...lamps
    ]:id?[
      house,gate,...animals,...shoreLabels(id),
      ...PP.COUNTRY.sites(id).map(site=>({...site,t:site.kind==='plot'?(site.i+1)+' · '+(PP.econ.ITEMS[PP.econ.CROPS[PP.COUNTRY.state(site)?.crop]?.item]?.name||'待播种'):site.nm,site,off:PP.COUNTRY.action(site).verb==='wait'})),
      ...lamps
    ]:mapLabels(m.lv).filter(p=>p.t&&(!p.soft||p.outdoor));
    if(!id&&m.lv===1&&F.GATEI&&PP.CITY){
      stops.splice(1,0,{u:F.GATEI.door[0],v:F.GATEI.door[1],t:'传送门',kind:'gate'},{u:PP.CITY.ROTUNDA.u,v:4,t:'古城入口',kind:'water'});
    }
    m.stops=stops;
    const title=id?D.N(id):water?'水下古城':'浮岛城堡';
    const group=id?PP.ROUTES.groups.find(q=>q.ids.includes(id))?.name||'旅行':water?'水下遗迹':'我的家园';
    const kicker=group+'   /   '+(id?'漫游地图':'楼层图鉴');
    const n=id?PP.COUNTRY.sites(id).filter(s=>PP.COUNTRY.action(s).verb!=='wait').length:0;
    const tip=water?(fp.beacon?'罗盘指向'+fp.beacon.t+'　·　U 指向池口':E().chartRead?'金色星点是遗物　·　U 指向池口':'选地标跟随罗盘　·　T 水城档案　·　U 指向池口'):
      id==='metro'?'六间店铺能买东西，驾驶台调货，潮音贝雕留旋律':
      id==='brook'?'三处临水钓位，走到岸边按 L 抛竿':
      id?(D.B[id].country?'现在有 '+n+' 处可打理，走近按 E 互动':
      D.B[id].wl!=null?guests.length+' 只动物 · 点小鱼走到岸边，按 L 抛竿':
      guests.length+' 只动物栖息在这里，点头像走近观察'):
      '你在'+(chartLevel()===0?'水下古城':F.NAME[chartLevel()])+'   ·   点选楼层可查看房间和通道';
    PP.ATLAS.panel(ctx,m,x0,y0,w,h,{id,fp,stops,title,kicker,drawMap,here:chartLevel(),tip});
  }
  function mapZoom(m,z,x,y){
    const r=m.r;
    m.z=U.clamp(z,1,4);m.open=false;
    if(m.z<=1){m.cu=m.cv=m.anchor=null;return;}
    if(r&&x!=null&&x>r.x&&x<r.x+r.w&&y>r.y&&y<r.y+r.h){
      m.anchor={x,y,u:r.cu+(x-r.x-r.w/2)/r.sc,v:r.cv+(y-r.y-r.h/2)/r.sc};
    }else if(r&&m.cu==null){m.cu=fp.q.u;m.cv=fp.q.v;}
  }
  function mapDown(x,y){
    const m=bigMap,r=m?.r;
    if(!m||m.z<=1||!r||x<r.x||x>r.x+r.w||y<r.y||y>r.y+r.h)return mapClick(x,y);
    let moved=false;G.uiDrag=true;
    const move=ev=>{
      if(bigMap!==m||m.z<=1)return done();
      const dx=ev.clientX-x,dy=ev.clientY-y;
      if(!moved&&Math.hypot(dx,dy)<4)return;
      moved=true;m.anchor=null;m.cu=r.cu-dx/r.sc;m.cv=r.cv-dy/r.sc;
      document.body.style.cursor='grabbing';
    };
    const done=ev=>{
      window.removeEventListener('mousemove',move);window.removeEventListener('mouseup',done);window.removeEventListener('blur',done);
      G.uiDrag=false;document.body.style.cursor='default';
      if(!moved&&bigMap===m&&ev?.type==='mouseup')mapClick(x,y);
      PP.refreshInteractive();
    };
    window.addEventListener('mousemove',move);window.addEventListener('mouseup',done);window.addEventListener('blur',done);
  }
  const miniHit = (x, y) => !!(miniR && x >= miniR[0] && x <= miniR[0] + miniR[2] && y >= miniR[1] && y <= miniR[1] + miniR[3]);
  function toggleMap() { if (!fp) return; bigMap = bigMap ? null : { lv: chartLevel(), z: 1 }; fpMenu = false; if(bigMap){fp.keys.clear();if(fp.swim)fp.vz=0;fp.mapGoal=null;lookFree();} fpBar(); }
  function mapClick(x, y) {
    const m = bigMap; if (!m) return;
    const A=PP.ATLAS,pt={mx:x,my:y};
    for(const t of m.tabs||[])if(A.inside(pt,t)){
      if(m.lv!==t[4]){m.lv=t[4];m.page=0;mapZoom(m,1);}
      return;
    }
    if(m.close&&A.inside(pt,m.close)){toggleMap();return;}
    for(const c of m.controls||[])if(A.inside(pt,c)){
      const k=c[4];
      if(k==='next'||k==='prev'){m.page=((m.page||0)+(k==='next'?1:-1)+m.pages)%m.pages;return;}
      if(k==='list'){const open=!m.open;mapZoom(m,1);m.open=open;return;}
      mapZoom(m,k==='home'?1:m.z*(k==='in'?1.32:1/1.32));return;
    }
    if(!m.r)return;
    const r=m.r,side=m.z===1&&m.links?.find(b=>x>=b.x&&x<=b.x+b.w&&y>=b.y&&y<=b.y+b.h);
    if(!side&&m.overlay){if(!A.inside(pt,m.overlay))m.open=false;return;}
    if(!side&&(x<r.x||x>r.x+r.w||y<r.y||y>r.y+r.h)){
      if(!m.frame||!A.inside(pt,m.frame))toggleMap();
      return;
    }
    const tag=A.labelAt(r,x,y);
    const nearest=!tag&&!side?A.nearest(r,m.stops,x,y):null;
    const pin=(destId()||nearest?.address?.bank||nearest?.kind==='lift'||nearest?.kind==='gate')&&nearest;
    const link=side||tag&&{p:tag}||pin&&{p:pin};
    if(destId()&&fp.swim){
      const p=link?.p,id=destId(),address=p?.kind==='gate'?gateAddress():p?.address;
      const [u,v]=address?.stand||[p?.u??r.cu+(x-r.x-r.w/2)/r.sc,p?.v??r.cv+(y-r.y-r.h/2)/r.sc];
      if(!PP.DEST.inside(u,v,.15,id))return PP.ui.toast('在岛上选一个落脚点。',1.4);
      const water=waterAt(u,v),dry=!water||PP.DEST.walkZ(id,u,v)>=water.z-.55;
      const goal=p||dry?{id,u,v,lv:1,address,site:p?.site,animal:p?.animal,learn:p?.kind==='landmark'}:null;
      return seekBank(goal);
    }
    if(link?.p?.kind==='gate'&&!fp.swim)return walkAddress(gateAddress());
    if(link?.p?.address?.bank){
      if(fp.swim)return PP.ui.toast('请先游到岸边');
      return walkAddress(link.p.address);
    }
    if(link){x=r.X(link.p.u);y=r.Y(link.p.v);}
    let u = r.cu + (x - r.x - r.w / 2) / r.sc, v = r.cv + (y - r.y - r.h / 2) / r.sc;
    const a=area();
    if(destId()){
      if(fp.swim){PP.ui.toast('请先游到岸边');return;}
      const local=PP.DEST.local(destId());
      if(local){
        const stops=[...(local.sites||[]),...(local.extras||[]),...local.spots];
        const address=link?.p?.address||(!link&&stops.find(s=>Math.hypot(r.X(s.u)-x,r.Y(s.v)-y)<Math.max(8,Math.min(14,r.sc*1.2))));
        if(address)return walkAddress(address);
      }
      const site=link?.p?.site||(!link && PP.COUNTRY.sites(destId()).map(s=>[s,Math.hypot(r.X(s.u)-x,r.Y(s.v)-y)]).filter(k=>k[1]<=Math.max(7,Math.min(12,1.29*r.sc))).sort((a,b)=>a[1]-b[1])[0]?.[0]);
      if(site)return countryGo(site);
      const hit=link?.p?.animal||(!link && PP.DEST.wildPositions(destId()).find(a=>Math.hypot(r.X(a.u)-x,r.Y(a.v)-y)<8.6)?.pk);
      if(hit){
        fp.auto=null;fp.mapGoal={id:destId(),animal:hit,lv:1};
        bigMap=null;fpBar();return;
      }
      const {GATE}=PP.DEST,at=PP.DEST.landmark(destId());
      const lamp=PP.DEST.lamps(destId()).find(([u,v])=>Math.hypot(x-r.X(u),y-r.Y(v))<(link ? .01 : 6.5));
      if(lamp)[u,v]=lamp;
      else if(!local&&Math.hypot(x-r.X(at.u),y-r.Y(at.v))<14){u=at.u;v=at.v+6;}
      else if(Math.hypot(x-r.X(GATE.u),y-r.Y(GATE.v))<14)return walkAddress(gateAddress());
    }
    if(!destId() && m.lv===0){
      const treasure=r.treasure?.find(m=>Math.hypot(x-m.px,y-m.py)<=m.r+2)?.p;
      const hit=link?.p||treasure||r.sites.find(({px,py,r,box})=>Math.hypot(x-px,y-py)<=r+2 ||
        (box && Math.abs(box.x-x)<=box.w/2 && Math.abs(box.y-y)<=9))?.p;
      if(!hit)return;
      setBeacon(hit);
      return;
    }
    if(fp.swim){PP.ui.toast('请先游到岸边');return;}
    let entry=false;
    if(!destId() && m.lv===1 && F.GATEI && PP.CITY){
      const [dx,dy]=F.GATEI.door, P=PP.CITY.POND;
      if(Math.hypot(x-r.X(dx),y-r.Y(dy))<=15 || (Math.abs(x-r.X(dx+7))<22&&Math.abs(y-r.Y(dy))<11)){
        return walkAddress(gateAddress());
      }else if(u>=P.u0&&u<=P.u1&&v>=P.v0&&v<=P.v1){
        u=(P.u0+P.u1)/2;v=P.v1+1.6;entry=true;
      }
    }
    if(!destId()&&m.lv>0&&Math.hypot(u-24,v-24)<6.45){
      const s=m.stops.find(p=>p.kind==='stair');
      if(s){u=s.u;v=s.v;}
    }
    if (destId() ? !PP.DEST.inside(u,v,.4,destId()) : !entry&&!a.inF(m.lv, u, v)) { PP.ui.toast('那儿没有地面，点有颜色的地方', 1.4); return; }
    const goal={u,v,lv:m.lv,id:destId(),lift:!destId()&&link?.p?.kind==='lift'};
    fp.mapGoal=null;
    if(!navC || navC.V!==vox || voxB){
      fp.auto=null;fp.mapGoal=goal;
      bigMap=null;fpBar();PP.ui.toast('已选目的地，按方向键可取消',1.2);
      return;
    }
    startMapWalk(goal);
  }
  // 展台能转向，墙边也不一定能站在正前方。优先取空旷的使用面，验真身和前方视线。
  function walkExhibit(pr){
    const {it,room,at}=pr,lv=at[2],V=voxels();
    const [u,v]=F.toW(F.frameOf(room),it.u,it.v);
    const lamp=FURN.D[it.f].souvenir;
    const model=lamp&&PP.SOUVENIR.catalog().find(v=>v.place===lamp);
    const height=model?model.h*4*F.FS*.817:2.95;
    const target={exhibit:true,lv,u,v,height,name:FURN.D[it.f].name,hint:lamp?'按 E 看旅行灯':'按 E 鉴赏'};
    const start=Math.atan2(at[1]-v,at[0]-u);
    const options=[[at[0],at[1]]];
    for(const radius of [2.62,1.94,3.32,1.57])for(let i=0;i<16;i++){
      const angle=start+Math.ceil(i/2)*(i%2?-1:1)*Math.PI/8;
      options.push([u+radius*Math.cos(angle),v+radius*Math.sin(angle)]);
    }
    for(const [x,y] of options){
      const dist=Math.hypot(x-u,y-v);
      if(dist<1.4||Math.hypot(x-at[0],y-at[1])>REACH-.1||!navFree(lv,x,y))continue;
      const z=navH(lv,x,y);
      if(blocked(x,y,z,BODYH))continue;
      let clear=true;
      for(let d=0;d<dist-.84;d+=.1){
        const a=d/dist,h=(z+EYE)*(1-a)+(Z[lv]+height)*a;
        if(vAt(V,x+(u-x)*a,y+(v-y)*a,h)===1){clear=false;break;}
      }
      if(!clear)continue;
      if(lv===fp.q.lv&&Math.hypot(x-fp.q.u,y-fp.q.v)<.12)return faceAddress(target);
      const pts=fpPlan(fp.q,x,y,lv),end=pts?.at(-1);
      if(!end||end.lv!==lv||Math.hypot(end.u-x,end.v-y)>.44)continue;
      fp.auto={pts,i:0,address:target};bigMap=null;fpBar();
      PP.ui.toast('前往'+fname(room)+'的'+target.name+' · 方向键可停下',1.5);
      return;
    }
    PP.ui.toast('暂时走不过去，请在布置里检查周围的空间。',2.2);
  }
  function startMapWalk({u,v,lv,site,animal,cafe,learn,address,exhibit,lift}) {
    if(fp.lift)return;
    if(lift&&fp.q.lv===lv&&Math.hypot(u-fp.q.u,v-fp.q.v)<.3){bigMap=null;fpBar();return liftFace();}
    if(exhibit)return walkExhibit(exhibit);
    if(cafe)return coffeeRoute(cafe);
    if(animal)return watchWalk(animal);
    if(site){
      const route=countryRoute(site);
      if(!route){PP.ui.toast('这边有遮挡，换个方向靠近'+site.nm,2);return;}
      if(!route.length)return countryFace(site);
      fp.auto={pts:route,i:0,site};bigMap=null;fpBar();
      PP.ui.toast('前往'+site.nm+' · 方向键可停下',1.4);
      return;
    }
    if(address&&Math.hypot(u-fp.q.u,v-fp.q.v)<.32)return faceAddress(address);
    const pts = fpPlan(fp.q, u, v, lv);
    if (!pts || !pts.length) { PP.ui.toast('那儿走不过去（被东西挡住了），换个地方试试', 1.6); return; }
    fp.auto = { pts, i: 0, learn, address, lift }; if (fp.p.action !== 'fp') { fp.p.interrupt(true); fp.p.iw = null; fp.p.isleSpot = null; fp.p.run('fp', A.fpCtl); }
    bigMap = null; fpBar(); if(!lift&&!guided())PP.ui.toast('自己走过去啦（按方向键可以停下）', 1.6);
  }
  // ---- 每一帧 ----
  // 第一人称的双爪。和三维角色在同一帧计算动作，界面反馈单独绘制。
  const WORK_KIND = { isleFish: ['fish', '正在钓鱼', 10], isleDrink: ['use', '正在喝水', 3], isleMail: ['use', '正在看信箱', 2], isleUse: ['use', '正在用', 4], fed: ['eat', '正在吃', 2.5], isleStoke: ['use', '正在添柴', 6] };
  const SLOT_KIND = [null, 'hand', 'can', 'seed', 'rod', 'snack'];
  function advanceHands(x0, y0, w, h, now) {
    const p = fp.p, a = p.action, fw = fp.work && now - fp.work.t0 < fp.work.dur ? fp.work : null, wk = WORK_KIND[a] || (fw ? [fw.tool||'hand', fw.label, fw.dur / 1000] : null), t = now / 1000; /* 加工工坊做东西时准星上方也有进度 */
    if (fp._wa !== a) { if (fp._wa && WORK_KIND[fp._wa] && (!a || a === 'fp')) fp._done = { t: now, tx: WORK_KIND[fp._wa][1].replace('正在', '') + '完成' }; fp._wa = a; fp._wt = now; }
    let kind = wk ? wk[0] : fp.wood ? 'wood' : fp.fish ? 'rod' : 'hand'; /* 手里拿什么看正在干什么（钓鱼拿鱼竿、浇水拿水壶），不用自己切 */ const el = wk ? (now - (WORK_KIND[a] ? fp._wt : fw.t0)) / 1000 : 0;
    if (wk && p.tool && p.tool.k === 'can') kind = 'water'; else if (wk && p.tool && p.tool.k === 'basket') kind = 'harvest';
    // 相机、前爪和道具在同一帧采样。左爪始终有静止姿态，不会从画面外飞入。
    const C=p.pal||{},base=C.base||'#d9a066',light=C.light||'#f4dcb8',dark=C.dark||'#8a5a3a';
    const dt = U.clamp((now - (fp._hn || now)) / 1000, 0, 0.1); fp._hn = now;
    const sm = (k) => 1 - Math.exp(-dt * k), ease = (x) => { x = U.clamp(x, 0, 1); return x * x * (3 - 2 * x); }, wave = (x) => 0.5 - 0.5 * Math.cos(x * Math.PI * 2);
    const moving = fp.keys.has('f') || fp.keys.has('b') || fp.keys.has('l') || fp.keys.has('r') || !!fp.auto, walking = !fp.air && !fp.swim && moving;
    fp._hwk = (fp._hwk || 0) + ((walking ? (fp.keys.has('run') ? 1.4 : 1) : 0) - (fp._hwk || 0)) * sm(6); // 走 / 停：晃动幅度慢慢起、慢慢收
    // 转头时手稍微落后（惯性）
    const yv = fp._hyaw == null ? 0 : (((fp.yaw - fp._hyaw + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI) / Math.max(dt, 1e-3), pv = fp._hpit == null ? 0 : (fp.pitch - fp._hpit) / Math.max(dt, 1e-3); fp._hyaw = fp.yaw; fp._hpit = fp.pitch;
    fp._hlx = (fp._hlx || 0) + (U.clamp(-yv * 2.2, -9, 9) - (fp._hlx || 0)) * sm(8); fp._hly = (fp._hly || 0) + (U.clamp(pv * 2.2, -7, 7) - (fp._hly || 0)) * sm(8);
    // 跳起 / 落地
    if (fp._hair && !fp.air) fp._hvy = (fp._hvy || 0) + 55; fp._hair = fp.air;
    fp._hvy = fp._hvy || 0; fp._hdy = fp._hdy || 0; { const tgt = fp.air ? -4 : 0, a3 = 160 * (tgt - fp._hdy) - 16 * fp._hvy; fp._hvy += a3 * dt; fp._hdy += fp._hvy * dt; }
    const bobA = fp._hwk, ph = fp.bob || 0, br = Math.sin(t * 1.6) * 0.7; // br：站着时呼吸
    const ofs = { x: Math.sin(ph * 0.5) * 2.2 * bobA + fp._hlx, y: Math.abs(Math.sin(ph * 0.5)) * 2.6 * bobA - 1.3 * bobA + br * (1 - Math.min(1, bobA)) + fp._hly + fp._hdy };
    const tap = fp.useT ? U.clamp((now - fp.useT) / 420, 0, 1) : 1, tapK = tap < 1 ? Math.sin(tap * Math.PI) * (1 - tap * 0.4) : 0; // 刚点了一下：往前探一下再收回
    // 右手、左手的目标姿势（屏幕上的位置按 s = 短边的 1%；r 转角；k 远近缩放；g 握着东西 / 张开）
    const stride=Math.sin(ph*.5)*bobA, swing=Math.cos(ph*.5)*bobA;
    const R0={x:78.7+ofs.x*.55,y:92+ofs.y*.65-stride*2.86,r:-.27+.066*swing,k:.99+.044*stride,g:.27};
    const L0={x:20.8+ofs.x*.49,y:94.5+ofs.y*.6+stride*2.86,r:.29-.063*swing,k:.955-.042*stride,g:.21};
    let RT={...R0},LT={...L0};
    const sit = fp.pose === 'sit' || fp.pose === 'lie'; if (sit) { RT.y+=3;LT.y+=2.5;RT.r-=.1;LT.r+=.094; }
    if (fp.crouch){RT.y+=2;LT.y+=2;}
    if (kind === 'hand' && fp.swim) { const k = moving ? (t * 1.3) % 1 : 0.15 + Math.sin(t * 1.2) * 0.1, sw = Math.sin(k * Math.PI * 2), out = wave(k);
      RT = { x: 64 + out * 22, y: 80 - sw * 8, r: -0.6 + out * 0.9, k: 0.95, g: 0 }; LT = { x: 100 - (64 + out * 22), y: 80 - sw * 8, r: 0.6 - out * 0.9, k: 0.95, g: 0 }; }
    else if (kind === 'can') { RT = { x: 74, y: 90, r: -0.12, k: 1, g: 1 }; }
    else if (kind === 'water') { const k = ease(el / 0.6); RT = { x: 74 - 12 * k, y: 90 - 10 * k + Math.sin(t * 2.2) * 1.2 * k, r: -0.12 - 0.72 * k + Math.sin(t * 2.2) * 0.05 * k, k: 1, g: 1 }; }
    else if (kind === 'seed' || kind === 'sow') { LT = { x: 30, y: 92, r: 0.25, k: 1, g: 1 };
      if (kind === 'sow') { const c = (el * 0.95) % 1, dip = ease(c / 0.35), fling = ease((c - 0.45) / 0.3), back = ease((c - 0.8) / 0.2);
        RT = { x: 70 - 26 * dip * (1 - fling) - 4 * fling + 0 * back, y: 92 - 2 * dip - 22 * fling * (1 - back), r: -0.22 + 0.5 * dip - 0.9 * fling * (1 - back), k: 1 - 0.12 * fling * (1 - back), g: dip > 0.5 && fling < 0.5 ? 1 : 0 }; fp._sowF = fling > 0.05 && back < 0.9 ? c : null; } }
    else if (kind === 'harvest') { LT = { x: 28, y: 96, r: 0.15, k: 1, g: 1 }; const c = (el * 0.8) % 1, down = ease(c / 0.4), up = ease((c - 0.45) / 0.35), drop = ease((c - 0.82) / 0.18);
      RT = { x: 66 - 30 * up * (1 - drop) * 0 - 34 * drop + 10 * down * (1 - up), y: 88 + 14 * down * (1 - up) - 12 * up + 6 * drop, r: -0.22 + 0.4 * down * (1 - up) - 0.3 * up, k: 1 - 0.15 * down * (1 - up), g: down > 0.6 || (up > 0 && drop < 0.6) ? 1 : 0 }; fp._hv = up > 0.1 && drop < 0.6; }
    else if (kind === 'use') { const k = ease(el / 0.4), j = Math.sin(t * 7) * (0.5 + 0.5 * Math.sin(t * 2.3)); RT = { x: 64 + j * 1.5, y: 74 + j * 2, r: -0.45 + j * 0.12, k: 0.85, g: 0.6 }; RT.x = R0.x + (RT.x - R0.x) * k; RT.y = R0.y + (RT.y - R0.y) * k; RT.k = 1 + (RT.k - 1) * k; }
    else if (kind === 'eat') { const k = ease(el / 0.5), bite = Math.max(0, Math.sin(el * Math.PI * 2 / 0.8)) ** 3; RT = { x: 78 - 22 * k, y: 92 - 4 * k - 8 * bite * k, r: -0.22 + 0.35 * k, k: 1 + 0.12 * k, g: 1 }; LT = { x: 22 + 20 * k, y: L0.y+(90-L0.y)*k-8*bite*k, r: 0.22 - 0.35 * k, k: 1 + 0.12 * k, g: 1 }; }
    else if (kind === 'snack') { RT = { x: 74, y: 90, r: -0.12, k: 1, g: 1 }; }
    else if (kind === 'rod' || kind === 'fish') { const f2 = p.fishing || fp.fish, phs = f2 && f2.ph, bite = phs === 'bite' || phs === 'nibble', reel = phs === 'reel';
      RT = { x: 72, y: 92, r: -0.38 + (reel ? -0.25 : 0) + (bite ? Math.sin(t * 34) * 0.05 : 0), k: 1, g: 1 }; if (kind === 'fish' && el < 0.7) { const c = el / 0.7; RT.r += -0.9 * Math.sin(ease(c / 0.45) * Math.PI / 2) * (1 - ease((c - 0.45) / 0.55)) + 0.25 * ease((c - 0.45) / 0.55) * (1 - c); } // 刚抛竿：往后一扬、往前一甩
      if (reel) { RT.x -= 1.5; LT = { x: 56 + Math.cos(t * 12) * 2.5, y: 98 + Math.sin(t * 12) * 2.5, r: 0.5, k: 1, g: 1 }; } }
    else if (kind === 'wood') { RT = { x: 64, y: 98, r: -0.5, k: 1, g: 1 }; LT = { x: 36, y: 98, r: 0.5, k: 1, g: 1 }; }
    if (fp.glide) { const sw = Math.sin(t * 1.7) * 1.2; RT = { x: 63, y: 50 + sw, r: 0.35, k: 1, g: 1 }; LT = { x: 37, y: 50 - sw, r: -0.35, k: 1, g: 1 }; } // 滑翔：两只手举起来握着横杆
    if (tapK && !wk) { RT.x -= 6 * tapK; RT.y -= 12 * tapK; RT.k -= 0.12 * tapK; RT.r -= 0.25 * tapK; }
    // 弹簧追目标（稍微欠阻尼：停下时有一点点回弹，不硬）
    const spring = (st, tg, kk) => { for (const key of ['x', 'y', 'r', 'k', 'g']) { if (st[key] == null) { st[key] = tg[key]; st['v' + key] = 0; } const n = Math.max(1, Math.ceil(dt / 0.016)), h2 = dt / n; for (let i = 0; i < n; i++) { const a3 = kk * (tg[key] - st[key]) - 2 * Math.sqrt(kk) * 0.78 * st['v' + key]; st['v' + key] += a3 * h2; st[key] += st['v' + key] * h2; } } };
    fp._hR = fp._hR || {}; fp._hL=fp._hL||{}; spring(fp._hR, RT, kind === 'sow' || kind === 'harvest' || kind === 'eat' ? 260 : 150); spring(fp._hL, LT, 120);
    fp._vmPose = { t,dt,moving,tap,tapK,walking,ph,dur:wk?wk[2]:0,label:wk?wk[1]:'', R: Object.assign({}, fp._hR), L: Object.assign({}, fp._hL), twoL:true, wk, w, h, pal: [base, light, dark], kind, el, x0, y0 };
  }
  function drawHands(ctx,x0,y0,w,h,now) {
    const {wk,t,kind,el,pal:[base,light,dark]}=fp._vmPose,p=fp.p;
    // 正常的三维双手无需每帧清空、染色和合成另一张全屏画布。
    if(!PP.HANDS?.build || (S().fpHands===false&&(kind!=='hand'||fp._tip||fp.glide||now-fp.glideT<350)) || (!PP.HANDS.glider3d&&(fp.glide || now-fp.glideT<350))){
    const s=Math.min(w,h)/82,sx=w/100,sy=h/100;
    const ease=x=>{x=U.clamp(x,0,1);return x*x*(3-2*x);};
    const cv = fp._hc = fp._hc || document.createElement('canvas'); if (cv.width !== Math.ceil(w) || cv.height !== Math.ceil(h)) { cv.width = Math.ceil(w); cv.height = Math.ceil(h); }
    const g = cv.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height); g.lineJoin = g.lineCap = 'round';
    const hx2 = (c) => { const n = parseInt(String(c).replace('#', '').slice(0, 6), 16) || 0; return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }, mix = (a, b, k) => { const A2 = hx2(a), B2 = hx2(b); return `rgb(${A2.map((x, i) => Math.round(x + (B2[i] - x) * k)).join(',')})`; };
    const fur = mix(base, light, 0.15), furD = mix(base, dark, 0.3), furL = mix(base, '#ffffff', 0.45), line = mix(dark, '#2a1c24', 0.55), pad = mix(light, '#f0a0a0', 0.35);
    const blob = (pts) => { g.beginPath(); const n = pts.length; for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; if (!i) g.moveTo(m[0], m[1]); else g.quadraticCurveTo(a[0], a[1], m[0], m[1]); } const a = pts[0], b = pts[1]; g.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); g.closePath(); };
    const shade = (x1, y1, x2, y2, c0, c1, c2) => { const gr = g.createLinearGradient(x1, y1, x2, y2); gr.addColorStop(0, c0); gr.addColorStop(0.55, c1); gr.addColorStop(1, c2); return gr; };
    const ol = (wid) => { g.strokeStyle = line; g.lineWidth = wid * s; g.stroke(); };
    // 一只手：手腕在 (0,0)，胳膊往下伸出画面；mir = -1 是左手
    /* 0.30 重画：袖子（针织袖口）盖住前臂，只露出一只圆圆的小爪子；两档平涂的明暗 + 一道亮边（像原神的卡通光），
       平时看到的是手背（自己的手从第一人称看就是手背），握东西时四个指头卷过来盖在东西前面 */
    const SLV = '#6fa7b4', SLV_D = '#4f8796', SLV_L = '#9cc9d2', CUFF = '#f3ead6', CUFF_D = '#d8ccb0';
    const showPaw = false; /* 0.33：手改成 3D 模型（buildVM），这里只画手里拿的东西 */
    function arm(st, mir, under) { if (!showPaw) return; g.save(); g.translate(st.x * sx, st.y * sy); g.rotate(st.r); g.scale(st.k * mir, st.k);
      // 袖子：微微张开的筒，暗面在外侧
      g.beginPath(); g.moveTo(-7.4 * s, 5 * s); g.bezierCurveTo(-8.6 * s, 22 * s, -10.5 * s, 40 * s, -12 * s, 64 * s); g.lineTo(12.5 * s, 64 * s); g.bezierCurveTo(10.6 * s, 40 * s, 8.8 * s, 22 * s, 7.6 * s, 5 * s); g.closePath();
      g.fillStyle = SLV; g.fill(); g.save(); g.clip(); g.fillStyle = SLV_D; g.beginPath(); g.moveTo(2.5 * s, 5 * s); g.bezierCurveTo(4 * s, 24 * s, 5 * s, 44 * s, 5.5 * s, 64 * s); g.lineTo(14 * s, 64 * s); g.lineTo(14 * s, 0); g.closePath(); g.fill();
      g.strokeStyle = SLV_L; g.lineWidth = 1.1 * s; g.beginPath(); g.moveTo(-6.2 * s, 12 * s); g.bezierCurveTo(-7 * s, 26 * s, -8.2 * s, 40 * s, -9 * s, 58 * s); g.stroke();
      g.strokeStyle = 'rgba(40,70,80,.25)'; g.lineWidth = 0.5 * s; for (const yy of [22, 38, 52]) { g.beginPath(); g.moveTo(-10 * s, yy * s); g.quadraticCurveTo(0, (yy + 2.5) * s, 11 * s, yy * s); g.stroke(); } g.restore();
      g.strokeStyle = line; g.lineWidth = 0.6 * s; g.beginPath(); g.moveTo(-7.4 * s, 5 * s); g.bezierCurveTo(-8.6 * s, 22 * s, -10.5 * s, 40 * s, -12 * s, 64 * s); g.moveTo(7.6 * s, 5 * s); g.bezierCurveTo(8.8 * s, 22 * s, 10.6 * s, 40 * s, 12.5 * s, 64 * s); g.stroke();
      // 爪子（手背）：一个圆润的「连指手套」形状
      paw(st); 
      // 针织袖口：一圈奶白色的罗纹，盖在手腕上
      g.beginPath(); g.moveTo(-7.9 * s, 1.2 * s); g.quadraticCurveTo(0, 3.4 * s, 8.1 * s, 1.2 * s); g.lineTo(8.5 * s, 7.4 * s); g.quadraticCurveTo(0, 9.8 * s, -8.3 * s, 7.4 * s); g.closePath(); g.fillStyle = CUFF; g.fill();
      g.save(); g.clip(); g.fillStyle = CUFF_D; g.fillRect(3 * s, 0, 8 * s, 12 * s); g.strokeStyle = 'rgba(150,130,100,.45)'; g.lineWidth = 0.45 * s; for (let i = -7; i <= 7; i += 1.4) { g.beginPath(); g.moveTo(i * s, 1 * s); g.lineTo(i * 1.04 * s, 9.5 * s); g.stroke(); } g.restore();
      g.strokeStyle = line; g.lineWidth = 0.6 * s; g.stroke();
      if (!under) fingers(st, false); g.restore(); }
    function paw(st) { const gr = st.g;
      g.beginPath(); g.moveTo(-6.3 * s, 3 * s); g.bezierCurveTo(-7.2 * s, -2 * s, -7 * s, -6.5 * s, -5.6 * s, -8.5 * s - (1 - gr) * 1.2 * s); g.bezierCurveTo(-3 * s, -11.5 * s, 3.2 * s, -11.8 * s, 5.8 * s, -8.6 * s - (1 - gr) * 1 * s); g.bezierCurveTo(7.2 * s, -6.5 * s, 7.4 * s, -2 * s, 6.5 * s, 3 * s); g.closePath();
      g.fillStyle = fur; g.fill(); g.save(); g.clip(); g.fillStyle = furD; g.beginPath(); g.ellipse(8.2 * s, 0.5 * s, 4.2 * s, 10 * s, -0.2, 0, 6.283); g.fill(); g.fillStyle = furL; g.globalAlpha = 0.7; g.beginPath(); g.ellipse(-3.4 * s, -6.6 * s, 2.6 * s, 1.5 * s, -0.5, 0, 6.283); g.fill(); g.globalAlpha = 1; g.restore();
      g.strokeStyle = line; g.lineWidth = 0.6 * s; g.stroke(); }
    function fingers(st, front) { if (!showPaw) return; const gr = st.g; // 四个圆圆的指头：张开时在爪子顶上（指缝两道浅线），握东西时卷到前面一排
      const top = -8.6 * s + gr * 4.2 * s, ry = (2.3 - gr * 0.5) * s;
      for (let i = 0; i < 4; i++) { const fx = (-4.3 + i * 2.9) * s, fy = top - (i === 1 || i === 2 ? 0.7 * s : 0) * (1 - gr) - ry * 0.4 * (1 - gr);
        g.beginPath(); g.ellipse(fx, fy, 1.75 * s, ry, (i - 1.5) * 0.1 * (1 - gr), 0, 6.283); g.fillStyle = i === 3 ? furD : fur; g.fill(); g.strokeStyle = line; g.lineWidth = 0.55 * s; g.stroke();
        if (!gr) { g.fillStyle = furL; g.globalAlpha = 0.6; g.beginPath(); g.ellipse(fx - 0.4 * s, fy - ry * 0.4, 0.7 * s, 0.45 * s, 0, 0, 6.283); g.fill(); g.globalAlpha = 1; } }
      if (gr) { g.save(); g.translate(6.2 * s, -3.6 * s); g.rotate(-0.5); g.beginPath(); g.ellipse(0, -1.8 * s, 1.7 * s, 2.6 * s, 0, 0, 6.283); g.fillStyle = furD; g.fill(); g.strokeStyle = line; g.lineWidth = 0.55 * s; g.stroke(); g.restore(); } }
    /* 叶子滑翔伞：一片大叶子撑在头顶（叶脉、亮边、往下卷的叶缘），两根藤绳垂到横杆上；打开时从上面展开下来 */
    function glider(k) { const W = w * 0.62 * (0.6 + 0.4 * k), cx = w / 2 + Math.sin(t * 1.3) * w * 0.01, cy = -h * 0.12 + h * 0.16 * k, rot = Math.sin(t * 1.1) * 0.025 + (fp._hlx || 0) * 0.004;
      if(!PP.HANDS?.glider3d || S().fpHands===false){
      g.save(); g.translate(cx, cy); g.rotate(rot); g.globalAlpha = Math.max(0, Math.min(1, k * 1.4));
      const L2 = fp._hL, Rr = fp._hR, bar = [toScreen(L2, -1, 0, -10 * s), toScreen(Rr, 1, 0, -10 * s)];
      g.strokeStyle = '#7a5a30'; g.lineWidth = 1.4 * s; g.beginPath(); for (const [i, p2] of bar.entries()) { const ex = (i ? 1 : -1) * W * 0.42; g.moveTo(ex, h * 0.1); g.lineTo(p2[0]-cx+(i?1:-1)*6*s,p2[1]-cy); } g.stroke();
      g.beginPath(); g.moveTo(-W / 2, h * 0.11); g.bezierCurveTo(-W * 0.4, -h * 0.12, W * 0.4, -h * 0.12, W / 2, h * 0.11); g.bezierCurveTo(W * 0.25, h * 0.04, -W * 0.25, h * 0.04, -W / 2, h * 0.11); g.closePath();
      const gr = g.createLinearGradient(0, -h * 0.1, 0, h * 0.12); gr.addColorStop(0, '#9ad860'); gr.addColorStop(0.6, '#5cae3e'); gr.addColorStop(1, '#3f8a34'); g.fillStyle = gr; g.fill(); g.strokeStyle = '#2f6a2a'; g.lineWidth = 0.8 * s; g.stroke();
      g.strokeStyle = 'rgba(230,255,190,.55)'; g.lineWidth = 0.9 * s; g.beginPath(); g.moveTo(0, -h * 0.05); g.lineTo(0, h * 0.07); for (let i = -3; i <= 3; i++) { if (!i) continue; const xx = i * W * 0.12; g.moveTo(0, -h * 0.03 + Math.abs(i) * h * 0.012); g.quadraticCurveTo(xx * 0.6, -h * 0.05 + Math.abs(i) * h * 0.015, xx, h * 0.0 + Math.abs(i) * h * 0.022); } g.stroke();
      g.restore(); g.globalAlpha = 1;
      if(!PP.HANDS?.build||S().fpHands===false||!fp.glide){
        g.strokeStyle = '#8a6038'; g.lineWidth = 2.2 * s; g.beginPath(); g.moveTo(bar[0][0] - 6 * s, bar[0][1]); g.lineTo(bar[1][0] + 6 * s, bar[1][1]); g.stroke();
      }
      }
      if (fp.glide) { g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 1.2; for (let i = 0; i < 7; i++) { const ph = (t * 1.6 + i / 7) % 1, side = i % 2 ? 1 : -1, xx = w / 2 + side * w * (0.32 + (i % 3) * 0.05), yy = h * (0.2 + (i * 0.11) % 0.6) + ph * h * 0.25; g.globalAlpha = Math.sin(ph * Math.PI) * 0.7; g.beginPath(); g.moveTo(xx, yy); g.lineTo(xx + side * w * 0.02, yy + h * 0.1); g.stroke(); } g.globalAlpha = 1; } } // 风从身边往后刮
    const inHand = (st, mir, fn) => { g.save(); g.translate(st.x * sx, st.y * sy); g.rotate(st.r); g.scale(st.k * mir, st.k); fn(); fingers(st, true); g.restore(); };
    const toScreen = (st, mir, lx, ly) => { const c = Math.cos(st.r), sn = Math.sin(st.r), X = lx * st.k * mir, Y = ly * st.k; return [st.x * sx + X * c - Y * sn, st.y * sy + X * sn + Y * c]; };
    // —— 手里的东西 ——
    const can = () => { g.save(); g.translate(-13 * s, -10 * s); // 铜绿色的旧水壶：壶身、壶嘴、莲蓬头、提手
      g.beginPath(); g.moveTo(-7 * s, -6 * s); g.lineTo(-17 * s, -15 * s); g.lineTo(-18.5 * s, -13.4 * s); g.lineTo(-7 * s, -1 * s); g.closePath(); g.fillStyle = shade(0, -15 * s, 0, 0, '#9cc9b9', '#5f9c8c', '#3f6f68'); g.fill(); ol(0.6);
      g.save(); g.translate(-18.4 * s, -15 * s); g.rotate(-0.75); g.beginPath(); g.ellipse(0, 0, 1.6 * s, 3 * s, 0, 0, 6.283); g.fillStyle = '#c8a050'; g.fill(); ol(0.5); g.restore();
      g.beginPath(); g.moveTo(-8 * s, -8 * s); g.lineTo(8 * s, -8 * s); g.quadraticCurveTo(9.5 * s, 2 * s, 7.5 * s, 7 * s); g.lineTo(-7.5 * s, 7 * s); g.quadraticCurveTo(-9.5 * s, 2 * s, -8 * s, -8 * s); g.closePath(); g.fillStyle = shade(-9 * s, 0, 9 * s, 0, '#3f6f68', '#6aa898', '#a8d8c4'); g.fill(); ol(0.7);
      g.beginPath(); g.ellipse(0, -8 * s, 8 * s, 2 * s, 0, 0, 6.283); g.fillStyle = '#2f5650'; g.fill(); ol(0.5); g.fillStyle = 'rgba(200,160,80,.9)'; g.fillRect(-8.6 * s, 1.5 * s, 17.2 * s, 1.6 * s);
      g.globalAlpha = 0.45; g.fillStyle = '#fff'; g.beginPath(); g.ellipse(4.4 * s, -1.5 * s, 1 * s, 4.5 * s, 0.05, 0, 6.283); g.fill(); g.globalAlpha = 1;
      g.beginPath(); g.moveTo(-4 * s, -8.5 * s); g.bezierCurveTo(-2 * s, -17 * s, 12 * s, -16 * s, 13 * s, 0); g.strokeStyle = line; g.lineWidth = 3 * s; g.stroke(); g.strokeStyle = '#5f9c8c'; g.lineWidth = 1.8 * s; g.stroke(); g.restore(); };
    const pouch = () => { g.save(); g.translate(0, -12 * s); // 麻布种子袋，口上扎着绳，袋口露出几颗种子
      blob([[-8 * s, 8 * s], [-9 * s, -2 * s], [-4 * s, -7 * s], [4 * s, -7 * s], [9 * s, -2 * s], [8 * s, 8 * s], [0, 10 * s]]); g.fillStyle = shade(-9 * s, 0, 9 * s, 0, '#9a7448', '#c9a46c', '#e2c590'); g.fill(); ol(0.7);
      g.strokeStyle = 'rgba(120,90,50,.35)'; g.lineWidth = 0.4 * s; for (let i = -3; i <= 3; i++) { g.beginPath(); g.moveTo(i * 2.2 * s, -5 * s); g.lineTo(i * 2.4 * s, 8 * s); g.stroke(); }
      g.beginPath(); g.ellipse(0, -7 * s, 4.5 * s, 1.6 * s, 0, 0, 6.283); g.fillStyle = '#5a4026'; g.fill(); for (let i = 0; i < 5; i++) { g.fillStyle = i % 2 ? '#e8d090' : '#a8743a'; g.beginPath(); g.ellipse((-2.6 + i * 1.3) * s, -7.4 * s + (i % 2) * 0.5 * s, 0.7 * s, 0.5 * s, i, 0, 6.283); g.fill(); }
      g.strokeStyle = '#6a4a2a'; g.lineWidth = 0.9 * s; g.beginPath(); g.moveTo(-5 * s, -5 * s); g.quadraticCurveTo(0, -3.5 * s, 5 * s, -5 * s); g.stroke(); g.restore(); };
    const basket = () => { g.save(); g.translate(2 * s, -14 * s); // 藤编小篮子，收的菜一样样堆进去
      const n = Math.min(4, Math.floor(el / 0.75 + 0.6)), veg = [['#f08a3a', '#4c9a48'], ['#e04a3a', '#3f8a40'], ['#f0c040', '#5aa050'], ['#a04aa0', '#4c9a48']];
      for (let i = 0; i < n; i++) { const vx = (-5 + i * 3.4) * s, vy = -5.5 * s - (i % 2) * 1.2 * s; g.fillStyle = veg[i][0]; g.beginPath(); g.ellipse(vx, vy, 2.6 * s, 2.3 * s, 0, 0, 6.283); g.fill(); ol(0.45); g.fillStyle = veg[i][1]; g.beginPath(); g.ellipse(vx, vy - 2.6 * s, 0.9 * s, 1.5 * s, 0.3, 0, 6.283); g.fill(); }
      g.beginPath(); g.moveTo(-10 * s, -5 * s); g.lineTo(10 * s, -5 * s); g.lineTo(7.5 * s, 7 * s); g.lineTo(-7.5 * s, 7 * s); g.closePath(); g.fillStyle = shade(0, -5 * s, 0, 7 * s, '#d8a868', '#b8844a', '#8a5a30'); g.fill(); ol(0.7);
      g.strokeStyle = 'rgba(90,56,26,.6)'; g.lineWidth = 0.5 * s; for (let i = 0; i < 3; i++) { const yy = (-2 + i * 3) * s; g.beginPath(); g.moveTo(-9.4 * s + i * 0.6 * s, yy); g.lineTo(9.4 * s - i * 0.6 * s, yy); g.stroke(); } for (let i = -4; i <= 4; i++) { g.beginPath(); g.moveTo(i * 2.2 * s, -5 * s); g.lineTo(i * 1.7 * s, 7 * s); g.stroke(); }
      g.beginPath(); g.ellipse(0, -5 * s, 10 * s, 1.6 * s, 0, 0, 6.283); g.strokeStyle = line; g.lineWidth = 1.6 * s; g.stroke(); g.strokeStyle = '#d8a868'; g.lineWidth = 0.9 * s; g.stroke(); g.restore(); };
    const rod = () => { // 鱼竿：软木握把、绕线轮、细长的竿身（越往上越细），竿尖的位置记下来给鱼线用
      g.fillStyle = shade(-1.8 * s, 0, 1.8 * s, 0, '#a07448', '#d8b088', '#e8c8a0'); g.beginPath(); g.ellipse(0, -6 * s, 1.9 * s, 7 * s, 0, 0, 6.283); g.fill(); ol(0.5);
      g.beginPath(); g.moveTo(-1.1 * s, -12 * s); g.lineTo(-0.25 * s, -78 * s); g.lineTo(0.25 * s, -78 * s); g.lineTo(1.1 * s, -12 * s); g.closePath(); g.fillStyle = shade(-1 * s, 0, 1 * s, 0, '#5a3a22', '#8a5a34', '#b88a5a'); g.fill(); ol(0.4);
      for (let i = 0; i < 4; i++) { const yy = (-24 - i * 14) * s; g.strokeStyle = '#c8c8c8'; g.lineWidth = 0.4 * s; g.beginPath(); g.arc(-1.2 * s, yy, 0.9 * s, 0, 6.283); g.stroke(); }
      g.save(); g.translate(-3.2 * s, -1 * s); g.beginPath(); g.arc(0, 0, 3 * s, 0, 6.283); g.fillStyle = shade(-3 * s, 0, 3 * s, 0, '#5a6a70', '#9aaab0', '#cfd8dc'); g.fill(); ol(0.5); g.rotate(t * (p.fishing && p.fishing.ph === 'reel' ? 14 : 0)); g.strokeStyle = '#3a3a40'; g.lineWidth = 0.8 * s; g.beginPath(); g.moveTo(0, 0); g.lineTo(-3.5 * s, 0); g.stroke(); g.restore(); };
    const logs = () => { g.save(); g.translate(0, -5 * s); for (let i = 0; i < 3; i++) { const yy = (-i * 4.6 + (i === 2 ? 0 : 0)) * s, xx = (i === 2 ? 0 : (i ? 3 : -3)) * s; // 两只手抱着的三根柴
        g.beginPath(); g.rect(xx - 13 * s, yy - 2.4 * s, 24 * s, 4.8 * s); g.fillStyle = shade(0, yy - 2.4 * s, 0, yy + 2.4 * s, '#a87a4a', '#7a5030', '#4f321e'); g.fill(); ol(0.5);
        g.strokeStyle = 'rgba(40,24,12,.4)'; g.lineWidth = 0.4 * s; g.beginPath(); g.moveTo(xx - 10 * s, yy - 0.6 * s); g.lineTo(xx + 6 * s, yy - 0.9 * s); g.stroke();
        g.beginPath(); g.ellipse(xx + 11 * s, yy, 1.5 * s, 2.4 * s, 0, 0, 6.283); g.fillStyle = '#e2bc88'; g.fill(); ol(0.45); g.strokeStyle = 'rgba(140,90,50,.7)'; g.lineWidth = 0.35 * s; g.beginPath(); g.ellipse(xx + 11 * s, yy, 0.8 * s, 1.3 * s, 0, 0, 6.283); g.stroke(); } g.restore(); };
    const bun = (bites) => { g.save(); g.translate(-2 * s, -14 * s); // 小圆面包：咬一口少一块
      g.beginPath(); g.rect(-20 * s, -20 * s, 40 * s, 40 * s); for (let i = 0; i < bites; i++) { const a = -1.2 + i * 0.75; g.moveTo(Math.cos(a) * 8 * s + 3 * s, Math.sin(a) * 6 * s); g.arc(Math.cos(a) * 8 * s, Math.sin(a) * 6 * s, 3 * s, 0, 6.283, true); } g.clip('evenodd');
      g.beginPath(); g.ellipse(0, 0, 8 * s, 6 * s, 0, 0, 6.283); g.fillStyle = shade(0, -6 * s, 0, 6 * s, '#f0c070', '#d8984a', '#a8682a'); g.fill(); ol(0.6);
      g.globalAlpha = 0.5; g.fillStyle = '#fff4d0'; g.beginPath(); g.ellipse(-2.4 * s, -3 * s, 3 * s, 1.3 * s, -0.3, 0, 6.283); g.fill(); g.globalAlpha = 1; g.fillStyle = '#f8ecd0'; for (let i = 0; i < 5; i++) { g.beginPath(); g.ellipse((-4 + i * 2) * s, (-1.5 + (i % 2) * 2) * s, 0.5 * s, 0.3 * s, i, 0, 6.283); g.fill(); } g.restore(); };
    const veg1 = () => { g.fillStyle = '#f08a3a'; g.beginPath(); g.ellipse(0, -13 * s, 2.6 * s, 2.3 * s, 0, 0, 6.283); g.fill(); ol(0.45); g.fillStyle = '#4c9a48'; g.beginPath(); g.ellipse(0.4 * s, -15.8 * s, 1 * s, 1.6 * s, 0.3, 0, 6.283); g.fill(); };
    const twoL=true;
    if (fp.glide || (fp.glideT && now - fp.glideT < 350)) { const k = fp.glide ? Math.min(1, (now - fp.glideT) / 300) : 1 - (now - fp.glideT) / 350; glider(k); } // 左手在画面里
    // 画的先后：先左手（远一点），再右手；握着的东西夹在掌心和卷起的指头之间
    g.shadowColor = 'rgba(20,10,30,.28)'; g.shadowBlur = 3 * s; g.shadowOffsetY = 1.2 * s;
    const L = fp._hL, Rh = fp._hR, Lheld = kind === 'seed' || kind === 'sow' ? pouch : kind === 'harvest' ? basket : null;
    if (!PP.HANDS || S().fpHands === false) { /* 关掉手的时候还用平面的手持物；开着时手和手里的东西都是 3D（buildVM） */
    if (twoL) { arm(L, -1, true); g.shadowColor = 'transparent'; inHand(L, -1, Lheld || (() => {})); g.shadowColor = 'rgba(20,10,30,.28)'; }
    if (kind === 'wood') { arm(Rh, 1, true); g.shadowColor = 'transparent'; const mx = (L.x + Rh.x) / 2 * sx, my = Math.min(L.y, Rh.y) * sy; g.save(); g.translate(mx, my); logs(); g.restore(); inHand(L, -1, () => {}); inHand(Rh, 1, () => {}); }
    else if (kind === 'eat') { arm(Rh, 1, true); g.shadowColor = 'transparent'; const mx = (L.x + Rh.x) / 2 * sx, my = Math.min(L.y, Rh.y) * sy + 2 * s; g.save(); g.translate(mx, my); bun(Math.min(4, Math.floor(el / 0.8))); g.restore(); inHand(L, -1, () => {}); inHand(Rh, 1, () => {}); }
    else { const held = kind === 'can' || kind === 'water' ? can : kind === 'rod' || kind === 'fish' ? rod : kind === 'snack' ? () => bun(0) : kind === 'harvest' && fp._hv ? veg1 : null;
      arm(Rh, 1, !!held || Rh.g > 0.3); g.shadowColor = 'transparent'; if (held || Rh.g > 0.3) inHand(Rh, 1, held || (() => {})); }
    }
    g.shadowColor = 'transparent';
    // 浇水：从莲蓬头洒下来的一串水（屏幕上往下落）
    if ((!PP.HANDS?.build || S().fpHands===false) && kind === 'water' && el > 0.45) { const [tx, ty] = toScreen(Rh, 1, -31.4 * s, -25 * s); for (let i = 0; i < 26; i++) { const k = ((t * 1.7 + i / 26) % 1), spread = (i % 5 - 2) * 1.4 * s; const px = tx - k * 4 * s + spread * k * 2, py = ty + k * k * 40 * s + k * 6 * s; g.globalAlpha = 0.75 * (1 - k); g.fillStyle = '#bfe6ff'; g.beginPath(); g.ellipse(px, py, 0.6 * s, 1.4 * s, 0, 0, 6.283); g.fill(); } g.globalAlpha = 1; }
    // 撒种：甩手那一下，种子划着弧线往前下方飞出去
    if ((!PP.HANDS?.build || S().fpHands===false) && kind === 'sow' && fp._sowF != null) { const c = fp._sowF, [tx, ty] = toScreen(Rh, 1, 0, -12 * s); for (let i = 0; i < 9; i++) { const k = U.clamp((c - 0.5) / 0.4 + i * 0.03, 0, 1); if (k <= 0) continue; const px = tx - k * (18 + i * 3) * s, py = ty - Math.sin(k * Math.PI) * (6 + i % 3) * s + k * k * 26 * s; g.globalAlpha = 1 - k * 0.7; g.fillStyle = i % 2 ? '#e8d090' : '#a8743a'; g.beginPath(); g.ellipse(px, py, 0.7 * s, 0.5 * s, i, 0, 6.283); g.fill(); } g.globalAlpha = 1; }
    if (!PP.HANDS || S().fpHands === false) fp._tip = kind === 'rod' || kind === 'fish' ? toScreen(Rh, 1, 0, -78 * s).map((v, i) => v + (i ? y0 : x0)) : null;
    // 按光线染色：夜里偏蓝暗、黄昏偏暖、水下偏青
    const ph2 = phase(), tint = fp.under ? 'rgba(30,110,140,.38)' : ph2 === 'night' ? 'rgba(28,36,80,.42)' : ph2 === 'dusk' ? 'rgba(255,140,90,.16)' : null;
    if (tint) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = tint; g.fillRect(0, 0, cv.width, cv.height); g.globalCompositeOperation = 'source-over'; }
    ctx.drawImage(cv, x0, y0);
    }
  }

  function workHUD(ctx,x0,y0,w,h,now) {
    if(bigMap||fpMenu)return;
    const fw=fp.work&&now-fp.work.t0<fp.work.dur?fp.work:null;
    const pose=fp._vmPose, wk=pose?.wk || (fw&&[fw.tool,fw.label,fw.dur/1000]);
    const bb=fp.p?.bubble,said=bb&&!guided()&&(bb.text||bb.label);
    const done=fp._done, elapsed=now-(done?.t??-Infinity), completed=elapsed<1250;
    const pops=fp.pops;
    if(!wk&&!said&&!completed&&!pops?.length)return;
    const fs=U.clamp(Math.min(w,h)/39,11.5,16),cx=x0+w/2;
    ctx.save();ctx.font=mapFont(fs,500);ctx.textAlign='left';ctx.textBaseline='middle';
    function tag(text,cy,icon,k=null,alpha=1,green=false) {
      if(!alpha || !text)return;
      const track=k!=null, pad=fs*.72, iconSize=track?fs*1.83:fs*1.42;
      const limit=Math.min(w-22,fs*32),lines=[''];
      for(const letter of String(text)){
        const index=lines.length-1;
        if(lines[index] && ctx.measureText(lines[index]+letter).width>limit-3*pad-iconSize){
          if(index>=1){lines[index]=lines[index].slice(0,-1)+'…';break;}
          lines.push(letter);
        }else lines[index]+=letter;
      }
      const width=Math.ceil(Math.max(...lines.map(t=>ctx.measureText(t).width))+pad*3+iconSize);
      const height=Math.ceil(Math.max(iconSize,lines.length*fs*1.33)+fs*(track?.91:.87));
      const x=Math.round(cx-width/2),y=Math.round(cy-height/2),ix=x+pad+iconSize/2;
      const color=green?'#ddf7af':'#ffdfa0';
      ctx.save();ctx.globalAlpha=alpha;ctx.shadowColor='#111f2460';ctx.shadowBlur=9;ctx.shadowOffsetY=3;
      mapRound(ctx,x,y,width,height,height*.46);
      ctx.fillStyle=green?'#234e42ed':'#132d2dee';ctx.fill();ctx.shadowColor='transparent';
      ctx.lineWidth=1;ctx.strokeStyle=green?'#cfeaa875':'#f3dfaa85';ctx.stroke();
      if(track){
        ctx.lineCap='round';
        for(const [a,col]of [[1,'#ffedbd43'],[k,color]]){
          ctx.beginPath();ctx.arc(ix,cy,iconSize*.491,-Math.PI/2,Math.PI*(2*a-.5));
          ctx.strokeStyle=col;ctx.lineWidth=fs*.144;ctx.stroke();
        }
      }
      PP.CHART?.icon(ctx,icon,ix,cy,iconSize*(track?.706:.865),color);
      ctx.fillStyle='#fffbea';
      lines.forEach((s,i)=>ctx.fillText(s,x+2*pad+iconSize,cy+.5+(i-(lines.length-1)*.5)*fs*1.33,width-iconSize-3*pad));
      ctx.restore();
    }
    const y=y0+Math.max(fs*2,h*(h<490?.319:.277));
    if(wk){
      const k=U.clamp((pose?.wk?pose.el:(now-fw.t0)/1000)/wk[2],0,1);
      const symbol=fw?.coffee?'coffee':wk[0]==='water'?'water':fw?.site?.kind||'work';
      tag(wk[1],y,symbol,k);
    }else if(completed){
      tag(done.tx,y-fs*.7*elapsed/1250,'check',null,Math.min(1,(1250-elapsed)/470),true);
    }
    if(pops?.length) {
      fp.pops=pops.filter(q=>now-q.t<1600).slice(-2);
      fp.pops.forEach((q,i)=>{
        const f=(now-q.t)/1600;
        tag(q.tx,y0+h*.593-f*fs*.74+i*fs*2.52,'check',null,Math.min(1,2.2*(1-f)),true);
      });
    }
    if(said&&!wk&&!fp.pops?.length) {
      const alpha=U.clamp(Math.min(bb.t/.15,(bb.dur-bb.t)/.4),0,1);
      tag((fp.p.name||fp.p.d?.name||'伙伴')+' · '+said,y0+h*.735,'heart',null,alpha);
    }
    ctx.restore();
  }
  /* 浮岛是飘在天上的  /* 浮岛是飘在天上的：第一人称往下看是下面那片风景的大地（跟着你最近去的地方），身边有云，远处一圈山；地面慢慢往后退，像在飞 */
  const BIOME = {
    forest: ['#4f7a3c', '#6a9a48', '#3e6a34', '#8aa85a', '#c8b060'], meadow: ['#7ab04e', '#98c65a', '#c8c060', '#5f9a44', '#e0d080'], farm: ['#c8b060', '#9ac058', '#e0c870', '#7aa048', '#b08a50'],
    lake: ['#4f8a50', '#3f7aa8', '#6aa060', '#3f7aa8', '#8ab060'], desert: ['#e0c088', '#d4b070', '#e8cc98', '#c8a060', '#e0c088'], savanna: ['#c8b060', '#b8a050', '#a8a858', '#d0bc70', '#8a9a50'],
    jungle: ['#2f5a34', '#3f7040', '#24482a', '#4f8048', '#2f5a34'], beach: ['#3f8ab8', '#4f9ac0', '#e8d8a0', '#3f8ab8', '#6aaa60'], sea: ['#2f6a9a', '#3f7aa8', '#2f6a9a', '#4f8ab0', '#e0d0a0'],
    snow: ['#eef2f6', '#dfe6ee', '#cfd8e2', '#eef2f6', '#8aa0b0'], antarctic: ['#f2f6fa', '#e0e8f0', '#d0dce8', '#f2f6fa', '#4f7aa0'], mountain: ['#8a9a7a', '#6a8a5a', '#a8b0b8', '#eef2f6', '#5f7a4a'],
  };
  const BIOME_DEF = BIOME.meadow;
  function underScene() { const sc = destId() || S().scene; return PP.SCENES && PP.SCENES[sc] ? sc : 'meadow'; }
  function drawBelow(ctx, x0, y0, w, h, now, lo) {
    const cam = fpCam(), cyw = Math.cos(cam.yaw), syw = Math.sin(cam.yaw), cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch), f = 1 / Math.tan(cam.fov / 2);
    const P = (u, v, z) => { const mx = (u - cam.eye[0]) * 2.83, my = (v - cam.eye[1]) * 2.83, mz = (z - cam.eye[2]) * 1.155, rx = -mx * syw + my * cyw, fw = mx * cyw + my * syw, u2 = mz * cp - fw * sp, f2 = mz * sp + fw * cp; return f2 < 1 ? null : [x0 + w / 2 + (rx * f / (w / h)) / f2 * (w / 2), y0 + h / 2 - (u2 * f) / f2 * (h / 2), f2]; };
    const sc = underScene(), pal = BIOME[sc] || BIOME[(PP.SCENES[sc] && PP.SCENES[sc].biome) || ''] || BIOME_DEF, nightK = phase() === 'night' ? 1 : phase() === 'dusk' ? 0.35 : 0; // 按真的白天黑夜（阴天不算夜里）
    const horizon = y0 + h / 2 + Math.tan(cam.pitch) * f * (h / 2), K = h / 400;
    const fogA = (lo && lo.skyBot) ? lo.skyBot.map((v) => Math.round(v * 255)) : [207, 226, 240], fog = `rgb(${fogA.join(',')})`;
    const hx = (c) => { const n = parseInt(c.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
    const mixF = (c, t) => { const a = hx(c); t = Math.max(0, Math.min(1, t)); return `rgb(${a.map((x, i) => Math.round(x + (fogA[i] - x) * t)).join(',')})`; };
    const dark = (c, k) => { const a = hx(c); return '#' + a.map((x) => Math.max(0, Math.min(255, Math.round(x * k))).toString(16).padStart(2, '0')).join(''); };
    const hs = (a, b) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };
    // 0) 太阳 / 月亮和星星：方向固定在天上，跟着视线转
    const far = (az, el) => P(cam.eye[0] + Math.cos(az) * Math.cos(el) * 4000, cam.eye[1] + Math.sin(az) * Math.cos(el) * 4000, cam.eye[2] + Math.sin(el) * 4000 / 1.155 * 2.83);
    if (nightK < 0.5) { const s0 = !lo.rain && !wfx().storm && !wfx().snow && far(Math.atan2(lo.sun[1],lo.sun[0]),Math.atan2(lo.sun[2],Math.hypot(lo.sun[0],lo.sun[1]))); if (s0) { const R = h * 0.32, g = ctx.createRadialGradient(s0[0], s0[1], 0, s0[0], s0[1], R); g.addColorStop(0, 'rgba(255,250,225,0.95)'); g.addColorStop(0.08, 'rgba(255,240,190,0.75)'); g.addColorStop(0.35, 'rgba(255,230,180,0.18)'); g.addColorStop(1, 'rgba(255,230,180,0)'); ctx.fillStyle = g; ctx.fillRect(s0[0] - R, s0[1] - R, R * 2, R * 2); } }
    else { for (let i = 0; i < 90; i++) { const st = far(hs(i, 1) * 6.283, 0.08 + hs(i, 2) * 1.2); if (!st || st[1] > horizon) continue; ctx.globalAlpha = (0.35 + hs(i, 3) * 0.65) * nightK * (0.75 + 0.25 * Math.sin(now / 900 + i)); ctx.fillStyle = '#fff8e8'; const r = (hs(i, 4) < 0.15 ? 1.6 : 0.9) * K; ctx.fillRect(st[0] - r, st[1] - r, r * 2, r * 2); }
      const mo = far(2.4, 0.5); if (mo) { ctx.globalAlpha = 0.9 * nightK; const R = 10 * K, g = ctx.createRadialGradient(mo[0], mo[1], R * 0.6, mo[0], mo[1], R * 4); g.addColorStop(0, 'rgba(240,240,255,0.35)'); g.addColorStop(1, 'rgba(240,240,255,0)'); ctx.fillStyle = g; ctx.fillRect(mo[0] - R * 4, mo[1] - R * 4, R * 8, R * 8); ctx.fillStyle = '#f4f2e8'; ctx.beginPath(); ctx.arc(mo[0], mo[1], R, 0, 6.283); ctx.fill(); ctx.fillStyle = 'rgba(200,200,215,0.5)'; ctx.beginPath(); ctx.arc(mo[0] - R * 0.3, mo[1] - R * 0.2, R * 0.25, 0, 6.283); ctx.arc(mo[0] + R * 0.35, mo[1] + R * 0.3, R * 0.18, 0, 6.283); ctx.fill(); }
      ctx.globalAlpha = 1; }
    for(let i=0;i<26;i++){
      const upper=i<9, az=i*2.39996+now*(upper?.000002:.000004);
      const c=far(az,(upper?.31:.055)+hs(i,92)*(upper?.22:.15));
      if(!c || c[1]<y0-h*.26 || c[1]>y0+h*1.2)continue;
      const r=h*(upper?.034:.055)*(1+hs(i,93)*1.5);
      animeCloud(ctx,c[0],c[1],r,i,nightK>.5,upper?.55:.89);
    }
    // 1) 地面底色：地平线那儿雾蒙蒙的，越往下越清楚
    if (horizon < y0 + h) { const g = ctx.createLinearGradient(0, Math.max(y0, horizon), 0, y0 + h); g.addColorStop(0, fog); g.addColorStop(0.18, mixF(pal[0], 0.5)); g.addColorStop(1, pal[1]); ctx.fillStyle = g; ctx.fillRect(x0, Math.max(y0, horizon), w, y0 + h - Math.max(y0, horizon)); }
    const snowy=sc==='snow'||sc==='antarctic',sandy=sc==='desert'||sc==='savanna';
    skyline(ctx,x0,horizon,w,h,lo,u=>cam.yaw+Math.atan((u*2-1)*(w/h)/f));
    // 3) 地面：田（一垄一垄）、林子（一团团树冠）、草地、湖、村子（小房子），远的被雾吃掉；浮岛在飞，地面慢慢往后退
    const GZ = Z[0] - 400, T = 90, drift = (now / 1000) * 1.2, tiles = [];
    const cu = Math.floor(cam.eye[0] / T), cv = Math.floor((cam.eye[1] + drift) / T), water = sc === 'desert' ? '#6aa8b8' : '#4a8ab8';
    for (let a = -9; a <= 9; a++) for (let b = -9; b <= 9; b++) { const iu = cu + a, iv = cv + b, hsh = hs(iu, iv);
      const u0 = iu * T, v0 = iv * T - drift, ins = T * 0.04;
      const C4 = [[u0 + ins, v0 + ins], [u0 + T - ins, v0 + ins], [u0 + T - ins, v0 + T - ins], [u0 + ins, v0 + T - ins]], q = C4.map(([u, v]) => P(u, v, GZ)); if (q.some((x) => !x)) continue;
      const kind = snowy ? (hsh < 0.15 ? 'forest' : hsh < 0.22 ? 'lake' : 'meadow') : sandy ? (hsh < 0.08 ? 'lake' : hsh < 0.2 ? 'village' : 'meadow') : hsh < 0.3 ? 'field' : hsh < 0.55 ? 'forest' : hsh < 0.62 ? 'lake' : hsh < 0.7 ? 'village' : 'meadow';
      tiles.push({ q, C4, kind, col: pal[2 + Math.floor(hs(iv, iu) * 3)] || pal[0], d: (q[0][2] + q[2][2]) / 2, iu, iv }); }
    tiles.sort((A, B) => B.d - A.d);
    const at = (C4, s, t) => { const u = C4[0][0] + (C4[1][0] - C4[0][0]) * s, v = C4[0][1] + (C4[3][1] - C4[0][1]) * t; return P(u, v, GZ); };
    const poly = (pts) => { ctx.beginPath(); pts.forEach((p, k) => (k ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.closePath(); ctx.fill(); };
    for (const t of tiles) { const fz = Math.min(0.92, t.d / 2600), near = t.d < 1500, sz = (T / t.d) * f * (h / 2) * 2.83; // sz：这块地在画面上大概多宽
      ctx.fillStyle = mixF(t.kind === 'lake' ? pal[0] : t.col, fz); poly(t.q);
      if (sz < 6) continue;
      if (t.kind === 'field') { ctx.strokeStyle = mixF(dark(t.col, 0.78), fz); ctx.lineWidth = Math.max(0.6, sz / 90); const n = 7; ctx.beginPath(); for (let i = 1; i < n; i++) { const a2 = at(t.C4, i / n, 0.04), b2 = at(t.C4, i / n, 0.96); if (a2 && b2) { ctx.moveTo(a2[0], a2[1]); ctx.lineTo(b2[0], b2[1]); } } ctx.stroke(); }
      else if (t.kind === 'forest') { const n = near ? 16 : 7; for (let i = 0; i < n; i++) { const p0 = at(t.C4, 0.1 + hs(t.iu * 7 + i, t.iv) * 0.8, 0.1 + hs(t.iv * 5 + i, t.iu) * 0.8); if (!p0) continue; const r = sz * (0.07 + hs(i, t.iu) * 0.05); ctx.fillStyle = mixF(dark(pal[0], 0.72), fz); ctx.beginPath(); ctx.ellipse(p0[0], p0[1], r, r * 0.7, 0, 0, 6.283); ctx.fill(); ctx.fillStyle = mixF(dark(pal[0], 1.05), fz); ctx.beginPath(); ctx.ellipse(p0[0] - r * 0.25, p0[1] - r * 0.2, r * 0.55, r * 0.38, 0, 0, 6.283); ctx.fill(); } }
      else if (t.kind === 'lake') { const L3 = []; for (let k = 0; k < 14; k++) { const a2 = (k / 14) * 6.283, rr = 0.3 + 0.06 * Math.sin(a2 * 3 + t.iu); const p0 = at(t.C4, 0.5 + Math.cos(a2) * rr, 0.5 + Math.sin(a2) * rr); if (p0) L3.push(p0); } if (L3.length > 3) { ctx.fillStyle = mixF(water, fz); poly(L3); ctx.strokeStyle = `rgba(255,255,255,${0.25 * (1 - fz)})`; ctx.lineWidth = Math.max(0.6, sz / 120); const a2 = at(t.C4, 0.35, 0.45), b2 = at(t.C4, 0.6, 0.45); if (a2 && b2) { ctx.beginPath(); ctx.moveTo(a2[0], a2[1]); ctx.lineTo(b2[0], b2[1]); ctx.stroke(); } } }
      else if (t.kind === 'village' && near) { for (let i = 0; i < 6; i++) { const p0 = at(t.C4, 0.25 + hs(i, t.iv) * 0.5, 0.25 + hs(t.iu, i) * 0.5); if (!p0) continue; const r = sz * 0.035; ctx.fillStyle = mixF('#e8dcc8', fz); ctx.fillRect(p0[0] - r, p0[1] - r * 0.6, r * 2, r * 1.2); ctx.fillStyle = mixF(['#b85a48', '#8a5a3a', '#5a6a8a'][i % 3], fz); ctx.beginPath(); ctx.moveTo(p0[0] - r * 1.2, p0[1] - r * 0.6); ctx.lineTo(p0[0], p0[1] - r * 1.5); ctx.lineTo(p0[0] + r * 1.2, p0[1] - r * 0.6); ctx.closePath(); ctx.fill(); } }
      else if (t.kind === 'meadow' && near && !snowy) { ctx.fillStyle = mixF(dark(t.col, 1.12), fz); for (let i = 0; i < 4; i++) { const p0 = at(t.C4, hs(i, t.iu + 3), hs(t.iv + 3, i)); if (p0) { const r = sz * 0.05; ctx.beginPath(); ctx.ellipse(p0[0], p0[1], r * 1.6, r, 0, 0, 6.283); ctx.fill(); } } } }
    // 一条弯弯的河从远处流过来
    if (!sandy || sc === 'savanna') { ctx.strokeStyle = mixF(water, 0.25); ctx.lineCap = 'round'; let prev = null; for (let k = -24; k <= 24; k++) { const v = Math.round((cam.eye[1] + drift) / 40) * 40 + k * 40 - drift, u = CEN[0] + 260 + Math.sin((v + drift) / 330) * 160 + Math.sin((v + drift) / 97) * 30, p0 = P(u, v, GZ + 0.5); if (p0 && prev) { ctx.globalAlpha = Math.max(0.1, 1 - p0[2] / 2600); ctx.lineWidth = Math.max(1, (16 / p0[2]) * f * (h / 2) * 2.83); ctx.beginPath(); ctx.moveTo(prev[0], prev[1]); ctx.lineTo(p0[0], p0[1]); ctx.stroke(); } prev = p0; } ctx.globalAlpha = 1; ctx.lineCap = 'butt'; }
    // 地平线上一层薄雾
    if (horizon > y0 - h*.5 && horizon < y0 + h*1.1) {
      const mist=ctx.createLinearGradient(0,horizon-h*.04,0,horizon+h*.46);
      for(const [at,amount] of [[0,0],[.23,.45],[.35,1],[.48,.88],[.72,.28],[1,0]])
        mist.addColorStop(at,'rgba('+fogA.join(',')+','+amount+')');
      ctx.fillStyle=mist;ctx.fillRect(x0,horizon-h*.04,w,h*.5);
    }
    // 4) 云：一团团的，上面亮下面带一点灰蓝的影子；有的在脚下、有的在头顶，跟着风慢慢飘
    const clouds = [];
    for (let i = 0; i < 30; i++) { const r1 = hs(i, 11), r2 = hs(i, 12), r3 = hs(i, 13);
      const ang = r1 * 6.283, dist = 90 + r2 * 300, u = CEN[0] + Math.cos(ang) * dist, v = CEN[1] + Math.sin(ang) * dist + ((now / 1000) * 2 + i * 37) % 600 - 300, z = Z[0] - 140 + r3 * 280;
      const pp = P(u, v, z); if (pp) clouds.push([pp, 0.8 + r2 * 1.4, i]); }
    clouds.sort((A, B) => B[0][2] - A[0][2]);
    for(const [pp,sz,i] of clouds){
      const R=Math.min(h*.18,(sz*1480)/pp[2]*K);
      if(R<2||pp[1]<y0-R||pp[1]>y0+h+2*R)continue;
      animeCloud(ctx,pp[0],pp[1],R,i,nightK>.5,Math.max(.23,Math.min(.85,1.25-pp[2]/1500)));
    }
    // 5) 偶尔一小群鸟飞过
    if (nightK < 0.5) { const tt = (now / 1000) % 40; if (tt < 16) { ctx.strokeStyle = 'rgba(40,40,60,0.6)'; ctx.lineWidth = Math.max(1, K); for (let k = 0; k < 5; k++) { const b0 = P(CEN[0] - 160 + tt * 18 + k * 5, CEN[1] + 120 + (k % 2) * 6 + k * 3, Z[2] + 20 + Math.sin(tt * 2 + k) * 2); if (!b0) continue; const s2 = Math.max(2, 300 / b0[2]) * K, fl = Math.sin(now / 120 + k * 1.3) * 0.6; ctx.beginPath(); ctx.moveTo(b0[0] - s2, b0[1] - s2 * fl); ctx.quadraticCurveTo(b0[0] - s2 * 0.4, b0[1] - s2 * 0.5, b0[0], b0[1]); ctx.quadraticCurveTo(b0[0] + s2 * 0.4, b0[1] - s2 * 0.5, b0[0] + s2, b0[1] - s2 * fl); ctx.stroke(); } } }
    ctx.globalAlpha = 1;
  }
  function fpFrame(ctx) {
    const now = performance.now(), dt = Math.min(0.05, (now - fp.last) / 1000); fp.last = now;
    fpTick(dt); if (!fp) return;
    try { doorWalk(); } catch (e) {}
    if (PP.ECO && !destId() && now - (fp._pickT || 0) > 400) { fp._pickT = now; try { const msg = PP.ECO.nearPick(fp.q.u, fp.q.v); if (msg) gain(fp.p, msg); } catch (e) {} } /* 走到陨石、蘑菇圈、熟了的野草莓、神树的果子、野蜂窝底下：自动捡起来 */
    const lo = lightOpts(), x0 = L.vx0, y0 = L.vy0, w = L.vw, h = L.vh, c3 = (a) => `rgb(${a.map((v) => Math.round(v * 255)).join(',')})`;
    ctx.save(); ctx.beginPath(); ctx.rect(x0, y0, w, h); ctx.clip();
    const pix=fpQ()==='pixel',adaptive=S().fpAdaptive!==false;
    if(!pix&&adaptive){
      (fp._pace||=PP.PACE.create()).sample(now,[destId(),w,h,DPR()].join('/'),
        !!bigMap||fpMenu||document.hidden||!!G.uiDrag||!!fp.picnic);
    }else fp._pace=null;
    // 新远景按相机射线从三维空间中取样。延迟解码或资源不可用时保持已有天空。
    if (!lo.horizon?.info?.loaded){
    const sg = ctx.createLinearGradient(0, y0, 0, y0 + h); sg.addColorStop(0, c3(lo.skyTop || [0.48, 0.72, 0.91])); sg.addColorStop(1, c3(lo.skyBot || [0.81, 0.92, 0.98])); ctx.fillStyle = sg; ctx.fillRect(x0, y0, w, h);
    if(!lo.cave && !fp.under)try { drawBelow(ctx, x0, y0, w, h, now, lo); } catch (e) {}
    if(!lo.cave && !fp.under)try { const E0 = PP.ECO && PP.ECO.st(); if (E0 && E0.rainbow > Date.now()) { /* 雨后的彩虹：挂在东边的天上，走着转身才看得到 */ const cm = fpCam(), d = Math.atan2(Math.sin(0.4 - cm.yaw), Math.cos(0.4 - cm.yaw)), cxr = x0 + w / 2 + d / (cm.fov * 0.9) * w, hy = y0 + h * 0.5 + cm.pitch * h * 0.9, R = h * 0.75, k = Math.min(1, (E0.rainbow - Date.now()) / 300000);
      if (Math.abs(d) < 2.2) { ctx.save(); ctx.globalAlpha = 0.28 * k; ctx.lineWidth = R * 0.028; ['#ff5050', '#ffa040', '#ffe060', '#60d060', '#50a0ff', '#6060e0', '#a060d0'].forEach((c, i) => { ctx.strokeStyle = c; ctx.beginPath(); ctx.arc(cxr, hy, R - i * ctx.lineWidth, Math.PI, 0); ctx.stroke(); }); ctx.restore(); } } } catch (e) {}
    }
    fishTick(now);
    // 地图遮住世界后，地图、鼠标、计时、物理和咬钩仍每帧更新。只有被遮住的远景降低刷新率。
    const doingWork=fp.work&&(fp.work.cafeJob||fp.work.site||now<fp.work.t0+fp.work.dur);
    const canRest=bigMap&&!fp.auto&&!fp.keys.size&&!fp.swim&&!fp.air&&!doingWork&&!fp.fish&&!fp.glide&&!fp.picnic;
    const back=canRest&&bigMap.back;
    if(back&&back.scene===meshes.main&&back.rev===dirtyK&&back.id===destId()&&back.w===w&&back.h===h&&
       back.k===fpK()&&back.pix===pix&&back.cv.width===back.cw&&back.cv.height===back.ch&&now-back.time<123){
      ctx.imageSmoothingEnabled=!pix;
      ctx.drawImage(back.cv,x0,y0,back.cw*back.k,back.ch*back.k);
      ctx.imageSmoothingEnabled=false;
      miniR=null;drawMapPanel(ctx,x0,y0,w,h);ctx.restore();fpBar();return;
    }
    const s = scene(), t = now / 1000, dm = destId() ? PP.DEST.dyn(destId(), { schoolGPU:true,capturePet:cast3d?.begin(), t, bob:bobNow(now), bite:nativeBite(now), lampsOff: lampMask(), open: destOpen(now), player: fp.q, work: fp.work, progress: fp.work ? U.clamp((now-fp.work.t0)/fp.work.dur,0,1) : 0 }) : F.dyn({ lift:liftImage(),schoolGPU:true,capturePet:cast3d?.begin(), season:season(),snow:snowy(), gate: gateState(now), t, cut: null, cooking, fire: fort().fuel / 100, power: power(), pinkBed: !!(E().room || {}).bed, lights: lightK.map((k) => (k > 0.5 ? 1 : 0)), bob: bobNow(now), eye: [fp.q.u, fp.q.v, fp.q.z + (fp.swim ? SWE : EYE)], under: !!fp.under, bite: fishBite(now), relics: E().relics || {}, incense: Date.now() - ((E().shrine || {}).incense || 0) < 30 * 60000 });
    try { const cm = fpCam(), cy0 = Math.cos(cm.yaw), sy0 = Math.sin(cm.yaw); pets3d(dm, [-sy0, cy0], [-cy0, -sy0], (o) => (o === fp.p && cm.third < 0.6) || (destId() && o !== fp.p), true); } catch (e) {}
    dynMesh = (dm.p.length||dm.actorBatch||dm.school?.length) ? Object.assign(g3.upload(dm, dynMesh, true), { noShadow: true }) : null; lastScenes = castleScenes(s.gpu, dynMesh); lastLO = lo;
    if(fpCam().third<.6) {
      try{advanceHands(x0,y0,w,h,now);}
      catch(e){fp._vmPose=null;fp._herr=String(e.stack||e);}
    }else{
      fp._vmPose=null;fp._hn=now;fp._hyaw=fp.yaw;fp._hpit=fp.pitch;
      fp._hR=fp._hL=null;fp._tip=null;
    }
    let vmM = null; try { const hm = S().fpHands !== false && fpCam().third < 0.6 ? buildVM() : null; vmM = hm && hm.p.length ? (vmGpu = g3.upload(hm, vmGpu, true)) : null; } catch (e) { vmM = null; fp._herr = String(e && e.stack || e); }
    let cv = g3.draw(lastScenes, fpOpts({vm:vmM,beyond:beyondGate(now)})); if (cv && pix && pixOn()) cv = outline(cv);
    if (cv) { ctx.imageSmoothingEnabled = !pix; const k = fpK(); ctx.drawImage(cv, x0, y0, cv.width * k, cv.height * k); ctx.imageSmoothingEnabled = false; }
    if(bigMap){
      bigMap.back=canRest&&cv?{cv,k:fpK(),cw:cv.width,ch:cv.height,pix,w,h,rev:dirtyK,id:destId(),scene:s,time:now}:null;
      miniR=null;fp.aim=null;fp.aimT=-Infinity;drawMapPanel(ctx,x0,y0,w,h);ctx.restore();fpBar();return;
    }
    // 动物：同一个房间（或者都在外面）才看得见，按远近画成立着的纸片；第三人称时也画出主角自己
    const cam = fpCam(), cyw = Math.cos(cam.yaw), syw = Math.sin(cam.yaw), cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch), f = 1 / Math.tan(cam.fov / 2), myRoom = F.roomAt(fp.q.u, fp.q.v, fp.q.lv);
    const vis = [];
    for (const o of G.pets) { if (o.held) continue; const me = o === fp.p; if (me && cam.third < 0.6) continue; if (destId() && !me) continue;
      const q = me ? fp.q : o.isleSpot ? { u: o.isleSpot.u, v: o.isleSpot.v, z: o.isleSpot.z, lv: o.isleLv } : o.ip; if (!q) continue;
      if(!me&&((o._3d&&o._insideLens)||!sees(o,cam.eye,q)))continue;
      const mx = (q.u - cam.eye[0]) * 2.83, my = (q.v - cam.eye[1]) * 2.83, mz = ((q.z != null ? q.z : Z[q.lv]) - cam.eye[2]) * 1.155;
      const rx = -mx * syw + my * cyw, fw = mx * cyw + my * syw, u2 = mz * cp - fw * sp, f2 = mz * sp + fw * cp; if (f2 < 1) continue;
      vis.push({ o, me, d: f2, sx: x0 + w / 2 + (rx * f / (w / h)) / f2 * (w / 2), sy: y0 + h / 2 - (u2 * f) / f2 * (h / 2), px: ((o._3d?companions.height(o):PH) * 1.155 * f / f2) * (h / 2) }); }
    vis.sort((a, b) => b.d - a.d); fp.vis = vis; // 留给「准星对着哪个伙伴」用
    for (const v of vis) { const o = v.o, keep = [o.x, o.y, o.scaleMul, o.isleHide, o.hopY]; o.x = v.sx; o.y = v.sy; o.hopY = 0; o._backView = v.me; /* 第三人称：主角背对着镜头 */ o.scaleMul = U.clamp(v.px / ((PP.SPR.HUMAN && PP.SPR.HUMAN.has(o.d.species) ? 37 : 28) * G.S), 0.15, 10); o.isleHide = false; try { if (!o._3d) o.render(ctx); if (!v.me && v.d < 60 && (o.bubble || o.d.note)) { o._fpDraw = true; o.renderOverlay(ctx); } } catch (e) {} o._fpDraw = false; o._backView = false; [o.x, o.y, o.scaleMul, o.isleHide, o.hopY] = keep; }
    try { fpGlow(ctx, x0, y0, w, h, now, cam, cyw, syw, cp, sp, f, lo); } catch (e) {}
    if (fp.under) try { /* 保留薄薄的观察罩色调。光柱由水面折射和视线深度决定。 */
      const LK = waterAt(fp.q.u, fp.q.v) || F.LAKE, dep = U.clamp((LK.z - (fp.q.z + (fp.swim ? SWE : EYE))) / 18, 0, 1), gr = ctx.createLinearGradient(0, y0, 0, y0 + h);
      gr.addColorStop(0, `rgba(54,126,135,${0.045 + dep * 0.035})`); gr.addColorStop(1, `rgba(13,48,58,${0.08 + dep * 0.10})`); /* 距离雾由 3D 材质处理，这层只保留轻微水色，不能把近处遗迹压成黑蓝。 */ ctx.fillStyle = gr; ctx.fillRect(x0, y0, w, h);
    } catch (e) {}
    try { /* 空中飘的东西：白天是花瓣（风吹着斜斜地飘），晚上是一闪一闪的萤火虫；转头时跟着画面挪，像真的在空气里 */
      const id = destId(), biome = id && PP.DEST.B[id], autumn = season() === 'autumn';
      const frost=biome?biome.snowy||(snowy()&&!biome.dry&&!['sea','beach','desert','jungle','coffee','savanna','cave','undergrove'].includes(id)):snowy();
      const dry = biome?.dry || ['desert','savanna','beach'].includes(id);
      const ngt = !frost && !dry && (lo.lit || 0) > 0.6, P2 = fp.air2 = fp.air2 || Array.from({ length: 46 }, (_, i) => ({ x: Math.random(), y: Math.random(), z: 0.3 + Math.random() * 0.7, ph: Math.random() * 6.28 }));
      const dyaw = (fp._lastYaw == null ? 0 : fp.yaw - fp._lastYaw), dpit = (fp._lastPit == null ? 0 : fp.pitch - fp._lastPit); fp._lastYaw = fp.yaw; fp._lastPit = fp.pitch; const indoor=id?!!lo.cave||PP.DEST.rooms(id).some(r=>{
        const dx=fp.q.u-r.a[0],dy=fp.q.v-r.a[1];
        return Math.abs(dx*r.a[2]+dy*r.a[3])<r.b[0]&&Math.abs(dy*r.a[2]-dx*r.a[3])<r.b[1]&&fp.q.z+.5<r.b[3]&&fp.q.z>=r.b[2]-1;
      }):!!F.roomAt(fp.q.u,fp.q.v,fp.q.lv);
      const elapsed = Math.min(.1, Math.max(0, (now - (fp._airTime ?? now)) / 1000));
      fp._airTime = now;
      for (const a of (fp.under ? [] : P2)) { /* 水下不飘花瓣 */ a.x -= dyaw * 0.35 * a.z; a.y += dpit * 0.35 * a.z; if (ngt) { a.x += Math.sin(now / 1300 + a.ph) * .018 * elapsed; a.y += Math.cos(now / 1700 + a.ph) * .015 * elapsed; } else { a.x += (.023 + lo.wind*.06) * a.z * elapsed; a.y += (dry ? .004 : .034) * a.z * elapsed; }
        a.x = ((a.x % 1) + 1) % 1; a.y = ((a.y % 1) + 1) % 1; }
      const nShow = fp.under ? 0 : indoor ? 9 : lo.rain||lo.flakes ? 0 : dry ? 12 : frost ? 0 : ngt ? 18 : autumn ? 22 : season()==='spring' ? 30 : 10; /* 水下不飘花瓣 */ // 屋里白天：空气里漂着一点点被阳光照亮的灰尘
      for (let i = 0; i < nShow; i++) { const a = P2[i], px = x0 + a.x * w, py = y0 + a.y * h, sz = (0.7 + a.z * 1.5) * Math.min(w, h) / 500;
        if (ngt && !indoor) { const tw = 0.5 + 0.5 * Math.sin(now / 300 + a.ph * 3); if (tw < 0.15) continue; const g = ctx.createRadialGradient(px, py, 0, px, py, sz * 3); g.addColorStop(0, `rgba(230,255,150,${0.45 * tw})`); g.addColorStop(1, 'rgba(230,255,150,0)'); ctx.fillStyle = g; ctx.fillRect(px - sz * 3, py - sz * 3, sz * 6, sz * 6); }
        else if (indoor || dry || frost || (!autumn && season() !== "spring")) { const tw = 0.4 + 0.6 * Math.abs(Math.sin(now / 900 + a.ph * 2)), r2 = sz * 0.35; ctx.fillStyle = `rgba(255,236,190,${0.55 * tw})`; ctx.beginPath(); ctx.arc(px + Math.sin(now / 2200 + a.ph) * 6, py + Math.cos(now / 2600 + a.ph) * 5, r2, 0, 6.283); ctx.fill(); }
        else { ctx.save(); ctx.translate(px, py); ctx.rotate(now / 600 + a.ph); ctx.scale(1, 0.55 + 0.45 * Math.sin(now / 300 + a.ph)); ctx.fillStyle = autumn ? (i%2 ? '#d78942' : '#eec65a') : i % 3 ? 'rgba(255,196,214,.85)' : 'rgba(255,240,246,.9)'; ctx.beginPath(); ctx.ellipse(0, 0, sz, sz * 0.6, 0, 0, 6.283); ctx.fill(); ctx.restore(); } } } catch (e) {}
    if(fp.ripplesAt)waterCrossing(ctx,x0,y0,w,h,now);
    if (cam.third < 0.6 && fp._vmPose) { try { drawHands(ctx, x0, y0, w, h, now); } catch (e) { fp._herr = String(e && e.stack || e); } }
    // 野餐相片截取此时的画面，保留现场与手里的食物，清掉准星、地名和动作提示。
    if(fp.lift){
      miniR=null;fp.aim=null;fp.aimT=-Infinity;liftStatus(ctx,x0,y0,w,h);
      ctx.restore();fpBar();return;
    }
    if(fp.picnic&&!bigMap){
      miniR=null;fp.aim=null;fp.aimT=-Infinity;
      ctx.restore();fpBar();return;
    }
    try { /* 鱼线：从右下角手里的鱼竿尖拉到浮漂；咬钩时浮漂那儿一圈圈水花 */ const bb = bobNow(now); if (bb) { const mx = (bb.u - cam.eye[0]) * 2.83, my = (bb.v - cam.eye[1]) * 2.83, mz = (bb.z + 0.3 - bb.dip - cam.eye[2]) * 1.155, rx = -mx * syw + my * cyw, fw = mx * cyw + my * syw, u2 = mz * cp - fw * sp, f2 = mz * sp + fw * cp;
        if (f2 > 1) { const bx = x0 + w / 2 + (rx * f / (w / h)) / f2 * (w / 2), by = y0 + h / 2 - (u2 * f) / f2 * (h / 2); ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = 1.2; ctx.beginPath(); const tp = fp._tip || [x0 + w * 0.7, y0 + h * 0.46]; ctx.moveTo(tp[0], tp[1]); ctx.quadraticCurveTo((tp[0] + bx) / 2, Math.max(tp[1], by) + h * 0.06, bx, by); ctx.stroke();
          if (fp.fish && fp.fish.ph === 'bite') { const k = (now % 500) / 500; ctx.strokeStyle = `rgba(255,255,255,${0.8 * (1 - k)})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(bx, by + 4, 8 + k * 26, (8 + k * 26) * 0.35, 0, 0, 6.283); ctx.stroke(); } } }
    } catch (e) { fp._lineError=String(e); }
    const showingCatch=catchCard(ctx,x0,y0,w,h,now);
    // 准星 + 准星指着的东西
    const cur = !lookOn() && fp.mx != null && !fp.overUI && fp.mx >= x0 && fp.mx <= x0 + w && fp.my >= y0 && fp.my <= y0 + h ? [fp.mx - x0, fp.my - y0] : null;
    if(showingCatch){fp.aim=null;fp.aimT=-Infinity;fp.aimAt=null;}
    else aimUpdate(now,cur,x0,y0,w,h);
    workHUD(ctx,x0,y0,w,h,now);
    const cx0 = x0+w/2,cy0=y0+h/2;
    const occupied=fp._vmPose?.wk||(fp.work && now-fp.work.t0<fp.work.dur);
    if(!showingCatch&&!bigMap&&!fpMenu&&(!guided()||destId()!=='forest')&&(lookOn()||!cur)){
      // 准星始终留有空心。手在工作时收成一颗微小的点，给器具留出空间。
      const s=U.clamp(Math.min(w,h)/615,.76,1.39);
      ctx.save();ctx.translate(cx0,cy0);ctx.lineCap='round';
      if(occupied||!fp.aim){
        ctx.globalAlpha=occupied?.46:.95;ctx.beginPath();ctx.arc(0,0,s*(occupied?1.48:2.17),0,2*Math.PI);
        ctx.strokeStyle='#18332cc2';ctx.lineWidth=s*1.78;ctx.stroke();ctx.fillStyle='#fffced';ctx.fill();
      }else{
        for(const [line,color] of [[4,'#18282098'],[1.84,'#fff5cf']]){
          ctx.beginPath();ctx.lineWidth=s*line;ctx.strokeStyle=color;
          for(let i=0;i<4;i++){ctx.moveTo(0,-9.5*s);ctx.lineTo(0,-5.1*s);ctx.rotate(Math.PI*.5);}
          ctx.stroke();
        }
        ctx.beginPath();ctx.arc(0,0,s*1.14,0,Math.PI*2);ctx.fillStyle='#fffce6';ctx.fill();
      }
      ctx.restore();
    }
    const fs = U.clamp(Math.min(w, h) / 34, 11, 18); ctx.font = PP.FONT(fs); ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    const walkVisible=guided()&&!!document.body.classList.contains('walk-guided');
    if(!showingCatch&&!walkVisible)aimChip(ctx,x0,y0,w,h,fs);
    // 默认给左爪和地面留空间，H 可以展开，已设置的偏好继续沿用。
    if (!walkVisible&&!bigMap&&!showingCatch) { const KS = fp.swim ? [['WASD / 方向键', '前后左右游'], ['空格（按住）', '往上浮'], ['C / Ctrl（按住）', '往下沉'], ['Shift（按住）', '游动 / 上下加速'], destId()?['U','找岸 / 取消']:['E / 单击','拾取遗物'], destId()?['按住 I','跟游上岸']:['E（浮在池口）','上岸'], ['头灯', '天黑或深处自动亮'], ['M / Tab', '地图'], ['P', '设置'], ['V', '切换视角'], ['Q', '退出第一人称'], ['H', '隐藏说明']] : [['WASD', '移动'], ['空格', '跳 · 空中再按：滑翔伞'], ['Shift', '跑'], ['Ctrl / C', '蹲下'], ['E / F / 单击', '互动'], ['滚轮', '镜头远近'], ['B', '自己吃点东西'], ['M / Tab', '地图'], ['P', '设置'], ['V', '切换视角'], ['Z', '坐下 / 躺下'], ['按住 Alt', '放出鼠标'], ['R', '回到地面'], ['Q', '退出第一人称'], ['Esc', '老板键'], ['H', '隐藏说明']];
      if (!lookOn() && !fpMenu && lastPT !== 'touch') {
        KS.splice(KS.length - 1, 0, lookPref() && !fp.freeMouse ? ['单击', '锁定视角'] : ['移到边缘', '转动视角']);
      }
      // 小窗只保留当前最常用的操作，鼠标说明也随按键表排版，避免覆盖。
      if (w < 880 || h < 560) {
        KS.splice(fp.swim ? 6 : 5, KS.length - (fp.swim ? 6 : 5) - 1,
          ['M', '地图'], ['P', '全部按键'], ['Q', '退出视角']);
        if (!fp.swim) KS[1][1] = '跳 / 再按滑翔';
        if (!lookOn() && !fpMenu && lastPT !== 'touch') KS.unshift(lookPref() && !fp.freeMouse ? ['单击', '锁定视角'] : ['移到边缘', '转动视角']);
      }
      if(!fp.swim)KS.splice(KS.findIndex(k=>k[1]==='地图')+1,0,['G','传送门'],fp.cup?['J','喝一口']:['K','咖啡角']);
      const f3 = fs * 0.72; ctx.save(); ctx.font = PP.FONT(f3); ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
      if(S().fpKeysHide!==false){
        if(!showingCatch&&!fp.work?.site&&!fp._vmPose?.wk&&!fp.glide&&!fp.aim&&!fp.cup&&!fp.swim&&!fpMenu&&w>375){
          const compact=w<650||h<400,buttons=compact?[['G','传送门'],['H','操作']]:[['G','传送门'],['H','按键说明']];
          const size=U.clamp(f3,10.5,12),bh=size+16,cy=y0+h-bh*.5-9;
          ctx.font=mapFont(size,500);
          const widths=buttons.map(([,name])=>ctx.measureText(name).width+36),bw=widths[0]+widths[1]+6;
          let bx=x0+(w-bw)*.5;
          mapRound(ctx,bx,cy-bh/2,bw,bh,Math.min(13,bh*.5));ctx.fillStyle='rgba(23,45,44,.72)';ctx.fill();ctx.strokeStyle='#fff3c85c';ctx.lineWidth=1;ctx.stroke();
          ctx.textAlign='center';
          buttons.forEach(([k,name],i)=>{
            mapRound(ctx,bx+7,cy-8.5,17,17,5);ctx.fillStyle='#efeac8';ctx.fill();ctx.fillStyle='#314d49';ctx.font=mapFont(11,700);ctx.fillText(k,bx+15.5,cy+.5);
            ctx.fillStyle='#fff8e4';ctx.font=mapFont(size,500);ctx.fillText(name,bx+(widths[i]+23)*.5,cy+.5);
            bx+=widths[i];
          });
        }
      }
      else { const lh = f3 + 7, rows = Math.ceil(KS.length / 2), kwid = Math.max(...KS.map(([k]) => ctx.measureText(k).width)) + 12, twid = Math.max(...KS.map(([, t]) => ctx.measureText(t).width)), colW = kwid + twid + 18, bh = rows * lh + 10, bx = x0 + 8, by = y0 + h - bh - 8;
        ctx.fillStyle = 'rgba(30,24,40,.42)'; ctx.fillRect(bx, by, colW * 2 + 8, bh);
        KS.forEach(([k, t], i) => { const col = Math.floor(i / rows), row = i % rows, xx = bx + col * colW, yy = by + 5 + row * lh + lh / 2, kw2 = ctx.measureText(k).width + 8; ctx.fillStyle = 'rgba(255,246,216,.9)'; ctx.fillRect(xx + 6, yy - lh / 2 + 2, kw2, lh - 4); ctx.fillStyle = '#2a2030'; ctx.fillText(k, xx + 10, yy); ctx.fillStyle = '#fff6d8'; ctx.fillText(t, xx + kwid + 12, yy); }); }
      ctx.restore(); }
    // 走进一个房间：屏幕上方淡入房间名字（像原神进入新地方），两三秒后淡掉
    { const dest=destId(), submerged=fp.under;
      const rr=!dest&&!submerged&&F.roomAt(fp.q.u,fp.q.v,fp.q.lv);
      const md=!dest&&!submerged&&!rr&&F.MODS.find(q=>q.lv===fp.q.lv&&F.inMod(q,fp.q.u,fp.q.v));
      const key=dest?dest+(submerged?'#swim':'#shore'):submerged?'under':rr?rr.id:md?'m:'+md.id:'out:'+fp.q.lv;
      if(fp._roomK!==key){
        if(fp._roomK!=null)fp.roomPop={
          nm:dest?PP.DEST.N(dest):submerged?'水下古城':rr?rr.nm:md?md.name:'浮岛外面',
          sub:dest?(submerged?'水下':'岸上'):submerged?'古城之池':F.NAME[fp.q.lv],t:now
        };
        fp._roomK=key;
      }
      const rp = fp.roomPop; if (rp && now - rp.t < 2800) { const k = now - rp.t, al = k < 400 ? k / 400 : k > 2200 ? (2800 - k) / 600 : 1, fz = Math.min(w, h) / 16; ctx.save(); ctx.globalAlpha = al; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; const yy = y0 + h * 0.16;
        ctx.font = PP.FONT(fz); const tw = ctx.measureText(rp.nm).width; ctx.strokeStyle = 'rgba(255,246,216,.85)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(cx0 - tw / 2 - fz * 2.2, yy); ctx.lineTo(cx0 - tw / 2 - fz * 0.5, yy); ctx.moveTo(cx0 + tw / 2 + fz * 0.5, yy); ctx.lineTo(cx0 + tw / 2 + fz * 2.2, yy); ctx.stroke();
        ctx.fillStyle = 'rgba(30,24,40,.5)'; ctx.fillText(rp.nm, cx0 + 2, yy + 2); ctx.fillStyle = '#fff6d8'; ctx.fillText(rp.nm, cx0, yy); ctx.font = PP.FONT(fz * 0.42); ctx.fillStyle = 'rgba(255,246,216,.85)'; ctx.fillText(rp.sub, cx0, yy + fz * 0.85); ctx.restore(); } }
    if(!destId()&&!fpMenu&&!uiOpen()){
      PP.ARCHIVE?.toast(ctx,fp,x0,y0,w,h,now);
      if(fp.under)PP.CHANNELS?.hud.draw(ctx,fp,seaRoute(now),cam,aquaCollision(),x0,y0,w,h,now,S().fpKeysHide===false);
    }
    // 小地图（右上角）+ 在哪儿
    const rm = !destId() && !fp.under && F.roomAt(fp.q.u, fp.q.v, fp.q.lv), under = PP.SCENES && PP.SCENES[underScene()] ? PP.SCENES[underScene()].name : '', where = destId() ? `${PP.DEST.N(destId())} · 传送门那头（南边那扇门推开就回浮岛）` : `${fp.under ? '古城之池' : F.NAME[fp.q.lv]} · ${fp.under ? '水下古城' : rm ? rm.nm : '外面'}${under ? ' · 飘在' + under + '上空' : ''}`;
    if(S().fpMap!==false&&!bigMap){
      const ms=Math.round(U.clamp(Math.min(w,h)*.23,112,184)),mx=x0+16,my=y0+16;
      drawMap(ctx,mx,my,ms,ms,chartLevel(),false);
      const beacon=!destId()&&fp.under&&fp.beacon;
      const label=beacon?beacon.t:destId()?PP.DEST.N(destId()):fp.under?'水下古城':rm?rm.nm:F.NAME[fp.q.lv];
      const route=beacon&&seaRoute(now);
      const hint=route?route.at?'抵达':Math.max(1,Math.round(route.length))+' 格':'Tab';
      miniR=[mx,my,ms,PP.ATLAS.badge(ctx,mx,my,ms,label,hint,!!beacon)];
    }
    else if (!bigMap) { miniR = null; ctx.textAlign = 'left'; ctx.textBaseline = 'top'; ctx.font = PP.FONT(fs * 0.85); ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.fillText(where, x0 + 12, y0 + 12); }
    ctx.restore();
    fpBar();
  }
  // ---------- 遮挡、前景 ----------
  let occCv = null;
  function occlude(ctx) {
    if (!glOK || !lastScenes || !g3.ok()) return;
    const cuts = petCuts(); if (!cuts.length) return;
    const vo = viewOpts(); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const q of cuts) { x0 = Math.min(x0, q[0] - q[2] * 0.7); x1 = Math.max(x1, q[0] + q[2] * 0.7); y0 = Math.min(y0, q[1] - q[2] * 1.25); y1 = Math.max(y1, q[1] + q[2] * 0.2); }
    x0 = Math.max(0, Math.floor(x0)); y0 = Math.max(0, Math.floor(y0)); x1 = Math.min(vo.w, Math.ceil(x1)); y1 = Math.min(vo.h, Math.ceil(y1)); if (x1 <= x0 || y1 <= y0) return;
    const cv = g3.draw(lastScenes, Object.assign({}, vo, { pets: cuts, occ: true, cutPass: true, rips: [], scissor: [x0, y0, x1 - x0, y1 - y0] })); if (!cv) return;
    const q = pixK(), d = DPR(); ctx.save(); ctx.imageSmoothingEnabled = false;
    ctx.drawImage(cv, x0, y0, x1 - x0, y1 - y0, Math.round(L.vx0 * d) / d + x0 * q, Math.round(L.vy0 * d) / d + y0 * q, (x1 - x0) * q, (y1 - y0) * q); ctx.restore();
  }
  function renderFront(ctx) {
    if (fp) return;
    if (!G.isle || !L) return;
    try { occlude(ctx); } catch (e) { PP.oops && PP.oops(e, 'isle.occ'); }
    try { fOverlay(ctx); } catch (e) { PP.oops && PP.oops(e, 'isle.furn'); }
    const u = L.u, now = performance.now();
    ctx.save();
    for (const p of G.pets) { if (p.isleHide) continue; if (p.fishing) drawFishing(ctx, p, now); if (p.tool) drawTool(ctx, p, now); if (p.inBed) { if (p.action !== 'isleUse') p.inBed = null; else quilt(ctx, p); } }
    const fx = wfx(); if (cut == null && (fx.rain || fx.snow || flash > 0)) weatherTick(ctx, { x: L.vx0, y: L.vy0, w: L.vw, h: L.vh });
    if ((cut == null || cut >= 1) && !focus && PP.econ.unread()) { const x = scrU(MAILB.u, MAILB.v), y = scrV(MAILB.u, MAILB.v, 11 + Math.sin(now / 400) * 0.8); ctx.fillStyle = '#fffaf0'; ctx.strokeStyle = '#3a2630'; ctx.lineWidth = u * 0.4; ctx.beginPath(); ctx.rect(x - 2.6 * u, y - 2 * u, 5.2 * u, 4 * u); ctx.fill(); ctx.stroke(); ctx.strokeStyle = '#e8705a'; ctx.beginPath(); ctx.moveTo(x - 2.6 * u, y - 2 * u); ctx.lineTo(x, y + 0.3 * u); ctx.lineTo(x + 2.6 * u, y - 2 * u); ctx.stroke(); }
    ctx.restore();
    if (hover && hover.k !== 'ground' && hover.k !== 'hull' && !G.hoverPet && !press) { const t = hoverText(hover); if (t) PP.drawPixelLabel(ctx, t, Math.round(hover.lx), Math.round(Math.max(10, hover.ly)), { size: 12 }); }
    if (cbar) cBar();
  }
  const fmtLeft = (ms) => { const m = Math.ceil(ms / 60000); return m >= 60 ? `${Math.floor(m / 60)} 小时 ${m % 60} 分` : `${m} 分钟`; };
  function hoverText(h) {
    if (h.label) return h.label;

    return '';
  }

  // ---------- 鼠标手型 ----------
  const HAND = ['....kk......', '...kwwk.....', '...kwwk.....', '...kwwk.....', '...kwwkkk...', '...kwwkwwkk.', '.kkkwwkwwkwk', 'kwwkwwwwwwwk', 'kwwwwwwwwwwk', '.kwwwwwwwwwk', '..kwwwwwwwk.', '..kwwwwwwwk.', '...kkkkkkk..'];
  const OPENH = ['...k.k.k....', '..kwkwkwk.k.', '..kwkwkwkkwk', '..kwkwkwkwwk', 'k.kwwwwwwwwk', 'kwkwwwwwwwwk', 'kwwwwwwwwwwk', '.kwwwwwwwwwk', '.kwwwwwwwwk.', '..kwwwwwwwk.', '..kwwwwwwwk.', '...kkkkkkk..'];
  const BADGE = {
    enter: ['kkkkkkk', 'knnnnnk', 'knnnnnk', 'knnnynk', 'knnnnnk', 'knnnnnk', 'kkkkkkk'], fish: ['...k...', '...k...', '...k...', '...k...', 'k..k...', 'k..k...', '.kk....'], sow: ['.......', '..g.g..', '..ggg..', '...g...', '.nnnnn.', 'nnnnnnn', '.......'],
    water: ['.......', '..b....', '..b....', '.bbb...', '.bbb...', 'bbbbb..', '.bbb...'], harvest: ['..rr...', '.rrrr..', '.rrrr..', '..rr...', 'kkkkkk.', 'koooook', '.kkkkk.'], rest: ['kkkk...', '..k....', '.k.....', 'kkkk...', '...kkk.', '....k..', '...kkk.'],
    look: ['.kkk...', 'k...k..', 'k...k..', 'k...k..', '.kkk...', '....kk.', '.....kk'], fire: ['...r...', '..rr...', '.rror..', '.rooor.', 'rooyor.', '.royor.', '..rrr..'], mail: ['kkkkkkk', 'kwwwwwk', 'kkwwwkk', 'kwkwkwk', 'kwwkwwk', 'kwwwwwk', 'kkkkkkk'], trip: ['..rrr..', '.ryryr.', '.ryryr.', '..rrr..', '...k...', '..kkk..', '..kkk..'], cook: ['.......', 'k.....k', 'kkkkkkk', 'keeeeek', 'keeeeek', '.kkkkk.', '.......'],
  };
  const CCOL = { k: '#231c20', w: '#ffffff', n: '#a8703a', y: '#ffcf33', g: '#4cae4c', b: '#4a9ad8', r: '#e0453a', o: '#f08a3a', e: '#9a9aa8' };
  const curCache = {};
  function cursor(kind) {
    if (curCache[kind]) return curCache[kind];
    const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'), px = (rows, ox, oy, s, pad) => rows.forEach((row, j) => [...row].forEach((ch, i) => { if (ch !== '.') { x.fillStyle = CCOL[ch]; x.fillRect(ox + i * s - (pad || 0), oy + j * s - (pad || 0), s + 2 * (pad || 0), s + 2 * (pad || 0)); } }));
    px(kind === 'grab' ? OPENH : HAND, 0, 0, 2);
    const b = BADGE[kind]; if (b) { x.fillStyle = '#fff6e0'; x.strokeStyle = '#231c20'; x.lineWidth = 1.5; x.beginPath(); x.arc(23, 23, 8.2, 0, 6.3); x.fill(); x.stroke(); px(b, 16, 16, 2); }
    return (curCache[kind] = `url(${c.toDataURL()}) ${kind === 'grab' ? '12 12' : '9 1'}, pointer`);
  }

  // ---------- 能互动的东西 ----------
  // 固定陈设（fort.js 的 FIX）+ 你摆的家具（每件一个），宠物站在 at 用它
  const USE_LABEL = { sit: '坐一会儿（回体力）', rock: '摇一摇，打个盹', lamp: '摸一摸', climb: '爬上去看看', play: '玩毛线', warm: '窝一会儿', rug: '在上面打滚', sleep: '睡一觉（回体力）', write: '写日记', rummage: '翻一翻（说不定有小鱼干）', sniff: '闻一闻', table: '坐一坐，喝口热可可', book: '看书', piano: '弹一曲（心情变好）', nap: '窝进去打个盹', music: '放一张唱片，跳个舞', look: '看一看' };
  let propKey = '', propList = null;
  // 圆形摆件没有固定的正面。按房间本地坐标选向内且不穿入邻物的一侧，
  // 不依赖摆件纹饰朝向。椅子、镜子和工作台仍从正面互动。
  const everySide=new Set(['vase','hangplant','flamp','potplant','plant','lamp','candle','yarn','globe']);
  function useFrom(it,layout,box){
    const front=FURN.front(it);
    if((!everySide.has(it.f)&&!FURN.D[it.f].souvenir&&!FURN.D[it.f].exhibit) || !(E().layoutV>=10))return front;
    const room=it.room||'living',cu=(box[0]+box[2])/2,cv=(box[1]+box[3])/2;
    const blocks=[];
    for(const q of layout)if(q!==it && (q.room||'living')===room && !FURN.D[q.f].walk)
      blocks.push(FURN.rect(q,.3));
    for(const q of F.FIX)if(q.room===room)blocks.push(...(q.obL||q.ob));
    let found=null,score=Infinity;
    for(let a=0;a<8;a++){
      const angle=a*Math.PI/4,step=FURN.D[it.f].w*F.FS*.5+1.72;
      const u=it.u+Math.cos(angle)*step,v=it.v+Math.sin(angle)*step;
      if(!inRoomL(room,[u-.4,v-.4,u+.4,v+.4]) ||
          blocks.some(b=>u>b[0]-.45&&u<b[2]+.45&&v>b[1]-.45&&v<b[3]+.45))continue;
      const dist=(u-cu)**2+(v-cv)**2;
      if(dist<score){found=[u,v];score=dist;}
    }
    return found||FURN.front({...it,r:0});
  }
  function props() {
    const L0 = FURN.layout(E()), k = JSON.stringify(L0) + dirtyK; if (k === propKey && propList) return propList;
    propKey = k;
    const fix = F.FIX.map(f => {
      const o = { id:f.id, at:[f.at[0],f.at[1],f.lv], do:f.do, label:f.label, cur:f.cur, room:f.room, i:f.i };
      if (f.spot) {
        const {u,v,dz,yaw} = f.spot;
        o.spot = { u, v, z:Z[f.lv]+dz, yaw:yaw == null ? Math.atan2(f.at[1]-v, f.at[0]-u) : yaw+(f.F?.rot || 0) };
      }
      return o;
    });
    const fur = L0.map((it, i) => { const d = FURN.D[it.f], lv = F.roomLv(it.room || 'living'), R0 = rbox(it.room || 'living'), f0 = useFrom(it,L0,R0), fr = d.walk ? [U.clamp(it.u, R0[0] + 1.2, R0[2] - 1.2), U.clamp(it.v, R0[1] + 1.2, R0[3] - 1.2)] : [U.clamp(f0[0], R0[0] + 1, R0[2] - 1), U.clamp(f0[1], R0[1] + 1, R0[3] - 1)], st = FURN.seat(it), ffr = F.frameOf(it.room || 'living'), fw = F.toW(ffr, fr[0], fr[1]), sw = st ? F.toW(ffr, st.u, st.v) : null; return { id: FURN.PICK0 + i, f: it.f, it, room: it.room || 'living', at: [fw[0], fw[1], lv], spot: st ? { u: sw[0], v: sw[1], z: Z[lv] + st.z } : undefined, do: d.use, label: d.name + '：' + (d.act || USE_LABEL[d.use] || '看一看'), say: d.say, cur: ['sit', 'rock', 'warm', 'sleep', 'nap', 'rug'].includes(d.use) ? 'rest' : 'use' }; });
    for (const q of fur) if (q.spot) {
      // 长凳和床沿长边安置，琴凳面向琴键。玩家旋转家具后朝向也跟着变。
      const turn = q.f==='bed' || q.f==='bench' ? 0 : q.f==='piano' ? -1 : 1;
      q.spot.yaw = ((q.it.r || 0) + turn) * Math.PI / 2 + (F.frameOf(q.room)?.rot || 0);
    }
    return (propList = fix.concat(fur));
  }
  // 花房的花盆、阀门：标签跟着花盆里的情况变
  /* 花房里一株植物的小卡片：画、名字、简介、长到哪一步（进度条）、还要多久、浇水 / 温度 / 授粉的情况，下面是能做的事 */
  function potCard(i) {
    const LF = PP.LIFE, f = LF.potInfo(i), box = document.createElement('div'); box.className = 'potcard';
    if (!f) { box.innerHTML = '<p>这个花盆还空着。</p><p class="muted">在花房面板里挑一颗珍稀种子种下去吧。</p><div class="row"><button class="btn" data-a="open">打开花房面板</button></div>'; }
    else { const P = LF.PL[f.id], e = E(), pt = e.gh.pots[i], TN = LF.TEMPN, ST = ['种子', '发芽', '开花', '结果，可以收了'], pct = Math.round(Math.min(1, pt.g) * 100);
      const sp = (f.wet ? 1 : 0.25) * (f.tempOk ? 1 : 0.5), left = f.stage >= 3 ? 0 : f.stage === 2 && !f.pol ? -1 : Math.ceil(((f.stage < 2 ? 0.55 : 1) - pt.g) * (P.min || 60) / sp);
      box.innerHTML = `<div class="pc-top"><canvas width="96" height="96"></canvas><div><b class="pc-name">${f.name}</b><div class="muted">${P.about || ''}</div></div></div>
        <div class="pc-bar"><i style="width:${pct}%"></i>${[0, 15, 55, 100].map((x, k) => `<span style="left:${x}%">${['播种', '发芽', '开花', '成熟'][k]}</span>`).join('')}</div>
        <ul class="pc-st"><li>现在：<b>${ST[f.stage]}</b>${left > 0 ? `（还要大约 ${left >= 60 ? Math.round(left / 6) / 10 + ' 小时' : left + ' 分钟'}）` : left < 0 ? '（等授粉：蜜蜂会飞进来帮忙，你也可以自己授粉）' : ''}</li>
        <li>浇水：${f.wet ? '土是湿的 💧' : '<b class="bad">干了，该浇水了</b>（不浇水长得慢四倍）'}</li><li>温度：${f.tempOk ? '正合适' : `<b class="bad">它想要「${TN[f.temp]}」</b>（去调暖气阀门，长得快一倍）`}</li></ul>
        <div class="row">${!f.wet ? '<button class="btn" data-a="water">浇水</button>' : ''}${f.stage === 2 && !f.pol ? '<button class="btn" data-a="pol">授粉</button>' : ''}${f.stage >= 3 ? '<button class="btn" data-a="harv">收获</button>' : ''}<button class="btn ghost" data-a="open">花房面板</button></div>`;
      const c = box.querySelector('canvas').getContext('2d'); c.imageSmoothingEnabled = false; const im = LF.art(f.id, f.stage); c.drawImage(im, 0, 0, 96, 96); }
    box.addEventListener('click', (ev) => { const b = ev.target.closest('[data-a]'); if (!b) return; const a = b.dataset.a;
      if (a === 'open') { PP.econ.openPanel('gh'); return; } if (a === 'water' && LF.potWater(i)) PP.ui.toast('浇好水了'); if (a === 'pol' && LF.potPollinate(i)) PP.ui.toast('用小刷子授好粉了'); if (a === 'harv' && LF.potHarvest(i)) PP.ui.toast('收获啦！'); dirty(); potCard(i); });
    PP.ui.panel(f ? '花房 · ' + f.name : '花房 · 空花盆', box);
  }
  function propLabel(pr) {
    if(pr.do==='coffee'){
      const r=PP.COFFEE.record(),n=PP.COFFEE.pending();
      return '晨雾咖啡角 · '+(n?'继续'+n.label:r.cup?'我的'+PP.COFFEE.drinks[r.cup.drink].name:'磨豆、冲煮、品饮');
    }
    const L0 = PP.LIFE, TN = L0 ? L0.TEMPN : {};
    if (pr.do === 'pot') { const f = L0 && L0.potInfo(pr.i); return f ? `${f.name}：${['种子', '发芽了', '开花了', '可以收获了'][f.stage]}${f.wet ? '' : ' · 该浇水了'}${f.stage === 2 && !f.pol ? ' · 等授粉' : ''}${f.tempOk ? '' : ' · 想要' + TN[f.temp]}（点开花房面板）` : `花盆 ${pr.i + 1}：空着，种一颗稀有种子`; }
    if (pr.do === 'valve') { const e = E(), t = e && e.gh ? e.gh.temp : 'mild'; return `暖气阀门：现在是「${TN[t] || '温和'}」${fort().fuel < 10 ? '（锅炉没柴了，暖气不热）' : ''}（点开调）`; }
    if (pr.do === 'stoke') return `石炉：柴还剩 ${Math.round(fort().fuel)}%（点一下去柴房抱柴来添）`;
    if (pr.do === 'nest') return '鸟巢 · 安静地看小鸟';
    return pr.label;
  }
  // 门：外部视角点门 → 剖切进那一层
  const doorFor = (u, v, lv) => F.ENTRIES.find((d) => d.lv === lv && u > d.r[0] - 0.8 && u < d.r[2] + 0.8 && v > d.r[1] - 0.8 && v < d.r[3] + 0.8);
  const doorName = (d) => (d.room ? d.room.nm : '屋里');
  let pickC = { x: -1, y: -1, t: 0, id: 0 };
  function pickAt(x, y) {
    const now = performance.now(); if (pickC.x === x && pickC.y === y && now - pickC.t < 120) return pickC.id;
    let id = 0; try { id = glOK && lastScenes ? g3.draw(lastScenes, Object.assign(viewOpts(), { pickAt: [(x - L.vx0) / pixK(), (y - L.vy0) / pixK()], pets: petCuts() })) : 0; } catch (e) { id = 0; }
    pickC = { x, y, t: now, id }; return id;
  }
  function groundAt(x, y) { // 鼠标底下是哪块能走的地（先看高的）
    const a = area(), order = a.z.map((z, i) => i).filter((lv) => seenLv(lv)).sort((m, n) => n - m);
    for (const lv of order) { const [gu, gv] = toUV(x, y, a.z[lv]); if (!free(a, gu, gv, lv)) continue; if (cut == null && F.roomAt(gu, gv, lv)) continue; return { k: 'ground', u: gu, v: gv, z: a.z[lv], lv }; }
    return null;
  }
  const FIXK = { [PK.mail]: { k: 'mail', label: '信箱：看信', cur: 'mail' }, [PK.tap]: { k: 'tap', label: '水龙头：打水喝（解渴）', cur: 'water' }, [PK.balloon]: { k: 'balloon', label: '热气球：出门探险', cur: 'trip' }, [PK.fish]: { k: 'fish', label: '古城之池：钓鱼 / 下潜（往下看，水底是一整座古城）', cur: 'fish' }, [PK.shrine]: { k: 'shrine', label: '神龛：上香 · 许愿 · 还愿', cur: 'use' }, [PK.gate]: { k: 'gate', label: '门', cur: 'use' }, [PK.globe]: { k: 'globe', label: '地球转盘', cur: 'use' }, [PK.lever]: { k: 'lever', label: '随机拉杆：拉一下，地球乱转，停在哪儿门就通到哪儿', cur: 'use' }, [PK.workshop]: { k: 'workshop', label: '加工工坊：做鱼饵、熬果酱、留种、晾干花', cur: 'use' }, [PK.lift + 1]: { k: 'lift', lv: 1, label: '吊篮：坐上去，到二层、三层', cur: 'use' }, [PK.lift + 2]: { k: 'lift', lv: 2, label: '吊篮站：去一层、三层', cur: 'use' }, [PK.lift + 3]: { k: 'lift', lv: 3, label: '吊篮站：去一层、二层', cur: 'use' } };
  function hot(x, y) {
    hover = null;
    if (fp) { if (L && x >= L.vx0 && x <= L.vx1 && y >= L.vy0 && y <= L.vy1) return (hover = { k: 'fp', isle: true, cur: 'crosshair' }); return null; }
    if (!G.isle || !L || G.editing || !want()) return null;
    if (x < L.x0 || x > L.x1 || y < L.y0 || y > L.y1) return null;
    if (fedit && cut != null) {
      if (fdrag) { hover = { k: 'furn', i: fdrag.i, cur: 'grabbing', isle: true }; return hover; }
      const id = pickAt(x, y), i = id - FURN.PICK0, it = FURN.layout(E())[i];
      hover = it && F.roomLv(it.room || 'living') === cut ? { k: 'furn', i, label: FURN.D[it.f].name + '：按住拖动', cur: 'grab', isle: true, lx: x, ly: y - 12 * Math.min(2.5, L.u) } : { k: 'hull', cur: 'default', isle: true };
      return hover;
    }
    let h = null; const p = mainP();
    if (p && p.fishing && p.fishing.ph === 'bite' && Math.hypot(x - scrU(BOB.u, BOB.v), y - scrV(BOB.u, BOB.v, POOL.z)) < 16 * L.u) h = { k: 'fish', label: '快点！收竿', cur: 'fish' };
    if (!h) {
      const id = pickAt(x, y);
      if (id < 0) return null;
      if (destId()) {
        const target=hotFromId(id);
        return hover=target?{...target,isle:true,lx:x,ly:y-12*L.u}:{k:'hull',cur:'default',isle:true};
      }
      if (F.outdoorFixtures[id]) h = fixtureHot(id);
      else if (FIXK[id]) h = Object.assign({}, FIXK[id]);

      else if (id >= PK.deco && id < PK.deco + 6) { const i = id - PK.deco, d = (E().isleDeco || [])[i]; if (['bench', 'swing', 'hay'].includes(d)) h = { k: 'deco', i, id: d, label: { bench: '长椅：坐一会儿', swing: '秋千：荡一荡', hay: '干草垛：趴一会儿' }[d], cur: 'rest' }; }
      else { const pr = props().find((q) => q.id === id); if (pr && seenLv(pr.at[2]) && (cut != null || pr.room === 'garden' || F.MD?.[pr.room]?.kind === 'patio' || F.RM[pr.room]?.hut)) h = { k: 'prop', pr, label: propLabel(pr), cur: pr.cur }; }
      if (!h && cut == null) { // 外部视角：指到门 → 进去
        for (const lv of [3, 2, 1]) { for (const dz of [5, 3, 7]) { const [gu, gv] = toUV(x, y, Z[lv] + dz), d = doorFor(gu, gv, lv); if (d) { h = { k: 'door', d, label: `进${doorName(d)}（${F.NAME[lv]}）`, cur: 'enter' }; break; } } if (h) break; }
      }
      if (!h) h = groundAt(x, y) || { k: 'hull' };
    }
    h.isle = true; h.lx = x; h.ly = y - 12 * Math.min(2.5, L.u);
    h.cur = h.k === 'ground' || h.k === 'hull' ? 'default' : cursor(h.cur || 'use');
    hover = h; return h;
  }
  function mainP() { const p = PP.F.main(); return p && G.pets.includes(p) && !p.held ? p : null; }
  function down(h, x, y) {
    if (fp) { fpDown(x, y); return; }
    if (fedit && cut != null) { if (h && h.k === 'furn') { fStart(h.i, x, y); const it = FURN.layout(E())[h.i]; if (it) froom = it.room || 'living'; } else { fsel = -1; fBar(); } return; }
    press = { h, x, y, moved: false, ox: L.x1, oy: L.y1 };
    G.uiDrag = true; PP.refreshInteractive();
    const mv = (ev) => {
      if (!press) return;
      if (!press.moved && Math.hypot(ev.clientX - press.x, ev.clientY - press.y) > 6) press.moved = true;
      if (press.moved) { const dx = L.x0, dy = L.y0; S().islePos = { x: (press.ox + ev.clientX - press.x) / G.W, y: (press.oy + ev.clientY - press.y) / safeB() }; layout(); G.ground = groundY(); for (const p of G.pets) if (!p.held) { p.x += L.x0 - dx; p.y += L.y0 - dy; } PP.placeOrb && PP.placeOrb(); cBar(); document.body.style.cursor = 'grabbing'; }
    };
    const up = (ev) => {
      window.removeEventListener('mousemove', mv); window.removeEventListener('mouseup', up);
      const pr = press; press = null; G.uiDrag = false;
      if (pr && pr.moved) { layout(); S().islePos = { x: L.x1 / G.W, y: L.y1 / safeB() }; PP.save.soon(); } else if (pr) click(pr.h, ev.clientX, ev.clientY);
      document.body.style.cursor = 'default'; PP.refreshInteractive();
    };
    window.addEventListener('mousemove', mv); window.addEventListener('mouseup', up);
  }
  // 房间中心附近一个能站的点
  // 房间里随便一个空位（几只一起去同一个房间时不会叠在一起）
  const roomSpot = (rid) => { const r = RM[rid];
    for (let k = 0; k < 12; k++) { let m; if (r.c) { const a = Math.random() * 6.283, d = Math.random() * (r.c[2] - 1.6); m = [r.c[0] + Math.cos(a) * d, r.c[1] + Math.sin(a) * d]; } else { const lu = r.r[0] + 1.2 + Math.random() * (r.r[2] - r.r[0] - 2.4), lv2 = r.r[1] + 1.2 + Math.random() * (r.r[3] - r.r[1] - 2.4); m = r.rot ? F.toW(r, lu, lv2) : [lu, lv2]; }
      if (free(area(), m[0], m[1], r.lv) && !G.pets.some((q) => q.ip && q.ip.lv === r.lv && Math.hypot(q.ip.u - m[0], q.ip.v - m[1]) < 2.2)) return { u: m[0], v: m[1], lv: r.lv }; }
    const m = r.c ? [r.c[0], r.c[1] + 1] : r.rot ? F.toW(r, (r.r[0] + r.r[2]) / 2, (r.r[1] + r.r[3]) / 2) : [(r.r[0] + r.r[2]) / 2, (r.r[1] + r.r[3]) / 2 + 1]; const c = nearFree(area(), m[0], m[1], r.lv); return { u: c[0], v: c[1], lv: r.lv }; };
  function click(h, x, y) {
    if (!h) return;
    if (h.k === 'trail') return useTrail(h);
    if(h.k==='tackle')return tackleUse(h);
    if(h.k==='harbor')return harborUse(h);
    if(h.k==='resident')return observe(h);
    if (h.k==='country')return countryUse(h,x,y);
    if (destId() && !['dgate', 'lmk'].includes(h.k)) { PP.ui.toast(`在${PP.DEST.N(destId())}：按 F 用第一人称走走看；脚下那扇门推开就回浮岛`, 2.6); return; }
    if (h.k === 'fixture') return useFixture(h.id);
    const p = mainP(), go = (name, fn, ...args) => { if (p) { p.interrupt(true); p.inDoor = false; p.fishing = null; p.tool = null; p.run(name, fn, ...args); p._byYou = true; p._stayUntil = performance.now() + 25000; } };
    /* 它正在干你让它干的活（钓鱼、做饭……）：点到地面不打断它，免得一不小心就跑走了 */
    const WORK = ['isleFish', 'isleUse', 'isleDrink', 'isleMail'];
    if (h.k === 'ground' && p && WORK.includes(p.action) && p._byYou) { PP.ui.toast(`${p.name}正在忙，等它做完再走（点地面不会打断它）`, 1.6); return; }
    if (h.k === 'ground') { mark = { u: h.u, v: h.v, z: h.z, t: performance.now() }; go('isleGo', A.isleGo, h.u, h.v, h.lv); return; }
    if (h.k === 'hull') return;
    if (h.k === 'door' && !h.d) { setFocus('living', true); if (p) go('isleHouse', A.isleHouse, 'house'); return; } // 菜单里的“进屋”：去起居室
    if (h.k === 'door') { const d = h.d, r = d.room, c = r.c ? [r.c[0] + (d.inP[0] - r.c[0]) * 0.6, r.c[1] + (d.inP[1] - r.c[1]) * 0.6] : [d.inP[0] + (d.inP[0] - d.outP[0]) * 0.8, d.inP[1] + (d.inP[1] - d.outP[1]) * 0.8]; setCut(d.lv); go('isleGo', A.isleGo, c[0], c[1], d.lv); return; }
    if (h.k === 'exit') { setCut(null); return; } // 兼容：菜单里的“出门”
    if(h.k==='prop'&&h.pr.do==='chart'){gatePop();return;}
    if(h.k==='prop'&&h.pr.do==='exhibit'){archiveBook(false,FURN.D[h.pr.it.f].exhibit);popCheck();return;}
    if (h.k==='prop'&&h.pr.do==='voyage'){PP.SOUVENIR.use(h.pr.it);popCheck();return;}
    if (h.k==='prop' && h.pr.do==='coffee') return coffeeUse(h.pr);
    if (h.k === 'prop' && h.pr.do === 'pot' && PP.LIFE) { potCard(h.pr.i != null ? h.pr.i : h.pr.id - 160); return; } // 花盆：弹出这株植物自己的卡片
    if (h.k === 'prop') { const pk = { cookp: 'cook', dex: 'plant', craft: 'craft', store: 'bag', pot: 'gh', valve: 'gh' }[h.pr.do]; if (pk) PP.econ.openPanel(pk); if (cut == null && h.pr.at[2] !== 1) setCut(h.pr.at[2], true); go('isleUse', A.isleUse, h.pr); return; }
    if (h.k === 'deco') { go('isleSit', A.isleSit, { id: h.id, i: h.i, u: SLOTS[h.i][0], v: SLOTS[h.i][1] }); return; }
    if (h.k === 'shrine') { shrinePop(x, y); return; }
    if (h.k === 'workshop') { workshopPop(x, y); return; }
    if (h.k === 'gate') { if(S().gateSel)doorPush(false);else gatePop();return; } if (h.k === 'globe') { globeNext(); return; } if (h.k === 'lever') { leverPull(); return; } if (h.k === 'dgate') { doorPush(true); return; } if (h.k === 'lmk') { lmkUse(); return; }
    if (h.k === 'lift') { if (fp) liftPop(h.lv, x, y); else PP.ui.toast('吊篮：进第一人称（👁 → 第一人称）后点它，就能直接去别的楼层', 2.4); return; }
    if (h.k === 'mail') { go('isleMail', A.isleMail); PP.econ.openPanel('mail'); return; }
    if (h.k === 'fish') { if (p && p.fishing) { if (p.fishing.ph === 'bite') p.fishing.helped = true; return; } go('isleFish', A.isleFish); return; }
    if (h.k === 'balloon') { PP.econ.openPanel('trip'); return; }

    if (h.k === 'tap') { go('isleDrink', A.isleDrink); return; }
    if (h.k === 'door0' || h.k === 'home') { setFocus('living', true); if (p) go('isleGo', A.isleGo, ...Object.values(roomSpot('living'))); return; } // 菜单里的“进屋”：去起居室
  }
  const cropCache = {}, CROP_COL = { carrot: '#f08a3a', berry: '#e8405a', corn: '#ffd36a', sunflower: '#f6c43a', pumpkin: '#f2832a', tomato: '#e0402a', cabbage: '#9ad070', melon: '#3f8a44', tulip: '#f2a6c2' };
  function cropSpr(crop) {
    if (PP.LIFE && PP.LIFE.PL[crop]) return PP.LIFE.art(crop, 3);
    if (cropCache[crop]) return cropCache[crop];
    const a = PP.ART, s = a.spr(13, 13), C = CROP_COL[crop] || '#f08a3a';
    s.ell(6.5, 9, 5, 3.4, (nx, ny) => (ny < -0.3 ? '#86cc6a' : '#5aa64e')); s.vl(6, 2, 6, '#3f8a44');
    if (crop === 'corn') { s.rect(5, 1, 3, 8, C); s.vl(5, 1, 8, '#fff0a0'); } else if (crop === 'sunflower') { s.ell(6.5, 3.5, 3.6, 3.2, (nx, ny) => (nx * nx + ny * ny < 0.25 ? '#7a4a2a' : C)); } else if (crop === 'tulip') { s.rect(5, 1, 3, 3, C); s.rect(2, 3, 2, 3, '#ffd36a'); s.rect(9, 3, 2, 3, '#e8705a'); }
    else if (crop === 'carrot') { s.rect(3, 9, 3, 3, C); s.rect(8, 9, 3, 3, C); } else s.ell(6.5, 8.5, crop === 'berry' || crop === 'tomato' ? 2.6 : 4.6, crop === 'berry' || crop === 'tomato' ? 2.6 : 3.4, (nx, ny) => (ny < -0.4 ? PP.ART.mix(C, '#ffffff', 0.35) : C));
    return (cropCache[crop] = s.outline('#2a3a22').canvas());
  }
  PP.cropSpr = cropSpr;
  function seedPicker(i, x, y) {
    const actual=PP.COUNTRY.sites(destId()).find(s=>s.kind==='plot' && s.i===i);
    if(!actual || !fp || fpRange(countryTarget(actual.pk)) || PP.econ.plotInfo(i))return;
    const e=E(),I=PP.econ.ITEMS,J=PP.journal,requested=J.seedAt(actual.pk);
    const needs=new Map(J.shopping()?.missing.map(q=>[q.id,q.n]));
    const offers=new Map();
    const seeds=Object.keys(I).filter(k=>I[k].kind==='seed').map(k=>{
      const it=I[k],c=PP.econ.CROPS[it.crop],crop=I[c.item],have=e.bag[k]||0;
      const speed=PP.cropSpeed?.(it.crop)||1,minutes=Math.ceil(c.min*speed);
      const due=needs.get(c.item),time=minutes%60===0?minutes/60+' 小时':minutes+' 分钟';
      const priority=(k===requested?8:0)+(due?4:0)+(have?2:0)+(speed<1?1:0);
      // 自带种子和当面买种是两种不同的操作。走开取消或货架变化时不能另买一袋。
      const quote=have?null:PP.METRO.quickQuote?.('garden',k);
      offers.set(k,quote||(have?{id:k,own:true}:k));
      const disabled=quote?!quote.ok:!have&&e.fish<it.price;
      const label=have?'背包有 '+have+' 份':quote?.short||'买种 '+it.price+' 小鱼干';
      return {priority,due,html:`<button class="sp" data-k="${k}" ${disabled?'disabled':''} title="${esc(quote?.why||label)}">
        ${PP.METRO_ART.item(k)}
        <b>${crop.name}${due?'<span>缺 '+due+'</span>':''}</b>
        <small>约 ${time} · 卖 ${crop.sell}</small>
        <em>${esc(label)}</em></button>`};
    }).sort((a,b)=>b.priority-a.priority);
    const el=document.createElement('div');el.className='seedpick jr-seeds';
    el.setAttribute('role','dialog');el.setAttribute('aria-label','第 '+(i+1)+' 块菜地播种');
    el.innerHTML=`<div class="sp-head">${J.art.icon('field',22)}<b>${i+1} 号地 · 播种</b><small>共 ${seeds.length} 种 ${J.art.icon('down',15)}</small><span>小鱼干 ${e.fish}</span><button data-seed-close aria-label="关闭">×</button></div>
      <p>${e.metro?'优先用背包种子，缺种从澄湾买。':(e.firstBox?.garden||0)<6?'首箱可混选 6 袋，先用自留种。':'先用自留种，缺种去澄湾。'}<span class="seed-weather">天气和水分会改变成熟时间。</span>${seeds.some(s=>s.due)?'「缺」为清单差额。':''}</p>
      <div class="sp-list">${seeds.map(s=>s.html).join('')}</div>`;
    el.addEventListener('click', (ev) => {
      if(ev.target.closest('[data-seed-close]'))return PP.hud.close();
      const b=ev.target.closest('button.sp');if(!el.isConnected || !b || b.disabled)return;
      const k = b.dataset.k;
      if(!offers.has(k))return;
      PP.hud.close();cmd('plant',i,offers.get(k));
    });
    if (PP.hud) PP.hud.pop(el, { x, y });
    popCheck();
  }
  function cmd(a,b,c) {
    if(a!=='plant')return;
    const site=PP.COUNTRY.sites(destId()).find(s=>s.kind==='plot' && s.i===+b);
    if(!site || !fp)return questGo('plant');
    countryUse(countryTarget(site.pk),null,null,c);
  }
  // 兼容老接口：setInside('house') = 进起居室；false = 回到外面
  function setInside(v) {  if (v === 'house' || v === true) setFocus('living', true); else if (v === 'gh') setCut(1); else if (typeof v === 'number') setCut(v); else setCut(null); }

  // ---------- 主角在浮岛里过日子 ----------
  const day = () => { const e = E(); const d = today(); if (!e.isleDay || e.isleDay.d !== d) e.isleDay = { d, fish: 0, cook: 0 }; return e.isleDay; };
  const say = (p, t, d = 2.6) => { p._forceSay = true; p.say(Array.isArray(t) ? U.pick(t) : t, d); p._forceSay = false; };
  const bubble = (u, v, z) => PP.fx({ kind: 'dot', x: scrU(u, v), y: scrV(u, v, z), vx: U.rand(-8, 8), vy: U.rand(-30, -16), life: 1.4, col: U.pick(['#ffffff', '#cfeaf8', '#e8f6ff']), size: Math.max(2, L.u * 0.8) });
  const face = (p, u, v) => { const [a, b] = uvOf(p), r1 = rotUV(a, b), r2 = rotUV(u, v), d = ((r2[0] - r1[0]) - (r2[1] - r1[1])) * (mir() ? -1 : 1); if (Math.abs(d) > 0.05) p.facing = d > 0 ? 1 : -1; };
  const gain = (p, txt) => { if (fp && fp.p === p) { (fp.pops = fp.pops || []).push({ t: performance.now(), tx: txt }); return; } PP.fx({ kind: 'text', text: txt, x: p.x, y: p.y - 30 * G.S, vy: -28, life: 1.5, style: { size: 11, bg: '#bff0c0' } }); };
  const fxAt = (u, v, z, o) => PP.fx(Object.assign({ x: scrU(u, v), y: scrV(u, v, z), s: 1 }, o));
  /* 第一人称时主角是你在操控：从不自己走路，够得着就原地用，够不着就提示 */
  const REACH = 4.5;
  function* walkTo(p, u, v, run, lv = 1) { if (fp && fp.p === p) { const ok = Math.hypot(fp.q.u - u, fp.q.v - v) < REACH; if (!ok) PP.ui.toast('离得有点远，走近一些再用', 1.4); return ok; }
    if (walkPlan(p, u, v, lv, run)) yield () => !p.iw; const q = p.ip; return !!q && (q.lv || 0) === lv && Math.hypot(q.u - u, q.v - v) < 2.2; }
  const stuck=p=>{
    if(!G.isle)return;
    p.tool=null;p.fishing=null;
    say(p,U.pick(['过不去……','那边走不过去','咦，路被挡住了']),2);
    if(p.bubble)p.bubble.islandPath=true;
    p.anim='idle';
  };
  function* hop(p, to, T = 0.34) {
    const [u0, v0] = uvOf(p), z0 = p.isleSpot ? p.isleSpot.z : ipOf(p).z, hh = 2.2 + Math.abs(to.z - z0) * 0.25;
    face(p, to.u, to.v);
    const fromYaw = p.isleSpot?.yaw, tucked = p.isleSpot?.tucked;
    p.anim = tucked ? 'sit' : 'idle'; p.jolt(0, 2); yield 0.1;
    // 起跳时沿来路，越过扶手后再转向座椅前方。在空中完成转身，不让尾巴横扫窗棂。
    const pathYaw = Math.atan2(to.v-v0, to.u-u0), a = fromYaw ?? p._3dYaw ?? pathYaw;
    const turn = (to.yaw ?? pathYaw) - a, delta = Math.atan2(Math.sin(turn), Math.cos(turn));
    for (let t = 0; t < T; t += 1 / 60) {
      const k = t / T;
      p.isleSpot = { u:u0+(to.u-u0)*k, v:v0+(to.v-v0)*k, z:z0+(to.z-z0)*k+Math.sin(k*Math.PI)*hh };
      if (to.yaw != null || fromYaw != null) {
        const f = U.clamp((k-.07)/.789, 0, 1);
        p.isleSpot.yaw = a + delta * f * f * (3 - 2 * f);
      }
      p.x = scrU(p.isleSpot.u, p.isleSpot.v);
      p.anim = tucked && k < .165 || to.tucked && k > .832 ? 'sit' : k < .5 ? 'jump' : 'fall';
      yield 1 / 60;
    }
    p.isleSpot = { u:to.u, v:to.v, z:to.z, yaw:to.yaw, tucked:to.tucked };
    p.x = scrU(to.u, to.v); p.anim = to.tucked ? 'sit' : 'land'; p.jolt(0, 2.4); yield 0.12; p.anim = 'idle';
  }
  function* hopOff(p, at) { const lv = at[2] != null ? at[2] : 1; yield* hop(p, { u: at[0], v: at[1], z: Z[lv] }); p.isleSpot = null; setIp(p, at[0], at[1], lv); }
  A.isleWait = function* () { const p = this; p.anim = 'idle'; p.look = [0, 1]; if (Math.random() < 0.3) p.think(U.pick(['heart', 'note']), 1.2); yield U.rand(2.5, 4); };
  A.isleGo = function* (u, v, lv) { const p = this; yield* walkTo(p, u, v, null, lv == null ? 1 : lv); p.anim = 'idle'; p.look = [0, 1]; if (Math.random() < 0.3) p.think(U.pick(['heart', 'note', 'sparkle']), 1.2); yield U.rand(2, 4); };
  A.isleOut = function* () { const p = this; p.anim = 'idle'; p.eyes = 'happy'; p.jolt(0, -3); yield 0.4; yield* walkTo(p, HALL_OUT.u + U.rand(-2, 3), HALL_OUT.v + U.rand(1, 4)); p.eyes = 'open'; };
  A.isleMail = function* () { const p = this; if (!(yield* walkTo(p, ...F.mailStand()))) { stuck(p); return; } face(p, MAILB.u, MAILB.v); p.anim = 'jump'; p.jolt(0, -3); yield 0.35; p.anim = 'idle'; p.think('excl', 1.5); yield 1; if (PP.econ.unread()) say(p, '信箱里有信哦～', 3); yield 1.5; };
  A.isleDrink = function* () { const p = this; if (!(yield* walkTo(p, ...F.tapStand()))) { stuck(p); return; } face(p, TAP.u, TAP.v); p.anim = 'idle'; p.jolt(0, -2); yield 0.3; p.anim = 'eat'; for (let k = 0; k < 6; k++) { fxAt(TAP.u, TAP.v - 0.9, 3, { vy: 30, icon: 'drop', life: 0.3 }); yield 0.3; } p.n.thirst = 100; gain(p, '不渴了'); p.anim = 'idle'; p.eyes = 'happy'; p.think('heart', 1); yield 1; p.eyes = 'open'; };
  A.isleFish = function* () {
    const p = this;
    if (fp && fp.p === p) { if (Math.hypot(fp.q.u - BOB.u, fp.q.v - BOB.v) > 8 || fp.q.lv !== FISH.lv) { PP.ui.toast('走到湖边再钓', 1.4); return; } } /* 第一人称：池边哪儿都能钓 */
    else if (!(yield* walkTo(p, FISH.u, FISH.v, null, FISH.lv))) { stuck(p); return; } face(p, BOB.u, BOB.v); p.anim = 'sit';
    const set = (ph) => { p.fishing = Object.assign(p.fishing || {}, { ph, t0: performance.now() }); };
    set('cast'); p.jolt(0, -2); yield 0.8; ripple(BOB.u, BOB.v); yield 0.6; set('wait'); yield U.rand(3, 7); set('nibble'); ripple(BOB.u, BOB.v); yield U.rand(0.9, 1.6);
    set('bite'); ripple(BOB.u, BOB.v); p.eyes = 'wide'; p.think('excl', 0.8); yield () => !p.fishing || p.fishing.helped || performance.now() - p.fishing.t0 > 1500;
    if (!p.fishing) return;
    const helped = !!p.fishing.helped, d = day(), got = helped || Math.random() < (PP.FISHDEX && PP.FISHDEX.lucky() ? 0.75 : 0.55);
    p.fishing.got = got; set('reel'); ripple(BOB.u, BOB.v); p.anim = 'jump'; p.jolt(0, -3); yield 0.85;
    p.fishing = null; p.anim = 'idle';
    if (got && PP.FISHDEX) {
      const f = PP.FISHDEX.caught(p);
      if (d.fish < 14 && f.eff !== 'junk') { d.fish++; if (helped) PP.econ.addFish(1, `你帮${p.name}收竿`, true); }
      p.think(f.rare >= 3 ? 'sparkle' : 'heart', 1.6); if (f.rare >= 3) { p.anim = 'jump'; p.jolt(0, -5); yield 0.4; p.anim = 'idle'; }
      if (f.eff === 'puff') { say(p, ['噗——鼓成球了！', '哈哈哈哈'], 2.2); }
      if (f.id === 'boot') say(p, '……靴子？', 2);
    } else if (got && d.fish < 14 && (helped || Math.random() < 0.6)) { d.fish++; PP.econ.addFish(helped ? 2 : 1, helped ? `你帮${p.name}收竿，钓到一条鱼` : `${p.name}钓到一条鱼`); }
    else say(p, ['跑掉了……', '哎呀，只钓到一根水草', '下次一定！'], 2.5);
    p.eyes = 'happy'; p.n.fun = Math.min(100, p.n.fun + 15); yield 1.6; p.eyes = 'open';
  };
  function* cookJiggle(p) { p.anim = 'idle'; cooking = true; p.think(U.pick(['cake', 'bowl', 'bread']), 3); for (let k = 0; k < 9; k++) { p.jolt(k % 2 ? 1.5 : -1.5, k % 3 ? 0 : -1); yield 0.42; } cooking = false; }
  // 在菜谱里点「做」：主角跑到厨房灶台前做菜
  function cookAnim(p, name) {
    if (!G.isle || !p || !G.pets.includes(p) || p.held) return;
    const pr = Object.assign({}, props().find((q) => q.do === 'cookp'), { user: true });
    p.interrupt(true); p.fishing = null; p.tool = null;
    p.run('isleCookDish', function* () { if (!(yield* walkTo(p, pr.at[0], pr.at[1], null, pr.at[2]))) { stuck(p); return; } face(p, pr.at[0], 0); yield* cookJiggle(p); say(p, `「${name}」做好啦！`, 2.5); p.eyes = 'happy'; yield 1.2; p.eyes = 'open'; });
  }
  A.isleBedSleep = function* (pr) {
    const p = this;
    p.eyes = 'sleepy'; say(p, ['困了……', '要睡觉觉了', '呼——好困'], 1.6); p.anim = 'idle'; yield 1;
    if (pr.spot) yield* hop(p, pr.spot);
    p.facing = -p.facing; yield 0.3; p.facing = -p.facing; yield 0.3;
    p.anim = 'lie'; yield 0.6; p.anim = 'sleep'; p.eyes = 'closed'; p.sleeping = true; p.inBed = { t0: performance.now() };
    let t = 0, zz = 0; const dur = U.rand(18, 34);
    while ((t < dur && p.n.energy < 100) || (PP.sleepTime && PP.sleepTime())) { yield 0.5; t += 0.5; zz += 0.5; p.n.energy = Math.min(100, p.n.energy + 2.5); if (zz >= 2) { zz = 0; PP.fx({ x: p.x + p.facing * 6 * G.S, y: p.y - 14 * G.S, vx: 10, vy: -16, icon: 'zzz', life: 2.2, s: Math.max(1, G.S - 1) }); } }
    p.inBed = null; p.sleeping = false; p.anim = 'lie'; p.eyes = 'sleepy'; yield 0.8;
    p.anim = 'idle'; p.eyes = 'open'; p.jolt(0, -2); yield 0.3; p.jolt(0, -3);
    // 醒来说什么看现在真实的钟点：早上才说早上好，夜里只是打了个盹
    { const hr = new Date().getHours(); say(p, hr >= 5 && hr < 10 ? ['早上好～', '睡饱啦！天亮了'] : night() || hr >= 22 || hr < 5 ? ['打了个盹……天还黑着呢', '小睡了一会儿，精神多了'] : ['午觉睡得真香', '小睡了一会儿，精神满满'], 2); } p.eyes = 'happy';
    gain(p, '体力满了'); yield 1; p.eyes = 'open';
  };
  const propUse = (uses) => U.pick(props().filter((q) => uses.includes(q.do))) || null;
  /* 找个地方睡：床只有一张，几只伙伴各睡各的——床、宠物窝、懒人沙发、沙发、摇椅、扶手椅、靠垫；都被占了就在暖和的房间里找块空地趴着。
     不再全挤到卧室那一张床上 */
  const NAP_F = ['petbed', 'beanbag', 'sofa', 'cushions', 'rocker0', 'rocker', 'armchair'];
  function sleepSpot(p) {
    const stations=props(), nearby={all:G.pets,free:roomFree,door:nearPassage};
    // 一张床用完会释放。有人已经选定该床或身体放不下时，继续找其他室内位置。
    for(const bed of stations)if(bed.do==='sleep'){
      if(G.pets.some(o=>o!==p&&o._usePr===bed))continue;
      const plan=companions.restAt(p,bed,nearby);
      if(plan)return plan;
    }
    const quiet=(room,at)=>companions.restAt(p,{
      room,at,do:'sleep',floorOnly:true,spot:{u:at[0],v:at[1]}
    },nearby);
    const chairs=stations.filter(q=>NAP_F.includes(q.f));
    while(chairs.length){
      const seat=U.pick(chairs);
      chairs.splice(chairs.indexOf(seat),1);
      const plan=quiet(seat.room,seat.at);
      if(plan)return plan;
    }
    for(const rid of ['living','library','hall','attic','bedroom','dining']){
      const room=RM[rid];
      if(!room?.c)continue;
      const [u,v]=room.c, c=nearFree(area(),u,v,room.lv);
      if(!c)continue;
      const plan=quiet(rid,[c[0],c[1],room.lv]);
      if(plan)return plan;
    }
    return null;
  }
  A.isleSleep = function* () {
    const p=this, s=sleepSpot(p);
    if(!s){ yield* A.isleBedSleep.call(p,{}); return; }
    p._sleepAt={u:s.spot?.u??s.at[0],v:s.spot?.v??s.at[1],lv:s.at[2]};
    try { yield* A.isleUse.call(p,s); }
    finally { p._sleepAt=null; }
  };
  A.isleBed = function* () { yield* A.isleSleep.call(this); };
  A.isleChair = function* () { const pr = propUse(['sit', 'rock']); if (pr) yield* A.isleUse.call(this, pr); };
  A.isleGarden = function* () { const pr = propUse(['tend']); if (pr) yield* A.isleUse.call(this, pr); };
  A.isleSit = function* (sl) {
    const p = this, lv = 1, z = 0, at = [sl.u + 0.4, sl.v + 2, lv];
    if (!(yield* walkTo(p, at[0], at[1], null, lv))) { stuck(p); return; }
    if (sl.id === 'hay') { yield* hop(p, { u: sl.u, v: sl.v, z: z + 3.2 }); p.anim = 'lie'; p.eyes = 'sleepy'; yield U.rand(5, 10); p.n.energy = Math.min(100, p.n.energy + 12); gain(p, '+体力'); p.eyes = 'open'; yield* hopOff(p, at); }
    else if (sl.id === 'swing') { p.n.fun = Math.min(100, p.n.fun + 4); yield* hop(p, { u: sl.u, v: sl.v + 0.1, z: z + 3.4 }); p.anim = 'sit'; const x0 = p.x; for (let t = 0; t < 8; t += 1 / 30) { p.x = x0 + Math.sin(t * 2.4) * 2.4 * L.u; p.isleSpot.z = z + 3.4 + (1 - Math.cos(t * 4.8)) * 0.5; p.facing = Math.cos(t * 2.4) > 0 ? 1 : -1; yield 1 / 30; } p.x = x0; p.n.fun = Math.min(100, p.n.fun + 12); gain(p, '+心情'); yield* hopOff(p, at); }
    else { yield* hop(p, { u: sl.u, v: sl.v + 0.1, z: z + 2.6 }); p.anim = 'sit'; p.eyes = Math.random() < 0.5 ? 'happy' : 'open'; yield U.rand(5, 9); p.n.energy = Math.min(100, p.n.energy + 10); gain(p, '+体力'); p.eyes = 'open'; yield* hopOff(p, at); }
    p.anim = 'idle';
  };
  // 兼容：去某个地方（'house' 起居室 / 'gh' 花房 / false 庭院）
  A.isleHouse = function* (go) { const p = this; const t = go === 'house' || go === true ? roomSpot('living') : go === 'gh' ? roomSpot('green') : go === 'bed' ? roomSpot('bedroom') : { u: HALL_OUT.u + U.rand(-2, 4), v: HALL_OUT.v + U.rand(1, 5), lv: 1 }; if (!(yield* walkTo(p, t.u, t.v, null, t.lv))) { stuck(p); return; } yield U.rand(1, 3); };
  A.isleFurn = function* (k) { const pr = props().find((q) => q.f === k); if (pr) yield* A.isleUse.call(this, pr); };
  // 抱柴：去柴房抱一捆，到地窖的石炉添进去
  function* fetchWood(p) {
    const wood = props().find((q) => q.do === 'wood'), boiler = props().find((q) => q.do === 'stoke');
    /* 第一人称：你自己走。在柴堆旁 → 抱起一捆（手里拿着）；在石炉旁 → 手里有柴就添进去 */
    if (fp && fp.p === p) {
      const near = (pr) => pr && Math.hypot(fp.q.u - pr.at[0], fp.q.v - pr.at[1]) < REACH + 1;
      if (near(boiler)) { if (!fp.wood) { PP.ui.toast('手里没有柴：先去柴堆（甲板层）抱一捆', 2.2); return false; }
        fp.wood = false; p.tool = null; for (let i = 0; i < 4; i++) { p.jolt(0, i % 2 ? -2 : 2); yield 0.3; }
        PP.worldTime?.flush(); const f = fort(); f.fuel = Math.min(100, f.fuel + 35); PP.save.soon(); say(p, ['火旺起来了！', '屋里要暖和了', '热水马上就好'], 2); PP.ui.toast(`锅炉 ${Math.round(f.fuel)}%`, 1.6); yield 1; return true; }
      if (near(wood)) { p.anim = 'eat'; for (let i = 0; i < 3; i++) { p.jolt(i % 2 ? 1.5 : -1.5, 1); yield 0.3; } p.anim = 'idle'; fp.wood = true; say(p, ['抱一捆柴！拿去地窖的石炉', '嘿咻'], 2); yield 0.4; return true; }
      PP.ui.toast('离得有点远，走近一些再用', 1.4); return false;
    }
    if (!(yield* walkTo(p, wood.at[0], wood.at[1], null, 1))) { stuck(p); return false; }
    face(p, wood.at[0], wood.at[1]); p.anim = 'eat'; for (let i = 0; i < 3; i++) { p.jolt(i % 2 ? 1.5 : -1.5, 1); yield 0.3; } p.anim = 'idle'; p.tool = { k: 'wood', t0: performance.now() }; say(p, ['抱一捆柴！', '嘿咻'], 1.4); yield 0.4;
    if (!(yield* walkTo(p, boiler.at[0], boiler.at[1], null, boiler.lv != null ? boiler.lv : 1))) { stuck(p); return false; }
    face(p, boiler.at[0], boiler.at[1]); p.tool = null; for (let i = 0; i < 4; i++) { p.jolt(0, i % 2 ? -2 : 2); fxAt(boiler.at[0] + U.rand(-1, 1), boiler.at[1], Z[1] + 3, { vy: -40, icon: 'sparkle', life: 0.5 }); yield 0.3; }
    PP.worldTime?.flush(); const f = fort(); f.fuel = Math.min(100, f.fuel + 35); PP.save.soon(); gain(p, `石炉 ${Math.round(f.fuel)}%`); say(p, ['火旺起来了！', '屋里要暖和了', '热水马上就好'], 2); yield 1;
    return true;
  }
  A.isleStoke = function* () { yield* fetchWood(this); };
  // 站点只在动作执行时被占用。完成、被抱起或临时换角色都要归还座位。
  A.isleUse = function* (pr) {
    this._usePr=pr;
    try { yield* useAt.call(this,pr); }
    finally {
      this._usePr=null;
      this._restTarget=null;
      if(pr.spot||pr.restYaw!=null)this.isleSpot=null;
      if(pr.do==='sleep'){this.inBed=null;this.sleeping=false;}
    }
  };
  function* useAt(pr) {
    const p = this, d = day(), S2 = () => G.S, k = pr.do;
    const spark = (ic, n = 4, up = 20) => { for (let i = 0; i < n; i++) PP.fx({ x: p.x + U.rand(-12, 12) * S2(), y: p.y - up * S2(), vy: -30, icon: ic, life: 0.9, s: 1 }); };
    if (k === 'stoke' || k === 'wood') { yield* fetchWood(p); return; }
    if (pr.spot && fp?.p !== p) {
      pr = companions.restAt(p, pr, {all:G.pets, free:roomFree, door:nearPassage});
      if (!pr) { p.anim='idle'; say(p,'这里有点挤，换个宽敞的位置吧',2.1); yield 2.1; return; }
    }
    if((pr.spot || pr.restYaw!=null) && fp?.p!==p)
      p._restTarget={u:pr.spot?.u??pr.at[0],v:pr.spot?.v??pr.at[1],lv:pr.at[2]};
    if (!(yield* walkTo(p, pr.at[0], pr.at[1], null, pr.at[2] != null ? pr.at[2] : 1))) { stuck(p); return; }
    if (pr.spot) {
      const tucked = ['sit','read','rock','climb','piano'].includes(k);
      yield* hop(p, {...pr.spot, tucked});
    } else if (pr.restYaw != null) {
      if (Math.hypot(p.ip.u-pr.at[0],p.ip.v-pr.at[1]) > .2) { stuck(p); return; }
      p.isleSpot = {u:p.ip.u, v:p.ip.v, z:p.ip.z + (pr.restLift || 0), yaw:pr.restYaw, ground:true};
    }
    p.anim = 'idle';
    if (k === 'sleep') { yield* A.isleBedSleep.call(p, {}); }
    else if (k === 'cookp') {
      face(p,pr.at[0],0);yield* cookJiggle(p);
      if(!pr.user){
        p.n.hunger=Math.min(100,p.n.hunger+16);
        p.think('bowl',1.7);
      }
    }
    else if (k === 'dine') {
      p.anim='sit';yield .5;
      if(pr.user){
        const id=Object.keys(E().bag).find(id=>PP.econ.ITEMS[id]?.kind==='dish'&&E().bag[id]>0);
        if(id){PP.econ.feedItem(p,id);return;}
        say(p,'我们去厨房做道菜吧');p.think('bowl',2);
      }else{
        p.anim='eat';p.n.hunger=Math.min(100,p.n.hunger+16);
      }
      yield 2.5;
    }
    else if (k === 'bath') { face(p, pr.at[0], pr.at[1] - 3); p.anim = 'sit'; const hot = fort().fuel > 8; for (let i = 0; i < 12; i++) { bubble(pr.at[0] + U.rand(-3, 3), pr.at[1] - 4, ipOf(p).z + 5); if (i % 3 === 0) p.jolt(i % 2 ? 1 : -1, 0); yield 0.45; } p.anim = 'idle'; p.jolt(2, 0); yield 0.25; p.jolt(-2, 0); say(p, hot ? ['洗得香喷喷！', '热水好舒服～', '甩甩水！'] : ['水是凉的……锅炉没柴了', '冷冷冷！快去添柴']); p.n.fun = Math.min(100, p.n.fun + (hot ? 10 : 2)); yield 1.2; }
    else if (k === 'dex' || k === 'read') { p.anim = 'sit'; p.think('book', 3); yield U.rand(3.5, 6); say(p, U.pick(['原来月光蕨在森林最深处', '这本书里有好多鱼', '记下来：雪绒花喜欢凉快', '下次去探险带种子回来！'])); p.n.fun = Math.min(100, p.n.fun + 8); yield 1.5; }
    else if (k === 'wash') { face(p, pr.at[0] - 1.2, pr.at[1] - 2); for (let i = 0; i < 10; i++) { p.anim = i % 2 ? 'idle' : 'eat'; p.jolt(i % 2 ? 1.2 : -1.2, 0.6); PP.fx({ x: p.x + p.facing * 10, y: p.y - 12 * G.S, vx: U.rand(-20, 20), vy: U.rand(-50, -20), icon: i % 2 ? 'drop' : 'sparkle', life: 0.6 }); yield 0.24; } say(p, ['洗得香喷喷', '晾起来啦', '搓搓搓～'], 1.6); p.anim = 'idle'; yield 0.4; }
    else if (k === 'craft') { face(p, pr.at[0], pr.at[1] - 3); for (let i = 0; i < 8; i++) { p.anim = i % 2 ? 'idle' : 'crouch'; p.jolt(0, i % 2 ? -1.5 : 1); PP.fx({ kind: 'dot', x: p.x + p.facing * 10, y: p.y - 14 * G.S, vx: U.rand(-30, 30), vy: U.rand(-40, -10), life: 0.5, col: '#e8c890', size: 2 }); yield 0.3; } p.anim = 'idle'; say(p, ['叮叮当当～', '做好一个小鸟屋！', '锯木头真好玩']); p.n.fun = Math.min(100, p.n.fun + 10); yield 1.2; }
    else if (k === 'store') { p.anim = 'eat'; for (let i = 0; i < 5; i++) { p.jolt(i % 2 ? 1.5 : -1.5, 0); yield 0.3; } p.anim = 'idle'; say(p, ['种子都分好格子了', '这个抽屉里是向日葵种子']); yield 1.5; }
    else if (k === 'tele') { p.look = [0, -1]; p.anim = 'sit'; const fx = wfx(); yield 1.5; say(p, night() ? ['看到好多星星！', '那颗最亮的是什么星？', '月亮好圆'] : fx.rain ? ['云好厚……'] : ['看到远处的热气球了', '那边的云像一条鱼', '天好蓝']); p.n.fun = Math.min(100, p.n.fun + 10); yield 2.5; }
    else if (k === 'helm') { face(p, ...(F.RM.cockpit ? F.RM.cockpit.c : [12, 18])); p.anim = 'idle'; for (let i = 0; i < 6; i++) { p.jolt(i % 2 ? 2 : -2, 0); yield 0.35; } const pw = power(); say(p, wfx().rain > 0.3 ? ['帆收起一半，雨天慢慢飘', '往云少的地方转一点舵'] : ['风正好，帆鼓起来了！', '往那片云的方向转一点', '慢慢飘～']); p.n.fun = Math.min(100, p.n.fun + 10); yield 2; }
    else if (k === 'pump') { face(p, 37, 4); p.look = [0, -1]; yield 1.4; const wet = wfx().rain > 0.3; say(p, wet ? ['下雨了，屋顶的水槽在往水塔里灌水', '水塔满满的'] : ['水泵咕嘟咕嘟，把池子的水抽上去烧', '水塔的水是雨水和云里的雾接来的']); yield 2.4; }
    else if (k === 'nest') {
      face(p,NEST.u,NEST.v); p.anim='sit'; p.eyes='happy'; yield .65;
      say(p, night() ? '嘘，雏鸟们睡着了。' : ['小家伙正试着张开翅膀。','听，巢里有细细的啾啾声。'],2.3);
      yield 1.8; p.eyes='open';p.anim='idle';
    }
    else if (k === 'pot' || k === 'valve') { p.tool = { k: 'can', t0: performance.now(), pour: true }; for (let i = 0; i < 6; i++) { PP.fx({ x: p.x + p.facing * 14 * S2(), y: p.y - 12 * S2(), vy: 30, icon: 'drop', life: 0.4, s: 1 }); yield 0.25; } p.tool = null; if (k === 'pot' && pr.i != null && PP.LIFE) { const f = PP.LIFE.potInfo(pr.i); if (f && !f.wet) { PP.LIFE.potWater(pr.i,{auto:!pr.user,pet:p}); dirty(); gain(p, '浇好水了'); } else if (f && f.stage === 2 && !f.pol) { PP.LIFE.potPollinate(pr.i); gain(p, '授粉了'); } } p.think('flower', 1.4); yield 0.8; }
    else if (k === 'sit') { p.anim = 'sit'; p.eyes = 'sleepy'; p.think(U.pick(['book', 'note', 'heart']), 2.5); yield U.rand(5, 9); p.n.energy = Math.min(100, p.n.energy + 15); gain(p, '+体力'); p.eyes = 'open'; }
    else if (k === 'piano') { p.anim = 'sit'; for (let i = 0; i < 10; i++) { PP.fx({ x: p.x + U.rand(-10, 10), y: p.y - 24 * S2(), vy: -24, icon: 'note', life: 1, s: 1 }); p.jolt(0, i % 2 ? -1 : 1); yield 0.4; } p.n.fun = Math.min(100, p.n.fun + 15); gain(p, '+心情'); }
    else if (k === 'lamp') { p.anim = 'jump'; p.jolt(0, -4); spark('sparkle', 3, 26); yield 0.5; p.anim = 'idle'; say(p, night() ? ['亮晶晶的', '有它就不怕黑'] : ['晚上它会亮哦']); yield 1.4; }
    else if (k === 'warm') { p.anim = 'sit'; p.eyes = 'happy'; spark('heart', 1); yield U.rand(5, 8); p.n.energy = Math.min(100, p.n.energy + 6); p.eyes = 'open'; }
    else if (k === 'write') { p.anim = 'sit'; p.think('book', 2.5); for (let i = 0; i < 6; i++) { p.jolt(i % 2 ? 0.8 : -0.8, 0); yield 0.4; } say(p, ['今天也是开心的一天', '写下：钓到一条鱼', '日记：主人今天摸了我']); yield 2; }
    else if (k === 'rummage') { p.anim = 'eat'; for (let i = 0; i < 6; i++) { p.jolt(i % 2 ? 1.5 : -1.5, i % 3 ? 0 : -1); yield 0.3; } p.anim = 'idle'; if ((d.rum || 0) < 3 && Math.random() < 0.5) { d.rum = (d.rum || 0) + 1; PP.econ.addFish(1, `${p.name}翻到一条小鱼干`); spark('sparkle', 3); say(p, '翻到一条小鱼干！'); } else say(p, ['只有灰尘……', '找到一只旧袜子', '空的']); yield 1.6; }
    else if (k === 'water' || k === 'tend') { p.tool = { k: 'can', t0: performance.now(), pour: true }; for (let i = 0; i < 8; i++) { PP.fx({ x: p.x + p.facing * 14 * S2(), y: p.y - 12 * S2(), vy: 30, icon: 'drop', life: 0.4, s: 1 }); yield 0.25; } p.tool = null; p.think('flower', 1.4); p.n.fun = Math.min(100, p.n.fun + 8); if (k === 'tend' && !d.gh && Math.random() < 0.35) { d.gh = 1; PP.econ.give('tulip', 1); PP.ui.toast(`${p.name}在花房里剪了一朵郁金香，放进背包了`); } yield 1; }
    else if (k === 'look') { p.look = [0, -1]; p.anim = 'sit'; const fx = wfx(); p.think(fx.rain ? 'drop' : fx.snow ? 'sparkle' : night() ? 'moon' : 'note', 2.2); yield 2.4; say(p, pr.say || ['风景真好']); p.n.fun = Math.min(100, p.n.fun + 8); yield 2.4; }
    else if (k === 'drink') { p.anim = 'eat'; yield 2; p.n.thirst = 100; gain(p, '不渴了'); spark('heart', 1); p.anim = 'idle'; yield 0.8; }
    else if (k === 'sniff') { p.look = [0, -1]; p.think('flower', 2); yield 2.4; p.eyes = 'happy'; yield 1; p.eyes = 'open'; }
    else if (k === 'rock') { p.anim = 'sit'; p.eyes = 'sleepy'; for (let t = 0; t < 7; t += 0.2) { p.jolt(Math.sin(t * 3) * 1.5, 0); yield 0.2; } p.n.energy = Math.min(100, p.n.energy + 12); gain(p, '+体力'); p.eyes = 'open'; }
    else if (k === 'book') { p.anim = 'sit'; p.think('book', 3); yield 4; p.n.fun = Math.min(100, p.n.fun + 8); }
    else if (k === 'table') { p.anim = 'sit'; p.think('cake', 2.5); yield 3; p.n.thirst = Math.min(100, p.n.thirst + 10); }
    else if (k === 'rug') { p.anim = Math.random() < 0.5 ? 'knead' : 'roll'; yield U.rand(3, 6); p.n.fun = Math.min(100, p.n.fun + 6); }
    else if (k === 'play') { for (let i = 0; i < 4; i++) { p.anim = i % 2 ? 'roll' : 'crouch'; p.jolt(i % 2 ? 2 : -2, 0); yield 0.6; } p.eyes = 'happy'; spark('heart', 2); p.n.fun = Math.min(100, p.n.fun + 12); gain(p, '+心情'); yield 0.8; p.eyes = 'open'; }
    else if (k === 'climb') { p.look = [0, -1]; p.anim = 'sit'; say(p, pr.restYaw!=null ? ['我在旁边守着你','书梯旁也很舒服'] : ['好高！', '这里看得好远', '我是山大王']); yield 3; p.n.fun = Math.min(100, p.n.fun + 8); }
    else if (k === 'nap') { p.anim = 'sleep'; p.eyes = 'closed'; p.think('zzz', 2.5); yield U.rand(6, 10); p.n.energy = Math.min(100, p.n.energy + 20); gain(p, '+体力'); p.eyes = 'open'; }
    else if (k === 'music') { p.anim = 'dance'; for (let i = 0; i < 12; i++) { PP.fx({ x: p.x + U.rand(-14, 14), y: p.y - 26 * S2(), vy: -24, icon: 'note', life: 1, s: 1 }); yield 0.35; } p.n.fun = Math.min(100, p.n.fun + 15); gain(p, '+心情'); }
    else { p.look = [0, -1]; yield 2; }
    if (pr.spot) yield* hopOff(p, pr.at);
    else if (pr.restYaw != null) p.isleSpot = null;
    p.anim = 'idle'; p.eyes = 'open'; p.look = [0, 0];
  }
  const baseEnter = A.enterDoor, baseEmerge = A.emerge;
  const baseSleep = A.sleep;
  A.sleep = function* (...args) { const p = this; if (G.isle && G.pets.includes(p) && !p.d.trip) { p._bedSleep = true; try { yield* A.isleSleep.call(p); } finally { p._bedSleep = false; } return; } yield* baseSleep.apply(p, args); };
  A.enterDoor = function* (done) { if (!G.isle) { yield* baseEnter.call(this, done); return; } const p = this; yield* walkTo(p, HALL_OUT.u - 1, HALL_OUT.v - 1); yield 0.2; p.inDoor = true; done && done(); };
  A.emerge = function* () { if (!G.isle) { yield* baseEmerge.call(this); return; } const p = this; p.inDoor = false; p.ip = null; p.iw = null; p.isleSpot = null; setIp(p, HALL_OUT.u - 1, HALL_OUT.v - 1, 1); p.y = p.floor; yield* A.isleOut.call(p); };
  // 自己决定做什么：整座浮岛就是家。下雨下雪往屋里躲；晚上、累了去卧室睡；锅炉没柴了去抱柴
  /* 挑一件家务：别的伙伴正在干的同一件不挑 */
  function chore(p, wet) {
    const e = E(), PR = props(), mine = (k) => G.pets.some((o) => o !== p && o._chore === k && o.action && o.action !== 'fp');
    const free = (k) => !mine(k), out = [];
    if (fort().fuel < 45 && free('wood')) out.push([1.5, { key: 'wood', name: 'isleStoke', fn: A.isleStoke, args: [] }]);
    if (free('fish') && !G.pets.some((o) => o !== p && (o.action === 'isleFish' || o.fishing)) && (day().fish || 0) < 6) out.push([0.5, { key: 'fish', name: 'isleFish', fn: A.isleFish, args: [] }]);
    { const pr = PR.find((x) => x.do === 'cookp'); if (pr && free('cook') && (day().cook || 0) < 4) out.push([0.4, { key: 'cook', name: 'isleUse', fn: A.isleUse, args: [pr] }]); }
    if (!out.length) return null;
    return U.weighted(out.map(([w, c]) => [c, w]));
  }
  /* 浮岛里的串门：走到对方身边聊几句（不去拉你正在操控的主角，也不玩风景里那种横着跑的追逐） */
  const baseSocial = A.social;
  A.social = function* () {
    if (!G.isle || !G.pets.includes(this)) { yield* baseSocial.call(this); return; }
    const p = this, cands = G.pets.filter((o) => o !== p && o.ip && !o.held && !o.sleeping && !(PP.fpOwns && PP.fpOwns(o)) && o.ip.lv === ipOf(p).lv);
    if (!cands.length) return; const o = U.pick(cands), at = nearFree(area(), o.ip.u + U.rand(-1.5, 1.5), o.ip.v + 1.6, o.ip.lv);
    if (!(yield* walkTo(p, at[0], at[1], null, o.ip.lv))) return;
    face(p, o.ip.u, o.ip.v); const topics = ['note', 'heart', 'fish', 'sun', 'moon', 'star', 'q', 'excl'];
    for (let i = 0; i < U.randi(2, 4); i++) { const s2 = i % 2 && !o.gen ? o : p; s2.think(U.pick(topics), 1.6, '聊天'); yield 1.6; }
    p.addRel && p.addRel(o, 0.5); p.n.social = Math.min(100, p.n.social + 20);
  };
  /* 看门狗：浮岛里一个动作卡太久（等不到的东西）就结束它，换下一件事。睡觉、你让它干的、你正在操控的不管 */
  function watchdog() {
    const now = performance.now();
    for (const p of G.pets) { if (p._wdA !== p.action || p._wdG !== p.gen) { p._wdA = p.action; p._wdG = p.gen; p._wdT = now; continue; }
      if (!p.action || p.sleeping || p.held || (PP.fpOwns && PP.fpOwns(p)) || p._byYou) continue;
      const lim = p.action === 'isleUse' && p._usePr && p._usePr.do === 'sleep' ? 600000 : ['social', 'with', 'idle', 'wander'].includes(p.action) ? 30000 : 90000;
      if (now - p._wdT > lim) { p.interrupt(true); p._wdT = now; } }
    /* 第二道保险：醒着的伙伴 45 秒原地一步没挪（不管在干什么）→ 起来找点事做 */
    for (const p of G.pets) { if (p.held || p.sleeping || (PP.fpOwns && PP.fpOwns(p)) || p._byYou || !p.ip) { p._stillT = now; continue; }
      const k = Math.round(p.ip.u * 4) + ',' + Math.round(p.ip.v * 4) + ',' + p.ip.lv; if (k !== p._stillK) { p._stillK = k; p._stillT = now; continue; }
      if (now - (p._stillT || now) > 45000 && !(p.action === 'isleUse' && p._usePr && p._usePr.do === 'sleep')) { p._stillT = now; p.interrupt(true); const ch = chore(p, wfx().rain > 0.3); if (ch) { p._chore = ch.key; p.run(ch.name, ch.fn, ...ch.args); } else { const cs = cellList(); if (cs.length) { const c = U.pick(cs); p.run('isleGo', A.isleGo, c[2], c[3], c[4]); } } } }
  }
  const baseDecide = PP.Pet.prototype.decide;
  PP.Pet.prototype.decide = function () {
    if (G.isle && this.isleSpot && !this.sleeping && !this.fishing) { const s = this.isleSpot, a = area(), q = ipOf(this); this.isleSpot = null; if (Math.hypot(s.u - q.u, s.v - q.v) > 6) { const c = nearFree(a, s.u, s.v, q.lv); setIp(this, c[0], c[1], q.lv); } }
    if (G.isle && this.tool && !this.gen) this.tool = null;
    this._byYou = false;
    /* 你刚让它干完活：在原地待一会儿（你可能还要接着种、接着浇），不马上自己跑开 */
    if (G.isle && G.pets.includes(this) && this._stayUntil && performance.now() < this._stayUntil && !(PP.sleepTime && PP.sleepTime())) { this.run('isleWait', A.isleWait); return; }
    // 睡觉时间：回卧室的床上睡，不在甲板上随地一躺
    if (G.isle && G.pets.includes(this) && !this.held && PP.sleepTime && PP.sleepTime() && !this.sleeping) { this.run('isleSleep', A.isleSleep); return; }
    if (G.isle && G.pets.includes(this) && !this.held && Math.random() < 0.93) { /* 工作模式也照样在浮岛里过日子（只是不说话、不来找你） */
      const e = E(), p = this, q = ipOf(p), fx = wfx(), wet = fx.rain > 0.3 || fx.snow > 0.5 || fx.storm, R = (n, f, ...a) => { p.run(n, f, ...a); return true; }, PR = props();
      // 别的伙伴正在用 / 站在旁边的东西先不挑：几只住在一起时各干各的，不挤成一堆
      const taken = (x) => x && x.at && G.pets.some((o) => o !== p && o.ip && (o._usePr === x || Math.hypot(o.ip.u - x.at[0], o.ip.v - x.at[1]) < 2.5));
      const indoor = !!F.roomAt(q.u, q.v, q.lv), use = (list, ch) => { const L2 = list.filter((x) => !taken(x)); return L2.length && Math.random() < ch ? R('isleUse', A.isleUse, U.pick(L2)) : false; };
      const roam = (lv) => { const cs = cellList().filter((c) => lv == null || c[4] === lv); if (!cs.length) return false; const c = U.pick(cs); return R('isleGo', A.isleGo, c[2], c[3], c[4]); };
      if (p.n.energy < 35 || (night() && p.n.energy < 70 && Math.random() < 0.2)) return R('isleSleep', A.isleSleep); // 晚上也不是一到天黑就全去睡：累了才睡，各睡各的地方
      if (fort().fuel < 15 && Math.random() < 0.35) return R('isleStoke', A.isleStoke);
      /* 家务：浮岛里有活就先干活（添柴、钓鱼、做饭），伙伴们分着干 */
      { const ch = chore(p, wet); if (ch && Math.random() < 0.8) { p._chore = ch.key; return R(ch.name, ch.fn, ...ch.args); } }
      if (wet && !indoor && Math.random() < 0.6) return R('isleHouse', A.isleHouse, U.pick(['house', 'house', 'gh']));
      if (!wet) {
        if (PP.econ.unread() && Math.random() < 0.2) return R('isleMail', A.isleMail);
        if (p.n.thirst < 60 && Math.random() < 0.5) return R('isleDrink', A.isleDrink);
        const sl = (e.isleDeco || []).map((id, i) => ({ id, i, u: SLOTS[i] && SLOTS[i][0], v: SLOTS[i] && SLOTS[i][1] })).filter((s) => ['bench', 'swing', 'hay'].includes(s.id));
        if (sl.length && Math.random() < 0.15) return R('isleSit', A.isleSit, U.pick(sl));
        if (Math.random() < 0.08 && !G.pets.some((o) => o !== p && (o.action === 'isleFish' || o.fishing))) return R('isleFish', A.isleFish); // 池边一次只坐一只，别都挤到蓄水池去
        if (!night() && Math.random() < 0.04 && PR.some(x=>x.do==='nest')) return R('isleUse', A.isleUse, PR.find((x) => x.do === 'nest'));
      }
      if (p.n.thirst < 50 && Math.random() < 0.5) return R('isleUse', A.isleUse, PR.find((x) => x.do === 'drink'));
      if (use(PR.filter((x) => !['stoke', 'wood', 'sleep', 'nest', 'pot', 'valve'].includes(x.do)), wet ? 0.6 : 0.4)) return true;
      if (Math.random() < 0.6) return roam(wet ? q.lv : null);
    }
    return baseDecide.call(this);
  };

  function dirty() { dirtyK++; propKey = ''; }
  setInterval(() => { if (PP.started && G.save) sync(); if (G.isle) for (const p of G.pets) if (p.action === 'sleep' && !p._bedSleep && !p.held && !p.d.trip) { p.interrupt(true); p.run('sleep', A.sleep); } }, 1500);
  const doorX = () => { if (!L) layout(); return scrU(HALL_OUT.u - 1, HALL_OUT.v - 1); };
  function furnAdd(f) { const e = E(), L0 = FURN.layout(e); if (!FURN.D[f] || (FURN.D[f].exhibit&&!e.relics?.[FURN.D[f].exhibit]) || L0.some((q) => q.f === f)) return false; if (L0.length>=FURN.MAXN || !['living','bedroom'].some(room=>placeReach(e,{f,u:0,v:0,r:0,room}))) return false; fChanged(); return true; }
  const insideV = () => (cut == null ? false : focus === 'living' ? 'house' : 'in'); // 「小屋」视图 = 起居室的详细视图
  // 测试用：直接推着第一人称跑几帧、叫它自己走到某个地方
  // 提示和实际按钮同读当前站位。散步只让现有的寻路、推门和观察接手，不传送、不发物品。
  const guided=()=>!!PP.firstWalk?.active();
  function forestDeer(){
    const a=PP.DEST.wildPositions('forest').find(p=>p.species==='deer');
    return a?animalTarget(a.pk):null;
  }
  function seeDeer(a){
    if(!a||fpRange(a))return false;
    const {u,v,height}=a.a,q=fp.q,du=u-q.u,dv=v-q.v,d=Math.hypot(du,dv);
    const z=PP.DEST.surfZ(a.id,u,v)+(height||3)*.44;
    if(d<1.35||Math.cos(fp.yaw-Math.atan2(dv,du))<.982||
       Math.abs(fp.pitch-Math.atan2(z-q.z-EYE,Math.max(1,d*2.45)))>.145)return false;
    const V=voxels();
    for(let i=1;V&&i<14;i++){
      const f=i/14;
      if(vAny(V,q.u+du*f,q.v+dv*f,(q.z+EYE)*(1-f)+z*f))return false;
    }
    return true;
  }
  const walkControl={
    release(){if(fp){lookFree();fp.mx=fp.my=null;}},
    stop(){
      if(!fp)return;
      fp.through=null;
      if(fp.auto?.address?.gate||fp.auto?.animal)fp.auto=null;
      if(fp.mapGoal?.address?.gate||fp.mapGoal?.animal)fp.mapGoal=null;
    },
    read(w){
      if(!fp||!L||!G.isle||!F.GATEI||fpMenu||bigMap||uiOpen()||fp.lift||fp.work&&performance.now()<fp.work.t0+fp.work.dur||fp.fish||fp.swim||fp.wood||fp.glide||fp.cafeManual||departure)return '';
      const id=destId();
      if(fp.through)return 'crossing';
      if(fp.auto||fp.mapGoal){
        const g=fp.auto||fp.mapGoal;
        if(g.animal)return 'watching';
        if(g.address?.gate)return id?'leaving':'approaching';
        return '';
      }
      if(!id&&w.event)return 'history';
      if(id==='forest'&&!w.event){
        const a=forestDeer();
        if(seeDeer(a))return 'observe';
        return fp.walkDeer?'follow':'track';
      }
      const p=portalFrame(id),at=portalLocal(fp.q,p);
      if(Math.abs(at.side)>.49||at.depth< -3.42||at.depth>.02||Math.abs(fp.q.z-p.z)>2.15||fp.air){
        return !id?'gate':!w.event?'home':w.shot?'back':'recall';
      }
      if(!id&&S().gateSel!=='forest')return 'choose';
      if(id?!gs.dOpening:!gs.opening)return id?'reopen':'open';
      return id?'return':'through';
    },
    go(k){
      if(!fp||!guided())return;
      walkControl.release();
      switch(k){
        case 'gate':case 'choose':return chooseRoute('forest');
        case 'back':case 'home':case 'recall':return walkAddress(gateAddress());
        case 'open':case 'reopen':
          faceGate(gateAddress());return doorPush(!!destId());
        case 'through':case 'return':{
          const p=portalFrame(destId());
          fp.yaw=Math.atan2(p.ny,p.nx);fp.pitch=-.075;
          fp.through={id:destId(),at:performance.now()};break;
        }
        case 'observe':case 'track':case 'follow':{
          const a=forestDeer();
          if(!a)return PP.ui.toast('等小鹿从林子里走出来。',1.55);
          if(k==='observe'&&seeDeer(a)){fp.useT=performance.now();return observe(a);}
          fp.auto=null;fp.mapGoal={id:'forest',animal:a.pk,lv:1};break;
        }
      }
    }
  };
  const fpDebug = { bankServices, homeSlot, petCell:roomFree, nearPassage, walkPlan, tackleUse,putLamp:placeVoyage,fitReason:()=>reachOK.why, walkAddress,faceAddress,harborUse, A: () => A, cpu: () => scene().cpu, fok: (it) => [fOK(it, -1), fOK.why],  reach: (rid) => reachOK(rid), rbox, placeWall: (it) => placeWall(E(), it), warmSt: () => ({ on: !!warm.on, vox: !!vox, voxT: voxB && voxB.t, nav: !!navC, navB: navB && navB.lv + ":" + navB.j }), tick: (dt) => fp && fpTick(dt), surf, blocked, cam: () => fp && fpCam(),
    slice: (u0, v0, u1, v1, z) => { const V = voxels(), o = []; for (let v = v0; v < v1; v += VX) { let r = ''; for (let u = u0; u < u1; u += VX) r += vAt(V, u + 0.01, v + 0.01, z) ? '#' : '.'; o.push(r); } return o; },
    why: (u, v, z) => { const V = voxels(), o = []; for (const [du, dv] of BODYC) for (let zz = z + STEP; zz <= z + BODYH; zz += VZ) if (vAt(V, u + du, v + dv, zz)) { o.push([+du.toFixed(2), +dv.toFixed(2), +zz.toFixed(2)]); break; } return o; },
    tris: (u, v, z, r = 0.3) => { const m = scene().cpu, P = m.p, out = {}; for (let t = 0; t < P.length; t += 9) { let hit = false; const cu = (P[t] + P[t + 3] + P[t + 6]) / 3, cv = (P[t + 1] + P[t + 4] + P[t + 7]) / 3, cz = (P[t + 2] + P[t + 5] + P[t + 8]) / 3; if (Math.abs(cu - u) < r + 1 && Math.abs(cv - v) < r + 1 && Math.abs(cz - z) < 1.5) hit = true; if (!hit) continue; const vi = t / 3, k = m.c.slice(vi * 3, vi * 3 + 3).map((x) => Math.round(x * 255).toString(16).padStart(2, '0')).join('') + ' 材质' + m.m[vi] + ' 摆' + (m.w ? m.w[vi] : 0); out[k] = (out[k] || 0) + 1; } return out; },
    who: (u0, v0, u1, v1, z0, z1) => { const cpu = scene().cpu, proto = Object.getPrototypeOf(cpu), orig = proto.tri, hits = new Map(); proto.tri = function (a, b, c, ...r) { for (let fa = 0; fa <= 1.001; fa += 0.1) for (let fb = 0; fb <= 1.001 - fa; fb += 0.1) { const x = a[0] + (b[0] - a[0]) * fa + (c[0] - a[0]) * fb + this.ox, y = a[1] + (b[1] - a[1]) * fa + (c[1] - a[1]) * fb + this.oy, z = a[2] + (b[2] - a[2]) * fa + (c[2] - a[2]) * fb + this.oz; if (x > u0 && x < u1 && y > v0 && y < v1 && z > z0 && z < z1) { const st = new Error().stack.split('\n').slice(2, 9).map((l) => l.trim().replace(/^at /, '').replace(/\(?file:.*\/js\//, '(').replace(/\)$/, '')).join(' < '); hits.set(st, (hits.get(st) || 0) + 1); fa = 9; break; } } return orig.call(this, a, b, c, ...r); }; try { F.build(castleShell()); } finally { proto.tri = orig; } return [...hits.entries()].map(([k, n]) => n + '× ' + k); },
    triIn: (u0, v0, u1, v1, z0, z1) => { const m = scene().cpu, P = m.p, out = {}; for (let t = 0; t < P.length; t += 9) { let hit = false; for (let fa = 0; fa <= 1.001 && !hit; fa += 0.1) for (let fb = 0; fb <= 1.001 - fa; fb += 0.1) { const x = P[t] + (P[t + 3] - P[t]) * fa + (P[t + 6] - P[t]) * fb, y = P[t + 1] + (P[t + 4] - P[t + 1]) * fa + (P[t + 7] - P[t + 1]) * fb, z = P[t + 2] + (P[t + 5] - P[t + 2]) * fa + (P[t + 8] - P[t + 2]) * fb; if (x > u0 && x < u1 && y > v0 && y < v1 && z > z0 && z < z1) { hit = true; break; } } if (!hit) continue; const vi = t / 3, k = m.c.slice(vi * 3, vi * 3 + 3).map((x) => Math.round(x * 255).toString(16).padStart(2, '0')).join('') + ' 材质' + (m.m[vi] % 32) + ' 点选' + Math.floor(m.m[vi] / 32) + ' 摆' + m.w[vi] + ' 三角[' + [0, 1, 2].map((q) => P.slice(t + q * 3, t + q * 3 + 3).map((x) => x.toFixed(1)).join(',')).join(' ') + ']'; out[k] = (out[k] || 0) + 1; } return out; },
    rebuild: () => { vox = null; voxB = null; navC = null; navB = null; const t0 = performance.now(); voxels(); const t1 = performance.now(); return [Math.round(t1 - t0)]; },
    col: (u, v, z0, z1) => { const V = voxels(), o = []; for (let z = z0; z <= z1; z += VZ) if (vAt(V, u, v, z + 0.01)) o.push(+z.toFixed(2)); return o; },
    // 画一帧，数一数“什么都没画到”（透出去）的像素占多少
    holes: () => { if (!fp) return -1; fp._cam = null; fp.last = performance.now(); const s0 = scene(); lastScenes = castleScenes(s0.gpu, dynMesh); lastLO = lightOpts(); const cv = g3.draw(lastScenes, fpOpts({horizon:null})); if (!cv) return -1; const c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height; const x = c.getContext('2d'); x.drawImage(cv, 0, 0); const d = x.getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 16) if (d[i] < 10) n++; return n / (d.length / 16); },
    nav: () => nav(), navFree, go: (u, v, lv) => { if (!fp) return false; const pts = fpPlan(fp.q, u, v, lv); if (!pts || !pts.length) return false; fp.auto = { pts, i: 0 }; return true; } };
  /* 委托里的「带我去」：进浮岛，主角自己走过去做 */
  function journalPose(on){
    if(!fp)return false;
    if(!on){
      if(fp.picnic&&fp.pose==='sit')fp.pose=null;
      fp.picnic=false;return true;
    }
    if(fp.air||fp.swim||fp.fish||fp.wood||fp.glide||fp.cup||fp.work&&performance.now()<fp.work.t0+fp.work.dur)return false;
    fp.keys.clear();fp.auto=null;fp.mapGoal=null;fp.crouch=false;fp.crouchT=false;
    fp.picnic=true;fp.pose='sit';fp.p.anim='sit';fp._cam=null;return true;
  }
  function journalGo(place,goal){
    const id=place==='castle'?null:place;
    if(id&&!PP.DEST.B[id])return false;
    if(fp?.work?.cafeJob){PP.ui.toast('手里的咖啡做好后再出发吧',2);return false;}
    if(typeof goal==='number'){
      if(id==='metro'||id==='brook')goal={address:goal};
      else {const site=PP.COUNTRY.byPk(id,goal);if(!site)return false;goal={site};}
    }
    PP.ui.closePanel?.();PP.hud?.close();journalPose(false);
    depart(id,goal);return true;
  }
  function questGo(k) {
    const run = () => {
      if(k==='coffee')return coffeeShortcut();
      const destination=({plant:'garden',water:'garden',harvest:'garden',honey:'orchard',egg:'pasture'})[k];
      if(destination)return depart(destination,k);
      if(destId())travel(null);
      const P = props(), pr = (d) => P.find((q) => q.do === d);
      if(k==='glass'){
        const pot=pr('pot');
        if(!pot)return;
        if(fp){fp.mapGoal={u:pot.at[0],v:pot.at[1],lv:pot.at[2],id:null};}
        else click({k:'prop',pr:pot});
        return;
      }
      if (k === 'fish') return click({ k: 'fish' });
      if (k === 'cook' && pr('cookp')) return click({ k: 'prop', pr: pr('cookp') });
    };
    if(!G.isle){PP.setView('isle');sync();}
    run();
  }
  Object.assign(fpDebug, { castAt, clearCast, openWater, bobNow, fpRange, hotFromId, portalFrame, portalLocal, doorWalk, portalStatus: () => ({id:portalOther&&portalOther.id, ready:!!(portalOther&&portalOther.ready), error:portalOther?.error,background:portalOther?.background,fallback:portalOther?.fallback,cached:(meshes.main?1:0)+(portalOther?1:0)}), waterAt, bodyHits, shoreAt, dive: () => pondDive(), out: () => pondOut(), shrine: () => shrinePop(300, 200), liftGo: (lv) => liftGo(lv), glide: () => fpGlideKey(), hot: () => (fp ? liftTarget(L.vw/2,L.vh/2,fpPick(L.vw / 2, L.vh / 2)) : null), use: () => fpUse(null), relicGet: (i) => relicGet(F.RELICS[i]), props: () => props(), fish: () => fpFish(), doorPush: (h) => doorPush(h), globeNext: () => globeNext(), lever: () => leverPull(), workshop: () => workshopPop(300, 200), fishState: () => fp && fp.fish, fishTick: (t) => fishTick(t) }); // 试玩脚本用
  Object.assign(fpDebug,{camera:fpCam,chartSites,seaRoute,hotFromId,mapState:()=>bigMap,mapToggle:toggleMap,mapClick,mapRender:(ctx,w,h)=>bigMap?drawMapPanel(ctx,0,0,w,h):drawMap(ctx,16,16,184,184,chartLevel(),false)});
  function dismissRoamPanel(){
    if(!fp)return false;
    if(fpMenu){fpAct('closeMenu');return true;}
    if(bigMap){toggleMap();return true;}
    return false;
  }
  PP.isle = {
    walkControl,
    primeView(){if(G.isle&&!fp&&glOK&&g3.ok())scene();}, localLesson, dismissRoamPanel, aquaCollision, gatePop, travel, dest: () => destId(), questGo, journalGo, journalPose, voyageChange, fpDebug, fpStart, fpStop, fpRetarget, fpCanEat:()=>!!fp && !fp.swim&&!fp.air&&!fp.cup&&!fp.fish&&!fp.wood&&!fp.glide&&!fp.cafeManual&&!(fp.work&&performance.now()<fp.work.t0+fp.work.dur)&&['fp','fed'].includes(fp.p.action), fpOn: () => !!fp, looking: lookOn, fpState: () => fp, camChanged, setFocus, focus: () => focus, neighbours, cookAnim, furnEdit, furnAdd, furnEditing: () => fedit, resetCam, props, doorX, floorY, sync, layout, groundY, zone, renderBack, renderFront, hot, click, down, cmd, dirty, inside: insideV, setInside, setCut, cut: () => cut, rect: () => L, scale: () => (L ? L.u : zoomOf()) * 0.34 * F.FS, zoom: () => (L ? L.u : zoomOf()), setSize, setZoom, resetPos, setMirror, mirror: mir, SIZES, Z0, safeB, SLOT_NAME, seedPicker, pressing: () => !!press, uvOf, walking: (p) => !!p.iw, step, gotoX, cells: cellList, areas: { fort: AREA }, free: (u, v, lv) => free(area(), u, v, lv), fort, power };
})();
