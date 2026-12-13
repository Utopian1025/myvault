// 小岛的 3D 引擎（WebGL2，不依赖任何库）：真正的模型 + 太阳光 + 实时阴影 + 程序化材质（瓦片、砖石、木板、草地、玻璃……）
// 世界坐标是 (u, v, z)：u、v 是甲板上的格子，z 是高度；相机是固定的斜 45° 俯视（屏幕 X = 2(u−v)，Y = u+v−z），可以任意缩放。
(function loadIsle3d() {
  const PP = (window.PP = window.PP || {});
  const MU = 2.83, MZ = 1.155; // 把 (u,v,z) 换成等比例的“真实空间”，算法线和光照用
  const hex = h => {
    // 和 CSS 一致，短写的三通道也要填满，不能把 NaN 送入 GPU。
    const rgb = h.length === 4 ? parseInt(h.slice(1),16) : parseInt(h.slice(1,7),16);
    return h.length === 4 ? [(rgb>>8)/15,((rgb>>4)&15)/15,(rgb&15)/15]
                           : [(rgb>>16)/255,((rgb>>8)&255)/255,(rgb&255)/255];
  };
  const C = (c) => (typeof c === 'string' ? hex(c) : c);
  const MAT = { flat: 0, tile: 1, plank: 2, stone: 3, grass: 4, glass: 5, glow: 6, soil: 7, leaf: 8, plaster: 9, water: 10, cloth: 11, metal: 12, wallpaper: 13, snow: 14,
    // 像素画用的材质：花纹都是“成块”的，放大缩小都不会变成噪点
    pgrass: 15, pstone: 16, pplank: 17, pdirt: 18, psand: 19, pleaf: 20, proof: 21, pwater: 22, psnow: 23, pcrys: 24, pice: 25, pbrick: 26, pthatch: 27, prock: 28, rock: 28, lake: 29, bark: 30, moss: 31 };

  // ---------- 网格 ----------
  class Mesh {
    constructor() { this.p = []; this.n = []; this.c = []; this.m = []; this.w = []; this.ox = 0; this.oy = 0; this.oz = 0; this.pick = 0; this.sway = 0; }
    pk(id) { this.pick = id || 0; return this; }
    at(u, v, z) { this.ox = u; this.oy = v; this.oz = z || 0; return this; }
    tri(a, b, c, col, mat = 0) {
      col = C(col);
      const ax = (b[0] - a[0]) * MU, ay = (b[1] - a[1]) * MU, az = (b[2] - a[2]) * MZ, bx = (c[0] - a[0]) * MU, by = (c[1] - a[1]) * MU, bz = (c[2] - a[2]) * MZ;
      let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      // 树冠的法线在顶点间连续变化；同一叶簇不再每个三角面一块亮斑。
      for (const q of [a, b, c]) { const nn = this.nFn && this.nFn(q); this.p.push(q[0] + this.ox, q[1] + this.oy, q[2] + this.oz); this.n.push(...(nn || [nx, ny, nz])); this.c.push(col[0], col[1], col[2]); this.m.push(mat + 32 * this.pick); this.w.push(this.sway); }
      return this;
    }
    // 带每个顶点自己法线和颜色的三角形（光滑曲面：第一人称的手、手里的东西）
    triN(a, b, c, na, nb, nc, ca, cb, cc, mat = 0) { const P = [a, b, c], N = [na, nb, nc], Cc = [C(ca), C(cb), C(cc)]; for (let i = 0; i < 3; i++) { const q = P[i], n = N[i], col = Cc[i]; this.p.push(q[0] + this.ox, q[1] + this.oy, q[2] + this.oz); this.n.push(n[0], n[1], n[2]); this.c.push(col[0], col[1], col[2]); this.m.push(mat + 32 * this.pick); this.w.push(this.sway); } return this; }
    quad(a, b, c, d, col, mat) { const s0 = this.sway; if (s0 === 0) { this._bk = ((this._bk || 0) + 1) % 13; this.sway = mat === MAT.snow ? -0.0001 : -(1 + this._bk); } this.tri(a, b, c, col, mat); this.tri(a, c, d, col, mat); this.sway = s0; return this; }
    box(u0, v0, z0, u1, v1, z1, col, mat = 0, top, topMat) {
      // 每块方块一个先后号（存在摆动值里，用负数）：重合的面谁在前就固定了（见着色器）；积雪排最后，永远被地板盖住
      const sw0 = this.sway, useK = !(sw0 > 0); if (useK) { this._bk = ((this._bk || 0) + 1) % 13; this.sway = -(1 + this._bk); }
      const q = (a, b, c, d, cl, mt) => this.quad(a, b, c, d, cl, mt);
      const tm = topMat != null ? topMat : mat; if (useK && tm === MAT.snow) this.sway = -0.0001;
      q([u0, v0, z1], [u1, v0, z1], [u1, v1, z1], [u0, v1, z1], top || col, tm);
      if (useK) this.sway = mat === MAT.snow ? -0.0001 : -(1 + this._bk);
      q([u0, v1, z0], [u1, v1, z0], [u1, v1, z1], [u0, v1, z1], col, mat); q([u1, v0, z0], [u1, v1, z0], [u1, v1, z1], [u1, v0, z1], col, mat);
      q([u0, v0, z0], [u1, v0, z0], [u1, v0, z1], [u0, v0, z1], col, mat); q([u0, v0, z0], [u0, v1, z0], [u0, v1, z1], [u0, v0, z1], col, mat);
      q([u0, v0, z0], [u1, v0, z0], [u1, v1, z0], [u0, v1, z0], col, mat); this.sway = sw0; return this;
    }
    // 圆柱 / 圆台 / 圆锥（r 以格为单位）
    cyl(u, v, z0, z1, r0, r1, col, mat = 0, n = 14, cap = true, capCol) {
      if (n >= 8 && Math.max(r0, r1) > 0.08) n = Math.min(48, Math.round(n * (Math.max(r0, r1) > 1.2 ? 2.2 : 1.7))); // 0.38：圆的东西面数加密（柱子、桶、塔），边缘圆滑，不再一棱一棱
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 6.2832, b = ((i + 1) / n) * 6.2832, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
        const p0 = [u + ca * r0, v + sa * r0, z0], p1 = [u + cb * r0, v + sb * r0, z0], p2 = [u + cb * r1, v + sb * r1, z1], p3 = [u + ca * r1, v + sa * r1, z1];
        if (n >= 8 && mat !== MAT.rock) {
          const slope = (r0 - r1) * MU / Math.max(0.0001, (z1 - z0) * MZ), ln = Math.hypot(1, slope), na = [ca / ln, sa / ln, slope / ln], nb = [cb / ln, sb / ln, slope / ln];
          const sw = this.sway; if (sw === 0) { this._bk = ((this._bk || 0) + 1) % 13; this.sway = -(1 + this._bk); }
          if (r1 > 0.001) { this.triN(p0, p1, p2, na, nb, nb, col, col, col, mat); this.triN(p0, p2, p3, na, nb, na, col, col, col, mat); }
          else this.triN(p0, p1, [u, v, z1], na, nb, [(ca + cb) / (2 * ln), (sa + sb) / (2 * ln), slope / ln], col, col, col, mat);
          this.sway = sw;
        } else if (r1 > 0.001) this.quad(p0, p1, p2, p3, col, mat); else this.tri(p0, p1, [u, v, z1], col, mat);
        if (cap && r1 > 0.001) this.tri(p3, p2, [u, v, z1], capCol || col, mat);
      }
      return this;
    }
    // 人字屋顶：axis='u' 表示屋脊沿 u 方向；ov 是出檐
    gable(u0, v0, u1, v1, z, h, axis, col, mat, ov = 0.6, wall, wallMat = 0, ovFront) { // ovFront：u0 那头单独的出檐（贴着大房间的小隔间前面不出檐）
      if (axis === 'u') {
        const m = (v0 + v1) / 2, a0 = u0 - (ovFront != null ? ovFront : ov), a1 = u1 + ov, e = ov * h / ((v1 - v0) / 2);
        this.quad([a0, v0 - ov, z - e], [a1, v0 - ov, z - e], [a1, m, z + h], [a0, m, z + h], col, mat);
        this.quad([a0, v1 + ov, z - e], [a1, v1 + ov, z - e], [a1, m, z + h], [a0, m, z + h], col, mat);
        if (wall) { this.tri([u0, v0, z], [u0, v1, z], [u0, m, z + h], wall, wallMat); this.tri([u1, v0, z], [u1, v1, z], [u1, m, z + h], wall, wallMat); }
        this.box(a0 - 0.1, m - 0.25, z + h - 0.6, a1 + 0.1, m + 0.25, z + h + 0.7, C(col).map((x) => x * 0.7), 0);
      } else {
        const m = (u0 + u1) / 2, a0 = v0 - ov, a1 = v1 + ov, e = ov * h / ((u1 - u0) / 2);
        this.quad([u0 - ov, a0, z - e], [u0 - ov, a1, z - e], [m, a1, z + h], [m, a0, z + h], col, mat);
        this.quad([u1 + ov, a0, z - e], [u1 + ov, a1, z - e], [m, a1, z + h], [m, a0, z + h], col, mat);
        if (wall) { this.tri([u0, v0, z], [u1, v0, z], [m, v0, z + h], wall, wallMat); this.tri([u0, v1, z], [u1, v1, z], [m, v1, z + h], wall, wallMat); }
        this.box(m - 0.25, a0 - 0.1, z + h - 0.6, m + 0.25, a1 + 0.1, z + h + 0.7, C(col).map((x) => x * 0.7), 0);
      }
      return this;
    }
    // 一团（树冠、灌木、云）：低面数的球，带一点起伏
    blob(u, v, z, r, rz, col, mat = 8, seed = 1, la = 5, lo = 9) { return this.ball(u, v, z, r, rz, col, mat, Math.max(3, la), Math.max(6, lo), 0.12, seed); }
    blobF(u, v, z, r, rz, col, mat = 8, seed = 1, la = 5, lo = 9) {
      const P = (i, j) => { const t = (i / la) * Math.PI, f = (j / lo) * 6.2832, k = 1 + 0.16 * Math.sin(seed * 7.1 + i * 2.3 + j * 1.7); return [u + Math.sin(t) * Math.cos(f) * r * k, v + Math.sin(t) * Math.sin(f) * r * k, z + Math.cos(t) * rz * k]; };
      for (let i = 0; i < la; i++) for (let j = 0; j < lo; j++) this.quad(P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1), col, mat);
      return this;
    }
    // 墙上的窗：face='v' 表示这面墙朝 +v（窗沿 u 方向展开），在 w=墙面坐标 处；带窗框、十字窗棂、窗台，可选百叶和花箱
    win(face, a0, a1, z0, z1, w, o = {}) {
      const fr = o.frame || '#5a3a28', d = o.out == null ? 0.18 : o.out, B = (x0, y0, zz0, x1, y1, zz1, col, mat) => (face === 'v' ? this.box(x0, w + y0, zz0, x1, w + y1, zz1, col, mat) : this.box(w + y0, x0, zz0, w + y1, x1, zz1, col, mat));
      B(a0 - 0.2, -0.05, z0 - 0.5, a1 + 0.2, d, z1 + 0.5, fr, 0);
      B(a0, d - 0.02, z0, a1, d + 0.04, z1, o.glass || '#9fd4f2', MAT.glass);
      const m = (a0 + a1) / 2; B(m - 0.08, d, z0, m + 0.08, d + 0.08, z1, fr, 0); B(a0, d, (z0 + z1) / 2 - 0.3, a1, d + 0.08, (z0 + z1) / 2 + 0.3, fr, 0);
      if (o.arch) B(a0 - 0.1, -0.05, z1 + 0.5, a1 + 0.1, d, z1 + 1.3, fr, 0);
      B(a0 - 0.35, 0, z0 - 1.2, a1 + 0.35, d + 0.25, z0 - 0.5, o.sill || '#d8ccb4', 0);
      if (o.shut) { B(a0 - 0.75, 0, z0, a0 - 0.2, 0.12, z1, o.shut, MAT.plank); B(a1 + 0.2, 0, z0, a1 + 0.75, 0.12, z1, o.shut, MAT.plank); }
      if (o.box) { B(a0 - 0.2, 0.1, z0 - 2.6, a1 + 0.2, 0.75, z0 - 1.2, '#8a5a3a', MAT.plank); for (let i = 0; i < 4; i++) { const t = a0 + (i + 0.5) * (a1 - a0) / 4; face === 'v' ? this.blob(t, w + 0.45, z0 - 0.6, 0.35, 1.1, i % 2 ? o.box : '#5aa64e', 8, i, 3, 5) : this.blob(w + 0.45, t, z0 - 0.6, 0.35, 1.1, i % 2 ? o.box : '#5aa64e', 8, i, 3, 5); } }
      return this;
    }
    // 栏杆：从 (u0,v0) 到 (u1,v1)
    rail(u0, v0, u1, v1, z, h = 6, col = '#a8784a') {
      const n = Math.max(1, Math.round(Math.hypot(u1 - u0, v1 - v0) / 2));
      for (let i = 0; i <= n; i++) { const u = u0 + (u1 - u0) * i / n, v = v0 + (v1 - v0) * i / n; this.box(u - 0.14, v - 0.14, z, u + 0.14, v + 0.14, z + h, col, 2); if (i === 0 || i === n) this.cyl(u, v, z + h, z + h + 1.2, 0.26, 0.05, '#e0b070', 0, 6); }
      const th = 0.12; for (const zz of [h * 0.45, h - 0.6]) this.box(Math.min(u0, u1) - th, Math.min(v0, v1) - th, z + zz, Math.max(u0, u1) + th, Math.max(v0, v1) + th, z + zz + 0.7, col, 2);
      return this;
    }
    // 台阶：沿 axis 从 lo 升到 hi
    stairs(a0, a1, b0, b1, z0, z1, axis, col = '#b88a5a', n = 6, thin) {
      for (let i = 0; i < n; i++) { const t0 = a0 + (a1 - a0) * i / n, t1 = a0 + (a1 - a0) * (i + 1) / n, zz = z0 + (z1 - z0) * (i + 1) / n, zb = thin ? zz - 1.4 : z0; axis === 'u' ? this.box(Math.min(t0, t1), b0, zb, Math.max(t0, t1), b1, zz, col, 2) : this.box(b0, Math.min(t0, t1), zb, b1, Math.max(t0, t1), zz, col, 2); }
      return this;
    }
    // 竖着的圆片（方向盘、圆窗、向日葵花盘）：face='u' 表示朝 +u
    disc(u, v, z, r, face, col, mat = 0, n = 10) {
      const P = (i) => { const a = (i / n) * 6.2832; return face === 'u' ? [u, v + Math.cos(a) * r, z + Math.sin(a) * r * 2.45] : [u + Math.cos(a) * r, v, z + Math.sin(a) * r * 2.45]; };
      for (let i = 0; i < n; i++) this.tri([u, v, z], P(i), P(i + 1), col, mat);
      return this;
    }
    // ---- 植物：一片片叶子拼出来的（不是一团橡皮泥）----
    // 一片叶子：中心 c，朝外的方向 (du,dv)，大小 s
    leaf(c, a, tilt, s, col, sw = 1) {
      const ca = Math.cos(a), sa = Math.sin(a), t1 = [-sa * s * 0.5, ca * s * 0.5, 0], t2 = [ca * s * 0.42 * Math.cos(tilt), sa * s * 0.42 * Math.cos(tilt), s * 1.15 * Math.sin(tilt)];
      const P = (i, j) => [c[0] + t1[0] * i + t2[0] * j, c[1] + t1[1] * i + t2[1] * j, c[2] + t1[2] * i + t2[2] * j];
      /* 0.38：叶子是有厚度的：正面中间鼓起来、背面也鼓一点（像一颗扁扁的豆荚），边上微微往下卷——从侧面看也是圆润的一片，不是一张纸 */
      const nx = t1[1] * t2[2] - t1[2] * t2[1], ny = t1[2] * t2[0] - t1[0] * t2[2], nz = t1[0] * t2[1] - t1[1] * t2[0], nl = Math.hypot(nx, ny, nz) || 1, sg = nz < 0 ? -1 : 1, th = s * 0.16, N0 = [sg * nx / nl * th, sg * ny / nl * th, sg * nz / nl * th];
      const o = this.sway; this.sway = sw; const N = 6, c0 = P(0, 0.05), top = [c0[0] + N0[0], c0[1] + N0[1], c0[2] + N0[2]], bot = [c0[0] - N0[0] * 0.55, c0[1] - N0[1] * 0.55, c0[2] - N0[2] * 0.55], back = (Array.isArray(col) ? col : C(col)).map((x) => x * 0.8);
      const ring = []; for (let k = 0; k < N; k++) { const a0 = (k / N) * 6.2832, e = P(Math.cos(a0) * 1.05, Math.sin(a0) * 1.15), curl = Math.abs(Math.cos(a0)) * 0.35; ring.push([e[0] - N0[0] * curl, e[1] - N0[1] * curl, e[2] - N0[2] * curl]); }
      for (let k = 0; k < N; k++) { const a = ring[k], b = ring[(k + 1) % N]; this.tri(top, a, b, col, 8); this.tri(bot, b, a, back, 8); } this.sway = o; return this; // 圆润的叶片，不尖
    }
    /* 一团苔藓（0.38，照动漫里那种苔）：圆鼓鼓的一个软包，边上挤着几个小包；底下深绿、顶上嫩黄绿，法线是光滑的（看起来软软的、毛茸茸的）；
       大一点的顶上还冒出几根细细的孢子柄，头上一颗小小的褐色孢蒴。nrm 是长出来的方向（地上朝上，树皮上朝外） */
    moss(c, nrm, r, h, seed = 1) { const R = (i) => { const x = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5; return x - Math.floor(x); };
      const nl = Math.hypot(...nrm) || 1, N = nrm.map((x) => x / nl), up = Math.abs(N[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0]; let X = [N[1] * up[2] - N[2] * up[1], N[2] * up[0] - N[0] * up[2], N[0] * up[1] - N[1] * up[0]]; const xl = Math.hypot(...X); X = X.map((v) => v / xl); const Y = [N[1] * X[2] - N[2] * X[1], N[2] * X[0] - N[0] * X[2], N[0] * X[1] - N[1] * X[0]];
      const W = (o, a, b, n) => [o[0] + X[0] * a + Y[0] * b + N[0] * n, o[1] + X[1] * a + Y[1] * b + N[1] * n, o[2] + X[2] * a + Y[2] * b + N[2] * n], Wn = (a, b, n) => { const v = [X[0] * a + Y[0] * b + N[0] * n, X[1] * a + Y[1] * b + N[1] * n, X[2] * a + Y[2] * b + N[2] * n], l = Math.hypot(...v) || 1; return v.map((q) => q / l); };
      const BASE = [0.24, 0.36, 0.15], MID = [0.4, 0.56, 0.22], TOP = [0.66, 0.76, 0.36], mix = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);
      const dome = (o, rr, hh, sd, la = 4, lo = 10) => { const P = [], Nn = [], Cc = []; for (let i = 0; i <= la; i++) { const ph = (i / la) * Math.PI / 2, cp = Math.cos(ph), sp = Math.sin(ph); const rowP = [], rowN = [], rowC = []; for (let j = 0; j < lo; j++) { const th = (j / lo) * 6.2832, bump = 1 + (i < la ? 0.13 * (Math.sin(th * 3 + sd * 5) * 0.5 + Math.sin(th * 5 + i * 1.7 + sd) * 0.5) * cp : 0), ca = Math.cos(th), sa = Math.sin(th);
          rowP.push(W(o, ca * cp * rr * bump, sa * cp * rr * bump, sp * hh - hh * 0.12)); rowN.push(Wn(ca * cp / rr, sa * cp / rr, sp / hh)); const t = Math.pow(sp, 0.8), col = t < 0.5 ? mix(BASE, MID, t * 2) : mix(MID, TOP, (t - 0.5) * 2); rowC.push(col.map((x) => x * (0.93 + 0.12 * R(sd * 31 + i * 13 + j)))); } P.push(rowP); Nn.push(rowN); Cc.push(rowC); }
        for (let i = 0; i < la; i++) for (let j = 0; j < lo; j++) { const j2 = (j + 1) % lo; this.triN(P[i][j], P[i][j2], P[i + 1][j2], Nn[i][j], Nn[i][j2], Nn[i + 1][j2], Cc[i][j], Cc[i][j2], Cc[i + 1][j2], MAT.moss); this.triN(P[i][j], P[i + 1][j2], P[i + 1][j], Nn[i][j], Nn[i + 1][j2], Nn[i + 1][j], Cc[i][j], Cc[i + 1][j2], Cc[i + 1][j], MAT.moss); } };
      dome(c, r, h, seed, 5, 12);
      const nsub = 2 + Math.floor(R(1) * 3); for (let k = 0; k < nsub; k++) { const a = R(k + 2) * 6.2832, d = r * (0.7 + R(k + 7) * 0.35), rr = r * (0.38 + R(k + 12) * 0.25); dome(W(c, Math.cos(a) * d, Math.sin(a) * d, -h * 0.05), rr, h * (0.45 + R(k + 17) * 0.3), seed + k + 1, 3, 8); }
      if (r > 0.35) { const ns = Math.min(7, Math.round(r * 6)); for (let k = 0; k < ns; k++) { const a = R(k + 30) * 6.2832, d = r * 0.6 * Math.sqrt(R(k + 40)), base = W(c, Math.cos(a) * d, Math.sin(a) * d, h * Math.sqrt(Math.max(0, 1 - (d / r) ** 2)) * 0.82), hh = h * (0.35 + R(k + 50) * 0.35) + 0.12, tip = W(base, (R(k + 60) - 0.5) * 0.06, (R(k + 70) - 0.5) * 0.06, hh);
          const sw0 = this.sway; this.sway = 0.4; this.stem(base, tip, 0.014, 0.01, '#b08a4a', MAT.flat); this.stem(tip, W(tip, 0.02, 0, 0.07), 0.028, 0.02, '#8a5a2a', MAT.flat); this.sway = sw0; } }
      return this; }
    // 一段圆的细茎（藤蔓、草茎）：五边形断面，两头粗细可以不同
    stem(a, b, r0, r1, col, mat = 2, nSide) { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(...d) || 1, t = d.map((x) => x / L), up = Math.abs(t[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0]; let x = [t[1] * up[2] - t[2] * up[1], t[2] * up[0] - t[0] * up[2], t[0] * up[1] - t[1] * up[0]]; const xl = Math.hypot(...x); x = x.map((v) => v / xl); const y = [t[1] * x[2] - t[2] * x[1], t[2] * x[0] - t[0] * x[2], t[0] * x[1] - t[1] * x[0]], n = nSide || (Math.max(r0, r1) > 0.25 ? 10 : Math.max(r0, r1) > 0.05 ? 7 : 4);
      const R = (p, r) => Array.from({ length: n }, (_, k) => { const q = (k / n) * 6.2832, c = Math.cos(q) * r, s2 = Math.sin(q) * r; return [p[0] + x[0] * c + y[0] * s2, p[1] + x[1] * c + y[1] * s2, p[2] + x[2] * c + y[2] * s2]; }), A = R(a, r0), B = R(b, r1);
      for (let k = 0; k < n; k++) { const j = (k + 1) % n; this.tri(A[k], A[j], B[j], col, mat); this.tri(A[k], B[j], B[k], col, mat); } return this; }
    // 一蓬叶子：n 片叶子贴在椭球面上，颜色深浅不一；里面垫一个暗色的芯，不会透
    foliage(u, v, z, r, rz, cols, n = 60, seed = 1, ls = 0.7) {
      // 大一点的树冠不是一个球：拆成几团（团和团之间有凹进去的缝），叶子按面积铺满，上面亮、下面和里面暗
      const R = (i) => { const x = Math.sin(seed * 91.7 + i * 47.3) * 43758.5; return x - Math.floor(x); };
      const big = Math.max(r, rz), nl = big > 1.3 ? Math.min(6, 2 + Math.floor(big * 0.9)) : 1, lobes = [];
      if (nl === 1) lobes.push([u, v, z, r, rz]);
      else { lobes.push([u, v, z + rz * 0.12, r * 0.62, rz * 0.62]); for (let k = 1; k < nl; k++) { const f = (k / (nl - 1)) * 6.2832 + R(k + 300) * 1.2, d = 0.42 + R(k + 310) * 0.18, hz = (R(k + 320) - 0.45) * 0.7; lobes.push([u + Math.cos(f) * r * d, v + Math.sin(f) * r * d, z + rz * hz, r * (0.48 + R(k + 330) * 0.16), rz * (0.5 + R(k + 340) * 0.16)]); } }
      const nf0 = this.nFn; this.nFn = (q) => { let best = null, bd = 1e9; for (const L of lobes) { const d = ((q[0] - L[0]) / L[3]) ** 2 + ((q[1] - L[1]) / L[3]) ** 2 + ((q[2] - L[2]) / L[4]) ** 2; if (d < bd) { bd = d; best = L; } } const x = (q[0] - best[0]) * MU / best[3], y = (q[1] - best[1]) * MU / best[3], zz = (q[2] - best[2]) * MZ / best[4] + 0.25, l = Math.hypot(x, y, zz) || 1; return [x / l, y / l, zz / l]; };
      const o = this.sway; this.sway = 0.5; for (const [a, b, c, rr, rzz] of lobes) this.blob(a, b, c, rr * 0.92, rzz * 0.92, C(cols[0]).map((x) => x * 0.82), 8, seed + a, 4, 7); this.sway = o;
      const inside = (q, skip) => lobes.some((L, k) => k !== skip && ((q[0] - L[0]) / (L[3] * 0.92)) ** 2 + ((q[1] - L[1]) / (L[3] * 0.92)) ** 2 + ((q[2] - L[2]) / (L[4] * 0.92)) ** 2 < 1);
      let id = 0;
      lobes.forEach(([a, b, c, rr, rzz], k) => {
        const area = 4.2 * Math.PI * Math.pow(rr * rr * rzz, 2 / 3), want = Math.round(Math.min(220, Math.max(nl === 1 ? n : n / nl, area / (ls * ls * 0.42))));
        for (let i = 0; i < want; i++, id++) {
          const t = Math.acos(1 - 1.8 * R(id)), f = R(id + 500) * 6.2832, kk = 0.9 + 0.2 * R(id + 900), q = [a + Math.sin(t) * Math.cos(f) * rr * kk, b + Math.sin(t) * Math.sin(f) * rr * kk, c + Math.cos(t) * rzz * kk];
          if (nl > 1 && inside(q, k)) continue;
          const up = Math.cos(t), sh = (0.88 + 0.14 * Math.max(0, up)) * (0.95 + 0.1 * R(id + 33)), /* 叶子之间的明暗差小一点：整团像一个柔软的球，不碎 */ ci = up > 0.45 && cols.length > 1 ? 1 + Math.floor(R(id + 77) * (cols.length - 1)) : Math.floor(R(id + 77) * cols.length);
          const col = C(cols[ci]).map((x) => Math.min(1, x * sh));
          this.leaf(q, f + (R(id + 5) - 0.5) * 1.2, 0.15 + (1 - t / 3.14) * 0.55, ls * (0.62 + 0.3 * R(id + 9)), col, 0.6 + 0.6 * R(id + 3));
        }
      });
      this.nFn = nf0; return this;
    }
    // 草丛：一撮细长的草叶
    tuft(u, v, z, h, n = 5, col = '#5aa64e', seed = 1) {
      const R = (i) => { const x = Math.sin(seed * 31.7 + i * 17.3) * 43758.5; return x - Math.floor(x); };
      const o = this.sway; this.sway = 1;
      for (let i = 0; i < n; i++) { const a = R(i) * 6.28, d = R(i + 9) * 0.35, w = 0.09, hh = h * (0.6 + 0.6 * R(i + 4)), bu = u + Math.cos(a) * d, bv = v + Math.sin(a) * d, lean = 0.25 * hh / 2.45; this.tri([bu - w, bv + w, z], [bu + w, bv - w, z], [bu + Math.cos(a) * lean, bv + Math.sin(a) * lean, z + hh], C(col).map((x) => x * (0.8 + 0.4 * R(i + 2))), 8); }
      this.sway = o; return this;
    }
    // 一朵花：茎 + 花瓣 + 花心
    flower(u, v, z, h, col, seed = 1) {
      const o = this.sway; this.sway = 0.8;
      this.tri([u - 0.05, v + 0.05, z], [u + 0.05, v - 0.05, z], [u, v, z + h], '#4c9a48', 8);
      for (let i = 0; i < 5; i++) this.leaf([u + Math.cos(i * 1.257 + seed) * 0.13, v + Math.sin(i * 1.257 + seed) * 0.13, z + h], i * 1.257 + seed, 0.5, 0.3, col, 0.8);
      this.box(u - 0.06, v - 0.06, z + h - 0.1, u + 0.06, v + 0.06, z + h + 0.25, '#ffd95a', 0); this.sway = o; return this;
    }
    // 爬藤：沿着一串点长，带叶子；drop>0 时每隔一段垂下一缕
    vine(pts, o = {}) {
      const R = (i) => { const x = Math.sin((o.seed || 1) * 51.7 + i * 27.3) * 43758.5; return x - Math.floor(x); }, cols = o.cols || ['#4c9a48', '#6fbf5a', '#3f8a44'], ls = o.ls || 0.5, sw0 = this.sway; let k = 0;
      for (let i = 1; i < pts.length; i++) {
        const A = pts[i - 1], B = pts[i], len = Math.hypot((B[0] - A[0]) * 2.45, (B[1] - A[1]) * 2.45, B[2] - A[2]), n = Math.max(1, Math.round(len / (o.gap || 1.1)));
        this.sway = 0.2; this.quad([A[0] - 0.05, A[1] + 0.05, A[2]], [A[0] + 0.05, A[1] - 0.05, A[2]], [B[0] + 0.05, B[1] - 0.05, B[2]], [B[0] - 0.05, B[1] + 0.05, B[2]], '#5a4a30', 0);
        for (let j = 0; j < n; j++, k++) {
          const t = (j + R(k)) / n, c = [A[0] + (B[0] - A[0]) * t + (R(k + 3) - 0.5) * 0.3, A[1] + (B[1] - A[1]) * t + (R(k + 5) - 0.5) * 0.3, A[2] + (B[2] - A[2]) * t + (R(k + 7) - 0.5) * 0.8];
          this.leaf(c, R(k + 11) * 6.28, 0.3 + R(k + 13) * 0.8, ls * (0.7 + 0.6 * R(k + 17)), C(cols[k % cols.length]).map((x) => x * (0.8 + 0.4 * R(k + 19))), 0.7);
          if (o.drop && R(k + 23) < 0.3) { const dl = o.drop * (0.4 + 0.8 * R(k + 29)); for (let q = 1; q * 1.2 < dl; q++) this.leaf([c[0] + (R(k + q) - 0.5) * 0.15, c[1] + (R(k + q + 40) - 0.5) * 0.15, c[2] - q * 1.2], R(k + q * 3) * 6.28, -0.6, ls * 0.8, C(cols[(k + q) % cols.length]).map((x) => x * (0.85 + 0.3 * R(k + q))), 1 + q * 0.25); if (o.bloom && R(k + 31) < 0.5) this.leaf([c[0], c[1], c[2] - dl], 0, -1.2, ls * 0.9, o.bloom, 1.4); }
        }
      }
      this.sway = sw0; return this;
    }
    tree(u, v, z, s, cols, seed = 1) {
      this.cyl(u, v, z, z + 9 * s, 0.42 * s, 0.26 * s, '#7a5236', 2, 7);
      this.blob(u, v, z + 15 * s, 2.5 * s, 7.5 * s, cols[0], 8, seed); this.blob(u - 1.2 * s, v + 0.9 * s, z + 12 * s, 1.7 * s, 5 * s, cols[1], 8, seed + 1); this.blob(u + 1.1 * s, v - 0.6 * s, z + 13.5 * s, 1.7 * s, 5 * s, cols[2] || cols[0], 8, seed + 2); this.blob(u + 0.3 * s, v + 0.5 * s, z + 20 * s, 1.5 * s, 4.5 * s, cols[2] || cols[1], 8, seed + 3);
      return this;
    }
    // 光滑的球（顶点法线朝外）：像素画里一团叶子、一块圆石头，光照会是一圈圈干净的明暗
    ball(u, v, z, r, rz, col, mat = 0, la = 6, lo = 12, bump = 0, seed = 1, top = false) {
      if (lo >= 8 && Math.max(r, rz) > 0.12) { const k = Math.max(r, rz) > 1 ? 2 : 1.6; la = Math.min(24, Math.round(la * k)); lo = Math.min(40, Math.round(lo * k)); } // 0.38：球面加密
      col = C(col); const P = [], N = [];
      for (let i = 0; i <= la; i++) for (let j = 0; j <= lo; j++) { const t = (i / la) * (top ? Math.PI / 2 : Math.PI), /* top：只画上半个（穹顶），不往下穿进屋里 */ f = (j / lo) * Math.PI * 2; const x = Math.sin(t) * Math.cos(f), y = Math.sin(t) * Math.sin(f), zz = Math.cos(t);
        // 起伏按球面位置连续计算；以前按网格下标随机，球顶会裂成一圈参差的尖片。
        const k = 1 + bump * (0.58 * Math.sin(seed * 1.7 + x * 3.2 + y * 2.1 + zz * 2.7) + 0.42 * Math.sin(seed * 2.3 - x * 2.6 + y * 3.4 - zz * 1.6));
        P.push([u + x * r * k, v + y * r * k, z + zz * rz * k]); let nx = x / (r * MU), ny = y / (r * MU), nz = zz / (rz * MZ); const l = Math.hypot(nx, ny, nz) || 1; N.push([nx / l, ny / l, nz / l]); }
      const W = lo + 1, put = (a) => { const q = P[a], n = N[a]; this.p.push(q[0] + this.ox, q[1] + this.oy, q[2] + this.oz); this.n.push(n[0], n[1], n[2]); this.c.push(col[0], col[1], col[2]); this.m.push(mat + 32 * this.pick); this.w.push(this.sway); };
      // 房间与家具的坐标变换通过 triN 叠加。直接写属性仅用于没有变换的网格。
      const send = this.triN === Mesh.prototype.triN
        ? (a,b,c)=>{put(a);put(b);put(c);}
        : (a,b,c)=>this.triN(P[a],P[b],P[c],N[a],N[b],N[c],col,col,col,mat);
      for (let i=0;i<la;i++) for (let j=0;j<lo;j++) {
        const a=i*W+j,b=a+1,c=a+W+1,d=a+W;
        // 去掉上下极点上两顶点相同的无效三角形。
        if (i!==0)send(a,b,c);
        if (top||i!==la-1)send(a,c,d);
      }
      return this;
    }
    pot(u, v, z, r, col, plant, seed = 1) { this.cyl(u, v, z, z + r * 4.2, r * 0.7, r, col || '#c8705a', 0, 8); if (plant) { const c = C(plant), green = c[1] >= c[0] && c[1] >= c[2], lf = green ? [plant, '#4e8a3e', '#7cbc5c'] : ['#3e7a3a', '#5aa64e', '#6aa858'];
        // 盆里是一丛叶子（不是一个绿球），花色的盆栽上面再开几朵花
        for (let i = 0; i < 9; i++) { const a = i * 2.4 + seed, t = 0.5 + (i % 3) * 0.35; this.leaf([u + Math.cos(a) * r * 0.5, v + Math.sin(a) * r * 0.5, z + r * (4.4 + t * 1.6)], a, 0.5 + t * 0.5, r * 1.5, lf[i % 3], 0.8); }
        this.foliage(u, v, z + r * 6.2, r * 1.0, r * 1.5, lf, 10, seed, r * 1.1);
        if (!green) for (let i = 0; i < 5; i++) { const a = i * 1.26 + seed * 0.7; this.ball(u + Math.cos(a) * r * 0.75, v + Math.sin(a) * r * 0.75, z + r * (7 + (i % 2)), r * 0.42, r * 0.36, plant, 0, 2, 5); } }
      return this; }
  }

  // ---------- 着色器 ----------
  const VS = `#version 300 es
  in vec3 aP; in vec3 aN; in vec3 aC; in float aM; in float aW;
  layout(location=5) in vec4 aPlace;
  layout(location=6) in vec4 aSpin;
  layout(location=7) in vec4 aDeform;
  layout(location=8) in vec2 aSpecies;
  layout(location=9) in vec3 aTint;
  uniform bool uSchool;
  uniform float uTime; uniform float uWind; uniform float uMir;
  uniform float uDoorSurface;
  uniform vec4 uLake;
  uniform float uCoast;
  uniform vec4 uView; uniform mat3 uL; uniform vec3 uLs; uniform vec3 uLo; uniform vec4 uCam; uniform vec2 uPit; uniform vec4 uFP; uniform vec4 uFP2;
  out vec3 vW; out vec3 vN; out vec3 vC; out float vM; out vec3 vS; out float vD;
  // 与 AQUA.put 等价的尾波、鳍摆、呼吸及法线修正；静态模板只上传一次。
  vec3 poseRotate(vec3 p) {
    float x=p.x*aSpin.z-p.z*aSpin.w;
    return vec3(x*aSpin.x-p.y*aSpin.y,x*aSpin.y+p.y*aSpin.x,p.x*aSpin.w+p.z*aSpin.z);
  }
  void main(){ vW=aP; vN=aN; vC=aC; vM=aM;
    if(uSchool){
      vec3 p=aP, n=aN;
      if(aDeform.x!=0.0 && p.x<.35){
        float back=.35-p.x, angle=aDeform.y-p.x*aDeform.z, amp=aDeform.x*2.4*back;
        p.y+=amp*back*sin(angle);
        n.x+=n.y*amp*(2.*sin(angle)+aDeform.z*back*cos(angle));
      }
      if(aSpecies.x!=0.0 && abs(p.y)>.3){
        p.z+=aSpecies.x*(abs(p.y)-.3);
        n.y-=n.z*sign(p.y)*aSpecies.x;
      }
      vec3 scale=vec3(1.-aDeform.w*.3,1.,1.+aDeform.w*(p.z>0.?1.:.3));
      vW=aPlace.xyz+poseRotate(p*scale)*aPlace.w*vec3(1.,1.,${MU/MZ});
      vN=normalize(poseRotate(n/scale));
      vM+=aSpecies.y;vC*=aTint;
    }
    // 水面以上将断面向外展开。潜入水下时保留礁盘断面，低于海面的岩缝后仍有水体。
    bool tide=uCoast>.5 && abs(aM-29.)<.1 && aW<=-19.;
    if(tide && uFP.w>.5){
      float off=-aW-32.;
      if(off>0. && uFP.z/${MZ}>=uLake.w){
        vW.xy+=normalize(aP.xy-uLake.xy)*off;
        vW.z=uLake.w;
      }
      vN=vec3(off,0.,1.);
    }
    vec3 m=vec3(vW.xy*${MU}, vW.z*${MZ}); vec3 l=(uL*m-uLo)*uLs; vS=vec3(l.xy,-l.z)*0.5+0.5;
    vec3 P=vW; if(aW>0.0){ float ph=uTime*(1.5+uWind)+aP.x*0.45+aP.y*0.33; float a=aW*(0.07+0.16*uWind); P.x+=sin(ph)*a; P.y+=cos(ph*0.83+1.3)*a*0.8; P.z+=sin(ph*1.31+aP.z*0.5)*a*1.2; }
    vec2 d=P.xy-uCam.zw, r=vec2(d.x*uCam.x-d.y*uCam.y, d.x*uCam.y+d.y*uCam.x)+uCam.zw; // 相机绕岛中心转
    vec2 d0=vW.xy-uCam.zw, r0=vec2(d0.x*uCam.x-d0.y*uCam.y, d0.x*uCam.y+d0.y*uCam.x)+uCam.zw; vD=r0.x+r0.y;
    float X=2.0*(r.x-r.y), Y=(r.x+r.y)*uPit.x-P.z*uPit.y;
    gl_Position=vec4(uMir*((X+uView.x)*uView.z-1.0), 1.0-(Y+uView.y)*uView.w, -(r0.x+r0.y+2.0*vW.z*uPit.x/max(uPit.y,0.3))/700.0, 1.0);
    // 第一人称：真正的透视相机（眼睛位置 uFP.xyz，朝向 uFP2.x 偏航 / uFP2.y 俯仰，uFP2.z 焦距，uFP2.w 宽高比）
    if(uFP.w>0.0){ vec3 m=vec3(P.xy*${MU}, P.z*${MZ})-uFP.xyz; float cy=cos(uFP2.x), sy=sin(uFP2.x), cp=cos(uFP2.y), sp=sin(uFP2.y);
      float rx=-m.x*sy+m.y*cy, fw=m.x*cy+m.y*sy, up=m.z; float u2=up*cp-fw*sp, f2=up*sp+fw*cp; float nr=0.25, fr=600.0;
      gl_Position=vec4(rx*uFP2.z/uFP2.w, u2*uFP2.z, (f2*(fr+nr)-2.0*fr*nr)/(fr-nr), f2); }
    // 推门的最后一步，门内景也能贴近眼睛。只为门洞平面豁免近裁面，避免全景深度精度下降。
    if(uDoorSurface>0.0 && abs(vM-uDoorSurface)<.25 && gl_Position.w>0.0)
      gl_Position.z=max(gl_Position.z,-gl_Position.w*.99999);
    // 叠在同一个平面上的两块（墙的断面和门框、地板和下层屋顶的积雪……）：按每块自带的先后号挪一丁点深度，谁在前面就固定了，不会两张面轮流抢着显示（闪烁）
    // 只消除重合面的深度争抢。旧偏移比门窗离墙的距离还大，导致近景门窗被后墙盖住。
    if(aW<0.0 && !tide){ if(uFP.w>0.0){ float st=max(0.000002, gl_Position.w*1.0e-7); gl_Position.z-=(-aW)*st; } else gl_Position.z-=(-aW)*0.7e-6*gl_Position.w; } }`;
  const VSS = `#version 300 es
  in vec3 aP; uniform mat3 uL; uniform vec3 uLs; uniform vec3 uLo;
  void main(){ vec3 m=vec3(aP.xy*${MU}, aP.z*${MZ}); vec3 s=(uL*m-uLo)*uLs; gl_Position=vec4(s.xy, -s.z, 1.0); }`;
  const FS = `#version 300 es
  precision highp float; precision highp sampler2DShadow; precision highp sampler3D;
  in vec3 vW; in vec3 vN; in vec3 vC; in float vM; in vec3 vS; in float vD;
  uniform bool uWetFrame;
  uniform highp sampler2D uThrough, uWaterDepth;
  uniform vec4 uFP2; uniform vec4 uPond; uniform float uDay; uniform vec3 uStone; uniform float uSnow;
  uniform float uSkyMist;
  uniform float uCoast;
  uniform sampler3D uVox; uniform vec3 uVoxO; uniform vec3 uVoxS; uniform float uVoxOn;
  float vd(vec3 p){ vec3 t=(p-uVoxO)/uVoxS; if(t.x<0.0||t.y<0.0||t.z<0.0||t.x>1.0||t.y>1.0||t.z>1.0) return 0.0; return texture(uVox,t).r; }
  uniform vec3 uVd; uniform sampler2DShadow uSh; uniform vec3 uSun; uniform vec3 uSunCol; uniform vec3 uSkyCol; uniform vec3 uGndCol;
  uniform highp sampler2D uCanopy; uniform bool uWetOutside;
  uniform vec4 uRLa[40]; uniform vec4 uRLb[40]; uniform vec2 uRLk[40]; uniform bool uSheltered, uHands, uGlass; uniform int uNRL; uniform float uLit; uniform float uTime; uniform float uCut; uniform float uPick; uniform float uH; uniform vec4 uPet[4]; uniform vec4 uPetZ[4]; uniform vec3 uRip[4]; uniform vec4 uLake; uniform vec3 uSkyTop; uniform vec3 uSkyBot; uniform float uRain; uniform float uInside; uniform float uShadow; uniform float uPost; uniform float uMode; uniform float uCel; uniform float uOcc; uniform float uGP; uniform vec4 uClip; uniform vec4 uClipS; uniform float uClipLo; uniform vec4 uFP;
  // 每个体块只遍历附近房间和灯，保留门槛、窗外的渐弱光。极端重叠格走完整列表。
  uniform highp usampler3D uCells;
  uniform vec4 uLamp[48];
  uniform int uLampN;
  uniform bool uWideLight;
  uniform bool uSchool;
  uniform float uWind;
  uniform bool uDepthOnly;
  uniform highp sampler2D uBeyond;
  uniform float uDoorSurface;
  uniform vec4 uPortPlane;
  uniform vec2 uDoorSize;
  uniform sampler2DShadow uShMove;
  uniform bool uReceive;
  uniform vec4 uFeet[12];
  uniform vec2 uFootAxis[12];
  uniform int uFootN;
  out vec4 o;
  vec3 roomLight(vec3 n, out bool indoor) {
    indoor=false;
    vec3 shine=vec3(0.);
    ivec3 p=ivec3(floor((vW+vec3(24.,24.,32.))/vec3(1.5,1.5,4.)));
    if(uNRL+uLampN==0||any(lessThan(p,ivec3(0)))||any(greaterThanEqual(p,ivec3(64,64,32))))return shine;
    p.x*=2;
    uvec4 ids=texelFetch(uCells,p,0);
    bool many=ids.x==255u;
    for(int j=0;j<88;j++){
      if(many && j>=uNRL+uLampN)break;
      if(!many && j==4)ids=texelFetch(uCells,p+ivec3(1,0,0),0);
      int i=many? (j<uNRL?j:40+j-uNRL) : int(ids[j&3])-1;
      if(i<0||(!many&&j>=8))break;
      if(i>=40){
        vec4 lamp=uLamp[i-40];
        vec3 d=(lamp.xyz-vW)*vec3(1.,1.,.408);
        bool wide=uWideLight && lamp.w>0.;
        float radius=lamp.w<0.?4.7:wide?6.65:4.1;
        float len=length(d);
        float fall=1.-smoothstep(.24,radius,len);
        float face=.32+.68*max(dot(n,d/max(len,.001)),0.);
        // 负值依次为水下冷光、月白、桃花。每段低两单位仍表示光强。
        vec3 rgb=lamp.w< -4.?vec3(1.,.435,.504):lamp.w< -2.?vec3(.536,.773,1.):lamp.w<0.?vec3(.18,.95,1.):vec3(1.,.638,.295);
        float flux=lamp.w< -4.?-lamp.w-4.:lamp.w< -2.?-lamp.w-2.:abs(lamp.w);
        // 门灯和路灯只能沿无遮挡的方向照射。靠近灯罩的采样留出余量，
        // 避免把自己的灯框当实墙。手部也从场景灯取得近处反光。
        float wall=0.;
        if(uVoxOn>.5 && len>.92 && fall>.0 && flux>.23){
          vec3 bias=.128*vec3(n.xy,n.z*2.45);
          vec3 origin=vW+bias, dp=lamp.xyz-origin;
          float a=vd(origin+dp*.225),b=vd(origin+dp*.477),c=vd(origin+dp*.711);
          wall=smoothstep(1.14,2.35,len)*smoothstep(.34,.92,max(a,max(b,c)));
        }
        float energy=flux*(1.-.91*wall);
        // 展开的室外灯罩向地面和周围工作台散射，最靠近灯芯仍保留颜色。
        float spread=wide?1.05+.57*uLit:1.;
        float diminish=wide?.119:.425;
        shine+=rgb*(energy*spread*face*fall/(1.+diminish*len*len));
      }else{
        vec4 a=uRLa[i],b=uRLb[i];vec2 d=vW.xy-a.xy;
        vec2 l=abs(vec2(d.x*a.z+d.y*a.w,-d.x*a.w+d.y*a.z))-b.xy;
        float edge=b.x<0.?length(d)+b.x:max(l.x,l.y);
        float level=max(b.z-vW.z,vW.z-b.w);
        indoor=indoor||(level<.3&&edge<.25);
        if(uRLk[i].x<.01||level>1.2||edge>1.3)continue;
        vec3 L=vec3(-d,(uRLk[i].y-vW.z)*.408);
        float dist=length(L);
        float face=.39+.61*max(dot(n,L/max(.001,dist)),0.);
        float gate=(1.-smoothstep(-.56,1.26,edge))*(1.-smoothstep(-.08,1.2,level));
        float power=(.5+.78/(1.+dist*dist*.064))*uRLk[i].x*gate;
        shine+=mix(vec3(1.,.84,.67),vec3(1.,.69,.37),uLit*.7)*power*face;
      }
    }
    return min(shine,vec3(1.45,1.21,1.1));
  }
  float h1(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
  // 四个格角一并用整数散列。sin(dot(...)) 在部分显卡上因乘加合并顺序不同，
  // 左格的右角和右格的左角会得到不同的值，尤其在低频沙地纹理上出现矩形接缝。
  #ifdef FIRST_VIEW
  uniform highp sampler2D uGrain;
  float ns(vec2 p){
    vec2 f=fract(p);
    return textureLod(uGrain,(p-f+f*f*(3.-2.*f)+.5)/1024.,0.).r;
  }
  #else
  float ns(vec2 p){
    highp uvec2 i=uvec2(ivec2(floor(p)));
    highp uint seed=i.x*1597334677u+i.y*3812015801u+2654435769u;
    highp uvec4 k=uvec4(seed)+uvec4(0u,1597334677u,3812015801u,1114383182u);
    k^=k>>16u;k*=2246822519u;k^=k>>13u;k*=3266489917u;k^=k>>16u;
    vec4 v=vec4(k>>8u)*(1./16777216.);
    vec2 f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(v.x,v.y,f.x),mix(v.z,v.w,f.x),f.y);
  }
  ${PP.TRACKS?.shader||''}
  #endif
  // 斜向挤压使霜缝间断分叉。不同深度的气泡随观察角产生微小视差。
  float iceSeed(vec2 p){
    highp uvec2 i=uvec2(ivec2(round(p*1024.)));
    highp uint k=i.x*1597334677u+i.y*3812015801u+2654435769u;
    k^=k>>16u;k*=2246822519u;k^=k>>13u;k*=3266489917u;k^=k>>16u;
    return float(k>>8u)*(1./16777216.);
  }
  vec2 cracks(vec2 p,float width,float rough){
    vec2 q=p+vec2(rough*.134,.109*ns(p*3.57));
    q+=.017*vec2(ns(p*18.31),ns(p*16.41+17.29));
    vec2 cell=floor(q);
    float a=4.,b=4.;
    for(int i=-1;i<=1;i++){
      for(int j=-1;j<=1;j++){
        vec2 k=cell+vec2(i,j);
        vec2 shift=.104+.792*vec2(iceSeed(k*1.31+3.),iceSeed(k.yx+11.3));
        vec2 dv=q-k-shift;
        float d=dot(dv,dv);
        b=min(b,max(a,d));
        a=min(a,d);
      }
    }
    float seam=sqrt(b)-sqrt(a);
    float aa=clamp(width,.002,.22);
    float cut=1.-smoothstep(.0,.0046+aa,seam);
    float edge=1.-smoothstep(.0,.010+aa,abs(seam-.014));
    return vec2(cut,edge)*(1.-smoothstep(.028,.137,aa));
  }
  float iceLens(vec2 p,float size){
    vec2 k=floor(p);
    float v=iceSeed(k+vec2(.53,.17));
    if(v<.58)return 0.;
    vec2 a=fract(p)-(.245+.51*vec2(iceSeed(k.yx+7.),iceSeed(k+12.)));
    vec2 b=(a-vec2(.147,-.072))*1.83;
    a=dot(a,a)>dot(b,b)?b:a;
    float d=length(a);
    float radius=.042+.081*v*v;
    float band=1.-smoothstep(.0,.024+.52*size,abs(d-radius));
    float soft=1.-smoothstep(.023,radius+size,d);
    return (band*(.45-.26*clamp(a.y/radius,-1.,1.))+.39*soft)*(1.-smoothstep(.031,.19,size));
  }
  // 铜荷灯与实际户外开关使用相同位置、色温和强度。拱桥遮挡另一侧的水。
  float quayGlints(vec3 eyeRay){
    if(uPond.z<=uPond.x||uLampN<2||vW.y<=mix(uPond.y,uPond.w,.58))return 0.;
    vec2 p=vW.xy;
    float phase=ns(vec2(p.x*4.56-uTime*.36,p.y*8.31+uTime*.48));
    float ripple=sin(23.1*p.y+uTime*1.36+phase*3.8);
    vec3 face=normalize(vec3((phase-.5)*.158+.021*sin(p.x*6.31+uTime),.047*ripple+(phase-.5)*.102,1.));
    vec3 ray=reflect(eyeRay,face);
    float shine=0.;
    for(int j=0;j<2;j++){
      vec4 lamp=uLamp[j];
      vec3 light=(lamp.xyz-vW)*vec3(1.,1.,${MZ}/${MU});
      float a=clamp(dot(ray,normalize(light)),0.,1.);
      float mask=smoothstep(.025,.78,lamp.w)*smoothstep(.42,1.28,light.z);
      float streak=pow(a,138.)*(.73+.27*ripple);
      shine+=mask*(streak+.28*pow(a,18.))*smoothstep(0.,.38,p.y-mix(uPond.y,uPond.w,.58));
    }
    return min(.95,shine);
  }
  // 潮线由同一组陆地三角面导出，俯视、贴水和转头时浪尖仍落在同一处沙上。
  // vN.x 是到外礁的有符号格距。外礁以外的海面与本帧实际天空和远岸叠合。
  vec4 seaInk(vec3 ray,vec3 wave,float c,float sw,float e,float crest,vec4 ink,float path){
    bool reef=uCoast<1.5;
    vec2 p=vW.xy;
    float t=uTime,edge=vN.x;
    float chart=max(0.,(.424-vC.r)/.042);
    float crossed=max(0.,dot(p-uLake.xy,ray.xy)/max(.1,length(p-uLake.xy)));
    float shoal=edge+crossed*min(path*.394,17.);
    float towards=smoothstep(-5.9,-.66,shoal)*(.78-.34*smoothstep(.39,.83,c))*smoothstep(.31,3.79,path);
    float beyond=mix(towards,1.,smoothstep(-1.74,-.046,edge));
    float sea=smoothstep(-5.65,5.2,edge),far=smoothstep(1.25,22.7,edge);
    float water=1.-exp(-.102*min(path,43.));
    float distanceV=length(p-uFP.xy/${MU});
    float cut=1.-smoothstep(.092,.64,length(fwidth(p)));
    // 贝砂偏暖，珊瑚礁的清水偏蓝。长水道降低透射，鱼、浅礁和投在水底的光仍能穿透。
    float deep=smoothstep(.22,6.6,chart);
    float heat=clamp((uSkyBot.r-uSkyBot.b)*1.85,0.,1.);
    float haze=clamp(.54*uRain+uSkyMist*14.,0.,.83);
    vec3 saline=mix(reef?vec3(.244,.817,.78):vec3(.282,.812,.73),
                    reef?vec3(.028,.513,.654):vec3(.031,.548,.649),deep);
    vec3 blue=mix(vec3(.048,.586,.706),vec3(.038,.444,.634),.62*sw+.38*e);
    blue=mix(blue,vec3(.032,.383,.608),smoothstep(3.,23.,edge));
    vec3 tint=mix(saline,blue,sea);
    tint=mix(tint,vec3(.072,.342,.409),.46*heat);
    tint=mix(tint,vec3(.203,.394,.472),haze);
    tint=mix(vec3(.012,.094,.164)+vec3(.016,.05,.071)*(1.-deep),tint,uDay);
    tint*=.946+.094*sw+.063*crest;
    float veil=smoothstep(.018,.39,chart);
    float seen=.242*water+.071*deep+.046;
    vec3 through=ink.rgb*mix(vec3(1.),vec3(.768,.983,1.02),veil);
    vec3 base=mix(through,tint,seen*veil);
    base=mix(base,tint,beyond);
    vec3 bounce=reflect(ray,wave),light=normalize(uSun);
    float look=clamp(.18+.826*bounce.z,0.,1.);
    vec3 sky=mix(uSkyBot,uSkyTop,look);
    float silver=mix(.881,.99,sw);
    float fres=.031+.626*pow(1.-c,4.36);
    float sheen=fres*mix(.49,1.,veil)*(1.-.44*sea);
    vec3 reflection=sky*silver;
    float beam=max(0.,dot(bounce,light));
    float lightDisk=pow(beam,123.);
    float glitter=(.68*lightDisk+.14*pow(beam,11.))*(.416+.854*crest);
    vec3 sun=uSunCol*glitter*(1.-.83*haze)*(.48+.52*uDay);
    // 两道潮水交替推进，涌线按深度与风向分叉。浪花在回卷中散开，没有白色描边。
    float aa=.36*fwidth(chart);
    float gust=dot(p,vec2(.54,.24))+1.61*sw;
    float lift=.5+.5*cos(gust+t*1.296+.61*e);
    float bar=.053+.147*lift+.057*(sw-.48);
    float froth=ns(p*vec2(6.45,4.23)+vec2(.066*t,-.112*t)+.381*crest);
    float lip=abs(chart-bar+.047*(e-.5)+.029*(froth-.5));
    float comb=1.-smoothstep(.004,.019+aa+.016*sw,lip);
    float wash=1.-smoothstep(.004,.24+.12*lift,lip);
    float lace=comb*(.34+.43*lift)*smoothstep(.17,.81,.657*froth+.343*sw);
    float foamlet=ns(p*14.79+vec2(.19*t,-.21*t));
    lace+=wash*smoothstep(.535,.835,froth*.56+e*.44)*smoothstep(.31,.652,foamlet)*.584;
    float eddy=1.-smoothstep(.039,.62,path);
    lace+=.26*eddy*veil*smoothstep(.33,.88,crest);
    // 迎风坡上的破浪先于浪尖起沫，多个窄浪头沿礁架外侧错开。
    float burst=ns(p*.327+vec2(.037*t+.429*sw,-.069*t-.287*e));
    float run=dot(p,vec2(.821,1.519))+t*1.32+sw*1.168+e*.817+burst*2.718+crest*.376;
    float line=abs(cos(run));
    float tip=(1.-smoothstep(.041,.374+.116*sw,line))*smoothstep(.368,.737,burst);
    float crestMask=tip*smoothstep(.382,.681,.381*crest+.384*froth+.235*foamlet)*(.386+.227*foamlet);
    float outside=smoothstep(-1.87,.61,edge)*(1.-smoothstep(3.38,10.14,edge));
    lace=lace*(1.-sea)+outside*crestMask;
    float foam=clamp(lace*(.53+.47*cut),0.,.92);
    vec3 white=mix(vec3(.137,.286,.401),vec3(.954,.995,.949),uDay);
    white=mix(white,uSkyBot,.137+.265*heat);
    vec3 col=mix(base,reflection,sheen)+sun;
    float glints=smoothstep(.747,.93,crest)*(.018+.035*uDay);
    col+=vec3(.46,.922,.917)*glints;
    col=mix(col,white,foam);
    float fog=(1.-exp(-max(0.,distanceV-6.)*(uSkyMist+.009*uRain)))*.659;
    col=mix(col,mix(uSkyBot,uSkyTop,.39),fog);
    float alpha=1.;
    if(!uWetFrame){
      // 低配、像素和门内视图：保留相同潮线，直接同已绘场景作透明混合。
      float trans=mix(.22*veil+.091*deep+.35*water,1.,beyond);
      float clear=(1.-trans)*(1.-sheen)*(1.-foam)*(1.-fog);
      alpha=1.-clear;
      vec3 premul=mix(tint*trans,reflection,sheen)+sun;
      premul=mix(premul,white,foam);
      col=mix(premul,mix(uSkyBot,uSkyTop,.39),fog)/max(.03,alpha);
    }
    float peak=max(col.r,max(col.g,col.b));
    if(peak>.869)col*=(.869+.127*(1.-exp(-7.87*(peak-.869))))/peak;
    return vec4(col,alpha*(1.-far));
  }
  // 与相机共用透视比例，波法线与岸边的观察角一起决定看见的水上范围。
  // 折射只读取当前帧未画水的颜色与深度，避免把前面的鱼、石头或岸边的手扭进水里。
  vec4 liquid(){
    vec3 ray=normalize(vec3(vW.xy*${MU},vW.z*${MZ})-uFP.xyz);
    bool below=uFP.z/${MZ}<uLake.w;
    float t=uTime,q=uPond.z>uPond.x?.65:1.;
    float drop=uCoast>.5?max(0.,uLake.w-vW.z):0.;
    vec2 P=vW.xy;
    if(drop>0.)P+=normalize(P-uLake.xy)*(drop*3.719);
    float sw=ns(P*.77+vec2(.11,-.125)*t),e=ns(P*1.9-sw+vec2(.25,.113)*t);
    vec2 ripple=.5*cos(dot(P,vec2(2.34,1.57))+t*.98+2.43*sw)*vec2(.89,.57)
      +.39*cos(dot(P,vec2(-1.34,3.214))-t*1.31+1.37*e)*vec2(-.39,.91)
      +.33*(e-.5)*vec2(1.,-.8);
    for(int i=0;i<4;i++){
      float age=t-uRip[i].z;
      if(age<0.||age>4.)continue;
      vec2 offset=P-uRip[i].xy;float d=length(offset);
      ripple+=offset/max(d,.01)*sin(d*7.5-age*9.)*exp(-.64*d-.74*age)*smoothstep(.0,.37,age*2.79-d+.48)*1.89;
    }
    if(uCoast>.5){
      float mini=ns(P*vec2(4.57,3.06)+vec2(-.31*t,.22*t))-.5;
      float swell=cos(dot(P,vec2(.74,1.08))+t*.783+1.88*sw);
      ripple=ripple*.777+vec2(.347,.646)*(.31*swell+.372*mini)+vec2(mini,-mini)*(.327+.229*uWind);
    }
    vec3 wave=normalize(vec3(ripple*.137*q,1.));
    float c=clamp(abs(dot(ray,wave)),0.,1.);
    float thickness=1.155*max(0.,(.424-vC.r)/.042)/max(.19,c);
    vec4 ink=vec4(0.);
    vec2 cameraR=vec2(-sin(uFP2.x),cos(uFP2.x));
    vec2 turn=vec2(dot(cameraR,ripple),dot(vec2(cameraR.y,-cameraR.x),ripple));
    if(uWetFrame){
      vec2 screen=vec2(textureSize(uThrough,0)),uv=gl_FragCoord.xy/screen;
      float across=texture(uWaterDepth,uv).r,nearZ=150./(600.-gl_FragCoord.z*599.75);
      thickness=max(0.,150./(600.-across*599.75)-nearZ);
      vec2 delta=turn*vec2(screen.y/screen.x,1.)*q*(below?.034:.019)*smoothstep(.2,4.7,thickness);
      vec2 refr=uv+delta;
      if(texture(uWaterDepth,refr).r<=gl_FragCoord.z+.00003)refr=uv;
      ink=texture(uThrough,refr);
    }
    float crest=ns(P*vec2(3.6,1.72)+ripple*.52-vec2(.17*t,.29*t));
    vec3 light=normalize(uSun);
    if(below){
      float windowK=smoothstep(.584,.741,c);
      vec3 sky=mix(uSkyBot,uSkyTop,c*.93);
      vec3 blue=mix(sky,ink.rgb,ink.a)*vec3(.76,1.,1.);
      float bead=.016+.028*crest;
      float thread=1.-smoothstep(bead,bead+.066,abs(e-sw));
      float rim=(1.-smoothstep(.007,.081,abs(.676-c)))*(.26+crest);
      vec3 underside=mix(vec3(.014,.124,.204),vec3(.119,.646,.719),uDay*.42+.38*sw*sw);
      underside*=.811+.25*e+.22*crest;
      underside+=vec3(.087,.31,.29)*thread*(.53+.47*c)*(.23+.77*uDay);
      if(uCoast>.5){
        // 水下仰望时，水面的折射窗随视角消失，水色向深处过渡。
        float shelf=smoothstep(-.91,.0,vN.x);
        windowK*=1.-shelf;
        rim*=1.-shelf;
        float detail=1.-smoothstep(.043,.347,length(fwidth(P)));
        float grain=ns(P*vec2(5.17,3.23)+ripple+vec2(-.184,.23)*t);
        float surf=smoothstep(.113,.932,.46*sw+.37*e+.17*crest);
        float lace=1.-smoothstep(.009,.093,abs(e-.477*sw-.523*crest-.247*(grain-.5)));
        underside=mix(vec3(.011,.185,.293),vec3(.148,.612,.687),surf);
        underside+=vec3(.121,.255,.267)*detail*(.697*lace+.19*thread+.119*grain);
        underside=mix(underside,vec3(.025,.219,.327),smoothstep(0.,2.3,drop));
        underside*=.354+.646*uDay;
      }
      vec3 col=mix(underside,blue,.84*windowK);
      col+=vec3(.38,.77,.73)*rim*(.092+.25*uDay);
      float glint=max(dot(refract(ray,-wave,1.333),light),0.);
      col+=vec3(1.,.93,.74)*pow(glint,31.)*uDay*.74;
      return vec4(col,uWetFrame?1.:1.-.68*windowK);
    }
    if(uCoast>.5)return seaInk(ray,wave,c,sw,e,crest,ink,thickness);
    vec3 bounce=reflect(ray,wave);
    vec3 sky=mix(uSkyBot,uSkyTop,clamp(.22+.91*bounce.z,0.,1.));
    vec3 reflected=sky*(.86+.19*crest)+uSunCol*(.85*pow(max(dot(bounce,light),0.),89.)+.14*pow(max(dot(bounce,light),0.),6.))*(1.-uLit);
    float path=1.-exp(-.047*min(thickness,32.));
    vec3 tint=mix(vC*.45, vC*.91+vec3(.034,.124,.141),uDay);
    vec3 pool=mix(ink.rgb*vec3(.914,1.01,1.044),tint,.112+.49*path);
    float fres=.073+.824*pow(1.-c,3.2);
    vec3 col=mix(pool,reflected,fres);
    float lace=(1.-smoothstep(.41,1.78,thickness))*smoothstep(.41,.73,e+.23*crest);
    if(uPond.z>uPond.x){
      float foam=ns(P*vec2(5.72,6.04)+turn*.42+t*.047);
      lace*=.15+.26*smoothstep(.394,.758,foam);
      col=mix(col,vec3(1.02,.71,.31),.744*quayGlints(ray));
    }
    col+=vec3(.37,.53,.51)*lace*(.16+.52*uDay);
    return vec4(col+vec3(.043,.088,.092)*smoothstep(.755,.914,crest),1.);
  }
  void main(){
    if(uPortPlane.w>0. && dot(uPortPlane.xy,vW.xy)>uPortPlane.z) discard;
    if(uCut>-1e5 && vD<uCut) discard;
    // 详细视图：只留一个房间（转了角度的房间按它自己的朝向裁），房间外面和上面的都不画
    if(uClipS.x>0.0){ vec2 d=vW.xy-uClip.xy; if(uClipS.w>0.0){ if(length(d)>uClipS.w) discard; } else { vec2 l=vec2(d.x*uClip.z+d.y*uClip.w, -d.x*uClip.w+d.y*uClip.z); if(abs(l.x)>uClipS.x || abs(l.y)>uClipS.y) discard; } if(vW.z>uClipS.z || vW.z<uClipLo) discard; }
    // 遮挡层：只留下“挡在宠物前面、比它脚高”的那部分（房子、树、栏杆……），叠在宠物上面——走到房子后面就真的被房子挡住，不会像站在屋顶上
    if(uOcc>0.5){ bool keep=false; for(int i=0;i<4;i++){ vec4 q=uPet[i]; if(q.z<=0.0) continue; float yy=uH-gl_FragCoord.y;
      if(abs(gl_FragCoord.x-q.x)<q.z*0.66 && yy>q.y-q.z*1.2 && yy<q.y+q.z*0.15 && vD>q.w+0.6 && vW.z>uPetZ[i].x+0.5) keep=true; }
      if(!keep) discard; }
    // 主岛全景也使用透光玻璃。先画室内的东西，再加入玻璃的天光和暖反射。
    { int mm=int(mod(vM+0.5,32.0)); bool gl5=(uFP.w>0.0||uGlass) && mm==5, lk=mm==29;
      if(gl5){ if(uPick>0.5 || uMode>0.5 || uGP<0.5) discard;
        bool iso=uFP.w<.5;
        vec3 view=iso?normalize(uVd):normalize(uFP.xyz-vec3(vW.xy*${MU},vW.z*${MZ}));
        vec3 normal=normalize(vN),ray=reflect(-view,normal);
        float fres=pow(1.0-clamp(abs(dot(view,normal)),0.0,1.0),3.0);
        vec3 pane=mix(uSkyBot,uSkyTop,smoothstep(-.25,.65,ray.z));
        float glint=pow(max(0.0,dot(ray,normalize(uSun))),65.0);
        pane+=vec3(1.,.88,.61)*glint*(1.-uLit);
        float a=.11+.37*fres+.1*uRain;
        if(iso){
          bool insideRoom;
          vec3 light=roomLight(normal,insideRoom);
          float warmth=clamp((light.r+.26)*uLit,0.,.8)*(1.-.78*abs(normal.z));
          pane=mix(pane*vec3(.87,.99,1.07),vec3(1.,.76,.38),warmth);
          a+=.16+.29*warmth;
        }
        o=vec4(pane,min(a,.9)); return; }
      // 湖水：第二遍才画，真半透明（看得见水底的古城）；点选时照样能点到水面（钓鱼）
      if(lk){ if(uMode>0.5 || (uPick<0.5 && uGP<0.5)) discard; } else if(uGP>0.5) discard; }
    if(uDepthOnly){o=vec4(0.);return;}
    if(int(mod(vM+.5,32.))==29){
      if(uCoast>.5 && uFP.w>.5 && vN.x>.0 && (uPick>.5||uMode>.5))discard;
      if(uGP>.5 && (uWetFrame||(uCoast>.5&&uFP.w>.5))){o=liquid();return;}
      if(uCoast>.5 && uFP.w<.5 && vN.z<.5){
        if(vN.z<-.5)discard;
        if(uGP>.5){
          float depth=uLake.w-vW.z;
          float grain=ns(vec2(vW.x+vW.y+depth*.072,.35*depth)+.036*uTime);
          vec3 side=mix(vec3(.117,.684,.689),vec3(.026,.218,.309),smoothstep(.04,5.28,depth));
          side*=.79+.29*grain;
          o=vec4(side*mix(.394,1.,uDay),.885);return;
        }
      }
    }
    if(uPick>0.5){ float id=floor(vM/32.0+0.01); o=vec4(mod(id,256.0)/255.0,floor(id/256.0)/255.0,0.0,1.0); return; }
    // 使用同一像素的视线，不能将整个透视画面缩小贴到四边形上。点击仍由原来的门处理。
    if(uDoorSurface>0. && abs(vM-uDoorSurface)<.25) {
      o=vec4(texture(uBeyond,gl_FragCoord.xy/uDoorSize).rgb,1.);return;
    }
    vec3 n=normalize(vN); vec3 V=normalize(uVd); if(uFP.w>0.0) V=normalize(uFP.xyz-vec3(vW.xy*${MU}, vW.z*${MZ})); if(dot(n,V)<0.0) n=-n;
    int m=int(mod(vM+0.5,32.0)); vec3 c=vC; float emis=0.0; bool lakeW=m==29; if(lakeW) m=10;
    // 古城的洞壁呈五瓣起伏。水下视线止于真实岩壁，拿池口的裁剪圆切它会在远处露出五扇干土色的窗。
    // 岛外的镜头也能低于池面。uFP 是等比空间，湖心和半径是格数。多留一格覆盖不规则内壁。
    bool belowPond=uPond.z>uPond.x && uFP.w>0.0 && uFP.z/${MZ}<uLake.w;
    bool submergedCity=belowPond && uFP.z/${MZ}>-27.0 && length(uFP.xy/${MU}-uLake.xy)<uLake.z+1.0;
    bool inWater=uLake.z>0.0 && !lakeW && vW.z<uLake.w-(uPond.z>uPond.x ? .02 : .05)
      && (belowPond ? submergedCity : length(vW.xy-uLake.xy)<uLake.z) && vW.z>-27.0;
    // 露在空中的岛底岩壁不属于水域；水下镜头仍能看到自然岩礁的水色。
    if(m==28 && (uFP.w<0.5 || uFP.z/${MZ}>uLake.w) && abs(n.z)<0.65) inWater=false;
    if(inWater&&(m==4||m==14))m=7;
    if(uCel>0.5){ if(m==1) m=21; else if(m==2) m=17; else if(m==3) m=16; else if(m==4) m=15; else if(m==7) m=18; else if(m==8) m=20; else if(m==14) m=23; }
    if(uMode>0.5){ float d=gl_FragCoord.z*255.0; float face=n.z>0.6?0.0:(abs(n.x)>abs(n.y)?1.0:2.0); if(n.z<-0.6) face=3.0; o=vec4(floor(d)/255.0, fract(d), (float(m)+32.0*face)/255.0, 1.0); return; }
    bool wall=abs(n.z)<0.5; float hc=(abs(n.x)>abs(n.y))?vW.y:vW.x; // 墙面上的水平坐标
    #ifdef FIRST_VIEW
    vec2 plane=wall?vec2(hc,vW.z*.408):vW.xy;
    float macro=ns(vec2(dot(vW.xy,vec2(.32,.096)),vW.y*.41+vW.z*.12));
    float grain=ns(plane*vec2(6.4,4.)+macro);
    if(m==4||m==7||m==14||m==15||m==18||m==19||m==23){
      float root=ns(plane*1.03+.12*grain);
      c*=.834+.12*root+.166*macro+.042*grain;
      c+=vec3(.023,.017,.005)*smoothstep(.67,.88,root);
    }else if(m==30||m==2||m==17||m==27){
      float cut=ns(plane*(m==30?vec2(6.,1.2):vec2(1.35,7.1))+.25*macro);
      c*=.805+.32*cut+.092*grain;
      if(m==2||m==17)c*=.72+.28*smoothstep(.0,.051,fract(plane.y*1.417));
    }else if(m==6||m==24){
      emis=m==6?.74+.26*uLit:.56;
    }else if(m==8||m==20||m==31){
      c*=mix(vec3(.802,.839,.948),vec3(1.09,1.085,.997),macro);
      c+=vec3(.1,.091,.057)*pow(1.-max(0.,dot(n,V)),3.);
    }else if(m==1||m==3||m==16||m==21||m==26){
      vec2 tile=plane*vec2(.829,1.48);tile.x+=.5*mod(floor(tile.y),2.);
      vec2 uv=abs(fract(tile)-.5);
      float joint=smoothstep(.43,.504,max(uv.x,uv.y));
      c*=(.887+.24*h1(floor(tile)))*(1.-joint*.237);
    }else if(m==10||m==22||m==25){
      float w=ns(plane*.59+vec2(.103,.019)*uTime);
      c=mix(c,mix(uSkyBot,uSkyTop,w),.25);c*=.89+.26*w;emis=.18;
    }else if(m==28||m==11||m==9||m==13)c*=.90+.078*macro+.128*grain;
    #else
    if(m==1){ // 瓦片：一排排错开的鱼鳞瓦
      float row=vW.z/2.1; float r=floor(row); float t=hc*1.25+mod(r,2.0)*0.5; float id=h1(vec2(floor(t),r));
      float fy=fract(row), fx=fract(t)-0.5; float edge=smoothstep(0.0,0.28,fy-0.42*fx*fx*4.0*0.35);
      c*=0.88+0.20*id; c=mix(c*0.68,c,edge); c*=1.0-0.10*smoothstep(0.38,0.5,abs(fx));
    } else if(m==30){ // 树皮。两组倾斜的纵纹绕着树干连续展开，暗缝旁只在朝光的一侧起一线亮边。
      vec2 p=vec2(dot(vW.xy,vec2(.793,.609)),vW.z*.408);
      vec2 r=vec2(dot(vW.xy,vec2(-.609,.793)),p.y);
      float coarse=ns(p*vec2(2.26,.64)+ns(r*vec2(1.67,.43))*.42);
      float turn=ns(r*vec2(3.14,.55)+vec2(3.29,coarse));
      float fold=ns(vec2(p.x*6.8+coarse*1.73,r.x*5.1+vW.z*.211+turn*.9));
      float stroke=(p.x+.59*r.x)*27.+(turn+coarse-.8)*4.24+vW.z*.178;
      float fade=1.-smoothstep(.81,3.45,fwidth(stroke));
      float crease=sin(stroke+sin(stroke*.37+turn));
      float crack=smoothstep(.66,.92,crease)*smoothstep(.34,.74,fold+turn*.11);
      float lip=smoothstep(.33,.76,crease)*(1.-smoothstep(.76,.96,crease));
      c*=mix(vec3(.68,.72,.83),vec3(1.25,1.2,1.1),turn*.48+coarse*.52);
      c*=1.+fade*(.061*lip-.272*crack+.026*sin(stroke*2.47));
      c+=vec3(.043,.032,.021)*fade*lip*smoothstep(.26,.68,turn);
    } else if(m==31){ // 苔藓：绒绒的，颜色一小块一小块深浅不一，边上迎着光有一层浅浅的绒光
      c*=0.84+0.28*ns(vec2(vW.x+vW.y*0.7, vW.z+vW.y)*2.6); c=mix(c, c*vec3(1.08,1.06,0.82), ns(vW.xy*0.7+vW.z*0.3)*0.5); c+=pow(1.0-max(dot(n,V),0.0),3.0)*vec3(0.1,0.13,0.04);
    } else if(m==2){ // 木板
      // Long grain bends around individual knots, with worn board edges.
      vec2 p=wall?vec2(hc*1.6,vW.z*.46):vec2(vW.x*.9,vW.y);
      float row=floor(p.x), along=p.y*.26+h1(vec2(row,3.0))*3.0;
      float id=h1(vec2(row,floor(along)));
      vec2 d=fract(vec2(p.x,along))-.5;
      vec2 knot=(d-vec2((id-.5)*.54,0.))*vec2(1.,2.65);
      float r=length(knot), weight=1.-smoothstep(.04,.38,r);
      float grain=d.x*37.+ns(p*vec2(2.,.64))*5.+weight*sin(r*21.)*2.;
      float fade=1.-smoothstep(.75,3.6,fwidth(grain));
      float seam=max(abs(d.x),abs(d.y)*1.04-.02);
      c*=.87+.22*id+fade*(.049*sin(grain)+.023*sin(2.*grain)-.18*weight);
      c*=1.-.32*smoothstep(.458,.502,seam);
      c+=vec3(.064,.044,.023)*smoothstep(.415,.456,d.x)*(1.-smoothstep(.456,.49,d.x));
    } else if(m==3){
      // Rounded dressed stone with light-catching lips and recessed mortar.
      float row=wall?vW.z/2.6:vW.y*.8;
      vec2 p=vec2((wall?hc:vW.x)*.72+mod(floor(row),2.)*.5,row);
      float id=h1(floor(p)), fleck=ns(p*5.1);
      vec2 d=fract(p)-.5, corner=max(abs(d)-.405,0.);
      float r=length(corner)+.024*(fleck-.5);
      float edge=smoothstep(.025,.077,r), mortar=smoothstep(.069,.094,r);
      float bevel=dot(d,vec2(-.43,wall?1.:-1.));
      c*=.91+.14*id+.084*(fleck-.5)+edge*(.36*bevel-.07);
      c=mix(c,c*vec3(.65,.69,.76),mortar);
    } else if(m==4){ // 草地用大块柔和色差衬托真正的花草，远处不铺一层亮噪点
      vec2 q=vW.xy;
      float tuft=ns(q*0.86), meadow=ns(q*0.19+tuft*0.32);
      float meadowMix=smoothstep(0.22,0.78,meadow*0.74+tuft*0.26);
      c*=mix(vec3(.74,.87,.98),vec3(1.17,1.11,.84),meadowMix);
      // 近景的笔触顺风倾斜，缩小时淡出，避免在远景闪动。
      vec2 brush=vec2(q.x*4.2-q.y*1.08,q.y*3.92+tuft);
      brush+=vec2(meadow*1.4+tuft*1.32,tuft*2.87);
      float fade=1.0-smoothstep(.16,.75,length(fwidth(brush)));
      vec2 cell=floor(brush),tip=fract(brush)-.5;
      float seed=h1(cell),alt=h1(cell+vec2(47.8,23.6));
      tip-=vec2(seed-.5,alt-.5)*.283;
      float curl=sin(uTime*1.02+q.x*.74+q.y*1.52)*uWind*.11;
      float turn=(alt-.5)*3.12+meadow*.62+curl;
      tip=mat2(cos(turn),sin(turn),-sin(turn),cos(turn))*tip;
      tip.x+=tip.y*tip.y*.55;
      float leaf=1.-smoothstep(.029,.115,abs(tip.x)+tip.y*tip.y*1.23);
      float blade=1.-smoothstep(.031,.085,abs(tip.x+.103-tip.y*.513)+tip.y*tip.y*1.42);
      float stroke=fade*(leaf+.59*blade)*smoothstep(.24,.67,alt+.51*tuft);
      c*=1.+stroke*(seed-.56)*.246;
      c+=vec3(.071,.061,.03)*stroke*smoothstep(.5,.96,seed)*(.8+tip.y);
      c*=.963+.087*ns(q*2.96+meadow*.77);
      c*=1.-.11*uRain;
    } else if(m==5){ // 玻璃：映着天；夜里透出屋里的灯光；从屋里看就是窗外的天
      float y=clamp(vW.z*0.02+0.3,0.0,1.0); vec3 sky=mix(uSkyBot,uSkyTop,y);
      float cl=smoothstep(0.55,0.75, ns(vec2(hc*0.35+uTime*0.05, vW.z*0.12))); sky=mix(sky, vec3(1.0), cl*0.7*(1.0-uLit*0.8));
      if(uInside>0.5){ c=sky; float st=h1(floor(vec2(hc*3.0,vW.z*1.2))); if(uLit>0.5 && st>0.97) c+=0.8; if(uRain>0.0){ float rr=fract(hc*4.0+vW.z*0.3+uTime*3.0*h1(vec2(floor(hc*4.0),1.0))); c=mix(c, vec3(0.85,0.9,1.0), step(0.93,rr)*uRain*0.5);} emis=1.0; }
      else { c=mix(c*0.75+sky*0.35, vec3(1.0,0.86,0.5), uLit*0.9); c+=0.25*smoothstep(0.75,1.0,fract((hc+vW.z*0.5)*0.35)); emis=uLit; }
    } else if(m==6){ emis=.74+.26*uLit; c*=.86+.14*max(dot(n,V),0.)+.024*sin(uTime*1.5+vW.x*3.0); // 灯：很慢很轻地呼吸，不再一闪一闪
    } else if(m==7){ // 土路、湖底和沙地不再共用整齐的瓦楞条纹
      // 按高程斜切的投影使陡峭冲沟的沙纹不被拉成竖线。
      vec2 q=inWater?vW.xy+vW.z*vec2(.16,-.117):vW.xy;
      float a=ns(q*.38), b=ns(q*2.1);
      c*=mix(vec3(.86,.81,.78),vec3(1.09,1.08,1.05),a*.7+b*.3);
      float wave=dot(q,vec2(1.72,6.5))+a*8.0+b*.65;
      float ridge=smoothstep(.52,.99,sin(wave));
      float sand=smoothstep(.55,.84,vC.r)*smoothstep(.4,.67,vC.g);
      c*=1.0+(ridge-.32)*(inWater?.073:.051)*sand*(1.0-smoothstep(.55,2.7,fwidth(wave)));
      if(!inWater){
        // 近处有风筛过的碎砂和少量石英。干湿边沿水位起伏，室内外土壤不长满砂纹。
        float dd=length(fwidth(q));
        float shingle=smoothstep(.61,.87,vC.r)*smoothstep(.415,.65,vC.g)*smoothstep(.52,.91,n.z);
        float fine=(1.-smoothstep(.019,.069,dd))*shingle;
        float rain=uRain*(.09+.13*smoothstep(.4,.75,a));
        c*=1.-rain;
        if(fine>.0){
          vec2 grain=q*vec2(22.41,19.3)+b*2.31;
          float spray=ns(grain), quartz=ns(grain*2.149+7.1);
          float wind=ns(q*vec2(1.22,2.71)+a*2.32);
          float vein=wave*1.851-a*4.2+wind*3.14;
          float band=cos(vein)+.42*cos(vein*2.+1.05);
          float gleam=smoothstep(.72,.965,quartz)*smoothstep(.34,.88,spray);
          float point=1.-smoothstep(.009,.033,dd);
          float dark=.13*smoothstep(.18,.74,wind)*(1.-smoothstep(.016,.133,spray));
          c*=1.+fine*(.032*band*smoothstep(.23,.83,wind)+.091*(spray-.5)-dark+.105*(quartz-.5)*point);
          c+=vec3(.229,.189,.138)*gleam*(1.-uRain)*point*fine;
        }
        if(uLake.z>.0&&length(vW.xy-uLake.xy)<uLake.z&&shingle>.0){
          float lip=vW.z-uLake.w+.141*(a-.5)+.06*(b-.5);
          if(uCoast>.5){
            float surge=sin(uTime*1.296+dot(q,vec2(.54,.24))+1.61*a);
            lip+=.046*surge-.038*b;
          }
          float wet=(1.-smoothstep(.035,.52,lip))*shingle;
          float rim=smoothstep(.04,.11,lip)*(1.-smoothstep(.11,.22,lip));
          c*=mix(vec3(1.),vec3(.869,.819,.784),wet);
          c+=wet*(.042*rim+vec3(.04,.073,.074)*pow(1.-max(0.,dot(n,V)),3.));
        }
      }else{
        // 沿水流分级沉积的浅色沙脊、细粒和被碎贝阻挡的背流暗痕。向远处按像素宽度淡出。
        float depth=uLake.w-vW.z;
        if(uCoast>.5)c*=mix(vec3(.882,.835,.812),vec3(1.),smoothstep(.05,.51,depth));
        float loose=smoothstep(.53,.957,n.z)*smoothstep(.08,1.35,depth);
        float bar=dot(q,vec2(4.56,-8.83))+a*6.87+b*.529+sin(q.x*2.13+q.y*.65)*.74;
        float furrow=(sin(bar)+.361*sin(bar*2.03+1.57))*loose;
        float ripple=1.-smoothstep(.79,3.01,fwidth(bar));
        float wedge=ns(q*vec2(1.4,.66)+b*.43)*.77+.23*a;
        float fleck=ns(q*14.2+3.*b),grit=ns(q*39.3+vec2(17.5,4.6));
        float fine=1.-smoothstep(.4,1.8,length(fwidth(q))*27.4);
        vec3 sediment=mix(vec3(.244,.477,.421),vec3(.91,.81,.567),smoothstep(.135,.81,wedge));
        c=mix(c,sediment,loose*.53);
        c*=.968+.043*(fleck-.5)+loose*(.026+.093*(fleck-.5)+.113*furrow*ripple+.107*(grit-.5)*fine);
        c+=vec3(.34,.29,.216)*smoothstep(.81,.95,grit)*fine*smoothstep(.33,.82,fleck)*loose;
      }
    } else if(m==8){ // 叶片。受光边缘偏黄绿，下面反射天色，暗部保留冷色。
      vec2 p=vec2(vW.x*.84+vW.y*.41,vW.z*.43-vW.y*.86+vW.x*.26);
      float a=ns(p*.82), b=ns(p*2.53+a), tip=ns(p*6.+b);
      float canopy=smoothstep(.21,.77,a*.53+b*.33+tip*.14);
      c*=mix(vec3(.73,.84,1.01),vec3(1.23,1.11,.81),canopy);
      c+=vec3(.087,.071,.032)*smoothstep(.57,.87,tip)*max(.08,n.z)*(1.0-uRain);
      c+=vec3(.038,.05,.065)*smoothstep(.61,.91,b)*clamp(.7-n.z,0.,1.);
    } else if(m==9){ vec2 lime=vec2(hc,vW.z*.41);
      float tint=ns(lime*1.23)*.65+ns(lime*5.8)*.35;
      c*=mix(vec3(.85,.87,.93),vec3(1.09,1.04,.99),tint);
      c*=.89+.11*smoothstep(0.,5.,mod(vW.z,40.));
    } else if(m==10){ // 水：两层交错的波纹 + 焦散亮线 + 映着天 + 一圈圈涟漪；竖着的面是往下流的水帘
      vec2 q=vW.xy; float t=uTime;
      if(wall){ float s1=ns(vec2(hc*3.2, vW.z*0.45+t*3.4)), s2=ns(vec2(hc*7.0+3.0, vW.z*0.8+t*5.0)); c=mix(c*0.85, vec3(1.0), smoothstep(0.5,0.85,s1)*0.65+smoothstep(0.7,0.95,s2)*0.4); emis=0.35; }
      else { float w1=sin(q.x*2.1+q.y*1.3+t*1.4+ns(q*0.9+t*0.2)*3.0), w2=sin(-q.x*1.2+q.y*2.6-t*1.1+ns(q*1.3-t*0.15)*3.0), h=w1*0.5+w2*0.5;
        for(int i=0;i<4;i++){ float age=t-uRip[i].z; if(age<0.0||age>4.0) continue; float d=length(q-uRip[i].xy); h+=sin(d*6.0-age*7.5)*exp(-d*0.8)*exp(-age*0.9)*1.6*smoothstep(0.0,0.4,age*2.5-d+0.4); }
        vec3 deep=c*vec3(0.67,0.82,0.9), sh=c*1.03+vec3(0.025,0.055,0.06); c=mix(deep,sh,smoothstep(-0.7,0.9,h)); c+=0.10*pow(clamp(1.0-abs(h),0.0,1.0),7.0);
        c=mix(c, mix(uSkyBot,uSkyTop,0.6), 0.18);
        // 原神那种水：斜着看映着天（越平着看越像镜子），对着太阳有一片柔和的亮光在波纹上碎开
        { float a1=q.x*2.1+q.y*1.3+t*1.4, a2=-q.x*1.2+q.y*2.6-t*1.1; vec2 dh=0.5*cos(a1)*vec2(2.1,1.3)+0.5*cos(a2)*vec2(-1.2,2.6); vec3 Nw=normalize(vec3(-dh*0.07,1.0));
          vec3 Pw=vec3(vW.xy*${MU}, vW.z*${MZ}); vec3 Vv=uFP.w>0.0? normalize(uFP.xyz-Pw) : normalize(uVd); if(Vv.z<0.0) Vv=-Vv;
          float frs=pow(1.0-clamp(Vv.z,0.0,1.0),4.0); c=mix(c, mix(uSkyBot,uSkyTop,0.35)*1.05, frs*0.55);
          vec3 Ls=normalize(uSun); float sp=pow(max(dot(reflect(-Ls,Nw),Vv),0.0),48.0); c+=uSunCol*sp*0.55*(1.0-uLit)*(1.0-uInside); }
        emis=0.25; }
    } else if(m==11){ // 亚麻经纬线。近看有交错的织纹和散光，远看保留大色块。
      vec2 p=wall?vec2(hc,vW.z*.41):vW.xy;
      vec2 weave=p*116.;
      float fade=1.-smoothstep(.95,4.15,max(fwidth(weave.x),fwidth(weave.y)));
      vec2 stitch=sin(weave);
      c*=1.+fade*(.041*(stitch.x+stitch.y)+.022*sin(weave.x*.51+weave.y*.5));
      c*=.951+.077*ns(p*vec2(4.2,2.3))+.023*ns(p*vec2(21.,11.));
      c+=vec3(.087,.080,.068)*pow(1.-clamp(dot(n,V),0.,1.),2.4);
    } else if(m==12){ // 金属反射沿曲面连续，细微拉丝只在视点靠近时显示。
      float y=dot(vW.xy,vec2(.84,.42))+.144*vW.z;
      float line=vW.z*30.+.4*sin(y*20.);
      float streak=(1.-smoothstep(.8,3.7,fwidth(line)))*(.023*sin(line)+.012*sin(3.*line));
      c*=.935+.121*ns(vec2(y*.66,vW.z*.61))+streak;
    } else if(m==13){ // 墙纸：很淡的细竖条纹，菱形错开排着的小碎花（五瓣），远了就淡成底色
      float sl=abs(fract(hc*1.1)-0.5); c*=0.975+0.035*smoothstep(0.44,0.5,sl);
      vec2 g=vec2(hc*0.55, vW.z*0.26); vec2 ce=floor(g); vec2 fr=fract(g)-0.5; if(mod(ce.y,2.0)>0.5){ fr=fract(g+vec2(0.5,0.0))-0.5; }
      float d=length(fr*vec2(1.0,1.25)), ang=atan(fr.y,fr.x), pet=0.085+0.035*cos(ang*5.0);
      float fl=1.0-smoothstep(pet-0.012,pet+0.012,d); float cen=1.0-smoothstep(0.022,0.034,d);
      c=mix(c, c*vec3(0.84,0.88,0.93), fl*0.55); c=mix(c, c*vec3(1.05,0.92,0.78), cen*0.5);
    } else if(m==14){
      // 冬季顺风起伏的薄雪，近处可辨结晶，远景回到手绘色块。
      vec2 frost=vW.xy+vW.z*vec2(.097,-.113);
      float drift=ns(frost*.36);
      float windward=dot(frost,vec2(.57,-1.07));
      float dune=ns(vec2(dot(frost,vec2(.46,.274)),windward*1.4+drift));
      float fold=windward*11.+4.3*dune+drift*4.5;
      float ridge=smoothstep(.34,.87,dune)*(1.-smoothstep(.32,2.54,fwidth(fold)));
      float tint=smoothstep(.115,.885,.724*drift+.276*dune);
      c*=mix(vec3(.781,.873,1.028),vec3(1.068,1.034,.975),tint);
      c+=vec3(.036,.031,.022)*ridge*sin(fold);
      float resolve=1.-smoothstep(.55,1.73,length(fwidth(frost))*31.);
      if(resolve>.0){
        float crystal=ns(frost*32.3+drift);
        float shine=smoothstep(.76,.94,crystal)*smoothstep(.4,.96,dot(n,normalize(uSun)+.38*V));
        c+=resolve*((crystal-.5)*.047+vec3(.202,.215,.262)*shine*(1.-uLit));
      }
    } else if(m==15){ // 像素草地：一大块一大块深浅绿，零星亮草叶、暗点
      vec2 q=vW.xy; float a=ns(q*0.21+3.0)*0.65+ns(q*0.55)*0.35; c*= a>0.6?1.13:(a>0.42?1.0:0.86);
      if(wall){ c=c*0.9; } else { vec2 g=floor(q*1.4); float f=h1(g); if(f>0.95) c*=1.25; else if(f<0.04) c*=0.78; }
    } else if(m==28 && uCel<.5){ // 岩壁的纹理在下方按坡度混合
      c*=.983;
    } else if(m==16||m==28){ // 像素风石墙 / 岩壁
      if(wall){ float rh=m==16?3.2:4.4, row=vW.z/rh; float r=floor(row); float t=hc/(m==16?1.7:2.6)+h1(vec2(r,9.0))*0.7; float id=h1(vec2(floor(t),r)); c*=0.8+0.3*id;
        float e=max(step(0.84,fract(t)), step(0.8,fract(row))); c=mix(c,c*0.58,e); if(fract(row)<0.18 && e<0.5) c*=1.1; if(id>0.88) c=mix(c,vec3(0.38,0.52,0.36),0.45); }
      else { vec2 q=vW.xy/(m==16?1.9:2.6); float o2=mod(floor(q.y),2.0)*0.5; vec2 qi=floor(vec2(q.x+o2,q.y)); float id=h1(qi); c*=0.86+0.22*id; vec2 f=fract(vec2(q.x+o2,q.y)); if(f.x>0.86||f.y>0.86) c*=0.7; }
    } else if(m==17){ // 木板：一条条，接缝暗，每条深浅不一
      float t=wall? hc/0.9 : vW.x/0.9; float r=floor(t); float id=h1(vec2(r,floor((wall?vW.z:vW.y)/7.0+h1(vec2(r,2.0))*3.0))); c*=0.86+0.22*id; if(fract(t)>0.8) c*=0.66; if(h1(vec2(r,floor((wall?vW.z:vW.y)*0.9)))>0.97) c*=0.75;
    } else if(m==18){ vec2 q=vW.xy; float a=ns(q*0.3); c*= a>0.55?1.07:0.93; float f=h1(floor(q*1.6)); if(f>0.95) c*=1.2; else if(f<0.05) c*=0.75; if(wall) c*=0.92;
    } else if(m==19){ vec2 q=vW.xy; float w=sin(q.x*0.9+q.y*0.35+ns(q*0.2)*4.0); c*= w>0.75?1.08:(w<-0.8?0.9:1.0); if(h1(floor(q*1.6))>0.97) c*=0.85;
    } else if(m==20){ // 像素树叶：上亮下暗，两三档，带亮点
      float a=ns(vW.xy*0.7+vW.z*0.2); c*= a>0.62?1.14:(a>0.38?1.0:0.84); float f=h1(floor(vec2(vW.x*1.3+vW.z*0.4, vW.y*1.3))); if(f>0.93 && n.z>0.0) c*=1.25;
    } else if(m==21){ // 屋瓦：一排排，每排下沿暗一条
      float row=vW.z/1.9; float r=floor(row); float t=hc/1.1+mod(r,2.0)*0.5; float id=h1(vec2(floor(t),r)); c*=0.88+0.2*id; if(fract(row)<0.22) c*=0.68; else if(fract(t)>0.86) c*=0.82; if(id>0.92) c=mix(c,vec3(0.4,0.55,0.35),0.35);
    } else if(m==22){ // 像素水：深浅两档 + 一道道亮线
      vec2 q=vW.xy; float w=sin(q.x*0.7+q.y*0.5+ns(q*0.25)*5.0); c*= w>0.82?1.25:(w>0.2?1.06:0.94); emis=0.2;
      if(wall){ float s1=fract(hc*0.6+h1(vec2(floor(hc*0.8),1.0))*3.0-vW.z*0.05); c=mix(c*0.95,vec3(0.9,0.97,1.0),step(0.86,s1)*0.7); emis=0.4; }
    } else if(m==23){ float a=ns(vW.xy*0.3); c*= a>0.6?1.0:0.95; if(wall) c*=0.9; if(h1(floor(vW.xy*1.5))>0.97) c=vec3(1.0);
    } else if(m==24){ emis=0.55; c*= n.z>0.5?1.2:(abs(n.x)>abs(n.y)?1.0:0.8);
    } else if(m==25){
      vec2 wind=mat2(.87,.492,-.492,.87)*vW.xy+vW.z*vec2(.329,-.23);
      float ice=ns(wind*.415+1.3);
      float gust=ns(wind*vec2(.73,1.47)+ice*1.45);
      float dd=length(fwidth(wind));
      float resolution=1.-smoothstep(.024,.116,dd);
      float frost=smoothstep(.419,.755,.57*ice+.43*gust);
      bool frozen=uLake.z>.1&&n.z>.982&&abs(vW.z-uLake.w)<.005;
      if(frozen){
        float deep=1.-smoothstep(.38,.917,c.r);
        vec2 shift=V.xy/(1.+max(.0,V.z));
        float silt=ns(wind*1.74-shift*.52+gust*1.59);
        c*=.905+.092*gust+.087*silt;
        c=mix(c,vec3(.40,.743,.814),deep*smoothstep(.46,.91,ice)*.57);
        c=mix(c,vec3(.892,.954,.975),clamp(.39*frost+.35*(1.-deep),0.,.62));
        if(uCel<.5&&resolution>.0){
          float grain=ns(wind*21.);
          float travel=ns(wind*vec2(.924,1.56)+.3*gust);
          vec2 vein=cracks(wind*vec2(.309,.482)+.072*ice,dd*.392,gust);
          float fault=abs(fract(3.82*wind.y-.43*wind.x+travel*1.31)-.5);
          float h=1.-smoothstep(.005,.026+1.7*dd,fault);
          float split=h*smoothstep(.51,.71,travel)*smoothstep(.45,.84,gust);
          float density=(.063+.83*smoothstep(.28,.692,travel))*(.42+.49*smoothstep(.07,.67,ice))*(.3+.7*deep);
          c*=1.-vein.y*density*.113;
          c+=vec3(.331,.365,.325)*(vein.x*density+.354*split);
          float air=iceLens(wind*2.46-shift*.323,dd*2.46);
          air+=.64*iceLens(wind.yx*4.39-shift.yx*.614+3.37,dd*4.39);
          c+=vec3(.371,.411,.388)*air*deep*(.36+.64*gust);
          float grit=.082*(grain-.5)+.096*smoothstep(.689,.94,grain)*silt;
          c+=grit*(.24+.76*frost)*resolution;
        }
        float rim=pow(1.-clamp(dot(V,n),0.,1.),3.);
        c=mix(c,vec3(.701,.836,.912),rim*.54);
        emis=.079;
      }else{
        float vein=abs(sin(wind.x*1.97+wind.y*.782+gust*3.17));
        c*=.884+.135*ice+.057*gust;
        c=mix(c,vec3(.88,.95,.97),smoothstep(.97,.999,vein)*.129*resolution);
        emis=.043;
      }
    } else if(m==26){ // 砖：小块红砖
      float row= wall? vW.z/1.6 : vW.y/0.8; float r=floor(row); float t=(wall?hc:vW.x)/1.4+mod(r,2.0)*0.5; float id=h1(vec2(floor(t),r)); c*=0.84+0.24*id; if(fract(t)>0.85||fract(row)>0.8) c=mix(c,vec3(0.78,0.74,0.66)*c.r*1.3,0.55);
    } else if(m==27){ // 茅草
      float t=wall? hc*1.6 : (vW.x+vW.y)*1.2; c*=0.88+0.22*h1(vec2(floor(t),floor(vW.z/2.5))); if(fract(vW.z/2.5)<0.25) c*=0.75; }
    #endif
    // 第一人称：离得远、一个像素盖住好几格花纹时，花纹（草点、木板缝、石缝、墙纸点……）慢慢淡成底色，不在像素间跳来跳去闪
    if(m!=5 && m!=6 && m!=10){ float wpp=max(length(dFdx(vW)),length(dFdy(vW))); c=mix(c, vC*0.98, smoothstep(0.18,0.6,wpp)); }
    // 水下。大面斑驳与细小沉积分别取样；磨蚀和水藻只附着在浸没的建筑硬面上。
    // 文脉连续的节理。坐标取自世界，浅坡积沙，朝上坡面蓄苔。
    // 两种纹理按真实坡度混合，低密度地形也不会在整格处变材质。
    #ifndef FIRST_VIEW
    if(uCel<.5 && (m==7||m==4||m==14||m==28)){
      float rock=m==28?1.:1.-smoothstep(.56,.92,abs(n.z));
      if(rock>.001){
        vec2 q=vec2(vW.x*.771+vW.y*.53+.159*vW.z,vW.y*.54-vW.z*.508-vW.x*.264);
        float body=ns(q*.453),wash=ns(q*1.503+body*1.314);
        vec2 skew=q+vec2(wash*.139+body*.614,body*.28-wash*.087);
        float sand=ns(skew*6.121),salt=ns(skew*19.771);
        float strata=vW.z*2.26+dot(vW.xy,vec2(.82,-.64))+body*5.65+wash*1.527+sand*.271;
        float layer=fract(strata*.161);
        float slice=1.-smoothstep(.08,.183,abs(layer-.41));
        float crack=1.-smoothstep(.006,.044,abs(layer-.353));
        float fine=1.-smoothstep(.27,1.,length(fwidth(q))*8.);
        float wide=1.-smoothstep(.63,2.34,fwidth(strata));
        vec3 mineral=mix(vec3(.61,.679,.74),vec3(1.245,1.104,.909),body*.76+wash*.24);
        float fracture=smoothstep(.31,.66,body*.58+.42*wash);
        float ridges=1.+(slice*.071-crack*.179)*wide*fracture*(inWater?.61:1.)+(.144*sand+.063*salt-.105)*fine;
        if(m==28){
          c*=mix(vec3(1.),mineral,.66)*ridges;
        }else{
          vec3 stone=mix(c,vec3(.436,.418,.41),inWater?.28:.49);
          c=mix(c,stone*mineral*ridges,rock*.871);
        }
        float lichen=smoothstep(.61,.77,body*.24+wash*.46+sand*.18+.12*max(0.,n.z));
        if(uSnow<.5||inWater)c=mix(c,c*vec3(.69,1.009,.84),lichen*rock);
      }
    }
    if(inWater){
      float depth=uLake.w-vW.z;
      if(uPond.z>uPond.x&&!uSchool&&!uHands&&
         (m==1||m==2||m==3||m==9||m==12||m==16||m==17||m==21||m==26||m==28||m==30)){
        vec2 p=wall?vec2(hc+dot(n.xy,vec2(7.4,-1.65)),vW.z*.43):vW.xy+vW.z*.13;
        float zone=ns(p*.605+vec2(2.1,15.23));
        float pool=ns(p*vec2(1.34,wall?.75:1.69)+vec2(zone,.87));
        float erode=ns(p*5.12+pool*1.6);
        float barnacle=ns(p*21.6+zone*6.);
        float patina=.36*zone+.32*pool+.23*erode+.09*barnacle;
        float low=smoothstep(13.,23.,depth);
        float tide=smoothstep(.44,.72,patina+.065*low);
        float veil=smoothstep(.58,.704,patina+.066*max(n.z,0.)+.04*low);
        vec3 weeds=mix(vec3(.075,.29,.255),vec3(.59,.68,.31),erode*.78+.22*zone);
        vec3 biofilm=mix(c*vec3(.44,.81,.78),weeds,.59);
        c=mix(c,biofilm,tide*.74);
        c=mix(c,weeds*mix(.79,1.13,barnacle),veil*.52);
        c+=vec3(.16,.15,.13)*smoothstep(.71,.94,barnacle)*tide;
        float silt=max(0.,n.z)*smoothstep(.325,.747,1.-pool*.63-zone*.37);
        c=mix(c,vec3(.68,.684,.545),silt*low*.29);
      }
      vec2 q=vW.xy*1.2+vW.z*vec2(.067,-.12);
      float t=uTime*.31;
      vec2 lens=vec2(ns(q*.73+vec2(.09*t,-.5*t)),ns(q*.69+vec2(t*.45,5.3)));
      vec2 r=q+lens*1.275;
      float a=ns(r*1.07+vec2(t*.535,t*.669)),b=ns(r*1.24-vec2(t*.513,t*.512));
      float angle=abs(a-b);
      float broad=1.-smoothstep(.02,.142,angle);
      float bright=1.-smoothstep(.004,.046,angle);
      float delta=abs(lens.x-lens.y);
      float branch=1.-smoothstep(.012,.054,delta);
      float fall=1.-smoothstep(.072,.31,length(fwidth(q)));
      float cst=mix(.31,1.,lens.x)*(.35*broad+(.59*bright+.24*branch)*fall);
      float optical=exp(-depth*.055)*(.175+.825*max(dot(n,normalize(vec3(.315,-.298,.904))),.0));
      c=mix(c,c*vec3(.745,.935,1.)+vec3(.01,.016,.024),clamp(depth/19.,.18,.53));
      if(uCoast>.5)optical*=smoothstep(.088,1.12,depth)*(.935-.344*uRain);
      c+=cst*vec3(.38,.60,.53)*optical*(.36+.64*uDay);
      emis=max(emis,.044);
    }
    ${PP.TRACKS?'if(!inWater && !uHands && !uSchool && (m==14 || m==23 || m==7 || m==18 || m==19))c=tracked(c,vW,n,m==14||m==23);':''}
    #endif
    float nl=max(dot(n,uSun),0.0);
    float sh=1.0; if(uShadow>0.5 && vS.x>0.0&&vS.x<1.0&&vS.y>0.0&&vS.y<1.0){ /* 软阴影：12 个采样点撒成泊松圆盘，边缘柔和（以前是 3×3 的方格） */
      const vec2 PD[12]=vec2[12](vec2(-0.326,-0.406),vec2(-0.840,-0.074),vec2(-0.696,0.457),vec2(-0.203,0.621),vec2(0.962,-0.195),vec2(0.473,-0.480),vec2(0.519,0.767),vec2(0.185,-0.893),vec2(0.507,0.064),vec2(0.896,0.412),vec2(-0.322,-0.933),vec2(-0.792,-0.598));
      float s=0.0; for(int i=0;i<12;i++) s+=texture(uSh, vec3(vS.xy+PD[i]*(2.4/2048.0), vS.z-0.0025)); sh=s/12.0; }
    // 动物和转动的物件用独立的投影层。漫射接触影只画在脚边朝上的地面。
    float contact=1.;
    if(uReceive){
      if(vS.x>.001 && vS.x<.999 && vS.y>.001 && vS.y<.999 && nl>.0){
        vec3 delta=vec3(.72/1024.,.72/1024.,0.);
        vec3 p=vec3(vS.xy,vS.z-.00062);
        float move=.25*(texture(uShMove,p+delta)+texture(uShMove,p-delta)
                         +texture(uShMove,p+vec3(delta.x,-delta.y,0.))+texture(uShMove,p+vec3(-delta.x,delta.y,0.)));
        sh*=mix(.13,1.,move);
      }
      if(n.z>.21&&m!=10&&m!=6){
        for(int i=0;i<12;i++){
          if(i>=uFootN)break;
          vec4 q=uFeet[i];
          float dz=abs(vW.z-q.z);
          if(dz>.95)continue;
          vec2 d=(vW.xy-q.xy)*q.w;
          float along=dot(d,uFootAxis[i]);
          float dist=max(0.,dot(d,d)-along*along);
          contact=min(contact,1.-.6*(1.-smoothstep(.012,1.,dist))*(1.-smoothstep(.12,.92,dz))*n.z);
        }
      }
    }
    vec3 amb=mix(uGndCol,uSkyCol,n.z*0.5+0.5);
    /* 体素「光追」（0.31）：整座浮岛做成一张 3D 体素图，每个点沿法线和两侧打几条短光线，看身边被东西挡住多少（墙角、桌底、屋檐下变暗）；
       再往正上方打一条光线看头顶有没有屋顶、树冠（有的话天光进不来，屋里、树荫下自然暗一层） */
    float aoK=1.0, skyV=1.0;
    if(uVoxOn>0.5 && uPick<0.5 && !lakeW && m!=6 && m!=10){ vec3 nw=normalize(n*vec3(1.,1.,2.45)); vec3 tA=normalize(cross(nw, abs(nw.z)<0.9?vec3(0.0,0.0,1.0):vec3(1.0,0.0,0.0))), tB=cross(nw,tA); vec3 pp=vW+nw*0.35;
      float occ=vd(pp+nw*0.45)*0.28+vd(pp+nw*1.0)*0.22+vd(pp+nw*2.0)*0.14+vd(pp+nw*0.8+tA*0.9)*0.14+vd(pp+nw*0.8-tA*0.9)*0.14+vd(pp+nw*0.8+tB*0.9)*0.12+vd(pp+nw*0.8-tB*0.9)*0.12;
      aoK=1.0-clamp(occ,0.0,1.0)*0.66;
      // 透光率沿整列逐层传播，绕屋檐向内衰减。采样一张预滤过的体积图，
      // 消除以前固定取四个高度在墙面留下的重复横条。
      vec3 lightUV=(pp-uVoxO)/uVoxS;
      float block=texture(uVox,lightUV).g;
      skyV=1.-.39*block;
    }
    amb*=aoK*skyV;
    bool indoor;
    vec3 lamps=roomLight(n,indoor);
    // 玻璃温室和敞窗处同样属于室内。天光的变化只影响室外向阳面的苔色。
    if(!indoor && uSnow<.5 && uPick<.5 && !lakeW && n.z>.45 &&
       (m==3||m==16||m==1||m==21||m==2||m==17||m==30)){
      float exposure=uVoxOn>.5 ? smoothstep(.79,.936,skyV) : (m==1||m==21 ? 1. : 0.);
      if(exposure>.001){
        float mz=ns(vW.xy*.32+vec2(vW.z*.11,0.))*.65+ns(vW.xy*1.1)*.35;
        float mk=smoothstep(.63,.8,mz)*smoothstep(.45,.85,n.z)*(m==2||m==17?.30:.40);
        c=mix(c,mix(vec3(.36,.52,.25),vec3(.47,.60,.30),ns(vW.xy*2.3)),mk*exposure);
      }
    }
    /* 阴暗潮湿的地方也长苔（0.37）：贴着地面的墙脚、水下古城、屋檐和树荫底下、墙角缝里、树干背阴的北面；屋里不长（按每间房的范围判断） */
    if((uSnow<0.5 || inWater) && uPick<0.5 && !lakeW && n.z>-0.35 && (m==3||m==16||m==28||m==2||m==17||m==30||m==1||m==21||m==26||m==9)){
      if(!indoor){ float gz=vW.z+0.15, damp=(1.0-smoothstep(0.0,4.5,gz))*(m==9?0.45:1.0);
        if(vW.z<-1.3) damp=(uLake.z>0.0 && length(vW.xy-uLake.xy)<uLake.z)?(m==9?0.45:0.72):0.28;
        if(uVoxOn>0.5) damp=max(damp, (1.0-smoothstep(0.62,0.84,skyV))*0.7+(1.0-smoothstep(0.5,0.85,aoK))*0.45);
        if(m==30) damp=max(damp, 0.22+smoothstep(0.1,0.75,-n.y)*0.6);
        if(n.z>0.6 && (m==2||m==17) && vW.z>-1.3) damp*=0.5; // 走的木地板上少一点
        float mz=ns(vec2(vW.x+vW.y, vW.z*1.3)*0.45)*0.55+ns(vec2(vW.x-vW.y*0.7, vW.z*0.8+vW.x*0.3)*1.3)*0.45; float thr=mix(0.8,0.34,clamp(damp,0.0,1.0));
        float mk2=smoothstep(thr+0.11,thr+0.26,mz)*min(0.38,damp*0.5)*(0.75+0.25*max(n.z,0.0));
        c=mix(c, mix(vec3(0.3,0.45,0.22), vec3(0.44,0.57,0.28), ns(vec2(vW.x+vW.y,vW.z)*2.1)), mk2); } }
    float L=nl*sh; vec3 lit;
    if(uCel>0.5){ // 像素画的光：只分三档；亮部偏暖，暗部偏青紫
      float b=L>0.5?1.0:(L>0.18?0.58:0.22); lit=c*(amb*1.05+uSunCol*b); lit*=mix(vec3(0.93,0.95,1.08), vec3(1.05,1.0,0.9), b);
      float lu=dot(lit,vec3(0.3,0.55,0.15)); lit=mix(vec3(lu),lit,0.98); // 天空之城 / 原神：颜色干净饱满，暗面偏蓝而不是发灰
    } else { // 二次元的光：明暗两档之间软软地过渡；暗面偏冷的蓝紫，亮面偏暖
      float b=smoothstep(0.08,0.48,L); vec3 dark=c*amb*vec3(0.94,0.98,1.08)*1.14, bright=c*(amb*0.78+uSunCol*(0.32+0.38*L))*vec3(1.02,1.0,0.97); lit=mix(dark,bright,b);
      if(m==8 || m==31) lit+=c*uSunCol*pow(max(dot(-n,uSun),0.0),2.0)*0.11*sh; }
    { /* 高光：金属亮、瓦片有一点光泽、石头微微反光（太阳照到的地方才有） */ float ks= m==12?0.42 : (m==1||m==21)?0.13 : (m==3||m==16)?0.05 : 0.0, shin= m==12?42.0 : (m==1||m==21)?26.0 : 12.0;
      if(ks>0.0 && uPick<0.5){ vec3 Hh=normalize(normalize(uSun)+V); lit+=uSunCol*pow(max(dot(n,Hh),0.0),shin)*ks*sh*(1.0-uLit)*aoK; } }
    // 暖光在深色栗木和青铜表面留下反射，不随房间边界突然断开。
    lit+=lamps*(c*.94+vec3(.053,.041,.028))*mix(.52,1.,aoK);
    if (uSheltered && m!=6 && !inWater){
      // 裂隙处受冷色轮廓光，洞底反弹给伙伴的背光面补一点暖色。
      float edge=1.-clamp(dot(n,V),0.,1.);
      lit+=vec3(.06,.19,.24)*edge*edge*(.34+.66*max(0.,n.z+.21));
      lit+=c*(vec3(.18,.15,.12)+vec3(.14,.14,.16)*max(0.,n.y))*(.72+.28*aoK);
    }
    if(uHands && !inWater){
      float soft=.29+.71*max(dot(n,V),0.);
      lit+=c*soft*mix(vec3(.04,.031,.016),vec3(.23,.18,.13),uLit);
    }
    if(uCel<.5 && m!=6 && m!=10){
      float rim=1.-clamp(dot(n,V),0.,1.);
      float wrap=smoothstep(-.58,.5,dot(n,uSun))*sh;
      lit+=rim*rim*(.028+.075*wrap)*skyV*mix(vec3(.46,.64,1.),vec3(1.,.84,.54),wrap)*(1.-.52*uLit);
      if(m==12) {
        vec3 refl=reflect(-V,n);
        float sheen=smoothstep(.025,.19,refl.z)-smoothstep(.20,.59,refl.z);
        float glint=pow(max(0.,dot(refl,normalize(vec3(.6,-.39,.715)))),22.);
        lit+=mix(uSkyBot,c,.52)*(.047+.225*sheen+.11*rim)*aoK;
        lit+=mix(vec3(.33,.46,.69),vec3(1.,.88,.61),max(.24,n.z))*glint*.25*aoK;
        lit+=lamps*sheen*vec3(.31,.29,.26);
      }
    }
    // 屋面、路石和栈道接雨后留下一层薄薄的水。遮挡取自生成雨丝的同一张图。
    if(uWetOutside && !uHands && !uSchool && !inWater && !lakeW && n.z>.36 &&
       (m==1||m==2||m==3||m==7||m==28||m==12||m==9)){
      vec2 coverUV=(vW.xy-vec2(24.))/104.+.5;
      float roof=176.-256.*texture(uCanopy,coverUV).r;
      float outdoor=1.-smoothstep(.112,.33,roof-vW.z);
      if(outdoor>0.){
        vec2 stone=vW.xy;
        float grain=ns(stone*3.179)+.42*ns(stone*7.82);
        float pond=ns(stone*.87+grain*.15);
        float shine=smoothstep(.41,.69,pond)*smoothstep(.85,.989,n.z);
        float full=outdoor*uRain;
        float fres=pow(1.-clamp(dot(n,V),0.,1.),2.);
        float wet=full*(.26+shine*.69);
        float ripple=0.;
        if(shine>.08){
          vec2 cell=stone*2.75;
          float mark=h1(floor(cell));
          float pulse=fract(mark*21.+uTime*(1.27+mark*.56));
          float disk=length(fract(cell)-vec2(.283+.384*fract(91.*mark),.327+.33*fract(67.*mark)));
          ripple=(1.-smoothstep(.013,.066,abs(disk-.342*pulse)))*(1.-pulse)*step(mark,.38*uRain);
        }
        lit*=1.-full*(.067+.083*shine+.024*grain);
        vec3 sheen=mix(uSkyBot*.836,lamps+uSkyTop*.61,.32);
        lit=mix(lit,sheen,wet*(.076+fres*.36));
        lit+=wet*(vec3(.142,.181,.187)*ripple+.203*lamps*(.625+grain*.324));
      }
    }
    lit*=mix(1.0,aoK,0.35)*contact; // 太阳光也被墙角吃掉一点（接触阴影）
    lit=mix(lit, c*(0.9+0.5*emis), clamp(emis,0.0,1.0));
    if(uPost>0.0){ lit=pow(lit,vec3(0.92)); lit=floor(lit*uPost+0.5)/uPost; } // 像素画：颜色分档，暖一点
    if(uPost<0.5 && uPick<0.5){ // 调色：稍微鲜艳一点；第一人称里物体边上一圈淡淡的天光、远处融进天色（空气感）
      // 保留亮部颜色：先缓压超亮区域，再调色，避免绿叶和白墙直接截成荧光色。
      float peak=max(max(lit.r,lit.g),lit.b); if(peak>0.72) lit*= (0.72+0.28*(1.0-exp(-(peak-0.72)/0.28)))/peak;
      float lu=dot(lit,vec3(0.3,0.59,0.11)); lit=mix(vec3(lu),lit,0.96); lit=lit*0.97+vec3(0.022,0.023,0.027);
      if(uFP.w>0.0){ vec3 eyeW=uFP.xyz/vec3(${MU},${MU},${MZ}); vec3 dv=vW-eyeW; dv.z*=.408; float dd=length(dv); vec3 Vd=dv/max(dd,0.001); float rim=pow(1.0-clamp(abs(dot(n,Vd)),0.,1.),3.0); lit+=rim*0.08*mix(uSkyBot,vec3(1.0,0.92,0.78),0.5)*(1.0-uLit*0.7)*(1.0-clamp(emis,0.0,1.0));
        float fk=(1.-exp(-max(0.,dd-8.)*(uSheltered?.013:.0065+.011*uRain+uSkyMist)))*.84;
        lit=mix(lit,mix(uSkyBot,uSkyTop,.24),fk); } }
    /* 水下古城（0.36）：古城在地面底下的水洞里，不吃太阳的阴影，自己有一套光——
       白天阳光从池口透进来（池口正下方一道道光柱更亮）、晚上是淡淡的月光；城中央的浮石发蓝光；人潜下去时头上的探照灯照亮看着的地方；
       远处慢慢融进水色（以前从上面往下看大半被压成深蓝绿，现在看得清） */
    vec3 airLit=lit;
    if(inWater){ vec3 eyeW=uFP.xyz/vec3(${MU},${MU},${MZ}); bool under=uFP.w>0.0 && eyeW.z<uLake.w;
      vec3 sunUW=mix(vec3(0.17,0.23,0.31), vec3(0.43,0.57,0.59), uDay);
      vec2 pc=clamp(vW.xy, uPond.xy, uPond.zw); float dP=length(vW.xy-pc), shaft=uPond.z>uPond.x ? exp(-dP*0.112) : .83;
      vec3 Lw=sunUW*(0.85+0.15*shaft) + mix(vec3(0.3,0.38,0.6), vec3(0.75,0.72,0.61), uDay)*shaft*(0.14+0.22*max(n.z,0.0));
      float dS=length(vW-uStone); Lw+=vec3(0.22,0.39,0.47)*0.65/(1.0+dS*dS*0.006);
      if(under){ vec3 Pw=vec3(vW.xy*${MU}, vW.z*${MZ}), dv=Pw-uFP.xyz; float dd=length(dv); vec3 fwd=vec3(cos(uFP2.x)*cos(uFP2.y), sin(uFP2.x)*cos(uFP2.y), sin(uFP2.y)); float cone=smoothstep(0.55,0.97,dot(dv/max(dd,0.01),fwd)); Lw+=vec3(0.86,0.84,0.72)*(0.09+cone*0.48)/(1.0+dd*dd*0.0018); }
      // Refracted sunlight falls in broken shafts anchored to the pool opening.
      vec2 projected=vW.xy+vec2(.17,-.09)*(uLake.w-vW.z);
      float ray=ns(projected*.54+uTime*vec2(.038,-.022));
      float band=smoothstep(.48,.82,ray)*shaft*uDay;
      Lw+=vec3(.24,.33,.26)*band*(.62+.38*n.z);
      vec3 downSun=normalize(vec3(.37,-.315,1.));
      float upLight=smoothstep(-.47,.78,dot(n,downSun));
      float ambient=.59+.475*upLight;
      Lw=Lw*vec3(.95,1.05,1.14)*ambient+vec3(.026,.072,.134)*(1.-upLight);
      lit=c*Lw*(.51+.49*aoK) + c*emis*.8 + (c+.06)*lamps;
      float edge=1.-clamp(dot(n,V),0.,1.);
      lit+=edge*edge*vec3(.028,.094,.099)*(.4+.6*upLight);
      if(under){
        vec3 span=vW-eyeW;
        float rd=length(span*vec3(1.,1.,.408));
        float haze=1.-exp(-rd*.062);
        #ifndef FIRST_VIEW
        // 按观察射线上多个点累积折射光，光柱固定在水面开口下方。转头不会跟着屏幕移动。
        vec2 origin=eyeW.xy+vec2(.17,-.09)*(uLake.w-eyeW.z);
        float lens=0.;
        for(int i=0;i<5;i++){
          vec2 sampleP=mix(origin,projected,(float(i)+.5)*.2);
          vec2 uv=mat2(.81,.586,-.586,.81)*sampleP*vec2(.825,.287);
          float w=ns(uv+vec2(uTime*.057,-uTime*.068));
          float glow=smoothstep(.45,.87,w)*(.45+.55*ns(uv*2.31+uTime*.052));
          lens+=glow;
        }
        float beams=min(1.,lens*.325+.34*band)*(.26+.74*shaft)*(.28+.72*uDay);
        lit+=vec3(.171,.399,.353)*beams*haze;
        lit=mix(lit,vec3(.018,.174,.255)*(.55+.45*uDay),.29*haze);
        #endif
      }
      vec3 deepC=mix(vec3(0.035,0.09,0.15), vec3(.046,.274,.348), uDay); float k=under? smoothstep(9.0,43.0,length((vW-eyeW)*vec3(1.,1.,.73))) : smoothstep(3.0,30.0,uLake.w-vW.z)*0.68; lit*=mix(1.0,0.82,smoothstep(2.0,24.0,uLake.w-vW.z));
      lit=mix(lit, deepC, k*(1.0-clamp(emis,0.0,1.0)*0.5));
      float peakUW=max(lit.r,max(lit.g,lit.b)); if(peakUW>0.78) lit*=(0.78+0.2*(1.0-exp(-(peakUW-0.78)/0.2)))/peakUW; }
    if(uCoast>.5 && inWater){
      float sunset=clamp((uSkyBot.r-uSkyBot.b)*1.85,0.,1.);
      lit*=mix(vec3(1.),vec3(1.173,.681,.784),sunset);
      lit*=mix(vec3(.681,.754,.932),vec3(1.),uDay)*(1.-.217*uRain);
      if(uFP.w>.5 && uFP.z/${MZ}>uLake.w)
        lit=mix(airLit,lit,smoothstep(.054,.63,uLake.w-vW.z));
    }
    if(lakeW){
      // 像素模式、俯瞰和关闭接触阴影时走普通混合通道。
      vec3 eye=uFP.xyz/vec3(${MU},${MU},${MZ});
      vec3 viewW=uFP.w>0.?normalize(eye-vW):normalize(uVd);
      float fr=pow(1.-clamp(abs(viewW.z),0.,1.),2.);
      bool und=uFP.w>0.&&eye.z<uLake.w;
      float alpha=und?.3:clamp(.32+.5*fr,.32,.85);
      if(!und){
        float shine=quayGlints(-V);
        lit=mix(lit,vec3(1.04,.72,.33),shine);
        alpha=min(.87,alpha+shine*.497);
      }
      o=vec4(lit,uPick>.5?1.:alpha);return;
    }
    o=vec4(lit,1.0);
  }`;
  const FSS = `#version 300 es
  precision highp float; out vec4 o; void main(){ o=vec4(1.0); }`;

  let gl = null, cv = null, prog = null, progS = null, shTex = null, shFb = null, ok = null, pickFb = null;
  const SH = 2048, MOVE_SH = 1024;
  let moveTex=null,moveFb=null;
  let worldProgram=null,desktopProgram=null,desktopError=false;
  function selectProgram(diorama){
    if(diorama&&PP.DIORAMA_SHADER&&!desktopError){
      if(desktopProgram)return desktopProgram;
      try{
        desktopProgram=mk(VS,PP.DIORAMA_SHADER);
        // 小景没有灯格、体积光、重叠水面与漫游投影，优化掉的参数按 WebGL 空位置处理。
        desktopProgram.u=new Proxy(desktopProgram.u,{get:(u,k)=>u[k]??null});
        return desktopProgram;
      }catch(e){desktopError=true;console.warn('diorama shader',e);}
    }
    return useWorld();
  }
  // 漫游包含远海、室内、沙雪足迹、投影与古城。部分显卡首次链接可能超过窗口心跳。
  // 先提交可交互的基础材质。完整材质完成后在下一帧统一切换，深度、拾取和门内外共享坐标。
  let parallel=null,firstPass=null,firstProgram=null,detailPass=null,failedDetail=false,grainTex=null;
  const bindings=['aP','aN','aC','aM','aW'];
  function enqueue(vs,fs){
    const program=gl.createProgram();
    const shaders=[];
    for(const [type,src] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
      const h=gl.createShader(type);
      gl.shaderSource(h,src);gl.compileShader(h);gl.attachShader(program,h);
      shaders.push(h);
    }
    bindings.forEach((name,i)=>gl.bindAttribLocation(program,i,name));
    gl.linkProgram(program);
    return {program,shaders};
  }
  function collect(job){
    const {program:p,shaders}=job;
    const success=gl.getProgramParameter(p,gl.LINK_STATUS);
    const log=success?'':[...shaders.map(h=>gl.getShaderInfoLog(h)),gl.getProgramInfoLog(p)].filter(Boolean).join('\n');
    for(const h of shaders){gl.detachShader(p,h);gl.deleteShader(h);}
    if(!success){gl.deleteProgram(p);throw Error(log||'GLSL link failed');}
    p.u={};
    const n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);
    for(let i=0;i<n;i++){
      const {name}=gl.getActiveUniform(p,i);
      p.u[name]=gl.getUniformLocation(p,name);
    }
    return p;
  }
  function mk(vs,fs){return collect(enqueue(vs,fs));}
  const worldCode=()=>FS.replace('uLamp[48]','uLamp['+lampCapacity+']').replace('j<88;', 'j<'+(40+lampCapacity)+';');
  function primeWorld(){
    if(firstPass||firstProgram||worldProgram||!init())return;
    parallel=gl.getExtension('KHR_parallel_shader_compile');
    if(!parallel)return;
    firstPass=enqueue(VS,worldCode().replace('#version 300 es','#version 300 es\n#define FIRST_VIEW 1'));
  }
  function useWorld(){
    if(worldProgram)return worldProgram;
    if(!firstPass&&!firstProgram)return worldProgram=mk(VS,worldCode());
    if(firstPass){
      const pass=firstPass;firstPass=null;
      try{
        firstProgram=collect(pass);
        firstProgram.u=new Proxy(firstProgram.u,{get:(u,k)=>u[k]??null});
      }catch(e){
        console.warn('first view',e);
        return worldProgram=mk(VS,worldCode());
      }
    }
    if(!detailPass&&!failedDetail)detailPass=enqueue(VS,worldCode());
    if(detailPass&&gl.getProgramParameter(detailPass.program,parallel.COMPLETION_STATUS_KHR)){
      const pass=detailPass;detailPass=null;
      try{
        worldProgram=collect(pass);
        gl.deleteProgram(firstProgram);firstProgram=null;
        if(grainTex){gl.deleteTexture(grainTex);grainTex=null;}
      }catch(e){
        failedDetail=true;console.warn('world detail',e);
      }
    }
    return worldProgram||firstProgram;
  }
  // 高清导图、截图和几何验收可以等待全部材质。正常漫游不等待精细层。
  async function fullWorld(){
    if(!init())return false;
    if(firstPass)while(firstPass&&!gl.getProgramParameter(firstPass.program,parallel.COMPLETION_STATUS_KHR))
      await new Promise(r=>setTimeout(r,32));
    do{
      useWorld();
      if(worldProgram||failedDetail||gl.isContextLost())break;
      await new Promise(r=>setTimeout(r,42));
    }while(detailPass);
    return !!worldProgram;
  }
  function worldStage(){
    return worldProgram?'full':failedDetail?'fallback':firstProgram?'first':firstPass?'preparing':'idle';
  }
  function grainLookup(u){
    gl.activeTexture(gl.TEXTURE12);
    if(!grainTex){
      // 与精细材质的整数散列相同，格点绕原点对称，使用硬件双线性插值。
      const a=new Uint8Array(1024*1024);
      for(let y=-512;y<512;y++)for(let x=-512;x<512;x++){
        let k=Math.imul(x,1597334677)+Math.imul(y,3812015801)+2654435769;
        k=Math.imul(k^(k>>>16),2246822519);
        k=Math.imul(k^(k>>>13),3266489917);
        a[(y&1023)*1024+(x&1023)]=(k^(k>>>16))>>>24;
      }
      grainTex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,grainTex);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,1024,1024,0,gl.RED,gl.UNSIGNED_BYTE,a);
    }else gl.bindTexture(gl.TEXTURE_2D,grainTex);
    gl.uniform1i(u.uGrain,12);
    gl.activeTexture(gl.TEXTURE0);
  }
  function init() {
    if (ok != null) return ok;
    try {
      cv = document.createElement('canvas'); gl = cv.getContext('webgl2', { alpha: true, antialias: false, premultipliedAlpha: true, preserveDrawingBuffer: true });
      if (!gl) throw new Error('no webgl2');
      // 21 盏手作灯与遗城、城堡灯可同时存在。最低限度的显卡保留既有 48 个槽位。
      lampCapacity=gl.getParameter(gl.MAX_FRAGMENT_UNIFORM_VECTORS)>=256?72:48;
      progS = mk(VSS, FSS);
      shTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, shTex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, SH, SH, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      shFb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, shFb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shTex, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      moveTex=gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D,moveTex);
      gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,MOVE_SH,MOVE_SH);
      for(const [name,value] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],
        [gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE],[gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL],
        [gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,name,value);
      moveFb=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,moveFb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,moveTex,0);
      gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);gl.bindFramebuffer(gl.FRAMEBUFFER,null);
      ok = true;
    } catch (e) { console.warn('isle3d', e); ok = false; }
    return ok;
  }
  function release(mesh) { if (mesh && gl) { mesh.actors?.forEach(release); gl.deleteVertexArray(mesh.vao); mesh.bufs.forEach((b) => gl.deleteBuffer(b)); } }
  // 深度图只取决于投影参数和投影物的位置，视角、风、动画时间都不进入 VSS。
  let uploadSerial = 0, shadowKey = null;
  // 不打乱三角面的原始先后顺序，透明面、拾取及重面优先级均保留。小批次按风幅扩边。
  const span=192*3;
  function sliceBounds(mesh) {
    const {p,w}=mesh;
    const boxes=new Float32Array(Math.ceil(w.length/span)*6);
    for(let i=0,k=0;i<w.length;i+=span,k+=6){
      let x0=Infinity,y0=Infinity,z0=Infinity,x1=-Infinity,y1=-Infinity,z1=-Infinity,sway=0;
      for(let j=i,end=Math.min(w.length,i+span);j<end;j++){
        const x=p[j*3],y=p[j*3+1],z=p[j*3+2];
        x0=Math.min(x0,x);y0=Math.min(y0,y);z0=Math.min(z0,z);
        x1=Math.max(x1,x);y1=Math.max(y1,y);z1=Math.max(z1,z);
        sway=Math.max(sway,w[j]);
      }
      const margin=.004+.28*sway;
      boxes[k]=(x0+x1)*.5;boxes[k+1]=(y0+y1)*.5;boxes[k+2]=(z0+z1)*.5;
      boxes[k+3]=(x1-x0)*.5+margin;boxes[k+4]=(y1-y0)*.5+margin;boxes[k+5]=(z1-z0)*.5+margin;
    }
    return boxes;
  }
  // 按透视顶点着色器同一坐标系构建五个半空间。拾取只查射线附近的盒子。
  function frustum(f,W,H,pick,frame) {
    const cy=Math.cos(f.yaw),sy=Math.sin(f.yaw),cp=Math.cos(f.pitch),sp=Math.sin(f.pitch);
    const y=Math.tan((f.fov||1.15)*.5),x=y*W/H;
    const coord=pick||(frame?[frame[0]+frame[2]/2,frame[1]+frame[3]/2]:null);
    const ax=coord?(coord[0]*2/W-1)*x:0,ay=coord?(1-coord[1]*2/H)*y:0;
    const dx=pick?x*5/W:frame?x*frame[2]/W:x,dy=pick?y*5/H:frame?y*frame[3]/H:y;
    const plane=(a,b,c)=>{
      const u=MU*((a*cp-c*sp)*cy-b*sy),v=MU*((a*cp-c*sp)*sy+b*cy),z=MZ*(a*sp+c*cp);
      return [u,v,z,Math.abs(u),Math.abs(v),Math.abs(z),u*f.eye[0]+v*f.eye[1]+z*f.eye[2]];
    };
    return [plane(1,0,0),plane(dx-ax,1,0),plane(dx+ax,-1,0),plane(dy-ay,0,1),plane(dy+ay,0,-1)];
  }
  function visible(planes,x,y,z,w,h,d) {
    for(let j=0;j<5;j++){
      const p=planes[j];
      if(p[0]*x+p[1]*y+p[2]*z+p[3]*w+p[4]*h+p[5]*d<p[6])return false;
    }
    return true;
  }
  function submit(s,planes){
    gl.bindVertexArray(s.vao);
    const b=s.bounds;
    if(!b||!planes){gl.drawArrays(gl.TRIANGLES,0,s.count);return;}
    let start=-1,end=0;
    for(let j=0,first=0;j<b.length;j+=6,first+=span){
      if(!visible(planes,b[j],b[j+1],b[j+2],b[j+3],b[j+4],b[j+5]))continue;
      if(start!==-1&&first>end+span){gl.drawArrays(gl.TRIANGLES,start,end-start);start=-1;}
      if(start===-1)start=first;
      end=Math.min(s.count,first+span);
    }
    if(start!==-1)gl.drawArrays(gl.TRIANGLES,start,end-start);
  }
  const schools=new WeakMap();
  function schoolMesh(t){
    let gpu=schools.get(t);
    if(gpu)return gpu;
    const m=new Float32Array(t.n), w=new Float32Array(t.n).fill(-1);
    for(let i=0;i<t.n;i++)m[i]=t.M[(i/3)|0];
    gpu=upload({p:t.P,n:t.N,c:t.C,m,w});
    gpu.instances=gl.createBuffer();
    gpu.bufs.push(gpu.instances);
    gl.bindVertexArray(gpu.vao);gl.bindBuffer(gl.ARRAY_BUFFER,gpu.instances);
    // 朝向、摆尾、体色和拾取号都是实例数据，彩色珊瑚鱼无需单独上传网格。
    for(let i=0;i<5;i++){
      gl.enableVertexAttribArray(5+i);
      gl.vertexAttribPointer(5+i,i===3?2:i===4?3:4,gl.FLOAT,false,68,i===4?56:i*16);
      gl.vertexAttribDivisor(5+i,1);
    }
    gl.bindVertexArray(null);schools.set(t,gpu);
    return gpu;
  }
  function submitSchool(list,planes){
    const groups=new Map();
    for(const a of list){
      const {shape:b}=a;
      if(planes&&b&&!visible(planes,a.u,a.v,a.z,b.r,b.r,Math.max(b.down,b.up)+.1))continue;
      if(!groups.has(a.template))groups.set(a.template,[]);
      const p=a.pose, pitch=p.pitch||0;
      groups.get(a.template).push(a.u,a.v,a.z,a.len,Math.cos(a.yaw),Math.sin(a.yaw),
        Math.cos(pitch),Math.sin(pitch),p.wag||0,(p.phase||0)%(Math.PI*2),p.k||7,p.squash||0,
        a.id==='turtle'?.17*Math.sin(p.phase||0):0,32*a.pick,
        p.tint?.[0]??1,p.tint?.[1]??1,p.tint?.[2]??1);
    }
    gl.uniform1i(prog.u.uSchool,1);
    for(const [t,poses] of groups){
      const g=schoolMesh(t);
      gl.bindVertexArray(g.vao);gl.bindBuffer(gl.ARRAY_BUFFER,g.instances);
      gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(poses),gl.STREAM_DRAW);
      gl.drawArraysInstanced(gl.TRIANGLES,0,t.n,poses.length/17);
    }
    gl.uniform1i(prog.u.uSchool,0);
  }
  // 姿势已经在世界坐标中。常驻模板只上传一次三角索引、色彩和拾取号；
  // 逐帧只更新骨骼驱动后的唯一顶点和法线，避免先展开七八万个重复顶点。
  const actorShapes=new WeakMap();
  function actorShape(t){
    if(actorShapes.has(t))return actorShapes.get(t);
    const count=t.P.length/3,mat=new Int16Array(count).fill(-1);
    let compatible=true;
    const glass=[];
    for(let i=0;i<t.I.length;i+=3){
      const m=t.M[i/3];
      for(let j=i;j<i+3;j++){
        const k=t.I[j];
        if(mat[k]!==-1&&mat[k]!==m)compatible=false;
        mat[k]=m;
      }
      if(m===MAT.glass||m===MAT.lake)glass.push(t.I[i],t.I[i+1],t.I[i+2]);
    }
    // 跨材质共享同一顶点的网格仍按三角面展开，保持接缝两侧的材质和拾取结果。
    if(!compatible){actorShapes.set(t,null);return null;}
    let indices=t.I;
    if(glass.length){
      indices=new t.I.constructor(t.I.length+glass.length);
      indices.set(t.I);indices.set(glass,t.I.length);
    }
    const info={mat,indices,glass:glass.length,count:t.I.length,color:t.C,w:new Float32Array(count).fill(-1)};
    actorShapes.set(t,info);return info;
  }
  // 每个活动角色一个可重复使用的缓冲区，不在模板上保存场景或显卡对象。
  function actorBatch(){
    const staging=[];
    let n=0;
    function capture(t,p,q,pk){
      const shape=actorShape(t);
      if(!shape)return false;
      const item=staging[n]||(staging[n]={});
      n++;this.actorBatch=batch;
      item.shape=shape;item.pk=pk;
      const size=t.P.length;
      if(!item.p||item.p.length<size){
        // 眨眼、说话等短动作只改变少量顶点，留一点余量。
        const room=Math.ceil(size/4096)*4096;
        item.p=new Float32Array(room);item.n=new Float32Array(room);
      }
      item.p.set(p.subarray(0,size));item.n.set(q.subarray(0,size));return true;
    }
    const batch={
      begin(){n=0;return capture;},
      upload(slots){
        if(!slots)slots=[];
        for(let i=0;i<n;i++){
          const {shape,p,n:normal,pk}=staging[i];
          let slot=slots[i];
          if(!slot){
            slot=slots[i]={vao:gl.createVertexArray(),bufs:[]};
            gl.bindVertexArray(slot.vao);
            for(let j=0;j<5;j++){
              const b=slot.bufs[j]=gl.createBuffer();
              gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.enableVertexAttribArray(j);
              gl.vertexAttribPointer(j,j<3?3:1,gl.FLOAT,false,0,0);
            }
            slot.bufs[5]=gl.createBuffer();
            gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,slot.bufs[5]);
          }else gl.bindVertexArray(slot.vao);
          if(slot.shape!==shape){
            gl.bindBuffer(gl.ARRAY_BUFFER,slot.bufs[2]);
            gl.bufferData(gl.ARRAY_BUFFER,shape.color,gl.STATIC_DRAW);
            gl.bindBuffer(gl.ARRAY_BUFFER,slot.bufs[4]);gl.bufferData(gl.ARRAY_BUFFER,shape.w,gl.STATIC_DRAW);
            gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,shape.indices,gl.STATIC_DRAW);
            slot.type=shape.indices.BYTES_PER_ELEMENT===2?gl.UNSIGNED_SHORT:gl.UNSIGNED_INT;
            slot.offset=shape.count*shape.indices.BYTES_PER_ELEMENT;
          }
          if(slot.pk!==pk||slot.shape!==shape){
            const a=new Float32Array(shape.mat.length);
            for(let j=0;j<a.length;j++)a[j]=shape.mat[j]+pk;
            gl.bindBuffer(gl.ARRAY_BUFFER,slot.bufs[3]);gl.bufferData(gl.ARRAY_BUFFER,a,gl.STATIC_DRAW);
          }
          slot.pk=pk;slot.shape=shape;
          gl.bindBuffer(gl.ARRAY_BUFFER,slot.bufs[0]);gl.bufferData(gl.ARRAY_BUFFER,p,gl.STREAM_DRAW,0,shape.color.length);
          gl.bindBuffer(gl.ARRAY_BUFFER,slot.bufs[1]);gl.bufferData(gl.ARRAY_BUFFER,normal,gl.STREAM_DRAW,0,shape.color.length);
        }
        gl.bindVertexArray(null);
        while(slots.length>n)release(slots.pop());
        if(staging.length>n+4)staging.length=n;
        return slots;
      }
    };
    return batch;
  }
  function actors(s,glass=false){
    if(!s.actors)return;
    for(const slot of s.actors){
      const count=glass?slot.shape.glass:slot.shape.count;
      if(!count)continue;
      gl.bindVertexArray(slot.vao);
      gl.drawElements(gl.TRIANGLES,count,slot.type,glass?slot.offset:0);
    }
  }
  function transparentFaces(mesh){
    const ids=[];
    for(let i=0;i<mesh.m.length;i+=3){
      const mat=mesh.m[i]&31;
      if(mat===MAT.glass||mat===MAT.lake)ids.push(i,i+1,i+2);
    }
    return ids.length?new Uint32Array(ids):null;
  }
  // 透明面序列、视锥批次由建模线程先算好。大模型分多次上传，没传完前不交给绘制器。
  function staticIndex(mesh){
    return {bounds:mesh.p.length>36000?sliceBounds(mesh):null,indices:transparentFaces(mesh)};
  }
  function stageUpload(mesh,info){
    if(!init())throw Error('静态场景未能连接绘制器');
    const data=[mesh.p,mesh.n,mesh.c,mesh.m,mesh.w];
    if(info.indices)data.push(info.indices);
    const out={vao:gl.createVertexArray(),bufs:[],stream:false,transparent:info.indices?.length||0,count:mesh.p.length/3,bounds:info.bounds};
    let i=0,offset=0,stopped=false;
    function cancel(){
      if(!stopped){stopped=true;release(out);}
    }
    function step(ms){
      if(stopped)return null;
      const start=performance.now();
      gl.bindVertexArray(out.vao);
      try{
        while(i<data.length){
          const arr=data[i],kind=i<5?gl.ARRAY_BUFFER:gl.ELEMENT_ARRAY_BUFFER;
          const buffer=out.bufs[i]||(out.bufs[i]=gl.createBuffer());
          gl.bindBuffer(kind,buffer);
          if(!offset){
            if(arr.byteLength<=4194304){
              gl.bufferData(kind,arr,gl.STATIC_DRAW);offset=arr.length;
            }else gl.bufferData(kind,arr.byteLength,gl.STATIC_DRAW);
            if(i<5){
              gl.enableVertexAttribArray(i);
              gl.vertexAttribPointer(i,i<3?3:1,gl.FLOAT,false,0,0);
            }
          }
          if(offset<arr.length){
            const n=Math.min(786432,arr.length-offset);
            gl.bufferSubData(kind,offset*4,arr,offset,n);offset+=n;
          }
          if(offset===arr.length){i++;offset=0;}
          if(i<data.length&&ms!=null&&performance.now()-start>=ms)return null;
        }
        stopped=true;out.serial=++uploadSerial;
        return out;
      }catch(err){cancel();throw err;}
      finally{gl.bindVertexArray(null);gl.bindBuffer(gl.ARRAY_BUFFER,null);}
    }
    return {step,cancel};
  }
  function upload(mesh, old, stream = false) {
    if (!init()) throw new Error('3D 渲染初始化失败，请检查显卡驱动');
    const reuse = stream && old && old.stream;
    if (!reuse) release(old);
    const out = reuse ? old : { vao: gl.createVertexArray(), bufs: [], stream };
    gl.bindVertexArray(out.vao);
    const attrs = [mesh.p, mesh.n, mesh.c, mesh.m, mesh.w];
    for (let i = 0; i < attrs.length; i++) {
      const b = out.bufs[i] || (out.bufs[i] = gl.createBuffer());
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      const attr=attrs[i];
      gl.bufferData(gl.ARRAY_BUFFER, attr instanceof Float32Array ? attr : new Float32Array(attr), stream ? gl.STREAM_DRAW : gl.STATIC_DRAW);
      if (!reuse) {
        gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i, i < 3 ? 3 : 1, gl.FLOAT, false, 0, 0);
      }
    }
    // 保留原始混合顺序和拾取编号。第二遍只提交窗玻璃和湖面，避免重画整座城堡。
    const ids=transparentFaces(mesh);
    out.transparent=ids?.length||0;
    if(ids){
      const index = out.bufs[5] || (out.bufs[5] = gl.createBuffer());
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, index);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,ids,stream ? gl.STREAM_DRAW : gl.STATIC_DRAW);
    }
    gl.bindVertexArray(null);
    out.count = mesh.p.length / 3;
    out.bounds = !stream && out.count>12000 ? sliceBounds(mesh) : null;
    out.school = mesh.school || null;
    out.feet=mesh.feet||null;
    if(mesh.actorBatch)out.actors=mesh.actorBatch.upload(out.actors);
    else if(out.actors){out.actors.forEach(release);out.actors=null;}
    out.serial = ++uploadSerial;
    return out;
  }
  // 太阳方向（真实空间里指向太阳）→ 光照空间的基
  function lightBasis(s) {
    const l = Math.hypot(...s), L = s.map((x) => x / l); let ax = [L[1], -L[0], 0]; const al = Math.hypot(...ax) || 1; ax = ax.map((x) => x / al);
    const ay = [L[1] * ax[2] - L[2] * ax[1], L[2] * ax[0] - L[0] * ax[2], L[0] * ax[1] - L[1] * ax[0]];
    return { L, m: [ax[0], ay[0], L[0], ax[1], ay[1], L[1], ax[2], ay[2], L[2]] };
  }
  // 画一帧。scenes: [上传好的网格]；o: {w,h, ox,oy,k（一个小岛像素 = k 个屏幕像素）, iw,ih, sun, sunCol, sky, gnd, lit, time, cut, skyTop, skyBot, rain, inside, center:[u,v,z], radius, scissor, shadow}
  // 第一人称用 4 倍抗锯齿画到一张多重采样的画布上，再拷回来：细栏杆、窗格、树枝不再时有时无地闪
  let msFb = null, msRb = null, msDb = null, msW = 0, msH = 0;
  function msaaFb(W, H) {
    if (msFb && msW === W && msH === H) return msFb;
    const n = Math.min(4, gl.getParameter(gl.MAX_SAMPLES) || 0); if (n < 2) return null;
    if (!msFb || msW !== W || msH !== H) {
      if (!msFb) { msFb = gl.createFramebuffer(); msRb = gl.createRenderbuffer(); msDb = gl.createRenderbuffer(); }
      gl.bindRenderbuffer(gl.RENDERBUFFER, msRb); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.RGBA8, W, H);
      gl.bindRenderbuffer(gl.RENDERBUFFER, msDb); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, gl.DEPTH_COMPONENT24, W, H);
      gl.bindFramebuffer(gl.FRAMEBUFFER, msFb); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, msRb); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, msDb);
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) { gl.bindFramebuffer(gl.FRAMEBUFFER, null); msFb = null; return null; }
      msW = W; msH = H;
    }
    return msFb;
  }
  // 只在灯位或房间布局变化时生成空间索引，开关和昼夜变化只更新灯光强度。
  let cellsTex=null,cellsLayout='';
  let lampCapacity=48;
  const packedLamps=new Float32Array(72*4);
  function bindLightCells(u,o){
    const rooms=(o.rlights||[]).slice(0,40),bulbs=(o.bulbs||[]).slice(0,lampCapacity);
    const layout=rooms.map(b=>b.a.join(',')+','+b.b.join(',')).join('|')+'#'+(o.wideLights?'wide':'local')+bulbs.map(b=>b[0]+','+b[1]+','+b[2]).join('|');
    gl.activeTexture(gl.TEXTURE2);
    if(!cellsTex){
      cellsTex=gl.createTexture();gl.bindTexture(gl.TEXTURE_3D,cellsTex);
      gl.texParameteri(gl.TEXTURE_3D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_3D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
      gl.texStorage3D(gl.TEXTURE_3D,1,gl.RGBA8UI,128,64,32);
    }else gl.bindTexture(gl.TEXTURE_3D,cellsTex);
    if(layout!==cellsLayout){
      const data=new Uint8Array(64*64*32*8);
      const place=(id,x,y,z,rx,ry,rz)=>{
        const i0=Math.max(0,Math.floor((24+x-rx)/1.5)),i1=Math.min(63,Math.floor((24+x+rx)/1.5));
        const j0=Math.max(0,Math.floor((24+y-ry)/1.5)),j1=Math.min(63,Math.floor((24+y+ry)/1.5));
        const k0=Math.max(0,Math.floor((32+z-rz)/4)),k1=Math.min(31,Math.floor((32+z+rz)/4));
        for(let k=k0;k<=k1;k++)for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
          const base=((k*64+j)*64+i)*8;
          let offset=0;while(offset<8&&data[base+offset])offset++;
          if(offset===8)data[base]=255;else data[base+offset]=id+1;
        }
      };
      rooms.forEach(({a,b},i)=>{
        const r=b[0]<0?1.36-b[0]:Math.hypot(b[0]+1.36,b[1]+1.36);
        place(i,a[0],a[1],(b[2]+b[3])/2,r,r,(b[3]-b[2])/2+1.26);
      });
      const radius=o.wideLights?6.72:4.75;
      bulbs.forEach(([x,y,z],i)=>place(40+i,x,y,z,radius,radius,radius*2.45));
      gl.texSubImage3D(gl.TEXTURE_3D,0,0,0,0,128,64,32,gl.RGBA_INTEGER,gl.UNSIGNED_BYTE,data);
      cellsLayout=layout;
    }
    gl.uniform1i(u.uCells,2);
    gl.uniform1i(u.uLampN,bulbs.length);
    gl.uniform1i(u.uWideLight,o.wideLights?1:0);
    if(bulbs.length){
      bulbs.forEach((l,i)=>packedLamps.set(l,i*4));
      gl.uniform4fv(u['uLamp[0]'],packedLamps,0,bulbs.length*4);
    }
    gl.activeTexture(gl.TEXTURE0);
  }
  function draw(scenes, o) {
    if (!init()) return null;
    const W = Math.max(2, Math.round(o.w)), H = Math.max(2, Math.round(o.h));
    if (!o.portTarget && (cv.width !== W || cv.height !== H)) { cv.width = W; cv.height = H; }
    const beyond=o.beyond&&PP.DOORWAY?.render(gl,draw,o,W,H);
    prog=selectProgram(o.diorama);
    const lb = lightBasis(o.sun || [-0.55, 0.42, 0.72]), c = o.center || [30, 30, 10], cm = [c[0] * MU, c[1] * MU, c[2] * MZ], R = o.radius || 150;
    const off = [0, 1, 2].map((i) => lb.m[i] * cm[0] + lb.m[i + 3] * cm[1] + lb.m[i + 6] * cm[2]);
    const setL = (p) => { gl.uniformMatrix3fv(p.u.uL, false, lb.m); gl.uniform3f(p.u.uLs, 1 / R, 1 / R, 1 / R); gl.uniform3f(p.u.uLo, off[0], off[1], off[2]); };
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND);
    const key = o.shadow !== false && !o.cutPass && !o.pickAt && !o.mode
      ? [...lb.m, ...off, R, ...scenes.filter(s => s && !s.noShadow).map(s => s.serial)].join('|') : null;
    if (key !== null && key !== shadowKey) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, shFb); gl.viewport(0, 0, SH, SH); gl.disable(gl.SCISSOR_TEST); gl.clearDepth(1); gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.useProgram(progS); setL(progS); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(2, 4);
      for (const s of scenes) { if (!s || s.noShadow) continue; gl.bindVertexArray(s.vao); gl.drawArrays(gl.TRIANGLES, 0, s.count);actors(s); }
      gl.disable(gl.POLYGON_OFFSET_FILL); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      shadowKey = key;
    }
    const castMotion=key!==null&&!o.occ&&o.motionShadows!==false&&scenes.some(s=>s?.feet?.length);
    if(castMotion){
      gl.bindFramebuffer(gl.FRAMEBUFFER,moveFb);gl.viewport(0,0,MOVE_SH,MOVE_SH);
      gl.disable(gl.SCISSOR_TEST);gl.clearDepth(1);gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.useProgram(progS);setL(progS);
      for(const s of scenes)if(s?.feet?.length){gl.bindVertexArray(s.vao);gl.drawArrays(gl.TRIANGLES,0,s.count);actors(s);}
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    }
    let exposure=null;
    if(o.fp&&!o.mode&&!o.pickAt&&!o.scissor&&!o.occ&&!o.cutPass&&(o.rain||o.flakes)){
      gl.disable(gl.SCISSOR_TEST);
      exposure=PP.WEATHER3D?.prepare(gl,scenes,o,mk);
    }
    if (o.pickAt) { if (!pickFb) { pickFb = gl.createFramebuffer(); const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); const rb = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, rb); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, 1, 1); gl.bindFramebuffer(gl.FRAMEBUFFER, pickFb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb); } gl.bindFramebuffer(gl.FRAMEBUFFER, pickFb); gl.viewport(-Math.round(o.pickAt[0]), -Math.round(H - 1 - o.pickAt[1]), W, H); }
    else { gl.viewport(0, 0, W, H); var ms = o.msaa && !o.mode && !o.cutPass && !o.scissor && !o.occ && !o.pickAt ? msaaFb(W, H) : null; /* 0.32：浮岛视图精细画质也开 4 倍抗锯齿 */ if(ms||o.portTarget)gl.bindFramebuffer(gl.FRAMEBUFFER,ms||o.portTarget); }
    if (o.scissor) { gl.enable(gl.SCISSOR_TEST); const s = o.scissor; gl.scissor(Math.floor(s[0]), Math.floor(H - s[1] - s[3]), Math.ceil(s[2]), Math.ceil(s[3])); } else gl.disable(gl.SCISSOR_TEST);
    if(o.portTarget)gl.clearColor(...(o.skyBot||[.67,.81,.92]),1);
    else gl.clearColor(0, 0, 0, 0);
    gl.clearDepth(1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(prog); setL(prog);
    const u = prog.u;
    gl.uniform4f(u.uView, o.ox, o.oy, 2 * o.k / W, 2 * o.k / H);
    gl.uniform3fv(u.uSun, lb.L); gl.uniform3fv(u.uSunCol, o.sunCol || [0.85, 0.8, 0.7]); gl.uniform3fv(u.uSkyCol, o.sky || [0.5, 0.56, 0.68]); gl.uniform3fv(u.uGndCol, o.gnd || [0.36, 0.33, 0.36]);
    { const c = o.clip; if (u.uClip) { gl.uniform4f(u.uClip, c ? c[0] : 0, c ? c[1] : 0, c ? c[2] : 1, c ? c[3] : 0); gl.uniform4f(u.uClipS, c ? c[4] : 0, c ? c[5] : 0, c ? c[6] : 0, c ? c[7] : 0); if (u.uClipLo) gl.uniform1f(u.uClipLo, c ? c[8] : -1e6); } } gl.uniform1f(u.uLit, o.lit || 0); gl.uniform1f(u.uTime, o.time || 0); gl.uniform1f(u.uCut, o.cut == null ? -1e6 : o.cut); gl.uniform1f(u.uRain, o.rain || 0); gl.uniform1f(u.uInside, o.inside ? 1 : 0); gl.uniform1f(u.uShadow, o.shadow === false ? 0 : 1); gl.uniform1f(u.uPost, o.posterize || 0); gl.uniform1f(u.uMode, o.mode || 0); gl.uniform1f(u.uCel, o.cel ? 1 : 0); if (u.uOcc) gl.uniform1f(u.uOcc, o.occ ? 1 : 0);
    { const yaw = o.yaw || 0, A = o.pitch ? o.pitch[0] : 1, B = o.pitch ? o.pitch[1] : 1, c = Math.cos(yaw), s = Math.sin(yaw), cc = o.camC || [24, 23];
      gl.uniform4f(u.uCam, c, s, cc[0], cc[1]); gl.uniform2f(u.uPit, A, B);
      // 看过来的方向（世界空间），双面光照时用来判断哪一面朝着相机
      gl.uniform3f(u.uVd, MU * (c + s), MU * (c - s), 2 * MZ * A / Math.max(0.3, B)); }
    { const f = o.fp; if (u.uFP) { gl.uniform4f(u.uFP, f ? f.eye[0] * MU : 0, f ? f.eye[1] * MU : 0, f ? f.eye[2] * MZ : 0, f ? 1 : 0); if (u.uFP2) gl.uniform4f(u.uFP2, f ? f.yaw : 0, f ? f.pitch : 0, f ? 1 / Math.tan((f.fov || 1.15) / 2) : 1, W / H); } } gl.uniform1f(u.uWind, o.wind || 0); gl.uniform1f(u.uMir, o.mirror ? -1 : 1); gl.uniform1f(u.uPick, o.pickAt ? 1 : 0); gl.uniform1f(u.uH, H);
    { const pa = new Float32Array(16), pz = new Float32Array(16), rp = new Float32Array(12); (o.pets || []).slice(0, 4).forEach((q, i) => { pa.set(q.slice(0, 4), i * 4); pz[i * 4] = q[4]; }); (o.rips || []).slice(0, 4).forEach((q, i) => rp.set(q, i * 3)); if (!(o.rips || []).length) for (let i = 0; i < 4; i++) rp[i * 3 + 2] = -99; else for (let i = (o.rips || []).length; i < 4; i++) rp[i * 3 + 2] = -99; if (u['uPet[0]']) gl.uniform4fv(u['uPet[0]'], pa); if (u['uPetZ[0]']) gl.uniform4fv(u['uPetZ[0]'], pz); if (u['uRip[0]']) gl.uniform3fv(u['uRip[0]'], rp); }
    { const L = (o.rlights || []).slice(0, 40), A4 = new Float32Array(160), B4 = new Float32Array(160), K = new Float32Array(80); L.forEach((q, i) => { A4.set(q.a, i * 4); B4.set(q.b, i * 4); K[2*i] = q.k; K[2*i+1]=q.height??(q.b[3]-2.4); }); if (u['uRLa[0]']) { gl.uniform4fv(u['uRLa[0]'], A4); gl.uniform4fv(u['uRLb[0]'], B4); gl.uniform2fv(u['uRLk[0]'], K); } if (u.uNRL) gl.uniform1i(u.uNRL, L.length); }
    gl.uniform3fv(u.uSkyTop, o.skyTop || [0.48, 0.72, 0.91]); gl.uniform3fv(u.uSkyBot, o.skyBot || [0.81, 0.92, 0.98]);
    if(u.uSkyMist)gl.uniform1f(u.uSkyMist,o.immersed||o.cave?0:(o.horizon?.solar?.fog||0)*.042+(o.flakes||0)*.008);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, shTex); gl.uniform1i(u.uSh, 0);
    if (u.uVoxOn) { const field=o.portTarget?lightingData.get(o.portLight):voxT;const on=!!field?.tex&&o.vox!==false; gl.uniform1f(u.uVoxOn, on ? 1 : 0); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_3D, on ? field.tex : null); gl.uniform1i(u.uVox, 1); if (on) { gl.uniform3fv(u.uVoxO, field.o); gl.uniform3fv(u.uVoxS, field.s); } gl.activeTexture(gl.TEXTURE0); }
    gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D,moveTex);gl.uniform1i(u.uShMove,3);
    gl.uniform1i(u.uReceive,0);
    if(u.uGrain)grainLookup(u);
    PP.TRACKS?.bind(gl,u,o.trackView);
    if(castMotion){
      const feet=[],axes=[];
      for(const s of scenes)for(const [x,y,z,h,angle,quad] of s?.feet||[]){
        if(feet.length>=48)break;
        const k=quad?.844:.38;
        feet.push(x,y,z,1/Math.max(.2,h*(quad?.205:.18)));
        axes.push(Math.cos(angle)*k,Math.sin(angle)*k);
      }
      gl.uniform1i(u.uFootN,feet.length/4);
      if(feet.length){
        gl.uniform4fv(u['uFeet[0]'],feet);gl.uniform2fv(u['uFootAxis[0]'],axes);
      }
    }
    gl.activeTexture(gl.TEXTURE9);gl.bindTexture(gl.TEXTURE_2D,beyond||null);
    gl.uniform1i(u.uBeyond,9);gl.uniform1f(u.uDoorSurface,beyond?o.beyond.pk*32+MAT.glow:0);
    gl.uniform2f(u.uDoorSize,W,H);gl.uniform4fv(u.uPortPlane,o.portPlane||[0,0,0,0]);
    gl.activeTexture(gl.TEXTURE0);
    gl.uniform1i(u.uThrough,6);gl.uniform1i(u.uWaterDepth,7);gl.uniform1i(u.uWetFrame,0);
    gl.uniform1i(u.uSheltered,o.cave?1:0);
    gl.uniform1i(u.uCanopy,8);gl.uniform1i(u.uWetOutside,exposure&&o.rain?1:0);
    if(exposure&&o.rain){
      gl.activeTexture(gl.TEXTURE8);gl.bindTexture(gl.TEXTURE_2D,exposure.tex);gl.activeTexture(gl.TEXTURE0);
    }
    gl.uniform1i(u.uGlass,o.lake && !o.mode && !o.cutPass && !o.occ && !o.pickAt ? 1 : 0);
    gl.uniform1i(u.uHands,0);
    if(u.uCells)bindLightCells(u,o);
    if (u.uGP) gl.uniform1f(u.uGP, 0);
    if (u.uSnow) gl.uniform1f(u.uSnow, o.snow ? 1 : 0);
    if(u.uCoast)gl.uniform1f(u.uCoast,o.coast??(o.horizon?.id==='sea'?1:o.horizon?.id==='beach'?2:0));
    if (u.uLake) gl.uniform4fv(u.uLake, o.lake || [0, 0, 0, 0]); if (u.uPond) gl.uniform4fv(u.uPond, o.pond || [0, 0, 0, 0]); if (u.uDay) gl.uniform1f(u.uDay, o.day != null ? o.day : 1); if (u.uStone) gl.uniform3fv(u.uStone, o.stone || [0, 0, -999]); // 湖：圆心、半径、水面高度（水下光斑、发蓝）
    const planes=o.fp&&!o.fullMesh?frustum(o.fp,W,H,o.pickAt,o.portTarget&&o.scissor):null;
    // 密集实景先仅写静态深度，避免花费体素照明和材质采样去绘制被墙或地面挡住的古城。
    if(o.preDepth!==false && o.fp && !o.mode && !o.pickAt && !o.occ && scenes.some(s=>s?.bounds)){
      gl.colorMask(false,false,false,false);
      gl.uniform1i(u.uDepthOnly,1);
      for(const s of scenes)if(s&&!s.stream)submit(s,planes);
      gl.uniform1i(u.uDepthOnly,0);
      gl.colorMask(true,true,true,true);
    }
    for (const s of scenes) {
      if (!s) continue;
      gl.uniform1i(u.uReceive,castMotion&&!s.stream?1:0);
      submit(s,planes);actors(s);
      if(s.school)submitSchool(s.school,planes);
    }
    let haveDepth=false;
    if(ms && o.fp && !o.cel && o.contactShadows!==false && PP.ContactShadows){
      haveDepth=PP.ContactShadows.apply(gl,ms,prog,mk,W,H,o.fp.fov);
    }
    if (o.horizon?.info.loaded && o.fp && !o.mode && !o.pickAt && !o.occ && !o.cutPass && PP.HORIZON) {
      // 主场景深度已写好，玻璃还没有绘制。深度为 1 的远景可从窗户透入。
      try { PP.HORIZON.draw(gl,o,mk); }
      finally { gl.useProgram(prog); gl.activeTexture(gl.TEXTURE0); gl.depthMask(true); }
    }
    gl.uniform1i(u.uReceive,0);
    if (!o.pickAt && !o.mode && u.uGP && (o.fp || o.lake)) {
      if(haveDepth&&o.lake&&PP.ContactShadows.waterColor){
        const [x,y,z]=o.fp.eye,[u0,v0,u1,v1]=o.pond||[];
        const near=u1>u0 ? Math.hypot(x-Math.max(u0,Math.min(u1,x)),y-Math.max(v0,Math.min(v1,y)))<13 || z<o.lake[3] :
          Math.hypot(x-o.lake[0],y-o.lake[1])<o.lake[2]+15;
        if(near&&PP.ContactShadows.waterColor(gl,ms,W,H))gl.uniform1i(u.uWetFrame,1);
      }
      gl.uniform1f(u.uGP, 1); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
      for(const s of scenes){
        if(!s)continue;
        if(s.transparent){
          gl.bindVertexArray(s.vao);gl.drawElements(gl.TRIANGLES,s.transparent,gl.UNSIGNED_INT,0);
        }
        actors(s,true);
      }
      gl.depthMask(true); gl.disable(gl.BLEND); gl.uniform1f(u.uGP, 0); }
    if(o.fp&&!o.mode&&!o.pickAt&&!o.scissor&&!o.occ&&!o.cutPass&&(o.rain||o.flakes)){
      PP.WEATHER3D?.draw(gl,scenes,o,mk,prog,ms||null,W,H,MU,MZ);
    }
    /* 第一人称的手（0.33）：真正的 3D 模型，和场景同一套光照阴影；先清掉深度再画，贴着墙也不会戳进墙里 */
    if (o.vm && !o.pickAt && !o.mode) { gl.uniform1i(u.uHands,1); gl.clear(gl.DEPTH_BUFFER_BIT); if (u.uVoxOn) gl.uniform1f(u.uVoxOn, 0); gl.bindVertexArray(o.vm.vao); gl.drawArrays(gl.TRIANGLES, 0, o.vm.count); }
    gl.bindVertexArray(null);
    if (o.pickAt) {
      // 悬停读回最多保留一个。用户点击始终立即读取当前画面，不能沿用上次准星的结果。
      if(o.hover && !hoverFailed){
        cancelHover();
        if(!hoverBuffer)hoverBuffer=gl.createBuffer();
        gl.bindBuffer(gl.PIXEL_PACK_BUFFER,hoverBuffer);
        gl.bufferData(gl.PIXEL_PACK_BUFFER,4,gl.STREAM_READ);
        gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,0);
        gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null);
        hoverFence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);
        gl.flush();
        if(hoverFence){gl.bindFramebuffer(gl.FRAMEBUFFER,null);return null;}
        hoverFailed=true;
      }
      const px=new Uint8Array(4);
      gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);
      return decodePick(px);
    }
    if (typeof ms !== 'undefined' && ms) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null); gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT, gl.NEAREST); gl.bindFramebuffer(gl.FRAMEBUFFER, null); }
    return cv;
  }
  let hoverBuffer=null,hoverFence=null,hoverFailed=false;
  const decodePick=p=>p[3]?p[0]+256*p[1]:-1;
  function cancelHover(){
    if(!hoverFence)return;
    gl.deleteSync(hoverFence);hoverFence=null;
    // 场景或视角切换时丢弃尚未消费的读回，下一次取色不覆盖在途缓冲。
    if(hoverBuffer){gl.deleteBuffer(hoverBuffer);hoverBuffer=null;}
  }
  function readHover(){
    if(!hoverFence)return -1;
    const status=gl.clientWaitSync(hoverFence,0,0);
    if(status===gl.TIMEOUT_EXPIRED)return null;
    if(status===gl.WAIT_FAILED){cancelHover();hoverFailed=true;return -1;}
    gl.deleteSync(hoverFence);hoverFence=null;
    const px=new Uint8Array(4);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER,hoverBuffer);
    gl.getBufferSubData(gl.PIXEL_PACK_BUFFER,0,px);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null);
    return decodePick(px);
  }
  function alpha(x, y) { if (!gl) return 0; const px = new Uint8Array(4); gl.readPixels(Math.round(x), Math.round(cv.height - y), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return px[3]; }
  /* 体素图：碰撞用的 0.25 格体素，2×2×2 合成一格（实心 1、树叶 0.45 的平均），传成 3D 纹理（线性插值，遮蔽过渡是软的） */
  // 每两格合并为一个受光体素。R 为遮挡物，G 为由上方天空传下来的累计遮挡。
  // 预热时分层计算，传送那一帧仅换已上传的纹理。显存只保留当前和上一个场景。
  let voxT=null;
  const lightingData=new WeakMap(), lightSlots=[];
  function prepareVox(V,vx,vz,ms) {
    if(!V||!ok)return true;
    const nx=Math.ceil(V.nx/2),ny=Math.ceil(V.ny/2),nz=Math.ceil(V.nz/2);
    let state=lightingData.get(V);
    if(state?.tex)return true;
    if(!state){
      state={o:[V.u0,V.v0,V.z0],s:[nx*2*vx,ny*2*vx,nz*2*vz]};
      lightingData.set(V,state);
    }
    const start=performance.now();
    if(!state.data){state.data=new Uint8Array(2*nx*ny*nz);state.z=nz-1;}
    const d=state.data,g=V.g,ax=V.nx,ay=V.ny,az=V.nz;
    const stride=nx*ny*2, layer=ax*ay;
    const table=[0,51,23]; // 实体 1，叶片等软遮挡取 0.45。
    const maxx=ax&~1,maxy=ay&~1,maxz=az&~1;
    for(;state.z>=0;state.z--){
      const k=state.z, z=2*k, ceiling=k===nz-1;
      for(let j=0;j<ny;j++){
        let p=(k*ny+j)*nx*2;
        let a=z*layer+2*j*ax;
        for(let i=0;i<nx;i++,p+=2,a+=2){
          let occ=0;
          if(i*2<maxx && j*2<maxy && z<maxz){
            const b=a+layer;
            occ=table[g[a]]+table[g[a+1]]+table[g[a+ax]]+table[g[a+ax+1]]
               +table[g[b]]+table[g[b+1]]+table[g[b+ax]]+table[g[b+ax+1]];
          }else{
            for(let c=0;c<8;c++){
              const ix=i*2+(c&1),iy=j*2+((c>>1)&1),iz=z+(c>>2);
              if(ix<ax&&iy<ay&&iz<az)occ+=table[g[iz*layer+iy*ax+ix]];
            }
          }
          d[p]=Math.min(255,occ);
          if(!ceiling){
            const hi=p+stride, prev=d[hi+1];
            // 用两侧上方的天空补光，越往下越柔和。
            const sides=(i>0?d[hi-1]:prev)+(i+1<nx?d[hi+3]:prev)
                       +(j>0?d[hi-2*nx+1]:prev)+(j+1<ny?d[hi+2*nx+1]:prev);
            const b=.64*prev+.082*sides;
            d[p+1]=Math.min(255,Math.round(b+(255-b)*d[hi]/255));
          }
        }
      }
      if(ms!=null && performance.now()-start>ms) {state.z--;return false;}
    }
    if(lightSlots.length===2){
      const idx=lightSlots[0]===voxT?1:0;
      const old=lightSlots.splice(idx,1)[0];gl.deleteTexture(old.tex);old.tex=null;old.cpu=null;
    }
    state.tex=gl.createTexture();
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_3D,state.tex);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);
    gl.texImage3D(gl.TEXTURE_3D,0,gl.RG8,nx,ny,nz,0,gl.RG,gl.UNSIGNED_BYTE,d);
    for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_3D,k,gl.LINEAR);
    for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T,gl.TEXTURE_WRAP_R])gl.texParameteri(gl.TEXTURE_3D,k,gl.CLAMP_TO_EDGE);
    gl.bindTexture(gl.TEXTURE_3D,null);
    gl.activeTexture(gl.TEXTURE0);
    if(V.m?.fitting)state.cpu=d;
    state.data=null;
    lightSlots.push(state);
    return true;
  }
  // 家具重新摆放只改变很少的受光格。原始格子两两合并，天空遮蔽从上往下扩散，
  // 每层只跟随上一层有实际变化的矩形。量化结果不再变化时停止，保留天空与水底。
  function reviseLight(V,d,nx,ny,nz,old,next){
    const ax=V.nx,ay=V.ny,az=V.nz,g=V.g,layer=ax*ay,stride=nx*ny*2;
    const table=[0,51,23];
    let loX=nx,loY=ny,loZ=nz,hiX=-1,hiY=-1,hiZ=-1;
    const extent=Array(nz);
    function mark(i,j,z) {
      if(i<loX)loX=i;if(i>hiX)hiX=i;
      if(j<loY)loY=j;if(j>hiY)hiY=j;
      if(z<loZ)loZ=z;if(z>hiZ)hiZ=z;
      if(z===0)return;
      let e=extent[z-1];
      if(!e){extent[z-1]=[i,j,i,j];return;}
      if(i<e[0])e[0]=i;if(j<e[1])e[1]=j;
      if(i>e[2])e[2]=i;if(j>e[3])e[3]=j;
    }
    for(const a of [old,next])for(let t=0;t<a.length;t++){
      const n=a[t]<0?~a[t]:a[t],i=(n%ax)>>1,j=((n/ax)%ay)>>1,z=(n/layer)>>1;
      const p=z*stride+(j*nx+i)*2;
      let occ=0;
      for(let c=0;c<8;c++){
        const x=i*2+(c&1),y=j*2+((c>>1)&1),k=z*2+(c>>2);
        if(x<ax&&y<ay&&k<az)occ+=table[g[k*layer+y*ax+x]];
      }
      occ=Math.min(255,occ);
      if(d[p]===occ)continue;
      d[p]=occ;mark(i,j,z);
    }
    for(let k=hiZ-1;k>=0;k--){
      const e=extent[k];
      if(!e)continue;
      const left=Math.max(0,e[0]-1),right=Math.min(nx-1,e[2]+1);
      for(let j=Math.max(0,e[1]-1);j<=Math.min(ny-1,e[3]+1);j++){
        for(let i=left;i<=right;i++){
          const p=k*stride+(j*nx+i)*2,hi=p+stride,prev=d[hi+1];
          const sides=(i>0?d[hi-1]:prev)+(i+1<nx?d[hi+3]:prev)
                     +(j>0?d[hi-2*nx+1]:prev)+(j+1<ny?d[hi+2*nx+1]:prev);
          const b=.64*prev+.082*sides;
          const value=Math.min(255,Math.round(b+(255-b)*d[hi]/255));
          if(d[p+1]===value)continue;
          d[p+1]=value;mark(i,j,k);
        }
      }
    }
    if(hiX<0)return null;
    return [loX,loY,loZ,hiX-loX+1,hiY-loY+1,hiZ-loZ+1];
  }
  function updateVox(V,old,next){
    const state=lightingData.get(V);
    if(!state)return;
    if(!state.tex){state.data=null;return;}
    if(!state.cpu)return;
    const nx=Math.ceil(V.nx/2),ny=Math.ceil(V.ny/2),nz=Math.ceil(V.nz/2);
    const box=reviseLight(V,state.cpu,nx,ny,nz,old,next);
    if(!box)return;
    const [x,y,z,w,h,d]=box;
    gl.activeTexture(gl.TEXTURE1);
    try{
      gl.bindTexture(gl.TEXTURE_3D,state.tex);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);
      gl.pixelStorei(gl.UNPACK_ROW_LENGTH,nx);
      gl.pixelStorei(gl.UNPACK_IMAGE_HEIGHT,ny);
      gl.texSubImage3D(gl.TEXTURE_3D,0,x,y,z,w,h,d,gl.RG,gl.UNSIGNED_BYTE,state.cpu,((z*ny+y)*nx+x)*2);
    }finally{
      gl.pixelStorei(gl.UNPACK_ROW_LENGTH,0);
      gl.pixelStorei(gl.UNPACK_IMAGE_HEIGHT,0);
      gl.activeTexture(gl.TEXTURE0);
    }
  }
  function setVox(V,vx,vz) {
    if(!init()||!V)return;
    prepareVox(V,vx,vz,null);
    voxT=lightingData.get(V);
  }
  PP.g3 = { primeWorld,worldStage,fullWorld,staticIndex,stageUpload,releaseWindow:()=>{if(gl)PP.DOORWAY?.drop(gl);},actorBatch, cancelHover, readHover, prepareVox, updateVox, setVox, Mesh, MAT, hex, init, upload, release, draw, alpha, canvas: () => cv, ok: () => init() };
  (PP.geometryModules ||= {}).isle3d = loadIsle3d;
})();
