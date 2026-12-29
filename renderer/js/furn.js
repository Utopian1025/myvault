// 小屋的家具：每件都是 3D 模型（和房子同一套方块 / 圆柱 / 布料材质），可以自由摆放、转向、收起来。
// 摆放存在 econ 数据里：E().layout = [{ f: 家具种类, u, v, r: 朝向 0~3, lv: 0 楼下 / 1 阁楼 }]
// 朝向：r=0 正面朝 +v（朝门那边），r=1 朝 -u，r=2 朝 -v（朝里墙），r=3 朝 +u
(function loadFurn(){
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
  // 曲线上的圆绳或弯木。相邻截面共享转弯处的圆周，不会裂成一节节的短管。
  function cord(t, path, r, col, mat = M.flat, n = 6) {
    const unit = a => { const d = Math.hypot(...a); return a.map(x => x / d); };
    const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const tri = (a, b, c) => t.m.triN(a.p, b.p, c.p, a.v, b.v, c.v, col, col, col, mat);
    let up, prev;
    const pts = path.map(p => t.q(p));
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i], a = pts[i - 1] || p, b = pts[i + 1] || p;
      const dir = unit([b[0] - a[0], b[1] - a[1], (b[2] - a[2]) / ZR]);
      const side = unit(cross(dir, up || (Math.abs(dir[2]) < .8 ? [0, 0, 1] : [1, 0, 0])));
      up = cross(side, dir);
      const ring = Array.from({length:n}, (_, j) => {
        const a = j * TAU / n, v = up.map((q, k) => q * Math.cos(a) + side[k] * Math.sin(a));
        return {v, p: p.map((x, k) => x + v[k] * r * t.s * (k === 2 ? ZR : 1))};
      });
      if (prev) for (let j = 0; j < n; j++) {
        const k = (j + 1) % n;
        tri(prev[j], prev[k], ring[k]);
        tri(prev[j], ring[k], ring[j]);
      }
      prev = ring;
    }
  }
  // 车木与拉坯。一行给出起始高度、半径、到下一圈的材质，接合处不重复封盖。
  function turn(t, x, y, profile, n = 8, cap = true) {
    for (let i = 1; i < profile.length; i++) {
      const [z0, r0, c, mat] = profile[i - 1], [z1, r1] = profile[i];
      t.cyl(x, y, z0, z1, r0, r1, c, mat || M.flat, n, cap && i === profile.length - 1);
    }
  }
  // 缝合相邻截面时统一考虑游戏的纵横比。花瓣两边开放，软垫、布袋和面包截面闭合。
  function ringNormals(rings, closed = true) {
    const N = rings[0].length;
    return rings.map((row, k) => row.map((p, i) => {
      const prev = row[i - 1] || (closed ? row[N - 1] : p), next = row[i + 1] || (closed ? row[0] : p);
      const lo = rings[Math.max(0, k - 1)][i], hi = rings[Math.min(k + 1, rings.length - 1)][i];
      const ux = next[0] - prev[0], uy = next[1] - prev[1], uz = (next[2] - prev[2]) / ZR;
      const vx = hi[0] - lo[0], vy = hi[1] - lo[1], vz = (hi[2] - lo[2]) / ZR;
      const v = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
      const l = Math.hypot(...v) || 1;
      return v.map(q => q / l);
    }));
  }
  function surface(t, rings, colors, mat, closed = true) {
    const normals = ringNormals(rings, closed), n = rings[0].length;
    for (let k = 1; k < rings.length; k++) {
      const a = rings[k - 1], b = rings[k], na = normals[k - 1], nb = normals[k];
      const ca = colors[k - 1], cb = colors[k];
      for (let i = 0; i < (closed ? n : n - 1); i++) {
        const j = (i + 1) % n;
        t.m.triN(a[i], a[j], b[j], na[i], na[j], nb[j], ca[i], ca[j], cb[j], mat);
        t.m.triN(a[i], b[j], b[i], na[i], nb[j], nb[i], ca[i], cb[j], cb[i], mat);
      }
    }
  }

  // 从底布向上缝合，包边收腰。拉扣处向内收，褶皱随面料到边角渐淡。
  function pad(t, x, y, z, w, d, h, color, piping, angle = 0, tuft = false, back = 0, pattern = 0) {
    const N = pattern ? 24 : tuft ? 20 : Math.max(w, d) < 1.48 || Math.min(w, d) < .42 ? 12 : 16;
    const ca = Math.cos(angle), sa = Math.sin(angle);
    // back 为非零时转成立背，d 沿竖直方向、h 沿进深方向，back 是每单位高度的后倾量。
    const P = (a, b, c) => back
      ? t.q([x + a, y + c - back * (d / 2 - b), z + d / 2 - b])
      : t.q([x + ca * a - sa * b, y + sa * a + ca * b, z + c]);
    const pow = v => Math.sign(v) * Math.pow(Math.abs(v), tuft ? .605 : .548);
    const levels = [[.729, 0], [.947, .213], [.981, .406], [1, .454],
      [1, .551], [.975, .596], [.936, .789], [.787, .929], [.486, 1]];
    if (tuft) levels.push([.226, .963], [.103, .828]);
    else if (h < .4) levels.splice(5, 3, [.939, .827]);
    const rings = levels.map(([r, up]) => Array.from({length:N}, (_, i) => {
      const a = i * TAU / N, c = Math.cos(a), s = Math.sin(a);
      const draw = !tuft || up < .65 ? 0 : (1 - r) * .071 * Math.max(0, Math.cos(8 * a + angle));
      const wrinkle = tuft ? 1 - .011 * (1 + Math.cos(4 * a)) * (1 - Math.abs(2 * up - 1)) : 1;
      return P(w * .5 * r * pow(c) * wrinkle, d * .5 * r * pow(s) * wrinkle, h * (up - draw));
    }));
    const normals = ringNormals(rings);
    const shades = levels.map(([r, up]) => tone(color, .75 + up * .29 - (tuft && r < .23 ? .127 : 0)));
    const top = levels.length - 1, center = P(0, 0, h * (tuft ? .813 : 1));
    const stitch = (i, up) => {
      const a = i * TAU / 8, r = Math.min(w * .038, back ? d * .018 : d * .038);
      return P(r * Math.cos(a), r * Math.sin(a) * (back ? ZR : 1), h * up);
    };
    for (let i = 0; i < N; i++) {
      const j = (i + 1) % N;
      for (let k = 0; k < top; k++) {
        const a = rings[k], b = rings[k + 1], na = normals[k], nb = normals[k + 1];
        const c0 = k === 3 ? piping : shades[k], c1 = k === 3 ? piping : shades[k + 1];
        t.m.triN(a[i], a[j], b[j], na[i], na[j], nb[j], c0, c0, c1, M.cloth);
        t.m.triN(a[i], b[j], b[i], na[i], nb[j], nb[i], c0, c1, c1, M.cloth);
      }
      t.m.tri(rings[0][i], P(0, 0, 0), rings[0][j], shades[0], M.cloth);
      t.m.tri(rings[top][j], center, rings[top][i], shades[top], M.cloth);
      if (!tuft) continue;
      // 拉扣与边缘刺绣跟随软包的真实曲面，旋转和立起时一起移动。
      if (i < 8) {
        const a = stitch(i, .857), b = stitch(i + 1, .857);
        t.m.tri(a, b, P(0, 0, h * .886), piping, M.cloth);
        t.m.quad(b, a, stitch(i, .755), stitch(i + 1, .755), tone(piping, .791), M.cloth);
      }
      if (!pattern) continue;
      // 以单个三角形的重心插值走针，针脚和花瓣都贴着布面。
      const point = (a, b, c, u, v) => a.map((x, l) =>
        x + u * (b[l] - x) + v * (c[l] - x) + (l === 2 ? .012 * t.s : 0));
      const A = rings[6], B = rings[7];
      const stitchAt = (u, v) => u > v ? point(A[i], A[j], B[j], u - v, v) : point(A[i], B[j], B[i], u, v - u);
      if (pattern !== 2 || i % 3 === 1) {
        const accent = pattern === 2 ? '#ba7752' : piping;
        t.m.quad(stitchAt(.21, .616), stitchAt(.796, .616), stitchAt(.78, .746), stitchAt(.19, .746), accent, M.cloth);
      }
      if (pattern === 1 && i % 3 === 0) {
        const a = rings[8], b = rings[9], prev = (i + N - 1) % N;
        const tip = point(a[i], b[i], b[j], .044, 0), root = point(a[i], b[i], b[j], .985, 0);
        t.m.tri(tip, point(a[i], b[i], a[prev], .39, .20), root, piping, M.cloth);
        t.m.tri(root, point(a[i], b[i], b[j], .086, .417), tip, '#f4d59b', M.cloth);
      }
    }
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
      // 两半叶片共用中脉，不沿叶柄到叶尖的对角线重复盖面。
      t.quad(ridge, mid, leaf(.46, -.34, .3), tip, '#4b805e', M.leaf);
      t.quad(ridge, tip, leaf(.49, .34, .26), mid, '#80a464', M.leaf);
    }
    const c = Math.cos(a), s = Math.sin(a), ct = Math.cos(tilt), st = Math.sin(tilt);
    const at = (u, v, h) => [x + r * ((u * ct + h * st) * c - v * s),
      y + r * ((u * ct + h * st) * s + v * c), z + ZR * r * (h * ct - u * st)];
    const shadow = tone(color, .86), edge = tone(color, 1.09);
    for (let i = 0; i < 6; i++) {
      const b = i * TAU / 6, cb = Math.cos(b), sb = Math.sin(b);
      const p = (u, v, h) => at(cb * u - sb * v, sb * u + cb * v, h);
      const petal = [
        [p(.071, -.054, -.035), p(.048, 0, -.042), p(.071, .054, -.035)],
        [p(.59, -.32, .203), p(.61, 0, .12), p(.59, .32, .203)],
        [p(.894, -.244, .33), p(.912, 0, .249), p(.894, .244, .33)],
        [p(1.013, -.134, .371), p(1.034, 0, .372), p(1.013, .134, .371)]
      ];
      surface(t, petal.map(row => row.map(q => t.q(q))), [[shadow, shadow, shadow], [color, shadow, color],
        [edge, color, edge], [edge, edge, edge]], M.flat, false);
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
      [0, .581, WALNUT], [.104, .677, CHESTNUT], [.211, .66, PEAR], [.283, .597, WALNUT],
      [.394, .518, CHESTNUT], [.63, .369, BRASS, M.metal], [.694, .331, PEAR],
      [1.053, .236, CHESTNUT], [1.642, .159, CHESTNUT], [2.502, .192, PEAR],
      [2.664, .284, BRASS, M.metal], [2.771, .301, CHESTNUT], [3.013, .657, WALNUT],
      [3.106, .723, CHESTNUT], [3.223, .712, PEAR], [3.31, .651]
    ]);
    // 从深青底釉过渡到乳白，腹部的垂釉和曲面共用一张网。
    const profile = [[3.31,.291,'#3e726e'], [3.434,.31,JADE], [3.582,.435,'#5a9185'],
      [3.885,.542,'#b8d3b6'], [4.16,.531,'#eff1da'], [4.437,.448,'#d8e6ce'],
      [4.724,.269,'#a7cabb'], [4.931,.222,JADE], [5.053,.241,'#31615f']];
    const rings = profile.map(([z, r]) => Array.from({length:20}, (_, i) =>
      t.q([r * Math.cos(i * TAU / 20), r * Math.sin(i * TAU / 20), z])));
    const colors = profile.map(([z, r, c], k) => Array.from({length:20}, (_, i) =>
      k === 3 && i % 2 ? '#629a83' : k === 2 && !(i % 2) ? '#d2cca0' : c));
    surface(t, rings, colors, M.flat);
    // 釉下的双瓣纹沿着原三角面走，转到侧面也不会翘出瓶身。
    for (let i = 0; i < 20; i += 2) {
      const a = rings[3][i], b = rings[4][i], left = rings[3][(i + 19) % 20], right = rings[4][i + 1];
      const point = (v, p, u) => a.map((x, k) => x + (b[k] - x) * v + (p[k] - x) * u +
        (k < 2 ? .017 * (x - (k ? t.v : t.u)) : 0));
      const root = point(.045, a, 0), tip = point(.979, a, 0);
      t.m.tri(root, point(.48, left, .318), tip, JADE, M.flat);
      t.m.tri(root, point(.335, right, .327), tip, '#bd8c4e', M.metal);
    }
    porcelain(t, 0, 0, 0, 1, [[.24, 5.014], [.273, 5.079, JADE], [.279, 5.144, BRASS, M.metal],
      [.207, 5.157, LINEN], [.174, 5.112, '#41685a'], [0, 5.113, '#325845']], 10);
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
    // 可踩的扁坐垫。最高扣子也要比完整一步低一格体素，不能在走道上形成矮墙。
    pad(t, -1.82, .34, 0, 1.84, 1.80, .874, '#e4b368', LINEN, .08, true, 0, 2);
    pad(t, 1.81, .38, 0, 1.84, 1.79, .842, '#638b91', '#e2c694', -.13, true, 0, 3);
    pad(t, 0, -.55, 0, 1.83, 1.73, .94, '#c77666', '#f0c990', .07, true, 0, 1);
  }

  // 摇椅的两根弯木在中心落地，扶手、背柱和后垫都随椅架支撑。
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
      board(t, x, .03, .33, 2.18, 4.66, .30, wood);
    }
    for (const y of [-.84, .9]) rod(t, [-1.42, y, 1.21], [1.42, y, 1.21], .105, WALNUT);
    board(t, 0, .09, 2.98, 2.28, z - .99, .4, wood);
    for (let i = -3; i <= 3; i++) {
      const x = i * .37;
      rod(t, [x, -.89, z - .6], [x, -1.22, 7.78 + .43 * (1 - i * i / 9)], .073, PEAR, M.flat, .098);
    }
    const arch = Array.from({length:11}, (_, k) => [(k / 5 - 1) * 1.41, -1.225, 7.77 + .41 * Math.sin(k * Math.PI / 10)]);
    cord(t, arch, .109, wood, M.flat, 8);
    if (fabric) {
      pad(t, 0, .15, z - .61, 2.56, 2.2, .64, '#be6955', '#f1bf83');
      pad(t, 0, -.994, z - .124, 2.56, 3.72, .402, '#527d79', '#d6b47e', 0, true, .057);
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
    // 褶幅向上收窄，包边随每道褶弯折。拉线从支撑灯罩的铜臂垂下。
    const n = 24, p = (j, f, up) => {
      const a = j * TAU / n, k = f * r * (j % 2 ? .949 : 1);
      return [Math.cos(a) * k, Math.sin(a) * k, bottom + up];
    };
    for (let i = 0; i < n; i++) {
      const strip = (u, v, k, l, c, mat) => t.quad(p(i, u, v), p(i + 1, u, v), p(i + 1, k, l), p(i, k, l), c, mat);
      strip(.968, 0, 1, .114, OLD_BRASS, M.metal);
      strip(1, .114, .968, .189, '#ebba6c', M.metal);
      strip(.968, .189, .583, 2.024, i % 2 ? '#e4ab65' : '#ffc57a', M.glow);
      strip(.583, 2.024, .57, 2.188, BRASS, M.metal);
      t.tri(p(i, .57, 2.188), p(i + 1, .57, 2.188), [0, 0, h - .427], '#956843', M.metal);
      if (i % 8 === 0) rod(t, [0, 0, bottom + .362], p(i, .982, .121), .023, OLD_BRASS, M.metal, .018, 5);
    }
    t.cyl(0, 0, h - .469, h - .17, .334, .11, JADE, M.metal, 8);
    t.cyl(0, 0, h - .17, h, .091, .08, BRASS, M.metal, 7);
    turn(t, 0, 0, [[bottom + .233, .131, '#ffde91', M.glow], [bottom + .489, .215, '#ffe6ab', M.glow],
      [bottom + .806, .159, '#ffdc89', M.glow], [bottom + .931, .039]], 7);
    t.cyl(.573, 0, bottom - 1.18, bottom + .21, .019, .019, OLD_BRASS, M.metal, 5);
    turn(t, .573, 0, [[bottom - 1.41, .031, BRASS, M.metal], [bottom - 1.286, .079, JADE],
      [bottom - 1.136, .047]], 7);
  }
  // 线团的经线贴着球身转弯，再从侧面斜绕一束。沟槽和纱脊共用顶点，
  // 两头收进底下那层毛线，近看没有一节节露头的短圆柱。
  function woolBall(t, x, y, z, r, col, angle) {
    function wrap(layer, rows, n) {
      const over = layer > 0, crossing = layer === 2;
      const a = angle + (crossing ? .18 : over ? 1.17 : 0), ca = Math.cos(a), sa = Math.sin(a);
      const pole = crossing ? -.67 * Math.cos(angle) : .29 * Math.sin(angle + 1), cp = Math.cos(pole), sp = Math.sin(pole);
      const N = (u, v, w) => {
        const f = cp * u - sp * w, h = sp * u + cp * w;
        return [ca * f - sa * v, sa * f + ca * v, h];
      };
      const point = (j, i) => {
        const t0 = j / n - .5, u = i / rows - .5, ridge = i & 1;
        const lon = t0 * (crossing ? 4.746 : over ? 4.387 : TAU) + (crossing ? .565 : 0);
        const lat = (crossing ? .797 : over ? .937 : Math.PI) * u + Math.cos(Math.PI * u) * .107 * Math.sin(2 * lon + a);
        const dir = N(Math.sin(lat), Math.cos(lat) * Math.sin(lon), Math.cos(lat) * Math.cos(lon));
        const edge = !i || i === rows || !j || j === n;
        // 线带半径还要包住相邻采样点间的弦，避免底层线峰露出散点。
        const crest = crossing ? 1.017 + .02 * ridge : 1.079 + .023 * ridge;
        const radius = r * (over ? (edge ? .842 : crest) : .939 + ridge * .024);
        const p = t.q([x + dir[0] * radius, y + dir[1] * radius, z + dir[2] * radius * ZR]);
        const normal = t.p(dir[0], dir[1]);
        const v = [(normal[0] - t.u) / t.s, (normal[1] - t.v) / t.s, dir[2]];
        const c = tone(col, (.93 + .108 * dir[2]) * ((crossing ? .778 : over ? .83 : .761) + .405 * ridge));
        return {p, v, c};
      };
      const tri = (a, b, c) => t.m.triN(a.p, b.p, c.p, a.v, b.v, c.v, a.c, b.c, c.c, M.cloth);
      let prev;
      for (let i = 0; i <= rows; i++) {
        const row = Array.from({length:n + 1}, (_, j) => point(j, i));
        if (i) for (let j = 0; j < n; j++) {
          if (over || i > 1) tri(prev[j], row[j], prev[j + 1]);
          if (over || i < rows) tri(row[j], row[j + 1], prev[j + 1]);
        }
        prev = row;
      }
    }
    wrap(0, 14, 12);
    // 斜向的腰带压住前一股线，交叉处留出一层线径，远端收回球身。
    wrap(2, 8, 10);
    wrap(1, 10, 11);
  }
  function wicker(t, n, lift) {
    // 空心藤篮。每层纬条轮流跨过竖筋，卷边的斜向缠带从外侧一直包到内沿。
    const W = (j, r, z) => [Math.cos(j * TAU / n) * r, Math.sin(j * TAU / n) * r, z * lift];
    const side = (z) => 1.17 + z * .17;
    const edge = [[1.361, 1.241], [1.445, 1.353], [1.451, 1.548], [1.392, 1.657], [1.319, 1.567], [1.332, 1.412]];
    const coil = (j, k) => W(j + k * .32, edge[k][0] + (j % 2 ? .012 : -.01), edge[k][1]);
    t.cyl(0, 0, 0, .139 * lift, 1.096, 1.193, WALNUT, M.flat, 14);
    t.cyl(0, 0, .126 * lift, .582 * lift, 1.16, 1.213, '#9a6241', M.flat, 14, true, '#ae7653');
    const liner = j => W(j, 1.297 + .024 * Math.sin(j * TAU / n * 6), 1.312 + .063 * Math.sin(j * TAU / n * 9));
    for (let i = 0; i < n; i++) {
      t.quad(W(i, 1.168, .115), W(i + 1, 1.168, .115), liner(i + 1), liner(i), '#be976b', M.cloth);
      t.quad(liner(i), liner(i + 1), W(i + 1, 1.343, 1.534), W(i, 1.343, 1.534), '#f0c88c', M.cloth);
      if (!(i % 2)) t.quad(W(i - .135, 1.198, .127), W(i + .135, 1.198, .127),
        W(i + .135, 1.401, 1.348), W(i - .135, 1.401, 1.348), '#dfac6a');
      for (let k = 0; k < 4; k++) {
        const pt = (j, f) => {
          const z = .132 + (k + f) * .29, high = (k + j) % 2;
          return W(j, side(z) + (high ? .042 : -.043) - (f === .55 ? 0 : .017), z);
        };
        const c = k % 2 ? '#c8884f' : '#cb9356';
        t.quad(pt(i, 0), pt(i + 1, 0), pt(i + 1, .55), pt(i, .55), tone(c, .88));
        t.quad(pt(i, .55), pt(i + 1, .55), pt(i + 1, .978), pt(i, .978), tone(c, 1.07));
      }
      for (let k = 0; k < edge.length - 1; k++)
        t.quad(coil(i, k), coil(i + 1, k), coil(i + 1, k + 1), coil(i, k + 1), i % 2 ? '#e4ae69' : '#bd7c47');
    }
  }
  function yarnBasket(t) {
    wicker(t, 32, 1);
    woolBall(t, .736, .28, 1.795, .546, '#cd6c54', .49);
    woolBall(t, -.302, .714, 1.692, .535, '#dfaa4e', 2.429);
    woolBall(t, -.774, -.283, 1.807, .529, '#47847e', -.74);
    woolBall(t, .256, -.738, 1.862, .543, '#bc7281', 1.088);
    // 一前一后插入，保留针帽间的高低差。
    for (const s of [-1, 1]) {
      const pin = (u) => [s * (-.504 + u * 1.11), s * (u * .078 - .226) - .074, 1.176 + u * (2.948 + .123 * s)];
      tube(t, pin(0), pin(1), [[0, .031, '#f1cd9b', M.plank], [.912, .044, OLD_BRASS],
        [.942, .073, BRASS], [.976, .069, JADE], [.994, .042, JADE], [1, 0]], 7);
    }
    // 从琥珀色线团上滑落的一小圈线，绕过篮口再收回藤条下。
    const thread = [[-.325, .871, 2.704], [-.242, .943, 2.887], [-.13, 1.049, 2.862],
      [-.032, 1.152, 2.628], [.012, 1.224, 2.312], [.042, 1.319, 1.914], [.108, 1.389, 1.739],
      [.173, 1.434, 1.674], [.257, 1.465, 1.486], [.325, 1.429, 1.211], [.361, 1.379, .984],
      [.359, 1.352, .813], [.314, 1.335, .684], [.259, 1.358, .693], [.219, 1.389, .822],
      [.191, 1.406, 1.008], [.201, 1.369, 1.163], [.226, 1.319, 1.209]];
    cord(t, thread, .025, '#eaba55', M.cloth, 5);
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
  // 桌板从脚线向上车出圆角和亮边。嵌线与桌面共用平面和边，不叠浮在表面。
  // 板心由相邻的木条拼成。先裁到圆角包边，再给每块板单独传递真实的横纹位置。
  // 与廊板共用 M.plank 编码，在屋里转动家具时纹路也顺着木头转。
  function tableBoards(t,field,y,depth,top){
    const n=Math.max(3,Math.round(depth/.62)),step=depth/n;
    const clip=(poly,edge,side)=>{
      const list=[];
      let a=poly.at(-1);
      for(const b of poly){
        const i=(a[1]-edge)*side>=0,j=(b[1]-edge)*side>=0;
        if(i!==j){
          const u=(edge-a[1])/(b[1]-a[1]);
          if(u>1e-6&&u<1-1e-6)list.push([a[0]+u*(b[0]-a[0]),edge,a[2]]);
        }
        if(j)list.push(b);
        a=b;
      }
      return list;
    };
    for(let row=0;row<n;row++){
      const a=y-.5*depth+row*step,b=a+step;
      const q=clip(clip(field,a-1e-7,1),b+1e-7,-1);
      const wood=tone(top,[1.017,.963,1.03,.991,.942][row%5]);
      const base=64.2+2*((row+13)%32+(t.r%2?32:0));
      for(let i=1;i+1<q.length;i++){
        const points=[q[0],q[i],q[i+1]],start=t.m.w?.length;
        t.tri(...points,wood,M.plank);
        if(start!=null)for(let j=0;j<3;j++)t.m.w[start+j]=-base-.01-.98*(points[j][1]-a)/step;
      }
    }
  }
  function board(t, x, y, w, d, z, h, c = CHESTNUT, top = PEAR, mat = M.plank, inlay = false) {
    const b = Math.min(.176, d * .146, w * .146), e = Math.min(h * .205, .112);
    const ring = (r, a) => {
      const q = [], u = w / 2 - r, v = d / 2 - r, k = Math.max(.019, b - r);
      for (const [sx, sy] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) {
        const p = (s, t) => [x + sx * (u - s * k), y + sy * (v - t * k), z + a];
        const first = sx === sy ? 1 : 0;
        q.push(p(1 - first, first));
        if (b > .081) q.push(p(.293, .293));
        q.push(p(first, 1 - first));
      }
      return q;
    };
    const band = (a, b, color, material = M.flat) => {
      for (let i = 0; i < a.length; i++) {
        const j = (i + 1) % a.length;
        t.quad(a[i], a[j], b[j], b[i], color, material);
      }
    };
    const foot = ring(.037, 0), lower = ring(0, e), upper = ring(0, h - e), rim = ring(.046, h);
    band(foot, lower, WALNUT);
    band(lower, upper, c);
    band(upper, rim, top);
    const field = inlay ? ring(.163, h) : rim;
    if (inlay) {
      const line = ring(.131, h);
      band(rim, line, '#815343');
      band(line, field, '#563a32');
      tableBoards(t,field,y,d-.326,top);
    }
    for (let i = 0; i < foot.length; i++) {
      const j = (i + 1) % foot.length;
      if(!inlay)t.tri([x, y, z + h], field[i], field[j], top, mat);
      t.tri([x, y, z], foot[j], foot[i], c);
    }
  }
  function brassPull(t, x, y, z, w) {
    for (const s of [-1, 1]) {
      const a = x + s * w / 2;
      t.disc(a, y + .009, z, .079, 'v', BRASS, M.metal);
    }
    const p = (s, d, h) => [x + s * w / 2, y + d, z + h];
    cord(t, [p(-1, -.014, 0), p(-1, .068, -.037), p(-.76, .124, -.113),
      p(0, .129, -.137), p(.76, .124, -.113), p(1, .068, -.037), p(1, -.014, 0)], .043, BRASS, M.metal);
  }
  function writingLamp(t, x, y, z) {
    turn(t, x, y, [[z, .414, JADE, M.metal], [z + .135, .408, BRASS, M.metal],
      [z + .224, .344, OLD_BRASS, M.metal], [z + .37, .14, BRASS, M.metal], [z + .57, .10]], 8);
    t.cyl(x, y, z + .517, z + 2.04, .064, .057, BRASS, M.metal, 7);
    t.cyl(x, y, z + 1.38, z + 1.81, .09, .163, '#ffdc94', M.glow, 8);
    turn(t, x, y, [[z + 1.556, .618, OLD_BRASS, M.metal], [z + 1.641, .629, BRASS, M.metal],
      [z + 1.699, .578, '#306059', M.metal], [z + 2.021, .513, JADE, M.metal],
      [z + 2.236, .419, '#629184', M.metal], [z + 2.394, .281, JADE, M.metal],
      [z + 2.432, .228, BRASS, M.metal], [z + 2.527, .132]], 9);
    t.cyl(x, y, z + 2.512, z + 2.69, .09, .076, WALNUT, M.metal, 7);
    t.cyl(x + .387, y, z + 1.087, z + 1.687, .021, .018, OLD_BRASS, M.metal, 5);
    t.cyl(x + .387, y, z + .945, z + 1.113, .041, .06, BRASS, M.metal, 6);
    rod(t, [x, y, z + 1.739], [x + .598, y, z + 1.598], .021, OLD_BRASS, M.metal);
  }

  function writingQuill(t, x, y, z) {
    turn(t, x, y, [[z, .226, '#263f4b'], [z + .119, .239, '#375467'], [z + .414, .244, '#59737d'],
      [z + .52, .121, BRASS, M.metal], [z + .601, .137, '#342f37'], [z + .614, .091]], 8);
    const p = (f, w, d = 0) => [x + f * (.238 + .344 * f) + w, y + .131 * Math.sin(4 * f) + d,
      z + .599 + f * 1.917 - .969 * w];
    rod(t, p(0, 0), p(.402, 0), .027, WALNUT, M.flat, .022);
    const barb = (i, s) => p(.392 + .606 * i / 6, s * .137 * Math.sin(Math.PI * i / 6) * (s < 0 ? 1 : .732), .031 * Math.sin(Math.PI * i / 6));
    for (let i = 0; i < 6; i++) {
      const a = p(.392 + .606 * (i / 6) ** 1.35, 0), b = p(.392 + .606 * ((i + 1) / 6) ** 1.35, 0);
      for (const s of [-1, 1]) {
        const c = i === 5 ? JADE : s === 1 ? '#dbb881' : '#ffe7b4';
        if (i) t.tri(a, barb(i, s), b, c);
        if (i < 5) t.tri(b, barb(i, s), barb(i + 1, s), c);
      }
    }
    cord(t, Array.from({length:7}, (_, i) => p(.392 + .606 * (i / 6) ** 1.35, 0)), .011, '#a56d42', M.flat, 4);
  }
  // 翻到植物观察页。索引、叶片、书签跟着纸张的折线，纸边在书口分成两叠。
  function journal(t, x, y, z, w, diary = false) {
    const p = (u, v, h) => [x + w * u, y + w * v, z + w * h];
    const curve = [0, .23, .51, .8, 1], up = [.20, .32, .36, .318, .235];
    t.box(...p(-1.057, -.79, 0), ...p(1.057, .79, .078), '#873e38', M.cloth);
    for (const sign of [-1, 1]) {
      const q = (i, v, f = 1) => p(curve[i] * sign, v, .078 + (up[i] - .078) * f);
      for (let i = 0; i < 4; i++) {
        t.quad(q(i, -.74), q(i + 1, -.74), q(i + 1, .74), q(i, .74), i ? '#f5e6c5' : '#e8d2a6');
        for (const v of [-.74, .74]) {
          t.quad(q(i, v, 0), q(i + 1, v, 0), q(i + 1, v, .425), q(i, v, .425), '#c49764');
          t.quad(q(i, v, .425), q(i + 1, v, .425), q(i + 1, v), q(i, v), LINEN);
        }
      }
      t.quad(q(4, -.74), q(4, .74), q(4, .74, 0), q(4, -.74, 0), LINEN);
    }
    const paper = (u, v) => {
      const a = Math.abs(u), i = curve.findIndex(end => end > a);
      const f = (a - curve[i - 1]) / (curve[i] - curve[i - 1]);
      return p(u, v, up[i - 1] + (up[i] - up[i - 1]) * f + .013);
    };
    const rule = (u, end, v, h, c) => {
      for (const edge of [.23, .51, .8, 1]) {
        if (u >= edge || u >= end) continue;
        const to = Math.min(edge, end);
        t.quad(paper(u, v), paper(to, v), paper(to, v + h), paper(u, v + h), c);
        u = to;
      }
    };
    // 书房图鉴夹着花枝，写字台的日记画着昨晚飞过的热气球。书页弧面分段排墨。
    const ink = (u, v, lift = 0) => {
      const q = paper(u,v);
      q[2] += lift*w;
      return q;
    };
    const stroke = (u,v,a,b,h,color,lift=0) => {
      const k = h/Math.hypot(u-a,v-b),x=(b-v)*k,y=(u-a)*k;
      t.quad(ink(u-x,v-y,lift),ink(a-x,b-y,lift),ink(a+x,b+y,lift),ink(u+x,v+y,lift),color);
    };
    const seal = diary ? '#af513b' : '#567767';
    rule(.177, .549, -.556, .042, seal);
    rule(.581, .702, -.553, .034, '#aa704a');
    rule(.173, .894, -.451, .011, '#c49669');
    for (let j = 0; j < 7; j++) {
      const v = -.341 + .128*j;
      const a = j%3 === 0 ? .231 : .164;
      for (let k=0; k<4; k++) {
        const x = a+.165*k, end = x+.088+.061*Math.cos(j*7+k*6.72)**2;
        if (k===3 && j%3===2) continue;
        rule(x,end,v+.009*Math.sin(j+k),.017 + .008*Math.sin(j*3+k)**2,'#806246');
      }
      if (!(j%3)) t.quad(ink(.134,v+.014),ink(.161,v-.031),ink(.191,v+.014),ink(.161,v+.047),seal);
    }
    rule(.629,.869,.578,.013,'#a56d4a');
    if (diary) {
      const q=(a,b,d=0)=>ink(-.515+a,b-.184,d);
      const profile = [[-.355,.035],[-.324,.124],[-.206,.209],[-.066,.224],[.098,.197],[.311,.087]];
      for(let i=0;i<profile.length-1;i++) {
        const [v,w0]=profile[i],[v1,w1]=profile[i+1];
        for(let j=-2;j<2;j++){
          const stripe = (k,r,h) => q(k*r*.5,h);
          t.quad(stripe(j,w0,v),stripe(j+1,w0,v),stripe(j+1,w1,v1),stripe(j,w1,v1),
            ['#923d36','#e9b874','#bf694a','#367671'][j+2]);
        }
      }
      for (const side of [-1,1]) {
        stroke(-.515+.088*side,.125,-.515+.041*side,.236,.009,WALNUT);
        stroke(-.515+.176*side,.369,-.515+.234*side,.405,.012,JADE);
        stroke(-.515+.234*side,.405,-.515+.301*side,.347,.012,JADE);
      }
      t.quad(q(-.053,.419),q(.054,.419),q(.043,.494),q(-.046,.494),CHESTNUT);
      stroke(-.747,.512,-.316,.512,.012,'#ae6944');
    } else {
      const stem = v => -.49 - .052*Math.sin(3.54*v);
      for (let i=0;i<5;i++) {
        const v=.548-i*.154,u=stem(v),s=i%2?1:-1;
        stroke(u,v,stem(v-.154),v-.154,.008,'#69774c');
        const tip=ink(u+.261*s,v-.167),stemPt=ink(u,v),mid=ink(u+.139*s,v-.097,.011);
        for (const j of [-1,1]) {
          const edge=ink(u+(.157+.036*j)*s,v-.104+.081*j);
          const c=j===1?'#739c67':'#46735b';
          t.tri(stemPt,edge,mid,c); t.tri(edge,tip,mid,c);
        }
      }
      const rim=(a,r,d)=>ink(-.453+r*Math.cos(a),-.361+r*1.309*Math.sin(a),d);
      for (let j=0;j<7;j++) {
        const a=TAU*j/7;
        const p0=rim(a,.012,.014), p1=rim(a-.382,.109,.016);
        const p2=rim(a,.161,.018), p3=rim(a+.366,.124,.019);
        t.quad(p0,p1,p2,p3,j%2?'#b54e3a':'#d18258');
        t.tri(rim(a,.053,.024),rim(a+TAU/7,.053,.024),ink(-.453,-.361,.024),'#df9d47');
      }
    }
    t.quad(p(.01, .20, .231), p(.104, .20, .282), p(.104, .76, .282), p(.01, .76, .231), '#ad4438', M.cloth);
    t.quad(p(.01, .76, .231), p(.104, .76, .282), p(.104, .94, .061), p(.01, .94, .048), '#bc503f', M.cloth);
  }
  function writingDesk(t, plain) {
    const hw = plain ? 3 : 2.50, hd = plain ? 2.3 : 1.50, z = 5.62;
    for (const x of [hw - .31, .31 - hw]) for (const y of [hd - .29, .29 - hd]) {
      turn(t, x, y, [[0, .106, OLD_BRASS, M.metal], [.222, .124, CHESTNUT], [.354, .107, WALNUT],
        [3.534, .149, PEAR], [3.646, .18, CHESTNUT], [3.796, .168, BRASS, M.metal],
        [3.865, .197, CHESTNUT], [z - .419, .184]], 7, false);
    }
    board(t, 0, 0, 2 * hw, 2 * hd, z - .52, .52, CHESTNUT, PEAR, M.plank, true);
    t.box(.29 - hw, .29 - hd, 4.02, hw - .29, hd - .29, z - .50, WALNUT, M.plank);
    for (const sign of [-1, 1]) {
      const x = (hw - .39) / 2 * sign, w = hw / 2 - .246;
      t.box(x - w, hd - .36, 4.09, x + w, hd - .213, 5.04, '#8d593d', M.plank);
      t.box(x - w + .099, hd - .232, 4.193, x + w - .099, hd - .19, 4.937, '#a87248', M.plank);
      brassPull(t, x, hd - .19, 4.639, .65);
    }
    // 从门口也能看到桌背。牙板嵌一片对称的浅色木皮。
    const y = .217 - hd;
    t.box(.632 - hw, y, 4.136, hw - .632, y + .091, 4.988, CHESTNUT, M.plank);
    for (const s of [-1, 1]) {
      const q = (x, z) => [s * x, y - .012, z];
      t.quad(q(.044, 4.614), q(.217, 4.394), q(.537, 4.614), q(.203, 4.667), '#a57848');
      t.quad(q(.641, 4.544), q(hw - .731, 4.544), q(hw - .731, 4.591), q(.513, 4.591), '#a57848');
    }
    t.box(-1.81, -.83, z, 1.18, 1.17, z + .054, JADE, M.cloth);
    journal(t, -.32, .139, z + .054, 1.02, true);
    if (!plain) {
      writingLamp(t, 1.64, -.76, z);
      writingQuill(t, 1.61, .43, z);
    } else teaCup(t, 1.78, .61, z);
  }
  // 釉面过唇口后向内折。内壁从低处往高处拉，保留正确的斜面法线。
  function porcelain(t, x, y, z, s, profile, n = 9) {
    for (let i = 1; i < profile.length; i++) {
      const a = profile[i - 1], b = profile[i], up = b[1] >= a[1];
      const low = up ? a : b, high = up ? b : a;
      t.cyl(x, y, z + s * low[1], z + s * high[1], s * low[0], s * high[0], b[2], b[3] || M.flat, n, false);
    }
  }
  // 拉坯沿轮廓算平滑法线。底胎和淌釉用独立色带，避免圆壶看成多面体。
  function thrown(t,x,y,z,scale,profile,n=22){
    const rings=profile.map(([r,h])=>Array.from({length:n},(_,j)=>{
      const a=j*TAU/n;
      return t.q([x+scale*r*Math.cos(a),y+scale*r*Math.sin(a),z+h*scale]);
    }));
    const normals=ringNormals(rings);
    for(let k=1;k<profile.length;k++){
      const [radius,,c,mat=M.flat]=profile[k];
      const a=rings[k-1],b=rings[k],na=normals[k-1],nb=normals[k],center=[0,0,1];
      const pen=Array.from({length:n},(_,j)=>tone(c,1+.036*Math.cos(j*1.897+.419*k)+.023*Math.cos(j*.973+k)));
      for(let j=0;j<n;j++){
        const h=(j+1)%n;
        t.m.triN(a[j],a[h],b[h],na[j],na[h],radius?nb[h]:center,pen[j],pen[h],radius?pen[h]:c,mat);
        if(radius)t.m.triN(a[j],b[h],b[j],na[j],nb[h],nb[j],pen[j],pen[h],pen[j],mat);
      }
    }
  }
  // 工作台、餐桌、茶台出自同一窑口。耳根两头都压进外胎，内侧薄釉仍完整。
  function teaCup(t, x, y, z, side = 1, saucer = true) {
    const s = saucer ? 1.72 : 1;
    if (saucer) {
      thrown(t,x,y,z,1,[[.218,0],[.247,.026,'#ae7e61'],[.406,.139,'#527b77'],
        [.408,.169,'#759b93'],[.396,.177,'#e1e2d3'],[.357,.154,'#bdcfc8'],
        [.312,.119,'#58768c'],[.257,.083,'#e2e2d3'],[0,.083,'#e8e3d5']],16);
      z += .083;
    }
    thrown(t,x,y,z,s,[[.061,0],[.077,.023,'#b67e5e'],[.079,.063,'#805249'],
      [.107,.145,'#5d8278'],[.119,.23,'#8ca392'],[.13,.353,'#dde1d5'],
      [.132,.408,'#e9e6d9'],[.133,.431,'#546e7e'],[.128,.45,'#94afa4'],
      [.115,.456,'#f7ecdb'],[.112,.395,'#ede6d6'],[.088,.178,'#d3d4bf'],
      [.063,.113,'#b0c4b8'],[0,.113,'#adbdaf']],saucer?16:22);
    const grip = [[.119,.342],[.16,.361],[.197,.344],[.208,.303],[.203,.25],[.18,.199],
      [.148,.173],[.098,.169]].map(([r,h])=>[x+side*s*r*.976,y+side*s*r*.219,z+s*h]);
    cord(t,grip,s*.0145,'#d7dece',M.flat,6);
  }

  // 和手中餐勺一样，旧钢勺口折出一道浅边，背面有弧度。匙腹和木柄末端共同着桌。
  function laidSpoon(t,p){
    const n=12,edge=(r,h,i)=>{
      const a=TAU*i/n,u=.048*r*Math.cos(a),v=.077*r*Math.sin(a);
      return t.q(p(-.432+u*(1-.162*Math.sin(a))+.037*v,-.147+v,h));
    };
    const plate=[[.46,.009,'#7e8b93'],[.854,.035,'#859399'],[1,.056,'#c4cbcb'],
      [.937,.066,'#e4e3d9'],[.785,.048,'#b5bfbe'],[.53,.031,'#879ca1']];
    const rows=plate.map(([r,h])=>Array.from({length:n},(_,i)=>edge(r,h,i)));
    surface(t,rows,plate.map(([,h,c])=>rows[0].map((q,j)=>tone(c,1+.073*Math.cos(.94*j+h)))),M.metal);
    for(let i=0;i<n;i++){
      const j=(i+1)%n,b=rows[0],a=rows[rows.length-1];
      t.m.tri(a[i],a[j],edge(0,.023,0),'#9eacab',M.metal);
      t.m.tri(b[j],b[i],edge(0,0,0),'#79878d',M.metal);
    }
    tube(t,p(-.429,-.081,.052),p(-.458,.217,.054),[[0,.01,'#7a8990'],
      [.153,.012,'#445460'],[.168,.016,'#acc1bf'],[.217,.016,'#805239',M.flat],
      [.337,.017,'#946445',M.flat],[.83,.021,'#9e6b46',M.flat],[.908,.022,'#774936',M.flat],
      [.965,.019,'#774832',M.flat],[1,0]],8);
  }

  function placeSetting(t,x,y,z,side,large,style){
    const s=large?1.748:1,glaze=style?'#507c79':'#536c82';
    thrown(t,x,y,z,s,[[.151,0],[.17,.023,'#b67e5e'],[.19,.046,'#835345'],
      [.296,.105,glaze],[.312,.136,'#64887e'],[.315,.149,'#b4c6b9'],
      [.306,.158,'#ede6d6'],[.257,.12,'#f4ebdc'],[.247,.108,glaze],
      [.206,.081,'#d6dfcf'],[0,.081,'#ede6d6']],large?14:28);
    const p=(u,v,h)=>[x+side*s*u,y+side*s*v,z+s*h];
    // 一角反折，折脊有暗面。每张手巾的折法和角度略不同，藏针边沿着布纹走。
    const angle=-.072+.125*style+.084*side,ca=Math.cos(angle),sa=Math.sin(angle);
    const hem=(u,v,k)=>p(u*ca-v*sa,u*sa+v*ca,k);
    const fold=[[-.092,.081],[-.096,.107],[-.085,.13],[-.06,.137],[-.013,.118],
      [.054,.104],[.089,.11],[.088,.083],[.045,.081]];
    const palette=style*side>0?['#8a9b90','#b9c7b6','#dae0cd']:['#627f82','#8ca199','#bac7bb'];
    const at=(i,v,k=0)=>{
      const [u,h]=fold[i];
      return hem(u,v+.098*u,h+k);
    };
    for(let i=1;i<fold.length;i++){
      const j=i-1,c=palette[[0,1,2,2,1,1,0,0][j]];
      const lower=-.13+.004*side,upper=.121+.004*style;
      t.quad(at(j,lower),at(i,lower),at(i,upper),at(j,upper),c,M.cloth);
      if(i>1&&i<7)for(const [l,h,ink] of [[-.111,-.103,'#496674'],[-.097,-.092,'#f3e8d6']])
        t.quad(at(j,l,.002),at(i,l,.002),at(i,h,.002),at(j,h,.002),ink,M.cloth);
      if(i>1)for(const v of [lower,upper])t.tri(at(0,v),at(j,v),at(i,v),palette[0],M.cloth);
    }
    const a=at(3,.104,.004),b=at(6,.018,.009),d=at(6,.121,.004),c=at(4,.113,.012),ridge=at(5,.074,.029);
    t.tri(a,b,ridge,palette[2],M.cloth);
    t.tri(ridge,b,d,palette[1],M.cloth);
    t.tri(a,ridge,c,palette[2],M.cloth);
    t.tri(ridge,d,c,palette[2],M.cloth);
    if(large){
      for(const a of [-.044,.044])tube(t,p(.473+a,-.267,.012*ZR),p(.473+a,.258,.021*ZR),
        [[0,.009,'#b78151',M.flat],[.022,.012,'#a76c42',M.flat],[.766,.018,'#58372d',M.flat],
          [.794,.018,'#6a4738',M.flat],[.973,.021,'#7e5942',M.flat],[1,0]],8);
      return;
    }
    teaCup(t,x+side*.493,y-side*.151,z,side,false);
    laidSpoon(t,p);
  }
  function kitchenRack(t) {
    const frame = '#46545b';
    for (const x of [-1.79, 1.79]) {
      board(t, x, 0, .36, 1.2, 0, .28, WALNUT, '#ae794a');
      turn(t, x, 0, [[.219, .157, BRASS, M.metal], [.57, .117, frame], [3.94, .087, OLD_BRASS],
        [4.08, .155, BRASS, M.metal], [4.21, .096, frame], [8.76, .091, BRASS], [9.12, .127]], 7);
      rod(t, [x, 0, 7.72], [x * .72, 0, 8.78], .048, OLD_BRASS, M.metal);
    }
    board(t, 0, 0, 3.98, .232, 8.7, .318, CHESTNUT);
    for (let j = 0; j < 3; j++) {
      const x = 1.08 * (j - 1), z = [5.69, 4.96, 5.9][j], r = [.405, .519, .38][j];
      const c = ['#ad6042', '#547b77', '#d59252'][j];
      // 提梁从耳轴向上立起，再绕过卷边和锅盖，落在铜钩上。
      cord(t, [[x - .052, 0, 8.793], [x - .086, 0, 8.472], [x - .062, 0, 8.32],
        [x, 0, 8.27], [x + .074, 0, 8.368], [x + .093, 0, 8.538]], .028, BRASS, M.metal);
      const arch = Array.from({length:11}, (_, i) => {
        const a = i * Math.PI / 10;
        return [x, 1.108 * r * Math.cos(a), z + 1.459 + (6.93 - z) * Math.sin(a)];
      });
      const pin = s => [x, s * r * 1.093, z + .873];
      cord(t, [pin(1), ...arch, pin(-1)], .029, frame, M.metal, 6);
      for (const s of [-1, 1]) tube(t, [x, s * r * .913, z + .873], [x, s * (r * 1.112 + .015), z + .873],
        [[0, .063, frame], [.722, .063, BRASS], [.896, .047, OLD_BRASS], [1, 0]], 6);
      turn(t, x, 0, [[z, r * .661, frame], [z + .124, r * .831, c, M.metal],
        [z + .423, r * .982, c, M.metal], [z + .994, r, LINEN, M.metal],
        [z + 1.064, r, c, M.metal], [z + 1.173, r * 1.024, frame, M.metal],
        [z + 1.249, r, BRASS, M.metal], [z + 1.296, r * .983, c, M.metal],
        [z + 1.446, r * .699, c, M.metal], [z + 1.528, r * .282]], 8);
      t.cyl(x, 0, z + 1.513, z + 1.732, .074, .109, WALNUT, M.flat, 7);
      const p = i => [x + r * .661 * Math.cos(TAU * i / 14), r * .661 * Math.sin(TAU * i / 14), z];
      for (let k = 0; k < 14; k++) t.tri([x, 0, z], p(k + 1), p(k), frame, M.metal);
    }
  }
  // 图书室的小地球仪与传送地图共用海岸线和气候，按经纬度采色一次。
  let atlas = null;
  function globeAtlas(data) {
    if(data)atlas=data;
    const cols=36,rows=18;
    if (!atlas && PP.GLOBE) {
      atlas = Array.from({length:rows + 1}, (_, j) => Array.from({length:cols}, (_, i) => {
        const rgb = tone(PP.GLOBE.biome(i * 360 / cols - 180, j * 180 / rows - 90), .88);
        const water = rgb[2] - rgb[0] > .26 && rgb[1] > rgb[0];
        return { water, color: [rgb[0] + .071, rgb[1] + .043, rgb[2] + .017] };
      }));
    }
    return atlas;
  }
  // 经纬度落在纸瓣上，半球分界和旧站海图沿用同一套印版地址。三个顶点须属于同一张图。
  function textileFace(m,layer,a,b,c){
    const start=m.w?.length;
    m.triN(a.p,b.p,c.p,a.n,b.n,c.n,a.c,b.c,c.c,M.cloth);
    if(start==null)return;
    let i=start;
    for(const v of [a,b,c])m.w[i++]=-458752-(layer-24)*65536-Math.round(v.u)-256*Math.round(v.v);
  }
  // 球壳是绕自身轴旋转的球面，经度随手拨的方向前进。木架、两端地轴和经圈不动。
  // 用家具对象认球，玩家挪动家具或移走另一件时，动作不能串到别的底座上。
  const spins=new Map(),turns=new Float32Array(128);
  function deskTurn(item,now=performance.now()){
    const record=spins.get(item);
    if(!record)return {angle:0,moving:false};
    const t=Math.min(1,Math.max(0,(now-record.start)/record.span));
    // 手掌先带动球体，再靠惯性多走一小段。速度在两头连续为零。
    const f=t*t*(6+t*(-8+3*t));
    return {angle:record.from+record.arc*f,moving:t<1&&record.arc!==0};
  }
  function flickGlobe(item,dir=1,instant=false,now=performance.now()){
    if(item?.f!=='globe')return false;
    const {angle,moving}=deskTurn(item,now);
    const sign=dir<0?-1:1;
    // 再按一次可让球停在眼前的海岸。减动时直接翻过两片八分圆，不自动转动镜头。
    const from=angle-Math.floor(angle)+(instant?sign*.25:0);
    spins.set(item,{from,arc:instant||moving?0:sign*.619,start:now,span:3390});
    return true;
  }
  function paperAngles(furniture,now=performance.now()){
    if(!spins.size)return turns;
    turns.fill(0);
    if(!furniture)return turns;
    for(const item of spins.keys()){
      const i=furniture.indexOf(item);
      if(i<0||i>=turns.length||item.f!=='globe'){spins.delete(item);continue;}
      turns[i]=deskTurn(item,now).angle;
    }
    return turns;
  }
  function deskGlobe(t){
    const cols=56,rows=28,z=5.94,radius=.941;
    const map=globeAtlas();
    const ring=(u,v,h)=>[u*.94+h*.3412,v,-u*.3412+h*.94];
    const q=([x,y,h])=>[x,y,z+h*ZR];
    const section=j=>{
      const a=Math.PI*(j/rows-.5),c=Math.cos(a);
      return Array.from({length:cols+1},(_,i)=>{
        const b=i*TAU/cols-.176,v=ring(c*Math.cos(b),c*Math.sin(b),Math.sin(a));
        const p=t.q(q(v.map(n=>n*radius))),N=t.p(v[0],v[1]);
        const cell=map?.[Math.round(18*j/rows)]?.[Math.round(36*i/cols)%36];
        const tint=cell&&!cell.water?'#c7b483':'#718e91';
        return {p,n:[(N[0]-t.u)/t.s,(N[1]-t.v)/t.s,v[2]],c:tint,v:2+9*(rows-j)};
      });
    };
    let lo=section(0);
    for(let j=1;j<=rows;j++){
      const hi=section(j);
      for(let i=0;i<cols;i++){
        const layer=i<cols/2?25:26,x=2+9*(i%(cols/2));
        const a=lo[i],b=lo[i+1],c=hi[i],d=hi[i+1];
        a.u=c.u=x;b.u=d.u=x+9;
        if(j===1)b.u=x+4.5;
        if(j===rows)c.u=x+4.5;
        if(j>1)textileFace(t.m,layer,a,b,c);
        if(j<rows)textileFace(t.m,layer,b,d,c);
      }
      lo=hi;
    }
    // 纸面的一条纬线不再悬在球壳外。刻度嵌在实木子午圈，两头轴套才用黄铜。
    const N=64,bronze='#906544',shadow='#473832',oak='#694734';
    const p=(j,r,b)=>[r*Math.cos(j*TAU/N),b,z+r*ZR*Math.sin(j*TAU/N)];
    for(let i=0;i<N;i++){
      for(const sign of [-1,1]){
        const band=(a,b,lo,hi,d,c,mat=M.flat)=>{
          const h=sign*d;
          t.quad(p(a,lo,h),p(b,lo,h),p(b,hi,h),p(a,hi,h),c,mat);
        };
        band(i,i+1,.998,1.087,.049,oak,M.plank);
        band(i,i+1,1.006,1.064,.052,'#b6a286');
        band(i,i+.133,1.004,i%4===0?1.065:1.033,.055,shadow);
      }
      for(const r of [.998,1.087]){
        t.quad(p(i,r,-.049),p(i+1,r,-.049),p(i+1,r,.049),p(i,r,.049),r<1?shadow:oak,M.plank);
      }
    }
    for(const s of [-1,1]){
      const at=h=>q(ring(0,0,h*s));
      rod(t,at(.924),at(1.114),.038,bronze,M.metal,.039,9);
      rod(t,at(1.075),at(1.118),.078,shadow,M.plank,.059,10);
      rod(t,at(1.102),at(1.174),.052,bronze,M.metal,.021,10);
    }
    // 旧桃木旋座有一道磨亮的肩，靠地处低而厚，过渡到细腰。柱顶抱住子午圈下缘。
    turn(t,0,0,[[0,.836,shadow],[.079,.86,WALNUT],[.137,.851,'#956947'],
      [.192,.812,oak],[.237,.704,'#543b32'],[.266,.699,'#8a5a3e'],[.304,.706,oak],
      [.334,.636,CHESTNUT],[.411,.49,'#5a3d32'],[.444,.371,WALNUT],
      [.472,.339,'#8d5c3e'],[.578,.313,oak],[.632,.288,WALNUT],[.673,.224,'#875b3f'],
      [.735,.254,oak],[1.127,.186,'#67412d'],[1.734,.125,WALNUT],[2.531,.115,oak],
      [2.592,.161,bronze,M.metal],[2.67,.172,oak],[2.797,.139,WALNUT],[2.869,.188,'#82523b'],
      [2.913,.217,oak],[3.102,.244,'#584031'],[3.246,.317,WALNUT],[3.333,.277]],18);
    for(const d of [-1,1]){
      const a=48+4*d;
      rod(t,[0,0,2.61],p(a,1.062,0),.061,WALNUT,M.plank,.094,7);
      rod(t,p(a,1.044,-.067),p(a,1.044,.069),.027,bronze,M.metal,.027);
    }
  }

  // 画架上的两幅旅行写生。山脊、滩影和树枝沿画布投影，换角度也贴着画面。
  function landscape(m, p, dusk) {
    const stripe = (a, b, lo, hi, k, color) =>
      m.quad(p(a,lo,k),p(b,lo,k),p(b,hi,k),p(a,hi,k),color,M.flat);
    const sky = dusk ? ['#edb078','#c37967','#84657a','#566481'] : ['#ecc798','#e4bd93','#aec3c2','#7da9b9'];
    const ranges = dusk ? ['#8c6977','#635879','#554e67','#343e52'] : ['#92a6a0','#648b8e','#527f75','#2e5b55'];
    const water = dusk ? ['#975d62','#79566a','#42475e'] : ['#6f9fa1','#53818c','#466b76'];
    const glow = dusk ? '#ffdd93' : '#fff0bd', rim = dusk ? '#efaa71' : '#ecce96';
    const sun = dusk ? -.45 : .491;
    for (let i = 0; i < 4; i++) stripe(-1, 1, -.18 + i * .295, -.18 + (i+1)*.295, .04, sky[i]);
    for (let i = 0; i < 3; i++) stripe(-1, 1, -.18 - (i+1)*.27333, -.18 - i*.27333, .04, water[i]);
    const rimPoint = i => p(sun + .139*Math.cos(i*TAU/18), .468 + .193*Math.sin(i*TAU/18), .093);
    for (let i=0; i<18; i++) m.tri(p(sun,.468,.093), rimPoint(i), rimPoint(i+1), glow, M.flat);
    for (const [x,y,w] of [[-.71,.664,.195],[.188,.573,.248],[.701,.326,.226]]){
      const point = i => p(x+i*w,y+.014*Math.sin(4*i),.146);
      m.quad(point(-1), point(1), p(x+.41*w,y+.032,.146),p(x-.62*w,y+.047,.146),rim,M.flat);
      stripe(x-.41*w,x+.20*w,y-.054,y-.041,.149,glow);
    }
    const bands = [
      [.24,.335,.502,.369,.267,.389,.174,.259,.128,.255,.387,.219,.372],
      [.153,.128,.298,.166,.247,.042,.128,.029,.137,.101,.215,.329,.286],
      [.056,.104,-.008,.046,-.004,-.098,-.021,-.083,-.014,.059,.004,.172,.196]
    ];
    for (const [j,ridge] of bands.entries()) {
      const y = -.19 - j*.033, d = .201+j*.097;
      const q = (i,v) => p(i/6-1,v,d);
      for (let i=0;i<ridge.length-1;i++)
        m.quad(q(i,y),q(i+1,y),q(i+1,ridge[i+1]),q(i,ridge[i]),ranges[j],M.flat);
    }
    for (let i=0;i<8;i++){
      const y=-.278-i*.052, x=sun*.674+.048*Math.sin(i*2.09);
      const a=.148-.009*i;
      m.quad(p(x-a,y,.475),p(x+a,y,.475),p(x+.54*a,y+.017,.475),p(x-.27*a,y+.026,.475),i%3?rim:glow);
    }
    // 前景松杉、帆和一块由水面托起的亮色。
    const pine = (x,y,h,d) => {
      stripe(x-.007,x+.007,y,y+.89*h,d,ranges[3]);
      for (let j=0;j<4;j++){
        const v=y+h*(.09+.18*j),w=h*(.152-.021*j);
        m.tri(p(x-w,v,d+.012),p(x+w,v-.011,d+.012),p(x+.005,v+.361*h,d+.012),ranges[3]);
      }
    };
    const coast = (x,y,d) => p(dusk ? -x : x,y,d);
    const bank = [-.512,-.536,-.455,-.562,-.497,-.583,-.684,-.712,-.863,-.87,-.802,-.709,-.746];
    for (let i=0;i<12;i++) {
      const u=i/6-1;
      m.quad(coast(u,-1,.62),coast(u+1/6,-1,.62),coast(u+1/6,bank[i+1],.62),coast(u,bank[i],.62),ranges[3]);
    }
    for (const [x,y,h] of [[-.911,-.63,.558],[-.743,-.613,.966],[-.614,-.597,.721],[-.453,-.564,.467],[-.271,-.668,.345],[.892,-.803,.435]])
      pine(dusk?-x:x,y,h,.708);
    const boat=(x,y)=>coast(x-.009,y-.381,.811);
    m.quad(boat(-.147,.013),boat(.103,.013),boat(.051,-.049),boat(-.093,-.046),ranges[3]);
    m.tri(boat(-.046,.057),boat(.083,.057),boat(-.041,.292),glow);
    m.tri(boat(-.138,.057),boat(-.066,.057),boat(-.066,.188),rim);
    for (const [a,b,w] of [[-.137,.712,.046],[-.039,.799,.061],[.053,.749,.032]]){
      m.tri(p(a-w,b+.017,.89),p(a,b-.026,.89),p(a,b,.89),ranges[3]);
      m.tri(p(a,b,.89),p(a,b-.026,.89),p(a+w,b+.042,.89),ranges[3]);
    }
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
    // 留出包边和画架夹口，日暮色的山湖与小画室里的晨景成对。
    landscape(t,(x,y,d)=>[1.149*x,-.563-d*.122,5.575+1.998*y],true);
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
      board(t, x, 0, .292, .904, 0, .309);
      turn(t, x, 0, [[.23, .125, BRASS], [.68, .088, JADE, M.metal],
        [6.54, .071, BRASS, M.metal], [6.92, .11, PEAR], [7.12, .064]], 7);
    }
    for (const z of [1.067, 6.704]) rod(t, [-1.34, 0, z], [1.34, 0, z], .083, BRASS, M.metal);
    // 厚毛巾沿横杆翻面。下摆逐渐放松，条纹随着折痕弯折。
    for (const [x, w, bottom, col] of [[-.506, 1.223, 3.107, '#bf7160'], [.731, .739, 3.963, '#51888c']]) {
      const path = [[bottom, .152], [bottom + .203, .15], [bottom + .214, .15, LINEN],
        [bottom + .317, .15, LINEN], [bottom + .33, .15], [bottom + .431, .15, LINEN], [bottom + .524, .15], [bottom + .69, .15],
        [6.61, .116], [6.89, .088], [7.03, 0], [6.89, -.088], [6.61, -.116],
        [bottom + 1.12, -.15], [bottom + .934, -.15, LINEN], [bottom + .77, -.146]];
      const point = (u, j) => {
        const [z, y] = path[j], a = (7.04 - z) * .031;
        return [x + w * (u - .50), y + Math.sin(u * 13 + x * 5) * a, z + a * Math.cos(u * 11 + x)];
      };
      const rows = path.map((_, j) => Array.from({length:13}, (_, i) => t.q(point(i / 12, j))));
      surface(t, rows, path.map(([z, y, stripe]) => Array(13).fill(stripe || col)), M.cloth, false);
      for (let j = 0; j < 12; j++) {
        const p = k => point((j + k) / 12, 0);
        const end = k => { const [a,b,z] = p(k); return [a, b + .016, z - .107 - .042 * Math.sin(j * 1.789)]; };
        t.quad(p(.12), p(.91), end(.82), end(.191), j % 3 ? col : LINEN, M.cloth);
      }
    }
  }
  // 圆屋靠墙的一边顺着内墙的弦收进来。室内一边仍是原来的使用面。
  // profile 中每一级给出高度、内收量以及通往下一圈的颜色与材质。
  function wallBlock(t, left, right, front, backL, backR, profile, bow = 0) {
    const cut = .071;
    const row = ([z, inset]) => {
      const edge = y => backL + (backR - backL) * (y - left) / (right - left) - inset;
      const a = left + inset, b = right - inset, x = front + inset;
      return [[x + cut, a, z], [edge(a) - cut, a, z], [edge(a + cut), a + cut, z],
        ...(bow ? [[edge(.5 * (a + b)) + bow, .5 * (a + b), z]] : []),
        [edge(b - cut), b - cut, z], [edge(b) - cut, b, z], [x + cut, b, z],
        [x, b - cut, z], [x, a + cut, z]];
    };
    const rings = profile.map(row), n = rings.length - 1;
    for (let i = 0; i < rings[0].length; i++) {
      const j = (i + 1) % rings[0].length;
      for (let k = 0; k < n; k++) {
        const a = rings[k], b = rings[k + 1];
        t.quad(a[i], a[j], b[j], b[i], profile[k][2], profile[k][3]);
      }
      for (const k of [0, n]) {
        const [z, , c, mat] = profile[k];
        t.tri([(front + .5 * (backL + backR)) / 2, .5 * (left + right), z],
          rings[k][k ? i : j], rings[k][k ? j : i], c, mat);
      }
    }
  }

  function hallBench(t) {
    // 加深长凳，坐在前沿时，背后的巾角、长尾与衣钩之间同时有余量。
    for (const x of [-1.766, .536]) for (const y of [-4.518, -3.502]) {
      turn(t, x, y, [[0, .075, WALNUT], [.116, .086, BRASS, M.metal],
        [.252, .092, CHESTNUT, M.plank], [1.276, .118]], 7, false);
    }
    board(t, -.615, -3.964, 2.71, 1.354, 1.127, .403, CHESTNUT, PEAR);
    for (let i = 0; i < 3; i++)
      pad(t, -1.465 + .838 * i, -3.935, 1.518, .804, 1.248, .428, i === 1 ? '#62857c' : '#77968b', LINEN);
    for (const side of [-1, 1]) {
      const x = 1.242 * side - .615;
      t.cyl(x, -4.594, 1.46, 3.2, .072, .077, CHESTNUT, M.plank, 6);
      t.cyl(x, -3.443, 1.46, 2.573, .075, .053, CHESTNUT, M.plank, 6);
      board(t, x, -3.97, .182, 1.252, 2.467, .241, CHESTNUT, PEAR);
    }
    for (let i = 0; i < 6; i++) {
      const x = -1.638 + .411 * i;
      t.box(x - .131, -4.644, 1.468, x + .131, -4.568, 3.181, '#946044', M.plank);
    }
    board(t, -.6025, -4.602, 2.683, .16, 3.10, .22, CHESTNUT, PEAR);
  }

  function shoeCase(t) {
    // 鞋格停在侧门之前。鞋帮围成椭圆，脚背位置留出暗色开口。
    t.box(-1, -.396, .176, 1, -.35, 3.11, WALNUT, M.plank);
    for (const x of [-.96, 0, .96])
      t.box(x - .056, -.371, 0, x + .056, .361, 3.11, CHESTNUT, M.plank);
    for (const h of [.18, 1.176, 2.127]) board(t, 0, 0, 2.039, .754, h, .129, CHESTNUT, '#a5724b');
    for (const s of [-1, 1]) {
      t.box(.48 * s - .414, -.351, 2.264, .48 * s + .414, .372, 3.093, '#925b3f', M.plank);
      brassPull(t, .48 * s, .372, 2.747, .357);
      for (const side of [-1, 1]) {
        const x = .48 * s + .181 * side;
        board(t, x, 0, .294, .562, .309, .147, WALNUT, '#a2795d');
        pad(t, x, .037, .422, .305, .425, .272, s > 0 ? JADE : '#bd674e', LINEN);
        turn(t, x, -.132, [[.437, .139, s > 0 ? '#466f6f' : '#a75b46'], [.823, .117, LINEN],
          [.886, .124, '#533829'], [.901, .093]], 7, false);
        t.cyl(x, -.132, .901, .903, .092, .092, WALNUT, M.flat, 7);
        const cuff = s > 0 ? '#a1bab2' : '#d99372';
        for (let i=0;i<2;i++){
          const y=.042+.064*i;
          t.quad([x-.091,y,.701],[x-.082,y+.025,.701],[x+.085,y+.025,.701],[x+.09,y,.701],cuff,M.cloth);
        }
      }
      if (s>0) {
        // 折好的围巾压着一双短袜。另一格放一只开合式鞋刷盒。
        for (let i=0;i<2;i++) {
          const h=1.305+i*.292;
          pad(t,.48,0,h,.719,.586,.293,i?'#d89753':'#61877f',LINEN);
          for(const d of [-.026,.026])
            t.box(.648+d,.284,h+.104,.659+d,.295,h+.189,LINEN,M.cloth);
        }
      } else {
        board(t,-.48,.013,.681,.592,1.305,.488,'#53777b','#355f66');
        board(t,-.48,.013,.71,.617,1.785,.126,'#658e8e','#8aabaa');
        t.box(-.651,.309,1.469,-.309,.327,1.681,OLD_BRASS,M.metal);
        t.box(-.619,.326,1.506,-.342,.332,1.649,LINEN,M.flat);
        t.box(-.558,.33,1.561,-.421,.334,1.59,WALNUT);
      }
    }
    board(t, 0, 0, 2.084, .834, 3.082, .205, CHESTNUT, PEAR);
  }

  function workshopTable(t) {
    wallBlock(t, -2.6, 1.7, 3.7, 4.839, 5.263, [
      [2.8, .056, WALNUT], [2.91, .014, CHESTNUT, M.plank], [3.192, .014, OLD_BRASS, M.metal],
      [3.246, 0, '#ac774b', M.plank], [3.365, 0, PEAR], [3.4, .042, '#bd8650', M.plank]
    ]);
    for (const y of [-2.31, 1.4]) {
      const back = y < 0 ? 4.693 : 4.819;
      for (const x of [4.267, back]) {
        t.box(x - .078, y - .15, 0, x + .078, y + .15, 2.813, WALNUT, M.plank);
        t.box(x - .083, y - .15, .14, x + .083, y + .15, .379, ENAMEL, M.metal);
      }
      t.box(4.186, y - .143, .514, back + .084, y + .143, .786, CHESTNUT, M.plank);
      t.box(3.689, y - .063, 2.894, 3.731, y + .063, 3.206, ENAMEL, M.metal);
      t.disc(3.688, y, 3.051, .041, 'u', BRASS, M.metal, 7);
    }
    // 两箱木料收纳在固定工作台腿之间，避开玩家可移动的钳工台。
    for (let j = 0; j < 2; j++) {
      const y = .105 * j;
      board(t, 4.434, -.456, 1.064 - .108 * j, 3.084 - 2 * y, j, 1 - .1 * j, '#a87149', PEAR);
      for (const side of [-1, 1]) {
        const v = -.456 + (1.286 - y) * side;
        const face = 3.897 + .054 * j;
        t.box(face, v - .053, j + .113, face + .064, v + .053, j + .891 - .1 * j, ENAMEL, M.metal);
        for (const h of [.218, .747]) t.disc(face - .002, v, j + h, .022, 'u', BRASS, M.metal, 6);
      }
      const face = 3.891 + .054 * j;
      t.box(face, -.728, j + .268, face + .028, -.184, j + .645, OLD_BRASS, M.metal);
      t.box(face - .012, -.682, j + .339, face + .011, -.227, j + .572, LINEN, M.cloth);
      t.box(face - .015, -.628, j + .429, face, -.337 + j * .103, j + .468, WALNUT);
    }
  }

  // 炉头和炉条对齐动态火苗。背边退入护墙线，承重从脚座接到台面和烟管。
  function kitchenRange(t) {
    for (const x of [3.046, 3.697]) for (const y of [-2.289, -.488])
      t.cyl(x, y, 0, .321, .09, .107, IRON, M.metal, 7);
    wallBlock(t, -2.445, -.311, 2.908, 3.835, 4.176, [
      [.104, .088, '#353843', M.metal], [.229, .02, '#4f595d', M.metal], [.382, .02, '#354349', M.metal],
      [.461, .048, '#4e6268', M.metal], [2.787, .048, OLD_BRASS, M.metal], [2.861, .015, '#435157', M.metal],
      [3.092, .015, '#697175', M.metal], [3.163, .054, '#333841', M.metal]
    ], .172);
    // 炉门在双层珐琅边框内。三只黄铜旋钮用浅色刻痕标出方向。
    t.box(2.895, -2.303, .56, 2.981, -.466, 2.312, '#25353a', M.metal);
    t.box(2.884, -2.176, .731, 2.903, -.593, 1.824, '#233537', M.flat);
    // 深色炉窗能透出两层烤架的边线。近侧两道浅光是玻璃上的亮边。
    const glass = (u,h,d=0) => [2.878-d,u,h];
    for (const h of [.912,1.296]){
      t.quad(glass(-2.11,h),glass(-.659,h),glass(-.706,h+.161),glass(-2.064,h+.161),'#453d38');
      t.quad(glass(-2.11,h-.032),glass(-.659,h-.032),glass(-.659,h),glass(-2.11,h),'#735544');
      for(let k=0;k<8;k++){
        const x=-1.962+.164*k;
        t.quad(glass(x,h,.005),glass(x+.014,h,.005),glass(x+.041,h+.152,.005),glass(x+.027,h+.152,.005),'#5c493b');
      }
    }
    for (const [y,w] of [[-1.878,.054],[-1.763,.019],[-.975,.077]]){
      t.quad(glass(y,.779,.012),glass(y+w,.779,.012),glass(y+w+.266,1.783,.012),glass(y+.266,1.783,.012),'#445958',M.metal);
    }
    for (const h of [.704,1.843]) t.box(2.873,-2.203,h,2.898,-.57,h+.034,'#96734b',M.metal);
    for (const y of [-2.202,-.585]) t.box(2.874,y,.712,2.898,y+.018,1.863,'#97764d',M.metal);
    for (let i=0;i<7;i++) {
      const y=-2.175+i*.234;
      t.box(2.905,y,.266,2.935,y+.184,.319,'#222e33');
    }
    for (let i = 0; i < 3; i++) {
      const y = -2.012 + i * .618, x = 2.863;
      rod(t, [x, y, 2.573], [2.984, y, 2.573], .073, BRASS, M.metal, .095, 9);
      t.disc(x - .002, y, 2.573, .074, 'u', OLD_BRASS, M.metal, 9);
      t.box(x - .005, y - .009, 2.6, x, y + .009, 2.722, LINEN);
      for(let j=-2;j<=2;j++){
        const d=j*.812;
        const a=(r,q)=>[2.941,y+r*Math.sin(d)+q*Math.cos(d),2.573+ZR*(r*Math.cos(d)-q*Math.sin(d))];
        t.quad(a(.122,-.006),a(.122,.006),a(.145,.006),a(.145,-.006),LINEN);
      }
    }
    cord(t, [[2.917, -2.016, 2.124], [2.879, -1.957, 2.124], [2.879, -.84, 2.124], [2.917, -.781, 2.124]],
      .023, BRASS, M.metal, 6);
    const x = 3.541;
    const y0=-1.919,y1=-.961;
    for(const y of [y0,y1]){
      t.cyl(x,y,3.163,3.263,.418,.425,'#292c32',M.metal,22);
      t.cyl(x,y,3.263,3.287,.425,.391,'#5c5350',M.metal,22);
      for(let j=0;j<8;j++){
        const a=j*TAU/8,p=(r,h)=>[x+Math.cos(a)*r,y+Math.sin(a)*r,h];
        rod(t,p(.278,3.264),p(.388,3.263),.019,'#303239',M.metal,.021,5);
      }
    }
    // 短铜锅的提耳与汤煲的锅把错开，保留原来两圈火焰的锅底和高度。
    const enamel='#324e53',rim='#edc384',oxide='#a3603b';
    thrown(t,x,y0,0,1,[[.284,3.287],[.313,3.344,'#633c2d',M.metal],[.34,3.411,oxide,M.metal],
      [.365,3.637,'#cd7949',M.metal],[.369,3.742,'#db8450',M.metal],[.366,3.767,BRASS,M.metal],
      [.355,3.793,CHESTNUT],[.381,3.811,'#dc9967',M.metal],[.373,3.886,oxide,M.metal],
      [.337,3.963,'#c78252',M.metal],[.211,4.061,'#e5ad71',M.metal],[.068,4.092,BRASS,M.metal],
      [.069,4.145,WALNUT],[.109,4.168,CHESTNUT],[.101,4.229,'#845034'],[.079,4.251,BRASS],[0,4.251,BRASS]],24);
    const handle=[[3.221,y0,3.631],[3.103,y0,3.673],[2.981,y0,3.764],[2.826,y0,3.838]];
    // 提梁和木柄共用等比截面。木芯、两圈铜箍和端面沿同一条轴线车出，
    // 避免弯管从木柄里冒出，或让半径接近的两层薄壁在远处反复交替。
    cord(t,handle.slice(0,3),.035,BRASS,M.metal,10);
    tube(t,handle[2],handle[3],[
      [-.132,.024,OLD_BRASS],[-.08,.048,BRASS],[-.047,.054,'#edc387'],
      [.006,.055,BRASS],[.119,.055,OLD_BRASS],[.146,.051,WALNUT,M.plank],
      [.219,.05,CHESTNUT,M.plank],[.584,.056,'#814a31',M.plank],
      [.747,.059,WALNUT,M.plank],[.779,.063,OLD_BRASS],[.815,.064,BRASS],
      [.901,.064,'#e6b771'],[.93,.062,'#865238',M.plank],[.989,.054,CHESTNUT,M.plank],
      [1,.045,WALNUT,M.plank],[1.009,.018,BRASS],[1.026,.014,'#f0c281'],[1.031,0]
    ],12);
    // 釉面汤煲。釉下浪纹、铜口和吊耳各自立体成型。
    thrown(t,x,y1,0,1,[[.241,3.287],[.314,3.329,'#353838'],[.336,3.422,enamel,M.metal],
      [.371,3.589,'#456c6b'],[.384,3.826,JADE],[.377,3.962,'#669586'],
      [.368,4.039,'#f2e0b4'],[.382,4.106,JADE],[.394,4.136,rim,M.metal],
      [.39,4.194,enamel],[.364,4.232,rim,M.metal],[.368,4.264,'#285558'],
      [.329,4.338,JADE],[.273,4.425,'#649489'],[.194,4.499,'#96ac8e'],
      [.106,4.532,JADE],[.112,4.563,BRASS,M.metal],[0,4.568,enamel]],24);
    cord(t,[[x-.082,y1,4.557],[x-.104,y1,4.696],[x-.078,y1,4.727],[x+.096,y1,4.727],
      [x+.117,y1,4.695],[x+.082,y1,4.555]],.028,CHESTNUT,M.plank,8);
    const mark=(a,r,h)=>[x+r*Math.cos(a),y1+r*Math.sin(a),h];
    for(let j=0;j<20;j++){
      const a=j*TAU/20;
      const p=mark(a,.389,3.829),q=mark(a-.166,.383,3.742),s=mark(a+.167,.383,3.742);
      const r=mark(a+.021,.382,3.668);
      t.tri(q,r,p,LINEN);t.tri(p,r,s,rim);
    }
    for(const d of [-1,1]){
      const p=(s,a,h)=>[x+s,y1+a*d,h];
      cord(t,[p(-.127,.342,3.956),p(-.128,.427,3.978),p(-.091,.482,4.101),
        p(.091,.482,4.101),p(.128,.427,3.978),p(.127,.342,3.956)],.023,BRASS,M.metal,7);
      for(const a of [-1,1])rod(t,p(a*.124,.335,3.951),p(a*.124,.374,3.964),.041,rim,M.metal,.034,7);
    }
    turn(t, 3.909, -1.437, [[3.108, .166, OLD_BRASS, M.metal], [3.418, .164, '#605047', M.metal],
      [6.239, .158, COPPER, M.metal], [6.418, .179, '#645650', M.metal], [9.347, .166, COPPER, M.metal],
      [9.528, .179, '#67544b', M.metal], [12.315, .169, COPPER, M.metal], [12.496, .179, '#67544b', M.metal],
      [13.782, .166]], 9);
  }

  function storageHeater(t) {
    wallBlock(t, -3.282, -1.418, 2.832, 3.682, 4.39, [
      [0, .026, '#6a5952', M.stone], [.218, 0, '#9d8770', M.stone], [.396, .065, '#8f7a6d', M.stone],
      [2.749, .065, '#735e52', M.stone], [2.897, 0, '#ac957b', M.stone],
      [3.118, 0, '#c4ad8f', M.stone], [3.18, .036, '#8f7866', M.stone]
    ]);
    t.box(2.798, -2.965, .546, 2.918, -1.738, 2.527, '#412e26', M.metal);
    for (const h of [.733, 2.367]) t.box(2.722, -3.09, h, 2.855, -1.65, h + .13, IRON, M.metal);
    // 炉口的铰链固定。铁栅跟着添柴的动作开合，由城堡动态层绘制。
    for (const y of [-3.018, -1.715]) {
      t.box(2.737, y - .049, .806, 2.841, y + .049, 2.437, ENAMEL, M.metal);
      for (const h of [.798, 2.43]) t.disc(2.72, y, h, .031, 'u', BRASS, M.metal, 7);
    }
    turn(t, 3.508, -2.329, [[3.18, .448, '#6f5e52', M.stone], [3.427, .437, '#af8a67', M.stone],
      [3.638, .38, '#897766', M.stone], [7.003, .355, '#625147', M.metal],
      [7.284, .39, '#8d7c6c', M.stone], [10.481, .349, '#625147', M.metal],
      [10.759, .378, '#887463', M.stone], [14.03, .346]], 10);
  }

  // 两扇侧窗下均做通长矮柜。书页在窗台以下，白天可以看到书和纸页的上口。
  function sillCase(t, w, seed) {
    board(t, w / 2, -.198, w, .396, 0, .258, CHESTNUT, PEAR);
    t.box(.017, -.39, .211, w - .017, -.356, 3.328, WALNUT, M.plank);
    for (const x of [.052, w - .052])
      t.box(x - .036, -.381, .197, x + .036, -.016, 3.298, CHESTNUT, M.plank);
    for (let j = 0; j < 2; j++) {
      const z = .258 + j * 1.515;
      bookRow(t, .112, -.055, z, w - .224, .283, 1.33, seed + j);
      board(t, w / 2, -.198, w, .396, z + 1.367, .148, CHESTNUT, PEAR);
    }
    closedBook(t, w * .599, -.204, 3.288, .628, .304, .228, binding[seed % 8], .051);
  }

  function windowSeat(t, span, color) {
    const w = span - .854;
    board(t, 0, 0, w, .99, 0, 1.826, CHESTNUT, PEAR);
    pad(t, 0, 0, 1.811, w - .068, .966, .384, color, LINEN);
    for (const i of [-1, 0, 1]) {
      const x = .882 * i;
      if (i) pad(t, x*1.459, -.279, 2.145, .49, 1.097, .412, i === 1 ? LINEN : '#6d8c88',
        '#d8a96f', 0, true, .044);
      t.box(x - .37, .483, .352, x + .37, .518, 1.344, '#a66d46', M.plank);
      t.disc(x, .52, .94, .084, 'v', OLD_BRASS, M.metal, 8);
      t.ball(x, .531, .94, .048, .115, BRASS, M.metal, 3, 6);
    }
  }

  // 固定阅读椅的布面坐高、椅背和外宽沿用图书室的就坐点。
  function readingChair(t, compact = false) {
    const width = compact ? .975 : 1, depth = compact ? .812 : 1;
    for (const x of [-.846 * width, .846 * width]) {
      for (const y of [-.691 * depth, .684 * depth]) {
        turn(t, x, y, [[0, .068, WALNUT], [.123, .079, BRASS, M.metal],
          [.19, .083, CHESTNUT], [.633, .096, PEAR], [.718, .112, CHESTNUT], [.927, .105]], 7, false);
      }
      // 包布扶手靠近前缘，后半留出长尾绕过臀侧的开口。
      pad(t, x, .49 * depth, 1.295, .161, .69 * depth, 1.362, '#426675', '#74968c');
    }
    board(t, 0, 0, 1.958 * width, 1.827 * depth, .82, .514, WALNUT, '#996b44');
    pad(t, 0, .055 * depth, 1.309, 1.581 * width, 1.65 * depth, .604, '#6c9093', '#ddba78');
    pad(t, 0, -.824 * depth, 1.328, 1.91 * width, compact ? 2.475 : 2.782, .186, '#507787', '#d9bb89', 0, true, .041 * width);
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

  // 被尾的两道织带和布面使用同一批顶点，褶皱上不会浮起两根直线。
  function quilt(t, cloth, trim) {
    const warp = [-2.215, -1.319, -.251, 1.183, 2.243, 2.939, 2.961, 3.061, 3.074,
      3.216, 3.23, 3.33, 3.349, 3.923, 4.344, 4.612];
    const row = (x, i) => {
      const v = (i - 8) / 8, u = Math.max(0, (x - .11) / 4.612);
      const sag = Math.abs(v) ** 7, y = v * 2.575 * (1 - u ** 3.6) ** (1 / 3.6);
      return [x + (1.90 - x) * .022 * sag + .03 * Math.sin(4 * v),
        y, 4.429 + .013 * Math.sin(x * 2.443 + 4.79 * v) - .526 * sag - .516 * u ** 12];
    };
    const rows = warp.map(x => Array.from({length:17}, (_, i) => row(x, i)));
    const colors = warp.map((_, j) => Array(17).fill([6,7,10,11].includes(j) ? trim : cloth));
    // 正面按从床尾到床头的顺序织，法线朝上。沿一圈包边接到底布，
    // 让床脚、侧面和床垫下方近看都保持同一个闭合表面。
    surface(t, rows.map(pts => pts.map(p => t.q(p))).reverse(), colors.reverse(), M.cloth, false);
    const tucked = ([x, y]) => [.931 * x, .867 * y, 3.341];
    const center=[1.72,0,3.341];
    function hem(a,b,c){
      const u=tucked(a),v=tucked(b);
      t.quad(b,a,u,v,c,M.cloth);
      t.tri(u,center,v,cloth,M.cloth);
    }
    const end=rows.length-1;
    for(let j=1;j<=end;j++){
      const c=j===7||j===11?trim:cloth;
      hem(rows[j-1][0],rows[j][0],c);
      hem(rows[j][16],rows[j-1][16],c);
    }
    for(let i=1;i<=16;i++){
      hem(rows[end][i-1],rows[end][i],cloth);
      hem(rows[0][i],rows[0][i-1],cloth);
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
      t.box(-4.709, y - .113, 2.126, -4.505, y + .113, 6.478 + .59 * Math.cos(y * .634), PEAR, M.plank);
    }
    const arch = Array.from({length:13}, (_, i) => [-4.607, (i - 6) * .413, 6.477 + .594 * Math.sin(i * Math.PI / 12)]);
    cord(t, arch, .13, CHESTNUT, M.flat, 8);
    pad(t, .11, 0, 2.31, 9.141, 5.037, 1.63, '#efe1c9', edge);
    for (const s of [-1, 1]) pad(t, -3.172, 1.112 * s, 3.73, 2.126, 2.193, 1.079,
      o.pinkBed ? '#f0c1ce' : '#f8ecd7', '#d5ad7c', s * .053);
    quilt(t, fabric, edge);
    pad(t, -1.844, 0, 4.074, .785, 5.211, .411, edge, fabric);
  }
  function petNest(t) {
    // 低入口延续到内衬，编柳在接头处一上一下换向。
    const n = 32, p = (i, r, f) => {
      const a = i * TAU / n;
      return [r * Math.cos(a), r * Math.sin(a), .21 + f * (1.338 - .716 * Math.sin(a))];
    };
    turn(t, 0, 0, [[0, 1.663, CHESTNUT], [.24, 1.767, PEAR], [.369, 1.78]], 8);
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < 4; k++) {
        const edge = (j, v) => p(j, 1.733 + (k + v) * .048 + ((j + k) % 2 ? .027 : -.027), (k + v) * .233);
        t.quad(edge(i, 0), edge(i + 1, 0), edge(i + 1, .97), edge(i, .97), k % 2 ? '#c08754' : '#ddaa69');
      }
      if (i % 2) t.quad(p(i, 1.736, 0), p(i + .197, 1.736, 0), p(i + .197, 1.929, .954), p(i, 1.929, .954), PEAR);
      t.quad(p(i, 1.688, 0), p(i + 1, 1.688, 0), p(i + 1, 1.869, .959), p(i, 1.869, .959), '#966438');
      const trim = i % 2 ? '#ce975f' : '#e5b479';
      t.quad(p(i, 1.966, .859), p(i + 1, 1.966, .859), p(i + 1.3, 1.945, .986), p(i + .3, 1.945, .986), trim);
      t.quad(p(i + .3, 1.945, .986), p(i + 1.3, 1.945, .986), p(i + 1.59, 1.769, .969), p(i + .59, 1.769, .969), trim);
      t.quad(p(i + .59, 1.769, .969), p(i + 1.59, 1.769, .969), p(i + 1, 1.628, 0), p(i, 1.628, 0), '#ae764a', M.cloth);
    }
    pad(t, 0, .11, .363, 3.016, 2.871, .848, '#e5a797', LINEN);
    pad(t, -.23, -1.122, .806, 1.416, .878, .852, '#f1cc88', '#f6e9d0', .164, true);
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
      rod(t, [x, 0, 6.8], [x, -.746, 8.765], .104, CHESTNUT);
      t.disc(x + .121 * s, 0, 6.835, .117, 'u', BRASS, M.metal, 10);
      rod(t, [x, -.475, 2.774], [x, .475, 2.774], .044, OLD_BRASS, M.metal);
    }
    for (let i = 0; i < 5; i++) {
      const h = 1.4 * (i + 1), y = .78 * (1 - h / 7), d = i === 4 ? .406 : .254;
      t.box(-1.054, y - d, h - .296, 1.054, y + d, h, CHESTNUT, M.plank, i === 4 ? JADE : PEAR);
      t.box(-.86, y + d - .093, h, .86, y + d, h + .029, BRASS, M.metal);
    }
    rod(t, [-1.066, -.746, 8.716], [1.066, -.746, 8.716], .15, PEAR);
  }
  const binding = ['#9c5547', '#536677', '#a27c43', '#577263', '#8f605d', '#b17852', '#3b5a68', '#dac199'];
  // 平放的精装本。封面微微盖过书口，纸页收进两张硬壳之间，布脊包到底。
  function closedBook(t, x, y, z, w, d, h, color, rotation = 0) {
    const ca = Math.cos(rotation), sa = Math.sin(rotation);
    const p = (u, v, k) => [x + u * w * ca - v * d * sa, y + u * w * sa + v * d * ca, z + k * h];
    const face = (v, a, b, u0, u1, c) => t.quad(p(u0, v, a), p(u1, v, a), p(u1, v, b), p(u0, v, b), c);
    const cover = (k, c) => t.quad(p(-.5, -.5, k), p(.5, -.5, k), p(.5, .5, k), p(-.5, .5, k), c, M.cloth);
    cover(0, tone(color, .76));
    cover(1, color);
    face(-.5, 0, 1, -.5, .5, color);
    for (const a of [0, .87]) {
      face(.5, a, a + .13, -.5, .5, color);
      const k = a ? a : .13;
      t.quad(p(-.5, .5, k), p(.5, .5, k), p(.5, .462, k), p(-.5, .462, k), tone(color, .8));
      for (const u of [-.5, .5]) t.quad(p(u, .5, a), p(u, -.5, a), p(u, -.5, a + .13), p(u, .5, a + .13), color);
    }
    for (const u of [-.5, .5]) {
      t.quad(p(u, -.5, .13), p(u, -.414, .13), p(u, -.414, .87), p(u, -.5, .87), color);
      t.quad(p(u, -.414, .13), p(u, .462, .13), p(u, .462, .87), p(u, -.414, .87), '#ccb48e');
    }
    face(.462, .13, .51, -.5, .5, LINEN);
    face(.462, .51, .57, -.5, .5, '#cca675');
    face(.462, .57, .87, -.5, .5, '#ebd9ba');
  }

  // 高低书柜共用一排装帧。书脊朝 +y，一起算书缝、版本宽度和斜放时的支点。
  function bookRow(t, x, y, z, width, depth, height, seed) {
    const lean = seed % 5 === 2, phi = lean ? .239 + .052 * (seed % 3) : 0;
    const shift = Math.sin(phi) * height * .713 / ZR;
    const n = Math.max(3, Math.min(13, Math.round((width - shift) / (height * .108))));
    const weights = Array.from({length:n}, (_, i) => .997 + .212 * Math.sin(seed * 3 + i * 1.89));
    const unit = (width - shift) / weights.reduce((s, v) => s + v, 0);
    for (let j = 0; j < n; j++) {
      const k = 17 * seed + 5 * j, style = (k + Math.floor(j * .63)) % 6, tilted = lean && j === n - 1;
      const w = weights[j] * unit, a = tilted ? phi : 0, ca = Math.cos(a), sa = Math.sin(a);
      const h = height * (tilted ? .713 : lean && j === n - 2 ? .893 : .803 + .153 * Math.sin(.937 * k));
      const col = binding[(k + Math.floor(j / 2) + Math.floor(seed / 3)) % binding.length];
      const edge = y - Math.min(depth, .37 * h) * (.019 + .098 * (1 + Math.cos(k)));
      const d = Math.min(edge - y + depth, h * (.309 + .066 * Math.sin(k + 1)));
      const round = Math.min(w * .149, d * .093), spine = w * .964;
      // 斜靠时绕书角转动，离板的那一角也随之抬起。
      const left = x - (tilted ? .036 * unit * weights[j - 1] : 0);
      const p = (u, v, f) => [left + u * spine * ca + (1 - f) * h * sa / ZR, edge + v,
        z + f * h * ca + u * spine * sa * ZR];
      const strip = (a, b, u, v, c, mt = M.metal) => t.quad(p(u, .004, a), p(v, .004, a),
        p(v, .004, b), p(u, .004, b), c, mt);
      const panel = (u, v, i, j, c) => t.quad(p(u, v, 0), p(i, j, 0), p(i, j, 1), p(u, v, 1), c, M.cloth);
      panel(0, -d, 0, -round, col);
      panel(0, -round, .135, 0, tone(col, .854));
      panel(.135, 0, .865, 0, col);
      panel(.865, 0, 1, -round, tone(col, .896));
      panel(1, -round, 1, -d, col);
      panel(1, -d, 0, -d, '#c6ab85');
      for (const v of tilted ? [0, 1] : [1]) {
        t.quad(p(0, -d, v), p(1, -d, v), p(1, -round, v), p(0, -round, v), '#d7be96');
        t.quad(p(0, -round, v), p(1, -round, v), p(.865, 0, v), p(.135, 0, v), col);
      }
      const gold = k % 3 ? '#dfb971' : '#c98d56';
      strip(.103, .136, .136, .864, gold);
      strip(.857, .889, .136, .864, gold);
      if (style === 0 || style === 5) {
        strip(.553, .759, .198, .802, '#e8d2a6', M.flat);
        t.quad(p(.282, .009, .676), p(.718, .009, .676), p(.718, .009, .707), p(.282, .009, .707), WALNUT);
      } else if (style === 1) {
        t.quad(p(.5, .007, .486), p(.767, .007, .592), p(.5, .007, .698), p(.233, .007, .592), gold, M.metal);
      } else if (style === 2) {
        strip(.184, .206, .136, .864, gold);
        strip(.75, .775, .136, .864, gold);
      }
      x += w;
    }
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
      const stack = (i + n) % 2, end = x - (stack ? 1.411 : .065);
      bookRow(t, .062 - x, y + .076, z, end + x - .062, d - .442, gap - .314, i + n * 5);
      if (stack) for (let j = 0; j < 3; j++) closedBook(t, x - .738 + Math.sin(i + j) * .033,
        .174 + .068 * Math.sin(j + i), z + .423 * j, 1.156 - .076 * j, .919, .423,
        binding[(i + 2 * j) % binding.length], .111 * Math.cos(i * 6.6 + j * 2.4));
    }
    if (n === 2) {
      const z = top + .422;
      turn(t, 1.371, -.08, [[z, .27, JADE], [z + .73, .397, LINEN], [z + .826, .41]], 7);
      for (let j = 0; j < 3; j++) blossom(t, [1.371, -.08, z + .811], [1.09 + j * .298, -.109 + .153 * (j % 2),
        z + 1.574 + .411 * (j % 2)], .20, j % 2 ? '#ea856c' : '#f1be64', j + 4);
      journal(t, -.774, .013, z, .733);
    }
  }
  // 图书室的窗台在柜右。矮柜止于窗帘下方，高柜避开门套，两端背板随弧墙退让。
  // 与普通书架共用书本和手记，仍在原有拾取范围内。
  function windowCase(t) {
    const front = -3.313;
    function bay(a, b, backL, backR, count, h, seed) {
      const lo = count === 4 ? .551 : .281, gap = (h - lo - .289) / count;
      const shelfBoard = (z, thick, cap) => {
        const v = front - (cap ? .009 : .041);
        const L = [a, -backL, z], R = [b, -backR, z], A = [a, v, z], B = [b, v, z];
        const hi = ([x, y]) => [x, y, z + thick];
        t.quad(L, R, B, A, WALNUT);
        t.quad(hi(L), hi(R), hi(B), hi(A), PEAR, M.plank);
        for (const [p, q] of [[A, L], [L, R], [R, B], [B, A]])
          t.quad(p, q, hi(q), hi(p), CHESTNUT, M.plank);
        t.box(a + .006, v - .012, z + thick * .676, b - .006, v + .009, z + thick * .911, PEAR);
      };
      const back = x => -backL - (backR - backL) * (x - a) / (b - a);
      t.quad([a, -backL, 0], [b, -backR, 0], [b, -backR, h - .043], [a, -backL, h - .043], WALNUT, M.plank);
      for (const x of [a + .038, b - .038]) {
        t.box(x - .032, back(x) + .008, .146, x + .032, front - .034, h - .126, CHESTNUT, M.plank);
        t.box(x - .03, front - .079, .227, x + .03, front - .019, h - .209, '#95613b');
      }
      shelfBoard(0, lo, true);
      for (let i = 0; i < count; i++) {
        const z = lo + gap * i;
        if (i) shelfBoard(z - .157, .157, false);
        const w = b - a - .179, shelf = front - .073;
        if ((seed === 7 || seed === 9) && i === 1) {
          for (let j = 0; j < 3; j++)
            closedBook(t, a + .464 + j * .012, shelf - .158, z + j * .281, .704 - j * .046,
              .313 - j * .016, .281, binding[2 + j], .052 * Math.sin(j + 1));
        } else bookRow(t, a + .091, shelf, z, w, Math.min(backL, backR) + shelf - .03, gap - .186, seed + i);
      }
      shelfBoard(h - .289, .289, true);
      if (count === 4) {
        // 书架的楣条顺着旁边拱窗起伏，留出最上排的书脊。
        const arc = (k, base) => [a + .04 + (b - a - .08) * k / 8, front - .024,
          h - (base ? .717 - .397 * Math.sin(k * Math.PI / 8) : .287)];
        for (let i = 0; i < 8; i++)
          t.quad(arc(i, true), arc(i + 1, true), arc(i + 1, false), arc(i, false), '#975c39', M.plank);
      }
    }
    bay(-1.497, -.474, 4.183, 4.398, 4, 9.52, 2);
    bay(-.473, .52, 4.398, 4.424, 4, 9.52, 9);
    bay(.521, 1.492, 4.424, 4.107, 2, 3.494, 5);
    bay(1.493, 2.461, 4.107, 3.672, 2, 3.494, 7);
    journal(t, 1.043, -3.729, 3.494, .419);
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
        const center = (a + b) / 2, half = (x - .5) / 2;
        // 斜切木框包住退进半层的门芯。把手底座和面板之间留出手指的位置。
        const frame = (v, lip) => {
          const u = half - v, h = (b - a) * .5 - v * ZR, cut = Math.min(.141, h * .29);
          return [[-u + cut, -h], [u - cut, -h], [u, -h + cut], [u, h - cut],
            [u - cut, h], [-u + cut, h], [-u, h - cut], [-u, -h + cut]].map(([i,k]) => [mid + i, y + lip, center + k]);
        };
        const bevel = Math.min(.091, (b - a) * .083);
        const lo = frame(0, .118), trim = frame(.47 * bevel, .182), inner = frame(bevel, .145);
        const light = tone(color, 1.281), shadow = tone(color, .934), panel = tone(color, 1.087);
        for (let i = 0; i < 8; i++) {
          const j = (i + 1) % 8;
          t.quad(lo[i], lo[j], trim[j], trim[i], light);
          t.quad(trim[i], trim[j], inner[j], inner[i], shadow);
          t.tri(inner[i], inner[j], [mid, y + .145, center], panel, M.plank);
        }
        const h = Math.min(.656, (b - a) * .242), r = Math.min(.181, h * .506);
        const q = (u, z) => [mid + u, y + .153, center + z];
        t.tri(q(0, h), q(-r, -.07 * h), q(0, -h), BRASS, M.metal);
        t.tri(q(0, h), q(r, .07 * h), q(0, -h), '#e4be78', M.metal);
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
        const color = lo[2], m = lo[3] ?? M.metal;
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

  function teaPot(t,x,y,z){
    thrown(t,x,y,z,1,[[.301,0],[.33,.089,'#ae7c59'],[.341,.134,'#815346'],
      [.462,.317,'#4d7274'],[.506,.549,'#698c82'],[.478,.824,'#89a693'],
      [.373,1.051,'#b7cbb0'],[.391,1.094,'#587d78'],[.383,1.126,'#395351'],
      [.397,1.157,'#d4d8c8'],[.377,1.193,'#d9dfcb'],[.333,1.243,'#647f76'],
      [.112,1.357,'#759b87'],[.091,1.454,'#593726'],[.121,1.514,'#794f3b'],
      [.112,1.563,'#ac7753'],[0,1.563,'#85543a']],18);
    tube(t,[x+.336,y,z+.471],[x+.804,y,z+1.224],
      [[0,.127,'#64877c',M.flat],[.42,.114,'#83a491',M.flat],[.852,.076,'#4e7376',M.flat],
        [.963,.094,'#91b1a1',M.flat],[1,.086,'#e8e5d5',M.flat],[1,.057,'#354b4b',M.flat],[.866,0]],11);
    // 上下耳根分别埋入壶肩和下腹。桥心留净，握持处叠一小圈夹纱。
    const hand=[[.321,1.004],[.503,1.089],[.651,1.069],[.734,.952],[.774,.785],
      [.768,.621],[.708,.445],[.573,.346],[.399,.325]].map(([u,h])=>[x-u,y,z+h]);
    cord(t,hand,.047,'#527775',M.flat,8);
    for(let i=3;i<6;i++)tube(t,hand[i],hand[i+1],
      [[0,.052,'#89684a',M.flat],[.118,.053,'#b69368',M.flat],[.971,.053,'#745540',M.flat],[1,.052]],8);
  }
  function coffeeTable(t) {
    LEGS(t, 4.19, 2.42, 2.45, CHESTNUT, .159);
    board(t, 0, 0, 4.6, 2.8, 2.312, .436, CHESTNUT, PEAR, M.plank, true);
    board(t, 0, 0, 4.22, 2.37, .756, .238);
    for (let i = 0; i < 3; i++) closedBook(t, -.918 + i * .07, 0, .994 + i * .332, 1.675, 1.441, .332,
      binding[i], Math.sin(i * 3.91) * .11);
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
  // 餐巾的经纬配色贯穿整段布料。固定餐桌两头有垂边，随手可摆的长桌收在桌板内。
  // 一枝从瓶座旁向桌端伸展的花梗，双股针脚压在经线之上。
  // 两端用同一绣样，花苞朝向与针距稍有不同。
  function willowStitch(t,s,z,large){
    const scale=large?1.927:1;
    const q=(u,v,h=.007)=>[s*u*scale,s*v,z+h];
    const stitch=(xa,ya,xb,yb,r,ink,h)=>{
      const l=Math.hypot(yb-ya,xb-xa),a=(yb-ya)*r/l,b=(xa-xb)*r/l;
      t.quad(q(xa-a,ya-b,h),q(xa+a,ya+b,h),q(xb+a,yb+b,h),q(xb-a,yb-b,h),ink,M.cloth);
    };
    const leaf=(x,y,a,b,w,col,light,h)=>{
      const dx=a-x,dy=b-y,l=Math.hypot(dx,dy),u=dy*w/l,v=-dx*w/l;
      const p=(r,k)=>q(x+dx*r+u*k,y+dy*r+v*k,h);
      for(const k of [-1,1]){
        const c=k===1?light:col;
        t.tri(p(0,0),p(.37,k-.19),p(.428,-.18),c,M.cloth);
        t.quad(p(.37,k-.19),p(.64,k*.754-.16),p(1,0),p(.428,-.18),c,M.cloth);
      }
    };
    const y=x=>.083*Math.sin(4.53*x-1.802+s*.128)-.009;
    const thread=large?'#ca9f70':'#81765b';
    for(let i=0;i<21;i++){
      const x=.42+i*.081;
      stitch(x,y(x),x+.082,y(x+.082),.011-.003*i/21,thread,.006);
    }
    for(let i=0;i<9;i++){
      const x=.528+i*.168,b=y(x),k=i%2?-1:1;
      const lift=b+k*(.115+.032*Math.cos(i+s)),length=.13+.075*Math.sin(i*1.94+s);
      const faded=i%3===0;
      leaf(x,b,x+length,lift,.038,large?'#9bba9a':faded?'#53786d':'#637b60',
        large?'#dfce9d':faded?'#97ac91':'#89a086',.012);
      if(i%3===1){
        const u=x+.052,v=b-.109*k;
        stitch(x,b,u,v,.007,thread,.014);
        for(let j=0;j<5;j++){
          const a=.722*j+.54;
          leaf(u,v,u+.074*Math.cos(a),v+.065*Math.sin(a),.022,
            large?'#d5ae7d':'#ac6048',large?'#efd09b':'#d68b6b',.019);
        }
        t.quad(q(u-.026,v,.023),q(u,v+.033,.023),q(u+.027,v,.023),q(u,v-.025,.023),'#c8995c',M.cloth);
      }
    }
    for(let i=0;i<3;i++){
      const x=2.05+i*.036,b=y(x);
      leaf(x,b,x+.142,b+.119*(i-1),.03,'#58786b','#849675',.015);
    }
  }
  function runner(t, large) {
    const end=large?4.366:2.408,z=large?5.354:3.016;
    const body=large?'#984e40':'#ead9bf',edge=large?'#e2c99e':'#a45545',selvedge=large?'#af8362':'#d1b994';
    const bands=[[-.46,selvedge],[-.442,body],[-.404,edge],[-.393,body],[-.378,edge],[-.346,body],
      [-.304,'#59746c'],[-.286,body],[.286,'#59746c'],[.304,body],[.346,edge],[.378,body],
      [.393,edge],[.404,body],[.442,selvedge],[.46]];
    for(let i=0;i<bands.length-1;i++){
      const [a,c]=bands[i],b=bands[i+1][0];
      t.quad([-end,a,z],[end,a,z],[end,b,z],[-end,b,z],c,M.cloth);
    }
    for(const s of [-1,1]){
      const y=s*.46;
      t.quad([-end,y,z-.046],[end,y,z-.046],[end,y,z],[-end,y,z],selvedge,M.cloth);
      willowStitch(t,s,z,large);
      if(large){
        const x=s*end;
        t.quad([x,-.46,z-.046],[x,.46,z-.046],[x,.46,z],[x,-.46,z],selvedge,M.cloth);
        continue;
      }
      // 布边翻过桌端后再受重力垂落。色带沿原位置转过折面，织线落到后襟。
      const drop=(v,f)=>{
        const k=Math.cos(v*23.4+s*.037),x=[0,.031,.048,.061+.033*k,.056+.032*k][f];
        const h=[0,.037,.192,.679-.027*k,.712-.026*k][f];
        return [s*(end+x),v+.01*f/4*Math.sin(12*v),z-h];
      };
      for(let i=0;i<bands.length-1;i++){
        const [a,c]=bands[i],b=bands[i+1][0],m=Math.ceil((b-a)/.095);
        for(let j=0;j<m;j++){
          const v=a+(b-a)*j/m,w=a+(b-a)*(j+1)/m;
          for(let f=0;f<4;f++)
            t.quad(drop(v,f),drop(w,f),drop(w,f+1),drop(v,f+1),f===3?selvedge:c,M.cloth);
        }
      }
      for(let j=0;j<18;j++){
        const a=-.436+j*.0513,b=a+.028;
        const p=drop(a,4),q=drop(b,4),h=.113+.032*Math.cos(7*j+s);
        const endOf=(u,k)=>[u[0]-s*.012,u[1]+.012*Math.sin(2*j)+k,u[2]-h];
        t.quad(p,q,endOf(q,-.003),endOf(p,.003),j===1||j===16?edge:selvedge,M.cloth);
      }
    }
  }

  // 常设餐桌和可移动餐桌共用青釉餐盘。椅子、地板、拾取与桌面的原有位置不动。
  // 桌布上的对生细叶也出现在瓶肚。把细笔痕贴到烧成的多边形釉面，沿瓶腹弯曲，
  // 用起笔和收锋的宽差留下笔意，免得花纹像挂了一圈金属片。
  function willowBottle(t,z){
    const n=28,body=[[.119,0],[.154,.024,'#ac795a'],[.166,.068,'#814234'],
      [.173,.102,'#406560'],[.233,.208,'#487072'],[.263,.332,'#7c9990'],[.274,.485,'#9ab3a3'],
      [.269,.538,'#bac7b0'],[.266,.597,'#c5cfba'],[.242,.698,'#abc0ac'],[.213,.739,'#9db5a5'],
      [.189,.777,'#547c78'],[.141,.817,'#63857b'],[.119,.924,'#72988e'],[.129,1.006,'#547876'],
      [.157,1.067,'#335259'],[.161,1.107,'#96afa6'],[.138,1.141,'#dce2d1'],[.102,1.131,'#ede6d6'],
      [.093,1.028,'#34514a'],[0,1.028,'#324746']];
    thrown(t,0,0,z,1,body,n);
    const point=(a,h,depth=.0014)=>{
      const i=body.findIndex(([,y])=>h<=y),[r0,h0]=body[i-1],[r1,h1]=body[i];
      const angle=TAU/n,plane=(Math.floor(a/angle)+.5)*angle;
      const r=(r0+(r1-r0)*(h-h0)/(h1-h0))*Math.cos(angle*.5)/Math.cos(a-plane)+depth;
      return [r*Math.cos(a),r*Math.sin(a),z+h];
    };
    for(let side=0;side<2;side++){
      const center=Math.PI*(.5+side)-.051,stem=a=>.458+.138*Math.sin(a*1.264+.16*side);
      const edge=(a,d)=>point(center+a,stem(a)+d*(.004-.0016*a),.002);
      for(let i=0;i<16;i++){
        const a=-1.25+.155*i,b=a+.155;
        t.quad(edge(a,-1),edge(b,-1),edge(b,1),edge(a,1),'#4f6867');
      }
      for(const [a,j,k] of [[-.979,1,.72],[-.623,-1,.6],[-.371,1,.53],[-.231,-1,.71],
        [.166,1,.59],[.282,-1,.73],[.657,-1,.601],[.793,1,.467]]){
        const at=(u,v)=>point(center+a+k*u*(j<0?.634:.498),
          stem(a)+j*k*u*(j<0?.267:.222)+v*.035*Math.sin(Math.PI*u),.0025);
        const ink=j>0?'#466c71':'#42616b';
        // 叶腹按曲率拆为四段，细笔画也留在表面，底色由相同朝向的法线透出。
        const brush=(a,b,c,col)=>t.m.triN(t.q(a),t.q(b),t.q(c),...[a,b,c].map(p=>{
          const v=t.q(p),x=v[0]-t.u,y=v[1]-t.v,r=Math.hypot(x,y)||1;
          const h=p[2]-z,s=h<.405?-.39:h>.562?.315:0,d=Math.hypot(1,s);
          return [x/(r*d),y/(r*d),s/d];
        }),col,col,col,M.flat);
        let last=at(0,0),u=last,v=last;
        for(const a of [.238,.471,.742,1]){
          const l=at(a,.915),m=at(a,.078),r=at(a,-.793);
          if(a<1){brush(last,m,l,ink);brush(last,r,m,'#62877d');}
          if(a>.238){brush(u,last,l,ink);brush(v,r,last,'#608479');}
          last=m;u=l;v=r;
        }
      }
    }
  }

  const mealColumns=Object.freeze([-1.2,0,1.2]);
  function mealTable(t) {
    for (const s of [-1, 1]) for (const x of [-2.174, 2.174]) {
      turn(t, x, s * 1.08, [[0, .086, WALNUT], [.188, .097, '#724a39'], [.234, .106, WALNUT],
        [.304,.082,'#956748'],[1.79,.103,CHESTNUT],[1.914,.125,'#9e694e'],
        [2.011,.121,WALNUT],[2.065,.103,CHESTNUT],[2.211,.136,'#714634'],[2.602,.136]], 7, false);
    }
    board(t, 0, 0, 4.8, 2.6, 2.54, .436, CHESTNUT, '#996348', M.plank, true);
    runner(t, false);
    // 外侧的两套餐具也在对应椅面中轴上。
    for (const s of [-1, 1]) for (let i = -1; i <= 1; i++) placeSetting(t, mealColumns[i+1], .866 * s, 2.976, s, false, i);
    const z = 3.016;
    willowBottle(t,z);
    for (let i = 0; i < 5; i++) {
      const x = i < 4 ? .381 * Math.sin(2.39 * i) : 0, y = i < 4 ? .297 * Math.cos(2.39 * i) : 0;
      const color = ['#d57761', '#fbdda7', '#dc8e67', '#f2bb63', '#fff1cf'][i];
      blossom(t, [x * .084, y * .077, z + 1.028], [x, y, z + [1.652, 1.879, 1.718, 1.953, 2.122][i]],
        i === 4 ? .163 : .149, color, i + 1);
    }
  }
  // 六个席位从走道一边入座；靠背留给独立座椅，餐凳的叶纹移到座下弯枨间。
  function mealStool(t,seat=0){
    const i=seat%3,wood=['#83543c','#774d3b','#80503b'][i],rim='#a36945';
    for(const sx of [-1,1])for(const sy of [-1,1]){
      // 脚榫内收，近地略外撇。四点承重，榫肩和下端磨圆处保留浅木色。
      const point=(x,z)=>[x*sx,x*sy,z];
      turn(t,.346*sx,.346*sy,[[0,.05,WALNUT],[.113,.059,rim],[.204,.049]],6,false);
      rod(t,point(.346,.194),point(.306,1.157),.049,wood,M.flat,.059,6);
      turn(t,.306*sx,.306*sy,[[1.142,.059,rim],[1.231,.072,wood],[1.459,.068]],6,false);
    }
    for(let a=0;a<4;a++){
      const q=(x,y,z)=>a===0?[x,-y,z]:a===1?[y,x,z]:a===2?[-x,y,z]:[-y,-x,z];
      // 后枨与两侧枨错高，迎膝一面内收。双犀角弧在中榫相接。
      const z=a%2?.613:a===2?.431:.516,r=.346-.04*(z-.194)/.963;
      rod(t,q(-r,r,z),q(r,r,z),.025,wood,M.flat,.025,5);
      cord(t,[q(-.314,.314,1.015),q(-.236,.308,1.201),q(-.126,.304,1.305),
        q(0,.301,1.34),q(.126,.304,1.305),q(.236,.308,1.201),q(.314,.314,1.015)],.037,wood,M.flat,5);
      // 瘦叶两片从弯枨背缘长出，纵脊略厚，叶尾榫入两端肩木。
      for(const s of [-1,1]){
        const A=q(.047*s,.305,1.34),B=q(.257*s,.32,1.395),G=q(.159*s,.322,1.334);
        const C=q(.156*s,.302,1.396),D=q(.173*s,.299,1.273),E=q(.159*s,.283,1.334);
        for(const [l,h] of [[A,C],[C,B],[B,D],[D,A]]){
          t.tri(l,h,G,h===D||l===D?'#8c583e':'#b47c50',M.flat);
          t.tri(h,l,E,wood,M.flat);
        }
      }
    }
    board(t,0,0,.89,.89,1.404,.232,wood,'#976748');
    // 麻布包边与两对收紧线迹分色，留出一寸素木沿。垫顶与实际座位标高一致。
    const flax=['#c6be9e','#b2b9a7','#d0c2a1'][i];
    pad(t,0,0,1.636,.804,.794,.188,['#6b8078','#567378','#697f7d'][i],flax);
    for(let a=0;a<4;a+=2){
      const q=(x,y,z)=>a===0?[x,-y,z]:a===1?[y,x,z]:a===2?[-x,y,z]:[-y,-x,z];
      const d=a%2?.402:.397;
      for(const s of [-1,1]){
        // 系带由侧面包到凳板下，微浅织线收过木沿。
        const x=s*.203,leg=[[d*.958,1.731],[.423,1.648],[.449,1.585],[.449,1.451],[.393,1.398],[.349,1.415]];
        for(let j=1;j<leg.length;j++){
          const A=leg[j-1],B=leg[j];
          t.quad(q(x-.015,...A),q(x+.015,...A),q(x+.015,...B),q(x-.015,...B),j===2||j===3?'#8a937f':'#a7ac92',M.cloth);
        }
      }
    }
  }
  function mealChair(t,seat=0) {
    // 椅脚落点、椅垫顶点和通行边界不变。靠背让出腰背，靠两根弧形弯木把压力传到椅框。
    const timber=seat%3===1?'#744c3b':'#794f39',edge='#ad7651';
    for(const x of [-.325,.325])for(const y of [-.329,.329]){
      turn(t,x,y,[[0,.049,WALNUT],[.144,.053,timber],[1.224,.057,timber],
        [1.284,.07,'#97623e'],[1.536,.069]],6,false);
      if(y<0)turn(t,x,y,[[1.482,.063,timber],[3.31,.046,edge],[3.387,.052,timber],
        [3.45,.045,edge],[3.482,.029]],7,true);
    }
    for(const s of [-1,1]){
      rod(t,[s*.325,-.329,.614],[s*.325,.329,.641],.023,timber,M.flat,.023,5);
      rod(t,[-.326,s*.329,1.316],[.326,s*.329,1.316],.043,timber,M.flat,.043,6);
    }
    rod(t,[-.326,-.328,.692],[.326,-.328,.692],.026,timber,M.flat,.026,6);
    board(t,0,0,.9,.9,1.419,.233,CHESTNUT,'#926046');
    // 坐垫后侧系在两根椅柱上，松紧与织边随座位略有变化。
    pad(t,0,.073,1.636,.794,.694,.188,['#687f79','#587575','#687f7d'][seat%3],'#d6c698');
    for(const s of [-1,1]){
      const point=(x,y,z)=>[x*s,y,z];
      const fold=[[.255,-.19,1.724],[.375,-.282,1.706],[.387,-.346,1.682],
        [.333,-.397,1.655],[.27,-.371,1.679],[.258,-.287,1.698],[.296,-.194,1.724]];
      for(let j=1;j<fold.length;j++){
        const a=fold[j-1],b=fold[j];
        t.quad(point(...a),point(...b),point(b[0],b[1],b[2]+.042),point(a[0],a[1],a[2]+.042),'#918967',M.cloth);
      }
      // 背板开出一对垂叶。两道弧的交点藏进上下横木，空隙可以透出窗外的光。
      const leaf=(u,v,h)=>[s*u,v,h];
      const curve=[[.042,-.335,1.742],[.073,-.35,2.005],[.126,-.384,2.295],
        [.148,-.393,2.562],[.131,-.387,2.765],[.064,-.36,3.108],[.04,-.349,3.331]];
      cord(t,curve.map(p=>leaf(...p)),.024,timber,M.flat,5);
    }
    rod(t,[-.326,-.334,1.76],[.326,-.334,1.76],.041,timber,M.flat,.042,6);
    const row=(u,h,d)=>{
      const r=u*u,peak=1-r;
      const hi=3.336+peak*.208+.104*Math.cos(u*4.91);
      const lo=2.936+peak*.188+.064*Math.cos(u*5.12);
      return [u*.337,-.326-.05*peak+d,lo+(hi-lo)*h];
    };
    for(let i=0;i<10;i++){
      const a=i*.2-1,b=a+.2;
      for(const d of [-.035,.035])t.quad(row(a,0,d),row(b,0,d),row(b,.903,d),row(a,.903,d),timber);
      t.quad(row(a,0,-.035),row(b,0,-.035),row(b,0,.035),row(a,0,.035),WALNUT);
      for(const d of [-1,1])t.quad(row(a,.903,d*.035),row(b,.903,d*.035),row(b,1,d*.023),row(a,1,d*.023),'#966141');
      t.quad(row(a,1,-.023),row(b,1,-.023),row(b,1,.023),row(a,1,.023),edge);
    }
    // 两面都看得到小小的杏仁形木钉，暖边只留在磨光的上沿。
    for(const s of [-1,1])for(const side of [-1,1]){
      const p=(x,h)=>row(s*x,h,side*.038);
      t.quad(p(.071,.318),p(.212,.617),p(.534,.626),p(.237,.364),'#94674c');
    }
  }
  function diningTable(t) {
    for (const x of [-4.037, 4.037]) for (const y of [-1.619, 1.619])
      turn(t, x, y, [[0, .118, WALNUT], [.179, .133, BRASS, M.metal], [.245, .122, CHESTNUT],
        [3.919, .16, PEAR], [4.034, .184, CHESTNUT], [4.723, .18]], 7, false);
    board(t, 0, 0, 9, 4, 4.679, .629, CHESTNUT, PEAR, M.plank, true);
    runner(t, true);
    for (const s of [-1, 1]) for (let i = -1; i <= 1; i++) placeSetting(t, i * 2.833, 1.216 * s, 5.308, s, true, i);
    teaPot(t, -.32, 0, 5.354);
    for(const x of [-2,2])thrown(t,x,0,5.354,1,[[.191,0],[.211,.053,'#b87955'],
      [.227,.092,'#714739'],[.301,.18,'#4c7676'],[.386,.395,'#8da895'],
      [.39,.439,'#4b657a'],[.372,.462,'#dae0cc'],[.348,.443,'#ede6d6'],
      [.314,.331,'#cecab9'],[0,.332,'#b58256']],16);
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

  // 包边、压实的毯肩和织面共享同一圈顶点。图案不叠在可踩的位置上方。
  function woolRug(t,r,z,rust=false){
    const n=48,ink=rust?'#553736':'#2f4850',body=rust?'#895049':'#415f61';
    const edge=rust?'#9d6750':'#6b8271';
    const point=(i,f,h)=>[r*f*Math.cos(TAU*i/n),r*f*Math.sin(TAU*i/n),h];
    const e=(i)=>{
      const a=TAU*i/n,x=Math.cos(a),y=Math.sin(a);
      return {p:t.q(point(i,.99,z)),n:[0,0,1],u:127.5+125.5*x,v:127.5+125.5*y,c:body};
    };
    const core={p:t.q([0,0,z]),n:[0,0,1],u:127.5,v:127.5,c:body};
    for(let i=0;i<n;i++){
      t.quad(point(i,1,0),point(i+1,1,0),point(i+1,1,z*.76),point(i,1,z*.76),ink,M.cloth);
      t.quad(point(i,1,z*.76),point(i+1,1,z*.76),point(i+1,.99,z),point(i,.99,z),i%3?edge:ink,M.cloth);
      textileFace(t.m,rust?28:27,core,e(i),e(i+1));
    }
  }
  function roundRug(t,large){
    woolRug(t,large?5.4:5,.134,large);
  }
  function treeStool(t) {
    // 凳面是同一块横切木。年轮、心材、树皮在同一平面拼合，不叠五张浮空的圆片。
    const n = 24, angle = i => i * TAU / n;
    const shape = [0,.27,.61,2.96,3.626,4.024,4.258,4.398];
    const trunk = shape.map((z, j) => Array.from({length:n}, (_, i) => {
      const a = angle(i), groove = .68 * Math.cos(5 * a) + .275 * Math.sin(8 * a);
      const r = [1.309,1.222,1.182,1.069,1.114,1.256,1.397,1.363][j] +
        [.159,.16,.116,.071,.073,.067,.067,.066][j] * groove;
      return [r * Math.cos(a), r * Math.sin(a), z];
    }));
    for (let i = 0; i < n; i++) {
      const k = (i + 1) % n;
      for (let j = 1; j < shape.length; j++) t.quad(trunk[j - 1][i], trunk[j - 1][k], trunk[j][k], trunk[j][i],
        j === 7 ? CHESTNUT : i % 3 ? '#7c543d' : '#6c4634', M.bark);
    }
    let prev = trunk[7];
    for (let k = 0; k < 10; k++) {
      const ring = Array.from({length:n}, (_, i) => {
        const a = angle(i), r = 1.141 - Math.floor(k / 2) * .231 - (k % 2 ? .05 : 0) +
          .021 * Math.sin(6 * a) + .037 * Math.cos(2 * a);
        return [.054 + r * Math.cos(a), -.032 + r * Math.sin(a), 4.398];
      });
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        t.quad(prev[i], prev[j], ring[j], ring[i], k % 2 ? '#a56b43' : k % 4 ? '#cb9259' : '#d6a469');
      }
      prev = ring;
    }
    for (let i = 0; i < n; i++) t.tri(prev[i], prev[(i + 1) % n], [.054, -.032, 4.398], '#c98750');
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
  // 圆面包逐圈隆起，割口沿脊背斜切，不在表面另贴几条色带。
  function loaf(t, x, y, long) {
    const n = 10, rings = [], colors = [], height = long ? .823 : .584;
    for (let j = 0; j <= 12; j++) {
      const u = .981 * (j / 6 - 1), r = Math.sqrt(1 - u * u), cut = long ? j % 4 === 2 : j === 4 || j === 8;
      const row = [], dye = [];
      for (let k = 0; k < n; k++) {
        const a = k * TAU / n, c = Math.cos(a), s = Math.sin(a);
        const scored = cut && c > .2, h = c * height * r - (scored ? c * .086 : 0);
        row.push(t.q([x + (long ? .208 : .195) * r * s, y + (long ? .641 : .432) * u + .096 * r * s,
          1.076 + height + h + (long ? .184 : .098) * u]));
        const col = scored ? '#ffd897' : long ? '#d88436' : '#e59a42';
        dye.push(tone(col, .841 + .161 * c));
      }
      rings.push(row);
      colors.push(dye);
    }
    surface(t, rings, colors, M.flat);
    for (const sign of [-1, 1]) {
      const row = rings[sign < 0 ? 0 : 12];
      const pt = t.q([x, y + sign * (long ? .641 : .432), 1.076 + height + sign * (long ? .184 : .098)]);
      for (let i = 0; i < n; i++) t.m.tri(pt, row[i], row[(i + 1) % n], '#d58335');
    }
  }
  function breadBasket(t) {
    // 麻袋收口的皱褶聚向绳结。麦穗印在袋身朝外的两块布上，转动后仍贴合。
    const x = -.894, y = -.111, n = 20;
    const sack = [[0, .568, 0, '#a98859'], [.241, .697, .022, '#dabc8c'],
      [.871, .785, 0, '#e5c79b'], [2.081, .785, 0, LINEN], [2.418, .649, .037, '#e3bd86'],
      [2.944, .236, .011, '#b98153'], [3.091, .238, .016, '#e5cc99'],
      [3.45, .342, .053, LINEN], [3.578, .351, .059, '#c5a478'],
      [3.476, .267, .043, '#a88155'], [3.243, .158, .026, '#85603d']];
    const points = sack.map(([z, r, fold]) => Array.from({length:n}, (_, j) => {
      const a = TAU * j / n, w = r + fold * (.794 * Math.cos(5 * a) + .25 * Math.sin(3 * a));
      const gather = j > 1 && j < n - 1 && z > .7 && z < 2.6 ? .039 * Math.sin(5 * a + z) : 0;
      return [x + (w + gather) * Math.sin(a), y + (w + gather) * Math.cos(a), z + fold * .423 * Math.cos(9 * a)];
    }));
    const body = points.slice(0, 6);
    surface(t, body.map(row => row.map(p => t.q(p))), body.map((_, i) => Array(n).fill(sack[i][3])), M.cloth);
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      for (let k = 6; k < sack.length; k++) t.quad(points[k - 1][i], points[k - 1][j], points[k][j], points[k][i],
        sack[k - 1][3], M.cloth);
      t.tri(points[10][i], [x, y, 3.13], points[10][j], '#855736', M.cloth);
    }
    const stamp = (a, h) => [x + a, y + .794 - Math.abs(a) * Math.tan(Math.PI / n), h];
    for (const s of [-1, 1]) {
      t.quad(stamp(0, 1.054), stamp(s * .014, 1.054), stamp(s * .014, 1.79), stamp(0, 1.917), '#966035');
      for (let j = 0; j < 3; j++) {
        const h = 1.107 + j * .207;
        t.quad(stamp(s * .019, h), stamp(s * .1, h + .034), stamp(s * .211, h + .224),
          stamp(s * .112, h + .192), j % 2 ? '#a6683a' : '#bb8242');
      }
    }
    for (const s of [-1, 1]) cord(t, [[x, y + .194, 3.013], [x + s * .135, y + .281, 3.129],
      [x + s * .229, y + .249, 2.991], [x + s * .172, y + .294, 2.942], [x, y + .278, 3.022],
      [x - s * .13, y + .481, 2.719]], .025, '#9b6140', M.cloth, 5);
    const [u, v] = t.p(.893, .154);
    wicker(new TM(t.m, u, v, t.r, t.z, t.s * .589), 24, 1.397);
    t.cyl(.893, .154, .471, 1.113, .681, .723, '#d6ad79', M.cloth, 10, true, '#efd29d');
    loaf(t, .893, .154, true);
    for (const s of [-1, 1]) loaf(t, .893 + .423 * s, .154 + .092 * s, false);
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
  const PICK0 = 256; // 家具独立使用 256–383，避免与吊篮、门及电灯重叠。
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
  nd('tub', 'bath', { name: '木桶浴缸', w: 5.2, d: 5.2, use: 'bath', act: '坐进水里泡一会儿', seat: [0, 0, 2.6], build: bathTub });
  nd('mirror', 'bath', { name: '落地镜', w: 2.6, d: 1.2, use: 'look', act: '照照镜子', say: ["今天毛很顺！", "镜子里的我也在看我"], build: floorMirror });
  nd('duck', 'bath', { name: '小黄鸭和肥皂', w: 2, d: 1.6, use: 'play', act: '捏一捏，吱吱叫', build: duckSoap });
  // 书房
  nd('globe', 'study', { name: '地球仪', w: 2.4, d: 2.4, use: 'look', act: '拨动', say: ["转到哪儿就去哪儿玩", "这块绿的是森林吧"], build: deskGlobe });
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
  // 旧展柜没有通用商店物品。只退掉旧档的八种藏品标记，保留旅行灯、图鉴、房间和其它进度。
  const retired=['candle','seal','shield','jar','bell','astro','boat','shard'];
  const knownFurniture=it=>typeof it?.f==='string'&&Object.hasOwn(D,it.f);
  function layout(e) {
    if(e.relics&&typeof e.relics==='object'&&!Array.isArray(e.relics)){
      for(const id of retired)delete e.relics[id];
      if(!Object.keys(e.relics).length)delete e.relics;
    }
    if(typeof e.chartRead==='boolean')delete e.chartRead;
    if(!Array.isArray(e.layout))e.layout=defaultLayout(e);
    if(!e.layout.every(knownFurniture))e.layout=e.layout.filter(knownFurniture);
    return e.layout;
  }
  // 世界里的占地矩形 [u0, v0, u1, v1]
  let SC = 1; // 浮岛里的家具比原来的小屋小一号
  // 小窗间的短灯与正厅的落地灯共用一个图样。试摆、实物、操作距离使用同一尺寸。
  const roomScale=(d,it)=>d.scaleAt?.(it.room)??1;
  function rect(it, pad = 0) {
    const d=D[it.f],odd=it.r%2,s=SC*roomScale(d,it);
    const hw=(odd?d.d:d.w)*s*.5+pad,hd=(odd?d.w:d.d)*s*.5+pad;
    return [it.u-hw,it.v-hd,it.u+hw,it.v+hd];
  }
  // 靠垫可以踩上去玩，但坐摇椅前的转身处需要双脚都落到地板。
  function front(it, dist, layout) {
    const d=D[it.f],k=d.d*.5*roomScale(d,it)+(dist==null?1.8:dist)/SC;
    const t=new TM(null,it.u,it.v,it.r,0,SC),at=t.p(0,k);
    if(!layout||it.f!=='rocker0'&&it.f!=='rocker')return at;
    const near=layout.filter(p=>p!==it&&(p.room||'living')===(it.room||'living'));
    const inside=([x,y],[a,b,c,d])=>x>=a&&x<=c&&y>=b&&y<=d;
    if(!near.some(p=>p.f==='cushions'&&inside(at,rect(p,.544))))return at;
    const solid=near.filter(p=>p.f==='cushions'||!D[p.f].walk).map(p=>rect(p,p.f==='cushions'?.916:.648));
    for(const along of [k-.472/SC,k,k+.47/SC])for(const side of [1.18,1.63,1.972,2.327]){
      for(const sign of [-1,1]){
        const p=t.p(sign*side/SC,along);
        if(!solid.some(r=>inside(p,r)))return p;
      }
    }
    return at;
  }
  function seat(it) { const d = D[it.f]; if (!d.seat) return null; const [x, y, z] = d.seat; const p = new TM(null, it.u, it.v, it.r, 0, SC).p(x, y); return { u: p[0], v: p[1], z: z * SC }; }
  function build(m, list, o = {}) {
    list.forEach((it, i) => {
      if (o.skip === i) return;
      const d = D[it.f]; if (!d) return; const k = o.idx ? o.idx(it) : i;
      const scale=(o.S||1)*roomScale(d,it);
      m.pk(k >= 0 ? PICK0 + k : 0); d.build(new TM(m, it.u, it.v, it.r, o.zOf ? o.zOf(it) : it.lv ? o.LOFT : 0, scale), o, it); m.pk(0);
    });
  }
  const setScale = (s) => { SC = s; };
  // 新居已有实测的圆屋布置。进入城堡时不必临时从两层旧屋试排几千个候选坐标。
  const homePlan=[
    ["flamp","living",5.058579881656806,27.251748251748253,0],
    ["yarn","living",8,21,0],
    ["cushions","living",7,24,0],
    ["desk","bedroom",8,23.5,3],
    ["potrack","kitchen",34.5,35,3],
    ["rugrun","hall",24,40.5,0],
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
    ["rugsq","cockpit",24,40.5,0],
    ["vase","kitchen",36,36.5,2],
    ["rocker0","living",8,26.5,2]
  ];
  function startHome(e){
    if(e.layoutV||Object.keys(e.room||{}).length||
      (e.layout&&JSON.stringify(e.layout)!==JSON.stringify(defaultLayout(e))))return false;
    e.layout=homePlan.map(([f,room,u,v,r])=>({f,room,u,v,r}));
    e.layoutV=10;
    e.harborPlan=1;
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
  PP.FURN = { globeAtlas, flickGlobe, deskTurn, paperAngles, landscape, cord, surface, fixed: { woolRug, mealColumns, windowCase, sillCase, windowSeat, readingChair, mealTable, mealChair, mealStool, hallBench, shoeCase, towelRail, workshopTable, kitchenRange, storageHeater }, displayView, startHome,D, TM, STARTER, owned, defaultLayout, layout, rect, front, seat, build, setScale, PICK0, CATS, MAXN: 128 };
  (window.PP.geometryModules ||= {}).furn=loadFurn;
})();
