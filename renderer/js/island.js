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
  const env = () => PP.env.get(), season = () => (PP.season ? PP.season() : 'summer'), phase = () => env().time.phase, night = () => phase() === 'night', wfx = (id=destId()) => {
    const raw=env().fx;
    if(PP.env.effectsAt)return PP.env.effectsAt(id,raw);
    if(!id||!PP.WEATHER3D)return raw;
    const {rain,flakes}=PP.WEATHER3D.climate(id,raw);
    if(id==='desert')return {...raw,rain:0,snow:0,storm:false,dark:0,cloud:Math.min(.35,raw.cloud||0)};
    return {...raw,rain,snow:flakes,storm:!!raw.storm&&rain>0};
  };
  // 同时画门两侧时，以该侧的气候生成静态网格和缓存键。用出发地的积雪作标记会让
  // 另一端在玩家刚穿过门时立即失效，转身就得在门槛前等第二次加载。
  const snowy = (id=destId()) => PP.HORIZON?.surfaceSeason ? PP.HORIZON.surfaceSeason(id,season(),wfx(id).snow)==='winter' :
    !!PP.DEST?.B?.[id]?.snowy || season()==='winter' || wfx(id).snow>.3, tripping = () => G.all.some((p) => p.d.trip);
  const today = () => new Date().toDateString();
  // 浮岛的“身体”：锅炉的柴（0~100）。柴够，翅膀扇得有劲、有热水、花房暖和；没柴了慢慢扇，洗澡水是凉的
  // 时间消耗在 ECO.advance 统一结算，看灯、靠近房间和换镜头不会再烧一份柴。
  const fort = () => E().fort ||= {fuel:70,t:Date.now(),egg:''};
  const power = () => { const f = fort().fuel; return f <= 0 ? 0.08 : 0.25 + 0.75 * Math.min(1, f / 60); };

  // ---------- 地面：每层的地板、墙（门洞）、陈设、家具 ----------
  const furnObs = () => FURN.layout(E()).filter((it) => !FURN.D[it.f].walk && (fdrag ? it !== fdrag.it : true)).flatMap((it) => F.rectObs(F.frameOf(it.room || 'living'), F.roomLv(it.room || 'living'), FURN.rect(it, 0.3)));
  const extraObs = () => furnObs().concat((E().isleDeco || []).map((id, i) => (id && SLOTS[i] ? [1, 'c', SLOTS[i][0], SLOTS[i][1], id === 'lampPost' ? 0.4 : 1.5] : null)).filter(Boolean));
  const AREA = { z: Z, inF: F.AREA.inF, floor0:F.AREA.floor0, petFloor:F.AREA.petFloor, ramps: F.AREA.ramps, obst: () => F.AREA.obst(extraObs()), solid: () => F.AREA.solid(extraObs()) };
  const area = () => AREA;
  const Zf = (a, lv) => a.z[lv];
  // 极角跨过 ±π 时要接到脚下那一圈。无脚高可用时按本段中点解开角度。
  const rampT = (r,u,v,z,extend=false)=>{
    if(!r.spiral)return U.clamp(((r.axis==='u'?u:v)-r.lo)/(r.hi-r.lo),0,1);
    const turn=r.ang1-r.ang0,angle=Math.atan2(v-r.cv,u-r.cu)-r.ang0,tau=2*Math.PI;
    const expected=turn*(Number.isFinite(z)?(z-Z[r.a])/(Z[r.b]-Z[r.a]):.5);
    const t=(angle+tau*Math.round((expected-angle)/tau))/turn;
    return extend?t:Math.max(0,Math.min(1,t));
  };
  // 每级的高面从其前沿开始。前爪先接触踏步，身体交重后后爪跟上；
  // 双向复用同一条高度曲线，不把台阶当斜坡，也不在抵达平台时跳一格。
  function companionZ(r,u,v,z){
    if(!r.steps||!r.length)return z;
    const stride=r.length/r.steps,lead=Math.min(.36,stride*.35);
    const s=rampT(r,u,v,z,true)*r.steps+lead/stride,n=Math.floor(s);
    const f=Math.min(1,(s-n)*stride/(lead+.035));
    const at=Math.min(r.steps,Math.max(0,n+f*f*(3-2*f)));
    return Z[r.a]+(Z[r.b]-Z[r.a])*at/r.steps;
  }
  const spPt = (r, f) => { const ang = r.ang0 + (r.ang1 - r.ang0) * f, rr = r.mid??(r.r0+r.r1)/2; return { u: r.cu + Math.cos(ang) * rr, v: r.cv + Math.sin(ang) * rr, z: Z[r.a] + (Z[r.b] - Z[r.a]) * f }; };
  function rampArc(r,up,start){
    if(!r.spiral)return [];
    const from=start??(up?0:1),to=up?1:0,n=Math.ceil((r.length||30)*Math.abs(to-from)),out=[];
    const landing=high=>{
      const [u,v]=high?r.landB:r.landA;
      return {u,v,z:Z[high?r.b:r.a]};
    };
    if(start==null)out.push(landing(!up));
    // 从踏步中途接续时先沿半径走回安全线，避免直接切向下一段穿过内扶手。
    if(n)for(let k=0;k<=n;k++)out.push(spPt(r,from+(to-from)*k/n));
    out.push(landing(up));
    return out;
  }
  const endsRaw = (S2) => { if (S2.spiral) return [S2.doorA, S2.doorB]; const mid = S2.axis === 'u' ? (S2.v0 + S2.v1) / 2 : (S2.u0 + S2.u1) / 2; return S2.axis === 'u' ? [[S2.lo, mid], [S2.hi, mid]] : [[mid, S2.lo], [mid, S2.hi]]; };
  const GS = 0.5, GN = 184, G0 = -20; // 东北星环亭、南岸泊位、花廊和露台均在同一张寻路图内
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
    // 玩家已经走进家园时复用当下实面，绕过细柱、门楣和墙角。冷启动或刚调过
    // 家具时仍用轻量家具路网，不为一次自主散步触发建模，也不借用别处的旧网格。
    if(fp&&!fedit&&!routeVox&&!destId()&&vox&&!vox.dest&&!voxB&&navC?.V===vox&&
       vox.m===meshes.main?.cpu&&vox.fitting===vox.m?.fitting){
      return floorPlan(a,ip,u,v,lv,navC,true)||[];
    }
    return floorPlan(a,ip,u,v,lv,null,true)||[];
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
    if(PP.WORLD_WINDOW)PP.WORLD_WINDOW.layout(L,G.W,sb);
    else if(fp){L.vx0=L.vy0=0;L.vx1=L.vw=G.W;L.vy1=L.vh=sb;}
    // 小窗不一定在桌面正中。通知锚定可见视口，和地图、准星使用同一坐标系。
    if(fp){
      const css=document.documentElement.style;
      css.setProperty('--roam-notice-x',Math.round(L.vx0+L.vw*.5)+'px');
      css.setProperty('--roam-notice-bottom',Math.round(G.H-L.vy1+U.clamp(L.vh*.096,25,96))+'px');
      css.setProperty('--roam-notice-width',Math.max(110,L.vw-20)+'px');
      css.setProperty('--walk-above',Math.round(G.H-L.vy1+89)+'px');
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
  const destId = () => (G.save && typeof S().dest==='string' && PP.DEST && Object.hasOwn(PP.DEST.B,S().dest) ? S().dest : null);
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
  // 已经按肩宽分开两侧触点时，指向毛尖的一列无需再叠加玩家身体的半径。
  const coatRing=[[0,0]];
  const coatTip=(u,v,z,h)=>hitsVolume(vox,u,v,z,.042,h,coatRing)||!!PP.MOORING?.contact?.(null,u,v,z,h);
  function homeSlot(p,prefer,omit,returning=false,landing=null){
    const actor=mainP(),dock=start(),at=fp&&!destId()?fp.q:actor?.ip||dock;
    const m=S().fpLast,previous=m&&m.lv>0&&m.lv<=3?m:null;
    const hero=actor?{p:actor,u:at.u,v:at.v,lv:at.lv}:null;
    const wall=vox&&!vox.dest&&vox.m===meshes.main?.cpu&&!destId()?bodyHits:null;
    return companions.spawn(p,{all:G.pets,free:roomFree,door:nearPassage,start:dock,prefer,omit,hero,camera:previous,blocked:wall,returning,landing});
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
    // 初次面向用已经就绪的主岛体素。水晶球、远景和预热过程中不为此强制建表。
    const wall=inFp&&vox&&!vox.dest&&vox.m===meshes.main?.cpu?bodyHits:null;
    let deck;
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
        if(me||p._3dYaw==null||sp?.yaw!=null&&!sp.ground){
          const side=Math.atan2(right[1],right[0])+(p.facing<0?Math.PI:0);
          p._3dYaw=face??(human&&!companions.sizes[p.d.species]?side:companions.initialFacing(p,q,side,G.pets,fp,roomFree,wall));
        }
        else if(face!=null){
          const delta=Math.atan2(Math.sin(face-p._3dYaw),Math.cos(face-p._3dYaw));
          const now=performance.now(),dt=Math.min(.135,Math.max(.004,(now-(p._3dTick||now-16))*.001));
          p._3dYaw+=U.clamp(delta,-6.7*dt,6.7*dt);
        }
        p._3dTick=performance.now();p._3dPrev=[q.u,q.v];
        if(inFp&&!me&&!sphere()&&companions.lens(p,q,fpCam().eye)){
          // 镜头在短暂的拥抱、转身中贴到身体内部时，同步略去模型和指向热区。
          p._3d=true;p._insideLens=true;continue;
        }
        p._insideLens=false;
        try{
          // 不改寻路线与存档层高。可搬家具和固定地面分开取实面，一帧内同行的伙伴共用。
          let support;
          if(!me&&!sp&&q.lv>0&&!p.airborne&&!p.inBed){
            if(deck===undefined)deck=companions.deck(meshes.main?.cpu);
            support=companions.support(deck,p,q);
          }
          PP.PET3DM.put(dm,p,q.u,q.v,support?.root??z,p._3dYaw,hgt,support);
          p._3d=true;
        }catch(e){console.error(e);}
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
    // 被玩家操控、抱起、落座及跳转楼层仍由各自的朝向控制。普通原形由实际步长驱动转身。
    const steer=p._3dYaw!=null&&p!==active?.p&&!p.held&&!p.airborne&&!p.isleSpot&&!p.wild&&
      S().pet3d!==false&&!!companions.sizes[p.d.species];
    const wall=steer&&active&&typeof vox!=='undefined'&&vox&&!vox.dest&&vox.m===meshes.main?.cpu?bodyHits:null;
    const forward=steer?companions.steer(p,w,q,dt,roomFree,wall,clearWalk,G.pets,active,wall?coatTip:null):1;
    const v0=companions.stride(p),cruise=(w.run?Math.min(4.7,v0*1.89):v0)*(w.pace||1)*(p.dizzy>0?.5:1);
    const brake = Math.sqrt(14 * Math.max(0, (w.len ?? Infinity) - w.d));
    let left = Math.min(cruise, 0.45 + w.t * 7, Math.max(0.5, brake)) * dt * forward, moved = 0, du = 0, dv = 0, onRamp = false;
    while (left > 0 && w.i < w.pts.length) {
      const t = w.pts[w.i], d = Math.hypot(t.u - q.u, t.v - q.v); onRamp = !!t.ramp; if (onRamp) left *= 0.8;
      if(steer&&moved>0&&w.aim&&w.aim!==t&&!onRamp&&d>.00015)break;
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
      if(t.ramp?.spiral){
        q.z=companionZ(t.ramp,q.u,q.v,q.z);
        q.lv=p.isleLv=lvAt(q.z,null);
      }
    }
    w.d += moved;
    if(steer){
      w.advanced=moved;
      if(w.aim?.back)w.backed=(w.backed||0)+moved;
      // 当前步已经转过，渲染时不按墙钟时间再转一次。楼梯、换角与静态朝向仍读真实落点差。
      if(!onRamp&&w.aim&&p._3dPrev){p._3dPrev[0]=q.u;p._3dPrev[1]=q.v;}
    }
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
      freeProduce();
      if(heroMesh){g3.release(heroMesh);heroMesh=null;}
      if(windowActors){g3.release(windowActors);windowActors=windowBatch=null;windowOwner=null;}
      PP.PET3DM?.releaseWarm?.(); if(fedit)furnEdit(false); if (fp) { liftRelease();fpRemember();withdrawRod(); lookFree(); fp = null; PP.fpOn = false; if (fpBarEl) { fpBarEl.remove(); fpBarEl = null; } if (hotEl) { hotEl.remove(); hotEl = null; } document.body.classList.remove('fpon'); } G.isle = null; cut = null; focus = null; fbC = null; cBar(); for(const p of G.all)leaveIsland(p); document.body.style.cursor = 'default'; PP.COMPANION_HUD?.hide(); PP.syncPets && PP.syncPets(); window.dispatchEvent(new Event('resize')); }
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
    if (!G.isle || !L || e.button !== 0 || !e.ctrlKey || fp || PP.uiPointer?.(e)) return;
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
  window.addEventListener('wheel', (e) => { if (!G.isle || !L || !hover) return; if (PP.uiPointer?.(e)) return; e.preventDefault(); const dy = U.clamp(e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY, -240, 240); setZoom(zoomOf() * Math.exp(-dy * 0.0011), true, e.clientX, e.clientY); }, { passive: false });

  // ---------- 3D 场景 ----------
  const temperature=()=>PP.THERMOSCOPE.temp();
  const heatingSetting=now=>PP.THERMOSCOPE.setting(now);
  const nextHeat=reverse=>PP.THERMOSCOPE.next(fp,reverse);
  function workFloor(u,v,z){
    const floor=surf(u,v,z+STEP);
    return Math.abs(floor.z-z)<.09&&!blocked(u,v,floor.z);
  }
  function pierFloor(u,v){
    const g=surf(u,v,1.25);
    return g.lv===1&&g.z>=0&&g.z<=.5&&!blocked(u,v,g.z);
  }
  function turnHeating(reverse){
    PP.THERMOSCOPE.begin(fp,reverse,workFloor);
  }
  function cookAtRange(id){
    const C=PP.COOKERY;
    if(!G.isle||destId()||!props().some(pr=>pr.do==='cookp'))return PP.ui.toast('回到城堡厨房再做这道菜。',2);
    if(!C.cookable(id))return PP.ui.toast('食材或行囊有变化，打开菜谱再看看。',2);
    if(!fp)fpStart();
    if(C.busy(fp)||fp.wheel||fp.cookApproach)return PP.ui.toast('先腾出双手，再到灶台来。',2);
    const site=C.station(fp.p,id);
    PP.ui.closePanel();
    if(globeControls())crystalView(false);
    dropOrbit();
    fp.keys.clear();
    fpMenu=false;fp.mx=fp.my=null;
    if(fp.q.lv===site.lv&&Math.hypot(fp.q.u-site.u,fp.q.v-site.v)<.72)return C.arrive(fp,site,workFloor);
    walkAddress(site);
  }

  const potList=()=>[0,1,2,3].map(i=>PP.LIFE?.potView(i)??null);
  function opts(c,live=false) { const e = E(); return { eco: PP.ECO ? PP.ECO.snap() : null, cut: c, focus: c ? focus : null, season: season(), snow: snowy(null), deco: e.isleDeco, tripping: tripping(), finishes: e.finishes, furn: FURN.layout(e), skip: fdrag ? fdrag.i : undefined, pinkBed: !!(e.room || {}).bed, pots: live?null:potList(), thermostat:live?0:temperature(), livePots:live }; }
  function baseKey(live) { const e = E(); return [PP.ECO ? PP.ECO.key() : '', season(), snowy(null) ? 1 : 0, (e.isleDeco || []).join(','), tripping() ? 1 : 0, JSON.stringify(FURN.layout(e)), fdrag ? fdrag.i : '', live?'':JSON.stringify([temperature(),potList()]), dirtyK].join('|'); }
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
    return [id || '', full ? null : cut, cut == null || full ? '' : focus ? focus + ':' + Math.round((+shot().isleYaw || 0) / (Math.PI / 12)) : quad(), id ? season() + '|' + snowy(id) : baseKey(full||cut==null||!!fp)].join('#');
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
    if(!entry.cpu)entry.cpu=entry.id?PP.DEST.build(entry.id,{season:season(),snow:snowy(entry.id)}):F.build(castleShell());
    if(!entry.id&&!entry.cpu.shell)furnish(entry.cpu);
    PP.CRYSTAL?.warm?.(entry.cpu,entry.id);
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
  function portalPump(entry,kickoff=false) {
    if(portalOther!==entry||entry.ready||entry.stop)return;
    if(g3.lost?.()||!glOK){entry.started=false;return;}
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
        const options=entry.id?{id:entry.id,season:season(),snow:snowy(entry.id)}:
          {id:null,house:castleShell(),colors:{keepsakes:E().keepsakes}};
        entry.stop=PP.GATE_BUILDER.start(options,
          {voxStart,fillVox,VX,VZ,MAT_SKIP},data=>{
            entry.stop=null;
            if(portalOther!==entry||entry.ready)return;
            if(entry.key!==sceneKey(entry.id,true)){portalPrepare(entry.id);return;}
            try{
              const cpu=Object.assign(new g3.Mesh(),data.mesh);
              if(entry.id)PP.DEST.restoreTrees(entry.id,data.trees,data.air,data.strand);
              else PP.GATE_BUILDER.restoreHouse(data.castle);
              entry.cpu=cpu;
              entry.builder={m:cpu,t:cpu.p.length,V:{...data.grid,m:cpu},stamped:!!entry.id,res:null};
              if(data.castle?.aquatic)F.retainHabitats(entry.builder.V,data.castle.aquatic);
              entry.background={modelMs:data.modelMs,collisionMs:data.collisionMs,slices:0,longestMs:0};
              if(data.info&&g3.stageUpload&&glOK&&!g3.lost?.())entry.upload=g3.stageUpload(cpu,data.info);
              setTimeout(()=>portalPump(entry),0);
            }catch(e){fail(e);}
          },fail);
        if(entry.stop)return;
      }
      // 展开按钮只负责让工作线程先动起来。没有线程可用时仍等到下一拍再走兼容建模。
      if(kickoff){setTimeout(()=>portalPump(entry),0);return;}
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
  function portalPrepare(id, immediate = false, kickoff = false) {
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
      else if(!entry.started){
        entry.started=true;
        if(kickoff)portalPump(entry,true);
        else setTimeout(()=>portalPump(entry),0);
      }
    }
    return entry;
  }
  // 点击桌宠的展开入口后，利用准备天空和材质的时间生成实景。沿用传送门
  // 的后台网格、灯光和体素，保留家具与生态版本。取消或改目的地时不得替换现有场景。
  function arrivalPrep(id){
    if(G.isle||fp||PP.CITY_ONLY||!PP.GATE_BUILDER||!glOK||!G.save||!PP.econ)return;
    id=id||null;
    if(!id)PP.CROWN_INK?.prepareHome?.();
    migrateFurn();
    if(meshes.main?.key===sceneKey(id,true)&&meshes.main.gpu&&vox?.m===meshes.main.cpu)return;
    if(g3.lost?.()||id!==destId())return;
    let entry=portalPrepare(id,false,true);
    PP.AIRWAYS?.warm(id);
    function stop(){
      if(entry&&portalOther===entry)clearOther();
      entry=null;
    }
    function step(){
      if(!entry)return true;
      if(G.isle||fp||g3.lost?.()||destId()!==id||entry.error){
        stop();return true;
      }
      if(portalOther!==entry){
        if(!portalOther||portalOther.id!==id){stop();return true;}
        entry=portalOther;
      }
      if(!entry.ready)return false;
      if(!entry.gpu||!entry.vox||entry.key!==sceneKey(id,true)){stop();return true;}
      const old=meshes.main;
      portalOther=null;
      meshes.main={key:entry.key,cpu:entry.cpu,gpu:entry.gpu};
      vox=entry.vox;voxB=voxSent=navB=navC=stagedHome=null;
      if(old?.gpu&&old.gpu!==entry.gpu)g3.release(old.gpu);
      entry=null;
      return true;
    }
    // 只估算到岸后能见到的桥、车和站台。真实落脚仍由 locatePlayer 用现有地形逐点判断。
    function warmShore(){
      if(!entry||entry!==portalOther||entry.error||G.isle||fp||!glOK||g3.lost?.()||destId()!==id||
        !PP.TIDE_TRACK?.reserve||!PP.AIRWAYS||!PP.MOORING)return;
      const s=S(),actor=s.mainId,m=savedPoint(id);
      if(s.tideJourney?.ride||s.airPassage?.journey||s.worldPoint?.depth||m?.swim||m?.lv===0)return;
      let q=m;
      if(!q){
        const point=id?PP.DEST.spawn(id):start();
        q={u:point.u,v:point.v,z:id?PP.DEST.walkZ(id,point.u,point.v):Z[point.lv],lv:1};
      }
      if(!validPoint(q,id))return;
      const se=season(),finish=PP.TIDE_TRACK.reserve(PP.AIRWAYS.get(id),q);
      const guests=id&&PP.PET3DM?.reserve?.(mainP(),id);
      if(!finish&&!guests)return;
      const {u,v,z}=q;
      return arrived=>{
        const keep=arrived&&fp&&!fp.rail&&!fp.voyage&&!fp.depth&&destId()===id&&
          S().mainId===actor&&season()===se&&Math.hypot(fp.q.u-u,fp.q.v-v,(fp.q.z-z)/PP.TIDEWAY.K)<2;
        finish?.(keep);guests?.(keep);
      };
    }
    return {stop,step,warmShore,get landReady(){return !entry||!!entry.cpu;}};
  }
  // 只有能改变建筑形状和颜色的项目才使整座城堡失效。切到单间时保留一次完整视图，
  // 看完再回来只替换这次动过的陈设。已打开的传送门和正面画面共用同一批陈设。
  let parkedCastle=null, furnitureLayer=null;
  function castleShell(){
    const o=opts(null,true);
    o.furn=[];delete o.skip;delete o.pinkBed;
    return o;
  }
  function furnish(m,o=opts(null,true)) {
    if(PP.CITY_ONLY||!F.furnitureMesh)return;
    const key=JSON.stringify([o.furn,o.skip,o.pinkBed,E().keepsakes]);
    if(furnitureLayer?.key!==key){
      const mesh=F.furnitureMesh(o);
      if(g3.ok&&!g3.ok())glOK=false;
      const gpu=glOK&&mesh.p.length?g3.upload(mesh,furnitureLayer?.gpu||null):null;
      if(!gpu&&furnitureLayer?.gpu)g3.release(furnitureLayer.gpu);
      furnitureLayer={key,mesh,gpu};
    }
    m.fitting=furnitureLayer;
    if(!m.shell){
      // 不经 Worker 而直接预览水晶球时，有伙伴也可能早于体素建表就出现在画面里。
      if(!m.courtDeck&&!m.courtHint)m.courtHint=true;
      m.shell=JSON.stringify(castleShell());
    }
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
    else if(!id&&!m.courtDeck&&!m.courtHint)m.courtHint=true;
    if(full||id)PP.CRYSTAL?.warm?.(m,id);
    if(g3.ok&&!g3.ok())glOK=false;
    return meshes.main={key,gpu:glOK?g3.upload(m,s&&s.gpu):null,cpu:m};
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
    const ph = phase(), fx = wfx(null); if (r && r.id === 'bedroom' && ph === 'night' && G.pets.some((p) => p.inBed)) return false; // 有人在床上睡：卧室的灯自己关
    return ph !== 'day' || (fx.dark || 0) > 0.4 || !!fx.storm;
  }
  function lightOn(i) { const r = F.ROOMS[i], a = autoLight(r), sw = (E().lightSw || {})[r.id]; if (sw && sw.base === a) return sw.on; if (sw) delete E().lightSw[r.id]; return a; }
  function toggleLight(i) { const e = E(), r = F.ROOMS[i], a = autoLight(r), now = lightOn(i); e.lightSw = e.lightSw || {}; e.lightSw[r.id] = { on: !now, base: a }; PP.save.soon(); if (PP.audio && PP.audio.sfx) try { PP.audio.sfx('click'); } catch (x) {} PP.ui.toast((now ? '关灯了' : '开灯了') + '：' + r.nm, 1.2); }
  function lightState() { const now = performance.now(), dt = Math.min(0.2, (now - (lightT || now)) / 1000); lightT = now; const B = F.lightBoxes(); for (let i = 0; i < B.length; i++) { const tg = lightOn(i) ? 1 : 0, c = lightK[i] == null ? tg : lightK[i]; lightK[i] = c + (tg - c) * Math.min(1, dt * 5); } return lightK; }
  function rlights(id=destId(),lit=0) {
    if(id){
      const underground=PP.HORIZON?.profile(id)?.rock;
      // 室外时钟同时控制室内天光和灯火。洞里保留当地矿灯与菌丝的颜色。
      const local=underground?.538:.248+.54*lit;
      return PP.DEST.rooms(id).map(room=>({...room,k:local*room.cover*(room.indirect||1)}));
    }
    const K=lightState(),B=F.lightBoxes(),out=[];
    const power=.302+.564*lit,windowLight=.227*(1-lit);
    for(let i=0;i<B.length;i++){
      const k=windowLight+K[i]*power;
      out.push({a:B[i].a,b:B[i].b,height:B[i].lampZ,k});
      // 阅读灯跟着图书室开关和日照渐亮，熄灯时也保留同一片光照网格。
      if(B[i].reading)out.push({...B[i].reading,k:K[i]*(.103+.21*lit)});
    }
    return out.slice(0,40);
  }
  function sceneBulbs(lit,id=destId()) {
    const out=[];
    const power=.11+.98*lit;
    if(id){
      const off=lampMask(id);
      for(const room of PP.DEST.rooms(id))out.push([...room.bulb,room.light?room.light[0]*(.736+.264*lit)+room.light[1]*lit:.369+1.052*lit]);
      PP.DEST.lamps(id).forEach(([u,v],i)=>out.push([u,v,PP.DEST.surfZ(id,u,v)+3.7,(off&(1<<i))?0:power]));
      if(id==='metro'&&PP.QUARTER?.arch?.light)out.push([...PP.QUARTER.arch.light,.06+.77*lit]);
      if(lit>.05){
        const {u,v}=PP.DEST.GATE,z=PP.DEST.gateBase(PP.DEST.surfZ(id,u,v-1.5));
        for(const s of [-1,1])out.push([u+1.758*s,v-.913,z+7.29,.537*lit]);
      }
      return out;
    }
    const switches=E().fixtures||{};
    if(!fp?.under)out.push(...(PP.DEW_HOUSE?.bulbs?.(lit)||[]));
    // 同一盏灯在实际房间局部坐标变换后参与光照，泳池下不调度室内光源。
    if(!fp?.under)for(const l of PP.SOUVENIR?.bulbs()||[]){
      if(cut!=null&&l.lv>cut)continue;
      out.push([l.x,l.y,l.z,l.pink?-5.12:l.blue?-3.02:1.14]);
    }
    for(const a of Object.values(F.outdoorFixtures)){
      if(a.kind==='quay'||a.kind==='flowers'||(cut!=null&&a.lv>cut))continue;
      out.push([a.u,a.v,a.z,switches[a.id]?0:power*(a.kind==='street'?1.65:1.)]);
    }
    // 低配设备的灯位上限较低。在地面优先保留可见门廊，入水时再完整分配给水下物件。
    if(!fp?.under&&lit>.05)for(const [x,y,z,k,lv] of F.fixedLamps||[]){
      if(cut==null||lv<=cut)out.push([x,y,z,k*lit]);
    }
    return out;
  }
  function lightOpts(id=destId(),airWeight) {
    const ph=phase(),fx=wfx(id),fall={rain:fx.rain||0,flakes:fx.snow||0};
    const H=PP.HORIZON;
    const flight=airWeight!=null&&H?.skyBetween;
    const light=flight?H.skyBetween(H.outerLight(null),H.outerLight(id),airWeight):H?.siteLight?.(env(),id,season(),fx)||
      {sun:[1.005,.975,.948],sky:[.561,.642,.749],gnd:[.465,.472,.461],lit:ph==='night'?1:0,dir:[-.55,.42,.72],
        top:[.265,.533,.774],bot:[.802,.873,.926],solar:{day:ph==='night'?0:ph==='day'?1:.5}};
    const {sun,sky,gnd,lit,dir,top,bot,solar,dim,tint,veil,mist,cave}=light;
    if(flight&&airWeight<1){
      const raw=wfx(null);
      fall.rain=(raw.rain||0)*(1-airWeight)+fall.rain*airWeight;
      fall.flakes=(raw.snow||0)*(1-airWeight)+fall.flakes*airWeight;
    }
    const until=PP.ECO?.st()?.rainbow||0;
    const rainbow=cave?0:U.clamp((until-Date.now())/300000,0,1);
    const horizon=H?{id,info:H.prepare(id),phase:ph,tint,overcast:dim,rainbow,solar,veil,mist}:null;
    // 睡眠只通过 autoLight 调节卧室，不能改变岛外的月光或其他房间。
    return { horizon, cave, sun: dir, sunCol: sun, sky, gnd, lit, skyTop: top, skyBot: bot, rain:fall.rain,flakes:fall.flakes,immersed:eyeInWater(),wind: cave?.07:Math.min(1, (fx.wind || 0) + (fx.storm ? 0.5 : 0)), inside: false, time: performance.now() / 1000, center: [28, 26, cut == null ? 10 : Z[cut] + 4], radius: 125, rlights: rlights(id,lit), bulbs: sceneBulbs(lit,id),wideLights:!!id,day:solar.day };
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
  function worldWater(id){ return { waterId:id||'home',waterSeason:season(),coast:id==='sea'?1:id==='beach'?2:id==='metro'?3:id==='lake'?-1:id==='brook'?-2:0, snow: snowy(id), lake: id ? PP.DEST.waterBounds(id) : F.LAKE ? [F.LAKE.u, F.LAKE.v, Math.max(F.LAKE.rx, F.LAKE.ry) * (PP.CITY && PP.CITY.POND ? 0.99 : 1.12), F.LAKE.z] : null, /* 0.36：水下的光只在水洞里，岛外面的岩壁不算 */ pond: !id && PP.CITY && PP.CITY.POND ? [PP.CITY.POND.u0, PP.CITY.POND.v0, PP.CITY.POND.u1, PP.CITY.POND.v1] : null, day: phase() === 'night' ? 0 : phase() === 'day' ? 1 : 0.5, stone: !id && PP.CITY ? [PP.CITY.CEN[0] + Math.cos(PP.CITY.CRACK.t) * PP.CITY.CRACK.r, PP.CITY.CEN[1] + Math.sin(PP.CITY.CRACK.t) * PP.CITY.CRACK.r, PP.CITY.STONE.z] : null }; }
  function viewOpts() { if (vox && vox !== voxSent && g3.setVox) { voxSent = vox; try { g3.setVox(vox, VX, VZ); } catch (e) { console.warn(e); } }
    const k = cam(), q = pixK(), W = Math.ceil(L.w / q), Wv = Math.ceil(L.vw / q), dx = L.vx0 - L.x0, dy = L.vy0 - L.y0, kk = L.u / q;
    const ox = mir() ? org()[0] - (W - Wv) / kk + dx / L.u : org()[0] - dx / L.u;
    return Object.assign({ w: Wv, h: Math.ceil(L.vh / q), ox, oy: org()[1] - dy / L.u, k: kk, mirror: mir(), yaw: k.yaw, pitch: [k.A, k.B], camC: CEN, posterize: pixOn() ? 26 : 0, cel: pixOn(), msaa: !pixOn(), clip: clipOf() },worldWater(destId()),lastLO); } // lake：湖水半透明、湖底光斑
  function render3d() {
    const s = scene(), t = performance.now() / 1000;
    const dm = destId() ? PP.DEST.dyn(destId(), { schoolGPU:true,capturePet:cast3d?.begin(), t, lampsOff: lampMask(), open: destOpen(performance.now()) }) : F.dyn({ livePots:cutO()?null:potList(),thermostat:heatingSetting(performance.now()),rainRack:(fp?.p||mainP())?.d,lift:liftImage(),schoolGPU:true,capturePet:cast3d?.begin(), season:season(),snow:snowy(), gate: gateState(performance.now()), t, cut: cutO(), cooking, fire: fort().fuel / 100, woodStack: freeWood(), power: power(), drag: fdrag ? fdrag.it : null, pinkBed: !!(E().room || {}).bed, lights: lightK.map((k) => (k > 0.5 ? 1 : 0)), votive:shrineVisit() });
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
  // 崖顶有一根炉灶烟囱：地窖石炉的烟道，伸出地窖屋顶的平台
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
  function talkPad(){
    return fp?.bankAim?.desk&&fp._talkPad&&!fpMenu&&!bigMap&&!guided()?fp._talkPad:null;
  }
  function miniReserve(w=L?.vw||0,h=L?.vh||0,pad=talkPad()){
    if(!fp)return 8;
    if(S().fpMap===false)return w<525?8:Math.round(Math.min(183,w*.174));
    const d=Math.min(PP.ATLAS.miniSize(w,h),pad?.map??Infinity);
    return d===0?8:d+(d<=84?16:24);
  }
  // 远景与漫游看的是同一位主角。状态数值半秒采样，切换主角和改窗口大小立即响应。
  function exchangeHero(){if(fp)actorBook();else PP.JOURNEY.family();}
  function petBar(force=false,live=false) {
    if(!PP.COMPANION_HUD)return;
    if(travelling()&&!force&&!live)return;
    if(!G.isle||!L||fp&&globeControls()||fp?.hearth||fp?.deskPage||fp?.picnic||fp?.lift||fp?.rail||flightDeck?.active()){
      PP.COMPANION_HUD.hide();return;
    }
    PP.COMPANION_HUD.update(L,fp,safeB(),fp?.p||PP.mainPet?.(),lookFree,exchangeHero,force);
  }
  // 设备丢失只让上传结果作废。人物、场景几何、装修、门后导航和碰撞都留在原地。
  let presented=null,holdView=null;
  // 只在设备失效的一刻取出刚呈现的 2D 合成画面，平时无需额外读回或复制显存。
  function holdLastFrame(){
    if(!fp||holdView||!presented?.width||!presented.height)return;
    try{
      const sheet=document.createElement('canvas');
      sheet.width=presented.width;sheet.height=presented.height;
      const pen=sheet.getContext('2d');
      pen.drawImage(presented,0,0);
      holdView=sheet;
    }catch{} // 若显卡连同合成画布一起重置，仍可显示恢复提示。
  }
  function deviceLost(){
    holdLastFrame();
    glOK=false;
    lastScenes=lastLO=voxSent=heroMesh=dynMesh=null;
    produceKey='';produceGPU=fixtureGpu=fixtureKey=null;
    windowActors=windowBatch=windowOwner=null;
    for(const item of [meshes.main,parkedCastle,furnitureLayer,portalOther]){
      if(item)item.gpu=null;
      if(item?.cpu?.fitting)item.cpu.fitting.gpu=null;
    }
    if(portalOther?.upload){portalOther.upload.cancel();portalOther.upload=null;}
    if(fp){
      fp.aim=fp.waitPick=fp._cam=fp._camT=null;fp.aimT=-Infinity;
      fp.keys.clear();
    }
  }
  function reconnect(){
    if(!g3.ok()){glOK=false;return false;}
    if(glOK)return true;
    const batch=new Set([meshes.main,parkedCastle,portalOther]);
    for(const item of batch){
      const cpu=item?.cpu;
      if(!cpu)continue;
      if(!item.gpu&&!item.upload)item.gpu=g3.upload(cpu);
      const fit=cpu.fitting;
      if(fit&&!fit.gpu&&fit.mesh.p.length)fit.gpu=g3.upload(fit.mesh);
    }
    if(furnitureLayer&&!furnitureLayer.gpu&&furnitureLayer.mesh.p.length)
      furnitureLayer.gpu=g3.upload(furnitureLayer.mesh);
    if(portalOther?.vox)g3.prepareVox(portalOther.vox,VX,VZ,null);
    if(vox)g3.setVox(vox,VX,VZ);
    voxSent=vox;
    glOK=true;
    holdView=null;
    if(fp)fp.last=performance.now();
    return true;
  }
  function restoring(ctx){
    // 不把一次暂时的失联写成“电脑不支持 3D”。此时停止行走，避免不可见时踏出门外。
    if(holdView&&fp){
      ctx.save();
      ctx.setTransform(1,0,0,1,0,0);
      ctx.drawImage(holdView,0,0,ctx.canvas.width,ctx.canvas.height);
      ctx.restore();
    }
    const w=Math.min(188,L.w*.8),x=L.x0+(L.w-w)/2,y=L.y0+L.h*(holdView ? .71 : .49);
    ctx.save();ctx.fillStyle='#312e39df';ctx.beginPath();
    ctx.roundRect(x,y-20,w,40,10);ctx.fill();
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#fff4da';ctx.font=PP.FONT(13);
    ctx.fillText(g3.lost?.()?'正在恢复画面…':'3D 暂不可用，正在重试…',x+w/2,y,w-18);ctx.restore();
  }
  function renderBack(ctx) {
    petBar();
    for (const p of G.all) { if (p.inDen && (p.action !== 'isleUse' || !G.isle)) p.inDen = false; p.isleHide = !!G.isle && (destId() ? true : hidden(p)); } // 在传送门那头：2D 形象一律不画（第三人称时主角按 3D 画）
    if (G.isle) { followTick(); watchdog(); }
    if (!G.isle) return;
    if (!fp && !warm.on && !PP.noWarm) { warm.on = true; setTimeout(warmLoop, 400); }
    if (!L) layout();
    if(!reconnect())return restoring(ctx);
    if(fp){
      inViewFrame=true;
      try {fpFrame(ctx);presented=ctx.canvas;} catch(e){if(g3.lost?.())restoring(ctx);else console.error(e);}
      finally {inViewFrame=false;frameMesh=null;}
      return;
    }
    const u = L.u, nt = night(), now = performance.now(), fx = wfx(), wind = fx.wind || 0, pw = power();
    ctx.save();
    const cv = render3d();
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
    else restoring(ctx);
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
    // 从码头到崖顶是家里的公用通道。即使可以从椅子旁绕过去，
    // 回家落点、玩家原地换视角和其他伙伴也要能直走过地毯。不能靠导航挤出工作台。
    if (rid==='hall'&&!d.flat) {
      const [u,v,R]=RM.hall.c;
      if (ovl(r,[u-.892,v-R,u+.892,v+R]))return (fOK.why='门厅主通道',false);
    }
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
        if(doorKeep(rid).some(b=>ovl(r,RM[rid].c?[b[0]+.91,b[1]+.91,b[2]-.91,b[3]-.91]:b)))return (fOK.why='门口',false);
      }
      return true;
    }
    for(const f of F.FIX)if(f.room===rid){
      if(f.reserveL?.some(b=>ovl(r,b)))return (fOK.why='窗座边的陈设',false);
      if(d.souvenir&&f.reserveL&&f.atL){
        const [x,y]=f.atL;
        if(ovl(r,[x-.52,y-.52,x+.52,y+.52]))return (fOK.why='坐下和起身要留出空间',false);
      }
      for(const b of f.obL||f.ob)if(ovl(r,b))return (fOK.why='固定陈设 '+f.do,false);
    }
    if (rid === 'bedroom' && ovl(r, [27.4, 6.5, 31.4, 8.4])) return (fOK.why = '壁炉', false); // 壁炉
    // 独立展品占地小，按门框留出实际门洞和肩宽。放下后仍要验每个入口和家具使用面。
    for (const b of doorKeep(rid)) {
      // 圆室的门框已带一圈厚度。外侧再留肩宽，狭窄通道由放手后的整身试走决定。
      let safe=RM[rid].c&&!migrating?[b[0]+.91,b[1]+.91,b[2]-.91,b[3]-.91]:b;
      if(d.souvenir){
        // 小附室的开门面在本地 x 轴，固定窗座在对面。门洞本身不缩短。
        const [x,y]=RM[rid].hut?[1.43,1.03]:[.96,.96];
        safe=[b[0]+x,b[1]+y,b[2]-x,b[3]-y];
      }
      if (ovl(r, safe)) return (fOK.why = '门口', false);
    }
    const L0 = FURN.layout(E());
    for(let j=0;j<L0.length;j++){
      if(j===i)continue;
      const o=L0[j],kind=FURN.D[o.f];
      if((o.room||'living')!==rid)continue;
      if(migrating&&kind.walk){
        if(ovl(r,[o.u-1.2,o.v-1.2,o.u+1.2,o.v+1.2]))return (fOK.why='地毯中心 '+o.f,false);
        continue;
      }
      // 先铺地毯、再摆桌椅也要与反向操作一致。留下能踩的边就行，面积由试摆图核验。
      if(kind.flat)continue;
      if(ovl(r,FURN.rect(o,-.05)))return (fOK.why='家具 '+o.f,false);
    }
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
  // 楼层和场地变过的几间房先按原先的房内位置搬，再检查门洞与固定陈设。
  // 玩家改过的门厅布置不重排。撤下的原装屏风、花瓶仍在自己的家具栏里。
  function moveTowerRooms(e){
    if(e.harborPlan||!Array.isArray(e.layout))return;
    const layout=e.layout,starter=layout.filter(it=>it.room==='hall');
    const same=(id,u,v)=>starter.some(q=>q.f===id&&q.u===u&&q.v===v&&!q.r);
    if(starter.length===3&&same('screen',23,38.5)&&same('vase',23,42.5)&&same('rugrun',24,40.5)){
      for(const it of starter)if(it.f!=='rugrun')layout.splice(layout.indexOf(it),1);
    }
    // 老宅坐标只用于判别迁移，今后的朝向和位置从实际的新门取。
    const original={green:[115,23.5],cockpit:[135,15.4]};
    const local=(room,u,v)=>{
      const [degrees,radius]=original[room],a=degrees*Math.PI/180;
      return [u-24-radius*Math.cos(a),v-24-radius*Math.sin(a)];
    };
    const moved=[];
    for(let i=layout.length-1;i>=0;i--){
      const item=layout[i],id=item.room;
      if(!original[id]||!FURN.D[item.f])continue;
      const current=RM[id],c=current.c,old=local(id,item.u,item.v);
      if(Math.hypot(...old)>c[2]+.36&&F.inRoom(current,item.u,item.v))continue;
      if(id==='cockpit'&&item.f==='rugsq'&&item.u===13&&item.v===35&&!item.r){
        item.u=24;item.v=40.5;
      }else{
        item.u=Math.round((c[0]+old[0])*2)/2;item.v=Math.round((c[1]+old[1])*2)/2;
      }
      moved.unshift({i,item});layout.splice(i,1);
    }
    for(const {i,item} of moved){
      if(fOK(item,-1))layout.splice(i,0,item);
      else if(placeReach(e,item))layout.splice(i,0,layout.pop());
    }
    const s=PP.G.save.settings;
    // 回到世界优先读 worldPoint，其次才是 fpLast。即使现在人在另一座岛，
    // 家中的留位和失足返回点也要一起挪。岩窟、异地和游泳姿势不能随桥移动。
    function relocate(pose){
      if(!pose||pose.swim||pose.dest!=null)return;
      const {u,v,lv}=pose,g=F.GATEI;
      if(g&&lv===1&&Math.hypot(u+.279,v+10.674)<10.36){
        Object.assign(pose,{u:g.front[0],v:g.front[1],z:g.z,yaw:g.inward,pitch:0});
      }else if(lv===1&&Math.hypot(...local('green',u,v))<5.49){
        const [a,b]=local('green',u,v),[x,y]=RM.green.c;
        Object.assign(pose,{u:x+a,v:y+b,z:F.roomGround('green')});
      }else if(lv===3&&Math.hypot(...local('cockpit',u,v))<9.76){
        const [a,b]=local('cockpit',u,v);
        // 旧驾驶室三扇凸窗中有一间转到西廊，不可把那里的玩家挪到新舵台里。
        for(const [id,deg,w,d]of [['hut6',180,4.4,4],['hut7',135,4.4,4.2],['hut8',92,4.2,4]]){
          const t=deg*Math.PI/180,x=a*Math.cos(t)+b*Math.sin(t)-4.5-d/2,y=b*Math.cos(t)-a*Math.sin(t);
          if(Math.abs(x)>d/2||Math.abs(y)>w/2)continue;
          const r=RM[id],[u0,v0,u1,v1]=r.r;
          const [u,v]=F.toW(r,(u0+u1)*.5+x,(v0+v1)*.5+y);
          Object.assign(pose,{u,v,lv:r.lv,z:F.Z[r.lv],yaw:(pose.yaw??t)-t+r.rot});
          return;
        }
        const [x,y]=RM.cockpit.c;
        Object.assign(pose,{u:x,v:y-3.485,z:F.Z[RM.cockpit.lv],lv:RM.cockpit.lv,yaw:Math.PI/2,pitch:0});
      }
    }
    relocate(s.fpLast);
    if(s.worldPoint?.rev===1&&s.worldPoint.dest==null){
      relocate(s.worldPoint);
      relocate(s.worldPoint.safe);
    }
    e.harborPlan=1;propKey='';dirty();PP.save.soon();
  }
  // 北岸旧卧室搬到西壁。主室里的家具按世界坐标存，凸窗小书房的家具按房间轴向存。
  // 两处新旧足迹互不相交，可按原位判断，不额外给新存档写版本号。
  function moveBedroom(e) {
    const bed=RM.bedroom,study=RM.hut1,layout=e.layout;
    if(!bed?.c||!study?.r||!Array.isArray(layout))return;
    const [x,y]=bed.c,frame=[(study.r[0]+study.r[2])/2,(study.r[1]+study.r[3])/2];
    const old=[29.15230566896321,1.877784843824065],rot=-48*Math.PI/180;
    const exact=n=>Math.abs(n*2-Math.round(n*2))<1e-11?Math.round(n*2)/2:n;
    const shifted=(u,v)=>[exact(x+v-7.6),exact(y-(u-24))];
    const moved=[];
    for(let i=layout.length-1;i>=0;i--){
      const it=layout[i];
      if(!it||!FURN.D[it.f])continue;
      const {room,u,v}=it;
      if(room==='bedroom'&&Math.hypot(u-24,v-7.6)<=6.01){
        [it.u,it.v]=shifted(u,v);it.r=((it.r||0)+3)%4;
      }else if(room==='hut1'&&Math.abs(u-old[0])<=2.21&&Math.abs(v-old[1])<=2.51){
        it.u=frame[0]+(u-old[0]);it.v=frame[1]+(v-old[1]);
      }else continue;
      moved.unshift({i,it});layout.splice(i,1);
    }
    // 先试原来的相对位置。门和固定物变化时只挪冲突的家具，摆不下的保留原有归属。
    for(const {i,it} of moved)if(addIfClear(layout,it)||placeReach(e,it))layout.splice(i,0,layout.pop());
    let changed=moved.length>0;
    function relocateBedroom(p) {
      if(!p||p.lv!==3||p.swim||p.dest!=null||!Number.isFinite(p.u)||!Number.isFinite(p.v))return;
      const dx=p.u-old[0],dy=p.v-old[1],a=Math.cos(rot),b=Math.sin(rot);
      const du=dx*a+dy*b,dv=dy*a-dx*b;
      let u,v,turn,room;
      if(Math.abs(du)<=2.21&&Math.abs(dv)<=2.51){
        [u,v]=F.toW(study,frame[0]+du,frame[1]+dv);turn=study.rot-rot;room=study;
      }else if(Math.hypot(p.u-24,p.v-7.6)<=6.01){
        [u,v]=shifted(p.u,p.v);turn=-Math.PI/2;room=bed;
      }else return;
      const map=PP.HOME_GRID.copy(extraObs())[room.lv];
      if(!map[gi(v)*GN+gi(u)]){
        let best=Infinity,X,Y;
        for(let j=gi(v)-14;j<=gi(v)+14;j++)for(let i=gi(u)-14;i<=gi(u)+14;i++){
          if(!map[j*GN+i]||!F.inRoom(room,gu(i),gu(j),.4))continue;
          const d=(gu(i)-u)**2+(gu(j)-v)**2;
          if(d<best){best=d;X=gu(i);Y=gu(j);}
        }
        if(best<Infinity){u=X;v=Y;}
      }
      Object.assign(p,{u,v,lv:room.lv,z:F.Z[room.lv]});
      if(Number.isFinite(p.yaw))p.yaw+=turn;
      changed=true;
    }
    const s=PP.G.save.settings;
    relocateBedroom(s.fpLast);
    if(s.worldPoint?.rev===1&&s.worldPoint.dest==null){
      relocateBedroom(s.worldPoint);relocateBedroom(s.worldPoint.safe);
    }
    if(changed){dirty();PP.save.soon();}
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
    const e = E(); if(!e)return; if(FURN.startHome(e)){dirty();PP.save.soon();return;} if(e.layoutV>=10){moveTowerRooms(e);moveBedroom(e);openStockKitchen(e);return clearGlasshouse(e);} if(e.layoutV>=2)moveBedroom(e); /* 10：附属小屋的旋转门道也要留出，迁移旧存档里挡门的家具 */ if (e.layoutV >= 4) { repairFurn(e); return; } if (e.layoutV === 3) { furnish2(e); return; } if (e.layoutV === 2) { furnishRooms(e); return; }
    const L0 = FURN.layout(e), out = [];
    const map = (it) => { const bed = !!it.lv, rid = bed ? 'bedroom' : 'living', R0 = RM[rid].r, src = bed ? [4, 4, 22, 18] : [4, 4, 37.8, 32.6]; return Object.assign({}, it, { room: rid, lv: undefined, u: R0[0] + 1 + ((it.u - src[0]) / (src[2] - src[0])) * (R0[2] - R0[0] - 2), v: R0[1] + 1 + ((it.v - src[1]) / (src[3] - src[1])) * (R0[3] - R0[1] - 2) }); };
    e.layout = []; for (const it of L0) { const n = map(it); delete n.lv; e.layout.push(n); const i = e.layout.length - 1; if (!fOK(n, i)) { const f = fFree(n, i); if (f) e.layout[i] = f; else e.layout.pop(); } }
    e.layoutV = 2; furnishRooms(e); dirty(); PP.save.soon();
  }
  // 第一次进到浮岛 2.0：给每间房先摆上一套合适的家具（之后随你挪、收、换）
  const ROOM_SET = { kitchen: ['cupboard', 'potrack', 'jars', 'flour'], dining: ['bench', 'pantry', 'candle', 'teacart'], bath: ['washstand', 'towel', 'mirror', 'duck'], hall: ['clock', 'rugrun', 'hangplant', 'screen'], workshop: ['toolwall', 'vise', 'parts', 'anvil'], library: ['globe', 'ladder', 'readlamp', 'bigshelf'], attic: ['easel', 'horse', 'clothtrunk', 'telescope'], store: ['crates', 'jars'], shed: ['crates'], laundry: ['towel', 'hangplant'], cockpit: ['telescope', 'rugsq'], living: ['fern', 'hangplant'], bedroom: ['screen', 'stove0'] };
  // 摆了这件之后，这间房的门、固定陈设、其他家具是不是都还走得到（只在这间房附近做一次小范围的寻路）
  function reachOK(rid,placement=false) {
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
    const ovB = (p) => { const q = F.wBox(p.F, p.r); return q[2] > B[0] + 2 && q[0] < B[2] - 2 && q[3] > B[1] + 2 && q[1] < B[3] - 2; }, doors = F.PASS.filter((p) => p.lv===lv&&ovB(p))
      .map(p=>F.toW(p.F,(p.r[0]+p.r[2])*.5,(p.r[1]+p.r[3])*.5))
      .filter(([x,y])=>!placement||!r.c||Math.hypot(x-r.c[0],y-r.c[1])<=r.c[2]+.67);
    const seed = (u, v) => { let best = null, bd = 9; for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) { const uu = u + i * GS, vv = v + j * GS; if (okc(uu, vv)) { const d = Math.hypot(i, j); if (d < bd) { bd = d; best = cell(uu, vv); } } } return best; };
    const s0 = doors.length ? seed(...doors[0]) : seed(...F.toW(fr, (B0[0] + B0[2]) / 2, (B0[1] + B0[3]) / 2)); if (!s0){reachOK.why='无入口';return false;}
    seen[s0[1] * W + s0[0]] = 1; q.push(s0);
    while (q.length) { const [i, j] = q.pop(); for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const ni = i + di, nj = j + dj; if (ni < 0 || nj < 0 || ni >= W || nj >= Hh || seen[nj * W + ni]) continue; if (!okc(B[0] + ni * GS, B[1] + nj * GS)) { seen[nj * W + ni] = 2; continue; } seen[nj * W + ni] = 1; q.push([ni, nj]); } }
    const hit = (u, v, radius = 2) => { const [ci, cj] = cell(u, v); for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) { const ni = ci + i, nj = cj + j; if (ni >= 0 && nj >= 0 && ni < W && nj < Hh && seen[nj * W + ni] === 1 && Math.hypot(i, j) * GS < radius) return true; } return false; };
    if(rid==='kitchen')for(const d of doors){
      const [x,y]=cell(...d);
      if(seen[y*W+x]!==1){reachOK.why='厨房门道被堵住';return false;}
    }
    for (const d of doors) if (!hit(...d)){reachOK.why='未达入口 '+d;return false;}
    propKey='';
    for(const pr of props(false)){
      if(pr.room!==rid)continue;
      if(!hit(pr.at[0],pr.at[1])){reachOK.why='未达 '+pr.label;return false;}
    }
    return true;
  }
  // 找一个放得下、又不挡路的位置
  // 圆屋沿墙、侧屋沿四壁试摆，最后才用空心地带。已有的手动位置和镜头始终保留。
  function displayNearWall(it,i=-1){
    const room=it.room,r=RM[room],layout=FURN.layout(E());
    if(!r||!reachOK(room))return false;
    const clear=FURN.rect({...it,u:0,v:0,r:0})[2],pts=[],manual=fedit&&fview.manual;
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
        const wall=room==='hut2'&&side<0?.508:.37;
        const edge=side<0?y+clear+wall:v-clear-wall;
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
      }else if(addIfClear(layout,q))return true;
    }
    return false;
  }
  // 新增家具也要给其他陈设保留进出位置。旧档整屋迁移完成前沿用集体校正。
  function addIfClear(layout,it) {
    if(!fOK(it,-1))return false;
    const room=it.room,live=E().layoutV>=10;
    layout.push(it);
    let ok=false;
    try {
      ok=reachOK(room,live)&&(!live||trialWalk(room,layout.length-1));
      return ok;
    } finally {
      if(!ok){layout.pop();propKey='';}
    }
  }
  function placeReach(e, it) {
    if(FURN.D[it.f]?.souvenir){
      if(displayNearWall(it))return true;
      if(RM[it.room]?.c)return false;
    }
    const R0 = rbox(it.room), cu = (R0[0] + R0[2]) / 2, cv = (R0[1] + R0[3]) / 2, c = Object.assign({}, it), L0 = FURN.layout(e), tried = new Set();
    for(let rad=0;rad<12;rad+=.5)for(let k=0;k<(rad?16:1);k++){
      c.u=Math.round((cu+Math.cos(k/8*Math.PI)*rad)*2)/2;
      c.v=Math.round((cv+Math.sin(k/8*Math.PI)*rad)*2)/2;
      for(const r of [0,1,2,3]){
        c.r=r;
        const key=c.u+','+c.v+','+r;
        if(tried.has(key))continue;
        tried.add(key);
        if(addIfClear(L0,c))return true;
      }
    }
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
        if(addIfClear(L0,c))return true; } }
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
  // 半格平面看不见悬在头顶的器具，也分不出隔板的两面。放手时再拿完整房间和试摆的
  // 陈设检查一次。只临时建这一间，既不换掉正在显示的岛，也不干扰正在导航的宠物。
  const roomShells=new Map();
  let fittingBase=null;
  function trialFloor(rid,skip){
    const r=RM[rid], [u,v,rad]=r.c;
    let V=roomShells.get(rid);
    if(!V){
      const u0=Math.floor(u-rad)-2,v0=Math.floor(v-rad)-2,z0=Z[r.lv]-1,
        nx=(2*Math.ceil(rad)+6)*4,ny=nx,nz=42;
      V={dest:null,u0,v0,z0,nx,ny,nz,g:new Uint8Array(nx*ny*nz)};
      const m=F.build({focus:rid,cut:{vu:0,vv:0},season:'summer',snow:false,furn:[]});
      fillVox({V,m,t:0},null);
      if(roomShells.size>=3)roomShells.delete(roomShells.keys().next().value);
      roomShells.set(rid,V);
    }
    const list=FURN.layout(E()), others=list.filter((it,j)=>j!==skip&&it.room===rid);
    const key=JSON.stringify(others);
    if(fittingBase?.base!==V||fittingBase.key!==key){
      const B={...V,g:V.g.slice()};
      if(others.length)fillVox({V:B,m:F.furnitureMesh({furn:others}),t:0},null);
      fittingBase={key,base:V,g:B.g};
    }
    const test={...V,g:fittingBase.g.slice()};
    fillVox({V:test,m:F.furnitureMesh({furn:[list[skip]]}),t:0},null);
    stampUnder(test,null,rid);
    return test;
  }
  function roomWays(r){
    const [cu,cv,rad]=r.c,lv=r.lv,z0=Z[lv],span=Math.ceil(rad*2)+2,w=2*span+1;
    const u0=Math.round(cu*2)*.5-span*.5, v0=Math.round(cv*2)*.5-span*.5;
    const seen=new Uint8Array(w*w),q=new Uint16Array(w*w),height=new Float32Array(w*w).fill(NaN);
    const doors=F.PASS.filter(p=>p.lv===lv).map(p=>F.toW(p.F,(p.r[0]+p.r[2])*.5,(p.r[1]+p.r[3])*.5))
      .filter(([u,v])=>Math.abs(Math.hypot(u-cu,v-cv)-rad)<1.04);
    const X=k=>u0+(k%w)*.5,Y=k=>v0+Math.floor(k/w)*.5;
    const heightAt=(u,v)=>{
      const z=surf(u,v,z0+STEP).z;
      return Math.abs(z-z0)<.61&&!blocked(u,v,z,BODYH)?z:-Infinity;
    };
    function floor(i){
      if(!Number.isNaN(height[i]))return height[i];
      return height[i]=F.inRoom(r,X(i),Y(i),-.145)?heightAt(X(i),Y(i)):-Infinity;
    }
    const near=(x,y,limit,access=true)=>{
      let best=-1,d=limit;
      for(let j=Math.max(0,Math.ceil(2*(y-v0-limit)));j<=Math.min(w-1,2*(y-v0+limit));j++){
        for(let i=Math.max(0,Math.ceil(2*(x-u0-limit)));i<=Math.min(w-1,2*(x-u0+limit));i++){
          const k=i+j*w;
          if(access&&!seen[k])continue;
          const a=Math.hypot(X(k)-x,Y(k)-y);
          if(a<d&&Number.isFinite(floor(k))){d=a;best=k;}
        }
      }
      return best;
    };
    let lo=0,hi=0;
    const start=doors[0]||[cu,cv],s=near(start[0]+(cu-start[0])/rad,start[1]+(cv-start[1])/rad,1.52,false);
    if(s>=0){q[hi++]=s;seen[s]=1;}
    const adj=[1,-1,w,-w];
    while(lo<hi){
      const i=q[lo++],x=X(i),y=Y(i);
      for(const d of adj){
        const j=i+d;
        if(j<0||j>=w*w||seen[j]||!Number.isFinite(floor(j)))continue;
        const dx=(X(j)-x)/3,dy=(Y(j)-y)/3;
        if(Math.abs(dx)>.2||!Number.isFinite(heightAt(x+dx,y+dy))||
          !Number.isFinite(heightAt(x+dx*2,y+dy*2)))continue;
        q[hi++]=j;seen[j]=1;
      }
    }
    return {near,doors};
  }
  function trialWalk(rid,idx){
    const room=RM[rid];
    if(!room?.c||!F.furnitureMesh)return true;
    const items=props(false).filter(pr=>pr.room===rid),prior=routeVox;
    try{
      routeVox=trialFloor(rid,idx);
      const {doors,near}=roomWays(room);
      for(const [x,y] of doors)if(near(x,y,1.29)<0){
        reachOK.why='挡住了房门 '+x.toFixed(1)+' '+y.toFixed(1);return false;
      }
      for(const {at,label,f} of items){
        const [u,v,lv]=at;
        if(near(u,v,FURN.D[f]?.walk?1.78:f?1.28:.92)<0){
          reachOK.why='挡住了'+label;return false;
        }
        if(f)continue;
        // 固定的坐、读、睡等动作会回到预设起点。能在旁边站下不代表起身时脚下就有空间。
        const z=surf(u,v,Z[lv]+.8).z;
        if(Math.abs(z-Z[lv])>.61||blocked(u,v,z,BODYH)){
          reachOK.why='占用了'+label+'的站位';return false;
        }
      }
      return true;
    }finally{routeVox=prior;}
  }
  function clearRoute(q,i) {
    if(!fOK(q,i)){reachOK.why=fOK.why;return false;}
    const layout=FURN.layout(E()), old=layout[i];
    layout[i]=q;
    try {return reachOK(q.room||'living',true)&&trialWalk(q.room||'living',i);}
    finally {layout[i]=old;propKey='';}
  }
  function relocate(it,i,room,rotate){
    if(!rotate&&(FURN.D[it.f].souvenir)){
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
    fsel = i; froom=it.room||'living'; const z = F.roomGround(it.room || 'living'), ffr = F.frameOf(it.room || 'living'), [gu, gv] = F.toL(ffr, ...toUV(x, y, z));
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
  function fAct(a, arg) {
    const e = E(), L0 = FURN.layout(e), it = L0[fsel], here = froom;
    if(a==='switchLamp'&&it&&FURN.D[it.f]?.souvenir===arg)return PP.SOUVENIR.toggle(arg);
    if(a==='locate'){
      const i=L0.findIndex(v=>v.f===arg);
      if(i<0||!RM[L0[i].room]||!(FURN.D[arg]?.souvenir))return;
      froom=L0[i].room;fview.zoom=1;fsel=i;setFocus(froom,true);fBar();return;
    }
    if (a==='souvenir')return PP.SOUVENIR.open(it&&FURN.D[it.f]?.souvenir);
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
    if(a==='done'){leaveDecor();return;}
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
  // 收好布置台与内部卸载分开。打开布置台只借用剖面相机，玩家的位置仍在 worldPoint。
  function leaveDecor(){
    if(!fedit)return;
    const resume=G.isle&&S().journeyOpen;
    furnEdit(false);
    if(resume){fpStart();if(fp)fpRemember();}
  }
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
       document.querySelector('.souvenir-book,.journal-book,.metro-book,.coffee-book,.actor-book,.routebook,.menu.open,.panel.show'))return;
    let action;
    if(ev.code==='Escape')action='exit';
    if((ev.ctrlKey||ev.metaKey)&&ev.code==='KeyZ')action=ev.shiftKey?'redo':'undo';
    if((ev.ctrlKey||ev.metaKey)&&ev.code==='KeyY')action='redo';
    if(!action)return;
    ev.preventDefault();ev.stopImmediatePropagation();
    if(ev.repeat)return;
    if(action==='exit'){if(!PP.INTERIOR.close(fbar))leaveDecor();}
    else aDecor(action);
  },true);
  function fOverlay(ctx) {
    if (!fedit || cut == null) return;
    fbPlace();
    const L0 = FURN.layout(E()), u = L.u, rid = froom;
    // 边线在模型之后绘制，背侧的实线会把细灯杆和展台拦腰截断。
    // 只在底边和两侧落金色角标，在小窗和放大模式下都限制线宽。
    const draw=(it,col,dragging=false)=>{
      const room=it.room||'living',box=FURN.rect(it),z=F.roomGround(room);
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
      const r = FURN.rect(it), z = F.roomGround(it.room || 'living'), c = F.toW(F.frameOf(it.room || 'living'), (r[0] + r[2]) / 2, (r[1] + r[3]) / 2), X = scrU(c[0], c[1]), Y = scrV(c[0], c[1], z + 0.1);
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
  // 俯瞰与跟随共用角色控制器。剖面只供布置台工作，不再提供另一套漫游操作。
  const SPDS = [0.5, 0.75, 1, 1.25, 1.5, 2, 2.5];
  function fpSpd() { const v = +S().fpSpeed; return SPDS.includes(v) ? v : 1; }
  function cBar(){
    if(!G.isle||!L||fp||fedit||S().journeyOpen&&mainP()){
      if(cbar){cbar.remove();cbar=null;PP.refreshInteractive();}
      placeTags();return;
    }
    // 兼容保存于旧剖面的空档，或没有可出门的主角。不给布置、切层等重复入口。
    const pet=mainP();
    if(!cbar){
      cbar=document.createElement('div');cbar.className='cutbar jy-return';
      cbar.setAttribute('role','toolbar');cbar.setAttribute('aria-label','回到旅程');
      cbar.addEventListener('mousedown',ev=>ev.stopPropagation());
      cbar.addEventListener('click',ev=>{
        const a=ev.target.closest('button')?.dataset.a;
        if(a==='out')PP.JOURNEY.fold();
        else if(a==='play')PP.JOURNEY.enter();
      });
      document.getElementById('ui').appendChild(cbar);
    }
    const key=[!!pet,L.vx0,L.vy0].join('|');
    if(cbar.dataset.k!==key){
      cbar.dataset.k=key;
      cbar.innerHTML='<button data-a="play">'+PP.JOURNEY.icon(pet?'expand':'care')+(pet?'继续漫游':'我的伙伴')+'</button><button data-a="out">'+PP.JOURNEY.icon('fold')+'收起</button>';
      cbar.style.left=Math.max(2,L.vx0+6)+'px';cbar.style.top=Math.max(2,L.vy0+6)+'px';
      PP.refreshInteractive();
    }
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
  const SWH = 1.3, SWE = 0.75; /* 0.38：在水里是平着游的，身子只有这么高 */
  const PH = 8, BODYH = 7.8, CROUCH = 4.2, FOV = 1.12, STEP = 1.0, BODY = 0.3, GRAV = 44, JUMP = 17.5; // 路网以最高体型保留净空，眼位按当前实际主角。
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
  const VX = g3.VOXEL, VZ = VX, MAT_SKIP = new Set([g3.MAT.water, g3.MAT.pwater, g3.MAT.glow, g3.MAT.lake]); // 水面不算实心（湖里能游泳、潜水）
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
    // 天然岩体的内层与表面分开存。每格只填真实闭合段，桥底、悬岩和拱门下方仍可穿行。
    if(m.rockSpans&&!B.rocksReady){
      const rows=m.rockSpans,plane=nx*ny;
      for(let i=B.rockAt||0;i<rows.length;i+=4){
        if(budget!=null&&(i&511)===0&&performance.now()-t0>budget){B.rockAt=i;return;}
        const u=rows[i]-u0/VX,v=rows[i+1]-v0/VX;
        if(u<0||u>=nx||v<0||v>=ny)continue;
        const stop=Math.min(nz,rows[i+3]-z0/VZ);
        for(let k=Math.max(0,rows[i+2]-z0/VZ);k<stop;k++){
          const n=u+v*nx+k*plane;
          if(undo&&g[n]!==1)undo.push(g[n]===2?~n:n);
          g[n]=1;
        }
      }
      B.rocksReady=true;
    }
    // 市集陈列虽然按距离绘制，物理世界里它们始终存在。按原网格分时栅格化，
    // 不把橱窗或织机另拟成实心大盒子。工作线程与前台共用这里的路径。
    if(m.counterHits&&!B.counterReady){
      const c=B.counters||={m:m.counterHits,V,t:0};
      fillVox(c,budget);
      if(c.t<c.m.p.length)return;
      B.counterReady=true;
    }
    const put = (u, v, z) => { const i = Math.floor((u - u0) / VX), j = Math.floor((v - v0) / VX), k = Math.floor((z - z0) / VZ); if (i >= 0 && j >= 0 && k >= 0 && i < nx && j < ny && k < nz) { const n = (k * ny + j) * nx + i; if (g[n] !== 1 && g[n] !== val) {
        if(undo)undo.push(g[n]===2?~n:n);
        g[n]=val;
      } } };
    // 极细长的梁、墙和山岸仍取原先每一条重心网格线，只沿最短边换遍历次序。
    // 同一条线在下个体素边界之前重复写同一格。直接跳到第一个可能变化的样本。
    // 使用原始 a / n、b / n 顺序求坐标，不做增量累加，保留落在格边时的舍入结果。
    function slim(n,ab,ac,bc,ax,ay,az,bx,by,bz,cx,cy,cz,solid){
      const diagonal=bc<ab&&bc<ac,alongC=!diagonal&&ac<ab;
      const dx=diagonal?bx-cx:alongC?cx:bx;
      const dy=diagonal?by-cy:alongC?cy:by;
      const dz=diagonal?bz-cz:alongC?cz:bz;
      const sx=n*VX/Math.abs(dx),sy=n*VX/Math.abs(dy),sz=n*VZ/Math.abs(dz);
      const uncertainX=diagonal&&bx*cx>0,uncertainY=diagonal&&by*cy>0,uncertainZ=diagonal&&bz*cz>0;
      const eps=1e-7;
      for(let k=0;k<=n;k++){
        for(let s=0;s<=k;){
          const fa=(alongC?n-k:s)/n,fb=(diagonal?k-s:alongC?s:n-k)/n;
          const x=(ax+bx*fa+cx*fb-u0)/VX,y=(ay+by*fa+cy*fb-v0)/VX,z=(az+bz*fa+cz*fb-z0)/VZ;
          const i=Math.floor(x),j=Math.floor(y),h=Math.floor(z);
          if(i>=0&&i<nx&&j>=0&&j<ny&&h>=0&&h<nz){
            const id=(h*ny+j)*nx+i;
            if(g[id]!==1)g[id]=solid;
          }
          if(s===k)break;
          const fx=x-i,fy=y-j,fz=z-h;
          // 对角线上的两项可能互相抵消。紧贴格边时逐点走，不假设浮点值严格单调。
          if((uncertainX&&(fx<eps||fx>1-eps))||(uncertainY&&(fy<eps||fy>1-eps))||(uncertainZ&&(fz<eps||fz>1-eps))){s++;continue;}
          const jump=Math.ceil(Math.min(
            dx?((dx>0?1-fx:fx)-eps)*sx:n+1,
            dy?((dy>0?1-fy:fy)-eps)*sy:n+1,
            dz?((dz>0?1-fz:fz)-eps)*sz:n+1));
          s+=jump>1?jump:1;
        }
      }
    }
    // 每个分数仍用原始分子和分母作双精度除法。只在这一份网格中复用。
    const fractions=[];
    for (let t = B.t; t < P.length; t += 9) {
      if (budget != null && ((t / 9) & 255) === 0 && performance.now() - t0 > budget) { B.t = t; return; }
      const vi = t / 3; if (MT && MAT_SKIP.has(MT[vi] % 32)) continue; val = W && (W[vi] > 0 || W[vi + 1] > 0 || W[vi + 2] > 0) ? 2 : 1;
      const ax = P[t], ay = P[t + 1], az = P[t + 2] - 0.001, bx = P[t + 3] - ax, by = P[t + 4] - ay, bz = P[t + 5] - 0.001 - az, cx = P[t + 6] - ax, cy = P[t + 7] - ay, cz = P[t + 8] - 0.001 - az;
      if (az < -40 || az > 70) continue;
      const dx=bx-cx,dy=by-cy,dz=bz-cz;
      const ab=bx*bx+by*by+bz*bz,ac=cx*cx+cy*cy+cz*cz,bc=dx*dx+dy*dy+dz*dz;
      const longest=Math.max(ab,ac,bc),count=Math.sqrt(longest)/sp;
      // 只需最长边的步数。接近进位阈值时沿用原来的 hypot 精度。
      const steps=Math.abs(count-Math.round(count))<1e-8?
        Math.max(Math.hypot(bx,by,bz),Math.hypot(cx,cy,cz),Math.hypot(dx,dy,dz))/sp:count;
      const n=Math.min(400,Math.ceil(steps)),limit=.149*sp*n;
      if(!undo&&n>=14&&Math.min(ab,ac,bc)<limit*limit&&longest<1e8&&Math.max(Math.abs(ax),Math.abs(ay))<10000){
        slim(n,ab,ac,bc,ax,ay,az,bx,by,bz,cx,cy,cz,val);
        continue;
      }
      if(!n)continue;
      let sample=fractions[n];
      if(!sample){
        sample=fractions[n]=new Float64Array(n+1);
        for(let a=0;a<=n;a++)sample[a]=a/n;
      }
      for(let a=0;a<=n;a++){
        const fa=sample[a],x=ax+bx*fa,y=ay+by*fa,z=az+bz*fa;
        for(let b=0;b<=n-a;b++){
          const fb=sample[b];
          put(x+cx*fb,y+cy*fb,z+cz*fb);
        }
      }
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
    V.undo=Int32Array.from(undo);V.fitting=layer;V.feetToken={};
    if(old){
      if(navC?.V===V)navC=null;
      if(navB?.V===V)navB=null;
      g3.updateVox?.(V,old,V.undo);
    }
  }
  function voxStep(B,budget){
    const t0=performance.now(),V=B.V;
    // 兼容路径没有城堡 Worker 时，沿用体素可用的预算预备伙伴落脚。
    // 已接收 Worker 结果的主岛仅需绑定数组。分帧不为这张表额外拖延交回操控。
    let voxelMs=budget;
    if(!V.dest&&!B.feetReady&&typeof companions!=='undefined'&&companions?.hasCompanion?.()){
      const t=companions.deck(B.m,budget==null?Infinity:Math.min(1.18,budget*.221));
      B.feetReady=t?.ready&&(!t.furn||t.furn.checked>=t.furn.length);
      if(budget!=null)voxelMs=Math.max(.31,budget-(performance.now()-t0));
    }
    if(B.t<B.m.p.length)fillVox(B,voxelMs);
    if(B.t<B.m.p.length)return;
    if(V.m.fitting)stampFurniture(V);
    else if(!B.stamped)stampUnder(V);
    B.stamped=true;
    if(g3.prepareVox && !g3.prepareVox(V,VX,VZ,budget==null?null:Math.max(.1,budget-performance.now()+t0)))return;
    B.res = V;
    if(!V.dest&&PP.GATE_BUILDER?.primePond){
      PP.GATE_BUILDER.primePond(V,{season:season(),snow:snowy(null)},{voxStart,fillVox,VX,VZ,MAT_SKIP});
    }
  }
  /* 桌子、工作台、柜子这些东西底下是空的：身子矮（3.6）能钻进去，可眼睛在 7.2，一钻镜头就穿进桌面。
     把它们占的地方从离地 1 格往上、到碰到它自己为止填实，第一人称就钻不进去了（跟伙伴们找路时的规矩一样） */
  const UNDER_F = new Set(['desk', 'table', 'longtable', 'coffeetable', 'sidetable', 'teacart', 'vise', 'washstand', 'bench', 'piano']); // 底下是空的、人能钻进去的那些
  function stampUnder(V,undo,room=null) {
    if (V.dest) return; // 按体素所属场景判断：后台准备门另一头时，玩家还在原场景。
    const { g, u0, v0, z0, nx, ny, nz } = V, list = [];
    try { for (const f of F.FIX) if ((!room||f.room===room)&&(f.id===143||f.id===147)) for (const b of f.ob) /* 固定摆设里只有餐桌、工作台底下是空的 */ list.push(Object.assign([f.lv, ...b], { src: 'FIX' + f.id })); for (const it of FURN.layout(E())) { if ((room&&it.room!==room)||!UNDER_F.has(it.f)) continue; list.push(...F.rectObs(F.frameOf(it.room || 'living'), F.roomLv(it.room || 'living'), FURN.rect(it, 0)).map((q) => Object.assign(q, { src: it.f }))); } } catch (e) { return; }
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
        corridor:(a,b,ring)=>clearColumns(V,a,b,ring)&&clearColumns(V,a,b,BODYC),
        sweep:(x,y,z,ring)=>hitsVolume(V,x,y,z,.069,1.312,ring),
        solid: (u, v, z) => u < V.u0 || v < V.v0 || z < V.z0 || u >= V.u0 + V.nx * VX || v >= V.v0 + V.ny * VX || z >= V.z0 + V.nz * VZ || vAt(V, u, v, z) };
    }
    return aquaView;
  }
  // ---- 地面、墙 ----
  let solidC = null;
  function solids() { const k = 's' + dirtyK; if (!solidC || solidC.k !== k) { const by = Z.map(() => []); for (const s of area().solid()) (by[s.o[0]] || []).push(s); solidC = { k, by }; } return solidC.by; }
  const hitO = (o, u, v, r) => (o[1] === 'c' ? Math.hypot(u - o[2], v - o[3]) < o[4] + r : u > o[1] - r && u < o[3] + r && v > o[2] - r && v < o[4] + r);
  const inRampF = (r, u, v) => (r.spiral ? (() => { const d = Math.hypot(u - r.cu, v - r.cv); return d >= r.r0 - 0.2 && d <= r.r1 + 0.2; })() : u >= r.u0 && u <= r.u1 && v >= r.v0 && v <= r.v1);
  const rampZ = (r, u, v, z) => Z[r.a] + (Z[r.b] - Z[r.a]) * rampT(r, u, v, z);
  // 脚下最高的面（不高过 zmax）：{ z, lv, ramp }；什么都没有 → z = -Infinity
  function surf(u, v, zmax) {
    const a = area(); let z = -Infinity, lv = -1, ramp = null;
    const V = voxels(); // 楼梯也是真的台阶（楼梯上能迈的高度放宽，见 stepAt）
    if (V) { // 脚下（身子中间一小圈）最高的实心方块的顶
      const kmax = Math.min(V.nz - 1, Math.floor((zmax - V.z0) / VZ - 1 + 1e-6)); // 顶不高过 zmax 的那一格往下找
      // 地面采样与碰撞体同半径。窄半径会在下坡、浅滩和舷梯处漏掉脚侧一格。
      for (const [du, dv] of BODYC) { const i = Math.floor((u + du - V.u0) / VX), j = Math.floor((v + dv - V.v0) / VX); if (i < 0 || j < 0 || i >= V.nx || j >= V.ny) continue;
        for (let k = kmax; k >= 0; k--) { const top = V.z0 + (k + 1) * VZ; if (top <= z) break; if (V.g[(k * V.ny + j) * V.nx + i] === 1) { if (top <= zmax + 1e-6) { z = top; ramp = null; } break; } } }
      if (isFinite(z) && !ramp) lv = lvAt(z,V.dest);
    } else for(let L=0;L<Z.length;L++){
      const base=L===0?a.floor0(u,v):Z[L];
      if(base!=null&&base<=zmax&&base>z&&(!L||a.inF(L,u,v))){z=base;lv=L;}
    }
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
        baskets.push({x,y,z:F.roomGround(room),limit:radius*radius});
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
  function wideTop(u, v, z, du, dv) { if (entersBasket(u,v)||destId()==='metro'&&PP.COVE?.railCap?.(u,v,z)) return false; const L = Math.hypot(du, dv) || 1, a = du / L, b = dv / L; for (const [x, y] of [[0.3, 0], [-0.1, 0], [0.1, 0.3], [0.1, -0.3]]) { const g = surf(u + a * x - b * y, v + b * x + a * y, z + 0.4); if (!isFinite(g.z) || Math.abs(g.z - z) > 0.35) return false; } return true; }
  let bodyNow = BODYH; // 第一人称蹲着的时候身子矮（只在第一人称每一帧里临时改，算地图的时候还是站着的高度）
  function blocked(u, v, z, height = bodyNow, previous) {
    const V = voxels();
    if (V) {
      if(typeof PP!=='undefined'&&PP.MOORING?.contact?.(V.dest,u,v,z,height,previous))return true;
      if(V.dest==='metro'&&PP.COVE?.railCrowd?.(u,v,z,height,previous))return true;
      if(!routeVox&&V.dest==='metro'&&PP.HARBOR3D?.hit(u,v,z,height))return true;
      if(!V.dest&&F.LIFT?.hits(u,v,z,height)){
        const r=fp?.lift;
        if(!r||Math.abs(z-r.z)>.72||Math.abs(u-fp.q.u)+Math.abs(v-fp.q.v)>.01)return true;
      }
      if(V.dest && PP.DEST.B[V.dest].country && z<2.5 && PP.COUNTRY3D.solid(V.dest,u,v,.2))return true;
      const st = stepAt(u,v,z);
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
      // 传送扉是活动件，没有烘焙在地面体素里。寻路绕开门扇所在的门洞，
      // 玩家仍可走近开门，主动跨过门槛。港湾背坡同样可从门外绕行。
      if(Math.abs(u-D.GATE.u)<1.81&&v>D.GATE.v&&v<D.GATE.v+.56)return;
      const floor = D.walkZ(id, u, v), w = waterAt(u, v), sf = surf(u, v, floor + STEP);
      // 与实际站立用同一个涉水深度。潮间带还要求整个脚掌有支撑，不抄近路横穿深水。
      if (!isFinite(sf.z) || sf.z < floor - 0.5 || sf.z > floor + STEP || !canWade(u,v,sf.z,w)) return;
      h[lv][j * GN + i] = sf.z; g[lv][j * GN + i] = blocked(u, v, sf.z, BODYH) ? 2 : 1;
      return;
    }
    { const u = gu(i), v = gu(j);
      // 梯段单独规划。谷底西侧可以从梯下穿过，东侧只通往古道，按脚下的真实高度取地面。
      const base=lv===0?a.floor0(u,v):Z[lv];
      if(base==null||lv!==0&&a.ramps.some(r=>r.spiral?(u-r.cu)**2+(v-r.cv)**2<(r.r1+.3)**2:
        u>r.u0-.3&&u<r.u1+.3&&v>r.v0-.3&&v<r.v1+.3))return;
      const sf=surf(u,v,base+STEP);
      if(!Number.isFinite(sf.z)||Math.abs(sf.z-base)>STEP)return;
      // 椅脚、门边矮台和谷岸石笋顶端可能刚好高出整整一级。可以手动跳上去，
      // 但不能把这种孤格当成房间入口，或顺着相邻两件家具一路爬上去再跌落。
      if(sf.z-base>.8&&(lv===0||F.roomAt(u,v,lv)))return;
      // 1 能站 2 有东西挡着：按中心点算（拉直路线时会沿线逐点查真实碰撞，不会擦着角走）
      h[lv][j * GN + i] = sf.z; g[lv][j * GN + i] = blocked(u, v, sf.z, BODYH) ? 2 : 1;
    }
  }
  const navFree = (lv,u,v,n=nav())=>{
    const i=gi(u),j=gi(v);
    return i>=0&&j>=0&&i<GN&&j<GN&&n.g[lv]?.[j*GN+i]===1&&
      (lv!==0||F.AREA.floor0(u,v)!=null);
  };
  // 门牌画在房间中央，落脚点要在桌椅之间。只取本屋的地板，优先给两侧的肩膀留出转身余量。
  // 结果属于这次家具摆设生成的导航网格。改摆家具后重算，室外、楼梯和手动攀上家具不受影响。
  function roomFloor(lv,u,v,room,a=nav()){
    const g=a.g[lv],h=a.h[lv];
    if(!g||a.V?.dest||!room)return;
    const cache=(a.roomFloor||=new Map()),k=lv+'/'+room+'/'+u+'/'+v;
    if(cache.has(k))return cache.get(k);
    const x=gi(u),y=gi(v);
    const ground=i=>g[i]===1&&Math.abs(h[i]-Z[lv])<=.5;
    let best=null,bd=Infinity;
    for(let r=0;r<=10&&Math.max(0,r-.5)*GS<=bd;r++){
      for(let j=y-r;j<=y+r;j++)for(let i=x-r;i<=x+r;i++){
        if(Math.max(Math.abs(i-x),Math.abs(j-y))!==r)continue;
        const n=j*GN+i;
        if(!ground(n))continue;
        const pu=gu(i),pv=gu(j);
        const d=Math.hypot(u-pu,v-pv);
        if(d>=bd||F.roomAt(pu,pv,lv)?.id!==room)continue;
        const gaps=(!ground(n-1))+(!ground(n+1))+(!ground(n-GN))+(!ground(n+GN));
        const score=d+gaps*.586+Math.abs(h[n]-Z[lv])*.19;
        if(score>=bd)continue;
        if(!r&&!gaps&&navLos(lv,[u,v],[pu,pv],g)){best=[u,v];bd=0;break;}
        best=[pu,pv];bd=score;
      }
    }
    cache.set(k,best);
    return best;
  }
  function navNear(lv,u,v,arrival=false,map=nav()) {
    if(navFree(lv,u,v,map)){
      if(!arrival||destId()||lv===0||!F.roomAt(u,v,lv))return [u,v];
      // 半格中心在地上，点击处却可能是旋转窗座的一角。先验真实脚底，再挑同屋的地板。
      const foot=surf(u,v,Z[lv]+STEP).z;
      if(Math.abs(foot-Z[lv])<=.75&&!blocked(u,v,foot,BODYH))return [u,v];
    }
    if(arrival&&!destId()){
      const p=roomFloor(lv,u,v,F.roomAt(u,v,lv)?.id,map);
      if(p)return p;
    }
    let best=null,bd=Infinity;
    const i=gi(u),j=gi(v);
    for(let r=0;r<30&&!best;r++)for(let y=j-r;y<=j+r;y++)for(let x=i-r;x<=i+r;x++){
      if(Math.max(Math.abs(x-i),Math.abs(y-j))!==r)continue;
      const p=gu(x),q=gu(y),d=lv===0?(u-p)**2+(v-q)**2:(x-i)**2+(y-j)**2;
      if(d<bd&&navFree(lv,p,q,map)){bd=d;best=[p,q];}
    }
    return best;
  }
  const navH = (lv, u, v) => nav().h[lv][gi(v) * GN + gi(u)];
  // 两点之间能不能直着走过去：沿线每 0.2 用真实的碰撞查一遍（不只看格子，免得擦着家具的角走）
  // 体素每格 0.25，真实脚步沿路每段最多 0.1875。寻路的细采样若只比相邻两点
  // 会高估陡坡可走性，斜切临海台基时甚至能横着踩上陡墙。复用短窗口核对整个脚步。
  const tread=new Float64Array(12);
  const navLos = (lv, p, q, grid=nav().g[lv],fromMill=false,streets=null) => {
    // 浅水边角可能仅有几厘米宽。水域的步行路段和不同帧率下的实际逐步落脚保持一致。
    const id=destId(),field=lv===1&&id&&PP.DEST.B[id];
    // 田间窄门、蜂箱和磨坊石脚的边缘，半格斜穿时常只占一个身体采样点。
    const gap=field?.country||!id ? .04 : field&&field.wl!=null ? .05 : .2;
    const du=q[0]-p[0],dv=q[1]-p[1],n=Math.max(1,Math.ceil(Math.hypot(du,dv)/gap));
    // 刚上岸时脚可能踩在两个格点之间。只在贴水的最后半步跳过格心预筛，仍逐段查真实地形。
    const edge=lv===1&&du*du+dv*dv<.48&&destId()&&waterAt(p[0],p[1]);
    // 磨坊停步点同样在半格之间，离台的短步每 0.04 格查真实碰撞。
    for(let k=1;!edge&&!fromMill&&k<n;k++){
      const i=gi(p[0]+du*k/n),j=gi(p[1]+dv*k/n);
      if(i<0||j<0||i>=GN||j>=GN||grid[j*GN+i]!==1)return false;
      if(streets&&(streets.mark[j*GN+i]&streets.avoid))return false;
    }
    const port=id==='metro'&&lv===1,span=port?Math.max(1,Math.min(tread.length,Math.ceil(.75*VX*n/Math.max(.02,Math.hypot(du,dv))))):0;
    let z=null;
    for(let k=0;k<=n;k++){
      const u=p[0]+du*k/n,v=p[1]+dv*k/n;
      if((field?.country||!id)&&!fromMill&&k&&k<n&&k%5){
        // 开阔处不用每 0.04 格都做全身碰撞。保留通常的 0.2 格取样，靠墙、树和桌脚才查中间点。
        const j=gi(u)+gi(v)*GN;
        if(grid[j]===1&&grid[j-1]===1&&grid[j+1]===1&&grid[j-GN]===1&&grid[j+GN]===1&&
           grid[j-GN-1]===1&&grid[j-GN+1]===1&&grid[j+GN-1]===1&&grid[j+GN+1]===1)continue;
      }
      const low=!id&&lv===0,ground=low?F.AREA.floor0(u,v):null;
      if(low&&ground==null)return false;
      const st=low?STEP:stepAt(u,v),base=z??ground??(id?PP.DEST.walkZ(id,u,v):Z[lv]),g=surf(u,v,base+st);
      if(low&&(Math.abs(g.z-ground)>STEP||g.z-ground>.8))return false;
      if(!id&&!low&&g.z-Z[lv]>.8&&F.roomAt(u,v,lv))return false;
      if (id && k > 0 && !canWade(u,v,g.z,waterAt(u,v))) return false;
      if (!isFinite(g.z) || (z != null && (z - g.z > STEP + 0.01 || g.z - z > st + 0.01))) return false;
      if(port){
        const h=g.z-PP.COVE.walkZ(u,v);
        if(h>STEP+.061||h<-.59)return false;
        for(let x=1;x<=span&&x<=k;x++)if(Math.abs(tread[(k-x)%span]-g.z)>STEP+.01)return false;
        tread[k%span]=g.z;
      }
      // 与实际迈步一致：原高度和落脚高度都得容得下身体，不能先抬高再假定能穿过台沿。
      if (z != null && Math.abs(z - g.z) > 0.001 && blocked(u, v, z, BODYH)) return false;
      if (blocked(u, v, g.z, BODYH)) return false; z = g.z;
    }
    // 只在通过了常规预筛的家园平层上查漏。沿斜线擦过餐桌脚、廊柱格角时，
    // 实际接触可能不到 .005 格，等距采样会放行，随后低帧率和高帧率各自卡在不同位置。
    // 谷底是连续变高的自然地形，梯段单独转向，不套一块平面检查。
    if(!id&&lv>0&&du*dv!==0){
      const world=voxels(),base=Z[lv];
      if(world&&!clearColumns(world,[p[0],p[1],base],[q[0],q[1],base],BODYC,STEP,BODYH))return false;
    }
    return true;
  };
  // 导航在同一线程中同步寻路。每个格子在堆中只保留一个位置，修改已有代价只需向上调整。
  // 寻路时给树根、头肩和眼位留宽。只有实际碰撞封路，枝叶下的狭径仍可以走。
  // 避让仅影响自动长距离行走，不给手动靠近、捡枝和门前的最后几步增设障碍。
  function groveMargins(map,id,si,ti){
    if(id==='metro')return PP.COVE?.streetMargins?.(map,si,ti,GN,gi,gu)||null;
    if(Math.hypot(si%GN-ti%GN,Math.floor(si/GN)-Math.floor(ti/GN))<5)return null;
    const woods=PP.DEST.trees?.(id),trees=woods?.length?woods:null;
    const staff=PP.TOWNLIFE,post=staff?.district?.(id);
    // 每对预留一位作内圈，另一位作柔和过渡。门侧只占在岗工人之后的空位。
    const gate=PP.DEST.GATE,edge=gate?1<<(2+2*(post?.ids.length||0)):0;
    if(!trees?.length&&!post&&!gate)return null;
    let mark=map.grove;
    if(!mark||map.rootSet!==trees||map.grovePost!==post){
      mark=map.grove=edge>255?new Uint16Array(GN*GN):new Uint8Array(GN*GN);
      map.rootSet=trees;map.grovePost=post;
      // 门柱两侧的上层垫石可踩，斜着抄近路时却会从石帽边跌下。
      // 包住两侧石帽及半步转角的余量，留下门洞和中央直通的踏步。任一端就在石旁时可直接进出。
      if(gate){
        // gateCrown3d.footing 的上石帽最外侧 2.947，加脚底半径。再多划一列会让人先后退才折返。
        const wing=2.947+.2;
        for(let j=gi(gate.v-1.15);j<=gi(gate.v+1);j++)
          for(let i=gi(gate.u-wing);i<=gi(gate.u+wing);i++)
            if(Math.abs(gu(i)-gate.u)>1.24)mark[j*GN+i]|=edge;
      }
      for(const [x,y,kind] of trees||[]){
        const r=kind==='pine'?1.85:kind==='palm'?1.08:1.391;
        for(let j=Math.max(0,gi(y-r));j<=Math.min(GN-1,gi(y+r));j++)
          for(let i=Math.max(0,gi(x-r));i<=Math.min(GN-1,gi(x+r));i++){
            const d=(gu(i)-x)**2+(gu(j)-y)**2;
            if(d<r*r)mark[j*GN+i]|=d<.967?3:2;
          }
      }
      // 树、每名驻场工人各自占两位。仅缓存工位，不把居民的摇摆、换班或临时让路焊成障碍。
      for(let k=0;post&&k<post.ids.length;k++){
        const point=post.work[post.ids[k]],[x,y]=post.uv(point.x,point.y),r=2.252;
        for(let j=Math.max(0,gi(y-r));j<=Math.min(GN-1,gi(y+r));j++)
          for(let i=Math.max(0,gi(x-r));i<=Math.min(GN-1,gi(x+r));i++){
            const d=(gu(i)-x)**2+(gu(j)-y)**2;
            if(d<r*r)mark[j*GN+i]|=(d<1.941**2?3:2)<<(2*k+2);
          }
      }
    }
    const active=post?staff.onDuty?.(post)||0:0;
    const avoid=(3|active|edge)&~(mark[si]|mark[ti]);
    return avoid?{mark,avoid,soft:true}:null;
  }
  // 临时数组不持有任何场景，实际的通行记录只属于当前碰撞网格。
  // 沿海散步尽量从门前或花廊走。卧室和浴室只有进出本屋或它的附室时才入内。
  // 不封门，不改变手动步行。每层只在第一次寻路时建立分区表。
  function landingStreets(map,lv,si,ti){
    const id=destId();
    if(id)return lv===1?groveMargins(map,id,si,ti):null;
    if(lv!==1&&lv!==3)return null;
    const cache=map.indoors||=[];
    if(!cache[lv]){
      const mark=new Uint8Array(GN*GN);
      const rooms=lv===1?[F.RM.kitchen,F.RM.dining]:[F.RM.bedroom,F.RM.bath,F.RM.attic];
      for(let b=0;b<rooms.length;b++){
        const [x,y,r]=rooms[b].c;
        for(let j=gi(y-r);j<=gi(y+r);j++)for(let i=gi(x-r);i<=gi(x+r);i++){
          if((gu(i)-x)**2+(gu(j)-y)**2<=r*r)mark[j*GN+i]|=1<<b;
        }
      }
      cache[lv]={mark,rooms};
    }
    const {mark,rooms}=cache[lv];
    let avoid=(1<<rooms.length)-1;
    for(const i of [si,ti]){
      const r=F.roomAt(gu(i%GN),gu((i/GN)|0),lv);
      if(r?.parent){
        const idx=rooms.indexOf(F.RM[r.parent]);
        if(idx>=0)avoid&=~(1<<idx);
      }
      avoid&=~mark[i];
    }
    return avoid?{mark,avoid}:null;
  }
  let navScratch;
  function searchGrid(map,lv,si,ti,streets){
    const cells=GN*GN,g=map.g[lv],H=map.h[lv],tx=ti%GN,ty=(ti/GN)|0;
    const avoid=streets?.avoid,mark=streets?.mark;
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
      if(!edges[e])edges[e]=navLos(lv,point(c),point(n),g)?1:2;
      return edges[e]===1;
    };
    // 先用已知格子拟路，再逐段验真身碰撞。沿路的台沿可能只挡住一个方向。
    // 遇到细柱、门槛或岸线，记下所有不可走的边再试。城堡内多条等长廊道只在门柱前交汇，
    // 切勿过早逐边试走整层。每个候选路径仍全程验脚，遇到大量碎障碍再改为逐边验证。
    const strictAfter=map.V?.dest?4:12;
    for(let attempt=0;attempt<=strictAfter;attempt++){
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
          // 港镇坡道绕行几步也比走峭壁省力。只增加权重，启发代价仍是实际距离下界。
          const dz=H[n]-H[c];
          const inside=avoid&&(mark[n]&avoid);
          // 工位内圈要绕开肩、衣帽和伸前的视点。只有另一侧也封死时才留给居民侧身让路。
          const crossing=!inside?0:streets.soft?(inside&0x54?7.372:inside&1?1.973:.461):
            (mark[c]&inside)?1.324:(lv===3?64:12.76);
          const nc=cost[c]+(dx&&dy?1.414:1)+crossing+(map.V?.dest==='metro'?dz*dz*.88:0);
          if(nc>=cost[n]||Math.abs(H[n]-H[c])>STEP)continue;
          const e=c*9+4+dy*3+dx;
          if(edges[e]===2||attempt===strictAfter&&!pass(e,c,n))continue;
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
  function routeCorner(pts,i){
    // 旋梯沿弧线布点，两格之间沿用连续步速。平层转弯则先到达已检查的角点，
    // 尤其低速走出浴室或餐厅的最后半步，不能提前斜切到门柱上。
    const a=pts[i],b=pts[i+1];
    return (destId()||b&&!a.ramp&&!b.ramp&&a.lv>0) ? .001 : .08;
  }
  function navPath(lv,s,t,map=nav()){
    const prior=routeVox;
    routeVox=map.V;
    try{
      const orig=s;
      let lead=null;
      if(lv===1&&destId()==='farm'){
        // 推磨工位贴着台沿。按路径第一段先离开台面，避免导航一开始斜切进磨盘。
        const out=PP.COUNTRY3D.millExit(s,t);
        if(out&&navFree(lv,...out)&&navLos(lv,s,out,map.g[lv],true))lead=out;
      }else if(lv===1&&destId()&&map.bank&&waterAt(...s)){
        const floor=shoreAt(s[0],s[1],waterAt(...s));
        if(floor)lead=shoreStart(map,...s,floor.z);
      }
      s=lead||navNear(lv,...s,false,map);t=navNear(lv,...t,true,map);
      if(!s||!t)return null;
      const first=lead&&Math.hypot(lead[0]-orig[0],lead[1]-orig[1])>1e-5?[lead]:[];
      const si=gi(s[0])+gi(s[1])*GN,ti=gi(t[0])+gi(t[1])*GN;
      const streets=landingStreets(map,lv,si,ti);
      if(navLos(lv,s,t,map.g[lv],false,streets))return [...first,t];
      const path=searchGrid(map,lv,si,ti,streets);
      if(!path)return null;
      const {raw,reached}=path;
      // 已选中室外小路时，拉直折线也不能重新穿堂。若本来就需要过屋，正常走门。
      if(streets&&!streets.soft)for(const [x,y] of raw)streets.avoid&=~streets.mark[gi(y)*GN+gi(x)];
      // 起终点可能不在半格中心。最后几厘米也要确认能走，不能用精确坐标覆盖安全点。
      const here=[gu(si%GN),gu((si/GN)|0)];
      if(here[0]!==s[0]||here[1]!==s[1])raw.unshift(here);
      if(reached&&(!raw.length||raw.at(-1)[0]!==t[0]||raw.at(-1)[1]!==t[1]))raw.push(t);
      const out=first;
      let cur=s,k=0;
      while(k<raw.length){
        let q=raw.length-1;
        while(q>=k&&!navLos(lv,cur,raw[q],map.g[lv],false,q===k?null:streets))q--;
        if(q<k)break;
        out.push(cur=raw[q]);k=q+1;
      }
      return out.length?out:null;
    }finally{routeVox=prior;}
  }
  // 梯段在平面投影上会重合。用脚高选出玩家正站着的那一层，改道不重走整段。
  function stairPosition(a,from){
    if(!Number.isFinite(from.z))return;
    let best;
    for(const r of a.ramps){
      if(!r.spiral)continue;
      const x=from.u-r.cu,y=from.v-r.cv,radius=Math.hypot(x,y);
      if(radius<r.r0+.14||radius>r.r1-.14)continue;
      const start=rampT(r,from.u,from.v,from.z);
      const delta=Math.atan2(y,x)-r.ang0-start*(r.ang1-r.ang0);
      const error=Math.abs(from.z-Z[r.a]-(Z[r.b]-Z[r.a])*start);
      // 端部角差可横跨整块平台，越过侧栏则不能直接进入梯段。
      if(Math.abs(Math.atan2(Math.sin(delta),Math.cos(delta)))>2*r.pad+.015||
        error>1.76||best&&error>=best.error)continue;
      best={r,start,error};
    }
    return best;
  }
  function fpPlan(from,u,v,lv,field){
    // 岩台和下方的萤石泉在地图上重叠。先依脚高认出所在的岩台，
    // 沿岩脊退到缺栏的实际台阶，才能把余下路程交给平层寻路。
    if(!destId()&&from.lv===0&&from.z>Z[0]-1.05){
      const lip=PP.RAVINE?.outcrop?.(from.u,from.v,from.z);
      if(lip&&lip.d>-.139){
        const f=lip.frame,r=F.RAMPS[0],a=f.gate?r.ang0+(r.ang1-r.ang0)*f.gate/r.steps:0;
        const e={u:r.cu+r.mid*Math.cos(a),v:r.cv+r.mid*Math.sin(a),z:f.z,lv:0};
        const tail=floorPlan(area(),e,u,v,lv,field,false);
        if(!tail?.length)return null;
        const head=[],add=(d,y)=>head.push({u:r.cu+f.dir*(r.r0-d),v:r.cv+y,lv:0,ramp:r});
        if(lip.d>1.75)add(1.538,.031);
        add(.39,f.gate?.063:0);
        head.push({...e,ramp:r});
        return head.concat(tail);
      }
    }
    return floorPlan(area(),from,u,v,lv,field,false);
  }
  // 伙伴可以走东侧古道和林间平地，不能从斜坡抄近路。单独裁去谷底路段，
  // 不改玩家的通行格，也不沿用坡道的连边或家具移动前的缓存。
  function companionTerrace(map){
    if(map.terrace)return map.terrace;
    const g=map.g.slice(),low=g[0]=g[0].slice(),h=map.h[0];
    for(let i=0;i<low.length;i++)if(low[i]===1&&
      (Math.abs(h[i]-Z[0])>.75||!F.AREA.petFloor(0,gu(i%GN),gu((i/GN)|0),true)))low[i]=0;
    return map.terrace={V:map.V,g,h:map.h};
  }
  // 伙伴和玩家沿同一套平台和弧线换层。未进入家园时，伙伴走独立的轻量家具路网。
  function floorPlan(a,from,u,v,lv,field,companion){
    if(companion&&lv===0&&!a.petFloor(lv,u,v,!!field))return null;
    const pts=[];
    let cur=[from.u,from.v],cl=from.lv;
    const walk=(end,map=field)=>{
      if(companion&&map&&cl===0)map=companionTerrace(map);
      const path=companion&&!map?pathIn(a,cl,cur,end):navPath(cl,cur,end,map);
      if(!path?.length)return false;
      for(const [u,v] of path)pts.push({u,v,lv:cl});
      cur=path.at(-1);
      return true;
    };
    const home=companion||!destId(),here=home&&stairPosition(a,from);
    const landing=home&&lv>0&&a.ramps.find(r=>r.spiral&&(r.a===lv||r.b===lv)&&
      Math.hypot(u-r.cu,v-r.cv)<r.r1+.3);
    if(!here&&!landing&&cl===lv)return walk([u,v],field)?pts:null;
    // 先确定半途的脚步要走向哪个平台，再规划其余楼层。上下两段共用同一块
    // 平台时径直接续，不往门外的回廊走六格再折返。
    const legs=[];
    let next=cl,inside;
    if(here){
      next=lv>=here.r.b?here.r.b:here.r.a;
      legs.push([here.r,next,here.start]);
    }
    if(next!==lv)legs.push(...route(a,next,lv));
    function door(point){
      return walk(point)&&Math.hypot(cur[0]-point[0],cur[1]-point[1])<.12;
    }
    function exit(){
      if(!inside)return;
      cur=inside;
      pts.push({u:cur[0],v:cur[1],lv:cl});
      inside=null;
    }
    for(const [r,to,start] of legs){
      const up=r.b===to,[lo,hi]=rampEnds(r),entry=up?lo:hi,egress=up?hi:lo;
      const base=up?r.landA:r.landB;
      if(inside&&(!base||Math.hypot(base[0]-cur[0],base[1]-cur[1])>.05))exit();
      if(start==null&&!inside&&!door(entry))return null;
      for(const q of rampArc(r,up,start)){
        if(inside&&Math.hypot(cur[0]-q.u,cur[1]-q.v)<.001)continue;
        pts.push({...q,lv:to,ramp:r});
        cur=[q.u,q.v];
      }
      cl=to;
      // 低层落脚台也有横栏。走完台阶后先从开口出平台，再去林间空地。
      // 轻量伙伴路网没有扶手的高度数据，直接斜去雾林会穿过横杆。
      if(r.spiral)inside=egress;
      else{cur=egress;pts.push({u:cur[0],v:cur[1],lv:cl,ramp:r});}
    }
    if(cl!==lv)return null;
    if(landing){
      const high=lv===landing.b,entry=high?landing.doorB:landing.doorA;
      const [x,y]=high?landing.landB:landing.landA;
      if(!inside&&!door(entry))return null;
      // 点在高处井心、内扶手或跨层楼梯时，落在该层平台中心线。
      if(!inside)pts.push({u:x,v:y,z:Z[lv],lv,ramp:landing});
      return pts;
    }
    if(cl===0&&inside&&Math.hypot(cur[0]-u,cur[1]-v)<.09)return pts;
    exit();
    return walk([u,v],field)?pts:null;
  }
  // 脚底一小圈（站得住）、身体一圈（撞不撞）
  const FOOT = (() => { const o = [[0, 0]]; for (let a = 0; a < 12; a++) o.push([Math.cos(a / 12 * 6.283) * 0.15, Math.sin(a / 12 * 6.283) * 0.15]); return o; })(); /* 和身子那一圈同方向、往里收一点：墙上的薄护墙板先碰到身子，脚就踩不上去（以前会顺着墙「爬台阶」爬上楼板） */ // 脚底 = 整个身体底面：身子有一部分在箱子上方，就算站在箱子上（不会落到箱子旁边、被箱子夹住）
  // 检测半径比身子小一点：方块会把表面往外“撑”出最多一格（0.25），扣掉一半，贴墙走时不会比看上去更早撞到
  const BODYC = (() => { const R = 0.2, o = []; for (let a = 0; a < 12; a++) o.push([Math.cos(a / 12 * 6.283) * R, Math.sin(a / 12 * 6.283) * R]); o.push([0, 0]); return o; })();
  // 起跳和松开蹲键时扫过整个头肩。仅检查额头正上方会在斜跳时把肩膀送进屋檐。
  function headroom(u, v, z, low=BODYH, high=PH+1) {
    const V=voxels(); if(!V)return 99;
    const k0=Math.max(0,Math.floor((z+low-V.z0)/VZ));
    let k1=Math.min(V.nz-1,Math.floor((z+high-V.z0)/VZ)),best=99;
    for(const [du,dv] of BODYC){
      const i=Math.floor((u+du-V.u0)/VX),j=Math.floor((v+dv-V.v0)/VX);
      if(i<0||j<0||i>=V.nx||j>=V.ny)continue;
      for(let k=k0;k<=k1;k++)if(V.g[(k*V.ny+j)*V.nx+i]===1){
        best=V.z0+k*VZ-z;
        if(k===k0)return best;
        k1=k-1;break;
      }
    }
    return best;
  }
  // 能迈上去多高：平地 1 格（一级台阶），楼梯上 1.75（浮岛里的楼梯一级比较高）
  // 梯下另有通往泉边的西侧崖道。经过正下方时沿普通步高行走。
  const stepAt = (u,v,z) => !destId() && area().ramps.some(r=>{
    if(r.spiral) {
      if(z<Z[r.a]-STEP||z>Z[r.b]+STEP)return false;
      const rr=(u-r.cu)**2+(v-r.cv)**2;
      return rr>=(r.r0-.35)**2 && rr<=(r.r1+.35)**2;
    }
    return u>r.u0-.4 && u<r.u1+.4 && v>r.v0-.4 && v<r.v1+.4;
  }) ? 1.75 : STEP;
  // 城堡的楼层切面不适用于门外世界。高地、海面与栈桥属于同一张路径图。
  const lvAt = (z,destination=destId()) => {
    if(destination)return 1;
    let lv=0;
    for(let L=0;L<Z.length;L++)if(Z[L]<=z+STEP)lv=L;
    return lv;
  };
  // ---- 开始 / 结束 ----
  // 岛顶的土层及甲板最低到 -0.4。水盆以外，再往下是山体侧壁和悬岩，
  // 体素虽有顶面，玩家不能从这里登岛。按实际脚下高度判断，保留伸出岛外的吊桥和栈道。
  function cliffFace(u,v,z){
    const C=PP.CITY;
    return C && !destId() && z<C.GT-2*VZ && !C.inBasin(u,v,-.2);
  }
  // 谷底、旧水域和楼梯在地图上会重叠。加载或记录时不能把下方崖壁上的
  // 一小块凸石误当成站位，也不能因为踏步高于谷底就把人送回崖顶。
  function lowFooting(u,v,z){
    if(z>=Z[1]-STEP||destId())return true;
    if(z>Z[0]-STEP&&Math.hypot(u-24,v-24)<6.15&&PP.RAVINE?.outcrop?.(u,v,z,.35))return true;
    const base=F.AREA.floor0(u,v);
    if(base!=null&&Math.abs(z-base)<=STEP)return true;
    if(z<Z[0]-STEP)return false;
    const s=stairPosition(F.AREA,{u,v,z});
    if(!s||s.r.a!==0)return false;
    const r=s.r,d=Math.hypot(u-r.cu,v-r.cv);
    return d>=r.r0+.14&&d<=r.r1-.14;
  }
  // 旧存档、换家具和城堡扩建后，平面寻路点可能落在新栏杆或门框里。
  function clearStandingSpot(q) {
    const base=Number.isFinite(q.z)?q.z:(q.lv===0?F.AREA.floor0(q.u,q.v):Z[q.lv]);
    if(base==null)return null;
    for(let ring=0;ring<=20;ring++){
      const count=Math.max(1,ring*6);
      for(let j=0;j<count;j++){
        const angle=j*Math.PI*2/count;
        const u=q.u+ring*.25*Math.cos(angle),v=q.v+ring*.25*Math.sin(angle);
        const floor=surf(u,v,base+STEP);
        if(!Number.isFinite(floor.z)||Math.abs(floor.z-base)>STEP||cliffFace(u,v,floor.z)||blocked(u,v,floor.z,BODYH))continue;
        if(ring && !(destId()?PP.DEST.inside(u,v,.4,destId()):area().inF(q.lv,u,v)))continue;
        if(!lowFooting(u,v,floor.z)||!canWade(u,v,floor.z,waterAt(u,v)))continue;
        return {u,v,lv:floor.lv,z:floor.z};
      }
    }
    return null;
  }
  // 谷底的路没有伙伴地板格。脱困只在脚边同一段坡道找宽地，避免隔崖跳回东侧高台。
  function ravineReturn(q,move=false){
    if(q.lv!==0||!Number.isFinite(q.z)||q.z>Z[0]+STEP)return null;
    const i=gi(q.u),j=gi(q.v);
    let best=null,cost=Infinity;
    for(let r=0;r<=10&&r*GS<=cost+.6;r++)for(let y=j-r;y<=j+r;y++)for(let x=i-r;x<=i+r;x++){
      if(Math.max(Math.abs(x-i),Math.abs(y-j))!==r)continue;
      const u=gu(x),v=gu(y),d=Math.hypot(u-q.u,v-q.v),z=F.AREA.floor0(u,v);
      if(z==null||move&&d<.85||Math.abs(z-q.z)>STEP+d*.74||d>=cost)continue;
      if(navC&&navC.V===vox&&navC.g[0][y*GN+x]!==1)continue;
      const at=readStanding({u,v,z,lv:0},null);
      if(!at)continue;
      let penalty=0;
      for(const [du,dv] of [[.45,0],[-.45,0],[0,.45],[0,-.45]]){
        const a=u+du,b=v+dv,h=F.AREA.floor0(a,b);
        if(h==null||Math.abs(h-z)>STEP||blocked(a,b,h,BODYH))penalty+=.85;
      }
      const score=d+penalty+.24*Math.abs(at.z-q.z);
      if(score<cost){cost=score;best=at;}
    }
    return best;
  }
  // 没有可靠的历史站位时，优先回到原方位的地面。最后才退回码头或所在目的地入口。
  function dryReturn(q){
    const id=destId();
    if(id){
      const sp=PP.DEST.spawn(id);
      return clearStandingSpot({u:sp.u,v:sp.v,lv:1,z:PP.DEST.walkZ(id,sp.u,sp.v)});
    }
    const low=ravineReturn(q);
    if(low)return low;
    const [u,v]=nearFree(area(),q.u,q.v,1);
    return clearStandingSpot({u,v,lv:1})||clearStandingSpot(start());
  }
  // 地点属于同一趟旅程。镜头、桌面外观和同伴接棒都不改变这组坐标。
  // 读回时总是拿当下楼板、地形、家具和水深验一遍，不能把异地坐标套到城堡。
  const validPoint=(p,id)=>p&&[p.u,p.v,p.z].every(n=>Number.isFinite(n)&&Math.abs(n)<512)
    &&Number.isInteger(p.lv)&&p.lv>=0&&p.lv<Z.length&&(!id||p.lv===1&&PP.DEST.inside(p.u,p.v,.06,id));
  const pointOf=q=>({u:q.u,v:q.v,z:q.z,lv:q.lv});
  function savedPoint(id=destId()){
    const s=S(),m=s.worldPoint;
    if(m?.rev===1 && m.dest===id)return m;
    return !id&&s.fpLast||null;
  }
  // 站立和潜游不能共用一个净空判据。尤其在水下门洞中，站立身高远大于游泳身高。
  function wetClear(q){
    const {u,v,z}=q,w=waterAt(u,v);
    if(!w||z>=w.z-.25||w.city&&z<F.LAKE.bot-.15||bodyHits(u,v,z,SWH))return null;
    const c=w.city,pond=!c?.POND||c.inPond(u,v,-.4);
    if(!pond&&z>c.CEIL-.15-SWH+.001)return null;
    const bed=surf(u,v,z+.08);
    if(!Number.isFinite(bed.z)||bed.z>z+.081)return null;
    return {under:z+SWE<w.z,atPond:!!(c&&pond&&z+SWE>w.z-1.9)};
  }
  function readStanding(p,id,height=BODYH){
    if(!validPoint(p,id)||cliffFace(p.u,p.v,p.z))return null;
    const {u,v,z}=p,g=surf(u,v,z+.45);
    if(!Number.isFinite(g.z)||Math.abs(z-g.z)>STEP||cliffFace(u,v,g.z)||!lowFooting(u,v,g.z)||
      blocked(u,v,g.z,height)||!canWade(u,v,g.z,waterAt(u,v)))return null;
    return {u,v,z:g.z,lv:g.lv};
  }
  function locatePlayer(p){
    const id=destId(),m=savedPoint(id),valid=validPoint(m,id);
    const sp=id?PP.DEST.spawn(id):null,home=start();
    const entry=sp?{u:sp.u,v:sp.v,z:PP.DEST.walkZ(id,sp.u,sp.v),lv:1}:
      {u:home.u,v:home.v,z:Z[home.lv],lv:home.lv};
    const old=valid&&!m.swim&&readStanding(m,id,m.crouch?CROUCH:BODYH);
    const water=valid&&m.swim&&wetClear(m);
    const retreat=readStanding(m?.safe,id);
    let q=old||(water?pointOf(m):null);
    // 没有续玩点时才采用俯瞰中主角自己的岛上位置。
    if(!q&&!id&&!m&&!S().journeyOpen){
      const here=p.isleSpot||p.ip;
      if(here){
        const lv=here.lv??p.isleLv??1,was={...here,lv,z:here.z??Z[lv]};
        if(validPoint(was,null))q=readStanding(was,null)||clearStandingSpot(was);
      }
    }
    // 外岛的陡壁可能围出另一片没有出口的小台地。异常位置只回到核实过的安全点或本岛入口。
    // 正常存档仍保留原地、蹲伏和游泳，主岛的房间改建继续在附近找宽地。
    if(!q&&!id&&valid&&!m.swim&&!cliffFace(m.u,m.v,m.z))q=clearStandingSpot(m);
    // 老档可能挂在浮岛外壁。先找这段崖顶可走的地面，保留原方位。
    if(!q&&!id&&valid&&!m.swim&&!retreat)q=dryReturn(m);
    if(!q)q=retreat||readStanding(entry,id)||clearStandingSpot(entry)||dryReturn(entry);
    if(!q)return null;
    const same=valid&&Math.hypot(m.u-q.u,m.v-q.v)<4;
    const facing=sp?sp.yaw:Math.atan2(CEN[1]-q.v,CEN[0]-q.u);
    const yaw=same&&Number.isFinite(m.yaw)?m.yaw:facing;
    const pitch=same&&Number.isFinite(m.pitch)?U.clamp(m.pitch,-1.3,1.3):-.12;
    const crouch=!!(old&&m.crouch&&blocked(q.u,q.v,q.z,BODYH));
    const safe=retreat||(!water&&!crouch?q:clearStandingSpot(entry)||dryReturn(entry));
    return {q,yaw,pitch,crouch,crouchT:crouch,swim:!!water,atPond:!!water?.atPond,
      pondHint:!!water?.atPond,under:!!water?.under,safe:safe&&pointOf(safe)};
  }
  // 地图行走与空中航行只在真实泊位交接。巡航时保持原来的角色位置，
  // 空中坐标由艇保存，不能写成卧室、宠物自动行走或家居编辑的落脚点。
  const journeyHooks={
    fov:fpFov,dist:fpDist,coast:()=>fpCam(),
    approach(st,goal){walkAddress({...st.berth,tide:true,board:true,goal,name:'潮汐线车站'});},
    fp:()=>fp,id:destId,scale:()=>Math.max(.79,fpK()),landScale:fpK,plan:fpPlan,
    busy:()=>!!(fp?.hearth||fp?.dewApproach||fp?.pierApproach||fp?.work||fp?.air||fp?.swim||fp?.fish||fp?.deskPage||
      fp?.wood||fp?.cup||fp?.lift||fp?.through||fp?.heating||fp?.cafePage||fp?.cookApproach||fedit),
    hold:(rail=false)=>!!(!rail&&sphere()||travelling()||uiOpen()),
    tools:()=>{if(fp){fpBar();petBar(true);}},
    leaveTools(){
      PP.GUIDE?.stopTrial?.();PP.onboard?.hide?.();
      lookFree();fp.cancelTurn?.();g3.cancelHover?.();
      fp.keys.clear();fp.mx=fp.my=null;fp.auto=fp.mapGoal=fp.bankAim=fp.orbit=null;
      fpMenu=false;bigMap=null;miniR=null;
      PP.firstWalk?.clear();
    },
    local(s,verify=false){
      const here=s.id===destId();
      // 取同一条建模任务的进度。无需每个物理子步再预热地图、光照与全部宠物。
      const entry=here?meshes.main||scene():portalOther?.id===s.id&&
        (portalOther.ready||portalOther.started)&&
        (!verify||!portalOther.ready||portalOther.key===sceneKey(s.id,true))?portalOther:portalPrepare(s.id);
      // 上次离岛时保留的网格和碰撞可直接复用，但光照纹理或许已被替换，
      // 也可能从未在地面上画过这一版。乘车途中分片预备，只用现有的双槽。
      // 不切换当前光照，不打断窗外的完整近景，列车停画时也没有遗留定时器。
      const ride=fp?.rail,riding=!here&&ride&&entry?.ready&&entry.vox;
      if(riding&&g3.prepareVox&&(verify||entry.lightAfter)&&(!entry.lightAfter||performance.now()>=entry.lightAfter)){
        entry.lightAfter=g3.prepareVox(entry.vox,VX,VZ,1.52)?0:performance.now()+10;
      }
      // 是否真的往岸上走由旅程的物理步判定；渲染取景和原地等车不触发室内陈设。
      const hallKey=riding&&!s.id&&!entry.lightAfter&&F.warmLanding&&ride.st?.id===s.id?entry.key:null;
      return {key:s.key,gpu:entry?.gpu,finish:entry?.cpu?.fitting?.gpu,hallKey,
        ready:!!entry?.gpu&&(here||!!entry?.ready)&&!(riding&&entry.lightAfter)};
    },
    warmHall:i=>F.warmLanding(i,{rainRack:fp.p?.d,lift:liftImage(),pots:potList}),
    light(id,airWeight){
      // 洞窟和菌林在外侧仍见云海。到入口落地后才切到内壁的洞光。
      const exterior=PP.HORIZON.profile(id)?.rock?null:id;
      return {...worldWater(id),...lightOpts(exterior,airWeight)};
    },
    arrive(s,last,b=s.berth){
      if(destId()!==s.id)travel(s.id,null,false,b);
      if(b.tide&&b.side){
        // 在桥的哪一侧走上来，就在同侧落脚。只有岸边有障碍时才退回桥心。
        const u=b.u-Math.sin(b.out)*b.side,v=b.v+Math.cos(b.out)*b.side;
        const g=surf(u,v,b.z+1.32);
        if(Number.isFinite(g.z)&&Math.abs(g.z-b.z)<.91&&!bodyHits(u,v,g.z,BODYH))b={...b,u,v};
      }
      const q=fp.q,g=surf(b.u,b.v,b.z+1.32);
      const z=Number.isFinite(g.z)&&Math.abs(g.z-b.z)<.91?g.z:b.z;
      if(!bodyHits(b.u,b.v,z,BODYH))Object.assign(q,{u:b.u,v:b.v,z,lv:1});
      fp.yaw=b.yaw;fp.pitch=b.tide&&Number.isFinite(b.pitch)?b.pitch:-.163;fp.camZ=q.z;fp.vz=0;
      fp.air=fp.under=fp.swim=fp.atPond=fp.glide=fp.crouch=fp.crouchT=false;
      fp._hero=fp._cam=fp._camT=fp.bankAim=fp.aim=fp.waterPose=fp.waitPick=null;
      fp.aimT=-Infinity;fp._lastYaw=fp.yaw;fp._lastPit=fp.pitch;fp.fade=0;fp.footsteps=0;
      // 将上一次送显的登岸镜位还原到本岛，步行、偏航立即生效，仅收回相机余量。
      const landing=b.arrival||(!b.tide&&last?.ashore?{...last,eye:PP.AIRWAYS.toLocal(s,...last.eye)}:null);
      fp._shore=landing&&!S().reduceMotion?{start:landing,at:fp.last||0,from:{...q},level:q.lv}:null;
      fp._shoreOrb=sphere()&&b.orb&&!S().reduceMotion?{start:b.orb,at:fp.last||0,id:s.id}:null;
      fp.keys.clear();fp.safe={...q};fp.okUV=[q.u,q.v,q.z];fpSync();
      fpRemember();PP.save.soon();
    }
  };
  const flightDeck=PP.AERONAUT?.create(journeyHooks);
  const tideTrip=PP.TIDE_TRIP?.create(journeyHooks);
  const vale=PP.DEPTH_WALK?.create({
    // 西隘出洞仍走主岛真实体素。跳着经过时，从预定落脚点一直验到头顶。
    sill(u,v,z,height){
      const st=stepAt(u,v,z),spot=surf(u,v,z+st);
      if(!Number.isFinite(spot.z)||spot.lv!==0||Math.abs(spot.z-z)>st||cliffFace(u,v,spot.z))return null;
      const air=fp.air?Math.max(0,fp.q.z-spot.z):0;
      if(blocked(u,v,spot.z,height+air,fp.q))return null;
      return {u,v,z:spot.z,lv:spot.lv};
    },
    get:()=>fp,settings:S,sync:fpSync,home:()=>!destId(),refresh:()=>{if(fp)fpBar();},
    speed:()=>fpSpd(),remember:()=>fpRemember(),toggle:toggleMap,edges:edgeLook,dropOrbit:()=>dropOrbit(true)
  });
  window.addEventListener('blur',()=>{
    flightDeck?.clearKeys();tideTrip?.clear();
    if(fp?.stride)PP.GROUND_STEP.skip(fp.stride,fp);
  });
  function fpStart() {
    PP.AIRWAYS?.warm(destId());
    if(fp)return;
    if (!G.isle) { PP.setView && PP.setView('isle'); setTimeout(fpStart, 300); return; }
    const p = mainP(); if (!p) { PP.ui.toast('主角现在不在浮岛里'); return; }
    if (fedit) furnEdit(false);
    if (cut != null || focus) setCut(null, true);
    const arrival=locatePlayer(p);
    if(!arrival){S().journeyOpen=false;cBar();PP.ui.toast('这里暂时没有安全的落脚点，请检查房间里的摆设。',2.4);return false;}
    p.interrupt(true);p.iw=null;p.fishing=null;p.tool=null;p.isleSpot=null;
    fp={p,...arrival,keys:PP.ROAM_INPUT.create(),resumeSteps:2,last:performance.now(),t0:performance.now(),vz:0,air:false,
      bob:0,aim:null,aimT:0,saveT:0,auto:null,camD:fpDist(),fallZ:0};
    const q=fp.q;
    const savedOrbit=S().worldOrbit;
    if(fpDist()>=.5&&Number.isFinite(savedOrbit?.yaw)&&Number.isFinite(savedOrbit?.pitch)){
      fp.orbit={yaw:savedOrbit.yaw,pitch:U.clamp(savedOrbit.pitch,-1.539,1.539)};
    }
    if(!fp.swim&&!fp.crouch)fp.okUV=[q.u,q.v,q.z];
    bodyNow=fp.swim?SWH:fp.crouch?CROUCH:BODYH;
    PP.ATLAS?.warm(destId(),chartLevel());
    fpSync(); p.run('fp', A.fpCtl);
    PP.fpOn = true; fpMenu = false; bigMap = null; fpHintT = performance.now();
    flightDeck?.unmoor();
    tideTrip?.restore();
    vale?.restore();
    const folded=S().foldedPath;
    if(folded){
      delete S().foldedPath;
      const site=PP.FIELDWORK?.chambers?.[folded];
      if(site){
        const old=({meadow:'温带草原',cave:'洞穴',undergrove:'地底森林'})[folded];
        PP.ui.toast(old+'的手艺已移到'+site.label+(fp.depth?'':'。从家园西侧天坑下谷。'),5);
      }
      PP.save.soon();
    }
    try { window.petAPI && window.petAPI.focusWin && window.petAPI.focusWin(); } catch (e) {}
    document.body.classList.add('fpon'); layout(); fpBar(); PP.refreshInteractive();
    /* 默认锁住鼠标：移动鼠标就转向，准星对准东西单击就用；按住 Alt 放出鼠标 */
    if (!sphere()&&lookPref() && lastPT !== 'touch') lookGrab();
  }
  // 镜头属于观察者，转盘不写角色的朝向、动作和地点。
  const sphere=()=>!!S().planetView;
  function frameChange(){
    if(!fp)return;
    fp._cam=fp._camT=fp.aim=fp.waitPick=null;fp.aimT=-Infinity;
    fp.mx=fp.my=null;g3.cancelHover?.();
    layout();
    if(fpBarEl)fpBarEl.dataset.pk='';
    fpBar();
  }
  const travelling=()=>PP.WORLD_WINDOW?.transition?.();
  const globeControls=()=>travelling()?.controls??sphere();
  function crystalView(on){
    if(!fp)return;
    noticeView();
    if(fp.rail){tideTrip.clear();fp.rail.selecting=false;document.body.classList.remove('reading-map');}
    // 切换可能跨过最后几毫秒，按输入发生时刻保留鱼讯。
    if(fp.fish&&(on!==sphere()||travelling()))PP.ANGLING.blockReel(fp.fish,performance.now(),true);
    fp.cancelTurn?.();
    lookFree();fp.keys.clear();fpMenu=false;bigMap=null;miniR=null;
    // 这里只改变取景。正在走的路、穿门、手里的东西、潜水和作息继续使用原来的 fp。
    fp.popFree=false;fp.petExpanded=false;
    const active=PP.WORLD_WINDOW?.begin?.(on);
    S().planetView=on;
    fp.mx=fp.my=fp.aim=fp.aimAt=fp.waitPick=null;fp.aimT=-Infinity;
    g3.cancelHover?.();
    if(active){
      if(!globeControls())fpBar();
      PP.WORLD_WINDOW.refresh();
      return;
    }
    settleView();
  }
  function settleView(){
    if(!fp)return;
    if(sphere()){
      if(hotEl){hotEl.remove();hotEl=null;}
      PP.COMPANION_HUD?.hide();PP.firstWalk?.clear();
    }else{
      PP.CRYSTAL?.close?.();
      PP.ATLAS?.warm(destId(),chartLevel());
    }
    frameChange();petBar(true);
    if(!sphere()&&lookPref()&&!fp.freeMouse&&lastPT!=='touch')lookGrab();
    PP.WORLD_WINDOW?.refresh?.();
    PP.refreshInteractive();
  }
  function orbit(a){
    if(!fp)return;
    if(fp.rail)return tideTrip.orbit(a);
    if(fp.voyage)return flightDeck.orbit(a);
    if(a===undefined){
      const f=fpCam();return fp.orbit||{yaw:f.yaw,pitch:f.pitch};
    }
    if(a){
      if(fpDist()<.5){
        S().fpDist=U.clamp(+S().followDist||7,4,14);
        S().worldHigh=false;fp.camD=fpDist();
      }
      fp.keys.clear();fp.auto=fp.mapGoal=fp.through=null;
    }
    fp.orbit=S().worldOrbit=a;
    fp.mx=fp.my=null;fp.aim=fp._camT=fp.waitPick=null;fp.aimT=-Infinity;g3.cancelHover?.();
  }
  function dropOrbit(adopt=false){
    if(!fp?.orbit)return;
    if(adopt){
      fp.yaw=fp.orbit.yaw;fp.pitch=U.clamp(fp.orbit.pitch,-1.3,1.3);
    }
    fp.orbit=S().worldOrbit=null;fp._camT=fp._cam=null;
  }
  function fpFullToggle() { S().fpFull = !S().fpFull; PP.save.soon(); layout(); camChanged(); if (fp) fpBar(); PP.refreshInteractive(); PP.ui.toast(S().fpFull ? '全屏 · F11 回到小窗' : '小窗 · F11 全屏', 1.4); }
  function fpStop(quiet) {
    flightDeck?.dispose();
    tideTrip?.dispose();
    presented=holdView=compass=null;
    fp?.cancelTurn?.();
    PP.WORLD_WINDOW?.clear();
    PP.MOORING?.reset();
    PP.TIDE_TRACK?.reset();
    if(heroMesh){g3.release(heroMesh);heroMesh=null;}
    if(!quiet&&guided())PP.firstWalk.suspend();
    PP.firstWalk?.clear();
    PP.HARBOR?.reset();PP.HARBOR3D?.reset();
    PP.coffeeSound?.stop();
    if (!fp) return; noticeView();stillSince=0;PP.HEARTH?.stop(fp);liftRelease();withdrawRod(); document.body.classList.remove('reading-map');g3.cancelHover?.(); lookFree(); fpRemember(); vale?.dispose(); const p = fp.p, q = fp.q; fp = null; PP.fpOn = false; fpMenu = false; bigMap = null;
    if(p&&G.pets.includes(p)){
      if(p.action==='fp')p.interrupt(true);
      if(!p.iw){
        // 异地和水下不能借用城堡坐标。桌面接手时 leaveIsland 再回收临时站位。
        const m=savedPoint(),pos=validPoint(m,destId())?m:q;
        p.ip=pointOf(pos);p.isleLv=pos.lv;p.x=scrU(pos.u,pos.v);
      }
    }
    if (fpBarEl) { fpBarEl.remove(); fpBarEl = null; }
    if (hotEl) { hotEl.remove(); hotEl = null; }
    document.body.classList.remove('fpon'); layout(); camChanged(); try { window.petAPI && window.petAPI.blurWin && window.petAPI.blurWin(); } catch (e) {} PP.refreshInteractive();
  }
  // 主角的位置跟着镜头走（屏幕坐标也一起改，不然别的地方会按旧的屏幕位置把它“吸”回去）
  function fpSync() { const p = fp.p, q = fp.q; p.ip = { u: q.u, v: q.v, lv: q.lv, z: q.z }; p.isleLv = q.lv; if (L) p.x = scrU(q.u, q.v); }
  // 玩家与世界的进度留在 fp。身体、脸、声音和左右手随主角一起换。
  // 在异地或游泳时也不能把上一只伙伴留在水底或目的地坐标。
  function fpRetarget() {
    if(!fp)return false;
    const prev=fp.p, next=mainP();
    if(!next || next===prev || next.d.hidden || next.d.trip || next.doorBusy?.())return false;
    PP.HEARTH?.stop(fp);stowWood();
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
    setIp(prev,at[0],at[1],floor);prev._3dPrev=next._3dPrev=null;prev._3dYaw=null;
    // 只交接已经站稳、真正拿起的花具。走到花盆的请求仍归原人，换人后作废。
    const flower=fp.work;
    if(flower?.k==='flower'&&flower.owner===prev&&flower.record===E()&&!destId()){
      flower.owner=next;
      // 菜单开合可能都发生在两帧之间，首帧沿用上一帧已结算的时刻。
      flower.heldAt=flower.played||0;
    }
    fp.p=next;fp._hero=fp._heroReport=null;fp.eyeH=undefined;fp.shoulder=undefined;fp._camT=null;fp._vmPose=null;fp._wa=null;fp._done=null;fp.aim=null;fp.aimAt=null;fp.waitPick=null;
    g3.cancelHover?.();
    fpSync();next.run('fp',A.fpCtl);
    if(fp.fish)next.tool=rod||{k:'rod',t0:fp.fish.t0};
    fpRemember();
    petBar(true);fpBar();
    return true;
  }
  // 只保存可继续的世界状态。跳跃、坠落和升降台中途保留最近的落脚处，
  // 不序列化按键、寻路、领料、物品消耗或进行到一半的动作。
  function fpRemember(schedule=true) {
    if(fp?.depth){vale.persist(schedule);return;}
    if(fp?.rail){tideTrip?.persist(schedule);return;}
    if(fp?.voyage){flightDeck?.persist(schedule);return;}
    if(!fp||fp.lift)return;
    const id=destId(),s=S(),old=s.worldPoint,q=fp.q;
    const wet=!fp.air&&fp.swim&&validPoint(q,id)&&wetClear(q);
    const standing=!fp.air&&!fp.swim&&validPoint(q,id)&&!cliffFace(q.u,q.v,q.z)&&lowFooting(q.u,q.v,q.z)&&
      !blocked(q.u,q.v,q.z,fp.crouch?CROUCH:BODYH);
    const safe=validPoint(fp.safe,id)&&!cliffFace(fp.safe.u,fp.safe.v,fp.safe.z)&&
      lowFooting(fp.safe.u,fp.safe.v,fp.safe.z)?fp.safe:null;
    const at=standing||wet?q:safe;
    if(!at||(!standing&&!wet&&blocked(at.u,at.v,at.z,BODYH)))return;
    const point={rev:1,dest:id,actor:fp.p.d.id,...pointOf(at),swim:!!wet,
      crouch:!!(standing&&fp.crouch),yaw:fp.yaw,pitch:fp.pitch,safe:safe&&pointOf(safe)};
    const samePoint=(a,b)=>a===b||a&&b&&a.u===b.u&&a.v===b.v&&a.z===b.z&&a.lv===b.lv;
    if(old?.rev===1&&samePoint(old,point)&&old.dest===id&&old.actor===point.actor&&
      old.swim===point.swim&&old.crouch===point.crouch&&old.yaw===point.yaw&&old.pitch===point.pitch&&samePoint(old.safe,point.safe))return;
    point.t=Date.now();s.worldPoint=point;
    // fpLast 仅供原有城堡伴侣避位和家具编辑使用，不能收到海底、异地或半空坐标。
    if(!id&&!point.swim&&!point.crouch)s.fpLast={...pointOf(at),yaw:fp.yaw,pitch:fp.pitch,t:point.t};
    if(schedule)PP.save.soon();
  }
  PP.fpOwns = (p) => !!fp && fp.p === p;
  A.fpCtl = function* () { const p = this; p.anim = 'idle'; while (fp && fp.p === p) yield 0.25; };
  // 窄窗只留一行图标，指到和键盘聚焦时在原位显示名称。与对话取景共用同一排版。
  function journeyKeys(w,h,reserve,pad){
    const slim=w-reserve-24<4*36;
    const available=Math.floor((w-reserve-(slim?14:26))/4);
    const short=h<304||w<321||available<29;
    const step=U.clamp(Math.min(Math.floor(33+w*.013),available,pad?.step||49,short?34:49),25,49);
    const iconOnly=short||step<29,height=iconOnly?(h<190?28:31):step<36?40:44;
    return {slim,step,iconOnly,height};
  }
  function fpBar() {
    document.body.classList.toggle('reading-map',!!(bigMap||fp?.rail?.selecting||flightDeck?.open()));
    if(fp&&globeControls()){
      if(fpBarEl){fpBarEl.remove();fpBarEl=null;}
      return;
    }
    if (!fpBarEl) { fpBarEl = document.createElement('div'); fpBarEl.className = 'cutbar fpbar fphud journey-tools'; document.getElementById('ui').appendChild(fpBarEl);
      fpBarEl.addEventListener('mousedown', (ev) => ev.stopPropagation());
      fpBarEl.addEventListener('click', (ev) => { const b = ev.target.closest('[data-a]'); if (b) fpAct(b.dataset.a, b); }); }
    const s = S(), on = (v) => (v ? 'class="on"' : ''), sp = fpSpd(), si = SPDS.indexOf(sp), d = fpDist(), se = fpSens();
    const occupied=!!(fp.hearth||fp.deskPage||fp.rail||flightDeck?.active());
    fpBarEl.style.visibility=occupied?'hidden':'';
    if(occupied){if(hotEl)hotEl.style.visibility='hidden';return;}
    if(hotEl)hotEl.style.visibility='';
    // 常驻布签只跟随环境明暗，菜单纸页和图标的颜色独立。过渡时保留按钮与键盘焦点。
    const light=env().time.light;
    const sun=Math.round(100*U.clamp(Number.isFinite(light)?light:1,0,fp.under?.24:1));
    if(fpBarEl.dyeLight!==sun){
      fpBarEl.dyeLight=sun;
      fpBarEl.style.setProperty('--thread-sun',sun+'%');
    }
    const hasCup=!!(fp.cup||fp.work?.cafeJob&&fp.work.verb==='sip');
    const dock=travelling()?.world;
    const width=dock?.w??L.vw;
    const reserve=miniReserve(width,dock?.h??L.vh);
    const {slim,step,iconOnly,height}=journeyKeys(width,dock?.h??L.vh,reserve,talkPad());
    const fk = [slim,s.worldHigh,s.fpAutoJump, s.fpFull, s.fpKeysHide, fpMenu, fp.roamTab||0, !!bigMap, sp, d, fpFovD(), se, lookPref(), s.fpInvX, s.fpInvY, s.fpDrag, fpQ(), s.fpAdaptive!==false, s.fpMap !== false,hasCup,fp.p.d.id,fp.depth?.index,fp.depth?.run?.k].join(',');
    const resized=fpBarEl.dataset.k!==fk;
    if (resized) {
      const oldTab=fpBarEl.dataset.tab,oldScroll=fpBarEl.querySelector('.roam-body')?.scrollTop||0;
      const focusKey=fpBarEl.contains(document.activeElement)?document.activeElement.dataset.a:null;
      fpBarEl.dataset.tab=fpMenu?String(fp.roamTab||0):'';
      fpBarEl.dataset.k = fk;
      const I=(a,text,key,tip,attrs='')=>'<button type="button" data-a="'+a+'" '+attrs+
        ' aria-label="'+tip+'" title="'+tip+' · '+key+'" aria-keyshortcuts="'+key+'"><i>'+
        PP.littleArt(({map:'atlas',view:'glass',menu:'logbook',out:'fold'})[a],21)+'</i><small>'+text+'</small></button>';
      fpBarEl.innerHTML=
        I('map','地图','Tab',bigMap?'收起地图':'展开地图',on(bigMap))+
        I('view','视角','V','切换视角')+
        I('menu','菜单','P','世界菜单',on(fpMenu)+' aria-expanded="'+fpMenu+'"')+
        I('out','收起','Q','收回桌面')+
        (!fpMenu?'':fp.roamTab===-1?
          PP.JOURNEY.indexMarkup({id:destId(),depth:!!fp.depth,place:fp.depth?vale.where():PP.JOURNEY.where(),swim:fp.swim,under:fp.under,hasCup}):
          PP.ROAM_SETTINGS.markup({s,slim,hasCup,tab:fp.roamTab||0,d,sp,si,se,precision:fpQ()==='fine',fpMouse:lookPref(),
            zoom:fpFovD(),sensMin:SENS[0],sensMax:SENS.at(-1),speedMax:SPDS.length-1,hero:esc(fp.p.name)}));
      if(fpMenu){
        PP.ROAM_SETTINGS.mount(fpBarEl,fp.p.d);
        if(oldTab===fpBarEl.dataset.tab)fpBarEl.querySelector('.roam-body').scrollTop=oldScroll;
        const keep=focusKey&&fpBarEl.querySelector('.fpmenu [data-a="'+focusKey+'"]:not(:disabled)');
        (keep||fpBarEl.querySelector('.jy-actions button,.fpmenu nav [aria-pressed=true]'))?.focus({preventScroll:true});
      }
    }
    // 快捷键始终按屏幕像素排版。窄窗收拢间距，给左上角地图和伙伴徽章留位。
    const pk = [L.vx0,L.vy0,L.vw,L.vh,window.innerWidth,window.innerHeight,hasCup,s.fpMap!==false,s.fpFull,reserve,step,height,talkPad()?.step||0].join('|');
    const moved=fpBarEl.dataset.pk!==pk;
    if(moved){
      fpBarEl.dataset.pk=pk;
      fpBarEl.classList.toggle('is-slim',slim);
      fpBarEl.classList.toggle('is-short',iconOnly);
      fpBarEl.classList.toggle('is-thread',step>=29&&iconOnly);
      // 极小窗快捷条可能越过中线，给拖动柄留完整的按压范围和两侧阴影。
      const edge=Math.min(window.innerWidth-2,L.vx0+L.vw-(slim?4:8));
      const overlaps=!s.fpFull&&edge-4*step-10<L.vx0+L.vw/2+U.clamp(L.vw*.065,21.5,47.5);
      const y=Math.max(2,L.vy0+(overlaps?(L.vw<295?17:22):iconOnly?4:8));
      fpBarEl.style.left='auto';
      fpBarEl.style.right=window.innerWidth-edge+'px';
      fpBarEl.style.top=y+'px';
      fpBarEl.style.setProperty('--key-step',step+'px');
      fpBarEl.style.setProperty('--key-height',height+'px');
      // 视口比短笺还小时，向桌面有空位的一侧翻开，保持字号和完整的点击区域。
      const maxB=Math.min(window.innerHeight,safeB());
      const wid=Math.min(387,window.innerWidth-18,Math.max(320,L.vw-18));
      // 先让出工具带 6px 的边衬，再分配正文。保留桌面任务栏，翻页时整本书不跳动。
      const below=y+height+11;
      const tall=Math.min(Math.max(110,maxB-16),Math.max(125,maxB-below-8),Math.max(225,L.vh-height-28));
      const top=Math.max(8,Math.min(below,maxB-tall-8));
      fpBarEl.style.setProperty('--roam-right',Math.min(0,edge-wid-8)+'px');
      fpBarEl.style.setProperty('--roam-top',top-y-1+'px');
      fpBarEl.style.setProperty('--roam-width',wid+'px');
      fpBarEl.style.setProperty('--roam-height',tall+'px');
      fpBarEl.classList.toggle('is-low',tall<358);
      fpBarEl.classList.toggle('is-lowest',tall<260);
      // 目录入口随持杯多出一项。在需要滚动之前换行，保留页头、退出和完整的落点。
      const rows=hasCup?5:4,columns=tall<rows*28+39?3:2;
      const lines=columns===3?3:rows;
      const compact=tall<(hasCup?250:216);
      fpBarEl.classList.toggle('is-pocket',compact);
      fpBarEl.classList.toggle('is-folded',columns===3);
      fpBarEl.style.setProperty('--index-stride',Math.min(40,Math.max(24,Math.floor((tall-(columns===3?32:38))/lines)))+'px');
      fpBarEl.classList.toggle('is-narrow',wid<329);
    }
    if(resized||moved)petBar(true);
    PP.COMPANION_HUD?.settle();
    fpHot();
  }
  // 不用先离开第一人称；快捷键和设置菜单走与托盘完全相同的主角切换入口。
  function actorBook(){
    if(!fp)return;
    lookFree();fp.keys.clear();fpMenu=false;bigMap=null;fpBar();
    if(fp.work?.k==='flower')fp.work.heldAt=fp.work.played||0;
    const pets=G.all.filter(p=>!p.d.wild),current=fp.p;
    const book=document.createElement('section');
    book.className='orb-pop actor-book';book.role='dialog';book.setAttribute('aria-label','更换主角');
    book.innerHTML='<header><div><small>同行伙伴</small><strong>和谁一起走？</strong></div><button aria-label="关闭" type="button">×</button></header>'+
      '<div class="actor-list"></div><footer>换主角后保留位置和手中物品。</footer>';
    if(pets.length===1){
      book.querySelector('header strong').textContent='此刻的旅伴';
      book.querySelector('footer').textContent='在生活手记里，可以邀请更多伙伴。';
    }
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
      const step=buttons.length>2?2:1;
      const dir={ArrowLeft:-1,ArrowRight:1,ArrowDown:step,ArrowUp:-step,Tab:e.shiftKey?-1:1}[e.key];
      const targets=e.key==='Tab'?[book.querySelector('header button'),...buttons]:buttons;
      if(dir&&targets.length){e.preventDefault();targets[(Math.max(0,targets.indexOf(document.activeElement))+dir+2*targets.length)%targets.length].focus();}
    });
    PP.hud.pop(book,null);(book.querySelector('[aria-pressed=true]:not(:disabled)')||buttons[0]||book.querySelector('button')).focus();
  }
  // 俯瞰是同一具身体上方的一支镜头。只改变取景，不让角色重新导航或从入口出场。
  function cycleCamera(kind){
    if(!fp)return;
    dropOrbit();
    const s=S(),old=s.worldHigh?'high':fpDist()<.5?'eyes':'follow';
    const next=kind||({follow:'eyes',eyes:'high',high:'follow'})[old];
    if(old==='follow')s.followDist=fpDist();
    s.worldHigh=next==='high';
    s.fpDist=next==='eyes'?0:next==='follow'?U.clamp(+s.followDist||7,4,14):14;
    fp._camT=null;fp.aim=null;fp.aimT=-Infinity;fp.waitPick=null;
    PP.g3.cancelHover?.();
    PP.save.soon();fpBar();
    if(!fpMenu)PP.ui.toast(next==='eyes'?'第一人称':next==='follow'?'跟随主角':'俯瞰',1.15);
  }
  function fpAct(a) {
    if(fp?.depth){
      if(a==='ascend'||a==='here'){
        fpMenu=false;bigMap=null;fpBar();
        if(a==='here')return vale.restoreStep();
        if(fp.depth.run){fp.depth.run.sign=-1;fp.depth.run.pause=false;return;}
        const choice=vale.nearby(true);
        if(choice?.up||choice?.j?.side===1)return vale.use(true);
        return vale.guide(true);
      }
      if(['gate','sail','coffee','sip','shore','castle','furn','journal'].includes(a))return;
    }
    if(fp.rail&&a!=='out')return;
    if(a==='sail')return flightDeck?.chartOpen();
    if(flightDeck?.active()&&a!=='out')return;
    if(a==='planet')return PP.JOURNEY.planet();
    const lens=['view','first','god','third'].includes(a);
    if(fp?.dewApproach)fp.dewApproach=null;
    if((fp?.hearth||fp?.pierApproach)&&!lens)PP.HEARTH.stop(fp);
    if(fp?.lift&&!lens&&!['full','out','mouse'].includes(a))return;
    const s = S(), sv = () => PP.save.soon();
    if(a==='bag'||a==='castle'||a==='furn'||a==='shore'){
      lookFree();fp.keys.clear();fpMenu=false;bigMap=null;fpBar();
      if(a==='bag')return PP.econ.openPanel('bag',{pet:fp.p.d.id});
      if(a==='shore')return !destId()?guideSpring(false):fp.bank?dropBank():seekBank();
      if(a==='furn')return journalGo('castle','furn');
      return journalGo('castle','home');
    }
    if(a==='index'){fp.roamTab=-1;fpBar();return;}
    if(a==='journal'){lookFree();fp.keys.clear();fpMenu=false;bigMap=null;fpBar();return PP.journal?.open();}
    if (a === 'actor')return actorBook();
    if(a==='menu'||a==='leave'||a==='closeMenu'){
      fpMenu=a==='menu'&&!fpMenu;bigMap=null;
      if(fpMenu){PP.ui?.clearSceneHints?.();fp.roamTab=-1;fp.keys.clear();lookFree();}
      else if(lookPref()&&!fp.freeMouse&&lastPT!=='touch')lookGrab();
    }
    else if(/^roam[0-3]$/.test(a))fp.roamTab=Number(a.slice(-1));
    else if(a==='keys'){s.fpKeysHide=s.fpKeysHide===false;sv();}
    else if (a === 'map') { toggleMap(); }
    else if (a === 'gate') { gatePop();return; }
    else if(a==='coffee'||a==='sip'){
      if(fpMenu){fpMenu=false;fpBar();}
      if(a==='coffee')coffeeShortcut();else coffeeSip();
      return;
    }
    else if(a==='full'){fpMenu=false;fpFullToggle();return;}
    else if (a==='out')return PP.JOURNEY.fold();
    else if(a==='view'){fpMenu=false;bigMap=null;return cycleCamera();}
    else if (a==='god')return cycleCamera('high');
    else if(a==='first'||a==='third')return cycleCamera(a==='first'?'eyes':'follow');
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
    else if (a === 'ajump') { s.fpAutoJump = s.fpAutoJump === false; sv(); }
    if (fp) fpBar();
  }
  // ---- 键盘 ----
  // 菜单和输入框可以截住冒泡，但不能截住先前在世界里按下的键的松开。
  window.addEventListener('keyup',e=>{if(fp)PP.ROAM_INPUT.up(fp.keys,e);},true);
  window.addEventListener('keydown', (e) => {
    if(document.hidden||PP.ROAM_INPUT.editing(e))return;
    if(e.target?.closest?.('.routebook,.coffee-book,.actor-book,.metro-book,.vl-leaf,.desk-leaf,.souvenir-book,.journal-book')||document.querySelector('.coffee-book,.actor-book,.metro-book,.vl-leaf,.desk-leaf,.souvenir-book,.journal-book'))return;
    if(e.target?.closest?.('.herb-page'))return;
    if(fp&&(travelling()||sphere()||e.target?.closest?.('[data-pw]')&&/^(Arrow|Space|Enter)/.test(e.code)))return;
    // 世界菜单内印出的字母就是可用的快捷键，包括水边与纵谷的上下文选项。
    if(fp&&fpMenu&&fp.roamTab===-1&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&!e.isComposing&&!uiOpen()&&/^Key[A-Z]$/.test(e.code)){
      const entry=fpBarEl?.querySelector('.jy-actions [aria-keyshortcuts="'+e.code.slice(3)+'"]');
      if(entry){
        e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)fpAct(entry.dataset.a);return;
      }
    }
    if(fp&&e.code==='F11'&&!uiOpen()){
      e.preventDefault();e.stopImmediatePropagation();if(!e.repeat){fpMenu=false;fpFullToggle();}return;
    }
    // 方向或跳跃哪一个先按都一样，不让迟到的首个动作占满上一整帧。
    const atRest=fp&&!fp.air&&!e.repeat&&!fp.keys.has('f')&&!fp.keys.has('b')&&!fp.keys.has('l')&&
      !fp.keys.has('r')&&!fp.keys.has('tl')&&!fp.keys.has('tr');
    if(fp?.depth&&!e.altKey&&!e.metaKey&&!uiOpen()){
      if(e.code==='Escape'&&!fpMenu&&!bigMap&&vale.abandon()){
        e.stopImmediatePropagation();e.preventDefault();return;
      }
      if(!fpMenu&&!bigMap&&['Space','KeyU','KeyC','KeyX','KeyN','KeyL','KeyJ','KeyK','KeyG','KeyI','KeyZ'].includes(e.code)){
        if(!e.repeat){
          if(e.code==='Space'){
            if(atRest)fp.walkPressedAt=performance.now();
            vale.jump();
          }
          if(e.code==='KeyU')fpAct('ascend');
          if(e.code==='KeyC'||e.code==='KeyX')fp.crouchT=!fp.crouchT;
        }
        e.stopImmediatePropagation();e.preventDefault();return;
      }
      if(['KeyK','KeyG'].includes(e.code)){e.preventDefault();return;}
    }
    if(fp&&!fp.depth&&!e.altKey&&!e.metaKey&&!uiOpen()&&(!e.ctrlKey||e.code==='ControlLeft')&&
       ((fp.rail||!bigMap&&!fpMenu&&!flightDeck?.active())&&tideTrip?.press(e.code,e.repeat)||flightDeck?.press(e.code,e.repeat))){
      e.preventDefault();e.stopImmediatePropagation();return;
    }
    if((fp?.auto?.spring||fp?.stair)&&!fpMenu&&!bigMap&&!uiOpen()&&e.code==='Escape'){
      if(!e.repeat){fp.auto=fp.stair=null;fp._hero=fp._cam=null;}
      e.stopImmediatePropagation();e.preventDefault();return;
    }
    if(fp?.work?.verb==='grind'&&!fpMenu&&!bigMap&&!uiOpen()&&e.code==='Escape'){
      if(!e.repeat)pauseMill();
      e.stopImmediatePropagation();e.preventDefault();return;
    }
    if((fp?.auto?.fieldAct?.opening||fp?.mapGoal?.fieldAct?.opening)&&!fpMenu&&!bigMap&&!uiOpen()&&e.code==='Escape'){
      if(!e.repeat)fp.auto=fp.mapGoal=null;
      e.stopImmediatePropagation();e.preventDefault();return;
    }
    if(fp?.work?.canPutBack&&!fpMenu&&!bigMap&&!uiOpen()&&e.code==='Escape'){
      if(!e.repeat)putBackHarvest();
      e.stopImmediatePropagation();e.preventDefault();return;
    }
    if(fp?.wood&&!fpMenu&&!bigMap&&!uiOpen()&&e.code==='Escape'){
      if(!e.repeat)stowWood(true);
      e.stopImmediatePropagation();e.preventDefault();return;
    }
    if(fp&&(fp.hearth||fp.lift)&&e.code==='KeyV'&&!e.ctrlKey&&!e.altKey&&!e.metaKey&&!bigMap&&!fpMenu&&!uiOpen()){
      if(!e.repeat&&!fp.hearth?.glass)cycleCamera();
      e.preventDefault();e.stopImmediatePropagation();return;
    }
    if(fp?.hearth&&!e.ctrlKey&&!e.altKey&&!e.metaKey){
      if(PP.HEARTH.aim(fp,e.code,true)){e.stopImmediatePropagation();e.preventDefault();return;}
      if(['KeyE','KeyF','KeyJ','Enter','Space','Escape'].includes(e.code)){
        if(!e.repeat){
          if(e.code==='Space'||e.code==='Escape')PP.HEARTH.stop(fp,true);else PP.HEARTH.press(fp);
        }
        e.stopImmediatePropagation();e.preventDefault();return;
      }
      if(!['ShiftLeft','ShiftRight'].includes(e.code))PP.HEARTH.stop(fp);
    }
    if(fp?.lift&& !['ArrowLeft','ArrowRight','AltLeft','AltRight','KeyQ','Escape'].includes(e.code)){
      if(!e.altKey&&!e.metaKey){
        if(e.code==='KeyR'&&!e.repeat)liftRelease();
        e.preventDefault();
      }
      return;
    }
    if(fp&&!destId()&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&!uiOpen()&&!fpMenu){
      if(e.code==='KeyI'&&fp.under&&!bigMap){
        if(!e.repeat){
          fp.beacon=springExit;fp._pace=0;fp.keys.add('pilot');fp.mx=fp.my=null;
        }
        e.preventDefault();return;
      }
      if(e.code==='KeyU'&&fp.swim){
        if(!e.repeat)guideSpring();e.preventDefault();return;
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
    if(bigMap&&fp.depth&&!fpMenu&&!uiOpen()&&!e.ctrlKey&&!e.altKey&&!e.metaKey&&
        !e.isComposing&&e.keyCode!==229&&!e.target?.closest?.('input,textarea,select,button,[contenteditable=true]')&&
        vale.mapKey(e.code,e.repeat)){
      e.preventDefault();e.stopImmediatePropagation();return;
    }
    if(bigMap&&!['KeyP','KeyM','Tab','KeyQ','AltLeft','AltRight'].includes(e.code))return;
    if(guided()&&!e.altKey&&!e.metaKey&&!e.ctrlKey&&['Enter','KeyE','KeyN'].includes(e.code)
      &&!(e.code==='Enter'&&e.target?.closest?.('button:not([data-walk-next])'))&&PP.firstWalk.press(e.code,e.repeat)){
      e.preventDefault();e.stopImmediatePropagation();return;
    }
    if (e.key === 'Alt') { lookFree(); e.preventDefault(); return; } // Alt：先把鼠标放出来点按钮
    {
      const k=!uiOpen()&&PP.ROAM_INPUT.down(fp.keys,e);
      if(k){
        // 等路径计算、穿门教学和已经出发，都在收到手动方向时立即交还。
        if(k!=='run'&&k!=='crouch'){
          if(atRest){
            fp.walkPressedAt=performance.now();
            PP.ROAM_INPUT.watchTap(fp,destId(),k,fp.walkPressedAt);
          }
          fp.auto=fp.mapGoal=fp.through=null;
        }
        e.preventDefault();return;
      }
    }
    if(e.code==='Space'&&!e.altKey&&!e.metaKey){
      if(uiOpen()||e.defaultPrevented)return;
      // 按住仅在水中持续上浮。再次起跳或打开滑翔翼都要松开后重新按下。
      if(!e.repeat){
        if(atRest)fp.walkPressedAt=performance.now();
        fpGlideKey();fp.keys.add('up');fpJump();
      }
      e.preventDefault();return;
    }
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    /* 按键照成熟游戏来：E / F 互动（GTA / 原神）、M 或 Tab 地图、按住 Alt 放出鼠标（原神）、Ctrl / C 蹲（GTA）、V 视角、滚轮镜头远近（原神）；没有快捷栏，看着东西点一下就做对的事、H 或 F1 按键说明 */
    if (e.code === 'Tab' || e.code === 'KeyM') { if(!e.repeat)toggleMap(); e.preventDefault(); return; }
    if(e.code==='KeyN'&&!uiOpen()&&!bigMap&&!fpMenu){if(!e.repeat)fpAct('journal');e.preventDefault();return;}
    if(e.code==='KeyL'&&!uiOpen()&&!bigMap&&!fpMenu){if(!e.repeat)fpFish();e.preventDefault();return;}
    if(e.code==='KeyJ'&&!uiOpen()&&!bigMap&&!fpMenu){if(!e.repeat)coffeeSip();e.preventDefault();return;}
    if (e.code === 'KeyE' || e.code === 'KeyF' || e.code === 'Enter') { if(uiOpen())return; e.preventDefault(); e.stopImmediatePropagation(); if(!e.repeat)fpUse(null,e.shiftKey?-1:1,true); return; }
    if (e.code === 'KeyP') { if(!e.repeat)fpAct('menu'); e.preventDefault(); return; } // P：设置（视角、镜头、画质）
    if(e.repeat&&['KeyH','F1','KeyR','KeyV','KeyC','KeyX','KeyZ','KeyB','KeyQ'].includes(e.code))return;
    if (e.code === 'KeyH' || e.code === 'F1') { fpAct('keys');e.preventDefault();return; }
    if (e.code === 'KeyR') { fpRescue(true); e.preventDefault(); return; }
    if(e.code==='KeyV'){e.preventDefault();cycleCamera();return;}
    if (fp.swim && (e.code === 'KeyC' || e.code === 'KeyX')) { fp.keys.add('sink'); e.preventDefault(); return; } /* 水里：按住 C 往下沉（不是蹲） */
    if (e.code === 'KeyC' || e.code === 'KeyX') { fp.crouchT = !fp.crouchT; PP.ui.toast(fp.crouchT ? '蹲下了（再按 C 站起来；按住 Ctrl 也能蹲）' : '站起来了', 1.2); e.preventDefault(); return; }
    if (e.code === 'KeyZ' && !fp.swim && !fp.air) { fp.pose = !fp.pose ? 'sit' : fp.pose === 'sit' ? 'lie' : null; fp.auto = null; PP.ui.toast(fp.pose === 'sit' ? '坐下歇会儿（慢慢回体力，走一步就起来）' : fp.pose === 'lie' ? '躺下（回体力更快，走一步就起来）' : '起来了', 1.4); e.preventDefault(); return; }
    if (e.code === 'KeyB') { foodPop(fp.p, L.vx0 + L.vw / 2, L.vy0 + L.vh / 2, true); e.preventDefault(); return; } // B：自己吃点东西（像原神的背包里点食物）
    if(e.code==='KeyQ'){e.preventDefault();PP.JOURNEY.fold();}
  });
  window.addEventListener('keyup', (e) => { flightDeck?.up(e.code);tideTrip?.up(e.code);if (!fp) return; if(fp.hearth?.glass&&PP.HEARTH.aim(fp,e.code,false))return; if(e.code==='KeyI')fp.keys.delete('pilot'); if (e.code === 'Space') fp.keys.delete('up'); if (e.code === 'KeyC' || e.code === 'KeyX') fp.keys.delete('sink'); if (e.key === 'Alt' && lookPref() && !fp.freeMouse && !fpMenu && !bigMap && !uiOpen()) { e.preventDefault(); lookGrab(); } }); // 松开 Alt：鼠标重新锁回画面（像原神）
  function releaseMotion(){
    if(!fp)return;
    PP.HEARTH?.stop(fp);fp.keys.clear();
    if(guided())walkControl.stop();
    if(fp.stride)PP.GROUND_STEP.skip(fp.stride,fp);
    fp.resumeSteps=1;fp.walkPressedAt=null;fp.last=performance.now();
  }
  window.addEventListener('blur',releaseMotion);
  window.addEventListener('pagehide',releaseMotion);
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden)releaseMotion();
    else if(fp){fp.resumeSteps=1;fp.last=performance.now();}
  });
  // 滚轮：拉远（第三人称）/ 拉近（第一人称）
  window.addEventListener('wheel', (e) => {
    if(!fp||sphere()||travelling()||!e.deltaY||fpMenu||uiOpen()||PP.uiPointer?.(e))return;
    e.preventDefault();e.stopImmediatePropagation();
    if(bigMap&&fp.depth){
      if(!e.ctrlKey&&!e.metaKey&&!e.altKey&&!e.target?.closest?.('input,textarea,select,[contenteditable=true]'))vale.mapWheel(e.deltaY);
      return;
    }
    if(bigMap){mapZoom(bigMap,bigMap.z*(e.deltaY<0?1.15:1/1.15),e.clientX,e.clientY);return;}
    if(fp.hearth?.glass||fp.hearth?.meal)return PP.HEARTH.focus(fp,Math.sign(-e.deltaY));
    // 触控板一个手势可能连续发出几十个极小事件。来回滑动时不累计旧方向。
    const now=performance.now(),inc=e.deltaY*(e.deltaMode===1?24:e.deltaMode===2?100:1);
    if(now-fp.scrollAt>190||!(fp.scrollY*inc>0))fp.scrollY=0;
    fp.scrollAt=now;
    fp.scrollY+=inc;
    if(Math.abs(fp.scrollY)<48)return;
    fp.scrollY=0;
    // 第一人称占一档，随后是 4、6、8 … 14。首末档不能被最小跟随距离卡死。
    const s=S(),d=fpDist();
    if(s.worldHigh){
      const z=+s.worldZoom||22;
      if(inc<0&&z<=11){s.worldHigh=false;s.fpDist=10;}
      else s.worldZoom=U.clamp(z+(inc>0?3:-3),11,49);
    }else{
      const next=inc>0?(d<.5?4:Math.min(14,d+2)):(d<=4?0:Math.max(4,d-2));
      if(next===d)return;
      if(next<.5)dropOrbit();
      s.fpDist=next;
      if(next>=.5)s.followDist=next;
    }
    fp._camT=null;
    fpBar();PP.save.soon();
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
    if(typeof PP!=='undefined'&&PP.MOORING?.contact?.(V.dest,u,v,z,height))return true;
    if(V.dest && PP.DEST.B[V.dest].country && z<2.5 && PP.COUNTRY3D.solid(V.dest,u,v,.2))return true;
    if(V.dest==='metro'&&PP.HARBOR3D?.hit(u,v,z,height))return true;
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
  function clearColumns(V,a,b,ring,foot,head){
    // 擦着低拱或台阶时，内圈按物理层同一组脚底、头顶算。外圈才加余量。
    const low=foot!==undefined?foot/VZ:ring===BODYC?.08/VZ:.069/VZ-1e-8;
    const high=head!==undefined?head/VZ:ring===BODYC?SWH/VZ:1.312/VZ+1e-8;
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
  // 水陆的碰撞体必须当场切换，视线可以随俯身、攀岸慢慢转移。进低过道时先压低头，
  // 贴岸时不把相机留在石阶下。按游戏时间推进，过程中仍然能随时游、跳和转向。
  const oldEyeZ=()=>(fp.camZ??fp.q.z)+(eyeAbove());
  function eyeInWater(){
    // 瞬时即可用水道导航，水雾和气泡等视线实际穿过水面再开启。
    if(!fp?.waterPose?.wet)return !!fp?.under;
    return oldEyeZ()<waterAt(fp.q.u,fp.q.v)?.z;
  }
  function waterPose(fromZ){
    const wet=fp.swim;
    fp.waterPose={wet,t:0,stroke:wet?0:1,from:U.clamp(fromZ-fp.q.z,.58,PH+4.5)};
    fp.eyeH=fp.waterPose.from;fp.land=0;fp._cam=null;
    stepWaterPose(0);
  }
  function stepWaterPose(dt){
    const p=fp.waterPose,q=fp.q;
    if(!p)return;
    if(p.wet!==fp.swim||fp.hearth||fp.lift||fp.pose||fp.crouch){fp.waterPose=null;return;}
    const end=p.wet?SWE:normalEye(),k=Math.min(1,(p.t+=dt)/.4);
    let h=p.from+(end-p.from)*k*k*(3-2*k);
    if(p.wet&&h>SWE){
      const roof=headroom(q.u,q.v,q.z,SWH,h+.35);
      h=Math.max(SWE,Math.min(h,fp.eyeH,roof-.35));
    }
    p.stroke=p.wet?k*k*(3-2*k):1-k*k*(3-2*k);
    fp.eyeH=h;fp.camZ=q.z;
    // 同一帧的拾取也要拿新骨架。站位不动时，时间仍会改变眼、手和脚的位置。
    fp._hero=fp._cam=null;
    if(k>=1)fp.waterPose=null;
  }
  function swimLand(u, v, g) {
    const eye=oldEyeZ();
    fp.swimDismiss?.();fp.swimDismiss=null;fp.springHint=0;
    Object.assign(fp.q, { u, v, z: g.z, lv: g.lv < 0 ? 1 : g.lv });
    fp._channel=fp.beacon=null;
    if(fp.bank)dropBank();
    fp.swim = false; fp.under = false; fp.atPond = false; fp.pondHint = false; fp.vz = 0; fp.air = false; fp.glide = false;
    fp.crouch = false; fp.crouchT = false; fp.auto = null; fp.pose = null; fp.safe = Object.assign({}, fp.q); fp.okUV = [u, v, g.z]; bodyNow = BODYH;
    waterPose(eye);
    fpSync();
  }
  function canWade(u,v,z,w){
    if(!w||z>=w.z)return true;
    if(z<w.z-.55)return false;
    return shoreAt(u,v,w)?.z===z;
  }
  function shoreAt(u, v, water, stepOut=false) {
    const g = surf(u, v, water.z + 2.1);
    // 游到自然岸边，膝下已能踩稳便起身。与入水线分开，免得一格里来回切换。
    const slope=stepOut&&!water.city&&destId();
    if (!isFinite(g.z) || g.z < water.z - (slope?1.73:.55) || g.z > water.z + 2.1 || bodyHits(u, v, g.z, BODYH)) return null;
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
      const g = shoreAt(nu,nv,w,true); if (g&&(!destId()||g.z-q.z<1.09)) { swimLand(nu,nv,g); return true; }
    }
    const next = waterAt(nu, nv); if (!next || bodyHits(nu, nv, q.z)) return false;
    q.u = nu; q.v = nv; return true; // 水平游泳不吸到水底，也不使用陆地跳跃状态
  }
  // U 只找路。I 按住才游，松手停在原地。北泉在水下按实际净空找回敞口。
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
    const pace=Math.min(12,6.3*fpSpd()*(K.has('run')?1.52:1));
    const rise=swimRate(1),sink=swimRate(-1);
    // 横游与升降有各自的速度。整帧按实际耗时分配，转弯不重置时间。
    let left=dt;
    while(left>1e-8&&b.index<b.path.length){
      const t=b.path[b.index],du=t[0]-q.u,dv=t[1]-q.v,dz=t[2]-q.z,d=Math.hypot(du,dv,dz);
      if(d<.00001){b.index++;continue;}
      const rate=dz?Math.min(pace,(dz>0?rise:sink)*d/Math.abs(dz)):pace;
      const step=Math.min(left*rate,d,.052),k=step/d,at=[q.u+du*k,q.v+dv*k,q.z+dz*k];
      if(!waterAt(at[0],at[1])||!b.service.clear(b.here,at)||bodyHits(...at))return retry();
      if(Math.hypot(du,dv)>.01){
        const turn=Math.atan2(dv,du)-fp.yaw;
        fp.yaw+=U.clamp(Math.atan2(Math.sin(turn),Math.cos(turn)),-step*.93,step*.93);
      }
      q.u=at[0];q.v=at[1];q.z=at[2];b.here=at;left-=step/rate;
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
    const t=PP.SPRING_GUIDE.strokes(fp,V,dt,speed,performance.now());
    fp.vz=0;
    if(!t||t.stop){end();return !!t;}
    const n=Math.max(1,Math.ceil(Math.max(Math.abs(t.du),Math.abs(t.dv),Math.abs(t.dz))/.074));
    // 水道距离计算包含投影比例。沿原航线缩短这一划，不能单独裁竖轴而偏离门洞。
    const scale=t.dz?Math.min(1,swimRate(t.dz)*dt/Math.abs(t.dz)):1;
    const a=t.du*scale/n,b=t.dv*scale/n,d=t.dz*scale/n;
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
    const q=fp.q,d=nz-q.z;
    if(Math.abs(d)<1e-8)return;
    const n=Math.ceil(Math.abs(d)/.15),dz=d/n;
    for(let i=0;i<n;i++){
      if(!bodyHits(q.u,q.v,q.z+dz)){q.z+=dz;continue;}
      // 沿最后一小段逼近实体，消除不同帧长下离海床的误差。接触后不积攒反向冲量。
      let clear=q.z,hit=q.z+dz;
      for(let pass=0;pass<6;pass++){
        const mid=(clear+hit)*.5;
        if(bodyHits(q.u,q.v,mid))hit=mid;else clear=mid;
      }
      q.z=clear;fp.vz=0;break;
    }
  }
  // 竖轴的格子比水平轴短。手动、跟游和寻岸共用终速，步速档只轻微影响水阻下的速度。
  function swimRate(dir){
    return (dir>0?5.8:5.1)*U.clamp(Math.sqrt(fpSpd()),.8,1.2)*(fp.keys.has('run')?1.56:1);
  }
  // 以指数阻力解析积分，同样的按键时长不受帧数影响，深水停划后滑出约半格。
  // 一横格相当于 2.45 个高程单位。正常划水约每秒 0.68 个身长，冲刺和升降沿用同一速度倍率。
  function swimPace(){
    return PP.GROUND_STEP.swimPace(fpSpd(),fp.keys.has('run'));
  }
  function swimDepth(dt,water){
    const q=fp.q,K=fp.keys,C=water.city;
    const pond=!C?.POND||C.inPond(q.u,q.v,-.4),surface=water.z-SWE+.35;
    const cap=pond?surface:Math.min(surface,(C.CEIL??-1.25)-.15-SWH);
    const up=K.has('up'),down=K.has('crouch')||K.has('sink'),dir=+up-+down;
    const depth=surface-q.z;
    if(dir||depth<.05||C)fp.floatIn=false;
    const trim=!dir&&(up||depth>1.1&&!fp.floatIn);
    const target=dir?dir*swimRate(dir):trim?0:fp.floatIn?U.clamp(depth*6,0,4.81):U.clamp(depth*1.8,0,1.6);
    const resistance=trim?13.5:6,prev=fp.vz;
    fp.vz=target+(prev-target)*Math.exp(-resistance*dt);
    if(trim&&Math.abs(fp.vz)<.001)fp.vz=0;
    swimVertical(Math.min(cap,q.z+target*dt+(prev-fp.vz)/resistance));
    if(q.z>=cap-.0001&&fp.vz>0)fp.vz=0;
  }
  function fpJump() { if (!fp || fp.swim || fp.air || fp.p.action !== 'fp') return; const k = U.clamp((fp.spd || 0) / PP.GROUND_STEP.run, 0, 1); fp.vz = JUMP * (fp.crouch ? 0.7 : 1 + 0.18 * k * k); fp.air = true; fp.fallZ = fp.q.z; }
  // ---- 鼠标：锁住（转头）/ 拖动 / 触屏滑 ----
  // 鼠标转头：把鼠标锁在画面里（光标藏起来），移动鼠标 = 转头，单击 = 用准星对着的东西；M 或菜单开关；Alt 先松开鼠标；Esc 是老板键
  let lookBye = false, lookT = 0, lookLostT = -1e9, lastPT = 'mouse';
  window.addEventListener('pointerdown', (e) => { lastPT = e.pointerType || 'mouse'; }, true);
  function stageEl() { return document.getElementById('stage'); }
  function lookPref() { return S().fpMouse !== false; }
  function lookOn() { return !!fp && !!document.pointerLockElement && document.pointerLockElement === stageEl(); }
  function lookGrab() {
    if(guided()||fp?.rail||flightDeck?.active())return;
    if (!fp || sphere() || travelling() || lookOn() || fpMenu || bigMap) return; const el = stageEl(); if (!el || !el.requestPointerLock) return;
    try { window.petAPI && window.petAPI.focusWin && window.petAPI.focusWin(); } catch (e) {}
    try { const r = el.requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch (e) {}
  }
  /* 第一人称里弹出了要点的东西（选种子、菜单、面板）：先把鼠标松开让你点，点完关掉再锁回去 */
  const uiOpen = () => !!document.querySelector('.seedpick,.orb-pop,.menu,.panel,.petbar.is-open');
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
    if (document.pointerLockElement && (!fp || travelling() || sphere() || !lookPref() || fp.freeMouse || fpMenu || bigMap || uiOpen())) { if (fp && uiOpen()) fp.popFree = true; lookFree(); return; } // 刚锁上时已经关掉 / 退出 / 开了菜单
    if (on) { lookT = performance.now(); PP.ui.toast('鼠标锁在画面里了：移动鼠标转向 · 按住 Alt 放出鼠标', 2.4); } else if (!self && fp) { lookLostT = performance.now(); if (performance.now() - (PP.lastEscTap || -1e9) < 600 && PP.panic) PP.panic(); } // 锁着鼠标时按 Esc：浏览器先吃掉这一下，用全局按键听到的那次来当老板键 // 锁着鼠标时按 Esc：浏览器先吃掉这一下，用全局按键听到的那次来当老板键
    PP.refreshInteractive && PP.refreshInteractive(); if (fp) fpBar();
  });
  PP.lookLostRecently = () => performance.now() - lookLostT < 600;
  /* 不锁鼠标时：记住鼠标在哪（指着什么、要不要在边上转头） */
  window.addEventListener('mousemove', (e) => { if (!fp || lookOn() || travelling() || sphere()) return; if(fp.rail&&L){tideTrip.hover(e.clientX-L.vx0,e.clientY-L.vy0,L.vw,L.vh);return;} if(flightDeck?.active()&&L){(flightDeck.chart()||fp.voyage).pointer=[e.clientX-L.vx0,e.clientY-L.vy0];return;} fp.mx = e.clientX; fp.my = e.clientY; fp.overUI = !!PP.uiPointer?.(e); }, true);
  document.addEventListener('mouseleave', () => { if (fp) fp.mx = null; });
  window.addEventListener('blur', () => { if (fp){fp.cancelTurn?.();fp.mx=null;} });
  const turnBy = (dx, dy, k) => { dropOrbit(true);if(Math.abs(dx)+Math.abs(dy)>2){fp.keys.delete('pilot');if(fp.lift)fp.lift.free=true;} if(fp.work?.verb==='grind'||fp.work?.cafeJob&&fp.work.st)return; const s = S(); fp.yaw += dx * k * (s.fpInvX ? -1 : 1); fp.pitch = U.clamp(fp.pitch - dy * k * (s.fpInvY ? -1 : 1), -1.3, 1.3); };
  window.addEventListener('mousemove', (e) => {
    if (!lookOn()||!fp||travelling()||sphere()) return;
    if(e.movementX||e.movementY)noticeView();
    turnBy(U.clamp(e.movementX || 0, -150, 150), U.clamp(e.movementY || 0, -150, 150), 0.0024 * fpSens());
  }, true);
  for (const t of ['mousedown', 'mouseup', 'click', 'dblclick']) window.addEventListener(t, (e) => {
    if (!lookOn() || !fp || fp.popFree || travelling() || sphere()) return; e.stopImmediatePropagation(); e.preventDefault();
    if (t === 'mousedown' && e.button === 0) fpUse(null);
    if (t === 'mousedown' && e.button === 2) fpUse(null,-1); // 可转动的器具支持反向拨动
  }, true);
  function fpDown(x, y) {
    if(!fp||sphere()||travelling())return;
    fp.cancelTurn?.();
    const owner=fp;
    if(fp.rail){tideTrip.pointer(x-L.vx0,y-L.vy0);return;}
    if(flightDeck?.active()){flightDeck.click(x-L.vx0,y-L.vy0);return;}
    if(fp.depth&&!fpMenu&&vale.click(x,y,!!bigMap))return;
    if (bigMap) { mapDown(x, y); return; }
    if (fpMenu) { fpMenu = false; fpBar(); return; }
    if (!fp.depth&&!fp.lift&&miniHit(x, y)) { toggleMap(); return; }
    if(fp.tideButton?.(x,y)&&tideTrip?.facing()){tideTrip.board();return;}
    if (!guided() && lookPref() && !fp.freeMouse && !lookOn() && lastPT !== 'touch') { lookGrab(); return; } // 锁定模式下鼠标被放开了（切窗口回来）：点一下画面重新锁上
    // 拖动 / 触屏滑：默认“转镜头”（往左滑 → 往左看）；菜单里能改成“拽画面”
    const st={x,y,moved:false};G.uiDrag=true;
    const mv=ev=>{
      const dx=ev.clientX-st.x,dy=ev.clientY-st.y;
      if(!st.moved&&Math.hypot(dx,dy)<=6)return;
      // 方向键、斜坡和跨门也会调整朝向，只叠加上次鼠标采样之后的转角。
      st.x=ev.clientX;st.y=ev.clientY;st.moved=true;
      const sign=S().fpDrag==='grab'?-1:1;
      turnBy(dx*sign,dy*sign,.006*fpSens());
      document.body.style.cursor='grabbing';
    };
    const cancel=owner.cancelTurn=()=>{
      window.removeEventListener('mousemove',mv);window.removeEventListener('mouseup',up);
      if(owner.cancelTurn!==cancel)return;
      owner.cancelTurn=null;G.uiDrag=false;document.body.style.cursor='default';
    };
    const up=ev=>{
      const use=!st.moved&&!PP.uiPointer?.(ev)&&fp===owner&&owner.cancelTurn===cancel&&!travelling()&&!sphere();
      cancel();
      if(use)fpUse([ev.clientX,ev.clientY],ev.button===2||ev.shiftKey?-1:1);
      PP.refreshInteractive();
    };
    window.addEventListener('mousemove', mv); window.addEventListener('mouseup', up);
    try { window.petAPI && window.petAPI.focusWin && window.petAPI.focusWin(); } catch (e) {}
  }
  // ---- 走路、跳、掉 ----
  function fpStepTo(nu, nv) {
    if (fp.swim) return swimStep(nu, nv);
    if (!fp.air && entersBasket(nu,nv)) return false;
    const q = fp.q, st = stepAt(nu,nv,q.z); if (blocked(nu, nv, q.z,bodyNow,q)) return false;
    const g = surf(nu, nv, q.z + st); if (!isFinite(g.z) || cliffFace(nu,nv,g.z)) return false;
    // 站台的栅门只到腰部，助跑跳可以越过。吊篮运动中没有可着陆的地板，不能飞进井内。
    if(fp.air&&!destId()&&F.LIFT?.hits(nu,nv,g.z,bodyNow))return false;
    // 上升途中，脚侧能跨过低台，头顶却可能被屋檐卡住。踏进高于脚底的台面前先验实际落脚净空。
    // 下落靠近地面时继续检查桌缘。真正腾空越过障碍后仍允许贴檐横移。
    if ((!fp.air || g.z>q.z || (fp.vz<=0 && q.z-g.z<.65)) && blocked(nu,nv,g.z,bodyNow,q)) return false;
    q.u = nu; q.v = nv;
    if (!fp.air) { if (q.z - g.z > st) { fp.air = true; fp.vz = 0; fp.fallZ = q.z; } else { q.z = g.z; q.lv = g.lv; } }
    return true;
  }
  function fpMove(du,dv){
    const q=fp.q,n=Math.max(1,Math.ceil(Math.hypot(du,dv)/(.75*VX))),a=du/n,b=dv/n;
    for(let i=0;i<n;i++){
      if(fpStepTo(q.u+a,q.v+b))continue;
      if(!fp.air&&!fp.swim&&destId()==='metro'){
        const along=PP.COVE?.railSlide?.(q,a,b,bodyNow);
        if(along===false)return false; // 正撞木栏，不能再按两轴分别走出切向漂移。
        if(along&&fpStepTo(...along))continue;
      }
      // 正向受阻时沿较大的切向分量滑动。零分量不能算走通一步。
      if(!a||!b)return false;
      if(Math.abs(a)>=Math.abs(b)){
        if(!fpStepTo(q.u+a,q.v)&&!fpStepTo(q.u,q.v+b))return false;
      }else if(!fpStepTo(q.u,q.v+b)&&!fpStepTo(q.u+a,q.v))return false;
    }
    return true;
  }
  /* 站在楼层地面上（不是屋顶、外沿、树上）：只有这种地方才记成「上次站稳的地方」 */
  function onFloor(q) {
    if(cliffFace(q.u,q.v,q.z))return false;
    if(!destId()&&q.lv===0&&q.z>Z[0]-STEP&&Math.hypot(q.u-24,q.v-24)<6.15&&
      PP.RAVINE?.outcrop?.(q.u,q.v,q.z,.06))return true;
    if(!navC||navC.V!==vox){
      const id=destId();
      return id ? Math.abs(q.z-PP.DEST.walkZ(id,q.u,q.v))<=STEP :
        q.lv===0?Math.abs(q.z-(F.AREA.floor0(q.u,q.v)??Infinity))<=STEP:
        q.lv>0&&Math.abs(q.z-Z[q.lv])<=STEP&&area().inF(q.lv,q.u,q.v);
    }
    const i=gi(q.u),j=gi(q.v),k=j*GN+i;
    return i>=0&&j>=0&&i<GN&&j<GN&&navC.g[q.lv]?.[k]===1&&Math.abs(navC.h[q.lv][k]-q.z)<.8;
  }
  /* 脚下这层有地板、只是站在箱子桌子上（不高）：不算跑出去了 */
  function overFloor(q) { if (!navC) return true; const i = gi(q.u), j = gi(q.v); if (i < 0 || j < 0 || i >= GN || j >= GN) return false; const k = j * GN + i, g = navC.g[q.lv]; return !!g && g[k] > 0 && q.z - navC.h[q.lv][k] < 6; }
  function fpRescue(manual=false){
    if(fp?.depth)return vale.restoreStep();
    if(fp?.hearth)PP.HEARTH.stop(fp);
    if(!fp)return;
    const s=fp.safe;
    // 摆过家具、关掉地图、重新载入旧档后，上一个安全点也得重新验脚底和净空。
    const id=destId();
    let at=(s&&!cliffFace(s.u,s.v,s.z)&&(id?readStanding(s,id):clearStandingSpot(s)))||dryReturn(fp.q);
    // 立足点即使能站，也未必有回头路。手动脱困不能把角色送回脚下同一格。
    if(id&&at&&manual&&Math.hypot(fp.q.u-at.u,fp.q.v-at.v,fp.q.z-at.z)<.93)
      at=dryReturn(fp.q)||at;
    if(!at)return;
    // 读入的是同一块窄台时，手动脱困要有实际位移。优先在本层找一处邻近的宽地。
    if(manual&&!destId()&&!fp.air&&!fp.swim&&fp.q.lv===0&&
       (at.lv!==0||Math.hypot(fp.q.u-at.u,fp.q.v-at.v,fp.q.z-at.z)<.5)){
      at=ravineReturn(fp.q,true)||at;
    }else if(manual&&!destId()&&Math.hypot(fp.q.u-at.u,fp.q.v-at.v,fp.q.z-at.z)<.5&&!free(area(),at.u,at.v,at.lv)){
      const [u,v]=nearFree(area(),at.u,at.v,at.lv);
      if(Math.hypot(u-at.u,v-at.v)<=5)at=clearStandingSpot({u,v,lv:at.lv})||at;
    }
    fp._channel=fp.beacon=fp.mapGoal=fp.bankAim=fp.through=null;
    if(fp.bank)dropBank();
    Object.assign(fp.q,at);fp.safe=at;fp.okUV=[at.u,at.v,at.z];
    fp.glide=fp.swim=fp.under=fp.atPond=fp.air=fp.crouch=fp.crouchT=false;
    fp.vz=fp.offT=fp.stuckT=fp.spd=0;
    fp._hero=fp.auto=fp.pose=fp._cam=fp._camT=fp.camZ=fp.eyeH=fp.waterPose=fp.lastP=null;
    bodyNow=BODYH;fpSync();
    PP.ui.toast('已回到站得稳的地面',1.4);
  }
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
        if(!Number.isFinite(g.z)||cliffFace(x,y,g.z)||Math.abs(g.z-nz)>4||blocked(x,y,g.z)||blocked(x,y,Math.max(g.z,nz)))continue;
        q.u=x;q.v=y;
        return g;
      }
    }
    return null;
  }
  // 主角的世界位置归漫游控制器所有。桌面行为结束或被打断后，先恢复接管，
  // 再测这一帧的步速。只有玩家派去执行的城堡任务可以提供另一个落脚点。
  function controlActor(blocked){
    const wanted=S().mode==='mini'&&S().miniMain||S().mainId;
    if(wanted&&fp.p.d.id!==wanted||!G.pets.includes(fp.p))fpRetarget();
    const p=fp.p,K=fp.keys;
    if(!G.pets.includes(p)||p.held){fpStop(true);return false;}
    const wasFollowing=fp.followTask===p;
    fp.followTask=null;
    if(p.action==='fp')return true;
    const manual=!blocked&&(K.has('f')||K.has('b')||K.has('l')||K.has('r')||fp.auto||fp.mapGoal||fp.depth?.go);
    const home=!fp.depth&&!destId();
    const task=home&&(p._byYou||p.iw||wasFollowing);
    if(p.action&&!manual&&(task||p.action==='fed')){
      if(task&&p.iw)fp.followTask=p;
      return true;
    }
    // 同一位置对象要供本步的手动行走、地形检测与镜头一起使用。
    const foot=task&&p.ip?{...p.ip}:null;
    if(p.action)p.interrupt(true);
    if(foot&&Number.isFinite(foot.u+foot.v+(foot.z??Z[foot.lv]))){
      Object.assign(fp.q,{u:foot.u,v:foot.v,z:foot.z??Z[foot.lv],lv:foot.lv});
      fp.air=false;fp.vz=0;
    }
    p.iw=p.isleSpot=null;p._byYou=false;
    fpSync();p.run('fp',A.fpCtl);
    return true;
  }
  // 按住场景拖动是在转头，仍要接收方向、跑步、游泳。只有拖窗体和界面才暂缓脚步。
  const draggingUI=()=>G.uiDrag&&!fp.cancelTurn;
  function fpTick(dt,frameTime) {
    if(!fp||flightDeck?.step(dt)||tideTrip?.step(dt))return;
    const panel=uiOpen(),blocked=fpMenu||bigMap||panel||document.hidden||draggingUI();
    if(blocked&&fp.keys.size)fp.keys.clear();
    if(!controlActor(blocked))return;
    if(lookOn()&&panel)popCheck();
    const {u,v,z}=fp.q,from=destId();
    // 纵谷切镜或同一帧二次绘制只预热下一段。不要把一个零时长的绘制当成松开了前进键。
    if(fp.depth&&dt===0&&fp.stride?.owner===fp.p&&fp.stride.sp===fp.p.d.species&&
        !blocked){
      vale.prepare();return;
    }
    const land=!fp.air&&!fp.swim&&!fp.glide&&!fp.lift;
    // 起身的第一步就要承重。等移动完成后才解坐姿会漏掉这一帧的步态。
    if(fp.pose&&!blocked&&(fp.auto||fp.air||fp.keys.has('f')!==fp.keys.has('b')||fp.keys.has('l')!==fp.keys.has('r')))fp.pose=null;
    const step=PP.GROUND_STEP.start(fp,from,dt,blocked,!!S().reduceMotion);
    if(fp.depth){
      vale.step(dt,blocked||fp.p.action!=='fp',!!(sphere()||travelling()));
      bodyNow=BODYH;return;
    }
    try {fpTick0(dt,frameTime,blocked);} finally {bodyNow=BODYH;}
    if(fp&&!destId())vale?.consider();
    if(fp?.depth)return;
    if(!fp||dt<=0)return;
    if(fp.waterPose)stepWaterPose(dt);
    if(from==='farm'&&destId()===from&&land&&!fp.air&&!fp.swim&&!fp.auto&&!fp.mapGoal&&!fp.work){
      // 让出真正的脚步，仍逐段检查侧柱。转回身时保留脚下位置，不把人吸回台前。
      const away=PP.COUNTRY3D.millStep(fp.q,fp.yaw,fp.p.d.species);
      if(away>1e-5)fpMove(away,0);
    }
    const id=destId(),speed=Math.hypot(fp.q.u-u,fp.q.v-v)/dt;
    // 被台沿挡住时双脚没有前进，不能因一直按着方向键在原地摆臂。
    PP.GROUND_STEP.finish(fp,step,id);
    fp.planted=land&&from===id&&speed<.113;
    fp.spd=fp.air?fp.spd:(fp.spd||0)+(speed-(fp.spd||0))*Math.min(1,dt*10);
    if(PP.TRACKS&&land&&from===id&&speed>.001){
      const b=id&&PP.DEST.B[id],weather=wfx();
      PP.TRACKS.walk(fp,id,u,v,z,dt,frameTime??performance.now(),b?.snowy||snowy(),weather.snow>0||weather.rain>0);
    }
  }
  function edgeLook(dt){
    const K=fp.keys;
    if (!guided() && !K.has('pilot') && !fp.cafeManual && !lookOn() && fp.mx != null && !fp.overUI && !fpMenu && !bigMap && !G.uiDrag && L && !uiOpen()) { const bx = L.vw * 0.12, by = L.vh * 0.12, mx = fp.mx - L.vx0, my = fp.my - L.vy0;
      if (mx >= 0 && mx <= L.vw && my >= 0 && my <= L.vh) { const kx = mx < bx ? -(1 - mx / bx) : mx > L.vw - bx ? 1 - (L.vw - mx) / bx : 0, ky = my < by ? 1 - my / by : my > L.vh - by ? -(1 - (L.vh - my) / by) : 0;
        fp.yaw += kx * 2.2 * dt * fpSens(); fp.pitch = U.clamp(fp.pitch + ky * 1.1 * dt * fpSens(), -1.3, 1.3); } }
  }
  function fpTick0(dt,frameTime,paused) {
    if(destId()==='metro')harborTick(dt);
    else if(destId())PP.TOWNLIFE?.update(destId());
    if(destId()==='brook'&&fp.under&&!sphere()&&!travelling()&&!fpMenu&&!bigMap&&!document.hidden&&!uiOpen())PP.ANGLING?.observe?.(fp);
    const p=fp.p;
    if(fp.wheel)PP.THERMOSCOPE.step(fp,dt,fpMove,fpSpd(),destId()||bigMap||fpMenu||uiOpen());
    if(fp.cookApproach&&PP.COOKERY.stride(fp,dt,fpMove,destId()||bigMap||fpMenu||uiOpen()))return;
    // 看图或读菜单时保留路线和当前路点。不要一边清空步速一边仍用导航推进位置。
    // 离地时继续落地，专属互动和电梯各走自己的计时。
    if(paused&&fp.auto&&!fp.air&&!fp.lift&&!fp.work&&!fp.hearth&&p.action==='fp'){
      p.anim=fp.pose||'idle';fpSync();return;
    }
    if(fp.auto?.spring&&fp.auto.i>=fp.auto.pts.length&&descendSpring(fp.auto.spring,dt)){fpSync();return;}
    if(fp.stair&&riseFromPool(dt)){fpSync();return;}
    if(fp.dewApproach&&dewApproach(dt)){fpSync();return;}
    if(fp.auto?.rest&&restStep(dt)){fpSync();return;}
    if(fp.auto?.flower&&potStep(dt)){fpSync();return;}
    if(fp.pierApproach&&PP.HEARTH.pierStep(fp,dt,fpMove,fpSpd(),destId()||bigMap||fpMenu||uiOpen())){
      fpSync();return;
    }
    if(fp.lift){
      if(destId()||p.action!=='fp'){liftRelease();return;}
      liftStep(dt);return;
    }
    const K = fp.keys, q = fp.q;
    if(fp.hearth&&PP.HEARTH.step(fp,dt,!!(bigMap||fpMenu||destId()||uiOpen())))return;
    if(fp.millRelease&&(fp.work||destId()!=='farm'||performance.now()-fp.millRelease.at>=280))fp.millRelease=null;
    if(fp.work?.k==='dew')dewStep();
    else if(fp.work?.k==='flower')plantStep(frameTime);
    else if(fp.work?.k==='field')fieldStep();
    else if(fp.work?.site)countryStep();
    if(fp.work?.cafeJob)coffeeStep();
    if(fp.cafeManual&&(destId()||!cafeClose(PP.COFFEE3D.station(coffeeProp(fp.cafeManual)),.64)))fp.cafeManual=null;
    const cup=PP.COFFEE.record().cup;
    if(cup || fp.liveCup){
      fp.liveCup=!!cup;
      fp.cup=cup&&!cup.stowed&&!fp.swim&&!fp.fish&&!fp.wood&&!fp.glide&&(!fp.work||performance.now()>=fp.work.t0+fp.work.dur)?cup:null;
    }
    // 地图可先选点。导航分帧准备，手动移动立即取消，场景切换不继承旧目标。
    if(fp.mapGoal&&(K.has('f')||K.has('b')||K.has('l')||K.has('r')||K.has('tl')||K.has('tr')||
       fp.swim||fp.mapGoal.id!==destId()))fp.mapGoal=null;
    if((fp.mapGoal || bigMap || S().fpMap!==false) && (!navC || navC.V!==vox || fp.mapGoal)){
      const ready=navReady(fp.mapGoal?6:2);
      if(!paused&&ready&&fp.mapGoal&&!voxB){
        const goal=fp.mapGoal;fp.mapGoal=null;
        startMapWalk(goal);
      }
    }
    /* 按住 Ctrl 或按 C、X 切换蹲姿。肩膀还在低梁下时，松开也先不站起来。 */
    if(!fp.swim&&cliffFace(q.u,q.v,q.z)){fpRescue();return;}
    const crouching=K.has('crouch')||fp.crouchT;
    fp.crouch=!fp.swim&&!!(crouching||fp.crouch&&headroom(q.u,q.v,q.z,CROUCH)<BODYH+.3);
    bodyNow=fp.swim?SWH:fp.crouch?CROUCH:BODYH;
    let mv = (K.has('f') ? 1 : 0) - (K.has('b') ? 1 : 0), st = (K.has('r') ? 1 : 0) - (K.has('l') ? 1 : 0); const tn = (K.has('tr') ? 1 : 0) - (K.has('tl') ? 1 : 0);
    const ungripping=fp.millRelease&&performance.now()<fp.millRelease.free;
    if(ungripping)mv=st=0;
    if(fp.orbit&&(mv||st||tn||fp.auto||fp.mapGoal))dropOrbit(!!(mv||st||tn));
    if(fp.through){
      const walk=fp.through;
      if(!guided()||mv||st||tn||fp.air||fp.swim||fpMenu||bigMap||uiOpen()||walk.id!==destId()||
        performance.now()-walk.at>(walk.exit?3000:8000)||walk.exit&&portalLocal(q,walk.exit).depth<=-3.08)fp.through=null;
      else mv=1; // 和按 W 相同的移动、碰撞、开门检查。任意方向键均立即接管。
    }
    if(p.action!=='fp'){
      if(p.action!=='fed'){
        const at=p.isleSpot||ipOf(p),lv=p.isleLv??at.lv??q.lv;
        Object.assign(q,{u:at.u,v:at.v,lv,z:at.z??Z[lv]});
        fp.air=false;fp.vz=0;
        if(fp.followTask){
          fp.stride.routed=true;
          fp.stride.intent=p.iw?.run?PP.GROUND_STEP.walk:0;
        }
      }
      return;
    }
    const atMachine=ungripping||!!fp.wheel||fp.work?.verb==='grind'||!!fp.work?.cafeJob&&!!fp.work.st;
    if(!atMachine)fp.yaw += tn * 2.4 * dt; // → 往右转，← 往左转
    /* 不锁鼠标：鼠标移到画面左右边上就一直转头，上下边上抬头低头（越靠边转得越快） */
    if(!atMachine)edgeLook(dt);
    if(fp.sampleFocus){
      const a=fp.sampleFocus;
      // 只有人主动要求演示时才带视线。键鼠一动或离开，当帧交还给玩家。
      if(mv||st||tn||fp.mapGoal||fp.auto||fp.swim||fpMenu||bigMap||fp.air||uiOpen()||
        destId()!==a.id||Math.abs(a.yaw-fp.yaw)+Math.abs(a.pitch-fp.pitch)>.001){
        fp.sampleFocus=null;
      }else{
        a.k=Math.min(1,a.k+dt/a.duration);
        const t=a.k*a.k*(3-2*a.k);
        fp.yaw=a.yaw=a.start+a.delta*t;
        fp.pitch=a.pitch=a.from+a.tilt*t;
        fp._cam=fp._camT=fp.aim=fp.waitPick=null;fp.aimT=-Infinity;
        if(a.k>=1){
          fp.sampleFocus=null;
          fp.deskFocus={id:a.id,pitch:fp.pitch,yaw:fp.yaw};
        }
      }
    }
    // Z 坐下或躺下，休息时慢慢恢复体力。
    if (fp.pose) { mv = 0; st = 0; p.n.energy = Math.min(100, p.n.energy + dt * (fp.pose === 'lie' ? 0.6 : 0.25)); }
    // 地图上点了个地方：自己走过去（按方向键就停）
    if (fp.auto && !mv && !st && !paused) {
      const au = fp.auto;
      let t=au.pts[au.i];
      // 已经站在检验过的平层角点上，同一帧就迈向下一段。最后一步仍交给到站动作。
      while(t&&au.pts[au.i+1]&&!destId()&&t.lv>0&&!t.ramp&&!au.pts[au.i+1].ramp&&
          Math.hypot(t.u-q.u,t.v-q.v)<routeCorner(au.pts,au.i))t=au.pts[++au.i];
      if(au.address?.fire&&t)fp.pitch+=(-.126-fp.pitch)*(1-Math.exp(-5.918*dt));
      if(au.site?.field&&t){
        // 采花时视线在手腕下方。离开工位先抬头看路，快到下个落脚点才转向物件。
        const remaining=Math.hypot(au.site.x-q.u,au.site.y-q.v);
        const close=au.i===au.pts.length-1?liftEase(U.clamp((2.37-remaining)/1.93,0,1)):0;
        const slope=Math.atan2((PP.DEST.surfZ(au.site.id,t.u,t.v)-q.z)*.857,Math.max(1.916,Math.hypot(t.u-q.u,t.v-q.v)));
        const forward=-.179+U.clamp(slope,-.141,.119);
        const sight=close?fieldView(au.site):null;
        const target=sight?forward+(sight.pitch-forward)*close*fieldLookWeight(sight.yaw-fp.yaw):forward;
        fp.pitch+=U.clamp((target-fp.pitch)*(1-Math.exp(-6.271*dt)),-3.18*dt,3.18*dt);
      }
      // 下台阶时平面坐标会先到。等脚真正站稳再调整视角，避免落地时清掉钓位或门的朝向。
      const lineUp=!t&&!fp.air&&(au.site?.field||au.site?.kind==='mill'||au.site?.kind==='pump'||au.site?.kind==='press'||
        au.site?.kind==='compost'||au.fieldAct?.opening)&&!faceMill(au.site,dt);
      if (!t&&!fp.air&&!lineUp) { fp.auto = null;
        if(au.sailing){flightDeck?.nowBoard(au.sailing);return;}
        if(au.lift)liftFace();else if(au.address)faceAddress(au.address);else if(au.cafe)coffeeArrive(au.cafe);else if(au.site)countryFace(au.site,au.fieldAct);else if(au.animal)faceAnimal(au.animal,au.replanned);else if(au.learn){
        if(au.learn==='try'&&workshopAt(destId())&&!workshopPath(destId(),fp.q))lmkUse();
        else if(!PP.COTTAGES?.faceBench?.(destId(),fp)&&!PP.WILDLANDS?.faceBench?.(destId(),fp)){
          fp.yaw=Math.atan2(PP.DEST.landmark(destId()).v-fp.q.v,PP.DEST.landmark(destId()).u-fp.q.u);fp.pitch=-.162;fp._cam=null;
          PP.ui.toast('对准工坊按 E，看看当地的手艺',2.6);
        }
      }else PP.ui.toast('到啦', 1); }
      else if(t) { const du = t.u - q.u, dv = t.v - q.v, d = Math.hypot(du, dv);
        if (d < routeCorner(au.pts,au.i)) au.i++;
        else {
          const gate=au.address?.gate&&au.i===au.pts.length-1&&d<1.75?au.address:null;
          const fixedField=!!au.site?.field;
          const lastStep=(fixedField||au.site?.kind==='mill')&&au.i===au.pts.length-1&&d<(fixedField?1.739:1.35);
          const desired=lastStep&&fixedField?Math.atan2(au.site.v-au.site.y,au.site.u-au.site.x):Math.PI;
          const want=lastStep?desired:gate?Math.atan2(gate.v-q.v,gate.u-q.u):Math.atan2(dv,du);
          const dy=Math.atan2(Math.sin(want-fp.yaw),Math.cos(want-fp.yaw));
          fp.yaw+=fixedField?U.clamp(dy*(1-Math.exp(-12.57*dt)),-5.46*dt,5.46*dt):U.clamp(dy,-6*dt,6*dt);
          // 高速赶路时若正迎面跑向动物，只收短这一步。路标、转角与最终操作位照旧。
          const id=destId();
          const cruise=fp.swim?swimPace():PP.GROUND_STEP.guided(fp.stride,dt,d,fpSpd(),stepAt(q.u,q.v,q.z)>STEP,au.i===au.pts.length-1);
          const pace=id&&(cruise>5.8||id==='pasture')&&!fp.air&&!fp.swim&&!fp.glide?PP.DEST.walkPace(id,q,cruise,dt,au):cruise;
          const sp = pace * dt, k = Math.min(1, sp / d), u0 = q.u, v0 = q.v; fpMove(du * k, dv * k);
          // 自动跳：被矮东西（低于 3 格，比如花廊的木框、箱子）挡住走不动，就跳过去（像我的世界）
          if (!fp.air && Math.hypot(q.u - u0, q.v - v0) < Math.min(d,sp) * 0.3) { const nu = q.u + du / d * 0.45, nv = q.v + dv / d * 0.45, g2 = surf(nu, nv, q.z + 3.2); if (isFinite(g2.z) && g2.z > q.z + STEP && !blocked(nu, nv, g2.z) && wideTop(nu, nv, g2.z, du / d, dv / d)) fpJump(); }
          au.prog = (au.prog || 0) + Math.hypot(q.u - u0, q.v - v0); au.t = (au.t || 0) + dt; if (au.t > 1.2) { if (au.prog < 0.6) { /* 卡住了：先往左或右让开半步（擦着家具边的时候），再重新找路 */ { const tt = au.pts[au.i] || au.pts[au.pts.length - 1], ddu = tt.u - q.u, ddv = tt.v - q.v, dl = Math.hypot(ddu, ddv) || 1; for (const sd of [1, -1]) { const nu = q.u - ddv / dl * 0.6 * sd, nv = q.v + ddu / dl * 0.6 * sd, gg = surf(nu, nv, q.z + STEP); if (isFinite(gg.z) && Math.abs(gg.z - q.z) <= STEP && !blocked(nu, nv, gg.z)) { const ou = q.u, ov = q.v; fpMove(nu - ou, nv - ov); if (Math.hypot(q.u - ou, q.v - ov) > 0.01) break; } } } const last = au.pts[au.pts.length - 1], np = (au.retry || 0) < 3 && fpPlan(q, last.u, last.v, last.lv); if (np && np.length) fp.auto = { ...au, pts: np, i: 0, prog:0, t:0, retry: (au.retry || 0) + 1 }; else { fp.auto = null; PP.ui.toast('前面过不去了，换个地方试试', 1.6); } } else { au.t = 0; au.prog = 0; } } } }
    }
    // 建筑入口很窄。正对门洞时，提早让肩膀对准开口，转向或侧移马上交还控制。
    // 只修正本步的前进方向，不动注视方向。每一小步仍检查实心碰撞。
    const motor=fp.stride,manual=!!(mv||st);
    const coast=!manual&&!motor.lock&&!ungripping&&!fp.auto&&!fp.mapGoal&&!fp.bank&&!fp.fish&&!fp.work&&
      !fp.wheel&&!fp.cookApproach&&!fp.pose&&!bigMap&&!fpMenu&&!uiOpen()&&!motor.routed&&
      !motor.autolast&&!fp.swim&&!fp.glide;
    if(manual||coast&&(motor.vx||motor.vy)){
      const id=destId(),wet=!fp.swim&&!fp.air&&id?waterAt(q.u,q.v):null;
      const shallows=wet&&(wet.z-q.z>-.37);
      const drag=wet?1-.649*U.clamp((wet.z-q.z+.226)/2.05,0,1):1;
      const c=Math.cos(fp.yaw),s2=Math.sin(fp.yaw),n=Math.hypot(mv,st)||1;
      const u0=q.u,v0=q.v;
      let du=(c*mv-s2*st)/n,dv=(s2*mv+c*st)/n;
      if(!id&&!fp.air&&!st&&mv>0&&q.lv===1&&Math.abs(q.u-24)<1.27&&Math.abs(dv)>.958&&q.v>42.31&&q.v<50.8){
        const distance=(45.72-q.v)*Math.sign(dv);
        if(distance>-.28){
          const shoulder=U.clamp((24-q.u)*.336,-.32,.32);
          const pull=liftEase(U.clamp((distance+.28)/1.34,0,1))*liftEase(U.clamp((4.87-distance)/1.44,0,1));
          du+=(shoulder-du)*pull;
          dv=Math.sign(dv)*Math.sqrt(1-du*du);
        }
      }
      const flight=fp.swim||fp.glide;
      const cruise=fp.swim?swimPace():fp.glide?6.5*fpSpd():
        PP.GROUND_STEP.pace(motor,mv,st,K.has('run'),fp.crouch,shallows,drag,fpSpd());
      const speed=id&&(cruise>5.8||id==='pasture')&&manual&&!fp.crouch&&!fp.air&&!flight?
        PP.DEST.walkPace(id,q,cruise,dt,null,du,dv):cruise;
      const delta=flight?[du*speed*dt,dv*speed*dt]:
        PP.GROUND_STEP.direct(motor,dt,du,dv,manual?speed:0,fp.air,coast);
      const sp=delta?Math.hypot(...delta):0;
      if(sp>.0000001){
        const slope=!manual&&!fp.air?surf(q.u+delta[0],q.v+delta[1],q.z+STEP).z:q.z;
        if(!manual&&slope<q.z-STEP){motor.vx=motor.vy=0;}
        else fpMove(delta[0],delta[1]);
      }
      const advanced=Math.hypot(q.u-u0,q.v-v0);
      /* 自动跳（像我的世界）：被不高的东西（花盆边、长凳、箱子……不到 3 格）挡住、上面又站得下，就自己跳上去 */
      if (manual && !fp.air && !fp.swim && S().fpAutoJump !== false && advanced < sp * 0.3 && !(destId()==='farm'&&PP.COUNTRY3D.millSpace(q,fp.yaw))) { const nu = q.u + du * 0.45, nv = q.v + dv * 0.45, g2 = surf(nu, nv, q.z + 3.2); if (isFinite(g2.z) && g2.z > q.z + stepAt(q.u,q.v,q.z) && !blocked(nu, nv, g2.z) && headroom(nu, nv, g2.z) > bodyNow + 0.3 && wideTop(nu, nv, g2.z, du, dv)) fpJump(); }
    }
    // ---- 游泳 / 潜水：主岛水洞和传送目的地共用水陆转换 ----
    const LK=waterAt(q.u,q.v);
    const wade=LK&&!LK.city&&destId();
    const groundHere=!fp.swim&&LK&&q.z>=LK.z-(wade?2.07:.55)?surf(q.u,q.v,q.z+(wade?.47:.15)):null;
    const wading=groundHere&&Math.abs(q.z-groundHere.z)<(wade?.48:.15)&&!bodyHits(q.u,q.v,groundHere.z,BODYH);
    const inWater=!!(LK&&q.z<LK.z-.25&&!wading);
    if (inWater && !fp.swim) {
      const eye=oldEyeZ();
      // 沿陡坡横向入水时脚边可能已经跨过半个体素。先合上双腿再浮起，不能把脚留在斜面里。
      if(wade&&bodyHits(q.u,q.v,q.z)){
        const bottom=surf(q.u,q.v,q.z+1.08);
        if(bottom.z>q.z&&!bodyHits(q.u,q.v,bottom.z))q.z=bottom.z;
      }
      fp.floatIn=!!wade&&q.z>LK.z-4;
      stowWood();fp.glide=false;fp.swim=true;fp.air=false;fp.vz=fp.floatIn?0:U.clamp(fp.vz||0,-4,4);
      fp.crouchT=fp.crouch=false;fp.pose=null;bodyNow=SWH;
      waterPose(eye);
      fp.swimDismiss=PP.ui.toast('空格上浮，C 下潜。按住 Shift 加速，游到浅岸就能站稳。',3,true);
    }
    if (fp.bank&&!fp.swim)dropBank();
    if (fp.swim && !inWater) {
      const g = LK && shoreAt(q.u, q.v, LK);
      if (g && Math.abs(q.z - g.z) < 0.8) swimLand(q.u, q.v, g);
      else if (!LK) { fp.swim = false; fp.under = false; fp.atPond = false; bodyNow = BODYH; }
    }
    if (fp.swim && LK) {
      const assisted=LK.city?channelStroke(dt):bankStroke(dt);
      if(!fp.swim){fpSync();return;}
      if(!assisted)swimDepth(dt,LK);
      const CY2 = LK.city, underPond = !CY2 || !CY2.POND || CY2.inPond(q.u, q.v, -0.4);
      // 石阶下沿会把游泳身体挡在水面下约 1.6 格，这里也必须允许抓住阶沿上岸。
      fp.atPond = !!(CY2 && CY2.POND && underPond && q.z + SWE > LK.z - 1.9);
      fp.pondHint=fp.atPond;
      q.lv = 1; fp.air = false; fp.under = q.z + SWE < LK.z; fp.bob += dt * 3;
      p.anim='walk';fpSync();
      if((fp.saveT+=dt)>3){fp.saveT=0;fpRemember();}
      return;
    }
    fp.under = false;
    if (!fp.air && fp.glide) { fp.glide = false; fp.glideT = performance.now(); } // 落地收起滑翔伞
    // 竖直方向：跳起来 / 掉下去 / 落地
    const stH = stepAt(q.u,q.v,q.z), g = surf(q.u, q.v, q.z + stH);
    if (fp.air) {
      if (fp.glide) { fp.vz = Math.max(-4.5, fp.vz - GRAV * dt * 0.4); if (fp.vz > 0) fp.vz *= 0.9; } else fp.vz = Math.max(-70, fp.vz - GRAV * dt); let nz = q.z + fp.vz * dt; /* 叶子滑翔伞：慢慢往下飘 */
      if (!fp.glide && !fp.glideTold && fp.vz < -8 && !S().glideKnown) { const gb = surf(q.u, q.v, q.z); if (!isFinite(gb.z) || q.z - gb.z > 8) { fp.glideTold = true; PP.ui.toast('在往下掉——按一下空格，打开叶子滑翔伞慢慢飘下去', 2.6); } }
      /* 往上跳时头顶碰到天花板 / 楼板就停住往下掉（以前会穿过天花板，落到楼上或屋顶上，镜头卡在楼板里看着像屋顶消失、乱闪） */
      if (fp.vz > 0) { const hr = headroom(q.u,q.v,q.z,bodyNow,bodyNow+nz-q.z+.2); if (hr < 99) { const lim = q.z + Math.max(0, hr - (bodyNow + 0.2)); if (nz > lim) { nz = lim; fp.vz = 0; } } }
      const zMax=Math.max(nz,q.z)+STEP;
      let g3b=surf(q.u,q.v,zMax);
      if(fp.vz<=0 && Number.isFinite(g3b.z) && blocked(q.u,q.v,Math.max(nz,g3b.z))){
        const target=avoidEdge(q,zMax,nz);
        if(target)g3b=target;
        else {fp.vz=0;fp.auto=null;fpRescue();fpSync();return;}
      }
      if (fp.vz <= 0 && isFinite(g3b.z) && nz <= g3b.z) { q.z = g3b.z; q.lv = g3b.lv; fp.air = false; const h = fp.fallZ - q.z; fp.stride.impact=Math.max(0,-fp.vz); fp.vz = 0; if (h > 8) { fp.land = performance.now(); p.jolt && p.jolt(0, -3); } }
      else if (!isFinite(g3b.z) || nz < Z[0] - 30) { fpRescue(); return; }
      else { q.z = nz; q.lv = lvAt(q.z); }
    } else if (isFinite(g.z)) { if (q.z - g.z > stH) { fp.air = true; fp.vz = 0; fp.fallZ = q.z; } else { q.z = g.z; q.lv = g.lv;
        // 实体内想走却一秒都没挪动，重新核对安全点。蹲下钻进矮洞也须站得起来才能记位置。
        const want = mv || st || fp.auto, movedNow = fp.lastP ? Math.hypot(q.u - fp.lastP[0], q.v - fp.lastP[1]) : 1; fp.lastP = [q.u, q.v];
        if (blocked(q.u,q.v,q.z) && want && movedNow < .01) {
          fp.stuckT=(fp.stuckT||0)+dt;
          if(fp.stuckT>1){fpRescue();return;}
        }else{
          fp.stuckT=0;
          if(!g.ramp&&!fp.crouch&&(!fp.safeT||performance.now()-fp.safeT>300)&&onFloor(q)&&!blocked(q.u,q.v,q.z,BODYH)){
            fp.safe={...q};fp.safeT=performance.now();
          }
        }
      }
    }else{fpRescue();return;}
    if (!fp.air && !fp.swim && !blocked(q.u,q.v,q.z,BODYH)) fp.okUV=[q.u,q.v,q.z];
    /* 跑到屋顶、外沿上下不来：在地面以外待了一会儿、又不是在楼梯上，就提示按 R 回去 */
    if (!fp.air && !fp.pose && !onFloor(q) && !overFloor(q) && !area().ramps.some((r) => inRampF(r, q.u, q.v))) { fp.offT = (fp.offT || 0) + dt; if (fp.offT > 4 && !fp.offTold) { fp.offTold = true; PP.ui.toast('下不来了？按 R 回到刚才站的地面', 4); } } else { fp.offT = 0; fp.offTold = false; }
    p.anim = fp.air ? (fp.vz > 0 ? 'jump' : 'fall') : fp.pose ? fp.pose : (mv || st || fp.auto || fp.wheel?.walking) ? (K.has('run') || fp.auto ? 'run' : 'walk') : 'idle';
    fpSync();
    if ((fp.saveT += dt) > 3) { fp.saveT = 0; fpRemember(); }
  }
  // ---- 镜头 ----
  function normalEye(){
    return fp?.p?Math.max(.59,PP.PROTAGONIST.eyeLevel(fp.p)):2.02;
  }
  function eyeAbove(){
    return fp?.eyeH??(fp?.swim?SWE:normalEye());
  }
  // 先逐渐加速，中段匀速，接近炉台时再平稳停下。
  function cookEase(u,ramp){
    const q=u<ramp?u*u/(2*ramp):u>1-ramp?1-ramp-(1-u)*(1-u)/(2*ramp):u-ramp*.5;
    return q/(1-ramp);
  }
  // 炉前取景以自身瞳孔为原点。手与工具按真实比例运动，视野也不写回用户设置。
  // 打圈搅拌时只看锅，不追每一圈勺尖。视线换边要先于换手，避免近物擦过画边。
  function kitchenFrame(actor,h,aspect){
    const t=h.tools,[x,,z]=actor.frame.eye,s=t.scale;
    const sat=v=>Math.max(0,Math.min(1,v)),ease=v=>(v=sat(v),v*v*(3-2*v));
    const narrow=sat((1.6-aspect)/.6);
    const reach=sat((x/s+.28*t.lift-.479)/.522),low=sat((5.34-z/s)/.333);
    const rack=ease((t.stir-.779)/.733)*(1-ease((t.stir-1.61)/.646));
    const tilt=ease((t.pour-.031)/.569)*(1-ease((t.pour-.841)/.616));
    const left=(1-t.local.park)*(.069+.069*narrow)+(.087+.07*narrow+.1*low)*tilt;
    const right=(.078+.056*narrow)*t.local.park*(1-t.transferR)+(.264+.126*narrow)*rack;
    let yaw=t.face+right-left;
    let pitch=-(1.008+.105*reach-.112*narrow-.035*tilt+(.088+.082*narrow)*t.lift+.023*rack);
    // 由掌根与柄端的活动范围取最小横向开角。横屏时垂直方向还要看得到锅口。
    const prep=1-ease((t.pour-1.27)/.492),work=ease((t.pour-.04)/.49)*prep;
    const spin=ease(t.stir/.476)*(1-ease((t.stir-1.689)/.556));
    const width=1.046+.097*prep+.121*spin+.254*work+.067*rack+.138*t.lift;
    let fov=Math.max(2*Math.atan(width/aspect),(78+10*work+8*rack+8*t.lift)*Math.PI/180);
    // 按腕骨到掌根最远一点的角半径限制俯角，尽量少看见自己脚边和围巾。
    const f=actor.frame,c=Math.cos(right-left),b=Math.sin(right-left);
    const limit=Math.min(fov,110*Math.PI/180);
    const resting=h.state==='finish'?-1.235+.124*narrow:-1.296+.137*narrow;
    for(let i=0;i<2;i++){
      const [X,Y,Z]=f.wrists[i],contact=i?t.r:t.l;
      const w=(X-x)*c+(Y-f.eye[1])*b,h=Z-z;
      const rim=Math.asin(Math.min(1,.271*s/Math.hypot(w,h)));
      // 换握时暂时看承重那只手，放开的爪尖从画幅下缘经过，也不牵着视线晃动。
      const loose=(t.load-contact)*.322;
      pitch=Math.min(pitch,Math.atan2(h,w)-rim+limit*.5-.039+loose);
    }
    pitch=resting+ease((t.load-.382)/.606)*(pitch-resting);
    if(aspect<.95){
      const steep=-(1.234+.161*reach-(.045+.075*low)*tilt-.099*t.lift-.016*rack);
      // 全屏可能是竖屏。倒入小碟时让视线多跟着持碟手两度，放回时平滑回到锅心。
      const portrait=ease((.95-aspect)/.2);
      const pour=ease((t.pour-.42)/.21)*(1-ease((t.pour-1.161)/.265));
      yaw-=portrait*.041*ease((x/s-.514)/.158)*pour;
      pitch+=portrait*(steep+.051*pour-pitch);
      // 主显示器竖放且全屏很窄时，掌边可以自然出画，优先让两根握柄留在锅旁。
      // 只在备料、搁碟时按同一双爪的实际支点取中，搅拌时不追勺尖。
      if(aspect<.71&&t.pour<1.531){
        const tall=ease((.71-aspect)/.1475),prep=1-ease(t.pour/.286);
        const set=ease((t.pour-.812)/.266)*(1-ease((t.pour-1.282)/.249));
        const a=Math.cos(yaw-t.face),b=Math.sin(yaw-t.face);
        pitch+=tall*(.056*set+.031*prep);
        const c=Math.cos(pitch),d=Math.sin(pitch);
        let sum=0;
        for(const hand of f.rig.cook){
          const u=hand.hub[0]-x,v=hand.hub[1]-f.eye[1],h=hand.hub[2]-z;
          sum+=(v*a-u*b)/Math.max(.28,c*(u*a+v*b)+h*d);
        }
        yaw+=tall*Math.max(-.126,Math.min(.085,sum*(1.053*prep+.789*set)));
      }
    }
    if(h.recipe?.oven){
      // 烘盖打开时最高的铜沿和双爪下缘夹出上下界。中途合盖也不反复推拉镜头。
      const oven=ease((t.stir-1.812)/.454)*(1-ease(t.up/.815));
      const top=Math.atan2(3.425*s+1.398-z,2.024*s+.592-x);
      const bottom=Math.atan2(3.46*s-z,.337*s-x);
      pitch+=oven*((top+bottom)*.5-pitch);
      fov+=oven*Math.max(0,top-bottom+.068-fov);
    }
    // 灶前先看锅架，再看爪尖。收手后不把视线一路带到衣摆。
    // 进出镜头沿整段动作缓起缓停，即使原来正在抬头看梁柱也不会突然甩头。
    const u=h.state==='unfold'?sat(h.time/.789):h.state==='finish'?sat((1.069-h.time)/.742):1;
    return {yaw,pitch,fov:Math.min(fov,110*Math.PI/180),blend:cookEase(u,.134)};
  }
  // Esc 提前放下或中途因材料变化离开时，炉台的收架动画不会再执行。
  // 只暂存最后一帧镜位，不持有食谱、人物模型或材料。第一人称仍从当前眼睛看出去。
  function cookView(cam,valid){
    const h=fp.hearth,q=fp.q,now=fp.last||0,v=fp._cookView;
    if(S().reduceMotion||S().worldHigh||fp.orbit||fp.bankAim||fp.auto||fp.swim||fp.air||fp.pose||destId()){
      fp._cookView=null;
      return cam;
    }
    if(h?.kind==='cook'){
      if(h.still||h.state==='finish'&&h.time>.704){fp._cookView=null;return cam;}
      fp._cookView={at:now,u:q.u,v:q.v,z:q.z,who:fp.p.d.species,turn:fp.yaw,look:fp.pitch,
        eye:cam.third?cam.eye:null,yaw:cam.yaw,pitch:cam.pitch,fov:cam.fov,third:cam.third};
      return cam;
    }
    if(!v)return cam;
    // 玩家有新的移动、转头或切换视角指令时，立即将控制权交回。
    const duration=v.third?893:769;
    if(h||!!cam.third!==!!v.third||v.turn!==fp.yaw||v.look!==fp.pitch||v.who!==fp.p.d.species||
       Math.hypot(q.u-v.u,q.v-v.v,q.z-v.z)>.04||now<v.at||now-v.at>=duration){
      fp._cookView=null;
      return cam;
    }
    const u=(now-v.at)/duration,w=1-cookEase(u,.204);
    if(valid&&v.eye){
      // 远处墙面的避让量按体素变化。收镜期间平滑落点，避免吊灯下突然多移半格。
      const p=v.end??=cam.eye.slice();
      const follow=1-Math.exp(-Math.max(1,now-(v.time??now))*.012);
      v.time=now;
      for(let j=0;j<3;j++)p[j]+=(cam.eye[j]-p[j])*follow;
      const x=p[0]+w*(v.eye[0]-p[0]),y=p[1]+w*(v.eye[1]-p[1]);
      const z=p[2]+w*(v.eye[2]-p[2])-.43*Math.max(0,p[2]-v.eye[2])*Math.sin(Math.PI*w);
      if(!valid(x,y,z)||bodyHits(x,y,z-.113,.236)){
        fp._cookView=null;
        return cam;
      }
      cam.eye=[x,y,z];
      cam.third+=w*(v.third-cam.third);
    }
    const turn=v.yaw-cam.yaw;
    cam.yaw+=w*Math.atan2(Math.sin(turn),Math.cos(turn));
    cam.pitch+=w*(v.pitch-cam.pitch);
    cam.fov+=w*(v.fov-cam.fov);
    return cam;
  }
  // 手摇磨取景。视线落在两边的轴座之间，摇柄每转一圈不牵着头左右追。
  // 只调眼睛转向和镜头开角，眼位、动作、器物和跟随视角共用。
  function millFrame(actor,cam,aspect){
    const {load}=actor.mill;
    const sat=q=>Math.max(0,Math.min(1,q));
    const w=load*load*(3-2*load);
    const low=sat((5.17-actor.frame.eye[2])/.85);
    const limit=Math.min(130,Math.max(110,2*Math.atan(1.209/aspect)*180/Math.PI));
    const view=Math.min(limit,Math.max(86+low*10,2*Math.atan((1.047+.235*low)/aspect)*180/Math.PI));
    const pitch=-1.222+.117*low;
    const angle=Math.PI-cam.yaw;
    cam.yaw+=w*Math.atan2(Math.sin(angle),Math.cos(angle));
    cam.pitch+=w*(pitch-cam.pitch);
    cam.fov+=w*Math.max(0,view*Math.PI/180-cam.fov);
    return cam;
  }
  // 从身后绕到栈道的侧面。沿肩膀外侧走弧线，避免在两台相机之间直穿头部。
  // 拖动、连续换视角或中途收杯均从上一帧重新出发，不重置动作本身。
  function pierView(ray,actor,free){
    let path=fp._pierView;
    const dock=fp.hearth?.dock&&actor?.pier;
    if(path&&(path.owner!==fp.p||destId()||fp.hearth&&!dock||fp.swim||fp.lift||
       fp.bankAim||Math.hypot(fp.q.u-F.TAP.u,fp.q.v-F.TAP.v)>3.6))path=fp._pierView=null;
    if(fp.pierApproach&&!dock){
      const cam=fpCam1(ray);
      fp._pierView={owner:fp.p,mode:'walk',cam};
      return cam;
    }
    if(path?.mode==='walk'&&!dock)path=fp._pierView=null;
    if(!dock&&!path)return null;
    const now=fp.last||0,head=ray.eye;
    const mode=!dock?'leave':free?'free':fpDist()<.5?'eyes':S().worldHigh?'high':'follow';
    const ordinary=!dock||free||!path?fpCam1(ray):null;
    const end=!dock||free?ordinary:pierFrame(head,L.vw/L.vh,actor);
    if(dock&&!free){
      // 离开近景时交还给常规悬臂，不带回上一次切镜前的跟随距离。
      fp.boomTime=now;fp.boom=Number(mode==='high');
      fp.camD=fp.boom?U.clamp(+S().worldZoom||22,11,49):fpDist();
    }
    if(path?.mode!==mode){
      const from=path?.cam||ordinary;
      const travel=Math.hypot(from.eye[0]-end.eye[0],from.eye[1]-end.eye[1],(from.eye[2]-end.eye[2])/ZK3);
      const delay=path&&path.mode!=='walk'?0:fp.hearth.t*1000;
      path=fp._pierView={owner:fp.p,mode,from,at:now-delay,span:U.clamp(361+travel*54,361,875)};
    }
    const w=S().reduceMotion?1:liftEase(U.clamp((now-path.at)/path.span,0,1));
    if(!path.from||w>=1){
      if(!dock)fp._pierView=null;
      path.from=null;
      return path.cam=end;
    }
    const b=path.from;
    const mix=(a,z)=>a+w*(z-a),turn=(a,z)=>a+w*Math.atan2(Math.sin(z-a),Math.cos(z-a));
    let eye,yaw=turn(b.yaw,end.yaw),pitch=mix(b.pitch,end.pitch);
    const close=!b.third&&!b.pierSlide;
    if(close&&!end.third)eye=head;
    else if(close||!end.third){
      // 切到眼位时若直接插值视线，泵柄会滑到画外，中央只剩天空。
      // 让焦点随两端的视线一起移动，贴近脸时放慢镜头的位移。
      const t=close?w**1.56:1-(1-w)**1.56,a=close?head:b.eye;
      eye=end.eye.map((v,i)=>a[i]+(v-a[i])*t);
      const near=(1-t)*(b.third||1.15),far=t*(end.third||1.15);
      const x=near*Math.cos(b.pitch),y=far*Math.cos(end.pitch);
      const dx=x*Math.cos(b.yaw)+y*Math.cos(end.yaw),dy=x*Math.sin(b.yaw)+y*Math.sin(end.yaw);
      const dz=near*Math.sin(b.pitch)+far*Math.sin(end.pitch);
      const track=.74*liftEase(U.clamp(Math.hypot(dx,dy)/.517,0,1));
      const delta=Math.atan2(dy,dx)-yaw;
      yaw+=track*Math.atan2(Math.sin(delta),Math.cos(delta));
      pitch+=track*(Math.atan2(dz,Math.hypot(dx,dy))-pitch);
    }else{
      const {u,v}=fp.q,ax=b.eye[0]-u,ay=b.eye[1]-v,bx=end.eye[0]-u,by=end.eye[1]-v;
      const az=turn(Math.atan2(ay,ax),Math.atan2(by,bx));
      const r=mix(Math.hypot(ax,ay),Math.hypot(bx,by));
      eye=[u+r*Math.cos(az),v+r*Math.sin(az),mix(b.eye[2],end.eye[2])];
    }
    const back=Math.hypot(eye[0]-head[0],eye[1]-head[1],(eye[2]-head[2])/ZK3);
    return path.cam={eye,yaw,pitch,fov:mix(b.fov,end.fov),third:back<.48?0:Math.max(.6,back),pierSlide:back>.001};
  }
  // 在码头拍同一个取水动作。眼位必须留在头上，退到身后时从栈道一侧避开信箱。
  function pierFrame(head,aspect,actor){
    const h=fp.hearth,a=actor.pier;
    const narrow=U.clamp(1.41-aspect,0,.5)*2;
    if(fpDist()<.5){
      const w=liftEase(U.clamp(h.t/.373,0,1));
      const up=U.clamp((head[2]-4.85)/.89,0,1);
      const tilt=h.state==='sip'?a.tilt:0;
      const pitch=-.935-.16*up+.049*a.pass+.446*tilt;
      const bend=(1-a.pass)*.086;
      const field=Math.max(fpFov(),(89+13*narrow-6*a.pass)*Math.PI/180);
      return {eye:head,yaw:fp.yaw+w*bend,pitch:fp.pitch+(pitch-fp.pitch)*w,
        fov:fpFov()+(field-fpFov())*w,third:0};
    }
    const far=U.clamp((fpDist()-4)/10,0,1),high=!!S().worldHigh;
    const {u,v}=F.TAP;
    const ctr=[(fp.q.u+u)*.5,v-.533,3.546];
    const eye=[u+.174,v-3.473-.82*far,high?12.281:7.826+.858*far];
    const dx=ctr[0]-eye[0],dy=ctr[1]-eye[1],dz=(ctr[2]-eye[2])/ZK3;
    return {eye,yaw:Math.atan2(dy,dx),pitch:Math.atan2(dz,Math.hypot(dx,dy)),
      fov:(high?54:62+4*narrow)*Math.PI/180,third:Math.hypot(dx,dy,dz)};
  }
  // 泵表和桶腹是空闲时的准星落点。真正下压时视线移到两手之间，按最高的握柄
  // 一次定好开角，不随三下泵水来回追焦。镜头仍从角色双眼看，不移动身体。
  function leverFrame(cam,a,aspect){
    const w=fp.work;
    if(cam.third||w?.site!==a.lever||w.verb!==a.lever.kind||!w.dur)return;
    const part=U.clamp(((fp.last||performance.now())-w.t0)/w.dur,0,1);
    const amount=liftEase(U.clamp(Math.min(part/.159,(1-part)/.151),0,1));
    if(!amount)return;
    // 宽屏上方会出现工序提示，矮个伙伴稍抬头，保留指针和完整的表盘。
    const wide=a.lever.kind==='pump'?U.clamp((aspect-1)/.603,0,1):0;
    const pitch=-1.365+.223*wide;
    if(a.pressStart!==w.t0||a.aspect!==aspect||a.player!==fp.p.d.species){
      const eye=cam.eye,c=Math.cos(a.yaw),s=Math.sin(a.yaw);
      let spread=0;
      for(const p of a.grips){
        const x=(p[0]-eye[0])*ZK3,y=(p[1]-eye[1])*ZK3,z=p[2]-eye[2];
        const across=Math.abs(c*y-s*x),forward=x*c+y*s;
        const depth=forward*Math.cos(pitch)+z*Math.sin(pitch);
        spread=Math.max(spread,(across+.463)/(Math.max(.437,depth-.223)*Math.max(.68,aspect)));
      }
      a.view=Math.min(130*Math.PI/180,Math.max(1.432+.189*wide,2*Math.atan(spread)));
      a.pressStart=w.t0;a.aspect=aspect;a.player=fp.p.d.species;
    }
    const turn=a.yaw-cam.yaw;
    cam.yaw+=amount*Math.atan2(Math.sin(turn),Math.cos(turn));
    cam.pitch+=amount*(pitch-cam.pitch);
    cam.fov+=amount*Math.max(0,a.view-cam.fov);
  }
  function countryFrame(cam,actor,aspect){
    const w=fp.work;
    const placing=w?.placeYaw!=null;
    if(cam.third||!w?.site||!actor?.gaze&&!w.pickBed&&!w.manualEnd&&!placing&&!w.gather)return;
    // 一次动作只转动视线。拿草料时仍看得见槽口，铺秸秆时看得见根际。
    // 跟随手势的注视被玩家打断后，不重新夺取控制。
    const bed=/^(?:sow|pick|water|layHusk|layStraw|bundle|wheat|compost|mixGrounds|spreadGrounds|mixLitter|worm)$/.test(w.verb);
    const farm=/^(?:lineNest|nest|feed|fleece|milk|fruit|hive)$/.test(w.verb);
    if(!bed&&!farm)return;
    const t=U.clamp(((fp.last||performance.now())-w.t0)/w.dur,0,1);
    // 提篮在动作的 81% 才开始放低。果实刚到篮沿时缩窄视角，会先切掉左手拇指。
    const basket=!!w.gather||w.verb==='pick'||w.verb==='nest'||w.verb==='fruit'||w.verb==='fleece';
    const back=placing?(w.site.kind==='compost'?.215:.26):basket?.196:.285;
    let follow=1;
    if((basket||placing)&&w.look&&!w.manualEnd){
      const yaw=fp.yaw-w.look.yaw;
      const turn=Math.abs(Math.atan2(Math.sin(yaw),Math.cos(yaw)));
      const leave=Math.max((turn-.049)/.29,(Math.abs(fp.pitch-w.look.pitch)-.038)/.221);
      follow=1-liftEase(U.clamp(leave,0,1));
    }
    const weight=follow*liftEase(U.clamp(Math.min(t/(placing?.298:basket?.263:.276),(1-t)/back),0,1));
    // 奶杯和蜂蜜棒已经举到胸前，沿用双眼追随双手的俯角。抬头去看蜂箱会切掉瓶口和整只手。
    const pouring=w.verb==='milk'||w.verb==='hive';
    const pitch=placing?(w.verb==='lineNest'?-.965:w.site.kind==='fruit'?-1.069:w.site.kind==='compost'?-1.205:-1.211):
      pouring?cam.pitch:w.verb==='fleece'?-1.086:
      basket?-1.165:farm?-.811:w.verb==='layStraw'&&w.id==='orchard'?-.926:-1.014;
    if(w.manualEnd){
      cam.pitch=fp.pitch;cam.yaw=fp.yaw;
    }else if(w.gather&&actor?.frame&&(w.gather.feed||t<=.715||w.gather.spots.length===2&&t<=.842)){
      // 手先伸到枝上，再带着果实回到提篮。跟的是实物，不把眼睛挪到手腕外。
      const plan=w.gather,second=plan.spots.length===2&&t>=.5;
      const s=plan.spots[second?1:0],u=plan.spots.length===2?U.clamp((t-.049-(second?.451:0))/.451,0,1):plan.feed?1-t:t;
      const high=w.verb==='fruit';
      const focus=liftEase(U.clamp(Math.min(u/.192,(.701-u)/.342),0,1));
      const [x,y,h]=s;
      const eye=actor.eyeWorld,z=PP.DEST.surfZ(w.id,w.site.u,w.site.v);
      const pick=!high&&(plan.feed||u>.315)&&actor.objects.findLast(o=>o.key==='egg'||o.key==='carrot'||o.key==='tomato'||
        o.key==='feed'||o.key==='wheat'||o.key==='strawBunch'||
        o.key?.startsWith('crop/'));
      const point=pick?PP.EQUIPMENT.world(actor.frame,pick.at):[w.site.u+x,w.site.v+y,z+h];
      const dx=point[0]-eye[0],dy=point[1]-eye[1];
      const tilt=Math.atan2(point[2]-eye[2],Math.hypot(dx,dy)*2.45);
      const angle=Math.atan2(dy,dx)-fp.yaw,turn=Math.atan2(Math.sin(angle),Math.cos(angle));
      // 高枝朝篮的方向只转一次。放下时果子离眼睛近，逐帧对准它会带着视线猛甩。
      const lower=high?liftEase(U.clamp((u-.372)/.34,0,1)):0;
      const ready=high?follow*liftEase(U.clamp(u/.247,0,1))*(1-lower):
        follow*focus*liftEase(U.clamp(t/.176,0,1));
      const base=fp.pitch+weight*(pitch-fp.pitch);
      cam.pitch=high?fp.pitch+ready*(tilt-fp.pitch)+follow*lower*(pitch-fp.pitch):base+ready*(tilt-base);
      cam.yaw=fp.yaw+ready*U.clamp(turn,-.51,.51);
    }else if(w.pickBed&&t>.715){
      // 刚才看的花盘或玉米穗会被摘掉。收手时沿视线落在原畦，下一次按 E 可直接播种。
      const end=w.pickBed,finish=1-weight;
      cam.pitch=pitch+(end.pitch-pitch)*finish;
      cam.yaw+=Math.atan2(Math.sin(end.yaw-cam.yaw),Math.cos(end.yaw-cam.yaw))*finish;
      if(finish>0)end.shown={pitch:cam.pitch,yaw:cam.yaw};
    }else if(basket||placing){
      // 角色已经在看手，镜头从玩家原来的视线一次转到指尖，以免两层缓动叠加造成甩头。
      cam.pitch=fp.pitch+weight*(pitch-fp.pitch);
    }else cam.pitch+=weight*(pitch-cam.pitch);
    // 方窗和窄窗仍要容下提篮侧的虎口与对侧托果的指尖，开角在交手期间保持不变。
    // 垫草入窝后掌心已空，仍要等收手后才收窄视野，避免草捆落地时突然抬头。
    const widen=placing?follow*liftEase(U.clamp(Math.min(t/.254,(1-t)/.191),0,1)):weight;
    const fov=placing?Math.max(1.72,2*Math.atan(1.135/Math.max(.653,aspect))):
      basket||w.service?Math.max(1.632,2*Math.atan(1.129/Math.max(.653,aspect))):
      (bed?1.527:1.593)+.079*U.clamp(1.14-aspect,0,1);
    let open=widen*Math.max(0,fov-cam.fov);
    if(w.resume&&!w.resume.third&&t<.298&&!w.manualEnd){
      const start=follow*(1-liftEase(U.clamp(t/(placing?.298:.263),0,1)));
      cam.pitch+=start*w.resume.dp;
      cam.yaw+=start*w.resume.dy;
      open+=follow*(1-liftEase(U.clamp(t/(placing?.254:.263),0,1)))*w.resume.open;
    }
    cam.fov+=open;
    if(w.canPutBack)w.lastLook={pitch:cam.pitch,yaw:cam.yaw,open,turn:fp.yaw,tilt:fp.pitch};
  }
  function countryShoulder(ray){
    const w=fp.work,h=fp.countryReturn;
    if(!w&&h?.third){
      ray.yaw=fp.yaw+h.dy*h.k;ray.pitch=fp.pitch+h.dp*h.k;ray.pull=h.pull*h.k;
      return true;
    }
    if(w?.k!=='country'||!w.site||!w.canPutBack||!w.look||w.manualEnd)return false;
    // 从侧肩看送出去的草和铲头。仍用原来的跟随机臂避障，人物、握点和双眼视线不变。
    const t=U.clamp(((fp.last||performance.now())-w.t0)/w.dur,0,1);
    const yaw=fp.yaw-w.look.yaw,turn=Math.abs(Math.atan2(Math.sin(yaw),Math.cos(yaw)));
    const leave=Math.max((turn-.036)/.213,(Math.abs(fp.pitch-w.look.pitch)-.032)/.196);
    const focus=liftEase(U.clamp(Math.min(t/.381,(1-t)/.353),0,1))*(1-liftEase(U.clamp(leave,0,1)));
    const still=w.still??=!!(S().reduceMotion||window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches);
    // 特写时先沿机臂靠近，再从肩侧绕开人和枝干。远距观察保持玩家的取景。
    const zoom=1-liftEase(U.clamp((fp.camD-7.027)/.951,0,1));
    const entry=U.clamp(Math.min(t/.389,(1-t)/.373),0,1);
    // 拉远途中先收住横摆，让机臂贴着树枝下方退出。
    const k=still?0:zoom*zoom*focus;
    const house=w.site.kind==='nest',tree=w.site.kind==='fruit'||w.site.kind==='coffeeTree';
    const flip=(w.site.kind==='plot'&&w.site.u<14)||(w.site.kind==='fruit'&&w.site.i===2);
    // 西边一排从左肩看，略绕过近侧袖子，留出捻种和撒草的右手。
    ray.yaw=fp.yaw+(flip?1:-1)*k*(house?1.088:tree?.713:flip?1.261:.918);
    ray.pitch=fp.pitch+k*((house?-.382:tree?-.445:-.537)-fp.pitch);
    ray.pull=still?0:zoom*liftEase(Math.min(1,entry*2))*(1-liftEase(U.clamp(leave,0,1)))*Math.max(0,fp.camD-4.111);
    if(!still&&w.resume?.third&&t<.381){
      const start=(1-liftEase(t/.381))*(1-liftEase(U.clamp(leave,0,1)));
      ray.yaw+=start*w.resume.dy;
      ray.pitch+=start*w.resume.dp;
      ray.pull+=w.resume.pull*(1-liftEase(Math.min(1,entry*2)))*(1-liftEase(U.clamp(leave,0,1)));
    }
    return true;
  }
  function countryReturn(now){
    const h=fp.countryReturn;
    if(!h)return;
    if(h.who!==fp.p||h.id!==destId()||fp.auto||fp.mapGoal||fp.work||fp.air||fp.swim||
      fp.hearth||fp.orbit||fp.bankAim||(h.third?fp.camD<.3||fpDist()<.5||S().worldHigh:fp.camD>.05)){
      fp.countryReturn=null;return;
    }
    // 用户动过视角后保留当前朝向，只让开角自然收回。重复取同一帧时也不会多转一次。
    if(fp.pitch!==h.pitch||fp.yaw!==h.yaw)h.manual=true;
    h.k=1-liftEase(U.clamp((now-h.at)/h.span,0,1));
    // 跟随镜头只消退原有侧肩偏移，玩家拖动后的方向仍逐帧生效。
    if(!h.third&&!h.manual){
      fp.pitch=h.pitch=h.endPitch+h.dp*h.k;
      fp.yaw=h.yaw=h.endYaw+h.dy*h.k;
    }
    if(!h.k)fp.countryReturn=null;
  }
  // 栽苇时视点正压在弯腰的头顶，掌指、泥穴和手铲会全部被后脑挡掉。
  // 取苗时让左肩在近景，栽苗时从右肩看铲头。仍经过通常的树、墙和近裁切检查。
  // 不改人物朝向、眼位或准星工位，主动环看与第一人称完全保留。
  function reedShoulder(ray,a,active){
    const w=fp.work,now=fp.last||performance.now(),s=a?.machine;
    const facing=active&&s?.id==='lake'&&(s.kind==='reed'||s.kind==='basket');
    if(facing){
      const basket=s.kind==='basket',r=S().reduceMotion?1:liftEase(U.clamp((now-(a.at??now))*.00212,0,1));
      const tilt=basket?-.534:-.644,angle=basket?1.462:-1.376;
      // 一次抵达只取一次角度，压土时的低头动作不会拖动镜头摇晃。
      ray.yaw=a.yaw+angle*r;
      ray.pitch+=r*(tilt-ray.pitch);
      const p=w?.k==='field'&&w.site===s?U.clamp((now-w.t0)/w.dur,0,1):0;
      const reach=liftEase(U.clamp(Math.min(p,1-p)/.261,0,1));
      ray.pull=r*Math.max(0,fp.camD-4.583);
      fp._reedArc={id:s.id,who:fp.p,u:fp.q.u,v:fp.q.v,at:now,angle:r*angle,tilt:ray.pitch-fp.pitch,pull:ray.pull};
      return r*reach;
    }
    const q=fp.q,c=fp._reedArc;
    if(!c)return 0;
    if(a||!active||fp.p!==c.who||fp.air||fp.pose||fp.swim||c.id!==destId()||
       S().reduceMotion||Math.hypot(q.u-c.u,q.v-c.v)>2.65||now-c.at>=462){
      fp._reedArc=null;return 0;
    }
    // 转头输入从第一帧起生效，收回上次侧肩的余角，不能重新把人扭回工作台。
    const r=1-liftEase(U.clamp((now-c.at)/462,0,1));
    ray.yaw+=r*c.angle;ray.pitch+=r*c.tilt;ray.pull=r*c.pull;ray.reedReturn=r;
    return 0;
  }
  function fieldFrame(cam,actor,aspect){
    const w=fp.work;
    if(cam.third||!actor?.gaze||w?.k!=='field')return;
    const t=U.clamp(((fp.last||performance.now())-w.t0)/w.dur,0,1);
    const boost=liftEase(U.clamp(Math.min(t/.147,w.drinking?(.453-t)/.113:(1-t)/.147),0,1));
    if(!boost)return;
    if(!fieldMachine(w.site)){
      // 手指近处的花药、种子和切口常在眼睛下方。双脚不动，只把视线移向手腕前的工作面。
      const detail=PP.FIELD_ART.gatheringAt(w);
      const intake=w.site.kind==='jar'||w.site.kind==='basket';
      const aim=w.id==='lake'&&detail?(intake?-1.289:-1.268):intake?-1.514:detail?-1.449:-1.335;
      const weight=liftEase(U.clamp(Math.min(t/.322,(1-t)/.328),0,1));
      cam.pitch+=weight*(aim-cam.pitch);
      // 窄窗仍要同时看清藤把和另一侧的根须。只在这次双手向外分开的近身动作按横向视场补偿。
      const across=w.id==='lake'&&detail?Math.min(2.267,2*Math.atan((intake?1.699:1.233)/Math.max(.664,aspect))):0;
      cam.fov+=weight*Math.max(0,Math.max(intake?1.813:detail?1.728:1.694,across)-cam.fov);
      return;
    }
    // 只在起手时量取耳目与握柄的高差，整次动作保留同一视野，避免随着手柄来回推拉镜头。
    const site=w.site,stove=site.kind==='stove';
    if(!w.shot||w.shot.aspect!==aspect||w.shot.species!==actor.who){
      const c=PP.FIELD_ART.control(site,null,0);
      const height=PP.DEST.surfZ(w.id,site.u,site.v)+c.h+(stove?PP.FIELD_ART.stoveLift:0);
      const dx=cam.eye[2]-height;
      const spread=(c.x+(c.dial||c.tap?.212:stove&&!w.drinking?.351:.182))*ZK3;
      const wide=U.clamp((aspect-1)/.764,0,1);
      const pitch=stove?-1.339+.157*wide:-1.374+.187*wide;
      const depth=Math.max(.45,dx-(c.mill?.152:stove&&!w.drinking?.448:.073));
      const view=2*Math.atan(spread/(depth*Math.max(.692,aspect)));
      w.shot={aspect,species:actor.who,pitch,fov:Math.min(2.266,Math.max(1.476+.111*wide,view))};
    }
    const turn=w.view-cam.yaw;
    cam.yaw+=boost*Math.atan2(Math.sin(turn),Math.cos(turn));
    cam.pitch+=boost*(w.shot.pitch-cam.pitch);
    cam.fov+=boost*Math.max(0,w.shot.fov-cam.fov);
  }
  // 按真实眼位和工具轴分配近景空间，右掌在边缘时小幅向下望，不能拽动手腕或把花蕊推到上沿。
  function flowerShot(a,actor,flower,t,head,cam,aspect){
    let target=[a.x,a.y,a.z];
    const pick=flower.verb==='pick',sow=flower.verb==='sow';
    const ease=(lo,hi)=>liftEase(U.clamp((t-lo)/(hi-lo),0,1));
    if(pick||flower.verb==='pollinate'){
      const k=ease(.016,.32)*(1-(pick?ease(.637,.869):ease(.708,.977)));
      const [x,y,z]=flower.target;
      const under=Math.min(1.31,(.202+.101*liftEase(U.clamp((z-2.8)/1.9,0,1)))*ZK3*Math.hypot(x-head[0],y-head[1]));
      const lift=pick?.082*ease(flower.hit,.65)*(1-ease(.65,.766)):0;
      target=[a.x+(x-a.x)*k,a.y+(y-a.y)*k,a.z+(z-under+lift-a.z)*k];
    }
    if(pick||sow){
      // 夹住种子的瞬间先竖直离篮。看清越过筐边再转向盆土，放回花枝时反过来。
      const k=sow?ease(.002,.225)*(1-ease(.297,.531)):ease(.66,.866)*(1-ease(.881,1));
      const tray=k&&actor?.objects.find(o=>o.key==='basket');
      if(tray){
        const aim=PP.EQUIPMENT.world(actor.frame,tray.at);
        target=target.map((v,i)=>v+(aim[i]-v)*k*(sow?(i===2?.625:.743):(i===2?.692:.672)));
      }
    }
    if(cam&&!cam.third&&flower.verb!=='water'){
      const grip=actor?.objects.find(o=>o.key===(pick||sow?'pickerGrip':'filbert'));
      const k=ease(.002,.236)*(1-ease(pick?.897:sow?.816:.75,.999));
      if(grip&&k>0){
        const scale=p=>[ZK3*(p[0]-cam.eye[0]),ZK3*(p[1]-cam.eye[1]),p[2]-cam.eye[2]];
        const hand=scale(PP.EQUIPMENT.world(actor.frame,grip.at)),sight=scale(target);
        const depth=Math.max(.1,Math.hypot(...hand)),range=Math.max(.1,Math.hypot(...sight)),gain=range/depth;
        const dot=(hand[0]*sight[0]+hand[1]*sight[1]+hand[2]*sight[2])/(range*depth);
        const narrow=U.clamp((1.29-aspect)*1.75,0,1);
        const high=liftEase(U.clamp((flower.target[2]-3.07)/1.36,0,1));
        const w=(.192+.198*liftEase(U.clamp((.69-dot)/.5,0,1))+(pick?.058*ease(.804,.909):0))*k;
        target=target.map((v,i)=>v+(gain*hand[i]-sight[i])*w/(i===2?1:ZK3));
        cam.fov+=ease(.01,.289)*(1-ease(pick?.837:.721,.997))*Math.max(0,(92+5*narrow+6*high)*Math.PI/180-cam.fov);
      }
    }
    return target;
  }
  // 钓竿仍从同一对手和同一根鱼线出发。跟随镜头若会从后脑看浮漂，只沿原来的肩臂找一侧。
  // 站位固定时只在抛竿或切换视距重新取样，手动转向、绕看和起竿都归还控制。
  function castView(cam,q,aim,valid){
    const f=fp.fish,state=fp._floatView,now=fp.last;
    if(!state)return;
    const line=state.line;
    if(fp.orbit||S().worldHigh||fp.air||fp.swim||fp.lift||fp.through||fp.auto||fp.hearth||fp.work||
        line.scene!==(destId()||'home')||Math.hypot(fp.q.u-state.u,fp.q.v-state.v)>1.2){
      fp._floatView=null;return;
    }
    if(Math.abs(state.yaw-fp.yaw)+Math.abs(state.pitch-fp.pitch)>.00001||
       Math.hypot(fp.q.u-state.u,fp.q.v-state.v)>.053)state.manual=true;
    if(state.off==null&&(line!==f||state.manual)){
      state.off=now;state.strength=state.last||0;
    }
    const reduced=S().reduceMotion,blend=t=>liftEase(U.clamp(t,0,1));
    const weight=state.off==null?(reduced?1:blend((now-line.t0)/612)):state.strength*(1-blend((now-state.off)/(reduced?1:497)));
    if(state.off!=null&&weight<=0){fp._floatView=null;return;}
    if(!cam.third)return;
    const eye=cam.eye,dist=Math.hypot(eye[0]-q.u,eye[1]-q.v),arm=Math.hypot(dist,(eye[2]-aim)/ZK3);
    const face=Math.atan2(line.v-q.v,line.u-q.u),yaw=Math.atan2(q.v-eye[1],q.u-eye[0]),slope=Math.atan2((eye[2]-aim)/ZK3,dist);
    const extent=Math.hypot(line.u-q.u,line.v-q.v),cos=Math.cos(face),sin=Math.sin(face);
    const gaze=k=>Math.atan2(Math.sin(k),Math.cos(k));
    // 固定间隔的射线可能漏过斜切的冰柱或一线檐沿。按地格边界前进，每次检查
    // 该列内能截到的整段，从下沉时露出的鱼讯到浮起的漂尾都留出通道。
    const sight=(b,u,v,z,top=z)=>{
      const x=u-b[0],y=v-b[1],h=z-b[2],g=top-b[2];
      const stepX=x?VX/Math.abs(x):Infinity,stepY=y?VX/Math.abs(y):Infinity;
      let nx=x?((Math.floor(b[0]/VX)+(x>0?1:0))*VX-b[0])/x:Infinity;
      let ny=y?((Math.floor(b[1]/VX)+(y>0?1:0))*VX-b[1])/y:Infinity;
      let t=0;
      while(t<1){
        const stop=Math.min(nx,ny,1),mid=(t+stop)*.5;
        if(stop>t&&columnSolid(b[0]+x*mid,b[1]+y*mid,b[2]+h*(h<0?stop:t)-.014,b[2]+g*(g>0?stop:t)+.028))return false;
        if(nx===stop)nx+=stepX;
        if(ny===stop)ny+=stepY;
        t=stop;
      }
      return true;
    };
    const shot=(turn,dip,reach,k)=>{
      const a=yaw+turn*k,b=slope+dip*k,r=arm*(1-reach*k),horizontal=r*Math.cos(b);
      return [q.u-Math.cos(a)*horizontal,q.v-Math.sin(a)*horizontal,aim+ZK3*r*Math.sin(b)];
    };
    const fits=([u,v,h])=>valid(u,v,h)&&!bodyHits(u,v,h-.113,.236);
    const lens=fp.camD,look=state.look;
    if(state.off==null&&(!look||look.who!==fp.p||Math.abs(lens-look.dist)>.22)){
      // 把鱼讯、头和靠前的袖口投到同一水平截面。近投所需偏角更大，远处已有足够余量就保持原位。
      const gap=Math.min(.85*extent,.796+.211*companions.radius(fp.p));
      const off=b=>{
        const x=b[0]-line.u,y=b[1]-line.v;
        return Math.abs(sin*x-cos*y)*Math.max(.1,extent-.218)/Math.max(.1,Math.hypot(x,y));
      };
      const see=b=>sight(b,line.u,line.v,line.z+.223,line.z+.655);
      const choose=()=>{
        // 竿尖在脸前约一格。只顾及七八格外的漂时，握柄、绕线轮和整支竿会落在后脑正中。
        // 主持竿的是右手，先找能同时看见手、鱼竿和浮漂的这一侧，山墙下才换到另一肩。
        // 被树和石岸挤到后脑附近时，先从肩上抬起一点。只在抛竿时选取一次，近肩仍沿连续圆弧退回。
        const cramped=blend((4.77-arm)/1.538);
        const shift=gaze(yaw-face),want=dir=>dir<0?.872+.104*cramped:1.117;
        if(off(eye)>=gap&&Math.abs(shift)>=want(shift)&&see(eye))return null;
        const tilt=U.clamp(slope,.397,.791)-slope;
        const grade=(side,space,turn,reach)=>Math.min(1,space/gap)+.44*Math.min(1,Math.abs(side)/want(side))-
          .076*Math.abs(turn)-.207*reach;
        let best=see(eye)?grade(shift,off(eye),0,0):-Infinity,candidate=null;
        for(const reach of [0,.204,.393,.559,.681]){
          if(reach&&(1-reach)*arm<2.91)continue;
          for(let pass=0;pass<2;pass++){
            const dir=pass?1:-1,dip=tilt+(pass?.226:.091)*cramped;
            for(let j=0;j<14;j++){
              const side=dir*(.289+j*.117),turn=gaze(side-shift);
              if(Math.abs(turn)>2.019||dir*turn<.03)continue;
              const b=shot(turn,dip,reach,1),free=off(b);
              const score=grade(side,free,turn,reach);
              if(free<gap*.719||score<=best||!fits(b)||!see(b)||!sight(b,q.u,q.v,aim))continue;
              // 两端空着仍可能隔着门柱。逐段试走完整的弧，连同回程保留原侧。
              const n=Math.ceil((Math.abs(turn)+Math.abs(dip)+reach)*arm/.126);
              let open=true;
              for(let i=1;i<n;i++)if(!fits(shot(turn,dip,reach,i/n))){open=false;break;}
              if(!open)continue;
              candidate={turn,dip,reach};best=score;
              if(free>=gap&&Math.abs(side)>=want(dir))return candidate;
            }
          }
        }
        return candidate;
      };
      state.look={who:fp.p,dist:lens,...choose()};
    }
    const offset=state.look;
    if(!offset?.turn)return;
    let k=state.off==null?weight*blend((lens-2.41)/1.45):Math.min(weight,blend((lens-2.41)/1.45)),point;
    for(;k>.0001;k-=.041){
      point=shot(offset.turn,offset.dip,offset.reach,k);
      if(fits(point))break;
    }
    state.last=Math.max(0,k);
    if(k<=.0001)return;
    cam.eye=point;cam.third*=1-offset.reach*k;
    if(state.manual){
      // 转身当帧交回输入，只保留上帧镜臂带来的相对余角，不再追踪原来的水点。
      const trim=state.trim;
      if(trim){
        const fade=Math.min(1,k/trim.k);
        cam.yaw+=trim.pan*fade;cam.pitch+=trim.tilt*fade;
      }
      return;
    }
    state.home={yaw:cam.yaw,pitch:cam.pitch};
    // 近镜兼顾人和漂。注视水线上方的小段漂尾，不随鱼嘴每次试探抖动。
    const mix=U.clamp(.38*arm/Math.max(1,extent),.231,.478);
    cam.floatAim={x:q.u+(line.u-q.u)*mix,y:q.v+(line.v-q.v)*mix,z:aim+(line.z+.251-aim)*mix,k};
  }
  function fpCam(){
    if(fp._camT===fp.last&&fp._cam)return fp._cam;
    const state=fp._floatView;
    // 拖动环视时，沿最后一帧实际机位收回肩臂，绝不把它写进玩家的偏好。
    if(state&&fp.orbit){
      if(state.rest&&!S().reduceMotion)fp.watchOrigin=state.rest;
      fp._floatView=null;
    }
    const cam=walkingCam();
    // 从任意岸边抛竿也可能穿过枝梢。鱼线与叶片共享当前角色的实际竿尖，不借用跟随角，
    // 切第一人称或自由绕转不会丢失。收线时叶片稍后合拢，不把上一处水边的缺口带去下一站。
    const line=fp.fish;
    if(line||fp._rodCover){
      const id=destId()||'home',time=fp.last??performance.now();
      let branch=fp._rodCover;
      if(line&&line.scene===id){
        if(!branch||branch.line!==line)branch=fp._rodCover={line,id};
        const actor=fp._hero;
        if(actor?.tip&&PP.EQUIPMENT?.world)branch.tip=PP.EQUIPMENT.world(actor.frame,actor.tip);
        branch.strength=S().reduceMotion?1:liftEase(U.clamp((time-line.t0)/275,0,1));
        branch.off=null;
      }else if(branch){
        branch.off??=time;
        branch.start??=branch.strength;
        branch.strength=id===branch.id&&!S().reduceMotion?branch.start*(1-liftEase(U.clamp((time-branch.off)/398,0,1))):0;
        if(!branch.strength)branch=fp._rodCover=null;
      }
      if(branch?.tip&&branch.strength>0)cam.rodCover=branch;
    }
    if(cam.floatAim){
      const {x,y,z,k}=cam.floatAim,u=x-cam.eye[0],v=y-cam.eye[1],turn=Math.atan2(v,u)-cam.yaw;
      cam.yaw+=k*Math.atan2(Math.sin(turn),Math.cos(turn));
      cam.pitch+=k*(Math.atan2((z-cam.eye[2])/ZK3,Math.hypot(u,v))-cam.pitch);
      const pan=cam.yaw-state.home.yaw;
      state.trim={pan:Math.atan2(Math.sin(pan),Math.cos(pan)),tilt:cam.pitch-state.home.pitch,k};
      state.rest={id:destId(),at:fp.last||0,eye:cam.eye,turn:cam.yaw-fp.yaw,tilt:cam.pitch-fp.pitch};
    }
    return fp._cam=fp._shore?PP.TIDE_VIEW.disembark(fp,cam):cam;
  }
  function walkingCam(){
    fp._camT=fp.last;
    const q=fp.q;
    let actor=fp._hero;
    // 玩家换角、转向、穿门和刚到达路线终点时，旧姿势可能还留在上一帧。
    // 在拾取或输入比下一次绘制更早发生时提前取样，避免使用上一房间的眼睛。
    if(!actor||actor.id!==destId()||actor.who!==fp.p.d.species||
       Math.abs(actor.at[0]-q.u)+Math.abs(actor.at[1]-q.v)+Math.abs(actor.at[2]-q.z)>.0001||
       (actor.lookYaw??actor.frame.move.yaw)!==fp.yaw||actor.lookInput!==fp.pitch){
      actor=actInScene(fp.last||performance.now(),false);
    }
    let a=fp.bankAim;
    // 在手轮旁稍稍转头时，手上控制的是绕工位的机臂。pivot 只描述刚到站时
    // 屏幕中心的实物距离；转向后的视线不改目标编号，也不替玩家按键。
    let pivot=0,lean=0,turning=null;
    const tool=a||fp.stationLook;
    if((tool?.lever||tool?.mill)&&tool.who===fp.p&&fp.camD>=4&&fpDist()>=4&&!fp.orbit&&!S().worldHigh&&
       !fp.air&&!fp.auto&&!fp.swim&&!fp.pose&&!fp.hearth&&!fp.work&&!fp.crouch&&tool.id===destId()&&
       Math.hypot(q.u-tool.u,q.v-tool.v)<.05&&(fp.stationLook||tool.yaw!==fp.yaw||tool.pitch!==fp.pitch)){
      const dx=fp.yaw-tool.yaw,yaw=Math.atan2(Math.sin(dx),Math.cos(dx)),pitch=fp.pitch-tool.pitch;
      lean=1-liftEase(U.clamp(Math.max((Math.abs(yaw)-.143)/.383,(Math.abs(pitch)-.084)/.26),0,1));
      if(lean){
        const u=tool.x-q.u,v=tool.y-q.v,c=Math.cos(yaw),s=Math.sin(yaw);
        pivot=Math.hypot(u,v);
        turning=[q.u+c*u-s*v,q.v+c*v+s*u,tool.z+pivot*ZK3*Math.tan(pitch)];
        // 保留当前阶段的侧肩位置，手动接管后不再把玩家拉向表针。
        if(fp.stationLook!==tool)tool.sideAt=S().reduceMotion?1:liftEase(U.clamp((fp.last-tool.at)/544,0,1));
        fp.stationLook=tool;
      }
    }
    if(!lean)fp.stationLook=null;
    // 自动对焦只解算镜头。玩家转头时解除，拉远、拉近不改变角色朝向。
    if(a&&(fp.auto||fp.air||fp.swim||fp.pose||destId()!==a.id||fp.yaw!==a.yaw||fp.pitch!==a.pitch||
       Math.hypot(q.u-a.u,q.v-a.v)>.05||a.desk&&uiOpen()))a=fp.bankAim=null;
    if((a?.pot!=null||a?.valve||a?.mill||a?.lever||a?.shore)&&fp.orbit)a=fp.bankAim=null;
    if(lean)a=tool;
    if(a?.animal){
      // 只让取景中心跟随散步的小动物，不改玩家朝向。开始环看、拿包裹或手动转头都立即归还镜头。
      if(fp.orbit||fp.hearth||actor?.bench||actor?.parcel||actor?.parcelFocus||
         a.id==='metro'&&PP.METRO3D?.atCounter?.(q,fp.yaw))a=fp.bankAim=null;
      else if(!S().reduceMotion){
        const subject=PP.DEST.wildPositions(a.id).find(x=>x.pk===a.animal);
        if(!subject||Math.hypot(subject.u-q.u,subject.v-q.v)>8)a=fp.bankAim=null;
        else{
          const time=fp.last||0,dt=U.clamp(time-(a.time??time),0,100);
          const ease=1-Math.exp(-dt*.014);
          a.time=time;
          a.x+=(subject.u-a.x)*ease;a.y+=(subject.v-a.y)*ease;
          a.z+=(watchHeight(a.id,subject)-a.z)*ease;
        }
      }
    }
    const head=actor?.eyeWorld||[q.u,q.v,q.z+eyeAbove()];
    // 在野外拿起物件后允许人物看向掌心。放回时保留工作点，无需再找一次。
    const inHand=fp.work?.k==='field'&&a?.field&&actor?.gaze;
    let target=turning||(a&&!inHand?[a.x,a.y,a.z]:actor?.focus);
    // 接近花心时沿真实茎高抬眼，动作结束看回土面，便于继续按 E 照料同一盆。
    // 第一人称和肩后镜头只换注视点，植株、毛笔和夹子沿用同一套世界坐标。
    const flower=fp.work;
    const potWork=a?.pot!=null&&flower?.k==='flower'&&a.pot===flower.i;
    if(potWork&&fp.camD>=.3&&fpDist()>=.5)
      target=flowerShot(a,actor,flower,(fp.last-flower.t0)/flower.dur,head);
    const free=fpDist()>=.5&&fp.orbit;
    const ray={eye:head,yaw:free?.yaw??actor?.gaze?.yaw??fp.yaw,pitch:free?.pitch??actor?.gaze?.pitch??fp.pitch};
    fp._camT=fp.last;
    if(fp.pierApproach||fp.hearth?.dock||fp._pierView){
      const pier=pierView(ray,actor,free);
      if(pier)return fp._cam=pier;
    }
    // 沿侧肩看向手柄，避开水泵旁的高树和榨汁机后方的吊灯。环看仍由玩家控制。
    if(a?.lever&&!free&&fpDist()>=.5){
      const pump=a.lever.kind==='pump',high=S().worldHigh;
      const rise=S().reduceMotion||fp.boom==null?Number(!!high):fp.boom;
      const progress=lean?lean*a.sideAt:S().reduceMotion?1:liftEase(U.clamp((fp.last-a.at)/544,0,1));
      ray.yaw-=((pump?.923:-.784)*(1-rise)+(pump?.519:0)*rise)*progress;
      ray.pitch+=((pump?Math.min(-1.055,ray.pitch):-.69)-ray.pitch)*progress;
    }
    let handover=0;
    const canShoulder=!free&&fp.camD>=.3&&fpDist()>=.5&&!S().worldHigh;
    if(a?.pot!=null&&(flower?.k==='flower'||a.putDown!=null)&&canShoulder){
      // 由盆前的原视线沿避障臂绕到执笔一侧。等花枝落稳、夹头退出，才随人起身回望盆面。
      // 拾取仍看盆心，玩家转头、行走、环看都在前面释放对焦。
      const active=flower?.k==='flower',t=active?(fp.last-flower.t0)/flower.dur:1;
      const ease=(x)=>liftEase(U.clamp(x,0,1)),sow=flower?.verb==='sow';
      const enter=active?ease(t/(sow?.257:.368)):1;
      const peek=enter*(1-ease(active?(t-.884)*flower.dur/777:(fp.last-a.putDown)/777));
      const face=Math.atan2(a.y-q.v,a.x-q.u),angle=Math.atan2(a.z-q.z-eyeAbove(),Math.max(1,Math.hypot(a.x-q.u,a.y-q.v))*ZK3);
      // 盯着夹头向下看时，圆脸会盖住远端篮沿。取种阶段沿执夹手的肩线平视，
      // 夹头移到土面时再压低视角。整段使用同一条肩后避障臂。
      const transfer=sow?1-ease((t-.357)/.289):0;
      ray.yaw=face-peek*(1.269+.177*transfer);
      const dip=-.632+.397*transfer;
      ray.pitch=angle+(dip-angle)*peek;
      ray.pull=peek*Math.max(0,fp.camD-4.261);
      const frame=peek*.349*(1-ease((t-.867)/.133));
      target=target.map((v,i)=>v+([q.u,q.v,q.z+3.262][i]-v)*frame);
      fp._potArc=peek>.001?{who:fp.p,u:q.u,v:q.v,at:fp.last,peek,pan:Math.atan2(Math.sin(ray.yaw-fp.yaw),Math.cos(ray.yaw-fp.yaw)),tilt:ray.pitch-fp.pitch,pull:ray.pull}:null;
    }else if(fp._potArc){
      // 回身时沿上个镜位的余角平滑收回，玩家的转动从第一帧生效，不再锁住花盆。
      const arc=fp._potArc;
      if(a||!canShoulder||fp.auto||fp.air||destId()||fp.pose||fp.work||fp.swim||fp.hearth||
          fp.p!==arc.who||Math.hypot(q.u-arc.u,q.v-arc.v)>3.31||target||fp.last-arc.at>716)fp._potArc=null;
      else{
        handover=1-liftEase(U.clamp((fp.last-arc.at)/(248+401*arc.peek),0,1));
        if(!handover)fp._potArc=null;
        ray.yaw=fp.yaw+arc.pan*handover;
        ray.pitch=fp.pitch+arc.tilt*handover;
        ray.pull=arc.pull*handover;
        ray.flowerReturn=handover;
      }
    }
    const reed=reedShoulder(ray,a,canShoulder);
    const side=!a&&!free&&!target&&fp.camD>=.3&&fpDist()>=.5&&!S().worldHigh&&
      (fp.work?.k==='country'||fp.countryReturn?.third)&&countryShoulder(ray);
    const cam=fp._cam=fpCam1(ray);
    if(fp.depth)return cam;
    if(reed&&cam.third){
      const aim=target||[a.x,a.y,a.z];
      const offset=a.machine.kind==='reed'?1.624:.963;
      target=[aim[0]+reed*(q.u-aim[0])*.285,aim[1]+reed*(q.v-aim[1])*.285,
        aim[2]+reed*(a.z+offset-aim[2])];
    }
    if(potWork&&!cam.third)target=flowerShot(a,actor,flower,(fp.last-flower.t0)/flower.dur,head,cam,L.vw/L.vh);
    if(side){
      // 狭窄处若被墙面挡回本人双眼，侧肩的水平转角不能带入第一人称。
      if(!cam.third){cam.yaw=actor?.gaze?.yaw??fp.yaw;cam.pitch=actor?.gaze?.pitch??fp.pitch;}
      else if(fp.work)fp.work.lastLook={third:true,pitch:ray.pitch,yaw:ray.yaw,turn:fp.yaw,tilt:fp.pitch,open:0,pull:ray.pull||0};
    }
    const paid=destId()==='metro'&&PP.METRO3D?.afterSale?.(fp);
    if(free)return cam;
    if(!a&&actor?.bench&&!cam.third&&PP.WILDLANDS?.benchLook?.(fp,actor,cam,L.vw/L.vh))return cam;
    if(!cam.third&&actor?.mill)return millFrame(actor,cam,L.vw/L.vh);
    if(a?.mill&&!lean)return aimMill(cam);
    if(cam.third&&cam.parcelAim)target=cam.parcelAim;
    else if(cam.third&&actor?.parcelFocus)target=actor.parcelFocus;
    else if(cam.third&&paid&&!target)target=paid;
    if(fp.hearth?.glass)return fp._cam=PP.HEARTH.camera(fp,cam);
    if(actor?.cupRatio||fp._cupView)PP.HEARTH.cupView(fp,actor,cam,L.vw/L.vh,S().reduceMotion||S().worldHigh);
    const stove=fp.hearth?.kind==='cook'&&fp.hearth.tools;
    if(cam.kitchen)return cam;
    if(!stove&&!cam.third&&!target&&fp._cookView)cookView(cam);
    if(stove)target=stove.look;
    if(target){
      const dx=target[0]-cam.eye[0],dy=target[1]-cam.eye[1];
      const yaw=Math.atan2(dy,dx),pitch=Math.atan2(target[2]-cam.eye[2],Math.max(.01,Math.hypot(dx,dy)*ZK3));
      if(lean&&cam.third){
        cam.yaw+=lean*Math.atan2(Math.sin(yaw-cam.yaw),Math.cos(yaw-cam.yaw));
        cam.pitch+=lean*(pitch-cam.pitch);
      }else if(stove){
        const shot=!cam.third&&actor?.cooking&&kitchenFrame(actor,fp.hearth,L.vw/L.vh);
        const factor=shot?.blend??stove.load;
        const turn=(shot?shot.yaw:yaw)-cam.yaw;
        cam.yaw+=factor*Math.atan2(Math.sin(turn),Math.cos(turn));
        cam.pitch+=((shot?shot.pitch:pitch)-cam.pitch)*factor;
        if(shot)cam.fov+=factor*Math.max(0,shot.fov-cam.fov);
        if(shot)cookView(cam);
      }else if(a?.valve&&a.blend<1){
        cam.yaw+=a.blend*Math.atan2(Math.sin(yaw-cam.yaw),Math.cos(yaw-cam.yaw));
        cam.pitch+=a.blend*(pitch-cam.pitch);
      }else{cam.yaw=yaw;cam.pitch=pitch;}
      // 短喙和高耳的视线不同。握住手柄时目光在刻度与手之间移动，
      // 松开后自然看回表面。只转视线，不重画主角或移动身体。
      if(a?.lever)leverFrame(cam,a,L.vw/L.vh);
      if(a?.valve&&a.read){
        const [x,y,z]=F.heatDial(),w=1-(fp.heating?.reach||0);
        const u=x-cam.eye[0],v=y-cam.eye[1],turn=Math.atan2(v,u)-cam.yaw;
        cam.yaw+=w*Math.atan2(Math.sin(turn),Math.cos(turn));
        cam.pitch+=w*(Math.atan2(z-cam.eye[2],Math.max(.01,Math.hypot(u,v)*ZK3))-cam.pitch);
      }
      if(!cam.third&&a?.valve&&fp.heating){
        const h=fp.heating,[x,y,z]=F.heatGrip(h.setting),w=.56*h.reach;
        const u=x-cam.eye[0],v=y-cam.eye[1],turn=Math.atan2(v,u)-cam.yaw;
        cam.yaw+=w*Math.atan2(Math.sin(turn),Math.cos(turn));
        cam.pitch+=w*(Math.atan2(z-cam.eye[2],Math.max(.01,Math.hypot(u,v)*ZK3))-cam.pitch);
      }
      if(!cam.third&&!a&&actor?.bench)cam.pitch=U.clamp(cam.pitch,-1.053,.691);
    }else if(!fp.hearth)PP.VILLAGE_BOOK?.camera(cam,L);
    // 摊位有时在地图和菜单之间。只在手记到站、第一人称看向原工作面时留出余量，
    // 不挪镜头、不改射线。手动转身当帧接管，取景宽度沿最后一次余量收回。
    if(a?.desk&&a.faces&&!cam.third&&!free&&!fpMenu&&!guided()){
      if(!a.portrait||a.portrait.w!==L.vw||a.portrait.h!==L.vh){
        const w=L.vw,h=L.vh,pad=PP.METRO3D.portraitPad(w,h);
        const mini=miniReserve(w,h,pad);
        const {step,height:top}=journeyKeys(w,h,mini,pad);
        const angle=PP.METRO3D.portraitAngle(a.faces,cam,w,h,mini+9,step*4+24,top+23);
        a.portrait={w,h,angle,pad,last:0,delta:0};
      }
      const v=a.portrait;
      fp._talkPad=v.pad;v.last=fp.last;v.delta=Math.max(0,v.angle-cam.fov);
      if(v.delta>0){cam.fov+=v.delta;fp._shopView=v;}else fp._shopView=null;
    }else if(fp._shopView||fp._talkPad){
      fp._talkPad=null;
      const v=fp._shopView,t=(fp.last-v?.last)/212;
      if(t>=0&&t<1&&!a&&!cam.third&&!free&&!fp.swim&&!fp.work&&!fp.hearth&&!fp.orbit&&!S().reduceMotion){
        cam.fov+=v.delta*(1-liftEase(t));
      }else fp._shopView=null;
    }
    const arc=fp._potArc;
    if(arc&&cam.third&&a?.pot!=null){
      arc.short=Math.atan2(Math.sin(cam.yaw-ray.yaw),Math.cos(cam.yaw-ray.yaw));
      arc.offset=cam.pitch-ray.pitch;
    }else if(arc&&cam.third&&handover){
      cam.yaw+=(arc.short||0)*handover;
      cam.pitch+=(arc.offset||0)*handover;
    }
    // 退出自动看向苇穴时，摄像机本身的位置与注视点分开过渡，避免转身首帧横跳。
    const reeds=fp._reedArc;
    if(reeds&&cam.third){
      if(a?.machine){
        reeds.pan=Math.atan2(Math.sin(cam.yaw-ray.yaw),Math.cos(cam.yaw-ray.yaw));
        reeds.dip=cam.pitch-ray.pitch;
      }else if(ray.reedReturn){
        cam.yaw+=(reeds.pan||0)*ray.reedReturn;
        cam.pitch+=(reeds.dip||0)*ray.reedReturn;
      }
    }
    if(fp.work?.k==='country')countryFrame(cam,actor,L.vw/L.vh);
    if(fp.countryReturn&&!cam.third)cam.fov+=fp.countryReturn.open*fp.countryReturn.k;
    if(fp.work?.k==='field')fieldFrame(cam,actor,L.vw/L.vh);
    if((a?.animal||cam.shore)&&cam.third)fp.watchOrigin={id:a.id,at:fp.last||0,eye:cam.eye,turn:cam.yaw-fp.yaw,tilt:cam.pitch-fp.pitch};
    else if(!cam.third)fp.watchOrigin=null;
    return cam;
  }
  // 旋转时，先看镜头与伙伴之间的一带空间。让遮挡物随侧向距离逐渐
  // 影响退距，避免滑过门柱的一瞬在远近机位之间跳变。复用静态碰撞体素。
  function orbitClearance(q,aim,du,dv,dz,zoom,back,hard,soft,walking=false,trail=false){
    const {max,min,ceil,sqrt,floor}=Math;
    const V=voxels();if(!V||back<=hard)return back;
    const {nx,ny,nz,u0,v0,z0,g}=V;
    const zScale=VZ/ZK3,start=(aim-z0)/ZK3;
    // 转过同样角度，远处的梁柱扫过的距离更大。按夹角与可收回长度预留余量。
    const flare=min(1,max(0,(hard-2.26)/3.18)),wide=trail||flare>0,clear=trail?.644:.458;
    // 远肩机一度横扫的空间更宽。让林荫和屋檐在接近画面之前逐渐收臂，
    // 三四步的近景保留原先的余量，避免在门柱间来回缩放。
    const breadth=trail?(V.dest==='metro'?.102:.068+.016*min(1,max(0,(zoom-7)/3))):walking?.226:.0413*flare;
    const lane=trail?1.811:1.734;
    const radius=wide?min(6.36,max(lane,clear+.25*breadth*(zoom+.425)**2)):lane,square=radius*radius;
    const u=max(0,floor((q.u+min(0,du*back)-u0-radius)/VX));
    const v=max(0,floor((q.v+min(0,dv*back)-v0-radius)/VX));
    const x=min(nx,ceil((q.u+max(0,du*back)-u0+radius)/VX));
    const y=min(ny,ceil((q.v+max(0,dv*back)-v0+radius)/VX));
    const z=max(0,floor((start+min(0,dz*back)-radius)/zScale));
    const end=min(nz,ceil((start+max(0,dz*back)+radius)/zScale));
    const plane=nx*ny,sz=zScale*.5-start,mask=soft?1:3;
    const cp2=du*du+dv*dv;
    for(let j=v;j<y;j++){
      const b=v0+(j+.5)*VX-q.v;
      for(let i=u;i<x;i++){
        const a=u0+(i+.5)*VX-q.u;
        const rt=a*dv-b*du,dist=a*a+b*b;
        if(rt*rt>square*(1-dz*dz)+.00001||dist>back*back+square+back)continue;
        const horizontal=a*du+b*dv;
        if(horizontal< -radius)continue;
        // 将圆锥的外包圆柱逐列裁剪。跳过圆柱外与悬臂末端以上的体素。
        let first=z,last=end;
        if(wide&&dz>.02){
          last=min(last,ceil(((back+.425-horizontal)/dz-sz)/zScale));
          if(cp2>.004){
            const half=sqrt(max(0,square*cp2-rt*rt)),mid=horizontal*dz;
            first=max(first,ceil(((mid-half)/cp2-sz)/zScale));
            last=min(last,1+floor(((mid+half)/cp2-sz)/zScale));
          }
        }
        let n=i+j*nx+first*plane;
        for(let l=first;l<last;l++,n+=plane){
          if(!(g[n]&mask))continue;
          const c=sz+l*zScale,t=horizontal+c*dz;
          if(t<=-.61||t>=back+.425)continue;
          const offset=max(0,.66-t);
          const d2=dist+c*c-t*t+offset*offset*1.93;
          if(d2>=square)continue;
          const near=max(hard,t-.425);
          const width=wide?min(radius,max(lane,clear+breadth*t*(zoom-near))):radius;
          if(d2>=width*width)continue;
          const s=max(0,sqrt(max(0,d2))-clear)/(width-clear);
          const target=near+(zoom-near)*s*s*(3-2*s);
          if(target<back)back=target;
          if(back<=hard)return hard;
        }
      }
    }
    return back;
  }
  // 镜头将靠近近处的栏杆时，先沿外缘缓慢抬高。用整个最短悬臂的侧向余量
  // 连续计入相邻体素，避免退距已经最短时擦过一个门柱就突然跳到柱子上方。
  function orbitTilt(q,aim,yaw,pitch,r,limitTilt=-1.17,belowBeam=0,overhead=false){
    const V=voxels();
    const {max,min,floor,ceil,atan2,acos,asin,sqrt,abs}=Math;
    if(!V||pitch<=limitTilt||r<1.92)return pitch;
    const {nx,ny,nz,u0,v0,z0,g}=V;
    const du=-Math.cos(yaw),dv=-Math.sin(yaw),plane=nx*ny;
    const edge=1.614+max(0,r-2.26)*.296,guard=.39,near=r+.45;
    const x0=max(0,floor((q.u-u0+min(0,du*near)-edge)/VX));
    const x1=min(nx,ceil((q.u-u0+max(0,du*near)+edge)/VX));
    const y0=max(0,floor((q.v-v0+min(0,dv*near)-edge)/VX));
    const y1=min(ny,ceil((q.v-v0+max(0,dv*near)+edge)/VX));
    const base=max(0,floor((q.z-z0)/VZ));
    const high=min(nz-1,ceil((aim+.97-z0)/VZ));
    const roof=min(nz-1,ceil((aim+ZK3*r-z0)/VZ));
    let limit=pitch;
    for(let j=y0;j<y1;j++){
      const b=v0+(j+.5)*VX-q.v;
      for(let i=x0;i<x1;i++){
        const a=u0+(i+.5)*VX-q.u,t=a*du+b*dv,l=abs(a*dv-b*du);
        if(t<.44-edge/1.58||t>near+edge||l>edge)continue;
        const gap=sqrt(l*l+max(0,t-r)**2+(max(0,.44-t)*1.58)**2);
        if(gap>=edge)continue;
        const col=i+j*nx;
        // 门洞中央可以从梁下通过。靠近柱边才需要抬升避梁，
        // 并按肩侧的净空连续过渡，不能看见一条横梁就立刻切到俯视。
        let k=overhead?roof:high;
        while(k>=base&&g[col+plane*k]!==1)k--;
        if(k<base)continue;
        // 贴身看只从柱脚向上找。室外远景需要同时照顾悬空的挑檐。
        if(k>=high-2)while(k<roof&&g[col+plane*(k+1)]===1)k++;
        const d=(aim-z0-(k+1)*VZ-.855)/ZK3;
        const s=max(0,(gap-guard)/(edge-guard));
        // 从柱顶或从柱前缘绕过，取偏离原角度更小的一条。
        const over=d<0?atan2(d,max(t-guard,.153)):asin(min(.998,d/r));
        const along=-acos(min(1,max(0,(t-.42)/r)));
        const cap=max(over,along);
        let allowed=cap+s*s*(3-2*s)*(min(.748,pitch)-cap);
        if(belowBeam&&k>high&&g[col+plane*high]!==1)allowed+=belowBeam*(pitch-allowed);
        if(allowed<limit)limit=allowed;
      }
    }
    return min(pitch,max(limitTilt,limit));
  }
  // 地图的「停下观察」需要同时看到同伴和动物。普通跟随只校验主角背后的空间，
  // 面对矮小动物时，瞄准射线仍会穿过帽子和背包。沿肩侧的弧线找一个两边都通的机位。
  const watchCache=new WeakMap();
  function watchCamera(q,yaw,pitch,D,ht,rise,minimum,valid,canopy,gate){
    const a=fp.bankAim,V=voxels(),high=rise>.64;
    if(!V||D<minimum)return null;
    // 门扇、地形、焦段或主角改变后才重选肩侧。避免每帧重扫树冠，也不随动物的小步伐来回换肩。
    const old=watchCache.get(a);
    if(old&&old.V===V&&old.gate===gate&&old.high===high&&old.canopy===canopy&&old.D===D&&old.ht===ht&&
       old.u===q.u&&old.v===q.v&&old.z===q.z&&old.yaw===yaw&&Math.hypot(a.x-old.x,a.y-old.y)<1.18)
      return old.view&&{...old.view};
    const keep=view=>{
      watchCache.set(a,{V,gate,high,canopy,D,ht,u:q.u,v:q.v,z:q.z,yaw,x:a.x,y:a.y,view});
      return view&&{...view};
    };
    const solid=canopy&&!a.field?vAt:vAny;
    // 拾取使用最终画面。与主角错开后，另一只动物也可能恰好走到镜头前面。
    const crowd=a.shore?[]:watchCrowd(a.id,a.animal);
    const clear=(u,v,z)=>{
      const x=a.x-u,y=a.y-v,h=a.z-z,len=Math.hypot(x,y,h/ZK3);
      for(const p of crowd){
        const du=p.u-u,dv=p.v-v,t=U.clamp((du*x+dv*y)/Math.max(.01,x*x+y*y),0,1);
        const level=z+h*t-p.z;
        if(level>-.3&&level<p.h+.46&&Math.hypot(du-t*x,dv-t*y)<p.r)return false;
      }
      for(let i=.14;i<len-(a.field?.901:.29);i+=.145){
        const t=i/len;
        if(solid(V,u+x*t,v+y*t,z+h*t))return false;
        // 避开贴脸的屋脊或货棚下沿，给画面下半部留出前景。
        if(i<2.2&&solid(V,u+x*t,v+y*t,z+h*t-i*.47*ZK3))return false;
      }
      return true;
    };
    const cap=fpFov(),base=q.z+ht*.72;
    let best=null,score=0;
    // 若近处有树干或墙面，先试另一肩，再抬高。门、地面、硬墙和镜头半径仍按普通视角检查。
    for(const angle of high?[1.24,1.38,1.53,.97,.76,.58,.42]:[.174,.39,.68,1.01]){
      for(const turn of [.85,-.85,1.16,-1.16,.61,-.61,1.53,-1.53]){
        const az=yaw-turn,xy=Math.cos(angle),x=-Math.cos(az)*xy,y=-Math.sin(az)*xy,h=Math.sin(angle)*ZK3;
        let k=0;
        for(let j=.18;j<D+.18;j+=.18){
          const d=Math.min(j,D);
          if(!valid(q.u+x*d,q.v+y*d,base+h*d))break;
          k=d;
        }
        if(k<minimum||k<=score)continue;
        const u=q.u+x*k,v=q.v+y*k,z=base+h*k;
        if(bodyHits(u,v,z-.113,.236)||!clear(u,v,z))continue;
        score=k;
        best={eye:[u,v,z],yaw,pitch,fov:cap,third:k,
          canopy:canopy?[q.u,q.v,base,U.clamp(1.22+.128*k,.99,3.38)]:null};
        if(k>=D-.01)return keep(best);
      }
      if(score>=Math.min(D,5.3))break;
    }
    return keep(best);
  }
  // 料理台后方有吊灯，右侧有水槽。镜臂在滑架伸出时从灯下绕至肩侧，
  // 原有墙、地板、屋顶和窄梁检查仍生效。手动环绕和俯瞰继续使用原来的轨道。
  function kitchenShoulder(h,eye,yaw,pitch,k,valid){
    const t=h.tools,s=t.scale,[u,v,z]=t.local.at,c=Math.cos(t.face)/ZK3,b=Math.sin(t.face)/ZK3;
    const ease=v=>(v=U.clamp(v,0,1),v*v*(3-2*v));
    const w=h.state==='unfold'?ease(h.time/.819):h.state==='finish'?1-ease((h.time-.186)/.881):1;
    if(w===0)return null;
    const aspect=L.vw/L.vh,side=5.05*s+.22,back=.2*s;
    const x=u-c*back-b*side,y=v-b*back+c*side,high=z+7.74*s+.255;
    const at=r=>[eye[0]+(x-eye[0])*r,eye[1]+(y-eye[1])*r,
      eye[2]+(high-eye[2])*r-.43*Math.max(0,eye[2]-high)*Math.sin(Math.PI*r)];
    // 经过的每一段都需要能容纳镜头。家具挤占右肩时沿原路逐渐缩短。
    let room=0;
    for(let i=1;i<=24;i++){
      const n=i/24,q=at(n);
      if(!valid(...q)||bodyHits(q[0],q[1],q[2]-.113,.236))break;
      room=n;
    }
    const weight=w*room;
    if(!weight)return null;
    const center=s*U.clamp(.83+.32*(aspect-1),.816,1.073);
    const point=at(weight),dx=u+c*center-point[0],dy=v+b*center-point[1];
    const aim=z+4.23*s+.215*t.lift+.075*t.cover;
    // 远端靠近墙面时，最后半格的朝向变化会超过前面三格。视线预先朝炉心转，
    // 保留少量当前位置的修正，让眼前的锅始终留在画幅中间。
    const turn=Math.atan2(dy,dx)-yaw,tilt=Math.atan2(aim-point[2],Math.hypot(dx,dy)*ZK3);
    const end=at(room),lead=Math.atan2(v+b*center-end[1],u+c*center-end[0])-yaw;
    const arc=.373*Math.atan2(Math.sin(turn),Math.cos(turn))+.627*Math.atan2(Math.sin(lead),Math.cos(lead));
    const fov=fpFov(),normal=U.clamp(56+42*(1-aspect),56,69)*Math.PI/180;
    // 竖向主屏需要给肩宽和转动的耳朵留出横向空间。镜位不后移，以免穿过后方吊灯。
    const field=Math.max(normal,2*Math.atan(.508/Math.max(.528,aspect)));
    return {eye:point,yaw:yaw+weight*arc,
      pitch:pitch+weight*(tilt-pitch),fov:fov+weight*(field-fov),kitchen:true,
      third:k+weight*(Math.hypot(x-u,y-v,(high-aim)/ZK3)-k)};
  }
  // 磨坊里从正后方看，吊灯和后脑会挡住铜摇柄。石磨从东侧伸手，
  // 右肩方向在北边齿轮和灯罩之间。焦点留在石盘和双柄之间，不随每一摇左右扫动。
  // 走到手磨前，两种镜位的准星必须落在同一块磨石。仍由实体拾取判断
  // 是否可用，不替换拾取号。镜头按原来瞄准的方向起止，避免抬手时甩镜。
  function aimMill(cam){
    const a=fp.bankAim;
    if(!a?.mill||!cam.third||cam.mill)return cam;
    const dx=a.x-cam.eye[0],dy=a.y-cam.eye[1];
    cam.yaw=Math.atan2(dy,dx);
    cam.pitch=Math.atan2(a.z-cam.eye[2],Math.max(.01,Math.hypot(dx,dy)*ZK3));
    return cam;
  }
  function millShoulder(base,ht,valid){
    const a=fp._hero,q=fp.q,now=fp.last||0,old=fp._millView;
    const {eye,fov}=base;
    const clear=p=>valid(...p)&&!bodyHits(p[0],p[1],p[2]-.113,.236);
    let v=old,r;
    if(v&&(v.turn!==fp.yaw||v.look!==fp.pitch||v.who!==fp.p.d.species||now<v.at||
        Math.hypot(q.u-v.u,q.v-v.v,q.z-v.z)>.031)){
      fp._millView=v=null;
    }
    if(a?.mill&&fp.work?.verb==='grind'){
      const {el,dur}=a.intent;
      const still=S().reduceMotion||window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
      r=still?1:U.clamp(Math.min(el,dur-el)/.516,0,1);
      if(!r){fp._millView=null;return null;}
      // 低梁下普通跟随会随低头缩短镜臂。锁定起始镜位，回程走原来的弧线。
      if(!v||v.start!==fp.work.t0){
        v={u:q.u,v:q.v,z:q.z,who:a.who,turn:fp.yaw,look:fp.pitch,start:fp.work.t0,
           base:eye,yaw:base.yaw,pitch:base.pitch,third:base.third,stand:[q.u+.637,q.v-2.18,q.z+9.276]};
        // 最远跟随时顶梁与瓦面之间偶有一个仅能放下眼点的空片，先退回梁下再探肩。
        if(eye[2]-q.z>10.68&&!clear([eye[0],eye[1],eye[2]-.11])){
          const lower=[eye[0],eye[1],eye[2]-.355];
          if(clear(lower))v.base=lower;
        }
      }
      v.at=now;v.r=r;v.still=still;v.inward=el<.516;
    }else{
      // 正常松手已跟着动作收回。提前取消时沿剩余镜臂退回，不保存工作、角色或道具对象。
      if(!v||v.still||fp.work){fp._millView=null;return null;}
      // 按下取消时若镜头仍在前进，先减速、再转向，避免一帧内径直反推。
      const t=(now-v.at)/516,brake=v.inward?Math.min(.11,1-v.r,v.r):0;
      r=t<brake?v.r+t*(1-t/brake):v.r+brake-t;
      if(r<=1e-6){fp._millView=null;return null;}
    }
    // 自动瞄准的朝向与起点来自同一帧，不能让后续的普通探肩反复拖动退镜角度。
    const {yaw,pitch,third}=v;
    const at=(t,[side,dip,sag=0])=>{
      const p=v.stand,b=v.base,h=Math.sin(t*Math.PI),u=t-sag*t*(1-t);
      return [b[0]+(p[0]-b[0])*u,b[1]+(p[1]-b[1])*u-side*h,b[2]+(p[2]-b[2])*t-dip*h];
    };
    // 先检查普通轨道，再沿灯的北侧或下方试探。每档都检查梁、立柱和凸出的轮轴。
    const samples=64;
    if(!v.arc){
      v.arc=[[0,0],[.37,0],[0,1.52],[.4,1.52],[.2,1.89],[0,2.56],[0,2.56,.56],[-.17,2.56],[-.47,2.56],[-.85,2.28],[-.7,3.56],[-.85,4.2]].find(arc=>{
        if(!clear(at(.004,arc))||!clear(at(.012,arc)))return false;
        for(let i=1;i<=samples;i++)if(!clear(at(i/samples,arc)))return false;
        return true;
      });
      if(!v.arc){fp._millView=null;return null;}
    }
    // 铜柄开始转动前让镜头先离开鬃毛和袖口，随后平缓靠近，落点不追随手指。
    const progress=cookEase(r,.21),w=progress+.754*progress*progress*(1-progress);
    let point=at(w,v.arc);
    // 曲线插值可能擦到离散的灯罩边角。先试同一弧线最近的已验镜位，避免瞬间跳回正后方。
    if(!clear(point)){
      point=at(Math.round(w*samples)/samples,v.arc);
      if(!clear(point)){fp._millView=null;return null;}
    }
    fp._millView=v;
    // 窄窗让出左边的角、耳和袖口。机位不再后退，否则会贴进筛架。
    const aspect=L.vw/L.vh,left=U.clamp((1.29-aspect)/.29,0,1);
    const x=v.u-1.046+.221*left,y=v.v-.116,z=v.z+4.089+.31*U.clamp(ht-6.76,-1,1.8);
    const aim=p=>Math.atan2(y-p[1],x-p[0])-yaw;
    const near=aim(point),end=aim(v.stand);
    const turn=.205*Math.atan2(Math.sin(near),Math.cos(near))+.795*Math.atan2(Math.sin(end),Math.cos(end));
    // 从吊灯下低头绕过，不让视线随着避障弧线先仰起再急俯。
    const tiltAt=p=>Math.atan2(z-p[2],ZK3*Math.hypot(x-p[0],y-p[1]));
    const tilt=.652*tiltAt(point)+.348*tiltAt(v.stand);
    const field=Math.max(54*Math.PI/180,2*Math.atan(.562/Math.max(.527,aspect)));
    return {eye:point,yaw:yaw+w*turn,pitch:pitch+w*(tilt-pitch),fov:fov+w*(field-fov),
      third:third+w*(Math.hypot(point[0]-v.u,point[1]-v.v,(point[2]-z)/ZK3)-third),mill:true};
  }
  function fpCam1({eye:head,yaw,pitch:look,pull=0,flowerReturn=0,reedReturn=0}){
    const origin=fp._hero?.frame.origin;
    const q=origin&&!fp.swim?{u:origin[0],v:origin[1],z:origin[2],lv:fp.q.lv}:fp.q;
    const high=!!(S().worldHigh&&fpDist()>=.5);
    // 林窑后面是作业路旁的树杈。自动看台面时连同退距和提镜一起收，离开后走同一段平滑过渡。
    const kilnPost=!high&&!fp.orbit&&fp.bankAim?.desk&&fp.bankAim.id==='forest';
    const target=high?U.clamp(+S().worldZoom||22,11,49):kilnPost?Math.min(fpDist(),3.115):fpDist();
    const dt=U.clamp(((fp.last||0)-(fp.boomTime||0))*.001,1/125,1/12);
    fp.boomTime=fp.last;
    const rate=S().reduceMotion?1:1-Math.exp(-dt*13.6);
    const rise=fp.boom=high&&fp.boom==null?1:U.clamp((fp.boom||0)+(Number(high)-(fp.boom||0))*rate,0,1);
    fp.camD+=(target-fp.camD)*rate;
    if(Math.abs(target-fp.camD)<.02)fp.camD=target;
    const D=fp.camD-Math.min(pull,Math.max(0,fp.camD-4.111));
    if(fp.depth)return vale.camera(head,yaw,look,D,rise,fpFov());
    const mill=!!(fp._hero?.mill||fp._millView||fp.bankAim?.mill)&&D>=.3&&target>=.5&&!high&&!fp.orbit&&(!fp.bankAim||fp.bankAim.mill)&&
      !fp.auto&&!fp.swim&&!fp.air&&!fp.pose&&!fp.hearth&&!fp.lift&&destId()==='farm'&&
      !fp.keys.has('f')&&!fp.keys.has('b')&&!fp.keys.has('l')&&!fp.keys.has('r');
    if(!mill&&fp._millView)fp._millView=null;
    if(D<.3)return {eye:head,yaw,pitch:look,fov:fpFov(),third:0};
    // 肩后留出工作台和足底。仰视时悬臂不能钻到地下，朝向仍由玩家控制。
    const desk=!fp.orbit&&destId()==='metro'&&PP.METRO3D?.atCounter?.(q,fp.yaw);
    // 固定家具前留出转身的位置。步行到最后一格时渐收侧肩，按下操作键的
    // 前后两帧沿用同一条避障臂，起身往回走也顺着原路放开。
    const homeCam=!fp.orbit&&(!high||fp.hearth?.seat||fp.hearth?.basin)&&!fp.voyage&&!fp.auto?.sailing&&!destId()&&!fp.swim&&!fp.lift&&!fp.air&&Math.min(D,target)>=1.74;
    // 门口的地垫、台阶和连廊没有房间名。跨过这些边界时不要突然换一套跟随规则。
    // 迈向水泵和松开泵柄后的回视都用脚下真实的步行避障。否则清掉回视记录的下一帧
    // 才看见身后的箱笼，镜头会从水平肩位突然跳到头顶。正式取水仍由 fp.hearth 接管。
    // 钓岸标记只决定目光。岸边的树干、护栏和山崖仍让日常跟随机位负责避让。
    const mapGlance=fp.bankAim&&!fp.bankAim.shore;
    const walking=homeCam&&!fp.hearth&&!fp.work&&!mapGlance&&!fp.pose&&!fp._hero?.parcel&&!fp._hero?.bench&&
      !fp.cafeManual&&!fp.cafePage&&!fp.deskPage&&!fp.cookApproach&&!fp.wheel&&!fp.heating&&
      !fp._cookView&&!fp.watchOrigin;
    let approach=0,seatPoint=null;
    if(walking){
      const dx=Math.cos(fp.yaw),dy=Math.sin(fp.yaw);
      for(const item of F.FIX||[]){
        if(item.lv!==q.lv||!(item.spot||item.sleeper||item.do==='bath')||item.activity==='tele'||item.activity==='desk')continue;
        const u=item.at[0]-q.u,v=item.at[1]-q.v,near=u*u+v*v;
        if(near>15.21)continue;
        const reach=Math.sqrt(near),turn=(dx*u+dy*v)/Math.max(.001,reach);
        const weight=liftEase(U.clamp((3.9-reach)/1.687,0,1));
        const face=liftEase(U.clamp((turn+.52)/1.26,0,1));
        const strength=weight*Math.max(face,1-liftEase(U.clamp((reach-.27)/1.12,0,1)));
        if(strength>approach){
          approach=strength;
          seatPoint=item.do==='sit'&&!item.activity&&reach<.575&&item.spot?
            {at:item.spot,weight:liftEase(U.clamp((.575-reach)/.393,0,1))}:null;
        }
      }
    }
    const indoor=!!(walking||fp.hearth||fp._hero?.bench||fp._hero?.parcel||fp.bankAim?.desk||desk);
    const ht=PP.PROTAGONIST.height(fp.p);
    const port=destId()==='metro'&&PP.METRO3D?.doorView?.(q,indoor,high,ht);
    // 围看和普通跟随都须保留已经选择的第三人称，避免一靠上椅背就跳回双眼。
    // 主动进入第一人称或拉近到眼前时，沿用原来的眼位和视线。
    const attended=homeCam&&!!(walking||(fp.hearth?.seat||fp.hearth?.basin)&&!fp.hearth.dock);
    // 第三人称在原来的肩后位置看主角转身，避免跟着脸绕半圈并越过墙角。
    // 只有看向窗外时让镜头随视线转到窗前。
    // 还在退篮时，肩位与抬臂沿原轨迹回收，不能在接住玩家转向的第一帧清零。
    if(attended&&!flowerReturn&&fp.hearth?.kind!=='view'){
      yaw=fp.yaw;look=fp.pitch;
    }
    const free=!!fp.orbit||attended;
    // 廊架的垂花与树叶可淡出，只有木柱和梁木真正挡住了机位。
    const garden=free&&F.MD?.[fp.hearth?.pr?.room]?.kind==='patio'&&!destId();
    // 走进窄畦前逐渐让开视线内的枝叶，人物转身后仍留着身旁和远处的树冠。
    // 完整肩后跟随才使用这条通道，滑回眼位、环看和俯瞰各走原来的路径。
    let plotLane=0,rowKind;
    const country=destId();
    if(D>=3.98&&target>=4&&!high&&!free&&!fp.air&&!fp.swim&&
      (country==='garden'||country==='orchard'||country==='farm'||country==='coffee')){
      for(const s of PP.COUNTRY3D.sites(country)){
        const dx=Math.abs(s.u-q.u),dy=Math.abs(s.v-q.v);
        let edge;
        if(s.kind==='plot')edge=Math.max(dx-2.47,Math.abs(dy-1.86)-.48);
        else if(s.kind==='pump')edge=Math.hypot(s.u-1.53-q.u,s.v+1.198-q.v)-.217;
        else if(s.kind==='compost')edge=Math.hypot(s.u-q.u,s.v+2.42-q.v)-.51;
        else if(s.kind==='coffeeTree')edge=Math.abs(Math.hypot(dx,dy)-3.13)-.695;
        else if(s.kind==='hive')edge=Math.abs(Math.hypot(dx,dy)-2.566)-.386;
        else if(s.kind==='fruit'||s.kind==='wheat')edge=Math.abs(Math.hypot(dx,dy)-(s.kind==='fruit'?4.15:3.55))-.63;
        else continue;
        const zone=1-liftEase(U.clamp(edge/1.77,0,1));
        if(zone>plotLane){rowKind=s.kind;plotLane=zone;}
        if(plotLane===1)break;
      }
    }
    // 林下、河谷的普通肩后跟随。航行、工作、交互对焦和窄畦仍沿用各自的构图。
    // 街道两侧还要从门框、檐口和摊位之间取景。室内对焦保留柜台自己的肩位。
    const townStreet=country==='metro'&&!port&&!indoor;
    const trailFollow=country&&(country!=='metro'||townStreet)&&!high&&!free&&!fp.air&&!fp.lift&&!fp.swim&&!plotLane&&
      !fp.voyage&&!mapGlance&&!fp.hearth&&!fp.work&&!fp._hero?.bench&&!fp._hero?.parcel&&D>=3.98&&target>=4;
    // 苇苗与花篮收手时由工作镜头归还普通肩位，余角与林下避障沿同一进度交接。
    // 林窑和田园摊位的构图刚交回手动操作时，按原来的方向和实体避障逐渐恢复提镜与退距。
    const recent=fp._postLean,age=recent?fp.last-fp._postAt:Infinity;
    const returning=recent&&age>=0&&age<169&&!S().reduceMotion&&!fp.bankAim&&!free&&!high&&!fp.swim&&!fp.air&&
      !fp.auto&&!fp.pose&&!fp.work&&destId()===recent.id&&Math.hypot(q.u-recent.u,q.v-recent.v)<.846;
    const trailWeight=trailFollow?(1-reedReturn)*(returning?liftEase(age/169):1):0;
    const canopy=(high||free||plotLane>0||trailFollow)&&(!indoor||garden)&&!fp.swim&&!fp.lift&&!port;
    const low=indoor?look+(U.clamp(look,-.51,-.264)-look)*(walking?approach*(1-flowerReturn):1):look;
    let pitch=low+rise*(U.clamp(-.932+look*.395,-1.345,-.48)-low);
    if(free&&!attended)pitch=look;
    else if(port&&Number.isFinite(port.pitch))pitch=Math.min(pitch,port.pitch);
    // 狭街允许收到近肩，别被拱廊逼成第一人称，也不从室内窗户向街上拍。
    const narrow=trailFollow&&townStreet;
    const gate=F.GATEI&&portalFrame(destId());
    const close=gate&&Math.hypot(gate.u-q.u,gate.v-q.v)<D+3;
    // 身体靠近门时会为鼻尖和耳朵后撤半步，门槛进度只取脚下的位置。
    const local=close?portalLocal(fp.q,gate):null;
    const open=close?(destId()?destOpen(performance.now()):homeOpen(performance.now())):0;
    // 从门前向街上走时，肩机沿门面让开主角。先留出相机实际的半径，
    // 再按有效退距构图，避免为凑足悬臂仰角而越过头顶。
    const press=close&&open<=.08&&trailFollow&&Math.abs(q.z-gate.z)<3.8?portalLocal(q,gate):null;
    const rearward=press?-gate.nx*Math.cos(yaw)-gate.ny*Math.sin(yaw):0;
    const doorBehind=press&&rearward>.17&&press.depth<0&&press.depth> -4.91&&Math.abs(press.side)<2.57;
    const spare=doorBehind?Math.max(.408,(-press.depth-.601)/rearward):Infinity;
    const gateLean=doorBehind?liftEase(U.clamp((3.196-spare)/2.34,0,1))*
      liftEase(U.clamp((2.57-Math.abs(press.side))/.83,0,1)):0;
    // 第三人称背对门廊时，高个角色若强求全身都进画面，镜头会先抬过门柱，
    // 再撞回双眼。从肩部到两侧柱面的可用距离先约束最短退距，近门仍用让肩。
    const jambRoom=doorBehind?spare-.566*liftEase(U.clamp((spare-1.49)/1.284,0,1))
      +Math.max(0,Math.abs(press.side)-1.614)**2*1.863:Infinity;
    const rearLimit=Math.min(gateLean?spare:Infinity,jambRoom);
    const minBack=free?U.clamp(ht*.281,1.74,2.05):
      Math.min(rearLimit-.121,indoor||port||mill?2.07:narrow?2.33:Infinity,Math.max(1.92,companions.radius(fp.p)*1.9,ht*.46));
    const lv=q.lv,ceil=destId()?Infinity:ceilAt(q.u,q.v,lv);
    // 近镜按落脚点构图，拉远后才抬到肩线。高个伙伴留出蹄、尾和下方提示的位置。
    const near=U.clamp(3.61-.16*(ht-3),2.88,3.7),far=U.clamp(ht*.8+.93,3.2,5.6);
    // 踩上蒸汽凳时头顶离屋檐不到一臂。拉远不再抬高机臂起点，防止穿过梁下狭缝。
    const lowSeat=attended&&fp.hearth?.steam?liftEase(U.clamp((ceil-q.z-8.326)/1.721,0,1)):1;
    // 退路贴近门楣时按真实可用的退距构图。远距的肩线不能抬入横梁。
    const cover=trailFollow&&gate&&D>6?liftEase(U.clamp((4.883-Math.hypot(gate.u-q.u,gate.v-q.v))/2.354,0,1))*
      liftEase(U.clamp(.718-Math.cos(yaw)*gate.nx-Math.sin(yaw)*gate.ny,0,1)):0;
    const shoulder=near+(far-near)*U.clamp((D-6)/5,0,1)*lowSeat*(1-cover)+gateLean*Math.max(0,ht-near-1.31);
    // 潜水时抬手、摆腿会改变模型最低点。以实际游泳深度和海床构图，不能每挥一次
    // 手就拿躯干随之起伏的原点去撞礁，导致跟随镜头从后脑跳进眼睛再弹回去。
    const bed=fp.swim?surf(q.u,q.v,q.z+.161).z:null;
    const waterAim=fp.swim?Math.max(q.z+SWE,Number.isFinite(bed)?bed+U.clamp(.551*ht,2.416,3.184):-Infinity):0;
    // 贴水跟拍时，镜头也应穿过水面。直接按视角后退会把镜头落在荷叶或岸上，
    // 玩家在水下却只能看见叶背。随真实没入深度缓和地收起抬肩并压低悬臂。
    // 保留手动环看、主动俯瞰和人物本来的游向。
    const surface=fp.swim&&!free&&!high?waterAt(q.u,q.v)?.z:null;
    const dive=surface!=null?liftEase(U.clamp((surface-q.z-SWE)/1.258,0,1)):0;
    const ceiling=dive?Math.max(surface-.648,Number.isFinite(bed)?bed+.986:-Infinity):Infinity;
    const lowAim=dive?waterAim+dive*(Math.min(waterAim,ceiling)-waterAim):waterAim;
    // 选中的岸位有固定注视点。长悬臂若跟着抬手、低头的眼高抖动，在冰檐下会放大为进退。
    // 仅稳定肩后的支点。第一视角仍从当帧双眼发出，环看和自主转身恢复原跟随。
    const headLimit=fp.bankAim?.shore&&!free&&!high?q.z+normalEye():head[2];
    const aim=fp.swim?lowAim:Math.min(q.z+(port?.cap??Infinity),Math.max(q.z+Math.min(1.61,.984+.128*ht),Math.min(headLimit,q.z+shoulder+(2.15-shoulder)*rise)));
    const step=.18;
    let k=0;
    const lift=U.clamp(1.4-.09*(ht-3),.95,1.5)*(1-.827*dive)*(free?flowerReturn:1);
    // 系泊的空艇与栈桥单独绘制，不在陆地碰撞格里。它们只约束第三视角的目光。
    const dock=lv===1&&!fp.swim&&!fp.lift&&!fp.voyage&&!fp.through&&
      PP.MOORING?.shoreLens?.(PP.AIRWAYS.get(country),q,yaw,pitch,D,aim+lift);
    if(dock)pitch=dock.pitch;
    const cp=Math.cos(pitch);
    let du=-Math.cos(yaw)*cp,dv=-Math.sin(yaw)*cp,dz=-Math.sin(pitch)*ZK3;
    // 凸窗和蒸汽房的屋檐较低。仰臂接近正上方时把焦点从肩线落到腰侧，
    // 匀出耳朵与屋顶之间的空隙，维持玩家原来的环看方位和实际目高。
    const homeOrbit=free&&!destId()&&!fp.swim&&!fp.air&&!fp.lift;
    // 就座环看时，墙面挡住退路后只抬高机臂会被后脑挡住两只手。
    // 从侧面向背面转时把焦点顺着手臂送到膝前，侧看仍沿用完整构图。
    // 凸窗的视线要越过肩膀望向室外，不能像翻书时一样一路压向手心。
    const rest=homeOrbit&&fp.hearth?.seat&&fp.hearth.kind!=='view'&&!fp.hearth.quilt&&!fp.hearth.basin&&!fp.hearth.dock&&fp.hearth;
    const rear=rest&&Number.isFinite(rest.face)?Math.cos(yaw-rest.face):0;
    const follow=rest&&(rest.kind==='read'||rest.steam)?liftEase(U.clamp((rear+.149)/.897,0,1))*
      liftEase(U.clamp(fp._hero?.frame.rig.seat||0,0,1)):0;
    // 室外花廊、上下相接的房间都可能比名义层高更矮，沿角色上方同一列碰撞格找第一根梁。
    let roof=ceil;
    if(homeOrbit&&indoor)for(let z=aim+2.71;z<Math.min(roof,aim+6.47);z+=VZ){
      if(wallAt(q.u,q.v,z)||bodyHits(q.u,q.v,z-.15,.46)){roof=z;break;}
    }
    const sink=homeOrbit?Math.max(0,Math.min(aim-q.z-1.41,Math.max(fp.hearth?.basin?1.45:0,aim+2.29*ZK3+.72-roof))):0;
    const centre=()=>sink?aim-sink*liftEase(U.clamp((-pitch-.649)/.643,0,1)):aim;
    const zAt=n=>centre()+dz*n+lift*(n/Math.max(D,1));
    let waterLimit=Infinity;
    if(dive){
      // 先留满人物与尾巴需要的最小退距，再按视线碰撞缩短远端。不能只钳住眼点，
      // 否则相机方向和真实焦点分离，抬头时会把游泳的角色推到画框之外。
      const range=Math.min(D,Math.max(minBack+.28,4.28));
      const raw=zAt(D),hood=ceiling+(1-dive)*Math.max(0,raw-ceiling);
      const cap=U.clamp((hood-aim-lift*range/Math.max(D,1))/(ZK3*range),-.995,.999);
      if(zAt(range)>hood){
        pitch=-Math.asin(cap);
        du=-Math.cos(yaw)*Math.cos(pitch);dv=-Math.sin(yaw)*Math.cos(pitch);dz=ZK3*cap;
      }
      waterLimit=Math.max(hood,aim)+.002;
    }
    // 活动门扇和门平面不进入静态体素。在后退和探肩两条射线上都检查。
    const leaves=close?PP.DOORWAY?.profile?.(open):null;
    const doorAt=(u,v,z)=>{
      if(!close||z<gate.z-.45||z>gate.z+10.21)return false;
      const x=Math.abs(-(u-gate.u)*gate.ny+(v-gate.v)*gate.nx);
      const y=(u-gate.u)*gate.nx+(v-gate.v)*gate.ny;
      if(x>2.357||y> .68||y< -1.65)return false;
      if(x<=1.64&&y>-.314)return true;
      return leaves&&PP.DOORWAY.closeToLeaf(leaves,x,y);
    };
    const pivot=[q.u,q.v,head[2]];
    const valid=(u,v,z)=>{
      if(destId()==='metro'&&PP.METRO3D?.insideBoom?.(pivot,u,v,z,high,indoor)===false)return false;
      if(z>waterLimit||doorAt(u,v,z)||(!destId()&&!fp.lift&&F.LIFT?.hits(u,v,z,.42)))return false;
      if(z<surfTop(u,v,z)+.75||z>Math.min(ceil,destId()?Infinity:ceilAt(u,v,lv))-.54)return false;
      if(wallAt(u,v,z,canopy)||wallAt(u-dv*.15,v+du*.15,z,canopy)||wallAt(u+dv*.15,v-du*.15,z,canopy))return false;
      return true;
    };
    const sweep=()=>{
      let free=0;
      for(let n=step;n<D+step;n+=step){
        const next=Math.min(n,D);
        if(!valid(q.u+du*next,q.v+dv*next,zAt(next))){
          // 门前相机很近，半格的误差会把视线摆到另一侧。细分至约 1/90 格。
          if(gateLean||attended&&free>=minBack-step&&free<required+step){
            let stop=next;
            for(let j=0;j<4;j++){
              const mid=(free+stop)*.5;
              if(valid(q.u+du*mid,q.v+dv*mid,zAt(mid)))free=mid;else stop=mid;
            }
          }
          break;
        }
        free=next;
      }
      return free;
    };
    const required=Math.min(D,rearLimit-.071,Math.max(minBack,walking?2.918:attended?2.888:2.26));
    // 远景环看时，退到肩后的最短距离会把镜头压进高个伙伴耳朵。
    // 先为完整身形预留悬臂，让相机绕过前方的廊柱、矮墙和坡坎。室内另求梁下净空。
    const skyOrbit=free&&high&&canopy&&!indoor&&!fp.air&&D>6.8;
    const frameBack=skyOrbit?Math.min(D,U.clamp(4.543+ht*.298,5.48,6.94)):required;
    // 能从梁下正常看到肩背时，头顶的屋面和门框不应把跟随视角推成俯视。
    // 仍按真实的近墙距离渐进抬臂。悬臂改变角度后重新检查，不能直接沿用旧退距。
    let clearBack=null;
    if((free||trailFollow)&&!fp.swim&&(!indoor||homeOrbit)){
      // 花廊的座背沿檐梁，藤叶之间的小缝不够相机通过。转到背后时提前抬高，再沿侧肩放回。
      const over=garden&&roof<ceil&&Number.isFinite(fp.hearth.face)?
        -1.372*liftEase(U.clamp((Math.cos(yaw-fp.hearth.face)-.146)/.737,0,1)):Infinity;
      const belowBeam=walking?1-liftEase(U.clamp(((fp._hero?.frame.headMove?.wallFold||0)-.887)/.103,0,1)):0;
      // 岸边系缆柱贴身时要提前顺着柱面抬起，不能等拦住整条短臂后突然从柱下跳到柱顶。
      // 近景只算贴地的实体，仍允许从棚下看出去。拉远或穿行廊道时才计入悬挑的屋面。
      const cap=skyOrbit?-1.451:walking?-1.508:homeOrbit?-1.17:-1.488;
      if(walking){
        clearBack=sweep();
        // 柱影靠近相机路径时先抬臂，不能等一碰到柱角才跳上去。
        if(clearBack>frameBack-.24){
          for(const d of [.12,.56,1.04,1.61,2.15,2.76]){
            if(d>=clearBack)break;
            const u=q.u+du*d,v=q.v+dv*d,z=zAt(d);
            if(bodyHits(u-.5*dv,v+.5*du,z-.23,.46)||bodyHits(u+.5*dv,v-.5*du,z-.23,.46)){
              clearBack=null;break;
            }
          }
        }
      }
      const highRoom=clearBack!=null?liftEase(U.clamp((clearBack-frameBack+.24)/Math.min(1.1,D-frameBack+.24),0,1)):0;
      const ceilingAngle=highRoom===1?pitch:Math.min(over,orbitTilt(q,aim,yaw,pitch,frameBack,cap,belowBeam,skyOrbit||!!walking));
      const limit=ceilingAngle+(pitch-ceilingAngle)*highRoom;
      if(limit!==pitch){
        clearBack=null;
        pitch=trailFollow?pitch+(limit-pitch)*trailWeight:limit;
        const c=Math.cos(pitch);
        du=-Math.cos(yaw)*c;dv=-Math.sin(yaw)*c;dz=-Math.sin(pitch)*ZK3;
      }
    }
    k=clearBack??sweep();
    // 菜畦通道背后的棚柱可能挡住肩后。跟随已经拉到全身时才借用俯仰避障，
    // 避免伸手和收手的转角让相机在肩后、双眼间反复来回。缩回眼位仍按原过渡。
    if(free||trailFollow||(plotLane>0||fp.swim)&&k<required){
      // 环看时，不能从镜头的任意方向直接退回眼睛，向后看会照见颈部截面。
      // 先在指定方位上找安全退距；没有净空才按由近到远的仰俯角找位置。
      // 求解只读地形、固体和活动门，不改人物朝向、脚下坐标和用户保存的角度。
      const wanted=pitch;
      const set=n=>{
        pitch=n;
        const c=Math.cos(n);
        du=-Math.cos(yaw)*c;dv=-Math.sin(yaw)*c;dz=-Math.sin(n)*ZK3;
      };
      const clear=n=>{
        for(;n>Math.min(1.04,minBack-.093);n-=.09){
          const u=q.u+du*n,v=q.v+dv*n,z=zAt(n);
          if(valid(u,v,z)&&!bodyHits(u,v,z-.113,.236))return n;
        }
        return 0;
      };
      k=clear(k);
      if(skyOrbit&&k<frameBack){
        // 悬挑屋面和会转动的门不一定有柱脚。沿当前方位找最近的净空，若是低檐仍走梁下。
        let angle=wanted,distance=k,from=wanted;
        for(let a=wanted;a> -1.486;){
          a=Math.max(-1.486,a-.118);
          set(a);
          const room=clear(sweep());
          if(room>distance+.12){angle=a;distance=room;}
          if(room>=frameBack){
            distance=room;angle=a;
            for(let i=0;i<4;i++){
              const t=(from+angle)*.5;
              set(t);
              const n=clear(sweep());
              if(n>=frameBack){distance=n;angle=t;}else from=t;
            }
            break;
          }
          from=a;
        }
        set(angle);k=distance;
      }
      if(k<required){
        let choice=pitch,best=k;
        const scan=n=>{
          if(n<-(walking?1.570795:1.539)||n>1.539)return false;
          set(n);
          const room=clear(sweep());
          if(room>best){choice=n;best=room;}
          return best>=required;
        };
        // 空旷地面仰拍到达地平线时连续停止，限幅不让视角跳回角色身内。
        const ground=surfTop(q.u,q.v,q.z+.24);
        if(wanted>.0&&Number.isFinite(ground)){
          const a=Math.asin(U.clamp((aim-ground-.835)/(ZK3*required),0,.999));
          if(a<wanted)scan(a);
        }
        for(let i=1;i<=26&&best<required;i++){
          const h=i*.122;
          if(scan(wanted-h)||(!homeOrbit||!indoor||wanted>0)&&scan(wanted+h))break;
        }
        if(best<required)scan(walking?-1.570795:-1.539);
        if(best>=required&&Math.abs(choice-wanted)>.042){
          // 只在可用侧二分，降低窄柱、檐口和台阶带来的阶梯跳动。
          let near=wanted;
          for(let i=0;i<4;i++){
            const n=(near+choice)*.5;
            set(n);
            const room=clear(sweep());
            if(room>=required){choice=n;best=room;}else near=n;
          }
        }
        set(choice);k=best;
      }
      if(free)k=orbitClearance(q,centre(),du,dv,dz/ZK3,D,k,frameBack,canopy,walking||attended&&!high);
      else if(trailFollow&&k>required){
        // 肩后的视线比环看多一段抬升。沿实际斜线探测邻近树干，提前收回，
        // 不等一根细枝正好落在中心线上的那一帧才从树后跳到树前。
        const z=(dz+lift/D)/ZK3,d=Math.hypot(du,dv,z);
        const room=orbitClearance(q,centre(),du/d,dv/d,z/d,D*d,k*d,required*d,canopy,false,true)/d;
        k=Math.max(required,k+(room-k)*trailWeight);
      }
    }
    let previousHead=null,previousZ=null;
    // 拖动经过窗框和梁柱，从当前可用位置平顺收放，避免上一帧看屋顶、下一帧看地板。
    if(homeOrbit&&indoor&&D>=minBack){
      const last=fp.wallView;
      const delta=last&&Math.abs(Math.atan2(Math.sin(last.yaw-yaw),Math.cos(last.yaw-yaw)));
      if(last&&delta<.48&&Math.hypot(q.u-last.u,q.v-last.v,(q.z-last.z)/ZK3)<1.28&&(fp.last||0)-last.time<385){
        if(Number.isFinite(last.framing)){
          previousHead=last.framing;
          previousZ=last.eyeZ;
        }
        // 同样的俯仰角在长臂末端会扫过更大的弧线。
        const turnRate=walking&&last.walking?1.696*Math.min(1,3.71/last.k):2.24;
        const limit=.019+Math.min(.101,delta*1.05+dt*turnRate);
        if(Math.abs(pitch-last.pitch)>limit){
          const wanted=pitch;
          const trial=last.pitch+U.clamp(pitch-last.pitch,-limit,limit);
          const turns=[trial,last.pitch,last.pitch-limit];
          // 花廊的横梁正上方还有一段斜檐。高个旅人起身时先沿梁下向外平移，
          // 直到原来侧肩真的没有余地才走檐上方，不能跳过仍能退回去的一侧。
          if(garden&&attended&&!high&&last.pitch<-.391&&trial<last.pitch)
            turns.push(last.pitch+limit,last.pitch+1.74*limit);
          if(walking)turns.push(last.pitch-limit*2,last.pitch-limit*2.58);
          turns.push(wanted);
          for(const angle of turns){
            if(angle< -(walking?1.569:1.539)||angle>1.539)continue;
            pitch=angle;const c=Math.cos(angle);
            du=-Math.cos(yaw)*c;dv=-Math.sin(yaw)*c;dz=-Math.sin(angle)*ZK3;
            if(angle===wanted)break;
            let n=sweep();
            // 小室转身时最后一格的两端可能都不适用。按真实最小距离再试一次，
            // 避免舍去半格就从梁下突然跳到正上方。
            if(attended&&n>=minBack-step){
              while(n>minBack&&bodyHits(q.u+du*n,q.v+dv*n,zAt(n)-.113,.236))n-=.042;
              if(n<=minBack){
                const u=q.u+du*minBack,v=q.v+dv*minBack,z=zAt(minBack);
                if(valid(u,v,z)&&!bodyHits(u,v,z-.113,.236))n=minBack;
                else continue;
              }
            }else for(;n>=minBack;n-=.09)if(!bodyHits(q.u+du*n,q.v+dv*n,zAt(n)-.113,.236))break;
            if(n<minBack)continue;
            k=orbitClearance(q,centre(),du,dv,dz/ZK3,D,n,required,canopy,walking||attended&&!high);
            break;
          }
        }
      }
      // 相邻房间的天花板不一定等高。过门前沿当前步幅预看几帧，
      // 在跨进较低那间屋之前就收回悬臂，手动环看不改变视线。
      if(walking&&last?.walking&&delta<.23&&(fp.last||0)-last.time<199&&dz>.19){
        const x=q.u-last.u,y=q.v-last.v,len=Math.hypot(x,y);
        if(len>.003&&len<.211){
          const n=Math.min(7,.69/len);
          const next=ceilAt(q.u+n*x,q.v+n*y,lv);
          if(zAt(k)>next-.713){
            const cap=Math.max(minBack,last.k-.243,(next-.713-centre())/dz);
            if(cap<k&&valid(q.u+du*cap,q.v+dv*cap,zAt(cap))&&!bodyHits(q.u+du*cap,q.v+dv*cap,zAt(cap)-.113,.236))k=cap;
          }
        }
        if(k<last.k-.283){
          const n=Math.min(last.k-.283,k+.217,sweep()),u=q.u+du*n,v=q.v+dv*n,z=zAt(n);
          if(n>k&&valid(u,v,z)&&!bodyHits(u,v,z-.113,.236))k=n;
        }
      }
      // 花廊的座前正对横梁，翻身挂脚时骨盆先向上画弧再下沉。沿这条弧先收回
      // 自动跟随臂，留出肩高的余量，避免等碰到梁才骤退。用户环绕和俯瞰不动。
      if(garden&&attended&&!high&&rest&&rear<-.51){
        const phase=fp._hero?.frame.rig.seat||0;
        const lift=liftEase(U.clamp((phase-.217)/.341,0,1))*(1-liftEase(U.clamp((phase-.691)/.238,0,1)));
        const align=liftEase(U.clamp((-rear-.51)/.434,0,1));
        const close=U.clamp(3.162-.867*lift,minBack,D);
        const cap=Math.max((last?.k||0)-.217,k+(close-k)*align);
        if(k>cap){
          const u=q.u+du*cap,v=q.v+dv*cap,z=zAt(cap);
          if(valid(u,v,z)&&!bodyHits(u,v,z-.113,.236))k=cap;
        }
      }
      // 檐角一旦让出大段净空，伸臂分摊到后续几帧。
      const leavePatio=walking&&last?.station&&F.MD?.[last.station.pr?.room]?.kind==='patio';
      if((rest&&last?.station===rest||walking&&last?.walking||leavePatio)&&delta<.23&&(fp.last||0)-last.time<199){
        const limit=last.k+.062+Math.min(.153,dt*3.412+delta*1.44);
        if(k>limit){
          const u=q.u+du*limit,v=q.v+dv*limit,z=zAt(limit);
          if(valid(u,v,z)&&!bodyHits(u,v,z-.113,.236))k=limit;
          else if(garden&&attended){
            // 坐到花廊椅上时，檐边花串偶尔恰好占住下一步。先收回至同侧
            // 最近的净空，不能因为最远处已无遮挡就一下子弹到梁外。
            for(let n=limit-.026;n>=Math.max(minBack,limit-.237);n-=.026){
              const a=q.u+du*n,b=q.v+dv*n,h=zAt(n);
              if(valid(a,b,h)&&!bodyHits(a,b,h-.113,.236)){k=n;break;}
            }
          }
        }
      }
      fp.wallView=k>=minBack?{yaw,pitch,k,station:rest,walking,u:q.u,v:q.v,z:q.z,time:fp.last||0}:null;
    }else fp.wallView=null;
    if(high&&!free&&rise>.17&&!fp.swim){
      // 门拱、树冠和港灯很容易挡在身后。只在俯瞰中尝试抬高悬臂，
      // 行走方向和准星的水平朝向不变。室内最多退到本层天花板。
      const lean=a=>{
        pitch=a;const c=Math.cos(a);du=-Math.cos(yaw)*c;dv=-Math.sin(yaw)*c;dz=-Math.sin(a)*ZK3;
      };
      const base=pitch;
      let best=pitch,score=k;
      const previous=fp.highTilt||0;
      const maxD=Math.min(D,Math.max(0,(ceil-aim-.55)/(Math.max(.2,dz))));
      if(k<maxD*.82){
        const cap=Math.min(.53*rise,1.38+base);
        for(let shift=Math.min(.125,cap);shift>.005;shift=Math.min(shift+.125,cap)){
          const a=base-shift;lean(a);
          const dist=sweep(),merit=dist/(1+shift*.78)+Math.min(.72,dist*.045)*(1-Math.min(1,Math.abs(shift-previous)*5));
          if(merit>score+.48){score=merit;best=a;k=dist;}
          if(dist>=D-.06||shift>=cap)break;
        }
      }
      // 腾出空间之后慢慢放低，不要在两片相邻叶子之间来回跳。
      const drift=Math.max(0,previous-rate*.115);
      if(drift>base-best+.011){
        lean(base-drift);const free=sweep();
        if(free>k*.83){best=pitch;k=free;}
      }
      lean(best);fp.highTilt=base-best;
    }else fp.highTilt=0;
    // 与门扇留出镜头本身的半径。否则刚好擦过门钉时，横向检测会突然让开一整步。
    if(gateLean){
      const reach=(spare+.107)/Math.max(.157,Math.cos(pitch));
      k+=Math.min(0,reach-k)*gateLean;
    }
    // 开门后在最后三步顺着行进方向过渡到眼睛位置，两侧共用相同的相机距离曲线。
    if(local&&open>.08&&Math.abs(local.side)<2.28&&Math.abs(local.depth)<3.52&&Math.abs(q.z-gate.z)<3){
      const t=liftEase(U.clamp((Math.abs(local.depth)-.29)/3.23,0,1));
      const keep=Math.max(t,liftEase(U.clamp((Math.abs(local.side)-1.12)/1.16,0,1)));
      const dist=Math.min(k,keep*D);
      if(dist<minBack){
        // 镜头沿肩线靠近，绕开后脑；当门框挡在侧面时只用剩下的净空。
        // 第三视角仍应画全身。只有镜头贴到双眼才省去头部。
        const mix=liftEase(dist/minBack),follow=liftEase(U.clamp((dist-.024)/.708,0,1));
        const back=dist*follow,ry=Math.cos(yaw),rx=-Math.sin(yaw);
        const u=head[0]+(q.u-head[0])*mix+du*back,v=head[1]+(q.v-head[1])*mix+dv*back;
        const z=head[2]+(zAt(dist)-head[2])*mix;
        const regular=free?0:U.clamp((ht-2.65)*.32,.13,1.12)*U.clamp((minBack-2)/3,0,1)*(1-rise);
        const shift=liftEase(U.clamp(1.66*(1-dist/minBack),0,1))*follow;
        const onward=Math.max(0,ry*gate.nx-rx*gate.ny);
        const want=regular*mix+shift*U.clamp(.175*ht,.812,1.245)*(1-.182*onward);
        let side=0;
        for(let x=.08;x<want+.08;x+=.08){
          const a=Math.min(x,want),cu=u+rx*a,cv=v+ry*a;
          if(!valid(cu,cv,z)||bodyHits(cu,cv,z-.113,.236))break;
          side=a;
        }
        const eye=[u+rx*side,v+ry*side,z];
        const offset=Math.hypot(eye[0]-head[0],eye[1]-head[1],(eye[2]-head[2])/ZK3);
        const first=offset<.48;
        // 正往前走时注视门洞里面，不让近处的门柱遮满画面。转头看其他方向时逐渐放手。
        const forward=Math.max(.3,back+Math.abs(local.depth)+.58);
        const steer=free?0:onward*onward*shift*Math.min(.363,Math.atan2(side,forward));
        return {eye,yaw:yaw-steer,pitch:look+(pitch-look)*mix,fov:fpFov(),third:first?0:Math.max(.6,offset),
          tight:!first&&Math.hypot(side,back)<.76};
      }
      k=dist;
    }
    // 狭窄花床和洞穴会压掉正后方的跟随机位。尝试沿侧肩绕开近墙，仍保留手动环看。
    // 到岸时正后方可能紧贴树干。与看动物不同，钓点的侧肩不跟随游鱼，
    // 也不追逐过路的人。找不到安全侧肩才允许普通镜头回到眼位。
    function tightView(){
      if(fp.bankAim?.shore&&!free&&!high&&!fp.swim&&!fp.lift&&D>=3.9){
        const side=watchCamera(q,yaw,pitch,Math.min(4.113,D),ht,rise,Math.min(2.613,minBack),valid,canopy,open);
        if(side){
          side.shore=true;
          if(fp._floatView)castView(side,q,aim,valid);
          return side;
        }
      }
      return {eye:head,yaw,pitch:look,fov:fpFov(),third:0,tight:free};
    }
    if(fp.bankAim?.field&&(k<minBack||high&&['bloom','fan','branch'].includes(fp.bankAim.machine?.kind))&&!free&&!indoor&&!port&&!fp.swim&&!fp.lift){
      const watch=watchCamera(q,yaw,pitch,D,ht,rise,Math.min(1.611,minBack),valid,canopy,open);
      if(watch)return watch;
    }
    if(fp.bankAim?.animal&&!free&&!indoor&&!port&&!fp._hero?.parcelFocus&&!fp.swim&&!fp.lift&&
        (!high||k<Math.max(minBack,D*.82)||fp.highTilt>.01||watchCache.get(fp.bankAim)?.high)&&
        !(local&&Math.abs(local.depth)<3.52&&Math.abs(local.side)<2.28)){
      const watch=watchCamera(q,yaw,pitch,D,ht,rise,minBack,valid,canopy,open);
      if(watch)return watch;
    }
    if(k<minBack)return tightView();
    // 高个主角的背会遮住互动点。镜头沿右肩缓慢探出，遇到细柱或门框就收回到中轴。
    // 低矮摊位的准星会落到矮个主角本人的肩和耳朵里。沿瞄准线相似三角形给站立者让出肩宽。
    const post=fp.bankAim?.desk&&fp.bankAim.id!=='metro'?fp.bankAim:null;
    // 转过身的一帧立即交回朝向。只在刚才站着看山野摊位的地方，让探出的肩臂跟随退距归位。
    if(post&&!free&&!high){
      fp._postLean=post;
      fp._postAt=fp.last;
      fp._postWide=fp.shoulder||0;
    }
    // 林窑的矮树正好在相机后退的右侧。退过树前先归肩，再逐渐舒展到正常距离。
    const span=recent?.id==='forest'?61:153;
    const easeBack=returning&&age<span?fp._postWide*(1-liftEase(age/span)):0;
    if((!post&&!returning)||free||high)fp._postLean=null;
    const regionalSide=post?Math.min(2.31,.736*(1+k/Math.max(1.5,Math.hypot(post.x-q.u,post.y-q.v))))*
      U.clamp((k-1.92)/.81,0,1)*(1-rise):easeBack;
    const lateral=free?0:Math.max(port?.side||0,regionalSide,U.clamp((ht-2.65)*.32,.13,1.12)*U.clamp((k-2)/3,0,1)*(1-rise));
    const rx=-Math.sin(yaw)+gateLean*((gate?.ny||0)+Math.sin(yaw)),
      ry=Math.cos(yaw)-gateLean*((gate?.nx||0)+Math.cos(yaw));
    // 在树干、岩角进入近景时让肩位渐回中线。碰撞检查仍沿实际镜头走过的路径做。
    const slide=trailFollow?1-trailWeight*.96*liftEase(U.clamp((D-k)/3.56,0,1)):1;
    // 贴门退让的进度来自脚下距离，和开阔地上肩位的回正速度分开。
    const offset=gateLean*U.clamp(.176*ht,.689,1.183);
    let side=Math.max(offset,Math.min(lateral*(dock?.shoulder??1)*slide,(fp.shoulder??lateral)+.07));
    for(let m=step;m<k+step&&side>.03;m+=step){
      const n=Math.min(k,m),u=q.u+du*n,v=q.v+dv*n,t=n/k,z=zAt(n);
      for(let x=.14;x<side*t+.14;x+=.14){
        const dx=Math.min(x,side*t);
        if(valid(u+dx*rx,v+dx*ry,z))continue;
        if(!gateLean)side=Math.max(0,(dx-.16)/t);
        else{
          // 靠门转身，侧向探到门钉时按实际余量退让，避免整步横跳。
          let lo=x-.14,hi=dx;
          for(let i=0;i<5;i++){
            const mid=(lo+hi)*.5;
            if(valid(u+mid*rx,v+mid*ry,z))lo=mid;else hi=mid;
          }
          side=Math.max(0,(lo-.008)/t);
        }
        break;
      }
    }
    // 中心和左右视线清晰时，最后一个像素仍可能抵着窄梁。
    // 按原来的肩后方向每半步退回，再做一次与主角眼位相同的环形碰撞检查。
    const requestedK=k,requestedSide=side;
    while(k>=minBack){
      const u=q.u+du*k+rx*side,v=q.v+dv*k+ry*side,z=zAt(k);
      if(valid(u,v,z)&&!bodyHits(u,v,z-.113,.236))break;
      k-=step*.5;
      side=requestedSide*k/requestedK;
    }
    if(k<minBack)return tightView();
    fp.shoulder=side;
    // 俯瞰稍向前看。低屋顶下保持中心，开阔地把前路多让出一截。
    const frame=free?0:rise*U.clamp((k-5)/11,0,1);
    const liftView=Math.min(.31,Math.tan(fpFov()*.5)*.349)*frame;
    const eye=[q.u+du*k+rx*side,q.v+dv*k+ry*side,zAt(k)];
    if(follow&&pitch<-.736){
      const scale=fp._hero.frame.rig.style.scale;
      const push=follow*liftEase(U.clamp((-pitch-.736)/.591,0,1));
      const reach=Math.min(1.931,(rest.steam?.794:.843)+.142*(scale-1)+Math.max(0,rear)*k*Math.cos(pitch))*push;
      const ax=Math.cos(rest.face),ay=Math.sin(rest.face);
      // 窗梁近在耳朵上方，缓慢下探以越过短檐。最高点仍保留头顶净空。
      const drop=Math.min(.842*push,Math.max(0,eye[2]-head[2]-.207*ht-.872));
      let d=0,down=0;
      for(let t=.098;t<reach+.098;t+=.098){
        const n=Math.min(t,reach),u=eye[0]+ax*n,v=eye[1]+ay*n;
        let short=true;
        for(let h=down;h<=drop+.11;h+=.108){
          const depth=Math.min(drop,h),z=eye[2]-depth;
          if(valid(u,v,z)&&!bodyHits(u,v,z-.113,.236)){
            d=n;down=depth;short=false;break;
          }
          if(h>=drop)break;
        }
        if(short)break;
      }
      eye[0]+=d*ax;eye[1]+=d*ay;eye[2]-=down;
    }
    // 松开自动取景时，输入从第一帧起生效。只把之前的肩侧位移缓慢收回，避免拖一下跳过整棵树。
    let watchTurn=0,watchTilt=0;
    const prev=fp.watchOrigin;
    if(prev&&!fp.bankAim){
      if(prev.id!==destId()||(fp.last||0)-prev.at>430||fp.auto||indoor||fp.swim||fp.lift||fp.air||fp.pose||fp._hero?.parcelFocus||
         local&&Math.abs(local.depth)<3.52&&Math.abs(local.side)<2.28)fp.watchOrigin=null;
      else{
        const time=fp.last||0;
        // 海滩的棚柱会夹在两台安全镜位之间。开始环看时先沿弧线探路，必要时稍向肩部靠拢。
        const point=(s,bend)=>{
          const scale=1-bend*4*s*(1-s);
          return [q.u+(eye[0]+(prev.eye[0]-eye[0])*s-q.u)*scale,
                  q.v+(eye[1]+(prev.eye[1]-eye[1])*s-q.v)*scale,eye[2]+(prev.eye[2]-eye[2])*s];
        };
        const clear=([u,v,z])=>valid(u,v,z)&&!bodyHits(u,v,z-.113,.236)&&Math.hypot(u-q.u,v-q.v,(z-aim)/ZK3)>=minBack-.03;
        if(prev.start==null){
          prev.start=time;
          prev.bend=[0,.16,.29,.41,.52].find(b=>{
            for(let i=1;i<24;i++)if(!clear(point(i/24,b)))return false;
            return true;
          })||0;
        }
        const t=U.clamp((time-prev.start)/236,0,1),carry=1-t*t*(3-2*t);
        const next=point(carry,prev.bend);
        if(t>=1||!clear(next))fp.watchOrigin=null;
        else{
          [eye[0],eye[1],eye[2]]=next;
          if(!free){
            const turn=fp.yaw+prev.turn-yaw;
            watchTurn=Math.atan2(Math.sin(turn),Math.cos(turn))*carry;
            watchTilt=(U.clamp(fp.pitch+prev.tilt,-1.565,1.565)-pitch-liftView)*carry;
          }
        }
      }
    }else if(prev&&fp.bankAim&&!fp.bankAim.animal)fp.watchOrigin=null;
    if(mill){
      const shot=millShoulder(aimMill({eye,yaw,pitch:pitch+liftView,fov:fpFov(),third:k}),ht,valid);
      if(shot)return shot;
    }
    if(!free&&!high&&fp.hearth?.kind==='cook'&&fp.hearth.tools){
      const shot=kitchenShoulder(fp.hearth,eye,yaw,pitch+liftView,k,valid);
      if(shot)return cookView(shot);
    }
    if(!fp.hearth&&fp._cookView&&fp._cookView.third){
      const base={eye,yaw,pitch:pitch+liftView,fov:fpFov(),third:k};
      if(!free&&!high&&!fp.bankAim&&!fp._hero?.focus&&!destId())return cookView(base,valid);
      fp._cookView=null;
    }
    if(!free&&destId()==='metro'){
      const p=PP.METRO3D?.parcelView?.(fp,eye,rise,valid,bodyHits,yaw,pitch+liftView);
      if(p)return {eye:p.eye,parcelAim:p.aim,yaw,pitch:pitch+liftView,fov:fpFov(),
        third:Math.hypot(p.eye[0]-q.u,p.eye[1]-q.v,(p.eye[2]-aim)/ZK3)};
    }
    // 坐下时耳朵、发梢和小角都会先升高再落下。碰墙抬臂后用主角当前
    // 的头顶求上边界，只稍微向上看，不抬穿横梁或改变手动环看的朝向。
    let headroom=0;
    if(attended&&origin){
      const top=origin[2]+fp._hero.frame.top;
      // 贴近低梁转身时，俯角解可能在柱侧跌半格又回弹。若原高度仍有
      // 净空，先平移再缓降。逐步试探，实际的梁底始终是硬上限。
      if(fp.hearth?.seat&&previousZ!=null&&pitch<-.91&&top>eye[2]-2.14){
        const hold=Math.min(previousZ-U.clamp(dt*8,.083,.217),eye[2]+.564);
        while(eye[2]<hold){
          const z=Math.min(hold,eye[2]+.061);
          if(!valid(eye[0],eye[1],z)||bodyHits(eye[0],eye[1],z-.113,.236))break;
          eye[2]=z;
        }
      }
      const ax=Math.cos(yaw),ay=Math.sin(yaw);
      let ahead=(origin[0]-eye[0])*ax+(origin[1]-eye[1])*ay;
      // 蒸汽间高凳旁抬腿时要给耳朵和龙角留出净空。沿原有方位向门口
      // 退一点，经过每一段门框都要同时容下镜头和近裁切面。
      if(fp.hearth?.steam&&ahead<1.035){
        const padding=liftEase(U.clamp((1.964+top-eye[2])/1.341,0,1))*(1.035-ahead);
        const rising=fp.hearth.state==='rise';
        let back=0;
        for(let i=.059;i<padding+.059;i+=.059){
          const d=Math.min(i,padding);
          const open=r=>{
            const u=eye[0]-r*ax,v=eye[1]-r*ay;
            return valid(u,v,eye[2])&&!bodyHits(u,v,eye[2]-.113,.236);
          };
          if(!open(d)){
            // 宽脸的角色起身时要用足梁下净空，贴近梁边时多探几次。
            if(rising)for(let j=0,hi=d;j<4;j++){
              const mid=(hi+back)*.5;
              if(open(mid))back=mid;else hi=mid;
            }
            break;
          }
          back=d;
        }
        eye[0]-=ax*back;eye[1]-=ay*back;ahead+=back;
      }
      const visible=Math.atan2((top-eye[2]+.116)/ZK3,Math.max(.344,ahead+.22));
      const need=visible-pitch-fpFov()*(fp.hearth?.window ? .358 : .396);
      const rising=fp.hearth?.state==='rise'&&fp.hearth.kind==='read'&&pitch<-.71;
      const lean=rising?Math.sin(Math.PI*U.clamp((1-fp._hero.frame.rig.seat)*2.34,0,1)):0;
      headroom=U.clamp(need+.244*lean,0,.658);
      // 长凳前有时铺了活动地毯。避开矮梁后让正中视线仍落在玩家朝向的
      // 坐面上，地毯本身仍然可选，不能在拾取时强行换成家具。
      if(seatPoint&&fp.pitch<-.12){
        const u=seatPoint.at.u-fp.q.u,v=seatPoint.at.v-fp.q.v;
        const toward=u*ax+v*ay,off=Math.abs(u*ay-v*ax);
        if(toward>.1&&off<.461){
          const look=Math.atan2(Z[fp.q.lv]+seatPoint.at.dz-eye[2],(ahead+toward)*ZK3);
          const align=liftEase(U.clamp((.461-off)/.293,0,1));
          headroom+=seatPoint.weight*align*U.clamp(look-pitch-headroom,0,.292);
        }
      }
    }
    // 花盆背后会退到近乎垂直的俯视。如果连注视角也锁死，玩家无法将准星移回盆口。
    // 只把被迫压低的一部分视线还给手动俯仰。保留原有避障臂，经过墙角仍走下方的限速。
    if(walking&&!high&&!fp.orbit&&q.lv===1&&pitch<-.839&&F.RM.green&&F.inRoom(F.RM.green,q.u,q.v,-.19)){
      let d=4.35;
      for(const [x,y] of F.GPOTS)d=Math.min(d,Math.hypot(q.u-x,q.v-y));
      const near=1-liftEase(U.clamp((d-2.34)/1.81,0,1)),steep=liftEase(U.clamp((-.839-pitch)/.544,0,1));
      headroom+=U.clamp((look-pitch-headroom)*.592,0,.641)*near*steep*(1-flowerReturn);
    }
    if(attended&&fp.wallView){
      if(previousHead!=null){
        const speed=U.clamp((fp.hearth?.window||fp.hearth?.steam||fp.hearth?.state==='rise' ? .044 : .024)+dt*3.84,.044,.107);
        headroom=previousHead+U.clamp(pitch+headroom-previousHead,-speed,speed)-pitch;
      }
      fp.wallView.framing=pitch+headroom;fp.wallView.eyeZ=eye[2];
    }
    // 螺梯是逐级有高度的踏板。角色足底仍在真实踏板上，只为肩后相机吸收跨步的竖向突变。
    // 先取正常避障高度，再检查缓动后的镜位和到人物的视线，低梁或扶手前留足净空。
    const stair=walking&&D>=3.98&&F.RAMPS.find(r=>r.spiral&&q.z>=Z[r.a]-1&&q.z<=Z[r.b]+1&&
      Math.abs(Math.hypot(q.u-r.cu,q.v-r.cv)-r.mid)<(r.r1-r.r0)*.5+.56);
    if(stair){
      const old=fp.stairCam,now=fp.last||0,h=eye[2];
      if(old&&now>old.time&&now-old.time<182&&Math.hypot(q.u-old.u,q.v-old.v)<.62&&
         Math.abs(q.z-old.z)<1.34&&Math.cos(yaw-old.yaw)>.99&&Math.abs(look-old.look)<.089){
        // 同时参考机位和落脚高度。连续登阶时，梁底避让的上抬不累积成下一步的回弹。
        const drift=U.clamp(((old.h-h)+(old.shift+old.z-q.z))*.5*Math.exp(-dt*12),-.84,.84);
        if(Math.abs(drift)>.021){
          const ok=z=>{
            if(!valid(eye[0],eye[1],z)||bodyHits(eye[0],eye[1],z-.113,.236))return false;
            for(let s=step;s<k;s+=step){
              const w=s/k;
              if(!valid(q.u+(eye[0]-q.u)*w,q.v+(eye[1]-q.v)*w,zAt(s)+(z-h)*w))return false;
            }
            return true;
          };
          for(const f of [1,.75,.5,.25])if(ok(h+drift*f)){eye[2]=h+drift*f;break;}
        }
      }
      fp.stairCam={time:now,h:eye[2],shift:eye[2]-h,u:q.u,v:q.v,z:q.z,yaw,look};
    }else fp.stairCam=null;
    // 果树间的硬枝会把侧肩推回身体中轴。回收了多少横移，就在工作距离上补回对应的视角。
    // 只改变实际观察方向，屏幕拾取仍然由准星前第一块真实表面决定。
    if(rowKind==='hive'||rowKind==='coffeeTree'){
      // 后方树干缩短了机臂，镜头会连带降低。按实际回收的高度补俯仰。
      const a=lift*(1-k/D)/ZK3;
      pitch+=plotLane*Math.atan2(a*Math.cos(pitch),k+2.573/Math.cos(pitch)+a*Math.sin(pitch));
    }
    if(rowKind==='fruit'){
      const offset=U.clamp((ht-2.65)*.32,.13,1.12)*U.clamp((D-2)/3,0,1);
      yaw+=plotLane*Math.atan2(offset-side,3.858+k*Math.cos(pitch));
    }
    if(gateLean){
      // 第三人称从门边向前走时，留出前路，也把上身留在视口内。
      // 以脚下位置和真实视口投影计算，不改变动物面向、玩家输入和第一人称眼位。
      const x=fp.q.u-eye[0],y=fp.q.v-eye[1],slope=Math.tan(fpFov()*.5);
      const turn=Math.atan2(y*Math.cos(yaw)-x*Math.sin(yaw),x*Math.cos(yaw)+y*Math.sin(yaw));
      const edge=Math.atan(.442*slope*L.vw/L.vh);
      yaw+=gateLean*U.clamp(turn-U.clamp(turn,-edge,edge),-.81,.81);
      const forward=Math.max(.1,x*Math.cos(yaw)+y*Math.sin(yaw));
      const gaze=Math.atan2((fp.q.z+.57*(head[2]-fp.q.z)-eye[2])/ZK3,forward);
      const limit=gaze+Math.atan(.677*slope);
      pitch+=gateLean*Math.min(0,limit-pitch);
    }
    const view={eye,yaw:yaw+watchTurn,
      pitch:pitch+liftView+watchTilt+headroom,fov:fpFov(),third:k,
      canopy:canopy?[q.u,q.v,Math.max(q.z+ht*.57,aim),U.clamp(1.22+.128*k,.99,3.38)*(plotLane||1)]:null};
    if(fp._floatView)castView(view,q,aim,valid);
    return view;
  }
  const surfTop = (u, v, z) => { const g = surf(u, v, z); return isFinite(g.z) ? g.z : -1e9; };
  const vAny = (V, u, v, z) => { const i = Math.floor((u - V.u0) / VX), j = Math.floor((v - V.v0) / VX), k = Math.floor((z - V.z0) / VZ); return i >= 0 && j >= 0 && k >= 0 && i < V.nx && j < V.ny && k < V.nz && V.g[(k * V.ny + j) * V.nx + i] > 0; };
  const wallAt = (u, v, z, soft=false) => { const V = voxels(); if (V) { const obstacle=soft?vAt:vAny; return obstacle(V, u, v, z) || obstacle(V, u, v, z + 0.4) || obstacle(V, u, v, z - 0.4); } /* 仅俯瞰和环绕淡出柔软的枝叶，实心物始终参与遮挡 */ const by = solids(); for (let L = 0; L < by.length; L++) { const zb = Z[L]; if (z < zb || z > zb + 15) continue; for (const s of by[L]) if (s.wall && hitO(s.o, u, v, 0.25)) return true; } return false; };
  function ceilAt(u, v, lv) { const r = F.roomAt(u, v, lv); let c = r ? Z[lv] + F.roomH(r) : 1e9; for (let L = lv + 1; L < Z.length; L++) if (area().inF(L, u, v)) { c = Math.min(c, Z[L]); break; } return c; }
  function fpOpts(extra) { const k = fpK(), pix = fpQ() === 'pixel'; return Object.assign({}, viewOpts(), { msaa: !pix, w: Math.ceil(L.vw / k), h: Math.ceil(L.vh / k), trackView:extra?.pickAt?null:PP.TRACKS?.collect(fp.tracks,performance.now()), posterize: pix ? 26 : 0, cel: pix, tide:fp.tideWorld, fp: fpCam(), cut: null, clip: null, mirror: false, pets: [], rips: rips.filter((r) => performance.now() / 1000 - r[2] < 4).slice(-4) }, extra || {}); }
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
      PP.WILDLANDS?.bareTree?.(id,i)?'树下暂时没有干枝':at[2]==='cactus'?'仙人掌旁捡干枝':'树下捡柴';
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
      // 手艺台与城堡柴堆各有动作。野外只拾眼前刚落下的枝条，奖励结算沿用上面的时间。
      if(fp&&!fp.swim&&!fp.glide&&!fp.hearth&&!fp.wood&&!fp.cup&&
        !S().reduceMotion&&!window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches){
        const at=PP.DEST.woodSpot?.(h.id,h.i);
        if(at)fp.twig={...at,t0:performance.now(),dur:934,hit:.333,pet:fp.p};
      }
      PP.ui.toast('捡到干枝，柴火储备 '+Math.round(f.fuel)+'%');
    }
    PP.save.soon();
  }
  let fixtureGpu, fixtureKey;
  // 季节地形与可收取的物产分开。播种或摘一颗果子不会重建整座岛的树、碰撞和导航。
  let produceKey='', produceGPU=null;
  function freeProduce(){
    if(produceGPU)for(const slot of produceGPU)if(slot.gpu)g3.release(slot.gpu);
    produceGPU=null;produceKey='';
  }
  function produceScene(id) {
    const C=PP.COUNTRY, model=PP.COUNTRY3D;
    if(!id || !PP.DEST.B[id].country || !model?.products){
      // 城堡与田园只连一扇门。留住另一侧那一份果实，穿门时交给真实场景。
      if(!id&&portalOther?.id&&produceKey.startsWith(portalOther.id+'|'))return null;
      freeProduce();return null;
    }
    // 逐个工位缓存。掰下眼前的玉米穗时，其余五畦不用跟着重建和上传。
    const snow=snowy(id),se=season(),key=[id,se,snow].join('|');
    if(produceKey!==key){
      freeProduce();produceKey=key;
      produceGPU=model.sites(id).map(site=>({site,key:null,gpu:null}));
    }
    const job=fp?.work,taken=model.taking(id,job,fp?._hero);
    const batches=[];
    for(const slot of produceGPU){
      const {site}=slot,work=taken&&job.pk===site.pk?job:null;
      const stamp=C.stateKey(site)+(work?'|'+work.verb+'|'+taken+'|'+work.t0:'');
      if(slot.key!==stamp){
        const m=new g3.Mesh();
        model.products(m,id,(u,v)=>PP.DEST.surfZ(id,u,v),{site,state:C.state,field:PP.CIV?.field,
          work,taken:work?taken:0,season:se,snow,snowy:snow});
        if(m.p.length)slot.gpu=g3.upload(m,slot.gpu);
        else{if(slot.gpu)g3.release(slot.gpu);slot.gpu=null;}
        slot.key=stamp;
      }
      if(slot.gpu)batches.push(slot.gpu);
    }
    return batches;
  }
  function castleScenes(base, dynamic, light=lastLO) {
    const scenes=[base,dynamic], plants=produceScene(destId());
    if(plants)scenes.push(...plants);
    if(fp&&!fp.voyage&&!cut&&!PP.CITY_ONLY&&PP.MOORING){
      const site=PP.AIRWAYS.get(destId());
      scenes.push(PP.MOORING.get(site),PP.MOORING.get(site,true));
      fp.tideWorld=PP.TIDE_TRACK?.shore(scenes,site,fp,light||{});
    }
    if (destId() || PP.CITY_ONLY) return scenes;
    const passage=vale?.homeLink();
    if(passage)scenes.push(passage);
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
    if (fp && (Math.hypot(fp.q.u-f.u,fp.q.v-f.v)>REACH || Math.abs(fp.q.z+eyeAbove()-f.z)>7)) {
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
    const setback=(fp.q.v-st.v)*Math.cos(st.angle)-(fp.q.u-st.u)*Math.sin(st.angle);
    return setback>=1.78&&Math.hypot(fp.q.u-u,fp.q.v-v)<=d;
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
    for(const [d,x] of PP.COFFEE3D.approaches){
      const [u,v]=PP.COFFEE3D.standing(st,d,x);
      if(!navFree(st.lv,u,v)||blocked(u,v,st.z+.06,BODYH))continue;
      const pts=fpPlan(fp.q,u,v,st.lv);
      if(!pts||!pts.length&&Math.hypot(fp.q.u-u,fp.q.v-v)>.23)continue;
      if(!pts.length)return coffeeArrive(cafe);
      fp.auto={pts,i:0,cafe,hint:cafe.id===PK.coffee?'去茶水间':'去咖啡柜'};return;
    }
    PP.ui.toast('柜前没有站稳的地方，试着挪开家具或清出通道',2.4);
  }
  function coffeeFace(st,menu=false){
    // 锅炉偏左，柜面正中是壶与机架之间的空隙。预览时为展开的书页留白。
    const [u,v]=PP.COFFEE3D.point(st,menu?0:-.54),q=fp.q,d=Math.hypot(u-q.u,v-q.v);
    fp.yaw=Math.atan2(v-q.v,u-q.u);fp.pitch=Math.atan2(-2.35,2.45*d);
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
      coffeeFace(st,true);fpBar();
    }
  }
  function manualCoffee(){
    if(!fp?.cafeManual||fp.work?.cafeJob||fp.fish||fp.wood||fp.hearth||fp.air||fp.swim||destId())return;
    const st=PP.COFFEE3D.station(coffeeProp(fp.cafeManual));
    if(!cafeClose(st,.55)||!PP.COFFEE.record().brew?.manual)return;
    const [u,v]=PP.COFFEE3D.point(st,-.54),yaw=Math.atan2(v-fp.q.v,u-fp.q.u);
    if(Math.cos(fp.yaw-yaw)<.91||fp.pitch< -1.19||fp.pitch>.39)return;
    const next=PP.COFFEE.pending();
    return next&&{st,label:next.label+' · K 查看配方'};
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
    PP.ui.clearSceneHints?.();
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
      if(guided())PP.ui.toast('E '+next.label+' · K 查看配方',1.8);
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
    slipTitle(el);
    el.addEventListener('click',ev=>{
      const b=ev.target.closest('button[data-soil]');
      if(!b||b.disabled)return;
      PP.hud.close();countryUse(h,x,y,null,b.dataset.soil);
    });
    PP.hud.pop(el,{x:x??L.vx0+L.vw/2,y:y??L.vy0+L.vh/2}); popCheck();
  }
  // 野外作业。到达时与手实际碰到物件时各查一次位置；宁可中断也不隔墙扣料。
  const fieldTurn=site=>['pipe','screen','sun','moon','star','flag','windmill'].includes(site.kind);
  function fieldHot(pk) {
    const id=destId(),site=PP.FIELDWORK?.byPk(id,pk);
    if(!site)return null;
    const st=PP.FIELDWORK.state(id),verb=PP.FIELDWORK.action(site,st);
    return {id,site,k:'field',pk,cur:'use',isle:true,label:site.nm+' · '+verb};
  }
  const fieldMachine=s=>!!(s?.field&&(s.crank||s.kind==='stove'));
  function fieldUse(h,direction=1){
    if(!h||h.id!==destId())return;
    if(!fp){fpStart();if(fp)countryGo(h.site);return;}
    if(fp.fish||fp.wood||fp.glide||fp.work&&performance.now()<fp.work.t0+fp.work.dur)return;
    const error=fpRange(h);
    if(error)return PP.ui.toast(error,1.75);
    const F=PP.FIELDWORK,s=h.site,state=F.state(h.id),step=direction===-1&&fieldTurn(s)?-1:1;
    const drinking=s.kind==='stove'&&!!state.done&&state.pours>0;
    const conditions=state.done||state.wake?F.ecology(h.id):undefined;
    const preview=F.resolve(s,state,Date.now(),step,conditions);
    // 尚缺材料时不隔空转动机关，保留一个明确的去处。空壶可在原地检查余量。
    if(preview.blocked||state.round&&!preview.changed&&s.kind!=='stove')return PP.ui.toast(preview.text,2.3);
    if(s.field){
      if(fp.keys.has('crouch'))return PP.ui.toast('站直后再握柄',1.2);
      fp.crouchT=false;
      // 从侧边按 E 先沿可走路线靠近。到达后只执行原来这一笔，转身、行走或账本变化均可取消。
      const yaw=Math.atan2(s.v-s.y,s.u-s.x);
      if(fp.crouch||Math.hypot(fp.q.u-s.x,fp.q.v-s.y)>.0016||Math.cos(fp.yaw-yaw)<.99997){
        countryGo(s);
        if(fp.mapGoal?.site===s)fp.mapGoal.fieldAct={site:s,id:h.id,step,rev:state.rev,code:state.code,record:E()};
        return;
      }
    }
    const ms=drinking?2138:({chime:445,screen:902,star:898,sun:911,moon:898,pipe:869,pool:1508,tide:1213,stove:1577,
      windmill:1008,mill:1722,bed:1334,bloom:965,branch:1272,fan:1389,reed:1231,log:1214})[s.kind]||1092;
    fp.auto=fp.mapGoal=fp.pose=null;
    fp.aim=null;fp.aimT=-Infinity;
    // 到达后直接按下动作键时，不能继续挡着视野提示「前往」「方向键可停下」。
    PP.ui.clearSceneHints?.();
    const hit=drinking?.731:s.kind==='chime'?.402:fieldTurn(s)?.472:.579;
    fp.work={k:'field',site:s,id:h.id,pk:s.pk,step,drinking,tool:'use',verb:'field',rev:state.rev,code:state.code,
      a:state.a.slice(),load:state.done?0:state.load,conditions,after:preview.s,
      still:S().reduceMotion||window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches,
      dur:ms,hit,t0:performance.now(),label:F.action(s,state,step),
      origin:[fp.q.u,fp.q.v,fp.q.z],view:fp.yaw,record:E()};
    // 重新伸手时只收掉这一次野外操作留下的取消提示，不打断提醒或系统消息。
    if(typeof fp.fieldCancelNotice==='function')fp.fieldCancelNotice();
    fp.fieldCancelNotice=null;fp.fieldHint=null;
  }
  function fieldStep(){
    const w=fp.work,F=PP.FIELDWORK,u=(performance.now()-w.t0)/w.dur;
    const left=w.site.field&&(fp.crouch||fp.air||fp.swim||Math.hypot(fp.q.u-w.site.x,fp.q.v-w.site.y)>.004||
      Math.abs(Math.sin(.5*(fp.yaw-w.view)))>.014);
    const failed=left||w.id!==destId()||w.record!==E()||fpRange(w)||
      Math.hypot(fp.q.u-w.origin[0],fp.q.v-w.origin[1])>.662||
      Math.abs(Math.sin(.5*(fp.yaw-w.view)))>.486||bigMap||!!fpMenu||uiOpen();
    if(failed){
      fp.work=null;
      if(!w.touched&&!uiOpen()&&!bigMap)fp.fieldCancelNotice=PP.ui.toast('收回了手，靠近'+w.site.nm+'再试',1.52,true);
      return;
    }
    if(!w.touched&&u>=w.hit){
      w.touched=true;
      const before=F.state(w.id);
      const result=before.code===w.code?F.use(w.site,w.rev,fp.p,w.step,w.conditions):null;
      if(!result){fp.work=null;PP.ui.toast('这里的情况变了，看清再动手',1.6);return;}
      w.changed=result.changed;
      // 重复收获、背包已满与转错方位都给出具体原因。不会直接把人拉到下一处。
      const after=F.state(w.id),next=F.sites(w.id)[F.guide(w.id,after)];
      const lead=next&&next!==w.site;
      const first=guided()&&w.id==='forest'&&PP.firstWalk.read();
      if(first?.nursery&&after.done){
        delete first.nursery;first.seeded=true;PP.save.soon();
      }
      const delivery=result.finished&&!first?.nursery&&F.exchange(w.id);
      const text=result.text+(lead&&!first?.nursery?'　→ '+next.nm+' 〔Tab〕':
        delivery?.ready?' · '+delivery.goods+'可带到'+(delivery.toLabel||PP.DEST.N(delivery.to)):'');
      fp.fieldHint={text,site:next,id:w.id,at:performance.now()};
      // 育苗引导已经显示拿了哪一颗种子和往哪里走，不再加一层相同的横幅。
      if(!first?.nursery||!result.changed)PP.ui.toast(text,lead||result.first?3.859:2.362);
      if(result.first)fp.p.think?.('heart',1);
      fp.aim=fp.waitPick=null;fp.aimT=-Infinity;g3.cancelHover?.();
    }
    if(u>=1)fp.work=null;
  }
  // 从上个工作点绕过建筑，最后一个折角可能正背对下一个目标。
  // 先让镜头看见器具再俯身，避免在转身途中给玩家看一整屏脚下的泥土。
  function fieldLookWeight(delta){
    const radians=Math.abs(Math.atan2(Math.sin(delta),Math.cos(delta)));
    return liftEase(U.clamp((1.187-radians)/.874,0,1));
  }
  function fieldView(site){
    // 两口麦袋之间留空隙。拨杆前瞄准铜轴，投茶时看向壶身，镜头不决定握点。
    const q=fp.q,d=Math.hypot(site.x-site.u,site.y-site.v)||1;
    const gap=site.kind==='grain'?-.327/d:0;
    const c=site.crank&&PP.FIELD_ART.control(site,null,0);
    const out=c?(c.hinge+.089)/d:site.kind==='bucket'?PP.FIELD_ART.bucketSeat.y/d:0;
    const x=site.u-q.u+gap*(site.y-site.v)+out*(site.x-site.u);
    const y=site.v-q.v+gap*(site.u-site.x)+out*(site.y-site.v);
    // 苇叶被风吹开时，叶片之间是能看到水面的空隙。把准星落在可拾取的泥床上。
    const h=site.kind==='reed'?.209:site.kind==='bloom'?.131:site.kind==='bucket'?PP.FIELD_ART.bucketSeat.h-.472:
      site.kind==='fan'||site.kind==='branch'?.372:c?c.h-.491:PP.FIELD_ART.height(site);
    const z=PP.DEST.surfZ(site.id,site.u,site.v)+h;
    return {x:q.u+x,y:q.v+y,z,yaw:Math.atan2(site.v-site.y,site.u-site.x),
      pitch:Math.atan2(z-q.z-eyeAbove(),Math.max(.31,Math.hypot(x,y)*ZK3))};
  }
  function fieldFace(site,action){
    const q=fp.q,{x,y,z,yaw,pitch}=fieldView(site);
    fp.yaw=yaw;fp.pitch=pitch;
    fp.bankAim={id:site.id,field:site.pk,machine:site,u:q.u,v:q.v,x,y,z,yaw,pitch,at:fp.last??performance.now()};
    fp._cam=fp._camT=fp.aim=fp.waitPick=null;fp.aimT=-Infinity;g3.cancelHover?.();
    if(action&&action.id===destId()&&action.site===site&&action.record===E()&&!uiOpen()&&!bigMap&&!fp.crouch){
      const s=PP.FIELDWORK.state(action.id);
      if(s.rev===action.rev&&s.code===action.code)return fieldUse(fieldHot(site.pk),action.step);
    }
    if(fieldTurn(site))PP.ui.toast('按 E 转动　·　按住 Shift 再按 E 可反向',2.035);
  }
  function fieldRoute(site){
    if(!PP.FIELDWORK.via(site)||site.id!==destId())return null;
    if(fp.swim)return null;
    if(Math.hypot(fp.q.u-site.x,fp.q.v-site.y)<.0016)return [];
    const path=fpPlan(fp.q,site.x,site.y,1);
    return path?.length?path:null;
  }
  function serviceRoute(target){
    const {u,v}=target;
    if(Math.hypot(fp.q.u-u,fp.q.v-v)<.001)return [];
    const route=fpPlan(fp.q,u,v,1);
    const end=route?.at(-1);
    return end&&Math.hypot(end.u-u,end.v-v)<.001?route:null;
  }
  function countryUse(h,x,y,seed,choice,arrived=false) {
    if(!h || h.id!==destId())return;
    if(!fp){fpStart(); if(fp)countryGo(h.site);return;}
    if(fp.work && performance.now()<fp.work.t0+fp.work.dur)return;
    const error=fpRange(h);
    if(error){PP.ui.toast(error,1.5);return;}
    if(h.viaSieve){
      fp.keys.clear();
      return countryGo(h.site);
    }
    // 抵达时告诉玩家用哪个键。动手后只收本工位的提示，不挡住手和器具，也不清计时提醒。
    fp.countryArrival=null;
    const job=PP.COUNTRY.action(h.site,choice);
    const service=PP.COUNTRY3D.handStand?.(h.site,job.verb,fp.p);
    if(service){
      if(arrived){
        if(Math.hypot(fp.q.u-service.u,fp.q.v-service.v)>.002||Math.cos(service.yaw-fp.yaw)<.99999||
           service.brush&&!PP.DEST.groomPost())return;
      }else{
        if(fp.air||fp.swim||fp.auto?.fieldAct?.service||fp.keys.has('crouch'))return;
        const action={opening:h.site,id:h.id,record:E(),who:fp.p,verb:job.verb,choice,service};
        // 梳毛台朝南是羊的转身区。先从外侧等羊站稳，再沿羊身走到手边。
        let target=service;
        if(service.brush){
          PP.DEST.tend(h.id,job.verb);
          action.waiting=true;
          const [x,y]=PP.COUNTRY3D.woolPost;
          const onSide=fp.q.u-x>1.08&&Math.abs(y-fp.q.v)<1.3&&PP.DEST.groomPost();
          target=onSide||fp.q.u>x+1.817&&fp.q.v<y-2.23?fp.q:{u:x+1.934,v:y-2.773};
        }
        const pts=serviceRoute(target);
        if(!pts)return PP.ui.toast('这边够不到，换到器具旁边试试',1.5);
        fp.crouchT=false;fp.bankAim=fp.pose=fp.mapGoal=null;
        fp.auto={pts,i:0,site:h.site,fieldAct:action};
        return;
      }
    }
    const nest=job.verb==='lineNest'||job.verb==='nest',heap=h.site.kind==='compost'&&job.verb!=='wait';
    if(nest||heap){
      const dx=fp.q.u-h.site.u,dy=fp.q.v-h.site.v;
      const lined=nest?Math.abs(dx)<1.045&&dy>1.947&&dy<2.817:Math.abs(dx)<.195&&Math.abs(dy-2.42)<.163;
      const angle=Math.atan2(-dy,-dx);
      if(!lined||Math.cos(fp.yaw-angle)<(nest?.955:.984)||fp.crouch){
        // 从侧后方也能选中工位。先走到开口，不能隔着窝的背板丢草或把铲柄拉长。
        if(arrived||fp.air||fp.swim)return;
        if(fp.auto?.fieldAct?.opening===h.site||fp.mapGoal?.fieldAct?.opening===h.site)return;
        fp.crouchT=false;countryGo(h.site);
        if(fp.mapGoal?.site===h.site)fp.mapGoal.fieldAct={opening:h.site,id:h.id,record:E(),who:fp.p,verb:job.verb,choice};
        return;
      }
    }
    const stand=PP.COUNTRY3D.leverStand?.(h.site);
    if(stand&&job.verb===h.site.kind){
      if(fp.auto?.fieldAct?.lever===h.site)return;
      const onMark=Math.hypot(fp.q.u-stand.u,fp.q.v-stand.v)<=.002;
      const turn=Math.cos(fp.yaw-stand.yaw);
      // 已经站在横柄前，略微转头看刻度时不用再按一次。只为当前选中的器具
      // 排一次短转身，沿用原来的缓动和取消入口，不重新寻路，不提前开工。
      if(onMark&&turn>=.99027&&fp.bankAim?.lever!==h.site&&!fp.auto&&!fp.mapGoal&&
         !fp.work&&!fp.orbit&&!fp.air&&!fp.swim&&!fp.crouch&&!fp.pose){
        const {yaw,pitch}=fp;
        if(Math.abs(pitch-countryView(h.site).pitch)<.147){
          fp.auto={pts:[],i:0,site:h.site,fieldAct:{lever:h.site,id:h.id,record:E(),who:fp.p,
            yaw,pitch,at:performance.now(),u:fp.q.u,v:fp.q.v}};
          return;
        }
      }
      // 从侧边点到机器时只带到握柄前。落脚、转正后由下一次按键开工。
      if(!onMark||turn<.999){
        if(fp.auto?.site!==h.site&&fp.mapGoal?.site!==h.site)countryGo(h.site);
        return;
      }
      fp.crouchT=false;
    }
    if(job.verb==='grind'){
      if(fp.air||fp.swim)return;
      const dx=fp.q.u-(h.site.u+PP.COUNTRY3D.millSeat),dy=fp.q.v-h.site.v;
      if(Math.hypot(dx,dy)>.002||Math.abs(Math.atan2(Math.sin(fp.yaw-Math.PI),Math.cos(fp.yaw-Math.PI)))>.047){
        return countryGo(h.site);
      }
      fp.crouchT=false;
    }
    if(job.verb==='soil')return soilPicker(h,x,y);
    if(job.verb==='wait'){PP.ui.toast(job.text,2);return;}
    if(seed && job.verb!=='sow')return;
    if(job.verb==='sow'&&!seed)return seedPicker(h.site.i,x??L.vx0+L.vw/2,y??L.vy0+L.vh/2);
    fp.auto=null;fp.mapGoal=null;fp.pose=null;fp.aim=null;
    if(job.verb==='chull')PP.audio?.coffee?.(job.verb,job.ms);
    fp.work={k:'country',site:h.site,seed,verb:job.verb,label:job.text.split(' · ')[0],t0:performance.now(),dur:job.ms,
      tool:job.tool,id:h.id,pk:h.pk,origin:[fp.q.u,fp.q.v],record:E()};
    if(job.tool==='harvest'||job.verb==='feed'){
      fp.work.look={yaw:fp.yaw,pitch:fp.pitch};
      fp.work.canPutBack=['nest','fruit','pick','wheat','bundle','feed','fleece'].includes(job.verb);
      if(['pick','fruit','nest','wheat','bundle','feed'].includes(job.verb)){
        fp.work.gather=PP.COUNTRY3D.harvestPoint(h.site,PP.COUNTRY.state(h.site),fp.q,season());
      }
    }
    if(service){
      fp.work.service=service;
      fp.work.look={yaw:fp.yaw,pitch:fp.pitch};
      fp.work.canPutBack=true;
    }
    if(job.verb==='worm')fp.work.showWorm=job.showWorm;
    if(job.verb==='sow'){
      const crop=PP.econ.ITEMS[seed.id||seed]?.crop;
      fp.work.seedBed=PP.COUNTRY3D.seedBed(h.site,crop,Math.sign(fp.q.v-h.site.v)||1);
    }
    if(heap||job.verb==='lineNest'||fp.work.seedBed||job.verb==='layStraw'||job.verb==='layHusk'||
       job.verb==='water'&&h.site.kind==='plot'){
      fp.work.canPutBack=true;fp.work.placeYaw=fp.yaw;
      fp.work.look={yaw:fp.yaw,pitch:fp.pitch};
    }
    const rec=fp.countryReturn;
    if(rec&&fp.work.canPutBack&&rec.pk===h.pk&&rec.id===h.id&&rec.who===fp.p&&!rec.manual&&
       rec.yaw===fp.yaw&&rec.pitch===fp.pitch&&!fp.orbit&&!fp.bankAim&&!fp.air&&!fp.swim){
      // 视线还在返回途中又点同一处。下一次从刚才屏幕上的角度接续，
      // 保留第一次抬手之前的方向，避免反复操作后准星逐渐移到脚下。
      fp.work.resume={third:rec.third,dp:rec.dp*rec.k,dy:rec.dy*rec.k,open:rec.open*rec.k,pull:rec.pull*rec.k};
      fp.pitch=rec.endPitch;fp.yaw=rec.endYaw;
      fp.work.look={yaw:fp.yaw,pitch:fp.pitch};
      if(fp.work.placeYaw!=null)fp.work.placeYaw=fp.yaw;
      fp.countryReturn=null;
    }
    if(job.verb==='pick'&&h.site.kind==='plot'&&fp.camD<.05&&!fp.orbit){
      const focus=countryView(h.site),bare=countryView(h.site,true);
      if(focus.highCrop&&Math.cos(focus.yaw-fp.yaw)>.973&&Math.abs(focus.pitch-fp.pitch)<.178){
        fp.work.pickBed={...bare,startYaw:fp.yaw,startPitch:fp.pitch};
      }
    }
    if(job.verb==='grind'){
      fp.millRelease=null;
      fp.work.turn=PP.COUNTRY3D.millTurn();
    }
  }
  function pauseMill(){
    fp.millRelease=PP.COUNTRY3D.millPause(fp.work,performance.now());
    fp.work=null;
    PP.ui.toast('松开了磨柄，小麦还在袋里',1.4);
  }
  function countryStep(){
    const w=fp.work;
    const mill=w.verb==='grind';
    // 先松手，再迈出第一步。避免挪动那一帧仍把两腕拉向固定把手。
    const stand=(w.verb==='pump'||w.verb==='press')&&PP.COUNTRY3D.leverStand(w.site);
    if(w.gather&&(fp.air||fp.swim||fp.auto||fp.keys.has('f')||fp.keys.has('b')||fp.keys.has('l')||fp.keys.has('r')||
       Math.hypot(fp.q.u-w.origin[0],fp.q.v-w.origin[1])>.073))return putBackHarvest();
    if(w.service&&(fp.air||fp.swim||fp.auto||fp.crouch||fp.keys.has('f')||fp.keys.has('b')||
       fp.keys.has('l')||fp.keys.has('r')||Math.hypot(fp.q.u-w.service.u,fp.q.v-w.service.v)>.003||
       Math.cos(fp.yaw-w.service.yaw)<.994||w.service.brush&&!PP.DEST.groomPost((performance.now()-w.t0)/w.dur))){
      return putBackHarvest();
    }
    const placing=w.placeYaw!=null;
    if(placing&&(Math.cos(fp.yaw-w.placeYaw)<.963||Math.hypot(fp.q.u-w.origin[0],fp.q.v-w.origin[1])>.083||
        fp.air||fp.swim||fp.auto||fp.keys.has('f')||fp.keys.has('b')||fp.keys.has('l')||fp.keys.has('r')))return putBackHarvest();
    const moving=(mill||stand)&&(fp.air||fp.swim||fp.auto||fp.keys.has('f')||fp.keys.has('b')||fp.keys.has('l')||fp.keys.has('r'));
    const left=stand&&(Math.cos(fp.yaw-stand.yaw)<.998||Math.hypot(fp.q.u-stand.u,fp.q.v-stand.v)>.003);
    if(moving||left||w.id!==destId()||w.record!==E()||fpRange(w)||Math.hypot(fp.q.u-w.origin[0],fp.q.v-w.origin[1])>(mill?.002:1.05)){
      if(mill)return pauseMill();
      fp.work=null;PP.coffeeSound.stop();PP.ui.toast('离开了'+w.site.nm+'，已停下',1.4);return;
    }
    if(w.pickBed&&(fp.camD>.05||fp.orbit||Math.abs(fp.yaw-w.pickBed.startYaw)>.004||
       Math.abs(fp.pitch-w.pickBed.startPitch)>.004||Math.hypot(fp.q.u-w.origin[0],fp.q.v-w.origin[1])>.024)){
      // 高秆入篮、视线已经转向空畦时，接着眼前的画面转头，不能弹回已摘掉的花盘。
      const end=w.pickBed;
      if(end.shown&&fp.camD<=.05&&!fp.orbit){
        fp.yaw+=end.shown.yaw-end.startYaw;
        fp.pitch=U.clamp(fp.pitch+end.shown.pitch-end.startPitch,-1.485,1.318);
        w.manualEnd=true;fp._cam=fp._camT=null;
      }
      w.pickBed=null;
    }
    if(performance.now()<w.t0+w.dur)return;
    fp.work=null;
    if(PP.COUNTRY.perform(w.id,w.site,w.verb,w.seed)){
      if(w.pickBed){fp.yaw=w.pickBed.yaw;fp.pitch=w.pickBed.pitch;fp._cam=fp._camT=null;}
      fp.aim=null;fp.aimT=-Infinity;fp.waitPick=null;g3.cancelHover?.();
      fp.p.think?.('heart',1);
      PP.DEST.tend?.(w.id,w.verb);
    }
  }
  function putBackHarvest(){
    if(!fp?.work?.canPutBack)return;
    const w=fp.work,view=w.lastLook;
    // 撤回时手里的物料立即还原。眼睛从刚才看见的方向返回，避免从树根瞬间跳回树冠。
    if(view&&view.turn===fp.yaw&&view.tilt===fp.pitch&&(view.third?fp.camD>=.3&&fpDist()>=.5&&!S().worldHigh:fp.camD<.05)&&
       !fp.orbit&&!fp.auto&&!fp.air&&!fp.swim&&
       !fp.bankAim&&!S().reduceMotion&&!window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches){
      const dp=view.pitch-fp.pitch,dy=Math.atan2(Math.sin(view.yaw-fp.yaw),Math.cos(view.yaw-fp.yaw));
      const span=U.clamp(178+141*Math.hypot(dp,dy),211,448);
      fp.countryReturn={at:performance.now(),span,dp,dy,id:w.id,pk:w.pk,who:fp.p,third:!!view.third,pull:view.pull||0,
        endPitch:fp.pitch,endYaw:fp.yaw,pitch:view.third?fp.pitch:view.pitch,yaw:view.third?fp.yaw:view.yaw,open:view.open,k:1};
      if(!view.third){fp.pitch=view.pitch;fp.yaw=view.yaw;}
    }
    // 背包只由 countryStep 在最后一帧结算。撤掉动作后直接从工位本身的状态绘制。
    fp.work=fp._hero=fp._vmPose=fp._cam=fp._camT=null;
    fp.aim=null;fp.aimT=-Infinity;fp.waitPick=null;g3.cancelHover?.();
    PP.ui.toast('已放回原处',1.18);
  }
  function countryView(site,bare=false){
    if(site.field)return fieldView(site);
    const q=fp.q,stand=PP.COUNTRY3D.leverStand?.(site);
    const hive=site.kind==='hive'&&site.u-q.u>1&&Math.abs(site.v-q.v)>1.17;
    const sapling=site.kind==='coffeeTree';
    // 南侧麦捆的正后方靠近另一排麦垛。斜对绑带，让准星停在自家这一捆。
    if(site.kind==='wheat'&&site.i===0&&fp.camD>=4&&!fp.orbit&&!fp.swim&&!fp.crouch&&!S().worldHigh&&q.u-site.u>1&&q.v-site.v>1){
      const dx=site.u-q.u,dy=site.v-q.v;
      return {yaw:Math.atan2(dy,dx)-.153,pitch:Math.atan2(1.318-normalEye(),2.45*Math.hypot(dx,dy))};
    }
    const crop=!bare&&site.kind==='plot'?PP.COUNTRY3D.plotFocus?.(site,PP.COUNTRY.state(site),q):null;
    if(fp.camD>=4&&!fp.orbit&&!fp.swim&&!fp.crouch&&!stand&&(site.kind!=='plot'||crop?.high&&fp.p?.d)&&site.kind!=='wheat'&&site.kind!=='mill'&&!S().worldHigh){
      // 站位和身体沿用同一工作面。镜头从角色右肩偏出，按吊臂的高度、偏距看向实物。
      // 肩后看高秆时以本畦的根茎定向。用小个子的眼位仰看花心，会把镜头压进身后的畦床里。
      const mark=({plot:1.127,coffeeTree:3.467+.202*U.clamp((fp.camD-7)/3,0,1),coffeeBed:2.159,coffeeMill:2.386,compost:1.77,
        fruit:[4.62,3.627,4.534][site.i],hive:1.689,nest:1.8,fleece:2.865,trough:1.44})[site.kind];
      if(mark){
        const H=PP.PROTAGONIST.height(fp.p),D=fp.camD;
        const low=U.clamp(3.61-.16*(H-3),2.88,3.7),high=U.clamp(H*.8+.93,3.2,5.6);
        const centre=Math.min(normalEye()-.087,low+(high-low)*U.clamp((D-6)/5,0,1))+U.clamp(1.4-.09*(H-3),.95,1.5);
        const dx=site.u-q.u,dy=site.v-q.v+(sapling?.053:0),dist=Math.hypot(dx,dy);
        const off=U.clamp((H-2.65)*.32,.13,1.12)*U.clamp((D-2)/3,0,1);
        const cap=hive?.316:site.kind==='nest'||site.kind==='compost'||site.kind==='trough'?.122:.49;
        const bend=Math.min(cap,Math.asin(Math.min(.65,off/Math.max(.1,dist))))+(sapling?.016*U.clamp((4.64-D)/.64,0,1):0);
        const z=PP.DEST.surfZ(destId(),site.u,site.v)+mark-q.z;
        return {yaw:Math.atan2(dy,dx)-bend,pitch:Math.atan2(z-centre,2.45*dist*Math.cos(bend)),highCrop:!!crop?.high};
      }
    }
    if(stand||hive||sapling){
      // 靠近采蜜通道时，北箱看蜂房，南箱看检查窗。高个子也能看清蜜色。
      // 咖啡树的苗牌连着枝干。首次抵达和手动转头都看向实物，不继承上一站的姿势。
      const [x,y,h]=sapling?[0,.053,3.467]:hive?[-.045,.648*Math.sign(q.v-site.v),2.936]:PP.COUNTRY3D.leverView(site).aim;
      const H=normalEye();
      const dx=site.u+x-q.u,dy=site.v+y-q.v,z=PP.DEST.surfZ(destId(),site.u,site.v)+h;
      const reach=Math.hypot(dx,dy)*2.45-.231*H;
      // 熊和虎的眼位较高。兼顾斜看表针的近端和拉远到第三视角时棚顶的净空。
      return {yaw:Math.atan2(dy,dx),pitch:Math.max(-1.166,Math.atan2(z-q.z-.923*H,Math.max(.47,reach)))};
    }
    const dx=(crop||site).u-q.u,dy=(crop||site).v-q.v;
    // 空畦从苗牌的叶脉中部取景，稍微抬头时不能越过挡雨板选中后面的脱壳机。
    // 苹果树的主枝较低。瞄准分杈连成一体的位置，冬天叶子落尽也能选中。
    const target=({coffeeBed:2.2,coffeeMill:2.4,wheat:1.318,mill:2.4,press:3.404,pump:3.14,compost:1.77,plot:1.25,fruit:site.i===0?7.454:8.7,hive:2.4,nest:1.8,fleece:3.01,trough:1.44})[site.kind];
    const highCrop=!!crop?.high;
    // 近处高秆不能沿用上一次低头看土时的眼高。用站直的眼高，按头颈转动后的
    // 有效前移量缩短瞄准距离。实际相机仍在头骨双眼之间，呼吸、转头都自由。
    const height=fp.crouch||fp.swim?eyeAbove():normalEye();
    // 远距跟随的机臂已经抬高。尚未出苗的低垄看向前坡，避免准星越过畦边落到下一排。
    const farRow=fp.camD>6&&!fp.orbit&&!fp.swim&&!fp.crouch&&!crop&&
      (site.kind==='plot'||site.kind==='wheat')&&!S().worldHigh?U.clamp(site.kind==='plot'?(fp.camD-8)/2:(fp.camD-6)/2,0,1):0;
    const eye=q.z+height,z=PP.DEST.surfZ(destId(),site.u,site.v)+(crop?.h??target)-farRow*(site.kind==='wheat'?.321:.198);
    const reach=Math.hypot(dx,dy)*2.45-(highCrop?.133*height:0);
    return {yaw:Math.atan2(dy,dx)-(site.kind==='plot'?.078*farRow:0),pitch:Math.atan2(z-eye,Math.max(1,reach)),highCrop};
  }
  function faceMill(site,dt){
    // 走到磨旁先转身，允许用方向键打断。窄窗也无需用户像素级找准角度。
    const pending=fp.auto?.fieldAct,turn=pending?.lever===site&&pending;
    if(turn&&(fp.yaw!==turn.yaw||fp.pitch!==turn.pitch||turn.who!==fp.p||turn.record!==E()||
       turn.id!==destId()||fp.work||fp.swim||fp.crouch||fp.orbit||bigMap||uiOpen()||
       Math.hypot(fp.q.u-turn.u,fp.q.v-turn.v)>.002||performance.now()-turn.at>749)){
      fp.auto=null;return false;
    }
    const service=pending?.service;
    if(service&&(pending.who!==fp.p||pending.id!==destId()||pending.record!==E()||bigMap||uiOpen()||fp.work||fp.swim||fp.crouch)){
      fp.auto=null;return false;
    }
    let sight=service;
    if(pending?.waiting){
      pending.at??=performance.now();
      if(PP.DEST.groomPost()){
        const path=serviceRoute(service);
        if(!path){fp.auto=null;PP.ui.toast('梳毛台前留点空地，再试一次',1.5);return false;}
        pending.waiting=false;
        fp.auto={pts:path,i:0,site,fieldAct:pending};
        return false;
      }
      const sheep=PP.DEST.wildPositions('pasture')[1];
      if(!sheep||performance.now()-pending.at>11500){
        fp.auto=null;PP.ui.toast('等羊站稳，再来梳毛',1.5);return false;
      }
      PP.DEST.tend('pasture','fleece');
      sight={yaw:Math.atan2(sheep.v-fp.q.v,sheep.u-fp.q.u),pitch:-.349};
    }
    const {yaw,pitch}=sight||countryView(site),dx=Math.atan2(Math.sin(yaw-fp.yaw),Math.cos(yaw-fp.yaw));
    const view=site?.field?-.179+(pitch+.179)*fieldLookWeight(dx):pitch;
    const dy=view-fp.pitch;
    const rate=1-Math.exp(-15*dt);
    fp.yaw+=U.clamp(dx*rate,-5*dt,5*dt);
    fp.pitch+=U.clamp(dy*rate,-3*dt,3*dt);
    if(turn){turn.yaw=fp.yaw;turn.pitch=fp.pitch;}
    fp._camT=null;fp.aimT=-Infinity;
    return !pending?.waiting&&Math.abs(dx)+Math.abs(dy)<.024;
  }
  function countryFace(site,action){
    if(site?.field)return fieldFace(site,action);
    const {yaw,pitch}=action?.service||countryView(site);
    fp.yaw=yaw;fp.pitch=pitch;
    const view=PP.COUNTRY3D.leverView?.(site);
    if(view){
      const {u,v}=fp.q,id=destId(),base=PP.DEST.surfZ(id,site.u,site.v);
      const point=p=>[site.u+p[0],site.v+p[1],base+p[2]];
      const [x,y,z]=point(view.aim);
      fp.bankAim={id,u,v,yaw,pitch,x,y,z,who:fp.p,lever:site,grips:view.top.map(point),at:performance.now()};
    }else if(site.kind==='mill'){
      const {u,v}=fp.q;
      fp.bankAim={id:destId(),u,v,yaw,pitch,mill:true,who:fp.p,x:site.u,y:site.v,at:performance.now(),
        z:PP.DEST.surfZ(destId(),site.u,site.v)+2.66};
    }
    fp._cam=fp._camT=fp.aim=fp.waitPick=null;fp.aimT=-Infinity;g3.cancelHover?.();
    const task=PP.COUNTRY.action(site);
    if(action?.opening===site&&action.id===destId()&&action.record===E()&&action.who===fp.p&&
       !fp.work&&!fp.air&&!fp.swim&&!fp.crouch&&!uiOpen()&&!bigMap&&PP.COUNTRY.action(site,action.choice).verb===action.verb){
      // 这里对着的是先前从工位选中的量杯入口或羊侧。用已核对的转身、落脚与羊位确认，
      // 不能让新的准星拾取把动作改成看动物，也不会隔过别的工位。
      if(!action.service&&fpPick(L.vw/2,L.vh/2)!==site.pk)return;
      return countryUse(countryTarget(site.pk),undefined,undefined,null,action.choice,true);
    }
    if(view&&action?.lever===site&&task.verb===site.kind&&action.id===destId()&&action.record===E()&&
       action.who===fp.p&&!fp.work&&!fp.air&&!fp.swim&&!fp.crouch&&!uiOpen()&&!bigMap){
      // 回正过程中若有别的对象经过，不能替玩家点到它，也不透过遮挡开动机器。
      if(fpPick(L.vw/2,L.vh/2)!==site.pk)return;
      return countryUse(countryTarget(site.pk));
    }
    // 先到工位，再由准星确认手边的物件。短暂等待拾取时只标地点，不能同时出现两个动作提示。
    fp.countryArrival={name:site.nm,at:performance.now(),yaw,pitch,u:fp.q.u,v:fp.q.v,id:destId()};
  }
  // 在实物边上挑可达、能看到手边物件的落脚点，避免把人带进树干或送上桌面。
  function countryRoute(site){
    const {u,v,kind}=site, q=fp.q;
    if(kind==='fleece'&&PP.COUNTRY.action(site).verb==='fleece')PP.DEST.tend('pasture','fleece');
    const stand=PP.COUNTRY3D.leverStand?.(site);
    if(stand){
      // 泵前半格导航点会落到木座上。先走到器具正前方，再贴近横柄。
      const end={u:stand.u,v:stand.v,lv:1},d=Math.hypot(q.u-end.u,q.v-end.v);
      if(d<.001)return [];
      const x=end.u-.411*Math.cos(stand.yaw),y=end.v-.411*Math.sin(stand.yaw);
      const near=d<.434&&Math.hypot(q.u-x,q.v-y)<.411;
      const path=near?[]:fpPlan(q,x,y,1);
      const base=near?q:path?.at(-1);
      // navPath 也可能只到最近可达点，不能跳过中间的障碍直接拼上工作位。
      if(!base||!near&&Math.hypot(base.u-x,base.v-y)>.002)return null;
      let z=near?q.z:surf(x,y,PP.DEST.surfZ(destId(),x,y)+1.01).z;
      for(let j=1;j<=5;j++){
        const a=base.u+(end.u-base.u)*j/5,b=base.v+(end.v-base.v)*j/5;
        const h=surf(a,b,z+STEP).z;
        if(!Number.isFinite(h)||Math.abs(h-z)>STEP||blocked(a,b,h,BODYH))return null;
        z=h;
      }
      return [...path,end];
    }
    const dist=({coffeeTree:2.7,coffeeBed:2.5,coffeeMill:2.5,mill:PP.COUNTRY3D.millSeat,press:2.32,wheat:3.55,pump:2.74,compost:2.42,plot:1.86,fruit:4.15,hive:2.57,nest:2.53,trough:2.88,fleece:2.75})[kind];
    // 食槽北面是牛的进食位，鸡窝背面有压低的整片屋板。优先从可见的工作口接近。
    // 从桃树东南方看过去，准星容易从梯子和枝杈之间穿过。改在东北侧对准分杈。
    const p=kind==='mill'||kind==='press'?0:kind==='trough'?Math.PI*.5166:kind==='fleece'?-.272:kind==='nest'?Math.PI*.61:
      kind==='hive'?Math.PI*(site.i?1.25:.75):
      kind==='fruit'&&site.i===2?-Math.PI*.25:Math.PI/2;
    const candidates=[];
    for(let i=0;i<16;i++){
      // 站在两畦间的过道，留出前后净空，避免踩到邻畦高秆作物或正对花架立柱。
      if(kind==='mill'&&i!==0)continue;
      if(kind==='plot' && i!==0 && i!==8)continue;
      const a=p+i*Math.PI/8, x=u+dist*Math.cos(a)-(kind==='pump'?.67:0), y=v+dist*Math.sin(a);
      if(kind==='plot'&&y>28.2 && Math.abs(x-14.59)<1.36)continue;
      // 磨台踏脚梁紧邻工作位，半格导航网会将最后半步舍入到木头上。
      // 先沿通道走到梁外，再用实际身体半径检查贴近的最后一小步。
      const approach=kind==='mill'?x+.308:x;
      if(!navFree(1,approach,y)||blocked(x,y,PP.DEST.surfZ(destId(),x,y)+.08,BODYH))continue;
      const d=Math.hypot(q.u-x,q.v-y),w=Math.min(i,16-i);
      candidates.push({x,y,score:d+w*.67+(['mill','press','pump','compost','coffeeTree','coffeeBed','coffeeMill','nest','trough','fleece','fruit','hive'].includes(kind)?w*4:0)});
    }
    for(const c of candidates.sort((a,b)=>a.score-b.score)){
      if(kind==='mill'){
        const arrive={u:c.x,v:c.y,lv:1};
        if(Math.hypot(q.u-c.x,q.v-c.y)<.309&&q.u>=c.x-.003)return [arrive];
        const path=fpPlan(q,c.x+.308,c.y,1);
        if(path)return [...path,arrive];
        continue;
      }
      const path=fpPlan(q,c.x,c.y,1);
      if(path && (path.length || Math.hypot(q.u-c.x,q.v-c.y)<.3))return path;
    }
    return null;
  }
  function countryGo(site) {
    if(!site||!fp)return;
    if(site.field){
      if(!PP.FIELDWORK?.via(site)||site.id!==destId())return;
      if(fp.swim)return PP.ui.toast('先游回岸边，站稳后再沿路走',1.651);
    }else if(!PP.COUNTRY.sites(destId()).includes(site))return;
    fp.auto=null;fp.mapGoal={u:site.field?site.x:site.u,v:site.field?site.y:site.v,lv:1,id:destId(),site};
    if(bigMap){bigMap=null;fpBar();}
  }
  // 对准目的地动物时读取当前个体。移动中的目标按键落下时重新确认位置。
  // 图鉴导航只走到观察距离，动物的脚点、移动和警觉反应不受导航控制。
  function watchHeight(id,a){
    // 兔耳占了模型约三分之一的高度，准星应落在胸腹。寻路验视线和最终构图用同一点。
    const center=(a.species==='rabbit'||a.species==='arctichare') ? .32 : .44;
    return PP.DEST.surfZ(id,a.u,a.v)+(a.height||3)*center;
  }
  // 观察路线与肩侧镜头共用这一帧的人物轮廓。来往居民会换班，不能烘进永久碰撞图。
  function watchCrowd(id,pk){
    const crowd=[];
    for(const p of PP.DEST.wildPositions(id)){
      if(p.pk===pk)continue;
      const h=p.height||3;
      crowd.push({u:p.u,v:p.v,z:PP.DEST.surfZ(id,p.u,p.v),h,r:.28+h*.29});
    }
    function people(list){
      for(const p of list||[])crowd.push({u:p.u,v:p.v,z:p.z,h:7.56,r:1.22,human:true});
    }
    people(PP.TOWNLIFE?.visible?.(id));
    if(id==='metro')people(PP.METRO3D?.traffic?.());
    return crowd;
  }
  function watchLane(q,crowd){
    const map=nav(),H=map.h[1];let grid;
    for(const p of crowd){
      // 若居民已走到脚边，画出整圈禁行格反而会把玩家圈在里面。只让开落点和视线。
      if(!p.human||Math.hypot(q.u-p.u,q.v-p.v)<1.36+GS*Math.SQRT1_2)continue;
      grid||=map.g[1].slice();
      const x=gi(p.u),y=gi(p.v);
      for(let j=Math.max(0,y-3);j<=Math.min(GN-1,y+3);j++)for(let i=Math.max(0,x-3);i<=Math.min(GN-1,x+3);i++){
        const k=j*GN+i;
        if(!grid[k]||Math.abs(H[k]-p.z)>4||Math.hypot(gu(i)-p.u,gu(j)-p.v)>1.36)continue;
        grid[k]=0;
      }
    }
    return grid?{...map,g:{...map.g,1:grid},edges:[]}:map;
  }
  function watchBlocked(crowd,x,y,base,u,v,z){
    const dx=u-x,dy=v-y,d2=Math.max(.01,dx*dx+dy*dy);
    for(const p of crowd){
      const a=p.u-x,b=p.v-y;
      if(Math.abs(p.z-base)<3.9&&Math.hypot(a,b)<Math.max(p.r,p.human?1.78:1.06))return true;
      const t=U.clamp((a*dx+b*dy)/d2,0,1),level=(base+normalEye())*(1-t)+z*t-p.z;
      if(level>-.3&&level<p.h+.46&&Math.hypot(a-t*dx,b-t*dy)<p.r)return true;
    }
    return false;
  }
  function faceAnimal(pk,replanned=false){
    const aim=animalTarget(pk);
    if(!aim)return;
    const q=fp.q,{u,v}=aim.a,d=Math.hypot(u-q.u,v-q.v),z=watchHeight(aim.id,aim.a);
    // 路上有人走到原观察点时，最多补一次短途绕行，避免两个不断移动的目标引发追逐。
    if(!replanned&&watchBlocked(watchCrowd(aim.id,pk),q.u,q.v,q.z,u,v,z))return watchWalk(pk,true);
    fp.yaw=Math.atan2(v-q.v,u-q.u);
    fp.pitch=Math.atan2(z-q.z-eyeAbove(),Math.max(1,d*ZK3));
    // fpCam 按这帧的实际眼点或肩后镜位重算角度。玩家一转头或离开站位就解除。
    fp.bankAim={id:aim.id,animal:pk,u:q.u,v:q.v,x:u,y:v,z,yaw:fp.yaw,pitch:fp.pitch};
    fp._camT=null;fp.aimT=-Infinity;fp.aim=null;
    if(guided()&&aim.id==='forest'&&aim.a.species==='deer'){fp.walkDeer=aim.pk;return;}
    // 走近后由实际命中的准星给出操作。重复的到达通知会把同一按键挤到小动物脸上。
    // 保留走远提示、任务引导、发现与提醒，目标离开后也不会留下旧的操作。
    if(d>8)PP.ui.toast(aim.name+' · 它走远了，可在地图上查看位置',1.6);
    else PP.ui.clearSceneHints?.();
  }
  function watchWalk(pk,replanned=false){
    const aim=animalTarget(pk);if(!aim||!fp||!destId())return;
    const V=voxels(), D=PP.DEST,q=fp.q,{u,v}=aim.a,z=watchHeight(aim.id,aim.a);
    const places=[],dir=Math.atan2(q.v-v,q.u-u),crowd=watchCrowd(aim.id,pk);
    const lane=watchLane(q,crowd);
    // 在不惊动动物的范围外找视线无遮挡的站位。水、围栏和墙不能用作落点。
    function candidate(x,y,score){
      if(!D.inside(x,y,.66,aim.id)||!navFree(1,x,y))return;
      const floor=D.surfZ(aim.id,x,y);
      if(floor<(D.B[aim.id].wl??-Infinity)+.04 || blocked(x,y,floor+.08,BODYH))return;
      if(watchBlocked(crowd,x,y,floor,u,v,z))return;
      for(let i=1;i<12;i++){
        const f=i/12;
        if(V&&vAny(V,x+(u-x)*f,y+(v-y)*f,(floor+normalEye())*(1-f)+z*f))return;
      }
      // 能走到、能看见还不够。贴着系船柱和树干停下，环看会被迫抬到头顶。
      // 在散步距离相仿的候选之间为肩后留出转身半径。只比较相对代价，仍能走进唯一可用的窄位。
      if(V&&score>=0&&!replanned){
        const room=1.856;
        const x0=Math.max(0,Math.floor((x-room-V.u0)/VX)),y0=Math.max(0,Math.floor((y-room-V.v0)/VX));
        const x1=Math.min(V.nx,Math.ceil((x+room-V.u0)/VX)),y1=Math.min(V.ny,Math.ceil((y+room-V.v0)/VX));
        const low=Math.max(0,Math.floor((floor+2.368-V.z0)/VZ)),high=Math.min(V.nz,Math.ceil((floor+6.714-V.z0)/VZ));
        const area=V.nx*V.ny;
        let best=room*room;
        for(let j=y0;j<y1;j++){
          const b=V.v0+(j+.5)*VX-y;
          for(let i=x0;i<x1;i++){
            const a=V.u0+(i+.5)*VX-x,d=a*a+b*b;
            if(d>=best)continue;
            let at=(low*V.ny+j)*V.nx+i;
            for(let k=low;k<high;k+=3,at+=3*area)if(V.g[at]===1){best=d;break;}
          }
        }
        if(best<room*room)score+=Math.min(4.28,(room-Math.sqrt(best))**2*3.721);
      }
      places.push({x,y,score});
    }
    // 港口最近的站位在送货路对面。优先走到路旁的观鸟点，仍须通过地形、视线与寻路检查。
    const perch=aim.id==='metro'&&PP.COVE?.lookout?.(pk);
    if(perch){
      const d=Math.hypot(perch.u-u,perch.v-v);
      if(d>=3&&d<7.8)candidate(perch.u,perch.v,-1);
    }
    for(const r of [4.67,5.75,3.92])for(let j=0;j<16;j++){
      const a=dir+j*Math.PI/8,x=u+r*Math.cos(a),y=v+r*Math.sin(a);
      candidate(x,y,Math.hypot(q.u-x,q.v-y)+2*Math.abs(r-4.67)+Math.min(j,16-j)*.28);
    }
    places.sort((a,b)=>a.score-b.score);
    for(const c of places){
      const pts=fpPlan(q,c.x,c.y,1,lane);
      if(!pts)continue;
      const end=pts.at(-1)||q;
      if(Math.hypot(end.u-c.x,end.v-c.y)>.18)continue;
      if(pts.length)fp.auto={pts,i:0,animal:pk,replanned};
      else faceAnimal(pk,replanned);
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
    return {k:'country',id,site,pk,cur:job.tool||'use',label:site.nm+' · '+job.text,waiting:job.verb==='wait',isle:true};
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
    fp.bankTip?.();fp.bankTip=null;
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
  function addressInPort(k){
    return PP.QUARTER?.find(k)||PP.TOWNLIFE?.find(k)||PP.METRO3D.find(k);
  }
  function harborTarget(pk){
    if(pk===7422)return {k:'harbor',id:'metro',pk,cur:'use',label:PP.HARBOR3D?.detail()||'补给艇',isle:true};
    const s=addressInPort(pk);
    if(!s)return null;
    const label=PP.TOWNLIFE?.label(s)||PP.HARBOR?.label(pk)||PP.METRO?.label(pk)||s.nm;
    return {k:'harbor',id:destId(),pk,cur:'use',label,isle:true};
  }
  function harborUse(h){
    if(destId()!=='metro'&&!PP.TOWNLIFE?.find(h.pk))return;
    const s=addressInPort(h.pk===7422?7420:h.pk);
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
    if(s.home||s.worker)PP.TOWNLIFE?.use(s,walkAddress);
    else if(h.pk===7420||h.pk===7421)PP.HARBOR.open(h.pk,go);
    else PP.METRO?.open(s.pk,go);
    popCheck();
  }
  // 地图和手记都只领到门前，最后两步交给玩家。站位、朝向和判定沿用同一个门平面。
  // 船身悬在岸外，只把岸桩作为可走的终点。传送门、栈道和飞行不用同一个点。
  function chartTrain(id,lv){
    if(!id&&lv!==1)return null;
    const st=PP.TIDEWAY?.stop(id);
    if(!st)return null;
    const {u,v,out}=st.berth,t='潮汐线车站';
    return {u,v,t,kind:'tide',address:{tide:true,u,v,yaw:out,name:t,stand:[u,v]}};
  }
  function chartBerth(id,lv) {
    if(!id&&lv!==1)return null;
    const bay=PP.AIRWAYS?.get(id);
    if(!bay)return null;
    const {u,v,out}=bay.berth,t='风隼艇泊位';
    return {u,v,t,kind:'berth',address:{berth:true,u,v,yaw:out,pitch:-.135,name:t,stand:[u,v]}};
  }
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
    // 就位后只留页脚的一个动作提示，开门后原位换成向前走。
  }
  function addressStand(s){
    if(!s)return null;
    const site=s.pk&&destId()==='metro'?addressInPort(s.pk)||s:s;
    return (site.pk&&destId()==='metro'&&PP.METRO3D?.footPlace?.(site,fp))||site.stand||s.stand;
  }
  function walkAddress(s){
    if(!fp||!s||fp.swim)return;
    fp.bankAim=null;
    const point=addressStand(s)||[s.u,s.v];
    fp.auto=null;fp.mapGoal={id:destId(),u:point[0],v:point[1],lv:s.lv??1,address:s};
    fp.mx=fp.my=null;
    bigMap=null;fpBar();
  }
  PP.TOWNLIFE?.connect({walk:walkAddress,visit:journalGo});
  function faceAddress(s){
    if(s.hollow==='pass'&&s.guide)vale.direct(s.guide);
    if(s.gate)return faceGate(s);
    if(s.tide){
      const st=PP.TIDEWAY.stop(destId());
      if(!st)return;
      fp.yaw=st.berth.out;fp.pitch=-.098;
      fp._cam=fp._camT=fp.aim=fp.aimAt=fp.waitPick=null;fp.aimT=-Infinity;
      g3.cancelHover?.();
      if(s.board&&Math.hypot(fp.q.u-st.berth.u,fp.q.v-st.berth.v)<.11)tideTrip?.board(true,s.goal);
      return;
    }
    if(s.berth){
      const bay=PP.AIRWAYS.get(destId());
      fp.yaw=bay.berth.out;
      fp.pitch=s.pitch;
      fp._cam=fp._camT=fp.aim=fp.aimAt=fp.waitPick=null;fp.aimT=-Infinity;
      g3.cancelHover?.();
      if(!PP.MOORING.facing(bay,fp))PP.ui.toast('走到岸灯旁，面向风隼艇登船',1.8);
      return;
    }
    if(s.kitchen&&s.recipe)return PP.COOKERY.arrive(fp,s,workFloor);
    const q=fp.q,site=s.pk&&destId()==='metro'?addressInPort(s.pk)||s:s;
    if(!Number.isFinite(site.u)||!Number.isFinite(site.v))return;
    if(site.bank&&Math.hypot(site.u-q.u,site.v-q.v)>.86)return PP.ui.toast('到岸的路被挡住了，试试另一处钓位',2);
    fp.yaw=site.yaw??Math.atan2(site.v-q.v,site.u-q.u);
    const d=Math.hypot(site.u-q.u,site.v-q.v);
    fp.pitch=site.pitch??(site.pk?Math.atan2((site.z??q.z)+4.48-q.z-eyeAbove(),Math.max(1,d*2.45)):-.47);
    if(site.town&&site.targetHeight){
      fp.pitch=Math.atan2(site.z+site.targetHeight-q.z-eyeAbove(),Math.max(1,d*2.45));
    }
    if(site.exhibit||site.fire){
      if(Math.abs(q.z-Z[site.lv])>2||d>4.3)return PP.ui.toast('前面的路被挡住了，可以在布置里留出空间',2);
      fp.pitch=Math.atan2((Z[site.lv]+site.height-q.z-eyeAbove())*1.155,d*2.83);
    }
    // 家账、拉坯轮、镶片和吊铃的高度各不相同。首帧到位后，越肩镜头仍在回缩。
    const desk=site.regional&&site.world===destId()&&site.targetHeight?
      PP.METRO3D?.shopFocus?.(site,fp)||[site.u,site.v,site.z+site.targetHeight]:
      destId()==='metro'&&(PP.METRO3D?.shopFocus?.(site,fp)||
       (site.home&&site.interior?site.desk?.target:site.pt&&site.pk>=7400&&site.pk<7406?site.pt(0,-.134,4.243):null));
    if(desk){
      const [x,y,z]=desk;
      fp.yaw=Math.atan2(y-q.v,x-q.u);
      fp.pitch=Math.atan2(z-q.z-eyeAbove(),Math.max(.1,Math.hypot(x-q.u,y-q.v)*2.45));
      fp.bankAim={id:destId(),desk:true,u:q.u,v:q.v,x,y,z,yaw:fp.yaw,pitch:fp.pitch,
        faces:PP.METRO3D?.facesAt?.(site)};
    }else if(site.pot!=null&&!destId()){
      aimPot(site.pot);
    }else if(site.aim){
      const [x,y]=site.aim,z=destId()?PP.DEST.B[destId()].wl:F.LAKE.z;
      fp.yaw=Math.atan2(y-q.v,x-q.u);
      fp.pitch=-Math.atan2((q.z+eyeAbove()-z)*1.155,Math.hypot(x-q.u,y-q.v)*2.83);
      fp.bankAim={id:destId(),shore:true,u:q.u,v:q.v,x,y,z,yaw:fp.yaw,pitch:fp.pitch};
    }
    fp._cam=null;fp._camT=null;fp.aimT=-Infinity;
    // 住处和田园工作台已有准星动作。再叠“对准柜台”既误导也会盖住窄窗手札。
    if(site.home||site.worker||site.fire)return;
    if(site.kitchen){
      if(d>3.4||Math.abs(q.z-Z[site.lv])>1.4)return PP.ui.toast('去灶台的路被挡住了，可以换条路走。',2);
      return PP.econ.openPanel('cook');
    }
    const fishing=site===PP.BROOK?.box||!!site.aim;
    // 打开饵箱或选饵时仅收好“到站”提示，系统消息和到时提醒照常显示。
    fp.bankTip=PP.ui.toast((site.nm||site.name)+(' · '+(site.hint||(site===PP.BROOK?.box?'按 E 打开鱼饵箱':site.pk?'对准柜台或居民按 E':'对准水面按 L 抛竿'))),2,fishing);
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
  const tideHint=()=>({k:'tide',cur:'use',label:tideTrip?.facing()?'潮汐线 · 上车看海':'潮汐线 · 走到站口'});
  const mooringHint=()=>({k:'moor',cur:'use',label:'风隼艇 · 打开航图'});
  // 雾林小屋。缸里的水只来自拧网和山泉。日常用量、住户和玩家读的是同一个水位。
  function houseTarget(pk){
    if(destId()||!PP.DEW_HOUSE||!PP.DEW_KEEPER)return null;
    const key=['net','jar','bedside','bed','keeper'][pk-451];
    if(!key)return null;
    const d=PP.DEW_KEEPER.read();
    const target=key==='keeper'?PP.DEW_KEEPER_ART?.pos(d):PP.DEW_HOUSE.targets[key];
    if(!target||!target.every(Number.isFinite))return null;
    const blocked=d.spot===key&&['rest','wring','tend','draw'].includes(d.action)&&
      (key!=='jar'||(PP.DEW_KEEPER_ART?.occupies?.(d,key)??true));
    const label=key==='keeper'?d.asleep?'伊芙在休息':'和伊芙说说话':
      key==='net'?blocked?'伊芙正在拧网':d.frozen?'雾网结了霜':d.storm?'雾网已收起':d.canWring?'转动绞柄收露':'看看雾网':
      key==='jar'?blocked?'伊芙正在舀水':d.canDraw?'舀一杯'+(d.source==='spring'?'山泉':'清水')+' · 还够 '+d.cups+' 杯':'看看缸里的水':
      key==='bed'?blocked?d.asleep?'伊芙睡着了，脚步轻些':'伊芙在床边补网':'在床沿坐一会儿':
      blocked?'伊芙正在照料幼苗':d.canWater?'给幼苗浇水':'看看幼苗';
    return {k:'mist',pk,key,label,cur:key==='jar'?'water':'use',target,blocked};
  }
  function dewAlign(h){
    const stand=PP.TRAVEL_KIT.dewStand(fp.p,h.key),q=fp.q;
    if(Math.hypot(stand.u-q.u,stand.v-q.v)<.0001&&Math.abs(Math.atan2(Math.sin(fp.yaw-stand.yaw),Math.cos(fp.yaw-stand.yaw)))<.001&&
       Math.abs(fp.pitch-stand.pitch)<.001)return true;
    fp.auto=fp.bankAim=null;
    fp.dewApproach={...stand,owner:fp.p,record:E(),pk:h.pk,lastYaw:fp.yaw,lastPitch:fp.pitch};
    return false;
  }
  function houseUse(h){
    h=houseTarget(h.pk);
    if(!h||!fp||fpRange(h))return;
    const d=PP.DEW_KEEPER.read(),{q}=fp,now=performance.now();
    if(d.pending&&h.key!=='bed'){PP.ui.toast(d.line,2.61);return;}
    if(h.key==='keeper'||h.blocked){
      let line=d.line;
      if(d.asleep)line='枕边搭着缝了一半的网，等伊芙睡醒再来吧。';
      else if(h.key==='bed')line='伊芙正坐在床边，把断开的网线一根根接起来。';
      else if(h.key==='keeper'&&d.away)line=d.canDraw?'“我去山路上看看雾。缸里有水，渴了就舀一杯吧。”':
        '“缸里没水了。我去看看山口的雾。”';
      else if(h.key==='keeper'&&!d.storm&&!d.frozen){
        line=d.canWring?'“清晨雾重。转一圈网下的木柄，水珠就顺着竹槽往家里流了。”':
          d.canWater?(d.source==='spring'?'“缸里是我先前打来的山泉。顺手帮窗下的幼苗浇一杯吧。”':
            '“缸里还有水。要是顺路，帮我看看南窗下那几棵苗吧。”'):
            d.cups?'“刚打来的水在窗边，渴了自己舀一杯吧。”':'“我在等下一阵雾。山上的泉水也能救急。”';
      }
      PP.ui.toast(line,3.33);return;
    }
    if(fp.air||fp.glide||fp.swim||fp.lift||fp.wood||fp.cup||fp.fish||fp.hearth||fp.work&&now<fp.work.t0+fp.work.dur){
      PP.ui.toast('先站稳，腾出双手',1.4);return;
    }
    const [x,y,z]=h.target,px=q.u,py=q.v;
    if(h.key==='bed'||h.key==='jar'){
      const home=PP.RAVINE.home;
      if(px<home.x-home.half+.16||Math.abs(py-home.y)>home.wide-.19||px>home.x+home.half-.16){
        PP.ui.toast('从敞着的西门进屋吧',1.53);return;
      }
      dropOrbit();
      if(h.key==='bed'){
        const spot={u:41.895,v:20.815,z:-16.469,yaw:Math.PI/2};
        return startRest({k:'prop',pr:{id:454,at:[px,py,0],do:'sit',spot}});
      }
      if(!d.canDraw){
        PP.ui.toast(d.frozen?'水缸结了一层冰。':d.canWring?'缸里空了，小屋背后的雾网上还有水珠。':d.sourceLine,2.61);return;
      }
      if(!dewAlign(h))return;
      return startRest({k:'prop',pr:{id:452,at:[px,py,0],do:'drink',dew:true,target:h.target}});
    }
    if(h.key==='net'&&!d.canWring||h.key==='bedside'&&!d.canWater){
      const label=d.frozen||d.storm?d.line:h.key==='net'?d.fill>=.997?
        '缸已经满了，水会从槽尾溢进苗床。':'网眼还没结满水珠，等雾气浓些再来。':
        !d.canDraw?'缸里水不够了，先去屋旁收露吧。':'指尖沾到了湿泥，今天不用再浇水了。';
      PP.ui.toast(label,2.57);return;
    }
    dropOrbit();
    if(!dewAlign(h))return;
    const net=h.key==='net';
    fp.work={k:'dew',key:h.key,verb:net?'wring':'water',tool:net?'use':'water',target:[x,y,z],
      owner:fp.p,record:E(),origin:[px,py,q.z],dur:net?1867:1661,t0:now,hit:false,
      still:S().reduceMotion||window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches};
    fp.auto=fp.bankAim=null;
  }
  // 固定木销不能离开转轴。先沿可走地面挪到轮前，再伸手。
  // 不写自动寻路，按方向、转头、离地或被挡时让玩家立刻接管。
  function dewApproach(dt){
    const f=fp,a=f.dewApproach,q=f.q,step=Math.max(0,Math.min(dt,.073));
    const turn=(x,y)=>Math.atan2(Math.sin(x-y),Math.cos(x-y));
    if(!a)return false;
    if(destId()||bigMap||fpMenu||uiOpen()||a.owner!==f.p||a.record!==E()||f.p.action!=='fp'||
       f.air||f.swim||f.glide||f.lift||f.cup||f.wood||f.fish||f.hearth||f.keys.size||f.auto||
       Math.abs(turn(a.lastYaw,f.yaw))>.127||Math.abs(a.lastPitch-f.pitch)>.108){
      f.dewApproach=null;return false;
    }
    const du=a.u-q.u,dv=a.v-q.v,d=Math.hypot(du,dv);
    if(d>.0001){
      const stride=Math.min(d,step*Math.min(fpSpd(),2.71));
      if(!fpMove(du*stride/d,dv*stride/d)||Math.hypot(a.u-q.u,a.v-q.v)>d-stride+.015||
          Math.abs(q.z-PP.RAVINE.home.z)>.48){
        f.dewApproach=null;PP.ui.toast(a.pk===451?'绕到绞柄正面来吧。':a.pk===452?'从屋里靠近缸口吧。':'从屋檐下这边浇水吧。',1.83);return false;
      }
      f.bob+=stride*2.65;
    }
    const dy=turn(a.yaw,f.yaw),dp=a.pitch-f.pitch;
    f.yaw=a.lastYaw=f.yaw+U.clamp(dy,-step*4.7,step*4.7);
    f.pitch=a.lastPitch=f.pitch+U.clamp(dp,-step*2.94,step*2.94);
    f._cam=f._vmPose=null;
    if(Math.hypot(a.u-q.u,a.v-q.v)>.0001||Math.abs(turn(a.yaw,f.yaw))>.001||Math.abs(a.pitch-f.pitch)>.001)return true;
    f.dewApproach=null;
    houseUse({pk:a.pk});
    return true;
  }
  function dewMotion(now){
    if(fp?.hearth?.dew&&fp.hearth.ladle)return {key:'jar',ladle:fp.hearth.ladle};
    const w=fp?.work;
    if(w?.k!=='dew')return;
    return {key:w.key,p:U.clamp((now-w.t0)/w.dur,0,1)};
  }
  function dewStep(){
    const w=fp.work,motion=dewMotion(performance.now());
    if(!motion)return;
    const q=fp.q,[x,y,z]=w.origin;
    if(destId()||bigMap||fpMenu||uiOpen()||w.record!==E()||fp.p!==w.owner||fp.air||fp.swim||
       Math.hypot(q.u-x,q.v-y,(q.z-z)/2.45)>.34||fp.keys.size){
      fp.work=null;return;
    }
    if(w.key==='net'&&PP.DEW_HOUSE.crank){
      const t=performance.now()*.001;
      w.target=PP.DEW_HOUSE.crank(t,PP.DEW_KEEPER.read(),motion);
    }
    if(!w.hit&&motion.p>=.59){
      w.hit=true;
      const act=PP.DEW_KEEPER.act(w.verb);
      if(!act.ok){fp.work=null;PP.ui.toast(act.line,1.9);return;}
      fp.aimT=-Infinity;
    }
    if(motion.p>=1)fp.work=null;
  }
  function hotFromId(id) {
    if(!destId()&&id>=451&&id<=455)return houseTarget(id);
    if(PP.MOORING&&id===PP.MOORING.PK)return mooringHint();
    if(id>=8131&&id<=8147&&PP.TIDEWAY?.stop(destId()))return tideHint();
    if(!destId()&&(id===PK.rest||id===PK.rest+1))return {k:'rest',i:id-PK.rest,label:'星环亭 · 在树下歇一会儿',cur:'use'};
    if(destId()==='farm'&&id===PP.DEST.PK.millDrive){
      // 从门外看见磨坊，路线仍然指向学艺的窗台。进屋再单独使用风筛和手磨。
      const {a,b}=PP.DEST.workroom('farm'),q=fp?.q;
      if(q&&Math.abs(q.u-a[0])<b[0]&&Math.abs(q.v-a[1])<b[1]&&q.z>=b[2]-.4&&q.z<b[3]){
        const mill=countryTarget(7103);
        if(mill)return {...mill,viaSieve:true,cur:'use',label:'风筛 · 走到石磨旁'};
      }
      id=PP.DEST.PK.lmk;
    }
    if(destId()==='brook'&&id===PP.BROOK.box.pk)return {k:'tackle',id:'brook',pk:id,label:'听瀑亭 · 买鱼饵或挑钓位',cur:'use',isle:true};
    if(destId()==='metro'&&id>=7400&&id<=7470||destId()&&id>=7550&&id<7580)return harborTarget(id);
    if(destId() && id>=7200 && id<7210)return animalTarget(id);
    if(destId() && id>=7510 && id<7513)return fieldHot(id);
    if(destId() && id>=7100 && id<7190) return countryTarget(id);
    if(destId() && id>=PP.DEST.PK.tree)return trailTarget(id);
    if (id == null || id < 0) return null;
    if (destId()) { if (id === PP.DEST.PK.gate) return { k: 'dgate', label: fp&&gs.dOpening?gatePassage(destId()):'推门回浮岛', cur: 'use' }; if (id === PP.DEST.PK.lmk) {
      const lesson=workshopLesson(destId()),K=PP.CIV?.KNOW[lesson],sample=PP.COTTAGES?.label(destId());
      if(sample&&K){
        const known=PP.CIV.has(lesson),to=PP.COTTAGES.approach(destId(),fp?.q);
        const label=to?(known?'到案前看示范':'到案前学'+K.name):known?sample:sample+' · 学'+K.name;
        return {k:'lmk',label,cur:'use'};
      }
      if(K&&PP.FIELDWORK?.book[destId()]){
        const known=PP.CIV.has(lesson),to=PP.WILDLANDS?.approach?.(destId(),fp?.q);
        const verb=PP.WILDLANDS?.label?.(destId(),lesson);
        const label=to?(known?'去工坊看'+K.name:'去工坊学'+K.name):
          verb?(known?verb:verb+' · 学'+K.name):(known?'再看'+K.name:'学'+K.name);
        return {k:'lmk',label,cur:'use'};
      }
      return { k: 'lmk', label: K ? (PP.CIV.has(lesson) ? `${PP.DEST.N(destId())}的人：「${K.name}」你已经会了` : `走近看看当地人怎么做：能学会「${K.name}」`) : '当地人的地方', cur: 'use' }; } return null; }
    if (F.outdoorFixtures[id]) return fixtureHot(id);
    if(FIXK[id]){
      const hot={...FIXK[id]};
      if(hot.k==='gate')hot.label=fp&&gs.opening?gatePassage(null):gateCue(true);
      if(hot.k==='globe')hot.label='地球仪 · 选去处';
      return hot;
    }
    if(id===F.nightLamp.id){
      const i=F.nightLamp.room;
      return {k:'switch',bedside:true,i,label:lightOn(i)?'床头灯 · 关卧室灯':'床头灯 · 开卧室灯'};
    }
    if (id >= F.SW_PK && id < F.SW_PK + F.ROOMS.length) { const i = id - F.SW_PK, r = F.ROOMS[i]; return { k: 'switch', i, label: r.nm+(lightOn(i)?' · 关灯':' · 开灯') }; }

    if (id >= PK.deco && id < PK.deco + 6) { const i = id - PK.deco, d = (E().isleDeco || [])[i]; if (['bench', 'swing', 'hay'].includes(d)) return { k: 'deco', i, id: d, label: { bench: '长椅：坐一会儿', swing: '秋千：荡一荡', hay: '干草垛：趴一会儿' }[d] }; return null; }
    const pr = coatPart(id)||props().find((q) => q.id === id); return pr ? { k: 'prop', pr, label: propLabel(pr) } : null;
  }
  function fpPick(x,y,hover=false,ray=null){
    try{
      if(!glOK)return -1;
      const k=fpK(),opts=fpOpts({pickAt:[x/k,y/k],hover});
      if(ray)opts.fp=ray;
      return g3.draw(lastScenes,opts);
    }catch(e){return -1;}
  }
  // 悬停与按下按键共用实际站位、楼层和游泳限制，杜绝隔空拿取、楼下开楼上灯。
  function fpRange(h) {
    if (!h) return '';
    const q = fp.q, D = PP.DEST;
    const far = (u,v,d=REACH) => Math.hypot(q.u-u,q.v-v)>d;
    const onFloor = lv => !Number.isFinite(Z[lv]) || Math.abs(q.z-Z[lv])<8;
    const tooFar = '够不着，走到跟前再用';
    const by = (at,lv) => at && (far(at[0],at[1]) || !onFloor(lv)) ? tooFar : '';
    switch(h.k) {
      case 'prop':{
        const {room,at}=h.pr,r=RM[room];
        if(r&&at&&F.inRoom(r,at[0],at[1],.2)&&!F.inRoom(r,q.u,q.v,-.12))return '先走进'+r.nm;
        // 同桌六席的最远一排不能隔着整张餐桌量到地图标记。
        const seat=h.pr.id===143&&PP.HEARTH?.diningSeat?.(h.pr,q)?.seat;
        return by(seat?[seat.u,seat.v]:at,at[2]);
      }
      case 'mist':{
        if(destId()||!h.target||Math.abs(q.z-PP.RAVINE.home.z)>3.55)return tooFar;
        const [x,y]=h.target;
        return far(x,y,h.key==='keeper'?3.6:h.key==='bed'?2.35:2.01)?tooFar:'';
      }
      case 'mail': return by(F.mailStand(),1);

      case 'tap': return by(F.tapStand(),1);
      case 'balloon': return far(F.BALLOON.u,F.BALLOON.v,REACH+1) || !onFloor(1) ? tooFar : '';
      case 'deco': return by(SLOTS[h.i],1);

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
      case 'lmk': return !workshopPath(destId(),fp?.q)&&far(D.landmark(destId()).u,D.landmark(destId()).v,8.5) ? '走到当地工坊附近再了解' : '';
      case 'resident':{
        const a=h.id===destId() && D.wildPositions(h.id).find(p=>p.pk===h.pk);
        return !a||far(a.u,a.v,8)||Math.abs(q.z-D.surfZ(h.id,a.u,a.v))>10?'靠近些，别惊动它':'';
      }
      case 'tackle': {
        const s=destId()==='brook'&&PP.BROOK?.box;
        return !s||s.pk!==h.pk||fp.air||fp.swim||far(s.u,s.v,3.76)||Math.abs(q.z-s.z)>3.4?'走进听瀑亭再打开鱼饵箱':'';
      }
      case 'harbor': {
        if(h.pk===7422)return destId()==='metro'?'':'回到维洛拉港查看补给艇';
        const s=destId()==='metro'?addressInPort(h.pk):PP.TOWNLIFE?.find(h.pk);
        if(!s||fp.air||fp.swim||far(s.u,s.v,3.95)||Math.abs(q.z-(s.z??PP.METRO3D.walkZ(s.u,s.v)))>3.5)return h.pk===7420?'登上暮星号，走到船头驾驶台':h.pk===7421?'走到塞壬之螺跟前':'靠近一些再交谈';
        if(s.room&&s.home&&PP.QUARTER.within(q.u,q.v)!==s)return '进屋后再靠近工作台';
        if(s.room&&!s.home&&PP.METRO3D.room(q.u,q.v)!==s.room)return '请从门口进店';
        return '';
      }
      case 'field': {
        const s=h.site;
        if(h.id!==destId()||!PP.FIELDWORK?.via(s)||h.pk!==s.pk||s.id!==h.id||fp.air||fp.glide)return tooFar;
        if(fp.swim&&!['lake','sea','beach'].includes(s.id))return '先游回岸边';
        const z=D.surfZ(s.id,s.u,s.v);
        const dz=q.z-z,dist=fp.swim?3.039:3.394;
        if(far(s.u,s.v,dist)||Math.abs(dz)>3.72)return '到'+s.nm+'旁再试';
        return '';
      }
      case 'country': {
        const s=h.site;
        if(h.viaSieve&&h.id==='farm'&&destId()==='farm'&&s===PP.COUNTRY.byPk('farm',7103)&&!fp.air&&!fp.swim)return '';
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
        return !f||far(f.u,f.v)||Math.abs(q.z+eyeAbove()-f.z)>7 ? tooFar : '';
      }
      case 'switch': {
        if(h.bedside){
          const r=F.ROOMS[h.i];
          return !onFloor(r.lv)||!F.inRoom(r,q.u,q.v,-.12)||far(...F.nightLamp.at)?'走到床头灯旁再按':'';
        }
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
      case 'shrine': return F.SHRINE && far(F.SHRINE.u+1.3,F.SHRINE.v,REACH+3) ? '走近林间小龛' : '';
      case 'lift': return liftApproach(h.lv)?'':'请站在吊篮正前方的木台边';
      default: return '';
    }
  }
  // 相机静止时居民和伙伴仍会走动。只复查正在显示的一个目标，不逐帧重画拾取图。
  function aimActor(h){
    if(h?.k==='resident')return PP.DEST.wildPositions(h.id).find(a=>a.pk===h.pk);
    if(h?.k==='harbor')return PP.TOWNLIFE?.find(h.pk);
    return null;
  }
  function aimUpdate(now,cur,x0,y0,w,h){
    const x=cur?cur[0]:w/2,y=cur?cur[1]:h/2,p=fp.q;
    const invalid=q=>{
      const dx=q.x-x,dy=q.y-y;
      return q.dest!==destId()||q.w!==w||q.h!==h||!!cur!==q.pointer||dx*dx+dy*dy>24*24||
        Math.abs(q.yaw-fp.yaw)>.105||Math.abs(q.pitch-fp.pitch)>.105||
        Math.abs(p.z-q.z)>.72||(p.u-q.u)**2+(p.v-q.v)**2>.34**2||q.swim!==!!fp.swim||q.under!==!!fp.under;
    };
    const clear=()=>{fp.aim=fp.aimAt=fp.aimView=fp.aimChart=null;fp.aimGate=false;};
    const shown=fp.aimView;
    let interval=132,departed=false;
    if(shown){
      if(!fp.aim||invalid(shown)||now-shown.accepted>(shown.actor?240:500)||shown.pet&&aimPet(x0+x,y0+y)!==shown.pet)clear();
      else if(shown.actor){
        const a=aimActor(shown.actor),drift=a?Math.hypot(a.u-shown.au,a.v-shown.av):Infinity;
        if(!a||drift>.16||Math.abs((a.z??0)-shown.az)>.45){departed=true;clear();}
        // 仅视线内确实在走的目标提高复查频率，不给静止建筑和普通漫游增加查询。
        else if(drift>.018)interval=66;
      }
    }
    const accept=(id,query)=>{
      const hh=liftTarget(x,y,id),po=aimPet(x0+x,y0+y);
      const canUse=hh && (!fp.swim || hh.k==='field'||hh.k==='harbor'&&hh.pk===7422) && !fpRange(hh);
      const spot=!fp.swim&&!po&&!hh&&!fp.fish&&destId()&&castAt(x,y);
      // 负载高时允许静止相机继续等门与器具，不能把旧画面里的走动角色当成当前命中。
      const a=canUse&&!po&&!fp.fish&&(hh.k==='resident'?hh.a:aimActor(hh));
      const mobile=!!(a&&(hh.k==='resident'||a.worker));
      if(now-query.time>200&&(mobile||canUse&&hh.k==='harbor'&&hh.pk===7422)){
        if(!mobile||!fp.aimView||fp.aimView.actor?.pk!==hh.pk)clear();
        return;
      }
      query.accepted=now;
      fp.aim=fp.fish?PP.ANGLING.phrase(fp.fish)+' · 收竿':po?(po.d.name||'小伙伴')+' · 摸摸 / 喂食':canUse?hh.label:spot?(spot.ice?'凿孔冰钓':'水边垂钓'):null;
      fp.aimGate=!!(canUse&&!po&&!fp.fish&&(hh.k==='gate'||hh.k==='dgate'));
      if(fp.aim&&canUse&&hh.k==='country'&&!po&&!fp.fish)query.waiting=hh.waiting;
      fp.aimAt=cur;
      fp.aimView=fp.aim?query:null;
      if(!fp.aim||fp.fish)return;
      if(po){query.pet=po;return;}
      if(mobile){
        query.actor={k:hh.k,id:hh.id,pk:hh.pk};query.au=a.u;query.av=a.v;query.az=a.z??0;
      }
    };
    if(fp.waitPick){
      const query=fp.waitPick;
      // 丢弃过期结果，包括菜单接管、原地转头、游出水面以及切换窗口后的旧坐标。
      if(departed||fp.aimT!==query.time||invalid(query)||now-query.time>500){
        g3.cancelHover();clear();
      }else{
        const id=g3.readHover();
        if(id==null)return;
        accept(id,query);
      }
      fp.waitPick=null;
    }
    if(now-fp.aimT<interval)return;
    fp.aimT=now;
    const query={x,y,w,h,dest:destId(),yaw:fp.yaw,pitch:fp.pitch,pointer:!!cur,
      u:p.u,v:p.v,z:p.z,swim:!!fp.swim,under:!!fp.under,time:now};
    const id=fpPick(x,y,!!g3.readHover);
    if(id==null&&g3.readHover)fp.waitPick=query;
    else accept(id,query);
  }
  function facingDoor(){
    if(!fp||fp.auto||fp.lift||fp.work||fp.fish||fp.swim||fp.hearth)return false;
    const frame=portalFrame(destId()),q=fp.q;
    if(Math.abs(q.u-frame.u)>3.6||Math.abs(q.v-frame.v)>3.6||Math.abs(q.z-frame.z)>1.55)return false;
    const {depth,side}=portalLocal(q,frame);
    if(depth>-.025||depth< -3.45||Math.abs(side)>1.015)return false;
    const ahead=Math.cos(fp.yaw)*frame.nx+Math.sin(fp.yaw)*frame.ny;
    return ahead>.847&&Math.abs(side-depth*(Math.sin(fp.yaw)*frame.nx-Math.cos(fp.yaw)*frame.ny)/ahead)<1.19;
  }
  function aimChip(ctx,x0,y0,w,h,shareHints,prompt=fp,follow=false,observing=false){
    if(bigMap||fpMenu||fp._vmPose?.wk||(fp.work&&performance.now()-fp.work.t0<fp.work.dur))return;
    if(fp.stair||fp.auto?.spring){
      // 正在涉水时只保留当前可用的按键。特别是扶岸后半段，不能再次显示 E 上岸。
      const label=fp.stair?'停止上岸':fp.swim?'停止下潜':'停止涉水';
      PP.ROAM_SETTINGS.prompt(ctx,x0,y0,w,h,{label,key:'Esc',settled:true,expanded:S().fpKeysHide===false&&shareHints});
      return true;
    }
    if(!fp.auto&&!fp.mapGoal&&tideTrip?.facing()){
      fp.tideButton=PP.TIDE_TICKET.platform(ctx,x0,y0,w,h,shareHints&&S().fpKeysHide===false,
        !lookOn()&&fp.mx!=null?[fp.mx,fp.my]:null);
      return true;
    }
    if(fp.wood&&!fp.swim&&!destId()){
      const ready=atStove();
      const label=fp.auto?'抱柴去地窖   ·   Esc 放回':(ready?'把干柴送进炉膛':'走去地窖石炉')+'   ·   Esc 放回';
      PP.ROAM_SETTINGS.prompt(ctx,x0,y0,w,h,{label,key:fp.auto?'':'E',settled:true,expanded:S().fpKeysHide===false&&shareHints});
      return true;
    }
    if(!fp.fish&&visibleSpeech())return;
    // 行走指引与这一次路程同生同止。到站、取消、改道后不会遗留一条计时通知。
    if(fp.auto?.hint&&!fp.swim&&!fp.fish&&!fp.cup){
      PP.ROAM_SETTINGS.prompt(ctx,x0,y0,w,h,{label:fp.auto.hint+' · 方向键停下',key:'',settled:true,expanded:S().fpKeysHide===false&&shareHints});
      return true;
    }
    if(!fp.work&&!fp.fish&&!fp.swim&&!fp.cup&&workshopAt(destId())?.grasp?.(destId(),fp.q))return true;
    const stop=fp.countryArrival;
    if(stop){
      const dt=performance.now()-stop.at;
      if(dt>2200||dt<0||stop.id!==destId()||prompt.aim||fp.swim||fp.fish||fp.auto||fp.mapGoal||
        Math.hypot(stop.u-fp.q.u,stop.v-fp.q.v)>.2||Math.cos(fp.yaw-stop.yaw)<.988||Math.abs(stop.pitch-fp.pitch)>.134){
        fp.countryArrival=null;
      }else if(dt>223){
        PP.ROAM_SETTINGS.prompt(ctx,x0,y0,w,h,{label:stop.name,key:'',settled:true,expanded:S().fpKeysHide===false&&shareHints});
        return true;
      }
    }
    if(!fp.fish&&!fp.swim&&(prompt.aimGate&&prompt.aim||!prompt.aim&&facingDoor())){
      const home=!!destId(),open=home?gs.dOpening:gs.opening;
      const key=open?'W':prompt.aimGate&&prompt.aimAt&&w>=428?'单击 / E':'E';
      const label=open?gatePassage(destId()):home?'推门回家':gateCue(false);
      PP.ROAM_SETTINGS.prompt(ctx,x0,y0,w,h,{label,key,settled:true,expanded:S().fpKeysHide===false&&shareHints});
      return true;
    }
    const shore=fp.swim&&fp.atPond&&!destId();
    if(fp.swim&&!shore&&!destId()&&!fp.beacon&&!prompt.aim&&S().fpKeysHide!==false&&performance.now()<fp.springHint){
      PP.ROAM_SETTINGS.prompt(ctx,x0,y0,w,h,{label:'空格上浮，C 下潜，松手悬停',key:'',settled:true});
      return true;
    }
    const cup=fp.cup,cj=cup&&PP.COFFEE?.drinks[cup.drink];
    const shoreHelp=fp.swim&&destId()&&fp.bank&&S().fpKeysHide!==false;
    const guide=shoreHelp?(!fp.bank.path?'正在找岸':fp.keys.has('pilot')?'跟游中 · 松开停下':'按住跟游上岸'):'';
    const next=!prompt.aimAt&&manualCoffee();
    const label=next?.label||guide||(fp.fish?PP.ANGLING.phrase(fp.fish):shore?'从池口上岸':prompt.aim||(cj?cj.name+' · '+PP.COFFEE.serveTime(cup)+' · 还剩 '+cup.sips+' 口':null));
    if(!label)return;
    const sip=!fp.fish&&!prompt.aim&&!!cj,mouse=prompt.aimAt && !shore&&!guide&&!sip&&!fp.fish;
    const waiting=prompt===fp&&prompt.aim&&fp.aimView?.waiting&&!next&&!fp.fish&&!shore;
    const key=guide?'I':waiting||fp.fish&&['nibble','fly','come','flee','wait'].includes(fp.fish.ph)?'':sip?'J':mouse?'单击':'E';
    PP.ROAM_SETTINGS.prompt(ctx,x0,y0,w,h,{label,key,settled:false,mouse:mouse&&!cup?prompt.aimAt:null,
      cup:!!cup,bite:fp.fish?.ph==='bite',expanded:S().fpKeysHide===false&&shareHints,follow,observing});
    return true;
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
    const head=q.z+Math.max(.41,eyeAbove()-.137),n=Math.ceil(d/.18);
    for(let i=1;i<n;i++){
      const a=i/n, h=head*(1-a)+(z+.38)*a;
      if(columnSolid(q.u+(u-q.u)*a,q.v+(v-q.v)*a,h-.07,h+.08))return false;
    }
    return true;
  }
  function openWater(scene,u,v,z,ice=false,pad=.32){
    if(scene==='home') {
      if(!PP.CITY?.inPond(u,v,-pad))return false;
    }else{
      const D=PP.DEST,B=D.B[scene];if(!B||B.wl==null||!D.inside(u,v,pad+.16,scene))return false;
      if(B.wet && (!B.wet(u,v)||(!B.special&&!B.wet(Math.floor(u)+.5,Math.floor(v)+.5))))return false;
      if(!(D.depth(scene,u,v)>=(ice?.68:.42)))return false;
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
    let near=null;
    const test=(u,v)=>{
      if(!validCast(scene,u,v,z,ice))return null;
      const site={scene,kind,u,v,z,ice};
      if(!assist)return site;
      fishLimit(site);
      if(PP.FISHDEX.pool(kind,scene,site).some(([f])=>PP.FISHERY.animal(f)))return site;
      // 仍给出最先瞄准处的生境提示。精确点选不会吸附到另一处水洼。
      near||=site;
      return null;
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
    return near;
  }
  // 按真实体素最浅处给转身留出余量。着手抛竿时刻一张小表，游动时沿矢量采样，
  // 避免在每帧动画里反复扫地形。第一处实心面以下即使还通水也不能从上面咬钩。
  function castingRoom(V,u,v,z,r){
    if(!V)return 0;
    const left=Math.floor((u-r-V.u0)/VX),right=Math.floor((u+r-V.u0)/VX);
    const north=Math.floor((v-r-V.v0)/VX),south=Math.floor((v+r-V.v0)/VX);
    if(left<0||north<0||right>=V.nx||south>=V.ny)return 0;
    const k=Math.min(V.nz-1,Math.floor((z-.001-V.z0)/VZ));
    let bottom=Math.max(0,k-48);
    for(let y=north;y<=south;y++)for(let x=left;x<=right;x++){
      const dx=Math.max(0,Math.abs(V.u0+(x+.5)*VX-u)-VX*.5);
      const dy=Math.max(0,Math.abs(V.v0+(y+.5)*VX-v)-VX*.5);
      if(dx*dx+dy*dy>r*r)continue;
      for(let i=k;i>=bottom;i--){
        if(V.g[(i*V.ny+y)*V.nx+x]!==1)continue;
        if(i===k)return 0;
        bottom=i+1;break;
      }
    }
    return Math.max(0,z-(V.z0+bottom*VZ));
  }
  function fishLimit(site){
    const V=voxels(),{u,v,z}=site,band=[];
    if(site.ice||site.sweep)return;
    // 实际可见长度由图鉴的身长决定，不能因为水浅就缩小同一条鱼的模型。
    for(let i=0;i<=14;i++){
      const d=castingRoom(V,u,v,z,.16+.16*i);
      band.push(d);
      if(d<.21)break;
    }
    site.clearDepth=band[0];site.sweep=band;
  }
  function shoal(f){
    f.school=f.body;
    if(f.ice||!PP.FISHERY.animal(f.sp)){f.lane=null;return;}
    // 模型含尾鳍，AQUA.bitePose 的摆幅上限为 .139。让鱼沿深水通路接近鱼漂，
    // 不在悬崖、柱脚或鱼竿下方绕满一个圆。
    const V=voxels();
    if(!V){f.lane=null;return;}
    const a=Math.random()*Math.PI*2,z=f.z;
    const {r,down,up}=F.aquaBounds(f.sp.id,f.len,.14,.186);
    const near=f.u,far=f.v;
    const first=castingRoom(V,near,far,z,r);
    const minDepth=up+down;
    let best=null;
    for(let j=0;j<16;j++){
      const yaw=a+j*2.39996323,c=Math.cos(yaw),s=Math.sin(yaw),heights=[first];
      const step=.149;
      let score=0;
      for(let i=1;i<=34;i++){
        const x=near-c*i*step,y=far-s*i*step;
        if(!waterAt(x,y))break;
        const d=castingRoom(V,x,y,z,r+.018);
        if(d<minDepth||f.scene!=='home'&&PP.DEST.depth(f.scene,x,y)<minDepth)break;
        heights.push(d);score+=.94+.214*Math.min(3,d);
      }
      if(!best||score>best.score)best={score,step,c,s,yaw,heights};
      if(score>47&&j>=3)break;
    }
    const count=best.heights.length-1;
    // 每段按相邻两侧也能容下鱼体的高度取平滑包络。转身和扯线仍在同一条通道内。
    const curve=best.heights.map((d,i,h)=>Math.min(d,h[i-1]??d,h[i+1]??d)-down);
    for(let i=1;i<curve.length;i++)curve[i]=Math.min(curve[i],curve[i-1]+.12);
    for(let i=count-1;i>=0;i--)curve[i]=Math.min(curve[i],curve[i+1]+.12);
    f.lane={...best,up,down,curve,length:count*best.step};
    f.from=[near-best.c*f.lane.length,far-best.s*f.lane.length];
  }
  // 拍下的尺寸、变体和去向只属于这一竿。选饵弹窗、桌宠和第一人称沿用同一端的实际渔获。
  function catchCard(ctx,x0,y0,w,h,now) {
    const c=fp.catchShow;
    if(!c)return false;
    const age=now-c.t;
    if(age>=3000){fp.catchShow=null;return false;}
    if(bigMap||fpMenu||fp.swim||fp.fish||fp.work?.site)return false;
    const enter=1-Math.pow(1-U.clamp(age/260,0,1),3),exit=U.clamp((age-2670)/330,0,1);
    const width=370,height=112;
    // 宽窗让开准星和钓线。窄窗放到地图下方，保持同一个真实鱼体并让动效沿最近的一边退出。
    const scale=Math.min(1.22,Math.max(.94,h/683),(w-18)/width,(h-18)/height);
    if(scale<=0)return false;
    const side=w>width*scale*1.76;
    const x=x0+(side?w-width*scale-12:(w-width*scale)/2);
    const bottom=Math.max(8,h-height*scale-Math.min(48,h*.098));
    const offset=G.save.settings.reduceMotion?0:(side?-1:1)*((1-enter)*10+exit*6);
    const y=y0+(side?Math.min(20,h*.04):bottom)+offset;
    ctx.save();
    try{
      ctx.translate(x,y);ctx.scale(scale,scale);ctx.globalAlpha*=enter*(1-exit);
      ctx.shadowColor='#142b4044';ctx.shadowBlur=14;ctx.shadowOffsetY=4;
      ctx.fillStyle='#fbf8ef';mapRound(ctx,0,0,width,height,13);ctx.fill();ctx.clip();
      ctx.shadowColor='transparent';ctx.shadowBlur=ctx.shadowOffsetY=0;
      PP.FISHDEX.catchInk(ctx,c,age);
      const tag=PP.FISHDEX.catchMark(c);
      if(!c.font){
        const style=getComputedStyle(document.documentElement);
        c.font={heading:style.getPropertyValue('--story-title').trim()||'"STKaiti","KaiTi",serif',
          body:style.getPropertyValue('--story-text').trim()||'"PingFang SC","Microsoft YaHei",sans-serif'};
      }
      ctx.textBaseline='middle';ctx.textAlign='left';
      const body=n=>'400 '+n+'px '+c.font.body;
      ctx.font=body(14);ctx.fillStyle='#476578';
      ctx.fillText(c.water+' · '+c.rare,158,21,tag?118:194);
      if(tag){
        ctx.textAlign='right';ctx.fillStyle='#aa4837';
        ctx.fillText(tag,352,21,75);ctx.textAlign='left';
      }
      ctx.font='400 25px '+c.font.heading;ctx.fillStyle='#23394a';ctx.fillText(c.name,157,48,113);
      ctx.textAlign='right';ctx.font=body(16);ctx.fillStyle='#375a70';
      ctx.fillText(c.size+' 厘米',352,49,76);ctx.textAlign='left';
      ctx.font=body(15);ctx.fillStyle='#375a70';
      const words=c.reward.split(' · '),lines=[];
      for(const word of words){
        const i=lines.length-1;
        if(i<0||ctx.measureText(lines[i]+' · '+word).width>195)lines.push(word);
        else lines[i]+=' · '+word;
      }
      if(lines.length>2)lines.splice(1,lines.length-1,lines.slice(1).join(' · '));
      lines.forEach((line,i)=>ctx.fillText(line,158,lines.length===1?83:75+i*19,195));
    }finally{ctx.restore();}
    return true;
  }
  function withdrawRod(){
    if(!fp?.fish)return;
    const frame=fp._floatView;
    if(fp._rodCover?.line===fp.fish){
      fp._rodCover.off=performance.now();
      fp._rodCover.start=fp._rodCover.strength;
    }
    if(frame?.last>0&&fpDist()>=.5&&!fp.orbit){
      if(frame.off==null){frame.off=performance.now();frame.strength=frame.last;}
    }
    else fp._floatView=null;
    fp.fish.closed=true;fp.fish=null;
    if(fp.p?.tool?.k==='rod')fp.p.tool=null;
  }
  function reelBlocked(){
    return !!(sphere()||travelling()||document.hidden||bigMap||fpMenu||uiOpen()||document.querySelector('.souvenir-book'));
  }
  function fpFish(spot) {
    if(!fp)return;
    const f=fp.fish,now=performance.now(),p=fp.p,A=PP.ANGLING;
    if(f){
      if(reelBlocked())return;
      // 地图/书页刚关、第一帧尚未绘制时也能立即收竿。
      A.blockReel(f,now,false);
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
    fishLimit(site);
    fp.bankTip?.();fp.bankTip=null;
    A.choose(site,bait=>{
      if(fp!==current||fp.fish||fp.swim||fp.air||(destId()||'home')!==site.scene)return;
      if(!validCast(site.scene,site.u,site.v,site.z,site.ice)){PP.ui.toast('落点被挡住了，重新瞄准吧');return;}
      const now=performance.now(),line=A.start(site,bait,now);if(!line)return;
      fp.auto=null;fp.pose=null;fp.catchShow=null;line.firstPerson=true;fp.fish=line;shoal(line);fp.p.tool={k:'rod',t0:now};
      fp._floatView=fp.orbit||S().worldHigh?null:{line,u:fp.q.u,v:fp.q.v,yaw:fp.yaw,pitch:fp.pitch};
    });
    popCheck();
  }
  function fishTick(now){
    const f=fp?.fish;if(!f)return;
    if(fp.swim||fp.air||fp.glide||(destId()||'home')!==f.scene||!clearCast(f.u,f.v,f.z,f.ice)){
      withdrawRod();PP.ui.toast('鱼线已收好',1.2);return;
    }
    PP.ANGLING.tick(f,now,line=>ripple(line.u,line.v),reelBlocked());
    if(f.closed)withdrawRod();
    else if(f.school!==f.body)shoal(f);
  }
  // 试饵、追钩和逃逸沿同一条已查通的水道。鱼离竿时先掉头，再沿原路返回。
  function fishBite(now){
    const f=fp?.fish;
    if(!f?.sp||!f.lane||!['come','nibble','bite','flee'].includes(f.ph))return null;
    const {length,curve,c,s,yaw,step,up}=f.lane;
    const ease=t=>t*t*(3-2*t);
    const run=f.ph==='flee',bite=f.ph==='bite',show=f.ph==='come';
    const t=run?U.clamp((now-f.fleeT)/2200,0,1):show?U.clamp((f.arrive-now)/Math.max(1,f.arrive-f.come),0,1):0;
    const travel=run?ease(U.clamp((t-.094)/.906,0,1)):ease(t);
    const dart=f.ph==='nibble'?Math.max(0,Math.sin((now-f.nibT)/140))*.227:0;
    const nose=Math.min(length*.518,f.len*.45+.028);
    const loiter=(show||bite||run?0:.242+.065*Math.sin(.003*now)-dart);
    const dist=Math.min(length,nose+loiter+(length-nose)*travel);
    const at=dist/step,i=Math.min(curve.length-1,Math.floor(at));
    const limit=curve[i]+((curve[i+1]??curve[i])-curve[i])*(at-i);
    const depth=Math.min(limit,Math.max(up,.49+.326*f.len+(bite?.181+.08*Math.sin(now*.014):0)+1.317*travel));
    return {id:f.sp.id,u:f.u-c*dist,v:f.v-s*dist,z:f.z-depth,len:f.len,
      yaw:yaw+(run?Math.PI*ease(Math.min(1,t/.13)):.065*Math.sin(.0031*now)),wag:bite||run?.41:.18,pitch:bite?-.172:0};
  }
  function nativeBite(now){return fishBite(now);}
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
  // 关闭按钮独立于 .sp，数字键和方向键仍只操作列表。
  function slipTitle(el){
    const head=el.querySelector('.sp-head');
    el.setAttribute('role','dialog');
    el.setAttribute('aria-label',head.querySelector('b').textContent);
    const close=document.createElement('button');
    close.type='button';close.className='sp-close';close.textContent='×';
    close.setAttribute('aria-label','关闭');close.title='关闭 · Esc';
    close.addEventListener('click',ev=>{ev.stopPropagation();PP.hud?.close();});
    head.append(close);
  }
  function itemMark(id){return PP.expeditionUI?.stampItem(id)||'';}
  function foodPop(o, x, y, self) {
    const I = PP.econ.ITEMS, e = E(), fs = FOODS().slice(0, 6);
    if (self && !fs.length) { PP.ui.toast('背包里没有吃的（商店能买零食，传送门能去菜园）', 2); return; }
    const el = document.createElement('div'); el.className = 'seedpick';
    el.innerHTML = `<div class="sp-head"><b>${self ? '吃点什么？' : esc(o.d.name || '小伙伴')}</b></div><div class="sp-list">${self ? '' : `<button class="sp" data-a="pat">${itemMark('pat')}<b>摸摸它</b></button>`}${fs.map((k) => `<button class="sp" data-a="feed" data-k="${k}">${itemMark(k)}<b>${self ? '' : '喂它'}${I[k].name}</b><small>还有 ${e.bag[k]}</small></button>`).join('')}${!self && !fs.length ? '<div class="muted">背包里没有吃的</div>' : ''}</div>`;
    PP.expeditionUI?.fillArt(el);
    slipTitle(el);
    el.addEventListener('click', (ev) => { const b = ev.target.closest('button.sp'); if (!b) return; PP.hud && PP.hud.close();
      if (b.dataset.a === 'pat') {
        o.run('petted', PP.ACTIONS.petted);
        PP.PET3DM?.respond?.(o,fp?.q,bodyHits);
        if (PP.quest && !o.d.wild) PP.quest.on('pat',{pet:o,place:destId()||'castle'});
      } else PP.econ.feedItem(o, b.dataset.k); });
    if (PP.hud) PP.hud.pop(el, { x, y }); popCheck();
  }
  /* 光晕和逆光（0.31）：会发光的东西（码头灯笼、楼梯门灯笼、开着的屋里灯、地窖石炉）在画面上叠一圈柔和的光（看得见才画，用体素视线判断），夜里更亮；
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
  // 光晕在三维场景之后叠加。楼板只有一层体素，沿高度每步 0.7 Z 的抽样会跳过它。
  // 逐个走过射线实际穿过的格子，末端给灯罩少量余地。水面本身没有实体体素。
  function glowClear(V,eye,u,v,z,home){
    const [a,b,h]=eye,dx=u-a,dy=v-b,dz=z-h;
    const length=Math.hypot(dx,dy,dz/ZK3);
    if(length<.08)return false;
    const end=1-Math.min(.21,.27/length);
    if(home&&Math.abs(dz)>.001){
      for(let j=1;j<Z.length;j++){
        const t=(Z[j]-h)/dz;
        if(t>.001&&t<end&&F.floorAt(j,a+t*dx,b+t*dy))return false;
      }
    }
    if(!V)return false;
    const {nx,ny,nz,g}=V;
    const x=(a-V.u0)/VX,y=(b-V.v0)/VX,r=(h-V.z0)/VZ;
    let i=Math.floor(x),j=Math.floor(y),k=Math.floor(r);
    const sx=Math.sign(dx),sy=Math.sign(dy),sz=Math.sign(dz);
    const ax=sx?VX/Math.abs(dx):Infinity,ay=sy?VX/Math.abs(dy):Infinity,az=sz?VZ/Math.abs(dz):Infinity;
    let tx=sx?ax*(sx>0?i+1-x:x-i):Infinity;
    let ty=sy?ay*(sy>0?j+1-y:y-j):Infinity;
    let tz=sz?az*(sz>0?k+1-r:r-k):Infinity;
    while(true){
      const t=Math.min(tx,ty,tz);
      if(!(t<end))return true;
      if(tx<=t){i+=sx;tx+=ax;}
      if(ty<=t){j+=sy;ty+=ay;}
      if(tz<=t){k+=sz;tz+=az;}
      if(i>=0&&j>=0&&k>=0&&i<nx&&j<ny&&k<nz&&g[(k*ny+j)*nx+i]===1)return false;
    }
  }
  // 使用已经提交的居民和宠物位置，避免为了检查光晕再次推进路人的步态和避让。
  function glowBodies(id,cam){
    const rows=[];
    function block(u,v,z,r,h){
      if(Number.isFinite(u+v+z+r+h)&&r>0&&h>0)rows.push(u,v,z,r,h);
    }
    const f=fp._hero?.frame;
    if(f?.rig&&PP.EQUIPMENT?.world){
      const s=f.rig.style.scale;
      const add=(p,r,h)=>{if(p)block(...PP.EQUIPMENT.world(f,p),r*s/ZK3,h*s);};
      const center=(a,b)=>[(a[0]+b[0])*.5,(a[1]+b[1])*.5,(a[2]+b[2])*.5];
      if(cam.third)add(f.head,1.061,.971);
      if(f.shoulders&&f.hips){
        const chest=center(f.shoulders[0],f.shoulders[1]),hips=center(f.hips[0],f.hips[1]);
        add(chest,.796,.663);add(center(chest,hips),.75,1.016);add(hips,.69,.71);
      }
      for(const p of f.fore||[])add(p,.286,.296);
    }
    if(id){
      if(id==='metro')for(const p of PP.METRO3D?.traffic?.()||[])block(p.u,p.v,p.z+3.747,.787,3.768);
      for(const p of PP.TOWNLIFE?.visible?.(id)||[])block(p.u,p.v,p.z+3.67,.773,3.728);
      for(const p of PP.DEST?.wildPositions?.(id)||[]){
        const h=p.height||3;
        block(p.u,p.v,PP.DEST.surfZ(id,p.u,p.v)+h*.49,h*.229,h*.568);
      }
    }else for(const p of G.pets){
      if(!p._3d||p===fp.p||p._insideLens)continue;
      const q=p.isleSpot||p.ip,h=companions.height(p);
      if(q)block(q.u,q.v,(q.z??Z[q.lv||1])+h*.49,h*.229,h*.568);
    }
    return rows;
  }
  // 和椭球求交。只要人物不在眼睛与灯芯之间，就不能误遮身前的灯。
  function glowBehind(rows,eye,u,v,z){
    const [x,y,h]=eye,dx=u-x,dy=v-y,dz=z-h;
    for(let i=0;i<rows.length;i+=5){
      const r=rows[i+3],k=r/rows[i+4],du=rows[i]-x,dv=rows[i+1]-y,dw=(rows[i+2]-h)*k,b=dz*k;
      const t=(du*dx+dv*dy+dw*b)/(dx*dx+dy*dy+b*b);
      if(t>0&&t<1&&(du-t*dx)**2+(dv-t*dy)**2+(dw-t*b)**2<r*r)return true;
    }
    return false;
  }
  function fpGlow(ctx, x0, y0, w, h, now, cam, cyw, syw, cp, sp, f, lo) {
    const V = voxels(), ph = phase(), nightK = lo.cave || ph === 'night' ? 1 : ph === 'dusk' || ph === 'dawn' ? 0.6 : 0.18;
    const P = (u, v, z) => { const mx = (u - cam.eye[0]) * 2.83, my = (v - cam.eye[1]) * 2.83, mz = (z - cam.eye[2]) * 1.155, rx = -mx * syw + my * cyw, fw = mx * cyw + my * syw, u2 = mz * cp - fw * sp, f2 = mz * sp + fw * cp; return f2 < 1 ? null : [x0 + w / 2 + (rx * f / (w / h)) / f2 * (w / 2), y0 + h / 2 - (u2 * f) / f2 * (h / 2), f2]; };
    const seen = (u, v, z) => { if (!V) return true; const du = u - cam.eye[0], dv = v - cam.eye[1], dz = z - cam.eye[2], d = Math.hypot(du, dv, dz / 2.45), n = Math.ceil(d / 0.3); for (let i = 2; i < n - 2; i++) { const k = i / n; if (vAt(V, cam.eye[0] + du * k, cam.eye[1] + dv * k, cam.eye[2] + dz * k)) return false; } return true; };
    if(lo.immersed)waterMotes(ctx,x0,y0,w,h,now,cam,P,seen,V);
    const id = destId(), K = lightK, key = id ? id+lampMask() : K.map((k) => (k > 0.5 ? 1 : 0)).join('');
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
      F.lightBoxes().forEach((b, i) => { if (K[i] > 0.5 && b.lampZ!=null) { const c2 = b.a; glowPts.push([c2[0], c2[1], b.lampZ, [255, 220, 160], 1.1]); } });
      const st = F.RM.store; if (st && st.c) { const a = st.deg * Math.PI / 180, fu = st.c[0] + Math.cos(a) * 3.2, fv = st.c[1] + Math.sin(a) * 3.2; glowPts.push([fu, fv, Z[1] + 1.5, [255, 150, 70], 1.2]); } } }
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; const S0 = Math.min(w, h);
    // 实体灯芯与落在路上的光始终存在。过门后只让镜头上的光晕柔和浮现，停在门槛也会恢复。
    const adapt=fp._gateLens==null?1:U.clamp((now-fp._gateLens)/210,0,1);
    const lens=adapt*adapt*(3-2*adapt);
    let silhouettes;
    for (const [u, v, z, col, pw, under] of glowPts) { const q = P(u, v, z); if (!q || q[2] > 260) continue; if (q[0] < x0 - 80 || q[0] > x0 + w + 80 || q[1] < y0 - 80 || q[1] > y0 + h + 80) continue; if(!glowClear(V,cam.eye,u,v,z,!id))continue;
      silhouettes??=glowBodies(id,cam);
      if(glowBehind(silhouettes,cam.eye,u,v,z))continue;
      const dist = q[2] / 2.83, R2 = U.clamp(S0 * 0.9 / (dist + 4), 6, S0 * 0.22) * pw, al = (under ? .067+.412*U.clamp((dist-2)/7,0,1) : (0.18 + 0.5 * nightK)*lens) * pw; const gr = ctx.createRadialGradient(q[0], q[1], 0, q[0], q[1], R2);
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
  /* 林间小龛。三炷香共燃半小时。心愿正文只留在清单，模型只取木牌数。 */
  // 木牌只传数量，香火只传剩余比例。不要把愿望文字带进渲染记录。
  const incenseTime=30*60000;
  let votiveCache=null;
  function shrineVisit(){
    const sh=E().shrine;
    if(!sh)return null;
    const now=Date.now(),n=sh.wishes.length;
    if(!votiveCache||votiveCache.list!==sh.wishes||votiveCache.n!==n){
      let count=0;
      for(let i=n-1;i>=0&&count<10;i--)if(!sh.wishes[i].done)count++;
      votiveCache={list:sh.wishes,n,count};
    }
    const left=sh.incense?Math.min(1,Math.max(0,1-(now-sh.incense)/incenseTime)):0;
    return {left,count:votiveCache.count};
  }
  const shrineE=()=>{const e=E();return e.shrine||={incense:0,day:'',wishes:[]};};
  function shrinePop(x,y){
    const sh=shrineE(),lit=!!sh.incense&&Date.now()-sh.incense<incenseTime;
    const open=sh.wishes.filter(w=>!w.done),done=sh.wishes.length-open.length;
    const el=document.createElement('div');el.className='seedpick shrinepop';
    const line=w=>`<div class="wishrow"><span>${esc(w.text)}<small>${new Date(w.t).toLocaleDateString()}</small></span><button class="sp small" data-a="repay" data-id="${esc(String(w.id))}">还愿</button></div>`;
    el.innerHTML=`<div class="sp-head"><b>林间小龛</b><small>${lit?'青烟未散':'香炉还凉'}</small></div>
      <div class="sp-list">
        <button class="sp" data-a="incense" ${lit?'disabled':''}>${PP.littleArt('incense',44)}<b>${lit?'香已点上':'上香'}</b></button>
        <button class="sp" data-a="wish" aria-expanded="false">${PP.littleArt('vow',44)}<b>许愿</b></button>
      </div>
      <div class="wishform" hidden><input class="wishin" maxlength="40" aria-label="写下心愿，最多四十字" placeholder="写下心愿，限 40 字"><button class="sp small" data-a="wishok">挂上木牌</button></div>
      ${open.length||done?`<div class="sp-sub">${open.length?'架上的心愿 · '+open.length:''}${done?'<small>已还愿 '+done+' 次</small>':''}</div>`:''}
      ${open.length?`<div class="vow-rack">${open.map(line).join('')}</div>`:''}`;
    slipTitle(el);
    const input=el.querySelector('.wishin');
    function putAway(text){
      votiveCache=null;PP.save.soon();PP.hud?.close();PP.ui.toast(text,3.1);
      dirtyK++;
    }
    function cheer(amount){
      for(const p of G.pets)if(!p.d.wild)p.n.fun=Math.min(100,p.n.fun+amount);
    }
    el.addEventListener('click',ev=>{
      const b=ev.target.closest('button');
      if(!b||b.disabled||!el.isConnected)return;
      switch(b.dataset.a){
        case 'incense':{
          const today=new Date().toDateString(),first=sh.day!==today;
          sh.incense=Date.now();sh.day=today;cheer(10);
          const reward=first&&PP.econ.addFish(10,'上香得到的福气',true);
          putAway('香已点上 · 心情 +10'+(reward?' · 小鱼干 +10':''));
          break;
        }
        case 'wish':
          b.setAttribute('aria-expanded','true');
          el.querySelector('.wishform').hidden=false;
          PP.hud?.refreshOptions(el);input.focus();
          break;
        case 'wishok':{
          const text=input.value.trim();
          if(!text){PP.ui.toast('先写下心愿',1.2);input.focus();return;}
          const t=Date.now();
          sh.wishes.push({id:t.toString(36)+'-'+sh.wishes.length,text,t,done:false});
          putAway('木牌挂好了。心愿实现后，记得回来还愿。');
          break;
        }
        case 'repay':{
          const w=sh.wishes.find(q=>String(q.id)===b.dataset.id);
          if(!w||w.done)return;
          w.done=true;w.doneT=Date.now();cheer(15);
          const reward=PP.econ.addFish(20,'还愿',true);
          putAway('已还愿 · 心情 +15'+(reward?' · 小鱼干 +20':''));
          break;
        }
      }
    });
    input.addEventListener('keydown',ev=>{
      ev.stopPropagation();
      if(ev.isComposing||ev.keyCode===229||ev.metaKey||ev.altKey||ev.ctrlKey)return;
      if(ev.key==='Escape'){ev.preventDefault();PP.hud?.close();}
      if(ev.key==='Enter'){ev.preventDefault();if(!ev.repeat)el.querySelector('[data-a=wishok]').click();}
    });
    PP.hud?.pop(el,{x,y});popCheck();if(fp)lookFree();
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
    if(Math.abs(x-L.vw*.5)<3&&Math.abs(y-L.vh*.5)<3&&tideTrip?.facing())return tideHint();
    if((!picked||picked.k==='trail')&&Math.abs(x-L.vw*.5)<3&&Math.abs(y-L.vh*.5)<3&&
      PP.MOORING?.facing(PP.AIRWAYS.get(destId()),fp))return mooringHint();
    // 紧贴椅背时，第三人称避墙会把视线抬到梁下。只在站点正中对着角色
    // 原来能看见的家具补验一次。用眼睛实投同一个拾取缓冲，墙、门和其他
    // 物品仍会挡住这条射线，手动环看和点按画面也不借用角色的视线。
    if(!picked&&!destId()&&!fp.hearth&&!fp.orbit&&!fp.air&&!fp.swim&&!fp.voyage&&!fp.lift&&!fp.auto&&!fp.work&&
       !fp.bankAim&&!fp.crouch&&!fp.pose&&!S().worldHigh&&fpDist()>=1.74&&
       Math.abs(x-L.vw*.5)<.25&&Math.abs(y-L.vh*.5)<.25&&fpCam().third){
      const item=F.FIX.find(f=>f.lv===q.lv&&(f.spot||f.sleeper||f.do==='bath')&&f.activity!=='tele'&&f.activity!=='desk'&&
        Math.hypot(q.u-f.at[0],q.v-f.at[1])<.14);
      const actor=fp._hero;
      if(item&&actor?.eyeWorld){
        const ray={eye:actor.eyeWorld,yaw:actor.gaze?.yaw??fp.yaw,pitch:actor.gaze?.pitch??fp.pitch,fov:fpFov(),third:0};
        if(fpPick(x,y,false,ray)===item.id){
          const h=hotFromId(item.id);
          if(h?.k==='prop'&&!fpRange(h))return h;
        }
      }
    }
    // 到达薄苇、盐盘或谷袋后蹲下再抬头，会解除地图的自动对焦。若准星恰好
    // 穿过了器具的空隙，只在原踏脚处、原朝向、原俯角响应。点到实物始终优先。
    if(!picked&&destId()&&!fp.air&&!fp.swim&&!fp.auto&&!fp.orbit&&!fp.work&&!fp.crouch&&
      Math.abs(x-L.vw*.5)<.25&&Math.abs(y-L.vh*.5)<.25){
      const site=PP.FIELDWORK?.sites(destId()).find(s=>Math.hypot(q.u-s.x,q.v-s.y)<.063);
      if(site){
        const {yaw,pitch}=fieldView(site);
        if(Math.abs(Math.sin((fp.yaw-yaw)/2))<.021&&Math.abs(fp.pitch-pitch)<.073){
          const h=fieldHot(site.pk);
          if(h&&!fpRange(h))return h;
        }
      }
    }
    // 果园嫁接台的细枝之间会透出远处的树。只在台前朝向示范时覆盖远树，
    // 近树、路灯和主动转向后的拾取仍以准星实际命中的物件为准。
    const distantTree=picked?.k==='trail'&&!picked.lamp&&picked.at&&PP.COTTAGES?.stance?.(destId())&&
      Math.hypot(picked.at[0]-q.u,picked.at[1]-q.v)>2.43;
    if((!picked||picked.k==='country'||picked.k==='tree'||distantTree)&&destId()&&!fp.air&&!fp.swim&&!fp.auto&&Math.abs(x-L.vw*.5)<3&&Math.abs(y-L.vh*.5)<3&&
       workshopAt(destId())?.aimedAtBench?.(destId(),fp))return hotFromId(PP.DEST.PK.lmk);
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
    fp.pitch=Math.atan2(bell[2]-fp.q.z-eyeAbove(),ZK3*Math.hypot(x,y));
    fp._cam=null;fp._camT=null;fp.aimT=-Infinity;fp.waitPick=null;
  }
  function liftPop(from,x,y) {
    if(!liftApproach(from)){PP.ui.toast('请站到吊篮正前方的木台边',1.6);return;}
    fp.keys.clear();fp.auto=null;
    const el=document.createElement('div');el.className='seedpick liftpick';
    const guide=['','门厅 · 厨房 · 工坊','驾驶室 · 起居室 · 图书室','卧室 · 浴室 · 阁楼'];
    el.innerHTML='<div class="sp-head"><b>风铃吊篮</b><small>选择要去的楼层</small></div><div class="sp-list">'+
      F.LIFT.stops.map(lv=>'<button type="button" class="sp" data-lv="'+lv+'" '+(lv===from?'disabled':'')+'>'+
        '<span class="lift-number">'+lv+'</span><span><b>'+F.NAME[lv]+'</b><small>'+guide[lv]+'</small></span>'+
        (lv===from?'<em>所在层</em>':'')+'</button>').join('')+'</div>';
    slipTitle(el);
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
  /* 林间泉（0.36）：唯一的入口。站在池边点水面 → 选「钓鱼」还是「下潜」；在水下游回池塘底下、浮到水面 → 按 E「上岸」 */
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
  // 泉池北深南浅。出入共用砂脊，沿湿沙坡下到真实落水点。
  // 留出肩宽和俯身的距离，前探的手不会先插进浅滩。候选点随脚下实体逐次检查。
  function springLanding(side){
    const w=F.LAKE.z,at=[25+side*.461,4.752,w-SWE+.35];
    const walk=[[25+side*.338,6.463],[25+side*.224,7.286],[25,8.468],[25,9.631]];
    return {at,walk};
  }
  // 从贴岸处先试直线，岩岸挡住时再查附近的短水道。
  function stairRoute(V,start,goal){
    const clear=(a,b)=>clearColumns(V,a,b,BODYC);
    if(clear(start,goal))return [goal];
    const open=[start],from=[-1],seen=new Uint8Array(11*42*59);
    for(let j=0;j<open.length;j++){
      const p=open[j],i=Math.round((p[0]-18)*4),k=Math.round(p[1]*4),h=Math.round((goal[2]-p[2])*4);
      if(j>0&&clear(p,goal)){
        const path=[goal];
        for(let t=j;t>0;t=from[t])path.push(open[t]);
        const keep=[];
        while(path.length){
          let i=0;
          while(i<path.length-1&&!clear(keep.at(-1)||start,path[i]))i++;
          keep.push(path[i]);path.length=i;
        }
        return keep;
      }
      for(const [dx,dy,dz] of [[0,0,-1],[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1]]){
        const u=i+dx,v=k+dy,d=h+dz,off=(d*42+v)*59+u;
        if(u<1||u>56||v<1||v>39||d<0||d>10||seen[off])continue;
        const q=[18+u*.25,v*.25,goal[2]-d*.25];
        if(!PP.CITY.inPond(q[0],q[1],-.148))continue;
        if(!clear(p,q))continue;
        seen[off]=1;open.push(q);from.push(j);
      }
    }
  }
  function pondOut(){
    const C=PP.CITY,w=fp&&waterAt(fp.q.u,fp.q.v);
    if(destId()||!fp?.swim||!C?.POND||!w||!C.inPond(fp.q.u,fp.q.v,-.25)||fp.q.z+SWE<w.z-1.9)return false;
    if(fp.stair)return true;
    const q=fp.q,V=voxels(),start=[q.u,q.v,q.z],side=q.u>25?1:-1;
    for(const a of [side,-side]){
      const {at,walk}=springLanding(a);
      if(bodyHits(...at,BODYH))continue;
      const through=stairRoute(V,start,at);
      if(!through)continue;
      let z=at[2],ok=true;
      // 原地水下时不可试走角色。逐步检查出水后的脚底和立姿净空，包括后装的家具。
      for(let j=1;j<=52;j++){
        const k=Math.floor((j-1)/13),t=(j-k*13)/13,l=k?walk[k-1]:at,b=walk[k];
        const x=l[0]+t*(b[0]-l[0]),y=l[1]+t*(b[1]-l[1]);
        const g=surf(x,y,z+STEP);
        if(k===0&&g.z<z-STEP)continue;
        if(!Number.isFinite(g.z)||Math.abs(g.z-z)>STEP||bodyHits(x,y,g.z,BODYH)){ok=false;break;}
        z=g.z;
      }
      if(!ok)continue;
      fp.beacon=fp._channel=fp.auto=fp.mapGoal=null;
      fp.swimDismiss?.();fp.swimDismiss=null;fp.springHint=0;
      fp.stair={through,walk,at,index:0,pull:0,side:a,z:at[2],eye:SWE};
      fp.vz=0;return true;
    }
    PP.ui.toast('石阶前有遮挡，游到台阶旁再试试',1.9);
    return true;
  }
  function riseFromPool(dt){
    const r=fp.stair,q=fp.q,K=fp.keys;
    const end=()=>{fp.stair=null;fp._hero=fp._cam=null;};
    if(destId()||!fp.swim&&!r.landed||!PP.CITY?.POND||q.v>10||q.v<0||q.u<18||q.u>32){end();return false;}
    if(fpMenu||bigMap||uiOpen())return true;
    if(['l','r','f','b','sink','crouch'].some(k=>K.has(k))){end();return false;}
    const aim=(dx,dy)=>{
      const a=Math.atan2(dy,dx)-fp.yaw;
      fp.yaw+=U.clamp(Math.atan2(Math.sin(a),Math.cos(a)),-4.12*dt,4.12*dt);
      fp.pitch*=Math.exp(-dt*6.73);
    };
    fp._hero=fp._cam=null;fp.p.anim='walk';
    if(r.through.length){
      const node=r.through[0],x=node[0]-q.u,y=node[1]-q.v,z=node[2]-q.z;
      const k=Math.min(1,dt/Math.max(.0001,Math.hypot(x,y,z/ZK3)/3.07,Math.abs(z)/5.46));
      if(Math.hypot(x,y)>.021)aim(x,y);
      q.u+=k*x;q.v+=k*y;q.z+=k*z;
      fp.under=q.z+SWE<F.LAKE.z;
      if(k===1)r.through.shift();
      return true;
    }
    const b=r.walk[r.index],x=b[0]-q.u,y=b[1]-q.v,d=Math.hypot(x,y);
    aim(x,y);
    if(!r.landed){
      // 掌根撑住浅岸，头先离水，躯干随后越过砂脊。此时脚还在水里。
      const t=Math.min(1,r.pull+=dt/.529),k=t*t*(3-2*t);
      r.brace=k;
      r.eye=SWE+(3.23-SWE)*k;
      fp.camZ=q.z;fp.eyeH=r.eye;
      if(t<1)return true;
      const step=Math.min(1,dt*2.47/Math.max(.001,d)),u=q.u+x*step,v=q.v+y*step;
      if(step<1&&!bodyHits(u,v,q.z)){q.u=u;q.v=v;return true;}
      const g=surf(u,v,q.z+STEP);
      if(!Number.isFinite(g.z)||g.z<q.z||bodyHits(u,v,g.z,BODYH)){end();return false;}
      r.landed=true;fp.fade=0;fp.ripplesAt=performance.now();
      swimLand(u,v,g);r.sole=q.z;r.walked=0;return true;
    }
    const k=Math.min(1,dt*3.32/Math.max(.001,d));
    if(!fpMove(x*k,y*k)){end();return false;}
    r.sole+=(q.z-r.sole)*(1-Math.exp(-dt*14));
    r.walked+=Math.min(d,dt*3.32);
    fp.bob+=dt*5.03;
    if(k===1&&++r.index===r.walk.length){end();fp.safe={...q};}
    return true;
  }
  function springEntry(){
    const side=fp.q.u<25?-1:1,z=F.LAKE.z-SWE-2;
    return [side,-side].map(springLanding).find(({at:[u,v]})=>
      PP.CITY.inPond(u,v,-.54)&&!bodyHits(u,v,z,BODYH)&&!bodyHits(u,v,z-1.72,2.18));
  }
  function startSpringWalk(){
    if(!PP.CITY?.POND||!fp||destId()||fp.swim||fp.air||fp.lift)return;
    const landing=springEntry(),q=fp.q;
    if(!landing){PP.ui.toast('浅滩有遮挡，先沿泉边看看',1.9);return;}
    const end=landing.walk.at(-1),near=Math.hypot(end[0]-q.u,end[1]-q.v)<.152&&q.lv===1;
    const pts=near?[]:fpPlan(q,end[0],end[1],1),last=pts?.at(-1);
    if(!near&&(!last||last.lv!==1||Math.hypot(end[0]-last.u,end[1]-last.v)>.68)){
      PP.ui.toast('沿着泉南侧的浅滩走近水边',2.4);return;
    }
    withdrawRod();stowWood();fp.mapGoal=fp.pose=null;
    fp.crouch=fp.crouchT=false;
    fp.auto={pts,i:0,spring:{...landing,stage:landing.walk.length-1,wet:0}};
  }
  function enterSpringWater(u,v,z){
    const eye=oldEyeZ();
    withdrawRod();
    fp.q.u=u;fp.q.v=v;
    fp.q.z=z;fp.q.lv=1;
    stowWood();fp.stair=null;fp.swim=fp.under=true;fp.air=fp.atPond=fp.crouchT=fp.crouch=false;
    fp.pose=fp.mapGoal=null;fp.vz=0;fp.fade=0;fp.floatIn=false;
    fp.under=z+SWE<F.LAKE.z;
    fp.ripplesAt=performance.now();waterPose(eye);
    fp.springHint=performance.now()+2650;
  }
  // 沿实际脚下的砂脊前行。水深足够才切为浮泳；先游离坡脚，随后压低重心，
  // 避免一帧切换岸上与水下的足位。方向键与 Esc 随时还给玩家。
  function descendSpring(r,dt){
    const q=fp.q,K=fp.keys,finish=()=>{fp.auto=null;fp._hero=fp._cam=null;};
    if(destId()||fp.air||['l','r','f','b','up','sink','crouch','pilot'].some(k=>K.has(k))){
      finish();return false;
    }
    if(fpMenu||bigMap||uiOpen())return true;
    while(r.stage>=0&&Math.hypot(r.walk[r.stage][0]-q.u,r.walk[r.stage][1]-q.v)<.003)r.stage--;
    const aim=r.walk[r.stage]||r.at,x=aim[0]-q.u,y=aim[1]-q.v,d=Math.hypot(x,y);
    if(d>.04){
      const turn=Math.atan2(y,x)-fp.yaw;
      fp.yaw+=U.clamp(Math.atan2(Math.sin(turn),Math.cos(turn)),-4.289*dt,4.289*dt);
    }
    fp.pitch+=((fp.swim?-.585:-.351)-fp.pitch)*(1-Math.exp(-5.327*dt));
    fp.p.anim='walk';fp._cam=fp._hero=null;
    const pace=(fp.swim?2.16:2.796)*U.clamp(Math.sqrt(fpSpd()),.8,1.17);
    const step=Math.min(1,pace*dt/Math.max(.001,d)),u=q.u+x*step,v=q.v+y*step;
    if(!fp.swim){
      const g=surf(u,v,q.z+STEP);
      if(g.z<r.at[2]&&!bodyHits(u,v,r.at[2],BODYH)){
        enterSpringWater(u,v,r.at[2]);
      }else{
        if(!fpMove(x*step,y*step)||fp.air){finish();return false;}
        fp.camZ=(fp.camZ??q.z)+(q.z-(fp.camZ??q.z))*(1-Math.exp(-dt*14));
        return true;
      }
    }else if(d>.001){
      if(bodyHits(u,v,q.z)){finish();return false;}
      q.u=u;q.v=v;
    }
    fp.under=q.z+SWE<F.LAKE.z;fp.bob+=dt*3;
    if(r.stage<0&&d<.117){
      const goal=F.LAKE.z-SWE-2,t=Math.min(1,r.wet+=dt/.748);
      const nz=r.at[2]+(goal-r.at[2])*t*t*(3-2*t);
      if(bodyHits(q.u,q.v,nz)){finish();return false;}
      fp.camZ=q.z=nz;fp.under=nz+SWE<F.LAKE.z;
      if(t===1){fp.springHint=performance.now()+2650;finish();}
    }
    return true;
  }
  // 调试入口供需要从水下开测的体素与姿态夹具使用。实游由泉边菜单走入。
  function pondDive(){
    if(!PP.CITY?.POND||!fp||destId())return;
    const spot=springEntry();
    if(!spot)return;
    fp.auto=null;
    enterSpringWater(spot.at[0],spot.at[1],F.LAKE.z-SWE-2);
    fp.vz=-2.1;fp.pitch=-.9;fpSync();
  }
  /* 加工工坊的工作台：列出能做的东西（缺什么就灰掉、写清楚差什么），点一下（或按数字键）就做 */
  function workshopPop(x, y) {
    const CR = PP.CRAFT; if (!CR) return; const e = E(), I = PP.econ.ITEMS;
    const el = document.createElement('div'); el.className = 'seedpick craftpick';
    el.innerHTML = `<div class="sp-head"><b>加工工坊</b><span class="muted">找鱼饵 · 做东西 · 柴 ${Math.round(fort().fuel)}</span></div><div class="sp-list"><button class="sp" data-souvenir="1">${itemMark('lamp')}<b>旅行灯</b><small>选料 · 上釉 · 布置</small></button>${CR.FIND.filter((f) => f.where === 'work').map((f) => { const ls = CR.findLack(f); return `<button class="sp find" data-f="${f.id}" ${ls.length ? 'disabled' : ''} title="${esc(f.how)}"><img class="bico" src="${CR.iconURL(f.icon)}"><b>${esc(f.name)}</b><small>${ls.length ? esc(ls.join('、')) : '现在' + (PP.ECO ? ['很少', '不多', '挺多', '很多'][Math.min(3, Math.floor(PP.ECO.st().pop[f.pop] * 4))] : '')}</small><em>岛上找的</em></button>`; }).join('')}<button class="sp" data-garden="compost">${itemMark('sprout')}<b>去菜园找蚯蚓</b><small>在堆肥箱翻土</small><em>前往四季菜园 ›</em></button>${CR.RECIPES.filter(r=>r.where!=='garden'&&r.where!=='pantry').map((r) => { const ls = CR.lack(r); const ok = Object.keys(r.out)[0]; return `<button class="sp" data-r="${r.id}" ${ls.length ? 'disabled' : ''} title="${esc(r.how)}">${/^bait_/.test(ok) ? `<img class="bico" src="${CR.iconURL(ok)}">` : itemMark(ok||r.id)}<b>${esc(r.name)}</b><small>${esc(CR.inText(r))}</small>${ok?`<em>产出 ${esc(CR.outText(r))}</em>`:''}${ls.length?`<small class="lack">${/^(还不会|\d+ [小时分钟])/.test(ls[0])?'':'缺少 '}${esc(ls.join('、'))}</small>`:''}</button>`; }).join('')}</div><div class="sp-foot">方向键选 · 回车做 · Esc 关　　背包里的鱼饵：${Object.keys(I).filter((k) => I[k].kind === 'bait' && e.bag[k]).map((k) => I[k].name + ' ' + e.bag[k]).join(' · ') || '还没有'}</div>`;
    PP.expeditionUI?.fillArt(el);
    slipTitle(el);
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
  const gs = { open: 0, openT: 0, opening: false, rot: 0, spinUntil: 0, leverT: -Infinity, dOpenT: 0, dOpening: false, last: null };
  const gSel = () => { const k = S().gateSel; return PP.DEST && PP.DEST.B[k] ? k : 'forest'; };
  // 入口会随岛缘和东侧石巷调整。球心到桥上落脚点的方位才是应朝向的经线。
  function gateAngle(id){
    const g=PP.FORT.GATEI,meridian=Math.atan2(g.front[1]-g.globe[1],g.front[0]-g.globe[0]);
    return meridian-(PP.GLOBE?.GEO[id]?.[1]||0)*Math.PI/180;
  }
  const gateArc=d=>Math.atan2(Math.sin(d),Math.cos(d));
  function homeOpen(now){return gs.opening?U.clamp((now-gs.openT)/900,0,1):gs.openT?U.clamp(1-(now-gs.openT)/600,0,1):0;}
  function settleSpin(reveal=true){
    const trip=gs.spin;
    if(!trip||trip.chosen||!gs.spinUntil)return;
    trip.chosen=true;clearTimeout(gs.spinTimer);
    const s=S();s.gateSel=trip.id;s.gateUsed=true;PP.save.soon();
    if(reveal)PP.ui.toast('下一站 · '+PP.DEST.N(trip.id)+' 　推门出发',2.6);
  }
  function cancelSpin(){
    clearTimeout(gs.spinTimer);gs.spin=null;gs.spinUntil=0;
    clearTimeout(gs.hopTimer);
  }
  function gateState(now) {
    // 多次绘制同一帧、门后的第二次取景都不推进时间。转速取决于操作时间。
    const reduced=!!S().reduceMotion;
    if(gs.spin&&(reduced||now>=gs.spinUntil))settleSpin();
    const sel=gSel(),target=gateAngle(sel);
    if(!gs.started){gs.started=true;gs.rot=target;}
    const spinning=gs.spin&&!reduced&&now<gs.spinUntil;
    if(spinning){
      const t=U.clamp((now-gs.leverT)/2400,0,1);
      gs.rot=gs.spin.from+gs.spin.arc*(t*t*(6+t*(3*t-8)));
    }else{
      if(gs.spin){
        gs.rot=gateAngle(gs.spin.id);gs.spin=null;gs.spinUntil=0;
      }
      if(reduced||Math.abs(gateArc(target-gs.rot))<.000015){
        gs.turn=null;gs.rot=target;
      }else{
        if(gs.turn?.end!==target){
          const arc=gateArc(target-gs.rot);
          gs.turn={at:now,from:gs.rot,end:target,arc,ms:447+193*Math.abs(arc)};
        }
        const {at,ms,from,arc}=gs.turn,t=U.clamp((now-at)/ms,0,1);
        if(t===1){gs.rot=target;gs.turn=null;}
        else gs.rot=from+arc*t*t*(3-2*t);
      }
    }
    const o=homeOpen(now);gs.open=o;
    const f=Math.max(0,1-Math.abs((now-gs.leverT)/350-1));
    const lever=reduced?0:f*f*(3-2*f);
    return {sel,rot:gs.rot,open:o,lever,moving:!!spinning||!!gs.turn};
  }
  function destOpen(now) { return gs.dOpening ? Math.min(1, (now - gs.dOpenT) / 900) : 0; }
  // 地球打开分组手册。拉杆保留随机路线，手动选择后旧计时器不再抢回选择。
  function globeNext() { gatePop(); }
  function leverPull(){
    const now=performance.now(),from=gateState(now).rot;
    const list=PP.DEST.LIST.filter(k=>k!==gSel());
    if(!list.length)return;
    const id=list[Math.floor(Math.random()*list.length)];
    const arc=gateArc(gateAngle(id)-from)+Math.PI*4;
    cancelSpin();
    if(gs.opening){gs.openT=now-(1-homeOpen(now))*600;gs.opening=false;gs.last=null;}
    gs.leverT=now;gs.spinUntil=now+2400;gs.turn=null;
    gs.spin={id,from,arc,chosen:false};
    if(S().reduceMotion){gateState(now);return;}
    const trip=gs.spin;
    gs.spinTimer=setTimeout(()=>{if(gs.spin===trip)settleSpin();},2000);
  }
  function gateCue(swap){
    if(gs.spin&&!gs.spin.chosen)return '揭晓去处并推门';
    if(!S().gateSel)return '传送门 · 选去处';
    return '推门去'+PP.DEST.N(gSel())+(swap?' · G 换去向':'');
  }
  function gateUse(){
    if(S().gateSel||gs.spin)doorPush(false);
    else gatePop();
  }
  function doorPush(home) {
    if(fp&&(home?gs.dOpening:gs.opening))return;
    if(!home)settleSpin(false);
    const now = performance.now(); if (home) { gs.dOpening = true; gs.dOpenT = now; } else { gs.opening = true; gs.openT = now; }
    portalPrepare(home ? null : gSel()); gs.last = null;
    if (!fp) {
      clearTimeout(gs.hopTimer);const from=destId(), target=home?null:gSel();
      gs.hopTimer=setTimeout(()=>{if(destId()===from && G.isle)travel(target);},1000);
    }
  }
  let windowActors=null,windowBatch=null,windowStamp=0,windowOwner;
  // 附近、开着、门后已有可绘制场景才发起第二视角。真实通行还要等碰撞网格就绪。
  function beyondGate(now){
    const src=destId(),target=src?null:gSel(),entry=portalOther;
    if(!PP.DOORWAY||!F.GATEI||!entry?.gpu||entry.id!==target||
        (src?destOpen(now):homeOpen(now))<=.05||fp?.under)return null;
    const from=portalFrame(src),to=portalFrame(target);
    return {from,to,pk:src?PP.DEST.PK.gate:F.PK.gate,key:entry.gpu.serial,
      frame:(cam,t,depth)=>{
        g3.nearGate?.(src,target);
        const opts=Object.assign(lightOpts(target),worldWater(target),{portLight:entry.vox}),meshes=[entry.gpu];
        if(entry.cpu?.fitting?.gpu)meshes.push(entry.cpu.fitting.gpu);
        if(target&&PP.DEST.B[target].country){
          const plants=produceScene(target);
          if(plants)meshes.push(...plants);
        }
        // 对岸用独立流缓冲。门扇实际开合由近处铰链控制，远处保留完全展开的投影。
        if(windowOwner!==entry.gpu.serial||t-windowStamp>(depth<-8?110:35)){
          windowBatch=windowBatch||g3.actorBatch?.();
          // 透门也按主角到居民的真实相对距离选择衣物和细节。只传观察点，
          // 不触发隔壁世界对玩家的问候、避让、拾取、动物受惊等行为。
          const look=fp?.q||{u:cam.eye[0],v:cam.eye[1],z:cam.eye[2]-eyeAbove()};
          const rel=PP.DOORWAY.local(look,from),[u,v]=PP.DOORWAY.match(to,rel.depth,rel.side);
          const viewer={u,v,z:look.z+to.z-from.z};
          const dm=target?PP.DEST.dyn(target,{schoolGPU:true,capturePet:windowBatch?.begin(),t:t/1000,viewer,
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
    if (id) { const p = PP.DEST.GATE; return {u:p.u, v:p.v, z:PP.DEST.gateBase(PP.DEST.surfZ(id,p.u,p.v-1.5)), nx:0, ny:1}; }
    const g = F.GATEI, dx = g.door[0]-g.front[0], dy = g.door[1]-g.front[1], n = Math.hypot(dx,dy);
    return {u:g.door[0], v:g.door[1], z:PP.g3.gateBase(g.z), nx:dx/n, ny:dy/n};
  }
  const portalLocal = (q, p) => ({depth:(q.u-p.u)*p.nx+(q.v-p.v)*p.ny, side:-(q.u-p.u)*p.ny+(q.v-p.v)*p.nx});
  /* 穿过门平面才换场景；靠近门不再突然被吸走，按住前进会沿同一个方向走出另一扇门。 */
  function doorWalk() {
    if (!fp || !F.GATEI || departure || document.querySelector?.('.routebook')) return;
    const id = destId(), p = portalFrame(id), at = portalLocal(fp.q,p), now = performance.now(), target = id ? null : gSel();
    const range=Math.hypot(fp.q.u-p.u,fp.q.v-p.v);
    if(range<20)portalPrepare(target);
    if(range<12&&portalOther?.id===target&&PP.TIDE_TRACK?.approach){
      const post=portalFrame(target);
      PP.TIDE_TRACK.approach(PP.AIRWAYS.get(target),post);
    }
    const open = id ? gs.dOpening && now-gs.dOpenT>700 : gs.opening && now-gs.openT>700, previous = gs.last;
    if(PP.DOORWAY&&Math.abs(fp.q.z-p.z)<3&&Math.abs(at.side)<2.357&&at.depth>-1.8){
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
    cancelSpin();
    const s=S();s.gateSel=id;s.gateUsed=true;PP.save.soon();
    if(!G.isle){PP.setView('isle');sync();}
    gs.opening=false;gs.openT=performance.now()-900;gs.last=null;
    portalPrepare(id);
    if(!destId()&&!fp?.swim)depart(null,'gate');
    if(!guided())PP.ui.toast('已选'+PP.DEST.N(id)+' · 走到门前按 E 推开',2.3);
  }
  function depart(id,goal) {
    if(id && !PP.DEST.LIST.includes(id))return;
    if(fp?.depth){
      if(fp.depth.run||fp.depth.work||fp.depth.pending){
        PP.ui.toast('先在山径上站稳，再改行程。',1.8);return false;
      }
      if(!id&&goal?.depth){bigMap=null;fpMenu=false;fpBar();return vale.direct(goal.depth);}
      if(!id&&goal==='home'){vale.guide(true);return true;}
      // 明确选了其他地址才离谷。低处的局部坐标不能当作城堡或外岛地面继续使用。
      vale.leave();
    }
    if(fp)fp.passGuide=null;
    if(!G.isle){PP.setView('isle');sync();}
    if(fedit&&!id&&goal?.lamp&&!destId())return placeVoyage(goal.lamp,goal.room);
    if(fedit)furnEdit(false);
    if(!G.isle || !mainP()){PP.ui.toast('等伙伴回到城堡再一起出发',2);return;}
    if(fp){fp.keys.clear();fp.auto=null;fp.mapGoal=null;fp.work=null;PP.coffeeSound.stop();}
    bigMap=null;fpMenu=false;
    S().journeyOpen=true;
    const from=destId(), trip=departure={from,id};
    const tick=()=>{
      if(departure!==trip)return;
      if(!G.isle || destId()!==from || !mainP()){departure=null;return;}
      // 打开一间房布置时，不必先装载整座城堡、海底遗城和全岛碰撞，再一帧内清掉。
      const editHome=!id&&(goal?.lamp||goal==='furn');
      const room=editHome&&!from&&fp&&!fp.swim?F.roomAt(fp.q.u,fp.q.v,fp.q.lv):null;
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
      if(!fp&&!editHome)fpStart();
      if(fp&&!id&&goal==='home'){
        if(!G.save.flags.homeWalk){
          G.save.flags.homeWalk=true;PP.save.soon();
          if(!guided())PP.ui.toast('欢迎回家　·　Tab 找房间　G 出门　N 生活手记',3.8);
        }
      }
      else if(fp&&!id&&goal?.depth){
        const c=vale.destination(goal.depth);
        const entry=PP.RAVINE.places.find(s=>s.id==='pass');
        if(!entry||!c)return;
        if(fp.depth){vale.direct(c);return;}
        if(fp.swim){guideSpring(false);return;}
        const door={u:entry.u,v:entry.v,lv:0,hollow:'pass',yaw:Math.PI,pitch:-.153,guide:c};
        PP.ui.toast('从西壁隘口出发，去'+c.label,3.1);
        if(fp.q.lv===0&&Math.hypot(fp.q.u-entry.u,fp.q.v-entry.v)<.282)faceAddress(door);
        else walkAddress(door);
      }
      else if(fp&&!id&&goal==='glass'){
        const idx=[0,1,2,3].find(i=>!PP.LIFE.potInfo(i));
        findPot(idx??0);
      }
      else if(fp&&!id&&goal?.visit){
        const pr=props().find(p=>p.f===goal.visit&&p.do==='voyage');
        if(pr)fp.mapGoal={id:null,lv:pr.at[2],exhibit:pr};
        else PP.ui.toast('这盏灯已经收好，可以在布置里重新摆放。',2);
      }
      else if(fp && goal==='gate')walkAddress(gateAddress());
      else if(fp && goal?.site)countryGo(goal.site);
      else if(!id&&goal==='furn'){
        if(room?.lv>=1&&RM[room.id])setFocus(room.id,true);
        furnEdit(true);
      }
      else if(!id&&goal==='cook')questGo('cook');
      else if(fp && !id && goal==='workshop'){
        const w=F.WORKSHOP;
        walkAddress({u:w.u,v:w.v+1.8,yaw:Math.atan2(w.bench[1]-w.v-1.8,w.bench[0]-w.u),name:'城堡工坊',hint:'靠近工作台按 E 加工'});
      }
      else if(fp && !id && goal==='fish')walkAddress(PP.ANGLING.bankList(null)[0]);
      else if(fp && id==='brook' && goal?.address)walkAddress(PP.BROOK.sites.find(s=>s.pk===goal.address)||PP.BROOK.spots.find(s=>s.id===goal.address));
      else if(fp && goal?.address){
        const address=id==='metro'?addressInPort(goal.address):PP.TOWNLIFE?.find(goal.address,id);
        if(address)walkAddress(address);
        else PP.ui.toast('这会儿人在路上，先在地图找工作点。',2.6);
      }
      else if(fp && goal==='coffeeHome')coffeeGo();
      else if(fp && goal==='learn'){
        const a=workshopPath(id,fp.q);
        if(a)fp.mapGoal=a;
        else if(!PP.COTTAGES?.faceBench?.(id,fp)&&!PP.WILDLANDS?.faceBench?.(id,fp)){
          const m=PP.DEST.landmark(id);
          fp.mapGoal={id,u:m.u,v:m.v+1.5,lv:1,learn:true};
        }
      }
      else if(fp && goal)countryGo(PP.COUNTRY.suggest(id,goal));
    };
    cancelSpin();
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
  function travel(id, crossing = null, editHome = false, berth = null) {
    id = id || null;
    const s = S(), from = destId(); if (id === from || (id && !Object.hasOwn(PP.DEST.B,id))) return;
    liftRelease();stowWood();
    departure=null;cancelSpin();
    PP.coffeeSound?.stop();
    if(fp && !from)fpRemember();
    if(fp){withdrawRod();fp.tracks=null;fp.catchShow=null;fp.work=null;fp.glide=false;fp.pose=null;if(!crossing)fp.crouch=fp.crouchT=false;bigMap=null;}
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
      s.fpLast={u:g.front[0],v:g.front[1],lv:1,z:g.z,yaw:g.inward,pitch:0,t:Date.now()};
      const p=mainP();if(p)setIp(p,...g.front,1);
    }
    if (fp) { let q; const oldZ=fp.q.z, oldPitch=fp.pitch, oldCamOffset=fp.camZ==null?0:fp.camZ-oldZ, wasAir=fp.air, oldVz=fp.vz;
      if (berth) { q = {u:berth.u,v:berth.v,z:berth.z,lv:1};fp.yaw=berth.yaw; }
      else if (crossing) { const to=portalFrame(id), side=U.clamp(crossing.local.side,-.9,.9), depth=Math.max(.005,crossing.local.depth);
        q={u:to.u-to.nx*depth+to.ny*side, v:to.v-to.ny*depth-to.nx*side, lv:1, z:to.z};
        fp.yaw += Math.atan2(-to.ny,-to.nx)-Math.atan2(crossing.frame.ny,crossing.frame.nx);
      } else if (id) { const sp=PP.DEST.spawn(id); q = { u: sp.u, v: sp.v, lv: 1, z: PP.DEST.surfZ(id, sp.u, sp.v) }; fp.yaw = sp.yaw; } else { const G2 = F.GATEI; q = { u: G2.front[0], v: G2.front[1], lv: 1, z: G2.z }; fp.yaw = G2.inward; }
      // 跨门途中已按出口预取，直接抵达、返航和旧存档重进也尽早准备岛旁的桥与车。
      if(!crossing&&PP.AIRWAYS&&PP.TIDE_TRACK?.approach)PP.TIDE_TRACK.approach(PP.AIRWAYS.get(id),q);
      // 传送后先用新场景的模型确认落脚点，门亭石柱/台阶不能把玩家卡住。
      let arrival = null;
      for (let r = 0; r <= 2.4 && !arrival; r += 0.4) for (let i = 0; i < (r ? 16 : 1) && !arrival; i++) {
        const a = i * Math.PI / 8, u = q.u + Math.cos(a) * r, v = q.v + Math.sin(a) * r, g = surf(u, v, q.z + 2.1);
        if (isFinite(g.z) && g.z >= q.z - 2 && !bodyHits(u, v, g.z, BODYH)) arrival = { u, v, z: g.z, lv: id ? 1 : g.lv };
      }
      if (arrival) q = arrival;
      if(crossing){
        const to=portalFrame(id);
        if(wasAir){
          // 门的基准面在踏石下面。仅保留脚底超出踏面的部分，不能再多加一次台阶。
          const dz=Math.max(0,oldZ+to.z-crossing.frame.z-q.z);
          if(!bodyHits(q.u,q.v,q.z+dz,BODYH))q.z+=dz;
        }
        PP.PROTAGONIST?.crossGate?.(fp,id,crossing.frame,to);
        PP.GROUND_STEP.portal(fp,id,q,fp.yaw);
      }
      fp._channel=fp.beacon=fp.bank=fp.bankAim=null;fp.ripplesAt=0;
      fp._gateLens=crossing?now:null;
      // 过门在这一帧的行走之后结算。保留步相，但不拿门背后第一次提交的耗时来补跑。
      fp.resumeSteps=1;fp.walkPressedAt=null;
      fp._hero=null;fp.waterPose=fp.eyeH=null;
      fp.walkDeer=null;
      // 引导按下「穿过门」后继续走到门前的平地。停在门缝里会挡住镜头，重开时还会被门扇推出。
      // 手动过门仍由玩家自己控制步数。往回走也不重新接管。
      fp.through=crossing&&fp.through&&!fp.through.exit?{id,at:now,exit:portalFrame(id)}:null;
      Object.assign(fp.q, q); fp.safe = Object.assign({}, q); fp.okUV = [q.u, q.v]; fp.air = !!(crossing&&wasAir); fp.vz = crossing&&wasAir?oldVz:0; fp.swim = false; fp.under = false; fp.atPond = false; fp.auto = null;
      if(!crossing)fp.stride=null;
      fp.pitch = crossing?oldPitch:0; fp.camZ = crossing?q.z+oldCamOffset:null; fp.fade = 0; fp._roomK = null; fp.roomPop = null;
      fp.aim=null;fp.aimAt=null;fp.waitPick=null;fp.aimT=-Infinity;g3.cancelHover?.(); fp._cam = null; fp._camT = null; fp._lastYaw = fp.yaw; fp._lastPit = fp.pitch;
      const frame=portalFrame(id); gs.last={id,...portalLocal(q,frame)}; fpSync(); }
    if(fp)fpRemember();
    else if(id||from)s.worldPoint=null;
    if(id==='metro')PP.METRO?.tick();
    else if(PP.TOWNLIFE?.district(id))PP.METRO?.visitRegion?.(id);
    PP.journal?.note('visit',{place:id||'castle',pet:fp?.p||mainP()});
    // 实走过门时保持取景连续。手册的有目标行程由目的地栏显示下一步。
    if(!crossing&&!berth){
      const next=id&&PP.FIELDWORK?.list?.(id).find(q=>q.current);
      const arrival=id==='metro'?'打开地图选店铺':id==='brook'?'面向水面按 L 抛竿':
        next?'先去'+next.site.nm:id?nm:'回到浮岛';
      PP.ui.toast(arrival,1.85);
    }
    if (PP.ECO && id) PP.ECO.note(berth?.tide?`乘潮汐线去了${nm}`:berth?`乘帆翼艇去了${nm}`:`推开传送门去了一趟${nm}`);
    try { if (PP.CIV && id) PP.CIV.st().seenAt = { id, t: Date.now() }; } catch (e) {}
    camChanged();
  }
  // 同一地有多种手艺时，优先展示还没学过的那一门。停留观察和走访用同一个知识库。
  function localLesson(id){return PP.ROUTES.lesson(id)?.key;}
  function workshopLesson(id){
    const key=localLesson(id);
    return PP.WILDLANDS?.lesson?.(id,key)||key;
  }
  function workshopAt(id){
    if(PP.PROTAGONIST)return PP.PROTAGONIST.supportOf(id);
    return PP.COTTAGES?.stance?.(id)?PP.COTTAGES:PP.WILDLANDS?.stance?.(id)?PP.WILDLANDS:null;
  }
  function workshopPath(id,q){
    return workshopAt(id)?.approach(id,q);
  }
  function lmkUse(){
    const id=destId(),C=PP.CIV;
    if(!id||!C)return;
    const k=workshopLesson(id),K=C.KNOW[k];
    if(!K)return;
    const to=workshopPath(id,fp?.q);
    if(to){
      fp.auto=null;fp.keys.clear();fp.mapGoal=to.atBench?{...to,learn:'try'}:to;
      return;
    }
    PP.journal?.note('landmark',{place:id,id:k,pet:fp?.p||mainP()});
    PP.LIFE?.takeSeed?.(id);
    const demo=PP.COTTAGES?.observe(id)||PP.WILDLANDS?.observe?.(id,k);
    const station=demo&&fp&&workshopAt(id);
    if(station?.samplePlace?.(id)){
      const aim=station.benchFacing(id,fp);
      const d=aim.yaw-fp.yaw,delta=Math.atan2(Math.sin(d),Math.cos(d)),tilt=aim.pitch-fp.pitch;
      if(Math.abs(delta)>.104||Math.abs(tilt)>.073){
        if(S().reduceMotion||window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches){
          fp.sampleFocus=null;station.faceBench(id,fp,false);
        }else fp.sampleFocus={id,dist:fpDist(),yaw:fp.yaw,pitch:fp.pitch,start:fp.yaw,from:fp.pitch,
          delta,tilt,k:0,duration:.198+.142*Math.abs(delta)};
      }
    }
    if(C.has(k)){
      if(!demo)PP.ui.toast('「'+K.name+'」你已经学会了 · '+K.does,2.4);
      return;
    }
    if(!C.learn(k))return;
    // CIV.learn 已在界面侧边给出学会的用途，准星正对手和器皿，不重复盖章。
    if(k==='salt'){ PP.econ.give('salt',3);PP.ui.toast('当地人还送了你三包盐',2); }
    const next=localLesson(id);
    if(next!==k&&!C.has(next))PP.ui.toast('学会了「'+K.name+'」，再交谈还能学「'+C.KNOW[next].name+'」。',3);
  }
  function pondPop(x, y) {
    const el = document.createElement('div'); el.className = 'seedpick';
    const CR = PP.CRAFT, tr = CR && CR.trap(), th = tr ? Math.max(0,Date.now()-tr.t)/3600000 : 0, F2 = CR ? CR.FIND.filter((f) => f.where === 'pond') : [];
    el.innerHTML = `<div class="sp-head"><b>林间泉</b><span class="muted">池边找鱼饵</span></div><div class="sp-list"><button class="sp" data-a="fish">${itemMark('hook')}<b>钓鱼</b><small>先选鱼饵</small></button><button class="sp" data-a="dive">${itemMark('dive')}<b>下潜</b><small>林间泉</small></button>${F2.map((f) => { const ls = CR.findLack(f); return `<button class="sp" data-f="${f.id}" ${ls.length ? 'disabled' : ''} title="${esc(f.how)}"><img class="bico" src="${CR.iconURL(f.icon)}"><b>${esc(f.name)}</b><small>${ls.length ? esc(ls.join('、')) : '现在' + (PP.ECO ? ['很少', '不多', '挺多', '很多'][Math.min(3, Math.floor(PP.ECO.st().pop[f.pop] * 4))] : '')}</small></button>`; }).join('')}<button class="sp" data-a="trap" title="${esc(CR ? CR.SHRIMP.how : '')}"><img class="bico" src="${CR ? CR.iconURL('bait_shrimp') : ''}"><b>${tr ? '收虾笼' : '放虾笼'}</b><small>${tr ? '放了 ' + (th < 1 ? Math.round(th * 60) + ' 分钟' : th.toFixed(1) + ' 小时') : '过几个小时来收'}</small></button></div>`;
    slipTitle(el);
    el.addEventListener('click', (ev) => { const b = ev.target.closest('button.sp'); if (!b || b.disabled) return; PP.hud && PP.hud.close(); const p = mainP();
      if (b.dataset.f) { const f = CR.FIND.find((q) => q.id === b.dataset.f); if (fp) fp.work = { t0: performance.now(), dur: f.t * 1000, label: '正在' + f.name }; setTimeout(() => { const r = CR.findDo(f); if (r) { if (p) gain(p, r); else PP.ui.toast(r, 2); } }, f.t * 1000); return; }
      if (b.dataset.a === 'trap') { if (!CR.trap()) { CR.trapSet(); PP.ui.toast('虾笼放进池子里了，挂了点菜叶——过几个小时再来收', 2.4); } else { const r = CR.trapGet(); PP.ui.toast(r.n ? `收虾笼：小河虾 ×${r.n}` : '笼子放得太短，还没有虾进去', 2.2); } return; }
      if (b.dataset.a === 'fish') fpFish(); else startSpringWalk(); });
    if (PP.hud) PP.hud.pop(el, { x, y }); popCheck();
  }
  function freeWood(){
    let amount=PP.CIV?.woodpile?.()??105;
    amount-=fp?.wood||0;
    for(const p of G.pets||[])if(p.tool?.k==='wood')amount-=p.tool.amount||0;
    return Math.max(0,amount);
  }
  function stowWood(notice=false){
    if(!fp?.wood)return;
    if(fp.hearth?.fire)PP.HEARTH.stop(fp);
    fp.wood=0;fp._vmPose=null;fp.aim=null;fp.aimT=-Infinity;
    if(fp.auto?.address?.fire)fp.auto=null;
    if(notice)PP.ui.toast('干柴已放回架上',1.28);
  }
  function atStove(){
    const q=fp.q,pr=props().find(p=>p.do==='stoke');
    if(!pr||fp.air||fp.swim||Math.abs(q.z-Z[pr.at[2]])>1.25||Math.hypot(q.u-pr.at[0],q.v-pr.at[1])>1.02)return null;
    return pr;
  }
  function homeRoute(task){
    if(!fp||destId()||fp.air||fp.swim)return;
    if(task==='learn')return depart('jungle','learn');
    if(task==='short')return depart('garden');
    const pr=props().find(p=>p.do===task);
    if(!pr?.target)return;
    const [u,v,lv]=pr.at,[x,y,z]=pr.target;
    startMapWalk({u,v,lv,address:{fire:true,pk:pr.id,u:x,v:y,height:z-Z[lv],lv}});
  }
  const restFixtures=new Set([110,112,113,120,140,142,143,144,146,159,166,168,169]);
  const startRest=h=>PP.HEARTH?.start(fp,h,fpCam(),{hot:fort().fuel>8,stock:freeWood,walk:homeRoute});
  // 按下交互时可能距凳脚还有四格多。先沿可行走的地板到家具前，再坐下或提壶。
  // 私有的短途行走只允许同层、小步、不断脚，房门与跨楼层的地图导航不走这段逻辑。
  function restFloor(u,v,lv){
    const floor=Z[lv],g=surf(u,v,floor+1.061);
    return g.lv===lv&&Math.abs(g.z-floor)<.826&&!blocked(u,v,g.z)&&!entersBasket(u,v);
  }
  function homeAction(h){
    const pr=h.pr,q=fp.q;
    if(!pr||!restFixtures.has(pr.id)||fp.hearth)return startRest(h);
    const place=pr.id===143?PP.HEARTH.diningSeat(pr,q):null;
    const [u,v,lv]=place?.at||pr.at;
    if(fp.air||fp.swim||fp.p.action!=='fp'||q.lv!==lv||Math.abs(q.z-Z[lv])>.826){
      PP.ui.toast('请先在家具旁的地板上站稳',1.38);return true;
    }
    if(Math.hypot(q.u-u,q.v-v)<(place?.001:.134))return startRest(h);
    if(fp.auto?.rest?.pr===pr)return true;
    const straight=(a,b)=>{
      const n=Math.ceil(Math.hypot(b.u-a.u,b.v-a.v)/.139);
      for(let j=1;j<=n;j++)if(!restFloor(a.u+(b.u-a.u)*j/n,a.v+(b.v-a.v)*j/n,lv))return false;
      return true;
    };
    const target={u,v,lv};
    const pts=straight(q,target)?[target]:fpPlan(q,u,v,lv);
    if(pts?.length){
      const end=pts[pts.length-1];
      if(Math.hypot(end.u-u,end.v-v)>.013)pts.push(target);
    }
    let len=0;
    if(!pts?.length||!pts.every((p,i)=>{
      const a=i?pts[i-1]:q;
      len+=Math.hypot(p.u-a.u,p.v-a.v);
      return len<10.4&&p.lv===lv&&straight(a,p);
    })){
      PP.ui.toast('这里绕不过去，请走到家具正面',1.56);return true;
    }
    fp.keys.clear();fp.auto={pts,i:0,rest:{pr,owner:fp.p,place}};
    fp.mapGoal=fp.mx=fp.my=fp.pose=fp.sampleFocus=fp.through=null;
    return true;
  }
  // 走向床、座椅、浴盆或花台，速度按秒计。每个小段仍要落在同一层的可走地面上。
  // 到折点时本帧剩余的距离可以继续用；禁止用一大步直接跨过家具或盆沿。
  function approachWalk(route,dt,pace,segment,floorAt,lv){
    const q=fp.q;
    let left=Math.max(0,dt)*pace*fpSpd();
    while(route.i<route.pts.length){
      const t=route.pts[route.i],du=t.u-q.u,dv=t.v-q.v,d=Math.hypot(du,dv);
      if(d>.00001){
        if(left<.000001)return 0;
        const stride=Math.min(left,d),n=Math.ceil(stride/segment),k=stride/d;
        const u=q.u,v=q.v;
        for(let i=1;i<=n;i++){
          const x=u+du*k*i/n,y=v+dv*k*i/n;
          if(!floorAt(x,y,lv)||!fpStepTo(x,y))return -1;
        }
        fp.p.anim='walk';
        left-=stride;
        if(d-stride>.00001)return 0;
      }
      if(route.i===route.pts.length-1)return 1;
      route.i++;
    }
    return -1;
  }
  function restStep(dt){
    const a=fp.auto,{pr,owner,place}=a.rest,q=fp.q,[u,v,lv]=place?.at||pr.at;
    if(fp.p!==owner||fp.p.action!=='fp'||fp.hearth||destId()||fpMenu||bigMap||uiOpen()||
       fp.air||fp.swim||fp.lift||fp.q.lv!==lv||fp.keys.has('jump')||fp.keys.has('crouch')){
      fp.auto=null;return false;
    }
    const at=approachWalk(a,dt,4.375,.151,restFloor,lv);
    if(at<0){
      fp.auto=null;fp.p.anim='idle';PP.ui.toast('前面被挡住了，挪开一点再试吧',1.52);return false;
    }
    if(dt>0){
      const aim=place?.seat||pr.sleeper||pr.basin||pr.spot||
        (pr.do==='drink'&&pr.target&&{u:pr.target[0],v:pr.target[1]});
      if(aim){
        const delta=Math.atan2(aim.v-q.v,aim.u-q.u)-fp.yaw;
        fp.yaw+=U.clamp(Math.atan2(Math.sin(delta),Math.cos(delta)),-3.96*dt,3.96*dt);
      }
      fp._cam=fp._camT=fp._vmPose=null;
    }
    if(at===1){
      fp.auto=null;fp.p.anim='idle';
      if(Math.hypot(u-q.u,v-q.v)<.016&&props().some(p=>p.id===pr.id&&p.at[2]===lv))
        startRest({k:'prop',pr});
    }
    return true;
  }
  function fpUse(at,direction=1,keyboard=false) {
    if(fp?.depth)return !bigMap&&!fpMenu&&vale.use();
    if(fp.stair||fp.auto?.spring)return;
    if(fp.work?.k==='dew'||fp.work?.k==='flower'||fp.work?.k==='field'&&performance.now()<fp.work.t0+fp.work.dur)return;
    if(fp.lift||fp.work?.cafeJob||bigMap||fpMenu)return;
    if(at&&fp.tideButton?.(...at)&&tideTrip?.facing())return tideTrip.board();
    if(fp.hearth)return PP.HEARTH.press(fp);
    if(fp.pierApproach||fp.dewApproach||fp.auto?.flower)return;
    if(fp.wheel&&!at)return turnHeating(direction<0);
    if(fp.catchShow){const active=performance.now()-fp.catchShow.t<3000;fp.catchShow=null;fp.aimT=-Infinity;if(active)return;}
    fp.useT = performance.now();
    if(fp.wood&&!destId()){
      if(fp.air)return;
      const stove=atStove();
      if(stove)return homeAction({k:'prop',pr:stove});
      return homeRoute('stoke');
    }
    const x = at ? at[0] - L.vx0 : L.vw / 2, y = at ? at[1] - L.vy0 : L.vh / 2;
    if(!at&&fp.cafeManual){const next=manualCoffee();if(next)return coffeeBegin(next.st);}
    if (fp.fish) { fpFish(); return; } // 正在钓鱼：点哪儿都是收竿（随时都能收）
    if (fp.swim && fp.atPond && pondOut()) return;
    { const o = aimPet(L.vx0 + x, L.vy0 + y); if (o) { foodPop(o, L.vx0 + x, L.vy0 + y); return; } }
    const h = liftTarget(x,y,fpPick(x, y));
    if (fp.swim && (!h || h.k!=='field'&&!(h.k==='harbor'&&h.pk===7422))) { PP.ui.toast(destId() ? '空格上浮，向浅岸游。按住 I 可以跟游上岸。' : '朝透光的泉口游，浮到水面后按 E 上岸', 2); return; }
    if(h?.k==='tide')return tideTrip?.board();
    if(h?.k==='moor')return flightDeck?.chartOpen();
    const error = fpRange(h);
    if (error) { PP.ui.toast(error,1.4); return; }
    if (h && h.k === 'fish') { pondPop(at ? at[0] : L.vx0 + x, at ? at[1] : L.vy0 + y); return; } // 对着池塘点一下：钓鱼还是下潜
    if(!h&&destId()){const site=castAt(x,y);if(site)return fpFish(keyboard?null:site);}
    if(!h&&!at&&facingDoor())return !destId()&&!S().gateSel?gatePop():doorPush(!!destId());
    if(!h&&!at&&fp.cup)return coffeeSip();
    if (!h) { if (!at) PP.ui.toast(fp.swim ? (destId() ? '按住空格浮到水面，再朝浅岸游就能上岸' : '朝透光的泉口游，浮到水面后按 E 上岸') : '准星对着能用的东西（床、椅子、花盆、鱼塘……）再按 E', 2); return; }
    if(!destId()&&h.k==='prop'&&h.pr.do==='valve'&&PP.LIFE)return turnHeating(direction<0);
    if(fp.wheel)PP.THERMOSCOPE.cancel(fp);
    if(h.k==='mist')return houseUse(h);
    if(!destId()&&h.k==='tap'){
      dropOrbit();
      return PP.HEARTH.approachPier(fp,pierFloor);
    }
    if(!destId()&&h.k==='prop'&&h.pr.f==='globe'&&FURN.flickGlobe(h.pr.it,direction,!!S().reduceMotion))return;
    if(!destId()&&h.k==='prop'&&homeAction(h))return;
    if(h.k==='rest')return parkSeat(h);
    if (h.k === 'gate') { gateUse();return; } if (h.k === 'globe') { globeNext(); return; } if (h.k === 'lever') { leverPull(); return; }
    if(h.k==='tackle')return tackleUse(h);
    if(h.k==='harbor')return harborUse(h);
    if(h.k==='resident')return observe(h);
    if(h.k==='field')return fieldUse(h,direction);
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
  const springExit={u:25,v:4.25,z:-3.44,key:'exit',t:'泉口石阶'};
  function seaRoute(now=performance.now()){
    return !fp?.beacon||!fp.under||destId()?null:PP.SPRING_GUIDE.current(fp,aquaCollision(),now);
  }
  function guideSpring(toggles=true){
    if(!fp?.swim||destId())return;
    const cancel=toggles&&fp.beacon;
    fp.keys.delete('pilot');fp.beacon=cancel?null:springExit;fp._channel=null;
    if(cancel)PP.ui.toast('已收起引路标记',1.3);
    else if(fp.atPond)PP.ui.toast('已到池口，按 E 扶着石阶上岸',1.7);
    else if(!fp.under)PP.ui.toast('按 E 上岸',1.7);
  }
  const chartLevel=()=>!destId()&&fp.swim?1:fp.q.lv;
  const shoreLabels=id=>(PP.ANGLING?.bankList?.(id)||[]).map(address=>({...address,t:address.name,address,kind:'fish'}));
  const mapLabels = (lv) => {
    const out = lv===1?shoreLabels(null):[];
    if(lv===0){
      for(const site of PP.RAVINE.places)if(site.id!=='rim'){
        const pass=site.id==='pass'&&!!PP.DEPTH_LAND;
        out.push({u:site.u,v:site.v,t:pass?site.nm+' · 探第一层':site.nm,kind:pass?'gate':site.id==='shelter'?'home':'site',hollow:site.id});
      }
    }
    for (const r of ROOMS) { if (r.lv !== lv) continue; const c = r.c ? [r.c[0], r.c[1]] : r.rot ? F.toW(r, (r.r[0] + r.r[2]) / 2, (r.r[1] + r.r[3]) / 2) : [(r.r[0] + r.r[2]) / 2, (r.r[1] + r.r[3]) / 2]; out.push({ u: c[0], v: c[1], t: r.nm || r.name || '',room:r.id,hut:r.hut,wing:r.hut?F.RM[r.parent]?.nm:null }); }
    {
      const ramp=F.RAMPS.find(q=>q.spiral&&q.a===lv)||F.RAMPS.find(q=>q.spiral&&q.b===lv);
      if(ramp){
        const [u,v]=ramp.a===lv?ramp.doorA:ramp.doorB;
        out.push({u,v,t:lv===0?'回家石阶':'沿崖步道',kind:'stair',labelU:lv===0?u:ramp.cu,labelV:lv===0?v:ramp.cv});
      }
      if(lv>0&&F.LIFT)out.push({u:F.LIFT.u,v:F.LIFT.v,t:'吊篮',kind:'lift'});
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
  const mapFont = (size, weight = 500) => `${weight} ${Math.round(size)}px "Desktopia Ledger", "Microsoft YaHei", sans-serif`;
  const atlasNames={cabin:'林间木屋',jars:'陶罐棚',strips:'晾晒架',cistern:'蓄水池',pots:'陶器摊',barn:'谷仓',hatch:'孵化场',saltpan:'盐田',drying:'晒场',mill:'水磨坊',kiln:'窑炉',icehouse:'冰屋',tower:'高塔',logs:'木料场'};
  const landmarkName=id=>({metro:'钟楼议事厅',brook:'听瀑亭',farm:'风车磨坊',garden:'育苗花房',orchard:'蜂蜜亭',pasture:'牧草谷仓',coffee:'山间品鉴屋'})[id] || (id==='snow'?'雪地茶屋':id==='antarctic'?'南极观测站':atlasNames[PP.DEST.B[id].lmk]);
  function atlasScene(ctx,id,X,Y,sc,big,lv,baked,quietPins) {
    ctx.save();
    ctx.lineJoin='round';ctx.lineCap='round';
    const dot=(x,y,r,col)=>{ctx.fillStyle=col;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill()};
    const path=(points,col,width)=>{ctx.beginPath();for(const [i,p] of points.entries())i?ctx.lineTo(...p):ctx.moveTo(...p);if(width){ctx.strokeStyle=col;ctx.lineWidth=width;ctx.stroke()}else{ctx.closePath();ctx.fillStyle=col;ctx.fill()}};
    if(id){
      PP.CHART.scene(ctx,id,X,Y,sc,big,lampMask(),baked,quietPins);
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
  function mapCraft(id,small=false) {
    if(!id)return [];
    const L=PP.TOWNLIFE,post=L?.district(id);
    const tools=id==='metro'?L?.quays||[]:post?[post]:[];
    const stops=[];
    for(const p of PP.FIELDWORK?.list(id)||[])if(!small||p.current||fp.mapGoal?.site===p.site||fp.auto?.site===p.site)stops.push(p);
    if(!small||post)for(const address of tools)stops.push({u:address.u,v:address.v,address,t:address.nm,kind:'tool'});
    if(!small&&id==='metro')for(const address of PP.QUARTER?.all||[]){
      const arch=PP.QUARTER.bellTrail.includes(address);
      stops.push({u:address.u,v:address.v,address,t:address.nm,kind:arch?'tool':'home',soft:!arch});
    }
    return stops;
  }
  // 小地图会在手账、视野和圆形罗盘的多重裁切中反复画缩小的地形。窄窗中某些驱动会
  // 连同 3D 的共享上下文一起失效。只把这枚小罗盘放到独立的小画布，保留原世界坐标。
  // 画布随第一人称结束释放；大图仍由原入口按需要绘制。
  let compass=null;
  function drawMap(ctx,x,y,w,h,lv,big){
    if(big)return paintMap(ctx,x,y,w,h,lv,big);
    const ratio=Math.min(2.5,Math.max(w<89?2:1.5,ctx.getTransform().a)),pad=9;
    const W=Math.ceil((w+pad*2)*ratio),H=Math.ceil((h+pad*2)*ratio);
    if(!compass){
      const layer=document.createElement('canvas');
      compass=layer.getContext('2d',{willReadFrequently:true});
    }
    const g=compass,m=g.canvas;
    if(m.width!==W||m.height!==H){m.width=W;m.height=H;}
    else{g.resetTransform();g.clearRect(0,0,W,H);}
    g.save();
    let view;
    try{
      g.setTransform(ratio,0,0,ratio,(pad-x)*ratio,(pad-y)*ratio);
      view=paintMap(g,x,y,w,h,lv,false);
    }finally{g.restore();}
    ctx.save();
    ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='low';
    ctx.drawImage(m,x-pad,y-pad,W/ratio,H/ratio);
    ctx.restore();
    return view;
  }
  function paintHollowMap(ctx,X,Y,sc,ink=false){
    const R=PP.RAVINE,S=R.home,tau=Math.PI*2;
    const curve=(length,color,edge,wide)=>{
      ctx.beginPath();
      for(let i=0;i<180;i++){
        const a=i*tau/180-Math.PI,r=length(a);
        ctx.lineTo(X(24+r*Math.cos(a)),Y(24+r*Math.sin(a)));
      }
      ctx.closePath();ctx.fillStyle=color;ctx.fill();
      if(edge){ctx.lineWidth=wide;ctx.strokeStyle=edge;ctx.stroke();}
    };
    ctx.save();
    if(!ink){
    curve(a=>R.outer(a)+.47,'#908169','#655741',.91);
    curve(a=>R.outer(a)-.026,'#8b997c','#ebe2c4',1.04);
    curve(a=>R.outer(a)-1.223,'#b6bd99');
    curve(a=>R.yonder(a)+.276,'#a18e71','#ede1ba',1.092);
    curve(a=>R.yonder(a)-.51,'#719087','#514e45',.9);
    curve(a=>R.cove(a),'#509a9f','#e6e0b6',1.211);
    }
    // 雾林南边是唯一连到谷底的坡道，北边的岩壁隔开林间泉。
    const trace=(width,ink)=>{
      ctx.beginPath();ctx.moveTo(X(S.x-2.806),Y(S.y));
      ctx.lineTo(X(35.277),Y(23.532));
      for(let i=0;i<=72;i++){
        const a=Math.PI*i/72,d=R.yonder(a)+2.631;
        ctx.lineTo(X(24+Math.cos(a)*d),Y(24+Math.sin(a)*d));
      }
      ctx.lineTo(X(20.751),Y(24.707));
      const pass=R.places.find(p=>p.id==='pass');
      if(pass){
        ctx.moveTo(X(24-R.yonder(Math.PI)-2.631),Y(24));
        ctx.lineTo(X(pass.u),Y(pass.v));
      }
      ctx.strokeStyle=ink;ctx.lineWidth=width;ctx.lineJoin=ctx.lineCap='round';ctx.stroke();
    };
    if(ink){
      trace(U.clamp(sc*.39,1.94,5.44),'#58422cb0');
      trace(U.clamp(sc*.228,.88,3.65),'#f9deb1eb');
      ctx.restore();return;
    }
    trace(Math.max(2.381,sc*1.17),'#82735b');trace(Math.max(1.407,sc*.778),'#ebd6a9');
    const room=(u,v,rx,ry,col)=>{
      ctx.fillStyle=col;ctx.strokeStyle='#614a36';ctx.lineWidth=.856;
      ctx.fillRect(X(u-rx),Y(v-ry),2*rx*sc,2*ry*sc);
      ctx.strokeRect(X(u-rx),Y(v-ry),2*rx*sc,2*ry*sc);
    };
    room(S.x,S.y,S.half,S.wide,'#dbc59d');
    room(36.4,18.355,1.226,.402,'#a6bfbc');
    room(39.284,29.667,1.554,.39,'#81976f');
    ctx.fillStyle='#ebd6a9';ctx.fillRect(X(S.x-S.half-.38),Y(S.y-1.247),.791*sc,2.494*sc);
    ctx.restore();
  }
  function paintMap(ctx, x, y, w, h, lv, big) {
    const destination = destId();
    const A=PP.ATLAS, art=A.warm(destination,lv);
    const md=destination&&art?.failed?PP.CHART.plate(destination):null;
    const [u0,v0,u1,v1]=A.area(destination,lv);
    const hollow=!destination&&lv===0;
    const fit=Math.min(w/(u1-u0),h/(hollow?32:v1-v0));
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
    const view={X,Y,sc,cu,cv,x,y,w,h,s:sc,id:destination,full:big,sea:false,labels:[],fov:fpFov(),baked:!!art?.loaded};
    ctx.save();
    if(big)mapRound(ctx,x,y,w,h,13);
    else{ctx.beginPath();ctx.arc(x+w/2,y+h/2,w/2,0,Math.PI*2);}
    ctx.clip();A.base(ctx,x,y,w,h,false,big,cu,cv,sc,!destination);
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
        if(L2===0){
          paintHollowMap(ctx,X,Y,sc);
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
    const section=view.section=big&&destination==='metro'&&sc<8.1&&h>=86?(bigMap?.shelf||'fair'):null;
    const quietPins=section&&section!=='walk';
    atlasScene(ctx,destination,X,Y,sc,big,lv,view.baked,quietPins);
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
    if(hollow&&view.baked)paintHollowMap(ctx,X,Y,sc,true);
    if(!destination)PP.ATLAS.spiral(ctx,view,lv);
    // 泉池按实际敞口绘制，不能被地表底图吞掉。
    if(!destination&&lv===1&&PP.CITY){
      ctx.fillStyle='#80acaf';ctx.strokeStyle='#d4d6b6';ctx.lineWidth=1.54;ctx.beginPath();
      PP.CITY.SHORE.forEach(([u,v],i)=>i?ctx.lineTo(X(u),Y(v)):ctx.moveTo(X(u),Y(v)));
      ctx.closePath();ctx.fill();ctx.stroke();
    }

    if(!destination&&lv===1&&fp.swim&&fp.beacon){
      const route=seaRoute();
      if(route)PP.SPRING_GUIDE.hud.line(ctx,route,X,Y,big);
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
    const front=p=>!section||p.kind==='gate'||p.kind==='berth'||p.kind==='tide'||A.shelf(p)===section;
    const labels=destination?[
      ...mapCraft(destination,!big).filter(s=>!s.soft),
      ...(!PP.DEST.local(destination)?[{...PP.DEST.landmark(destination),t:landmarkName(destination)||'当地工坊',kind:'landmark'}]:[]),
      {...PP.DEST.GATE,t:'回程传送门',kind:'gate'},
      ...(PP.DEST.local(destination)?.sites||[]).map(address=>({...address,t:address.nm,address})),
      ...(PP.DEST.local(destination)?.extras||[]).map(address=>({...address,t:address.nm,address,soft:1})),
      ...shoreLabels(destination),
      ...(big&&destination==='metro'?mapCraft(destination).filter(s=>s.soft):[])
    ]:mapLabels(lv);
    if(!destination&&lv===1&&PP.CITY&&F.GATEI){
      labels.unshift({u:F.GATEI.door[0],v:F.GATEI.door[1],t:'传送门',kind:'gate'},{u:25,v:4,t:'林间泉',kind:'water'});
    }
    const berth=chartBerth(destination,lv);
    if(berth)labels.unshift(berth);
    const station=chartTrain(destination,lv);
    if(station)labels.unshift(station);
    if(!destination&&lv>=1)A.courtyardPaths(ctx,view,lv);
    A.route(ctx,view,fp,lv);
    const occupied=[];
    const reserve=(px,py,r)=>occupied.push([px-r,py-r,2*r,2*r]);
    const portScale=big&&destination==='metro'?sc:0;
    const radAt=(k,r)=>!portScale?A.mapRadius(k,r,sc):A.portRadius(k,r,sc);
    const needle=chartLevel()===lv||destination?A.locate(view,fp,big&&bigMap?.stops):null;
    if(needle)reserve(needle.px,needle.py,needle.ideal*1.26);
    if(hollow&&big)reserve(X(24),Y(24),2.02*sc);
    if(destination&&big&&!quietPins){
      for(const a of PP.DEST.wildPositions(destination))reserve(X(a.u),Y(a.v),radAt('animal',11.4)+1);
      for(const s of PP.COUNTRY.sites(destination))reserve(X(s.u),Y(s.v),radAt('station',Math.min(11.5,Math.max(7.56,sc*1.15)))+1.15);
      for(const [u,v]of PP.DEST.lamps(destination))reserve(X(u),Y(v),radAt('lamp',7.5)+1);
    }
    if(section)labels.sort((p,q)=>Number(front(q))-Number(front(p)));
    const marker=p=>!destination&&lv===0?A.pinKind(p):p.kind==='tide'||p.kind==='berth'||p.kind==='field'||p.kind==='home'||p.kind==='tool'?p.kind:p.kind==='gate'?'gate':p.kind==='landmark'?'home':p.kind==='water'?'water':
      p.address?p.kind==='fish'?'fish':p.soft?'ruin':'shop':null;
    for(const pin of labels){
      const k=marker(pin);
      if(!k||!big&&w<89&&k!=='gate'&&k!=='berth'&&k!=='tide'&&!(pin.address&&pin.address===fp.mapGoal?.address))continue;
      const px=X(pin.u),py=Y(pin.v),size=radAt(k,big?k==='gate'?12:k==='home'?11:9:k==='gate'?6.75:5.17);
      const rad=big&&(!portScale||k==='gate')?A.markRoom(needle,px,py,size,k):size;
      if(!front(pin)){
        const mote=U.clamp(1.1*sc,1.53,2.44);
        reserve(px,py,mote+.76);ctx.save();ctx.beginPath();ctx.arc(px,py,mote,0,Math.PI*2);
        ctx.fillStyle=k==='home'?'#3d624f':k==='tool'?'#694c61':'#304455';
        ctx.strokeStyle='#fffce9';ctx.lineWidth=1.06;ctx.fill();ctx.stroke();ctx.restore();continue;
      }
      reserve(px,py,rad+1);
      if(pin.current){
        const scale=big?Math.min(1,rad/8.5):.575;
        const outline=A.markRoom(needle,px,py,rad+3.47*scale,k);
        if(outline>rad+.25){
          ctx.save();ctx.beginPath();ctx.arc(px,py,outline,0,Math.PI*2);
          ctx.strokeStyle='#fbf8ef';ctx.lineWidth=3.9*scale;ctx.stroke();
          ctx.strokeStyle='#a54235';ctx.lineWidth=1.82*scale;ctx.stroke();ctx.restore();
        }
      }
      if(!big&&(k==='gate'||k==='tide')){
        const dx=px-x-w/2,dy=py-y-h/2,d=Math.hypot(dx,dy),len=Math.min(w,h)/2-rad-6;
        if(d>len){A.medallion(ctx,k,x+w/2+dx/d*len,y+h/2+dy/d*len,rad);continue;}
      }
      A.medallion(ctx,k,px,py,rad,null,false,pin);
    }
    if(!destination&&lv!==0&&(big||w>=89))for(const o of G.pets){
      if(o===fp.p||o.held)continue;
      const qq=o.isleSpot||o.ip;
      if(!qq||(o.isleLv??qq.lv)!==lv)continue;
      const px=X(qq.u),py=Y(qq.v),r=radAt('animal',big?10:4.9);
      A.medallion(ctx,'animal',px,py,r,big&&r>=6.42?PP.CHART.portrait(o.d):null);
      reserve(px,py,r);
    }
    if(big){
      A.borders(view,occupied);
      if(!destination){
        // 没有图标的房间仍能从门心和庭院点入。自己的题签可贴在门前，旁人的路名应另找留白。
        for(const p of labels)if(p.t&&!marker(p)&&(!p.soft||p.outdoor)&&p.u!=null&&p.v!=null){
          occupied.push([X(p.u)-1.9,Y(p.v)-1.9,3.8,3.8,p]);
        }
        const priority=p=>p.room&&!p.hut||p.kind==='stair'?0:p.kind==='lift'||p.kind==='gate'||p.kind==='berth'||p.kind==='tide'?1:p.hut?3:2;
        labels.sort((a,b)=>priority(a)-priority(b));
      }
      const inMargin=A.marginNames(ctx,view,labels,occupied,front);
      for(const l of labels){
        if(!l.t||!front(l)||inMargin?.has(l))continue;
        const fs=U.clamp(sc*1.66,section?12.94:11.54,14.75),px=X(l.labelU??l.u),py=Y(l.labelV??l.v),hasPin=!!marker(l);
        ctx.font=(l.soft?500:560)+' '+Math.round(fs*4)/4+'px '+A.body;
        if('letterSpacing' in ctx)ctx.letterSpacing='.16px';
        // 最矮的横窗里仅保留隘口本名。目录、预览仍写明这条路通往第一层。
        const tag=l.hut?l.t.replace(/^.+?的/,''):hollow&&l.hollow==='pass'&&h<146?l.t.split(' · ')[0]:l.t;
        const train=l.kind==='tide',tw=ctx.measureText(tag).width+(train?32:13),th=fs+8;
        if(px<x||py<y||px>x+w||py>y+h)continue;
        const step=hasPin?Math.max(26,th/2+16):th+2;
        const offsets=[...(hasPin?[]:[[0,0]]),[0,step],[0,-step],[tw/2+17,0],[-tw/2-17,0]];
        if(hasPin&&destination){
          // 同一分册的门牌都在街口时，沿两侧屋檐借出斜向短距离。不要把字推到邻居院内。
          const side=px<x+w*.5?-1:1;
          for(const d of [side,-side])for(const dy of [1,-1]){
            offsets.push([d*(tw*.36),dy*step],[d*(tw*.5+16),dy*step*.66]);
          }
        }
        if(hollow){
          const dx=l.hollow==='pass'?-1:l.hollow==='shelter'?1:0;
          const dy=l.kind==='stair'||l.hollow==='spring'?-1:1;
          if(l.hollow==='spring'){
            // 站在池西的石滩取水。字向下移出水面，细线仍指向实际落脚点。
            const gap=U.clamp(2.17*sc+th*.5,step,step*2.7);
            offsets.unshift([-tw*.24,gap],[-tw*.43,-gap-2.02*sc],[-tw*.54,gap]);
          }else offsets.unshift([0,dy*step]);
          offsets.push([0,dy*(step+th)],[(dx||1)*(tw/2+17),dy*step],[-tw/2-17,-dy*step]);
          const edge=dx||Math.sign(px-x-w*.5),inset=d=>U.clamp(px+d,x+tw*.5+7,x+w-tw*.5-7)-px;
          if(dx){
            // 竖窗中西壁隘口和小屋靠近画幅两端。让文字往纸内挪，门的位置不变。
            for(const a of [inset(0),inset(dx*tw*.5)])for(const b of [-step,step,-step-th-4,step+th+4])offsets.push([a,b]);
          }
          // 矮窗沿谷两侧借白，留出石阶和门洞之间的过路位置。
          if(h<178)for(const a of [inset(edge*(tw*.5+16)),inset(edge*tw*.41),inset(-edge*tw*.41)]){
            for(const b of [0,dy*step,-dy*step])offsets.push([a,b]);
          }
        }
        if(train){
          // 岸口贴着主人、船标或传送门时把站名向海上引出，定位与点击终点仍在岸上。
          const bank=(px<x+w*.5?-1:1)*(tw*.5+24);
          for(const d of [1,-1,1.72,-1.72,2.12,-2.12]){
            offsets.push([bank,d*step],[-bank,d*step]);
          }
        }
        if(l.hut&&sc<9)continue;
        if(!destination&&l.soft&&sc<5.1)continue;
        // 同一图幅固定门牌，不因鼠标晃动而换位。优先让开实际连廊和台阶。
        let best=Infinity,box=null;
        for(const [a,b] of offsets){
          const sx=px+a,sy=py+b,rect=[sx-tw/2,sy-th/2,tw,th];
          if(rect[0]<x+6||rect[0]+tw>x+w-6||rect[1]<y+6||rect[1]+th>y+h-6||
              occupied.some(o=>o[4]!==l&&rect[0]<o[0]+o[2]+2.35&&rect[0]+tw>o[0]-2.35&&rect[1]<o[1]+o[3]+2.35&&rect[1]+th>o[1]-2.35))continue;
          let cost=0;
          if(!destination&&l.room&&(a||b)){
            // 让开主角时把字向天坑外沿排，避免把房名放到环廊另一端。
            const du=px-X(24),dv=py-Y(24),angle=(du*a+dv*b)/Math.max(1,Math.hypot(du,dv)*Math.hypot(a,b));
            if(angle<-.53&&sc<7.2)continue;
            cost=.41-.39*angle;
          }
          if(view.walkway&&(!l.room||a||b))for(const [u,v] of view.walkway){
            if(Math.abs(sx-u)<tw*.5+3&&Math.abs(sy-v)<th*.5+3)cost++;
            if(cost>=best)break;
          }
          if(!destination&&cost&&(l.soft||l.address))continue;
          if(cost<best){best=cost;box=rect;}
          if(!best)break;
        }
        if(!box)continue;
        const offsetX=box[0]+tw/2-px,offsetY=box[1]+th/2-py;
        if(!destination&&!hasPin&&l.room||train||hollow&&(l.hollow==='spring'||Math.hypot(offsetX,offsetY)>step+1)||hasPin&&Math.abs(offsetX)>1&&Math.abs(offsetY)>1){
          const dx=box[0]+tw/2-px,dy=box[1]+th/2-py,d=Math.hypot(dx,dy);
          if(d>2){
            ctx.save();ctx.lineCap='round';
            const start=hasPin||hollow?Math.min(.81,10.25/d):0;
            ctx.beginPath();ctx.moveTo(px+dx*start,py+dy*start);ctx.lineTo(px+dx,py+dy);
            ctx.strokeStyle='#fffdf2';ctx.lineWidth=2.29;ctx.stroke();
            ctx.strokeStyle='#446579';ctx.lineWidth=1.02;ctx.stroke();
            if(!hasPin){
              ctx.beginPath();ctx.arc(px+dx*start,py+dy*start,2.02,0,Math.PI*2);
              ctx.fillStyle='#365268';ctx.fill();ctx.lineWidth=.89;ctx.strokeStyle='#fffaef';ctx.stroke();
            }
            ctx.restore();
          }
        }
        occupied.push(box);
        const tx=box[0]+tw*.5+(train?9:0),ty=box[1]+th*.5+.36;
        // 地名和底图隔一层窄纸背，色阶稍浅。只有真正的行程目标才落朱墨。
        mapRound(ctx,...box,5.3);ctx.fillStyle=l.soft?'#fcfbf1ea':'#fffdf4f5';ctx.fill();
        ctx.strokeStyle=l.current?'#a54235':'#355c704a';ctx.lineWidth=l.current?1.44:.76;ctx.stroke();
        ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=l.current?'#a54235':l.soft?'#3e5e66':'#203746';
        if(train)A.mark(ctx,'tide',box[0]+13,box[1]+th*.5,Math.min(17,fs+3),'#375a70',1.76);
        ctx.fillText(tag,tx,ty);
        view.labels.push({x:box[0],y:box[1],w:tw,h:th,p:l});
      }
    }
    if(destination&&fp.bank)drawBank(ctx,X,Y,big);
    if(needle)A.pilot(ctx,view,fp,needle);
    ctx.restore();
    A.border(ctx,view);
    return view;
  }
  let miniR = null;
  // 地图目录、图钉和游标预览共用实际落脚点。门扇、水面和艇身都不能站人。
  function homeWalkPoint(m,p){
    if(p.kind==='water'){
      return [25,9.631];
    }
    if(p.kind==='gate'&&p.hollow!=='pass')return gateAddress().stand;
    if(p.address)return addressStand(p.address)||[p.u,p.v];
    if(p.room)return roomFloor(m.lv,p.u,p.v,p.room)||[p.u,p.v];
    if(m.lv>0&&Math.hypot(p.u-24,p.v-24)<6.45){
      const stair=m.stops.find(a=>a.kind==='stair');
      if(stair)return [stair.u,stair.v];
    }
    return [p.u,p.v];
  }
  // 只预览本次翻到的目录。人物、家具、可走地板或层数改变时丢弃旧路线。
  function planFolio(m){
    const q=fp.q;
    if(fp.swim||fp.lift||fp.air||q.lv<0||!vox||voxB||vox.dest||!navReady(1.375))return null;
    if(voxB||navC?.V!==vox)return null;
    let book=m.walks;
    if(!book||book.floor!==m.lv||book.nav!==navC||q.lv!==book.lv||
        Math.hypot(q.u-book.u,q.v-book.v)>.046){
      book=m.walks={u:q.u,v:q.v,lv:q.lv,floor:m.lv,nav:navC,lines:new Map()};
    }
    const limit=performance.now()+1.273;
    let warm=0;
    return (p,hot=false)=>{
      const k=[p.u,p.v,p.kind,p.t].join('/');
      if(book.lines.has(k))return book.lines.get(k);
      if(!hot&&(warm>1||warm&&performance.now()>=limit||fp.auto))return;
      warm++;
      const [u,v]=homeWalkPoint(m,p);
      const pts=fpPlan(q,u,v,m.lv);
      if(!pts?.length){book.lines.set(k,null);return null;}
      let a=q,span=0,ring=0,hall=0,turn=0;
      for(const b of pts){
        const d=Math.hypot(b.u-a.u,b.v-a.v),n=Math.max(1,Math.ceil(d/.74));
        span+=d;
        if(q.lv===m.lv)for(let j=0;j<n;j++){
          const f=(j+.5)/n,x=a.u+(b.u-a.u)*f,y=a.v+(b.v-a.v)*f;
          const r=Math.hypot(x-24,y-24);
          if(r>8.21&&r<10.91){
            ring+=d/n;
            turn+=((x-24)*(b.v-a.v)-(y-24)*(b.u-a.u))/(r*n);
          }
          if(q.lv===1&&F.roomAt(x,y,q.lv)?.id==='hall')hall+=d/n;
        }
        a=b;
      }
      const length=Math.round(span);
      const via=q.lv!==m.lv?(m.lv===0?'沿崖下到林谷':q.lv===0?'沿崖返回家园':'沿石阶'+(m.lv>q.lv?'上':'下')+'楼'):
        m.lv===0?(ring>3.96?'沿南坡林道':''):
        p.wing&&F.roomAt(q.u,q.v,q.lv)?.id!==F.RM[p.room]?.parent?'从'+p.wing+'进':
        hall>1.2&&p.room!=='hall'&&F.roomAt(q.u,q.v,q.lv)?.id!=='hall'?'穿过门厅':
        ring>3.96?(Math.abs(turn)<3.12?'沿环廊走':turn>0?'顺时针沿环廊':'逆时针沿环廊'):'';
      const line={pts,i:0,u,v,span,length,via,name:p.t};
      book.lines.set(k,line);
      return line;
    };
  }
  function drawMapPanel(ctx, x0, y0, w, h) {
    const m=bigMap,id=destId(),D=PP.DEST,local=D.local(id);
    const guests=id?D.wildPositions(id):[];
    const gate={...D.GATE,t:'回程传送门',kind:'gate'};
    const house=id?{...D.landmark(id),t:landmarkName(id)||'当地工坊',kind:'landmark'}:null;
    const animals=guests.map(a=>({...a,t:PP.SPECIES[a.species]?.name||'小动物',animal:a.pk,picture:PP.CHART.portrait(a)}));
    const lamps=id?D.lamps(id).map(([u,v],i)=>({u,v,t:D.lampNames?.(id)?.[i]||['南径灯','岔路灯','东径灯','日晒床灯','脱壳机灯'][i]||'路灯 '+(i+1),lamp:i,off:!!(lampMask()&(1<<i))})):[];
    const stops=local?[
      ...(local.sites||[]).map(address=>({...address,t:address.nm,address})),
      ...shoreLabels(id),
      ...mapCraft(id),
      ...(local.extras||[]).map(address=>({...address,t:address.nm,address})),
      ...animals,gate,...lamps
    ]:id?[
      ...mapCraft(id),house,gate,...animals,...shoreLabels(id),
      ...PP.COUNTRY.sites(id).map(site=>({...site,t:site.kind==='plot'?(site.i+1)+' · '+(PP.econ.ITEMS[PP.econ.CROPS[PP.COUNTRY.state(site)?.crop]?.item]?.name||'待播种'):site.nm,site,off:PP.COUNTRY.action(site).verb==='wait'})),
      ...lamps
    ]:mapLabels(m.lv).filter(p=>p.t&&(!p.soft||p.outdoor));
    if(!id&&m.lv===1&&F.GATEI&&PP.CITY){
      stops.splice(1,0,{u:F.GATEI.door[0],v:F.GATEI.door[1],t:'传送门',kind:'gate'},{u:25,v:4,t:'林间泉',kind:'water'});
    }
    const station=chartTrain(id,m.lv);
    if(station)stops.splice(Math.max(0,stops.findIndex(p=>p.kind==='gate')+1),0,station);
    const berth=chartBerth(id,m.lv);
    if(berth)stops.splice(Math.max(0,stops.findIndex(p=>p.kind==='gate')+1),0,berth);
    if(!id){
      // 从回家到出发，再沿环廊看生活用房。窗间随正屋放在后半册。
      const order=m.lv===1?['hall','stair','lift','gate','tide','berth','water','green','kitchen','dining','laundry','store','workshop','shed']:
        m.lv===2?['cockpit','living','library','stair','lift']:['bedroom','bath','attic','stair','lift'];
      const rank=p=>{
        const key=p.hut?F.RM[p.room]?.parent:p.room||p.kind;
        const i=order.indexOf(key);
        return p.hut?order.length+(i<0?order.length:i):i<0?order.length*2+1:i;
      };
      stops.sort((a,b)=>rank(a)-rank(b));
    }
    m.stops=stops;
    const title=id?D.N(id):'浮岛城堡';
    const group=id?PP.ROUTES.groups.find(q=>q.ids.includes(id))?.name||'旅行':m.lv===0?'崖下':'我的家园';
    const kicker=id==='metro'?PP.VELLORA.port:group+'   /   '+(id?'漫游地图':'楼层图鉴');
    const n=id?PP.COUNTRY.sites(id).filter(s=>PP.COUNTRY.action(s).verb!=='wait').length:0;
    const next=stops.find(p=>p.current),job=PP.FIELDWORK?.book[id];
    const follow=job&&PP.FIELDWORK.revisit(id);
    const tip=fp.swim&&!id?'按住 I 跟随水流回到浅滩，按 E 上岸':
      !id&&m.lv===0?'西壁隘口通往第一层，东侧石阶回家':
      !id&&m.lv===1&&station?'点潮汐线车站，到岸边再点「上车看海」':
      id==='metro'?'点选店铺、作坊或街坊，沿小路走到门边':
      next?(follow?.title||job.title)+'　·　'+next.site.nm+'　'+PP.FIELDWORK.action(next.site):
      follow?'◇ '+follow.title+'　·　'+follow.site.nm+'　'+PP.FIELDWORK.action(follow.site):
      job?job.title+'　·　'+job.outcome:
      id==='brook'?'三处临水钓位，走到岸边按 L 抛竿':
      id?(D.B[id].country?'现在有 '+n+' 处可打理，走近按 E 互动':
      D.B[id].wl!=null?guests.length+' 只动物 · 点小鱼走到岸边，按 L 抛竿':
      guests.length+' 只动物栖息在这里，点头像走近观察'):
      '你在'+F.NAME[chartLevel()]+'   ·   点选楼层可查看房间和通道';
    const guide=!id?planFolio(m):null;
    PP.ATLAS.panel(ctx,m,x0,y0,w,h,{id,fp,stops,title,kicker,drawMap,here:chartLevel(),tip,guide});
  }
  function mapZoom(m,z,x,y){
    const r=m.r;
    // 下一帧才会交付缩放后的地图和目录。保留上方工具键，让连按 +/- 仍然生效。
    m.links=[];m.r=null;
    m.controls=m.controls?.filter(c=>!c[4].startsWith('shelf:')&&c[4]!=='prev'&&c[4]!=='next');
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
  function toggleMap() { if (!fp||fp.depth&&!bigMap&&!vale.mapReady()) return; bigMap = bigMap ? null : { lv: chartLevel(), z: 1 }; fpMenu = false; if(bigMap){fp.keys.clear();if(fp.swim)fp.vz=0;fp.mapGoal=null;lookFree();} fpBar(); }
  function mapClick(x, y) {
    const m = bigMap; if (!m) return;
    const A=PP.ATLAS,pt={mx:x,my:y};
    for(const t of m.tabs||[])if(A.inside(pt,t)){
      if(m.lv!==t[4]){m.lv=t[4];m.page=0;mapZoom(m,1);m.links=[];m.r=null;}
      return;
    }
    if(m.close&&A.inside(pt,m.close)){toggleMap();return;}
    for(const c of m.controls||[])if(A.inside(pt,c)){
      const k=c[4];
      if(k==='sail'){flightDeck?.chartOpen();return;}
      if(k.startsWith('shelf:')){
        m.shelf=k.slice(6);m.page=0;m.links=[];m.r=null;
        m.controls=m.controls.filter(c=>c[4]!=='prev'&&c[4]!=='next');return;
      }
      if(k==='next'||k==='prev'){
        m.page=((m.page||0)+(k==='next'?1:-1)+m.pages)%m.pages;
        // 目录按帧绘制。翻页后立刻停用旧矩形，防止紧接的一次点击走向上一页目标。
        m.links=[];return;
      }
      if(k==='list'){const open=!m.open;mapZoom(m,1);m.open=open;return;}
      mapZoom(m,k==='home'?1:m.z*(k==='in'?1.32:1/1.32));return;
    }
    if(!m.r)return;
    const r=m.r,side=m.z===1&&m.links?.find(b=>x>=b.x&&x<=b.x+b.w&&y>=b.y&&y<=b.y+b.h);
    if(!side&&m.overlay){if(!A.inside(pt,m.overlay))mapZoom(m,1);return;}
    if(!side&&(x<r.x||x>r.x+r.w||y<r.y||y>r.y+r.h)){
      if(!m.frame||!A.inside(pt,m.frame))toggleMap();
      return;
    }
    const tag=A.labelAt(r,x,y);
    const nearest=!tag&&!side?A.nearest(r,m.stops,x,y):null;
    const pin=nearest;
    const link=side||tag&&{p:tag}||pin&&{p:pin};
    if(destId()&&fp.swim){
      const p=link?.p,id=destId(),address=p?.kind==='gate'?gateAddress():p?.address;
      const [u,v]=addressStand(address)||[p?.u??r.cu+(x-r.x-r.w/2)/r.sc,p?.v??r.cv+(y-r.y-r.h/2)/r.sc];
      if(!PP.DEST.inside(u,v,.15,id))return PP.ui.toast('在岛上选一个落脚点。',1.4);
      const water=waterAt(u,v),dry=!water||PP.DEST.walkZ(id,u,v)>=water.z-.55;
      const goal=p||dry?{id,u,v,lv:1,address,site:p?.site,animal:p?.animal,learn:p?.kind==='landmark'}:null;
      return seekBank(goal);
    }
    if(link?.p?.kind==='gate'&&link.p.hollow!=='pass'&&!fp.swim)return walkAddress(gateAddress());
    if(link?.p?.address){
      if(fp.swim)return PP.ui.toast('请先游到岸边');
      return walkAddress(link.p.address);
    }
    if(link?.p?.site?.field)return countryGo(link.p.site);
    if(link){x=r.X(link.p.u);y=r.Y(link.p.v);}
    let u = r.cu + (x - r.x - r.w / 2) / r.sc, v = r.cv + (y - r.y - r.h / 2) / r.sc;
    const a=area();
    if(!destId()&&link)[u,v]=homeWalkPoint(m,link.p);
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
      const quietPins=r.section&&r.section!=='walk';
      const hit=link?.p?.animal||(!link&&!quietPins && PP.DEST.wildPositions(destId()).find(a=>Math.hypot(r.X(a.u)-x,r.Y(a.v)-y)<8.6)?.pk);
      if(hit){
        fp.auto=null;fp.mapGoal={id:destId(),animal:hit,lv:1};
        bigMap=null;fpBar();return;
      }
      const {GATE}=PP.DEST,at=PP.DEST.landmark(destId());
      const lamp=!quietPins&&PP.DEST.lamps(destId()).find(([u,v])=>Math.hypot(x-r.X(u),y-r.Y(v))<(link ? .01 : 6.5));
      if(lamp)[u,v]=lamp;
      else if(!local&&Math.hypot(x-r.X(at.u),y-r.Y(at.v))<14){u=at.u;v=at.v+6;}
      else if(Math.hypot(x-r.X(GATE.u),y-r.Y(GATE.v))<14)return walkAddress(gateAddress());
    }
    if(fp.swim){if(!destId()){bigMap=null;guideSpring(false);fpBar();}else PP.ui.toast('请先游到岸边');return;}
    let entry=link?.p.kind==='water';
    if(!destId()&&!link && m.lv===1 && F.GATEI && PP.CITY){
      const [dx,dy]=F.GATEI.door;
      if(Math.hypot(x-r.X(dx),y-r.Y(dy))<=15 || (Math.abs(x-r.X(dx+7))<22&&Math.abs(y-r.Y(dy))<11)){
        return walkAddress(gateAddress());
      }else if(PP.CITY.inPond(u,v)){
        u=25;v=9.631;entry=true;
      }
    }
    if(!destId()&&!link&&m.lv>0&&Math.hypot(u-24,v-24)<6.45){
      const s=m.stops.find(p=>p.kind==='stair');
      if(s){u=s.u;v=s.v;}
    }
    if (destId() ? !PP.DEST.inside(u,v,.4,destId()) : !entry&&!a.inF(m.lv, u, v)) { PP.ui.toast('那儿没有地面，点有颜色的地方', 1.4); return; }
    const goal={u,v,lv:m.lv,id:destId(),lift:!destId()&&link?.p?.kind==='lift'};
    if(!destId()&&m.lv===0&&link?.p?.hollow==='pass'){
      goal.address={u,v,lv:0,hollow:'pass',yaw:Math.PI,pitch:-.153};
      if(fp.q.lv===0&&Math.hypot(fp.q.u-u,fp.q.v-v)<.32){bigMap=null;fpBar();return faceAddress(goal.address);}
    }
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
        const a=d/dist,h=(z+normalEye())*(1-a)+(Z[lv]+height)*a;
        if(vAt(V,x+(u-x)*a,y+(v-y)*a,h)===1){clear=false;break;}
      }
      if(!clear)continue;
      if(lv===fp.q.lv&&Math.hypot(x-fp.q.u,y-fp.q.v)<.12)return faceAddress(target);
      const pts=fpPlan(fp.q,x,y,lv),end=pts?.at(-1);
      if(!end||end.lv!==lv||Math.hypot(end.u-x,end.v-y)>.44)continue;
      fp.auto={pts,i:0,address:target,hint:'去'+fname(room)+'的'+target.name};bigMap=null;fpBar();
      return;
    }
    PP.ui.toast('暂时走不过去，请在布置里检查周围的空间。',2.2);
  }
  function startMapWalk({u,v,lv,site,animal,cafe,learn,address,exhibit,lift,fieldAct}) {
    if(fp.lift)return;
    // 地图点站与方向键都是玩家主动接管。饮用已经结算，撤掉手中道具后立即循路。
    if(fp.p.action==='fed'){
      fp.p.interrupt(true);fp.p.run('fp',A.fpCtl);
      fp._wa=null;fp._vmPose=null;
    }
    if(lift&&fp.q.lv===lv&&Math.hypot(u-fp.q.u,v-fp.q.v)<.3){bigMap=null;fpBar();return liftFace();}
    if(exhibit)return walkExhibit(exhibit);
    if(cafe)return coffeeRoute(cafe);
    if(animal)return watchWalk(animal);
    if(site){
      const route=site.field?fieldRoute(site):countryRoute(site);
      if(!route){PP.ui.toast('这边有遮挡，换个方向靠近'+site.nm,2);return;}
      if(!route.length&&!site.field&&site.kind!=='mill'&&site.kind!=='pump'&&site.kind!=='press')return countryFace(site,fieldAct);
      fp.auto={pts:route,i:0,site,fieldAct};bigMap=null;fpBar();
      if(!guided()||!PP.firstWalk.read()?.nursery)fp.auto.hint='去'+site.nm;
      return;
    }
    if(address&&lv===fp.q.lv&&Math.hypot(u-fp.q.u,v-fp.q.v)<.32)return faceAddress(address);
    const shop=learn&&workshopAt(destId());
    if(shop){
      const stand=shop.stance(destId());
      if(!shop.approach(destId(),fp.q))return learn==='try'?lmkUse():shop.faceBench(destId(),fp);
      u=stand.u;v=stand.v;
    }
    const pts = fpPlan(fp.q, u, v, lv);
    if (!pts || !pts.length) { PP.ui.toast('那儿走不过去（被东西挡住了），换个地方试试', 1.6); return; }
    fp.auto = { pts, i: 0, learn, address, lift }; if (fp.p.action !== 'fp') { fp.p.interrupt(true); fp.p.iw = null; fp.p.isleSpot = null; fp.p.run('fp', A.fpCtl); }
    if(!lift&&!guided()&&learn!=='try')fp.auto.hint=address?.name?'去'+address.name:'前往标记处';
    bigMap = null; fpBar();
  }
  // ---- 每一帧 ----
  // 一次采样共用一个时间轴。输入、行动和物件先落到场景，再根据玩家的镜头投影。
  const WORK_KIND = { isleFish: ['fish', '正在钓鱼', 10], isleDrink: ['use', '正在喝水', 3], isleMail: ['use', '正在看信箱', 2], isleUse: ['use', '正在用', 4], fed: ['eat', '正在吃', 2.5], isleStoke: ['use', '正在添柴', 6] };
  function actorIntent(now){
    const p = fp.p, a = p.action, fw = fp.work && now - fp.work.t0 < fp.work.dur ? fp.work : null, wk = WORK_KIND[a] || (fw ? [fw.tool||'hand', fw.label, fw.dur / 1000] : null), t = now / 1000; /* 加工工坊做东西时准星上方也有进度 */
    if (fp._wa !== a) { if (fp._wa && WORK_KIND[fp._wa] && (!a || a === 'fp')) fp._done = { t: now, tx: WORK_KIND[fp._wa][1].replace('正在', '') + '完成' }; fp._wa = a; fp._wt = now; }
    let kind = wk ? wk[0] : fp.wood ? 'wood' : fp.fish ? 'rod' : 'hand'; /* 手里拿什么看正在干什么（钓鱼拿鱼竿、浇水拿水壶），不用自己切 */ const el = wk ? (now - (WORK_KIND[a] ? fp._wt : fw.t0)) / 1000 : 0;
    if (wk && p.tool && p.tool.k === 'can') kind = 'water'; else if (wk && p.tool && p.tool.k === 'basket') kind = 'harvest';
    const dt = U.clamp((now - (fp._hn || now)) / 1000, 0, 0.1); fp._hn = now;
    const sm=k=>1-Math.exp(-dt*k);
    const feet=PP.GROUND_STEP.frame(fp);
    const moving = feet?feet.weight>.017:fp.keys.has('f') || fp.keys.has('b') || fp.keys.has('l') || fp.keys.has('r') || !!fp.auto || !!fp.cookApproach || !!fp.wheel?.walking || !!fp.pierApproach?.walking || !!fp.stair?.landed, walking = (!!feet || !fp.planted) && !fp.air && !fp.swim && moving;
    fp._hwk = feet?feet.weight*(1+.4*feet.run):(fp._hwk || 0) + ((walking ? (fp.keys.has('run') ? 1.4 : 1) : 0) - (fp._hwk || 0)) * sm(6); // 走 / 停：晃动幅度慢慢起、慢慢收
    const tap=fp.useT?U.clamp((now-fp.useT)/420,0,1):1;
    return fp._vmPose={t,dt,moving,walking,tap,kind,el,walk:fp._hwk||0,ph:fp.bob,
      action:kind==='eat'?kind:fw?.verb||kind,dur:wk?wk[2]:0,wk,label:wk?.[1]||''};
  }
  // 角色占有体积。近墙时先把整个身子向后收，让鼻尖与双眼都留在墙的同一侧。
  // 穿门的两三步，换景判定点落到眼睛下方。换到门的另一边时眼位连续，仍可立即回身。
  // 门柱前的落脚点由路线和按键决定。用同一层的实体墙、梁和家具，
  // 给肩膀留出宽度。求解只改变主角站姿的中心，脚下碰撞点与路线目标不动。
  const roomSpaces=new WeakMap();
  function roomClearance(f,q,V){
    const r=U.clamp(.129*f.height+.104,.812,.966);
    const {nx,ny,nz,u0,v0,z0,g}=V,span=nx*ny;
    const a=Math.floor((q.u-u0)/VX),b=Math.floor((q.v-v0)/VX);
    const base=Math.abs(q.z-Z[q.lv])<2?Z[q.lv]:q.z;
    const begin=Math.max(0,Math.floor((base+1.017-z0)/VZ));
    const end=Math.min(nz-1,Math.floor((base+Math.min(7.625,f.height+.092)-z0)/VZ));
    let cache=roomSpaces.get(g);
    if(!cache||cache.a!==a||cache.b!==b||cache.begin!==begin||cache.end!==end){
      const columns=[];
      for(let j=Math.max(0,b-9);j<=Math.min(ny-1,b+9);j++)for(let i=Math.max(0,a-9);i<=Math.min(nx-1,a+9);i++){
        const baseIndex=i+j*nx;
        let k=end;
        while(k>=begin&&g[baseIndex+k*span]!==1)k--;
        // 矮坐垫只需避开小腿，长过肘部的桌边和直通梁顶的柱子才需要让出肩宽。
        if(k>=begin)columns.push(u0+(i+.5)*VX,v0+(j+.5)*VX,U.clamp((z0+(k+1)*VZ-base-3.41)/1.43,0,1));
      }
      cache={a,b,begin,end,columns};
      roomSpaces.set(g,cache);
    }
    const blocks=cache.columns;
    if(!blocks.length)return;
    // 近墙时让长尾向腿旁自然盘起。折返依据净空而非当前看向哪一面，
    // 在门柱旁原地转身不会来回甩尾。
    const half=VX*.5;
    let u=q.u,v=q.v,room=Infinity,high=0;
    for(let t=0;t<5;t++){
      let dx=0,dy=0,weight=0,deep=0;
      for(let j=0;j<blocks.length;j+=3){
        const x=u-blocks[j],y=v-blocks[j+1];
        const a=x-U.clamp(x,-half,half),b=y-U.clamp(y,-half,half);
        const sq=a*a+b*b;
        if(t===0&&sq<room)room=sq;
        if(sq>=r*r||sq<1e-7)continue;
        const d=Math.sqrt(sq),p=r-d,w=p*p*p;
        if(!t)high+=blocks[j+2]*w;
        dx+=a*w/d;dy+=b*w/d;
        weight+=w;deep=Math.max(deep,p);
      }
      if(weight<1e-8)break;
      if(!t)high/=weight;
      const gain=deep*(t<2?.881:t===2?.34+.541*high:.881*high)/weight;
      u+=dx*gain;v+=dy*gain;
    }
    const grade=1-liftEase(U.clamp((Math.abs(q.z-Z[q.lv])-1.623)/1.37,0,1));
    if(f.headMove&&room<3.61){
      f.headMove.wallFold=grade*liftEase(U.clamp((1.9-Math.sqrt(room))/.939,0,1));
      f.headMove.roomFold=Math.max(f.headMove.roomFold||0,f.headMove.wallFold);
    }
    if(!grade||room>=r*r)return;
    let keep=grade;
    for(const item of F.FIX||[]){
      if(item.lv!==q.lv||!item.at||item.chairs)continue;
      const d=(item.at[0]-q.u)**2+(item.at[1]-q.v)**2;
      const release=(item.spot||item.sleeper) ? .547:.313;
      if(d<(release+.021)**2)keep=Math.min(keep,liftEase(U.clamp((Math.sqrt(d)-.021)/release,0,1)));
    }
    const d=Math.hypot(u-q.u,v-q.v);
    if(d>.876)keep*=.876/d;
    u=q.u+(u-q.u)*keep;v=q.v+(v-q.v)*keep;
    const floor=surf(u,v,q.z+.52).z;
    if(!(Math.abs(floor-q.z)<=1.524))return;
    f.origin[0]+=u-q.u;f.origin[1]+=v-q.v;
    f.origin[2]+=U.clamp(floor-q.z,-1.5,.26)*Math.min(1,d*keep/.227);
  }
  function protectBody(actor){
    if(fp.depth)return;
    let q=fp.q;
    const f=actor.frame;
    if(fp.hearth||fp.lift||actor.bench||fp.pose)return;
    // 野外铜柄上方是空的。整格碰撞把低头的小个子推回半个手臂，朝向和脚位吻合时才用工位的净空。
    const machine=fp.work?.k==='field'?fp.work.site:fp.bankAim?.machine;
    if(machine?.field&&!fp.air&&!fp.swim&&!fp.crouch&&machine.id===destId()&&
      Math.hypot(q.u-machine.x,q.v-machine.y)<.004&&
      Math.cos(Math.atan2(machine.v-machine.y,machine.u-machine.x)-fp.yaw)>.9996)return;
    // 摇柄中间有真实的空隙。短吻角色松手后仍在同一位置，鼻端不能被
    // 厚体素推离工位。转头、离台和踮高时照常检查通用净空。
    if(destId()==='farm'&&q.z>.96&&q.z<1.04&&Math.cos(fp.yaw)<-.991){
      const s=PP.COUNTRY3D.sites('farm').find(q=>q.kind==='mill');
      if(Math.hypot(q.u-s.u-PP.COUNTRY3D.millSeat,q.v-s.v)<.01)return;
    }
    if(fp.swim){
      const bed=surf(q.u,q.v,q.z+.161).z;
      if(Number.isFinite(bed)){
        const up=bed+.038-f.bottom-f.origin[2];
        if(up>0)f.origin[2]+=up;
      }
      return;
    }
    const V=voxels();
    const world=p=>PP.EQUIPMENT.world(f,p);
    const gate=F.GATEI&&portalFrame(destId());
    let pull=0;
    if(gate&&Math.abs(q.z-gate.z)<3){
      const L=portalLocal(q,gate);
      if(Math.abs(L.side)<2.03&&Math.abs(L.depth)<4.73){
        pull=liftEase(U.clamp((4.73-Math.abs(L.depth))/4.17,0,1))*liftEase(U.clamp((2.03-Math.abs(L.side))/.84,0,1));
      }
    }
    // 环看会释放 bankAim，调温者的落脚点和抓握仍由同一阀轮、手臂和移动取消条件控制。
    const nearWall=V&&!V.dest&&!pull&&!fp.air&&!fp.voyage&&!fp.bankAim&&!fp.work&&!fp.fish&&!fp.pierApproach&&!fp.wheel&&!fp.heating&&
      !fp.cafeManual&&!fp.cafePage&&!fp.deskPage&&!fp.cookApproach;
    if(nearWall){
      if(f.headMove)f.headMove.hall=true;
      roomClearance(f,q,V);
      q={u:f.origin[0],v:f.origin[1],z:q.z,lv:q.lv};
    }
    const eye=world(f.eye),tip=world(f.nose||f.mouth);
    // 暖房手轮的铜管后面有空隙。长喙碰到外包格时，不能在手刚扣住
    // 摇柄后硬拉站位。实际在轮前伸手、双眼周围仍有净空时保留原姿，
    // 手动转身、移动或松开后立即交回通用检查。
    if(V&&!V.dest&&!pull&&fp.heating?.reach>0&&Number.isFinite(f.move?.wheelYaw)&&
       PP.PROTAGONIST.heatingReady(fp)&&!hitsVolume(V,eye[0],eye[1],eye[2],-.154,.173,BODYC))return;
    const x=eye[0]-q.u,y=eye[1]-q.v,d=Math.hypot(x,y);
    if(pull>.0001){
      f.origin[0]-=pull*x;
      f.origin[1]-=pull*y;
    }
    if(!V||d<.051||pull>.999)return;
    const du=x/d,dv=y/d;
    // 眼睛离脚下约半格。探头和门廊斜擦时，检验整圈净空和鼻端，不能只投一条射线。
    const cushion=(u,v,h)=>{
      if(V.dest==='metro'&&PP.HARBOR3D?.hit(u,v,h-.17,.351))return true;
      return hitsVolume(V,u,v,h,-.154,.173,BODYC);
    };
    // 在城堡步行时，鼻尖只差一点擦到门框，硬碰撞会突然把整个人拉回去。
    // 让前方邻近的柱边也逐渐参与收身。手动环看、跟随和双眼共用同一姿势。
    let shift=0,backRoom=.172;
    for(const p of [eye,tip]){
      const b=Math.max(0,(p[0]-q.u)*du+(p[1]-q.v)*dv-d*pull);
      const h=p[2],safe=p===eye?.067:.043;
      if(nearWall){
        const {nx,ny,nz,u0,v0,z0,g}=V,span=nx*ny;
        const low=Math.max(0,Math.floor((h-.198-z0)/VZ)),high=Math.min(nz-1,Math.floor((h+.218-z0)/VZ));
        const half=(Math.abs(du)+Math.abs(dv))*VX*.5,r=.775;
        const i0=Math.max(0,Math.floor((q.u-u0+Math.min(0,b*du)-r)/VX));
        const i1=Math.min(nx,Math.ceil((q.u-u0+Math.max(0,b*du)+r)/VX));
        const j0=Math.max(0,Math.floor((q.v-v0+Math.min(0,b*dv)-r)/VX));
        const j1=Math.min(ny,Math.ceil((q.v-v0+Math.max(0,b*dv)+r)/VX));
        for(let j=j0;j<j1;j++)for(let i=i0;i<i1;i++){
          const x=u0+(i+.5)*VX-q.u,y=v0+(j+.5)*VX-q.v;
          const along=du*x+dv*y,across=Math.abs(dv*x-du*y)-half;
          if(along<-.512||along>b+half+.286||across>.536)continue;
          let k=low;
          while(k<=high&&g[j*nx+i+k*span]!==1)k++;
          if(k>high)continue;
          const side=liftEase(U.clamp((.448-across)/.239,0,1));
          // 斜角转身还要看脑后的那一小段。若身后也有梁柱，逐渐消去
          // 常规的退让余量，不能碰到柱子才一下子弹回脚尖。
          if(p===eye){
            const room=Math.max(0,-along-half-.214);
            const rate=liftEase(U.clamp((half+.462-along)/.248,0,1));
            backRoom=Math.min(backRoom,.172-Math.max(0,.172-room)*side*rate);
          }
          const front=liftEase(U.clamp((along+.512)/.593,0,1));
          const clear=Math.max(0,along-half-.214);
          shift=Math.max(shift,(b+safe-clear)*side*front);
        }
      }
      const at=t=>cushion(q.u+du*t,q.v+dv*t,h);
      const n=Math.max(1,Math.ceil(b/.113));
      for(let j=1;j<=n;j++){
        let t=j/n*b;
        if(!at(t))continue;
        let before=(j-1)/n*b;
        for(let k=0;k<3;k++){
          const half=.5*(before+t);
          if(at(half))t=half;else before=half;
        }
        shift=Math.max(shift,b-before+safe);break;
      }
    }
    if(shift>.001){
      let back=Math.min(d*(1-pull)+backRoom,shift);
      // 转角、矮墙和拱顶下，向后退时不能把眼睛推到身后的另一个墙面上。
      if(cushion(eye[0]-du*(d*pull+back),eye[1]-dv*(d*pull+back),eye[2])&&!cushion(q.u,q.v,eye[2]))back=d*(1-pull);
      f.origin[0]-=du*back;f.origin[1]-=dv*back;
    }
  }
  function stairSupport(){
    const r=fp.stair;
    if(!r?.landed&&(!PP.GROUND_STEP.frame(fp)||fp.air))return;
    const q=fp.q,cy=Math.cos(fp.yaw)/ZK3,sy=Math.sin(fp.yaw)/ZK3;
    return (x,y)=>{
      const p=q.u+x*cy-y*sy,v=q.v+x*sy+y*cy;
      // 只量靴底正下方的承重面，另一只脚在上一级不应把这只也抬起。
      if(fp.depth){
        const h=fp.depth.run?null:PP.DEPTH_WALK.base(vale.land(),p,v);
        return {h:h!=null?U.clamp(h-q.z,-.68,.68):0,dx:0,dy:0};
      }
      const V=!r&&voxels();
      if(V){
        const i=Math.floor((p-V.u0)/VX),j=Math.floor((v-V.v0)/VX);
        if(i<0||j<0||i>=V.nx||j>=V.ny)return;
        const kmax=Math.min(V.nz-1,Math.floor((q.z+.761-V.z0)/VZ)-1);
        for(let k=kmax;k>=0&&V.z0+(k+1)*VZ>=q.z-.81;k--)
          if(V.g[(k*V.ny+j)*V.nx+i]===1)return {h:U.clamp(V.z0+(k+1)*VZ-q.z,-.6,.68),dx:0,dy:0};
        return;
      }
      const h=surf(p,v,q.z+.64).z;
      return {h:Math.max(-.561,Number.isFinite(h)?h-q.z:0),dx:0,dy:0};
    };
  }
  function actInScene(now,rainHere){
    if(fp.countryReturn)countryReturn(now);
    const pose=actorIntent(now);
    fp._cam=fp._camT=null;
    fp._hero=null;
    try{
      const actor=PP.PROTAGONIST.make(fp,pose,destId(),{
        protectBody,tread:stairSupport(),cloak:rainHere&&fp.p.d.rainCape||0,swimEye:fp.waterPose?.wet?eyeAbove():fp.stair?.eye??SWE,bob:bobNow(now),snap:!!fp._actorProbe
      });
      if(!actor)throw new Error('主角未能绑定到当前物种 '+fp.p.d.species);
      fp._hero=actor;
      PP.TRACKS?.settle?.(fp);
      actor.lookInput=fp.pitch;
      // 伸手扶苇、钩漂木时，肩线会随接触点偏转，玩家没有转动视线。
      // 留下这一帧的真实输入，防止相机在提交身体之前又解一次手和眼位。
      if(fp.depth?.work||fp.work?.site?.kind==='compost')actor.lookYaw=fp.yaw;
      fp.camZ=fp.q.z;
      fp.eyeH=actor.eyeWorld[2]-fp.q.z;
      if(fp._actorProbe)fp._heroReport=PP.PROTAGONIST.report(actor);
    }catch(e){fp._herr=String(e.stack||e);}
    return fp._hero;
  }
  // 主角与所有摆设走同一个深度测试。只在取景时绘制，射线拾取不把自己当作遮挡物。
  const heroCast=g3?.actorBatch?.();
  let heroMesh=null;
  function stageHero(actor,cam){
    // 极窄的架下连外部相机都放不下时，不从头颈内侧反拍自己的躯干。
    if(!actor||cam.tight)return;
    try{
      const m=new g3.Mesh();
      m.capturePet=heroCast?.begin();
      if(!PP.PROTAGONIST.draw(m,fp.p,actor,cam.third<.6))throw new Error('主角模型没有可绘制的表面');
      heroMesh=Object.assign(g3.upload(m,heroMesh,true),{noShadow:true,globeActor:actor.at});
      fp.p._3d=true;
      return heroMesh;
    }catch(e){fp._herr=String(e.stack||e);}
  }
  // 伙伴闲聊只占空闲的一行。切到实操、正在读提示时，连先前带进来的问候也先让开。
  // 三维世界的新提醒由独立提示层送达。刚从桌面带进来的伙伴提醒也要保留。
  function visibleSpeech(){
    const bb=fp.p?.bubble,line=bb?.text||bb?.label;
    if(!line||bb.kind==='remind')return line;
    if(guided()||PP.firstWalk?.pausing?.()||PP.GUIDE?.active?.()||PP.ui.modalOpen()||
       document.querySelector('#ui > .toast'))return;
    return line;
  }
  function workHUD(ctx,x0,y0,w,h,now) {
    if(bigMap||fpMenu||fp.work?.k==='field'||fp.work?.k==='flower')return;
    const fw=fp.work&&now-fp.work.t0<fp.work.dur?fp.work:null;
    const pose=fp._vmPose, wk=pose?.wk || (fw&&[fw.tool,fw.label,fw.dur/1000]);
    const bb=fp.p?.bubble,said=visibleSpeech();
    const done=fp._done, elapsed=now-(done?.t??-Infinity), completed=elapsed<1250;
    const pops=fp.pops;
    if(!wk&&!said&&!completed&&!pops?.length)return;
    const fs=U.clamp(Math.min(w,h)/39,13,17),cx=x0+w/2;
    ctx.save();ctx.font=PP.ROAM_SETTINGS.font(fs);ctx.textAlign='left';ctx.textBaseline='middle';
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
      const color=green?'#d4d5b1':'#f6d4a7';
      ctx.save();ctx.globalAlpha=alpha;ctx.shadowColor='#111f2460';ctx.shadowBlur=9;ctx.shadowOffsetY=3;
      mapRound(ctx,x,y,width,height,5);
      ctx.fillStyle=green?'#393c34f5':'#342829f2';ctx.fill();ctx.shadowColor='transparent';
      ctx.lineWidth=1;ctx.strokeStyle=green?'#c2c19b85':'#e1c49b96';ctx.stroke();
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
    const y=y0+Math.max(fs*2.131,h*.092);
    if(wk){
      const k=U.clamp((pose?.wk?pose.el:(now-fw.t0)/1000)/wk[2],0,1);
      const symbol=fw?.coffee?'coffee':wk[0]==='water'?'water':fw?.site?.kind||'work';
      tag(fw?.canPutBack?wk[1]+' · Esc 放回':wk[1],y,symbol,k);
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
      // 给窄窗的头像和底部提示留位。两行闲聊的下沿也不能压住头像。
      const cy=y0+Math.min(h*.735,h-83);
      tag((fp.p.name||fp.p.d?.name||'伙伴')+' · '+said,cy,'heart',null,alpha);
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
  // 油布内沿只在露天雨雪中低头可见，让出罗盘、标记和菜单。水珠积到一定重量才离开折边。
  function openToRain(q){
    if(!vox||vox.dest!==destId())return false;
    // 室外也有有顶走廊。使用静态实心表面，避开水面与能穿行的树叶。
    const V=vox,i=Math.floor((q.u-V.u0)/VX),j=Math.floor((q.v-V.v0)/VX);
    if(i<0||i>=V.nx||j<0||j>=V.ny)return false;
    const col=j*V.nx+i,stride=V.nx*V.ny;
    for(let k=Math.floor((q.z+eyeAbove()+.36-V.z0)/VZ);k<V.nz;k++)if(V.g[k*stride+col]===1)return false;
    return true;
  }
  function rainBrim(g,x,y,w,h,now,lo){
    const still=S().reduceMotion||window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    const t=still?0:now*.001,k=Math.min(1.26,Math.max(.62,h/646)),wind=wfx().wind||0;
    const lean=still?0:Math.min(1,Math.abs(fp.pitch)*.64+.5);
    const shade=.93-.35*Math.max(0,lo.lit||0);
    const brow=a=>k*(4.2+Math.pow(Math.abs(a-.49)*2,3.5)*40.3+2*Math.cos(a*10.8+.49)+
      lean*(1.16*Math.sin(t*2+a*4.2)+.39*Math.cos(a*9.7-t*1.45))+1.38*Math.sin(a*22.9+1.1));
    g.save();g.translate(x,y);g.lineJoin='round';g.lineCap='round';
    const line=(offset,col,size=0)=>{
      g.beginPath();if(!size)g.moveTo(-1,-1);
      for(let i=0;i<=68;i++){
        const a=i/68;g.lineTo(a*w,brow(a)+k*offset);
      }
      if(size){g.lineWidth=size*k;g.strokeStyle=col;g.stroke();}
      else {g.lineTo(w+1,-1);g.closePath();g.fillStyle=col;g.fill();}
    };
    const red=rainKey(fp.p)===2;
    line(2.5,'rgba(35,25,26,.14)');line(0,'#402b26');line(-1.13,red?'#8c4844':'#745042');
    line(-2.07,'#d9b97f',1.18);line(-3.21,'#422b22',1.31);
    const lining=g.createLinearGradient(0,0,0,k*38);
    lining.addColorStop(0,'#382a29');lining.addColorStop(.63,red?'#632d33':'#593830');lining.addColorStop(1,red?'#a45448':'#916342');
    line(-5.3,lining);
    g.setLineDash([k*3.45,k*4.9]);line(-7.75,'#96735a',1.21);g.setLineDash([]);
    if(shade<.85)line(0,'rgba(16,26,52,'+(.86-shade)+')');
    if(lo.rain>.03){
      for(let i=0;i<12;i++){
        const a=[.021,.054,.081,.129,.174,.253,.723,.813,.876,.906,.952,.978][i];
        const u=(t*(.35+.067*(i%5))*(.38+lo.rain*.62)+i*.618)%1;
        const fall=Math.max(0,(u-.81)/.19),drop=Math.pow(fall,2);
        const d=k*(1.6+Math.sin(i*6.7)**2)*Math.min(1,.19+u*1.3);
        const xx=w*a+Math.min(2,wind)*k*drop*10,yy=brow(a)+d*.76+k*57*drop;
        g.save();g.translate(xx,yy);g.globalAlpha=(1-drop)*.84;
        g.fillStyle='#65828b';g.beginPath();
        g.ellipse(0,0,d*(.83+.23*drop),d*(1+fall*1.4),-.02,0,Math.PI*2);g.fill();
        g.fillStyle='#ddecdb';g.beginPath();g.arc(-d*.306,-d*.352,d*.325,0,Math.PI*2);g.fill();
        g.restore();
      }
    }
    g.restore();
  }
  // 三种视角和水晶球共用同一场景与人物批次，只有相机及玻璃渲染方式不同。
  function sceneActors(now,lo,rainHere,gem,globeDive=!!(gem&&fp.under),travelEye){
    if(fp.depth&&(gem||travelling()||!vale.onHome())){
      const actor=actInScene(now,false),cm=gem||fpCam();
      fp.tideWorld=null;
      lastScenes=vale.scenes(now,lo,cm);lastLO=lo;
      return {actor,cm,me:stageHero(actor,cm)};
    }
    const s=scene(),t=now/1000,id=destId();
    let actor,cm;
    // 把同一帧的头部和取景点交给野外动物。水晶球没有近身镜头，仍保留身体让行。
    // 提梁跟着手腕。先解本帧双手，再画缸和绳，避免急抬时仍挂在上帧的位置。
    const beforeStage=id||fp.hearth?.dew;
    if(beforeStage){actor=actInScene(now,rainHere);cm=gem||fpCam();}
    const wildCam=id&&travelEye?travelEye(cm):gem?null:cm;
    const dm = id ? PP.DEST.dyn(id, { globeDive,route:fp.auto,observing:fp.bankAim?.id===id?fp.bankAim.animal:null,wildCam,head:actor?.eyeWorld,schoolGPU:true,capturePet:cast3d?.begin(), t, bob:bobNow(now), bite:nativeBite(now), lampsOff: lampMask(), open: destOpen(now), player: fp.q, gather: fp.twig, work: fp.work, progress: fp.work ? U.clamp((now-fp.work.t0)/fp.work.dur,0,1) : 0 }) : F.dyn({ livePots:potDisplay(now),thermostat:heatingSetting(now),rainRack:(fp?.p||mainP())?.d,lift:liftImage(),schoolGPU:true,capturePet:cast3d?.begin(), season:season(),snow:snowy(), gate: gateState(now), t, cut: null, cooking, cookingAt:fp.hearth?.kind==='cook'?fp.hearth:null,pumpAt:fp.hearth?.dock?fp.hearth:null, fire: fort().fuel / 100, woodStack: freeWood(), grate: PP.HEARTH?.grate?.(fp.hearth), teapot:PP.HEARTH?.teaLift?.(fp.hearth)>0, dipper:fp.hearth?.steam&&(fp.hearth.hot||fp.hearth.state==='ladle'), power: power(), pinkBed: !!(E().room || {}).bed, lights: lightK.map((k) => (k > 0.5 ? 1 : 0)), bob: bobNow(now), dewUse:dewMotion(now), eye: [fp.q.u, fp.q.v, fp.q.z + (eyeAbove())], under: !!fp.under, bite: fishBite(now), votive:shrineVisit() });
    if(!id){
      if(!beforeStage){actor=actInScene(now,rainHere);cm=gem||fpCam();}
      if(!gem)PP.DEW_KEEPER_ART?.aim?.(dm,cm);
    }
    if(actor?.bath)F.bathRipples(dm,fp.hearth,actor);
    try{
      const cy0=Math.cos(cm.yaw),sy0=Math.sin(cm.yaw);
      pets3d(dm,[-sy0,cy0],[-cy0,-sy0],o=>o===fp.p?(!!actor||cm.third<.6):!!destId(),true);
    }catch(e){fp._petError=String(e.stack||e);}
    dynMesh = (dm.p.length||dm.actorBatch||dm.school?.length) ? Object.assign(g3.upload(dm, dynMesh, true), { noShadow: true }) : null; lastScenes = castleScenes(s.gpu, dynMesh,lo); lastLO = lo;
    const me=stageHero(actor,cm);
    return {actor,cm,me};
  }
  // 在球内坐过站、原路下车时，沿用缩入水晶球的真正镜轨。保持玻璃外轮廓
  // 不动，只有里面的视点从栈桥舒展到岛屿。两段投影完全重合才交接光照。
  function shoreOrb(r,scene0,parts,lo,angle,side,size,now){
    const id=r.id;
    const route=r.path||={duration:1290};
    route.inset=.009*side;route.radius=.491*side;
    route.world=route.box={w:side,h:side};
    route.ball={size};
    route.optics={w:side,h:side,aspect:1,side};
    route.u=U.clamp((now-r.at)/(route.duration||1635),0,1);
    const {far,lens,light,camera,near}=PP.CRYSTAL.optics(route,angle,r.start,scene0.cpu,id,fp,null);
    const travelGlass={...angle,reduced:false},tide=fp.tideWorld;
    const water=worldWater(id),common={...water,...lo,travelGlass,tide,w:side,h:side,msaa:true,mirror:false,vox:false};
    const blend=far&&light>0;
    const add=(image,opacity)=>{
      if(!blend)return image;
      if(!r.surface)r.surface=document.createElement('canvas');
      const c=r.surface;
      if(c.width!==side)c.width=c.height=side;
      const p=c.getContext('2d');
      p.globalCompositeOperation=opacity===1?'copy':'source-over';
      p.globalAlpha=opacity;
      p.drawImage(image,0,image.height-side,side,side,0,0,side,side);
      return c;
    };
    let result;
    if(far)result=add(g3.draw(parts,{...lens,...common}),1);
    if(light>0)result=add(g3.draw(parts,{...common,fp:camera,travelNear:near,k:1,ox:0,oy:0,
      cel:false,cut:null,clip:null,contactShadows:true}),light);
    if(route.u>=1)fp._shoreOrb=null;
    return result;
  }
  function crystalFrame(ctx,lo,now,rainHere){
    const id=destId();
    const r=fp._shoreOrb;
    if(r&&(id!==r.id||now-r.at>4800||fp.under||S().reduceMotion))fp._shoreOrb=null;
    const moving=fp._shoreOrb;
    const key=[id,dirtyK,fp.depth?.index,fp.depth?.run?.f,fp.under,fp.p.d.id,fp.p.d.species,rainHere].join('/');
    PP.CRYSTAL.paint(ctx,L,now,id,moving?key+'/'+now:key,(angle,side,pixels)=>{
      const scene0=scene();
      const opts=PP.CRYSTAL.camera(scene0.cpu,id,side,angle,fp);
      const active=fp.depth||fp.work||fp.hearth||fp.auto||fp.glide||fp.air||fp.lift||fp.spd>.2||fp.waterPose;
      const parts=PP.CRYSTAL.actors(now,key,scene0.gpu,()=>{
        const {me}=sceneActors(now,lo,rainHere,{third:25,...opts.crystal.sky});
        return me?[...lastScenes,me]:lastScenes;
      },active);
      if(moving)return shoreOrb(moving,scene0,parts,lo,angle,pixels,side,now);
      return g3.draw(parts,Object.assign(opts,worldWater(id),lo));
    });
  }
  // 从球面到眼前始终只更新一份真实世界。即使在行进中也沿用同一姿势、地点、天气和时间。
  function glassProbe(){
    if(fp.depth){
      const L=vale.land();if(fp.depth.run||fp.depth.pending)return;
      return (u,v,z)=>{
        const floor=PP.DEPTH_WALK.base(L,u,v);
        return floor==null||floor+.29>z||PP.DEPTH_WALK.hits(L,u,v,z-.32,.65,.173)?1:0;
      };
    }
    const V=voxels(),id=destId();
    if(!V||V.dest!==id)return;
    const gate=portalFrame(id);
    return (u,v,z)=>{
      if(gate&&z>=gate.z-.31&&z<=gate.z+11&&Math.abs(u-gate.u)<5&&Math.abs(v-gate.v)<5){
        const x=(u-gate.u)*gate.nx+(v-gate.v)*gate.ny;
        const y=(u-gate.u)*gate.ny-(v-gate.v)*gate.nx;
        if(Math.abs(y)<2.1&&x<.68&&x>-.314)return 1;
      }
      if(vAt(V,u,v,z)||vAt(V,u,v,z+.317)||vAt(V,u,v,z-.317))return 1;
      return vAny(V,u,v,z)?.18:0;
    };
  }
  function openGlass(ctx,lo,now,rainHere,f){
    const id=destId(),angle=PP.WORLD_WINDOW.crystalAngles();
    // 方窗相机可能刚好在一只动物身上。球面尚在远处时不能沿用终点的遮淡值。
    // 先算一次当前轨道眼位，传给动物，再将同一份取景数据交给透视绘制。
    const optics=cam=>PP.CRYSTAL.optics(f,angle,cam,scene().cpu,id,fp,
      f.route?.profile&&f.route.id===id&&f.route.under===!!fp.under?null:glassProbe());
    let transit;
    const {actor,cm,me}=sceneActors(now,lo,rainHere,null,fp.under&&f.u>.055,
      cam=>(transit=optics(cam)).camera);
    const {far,light,near,lens,w,h,share,camera}=transit||optics(cm);
    const b=f.box,edge=f.inset;
    ctx.save();
    try{
      ctx.beginPath();
      ctx.roundRect(b.x+edge,b.y+edge,b.w-2*edge,b.h-2*edge,f.radius);
      ctx.clip();
      ctx.imageSmoothingEnabled=true;
      // 和常态方窗共用天底色。远景还在准备或瓦片边缘透光时不会露出桌面。
      if(!far)paintSky(ctx,b.x,b.y,b.w,b.h,lo);
      const render=(actorMesh,opts,crop)=>{
        const image=g3.draw(actorMesh?[...lastScenes,actorMesh]:lastScenes,opts);
        if(image)ctx.drawImage(image,w*(1-crop)/2,image.height-h,w*crop,h,b.x,b.y,b.w,b.h);
      };
      const body=far&&(cm.tight||cm.third<.6);
      if(far)render(body?stageHero(actor,{third:25}):me,Object.assign(lens,worldWater(id),lo),1);
      if(light>0){
        ctx.globalAlpha*=light;
        render(body?stageHero(actor,cm):me,fpOpts({fp:camera,w,h,lensBuffer:f.optics,travelNear:near,
          contactShadows:near<=.25,beyond:fp.depth?null:beyondGate(now)}),share);
      }
    }finally{ctx.restore();}
  }
  function paintSky(ctx,x,y,w,h,lo){
    const c3=a=>'rgb('+a.map(v=>Math.round(v*255)).join(',')+')';
    const sg=ctx.createLinearGradient(0,y,0,y+h);
    sg.addColorStop(0,c3(lo.skyTop||[.48,.72,.91]));
    sg.addColorStop(1,c3(lo.skyBot||[.81,.92,.98]));
    ctx.fillStyle=sg;ctx.fillRect(x,y,w,h);
  }
  function fpFrame(ctx) {
    const now=performance.now(),elapsed=Math.max(0,(now-fp.last)/1000),dt=Math.min(.05,elapsed);
    fp.last=now;
    let flight=travelling();
    if(flight){
      const previous=flight;
      flight=PP.WORLD_WINDOW.step(now,L);
      if(!flight){
        settleView();
        if(!sphere())PP.JOURNEY.ready?.(previous.resume);
      }else if(flight.switchUI){
        if(flight.controls)PP.firstWalk?.clear();
        fpBar();petBar(true);
      }
    }
    fp.cafePage=PP.COFFEE_UI?.preview?.();
    // 初次出图和首帧提交都可能在驱动中等很久。窗口切换、载入或暂停时，
    // 不在恢复后用旧方向补走。在真实慢帧中仍逐小步检测，穿门后不沿旧方向多走。
    const owner=fp,depth=fp.depth,site=destId(),layer=depth?.index,started=fp.walkPressedAt;
    fp.walkPressedAt=null;
    const paused=flight||sphere()||fp.rail||fp.voyage||fpMenu||bigMap||document.hidden||draggingUI()||
      fp.depth?.pending||fp.p.action!=='fp'||uiOpen();
    const resume=fp.resumeSteps>0;
    if(resume)fp.resumeSteps--;
    const samePlace=()=>fp===owner&&fp.depth===depth&&fp.depth?.index===layer&&destId()===site;
    const stroke=PP.ROAM_INPUT.takeTap(fp,site,now);
    const segment=(h,at)=>{
      fpTick(h,at);
      return samePlace()&&!fp.depth?.pending&&!fp.rail&&!fp.voyage&&!fpMenu&&!bigMap&&!uiOpen();
    };
    if(paused||resume)fpTick(dt,now);
    else if(stroke)PP.GROUND_STEP.tap(fp.keys,stroke,now,segment);
    else if(elapsed<=.05)fpTick(dt,now);
    else PP.GROUND_STEP.advance(elapsed,now,segment,started);
    if(!fp)return;
    if(paused||!samePlace())fp.resumeSteps=Math.max(fp.resumeSteps||0,1);
    fp.tideButton=null;
    // 车窗和驾驶舱在地面视口之前返回，也要采集完整一帧的负载。
    // 只在方窗清晰度自适应时启用。票页、球面和转场不作为降档依据。
    if(fp.rail||fp.voyage){
      if(fpQ()!=='pixel'&&S().fpAdaptive!==false){
        if(!flight&&!sphere())(fp._pace||=PP.PACE.create()).sample(now,
          [fp.rail?'tide':'sky',L.vw,L.vh,DPR()].join('/'),
          !!(fp.rail?.selecting||uiOpen()||document.hidden||G.uiDrag));
      }else fp._pace=null;
    }
    if(fp.rail){
      tideTrip.paint(ctx,L,dt,{flight,ball:sphere()});
      return;
    }
    if(flightDeck?.active()&&!flight&&!sphere()){
      flightDeck.paint(ctx,L,now,dt);
      return;
    }
    if(!fp.depth)try { doorWalk(); } catch (e) {}
    if (!fp.depth && !sphere() && PP.ECO && !destId() && now - (fp._pickT || 0) > 400) { fp._pickT = now; try { const msg = PP.ECO.nearPick(fp.q.u, fp.q.v, fp.q.z); if (msg) gain(fp.p, msg); } catch (e) {} } /* 走到陨石、蘑菇圈、熟了的野草莓、林缘金果、野蜂窝底下：自动捡起来 */
    const lo = lightOpts(), x0 = L.vx0, y0 = L.vy0, w = L.vw, h = L.vh, c3 = (a) => `rgb(${a.map((v) => Math.round(v * 255)).join(',')})`;
    const wearing=fp.p?.d||{};
    const rainHere=!fp.depth&&!!((wearing.rainCape||wearing.rainParasol)&&!fp.swim&&!fp.under&&!fp.glide&&
      (lo.rain||lo.flakes)&&openToRain(fp.q));
    fp._canopy=rainHere&&!fp.hearth&&!fp.deskPage&&!fp.cafePage&&!fp.fish&&!fp.cup&&!fp.wood&&!fp.twig&&
      (!fp.work||now>=fp.work.t0+fp.work.dur)&&[4,5,6].includes(wearing.rainParasol)?wearing.rainParasol:0;
    lo.hood=!!(fp._canopy||rainHere&&wearing.rainCape);
    if(fp._shoreOrb&&(!sphere()||flight))fp._shoreOrb=null;
    if(flight){
      fishTick(now);
      openGlass(ctx,lo,now,rainHere,flight);
      travelHud(ctx,flight,now);
      return;
    }
    ctx.save(); ctx.beginPath(); ctx.rect(x0, y0, w, h); ctx.clip();
    if(sphere()){
      try{fishTick(now);crystalFrame(ctx,lo,now,rainHere);}
      finally{ctx.restore();}
      return;
    }
    const pix=fpQ()==='pixel',adaptive=S().fpAdaptive!==false;
    if(!pix&&adaptive){
      (fp._pace||=PP.PACE.create()).sample(now,[destId(),w,h,DPR()].join('/'),
        !!bigMap||fpMenu||document.hidden||!!draggingUI()||!!fp.picnic);
    }else fp._pace=null;
    // 新远景按相机射线从三维空间中取样。延迟解码或资源不可用时保持已有天空。
    if(fp.depth&&!vale.onHome()){
      PP.DEPTH_LIGHT.apply(lo,vale.land(),fp.q,vale.read()||{});
      ctx.fillStyle=c3(lo.skyBot);ctx.fillRect(x0,y0,w,h);
    }else if (!lo.horizon?.info?.loaded){
    paintSky(ctx,x0,y0,w,h,lo);
    if(!lo.cave && !lo.immersed)try { drawBelow(ctx, x0, y0, w, h, now, lo); } catch (e) {}
    if(!lo.cave && !fp.under)try { const E0 = PP.ECO && PP.ECO.st(); if (E0 && E0.rainbow > Date.now()) { /* 雨后的彩虹：挂在东边的天上，走着转身才看得到 */ const cm = fpCam(), d = Math.atan2(Math.sin(0.4 - cm.yaw), Math.cos(0.4 - cm.yaw)), cxr = x0 + w / 2 + d / (cm.fov * 0.9) * w, hy = y0 + h * 0.5 + cm.pitch * h * 0.9, R = h * 0.75, k = Math.min(1, (E0.rainbow - Date.now()) / 300000);
      if (Math.abs(d) < 2.2) { ctx.save(); ctx.globalAlpha = 0.28 * k; ctx.lineWidth = R * 0.028; ['#ff5050', '#ffa040', '#ffe060', '#60d060', '#50a0ff', '#6060e0', '#a060d0'].forEach((c, i) => { ctx.strokeStyle = c; ctx.beginPath(); ctx.arc(cxr, hy, R - i * ctx.lineWidth, Math.PI, 0); ctx.stroke(); }); ctx.restore(); } } } catch (e) {}
    }
    fishTick(now);
    // 地图遮住世界后，地图、鼠标、计时、物理和咬钩仍每帧更新。只有被遮住的远景降低刷新率。
    if(fp.twig&&(now>=fp.twig.t0+fp.twig.dur||destId()!==fp.twig.id||fp.p!==fp.twig.pet||
      fp.swim||fp.wood||fp.glide||fp.hearth||fp.cup))fp.twig=null;
    const doingWork=fp.work&&(fp.work.cafeJob||fp.work.site||now<fp.work.t0+fp.work.dur);
    const canRest=!fp.depth&&bigMap&&!fp.auto&&!fp.keys.size&&!fp.swim&&!fp.air&&!doingWork&&!fp.fish&&!fp.glide&&!fp.picnic;
    const back=canRest&&bigMap.back;
    if(back&&back.scene===meshes.main&&back.rev===dirtyK&&back.id===destId()&&back.w===w&&back.h===h&&
       back.k===fpK()&&back.pix===pix&&back.cv.width===back.cw&&back.cv.height===back.ch&&now-back.time<123){
      ctx.imageSmoothingEnabled=!pix;
      ctx.drawImage(back.cv,x0,y0,back.cw*back.k,back.ch*back.k);
      ctx.imageSmoothingEnabled=false;
      miniR=null;drawMapPanel(ctx,x0,y0,w,h);ctx.restore();fpBar();return;
    }
    const {actor,cm,me}=sceneActors(now,lo,rainHere);
    const drawOpts=fpOpts({beyond:fp.depth?null:beyondGate(now)});
    const recipe=actor?.tastingPage,framed=recipe&&recipe===fp.cafePage&&recipe.el?.isConnected&&uiOpen();
    // 把消失在书页后的视野借给左侧。先按切线比扩展视场，再裁取原来像素尺度的偏轴画面。
    // 拾取和手部共用的相机保持原值，背景完整覆盖，合卷时不残留裁偏。
    // 圆形杯口右侧还接着杯耳和握住它的拇指。按可见空当挪半个杯耳，冰饮的两手则相对居中。
    const ear=framed&&!cm.third&&!recipe.q?.ice&&!['flash','icedAmericano','icedLatte'].includes(recipe.q?.drink);
    const offset=ear?Math.min(.144*recipe.available,.087*h)/w:0;
    const bias=framed?U.clamp(1-recipe.space+offset,0,.947):0;
    if(bias){
      const lens=drawOpts.fp,cup=actor.objects[0],f=actor.frame;
      const dist=Math.max(.28,Math.hypot(...PP.EQUIPMENT.minus(cup.at,f.eye)));
      const wanted=Math.max(Math.tan(lens.fov*.5),cm.third?0:1.32*h*cup.scale/(dist*recipe.available));
      drawOpts.fp={...lens,fov:2*Math.atan(wanted*(1+bias))};
    }
    let cv=g3.draw(me?[...lastScenes,me]:lastScenes,drawOpts); if (cv && pix && pixOn()) cv = outline(cv);
    if (cv) {
      ctx.imageSmoothingEnabled=!pix;
      const k=fpK(),paper=fp.deskPage,frame=paper?.el;
      let extra=0;
      if(frame?.isConnected&&uiOpen()&&!cm.third&&!S().reduceMotion){
        // 编辑器靠右时，把同一帧以右边缘为轴取近景。小窗居中、手动近焦或合卷时保留原画幅。
        const inset=parseFloat(frame.style.left)/G.W;
        if(inset>.34){
          const t=U.clamp((now-paper.started-97)/487,0,1);
          extra=Math.min(.357,.692*(1-inset),Math.max(0,cm.fov-.94))*t*t*(3-2*t);
        }
      }
      const a=cv.width*k,b=cv.height*k;
      if(bias)ctx.drawImage(cv,x0-bias*a,y0-.5*bias*b,a*(1+bias),b*(1+bias));
      else ctx.drawImage(cv,x0-extra*a,y0-.646*extra*b,a*(1+extra),b*(1+extra));
      ctx.imageSmoothingEnabled=false;
    }
    if(fp.depth){
      miniR=null;
      vale.paint(ctx,x0,y0,w,h,!!bigMap,fpMenu||uiOpen());
      ctx.restore();fpBar();return;
    }
    if(bigMap){
      bigMap.back=canRest&&cv?{cv,k:fpK(),cw:cv.width,ch:cv.height,pix,w,h,rev:dirtyK,id:destId(),scene:meshes.main,time:now}:null;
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
    if (lo.immersed) try { /* 保留薄薄的观察罩色调。光柱由水面折射和视线深度决定。 */
      const LK = waterAt(fp.q.u, fp.q.v) || F.LAKE, dep = U.clamp((LK.z - oldEyeZ()) / 18, 0, 1), gr = ctx.createLinearGradient(0, y0, 0, y0 + h);
      const veil=PP.WATER_LIGHT,water=veil.get(destId(),season());
      const bright=veil.bytes(water.tone),deep=veil.bytes(water.tone.map((c,i)=>c*[.31,.42,.461][i]));
      gr.addColorStop(0, `rgba(${bright},${0.045 + dep * 0.035})`); gr.addColorStop(1, `rgba(${deep},${0.08 + dep * 0.10})`); /* 距离雾由 3D 材质处理，这层只保留轻微水色，不能把近处遗迹压成黑蓝。 */ ctx.fillStyle = gr; ctx.fillRect(x0, y0, w, h);
    } catch (e) {}
    try { /* 空中飘的东西：白天是花瓣（风吹着斜斜地飘），晚上是一闪一闪的萤火虫；转头时跟着画面挪，像真的在空气里 */
      const id = destId(), biome = id && PP.DEST.B[id], autumn = season() === 'autumn';
      const frost=biome?biome.snowy||(snowy()&&!biome.dry&&!['sea','beach','desert','jungle','coffee','savanna'].includes(id)):snowy();
      const dry = biome?.dry || ['desert','savanna','beach'].includes(id);
      const ngt = !frost && !dry && (lo.lit || 0) > 0.6, P2 = fp.air2 = fp.air2 || Array.from({ length: 46 }, (_, i) => ({ x: Math.random(), y: Math.random(), z: 0.3 + Math.random() * 0.7, ph: Math.random() * 6.28 }));
      const dyaw = (fp._lastYaw == null ? 0 : fp.yaw - fp._lastYaw), dpit = (fp._lastPit == null ? 0 : fp.pitch - fp._lastPit); fp._lastYaw = fp.yaw; fp._lastPit = fp.pitch; const indoor=id?!!lo.cave||PP.DEST.rooms(id).some(r=>{
        const dx=fp.q.u-r.a[0],dy=fp.q.v-r.a[1];
        return Math.abs(dx*r.a[2]+dy*r.a[3])<r.b[0]&&Math.abs(dy*r.a[2]-dx*r.a[3])<r.b[1]&&fp.q.z+.5<r.b[3]&&fp.q.z>=r.b[2]-1;
      }):!!F.roomAt(fp.q.u,fp.q.v,fp.q.lv);
      const elapsed = Math.min(.1, Math.max(0, (now - (fp._airTime ?? now)) / 1000));
      fp._airTime = now;
      fp._hoodOn=!!(lo.hood&&!fp._canopy&&!indoor&&cam.third<.6&&!fp.hearth);
      if(fp._hoodOn)rainBrim(ctx,x0,y0,w,h,now,lo);
      for (const a of (fp.under ? [] : P2)) { /* 水下不飘花瓣 */ a.x -= dyaw * 0.35 * a.z; a.y += dpit * 0.35 * a.z; if (ngt) { a.x += Math.sin(now / 1300 + a.ph) * .018 * elapsed; a.y += Math.cos(now / 1700 + a.ph) * .015 * elapsed; } else { a.x += (.023 + lo.wind*.06) * a.z * elapsed; a.y += (dry ? .004 : .034) * a.z * elapsed; }
        a.x = ((a.x % 1) + 1) % 1; a.y = ((a.y % 1) + 1) % 1; }
      const nShow = fp.under ? 0 : indoor ? 9 : lo.rain||lo.flakes ? 0 : dry ? 12 : frost ? 0 : ngt ? 18 : autumn ? 22 : season()==='spring' ? 30 : 10; /* 水下不飘花瓣 */ // 屋里白天：空气里漂着一点点被阳光照亮的灰尘
      for (let i = 0; i < nShow; i++) { const a = P2[i], px = x0 + a.x * w, py = y0 + a.y * h, sz = (0.7 + a.z * 1.5) * Math.min(w, h) / 500;
        if (ngt && !indoor) { const tw = 0.5 + 0.5 * Math.sin(now / 300 + a.ph * 3); if (tw < 0.15) continue; const g = ctx.createRadialGradient(px, py, 0, px, py, sz * 3); g.addColorStop(0, `rgba(230,255,150,${0.45 * tw})`); g.addColorStop(1, 'rgba(230,255,150,0)'); ctx.fillStyle = g; ctx.fillRect(px - sz * 3, py - sz * 3, sz * 6, sz * 6); }
        else if (indoor || dry || frost || (!autumn && season() !== "spring")) { const tw = 0.4 + 0.6 * Math.abs(Math.sin(now / 900 + a.ph * 2)), r2 = sz * 0.35; ctx.fillStyle = `rgba(255,236,190,${0.55 * tw})`; ctx.beginPath(); ctx.arc(px + Math.sin(now / 2200 + a.ph) * 6, py + Math.cos(now / 2600 + a.ph) * 5, r2, 0, 6.283); ctx.fill(); }
        else { ctx.save(); ctx.translate(px, py); ctx.rotate(now / 600 + a.ph); ctx.scale(1, 0.55 + 0.45 * Math.sin(now / 300 + a.ph)); ctx.fillStyle = autumn ? (i%2 ? '#d78942' : '#eec65a') : i % 3 ? 'rgba(255,196,214,.85)' : 'rgba(255,240,246,.9)'; ctx.beginPath(); ctx.ellipse(0, 0, sz, sz * 0.6, 0, 0, 6.283); ctx.fill(); ctx.restore(); } } } catch (e) {}
    if(fp.ripplesAt)waterCrossing(ctx,x0,y0,w,h,now);
    try{stillHud(ctx,x0,y0,w,h,now,cam);}
    finally{ctx.restore();fpBar();}
  }

  // 停下来观景时给风景让位。只看本窗口的输入，外部应用里的鼠标移动不能吵醒工具带。
  // 这是纯显示状态，不往存档写，不关地图偏好，世界、主角和提醒照常运行。
  const restAfter=14000,fadeTime=540;
  let stillSince=0,resting=false,fadeInk=null;
  function noticeView(){
    if(!fp)return;
    stillSince=performance.now();
    if(!resting)return;
    resting=false;fadeInk=null;
    document.body.classList.remove('view-at-rest','view-at-rest-still');
  }
  function viewMove(x,y){
    if(!fp||!L||!G.isle||sphere())return;
    if(x>=L.vx0&&y>=L.vy0&&x<L.vx0+L.vw&&y<L.vy0+L.vh)noticeView();
  }
  for(const event of ['keydown','wheel','pointerdown','focusin','resize'])
    window.addEventListener(event,noticeView,{capture:true,passive:true});
  function hudLight(now){
    if(!stillSince||fp.keys.size||fp.auto||fp.mapGoal||fp.through||fp.air||fp.glide||fp.swim||
      fp.fish||fp.cup||fp.wood||fp.cafeManual||fp.work&&now-fp.work.t0<fp.work.dur||fp.twig||fp.petExpanded||
      fp.rail||fp.lift||fp.hearth||fp.cafePage||fp.deskPage||fp.picnic||fp.depth?.run||fpMenu||bigMap||
      S().fpKeysHide===false||G.uiDrag||G.editing||PP.WORLD_WINDOW?.dragging?.()||guided()||
      PP.GUIDE?.active()||PP.onboard?.active()||PP.firstWalk?.pausing?.()||flightDeck?.active()){
      noticeView();return 1;
    }
    const age=now-stillSince-restAfter;
    if(age<=0)return 1;
    if(resting&&!fadeInk&&age>=fadeTime)return 0;
    if(uiOpen()||document.activeElement?.closest?.('.journey-tools:focus-within :focus-visible,.world-frame :focus-visible,.petbar :focus-visible')||
       document.querySelector('.journey-tools:hover,.petbar:hover,.world-frame button:hover,.walk-card,.journal-book,.routebook,.coffee-book,.actor-book,.metro-book,.vl-leaf,.desk-leaf,.souvenir-book,.herb-page')){
      noticeView();return 1;
    }
    const instant=S().reduceMotion||window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    if(!resting){
      resting=true;
      document.body.classList.toggle('view-at-rest-still',!!instant);
      document.body.classList.add('view-at-rest');
    }
    if(instant||age>=fadeTime){
      if(fp.waitPick){g3.cancelHover?.();fp.waitPick=null;}
      miniR=fp.aim=fp.aimAt=null;fp.aimT=-Infinity;fadeInk=null;
      return 0;
    }
    const t=age/fadeTime;
    return 1-t*t*(3-2*t);
  }
  function stillHud(ctx,x0,y0,w,h,now,cam){
    const alpha=hudLight(now);
    if(!alpha)return;
    if(alpha>=1)return viewHud(ctx,x0,y0,w,h,now,cam,false);
    // 只在淡出这半秒暂存界面。纸纹和字各有透明度，不能直接覆盖上一层的 globalAlpha。
    if(!fadeInk){
      const sheet=document.createElement('canvas');
      const ratio=Math.min(Math.abs(ctx.getTransform().a)||1,Math.sqrt(2073600/(w*h)));
      sheet.width=Math.ceil(w*ratio);sheet.height=Math.ceil(h*ratio);
      fadeInk=sheet.getContext('2d');
    }
    const ink=fadeInk,sheet=ink.canvas,u=sheet.width/w,v=sheet.height/h;
    ink.clearRect(0,0,sheet.width,sheet.height);ink.save();
    try{
      ink.setTransform(u,0,0,v,-x0*u,-y0*v);
      viewHud(ink,x0,y0,w,h,now,cam,false);
    }finally{ink.restore();}
    ctx.save();ctx.globalAlpha*=alpha;ctx.drawImage(sheet,x0,y0,w,h);ctx.restore();
  }

  // 画卷上的地图、字与线条都有自己的透明度。用一张只含界面的透明层作整体混合。
  // 尺寸取方窗终态，同一段飞行及中途折返复用，不从三维画布读像素。
  const travelInk=new WeakMap();
  function travelHud(ctx,a,now){
    const {box:b,world,controlFade:alpha}=a;
    if(a.switchUI){
      PP.WORLD_WINDOW.muteControls();
      if(!a.controls)PP.ATLAS?.warm(destId(),chartLevel());
    }
    if(a.controls||!(alpha>0)){a.prompt=null;return;}
    let ink=travelInk.get(a);
    if(!ink){
      const sheet=document.createElement('canvas');
      const scale=Math.min(Math.abs(ctx.getTransform().a)||1,Math.sqrt(8294400/(world.w*world.h)));
      sheet.width=Math.max(1,Math.ceil(world.w*scale));
      sheet.height=Math.max(1,Math.ceil(world.h*scale));
      ink=sheet.getContext('2d');
      travelInk.set(a,ink);
    }
    // 在方窗的排版尺寸下落笔，避免小地图或按键跨过折行阈值时跳大一级。
    const sheet=ink.canvas,x=sheet.width/world.w,y=sheet.height/world.h;
    ink.clearRect(0,0,sheet.width,sheet.height);
    ink.save();
    try{
      ink.setTransform(x,0,0,y,-b.x*x,-b.y*y);
      petBar(false,true);
      viewHud(ink,b.x,b.y,world.w,world.h,now,fpCam(),a);
    }finally{
      ink.restore();
      miniR=null;
      fpBar();
    }
    const edge=a.inset;
    ctx.save();
    ctx.beginPath();ctx.roundRect(b.x+edge,b.y+edge,b.w-edge*2,b.h-edge*2,a.radius);ctx.clip();
    ctx.globalAlpha*=alpha;
    ctx.drawImage(sheet,b.x,b.y,b.w,b.h);
    ctx.restore();
  }

  function viewHud(ctx,x0,y0,w,h,now,cam,inFlight){
    if(fp.cafePage){
      miniR=null;fp.aim=null;fp.aimT=-Infinity;
      return;
    }

    if(fp.hearth&&!bigMap){
      miniR=null;fp.aim=null;fp.aimT=-Infinity;PP.HEARTH.hud(ctx,fp,x0,y0,w,h);
      return;
    }
    // 野餐相片截取此时的画面，保留现场与手里的食物，清掉准星、地名和动作提示。
    if(fp.lift){
      miniR=null;fp.aim=null;fp.aimT=-Infinity;liftStatus(ctx,x0,y0,w,h);
      return;
    }
    if(fp.picnic&&!bigMap){
      miniR=null;fp.aim=null;fp.aimT=-Infinity;
      return;
    }
    const cyw=Math.cos(cam.yaw),syw=Math.sin(cam.yaw),cp=Math.cos(cam.pitch),sp=Math.sin(cam.pitch),f=1/Math.tan(cam.fov/2);
    try { /* 鱼线在世界里连到浮漂。这里仅提示咬钩。 */ const bb = bobNow(now); if (bb) { const mx = (bb.u - cam.eye[0]) * 2.83, my = (bb.v - cam.eye[1]) * 2.83, mz = (bb.z + 0.3 - bb.dip - cam.eye[2]) * 1.155, rx = -mx * syw + my * cyw, fw = mx * cyw + my * syw, u2 = mz * cp - fw * sp, f2 = mz * sp + fw * cp;
        if (f2 > 1) { const bx = x0 + w / 2 + (rx * f / (w / h)) / f2 * (w / 2), by = y0 + h / 2 - (u2 * f) / f2 * (h / 2);
          if (fp.fish && fp.fish.ph === 'bite') { const k = (now % 500) / 500; ctx.strokeStyle = `rgba(255,255,255,${0.8 * (1 - k)})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(bx, by + 4, 8 + k * 26, (8 + k * 26) * 0.35, 0, 0, 6.283); ctx.stroke(); } } }
    } catch (e) { fp._lineError=String(e); }
    // 读卷与设置接管输入。保留手和场景，合上再探测准星下的新目标。
    if(fpMenu||uiOpen()){
      if(fp.waitPick){g3.cancelHover?.();fp.waitPick=null;}
      miniR=null;fp.aim=fp.aimAt=null;fp.aimT=-Infinity;
      return;
    }
    const showingCatch=catchCard(ctx,x0,y0,w,h,now);
    // 准星 + 准星指着的东西
    const cur = !lookOn() && fp.mx != null && !fp.overUI && fp.mx >= x0 && fp.mx <= x0 + w && fp.my >= y0 && fp.my <= y0 + h ? [fp.mx - x0, fp.my - y0] : null;
    if(showingCatch){fp.aim=null;fp.aimT=-Infinity;fp.aimAt=null;}
    else if(!inFlight)aimUpdate(now,cur,x0,y0,w,h);
    const prompt=inFlight?.prompt||fp;
    workHUD(ctx,x0,y0,w,h,now);
    const cx0 = x0+w/2,cy0=y0+h/2;
    const occupied=!!fp.twig||fp._vmPose?.wk||(fp.work && now-fp.work.t0<fp.work.dur);
    // 自由跟随时无目标的白点会落在主角背上。只在眼视角、锁定鼠标或真正瞄到目标时落笔。
    // 角色始终复用渲染时的投影。树下主动收回悬臂后，屏幕中央有时正是主角的后脑。
    // 只让开准星墨迹。实际拾取、鼠标点击和按键仍指向相同的世界位置。
    const selfView=cam.third>=.6&&!inFlight&&fp.vis?.find(v=>v.me);
    const onBack=selfView&&Math.abs(cx0-selfView.sx)<selfView.px*.294+7&&
      cy0>selfView.sy-selfView.px*1.146-6&&cy0<selfView.sy+6;
    // 线在水中时，提示来自真漂和鱼讯。收线或中断的当帧直接回到常规准星条件。
    // 地图停在观察位时，只有真正拾取到这一个体才让开脸前的准星。
    // 手动离开、动物走出画面、转向其他物件仍用平时的准星，拾取本身不变。
    const watch=fp.bankAim?.animal;
    const watching=watch&&!occupied&&prompt===fp&&fp.aim&&fp.aimView?.actor?.k==='resident'&&
      fp.aimView.actor.pk===watch&&fp.aimView.actor.id===fp.bankAim.id;
    const sight=!fp.fish&&!onBack&&!watching&&(!cam.third||lookOn()||prompt.aim&&!occupied);
    if(sight&&!showingCatch&&!bigMap&&!fpMenu&&(!guided()||destId()!=='forest')&&(lookOn()||!cur&&!prompt.aimAt)){
      // 准星始终留有空心。手在工作时收成一颗微小的点，给器具留出空间。
      const s=U.clamp(Math.min(w,h)/615,.76,1.39);
      ctx.save();ctx.translate(cx0,cy0);ctx.lineCap='round';
      if(occupied||!prompt.aim){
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
    const walkVisible=PP.GUIDE?.inField()||PP.onboard?.active()||guided()&&!!document.body.classList.contains('walk-guided');
    const shareHints=w>=275&&h>=320;
    const actionVisible=!fp.twig&&!showingCatch&&!walkVisible&&aimChip(ctx,x0,y0,w,h,shareHints,prompt,!!selfView,!!watching);
    // 默认给左爪和地面留空间，H 可以展开，已设置的偏好继续沿用。
    if(!walkVisible&&!showingCatch&&!fpMenu&&!bigMap&&!uiOpen()){
      const expanded=S().fpKeysHide===false;
      const firstHint=PP.ROAM_SETTINGS.firstHint?.(fpHintT);
      const free=!fp.work?.site&&!fp._vmPose?.wk&&!fp.glide&&!prompt.aim&&!fp.cup&&!fp.swim;
      // 极小窗优先显示眼前能操作的物件，避免把提示挤到顶栏或覆盖按键。
      if(expanded?(!actionVisible||shareHints):firstHint&&!actionVisible&&free&&w>375)PP.ROAM_SETTINGS.keys(ctx,x0,y0,w,h,{expanded,withAction:!!actionVisible,
        swim:fp.swim,dest:!!destId(),cup:!!fp.cup,look:!lookOn()&&lastPT!=='touch'?(lookPref()&&!fp.freeMouse?'lock':'edge'):''
      });
    }
    const dst=destId(),roomHere=!dst&&!fp.under&&F.roomAt(fp.q.u,fp.q.v,fp.q.lv);
    const platform=!dst&&!fp.under&&!roomHere&&F.MODS.find(q=>q.lv===fp.q.lv&&F.inMod(q,fp.q.u,fp.q.v));
    // 跳起时仍按起跳岩面题名，落稳后再由新脚点决定。小地图、角标和到达题字同源。
    const titleZ=fp.air&&Number.isFinite(fp.fallZ)?Math.min(fp.q.z,fp.fallZ):fp.q.z;
    const here=dst?PP.DEST.N(dst):fp.under?'林间泉':roomHere?.nm||platform?.name||F.precinct(fp.q.u,fp.q.v,fp.air?lvAt(titleZ):fp.q.lv,titleZ);
    // 到达新地方时题名一次，留出上方的天际线。
    { const dest=dst, submerged=fp.under,rr=roomHere,md=platform;
      const outside=!dest&&!submerged&&!rr&&!md;
      const nm=here;
      const key=dest?'destination:'+dest:submerged?'under':rr?rr.id:md?'m:'+md.name:'out:'+nm;
      // 同一道门口来回移动、登阶换层、自动穿过小过道时不连续换题字。
      if(fp._roomK==null)fp._roomK=key;
      if(key!==fp._arrival){
        fp._arrival=key;fp._arrivalTime=now;
        if(fp.roomPop&&fp._roomK!==key)fp.roomPop.until=Math.min(fp.roomPop.until,now+184);
      }
      if(key!==fp._roomK&&now-fp._arrivalTime>=(outside?340:145)){
        const quiet=fp.auto||fp.mapGoal||walkVisible||fp.lift||fp.glide||fp.swim&&!submerged;
        const show=(!dest&&!submerged||S().fpMap===false)&&h>=248&&w>=342&&!quiet;
        if(show&&(fp._prevArrival!==key||now-fp._lastTitle>5100)){
          fp.roomPop={nm,sub:dest?'':submerged?'林间泉':F.NAME[fp.q.lv],t:now,until:now+2390};
          fp._prevArrival=key;fp._lastTitle=now;
        }
        fp._roomK=key;
      }
      const rp=fp.roomPop;
      if(rp&&now<rp.until&&!walkVisible){
        const a=U.clamp(Math.min((now-rp.t)/337,(rp.until-now)/497),0,1);
        const size=U.clamp(Math.min(w,h)*.049,18,36),cy=y0+h*.153+(1-a)*3;
        ctx.save();ctx.globalAlpha=a*a*(3-2*a);ctx.textAlign='center';ctx.textBaseline='middle';
        ctx.font='400 '+size+'px "Desktopia Brush","Kaiti SC","KaiTi",serif';
        const span=Math.min(w*.26,ctx.measureText(rp.nm).width*.5)+size*.53;
        ctx.shadowColor='rgba(26,31,39,.92)';ctx.shadowBlur=5;ctx.shadowOffsetY=1.7;
        ctx.lineJoin='round';ctx.strokeStyle='rgba(43,38,39,.48)';ctx.lineWidth=2.34;
        ctx.strokeText(rp.nm,cx0,cy,w*.52);
        ctx.fillStyle='#fff5db';ctx.fillText(rp.nm,cx0,cy,w*.52);
        ctx.lineWidth=1.09;
        for(const sign of [-1,1]){
          const dx=cx0+sign*span,fy=cy+.035*size,s=sign*size;
          ctx.beginPath();ctx.moveTo(dx,fy);ctx.quadraticCurveTo(dx+.35*s,fy-size*.037,dx+1.12*s,fy);
          ctx.quadraticCurveTo(dx+.53*s,fy+size*.053,dx,fy);ctx.fill();
          ctx.beginPath();ctx.moveTo(dx,fy);ctx.quadraticCurveTo(dx+s*.111,fy-size*.16,dx+s*.24,fy-size*.121);
          ctx.quadraticCurveTo(dx+s*.17,fy,dx,fy);ctx.fill();
        }
        if(rp.sub){
          ctx.font=mapFont(U.clamp(size*.442,11,16),500);
          ctx.fillStyle='#f4e7c6';ctx.strokeText(rp.sub,cx0,cy+size*.913);ctx.fillText(rp.sub,cx0,cy+size*.913);
        }
        ctx.restore();
      }
    }
    if(!bigMap&&!fpMenu&&!uiOpen()&&!walkVisible&&!showingCatch){
      const hints=S().fpKeysHide===false;
      if(!destId()){
        if(fp.under)PP.SPRING_GUIDE.hud.draw(ctx,fp,seaRoute(now),cam,aquaCollision(),x0,y0,w,h,now,hints,actionVisible);
      }else if(fp.swim&&!fp.bank&&!hints&&!actionVisible)PP.SPRING_GUIDE.hud.shore(ctx,x0,y0,w,h);
    }
    // 左上角标记所在地点，右上角留给漫游操作。
    const where=dst?here+' · Tab 地图':(fp.under?'林间泉':F.NAME[fp.q.lv])+' · '+here;
    const ms=Math.min(PP.ATLAS.miniSize(w,h),talkPad()?.map??Infinity);
    if(!ms)miniR=null;
    else if(S().fpMap!==false&&!bigMap){
      const short=ms<89,off=short?8:16,mx=x0+off,my=y0+off;
      drawMap(ctx,mx,my,ms,ms,chartLevel(),false);
      const beacon=!destId()&&fp.under&&fp.beacon;
      const label=beacon?beacon.t:here;
      const route=beacon&&seaRoute(now);
      const hint=route?route.at?'抵达':Math.max(1,Math.round(route.length))+' 格':'Tab';
      miniR=[mx,my,ms,short?ms:PP.ATLAS.badge(ctx,mx,my,ms,label,hint,!!beacon)];
    }
    else if(!bigMap){
      miniR=null;
      const room=miniReserve(w,h)-22;
      if(room>48){
        // 关闭小地图时只写所在地点。宽窗有余地才添方向，避免白字浮在亮天空上。
        ctx.save();ctx.textAlign='left';ctx.textBaseline='middle';
        const size=U.clamp(fs*.852,12,15),x=x0+10,y=y0+10,ht=Math.round(size+13);
        ctx.font=PP.FONT(size);
        let caption=where;
        if(ctx.measureText(where).width+22>room)caption=here;
        const len=ctx.measureText(caption).width;
        if(len+15.5<=room){
          const w=Math.ceil(len+16);
          mapRound(ctx,x+.5,y+.5,w,ht,5);ctx.fillStyle='rgba(48,34,31,.86)';ctx.fill();
          ctx.strokeStyle='rgba(241,206,142,.74)';ctx.lineWidth=1;ctx.stroke();
          ctx.fillStyle='#fff3d8';ctx.fillText(caption,x+8.5,y+ht*.5+1);
        }
        ctx.restore();
      }
    }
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
  const USE_LABEL = { sit: '坐一会儿（回体力）', rock: '摇一摇，打个盹', lamp: '摸一摸', climb: '爬上去看看', play: '玩毛线', warm: '窝一会儿', rug: '在上面打滚', sleep: '睡一觉（回体力）', write: '写日记', rummage: '查看存放的物品', sniff: '闻一闻', table: '坐一坐，喝口热可可', book: '看书', piano: '弹一曲（心情变好）', nap: '窝进去打个盹', music: '放一张唱片，跳个舞', look: '看一看' };
  let propKey = '', propList = null,propFeet=null;
  // 圆形摆件没有固定的正面。按房间本地坐标选向内且不穿入邻物的一侧，
  // 不依赖摆件纹饰朝向。椅子、镜子和工作台仍从正面互动。
  const everySide=new Set(['vase','hangplant','flamp','potplant','plant','lamp','candle','yarn','globe']);
  function useFrom(it,layout,box){
    const front=FURN.front(it,null,layout);
    if((!everySide.has(it.f)&&!FURN.D[it.f].souvenir) || !(E().layoutV>=10))return front;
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
  // 前侧的二维矩形会漏掉外伸的灯罩、桌脚和低矮的软垫。只在对应的家具体素生效后
  // 找同屋里最近能站稳的点。试摆时还没有新体素，沿用独立的平面通行检查。
  function checkFurnitureFeet(items,V){
    const prior=routeVox;
    routeVox=V;
    try{
      const routes=new Map();
      for(const p of items){
        const [u,v,lv]=p.at,base=Z[lv],r=RM[p.room];
        // 一条窄缝可以容下站姿，但脚下这一格不一定与门口连通。
        if(r?.c&&!routes.has(r))routes.set(r,roomWays(r));
        const through=routes.get(r);
        const valid=(x,y)=>{
          const g=surf(x,y,base+1.38);
          return g.lv===lv&&Math.abs(g.z-base)<.58&&!blocked(x,y,g.z,BODYH)&&
            (!through||through.near(x,y,.386)>=0);
        };
        if(!r||valid(u,v))continue;
        const obj=F.toW(F.frameOf(p.room),p.it.u,p.it.v);
        let best=null,score=Infinity;
        for(let j=1;j<=10&&score>j*.187-.145;j++){
          const a=j*.187;
          for(let i=0;i<8*j;i++){
            const phi=i*Math.PI/(4*j),x=u+a*Math.cos(phi),y=v+a*Math.sin(phi);
            if(!F.inRoom(r,x,y,.29)||!valid(x,y))continue;
            const cost=a+.118*Math.hypot(x-obj[0],y-obj[1])+
              [[.142,0],[-.142,0],[0,.142],[0,-.142]].reduce((n,[dx,dy])=>n+(valid(x+dx,y+dy)?0:.188),0);
            if(cost<score){score=cost;best=[x,y,lv];}
          }
        }
        if(best)p.at=best;
      }
    }finally{routeVox=prior;}
  }
  function props(checkFeet=true) {
    const walk=checkFeet&&fp&&!fedit&&!destId()&&vox?.fitting&&vox.m===meshes.main?.cpu&&vox.m.fitting===vox.fitting;
    const L0=FURN.layout(E()),k=JSON.stringify(L0)+dirtyK,feet=walk?vox.feetToken:null;
    if(k===propKey&&propList&&feet===propFeet)return propList;
    propKey=k;propFeet=feet;
    const fix = F.FIX.map(f => {
      const o = { id:f.id, at:[f.at[0],f.at[1],f.lv], do:f.do, label:f.label, cur:f.cur, room:f.room, i:f.i };
      if(f.target)o.target=f.target;
      if(f.cuts)o.cuts=f.cuts;
      if(f.activity)o.activity=f.activity;
      if(f.chairs)o.chairs=f.chairs;
      if(f.sleeper)o.sleeper={...f.sleeper,z:Z[f.lv]+f.sleeper.dz};
      if(f.do==='bath'&&f.ob[0]?.[0]==='c'){
        const [,u,v]=f.ob[0];
        o.basin={u,v,z:Z[f.lv]+2.066};
      }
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
    if(walk)checkFurnitureFeet(fur,vox);
    return (propList = fix.concat(fur));
  }
  // 花房的花盆、阀门：标签跟着花盆里的情况变
  // 用实际盆位与花种。关闭卷面只开始动作，入土、出水和摘下的瞬间才提交库存。
  const potSite=i=>props().find(p=>p.do==='pot'&&p.i===i);
  // 用盆内的泥面做两种视角共用的落点。单用人物眼高算的俯角，肩后相机
  // 会把准星投到花盆旁边，播种后再按 E 就找不到刚种好的那一株。
  function aimPot(i){
    const [x,y]=F.GPOTS[i],q=fp.q,z=Z[1]+1.873;
    fp.bankAim={id:null,pot:i,u:q.u,v:q.v,x,y,z,yaw:fp.yaw,pitch:fp.pitch};
    fp._camT=fp._cam=fp.aim=fp.waitPick=null;fp.aimT=-Infinity;
    g3.cancelHover?.();
  }
  function findPot(i){
    const pr=potSite(i);
    if(!fp||!pr||destId())return;
    const [u,v,lv]=pr.at,[x,y]=F.GPOTS[i];
    fp.auto=null;
    fp.mapGoal={id:null,u,v,lv,address:{exhibit:true,pot:i,pk:pr.id,u:x,v:y,height:2.064,lv}};
  }
  function potDisplay(now){
    const pots=potList(),w=fp?.work;
    // 只在播种时换床。夹头越过盆沿之前，旧根垫沉到水下，陆生种露出湿泥，水生种留浅汪。
    // 手上仍有种子时只预览，打断后当前盆的托盘回位。种下那一刻才写入存档。
    const curve=t=>{t=Math.min(1,Math.max(t,0));return t*t*(3-2*t);};
    const show=(i,bed,aqua,k)=>{
      pots[i]=k<.001?bed:k>.999?(aqua?{pool:true}:bed?{mulch:true}:null):{turn:{bed,aqua,k}};
    };
    if(w?.k==='flower'&&w.verb==='water'&&w.touched&&!w.still&&PP.LIFE.PL[w.seed].aquatic&&pots[w.i]?.wet){
      const rise=PP.FORT.bedRise(w,(now-w.t0)/w.dur);
      if(rise<1)pots[w.i].rise=rise;
    }
    if(w?.k==='flower'&&w.verb==='sow'){
      const t=(now-w.t0)/w.dur,aqua=PP.LIFE.PL[w.seed].aquatic;
      const k=w.still?Number(t>=.49):curve((t-.063)/.533);
      if(w.touched)fp._bedReset=null;
      if(t<.948&&(!pots[w.i]||pots[w.i].spent||pots[w.i].id===w.seed)){
        if(w.bed||aqua){
          show(w.i,w.bed,aqua,k);
          if(!w.touched&&!w.still)fp._bedReset={i:w.i,bed:w.bed,aqua,k,now};
        }else pots[w.i]=null;
      }
    }else if(fp?._bedReset){
      const {i,bed,aqua,k,now:stamp}=fp._bedReset,t=(now-stamp)/435,left=pots[i];
      if(t>=1||w||left&&!left.spent||left?.id!==bed?.id)fp._bedReset=null;
      else show(i,bed,aqua,k*(1-curve(t)));
    }
    return pots;
  }
  // 落脚点在各盆的向阳侧。短移也用当前位置的地板和碰撞体检验，正面被挡时走同层通道。
  // 不让地图导航的跳障把人送上盆沿，更不能在走路期间把种子、收成或半升水划走。
  function potFloor(u,v,lv){
    const z=fp.q.z,g=surf(u,v,z+stepAt(u,v,z));
    // 盆托高于脚下的平台也可能刚好够到一步。按下一步的真实起步高度排除盆托，不能抄近路踩上去。
    return g.lv===lv&&Math.abs(g.z-Z[lv])<.826&&!blocked(u,v,g.z)&&!entersBasket(u,v);
  }
  function potRoute(pr){
    const q=fp.q,[u,v,lv]=pr.at,goal={u,v,lv};
    if(q.lv!==lv||Math.abs(q.z-Z[lv])>.826||!potFloor(u,v,lv))return null;
    function straight(a,b){
      const n=Math.ceil(Math.hypot(b.u-a.u,b.v-a.v)/.085);
      for(let j=1;j<=n;j++)if(!potFloor(a.u+(b.u-a.u)*j/n,a.v+(b.v-a.v)*j/n,lv))return false;
      return true;
    }
    if(straight(q,goal))return [goal];
    const legal=pts=>{
      let len=0;
      return pts.every((p,i)=>{
        const a=i?pts[i-1]:q;
        len+=Math.hypot(p.u-a.u,p.v-a.v);
        return len<10.4&&p.lv===lv&&!p.ramp&&straight(a,p);
      });
    };
    const plan=fpPlan(q,u,v,lv);
    if(plan?.length){
      const last=plan[plan.length-1];
      if(Math.hypot(last.u-u,last.v-v)>.001)plan.push(goal);
      if(legal(plan))return plan;
    }
    // 半格路网会漏掉接水盘边缘的短弧。贴圆心试几条同层弧，只接受每一步可正走的方案。
    const [x,y]=F.GPOTS[pr.i],start=Math.atan2(q.v-y,q.u-x),turn=Math.atan2(v-y,u-x)-start;
    const delta=Math.atan2(Math.sin(turn),Math.cos(turn)),n=Math.max(1,Math.ceil(Math.abs(delta)/.24));
    for(const r of [Math.hypot(v-y,u-x),1.59,2.133]){
      const arc=[];
      for(let j=0;j<n;j++){
        const a=start+delta*j/n;
        arc.push({u:x+r*Math.cos(a),v:y+r*Math.sin(a),lv});
      }
      arc.push(goal);
      if(legal(arc))return arc;
    }
    return null;
  }
  function potHeld(a){
    return !destId()&&fp.p.action==='fp'&&fp.p===a.owner&&E()===a.record&&E().gh.pots[a.i]===a.item&&
      !bigMap&&!fpMenu&&!uiOpen()&&!fp.air&&!fp.glide&&!fp.swim&&!fp.lift&&!fp.fish&&!fp.hearth&&!fp.wood&&!fp.cup&&
      !fp.keys.has('jump')&&!fp.keys.has('crouch')&&!fp.keys.has('f')&&!fp.keys.has('b')&&!fp.keys.has('l')&&!fp.keys.has('r');
  }
  function potStep(dt){
    const a=fp.auto,w=a.flower,q=fp.q,[u,v,lv]=w.pr.at;
    const turn=x=>Math.atan2(Math.sin(x),Math.cos(x));
    const stop=()=>{
      fp.auto=null;fp.p.anim='idle';
    };
    if(!potHeld(w)||q.lv!==lv||Math.abs(turn(a.yaw-fp.yaw))>.08||Math.abs(a.pitch-fp.pitch)>.08){
      stop();return false;
    }
    const at=approachWalk(a,dt,3.67,.117,potFloor,lv);
    if(at<0){
      stop();PP.ui.toast('前面被挡住了，请从花台内侧靠近。',1.81);return false;
    }
    const [x,y]=F.GPOTS[w.i],theta=Math.atan2(y-q.v,x-q.u);
    const pitch=Math.atan2(Z[lv]+1.873-q.z-eyeAbove(),Math.max(1,Math.hypot(x-q.u,y-q.v))*ZK3);
    fp.yaw=a.yaw=fp.yaw+U.clamp(turn(theta-fp.yaw),-dt*4.52,dt*4.52);
    fp.pitch=a.pitch=fp.pitch+U.clamp(pitch-fp.pitch,-dt*3.34,dt*3.34);
    fp._cam=fp._camT=fp._vmPose=null;
    if(!at)return true;
    fp.p.anim='idle';
    if(Math.abs(turn(theta-fp.yaw))>.008||Math.abs(pitch-fp.pitch)>.008)return true;
    stop();
    if(Math.hypot(q.u-u,q.v-v)<.006&&potFloor(u,v,lv))potBegin(w);
    return true;
  }
  function potBegin(w){
    const {i,verb,seed}=w,q=fp.q,[u,v]=F.GPOTS[i],g=PP.LIFE.potInfo(i);
    if((verb==='sow'?!!g:g?.id!==seed)||!potHeld(w))return;
    const up=verb==='pick'||verb==='pollinate',p=PP.LIFE.PL[seed],[a,b]=RM.green.c,face=Math.atan2(b-v,a-u);
    const aim=verb==='pick'?PP.CITY.harvestPoint:PP.CITY.flowerPoint;
    const target=up?aim(p,g.stage,u,v,Z[1]+1.846,face):[u,v,Z[1]+(verb==='sow'?F.bedLevel(p.aquatic,false):1.873)];
    if(!target)return;
    const [x,y,z]=target;
    const [dur,hit]={sow:[1750,.777],water:[1864,.522],pollinate:[1579,.502],pick:[1938,.578]}[verb];
    fp.yaw=Math.atan2(y-q.v,x-q.u);
    fp.pitch=Math.atan2(z-q.z-eyeAbove(),Math.max(Math.hypot(x-q.u,y-q.v),1)*ZK3);
    const axis=verb==='pollinate'?PP.CITY.flowerAxis(p,face):null;
    fp.work={...w,k:'flower',bed:verb==='sow'?PP.LIFE.potBed(i):null,axis,site:{u:x,v:y},origin:[q.u,q.v,q.z],target,id:null,
      view:fp.yaw,dur,hit,t0:performance.now(),tool:'use',
      still:S().reduceMotion||window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches};
    aimPot(i);
  }
  function potCard(i){
    const H=PP.HERBARIUM;
    if(!H)return PP.econ.openPanel('gh');
    if(fp?.work&&performance.now()<fp.work.t0+fp.work.dur)return;
    const viewer=fp?.p;
    if(fp){fp.auto=fp.mapGoal=null;fp.keys.clear();lookFree();}
    H.page(i,(verb,seed)=>{
      if(!viewer){
        if(!H.action(i,verb,seed))return;
        return potCard(i);
      }
      const pr=potSite(i);
      if(!fp||!pr||destId()||fp.p!==viewer||fp.fish||fp.wood||fp.swim||fp.air||fp.glide||fp.lift||fp.hearth||fpRange({k:'prop',pr}))return;
      const pts=potRoute(pr);
      if(!pts){
        PP.ui.toast('先从花台内侧走近这只花盆，再按 E。',1.824);return;
      }
      fp.pose=fp.orbit=fp.bankAim=fp.sampleFocus=fp.through=fp.mapGoal=null;
      fp.keys.clear();
      const flower={i,seed,verb,pr,owner:viewer,record:E(),item:E().gh.pots[i]};
      fp.auto={flower,pts,i:0,yaw:fp.yaw,pitch:fp.pitch};
    });
  }
  // 和手指、夹头共用这次绘制的时刻，慢帧中途经过落点也不会提前扣种或移走花朵。
  function plantStep(now=performance.now()){
    const w=fp.work,q=fp.q,panel=uiOpen();
    // 伙伴簿内不推进接触时刻。已经剪下的花也等普通菜单收好再落篮，
    // 保留原来的 touched 标记和收获，决不重算物品。转向、离开和主动取消仍立即生效。
    const paused=fpMenu||panel&&document.querySelector('.actor-book,.journey-family')||w.touched&&(bigMap||panel);
    if(paused||w.heldAt!=null){
      w.t0=now-(w.heldAt??=w.played||0);
      if(!paused)w.heldAt=null;
    }
    if(w.record!==E()||w.owner!==fp.p||destId()||fp.air||fp.swim||fp.glide||
        Math.hypot(q.u-w.origin[0],q.v-w.origin[1],q.z-w.origin[2])>.052||Math.abs(Math.sin(.5*(fp.yaw-w.view)))>.036||
        !paused&&(bigMap||fpMenu||panel||!w.touched&&!potHeld(w))){
      fp.work=null;
      return;
    }
    if(paused)return;
    const t=(w.played=now-w.t0)/w.dur;
    if(!w.touched&&t>=w.hit){
      w.touched=true;
      const ok=PP.HERBARIUM.action(w.i,w.verb,w.seed);
      if(!ok){
        fp.work=null;
        if(w.verb!=='water')PP.ui.toast(w.verb==='pick'?'行囊放不下收成，先腾些地方吧。':'盆里的东西变了，请再看一眼。',2.287);
        return;
      }
      if(w.verb==='water'&&!w.still&&PP.LIFE.PL[w.seed].aquatic)ripple(w.target[0],w.target[1]);
      const text={sow:'种下了'+PP.LIFE.PL[w.seed].name+' · 按 E 浇水',water:PP.LIFE.PL[w.seed].aquatic?'水位恢复了。':'土湿透了，半天内不用再浇。',pollinate:'花粉沾上了花心。'};
      if(text[w.verb])PP.ui.toast(text[w.verb],2.387);
      fp.aim=fp.waitPick=null;fp.aimT=-Infinity;g3.cancelHover?.();
    }
    if(t>=1){
      fp.work=null;
      // 解除锁定后，继续从泥面方向拖动。不要在这一帧把视线弹回已被采下的花顶。
      if(fp.bankAim?.pot===w.i){
        const a=fp.bankAim;
        fp.yaw=Math.atan2(a.y-q.v,a.x-q.u);
        fp.pitch=Math.atan2(a.z-q.z-eyeAbove(),Math.max(1,Math.hypot(a.x-q.u,a.y-q.v))*ZK3);
        aimPot(w.i);
        fp.bankAim.putDown=w.t0+w.dur*.884;
      }
    }
  }
  const rainNames=['','麦穗色雨披','茜红雨披','鹿皮靴','枣红油纸伞','靛青油纸伞','琥珀油纸伞'];
  function rainKey(p){
    const d=p?.d;
    if(!d)return 0;
    return d.rainCape==='madder'?2:d.rainCape?1:0;
  }
  function coatPart(id){
    const n=id===213?(fp?.p||mainP())?.d?.rainParasol||4:id-206;
    if(n<1||n>=rainNames.length)return null;
    const src=props().find(q=>q.id===119);
    return src&&{...src,gear:n};
  }
  function gearLabel(p,item){
    if(!item)return p?.d?.rainCape?'把雨披挂回衣钩':'穿上蜂蜡雨披';
    const d=p?.d||{};
    if(item===3)return (d.rainBoots?'脱下':'穿上')+rainNames[3];
    if(item>3)return (d.rainParasol===item?'收好':d.rainParasol?'换上':'带上')+rainNames[item];
    const worn=rainKey(p);
    return (worn===item?'挂回':worn?'换上':'穿上')+rainNames[item];
  }
  function raincoat(p,item){
    if(!p?.d)return;
    if(fp&&(fp.air||fp.swim||fp.fish||fp.cup||fp.wood||fp.glide||fp.cafeManual||fp.work&&performance.now()<fp.work.t0+fp.work.dur)){
      PP.ui.toast('先站稳，腾出双手再换雨具',1.6);return;
    }
    const d=p.d;
    let title;
    if(item===3){
      const feet=PP.TRACKS.pattern(d.species)[0];
      if(!d.rainBoots&&feet>=7&&feet<=10){PP.ui.toast('这双靴子不合脚，换件雨披吧',1.7);return;}
      if(d.rainBoots)delete d.rainBoots;else d.rainBoots=true;
      title=d.rainBoots?'穿好鹿皮靴 · 沙地和雪地能看见鞋印':'把鹿皮靴放回窗边';
    }else if(item>3){
      if(d.rainParasol===item)delete d.rainParasol;else d.rainParasol=item;
      title=d.rainParasol?'带上'+rainNames[item]+' · 落雨时撑开':'把油纸伞放回伞筒';
    }else{
      if(rainKey(p)&&(!item||item===rainKey(p)))delete d.rainCape;else d.rainCape=item===2?'madder':'wax';
      title=d.rainCape?'系好'+rainNames[rainKey(p)]+' · 雨天戴上兜帽':'把雨披挂回了衣钩';
    }
    if(fp){
      fp.aim=null;fp.aimT=-Infinity;fp._vmPose=null;
      fp._dressAt=item>=3||S().reduceMotion||window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches?0:performance.now();
    }
    PP.save.soon();
    if(!PP.F?.hushed?.()||fp)PP.ui.toast(title,1.66);
  }
  function storageAction(pr){
    if(pr.do!=='rummage')return '';
    return pr.activity||({parts:'parts',wardrobe:'cloak',clothtrunk:'cloak',trunk:'bag',cupboard:'cook'})[pr.f]||'bag';
  }
  function propLabel(pr) {
    if(pr.f==='globe')return FURN.deskTurn(pr.it).moving?'地球仪 · 停住':'地球仪 · 拨动';
    if(pr.do==='rummage'){
      switch(storageAction(pr)){
        case 'cloak':return gearLabel(fp?.p||mainP(),pr.gear);
        case 'parts':return '零件箱 · 查看用料和手艺';
        case 'cook':return '橱柜 · 查看食谱与食材';
        case 'bag':return '木箱 · 整理行囊';
      }
    }
    if(pr.do==='coffee'){
      const r=PP.COFFEE.record(),n=PP.COFFEE.pending();
      return '晨雾咖啡角 · '+(n?'继续'+n.label:r.cup?'我的'+PP.COFFEE.drinks[r.cup.drink].name:'磨豆、冲煮、品饮');
    }
    const L0 = PP.LIFE, TN = L0 ? L0.TEMPN : {};
    if(pr.do==='pot'){
      const f=L0&&L0.potInfo(pr.i);
      if(!f)return L0?.RARE_IDS.some(id=>PP.econ.has('r_'+id))?'花盆 · 挑种苗':'空花盆 · 去哪找种苗';
      const sprout=L0.PL[f.id];
      return f.name+' · '+(f.stage===3?'收进花篮':f.flowering&&f.stage===2&&!f.pol?'轻刷花心':
        !f.wet?(sprout.aquatic?'补些水':'给它浇水'):f.pol?'已授粉':sprout.stages[f.stage]);
    }
    if(pr.do==='valve'){
      const t=E()?.gh?.temp||'mild',n=['凉爽','温和','暖和'];
      const warn=fort().fuel<10&&t==='warm'?' · 石炉缺柴':'';
      return '暖气 '+(TN[t]||n[1])+(fp?' → '+n[1+nextHeat()]:' · 调节室温')+warn;
    }
    if (pr.do === 'stoke') return '石炉 '+Math.round(fort().fuel)+'% · '+(fort().fuel>=99.5?'炉火正旺':fp?.wood?'添柴':'去柴房抱柴');
    if (pr.do === 'wood') return freeWood()<.5?'柴架空了 · 到林间拾落枝':'柴房 · 抱一捆干柴';
    if(pr.activity==='taste')return PP.econ.count('pickle')?'揭开坛盖 · 尝尝酸菜':PP.CRAFT?.jarHint?.()||'看看腌菜坛';
    if(pr.do==='dine')return PP.econ.tableLeft(fp?.p||mainP())?'餐桌 · 还有半份饭':'餐桌 · 坐下用餐';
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
  const FIXK = { [PK.mail]: { k: 'mail', label: '信箱：看信', cur: 'mail' }, [PK.tap]: { k: 'tap', label: '水龙头：打水喝（解渴）', cur: 'water' }, [PK.balloon]: { k: 'balloon', label: '热气球：出门探险', cur: 'trip' }, [PK.fish]: { k: 'fish', label: '林间泉 · 岸边垂钓，浅滩入水', cur: 'fish' }, [PK.shrine]: { k: 'shrine', label: '林间小龛：祈愿', cur: 'use' }, [PK.gate]: { k: 'gate', label: '门', cur: 'use' }, [PK.globe]: { k: 'globe', label: '地球转盘', cur: 'use' }, [PK.lever]: { k: 'lever', label: '红柄拉杆：随机选一站', cur: 'use' }, [PK.workshop]: { k: 'workshop', label: '加工工坊：做鱼饵、熬果酱、留种、晾干花', cur: 'use' }, [PK.lift + 1]: { k: 'lift', lv: 1, label: '吊篮：坐上去，到二层、三层', cur: 'use' }, [PK.lift + 2]: { k: 'lift', lv: 2, label: '吊篮站：去一层、三层', cur: 'use' }, [PK.lift + 3]: { k: 'lift', lv: 3, label: '吊篮站：去一层、二层', cur: 'use' } };
  function hot(x, y) {
    hover = null;
    if(fp){
      const cur=PP.WORLD_WINDOW?.hit(x,y);
      return cur?(hover={k:sphere()?'crystal':'fp',isle:true,cur}):null;
    }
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
      else { const pr = coatPart(id)||props().find((q) => q.id === id); if (pr && seenLv(pr.at[2]) && (cut != null || pr.room === 'garden' || F.MD?.[pr.room]?.kind === 'patio' || F.RM[pr.room]?.hut)) h = { k: 'prop', pr, label: propLabel(pr), cur: pr.cur }; }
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
    if (fp) { if(!sphere())fpDown(x, y); return; }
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
    if(h.k==='field')return fieldUse(h);
    if (h.k==='country')return countryUse(h,x,y);
    if(destId()&&!['dgate','lmk'].includes(h.k)){PP.JOURNEY.enter();return;}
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
    if(h.k==='prop'&&(h.pr.do==='chart'||h.pr.do==='helm'||h.pr.activity==='chart')){gatePop();return;}
    if(h.k==='prop'&&h.pr.do==='rummage'){
      switch(storageAction(h.pr)){
        case 'cloak':return raincoat(fp?.p||p,h.pr.gear);
        case 'parts':return workshopPop(x,y);
        case 'cook':return PP.econ.openPanel('cook');
        case 'bag':return PP.econ.openPanel('bag');
      }
    }
    if (h.k==='prop'&&h.pr.do==='voyage'){PP.SOUVENIR.use(h.pr.it);popCheck();return;}
    if(h.k==='prop'&&(h.pr.f==='desk'||h.pr.activity==='desk'||h.pr.activity==='paint')&&openDesk(h.pr))return;
    function openDesk(pr){
      const leaf=pr.activity==='paint'?PP.EASEL:PP.DESK_LEAF;
      if(!p||!leaf)return false;
      if(fp){
        if(fp.wood||fp.air||fp.glide||fp.swim||fp.cafeManual||fp.work&&performance.now()<fp.work.t0+fp.work.dur){
          PP.ui.toast('先站稳，腾出手再落笔',1.5);return true;
        }
        fpMenu=false;bigMap=null;fp.keys.clear();fp.auto=fp.mapGoal=null;fp.mx=fp.my=null;
        fpBar();
      }
      leaf.open(p,fp);if(fp)fpBar();popCheck();return true;
    }
    if(h.k==='prop'&&h.pr.do==='tend')return PP.econ.openPanel('gh');
    if (h.k==='prop'&&h.pr.f==='globe'&&FURN.flickGlobe(h.pr.it,1,!!S().reduceMotion))return;
    if (h.k==='prop' && h.pr.do==='coffee') return coffeeUse(h.pr);
    if (h.k === 'prop' && h.pr.do === 'pot' && PP.LIFE) { potCard(h.pr.i != null ? h.pr.i : h.pr.id - 160); return; } // 花盆：弹出这株植物自己的卡片
    if (h.k === 'prop') {
      const pk={cookp:'cook',dex:'plant',craft:'craft',store:'bag',pot:'gh',valve:'gh'}[h.pr.do];
      if(pk){
        PP.econ.openPanel(pk);
        // 玩家在工作台上亲自操作时，不能再让同一只伙伴在后台自动做一次。
        if(fp)return;
      }
      if(cut==null&&h.pr.at[2]!==1)setCut(h.pr.at[2],true);
      go('isleUse',A.isleUse,{...h.pr,user:true});return;
    }
    if (h.k === 'deco') { go('isleSit', A.isleSit, { id: h.id, i: h.i, u: SLOTS[h.i][0], v: SLOTS[h.i][1] }); return; }
    if (h.k === 'shrine') { shrinePop(x, y); return; }
    if (h.k === 'workshop') { workshopPop(x, y); return; }
    if (h.k === 'gate') { gateUse();return; } if (h.k === 'globe') { globeNext(); return; } if (h.k === 'lever') { leverPull(); return; } if (h.k === 'dgate') { doorPush(true); return; } if (h.k === 'lmk') { lmkUse(); return; }
    if (h.k === 'lift') { if (fp) liftPop(h.lv, x, y); else PP.ui.toast('吊篮：进第一人称（👁 → 第一人称）后点它，就能直接去别的楼层', 2.4); return; }
    if (h.k === 'mail') { if(!fp)go('isleMail', A.isleMail); PP.econ.openPanel('mail'); return; }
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
      <p>${e.metro?'优先用背包种子，缺种从维洛拉买。':(e.firstBox?.garden||0)<6?'首箱可混选 6 袋，先用自留种。':'先用自留种，缺种去维洛拉。'}<span class="seed-weather">天气和水分会改变成熟时间。</span>${seeds.some(s=>s.due)?'「缺」为清单差额。':''}</p>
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
  A.isleOut = function* () {
    const p=this;
    if(fp?.p===p)return;
    // 全员召唤会同帧进入这里。保留能站稳的旧位置，每只靠近家门时也避开同伴的终点。
    // 刚刚从房内出来的伙伴已经在 emerge 选好门旁的空地。
    p.iw=null;p.isleSpot=null;
    // 门内没有占地。旧草坪已被伙伴占用、家具已换位置，或从门内返回而恰好挡住通道时再找空地。
    const old=p.ip;
    if(old){
      const gap=companions.radius(p);
      const occupied=G.pets.some(o=>{
        if(o===p||o.held||o.inDoor||o.inDen||o.outing||o.d.trip)return false;
        const t=fp?.p===o&&!destId()?fp.q:companions.local(o);
        return t&&t.lv===old.lv&&Math.hypot(t.u-old.u,t.v-old.v)<gap+companions.radius(o)+.081;
      });
      if(occupied||!roomFree(old.u,old.v,old.lv)||nearPassage(old.u,old.v,old.lv)){
        const from=homeSlot(p,old,null,true);
        if(from){setIp(p,...from);p._3dPrev=null;p._3dYaw=null;}
      }
    }
    const src=ipOf(p);
    p.x=scrU(src.u,src.v);p.y=scrV(src.u,src.v,src.z);
    p.anim='idle';p.eyes='happy';p.jolt(0,-3);yield .4;
    const want={u:HALL_OUT.u+U.rand(-2,3),v:HALL_OUT.v+U.rand(1,4),lv:1};
    let target=homeSlot(p,want,null,true);
    // 不能只看终点。旅伴多时，门前相邻的两块空草地也可能被正中间的第三只隔开。
    // 繁忙时先选同层能迈出一两步的方向，离门本来就近的只挑可达的小空地。
    const local=(u,v,lv)=>{
      const x=u-src.u,y=v-src.v,L=x*x+y*y;
      if(lv!==src.lv||L<.284||L>36||!clearWalk(lv,[src.u,src.v],[u,v]))return false;
      const r=companions.radius(p);
      for(const o of G.pets){
        if(o===p||o.held||o.inDoor||o.inDen||o.outing||o.d.trip)continue;
        const b=fp?.p===o&&!destId()?fp.q:companions.local(o);
        if(!b||b.lv!==lv||Math.abs(src.z-b.z)>2.41)continue;
        const a=b.u-src.u,c=b.v-src.v,t=(a*x+c*y)/L;
        if(t<=.003||t>=1)continue;
        if((a-t*x)**2+(c-t*y)**2<(r+companions.radius(o)+.207)**2)return false;
      }
      return true;
    };
    if(!target||target[2]!==1||Math.hypot(target[0]-want.u,target[1]-want.v)>10||
       G.pets.length>3&&!local(...target)){
      const toward=Math.atan2(want.v-src.v,want.u-src.u);
      const nearby={u:src.u+Math.cos(toward)*1.92,v:src.v+Math.sin(toward)*1.92,lv:src.lv};
      const open=homeSlot(p,nearby,null,true,local);
      if(open)target=open;
      else if(target&&(target[2]!==src.lv||Math.hypot(target[0]-src.u,target[1]-src.v)>6))target=null;
    }
    if(target)yield* walkTo(p,target[0],target[1],false,target[2]);
    p.eyes='open';
  };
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
    // 第一人称交给 HEARTH；同伴和自主生活也从同一架柴取用。
    if (fp?.p===p||!wood||!boiler||freeWood()<.5||fort().fuel>=99.5) return false;
    if (!(yield* walkTo(p, wood.at[0], wood.at[1], null, 1))) { stuck(p); return false; }
    face(p, wood.at[0], wood.at[1]); p.anim = 'eat';
    for(let i=0;i<3;i++){p.jolt(i%2?1.5:-1.5,1);yield .3;}
    p.anim='idle';
    const amount=Math.min(freeWood(),35);
    if(amount<.5||fort().fuel>=99.5)return false;
    const bundle=p.tool={k:'wood',amount,t0:performance.now()};
    try{
      yield .4;
      if(!(yield* walkTo(p,boiler.at[0],boiler.at[1],null,boiler.at[2]))){stuck(p);return false;}
      face(p,boiler.at[0],boiler.at[1]);
      p.jolt(0,2);yield .35;
      if(p.tool!==bundle||!PP.CIV.feedFire(amount))return false;
      PP.save.soon();
    }finally{if(p.tool===bundle)p.tool=null;}
    for(let i=0;i<3;i++){
      p.jolt(0,i%2?-2:2);
      const [u,v,z]=boiler.target;
      fxAt(u+U.rand(-.25,.25),v,z+.6,{vy:-35,icon:'sparkle',life:.5});
      yield .25;
    }
    gain(p,'石炉 '+Math.round(fort().fuel)+'%');yield 1;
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
    const p = this, d = day(), S2 = () => G.S, k = ({parts:'craft',taste:'taste',cloak:'cloak'})[pr.activity]||pr.do;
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
    else if (k === 'dine'||k==='taste') {
      p.anim='sit';yield .5;
      const taste=k==='taste',left=!taste&&PP.econ.tableLeft(p);
      if(left&&PP.econ.tableBite(p,left,{finish:true})){p.anim='eat';yield 1.3;return;}
      if(pr.user){
        const id=taste?'pickle':Object.keys(E().bag).find(id=>PP.econ.ITEMS[id]?.kind==='dish'&&PP.econ.edible(id)&&E().bag[id]>0);
        if(taste&&!PP.econ.count('pickle')){
          const CR=PP.CRAFT,step=CR.jar();
          if(CR.tendJar(step)){
            p.anim='eat';yield .6;p.anim='idle';
            PP.ui.toast(step==='lift'?'开坛 · 收好三碟酸菜':'坛口已封 · 半小时后再来',2.25);
          }else PP.ui.toast(CR.jarHint(),2.2);
          return;
        }
        if(id&&PP.econ.feedItem(p,id))return;
        if(!taste)say(p,'我们去厨房做道菜吧');
      }
      p.think('bowl',1.6);yield 1.7;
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
    else if (k === 'pot' || k === 'valve') { p.tool = { k: 'can', t0: performance.now(), pour: true }; for (let i = 0; i < 6; i++) { PP.fx({ x: p.x + p.facing * 14 * S2(), y: p.y - 12 * S2(), vy: 30, icon: 'drop', life: 0.4, s: 1 }); yield 0.25; } p.tool = null; if (k === 'pot' && pr.i != null && PP.LIFE) { const f = PP.LIFE.potInfo(pr.i); if (f && !f.wet) { PP.LIFE.potWater(pr.i,{auto:!pr.user,pet:p}); dirty(); gain(p, '浇好水了'); } else if (f?.flowering && f.stage === 2 && !f.pol && PP.LIFE.potPollinate(pr.i)) { gain(p, '授粉了'); } } p.think('flower', 1.4); yield 0.8; }
    else if (k === 'sit') { p.anim = 'sit'; p.eyes = 'sleepy'; p.think(U.pick(['book', 'note', 'heart']), 2.5); yield U.rand(5, 9); p.n.energy = Math.min(100, p.n.energy + 15); gain(p, '+体力'); p.eyes = 'open'; }
    else if (k === 'piano') { p.anim = 'sit'; for (let i = 0; i < 10; i++) { PP.fx({ x: p.x + U.rand(-10, 10), y: p.y - 24 * S2(), vy: -24, icon: 'note', life: 1, s: 1 }); p.jolt(0, i % 2 ? -1 : 1); yield 0.4; } p.n.fun = Math.min(100, p.n.fun + 15); gain(p, '+心情'); }
    else if (k === 'lamp') { p.anim = 'jump'; p.jolt(0, -4); spark('sparkle', 3, 26); yield 0.5; p.anim = 'idle'; say(p, night() ? ['亮晶晶的', '有它就不怕黑'] : ['晚上它会亮哦']); yield 1.4; }
    else if (k === 'warm') { p.anim = 'sit'; p.eyes = 'happy'; spark('heart', 1); yield U.rand(5, 8); p.n.energy = Math.min(100, p.n.energy + 6); p.eyes = 'open'; }
    else if (k === 'write') { p.anim = 'sit'; p.think('book', 2.5); for (let i = 0; i < 6; i++) { p.jolt(i % 2 ? 0.8 : -0.8, 0); yield 0.4; } say(p, ['今天也是开心的一天', '写下：钓到一条鱼', '日记：主人今天摸了我']); yield 2; }
    else if (k === 'rummage'||k==='cloak') {
      p.look=[0,1];p.anim='sit';yield .8;p.look=[0,0];p.anim='idle';
    }
    else if (k === 'water' || k === 'tend') { p.tool = { k: 'can', t0: performance.now(), pour: true }; for (let i = 0; i < 8; i++) { PP.fx({ x: p.x + p.facing * 14 * S2(), y: p.y - 12 * S2(), vy: 30, icon: 'drop', life: 0.4, s: 1 }); yield 0.25; } p.tool = null; p.think('flower', 1.4); p.n.fun = Math.min(100, p.n.fun + 8); yield 1; }
    else if (k==='look'&&pr.f==='globe') {
      p.look=[0,-1];p.anim='sit';
      yield .35;
      if(!FURN.deskTurn(pr.it).moving)FURN.flickGlobe(pr.it,1,!!S().reduceMotion);
      yield 3.43;p.n.fun=Math.min(100,p.n.fun+8);
    }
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
  // 各栋屋子的门廊都通向家里。不把投影中看似重合的南码头、草坪或楼上的空处当作门。
  // 同伴也在回家时先试附近的空门口，正在操作的主角仍由玩家控制。
  A.enterDoor=function*(done){
    if(!G.isle){yield* baseEnter.call(this,done);return;}
    const p=this,q=ipOf(p);
    const doors=[];
    for(const d of F.PASS){
      if(d.walls||d.lv!==q.lv)continue;
      const [x,y,X,Y]=d.r,[u,v]=F.toW(d.F,(x+X)*.5,(y+Y)*.5);
      if(!roomFree(u,v,q.lv))continue;
      const len=Math.hypot(u-q.u,v-q.v);
      let score=len+(clearWalk(q.lv,[q.u,q.v],[u,v])?0:3.25);
      for(const o of G.pets){
        if(o===p||o.inDoor||o.held||o.inDen||o.outing||o.d.trip)continue;
        const b=fp?.p===o&&!destId()?fp.q:companions.local(o);
        if(!b||b.lv!==q.lv)continue;
        const target=o.iw?.pts.at(-1);
        if(target&&Math.hypot(target.u-u,target.v-v)<1.84)score+=3.45;
        if(Math.hypot(b.u-u,b.v-v)<companions.radius(p)+companions.radius(o)+.243)score+=6.23;
      }
      doors.push({u,v,d,score});
    }
    doors.sort((a,b)=>a.score-b.score);
    for(const {u,v,d} of doors.slice(0,4)){
      const arrived=yield* walkTo(p,u,v,false,d.lv);
      if(!G.isle||!p.ip||p.ip.lv!==d.lv)return;
      const [x,y]=F.toL(d.F,p.ip.u,p.ip.v),[x0,y0,x1,y1]=d.r;
      if(arrived&&x>=x0&&y>=y0&&x<=x1&&y<=y1){
        yield .2;
        p.inDoor=true;done?.();return;
      }
      yield .17;
    }
    // 真正被家具或人群堵住时不能在墙外当场消失。整批隐藏的显式命令另有超时收束。
    p.anim='idle';
  };
  A.emerge = function* () {
    if (!G.isle) { yield* baseEmerge.call(this); return; }
    const p=this;
    p.inDoor=false;p.ip=null;p.iw=null;p.isleSpot=null;p._3dPrev=null;p._3dYaw=null;
    const at=homeSlot(p,{u:HALL_OUT.u-1,v:HALL_OUT.v-1,lv:HALL_OUT.lv},null,true);
    if(at)setIp(p,...at);
    yield* A.isleOut.call(p);
  };
  // 自己决定做什么：整座浮岛就是家。下雨下雪往屋里躲；晚上、累了去卧室睡；锅炉没柴了去抱柴
  /* 挑一件家务：别的伙伴正在干的同一件不挑 */
  function chore(p, wet) {
    const e = E(), PR = props(), mine = (k) => G.pets.some((o) => o !== p && o._chore === k && o.action && o.action !== 'fp');
    const free = (k) => !mine(k), out = [];
    if (fort().fuel < 45 && freeWood()>=.5 && free('wood')) out.push([1.5, { key: 'wood', name: 'isleStoke', fn: A.isleStoke, args: [] }]);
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
    if(PP.fpOwns(this))return;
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
      if (fort().fuel < 15 && freeWood()>=.5 && Math.random() < 0.35) return R('isleStoke', A.isleStoke);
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
  function furnAdd(f) { const e = E(), L0 = FURN.layout(e); if (!FURN.D[f] || L0.some((q) => q.f === f)) return false; if (L0.length>=FURN.MAXN || !['living','bedroom'].some(room=>placeReach(e,{f,u:0,v:0,r:0,room}))) return false; fChanged(); return true; }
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
       Math.abs(fp.pitch-Math.atan2(z-q.z-eyeAbove(),Math.max(1,d*2.45)))>.145)return false;
    const V=voxels();
    for(let i=1;V&&i<14;i++){
      const f=i/14;
      if(vAny(V,q.u+du*f,q.v+dv*f,(q.z+eyeAbove())*(1-f)+z*f))return false;
    }
    return true;
  }
  // 初次散步的岔路共用森林的植物和落脚位置。拿了别的种子或中途回家后按真实状态续接。
  function forestBed(){
    const F=PP.FIELDWORK;
    if(!fp||destId()!=='forest'||!F||!PP.firstWalk?.read()?.event)return null;
    const s=F.state('forest'),site=F.sites('forest')[F.guide('forest',s)];
    if(!site)return null;
    const near=Math.hypot(fp.q.u-site.x,fp.q.v-site.y)<.96&&!fpRange(fieldHot(site.pk));
    return {site,near,action:F.action(site,s)};
  }
  const walkControl={
    forestBed,
    release(){if(fp){lookFree();fp.mx=fp.my=null;}},
    stop(){
      if(!fp)return;
      fp.through=null;
      const ours=g=>g?.address?.gate||g?.animal||g?.site?.id==='forest'&&PP.firstWalk?.read()?.nursery;
      if(ours(fp.auto))fp.auto=null;
      if(ours(fp.mapGoal))fp.mapGoal=null;
    },
    read(w){
      if(!fp||!L||!G.isle||!F.GATEI||fpMenu||bigMap||uiOpen()||fp.lift||fp.work&&performance.now()<fp.work.t0+fp.work.dur||fp.fish||fp.swim||fp.wood||fp.glide||fp.cafeManual||departure)return '';
      const id=destId();
      if(fp.through)return 'crossing';
      if(fp.auto||fp.mapGoal){
        const g=fp.auto||fp.mapGoal;
        if(g.animal)return 'watching';
        if(g.site?.id==='forest'&&w.nursery)return 'seeking';
        if(g.address?.gate)return id?'leaving':'approaching';
        return '';
      }
      if(!id&&w.event)return 'history';
      if(w.nursery&&w.event&&id==='forest'){
        const step=forestBed();
        if(step)return step.near?'plant':'seek';
      }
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
        case 'plant':case 'seek':{
          const step=forestBed();
          if(!step)return;
          if(k==='seek'||!step.near)return countryGo(step.site);
          fieldFace(step.site);
          const h=liftTarget(L.vw/2,L.vh/2,fpPick(L.vw/2,L.vh/2));
          if(h?.site!==step.site)return countryGo(step.site);
          fp.useT=performance.now();return fieldUse(h);
        }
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
  const fpDebug = { bankServices, homeSlot, petCell:roomFree, nearPassage, walkPlan, tackleUse,putLamp:placeVoyage,fitReason:()=>reachOK.why, walkAddress,faceAddress,harborUse, A: () => A, cpu: () => scene().cpu, tryLayout:clearRoute, moveRoom:relocate, fok: (it) => [fOK(it, -1), fOK.why],  reach: (rid,strict=false) => reachOK(rid,strict), rbox, placeWall: (it) => placeWall(E(), it), warmSt: () => ({ on: !!warm.on, vox: !!vox, voxT: voxB && voxB.t, nav: !!navC, navB: navB && navB.lv + ":" + navB.j }), tick: (dt) => fp && fpTick(dt), doorWalk, lightOpts, wfx, snowy, surf, blocked, cam: () => fp && fpCam(),
    slice: (u0, v0, u1, v1, z) => { const V = voxels(), o = []; for (let v = v0; v < v1; v += VX) { let r = ''; for (let u = u0; u < u1; u += VX) r += vAt(V, u + 0.01, v + 0.01, z) ? '#' : '.'; o.push(r); } return o; },
    why: (u, v, z) => { const V = voxels(), o = []; for (const [du, dv] of BODYC) for (let zz = z + STEP; zz <= z + BODYH; zz += VZ) if (vAt(V, u + du, v + dv, zz)) { o.push([+du.toFixed(2), +dv.toFixed(2), +zz.toFixed(2)]); break; } return o; },
    tris: (u, v, z, r = 0.3) => { const m = scene().cpu, P = m.p, out = {}; for (let t = 0; t < P.length; t += 9) { let hit = false; const cu = (P[t] + P[t + 3] + P[t + 6]) / 3, cv = (P[t + 1] + P[t + 4] + P[t + 7]) / 3, cz = (P[t + 2] + P[t + 5] + P[t + 8]) / 3; if (Math.abs(cu - u) < r + 1 && Math.abs(cv - v) < r + 1 && Math.abs(cz - z) < 1.5) hit = true; if (!hit) continue; const vi = t / 3, k = m.c.slice(vi * 3, vi * 3 + 3).map((x) => Math.round(x * 255).toString(16).padStart(2, '0')).join('') + ' 材质' + m.m[vi] + ' 摆' + (m.w ? m.w[vi] : 0); out[k] = (out[k] || 0) + 1; } return out; },
    who: (u0, v0, u1, v1, z0, z1) => { const cpu = scene().cpu, proto = Object.getPrototypeOf(cpu), orig = proto.tri, hits = new Map(); proto.tri = function (a, b, c, ...r) { for (let fa = 0; fa <= 1.001; fa += 0.1) for (let fb = 0; fb <= 1.001 - fa; fb += 0.1) { const x = a[0] + (b[0] - a[0]) * fa + (c[0] - a[0]) * fb + this.ox, y = a[1] + (b[1] - a[1]) * fa + (c[1] - a[1]) * fb + this.oy, z = a[2] + (b[2] - a[2]) * fa + (c[2] - a[2]) * fb + this.oz; if (x > u0 && x < u1 && y > v0 && y < v1 && z > z0 && z < z1) { const st = new Error().stack.split('\n').slice(2, 9).map((l) => l.trim().replace(/^at /, '').replace(/\(?file:.*\/js\//, '(').replace(/\)$/, '')).join(' < '); hits.set(st, (hits.get(st) || 0) + 1); fa = 9; break; } } return orig.call(this, a, b, c, ...r); }; try { F.build(castleShell()); } finally { proto.tri = orig; } return [...hits.entries()].map(([k, n]) => n + '× ' + k); },
    triIn: (u0, v0, u1, v1, z0, z1) => { const m = scene().cpu, P = m.p, out = {}; for (let t = 0; t < P.length; t += 9) { let hit = false; for (let fa = 0; fa <= 1.001 && !hit; fa += 0.1) for (let fb = 0; fb <= 1.001 - fa; fb += 0.1) { const x = P[t] + (P[t + 3] - P[t]) * fa + (P[t + 6] - P[t]) * fb, y = P[t + 1] + (P[t + 4] - P[t + 1]) * fa + (P[t + 7] - P[t + 1]) * fb, z = P[t + 2] + (P[t + 5] - P[t + 2]) * fa + (P[t + 8] - P[t + 2]) * fb; if (x > u0 && x < u1 && y > v0 && y < v1 && z > z0 && z < z1) { hit = true; break; } } if (!hit) continue; const vi = t / 3, k = m.c.slice(vi * 3, vi * 3 + 3).map((x) => Math.round(x * 255).toString(16).padStart(2, '0')).join('') + ' 材质' + (m.m[vi] % 32) + ' 点选' + Math.floor(m.m[vi] / 32) + ' 摆' + m.w[vi] + ' 三角[' + [0, 1, 2].map((q) => P.slice(t + q * 3, t + q * 3 + 3).map((x) => x.toFixed(1)).join(',')).join(' ') + ']'; out[k] = (out[k] || 0) + 1; } return out; },
    eyeInWater,
    rebuild: () => { vox = null; voxB = null; navC = null; navB = null; const t0 = performance.now(); voxels(); const t1 = performance.now(); return [Math.round(t1 - t0)]; },
    col: (u, v, z0, z1) => { const V = voxels(), o = []; for (let z = z0; z <= z1; z += VZ) if (vAt(V, u, v, z + 0.01)) o.push(+z.toFixed(2)); return o; },
    // 画一帧，数一数“什么都没画到”（透出去）的像素占多少
    holes: () => { if (!fp) return -1; fp._cam = null; fp.last = performance.now(); const s0 = scene(); lastScenes = castleScenes(s0.gpu, dynMesh); lastLO = lightOpts(); const cv = g3.draw(lastScenes, fpOpts({horizon:null})); if (!cv) return -1; const c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height; const x = c.getContext('2d'); x.drawImage(cv, 0, 0); const d = x.getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 16) if (d[i] < 10) n++; return n / (d.length / 16); },
    nav: () => nav(), navFree, homeWalkPoint, go: (u, v, lv) => { if (!fp) return false; const pts = fpPlan(fp.q, u, v, lv); if (!pts || !pts.length) return false; fp.auto = { pts, i: 0 }; return true; } };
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
    if(id&&!PP.DEST.B[id]||goal?.depth&&(!vale?.destination(goal.depth)||id))return false;
    if(fp?.work?.cafeJob){PP.ui.toast('手里的咖啡做好后再出发吧',2);return false;}
    if(typeof goal==='number'){
      if(id==='metro'||id==='brook'||PP.TOWNLIFE?.find(goal,id)?.regional)goal={address:goal};
      else {const site=PP.FIELDWORK?.byPk(id,goal)||PP.COUNTRY.byPk(id,goal);if(!site)return false;goal={site};}
    }
    PP.ui.closePanel?.();PP.hud?.close();journalPose(false);
    return depart(id,goal)!==false;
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
        if(fp)findPot(pot.i);
        else click({k:'prop',pr:pot});
        return;
      }
      if (k === 'fish') return click({ k: 'fish' });
      if(k==='cook'&&pr('cookp')){
        if(!fp)fpStart();
        if(!fp||fp.swim)return PP.ui.toast('先回到岸上，再去厨房。');
        const [u,v,lv]=pr('cookp').at;
        walkAddress({u,v,lv,kitchen:true,name:'灶台',hint:'按 E 选菜谱'});
      }
    };
    if(!G.isle){PP.setView('isle');sync();}
    run();
  }
  Object.assign(fpDebug, { houseUse,dewStep,dewMotion,castAt, clearCast, openWater, fishBite, bobNow, fpRange, hotFromId, portalFrame, portalLocal, doorWalk, portalStatus: () => ({id:portalOther&&portalOther.id, ready:!!(portalOther&&portalOther.ready), error:portalOther?.error,background:portalOther?.background,fallback:portalOther?.fallback,cached:(meshes.main?1:0)+(portalOther?1:0)}), waterAt, bodyHits, shoreAt, dive: () => pondDive(), out: () => pondOut(), shrine: () => shrinePop(300, 200), liftGo: (lv) => liftGo(lv), glide: () => fpGlideKey(), hot: () => (fp ? liftTarget(L.vw/2,L.vh/2,fpPick(L.vw / 2, L.vh / 2)) : null), use: () => fpUse(null), props: () => props(), fish: () => fpFish(), doorPush: (h) => doorPush(h), globeNext: () => globeNext(), lever: () => leverPull(), workshop: () => workshopPop(300, 200), fishState: () => fp && fp.fish, fishTick: (t) => fishTick(t) }); // 试玩脚本用
  Object.assign(fpDebug,{vale,tideTrip,sailChart:()=>flightDeck?.chart(),walkField:countryGo,camera:fpCam,guideSpring,seaRoute,hotFromId,mapState:()=>bigMap,mapToggle:toggleMap,mapClick,mapRender:(ctx,w,h)=>bigMap?drawMapPanel(ctx,0,0,w,h):drawMap(ctx,16,16,184,184,chartLevel(),false)});
  function dismissRoamPanel(){
    if(!fp)return false;
    if(fp.rail?.selecting){tideTrip.act('map');return true;}
    if(flightDeck?.chart()){flightDeck.press('Escape',false);return true;}
    if(fp.cookApproach){fp.cookApproach=null;return true;}
    if(fp.wheel){PP.THERMOSCOPE.cancel(fp);return true;}
    if(fp.auto?.rest||fp.auto?.flower){fp.auto=null;fp.p.anim='idle';return true;}
    if(fp.dewApproach){fp.dewApproach=null;return true;}
    if(fp.pierApproach){fp.pierApproach=null;return true;}
    if(fp.work?.k==='flower'&&!fpMenu&&!bigMap&&!uiOpen()){fp.work=null;return true;}
    if(fp.work?.verb==='grind'&&!fpMenu&&!bigMap){pauseMill();return true;}
    if((fp.auto?.fieldAct?.opening||fp.mapGoal?.fieldAct?.opening)&&!fpMenu&&!bigMap){
      fp.auto=fp.mapGoal=null;return true;
    }
    if(fp.work?.canPutBack&&!fpMenu&&!bigMap){putBackHarvest();return true;}
    if(fp.wood&&!fpMenu&&!bigMap){stowWood(true);return true;}
    if(fp.hearth){PP.HEARTH.stop(fp,true);return true;}
    if(fpMenu){fpAct(fp.roamTab>=0?'index':'closeMenu');return true;}
    if(bigMap){
      if(fp.depth&&vale.mapKey('Escape'))return true;
      toggleMap();return true;
    }
    return false;
  }
  PP.isle = {
    // 手册只对眼前的本岛预约。关闭面板或改建后，旧地坪不再消耗下一次闲时。
    welcomeCompanion(box){
      const m=meshes.main?.cpu;
      if(!G.isle||!m||destId()||S().pet3d===false||companions.hasCompanion?.())return;
      companions.prepareFeet?.(m,()=>fp?.q||mainP()?.ip,
        ()=>box.isConnected&&!!G.isle&&meshes.main?.cpu===m&&!destId()&&S().pet3d!==false);
    },
    viewMove,arrivalPrep,
    resumeLand:()=>!destId()&&!fp&&!G.isle&&glOK?vale?.resumeLand?.():null,
    skyChart:key=>flightDeck?.chartOpen(key),
    windowLights:()=>performance.now()-lightT<25&&lightK.length?lightK:lightState(),
    deviceLost,holdLastFrame,cookAtRange,frameChange,crystalView,orbit,walkControl,checkpoint:()=>fpRemember(false),reading:()=>!!(fpMenu||bigMap||fp?.work||fp?.hearth||fedit),
    primeView(){if(G.isle&&!fp&&glOK&&g3.ok())scene();}, localLesson, dismissRoamPanel, aquaCollision, gatePop, travel, dest: () => destId(), questGo, journalGo, journalPose, voyageChange, fpDebug, fpStart, fpStop, fpRetarget, fpCanEat:()=>!!fp && !fp.hearth&&!fp.deskPage&&!fp.swim&&!fp.air&&!fp.cup&&!fp.fish&&!fp.wood&&!fp.glide&&!fp.cafeManual&&!(fp.work&&performance.now()<fp.work.t0+fp.work.dur)&&['fp','fed'].includes(fp.p.action), fpOn: () => !!fp, looking: lookOn, fpState: () => fp, camChanged, setFocus, focus: () => focus, neighbours, cookAnim, furnEdit, furnAdd, furnEditing: () => fedit, resetCam, props, doorX, floorY, sync, layout, groundY, zone, renderBack, renderFront, hot, click, down, cmd, dirty, inside: insideV, setInside, setCut, cut: () => cut, rect: () => L, scale: () => (L ? L.u : zoomOf()) * 0.34 * F.FS, zoom: () => (L ? L.u : zoomOf()), setSize, setZoom, resetPos, setMirror, mirror: mir, SIZES, Z0, safeB, SLOT_NAME, seedPicker, pressing: () => !!press, uvOf, walking: (p) => !!p.iw, step, gotoX, cells: cellList, areas: { fort: AREA }, free: (u, v, lv) => free(area(), u, v, lv), fort, power };
})();
