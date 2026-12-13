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
    coffee:[[11.22,17.482,15.382,17.482],[17.101,17.551,20.881,17.551]],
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
    coffee:[[9.712,20.343,.674,.837],[9.831,21.857,.463,.604]],
    farm:[[16.07, 37.41, 1.873, .911], [16.37, 29.247, .219], [30.46, 38.47, 1.978, 1.029], [28.674, 28.4, .342]],
    garden:[[14.59, 29.12, .221, .526], [19.01, 29.12, .221, .526]],
    orchard:[[14.74, 35.69, .767, .538], [29.75, 38.45, 1.562, .734]],
    pasture:[[15.19, 29.43, 1.626, .912], [12.88, 32.18, 1.263, .441], [19.37, 27.2, .435],
      [14.51,23.678,1.921,.646]]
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
  const unit = (x,y,z) => {const n=Math.hypot(x,y,z)||1;return [x/n,y/n,z/n];};
  const radial = (p,a,d,h=0) => [p[0]+Math.cos(a)*d,p[1]+Math.sin(a)*d,p[2]+h];
  const mix = (a,b,f) => [a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f,a[2]+(b[2]-a[2])*f];
  const shade = (col,k) => {
    const c=typeof col==='string'?PP.g3.hex(col):col;
    return [Math.min(1,c[0]*k),Math.min(1,c[1]*k),Math.min(1,c[2]*k)];
  };
  const face = (m,a,b,c,mat) => m.triN(a.p,b.p,c.p,a.n,b.n,c.n,a.c,b.c,c.c,mat);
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
    const fixed=group===fixtures,moving=group===motion;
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
      // 常驻模型不依赖背包。静置中的泵不需要每帧遍历六块地，堆肥箱动画也只看手上的工作。
      const needsState=!fixed&&(!moving||id==='coffee'||s.kind==='fruit'||(s.kind==='pump'&&o.work?.verb==='pump'));
      draw(m,s,needsState?read?.(s):null,o);
      m.sway = sway;
    }
    m.at(ox, oy, oz).pk(pick);
  }
  function build(m, id, h, o = {}) {
    if (!plots[id]) return;
    if(id!=='coffee')fieldMargins(m,id,h,o);
    if(id!=='coffee')for (const edge of barriers[id]) fence(m, h, edge, id === 'pasture');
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
  // 顺着主脉卷起的叶肉。叶缘的明暗随曲面法线过渡，背面也保留嫩色。
  function leaf(m,x,y,z,a,len,w,rise,arch,color,vein) {
    const c=Math.cos(a),s=Math.sin(a),bend=.084*Math.sin(x+z+a*3),twist=Math.sin(a*5.6+x)*.16;
    const base=shade(color,.85),tip=shade(vein||color,1.03);
    const at=(t,side,width=0)=>{
      const bulge=4*t*(1-t),d=w*(side*width+bend*bulge*1.4);
      const slope=-(rise+arch*4*(1-2*t))/(Z*len);
      const edge=side*(.38+.21*t)+twist;
      return {p:[x+c*len*t-s*d,y+s*len*t+c*d,z+rise*t+arch*bulge-w*width*(.74+side*twist)],
        n:unit(c*slope-s*edge,s*slope+c*edge,1),
        c:shade(mix(base,tip,Math.min(1,.17+t*.76)),side===0?1.095:side>0?.93:.98)};
    };
    const b=at(0,0),mid=at(.47,0),end=at(1,0);
    for(const k of [-1,1]){
      const l=at(.22,k,.725),r=at(.489,k,1),t=at(.768,k,.653);
      const fan=[b,l,r,t,end];
      for(let j=0;j<4;j++)face(m,mid,fan[k<0?j:j+1],fan[k<0?j+1:j],M.leaf);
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

  // 磨坊的车辙、蜂场踩出来的小路、菜畦间的窄路和奶牛的蹄印。贴合已有网格地形。
  const tracks={
    farm:[[[16.43,36.45],[17.13,32.02],[17.51,29.35],[20.56,27.12]],
      [[16.95,31.63],[20.33,32.39],[24.11,33.28],[27.79,33.14]]],
    orchard:[[[14.82,34.61],[17.25,31.16],[19.13,29.76],[21.37,29.78],[25.63,33.86]],
      [[17.47,31.18],[16.57,27.33],[14.78,25.86]],
      [[31.65,33.22],[33.27,33.81],[35.27,33.79],[35.36,35.53]]],
    garden:[[[16.95,28.28],[16.83,30.41],[16.31,32.6],[14.75,33.41]],
      [[16.78,30.45],[20.05,31.02],[23.83,33.84],[26.72,34.21]],
      [[11.52,30.78],[10.39,30.69],[9.34,30.55]]],
    pasture:[[[21.57,27.74],[21.29,30.39],[21.99,32.71],[24.71,33.86]],
      [[14.76,24.51],[16.85,25.29],[17.637,26.29],[20.67,28.63]],
      [[15.25,33.47],[17.35,33.31],[19.52,32.54],[21.69,31.57]]]
  };
  function countryTrail(m,id,h,path,idx,o){
    const hoof=id==='pasture',up=[0,0,1],snow=o.snowy,fall=o.season==='autumn';
    const width=hoof?.696:id==='garden'?.53:id==='orchard'?.432:.651;
    const tint=snow?['#d5dfe2','#c7d1d1','#b3c1c5']:fall?['#afa354','#af9453','#bc9051']:
      hoof?['#98ad57','#a79f56','#a28a4e']:id==='orchard'?['#98ad68','#af9f61','#c8a36a']:
      ['#9baa57','#b99c5e','#cd9f64'];
    let prev;
    for(let j=1;j<path.length;j++){
      const [x,y]=path[j-1],[u,v]=path[j],angle=Math.atan2(v-y,u-x),n=Math.ceil(Math.hypot(u-x,v-y)*2.84);
      for(let k=j===1?0:1;k<=n;k++){
        const f=k/n,key=j*61+k+idx*264;
        const w=width*Math.min(1,j===1?k*.27+.17:1,j===path.length-1?(n-k)*.273+.18:1);
        const ctr=[x+(u-x)*f,y+(v-y)*f,0];
        const at=(offset,z)=>{
          const [a,b]=radial(ctr,angle+Math.PI*.5,offset);
          return [a,b,h(a,b)+z];
        };
        const p=[-1,-.683,-.069,.626,1].map((s,i)=>{
          const base=(.897+.216*rand(key,i))*w*s+.044*Math.sin(k*.852);
          return {p:at(base,Math.abs(s)===1?-.014:.041+.017*(1-Math.abs(s))-.011*idx),
            n:up,c:shade(tint[2-Math.abs(i-2)],.956+.089*rand(key,11+i))};
        });
        if(prev)for(let i=0;i<4;i++){
          face(m,prev[i],p[i],p[i+1],M.soil);
          face(m,prev[i],p[i+1],prev[i+1],M.soil);
        }
        prev=p;
        if(hoof&&k%2===1){
          const side=k%4===3?-1:1;
          const p=at(w*.34*side,.07-.011*idx),d=angle+.169*side;
          for(const sign of [-1,1]){
            const a=radial(p,d+Math.PI/2,sign*.031),b=radial(a,d,.174);
            const c=radial(a,d+Math.PI/2,sign*.078),e=radial(c,d,.085,.008);
            m.quad(a,b,e,c,snow?'#9faeb4':'#82643b',M.soil);
          }
        }else if(!snow){
          const a=at(w*.646*(k%2?-1:1),.057-.011*idx);
          if(id==='orchard'&&rand(key,3)>.413){
            const color=fall?'#c16c35':o.season==='spring'?'#ffcdb1':'#b8c168';
            leaf(m,...a,2.41*key,.158,.053,.019,.056,color);
          }else{
            const q=radial(a,key,.097,.024),r=radial(a,key+1.25,.106,.017);
            m.tri(a,q,r,k%3?'#8f7449':'#e0b777',M.stone);
          }
        }
      }
    }
  }
  // 紧沿栅栏留一条没有被割平的草带。长草按株丛分配，短草向常走的路面渐次过渡。
  function fieldMargins(m,id,h,o){
    const prev=m.sway;
    m.sway=.001;
    tracks[id].forEach((path,i)=>countryTrail(m,id,h,path,i,o));
    const fall=o.season==='autumn',spring=o.season==='spring',snow=o.snowy;
    const green=snow?['#857965','#b19567','#dfcb98']:fall?['#7a803e','#9b9846','#d6a246']:
      spring?['#487943','#80aa48','#b4cb6b']:['#43683a','#729245','#9cb053'];
    for(const [j,[x,y,X,Y]] of barriers[id].entries()){
      const a=Math.atan2(Y-y,X-x),n=Math.ceil(Math.hypot(Y-y,X-x)*2.64);
      for(let i=0;i<n;i++){
        const seed=j*97+i+115;
        const f=(i+rand(i,j)*.87)/n,d=(i%3?1:-1)*(.124+.343*rand(seed,13));
        const cx=x+(X-x)*f-Math.sin(a)*d,cy=y+(Y-y)*f+Math.cos(a)*d;
        if(id==='pasture'&&Math.abs(cy-23.68)<1.011&&Math.abs(cx-14.51)<2.203)continue;
        const scale=.616+.596*rand(seed,1),tuft=rand(seed,7);
        if(snow&&tuft<.579){
          const p=[cx,cy,h(cx,cy)+.022];
          m.ball(...p,.151*scale,.219*scale,'#e4edf6',M.snow,3,6,.15,i);
          continue;
        }
        m.sway=.218;
        for(let k=0;k<9;k++){
          const t=k*2.4+i,dx=Math.cos(t),dy=Math.sin(t),w=.036+.043*rand(seed,k);
          const u=cx+dx*rand(k+9,seed)*.241,v=cy+dy*rand(k+7,seed)*.213;
          const p=[u,v,h(u,v)-.057],height=(.52+.95*rand(seed+3,k))*(snow?.75:1)*scale;
          const amount=.113+.18*rand(seed+4,k),q=radial(p,t,amount*.44,height*.634);
          const l=radial(q,t-1.57,w*.43,-.031),r=radial(q,t+1.57,w*.43,-.031);
          const tip=radial(p,t,amount,height*.814);
          m.tri(radial(p,t-1.57,w),radial(p,t+1.57,w),r,green[0],M.leaf);
          m.tri(radial(p,t-1.57,w),r,l,green[1],M.leaf);m.tri(l,r,tip,green[k%2?1:2],M.leaf);
          if(k===0&&tuft>.531){
            const end=radial(p,t,.178,height+.641);
            beam(m,p,end,.012,green[1],.008,M.leaf,3);
            for(let b=0;b<7;b++){
              const u=radial(end,t,-.021*b,-.065*b);
              m.tri(u,radial(u,t+b*2.4,.061,.125),radial(u,t+.438,.026,.262),snow?CREAM:fall?OCHRE:'#bfd17d',M.leaf);
            }
          }
        }
        if(!snow&&tuft<.33){
          const p=[cx,cy,h(cx,cy)],colors=id==='farm'?['#d86442','#778fc7','#eac55b']:id==='pasture'?
            ['#e9bfbe','#faf2d5','#dbc0dc']:['#ffd7a1','#e4a16d','#e5c8ec'];
          const q=radial(p,seed,.159,scale*1.358);
          beam(m,p,q,.019,green[1],.015,M.leaf,4);
          bloomSpur(m,q,a+.438,.172,colors[i%3],seed);
        }
      }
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
    const offset=rice?.383:.082+rand(seed,7)*.148;
    const pt=(f,d,w=0)=>[top[0]+c*(f*offset+w)-s*d,top[1]+s*(f*offset+w)+c*d,
      top[2]+f*(rice?.79-f*1.181:.826-.097*f)];
    // 交错的小穗绕着穗轴长，外稃的尖端继续长出细芒。水稻穗梗更重，末段下弯。
    for(let i=0;i<8;i++){
      const side=i%2?-1:1,f=i*.103,w=1.112-.057*i;
      const u=(rice?.052:.057)*side*w,width=(rice?.03:.041)*w;
      const twist=(rand(seed+i,37)-.5)*.063,base=pt(f,0,twist*.3),tip=pt(f+.289,u*1.262,twist*.921);
      const hull=[pt(f+.138,u,twist-width),pt(f+.157,u+side*width,twist),
        pt(f+.137,u,twist+width),pt(f+.154,.003*side,twist*.5)];
      const hue=shade(crop,.92+.134*rand(i,seed));
      for(let k=0;k<4;k++){
        const a=hull[k],b=hull[(k+1)%4];
        m.tri(base,a,b,k===2?stem:leafCol);
        m.tri(tip,b,a,k?crop:hue);
      }
      if(!rice){
        const end=pt(f+.521+.13*rand(i+7,seed),u*1.67,twist+.023);
        m.tri(tip,hull[1],end,hue,M.leaf);
      }
    }
    m.tri(pt(.793,-.032),pt(.791,.03),pt(1.254,.016),crop);
  }
  harvest.wheat = (m, site, state,o) => {
    const st = state?.stage ?? 0;
    m.sway = st ? .37 : 0;
    for (let i = -3; i <= 3; i++) for (let j = 0; j < 13; j++) {
      const seed = (i + 4) * 39 + j + site.i * 163;
      const x = i * .658 + (rand(seed, 2) - .5) * .247, y = (j - 6) * .386 + .172 * rand(seed, 6);
      const ht = [.25, .84, 1.86, 2.467][st] * (.867 + .28 * rand(seed, 3))*(1+.081*Math.sin(j*.78+i*.53));
      grain(m, x, y, .15, ht, seed, st);
      if((i+j)%3===0){
        const base=[x-.078,y-.033,.287];
        const straw=o.snowy?'#dde8ed':o.season==='spring'?'#9f9e4a':'#d4ac5e';
        for(let l=0;l<3;l++)m.tri(base,radial(base,l+seed,.174,.039),radial(base,l+seed+.255,.123,.083),straw,M.flat);
      }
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
    const center=z+ht*.916,twist=seed*2.4,lobes=pumpkin?9:7,n=lobes*(pumpkin?4:3),rings=8;
    // 瓜棱压暗凹沟，肩部与蒂部拉开。西瓜条纹沿经线轻微游移，底部保留浅色接地面。
    const rib=['#c6601e','#ef9135','#f6a445','#ec8b33'].map(col=>shade(col,.977+.068*rand(seed,6)));
    const ring=j=>Array.from({length:n},(_,i)=>{
      const a=twist+i*TAU/n+(pumpkin?0:.124*Math.sin(j*.826+seed));
      const b=j*Math.PI/rings,sb=Math.sin(b),cb=Math.cos(b),flute=Math.cos(a*lobes-twist*lobes);
      const ribbing=pumpkin?(1-.079*flute-.033*(i%4===0)):1;
      const q=r*sb*ribbing,c=Math.cos(a),s=Math.sin(a),d=pumpkin?.213*ht*Math.pow(Math.max(0,-cb),14):0;
      const tangent=pumpkin?-.63*Math.sin((a-twist)*lobes)*sb:0;
      const col=pumpkin?rib[i%4]:j<2?'#b8be59':i%3?'#67974a':'#3b6f43';
      return {p:[x+c*q*(pumpkin?1:1.136),y+s*q,center-ht*cb-d],
        n:unit(c*sb-s*tangent,s*sb+c*tangent,-cb*r*Z/ht),c:shade(col,1-cb*.084)};
    });
    let low=ring(0);
    for(let j=1;j<=rings;j++){
      const high=ring(j);
      for(let i=0;i<n;i++){
        const k=(i+1)%n;
        if(j>1)face(m,low[i],low[k],high[k],M.flat);
        if(j<rings)face(m,low[i],high[k],high[i],M.flat);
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
  // 攀援月季的花朵围绕法向展开。内层卷起，外层向下翻，向门外的花能看到花心。
  function rose(m,p,seed,yaw,tilt=.73){
    const radius=.302+.078*rand(seed,24),u=tilt,v=Math.sqrt(1-u*u),c=Math.cos(yaw),s=Math.sin(yaw);
    const orient=(x,y,h)=>[(v*x+u*h)*c-s*y,(v*x+u*h)*s+c*y,v*h-u*x];
    const bud=seed%3?'#b43343':'#b54053',edge=seed%3?'#ffa08a':'#ffbaac';
    for(let i=0;i<12;i++){
      const d=i/12,a=i*2.4+seed,r=1-.806*d,b=.149+.536*d;
      const point=(turn,width,height,light)=>{
        const t=a+turn,x=Math.cos(t),y=Math.sin(t);
        const [X,Y,H]=orient(x*width*r,y*width*r,height);
        return {p:[p[0]+radius*X,p[1]+radius*Y,p[2]+Z*radius*H],
          n:unit(...orient(x,y,.559+.32*light)),c:mix(shade(bud,1.123-.406*d),shade(edge,1-.191*d),light)};
      };
      const mid=point(0,.778,b-.154,.42);
      const petal=[point(-.4,.131,-.319,0),point(-1,.669,b-.184,.31),
        point(-.731,.908,b+.016,.756),point(-.313,1.017,b+.091,.938),
        point(0,1,b+.068,.989),point(.416,.963,b+.133,.923),
        point(.851,.783,b+.011,.763),point(.841,.489,b-.246,.147)];
      for(let k=0;k<petal.length;k++)face(m,mid,petal[k],petal[(k+1)%petal.length],M.flat);
    }
  }
  function bloom(m,p,crop,color,seed){
    const [x,y,z]=p;
    if(crop==='sunflower')return sunflower(m,x,y,z,seed);
    if(crop==='rose')return rose(m,p,seed,seed*2.4,.273);
    const h=.536,phase=seed*2.4;
    m.ball(x,y,z,.132,h,color,M.flat,4,7);
    for(let i=0;i<6;i++){
      const a=phase+i*2.4,c=Math.cos(a),s=Math.sin(a),r=.184+.047*(i%2);
      const q=(d,w,h)=>[x+(c*d-s*w)*r,y+(s*d+c*w)*r,z+h];
      const top=.438+.142*rand(seed,i);
      const base=q(.16,0,-h),mid=q(1.132,0,-.021),lip=q(.768,.16,top);
      const col=[color,'#f27782','#ffb2a0'];
      const l=q(.763,-.754,.119),r0=q(.762,.735,.061);
      m.quad(base,l,lip,mid,col[i%2]);
      m.quad(base,mid,lip,r0,col[1+i%2]);
      m.tri(l,q(.854,-.537,top*.894),lip,col[2]);
    }
    for(let i=0;i<5;i++)leaf(m,x,y,z-h,phase+i*1.256,.133,.056,.169,.07,LEAF,MOSS);
  }
  // 茄科果实共用的五层受光剖面，果柄、萼片和果身共用蒂点。
  function nightshade(m,p,crop,seed,color,k) {
    const pepper=crop==='pepper',egg=crop==='eggplant',a=seed*2.411,r=(egg?.139:pepper?.174:.186)*k;
    const length=(egg?1.193:pepper?.834:.709)*k,n=12;
    const low=shade(color,.698),light=shade(color,1.133);
    const form=egg?[[.01,.078],[.412,.132],[.707,.342],[1.013,.67],[.887,.844],[.539,.965],[.024,1]]:
      pepper?[[.01,.103],[.733,.022],[.993,.232],[.968,.537],[.848,.883],[.535,.973],[.013,.889]]:
      [[.01,.106],[.626,.025],[.945,.246],[1,.503],[.871,.774],[.49,.958],[.01,.978]];
    let old;
    for(const [j,[width,f]] of form.entries()){
      const row=[];
      for(let i=0;i<n;i++){
        const angle=i*TAU/n,theta=angle+a,off=Math.cos(angle*(pepper?4:5));
        const w=width*r*(1+off*(pepper?.129:egg?.012:.049));
        const pole=j===0||j===form.length-1;
        const center=radial(p,a,(egg?.114:.034)*k*f*f,-length*f+(pole?0:.019*off));
        const q=radial(center,theta,pole?0:w),c=Math.cos(theta),s=Math.sin(theta);
        const norm=unit(c,s,j===0?-.18:j===1?.941:j===2?.364:j===3?.054:j===4?-.491:-1.512);
        const hue=mix(low,light,.661-.486*f+.14*off+.102*Math.sin(a));
        const shine=Math.max(0,(.841*s-.52*c))**9*(j===2?.343:j===3?.109:.012);
        row.push({p:q,n:norm,c:mix(hue,[1,.915,.758],shine)});
      }
      if(old)for(let i=0;i<n;i++){
        const b=(i+1)%n;
        if(j!==1)face(m,old[i],row[i],old[b],M.flat);
        if(j!==form.length-1)face(m,old[b],row[i],row[b],M.flat);
      }
      old=row;
    }
    for(let i=0;i<5;i++){
      const t=a+i*1.256;
      const mid=radial(p,t,.513*r,.034),l=radial(p,t-.65,.41*r,.01),right=radial(p,t+.627,.429*r,.008);
      const tip=radial(p,t+.122,.934*r,egg?-.339:-.089);
      m.quad(p,l,tip,mid,LEAF,M.leaf);m.quad(p,mid,tip,right,MOSS,M.leaf);
    }
  }
  function pinnate(m,p,a,len,height,seed,dark,light,carrot){
    const mid=radial(p,a,len*.526,height*.662),tip=radial(p,a,len,height);
    beam(m,p,mid,.013,dark,.012,M.leaf,3);beam(m,mid,tip,.012,light,.006,M.leaf,3);
    for(let j=0;j<4;j++){
      const k=j/4,f=j*.237+.19;
      const base=f<.5?mix(p,mid,f*2):mix(mid,tip,(f-.5)*2);
      for(const d of [-1,1]){
        const t=a+d*(1.21-.41*k),size=(carrot?.119:.173)*(1-.41*k);
        const q=radial(base,t,size,.173+.032*rand(j,seed));
        const l=radial(base,t+.49,size*.516,.151),r=radial(base,t-.518,size*.637,.113);
        const x=radial(q,t+.125,.072,.061);
        m.tri(base,r,q,dark,M.leaf);m.quad(base,q,x,l,light,M.leaf);
      }
    }
    leaf(m,...tip,a,.167,.056,.111,.125,dark,light);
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
      if (ready) m.ball(x, y, z + .071, crop === 'carrot' ? .167 : .234, .435, col, M.flat, 6, 11);
      if (crop === 'onion') {
        for (let j = 0; j < 6; j++) beam(m, [x, y, top], [x + .239 * Math.sin(j), y + .245 * Math.cos(j), top + .967 + rand(seed, j)], .036, light, .012, M.leaf, 4);
      } else if(crop==='carrot'){
        for(let j=0;j<5;j++){
          const k=rand(j,seed);
          pinnate(m,[x,y,top],seed+2.412*j,.227+.207*k,(ready?1.253:.776)*(1.24-.698*k),seed+j,dark,light,true);
        }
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
        if(crop==='tomato'&&i%2===0)pinnate(m,q,a,.433,.016+i*.064,seed+i,dark,light,false);
        else leaf(m, ...q, a, .386, .179, .134 + i * .077, .21, dark, light);
        if (!climbing) leaf(m, ...q, a + 2.18, .456, .162, .137, .21, dark, light);
        prev = q;
      }
      if(!ready){
        if(['tomato','pepper','eggplant','pea','blueberry'].includes(crop)){
          const t=seed*2.4,p=pt(.81),tip=radial(p,t,.193,.046);
          beam(m,p,tip,.021,dark,.015,M.leaf,4);
          bloomSpur(m,tip,t,.144,crop==='tomato'?'#f7ca48':plant?.flw||CREAM,seed);
        }
        return;
      }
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
          const k=.819+.212*rand(seed,6+s),tomato=crop==='tomato';
          const color=crop==='pepper'&&s<0?RED:tomato?['#be3929','#dc4532','#ef6432'][Math.abs(seed+s)%3]:col;
          const pedicel=[X,Y,H];
          nightshade(m,pedicel,crop,seed+s,color,k);
          if(tomato){
            const top=[X+.263*s,Y+(y<0?-.131:.131),H+.112];
            beam(m,origin,top,.021,dark,.015,M.leaf,4);
            nightshade(m,top,crop,seed-s,seed%3?'#ef893b':'#d8ad41',k*.638);
          }
        }
      }
    }
  }
  const earth=['#b68452','#97643d','#7e4e34','#62402c','#462f24'];
  harvest.plot = (m, site, state,o) => {
    // 雨后空畦也会吸水。与 COUNTRY.key 使用同一含水档，只在变档时重绘。
    const water=state?.moisture??o.field?.(site.i)?.moisture;
    const grade=Number.isFinite(water)?Math.max(0,Math.min(4,Math.floor(water*5))):state?.wet?3:0;
    const wet=grade>=3,crop=state?.crop;
    for (const side of [-1, 1]) {
      furrow(m, 0, .52 * side, 2.269, .519, .257, .271, earth[grade]);
      // 撒开的细土、秸秆和种穴沿垄起伏。浇水后的沟色较深，低处留小片水光。
      for (let i=0;i<23;i++) {
        const key=site.i+side*38, x=-1.947+3.884*rand(key,i), t=rand(i,key+4)-.5;
        const y=side*(.509+t*.776), z=.528-.067*Math.max(Math.abs(x)/1.982,Math.abs(t)*1.769);
        const c=shade(earth[grade],i%3?.785:1.233);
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
        if (wet&&(grade===4||j%2===site.i%2)) patch(m,x+.096*side,side*.133,.489,grade===4?.338:.18,.063,'#66807a',site.i+j,M.water);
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

  // 三种果树的树冠由主枝和短果枝共同决定。静态和采摘层反复走同一套节点。
  const orchards=[
    {bark:'#73503b',summer:['#365f3b','#639142','#a4bc50'],spring:['#628444','#99ba56','#cedd76'],
      autumn:['#8c6335','#c78d39','#daba59'],blossom:'#fff0e5',n:7,span:2.29,h:11.26,width:.37},
    {bark:'#684833',summer:['#335f47','#608544','#94b556'],spring:['#538354','#96ae45','#bad973'],
      autumn:['#8e4936','#bf632e','#e2a050'],blossom:'#fffbdc',n:6,span:1.76,h:11.74,width:.31},
    {bark:'#895441',summer:['#356b51','#5b9958','#a6c268'],spring:['#64904f','#93be63','#d0dd87'],
      autumn:['#a15937','#d48a35','#ecc458'],blossom:'#fa9ab3',n:7,span:2.45,h:11.08,width:.236}
  ];
  function branch(m,pts,radii,col,n=6,seed=4) {
    // 弯木沿中线平行输送截面，保留树皮纵向的棱线和枝领。
    let prev,side=[1,0,0];
    const cross=(a,b)=>unit(a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]);
    for(let j=0;j<pts.length;j++){
      const p=pts[j],r=radii[j],a=pts[Math.max(0,j-1)],b=pts[Math.min(pts.length-1,j+1)];
      const tangent=unit(b[0]-a[0],b[1]-a[1],(b[2]-a[2])/Z);
      if(!j&&Math.abs(tangent[0])>.81)side=[0,1,0];
      const up=cross(tangent,side);side=cross(up,tangent);
      const row=[];
      for(let i=0;i<n;i++){
        const t=TAU*i/n+.088*j+seed,c=Math.cos(t),s=Math.sin(t),f=rand(seed,i);
        const normal=side.map((v,k)=>v*c+up[k]*s),d=r*(.941+.123*f);
        row.push({p:[p[0]+normal[0]*d,p[1]+normal[1]*d,p[2]+normal[2]*d*Z],
          n:normal,c:shade(col,(.859+.24*f)*(.92+.155*j/pts.length))});
      }
      if(prev)for(let i=0;i<n;i++){
        const k=(i+1)%n;
        face(m,prev[i],prev[k],row[k],M.bark);face(m,prev[i],row[k],row[i],M.bark);
      }
      prev=row;
    }
    const normal=unit(pts.at(-1)[0]-pts.at(-2)[0],pts.at(-1)[1]-pts.at(-2)[1],(pts.at(-1)[2]-pts.at(-2)[2])/Z);
    for(let i=0;i<n;i++)m.triN(pts.at(-1),prev[i].p,prev[(i+1)%n].p,normal,normal,normal,col,col,col,M.bark);
  }
  function skeleton(s) {
    const {i}=s,{n,span,h}=orchards[i],pear=i===1,peach=i===2;
    const trunk=[[0,0,-.17],[.027,-.021,1.05],[-.109,.075,2.81],[.024,.031,4.62],[.083,-.061,6.17],
      [-.062,.119,7.61],[.164,.032,9.21],[.097,-.079,11.66],[-.013,.208,pear?14.72:13.17]];
    const limbs=[],buds=[];
    for(let j=0;j<n;j++){
      const seed=41*i+17*j+3,a=TAU*j/n+i*.942+.396*(rand(seed,9)-.5);
      const r=span*(.87+.267*rand(seed,17)),sign=j%2?1:-1;
      const z=h+(.456+.28*rand(seed,19))*(j%3)+.174*rand(seed,5);
      const foot=trunk[3+(j%3)],node=radial([0,0,0],a-.14*sign,r*.46,8.29+.41*(j%3));
      const bend=radial([0,0,0],a+.09*sign,r*.842,z-.687);
      const tip=radial([0,0,0],a,r,z);
      const leader=radial(tip,a+.447*sign,pear?.23:.51,pear?2.675:peach?1.074:1.848);
      const end=radial(leader,a-.62*sign,pear?.24:.329,pear?1.624:.846);
      const side=radial(bend,a-sign*1.67,.941,1.552);
      const fork=radial(node,a+sign*.674,r*.536,2.724);
      limbs.push({seed,a,wood:[foot,node,bend,tip,leader,end],side,fork});
      const count=1+((j+2*i)%3);
      for(let k=0;k<count;k++){
        const key=seed+k*103,t=a+(k-(count-1)*.5)*1.23+.236*(rand(key,17)-.5);
        const off=radial(tip,t,.472,-.308-.412*rand(key,9));
        const p=radial(off,t+.126*sign,.418+.165*rand(key,3),-.389-.498*rand(key,29));
        buds.push({stem:[tip,off,p],a:t,seed:key});
      }
    }
    // 靠近树干的短枝对准第一人称手能触及的一圈，最低果皮仍高过站姿。
    // 短果枝从两条主枝之间探出。按各树主杈朝向留出口，最大果围仍和树皮保持间隙。
    const angles=[[24,282],[140,262],[130,190]][i];
    for(const sign of [-1,1]){
      const a=angles[sign<0?0:1]*Math.PI/180;
      buds.push({stem:[trunk[5],radial(trunk[5],a+.156,.671,1.857),radial([0,0,0],a,1.254,10.322)],
        a,seed:659+sign*9+i});
    }
    if(peach){
      // 留出低矮中干的疏枝切口，采后仍可从各面辨认树种和选中主干。
      trunk.length=7;
      trunk[6]=[.046,.058,9.47];
    }
    return {trunk,limbs,buds};
  }
  // 不用封闭的球面造冠。叶丛中心是带缺口的几层折面，外沿的叶尖各自在枝梢上卷曲。
  function spray(m,p,a,r,cols,width,seed,light) {
    const center=radial(p,a,.172*r,.19*r),n=9;
    const top={p:radial(center,a,.14*r,1.466*r),n:[0,0,1],c:shade(cols[2],light)};
    const low={p:radial(center,a+.56,.085*r,-.251*r),n:[0,0,-1],c:shade(cols[0],light)};
    const inner=[],edge=[];
    for(let j=0;j<n;j++){
      const angle=a+j*TAU/n,t=angle+.123*Math.sin(j*2.4),c=Math.cos(t),s=Math.sin(t);
      const d=r*(.651+.304*rand(seed,j)),k=.863+.247*rand(j+4,seed);
      inner.push({p:radial(center,t,d*.62,(.717+.359*rand(seed,j+15))*r),
        n:unit(c,s,1.52),c:shade(cols[1],light*k*1.12)});
      edge.push({p:radial(center,t+.12,d,(rand(j,seed)-.57)*.69*r),
        n:unit(c,s,-.12),c:shade(cols[j%3?1:0],light*k)});
    }
    for(let j=0;j<n;j++){
      const k=(j+1)%n;
      face(m,top,inner[j],inner[k],M.leaf);
      face(m,inner[j],edge[j],edge[k],M.leaf);face(m,inner[j],edge[k],inner[k],M.leaf);
      if(j%3)face(m,edge[k],edge[j],low,M.leaf);
      const angle=a+j*TAU/n,dir=angle+.335*(rand(j+51,seed)-.5);
      const len=(.439+.331*rand(seed,j+23))*r;
      const root=mix(inner[j].p,edge[j].p,.452);
      leaf(m,...root,dir,len,len*width,-(.297+.607*rand(j,seed))*r,.247*r,cols[j%3?1:0],cols[j%2?1:2]);
      const out=mix(top.p,inner[j].p,.782);
      leaf(m,...out,dir-.514,len*1.141,len*width,.182-.433*rand(seed,j),.39*r,cols[1],cols[j%3?2:1]);
      if(j%2)leaf(m,...root,dir+.857,.774*len,len*width*.9,-.761*r,.095*r,cols[0],cols[1]);
    }
  }
  function bloomSpur(m,p,a,scale,color,seed){
    // 五瓣细薄、瓣缘微凹，花药向外翻开，树上的花与药用花畦区别开。
    const c=Math.cos(a),s=Math.sin(a),u=.529+.37*rand(seed,1),v=Math.sqrt(1-u*u);
    const at=(t,r,h)=>{
      const x=Math.cos(t)*r,y=Math.sin(t)*r;
      return [p[0]+scale*((v*x+u*h)*c-s*y),p[1]+scale*((v*x+u*h)*s+c*y),p[2]+Z*scale*(v*h-u*x)];
    };
    for(let j=0;j<5;j++){
      const t=TAU*j/5+seed,mid=at(t,.614,.143);
      const points=[p,at(t-.647,.71,.294),at(t-.244,1,.387),at(t,.904,.304),at(t+.306,1,.373),at(t+.635,.667,.268),p];
      for(let k=0;k<6;k++)m.tri(mid,points[k],points[k+1],k===0||k===5?shade(color,.929):color,M.flat);
      m.tri(at(t-.639,.228,.123),at(t+.639,.228,.123),at(t,.144,.408),'#f3bc52');
    }
  }
  function branchSnow(m,pts,radii) {
    for(let j=1;j<pts.length;j++){
      const a=pts[j-1],b=pts[j],d=Math.atan2(b[1]-a[1],b[0]-a[0]);
      const slice=(p,w)=>[-1,0,1].map(k=>radial(p,d+Math.PI/2,w*k*.648,(k?.76:1.53)*w*Z));
      const lo=slice(a,radii[j-1]),hi=slice(b,radii[j]);
      for(let k=0;k<2;k++)m.quad(lo[k],hi[k],hi[k+1],lo[k+1],k?'#ecf3fc':'#dae9f6',M.snow);
    }
  }
  fixtures.fruit=(m,s,state,o)=>{
    const {i}=s,spec=orchards[i],{bark,width}=spec,{trunk,limbs,buds}=skeleton(s);
    const winter=o.snowy||o.season==='winter',spring=o.season==='spring',autumn=o.season==='autumn';
    const colors=spec[o.season]||spec.summer;
    patch(m,0,0,.046,1.594,1.41,winter?'#9b856d':'#916b46',s.pk);
    for(let j=0;j<8;j++){
      const a=j*2.4+i,p=radial(trunk[1],a,.275,.14),q=radial(p,a,.37,.014-.694),r=radial(q,a+.35,.761,-.671);
      branch(m,[p,q,r],[.212,.121,.024],bark,6,j+1);
      if(winter)branchSnow(m,[q,r],[.144,.045]);
      if(!winter){
        m.sway=.125;
        rosette(m,radial(q,a,.414,-.505),5,.437,.587,j);
        m.sway=0;
      }
    }
    const radii=[.577,.455,.351,.332,.303,.236,.16,.121,.038];
    branch(m,trunk,radii,bark,13,i+1);
    if(!winter){
      for(let j=0;j<(autumn?86:44);j++){
        const a=j*2.4,d=.61+Math.sqrt(rand(s.pk,j))*(autumn?2.99:2.34);
        const p=radial([0,0,.078],a,d);
        leaf(m,...p,a+1.53,.099+.117*rand(j,3),.059,.02,.051,spring&&j%3?spec.blossom:colors[j%3]);
      }
    }
    for(const {seed,a,wood,side,fork} of limbs){
      const rs=[.217,.171,.111,.088,.057,.017];
      branch(m,wood,rs,bark,8,seed);
      branch(m,[wood[2],side],[.085,.019],bark,5,seed+5);
      branch(m,[wood[1],fork],[.093,.021],bark,5,seed+9);
      const sprays=[[wood[3],a,1.071],[side,a-1,.871],[wood[4],a+.73,1.17],[wood[5],a-.983,.825],[fork,a+.642,.816]];
      if(winter){
        branchSnow(m,wood.slice(1),rs.slice(1));
        branchSnow(m,[wood[2],side],[.085,.019]);
        branchSnow(m,[wood[1],fork],[.093,.021]);
      }
      for(const [k,[p,t,r]] of sprays.entries()){
        const key=seed+18*k,h=rand(key,14);
        const shoot=radial(p,t,.63+.173*h,.55+.662*h);
        branch(m,[p,shoot],[.046,.012],bark,4,key);
        if(winter&&h<.744)branchSnow(m,[p,shoot],[.047,.014]);
        for(let f=0;f<2;f++){
          const b=t+(f?1:-1)*.894,end=radial(mix(p,shoot,.489),b,.41,.521+h*.412);
          beam(m,mix(p,shoot,.489),end,.027,bark,.008,M.bark,4);
          if(winter){
            beam(m,end,radial(end,b,.049,.102),.032,'#ae654c',.011,M.bark,4);
          }else if(spring){
            m.sway=.13;
            bloomSpur(m,end,b,.146+.069*rand(key,f),spec.blossom,key+f);
            bloomSpur(m,radial(end,b+.476,.118,-.114),b+.673,.119,spec.blossom,key+f+6);
            m.sway=0;
          }
        }
        if(winter)continue;
        m.sway=.137;
        spray(m,p,t,r*(spring?.737:autumn?.934:1),colors,width,key,.884+.188*h);
        if(spring)bloomSpur(m,shoot,t,.208,spec.blossom,key);
        m.sway=0;
      }
    }
    if(!winter&&i!==2){
      m.sway=.137;
      for(let j=0;j<4;j++){
        const p=radial(trunk.at(-1),j*2.4,.261+.231*j,-.768*j+.581);
        spray(m,p,j*2.4,1.31-.087*j,colors,width,j+752,1.09);
      }
      m.sway=0;
    }
    for(const {stem,a,seed} of buds){
      branch(m,stem,[.065,.041,.017],bark,5,seed);
      if(winter)continue;
      m.sway=.127;
      for(let j=0;j<5;j++){
        const p=mix(stem[1],stem[2],j*.249),length=.434+.201*rand(seed,j);
        leaf(m,...p,a+(j%2?1:-1)*(j===4?.366:1.27),length,length*width,
          -.34+.412*rand(j,seed),.267,colors[j%2],colors[1+(j%2)]);
      }
      m.sway=0;
    }
  };
  // 由果蒂向下的一圈圈剖面，含苹果两端的凹口、梨肩和桃缝。果皮亮面随朝向转动。
  const fruitProfile = [
    [[0,.74],[.52,.931],[.906,.68],[1,.249],[.914,-.303],[.597,-.849],[.301,-.949],[0,-.769]],
    [[0,1.325],[.353,1.273],[.481,.753],[.688,.204],[.946,-.3],[.961,-.716],[.722,-1.079],[.411,-1.195],[0,-1.146]],
    [[0,.739],[.542,.941],[.864,.664],[1,.153],[.923,-.432],[.596,-.797],[.253,-.978],[0,-1.238]]
  ];
  const skin = [
    [[.741,.125,.128],[1,.475,.276]], [[.825,.568,.168],[1,.918,.471]],
    [[.976,.339,.374],[1,.839,.548]], [[.396,.581,.218],[.743,.837,.315]]
  ];
  function pomes(m,x,y,z,i,stage,seed,autumn) {
    const r=(stage===2?.121:.212)*(.872+.243*rand(seed,47)),n=i===2?22:18;
    const profile=fruitProfile[i],[lo,hi]=skin[stage===2?3:i];
    const tilt=(rand(seed,5)-.5)*.371,turn=seed*2.33,blush=rand(seed,34)*.16;
    const rings=profile.map(([rad,up],j)=>{
      const prev=profile[Math.max(0,j-1)],next=profile[Math.min(j+1,profile.length-1)];
      const h=prev[1]-next[1],slope=next[0]-prev[0];
      return Array.from({length:n},(_,k)=>{
        const t=TAU*k/n+turn,c=Math.cos(t),s=Math.sin(t),wave=Math.cos(t-turn);
        const seam=i===2?Math.max(0,wave)**24:0;
        const q=i===2?1-.128*seam:i===0?.98+.046*Math.cos(t*5):1;
        const drop=up-profile[0][1],u=rad*q*c,v=rad*q*s;
        const p=[x+(u+drop*tilt)*r,y+v*r,z+(drop-tilt*u)*r*Z];
        const norm=!rad?[0,0,j===0?1:-1]:unit(c*h+tilt*slope,s*h,slope-tilt*c*h);
        const k0=.41+.314*Math.cos(t-turn-.7)+.17*up+blush;
        const sun=Math.max(0,Math.cos(t-turn+1.4))**8;
        const tint=shade(mix(lo,hi,Math.min(1,Math.max(.074,k0))),1-.143*seam);
        const highlight=sun*(j===2?.31:j===3?.087:.017),bounce=.052*Math.max(0,-up);
        const glossy=mix(tint,[1,.961,.804],highlight+bounce);
        return {p,n:norm,c:glossy};
      });
    });
    for(let j=1;j<rings.length;j++)for(let k=0;k<n;k++){
      const u=rings[j-1],v=rings[j],l=(k+1)%n;
      if(j>1)face(m,u[k],v[k],u[l],M.flat);
      if(j<rings.length-1)face(m,u[l],v[k],v[l],M.flat);
    }
    // 梨皮的果点随弧面散落，苹果的萼片回卷到果脐，桃子保留尖端。
    if(stage===3&&i===1)for(let j=0;j<32;j++){
      const k=Math.floor(rand(seed,j)*n),row=2+j%5,col=j%3?'#ad7334':'#fff2b4';
      const a=rings[row][k],b=rings[row][(k+1)%n],c=rings[row+1][k],q=mix(mix(a.p,b.p,.429),c.p,.241);
      const d=q.map((v,i)=>v+a.n[i]*(i===2?.006:.003));
      m.tri(mix(d,a.p,.123),mix(d,b.p,.096),mix(d,c.p,.117),col);
    }
    if(i!==2){
      const bottom=rings.at(-1)[0].p;
      for(let j=0;j<5;j++){
        const a=turn+j*1.257;
        m.tri(bottom,radial(bottom,a,.27*r,-.221*r*Z),radial(bottom,a+.536,.115*r,-.226*r*Z),NUT);
      }
    }
    const cols=autumn?orchards[i].autumn:orchards[i].summer;
    leaf(m,x,y,z+.076,seed,r*1.732,r*.625,.176,.194,cols[1],cols[2]);
  }
  harvest.fruit=(m,s,state,o)=>{
    const stage=state?.stage||0;
    if(!stage)return;
    const {buds}=skeleton(s);
    m.sway=.127;
    for(const {stem,a,seed} of buds){
      const tip=stem[2],p=radial(tip,a,.093,-.262-.182*rand(seed,18));
      beam(m,tip,p,.025,'#856039',.017,M.bark,5);
      if(stage===1){
        const {blossom}=orchards[s.i];
        for(let j=0;j<4;j++){
          const b=a+j*2.4,q=radial(p,b,j?.179:0,j?.088:-.056);
          beam(m,p,q,.012,'#79834a',.009,M.leaf,4);
          bloomSpur(m,q,b,j?.161:.224,blossom,seed+j);
        }
      }else pomes(m,...p,s.i,stage,seed,o.season==='autumn');
    }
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
  function roseGate(m, snowy,season) {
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
        if(!snowy&&j%3===1){
          const p=radial(a,s>0?.78:2.4,.141,.138);
          beam(m,a,p,.034,LEAF,.024,M.leaf,5);
          if(season==='autumn')m.ball(...p,.113,.303,'#c05032',M.flat,4,7);
          else rose(m,p,j,s>0?.78:2.4);
        }
      }
    }
    const arc = (u,y) => [w*Math.cos(Math.PI*u),y,9.24+2.344*Math.sin(Math.PI*u)];
    for (let i=0;i<=14;i++) {
      const f=i/14;
      beam(m,arc(f,-.624),arc(f,.625),.052,HONEY);
      if(i<14)for(const y of [-.43,.43])beam(m,arc(f,y),arc(f+1/14,y),.103,JADE,.103,M.plank,7);
      const p=arc(f,.383);
      const turn=u=>{const q=arc(u,.387*Math.cos(u*23));q[2]+=.317*Math.sin(u*23);return q;};
      if(i<14)beam(m,turn(f),turn(f+1/14),.054,'#64773d',.049,M.bark);
      if (snowy) {
        for(const side of [-1,1]){
          const q=arc(f,.43*side),thickness=u=>.171+.046*Math.cos(u*23);
          if(i<14)branchSnow(m,[q,arc(f+1/14,.43*side)],[thickness(f),thickness(f+1/14)]);
          for(let j=0;j<4;j++)leaf(m,...q,side*1.571+(j-1.5)*.727,.221+.213*rand(i,j),.124,
            -.474-.654*rand(i+j,8),.158,'#576e56','#94aba0');
          if((side+i)%3===0){
            const hip=radial(q,side*1.571,.208,-.561);
            beam(m,q,hip,.023,'#754733',.017,M.bark);
            m.ball(...hip,.096,.299,'#b44731',M.flat,5,8);
          }
        }
        continue;
      }
      for(const side of [-1,1]){
        const q=[p[0],.574*side,p[2]-.136-.213*rand(i,side)];
        beam(m,turn(f),q,.036,LEAF,.019,M.leaf,4);
        const fall=season==='autumn';
        rosette(m,q,6,.558,.821,i,fall?'#81513b':'#437149',fall?'#c4873d':'#8ba944');
        for(let j=0;j<3;j++)leaf(m,...q,i+j*2.419,.491,.183,-.57-.184*rand(i,j),.191,
          fall?'#96552e':'#46683f',fall?'#bc7334':'#629347');
        const flower=[q[0],side*.787,q[2]+.253];
        beam(m,q,flower,.036,MOSS,.019,M.leaf,4);
        if(fall){
          for(let j=0;j<3;j++)m.ball(...radial(flower,j*2.4,.127,.078*j),.087,.259,'#d35731',M.flat,4,7);
        }else if(season==='spring'||i%3===1){
          bloomSpur(m,flower,side*Math.PI/2,.269+.089*rand(i,4),i%2?'#f9bd9d':'#ffdec6',i);
        }else rose(m,flower,i,side*Math.PI/2+.425*Math.sin(i*2.4),.897);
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
    // 桶板内外共用口沿。水面在木缘下，铜管从桶底引水，不再把水画在封死的盖板上。
    const x=.435;
    const edge=(j,r,z)=>radial([x,0,z],j*TAU/18,r);
    for(let j=0;j<18;j++){
      const tint=shade(OAK,.914+.267*rand(j,23)),z=2.026+.073*rand(j,24);
      const ring=(r,h,i=j)=>[edge(i,r,h),edge(i+1,r,h)];
      const foot=ring(.508,.287),rim=ring(.678,z),inside=ring(.615,z),low=ring(.59,1.807);
      m.quad(...foot,rim[1],rim[0],tint,M.plank);
      m.quad(...rim,inside[1],inside[0],HONEY,M.plank);
      m.quad(...inside,low[1],low[0],NUT,M.plank);
      m.tri([x,0,1.929],edge(j,.615,1.929),edge(j+1,.615,1.929),snowy?'#84b4bf':'#518e90',M.water);
      if(snowy&&j>3&&j<12)m.tri(edge(j,.627,1.962),edge(j+1,.627,1.962),edge(j+.37,.473,1.942),'#d6e6f1',M.pice);
      if(j%3===2)beam(m,edge(j,.686,1.78),edge(j,.711,1.78),.029,COPPER,.026,M.metal,5);
    }
    for(const z of [.473,1.697]){
      const r=.527+(z-.29)*.099;
      m.cyl(x,0,z,z+.151,r,r+.014,IRON,M.metal,11,false);
      m.cyl(x,0,z+.152,z+.183,r+.015,r+.016,COPPER,M.metal,11,false);
    }
    for(const side of [-1,1]){
      const u=x+side*.657;
      beam(m,[u-.042*side,0,1.66],[u+.094*side,0,1.66],.071,IRON,.067,M.metal,8);
    }
    for(let k=0;k<16;k++){
      const handle=i=>[x+.722*Math.cos(i*Math.PI/16),-.201*Math.sin(i*Math.PI/16),1.661+1.596*Math.sin(i*Math.PI/16)];
      beam(m,handle(k),handle(k+1),.024,IRON,.024,M.metal,5);
      if(k>=6&&k<10)beam(m,handle(k),handle(k+1),.046,HONEY,.046,M.plank,7);
    }
    for(let j=0;j<4;j++){
      const z=1.254+.46*j;
      m.cyl(-.92,0,z,z+.058,.26,.262,shade(JADE,1.21),M.metal,10,false);
    }
    m.disc(-.921,.252,2.271,.128,'v',COPPER,M.metal,14);
    m.disc(-.921,.261,2.271,.103,'v',BLUE,M.flat,12);
    m.tri([-.947,.266,2.227],[-.896,.266,2.227],[-.917,.266,2.466],CREAM);
    // 吸水管经鹅颈弯接至汇流沟，中间埋在供人过路的木桥下。
    const elbow=[[x,-.46,.791],[x,-.869,.791],[x,-1.028,.639],[x+.081,-1.098,.384],
      [x+.239,-1.102,.31],[3.311,-1.102,.31],[3.512,-1.296,.277],[3.52,-1.682,.252]];
    for(let i=1;i<elbow.length;i++)beam(m,elbow[i-1],elbow[i],.097,i===5?JADE:COPPER,.098,M.metal,9);
    for(const x of [.993,1.973,3.069]){
      beam(m,[x,-1.106,.31],[x+.085,-1.106,.31],.12,IRON,.12,M.metal,9);
      m.box(x-.089,-1.287,-.012,x+.176,-.913,.169,'#ab926a',M.stone);
    }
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
    irrigationFlow(m,site,state,f);
    m.pk(site.pk);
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
  const sluiceX=16.8,sluiceY=18.259;
  function sluice(m,snowy) {
    // 从木桶到水渠再到每块畦各有一根出水管，三处过沟的脚桥盖住管槽。
    const length=12.801;
    m.box(-.238,-.062,-.061,.238,length,.134,'#785742',M.stone);
    for(let j=0;j<26;j++){
      const y=j*length/26,Y=(j+1)*length/26;
      for(const side of [-1,1]){
        const x=.202*side,k=rand(j,side);
        m.box(x-.043,y,.071,x+.043,Y-.012,.237+k*.065,shade('#b7a986',.887+.216*k),M.stone);
      }
      const up=[0,0,1],a=[-.176,y,.163],b=[.176,y,.163],c=[.176,Y,.163],d=[-.176,Y,.163];
      const mid=[0,(y+Y)*.5,.169],edge=snowy?'#9ab9c1':'#4e8983',core=snowy?'#bee0e9':'#75b9b1';
      const rim=[a,b,c,d,a];
      for(let i=0;i<4;i++)m.triN(mid,rim[i],rim[i+1],up,up,up,core,edge,edge,M.water);
      if(j%3===0){
        const x=j%2?.183:-.183;
        m.tri([x,y,.268],[x+.036,y+.122,.278],[x-.03,y+.194,.284],snowy?'#ddeff3':'#829347',M.moss);
      }
    }
    for(const y of [3.141,6.741,10.829])for(let j=-1;j<=1;j++){
      const c=j?OAK:HONEY,b=y+j*.294;
      m.box(-.593,b-.127,.124,.593,b+.127,.357,c,M.plank);
      for(const x of [-.331,.331])m.cyl(x,b,.355,.384,.028,.028,IRON,M.metal,6);
    }
    m.box(-.247,-.114,-.037,.247,-.041,.269,'#a49677',M.stone);
    m.box(-.247,length-.046,-.037,.247,length+.037,.267,'#a49677',M.stone);
    for(const s of sites('garden')){
      if(s.kind!=='plot')continue;
      const y=s.v-sluiceY,side=s.i%2?1:-1;
      beam(m,[side*.073,y,.152],[side*.471,y,.267],.087,BLUE,.079,M.metal,7);
      beam(m,[side*.471,y,.267],[side*.679,y,.473],.079,BLUE,.074,M.metal,7);
      beam(m,[side*.679,y,.473],[side*.747,y,.87],.074,BLUE,.071,M.metal,7);
      beam(m,[side*.747,y,.87],[side*.956,y,.829],.078,COPPER,.065,M.metal,8);
      m.cyl(.951*side,y,.733,.852,.069,.074,COPPER,M.metal,7);
      m.cyl(.364*side,y,.196,.516,.054,.048,COPPER,M.metal,7);
      m.cyl(.364*side,y,.516,.582,.108,.108,RED,M.metal,8);
      m.cyl(.364*side,y,.582,.611,.044,.043,COPPER,M.metal,6);
      m.box(.364*side-.082,y-.017,.601,.364*side+.083,y+.016,.621,CREAM);
    }
  }
  function irrigationFlow(m,site,state,f){
    // 分水阀只给本次实际能分到水的地块开。读进度，不在动画里扣水或修改作物。
    const {fields=[],amount=0}=state||{};
    if(!amount)return;
    m.pk(0);
    const x=sluiceX-site.u;
    for(let j=0;j<11;j++){
      const t=(f*1.77+j/11)%1;
      if(t>2.3*f||t<3.14*(f-.701))continue;
      const y=-1.585-12.457*t,k=.074+.036*Math.cos(j*2.4);
      m.tri([x-k,y,.182],[x+k,y,.182],[x,y-.149,.205],'#c1eee2',M.water);
    }
    for(const {i} of fields.slice(0,amount)){
      const s=plots.garden[i];
      if(s?.kind!=='plot')continue;
      const side=i%2?1:-1,y=s.v-site.v,offset=(site.v-s.v)/54;
      if(f<=offset||f>=.977)continue;
      const t=(f-offset)/(.977-offset),strength=Math.min(1,t*8,(1-t)*8);
      const stream=u=>[x+side*(.951+.738*u),y,.752+.217*u-.544*u*u];
      for(let j=0;j<4;j++)beam(m,stream(j/4),stream((j+1)/4),.041*strength,'#85d2ca',.035*strength,M.water,5);
      for(let j=0;j<7;j++){
        const r=(t*4+j/7)%1,p=radial(stream(1),j*2.4,r*.271,.071+.246*Math.sin(r*Math.PI));
        m.tri(p,radial(p,j,.056,.013),radial(p,j+.935,.032,.091),'#caf6e7',M.water);
      }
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
    local(m,16.8,29.12,h(16.8,29.12),m=>roseGate(m,o.snowy,o.season));
    wear(m,8.77,29.45,h(8.77,29.45),1.85,1.215,13,true);
    local(m,sluiceX,sluiceY,h(sluiceX,sluiceY),m=>sluice(m,o.snowy));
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
      beam(m,[x,.439,-.026],[x,-.536,7.126],.084,HONEY,.071);
      beam(m,[x,-.519,-.027],[x,-.139,4.397],.063,OAK);
      m.cyl(x,.413,.021,.412,.109,.098,IRON,M.metal,6);
    }
    for(let j=0;j<7;j++) {
      const z=.834+j*.969, y=.439-z*.137;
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
  function stockTank(m,snowy){
    // 椭圆镀锌饮水槽，细木垫脚承在泥地上。槽内水面有内衬围边，后侧接浮球阀。
    const left=-.946,right=.949,R=.593,n=28;
    const at=(j,r,z)=>{
      const k=(j+n)%n,a=TAU*k/n-Math.PI/2;
      const x=k<n/2?right:left;
      return [x+Math.cos(a)*r,Math.sin(a)*r,z];
    };
    for(const x of [-.96,0,.96])m.box(x-.12,-.585,-.047,x+.12,.581,.238,NUT,M.plank);
    const shell=[[.188,.486,'#405553'],[.317,.54,'#829990'],[.88,.571,'#6a867e'],
      [.973,.589,'#91a398'],[1.093,.579,'#64827a'],[1.592,.607,'#526661'],
      [1.659,.634,'#b1b6a4'],[1.783,.627,'#d4d0b7'],[1.827,.591,'#90a396'],
      [1.768,.557,'#3d615b'],[1.261,.539,'#406961']];
    for(let j=0;j<n;j++){
      for(let k=0;k<shell.length-1;k++){
        const [z,r,c]=shell[k],[Z,R]=shell[k+1];
        m.quad(at(j,r,z),at(j+1,r,z),at(j+1,R,Z),at(j,R,Z),c,M.metal);
      }
      m.tri([0,0,1.531],at(j,.551,1.531),at(j+1,.551,1.531),snowy?'#9db4bd':'#468f8d',M.water);
      if(snowy&&j%4)m.tri(at(j,.609,1.83),at(j+1,.609,1.83),at(j,.427,1.654),'#e6f0f6',M.snow);
    }
    for(const x of [-1.013,1.013]){
      for(const s of [-1,1]){
        m.box(x-.054,s*.595-.039,.371,x+.054,s*.595+.039,1.64,'#62726c',M.metal);
        for(const z of [.498,1.426])m.disc(x,s*.636,z,.033,'v',CREAM,M.metal,6);
      }
    }
    for(const [z,r,H] of [[-.058,.113,2.184],[.13,.156,.35],[1.427,.145,1.848],[2.087,.126,2.258]]){
      m.cyl(-1.74,0,z,H,r,r,z<0?JADE:COPPER,M.metal,9);
    }
    beam(m,[-1.731,0,2.169],[-1.148,0,2.179],.103,JADE,.102,M.metal,9);
    beam(m,[-1.14,0,2.202],[-1.128,0,1.943],.096,COPPER,.113,M.metal,8);
    beam(m,[-1.123,0,2.011],[-.552,0,1.624],.026,IRON,.026,M.metal,6);
    m.ball(-.551,0,1.582,.122,.291,'#dab966',M.metal,5,8);
    for(let i=0;i<12;i++){
      const p=[.46*Math.sin(i)+.536,.34*Math.cos(i),1.548];
      m.tri(p,radial(p,i,.087,.023),radial(p,i+1,.046,.017),i%2?'#8ec7be':'#b9e1cf',M.water);
    }
  }
  landscape.pasture = (m,h,o) => {
    local(m,14.51,23.678,h(14.51,23.678),m=>stockTank(m,o.snowy));
    if(!o.snowy)wear(m,14.58,23.805,h(14.58,23.805),2.257,1.274,184,true);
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
