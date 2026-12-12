// 田园的交互位置、实物轮廓和种植留空在同一处定义。存档和收获逻辑在 COUNTRY。
(function loadCountry3d() {
  const PP = window.PP, M = PP.g3.MAT;
  const TAU = Math.PI * 2, Z = 2.83 / 1.155;
  const NUT = '#694131', OAK = '#9b6641', HONEY = '#cd9357', OCHRE = '#dcad5b';
  const LEAF = '#547b40', MOSS = '#83a751', SPRING = '#aec865', SOIL = '#6d4934';
  const CREAM = '#f3dfad', JADE = '#477d76', BLUE = '#355563', RED = '#ba5741';
  const WOOL = '#f6ebcc', BEESWAX = '#eebc57', COPPER = '#bb7946', IRON = '#425160';
  const site = (pk, kind, i, u, v, nm, r) => ({pk, kind, i, u, v, nm, r});
  const plots = {
    coffee:[
      site(7140,'coffeeTree',0,13.2,32.1,'南坡咖啡树',.85),
      site(7141,'coffeeTree',1,13.4,26.2,'西坡咖啡树',.85),
      site(7142,'coffeeTree',2,18.8,25.6,'东坡咖啡树',.85),
      site(7143,'coffeeBed',0,12.65,20.3,'日晒床',1.9),
      site(7144,'coffeeMill',0,19.42,20.2,'手摇脱壳机',1.05)
    ],
    farm: [
      site(7100, 'wheat', 0, 13, 33, '南边麦田', 2.4),
      site(7101, 'wheat', 1, 13.8, 26.3, '西边麦田', 2.4),
      site(7102, 'wheat', 2, 20.5, 23.3, '北边麦田', 2.4),
      site(7103, 'mill', 0, 27.55, 28.4, '磨坊石磨', .84)
    ],
    garden: Array.from({length:6}, (_, i) => site(7110 + i, 'plot', i, i % 2 ? 19.9 : 13.7,
      26.8 - 3.6 * Math.floor(i / 2), '第' + (i + 1) + '块菜地', 1.95)).concat([
        site(7116,'pump',0,13.28,32.547,'灌溉水泵',1.48),
        site(7117,'compost',0,8.77,29.45,'堆肥箱',1.18)
      ]),
    orchard: [
      site(7120, 'fruit', 0, 20.7, 25.6, '苹果树', .72),
      site(7121, 'fruit', 1, 12.8, 23.3, '梨树', .72),
      site(7122, 'fruit', 2, 12.8, 33.6, '桃树', .72),
      site(7123, 'hive', 0, 36.7, 31.8, '北蜂箱', .93),
      site(7124, 'hive', 1, 36.7, 35.3, '南蜂箱', .93)
    ],
    pasture: [
      site(7130, 'nest', 0, 29.9, 38.6, '鸡窝', 1.08),
      site(7131, 'trough', 0, 21.4, 27.2, '奶牛食槽', 1.37),
      site(7132, 'fleece', 0, 13.5, 33.8, '梳毛台', 1.24)
    ]
  };
  const empty = [];
  const sites = id => plots[id] || empty;

  // 半宽、半深，只有半径的条目用圆。地块可踩，果树仅树干拦人，留出绕到枝下的位置。
  const shape = {coffeeTree:[.43],coffeeBed:[1.94,.96],coffeeMill:[1.04,.86],pump:[1.686, .77], compost:[1.347,.865],mill:[.846], fruit:[.42], hive:[.91, .75], nest:[1.08, .89],
    trough:[1.51, .61], fleece:[1.26, .82]};
  const planting = {coffeeTree:[2.82],wheat:[2.67, 2.87], plot:[2.46, 1.27], fruit:[4.795]};
  const barriers = {
    coffee:[],
    farm: [[9.68, 29.7, 9.68, 36.32], [10.73, 22.78, 15.85, 22.78], [17.28, 19.79, 23.24, 19.79]],
    garden: [[10.63, 18.16, 10.63, 27.87], [10.63, 17.84, 15.5, 17.84], [18.28, 17.84, 22.62, 17.84]],
    orchard: [[9.18, 28.76, 9.18, 35.56], [38.67, 30.43, 38.67, 36.64]],
    pasture: [[10.37, 22.66, 10.37, 34.83], [10.37, 22.66, 20.61, 22.66],
      [10.37, 37.82, 17.79, 37.82], [23.59, 23.16, 23.59, 27.61], [31.78, 39.43, 35.47, 39.43]]
  };
  // 进门后的动物草坪优先保留视线，工位与景物周边由本地花带收边。
  const lawn = {
    coffee:[[16.3,27.1,6.32,9],[22.33,34.4,3.73,4.3]],
    farm:[[20, 32.5, 4.12, 3.77], [15.87, 37.4, 2.88, 1.52], [30.46, 38.47, 3.7, 2.23]],
    garden:[[20, 32.5, 4.33, 3.69], [14.1, 32.4, 3.9, 3.2], [29.65, 38.62, 2.41, 2.08]],
    orchard:[[20, 32.5, 5.05, 3.89], [29.75, 39, 4.92, 3.82], [16.5, 37.75, 3.3, 2.89]],
    pasture:[[20, 32.5, 4.22, 3.69], [27.74, 39.24, 2.41, 1.56], [15.19, 29.4, 1.49, 1.74]]
  };
  const props = {
    coffee:[],
    farm:[[16.07, 37.41, 1.873, .911], [16.37, 29.247, .219], [30.46, 38.47, 1.978, 1.029], [28.674, 28.4, .342]],
    garden:[[14.59, 29.12, .221, .526], [19.01, 29.12, .221, .526]],
    orchard:[[14.74, 35.69, .767, .538], [29.75, 38.45, 1.562, .734]],
    pasture:[[15.19, 29.43, 1.626, .912], [12.88, 32.18, 1.263, .441], [19.37, 27.2, .435]]
  };
  const obstacle = {}, beds = {};
  for (const id of Object.keys(plots)) {
    obstacle[id] = [...props[id]];
    beds[id] = [...lawn[id], [23.91, 41.48, 8.63, 2.36]];
    for (const s of sites(id)) {
      if (shape[s.kind]) obstacle[id].push([s.u, s.v, ...shape[s.kind]]);
      if (planting[s.kind]) beds[id].push([s.u, s.v, ...planting[s.kind]]);
    }
    for (const [x, y, X, Y] of barriers[id])
      obstacle[id].push([(x + X) / 2, (y + Y) / 2, Math.abs(x - X) / 2 + .139, Math.abs(y - Y) / 2 + .139]);
  }
  function overlaps(list, u, v, r) {
    if (!list) return false;
    for (let i = 0; i < list.length; i++) {
      const b = list[i], x = Math.abs(u - b[0]), y = Math.abs(v - b[1]);
      if (b.length === 3) {
        if (x * x + y * y <= (r + b[2]) ** 2) return true;
      } else if (x <= b[2] + r && y <= b[3] + r &&
        Math.max(0, x - b[2]) ** 2 + Math.max(0, y - b[3]) ** 2 <= r * r) return true;
    }
    return false;
  }
  const solid = (id, u, v, r = 0) => overlaps(obstacle[id], u, v, r);
  const reserve = (id, u, v, r = 0) => solid(id, u, v, r + .48) || overlaps(beds[id], u, v, r + .34);
  const rand = (seed, n) => {
    const x = Math.sin(seed * 127.1 + n * 311.7) * 43758.5453;
    return x - Math.floor(x);
  };
  // 立柱沿着实地高差逐段调整，上下横杆共用端点。
  function fence(m, h, edge, dairy) {
    const [x, y, X, Y] = edge, n = Math.ceil(Math.hypot(X - x, Y - y) / 2.55);
    const point = i => {
      const u = x + (X - x) * i / n, v = y + (Y - y) * i / n;
      return [u, v, h(u, v)];
    };
    const post = dairy ? '#d6bc8c' : '#966643', beam = dairy ? '#ede1b3' : '#bd8b51';
    for (let i = 0; i <= n; i++) {
      const [u, v, z] = point(i), high = (dairy ? 3.34 : 2.64) + .105 * rand(x + y, i);
      m.box(u - .129, v - .129, z - .16, u + .129, v + .129, z + high, post, M.plank);
      m.cyl(u, v, z + high, z + high + .31, .179, .062, dairy ? RED : OAK, M.plank, 6);
      if (!i) continue;
      const [a, b, c] = point(i - 1);
      for (const lift of dairy ? [1.17, 2.69] : [1.06, 2.15]) {
        m.stem([a, b, c + lift], [u, v, z + lift], .117, .117, beam, M.plank, 6);
        if (X !== x) m.disc(u, v + .133, z + lift, .034, 'v', NUT, M.metal, 6);
      }
    }
  }
  // 橱柜等永久设施只建一次。随存档变化的部分另交给 products，避免浇一次水重建地形。
  const fixtures = {}, harvest = {}, motion = {}, landscape = {};
  function drawSites(m, id, h, o, group) {
    if(id==='coffee'){
      group=PP.COFFEE_GARDEN?.[group===fixtures?'fixtures':group===motion?'motion':'harvest'];
      if(!group)return;
    }
    const {ox, oy, oz, pick, sway} = m;
    const read = o.state || PP.COUNTRY?.state;
    for (const s of sites(id)) {
      const draw = group[s.kind];
      if (!draw) continue;
      m.at(ox + s.u, oy + s.v, oz + h(s.u, s.v)).pk(s.pk);
      draw(m, s, group === fixtures ? null : read?.(s), o);
      m.sway = sway;
    }
    m.at(ox, oy, oz).pk(pick);
  }
  function build(m, id, h, o = {}) {
    if (!plots[id]) return;
    for (const edge of barriers[id]) fence(m, h, edge, id === 'pasture');
    if(id==='coffee')PP.COFFEE_GARDEN?.landscape?.(m,h,o);
    if (landscape[id]) landscape[id](m, h, o);
    drawSites(m, id, h, o, fixtures);
  }
  function products(m, id, h, o = {}) {
    drawSites(m, id, h, o, harvest);
  }
  function dyn(m, id, h, o = {}) {
    if (id === 'orchard' || id === 'garden') {
      const env = PP.env?.get?.(), season = o.season || PP.season?.();
      const snowy = o.snowy ?? (season === 'winter' || env?.fx?.snow > .3);
      const phase = o.phase ?? env?.time?.phase;
      drawSites(m, id, h, {...o,season,snowy,phase}, motion);
      if (id === 'garden' && !snowy && o.work?.verb!=='pump') waterDrops(m, h, o.t || 0);
    }
    if(id==='coffee')drawSites(m,id,h,o,motion);
    if (id === 'pasture') pennants(m, o.t || 0);
    if (id === 'farm') {
      drawSites(m, id, h, o, motion);
      scarf(m, o.t || 0, 16.539, 29.418, h(16.37,29.247) + 5.463, 1.073, .211, RED);
    }
  }
  function local(m, u, v, z, draw) {
    const {ox, oy, oz, pick, sway} = m;
    m.at(ox + u, oy + v, oz + z);
    draw(m);
    m.at(ox, oy, oz).pk(pick);
    m.sway = sway;
  }
  const beam = (m, a, b, r, c = NUT, end = r, mat = M.plank, n = 5) => m.stem(a, b, r, end, c, mat, n);
  const shell = (m, x, y, rows, n = 7) => {
    for (let j = 1; j < rows.length; j++) {
      const [z, radius, color, mat = M.flat] = rows[j - 1], [Z, R] = rows[j];
      m.cyl(x, y, z, Z, radius, R, color, mat, n, j === rows.length - 1);
    }
  };
  // 叶脉向阳鼓起，叶缘拢成弧，尖端可垂落到叶根下。
  function leaf(m, x, y, z, a, len, w, rise, arch, color, vein) {
    const ca = Math.cos(a), sa = Math.sin(a);
    const pt = (u, v, h) => [x + ca * len * u - sa * w * v, y + sa * len * u + ca * w * v,
      z + rise * u + h * arch - Math.abs(v) * w * .96];
    const base = [x, y, z], ridge = pt(.51, 0, 1), tip = pt(1, 0, 0);
    for (const s of [-1, 1]) {
      const l = pt(.32, s * .94, .84), r = pt(.733, s * .73, .69);
      if (s < 0) {
        m.tri(base, l, ridge, color, M.leaf);
        m.quad(l, r, tip, ridge, color, M.leaf);
      } else {
        m.tri(base, ridge, l, vein || color, M.leaf);
        m.quad(ridge, tip, r, l, vein || color, M.leaf);
      }
    }
  }
  function rosette(m, p, n, r, ht, seed, dark = LEAF, light = MOSS) {
    for (let j = 0; j < n; j++) {
      const t = j / n, len = r * (1 - t * .53);
      leaf(m, ...p, j * 2.4 + seed, len, r * (.203 + t * .12), ht * (.31 + t * .79),
        ht * (.48 - t * .33), j % 3 ? dark : light, light);
    }
  }
  function daisy(m, x, y, z, r, color, seed, n = 6, center = OCHRE, tilt = .6) {
    const a = seed * 2.4, c = Math.cos(a), s = Math.sin(a), cs = Math.cos(tilt), sn = Math.sin(tilt);
    const at = (u, v, h) => [x + ((u * cs + h * sn) * c - v * s) * r, y + ((u * cs + h * sn) * s + v * c) * r,
      z + r * Z * (h * cs - u * sn)];
    const ring = (f, q, h) => at(q * Math.cos(f * TAU / n), q * Math.sin(f * TAU / n), h);
    const base = at(0, 0, -.06), tip = at(0, 0, .29);
    for (let i = 0; i < n; i++) {
      const mid = ring(i, .62, .14), end = ring(i, 1, .41);
      const l = ring(i - .46, .761, .33), b = ring(i + .46, .761, .33);
      m.quad(base, l, end, mid, color);
      m.quad(base, mid, end, b, color);
      m.tri(ring(i, .346, .154), ring(i + 1, .346, .154), tip, center);
    }
  }
  function petals(m, x, y, z, height, radius, color, seed) {
    const p = [x + Math.sin(seed) * .129, y + Math.cos(seed) * .14, z + height];
    beam(m, [x, y, z], p, .023, LEAF, .018, M.leaf, 4);
    rosette(m, [x, y, z], 4, .372, height * .647, seed);
    daisy(m, ...p, radius, color, seed);
  }
  // 扁平泥印、木轮辙、踩出的干草地。只在平整的作业区使用。
  function patch(m, x, y, z, rx, ry, col, seed, mat = M.soil) {
    const n = 17, edge = i => {
      const a = TAU * (i % n) / n, r = .825 + .204 * rand(seed, i % n);
      return [x + Math.cos(a) * r * rx, y + Math.sin(a) * r * ry, z];
    };
    for (let i = 0; i < n; i++) m.tri([x, y, z + .029], edge(i), edge(i + 1), col, mat);
  }

  // 反复出入的地面，边缘逐步露出草色。轻薄碎草不参与体素寻路。
  function wear(m,x,y,z,rx,ry,seed,wet=false) {
    const prev=m.sway, up=[0,0,1], center=[x,y,z+.048];
    const dark=wet?'#776846':'#9e7b47', light=wet?'#94aa60':'#b2ae60';
    const point=(a,r,b)=>[x+Math.cos(a)*rx*r,y+Math.sin(a)*ry*r,z+b];
    const edge=i=>point(i*TAU/19,.814+.213*rand(seed,i%19),.033);
    m.sway=.001;
    for(let i=0;i<19;i++) {
      m.triN(center,edge(i),edge(i+1),up,up,up,dark,light,light,M.soil);
      const [u,v,w]=point(i*2.4,.493+.694*rand(seed+2,i),.059);
      const c=Math.cos(i*3.44),s=Math.sin(i*3.44);
      m.tri([u,v,w],[u-.021*s+.049*c,v+.021*c+.049*s,w+.037],[u+.182*c,v+.182*s,w+.006],
        wet ? MOSS : i%3 ? '#e1bb67' : CREAM,M.leaf);
    }
    m.sway=prev;
  }

  // 麦田有垄、沟和压低的收割茬。谷粒和叶片共用风场，收割后不再摇晃。
  function furrow(m, x, y, a, b, z, high, col) {
    const p = (s, t, h, r) => [x + s * a * r, y + t * b * r, z + high * h];
    const edge = [[-.81,-1],[.81,-1],[1,-.82],[1,.82],[.81,1],[-.81,1],[-1,.82],[-1,-.82]];
    for (let i = 0; i < 8; i++) {
      const l = edge[i], r = edge[(i + 1) % 8];
      const a = p(...l, .76, .88), b = p(...r, .76, .88);
      m.quad(p(...l, 0, 1), p(...r, 0, 1), b, a, col, M.soil);
      m.tri(a, b, [x, y, z + high], col, M.soil);
    }
  }
  fixtures.wheat = m => {
    furrow(m, 0, 0, 2.59, 2.79, -.13, .26, '#795032');
    for (let i = -3; i <= 3; i++) furrow(m, i * .658, 0, .316, 2.554, .04, .249, '#94643a');
  };
  function grain(m, x, y, z, ht, seed, stage, rice = false) {
    const phase = seed * 2.4;
    const c = Math.cos(phase), s = Math.sin(phase), lean = (.128 + .17 * rand(seed, 1)) * ht / 3.4;
    const p = (f, r, d) => [x + c * f * lean - s * r, y + s * f * lean + c * r, z + ht * f + d];
    const ripe = stage === 3, stem = stage === 0 ? '#9e733d' : ripe ? '#c5993c' : '#759647';
    const leafCol = ripe ? '#ebc256' : '#99b456', g = stage === 0 ? .031 : .018;
    beam(m, [x, y, z], p(1, 0, 0), g, stem, g, M.leaf, 3);
    if (stage === 0) return;
    for (const side of [-1, 1]) {
      const f = side < 0 ? .52 : .26;
      leaf(m, ...p(f, 0, 0), phase + side * 1.24, .317, .064, .53, .548, stem, leafCol);
    }
    if (stage < 2) return;
    const top = p(1, 0, 0), crop = ripe ? (rice ? '#f5db8e' : '#f7cc61') : '#b6c670';
    const offset = rice ? .381 : .092 + rand(seed, 7) * .147;
    const pt = (f, d, w = 0) => [top[0] + c * (f * offset + w) - s * d, top[1] + s * (f * offset + w) + c * d,
      top[2] + f * (rice ? .77 - f * 1.18 : .821)];
    // 穗从两侧交替抽出。每粒有侧棱和背光面，细芒会随穗头一同弯曲。
    for (let i = 0; i < 7; i++) {
      const side = i%2 ? -1 : 1, f = i/8, w = 1.09-.064*i;
      const u = (rice ? .047 : .063)*side*w, width = (rice ? .039 : .054)*w;
      const a = pt(f,-.018*side), l = pt(f+.156,u,-width), b = pt(f+.347,u*1.135);
      const r = pt(f+.134,u,width), mid = pt(f+.241,-.009*side);
      m.tri(a,l,r,crop); m.tri(l,b,r,i%3 ? crop : leafCol);
      m.tri(l,mid,b,leafCol); m.tri(r,b,mid,crop);
      if (!rice && i%2===0) m.tri(l,pt(f+.624,u*1.543),pt(f+.268,u,-width*.734),crop);
    }
    m.tri(pt(.809,-.046),pt(.824,.052),pt(1.283,.014),crop);
  }
  harvest.wheat = (m, site, state) => {
    const st = state?.stage ?? 0;
    m.sway = st ? .37 : 0;
    for (let i = -3; i <= 3; i++) for (let j = 0; j < 13; j++) {
      const seed = (i + 4) * 39 + j + site.i * 163;
      const x = i * .658 + (rand(seed, 2) - .5) * .247, y = (j - 6) * .386 + .172 * rand(seed, 6);
      const ht = [.25, .84, 1.86, 2.467][st] * (.84 + .29 * rand(seed, 3));
      grain(m, x, y, .15, ht, seed, st);
      if (st>0) {
        // 同一粒麦分蘖成丛，保留垄沟和收割后露出的茬。
        const a=seed*2.4, c=Math.cos(a), s=Math.sin(a), stem=st===3?'#cba43d':'#7b9b4e';
        const u=x+c*.177, v=y+s*.187, z=.15+ht*.726;
        m.tri([x,y,.15],[u-.036*s,v+.036*c,z*.78],[u,v,z+.471],stem,M.leaf);
        leaf(m,x,y,.186,a+.526,.363,.071,ht*.62,.558,stem,st===3?'#dfb644':'#aabc66');
        if (st>=2 && seed%3) {
          const light=st===3?'#edc25c':'#b6c86f';
          const p=[u+c*.186,v+s*.186,z+.963];
          m.tri([u,v,z-.16],[u+c*.064-.098*s,v+s*.064+.098*c,z+.374],p,light);
          m.tri([u,v,z-.16],[u+c*.084+.085*s,v+s*.084-.085*c,z+.372],p,stem);
        }
      }
    }
  };

  // 磨坊侧石磨原有两层石盘，叠上木枋、料斗和出料槽，入口正中留空。
  // 磨坊里的一对磨石由建筑生成。下盘与出粉槽固定，磨齿和摇柄随实际工作进度转动。
  fixtures.mill = m => {
    m.cyl(0, 0, 2.568, 2.766, .834, .817, '#aa9d88', M.stone, 12);
    m.cyl(0, 0, 2.763, 2.902, .25, .22, NUT, M.plank, 7);
    m.cyl(0, 0, 3.024, 3.243, .103, .355, HONEY, M.plank, 7, true, SOIL);
    for (const z of [.212,1.179,1.392,2.395]) m.cyl(0,0,z,z+.099,.834,.834,IRON,M.metal,12,false);
    // 木槽倾向外侧，粉落在靠近下盘的接粉盆里。
    const chute = (y,z) => [1.157,y,1.189+z];
    m.quad([.724,-.213,1.37],chute(-.213,0),chute(.213,0),[.724,.213,1.37],OAK,M.plank);
    for (const s of [-1,1]) {
      const y=s*.193;
      beam(m,[.729,y,1.472],chute(y,.102),.053,HONEY,.054,M.plank,5);
      beam(m,[.769,y,.711],chute(y,-.024),.031,NUT);
    }
    shell(m,1.124,0,[[.132,.193,BLUE,M.flat],[.269,.229,JADE,M.flat],[.551,.301,CREAM,M.flat],
      [.646,.334,JADE,M.flat],[.703,.323]],9);
    m.cyl(1.124,0,.688,.714,.293,.292,'#c9a77b',M.flat,9);
    m.ball(1.124,0,.721,.229,.116,'#edd9ae',M.flat,4,7);
  };
  // 机械和前爪从同一个铰点求落手位置，动作进度 f 按 0 到 1 计算。
  const millTurn = f => TAU*f*f*(3-2*f);
  function millGrip(f) {
    const a=millTurn(f);
    return [-Math.sin(a)*.612,Math.cos(a)*.612,3.29];
  }
  motion.mill = (m, site, state, o) => {
    const active = o.work?.verb === 'grind' && o.work.pk === site.pk;
    const f = active ? Math.max(0,Math.min(1,o.progress || 0)) : 0;
    const turn = millTurn(f);
    for (let i=0;i<12;i++) {
      const a = TAU*i/12+turn, c = Math.cos(a), s = Math.sin(a);
      const pt = (x,y,z) => [x*c-y*s,x*s+y*c,2.786+z];
      m.quad(pt(.254,0,0),pt(.758,.124,0),pt(.759,.152,0),pt(.254,.032,0),'#6d6256',M.rock);
      m.tri(pt(.411,.109,.003),pt(.621,.133,.003),pt(.642,.164,.003),'#d0c2a6',M.flat);
    }
    const handle = (v,z) => [-Math.sin(turn)*v,Math.cos(turn)*v,z];
    beam(m,handle(-.331,2.973),handle(.688,2.973),.101,OAK,.101,M.plank,7);
    const grip = millGrip(f);
    shell(m,grip[0],grip[1],[[2.925,.079,COPPER,M.metal],[3.125,.094,NUT,M.plank],
      [3.38,.115,HONEY,M.plank],[3.526,.093,COPPER,M.metal],[3.585,.062]],7);
    if (f>.143 && f<.975) {
      const pour=(f-.143)/.832;
      for (let k=0;k<28;k++) {
        const r=(7*pour+k/28)%1, y=.129*Math.sin(k*2.4);
        const x=.804+Math.min(.396,r*.594), z=1.434-.212*r-.437*Math.max(0,(r-.601)/.399)**2;
        const size = .009 + .009*rand(11,k);
        m.tri([x-size,y-size,z-.022],[x+size,y,z+.069],[x+size,y+size,z-.018],k%3?WOOL:CREAM,M.flat);
        m.tri([x-size,y+size,z-.022],[x+size,y,z+.069],[x+size,y-size,z-.018],CREAM,M.flat);
      }
    }
  };
  harvest.mill = (m, site, state) => {
    if (state?.stage !== 3) return;
    m.ball(0, 0, 3.252, .304, .127, OCHRE, M.flat, 3, 7);
    for (let j = 0; j < 15; j++) {
      const a = j * 2.4, r = .037 + .18 * (j / 15);
      m.ball(Math.cos(a) * r, Math.sin(a) * r, 3.362 - .084 * j/15, .045, .058, j % 2 ? CREAM : '#efbf53', M.flat, 3, 4);
    }
  };
  function millLoft(m) {
    // 轮轴高 18.6，伸到磨坊正面 3.96 处。坡檐给帆骨留出余量。
    const W = 1.51, y = 2.74;
    m.box(-W, -.26, 11.62, W, y, 19.97, '#e6ce9c', M.plaster);
    m.gable(-W - .07, -.45, W + .07, y + .1, 19.96, 2.587, 'v', '#984f3a', M.tile, .233, '#e1ba7e', M.plank);
    for (const s of [-1, 1]) {
      for (const b of [-.26, y]) m.box(W * s - .095, b - .098, 12, W * s + .095, b + .098, 20.11, NUT, M.plank);
      for (const h of [15.88, 19.88]) m.box(W * s - .083, -.34, h - .179, W * s + .083, y, h + .168, OAK, M.plank);
      beam(m, [W * s, y + .102, 18.14], [s * .204, y + .102, 15.6], .091, OAK);
      beam(m, [1.607 * s, y + .245, 19.812], [0, y + .245, 22.619], .124, NUT);
      // 窗叶和外框做在两面侧墙上，侧看有进深。
      m.box(W * s - .03, .456, 16.29, W * s + .03, 1.895, 19.486, BLUE, M.glass);
      for (let i = 0; i < 4; i++) m.box(W * s - .095, .443, 16.265 + i * .836,
        W * s + .095, 1.91, 16.554 + i * .836, HONEY, M.plank);
    }
    for (const z of [15.53, 19.69]) m.box(-W, y, z, W, y + .157, z + .33, NUT, M.plank);
    m.box(-.411, y, 15.41, .411, y + .224, 19.73, OAK, M.plank);
    m.box(-W,y,12.366,W,y+.138,12.663,NUT,M.plank);
    for (const side of [-1,1]) {
      beam(m,[W*side,y+.076,12.604],[side*.466,y+.076,15.608],.087,OAK);
      m.box(side*.37-.076,y+.013,12.571,side*.37+.076,y+.137,15.561,OAK,M.plank);
    }
    m.box(-.313,y+.019,12.775,.313,y+.107,15.315,BLUE,M.glass);
    for (let j=0;j<4;j++) m.box(-.312,y+.104,12.918+j*.583,.312,y+.178,13.114+j*.583,HONEY,M.plank);
    m.disc(0, y + .232, 18.6, .599, 'v', NUT, M.plank, 18);
    m.disc(0, y + .25, 18.6, .461, 'v', OCHRE, M.metal, 18);
    m.disc(0, y + .26, 18.6, .359, 'v', IRON, M.metal, 18);
    m.cyl(0, 1.32, 22.94, 25.22, .051, .041, COPPER, M.metal, 6);
    m.ball(0, 1.32, 25.225, .109, .275, OCHRE, M.metal, 4, 7);
    m.tri([0, 1.32, 24.94], [0, 1.32, 23.74], [1.34, 1.36, 24.68], RED, M.cloth);
  }
  landscape.farm = (m, h, o) => {
    local(m, 30, 28, h(30, 28), millLoft);
    local(m, 30.46, 38.47, h(30.46, 38.47), m=>{
      cart(m);
      if (!o.snowy) for (const side of [-1,1]) {
        const y=.883*side;
        wear(m,-.537,y,0,1.642,.312,28+side);
        m.quad([.037,y-.044,.077],[.037,y+.047,.077],[-2.236,y+.303,.078],[-2.321,y+.267,.077],'#9f8251',M.soil);
      }
    });
    local(m, 16.37, 29.247, h(16.37, 29.247), scarecrow);
    local(m, 16.07, 37.41, h(16.07, 37.41), m => {
      if (o.snowy) patch(m,0,0,.031,2.046,1.037,'#987546',12);
      else wear(m,0,0,0,2.652,1.484,12);
      for (const [x,y,r,ht] of [[-.86,.132,.683,3.949],[.24,-.196,.616,3.678],[1.29,.161,.418,3.12]])
        hay(m,x,y,0,r,ht,23);
    });
    if (o.snowy) return;
    border(m,h,10.232,36.668,4.604,.221,[CREAM,RED,'#6284b4'],15,92);
    border(m,h,9.2,24.2,0,11.9,[RED,RED,'#d2c98a'],21,43);
    border(m,h,34.63,31.8,.486,5.728,[CREAM,OCHRE],14,73);
  };

  // 六畦菜园。框宽留出相邻两畦之间的通道，号牌固定在畦角，空地也能指向。
  fixtures.plot = (m, site) => {
    m.box(-2.34, -1.156, -.12, 2.34, 1.156, .302, SOIL, M.soil);
    for (const s of [-1, 1]) {
      m.box(-2.4, 1.172 * s - .06, -.031, 2.4, 1.172 * s + .06, .511, OAK, M.plank, HONEY);
      m.box(2.334 * s - .063, -1.142, -.031, 2.334 * s + .063, 1.142, .511, OAK, M.plank, HONEY);
      for (const d of [-1, 1]) {
        const x = 2.298 * s, y = 1.144 * d;
        m.box(x - .113, y - .103, -.067, x + .113, y + .103, .712, NUT, M.plank, HONEY);
        m.disc(x, y + .106*d, .44, .038, 'v', IRON, M.metal, 5);
      }
    }
    const x = 1.865, y = .934;
    m.box(x - .061, y - .061, .32, x + .061, y + .061, 2.497, OAK, M.plank);
    m.box(x - .396, y, 1.247, x + .396, y + .102, 2.36, HONEY, M.plank);
    m.box(x - .354, y + .087, 1.364, x + .354, y + .122, 2.243, JADE, M.flat);
    for (let i = 0; i <= site.i; i++) m.disc(x - .187 + .187 * (i % 3), y + .131,
      2.022 - .41 * Math.floor(i / 3), .062, 'v', CREAM, M.flat, 7);
  };
  function beanPole(m) {
    for (const x of [-1.855, -.006, 1.855]) {
      for (const side of [-1, 1]) beam(m, [x, .766 * side, .411], [x, -.124 * side, 5.44], .049, HONEY, .044);
      m.cyl(x, 0, 4.532, 4.86, .109, .11, NUT, M.cloth, 5);
    }
    beam(m, [-2.063, 0, 4.934], [2.063, 0, 4.934], .069, OAK);
    for (const z of [1.87, 3.292]) for (const side of [-1, 1]) {
      const y = side * (.825 - z * .173);
      beam(m, [-1.895, y, z], [1.895, y, z], .028, '#d8be91', .028, M.cloth, 4);
    }
  }
  function cucurbit(m,x,y,z,pumpkin,seed) {
    const r=.361+.132*rand(seed,11), ht=r*(pumpkin?1.857:2.138);
    const center=z+ht*.916, twist=seed*2.4, lobes = pumpkin ? 9 : 7, n = 3*lobes;
    // 南瓜的每一瓣向内收口，西瓜保留浅黄的接地面和错位条纹。
    const ring = j => Array.from({length:n},(_,i) => {
      const a=twist+i*TAU/n+(pumpkin?0:.193*Math.sin(j*.982+seed));
      const b=j*Math.PI/6, lobe=pumpkin && i%3===0;
      const q=r*Math.sin(b)*(pumpkin?(lobe ? .878 : 1.062):1);
      const d=j===6 && pumpkin ? .194*ht : 0;
      return [x+Math.cos(a)*q*(pumpkin?1:1.136), y+Math.sin(a)*q, center-ht*Math.cos(b)-d];
    });
    let low = ring(0);
    for (let j=1;j<=6;j++) {
      const high=ring(j);
      for (let i=0;i<n;i++) {
        const k=(i+1)%n, col=pumpkin ? (i%3===1 ? '#f09a41' : i%3 ? '#e88432' : '#db7126') :
          (j===1 ? '#a2b953' : i%3 ? '#67974a' : '#3b6f43');
        if (j>1) m.tri(low[i],low[k],high[k],col);
        if (j<6) m.tri(low[i],high[k],high[i],col);
      }
      low=high;
    }
    const top=center+ht*(pumpkin ? .804 : 1);
    const c=Math.cos(twist),s=Math.sin(twist);
    const p=[x,y,top-.054], elbow=[x+.044*c,y+.039*s,top+.243], end=[x+.139*c,y+.138*s,top+.287];
    beam(m,p,elbow,.076,'#557044',.046,M.bark);
    beam(m,elbow,end,.048,'#667e43',.036,M.bark);
    leaf(m,...elbow,twist+.417,.326,.106,.137,.187,'#6c963e','#8bb149');
    const curl = a => [end[0]-.068*Math.sin(a)*s+a*.013*c,end[1]+.068*Math.sin(a)*c+a*.014*s,end[2]+.163*(1-Math.cos(a))];
    for(let k=0;k<9;k++) beam(m,curl(k*.8),curl((k+1)*.8),.012,'#89a845',.011,M.leaf,3);
  }
  function sunflower(m,x,y,z,seed) {
    // 向日葵向南偏东，花盘正面鼓起。盘缘细管花沿黄金角排开。
    const t = 1.47 + .73*(rand(seed,2)-.5), c=Math.cos(t), s=Math.sin(t);
    const tilt = 1.092 + rand(seed,5)*.193, ct=Math.cos(tilt), st=Math.sin(tilt);
    const scale = .405 + .072*rand(seed,3);
    const p = (a,r,h) => {
      const u = Math.cos(a)*r, v = Math.sin(a)*r;
      return [x+scale*((u*ct+h*st)*c-v*s),y+scale*((u*ct+h*st)*s+v*c),z+scale*Z*(h*ct-u*st)];
    };
    const center=p(0,0,.273), back=p(0,0,-.162);
    const n=17;
    for (let i=0;i<n;i++) {
      const a=i*TAU/n,b=(i+1)*TAU/n;
      const L=p(a,.418,.056), R=p(b,.418,.056), P=p(a,.342,.191), Q=p(b,.342,.191);
      m.tri(center,P,Q,i%2 ? '#84472a' : '#97552d');
      m.quad(L,R,Q,P,i%2 ? '#b8732b' : '#b06822');
      m.tri(back,R,L,LEAF,M.leaf);
      const q=a+.184, col=i%4 ? '#ffd053' : '#edac31';
      const tip=p(q,.882+.137*rand(seed,i),.147+.095*Math.sin(i*2.4));
      const mid=p(q,.716,.194), l=p(q-.163,.693,.122), r=p(q+.166,.72,.126);
      m.quad(L,l,tip,mid,col);
      m.quad(mid,tip,r,R,i%2 ? '#f2b539' : '#ffc039');
      m.tri(L,mid,R,'#df9122');
      if (i%2) m.tri(L,p(a,.807,-.101),R,'#e59524');
    }
    for (let j=0;j<26;j++) {
      const a=j*2.39996, q=.064+.241*Math.sqrt(j/25), h=.282-.238*q;
      m.tri(p(a-.023/q,q,h),p(a+.023/q,q,h),p(a,q+.039,h+.016),j%4 ? '#dfa747' : '#552c1e');
    }
  }
  function bloom(m, p, crop, color, seed) {
    const [x,y,z] = p;
    if (crop === 'sunflower') return sunflower(m,x,y,z,seed);
    const rose = crop === 'rose', n = rose ? 11 : 6;
    const h = rose ? .332 : .536, phase = seed*2.4;
    m.ball(x,y,z,.132,h,color,M.flat,4,7);
    for (let i=0;i<n;i++) {
      const t=i/n, a=phase+i*2.4, c=Math.cos(a), s=Math.sin(a), r=rose ? .259-.146*t : .184+.047*(i%2);
      const q = (d,w,h)=>[x+(c*d-s*w)*r,y+(s*d+c*w)*r,z+h];
      const top=rose ? .174+.284*t : .438+.142*rand(seed,i);
      const base=q(.16,0,-h),mid=q(1.132,0,-.021),lip=q(rose?1.27:.768,.16,top);
      const col = rose ? ['#bb3a43','#e85552','#f68274'] : [color,'#f27782','#ffb2a0'];
      const l=q(.763,-.754,.119),r0=q(.762,.735,.061);
      m.quad(base,l,lip,mid,col[i%2]);
      m.quad(base,mid,lip,r0,col[1+i%2]);
      m.tri(l,q(.854,-.537,top*.894),lip,col[2]);
    }
    for(let i=0;i<5;i++) leaf(m,x,y,z-h,phase+i*1.256,.133,.056,.169,.07,LEAF,MOSS);
  }
  function grow(m, crop, p, st, seed) {
    const [x, y, z] = p, ready = st === 3;
    const plant = PP.LIFE?.PL?.[crop], [dark, light, col] = plant?.c || [LEAF, MOSS, RED];
    if (!st) {
      m.ball(x, y, z, .066, .104, '#dfb473', M.flat, 3, 5);
    } else if (st === 1) {
      rosette(m, p, 3, .208, .628, seed, dark, light);
    } else if (crop === 'wheat' || crop === 'rice') {
      grain(m, x, y, z, ready ? 2.72 : 1.61, seed, st, crop === 'rice');
    } else if (crop === 'corn' || crop === 'sunflower') {
      const tall=(ready?5.235:3.24)*(.846+.243*rand(seed,3));
      const dx=.195*(rand(seed,8)-.5),dy=.226*(rand(seed,4)-.5);
      const at=t=>[x+dx*t*t,y+dy*t*t,z+tall*t];
      beam(m,p,at(.568),.074,dark,.061,M.leaf);
      beam(m,at(.568),at(1),.061,dark,.042,M.leaf);
      const corn = crop === 'corn';
      for (let i=0;i<7;i++) {
        const a=seed+i*2.53+.074*rand(seed,i), f=.152+i*.097;
        leaf(m,...at(f),a,corn ? .779 : .563,corn ? .118 : .189,.084+.136*i,.47+.053*i,dark,light);
      }
      if (!ready) return;
      if (corn) {
        for (const side of [-1,1]) {
          const [u,v,h]=at(.546+side*.134+.047*rand(seed,2));
          const X=u+.139*side,Y=v+.093;
          shell(m,X,Y,[[h-.574,.029,dark,M.leaf],[h-.491,.114,col],[h+.241,.121,col],
            [h+.483,.078,'#f5ce62'],[h+.567,.034]],7);
          for (let j=0;j<5;j++) {
            const b=h-.313+j*.154,r=.124-.013*Math.max(0,j-3);
            m.cyl(X,Y,b,b+.055,r,r,j%2?'#dda744':'#edb946',M.flat,7,false);
          }
          for (let j=0;j<3;j++) {
            leaf(m,u,v,h-.583,(side>0 ? .193 : 2.949)+(j-1)*.65,.312,.109,.616+.151*j,.179,dark,light);
            beam(m,[X,Y,h+.491],[X+side*.036*j,Y+.039*(j-1),h+.786-.068*j],.014,'#c47d35',.009,M.leaf,3);
          }
        }
        const top=at(1);
        for(let j=-1;j<=1;j++) {
          const p=[top[0]+.187*j,top[1]+.064*j,top[2]+.654-.166*Math.abs(j)];
          beam(m,at(.956),p,.024,OCHRE,.011,M.leaf,4);
          for (let k=1;k<4;k++) {
            const u=p[0]-.026*j*k, v=p[1]-.009*j*k, h=p[2]-.13*k;
            m.tri([u,v,h],[u+.064,v,h+.116],[u-.056,v+.013,h+.137],'#edc268',M.leaf);
          }
        }
      } else bloom(m,at(1),crop,col,seed);
    } else if (crop === 'melon' || crop === 'pumpkin') {
      const root = [x-.315,y,z];
      rosette(m,root,7,.562,1.08,seed,dark,light);
      const side = y>0 ? -1 : 1;
      const vine = f=>[root[0]+.934*f, y+side*.387*Math.sin(f*Math.PI), z+.064+.088*Math.sin(f*7.28)];
      for (let i=0;i<5;i++) beam(m,vine(i/5),vine((i+1)/5),.029,dark,.024,M.leaf,4);
      for (let j=0;j<3;j++) leaf(m,...vine(.24+j*.262),seed+j*2.4,.322,.157,.16,.238,dark,light);
      if (ready) cucurbit(m,x+.109,y,z,crop === 'pumpkin',seed);
      else daisy(m,...vine(.61),.171,'#ffcd6f',seed);
    } else if (crop === 'cabbage') {
      // 外叶包住菜心，每片都从根部沿球面翻回。避免用一个大球穿破叶缘。
      const r=(ready ? .381 : .258)*(.928+.155*rand(seed,12));
      rosette(m,p,7,r*1.404,r*1.698,seed,dark,light);
      m.ball(x,y,z+r*1.957,r*.632,r*1.441,col,M.leaf,5,7);
      for (let i=0;i<9;i++) {
        const t=i/8,a=seed*2.43+i*2.4;
        const f=(d,w,h)=>[x+Math.cos(a+w)*d*r,y+Math.sin(a+w)*d*r,z+h*r];
        const base=f(.293,0,.142);
        const tip=f(1.072-1.091*t,.083,1.683+2.016*t);
        const middle=f(1.183-.421*t,.053,1.038+1.658*t);
        for (const k of [-1,1]) {
          const l=f(1.044-.32*t,k*.755,.763+1.526*t);
          const b=f(1.074-.516*t,k*.603,1.421+1.85*t);
          const color = i<3 ? dark : i<6 ? light : col;
          m.quad(base,l,b,middle,color,M.leaf);
          m.tri(middle,b,tip,i<5 ? light : col,M.leaf);
        }
      }
    } else if (plant?.shape === 'root') {
      const top = z + (ready ? .299 : .088);
      if (ready) m.ball(x, y, z + .071, crop === 'carrot' ? .167 : .234, .435, col, M.flat, 4, 7);
      if (crop === 'onion') {
        for (let j = 0; j < 6; j++) beam(m, [x, y, top], [x + .239 * Math.sin(j), y + .245 * Math.cos(j), top + .967 + rand(seed, j)], .036, light, .012, M.leaf, 4);
      } else rosette(m, [x, y, top], 7, .434, ready ? 1.221 : .773, seed, dark, light);
      if (ready && crop === 'potato') petals(m, x, y, top, 1.38, .19, '#dfcaf8', seed);
    } else if (crop === 'berry') {
      rosette(m, p, 9, .49, 1.411, seed, dark, light);
      for (const side of [-1,1]) {
        const u = x+.239*side, v = y+.213, k = z + .813+.231*rand(seed,side);
        beam(m,p,[u,v,k],.021,dark,.016,M.leaf,4);
        if (!ready) daisy(m,u,v,k,.174,CREAM,seed);
        else {
          shell(m,u,v,[[k-.631,.037,'#ad3640'],[k-.267,.153,col],[k-.109,.164,'#e95141'],[k,.104]],7);
          rosette(m,[u,v,k-.033],5,.16,.071,seed,LEAF,MOSS);
          for (let j=0;j<7;j++) {
            const a=j*2.4, dz=.139+(j%3)*.117, r=.165-.024*(j%3);
            const c=Math.cos(a),s=Math.sin(a);
            m.tri([u+c*r-.017*s,v+s*r+.017*c,k-dz],[u+c*r+.017*s,v+s*r-.017*c,k-dz],
              [u+c*(r-.013),v+s*(r-.013),k-dz-.087],CREAM);
          }
        }
      }
    } else if (crop === 'rose' || crop === 'tulip' || crop === 'lavender') {
      const high = (ready ? 2.71 : 1.51) * (.876 + .207 * rand(seed, 3));
      rosette(m, p, 6, .426, high * .567, seed, dark, light);
      if (crop === 'lavender') {
        for (let j = -1; j <= 1; j++) {
          const tip = [x + .187 * j, y, z + high - .432 * Math.abs(j)];
          beam(m, p, tip, .016, dark, .014, M.leaf, 4);
          if (ready) {
            for(let k=0;k<4;k++) {
              const a=tip[2]+k*.183;
              m.cyl(tip[0],tip[1],a,a+.218,.081-.009*k,.05-.007*k,k%2?col:'#8d6bbe',M.leaf,5);
            }
          }
        }
      } else {
        beam(m, p, [x, y, z + high], .029, dark);
        if (ready) bloom(m, [x, y, z + high], crop, col, seed);
      }
    } else {
      const climbing = plant?.shape === 'vine', high = (climbing ? 4.349 : 2.477) *
        (ready ? 1 : .78)*(.891+.192*rand(seed,5));
      const pt = t => [x + .089 * Math.sin(seed + 8 * t), y * (climbing ? 1 - .91 * t : 1), z + high * t];
      let prev = p;
      for (let i = 0; i < 7; i++) {
        const q = pt((i + 1) / 7), a = seed + i * 2.4;
        beam(m, prev, q, .042, dark, .034, M.leaf, 4);
        leaf(m, ...q, a, .386, .179, .134 + i * .077, .21, dark, light);
        if (!climbing) leaf(m, ...q, a + 2.18, .456, .162, .137, .21, dark, light);
        prev = q;
      }
      if (!ready) return;
      if (crop === 'tea') {
        rosette(m, prev, 5, .33, .836, seed, light, col);
        daisy(m, prev[0], prev[1], prev[2] + .272, .168, CREAM, seed);
        return;
      }
      for (const s of [-1, 1]) {
        const origin = pt((s<0 ? .439 : .771)+.121*rand(seed,s));
        const X = origin[0]+(.12+.119*rand(seed,8))*s;
        const Y = origin[1]+(y<0?-.171:.171), H=origin[2]-.039-.137*rand(seed,s+4);
        beam(m, origin, [X, Y, H], .023, LEAF, .021, M.leaf, 4);
        if (crop === 'grape' || crop === 'blueberry') {
          for (let k = 0; k < 6; k++) {
            const r = (6 - k) * .026;
            m.ball(X + r * Math.cos(k*2.4), Y + r * Math.sin(k*2.4), H - k * .116, .098, .238, col, M.flat, 3, 5);
          }
        } else if (crop === 'pea') {
          for (let k = 0; k < 3; k++) m.ball(X + s*.056*k, Y, H - k*.256, .083, .218, col, M.leaf, 4, 5);
        } else {
          const tall = crop === 'eggplant', k=.818+.216*rand(seed,6+s), h=(tall ? .645 : .384)*k;
          m.ball(X,Y,H-h,(tall ? .146 : .189)*k,h,crop==='pepper' && s<0? RED:col,M.flat,5,8);
          rosette(m, [X, Y, H-.074], 4, .143, .112, seed);
        }
      }
    }
  }
  harvest.plot = (m, site, state) => {
    const wet = !!state?.wet, crop = state?.crop;
    for (const side of [-1, 1]) {
      furrow(m, 0, .52 * side, 2.269, .519, .257, .271, wet ? '#533727' : '#97643d');
      // 撒开的细土、秸秆和种穴沿垄起伏。浇水后的沟色较深，低处留小片水光。
      for (let i=0;i<23;i++) {
        const key=site.i+side*38, x=-1.947+3.884*rand(key,i), t=rand(i,key+4)-.5;
        const y=side*(.509+t*.776), z=.528-.067*Math.max(Math.abs(x)/1.982,Math.abs(t)*1.769);
        const c=wet ? i%2?'#422c21':'#604334' : i%3?'#714832':'#c38e57';
        if (i%5 === 1) m.tri([x-.089,y,z+.013],[x+.107,y+.071,z+.021],[x+.047,y+.024,z+.034],
          wet ? '#876b49' : '#cfa46f', M.flat);
        else {
          const a=[x-.069,y-.019,z-.012], b=[x+.074,y-.046,z-.006], p=[x,y,z+.081], q=[x+.009,y+.047,z];
          m.tri(a,b,p,c,M.soil);m.tri(b,q,p,c,M.soil);m.tri(q,a,p,c,M.soil);
        }
      }
      for (let j=0;j<4;j++) {
        const x=(j-1.5)*.983,y=side*.533;
        if (!state) patch(m,x,y,.529-.038*Math.abs(x),.147,.101,'#67452d',site.i+j);
        if (wet) patch(m,x+.096*side,side*.133,.489,.252,.069,'#66807a',site.i+j,M.water);
      }
    }
    if (!state) return;
    if (['pea', 'tomato', 'grape'].includes(crop) && state.stage >= 2) beanPole(m);
    const n = ['wheat','rice'].includes(crop) ? 9 : ['melon','pumpkin', 'corn','sunflower'].includes(crop) ? 3 : 4;
    m.sway = state.stage > 0 && !['melon', 'pumpkin', 'cabbage'].includes(crop) ? .132 : 0;
    for (const side of [-1, 1]) for (let i = 0; i < n; i++) {
      const seed = 41 * site.i + i + side * 13;
      const x = (i+.5-n*.5)*(4.06/n) + (rand(seed,5)-.5)*(n>=8 ? .128 : .271);
      const y = side*(.417+.194*rand(seed,2));
      grow(m,crop,[x,y,.496],state.stage,seed);
    }
  };

  // 苹果开张、梨树直立、桃树低矮。果柄与树叶共用枝梢点，果子不随镜头转动。
  function boughs(s, fn) {
    const i = s.i, n = [7, 6, 8][i];
    for (let j = 0; j < n; j++) {
      const a = TAU * j / n + i * .42 + .348 * rand(i + 21, j);
      const d = [2.14, 1.67, 2.44][i] * (.752 + .38 * rand(9, j));
      const z = [10.661, 11.576, 10.876][i] + (j % 3) * .718 + 1.628 * rand(j, 3 + i);
      fn(j, a, d, z, [1.47, 1.39, 1.548][i]);
    }
  }
  // 内侧短果枝从树杈长出。与外围长枝共用同一套花、青果和成熟剖面。
  function spurs(s,draw) {
    for (const side of [-1,1]) {
      const a=s.i*.417+.226, x=Math.cos(a)*side, y=Math.sin(a)*side;
      const high=10.241+.172*s.i+.083*side;
      const top=[.622*x-.946*y,.622*y+.946*x,high];
      draw(side,[.239*x-.35*y,.239*y+.35*x,8.627],top);
    }
  }
  fixtures.fruit = (m, s, state, o) => {
    const i = s.i, high = [14.575, 16.647, 14.812][i], bark = i === 2 ? '#79513f' : '#644531';
    const cols = o.snowy ? ['#92afa3','#bccfbe','#d5dfd0'] : o.season === 'autumn' ?
      ['#ad7238','#ca8542','#daa949'] : [['#487043','#6d9d49','#8aad51'],
        ['#597944','#6c9546','#a4be55'], ['#4b8358','#568553','#94b655']][i];
    patch(m, 0, 0, .046, 1.724, 1.427, o.snowy ? '#977c61' : '#89613b', s.pk);
    if (!o.snowy) {
      const color = o.season === 'autumn' ? ['#d59b45','#b47036','#b99352'] :
        ['#ddd588','#799348','#91b154'];
      for (let j=0;j<28;j++) {
        const a=j*2.4, d=.67+1.45*rand(s.pk,j), x=Math.cos(a)*d, y=Math.sin(a)*d;
        leaf(m,x,y,.084,a+1.5,.136+.079*rand(j,3),.057,.012,.072,color[j%3]);
      }
    }
    for (let j = 0; j < 7; j++) {
      const a = j * 2.4, x = Math.cos(a), y = Math.sin(a);
      beam(m, [x * .138, y * .132, 1.986], [x * 1.374, y * 1.376, -.04], .219, bark, .032, M.bark, 5);
      m.sway=.126;
      if (!o.snowy) rosette(m, [x * 1.227, y * 1.337, 0], 5, .479, .77, j);
      m.sway=0;
    }
    const root = [0, 0, -.067], elbow = [-.173, .113, 3.295], fork = [.134, -.128, 6.127];
    beam(m, root, elbow, .497, bark, .348, M.bark, 9);
    beam(m, elbow, fork, .364, bark, .32, M.bark, 8);
    beam(m, fork, [0, 0, high - 1.31], .331, bark, .097, M.bark, 7);
    spurs(s,(side,mid,tip)=>{
      beam(m,[.081,-.094,7.648],mid,.083,bark,.055,M.bark);
      beam(m,mid,tip,.061,bark,.036,M.bark);
      m.sway=.127;
      for (let i=0;i<4;i++) leaf(m,...tip,i*1.571+side,.534,.182,.116,.233,cols[i%2],cols[2]);
      m.sway=0;
    });
    boughs(s, (j, a, d, height, r) => {
      const c = Math.cos(a), sn = Math.sin(a), X = c * d, Y = sn * d;
      const node = [X * .61 - sn * .19, Y * .61 + c * .19, height * .672 + 1.052], top = [X, Y, height];
      const base = j % 2 ? fork : [.134, -.128, 5.113];
      beam(m, base, node, .203, bark, .132, M.bark, 7);
      beam(m, node, top, .139, bark, .065, M.bark);
      const sub = [X - sn * .668, Y + c * .668, height - .43];
      beam(m, node, sub, .088, bark, .031, M.bark);
      m.sway = .127;
      m.ball(...top, r, 2.216, cols[j % 2], M.leaf, 6, 7, .147, j + s.pk);
      for (let l = 0; l < 4; l++) {
        const a0 = a + Math.sin(l * 2.4) * 1.519, r0 = r * (.741 + .15 * rand(j+1, l));
        const x = X + Math.cos(a0) * r0, y = Y + Math.sin(a0) * r0, z = height + Math.cos(l*4.29) * 1.43;
        m.ball(x, y, z, .687, 1.136, cols[(l + j) % 3], M.leaf, 4, 7, .178, l + j*7);
        for (let k = 0; k < 4; k++) {
          const t = k * 1.7 + a0;
          leaf(m, x + Math.cos(t)*.433, y + Math.sin(t)*.433, z+.186,
            t, .542, .172, -.349+.28*rand(k,l), .199, cols[1], cols[2]);
        }
      }
      m.ball(...sub, .913, 1.563, cols[(j + 1) % 2], M.leaf, 4, 7, .131, j + 9);
      m.ball(X*.879, Y*.879, height + 1.876, r * .868, 1.894, cols[1 + j%2], M.leaf, 5, 7, .143, j + 11);
      for (let k = 0; k < 12; k++) {
        const angle = k * 2.4, x = Math.cos(angle), y = Math.sin(angle);
        const dz = Math.sin(k * 1.73) * 1.71;
        const radius = r * Math.sqrt(1 - (dz / 2.216) ** 2) * .89;
        leaf(m, X + x * radius, Y + y * radius, height + dz, angle + .177,
          .491, .194, -.244 + .278 * y, .267, cols[1], cols[2]);
      }
      m.sway = 0;
    });
    for (let j = 0; j < 7; j++) {
      const t = j * 2.4, r = i === 1 ? .817 : 1.061 + .48 * rand(28, j);
      m.ball(r * Math.cos(t), r * Math.sin(t), high - 1.832 + Math.sin(j * 4.8),
        1.57, 2.396, cols[1 + j % 2], M.leaf, 5, 7, .146, s.pk + j);
    }
    m.ball(.428, .116, high + .35, 1.317, i === 1 ? 2.881 : 1.899, cols[2], M.leaf, 5, 7, .19, 6);
  };
  // 由果蒂向下的一圈圈剖面，含苹果两端的凹口、梨肩和桃缝。果皮亮面随朝向转动。
  const fruitProfile = [
    [[0,.74],[.52,.931],[.906,.68],[1,.249],[.914,-.303],[.597,-.849],[.301,-.949],[0,-.769]],
    [[0,1.325],[.353,1.273],[.481,.753],[.688,.204],[.946,-.3],[.961,-.716],[.722,-1.079],[.411,-1.195],[0,-1.146]],
    [[0,.739],[.542,.941],[.864,.664],[1,.153],[.923,-.432],[.596,-.797],[.253,-.978],[0,-1.238]]
  ];
  const skin = [
    [[.689,.14,.146],[1,.393,.239]], [[.776,.506,.121],[1,.865,.412]],
    [[.911,.32,.215],[1,.737,.478]], [[.396,.581,.218],[.743,.837,.315]]
  ];
  function pomes(m, x, y, z, i, stage, seed) {
    const r = (stage === 2 ? .111 : .197) * (.826 + .341 * rand(seed, 47)), n = 10;
    const profile = fruitProfile[i], [a, b] = skin[stage === 2 ? 3 : i];
    const tilt = (rand(seed, 5) - .5) * .327, turn = seed * 2.33;
    const rings = profile.map(([rad, up], j) => {
      const prev = profile[Math.max(0, j-1)], next = profile[Math.min(j+1, profile.length-1)];
      const h = prev[1] - next[1], slope = next[0] - prev[0], len = Math.hypot(h, slope);
      return Array.from({length:n}, (_, k) => {
        const t = TAU * k / n + turn, c = Math.cos(t), s = Math.sin(t);
        const q = i === 2 && !k ? .864 : i === 0 ? .978 + .032 * Math.cos(t * 5) : 1;
        const drop = up - profile[0][1], x0 = rad * q * c, y0 = rad * q * s;
        const p = [x + (x0 + drop*tilt)*r, y + y0*r, z + (drop - tilt*x0)*r*Z];
        const d = !rad ? [0,0,j===0?1:-1] : [c * h / len, s * h / len, slope / len];
        const f = .49 + .341 * Math.cos(t - turn - .7) + .143 * up;
        const rgb = a.map((lo, k) => lo + (b[k] - lo) * f);
        return [p, d, rgb];
      });
    });
    const face = (p, q, t) => m.triN(p[0], q[0], t[0], p[1], q[1], t[1], p[2], q[2], t[2], M.flat);
    for (let j = 1; j < rings.length; j++) for (let k = 0; k < n; k++) {
      const u = rings[j-1], v = rings[j], l = (k+1)%n;
      if (j > 1) face(u[k], v[k], u[l]);
      if (j < rings.length-1) face(u[l], v[k], v[l]);
    }
    leaf(m, x, y, z + .086, seed, r * 1.861, r * .679, .157, .197, '#619348', '#a7c15e');
    leaf(m, x, y, z + .177, seed+2.5, r * 1.643, r * .579, .239, .163, LEAF, MOSS);
  }
  harvest.fruit = (m, s, state) => {
    const stage = state?.stage || 0;
    if (!stage) return;
    spurs(s,(side,mid,tip)=>{
      const p=[tip[0]+.113*side,tip[1]+.082,tip[2]-.349], seed=37*s.i+side*87;
      m.sway=.127;
      beam(m,tip,p,.022,NUT,.017,M.bark,4);
      if (stage===1) daisy(m,...p,.257,['#ffe9cd','#fcfbdd','#f197ad'][s.i],seed,5);
      else pomes(m,...p,s.i,stage,seed);
    });
    boughs(s, (j, a, d, z, r) => {
      const count = stage === 1 ? 5 : 1 + (j + s.i * 3) % 3;
      for (let k = 0; k < count; k++) {
        const seed = 27 * s.i + j * 5 + k, side = k / Math.max(1, count - 1);
        const t = a + (side - .5) * 1.57 + .246 * rand(seed, 39);
        const x = Math.cos(a) * d + Math.cos(t) * r * .618, y = Math.sin(a) * d + Math.sin(t) * r * .618;
        const origin = [x, y, z - .481], tip = [x + Math.cos(t)*.424, y + Math.sin(t)*.424,
          z - .979 - 1.171 * rand(seed, 46)];
        m.sway = .127;
        beam(m, origin, tip, .048, NUT, .028, M.bark, 5);
        leaf(m, ...tip, t+.5, .528, .206, .056, .221, '#4b8346', MOSS);
        leaf(m, ...tip, t-1.2, .481, .179, -.124, .197, '#659243', SPRING);
        const p = [tip[0]+.094*Math.cos(t), tip[1]+.094*Math.sin(t), tip[2]-.159-.334*rand(seed, 18)];
        beam(m, tip, p, .023, '#785331', .016, M.bark, 4);
        if (stage === 1) {
          const col = ['#ffe9cd', '#fcfbdd', '#f197ad'][s.i];
          daisy(m, ...p, .298, col, seed, 5);
          daisy(m, tip[0], tip[1], tip[2] + .092, .201, col, seed+1, 5);
        } else pomes(m, ...p, s.i, stage, seed);
      }
    });
  };
  // 轻片逐个从树冠外侧飘落。不参与拾取，静止时不另外生成掉在地上的「果实」。
  motion.fruit = (m, s, state, o) => {
    const bloom = state?.stage === 1;
    if (o.snowy || (!bloom && o.season !== 'autumn')) return;
    const col = bloom ? ['#f7e0c6','#fff4d9','#f3b6c4'][s.i] : ['#dbab5a','#d4873d','#c07642'][s.i];
    m.pk(0);
    for (let j=0;j<4;j++) {
      const seed = s.pk+j*7, f = ((o.t || 0)*(.139+.027*rand(seed,4)) + rand(j,seed))%1;
      const a = j*2.4 + s.i + .23*Math.sin(f*17+seed), r=2.35+1.086*rand(j,13);
      const x = Math.cos(a)*r+f*.41, y = Math.sin(a)*r, z = .12+(1-f)*10.74;
      const t = seed+f*8, q = bloom ? .072 : .13, u=q*Math.cos(t), v=q*Math.sin(t);
      const d=q*1.091*Math.sin(t*3.1);
      m.quad([x-u,y-v,z-d],[x-.44*v,y+.44*u,z+.029],[x+u,y+v,z+d],[x+.44*v,y-.44*u,z-.022],col,M.leaf);
    }
  };
  fixtures.hive = (m, s, state, o) => {
    const color = s.i ? JADE : '#47728d';
    for (const x of [-.646, .646]) for (const y of [-.458, .458])
      m.box(x - .089, y - .096, -.075, x + .089, y + .096, 1.14, NUT, M.plank);
    m.box(-.881, -.653, .928, .881, .825, 1.184, OAK, M.plank, HONEY);
    for (let j = 0; j < 3; j++) {
      const z = 1.171 + j * 1.046;
      m.box(-.787, -.582, z, .787, .582, z + .981, j === 1 ? '#e9bc68' : CREAM, M.plank);
      m.box(-.802, -.608, z + .974, .802, .606, z + 1.053, OAK, M.plank);
      m.box(-.804, -.271, z + .42, -.788, .271, z + .616, NUT, M.plank);
      for (const x of [-.734, .734]) m.box(x - .056, .586, z, x + .056, .668, z + .99, color, M.plank);
    }
    m.box(-.486, .567, 1.183, .486, .596, 1.516, NUT);
    m.box(-.577, .583, 1.078, .577, .912, 1.214, color, M.plank);
    littleRoof(m, .862, .769, 4.309, 1.267, color, NUT, HONEY, o.snowy);
    m.disc(0, .781, 4.718, .116, 'v', NUT, M.plank, 10);
    m.box(-.427, .576, 2.203, .427, .629, 4.094, NUT, M.plank);
    for (let j = 0; j < 3; j++) m.disc(0, .633, 2.539 + .582*j, .13, 'v', '#805937', M.flat, 6);
    // 蜂路朝前，背面留一扇能看见蜜色的检查窗。
    for (const x of [-.719,.719]) m.box(x-.059,-.668,1.166,x+.059,-.588,4.262,color,M.plank);
    m.box(-.564,-.647,2.25,.564,-.583,3.996,color,M.plank);
    m.box(-.486,-.665,2.397,.486,-.638,3.844,NUT,M.plank);
    for (const x of [-.531,.531]) m.disc(x,-.652,3.157,.033,'v',CREAM,M.metal,6);
  };
  harvest.hive = (m, s, state) => {
    if (state?.stage !== 3) return;
    for (const x of [-.215, 0, .215]) for (let j = 0; j < (x ? 2 : 3); j++)
      m.disc(x, .647, 2.536 + .582 * j + (x ? .288 : 0), .131, 'v', j % 2 ? '#ffd976' : BEESWAX, M.flat, 6);
    for (let j=0;j<4;j++) {
      const x=(j-1.5)*.225;
      m.box(x-.097,-.689,2.458,x+.097,-.664,3.641+rand(j,s.pk)*.161,j%2 ? '#e9a646' : '#efc05f',M.flat);
      m.disc(x,-.698,3.433,.045,'v',CREAM,M.flat,6);
    }
  };
  motion.hive = (m, s, state, o) => {
    if (o.insects === false || o.snowy || o.phase === 'night') return;
    m.pk(0);
    const t = o.t || 0;
    for (let i = 0; i < 3; i++) {
      const a = t * (1.1 + i * .19) + i * 2.1 + s.i;
      const u = Math.sin(a) * 1.073, v = .894 + .86 * Math.pow(Math.cos(a), 2), z = 2.88 + Math.sin(a * 2.67)*1.24;
      m.ball(u, v, z, .092, .201, BEESWAX, M.flat, 3, 5);
      const dir = Math.cos(a) > 0 ? 1 : -1;
      m.ball(u + dir*.069, v, z+.028, .059, .153, '#603d2c', M.flat, 3, 5);
      beam(m,[u-dir*.037,v,z],[u-dir*.016,v,z],.092, NUT, .095, M.flat,6);
      for (const k of [-1, 1]) {
        const b = k * .16, p = z + .21 + .133 * Math.sin(35*t + i);
        m.quad([u, v, z], [u - dir*.11, v+b, p], [u, v+b*1.14, p], [u+dir*.044, v, z+.08], '#cfe7df', M.flat);
      }
    }
  };

  // 朝南的巢箱留着低门，铺实干草，鸡蛋在收取前后直接可辨。
  fixtures.nest = (m, s, state, o) => {
    for (const x of [-.889, .889]) for (const y of [-.582, .582])
      m.box(x - .112, y - .112, -.082, x + .112, y + .112, 1.406, NUT, M.plank);
    m.box(-1.045, -.763, .632, 1.045, .793, 1.165, OAK, M.plank, HONEY);
    m.box(-1.022, -.769, 1.166, 1.022, -.596, 4.586, '#893832', M.plank);
    for (const i of [-1, 1]) {
      const x = i * .939;
      m.box(x - .092, -.702, 1.131, x + .092, .664, 4.557, RED, M.plank);
      m.box(x - .121, .593, 1.065, x + .121, .754, 4.61, CREAM, M.plank);
      m.box(x - .121, -.727, 1.065, x + .121, -.608, 4.61, CREAM, M.plank);
      beam(m, [x, .759, 3.29], [x * .441, .759, 4.481], .095, CREAM);

      m.disc(x + i*.096, .037, 2.978, .266, 'u', CREAM, M.plank, 12);
      m.disc(x + i*.101, .037, 2.978, .173, 'u', NUT, M.plank, 12);
    }
    littleRoof(m, 1.022, .74, 4.539, 1.634, '#823b31', CREAM, RED, o.snowy);
    m.box(-1.034, .57, 4.212, 1.034, .765, 4.59, CREAM, M.plank);
    m.box(-1.03, .692, 1.106, 1.03, .827, 1.533, RED, M.plank);
    m.disc(0, .746, 5.065, .178, 'v', CREAM, M.plank, 6);
    m.disc(0, .762, 5.065, .125, 'v', '#91432e', M.plank, 6);
    m.ball(0, .069, 1.351, .655, .388, '#bf8b47', M.plank, 4, 7);
    for (let i = 0; i < 31; i++) {
      const a = i * 2.4, r = .486 + rand(i, 1) * .162, h = 1.537 + rand(i, 4) * .384;
      const q = (b, k) => [Math.cos(b) * r, .079 + Math.sin(b) * r * .827, h + k];
      beam(m, q(a - .534, -.067), q(a + .502, .086), .037, i % 3 ? OCHRE : CREAM, .029, M.flat, 4);
    }
  };
  harvest.nest = (m, s, state) => {
    if (state?.stage !== 3) return;
    // 每日两枚，窝内数量与入包一致。壳顶略收窄。
    for (const side of [-1,1]) {
      const x = side*.21, y = .238+.079*side, c = side<0 ? '#edc390' : '#fff4d6';
      shell(m,x,y,[[1.494,.046,c],[1.582,.127,c],[1.837,.192,c],[2.122,.186,c],
        [2.379,.149,c],[2.539,.094,c],[2.594,.036]],9);
    }
  };
  fixtures.trough = m => {
    // 热水洗净的空奶瓶放在食槽外侧的三脚凳，避开牛嘴。
    for (let i=0;i<3;i++) {
      const a=i*TAU/3+.36, c=Math.cos(a), s=Math.sin(a);
      beam(m,[-2.03+c*.309,s*.309,-.061],[-2.03+c*.193,s*.193,1.124],.063,OAK,.054);
    }
    shell(m,-2.03,0,[[1.051,.364,NUT,M.plank],[1.142,.398,HONEY,M.plank],[1.325,.391]],10);
    m.box(-2.244,-.324,1.325,-1.868,.324,1.374,'#9ac6bd',M.cloth);
    m.box(-2.244,.295,.931,-1.868,.369,1.377,JADE,M.cloth);
    for (const z of [.982,1.102]) m.box(-2.244,.361,z,-1.868,.376,z+.038,CREAM,M.cloth);
    const l = 1.491, w = .567;
    for (const s of [-1, 1]) {
      const x = 1.225 * s;
      for (const side of [-1, 1]) {
        beam(m, [x, .481*side, -.116], [x, -.508*side, 2.56], .101, NUT, .098, M.plank, 5);
        m.disc(x, side*.593, 2.339, .046, 'v', COPPER, M.metal, 7);
      }
      m.box(l * s - .053, -w, .709, l * s + .053, w, 2.617, OAK, M.plank, HONEY);
      m.box(-l, w * s - .067, 2.362, l, w * s + .067, 2.614, HONEY, M.plank);
      m.quad([-l, s*.299, .673], [l, s*.299, .673], [l, s*w, 2.428], [-l, s*w, 2.428], '#a77442', M.plank);
    }
    m.box(-l, -.321, .578, l, .321, .749, NUT, M.plank);
    for (const side of [-1, 1]) {
      m.box(-.692, .505 * side - .064, 1.124, .692, .505 * side + .064, 2.52, NUT, M.plank);
      m.box(-.603, .552 * side - .054, 1.231, .603, .552 * side + .054, 2.419, JADE, M.plank);
      for (let i = -1; i <= 1; i++) {
        const x = i * .317, y = .617 * side;
        m.tri([x-.079,y,1.708],[x+.079,y,1.708],[x,y,2.204],CREAM);
        m.disc(x,y,1.637,.083,'v',CREAM,M.flat,8);
      }
    }
    for (let i = 0; i < 19; i++) {
      const x = -1.297 + rand(53, i) * 2.51, y = (rand(65, i) - .5) * .429;
      m.tri([x, y, .76], [x + .09, y, .78], [x + .172, y + .128, .861], OCHRE, M.leaf);
    }
  };
  harvest.trough = (m, s, state) => {
    if (!state || state.stage < 2) return;
    const full = state.stage === 2;
    for (let j = -2; j <= 2; j++) {
      const x = j * .524;
      m.ball(x, 0, full ? 1.603 : 1.014, full ? .345 : .263, full ? .693 : .428, LEAF, M.leaf, 4, 7);
      for (let k = 0; k < 7; k++) {
        const y = (k - 3) * .122, low = full ? 1.841 + rand(j, k)*.426 : .936 + rand(j,k)*.176;
        leaf(m, x+.173, y, low, 3.23+.148*Math.sin(k), .601, .077, full ? .624 : .367,
          .24, k%2 ? LEAF : '#819a3e', MOSS);
      }
      rosette(m, [x, 0, full ? 2.083 : 1.163], 10, .441, full ? 1.213 : .54, j);
    }
    if (!full) {
      shell(m,-2.047,-.028,[[1.379,.122,BLUE,M.metal],[1.463,.157,WOOL,M.flat],[2.373,.155,JADE,M.metal],
        [2.446,.153,CREAM],[2.548,.083,WOOL],[2.769,.082,COPPER,M.metal],[2.867,.106]],10);
      m.disc(-2.047,.125,1.971,.091,'v',JADE,M.flat,9);
      m.disc(-2.047,.131,1.954,.043,'v',WOOL,M.flat,8);
      m.tri([-2.081,.132,2.003],[-2.013,.132,2.003],[-2.047,.132,2.117],WOOL);
    }
  };
  fixtures.fleece = m => {
    for (const x of [-1.068, 1.068]) for (const y of [-.613, .613]) {
      m.box(x-.106, y-.098, -.08, x+.106, y+.098, 2.736, NUT, M.plank);
      m.box(x-.127, y-.118, .071, x+.127, y+.117, .332, IRON, M.metal);
    }
    m.box(-1.173, -.692, .672, 1.173, .692, .836, OAK, M.plank);
    m.box(-1.271, -.808, 2.639, 1.271, .808, 2.986, OAK, M.plank, HONEY);
    m.box(-.874, -.691, 2.988, .36, .791, 3.061, JADE, M.cloth);
    m.box(-.874, .78, 2.486, .36, .821, 3.061, JADE, M.cloth);
    for (const h of [2.549, 2.658]) m.box(-.873, .818, h, .358, .829, h + .049, CREAM, M.cloth);
    for (const x of [-.768, -.097, .587]) {
      m.cyl(x, 0, .831, 1.629, .236, .328, NUT, M.plank, 7);
      for (let i = 0; i < 4; i++) {
        const z = 1.087 + .218 * i;
        m.cyl(x, 0, z, z + .181, .346, .332, x > 0 ? RED : x < -.5 ? '#547e86' : WOOL, M.cloth, 7);
      }
      m.cyl(x, 0, 1.906, 2.064, .344, .337, HONEY, M.plank, 7);
    }
    // 软木梳，放在右手可触的台边。
    m.box(.614, -.365, 2.988, .977, .255, 3.212, NUT, M.plank, HONEY);
    beam(m, [.797, .149, 3.109], [.797, .681, 3.162], .086, OAK, .07);
    for (let j = 0; j < 5; j++) for (const x of [.686, .806, .927])
      m.cyl(x, -.295 + j * .109, 3.207, 3.46, .024, .015, CREAM, M.flat, 4);
  };
  harvest.fleece = (m, s, state) => {
    const st = state?.stage || 0;
    if (!st) return;
    const count=st*6, radius=.19+.073*st;
    m.ball(-.284,0,3.168+.038*st,radius,.319,'#d8c6ad',M.cloth,5,7);
    for (let j=0;j<count;j++) {
      const a=j*2.4, r=radius*.796*Math.sqrt(j/count);
      const x=-.284+Math.cos(a)*r,y=Math.sin(a)*r*1.27;
      const z=3.327+.134*st-.689*r, w=.16+.049*rand(15,j);
      m.ball(x,y,z,w,w*2.421,j%3?WOOL:'#eddfc2',M.cloth,5,7,.09,j);
      if (j%2) continue;
      const curl=t=>[x+w*t*.11*Math.cos(t),y+w*t*.124*Math.sin(t),z+w*(2.423-.138*t)];
      for (let i=0;i<6;i++) beam(m,curl(i),curl(i+1),.017,'#fffae3',.014,M.cloth,3);
    }
  };

  // 巢箱和蜂箱用薄板双坡顶，小尺度下保留一层檐边，不套用大屋的瓦脊。
  function littleRoof(m, a, b, z, rise, col, edge, front, snowy) {
    const n = 6;
    for (const sign of [-1, 1]) {
      const y = b * sign;
      m.tri([-a, y, z], [a, y, z], [0, y, z + rise], front, M.plank);
      const x = sign * (a + .164), e = z - rise * .164 / a;
      m.quad([x,-b-.137,e], [x,b+.137,e], [0,b+.137,z + rise], [0,-b-.137,z + rise], snowy ? '#d7e5eb' : col, snowy ? M.snow : M.tile);
      m.box(x-.054, -b-.141, e-.184, x+.054, b+.141, e+.041, edge, M.plank);
      for (const side of [-1, 1]) beam(m, [x, side*(b+.155), e-.057],
        [0, side*(b+.155), z + rise - .036], .064, edge);
      for (let j = 1; j < n; j++) {
        const yy = (b+.132) * (2*j/n-1);
        beam(m, [x, yy, e + .033], [0, yy, z + rise + .032], .017, snowy ? '#edf5f7' : edge);
      }
    }
    beam(m, [0, -b-.211, z+rise], [0, b+.211, z+rise], .127, edge, .127, M.plank, 7);
    for (const s of [-1,1]) m.disc(0,s*(b+.212),z+rise,.132,'v',edge,M.plank,7);
    if (snowy) beam(m,[0,-b-.189,z+rise+.241],[0,b+.189,z+rise+.241],.115,'#e3eef0',.115,M.snow,7);
  }

  // 门边的手作物件沿各自的生产顺序摆放。车、藤篮、水桶都能从背后看到支承。
  function basket(m, x, y, z, r, color = HONEY, handle = true) {
    const h = z + 1.411 * r;
    shell(m, x, y, [[z, .81*r, OAK], [z+.16*r, .823*r, color], [h-.23*r, r, NUT], [h-.009, r*1.012]], 9);
    m.cyl(x, y, h-.006, h+.023, r*.926, r*.93, SOIL, M.soil, 9);
    for (let j = 0; j < 3; j++) {
      const k = z + r * (.448 + .315*j), w = r * (.892 + .054*j);
      m.cyl(x, y, k, k+.091*r, w, w, OAK, M.plank, 9, false);
    }
    if (!handle) return;
    const p = i => [x + Math.cos(i * Math.PI / 10)*r*.932, y, h-.117 + Math.sin(i * Math.PI / 10)*r*2.47];
    for (let i = 0; i < 10; i++) beam(m, p(i), p(i+1), .036, i>2 && i<7 ? NUT : HONEY);
  }
  function canvasSack(m, x, y, z, r, col, high) {
    shell(m, x, y, [[z,.84*r,NUT],[z+.134,.9*r,col,M.cloth],[z+high*.33,1.08*r,col,M.cloth],
      [z+high*.704,.947*r,col,M.cloth],[z+high*.869,.421*r,NUT],[z+high*.929,.416*r,col,M.cloth],
      [z+high,.543*r]], 9);
    m.cyl(x, y, z+high*.424, z+high*.496, r*1.057, r*1.043, RED, M.cloth, 9, false);
    for (let i=0;i<2;i++) m.cyl(x, y, z+high*(.35+i*.187), z+high*(.38+i*.187),
      r*(1.097-i*.069), r*(1.085-i*.069), NUT, M.cloth, 9, false);
    const knot=[x,y+.438*r,z+high*.901];
    for (let i=0;i<12;i++) {
      const a=i*TAU/12,c=Math.cos(a),s=Math.sin(a);
      const A=[x+c*r*.941,y+s*r*.942,z+high*.669];
      const B=[x+c*r*.44,y+s*r*.446,z+high*.869];
      m.tri(A,B,[x+(c-.156*s)*r*.805,y+(s+.156*c)*r*.805,z+high*.788],'#cfaa75',M.cloth);
      const p=[x+c*r*.331,y+s*r*.33,z+high*.918];
      const q=[x+c*r*.543,y+s*r*.526,z+high*(1.038+.028*Math.cos(a*5))];
      m.tri(p,q,[x+(c-.251*s)*r*.54,y+(s+.251*c)*r*.54,z+high],col,M.cloth);
    }
    for(const i of [-1,1])beam(m,knot,[x+i*r*.419,y+r*.811,z+high*.703],.022,NUT,.029,M.cloth,4);
  }
  function hay(m, x, y, z, r, h, seed) {
    const low = z + h * .382, top = z + h * .539;
    shell(m, x, y, [[z,r*.956,'#bc7f32',M.plank], [low,r*.593,'#cf9945'],
      [top,r*.553,'#e0aa46'], [z+h*.821,r*.88,OCHRE], [z+h*.935,r*.73]], 10);
    for (let j=0;j<19;j++) {
      const a = j*2.4, c = Math.cos(a), s = Math.sin(a), lift = [.962,1.031,1.094][j % 3];
      const p = (u, v) => [x+c*r*u,y+s*r*u,z+h*v];
      const col = j%2 ? '#edb84b' : '#c98635';
      beam(m,p(1,.007),p(.625,.413),.032,col,.03,M.flat,4);
      beam(m,p(.576,.531),p(.976*lift,.902),.029,col,.035,M.flat,4);
      beam(m,p(.976*lift,.88),p(1.163,lift+.084*rand(seed,j)),.062,j%3 ? '#f3c861' : CREAM,.025,M.flat,5);
    }
    // 集中束口内的麦秆长短错落，近看不应露出平整圆盖。
    for (let i=0;i<24;i++) {
      const a=i*2.4, w=.723*Math.sqrt(i/24), tx=x+Math.cos(a)*r*w, ty=y+Math.sin(a)*r*w;
      const high=z+h*(.973+.161*rand(seed+1,i)-.059*w);
      const c=i%3 ? '#edb95c' : '#f6d68a';
      const p=[tx,ty,z+h*.897], q=[tx+.041*Math.cos(a),ty+.051*Math.sin(a),high];
      beam(m,p,q,.039,c,.024,M.leaf,4);
      const tip=[q[0]+.042*Math.cos(a),q[1]+.05*Math.sin(a),high+.188];
      m.tri([q[0]-.064,q[1],high-.157],[q[0]+.044,q[1]-.026,high-.053],tip,c);
      m.tri([q[0],q[1]-.049,high-.112],[q[0]+.022,q[1]+.053,high-.076],tip,OCHRE);
    }
    for (const f of [.391,.516]) m.cyl(x,y,z+h*f,z+h*f+.161,r*.671,r*.66,f>.5?NUT:RED,M.cloth,10,false);
  }
  function wheel(m, x, y, z, rad) {
    const p = (i, r, depth) => [x + r * Math.cos(i*TAU/16), y + depth, z + r * Z * Math.sin(i*TAU/16)];
    for (let i=0;i<16;i++) {
      if (!(i%2)) beam(m,p(i,.096,0),p(i,rad,0),.047,OAK,.071);
      const w = rad * .814;
      for (const d of [-.081,.081])
        m.quad(p(i,w,d),p(i,rad,d),p(i+1,rad,d),p(i+1,w,d),i%2?OAK:HONEY,M.plank);
      for (const r of [w,rad])
        m.quad(p(i,r,-.081),p(i+1,r,-.081),p(i+1,r,.081),p(i,r,.081),r===rad?IRON:NUT,M.metal);
    }
    beam(m,[x,y-.138,z],[x,y+.138,z],.148,NUT);
    for(const k of [-1,1])m.disc(x,y+k*.14,z,.137,'v',OCHRE,M.metal,9);
  }
  function cart(m) {
    const z = .645 * Z;
    beam(m,[0,-.956,z],[0,.956,z],.082,NUT);
    for (const s of [-1,1]) {
      wheel(m,0,.883*s,z,.645);
      const y = s*.585;
      beam(m,[-1.916,y,.513],[1.356,y,1.704],.09,OAK);
      beam(m,[-1.918,y,.539],[-1.919,y,-.027],.067,NUT);
      for(const x of [-1.15,1.267])m.box(x-.069,y-.085,1.496,x+.069,y+.085,3.145,NUT,M.plank);
      for(const h of [2.114,2.639]){
        m.box(-1.316,y-.041,h,1.435,y+.041,h+.391,HONEY,M.plank);
        for(const x of [-1.165,1.27])m.disc(x,y+.061*s,h+.2,.043,'v',IRON,M.metal,6);
      }
    }
    m.box(-1.269,-.764,1.637,1.43,.764,2.013,OAK,M.plank,HONEY);
    for(const x of [-1.171,1.312])m.box(x-.029,-.696,2.009,x+.028,.696,2.85,OAK,M.plank);
    canvasSack(m,.628,.101,2.016,.513,CREAM,2.822);
    canvasSack(m,-.198,-.181,2.017,.366,'#d3a671',2.284);
    hay(m,-.772,.294,2.01,.292,2.329,28);
  }
  function border(m, h, x, y, dx, dy, colors, n, seed, scale = 1) {
    const sway=m.sway;
    m.sway=.134;
    for (let i=0;i<n;i++) {
      const f = (i+rand(seed,i)*.867)/n, t = rand(i,seed+11)-.5;
      const u = x+dx*f+.478*t, v = y+dy*f+.516*Math.sin(seed+3.4*i);
      const z = h(u,v)+.034, height = (.652+rand(seed+2,i)*1.078)*scale;
      petals(m, u, v, z, height, (.157 + .071*t)*scale, colors[i%colors.length], seed+i);
    }
    m.sway=sway;
  }
  function scarecrow(m) {
    m.cyl(0,0,-.121,6.731,.096,.081,NUT,M.plank,6);
    beam(m,[-1.072,0,4.743],[1.076,0,5.323],.073,OAK);
    for (const side of [-1,1]) {
      const x=side*.765,z=5.011+side*.223;
      beam(m,[0,0,5.034],[x,0,z],.219,JADE,.134,M.cloth,6);
      for(let i=-2;i<=2;i++)
        beam(m,[x,0,z],[x+side*.295,i*.035,z+side*.069+i*.111],.028,OCHRE,.018,M.flat,4);
    }
    shell(m,0,0,[[2.743,.514,BLUE,M.cloth],[3.062,.477,JADE,M.cloth],[4.034,.318,JADE,M.cloth],
      [5.057,.423,JADE,M.cloth],[5.444,.229,RED,M.cloth],[5.619,.266]],7);
    m.box(-.098,.305,3.524,.169,.374,4.024,'#d6a861',M.cloth);
    for (let j=0;j<4;j++) {
      const x=-.088+j*.069;
      m.box(x,.379,3.951,x+.031,.386,3.994,CREAM,M.cloth);
    }
    for(const z of [4.481,4.971]) m.disc(.002,.417,z,.042,'v',OCHRE,M.metal,7);
    for(let j=0;j<11;j++) {
      const x=(j-5)*.077,y=.218+rand(j,19)*.174;
      beam(m,[x,y,5.914],[x+.06*Math.sin(j*2.48),y,5.438],.026,OCHRE,.017,M.flat,4);
    }
    m.ball(0,0,6.321,.451,.944,'#e6c08f',M.cloth,6,7);
    for(const x of [-.164,.164]) {
      m.disc(x,.427,6.429,.056,'v',NUT,M.flat,8);
      m.disc(x+.013,.432,6.456,.017,'v',CREAM,M.flat,6);
      m.disc(1.318*x,.403,6.209,.054,'v','#c97546',M.cloth,7);
    }
    m.tri([-.052,.454,6.364],[.049,.454,6.349],[.01,.517,6.164],RED,M.cloth);
    beam(m,[-.128,.41,5.998],[.027,.44,5.943],.019,NUT);
    beam(m,[.027,.44,5.943],[.151,.41,6.028],.019,NUT);
    shell(m,0,0,[[6.869,.785,OAK],[7.049,.746,OCHRE],[7.106,.422,RED,M.cloth],
      [7.385,.399,OCHRE],[7.801,.21]],10);
    m.cyl(0,0,7.033,7.092,.749,.743,OCHRE,M.flat,10,false);
    leaf(m,-.318,.275,7.157,2.883,.236,.077,.377,.112,LEAF,MOSS);
    daisy(m,-.352,.253,7.233,.149,CREAM,.951,7,OCHRE,1.2);
  }
  function scarf(m, t, u, v, z, len, width, col) {
    const p = (f, d) => [u+f*len,v+.09*Math.sin(t*3-f*6)*f,
      z+f*(.421*Math.sin(t*2-f*4)-.37)+d*width*(1-f*.49)];
    for(let j=0;j<7;j++){
      const f=j/7,g=(j+1)/7;
      m.quad(p(f,-1),p(f,1),p(g,1),p(g,-1),j===5?CREAM:col,M.cloth);
    }
  }

  // 透气板箱内是已腐熟的堆肥。青叶、褐叶、浅色木屑分层，前口低一格方便翻土。
  fixtures.compost = (m,site,state,o) => {
    for(const x of [-1.23,1.23])for(const y of [-.74,.74]){
      m.box(x-.104,y-.102,-.18,x+.104,y+.102,2.298,NUT,M.plank);
      m.box(x-.113,y-.113,2.26,x+.113,y+.113,2.368,COPPER,M.metal);
      m.cyl(x,y,2.355,2.47,.102,.054,'#b68448',M.metal,5);
      for(let i=0;i<5;i++){
        const z=.096+i*.414;
        m.box(x-.061,-.69,z,x+.061,.69,z+.354,i%2?OAK:'#ab754a',M.plank);
      }
    }
    for(let i=0;i<5;i++) for(const s of [-1,1]) {
      if(s>0 && i===4)continue;
      const z=.096+i*.414,y=.736*s;
      m.box(-1.211,y-.067,z,1.211,y+.067,z+.354,i%2?OAK:'#b67c46',M.plank);
      for(const x of [-1.031,1.031])m.stem([x,y,z+.186],[x,y+.104*s,z+.186],.047,.034,IRON,M.metal,6);
    }
    m.box(-1.143,-.654,.02,1.143,.655,1.784,'#553427',M.soil);
    for(let i=0;i<24;i++) {
      const x=(rand(i,291)-.5)*1.816,y=(rand(i,292)-.5)*.974;
      m.ball(x,y,1.761,.156+rand(i,293)*.178,.083+rand(i,294)*.078,i%2?'#684635':'#553729',M.soil,3,6);
    }
    for(let i=0;i<26;i++) {
      const a=i*2.399,r=.31+.495*rand(i,288),x=Math.cos(a)*r,y=Math.sin(a)*r*.66;
      leaf(m,x,y,1.875-(i%3)*.033,a,.165+rand(i,287)*.191,.079,.026,.09,[OCHRE,LEAF,'#aa6444',MOSS][i%4],CREAM);
    }
    // 绿釉牌嵌黄铜芽纹。
    m.box(-.489,.81,.565,.489,.885,1.438,JADE,M.metal);
    m.box(-.435,.882,.616,.435,.913,1.393,BLUE,M.metal);
    for(const d of [-1,1]){
      m.quad([0,.925,.899],[d*.192,.925,1.218],[d*.347,.927,1.251],[d*.231,.93,1.026],HONEY,M.metal);
      beam(m,[d*.258,.941,1.169],[0,.941,.913],.024,CREAM,.025,M.metal);
    }
    beam(m,[0,.944,1.018],[0,.944,.727],.027,CREAM);
    if(o.snowy)for(const x of [-1.226,1.226])m.box(x-.074,-.69,2.117,x+.074,.69,2.196,'#ecf4ee',M.snow);
  };
  motion.compost = (m,site,state,o) => {
    if(o.work?.pk!==site.pk || !['compost','worm'].includes(o.work.verb))return;
    const s=o.progress||0;
    for(let i=0;i<14;i++){
      const t=(s*(o.work.verb==='worm'?1:3)+i*.027)%1;
      if(t>.57)continue;
      const k=t/.57, a=i*2.37, x=Math.cos(a)*k*.76,y=Math.sin(a)*k*.58;
      m.ball(x,y,1.86+Math.sin(k*Math.PI)*(.511+.055*(i%5)),.032+i%4*.009,.057,i%2?OAK:SOIL,M.soil,3,4);
    }
  };
  // 菜园入口的花架是镂空拱门，净高大于站姿。攀藤沿两侧开花，留出看向畦间的视线。
  function roseGate(m, snowy) {
    const w = 2.21;
    for (const s of [-1, 1]) {
      const x = w*s;
      for (const side of [-1,1]){
        const y = .43 * side;
        m.box(x-.102,y-.096,-.13,x+.102,y+.096,9.336,JADE,M.plank);
        m.box(x-.165,y-.141,.053,x+.165,y+.141,.988,BLUE,M.plank);
        m.box(x-.165,y-.142,8.874,x+.165,y+.142,9.241,HONEY,M.plank);
        m.ball(x,y,9.434,.135,.414,CREAM,M.flat,4,7);
      }
      for(let j=0;j<5;j++)for(const sign of [-1,1])beam(m,[x,.38*sign,j*1.68+.632],[x,-.38*sign,j*1.68+2.324],.034,HONEY);
      const p = t=>[x+.21*Math.cos(t*5),.52*Math.sin(t*5),t*9.158];
      for(let j=0;j<16;j++){
        const t = j/16, a = p(t);
        beam(m,a,p(t+1/16),.04,LEAF,.035,M.bark);
        if (!snowy || j%3 === 0) rosette(m,a,5,.379,.795,j,snowy?'#576e56':LEAF,snowy?'#94aba0':MOSS);
        if (!snowy && j%3===1)daisy(m,...a,.219,j%2?'#dd746c':'#f9d2ac',j,7);
      }
    }
    const arc = (u,y) => [w*Math.cos(Math.PI*u),y,9.24+2.344*Math.sin(Math.PI*u)];
    for (let i=0;i<=14;i++) {
      const f=i/14;
      beam(m,arc(f,-.624),arc(f,.625),.052,HONEY);
      if(i<14)for(const y of [-.43,.43])beam(m,arc(f,y),arc(f+1/14,y),.103,JADE,.103,M.plank,7);
      const p=arc(f,.383),r=.307+.124*Math.cos(i*.831);
      m.ball(...p,r*1.276,.688,snowy?'#799581':i%3?LEAF:MOSS,M.leaf,4,7,.14,i);
      if (snowy) {
        m.ball(p[0],p[1],p[2]+.361,r*1.302,.541,'#dfeaf0',M.snow,4,7,.112,i);
        continue;
      }
      for(const side of [-1,1]){
        const q=[p[0],.574*side,p[2]-.136];
        rosette(m,q,4,.366,.783,i);
        daisy(m,...q,i%2 ? .309 : .23,i%3?'#ef8c71':'#ffe6bf',.634,7,OCHRE,1.26);
      }
    }
  }
  function washPump(m,snowy) {
    m.box(-1.592,-.661,.003,1.546,.713,.204,OAK,M.plank);
    for (let j=-2;j<=2;j++)
      m.box(.56+j*.403-.174,-.606,.206,.56+j*.403+.178,.651,.291,HONEY,M.plank);
    shell(m,-.92,0,[[.208,.415,IRON,M.metal],[.672,.416,JADE,M.metal],[.877,.267,JADE,M.metal],
      [3.318,.252,COPPER,M.metal],[3.49,.297,JADE,M.metal],[4.787,.297,COPPER,M.metal],
      [4.976,.346,JADE,M.metal],[5.259,.194]],9);
    beam(m,[-.953,0,3.809],[.084,0,3.823],.116,JADE,.114,M.metal,8);
    m.cyl(.081,0,3.428,3.822,.177,.113,COPPER,M.metal,8);
    m.cyl(.08,0,3.313,3.498,.154,.155,IRON,M.metal,8);
    m.stem([-.926,-.214,5.13],[-.926,.214,5.13],.112,.112,IRON,M.metal,8);
    m.disc(-.944,.294,4.607,.088,'v',OCHRE,M.metal,9);
    // 木桶在出水口下，绷箍与桶板齐平。用真实水面材质接住水柱。
    const x=.435;
    shell(m,x,0,[[.289,.498,NUT],[.439,.511,OAK,M.plank],[1.534,.652,IRON,M.metal],[1.767,.674,OAK,M.plank],[1.93,.678]],9);
    m.cyl(x,0,.563,.693,.547,.571,IRON,M.metal,9,false);
    m.cyl(x,0,1.914,1.931,.615,.621,snowy?'#c5dde5':'#75b8bf',snowy?M.snow:M.water,10);
    if (snowy) m.cyl(-.92,0,5.241,5.371,.212,.158,'#e4eff1',M.snow,8);
    beam(m,[1.195,-.441,.239],[1.508,.177,3.345],.053,OAK);
    for (const s of [-1,1])beam(m,[1.503,.148,3.234],[1.517,.175+s*.204,3.725],.029,IRON,.026,M.metal);
    beam(m,[1.517,-.04,3.72],[1.517,.399,3.72],.056,OAK);
  }
  // 整根压杆绕铜轴摇动。抬起、压下共三次，水柱与下压对应。
  function pumpArm(f, dz) {
    const a = -.66*Math.sin(3*Math.PI*f)**2, c=Math.cos(a), s=Math.sin(a);
    return [-.926-.627*c+dz*s,0,5.13-.627*s-dz*c];
  }
  const pumpGrip = f => pumpArm(f,1.453);
  fixtures.pump = (m,site,state,o) => washPump(m,o.snowy);
  motion.pump = (m,site,state,o) => {
    const f=o.work?.verb==='pump' && o.work.pk===site.pk ? Math.min(1,Math.max(0,o.progress||0)):0;
    beam(m,[-.926,0,5.13],pumpArm(f,.585),.061,IRON,.059,M.metal,7);
    beam(m,pumpArm(f,.585),pumpArm(f,1.824),.075,OAK,.089,M.plank,8);
    for(const z of [.58,1.018,1.762])
      beam(m,pumpArm(f,z),pumpArm(f,z+.093),.093,COPPER,.093,M.metal,7);
    if(f<=0 || f>=1)return;
    const t=f*3, w=Math.sin((t-.28)*Math.PI)**2, r=.033+.071*w;
    beam(m,[.081,0,3.324],[.081,0,1.937],r,'#acede9',.047+w*.025,M.water,6);
    for(let i=0;i<8;i++) {
      const a=i*2.4,k=(t*2.914+i/8)%1, l=.327*k;
      m.ball(.081+l*Math.cos(a),l*Math.sin(a),1.95+Math.sin(k*Math.PI)*(.087+w*.192),.023,.056,'#d5fbf2',M.glass,3,4);
    }
    for(let i=0;i<3;i++){
      const q=(t*.945+i/3)%1, z=1.943+.035*(1-q);
      m.cyl(.125+q*.203,0,z,z+.015,.084+.387*q,.066+.385*q,'#c6f6e7',M.water,12,false);
    }
  };
  function sluice(m,snowy) {
    // 低矮进水沟，两列菜畦共用。每条交叉通道铺三块踏板，跨过水槽。
    m.box(-.21,-.062,-.042,.21,10.1,.149,NUT,M.stone);
    m.box(-.174,-.037,.151,.167,10.074,.174,snowy?'#bad5da':'#67a7a5',snowy?M.snow:M.water);
    for(const x of [-.197,.197])m.box(x-.033,-.064,.083,x+.033,10.11,.249,'#bbb997',M.stone);
    for(const y of [3.212,6.779,10.243]) for(let j=-1;j<=1;j++)
      m.box(-.593,y+j*.302-.121,.113,.593,y+j*.302+.118,.357,j?OAK:HONEY,M.plank);
    for (const side of [-1,1])for (let j=0;j<3;j++) {
      const y=1.354+j*3.6;
      beam(m,[side*.135,y,.203],[side*.733,y,.253],.082,BLUE,.083,M.metal,7);
      m.cyl(.364*side,y,.237,.574,.046,.041,COPPER,M.metal,5);
      m.cyl(.364*side,y,.573,.643,.114,.118,RED,M.metal,7);
    }
  }
  function waterDrops(m,h,t) {
    // 满桶后只剩间歇落滴，落水前加速，接着起两次小涟漪。
    const x=13.361,y=32.547,z=h(13.28,y), f=(t/2.814)%1;
    const scale=.47+.53*Math.min(1,f*1.914);
    const r=Math.min(1,Math.max(0,(f-.514)/.139));
    if (r<1) m.ball(x,y,z+3.249-1.324*r*r,.047*scale,.14*scale,'#8cced4',M.glass,4,6);
    const k=(f-.653)/.317;
    if (k<0 || k>1) return;
    if (k<.42) for (let j=0;j<4;j++) {
      m.ball(x+.232*k*Math.sin(j*2.4),y+.31*k*Math.cos(j*2.4),z+1.934+Math.sin(k*7.48)*.208,
        .028,.059,'#95ced0',M.glass,3,4);
    }
    for(const u of [k,k-.183]) if (u>0) {
      const radius=.02+.192*Math.sqrt(u);
      m.cyl(x,y,z+1.946,z+1.981-.032*u,radius,radius+.019*(1-u),'#b3ded9',M.water,9,false);
    }
  }
  landscape.garden = (m,h,o) => {
    local(m,16.8,29.12,h(16.8,29.12),m=>roseGate(m,o.snowy));
    wear(m,8.77,29.45,h(8.77,29.45),1.85,1.215,13,true);
    local(m,16.8,18.259,h(16.8,18.259),m=>sluice(m,o.snowy));
    if (o.snowy) return;
    wear(m,13.28,32.547,h(13.28,32.547),2.112,1.214,16,true);
    border(m,h,10.421,28.294,3.865,.216,[CREAM,'#ce6853','#bc91cf'],13,17);
    border(m,h,11.518,33.579,3.684,.382,[OCHRE,'#bd7cc6',CREAM],14,23,1.247);
    border(m,h,20.544,28.621,1.883,.213,[OCHRE,'#e1aa7c'],8,64);
    border(m,h,28.231,38.104,3.669,.992,['#df715f','#eab85a',CREAM],17,72,1.491);
    border(m,h,14.471,36.977,3.122,.981,['#bb74ab',CREAM,'#e49088'],15,93,1.213);
    const sway=m.sway;
    m.sway=.156;
    for (let i=0; i<9;i++) {
      const x=28.472+i*.367, y=37.495+Math.sin(i*2)*.357, z=h(x,y);
      const top=z+3.357+.516*Math.cos(i*2.6);
      beam(m,[x,y,z-.03],[x,y,top],.033,LEAF,.023,M.leaf,4);
      for(let j=0;j<5;j++)leaf(m,x,y,z+.486+j*.42,i+j*2.4,.445,.136,.506,.238,LEAF,MOSS);
      daisy(m,x,y,top,.322,i%2?'#e78e64':'#f8c654',.78,8,NUT,1.015);
    }
    m.sway=sway;
  };

  function pickingLadder(m) {
    for(const x of [-.58,.58]) {
      beam(m,[x,.439,-.026],[x,-.69,8.221],.084,HONEY,.071);
      beam(m,[x,-.519,-.027],[x,-.139,4.397],.063,OAK);
      m.cyl(x,.413,.021,.412,.109,.098,IRON,M.metal,6);
    }
    for(let j=0;j<7;j++) {
      const z=.834+j*1.111, y=.439-z*.137;
      m.box(-.652,y-.111,z-.131,.652,y+.132,z+.046,OAK,M.plank,HONEY);
    }
    const y=.439-5.278*.137;
    m.box(-.661,y+.133,4.195,-.249,y+.175,5.477,'#c77664',M.cloth);
    m.box(-.662,y+.172,4.373,-.248,y+.181,4.487,CREAM,M.cloth);
  }
  function packingBench(m) {
    for (const x of [-1.321,1.321]) for(const y of [-.488,.488])
      m.box(x-.073,y-.096,-.051,x+.073,y+.096,2.703,NUT,M.plank);
    for (const z of [.694, 2.666]) {
      m.box(-1.532,-.698,z,1.532,.699,z+.249,OAK,M.plank,HONEY);
      m.box(-1.584,.646,z,1.584,.717,z+.207,JADE,M.plank);
    }
    for (const x of [-.918,0,.918]) basket(m,x,0,.949,.424,HONEY,false);
    // 折回一角的防尘布，玻璃罐的盖子系上布结。
    m.box(-1.313,-.681,2.909,.133,.736,2.969,'#ba604e',M.cloth);
    m.box(-1.313,.707,1.973,.133,.755,2.969,'#ad594e',M.cloth);
    for(const h of [2.049,2.177])m.box(-1.314,.748,h,.133,.771,h+.064,CREAM,M.cloth);
    for (let i=0;i<5;i++) {
      const x=-1.068+(i%3)*.434, y=i>2 ? .289 : -.216;
      const color=['#ba6245','#cb903a','#7b474d'][i%3];
      shell(m,x,y,[[2.97,.159,color],[3.055,.185,color],[3.723,.185,CREAM],
        [3.842,.127,JADE],[3.953,.199,CREAM,M.cloth],[4.051,.141]],7);
      m.disc(x,y+.184,3.417,.081,'v',CREAM,M.cloth,6);
      m.disc(x,y+.19,3.417,.04,'v',color,M.flat,6);
      for (const d of [-1,1]) {
        beam(m,[x,y+.192,3.942],[x+.113*d,y+.224,3.836],.017,JADE,.014,M.cloth,4);
        beam(m,[x,y+.192,3.936],[x+.082*d,y+.214,4.025],.013,JADE,.019,M.cloth,4);
      }
      m.ball(x,y+.189,3.942,.031,.091,'#6e9465',M.cloth,3,5);
    }
    basket(m,.819,0,2.916,.552,HONEY,true);
    for (let i=0;i<5;i++) {
      const a=2.4*i, x=.819+Math.cos(a)*.271, y=Math.sin(a)*.26;
      m.ball(x,y,3.812,.132,.328,i%2?'#c45430':'#deb541',M.flat,4,6);
      leaf(m,x,y,4.112,a+.615,.187,.067,.071,.091,LEAF,MOSS);
    }
  }
  landscape.orchard = (m,h,o) => {
    local(m,14.74,35.69,h(14.74,35.69),pickingLadder);
    local(m,29.75,38.45,h(29.75,38.45),packingBench);
    if (o.snowy) return;
    wear(m,29.75,38.45,h(29.75,38.45),2.016,1.078,16);
    for(const v of [31.8,35.3]) wear(m,36.71,v+.235,h(36.71,v),1.291,1.223,v);
    for (const [i,x,y,dx,dy] of [[0,14.87,37.25,3.368,.072],[1,10.05,30.06,.091,5.077],
      [2,31.742,37.649,4.728,-.119],[3,34.947,30.394,.053,4.879],[4,15.373,24.019,2.112,1.761]]) {
      border(m,h,x,y,dx,dy,['#f2a6a4','#e7b4ae','#f6ecbf','#bba4cd'],17,61+i,.84);
    }
  };
  function hayBales(m) {
    for (let i=0;i<3;i++) {
      const x=i===2 ? 0 : (i-.5)*1.517, z=i===2 ? 2.064 : -.054;
      const ring=[[.457,.044],[.631,.298],[.657,1.786],[.533,2.067],[-.516,2.111],[-.631,1.781],[-.651,.269],[-.442,.053]];
      const p=(k,dx,height=1)=>[x+dx,ring[k%8][0]*height,z+1+(ring[k%8][1]-1)*height];
      for(let k=0;k<8;k++) {
        const color=k===3?'#edc768':'#ce9747';
        m.quad(p(k,-.721),p(k,.721),p(k+1,.721),p(k+1,-.721),color,M.pthatch);
        for (const sign of [-1,1]) {
          m.tri(p(k,.721*sign),p(k+1,.721*sign),[x+sign*.746,0,z+1.093],'#d5a554',M.pthatch);
          const a=.402*sign-.045,b=.402*sign+.045;
          m.quad(p(k,a,1.038),p(k,b,1.038),p(k+1,b,1.038),p(k+1,a,1.038),'#946138',M.cloth);
        }
      }
      for (let k=0;k<35;k++) {
        const d=k%2 ? 1 : -1, t=z+.271+rand(42+i,k)*1.421;
        const q=(rand(i+32,k)-.5)*1.117, y=d*.643, c=k%3 ? OCHRE : '#e8bf71';
        const l=[x+q-.087,y,t], r=[x+q+.131,y,t+.028+rand(21,k)*.173];
        m.tri(l,r,[x+q,y+d*.063,t+.058],c,M.leaf);
        m.tri(l,r,[x+q-.037,y+d*.049,t+.196],c,M.leaf);
      }
      for (let j=0;j<12;j++) {
        const q=(rand(i+67,j)-.5)*1.197, y=(rand(i+37,j)-.5)*.82;
        m.tri([x+q,y,z+2.076],[x+q+.133,y+.034,z+2.106],[x+q-.085,y+.084,z+2.14],'#f0d177',M.leaf);
      }
    }
  }
  function dryingRail(m) {
    for (const x of [-1.066,1.066]) {
      m.box(x-.087,-.411,-.051,x+.087,.411,.241,NUT,M.plank);
      m.box(x-.077,-.071,.191,x+.077,.096,6.449,OAK,M.plank);
      m.cyl(x,0,6.421,6.665,.128,.083,CREAM,M.plank,6);
    }
    for(const z of [1.245,6.265])beam(m,[-1.142,0,z],[1.142,0,z],.061,HONEY);
    for (let i=0;i<4;i++) {
      const x=(i-1.5)*.462, low=2.846+Math.sin(i*4.439)*.52;
      // 绕横杆折回的绞纱，底部有弧形回钩，线束在中下部打结。
      const shade=[['#efdfbd','#fff2d4'],[JADE,'#67a093'],['#bd6757','#d5836c'],['#d39743','#e8b964']][i];
      for (let j=0;j<4;j++) {
        const dx=(j-1.5)*.073, color=shade[j%2], pts=[];
        for (const side of [-1,1]) {
          const curve = [];
          for(let k=0;k<=6;k++) {
            const f=k/6;
            const q=.115+.029*Math.cos(f*6.28+i)-.045*Math.sin(f*2.964);
            curve.push([x+dx+.038*Math.sin(f*7+i+j*.432),side*q+.028*Math.sin(f*9+i),
              6.349-f*(6.349-low)]);
          }
          if (side<0) pts.push([x+dx,0,6.625],...curve);
          else pts.push([x+dx,0,low-.232],...curve.reverse(),[x+dx,0,6.625]);
        }
        for(let k=0;k<pts.length-1;k++) beam(m,pts[k],pts[k+1],.049,color,.049,M.cloth,5);
      }
      const tint=i?CREAM:RED;
      m.cyl(x,0,low+.424,low+.673,.196,.188,tint,M.cloth,8);
      for(const d of [-1,1])beam(m,[x,.157,low+.543],[x+d*.096,.235,low+.267],.029,tint,.034,M.cloth,4);
    }
  }
  landscape.pasture = (m,h,o) => {
    local(m,15.19,29.43,h(15.19,29.43),hayBales);
    local(m,12.88,32.18,h(12.88,32.18),dryingRail);
    // 草棚背后的横绳避开主路和牛群，用来辨认牧场边界。
    const a=10.37,b=20.61,y=22.66;
    for(const k of [a,b]) {
      m.cyl(k,y,h(k,y)+3.22,h(k,y)+8.713,.077,.068,OAK,M.plank,6);
      m.ball(k,y,h(k,y)+8.827,.128,.306,OCHRE,M.metal,4,7);
    }
    for(let j=0;j<14;j++) {
      const p=t=>[a+(b-a)*t,y,.6+8.412-7.194*t*(1-t)];
      beam(m,p(j/14),p((j+1)/14),.024,NUT,.024,M.cloth,4);
    }
    if (o.snowy) return;
    for (const [u,v,x,y] of [[15.19,29.43,2.137,1.251],[21.213,27.6,2.378,1.319],
      [13.53,33.84,1.782,1.38],[29.9,38.72,1.718,1.531]]) wear(m,u,v,h(u,v),x,y,u+v);
    border(m,h,10.923,36.733,6.247,.1,[CREAM,'#f5dd90',WOOL],14,45,.774);
    border(m,h,31.65,38.113,3.101,-.312,[RED,OCHRE,CREAM],13,51,.878);
    border(m,h,10.95,23.129,8.293,.151,[WOOL,'#d1acd7',CREAM],23,93,.859);
  };
  function pennants(m,t) {
    for(let j=0;j<14;j++){
      const u=(j+.5)/14, d=.158*Math.sin(t*2.16-j*.467);
      const p=f=>[10.37+10.24*f,22.66,.6+8.412-7.194*f*(1-f)];
      const [x,y,z]=p(u);
      m.tri(p(u-.024), p(u+.024), [x+.127*d,y+.23+d,z-1.453+.114*Math.sin(j+t)],[CREAM,RED,JADE,OCHRE][j%4],M.cloth);
    }
  }
  const obstacles = id => obstacle[id] || empty;
  PP.COUNTRY3D = {millGrip,pumpGrip,sites, obstacles, barriers:id=>barriers[id] || empty, solid, reserve, build, products, dyn};
  (PP.geometryModules ||= {}).country3d = loadCountry3d;
})();
