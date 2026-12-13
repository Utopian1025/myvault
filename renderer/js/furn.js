// 小屋的家具：每件都是 3D 模型（和房子同一套方块 / 圆柱 / 布料材质），可以自由摆放、转向、收起来。
// 摆放存在 econ 数据里：E().layout = [{ f: 家具种类, u, v, r: 朝向 0~3, lv: 0 楼下 / 1 阁楼 }]
// 朝向：r=0 正面朝 +v（朝门那边），r=1 朝 -u，r=2 朝 -v（朝里墙），r=3 朝 +u
(function () {
  const PP = (window.PP = window.PP || {});
  const g3 = PP.g3, M = g3.MAT;
  const DARK = '#8a5a3a', COPPER = '#b0704a';

  // 把“家具自己的坐标”（中心在原点，正面朝 +y）转成房间里的坐标
  class TM {
    constructor(m, u, v, r, z, s = 1) { this.m = m; this.u = u; this.v = v; this.r = ((r % 4) + 4) % 4; this.z0 = z; this.s = s; }
    get z() { return this.z0; }
    p(x, y) { const r = this.r, s = this.s; x *= s; y *= s; const [a, b] = r === 0 ? [x, y] : r === 1 ? [-y, x] : r === 2 ? [-x, -y] : [y, -x]; return [this.u + a, this.v + b]; }
    q(pt) { const [a, b] = this.p(pt[0], pt[1]); return [a, b, this.z0 + pt[2] * this.s]; }
    box(x0, y0, z0, x1, y1, z1, ...a) { const A = this.p(x0, y0), B = this.p(x1, y1), s = this.s; this.m.box(Math.min(A[0], B[0]), Math.min(A[1], B[1]), this.z0 + z0 * s, Math.max(A[0], B[0]), Math.max(A[1], B[1]), this.z0 + z1 * s, ...a); return this; }
    cyl(x, y, z0, z1, r0, r1, ...a) { const P = this.p(x, y), s = this.s; this.m.cyl(P[0], P[1], this.z0 + z0 * s, this.z0 + z1 * s, r0 * s, r1 * s, ...a); return this; }
    ball(x, y, z, r, rz, ...a) { const P = this.p(x, y), s = this.s; this.m.ball(P[0], P[1], this.z0 + z * s, r * s, rz * s, ...a); return this; }
    pot(x, y, z, r, ...a) { const P = this.p(x, y), s = this.s; this.m.pot(P[0], P[1], this.z0 + z * s, r * s, ...a); return this; }
    foliage(x, y, z, r, rz, ...a) { const P = this.p(x, y), s = this.s; this.m.foliage(P[0], P[1], this.z0 + z * s, r * s, rz * s, ...a); return this; }
    flower(x, y, z, h, ...a) { const P = this.p(x, y), s = this.s; this.m.flower(P[0], P[1], this.z0 + z * s, h * s, ...a); return this; }
    quad(a, b, c, d, ...x) { this.m.quad(this.q(a), this.q(b), this.q(c), this.q(d), ...x); return this; }
    tri(a, b, c, ...x) { this.m.tri(this.q(a), this.q(b), this.q(c), ...x); return this; }
    disc(x, y, z, rad, face, ...a) { const P = this.p(x, y), f = this.r % 2 ? (face === 'u' ? 'v' : face === 'v' ? 'u' : face) : face; this.m.disc(P[0], P[1], this.z0 + z * this.s, rad * this.s, f, ...a); return this; }
    posts(list, z0, h, col, w) { for (const [x, y] of list) this.box(x - w, y - w, z0, x + w, y + w, z0 + h, col, M.plank); return this; }
  }

  // 浮岛家具共用栗木、青釉和暖黄铜。几何在家具局部完成，沿用原有摆放、碰撞和点选坐标。
  const CHESTNUT = '#704735', WALNUT = '#54362e', PEAR = '#bd8a58';
  const BRASS = '#ca9657', OLD_BRASS = '#936038', JADE = '#4f8178', LINEN = '#ecd6aa';
  const TAU = 2 * Math.PI, ZR = 2.83 / 1.155;
  const tone = (color, k) => [1, 3, 5].map(i => Math.min(1, parseInt(color.slice(i, i + 2), 16) / 255 * k));
  const rod = (t, a, b, r, color, mat = M.flat, end = r, sides = 6) =>
    t.m.stem(t.q(a), t.q(b), r * t.s, end * t.s, color, mat, sides);
  // 车木与拉坯。一行给出起始高度、半径、到下一圈的材质，接合处不重复封盖。
  function turn(t, x, y, profile, n = 8, cap = true) {
    for (let i = 1; i < profile.length; i++) {
      const [z0, r0, c, mat] = profile[i - 1], [z1, r1] = profile[i];
      t.cyl(x, y, z0, z1, r0, r1, c, mat || M.flat, n, cap && i === profile.length - 1);
    }
  }
  // 软垫的边缘略收，滚边单独包一圈，外圈和压痕的法线沿曲面连续。
  function pad(t, x, y, z, w, d, h, color, piping, angle = 0, tuft = false, back = 0) {
    const N = 16, ca = Math.cos(angle), sa = Math.sin(angle);
    // back 为非零时转成立背，d 沿竖直方向、h 沿进深方向，back 是每单位高度的后倾量。
    const P = (a, b, c) => back
      ? t.q([x + a, y + c - back * (d / 2 - b), z + d / 2 - b])
      : t.q([x + ca * a - sa * b, y + sa * a + ca * b, z + c]);
    const pow = v => Math.sign(v) * Math.pow(Math.abs(v), .54);
    const levels = [[.72, 0], [.9, .105], [.977, .29], [.985, .443],
      [1, .475], [1, .54], [.985, .567], [.955, .745], [.80, .93], [.46, 1]];
    if (tuft) levels.push([.19, .959], [.085, .885]);
    const rings = levels.map(([r, up]) => Array.from({length:N}, (_, i) => {
      const a = i * TAU / N, c = Math.cos(a), s = Math.sin(a);
      return P(w * .5 * r * pow(c), d * .5 * r * pow(s), h * up);
    }));
    const normals = rings.map((row, k) => row.map((p, i) => {
      const prev = row[(i + N - 1) % N], next = row[(i + 1) % N];
      const lo = rings[Math.max(0, k - 1)][i], hi = rings[Math.min(k + 1, rings.length - 1)][i];
      const ux = next[0] - prev[0], uy = next[1] - prev[1], uz = (next[2] - prev[2]) / ZR;
      const vx = hi[0] - lo[0], vy = hi[1] - lo[1], vz = (hi[2] - lo[2]) / ZR;
      const v = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
      const l = Math.hypot(...v) || 1;
      return v.map(q => q / l);
    }));
    const shades = levels.map(([r, up]) => tone(color, .77 + up * .26 - (tuft && r < .2 ? .10 : 0)));
    for (let i = 0; i < N; i++) {
      const j = (i + 1) % N, top = rings.length - 1;
      for (let k = 0; k < top; k++) {
        const a = rings[k], b = rings[k + 1], na = normals[k], nb = normals[k + 1];
        const c0 = k === 4 ? piping : shades[k], c1 = k === 4 ? piping : shades[k + 1];
        t.m.triN(a[i], a[j], b[j], na[i], na[j], nb[j], c0, c0, c1, M.cloth);
        t.m.triN(a[i], b[j], b[i], na[i], nb[j], nb[i], c0, c1, c1, M.cloth);
      }
      t.m.tri(rings[0][i], P(0, 0, 0), rings[0][j], shades[0], M.cloth);
      t.m.tri(rings[top][j], P(0, 0, h * levels[top][1]), rings[top][i], shades[top], M.cloth);
    }
    if (tuft && back) t.disc(x, y + h * .91 - back * d / 2, z + d / 2, .057, 'v', piping, M.cloth, 8);
    else if (tuft) t.cyl(x, y, z + h * .876, z + h * .925, .057, .055, piping, M.cloth, 7);
  }

  // 屏风的三扇共用一幅朝霞山水，两面都能看。下扇藏身，上沿透出门廊。
  function paintedScreen(t) {
    const hinge = [[-2.82, -.42], [-.94, .41], [.94, -.41], [2.82, .42]];
    const heights = [6.20, 6.90, 6.20], ink = '#3e6668';
    for (let panel = 0; panel < 3; panel++) {
      const [ax, ay] = hinge[panel], [bx, by] = hinge[panel + 1], top = heights[panel];
      const point = (u, z, f = 0) => [ax + (bx - ax) * u - (by - ay) * f / 2, ay + (by - ay) * u + (bx - ax) * f / 2, z];
      const rail = (a, b, radius, c = CHESTNUT) => rod(t, point(...a), point(...b), radius, c);
      const capHeight = u => top + Math.sin(u * Math.PI) * .46;
      const plank = (x0, x1, z0, z1, d, col) => {
        for (const s of [-d, d]) t.quad(point(x0, z0, s), point(x1, z0, s), point(x1, z1, s), point(x0, z1, s), col);
        for (const z of [z0, z1]) t.quad(point(x0, z, -d), point(x1, z, -d), point(x1, z, d), point(x0, z, d), PEAR);
      };
      plank(.01, .99, .48, 1.08, .082, CHESTNUT);
      plank(.01, .99, 1.08, 4.88, .041, '#ecd3a1');
      plank(.01, .99, 4.88, 5.15, .084, CHESTNUT);
      for (let k = 0; k < 8; k++) {
        const a = k / 8, b = (k + 1) / 8;
        for (const f of [-.065, .065]) t.quad(point(a, capHeight(a), f), point(b, capHeight(b), f),
          point(b, capHeight(b) + .24, f), point(a, capHeight(a) + .24, f), CHESTNUT);
        t.quad(point(a, capHeight(a) + .24, -.065), point(b, capHeight(b) + .24, -.065),
          point(b, capHeight(b) + .24, .065), point(a, capHeight(a) + .24, .065), PEAR);
        t.quad(point(a, capHeight(a), -.065), point(b, capHeight(b), -.065),
          point(b, capHeight(b), .065), point(a, capHeight(a), .065), WALNUT);
      }
      // 铜嵌条托住拱形上枋，留出大块通透的空隙。
      for (const u of [.22, .78]) {
        rail([u, 5.11], [u, capHeight(u) + .06], .037, BRASS);
        rail([u, 5.10], [.50, capHeight(.5) + .04], .032, PEAR);
      }
      for (const s of [-1, 1]) {
        const p = (u, z, f) => point(u, z, f * s);
        const Mtn = (phase, k) => {
          const a = phase * 1.87 + k * 1.5;
          return [3.47, 2.88, 2.18][k] + .39 * Math.cos(a * 2.05) + .23 * Math.sin(a * 4.9) + .08 * Math.sin(a * 13);
        };
        // 圆日与石青远山。实际竖直米制比例折进画稿，正面不会把太阳压扁。
        if (panel === 1) for (let i = 0; i < 18; i++) {
          const sun = k => p(.61 + .16 * Math.cos(k * TAU / 18), 3.85 + .80 * Math.sin(k * TAU / 18), .049);
          t.tri(p(.61, 3.85, .049), sun(i), sun(i + 1), '#d88558');
        }
        for (let k = 0; k < 3; k++) for (let i = 0; i < 12; i++) {
          const a = i / 12, b = (i + 1) / 12, f = .054 + .007 * k;
          t.quad(p(a, 1.08, f), p(b, 1.08, f), p(b, Mtn(b + panel, k), f), p(a, Mtn(a + panel, k), f), ['#afbeaa', '#719b92', ink][k]);
        }
        for (let i = 0; i < 5; i++) {
          const u = .12 + .18 * i, z = Mtn(u + panel, 2), h = .25 + .52 * Math.abs(Math.sin((panel * 7 + i) * 7.1));
          for (const [height, w] of [[.64, .061], [1, .042]]) t.tri(p(u - w, z - .14 + (height - .64) * h, .078),
            p(u + w, z - .14 + (height - .64) * h, .078), p(u, z + h * height, .078), ink);
        }
        for (const z of [.7, 1.10, 4.82]) t.quad(p(.02, z, .088), p(.98, z, .088), p(.98, z + .053, .088), p(.02, z + .053, .088), BRASS, M.metal);
      }
    }
    hinge.forEach(([x, y], i) => {
      const h = i === 0 || i === 3 ? 6.56 : 7.26;
      t.cyl(x, y, 0, h, .098, .084, WALNUT, M.plank, 7);
      t.cyl(x, y, 0, .22, .122, .112, OLD_BRASS, M.metal, 7);
      for (const z of [1.12, 4.75, h - .16]) t.cyl(x, y, z, z + .18, .115, .115, BRASS, M.metal, 7);
    });
  }

  // 同一枝花有两段茎、成对的叶脉和一个朝向明确的花冠。茎从窄瓶口向外展。
  function blossom(t, root, head, r, color, seed) {
    const [x, y, z] = head, a = seed * 2.4, tilt = .28 + .15 * (seed % 3);
    const mid = [root[0] * .46 + x * .54, root[1] * .46 + y * .54, z * .56 + root[2] * .44];
    rod(t, root, mid, r * .075, '#4c7751', M.flat, r * .065, 4);
    rod(t, mid, head, r * .065, '#608958', M.flat, r * .05, 4);
    for (const b of [a, a + 2.7]) {
      const c = Math.cos(b), s = Math.sin(b);
      const leaf = (u, v, h) => [mid[0] + r * (u * c - v * s), mid[1] + r * (u * s + v * c), mid[2] + r * ZR * h];
      const tip = leaf(1.16, .1, .38), ridge = leaf(.62, 0, .44);
      t.quad(mid, leaf(.46, -.34, .3), tip, ridge, '#4b805e', M.leaf);
      t.quad(mid, ridge, tip, leaf(.49, .34, .26), '#80a464', M.leaf);
    }
    const c = Math.cos(a), s = Math.sin(a), ct = Math.cos(tilt), st = Math.sin(tilt);
    const at = (u, v, h) => [x + r * ((u * ct + h * st) * c - v * s),
      y + r * ((u * ct + h * st) * s + v * c), z + ZR * r * (h * ct - u * st)];
    const shadow = tone(color, .86), edge = tone(color, 1.09);
    for (let i = 0; i < 6; i++) {
      const b = i * TAU / 6, cb = Math.cos(b), sb = Math.sin(b);
      const p = (u, v, h) => at(cb * u - sb * v, sb * u + cb * v, h);
      const core = p(.05, 0, -.04), left = p(.59, -.32, .20), right = p(.59, .32, .20);
      const tipL = p(.894, -.244, .33), tipR = p(.894, .244, .33), tip = p(1.034, 0, .372), fold = p(.61, 0, .12);
      t.tri(core, left, fold, shadow);
      t.tri(core, fold, right, color);
      t.quad(left, tipL, tip, fold, color);
      t.quad(fold, tip, tipR, right, edge);
      t.tri(tipL, p(1.013, -.134, .371), tip, edge);
      t.tri(tip, p(1.013, .134, .371), tipR, edge);
      t.tri(p(.04, 0, -.14), p(.45, -.13, .055), p(.45, .13, .055), '#6e8c4d');
    }
    const center = (i, r, h) => at(r * Math.cos(i * TAU / 8), r * Math.sin(i * TAU / 8), h);
    for (let i = 0; i < 8; i++) {
      t.quad(center(i, .193, -.08), center(i + 1, .193, -.08),
        center(i + 1, .218, .107), center(i, .218, .107), '#c2843d');
      t.tri(center(i, .218, .107), center(i + 1, .218, .107), at(0, 0, .194), i % 2 ? '#edb54f' : '#ffda69');
    }
  }
  function bouquet(t) {
    turn(t, 0, 0, [
      [0, .64, WALNUT], [.19, .66, PEAR], [.29, .56, CHESTNUT], [.55, .43, BRASS, M.metal],
      [.66, .40, CHESTNUT, M.plank], [1.04, .23, CHESTNUT, M.plank], [2.56, .18, PEAR],
      [2.68, .30, WALNUT], [2.82, .34, CHESTNUT], [3.03, .67, WALNUT], [3.20, .72, PEAR], [3.31, .68]
    ]);
    // 白釉鼓腹瓶，窄颈与脊线上的金釉收边。
    turn(t, 0, 0, [
      [3.31, .30, '#487573'], [3.45, .31, LINEN], [3.51, .38, '#bcd5c6'], [3.81, .51, '#d9e9d9'],
      [4.11, .53, '#e2edda'], [4.39, .47, '#d8e3ce'], [4.66, .29, JADE], [4.86, .235, JADE],
      [5.05, .23, BRASS, M.metal], [5.15, .285]
    ], 10, false);
    t.cyl(0, 0, 5.05, 5.16, .19, .21, '#3f6258', M.flat, 8);
    for (let i = 0; i < 12; i++) {
      const p = (a, r, z) => [r * Math.cos(a), r * Math.sin(a), z], a = i * TAU / 12;
      t.tri(p(a - .20, .392, 3.51), p(a + .20, .392, 3.51), p(a, .538, 3.88), JADE);
      t.tri(p(a - .1, .518, 3.83), p(a + .1, .518, 3.83), p(a, .543, 4.14), BRASS, M.metal);
    }
    const flowers = [[-.39, -.32, 6.49, .29, '#d7695d'], [.12, -.46, 6.20, .25, '#ffdf97'],
      [.49, .05, 6.80, .28, '#f7d5ac'], [-.38, .21, 6.08, .30, '#fcdfa2'],
      [.19, .42, 6.29, .33, '#e88a70'], [-.11, .06, 7.07, .29, '#f2aa8b']];
    flowers.forEach(([x, y, z, r, c], i) => blossom(t, [x * .17, y * .17, 5.11], [x, y, z], r, c, i + 1));
  }
  function flowerRack(t) {
    for (const x of [-1.53, 1.53]) {
      for (const y of [-.76, .74]) t.cyl(x, y, 0, .17, .112, .107, BRASS, M.metal, 6);
      rod(t, [x, -.76, .09], [x, -.50, 7.04], .091, CHESTNUT);
      rod(t, [x, .74, .09], [x, -.5, 6.75], .086, PEAR);
    }
    for (let i = 0; i < 3; i++) {
      const y = .45 - .45 * i, z = .85 + 2.55 * i;
      t.box(-1.69, y - .425, z, 1.69, y + .425, z + .24, CHESTNUT, M.plank, PEAR);
      t.box(-1.65, y + .426, z + .055, 1.65, y + .43, z + .144, BRASS, M.metal);
      for (let j = 0; j < 3; j++) {
        const x = (j - 1) * 1.04;
        t.cyl(x, y, z + .24, z + 1, .23, .31, [JADE, '#b7624d', '#e4c58d'][(j + i) % 3], M.flat, 7);
        t.cyl(x, y, z + 1, z + 1.12, .35, .35, LINEN, M.flat, 7, true, '#584936');
        blossom(t, [x, y, z + 1.08], [x + .13 * Math.sin(i + j * 5), y, z + 1.77 + .29 * (j % 2)],
          .225 + .052 * (j % 2), ['#f0b773', '#e27e6c', '#fce6b3'][(2 * j + i) % 3], 3 * i + j);
      }
    }
  }

  // 地毯的图样均在织面上。把包边、经线和四方叶纹压在一步能迈过的高度内。
  function wovenRug(t, square) {
    const x = square ? 4 : 4.74, y = square ? 3 : 1.5;
    const field = square ? '#467775' : '#b45c48', dark = square ? '#294f55' : '#793f38';
    const band = (w, d, z, c) => t.quad([-w, -d, z], [w, -d, z], [w, d, z], [-w, d, z], c, M.cloth);
    const diamond = (a, b, z, w, d, c) => t.quad([a - w, b, z], [a, b - d, z], [a + w, b, z], [a, b + d, z], c, M.cloth);
    t.box(-x, -y, 0, x, y, .13, dark, M.cloth);
    band(x - .055, y - .055, .145, '#cc9257');
    band(x - .11, y - .11, .16, dark);
    band(x - .28, y - .28, .175, LINEN);
    band(x - .34, y - .34, .19, field);
    for (const sy of [-1, 1]) {
      const n = square ? 17 : 21;
      for (let i = 0; i < n; i++) diamond((2 * i / (n - 1) - 1) * (x - .35), sy * (y - .19),
        .174, .125, .058, i % 2 ? '#d29958' : LINEN);
    }
    for (let j = -1; j <= 1; j++) {
      const cx = j * (square ? 2.32 : 2.88), s = square ? 1.10 : .97;
      for (let i = square ? -1 : 0; i <= (square ? 1 : 0); i++) {
        const cy = i * 1.68, a = i || j ? '#e5b170' : LINEN;
        diamond(cx, cy, .203, 1.15 * s, .88, dark);
        diamond(cx, cy, .215, 1.04 * s, .80, a);
        diamond(cx, cy, .227, .855 * s, .65, i || j ? field : JADE);
        for (const sign of [-1, 1]) {
          diamond(cx + .445 * sign, cy, .241, .244, .116, a);
          diamond(cx, cy + .35 * sign, .241, .123, .172, a);
        }
        diamond(cx, cy, .253, .158, .155, '#f8d690');
      }
    }
    if (!square) for (const sign of [-1, 1]) {
      for (const pos of [1.44, 4.18]) diamond(pos * sign, 0, .212, .246, .46, '#e6ad6b');
      for (let i = 0; i < 20; i++) {
        const y0 = -1.39 + i * .144, end = (4.966 + .028 * Math.sin(i * 7)) * sign;
        t.quad([x * sign, y0, .127], [end, y0 + .018, .069], [end, y0 + .099, .069],
          [x * sign, y0 + .126, .127], i % 2 ? '#c99464' : LINEN, M.cloth);
      }
    }
  }

  function floorCushions(t) {
    pad(t, -1.82, .34, 0, 1.84, 1.80, 1.25, '#e4b368', LINEN, .08, true);
    pad(t, 1.81, .38, 0, 1.84, 1.79, 1.22, '#638b91', '#e2c694', -.13, true);
    pad(t, 0, -.55, 0, 1.83, 1.73, 1.40, '#c77666', '#f0c990', .07, true);
  }

  // 弧脚沿地面逐渐翘起，椅背与扶手在同一条后腿上汇合。座面高度跟 seat 一致。
  function rockingChair(t, fabric) {
    const z = fabric ? 3.4 : 3.6, wood = fabric ? CHESTNUT : '#805a39';
    for (const x of [-1.42, 1.42]) {
      const runner = (k, dx, dz) => {
        const u = k / 4 - 1;
        return [x + dx, u * 1.46, u * u * .70 + dz];
      };
      for (let i = 0; i < 8; i++) {
        for (const b of [-.12, .12]) t.quad(runner(i, b, 0), runner(i + 1, b, 0),
          runner(i + 1, b, .32), runner(i, b, .32), wood);
        for (const h of [0, .32]) t.quad(runner(i, -.12, h), runner(i + 1, -.12, h),
          runner(i + 1, .12, h), runner(i, .12, h), h ? PEAR : WALNUT);
      }
      for (const i of [0, 8]) t.quad(runner(i, -.12, 0), runner(i, .12, 0), runner(i, .12, .32), runner(i, -.12, .32), BRASS);
      for (const y of [-.82, .90]) {
        rod(t, [x, y, .50], [x, y, 4.80], .12, wood, M.plank);
        for (const h of [.69, 4.41]) t.cyl(x, y, h, h + .14, .144, .144, BRASS, M.metal, 7);
      }
      rod(t, [x, -.82, 4.73], [x, -1.21, 8.19], .115, wood, M.plank, .144);
      t.cyl(x, -1.21, 8.13, 8.48, .151, .107, BRASS, M.metal, 7);
      t.box(x - .165, -1.06, 4.66, x + .165, 1.12, 4.96, wood, M.flat, PEAR);
    }
    for (const y of [-.84, .9]) rod(t, [-1.42, y, 1.21], [1.42, y, 1.21], .105, WALNUT);
    t.box(-1.49, -1.05, z - .99, 1.49, 1.23, z - .59, wood, M.plank, PEAR);
    for (let i = -3; i <= 3; i++) {
      const x = i * .37;
      rod(t, [x, -.89, z - .6], [x, -1.22, 7.78 + .43 * (1 - i * i / 9)], .073, PEAR, M.flat, .098);
    }
    for (let i = 0; i < 10; i++) {
      const arch = k => [(k / 5 - 1) * 1.41, -1.23, 7.77 + .41 * Math.sin(k * Math.PI / 10)];
      rod(t, arch(i), arch(i + 1), .215, wood, M.flat, .215, 8);
    }
    if (fabric) {
      pad(t, 0, .15, z - .61, 2.56, 2.2, .64, '#be6955', '#f1bf83');
      pad(t, 0, -.955, z - .124, 2.56, 3.72, .668, '#527d79', '#d6b47e', 0, true, .057);
    } else {
      for (let j = 0; j < 6; j++) t.box(-1.27, -.95 + j * .36, z - .59, 1.27, -.615 + j * .36, z, PEAR, M.plank);
    }
  }
  function linenLamp(t, low) {
    const h = low ? 8.45 : 11.42, r = low ? .94 : .878, bottom = h - 2.67;
    if (low) {
      turn(t, 0, 0, [[0, .60, WALNUT], [.171, .645, BRASS, M.metal], [.313, .557, JADE], [.72, .614, '#709b88'],
        [1.50, .718, '#9ebba1'], [1.72, .69, JADE], [2.48, .364, '#38716c'],
        [2.84, .306, BRASS, M.metal], [3.06, .262, WALNUT], [3.48, .154, BRASS, M.metal],
        [bottom - .32, .107, OLD_BRASS, M.metal], [bottom + .5, .085]]);
    } else {
      turn(t, 0, 0, [[0, .79, WALNUT], [.18, .82, BRASS, M.metal], [.28, .77, JADE, M.metal],
        [.48, .52, OLD_BRASS, M.metal], [.58, .26, JADE, M.metal], [.96, .19, BRASS, M.metal],
        [1.11, .12, WALNUT], [bottom - 1.20, .081, BRASS, M.metal], [bottom - 1.08, .12, JADE, M.metal],
        [bottom - .43, .21, BRASS, M.metal], [bottom - .3, .18, OLD_BRASS, M.metal], [bottom + .5, .085]]);
    }
    // 褶幅向上收窄。内侧能看到灯泡和三根支架，不用一整块发光圆锥。
    const n = 24, shade = (i, a, z) => [Math.cos(i * TAU / n) * a * r, Math.sin(i * TAU / n) * a * r, z];
    for (let i = 0; i < n; i++) {
      const p = (j, up) => shade(j, (up ? .57 : .994) * (j % 2 ? .938 : 1), up ? h - .52 : bottom + .10);
      t.quad(p(i, 0), p(i + 1, 0), p(i + 1, 1), p(i, 1), i % 2 ? '#e4ab65' : '#ffc57a', M.glow);
      if (i % 4 === 0) rod(t, p(i, 0), p(i, 1), .017, OLD_BRASS, M.metal, .015, 4);
      if (i % 8 === 0) rod(t, [0, 0, bottom + .32], p(i, 0), .024, CHESTNUT, M.metal, .022, 4);
    }
    t.cyl(0, 0, bottom, bottom + .13, r, r, OLD_BRASS, M.metal, 14, false);
    t.cyl(0, 0, h - .58, h - .44, .577 * r, .577 * r, BRASS, M.metal, 14, true, '#956843');
    t.cyl(0, 0, h - .44, h - .17, .334, .11, JADE, M.metal, 8);
    t.cyl(0, 0, h - .17, h, .091, .08, BRASS, M.metal, 7);
    t.cyl(0, 0, bottom + .16, bottom + .60, .13, .195, '#ffde91', M.glow, 8);
    t.cyl(.59, .14, bottom - 1.18, bottom + .22, .022, .022, OLD_BRASS, M.metal, 4);
    t.cyl(.59, .14, bottom - 1.41, bottom - 1.15, .051, .08, BRASS, M.metal, 6);
  }
  // 沿着线团的弧度缠上几根同色线，保留不同方向的绕线纹理。
  function woolBall(t, x, y, z, r, col, angle) {
    const p = (u, v, a) => [x + r * (Math.cos(angle) * u - Math.sin(angle) * v),
      y + r * (Math.sin(angle) * u + Math.cos(angle) * v), z + ZR * a * r];
    const N = 12, rows = 8;
    const q = (i, j) => {
      const a = Math.PI * (i / rows - .5), b = j * TAU / N, s = Math.sin(a), c = Math.cos(a);
      // 放倒纱球的极轴，线束从球顶跨过。
      return p(s, c * Math.cos(b), c * Math.sin(b));
    };
    for (let i = 0; i < rows; i++) {
      const c = tone(col, [.77, .88, .97, .89, 1.04, .95, .82, .71][i]);
      for (let j = 0; j < N; j++) {
        if (i) t.tri(q(i, j), q(i + 1, j), q(i, j + 1), c, M.cloth);
        if (i !== rows - 1) t.tri(q(i, j + 1), q(i + 1, j), q(i + 1, j + 1), c, M.cloth);
      }
    }
    for (const b of [-.24, -.08, .08]) {
      const w = j => {
        const a = (j / 8 - .5) * Math.PI, R = Math.sqrt(1 - b * b) * 1.018;
        return p(R * Math.sin(a) * .83 - b * .56, R * Math.sin(a) * .56 + b * .83, R * Math.cos(a));
      };
      for (let j = 0; j < 8; j++) rod(t, w(j), w(j + 1), .032, tone(col, 1.14), M.cloth, .032, 4);
    }
  }
  function yarnBasket(t) {
    turn(t, 0, 0, [[0, 1.10, CHESTNUT], [.17, 1.24, PEAR], [.57, 1.31, '#b27a46'],
      [1.24, 1.42, '#815730'], [1.40, 1.42, LINEN], [1.52, 1.44, '#815730'], [1.67, 1.385]], 11, false);
    t.cyl(0, 0, .13, 1.36, 1.16, 1.35, '#765435', M.flat, 11);
    for (let i = 0; i < 32; i++) {
      const w = (k, r, h) => [r * Math.cos(k * TAU / 32), r * Math.sin(k * TAU / 32), h];
      t.quad(w(i, 1.251, .22), w(i + .63, 1.251, .22), w(i + 1.66, 1.43, 1.25), w(i + 1, 1.43, 1.25), '#d79f5e');
    }
    for (let j = 0; j < 4; j++) {
      const a = TAU * j / 4 + .32;
      woolBall(t, Math.cos(a) * .826, Math.sin(a) * .826, 1.74, .552, ['#ce6e5e', '#e4b354', '#568884', '#c58782'][j], a * 1.41);
    }
    for (const s of [-1, 1]) {
      rod(t, [-s * .22, 0, 1.48], [s * .58, -.17, 4.18], .048, LINEN, M.flat, .054);
      t.cyl(s * .58, -.17, 4.15, 4.30, .085, .09, BRASS, M.metal, 6);
    }
  }

  // 吊兰由三根绳吊在有配重的支架上。沿中脉折出浅色叶缘，长叶自然垂落到盆外。
  function hangingIvy(t) {
    const x = .15;
    turn(t, -.18, 0, [[0, .95, WALNUT], [.22, .96, PEAR], [.33, .90, CHESTNUT], [.39, .87]]);
    turn(t, -.91, 0, [[.29, .17, OLD_BRASS, M.metal], [1.21, .14, CHESTNUT],
      [8.23, .095, BRASS, M.metal], [8.45, .13, CHESTNUT], [9.91, .11, PEAR], [10.12, .076]], 7);
    rod(t, [-.91, 0, 8.34], [-.3, 0, 9.75], .063, OLD_BRASS, M.metal);
    t.box(-1.06, -.089, 9.65, .42, .089, 9.96, CHESTNUT, M.flat, PEAR);
    t.cyl(x, 0, 9.28, 9.67, .08, .053, BRASS, M.metal, 6);
    for (let i = 0; i < 3; i++) {
      const a = i * TAU / 3;
      rod(t, [x, 0, 9.32], [x + .55 * Math.cos(a), .55 * Math.sin(a), 6.34], .022, LINEN, M.cloth, .022, 4);
    }
    turn(t, x, 0, [[5.08, .29, '#864c3c'], [5.27, .38, '#bc7053'], [5.86, .50, '#d08860'],
      [6.00, .52, JADE], [6.05, .58, JADE], [6.30, .58, LINEN], [6.37, .56]], 9);
    t.cyl(x, 0, 6.37, 6.39, .5, .5, '#503f33', M.soil, 9);
    for (let i = 0; i < 15; i++) {
      const a = .23 + i * 2.4, c = Math.cos(a), s = Math.sin(a);
      const outer = i < 9, l = (outer ? .904 : .60) + .1 * Math.sin(7 * i);
      const p = (u, v) => {
        const r = l * Math.sin(u * 1.76), w = Math.sin(Math.PI * (.05 + u * .90)) * v;
        const z = 6.345 + u * (outer ? 5.37 : 4.24) - u * u * ((outer ? 7.34 : 3.53) + .49 * Math.cos(i));
        return [x + r * c - w * s, r * s + w * c, z - Math.abs(w) * .89];
      };
      for (let j = 0; j < 6; j++) {
        const a = j / 6, b = (j + 1) / 6;
        for (const side of [-1, 1]) t.quad(p(a, 0), p(a, .119 * side), p(b, .119 * side), p(b, 0),
          side < 0 ? '#468064' : i % 2 ? '#82a958' : '#b0c879', M.leaf);
      }
    }
  }

  // 板材窄倒角。顶面保留材质，开槽与收边只在板侧。
  function board(t, x, y, w, d, z, h, c = CHESTNUT, top = PEAR, mat = M.plank) {
    const b = Math.min(.095, d * .07, w * .07), e = Math.min(h * .20, .108);
    const ring = (r, a) => {
      const u = w / 2 - r, v = d / 2 - r;
      return [[-u + b, -v], [u - b, -v], [u, -v + b], [u, v - b],
        [u - b, v], [-u + b, v], [-u, v - b], [-u, -v + b]].map(([i, j]) => [x + i, y + j, z + a]);
    };
    const lo = ring(.035, 0), mid = ring(0, e), hi = ring(0, h - e), rim = ring(.045, h);
    for (let i = 0; i < 8; i++) {
      const k = (i + 1) % 8;
      t.quad(lo[i], lo[k], mid[k], mid[i], WALNUT);
      t.quad(mid[i], mid[k], hi[k], hi[i], c);
      t.quad(hi[i], hi[k], rim[k], rim[i], top);
      t.tri([x, y, z + h], rim[i], rim[k], top, mat);
      t.tri([x, y, z], lo[k], lo[i], c);
    }
  }
  function brassPull(t, x, y, z, w) {
    for (const s of [-1, 1]) {
      const a = x + s * w / 2;
      t.disc(a, y + .009, z, .079, 'v', BRASS, M.metal);
      rod(t, [a, y, z], [a, y + .106, z - .054], .042, OLD_BRASS, M.metal);
    }
    rod(t, [x - w / 2, y + .106, z - .054], [x + w / 2, y + .106, z - .054], .079, BRASS, M.metal);
  }
  function writingLamp(t, x, y, z) {
    turn(t, x, y, [[z, .414, JADE, M.metal], [z + .135, .408, BRASS, M.metal],
      [z + .243, .30, OLD_BRASS, M.metal], [z + .37, .14, BRASS, M.metal], [z + .57, .10]], 7);
    t.cyl(x, y, z + .5, z + 2.04, .064, .057, BRASS, M.metal, 7);
    t.cyl(x, y, z + 1.38, z + 1.70, .090, .163, '#ffdc94', M.glow, 7);
    turn(t, x, y, [[z + 1.54, .60, BRASS, M.metal], [z + 1.63, .59, JADE, M.metal],
      [z + 2.27, .41, '#648e81', M.metal], [z + 2.43, .26, BRASS, M.metal], [z + 2.52, .118]]);
    t.cyl(x, y, z + 2.52, z + 2.69, .09, .076, WALNUT, M.metal, 7);
  }
  // 打开的手记，书脊处略下陷。两页文字随纸面弧度起伏，红布书签伸出书外。
  function journal(t, x, y, z, w) {
    const p = (u, v, h) => [x + w * u, y + w * v, z + w * h];
    const curve = [0, .23, .51, .8, 1], up = [.20, .32, .36, .318, .24];
    t.box(...p(-1.057, -.79, 0), ...p(1.057, .79, .078), '#873e38', M.cloth);
    for (const sign of [-1, 1]) {
      const q = (i, v, offset = 0) => p(curve[i] * sign, v, up[i] + offset);
      for (let i = 0; i < 4; i++) {
        t.quad(q(i, -.74), q(i + 1, -.74), q(i + 1, .74), q(i, .74), i ? '#f5e6c5' : '#e8d2a6');
        for (const v of [-.74, .74]) t.quad(q(i, v), q(i + 1, v), p(sign * curve[i + 1], v, .078),
          p(sign * curve[i], v, .078), '#d2ad78');
      }
      t.quad(q(4, -.74), q(4, .74), p(sign, .74, .078), p(sign, -.74, .078), LINEN);
      for (let j = 0; j < (sign > 0 ? 4 : 6); j++) {
        const v = -.51 + .167 * j, c = !j ? '#a26045' : '#897765';
        for (let i = 1; i < ((j + sign) % 3 ? 3 : 2); i++) t.quad(q(i, v, .014), q(i + 1, v, .014),
          q(i + 1, v + .033, .015), q(i, v + .033, .015), c);
      }
    }
    t.quad(p(.01, .20, .234), p(.104, .20, .284), p(.104, .76, .284), p(.01, .76, .234), '#ad4438', M.cloth);
    t.quad(p(.01, .76, .234), p(.104, .76, .284), p(.104, .94, .061), p(.01, .94, .048), '#bc503f', M.cloth);
  }
  function writingDesk(t, plain) {
    const hw = plain ? 3 : 2.50, hd = plain ? 2.3 : 1.50, z = 5.62;
    for (const x of [hw - .31, .31 - hw]) for (const y of [hd - .29, .29 - hd]) {
      turn(t, x, y, [[0, .118, OLD_BRASS, M.metal], [.23, .131, CHESTNUT], [3.90, .175, PEAR],
        [4.06, .195, CHESTNUT], [z - .41, .184]], 6, false);
    }
    board(t, 0, 0, 2 * hw, 2 * hd, z - .52, .52);
    t.box(.29 - hw, .29 - hd, 4.02, hw - .29, hd - .29, z - .50, WALNUT);
    for (const sign of [-1, 1]) {
      const x = (hw - .39) / 2 * sign;
      t.box(x - hw / 2 + .25, hd - .36, 4.09, x + hw / 2 - .25, hd - .19, 5.04, PEAR, M.plank);
      brassPull(t, x, hd - .19, 4.63, .65);
    }
    t.box(-1.81, -.83, z, 1.18, 1.17, z + .054, JADE, M.cloth);
    journal(t, -.32, .139, z + .054, 1.02);
    if (!plain) {
      writingLamp(t, 1.64, -.76, z);
      turn(t, 1.61, .43, [[z, .23, '#375467'], [z + .37, .24, '#59737d'], [z + .52, .121, BRASS],
        [z + .60, .131]], 7);
      rod(t, [1.61, .43, z + .57], [1.93, .37, z + 1.92], .026, WALNUT, M.flat, .042);
      rod(t, [1.88, .38, z + 1.66], [2.03, .35, z + 2.36], .090, '#648d83', M.flat, .019);
    } else {
      teaCup(t, 1.78, .61, z);
    }
  }
  function teaCup(t, x, y, z) {
    t.cyl(x, y, z, z + .123, .37, .49, JADE, M.flat, 8);
    turn(t, x, y, [[z + .123, .174, BRASS], [z + .21, .206, '#f3e4c8'], [z + .47, .28, '#f8ebd3'],
      [z + .74, .292, JADE], [z + .79, .298]], 7);
    t.cyl(x, y, z + .79, z + .797, .269, .269, '#90522f', M.flat, 7);
    for (let i = 0; i < 5; i++) {
      const p = k => [x + .25 + .166 * Math.sin(Math.PI * k / 5), y, z + .49 + .174 * Math.cos(Math.PI * k / 5)];
      rod(t, p(i), p(i + 1), .039, LINEN, M.flat, .039, 4);
    }
  }
  function kitchenRack(t) {
    const frame = '#46545b';
    for (const x of [-1.79, 1.79]) {
      t.box(x - .18, -.60, 0, x + .18, .60, .28, WALNUT, M.flat, PEAR);
      turn(t, x, 0, [[.17, .157, BRASS, M.metal], [.57, .117, frame], [3.94, .087, OLD_BRASS],
        [4.08, .155, BRASS, M.metal], [4.21, .096, frame], [8.76, .091, BRASS], [9.12, .127]], 7);
      rod(t, [x, 0, 7.72], [x * .72, 0, 8.78], .048, OLD_BRASS, M.metal);
    }
    t.box(-1.99, -.116, 8.7, 1.99, .116, 9.018, CHESTNUT, M.flat, PEAR);
    for (let j = 0; j < 3; j++) {
      const x = 1.08 * (j - 1), z = [5.69, 4.96, 5.9][j], r = [.405, .545, .38][j];
      const c = ['#ad6042', '#547b77', '#d59252'][j];
      // 提梁吊在挂钩上。锅体、卷边、盖钮和底面各有自己的轮廓。
      t.cyl(x, 0, 8.41, 8.81, .038, .038, BRASS, M.metal, 5);
      t.cyl(x, 0, 8.33, 8.49, .063, .063, frame, M.metal, 6);
      const arch = k => [x, r * .99 * Math.cos(k * Math.PI / 8), z + 1.07 + (7.36 - z) * Math.sin(k * Math.PI / 8)];
      for (let i = 0; i < 8; i++) rod(t, arch(i), arch(i + 1), .044, frame, M.metal, .044, 5);
      turn(t, x, 0, [[z, r * .66, frame], [z + .15, r * .86, c, M.metal], [z + .43, r, c, M.metal],
        [z + 1.10, r * .98, LINEN, M.metal], [z + 1.23, r * 1.04, frame, M.metal], [z + 1.31, r, BRASS, M.metal],
        [z + 1.32, r * .94]], 8);
      t.cyl(x, 0, z + 1.31, z + 1.53, r * .924, r * .31, c, M.metal, 8);
      t.cyl(x, 0, z + 1.53, z + 1.74, .08, .114, WALNUT, M.flat, 6);
      for (let k = 0; k < 14; k++) {
        const p = i => [x + r * .66 * Math.cos(TAU * i / 14), r * .66 * Math.sin(TAU * i / 14), z];
        t.tri([x, 0, z], p(k + 1), p(k), frame, M.metal);
      }
    }
  }

  // 图书室的小地球仪与传送地图共用海岸线和气候，按经纬度采色一次。
  let atlas = null;
  function deskGlobe(t) {
    const cols = 36, rows = 18, z = 5.94, radius = .941;
    if (!atlas && PP.GLOBE) {
      atlas = Array.from({length:rows + 1}, (_, j) => Array.from({length:cols}, (_, i) => {
        const rgb = tone(PP.GLOBE.biome(i * 360 / cols - 180, j * 180 / rows - 90), .88);
        const water = rgb[2] - rgb[0] > .26 && rgb[1] > rgb[0];
        return { water, color: [rgb[0] + .071, rgb[1] + .043, rgb[2] + .017] };
      }));
    }
    const ring = (u, v, h) => [u * .94 + h * .3412, v, -u * .3412 + h * .94];
    const q = ([x, y, h]) => [x, y, z + h * ZR];
    const section = j => {
      const a = Math.PI * (j / rows - .5), c = Math.cos(a);
      return Array.from({length:cols}, (_, i) => {
        const b = i * TAU / cols - .176, v = ring(c * Math.cos(b), c * Math.sin(b), Math.sin(a));
        const p = t.q(q(v.map(n => n * radius))), n = t.p(v[0], v[1]);
        const normal = [(n[0] - t.u) / t.s, (n[1] - t.v) / t.s, v[2]];
        return { p, normal, ...(atlas ? atlas[j][i] : {water:true,color:'#508094'}) };
      });
    };
    // 海岸两侧各用自己的色值，避免陆地和海水混成一片。网格中仅过岸的三角形需要切开。
    const facet = (a, b, c) => t.m.triN(a.p, b.p, c.p, a.normal, b.normal, c.normal, a.color, b.color, c.color);
    const mid = (a, b) => a.map((x, i) => .5 * (x + b[i]));
    const shore = (a, b) => ({p:mid(a.p, b.p), normal:mid(a.normal, b.normal), color:a.water ? '#548d9b' : a.color});
    const tri = (a, b, c) => {
      if (a.water === b.water && b.water === c.water) return facet(a, b, c);
      if (a.water === b.water) [a, b, c] = [c, a, b];
      else if (a.water === c.water) [a, b, c] = [b, c, a];
      const edge = shore(b, a);
      facet(a, shore(a, b), shore(a, c));
      facet(edge, b, c);
      facet(edge, c, shore(c, a));
    };
    let lo = section(0);
    for (let j = 1; j <= rows; j++) {
      const hi = section(j);
      for (let i = 0; i < cols; i++) {
        const k = (i + 1) % cols;
        if (j !== 1) tri(lo[i], lo[k], hi[i]);
        if (j !== rows) tri(lo[k], hi[k], hi[i]);
      }
      lo = hi;
    }
    // 子午圈和倾斜地轴，接在同一座铜托上。
    for (let i = 0; i < 32; i++) {
      const p = (j, r, h) => [r * Math.cos(j * TAU / 32), h, z + r * ZR * Math.sin(j * TAU / 32)];
      for (const s of [-.043, .043]) t.quad(p(i, 1.031, s), p(i + 1, 1.031, s),
        p(i + 1, 1.11, s), p(i, 1.11, s), i % 4 ? BRASS : LINEN, M.metal);
      for (const r of [1.031, 1.11]) t.quad(p(i, r, -.043), p(i + 1, r, -.043),
        p(i + 1, r, .043), p(i, r, .043), OLD_BRASS, M.metal);
      const equator = (j, du) => {
        const a = j * TAU / 32;
        return q(ring(.954 * Math.cos(a), .954 * Math.sin(a), du));
      };
      t.quad(equator(i, -.011), equator(i + 1, -.011),
        equator(i + 1, .011), equator(i, .011), BRASS, M.metal);
    }
    for (const s of [-1, 1]) rod(t, q(ring(0, 0, .934 * s)), q(ring(0, 0, 1.156 * s)), .05, BRASS, M.metal);
    turn(t, 0, 0, [[0, .86, WALNUT], [.17, .87, PEAR], [.28, .79, CHESTNUT],
      [.41, .68, BRASS, M.metal], [.47, .57, CHESTNUT], [.69, .34, WALNUT],
      [1.06, .21, CHESTNUT], [2.87, .136, BRASS, M.metal], [3.32, .236]]);
  }

  function canvasStand(t) {
    // 画面朝向原先的阁楼入口，背面钉布、交叉撑木、颜料杯也需要近看。
    for (const s of [-1, 1]) {
      t.cyl(1.073 * s, -.57, 0, .21, .139, .124, WALNUT, M.flat, 6);
      rod(t, [1.073 * s, -.57, .10], [.18 * s, .08, 8.64], .107, PEAR, M.plank, .077);
    }
    t.cyl(0, .984, 0, .24, .128, .118, WALNUT, M.flat, 6);
    rod(t, [0, .984, .11], [0, .09, 8.33], .098, CHESTNUT);
    t.box(-.104, -.073, 3.05, .104, .13, 9.16, PEAR, M.plank);
    t.box(-1.44, -.896, 3.04, 1.44, -.062, 3.34, CHESTNUT, M.flat, PEAR);
    t.box(-1.4, -.898, 3.18, 1.4, -.853, 3.27, BRASS, M.metal);
    t.box(-1.24, -.557, 3.34, 1.24, -.39, 7.80, LINEN, M.cloth);
    for (const x of [-1.15, 1.15]) t.box(x - .08, -.418, 3.34, x + .08, -.311, 7.8, CHESTNUT);
    for (const h of [3.34, 7.57]) t.box(-1.09, -.398, h, 1.09, -.318, h + .226, PEAR);
    t.box(-.46, -.644, 7.71, .46, .11, 8.04, CHESTNUT, M.flat, PEAR);
    t.disc(0, -.645, 7.875, .058, 'v', BRASS, M.metal);
    // 一幅未干的浮岛习作。画板上留出麻布本色的四边。
    const row = (a, b, f, col) => t.quad([-1.15, f, a], [1.15, f, a], [1.15, f, b], [-1.15, f, b], col, M.cloth);
    row(3.57, 7.58, -.565, '#8cb3be');
    row(4.30, 6.64, -.571, '#f2cb91');
    t.disc(.48, -.578, 6.28, .293, 'v', '#fff0b9', M.cloth, 16);
    for (let i = 0; i < 3; i++) {
      const p = u => [-1.15 + u * 2.30, -.59 - i * .018, 5.43 - .64 * i + .33 * Math.sin(11 * u + 3 * i) + .12 * Math.sin(24 * u)];
      for (let j = 0; j < 12; j++) {
        const a = p(j / 12), b = p((j + 1) / 12);
        t.quad(a, b, [b[0], b[1], 3.57], [a[0], a[1], 3.57], ['#76979a', '#486675', '#334d52'][i]);
      }
    }
    t.tri([-.77, -.648, 5.27], [.29, -.648, 5.27], [-.16, -.648, 4.60], '#76534b');
    t.box(-.70, -.661, 5.23, .28, -.644, 5.42, '#729357');
    t.box(-.35, -.662, 5.38, -.15, -.649, 6.32, '#71523f');
    for (const [x, h, r] of [[-.55, 6.07, .26], [.037, 6.15, .22], [-.28, 6.47, .324]])
      t.disc(x, -.69 - .03 * x, h, r, 'v', x < -.4 ? '#406450' : '#659467', M.cloth, 10);
    t.cyl(1.134, -.783, 3.34, 4.079, .162, .18, JADE, M.flat, 7, true, WALNUT);
    for (const s of [-1, 1]) {
      rod(t, [1.13, -.78, 4.03], [1.14 + .18 * s, -.808, 4.85], .032, PEAR);
      rod(t, [1.14 + .18 * s, -.808, 4.81], [1.14 + .24 * s, -.814, 5.07], .064, s < 0 ? JADE : COPPER, M.flat, .022);
    }
    for (let i = 0; i < 4; i++) t.cyl(-1.14 + i * .294, -.735, 3.34, 3.48,
      .118, .108, ['#c45a3e', JADE, LINEN, '#cc9430'][i], M.flat, 7);
  }

  // 工房的双面挂架。镂空夹层能从门口直接认出木槌、扳手、曲尺和螺丝刀。
  const IRON = '#445561', TIN = '#aebcc1', ENAMEL = '#3d686b';
  function pegRack(t) {
    for (const x of [-2.596, 2.596]) {
      t.box(x - .182, -.46, 0, x + .182, .46, .4, WALNUT);
      t.box(x - .129, -.134, .29, x + .129, .134, 9.16, CHESTNUT, M.plank, PEAR);
      for (const z of [.49, 2.41, 8.06]) t.box(x - .142, -.145, z, x + .142, .145, z + .24, BRASS, M.metal);
    }
    t.box(-2.794, -.184, 8.75, 2.794, .184, 9.19, WALNUT, M.flat, PEAR);
    for (const z of [2.43, 3.12, 7.63]) t.box(-2.49, -.093, z, 2.49, .093, z + .606, PEAR, M.plank);
    t.box(-2.49, -.388, 3.65, 2.49, .388, 3.93, CHESTNUT, M.flat, PEAR);
    for (const s of [-1, 1]) for (const x of [-2.18, -1.69, -.86, -.44, .46, .96, 1.57, 2.12]) {
      rod(t, [x, 0, 7.92], [x, .343 * s, 7.978], .043, OLD_BRASS, M.metal);
      t.disc(x, .344 * s, 7.978, .066, 'v', BRASS, M.metal, 8);
    }
    // 挂在外面的工具
    const y = -.215;
    turn(t, -1.948, y, [[4.80, .10, WALNUT], [4.97, .14, '#ac603e'], [6.65, .09, PEAR],
      [8.51, .077]], 6);
    t.box(-2.382, y - .119, 7.96, -1.506, y + .119, 8.50, IRON, M.metal, TIN);
    t.box(-2.424, y - .135, 7.92, -2.28, y + .135, 8.54, TIN, M.metal);
    t.box(-.74, y - .07, 5.45, -.57, y + .07, 8.22, TIN, M.metal);
    for (const s of [-1, 1]) {
      const x = -.656;
      rod(t, [x, y, 7.86], [x + .194 * s, y, 8.13], .129, TIN, M.metal, .09);
      rod(t, [x + .194 * s, y, 8.13], [x + .171 * s, y, 8.58], .093, TIN, M.metal, .063);
    }
    for (const s of [-1, 1]) {
      t.disc(-.655, y + s * .072, 5.38, .189, 'v', TIN, M.metal, 8);
      t.disc(-.655, y + s * .08, 5.38, .096, 'v', IRON, M.metal, 6);
    }
    turn(t, .69, y, [[5.10, .053, TIN, M.metal], [7.11, .054, WALNUT], [7.33, .127, '#a14b3d'],
      [8.33, .156, '#ce704b'], [8.53, .106]], 7);
    t.box(.452, -.406, 7.54, .919, -.366, 7.68, BRASS, M.metal);
    for (const x of [.469, .904]) t.box(x - .028, -.401, 7.54, x + .028, -.064, 7.68, BRASS, M.metal);
    t.box(1.46, y - .086, 8.02, 2.25, y + .086, 8.469, JADE, M.metal);
    t.box(2.03, y - .077, 4.83, 2.23, y + .077, 8.09, BRASS, M.metal);
    for (let k = 0; k < 9; k++) t.box(2.03, y - .084, 5 + .344 * k, k % 3 ? 2.12 : 2.18, y + .084, 5.067 + .344 * k, WALNUT);
    // 靠墙一面留出拿取空间；底层收纳浅罐和线轴。
    for (let i = 0; i < 3; i++) {
      const x = -.29 + i * .5;
      turn(t, x, 0, [[3.93, .207, WALNUT], [4.04, .206, i === 1 ? '#b26649' : JADE],
        [4.57, .167, PEAR], [4.67, .207]], 7);
    }
  }
  function bench(t) {
    board(t, 0, 0, 6, 3, 4.61, .83, WALNUT, '#ba8759');
    board(t, 0, 0, 5.4, 2.4, .89, .34, CHESTNUT);
    for (const x of [-2.44, 2.44]) for (const y of [-1.02, 1.02]) {
      t.box(x - .215, y - .20, 0, x + .215, y + .20, 4.64, CHESTNUT, M.plank);
      t.box(x - .228, y - .214, 0, x + .228, y + .214, .44, IRON, M.metal);
    }
    // 底层窄料、台面草图和双口台钳
    for (let i = 0; i < 4; i++) t.box(-2.06, i * .41 - .79, 1.23, 1.68 - i * .117, i * .41 - .413, 1.63, i % 2 ? DARK : PEAR, M.plank);
    for (let i = 0; i < 2; i++) t.box(-2.12, i * .41 - .376, 1.63, 1.16 - i * .156, i * .41, 2.05, PEAR, M.plank);
    t.box(-2.38, -.991, 5.44, -.33, .761, 5.502, LINEN);
    for (const y of [-.558, -.14, .25]) t.box(-2.03, y, 5.502, -.74, y + .028, 5.513, ENAMEL);
    for (const x of [-1.90, -.883]) t.box(x, -.74, 5.51, x + .035, .438, 5.525, ENAMEL);
    rod(t, [-1.7, .58, 5.564], [-.58, .34, 5.564], .041, '#a84132', M.flat, .04);
    rod(t, [-.58, .34, 5.564], [-.43, .30, 5.564], .04, WALNUT, M.flat, .01);
    t.cyl(1.53, .28, 5.44, 5.74, .719, .63, IRON, M.metal, 8);
    t.cyl(1.53, .28, 5.74, 6.10, .54, .43, ENAMEL, M.metal, 8);
    t.box(.83, -.02, 5.87, 2.06, .63, 6.29, ENAMEL, M.metal, JADE);
    for (const x of [1.11, 1.85]) {
      t.box(x - .20, -.10, 6.25, x + .20, .73, 6.84, ENAMEL, M.metal);
      t.box(x - .216, -.14, 6.83, x + .216, .76, 7.05, TIN, M.metal);
    }
    rod(t, [.674, .28, 6.03], [2.389, .28, 6.03], .111, TIN, M.metal);
    rod(t, [2.32, .189, 5.50], [2.32, .394, 6.66], .041, TIN, M.metal);
    for (const [y, z] of [[.19, 5.52], [.394, 6.61]]) t.cyl(2.32, y, z - .071, z + .073, .08, .08, WALNUT, M.metal, 6);
  }
  function partsBox(t) {
    t.box(-1.645, -1.073, 0, 1.645, 1.073, 1.15, '#38545c', M.metal, WALNUT);
    for (const x of [-1.605, -.54, .54, 1.605]) t.box(x - .081, -1.077, 1.13, x + .081, 1.077, 2.16, ENAMEL, M.metal, JADE);
    for (const y of [-1.062, 0, 1.062]) {
      t.box(-1.69, y - .072, 1.12, 1.69, y + .072, 2.015, ENAMEL, M.metal, JADE);
      t.box(-1.70, y - .09, 2, 1.70, y + .09, 2.135, IRON, M.metal, BRASS);
      if (!y) continue;
      const s = Math.sign(y);
      t.box(-.48, y + .07 * s, .80, .48, y + .105 * s, 1.66, BRASS, M.metal);
      t.box(-.405, y + .11 * s, .94, .405, y + .12 * s, 1.55, LINEN);
      for (const x of [-1.47, 1.47]) t.disc(x, y + .096 * s, 1.59, .056, 'v', BRASS, M.metal, 8);
    }
    for (const x of [-1.611, 1.611]) t.box(x - .08, -.124, 1.99, x + .08, .124, 3.913, PEAR, M.plank);
    rod(t, [-1.62, 0, 3.81], [1.62, 0, 3.81], .178, CHESTNUT, M.flat, .178, 8);
    for (const y of [-.54, .54]) for (let i = 0; i < 3; i++) {
      const x = (i - 1) * 1.06;
      if (i === 0) {
        for (const s of [-1, 1]) {
          const h = s < 0 ? 2.43 : 2.13;
          t.cyl(x + .156 * s, y + .168 * s, 1.149, h, .103, .103, TIN, M.metal, 6);
          t.cyl(x + .156 * s, y + .168 * s, h, h + .167, .178, .177, TIN, M.metal, 6);
          t.box(x + .156 * s - .122, y + .168 * s - .024, h + .168, x + .156 * s + .122, y + .168 * s + .024,
            h + .184, IRON, M.metal);
        }
      } else if (i === 1) {
        turn(t, x, y, [[1.15, .356, WALNUT], [1.42, .33, COPPER, M.metal], [2.16, .307, PEAR],
          [2.20, .362, WALNUT], [2.32, .354, PEAR], [2.4, .22]], 7);
        t.cyl(x, y, 2.401, 2.42, .123, .123, WALNUT, M.flat, 7);
      } else {
        for (let n = 0; n < (y < 0 ? 4 : 3); n++) {
          const h = 1.15 + n * .33, a = x + .071 * Math.sin(n + 1);
          t.cyl(a, y, h, h + .324, .295, .295, n % 2 ? BRASS : OLD_BRASS, M.metal, 6);
          t.cyl(a, y, h + .324, h + .334, .135, .135, WALNUT, M.metal, 6);
        }
      }
    }
  }

  function smithsBlock(t) {
    turn(t, 0, 0, [[0, .808, CHESTNUT, M.plank], [.51, .833, IRON, M.metal], [.75, .856, CHESTNUT, M.plank],
      [2.23, .784, IRON, M.metal], [2.47, .804, WALNUT], [2.68, .772, PEAR], [2.72, .74]]);
    // 内弯的砧腰向上展开，最上一道是发亮的平面。
    const rims = [[2.72, -.587, .60, .428], [2.9, -.573, .581, .404], [3.25, -.31, .316, .285],
      [3.53, -.34, .393, .306], [3.91, -.93, .741, .383], [4.18, -1.05, .747, .383], [4.34, -1.04, .73, .365]];
    const layer = ([z, x0, x1, y]) => [[x0, -y, z], [x1, -y, z], [x1, y, z], [x0, y, z]];
    for (let j = 1; j < rims.length; j++) {
      const a = layer(rims[j - 1]), b = layer(rims[j]);
      for (let i = 0; i < 4; i++) t.quad(a[i], a[(i + 1) % 4], b[(i + 1) % 4], b[i], j === 6 ? TIN : IRON, M.metal);
    }
    t.quad(...layer(rims[6]), '#899caa', M.metal);
    rod(t, [.71, 0, 4.04], [1.451, 0, 4.134], .292, IRON, M.metal, .04, 8);
    t.box(-.764, -.109, 4.341, -.555, .088, 4.351, '#262c39', M.metal);
  }

  // 木马用横向雕刻截面控制背线、腹线与口鼻，鞍座贴合原来的骑乘坐标。
  function toyHorse(t) {
    const maple = '#d5a568', cream = '#efcea0', mane = '#774537';
    const carving = (sections, col, vertical = false) => {
      const pt = ([x, z, r, h], i) => {
        const c = Math.cos(TAU * i / 10), s = Math.sin(TAU * i / 10);
        return vertical ? [x + c * h, s * r, z] : [x, c * r, z + h * s];
      };
      for (let j = 1; j < sections.length; j++) {
        const a = sections[j - 1], b = sections[j];
        for (let i = 0; i < 10; i++) {
          t.quad(pt(a, i), pt(a, i + 1), pt(b, i + 1), pt(b, i), a[4] || col);
          if (j === 1) t.tri([a[0], 0, a[1]], pt(a, i + 1), pt(a, i), col);
          if (j === sections.length - 1) t.tri([b[0], 0, b[1]], pt(b, i), pt(b, i + 1), b[4] || col);
        }
      }
    };
    for (const s of [-1, 1]) {
      const p = (k, d, h) => { const u = k / 6 - 1; return [u * 2.13, .57 * s + d, .79 * u * u + h]; };
      for (let i = 0; i < 12; i++) {
        for (const d of [-.116, .116]) t.quad(p(i, d, 0), p(i + 1, d, 0), p(i + 1, d, .39), p(i, d, .39), JADE);
        for (const h of [0, .39]) t.quad(p(i, -.116, h), p(i + 1, -.116, h), p(i + 1, .116, h), p(i, .116, h), h ? PEAR : WALNUT);
      }
      for (const i of [0, 12]) t.quad(p(i, -.116, 0), p(i, .116, 0), p(i, .116, .39), p(i, -.116, .39), BRASS);
      t.box(1.26 * s - .163, -.733, .585, 1.26 * s + .163, .733, .923, CHESTNUT, M.flat, PEAR);
      for (const side of [-1, 1]) {
        rod(t, [1.26 * s, .48 * side, .907], [.81 * s, .34 * side, 2.96], .11, maple, M.flat, .198);
        t.cyl(1.24 * s, .48 * side, .91, 1.23, .136, .146, mane, M.flat, 7);
      }
    }
    carving([[-1.24, 2.87, .169, .376], [-1.11, 2.97, .407, .729],
      [-.76, 2.97, .492, .875], [-.13, 2.89, .48, .807], [.56, 2.93, .471, .84],
      [.9, 3.04, .446, .85], [1.044, 3.0, .252, .49]], maple);
    carving([[.729, 2.86, .40, .36], [.79, 3.7, .461, .408], [.89, 4.32, .34, .364],
      [1.076, 5.32, .34, .31], [1.23, 5.72, .279, .249]], maple, true);
    carving([[.84, 5.69, .216, .283], [1.12, 5.58, .338, .61], [1.36, 5.42, .358, .657],
      [1.66, 5.19, .279, .465, '#ad5348'], [1.752, 5.11, .287, .473, cream],
      [1.98, 5.026, .261, .421, cream], [2.066, 5.01, .144, .276, cream]], maple);
    for (const s of [-1, 1]) {
      rod(t, [1.137, .201 * s, 5.94], [1.022, .232 * s, 6.71], .127, maple, M.flat, .014);
      // 黑漆眼和鼻孔沿木马脸颊朝前转，正面和侧面都能看出神态。
      const dot = (x, y, z, r, color) => {
        const p = a => [x + Math.cos(a) * r, (y - Math.cos(a) * r * .72) * s, z + Math.sin(a) * r * ZR];
        for (let i = 0; i < 10; i++) t.tri([x + r * .24, (y + r * .24) * s, z],
          p(i * TAU / 10), p((i + 1) * TAU / 10), color);
      };
      dot(1.451, .333, 5.554, .077, '#3d2a28');
      dot(1.466, .344, 5.60, .022, LINEN);
      dot(1.999, .233, 5.077, .047, mane);
      t.quad([-.54, .506 * s, 3.61], [.478, .496 * s, 3.61], [.316, .507 * s, 2.77], [-.48, .507 * s, 2.77], '#ac503f', M.cloth);
      t.disc(-.08, .511 * s, 3.147, .102, 'v', BRASS, M.metal, 8);
    }
    pad(t, -.037, 0, 3.49, 1.134, 1.093, .51, '#b85a46', BRASS);
    rod(t, [.914, -.72, 4.876], [.914, .72, 4.876], .103, CHESTNUT);
    for (let i = 0; i < 4; i++) {
      const h = 4.26 + i * .492, x = .582 + .115 * i;
      rod(t, [x + .21, 0, h], [x - .24, 0, h - .428], .246, mane, M.flat, .038);
    }
    rod(t, [-1.08, 0, 3.26], [-1.55, 0, 3.15], .147, mane, M.flat, .209);
    rod(t, [-1.55, 0, 3.18], [-1.86, 0, 1.67], .211, mane, M.flat, .124);
    rod(t, [-1.86, 0, 1.72], [-2.045, 0, 1.38], .125, mane, M.flat, .038);
  }

  function stackedCrates(t) {
    const crate = (x, y, z, w, d, h, wood) => {
      const a = w / 2, b = d / 2;
      t.box(x - a + .048, y - b + .048, z + .024, x + a - .048, y + b - .048, z + h - .039, WALNUT);
      for (let i = 0; i < 3; i++) {
        const u = x - a + i * w / 3;
        t.box(u + .011, y - b, z + h - .12, u + w / 3 - .011, y + b, z + h, i % 2 ? wood : PEAR, M.plank);
        const high = z + i / 3 * h;
        t.box(x - a + .01, y - b + .01, high, x + a - .01, y + b - .01, high + h / 3 - .049, wood, M.plank);
      }
      for (const s of [-1, 1]) {
        const v = y + b * s;
        for (const sign of [-1, 1]) {
          const u = x + (a - .085) * sign;
          t.box(u - .096, v - .065, z, u + .096, v + .065, z + h, PEAR);
          for (const high of [z + .19, z + h - .2]) t.disc(u, v + .072 * s, high, .031, 'v', IRON, M.metal, 6);
        }
        t.quad([x - a + .16, v + .024 * s, z], [x - a + .16, v + .024 * s, z + .34],
          [x + a - .16, v + .024 * s, z + h], [x + a - .16, v + .024 * s, z + h - .34], PEAR);
        t.box(x + a * s - .025, y - b * .386, z + h - .576, x + a * s + .025, y + b * .386, z + h - .33, WALNUT);
      }
    };
    crate(-.64, -.07, 0, 2.14, 2.34, 2.307, '#99623e');
    // 箱盖高过拾脚范围，防止在低矮空心箱的内侧找到伪落脚点。
    crate(1.122, .343, 0, 1.253, 1.738, 2.207, '#be8d59');
    crate(-.517, -.16, 2.307, 1.694, 1.75, 1.772, '#b27d4a');
  }
  function towelRail(t) {
    for (const x of [-1.313, 1.313]) {
      t.box(x - .146, -.452, 0, x + .146, .452, .309, CHESTNUT, M.flat, PEAR);
      turn(t, x, 0, [[.23, .125, BRASS], [.68, .088, JADE, M.metal],
        [6.54, .071, BRASS, M.metal], [6.92, .11, PEAR], [7.12, .064]], 7);
    }
    for (const z of [1.067, 6.704]) rod(t, [-1.34, 0, z], [1.34, 0, z], .083, BRASS, M.metal);
    // 厚毛巾沿横杆翻面。下摆逐渐放松，条纹随着折痕弯折。
    for (const [x, w, bottom, col] of [[-.506, 1.223, 3.107, '#bf7160'], [.731, .739, 3.963, '#51888c']]) {
      const path = [[bottom, .152], [bottom + .21, .15], [bottom + .33, .15], [bottom + .43, .15],
        [bottom + .73, .15], [6.61, .116], [6.89, .088], [7.03, 0], [6.89, -.088],
        [6.61, -.116], [bottom + 1.12, -.15], [bottom + .93, -.15], [bottom + .77, -.146]];
      const p = (i, j) => {
        const [z, y] = path[j], u = i / 10, a = (7.04 - z) * .032;
        return [x + w * (u - .50), y + Math.sin(u * 13) * a, z + a * Math.cos(u * 11)];
      };
      for (let i = 0; i < 10; i++) for (let j = 0; j < path.length - 1; j++)
        t.quad(p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1), [1, 3, 10].includes(j) ? LINEN : col, M.cloth);
    }
  }

  // 软包家具保留原互动高度；扶手和布背之间留出坐下、起身的空间。
  function upholsteredSeat(t, sofa) {
    const w = sofa ? 6.40 : 4.4, d = sofa ? 3.2 : 4, z = sofa ? 3.4 : 3.6;
    const cloth = sofa ? '#62828f' : '#bb6c59', velvet = sofa ? '#395f69' : '#883f38';
    const rim = sofa ? '#eac19a' : '#e8b078', n = sofa ? 2 : 1;
    for (const s of [-1, 1]) for (const a of [-1, 1]) {
      const x = s * (w / 2 - .39), y = a * (d / 2 - .39);
      turn(t, x, y, [[0, .153, OLD_BRASS, M.metal], [.18, .154, CHESTNUT], [.64, .222, PEAR], [.894, .211]], 7);
    }
    board(t, 0, 0, w - .29, d - .224, .81, .46, WALNUT, PEAR, M.flat);
    pad(t, 0, 0, 1.21, w - .14, d - .124, 1.39, velvet, velvet);
    for (const s of [-1, 1]) {
      const x = (w / 2 - .384) * s;
      pad(t, x, .034, 1.78, .748, d - .157, sofa ? 3.34 : 3.84, velvet, cloth);
      pad(t, x, .093, sofa ? 4.816 : 5.324, .75, d - .235, .612, cloth, rim);
    }
    pad(t, 0, .35, 2.46, w - 1.366, d - .72, z - 2.46, cloth, rim);
    const backW = (w - .697) / n;
    for (let i = 0; i < n; i++) {
      const x = (i - .5 * (n - 1)) * backW;
      pad(t, x, -d / 2 + .283, 2.16, backW, sofa ? 4.98 : 5.81, .922, cloth, rim, 0, true, .049);
    }
  }

  function woodenBed(t, o) {
    const fabric = o.pinkBed ? '#d98798' : '#518482', edge = o.pinkBed ? '#fbe2d0' : '#d7bf98';
    for (const x of [-4.61, 4.42]) for (const y of [-2.526, 2.526]) {
      const top = x < 0 ? 7.41 : 3.63;
      turn(t, x, y, [[0, .166, OLD_BRASS], [.224, .183, WALNUT], [1.09, .207, PEAR],
        [1.21, .219, CHESTNUT], [top - .34, .184, BRASS, M.metal], [top - .23, .215, PEAR], [top, .147]], 7);
    }
    board(t, 0, 0, 9.53, 5.22, 1.14, 1.214, CHESTNUT);
    for (const y of [-2.64, 2.64]) t.box(-4.578, y - .062, 1.534, 4.422, y + .062, 2.213, PEAR, M.plank);
    for (let i = 0; i < 12; i++) {
      const y = (i - 5.5) * .382;
      t.box(-4.716, y - .113, 2.126, -4.486, y + .113, 6.702 + .634 * Math.cos(y * .646), PEAR, M.plank);
      const q = k => [-4.607, (k - 6) * .413, 6.674 + .661 * Math.sin(k * Math.PI / 12)];
      rod(t, q(i), q(i + 1), .221, CHESTNUT, M.flat, .221, 7);
    }
    pad(t, .11, 0, 2.31, 9.141, 5.037, 1.63, '#efe1c9', edge);
    for (const s of [-1, 1]) pad(t, -3.172, 1.112 * s, 3.73, 2.126, 2.193, 1.079,
      o.pinkBed ? '#f0c1ce' : '#f8ecd7', '#d5ad7c', s * .053);
    pad(t, 1.90, 0, 3.74, 5.48, 5.186, .703, fabric, edge);
    pad(t, -.419, 0, 4.162, 1.002, 5.211, .466, edge, fabric);
    // 被尾织带压在被面起伏处，顺着褶皱逐段下垂。
    for (const x of [2.98, 3.24]) {
      const row = (u, s) => [x + s, u * 2.449, 4.461 - .18 * Math.pow(u, 6)];
      for (let j = -6; j < 6; j++) t.quad(row(j / 6, 0), row(j / 6, .103), row((j + 1) / 6, .103), row((j + 1) / 6, 0), edge, M.cloth);
    }
  }

  function petNest(t) {
    // 编柳矮窝前缘逐渐降低，留给小动物踏入。
    const n = 28, p = (i, r, f) => {
      const a = i * TAU / n;
      return [r * Math.cos(a), r * Math.sin(a), .21 + f * (1.338 - .716 * Math.sin(a))];
    };
    turn(t, 0, 0, [[0, 1.663, CHESTNUT], [.24, 1.767, PEAR], [.369, 1.78]], 8);
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < 4; k++) {
        const j = k + 1;
        t.quad(p(i, 1.75 + k * .054, k * .25), p(i + 1, 1.75 + k * .054, k * .25),
          p(i + 1, 1.75 + j * .054, j * .25), p(i, 1.75 + j * .054, j * .25), (i + k) % 2 ? PEAR : '#ae7046');
      }
      t.quad(p(i, 1.966, 1), p(i + 1, 1.966, 1), p(i + 1, 1.774, 1), p(i, 1.774, 1), LINEN);
      t.quad(p(i, 1.774, 1), p(i + 1, 1.774, 1), p(i + 1, 1.628, 0), p(i, 1.628, 0), CHESTNUT);
    }
    pad(t, 0, .11, .363, 3.016, 2.871, .848, '#e5a797', LINEN);
    pad(t, -.23, -1.137, .619, 1.517, .927, 1.04, '#f1cc88', '#f6e9d0', .164);
  }
  function catTower(t) {
    board(t, 0, 0, 3.6, 3.6, 0, .48, WALNUT, PEAR);
    board(t, -.10, -.08, 2.941, 2.828, 4.79, .45);
    board(t, 0, 0, 2.688, 2.78, 8.557, .354);
    pad(t, -.10, -.08, 5.20, 2.81, 2.723, .40, JADE, LINEN);
    pad(t, 0, 0, 8.90, 2.747, 2.831, .711, '#bd735c', LINEN);
    for (const [x, y, start, end] of [[-.66, .58, .48, 4.81], [.58, -.686, .48, 4.81], [-.42, -.41, 5.413, 8.58]]) {
      const count = 9;
      for (let i = 0; i < count; i++) t.cyl(x, y, start + (end - start) * i / count, start + (end - start) * (i + 1) / count,
        .289, .273, i % 2 ? '#cda673' : LINEN, M.cloth, 7, false);
    }
    t.cyl(1.043, .84, 3.25, 4.89, .031, .031, WALNUT, M.cloth, 4);
    woolBall(t, 1.043, .84, 2.613, .28, '#ce8155', .233);
  }
  function upholsteredBeanbag(t) {
    pad(t, 0, -.234, 0, 3.78, 3.304, 2.432, '#cb7251', '#f3c482');
    pad(t, 0, .596, 1.23, 3.308, 2.542, 1.41, '#eda860', '#ffe4ad');
    pad(t, 0, -1.548, 1.407, 3, 3.952, 1.666, '#de8b4d', LINEN, 0, true, .083);
  }

  function bookLadder(t) {
    for (const s of [-1, 1]) {
      const x = .949 * s;
      for (const sign of [-1, 1]) {
        t.cyl(x, .787 * sign, 0, .221, .135, .121, WALNUT, M.flat, 6);
        rod(t, [x, .787 * sign, .112], [x, 0, 6.918], .113, sign > 0 ? PEAR : CHESTNUT, M.plank, .105);
      }
      rod(t, [x, 0, 6.8], [x, -.19, 8.765], .104, CHESTNUT);
      t.disc(x + .121 * s, 0, 6.835, .117, 'u', BRASS, M.metal, 10);
      rod(t, [x, -.475, 2.774], [x, .475, 2.774], .044, OLD_BRASS, M.metal);
    }
    for (let i = 0; i < 5; i++) {
      const h = 1.4 * (i + 1), y = .78 * (1 - h / 7), d = i === 4 ? .406 : .254;
      t.box(-1.054, y - d, h - .296, 1.054, y + d, h, CHESTNUT, M.plank, i === 4 ? JADE : PEAR);
      t.box(-.86, y + d - .093, h, .86, y + d, h + .029, BRASS, M.metal);
    }
    rod(t, [-1.066, -.19, 8.716], [1.066, -.19, 8.716], .15, PEAR);
  }
  const binding = ['#9c5547', '#536677', '#a27c43', '#577263', '#8f605d', '#b17852', '#3b5a68', '#dac199'];
  function closedBook(t, x, y, z, w, d, h, color) {
    t.box(x - w / 2, y - d / 2, z, x + w / 2, y + d / 2, z + h, color, M.cloth);
    t.box(x - w / 2 + .046, y + d / 2, z + .055, x + w / 2 - .046, y + d / 2 + .016, z + h - .055, LINEN);
  }
  function libraryShelf(t, w, d, n, gap) {
    const top = .57 + n * gap, x = w / 2 - .241;
    board(t, 0, 0, w, d, 0, .572, WALNUT);
    board(t, 0, 0, w, d, top, .422);
    t.box(-x, .061 - d / 2, .553, x, .20 - d / 2, top, WALNUT, M.plank);
    for (const s of [-1, 1]) {
      const u = s * (x + .078);
      t.box(u - .091, .094 - d / 2, .56, u + .091, d / 2 - .087, top, CHESTNUT, M.plank);
      t.box(u - .053, d / 2 - .088, .618, u + .053, d / 2 - .042, top, PEAR);
      for (const z of [.845, top - .247]) t.disc(u, d / 2 - .039, z, .059, 'v', BRASS, M.metal, 8);
    }
    for (let i = 0; i < n; i++) {
      const z = .581 + i * gap, y = d / 2 - .24;
      if (i) t.box(-x, .143 - d / 2, z - .273, x, d / 2 - .112, z, CHESTNUT, M.plank, PEAR);
      const stack = (i + n) % 2, xmax = x - (stack ? 1.344 : .056), start = .038 - x;
      const count = Math.ceil((xmax - start) / .376), width = (xmax - start) / count;
      for (let j = 0; j < count; j++) {
        const a = start + j * width, b = a + width - .026, k = i * 13 + j * 5;
        const h = (gap - .305) * (.73 + .263 * Math.abs(Math.sin(k * 3.86))), edge = y - .11 * Math.cos(k);
        t.box(a, .236 - d / 2, z, b, edge, z + h, binding[k % binding.length], M.cloth, LINEN);
        for (const high of [h * .143, h * .81]) t.quad([a, edge + .009, z + high], [b, edge + .009, z + high],
          [b, edge + .009, z + high + .075], [a, edge + .009, z + high + .075], BRASS);
      }
      if (stack) for (let j = 0; j < 3; j++) closedBook(t, x - .712, .086 * Math.sin(j + i), z + .42 * j,
        1.156 - .076 * j, .942, .42, binding[(i + 2 * j) % binding.length]);
    }
    if (n === 2) {
      const z = top + .422;
      turn(t, 1.371, -.08, [[z, .27, JADE], [z + .73, .397, LINEN], [z + .826, .41]], 7);
      for (let j = 0; j < 3; j++) blossom(t, [1.371, -.08, z + .811], [1.09 + j * .298, -.109 + .153 * (j % 2),
        z + 1.574 + .411 * (j % 2)], .20, j % 2 ? '#ea856c' : '#f1be64', j + 4);
      journal(t, -.774, .013, z, .733);
    }
  }
  // 柜体留出拉手的进深，放在门边也不越过原来的占地区域。
  function cabinet(t, w, d, h) {
    const x = w / 2 - .198, y = d / 2 - .338;
    board(t, 0, 0, w, d, h - .39, .39, WALNUT);
    board(t, 0, -.046, w - .112, d - .178, .333, .378, CHESTNUT);
    for (const s of [-1, 1]) for (const k of [-1, 1])
      t.cyl((x - .11) * s, (y - .04) * k, 0, .428, .124, .141, WALNUT, M.flat, 6);
    t.box(-x - .031, .116 - d / 2, .70, x + .031, y, h - .371, CHESTNUT, M.plank);
    for (const s of [-1, 1]) t.box(x * s - .094, .121 - d / 2, .64, x * s + .094, y + .088, h - .336, WALNUT);
    return [x, y];
  }
  function cabinetDoors(t, w, d, high, color) {
    const [x, y] = cabinet(t, w, d, high);
    for (const s of [-1, 1]) {
      const mid = (x - .104) * s / 2, z = (high + .274) / 2;
      t.box(mid * 2, y, .783, .021 * s, y + .119, high - .469, color, M.plank);
      for (const [a, b] of [[1.123, z - .225], [z + .225, high - .823]]) {
        t.box(.204 * s, y + .119, a, (x - .296) * s, y + .167, b, tone(color, 1.17), M.plank);
        const center = (a + b) / 2, r = .197;
        t.quad([mid, y + .176, center + .781], [mid + r, y + .176, center],
          [mid, y + .176, center - .781], [mid - r, y + .176, center], BRASS, M.metal);
      }
      const u = .307 * s;
      for (const sign of [-1, 1]) rod(t, [u, y, z + sign * .603], [u, y + .27, z + sign * .603], .064, OLD_BRASS, M.metal);
      t.cyl(u, y + .27, z - .69, z + .69, .064, .064, BRASS, M.metal, 7);
    }
  }
  function chestOfDrawers(t, w, d, high, n) {
    const [x, y] = cabinet(t, w, d, high), h = (high - 1.171) / n;
    for (let i = 0; i < n; i++) {
      const z = .744 + i * h;
      t.box(.137 - x, y, z, x - .137, y + .114, z + h - .061, PEAR, M.plank);
      for (const k of w > 3 ? [-1, 1] : [0]) brassPull(t, .484 * x * k, y + .114, z + h * .53, .573);
    }
    if (n === 5) {
      turn(t, -1.38, -.19, [[high, .201, JADE], [high + .562, .411, '#76a798'],
        [high + 1.026, .179, BRASS], [high + 1.157, .203]], 8);
      for (let i = 0; i < 3; i++) blossom(t, [-1.38, -.19, high + 1.137],
        [-1.683 + i * .322, -.06 + (i % 2) * .206, high + 2.028 + .49 * (i % 2)], .273,
        ['#efc17d', '#ca6753', '#ffe5b2'][i], 7 * i);
      t.box(.218, -.406, high, 1.759, -.238, high + 1.97, WALNUT);
      t.box(.324, -.237, high + .218, 1.659, -.214, high + 1.763, '#7f999b');
      t.disc(1.329, -.208, high + 1.29, .135, 'v', LINEN, M.flat, 12);
      t.tri([.323, -.19, high + .218], [1.623, -.19, high + .218], [.75, -.19, high + 1.319], JADE);
      t.tri([.723, -.18, high + .218], [1.652, -.18, high + .218], [1.217, -.18, high + .891], ENAMEL);
    } else {
      writingLamp(t, -.432, -.287, high);
      closedBook(t, .546, .24, high, .768, .832, .33, '#925354');
    }
  }
  function sideLamp(t) {
    turn(t, 0, 0, [[0, .681, WALNUT], [.165, .716, PEAR], [.33, .603, CHESTNUT], [.68, .271, WALNUT],
      [1.066, .154, CHESTNUT], [3.38, .117, BRASS], [3.56, .348, CHESTNUT],
      [3.76, .946, WALNUT], [3.969, .949, PEAR], [4.064, .914]], 9);
    writingLamp(t, .154, 0, 4.064);
  }

  // 横向黄铜管件的截面在等比例空间里绘制，朝上、朝前、斜放都保持圆形。
  function tube(t, a, b, section, n = 12) {
    const v = [b[0] - a[0], b[1] - a[1], (b[2] - a[2]) / ZR], l = Math.hypot(...v);
    const axis = v.map(x => x / l), xy = Math.hypot(v[0], v[1]) || 1;
    const u = [-v[1] / xy, v[0] / xy, 0], w = [-axis[2] * u[1], axis[2] * u[0], xy / l];
    const p = (s, i) => {
      const [f, r] = s, c = r * Math.cos(i * TAU / n), h = r * Math.sin(i * TAU / n);
      return a.map((x, k) => x + f * (b[k] - x) + (k === 2 ? ZR : 1) * (u[k] * c + w[k] * h));
    };
    for (let k = 1; k < section.length; k++) {
      const lo = section[k - 1], hi = section[k];
      for (let i = 0; i < n; i++) {
        const color = lo[2], m = lo[3] || M.metal;
        if (!hi[1]) t.tri(p(lo, i), p(lo, i + 1), p(hi, i), color, m);
        else t.quad(p(lo, i), p(lo, i + 1), p(hi, i + 1), p(hi, i), color, m);
      }
    }
  }
  function telescope(t) {
    for (let i = 0; i < 3; i++) {
      const a = i * TAU / 3 - .48, x = Math.cos(a) * 1.18, y = Math.sin(a) * 1.18;
      t.cyl(x, y, 0, .27, .097, .086, IRON, M.metal, 6);
      rod(t, [x, y, .12], [0, 0, 4.868], .072, CHESTNUT, M.flat, .124);
      rod(t, [x * .654, y * .654, 1.76], [0, 0, 2.262], .039, BRASS, M.metal);
    }
    t.cyl(0, 0, 4.582, 5.44, .278, .181, IRON, M.metal, 8);
    t.cyl(0, 0, 5.07, 5.289, .258, .278, BRASS, M.metal, 8);
    tube(t, [-1.158, 0, 4.934], [1.112, 0, 6.786], [[0, .123, WALNUT], [.138, .123, BRASS], [.161, .185, OLD_BRASS],
      [.44, .182, BRASS], [.455, .261, '#355a60'], [.704, .266, BRASS], [.726, .315, '#487677'],
      [.89, .322, BRASS], [.921, .371, OLD_BRASS], [1, .371, BRASS], [1, .315, WALNUT],
      [.967, .315, '#7eabc0', M.flat], [.966, 0]]);
  }
  function recordPlayer(t) {
    board(t, 0, 0, 2.549, 2.55, 0, .473, WALNUT);
    t.box(-1.163, -1.16, .47, 1.163, 1.117, 4.253, CHESTNUT, M.plank);
    t.box(-.893, 1.112, 1.00, .893, 1.176, 3.827, WALNUT);
    for (let i = -3; i <= 3; i++) t.box(i * .232 - .061, 1.16, 1.16, i * .232 + .061, 1.208, 3.68, PEAR);
    t.disc(0, 1.219, 2.4, .317, 'v', BRASS, M.metal, 8);
    board(t, 0, 0, 2.598, 2.598, 4.177, .5);
    t.cyl(-.149, .173, 4.677, 4.901, .942, .942, IRON, M.metal, 11);
    t.cyl(-.149, .173, 4.902, 4.98, .962, .962, '#272631', M.flat, 13);
    t.cyl(-.149, .173, 4.981, 5.012, .319, .319, '#b85648', M.flat, 8);
    t.cyl(-.149, .173, 5.014, 5.22, .058, .051, BRASS, M.metal, 6);
    turn(t, .833, -.911, [[4.679, .178, BRASS, M.metal], [4.878, .172, OLD_BRASS, M.metal], [6.253, .124]], 7);
    rod(t, [.833, -.911, 5.469], [.791, .285, 5.52], .049, BRASS, M.metal);
    rod(t, [.789, .285, 5.52], [.521, .391, 4.984], .094, OLD_BRASS, M.metal, .031);
    rod(t, [.833, -.911, 6.114], [.041, -.749, 6.493], .135, OLD_BRASS, M.metal, .142);
    // 铜喇叭向前上方展开，花口内侧逐渐变暗。
    tube(t, [.041, -.749, 6.493], [-.14, .388, 8.903], [[0, .141, OLD_BRASS], [.411, .264, BRASS],
      [.721, .527, '#d6a04f'], [.94, .967, OLD_BRASS], [1, 1.034, '#ebbc68'],
      [1, .969, '#d69548'], [.734, .472, '#ba793c'], [.47, .241, '#845032'], [.32, 0]], 16);
  }
  function uprightPiano(t) {
    const ebony = '#442e2b', ivory = '#f1ddbb';
    board(t, 0, -1.942, 7.964, 2.46, 0, .47, WALNUT);
    t.box(-3.861, -3.061, .43, 3.861, -.852, 9.953, ebony, M.plank);
    board(t, 0, -1.901, 7.964, 2.48, 9.886, .553, ebony);
    for (const x of [-1.788, 1.788]) {
      t.box(x - 1.67, -.89, 1.16, x + 1.67, -.757, 4.54, CHESTNUT);
      t.box(x - 1.632, -.858, 6.44, x + 1.632, -.79, 9.374, CHESTNUT);
    }
    for (const x of [-3.704, 3.704]) {
      turn(t, x, .834, [[0, .154, BRASS, M.metal], [.33, .204, WALNUT], [.807, .169, CHESTNUT],
        [4.38, .108, PEAR], [4.666, .187, WALNUT], [5.17, .227]], 7);
      t.box(x - .19, -.959, 5.338, x + .19, 1.097, 6.148, ebony);
    }
    for (const x of [-.48, 0, .48]) t.box(x - .101, -.873, .139, x + .101, -.016, .377, BRASS, M.metal);
    board(t, 0, .117, 7.849, 2.041, 4.83, .689, ebony, WALNUT, M.flat);
    // 白键和五个一组的升降键。高音端省略最后一枚黑键。
    const n = 28, start = -3.466, w = -2 * start / n;
    for (let i = 0; i < n; i++) {
      const x = start + i * w;
      t.box(x, -.601, 5.519, x + w - .013, 1.074, 5.91, ivory);
      if ([0, 1, 3, 4, 5].includes(i % 7)) t.box(x + .688 * w, -.617, 5.92,
        x + 1.242 * w, .351, 6.133, '#29252c');
    }
    t.box(-3.645, -.831, 5.486, 3.645, -.591, 6.248, WALNUT, M.flat, BRASS);
    t.box(-1.73, -.776, 6.411, 1.73, -.446, 6.62, CHESTNUT, M.flat, PEAR);
    for (const s of [-1, 1]) {
      const p = (x, h, f = 0) => [x * s, -.471 - .084 * h + f, 6.62 + h];
      t.quad(p(0, 0), p(1.189, 0), p(1.189, 2.617), p(0, 2.507), s < 0 ? ivory : '#f4e7cd');
      for (let row = 0; row < 2; row++) {
        for (let k = 0; k < 5; k++) {
          const h = .50 + row * 1.083 + k * .117;
          t.quad(p(.111, h, .018), p(1.066, h, .018), p(1.066, h + .026, .018), p(.111, h + .026, .018), '#766052');
        }
        for (let j = 0; j < 5; j++) {
          const x = .21 + j * .174, h = .572 + 1.083 * row + .241 * Math.abs(Math.sin(j * 1.89 + row));
          t.disc(...p(x, h, .034), .049, 'v', WALNUT, M.flat, 6);
          t.quad(p(x, h, .039), p(x + .025, h, .039), p(x + .025, h + .398, .039), p(x, h + .398, .039), WALNUT);
        }
      }
    }
    board(t, 0, 2.40, 2.867, 1.477, 2.235, .394);
    for (const x of [-1.15, 1.15]) for (const y of [1.89, 2.886])
      t.cyl(x, y, 0, 2.27, .109, .152, CHESTNUT, M.plank, 7);
    pad(t, 0, 2.4, 2.58, 2.855, 1.583, .833, '#965348', BRASS);
  }
  function floorClock(t) {
    const z = 8.652;
    board(t, 0, 0, 2.4, 1.8, 0, .513, WALNUT);
    t.box(-1.073, -.82, .416, 1.073, .616, 8.85, CHESTNUT, M.plank);
    t.box(-.734, .62, 1.36, .734, .658, 6.33, '#493029');
    for (const x of [-.897, .897]) turn(t, x, .642, [[.52, .138, OLD_BRASS],
      [1.181, .104, PEAR], [5.646, .091, CHESTNUT], [6.286, .154]], 7);
    t.cyl(0, .699, 2.527, 6.495, .043, .045, BRASS, M.metal, 6);
    t.disc(0, .735, 2.48, .341, 'v', BRASS, M.metal, 16);
    t.disc(0, .747, 2.48, .249, 'v', '#e4b567', M.metal, 14);
    t.box(-1.155, -.84, 6.18, 1.155, .725, 6.49, WALNUT, M.flat, PEAR);
    for (let i = 0; i < 16; i++) {
      const q = (k, y) => [1.064 * Math.cos(Math.PI * k / 16), y, z + .179 + 2.532 * Math.sin(Math.PI * k / 16)];
      t.quad(q(i, -.82), q(i + 1, -.82), q(i + 1, .606), q(i, .606), PEAR);
      for (const y of [-.82, .606]) t.tri([0, y, z + .172], q(i, y), q(i + 1, y), CHESTNUT);
    }
    t.disc(0, .664, z, 1.033, 'v', BRASS, M.metal, 24);
    t.disc(0, .683, z, .916, 'v', LINEN, M.flat, 24);
    for (let k = 0; k < 12; k++) {
      const a = TAU * k / 12;
      t.disc(.797 * Math.cos(a), .704, z + 1.954 * Math.sin(a), k % 3 ? .041 : .068, 'v', WALNUT, M.flat, 6);
    }
    rod(t, [0, .733, z], [.531, .733, z + 1.184], .038, WALNUT);
    rod(t, [0, .733, z], [-.486, .733, z + .586], .065, WALNUT);
    t.disc(0, .806, z, .109, 'v', BRASS, M.metal, 10);
  }

  function teaPot(t, x, y, z) {
    turn(t, x, y, [[z, .331, JADE], [z + .266, .496, '#62958a'], [z + .758, .499, '#92b8a3'],
      [z + 1.07, .35, BRASS], [z + 1.166, .386, JADE], [z + 1.351, .146, WALNUT], [z + 1.563, .121]], 8);
    rod(t, [x + .38, y, z + .505], [x + .82, y, z + 1.211], .135, JADE, M.flat, .078);
    for (let i = 0; i < 6; i++) {
      const p = k => [x - .378 - .324 * Math.sin(k * Math.PI / 6), y, z + .697 + .401 * Math.cos(k * Math.PI / 6)];
      rod(t, p(i), p(i + 1), .066, OLD_BRASS, M.metal);
    }
  }
  function coffeeTable(t) {
    LEGS(t, 4.19, 2.42, 2.45, CHESTNUT, .159);
    board(t, 0, 0, 4.6, 2.8, 2.312, .436);
    board(t, 0, 0, 4.22, 2.37, .756, .238);
    for (let i = 0; i < 3; i++) closedBook(t, -.918 + i * .07, 0, 1 + i * .332, 1.675, 1.441, .32, binding[i]);
    teaPot(t, -1.117, -.122, 2.748);
    teaCup(t, .073, .686, 2.748);
    journal(t, 1.286, -.168, 2.748, .684);
  }
  function teaCart(t) {
    for (const z of [.888, 4.09]) board(t, 0, 0, 3.585, 2.354, z, .338, JADE);
    for (const x of [-1.389, 1.389]) for (const y of [-.871, .871]) {
      t.cyl(x, y, .662, 4.718, .098, .091, OLD_BRASS, M.metal, 6);
      const s = Math.sign(y);
      const r = .296, z = r * ZR;
      tube(t, [x, y - .067, z], [x, y + .067, z], [[0, r, IRON], [1, r]], 12);
      for (const [off, radius, c] of [[-.067, r, IRON], [.067, r, IRON], [.078, .201, PEAR], [.092, .087, BRASS]])
        t.disc(x, y + off * s, z, radius, 'v', c, M.metal, 12);
    }
    rod(t, [-1.389, -.85, 4.58], [-1.389, .85, 4.58], .115, CHESTNUT);
    for (const y of [-.991, .991]) rod(t, [-1.52, y, 1.914], [1.52, y, 1.914], .048, BRASS, M.metal);
    teaPot(t, -.52, -.121, 4.428);
    for (const y of [-.53, .53]) teaCup(t, .857, y, 4.428);
    for (const x of [-.721, .721]) for (let i = 0; i < 4; i++)
      t.cyl(x, 0, 1.226 + i * .229, 1.45 + i * .229, .36, .567, i % 2 ? LINEN : JADE, M.flat, 7);
  }
  function diningTable(t) {
    LEGS(t, 8.447, 3.611, 4.723, CHESTNUT, .186);
    board(t, 0, 0, 9, 4, 4.679, .629);
    t.box(-4.366, -.45, 5.308, 4.366, .45, 5.354, '#a85845', M.cloth);
    for (const s of [-1, 1]) {
      t.box(-4.366, s * .433 - .026, 5.35, 4.366, s * .433 + .026, 5.372, LINEN, M.cloth);
      for (const x of [-2.833, 0, 2.833]) {
        const y = 1.216 * s;
        t.cyl(x, y, 5.308, 5.459, .396, .644, JADE, M.flat, 8);
        t.cyl(x, y, 5.46, 5.502, .578, .572, LINEN, M.flat, 8);
        t.cyl(x, y, 5.502, 5.519, .385, .387, '#fff0d0', M.flat, 8);
        for (const a of [-.082, .082]) rod(t, [x + .897 + a, y - .48, 5.354], [x + .897 + a, y + .48, 5.354], .03, WALNUT, M.flat, .038, 4);
      }
    }
    teaPot(t, -.32, 0, 5.354);
    for (const x of [-2, 2]) t.cyl(x, 0, 5.354, 5.79, .217, .405, JADE, M.flat, 8, true, '#ce8d4e');
  }
  function diningChair(t) {
    LEGS(t, 2.018, 1.92, 2.929, CHESTNUT, .116);
    board(t, 0, 0, 2.193, 2.146, 2.874, .397);
    pad(t, 0, .091, 3.224, 1.889, 1.808, .388, '#b76551', LINEN);
    for (let i = -2; i <= 2; i++) {
      const r = Math.abs(i) === 2 ? .105 : .067;
      rod(t, [.442 * i, -.831, 3.21], [.442 * i, -.937, 6.748 + (4 - i * i) * .113], r, i % 2 ? PEAR : CHESTNUT);
    }
    for (let i = 0; i < 8; i++) {
      const p = (k, h) => [k / 4 - 1, -.943, 6.47 + .478 * Math.sin(Math.PI * k / 8) + h];
      t.quad(p(i, 0), p(i + 1, 0), p(i + 1, .689), p(i, .689), CHESTNUT);
      rod(t, p(i, .689), p(i + 1, .689), .098, PEAR);
    }
  }
  function diningBench(t) {
    board(t, 0, 0, 7, 1.593, 2.422, .42);
    for (const s of [-1, 1]) {
      const x = s * 2.666;
      t.box(x - .192, -.617, 0, x + .192, .617, 2.512, CHESTNUT, M.plank);
      t.box(x - .243, -.758, 0, x + .243, .758, .314, WALNUT);
    }
    t.box(-2.802, -.094, .79, 2.802, .094, 1.17, PEAR);
    for (const i of [-1, 0, 1]) pad(t, i * 2.219, 0, 2.82, 2.11, 1.391, .405, i ? JADE : '#bd765d', LINEN);
  }
  function dishShelf(t) {
    cabinetDoors(t, 4.6, 2, 3.824, ENAMEL);
    for (const x of [-2.124, 2.124]) t.box(x - .111, -.868, 3.718, x + .111, .748, 10.819, JADE, M.plank);
    t.box(-2.12, -.865, 3.767, 2.12, -.713, 10.827, ENAMEL);
    for (let i = 0; i < 3; i++) {
      const z = 3.824 + 2.332 * i;
      board(t, 0, 0, 4.574, 1.912, z + 2.10, .232, JADE, PEAR);
      rod(t, [-2.091, .681, z + .461], [2.091, .681, z + .461], .066, BRASS, M.metal);
      for (let j = 0; j < 4; j++) {
        const x = (j - 1.5) * .978, col = [LINEN, '#a8cbba', '#e8a47a'][(i + j) % 3];
        for (const s of [-1, 1]) {
          t.disc(x, .126 + s * .023, z + .959, .395, 'v', col, M.flat, 14);
          t.disc(x, .126 + s * .046, z + .959, .303, 'v', JADE, M.flat, 14);
          t.disc(x, .126 + s * .067, z + .959, .269, 'v', col, M.flat, 14);
        }
      }
    }
  }
  function candlestick(t) {
    turn(t, 0, 0, [[0, .611, WALNUT], [.2, .627, BRASS, M.metal], [.302, .482, OLD_BRASS],
      [.669, .169, BRASS, M.metal], [3.767, .084, JADE], [4.023, .157, BRASS], [4.41, .093]], 7);
    for (const i of [-1, 0, 1]) {
      const x = i * .552, z = i ? 4.673 : 5.328;
      rod(t, [0, 0, 3.904], [x, 0, z], .071, BRASS, M.metal);
      t.cyl(x, 0, z, z + .198, .139, .238, OLD_BRASS, M.metal, 7);
      t.cyl(x, 0, z + .19, z + 1.264, .149, .139, '#f1e0b5', M.flat, 7);
      t.cyl(x, 0, z + 1.259, z + 1.423, .024, .024, WALNUT, M.flat, 4);
      turn(t, x, 0, [[z + 1.352, .047, '#ffbc55', M.glow], [z + 1.619, .102, '#ffe697', M.glow], [z + 1.989, .002]], 7);
    }
  }

  // 主脉顺着光伸展，两边叶缘略垂。每一片均按实际花盆大小控制外伸。
  function frond(t, root, angle, length, width, h, bend, color) {
    const c = Math.cos(angle), s = Math.sin(angle);
    const p = (u, v) => {
      const x = u * length, y = width * v * Math.sin(Math.PI * (.021 + u * .967));
      return [root[0] + x * c - y * s, root[1] + x * s + y * c,
        root[2] + h * u + bend * 4 * u * (1 - u) - Math.abs(y) * 1.06];
    };
    const bright = tone(color, 1.17);
    for (let i = 0; i < 5; i++) for (const side of [-1, 1]) {
      const a = i / 5, b = (i + 1) / 5;
      t.quad(p(a, 0), p(b, 0), p(b, side), p(a, side), side > 0 ? bright : color, M.leaf);
    }
  }
  function glazedPot(t, r, h, color) {
    turn(t, 0, 0, [[0, r * .689, CHESTNUT], [h * .081, r * .702, color],
      [h * .756, r * .92, LINEN], [h * .808, r * .93, color], [h * .831, r, color],
      [h * .969, r, LINEN], [h, r * .947]], 9);
    t.cyl(0, 0, h, h + .021, r * .838, r * .838, '#523e31', M.soil, 9);
  }
  function primroses(t) {
    const z = 2.627;
    glazedPot(t, .714, z, '#b66648');
    for (let i = 0; i < 8; i++) {
      const a = 2.4 * i;
      frond(t, [0, 0, z], a, .905 - i * .053, .235, .51 + i * .209, .786,
        ['#457859', '#659552', '#83a84f'][i % 3]);
    }
    const pos = [[-.531, .141, 4.838], [.335, .375, 5.205], [.125, -.365, 6.021]];
    pos.forEach((p, i) => blossom(t, [0, 0, z], p, .382, ['#f1a966', '#d77155', '#ffe2ad'][i], i * 4));
  }
  function pottedTree(t) {
    const z = 3.503, top = 7.729;
    glazedPot(t, .876, z, JADE);
    rod(t, [0, 0, z], [-.11, .066, top], .081, '#536741', M.flat, .044);
    for (let i = 0; i < 12; i++) {
      const u = i / 11;
      frond(t, [-.108 * u, .065 * u, z + .249 + (top - z - .249) * u], i * 2.4,
        1.064 * (1 - .408 * u), .203 + .063 * u, .979 + u * 1.633,
        .93 - .515 * u, ['#427257', '#59935e', '#61844a', '#8b9f59'][i % 4]);
    }
  }
  function fernPot(t) {
    glazedPot(t, .941, 2.563, '#a75d49');
    for (let i = 0; i < 12; i++) {
      const a = i * 2.40, c = Math.cos(a), s = Math.sin(a), h = 1.47 + .911 * Math.sin(i * 1.87);
      const p = (u, w, dz) => [c * u - s * w, s * u + c * w, 2.578 + 4.319 * u + (h - 4.319) * u * u + dz];
      for (let j = 0; j < 6; j++) {
        const u = j * .161, b = u + .17;
        t.quad(p(u, -.024, 0), p(b, -.024, 0), p(b, .024, 0), p(u, .024, 0), '#54754d');
        for (const sign of [-1, 1]) {
          const w = .211 * (.44 + Math.sin(u * Math.PI)) * sign;
          t.quad(p(u, 0, 0), p(b, w, .117), p(b + .11, w * .938, .143), p(b, 0, 0),
            sign > 0 ? '#7ea04a' : '#50784b', M.leaf);
        }
      }
    }
  }
  function bonsai(t) {
    board(t, 0, 0, 2.364, 1.757, 0, .637, ENAMEL, JADE, M.flat);
    t.box(-1.01, -.734, .629, 1.01, .734, .678, '#514132', M.soil);
    rod(t, [-.224, .018, .64], [.241, .05, 1.60], .173, WALNUT, M.flat, .132);
    rod(t, [.235, .051, 1.52], [-.341, .02, 2.609], .139, CHESTNUT, M.flat, .081);
    rod(t, [-.312, 0, 2.566], [.128, -.082, 3.379], .086, WALNUT, M.flat, .06);
    for (const [x, y, z, r] of [[.55, .18, 2.312, .568], [-.63, .226, 2.896, .498], [.097, -.115, 3.717, .679]]) {
      rod(t, [z > 2.6 ? -.31 : .19, 0, z > 2.6 ? 2.45 : 1.57], [x, y, z], .076, WALNUT, M.flat, .044);
      for (let i = 0; i < 6; i++) {
        const u = x + .52 * r * Math.cos(i * 1.04), v = y + .49 * r * Math.sin(i * 1.04);
        t.ball(u, v, z + .047 * Math.cos(i), r * .459, .369, i % 2 ? '#477958' : '#5a8755', M.leaf, 3, 6);
      }
      t.ball(x, y, z + .241, r * .68, .421, '#77a062', M.leaf, 3, 7);
    }
  }
  function seedStand(t) {
    for (const x of [-1.974, 1.974]) for (const y of [-.73, .73])
      t.box(x - .092, y - .092, 0, x + .092, y + .092, 7.412, CHESTNUT, M.plank);
    for (let i = 0; i < 3; i++) {
      const z = .642 + i * 2.433;
      board(t, 0, 0, 4.39, 1.768, z, .348, JADE);
      for (let j = 0; j < 4; j++) {
        const x = (j - 1.5) * .944;
        t.cyl(x, 0, z + .348, z + 1.149, .246, .326, '#bc7957', M.flat, 7);
        t.cyl(x, 0, z + 1.15, z + 1.312, .356, .356, '#d89264', M.flat, 7, true, '#4f392c');
        for (let k = 0; k < 3; k++)
          frond(t, [x, 0, z + 1.31], 2.1 * k + j, .411, .113, .52 + .204 * k, .224, k ? '#769a43' : '#4c8853');
        t.box(x - .124, .887, z + .064, x + .124, .896, z + .259, LINEN);
      }
    }
  }
  function wateringCan(t) {
    turn(t, -.29, 0, [[0, .456, OLD_BRASS], [.147, .502, COPPER, M.metal], [1.617, .487, BRASS, M.metal],
      [1.798, .509, COPPER, M.metal], [1.982, .326, BRASS], [2.063, .323]], 8);
    t.cyl(-.29, 0, 2.063, 2.079, .269, .27, '#463831', M.flat, 8);
    tube(t, [.069, 0, .489], [.837, 0, 2.343], [[0, .146, COPPER], [.779, .073, OLD_BRASS],
      [.842, .081, COPPER], [.961, .176, BRASS], [1, .184, '#75624d'], [1, 0]], 9);
    const p = i => [-.296 + .483 * Math.cos(i * Math.PI / 10), 0, 1.612 + 1.576 * Math.sin(i * Math.PI / 10)];
    for (let i = 0; i < 10; i++) rod(t, p(i), p(i + 1), .056, i >= 3 && i < 7 ? CHESTNUT : BRASS, M.metal);
  }

  function roundRug(t, large) {
    const r = large ? 5.4 : 5, field = large ? '#a9534d' : '#4e797a', rim = large ? '#783f42' : '#365256';
    const radial = (a, u, z) => [r * u * Math.cos(a), r * u * Math.sin(a), z];
    t.cyl(0, 0, 0, .123, r, r, rim, M.cloth, 18);
    for (const [u, z, c] of [[.966, .145, LINEN], [.942, .157, field], [.721, .166, rim],
      [.688, .179, '#cf995b'], [.655, .192, field], [.144, .213, rim]])
      t.cyl(0, 0, z - .012, z, r * u, r * u, c, M.cloth, 18);
    const count = large ? 12 : 9;
    for (let i = 0; i < count; i++) {
      const a = i * TAU / count, step = TAU / count;
      for (const sign of [-1, 1]) t.tri(radial(a, .077, .222), radial(a, .608, .222),
        radial(a + sign * .287 * step, .359, .222), sign < 0 ? LINEN : '#d59a5e', M.cloth);
      for (let j = 0; j < 3; j++) {
        const b = a + j * step / 3;
        t.quad(radial(b, .747, .172), radial(b + .113 * step, .82, .172),
          radial(b, .91, .172), radial(b - .113 * step, .82, .172), j ? '#d3a166' : LINEN, M.cloth);
      }
    }
  }
  function treeStool(t) {
    turn(t, 0, 0, [[0, 1.391, CHESTNUT, M.bark], [.553, 1.206, CHESTNUT, M.bark],
      [3.64, 1.112, '#805233', M.bark], [4.006, 1.343, CHESTNUT], [4.27, 1.47, PEAR], [4.398, 1.404]], 9);
    for (let i = 0; i < 5; i++) {
      const r = 1.26 - i * .219, z = 4.401 + .008 * i;
      const p = (j, r) => {
        const a = j * TAU / 22, d = r + .018 * Math.sin(a * 6);
        return [.061 + d * Math.cos(a), -.04 + d * Math.sin(a), z];
      };
      for (let j = 0; j < 22; j++) t.quad(p(j, r), p(j + 1, r), p(j + 1, r - .049), p(j, r - .049), '#986343');
    }
  }
  function travelChest(t, open) {
    const w = open ? 3.984 : 3.572, d = open ? 2.196 : 2.358;
    const a = w / 2 - .157, b = d / 2 - .15, color = open ? ENAMEL : CHESTNUT;
    board(t, 0, 0, w, d, 0, .314);
    for (const s of [-1, 1]) {
      t.box(-a - .08, b * s - .076, .309, a + .08, b * s + .076, 2.338, color, M.plank);
      t.box(a * s - .092, -b, .302, a * s + .092, b, 2.337, color, M.plank);
      for (const sign of [-1, 1]) t.box(a * s - .127, b * sign - .096, .431, a * s + .127, b * sign + .096, 2.246, WALNUT);
      t.box(a * .604 * s - .114, b + .078, .311, a * .604 * s + .114, b + .113, 2.394, OLD_BRASS, M.metal);
    }
    board(t, 0, 0, w - .196, d - .016, 2.214, .167, WALNUT, open ? WALNUT : PEAR);
    if (open) {
      // 打开的盖子竖在后侧，叠好的毛衣可从前面看到。
      t.box(-a, -1.168, 2.243, a, -.948, 5.211, color, M.plank);
      t.box(.20 - a, -.944, 2.669, a - .20, -.916, 4.879, JADE, M.cloth);
      for (const s of [-1, 1]) {
        rod(t, [s * a, .111, 2.38], [s * a, -.962, 4.69], .045, BRASS, M.metal);
        pad(t, s * .797, 0, 2.367, 1.542, 1.469, .663, s < 0 ? '#bc7764' : LINEN, '#ffdc9c');
      }
    } else {
      const lid = (i, x) => [x, -b * Math.cos(i * Math.PI / 12), 2.36 + 1.051 * Math.sin(i * Math.PI / 12)];
      for (let i = 0; i < 12; i++) {
        t.quad(lid(i, -a), lid(i, a), lid(i + 1, a), lid(i + 1, -a), i % 2 ? PEAR : '#b58753', M.plank);
        for (const s of [-1, 1]) {
          t.tri([s * a, 0, 2.36], lid(i, a * s), lid(i + 1, a * s), CHESTNUT);
          rod(t, lid(i, s * a * .604), lid(i + 1, s * a * .604), .077, OLD_BRASS, M.metal, .077, 4);
        }
      }
    }
    t.box(-.244, b + .08, 1.677, .244, b + .157, 2.427, BRASS, M.metal);
    t.disc(0, b + .168, 2.049, .068, 'v', WALNUT, M.flat, 7);
  }
  function readingLight(t) {
    turn(t, 0, 0, [[0, .704, WALNUT], [.21, .732, BRASS], [.33, .627, JADE, M.metal], [.584, .291]], 8);
    rod(t, [0, -.102, .436], [0, -.678, 5.94], .094, ENAMEL, M.metal);
    rod(t, [0, -.678, 5.94], [0, -.139, 9.253], .087, JADE, M.metal);
    rod(t, [0, -.139, 9.253], [0, .285, 9.243], .131, BRASS, M.metal);
    for (const x of [-.104, .104]) t.disc(x, -.678, 5.94, .201, 'u', BRASS, M.metal, 10);
    turn(t, 0, .317, [[7.801, .643, BRASS, M.metal], [7.92, .651, '#42746b', M.metal],
      [8.673, .453, JADE, M.metal], [9.09, .226, OLD_BRASS], [9.38, .123]], 9);
    t.cyl(0, .317, 7.75, 7.801, .564, .622, '#ffd987', M.glow, 8);
    turn(t, 0, .317, [[7.458, .066, '#fff1c1', M.glow], [7.59, .162, '#ffdf84', M.glow], [7.788, .186]], 7);
  }
  function ironStove(t) {
    for (const x of [-.728, .728]) for (const y of [-.754, .754])
      t.cyl(x, y, 0, .68, .155, .126, IRON, M.metal, 6);
    turn(t, 0, 0, [[.51, 1.209, WALNUT], [.674, 1.312, IRON, M.metal], [1.089, 1.209, ENAMEL, M.metal],
      [3.857, 1.223, BRASS, M.metal], [4.028, 1.281, IRON, M.metal], [4.234, 1.367, IRON, M.metal], [4.431, 1.308]], 10);
    t.box(-.772, .852, 1.252, .772, 1.263, 3.658, IRON, M.metal, OLD_BRASS);
    t.box(-.606, 1.261, 1.547, .606, 1.287, 3.341, '#b44828');
    for (let i = -2; i <= 2; i++) {
      const x = i * .203;
      t.tri([x - .097, 1.291, 1.658], [x + .09, 1.291, 1.658], [x, 1.291, 2.63 + .419 * Math.cos(i * 2.1)], '#ed8d3d', M.glow);
      t.cyl(x, 1.333, 1.448, 3.384, .031, .031, IRON, M.metal, 5);
    }
    t.cyl(0, -.478, 4.43, 11.43, .321, .294, IRON, M.metal, 8);
    for (const z of [4.43, 7.337, 11.086]) t.cyl(0, -.478, z, z + .198, .371, .371, OLD_BRASS, M.metal, 7);
  }

  function pantryJars(t) {
    for (const [x, y, r, color] of [[-.817, -.119, .811, '#964936'], [.693, -.351, .677, JADE],
      [.507, .631, .451, '#9f6138']]) {
      const top = 3.752 * r;
      turn(t, x, y, [[0, r * .661, WALNUT], [top * .046, r * .701, color],
        [top * .39, r, tone(color, 1.09)], [top * .691, r * .914, color],
        [top * .766, r * .72, LINEN, M.cloth], [top * .828, r * .639, CHESTNUT],
        [top * .873, r * .584, LINEN, M.cloth], [top * .96, r * .644, LINEN, M.cloth], [top, r * .466]], 8);
      t.disc(x, y + .999 * r, .457 * top, r * .28, 'v', '#f7e2bc', M.flat, 8);
      t.disc(x, y + r, .457 * top, r * .174, 'v', '#a04736', M.flat, 4);
    }
  }
  function breadBasket(t) {
    turn(t, -.894, -.111, [[0, .554, '#aa8e67', M.cloth], [.229, .699, '#d9c295', M.cloth],
      [1.536, .806, LINEN, M.cloth], [2.351, .63, LINEN, M.cloth], [2.933, .244, COPPER],
      [3.09, .233, LINEN, M.cloth], [3.621, .397]], 9);
    t.disc(-.894, .698, 1.539, .299, 'v', '#93553b', M.flat, 8);
    turn(t, .893, .154, [[0, .668, WALNUT], [.19, .672, PEAR], [1.097, .857, CHESTNUT],
      [1.268, .879, PEAR], [1.393, .854]], 9);
    t.cyl(.893, .154, 1.392, 1.414, .739, .761, CHESTNUT, M.flat, 9);
    for (let j = -1; j <= 1; j++) {
      const p = (v, h) => [.893 + .416 * j + v * .137, .167 + v * .32, h];
      tube(t, p(-1, 1.318), p(.981, 2.086 + .69 * (1 - Math.abs(j))),
        [[0, .173, '#ba6834', M.flat], [.429, .211, '#df9850', M.flat], [.522, .20, '#e8b96b', M.flat],
          [.613, .215, '#d88946', M.flat], [.803, .201, '#e7ad68', M.flat],
          [.954, .127, '#f2c585', M.flat], [1, 0]], 8);
    }
  }
  function basin(t) {
    cabinetDoors(t, 3.6, 2.2, 4.368, '#75958b');
    turn(t, 0, .111, [[4.368, .644, JADE], [4.768, .876, '#f2ebd2'],
      [5.169, .92, LINEN], [5.266, .932]], 9, false);
    t.cyl(0, .111, 5.265, 5.282, .932, .929, '#faf1d8', M.flat, 9);
    t.cyl(0, .111, 5.28, 5.288, .812, .82, '#83b6bf', M.flat, 9);
    t.cyl(0, .111, 5.288, 5.306, .793, .807, '#92c5c9', M.water, 9);
    t.cyl(0, -.85, 4.363, 6.494, .083, .079, BRASS, M.metal, 7);
    rod(t, [0, -.844, 6.404], [0, -.359, 6.4], .116, BRASS, M.metal);
    t.cyl(0, -.382, 6.156, 6.466, .093, .089, OLD_BRASS, M.metal, 7);
    for (const x of [-1.224, 1.224]) t.cyl(x, -.894, 4.352, 9.24, .077, .084, WALNUT, M.flat, 7);
    t.disc(0, -.922, 8.788, 1.337, 'v', BRASS, M.metal, 22);
    t.disc(0, -.897, 8.788, 1.211, 'v', '#a8c3c7', M.flat, 22);
    t.disc(0, -.882, 8.788, 1.186, 'v', '#c9e3e1', M.glass, 22);
    t.box(.969, -.389, 4.368, 1.511, .316, 4.536, JADE);
    pad(t, 1.243, -.033, 4.524, .416, .543, .298, '#e6a090', LINEN);
  }
  function floorMirror(t) {
    for (const s of [-1, 1]) {
      t.box(.982 * s - .127, -.571, 0, .982 * s + .127, .571, .354, WALNUT);
      t.cyl(.982 * s, 0, .34, 5.319, .106, .081, CHESTNUT, M.flat, 7);
      t.cyl(.982 * s, 0, 4.804, 5.178, .152, .155, BRASS, M.metal, 7);
    }
    const p = (k, r, d) => [r * 1.116 * Math.cos(k * TAU / 28), d, 5.092 + r * 4.673 * Math.sin(k * TAU / 28)];
    for (let i = 0; i < 28; i++) {
      t.quad(p(i, 1, -.106), p(i, 1, .106), p(i + 1, 1, .106), p(i + 1, 1, -.106), CHESTNUT);
      t.quad(p(i, 1, .106), p(i + 1, 1, .106), p(i + 1, .894, .106), p(i, .894, .106), BRASS, M.metal);
      t.tri([0, -.106, 5.092], p(i, 1, -.106), p(i + 1, 1, -.106), WALNUT);
      t.tri([0, .074, 5.092], p(i, .918, .074), p(i + 1, .918, .074), '#a8c2c2');
      t.tri([0, .085, 5.092], p(i, .913, .085), p(i + 1, .913, .085), '#c1d9d6', M.glass);
    }
  }
  function bathTub(t) {
    const p = (i, r, z) => [r * Math.cos(i * TAU / 26), r * Math.sin(i * TAU / 26), z];
    for (let i = 0; i < 26; i++) {
      t.quad(p(i, 2.111, 0), p(i + 1, 2.111, 0), p(i + 1, 2.51, 3.472), p(i, 2.51, 3.472),
        [CHESTNUT, '#915432', '#995e39'][i % 3], M.plank);
      t.quad(p(i, 2.513, 3.47), p(i + 1, 2.513, 3.47), p(i + 1, 2.327, 3.47), p(i, 2.327, 3.47), PEAR);
      t.quad(p(i, 2.327, 3.47), p(i + 1, 2.327, 3.47), p(i + 1, 2.193, 2.19), p(i, 2.193, 2.19), PEAR);
    }
    for (const z of [.638, 2.71]) {
      const r = 2.154 + .116 * z;
      t.cyl(0, 0, z, z + .266, r, r + .034, IRON, M.metal, 12, false);
    }
    t.cyl(0, 0, 2.06, 2.135, 2.238, 2.261, '#77a6a4', M.flat, 12);
    t.cyl(0, 0, 2.411, 2.624, 2.286, 2.296, '#a7cfca', M.water, 12);
    for (let i = 0; i < 12; i++) {
      const a = i * .311 - 1.776, r = .136 + .059 * (i % 3);
      t.ball(1.919 * Math.cos(a), 1.919 * Math.sin(a), 2.629, r, r * 1.55, '#f3fcf3', M.flat, 3, 6);
    }
  }
  function duckSoap(t) {
    turn(t, -.36, .15, [[0, .268, '#dda34c'], [.369, .523, '#ebae44'], [.773, .487, '#ffca57'],
      [1.033, .25, '#ffd674'], [1.113, .081]], 8);
    t.ball(-.197, .206, 1.388, .339, .781, '#ffce59', M.flat, 5, 7);
    t.ball(.119, .268, 1.298, .162, .155, '#d67539', M.flat, 3, 6);
    for (const s of [-1, 1]) {
      t.ball(-.021, .206 + s * .241, 1.593, .054, .132, '#3b3131', M.flat, 3, 6);
      t.ball(-.451, .15 + .401 * s, .683, .199, .372, '#f6bd43', M.flat, 3, 6);
    }
    t.cyl(.539, -.276, 0, .162, .321, .421, JADE, M.flat, 8);
    pad(t, .539, -.274, .132, .621, .744, .416, '#e6ac9e', '#f8ceb0', .176);
  }

  // ---------- 家具清单 ----------
  // w,d：占地（家具自己的 x / y 方向）；lv：能放在哪层；walk：能踩上去（地毯、靠垫）；use：宠物拿它干嘛；seat：坐上去的高度和位置
  // shop：商店里的物品 id（没有 = 本来就有的）
  const D = {};
  const def = (id, o) => (D[id] = Object.assign({ id, lv: [0], use: 'look' }, o));
  def('armchair', { name: '扶手椅', w: 4.4, d: 4, use: 'sit', seat: [0, 0.4, 3.6], build(t) { upholsteredSeat(t, false); } });
  def('rocker0', { name: '摇摇椅（带垫子）', w: 3.4, d: 3, use: 'rock', seat: [0, 0.2, 3.4], build(t) { rockingChair(t, true); } });
  def('flamp', { name: '落地灯', w: 1.8, d: 1.8, use: 'lamp', light: [0, 0, 9.7], build(t) { linenLamp(t, false); } });
  def('cattree', { name: '猫爬架', w: 3.6, d: 3.6, use: 'climb', seat: [0, 0, 9.6], build: catTower });
  def('yarn', { name: '毛线筐', w: 3, d: 3, use: 'play', build: yarnBasket });
  def('cushions', { name: '一堆靠垫', w: 5.6, d: 3, walk: true, use: 'warm', lv: [0, 1], build: floorCushions });
  def('rug0', { name: '彩色圆地毯', w: 10, d: 10, walk: true, use: 'rug', flat: true, build(t) { roundRug(t, false); } });
  def('stool', { name: '木墩', w: 3, d: 3, use: 'sit', seat: [0, 0, 4.4], build: treeStool });
  def('bed', { name: '小床', w: 9.9, d: 5.6, lv: [1, 0], use: 'sleep', seat: [0.2, 0, 4.4], build: woodenBed });
  def('desk', { name: '写字台', w: 5, d: 3, lv: [1, 0], use: 'write', build(t) { writingDesk(t, false); } });
  def('trunk', { name: '旧箱子', w: 3.6, d: 2.6, lv: [1, 0], use: 'rummage', build(t) { travelChest(t, false); } });
  def('potplant', { name: '小盆栽', w: 2, d: 2, lv: [1, 0], use: 'sniff', build: primroses });
  // —— 商店买的 ——
  def('rug', { shop: 'rug', name: '圆地毯', w: 10.8, d: 10.8, walk: true, use: 'rug', flat: true, build(t) { roundRug(t, true); } });
  def('lamp', { shop: 'lamp', name: '暖光台灯', w: 2, d: 2, use: 'lamp', light: [0, 0, 6.9], build(t) { linenLamp(t, true); } });
  def('table', { shop: 'table', name: '小书桌', w: 6, d: 4.6, use: 'table', build(t) { writingDesk(t, true); } });
  def('plant', { shop: 'plant', name: '大盆栽', w: 2.4, d: 2.4, use: 'sniff', build: pottedTree });
  def('shelf', { shop: 'shelf', name: '小书架', w: 4.4, d: 2.2, use: 'book', build(t) { libraryShelf(t, 4.4, 2.2, 3, 2.72); } });
  def('piano', { shop: 'piano', name: '小钢琴', w: 8, d: 6.4, use: 'piano', seat: [0, 2.4, 3.4], build: uprightPiano });
  def('rocker', { shop: 'rocker', name: '摇椅', w: 3.6, d: 3.2, use: 'rock', seat: [0, 0.2, 3.6], build(t) { rockingChair(t, false); } });
  // —— 新家具 ——
  def('sofa', { name: '布沙发', w: 6.4, d: 3.2, use: 'sit', seat: [0, 0.3, 3.4], act: '窝在沙发里', say: ['软乎乎的', '能在这儿睡一下午'], build(t) { upholsteredSeat(t, true); } });
  def('petbed', { shop: 'petbed', name: '宠物窝', w: 4, d: 4, use: 'nap', seat: [0, 0, 1.2], build: petNest });
  def('beanbag', { shop: 'beanbag', name: '懒人沙发', w: 3.8, d: 3.8, use: 'sit', seat: [0, 0.4, 2.6], build: upholsteredBeanbag });
  def('gramophone', { shop: 'gramophone', name: '留声机', w: 2.6, d: 2.6, use: 'music', build: recordPlayer });


  // ---------- 家具库：按房间分类，所有能进去的房间都能摆 ----------
  const PICK0 = 256; // 家具独立使用 256–383，避免与吊篮、遗物、门及电灯重叠。
  const CATS = [['living', '起居'], ['bedroom', '卧室'], ['kitchen', '厨房'], ['dining', '餐厅'], ['bath', '浴室'], ['study', '书房'], ['work', '工作间'], ['garden', '花草'], ['attic', '阁楼杂物'], ['common', '通用']];
  const CAT0 = { armchair: 'living', rocker0: 'living', flamp: 'living', cattree: 'living', yarn: 'living', cushions: 'living', rug0: 'common', stool: 'common', bed: 'bedroom', desk: 'study', trunk: 'attic', potplant: 'garden', rug: 'common', lamp: 'common', table: 'living', plant: 'garden', shelf: 'study', piano: 'living', rocker: 'living', sofa: 'common', petbed: 'bedroom', beanbag: 'living', gramophone: 'living' };
  for (const k in CAT0) if (D[k]) D[k].cat = CAT0[k];
  const nd = (id, cat, o) => def(id, Object.assign({ cat }, o));
  const LEGS = (t, w, d, h, col = DARK, r = 0.18) => t.posts([[-w / 2 + r, -d / 2 + r], [w / 2 - r, -d / 2 + r], [-w / 2 + r, d / 2 - r], [w / 2 - r, d / 2 - r]], 0, h, col, r);
  // 厨房
  nd('cupboard', 'kitchen', { name: '橱柜', w: 5, d: 2.4, use: 'rummage', build(t) { cabinetDoors(t, 5, 2.4, 6.41, JADE); } });
  nd('coffeeBar','dining',{name:'晨雾咖啡柜',w:4.8,d:2.38,use:'coffee',act:'研磨、冲煮、品饮',build:t=>PP.COFFEE3D.build(t)});
  nd('pantry', 'kitchen', { name: '碗碟柜', w: 4.6, d: 2, use: 'look', act: '数数碗碟', say: ["一、二、三……少了一个碗？", "碟子都擦得亮亮的"], build: dishShelf });
  nd('potrack', 'kitchen', { name: '挂锅架', w: 4, d: 1.4, use: 'look', act: '敲敲锅', say: ["当——当——", "这口锅最适合煮汤"], build: kitchenRack });
  nd('jars', 'kitchen', { name: '腌菜坛子', w: 3.4, d: 2.2, use: 'sniff', build: pantryJars });
  nd('flour', 'kitchen', { name: '面粉袋和面包篮', w: 3.6, d: 2.4, use: 'sniff', build: breadBasket });
  // 餐厅
  nd('longtable', 'dining', { name: '长餐桌', w: 9, d: 4, use: 'table', build: diningTable });
  nd('bench', 'dining', { name: '条凳', w: 7, d: 1.6, use: 'sit', seat: [0, 0, 3.2], build: diningBench });
  nd('teacart', 'dining', { name: '茶点小推车', w: 3.6, d: 2.4, use: 'table', build: teaCart });
  nd('candle', 'dining', { name: '烛台', w: 1.6, d: 1.6, use: 'lamp', light: [0, 0, 7], build: candlestick });
  // 浴室
  nd('washstand', 'bath', { name: '洗手台', w: 3.6, d: 2.2, use: 'look', act: '洗洗手', say: ["哗啦啦，手洗干净了", "水好凉"], build: basin });
  nd('towel', 'bath', { name: '毛巾架', w: 3, d: 1, use: 'look', act: '擦擦脸', say: ["软软的，香香的", "毛巾晒过太阳的味道"], build: towelRail });
  nd('tub', 'bath', { name: '木桶浴缸', w: 5.2, d: 5.2, use: 'nap', seat: [0, 0, 2.6], build: bathTub });
  nd('mirror', 'bath', { name: '落地镜', w: 2.6, d: 1.2, use: 'look', act: '照照镜子', say: ["今天毛很顺！", "镜子里的我也在看我"], build: floorMirror });
  nd('duck', 'bath', { name: '小黄鸭和肥皂', w: 2, d: 1.6, use: 'play', act: '捏一捏，吱吱叫', build: duckSoap });
  // 书房
  nd('globe', 'study', { name: '地球仪', w: 2.4, d: 2.4, use: 'look', act: '转一转地球仪', say: ["转到哪儿就去哪儿玩", "这块绿的是森林吧"], build: deskGlobe });
  nd('ladder', 'study', { name: '书梯', w: 2.4, d: 2, use: 'climb', seat: [0, 0, 7], build: bookLadder });
  nd('readlamp', 'study', { name: '阅读灯', w: 2, d: 2, use: 'lamp', light: [0, .317, 7.79], build: readingLight });
  nd('bigshelf', 'study', { name: '高书柜', w: 6, d: 2.2, use: 'book', build(t) { libraryShelf(t, 6, 2.2, 4, 2.612); } });
  // 工作间
  nd('toolwall', 'work', { name: '工具墙', w: 5.6, d: 1, use: 'look', act: '挑一把工具', say: ["锤子、扳手、小锯子……", "这把螺丝刀刚好顺手"], build: pegRack });
  nd('vise', 'work', { name: '钳工台', w: 6, d: 3, use: 'write', act: '敲敲打打修东西', build: bench });
  nd('parts', 'work', { name: '零件箱', w: 3.4, d: 2.4, use: 'rummage', build: partsBox });
  nd('anvil', 'work', { name: '小铁砧', w: 3, d: 1.8, use: 'look', act: '叮叮当当敲一敲', say: ["叮！叮！", "敲出一个小钉子"], build: smithsBlock });
  // 花草
  nd('seedrack', 'garden', { name: '育苗架', w: 4.4, d: 1.8, use: 'sniff', build: seedStand });
  nd('flowerstand', 'garden', { name: '三层花架', w: 3.4, d: 1.8, use: 'sniff', build: flowerRack });
  nd('wcan', 'garden', { name: '铜喷壶', w: 2, d: 1.4, use: 'look', act: '拿起来浇浇花', say: ["花喝饱啦", "水珠亮晶晶的"], build: wateringCan });
  nd('bonsai', 'garden', { name: '小盆景', w: 2.4, d: 1.8, use: 'sniff', build: bonsai });
  nd('fern', 'garden', { name: '蕨类大盆', w: 2.6, d: 2.6, use: 'sniff', build: fernPot });
  // 阁楼
  nd('easel', 'attic', { name: '画架', w: 3, d: 2.4, use: 'write', act: '画一幅画', build: canvasStand });
  nd('horse', 'attic', { name: '旧木马', w: 4.4, d: 1.6, use: 'play', act: '骑上去摇一摇', say: ["驾！驾！", "摇啊摇"], seat: [0, 0, 4], build: toyHorse });
  nd('clothtrunk', 'attic', { name: '旧衣箱', w: 4, d: 2.4, use: 'rummage', build(t) { travelChest(t, true); } });
  nd('telescope', 'attic', { name: '黄铜望远镜', w: 2.6, d: 2.6, use: 'look', act: '看看远处', say: ["下面的田像一块块拼布", "那边有一群鸟飞过去"], build: telescope });
  // ---- 让家像家的那些：沙发、茶几、餐椅、床头柜、衣柜、五斗柜、矮书架、插花、边几（细节多一点，摆在墙边） ----
  // 起居与卧室的可摆家具。

  nd('coffeetable', 'common', { name: '茶几', w: 4.6, d: 2.8, use: 'look', act: '喝口热茶', say: ['茶还是温的', '一口茶，一页书'], build: coffeeTable });
  nd('chair', 'dining', { name: '餐椅', w: 2.2, d: 2.2, use: 'sit', seat: [0, 0.1, 3.6], act: '坐下歇歇脚', say: ['开饭了吗？', '这把椅子正好'], build: diningChair });
  nd('nightstand', 'common', { name: '床头柜', w: 2.4, d: 2, use: 'lamp', light: [-.432, -.287, 5.12], act: '开关小台灯', say: ['晚安小灯', '亮一点就不怕黑'], build(t) { chestOfDrawers(t, 2.4, 2, 3.6, 2); } });
  nd('wardrobe', 'common', { name: '衣柜', w: 6, d: 2.6, use: 'rummage', act: '换件衣服', say: ['今天穿哪件呢', '这条围巾好暖和'], build(t) { cabinetDoors(t, 6, 2.6, 11.23, CHESTNUT); } });
  nd('dresser', 'common', { name: '五斗柜', w: 5, d: 2.4, use: 'look', act: '整理抽屉', say: ['袜子都配好对了', '抽屉里藏着一颗糖'], build(t) { chestOfDrawers(t, 5, 2.4, 6.97, 5); } });
  nd('lowshelf', 'study', { name: '矮书架', w: 5, d: 1.6, use: 'read', act: '抽一本书看', say: ['这本讲的是会飞的浮岛', '书页里夹着一片干树叶'], build(t) { libraryShelf(t, 5, 1.6, 2, 2.472); } });
  nd('vase', 'common', { name: '插花', w: 1.8, d: 1.8, use: 'sniff', act: '闻闻花香', say: ['好香！', '今天的花开得真好'], build: bouquet });
  nd('sidetable', 'common', { name: '小边几', w: 2, d: 2, use: 'lamp', light: [.154, 0, 5.58], act: '开关台灯', say: ['暖暖的光', '亮了！'], build: sideLamp });
  // 通用
  nd('rugsq', 'common', { name: '方格地毯', w: 8, d: 6, walk: true, use: 'rug', flat: true, build(t) { wovenRug(t, true); } });
  nd('rugrun', 'common', { name: '长条地毯', w: 10, d: 3, walk: true, use: 'rug', flat: true, build(t) { wovenRug(t, false); } });
  nd('screen', 'common', { name: '折叠屏风', w: 6, d: 1.6, use: 'look', act: '在后面躲猫猫', say: ["你看不见我～", "嘘——"], build: paintedScreen });
  nd('clock', 'common', { name: '落地钟', w: 2.4, d: 1.8, use: 'look', act: '听听钟声', say: ["嘀嗒、嘀嗒……", "快到吃饭时间了吧"], build: floorClock });
  nd('crates', 'common', { name: '一摞木箱', w: 3.6, d: 3, use: 'rummage', build: stackedCrates });
  nd('hangplant', 'common', { name: '吊兰落地架', w: 2.4, d: 2.4, use: 'sniff', build: hangingIvy });
  nd('stove0', 'common', { name: '小铁炉', w: 3, d: 3, use: 'warm', build: ironStove });

  // 本来就有的家具 + 买了的家具里能摆进屋的
  const STARTER = ['armchair', 'rocker0', 'flamp', 'cattree', 'yarn', 'cushions', 'rug0', 'stool', 'bed', 'desk', 'trunk', 'potplant'];
  function owned(e) {
    const placed=new Set(Array.isArray(e.layout)?e.layout.map(it=>it?.f):[]);
    return Object.keys(D).filter(k=>{
      const d=D[k];
      if(d.exhibit)return !!e.relics?.[d.exhibit]&&!placed.has(k);
      if(d.souvenir)return !!e.keepsakes?.[d.souvenir]&&!placed.has(k);
      return !d.shop||e.owned?.[d.shop];
    });
  }
  // 第一次：照着原来固定的摆法摆好（老存档里选过的书桌 / 书架 / 钢琴…也照原样放）
  function defaultLayout(e) {
    const rm = e.room || {}, L = [];
    const add = (f, u, v, r = 0, lv = 0) => L.push({ f, u, v, r, lv });
    add(rm.rug ? 'rug' : 'rug0', rm.rug ? 24 : 22, 21);
    add('armchair', 29.2, 13); add('rocker0', 21.1, 13.1, 3); add('flamp', 14, 27.6); add('cattree', 7.6, 29.2); add('yarn', 11.8, 30.4); add('cushions', 25.6, 28.4); add('stool', 18, 6.4);
    add('bed', 15.75, 7.8, 0, 1); add('desk', 7.5, 6.1, 0, 1); add('trunk', 19.1, 15.2, 0, 1); add('potplant', 5.6, 15.6, 0, 1);
    if (rm.c1 === 'table') add('table', 12.6, 23.3); else if (rm.c1 === 'lamp') add('lamp', 11, 23);
    if (rm.c2 === 'plant') add('plant', 34.4, 15.4); else if (rm.c2 === 'shelf') add('shelf', 34.8, 8.3);
    if (!rm.c3 || rm.c3 === 'piano') add('piano', 31, 27.2); else if (rm.c3 === 'rocker') add('rocker', 30.8, 26.6, 3);
    return L;
  }
  function layout(e) {
    if (!Array.isArray(e.layout)) e.layout = defaultLayout(e);
    // 没有了的（比如存档里有、但物品被移除）就去掉
    if (e.layout.some((it) => !D[it.f])) e.layout = e.layout.filter((it) => D[it.f]);
    return e.layout;
  }
  // 世界里的占地矩形 [u0, v0, u1, v1]
  let SC = 1; // 浮岛里的家具比原来的小屋小一号
  function rect(it, pad = 0) { const d = D[it.f], odd = it.r % 2; const hw = (odd ? d.d : d.w) / 2 * SC + pad, hd = (odd ? d.w : d.d) / 2 * SC + pad; return [it.u - hw, it.v - hd, it.u + hw, it.v + hd]; }
  // 正面前面站的位置（宠物走到这儿再用它）
  function front(it, dist) { const d = D[it.f], k = d.d / 2 + (dist == null ? 1.8 : dist) / SC; return new TM(null, it.u, it.v, it.r, 0, SC).p(0, k); }
  function seat(it) { const d = D[it.f]; if (!d.seat) return null; const [x, y, z] = d.seat; const p = new TM(null, it.u, it.v, it.r, 0, SC).p(x, y); return { u: p[0], v: p[1], z: z * SC }; }
  function build(m, list, o = {}) {
    list.forEach((it, i) => {
      if (o.skip === i) return;
      const d = D[it.f]; if (!d) return; const k = o.idx ? o.idx(it) : i;
      m.pk(k >= 0 ? PICK0 + k : 0); d.build(new TM(m, it.u, it.v, it.r, o.zOf ? o.zOf(it) : it.lv ? o.LOFT : 0, o.S || 1), o, it); m.pk(0);
    });
  }
  const setScale = (s) => { SC = s; };
  // 新居已有实测的圆屋布置。进入城堡时不必临时从两层旧屋试排几千个候选坐标。
  const homePlan=[
    ["flamp","living",5.058579881656806,27.251748251748253,0],
    ["yarn","living",8,21,0],
    ["cushions","living",7,24,0],
    ["desk","bedroom",24.5,8.5,0],
    ["potrack","kitchen",34.5,35,3],
    ["rugrun","hall",24,40.5,0],
    ["screen","hall",23,38.5,0],
    ["toolwall","workshop",7,24,1],
    ["vise","workshop",7,27.5,2],
    ["parts","workshop",8.5,24,1],
    ["anvil","workshop",5,25,2],
    ["globe","library",37,33.5,1],
    ["ladder","library",37,31.5,1],
    ["easel","attic",37,33.5,0],
    ["horse","attic",38,31,2],
    ["crates","store",14.5,10.5,0],
    ["towel","laundry",33,11.5,0],
    ["hangplant","laundry",34.5,13,0],
    ["rugsq","cockpit",13,35,0],
    ["vase","hall",23,42.5,0],
    ["vase","kitchen",36,36.5,2],
    ["rocker0","living",8,26.5,2]
  ];
  function startHome(e){
    if(e.layoutV||Object.keys(e.room||{}).length||
      (e.layout&&JSON.stringify(e.layout)!==JSON.stringify(defaultLayout(e))))return false;
    e.layout=homePlan.map(([f,room,u,v,r])=>({f,room,u,v,r}));
    e.layoutV=10;
    e.glassWalk=1;
    return true;
  }
  // 首次放下纪念品时，先在布置镜头里比较占屏轮廓，再由房间做门洞和通行检查。
  // 直接用顶点投影，落地灯细杆的占地无法表示灯罩，梯子和靠垫也不是同一高度。
  function displayView(room,items,index,yaw,pitch=45){
    const F=PP.FORT,theta=yaw+(F.frameOf(room)?.rot||0);
    const a=Math.cos(theta)-Math.sin(theta),b=Math.cos(theta)+Math.sin(theta);
    const sa=Math.SQRT2*Math.sin(pitch*Math.PI/180),sb=Math.SQRT2*Math.cos(pitch*Math.PI/180);
    const xx=(u,v)=>2*(a*u-b*v),depth=(u,v)=>b*u+a*v;
    const forms=new Map();
    function project(points){
      let l=Infinity,t=Infinity,r=-Infinity,d=-Infinity;
      for(let j=0;j<points.length;j+=3){
        const u=points[j],v=points[j+1],z=points[j+2],x=xx(u,v),y=depth(u,v)*sa-z*sb;
        l=Math.min(l,x);r=Math.max(r,x);t=Math.min(t,y);d=Math.max(d,y);
      }
      return {l,r,t,d};
    }
    function frame(it){
      const key=it.f+'|'+it.r;
      let m=forms.get(key);
      if(!m){
        const mesh=new PP.g3.Mesh();
        build(mesh,[{...it,u:0,v:0,lv:0}],{S:F.FS});
        forms.set(key,m=project(mesh.p));
      }
      const x=xx(it.u,it.v),y=depth(it.u,it.v);
      return {l:x+m.l,r:x+m.r,t:y*sa+m.t,d:y*sa+m.d,z:y};
    }
    const obstacles=[];
    for(const [j,o] of items.entries()){
      if(j===index||o.room!==room||D[o.f].flat)continue;
      obstacles.push(frame(o));
    }
    for(const part of F.FIX){
      if(part.room!==room)continue;
      for(const [x,y,u,v] of part.obL||part.ob){
        const corners=[];
        for(const i of [x,u])for(const j of [y,v])corners.push(i,j,0,i,j,part.do==='dex'?12:7);
        obstacles.push({...project(corners),z:depth((x+u)/2,(y+v)/2)});
      }
    }
    return it=>{
      const pic=frame(it),span=(pic.r-pic.l)*(pic.d-pic.t);
      let covered=0,close=0;
      for(const o of obstacles){
        const w=Math.min(pic.r,o.r)-Math.max(pic.l,o.l),h=Math.min(pic.d,o.d)-Math.max(pic.t,o.t);
        if(w>0&&h>0)covered+=w*h/Math.max(.01,span)*(o.z>pic.z?1:.42);
        if(w>-1&&h>-1)close+=Math.min(w+1,h+1,1);
      }
      return {covered,close,depth:pic.z};
    };
  }
  PP.FURN = { displayView, startHome,D, TM, STARTER, owned, defaultLayout, layout, rect, front, seat, build, setScale, PICK0, CATS, MAXN: 128 };
})();
