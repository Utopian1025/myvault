// 传送门那头的地方（0.42）：每个地方都是一块飘在天上的 3D 土地，跟浮岛一样的建模和画法，能俯视、能第一人称走。
// 每处有自己的地形（起伏的林地、沙丘、雪原、高山、海岸……）、水、草木、小动物，还有一处当地人的地标——
// 走过去摸一摸就能学会那门本事（浮岛文明的知识）；脚下一扇跟浮岛同款的门，推开就回浮岛。
(function () {
  const PP = (window.PP = window.PP || {});
  const g3 = PP.g3, Mesh = g3.Mesh, M = g3.MAT, ROCK = M.rock != null ? M.rock : M.prock;
  const H = (a, b) => { const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return x - Math.floor(x); };
  const sm = (t) => t * t * (3 - 2 * t);
  function vn(x, y, s) { const xi = Math.floor(x), yi = Math.floor(y), xf = sm(x - xi), yf = sm(y - yi), a = H(xi + s, yi), b = H(xi + 1 + s, yi), c = H(xi + s, yi + 1), d = H(xi + 1 + s, yi + 1); return a + (b - a) * xf + (c - a) * yf + (a - b - c + d) * xf * yf; }
  const fbm = (x, y, s, o = 4) => { let v = 0, a = 0.5, f = 1; for (let i = 0; i < o; i++) { v += vn(x * f, y * f, s + i * 17) * a; a *= 0.5; f *= 2; } return v / 0.9375; };
  const C0 = [24, 24], RAD = 25;
  const LAMPS = [[20.4, 40], [26.8, 37.4], [33.2, 35.6]];
  const GATE = { u: 24, v: 47.2 }, SPAWN = { u: 24, v: 43.5, yaw: -Math.PI / 2 }, LMK = { u: 30, v: 28 };
  // 路一直通到地标前院；植物和石头也使用这条线留出通道。
  const TRAIL = [[24, 46], [24, 41], [22.5, 37], [24, 34.5], [30, 34]];
  function trailAt(u, v) {
    let best = { d: Infinity, u, v };
    for (let i = 1; i < TRAIL.length; i++) {
      const a = TRAIL[i - 1], b = TRAIL[i], dx = b[0] - a[0], dy = b[1] - a[1];
      const t = Math.max(0, Math.min(1, ((u - a[0]) * dx + (v - a[1]) * dy) / (dx * dx + dy * dy)));
      const x = a[0] + dx * t, y = a[1] + dy * t, d = Math.hypot(u - x, v - y);
      if (d < best.d) best = { d, u: x, v: y };
    }
    return best;
  }
  const PK = { gate: 201, lmk: 202, tree: 500, lamp: 550, tea: 560, station: 561 };
  const woods = new Map();
  const N = (k) => ({ forest: '温带森林', jungle: '热带雨林', meadow: '温带草原', savanna: '稀树草原', desert: '沙漠', farm: '农场', lake: '湖泊湿地', beach: '海岸', sea: '珊瑚礁', mountain: '高山', cave: '洞穴', snow: '北极冰原', antarctic: '南极', academy: '魔法学院', undergrove: '地底森林' })[k] || k;
  /* 每个地方：地面的颜色、地形怎么起伏、水在哪、长什么、住着什么、地标是什么 */
  const B = {
    forest: { top: ['#6a9a4e', '#5e8e46', '#7aa458'], soil: '#7a6a4a', h: (u, v) => fbm(u / 14, v / 14, 3) * 3.2, wl: null, trees: [['oak', 0.55], ['birch', 0.2], ['pine', 0.25]], dens: 0.022, under: ['fern', 'mush', 'bush', 'flower'], lmk: 'cabin', know: 'smoke', fauna: ['bird', 'fly'] },
    jungle: { top: ['#4e8a3a', '#5a9a42', '#3e7a34'], soil: '#5a4a32', h: (u, v) => fbm(u / 11, v / 11, 5) * 3.5 + 0.6 - Math.max(0, 2.6 - Math.abs(v - 24 - Math.sin(u * 0.25) * 4)) * 0.9, wl: -0.2, wet: (u, v) => Math.abs(v - 24 - Math.sin(u * 0.25) * 4) < 2.2, trees: [['jungle', 0.6], ['palm', 0.4]], dens: 0.022, under: ['fern', 'bigleaf', 'flower'], lmk: 'jars', know: 'ferment', fauna: ['bird', 'fly', 'frog'] },
    meadow: { top: ['#86b45e', '#7aa854', '#94bc68'], soil: '#7a6a4a', h: (u, v) => fbm(u / 18, v / 18, 7) * 2.4, wl: null, trees: [['oak', 0.7], ['birch', 0.3]], dens: 0.008, under: ['flower', 'flower', 'grass'], lmk: 'strips', know: 'rotation', fauna: ['fly', 'bird'] },
    savanna: { top: ['#c8b060', '#bca456', '#d4bc70'], soil: '#a07a4a', h: (u, v) => fbm(u / 20, v / 20, 9) * 1.4, wl: null, trees: [['acacia', 1]], dens: 0.006, under: ['grass', 'grass'], lmk: 'cistern', know: 'cistern', fauna: ['bird'] },
    desert: { top: ['#d4b07a', '#caa46e', '#dcbc88'], soil: '#c09a60', h: (u, v) => (Math.sin(u * 0.3 + v * 0.12) * 0.5 + 0.5) * 2.6 + fbm(u / 9, v / 9, 11) * 1.2 - Math.max(0, 6.5 - Math.hypot(u - 15, v - 18)) * 0.9, wl: -0.3, wet: (u, v) => Math.hypot(u - 15, v - 18) < 5.5, trees: [['cactus', 0.7], ['palm', 0.3]], dens: 0.012, under: ['rock'], lmk: 'pots', know: 'pottery', fauna: ['bird'] },
    farm: { top: ['#7aa850', '#86b45a', '#6e9e48'], soil: '#7a5a3a', h: (u, v) => fbm(u / 20, v / 20, 13) * 1.0, wl: null, trees: [['oak', 1]], dens: 0.006, under: ['grass', 'flower'], lmk: 'barn', know: 'compost', fauna: ['bird', 'fly'], fields: true },
    lake: { top: ['#6e9e52', '#7aa85a', '#629448'], soil: '#6a5a40', h: (u, v) => fbm(u / 15, v / 15, 15) * 2 + 0.8 - Math.max(0, 10 - Math.hypot(u - 22, v - 22)) * 0.45, wl: 0.2, wet: () => true, trees: [['birch', 0.5], ['oak', 0.3], ['pine', 0.2]], dens: 0.025, under: ['reed', 'grass', 'flower'], lmk: 'hatch', know: 'stocking', fauna: ['duck', 'frog', 'fish', 'fly'] },
    beach: { top: ['#d4c090', '#cab486', '#dcc898'], soil: '#c8b080', h: (u, v) => fbm(u / 16, v / 16, 17) * 1.6 + (v - 24) * 0.12 + 1.0, wl: 0.4, wet: () => true, trees: [['palm', 1]], dens: 0.015, under: ['grass', 'rock'], lmk: 'saltpan', know: 'salt', fauna: ['crab', 'bird', 'fish'] },
    sea: { top: ['#d8c698', '#cebc8c', '#e0d0a4'], soil: '#c8b080', h: (u, v) => 2.2 - Math.hypot(u - 26, v - 26) * 0.16 + fbm(u / 10, v / 10, 19) * 0.8, wl: 0.4, wet: () => true, trees: [['palm', 1]], dens: 0.01, under: ['rock'], lmk: 'drying', know: 'drying', fauna: ['crab', 'fish', 'turtle'], coral: true },
    mountain: { top: ['#7a9a5a', '#6e8e52', '#8aa462'], soil: '#7a7066', h: (u, v) => Math.pow(fbm(u / 12, v / 12, 21), 1.6) * 9 + Math.max(0, 16 - Math.hypot(u - 18, v - 14)) * 0.55, wl: null, snowAbove: 9, trees: [['pine', 1]], dens: 0.02, under: ['rock', 'grass'], lmk: 'mill', know: 'mill', fauna: ['bird'] },
    cave: { top: ['#8a8070', '#7a7062', '#968a78'], soil: '#6a6052', h: (u, v) => fbm(u / 10, v / 10, 23) * 2.5, wl: null, trees: [], dens: 0, under: ['rock', 'rock', 'mush'], lmk: 'kiln', know: 'pottery', fauna: [], arch: true },
    snow: { top: ['#eef4fa', '#e4ecf4', '#f6faff'], soil: '#b8c4d0', h: (u, v) => fbm(u / 14, v / 14, 25) * 2.4 + 0.4 - Math.max(0, 5 - Math.hypot(u - 32, v - 18)) * 0.6, wl: 0.0, wet: (u, v) => Math.hypot(u - 32, v - 18) < 4.5, ice: true, trees: [['pine', 1]], dens: 0.014, under: ['rock'], lmk: 'icehouse', know: 'icehouse', fauna: ['bird'], snowy: true },
    antarctic: { top: ['#f4f8fc', '#eaf2f8', '#ffffff'], soil: '#c8d4e0', h: (u, v) => fbm(u / 12, v / 12, 27) * 3 - Math.max(0, 15 - v) * 0.45, wl: 0.3, wet: (u, v) => v < 14, ice: true, trees: [], dens: 0, under: ['rock'], lmk: 'icehouse', know: 'icehouse', fauna: ['bird'], snowy: true },
    academy: { top: ['#7aa858', '#86b462', '#6e9e50'], soil: '#7a6a4a', h: (u, v) => fbm(u / 18, v / 18, 29) * 1.5, wl: null, trees: [['oak', 0.6], ['pine', 0.4]], dens: 0.012, under: ['flower', 'bush'], lmk: 'tower', know: 'almanac', fauna: ['bird', 'fly'] },
    undergrove: { top: ['#4a5a3e', '#3e4e36', '#56664a'], soil: '#3a3028', h: (u, v) => fbm(u / 12, v / 12, 31) * 2.2, wl: null, trees: [['shroom', 1]], dens: 0.04, under: ['mush', 'fern', 'glow'], lmk: 'logs', know: 'logshroom', fauna: ['glowfly'], dark: true },
  };
  const LIST = Object.keys(B);
  // 入岛后，主路左侧留出一块林缘空地。沿地形散步，停下观察后再转身。
  // 不写入认养、背包和城堡住户，离岛时也不留下计时器。
  const residents = {
    forest: [['deer',6.2,'buck'],['fox',2.8]], jungle: [['tiger',4.4],['parrot',2.1]],
    meadow: [['deer',5.4,'fawn'],['rabbit',2.2]], savanna: [['zebra',6.1],['antelope',5.1]],
    desert: [['camel',7.3],['fennec',2.4]], farm: [['cow',5.4],['sheep',3.7]],
    lake: [['capybara',3],['duck',2.2]], beach: [['otter',2.5],['seagull',2]],
    sea: [['seagull',2.3],['albatross',3.1]], mountain: [['yak',5.4],['marmot',2.1]],
    cave: [['brownbear',5.3],['porcupine',2.4]], snow: [['arcticfox',2.9],['arctichare',2.3]],
    antarctic: [['penguin',4.5],['penguin',2.9]], academy: [['dragon',4.5],['cat',2.5]],
    undergrove: [['hedgehog',2],['rabbit',2.3]]
  };
  // 与地面网格共用对角线，不拿连续噪声高度代替实际三角面。
  function meshFloor(x,y,h) {
    const u=Math.floor(x),v=Math.floor(y),a=x-u,b=y-v;
    return (1-Math.max(a,b))*h(u,v)+Math.min(a,b)*h(u+1,v+1)+Math.abs(a-b)*(a>b?h(u+1,v):h(u,v+1));
  }
  const herds=new Map();
  function wildPositions(id) {
    return (residents[id]||[]).map(([species],i)=>{
      const a=herds.get(id)?.[i];
      return {species,u:a?.u??(i?18.65:22),v:a?.v??(i?34:31.4)};
    });
  }
  function newResident(id,i,species,height) {
    const x=i?18.65:22,y=i?34:31.4,seed=LIST.indexOf(id)*7+i+1;
    const timid=['deer','fox','rabbit','arctichare','arcticfox','antelope','marmot','fennec'].includes(species);
    const slow=['yak','cow','camel','capybara','penguin','hedgehog','porcupine'].includes(species);
    const samples=new Map();
    const ground=(u,v)=>{
      const key=u*128+v;
      if(!samples.has(key)) samples.set(key,hAt(id,u,v));
      return samples.get(key);
    };
    return {u:x,v:y,x,y,yaw:i?.33:2.68,goal:null,seed,visit:0,step:0,rest:i?.7:1.65,
      pace:slow?.37:timid?.59:.49,panic:timid?3.15:slow?1.95:2.45,
      stride:Math.max(.49,height*.18),floor:(u,v)=>meshFloor(u,v,ground)};
  }
  function chooseSpot(a,player) {
    // 在预留空地内选落点。受惊时选离来人较远的一侧，防止朝水里或树干冲。
    const offset=H(a.seed,++a.visit)*Math.PI*2;
    let best=-Infinity;
    for(let j=0;j<8;j++){
      const angle=offset+j*Math.PI/4, r=player?1:.52+.38*H(a.visit,j);
      const u=a.x+Math.cos(angle)*r*1.46, v=a.y+Math.sin(angle)*r*.94;
      const score=player?Math.hypot(u-player.u,v-player.v):Math.hypot(u-a.u,v-a.v);
      if(score>best){a.goal={u,v};best=score;}
      if(!player && score>1.05)break;
    }
  }
  function moveResident(a,player,dt,id) {
    const d=player && Math.abs((player.z??0)-a.floor(a.u,a.v))<6 ?
      Math.hypot(player.u-a.u,player.v-a.v):Infinity;
    // 接近先警觉，进一步靠近才让开。离开后有短暂的观察期，避免在边界反复转向。
    if(d<a.panic && !a.flee) {
      a.flee=true; a.rest=0; chooseSpot(a,player);
    } else if(d>a.panic+.85 && a.flee) {
      a.flee=false; a.goal=null; a.rest=1.4;
    }
    const watch=!a.flee && d<a.panic+2.4;
    if(watch){a.rest=1.1;a.goal=null;}
    else if(!a.goal && !a.flee && (a.rest-=dt)<=0)chooseSpot(a,null);
    const target=a.goal || (watch || (a.flee && d<Infinity) ? player : null);
    if(!target)return 0;
    const dx=target.u-a.u,dy=target.v-a.v,dist=Math.hypot(dx,dy);
    if(dist<.035){
      a.goal=null;a.rest=1.7+H(a.seed,a.visit+19)*3.2;
      return 0;
    }
    const angle=Math.atan2(dy,dx)-a.yaw,turn=Math.atan2(Math.sin(angle),Math.cos(angle));
    const limit=(a.flee?5.2:2.7)*dt;
    a.yaw+=Math.max(-limit,Math.min(limit,turn));
    if(!a.goal || Math.abs(turn)>limit+.08)return 0;
    const speed=a.flee?a.pace*2.7:a.pace;
    const travel=Math.min(dist,dt*speed*Math.min(1,.27+dist*2.1));
    const u=a.u+dx*travel/dist,v=a.v+dy*travel/dist;
    const wl=B[id].wl;
    if(wl!=null && a.floor(u,v)<wl+.14){a.goal=null;a.rest=1.4;return 0;}
    a.u=u;a.v=v;
    a.step+=travel/a.stride;
    return travel;
  }
  function wildlife(m,id,t,player) {
    if (!PP.PET3DM || !residents[id]) return;
    if(!herds.has(id))herds.set(id,residents[id].map(([sp,h],i)=>newResident(id,i,sp,h)));
    residents[id].forEach(([species,height,coat],i)=>{
      const palette=PP.SPR?.PAL?.[species], pal=palette?.[coat] || (palette && Object.values(palette)[0]);
      const a=herds.get(id)[i],dt=Math.min(.25,Math.max(0,t-(a.last??t)));
      if(dt>0)a.walking=moveResident(a,player,dt,id)>0;
      a.last=t;
      const anim=a.walking?(a.flee?'run':'walk'):'idle';
      // 模板每步 16 帧。用走过的距离驱动腿部，停下时改为呼吸和眨眼。
      const pet={d:{species},pal,t:a.walking?a.step*16/(a.flee?18:12):t*.78+i,
        anim,blinking:!a.walking && (t+a.seed*.43)%(3.7+i*.6)<.12};
      PP.PET3DM.put(m,pet,a.u,a.v,a.floor(a.u,a.v),a.yaw,height);
    });
  }
  const waterBounds = (id) => {
    const b = B[id]; if (!b || b.wl == null) return null;
    const bounds = {lake:[22, 22, 10], desert:[15, 18, 5.5], snow:[32, 18, 4.5]};
    return [...(bounds[id] || [24, 24, 27]), b.wl];
  };
  // 北侧岬角与侧湾按生态区变化；南侧门区保持完整，避免构图改变截断回程。
  const coastRadius = (t, id='forest') => {
    const seed=Math.max(0,LIST.indexOf(id)), phase=seed*0.73;
    const mask=sm(Math.max(0,Math.min(1,(0.65-Math.sin(t))/1.2)));
    const shape=2.4*Math.sin(t*2+phase)+1.6*Math.sin(t*3-phase*.6);
    return Math.min(28.4,RAD+(fbm(Math.cos(t)*2+5,Math.sin(t)*2+5,41)-.5)*3+mask*shape);
  };
  const inside = (u, v, pad = 0, id = 'forest') => { const du = u - C0[0], dv = v - C0[1]; return Math.hypot(du, dv) < coastRadius(Math.atan2(dv, du), id) - pad; };
  function hAt(id, u, v) {
    const b = B[id] || B.forest, floor = Math.max(b.wl != null ? b.wl + 0.65 : 0, 0.6);
    const base = (x, y) => {
      let z = b.h(x, y);
      // 远侧山脊形成前中后景，坡面平滑衔接；水域保持原有盆地与生态。
      const ridge={forest:4.2,meadow:2.2,savanna:2.6,farm:1.8,mountain:7,cave:4.5,academy:3.4,undergrove:3.8}[id]||0;
      const r=Math.hypot((x-11)/1.1,y-17)/13;
      if(r<1)z+=ridge*Math.pow(1-r*r,2);
      const flatten = (cx, cy, inner, outer, top) => {
        const d = Math.hypot(x - cx, y - cy);
        if (d < outer) z = top + (z - top) * sm(Math.max(0, (d - inner) / (outer - inner)));
      };
      flatten(GATE.u, GATE.v - 1.5, 2.8, 6.5, floor);
      flatten(LMK.u, LMK.v, 5.4, 8.8, floor);
      return z;
    };
    let z = base(u, v);
    const p = trailAt(u, v);
    if (p.d < 2.5) {
      const road = Math.max(floor, base(p.u, p.v)), k = sm(Math.max(0, (p.d - 1.15) / 1.35));
      z = road + (z - road) * k;
    }
    // 深水区容得下遗迹和鱼群，浅岸仍然平缓连续，水线处连斜率也不跳变。
    if (['lake', 'beach', 'sea'].includes(id) && z < b.wl) {
      const depth = b.wl - z;
      z -= 6 * sm(Math.min(1, depth / 1.8));
    }
    return z;
  }
  const mix = (a, b, t) => {
    const aa = parseInt(a.slice(1), 16), bb = parseInt(b.slice(1), 16);
    return '#' + [16, 8, 0].map((s) => Math.round(((aa >> s) & 255) * (1 - t) + ((bb >> s) & 255) * t).toString(16).padStart(2, '0')).join('');
  };
  const shade = (c, k) => { const n = parseInt(c.slice(1), 16), f = (x) => Math.max(0, Math.min(255, Math.round(x * k))); return '#' + [f(n >> 16 & 255), f(n >> 8 & 255), f(n & 255)].map((x) => x.toString(16).padStart(2, '0')).join(''); };
  /* ---------- 植物 ---------- */
  // 目的地会同时出现整片森林。用有光滑法线的叶簇保住轮廓和枝叶层次，
  // 不按每片叶子铺满树冠（主岛的近景树模板一棵就可能有数万三角面）。
  function canopy(m, u, v, z, r, rz, cols, count, seed) {
    const sw0 = m.sway, lobes = r > 1.5 ? 3 : 1; m.sway = 0.35;
    for (let k = 0; k < lobes; k++) {
      const a = k * 2.4 + H(seed, k), d = lobes > 1 && k ? r * 0.42 : 0;
      const x = u + Math.cos(a) * d, y = v + Math.sin(a) * d, zz = z + (k ? (H(seed, k + 3) - 0.5) * rz * 0.5 : rz * 0.18);
      const rr = r * (lobes > 1 ? (k ? 0.68 : 0.75) : 1), hh = rz * (lobes > 1 ? 0.8 : 1), color = mix(cols[k % cols.length], '#a4af8d', 0.12);
      const point = (i, j) => {
        const t = i * Math.PI / 6, a2 = j * Math.PI / 6, f = 1 + Math.sin(j * 2.3 + seed) * Math.sin(t) * 0.085;
        const q = [x + Math.sin(t) * Math.cos(a2) * rr * f, y + Math.sin(t) * Math.sin(a2) * rr * f, zz + Math.cos(t) * hh];
        const nn = [(q[0] - x) / (rr * rr * 2.83), (q[1] - y) / (rr * rr * 2.83), (q[2] - zz) / (hh * hh * 1.155)], len = Math.hypot(...nn) || 1;
        return { q, n: nn.map((n) => n / len), c: shade(color, 0.94 + Math.max(0, Math.cos(t)) * 0.08) };
      };
      const tri = (a2, b2, c2) => m.triN(a2.q, b2.q, c2.q, a2.n, b2.n, c2.n, a2.c, b2.c, c2.c, M.leaf);
      const rings=Array.from({length:7},(_,i)=>Array.from({length:12},(_,j)=>point(i,j)));
      for(let i=0;i<6;i++)for(let j=0;j<12;j++){
        const next=(j+1)%12,a2=rings[i][j],c2=rings[i+1][next];
        if(i<5)tri(a2,rings[i+1][j],c2);
        if(i>0)tri(a2,c2,rings[i][next]);
      }
      const nf0 = m.nFn;
      m.nFn = (q) => { const n = [(q[0] - x) / (rr * rr * 2.83), (q[1] - y) / (rr * rr * 2.83), (q[2] - zz) / (hh * hh * 1.155) + 0.08], l = Math.hypot(...n) || 1; return n.map((c) => c / l); };
      const leaves = r > 1.5 ? 22 : 8;
      for (let j = 0; j < leaves; j++) {
        const a2 = j * 2.4 + seed, t = Math.acos(1 - 1.72 * (j + 0.5) / leaves), f = 1 + H(seed, j + 80) * 0.07;
        m.leaf([x + Math.cos(a2) * Math.sin(t) * rr * f, y + Math.sin(a2) * Math.sin(t) * rr * f, zz + Math.cos(t) * hh * f], a2, 0.15 + Math.cos(t) * 0.4, Math.min(0.8, r * 0.4), shade(color, 0.96 + H(seed, j + 90) * 0.08), 0.35);
      }
      m.nFn = nf0;
    }
    m.sway = sw0;
  }
  function palm(m, u, v, z, h, sd) { let x = u, y = v; const lean = (H(sd, 1) - 0.5) * 0.25, a0 = H(sd, 2) * 6.28; for (let i = 0; i < 6; i++) { const nx = u + Math.cos(a0) * lean * (i + 1) * h * 0.15, ny = v + Math.sin(a0) * lean * (i + 1) * h * 0.15; m.stem([x, y, z + h * i / 6], [nx, ny, z + h * (i + 1) / 6], 0.28 - i * 0.025, 0.26 - i * 0.025, i % 2 ? '#8a7050' : '#7a6044', M.bark != null ? M.bark : M.plank, 8); x = nx; y = ny; }
    const top = [x, y, z + h], sw0 = m.sway; m.sway = 0.4;
    for (let k = 0; k < 8; k++) {
      const a = k * 0.785 + H(sd, k) * 0.3, len = h * (0.34 + H(sd, k + 10) * 0.06); let p = top;
      for (let j = 1; j <= 7; j++) {
        const t = j / 7, q = [top[0] + Math.cos(a) * len * t, top[1] + Math.sin(a) * len * t, top[2] + Math.sin(t * 2.4) * 2.1 - t * t * 3.8];
        m.stem(p, q, 0.035, 0.018, '#9b9b69', M.leaf, 3);
        for (const sg of [-1, 1]) {
          const aa = a + sg * 0.9, leafLen = (0.75 + Math.sin(t * Math.PI) * 0.65) * (1 - t * 0.5), ex = q[0] + Math.cos(aa) * leafLen * 0.55, ey = q[1] + Math.sin(aa) * leafLen * 0.55;
          m.leaf([ex, ey, q[2] - 0.12], aa, -0.18 - t * 0.25, leafLen, k % 2 ? '#7c9b6e' : '#6c8d61', 0.4);
        }
        p = q;
      }
    }
    for (let k = 0; k < 4; k++) m.ball(top[0] + Math.cos(k * 1.6) * 0.3, top[1] + Math.sin(k * 1.6) * 0.3, top[2] - 0.4, 0.22, 0.22, '#7a5a30', M.flat, 4, 7); m.sway = sw0; }
  function acacia(m, u, v, z, h, sd) { m.stem([u, v, z], [u + 0.4, v, z + h * 0.55], 0.35, 0.22, '#6a5038', M.plank, 8); for (let k = 0; k < 3; k++) { const a = k * 2.1 + H(sd, k), e = [u + 0.4 + Math.cos(a) * h * 0.19, v + Math.sin(a) * h * 0.19, z + h * 0.94]; m.stem([u + 0.4, v, z + h * 0.55], e, 0.18, 0.08, '#6a5038', M.plank, 6); } canopy(m, u + 0.4, v, z + h * 0.95, h * 0.32, h * 0.23, ['#839461', '#738758', '#93a16e'], 60, sd, 0.6); }
  function cactus(m, u, v, z, h, sd) { const col = '#5a8a4a', mt = M.grass; m.cyl(u, v, z, z + h, 0.38, 0.34, col, mt, 10); m.ball(u, v, z + h, 0.34, 0.3, col, mt, 4, 10); for (const sg of [-1, 1]) { if (H(sd, sg + 3) < 0.35) continue; const zz = z + h * (0.35 + H(sd, sg) * 0.25), x = u + sg * 0.75; m.box(Math.min(u, x) - 0.15, v - 0.15, zz - 0.15, Math.max(u, x) + 0.15, v + 0.15, zz + 0.15, col, mt); m.cyl(x, v, zz, zz + h * 0.35, 0.25, 0.22, col, mt, 8); m.ball(x, v, zz + h * 0.35, 0.22, 0.2, col, mt, 4, 8); } if (H(sd, 9) < 0.4) m.ball(u, v, z + h + 0.3, 0.14, 0.12, '#f08aa8', M.flat, 4, 8); }
  function jungleTree(m, u, v, z, h, sd) { m.stem([u, v, z - 0.3], [u + 0.3, v, z + h * 0.8], 0.6, 0.3, '#6a5a44', M.bark != null ? M.bark : M.plank, 10); for (let k = 0; k < 5; k++) { const a = k * 1.25 + H(sd, k); m.stem([u, v, z], [u + Math.cos(a) * 1.6, v + Math.sin(a) * 1.6, z - 0.2], 0.25, 0.08, '#6a5a44', M.plank, 6); } for (let k = 0; k < 3; k++) { const a = k * 2.1 + H(sd, k + 5), r = h * 0.18; canopy(m, u + 0.3 + Math.cos(a) * r, v + Math.sin(a) * r, z + h * (0.8 + k * 0.05), h * 0.25, h * 0.38, ['#3e7a34', '#4e8a3a', '#2e6a2e'], 50, sd + k, 0.75); } const sw0 = m.sway; m.sway = 0.6; for (let k = 0; k < 4; k++) { const a = H(sd, k + 20) * 6.28, x = u + Math.cos(a) * h * 0.25, y = v + Math.sin(a) * h * 0.25; m.stem([x, y, z + h * 0.75], [x, y, z + 1.5], 0.03, 0.02, '#4a7a34', M.leaf, 4); } m.sway = sw0; }
  function shroom(m, u, v, z, h, sd) {
    const cols = [['#ac8692', '#d9bdc0'], ['#899cac', '#c4d1d1'], ['#b5a080', '#e0d1b7']][Math.floor(H(sd, 1) * 3)], r = h * 0.37, top = z + h;
    m.stem([u, v, z - 0.2], [u + 0.15, v, top], 0.48, 0.28, '#c6c2ac', M.flat, 10);
    m.cyl(u + 0.12, v, top - 1.0, top - 0.72, 0.55, 0.3, '#dad4be', M.flat, 12);
    // 下沿和菌褶有厚度，只有零星孢子发光；菌盖使用普通受光材质。
    m.cyl(u, v, top - 0.25, top + 0.08, r * 0.9, r, cols[1], M.flat, 16);
    m.ball(u, v, top, r, h * 0.55, cols[0], M.flat, 7, 14, 0.025, sd, true);
    for (let k = 0; k < 16; k++) {
      const a = k * Math.PI / 8;
      m.stem([u + Math.cos(a) * 0.4, v + Math.sin(a) * 0.4, top - 0.2], [u + Math.cos(a) * r * 0.88, v + Math.sin(a) * r * 0.88, top - 0.18], 0.025, 0.035, '#b7b3a2', M.flat, 3);
    }
    for (let k = 0; k < 7; k++) {
      const a = k * 2.4 + sd, d = r * (0.3 + H(sd, k + 20) * 0.45), zz = top + h * 0.55 * Math.sqrt(1 - (d / r) ** 2);
      m.ball(u + Math.cos(a) * d, v + Math.sin(a) * d, zz, 0.12 + H(sd, k) * 0.1, 0.045, cols[1], M.flat, 3, 6);
      if (k < 3) m.ball(u + Math.cos(a) * r * 0.8, v + Math.sin(a) * r * 0.8, top - 0.32, 0.045, 0.06, '#bad5be', M.glow, 3, 5);
    }
  }
  function tree(m, o, sp, u, v, z, h, sd) {
    if (sp === 'palm') return palm(m, u, v, z, h, sd);
    if (sp === 'acacia') return acacia(m, u, v, z, h, sd);
    if (sp === 'cactus') return cactus(m, u, v, z, h * 0.35, sd);
    if (sp === 'jungle') return jungleTree(m, u, v, z, h * 1.3, sd);
    if (sp === 'shroom') return shroom(m, u, v, z, h * 0.6, sd);
    const birch = sp === 'birch', pine = sp === 'pine', bark = birch ? '#d2d0c2' : '#84705a', lean = (H(sd, 4) - 0.5) * 0.8;
    const top = [u + lean, v, z + h * 0.8], radius = Math.min(0.48, h * 0.032);
    m.stem([u, v, z - 0.25], top, radius, radius * 0.45, bark, M.bark, 9);
    if (birch) for (let i = 0; i < 5; i++) m.box(u - radius * 0.6 + lean * i / 7, v + radius * 0.85, z + i * h * 0.12 + 1, u + radius * 0.6 + lean * i / 7, v + radius, z + i * h * 0.12 + 1.18, '#7c7d75', M.flat);
    for (let k = 0; k < (pine ? 4 : 5); k++) {
      const a = k * 2.4 + H(sd, k), r = pine ? h * (0.23 - k * 0.045) : h * (birch ? 0.15 : 0.2), zz = z + h * (pine ? 0.4 + k * 0.17 : 0.72 + (k % 3) * 0.11);
      const x = u + lean + (pine ? 0 : Math.cos(a) * h * 0.14), y = v + (pine ? 0 : Math.sin(a) * h * 0.14);
      m.stem([u + lean * 0.6, v, zz - h * 0.22], [x, y, zz], radius * 0.5, 0.04, bark, M.bark, 6);
      if (pine) {
        const sw0 = m.sway; m.sway = 0.35;
        const col = ['#648675', '#759581', '#86a18a', '#91aa94'][k], sides = 18;
        const point = (j, t) => { const aa = j * Math.PI * 2 / sides, rr = r * (1 - t * 0.94) * (0.9 + H(sd + k, j % sides) * 0.2); return [x + Math.cos(aa) * rr, y + Math.sin(aa) * rr, zz - 0.4 + t * r * 2 + (1 - t) * Math.sin(aa * 5 + sd) * 0.22]; };
        for (let j = 0; j < sides; j++) for (const [a0, a1] of [[0, 0.42], [0.42, 1]]) m.quad(point(j, a0), point(j + 1, a0), point(j + 1, a1), point(j, a1), shade(col, 0.96 + H(sd, j) * 0.08), M.leaf);
        if (o.snow) for (let j = 0; j < sides; j++) {
          const snowP = (q) => [x + (q[0] - x) * 1.025, y + (q[1] - y) * 1.025, q[2] + 0.12];
          const start = 0.22 + H(sd, j + 42) * 0.14;
          m.quad(snowP(point(j, start)), snowP(point(j + 1, start)), snowP(point(j + 1, 1)), snowP(point(j, 1)), '#e4edf0', M.snow);
        }
        for (let j = 0; j < 13; j++) { const aa = j * Math.PI * 2 / 13, yy = zz - 0.2 + Math.sin(j * 1.7) * 0.25; m.stem([x, y, yy], [x + Math.cos(aa) * r * 0.85, y + Math.sin(aa) * r * 0.85, yy], 0.045, 0.015, bark, M.bark, 3); m.leaf([x + Math.cos(aa) * r * 0.85, y + Math.sin(aa) * r * 0.85, yy], aa, -0.25, r * 0.5, '#71917b', 0.35); }
        m.sway = sw0;
      } else canopy(m, x, y, zz, r, r * (birch ? 1.8 : 1.5), o.leaf, 16, sd + k);
      if (o.snow && !pine) m.ball(x, y, zz + r * 0.6, r * 0.65, r * 0.22, '#e5edf0', M.snow, 3, 7);
    }
  }
  function under(m, o, k, u, v, z, sd) { const sw0 = m.sway;
    if (k === 'fern') {
      m.sway = 0.35;
      for (let j = 0; j < 5; j++) {
        const a = j * Math.PI * 2 / 5 + H(sd, 2), len = 0.7 + H(sd, j) * 0.45;
        for (let q = 0; q < 5; q++) {
          const t = (q + 1) / 5, x = u + Math.cos(a) * len * t, y = v + Math.sin(a) * len * t, zz = z + Math.sin(t * 2.4) * 0.9;
          for (const side of [-1, 1]) m.leaf([x, y, zz], a + side * 0.95, 0.2, (0.42 - t * 0.28), side < 0 ? '#769467' : '#8aa279', 0.35);
        }
      }
    }
    else if (k === 'bigleaf') { m.sway = 0.4; for (let i = 0; i < 5; i++) { const a = i * 1.26 + H(sd, i); m.stem([u, v, z], [u + Math.cos(a) * 0.4, v + Math.sin(a) * 0.4, z + 1.2], 0.04, 0.03, '#4a7a34', M.leaf, 4); m.leaf([u + Math.cos(a) * 0.9, v + Math.sin(a) * 0.9, z + 1.3], a, 0.25, 1.2, '#3e7a30', 0.6); } }
    else if (k === 'mush') { for (let i = 0; i < 3; i++) { const x = u + (H(sd, i) - 0.5) * 0.8, y = v + (H(i, sd) - 0.5) * 0.8; m.cyl(x, y, z, z + 0.3, 0.05, 0.04, '#efe6d0', M.flat, 6); m.ball(x, y, z + 0.3, 0.16, 0.08, i % 2 ? '#c84a3a' : '#c89a6a', M.flat, 4, 8); } }
    else if (k === 'bush') canopy(m, u, v, z + 0.5, 0.8, 0.55, o.leaf, 18, sd, 0.5);
    else if (k === 'flower') { m.sway = 0.35; const col = ['#f2a6c2', '#ffd95a', '#ffffff', '#b8a8f0', '#e86a5a'][Math.floor(H(sd, 3) * 5)]; for (let i = 0; i < 6; i++) { const x = u + (H(sd, i) - 0.5) * 1.2, y = v + (H(i, sd) - 0.5) * 1.2; m.stem([x, y, z], [x, y, z + 0.45], 0.015, 0.012, '#5a8a3a', M.leaf, 3); for (let p = 0; p < 5; p++) { const b = p * 1.2566; m.leaf([x + Math.cos(b) * 0.06, y + Math.sin(b) * 0.06, z + 0.45], b, 0.15, 0.14, col, 0.4); } } }
    else if (k === 'grass') { m.sway = 0.35; const col = o.dry ? '#c8b070' : '#7aa45a'; for (let i = 0; i < 6; i++) { const x = u + (H(sd, i) - 0.5), y = v + (H(i, sd) - 0.5), a = H(sd, i + 9) * 3.14, hh = 0.5 + H(sd, i + 4) * 0.6; m.tri([x - Math.cos(a) * 0.15, y - Math.sin(a) * 0.15, z], [x + Math.cos(a) * 0.15, y + Math.sin(a) * 0.15, z], [x, y, z + hh], col, M.grass); } }
    else if (k === 'reed') { m.sway = 0.4; for (let i = 0; i < 6; i++) { const x = u + (H(sd, i) - 0.5) * 0.8, y = v + (H(i, sd) - 0.5) * 0.8, hh = 1.8 + H(sd, i + 4); m.stem([x, y, z - 0.5], [x, y, z + hh], 0.03, 0.02, '#7a8a4a', M.leaf, 3); if (i % 2) m.cyl(x, y, z + hh - 0.4, z + hh, 0.07, 0.07, '#7a5030', M.flat, 6); } }
    else if (k === 'rock') m.blob(u, v, z, 0.5 + H(sd, 1) * 0.7, 0.45, o.snowy ? '#d8e0e8' : '#a09a8a', ROCK, sd);
    else if (k === 'glow') m.ball(u, v, z + 0.15, 0.12, 0.12, '#9af0d8', M.glow, 4, 8);
    m.sway = sw0; }
  /* ---------- 门（跟浮岛那座传送门同款，小一号）：石头拱券、两扇木门、门楣上一圈刻度 ---------- */
  function doorFrame(m, u, v, z, pk) { const S = '#c8bea8'; m.box(u - 2.2, v - 0.6, z - 0.3, u + 2.2, v + 0.6, z + 0.2, '#b0a690', M.stone);
    if (pk) m.pk(pk); for (const sd of [-1, 1]) m.box(u + sd * 1.7 - 0.4, v - 0.45, z + 0.2, u + sd * 1.7 + 0.4, v + 0.45, z + 9.5, S, M.stone);
    for (let k = 0; k <= 8; k++) { const a = (k / 8) * Math.PI, x = u - Math.cos(a) * 1.7, zz = z + 9.5 + Math.sin(a) * 1.7; m.box(x - 0.42, v - 0.5, zz - 0.42, x + 0.42, v + 0.5, zz + 0.42, k % 2 ? S : '#bdb39d', M.stone); }
    for (let k = 0; k < 4; k++) m.cyl(u - 1.5 + k, v - 0.55, z + 11.2, z + 11.6, 0.18, 0.18, ['#e8564a', '#f0c040', '#5aa0d8', '#6ac06a'][k], M.glass, 8); if (pk) m.pk(0); } // 门楣上四颗颜色的宝石（哈尔的门上那个色盘的意思）
  /* 两扇木门：open 0 关着 → 1 全开（往里推开）；开着的时候门洞里是那头的光 */
  function doorLeaves(m, u, v, z, open, pk, glow = '#bfe8ff') { const W = '#7a5232', ang = open * 1.35; if (pk) m.pk(pk);
    for (const sd of [-1, 1]) { const hx = u + sd * 1.3, ex = hx - sd * Math.cos(ang) * 1.3, ey = v - Math.sin(ang) * 1.3; for (const dz of [0, 0.12]) m.quad([hx, v + dz, z + 0.2], [ex, ey + dz, z + 0.2], [ex, ey + dz, z + 9.3], [hx, v + dz, z + 9.3], W, M.plank);
      for (let k = 0; k < 4; k++) { const zz = z + 1 + k * 2.3; m.quad([hx, v + 0.14, zz], [ex, ey + 0.14, zz], [ex, ey + 0.14, zz + 0.12], [hx, v + 0.14, zz + 0.12], '#5a3a22', M.plank); } m.box((hx * 0.35 + ex * 0.65) - 0.08, (v * 0.35 + ey * 0.65) - 0.08, z + 4.4, (hx * 0.35 + ex * 0.65) + 0.08, (v * 0.35 + ey * 0.65) + 0.3, z + 4.9, '#c8a858', M.metal); }
    if (open > 0.05) m.quad([u - 1.3, v + 0.3, z + 0.2], [u + 1.3, v + 0.3, z + 0.2], [u + 1.3, v + 0.3, z + 9.3], [u - 1.3, v + 0.3, z + 9.3], glow, M.glow); if (pk) m.pk(0); }
  function door(m, u, v, z, open, pk) { doorFrame(m, u, v, z, pk); doorLeaves(m, u, v, z, open ? 1 : 0, pk); }
  function millWheel(m, u, v, z) {
    const r = 1.4, center = z + 3.6, point = (a, dx, rr = r) => [u + dx, v + Math.cos(a) * rr, center + Math.sin(a) * rr * 2.45];
    m.stem([u - 0.65, v, center], [u + 0.65, v, center], 0.14, 0.14, '#8d856f', M.metal, 9);
    for (let j = 0; j < 16; j++) {
      const a = j * Math.PI / 8, next = (j + 1) * Math.PI / 8;
      for (const dx of [-0.3, 0.3]) {
        m.stem(point(a, dx), point(next, dx), 0.095, 0.095, '#806c52', M.plank, 5);
        if (j % 2 === 0) m.stem([u + dx, v, center], point(a, dx), 0.055, 0.055, '#a08867', M.plank, 4);
      }
      if (j % 2 === 0) { const p = point(a, 0); m.box(u - 0.43, p[1] - 0.16, p[2] - 0.18, u + 0.43, p[1] + 0.16, p[2] + 0.18, '#ad9470', M.plank); }
    }
  }
  /* ---------- 各地的地标 ---------- */
  // 工坊统一按第一人称站立高度 7.8 留净空。所有家具在墙边，正中能原路走回前院。
  function workshop(m,o,k,id){
    const {u,v}=LMK,z=o.z0,ice=k==='icehouse',tower=k==='tower',round=ice||tower;
    const north=id==='snow',south=id==='antarctic';
    const barn=k==='barn',mill=k==='mill',open=k==='jars',w=barn?4:3.35,d=round?3.35:barn?3:2.8;
    const wood='#704930',cream='#f4dbac',brass='#dbaf66',blue='#477b80';
    const trim=north?'#845037':south?'#285477':barn?cream:wood,wall=north?'#f0f4eb':south?'#c6e3f6':tower?'#ddd0bd':mill?'#ccbda5':barn?'#af5340':'#ad8057';
    const mat=ice?M.snow:mill||tower?M.stone:M.plank,roof=tower?14:11.2;
    const box=(x,y,a,X,Y,b,c,mt=M.plank)=>m.box(u+x,v+y,z+a,u+X,v+Y,z+b,c,mt);
    const rod=(x,y,a,b,r,R,c,mt=M.metal,n=10)=>m.cyl(u+x,v+y,z+a,z+b,r,R,c,mt,n);
    const span=(x,y,a,X,Y,b,r,c)=>m.stem([u+x,v+y,z+a],[u+X,v+Y,z+b],r,r,c,M.plank,6);
    if(round){
      // 拱门位于南侧，圆墙只绘制门洞两边，穹顶自头顶之上开始收拢。
      const point=(a,r,h)=>[u+Math.sin(a)*r,v+Math.cos(a)*r,z+h];
      for(let i=0;i<24;i++){
        const a=i*Math.PI/12,b=(i+1)*Math.PI/12,bottom=i<2||i>=22?9.55:.02;
        const panel=(r,lo,hi,c,mt)=>m.quad(point(a,r,lo),point(b,r,lo),point(b,r,hi),point(a,r,hi),c,mt);
        panel(d,bottom,roof,wall,mat);panel(d-.24,bottom,roof,north?'#eee4d2':south?'#c7e1ee':'#b6afa6',mat);
        if(ice&&bottom<1){
          panel(d-.29,.15,2.66,north?'#91634d':'#3f6381',north?M.plank:M.metal);
          panel(d-.31,2.64,2.8,north?'#dba063':'#92c8d4',M.metal);
          panel(d+.034,.05,1.05,north?'#a77352':'#255578',north?M.plank:M.metal);
          panel(d+.034,8.47,8.85,north?'#a94736':'#e87633',M.cloth);
        }
        if(bottom<1 && ice){
          for(let j=0;j<5;j++){
            const lo=j*2.25,edge=point(a,d-.252,lo),end=point(a,d-.252,Math.min(roof,lo+2.25));
            panel(d-.255,lo,lo+.066,'#99b9d0',M.snow);
            if((i+j)%2===0)m.stem(edge,end,.025,.025,'#99b9d0',M.snow,4);
          }
        }
        for(const h of [2.45,5,7.55,10.1])if(h>bottom)panel(d+.025,h,h+.12,ice?'#accbdf':'#887966',mat);
        if(ice)for(let j=0;j<7;j++){
          const dome=(t,l)=>point(t,d*Math.cos(l*Math.PI/14),roof+5*Math.sin(l*Math.PI/14));
          m.quad(dome(a,j),dome(b,j),dome(b,j+1),dome(a,j+1),j%2?'#dfedf6':'#edf7fd',M.snow);
        }
      }
      if(tower){
        rod(0,0,roof-.25,roof+.35,3.7,3.7,'#967e65',M.stone,24);
        rod(0,0,roof+.35,roof+6,4,.12,'#5a4b86',M.tile,24);
        m.ball(u,v,z+roof+6.25,.39,.74,brass,M.glow,5,8);
        for(let i=0;i<8;i++){
          const a=i*Math.PI/4;
          rod(3.34*Math.cos(a),3.34*Math.sin(a),10.65,12.8,.23,.23,'#ffdf92',M.glow);
        }
      }else if(north){
        // 北极储藏屋：叠木、防雪檐、暖灯和烟囱。
        for(let j=0;j<4;j++)for(let i=0;i<4-j;i++){
          const x=-3.48+.43*i+.215*j,h=.42+.89*j;
          m.stem([u+x,v+2.35,z+h],[u+x,v+3.45,z+h],.212,.212,wood,M.bark,9);
          m.ball(u+x,v+3.47,z+h,.193,.43,'#e3ae71',M.plank,4,8);
        }
        rod(-1.84,-.22,14,18,.28,.28,wood);
        rod(-1.84,-.22,17.8,18.26,.4,.4,'#80513b');
        rod(-1.84,-.22,18.26,18.5,.41,.32,'#f4f6ed',M.snow);
        for(const s of [-1,1]){
          span(0,3.5,11.94,2.02*s,3.5,9.97,.17,wood);
          span(0,3.5,12.2,2.02*s,3.5,10.23,.16,'#fff8ec');
          for(let j=0;j<4;j++)rod(s*(.45+.38*j),3.52,9.47-j*.09,9.87,.014,.071,'#b3d9ef',M.pice,5);
        }
      }else{
        // 南极观测站：站外风向袋和分节测风杆。
        rod(3.76,1.8,-.15,13.2,.084,.064,'#37516b');
        for(let j=0;j<6;j++)rod(3.76,1.8,.35+j*2,1.18+j*2,.095,.095,'#f89847');
        for(let j=0;j<5;j++)m.stem([u+3.76+j*.44,v+1.8,z+12.6-j*.15],
          [u+4.2+j*.44,v+1.8,z+12.45-j*.15],.37-j*.044,.326-j*.044,j%2?cream:'#e9642c',M.cloth,10);
        rod(0,0,16.1,18.5,.085,.065,'#273949');
        rod(0,0,18.5,19,.19,.17,'#ff7651',M.glow);
        for(const s of [-1,1])span(s*.25,3.13,10.62,s*1.41,3.13,10.62,.055,'#ffda7e');
      }
      rod(0,0,-.12,.15,3.33,3.33,north?'#b88262':south?'#92b8c9':'#b6997b',north?M.plank:mat,24);
    }else{
      box(-w,-d,-.12,w,d,.15,'#b28b63');
      if(!open){
        box(-w,-d,0,w,-d+.22,roof,wall,mat);
        for(const side of [-1,1]){
          const x=side*(w-.11);
          box(x-.11,-d,.04,x+.11,d,roof,wall,mat);
          const a=side<0?-w:1.43,b=side<0?-1.43:w,t=(a+b)/2;
          box(a,d-.22,.04,b,d,3.8,wall,mat);
          box(a,d-.22,8.25,b,d,roof,wall,mat);
          for(const xx of [a+.12,b-.12])box(xx-.12,d-.22,3.8,xx+.12,d,8.25,trim);
          box(a+.24,d-.13,3.8,b-.24,d-.1,8.25,'#91b4be',M.glass);
          box(t-.047,d-.24,3.8,t+.047,d+.06,8.25,trim);
          for(const h of [3.8,6,8.25])box(a,d-.24,h-.11,b,d+.13,h+.11,trim);
          if(k==='cabin'){
            box(t-.78,d,3,t+.78,d+.55,3.73,'#996548');
            for(let j=-1;j<=1;j++)under(m,o,'flower',u+t+j*.45,v+d+.29,z+3.73,900+j);
          }
        }
        box(-1.43,d-.22,9.55,1.43,d,roof,wall,mat);
      }
      for(const x of [-w,w])for(const y of [-d,d])box(x-.13,y-.13,0,x+.13,y+.13,roof,trim);
      m.gable(u-w-.3,v-d-.36,u+w+.3,v+d+.36,z+roof,4,'u',open?'#ae8047':barn?'#66413b':'#486776',M.tile,.28,wall,mat);
      for(const s of [-1,1]){
        span(-w-.46,s*(d+.52),roof-.2,w+.46,s*(d+.52),roof-.2,.14,wood);
        for(const x of [-w-.43,w+.43])span(x,0,roof+4,x,s*(d+.52),roof-.2,.15,wood);
      }
      if(barn){
        // 谷仓脊上的通风百叶和小坡顶。
        box(-.96,-.82,14.2,.96,.82,16.96,'#9d4e32');
        for(const side of [-1,1])for(let i=0;i<4;i++){
          const y=side*.88;
          box(-.8,y-.07,15.55+i*.32,.8,y+.07,15.7+i*.32,cream);
        }
        m.gable(u-1.14,v-.99,u+1.14,v+.99,z+16.95,1.45,'v','#66413b',M.tile,.14,wall,mat);
        for(const side of [-1,1])span(side*(w-.15),d+.06,8.54,side*1.5,d+.06,10.86,.113,cream);
      }
      if(k==='cabin'){
        box(w-.72,-1.28,0,w+.23,-.36,15.6,'#998472',M.stone);
        box(w-.87,-1.42,15.6,w+.37,-.22,16.08,'#71574a',M.stone);
      }
      if(mill){millWheel(m,u+w+.45,v,z);box(w+.18,-.4,0,w+4,.4,.25,'#5c93ae',M.water);}
    }
    const front=round?2.8:d;
    for(const side of [-1,1]){
      const x=side*(round?1.55:1.43);
      box(x-.14,front-.22,.06,x+.14,front+.22,9.75,trim,ice?M.snow:M.plank);
      box(x-.21,front-.25,.1,x+.21,front+.24,.84,ice?'#94bad6':'#85765c',M.stone);
      box(x-.18,front+.2,6.25,x+.18,front+.52,7.31,south?'#abf9ff':'#ffcf77',M.glow);
      for(const lo of [6.14,7.31])box(x-.22,front+.18,lo,x+.22,front+.54,lo+.14,brass,M.metal);
    }
    box(-1.78,front-.25,9.48,1.78,front+.26,9.92,trim,ice?M.snow:M.plank);
    if(ice){
      box(-1.8,front+.24,9.8,1.8,front+.78,10.04,trim);
      box(-1.81,front+.24,10.04,1.81,front+.79,10.23,'#e6f4fb',M.snow);
      for(const s of [-1,1])for(const h of [1.32,5.93,7.51,9.16]){
        const x=1.55*s;
        box(x-.18,front-.23,h,x+.18,front+.25,h+.22,north?brass:'#ec793d',M.metal);
      }
    }
    // 后墙工作台、挂架和墙边原料。避免把可拾取面放在门口中央。
    const back=round?-2.06:-d+.78;
    for(const x of [-1.37,1.37])for(const y of [back-.29,back+.29])box(x-.09,y-.09,.15,x+.09,y+.09,3.48,wood);
    box(-1.67,back-.47,3.48,1.67,back+.47,3.79,south?'#95baca':'#b38050',south?M.metal:M.plank);
    if(north){
      // 蜂蜜、果酱和茶壶放在木案上，墙上留一幅针叶林挂毯。
      box(-1.15,-2.85,5.84,1.15,-2.76,9.42,'#215851',M.cloth);
      for(const h of [5.84,9.42])span(-1.29,-2.73,h,1.29,-2.73,h,.061,brass);
      for(const x of [-.65,0,.65])for(let i=0;i<3;i++){
        const h=6.25+i*.58+(x?0:.56),w=.39-i*.069;
        m.tri([u+x-w,v-2.72,z+h],[u+x+w,v-2.72,z+h],[u+x,v-2.72,z+h+1.02],i%2?'#9ecda9':'#f7dfa1',M.cloth);
      }
      for(let i=0;i<3;i++){
        const x=-1.27+i*.51,h=4.65+.24*(i%2);
        rod(x,back,3.79,h,.204,.21,['#95413b','#c18935','#823954'][i],M.flat);
        rod(x,back,4.01,4.4,.215,.215,cream,M.cloth);
        rod(x,back,h,h+.13,.228,.22,brass);
      }
      m.pk(PK.tea);
      m.ball(u+.8,v+back,z+4.35,.38,.68,'#568e80',M.metal,6,12);
      rod(.8,back,4.89,5.02,.29,.2,brass);
      rod(.8,back,5.02,5.18,.072,.06,wood);
      m.stem([u+1.03,v+back,z+4.25],[u+1.48,v+back,z+4.9],.14,.081,'#568e80',M.metal,8);
      for(let i=0;i<10;i++){
        const p=j=>[u+.8+.37*Math.cos(j*Math.PI/10),v+back,z+4.58+1.04*Math.sin(j*Math.PI/10)];
        m.stem(p(i),p(i+1),.04,.04,wood,M.plank,5);
      }
      m.pk(PK.lmk);
    }else if(south){
      // 气象记录仪、分层冰芯和样本箱。
      m.pk(PK.station);
      box(-1.28,-2.77,5.85,1.28,-2.61,9.16,'#19364e',M.metal);
      box(-1.16,-2.61,6.18,1.16,-2.57,8.89,'#29607a',M.flat);
      for(let i=0;i<12;i++){
        const at=j=>[u-1.07+j*.176,v-2.54,z+7.44+.59*Math.sin(j*1.4)+.22*Math.cos(j*.7)];
        m.stem(at(i),at(i+1),.025,.025,'#87fcdb',M.glow,4);
      }
      for(let i=0;i<3;i++)box(-1+i*.24,-2.61,5.95,-.88+i*.24,-2.55,6.08,i?'#f5c265':'#80eff4',M.glow);
      m.pk(PK.lmk);
      box(-1.47,back-.34,3.79,.35,back+.3,4.03,trim,M.metal);
      for(let i=0;i<4;i++){
        const x=-1.21+i*.41,h=4.88+i*.21;
        rod(x,back,4.03,h,.134,.134,'#89dbe6',M.pice,8);
        for(const level of [4.28,4.52,h])rod(x,back,level,level+.085,.144,.144,level===h?'#dc743e':'#effbff',M.metal,8);
      }
      box(.55,back-.36,3.79,1.49,back+.33,4.97,'#d76e32',M.metal);
      box(.51,back-.39,4.93,1.53,back+.36,5.1,trim,M.metal);
      for(const x of [.73,1.31])box(x-.05,back+.33,4.73,x+.05,back+.39,5.04,cream,M.metal);
    }else for(let i=-2;i<=2;i++){
      const x=i*.59,top=4.55+H(i,4)*.75;
      if(tower){
        box(x-.25,back-.31,3.79,x+.21,back+.24,top+.68,[blue,'#905454','#4a576f',wood,'#8973a1'][i+2]);
        for(const h of [4,top+.38])box(x-.25,back+.24,h,x+.21,back+.26,h+.08,brass,M.metal);
      }else if(mill){
        rod(x,back,3.79,top-.1,.23,.19,i%2?'#b89e71':'#ceb389',M.cloth,9);
        rod(x,back,top-.1,top+.09,.12,.18,cream,M.cloth,8);
        rod(x,back,top-.16,top-.08,.2,.19,wood,M.plank,8);
      }else if(barn){
        rod(x,back,3.79,4.35,.19,.27,'#ad7c44',M.plank,8);
        for(let j=0;j<3;j++){
          const q=j*2.094;
          m.ball(u+x+Math.cos(q)*.11,v+back+Math.sin(q)*.11,z+4.39,.122,.26,i%2?'#cf6542':'#e7c257',M.flat,4,7);
        }
      }else{
        rod(x,back,3.79,top-.19,.14,.245,i%2?blue:'#b7724b',M.stone);
        rod(x,back,top-.19,top,.245,.12,i%2?blue:'#b7724b',M.stone);
        rod(x,back,top,top+.11,.14,.14,cream,M.stone);
        if(!open){
          const tip=[u+x,v+back,z+top+.95];
          m.stem([u+x,v+back,z+top+.11],tip,.025,.018,'#658456',M.leaf,4);
          for(let j=0;j<4;j++)m.leaf([tip[0],tip[1],tip[2]-.15*j],j*2.4,.5,.32,j%2?'#7da25b':'#4e8061',0);
        }
      }
    }
    // 参考物件挂在后墙，站在门外就能识别不同工坊。
    if(!round && !open){
      const y=-d+.34;
      box(-1.48,y-.12,6.34,1.48,y,9.23,wood);
      box(-1.32,y,6.56,1.32,y+.06,9.01,mill?'#57788a':barn?'#8f4843':'#396e60',M.cloth);
      for(const s of [-1,1]){
        if(mill){
          for(let j=0;j<6;j++){
            const a=j*Math.PI/3,b=(j+1)*Math.PI/3;
            const pt=t=>[u+s*.6+Math.cos(t)*.46,v+y+.1,z+7.77+Math.sin(t)*.9];
            m.stem(pt(a),pt(b),.034,.034,cream,M.plank,5);
            span(s*.6,y+.1,7.77,s*.6+Math.cos(a)*.46,y+.1,7.77+Math.sin(a)*.9,.02,cream);
          }
        }else{
          span(0,y+.1,6.7,s*.63,y+.1,8.76,.032,cream);
          for(let j=0;j<4;j++){
            const x=s*(.18+j*.13),h=7.27+j*.42;
            span(x,y+.1,h,x+s*.32,y+.1,h+.29,.074,barn?brass:cream);
          }
        }
      }
    }
    const sideX=w-.9;
    if(mill)for(let i=0;i<2;i++)rod(-sideX,.4,.15+i*1.23,1.35+i*1.23,.82,.82,'#a69782',M.stone,16);
    if(open||barn||k==='cabin')for(const sign of [-1,1])for(let j=0;j<3;j++){
      if(sign===1&&k==='cabin'&&j<2)continue;
      const x=sideX*sign,y=j*1.32-1.23;
      if(barn){
        box(x-.56,y-.57,.15,x+.56,y+.57,2.7,'#d7ad5b',M.pthatch);
        for(const off of [-.29,.29])box(x+off-.04,y-.59,.16,x+off+.04,y+.59,2.74,wood);
      }else{
        rod(x,y,.15,2.5,.42,.56,open?'#ab5d40':'#8f5e3c',M.plank);
        for(const h of [.44,2.2])rod(x,y,h,h+.15,.46+h*.06,.46+h*.06,'#57565a');
        rod(x,y,2.5,2.66,.56,.47,cream,M.plank);
      }
    }
    // 织毯贴地，吊灯高于角色。
    box(-1.06,-1,.155,1.06,1.85,.19,tower?'#614982':north?'#ad4336':south?'#225777':'#9f5447',M.cloth);
    if(ice)for(let j=-1;j<=1;j++){
      const y=.37+j*.72,pt=(x,dy)=>[u+x,v+y+dy,z+.21];
      for(const s of [-1,1])for(const r of [-1,1])m.tri(pt(0,0),pt(.46*s,0),pt(0,.27*r),s*r>0?cream:north?brass:'#6fcada',M.cloth);
    }
    for(const y of [-.91,-.77,1.56,1.7])box(-1.06,y,.19,1.06,y+.05,.205,cream,M.cloth);
    rod(0,0,10.2,roof+(ice?5:round?0:3.9),.045,.045,brass);
    rod(0,0,9.52,10.2,.32,.27,south?'#c4f5ff':'#ffdb8c',M.glow,8);
    rod(0,0,10.2,10.55,.52,.12,blue);
  }
  function landmark(m, o, id, k) { const { u, v } = LMK, z = o.z0, W = '#7a5a3a', W2 = '#6a4a30', S = '#b8ae98'; m.pk(PK.lmk);
    if (['cabin','barn','mill','tower','icehouse','jars'].includes(k)) workshop(m,o,k,id);
    else if (k === 'strips') { for (let i = 0; i < 6; i++) { const y = v - 4 + i * 1.5; m.box(u - 5, y - 0.6, z, u + 5, y + 0.6, z + 0.25, '#6a4a30', M.soil); for (let j = 0; j < 8; j++) { const x = u - 4.4 + j * 1.25; crop(m,x,y,z+.25,i,j); } } m.box(u + 5.4, v - 0.1, z, u + 5.6, v + 0.1, z + 2.5, W2, M.plank); m.box(u + 5.2, v - 0.9, z + 1.8, u + 5.8, v + 0.9, z + 2.6, '#c89a5a', M.plank); }
    else if (k === 'cistern') { m.cyl(u, v, z, z + 2.4, 3.4, 3.6, S, M.stone, 28, false); m.cyl(u, v, z + 2.0, z + 2.1, 3.3, 3.3, '#5a8ab0', M.water, 24); m.cyl(u, v, z + 2.4, z + 2.7, 3.7, 3.7, '#a89c86', M.stone, 28, false); for (let i = 0; i < 3; i++) { const a = i * 2.1; m.box(u + Math.cos(a) * 3.8 - 0.1, v + Math.sin(a) * 3.8 - 0.1, z, u + Math.cos(a) * 3.8 + 0.1, v + Math.sin(a) * 3.8 + 0.1, z + 5, W2, M.plank); }
      // 蓄水池的茅草伞棚分层铺设，三根现有支柱托住环梁。
      m.cyl(u,v,z+4.85,z+5.09,3.92,3.92,W2,M.plank,24,false);
      for(let j=0;j<30;j++){
        const point=(a,r,h)=>[u+r*Math.cos(a*Math.PI/15),v+r*Math.sin(a*Math.PI/15),z+h];
        for(let row=0;row<3;row++){
          const r=4.55-row*1.45,ht=4.36+row*1.67;
          const straw=mix('#9f582e','#f2c275',.23+.6*H(j,row));
          m.quad(point(j,r,ht),point(j+1,r,ht),point(j+1,r-1.56,ht+1.96),point(j,r-1.56,ht+1.96),straw,M.plank);
          m.tri(point(j,r,ht),point(j+1,r,ht),point(j+.5,r+.09,ht-.16-H(j,row)*.3),straw,M.plank);
        }
        if(j%5===0)m.stem(point(j,3.9,5),point(j,0,9.52),.067,.05,W2,M.plank,6);
      }
      m.cyl(u,v,z+9.37,z+9.81,.42,.07,W,M.plank,10); }
    else if (k === 'pots') { for (let i = 0; i < 4; i++) { const x = u - 3 + i * 2; m.box(x - 0.9, v - 0.7, z, x + 0.9, v + 0.7, z + 0.9, '#9a7a52', M.plank); for (let j = 0; j < 3; j++) pottery(m,x-.6+j*.6,v,z+.9,i*3+j); } for (let i = 0; i < 5; i++) m.cyl(u - 4 + i * 2, v + 4, z, z + 0.12, 0.06, 0.06, '#8a7050', M.plank, 6); }
    else if (k === 'hatch') {
      for (let i = 0; i < 3; i++) {
        const x = u - 3.5 + i * 3.5;
        m.box(x - 1.4, v - 1.4, z - 0.2, x + 1.4, v + 1.4, z + 0.12, S, M.stone);
        for (const sg of [-1, 1]) { m.box(x - 1.4, v + sg * 1.3 - 0.1, z, x + 1.4, v + sg * 1.3 + 0.1, z + 0.8, S, M.stone); m.box(x + sg * 1.3 - 0.1, v - 1.2, z, x + sg * 1.3 + 0.1, v + 1.2, z + 0.8, S, M.stone); }
        m.box(x - 1.2, v - 1.2, z + 0.4, x + 1.2, v + 1.2, z + 0.45, '#7bafad', M.water);
        for (let j = 0; j < 3; j++) m.ball(x - 0.65 + j * 0.62, v + Math.sin(i + j) * 0.5, z + 0.48, 0.12, 0.07, '#baa073', M.flat, 3, 7);
      }
      m.box(u - 5.2, v + 2, z, u + 5.2, v + 4, z + 0.3, '#8a6a46', M.plank); m.box(u - 1, v + 4.4, z, u + 1, v + 4.6, z + 2.2, W2, M.plank);
    }
    else if (k === 'saltpan') { for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) { const x = u - 4 + i * 3, y = v - 1.6 + j * 3.2; m.box(x - 1.3, y - 1.3, z - 0.2, x + 1.3, y + 1.3, z + 0.3, '#a89c86', M.stone); m.box(x - 1.1, y - 1.1, z + 0.2, x + 1.1, y + 1.1, z + 0.25, (i + j) % 2 ? '#f4f4f0' : '#c8dce4', M.flat); } for (let i = 0; i < 3; i++) m.cyl(u + 6, v - 2 + i * 1.6, z, z + 0.9, 0.6, 0.15, '#f4f4ee', M.flat, 10); m.box(u + 7.4, v - 0.4, z, u + 7.6, v + 0.4, z + 1.8, W2, M.plank); }
    else if (k === 'drying') { for (let i = 0; i < 2; i++) { const y = v - 1.2 + i * 2.4; for (const x of [u - 3, u + 3]) m.box(x - 0.08, y - 0.08, z, x + 0.08, y + 0.08, z + 3, W2, M.plank); m.box(u - 3, y - 0.05, z + 2.8, u + 3, y + 0.05, z + 2.9, W2, M.plank); for (let j = 0; j < 7; j++) { const x = u - 2.6 + j * 0.85; m.ball(x, y, z + 2.2, 0.12, 0.45, '#b8a890', M.flat, 4, 6); } } }
    else if (k === 'kiln') { m.ball(u, v, z, 2.6, 2.4, '#a8603a', M.stone, 8, 14, 0.06, 3, true); m.box(u + 2.2, v - 0.6, z, u + 2.7, v + 0.6, z + 1.4, '#2a1a12', 0); m.cyl(u - 1, v, z + 2, z + 4.4, 0.35, 0.3, '#8a5a3a', M.stone, 10); for (let i = 0; i < 6; i++) m.cyl(u + 3.6 + (i % 3) * 0.8, v - 1 + Math.floor(i / 3) * 1.4, z, z + 0.7, 0.3, 0.22, ['#c8703a', '#d8945a'][i % 2], M.stone, 10); }
    else if (k === 'logs') { for (let i = 0; i < 5; i++) { const y = v - 3 + i * 1.5, x0 = u - 3; m.stem([x0, y, z + 0.4], [x0 + 6, y + 0.3, z + 0.5], 0.4, 0.35, '#5a4a38', M.bark != null ? M.bark : M.plank, 10); for (let j = 0; j < 5; j++) { const x = x0 + 0.6 + j * 1.2; m.cyl(x, y + 0.1, z + 0.7, z + 0.95, 0.05, 0.04, '#e8dcc0', M.flat, 6); m.ball(x, y + 0.1, z + 0.98, 0.2, 0.09, ['#c8a070', '#e8c8a0', '#a8784a'][j % 3], M.flat, 4, 8); } } m.box(u - 3.5, v - 3.8, z, u + 3.5, v - 3.6, z + 1.4, W2, M.plank); }
    m.pk(0); }
  /* ---------- 风景的层次：林缘、岸边、工作院子，各自有来处 ---------- */
  function rockGroup(m, id, u, v, size, seed, snow) {
    const inside = (u,v,pad=0) => { const du=u-C0[0],dv=v-C0[1]; return Math.hypot(du,dv)<coastRadius(Math.atan2(dv,du),id)-pad; };
    const h = (x, y) => hAt(id, x, y), b = B[id];
    for (let i = 0; i < 4; i++) {
      const a = i * 2.4 + seed, r = i ? size * 0.55 : 0, x = u + Math.cos(a) * r, y = v + Math.sin(a) * r;
      const rr = size * (i ? 0.38 + H(seed, i) * 0.2 : 0.8), z = h(x, y);
      if (!inside(x, y, rr) || trailAt(x, y).d < rr + 1.7 || Math.hypot(x - LMK.u, y - LMK.v) < rr + 7) continue;
      m.blob(x, y, z + rr * 0.2, rr, rr * 0.72, mix(b.soil, '#b7b5ac', 0.48 + i * 0.07), ROCK, seed + i, 4, 8);
      m.blob(x - rr * 0.12, y, z + rr * 0.68, rr * 0.7, rr * 0.18, snow ? '#e7eef3' : mix(b.soil, '#8d9b76', 0.5), snow ? M.snow : ROCK, seed + i + 10, 3, 7);
    }
  }
  function crate(m, x, y, z, s = 1) {
    m.box(x - s * 0.5, y - s * 0.4, z, x + s * 0.5, y + s * 0.4, z + s, '#b1946e', M.plank);
    for (const zz of [0.12, 0.83]) m.box(x - s * 0.54, y - s * 0.44, z + zz * s, x + s * 0.54, y + s * 0.44, z + (zz + 0.08) * s, '#7e6850', M.plank);
  }
  function fence(m, id, a, b, snow) {
    const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2), pts = [];
    for (let i = 0; i <= n; i++) {
      const x = a[0] + (b[0] - a[0]) * i / n, y = a[1] + (b[1] - a[1]) * i / n, z = hAt(id, x, y);
      pts.push([x, y, z]);
      m.box(x - 0.1, y - 0.1, z - 0.2, x + 0.1, y + 0.1, z + 2.1, '#8b765c', M.plank, snow ? '#e6edf1' : '#b3a083');
      if (i) for (const zz of [0.8, 1.65]) m.stem([pts[i - 1][0], pts[i - 1][1], pts[i - 1][2] + zz], [x, y, z + zz], 0.07, 0.07, '#a28b6d', M.plank, 4);
    }
  }
  function workyard(m, id, o) {
    const b = B[id], h = (x, y) => hAt(id, x, y), z = h(LMK.u, LMK.v), x = LMK.u + 6.4, y = LMK.v + 1.3;
    // 学本事的地方留出真正的前院；箱子、原料和工具沿两侧摆，门前不堵住。
    crate(m, x, y, h(x, y), 1.2); crate(m, x + 1.2, y - 0.6, h(x + 1.2, y - 0.6), 0.9);
    const signX = LMK.u + 5.8, signY = LMK.v + 5.2, signZ = h(signX, signY);
    m.pk(PK.lmk);
    m.box(signX - 0.09, signY - 0.08, signZ, signX + 0.09, signY + 0.08, signZ + 3, '#89735b', M.plank);
    m.box(signX - 0.8, signY - 0.12, signZ + 2.2, signX + 0.8, signY + 0.12, signZ + 3.2, '#c9b694', M.plank);
    m.pk(0);
    if (['forest', 'undergrove', 'cave'].includes(id)) {
      for (let i = 0; i < 7; i++) {
        const yy = LMK.v - 3 + (i % 3) * 0.65, zz = h(x, yy) + 0.35 + Math.floor(i / 3) * 0.55;
        m.stem([x - 0.8, yy, zz], [x + 1.7, yy, zz], 0.25, 0.23, '#806349', M.bark, 8);
        m.ball(x - 0.82, yy, zz, 0.21, 0.21, '#c2a579', M.flat, 3, 6);
      }
    } else if (['meadow', 'farm', 'savanna'].includes(id)) {
      fence(m, id, [8, 12], [8, 26], o.snowy); fence(m, id, [8, 12], [21, 12], o.snowy);
      const xx = 12, yy = 29, zz = h(xx, yy);
      m.box(xx - 0.09, yy - 0.09, zz, xx + 0.09, yy + 0.09, zz + 4.4, '#8f7350', M.plank);
      m.stem([xx - 1, yy, zz + 3], [xx + 1, yy, zz + 3], 0.07, 0.07, '#8f7350', M.plank, 4);
      m.ball(xx, yy, zz + 4.2, 0.35, 0.45, '#c6ad7c', M.cloth, 4, 8);
      m.cyl(xx, yy, zz + 4.45, zz + 4.58, 0.7, 0.42, '#b8a476', M.cloth, 9);
      m.quad([xx - 0.7, yy, zz + 3.3], [xx + 0.7, yy, zz + 3.3], [xx + 0.45, yy, zz + 2], [xx - 0.45, yy, zz + 2], '#b98c76', M.cloth);
    } else if (['beach', 'sea', 'lake'].includes(id)) {
      for (let i = 0; i < 3; i++) m.cyl(x - 0.8 + i * 0.7, y + 1.8, h(x, y + 1.8), h(x, y + 1.8) + 0.8, 0.32, 0.38, '#b3976c', M.plank, 7, false);
      const nx = LMK.u - 6.7, ny = LMK.v, nz = h(nx, ny);
      for (const dx of [-1.4, 1.4]) m.stem([nx + dx, ny, nz], [nx + dx, ny, nz + 3.7], 0.08, 0.06, '#8c775d', M.plank, 5);
      for (let i = 0; i <= 8; i++) m.stem([nx - 1.4 + i * 0.35, ny, nz + 1.2], [nx - 1.4 + i * 0.35, ny, nz + 3.4], 0.012, 0.012, '#bcb9a4', M.cloth, 3);
      for (let i = 0; i < 6; i++) m.stem([nx - 1.4, ny, nz + 1.2 + i * 0.42], [nx + 1.4, ny, nz + 1.2 + i * 0.42], 0.012, 0.012, '#bcb9a4', M.cloth, 3);
    } else if (id === 'desert') {
      for (let i = 0; i < 5; i++) m.cyl(x, y - 3 - i * 0.8, z, z + 0.8 + (i % 2) * 0.4, 0.35, 0.25, ['#b78b68', '#c8a17c'][i % 2], M.stone, 8);
    } else if (id === 'academy') {
      const cx = 15, cy = 23, cz = h(cx, cy);
      m.cyl(cx, cy, cz, cz + 0.35, 3.1, 3.1, '#c4baa5', M.stone, 20);
      m.cyl(cx, cy, cz + 0.35, cz + 2.8, 0.65, 0.45, '#b7ac94', M.stone, 12);
      for (let j = 0; j < 2; j++) for (let i = 0; i < 30; i++) {
        const a = i * Math.PI / 15, aa = (i + 1) * Math.PI / 15;
        const p = (t) => [cx + Math.cos(t) * 1.7, cy + Math.sin(t) * (j ? 0.5 : 1.7), cz + 4.5 + Math.sin(t) * (j ? 2.8 : 0.45)];
        m.stem(p(a), p(aa), 0.045, 0.045, '#b5a06d', M.metal, 4);
      }
      m.ball(cx, cy, cz + 4.5, 0.45, 0.65, '#9fbcc0', M.glass, 6, 10);
    }
  }
  // 屋脊与檐口各自取样。四根原有立柱及地面通行区域保持不变。
  function shelter(m,id,x,y,z,w,dye){
    const reed=id==='meadow'||id==='lake', metal=id==='cave', fungus=id==='undergrove';
    const bands=reed?26:metal?10:16, mat=reed?M.plank:metal?M.metal:fungus?M.leaf:M.cloth;
    function point(u,v){
      const arch=1-Math.abs(u),pitch=1-Math.abs(v);
      let rise;
      switch(id){
        case 'meadow': rise=2.5*pitch+.17*arch;break;
        case 'lake': rise=1.25*(1-v)+.1*arch;break;
        case 'desert':rise=3.8*arch*(.4+.6*pitch)+.36*pitch;break;
        case 'sea':rise=3*(1-u*v)*.5-.58*(1-u*u)*(1-v*v);break;
        case 'beach':rise=.7*(1-u)+1.35*(1-v*v)-.45*(1-u*u);break;
        case 'cave':rise=2.2*(1-u*u);break;
        default:rise=2.3*(1-u*u)+1.6*(1-v*v)+.22*Math.sin(u*15);
      }
      return [x+w*u,y+1.8*v,z+rise];
    }
    const cord=(a,b,r,col)=>m.stem(a,b,r,r,col,M.plank,5);
    for(const side of [-1,1]){
      for(const end of [-1,1]){
        const p=point(side,end);
        if(p[2]>z+.2)cord([p[0],p[1],z],p,.085,'#805436');
      }
      if(reed||metal) for(let i=-4;i<4;i++){
        const a=metal?point(i/4,side):point(side,i/4);
        const b=metal?point((i+1)/4,side):point(side,(i+1)/4);
        cord(a,b,.085,'#6a4536');
      }
    }
    for(let i=0;i<bands;i++){
      const u=2*i/bands-1,t=2*(i+1)/bands-1;
      const color=reed?mix(dye,'#f1d285',H(i,677)*.54):metal?mix('#655966','#b28469',i%2?.24:.52):
        fungus?mix('#644d95','#d2a0d0',.26+.27*Math.cos(i*2)):
        id==='desert'?(i%4<2?dye:'#db853e'):i%4===0?'#f2e5c1':dye;
      for(let j=-3;j<3;j++){
        const a=j/3,b=(j+1)/3;
        m.quad(point(u,a),point(t,a),point(t,b),point(u,b),color,mat);
      }
      const a=point(u,1),b=point(t,1),mv=(u+t)*.5;
      const drop=reed?.21+H(i,55)*.5:metal?.23:fungus?.46:.28;
      const c=[b[0],b[1]+.04,b[2]-drop],d=[a[0],a[1]+.04,a[2]-drop];
      m.quad(a,b,c,d,metal?'#654d44':shade(color,.82),mat);
      if(!metal){
        const p=[x+w*mv,y+1.84,(d[2]+c[2])/2-(reed?.25:.42)];
        m.tri(d,c,p,reed?color:fungus?'#88dbcc':'#f7cd7b',fungus?M.glow:mat);
        if(id==='desert')m.ball(...p,.064,.15,'#78a99c',M.metal,3,6);
      }
    }
    if(id==='desert')cord(point(0,-1),point(0,1),.072,'#d2a45a');
    if(id==='meadow')cord(point(-1,0),point(1,0),.105,'#946635');
    if(metal)for(const side of [-1,1])for(let j=-3;j<=3;j++){
      const p=point(j/4,side);
      m.ball(p[0],p[1]+side*.061,p[2]-.11,.046,.11,'#c89960',M.metal,3,5);
    }
  }

  // 陶器的口沿向内翻，保留暗色内壁和空口。
  function pottery(m,x,y,z,i){
    const color=['#bd613c','#e1a361','#a84b39','#569d95'][i%4],s=.84+H(i,22)*.64;
    const neck=i%3===0?.11:.173;
    const rings=[[.16,0],[.265,.27],[.26,.46],[.22,.55],[neck,.67],[neck,.8],[neck+.04,.84],[neck+.04,.9],[neck-.02,.9],[neck-.02,.73]];
    for(let j=1;j<rings.length;j++){
      const [r,h]=rings[j-1],[rr,hh]=rings[j];
      m.cyl(x,y,z+h*s,z+hh*s,r,rr,j===9?'#633633':j===3||j===7?'#ffe3a0':color,M.flat,12,false);
    }
    m.cyl(x,y,z+.71*s,z+.73*s,neck-.02,neck-.02,'#56312e',M.flat,12);
  }
  function crop(m,x,y,z,i,j){
    const seed=i*8+j,ht=.75+H(seed,12)*.44, grain=i%3===1;
    for(let k=0;k<8;k++){
      const a=k*2.4+seed, c=Math.cos(a),s=Math.sin(a);
      const r=grain?.36:.47-k*.032,level=grain?k*.18:0;
      const base=[x,y,z+level], tip=[x+c*r,y+s*r,z+level+ht*(grain?.6:.3+.1*k)];
      const left=[x+c*r*.55-s*r*.41,y+s*r*.55+c*r*.41,z+level+ht*.55];
      const right=[x+c*r*.55+s*r*.41,y+s*r*.55-c*r*.41,z+level+ht*.55];
      const leaf=i%3===2?'#89ac51':grain?'#79974a':'#5a974e';
      m.tri(base,left,tip,leaf,M.leaf);m.tri(base,tip,right,shade(leaf,1.19),M.leaf);
    }
    if(grain){
      m.cyl(x,y,z,z+1.8,.04,.028,'#809442',M.leaf,5);
      m.stem([x,y,z+1.36],[x+.06,y,z+1.98],.098,.05,'#f0be44',M.flat,7);
    }else m.ball(x,y,z+ht*.6,.18,.29,i%3?'#b6cd69':'#87be59',M.leaf,3,6);
  }
  // 每处取当地材料，按地形分组做灯帽。灯芯和交互范围保持原尺寸。
  const LANTERN={
    forest:['eave','#396f65','#855a38'],jungle:['leaf','#348c71','#7e5c39'],
    meadow:['leaf','#829849','#8f6d48'],savanna:['leaf','#c87834','#805236'],
    desert:['onion','#329b98','#b66435'],farm:['eave','#ae4537','#855130'],
    lake:['eave','#467677','#6d5a4a'],beach:['beacon','#ca5a3d','#fff2d2'],
    sea:['beacon','#296982','#dcd7b7'],mountain:['eave','#41526a','#756d60'],
    cave:['crown','#825546','#524957'],snow:['beacon','#a74832','#644943'],
    antarctic:['beacon','#e47935','#2e546e'],academy:['crown','#645286','#915d35'],
    undergrove:['onion','#9a65ac','#475563']
  };
  function lamp(m,id,x,y,z){
    const [kind,roof,post]=LANTERN[id],brass='#d9a75a';
    const ring=(lo,hi,a,b,c,n=8)=>m.cyl(x,y,z+lo,z+hi,a,b,c,M.metal,n);
    if(kind==='beacon'){
      for(let j=0;j<6;j++)ring(.24+j*.47,.24+(j+1)*.47,.19-j*.014,.176-j*.014,j%2?roof:post);
    }else{
      m.cyl(x,y,z+.2,z+3.21,.145,.095,post,M.plank,8);
      if(kind==='crown'||kind==='onion')ring(.33,1.48,.22,.12,roof);
    }
    ring(-.08,.4,.29,.18,'#807468');
    ring(2.98,3.25,.15,.26,post);ring(3.25,3.36,.31,.28,brass);
    ring(3.36,4.05,.25,.31,'#534c46');
    ring(4.05,4.16,.37,.39,post);
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4,c=Math.cos(a),s=Math.sin(a);
      m.stem([x+c*.255,y+s*.255,z+3.35],[x+c*.32,y+s*.32,z+4.06],.023,.026,post,M.metal,5);
    }
    let top;
    if(kind==='eave'){
      ring(4.15,4.24,.56,.51,brass,4);ring(4.24,4.39,.51,.3,roof,4);
      ring(4.39,4.78,.3,.06,roof,4);top=4.78;
    }else if(kind==='crown'){
      ring(4.16,4.5,.43,.16,roof);ring(4.5,4.69,.16,.22,brass);
      ring(4.69,5.28,.22,.012,roof);top=5.28;
    }else if(kind==='onion'){
      ring(4.16,4.36,.39,.46,roof);ring(4.36,4.62,.46,.31,roof);
      ring(4.62,4.82,.31,.095,roof);ring(4.82,5.04,.095,.026,brass);top=5.04;
    }else if(kind==='leaf'){
      for(let i=0;i<8;i++){
        const t=i*Math.PI/4,p=(a,r,h)=>[x+Math.cos(a)*r,y+Math.sin(a)*r,z+h];
        const a=p(t,.45,4.12),b=p(t+.7854,.45,4.12),tip=p(t+.3927,.56,4.02),cap=p(t,0,4.66);
        m.tri(a,b,cap,i%2?roof:shade(roof,1.13),M.metal);m.tri(a,tip,b,roof,M.metal);
      }
      top=4.66;
    }else{
      ring(4.15,4.24,.45,.43,roof);ring(4.24,4.4,.35,.29,post);
      ring(4.4,4.52,.29,.09,roof);top=4.52;
    }
    m.ball(x,y,z+top,.072,.12,brass,M.metal,3,6);
  }
  function landmarkDetails(m, id, o) {
    const x = LMK.u, y = LMK.v, z = hAt(id, x, y), wood = '#93795b', pale = '#d6c9ae';
    m.pk(PK.lmk);
    // 露天工坊后场的晾晒棚，避开正门和本地动物的活动带。
    const dye={meadow:'#a77542',lake:'#368781',sea:'#4d819b',beach:'#cc8159',undergrove:'#726288',cave:'#946856',desert:'#b65240'};
    if(dye[id]){
      const yy=y+(id==='desert'?0:-3.4),w=id==='desert'?4.5:3.9,hh=10.7;
      for(const side of [-1,1]){
        const xx=x+side*w;
        for(const end of [-1,1]){
          const v=yy+end*1.8;
          m.cyl(xx,v,hAt(id,xx,v)-.12,z+hh+.24,.13,.095,'#76533d',M.plank,7);
          m.ball(xx,v,z+hh+.31,.14,.2,'#c59653',M.metal,3,7);
          m.stem([xx,v,z+hh-1.2],[xx-side*.87,v,z+hh],.06,.06,wood,M.plank,5);
        }
        m.stem([xx,yy-1.8,z+hh],[xx,yy+1.8,z+hh],.09,.09,wood,M.plank,6);
      }
      shelter(m,id,x,yy,z+hh,w,dye[id]);
    }
    if (id === 'jungle') {
      for (let i = 0; i < 4; i++) {
        const xx = x - 4.2, yy = y - 2 + i * 1.2;
        m.cyl(xx, yy, z, z + 1.3, 0.48, 0.52, '#a98c66', M.plank, 10);
        for (const zz of [z + 0.25, z + 1.05]) m.cyl(xx, yy, zz, zz + 0.1, 0.54, 0.54, '#7b8173', M.metal, 10, false);
      }
      for (let i = 0; i < 5; i++) under(m, o, 'bigleaf', x + 4.4, y - 3.5 + i, hAt(id, x + 4.4, y - 3.5 + i), i + 950);
    } else if (id === 'lake') {
      // 育苗池旁伸进水里的工作栈桥，末端敞开，方便看鱼和下水。
      const xx = 17.6, z0 = Math.max(hAt(id, xx, 31), 0.85);
      for (let j = 0; j < 11; j++) m.box(xx - 1.2, 25 + j * 0.58, z0 - 0.18, xx + 1.2, 25.52 + j * 0.58, z0, j % 2 ? '#ad9674' : '#b6a07d', M.plank);
      for (const yy of [25.2, 28.1, 31]) for (const sg of [-1, 1]) m.stem([xx + sg * 1.03, yy, hAt(id, xx + sg * 1.03, yy) - 0.3], [xx + sg * 1.03, yy, z0 + 0.38], 0.12, 0.1, wood, M.plank, 7);
    } else if (id === 'academy') {
      for (let i = 0; i < 3; i++) {
        const xx = x - 5.5 - i * 1.3, yy = y + 1, zz = hAt(id, xx, yy);
        m.cyl(xx, yy, zz, zz + 0.75, 0.44, 0.55, '#b79b7b', M.stone, 9);
        canopy(m, xx, yy, zz + 1.1, 0.6, 0.8, ['#859c79', '#9caf8a'], 8, 1000 + i);
        m.box(xx - 0.22, yy + 0.65, zz + 0.6, xx + 0.22, yy + 0.75, zz + 1.1, '#d4c5a5', M.plank);
      }
    } else if (id === 'cave') {
      m.ball(x + 2.72, y, z + 0.55, 0.22, 0.32, '#d5a66f', M.glow, 4, 8);
      m.box(x + 3.4, y + 2.4, z + 0.8, x + 5.5, y + 3.4, z + 1, wood, M.plank);
      for (const xx of [x + 3.6, x + 5.3]) m.box(xx - 0.08, y + 2.7, z, xx + 0.08, y + 3.1, z + 0.8, '#7c6751', M.plank);
    }
    m.pk(0);
  }
  function scenery(m, id, o) {
    const inside = (u,v,pad=0) => { const du=u-C0[0],dv=v-C0[1]; return Math.hypot(du,dv)<coastRadius(Math.atan2(dv,du),id)-pad; };
    const b = B[id], h = (x, y) => hAt(id, x, y), sw0 = m.sway;
    // 后景有成组的岩层，近景留林间空地；不是均匀洒满小石块。
    const rocky = ['mountain', 'cave', 'snow', 'antarctic', 'desert'].includes(id);
    for (const [i, p] of [[0, [11, 15]], [1, [39, 16]], [2, [15, 36]], [3, [29, 8]]]) rockGroup(m, id, p[0], p[1], rocky ? 2.4 + i * 0.3 : 1.4, 270 + i, o.snowy);
    if (['forest', 'jungle', 'undergrove'].includes(id)) {
      for (const [x, y, a] of [[12, 29, 0.3], [35, 13, -0.5]]) {
        const z = h(x, y) + 0.5;
        m.stem([x - Math.cos(a) * 2.2, y - Math.sin(a) * 2.2, z], [x + Math.cos(a) * 2.2, y + Math.sin(a) * 2.2, z + 0.3], 0.46, 0.35, '#78674d', M.bark, 9);
        for (let i = 0; i < 4; i++) under(m, o, 'mush', x - 1.5 + i, y + 0.25, z + 0.2, 210 + i);
      }
    }
    if (id === 'cave' || id === 'undergrove') {
      for (let i = 0; i < 11; i++) {
        const a = Math.PI + i * Math.PI / 12, r = 19 + H(i, 203) * 2, x = 24 + Math.cos(a) * r, y = 24 + Math.sin(a) * r, z = h(x, y), ht = 6 + H(i, 201) * 12;
        const width = 1.4 + H(i, 202), rings = [[0, 1], [0.18, 0.82], [0.47, 0.5], [0.77, 0.25], [1, 0.035]], sides = 9;
        const p = (ring, j) => { const [t, rr] = rings[ring], aa = j * Math.PI * 2 / sides, f = 0.8 + H(i + 500, j % sides) * 0.4; return [x + Math.cos(aa) * width * rr * f + Math.sin(t * 2) * 0.65, y + Math.sin(aa) * width * rr * f, z + t * ht]; };
        for (let q = 0; q < rings.length - 1; q++) for (let j = 0; j < sides; j++) m.quad(p(q, j), p(q, j + 1), p(q + 1, j + 1), p(q + 1, j), mix('#817d72', '#b6b0a0', q * 0.08), ROCK);
        m.blob(x - 0.6, y + 0.5, z + 0.7, width * 0.7, 1.4, '#9c9687', ROCK, i + 520, 4, 7);
        if (i % 2 === 0) for (let j = 0; j < 3; j++) m.cyl(x + 1.5 + j * 0.3, y + 0.7, z, z + 1.1 + j * 0.6, 0.28, 0, ['#a6c8c1', '#a3b5ce', '#c4b6d0'][j], M.glass, 6);
      }
    }
    if (id === 'snow' || id === 'antarctic') {
      // 远端冰架按同一条脊线生成相接的蓝冰断面，顶部留被风侵蚀的雪檐。
      for(let i=0;i<18;i++){
        const a=3.72+i*.135,x=24+18*Math.cos(a),y=24+18*Math.sin(a),z=h(x,y);
        const ht=6+5*Math.sin(i*.64)**2+H(i,762)*5,r=1.7+H(i,763)*.65;
        const tip=[x+.65*Math.cos(a),y+.65*Math.sin(a),z+ht];
        m.stem([x,y,z-1],tip,r,r*.78,i%2?'#87b7cb':'#9dc8d8',ROCK,7);
        m.cyl(tip[0],tip[1],tip[2]-.4,tip[2]+.58,r*.84,r*.65,'#e9f5fc',M.snow,7);
        for(let j=-1;j<=1;j++){
          const b=a+Math.PI+j*.4,xx=tip[0]+Math.cos(b)*r*.71,yy=tip[1]+Math.sin(b)*r*.71;
          m.cyl(xx,yy,tip[2]-1.2-H(i,j+765)*2,tip[2],.015,.18,'#cdeaf5',M.glass,5);
        }
      }
      for (let i = 0; i < 6; i++) {
        const x = 11 + i * 4.7, y = 10 + Math.sin(i * 1.6) * 3, z = h(x, y), hh = 3 + H(i, 221) * 5;
        m.blob(x, y, z + 0.3, 2.5, hh, '#c2d8e5', ROCK, 220 + i, 3, 6);
        m.blob(x, y, z + hh * 0.7, 1.9, hh * 0.25, '#edf3f5', M.snow, 230 + i, 3, 6);
      }
    }
    // 水边长芦苇，水里长水草；颜色和深浅沿真正的岸线变化。
    if (b.wl != null && !b.ice) for (let i = 0; i < 220; i++) {
      const x = 24 + (H(i, 211) - 0.5) * 48, y = 24 + (H(i, 212) - 0.5) * 48, z = h(x, y), depth = b.wl - z;
      if (!inside(x, y, 2) || (b.wet && !b.wet(x, y)) || trailAt(x, y).d < 2 || Math.hypot(x - LMK.u, y - LMK.v) < 7) continue;
      if (depth > -0.25 && depth < 0.65 && ['lake', 'jungle', 'desert'].includes(id)) under(m, o, 'reed', x, y, z, i + 600);
      else if (depth > 0.45 && i % 3 === 0) {
        m.sway = 0.3;
        for (let j = 0; j < 3; j++) m.leaf([x + j * 0.12, y, z + 0.2], H(i, j) * 6.28, 0.22, Math.min(1.2, depth * 0.75), '#719686', 0.3);
        m.sway = sw0;
      } else if (depth > -0.4 && depth < 0.25 && i % 4 === 0) m.blob(x, y, z, 0.25 + H(i, 216) * 0.3, 0.15, '#b6b3a2', ROCK, i, 3, 6);
    }
    // 小路两侧各自成片，近景颜色按生态区变化，主路和观察空地留白。
    const ice=o.snowy, crystal=id==='cave'||id==='undergrove'||id==='academy';
    const coast=id==='sea'||id==='beach', gold=id==='savanna'||id==='farm'||id==='desert';
    const hues=ice?['#9bc5dc','#c2e3ef','#effaff']:crystal?['#a78cda','#7acbbe','#d1b6ed']:
      coast?['#f6d5b2','#efa992','#fff4da']:gold?['#f7bb61','#ffda87','#cf8654']:
      id==='jungle'?['#e77453','#f6a45d','#efbe52']:['#e9b6cf','#fff6d0','#afa4e2'];
    for(let n=0;n<28;n++){
      const x=(n%2?28.5:18.3)+(H(n,381)-.5)*4, y=36.5+H(n,382)*7;
      if(!inside(x,y,1.3)||trailAt(x,y).d<2.2||h(x,y)<(b.wl??-99)+.15)continue;
      for(let j=0;j<4;j++){
        const a=H(n,j+383)*6.283,u=x+.7*Math.cos(a),v=y+.7*Math.sin(a),z=h(u,v),c=hues[(j+n)%3];
        if(ice||crystal){
          const ht=(ice?.34:.75)*(.4+H(n,j+402)),r=.07+.09*H(n,j+404);
          m.stem([u,v,z-.12],[u+.12*Math.cos(a),v+.12*Math.sin(a),z+ht],r,.01,c,ice?M.snow:M.glass,5);
        }else if(coast){
          for(let k=-2;k<=2;k++)m.leaf([u,v,z+.04],a+k*.31,.12,.17,k%2?c:'#ffedcf',.32);
        }else{
          const top=z+.35+H(n,j+377)*.64;
          m.stem([u,v,z-.09],[u,v,top],.022,.012,gold?'#ac8849':'#5b8052',M.leaf,3);
          for(let k=0;k<3;k++)m.leaf([u,v,z+.13],a+k*2.1,.58,.37,gold?'#cbac62':'#759852',.27);
          if(gold)m.stem([u,v,top-.19],[u+.09*Math.cos(a),v+.09*Math.sin(a),top+.16],.09,.018,c,M.grass,5);
          else for(let k=0;k<5;k++)m.leaf([u,v,top],a+k*1.257,.29,.16,c,.46);
        }
      }
    }
    workyard(m, id, o);
    landmarkDetails(m, id, o);
  }
  const RUIN = { lake: [22, 20], beach: [26, 5], sea: [10, 10] };
  function waterPlant(m, x, y, z, height, sd, marine) {
    const sw0 = m.sway; m.sway = 0.32;
    for (let j = 0; j < 4; j++) {
      const a = H(sd, j) * Math.PI * 2, hh = height * (0.6 + H(sd, j + 10) * 0.4);
      let p = [x + Math.cos(a) * 0.15, y + Math.sin(a) * 0.15, z];
      for (let k = 1; k <= 4; k++) {
        const t = k / 4, q = [x + Math.cos(a) * Math.sin(t * 1.9) * hh * 0.13, y + Math.sin(a) * Math.sin(t * 2.1) * hh * 0.13, z + hh * t];
        m.stem(p, q, 0.026, 0.018, '#738d79', M.leaf, 3);
        m.leaf(q, a + (k % 2 ? 0.65 : -0.65), 0.8, 0.35 + hh * 0.06, marine ? ['#7e9b87', '#8ba595', '#819a73'][j % 3] : '#809b70', 0.3);
        p = q;
      }
    }
    m.sway = sw0;
  }
  function reef(m, x, y, z, sd, scale) {
    const col = ['#c79991', '#b4a1b8', '#c5b487', '#8daea5'][sd % 4];
    if (sd % 3 === 0) {
      // 圆润的脑珊瑚，表面短小隆起沿弧面排列。
      m.ball(x, y, z + 0.45 * scale, scale * 0.65, scale * 0.9, col, M.flat, 5, 10, 0.04, sd);
      for (let j = 0; j < 13; j++) { const a = j * 2.4, r = scale * (0.15 + H(sd, j) * 0.4); m.ball(x + Math.cos(a) * r, y + Math.sin(a) * r, z + scale * (0.45 + 0.9 * Math.sqrt(1 - (r / (scale * 0.65)) ** 2)), scale * 0.09, scale * 0.12, shade(col, 1.06), M.flat, 3, 5); }
    } else if (sd % 3 === 1) {
      for (let j = 0; j < 5; j++) {
        const a = j * 1.4, end = [x + Math.cos(a) * scale * 0.48, y + Math.sin(a) * scale * 0.48, z + scale * (0.8 + H(sd, j) * 0.7)];
        m.stem([x, y, z], end, scale * 0.12, scale * 0.065, col, M.flat, 6);
        for (const sg of [-1, 1]) m.stem(end, [end[0] + Math.cos(a + sg) * scale * 0.32, end[1] + Math.sin(a + sg) * scale * 0.32, end[2] + scale * 0.45], scale * 0.065, scale * 0.025, shade(col, 1.06), M.flat, 5);
      }
    } else {
      for (let j = 0; j < 4; j++) {
        const a = j * 1.7, r = scale * (0.25 + j * 0.1), xx = x + Math.cos(a) * r * 0.4, yy = y + Math.sin(a) * r * 0.4;
        m.cyl(xx, yy, z + j * scale * 0.22, z + j * scale * 0.22 + 0.14, r, r * 1.08, shade(col, 0.94 + j * 0.04), M.flat, 12);
      }
    }
  }
  function underwater(m, id) {
    const inside = (u,v,pad=0) => { const du=u-C0[0],dv=v-C0[1]; return Math.hypot(du,dv)<coastRadius(Math.atan2(dv,du),id)-pad; };
    const center = RUIN[id]; if (!center) return;
    const b = B[id], [cx, cy] = center, h = (x, y) => hAt(id, x, y), marine = id !== 'lake';
    // 无屋顶的旧庭院：完整的入口、断柱、残墙和沿地势散开的铺石，留出可游的中央通道。
    const stone = marine ? '#a7b5aa' : '#aaa994', pale = marine ? '#bcc6b7' : '#c3bda5';
    for (let ix = -2; ix <= 2; ix++) for (let iy = -2; iy <= 2; iy++) {
      const x = cx + ix * 1.05, y = cy + iy * 1.05, z = h(x, y);
      if (!inside(x, y, 1) || b.wl - z < 1.4 || H(ix + 30, iy + 50) < 0.18) continue;
      m.box(x - 0.46, y - 0.46, z - 0.07, x + 0.46, y + 0.46, z + 0.09, ix % 2 ? stone : pale, M.stone);
      if ((ix + iy) % 3 === 0) m.ball(x + 0.27, y + 0.28, z + 0.11, 0.2, 0.08, '#87977e', M.moss, 3, 6);
    }
    for (let j = 0; j < 8; j++) {
      if (j === 2 || j === 6) continue; // 前后两个入口正中不立柱，可从拱门一直游过庭院。
      const a = j * Math.PI / 4, x = cx + Math.cos(a) * 3.1, y = cy + Math.sin(a) * 3.1, z = h(x, y), height = Math.min(5.4, b.wl - z - 0.7) * (j % 3 ? 0.85 : 0.52);
      if (!inside(x, y, 1) || height < 1) continue;
      m.box(x - 0.56, y - 0.56, z - 0.08, x + 0.56, y + 0.56, z + 0.25, stone, M.stone);
      m.cyl(x, y, z + 0.25, z + height, 0.34, 0.29, pale, M.stone, 10);
      m.cyl(x, y, z + height, z + height + 0.25, 0.46, 0.42, stone, M.stone, 8);
      waterPlant(m, x - 0.6, y + 0.1, h(x - 0.6, y + 0.1), Math.min(2.8, height), 1100 + j, marine);
      if (j % 2 === 0) m.blob(x + 0.9, y + 0.5, h(x + 0.9, y + 0.5) + 0.2, 0.55, 0.4, stone, ROCK, 1110 + j, 3, 7);
    }
    const ax = cx, ay = cy + 2.3, az = Math.max(h(ax - 1.65, ay), h(ax + 1.65, ay)), ah = Math.min(5.6, b.wl - az - 0.5);
    if (ah > 3) {
      for (const sg of [-1, 1]) m.box(ax + sg * 1.65 - 0.27, ay - 0.28, h(ax + sg * 1.65, ay), ax + sg * 1.65 + 0.27, ay + 0.28, az + ah - 0.65, pale, M.stone);
      for (let j = 0; j < 9; j++) { const a = j * Math.PI / 8, x = ax + Math.cos(a) * 1.65, z = az + ah - 0.65 + Math.sin(a) * 0.65; m.box(x - 0.3, ay - 0.32, z - 0.23, x + 0.3, ay + 0.32, z + 0.23, j % 2 ? stone : pale, M.stone); }
    }
    // 泥沙、水草、贝床和礁石成小群落分布，中央遗迹和岸边的游路留空。
    for (let i = 0; i < 160; i++) {
      const group = Math.floor(i / 5), gx = 24 + (H(group, 1201) - 0.5) * 46, gy = 24 + (H(group, 1202) - 0.5) * 46;
      const x = gx + (H(i, 1203) - 0.5) * 4, y = gy + (H(i, 1204) - 0.5) * 4, z = h(x, y), depth = b.wl - z;
      if (!inside(x, y, 1.3) || depth < 0.8 || Math.hypot(x - cx, y - cy) < 3.8) continue;
      if (i % 3 === 0) waterPlant(m, x, y, z, Math.min(depth * 0.7, 2.4 + H(i, 1210) * 1.9), i + 1200, marine);
      else if (marine && i % 3 === 1) reef(m, x, y, z, i, Math.min(1.0, depth * 0.4));
      else {
        m.blob(x, y, z + 0.08, 0.5 + H(i, 1211) * 0.6, 0.25, '#939e91', ROCK, i, 3, 7);
        for (let j = 0; j < 4; j++) m.ball(x + (H(i, j) - 0.5) * 0.9, y + (H(j, i) - 0.5) * 0.9, z + 0.3, 0.1, 0.13, j % 2 ? '#cec8b3' : '#9e91a0', M.flat, 3, 5);
      }
    }
  }
  /* 水面裁到地形三角形的水线，不让整块方格水片铺上岸。 */
  function waterTri(m, points, level, color, mat) {
    const clipped = [];
    for (let i = 0; i < points.length; i++) {
      const a = points[i], b = points[(i + 1) % points.length], ain = a[2] < level, bin = b[2] < level;
      if (ain) clipped.push([a[0], a[1], level]);
      if (ain !== bin) { const t = (level - a[2]) / (b[2] - a[2]); clipped.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, level]); }
    }
    for (let i = 1; i + 1 < clipped.length; i++) m.tri(clipped[0], clipped[i], clipped[i + 1], color, mat);
  }
  function edgeClip(points, h, inside) {
    const out = [];
    for (let i = 0; i < points.length; i++) {
      const a = points[i], b = points[(i + 1) % points.length], ain = inside(a[0], a[1]), bin = inside(b[0], b[1]);
      if (ain) out.push(a);
      if (ain !== bin) {
        let lo = 0, hi = 1;
        for (let k = 0; k < 10; k++) { const t = (lo + hi) / 2; if (inside(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t) === ain) lo = t; else hi = t; }
        const t = (lo + hi) / 2, x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t;
        out.push([x, y, h(x, y)]);
      }
    }
    return out;
  }
  /* ---------- 整块地 ---------- */
  // 石板按地面三角形实际高度铺设；两侧的碎石、草尖和落叶不占据行走空间。
  function trailGarden(m,id,o,h) {
    const coast=['sea','beach'].includes(id), sand=coast||id==='desert', mineral=id==='cave'||id==='undergrove';
    const stones=o.snowy?['#adc8d8','#c2d9e6','#d8e5ea']:sand?['#c69e77','#e4c696','#d5b589']:
      mineral?['#78787a','#958d91','#a19d97']:['#ada18c','#c6b59b','#b7aea0'];
    const floor=(x,y)=>meshFloor(x,y,h);
    const slab=(x,y,rx,ry,angle,seed,col)=>{
      const p=[],q=[],cs=Math.cos(angle),sn=Math.sin(angle);
      for(let i=0;i<7;i++){
        const a=i*.8976+.16*H(seed,i),s=.84+.18*H(seed,i+8),u=rx*Math.cos(a)*s,v=ry*Math.sin(a)*s;
        const xx=x+u*cs-v*sn,yy=y+v*cs+u*sn,z=floor(xx,yy);
        p.push([xx,yy,z+.055]);q.push([xx+u*cs*.09-v*sn*.09,yy+v*cs*.09+u*sn*.09,z-.018]);
      }
      const edge=shade(col,.78),c=[x,y,floor(x,y)+.069];
      for(let i=0;i<7;i++){
        const j=(i+1)%7;
        m.tri(c,p[i],p[j],col,M.stone);m.quad(p[i],q[i],q[j],p[j],edge,M.stone);
      }
    };
    for(let j=1;j<TRAIL.length;j++){
      const a=TRAIL[j-1],b=TRAIL[j],dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy),n=Math.ceil(len/.76),angle=Math.atan2(dy,dx);
      for(let i=0;i<n;i++){
        const seed=i+j*110+LIST.indexOf(id)*311,t=(i+.45)/n;
        for(let k=-1;k<=1;k++){
          const w=k*.64+.13*(H(seed,k)-.5),l=k*.1,x=a[0]+dx*t+(l*dx-w*dy)/len,y=a[1]+dy*t+(l*dy+w*dx)/len;
          if(k&&H(seed,k+15)<.19)continue;
          slab(x,y,.29+.1*H(seed,k+11),.28+.08*H(seed,k+24),angle+.32*H(seed,k),seed+k,stones[(seed+k)%3]);
        }
      }
    }
    const grass=o.dry?['#bd9754','#dbba68','#afb05b']:mineral?['#568373','#779876','#b5bc75']:
      o.season==='autumn'?['#969550','#bca55a','#d29850']:['#598549','#87a958','#abc762'];
    if(!o.snowy&&id!=='cave'){
      // 高树下方的灌丛收在路径转折及工坊边界，给动物留出可辨识的轮廓。
      for(const [cx,cy] of [[13,31],[16,27],[23,24],[12,38],[32,39],[38,32],[35,22],[26,19]]){
        for(let k=0;k<3;k++){
          const u=cx+(k-1)*1.08,v=cy+H(cx,k)*.9,z=h(u,v);
          if(z<(B[id].wl??-99)+.4||!inside(u,v,2,id))continue;
          const r=(k===1?1.26:.84)*(sand?.62:1),ht=r*(id==='jungle'?1.55:1.14);
          canopy(m,u,v,z+ht*.38,r,ht,[mix(grass[k],'#375f46',sand?.24:.4)],8,cx*31+k);
          if(sand||o.dry)continue;
          for(let j=0;j<4;j++){
            const a=H(j+k,cx)*6.28;
            m.ball(u+Math.cos(a)*r*.72,v+Math.sin(a)*r*.72,z+ht*1.28,.084,.11,o.season==='autumn'?'#c5704d':'#f8d7c2',M.flat,3,5);
          }
        }
      }
    }
    for(let i=0;i<510;i++){
      const x=12+H(i,711)*25,y=21+H(i,712)*24,d=trailAt(x,y).d;
      if(id==='meadow'&&Math.abs(x-LMK.u)<5.6&&Math.abs(y-LMK.v)<5.2)continue;
      if(d<1.1||Math.hypot(x-30,y-28)<5.5||!inside(x,y,1,id)||h(x,y)<(B[id].wl??-99)+.22)continue;
      if(d>2.8&&vn(x*.48,y*.48,51)<.44)continue;
      const color=grass[i%3],size=.32+H(i,710)*.52;
      if(o.snowy||sand||id==='cave'||i%6===0){
        for(let k=0;k<3;k++){
          const u=x+H(i,k+6)*.55,v=y+H(i,k+12)*.56,r=.026+H(i,k+19)*.084;
          const z=floor(u,v)+.027;
          m.tri([u-r,v,z],[u+r,v-r*.4,z],[u,v+r*.9,z+.03],stones[(i+k)%3],M.stone);
        }
        if(o.snowy||id==='cave'||sand&&i%4)continue;
      }
      const sw=m.sway;m.sway=.23;
      for(let j=0;j<8;j++){
        const a=j*2.4+i,cs=Math.cos(a),sn=Math.sin(a),u=x+cs*.31,v=y+sn*.31,z=floor(u,v)-.04;
        const tip=[u+cs*.21,v+sn*.21,z+size*(.5+H(i,j+74)*.7)];
        const p=[u-sn*.05,v+cs*.05,z],q=[u+sn*.05,v-cs*.05,z];
        m.tri(p,q,tip,j%3?color:grass[(i+1)%3],M.grass);
        m.tri(q,p,tip,color,M.grass);
      }
      m.sway=sw;
    }
  }
  function build(id, o = {}) {
    const inside = (u,v,pad=0) => { const du=u-C0[0],dv=v-C0[1]; return Math.hypot(du,dv)<coastRadius(Math.atan2(dv,du),id)-pad; };
    if (!B[id]) id = 'forest';
    const b = B[id], m = new Mesh(), STEP = 1.0, temperate = ['forest', 'meadow', 'farm', 'lake', 'mountain', 'academy'].includes(id);
    const snowy = !!b.snowy || !!(o.snow && temperate), leaf = (o.season === 'autumn' && temperate && !snowy) ? ['#b99364', '#bd8262', '#c7ad72', '#929775'] : ['#729266', '#89a576', '#a1b789', '#68895f'];
    const oo = { season: temperate ? o.season : 'summer', snow: snowy, leaf, snowy, dry: id === 'savanna' || id === 'desert' };
    const samples=new Map(), surfaces=new Map();
    const h = (u, v) => {
      if(!Number.isInteger(u)||!Number.isInteger(v))return hAt(id,u,v);
      const key=u*128+v;
      if(!samples.has(key))samples.set(key,hAt(id,u,v));
      return samples.get(key);
    }, col = (u, v, z) => {
      if (snowy || (b.snowAbove && z > b.snowAbove)) return mix('#dde7ed', '#f2f5f4', vn(u * 0.16, v * 0.16, 77));
      if (b.snowAbove && z > b.snowAbove - 3) return mix('#829075','#c1bfb2',sm((z+3-b.snowAbove)/3));
      // 大块渐变的草色和泥土，避免每格一种颜色的棋盘。
      const values=vn(u*.19,v*.19,63)*.66+vn(u*.51,v*.51,77)*.34;
      if(id==='cave')return mix('#5c5660','#aa8c76',sm(values));
      if(id==='undergrove')return mix('#304350','#74977d',sm(values));
      if(id==='desert')return mix('#cd8b59','#f0d198',sm(values*.64+.18+.16*Math.sin(.9*u+.37*v+2*values)));
      const c=mix(b.top[1],b.top[2],values),arid=['beach','sea','desert'].includes(id);
      const sunlit=arid?'#f4d79c':oo.dry?'#eac075':oo.season==='autumn'?'#eab968':'#bed379';
      const low=arid?'#b99472':oo.dry?'#a6844d':b.dark?'#34493f':'#476e4e';
      return mix(c,mix(low,sunlit,sm(values)),.52);
    };
    function surface(p){
      const [x,y,z]=p,key=x*128+y,integer=Number.isInteger(x)&&Number.isInteger(y);
      if(integer&&surfaces.has(key))return surfaces.get(key);
      const dx=(h(x+.15,y)-h(x-.15,y))/.3,dy=(h(x,y+.15)-h(x,y-.15))/.3;
      const n=[-dx*1.155/2.83,-dy*1.155/2.83,1],len=Math.hypot(...n);
      const distance=Math.min(trailAt(x,y).d,Math.hypot(x-LMK.u,y-LMK.v)-4.3);
      const blend=1-sm(Math.max(0,Math.min(1,(distance-.56+vn(x*.7,y*.7,9)*.53)/1.65)));
      const road=mix(b.soil,'#e0c496',.38+.34*vn(x*.57,y*.57,38));
      const rock=sm(Math.min(1,Math.max(0,(Math.hypot(dx,dy)-.64)/1.35)));
      let tone=mix(col(x,y,z),'#969487',rock);
      // 同一个岸线顶点按水深只着色一次，避免水边、雪地出现方格色块。
      if(b.wl!=null && !snowy){
        const shore=sm(Math.max(0,Math.min(1,(b.wl+.68-z)/.77)));
        const depth=sm(Math.max(0,Math.min(1,(b.wl-z)/3)));
        tone=mix(tone,mix(mix(b.soil,'#dcd5b9',.62),'#5c9694',depth),shore);
      }
      const path=snowy?mix('#97b8cd','#dae7ee',vn(x*.49,y*.61,79)):road;
      const vertex={normal:n.map(v=>v/len),color:mix(tone,path,blend)};
      if(integer)surfaces.set(key,vertex);
      return vertex;
    }
    // 地面：一格一格（四个角的高度各不相同，起伏是连续的），边上一圈往下收成岩石的根
    for (let u = C0[0] - RAD - 4; u < C0[0] + RAD + 4; u += STEP) for (let v = C0[1] - RAD - 4; v < C0[1] + RAD + 4; v += STEP) { const cu = u + STEP / 2, cv = v + STEP / 2; if (!inside(cu, cv, -STEP)) continue;
      const z00 = h(u, v), z10 = h(u + STEP, v), z11 = h(u + STEP, v + STEP), z01 = h(u, v + STEP), zc = (z00 + z10 + z11 + z01) / 4, slope = Math.max(Math.abs(z00 - z11), Math.abs(z10 - z01));
      // 陆地沿小径连续着色，不在格子中心切换材质，避免草地突然切成方形。
      const shore = b.wl != null && zc < b.wl + 0.35;

      const mt = snowy || (b.snowAbove && zc > b.snowAbove) ? M.snow : slope > 2.6 ? ROCK :
        id==='desert'||id==='beach'||id==='sea'||id==='cave'||shore ? M.soil : M.grass;
      const points = edgeClip([[u, v, z00], [u + STEP, v, z10], [u + STEP, v + STEP, z11], [u, v + STEP, z01]], h, inside);
      for (let j = 1; j + 1 < points.length; j++) {
        const verts=[points[0],points[j],points[j+1]];
        const samples=verts.map(surface);
        const colors=samples.map(s=>s.color);
        const normals=samples.map(s=>s.normal);
        m.triN(...verts,...normals,...colors,mt);
      }
      if (b.wl != null && Math.min(z00, z10, z11, z01) < b.wl && (!b.wet || b.wet(cu, cv))) {
        const wc = b.ice ? '#c9dfe8' : mix('#8ab5ad', '#578e9c', Math.min(1, Math.max(0, b.wl - zc) / 2.8)), wm = b.ice ? M.pice : M.lake;
        for (let j = 1; j + 1 < points.length; j++) waterTri(m, [points[0], points[j], points[j + 1]], b.wl, wc, wm);
      } }
    const NR = 144; for (let k = 0; k < NR; k++) { const t0 = (k / NR) * 6.2832, t1 = ((k + 1) / NR) * 6.2832, r0 = coastRadius(t0,id), r1 = coastRadius(t1,id), P = (t, r, z) => [C0[0] + Math.cos(t) * r, C0[1] + Math.sin(t) * r, z], e0 = h(...P(t0, r0, 0).slice(0, 2)), e1 = h(...P(t1, r1, 0).slice(0, 2));
      const rings = [[1, 0], [0.98, -4], [0.92, -11], [0.78, -20], [0.52, -32], [0.14, -44]]; for (let i = 0; i + 1 < rings.length; i++) { const [a, za] = rings[i], [bb, zb] = rings[i + 1]; m.quad(P(t0, r0 * a, e0 + za), P(t1, r1 * a, e1 + za), P(t1, r1 * bb, e1 + zb), P(t0, r0 * bb, e0 + zb), mix(b.soil, '#aaa69a', 0.25 + vn(k * 0.15, i * 0.7, 2) * 0.3), ROCK); }
      if (b.wl != null && e0 < b.wl && e1 < b.wl && (!b.wet || b.wet(...P((t0 + t1) / 2, (r0 + r1) / 2, 0).slice(0, 2)))) m.quad(P(t0, r0, e0), P(t1, r1, e1), P(t1, r1, b.wl), P(t0, r0, b.wl), '#82a9af', b.ice ? M.pice : M.flat);
      if (k % 7 === 0 && !snowy && !b.dark && !['desert', 'beach', 'sea'].includes(id)) {
        const sw0 = m.sway; m.sway = 0.35; let p = P(t0, r0 * 0.995, e0 - 0.2);
        for (let j = 0; j < 5; j++) { const q = [p[0] + Math.cos(t0) * 0.07 + Math.sin(j + k) * 0.08, p[1] + Math.sin(t0) * 0.07, p[2] - 0.8 - H(k, j) * 0.45]; m.stem(p, q, 0.035, 0.025, '#718369', M.leaf, 3); m.leaf(q, t0 + (j % 2 ? 0.7 : -0.7), -0.4, 0.48, '#829a71', 0.35); p = q; }
        m.sway = sw0;
      } } // 岩根边上垂下来的草藤
    // 门 + 一条小路
    const gz = h(GATE.u, GATE.v - 1.5); doorFrame(m, GATE.u, GATE.v, gz, PK.gate);
    trailGarden(m,id,oo,h);
    for (const [i,[x, y]] of LAMPS.entries()) {
      m.pk(PK.lamp+i);
      lamp(m,id,x,y,h(x,y));
      m.pk(0);
    }
    // 地标
    const lz = h(LMK.u, LMK.v); landmark(m, Object.assign({ z0: lz }, oo), id, b.lmk);
    // 草木：按密度撒，不长在路上、门口、地标边上、水里
    const okAt = (u, v, pad) => !(u>16-pad && u<24+pad && v>29-pad && v<36+pad) && inside(u, v, 2 + Math.max(0, pad * 0.3)) && trailAt(u, v).d > pad + 1.5 && Math.hypot(u - GATE.u, v - GATE.v + 2) > pad + 3 && Math.hypot(u - LMK.u, v - LMK.v) > pad + 7 && !(b.wl != null && h(u, v) < b.wl + 0.25);
    // 原来的种树循环误放在单行注释后面，整片风景从未真正种过树。
    // 成群的高树与幼树间留空地；最多 36 棵，避免重新生成碰撞时暴涨。
    const nT = Math.min(id === 'jungle' || id === 'forest' ? 32 : id === 'lake' ? 34 : 36, Math.round(Math.PI * RAD * RAD * b.dens)), planted = [];
    woods.set(id,planted);
    for (let i = 0; i < nT * 22 && planted.length < nT; i++) {
      const group = i % 7, a = group * 0.89 + 0.15, radius = 14 + H(group, 49) * 6;
      const u = 24 + Math.cos(a) * radius + (H(i, 51) - 0.5) * 14, v = 24 + Math.sin(a) * radius + (H(i, 52) - 0.5) * 14;
      if (!okAt(u, v, 1.9) || Math.hypot(u - LMK.u, v - LMK.v) < 11.5 || planted.some((p) => Math.hypot(p[0] - u, p[1] - v) < 2.8)) continue;
      const r = H(i, 53); let acc = 0, sp = b.trees[0][0];
      for (const [s, w] of b.trees) { acc += w; if (r <= acc) { sp = s; break; } }
      if (id === 'desert') sp = Math.hypot(u - 15, v - 18) < 7 ? 'palm' : 'cactus';
      const height = (planted.length % 4 === 0 ? 6 : 9) + H(i, 54) * 7;
      m.pk(PK.tree+planted.length);
      // 路边幼树给行人和灯笼留出视线，树干位置与拾取编号保持原样。
      const clearance=Math.min(trailAt(u,v).d-1.6,...LAMPS.map(([x,y])=>Math.hypot(x-u,y-v)-.53));
      const spread=sp==='pine'?.26:sp==='jungle'?.66:.4;
      const size=['oak','birch','pine','jungle','shroom'].includes(sp)?Math.min(height,Math.max(5.1,clearance/spread)):height;
      tree(m, oo, sp, u, v, h(u, v), size, i * 7 + 3); planted.push([u, v, sp, h(u,v)]);
      m.pk(0);
      if (!snowy && !['desert', 'beach', 'sea'].includes(id)) {
        const patch = [], c = mix(col(u, v, h(u, v)), b.soil, 0.26);
        for (let j = 0; j < 9; j++) { const a2 = j * Math.PI * 2 / 9, r2 = 1.2 + H(i, j + 75) * 0.8, x2 = u + Math.cos(a2) * r2, y2 = v + Math.sin(a2) * r2; patch.push([x2, y2, h(x2, y2) + 0.025]); }
        for (let j = 0; j < 9; j++) m.tri([u, v, h(u, v) + 0.025], patch[j], patch[(j + 1) % 9], c, M.soil);
        for (let j = 0; j < 4; j++) {
          const a2 = j * 1.57 + H(i, j), x2 = u + Math.cos(a2) * 1.4, y2 = v + Math.sin(a2) * 1.4;
          m.stem([u, v, h(u, v) + 0.45], [x2, y2, h(x2, y2) + 0.06], 0.13, 0.025, '#8c7962', M.bark, 5);
          under(m, oo, 'grass', x2, y2, h(x2, y2), i * 7 + j);
          m.leaf([x2 + 0.3, y2, h(x2 + 0.3, y2) + 0.05], a2, 0, 0.25, '#b6a07a', 0.08);
        }
        if (['forest', 'jungle', 'undergrove'].includes(id) && i % 2 === 0) under(m, oo, 'fern', u - 1.4, v + 0.8, h(u - 1.4, v + 0.8), i + 800);
      }
    }
    for (let i = 0; i < 240; i++) {
      const cluster = Math.floor(i / 8) + LIST.indexOf(id)*31, cx = 24 + (H(cluster, 61) - 0.5) * 45, cy = 24 + (H(cluster, 62) - 0.5) * 45;
      const u = cx + (H(i, 64) - 0.5) * 5, v = cy + (H(i, 65) - 0.5) * 5;
      if (!okAt(u, v, 0)) continue;
      let kk = b.under[Math.floor(H(cluster, 63) * b.under.length)];
      if (kk === 'reed') kk = 'grass'; // 芦苇交给真正的岸线分布。
      if (snowy && kk !== 'rock') continue;
      under(m, oo, kk, u, v, h(u, v), i);
    }
    scenery(m, id, oo);
    underwater(m, id);
    if (b.fields) for (let i = 0; i < 4; i++) { const u0 = 10 + i * 5, v0 = 12; for (let j = 0; j < 6; j++) for (let q = 0; q < 3; q++) { const u = u0 + q * 1.2, v = v0 + j * 1.2; if (!inside(u, v, 2)) continue; canopy(m, u, v, h(u, v) + 0.5, 0.45, 0.45, i % 2 ? ['#8ac060', '#6aa850'] : ['#c8b050', '#d8c060'], 10, i * 50 + j * 5 + q, 0.4); } }
    if (b.arch) {
      let prev;
      for(let i=0;i<=18;i++){
        const a=i*Math.PI/18,x=14+Math.cos(a)*7,z=h(x,22)+Math.sin(a)*14,r=1.6+H(i,880)*.5;
        const center=[x,22,z];
        if(prev)m.stem(prev,center,1.68,1.68,i%2?'#81796c':'#8b8172',ROCK,9);
        m.blob(x,22,z,r,1.85,['#8a8070','#7a7062','#968a78'][i%3],ROCK,i);
        if(i>4 && i<14)m.stem([x,22.6,z-1],[x+.08,22.6,z-2.1-H(i,879)*1.45],.34,.02,'#a29986',ROCK,6);
        prev=center;
      }
    }
    return m;
  }
  /* 会动的：鸟在天上绕、蝴蝶、萤火、水里的鱼、海边的螃蟹、湖里的野鸭、青蛙、海龟 */
  function dyn(id, o = {}) {
    const inside = (u,v,pad=0) => { const du=u-C0[0],dv=v-C0[1]; return Math.hypot(du,dv)<coastRadius(Math.atan2(dv,du),id)-pad; };
    const b = B[id] || B.forest, m = new Mesh(), t = o.t ?? performance.now() / 1000, A = PP.AQUA, F = b.fauna || [], h = (u, v) => hAt(id, u, v);
    for(const [i,[x,y]] of LAMPS.entries()){
      if(o.lampsOff & (1<<i))continue;
      const z=h(x,y);
      m.pk(PK.lamp+i);
      m.cyl(x,y,z+3.36,z+4.05,.259,.319,'#ffdb91',M.glow,8);
      m.pk(0);
    }
    wildlife(m,id,t,o.player);
    if (F.includes('bird')) for(let i=0;i<5;i++){
      const a=t*.15+i*1.3,r=10+i*2.5,x=24+Math.cos(a)*r,y=24+Math.sin(a)*r,z=14+i*1.5+Math.sin(t+i)*.6;
      const point=(f,s,h)=>[x-Math.sin(a)*f+Math.cos(a)*s,y+Math.cos(a)*f+Math.sin(a)*s,z+h];
      // 一条从尾脂腺、胸腹到额头的截面线，保持掠飞时的流线剪影。
      const stroke=Math.sin(t*5+i)*.68, feather='#425476',body='#667e94';
      const sections=[[-.367,.005,.006,0],[-.22,.053,.096,.012],[-.06,.097,.186,.026],
        [.08,.113,.212,.034],[.184,.096,.175,.059],[.239,.079,.174,.133],[.287,.088,.19,.153],
        [.338,.071,.146,.144],[.372,.027,.061,.105]];
      let prev;
      for(const [f,w,h0,zc] of sections){
        const row=Array.from({length:10},(_,j)=>point(f,w*Math.cos(j*Math.PI/5),zc+h0*Math.sin(j*Math.PI/5)));
        if(prev)for(let j=0;j<10;j++){
          const n=(j+1)%10;
          m.quad(prev[j],prev[n],row[n],row[j],j>=5?(f>.19?'#f3cf9b':'#f4efdc'):f>.18?feather:body,M.flat);
        }
        prev=row;
      }
      m.stem(point(.345,0,.099),point(.482,0,.047),.04,.004,'#df9d56',M.flat,6);
      for(const side of [-1,1]){
        const p=(f,s,h)=>point(f,s*side,h);
        m.ball(...p(.303,.081,.17),.016,.037,'#192136',M.flat,3,6);
        // 外翼比腕部晚半拍，翼尖在下拍时后掠。
        const lift=s=>.06+.34*Math.sin(Math.PI*s)+stroke*s+.33*s*s*Math.sin(t*5+i-.86);
        const wing=(a,b,c,d,col)=>{m.quad(a,b,c,d,col,M.flat);m.quad(d,c,b,a,col,M.flat);};
        let lead=p(.146,.047,.082),trail=p(-.237,.037,.041);
        for(let j=1;j<=9;j++){
          const s=j/9,edge=.148+.104*Math.sin(s*Math.PI)-.331*s*s;
          const a=p(edge,s,lift(s)),b=p(edge-.36*(1-s*s)-.046,s,lift(s)-.087*(1-s));
          wing(lead,a,b,trail,j===5?'#f5e5bb':j<5?body:feather);
          if(j>3){
            const tip=p(edge-.46+.178*s,s-.03,lift(s)-.128),color=j%2?'#42516a':'#536483';
            m.tri(trail,b,tip,color,M.flat);m.tri(tip,b,trail,color,M.flat);
          }
          lead=a;trail=b;
        }
        wing(p(-.25,0,0),p(-.225,.046,.006),p(-.592,.178,.03),p(-.412,0,.06),feather);
      }
    }
    if(F.includes('fly'))for(let i=0;i<10;i++){
      const a=t*.5+i*2,u=C0[0]-10+(i%5)*5+Math.cos(a)*1.4,v=C0[1]-6+Math.floor(i/5)*12+Math.sin(a*1.3)*1.4;
      const z=h(u,v)+1+Math.sin(t*1.7+i)*.4,open=.63+.54*Math.sin(t*16+i);
      const col=['#f6ecd6','#f2c957','#ef9461','#8ccae1'][i%4];
      const P=(x,y)=>[u+x*Math.cos(open)*Math.cos(a)-y*Math.sin(a),v+x*Math.cos(open)*Math.sin(a)+y*Math.cos(a),z+Math.abs(x)*Math.sin(open)*2.45];
      m.stem(P(0,-.096),P(0,.09),.011,.015,'#483844',M.flat,4);
      for(const d of [-1,1]){
        let prev;
        for(const [x,y] of [[0,.062],[.11,.165],[.208,.162],[.176,.058],[.101,0],[.142,-.081],[.083,-.116],[0,-.06]]){
          const q=P(x*d,y),r=P(x*d*.83,y*.83);
          if(prev){
            const [a,b]=prev;
            m.quad(a,q,r,b,'#49394c',M.flat);
            m.tri(P(0,0),b,r,col,M.flat);
          }
          prev=[q,r];
        }
      }
    }
    if(F.includes('glowfly'))for(let i=0;i<30;i++){
      const u=C0[0]+Math.sin(i*2.3+t*.2)*16,v=C0[1]+Math.cos(i*1.7+t*.17)*16;
      const z=h(u,v)+1.5+Math.sin(t+i)*.8,l=.5+.5*Math.sin(t*2+i);
      m.stem([u,v-.042,z],[u,v+.05,z+.03],.023,.012,'#30515b',M.flat,4);
      m.ball(u,v-.04,z,.028+.018*l,.067+.044*l,l>.27?'#a8ffd8':'#628c74',l>.27?M.glow:M.flat,3,5);
      for(const d of [-1,1])m.tri([u,v+.016,z],[u+.071*d,v-.025,z+.08*Math.sin(t*23+i)],[u+.046*d,v+.048,z+.012],'#abcbd0',M.flat);
    }
    if (!A) return m;
    if (F.includes('fish') && b.wl != null) {
      const marine = id !== 'lake', center = RUIN[id] || [22, 22];
      // 三层疏密不同的小鱼群，真正检查水深，既不悬在岸上也不扎进泥沙。
      for (let i = 0; i < 18; i++) {
        const school = Math.floor(i / 6), sg = school % 2 ? -1 : 1, a = t * (0.18 + school * 0.04) * sg + school * 2.1 + (i % 6) * 0.48, r = [1.1, 1.75, 4.8][school] + (i % 3) * 0.15;
        const u = center[0] + Math.cos(a) * r, v = center[1] + Math.sin(a) * r * 0.75, floor = h(u, v), depth = b.wl - floor;
        if (!inside(u, v, 1) || depth < 1.1) continue;
        const z = Math.max(floor + 0.55, b.wl - 0.6 - (depth - 1) * (0.2 + school * 0.25)), size = i % 6 ? 0.4 : 0.65;
        const fish = marine ? (school === 1 ? 'puffer' : 'reef') : ['minnow', 'crucian', 'carp'][school];
        A.put(m, fish, u, v, z, a + sg * Math.PI / 2, size, { wag: 0.16, phase: t * 8 + i * 0.3, lod: 0, tint: marine ? [[0.86, 1.04, 1.12], [1.12, 1.02, 0.8], [1.07, 0.92, 0.94]][school] : null });
      }
      for (let i = 0; i < 5; i++) {
        const a = i * 1.7, u = center[0] + Math.cos(a) * 4.1, v = center[1] + Math.sin(a) * 3.1, z = h(u, v);
        if (!inside(u, v, 1) || b.wl - z < 0.7) continue;
        A.put(m, i % 2 ? 'mussel' : 'shrimp', u, v, z + 0.16, a, 0.45, { lod: 0, phase: t * 3 + i });
      }
    }
    if (F.includes('duck') && b.wl != null) for (let i = 0; i < 3; i++) { const a = t * 0.08 + i * 0.4, u = 22 + Math.cos(a) * 3.2, v = 22 + Math.sin(a) * 2.7; if (h(u, v) < b.wl - 0.3) A.put(m, i ? 'duckF' : 'duckM', u, v, b.wl - 0.05, a + 1.57, i === 2 ? 0.6 : 1.1, { lod: 1 }); }
    if (F.includes('frog')) for (let i = 0; i < 3; i++) { let u = 17 + i * 5, v = 29, z = h(u, v); for (let j = 0; b.wl != null && z < b.wl && j < 8; j++) { v += 0.6; z = h(u, v); } const hop = Math.pow(Math.max(0, Math.sin(t * 0.8 + i * 2)), 30); if (b.wl == null || z > b.wl - 0.1) A.put(m, 'frog', u, v, z + hop * 0.6, i, 0.7, { lod: 1 }); }
    if (F.includes('crab')) for (let i = 0; i < 5; i++) { const x = 12 + i * 4 + Math.sin(t * 0.5 + i) * 0.8, y = (id === 'beach' ? 16 : 34) + (i % 2) * 2; if (!inside(x, y, 1)) continue; A.put(m, 'crab', x, y, h(x, y) + 0.05, i * 1.3, 0.8, { lod: 1 }); }
    if (F.includes('turtle')) { const a = t * 0.08, u = 10 + Math.cos(a) * 5.5, v = 10 + Math.sin(a) * 5.5, z = h(u, v); if (inside(u, v, 1) && z < b.wl - 1.6) A.put(m, 'turtle', u, v, Math.max(z + 1, b.wl - 1.5), a + 1.57, 1.1, { lod: 1, phase: t * 2 }); }
    if (id === 'sea') for (let i = 0; i < 2; i++) { const u = 14 + Math.sin(t * 0.12 + i) * 1.4, v = 7 + i * 2, z = h(u, v); if (inside(u, v, 1) && z < b.wl - 2.2) A.put(m, 'jelly', u, v, b.wl - 1.8 + Math.sin(t * 0.7 + i) * 0.3, i, 0.65, { lod: 0, phase: t * 2 + i, squash: Math.sin(t * 2 + i) * 0.08 }); }
    return m;
  }
  /* 能站在哪：给第一人称出门时用 */
  const surfZ = (id, u, v) => hAt(id, u, v);
  PP.DEST = { LIST, B, N, PK, GATE, SPAWN, LMK, LAMPS, wildPositions, build, dyn, surfZ, inside, waterBounds, door, doorFrame, doorLeaves };
  PP.DEST.trees = id => woods.get(id) || [];
})();
