// 像素渲染引擎：所有宠物外形都是程序化“画”出来的，
// 这样每只宠物的每个表情、姿势、视线都能实时组合，而不是死板的帧动画。
(function () {
  const PP = (window.PP = window.PP || {});
  const W = 32, H = 32;

  // ty：顶部留白（逻辑坐标 y=0 在存储的第 ty 行），防止长耳朵、跳起时被裁掉
  const PAD = 8;
  class Buf {
    constructor(w = W, h = H, ty = 0, inset = 0) {
      // 左右留出外描边。绘制与互动仍以原本的第 16 列为中心，raw 始终读存储坐标。
      this.w = w + 2 * inset; this.h = h + ty; this.ty = ty;
      this.inset = this.tx = inset;
      this.d = new Array(this.w * this.h).fill(null);
    }
    clone0() { const o = new Buf(this.w - 2*this.inset, this.h - this.ty, this.ty, this.inset); o.tx = this.tx; return o; }
    set(x, y, c) {
      x = Math.round(x) + this.inset; y = Math.round(y) + this.ty;
      if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
      this.d[y * this.w + x] = c;
    }
    get(x, y) {
      x += this.inset; y += this.ty;
      if (x < 0 || y < 0 || x >= this.w || y >= this.h) return null;
      return this.d[y * this.w + x];
    }
    raw(x, y) {
      if (x < 0 || y < 0 || x >= this.w || y >= this.h) return null;
      return this.d[y * this.w + x];
    }
    // 只在已有像素上绘制（用于花纹、肚皮）
    setOn(x, y, c) {
      x = Math.round(x); y = Math.round(y);
      if (this.get(x, y) != null) this.set(x, y, c);
    }
  }

  function ell(b, cx, cy, rx, ry, c, onlyOn) {
    const x0 = Math.floor(cx - rx - 1), x1 = Math.ceil(cx + rx + 1);
    const y0 = Math.floor(cy - ry - 1), y1 = Math.ceil(cy + ry + 1);
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry;
        if (dx * dx + dy * dy <= 1) onlyOn ? b.setOn(x, y, c) : b.set(x, y, c);
      }
  }
  function rect(b, x, y, w, h, c, onlyOn) {
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) onlyOn ? b.setOn(x + i, y + j, c) : b.set(x + i, y + j, c);
  }
  function poly(b, pts, c, onlyOn) {
    let x0 = 99, x1 = -99, y0 = 99, y1 = -99;
    for (const [x, y] of pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    for (let y = Math.floor(y0); y <= Math.ceil(y1); y++)
      for (let x = Math.floor(x0); x <= Math.ceil(x1); x++) {
        const px = x + 0.5, py = y + 0.5;
        let inside = false;
        for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
          const [xi, yi] = pts[i], [xj, yj] = pts[j];
          if (yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside;
        }
        if (inside) onlyOn ? b.setOn(x, y, c) : b.set(x, y, c);
      }
  }
  function outline(b, col) {
    const out = b.d.slice();
    for (let y = 0; y < b.h; y++)
      for (let x = 0; x < b.w; x++) {
        if (b.raw(x, y) != null) continue;
        if (b.raw(x - 1, y) != null || b.raw(x + 1, y) != null || b.raw(x, y - 1) != null || b.raw(x, y + 1) != null)
          out[y * b.w + x] = col;
      }
    b.d = out;
  }
  // 有颜色的描边：用旁边那块颜色的深色版（偏一点紫），比统一的黑边柔和、精致
  const _oc = new Map();
  function outlineSel(b) {
    const out = b.d.slice();
    for (let y = 0; y < b.h; y++)
      for (let x = 0; x < b.w; x++) {
        if (b.raw(x, y) != null) continue;
        const n = b.raw(x, y + 1) || b.raw(x - 1, y) || b.raw(x + 1, y) || b.raw(x, y - 1);
        if (n == null) continue;
        let c = _oc.get(n);
        if (!c) { c = n === OUT || n === '#ffffff' && false ? OUT : tone(n, -0.62); const a = parseInt(c.slice(1), 16), t2 = parseInt('2a1a30', 16); c = '#' + [16, 8, 0].map((sh) => Math.round(((a >> sh) & 255) * 0.55 + ((t2 >> sh) & 255) * 0.45).toString(16).padStart(2, '0')).join(''); _oc.set(n, c); }
        out[y * b.w + x] = c;
      }
    b.d = out;
  }
  // 在小场景、小岛里：白色贴纸边换成和场景一样的深色描边，颜色对齐场景的调色板（看起来是同一个世界里的）
  function sceneRim(b, p) {
    if (!p.scene || !PP.DIO) { outline(b, RIM); return; }
    for (let i = 0; i < b.d.length; i++) { const v = b.d[i]; if (v != null && v !== OUT) b.d[i] = PP.DIO.qhex(v); }
    outlineSel(b);
  }
  // 以下变换都在逻辑坐标（32x32 方格）里做
  function flipV(b) {
    const o = b.clone0();
    for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) {
      const v = b.d[y * b.w + x]; if (v == null) continue;
      o.set(x - b.inset, H - 1 - (y - b.ty), v);
    }
    return o;
  }
  function rot90(b, dir) {
    const o = b.clone0();
    for (let y = 0; y < b.h; y++)
      for (let x = 0; x < b.w; x++) {
        const v = b.d[y * b.w + x];
        if (v == null) continue;
        const ly = y - b.ty;
        if (dir > 0) o.set(H - 1 - ly, x - b.inset, v);
        else o.set(ly, W - 1 - x + b.inset, v);
      }
    return o;
  }
  function shift(b, dx, dy) {
    const o = b.clone0();
    for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) {
      const v = b.d[y * b.w + x];
      if (v != null) o.set(x - b.inset + dx, y - b.ty + dy, v);
    }
    return o;
  }

  // ---------- 调色板（写实毛色，参考 Comnyang 的自然花色） ----------
  const OUT = '#231c20';
  const RIM = '#ffffff';
  // pattern: solid | tabby | mackerel | point | tux | patches
  const PAL = {
    cat: {
      orange:   { base: '#e8893c', dark: '#b8592a', light: '#f9d7ad', paw: '#f3b77c', inner: '#f2a3a0', nose: '#e2747c', pattern: 'tabby', name: '橘猫' },
      mackerel: { base: '#968a80', dark: '#4a413c', light: '#ffffff', paw: '#ffffff', inner: '#e8a8ae', nose: '#f08a9a', pattern: 'mackerel', name: '狸花' },
      siamese:  { base: '#f1e7da', dark: '#5b4239', light: '#fbf6ef', paw: '#5b4239', inner: '#7a5a50', nose: '#3c2c28', pattern: 'point', name: '暹罗' },
      black:    { base: '#2b2830', dark: '#1c1a20', light: '#3a3640', paw: '#2b2830', inner: '#6a5060', nose: '#4a3a44', pattern: 'solid', name: '小黑' },
      tux:      { base: '#2e2b33', dark: '#1c1a20', light: '#ffffff', paw: '#ffffff', inner: '#d89aa6', nose: '#f08a9a', pattern: 'tux', name: '奶牛猫' },
      shiny:    { base: '#b9a6f4', dark: '#7d63d6', light: '#f6f0ff', paw: '#f6f0ff', inner: '#ffc2dd', nose: '#ff8ec2', pattern: 'tabby', name: '星云猫' },
    },
    dog: {
      red:   { base: '#d98a46', dark: '#b06a32', light: '#fbefdf', paw: '#fbefdf', inner: '#f0c49a', nose: '#231c20', pattern: 'urajiro', name: '赤柴' },
      black: { base: '#34303a', dark: '#24212a', light: '#f3e4cf', paw: '#f3e4cf', inner: '#6e6270', nose: '#16131a', pattern: 'urajiro', brows: '#d9a46a', name: '黑柴' },
      white: { base: '#f6efe4', dark: '#dccbb2', light: '#ffffff', paw: '#ffffff', inner: '#efcfb0', nose: '#231c20', pattern: 'solid', name: '白柴' },
      shiny: { base: '#79c4f0', dark: '#4b92c8', light: '#effaff', paw: '#effaff', inner: '#ffe08a', nose: '#203a66', pattern: 'urajiro', name: '天空柴' },
    },
    rabbit: {
      white: { base: '#f7f3ef', dark: '#d9d0c8', light: '#ffffff', paw: '#ffffff', inner: '#f2a9b6', nose: '#ea8396', pattern: 'solid', name: '小白兔' },
      gray:  { base: '#a59c97', dark: '#7a716d', light: '#ece6e2', paw: '#ece6e2', inner: '#e7a9b2', nose: '#d97f8e', pattern: 'bib', name: '灰兔' },
      dutch: { base: '#5e4a40', dark: '#3e302a', light: '#ffffff', paw: '#ffffff', inner: '#d9a0a6', nose: '#e08a96', pattern: 'dutch', name: '熊猫兔' },
      shiny: { base: '#ffcfe6', dark: '#ef98c4', light: '#fff6fb', paw: '#fff6fb', inner: '#a9ddff', nose: '#ff78b0', pattern: 'solid', name: '樱花兔' },
    },
    hamster: {
      gold:    { base: '#e3a65e', dark: '#b97b3c', light: '#fff5e8', paw: '#f6c8b8', inner: '#f2a6a6', nose: '#e8818f', pattern: 'bib', name: '金丝熊' },
      silver:  { base: '#a9a6b6', dark: '#76738a', light: '#fbfaff', paw: '#f6c8c8', inner: '#eeb0bc', nose: '#e0889a', pattern: 'bib', name: '银狐' },
      pudding: { base: '#f0cf72', dark: '#cfa848', light: '#fffbe6', paw: '#f6c8b8', inner: '#f2aea2', nose: '#e88b90', pattern: 'bib', name: '布丁' },
      shiny:   { base: '#98e6bd', dark: '#5fbf8e', light: '#f2fff7', paw: '#ffc8d8', inner: '#ffb8d0', nose: '#ff86ac', pattern: 'bib', name: '薄荷鼠' },
    },
    penguin: {
      classic: { base: '#2c3548', dark: '#1d2433', light: '#fbfcff', paw: '#f0963a', inner: '#f0963a', nose: '#f0963a', name: '小企鹅' },
      emperor: { base: '#363f54', dark: '#222838', light: '#fbfcff', paw: '#f0a03a', inner: '#f0a03a', nose: '#f0a03a', neck: '#ffcf5a', name: '帝企鹅' },
      fluffy:  { base: '#8f8c94', dark: '#6a6770', light: '#d8d6dc', paw: '#4a4650', inner: '#4a4650', nose: '#2a2630', name: '毛球企鹅宝宝', baby: true },
      shiny:   { base: '#f39572', dark: '#d0654a', light: '#fff8ee', paw: '#ffd24a', inner: '#ffd24a', nose: '#ffd24a', name: '晚霞企鹅' },
    },
    fox: {
      red:    { base: '#e2793a', dark: '#b8582a', light: '#fdf3e8', paw: '#3c2a2c', inner: '#f7cfa6', nose: '#231c20', socks: '#3c2a2c', name: '赤狐' },
      arctic: { base: '#f1f3f8', dark: '#cfd5e2', light: '#ffffff', paw: '#e2e6ef', inner: '#e3d4e3', nose: '#33303a', socks: '#dde2ec', name: '北极狐' },
      silver: { base: '#5e5868', dark: '#403b48', light: '#e6e3eb', paw: '#25212a', inner: '#9a8ca2', nose: '#17141b', socks: '#25212a', name: '银狐' },
      shiny:  { base: '#f7c33e', dark: '#d8941c', light: '#fffae4', paw: '#c4642a', inner: '#ff9acc', nose: '#6a3210', socks: '#c4642a', name: '金狐' },
    },
    frog: {
      green:  { base: '#7cc35a', dark: '#4f8f3a', light: '#eaf6c6', paw: '#6fb04f', inner: '#ff9aa8', nose: '#3d6e2c', name: '小青蛙' },
      tree:   { base: '#9be36a', dark: '#5fae3c', light: '#fbffe4', paw: '#ff9a3c', inner: '#ff9aa8', nose: '#3d6e2c', name: '树蛙' },
      dart:   { base: '#4f8de8', dark: '#1f2a4a', light: '#bfe0ff', paw: '#2f5fb8', inner: '#ff9aa8', nose: '#1f2a4a', pattern: 'spots', name: '蓝箭毒蛙' },
      shiny:  { base: '#f5c84a', dark: '#c98a1c', light: '#fff6d0', paw: '#e8a830', inner: '#ff8fb0', nose: '#8a5a10', name: '金蛙' },
    },
    chick: {
      yellow: { base: '#ffd84a', dark: '#e8ae22', light: '#fff4b8', paw: '#f08a2a', inner: '#ff9aa8', nose: '#f08a2a', name: '小黄鸡' },
      brown:  { base: '#d79a5a', dark: '#a8683a', light: '#f6dcb8', paw: '#e07a2a', inner: '#ff9aa8', nose: '#e07a2a', name: '小麻鸡' },
      white:  { base: '#fbf8f0', dark: '#dcd6c8', light: '#ffffff', paw: '#f08a2a', inner: '#ff9aa8', nose: '#f08a2a', comb: '#ff4a4a', name: '小白鸡' },
      shiny:  { base: '#ffc2dc', dark: '#ee8ab6', light: '#fff2f8', paw: '#ff9a4a', inner: '#ff7aa8', nose: '#ff9a4a', name: '樱花鸡' },
    },
    duck: {
      white:   { base: '#f8f6f0', dark: '#d9d2c4', light: '#ffffff', paw: '#f5a03a', inner: '#ff9aa8', nose: '#f5a03a', name: '大白鸭' },
      mallard: { base: '#b19a80', dark: '#7a6450', light: '#e8dccb', head: '#2f7a4a', ring: '#ffffff', paw: '#f5a03a', inner: '#ff9aa8', nose: '#e8c03a', name: '绿头鸭' },
      yellow:  { base: '#ffdc4a', dark: '#eab028', light: '#fff4b8', paw: '#f5a03a', inner: '#ff9aa8', nose: '#f58a2a', name: '小黄鸭' },
      shiny:   { base: '#a8d8ff', dark: '#6aa8e0', light: '#eef8ff', paw: '#ffb04a', inner: '#ff9aa8', nose: '#ffb04a', name: '天空鸭' },
    },
    pig: {
      pink:   { base: '#f7b8bc', dark: '#e2939a', light: '#ffdadc', paw: '#e88f98', inner: '#e8848e', nose: '#f39aa3', name: '小粉猪' },
      black:  { base: '#4c4450', dark: '#332d36', light: '#6a6070', paw: '#2c262e', inner: '#8a6a78', nose: '#6e5e70', name: '小黑猪' },
      spotty: { base: '#f8d2c8', dark: '#6a4a40', light: '#fff0ea', paw: '#e8a89c', inner: '#ec9a94', nose: '#f0a8a0', pattern: 'spots', name: '花猪' },
      shiny:  { base: '#c9b2ff', dark: '#9a7ae8', light: '#efe8ff', paw: '#a88ae8', inner: '#ff9acc', nose: '#e0b2ff', name: '梦幻猪' },
    },
    capybara: {
      brown:  { base: '#a6784c', dark: '#5a3e28', light: '#c49a6c', paw: '#6e4c32', inner: '#7a5434', nose: '#4a3222', name: '卡皮巴拉' },
      honey:  { base: '#c8945a', dark: '#6e4a2a', light: '#e2b882', paw: '#8a5e36', inner: '#946640', nose: '#56381e', name: '蜂蜜卡皮' },
      shiny:  { base: '#8fc0a8', dark: '#3e6a56', light: '#c2e2d0', paw: '#567e6a', inner: '#5e8a74', nose: '#2e4a3c', name: '抹茶卡皮' },
    },
    hedgehog: {
      brown:  { base: '#f2dcbc', dark: '#4e3628', light: '#fff4e4', spine: '#8a6448', tip: '#d8b894', paw: '#d8b898', inner: '#e8a8a8', nose: '#231c20', name: '小刺猬' },
      white:  { base: '#fbf2e8', dark: '#8a7a70', light: '#ffffff', spine: '#d8cfc6', tip: '#ffffff', paw: '#e8d0c0', inner: '#f0b0b0', nose: '#3a2a2a', name: '雪白刺猬' },
      shiny:  { base: '#fff0c8', dark: '#6a4a8a', light: '#ffffff', spine: '#9a7ad8', tip: '#e2d4ff', paw: '#f0d8b8', inner: '#ffb0c8', nose: '#3a2a4a', name: '星空刺猬' },
    },
    dragon: {
      mint:  { base: '#74cfa0', dark: '#45a476', light: '#fff0b0', paw: '#45a476', inner: '#ffd17a', nose: '#2f6a50', name: '小龙' },
      shiny: { base: '#f58aa4', dark: '#d35676', light: '#fff0b0', paw: '#d35676', inner: '#ffe07a', nose: '#842c46', name: '樱龙' },
    },
    // ---- 海底的伙伴 ----
    turtle: {
      green: { base: '#8cc878', dark: '#5a9a54', light: '#e8f2c8', paw: '#7ab868', inner: '#ff9aa8', nose: '#3e6e38', shell: '#7a5a3a', shell2: '#a8804a', rim: '#c8a060', name: '小海龟' },
      hawks: { base: '#c8b888', dark: '#8a7a58', light: '#f4ecd0', paw: '#b8a878', inner: '#ff9aa8', nose: '#5a4a30', shell: '#6a3e22', shell2: '#c8843a', rim: '#e8b060', name: '玳瑁' },
      shiny: { base: '#a8e0f0', dark: '#6ab0d0', light: '#f0fbff', paw: '#98d0e8', inner: '#ff9acc', nose: '#3a6a8a', shell: '#4a5ab8', shell2: '#8a9aff', rim: '#c8d0ff', name: '星海龟' },
    },
    crab: {
      red:    { base: '#ec6a4a', dark: '#b8402a', light: '#ffd0b8', paw: '#d8553a', inner: '#ff9aa8', nose: '#8a2a1a', name: '小螃蟹' },
      hermit: { base: '#f0a050', dark: '#c0702a', light: '#ffe2b8', paw: '#e08a3a', inner: '#ff9aa8', nose: '#8a4a1a', name: '寄居蟹', hermit: true, shellCol: '#f4e2c8' },
      blue:   { base: '#5a9ae0', dark: '#2e62a8', light: '#d0e8ff', paw: '#4a86cc', inner: '#ff9aa8', nose: '#1a3a6a', name: '蓝蟹' },
      shiny:  { base: '#ffd84a', dark: '#d8a020', light: '#fff6c8', paw: '#f0c030', inner: '#ff9aa8', nose: '#8a6010', name: '金蟹' },
    },
    octopus: {
      pink:   { base: '#f28aa8', dark: '#c85a7a', light: '#ffd6e2', paw: '#e07898', inner: '#ff9aa8', nose: '#8a2a4a', name: '小章鱼' },
      orange: { base: '#f2964a', dark: '#c8682a', light: '#ffdcb8', paw: '#e0843a', inner: '#ff9aa8', nose: '#8a3a1a', name: '橘章鱼' },
      purple: { base: '#a88ae0', dark: '#7458b8', light: '#e8dcff', paw: '#9478d0', inner: '#ff9acc', nose: '#3a2a6a', name: '紫章鱼' },
      shiny:  { base: '#7ae0d0', dark: '#3aa898', light: '#e0fff8', paw: '#5ad0c0', inner: '#ffb0d0', nose: '#1a5a50', name: '荧光章鱼' },
    },
  };

  const K = OUT;
  const CUSTOM = new Set(['penguin', 'hamster', 'frog', 'chick', 'duck', 'hedgehog', 'turtle', 'crab', 'octopus']);

  // ---------- 主绘制 ----------
  // p = {species, pal, facing, anim, t, eyes, look:[x,y], mouth, blush, ears, wag, hat, cheeks, stretch, knead}
  function mirrorX(b) {
    const o = b.clone0();
    for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) o.d[y * b.w + (b.w - 1 - x)] = b.d[y * b.w + x];
    return o;
  }

  // 手绘猫
  function drawCatHand(p) {
    if (p.transform === 'flipV' && (p.anim === 'lie' || p.anim === 'sleep')) p = Object.assign({}, p, { anim: 'idle' }); // 翻肚皮：四脚朝天
    const r = PP.CAT.draw(Buf, p);
    let b = r.b; const C = r.C;
    const f = p.facing >= 0 ? 1 : -1;
    if (f < 0) b = mirrorX(b);
    const X = (x) => (f < 0 ? 31 - x : x);
    const fullH = b.h;
    const res = (k) => { let v = C[k]; if (v && v.length === 1) v = C[v]; if (v && v.length === 1) v = C[v]; return v; };
    const fur = C.f && res('f') !== res('l') ? res('f') : res('b');
    const ey = r.face.e1[1];
    const e1 = X(r.face.e1[0]), e2 = X(r.face.e2[0]);
    const look = p.look || [0, 0];
    const eyes = p.eyes || 'open';
    const lx = Math.round(look[0] * 0.6);
    const L = Math.min(e1, e2), R = Math.max(e1, e2);
    drawEye(b, L + lx, ey, eyes, look, true, {}, fur);
    drawEye(b, R + lx, ey, eyes, look, false, {}, fur);
    // 鼻子 + ㅅ 形的嘴（两像素宽的中线）
    const mx = (f < 0 ? 30 - r.face.mx : r.face.mx) + lx, my = r.face.my;
    const N = res('n'), M = K;
    b.set(mx, my, N); b.set(mx + 1, my, N);
    switch (p.mouth || 'w') {
      case 'w': b.set(mx, my + 1, M); b.set(mx + 1, my + 1, M); b.set(mx - 1, my + 2, M); b.set(mx + 2, my + 2, M); break;
      case 'smile': b.set(mx, my + 1, M); b.set(mx + 1, my + 1, M); b.set(mx - 1, my + 1, M); b.set(mx + 2, my + 1, M); b.set(mx - 2, my, M); b.set(mx + 3, my, M); break;
      case 'open': case 'yawn': rect(b, mx - 1, my + 1, 4, p.mouth === 'yawn' ? 3 : 2, '#6e2434'); b.set(mx, my + (p.mouth === 'yawn' ? 3 : 2), '#ff8fa0'); b.set(mx + 1, my + (p.mouth === 'yawn' ? 3 : 2), '#ff8fa0'); break;
      case 'o': b.set(mx, my + 2, M); b.set(mx + 1, my + 2, M); break;
      case 'frown': b.set(mx, my + 1, M); b.set(mx + 1, my + 1, M); b.set(mx - 1, my + 2, M); b.set(mx + 2, my + 2, M); b.set(mx - 1, my + 1, null); break;
      case 'chew': { const c = Math.floor((p.t || 0) * 10) % 2; b.set(mx, my + 1, M); b.set(mx + 1, my + 1, M); if (c) { b.set(mx - 1, my + 1, M); b.set(mx + 2, my + 1, M); } else { b.set(mx - 1, my + 2, M); b.set(mx + 2, my + 2, M); } break; }
      case 'tongue': b.set(mx, my + 1, M); b.set(mx + 1, my + 1, M); b.set(mx, my + 2, '#ff6f8a'); b.set(mx + 1, my + 2, '#ff8fa0'); break;
    }
    if (p.blush || p.anim === 'knead') {
      const BL = '#ff8fa8';
      b.set(L - 2, ey + 3, BL); b.set(L - 1, ey + 3, BL); b.set(R + 1, ey + 3, BL); b.set(R + 2, ey + 3, BL);
    }
    if (p.hat) drawHat(b, p.hat, 16, ey - 5 + 7, f);
    sceneRim(b, p);
    let out = b;
    if (p.transform === 'flipV') out = shift(flipV(b), 0, 1);
    else if (p.transform === 'rotR') out = shift(rot90(b, 1), 0, 4);
    else if (p.transform === 'rotL') out = shift(rot90(b, -1), 0, 4);
    else if (p.transform === 'buried') out = buried(flipV(b));
    return out;
  }

  // ---------- 拟人的刺猬（只在浮岛里）：两条腿站着，像个小人儿一样在家里生活 ----------
  // 比例按真人来：头约占三分之一，刺从头顶一直长到后背（像一头刺刺的头发），穿白衬衫 + 背带裤 + 小皮鞋
  // 画布比普通的高：往上多留 16 行，宽 40（左右各多 4），脚底还在第 31 行，所以放在世界里位置不变
  const HUMAN = new Set(['hedgehog']);
  const _hcache = new Map();
  function drawHumanHedgehog(p) {
    const C = p.pal, f = p.facing >= 0 ? 1 : -1, t = p.t || 0, a = p.anim || 'idle';
    const key = [C.spine, C.base, f, a, Math.floor(t * 8) % 8, p.eyes, p.mouth, p.blush ? 1 : 0, p.back ? 1 : 0].join('|');
    let hb = _hcache.get(key); if (hb) return hb;
    const b = new Buf(40, 32, 16); b.tx = 4;
    const X = (x) => 20 + x * f; // 以身体中线为 0，朝向 f 那边为正
    const SH = '#f4ece0', SH2 = '#d8ccb8', OV = '#4f73b8', OV2 = '#3a5690', SHOE = '#5a3a28', SK = C.paw || C.base;
    // 姿势参数
    let bob = Math.sin(t * 2.1) > 0.2 ? 0.5 : 0, lean = 0, legA = 0, armA = 0, sit = false, jump = false, eat = false, curl = false, arms = 'down';
    if (a === 'walk') { const s = Math.sin(t * 9); legA = s * 2.2; armA = -s * 1.8; bob = Math.abs(Math.cos(t * 9)) * 0.8; }
    else if (a === 'run') { const s = Math.sin(t * 14); legA = s * 3.4; armA = -s * 2.8; bob = Math.abs(Math.cos(t * 14)) * 1.2; lean = 1.5; }
    else if (a === 'jump' || a === 'fall') { jump = true; arms = 'up'; }
    else if (a === 'sit' || a === 'lie' || a === 'knead' || a === 'type' || a === 'think' || a === 'groom') sit = true;
    else if (a === 'eat' || a === 'drink') eat = true;
    else if (a === 'sleep' || a === 'curl' || a === 'roll' || a === 'held') curl = true;
    if (curl) { // 睡觉 / 被拎起来：还是缩成一个刺球（刺猬的本色）
      const cx = 20, cy = 23.5, r = 7.6;
      spikes(b, cx, cy, r + 0.6, r - 0.2, C.spine, 0, Math.PI * 2, 20); ell(b, cx, cy, r, r - 0.6, C.spine);
      for (let i = 0; i < 9; i++) { const an = i / 9 * 6.283 + 0.3; rect(b, Math.round(cx + Math.cos(an) * 4.5), Math.round(cy + Math.sin(an) * 4), 1, 1, C.tip || C.light); }
      ell(b, X(3.2), cy + 2.5, 2.6, 2, C.base); rect(b, Math.round(X(5.2)), Math.round(cy + 2), 1, 1, C.nose || K);
      volume(b); outlineSel(b); _hcache.set(key, b); if (_hcache.size > 300) _hcache.delete(_hcache.keys().next().value); return b;
    }
    if (p.back && !sit) return humanBack(b, p, C, t, a, legA, armA, bob, jump, key); // 第三人称从背后看：画背影
    const top = sit ? 6 : 0; // 坐下：整个人往下矮 6 行
    const hipY = 19 + top - bob * 0.5, shY = 8 + top - bob, headY = 0.5 + top - bob;
    const lx = lean; // 前倾：上半身往前
    // ---- 后面那条胳膊（远的一侧，颜色暗一点） ----
    const arm = (side, swing) => { const sx = X(-0.5 + lx * 0.6) + side * f * 0, y0 = shY + 1.5;
      let ex, ey, hx, hy;
      if (arms === 'up') { ex = X(1 + side * 2.5); ey = y0 - 4; hx = X(1.5 + side * 3); hy = y0 - 8; }
      else if (eat && side > 0) { ex = X(3.5); ey = y0 + 3; hx = X(5); hy = headY + 5; }
      else if (sit) { ex = X(1.5 + side); ey = y0 + 4.5; hx = X(3.5 + side); hy = y0 + 7; }
      else { ex = X(swing * 0.6 + side * 0.4 + lx * 0.4); ey = y0 + 4.5; hx = X(swing + side * 0.4 + lx * 0.5); hy = y0 + 8.5; }
      return { sx, y0, ex, ey, hx, hy }; };
    const drawArm = (A, dark) => { const col = dark ? SH2 : SH, sk = dark ? tone(SK, -0.12) : SK;
      poly(b, [[A.sx - 1.4, A.y0], [A.sx + 1.4, A.y0], [A.ex + 1.3, A.ey], [A.ex - 1.3, A.ey]], col);
      poly(b, [[A.ex - 1.2, A.ey], [A.ex + 1.2, A.ey], [A.hx + 1, A.hy], [A.hx - 1, A.hy]], col);
      ell(b, A.hx, A.hy + 0.6, 1.5, 1.4, sk); };
    const far = arm(-1, -armA), near = arm(1, armA);
    drawArm(far, true);
    // ---- 腿：背带裤 + 鞋 ----
    const leg = (side, sw, dark) => { const col = dark ? OV2 : OV, hx0 = X(side * 1.6 + lx * 0.3);
      if (sit) { const ky = hipY + 1; poly(b, [[hx0 - 1.8, hipY - 1], [hx0 + 1.8, hipY - 1], [X(6 + side * 0.5), ky + 1.5], [X(6 + side * 0.5), ky - 1.5]], col); rect(b, Math.round(Math.min(X(6), X(8))), Math.round(ky - 1.5), 3, 3, dark ? tone(SHOE, -0.2) : SHOE); return; }
      if (jump) { const ky = hipY + 4; poly(b, [[hx0 - 1.8, hipY], [hx0 + 1.8, hipY], [X(side * 1.6 + 2) + 1.6, ky], [X(side * 1.6 + 2) - 1.6, ky]], col); poly(b, [[X(side * 1.6 + 2) - 1.6, ky], [X(side * 1.6 + 2) + 1.6, ky], [X(side * 1.6 - 0.5) + 1.6, ky + 5], [X(side * 1.6 - 0.5) - 1.6, ky + 5]], col); rect(b, Math.round(X(side * 1.6 - 0.5) - 1.5), Math.round(ky + 5), 3, 2, SHOE); return; }
      const fx = X(side * 1.2 + sw), kx = X(side * 1.4 + sw * 0.5 + lx * 0.15), ky = hipY + 5.5;
      poly(b, [[hx0 - 1.9, hipY], [hx0 + 1.9, hipY], [kx + 1.7, ky], [kx - 1.7, ky]], col);
      poly(b, [[kx - 1.7, ky], [kx + 1.7, ky], [fx + 1.5, 29.5], [fx - 1.5, 29.5]], col);
      const sx0 = Math.round(Math.min(fx - 1.5, fx + f * 3)), sw2 = 4; rect(b, sx0, 29, sw2, 2, dark ? tone(SHOE, -0.2) : SHOE); rect(b, sx0, 31, sw2, 1, tone(SHOE, -0.35)); };
    leg(-1, -legA, true); leg(1, legA, false);
    // ---- 身子：衬衫 + 背带裤 ----
    ell(b, X(lx * 0.5), (shY + hipY) / 2 + 0.5, 5.2, (hipY - shY) / 2 + 1.2, SH);
    poly(b, [[X(-4.6 + lx * 0.3), hipY - 4.5], [X(4.6 + lx * 0.3), hipY - 4.5], [X(4.8), hipY + 1.5], [X(-4.8), hipY + 1.5]], OV); // 裤腰到胯
    rect(b, Math.round(X(lx * 0.4) - 2), Math.round(hipY - 8), 4, 4, OV); // 胸前的兜
    for (const s of [-1, 1]) poly(b, [[X(s * 2.4 + lx * 0.4) - 0.6, shY + 0.5], [X(s * 2.4 + lx * 0.4) + 0.6, shY + 0.5], [X(s * 1.7 + lx * 0.4) + 0.6, hipY - 7.5], [X(s * 1.7 + lx * 0.4) - 0.6, hipY - 7.5]], OV); // 背带
    rect(b, Math.round(X(1.6 + lx * 0.4)), Math.round(hipY - 7.5), 1, 1, '#ffd36a'); // 扣子
    // ---- 后背的刺（从后脑勺一直到腰） ----
    for (let k = 0; k < 6; k++) { const y = shY - 1 + k * 2.1, x = X(-4.6 - (k < 3 ? 0.6 : 0) + lx * 0.4 * (1 - k / 6)); poly(b, [[x, y - 1.4], [X(-7.4 - (k % 2) * 0.8 + lx * 0.3), y + 0.6], [x, y + 1.4]], k % 2 ? C.spine : tone(C.spine, -0.1)); }
    // ---- 头 ----
    const hx = X(0.6 + lx), hy = headY + 6.2;
    spikes(b, X(-0.8 + lx), hy - 0.6, 7.6, 7.2, C.spine, f > 0 ? Math.PI * 0.55 : -Math.PI * 0.95, f > 0 ? Math.PI * 1.95 : Math.PI * 0.45, 11); // 头顶和后脑勺一圈刺尖
    ell(b, X(-0.8 + lx), hy - 0.6, 7.2, 6.8, C.spine); // 刺刺的“头发”
    ell(b, X(1.8 + lx), hy + 1.2, 5.6, 5.4, C.base); // 脸
    ell(b, X(6.2 + lx), hy + 2.8, 2.6, 1.9, C.base); // 小尖嘴
    for (const k of [-1, 0, 1]) { const x = X(2.6 + k * 1.6 + lx); poly(b, [[x - 1, hy - 3.6], [x + 1, hy - 3.6], [x, hy - 2.2]], C.spine); } // 刘海
    ell(b, X(-1.6 + lx), hy - 4.4, 1.6, 1.5, C.base); rect(b, Math.round(X(-1.6 + lx)), Math.round(hy - 4.6), 1, 1, C.inner || '#e8a8a8'); // 耳朵
    // ---- 前面那条胳膊 ----
    drawArm(near, false);
    volume(b); outlineSel(b);
    // ---- 轮廓里的细节：眼睛、鼻子、嘴、腮红 ----
    const ex = X(3.3 + lx), ey = hy + 0.2, eyes = p.eyes || 'open';
    if (eyes === 'closed' || eyes === 'happy' || eyes === 'sleepy') { rect(b, Math.round(ex - 1), Math.round(ey + (eyes === 'happy' ? -0.5 : 0.5)), 3, 1, K); }
    else { rect(b, Math.round(ex - 1), Math.round(ey - 1.5), 3, 4, '#ffffff'); rect(b, Math.round(ex - (f > 0 ? 0 : 1) + (f > 0 ? 0 : 0)), Math.round(ey - 0.5), 2, 3, K); b.set(Math.round(ex + (f > 0 ? 0 : -1)), Math.round(ey - 0.5), '#ffffff'); }
    const fx2 = X(0.2 + lx); rect(b, Math.round(fx2), Math.round(ey), 1, 2, K); // 远处那只眼（侧着看只露一条）
    rect(b, Math.round(X(8.2 + lx) - (f > 0 ? 1 : 0)), Math.round(hy + 2), 2, 2, C.nose || K); // 鼻头
    if (p.mouth === 'open' || p.mouth === 'o' || eat) rect(b, Math.round(X(5.8 + lx)), Math.round(hy + 4), 2, 1, '#8a3a4a'); else rect(b, Math.round(X(5.4 + lx)), Math.round(hy + 4), 2, 1, tone(C.base, -0.45));
    rect(b, Math.round(X(2.6 + lx)), Math.round(hy + 3), 2, 1, p.blush ? '#ff8aa0' : tone(C.inner || '#e8a8a8', 0.2)); // 腮红
    _hcache.set(key, b); if (_hcache.size > 300) _hcache.delete(_hcache.keys().next().value);
    return b;
  }

  // 背影：满头满背都是刺，看不到脸；背带裤在背后交叉；左右两只胳膊对称摆
  function humanBack(b, p, C, t, a, legA, armA, bob, jump, key) {
    const SH = '#f4ece0', OV = '#4f73b8', OV2 = '#3a5690', SHOE = '#5a3a28', SK = C.paw || C.base, hipY = 19 - bob * 0.5, shY = 8 - bob, hy = 6.7 - bob;
    for (const s of [-1, 1]) { const sw = s * armA; poly(b, [[20 + s * 4.2, shY + 1], [20 + s * 6.2, shY + 1], [20 + s * 6.6 + sw * 0.3, shY + 8], [20 + s * 4.8 + sw * 0.3, shY + 8]], SH); ell(b, 20 + s * 5.8 + sw * 0.3, shY + 9, 1.4, 1.3, SK); }
    for (const s of [-1, 1]) { const sw = s * legA, y1 = jump ? hipY + 7 : 29.5; poly(b, [[20 + s * 0.4, hipY], [20 + s * 3.6, hipY], [20 + s * 3.2, y1], [20 + s * 0.8, y1]], s > 0 ? OV : OV2); rect(b, Math.round(20 + s * 2 - 1.8), Math.round(y1 - 0.5 - Math.abs(sw) * 0.3), 4, 2, SHOE); }
    ell(b, 20, (shY + hipY) / 2 + 0.5, 5.4, (hipY - shY) / 2 + 1.2, SH);
    poly(b, [[15.2, hipY - 4.5], [24.8, hipY - 4.5], [25, hipY + 1.5], [15, hipY + 1.5]], OV);
    poly(b, [[16.4, shY + 0.5], [17.6, shY + 0.5], [23.6, hipY - 4.5], [22.4, hipY - 4.5]], OV); poly(b, [[22.4, shY + 0.5], [23.6, shY + 0.5], [17.6, hipY - 4.5], [16.4, hipY - 4.5]], OV); // 背带交叉
    for (let k = 0; k < 7; k++) { const y = shY + k * 1.7; for (const s of [-1, 1]) poly(b, [[20 + s * 1.5, y - 1.2], [20 + s * (4.6 + (k % 2) * 0.8), y + 0.7], [20 + s * 1.5, y + 1.6]], k % 2 ? C.spine : tone(C.spine, -0.1)); } // 背上的刺
    spikes(b, 20, hy - 0.4, 7.4, 7, C.spine, Math.PI * 0.75, Math.PI * 2.25, 13); ell(b, 20, hy - 0.4, 7, 6.8, C.spine);
    for (const s of [-1, 1]) ell(b, 20 + s * 4.6, hy - 4.6, 1.5, 1.4, C.base);
    volume(b); outlineSel(b);
    for (let i = 0; i < 10; i++) b.set(Math.round(16 + (i * 37) % 9), Math.round(hy - 4 + ((i * 53) % 9)), C.tip || C.light);
    _hcache.set(key, b); if (_hcache.size > 300) _hcache.delete(_hcache.keys().next().value);
    return b;
  }
  function drawPet(p) {
    // 调色器只提供三种颜色。龟壳、鬃毛、羽尖等保留物种结构，不改 3D 共用的原调色板。
    const coat = pixelCoats.get(p.pal);
    if (coat) p = { ...p, pal: coat };
    // 笑眼、耳朵和尾巴跟着手势一起变化，不改写行为系统的原始状态。
    const responding = p.petting > 0 && !p.portrait && !p.back && !/sleep|held|fall/.test(p.anim) && !['dizzy','angry','sad'].includes(p.eyes);
    if (responding) {
      p = { ...p, eyes: p.petting > .23 ? 'happy' : 'sleepy', mouth: 'smile', blush: true,
        ears: p.petting > .38 ? 'relax' : 'up', wag: 7.5 };
    }
    // 浮岛里：刺猬站起来，像个小人儿（头像、图标还是原来的样子）
    if (HUMAN.has(p.species) && !p.portrait && !p.transform && !p.custom && PP.G && PP.G.isle) return drawHumanHedgehog(p);
    // 四条腿的动物走侧身模型（头像 / 图标仍用正脸）
    // 做好了 3D 体素版的动物（刺猬…）：直接用 3D（头像 / 图标也用它的正脸）。出错就退回 2D
    if (PP.VOX && PP.VOX.has(p.species) && !p.custom && !p.transform) { try { return PP.VOX.drawPet(p); } catch (e) { PP.oops && PP.oops(e, 'vox'); } }
    if (!p.portrait && PP.QUAD && PP.QUAD.draw && PP.QUAD.has(p.species)) return PP.QUAD.draw(p);
    // 新动作映射到第一版的姿势上
    let keyboard = false;
    if (p.rolling && p.species==='hedgehog') p={...p,anim:'curl'};
    else if (p.anim === 'type' || p.anim === 'roll') { keyboard = p.anim === 'type'; p = Object.assign({}, p, { anim: 'knead' }); }
    else if (p.anim === 'drink') p = Object.assign({}, p, { anim: 'eat', mouth: Math.floor((p.t || 0) * 6) % 2 ? 'tongue' : 'w' });
    else if (p.anim === 'think') p = Object.assign({}, p, { anim: 'groom', thinking: true });
    const X = PP.BEASTS && PP.BEASTS[p.species];
    const C = p.pal, f = p.facing >= 0 ? 1 : -1, sp = (X && X.as) || p.species, t = p.t || 0;
    const anim = p.anim || 'idle';
    // 默认：正面坐姿，大头
    let g = {
      hx: 16 + f * 0.6, hy: 12.5, hrx: 9, hry: 6.8,
      bx: 16 - f * 0.4, by: 22.6, brx: 6.4, bry: 5.6,
      pawY: 27, pawL: 0, pawR: 0, pawSpread: 3.2, paws: true, hind: false,
      ear: p.ears || 'up', wag: p.wag != null ? p.wag : 1.6, lie: false, tailMode: 'sit',
    };
    const breathe = Math.sin(t * 2.1) > 0.15 ? 0 : 0.5;
    switch (anim) {
      case 'idle': case 'sit':
        g.hy += breathe; g.by += breathe * 0.4;
        break;
      case 'walk': {
        const s = Math.floor(t * 7) % 4;
        g.pawL = s === 1 ? 1 : 0; g.pawR = s === 3 ? 1 : 0;
        g.hy += s % 2 ? 0.6 : 0; g.by += s % 2 ? 0.3 : 0; g.hx += f * 0.8; g.bx -= f * 0.4;
        g.wag = Math.max(g.wag, 3.5); g.tailMode = 'walk';
        break;
      }
      case 'run': {
        const s = Math.floor(t * 12) % 4;
        g.pawL = s < 2 ? 2 : 0; g.pawR = s >= 2 ? 2 : 0;
        g.hx += f * 2; g.hy += 1.5 + (s % 2) * 0.5; g.bx -= f * 1; g.brx += 1; g.bry -= 0.6; g.by += 0.6;
        if (g.ear === 'up') g.ear = 'back'; g.wag = 9; g.tailMode = 'walk';
        break;
      }
      case 'lie': case 'sleep': {
        g.lie = true;
        g.hx = 16 + f * 3.6; g.hy = 18.6 + breathe * 0.6; g.hry = 6.4;
        g.bx = 16 - f * 2.2; g.by = 24.2; g.brx = 9; g.bry = 4.4 + breathe * 0.3;
        g.paws = anim === 'lie'; g.pawY = 27; g.pawSpread = 2;
        if (anim === 'sleep' && g.ear === 'up') g.ear = 'relax';
        g.wag = anim === 'sleep' ? 0.3 : 1.2; g.tailMode = 'lie';
        break;
      }
      case 'eat': {
        const bob = Math.sin(t * 11) > 0 ? 1 : 0;
        g.hy = 16 + bob; g.hx = 16 + f * 2.4; g.by += 0.4;
        break;
      }
      case 'knead': {
        if (keyboard) {
          g.keys = keyPose(p);
          g.paws = false;
          g.hy += .6;
        } else {
          const s = Math.floor(t * 5) % 2;
          g.pawL = s ? 2 : 0; g.pawR = s ? 0 : 2; g.hy += 0.5;
        }
        break;
      }
      case 'jump':
        g.bry += 0.8; g.by -= 0.6; g.hy -= 0.8; g.pawY = 27; g.pawSpread = 2.4; g.ear = 'back';
        g.hind = true; g.tailMode = 'up';
        break;
      case 'fall':
        g.brx += 0.6; g.pawY = 25; g.pawSpread = 6; g.hind = true; g.tailMode = 'up';
        break;
      case 'land':
        g.hy += 2.4; g.by += 1.3; g.brx += 1.6; g.bry -= 1.1; g.pawSpread = 4.2; g.hrx += 0.6;
        break;
      case 'held': {
        // 被拎起来：像麻薯一样被拉长
        const st = p.stretch != null ? p.stretch : 0.5;
        const kick = p.struggle ? Math.floor(t * 10) % 2 : 0;
        g.hx = 16; g.hy = 9.5; g.hrx = 8.6 - st * 0.4;
        g.bx = 16; g.bry = 5.6 + st * 9; g.brx = 6 - st * 1.2; g.by = 13 + g.bry;
        g.pawY = Math.round(g.by + g.bry - 1); g.pawSpread = 2.6;
        g.extra = Math.max(0, Math.ceil(g.by + g.bry + 4 - 32)); // 拉得太长时画布往下加高
        g.pawL = kick ? -1 : 0; g.pawR = kick ? 0 : -1; g.hind = true;
        if (p.struggle) g.ear = 'back'; g.wag = p.struggle ? 9 : 1; g.tailMode = 'hang';
        break;
      }
      case 'poop': {
        const sh = Math.floor(t * 14) % 2;
        g.hy += 1.6; g.hx += sh * 0.5; g.by += 1; g.brx += 1;
        g.tailMode = 'up';
        break;
      }
      case 'crouch': {
        const w = Math.floor(t * 6) % 2;
        g.hy += 3; g.by += 1.2; g.bx += w ? 0.7 : -0.7; g.brx += 0.8; g.bry -= 0.4; g.pawSpread = 4.4;
        g.wag = 11; g.tailMode = 'up';
        break;
      }
      case 'stretch':
        g.hy += 4; g.hx += f * 3; g.bx -= f * 1.6; g.by -= 0.4; g.brx += 1.8; g.bry -= 0.8; g.pawSpread = 5; g.tailMode = 'up';
        break;
      case 'groom': {
        const s = p.thinking ? 0 : Math.floor(t * 4) % 2;
        g.pawL = 3 + s; g.hy += 0.6; g.hx -= f * 0.5;
        break;
      }
      case 'dance': {
        const s = Math.floor(t * 4) % 2;
        g.hx += s ? 1.2 : -1.2; g.hy += Math.floor(t * 8) % 2 ? 0 : 0.6; g.pawL = s * 2; g.pawR = (1 - s) * 2;
        g.wag = 6;
        break;
      }
      case 'look_up':
        g.hy -= 0.8;
        break;
    }
    if (p.squash) { g.by += p.squash; g.hy += p.squash * 1.4; g.brx += p.squash; g.hrx += p.squash * 0.4; }
    // 果冻弹簧：整体以脚底为锚点压扁/拉长，头比身体晃得更多
    const J = p.jelly;
    if (J && anim !== 'held' && !keyboard) {
      const G0 = 29.5, sy = J.sy || 1, sx = J.sx || 1, sk = J.skew || 0;
      const ty = (y) => G0 - (G0 - y) * sy;
      g.hy = ty(g.hy); g.by = ty(g.by); g.hry *= sy; g.bry *= sy; g.hrx *= sx; g.brx *= sx;
      g.hx += sk * 0.9; g.bx += sk * 0.35;
      g.jsy = sy; g.jsx = sx; g.jsk = sk;
    }
    if (J) g.sway = (J.sway || 0) * 0.8;
    const custom = CUSTOM.has(sp) || !!(X && X.custom);
    if (custom && anim === 'held') g.extra = Math.ceil((p.stretch || 0.5) * 9);
    // 桌面上长尾、牛角、鬃毛和翼尖可以越过角色格。浮岛的旧体素接口仍用原尺寸。
    const side = PP.G?.isle ? 0 : 4;
    const b = new Buf(W, H + (g.extra || 0) + (side && anim === 'held' ? 3 : 0), PAD, side);
    if (sp === 'rabbit') { g.hy += anim === 'held' ? 3.5 : 2; }
    if (sp === 'capybara') { g.hrx += 0.2; g.hry += 1.6; g.hy += 1.6; g.brx += 1.4; g.bry += 0.4; }
    if (sp === 'pig') { g.hrx += 0.4; g.hy += 0.6; g.brx += 0.8; } // 兔子耳朵长，头放低一点免得被裁掉
    // 四条腿的动物：走路 / 跑 / （大型动物）站着时，身子横过来、四只小短腿着地；头和脸还是原来的 Q 版大头
    const STAND_WALK = PP.SPR.STAND_WALK, STAND_IDLE = PP.SPR.STAND_IDLE;
    if (!p.portrait && !custom && STAND_WALK.has(p.species) && (anim === 'walk' || anim === 'run' || ((anim === 'idle' || anim === 'look_up' || anim === 'eat') && STAND_IDLE.has(p.species)))) {
      const run = anim === 'run', s4 = Math.floor(t * (run ? 12 : 7)) % 4;
      const bob = anim === 'walk' ? (s4 % 2 ? 0.5 : 0) : run ? (s4 % 2 ? 1 : 0) : breathe * 0.4;
      g.stand = { run, s4 };
      g.bx = 16 - f * 2.6; g.by = 21.2 + bob * 0.5; g.brx = run ? 8.2 : 7.8; g.bry = run ? 4.2 : 4.6;
      g.hrx = 7.2; g.hry = 6; g.hx = 16 + f * 4; g.hy = (run ? 15.6 : 14.4) + bob;
      if (anim === "eat") { g.hx = 16 + f * 4; g.hy = 18.6 + (Math.sin(t * 11) > 0 ? 0.8 : 0); }
      if (anim === 'look_up') g.hy -= 0.8;
      g.paws = false; g.hind = false; g.tailMode = anim === 'idle' || anim === 'eat' ? 'sit' : 'walk';
      if (run && g.ear === 'up') g.ear = 'back';
    }
    g.f = f; g.t = t; g.anim = anim;
    if (X && X.geo) X.geo(g, p);

    if (sp === 'penguin') drawPenguin(b, p, g);
    else if (sp === 'hamster') drawHamster(b, p, g);
    else if (sp === 'frog') drawFrog(b, p, g);
    else if (sp === 'chick') drawChick(b, p, g);
    else if (sp === 'duck') drawDuck(b, p, g);
    else if (sp === 'hedgehog') drawHedgehog(b, p, g);
    else if (sp === 'turtle') drawTurtle(b, p, g);
    else if (sp === 'crab') drawCrab(b, p, g);
    else if (sp === 'octopus') drawOctopus(b, p, g);
    else if (X && X.custom) X.custom(b, p, g, HP);
    else {
      drawTail(b, sp, C, g); if (X && X.tail) X.tail(b, C, g, HP, p);
      if (sp === 'dragon') {
        const fly=['jump','fall','dance'].includes(anim)||p.struggle;
        const lift=fly ? Math.round(3.2*Math.sin(t*10)) : Math.round(.7*Math.sin(t*2.1));
        for (const d of [-1,1]) {
          const x=g.bx+d*(fly?14:g.lie?10:12), y=g.by-(fly?10:g.lie?5:8)+lift;
          poly(b,[[g.bx+d*4,g.by-4],[x,y],[x-d*.8,y+7],[x-d*3,y+6],
            [x-d*3,g.by+1],[g.bx+d*4,g.by+1]],C.dark);
          poly(b,[[g.bx+d*6,g.by-3],[x-d,y+2],[x-d*1.6,y+5],[x-d*3,y+4]],C.inner);
          b.set(x-d,y+1,C.light);
        }
      }
      if (X && X.ears) X.ears(b, C, g, HP, p); else drawEars(b, sp, C, g, p);
      if (X && X.back) X.back(b, C, g, HP, p);
      if (g.stand) drawLegs(b, C, g, false);
      ell(b, g.bx, g.by, g.brx, g.bry, C.base);
      if (g.stand) drawLegs(b, C, g, true);
      if (X && X.body) X.body(b, C, g, HP, p);
      // 后脚（跳跃/悬空时）
      if (g.hind) {
        rect(b, Math.round(g.bx - g.pawSpread - 1.5), g.pawY + 1 - g.pawL, 3, 2, C.paw);
        rect(b, Math.round(g.bx + g.pawSpread - 1.5), g.pawY + 1 - g.pawR, 3, 2, C.paw);
      }
      // 头
      if (X && X.behindHead) X.behindHead(b, C, g, HP, p);
      ell(b, g.hx, g.hy, g.hrx, g.hry, C.base);
      if (X && X.head) X.head(b, C, g, HP, p);
      if (sp === 'fox') {
        // 狐狸蓬松的腮毛
        poly(b, [[g.hx - g.hrx + 0.5, g.hy - 0.5], [g.hx - g.hrx - 1.8, g.hy + 3.5], [g.hx - g.hrx + 3, g.hy + 4.5]], C.light);
        poly(b, [[g.hx + g.hrx - 0.5, g.hy - 0.5], [g.hx + g.hrx + 1.8, g.hy + 3.5], [g.hx + g.hrx - 3, g.hy + 4.5]], C.light);
      }
      // 胡须放在内描边之后，避免四条细线各自膨胀成粗黑条。
    }

    volume(b);
    outlineSel(b);

    // ===== 轮廓内的细节 =====
    if (!custom) {
      drawCoat(b, sp, C, g); if (X && X.coat) X.coat(b, C, g, HP, p);
      if (!p.back && !g.lie) {
        const shine=tint(C.base,.44,1),soft=tint(C.base,.24,1);
        // 顺着头顶曲线的两撮短毛。保留额纹、斑点与角根的颜色。
        const stripe = (x,y,col) => {x=Math.round(x);y=Math.round(y);if(b.get(x,y)===C.base)b.set(x,y,col);};
        for (const [x,y] of [[-4,2],[-3,2],[-3,1],[-2,1],[2,2],[3,2]]) stripe(g.hx+x,g.hy-g.hry+y,x<0?shine:soft);
        const under=Math.round(g.hy+g.hry);
        for(let dx=-3;dx<=3;dx++) {
          const x=Math.round(g.hx)+dx,y=under-(Math.abs(dx)===3?1:0);
          const c=b.get(x,y);
          if(c===C.base||c===C.light)b.set(x,y,tint(c,.22,0));
        }
        if (!g.stand && ['cat','dog','rabbit','fox'].includes(sp)) {
          const bib=C.light||C.base;
          for(const dx of [-2,0,2]) {
            const y=under+1+(dx===0?1:0);
            b.setOn(g.bx+dx,y,bib); b.setOn(g.bx+dx,y+1,tint(bib,.16,0));
          }
        }
      }
      // 前爪
      if (g.paws && !g.hind) {
        const py = g.pawY;
        const pc = sp === 'fox' ? C.socks : C.paw;
        const xl = Math.round(g.bx - g.pawSpread - 1.5), xr = Math.round(g.bx + g.pawSpread - 1.5);
        rect(b, xl, py - g.pawL, 3, 2, pc); rect(b, xr, py - g.pawR, 3, 2, pc);
        if(pc)for(const [x,y] of [[xl,py-g.pawL],[xr,py-g.pawR]]) {
          b.set(x,y,tint(pc,.45,1)); b.set(x+1,y+1,tint(pc,.36,0));
        }
        // 爪子之间的分隔线
        b.set(xl + 3, py + 1, K); b.set(xr - 1, py + 1, K);
        b.set(xl - 1, py - g.pawL, K); b.set(xl - 1, py + 1 - g.pawL, K); b.set(xr + 3, py - g.pawR, K); b.set(xr + 3, py + 1 - g.pawR, K);
        rect(b, xl, py + 2 - g.pawL, 3, 1, K); rect(b, xr, py + 2 - g.pawR, 3, 1, K);
        if (g.pawL > 0) rect(b, xl, py - g.pawL - 1, 3, 1, K);
        if (g.pawR > 0) rect(b, xr, py - g.pawR - 1, 3, 1, K);
      }
    }

    // 每只眼睛的中心在这帧绘制时确定。配饰和抚摸共用这个位置，低头和转身也能跟上。
    b.eyes = [];
    b.tallEyes = !g.stand && !g.lie && ['cat','dog','fox','rabbit','hamster','penguin','dragon','otter','meerkat','monkey'].includes(sp);
    /* 第三人称从背后看：不画脸（眼睛、鼻子、嘴），后脑勺上加一点暗色，看着就是背影 */
    if (p.back && !p.portrait) { for (let y = Math.round(g.hy + 1); y <= Math.round(g.hy + g.hry - 1); y++) for (let x = Math.round(g.hx - g.hrx + 2); x <= Math.round(g.hx + g.hrx - 2); x++) { const c = b.get ? b.get(x, y) : null; if (c && c !== K) b.set(x, y, tone(C.base, -0.08)); }
      for (let y = Math.round(g.by - g.bry + 1); y <= Math.round(g.by + g.bry - 1); y++) for (let x = Math.round(g.bx - g.brx + 1); x <= Math.round(g.bx + g.brx - 1); x++) { if (((x - g.bx) / g.brx) ** 2 + ((y - g.by) / g.bry) ** 2 > 0.8) continue; const c = b.get(x, y); if (c && c !== K) b.set(x, y, tone(C.base, -0.04)); } }
    else if (!(X && X.face && X.face(b, p, g, HP))) drawFace(b, p, g, X);
    if (b.eyes.length) {
      const a = b.eyes[0], z = b.eyes[1] || a;
      b.head = [(a[0] + z[0]) / 2 + .5, a[1] + .5];
    }
    if ((sp === 'cat' || sp === 'fox') && !p.back) drawWhiskers(b,g,tint(C.dark || C.base,.48,0));
    const q = p.__geo;
    if (p.hat && !q?.curl) {
      const hatX = q?.hatX ?? g.hx, hatY = q?.hatY ?? g.hy - g.hry + 6.5;
      const eyeY = b.eyes[0]?.[1];
      // 最宽的帽檐在锚点上方四格，脸部上缘另留一格给抬眼。
      const anchor = eyeY == null ? hatY : Math.min(hatY, eyeY);
      drawHat(b, p.hat, hatX, anchor, f);
    }

    // 过热逐渐染暖毛色。眼白、瞳孔、冷色反光和键盘的颜色不随之变红。
    if (p.heat > 0.05) {
      const k = Math.min(1, Math.round(p.heat * 12)/12) * 0.35;
      for (let i = 0; i < b.d.length; i++) {
        const v = b.d[i]; if (!v || v === OUT || v === WHITE || v === PUPIL || v === GLINT || v === '#2a2026') continue;
        const n = parseInt(v.slice(1), 16);
        const r = Math.round((n >> 16) * (1 - k) + 255 * k), gg = Math.round(((n >> 8) & 255) * (1 - k) + 80 * k), bb = Math.round((n & 255) * (1 - k) + 70 * k);
        b.d[i] = '#' + [r, gg, bb].map((x) => x.toString(16).padStart(2, '0')).join('');
      }
    }

    if (keyboard) drawKeyboard(b,p,g);
    if (responding && p.petting > .08) {
      const x=f>0?4:27, y=Math.round(1+5*p.petting);
      rect(b,x-2,y,2,1,'#dc426a'); rect(b,x+1,y,2,1,'#dc426a');
      rect(b,x-2,y+1,5,1,'#ff7890'); rect(b,x-1,y+2,3,1,'#ef547f');
      b.set(x,y+3,'#bc3658'); b.set(x-1,y+1,'#ffdfcc');
    }
    // 白色外描边：贴纸感，任何壁纸上都清楚
    sceneRim(b, p);

    let out = b;
    if (p.transform === 'flipV') out = shift(flipV(b), 0, -2);
    else if (p.transform === 'rotR') out = shift(rot90(b, 1), 0, 4);
    else if (p.transform === 'rotL') out = shift(rot90(b, -1), 0, 4);
    else if (p.transform === 'buried') out = buried(flipV(b));
    return out;
  }

  // 同一个节拍驱动肩、手、键盘与弹出的字母。键盘正对玩家，左右不随身体镜像。
  const keysBySpecies = {
    hoof: ['pig','cow','yak','alpaca','sheep','deer','antelope','zebra','hippo','camel'],
    wing: ['chick','duck','parrot','seagull','albatross'],
    flipper: ['penguin','seal','turtle','shark'],
    small: ['hamster','marmot','hedgehog','porcupine','meerkat','monkey','otter'],
    claw: ['crab'], arm: ['octopus'], web: ['frog'], snout: ['gardeneel'], fold: ['bat'],
  };
  const keyStyles = new Map(Object.entries(keysBySpecies).flatMap(([style,names]) => names.map(name=>[name,style])));
  function keyPose(p) {
    const phase = p.keyPhase ?? 0, side = phase < 2 ? -1 : 1;
    const down = !!(phase & 1), age = p.keyAge ?? (down ? 0 : 220);
    // 压到底 → 松开弹高一格 → 两爪悬着等下一拍。手不再自行循环敲击。
    const y = down ? 28 : age < 166 ? 25 : 26;
    return {style:keyStyles.get(p.species)||'paw',side,down,y,x:side < 0 ? 11 : 20};
  }
  // 每行五格，原点是接触键面的末端。前臂和手掌分开，抬手时露出键盘后缘。
  const handPixels = {
    paw:    ['.hff.','khffk','kfpfk','.kkk.'],
    small:  ['.hhf.','khfpk','.kkk.'],
    hoof:   ['kfffk','khffk','kpspk','kk.kk'],
    web:    ['.khk.','.kfk.','kfffk','pfpfp'],
    claw:   ['khff.','kffsk','kfkfk','.k.k.'],
    arm:    ['.khk.','.kfpk','..ksk','...k.'],
    wing:   ['khffk','.kfhk','..ksk','...k.'],
    flipper:['khffk','.kfsk','..kfk','...k.'],
    fold:   ['khsfk','.kshk','..kfk','...k.'],
  };
  function keyHand(b, p, g, d, x, y) {
    const {style} = g.keys, C = p.pal;
    const fan = style === 'wing' || style === 'flipper' || style === 'fold';
    const shell = style === 'claw', arm = style === 'arm', hoof = style === 'hoof';
    const fur = fan ? C.wing || (['seal','shark','albatross','seagull'].includes(p.species) ? C.dark : C.base) : C.base;
    const end = hoof ? C.paw : fan || shell || arm || style === 'web' ? fur : C.socks || C.paw || C.base;
    // 黑毛和深色翅膀借键盘的暖光提亮一点，手指不会融进深色边框。
    const tip = lidColor(end)===K ? end : tint(end,.21,1);
    const colors = {
      k: '#362535', f: tip, s: tint(tip,hoof ? .5 : .28,0), h: tint(tip,.52,1),
      p: hoof ? tint(tip,.14,1) : style==='web' ? tint(tip,.65,1) : arm ? C.light : tint(tip,.17,0),
    };
    const rows = handPixels[style];
    // 朝外的翅根、蟹肘与章鱼腕向里弯，猫爪和蹄子从肩下向前伸。
    const span = shell ? 9 : fan ? (p.species === 'bat' ? 7 : 8) : arm ? 6 : style==='small' ? 4 : 6;
    const shoulder = 15.5 + d*span;
    const start = fan ? (p.species === 'shark' ? 18 : 21) : shell ? 19 : style==='paw'||hoof ? 21 : 22;
    const join = y - rows.length + 2;
    const edge=tint(fur,.44,0), rim=tint(fur,.3,1);
    for (let j=start;j<=join;j++) {
      const u = (j-start)/Math.max(1,join-start);
      const wrist = fan||shell||arm ? x+d : x;
      const m = Math.round(shoulder+(wrist-shoulder)*u + (fan||shell||arm ? d*Math.sin(Math.PI*u) : 0));
      const narrow = arm || style==='web' || style==='small';
      rect(b,m-1,j,3,1,fur);
      b.set(m-d,j,edge); b.set(m+d,j,rim);
      if (!narrow) {
        b.set(m+2*d,j,j===start ? edge : colors.k);
        b.set(m-2*d,j,edge);
      }
      if (arm && (j&1)) b.set(m,j,C.light);
    }
    const center = shell || fan || arm ? 1 : 0;
    for(let j=0;j<rows.length;j++) for (let i=0;i<5;i++) {
      const color = colors[rows[j][i]];
      if (color) b.set(x - d*(i-2-center), y-rows.length+j+1, color);
    }
  }
  function drawKeyboard(b,p,g) {
    const {style,x,side,down,y}=g.keys;
    const ink='#3a2738', tray='#83697d', pearl='#fff5de', bevel='#d6bdb2';
    const peach='#f88f55', mint='#42c4b3';
    rect(b,5,26,22,5,ink); rect(b,4,27,24,3,ink);
    rect(b,5,27,22,3,tray);
    for (let i=0;i<8;i++) {
      const k=5+i*3, active=down && k===x;
      rect(b,k,active?28:27,2,1,active ? (side<0?peach:mint) : i===2 ? '#ffd1a8' : i===5 ? '#a7e7d5' : pearl);
      rect(b,k,active?29:28,2,1,active ? '#fff5b7' : bevel);
    }
    rect(b,14,29,4,1,'#f1dcc5');
    if (style !== 'snout') {
      for (const d of [-1,1]) {
        const contact=down && d===side;
        const reach=(d<0?11:20)-(contact?0:d);
        keyHand(b,p,g,d,reach,d===side ? y : down ? 25 : 26);
      }
    } else if (down) {
      // 花园鳗用吻端轻点。头跟着键位弯下去，没有悬空的爪子。
      b.set(x,26,p.pal.base); b.set(x,27,p.pal.nose);
    }
    if (down) {
      rect(b,x-1,29,4,2,side<0?peach:mint);
      rect(b,x,29,2,1,'#fff7a8');
    }
  }

  // 横身站姿的四条小短腿：远处两条颜色深一点，近处两条正常色；走路时对角两条轮流抬起
  function drawLegs(b, C, g, near) {
    const { bx, by, brx, bry, f } = g, { run, s4 } = g.stand;
    const top = Math.round(by + bry - 2.5), foot = 29;
    const xs = near ? [bx - f * (brx - 3), bx + f * (brx - 3.4)] : [bx - f * (brx - 4.8), bx + f * (brx - 1.6)];
    xs.forEach((x, i) => {
      const pair = (i + (near ? 0 : 1)) % 2; // 对角步态
      let lift = 0, dx = 0;
      if (g.anim === 'walk') { if ((s4 === 1 && pair === 0) || (s4 === 3 && pair === 1)) { lift = 1; dx = f * 0.6; } }
      else if (run) { const ph = (s4 + pair * 2) % 4; lift = ph === 1 ? 2 : ph === 2 ? 1 : 0; dx = (ph < 2 ? 1 : -1) * f * (i ? 1 : -1) * 0.8; }
      const lx = Math.round(x + dx - 1.5), h = Math.max(2, foot - lift - top);
      rect(b, lx, top, 3, h, near ? C.base : (C.dark || C.base));
      rect(b, lx, top + h - 1, 3, 1, C.paw || C.dark);
    });
  }

  // 精修：给身体和头加体积——朝上的一圈受光、朝下的一圈背光（左上来光）
  const VOLC = new Map();
  function tint(hex, k, t) { const key = hex + k + t; let v = VOLC.get(key); if (v) return v; const n = parseInt(hex.slice(1, 7), 16), r = n >> 16, g = (n >> 8) & 255, bl = n & 255; const T = t ? [255, 248, 228] : [58, 36, 70]; v = '#' + [r, g, bl].map((c, i) => Math.round(c + (T[i] - c) * k).toString(16).padStart(2, '0')).join(''); VOLC.set(key, v); return v; }
  function volume(b) {
    const w = b.w, h = b.h, src = b.d.slice();
    const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? null : src[y * w + x]);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const v = src[y * w + x]; if (!v || v[0] !== '#' || v.length !== 7) continue;
      const up = at(x, y - 1), dn = at(x, y + 1), up2 = at(x, y - 2), lf = at(x - 1, y);
      let o = v;
      const rt=at(x+1,y);
      if (!up || (!lf && !up2)) o = tint(v, 0.34, 1);
      else if (!up2 || !lf) o = tint(v, 0.16, 1);
      if (!dn || (!rt && !at(x,y+2))) o = tint(o, 0.30, 0);
      else if (!rt || !at(x, y + 2)) o = tint(o, 0.15, 0);
      else if (!at(x+2,y+2)) o = tint(o, 0.08, 0);
      b.d[y * w + x] = o;
    }
  }

  function drawWhiskers(b, g, col) {
    const y = Math.round(g.hy + 2.7);
    for (const s of [-1,1]) {
      const x=Math.round(g.hx+s*(g.hrx-.7));
      for(let i=0;i<3;i++)b.set(x+i*s,y,col);
      b.set(x-s,y+2,col); b.set(x,y+2,col); b.set(x+s,y+3,col);
    }
  }

  function drawCoat(b, sp, C, g) {
    const { hx, hy, hrx, hry, bx, by, brx, bry, f } = g;
    const pat = C.pattern || 'solid';
    const fx = hx + f * 0.8;
    if (sp === 'cat') {
      if (pat === 'tabby' || pat === 'mackerel') {
        const d = C.dark;
        // 额头 M 纹
        const top = Math.round(hy - hry + 1.2);
        b.setOn(fx - 2, top, d); b.setOn(fx - 2, top + 1, d);
        b.setOn(fx, top, d); b.setOn(fx, top + 1, d); b.setOn(fx, top + 2, d);
        b.setOn(fx + 2, top, d); b.setOn(fx + 2, top + 1, d);
        // 脸颊横纹
        for (const s of [-1, 1]) {
          const cx = Math.round(hx + s * (hrx - 1.2));
          b.setOn(cx, hy + 0.5, d); b.setOn(cx - s, hy + 0.5, d);
          b.setOn(cx, hy - 1.5, d);
        }
        // 身体横纹
        if (!g.lie) {
          for (let k = 0; k < 3; k++) {
            const yy = Math.round(by - bry + 2.2 + k * 2.2);
            for (const s of [-1, 1]) {
              const ex = Math.round(bx + s * (brx - 0.6));
              b.setOn(ex, yy, d); b.setOn(ex - s, yy, d); if (k === 1) b.setOn(ex - 2 * s, yy, d);
            }
          }
        } else {
          for (let k = -3; k <= 3; k += 2) { const xx = Math.round(bx + k * 1.6); b.setOn(xx, by - bry + 1, d); b.setOn(xx, by - bry + 2, d); }
        }
        if (pat === 'mackerel') {
          // 白围兜 + 白嘴套
          poly(b, [[fx - 3.6, hy + 2.6], [fx + 3.6, hy + 2.6], [fx, hy + 9]], C.light, true);
          ell(b, fx, hy + 3.4, 3.4, 2.1, C.light, true);
          ell(b, bx + f * 0.4, by + 1, brx - 3, bry - 2.2, C.light, true);
        } else {
          ell(b, fx, hy + 3.4, 3.2, 2, C.light, true);
          ell(b, bx + f * 0.4, by + 1.4, brx - 3.4, bry - 2.6, C.light, true);
        }
      } else if (pat === 'point') {
        // 暹罗：脸部重点色
        ell(b, fx, hy + 1.6, 4.6, 3.8, '#a38170', true);
        ell(b, fx, hy + 2.2, 3.4, 2.8, C.dark, true);
      } else if (pat === 'tux') {
        poly(b, [[fx - 2.2, hy - 3], [fx + 2.2, hy - 3], [fx + 4.2, hy + 6], [fx - 4.2, hy + 6]], C.light, true);
        ell(b, bx + f * 0.4, by + 0.6, brx - 2.6, bry - 1.4, C.light, true);
      } else if (pat === 'solid') {
        ell(b, bx + f * 0.4, by + 1.4, brx - 3.4, bry - 2.6, C.light, true);
      }
    } else if (sp === 'dog') {
      if (pat === 'urajiro') {
        // 柴犬的“里白”：白脸颊、白嘴套、白胸
        ell(b, fx - 3.6, hy + 2.6, 3, 2.2, C.light, true);
        ell(b, fx + 3.6, hy + 2.6, 3, 2.2, C.light, true);
        ell(b, fx, hy + 3.2, 3.2, 2.4, C.light, true);
        if (C.brows) { b.setOn(fx - 4, hy - 3.2, C.brows); b.setOn(fx - 3, hy - 3.2, C.brows); b.setOn(fx + 3, hy - 3.2, C.brows); b.setOn(fx + 4, hy - 3.2, C.brows); }
      } else ell(b, fx, hy + 3.2, 3.2, 2.2, C.light, true);
      ell(b, bx + f * 0.4, by + 0.8, brx - 2.6, bry - 1.6, C.light, true);
    } else if (sp === 'fox') {
      poly(b, [[fx - 5, hy + 0.5], [fx + 5, hy + 0.5], [fx + 1.5, hy + 6.5], [fx - 1.5, hy + 6.5]], C.light, true);
      ell(b, bx + f * 0.4, by + 0.4, brx - 3, bry - 1.4, C.light, true);
    } else if (sp === 'rabbit') {
      if (pat === 'dutch') {
        poly(b, [[fx - 1.2, hy - 6], [fx + 1.2, hy - 6], [fx + 4, hy + 7], [fx - 4, hy + 7]], C.light, true);
        ell(b, bx, by + 0.4, brx + 1, bry - 1.6, C.light, true);
        ell(b, bx, by + 2.4, brx + 1, 2.6, C.light, true);
      } else if (pat === 'bib') {
        ell(b, fx, hy + 3, 3.4, 2.4, C.light, true);
        ell(b, bx + f * 0.4, by + 1, brx - 2.8, bry - 1.8, C.light, true);
      } else {
        ell(b, bx + f * 0.4, by + 1.4, brx - 3.4, bry - 2.6, C.light, true);
      }
    } else if (sp === 'pig') {
      ell(b, bx + f * 0.4, by + 1.2, brx - 3, bry - 2.2, C.light, true);
      if (pat === 'spots') { ell(b, hx - 4.5, hy - 3, 2.4, 2, C.dark, true); ell(b, bx + 3, by - 1.5, 2.4, 1.8, C.dark, true); ell(b, bx - 4, by + 1, 1.6, 1.4, C.dark, true); }
    } else if (sp === 'capybara') {
      ell(b, bx + f * 0.4, by + 2, brx - 3, bry - 3, C.light, true);
    } else if (sp === 'dragon') {
      ell(b, bx + f * 0.4, by + 0.8, brx - 2.6, bry - 1.4, C.light, true);
      for (let i = -1; i <= 2; i++) b.setOn(bx + f * 0.4 - 2, by - 1 + i * 1.6, C.dark), b.setOn(bx + f * 0.4 + 2, by - 1 + i * 1.6, C.dark);
    }
  }

  function buried(b) {
    const o = shift(b, 0, 13);
    for (let y = 29; y < o.h-o.ty; y++) for (let x = -o.inset; x < o.w-o.inset; x++) o.set(x, y, null);
    return o;
  }

  function drawTail(b, sp, C, g) {
    const { f, t, bx, by, brx, bry, tailMode } = g;
    const side = -f;
    const w = Math.sin(t * g.wag) + (g.sway || 0);
    const tc = C.pattern === 'point' ? C.dark : C.base;
    if (sp === 'cat') {
      if (tailMode === 'lie') { ell(b, bx + side * 4, by + 3.2, 7.5, 1.4, tc); ell(b, bx - side * 3.5, by + 3.4, 2.5, 1.3, tc); return; }
      if (tailMode === 'hang') { rect(b, Math.round(bx + side * 1.5 + w), Math.round(by + bry - 1), 2, 6, tc); return; }
      if (tailMode === 'up') {
        rect(b, Math.round(bx + side * (brx - 1)), Math.round(by - 3), 2, 5, tc);
        rect(b, Math.round(bx + side * (brx) + w), Math.round(by - 9), 2, 7, tc);
        return;
      }
      // 坐着：尾巴沿地面绕到身侧再翘起来（Comnyang 的经典姿势）
      const x0 = bx + side * (brx - 1.5);
      const gy = by + bry - 1.2;
      const sw = Math.round(w * 0.7);
      ell(b, x0 + side * 2.4, gy, 3.6, 1.3, tc);                 // 贴地的一段
      rect(b, Math.round(x0 + side * 5.2) - 1, Math.round(gy - 4), 2, 4, tc); // 向上翘
      rect(b, Math.round(x0 + side * 5.2) - 1 - side + sw * side, Math.round(gy - 5), 2, 2, tc); // 尾尖往里卷
      if (C.pattern === 'tabby' || C.pattern === 'mackerel') {
        b.set(x0 + side * 2.4, gy - 1, C.dark); b.set(x0 + side * 2.4, gy, C.dark);
        rect(b, Math.round(x0 + side * 5.2) - 1, Math.round(gy - 3), 2, 1, C.dark);
      }
    } else if (sp === 'dog') {
      const tx = bx + side * (brx - 0.5);
      const cx=tx+side*(2.1+w*.6),cy=by-2.8+w*.9;
      ell(b,tx+side,by,2.7,2.6,C.base); ell(b,cx,cy,3.5,3.6,C.base);
      ell(b,cx,cy+.15,2.2,2.3,C.light); ell(b,cx+side*.7,cy+.65,1.55,1.4,C.dark);
      b.set(cx,cy+1,C.base);
    } else if (sp === 'rabbit') {
      ell(b, bx + side * (brx - 0.2), by + bry - 2.4, 2.3, 2.1, C.light);
    } else if (sp === 'pig') {
      const tx = Math.round(bx + side * (brx + 0.4)), ty = Math.round(by - 1 + (w > 0.3 ? -1 : 0));
      b.set(tx, ty, C.base); b.set(tx + side, ty, C.base); b.set(tx + side, ty - 1, C.base); b.set(tx, ty - 2, C.base); b.set(tx + side * 2, ty - 1, C.base);
    } else if (sp === 'fox') {
      if (tailMode === 'lie') { ell(b, bx + side * 3, by + 2.6, 8.5, 2.4, C.base); ell(b, bx - side * 5.5, by + 2.6, 2, 1.8, C.light); return; }
      if (tailMode === 'hang') { ell(b, bx + side * 2 + w, by + bry + 1, 2.6, 4, C.base); ell(b, bx + side * 2 + w, by + bry + 4, 1.6, 1.4, C.light); return; }
      const tx = bx + side * (brx + 1.2), tip = tx + w * .8;
      ell(b, tx + w * 0.7, by - 2.4, 3.6, 5.8, C.base);
      ell(b, tip, by - 7.2, 2.4, 1.9, C.light);
      for (const s of [-1,1]) {
        b.setOn(tip+s,by-5.7,C.light);b.setOn(tip+s,by-4.8,C.light);
      }
      b.setOn(tip+side*2,by-3,tint(C.base,.38,1));
      b.setOn(tip+side,by-2,tint(C.base,.25,1));
    } else if (sp === 'dragon') {
      const tx = bx + side * (brx - 1);
      poly(b, [[tx, by - 1], [tx + side * 6, by + 2 + w * 0.6], [tx, by + 3.5]], C.base);
      poly(b, [[tx + side * 5, by + 1 + w * 0.6], [tx + side * 8, by - 1 + w], [tx + side * 7, by + 3 + w * 0.6]], C.inner);
    }
  }

  function drawEars(b, sp, C, g, p) {
    const { hx, hy, hrx, t, f } = g;
    const mode = g.ear;
    // 耳尖先听到动静，随后放松。每一轮只动一下，避免原来连续十多次颤耳。
    const pulse = (t + (f > 0 ? .75 : 0)) % 7.8;
    const twitch = !g.lie && pulse > .12 && pulse < .34 ? 1 : 0;
    const down = mode === 'down', back = mode === 'back', relax = mode === 'relax';
    const ec = C.pattern === 'point' ? C.dark : C.base;
    if (sp === 'cat' || sp === 'fox' || sp === 'dog') {
      const big = sp === 'fox' ? 2.6 : sp === 'dog' ? 0.2 : 0;
      const narrow = sp === 'dog' ? 0.8 : 0;
      const tipY = hy - 10.6 - big + (down ? 4.5 : back ? 2.2 : relax ? 1.2 : 0);
      const spread = down ? 3.5 : back ? 2 : 0;
      const L = [[hx - hrx + 0.4, hy - 1.8], [hx - hrx + 2.2 - spread + narrow, tipY + twitch], [hx - 2.2 + narrow, hy - 5.8]];
      const R = [[hx + hrx - 0.4, hy - 1.8], [hx + hrx - 2.2 + spread - narrow, tipY], [hx + 2.2 - narrow, hy - 5.8]];
      poly(b, L, ec); poly(b, R, ec);
      const il = [[hx - hrx + 2.6, hy - 4.4], [hx - hrx + 2.6 - spread + narrow, tipY + 2.6 + twitch], [hx - 3.8, hy - 5.6]];
      const ir = [[hx + hrx - 2.6, hy - 4.4], [hx + hrx - 2.6 + spread - narrow, tipY + 2.6], [hx + 3.8, hy - 5.6]];
      poly(b, il, C.inner); poly(b, ir, C.inner);
      if (sp === 'fox') {
        rect(b, Math.round(hx - hrx + 2.2 - spread) - 1, Math.round(tipY + twitch), 2, 2, C.socks, true);
        rect(b, Math.round(hx + hrx - 2.2 + spread) - 1, Math.round(tipY), 2, 2, C.socks, true);
      }
    } else if (sp === 'rabbit') {
      const ic = C.inner;
      if (relax || g.lie) {
        ell(b, hx - f * 7.5, hy - 3.6, 5.6, 1.9, C.base); ell(b, hx - f * 8, hy - 3.6, 3.8, 0.7, ic);
        ell(b, hx - f * 6.4, hy - 5.6, 5.0, 1.8, C.base);
        return;
      }
      if (down) {
        ell(b, hx - hrx + 0.5, hy - 1, 2, 5.2, C.base);
        ell(b, hx + hrx - 0.5, hy - 1, 2, 5.2, C.base);
        return;
      }
      const sway = Math.round(Math.sin(t * 1.3) * 0.6);
      const upright = p.lop ? -f : -1;
      ell(b, hx + upright*3.4, hy - 8.6 + twitch, 2.1, 4.9, C.base);
      ell(b, hx + upright*3.4, hy - 8.2 + twitch, 0.8, 3.5, ic);
      if (p.lop) {
        // 垂耳：挂在脑袋外侧（以前画在头后面被挡住了，看起来像只有一只耳朵）
        const side = f >= 0 ? 1 : -1;
        ell(b, hx + side * (hrx + 0.6), hy - 0.6, 2.1, 5.2, C.base);
        ell(b, hx + side * (hrx + 0.6), hy - 0.2, 0.8, 3.6, ic);
      } else {
        ell(b, hx + 3.4 + sway * (back ? 1 : 0.5), hy - 8.6 + (back ? 1 : 0), 2.1, 4.9, C.base);
        ell(b, hx + 3.4 + sway * 0.5, hy - 8.2, 0.8, 3.5, ic);
      }
    } else if (sp === 'pig') {
      const dn = down || relax ? 2 : 0;
      poly(b, [[hx - hrx + 1, hy - 3.6], [hx - hrx - 1.6, hy - 9.6 + dn + twitch], [hx - 2.6, hy - 6.2]], C.base);
      poly(b, [[hx + hrx - 1, hy - 3.6], [hx + hrx + 1.6, hy - 9.6 + dn], [hx + 2.6, hy - 6.2]], C.base);
      poly(b, [[hx - hrx + 2.2, hy - 4.6], [hx - hrx - 0.4, hy - 8 + dn + twitch], [hx - 3.6, hy - 5.8]], C.inner);
      poly(b, [[hx + hrx - 2.2, hy - 4.6], [hx + hrx + 0.4, hy - 8 + dn], [hx + 3.6, hy - 5.8]], C.inner);
    } else if (sp === 'capybara') {
      const ey0 = hy - g.hry + 1.2;
      ell(b, hx - hrx + 1.8, ey0 + twitch * 0.5, 1.6, 1.4, C.dark); ell(b, hx + hrx - 1.8, ey0, 1.6, 1.4, C.dark);
    } else if (sp === 'dragon') {
      poly(b, [[hx - 4.5, hy - 4.8], [hx - 6.2, hy - 10.2], [hx - 2.4, hy - 5.8]], C.light);
      poly(b, [[hx + 4.5, hy - 4.8], [hx + 6.2, hy - 10.2], [hx + 2.4, hy - 5.8]], C.light);
      ell(b, hx - hrx - 0.2, hy - 0.6, 1.6, 1.2, C.dark);
      ell(b, hx + hrx + 0.2, hy - 0.6, 1.6, 1.2, C.dark);
    }
  }

  function drawHamster(b, p, g) {
    const C = p.pal, f = g.f;
    const lie = g.anim === 'sleep' || g.anim === 'lie';
    const held = g.anim === 'held';
    let hx = 16 + f * 0.5;
    let bodyY = lie ? 23.5 : held ? 19 : 21.4, bodyRX = lie ? 10.4 : 9.6, bodyRY = lie ? 5.8 : held ? 8.6 : 7.6;
    let hy = lie ? 20 : held ? 11 : 14.2;
    const marmot=p.species==='marmot';
    // 土拨鼠直起上身放哨。含食时身体挨着地，头仍低过肩膀。
    if (marmot && !lie) {
      bodyY-=1.3; bodyRX-=2.3; bodyRY+=1.3;
      hy -= held ? .7 : g.anim==='eat' ? 1.2 : 3;
      if (g.anim==='idle' && g.t%9>6.5 && g.t%9<7.7) hy-=1;
    }
    if (held) { const st = p.stretch || 0.5; bodyRY += st * 4.5; bodyY += st * 4.5; }
    if (g.jsy) { const G0 = 29.5, T = (y) => G0 - (G0 - y) * g.jsy; bodyY = T(bodyY); hy = T(hy); bodyRY *= g.jsy; bodyRX *= g.jsx; hx += g.jsk * 0.8; }
    if (g.anim === 'walk' || g.anim === 'run') hy += Math.floor(g.t * 7) % 2 ? 0.5 : 0;
    if (g.anim === 'eat') hy += 1.4;
    hy += g.anim === 'idle' || g.anim === 'sit' ? (Math.sin(g.t * 2.1) > 0.15 ? 0 : 0.5) : 0;
    const er = marmot ? 1.7 : g.ear === 'down' || lie ? 1.6 : 2.4;
    const earY = hy - (marmot?3.7:5.2);
    for (const d of [-1,1]) ell(b,hx+d*6,earY,er,er,marmot?C.dark:C.base);
    if (marmot && !lie) {
      const x=16-f*(bodyRX+1), y=bodyY+bodyRY-2;
      ell(b,x,y,3.8,1.7,C.dark);
      ell(b,16,bodyY+3,bodyRX+.75,bodyRY-3,C.base);
    }
    ell(b, 16, bodyY, bodyRX, bodyRY, C.base);
    ell(b, hx, hy, marmot?7.6:8.4, 6.4, C.base);
    if (p.cheeks) {
      ell(b, hx - 7.2, hy + 2.4, 3, 2.6, C.base);
      ell(b, hx + 7.2, hy + 2.4, 3, 2.6, C.base);
    }
    if (!lie && !g.keys) {
      rect(b, 16 - 5, 27 - g.pawL, 3, 2, C.paw);
      rect(b, 16 + 3, 27 - g.pawR, 3, 2, C.paw);
    }
    for (const d of [-1,1]) ell(b,hx+d*6,earY,er-1,er-1,C.inner);
    p.__geo = { kind: 'hamster', hx, hy, bodyY, bodyRX, bodyRY, lie, marmot, hatX:hx, hatY:hy };
  }

  function drawPenguin(b, p, g) {
    const C = p.pal, f = g.f, t = g.t;
    const lie = g.anim === 'sleep' || g.anim === 'lie';
    const held = g.anim === 'held';
    let cy = lie ? 22.4 : held ? 17 : 18.6, ry = lie ? 7.6 : held ? 11.5 : 10.2, rx = lie ? 10 : 9;
    if (held) { const st = p.stretch || 0.5; ry += st * 4.5; cy += st * 4.5; }
    if (g.jsy) { const G0 = 29.5; cy = G0 - (G0 - cy) * g.jsy; ry *= g.jsy; rx *= g.jsx; }
    const flap = ['walk','run','dance','jump','fall'].includes(g.anim) || p.struggle ? .6+.6*Math.sin(t*9) : 0;
    const bob = g.anim === 'walk' ? Math.round(Math.sin(t * 7)) : 0; // 企鹅走路左右摇摆
    const cx = 16 + bob * 0.6;
    if (!g.keys) {
      poly(b, [[cx - rx + 1.4, cy - 2], [cx - rx - 2.4 - flap * 1.6, cy + 4.5 - flap * 3], [cx - rx + 2.4, cy + 3.6]], C.base);
      poly(b, [[cx + rx - 1.4, cy - 2], [cx + rx + 2.4 + flap * 1.6, cy + 4.5 - flap * 3], [cx + rx - 2.4, cy + 3.6]], C.base);
    }
    ell(b, cx, cy, rx, ry, C.base);
    if (!lie && !g.keys) {
      const fy = Math.min(28 + (g.extra || 0), Math.round(cy + ry - 1));
      rect(b, cx - 5, fy - (bob > 0 ? 1 : 0), 4, 2, C.paw);
      rect(b, cx + 1, fy - (bob < 0 ? 1 : 0), 4, 2, C.paw);
    }
    p.__geo = { kind: 'penguin', cx, cy, ry, rx, lie, f };
  }

  // 海龟：背着一个有花纹的龟壳，头和四只鳍从壳里伸出来；睡觉时头缩回去一半
  function drawTurtle(b, p, g) {
    const C = p.pal, f = g.f, t = g.t, anim = g.anim;
    const lie = anim === 'sleep' || anim === 'lie';
    const move = ['walk','run','jump','fall'].includes(anim);
    const paddle = move ? Math.sin(t*(anim==='run'?8:5)) : Math.sin(t*1.8)*.2;
    let [cy,ry,rx]=blobFit(g,p,lie?23.4:22,lie?5.4:6.2,11.2);
    if (g.keys) cy-=1.6;
    const cx=16+(g.jsk||0)*.4;
    // 后鳍贴着壳，前鳍左右交替划水。敲键盘时前鳍移到键盘上。
    for (const d of [-1,1]) {
      const x=cx+d*(rx-1), y=cy+ry-2.4, lift=Math.round(1.8*d*paddle);
      ell(b,x-2*d,y+2,2.6,1.6,C.paw);
      if (!g.keys) {
        ell(b,x,y-lift,3.6,2.2,C.base);
        ell(b,x+d*2,y-.3-lift,2,1.2,C.paw);
        b.setOn(x+d*2,y-1-lift,C.light);
      }
    }
    // 抬高龟背，头探在前缘下面，后方还能看见几块相接的盾片。
    const sy=cy-2.5;
    ell(b,cx,sy,rx,ry+2.6,C.rim);
    ell(b,cx,sy-.5,rx-1.2,ry+1.8,C.shell);
    for (const [x,y] of [[0,-5],[-5,-3.8],[5,-3.8],[-7.2,.4],[7.2,.4],[-5,4],[5,4]]) {
      const u=cx+x,v=sy+y;
      poly(b,[[u-2,v-1],[u,v-2],[u+2,v-1],[u+2,v+1],[u,v+2],[u-2,v+1]],C.shell2,true);
      b.setOn(u-1,v-1,C.rim);
    }
    const hx=cx+f*(lie ? .6 : 1.8), hy=lie?cy+1:g.keys?cy-3:cy-1.2+(anim==='eat'?1.3:Math.round(.6*paddle));
    const hr=lie?4.4:5.6;
    ell(b,hx,hy+.5,hr+1.6,hr+.6,'#49352d');
    ell(b,hx,hy,hr+.8,hr-.3,C.base);
    ell(b,hx,hy+2.5,4,1.9,C.light,true);
    g.hx=hx-f*.6; g.hy=hy-.2; g.hrx=hr; g.hry=hr-.6;
    p.__geo={kind:'turtle',hatX:hx,hatY:hy-hr+6.5};
  }
  // 螃蟹：扁扁宽宽的壳，一对眼睛举在小柄上，两只大钳子，横着走
  function drawCrab(b, p, g) {
    const C = p.pal, f = g.f, t = g.t, anim = g.anim;
    const lie = anim === 'sleep' || anim === 'lie';
    const scuttle=['walk','run','dance'].includes(anim);
    const snip=['eat','groom','dance'].includes(anim);
    let [cy,ry,rx] = blobFit(g,p,lie?23.6:21.6,lie?4.6:5.6,9.6);
    const cx=16+(g.jsk||0)*.4+(scuttle?Math.round(Math.sin(t*9)*.8):0);
    for(const d of [-1,1]) {
      // 三条腿交错迈步。最前面的钳子有深色内侧和两只浅色尖。
      for(let i=0;i<3;i++) {
        const x=Math.round(cx-.5)+d*(8-i*2);
        const reach=scuttle&&Math.sin(t*13+i+d)>0?1:0;
        const y=cy+ry-2+reach;
        b.set(x,y,C.paw); rect(b,x+d,y,1,2,C.paw); rect(b,x+d,y+1,1,lie?1:2-reach,C.dark);
      }
      if (!g.keys) {
        const x=Math.round(cx-.5)+d*11;
        const lift=snip?Math.sin(t*9+d*1.4):Math.sin(t*2.7+d);
        const y=Math.round(cy-(lie?0:4)-lift*(snip?2.2:.8));
        const shut=lie||lift>.55;
        const color={s:C.dark,c:C.base,p:C.light};
        const rows=shut?['.p..p.','.ccpc.','.cccc.','sccccs','.sccs.','..ss..']:
          ['p....p','cc..cc','sc..cs','sccccs','.sccs.','..ss..'];
        poly(b,[[x-4*d,cy-1],[x-d,y+1],[x+d,y+2],[x-d,cy+2],[x-4*d,cy+2]],C.paw);
        for(let j=0;j<rows.length;j++) for(let i=0;i<6;i++) {
          const c=color[rows[j][i]];
          if(c) b.set(x+d*(i-2),y+j-3,c);
        }
      }
    }
    const ey=lie?cy-ry+1.4:cy-ry-3.2;
    if (C.hermit) {
      const sx=cx-f*4,sy=cy-5.8;
      ell(b,sx,sy,7.4,7.8,C.shellCol);
      for(let i=0;i<3;i++) ell(b,sx+i*.6,sy-1-i*1.8,5-i*1.4,1,'#dfb187');
    }
    for (const d of [-1,1]) {
      const x=cx+d*4+f*.4;
      if (!lie) rect(b,x-.6,ey,2,cy-ry-ey+1,C.dark);
      ell(b,x,ey,2.7,2.6,C.light);
    }
    ell(b,cx,cy,rx,ry,C.base);
    ell(b,cx,cy+3.3,rx-3,2.2,tint(C.base,.29,1),true);
    g.hx=cx; g.hy=ey; g.hrx=6; g.hry=4;
    p.__geo={kind:'crab',hatX:cx,hatY:cy-ry+3,cx,cy,ey};
  }
  // 章鱼：四只后腕舒展在两边，前腕抱起、落下，吸盘只点在转弯处。
  function drawOctopus(b, p, g) {
    const C = p.pal, f = g.f, t = g.t, anim = g.anim;
    const lie = anim === 'sleep' || anim === 'lie';
    const air = anim === 'jump' || anim === 'fall';
    let [cy, ry, rx] = blobFit(g, p, lie ? 18.6 : 15.4, lie ? 6.8 : 8.2, lie ? 10 : 8.6);
    const cx = 16 + (g.jsk || 0) * 0.5;
    const spread=g.keys?7:lie?11:9;
    const foot=g.keys?24:lie?28:29;
    for (let j=0;j<2;j++) for (const d of [-1,1]) for (let k=0;k<2;k++) {
      if (g.keys&&j===1&&k===0) continue;
      const inner=j===1, u=inner?(k?4:1.6):(k?7:5.5);
      const phase=t*(lie ? .9:2.4)+k*1.3+d*1.1+j;
      const reach=inner?(k?6:2):spread+(k?2:-1);
      const end=foot-(inner?0:1)-(air?1:0);
      const start=cy+ry-4;
      const len=Math.max(1,Math.round(end-start));
      for (let i=0;i<=len;i++) {
        const a=i/len, curl=Math.sin(phase+2.4*a)*a*(lie ? .34:1.2);
        const x=cx+d*(u+(reach-u)*a+curl), y=start+i-(a>.8?Math.max(0,Math.cos(phase)*2):0);
        const w=i===len?1:i===len-1?2:3;
        rect(b,x-w/2,y,w,1,inner?C.base:C.paw);
        if(inner && i===len-2) b.setOn(x-d,y,C.light);
      }
    }
    ell(b, cx, cy, rx, ry, C.base);
    // 头顶的斑点
    for (const [dx, dy, r] of [[-3.6, -4, 1.4], [2.6, -5, 1], [4.4, -1.6, 0.9]]) ell(b, cx + dx, cy + dy, r, r * 0.9, C.light);
    g.hx = cx; g.hy = cy + 1.4; g.hrx = rx; g.hry = ry;
    p.__geo = { kind: 'octopus', hatX: cx + f * 0.5, hatY: cy - ry + 6.5, suck: true };
  }

  // 通用：按果冻弹簧/被拎起来调整一个“圆团子”身体
  function blobFit(g, p, cy, ry, rx) {
    if (g.anim === 'held') { const st = p.stretch || 0.5; ry += st * 4.5; cy = 13 + ry; }
    if (g.jsy) { const G0 = 29.5; cy = G0 - (G0 - cy) * g.jsy; ry *= g.jsy; rx *= g.jsx; }
    return [cy, ry, rx];
  }

  // 青蛙：扁扁的一团，眼睛长在头顶的两个小包上，后腿折在身体两边
  function drawFrog(b, p, g) {
    const C = p.pal, f = g.f, anim = g.anim;
    const lie = anim === 'sleep' || anim === 'lie';
    const air = anim === 'jump' || anim === 'fall';
    const held = anim === 'held';
    let [cy, ry, rx] = blobFit(g, p, lie ? 23.6 : air ? 18.4 : 22.2, lie ? 5.6 : 6.6, lie ? 11 : 10.4);
    if (anim === 'land' || anim === 'crouch') { cy += 1.2; ry -= 1; rx += 1; }
    const cx = 16 + (g.jsk || 0) * 0.5;
    const hx = cx + f * 0.6;
    // 后腿
    if (air || held) {
      rect(b, Math.round(cx - 7), Math.round(cy + ry - 3), 3, 7, C.base); rect(b, Math.round(cx + 4), Math.round(cy + ry - 3), 3, 7, C.base);
      rect(b, Math.round(cx - 8), Math.round(cy + ry + 3), 4, 2, C.paw); rect(b, Math.round(cx + 4), Math.round(cy + ry + 3), 4, 2, C.paw);
    } else {
      ell(b, cx - rx + 1.2, cy + ry - 2.6, 3.8, 2.8, C.base);
      ell(b, cx + rx - 1.2, cy + ry - 2.6, 3.8, 2.8, C.base);
    }
    // 眼睛包
    const eyY = cy - ry + (lie ? 1.6 : 0.8);
    ell(b, hx - 5, eyY, 3.4, 3.2, C.base); ell(b, hx + 5, eyY, 3.4, 3.2, C.base);
    ell(b, cx, cy, rx, ry, C.base);
    if (!lie && !air && !held && !g.keys) {
      rect(b, Math.round(cx - 6), 27 - g.pawL, 3, 2, C.paw); rect(b, Math.round(cx + 3), 27 - g.pawR, 3, 2, C.paw);
    }
    p.__geo = { kind: 'frog', cx, cy, rx, ry, hx, eyY, lie, hatX: hx, hatY: eyY + 2 };
  }

  // 小鸡：一个圆滚滚的毛球，头顶一撮呆毛
  function drawChick(b, p, g) {
    const C = p.pal, f = g.f, t = g.t, anim = g.anim;
    const lie = anim === 'sleep' || anim === 'lie';
    const peck = anim === 'eat';
    let [cy, ry, rx] = blobFit(g, p, lie ? 23 : 20.8, lie ? 6.6 : 7.8, lie ? 9.4 : 8.4);
    if (g.keys) cy -= 1.2;
    const bob = anim === 'walk' || anim === 'run' ? (Math.floor(t * 9) % 2) * 0.6 : 0;
    let cx = 16 + (g.jsk || 0) * 0.5 + (peck ? f * 1.2 : 0);
    if (peck) cy += 1.4;
    cy -= bob;
    const top = cy - ry;
    // 呆毛
    const tx = Math.round(cx + f * 0.5);
    b.set(tx, Math.round(top) - 1, C.base); b.set(tx + 1, Math.round(top) - 2, C.base); b.set(tx - 1, Math.round(top) - 2, C.base); b.set(tx, Math.round(top) - 2, C.base);
    if (C.comb) { rect(b, tx - 1, Math.round(top) - 2, 3, 2, C.comb); }
    // 小翅膀
    const flap = ['walk','run','jump','fall','dance'].includes(anim)||p.struggle ? 1+Math.sin(t*12) : 0;
    if(!g.keys) for (const d of [-1,1]) ell(b,cx+d*(rx-.6+flap),cy+1.2-flap*2,2.6,3.4-flap*.5,C.base);
    ell(b, cx, cy, rx, ry, C.base);
    if (!lie && !g.keys) {
      const fy = Math.round(Math.min(cy + ry + 1, 28 + (g.extra || 0)));
      const s1 = anim === 'walk' || anim === 'run' ? Math.floor(t * 9) % 2 : 0;
      rect(b, Math.round(cx - 3), fy - 1 - s1, 1, 2 + s1, C.paw); rect(b, Math.round(cx - 4), fy + 1, 3, 1, C.paw);
      rect(b, Math.round(cx + 2), fy - 1 - (1 - s1) * (s1 || anim === 'walk' || anim === 'run' ? 1 : 0), 1, 2, C.paw); rect(b, Math.round(cx + 1), fy + 1, 3, 1, C.paw);
    }
    p.__geo = { kind: 'chick', cx, cy, rx, ry, hx: cx + f * 0.6, hy: cy - 1.6, lie, peck, hatX: cx, hatY: top + 5.5 };
  }

  // 鸭子：横着的身体 + 坐在前面的圆脑袋 + 扁扁的大嘴
  function drawDuck(b, p, g) {
    const C = p.pal, f = g.f, t = g.t, anim = g.anim;
    const lie = anim === 'sleep' || anim === 'lie';
    const held = anim === 'held';
    const wob = anim === 'walk' || anim === 'run' ? Math.round(Math.sin(t * 8)) : 0; // 鸭子走路一摇一摆
    let [by, bry, brx] = blobFit(g, p, lie ? 24.4 : 23.2, lie ? 4.8 : 5.6, lie ? 10.6 : 9.6);
    const cx = 16 + wob * 0.7 + (g.jsk || 0) * 0.3;
    let hx = cx + f * 1.6 + (g.jsk || 0) * 0.6, hy = lie ? 19.5 : held ? 9.5 : 13.6;
    if (anim === 'eat') { hx += f * 2.5; hy += 5; }
    const fly=anim==='jump'||anim==='fall'||p.struggle;
    if (fly) {
      const lift=Math.round(4*Math.sin(t*10))-5;
      by-=1.6; hy-=1;
      for (const d of [-1,1]) {
        const x=cx+d*13,y=by+lift;
        poly(b,[[cx+d*2,by-1],[x,y-2],[x+d,y+1],[x,y+4],[cx+d*5,by+3]],C.base);
        poly(b,[[x,y],[x,y+3],[cx+d*6,by+2]],C.dark);
      }
    }
    if (g.jsy && !held) hy = 29.5 - (29.5 - hy) * g.jsy;
    const head = C.head || C.base;
    // 尾巴尖
    poly(b, [[cx - f * 7, by - 2], [cx - f * 11.5, by - 5.2 - (wob ? 0.6 : 0)], [cx - f * 8.5, by + 1.5]], C.base);
    ell(b, cx, by, brx, bry, C.base);
    ell(b, hx - f * 0.6, hy + 4.6, 3.8, 3.6, head); // 脖子
    ell(b, hx, hy, 6.4, 6, head);
    if (!lie && !g.keys && !fly) {
      const fy = 28 + (held ? (g.extra || 0) : 0);
      rect(b, Math.round(cx - 5), fy - (wob > 0 ? 1 : 0), 4, 2, C.paw);
      rect(b, Math.round(cx + 1), fy - (wob < 0 ? 1 : 0), 4, 2, C.paw);
    }
    p.__geo = { kind: 'duck', cx, by, brx, bry, hx, hy, lie, fly, hatX: hx, hatY: hy - 6 + 6.5 };
  }

  // 刺猬：背上一整片刺，前面露出奶油色的小尖脸；受惊会缩成刺球
  // 豪猪的刺从背脊向后展开。每根都有深色根部、浅色环纹和一小截尖，不在脸上铺花纹。
  function longQuills(b,C,g,cx,cy,p) {
    const alert = !g.lie && (g.anim==='dance' || g.anim==='jump' || g.anim==='curl' || p.struggle || p.petting>.3);
    const rise = alert ? 2 : g.lie ? -3 : 0;
    const fan = [[-13,1],[-13,-4],[-12,-9],[-9,-13],[-5,-16],[0,-15],[5,-12],[9,-8],[11,-3]];
    for(let j=0;j<fan.length;j++) {
      const [x,y]=fan[j];
      const dx=x*g.f, dy=y-(y<-5 ? rise : 0);
      const n=Math.max(Math.abs(dx),Math.abs(dy));
      for (let i=0;i<=n;i++) {
        const centerX=cx+dx*i/n,centerY=cy+dy*i/n;
        const width=i===n?1:i>=n-2?2:4;
        const light=i===n || i===n-3 || (i===n-4 && !(j%2));
        const col=light ? C.tip : C.spine;
        if(Math.abs(dx)>Math.abs(dy)) rect(b,centerX,centerY-width/2,1,width,col);
        else rect(b,centerX-width/2,centerY,width,1,col);
      }
    }
  }
  function drawHedgehog(b, p, g) {
    const C = p.pal, f = g.f, anim = g.anim, t = g.t;
    const curl = anim === 'curl' && p.species!=='porcupine';
    const lie = anim === 'sleep' || anim === 'lie';
    if (curl) {
      const cx = 16 + (g.jsk || 0) * 0.5, cy = 21.5, r = 8.4;
      const a=p.rolling?g.f*t*4:0;
      spikes(b,cx,cy,r+.6,r-.2,C.spine,a,a+Math.PI*2,18);
      ell(b, cx, cy, r, r - 0.6, C.spine);
      p.__geo = { kind:'hedgehog', curl:true, a, cx, cy };
      return;
    }
    let [cy, ry, rx] = blobFit(g, p, lie ? 23.6 : 22.4, lie ? 5.6 : 6.4, lie ? 10.4 : 9.4);
    const long=p.species==='porcupine';
    const cx = 16 - f * 0.8 + (g.jsk || 0) * 0.4;
    let hx = 16 + f * 1.4 + (g.jsk || 0) * 0.7, hy = lie ? 21 : g.anim === 'held' ? 12 : 17.4;
    if (long) { hx+=f*1.3; hy+=lie?0:.8; }
    if (!lie && (anim==='walk'||anim==='run')) hy -= g.pawL||g.pawR ? .5 : 0;
    if (anim==='idle' && Math.sin(t*2.1)<-.5) hy+=.5;
    if (anim === 'eat') hy += 2.6;
    if (g.jsy && anim !== 'held') hy = 29.5 - (29.5 - hy) * g.jsy;
    // 刺：一个圆圆的大“刺帽”罩在背上，边缘一圈尖尖
    const sy = cy - (long?1.6:2.8), srx = rx + (long ? .7 : 2.4), sry = ry + (long?1.4:3.2);
    if (long) longQuills(b,C,g,cx,cy,p);
    else spikes(b, cx, sy, srx + 0.6, sry + 0.4, C.spine, Math.PI * 0.92, Math.PI * 2.08, 12);
    ell(b, cx, sy, srx, sry, C.spine);
    // 肚皮
    ell(b, cx + f * 0.6, cy + 2.4, rx - 2.2, ry - 2.6, C.base);
    // 小圆耳朵
    ell(b, hx - 5.2, hy - 3.2, 1.5, 1.4, C.base); ell(b, hx + 5.2, hy - 3.2, 1.5, 1.4, C.base);
    // 脸 + 小尖嘴
    ell(b, hx, hy + 0.8, 6.4, 4.9, C.base);
    ell(b, hx + f * 0.4, hy + 3.2, 2.6, 1.8, C.base);
    // 额头上的刘海（几根短刺垂下来）
    for (const k of [-1.5, 0, 1.5]) { const x = hx + k * 1.6; poly(b, [[x - 1, hy - 4.4], [x + 1, hy - 4.4], [x, hy - 3.2]], C.spine); }
    if (!lie && !g.keys) {
      for (const d of [-1,1]) {
        const y=Math.round(cy+ry-1)-(d<0?g.pawL:g.pawR);
        const x=Math.round(cx+d*3.8);
        rect(b,x-1,y,3,2,C.paw); b.set(x-1,y,C.light);
      }
    }
    p.__geo = { kind:'hedgehog', cx, cy, hx, hy, lie, long, sy, srx, sry, hatX:hx, hatY:sy-sry+6 };
  }
  // 刺猬（斜 45° 的样子）：身子是一个往后拖长的椭圆，刺帽罩着后背和头顶、往后翘；
  // 脸和小尖嘴朝前下方伸出来，近处那只眼睛大、远处那只小；四只小脚；左上来光、右下背光
  function drawHedgehog34(b, p, g) {
    const C = p.pal, f = g.f, anim = g.anim, t = g.t, js = g.jsk || 0;
    const walk = anim === 'walk' || anim === 'run', bob = walk ? (Math.floor(t * 8) % 2) * 0.5 : 0;
    let [cy, ry, rx] = blobFit(g, p, 22.6, 6.2, 9.8);
    cy -= bob;
    const cx = 16 - f * 1.4 + js * 0.4;
    // 后脚（远一点，暗）
    const st = walk ? Math.floor(t * 8) % 2 : 0;
    rect(b, Math.round(cx - f * 6.5) - 1, 27 - (st ? 1 : 0), 2, 2, tone(C.paw, -0.18)); rect(b, Math.round(cx - f * 2.5) - 1, 28 - (st ? 0 : 1), 2, 2, tone(C.paw, -0.18));
    // 肚子（奶油色，底下露出一条）
    ell(b, cx + f * 2, cy + 2.6, rx - 1.6, ry - 2.2, C.base);
    // 刺帽：往后上方鼓，边上一圈尖
    const sx = cx - f * 3.2, sy = cy - 2.6, srx = rx + 0.4, sry = ry + 2.8;
    spikes(b, sx - f * 0.6, sy, srx + 1, sry + 0.8, C.spine, f > 0 ? Math.PI * 0.55 : Math.PI * 1.0, f > 0 ? Math.PI * 2.0 : Math.PI * 2.45, 13);
    ell(b, sx, sy, srx, sry, C.spine);
    // 脸：朝前那一侧，压在刺帽下面
    const hx = cx + f * 6.4, hy = cy + 0.8 + (anim === 'eat' ? 2.4 : 0);
    ell(b, hx, hy, 6, 5.1, C.base);
    ell(b, hx + f * 5, hy + 1.8, 2.8, 1.9, C.base); // 小尖嘴
    // 刘海：脸上沿的几根短刺
    for (const k of [-2.2, -0.8, 0.6]) { const x = hx + k * 1.5 * f - f * 1.6; poly(b, [[x - 1, hy - 5.2], [x + 1, hy - 5.2], [x + f * 0.6, hy - 3.6]], C.spine); }
    // 近处的耳朵
    ell(b, hx - f * 2.2, hy - 5, 1.6, 1.5, C.base);
    // 前脚（近，亮）
    rect(b, Math.round(cx + f * 3.5) - 1, 28 - (st ? 0 : 1), 2, 1, C.paw); rect(b, Math.round(cx + f * 6.5) - 1, 28 - (st ? 1 : 0), 2, 1, C.paw);
    p.__geo = { kind: 'hedgehog', tq: true, cx, cy, hx, hy, lie: false, sy, srx, sry, f, hatX: sx, hatY: sy - sry + 6 };
  }
  function spikes(b, cx, cy, rx, ry, col, a0, a1, n) {
    for (let i = 0; i <= n; i++) {
      const a = a0 + (a1 - a0) * (i / n);
      const x = cx + Math.cos(a) * rx, y = cy + Math.sin(a) * ry;
      const ox = Math.cos(a) * 2.2, oy = Math.sin(a) * 2.2;
      const nx = -Math.sin(a) * 1.3, ny = Math.cos(a) * 1.3;
      poly(b, [[x - nx - ox, y - ny - oy], [x + ox, y + oy], [x + nx - ox, y + ny - oy]], col);
    }
  }

  // 眼眶、瞳孔和高光分三层。较大的脸多给一行纵向空间，俯看键盘和抬头注视有不同的落点。
  const PUPIL = '#12111b', GLINT = '#98c9ef', WHITE = '#ffffff';
  function blinkEyes(kind, remaining) {
    if (!(remaining > 0) || !['open','wide','angry'].includes(kind)) return kind;
    return remaining > .09 || remaining < .035 ? 'blink' : 'closed';
  }
  function lidColor(fur) {
    const n = parseInt((fur || WHITE).slice(1),16);
    return 3 * (n >> 16) + 6 * ((n >> 8) & 255) + (n & 255) < 820 ? '#e5cbb4' : K;
  }
  function drawEye(b, cx, cy, kind, look, left, C, furCol) {
    if (kind === 'none') return;
    cx = Math.round(cx); cy = Math.round(cy);
    const x0 = cx - 2, y0 = cy - 2, inward = left ? 1 : -1;
    const [lx,ly] = look, lid = lidColor(b.get(cx, cy) || furCol);
    const shut = kind === 'sleepy' || kind === 'blink';
    const tall = !shut && (kind === 'wide' || b.tallEyes);
    const top = cy - (tall ? 2 : shut ? 0 : 1), bottom = cy + 1;
    b.eyes?.push([cx,cy,top-1]);
    switch (kind) {
      case 'open': case 'wide': case 'sleepy': case 'blink': case 'angry': case 'sad': {
        const toward = lx > .32 ? 1 : lx < -.32 ? -1 : inward;
        const x = toward > 0 ? cx : cx-1;
        const y = shut ? cy : ly < -.35 ? top : ly > .52 ? cy : top + 1;
        const high = tall && ly <= .52 && kind !== 'wide';
        const iris = C.pupil || PUPIL, sclera = C.eyeWhite || WHITE;
        const side = '#523849', low = lid === K ? '#986b67' : '#ae8884';
        rect(b,cx-1,top,3,bottom-top+1,sclera);
        rect(b,cx-1,top-1,3,1,K);
        for (const d of [-2,2]) {
          rect(b,cx+d,top,1,bottom-top,side);
          b.set(cx+d,bottom,'#71525b');
        }
        rect(b,cx-1,cy+2,3,1,low);
        rect(b,x,y,2,high ? 3 : 2,iris);
        const gleam = cx + toward;
        b.set(gleam,y,GLINT);
        if (high) b.set(cx + toward, y+2, '#46334b');
        if (tall && ly>.52) b.set(cx,cy-1,'#51435b');
        if (shut) {
          // 眼皮盖住上半截，留眼白和一小片反光，闭合的中间帧才画成一条弧。
          b.set(cx+toward,cy+1,sclera);
          b.set(cx-2,cy-1,K); b.set(cx+2,cy-1,K);
        } else if (kind === 'angry') {
          if (gleam !== cx+inward || y !== top) b.set(cx+inward,top,K);
          b.set(cx+2*inward,top,K);
          b.set(cx-2*inward,top-1,K); b.set(cx-2*inward,top-2,lid);
        } else if (kind === 'sad') {
          b.set(cx+inward,top-2,lid); b.set(cx+2*inward,top-2,lid);
          b.set(cx-inward,cy+2,'#7cc8ff'); b.set(cx-inward,cy+3,'#c9eeff');
        } else if (kind === 'wide') {
          b.set(cx-inward,top-2,lid); b.set(cx,top-2,lid);
        }
        break;
      }
      case 'closed': case 'happy': {
        const happy = kind === 'happy';
        const stroke = (x,y) => b.set(x,y,lidColor(b.get(x,y)||furCol));
        for (let x=cx-1;x<=cx+1;x++) stroke(x,cy+(happy?-1:1));
        stroke(cx-2,cy); stroke(cx+2,cy);
        if (happy) stroke(cx-inward*2,cy+1);
        break;
      }
      case 'heart': {
        const R = '#ff3d6e';
        b.set(x0+1,y0,R); b.set(x0+3,y0,R);
        rect(b,x0,y0+1,5,1,R); rect(b,x0+1,y0+2,3,1,R); b.set(cx,cy+1,R);
        b.set(x0+1,y0+1,'#ffb3c6');
        break;
      }
      case 'dizzy':
        for (const d of [-1,1]) { b.set(cx+d,cy-1,lid); b.set(cx+d,cy+1,lid); }
        b.set(cx,cy,lid);
        break;
      case 'strain':
        for (const d of [-1,1]) rect(b,left ? cx-1 : cx,cy+d,2,1,lid);
        b.set(cx+inward,cy,lid);
        break;
      case 'star': {
        const Y = '#ffcf33';
        b.set(cx,y0,Y); rect(b,cx-1,cy-1,3,2,Y); rect(b,x0,cy-1,5,1,Y);
        b.set(cx-1,cy+1,Y); b.set(cx+1,cy+1,Y);
        break;
      }
    }
  }

  function drawFace(b, p, g, X) {
    const C = p.pal, sp = (X && X.as) || p.species, f = g.f;
    let hx = g.hx, hy = g.hy, gap = 4;
    let fur = C.base;
    if (p.__geo && p.__geo.kind === 'hamster') {
      const q = p.__geo;
      ell(b, 16 + f * 0.4, q.bodyY + 1.6, q.bodyRX - 3.4, q.bodyRY - 2.6, C.light, true);
      ell(b, q.hx + f * 0.6, q.hy + 3, 5, 2.8, C.light, true);
      if (q.marmot) {
        for (const d of [-1,1]) {
          ell(b,q.hx+d*4.4,q.hy+.2,2.6,3.1,C.dark,true);
          rect(b,q.hx+d*4-.7,q.hy-4,2,1,C.light,true);
        }
        ell(b,q.hx,q.hy+2.7,3.4,2.6,C.light,true);
      } else rect(b, Math.round(q.hx) - 1, Math.round(q.hy - 6.2), 2, 3, C.dark, true);
      if(!q.lie && p.anim !== 'knead')for(const s of [-1,1]) {
        const x=q.hx+s*(q.marmot?2.8:3.5), y=q.bodyY+(q.marmot ? .7 : -.7)+(p.petting>0?-1:0);
        if(q.marmot) {
          ell(b,x+s,y-1.2,1.8,2.9,C.dark,true);
          ell(b,x,y,1.85,1.8,C.paw,true);
          b.setOn(x-.5,y-.5,tint(C.paw,.4,1));
        } else {
          ell(b,x,y,2,1.9,C.dark,true);ell(b,x,y-.5,1.65,1.45,tint(C.paw||C.inner,.35,1),true);
          b.setOn(x-.5,y-1,'#fff4da');
        }
      }
      hx = q.hx; hy = q.hy - 0.6; gap = q.marmot?3:4;
    }
    if (p.__geo && p.__geo.kind === 'penguin') {
      const q = p.__geo;
      ell(b, q.cx + f * 0.6, q.cy + 3.2, q.rx - 2.8, q.ry - 2.6, C.light, true);
      const fy = q.lie ? q.cy - 2 : q.cy - 5;
      ell(b, q.cx + f * 0.8 - 3, fy, 3.4, 3, C.light, true);
      ell(b, q.cx + f * 0.8 + 3, fy, 3.4, 3, C.light, true);
      ell(b, q.cx + f * 0.8, fy + 2, 4.2, 2.2, C.light, true);
      if (C.neck) { for (const dx of [-7, 6]) { b.setOn(q.cx + dx, fy + 3, C.neck); b.setOn(q.cx + dx, fy + 4, C.neck); b.setOn(q.cx + dx + (dx < 0 ? 1 : -1), fy + 4, C.neck); } }
      hx = q.cx; hy = fy; gap = 3.6; fur = C.light;
    }
    if (p.__geo && FACES[p.__geo.kind]) { FACES[p.__geo.kind](b, p, g, p.__geo); return; }
    // 眼睛与鼻尖成组摆放，侧面的窄脸只转眼珠，眼眶留在脸内。
    const radius = p.__geo?.kind === 'hamster' ? 8.4 : p.__geo?.kind === 'penguin' ? p.__geo.rx : g.hrx;
    if (radius < 7.3) gap = 3;
    gap = Math.round(gap);
    const cx0 = Math.round(hx - .5 + f * .65);
    const ey = Math.round(hy - 0.2);
    const look = p.look || [0, 0];
    const lx = radius >= gap + 4 && sp !== 'crab' ? lookX(p) : 0;
    if (sp === 'cat' && C.pattern === 'point') fur = C.dark;
    if (sp === 'rabbit' && C.pattern === 'dutch') fur = C.base;
    const eyes = p.eyes || 'open';
    const e1 = cx0 - gap, e2 = cx0 + gap;
    const eyeY = ['pig','capybara','cow','hippo'].includes(sp) ? ey - 1 : ey;
    drawEye(b, e1 + lx, eyeY, eyes, look, true, C, fur);
    drawEye(b, e2 + lx, eyeY, eyes, look, false, C, fur);
    if (sp==='dog' && C.brows && eyes==='open') {
      for(const ex of [e1,e2]) rect(b,ex+lx-1,eyeY-(b.tallEyes?4:3),2,1,C.brows,true);
    }
    if (sp === 'capybara' && eyes === 'open') {
      for (const ex of [e1,e2]) rect(b,ex+lx-2,eyeY-2,5,1,C.dark);
    }

    if (!p.blush && !p.back && eyes==='open' && ['cat','fox','dog','rabbit','hamster','penguin'].includes(sp)) {
      const rose=tint(C.inner||'#ff9495',.22,1);
      b.setOn(e1-2+lx,ey+3,rose);b.setOn(e2+1+lx,ey+3,rose);
    }
    if (p.blush) {
      const BL = '#ff8fa8';
      b.setOn(e1 - 2 + lx, ey + 3, BL); b.setOn(e1 - 1 + lx, ey + 3, BL);
      b.setOn(e2 + 2 + lx, ey + 3, BL); b.setOn(e2 + 1 + lx, ey + 3, BL);
    }

    const mx = cx0 + lx, my = ey + 3;
    const M = lidColor(b.get(mx,my) || fur);
    if (sp === 'penguin') {
      rect(b, mx - 1, my - 1, 3, 1, C.nose); b.set(mx, my, C.nose);
      if (p.mouth === 'open' || p.mouth === 'yawn') { b.set(mx - 1, my, '#a0402a'); b.set(mx + 1, my, '#a0402a'); }
      return;
    }
    const nose = M !== K && lidColor(C.nose) !== K ? tint(C.nose,.52,1) : C.nose;
    if (X && X.mouth && X.mouth(b, p, g, HP, mx, my)) return;
    if (sp === 'pig') {
      ell(b, mx + 0.5, my + 0.2, 3.3, 2.2, nose);
      b.set(mx - 1, my, C.inner); b.set(mx + 1, my, C.inner); b.set(mx - 1, my + 1, C.inner); b.set(mx + 1, my + 1, C.inner);
      if (p.mouth === 'open' || p.mouth === 'yawn') rect(b, mx - 1, my + 3, 3, 2, '#6e2434');
      else if (p.mouth === 'chew') { if (Math.floor((p.t || 0) * 10) % 2) rect(b, mx - 1, my + 3, 3, 1, K); else { b.set(mx - 1, my + 3, K); b.set(mx + 1, my + 3, K); } }
      else if (p.mouth === 'tongue') { b.set(mx, my + 3, '#ff6f8a'); b.set(mx + 1, my + 3, '#ff8fa0'); }
      else if (p.mouth !== 'none') { b.set(mx - 1, my + 3, K); b.set(mx, my + 3, K); b.set(mx + 1, my + 3, K); }
      return;
    }
    if (sp === 'capybara') {
      ell(b, mx + 0.5, my + 0.6, 5.2, 3.2, C.light, true);
      rect(b, mx - 2, my - 1, 2, 1, nose); rect(b, mx + 2, my - 1, 2, 1, nose); rect(b, mx - 2, my - 2, 6, 1, C.dark, true);
      if (p.mouth === 'open' || p.mouth === 'yawn') rect(b, mx, my + 1, 2, 2, '#6e2434');
      else if (p.mouth === 'chew') { const c = Math.floor((p.t || 0) * 8) % 2; b.set(mx, my + 1 + c, K); b.set(mx + 1, my + 1 + c, K); }
      else if (p.mouth !== 'none') { b.set(mx, my + 1, K); b.set(mx + 1, my + 1, K); }
      return;
    }
    if (sp === 'dog' || sp === 'fox') { b.set(mx - 1, my - 1, tint(nose,.33,1)); b.set(mx, my - 1, nose); b.set(mx + 1, my - 1, nose); b.set(mx, my, nose); }
    else if (sp === 'dragon') { b.set(mx - 1, my - 1, C.nose); b.set(mx + 1, my - 1, C.nose); }
    else b.set(mx, my - 1, nose);
    const dy = sp === 'dog' || sp === 'fox' ? 1 : 0;
    switch (p.mouth || 'w') {
      case 'w':
        b.set(mx - 1, my + dy, M); b.set(mx + 1, my + dy, M);
        if (sp === 'cat') { b.set(mx - 2, my - 1 + dy, M); b.set(mx + 2, my - 1 + dy, M); }
        break;
      case 'smile':
        b.set(mx - 2, my + dy, M); b.set(mx - 1, my + 1 + dy, M); b.set(mx, my + 1 + dy, M); b.set(mx + 1, my + 1 + dy, M); b.set(mx + 2, my + dy, M);
        break;
      case 'open':
        rect(b, mx - 1, my + dy, 3, 2, '#6e2434'); b.set(mx, my + 1 + dy, '#ff8fa0');
        break;
      case 'o':
        b.set(mx, my + 1 + dy, M);
        break;
      case 'frown':
        b.set(mx - 1, my + 1 + dy, M); b.set(mx, my + dy, M); b.set(mx + 1, my + 1 + dy, M);
        break;
      case 'chew': {
        const c = Math.floor((p.t || 0) * 10) % 2;
        if (c) { b.set(mx - 1, my + dy, M); b.set(mx, my + dy, M); b.set(mx + 1, my + dy, M); }
        else { b.set(mx - 1, my + dy, M); b.set(mx + 1, my + dy, M); }
        break;
      }
      case 'yawn':
        rect(b, mx - 1, my + dy, 3, 3, '#6e2434'); b.set(mx, my + 2 + dy, '#ff8fa0');
        break;
      case 'tongue':
        b.set(mx - 1, my + dy, M); b.set(mx + 1, my + dy, M);
        b.set(mx, my + 1 + dy, '#ff6f8a'); b.set(mx + 1, my + 1 + dy, '#ff8fa0');
        break;
      case 'none':
        break;
    }
  }

  // ---------- 新伙伴们的脸 ----------
  function lookX(p) { return Math.round((p.look || [0, 0])[0] * 0.6); }
  function blushAt(b, x1, x2, y) { const BL = '#ff8fa8'; b.setOn(x1 - 1, y, BL); b.setOn(x1, y, BL); b.setOn(x2, y, BL); b.setOn(x2 + 1, y, BL); }
  const FACES = {
    crab(b,p,g,q) {
      const C=p.pal, mx=Math.round(q.cx-.5+.4*g.f), my=Math.round(q.cy-.7);
      for(const d of [-1,1]) {
        b.setOn(mx+6*d,my-2,C.light); b.setOn(mx+5*d,my-2,C.light);
        b.setOn(mx+6*d,my-1,C.dark);
        drawEye(b,mx+4*d,q.ey,p.eyes||'open',p.look||[0,0],d<0,C,C.base);
      }
      if (p.blush) blushAt(b,mx-4,mx+4,my);
      if (p.mouth!=='none') {
        rect(b,mx-1,my,3,1,K); b.set(mx-2,my-1,K); b.set(mx+2,my-1,K);
        if (['open','yawn','chew'].includes(p.mouth)) {
          rect(b,mx-1,my+1,3,1,C.nose); b.set(mx,my+1,C.inner);
        }
      }
    },
    octopus(b,p,g,q) {
      const C=p.pal, mx=Math.round(g.hx-.5+g.f*.4)+lookX(p), ey=Math.round(g.hy), my=ey+4;
      for (const d of [-1,1]) drawEye(b,mx+4*d,ey,p.eyes||'open',p.look||[0,0],d<0,C,C.base);
      if (p.blush) blushAt(b,mx-4,mx+4,my-1);
      if (p.mouth==='none') return;
      if (p.mouth==='smile') {
        b.set(mx-2,my-1,K); b.set(mx+2,my-1,K); rect(b,mx-1,my,3,1,K);
      } else {
        const open=['open','yawn'].includes(p.mouth);
        ell(b,mx+.5,my+.5,open?2.6:1.8,open?2.1:1.8,C.nose);
        b.set(mx,my,C.light);
        if(open) rect(b,mx-1,my+1,3,1,C.inner);
      }
    },
    frog(b, p, g, q) {
      const C = p.pal, lx = lookX(p), eyes = p.eyes || 'open', look = p.look || [0, 0];
      ell(b, q.cx, q.cy + 2.8, q.rx - 3.2, q.ry - 2.6, C.light, true);
      if (C.pattern === 'spots') for (const [dx, dy] of [[-6, -1], [5, 0], [-2, 3], [7, 3], [-7, 3], [1, -2]]) { b.setOn(q.cx + dx, q.cy + dy, C.dark); b.setOn(q.cx + dx + 1, q.cy + dy, C.dark); }
      const ey = Math.round(q.eyY);
      drawEye(b, Math.round(q.hx - 5.5), ey, eyes, look, true, C, C.base);
      drawEye(b, Math.round(q.hx + 4.5), ey, eyes, look, false, C, C.base);
      const mx = Math.round(q.hx) + lx, my = ey + 5;
      const m = p.mouth || 'w';
      if (m === 'open' || m === 'yawn') { rect(b, mx - 3, my, 7, m === 'yawn' ? 3 : 2, '#6e2434'); b.set(mx, my + 1, '#ff8fa0'); }
      else if (m === 'tongue') { for (let i = -3; i <= 3; i++) b.set(mx + i, my, K); rect(b, mx, my + 1, 2, 2, '#ff6f8a'); }
      else if (m === 'chew') { const c = Math.floor((p.t || 0) * 10) % 2; for (let i = -3; i <= 3; i++) b.set(mx + i, my + (c && Math.abs(i) < 2 ? 1 : 0), K); }
      else if (m === 'frown') { for (let i = -3; i <= 3; i++) b.set(mx + i, my + (Math.abs(i) >= 3 ? 1 : 0), K); }
      else if (m !== 'none') { for (let i = -4; i <= 4; i++) b.set(mx + i, my - (Math.abs(i) >= 4 ? 1 : 0), K); }
      if (p.blush) blushAt(b, mx - 6, mx + 6, my - 1);
    },
    chick(b, p, g, q) {
      const C = p.pal, lx = lookX(p), eyes = p.eyes || 'open', look = p.look || [0, 0];
      ell(b, q.cx, q.cy + 3, q.rx - 2.8, q.ry - 3.4, C.light, true);
      if (!q.bird && !g.keys) {
        ell(b, q.cx - q.rx + 0.6, q.cy + 1.4, 1.6, 2.4, C.dark, true);
        ell(b, q.cx + q.rx - 0.6, q.cy + 1.4, 1.6, 2.4, C.dark, true);
      }
      const ey = Math.round(q.hy), mx = Math.round(q.hx-.5) + lx;
      if (q.bird==='parrot') for (const d of [-1,1]) ell(b,mx+d*3+.5,ey+.5,3,3.4,'#fff5e4',true);
      drawEye(b, mx - 3, ey, eyes, look, true, C, C.base);
      drawEye(b, mx + 3, ey, eyes, look, false, C, C.base);
      const my = ey + 3, beak = C.nose, dk = tone(beak, -0.25);
      const open=p.mouth==='open'||p.mouth==='yawn'||(p.mouth==='chew'&&Math.sin(g.t*13)>0);
      if (q.bird==='parrot') {
        rect(b,mx-1,my-1,3,3,K);
        rect(b,mx-1,my-1,3,1,beak); b.set(mx,my,beak); b.set(mx+g.f,my,dk);
        b.set(mx,my+1,dk); b.set(mx-g.f,my+1,open?'#ef7772':K);
      } else {
        const reach=q.bird==='albatross'?4:q.bird==='seagull'?2:1;
        for (let i=-1;i<=reach;i++) {
          b.set(mx+g.f*i,my,beak);
          if (open) b.set(mx+g.f*i,my+1,'#6e2434');
          if (i>=0 && i<reach) b.set(mx+g.f*i,my+(open?2:1),dk);
        }
        if (q.bird) b.set(mx+g.f*reach,my+1,q.bird==='seagull'?'#ee6743':'#d3746a');
      }
      if (p.blush) blushAt(b, mx - 5, mx + 5, my);
    },
    duck(b, p, g, q) {
      const C = p.pal, lx = lookX(p), eyes = p.eyes || 'open', look = p.look || [0, 0];
      const f = g.f;
      const wingX=q.cx-f*1.4,wingY=q.by-.6;
      if (!g.keys && !q.fly) ell(b, wingX, wingY, q.brx - 3.8, q.bry - 2.2, C.dark, true);
      if (!g.keys && !q.fly) for(let i=0;i<3;i++){
        const x=wingX-f*(i*1.9-1),y=wingY+.8-i*.5;
        b.setOn(x,y,C.base);b.setOn(x-f,y-1,tint(C.base,.35,1));
      }
      if (C.ring) for (let i = -3; i <= 3; i++) b.setOn(Math.round(q.hx) + i, Math.round(q.hy) + 6, C.ring);
      const ey = Math.round(q.hy - 0.8), mx = Math.round(q.hx) + lx;
      const fur = C.head || C.base;
      drawEye(b, mx - 3, ey, eyes, look, true, C, fur);
      drawEye(b, mx + 3, ey, eyes, look, false, C, fur);
      const my = ey + 4, beak = C.nose;
      const open = p.mouth === 'open' || p.mouth === 'yawn' || (p.mouth === 'chew' && Math.floor((p.t || 0) * 8) % 2);
      ell(b, mx + 0.5, my + 0.4, 3.8, open ? 2.2 : 1.7, beak);
      b.set(mx - 1, my - 1, tone(beak, -0.3)); b.set(mx + 2, my - 1, tone(beak, -0.3));
      if (open) rect(b, mx - 2, my + 1, 6, 1, '#6e2434');
      if (p.blush) blushAt(b, mx - 5, mx + 6, my - 1);
    },
    hedgehog(b, p, g, q) {
      const C = p.pal;
      // 刺的质感：一点深色、一点浅色尖
      // 刺的纹理：从刺帽中心放射出去的深色条纹 + 外缘浅色刺尖
      const ox = q.cx != null ? q.cx : 16, oy = q.sy != null ? q.sy : (q.cy || 20), R = q.srx || 9;
      if (!q.long) for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) {
        if (b.raw(x, y) !== C.spine) continue;
        const dx = x + 0.5 - b.inset - ox, dy = y + 0.5 - b.ty - oy, d = Math.hypot(dx / (R + 1), dy / ((q.sry || R) + 1));
        const band = Math.floor((Math.atan2(dy, dx) + 4 - (q.a||0)) * 6) % 4;
        if (d > 0.93) b.d[y * b.w + x] = C.tip;
        else if (band === 0 && d > 0.5) b.d[y * b.w + x] = C.dark;
      }
      if (q.curl) { const cx = Math.round(q.cx), cy = Math.round(q.cy); b.set(cx - 2, cy + 4, K); b.set(cx + 2, cy + 4, K); b.set(cx, cy + 6, C.nose); return; }
      if (q.tq) { // 斜 45°：刺帽右下（背光）一圈暗，左上刺尖亮；近眼大、远眼小；鼻头在嘴尖
        const f = q.f, sx = q.cx - f * 1.6;
        for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) { const v = b.raw(x, y); if (v !== C.spine && v !== C.tip && v !== C.dark) continue; const dx = (x + 0.5 - sx) / (q.srx + 1), dy = (y + 0.5 - q.sy) / (q.sry + 1); if (dx * 0.7 + dy * 0.7 > 0.55 && v === C.spine) b.d[y * b.w + x] = tone(C.spine, -0.22); else if (dx * -0.6 + dy * -0.8 > 0.62) b.d[y * b.w + x] = C.tip; }
        for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) { const v = b.raw(x, y); if (v !== C.base) continue; const dx = x + 0.5 - q.hx, dy = y + 0.5 - q.hy; if (dy > 2.4 && dx * f < 1) b.d[y * b.w + x] = tone(C.base, -0.1); }
        const eyes = p.eyes || 'open', look = p.look || [0, 0], ey = Math.round(q.hy - 0.6), nx = Math.round(q.hx + f * 1.6), fx = Math.round(q.hx - f * 2.6);
        b.setOn(Math.round(q.hx - f * 2.2), Math.round(q.hy - 5), C.inner);
        drawEye(b, nx, ey, eyes, look, f < 0, C, C.base);
        if (eyes === 'open' || eyes === 'wide' || eyes === 'angry') { b.set(fx, ey - 1, K); b.set(fx, ey, K); b.set(fx + (f > 0 ? -1 : 1), ey, K); } else b.set(fx, ey, K);
        const mx = Math.round(q.hx + f * 7.4), my = Math.round(q.hy + 1.4);
        rect(b, mx - (f > 0 ? 0 : 1), my, 2, 2, C.nose); b.set(mx + (f > 0 ? 1 : -1) * 0, my, '#5a4a50');
        if (p.mouth === 'open' || p.mouth === 'yawn') rect(b, mx - f * 2, my + 2, 2, 1, '#6e2434'); else if (p.mouth !== 'none') b.set(mx - f * 2, my + 2, K);
        if (p.blush) { b.setOn(nx - f * 2, ey + 3, '#ff8fa8'); b.setOn(nx - f * 1, ey + 3, '#ff8fa8'); }
        return;
      }
      const lx = lookX(p), eyes = p.eyes || 'open', look = p.look || [0, 0];
      const ey = Math.round(q.hy - 0.8), mx = Math.round(q.hx) + lx;
      ell(b,mx+.6,ey+3.4,3.6,2.2,C.light,true);
      b.setOn(Math.round(q.hx - 5.2), Math.round(q.hy - 3.2), C.inner); b.setOn(Math.round(q.hx + 5.2), Math.round(q.hy - 3.2), C.inner);
      drawEye(b, mx - 3, ey, eyes, look, true, C, C.base);
      drawEye(b, mx + 3, ey, eyes, look, false, C, C.base);
      const my = ey + 4;
      rect(b, mx, my, 2, 1, C.nose); b.set(mx, my - 1, C.nose); b.set(mx + 1, my - 1, '#5a4a50');
      if (p.mouth === 'open' || p.mouth === 'yawn') rect(b, mx, my + 1, 2, 2, '#6e2434');
      else if (p.mouth === 'tongue') { b.set(mx, my + 1, '#ff6f8a'); }
      else if (p.mouth !== 'none') { b.set(mx - 1, my + 1, K); b.set(mx + 2, my + 1, K); }
      if (p.blush) blushAt(b, mx - 5, mx + 6, my);
    },
  };

  function drawHat(b, hat, hx, hy, f) {
    const top = Math.round(hy - 7);
    const x = Math.round(hx);
    if (hat === 'santa') {
      poly(b, [[x - 5, top + 2], [x + 4 - f, top - 5], [x + 5, top + 2]], '#d93545');
      rect(b, x - 5, top + 1, 11, 2, '#ffffff');
      ell(b, x + 4.5 - f, top - 5, 1.3, 1.3, '#ffffff');
    } else if (hat === 'party') {
      poly(b, [[x - 3, top + 2], [x, top - 6], [x + 3, top + 2]], '#ffcf33');
      b.set(x - 1, top - 1, '#231c20'); b.set(x + 1, top, '#231c20'); b.set(x, top - 3, '#231c20');
      ell(b, x + 0.5, top - 6, 1.2, 1.2, '#ff3d6e');
    } else if (hat === 'pumpkin') {
      ell(b, x + 0.5, top, 4.5, 2.8, '#f2832a');
      rect(b, x - 1, top - 1, 1, 3, '#c9601a'); rect(b, x + 2, top - 1, 1, 3, '#c9601a');
      rect(b, x, top - 4, 2, 2, '#4f8a3a');
    } else if (hat === 'red') {
      ell(b, x + 0.5, top + 1, 4, 2, '#d93545');
      b.set(x, top - 1, '#ffcf33'); b.set(x + 1, top - 1, '#ffcf33');
    } else if (hat === 'glasses') {
      if (b.eyes?.length) {
        const bronze = '#784533', shade = '#482e39', gleam = '#f9c173';
        for (const [ex,ey,upper] of b.eyes) {
          const t = Math.min(upper,ey-2);
          rect(b,ex-1,t,3,1,shade);
          for (const d of [-2,2]) rect(b,ex+d,t+1,1,ey+1-t,bronze);
          b.set(ex-2,t+1,gleam); b.set(ex+2,ey+1,shade);
          rect(b,ex-1,ey+2,3,1,bronze); b.set(ex-1,ey+2,gleam);
        }
        const [a,z] = b.eyes;
        if (z) rect(b,a[0]+2,a[1],z[0]-a[0]-3,1,shade);
        else rect(b,a[0]-(f>0?4:-2),a[1],3,1,shade);
        return;
      }
      const y = Math.round(hy - 0.2) - 2;
      for (const dx of [-7, 1]) { rect(b, x + dx + f, y - 1, 6, 1, '#231c20'); }
      rect(b, x - 1 + f, y - 1, 2, 1, '#231c20');
    } else if (hat === 'crown') {
      rect(b, x - 3, top, 7, 2, '#ffcf33');
      b.set(x - 3, top - 1, '#ffcf33'); b.set(x, top - 2, '#ffcf33'); b.set(x + 3, top - 1, '#ffcf33'); b.set(x, top - 1, '#ffcf33');
      b.set(x, top, '#ff3d6e');
    } else if (hat === 'flower') {
      const fx = x + 5;
      b.set(fx, top + 1, '#ff8fb8'); b.set(fx - 1, top + 2, '#ff8fb8'); b.set(fx + 1, top + 2, '#ff8fb8'); b.set(fx, top + 3, '#ff8fb8'); b.set(fx, top + 2, '#ffcf33');
    } else if (hat === 'yuzu') {
      ell(b, x + 0.5, top + 1.5, 3, 2.6, '#ffb52e'); b.set(x - 1, top, '#ffe08a'); b.set(x, top, '#ffe08a');
      b.set(x + 1, top - 1, '#4f8a3a'); b.set(x + 2, top - 2, '#5fae3c'); b.set(x + 3, top - 2, '#5fae3c');
    } else if (hat === 'straw') {
      // 草帽：宽帽檐 + 红色帽带
      rect(b, x - 6, top + 2, 13, 1, '#d8b060'); rect(b, x - 5, top + 3, 11, 1, '#b88a40');
      ell(b, x + 0.5, top + 0.5, 3.6, 2.2, '#ecc878'); rect(b, x - 3, top + 1, 7, 1, '#d9465a');
      b.set(x - 1, top - 1, '#f6dc98');
    } else if (hat === 'bow') {
      const bx = x + 3;
      rect(b, bx - 3, top + 1, 2, 3, '#ff6f9a'); rect(b, bx + 2, top + 1, 2, 3, '#ff6f9a'); b.set(bx - 3, top + 1, '#ffb0c8'); b.set(bx + 2, top + 1, '#ffb0c8');
      rect(b, bx - 1, top + 2, 3, 1, '#d9466e'); b.set(bx, top + 2, '#ff9ab8');
    } else if (hat === 'beanie') {
      ell(b, x + 0.5, top + 1.5, 4.6, 3, '#5a8ad8'); rect(b, x - 4, top + 2, 10, 2, '#e8eef8');
      for (let i = -3; i <= 4; i += 2) b.set(x + i, top + 2, '#c8d4e8');
      ell(b, x + 0.5, top - 2, 1.4, 1.3, '#ffffff');
    } else if (hat === 'wreath') {
      for (let i = -4; i <= 5; i++) b.set(x + i, top + 2 - (i === -4 || i === 5 ? 0 : 1), '#5aa04e');
      for (const [i, c] of [[-3, '#ff8fb8'], [0, '#ffe27a'], [3, '#ffffff'], [5, '#b08af0']]) { b.set(x + i, top, c); b.set(x + i, top + 1, c); }
    } else if (hat === 'leaf') {
      b.set(x + 4, top + 1, '#e8913a'); b.set(x + 5, top + 1, '#d9662a'); b.set(x + 4, top + 2, '#d9662a'); b.set(x + 6, top, '#8a4a2a');
    }
  }

  // ---------- 小图标（气泡里用） ----------
  const ICONS = {
    heart: ['.rr.rr.', 'rRrrrrr', 'rrrrrrr', '.rrrrr.', '..rrr..', '...r...'],
    zzz: ['kkkk.....', '..k......', '.k..kkk..', 'kkkk..k..', '.....k...', '....kkk..'],
    excl: ['.kk.', '.kk.', '.kk.', '.kk.', '....', '.kk.'],
    q: ['.kkk.', 'k...k', '...k.', '..k..', '.....', '..k..'],
    note: ['...kkk', '...k.k', '...k.k', '...k..', 'kkkk..', 'kkk...'],
    anger: ['r.r.r', '.r.r.', 'rr.rr', '.r.r.', 'r.r.r'],
    sweat: ['..b..', '.bbb.', 'bbBbb', 'bbbbb', '.bbb.'],
    bowl: ['.oooooo.', 'oyyyyyyo', '.oooooo.', '..oooo..'],
    drop: ['...b...', '..bbb..', '.bbbbb.', 'bbBbbbb', 'bbbbbbb', '.bbbbb.'],
    star: ['...y...', '..yyy..', 'yyyyyyy', '.yyyyy.', '.yy.yy.', 'y.....y'],
    ball: ['.rrrr.', 'rWrrrr', 'rrrwrr', 'wwwwww', 'rrrrrr', '.rrrr.'],
    sun: ['y..y..y', '.yyyyy.', '.yyyyy.', 'yyyyyyy', '.yyyyy.', '.yyyyy.', 'y..y..y'],
    moon: ['..yyy', '.yy..', 'yy...', 'yy...', '.yy..', '..yyy'],
    gift: ['.r..r.', '..rr..', 'pppppp', 'pprrpp', 'pprrpp', 'pprrpp'],
    poop: ['...o...', '..ooo..', '.ooooo.', 'ooooooo'],
    cloud: ['..www..', '.wwwww.', 'wwwwwww'],
    fish: ['.bb...b', 'bbbb.bb', 'bkbbbbb', 'bbbb.bb', '.bb...b'],
    bone: ['w.....w', 'ww...ww', '.wwwww.', 'ww...ww', 'w.....w'],
    carrot: ['....gg', '...og.', '..oo..', '.oo...', 'oo....'],
    seed: ['.kk.', 'kwwk', 'kwwk', 'kwwk', '.kk.'],
    berry: ['..g..', '.rrr.', 'rrWrr', 'rrrrr', '.rrr.'],
    chili: ['...g', '..rg', '.rr.', 'rr..', 'r...'],
    cursor: ['k....', 'kk...', 'kwk..', 'kwwk.', 'kwwwk', 'kwkk.', 'k.k..'],
    music: ['..kk', '..k.', '..k.', 'kkk.', 'kkk.'],
    dots: ['.......', '.k.k.k.', '.......'],
    sparkle: ['..y..', '..y..', 'yyWyy', '..y..', '..y..'],
    book: ['oooooo', 'owwwwo', 'owwwwo', 'owwwwo', 'oooooo'],
    sleepy_moon: ['..yy', '.y..', 'y...', 'y...', '.y..', '..yy'],
    leaf: ['...gg', '..ggg', '.ggg.', 'ggg..', 'g....'],
    flower: ['.p.p.', 'ppypp', '.p.p.', '..g..', '.gg..'],
    butterfly: ['p...p', 'pp.pp', '.pkp.', 'pp.pp'],
    friend: ['.k.k.', 'kkkkk', 'kwkwk', 'kkkkk', '.kkk.'],
    egg: ['..ww..', '.wwww.', 'wwwwbw', 'wwbwww', 'wwwwww', '.wwww.'],
    cake: ['..r..', '.www.', 'ppppp', 'wwwww', 'ppppp'],
    fly: ['w...w', 'ww.ww', '.kkk.', '.kkk.'],
    worm: ['..rr..', '.r..r.', 'r....r'],
    corn: ['.g..', 'yyyg', 'yyyy', 'yyyy', '.yy.'],
    bread: ['.oooo.', 'oyyyyo', 'oyyyyo', 'oooooo'],
    apple: ['..g.', '.rr.', 'rrrr', 'rWrr', '.rr.'],
    melon: ['gggggg', 'rrrrrr', 'rkrrkr', '.rrrr.'],
    kelp: ['.g..g.', 'gg.gg.', '.gg.gg', 'gg.gg.', '.gg.g.', '..g...'],
    meat: ['..rrr.', '.rrRrr', 'rrRrrr', 'rrrrr.', 'wwr...', 'ww....'],
    hay: ['y.y.y.', 'yyyyyy', '.oooo.', 'yyyyyy', 'y.y.y.'],
    banana: ['....oy', '...yy.', '..yyy.', 'yyyy..', '.yy...'],
    shrimp: ['..rrr.', '.r...r', 'rRrr..', 'rrRr..', '.rrRr.', '...rr.'],
    yuzu: ['..g.', '.yy.', 'yyyy', 'yyyy', '.yy.'],
    mud: ['.ooo.', 'ooOoo', '.ooo.'],
  };
  const ICOL = { r: '#ff4f7a', R: '#ffb3c6', k: '#3b2a2e', b: '#57b4ff', B: '#d2ecff', o: '#9a6a46', y: '#ffc93c', w: '#ffffff', W: '#ffffff', p: '#b98cff', g: '#5fbf5a' };

  function drawIcon(ctx, name, x, y, s, alpha = 1) {
    const ic = ICONS[name];
    if (!ic) return;
    ctx.globalAlpha = alpha;
    for (let j = 0; j < ic.length; j++)
      for (let i = 0; i < ic[j].length; i++) {
        const ch = ic[j][i];
        if (ch === '.') continue;
        ctx.fillStyle = ICOL[ch] || '#000';
        ctx.fillRect(x + i * s, y + j * s, s, s);
      }
    ctx.globalAlpha = 1;
  }
  function iconSize(name) {
    const ic = ICONS[name];
    return ic ? [ic[0].length, ic.length] : [0, 0];
  }

  // ---------- 物品精灵 ----------
  const ITEM = {
    bowl_food: (lvl) => [
      lvl > 0.66 ? '..yyyyyy..' : '..........',
      lvl > 0.33 ? '.yyyyyyyy.' : '..........',
      lvl > 0.02 ? 'kyyyyyyyyk' : 'k........k',
      'krrrrrrrrk', 'krrRRrrrrk', '.krrrrrrk.', '..kkkkkk..',
    ],
    bowl_water: (lvl) => [
      lvl > 0.5 ? 'kbbbbbbbbk' : 'k........k',
      lvl > 0.02 ? 'kBbbbbbbbk' : 'k........k',
      'kttttttttk', 'kttTTttttk', '.kttttttk.', '..kkkkkk..',
    ],
    bed: () => [
      '...pppppppppp...', '.pppppppppppppp.', 'pPPPPPPPPPPPPPPp', 'pPPPPPPPPPPPPPPp', 'ppppppppppppppp', '.pppppppppppppp.',
    ],
    poop: () => ['...o...', '..ooo..', '.oOooo.', 'ooooooo'],
    ball: () => ['.rrrr.', 'rWrrrr', 'rrrwrr', 'wwwwww', 'rrrrrr', '.rrrr.'],
    treat_fish: () => ['.bb...b', 'bbbb.bb', 'bkbbbbb', 'bbbb.bb', '.bb...b'],
    treat_bone: () => ['w.....w', 'ww...ww', '.wwwww.', 'ww...ww', 'w.....w'],
    treat_carrot: () => ['....gg', '...og.', '..oo..', '.oo...', 'oo....'],
    treat_seed: () => ['.kk.', 'kwwk', 'kwwk', '.kk.'],
    treat_berry: () => ['..g..', '.rrr.', 'rrWrr', '.rrr.'],
    treat_chili: () => ['...g', '..rg', '.rr.', 'rr..'],
    treat_fly: () => ['w...w', 'ww.ww', '.kkk.', '.kkk.'],
    treat_worm: () => ['..pp..', '.p..p.', 'p....p'],
    treat_corn: () => ['.g..', 'yyyg', 'yYyy', 'yyyy', '.yy.'],
    treat_bread: () => ['.oooo.', 'oOOOOo', 'oOOOOo', 'oooooo'],
    treat_apple: () => ['..g.', '.rr.', 'rrrr', 'rWrr', '.rr.'],
    treat_melon: () => ['gggggg', 'rrrrrr', 'rkrrkr', '.rrrr.'],
    treat_meat: () => ['..rrr.', '.rrRrr', 'rrRrrr', 'rrrrr.', 'wwr...', 'ww....'],
    treat_hay: () => ['y.y.y.', 'yyyyyy', '.oooo.', 'yyyyyy', 'y.y.y.'],
    treat_banana: () => ['....oy', '...yy.', '..yyy.', 'yyyy..', '.yy...'],
    treat_kelp: () => ['.g..g.', 'gg.gg.', '.gg.gg', 'gg.gg.', '.gg.g.', '..g...'],
    treat_shrimp: () => ['..rrr.', '.r...r', 'rRrr..', 'rrRr..', '.rrRr.', '...rr.'],
    treat_cake: () => ['..y..', '..r..', '.www.', 'ppppp', 'wwwww', 'ppppp'],
    cake: () => ['..y..y..', '..r..r..', '.wwwwww.', 'pppppppp', 'wwwwwwww', 'pppppppp'],
    cup: () => ['kkkkkk.', 'kwwwwkk', 'kwoowk.k', 'kwwwwkk', '.kkkk..'],
    litter: () => ['kkkkkkkkkkkkkk', 'kbyyyyyyyyyyBk', 'kbbbbbbbbbbbbk', '.kbbbbbbbbbbk.', '..kkkkkkkkkk..'],
    mooncake: () => ['.oooo.', 'oyyyyo', 'oyOOyo', 'oyyyyo', '.oooo.'],
    zongzi: () => ['..g..', '.ggg.', 'gwgwg', 'ggggg'],
    dumpling: () => ['.www.', 'wwwww', 'WwwwW'],
    candy: () => ['p.rrr.p', 'pprrrpp', 'p.rrr.p'],
    cookie: () => ['.ooo.', 'okoOo', 'ooook', '.ooo.'],
    egg: () => ['...ww...', '..wwww..', '.wwwwbw.', '.wwbwwww', 'wwwwwwbw', 'wbwwwwww', '.wwwwww.', '..wwww..'],
    egg_crack: () => ['...ww...', '..wkww..', '.wwkkbw.', '.wwbwkww', 'wwkwwwbw', 'wbwkwwww', '.wwwwww.', '..wwww..'],
    leaf: () => ['...gg', '..ggg', '.ggg.', 'ggg..', 'g....'],
    pebble: () => ['.ss.', 'ssSs', 'ssss'],
    feather: () => ['....w', '...ww', '..ww.', '.ww..', 'k....'],
    flower: () => ['.p.', 'pyp', '.p.', '.g.', '.g.'],
    shell: () => ['.ooo.', 'oOoOo', 'ooooo', '.o.o.'],
    starfrag: () => ['..y..', '.yyy.', 'yyWyy', '.yyy.', '..y..'],
    acorn: () => ['.oo.', 'oooo', 'yyyy', 'yyyy', '.yy.'],
    button: () => ['.rrr.', 'rkrkr', 'rrrrr', 'rkrkr', '.rrr.'],
  };
  const ITEMCOL = Object.assign({}, ICOL, { Y: '#fff0a0', t: '#7aa7c7', T: '#c7e3f5', P: '#ffd0e4', O: '#c08a5e', s: '#9a9aa6', S: '#d0d0da' });
  ITEMCOL.p = '#e88db4';

  function drawItem(ctx, name, x, y, s, arg) {
    const f = ITEM[name];
    if (!f) return [0, 0];
    const rows = f(arg);
    for (let j = 0; j < rows.length; j++)
      for (let i = 0; i < rows[j].length; i++) {
        const ch = rows[j][i];
        if (ch === '.') continue;
        ctx.fillStyle = ITEMCOL[ch] || '#000';
        ctx.fillRect(Math.round(x + i * s), Math.round(y + j * s), s, s);
      }
    return [rows[0].length, rows.length];
  }
  function itemSize(name, arg) {
    const f = ITEM[name];
    if (!f) return [0, 0];
    const r = f(arg);
    return [r[0].length, r.length];
  }

  // Buf -> canvas
  const _cache = new Map();
  let _tmp;
  function blit(ctx, buf, x, y, s, flip) {
    if (!_tmp) _tmp = document.createElement('canvas');
    if (_tmp.width !== buf.w || _tmp.height !== buf.h) { _tmp.width = buf.w; _tmp.height = buf.h; }
    const tctx = _tmp.getContext('2d');
    let img = _tmp.pixels;
    if (!img || img.width !== buf.w || img.height !== buf.h) {
      img = _tmp.pixels = tctx.createImageData(buf.w, buf.h);
    } else img.data.fill(0);
    let left = buf.w, right = 0, first = buf.d.length, last = -1;
    for (let i = 0; i < buf.d.length; i++) {
      const c = buf.d[i];
      if (c == null) continue;
      if (buf.inset) {
        // 上传这一帧时顺手记下最外侧的实像素，包括耳朵、饰物和长尾。
        const col = i % buf.w;
        if (col < left) left = col;
        if (col > right) right = col;
        if (i < first) first = i;
        last = i;
      }
      let rgb = _cache.get(c);
      if (!rgb) { rgb = [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)]; if (PP.grade) rgb = PP.grade(rgb[0], rgb[1], rgb[2]); _cache.set(c, rgb); }
      const k = i * 4;
      img.data[k] = rgb[0]; img.data[k + 1] = rgb[1]; img.data[k + 2] = rgb[2]; img.data[k + 3] = 255;
    }
    if (buf.inset && last >= 0) {
      buf.extent = {
        left: 16 + buf.inset - left, right: right + 1 - buf.inset - 16,
        top: 31 + buf.ty - Math.floor(first / buf.w), foot: Math.floor(last / buf.w) + 1 - buf.ty - 31,
      };
    }
    tctx.putImageData(img, 0, 0);
    ctx.imageSmoothingEnabled = false;
    if (buf.res) s /= buf.res; // 3D 体素宠物的缓冲区更细（1 像素里 2 格）
    y -= (buf.ty || 0) * s; x -= (buf.tx || 0) * s;
    if (flip) {
      ctx.save(); ctx.translate(x + buf.w * s, y); ctx.scale(-1, 1); ctx.drawImage(_tmp, 0, 0, buf.w * s, buf.h * s); ctx.restore();
    } else ctx.drawImage(_tmp, x, y, buf.w * s, buf.h * s);
  }

  // 资料卡给长耳、角和尾巴留同样宽的边。固定整数倍，不跟每一帧的轮廓忽大忽小。
  function blitProfile(ctx,buf) {
    if (!buf.inset) return blit(ctx,buf,0,0,4);
    const {width,height}=ctx.canvas;
    const s=Math.max(1,Math.floor(Math.min(width/buf.w,height/buf.h)));
    blit(ctx,buf,Math.round((width-W*s)/2),Math.round((height-(H-4)*s)/2),s);
  }

  // 自定义花色（照着自家宠物调）：底色 / 花纹 / 肚皮 + 花纹样式
  const _cp = new Map(), pixelCoats = new WeakMap();
  function tone(hex, k) {
    const n = parseInt(hex.slice(1), 16); const r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    const f = (v) => Math.max(0, Math.min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k)));
    return '#' + [f(r), f(g), f(b)].map((v) => v.toString(16).padStart(2, '0')).join('');
  }
  function customPal(sp, cu) {
    const key = sp + JSON.stringify(cu);
    if (_cp.has(key)) return _cp.get(key);
    const base = cu.base || '#ee9a4c', dark = cu.stripe || tone(base, -0.3), light = cu.belly || tone(base, 0.75);
    const pal = { base, dark, light, paw: cu.pattern === 'point' ? dark : light, inner: '#f2a3a0', nose: '#e2747c', pattern: cu.pattern || 'tabby', socks: dark, name: '自定义' };
    if (sp === 'dog' && pal.pattern === 'tabby') pal.pattern = 'urajiro';
    if (sp === 'penguin') { pal.inner = '#f0963a'; pal.nose = '#f0963a'; pal.paw = '#f0963a'; }
    const preset = PAL[sp] && Object.values(PAL[sp])[0];
    if (preset) {
      const c = {...preset, ...pal, inner:preset.inner, nose:preset.nose};
      if (preset.spine) { c.spine = dark; c.tip = light; }
      if (preset.wool) { c.wool = light; c.woolShade = tint(light,.18,0); }
      if (preset.mane) { c.mane = dark; c.mane2 = tint(dark,.18,1); }
      if (preset.wing) c.wing = dark;
      if (preset.shell) { c.shell = dark; c.rim = light; c.shell2 = tint(dark,.28,1); }
      if (preset.patch) c.patch = dark;
      if (preset.crest) c.crest = base;
      if (preset.tail) { c.tail = dark; c.tail2 = base; }
      if (preset.nose === preset.paw || preset.tail) c.paw = preset.paw;
      pixelCoats.set(pal, c);
    }
    _cp.set(key, pal);
    return pal;
  }

  var HP = { ell, rect, poly, outline, K, OUT, RIM, drawEye, lookX, blobFit, FACES: null };
  const STAND_IDLE = new Set(['lion', 'tiger', 'snowleopard', 'polarbear', 'brownbear', 'zebra', 'antelope', 'deer', 'cow', 'yak', 'alpaca', 'sheep', 'hippo', 'pig', 'capybara']);
  const STAND_WALK = new Set([...STAND_IDLE, 'cat', 'dog', 'fox', 'arcticfox', 'fennec']);
  PP.SPR = { HUMAN, STAND_IDLE, STAND_WALK, HP, customPal, tone, _h: { volume, outline, outlineSel, sceneRim, ell, rect, poly, flipV, shift, rot90, mirrorX, buried, drawHat }, W, H, PAD, Buf, PAL, drawPet, blinkEyes, blit, blitProfile, drawIcon, iconSize, drawItem, itemSize, ICONS };
})();
