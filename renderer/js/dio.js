// 小场景（新）：每个地方是一块等距的 3D 微缩模型（像从地上切下来的一块），用小岛那套 WebGL 引擎渲染，
// 再做像素画处理：三档光照、物体之间描深色细边、顶边提亮、对齐调色板。接口和以前的 VSCENE 一样（build / anim / reset）。
// 世界坐标 (u, v, z)：u、v ∈ [0, D] 是地面格子，z 是高度（2.45 个 z ≈ 1 格那么高）。相机固定：屏幕 X = 2(u−v)，Y = u+v−z。
(function () {
  const PP = (window.PP = window.PP || {});
  const D = 48, CUBE = 2.45, SLAB = 15;
  const hexn = (h) => { const x = parseInt(h.slice(1), 16); return [(x >> 16) & 255, (x >> 8) & 255, x & 255]; };
  const mixh = (a, b, t) => { const A = hexn(a), B = hexn(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
  const shade = (c, k) => { const A = hexn(c); return '#' + A.map((v) => Math.max(0, Math.min(255, Math.round(k > 1 ? v + (255 - v) * (k - 1) : v * k))).toString(16).padStart(2, '0')).join(''); };
  function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
  const H2 = (x, y, s) => { let h = (x * 374761393 + y * 668265263 + s * 2147483647) >>> 0; h = ((h ^ (h >>> 13)) * 1274126177) >>> 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const NZ = (x, y, s) => { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, f = (t) => t * t * (3 - 2 * t), a = H2(xi, yi, s), b = H2(xi + 1, yi, s), c = H2(xi, yi + 1, s), d = H2(xi + 1, yi + 1, s); return a + (b - a) * f(xf) + (c - a) * f(yf) + (a - b - c + d) * f(xf) * f(yf); };

  // ---------- 一块地 ----------
  // 每格：h（地面高度 z）、top（顶面颜色）、tm（顶面材质）、cliff（侧面材质 / 颜色）、water（水面高度，null = 没水）、lock（宠物走的地方，不能长东西）
  class World {
    constructor(scene, env, meta) {
      this.scene = scene; this.env = env; this.meta = meta || {}; this.R = rng(scene.length * 977 + 13);
      const M = PP.g3.MAT; this.MAT = M;
      this.season = meta.noSeason ? 'summer' : env.season; this.snowy = !meta.noSnow && (this.season === 'winter' || meta.snowy);
      this.h = new Float32Array(D * D); this.top = new Array(D * D).fill(meta.ground || '#78b456'); this.tm = new Uint8Array(D * D).fill(meta.groundMat != null ? meta.groundMat : M.pgrass);
      this.side = new Array(D * D).fill(meta.cliff || '#8a7a6a'); this.sm = new Uint8Array(D * D).fill(meta.cliffMat != null ? meta.cliffMat : M.prock); this.lip = new Array(D * D).fill(null);
      this.water = new Float32Array(D * D).fill(NaN); this.wcol = meta.water || '#4aa7c4'; this.lock = new Uint8Array(D * D); this.busy = new Uint8Array(D * D);
      this.mesh = new PP.g3.Mesh(); this.dyn = []; this.homes = []; this.spotsW = {}; this.perches = []; this.lights = []; this.smokes = []; this.fires = []; this.fx = []; this.wspots = []; this.hots = []; this.glints = [];
      this.parts=[];
    }
    i(u, v) { return v * D + u; }
    ok(u, v) { return u >= 0 && v >= 0 && u < D && v < D; }
    H(u, v) { u = Math.max(0, Math.min(D - 1, Math.floor(u))); v = Math.max(0, Math.min(D - 1, Math.floor(v))); return this.h[this.i(u, v)]; }
    // 地形：对每一格调用 f(u, v, 格子) 改它
    each(f) { for (let v = 0; v < D; v++) for (let u = 0; u < D; u++) f(u, v, this.i(u, v)); }
    // 一块形状（'r' 矩形 / 'e' 椭圆 / 'p' 多边形 / 'l' 折线刷子 [pts, 宽]）里的格子
    shape(sh, f) {
      const [k] = sh;
      this.each((u, v, i) => {
        const x = u + 0.5, y = v + 0.5; let inn = false;
        if (k === 'r') inn = x >= sh[1] && x <= sh[3] && y >= sh[2] && y <= sh[4];
        else if (k === 'e') { const n = sh[5] ? (NZ(x / 3, y / 3, 7) - 0.5) * sh[5] : 0; inn = ((x - sh[1]) / sh[3]) ** 2 + ((y - sh[2]) / sh[4]) ** 2 <= 1 + n; }
        else if (k === 'p') { const P = sh[1]; for (let a = 0, b = P.length - 1; a < P.length; b = a++) if ((P[a][1] > y) !== (P[b][1] > y) && x < ((P[b][0] - P[a][0]) * (y - P[a][1])) / (P[b][1] - P[a][1]) + P[a][0]) inn = !inn; }
        else if (k === 'l') { const P = sh[1], w = sh[2]; for (let j = 1; j < P.length; j++) { const [ax, ay] = P[j - 1], [bx, by] = P[j], dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1))), d = Math.hypot(x - ax - dx * t, y - ay - dy * t); if (d <= w / 2 + (NZ(x / 2, y / 2, 9) - 0.5) * (sh[3] || 0)) { inn = true; break; } } }
        if (inn) f(u, v, i);
      });
    }
    raise(sh, z, o = {}) { this.shape(sh, (u, v, i) => { if (this.lock[i] && !o.force) return; this.h[i] = o.add ? this.h[i] + z : z; if (o.top) this.top[i] = o.top; if (o.tm != null) this.tm[i] = o.tm; if (o.side) this.side[i] = o.side; if (o.sm != null) this.sm[i] = o.sm; if (o.lip !== undefined) this.lip[i] = o.lip; }); }
    paint(sh, top, tm) { this.shape(sh, (u, v, i) => { this.top[i] = typeof top === 'function' ? top(u, v) : top; if (tm != null) this.tm[i] = tm; }); }
    pool(sh, o = {}) { const wz = o.z != null ? o.z : -1; this.shape(sh, (u, v, i) => { if (this.lock[i]) return; this.water[i] = wz; this.h[i] = Math.min(this.h[i], wz - (o.deep || 3)); this.top[i] = o.bed || '#7a8a6a'; this.tm[i] = this.MAT.pdirt; this.side[i] = o.bank || '#6a5a48'; this.sm[i] = this.MAT.pdirt; }); }
    // 宠物走的地方：屏幕上一块长方形，压平、不长东西
    walkArea() {
      const { X0, X1, Y0, Y1 } = this.walk;
      this.each((u,v,i)=>{
        const x=2*(u-v),y=u+v;
        if(x<X0-4||x>X1+4||y+2<Y0-1||y>Y1+1)return;
        if(Number.isFinite(this.water[i])){
          this.top[i]=this.meta.ground || '#78b456';
          this.tm[i]=this.meta.groundMat ?? this.MAT.pgrass;
        }
        this.lock[i]=1;this.h[i]=0;this.water[i]=NaN;
      });
    }
    free(u, v, r = 1) { for (let y = Math.floor(v - r); y <= Math.ceil(v + r); y++) for (let x = Math.floor(u - r); x <= Math.ceil(u + r); x++) { if (!this.ok(x, y)) return false; const i = this.i(x, y); if (this.lock[i] || this.busy[i] || !isNaN(this.water[i])) return false; } return true; }
    claim(u, v, r = 1) { for (let y = Math.floor(v - r); y <= Math.ceil(v + r); y++) for (let x = Math.floor(u - r); x <= Math.ceil(u + r); x++) if (this.ok(x, y)) this.busy[this.i(x, y)] = 1; }
    flat(u, v, r = 1) { const z = this.H(u, v); for (let y = Math.floor(v - r); y <= Math.ceil(v + r); y++) for (let x = Math.floor(u - r); x <= Math.ceil(u + r); x++) if (!this.ok(x, y) || Math.abs(this.H(x, y) - z) > 0.01) return false; return true; }
    // 地面网格：每格一个顶面，比旁边高就补侧面（上面一小条是顶面的“唇”，下面是崖壁）；四周切开，露出一层层的土和石头
    // 两相邻面的矿脉共用端点，拐过角仍然连续。只给可见的前切面加风化细节。
    strata(a,b,z,nz,cut,tm,root,water) {
      const m=this.mesh,M=this.MAT,home=this.meta.inside,joinery=home&&!this.meta.cavity;
      const ice=this.meta.snowy||tm===M.pice||(home&&tm===M.psnow);
      const sea=this.meta.under,rock=this.scene==='cave'||this.scene==='undergrove';
      const near=a[0]===D&&b[0]===D||a[1]===D&&b[1]===D;
      const n=near&&!joinery?NZ(a[0]/6,a[1]/6,47):.52;
      const d=near&&!joinery?NZ(b[0]/6,b[1]/6,47):n;
      const soil=tm===M.psand,loop=joinery?M.pplank:ice?M.pice:soil?M.psand:M.pdirt;
      const vein=ice?'#c3efff':sea?'#d7bfa0':soil?'#dfb07a':rock?'#776f96':'#b8936b';
      let l=z,r=z;
      const band=(az,bz,color,mat)=>{
        const x=Math.max(nz,Math.min(l,az)),y=Math.max(nz,Math.min(r,bz));
        if(l-x>.001||r-y>.001)m.quad([a[0],a[1],x],[b[0],b[1],y],[b[0],b[1],r],[a[0],a[1],l],color,mat);
        l=x;r=y;
      };
      // 村屋底座保留木榫与踢脚线。自然地层从浅色淋溶层，过到零碎的岩脉。
      if(joinery){
        band(-1.25,-1.25,shade(cut[0],1.17),loop);
        band(-8,-8,cut[1],loop);
        band(-9,-9,cut[0],loop);
        band(nz,nz,cut[3],loop);
        return;
      }
      const hair=NZ((a[0]+a[1])/3,7,13);
      const v=near?shade(cut[0],.86+.25*hair):cut[0];
      band(-2.6-4*n,-2.6-4*d,v,loop);
      if(d<.38||n<.38||ice)band(-3.23-4*n,-3.23-4*d,vein,0);
      band(-11+3.6*n,-11+3.6*d,near?shade(cut[1],.79+.33*hair):cut[1],loop);
      band(-12.7+1.53*n,-12.7+1.53*d,cut[2],ice?M.pice:M.prock);
      band(nz,nz,cut[3],ice?M.pice:M.prock);
      if(!near)return;
      const id=a[0]*13+a[1]*23,seed=H2(...a,53),slope=(a[0]===b[0]);
      const at=(p,h,t=.05)=>[a[0]+(b[0]-a[0])*p+(slope?t:0),a[1]+(b[1]-a[1])*p+(slope?0:t),h];
      if(seed<.36&&!water){
        const lower=Math.min(z-2,-4.8-seed*17);
        if(lower>-13)m.quad(at(.08,lower),at(.64,lower-.54),at(.81,lower+.7),at(.44,lower+1.02),ice?'#dcfcfa':rock?'#aba0d6':vein,0);
      }
      if(ice&&seed>.71){
        const tip=z-2-6*H2(...a,12);
        m.tri(at(.41,tip,.18),at(.89,z),at(.03,z),'#e0ffff',M.pice);
      }else if(root&&!water&&!ice&&tm===M.pgrass&&seed>.71){
        const lush=seed>.83;
        const len=(lush?4.6:3.6)+H2(...a,41)*6;
        const green=rock?'#487777':this.season==='autumn'?'#9a6346':'#3c744c';
        for(let i=0;i<3;i++){
          const j=i/3,x=.42+.43*Math.sin(id+i*1.6),y=.42+.43*Math.sin(id+(i+1)*1.6);
          const h=z+.23-len*j,end=h-len/3-.06,w=.32-.08*i;
          m.quad(at(y-w*.42,end),at(y+w*.42,end),at(x+w,h),at(x-w,h),lush?green:'#533735',0);
          if(lush){
            const dx=i%2?.92:-.9;
            m.quad(at(y,end-.77,.22),at(y+dx,end+.62,.22),at(y+dx*.5,end+1.46,.22),at(y-.11*dx,end+.88,.23),shade(green,1.24-.09*i),M.pleaf);
          }
        }
      }
    }
    terrain() {
      const m = this.mesh, MT = this.MAT, sn = this.snowy;
      const cut = this.meta.slab || ['#6a4e3a', '#8a6a4a', '#5a5a66', '#4a4856'];
      for (let v = 0; v < D; v++) for (let u = 0; u < D; u++) {
        const i = this.i(u, v), z = this.h[i]; let top = this.top[i], tm = this.tm[i];
        if (sn && (tm === MT.pgrass || tm === MT.pdirt || tm === MT.psand || tm === MT.prock || tm === MT.pstone && this.meta.snowStone !== false)) { top = NZ(u/4,v/4,3)>.6?'#e1eaf6':'#f4f4f8'; tm = MT.psnow; }
        if(!sn&&tm===MT.pgrass&&!this.meta.noSeason){
          const cover=NZ(u/8,v/11,5);
          if(this.season==='autumn')top=mixh(top,'#b27a34',.31+.34*cover);
          else if(this.season==='spring')top=mixh(top,'#95cb81',.2+.26*cover);
        }
        m.quad([u, v, z], [u + 1, v, z], [u + 1, v + 1, z], [u, v + 1, z], top, tm);
        const lipc = this.lip[i] || (tm === MT.pgrass ? shade(top, 0.86) : tm === MT.psnow ? '#dfe6f0' : null);
        for (const [du, dv] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
          const nu = u + du, nv = v + dv, edge = !this.ok(nu, nv), nz = edge ? -SLAB : this.h[this.i(nu, nv)];
          // 水面之间有落差就补上水帘，不能只画河床的竖边。
          const high=this.water[i], low=edge?NaN:this.water[this.i(nu,nv)], fall=high>low+.05;
          if(nz>=z-.001&&!fall)continue;
          const a = du === 1 ? [u + 1, v] : du === -1 ? [u, v + 1] : dv === 1 ? [u + 1, v + 1] : [u, v], b = du === 1 ? [u + 1, v + 1] : du === -1 ? [u, v] : dv === 1 ? [u, v + 1] : [u + 1, v];
          const Q = (z1, z0, col, mt) => { if (z1 - z0 > 0.001) m.quad([a[0], a[1], z0], [b[0], b[1], z0], [b[0], b[1], z1], [a[0], a[1], z1], col, mt); };
          if(fall) {
            const c=H2(u,v,33)>.5?'#6ad7d3':'#90dbe0';
            Q(high,low,c,MT.pwater);
            Q(low+.65,low,'#dcfff7',0);
            if(nz>=z-.001)continue;
          }
          if (edge && this.meta.float) { const lp = lipc ? 0.9 : 0; if (lp) Q(z, z - lp, lipc, MT.pgrass); Q(z - lp, z - 3, '#886040', MT.pdirt); continue; }
          if (edge) { // 切面：表土、土层、石层
            let zz = z; const lp = lipc ? Math.min(0.9, z - nz) : 0; if (lp) { Q(zz, zz - lp, lipc, tm === MT.psnow ? MT.psnow : MT.pgrass); zz -= lp; }
            const w = this.water[i]; if (!isNaN(w) && w > z) Q(w, z, shade(this.wcol, 1.1), MT.pwater);
            this.strata(a,b,zz,nz,cut,tm,!!lipc,!isNaN(w));
          } else {
            const lp = lipc ? Math.min(0.9, z - nz) : 0; if (lp) Q(z, z - lp, lipc, tm === MT.psnow ? MT.psnow : MT.pgrass);
            const cliff=this.sm[i], stone=cliff===MT.prock || (cliff===MT.pstone && !this.scene.startsWith('home:'));
            const tint=sn&&cliff!==MT.pwater?mixh(this.side[i],'#c8d0dc',.25):this.side[i];
            // 天然断层按风化带和苔线分段，避免把山崖画成砌墙的砖。
            if(this.meta.cavity&&z-nz>7){
              const n=NZ(u/4,v/5,29),r=Math.min(z-lp,Math.max(nz,z-lp-2.3-n*2.6));
              const b=Math.max(nz,Math.min(r,nz+1.86+NZ(u/3,v/3,14)*3.6));
              Q(z-lp,r,shade(tint,.98+n*.13),cliff);
              Q(r,b,shade(tint,.82+n*.27),cliff);
              Q(b,nz,shade(tint,.69+n*.28),cliff);
            }else if(stone){
              const n=NZ(u/3,v/3,2), h=Math.max(nz,z-lp-1.8-1.9*n);
              Q(z-lp,h,shade(tint,.86+n*.22),0);
              Q(h,nz,shade(tint,.75+n*.24),0);
            }else Q(z-lp,nz,tint,cliff);
          }
        }
        const w = this.water[i];
        if (!isNaN(w)) {
          const winter=sn&&!this.meta.noIce, shallow=!(this.water[i+1]===w&&this.water[i-1]===w&&this.water[i+D]===w&&this.water[i-D]===w);
          const ice=this.meta.frozen || (winter&&shallow&&NZ(u/3,v/3,5)>.44);
          const water=shallow?mixh(this.wcol,'#6bdcc3',.38):this.wcol;
          const col=this.meta.frozen?
            mixh('#d8e9f0','#568da8',Math.min(1,Math.max(0,(w-this.h[i]-.24)*.209+.19*NZ(u/2,v/3,5)))):
            ice?mixh('#84bfde','#e1f6fa',NZ(u/4,v/4,2)):winter?mixh(water,'#264978',.27):water;
          m.quad([u,v,w],[u+1,v,w],[u+1,v+1,w],[u,v+1,w],col,ice?MT.pice:MT.pwater);
        }
      }
    }
    // 浮空岛的底：一圈圈往下收的岩石（带凹凸），挂着树根
    underside(depth = 44) {
      const m = this.mesh, MT = this.MAT, rings = 7, seg = 28, c = D / 2;
      const ring = (k) => { const t = k / rings, z = -3 - depth * t * (0.8 + 0.2 * t), out = []; for (let j = 0; j <= seg; j++) { const a = (j / seg) * 6.283, n = 0.82 + PP.DIO.NZ(j * 0.7, k * 1.3, 4) * 0.36; const r0 = (1 - t) ** 1.25; const sq = 1 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))); out.push([c + Math.cos(a) * c * Math.min(sq, k === 0 ? sq : 1.15) * r0 * n, c + Math.sin(a) * c * Math.min(sq, k === 0 ? sq : 1.15) * r0 * n, z]); } return out; };
      let prev = ring(0); for (let k = 1; k <= rings; k++) { const cur = ring(k); for (let j = 0; j < seg; j++) m.quad(prev[j], prev[j + 1], cur[j + 1], cur[j], k < 2 ? '#886040' : (j + k) % 3 ? '#74707e' : '#8a8076', k < 2 ? MT.pdirt : MT.prock); prev = cur; }
      for (let i = 0; i < 9; i++) { const a = i * 0.7 + 0.3, r = c * 0.75; this.mesh.vine([[c + Math.cos(a) * r, c + Math.sin(a) * r, -4], [c + Math.cos(a) * r * 0.9, c + Math.sin(a) * r * 0.9, -14 - (i % 3) * 5]], { seed: i, cols: ['#4c3024', '#5e3e2c', '#46803c'], ls: 0.5 }); }
    }
    // ---------- 家、设施点、灯 ----------
    touch(o,draw){
      const first=this.mesh.p.length;
      const result=draw();
      this.parts.push({...o,first,last:this.mesh.p.length});
      return result;
    }
    home(u, v, o = {}) { this.homes.push(Object.assign({ u, v }, o)); }
    light(u, v, z, o = {}) { this.lights.push(Object.assign({ u, v, z, r: 6 }, o)); }
  }

  // ---------- 渲染 + 像素化 ----------
  const PAL = ['#16141c', '#221e2a', '#2e2a38', '#3c3846', '#4c4858', '#5e5a6a', '#74707e', '#8c8896', '#a6a2ae', '#c2bec8', '#dcdae0', '#f2f0f2',
    // 绿（偏青的暗部 → 偏黄的亮部）
    '#14281f', '#1b3626', '#22452c', '#2c5632', '#386a37', '#46803c', '#579642', '#6aa848', '#80b84e', '#98c65a', '#b2d46a', '#cce082', '#e2ec9c',
    '#1e3a36', '#2a4e46', '#386456', '#4a7a66', '#5e8e74', '#76a284', // 灰青绿
    // 木 / 土
    '#2a1a16', '#3a241c', '#4c3024', '#5e3e2c', '#724e36', '#886040', '#9e744c', '#b4885a', '#c89e6c', '#dab682', '#e8cc9c', '#f4e2bc',
    // 石（暖灰、冷灰）
    '#4a4440', '#5e5650', '#746a62', '#8a8076', '#a0968a', '#b8ae9e', '#cec6b4',
    '#3e4652', '#525c68', '#68747e', '#808c94', '#9aa6aa', '#b6c0c0',
    // 水 / 天
    '#0e2234', '#143048', '#1a405c', '#215272', '#2a6688', '#367c9c', '#4892ae', '#5ea8bc', '#7cbec8', '#a0d4d6', '#c8e8e4', '#e8f6f2',
    // 屋顶红 / 粉 / 橙 / 黄
    '#3a1620', '#56202a', '#722a32', '#90363a', '#ac4a44', '#c66252', '#d87c64', '#e89a7e', '#f2b8a0', '#f8d4c4',
    '#6a2e1a', '#904222', '#b45a2a', '#d07a34', '#e49a42', '#f0bc56', '#f8d872', '#fcee9e',
    '#a83a5a', '#c8587a', '#e07a98', '#f0a2b8', '#f8c8d6',
    // 紫 / 蓝紫（魔法、夜、阴影）
    '#241a3a', '#342652', '#46346a', '#5a4484', '#70569c', '#8a6cb4', '#a688cc', '#c4a8e0', '#e0ccf2',
    '#2a3a6a', '#3a5090', '#4c68b0', '#6488cc', '#88aae0',
    // 青 / 发光
    '#1a5a56', '#22786e', '#2c9886', '#40b89c', '#64d4b4', '#9aeccc', '#d0fff0',
    // 雪 / 冰
    '#d8e2ee', '#e6eef6', '#f4f8fc', '#ffffff', '#b4cce0', '#94b4d0'];
  const PALRGB = PAL.map(hexn);
  // 近似调色仅用于地台。每通道 6 位的固定表占 256 KiB，避免地图来回切换时反复清空大 Map。
  // 角色的 qhex 仍取精确最近色，保留瞳孔、眼白和毛色原有分界。
  let qcache;
  function nearestIndex(r,g,b){
    let best=0,bd=1e12;
    for(let i=0;i<PALRGB.length;i++){
      const c=PALRGB[i],dr=r-c[0],dg=g-c[1],db=b-c[2],rm=(r+c[0])*.5;
      const d=(2+rm/256)*dr*dr+4*dg*dg+(2+(255-rm)/256)*db*db;
      if(d<bd){bd=d;best=i;}
    }
    return best;
  }
  function groundColor(r,g,b){
    const key=((r>>2)<<12)|((g>>2)<<6)|(b>>2);
    if(!qcache[key])qcache[key]=1+nearestIndex((r&252)+1.5,(g&252)+1.5,(b&252)+1.5);
    return PALRGB[qcache[key]-1];
  }

  // 与可点表面共用固定机位的像素中心、重心坐标和深度，避免无显卡时靠矩形猜测家具位置。
  function scanFaces(verts,first,last,cam,cw,ch,put,eps=1e-7){
    const {ox,oy,k}=cam;
    for(let i=first;i<last;i+=9){
      const a=verts[i],b=verts[i+1],z=verts[i+2],c=verts[i+3],d=verts[i+4],h=verts[i+5],e=verts[i+6],f=verts[i+7],g=verts[i+8];
      const ax=(2*(a-b)+ox)*k,ay=(a+b-z+oy)*k,az=a+b+z*2;
      const bx=(2*(c-d)+ox)*k,by=(c+d-h+oy)*k,bz=c+d+h*2;
      const cx=(2*(e-f)+ox)*k,cy=(e+f-g+oy)*k,cz=e+f+g*2;
      const x0=Math.max(0,Math.ceil(Math.min(ax,bx,cx)-.5)),x1=Math.min(cw-1,Math.floor(Math.max(ax,bx,cx)-.5));
      const y0=Math.max(0,Math.ceil(Math.min(ay,by,cy)-.5)),y1=Math.min(ch-1,Math.floor(Math.max(ay,by,cy)-.5));
      if(x1<x0||y1<y0)continue;
      const dx=bx-ax,dy=by-ay,ex=cx-ax,ey=cy-ay,area=dx*ey-dy*ex;
      if(Math.abs(area)<.001)continue;
      for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
        const xx=x+.5-ax,yy=y+.5-ay,t=(xx*ey-yy*ex)/area,s=(yy*dx-xx*dy)/area;
        if(s< -eps||t< -eps||s+t>1+eps)continue;
        put(y*cw+x,az+(bz-az)*t+(cz-az)*s,i,t,s);
      }
    }
  }
  // WebGL 不可用时，只在生成桌面小景时绘制一次。昼夜共用深度，无第二套模型、帧循环或阴影贴图。
  function paperRaster(mesh,cw,ch,cam,o){
    const day=new ImageData(cw,ch),night=new ImageData(cw,ch),d=day.data,b=night.data;
    const info=surface(cw*ch),{dep,mat,face,has}=info,{p,n,c,m}=mesh;
    const remap=[0,21,17,16,15,5,6,18,20,9,10,11,12,13,23],{sun,sunCol,sky,gnd}=o;
    scanFaces(p,0,p.length,cam,cw,ch,(ix,at,i,t,s)=>{
      const depth=Math.fround(.5-at/1400);
      if(has[ix]&&depth>dep[ix])return;
      const h=1-t-s,k=ix*4,tag=Math.round(m[i/3])&31,type=remap[tag]??tag;
      let nx=n[i]*h+n[i+3]*t+n[i+6]*s,ny=n[i+1]*h+n[i+4]*t+n[i+7]*s,nz=n[i+2]*h+n[i+5]*t+n[i+8]*s;
      const length=Math.sqrt(nx*nx+ny*ny+nz*nz)||1;
      const sign=(nx+ny+nz*.816<0?-1:1)/length;
      nx*=sign;ny*=sign;nz*=sign;
      dep[ix]=depth;has[ix]=1;mat[ix]=type;
      face[ix]=nz>.6?0:nz<-.6?3:Math.abs(nx)>Math.abs(ny)?1:2;
      const nl=sun[0]*nx+sun[1]*ny+sun[2]*nz,fill=nl>.5?1:nl>.18?.58:.22,top=.5+.5*nz;
      const glow=type===6?1.26:type===24?1.14:0;
      // 只给木板和瓦片一点压缝。草叶、灯影、岩层、水面倒影由 lightStudy 统一补画。
      let grain=1;
      if(type===17||type===21||type===16){
        const x=p[i]*h+p[i+3]*t+p[i+6]*s,y=p[i+1]*h+p[i+4]*t+p[i+7]*s,z=p[i+2]*h+p[i+5]*t+p[i+8]*s;
        const u=face[ix]===1?y:x,v=(face[ix]?z:y)/(type===17?1.35:1.9);
        const row=Math.floor(v),stripe=Math.floor(u/(type===17?7:2.5)+(row&1)*.5);
        grain=(.90+.15*H2(stripe,row,type))*(v-row<.14?.85:1);
      }
      const red=glow||(gnd[0]+(sky[0]-gnd[0])*top+sunCol[0]*fill)*(.93+.12*fill);
      const green=glow||(gnd[1]+(sky[1]-gnd[1])*top+sunCol[1]*fill)*(.95+.05*fill);
      const blue=glow||(gnd[2]+(sky[2]-gnd[2])*top+sunCol[2]*fill)*(1.08-.18*fill);
      let r=(c[i]*h+c[i+3]*t+c[i+6]*s)*grain*red;
      let g=(c[i+1]*h+c[i+4]*t+c[i+7]*s)*grain*green;
      let l=(c[i+2]*h+c[i+5]*t+c[i+8]*s)*grain*blue;
      if(type===5){r=r*.68+.17;g=g*.68+.28;l=l*.68+.32;}
      const peak=Math.max(r,g,l),f=peak>.72?(.72+.28*(1-Math.exp(-((peak-.72)/.28))))/peak:1;
      d[k]=r*245*f+5;d[k+1]=g*245*f+6;d[k+2]=l*245*f+7;d[k+3]=255;
      b[k]=type===5?255:d[k];b[k+1]=type===5?221:d[k+1];b[k+2]=type===5?146:d[k+2];b[k+3]=255;
    });
    return {day,night,info};
  }
  function render(W, cw, ch, cam, o) {
    const g3=PP.g3;
    if(!g3.ok())return null;
    const meshes=[];
    try{
      meshes.push(g3.upload(W.mesh));
      // 仅在 build 新造小景网格时检查一次。下方昼、夜、深度三张底图共用结果，
      // scene.ensure 在装饰、住宅或季节变化时重建。含贴片就照常读取完整图集。
      const solid=!W.mesh.w.some(w=>w>=524288);
      const base = { diorama: true, solid, w: cw, h: ch, ox: cam.ox, oy: cam.oy, k: cam.k, sun: o.sun, sunCol: o.sunCol, sky: o.sky, gnd: o.gnd, time: 0, center: [D / 2, D / 2, 4], radius: 120, yaw: 0, pitch: [1, 1], camC: [D / 2, D / 2], skyTop: o.skyTop, skyBot: o.skyBot, cel: true, vox: false, shadow: true };
      const cv=document.createElement('canvas');cv.width=cw;cv.height=ch;
      const x=cv.getContext('2d',{willReadFrequently:true});
      const grab=opt=>{
        const c=g3.draw(meshes,{...base,...opt});
        if(!c||g3.lost?.())return null;
        x.clearRect(0,0,cw,ch);x.drawImage(c,0,0);return x.getImageData(0,0,cw,ch);
      };
      const day=grab({lit:0}),night=day&&grab({lit:1}),raw=night&&grab({mode:2,shadow:false});
      if(!raw)return null;
      const info=buffers(raw,cw*ch);
      return info.has.includes(1)?{day,night,info}:null;
    }catch(err){
      if(g3.lost?.())return null;
      throw err;
    }finally{ meshes.forEach(m=>g3.release(m)); }
  }
  function surface(n){
    return {dep:new Float32Array(n),mat:new Uint8Array(n),face:new Uint8Array(n),has:new Uint8Array(n)};
  }
  // 像素后期：描边（前面的东西在后面的东西上压一条暗线）、顶边提亮、对齐调色板
  function buffers(info,N) {
    const f=info.data, {dep,mat,face,has}=surface(N);
    for(let i=0;i<N;i++) {
      if(f[i*4+3]<128)continue;
      has[i]=1;dep[i]=f[i*4]/255+f[i*4+1]/65025;
      const b=f[i*4+2];mat[i]=b&31;face[i]=b>>5;
    }
    return {dep,mat,face,has};
  }
  // 在同一个深度缓冲里描两版昼夜轮廓。暗线按材质保留色相，不给每片草叶加纯黑边。
  function post(img,info,cw,ch,o,cam) {
    const d=img.data, N=cw*ch, out=new Uint8ClampedArray(d),{dep,mat,face,has}=info;
    if(!qcache)qcache=new Uint8Array(64*64*64);
    const TH=o.th||.0029, OL=o.ol||[36,31,56], adj=[1,-1,cw,-cw];
    for(let y=0;y<ch;y++)for(let x=0;x<cw;x++) {
      const i=y*cw+x,p=i*4;
      let front=-1,best=TH;
      for(let j=0;j<4;j++){
        const n=i+adj[j];if(!has[n])continue;
        const diff=has[i]?dep[i]-dep[n]:1;
        if(diff>best){best=diff;front=n;}
      }
      if(front>=0){
        if(!has[i] && o.silhouette===false)continue;
        const k=front*4, amt=has[i]?.53:.38,soft=has[i]?.09:0;
        out[p]=d[k]*amt+OL[0]*.53+d[p]*soft;
        out[p+1]=d[k+1]*amt+OL[1]*.53+d[p+1]*soft;
        out[p+2]=d[k+2]*amt+OL[2]*.53+d[p+2]*soft;
        out[p+3]=255;
      }else if(!has[i])continue;
      else if(!face[i]&&has[i+cw]&&face[i+cw]&&Math.abs(dep[i+cw]-dep[i])<TH){
        out[p]=d[p]*1.09+8;out[p+1]=d[p+1]*1.09+7;out[p+2]=d[p+2]*1.07+5;
      }
      let r=out[p],g=out[p+1],b=out[p+2];
      if(o.tint){
        r=r*o.tint[0]+(o.tintAdd?.[0]||0);
        g=g*o.tint[1]+(o.tintAdd?.[1]||0);
        b=b*o.tint[2]+(o.tintAdd?.[2]||0);
      }
      if(o.palette!==false){
        const q=groundColor(Math.max(0,Math.min(255,r))|0,Math.max(0,Math.min(255,g))|0,Math.max(0,Math.min(255,b))|0);
        r=r*.45+q[0]*.55;g=g*.45+q[1]*.55;b=b*.45+q[2]*.55;
      }
      if(mat[i]===23){
        // 雪的背光面留出冰蓝色和足迹的明度空间，避免大片过曝。
        r=r*.89+6;g=g*.94+5;b=b*.94+13;
      }
      // 冻原塘的水平冰面有自己的深浅纹理。把冰屋和雪脊的冰块排除在水位之外。
      if(o.frozen&&!face[i]&&mat[i]===25&&Math.abs(1400*(.5-dep[i])-((y+.5)/cam.k-cam.oy)+.9)<.2){
        const k=NZ(x/15,y/7,6),l=x+Math.floor(y*2.3)+Math.floor(x/14)*2;
        const gleam=(l%29<3&&k>.32||l%29===5&&k>.58)?49:0;
        r=r*.22+22+29*k+gleam;g=g*.38+69+24*k+gleam;b=b*.35+123+12*k+gleam*.65;
      }
      const mist=o.dark?0:Math.max(0,.64-y/ch)*.21;
      out[p]=r*(1-mist)+mist*165;out[p+1]=g*(1-mist)+mist*207;out[p+2]=b*(1-mist)+mist*235;
    }
    img.data.set(out);
  }

  // 从已有的深度、材质还原物体高度。昼夜共享同一遍接触阴影、树影和岸线采样。
  // 不增加一次 WebGL 绘制，也不在桌宠每帧循环里做像素后处理。
  function lightStudy(W,info,day,night,cam){
    const {dep,mat,face,has}=info,a=day.data,b=night.data,w=day.width,h=day.height;
    const {inside,under,dark}=W.meta;
    const near=new Uint8Array(w*h),cool=new Uint8Array(w*h);
    const yBank=new Int16Array(w),zBank=new Float32Array(w);
    const emit=(u,v,z,r,col,amount=1)=>{
      const [x,y]=W.toPx(u,v,z),k=cam.k;
      const warm=!col||parseInt(col.slice(1,3),16)>parseInt(col.slice(5,7),16);
      const paint=warm?near:cool,area=Math.max(k*9,r*k*2.15);
      // 灯罩本身一圈亮，光锥落在脚下的石板和草上。
      for(let j=0;j<2;j++){
        const ry=area*(j?.64:1),rx=area*(j?1.3:1);
        const cy=j?y+Math.max(0,(z-W.H(u,v))*k):y;
        const x0=Math.max(0,Math.floor(x-rx)),x1=Math.min(w,Math.ceil(x+rx));
        const y0=Math.max(0,Math.floor(cy-ry)),y1=Math.min(h,Math.ceil(cy+ry));
        for(let yy=y0;yy<y1;yy++)for(let xx=x0;xx<x1;xx++){
          const i=yy*w+xx;if(!has[i]||j&&face[i])continue;
          const falloff=1-((xx-x)/rx)**2-((yy-cy)/ry)**2;
          if(falloff<=0)continue;
          const height=(1400*(.5-dep[i])-((yy+.5)/k-cam.oy))/3;
          if(height>z+5||height< -2.8)continue;
          const v0=Math.floor((j?139:206)*amount*falloff*falloff);
          if(v0>paint[i])paint[i]=v0;
        }
      }
    };
    for(const l of W.lights)emit(l.u,l.v,l.z,l.r||8,l.col);
    for(const q of W.homes)if(q.lamp)emit(...q.lamp,8);
    for(const [u,v,z] of W.fires)emit(u,v,z,9);
    const outside=!inside&&!under&&!dark;
    const sweep=new Float32Array(D*D);
    for(let v=0;v<D;v++)for(let u=0;u<D;u++){
      const stroke=NZ((u+v*.44)/7.2,v/3.6,12)*.64+NZ(u/3,v/2,13)*.36;
      // 草坡上有斜向云影，拐角处接回清凉的天光。
      sweep[v*D+u]=outside?1-Math.max(0,.48-stroke)*(W.snowy?.29:.64):1;
    }
    const pitch=Math.max(1,Math.round(cam.k*1.25));
    const sideN=inside?.62:dark?.94:under?.56:.38,sideB=inside?.74:dark?.94:under?.69:W.snowy?.53:.6;
    const dry=W.scene==='savanna'||W.scene==='desert';
    for(let y=0;y<h;y++){
      const sy=(y+.5)/cam.k-cam.oy;
      for(let x=0;x<w;x++){
        const i=y*w+x,p=i*4;
        if(!a[p+3])continue;
        const m=mat[i];
        const z=(1400*(.5-dep[i])-sy)/3,dx=((x+.5)/cam.k-cam.ox)*.5;
        const fu=(sy+z+dx)*.5,fv=(sy+z-dx)*.5,u=fu|0,v=fv|0;
        const onTop=has[i]&&!face[i],floor=onTop&&z>=-1.5&&z<2.25;
        let r=a[p],g=a[p+1],l=a[p+2];
        const light=(r*.29+g*.57+l*.14)/255;
        let warm=near[i]/255,frost=cool[i]/255;
        if(m===22&&onTop){
          // 水位改变或遮挡中断时重取岸线。纵向镜像在同一水面上随细浪错位。
          if(mat[i-w]!==22||face[i-w]||Math.abs(zBank[x]-z)>.4){
            yBank[x]=y;zBank[x]=z;
          }
          const d=y-yBank[x],mirror=(yBank[x]-1-d)*w+x+Math.round(Math.sin(y)*1.3);
          if(has[mirror]&&mat[mirror]!==22&&d<cam.k*11){
            const src=mirror*4,k=(1-d/(cam.k*11))*(.19+.29*H2(x>>2,y,51));
            r+=(a[src]-r)*k;g+=(a[src+1]-g)*k;l+=(a[src+2]-l)*k;
            if(mat[mirror]===5||mat[mirror]===6)warm=Math.max(warm,k*1.65);
          }else{
            const k=(H2(x>>3,y,2)>.93?.34:.062);
            r+=(150-r)*k;g+=(229-g)*k;l+=(229-l)*k;
          }
        }else if(m===20||m===15){
          // 让茂密的树冠分出小叶簇，草坪有冷色背光和稀疏的受光细叶。
          const n=H2((x+(y%3===1?1:0))>>1,y>>1,25);
          const h0=m===20?(n>.9?1.17:n<.16?.83:1):(n>.978?1.16:n<.052?.85:1);
          const deep=1-light;
          r=r*h0*(1-.21*deep)+(h0>1?5:0);g=g*h0*.97;l=l*h0+deep*19;
        }
        if((floor||m===20)&&outside){
          // 云影用连续的世界坐标插值，避免整格阶梯横穿沙滩、田埂和积雪。
          const id=v*D+u,du=fu-u,dv=fv-v;
          const scale=u>=0&&u<D-1&&v>=0&&v<D-1?
            (sweep[id]*(1-du)+sweep[id+1]*du)*(1-dv)+(sweep[id+D]*(1-du)+sweep[id+D+1]*du)*dv:1;
          r*=scale;g*=.20+.80*scale;l*=.57+.43*scale;
          if(floor&&m===19){
            // 风沙沿等高线留下浅弧与云母，不按地形单元重复铺贴。
            const across=fu*.47-fv*.3,along=fu*.27+fv*.62;
            const bend=NZ(across*.48,along*.28,7);
            const sand=Math.sin(along*3.43+Math.sin(across*.87)*2.42+4.34*bend);
            const mica=H2(x,y,7),line=sand>.83||sand<-.9;
            const lift=(mica>.992?27:mica<.012?-23:0)+(line?sand*9:0)*bend+(bend-.43)*16;
            const w=light>.62?.21:.04;
            r+=(213-r)*w+lift;g+=(180-g)*w+lift;l+=(146-l)*w+lift*.89;
          }
        }
        if(onTop&&m!==5&&m!==6&&m!==24){
          // 遮蔽只算身边几个像素，排除相距很远的下一层和悬在空中的屋檐。
          const d0=dep[i];
          let shadow=0;
          for(let j=0;j<4;j++){
            const t=i+(j===0?-1:j===1?1:j===2?-w:w)*pitch;
            const d=d0-dep[t];if(d>.0028&&d<.039)shadow++;
          }
          if(shadow){r*=1-shadow*.082;g*=1-shadow*.06;l*=1-shadow*.032;}
        }
        if(z< -2.2&&face[i]&&m!==22){
          // 岩土断面往下压暗，冰层让出蓝色的边光。
          const q=Math.min(.41,Math.max(0,-z-2)*.031);
          r*=1-q;g*=1-q*.9;l=l*(1-q*.79)+q*18;
        }
        if(outside){
          const sun=Math.max(0,light-.46);
          r+=sun*17-(1-light)*3;g+=sun*6;l+=(1-light)*10;
        }
        if(inside&&!dark&&!under){
          // 透过窗框和树冠的斜光，在屋内铺出一条暖色的通道。
          const x0=u-v*.51,clamp=Math.max(0,1-Math.abs(x0-13)*.165);
          const band=floor?.22*clamp:0;
          const f=.83+band+.11*light;
          r*=f+.04;g*=f;l*=f+.025;
        }
        if(dark){
          r+=warm*77+frost*9;g+=warm*43+frost*48;l+=frost*65;
          if(m===24||m===6){r*=1.16;g*=1.2;l*=1.2;}
        }
        // 灰青与苔绿来自叶冠的反射，麦色留给干土，木纹偏陶红。只给窗光、花心与晶体留高彩。
        // 直接在材料构色时收住极亮的肩部。宠物、文字和用户放入的物件不经过这道场景调色。
        const glowing=m===5||m===6||m===24;
        const grass=m===15||m===20||m===4||m===8;
        if(!glowing){
          const mid=r*.23+g*.68+l*.09;
          const t=Math.max(0,Math.min(1,(mid-60)/141));
          if(m===23||m===25){
            // 雪面保留冰蓝背光。雪顶从蓝灰转成象牙暖白，亮度随坡度和光照渐次展开。
            const f=1-.10*t*t;
            r=r*f+t*3;g=g*f;l=l*f+3*(1-t);
          }else if(dry&&r>g&&g>l&&(grass||m===19||m===28||m===18)){
            // 耐旱草和砂砾分别转向低彩的禾黄与赤陶，保持方山本身的红色剪影。
            const k=grass?.39:m===28?.26:.33;
            r+=(mid-r)*k-t*4;g+=(mid-g)*k;l+=(mid-l)*k+6*t;
          }else if(grass&&g>r&&g>l){
            const leafy=m===20||m===8;
            const fresh=W.season==='spring';
            const sun=leafy?.19:.28;
            r+=sun*(mid-r)+t*(fresh?8:3)-4*(1-t);
            g+=(mid-g)*(leafy?.38:.51)-t*(fresh?3:7);
            l+=(mid-l)*(leafy?.26:.38)+(1-t)*8;
          }else if(m===22||under){
            r+=(mid-r)*.19;g+=(mid-g)*.31;l+=(mid-l)*.25+(1-t)*5;
          }else{
            const k=m===17||m===21||m===19||m===27?.23:.14;
            r+=(mid-r)*k;g+=(mid-g)*k;l+=(mid-l)*k+4*(1-t);
          }
          // 阳光落在石材、布匹与木材上的反光缓和一些，仍保留原始刻纹。
          const edge=Math.max(0,Math.max(r,g,l)-216);
          const shade=1-edge*.00172;
          r*=shade;g*=shade;l*=shade;
        }
        a[p]=r;a[p+1]=g;a[p+2]=l;
        // 夜间从灯色和材质着手。留住火光、玻璃和夜明晶体，草地与积雪则吃蓝色天光。
        const moon=light*light;
        let nr=r*sideN+(dark?0:5),ng=g*(sideN*2+sideB)*.333+(dark?0:7),nb=l*sideB+(dark?0:18)+moon*13;
        if(m===5){
          nr=b[p]*1.05;ng=b[p+1]*.96;nb=b[p+2]*.72;
        }else if(m===6||m===24){
          nr=b[p]*1.03;ng=b[p+1]*1.04;nb=b[p+2]*1.07;
        }else if(!dark){
          nr+=warm*(96+.22*r)+frost*8;ng+=warm*(49+.12*g)+frost*59;nb+=warm*6+frost*84;
          if(outside&&onTop&&light>.59){ng+=moon*13;nb+=moon*16;}
        }
        b[p]=nr;b[p+1]=ng;b[p+2]=nb;
      }
    }
  }

  // 可互动表面与渲染共用同一投影、可见深度。只投影可点模型的三角面，不为每个入口单独建一张图。
  function visibleParts(W,V,info,cam,u,lay) {
    const {cw,ch,p}=V,verts=W.mesh.p;
    V.parts=W.parts.map(({first,last,...part})=>({...part,n:0,x0:Infinity,x1:-Infinity,y0:Infinity,y1:-Infinity}));
    if(!info||!V.parts.length)return;
    const hits=V.pick=new Uint8Array(cw*ch);
    for(let j=0;j<W.parts.length;j++){
      const {first,last}=W.parts[j];
      scanFaces(verts,first,last,cam,cw,ch,(ix,at)=>{
        if(info.has[ix]&&Math.abs(1400*(.5-info.dep[ix])-at)<.095)hits[ix]=j+1;
      },.001);
    }
    for(let i=0;i<hits.length;i++)if(hits[i]){
      const part=V.parts[hits[i]-1],x=V.ox+(i%cw)*p/u,y=((i/cw)|0)*p/u;
      part.x0=Math.min(x,part.x0);part.x1=Math.max(x+p/u,part.x1);
      part.y0=Math.min(y,part.y0);part.y1=Math.max(y+p/u,part.y1);part.n++;
    }
    for(const part of V.parts){
      if(!part.n)continue;
      if(part.home){
        const home=lay.homes.find(h=>h.species===part.home);
        if(!home)continue;
        Object.assign(home,{x0:part.x0,x1:part.x1,y0:part.y0,y1:part.y1,top:part.y0});
        // 在可见的屋檐上打钉，不用包围盒的虚空上沿。树屋被枝条遮住时也只能钉到实物像素。
        const tag=V.parts.indexOf(part)+1;
        const x0=Math.max(0,Math.floor((part.x0-V.ox)*u/p)),x1=Math.min(cw,Math.ceil((part.x1-V.ox)*u/p));
        const y0=Math.max(0,Math.floor(part.y0*u/p)),y1=Math.min(ch,Math.ceil(part.y1*u/p));
        const tx=x0+(x1-x0)*.78,ty=y0+(y1-y0)*.25;
        let best=Infinity;
        for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
          if(hits[y*cw+x]!==tag)continue;
          const d=(x-tx)**2+(y-ty)**2;
          if(d<best){best=d;home.peg=[V.cx0+x*p,y*p];}
        }
      }
    }
  }

  // mode=2 保存的是当前可见的最前面一个面。解投影还原世界格，核验水位。
  // 同一张景深图同时供散步、观察物件和垂钓寻找落脚处。
  // 在人物活动带内稀疏取样，脚部三列均须落地，身体不能穿过可互动的物件。
  function walkSites(W,V,info,cam,u){
    const sites=V.banks=[];
    if(!info)return;
    const {cw,p,pick}=V,{k,oy}=cam,walk=W.walk,mt=W.MAT;
    const step=Math.max(3,Math.ceil(cw/84)),foot=Math.max(3,Math.ceil(Math.min(7*u/p,cw*.032)));
    const x0=Math.ceil((V.walk[0]-V.ox)*u/p),x1=(V.walk[1]-V.ox)*u/p;
    const y0=Math.ceil((walk.Y0+oy+1)*k),y1=(walk.Y1+oy-1)*k;
    for(let y=y0;y<=y1;y+=step)for(let x=x0;x<=x1;x+=step){
      let free=true,shade=0;
      for(const dx of [-foot,0,foot]){
        for(const dy of [-2,0,2]){
          const i=(y+dy)*cw+x+dx;
          const h=(1400*(.5-info.dep[i])-((y+dy+.5)/k-oy))/3;
          if(!info.has[i]||info.face[i]||Math.abs(h)>(W.meta.inside?.61:.23)||info.mat[i]===mt.pwater||W.meta.frozen&&info.mat[i]===mt.pice)free=false;
        }
        if(!free)break;
        // 着地位置虽空，角色上半身仍可能挡住雪人、花架或家门。
        if(pick)for(let j=1;j<=3;j++)if(pick[(y-Math.round(j*7*u/p))*cw+x+dx])shade++;
      }
      if(free)sites.push([x,y,shade]);
    }
  }

  // 只有池、河、湖和海的水平面能钓。冰洞入口、槽、垂直断面及水上物件都没有水位。
  function waterMap(W,V,info,cam,u) {
    const {cw,ch,p}=V, n=cw*ch, mt=W.MAT, kind=PP.ANGLING?.kindOf(W.scene);
    V.fishPixels=[]; V.wpx=[]; V.glass=[]; V.wfall=[]; V.shore=[];
    if(!info)return;
    const water=!!kind || W.water.some(Number.isFinite), surf=kind&&W.scene==='sea', levels=water?new Float32Array(n).fill(NaN):null;
    const {k,ox,oy}=cam;
    for(let i=0;i<n;i++) {
      const m=info.mat[i], face=info.face[i];
      if(m===mt.pcrys && H2(i,5,1)<.05)V.glass.push(i);
      if(!water)continue;
      const x=i%cw, y=(i/cw)|0;
      if(surf) {
        if(!info.has[i]&&PP.DIORAMA_SKY.seaAt(V,x,y)) levels[i]=0;
        continue;
      }
      if(m!==mt.pwater && !(W.meta.frozen&&m===mt.pice))continue;
      const s=(y+.5)/k-oy, z=(1400*(.5-info.dep[i])-s)/3, d=((x+.5)/k-ox)/2;
      const a=(s+z+d)/2, b=(s+z-d)/2;
      if(face!==0){
        // 冰潭与冰崖共享 pice。只有液态水的立面产生瀑布飞沫。
        if(m===mt.pwater&&a<D-.02&&b<D-.02&&a>.02&&b>.02)V.wfall.push(i);
        continue;
      }
      if(!W.ok(a,b))continue;
      const h=W.water[W.i(a|0,b|0)];
      if(Math.abs(h-z)<.06)levels[i]=h;
    }
    if(!water)return;
    for(let y=1;y<ch-1;y++)for(let x=1;x<cw-1;x++){
      const i=y*cw+x;
      if(!Number.isFinite(levels[i]))continue;
      if(!W.meta.frozen){
        if(!Number.isFinite(levels[i-1])||!Number.isFinite(levels[i+1])||!Number.isFinite(levels[i-cw])||!Number.isFinite(levels[i+cw]))V.shore.push(i);
        else if(H2(i,7,3)<.05)V.wpx.push(i);
      }
      if(kind)V.fishPixels.push(i);
    }
    if(!kind)return;
    const scene=W.scene,ice=!!W.meta.frozen,walk=W.walk;
    const poolAt=PP.FISHERY?.surveyDesk(W);
    // 门牌随鼠标进入才显现。把它挂在最上方一排可钓水面之上，
    // 避免上一帧能下钩的位置下一帧成了房屋入口。这里只看已有的水面索引。
    V.dryTagY=(x0,x1,y0,y1)=>{
      const left=Math.max(0,Math.floor(x0)),right=Math.min(cw-1,Math.floor(x1));
      const top=Math.max(0,Math.floor(y0)),bottom=Math.min(ch-1,Math.floor(y1));
      for(let y=top;y<=bottom;y++)for(let i=y*cw+left,end=y*cw+right;i<=end;i++)
        if(Number.isFinite(levels[i]))return y;
      return null;
    };
    V.waterAt=(x,y,occupied)=>{
      const i=(y|0)*cw+(x|0),z=levels[i];
      if(!Number.isFinite(z))return null;
      let a,b,X,Y;
      if(surf){
        // 海面为剖视画的上唇。与远景共用 256 格的沙洲位置。
        a=(x+.5)*D/cw; b=(y+.5)*D/cw;
        X=cw*79/256;Y=cw*41/256;
      }else{
        const s=(y+.5)/k-oy+z, d=((x+.5)/k-ox)/2;
        a=(s+d)/2;b=(s-d)/2;
        // 落脚点只在角色实际可走的陆地内。给脚前留出鱼竿、浮漂和鼠标的空间。
        const margin=Math.max(9,Math.min(cw*.145,19*u/p)),away=x<cw/2?1:-1;
        X=Math.max((V.walk[0]-V.ox)*u/p,Math.min((V.walk[1]-V.ox)*u/p,x+away*margin));
        Y=Math.max((walk.Y0+oy+1)*k,Math.min((walk.Y1+oy-1)*k,y+4*k));
        let best=Infinity;
        const banks=V.banks;
        for(let j=0;j<banks.length;j++){
          const xx=banks[j][0],yy=banks[j][1];
          const score=(occupied?occupied(xx,yy):0)+9*banks[j][2]*margin+(x+away*margin-xx)**2+1.6*(y+4*k-yy)**2+8*Math.max(0,margin-Math.abs(xx-x))**2;
          if(score<best){best=score;X=xx;Y=yy;}
        }
      }
      return {scene,kind,u:a,v:b,z,ice,poolFloor:poolAt?.(a,b),shoreX:Math.round(V.cx0+X*p),shoreY:Math.round(Y*p)};
    };
  }

  // ---------- build：和以前 VSCENE.build 一样的输入输出 ----------
  // g: {u, H, ox, cols}；ext: {homes:[{species, s, door, light}], hots, spots, dims, decor}
  function build(scene, g, env, ext) {
    const u = g.u, p = Math.max(1, Math.floor(u / 2)), M = g.cols, Nn = Math.round(g.H / u);
    const cw = Math.round((M * u) / p), ch = Math.round((Nn * u) / p);
    const def = (PP.DMAPS && (PP.DMAPS[scene] || PP.DMAPS.forest)) || null;
    const meta = Object.assign({}, def.meta || {});
    const W = new World(scene, env, meta);
    // 相机：整块地的菱形正好占满宽度，切面底边贴着框的下沿
    let k=(cw-4)/(4*D);
    const cam = { k, ox: 2 * D + 2 / k, oy: (ch - 3) / k - 2 * D - SLAB };
    // 能走的地方（世界 X/Y）：中间偏前的一条
    W.walk = Object.assign({ X0: -0.92 * D, X1: 0.92 * D, Y0: 0.98 * D, Y1: 1.46 * D }, def.walk || {});
    W.toPx = (uu, vv, zz) => [(2 * (uu - vv) + cam.ox) * k, (uu + vv - zz + cam.oy) * k];
    def.build(W, ext);
    W.walkArea();
    placeHomes(W, ext, def);
    if (def.dress) def.dress(W, ext);
    W.terrain();
    if (def.after) def.after(W);
    // 最高的树也要留在边框里。调焦，而非拉伸地台，所有热点沿用同一组投影。
    let high=0,wide=0;
    for(let i=0;i<W.mesh.p.length;i+=3){
      const a=W.mesh.p[i],b=W.mesh.p[i+1];
      high=Math.max(high,W.mesh.p[i+2]-a-b);
      wide=Math.max(wide,Math.abs(a-b)*2);
    }
    cam.k=k=Math.min(k,(ch-7)/(2*D+SLAB+high),(cw-5)/(wide*2||1));
    cam.ox=cw/(cam.k*2);cam.oy=(ch-3)/cam.k-2*D-SLAB;
    // 用实景正午的日照、天光与地面返色分烘两张像素底图，临场由同一刻的天光混合。
    // 保留小画幅专用受光方向和有意指定的室内灯色。
    const sunClock=PP.HORIZON?.siteLight?.({season:env.realSeason||env.season,fix:true,
      time:{phase:'day',hour:12,rise:6,set:18},fx:{}},scene==='skyisle'?'home':scene);
    const tint=(src,base,r)=>src?src.map((v,i)=>v*base[i]*r):base;
    const o={sun:meta.sun||[-.25,.45,.86],
      sunCol:meta.sunCol||tint(sunClock?.sun,[.915,.914,.893],1),
      sky:meta.amb||tint(sunClock?.sky,[.778,.763,.814],1),
      gnd:meta.gnd||tint(sunClock?.gnd,[.685,.694,.739],1),
      skyTop:sunClock?.top||[.328,.573,.791],skyBot:sunClock?.bot||[.798,.884,.921],night:true};
    if(!sunClock)Object.assign(o,{sunCol:meta.sunCol||[.916,.899,.831],sky:meta.amb||[.441,.486,.61],gnd:meta.gnd||[.32,.318,.339]});
    const R=render(W,cw,ch,cam,o)||paperRaster(W.mesh,cw,ch,cam,o);
    const lay = { cols: Math.ceil(G().W / u), rows: Nn, hots: [], lights: [], lanterns: [], xmas: [], boxes: [], items: [], season: W.season, scene, full: false, water: null, spots: {}, homes: [] };
    const toG = (px, py) => [(g.ox * u + px * p) / u, (py * p) / u]; // 画布像素 → 场景格子（绝对列、行）
    const P = (uu, vv, zz) => { const [x, y] = W.toPx(uu, vv, zz); return toG(x, y); };
    const {day,night,info}=R;
    post(day,info,cw,ch,meta,cam);post(night,info,cw,ch,meta,cam);
    lightStudy(W,info,day,night,cam);
    const bake=frame=>{
      const cv=document.createElement('canvas');cv.width=cw;cv.height=ch;
      cv.getContext('2d').putImageData(frame,0,0);return cv;
    };
    const cv=bake(day),cvN=bake(night);
    cv.px = p; cv.ox = g.ox * u; if (cvN) { cvN.px = p; cvN.ox = g.ox * u; }
    // 宠物走的范围（格子）
    const [wx0] = toG((W.walk.X0 + cam.ox) * k, 0), [wx1] = toG((W.walk.X1 + cam.ox) * k, 0), wy0 = toG(0, (W.walk.Y0 + cam.oy) * k)[1], wy1 = toG(0, (W.walk.Y1 + cam.oy) * k)[1];
    lay.base = Math.round(wy0) - 1; lay.gy = lay.base - 2;
    const V = { walk: [Math.round(wx0), Math.round(wx1)], T3: Math.round(wy1) + 2, ox: g.ox, M, N: Nn, meta, season: W.season, snowy: W.snowy, perches: W.perches.map(([a, b, c]) => P(a, b, c).map(Math.round)), p, cw, ch, cx0: g.ox * u };
    lay.v = V; lay.cvN = cvN; lay.dark = !!meta.dark; lay.cave = scene === 'cave'; lay.under = !!meta.under;
    // 动画要用的像素：水面、瀑布
    V.cam=cam; V.opaque=info?.has;
    if(meta.inside&&V.opaque){
      let y=0;
      while(y<ch&&!V.opaque[y*cw+Math.floor(cw*.5)])y++;
      if(y<ch)V.gableY=y*p;
    }
    V.smokes = W.smokes.map((q) => W.toPx(...q)); V.fires = W.fires.map((q) => W.toPx(...q)); V.fx = W.fx.map((q) => { const o = Object.assign({}, q, { at: q.u != null ? W.toPx(q.u, q.v, q.z || 0) : null }); for (const [a, b, n] of [['fx', 'x', cw], ['fy', 'y', ch], ['fx0', 'x0', cw], ['fx1', 'x1', cw], ['fy0', 'y0', ch], ['fy1', 'y1', ch], ['fh', 'h', ch]]) if (q[a] != null) o[b] = q[a] * n; return o; });
    // 家
    for (const h of W.homes) {
      const [dx, dy] = P(h.du != null ? h.du : h.u, h.dv != null ? h.dv : h.v, h.dz || W.H(h.u, h.v));
      const pts = (h.box || [[h.u - 3, h.v - 3, 0], [h.u + 3, h.v + 3, 10]]); const cs = []; for (const a of [pts[0][0], pts[1][0]]) for (const b of [pts[0][1], pts[1][1]]) for (const c of [pts[0][2], pts[1][2]]) cs.push(P(a, b, c));
      const x0 = Math.min(...cs.map((c) => c[0])), x1 = Math.max(...cs.map((c) => c[0])), y0 = Math.min(...cs.map((c) => c[1])), y1 = Math.max(...cs.map((c) => c[1]));
      lay.homes.push({ species: h.species, c: Math.round(dx), r: Math.round(dy), x0, x1, y0, y1, top: y0 });
      lay.spots[h.species + '_home'] = { c: Math.round(Math.max(V.walk[0] + 2, Math.min(V.walk[1] - 2, dx))), r: Math.max(lay.base + 1, Math.min(V.T3 - 2, Math.round(dy))), home: h.species };
      if (h.lamp) { const [lx, ly] = P(...h.lamp); lay.lights.push({ x: lx - 1, y: ly - 1, w: 2, h: 2, r: 6, col: '#ffcc70' }); }
    }
    // 灯
    for (const l of W.lights) { const [lx, ly] = P(l.u, l.v, l.z); lay.lights.push({ x: lx - (l.w || 2) / 2, y: ly - (l.h || 2) / 2, w: l.w || 2, h: l.h || 2, r: l.r, col: l.col, always: l.always }); }
    visibleParts(W,V,info,cam,u,lay);
    walkSites(W,V,info,cam,u);
    waterMap(W,V,info,cam,u);
    // 设施点
    const sp0 = ext.spots || {}, d0 = ext.dims || { cols: 400, base: 58, rows: 85 }, depth = V.T3 - 2 - (lay.base + 1);
    let wi = 0, pi = 0;
    const wsp = W.wspots.map(([a, b, c]) => P(a, b, c));
    for (const [id, s] of Object.entries(sp0)) {
      if (s.home || /_home$/.test(id)) continue;
      const fx0 = (s.c || 0) / d0.cols, fr = Math.max(0, Math.min(1, ((s.r || d0.base) - d0.base) / Math.max(1, d0.rows - d0.base)));
      let c = Math.round(V.walk[0] + 4 + fx0 * (V.walk[1] - V.walk[0] - 8)), r = Math.round(lay.base + 2 + fr * Math.max(1, depth - 3)), extra = {};
      if (W.spotsW[id]) { const q = P(...W.spotsW[id]); c = Math.round(q[0]); r = Math.round(q[1]); }
      else if (s.water) { if (wsp.length) { const w = wsp[wi++ % wsp.length]; c = Math.round(w[0]); r = Math.round(w[1]); } else extra = { water: false }; }
      else if (s.perch || s.hang) { if (V.perches.length) { const pp = V.perches[pi++ % V.perches.length]; c = pp[0]; r = pp[1]; } else extra = { perch: false, hang: false }; }
      lay.spots[id] = Object.assign({}, s, { c, r }, extra);
    }
    // 去别的地方的入口（洞口、路牌）：位置由设计图给（caveAt / signAt）
    for (const ht of ext.hots || []) { const at = ht.door ? def.caveAt : def.signAt; if (at) W.hots.push({ u: at[0], v: at[1], z: at[2] || 0, r: at[3] || 3, hgt: at[4] || 10, tip: ht.tip, go: ht.go, door: ht.door, leave: ht.leave }); }
    for (const h of W.hots) { const a = P(h.u - h.r, h.v + h.r, h.z || 0), b = P(h.u + h.r, h.v - h.r, (h.z || 0) + (h.hgt || 8)); lay.hots.push({ x0: Math.min(a[0], b[0]), x1: Math.max(a[0], b[0]), y0: Math.min(a[1], b[1]), y1: Math.max(a[1], b[1]), tip: h.tip, go: h.go, door: h.door, leave: h.leave }); }
    // 你摆的装饰：贴在能走的那片地上
    const ctx = cv.getContext('2d'), ctxN = cvN && cvN.getContext('2d'); ctx.imageSmoothingEnabled = false; if (ctxN) ctxN.imageSmoothingEnabled = false;
    (ext.decor || []).slice().sort((a, b) => (a.fv || 0) - (b.fv || 0)).forEach((it) => {
      let c=V.walk[0]+(it.fx??.5)*(V.walk[1]-V.walk[0]),r=lay.base+3+(it.fv??.3)*Math.max(2,depth-4),s=it.s;
      if(s.h>40)s=s.scaled(40/s.h);
      if(it.pond){
        // 荷叶跟着水面，不能画在岸坡、树冠、切面上。中心和叶缘尽量同时落水。
        if(!V.fishPixels.length)return;
        const tx=it.fx*cw,ty=(it.fv??.5)*ch,rx=Math.ceil(s.w*.39*u/p),ry=Math.max(1,Math.round(1.5*u/p));
        let best=Infinity;
        for(const i of V.fishPixels){
          const a=i%cw,b=(i/cw)|0;
          let score=(a-tx)**2+(b-ty)**2;
          if(score>=best)continue;
          for(const j of [i+rx,i-rx,i+ry*cw,i-ry*cw])if(info.mat[j]!==W.MAT.pwater||info.face[j])score+=cw*cw;
          if(score<best){
            best=score;c=V.ox+(a+.5)*p/u;r=(b+.5)*p/u+s.h*.46;
          }
        }
      }
      const sc = u / p, x = (c * u - g.ox * u) / p - (s.w * sc) / 2, y = (r * u) / p - s.h * sc, img = s.canvas();
      ctx.drawImage(img, Math.round(x), Math.round(y), s.w * sc, s.h * sc); if (ctxN) ctxN.drawImage(img, Math.round(x), Math.round(y), s.w * sc, s.h * sc);
      lay.boxes.push({ i: it.di, x0: c - s.w / 2, x1: c + s.w / 2, y0: r - s.h, y1: r + 1 });
      if (it.light) lay.lights.push({ x: c - s.w / 2 + it.light[0], y: r - s.h + it.light[1], w: it.light[2], h: it.light[3], r: 7 });
    });
    // 玩家摆放的长椅、灯和树也是实物。岸边和伙伴参观共用更新后的空位。
    if(lay.boxes.length&&V.banks.length){
      const clear=V.banks.filter(([x,y])=>!lay.boxes.some(b=>{
        const c=V.ox+x*p/u,r=y*p/u;
        return c>=b.x0-5&&c<=b.x1+5&&r>=b.y0-1&&r<=b.y1+2;
      }));
      if(clear.length)V.banks=clear;
    }
    return { cv, lay };
  }
  const G = () => PP.G;

  // 把各家的家放到设计好的位置上（设计里没写到的，就沿着能走的那片地的后沿排开）
  function placeHomes(W, ext, def) {
    const list = (ext.homes || []).map((h) => h.species), slots = (def.homes || []).slice();
    list.forEach((sp, i) => {
      let sl = slots[i];
      if (!sl) { const n = list.length, t = (i + 0.5) / n; sl = { u: 8 + t * (D - 16), v: D - 8 - t * (D - 16) - 6, kind: 'burrow' }; }
      const kind = (def.homeKind && def.homeKind[sp]) || HOMEKIND[sp] || sl.kind || 'burrow';
      const fn = PP.DPROPS.HOME[kind] || PP.DPROPS.HOME.burrow;
      const r = W.touch({home:sp},()=>fn(W, sl.u, sl.v, Object.assign({ species: sp }, sl)));
      W.home(sl.u, sl.v, Object.assign({ species: sp }, r || {}));
      W.claim(sl.u,sl.v,3.5);
    });
  }
  // 每种动物默认住什么样的家
  const HOMEKIND = { fox: 'burrow', hedgehog: 'burrow', rabbit: 'burrow', hamster: 'burrow', marmot: 'burrow', fennec: 'sandburrow', meerkat: 'sandburrow', arctichare: 'snowburrow', arcticfox: 'snowburrow', porcupine: 'burrow',
    dragon: 'cave', brownbear: 'cave', snowleopard: 'cave', polarbear: 'icecave', bat: 'hollow', deer: 'leafhut', parrot: 'treehouse', monkey: 'treehouse', tiger: 'rockden', lion: 'rockden', zebra: 'grasshut', antelope: 'grasshut', hippo: 'mudhut',
    cat: 'cottage', dog: 'kennel', chick: 'coop', pig: 'sty', sheep: 'shed', cow: 'barn', yak: 'stonehut', alpaca: 'stonehut', duck: 'duckhouse', frog: 'lilyhut', capybara: 'reedhut',
    crab: 'shellhouse', seagull: 'nestpost', otter: 'lodge', turtle: 'sandmound', gardeneel: 'eelbed', shark: 'reef', octopus: 'jar', penguin: 'igloo', seal: 'icehole', albatross: 'cliffnest', camel: 'tent' };

  // ---------- 每帧：会动的东西（画在框里，画布像素坐标） ----------
  // 所有发现都在被点击的模型本地生成，沿屏幕像素格运动，退出或换景即结束。
  // 只有手指压下软垫或拨动玩具时才计算局部轮廓。实际的遮挡掩码同时用于点选和受力。
  // 木床沿保持不动，软垫的上缘按衰减弹簧回到原位。没有整屏重绘或逐帧读回像素。
  function pressSoftSurface(ctx,V,g,t) {
    const q=V.pulse;
    if(!q?.part.motion||!V.pick||typeof Path2D==='undefined')return;
    const dt=t-q.at,bed=q.part.motion==='cushion';
    if(dt<0||dt>1.25)return;
    const phase=dt*(bed?6.78:10.8),force=Math.abs(Math.sin(phase))*Math.exp(-dt*(bed?2.82:3.13));
    const drop=Math.round(V.cam.k*force*(bed?2.85:1.88));
    if(!drop)return;
    const p=V.p,id=V.parts.indexOf(q.part)+1;
    if(!id)return;
    if(!q.soft){
      const left=Math.max(0,Math.floor((q.part.x0*g.u-V.cx0)/p));
      const right=Math.min(V.cw,Math.ceil((q.part.x1*g.u-V.cx0)/p));
      const top=Math.max(0,Math.floor(q.part.y0*g.u/p)),end=Math.min(V.ch,Math.ceil(q.part.y1*g.u/p));
      const shape=new Path2D();
      for(let y=top;y<end;y++){
        let start=-1;
        for(let x=left;x<=right;x++){
          if(x<right&&V.pick[y*V.cw+x]===id){if(start<0)start=x;}
          else if(start>=0){
            shape.rect(start*p,y*p,(x-start)*p,p);start=-1;
          }
        }
      }
      q.soft={shape,x:left*p,y:top*p,w:(right-left)*p,h:(end-top)*p};
    }
    const {shape,x,y,w,h}=q.soft;
    if(!w||!h||y<drop*p)return;
    ctx.save();
    ctx.translate(V.cx0,g.y0);ctx.clip(shape);
    ctx.drawImage(ctx.canvas,V.cx0+x,g.y0+y-drop*p,w,h+drop*p,x,y,w,h);
    ctx.restore();
  }
  function react(V,px,t,ctx) {
    const q=V.pulse;
    if(!q)return;
    const d=t-q.at,frac=d/q.life;
    if(frac>=1||frac<0){V.pulse=null;return;}
    if(q.part.action==='pigeons'||q.part.action==='hearth')return;
    const {pattern:k,color:c}=q.part,s=Math.max(1,Math.round(V.cw/470)),tau=Math.PI*2;
    const draw=(x,y,col,w=1,h=1)=>px(q.x+x*s,q.y+y*s,col,w*s,h*s);
    const halo=(r,g,b)=>{
      const a=ctx.globalAlpha;
      ctx.globalAlpha=a*.055;
      for(let j=1;j<=6;j++)draw(-j*3,-j*3,'rgb('+r+','+g+','+b+')',j*6+1,j*6+1);
      ctx.globalAlpha=a;
    };
    const alpha=ctx.globalAlpha;
    ctx.globalAlpha*=Math.min(1,(1-frac)*3.3);
    if(k==='light'||k==='spores')halo(k==='light'?255:70,k==='light'?209:237,k==='light'?87:215);
    for(let i=0;i<(k==='reef'?4:k==='music'?4:k==='bed'?3:k==='food'?6:12);i++){
      const a=i*2.395+d*.7, f=(frac*1.38-i*.141+2)%1;
      let x=Math.cos(a)*(3+f*12),y=-f*(14+8*H2(i,17,3));
      if(k==='wind'){
        x=Math.sin(i)*6+12-31*f;y=-Math.sin(f*tau+i)*4-i*.7;
        draw(x,y,i%3?c:'#ffedb1',3,1); draw(x+1,y+1,'#66965c',2,1);
      }else if(k==='music'){
        x=Math.sin(a)*8; y=-f*(19+7*H2(i,17,3));
        draw(x,y,'#493457',3,3);draw(x+2,y-5,'#493457',2,7);
        draw(x,y,c,2,2);draw(x+2,y-5,c,1,6);draw(x+3,y-5,c,2,2);draw(x+5,y-4,c);
      }else if(k==='bed'){
        // 轻拍后绒羽缓慢翻面落回窝沿，不写悬浮语句。
        x=(i-1)*9+Math.sin(a+frac*7)*5;
        y=-Math.sin(frac*Math.PI)*(12+i*5)+frac*6;
        draw(x,y,'#a87955',2,2);draw(x+1,y-1,'#f0d5ae',3,2);
        draw(x+2,y-2,'#fcf0da',3,1);draw(x+2,y-3,'#fff4dc',1+(Math.cos(a)>0?2:0),1);
      }else if(k==='food'){
        const f0=Math.min(1,Math.max(0,(d-i*.09)/.76));
        if(f0===0||f0===1)continue;
        x=Math.sin(i*6.98)*10*f0;y=-4*f0*(1-f0)*(6+i)+2*f0;
        draw(x,y+1,'#775337',3,1);draw(x,y,i%2?'#f6d198':c,2,1);
      }else if(k==='reef'){
        x=-19+f*36;y=Math.sin(i+a)*3-i*4;
        draw(x-2,y-1,'#225266',6,3);draw(x-3,y-2,'#f9ae4d',5,4);draw(x-1,y-2,'#fff3c6',1,4);
        draw(x+1,y-1,'#15254d');draw(x-5,y-1,'#f7b744',2,2);draw(x-6,y-(Math.sin(t*8)>0?1:2),c,1,3);
      }else if(k==='snow'||k==='drops'){
        x=Math.sin(i*2.4)*(4+14*f);y=-4*f*(1-f)*(k==='snow'?9+i*.8:13+i*.77)+7*f;
        draw(x,y,i%2?c:'#f5feff',2,2);draw(x-1,y+1,'#80bcd1');
      }else if(k==='bloom'){
        x=Math.cos(a+i)*(i+2);y=-Math.sin(f*Math.PI)*12-Math.sin(a)*4;
        draw(x-1,y-2,c,2,5);draw(x-2,y-1,i%2?'#ffd6cb':c,5,2);draw(x,y,'#fff996');
      }else{
        draw(x,y,c,2,2);
        if(i%3===0&&f<.7){draw(x-1,y,'#fffbd0',4);draw(x,y-1,'#fffbd0',1,4);}
      }
    }
    ctx.globalAlpha=alpha;
  }
  const fx = { parts: [], rip: [], t: 0, lt: null };
  function anim(ctx, L, g, e, t) {
    const V = L.v; if (!V || !V.cw) return;
    const dt = Math.min(0.1, Math.max(0, t - (fx.lt == null ? t : fx.lt))); fx.lt = t;
    const p = V.p, X0 = V.cx0, Y0 = g.y0, cw = V.cw, ch = V.ch, night = e.time.phase === 'night', F = e.fx, meta = V.meta;
    const px = (x, y, col, w = 1, h = 1) => { ctx.fillStyle = col; ctx.fillRect(X0 + Math.round(x) * p, Y0 + Math.round(y) * p, w * p, h * p); };
    pressSoftSurface(ctx,V,g,t);
    // 水面闪光
    if (V.wpx.length && !meta.frozen) for (const i of V.wpx) { const ph = Math.sin(t * 1.4 + (i % 97) * 0.7 + i / 131); if (ph > 0.9) { const x = i % cw, y = (i / cw) | 0; px(x, y, '#e8f6f2'); if (ph > 0.97) px(x + 1, y, '#c8e8e4'); } }
    // 岸边的浪花：一圈白沫，涨涨落落
    if (V.shore.length) { const big = meta.waves; for (let j = 0; j < V.shore.length; j++) { const i = V.shore[j], x = i % cw, y = (i / cw) | 0, w = Math.sin(t * (big ? 1.6 : 1.1) + x * 0.12 + y * 0.3); if (w > (big ? 0.2 : 0.75)) px(x, y, w > 0.85 ? '#ffffff' : '#c8e8e4'); } }
    // 瀑布 / 水的切面：往下流的亮条
    if (V.wfall.length) for (let j = 0; j < V.wfall.length; j += 2) { const i = V.wfall[j], x = i % cw, y = (i / cw) | 0, ph = (((y - t * 26 + x * 5.3) % 7) + 7) % 7; if (ph < 1) px(x, y, '#e8f6f2'); }
    // 发光的晶体 / 魔法：一闪一闪
    for (const i of V.glass) { const a = Math.sin(t * 2 + i); if (a > 0.85) { const x = i % cw, y = (i / cw) | 0; px(x, y, '#ffffff'); } }
    // 烟囱的烟
    for (const [sx, sy] of V.smokes) for (let i = 0; i < 7; i++) { const a = (t * 0.4 + i / 7) % 1; ctx.globalAlpha = 0.6 * (1 - a); px(sx + Math.sin(t + i) * 2 + a * (4 + F.wind * 10), sy - a * 26, a < 0.4 ? '#f2f0f2' : '#dcdae0', 2 + Math.round(a * 2), 2 + Math.round(a * 2)); ctx.globalAlpha = 1; }
    // 火
    for (const [fx0, fy0] of V.fires) for (let i = 0; i < 8; i++) { const a = (t * 2.2 + i / 8) % 1; px(fx0 + Math.sin(t * 7 + i * 2) * 2, fy0 - a * 9, a < 0.3 ? '#fcee9e' : a < 0.65 ? '#f0bc56' : '#d07a34'); }
    // 场景自己的特效（气泡、魔法光点、落叶……）
    for (const q of V.fx) { const f = FX[q.k]; if (f) f(q, { px, ctx, t, dt, night, F, cw, ch, V, p, X0, Y0 }); }
    react(V,px,t,ctx);
    // 天上飘的：秋天落叶、春天花瓣；夏夜萤火虫
    const want = meta.inside || meta.noSeason || meta.under || meta.dark || V.snowy ? 0 : V.season === 'autumn' || V.season === 'spring' ? 8 : 0;
    while (fx.parts.filter((q) => q.k === 'fall').length < want) fx.parts.push({ k: 'fall', x: Math.random() * cw, y: -Math.random() * 30, vy: 9 + Math.random() * 8, ph: Math.random() * 9, col: V.season === 'autumn' ? ['#d07a34', '#e49a42', '#b45a2a'][(Math.random() * 3) | 0] : ['#f8c8d6', '#ffffff', '#f0a2b8'][(Math.random() * 3) | 0] });
    const bugs = meta.under || meta.inside || V.snowy || meta.noBugs ? 0 : meta.dark ? 10 : V.season === 'summer' || V.season === 'spring' ? (night ? 10 : 3) : 0;
    const [ly0, ly1] = [ch * 0.35, ch * 0.75];
    while (fx.parts.filter((q) => q.k === 'bug').length < bugs) fx.parts.push({ k: 'bug', x: cw * 0.15 + Math.random() * cw * 0.7, y: ly0 + Math.random() * (ly1 - ly0), ph: Math.random() * 9, col: meta.dark ? '#9aeccc' : night ? '#fcee9e' : ['#ffffff', '#f8d872', '#f0a2b8', '#88aae0'][(Math.random() * 4) | 0] });
    fx.parts = fx.parts.filter((q) => {
      if (q.k === 'fall') { q.y += q.vy * dt; q.ph += dt * 2; q.x += Math.sin(q.ph) * 8 * dt; if(q.y>ch*.32)px(q.x,q.y,q.col); return q.y < ch; }
      q.ph += dt; const bx = q.x + Math.sin(q.ph * 0.7) * 16, by = q.y + Math.sin(q.ph * 1.1) * 9;
      if (night || meta.dark) { if (Math.sin(q.ph * 2.3) > -0.2) { ctx.globalAlpha = 0.95; px(bx, by, q.col); ctx.globalAlpha = 0.25; px(bx - 1, by - 1, q.col, 3, 3); ctx.globalAlpha = 1; } }
      else { const fl = Math.sin(q.ph * 14) > 0; px(bx, by, '#3c3846'); px(bx - 1, by - (fl ? 1 : 0), q.col); px(bx + 1, by - (fl ? 1 : 0), q.col); }
      return true;
    }).slice(0, 50);
  }
  // 场景特效：每种一个函数，q 是设计里登记的参数
  const FX = {
    // 按到谷楼，白鸽从窗洞先后跃出，借风划弧。翼幅和腹部随拍翼变化。
    pigeons(q,c){
      const pulse=c.V.pulse;
      if(pulse?.part.action!=='pigeons')return;
      const [x,y]=q.at,k=c.V.cam.k,s=Math.max(1,Math.round(c.cw/414));
      for(let j=0;j<4;j++){
        const d=(c.t-pulse.at-j*.16)/1.9;
        if(d<=0||d>1)continue;
        const px=x-k*d*(43+5*j),py=y-k*(26*d+Math.sin(Math.PI*d)*(14+j*1.9));
        const wing=Math.round(3*Math.sin(d*31+2.31*j));
        c.ctx.globalAlpha=Math.min(1,d*13,(1-d)*7);
        const dot=(a,b,col,w=1,h=1)=>c.px(px+s*a,py+s*b,col,w*s,h*s);
        dot(-3,0,'#5c5665',7,2);dot(-3,-1,'#fff7dc',6,2);dot(-4,-1,'#d28e48');
        dot(-2,-1,'#413c4e');dot(2,-1,'#c8d7eb',3);dot(1,0,'#e7ebfb',3);
        for(let l=0;l<4;l++)dot(l-1,Math.round(l*wing/3),'#fffcea',2,1);
      }
      c.ctx.globalAlpha=1;
    },
    // 避风屋的门窗透出炉火，炉烟顺风飘走。图层受原来的建筑轮廓和地台边界约束。
    hearth(q,c){
      const pulse=c.V.pulse;
      if(pulse?.part.action!=='hearth')return;
      const [x,y]=q.at,dt=c.t-pulse.at,k=c.V.cam.k;
      const heat=Math.max(0,Math.min(1,dt*4,(pulse.life-dt)*1.45))*(.95+.05*Math.sin(dt*8.2));
      for(const [dx,dy,r]of [[0,0,7],[7.35,1.65,6],[-5.78,-4.13,5]]){
        const gx=c.X0+(x+dx*k)*c.p,gy=c.Y0+(y+dy*k)*c.p,w=r*k*c.p;
        const g=c.ctx.createRadialGradient(gx,gy,0,gx,gy,w);
        g.addColorStop(0,'#fff4b4');g.addColorStop(.38,'#ffab56a3');g.addColorStop(1,'#ffa35400');
        c.ctx.globalAlpha=heat;c.ctx.fillStyle=g;c.ctx.fillRect(gx-w,gy-w,2*w,2*w);
      }
      c.ctx.globalAlpha=1;
    },
    // 拨动钟厅后的玫瑰花窗。投影与圆窗的 v 平面对齐。
    chime(q,c){
      const pulse=c.V.pulse;
      if(pulse?.part.action!=='chime')return;
      const d=Math.min(1,(c.t-pulse.at)/pulse.life),[x,y]=q.at,s=c.V.cam.k;
      c.ctx.globalAlpha=Math.min(1,d*9,(1-d)*5);
      for(let j=0;j<8;j++){
        const a=j*Math.PI*.25+Math.PI*2*(1-(1-d)**3);
        const u=Math.cos(a)*1.58,z=Math.sin(a)*3.94;
        const w=Math.max(1,Math.round(s*.79));
        c.px(x+2*u*s-w*.5,y+(u-z)*s-w*.5,j%2?'#fff2bc':'#a1fff4',w,w);
      }
      c.ctx.globalAlpha=1;
    },
    poolRings(q,c){
      const [x,y]=q.at,s=c.V.cam.k;
      for(let i=0;i<2;i++){
        const age=(c.t*.46+i*.5)%1,rx=s*(1.1+age*4.3),ry=rx*.46;
        c.ctx.globalAlpha=.73*(1-age);
        for(let j=0;j<24;j++){
          const a=j*.2618;
          if(j%7>4)continue;
          c.px(x+Math.cos(a)*rx,y+Math.sin(a)*ry,'#d2fff3',2);
        }
      }
      c.ctx.globalAlpha=1;
    },
    poolSteam(q,c){
      if(!q.at)return;
      FX.poolRings(q,c);
      const [x,y]=q.at,s=c.V.cam.k;
      for(let j=0;j<3;j++)for(let i=0;i<9;i++){
        const phase=(c.t*(.222+j*.029)+i/9+j*.235)%1;
        const bend=phase*6.03+c.t*1.21+j*.83;
        const bx=x+(j-1)*2.862*s+(.846+phase*.31)*Math.sin(bend)*s;
        const by=y-(.82+phase*(12.7+j*.623))*s;
        const wide=Math.ceil((.85+1.671*phase)*s),tall=Math.ceil((1.89+phase*.7)*s);
        c.ctx.globalAlpha=(.46+.088*Math.cos(bend*1.14))*(1-phase*phase)*(.49+.51*Math.min(1,phase*6));
        c.px(bx-wide*.5,by,'#effbfd',wide,tall);
      }
      c.ctx.globalAlpha=1;
    },
    // 跑轮和纺车正面处在 v 常量的立面，转动后的辐条仍按同一等距投影绘制。
    spokes(q,c){
      const pulse=c.V.pulse,d=pulse?.part.action==='treasure'?Math.min(1,(c.t-pulse.at)/pulse.life):0;
      const phase=Math.PI*4*(1-(1-d)**3),[x,y]=q.at,s=c.V.cam.k;
      for(let j=0;j<q.n;j++){
        const a=phase+j*Math.PI*2/q.n,du=Math.cos(a)*4.42,dz=Math.sin(a)*6.53;
        const steps=Math.ceil(10*s);
        for(let i=2;i<steps;i++){
          const r=i*s/steps;
          c.px(x+du*r*2,y+(du-dz)*r,q.col,2,2);
        }
        c.px(x+du*s*1.92,y+(du-dz)*s*.96,'#ffefa1',2,2);
      }
      c.px(x-1,y-1,'#ffdd84',3,3);
    },
    disc(q,c){
      const pulse=c.V.pulse;
      if(pulse?.part.action!=='treasure')return;
      const d=Math.min(1,(c.t-pulse.at)/pulse.life),[x,y]=q.at,s=c.V.cam.k;
      for(let j=0;j<5;j++){
        const a=12.56*(1-(1-d)**3)+j*1.257;
        c.px(x+6*s*Math.cos(a),y+3*s*Math.sin(a),'#fff5bc',3,2);
      }
    },
    // 一串串往上冒的气泡（海底、温泉、魔药锅）
    bubbles(q, c) { const n = q.n || 6, x0 = q.at ? q.at[0] : q.x, y0 = q.at ? q.at[1] : q.y, hgt = q.h || c.ch * 0.6;
      for (let i = 0; i < n; i++) { const a = (c.t * (q.sp || 0.18) + i / n + (q.ph || 0)) % 1, x = x0 + Math.sin(c.t * 2.2 + i * 1.7) * (1.5 + a * 2.5), y = y0 - a * hgt, r = a > 0.55 ? 2 : 1; c.ctx.globalAlpha = 0.85 * (1 - a * 0.6); if (r > 1) { c.px(x - 1, y, '#c8e8e4', 1, 2); c.px(x + 1, y, '#c8e8e4', 1, 2); c.px(x, y - 1, '#e8f6f2'); c.px(x, y + 2, '#a0d4d6'); } else c.px(x, y, '#e8f6f2'); c.ctx.globalAlpha = 1; } },
    // 海面透下来的光柱
    rays(q, c) { c.ctx.globalAlpha = 0.07; for (let k = 0; k < 5; k++) { const x = ((k * 53 + c.t * 3) % (c.cw + 40)) - 20, w = 6 + (k % 3) * 4; for (let y = 0; y < c.ch * 0.8; y += 2) c.px(x + y * 0.35, y, '#ffffff', w, 2); } c.ctx.globalAlpha = 1; },
    // 侧游的刺尾鱼，尾鳍每几拍收拢一次，远群更小、对比更低。
    school(q,c){
      const scale=Math.max(1,Math.floor(c.cw/320)),dir=q.dir||1,span=c.cw+90;
      const drift=((c.t*(q.sp||9)+(q.ph||0)*100)%span)-38;
      const front=dir>0?drift:c.cw-drift;
      const base=q.col||'#ffc865',shadow=shade(base,.64),shine=mixh(base,'#ffffda',.62);
      for(let j=0;j<q.n;j++){
        const x=front-dir*((j*17)%53)*scale,y=q.y+Math.sin(c.t*.88+j*.7)*5+((j*11)%27)-12;
        if(x<9||x>c.cw-10||y<c.cw*.23)continue;
        const at=(dx,dy,col,w=1,h=1)=>c.px(x+(dir>0?dx:-dx-w+1)*scale,y+dy*scale,col,w*scale,h*scale);
        const beat=Math.sin(c.t*8+j)>.24;
        at(-3,-1,shadow,7,3);at(-2,-2,base,5,5);at(-3,-1,base,7,2);
        at(-2,-2,shine,4);at(-2,1,shadow,4);at(-1,2,shadow,2);
        at(2,-1,'#14334b');at(1,0,shine);at(-1,-1,shine,1,3);
        at(-4,0,shadow);at(-5,-1,base,1,3);if(beat){at(-6,-2,base,1,2);at(-6,1,base,1,2);}
      }
    },
    // 鳐翼呈波浪从前缘传向尾缘，细尾略微摆动。留在水线以下的中景。
    glider(q,c){
      const s=Math.max(1,Math.round(c.cw/402)),x=(c.t*(q.sp||5)+c.cw*.49)%(c.cw+70)-35;
      const y=q.y+Math.sin(c.t*.63)*3,col=q.col||'#276b80';
      if(x<24||x>c.cw-24)return;
      c.ctx.globalAlpha=.76;
      for(let i=0;i<22;i++){
        const wing=Math.sin(c.t*2.52-i*.12),size=Math.round((1-i/22)*3.4);
        const off=i*.38;
        for(const side of [-1,1])c.px(x-i*.56*s,y+(side*off+wing*off*.75)*s,col,Math.max(1,size)*s,s);
      }
      c.px(x-2*s,y-s,col,7*s,2*s);c.px(x-2*s,y,'#34839b',5*s,s);
      c.px(x+2*s,y-2*s,'#a2d4dc');
      for(let i=0;i<17;i++)c.px(x-(2+i)*s,y+Math.sin(c.t*1.4+i*.24)*i*.14*s,col,s,s);
      c.ctx.globalAlpha=1;
    },
    // 魔法光点：慢慢往上飘、一闪一闪
    motes(q, c) { const n = q.n || 14; for (let i = 0; i < n; i++) { const a = (c.t * (q.sp || 0.06) + i / n) % 1, x = (q.x0 || 0) + ((i * 67) % Math.max(1, (q.x1 || c.cw) - (q.x0 || 0))) + Math.sin(c.t * 1.3 + i) * 4, y = (q.y1 || c.ch * 0.8) - a * ((q.y1 || c.ch * 0.8) - (q.y0 || 0)); const tw = Math.sin(c.t * 4 + i * 2.1); if (tw < -0.3) continue; const col = (q.cols || ['#fcee9e', '#9aeccc', '#c4a8e0'])[i % (q.cols || [1, 2, 3]).length]; c.px(x, y, col); if (tw > 0.8) { c.ctx.globalAlpha = 0.4; c.px(x - 1, y, col); c.px(x + 1, y, col); c.px(x, y - 1, col); c.px(x, y + 1, col); c.ctx.globalAlpha = 1; } } },
    // 飘着的书：上下浮动，书页一开一合
    book(q, c) { if (!q.at) return; const y = q.at[1] + Math.sin(c.t * 1.4 + (q.ph || 0)) * 3, x = q.at[0] + Math.sin(c.t * 0.6 + (q.ph || 0)) * 2, op = Math.sin(c.t * 3 + (q.ph || 0)) > 0; c.px(x - 3, y, q.col || '#90363a', 3, 2); c.px(x + 1, y, q.col || '#90363a', 3, 2); c.px(x - 2, y - (op ? 1 : 0), '#f4e2bc', 2, 1); c.px(x + 1, y - (op ? 1 : 0), '#f4e2bc', 2, 1); c.px(x, y, '#3a241c', 1, 2); c.ctx.globalAlpha = 0.18; c.px(x - 3, y + 6, '#16141c', 7, 1); c.ctx.globalAlpha = 1; },
    // 发光的魔法阵：一圈圈转的光点
    rune(q, c) { if (!q.at) return; const [x0, y0] = q.at, r = q.r || 10; for (let i = 0; i < 16; i++) { const a = c.t * 0.8 + (i / 16) * 6.283, x = x0 + Math.cos(a) * r, y = y0 + Math.sin(a) * r * 0.5; c.ctx.globalAlpha = 0.5 + 0.5 * Math.sin(c.t * 3 + i); c.px(x, y, i % 4 ? '#9aeccc' : '#ffffff'); } for (let i = 0; i < 6; i++) { const a = -c.t * 1.3 + (i / 6) * 6.283, x = x0 + Math.cos(a) * r * 0.5, y = y0 + Math.sin(a) * r * 0.25; c.px(x, y, '#c4a8e0'); } c.ctx.globalAlpha = 1; },
    // 云：慢慢飘过（浮空岛）
    cloud(q, c) { const x = ((q.x + c.t * (q.sp || 2)) % (c.cw + 60)) - 30, y = q.y, w = q.w || 22; c.ctx.globalAlpha = q.a || 0.9; c.px(x, y, '#ffffff', w, 4); c.px(x + 4, y - 3, '#ffffff', w - 10, 3); c.px(x + 2, y + 4, '#dcdae0', w - 4, 1); c.ctx.globalAlpha = 1; },
    // 风车叶片
    mill(q,c){
      if(!q.at)return;
      const q0=c.V.pulse;
      // 加速恰好转两圈，末速与原速相接。
      const d=q0?.part?.action==='mill'?Math.min(1,(c.t-q0.at)/q0.life):0;
      const gust=4*Math.PI*(1-(1-d)**3);
      const [mx,my]=q.at,wind=c.F.wind||0,a0=gust+c.t*(.47+wind*.78),r=Math.round((q.r||15)*c.V.cam.k*1.07);
      // 转动中的叶片单独存交互角度，点两片叶之间的空隙仍命中下方物件。
      c.V.rotor={mx,my,r,a:a0,w:Math.max(3,Math.floor(r*.19))};
      for(let k=0;k<4;k++){
        const a=a0+k*Math.PI/2,ca=Math.cos(a),sa=Math.sin(a);
        for(let j=2;j<=r;j++){
          const x=mx+ca*j,y=my+sa*j*.93,wd=Math.max(3,Math.floor(r*.19));
          c.px(x,y,'#523337',2,2);
          if(j<r*.24)continue;
          for(let w=1;w<=wd;w++){
            const band=j%Math.max(5,Math.floor(r*.18))===0||w===wd||j===r;
            const color=band?'#956044':k%2?'#f7d6a2':'#fff0ce';
            c.px(x-sa*w,y+ca*w*.93,color,2,2);
          }
        }
      }
      c.px(mx-3,my-3,'#483248',7,7);c.px(mx-2,my-2,'#d69254',5,5);c.px(mx-1,my-2,'#ffcf87',3,2);
    },
    // 旗子
    flag(q, c) { if (!q.at) return; const w = Math.round((q.w||7)*c.V.cam.k*.85), h = Math.round((q.h||4)*c.V.cam.k*.85); for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) { const wv = Math.round(Math.sin(c.t * 5 + i * 0.8) * (i / w) * 1.5); c.px(q.at[0] + 1 + i, q.at[1] + j + wv, j === h - 1 ? shade(q.col || '#c66252', 0.75) : q.col || '#c66252'); } },
    // 灯塔的光
    beam(q,c){
      const pulse=c.V.pulse,lit=pulse?.part?.action==='light';
      if(!q.at||!lit&&!c.night)return;
      const d=lit?Math.min(1,(c.t-pulse.at)/pulse.life):0,a=Math.sin(c.t*.8+d*Math.PI*2);
      c.ctx.globalAlpha=lit?.42:.23;
      for(let k=3;k<81;k++)c.px(q.at[0]+a*k,q.at[1]+k*.1*Math.abs(a)-Math.floor(k/20),'#fcee9e',1,1+Math.floor(k/12));
      c.ctx.globalAlpha=1;
    },
    // 雪花 / 小冰晶闪
    sparkle(q, c) { for (let i = 0; i < (q.n || 10); i++) { const x = (i * 97) % c.cw, y = c.ch * 0.3 + ((i * 53) % Math.round(c.ch * 0.6)); if (Math.sin(c.t * 2.5 + i * 3.7) > 0.93) { c.px(x, y, '#ffffff'); c.px(x - 1, y, '#e6eef6'); c.px(x + 1, y, '#e6eef6'); c.px(x, y - 1, '#e6eef6'); c.px(x, y + 1, '#e6eef6'); } } },
    // 海草 / 水草摆（2D 叠在模型上）
    kelp(q, c) { if (!q.at) return; const h = q.h || 20; for (let j = 0; j < h; j++) { const s = Math.sin(c.t * 1.3 + j * 0.25 + (q.ph || 0)) * (j / h) * 3; c.px(q.at[0] + s, q.at[1] - j, j % 4 === 0 ? '#80b84e' : j % 2 ? '#46803c' : '#579642'); if (j % 5 === 2) c.px(q.at[0] + s + (j % 10 ? 1 : -1), q.at[1] - j, '#6aa848'); } },
    // 岩浆、魔药锅的彩色热气。温泉水纹另由 poolSteam 绘制。
    steam(q, c) { if (!q.at) return; for (let i = 0; i < 6; i++) { const a = (c.t * 0.5 + i / 6) % 1; c.ctx.globalAlpha = 0.45 * (1 - a); c.px(q.at[0] + Math.sin(c.t * 1.5 + i) * 3, q.at[1] - a * 16, q.col || '#f2f0f2', 2, 2); c.ctx.globalAlpha = 1; } },
    // 极光：夜里天上一条条飘着的绿、紫光带
    aurora(q, c) { if (!c.night) return; for (let k = 0; k < 3; k++) { c.ctx.globalAlpha = 0.16; for (let x = 0; x < c.cw; x += 2) { const y = c.ch * 0.08 + k * 10 + Math.sin(x * 0.03 + c.t * 0.3 + k) * 10 + Math.sin(x * 0.011 - c.t * 0.2) * 8, h = 8 + Math.sin(x * 0.05 + c.t + k) * 5; c.px(x, y, ['#64d4b4', '#9aeccc', '#a688cc'][k], 2, Math.max(2, h)); } } c.ctx.globalAlpha = 1; },
    // 喷泉：水花往上冒、往两边落
    fountain(q, c) { if (!q.at) return; for (let i = 0; i < 18; i++) { const a = (c.t * 0.9 + i / 18) % 1, dir = i % 2 ? 1 : -1, x = q.at[0] + dir * a * (2 + (i % 4)), y = q.at[1] - Math.sin(a * Math.PI) * 10; c.px(x, y, a > 0.8 ? '#ffffff' : '#a0d4d6'); } },
    // 蝴蝶
    butterfly(q, c) { if (c.night) return; for (let i = 0; i < (q.n || 2); i++) { const ph = c.t * 0.5 + i * 2.3, x = (q.x || c.cw / 2) + Math.sin(ph) * 30 + Math.sin(ph * 2.7) * 8, y = (q.y || c.ch / 2) + Math.cos(ph * 1.3) * 12, f = Math.sin(c.t * 12 + i) > 0; const col = ['#f0bc56', '#88aae0', '#f0a2b8'][i % 3]; c.px(x, y, '#2a1a16'); c.px(x - 1, y - (f ? 1 : 0), col); c.px(x + 1, y - (f ? 1 : 0), col); } },
  };
  const qh = new Map();
  // 把一个颜色对齐到场景调色板（给动物用：和场景同一套颜色）
  function qhex(h) { if (!h || h[0] !== '#') return h; let o = qh.get(h); if (o) return o; const [r, g, b] = hexn(h.length === 4 ? '#' + h[1] + h[1] + h[2] + h[2] + h[3] + h[3] : h.slice(0, 7)); const q = PALRGB[nearestIndex(r,g,b)]; o = '#' + q.map((v) => v.toString(16).padStart(2, '0')).join(''); qh.set(h, o); return o; }
  PP.DIO = { D, CUBE, World, build, anim, mixh, shade, NZ, H2, rng, PAL, qhex, HOMEKIND };
  PP.VSCENE = { build, anim, reset() { fx.parts = []; fx.rip = []; fx.lt = null; } };
})();
