// 传送门那头的地方（0.42）：每个地方都是一块飘在天上的 3D 土地，跟浮岛一样的建模和画法，能俯视、能第一人称走。
// 每处有自己的地形（起伏的林地、沙丘、雪原、高山、海岸……）、水、草木、小动物，还有一处当地人的地标——
// 走过去摸一摸就能学会那门本事（浮岛文明的知识）；脚下一扇跟浮岛同款的门，推开就回浮岛。
(function loadDest3d() {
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
  // 入口道路、灯光、生成避让、地图与交互取同一份测绘点。
  const FIELD_ROADS={
    farm:[[24,46],[24,41.3],[25.4,38.1],[27.6,35.5],[29.4,34.2],[30,32.5]],
    garden:[[24,46],[24,42.8],[22.45,40.6],[22.4,38.7],[24.8,36.4],[28.7,35.4],[30,33.2]],
    orchard:[[24,46],[24,43.5],[26.7,40.2],[26.4,37.9],[25.3,35.7],[25.6,34.2],[27.4,33.1],[30,32.9]],
    pasture:[[24,46],[24,42.1],[22.1,39.4],[22.4,37.45],[26.1,34.1],[30,33.2]],
    coffee:[[24,46],[24,42.1],[25.53,39.86],[25.86,37.61],[27.42,35.86],[29.94,34.13],[30,32.54]]
  };
  const FIELD_LAMPS={
    farm:[[19.36,36.95],[28.71,40.65],[32.45,33.6]],
    garden:[[18.22,39.08],[24.24,35.04],[32.25,34.06]],
    orchard:[[21.12,40.32],[30.81,36.28],[15.2,28.72]],
    pasture:[[18.72,37.88],[27.41,40.93],[34.07,34.24]],
    coffee:[[19.4,39.1],[27.98,40.68],[33.24,34.8],[16.22,20.6]]
  };
  // 独立设计的街区、溪谷共享地图、水线、地形碰撞数据，避免套用山地工坊的固定落点。
  const local=id=>id==='metro'?PP.METRO3D:id==='brook'?PP.BROOK:null;
  // 每座岛共用南侧过门空间。离开门廊后，沿山势、水线或林缘走到朝南的工坊。
  // 测绘点同时控制铺路、地形、遮挡、灯座、动物活动区、地图和自动带路。
  // facing 记录刚抵达时动物留意的方向。开始散步后由步伐、警戒和互动控制。
  const survey=(u,v,bends,lamps,dens,look=0,facing)=>({
    landmark:{u,v},roads:[[24,46],[24,43.5],...bends,[u,v+5.55]],
    lamps,dens,look,facing
  });
  const court=[24,34.45],instrument=[15,23];
  const forestEdge=[[23.31,35.51,'birch'],[12.99,35.57,'oak'],[17.82,42.45,'oak'],[30.27,41.63,'oak']];
  const surveys={
    // 西行林径绕过桦树根台。右侧草洼留给鹿和狐狸，转过第二个弯才正对屋门。
    forest:survey(15.8,24.4,[[23.14,41.65],[21.27,40.6],[19.28,40.08],[17.52,38.43],[17.09,35.6],[15.53,32.87]],
      [[20.19,42.44],[13.25,33.19],[21.64,29.05]],[[26.77,30.48],[29.92,34.64]],.045,[2.49,2.71]),
    jungle:survey(33.05,34.56,[[25.3,41.69],[27.57,40.73],[30.32,41.01],[31.62,41.04]],
      [[19.51,40.93],[27.71,38.65],[35.45,39.57]],[[18.85,31.55],[23.28,35.03]],.075,[.24,1.01]),
    // 轮作圃在东侧，长草坡向西展开。从门向北直走与直接到访时，都能看清坡上两只动物。
    meadow:survey(17.9,22.75,[[23.81,41.37],[23.36,39.13],[22.64,37.39],[21.24,35.42],[20.95,32.56],[19.68,30.62]],
      [[25.43,38.82],[12.48,36.84],[21.37,28.66]],[[15.47,32.92],[19.08,34.41]],-.189,[.418,1.29]),
    savanna:survey(32.7,25.65,[[25.28,41.62],[28.63,40.35],[31.89,38.51],[32.9,36.26]],
      [[18.79,39.43],[29.2,37.55],[35.1,35.02]],[[20.51,33.22],[24.82,30.07]],.222,[.45,2.39]),
    desert:survey(29.4,20.4,[[22.88,41.5],[22.33,38.66],[23.25,35.3],[26.67,31.28],[29.22,29.02]],
      [[20.29,39.42],[26.87,34.8],[31.15,28.95]],[[21.57,30.65],[30.86,35.36]],.098,[2.39,2.88]),
    lake:survey(33.05,23.9,[[25.5,40.6],[28.23,38.75],[31.12,37.32],[33.06,34.47]],
      [[27.66,41.62],[29.1,35.42],[35.05,32.83]],[[21.84,33.42],[18.17,34.87]],.067,[2.736,.32]),
    beach:survey(15.55,25.66,[[22.44,40.82],[19.77,39.32],[16.27,38.33],[14.53,36.37],[14.64,33.57]],
      [[29.56,35.16],[17.9,36.85],[12.53,35.71]],[[26.14,36.4],[21.72,36.04]],-.15),
    sea:survey(28.12,28.45,[[24.19,41.13],[25.16,39.28],[27.11,37.82],[28.02,36.4]],
      [[23.95,34.96],[28.87,38.62],[32.03,34.26]],[[21.04,32.58],[16.91,29.49]],-.045),
    mountain:survey(32.2,22.55,[[26.35,41.31],[30.81,39.6],[34.34,38.09],[35.12,35.62],[34.43,33.11],[32.56,30.79]],
      [[28.6,42.87],[31.56,36.93],[36.69,32.75]],[[19.85,33.09],[25.29,36.87]],.114,[.43,2.45]),
    cave:survey(29.25,27.18,[[24.22,41.04],[26.17,38.92],[28.83,36.61],[29.13,35.38]],
      [[17.44,39.66],[27.98,42.47],[31.49,35.62]],[[16.89,31.31],[21.68,36.55]],.056,[.31,1.04]),
    snow:survey(15.96,25.88,[[23.11,41.47],[20.34,40.82],[17.98,39.16],[16.33,36.76],[15.76,34.37]],
      [[27.48,42.28],[22.29,35.17],[13.7,34.19]],[[26.46,34.71],[30.78,31.71]],-.099,[2.7,2.95]),
    antarctic:survey(31.94,22.22,[[26.06,40.43],[30.91,33.88],[31.86,31.67]],
      [[18.71,40.33],[31.4,36.65],[23.86,31.18]],[[17.47,31.17],[22.27,35.44]],.113,[1.74,2.72]),
    // 学院入口、观星盘与塔门共用一条子午线。东西两盏灯在星盘后弧对称收口。
    academy:survey(24,20,[[24,40.3],[24,37.8],court,[24,30.9],[24,28.3]],
      [[19.83,42.1],[20.4,30.31],[27.6,30.31]],[[31.05,32.93],[16.15,33]],0),
    undergrove:survey(18.77,26.25,[[24.35,41.27],[23.53,39.52],[20.7,38.86],[18.62,36.79],[18.07,34.53]],
      [[28.84,42.27],[17.08,39.07],[15.97,35.13]],[[26.2,34.1],[30.61,33.18]],-.081,[2.44,2.92])
  };
  const spawn=id=>surveys[id]?{...SPAWN,yaw:SPAWN.yaw+surveys[id].look}:SPAWN;
  const landmark=id=>local(id)?.landmark||surveys[id]?.landmark||LMK;
  const walkZ=(id,u,v)=>local(id)?.walkZ(u,v)??hAt(id,u,v);
  const roads = id => local(id)?.roads || surveys[id]?.roads || FIELD_ROADS[id] || TRAIL;
  const lamps = id => local(id)?.lamps || surveys[id]?.lamps || FIELD_LAMPS[id] || LAMPS;
  const FIELD_LIGHT_NAMES={
    forest:['林口灯','熏架径灯','木屋灯'],
    jungle:['藤下灯','竹径灯','林溪灯'],
    meadow:['花坡灯','草甸灯','轮作圃灯'],
    savanna:['风草灯','引水灯','蓄水池灯'],
    desert:['沙丘灯','商队灯','陶市灯'],
    lake:['柳堤灯','栈桥灯','船屋灯'],
    beach:['椰林灯','盐田灯','拾贝灯'],
    sea:['南滩灯','礁湾灯','晒鱼灯'],
    mountain:['雪松灯','上坡灯','磨坊灯'],
    cave:['晶脉灯','窑前灯','拱脚灯'],
    snow:['雪道灯','林缘灯','柴垛灯'],
    antarctic:['南坡灯','冰辙灯','测风灯'],
    academy:['林间灯','西拱灯','东拱灯'],
    undergrove:['根桥灯','孢子灯','菌床灯'],
    coffee:['园口灯','陶路灯','品鉴屋灯','日晒床灯']
  };
  const lampNames=id=>local(id)?.lampNames||FIELD_LIGHT_NAMES[id]||['南径灯','岔路灯','东径灯'];
  function trailAt(u, v, id) {
    const way=roads(id);
    let best = { d: Infinity, u, v };
    for (let i = 1; i < way.length; i++) {
      const a = way[i - 1], b = way[i], dx = b[0] - a[0], dy = b[1] - a[1];
      const t = Math.max(0, Math.min(1, ((u - a[0]) * dx + (v - a[1]) * dy) / (dx * dx + dy * dy)));
      const x = a[0] + dx * t, y = a[1] + dy * t, d = Math.hypot(u - x, v - y);
      if (d < best.d) best = { d, u: x, v: y };
    }
    return best;
  }
  const PK = { gate: 201, lmk: 202, tree: 500, lamp: 550, tea: 560, station: 561 };
  const woods = new Map();
  const N = (k) => ({ forest: '温带森林', jungle: '热带雨林', meadow: '温带草原', savanna: '稀树草原', desert: '沙漠', farm: '风车农场', garden: '四季菜园', orchard: '花蜜果园', pasture: '向阳牧场', lake: '湖泊湿地', beach: '海岸', sea: '珊瑚礁', mountain: '高山', cave: '洞穴', snow: '北极冰原', antarctic: '南极', academy: '魔法学院', undergrove: '地底森林', coffee:'云雾咖啡园',metro:'澄湾市',brook:'溪湾钓场' })[k] || k;
  // 北面两条错开的山梁，南面与农作区的高度由 reliefAt 统一缓坡过渡。
  function coffeeHills(x,y){
    const slope=(u,v,rx,ry)=>Math.max(0,1-Math.hypot((x-u)/rx,(y-v)/ry))**1.47;
    return fbm(x/11,y/9,39)*3.4+14*slope(12,9,11,9)+19*slope(27,5,14,11)+9*slope(38,11,9,8);
  }
  /* 每个地方：地面的颜色、地形怎么起伏、水在哪、长什么、住着什么、地标是什么 */
  const B = {
    forest: { top: ['#6a9a4e', '#5e8e46', '#7aa458'], soil: '#7a6a4a', h: (u, v) => fbm(u / 14, v / 14, 3) * 3.2, wl: null, trees: [['oak', 0.55], ['birch', 0.2], ['pine', 0.25]], dens: 0.022, under: ['fern', 'mush', 'bush', 'flower'], lmk: 'cabin', know: 'smoke', fauna: ['bird', 'fly'] },
    jungle: { top: ['#4e8a3a', '#5a9a42', '#3e7a34'], soil: '#5a4a32', h: (u,v) => {
        // 河水随地形流动，西支留两处较深的回水湾。旧噪声常把整条河填平。
        const bank=fbm(u/11,v/11,5)*3.5+.6;
        const bend=Math.abs(v-24-Math.sin(u*.25)*4);
        const eddy=.92*Math.exp(-(((u-13)/3.6)**2))+.61*Math.exp(-(((u-39)/3.1)**2));
        const a=sm(Math.min(1,Math.max(0,(bend-.56)/(2.95+eddy))));
        const deep=-1.95-1.28*eddy+.28*Math.sin(u*.81);
        return deep+(bank-deep)*a;
      },wl:-.2,wet:(u,v)=>Math.abs(v-24-Math.sin(u*.25)*4)<4.48, trees: [['jungle', 0.6], ['palm', 0.4]], dens: 0.022, under: ['fern', 'bigleaf', 'flower'], lmk: 'jars', know: 'ferment', fauna: ['bird', 'fly', 'frog'] },
    meadow: { top: ['#86b45e', '#7aa854', '#94bc68'], soil: '#7a6a4a', h: (u, v) => fbm(u / 18, v / 18, 7) * 2.4, wl: null, trees: [['oak', 0.7], ['birch', 0.3]], dens: 0.008, under: ['flower', 'flower', 'grass'], lmk: 'strips', know: 'rotation', fauna: ['fly', 'bird'] },
    savanna: { top: ['#c8b060', '#bca456', '#d4bc70'], soil: '#a07a4a', h: (u, v) => fbm(u / 20, v / 20, 9) * 1.4, wl: null, trees: [['acacia', 1]], dens: 0.006, under: ['grass', 'grass'], lmk: 'cistern', know: 'cistern', fauna: ['bird'] },
    desert: { top: ['#d4b07a', '#caa46e', '#dcbc88'], soil: '#c09a60', h: (u, v) => (Math.sin(u * 0.3 + v * 0.12) * 0.5 + 0.5) * 2.6 + fbm(u / 9, v / 9, 11) * 1.2 - Math.max(0, 6.5 - Math.hypot(u - 15, v - 18)) * 0.9, wl: -0.3, wet: (u, v) => Math.hypot(u - 15, v - 18) < 5.5, trees: [['cactus', 0.7], ['palm', 0.3]], dens: 0.012, under: ['rock'], lmk: 'pots', know: 'pottery', fauna: ['bird'] },
    farm: { top: ['#7aa850', '#86b45a', '#6e9e48'], soil: '#7a5a3a', h: (u, v) => fbm(u / 20, v / 20, 13) * 1.0, wl: null, trees: [['oak', 1]], dens: 0.006, under: ['grass', 'flower'], lmk: 'mill', know: 'compost', fauna: ['bird', 'fly'], country: true },
    lake: { top: ['#6e9e52', '#7aa85a', '#629448'], soil: '#6a5a40', h: (u, v) => fbm(u / 15, v / 15, 15) * 2 + 0.8 - Math.max(0, 10 - Math.hypot(u - 22, v - 22)) * 0.45, wl: 0.2, wet: () => true, trees: [['birch', 0.5], ['oak', 0.3], ['pine', 0.2]], dens: 0.025, under: ['reed', 'grass', 'flower'], lmk: 'hatch', know: 'stocking', fauna: ['duck', 'frog', 'fish', 'fly'] },
    beach: { top: ['#d4c090', '#cab486', '#dcc898'], soil: '#c8b080', h: (u, v) => fbm(u / 16, v / 16, 17) * 1.6 + (v - 24) * 0.12 + 1.0, wl: 0.4, wet: () => true, trees: [['palm', 1]], dens: 0.015, under: ['grass', 'rock'], lmk: 'saltpan', know: 'salt', fauna: ['crab', 'bird', 'fish'] },
    sea: { top: ['#d8c698', '#cebc8c', '#e0d0a4'], soil: '#c8b080', h: (u, v) => 2.2 - Math.hypot(u - 26, v - 26) * 0.16 + fbm(u / 10, v / 10, 19) * 0.8, wl: 0.4, wet: () => true, trees: [['palm', 1]], dens: 0.01, under: ['rock'], lmk: 'drying', know: 'drying', fauna: ['crab', 'fish', 'turtle'], coral: true },
    mountain: { top: ['#7a9a5a', '#6e8e52', '#8aa462'], soil: '#7a7066', h: (u, v) => Math.pow(fbm(u / 12, v / 12, 21), 1.6) * 9 + Math.max(0, 16 - Math.hypot(u - 18, v - 14)) * 0.55, wl: null, snowAbove: 9, trees: [['pine', 1]], dens: 0.02, under: ['rock', 'grass'], lmk: 'mill', know: 'mill', fauna: ['bird'] },
    cave: { top: ['#8a8070', '#7a7062', '#968a78'], soil: '#6a6052', h: (u, v) => fbm(u / 10, v / 10, 23) * 2.5, wl: null, trees: [], dens: 0, under: ['rock', 'rock', 'mush'], lmk: 'kiln', know: 'pottery', fauna: [], arch: true },
    snow: { top: ['#eef4fa', '#e4ecf4', '#f6faff'], soil: '#b8c4d0', h: (u, v) => fbm(u / 14, v / 14, 25) * 2.4 + 0.4 - Math.max(0, 5 - Math.hypot(u - 32, v - 18)) * 0.6, wl: 0.0, wet: (u, v) => Math.hypot(u - 32, v - 18) < 4.5, ice: true, trees: [['pine', 1]], dens: 0.014, under: ['rock'], lmk: 'icehouse', know: 'icehouse', fauna: ['bird'], snowy: true },
    antarctic: { top: ['#f4f8fc', '#eaf2f8', '#ffffff'], soil: '#c8d4e0', h: (u, v) => fbm(u / 12, v / 12, 27) * 3 - Math.max(0, 15 - v) * 0.45, wl: 0.3, wet: (u, v) => v < 14, ice: true, trees: [], dens: 0, under: ['rock'], lmk: 'icehouse', know: 'icehouse', fauna: ['bird'], snowy: true },
    academy: { top: ['#7aa858', '#86b462', '#6e9e50'], soil: '#7a6a4a', h: (u, v) => fbm(u / 18, v / 18, 29) * 1.5, wl: null, trees: [['oak', 0.6], ['pine', 0.4]], dens: 0.012, under: ['flower', 'bush'], lmk: 'tower', know: 'almanac', fauna: ['bird', 'fly'] },
    undergrove: { top: ['#4a5a3e', '#3e4e36', '#56664a'], soil: '#3a3028', h: (u, v) => fbm(u / 12, v / 12, 31) * 2.2, wl: null, trees: [['shroom', 1]], dens: 0.04, under: ['mush', 'fern', 'glow'], lmk: 'logs', know: 'logshroom', fauna: ['glowfly'], dark: true },
    // 已经去过的岛屿沿用旧有噪声种子和海岸。新增地点追加在末尾。
    garden: { top: ['#91b967','#578849','#a7bf61'], soil: '#966841', h: (u,v) => fbm(u/13,v/12,33)*1.3, wl:null, trees:[['birch',.58],['oak',.42]], dens:.009, under:['flower','grass','flower','bush'], lmk:'cabin', know:'rotation', fauna:['bird','fly'], country:true },
    orchard: { top: ['#7ea762','#558858','#bbcc6a'], soil:'#886443', h:(u,v)=>fbm(u/14,v/14,35)*2.4, wl:null, trees:[['birch',.32],['oak',.68]], dens:.011, under:['bush','fern','flower','grass'], lmk:'jars', know:'grafting', fauna:['fly','bird'], country:true },
    pasture: { top: ['#a8c765','#7f9d4e','#c1ca6b'], soil:'#a78452', h:(u,v)=>fbm(u/16,v/18,37)*3.5, wl:null, trees:[['oak',.35],['pine',.65]], dens:.007, under:['grass','grass','flower'], lmk:'barn', know:'herding', fauna:['bird','fly'], country:true },
    coffee:{top:['#78a45f','#4c8551','#9bbe62'],soil:'#9a583a',h:coffeeHills,wl:null,
      trees:[['jungle',.78],['palm',.22]],dens:.009,under:['fern','bigleaf','flower'],lmk:'cabin',know:'coffee',fauna:['bird','fly'],country:true},
  };
  for(const id of ['metro','brook']){
    const site=local(id);if(!site)continue;
    const urban=id==='metro';
    B[id]={top:urban?['#8bb49e','#c8c7b2','#9aaf99']:['#84ae65','#498973','#a1bd71'],
      soil:urban?'#998673':'#977558',h:site.height,wl:site.water,trees:[],under:[],dens:0,
      lmk:urban?'hall':'pavilion',fauna:[],special:true,urban};
  }
  const LIST = Object.keys(B);
  // 动物在各自的林缘或水岸空地沿地形散步，停下观察后再转身。
  // 不写入认养、背包和城堡住户，离岛时也不留下计时器。
  const residents = {
    forest: [['deer',6.2,'buck'],['fox',2.8]], jungle: [['tiger',4.4],['parrot',2.1]],
    meadow: [['deer',5.4,'fawn'],['rabbit',2.2]], savanna: [['zebra',6.1],['antelope',5.1]],
    desert: [['camel',7.3],['fennec',2.4]], farm: [['dog',3.2],['pig',3.4]],
    garden:[['rabbit',2.3],['cat',2.7]], orchard:[['hedgehog',2],['chick',2]],
    pasture:[['cow',5.4],['sheep',3.7],['chick',2]],
    lake: [['capybara',3],['duck',2.2]], beach: [['otter',2.5],['seagull',2]],
    sea: [['seagull',2.3],['albatross',3.1]], mountain: [['yak',5.4],['marmot',2.1]],
    cave: [['brownbear',5.3],['porcupine',2.4]], snow: [['arcticfox',2.9],['arctichare',2.3]],
    antarctic: [['penguin',4.5],['penguin',2.9]], academy: [['dragon',4.5],['cat',2.5]],
    undergrove: [['hedgehog',2],['rabbit',2.3]],
    coffee:[['monkey',3.5,'brown'],['parrot',2.33,'blue']],
    metro:[['cat',2.64,'orange'],['seagull',2.24]],brook:[['otter',2.64],['duck',2.32]]
  };
  // 与地面网格共用对角线，不拿连续噪声高度代替实际三角面。
  function meshFloor(x,y,h) {
    const u=Math.floor(x),v=Math.floor(y),a=x-u,b=y-v;
    return (1-Math.max(a,b))*h(u,v)+Math.min(a,b)*h(u+1,v+1)+Math.abs(a-b)*(a>b?h(u+1,v):h(u,v+1));
  }
  const herds=new Map();
  const den=(id,i)=>local(id)?local(id).dens[i]:surveys[id]?surveys[id].dens[i]:id==='coffee'?(i?[21.58,36.52]:[22.85,33]):id==='pasture' && i===2 ? [24.45,36.64] : i ? [18.65,34] : [22,31.4];
  const strandCache=new Map();
  // 潮蟹循着高水位线侧行。先验证一整段缓坡，再选落脚点，避开常住动物的整个活动区。
  function shoreWalks(id){
    const trees=woods.get(id);
    const hit=strandCache.get(id);
    if(hit?.paths&&hit.trees===trees)return hit.paths;
    const paths=[],water=B[id].wl,h=(u,v)=>hAt(id,u,v),floor=(u,v)=>meshFloor(u,v,h);
    for(let i=0;i<510&&paths.length<5;i++){
      const u=5.5+H(i+1,387)*37,v=6+H(i+1,392)*(id==='sea'?35:17);
      if(Math.abs(floor(u,v)-water-.16)>.29||Math.hypot(u-landmark(id).u,v-landmark(id).v)<6.71||trailAt(u,v,id).d<2.02)continue;
      if((residents[id]||[]).some((_,k)=>{const [x,y]=den(id,k);return Math.hypot(x-u,y-v)<3.71;}))continue;
      if(trees?.some(([x,y])=>Math.hypot(x-u,y-v)<1.98)||paths.some(p=>Math.hypot(p.u-u,p.v-v)<3.43))continue;
      const angle=Math.atan2(floor(u,v+.5)-floor(u,v-.5),floor(u+.5,v)-floor(u-.5,v));
      const x=Math.sin(angle),y=-Math.cos(angle),span=.46+H(i,114)*.31;
      let ok=true;
      for(let j=-4;j<=4;j++){
        const U=u+x*span*j/4,V=v+y*span*j/4,Z=floor(U,V);
        if(Z<water-.21||Z>water+.69||!inside(U,V,1.12,id)||Math.abs(floor(U+x*.29,V+y*.29)-Z)>.163){ok=false;break;}
      }
      if(ok)paths.push({u,v,x,y,span,angle,phase:H(i,77)*6.2832,size:.49+.28*H(i,24)});
    }
    strandCache.set(id,{paths,trees});
    return paths;
  }
  function wildPositions(id) {
    return (residents[id]||[]).map(([species,height,coat],i)=>{
      const a=herds.get(id)?.[i], [u,v]=den(id,i);
      return {species,height,coat,u:a?.u??u,v:a?.v??v,pk:7200+i};
    });
  }
  // 一处视廊由两段渐宽的线组成。后退到门前的越肩镜头和站立视点都要看得见动物，
  // 远端留出散步半径。只在生成岛屿时测净距，草茎可以压低，树根则避开整条线。
  function clearing(id,dens){
    const a=spawn(id),c=Math.cos(a.yaw),s=Math.sin(a.yaw),rays=[];
    for(const [i,[x,y]] of dens.entries()){
      const width=1.32+residents[id][i][1]*.224;
      for(const k of [0,3.56]){
        const u=a.u-k*c,v=a.v-k*s,dx=x-u,dy=y-v;
        rays.push({u,v,dx,dy,inv:1/(dx*dx+dy*dy),width});
      }
    }
    return (x,y)=>{
      let gap=Infinity;
      for(const r of rays){
        const dx=x-r.u,dy=y-r.v,t=Math.max(0,Math.min(1,(dx*r.dx+dy*r.dy)*r.inv));
        gap=Math.min(gap,Math.sqrt((dx-t*r.dx)**2+(dy-t*r.dy)**2)-(.312+(r.width-.312)*t));
      }
      return gap;
    };
  }
  function newResident(id,i,species,height) {
    const [x,y]=den(id,i),seed=LIST.indexOf(id)*7+i+1;
    const timid=['deer','fox','rabbit','arctichare','arcticfox','antelope','marmot','fennec'].includes(species);
    const slow=['yak','cow','camel','capybara','penguin','hedgehog','porcupine'].includes(species);
    const samples=new Map();
    const ground=(u,v)=>{
      const key=u*128+v;
      if(!samples.has(key)) samples.set(key,hAt(id,u,v));
      return samples.get(key);
    };
    const yaw=surveys[id]?.facing?.[i]??(i?.33:2.68);
    return {u:x,v:y,x,y,hen:id==='pasture'&&i===2,country:B[id].country?id:null,yaw,goal:null,seed,visit:0,step:0,rest:i?.7:1.65,
      pace:slow?.37:timid?.59:.49,panic:timid?3.15:slow?1.95:2.45,
      stride:Math.max(.49,height*.18),floor:(u,v)=>meshFloor(u,v,ground)};
  }
  function chooseSpot(a,player) {
    // 在预留空地内选落点。受惊时选离来人较远的一侧，防止朝水里或树干冲。
    const offset=H(a.seed,++a.visit)*Math.PI*2;
    let best=-Infinity;
    for(let j=0;j<8;j++){
      const angle=offset+j*Math.PI/4, r=player?1:.52+.38*H(a.visit,j);
      const u=a.x+Math.cos(angle)*r*(a.hen?.92:1.46), v=a.y+Math.sin(angle)*r*(a.hen?.56:.94);
      if(a.country && PP.COUNTRY3D?.solid(a.country,u,v,a.hen?.41:.82))continue;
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
    const working=a.called && a.called.until>a.last && !a.flee;
    if(working){
      const target=a.called;
      a.goal=Math.hypot(a.u-target.u,a.v-target.v)>.034?target:null;
      if(!a.goal){
        const angle=target.yaw-a.yaw;
        a.yaw+=Math.max(-dt*2.7,Math.min(dt*2.7,Math.atan2(Math.sin(angle),Math.cos(angle))));
        a.rest=1.25;
        return 0;
      }
    }
    const watch=!working && !a.flee && d<a.panic+2.4;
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
    if((wl!=null && a.floor(u,v)<wl+.14) || (a.country && PP.COUNTRY3D?.solid(id,u,v,a.hen?.29:.62))){a.goal=null;a.rest=1.4;return 0;}
    a.u=u;a.v=v;
    a.step+=travel/a.stride;
    return travel;
  }
  // 走到食槽旁、贴近主人或回到草坪都用同一套转身和步长，不挪动动物脚点。
  function observe(id,pk,player){
    const a=herds.get(id)?.[pk-7200];
    if(!a || !player)return '';
    if(a.flee)return '它还在警觉地望着你。';
    if(a.called && a.called.until>a.last)return '它正忙着呢。';
    const yaw=Math.atan2(player.v-a.v,player.u-a.u);
    a.called={u:a.u,v:a.v,yaw,until:a.last+3.4};
    return id==='pasture'?'它认出了你的声音。':'它停下来望向你。';
  }
  function tend(id,verb){
    const crowd=herds.get(id);
    if(!crowd || id!=='pasture')return;
    if(verb==='feed')crowd[0].called={u:21.58,v:29.08,yaw:-1.68,until:crowd[0].last+22};
    if(verb==='milk')crowd[0].called=null;
    if(verb==='fleece')crowd[1].called={u:16.18,v:33.97,yaw:Math.PI,until:crowd[1].last+13};
    if(verb==='nest')crowd[2].called={u:27.95,v:38.58,yaw:0,until:crowd[2].last+10};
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
      const pet={d:{species,coat},pal,iw:{d:a.step*a.stride},groundAt:a.floor,wild:true,
        t:a.walking?a.step*16/(a.flee?18:12):t*.78+i,
        anim,blinking:!a.walking && (t+a.seed*.43)%(3.7+i*.6)<.12};
      m.pk(7200+i);
      PP.PET3DM.put(m,pet,a.u,a.v,a.floor(a.u,a.v),a.yaw,height);
      m.pk(0);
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
  // 地表三角形、导航及测绘共享定点高程，同一座岛回访不重算基础噪声。
  const fieldGrids=new Map();
  // 可行走的缓坡。让山脊收在动物身后，低洼处露出动物足迹，基础网格和寻路共用。
  function knoll(x,y,u,v,w,d,h){
    const t=1-((x-u)/w)**2-((y-v)/d)**2;
    return t>0?h*t*t:0;
  }
  function hAt(id,u,v) {
    const site=local(id);if(site)return site.height(u,v);
    if(!Number.isInteger(u)||!Number.isInteger(v)||u< -8||v< -8||u>55||v>55)return reliefAt(id,u,v);
    let grid=fieldGrids.get(id);
    if(!grid){grid=new Float64Array(4096).fill(NaN);fieldGrids.set(id,grid);}
    const i=(v+8)*64+u+8;
    const z=grid[i];
    return z===z?z:(grid[i]=reliefAt(id,u,v));
  }
  function reliefAt(id, u, v) {
    const bench=landmark(id);
    const b = B[id] || B.forest, floor = Math.max(b.wl != null ? b.wl + 0.65 : 0, 0.6);
    const base = (x, y) => {
      let z = b.h(x, y);
      // 远侧山脊形成前中后景，坡面平滑衔接；水域保持原有盆地与生态。
      const ridge={forest:4.2,meadow:2.2,savanna:2.6,farm:5.8,garden:3.6,orchard:4.8,pasture:6.5,mountain:7,cave:4.5,academy:3.4,undergrove:3.8}[id]||0;
      const r=Math.hypot((x-11)/1.1,y-17)/13;
      if(r<1)z+=ridge*Math.pow(1-r*r,2);
      if(id==='forest'){
        z+=knoll(x,y,9.3,32.6,8.8,9.7,4.7)+knoll(x,y,32.1,31.3,10.7,9.4,4.18)
          +knoll(x,y,21.92,35.26,3.82,4.42,1.45)-knoll(x,y,24.92,35.11,4.2,6.1,.67);
      }else if(id==='meadow'){
        z+=knoll(x,y,10.56,31.41,9.64,11,4.31)+knoll(x,y,29.89,24.61,11.92,13.36,5.54)
          +knoll(x,y,18.31,33.65,8.22,6.77,1.42)+knoll(x,y,30.88,40.47,6.85,6.31,2.46);
      }else if(id==='mountain'){
        z-=knoll(x,y,21.23,39.42,4.62,4.39,2.77);
      }else if(id==='savanna'){
        // 金合欢下的坡沿着红砂岩向东走低，食草兽在两条坡肩之间经过。
        z+=knoll(x,y,15.18,28.96,8.97,8.61,2.64)+knoll(x,y,25.26,28.27,6.83,6.36,2.19)
          +knoll(x,y,34.06,34.89,7.34,4.74,1.53);
      }
      const flatten = (cx, cy, inner, outer, top) => {
        const d = Math.hypot(x - cx, y - cy);
        if (d < outer) z = top + (z - top) * sm(Math.max(0, (d - inner) / (outer - inner)));
      };
      if (b.country) {
        // 沿田垄修整平台，四面柔和收坡。道路、植物、体素和触地共用这一高度。
        const bank=Math.hypot(Math.max(10-x,0,x-38),Math.max(18-y,0,y-41));
        if(bank<6)z=floor+(z-floor)*sm(bank/6);
      }
      flatten(GATE.u, GATE.v - 1.5, 2.8, 6.5, floor);
      if(id==='academy')flatten(court[0],court[1],5.8,8.84,.85);
      const bankZ=z;
      flatten(bench.u,bench.v,b.country?5.4:5.92,8.8,floor);
      // 露天浑仪原来横跨坡面，北侧土壤会盖过台基，圆台外留一圈水平的观测位置。
      if(id==='academy')flatten(instrument[0],instrument[1],3.71,5.43,2.18);
      if(id==='jungle'){
        // 平整工坊的缓坡止于河岸。水道的最低线由同一条曲线贯穿两侧跌水。
        const dist=Math.abs(y-24-Math.sin(x*.25)*4);
        if(dist<2.55)z=bankZ+(z-bankZ)*sm(Math.max(0,(dist-1.33)/1.22));
      }
      return z;
    };
    let z = base(u, v);
    const p = trailAt(u,v,id);
    if (p.d < 2.5) {
      const road = Math.max(floor, base(p.u, p.v)), k = sm(Math.max(0, (p.d - 1.15) / 1.35));
      z = road + (z - road) * k;
    }
    // 鱼群在深水道洄游，浅岸保留可涉水上岸的连续坡面。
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
  // 土地与站位在这里决定，植物自身的网格在 WILDLANDS 生成。
  const under=PP.WILDLANDS.under;
  /* ---------- 门（跟浮岛那座传送门同款，小一号）：石头拱券、两扇木门、门楣上一圈刻度 ---------- */
  // 星轨门。石拱按半径砌成楔形，扇窗嵌在横梁上方，门洞保留完整通行净空。
  function doorFrame(m,u,v,z,pk){
    const face='#e1ceb0',stone='#c5b59e',vein='#918779',night='#264548',salt='#548279',
      brass='#c99756',light='#ebca80',onyx='#354b48',mint='#83b6a1',ivory='#ffe0a8';
    const block=(x,y,h,x1,y1,h1,c,mat=M.stone)=>m.box(u+x,v+y,z+h,u+x1,v+y1,z+h1,c,mat);
    const trim=(x,y,h,a,b,k,c,mat=M.metal,n=10)=>m.cyl(u+x,v+y,z+h,z+h+k,a,b,c,mat,n);
    const P=(x,y,h)=>[u+x,v+y,z+h];
    const quad=(a,b,c,d,col,mat=M.metal)=>m.quad(a,b,c,d,col,mat);
    const diamond=(x,y,h,w,r,c,mat=M.metal)=>{
      const q=[P(x-w,y,h),P(x,y,h+r),P(x+w,y,h),P(x,y,h-r)],tip=P(x,y-Math.min(.068,w*.42),h);
      for(let i=0;i<4;i++)m.tri(q[i],q[(i+1)%4],tip,c,mat);
    };
    if(pk)m.pk(pk);
    block(-2.16,-.584,-.24,2.16,.559,.101,vein);
    block(-2.19,-.603,.102,2.19,.604,.20,'#bea890');
    for(const s of [-1,1]){
      const x=1.708*s;
      for(const [w,d,h,H,c]of [[.408,.515,.201,.712,stone],[.395,.484,.714,.942,face],[.368,.451,.943,1.16,vein],
        [.38,.451,1.162,1.42,face],[.367,.384,1.422,8.436,stone],[.394,.448,8.438,8.73,vein],[.40,.463,8.731,9.13,face],[.409,.46,9.132,9.416,stone]]){
        block(x-w,-d,h,x+w,d,H,c);
      }
      // 侧柱嵌青铜导轨，外面的黄铜饰钉比轨面高一线。
      block(x-.225,-.413,1.424,x+.225,-.385,8.424,salt,M.metal);
      block(x-.147,-.428,1.486,x+.147,-.414,8.35,night,M.metal);
      for(const dx of [-.205,.205])trim(x+dx,-.425,1.412,.038,.033,7.01,brass,M.metal,7);
      for(const h of [1.75,2.39,7.47,8.126])diamond(x,-.438,h,.079,.237,light);
      for(const dir of [-1,1]){
        const H=4.95;
        const pt=(a,b)=>P(x+a,-.433,H+dir*b);
        quad(pt(0,.64),pt(.088,1.39),pt(0,2.27),pt(-.088,1.39),mint);
      }
      diamond(x,-.45,4.95,.139,.65,brass);
      diamond(x,-.509,4.95,.086,.379,'#96deda',M.glass);
      for(const [h,w,c] of [[1.135,.377,brass],[8.63,.392,light],[9.185,.409,brass]])
        block(x-w,-.468,h,x+w,-.447,h+.065,c,M.metal);
    }
    // 半圆扇窗与座钟式的星盘。横梁下沿恰好接上活动门页。
    block(-1.306,-.301,9.299,1.306,.327,9.521,night,M.metal);
    block(-1.307,-.322,9.344,1.307,-.302,9.419,brass,M.metal);
    const arch=(a,r,d)=>P(Math.cos(a)*r,d,9.471+2.39*r*Math.sin(a));
    const ring=(n,r,R,d,c,mat)=>{
      for(let i=0;i<n;i++){
        const a=i*Math.PI/n,b=(i+1)*Math.PI/n;
        quad(arch(a,r,d),arch(b,r,d),arch(b,R,d),arch(a,R,d),c,mat);
      }
    };
    // 灰缝以内衬托底，侧面看不会漏天光。
    ring(30,1.43,2.034,-.374,vein,M.stone);
    const N=15;
    for(let i=0;i<N;i++){
      const a=i*Math.PI/N,b=(i+1)*Math.PI/N,mid=(a+b)/2,key=i===7;
      const d=key?-.504:-.436,R=key?2.179:2.086;
      const lo=a+.0032,hi=b-.0032;
      const q=(r,y)=>[arch(lo,r,y),arch(hi,r,y)];
      const [A,B]=q(1.42,d),[C,D]=q(R,d),[E,F]=q(R,.405),[G,H]=q(1.42,.405);
      const c=key?face:['#d2bea1','#c2ae97','#d9c4a9','#d6c3ad'][i%4];
      quad(A,B,D,C,c,M.stone);quad(C,D,F,E,stone,M.stone);
      quad(E,F,H,G,stone,M.stone);quad(G,H,B,A,vein,M.stone);
      quad(A,C,E,G,vein,M.stone);quad(B,D,F,H,vein,M.stone);
      m.tri(P(0,-.218,9.47),arch(a,1.47,-.218),arch(b,1.47,-.218),i%2?night:'#315959',M.metal);
      if(i>0)quad(arch(a-.019,.31,-.232),arch(a+.019,.31,-.232),arch(a+.009,1.31,-.232),arch(a-.009,1.31,-.232),brass);
      const [X,Y,Z]=arch(mid,1.745,d-.012);
      if(i%2===1){
        diamond(X-u,Y-v,Z-z,key?.215:.133,key?.729:.395,key?light:salt);
        if(!key)diamond(X-u,Y-v-.049,Z-z,.071,.232,mint,M.glass);
      }
    }
    ring(30,1.28,1.46,-.452,salt,M.metal);
    ring(30,1.31,1.344,-.457,light,M.metal);
    ring(30,1.211,1.292,-.255,brass,M.metal);
    ring(30,.665,.693,-.244,mint,M.metal);
    ring(30,.896,.925,-.246,brass,M.metal);
    // 铜质时盘，表芯是一枚八角星。表针由活动门扇按本地环境时钟驱动。
    const clock=(i,r,d)=>P(Math.sin(i*Math.PI/12)*r,d,10.934+Math.cos(i*Math.PI/12)*2.39*r);
    for(let i=0;i<24;i++){
      m.tri(P(0,-.323,10.934),clock(i,.557,-.323),clock(i+1,.557,-.323),onyx,M.metal);
      quad(clock(i,.554,-.342),clock(i+1,.554,-.342),clock(i+1,.603,-.342),clock(i,.603,-.342),brass);
      if(i%2===0){
        const [x,y,h]=clock(i,.473,-.366);
        diamond(x-u,y-v,h-z,i%6===0?.042:.025,i%6===0?.118:.076,ivory);
      }
    }
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4,f=(ang,r,d)=>P(Math.cos(ang)*r,d,10.934+2.39*r*Math.sin(ang));
      const l=f(a-.63,.103,-.382),r=f(a+.63,.103,-.382),end=f(a,i%2?.193:.33,-.385),c=P(0,-.417,10.934);
      m.tri(l,end,c,i%2?mint:salt,M.metal);m.tri(c,end,r,i%2?onyx:mint,M.metal);
    }
    diamond(0,-.506,10.934,.054,.137,ivory);
    if(pk)m.pk(0);
  }
  // 铰链、门梃、两面浮雕和门环围绕同一根轴转，门开后净宽不随视角改变。
  function doorLeaves(m,u,v,z,open,pk,glow='#bfe8ff',id=''){
    const theta=Math.min(1,Math.max(0,open))*1.55,co=Math.cos(theta),sn=Math.sin(theta);
    const wood='#784939',edge='#4d3530',frame='#90573c',brass='#bd894b';
    const coast=['lake','beach','sea','brook'].includes(id),field=!!B[id]?.country,lunar=['cave','undergrove','academy'].includes(id);
    const enamel=coast?'#2b5266':field?'#6e4037':lunar?'#544369':id==='metro'?'#2b465d':'#325752';
    const moss=coast?'#4e8a96':field?'#b17a48':lunar?'#80628e':id==='metro'?'#567b91':'#547d71';
    if(pk)m.pk(pk);
    const hour=PP.env?.get?.()?.time?.hour??10.12;
    const hand=(angle,r,w,d,c)=>{
      const position=(a,b)=>[u+a*Math.sin(angle)+b*Math.cos(angle),v+d,z+10.934+2.39*(a*Math.cos(angle)-b*Math.sin(angle))];
      m.quad(position(-.112,0),position(.129,-w),position(r,0),position(.129,w),c,M.metal);
    };
    // 玩家从门前沿局部 +v 看向钟面，画面右边对应 -u。
    hand(-hour*Math.PI/6,.308,.042,-.463,'#eebb73');
    hand(-hour*Math.PI*2,.45,.024,-.479,'#fff0c8');
    for(const s of [-1,1]){
      const p=(x,d,h)=>[u+s*(1.3-x*co-d*sn),v-x*sn+d*co,z+h];
      const panel=(x,y,w,h,d,color,mat=M.plank)=>m.quad(p(x,d,y),p(w,d,y),p(w,d,h),p(x,d,h),color,mat);
      const beam=(x,y,w,h,d,t,color,mat=M.plank)=>{
        panel(x,y,w,h,d,color,mat);panel(x,y,w,h,t,color,mat);
        for(const a of [x,w])m.quad(p(a,d,y),p(a,t,y),p(a,t,h),p(a,d,h),color,mat);
        for(const b of [y,h])m.quad(p(x,d,b),p(w,d,b),p(w,t,b),p(x,t,b),color,mat);
      };
      beam(.009,.238,1.296,9.272,-.105,.001,edge);
      // 门扇内侧的止口跟左扇转动。合门后中央没有漏光的裂隙，正对门心也能推开。
      if(s===-1)beam(1.236,.237,1.344,9.27,.001,.028,edge);
      for(let i=0;i<4;i++)panel(.079+.303*i,.336,.374+.303*i,9.21,-.11,i%2?wood:'#824e38');
      for(const x of [.02,1.143])beam(x,.233,x+.144,9.274,-.154,-.112,frame);
      for(const [a,b] of [[.235,.714],[3.72,4.145],[8.86,9.277]])beam(.165,a,1.141,b,-.146,-.111,wood);
      for(const [a,b]of [[.83,3.46],[4.35,8.67]]){
        panel(.232,a,1.08,b,-.118,brass,M.metal);panel(.259,a+.082,1.054,b-.082,-.121,edge);
        panel(.297,a+.199,1.017,b-.199,-.124,enamel,M.metal);
        const c=(a+b)/2,half=(b-a)*.4;
        for(const d of [-1,1]) {
          m.tri(p(.652,-.13,c+half*d),p(.367,-.13,c),p(.652,-.183,c),moss,M.metal);
          m.tri(p(.652,-.13,c+half*d),p(.94,-.13,c),p(.652,-.183,c),a>3?moss:enamel,M.metal);
        }
        if(a>3){
          // 左右半扇各嵌一枚小景，旅居地的色泽随水岸、田野与夜洞变化。
          const pt=(x,h)=>p(.652+x,-.19,c+h);
          for(const s of [-1,1])for(let i=0;i<3;i++){
            const height=.15+i*.419,tip=coast?.29+.093*i:.696;
            m.quad(pt(0,height),pt(s*.091,height+.202),pt(s*(.245-.036*i),height+tip),pt(s*.161,height+.058),field?'#eec575':coast?'#99d1cb':lunar?'#c9a8cd':'#b7c68e',M.metal);
          }
          m.quad(pt(-.018,1.51),pt(.018,1.51),pt(.012,-.91),pt(-.012,-.91),'#c49d65',M.metal);
        }
        const q=(x,h)=>p(x,-.193,h+c);
        m.quad(q(.652,-half*.55),q(.575,a>3?-.412:0),q(.652,a>3?.09:half*.55),q(.729,a>3?-.412:0),'#deb872',M.metal);
      }
      for(const h of [.491,3.92,9.022]){
        panel(.012,h-.093,.65,h+.093,-.158,brass,M.metal);
        m.tri(p(.65,-.159,h-.093),p(.831,-.159,h),p(.65,-.159,h+.093),brass,M.metal);
      }
      beam(1.082,4.316,1.24,5.165,-.189,-.156,brass,M.metal);
      for(let j=0;j<10;j++){
        const ring=(k,r)=>p(1.159+Math.sin(k*Math.PI/5)*r,-.225,4.567+2.45*r*Math.cos(k*Math.PI/5));
        m.quad(ring(j,.131),ring(j+1,.131),ring(j+1,.092),ring(j,.092),'#eab762',M.metal);
      }
      beam(1.107,4.814,1.211,4.998,-.243,-.187,'#d29e58',M.metal);
    }
    if(open>.05){
      const d=v+(PP.DOORWAY?.pad??.012);
      m.quad([u-1.3,d,z+.2],[u+1.3,d,z+.2],[u+1.3,d,z+9.3],[u-1.3,d,z+9.3],glow,M.glow);
    }
    if(pk)m.pk(0);
  }
  function door(m, u, v, z, open, pk) { doorFrame(m, u, v, z, pk); doorLeaves(m, u, v, z, open ? 1 : 0, pk); }
  /* ---------- 各地的地标 ---------- */
  // 工坊统一按第一人称站立高度 7.8 留净空。所有家具在墙边，正中能原路走回前院。
  // 磨坊南墙的小风轮。轨迹在门楣以上，沿桨骨铺亚麻帆，两道靛蓝扎带。
  function windSails(m,t,z) {
    const {u,v}=LMK, hub=z+18.6, south=v+3.96, wood='#825333', frame='#643c29';
    m.pk(PK.lmk);
    m.stem([u,v+1.8,hub],[u,south+.27,hub],.32,.21,wood,M.plank,10);
    for(let j=0;j<4;j++){
      const a=t*.31+.1*Math.sin(t*.69)+j*Math.PI/2, c=Math.cos(a),s=Math.sin(a);
      const p=(r,d,k=0)=>[u+c*r-s*d,south+d*.11+k,hub+(s*r+c*d)*2.3];
      m.stem(p(.06,0),p(3.34,0),.107,.063,wood,M.plank,7);
      m.stem(p(.79,.17),p(3.22,1.02),.029,.026,frame,M.plank,5);
      for(let i=0;i<8;i++){
        const r=.86+i*.29, w=.19+i*.101;
        const q=[p(r,.036),p(r+.29,.036),p(r+.29,w+.101),p(r,w)];
        const col=i===5?'#4c8283':i===7?'#d79e55':i%2?'#f0ddb4':'#ffefc6';
        m.quad(...q,col,M.cloth);m.quad(...q.reverse(),col,M.cloth);
        if(i%2)m.stem(p(r,0,.023),p(r,w+.063,.023),.025,.019,wood,M.plank,5);
      }
    }
    m.ball(u,south+.13,hub,.296,.63,'#a66138',M.plank,5,12);
    m.ball(u,south+.316,hub,.175,.347,'#e8b263',M.metal,5,9);
    m.pk(0);
  }
  // 工坊室内的漫反射范围与吊灯共用实物尺度。露天摊位只补工作案附近的光。
  const workrooms=new Map();
  function rooms(id){
    if(id==='metro')return local(id).sites.map(s=>s.room);
    const room=workroom(id);
    return room?[room]:[];
  }
  function workroom(id){
    if(local(id))return id==='metro'?local(id).sites.find(s=>s.id==='civic').room:local(id).lightRoom||null;
    if(workrooms.has(id))return workrooms.get(id);
    const site=B[id];
    if(!site)return null;
    const {u,v}=landmark(id),z=hAt(id,u,v);
    const barn=site.lmk==='barn',w=barn?4:3.35,d=barn?3:2.8;
    const room=site.country?{a:[u,v,1,0],b:[w,d,z,z+11.2],height:z+9.65,
      cover:site.lmk==='jars'?.48:1,bulb:[u,v-1.21,z+9.65]}:PP.WILDLANDS.room(id,u,v,z);
    workrooms.set(id,room);
    return room;
  }
  // 田园里可进的工作间。每栋房子的屋面、露台与外墙由 COTTAGES 补齐。
  function countryWorkshop(m,o,k,id){
    const {u,v}=LMK,z=o.z0;
    m.pk(PK.lmk);
    const barn=k==='barn',mill=k==='mill',open=k==='jars',w=barn?4:3.35,d=barn?3:2.8;
    const wood='#704930',cream='#f4dbac',brass='#dbaf66',blue='#477b80';
    const coffee=id==='coffee',plaster=coffee||id==='garden'||id==='farm';
    const trim=coffee?'#603528':id==='garden'?'#44725b':id==='orchard'?'#663432':id==='farm'?'#955337':barn?cream:wood;
    const wall=coffee?'#ffdfac':id==='garden'?'#ffe7bb':id==='farm'?'#eed4ad':barn?'#af5340':'#ad8057';
    const mat=plaster?M.flat:M.plank,roof=11.2;
    const box=(x,y,a,X,Y,b,c,mt=M.plank)=>m.box(u+x,v+y,z+a,u+X,v+Y,z+b,c,mt);
    const rod=(x,y,a,b,r,R,c,mt=M.metal,n=10)=>m.cyl(u+x,v+y,z+a,z+b,r,R,c,mt,n);
    const span=(x,y,a,X,Y,b,r,c)=>m.stem([u+x,v+y,z+a],[u+X,v+Y,z+b],r,r,c,M.plank,6);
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
      }
      box(-1.43,d-.22,9.55,1.43,d,roof,wall,mat);
    }
    for(const x of [-w,w])for(const y of [-d,d])box(x-.13,y-.13,0,x+.13,y+.13,roof,trim);
    if(id==='farm'||!PP.COTTAGES){
      m.gable(u-w-.3,v-d-.36,u+w+.3,v+d+.36,z+roof,4,'u',id==='orchard'?'#bd6f34':id==='garden'?'#326a61':id==='farm'?'#954c3b':open?'#ae8047':barn?'#66413b':'#486776',M.tile,.28,wall,mat);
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
    }
    PP.COTTAGES?.facade(m,id,{u,v,z,w,d,roof,wood,trim,cream,brass,box,rod,span});
    // 黄铜灯盘离桌面足够高，不会挤占门洞或挡住屋内的货架。
    const [lx,ly,lz]=workroom(id).bulb;
    const alloy='#95543a';
    const rim=(a,b,r,s,c,mt=M.metal)=>m.cyl(lx,ly,lz+a,lz+b,r,s,c,mt,12);
    box(-w,-1.3,roof-.1,w,-1.12,roof+.3,trim);
    rim(.81,roof-9.64,.036,.036,wood);
    rim(.58,.85,.15,.1,alloy);rim(.34,.6,.5,.12,alloy);rim(.25,.35,.51,.51,brass);
    rim(-.41,.26,.18,.245,'#ffda8c',M.glow);
    rim(-.52,-.41,.13,.22,alloy);rim(-.58,-.52,.08,.12,brass);
    for(let i=0;i<6;i++){
      const a=i*Math.PI/3,dx=Math.cos(a),dy=Math.sin(a);
      m.stem([lx+dx*.2,ly+dy*.2,lz-.42],[lx+dx*.275,ly+dy*.275,lz+.28],.019,.019,alloy,M.metal,4);
    }
    const front=d;
    for(const side of [-1,1]){
      const x=side*1.43;
      box(x-.14,front-.22,.06,x+.14,front+.22,9.75,trim,M.plank);
      box(x-.21,front-.25,.1,x+.21,front+.24,.84,'#85765c',M.stone);
      if(!PP.COTTAGES){
        box(x-.18,front+.2,6.25,x+.18,front+.52,7.31,'#ffcf77',M.glow);
        for(const lo of [6.14,7.31])box(x-.22,front+.18,lo,x+.22,front+.54,lo+.14,brass,M.metal);
      }
    }
    box(-1.78,front-.25,9.48,1.78,front+.26,9.92,trim,M.plank);
    // 后墙工作台、挂架和墙边原料。避免把可拾取面放在门口中央。
    const back=-d+.78;
    for(const x of [-1.37,1.37])for(const y of [back-.29,back+.29])box(x-.09,y-.09,.15,x+.09,y+.09,3.48,wood);
    box(-1.67,back-.47,3.48,1.67,back+.47,3.79,'#b38050',M.plank);
    if(coffee)PP.COTTAGES?.tasting?.(m,{u,v,z,w,d,back,wood,trim,cream,brass,box,rod,span});
    else for(let i=-2;i<=2;i++){
      const x=i*.59,top=4.55+H(i,4)*.75;
      if(mill){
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
    if(!coffee&&!open){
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
    if(mill){
      if(id==='farm')m.pk(7103);
      for(let i=0;i<2;i++)rod(-sideX,.4,.15+i*1.23,1.35+i*1.23,.82,.82,'#a69782',M.stone,16);
      m.pk(PK.lmk);
    }
    if(!coffee&&(open||barn||k==='cabin'))for(const sign of [-1,1])for(let j=0;j<3;j++){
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
    box(-1.06,-1,.155,1.06,1.85,.19,'#9f5447',M.cloth);
    for(const y of [-.91,-.77,1.56,1.7])box(-1.06,y,.19,1.06,y+.05,.205,cream,M.cloth);
    // 品鉴屋上方已有照亮拉花图的铜吊灯，避免第二盏灯底挤进正视图。
    if(!coffee){
      rod(0,0,10.2,roof+3.9,.045,.045,brass);
      rod(0,0,9.52,10.2,.32,.27,'#ffdb8c',M.glow,8);
      rod(0,0,10.2,10.55,.52,.12,blue);
    }
    m.pk(0);
  }
  // 每处取当地材料，按地形分组做灯帽。灯芯和交互范围保持原尺寸。
  // 岛上的工匠选用当地材料。透镜单独点亮，开关不重建整座塔。
  function lamp(m,id,x,y,z,i){
    if(id==='coffee')return PP.WILDLANDS.copperLight(m,[x,y,z]);
    if(B[id].country)return PP.COTTAGES.marker(m,id,x,y,z);
    PP.ATELIER.draw(m,'trail_'+id,x,y,z,1,i*2.648);
  }
  function rotor(m,x,y,z,angle){
    const p=(t,r,d=0)=>[x+Math.cos(t)*r,y+Math.sin(t)*r,z+4.89+d];
    for(let k=0;k<3;k++){
      const a=angle+k*Math.PI*2/3;
      m.stem(p(a,.05),p(a,.287),.014,.014,'#334956',M.metal,4);
      const pos=(dr,side,dh)=>[x+Math.cos(a)*dr-Math.sin(a)*side,y+Math.sin(a)*dr+Math.cos(a)*side,z+4.89+dh];
      for(let i=0;i<6;i++){
        const edge=t=>pos(.293+.071*Math.cos(t),.04,.166*Math.sin(t));
        m.tri(pos(.293,-.062,0),edge(i*Math.PI/3),edge((i+1)*Math.PI/3),k?'#e4572a':'#fff3cc',M.metal);
      }
    }
  }
  // 为洄游线选取有足够深度的水域，坐标仅供自然生境、鱼群与潜水巡检定位。
  const HABITATS={lake:[22,20],beach:[26,5],sea:[10,10]};
  const habitat=id=>local(id)?.habitat||HABITATS[id];
  // 礁盘保留每块沙底的真实水深。等距视图看到潮带断面，漫游时着色器将断面沿径向展开，
  // 在同一帧的海天远景上淡出。平面范围仍是实际海岸，地图、碰撞和钓点不往外延伸。
  function lagoon(m,id,wl){
    const reef=id==='sea',lip=new Map(),chart=new Map(),up=[0,0,1];
    const key=([u,v])=>u*128+v;
    // 图册的红色分量随水深线性衰减。片段着色反推原深度，不能在顶点提前截断深槽。
    const color=d=>[.424-.042*d,.79-(reef?.034:.037)*d,.751-(reef?.011:.019)*d];
    const border=([u,v])=>lip.has(u+','+v);
    function sample([u,v,z],rim=false){
      const k=key([u,v]),fixed=Number.isInteger(u)&&Number.isInteger(v);
      if(fixed&&chart.has(k))return chart.get(k);
      const angle=Math.atan2(v-C0[1],u-C0[0]);
      const offset=rim||(!fixed&&border([u,v]))?0:Math.hypot(u-C0[0],v-C0[1])-coastRadius(angle,id);
      const depth=Math.max(0,wl-z);
      const q={p:[u,v,wl],n:up,c:color(depth),edge:Math.max(-12,Math.min(0,offset)),angle,depth};
      if(fixed)chart.set(k,q);
      return q;
    }
    function face(a,b,c){
      m.triN(a.p,b.p,c.p,a.n,b.n,c.n,a.c,b.c,c.c,M.lake);
      // 海面不参加草木摆动或重面偏移。在空闲的 w 通道传递距礁坡的有符号格距。
      const i=m.w.length-3;
      m.w[i]=-32-a.edge;m.w[i+1]=-32-b.edge;m.w[i+2]=-32-c.edge;
    }
    function add(points){
      // 边界使用与岩底同一组二分交点。在潮线跨过海岛边缘时再补一个共用交点。
      for(const point of points){
        if(!Number.isInteger(point[0])||!Number.isInteger(point[1]))lip.set(point[0]+','+point[1],point);
      }
    }
    function seal(){
      const ordered=[...lip.values()].sort((a,b)=>Math.atan2(a[1]-C0[1],a[0]-C0[0])-Math.atan2(b[1]-C0[1],b[0]-C0[0]));
      function slice(a,b,wet){
        const start=p=>{
          const q=sample(p),side=wet?[Math.cos(q.angle),Math.sin(q.angle),0]:[0,0,-1];
          const base={...q,n:side,edge:0};
          return [base,{p:[p[0],p[1],wl-Math.max(.078,q.depth+.02)],n:side,edge:28,c:color(7.1)}];
        };
        const [A,C]=start(a),[B,D]=start(b);
        face(A,C,D);face(A,D,B);
      }
      for(let i=0;i<ordered.length;i++){
        const a=ordered[i],b=ordered[(i+1)%ordered.length],wet=a[2]<wl;
        if(wet!==(b[2]<wl)){
          const t=(wl-a[2])/(b[2]-a[2]),p=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,wl];
          if(t>0)slice(a,p,wet);
          if(t<1)slice(p,b,!wet);
        }else slice(a,b,wet);
      }
    }
    return {add,seal,face,sample,border};
  }
  /* 水面裁到地形三角形的水线，不让整块方格水片铺上岸。 */
  function waterTri(m, points, level, color, mat, bay) {
    const clipped=[],depths=[],ice=mat===M.pice;
    // 冰面顶点共享同一水位。用湖床的实际深度决定蓝冰、浅滩和薄雪交界。
    for(let i=0;i<points.length;i++){
      const a=points[i],b=points[(i+1)%points.length],ain=a[2]<level,bin=b[2]<level;
      if(ain){
        clipped.push(bay?bay.sample(a):[a[0],a[1],level]);
        if(ice)depths.push(level-a[2]);
      }
      if(ain!==bin){
        const t=(level-a[2])/(b[2]-a[2]);
        const p=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,level];
        clipped.push(bay?bay.sample(p,bay.border(a)&&bay.border(b)):p);
        if(ice)depths.push(0);
      }
    }
    if(bay){
      for(let i=1;i+1<clipped.length;i++)bay.face(clipped[0],clipped[i],clipped[i+1]);
      return;
    }
    if(!ice){
      for(let i=1;i+1<clipped.length;i++)m.tri(clipped[0],clipped[i],clipped[i+1],color,mat);
      return;
    }
    const tone=depths.map(x=>mix('#e5f2fa','#4689ab',Math.min(1,Math.pow(x/2.57,.643))));
    const up=[0,0,1];
    for(let i=1;i+1<clipped.length;i++)m.triN(clipped[0],clipped[i],clipped[i+1],up,up,up,tone[0],tone[i],tone[i+1],mat);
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
    const stones=['#ada18c','#c6b59b','#b7aea0'];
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
    const way=roads(id);
    for(let j=1;j<way.length;j++){
      const a=way[j-1],b=way[j],dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy),n=Math.ceil(len/.76),angle=Math.atan2(dy,dx);
      for(let i=0;i<n;i++){
        const seed=i+j*110+LIST.indexOf(id)*311,t=(i+.45)/n;
        for(let k=-1;k<=1;k++){
          const w=k*.64+.13*(H(seed,k)-.5),l=k*.1,x=a[0]+dx*t+(l*dx-w*dy)/len,y=a[1]+dy*t+(l*dy+w*dx)/len;
          // 车道、窄踏石、果树下的碎砾、牧草间的泥路采用不同步幅和砌法。
          const roll=H(seed,k+43);
          if(id==='farm'){
            if(!k)continue;
            const cs=Math.cos(angle),sn=Math.sin(angle);
            const railX=a[0]+dx*t-k*.57*sn,railY=a[1]+dy*t+k*.57*cs;
            const point=(l,r)=>{const q=railX+l*cs-r*sn,w=railY+l*sn+r*cs;return [q,w,floor(q,w)+.033];};
            const shade=mix('#94734b','#d6aa72',roll*.54);
            m.quad(point(-.39,-.071),point(.39,-.064),point(.39,.05),point(-.39,.07),shade,M.soil);
            if(roll>.31)slab(x+k*.23,y,.071+roll*.085,.083,angle,seed+k,'#ad9473');
          }else if(id==='garden'){
            if(k)continue;
            slab(x+.13*Math.sin(i*1.56),y,.47+roll*.1,.7,angle,seed,roll>.47?'#dbc19c':'#b7bfa9');
          }else if(id==='orchard'){
            if(roll>.42)slab(x,y,.22+roll*.13,.19+.12*roll,angle,seed+k,roll>.65?'#ce9881':'#ebccaa');
            for(let fl=0;fl<4;fl++){
              const u=x+H(seed,fl+1)*.7-.35,v=y+H(seed,fl+10)*.53-.26,z=floor(u,v)+.046;
              m.tri([u-.046,v,z],[u+.031,v-.037,z],[u+.043,v+.063,z+.012],fl%2?'#fff2ce':'#f3ad99',M.flat);
            }
          }else if(!k&&roll>.46)slab(x,y,.25+roll*.22,.33,angle,seed,'#beac86');
        }
      }
    }
    const grass=o.season==='autumn'?['#969550','#bca55a','#d29850']:['#598549','#87a958','#abc762'];
    if(!o.snowy){
      // 高树下方的灌丛收在路径转折及工坊边界，给动物留出可辨识的轮廓。
      for(const [cx,cy] of [[13,31],[16,27],[23,24],[12,38],[32,39],[38,32],[35,22],[26,19]]){
        for(let k=0;k<3;k++){
          const u=cx+(k-1)*1.08,v=cy+H(cx,k)*.9,z=h(u,v);
          if(z<(B[id].wl??-99)+.4||!inside(u,v,2,id))continue;
          const r=k===1?1.26:.84,ht=r*1.14;
          if(PP.COUNTRY3D?.reserve(id,u,v,r+.3))continue;
          PP.WILDLANDS.spray(m,[u,v,z+ht*.38],r,ht,mix(grass[k],'#375f46',.4),cx*31+k,true);
          for(let j=0;j<4;j++){
            const a=H(j+k,cx)*6.28;
            m.ball(u+Math.cos(a)*r*.72,v+Math.sin(a)*r*.72,z+ht*1.28,.084,.11,o.season==='autumn'?'#c5704d':'#f8d7c2',M.flat,3,5);
          }
        }
      }
    }
    for(let i=0;i<510;i++){
      const x=12+H(i,711)*25,y=21+H(i,712)*24,d=trailAt(x,y,id).d;
      if(PP.COUNTRY3D?.reserve(id,x,y,.4))continue;
      if(d<1.1||Math.hypot(x-30,y-28)<5.5||!inside(x,y,1,id)||h(x,y)<(B[id].wl??-99)+.22)continue;
      if(d>2.8&&vn(x*.48,y*.48,51)<.44)continue;
      const color=grass[i%3],size=.32+H(i,710)*.52;
      if(o.snowy||i%6===0){
        for(let k=0;k<3;k++){
          const u=x+H(i,k+6)*.55,v=y+H(i,k+12)*.56,r=.026+H(i,k+19)*.084;
          const z=floor(u,v)+.027;
          m.tri([u-r,v,z],[u+r,v-r*.4,z],[u,v+r*.9,z+.03],stones[(i+k)%3],M.stone);
        }
        if(o.snowy)continue;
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
    const site=local(id);
    if(site){
      const m=site.build(o);
      m.at(0,0,0);m.pk(0);
      if(id==='metro')doorFrame(m,GATE.u,GATE.v,site.height(GATE.u,GATE.v-1.5),PK.gate);
      return m;
    }
    const b = B[id], m = new Mesh(), STEP = 1.0, temperate = temperateZone(id);
    const snowy = !!b.snowy || !!(o.snow && temperate), leaf = (o.season === 'autumn' && temperate && !snowy) ? ['#b99364', '#bd8262', '#c7ad72', '#929775'] : ['#729266', '#89a576', '#a1b789', '#68895f'];
    const oo = { view:SPAWN, season: temperate ? o.season : 'summer', snow: snowy, leaf, snowy, dry: id === 'savanna' || id === 'desert' };
    const surfaces=new Map();
    const bay=id==='beach'||id==='sea'?lagoon(m,id,b.wl):null;
    const h = (u,v)=>hAt(id,u,v), col = (u, v, z) => {
      if (snowy || (b.snowAbove && z >= b.snowAbove)) return mix('#dde7ed', '#f2f5f4', vn(u * 0.16, v * 0.16, 77));
      if (b.snowAbove && z > b.snowAbove - 3) {
        const frost=mix('#dde7ed','#f2f5f4',vn(u*.16,v*.16,77));
        return mix('#829075',frost,sm((z+3-b.snowAbove)/3));
      }
      // 大块渐变的草色和泥土，避免每格一种颜色的棋盘。
      const values=vn(u*.19,v*.19,63)*.66+vn(u*.51,v*.51,77)*.34;
      if(bay){
        const shell=id==='beach',sun=.5+.5*Math.sin(.741*u+.57*v+4.18*values);
        const sand=mix(shell?'#cb9766':'#c8997c',shell?'#ffe6ae':'#ffe7c5',sm(.764*values+.236*sun));
        const moss=PP.WILDLANDS.duneTint(id,u,v);
        const dry=sm(Math.min(1,Math.max(0,(z-b.wl-.145)*1.961)));
        const mulch=mix('#a57b50',shell?'#a3bd61':'#99bc74',sm(.69*values+.31*sun));
        return mix(sand,mulch,sm(moss)*dry*(.64+.29*values));
      }
      if(id==='cave'){
        const drip=knoll(u,v,13.4,21.8,6.73,6.481,1)+knoll(u,v,29,12.6,5.562,5.513,1);
        const stone=mix('#514f65','#a7866c',sm(values));
        return mix(stone,mix('#415666','#789792',sm(values)),drip*.821);
      }
      if(id==='undergrove'){
        const shadow=knoll(u,v,26.72,40.07,3.29,4.11,1)+knoll(u,v,20.44,41.71,3.29,3.46,1);
        return mix(mix('#304350','#74977d',sm(values)),'#393650',shadow*.562);
      }
      if(id==='desert')return mix('#cd8b59','#f0d198',sm(values*.64+.18+.16*Math.sin(.9*u+.37*v+2*values)));
      if(id==='forest'){
        // 林下阴坡偏青，根盘向阳的一面被苔藓和枯叶染黄。
        const mound=Math.min(1,Math.max(0,(z-.3)*.267)),fall=oo.season==='autumn';
        return mix(fall?'#665d40':'#315f54',fall?'#dda652':'#abc456',sm(.73*values+.27*mound));
      }
      if(id==='meadow'){
        const streak=.5+.5*Math.sin(v*.75+.36*u+1.52*Math.sin(u*.36)+2.55*values);
        const light=oo.season==='autumn'?'#edbb65':oo.season==='spring'?'#c0db76':'#d2da6c';
        return mix(oo.season==='autumn'?'#8e7941':'#568857',light,sm(.65*values+.22*streak+.13*Math.min(1,z*.233)));
      }
      if(id==='academy')return mix('#386766',oo.season==='autumn'?'#c69a66':'#8faf7b',sm(values));
      if(id==='savanna'){
        const streak=.5+.5*Math.sin(.961*v-.397*u+2.591*values);
        return mix('#a67245','#e4c96c',sm(.593*values+.315*streak+.092*Math.min(1,z*.411)));
      }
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
      const distance=Math.min(trailAt(x,y,id).d,Math.hypot(x-landmark(id).u,y-landmark(id).v)-4.3);
      const spread=id==='meadow'?1.04:id==='forest'?1.37:1.65;
      const blend=1-sm(Math.max(0,Math.min(1,(distance-.56+vn(x*.7,y*.7,9)*.53)/spread)));
      const shades=PP.WILDLANDS.pathTints[id];
      const road=shades?mix(shades[0],shades[1],.27+.48*vn(x*.57,y*.57,38)):mix(b.soil,'#e0c496',.38+.34*vn(x*.57,y*.57,38));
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
      const z00 = h(u, v), z10 = h(u + STEP, v), z11 = h(u + STEP, v + STEP), z01 = h(u, v + STEP), zc = (z00 + z10 + z11 + z01) / 4;
      // 使用整个网格一致的基材，顶点涂色、沉积与节理由真实高度、坡度和水线控制。
      const mt=snowy?M.snow:['desert','beach','sea','cave'].includes(id)?M.soil:M.grass;
      const points = edgeClip([[u, v, z00], [u + STEP, v, z10], [u + STEP, v + STEP, z11], [u, v + STEP, z01]], h, inside);
      if(bay)bay.add(points);
      for (let j = 1; j + 1 < points.length; j++) {
        const verts=[points[0],points[j],points[j+1]];
        const samples=verts.map(surface);
        const colors=samples.map(s=>s.color);
        const normals=samples.map(s=>s.normal);
        m.triN(...verts,...normals,...colors,mt);
      }
      if (b.wl != null && (bay?points.some(p=>p[2]<b.wl):Math.min(z00,z10,z11,z01)<b.wl) && (!b.wet || b.wet(cu, cv))) {
        const depth=Math.min(1,Math.max(0,b.wl-zc)/2.8);
        const wc=bay?null:b.ice?'#c9dfe8':mix('#8ab5ad','#578e9c',depth);
        const wm=b.ice?M.pice:M.lake;
        for (let j = 1; j + 1 < points.length; j++) waterTri(m, [points[0], points[j], points[j + 1]], b.wl, wc, wm,bay);
      } }
    if(bay)bay.seal();
    const NR = 144; for (let k = 0; k < NR; k++) { const t0 = (k / NR) * 6.2832, t1 = ((k + 1) / NR) * 6.2832, r0 = coastRadius(t0,id), r1 = coastRadius(t1,id), P = (t, r, z) => [C0[0] + Math.cos(t) * r, C0[1] + Math.sin(t) * r, z], e0 = h(...P(t0, r0, 0).slice(0, 2)), e1 = h(...P(t1, r1, 0).slice(0, 2));
      const rings = [[1, 0], [0.98, -4], [0.92, -11], [0.78, -20], [0.52, -32], [0.14, -44]]; for (let i = 0; i + 1 < rings.length; i++) { const [a, za] = rings[i], [bb, zb] = rings[i + 1]; m.quad(P(t0, r0 * a, e0 + za), P(t1, r1 * a, e1 + za), P(t1, r1 * bb, e1 + zb), P(t0, r0 * bb, e0 + zb), mix(b.soil, '#aaa69a', 0.25 + vn(k * 0.15, i * 0.7, 2) * 0.3), ROCK); }
      if(!bay&&b.wl!=null&&e0<b.wl&&e1<b.wl&&(!b.wet||b.wet(...P((t0+t1)/2,(r0+r1)/2,0).slice(0,2)))){
        m.quad(P(t0,r0,e0),P(t1,r1,e1),P(t1,r1,b.wl),P(t0,r0,b.wl),'#82a9af',b.ice?M.pice:M.flat);
      }
      if (k % 7 === 0 && !snowy && !b.dark && !['desert', 'beach', 'sea'].includes(id)) {
        const sw0 = m.sway; m.sway = 0.35; let p = P(t0, r0 * 0.995, e0 - 0.2);
        for (let j = 0; j < 5; j++) { const q = [p[0] + Math.cos(t0) * 0.07 + Math.sin(j + k) * 0.08, p[1] + Math.sin(t0) * 0.07, p[2] - 0.8 - H(k, j) * 0.45]; m.stem(p, q, 0.035, 0.025, '#718369', M.leaf, 3); m.leaf(q, t0 + (j % 2 ? 0.7 : -0.7), -0.4, 0.48, '#829a71', 0.35); p = q; }
        m.sway = sw0;
      } } // 岩根边上垂下来的草藤
    // 门 + 一条小路
    const gz = h(GATE.u, GATE.v - 1.5); doorFrame(m, GATE.u, GATE.v, gz, PK.gate);
    if(b.country&&id!=='coffee')trailGarden(m,id,oo,h);
    for (const [i,[x, y]] of lamps(id).entries()) {
      m.pk(PK.lamp+i);
      lamp(m,id,x,y,h(x,y),i);
      m.pk(0);
    }
    // 地标
    const bench=landmark(id),dens=(residents[id]||[]).map((_,i)=>den(id,i));
    const open=!b.country&&!['beach','sea','lake'].includes(id)?clearing(id,dens):null;
    const lz=h(bench.u,bench.v),workOptions={z0:lz,...oo};
    if(b.country)countryWorkshop(m,workOptions,b.lmk,id);
    else PP.WILDLANDS.workshop(m,id,workOptions,bench,PK,(x,y)=>meshFloor(x,y,h));
    // 草木：按密度撒，不长在路上、门口、地标边上、水里
    const farmCore=(u,v,pad)=>id==='coffee'&&u>9.57-pad&&u<38.4+pad&&v>17.55-pad&&v<42.7+pad;
    const okAt = (u, v, pad) => !farmCore(u,v,pad) && !(b.country && PP.COUNTRY3D?.reserve(id,u,v,pad+.32)) && (b.country?!(u>16-pad&&u<24+pad&&v>29-pad&&v<36+pad):!dens.some(([x,y])=>Math.hypot(u-x,v-y)<2.66+pad)) && inside(u, v, 2 + Math.max(0, pad * 0.3)) && trailAt(u,v,id).d > pad + 1.5 && Math.hypot(u - GATE.u, v - GATE.v + 2) > pad + 3 && Math.hypot(u-bench.u,v-bench.v) > pad + 7 && !(b.wl != null && h(u, v) < b.wl + 0.25);
    // 原来的种树循环误放在单行注释后面，整片风景从未真正种过树。
    // 成群的高树与幼树间留空地；最多 36 棵，避免重新生成碰撞时暴涨。
    const nT = Math.min(id === 'jungle' || id === 'forest' ? 32 : id === 'lake' ? 34 : 36, Math.round(Math.PI * RAD * RAD * b.dens)), planted = [];
    woods.set(id,planted);
    let glade=-1;
    for (let i = 0; i < nT * 22 && planted.length < nT; i++) {
      const group = i % 7, a = group * 0.89 + 0.15, radius = 14 + H(group, 49) * 6;
      // 两株栎树框住入口，转弯后露出桦树根台。西侧栎树贴近林径，留出根系净宽。
      const stand=id==='forest'?forestEdge[i]:null,birch=stand?.[2]==='birch';
      const u=stand?stand[0]:24+Math.cos(a)*radius+(H(i,51)-.5)*14;
      const v=stand?stand[1]:24+Math.sin(a)*radius+(H(i,52)-.5)*14;
      if(!b.country){
        // 门口至工坊、驻留动物分别留出视廊，截掉挡住主体的树干，树冠仍可垂入构图。
        const obscures=(x,y,r,far=1.02)=>{
          const dx=x-SPAWN.u,dy=y-SPAWN.v,d=dx*dx+dy*dy;
          const t=((u-SPAWN.u)*dx+(v-SPAWN.v)*dy)/d;
          return t>-.05&&t<far&&Math.hypot(SPAWN.u+t*dx-u,SPAWN.v+t*dy-v)<r;
        };
        // 花坡上的幼鹿、沙丘的驼峰和草原上的角都要有完整轮廓。也要避开头顶正后方的树干。
        if(id==='meadow'&&obscures(dens[0][0],dens[0][1],2.06,2.33))continue;
        if(id==='academy'&&obscures(instrument[0],instrument[1],2.341,2.1))continue;
        if(id==='desert'&&obscures(dens[0][0]-1.076,dens[0][1],2.3,3.41))continue;
        if(id==='savanna'&&dens.some(([x,y],j)=>obscures(x+(j?-.27:1.76),y,j?3.47:3.23,4.54)))continue;
        if(obscures(bench.u,bench.v,2.15)||(open?open(u,v)<(birch?.54:.82):dens.some(([x,y])=>obscures(x,y,1.51))))continue;
      }
      if (!okAt(u,v,stand&&i===2?1.08:1.9) || lamps(id).some(([x,y])=>Math.hypot(x-u,y-v)<1.65) || Math.hypot(u-bench.u,v-bench.v) < 11.5 || planted.some((p) => Math.hypot(p[0] - u, p[1] - v) < 2.8)) continue;
      const r = H(i, 53); let acc = 0, sp = b.trees[0][0];
      for (const [s, w] of b.trees) { acc += w; if (r <= acc) { sp = s; break; } }
      if (id === 'desert') sp = Math.hypot(u - 15, v - 18) < 7 ? 'palm' : 'cactus';
      if(stand)sp=stand[2];
      if(birch)glade=planted.length;
      const height = (planted.length % 4 === 0 ? 6 : 9) + H(i, 54) * 7;
      m.pk(PK.tree+planted.length);
      // 路边幼树给行人和灯笼留出视线，树干位置与拾取编号保持原样。
      const clearance=Math.min(trailAt(u,v,id).d-1.6,...lamps(id).map(([x,y])=>Math.hypot(x-u,y-v)-.53));
      const floor=(x,y)=>meshFloor(x,y,h);
      PP.WILDLANDS.tree(m,id,sp,[u,v,floor(u,v)],height,clearance,i*7+3,birch?{...oo,glade:true}:oo,floor);
      planted.push([u,v,sp,h(u,v)]);
      m.pk(0);
    }
    if(b.country)for (let i = 0; i < 240; i++) {
      const cluster = Math.floor(i / 8) + LIST.indexOf(id)*31, cx = 24 + (H(cluster, 61) - 0.5) * 45, cy = 24 + (H(cluster, 62) - 0.5) * 45;
      const u = cx + (H(i, 64) - 0.5) * 5, v = cy + (H(i, 65) - 0.5) * 5;
      if (!okAt(u, v, 0)) continue;
      let kk = b.under[Math.floor(H(cluster, 63) * b.under.length)];
      if (kk === 'reed') kk = 'grass'; // 芦苇交给真正的岸线分布。
      if (snowy && kk !== 'rock') continue;
      under(m, oo, kk, u, v, h(u, v), i);
    }
    if (b.country) {
      if(id==='coffee')PP.WILDLANDS.highland(m,{
        floor:(x,y)=>meshFloor(x,y,h),inside,landmark:bench,dens,trees:planted,way:roads(id),lamps:lamps(id),
        dist:(x,y)=>trailAt(x,y,id).d,seed:LIST.indexOf(id)+1
      });
      PP.COUNTRY3D?.build(m,id,(x,y)=>meshFloor(x,y,h),{...oo,state:PP.COUNTRY?.state});
      m.pk(0);
    } else {
      PP.WILDLANDS.ground(m,id,oo,{
        floor:(x,y)=>meshFloor(x,y,h),inside,landmark:bench,dens,valid:okAt,dist:(x,y)=>trailAt(x,y,id).d,wl:b.wl,
        seed:LIST.indexOf(id)+1,trees:planted,treePK:PK.tree,way:roads(id),lamps:lamps(id),open,glade,
        court:id==='academy'?court:null,instrument:id==='academy'?instrument:null,swatch:(x,y)=>surface([x,y,h(x,y)])
      });
      if(habitat(id))PP.WILDLANDS.dive(m,id,{center:habitat(id),inside,radius:a=>coastRadius(a,id),floor:(x,y)=>meshFloor(x,y,h),wl:b.wl,season:oo.season,snowy:oo.snowy});
    }
    return m;
  }
  /* 会动的：鸟在天上绕、蝴蝶、萤火、水里的鱼、海边的螃蟹、湖里的野鸭、青蛙、海龟 */
  // 地表气候按环境和岛屿纬度取值。夜间、雨雪或大风时，蝶群和蜜蜂会收翅。
  const temperateZone=id=>id!=='coffee'&&(B[id].country||['forest','meadow','lake','mountain','academy','brook'].includes(id));
  function flightWeather(id,o){
    const env=PP.env?.get?.(),fx=env?.fx||{},phase=o.phase??env?.time?.phase??'day';
    const snowy=!!B[id].snowy || temperateZone(id) && (o.snowy??o.snow??((o.season??PP.season?.())==='winter'||fx.snow>.3));
    const storm=!!fx.storm||fx.rain>.42||fx.wind>.81;
    return {phase,snowy,birds:phase!=='night'&&!storm,insects:phase==='day'&&!storm&&!snowy};
  }
  // 每群六尾沿洄游线分成前锋、同游小队和一尾落后的幼鱼。角度、侧向错位和深度各自独立。
  const SHOAL=[
    [0,.17,.076],[.728,-.64,-.112],[1.263,.839,.121],
    [1.891,-.23,-.063],[2.506,.69,.103],[3.107,-.78,-.11]
  ];
  function shoalPose(id,center,h,water,t,i){
    const school=Math.floor(i/6),index=i%6,[lag,lateral,level]=SHOAL[index];
    const sign=school===1?-1:1,outer=school===2,lake=id==='lake';
    const turn=school===0?.242:school===1?.201:.147;
    const beat=t*(.524+.057*school)+i*1.58;
    // 外圈顺着浅滩转向，深处两群鱼分层相向而行。
    const a=2.076*school+sign*(turn*t-lag*(outer?.611:school?.795:1)+.067*Math.sin(beat));
    const da=sign*(turn+.067*(.524+.057*school)*Math.cos(beat));
    const x=Math.cos(a),y=Math.sin(a),wave=.294*t+i*2.411,diagonal=Math.max(0,-.641*x+.763*y);
    const bank=lake?.581*diagonal*diagonal:id==='beach'?.431*(1-y)**2*.5:.41*(1-.63*x-.731*y);
    const slope=lake?1.162*diagonal*(.641*y+.763*x):id==='beach'?-.431*(1-y)*x:.41*(.63*y-.731*x);
    const r=(outer?4.084+bank:school?1.916:1.031)+lateral*(outer?.129:.213)+.063*Math.sin(wave);
    const dr=(outer?slope*da:0)+.063*.294*Math.cos(wave);
    const u=center[0]+x*r,v=center[1]+y*r;
    const dx=dr*x-da*y*r,dy=dr*y+da*x*r;
    const mesh=meshFloor(u,v,h),depth=water-Math.max(mesh,h(u,v));
    if(depth<1.093||!inside(u,v,1,id))return;
    const vertical=t*.479+lag*4.63+school*1.947;
    const fraction=(outer?.518:school?.714:.224)+level+.072*Math.sin(vertical);
    const z=water-.49-(depth-1.091)*fraction;
    // 在前方一小段采样坡度，切线算偏航，保持摆尾、升沉与鱼头朝向一致。
    const forward=meshFloor(u+.198*dx,v+.198*dy,h),s=(forward-mesh)/.198;
    const dz=s*fraction-.479*.072*Math.cos(vertical)*(depth-1.091);
    const pitch=.41*Math.tanh(Math.atan2(dz*.408,Math.hypot(dx,dy))/.41);
    return {u,v,z,pitch,yaw:Math.atan2(dy,dx),school,size:index?.4:.65};
  }
  function dyn(id, o = {}) {
    const inside = (u,v,pad=0) => { const du=u-C0[0],dv=v-C0[1]; return Math.hypot(du,dv)<coastRadius(Math.atan2(dv,du),id)-pad; };
    const b = B[id] || B.forest, m = new Mesh(), t = o.t ?? performance.now() / 1000, A = PP.AQUA, F = b.fauna || [], h = (u, v) => hAt(id, u, v);
    m.capturePet=o.capturePet;
    const weather=flightWeather(id,o);
    if(!o.remote)doorLeaves(m,GATE.u,GATE.v,h(GATE.u,GATE.v-1.5),o.open||0,PK.gate,undefined,id);
    if(local(id)){
      local(id).dyn(m,{...o,...weather,t});
      m.at(0,0,0);m.pk(0);
    }
    for(const [i,[x,y]] of lamps(id).entries()){
      const z=h(x,y);
      m.pk(PK.lamp+i);
      if(id==='antarctic'){
        const wind=Math.max(0,Math.min(1,o.wind??PP.env?.get?.()?.fx?.wind??.23));
        rotor(m,x,y,z,i*2.648+t*(.29+wind*5.3));
      }
      if(!(o.lampsOff & (1<<i))){
        if(local(id)||b.country)m.cyl(x,y,z+3.36,z+4.05,.259,.319,'#ffdb91',M.glow,8);
        else PP.ATELIER.draw(m,'lens_'+id,x,y,z,1,i*2.648);
      }
      m.pk(0);
    }
    if (b.country) {
      if (id==='farm') windSails(m, t, h(LMK.u,LMK.v));
      PP.COUNTRY3D?.dyn(m,id,h,{...o,...weather,t,state:PP.COUNTRY?.state});
      m.pk(0);
    }
    wildlife(m,id,t,o.player);
    if (weather.birds&&F.includes('bird')) for(let i=0;i<5;i++){
      const a=t*.15+i*1.3,r=10+i*2.5,x=24+Math.cos(a)*r,y=24+Math.sin(a)*r,z=22+i*1.61+Math.sin(t+i)*.72+
        // 鸟从桨叶、风向标和学院塔尖上方掠过，不会穿过屋顶。
        (id==='farm'?11:id==='pasture'?9:id==='academy'?8:id==='orchard'?4:0);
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
    if(weather.insects&&F.includes('fly'))for(let i=0;i<10;i++){
      const a=t*.5+i*2,u=C0[0]-10+(i%5)*5+Math.cos(a)*1.4,v=C0[1]-6+Math.floor(i/5)*12+Math.sin(a*1.3)*1.4;
      // 轨道中心在花圃边。绕过屋舍和农具，水面上不钻进岸坡。
      if((Math.abs(u-landmark(id).u)<5.3&&Math.abs(v-landmark(id).v)<4.9)||(b.country&&PP.COUNTRY3D?.solid(id,u,v,.32)))continue;
      const z=Math.max(h(u,v),b.wl??-10)+1.64+Math.sin(t*1.7+i)*.48,open=.63+.54*Math.sin(t*16+i);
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
    if((b.dark||weather.phase!=='day')&&F.includes('glowfly'))for(let i=0;i<30;i++){
      const u=C0[0]+Math.sin(i*2.3+t*.2)*16,v=C0[1]+Math.cos(i*1.7+t*.17)*16;
      if(Math.abs(u-landmark(id).u)<5.3&&Math.abs(v-landmark(id).v)<4.9)continue;
      const z=Math.max(h(u,v),b.wl??-10)+1.5+Math.sin(t+i)*.8,l=.5+.5*Math.sin(t*2+i);
      m.stem([u,v-.042,z],[u,v+.05,z+.03],.023,.012,'#30515b',M.flat,4);
      m.ball(u,v-.04,z,.028+.018*l,.067+.044*l,l>.27?'#a8ffd8':'#628c74',l>.27?M.glow:M.flat,3,5);
      for(const d of [-1,1])m.tri([u,v+.016,z],[u+.071*d,v-.025,z+.08*Math.sin(t*23+i)],[u+.046*d,v+.048,z+.012],'#abcbd0',M.flat);
    }
    if(o.bob){
      const {u,v,z,ice,dip,ph}=o.bob, base=z+.12-dip;
      m.at(0,0,0);m.pk(0);
      if(ice){
        // 浅色冰屑、湿漉漉的冰缘和深色孔心。留在原可站立的冰面上。
        m.ball(u,v,z+.030,.51,.027,'#e2f1f1',M.flat,3,21);
        m.ball(u,v,z+.053,.454,.03,'#4a8198',M.flat,3,21);
        m.ball(u,v,z+.077,.371,.021,'#1d5163',M.flat,3,21);
        for(let i=0;i<11;i++){const a=i*2.4,r=.47+.09*Math.sin(i*3.4);m.ball(u+r*Math.cos(a),v+r*Math.sin(a),z+.077,.062,.054,'#d9f7fc',M.flat,2,4);}
      }
      m.stem([u,v,base-.29],[u,v,base+.62],.021,.018,'#312336',M.flat,5);
      m.ball(u,v,base-.015,.141,.142,'#fff2cd',M.flat,4,9);
      m.ball(u,v,base+.145,.135,.149,'#d5432d',M.flat,4,9);
      m.ball(u,v,base+.61,.05,.083,'#ffa148',M.glow,3,6);
      const w=ph==='bite'||ph==='nibble'?1.8:.68;
      for(let i=0;i<3;i++){
        const a=t*w+i*.333,x=a-Math.floor(a);
        if(x>.73)continue;
        const r=.168+x*(ice?.247:1.04);
        for(let k=0;k<8;k++){
          const p=t*.4+k*Math.PI*.25,h=z+(ice?.104:.064);
          m.stem([u+r*Math.cos(p),v+r*Math.sin(p),h],[u+r*Math.cos(p+.49),v+r*Math.sin(p+.49),h],.016*(1-x),.008*(1-x),'#b1e5de',M.flat,3);
        }
      }
    }
    if (!A) return m;
    function shoal(kind,u,v,z,yaw,len,pose){
      if(!o.schoolGPU||pose.grounded||pose.roll||pose.sway!=null||kind==='gardeneel'){
        A.put(m,kind,u,v,z,yaw,len,pose);return;
      }
      const template=A.tpl(kind,pose.lod??1,pose.coat);
      (m.school||=[]).push({id:kind,u:u+(m.ox||0),v:v+(m.oy||0),z:z+(m.oz||0),
        yaw,len,pose,template,pick:m.pick||0});
    }
    if(o.bite){
      const q=o.bite;
      shoal(q.id,q.u,q.v,q.z,q.yaw,q.len,A.bitePose?A.bitePose(q,t):{lod:1,phase:t*10,wag:q.wag});
    }
    if (F.includes('fish') && b.wl != null) {
      const marine=id!=='lake',center=habitat(id);
      for(let i=0;i<18;i++){
        const p=shoalPose(id,center,h,b.wl,t,i);
        if(!p)continue;
        const {u,v,z,pitch,yaw,size,school}=p;
        const fish=marine?(school===1?'puffer':'reef'):['minnow','crucian','carp'][school];
        const pose={pitch,wag:.16,phase:t*8+i*.3,lod:0,tint:marine?[[.86,1.04,1.12],[1.12,1.02,.8],[1.07,.92,.94]][school]:null};
        if(A.swim)A.swim(fish,pose,size,t,i*.97);
        shoal(fish,u,v,z,yaw,size,pose);
      }
      for (let i = 0; i < 5; i++) {
        const a = i * 1.7, u = center[0] + Math.cos(a) * 4.1, v = center[1] + Math.sin(a) * 3.1, z = h(u, v);
        if (!inside(u, v, 1) || b.wl - z < 0.7) continue;
        shoal(i % 2 ? 'mussel' : 'shrimp', u, v, z + 0.16, a, 0.45, { lod: 0, phase: t * 3 + i });
      }
    }
    if (F.includes('duck') && b.wl != null) for (let i = 0; i < 3; i++) { const a = t * 0.08 + i * 0.4, u = 22 + Math.cos(a) * 3.2, v = 22 + Math.sin(a) * 2.7; if (h(u, v) < b.wl - 0.3) shoal(i ? 'duckF' : 'duckM', u, v, b.wl - 0.05, a + 1.57, i === 2 ? 0.6 : 1.1, { lod: 1 }); }
    if (F.includes('frog')) for (let i = 0; i < 3; i++) { let u = 17 + i * 5, v = 29, z = h(u, v); for (let j = 0; b.wl != null && z < b.wl && j < 8; j++) { v += 0.6; z = h(u, v); } const hop = Math.pow(Math.max(0, Math.sin(t * 0.8 + i * 2)), 30); if (b.wl == null || z > b.wl - 0.1) shoal('frog', u, v, z + hop * 0.6, i, 0.7, { lod: 1 }); }
    if(F.includes('crab'))for(const c of shoreWalks(id)){
      const phase=t*(.62+c.size*.18)+c.phase,twist=Math.cos(phase),d=Math.sin(phase)*c.span;
      const x=c.u+c.x*d,y=c.v+c.y*d;
      shoal('crab',x,y,meshFloor(x,y,h)+.025,c.angle+Math.PI+.11*twist,c.size,
        {lod:1,grounded:true,walking:Math.abs(twist)>.16,phase:Math.sin(phase)*8.2});
    }
    if (F.includes('turtle')) { const a = t * 0.08, u = 10 + Math.cos(a) * 5.5, v = 10 + Math.sin(a) * 5.5, z = h(u, v); if (inside(u, v, 1) && z < b.wl - 1.6) shoal('turtle', u, v, Math.max(z + 1, b.wl - 1.5), a + 1.57, 1.1, { lod: 1, phase: t * 2 }); }
    if (id === 'sea') for (let i = 0; i < 2; i++) { const u = 14 + Math.sin(t * 0.12 + i) * 1.4, v = 7 + i * 2, z = h(u, v); if (inside(u, v, 1) && z < b.wl - 2.2) shoal('jelly', u, v, b.wl - 1.8 + Math.sin(t * 0.7 + i) * 0.3, i, 0.65, { lod: 0, phase: t * 2 + i, squash: Math.sin(t * 2 + i) * 0.08 }); }
    return m;
  }
  /* 能站在哪：给第一人称出门时用 */
  const surfZ = (id, u, v) => hAt(id, u, v);
  PP.DEST = { LIST, B, N, PK, GATE, SPAWN, spawn, LMK, LAMPS, lamps, lampNames, local, landmark, walkZ, roads, rooms, workroom, coastRadius, wildPositions, tend, observe, build, dyn, surfZ, inside, waterBounds, habitat, door, doorFrame, doorLeaves };
  PP.DEST.shoreWalks = shoreWalks;
  PP.DEST.trees = id => woods.get(id) || [];
  // 后台建模完成后只回填本岛树根表，顺序即拾取编号。其余查表高度和灯室是惰性纯计算。
  PP.DEST.restoreTrees = (id,trees) => {
    const planted=trees.map(([x,y,sp,z])=>[x,y,sp,z]);
    woods.set(id,planted);
    return planted;
  };
  (PP.geometryModules ||= {}).dest3d = loadDest3d;
})();
