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
    orchard:[[21.12,40.32],[30.81,36.28],[17.912,32.343]],
    // 西侧路灯留在草坡上，避开从入口通向羊脸、梳毛台的视线。
    pasture:[[19.67,37.33],[27.41,40.93],[34.07,34.24]],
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
      [[21.21,42.536],[13.216,35.842],[21.64,29.05]],[[26.77,30.48],[29.92,34.64]],.045,[2.49,2.71]),
    jungle:survey(33.05,34.56,[[25.3,41.69],[27.57,40.73],[30.32,41.01],[31.62,41.04]],
      [[19.51,40.93],[27.71,38.65],[35.45,39.57]],[[18.85,31.55],[23.28,35.03]],.075,[.24,1.01]),
    savanna:survey(32.7,25.65,[[25.28,41.62],[28.63,40.35],[31.89,38.51],[32.9,36.26]],
      [[18.79,39.43],[29.2,37.55],[35.1,35.02]],[[20.51,33.22],[24.82,30.07]],.222,[.45,2.39]),
    desert:survey(29.4,20.4,[[22.88,41.5],[22.33,38.66],[23.25,35.3],[26.67,31.28],[29.22,29.02]],
      [[20.29,39.42],[26.87,34.8],[31.15,28.95]],[[21.57,30.65],[29.773,35.374]],.098,[2.39,2.88]),
    lake:survey(33.05,23.9,[[25.5,40.6],[28.23,38.75],[31.12,37.32],[33.06,34.47]],
      [[27.66,41.62],[29.1,35.42],[35.05,32.83]],[[21.84,33.42],[18.17,34.87]],.067,[2.736,.32]),
    beach:survey(15.55,25.66,[[22.44,40.82],[19.77,39.32],[16.27,38.33],[14.53,36.37],[14.64,33.57]],
      [[29.56,35.16],[17.9,36.85],[12.53,35.71]],[[26.14,36.4],[21.72,36.04]],-.15),
    sea:survey(28.12,28.45,[[24.19,41.13],[25.16,39.28],[27.11,37.82],[28.02,36.4]],
      [[23.95,34.96],[28.87,38.62],[32.03,34.26]],[[21.04,32.58],[16.91,29.49]],-.045),
    mountain:survey(32.2,22.55,[[26.35,41.31],[30.81,39.6],[34.34,38.09],[35.12,35.62],[34.43,33.11],[32.56,30.79]],
      [[28.6,42.87],[31.56,36.93],[35.94,32.89]],[[19.85,33.09],[25.29,36.87]],.114,[.43,2.45]),
    snow:survey(15.96,25.88,[[23.11,41.47],[20.34,40.82],[17.98,39.16],[16.33,36.76],[15.76,34.37]],
      [[27.48,42.28],[22.29,35.17],[13.7,34.19]],[[25.14,34.38],[30.78,31.71]],-.099,[2.54,2.95]),
    antarctic:survey(31.94,22.22,[[26.06,40.43],[30.91,33.88],[31.86,31.67]],
      [[18.71,40.33],[31.4,36.65],[23.86,31.18]],[[17.47,31.17],[22.27,35.44]],.113,[1.74,2.72]),
    // 学院入口、观星盘与塔门共用一条子午线。东西两盏灯在星盘后弧对称收口。
    academy:survey(24,20,[[24,40.3],[24,37.8],court,[24,30.9],[24,28.3]],
      [[19.83,42.1],[20.4,30.31],[27.6,30.31]],[[31.05,32.93],[16.15,33]],0),
  };
  // 菜单初到牧场稍朝西边的梳毛台，留出东侧鸡窝前的小路。步行进门沿用玩家朝向。
  const spawn=id=>id==='pasture'?{...SPAWN,yaw:SPAWN.yaw-.15}:
    surveys[id]?{...SPAWN,yaw:SPAWN.yaw+surveys[id].look}:SPAWN;
  const landmark=id=>local(id)?.landmark||surveys[id]?.landmark||LMK;
  // 地面、海床和导航的探测起点各有用途。冻结的浅湾由厚冰实体承托脚掌。
  // 先从冰面附近找真实的支撑，不能从冰底向上摸，也不能取同一列最上方的冰拱。
  function walkZ(id,u,v){
    const placed=local(id)?.walkZ(u,v);
    if(placed!=null)return placed;
    const floor=hAt(id,u,v),b=B[id];
    return b?.ice&&b.wl!=null&&floor<b.wl&&(!b.wet||b.wet(u,v))?b.wl:floor;
  }
  const roads = id => local(id)?.roads || surveys[id]?.roads || FIELD_ROADS[id] || TRAIL;
  const lamps = id => local(id)?.lamps || surveys[id]?.lamps || FIELD_LAMPS[id] || LAMPS;
  const packedSnow=new Map();
  function sledway(id){
    if(id!=='snow'&&id!=='antarctic')return null;
    if(!packedSnow.has(id))packedSnow.set(id,PP.WILDLANDS.sledway(id,roads(id),id==='antarctic'?(PP.FIELDWORK?.sites?.(id)||[]):[]));
    return packedSnow.get(id);
  }
  const FIELD_LIGHT_NAMES={
    forest:['林口灯','熏架径灯','木屋灯'],
    jungle:['藤下灯','竹径灯','林溪灯'],
    savanna:['风草灯','引水灯','蓄水池灯'],
    desert:['沙丘灯','商队灯','陶市灯'],
    lake:['柳堤灯','栈桥灯','船屋灯'],
    beach:['椰林灯','盐田灯','拾贝灯'],
    sea:['南滩灯','礁湾灯','晒鱼灯'],
    mountain:['雪松灯','上坡灯','磨坊灯'],
    snow:['雪道灯','林缘灯','柴垛灯'],
    antarctic:['南坡灯','冰辙灯','测风灯'],
    academy:['林间灯','西拱灯','东拱灯'],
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
  const PK = { gate: 201, lmk: 202, millDrive: 203, tree: 500, lamp: 550, tea: 560, station: 561 };
  const woods = new Map();
  const N = (k) => ({ forest: '温带森林', jungle: '热带雨林', savanna: '稀树草原', desert: '沙漠', farm: '风车农场', garden: '四季菜园', orchard: '花蜜果园', pasture: '向阳牧场', lake: '湖泊湿地', beach: '海岸', sea: '珊瑚礁', mountain: '高山', snow: '北极冰原', antarctic: '南极', academy: '魔法学院', coffee:'云雾咖啡园',metro:'维洛拉港',brook:'溪湾钓场' })[k] || k;
  // 北面两条错开的山梁，南面与农作区的高度由 reliefAt 统一缓坡过渡。
  function coffeeHills(x,y){
    const slope=(u,v,rx,ry)=>Math.max(0,1-Math.hypot((x-u)/rx,(y-v)/ry))**1.47;
    return fbm(x/11,y/9,39)*3.4+14*slope(12,9,11,9)+19*slope(27,5,14,11)+9*slope(38,11,9,8);
  }
  /* 每个地方：地面的颜色、地形怎么起伏、水在哪、长什么、住着什么、地标是什么 */
  // 沙漠与南极的 wet 仅作粗筛，保留一圈坡岸。真正的水线逐三角面截取，不能在整格处切断。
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
      },wl:-.2,wet:(u,v)=>Math.abs(v-24-Math.sin(u*.25)*4)<4.48, trees: [['jungle', 0.6], ['palm', 0.4]], dens: 0.022, under: ['fern', 'bigleaf', 'flower'], lmk: 'jars', know: 'ferment', fauna: ['bird', 'fly', 'frog', 'glowfly'] },
    savanna: { top: ['#c8b060', '#bca456', '#d4bc70'], soil: '#a07a4a', h: (u, v) => fbm(u / 20, v / 20, 9) * 1.4, wl: null, trees: [['acacia', 1]], dens: 0.006, under: ['grass', 'grass'], lmk: 'cistern', know: 'cistern', fauna: ['bird'] },
    desert: { top: ['#d4b07a', '#caa46e', '#dcbc88'], soil: '#c09a60', h: (u, v) => (Math.sin(u * 0.3 + v * 0.12) * 0.5 + 0.5) * 2.6 + fbm(u / 9, v / 9, 11) * 1.2 - Math.max(0, 6.5 - Math.hypot(u - 15, v - 18)) * 0.9, wl: -0.3, wet: (u, v) => Math.hypot(u-14,v-17) < 9.2, trees: [['cactus', 0.7], ['palm', 0.3]], dens: 0.012, under: ['rock'], lmk: 'pots', know: 'pottery', fauna: ['bird'] },
    farm: { top: ['#8f985d', '#729051', '#b4ab64'], soil: '#7a5a3a', h: (u, v) => fbm(u / 20, v / 20, 13) * 1.0, wl: null, trees: [['oak', 1]], dens: 0.006, under: ['grass', 'flower'], lmk: 'mill', know: 'compost', fauna: ['bird', 'fly'], country: true },
    lake: { top: ['#6e9e52', '#7aa85a', '#629448'], soil: '#6a5a40', h: (u, v) => fbm(u / 15, v / 15, 15) * 2 + 0.8 - Math.max(0, 10 - Math.hypot(u - 22, v - 22)) * 0.45, wl: 0.2, wet: () => true, trees: [['birch', 0.5], ['oak', 0.3], ['pine', 0.2]], dens: 0.025, under: ['reed', 'grass', 'flower'], lmk: 'hatch', know: 'stocking', fauna: ['duck', 'frog', 'fish', 'fly'] },
    beach: { top: ['#d4c090', '#cab486', '#dcc898'], soil: '#c8b080', h: (u, v) => fbm(u / 16, v / 16, 17) * 1.6 + (v - 24) * 0.12 + 1.0, wl: 0.4, wet: () => true, trees: [['palm', 1]], dens: 0.015, under: ['grass', 'rock'], lmk: 'saltpan', know: 'salt', fauna: ['crab', 'bird', 'fish'] },
    sea: { top: ['#d8c698', '#cebc8c', '#e0d0a4'], soil: '#c8b080', h: (u, v) => 2.2 - Math.hypot(u - 26, v - 26) * 0.16 + fbm(u / 10, v / 10, 19) * 0.8, wl: 0.4, wet: () => true, trees: [['palm', 1]], dens: 0.01, under: ['rock'], lmk: 'drying', know: 'drying', fauna: ['crab', 'fish', 'turtle'], coral: true },
    mountain: { top: ['#7a9a5a', '#6e8e52', '#8aa462'], soil: '#7a7066', h: (u, v) => Math.pow(fbm(u / 12, v / 12, 21), 1.6) * 9 + Math.max(0, 16 - Math.hypot(u - 18, v - 14)) * 0.55, wl: null, snowAbove: 9, trees: [['pine', 1]], dens: 0.02, under: ['rock', 'grass'], lmk: 'mill', know: 'mill', fauna: ['bird'] },
    snow: { top: ['#eef4fa', '#e4ecf4', '#f6faff'], soil: '#b8c4d0', h: (u, v) => fbm(u / 14, v / 14, 25) * 2.4 + 0.4 - Math.max(0, 5 - Math.hypot(u - 32, v - 18)) * 0.6, wl: 0.0, wet: (u, v) => Math.hypot(u-32,v-18) < 7.6, ice: true, trees: [['pine', 1]], dens: 0.014, under: ['rock'], lmk: 'icehouse', know: 'icehouse', fauna: ['bird'], snowy: true },
    antarctic: { top: ['#f4f8fc', '#eaf2f8', '#ffffff'], soil: '#c8d4e0', h: (u, v) => fbm(u / 12, v / 12, 27) * 3 - Math.max(0, 15 - v) * 0.45, wl: 0.3, wet: (u, v) => v < 16, ice: true, trees: [], dens: 0, under: ['rock'], lmk: 'icehouse', know: 'icehouse', fauna: ['bird'], snowy: true },
    academy: { top: ['#7aa858', '#86b462', '#6e9e50'], soil: '#7a6a4a', h: (u, v) => fbm(u / 18, v / 18, 29) * 1.5, wl: null, trees: [['oak', 0.6], ['pine', 0.4]], dens: 0.012, under: ['flower', 'bush'], lmk: 'tower', know: 'almanac', fauna: ['bird', 'fly'] },
    // 已经去过的岛屿沿用旧有噪声种子和海岸。新增地点追加在末尾。
    garden: { top: ['#92aa69','#5d8152','#a7ad71'], soil: '#966841', h: (u,v) => fbm(u/13,v/12,33)*1.3, wl:null, trees:[['birch',.58],['oak',.42]], dens:.009, under:['flower','grass','flower','bush'], lmk:'cabin', know:'rotation', fauna:['bird','fly'], country:true },
    orchard: { top: ['#88a466','#537654','#b8b776'], soil:'#886443', h:(u,v)=>fbm(u/14,v/14,35)*2.4, wl:null, trees:[['birch',.32],['oak',.68]], dens:.011, under:['bush','fern','flower','grass'], lmk:'jars', know:'grafting', fauna:['fly','bird'], country:true },
    pasture: { top: ['#9fa869','#698557','#bdae73'], soil:'#a78452', h:(u,v)=>fbm(u/16,v/18,37)*3.5, wl:null, trees:[['oak',.35],['pine',.65]], dens:.007, under:['grass','grass','flower'], lmk:'barn', know:'herding', fauna:['bird','fly'], country:true },
    coffee:{top:['#72975f','#3d7562','#a4af68'],soil:'#9a583a',h:coffeeHills,wl:null,
      trees:[['jungle',.78],['palm',.22]],dens:.009,under:['fern','bigleaf','flower'],lmk:'cabin',know:'coffee',fauna:['bird','fly'],country:true},
  };
  for(const id of ['metro','brook']){
    const site=local(id);if(!site)continue;
    const urban=id==='metro';
    B[id]={top:urban?['#8bb49e','#c8c7b2','#9aaf99']:['#84ae65','#498973','#a1bd71'],
      soil:urban?'#998673':'#977558',h:site.height,wl:site.water,trees:[],under:[],dens:0,
      lmk:urban?'hall':'pavilion',fauna:[],special:true,urban};
  }
  const LIST=Object.keys(B);
  // 稳定的地貌序号独立于路线簿的排序。已有岛屿的坡岸、树位、木料和门徽不随删站改道。
  const landKeys={forest:0,jungle:1,savanna:3,desert:4,farm:5,lake:6,beach:7,sea:8,
    mountain:9,snow:11,antarctic:12,academy:13,garden:15,orchard:16,pasture:17,coffee:18,metro:19,brook:20};
  const seedOf=id=>landKeys[id]??-1;
  // 动物在各自的林缘或水岸空地沿地形散步，停下观察后再转身。
  // 不写入认养、背包和城堡住户，离岛时也不留下计时器。
  const residents = {
    forest: [['deer',6.2,'buck'],['fox',2.8]], jungle: [['tiger',4.4],['parrot',2.1]],
    savanna: [['zebra',6.1],['antelope',5.1]],
    desert: [['camel',7.3],['fennec',2.4]], farm: [['dog',3.2],['pig',3.4]],
    garden:[['rabbit',2.3],['cat',2.7]], orchard:[['hedgehog',2],['chick',2]],
    pasture:[['cow',5.4],['sheep',3.7],['chick',2]],
    lake: [['capybara',3],['duck',2.2]], beach: [['otter',2.5],['seagull',2]],
    sea: [['seagull',2.3],['albatross',3.1]], mountain: [['yak',5.4],['marmot',2.1]],
    snow: [['arcticfox',2.9],['arctichare',2.3]],
    antarctic: [['penguin',4.5],['penguin',2.9]], academy: [['dragon',4.5],['cat',2.5]],
    coffee:[['monkey',3.5,'brown'],['parrot',2.33,'blue']],
    metro:[['cat',2.64,'orange'],['seagull',2.24]],brook:[['otter',2.64],['duck',2.32]]
  };
  // 与地面网格共用对角线，不拿连续噪声高度代替实际三角面。
  function meshFloor(x,y,h) {
    const u=Math.floor(x),v=Math.floor(y),a=x-u,b=y-v;
    return (1-Math.max(a,b))*h(u,v)+Math.min(a,b)*h(u+1,v+1)+Math.abs(a-b)*(a>b?h(u+1,v):h(u,v+1));
  }
  const herds=new Map();
  // 人从南边添草，牛从北边矮口进食。草坪为整只动物转身留空，梳毛台、鸡窝也各有人和动物的两面。
  const pastureRounds=[
    {home:[20.146,24.713],to:[21.397,24.729,Math.PI/2],width:1.316,depth:.066,r:1.831,panic:2.041,stay:22},
    // 羊先望向草坡开口，脸从木柱旁露出。被呼唤后转到梳毛台的朝向不变。
    {home:[15.067,36.034],facing:-.47,to:PP.COUNTRY3D?.woolPost||[14.21,36.017,-Math.PI/2],width:1.148,depth:.072,r:1.351,panic:1.619,stay:14},
    {home:[26.832,37.954],to:[28.236,38.587,0],width:.938,depth:.519,r:.486,panic:1.033,stay:12}
  ];
  const den=(id,i)=>local(id)?local(id).dens[i]:surveys[id]?surveys[id].dens[i]:id==='coffee'?(i?[21.58,36.52]:[22.85,33]):id==='pasture'?pastureRounds[i].home:i?[18.65,34]:[22,31.4];
  const strandCache=new Map();
  // 模型生成时仅对有岸蟹的两座岛量一次岩石、树根、工坊与残骸。
  // 每四分之一格记录水线附近 16 段高度。用三角面包围盒保守覆盖，
  // 再按整只蟹走完一次侧移的外廓筛选。工作线程只需传回最后几条路线。
  function strandStones(m,from,water){
    const {min,max,floor}=Math;
    const N=192,mask=new Uint16Array(N*N),P=m.p,mt=m.m;
    const levels=(a,b)=>{
      const i=max(0,floor(8*(a-water)+3)),j=min(15,floor(8*(b-water)+3));
      return i>j?0:((2<<j)-(1<<i));
    };
    for(let k=from;k<P.length;k+=9){
      const mat=mt[k/3]&31;
      if(mat===M.leaf||mat===M.pleaf||mat===M.glow||mat===M.lake||mat===M.water||mat===M.pwater)continue;
      const z=P[k+2],r=P[k+5],h=P[k+8];
      if(z<water-.375&&r<water-.375&&h<water-.375||z>=water+1.625&&r>=water+1.625&&h>=water+1.625)continue;
      const span=levels(min(z,r,h),max(z,r,h));
      if(!span)continue;
      const x=max(0,floor(4*min(P[k],P[k+3],P[k+6])));
      const y=max(0,floor(4*min(P[k+1],P[k+4],P[k+7])));
      const u=min(N-1,floor(4*max(P[k],P[k+3],P[k+6])));
      const v=min(N-1,floor(4*max(P[k+1],P[k+4],P[k+7])));
      for(let j=y;j<=v;j++)for(let i=x;i<=u;i++)mask[j*N+i]|=span;
    }
    return (u,v,z,size)=>{
      // 侧走、举螯和转身时的最大半径 0.597，高度 0.836。另留半格对角线与采样间距。
      const d=size*.608+.241,a=levels(z+.031,z+.861*size+.058);
      for(let y=floor(4*(v-d));y<=4*(v+d);y++)for(let x=floor(4*(u-d));x<=4*(u+d);x++){
        if(!(a&mask[y*N+x]))continue;
        if((u-.125-x*.25)**2+(v-.125-y*.25)**2<=d*d)return true;
      }
      return false;
    };
  }
  // 潮蟹循着高水位线侧行。先验证一整段缓坡，再选落脚点，避开常住动物的整个活动区。
  function shoreWalks(id,occupied){
    const trees=woods.get(id);
    const hit=strandCache.get(id);
    if(!occupied&&hit?.paths&&hit.trees===trees)return hit.paths;
    const paths=[],water=B[id].wl,h=(u,v)=>hAt(id,u,v),floor=(u,v)=>meshFloor(u,v,h);
    for(let i=0;i<(occupied?2420:510)&&paths.length<5;i++){
      const u=5.5+H(i+1,387)*37,v=6+H(i+1,392)*(id==='sea'?35:17);
      if(Math.abs(floor(u,v)-water-.16)>.29||Math.hypot(u-landmark(id).u,v-landmark(id).v)<6.71||trailAt(u,v,id).d<2.02)continue;
      if((residents[id]||[]).some((_,k)=>{const [x,y]=den(id,k);return Math.hypot(x-u,y-v)<3.71;}))continue;
      if(trees?.some(([x,y])=>Math.hypot(x-u,y-v)<1.98)||paths.some(p=>Math.hypot(p.u-u,p.v-v)<3.43))continue;
      const angle=Math.atan2(floor(u,v+.5)-floor(u,v-.5),floor(u+.5,v)-floor(u-.5,v));
      const x=Math.sin(angle),y=-Math.cos(angle),span=.46+H(i,114)*.31;
      let ok=true;
      const size=.49+.28*H(i,24);
      for(let j=-7;j<=7;j++){
        const U=u+x*span*j/7,V=v+y*span*j/7,Z=floor(U,V);
        if(occupied?.(U,V,Z,size)){ok=false;break;}
        if(Z<water-.21||Z>water+.69||!inside(U,V,1.12,id)||Math.abs(floor(U+x*.29,V+y*.29)-Z)>.163){ok=false;break;}
      }
      if(ok)paths.push({u,v,x,y,span,angle,phase:H(i,77)*6.2832,size});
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
  // 肩宽、尾巴与转身时脚尖经过的地方都要绕开。动物只在住处周围选点，不为每个步点扫描全岛。
  const ranges=new Set(['forest','jungle','savanna','desert','mountain','snow','antarctic']);
  function feedingRoom(id,x,y,species,height){
    const trees=local(id)?.residentTrees;
    if(!ranges.has(id)&&!trees)return null;
    const room=({brownbear:2.21,yak:2.12,tiger:2.15,porcupine:1.03,fox:1.19,arcticfox:1.16})[species]||Math.max(.61,height*.298);
    const gaps=[];
    function avoid(u,v,r){
      const zone=r+room,home=Math.hypot(x-u,y-v);
      if(home<zone+1.68)gaps.push([u,v,Math.min(home-.132,zone)**2]);
    }
    // 猫让路后会原地转身，尾巴需要比脚多出约一格的空间。读港镇同一份树位和树径。
    if(trees)for(const [u,v,s] of trees)avoid(u,v,s*.536+Math.max(0,height*(reach[species]?.[1]||0)-room));
    for(const q of PP.FIELDWORK?.sites?.(id)||[])avoid(q.u,q.v,q.kind==='chime'?1.21:.994);
    for(const [u,v] of lamps(id))avoid(u,v,.466);
    return gaps.length?gaps:null;
  }
  function blockedFeed(a,u,v){
    if(!a.gaps)return false;
    // 检查整条短行程。只查终点可能允许动物在弦线中间把头探进灯柱。
    const du=u-a.u,dv=v-a.v,length=du*du+dv*dv;
    for(const [x,y,r2] of a.gaps){
      const dx=x-a.u,dy=y-a.v,t=length?Math.max(0,Math.min(1,(du*dx+dv*dy)/length)):0;
      if((dx-du*t)**2+(dy-dv*t)**2<r2)return true;
    }
    return false;
  }
  // 实测整段步态和抬头姿势，按体高记录向前、向后和侧向的轮廓。
  // 狐尾、豪猪长刺与信天翁的折翼都在这里，不能只量四足的落脚点。
  const reach={
    deer:[.24,.18,.11],fox:[.36,.45,.13],tiger:[.44,.44,.19],parrot:[.23,.29,.15],
    rabbit:[.25,.17,.14],zebra:[.33,.23,.1],antelope:[.23,.16,.06],camel:[.32,.24,.1],
    fennec:[.28,.32,.17],dog:[.34,.23,.13],pig:[.44,.3,.18],capybara:[.46,.31,.16],
    duck:[.31,.33,.2],otter:[.55,.63,.28],seagull:[.32,.36,.16],albatross:[.41,.4,.29],
    yak:[.41,.34,.19],marmot:[.22,.25,.16],brownbear:[.42,.28,.19],porcupine:[.28,.48,.23],
    arcticfox:[.35,.36,.17],arctichare:[.29,.2,.11],penguin:[.18,.15,.21],dragon:[.3,.36,.23],
    cat:[.34,.37,.2],hedgehog:[.25,.2,.15],chick:[.23,.21,.18],cow:[.34,.31,.17],
    sheep:[.36,.27,.15],monkey:[.18,.21,.17]
  };
  function roomAlong(a,id,u,v){
    if(blockedFeed(a,u,v))return false;
    const wl=B[id].wl,du=u-a.u,dv=v-a.v,n=Math.ceil(Math.hypot(du,dv)*4);
    let ground=a.floor(a.u,a.v);
    for(let k=1;k<=n;k++){
      const x=a.u+du*k/n,y=a.v+dv*k/n,h=a.floor(x,y);
      if((wl!=null&&h<wl+.16)||Math.abs(h-ground)>.57)return false;
      if(a.country&&PP.COUNTRY3D?.animalBlock(id,x,y,a.round?.r??a.size))return false;
      ground=h;
    }
    return true;
  }
  // 读真正的前行方向与即将经过的转角。到达拐点的那一帧仍看下一段，
  // 不把上一段的速度沿直线延长。不改玩家或地图路线，也不外推进门时的换岛位移。
  function approach(a,q,dt,route){
    const old=a.seen;
    a.seen=q?{u:q.u,v:q.v}:null;
    if(!q)return;
    const du=q.u-(old?.u??q.u),dv=q.v-(old?.v??q.v),n=Math.hypot(du,dv);
    let speed=n/Math.max(.001,dt);
    if(!route?.pts){
      if(speed>.45&&speed<=38)return {u:q.u,v:q.v,x:du/n,y:dv/n,speed,before:0};
      return;
    }
    if(speed<5.9||speed>38)speed=12;
    return bendAhead(a,q,speed,route);
  }
  function bendAhead(a,q,speed,route){
    const ahead=Math.min(19.1,speed*1.06+1.8);
    let u=q.u,v=q.v,before=0,best,least=Infinity;
    for(let i=route.i||0;i<route.pts.length&&before<ahead;i++){
      const end=route.pts[i],len=Math.hypot(end.u-u,end.v-v);
      if(len>.001){
        const x=(end.u-u)/len,y=(end.v-v)/len,dx=a.u-u,dy=a.v-v;
        const along=dx*x+dy*y;
        if(along>.01&&before+along<=ahead){
          const gap=Math.hypot(dy*x-dx*y,Math.max(0,along-len));
          const score=gap+.031*(before+along);
          if(gap<a.size+.694&&score<least){
            best={u,v,x,y,speed,before,advance:before+Math.min(len,along),gap,watching:!!route.animal};least=score;
          }
        }
      }
      u=end.u;v=end.v;before+=len;
    }
    return best;
  }
  // 沿原来的按键方向走。只有快速迎面接近、动物来不及让路时才收短步幅。
  // 地图指路沿真实转角计算剩余时间。保留向前的步长，沿窄路经过后平滑恢复。
  const yielding=new WeakMap();
  // 地图折返时眼睛还在向侧面转动。高肩、长颈的动物需额外让出约半个身位。
  const shoulderRoom=a=>Math.min(.497,Math.max(0,(a.front-1.919)*1.21));
  // 赶往下一处工位时，给迎面的大脑袋留出斜向视线。长吻且宽肩的动物
  // 才多走小半步；不改按键步长、观察动物的站距或栏里的照料动作。
  function passingRoom(a,course){
    if(!course.advance)return 0;
    const base=shoulderRoom(a);
    if(course.watching||a.round)return base;
    const wide=Math.min(.804,(a.front-1.35)*1.36,(a.side-.51)*2.46);
    return Math.max(base,wide);
  }
  function walkPace(id,q,preferred,dt,route,x,y){
    const crowd=id&&herds.get(id);
    const quick=preferred>(route?12:15),pen=id==='pasture';
    if(!crowd?.length||(!quick&&!pen))return preferred;
    let target=preferred;
    for(const a of crowd){
      const large=pen&&a.round?.r>1&&!a.called;
      if(!quick&&!large)continue;
      const dx=a.u-q.u,dy=a.v-q.v;
      if(dx*dx+dy*dy>22*22||(Math.abs(q.z-a.floor(a.u,a.v))>=6&&Math.abs(q.z-a.floor(q.u,q.v))>1.24))continue;
      let along,side;
      if(route?.pts){
        const course=bendAhead(a,q,preferred,route);if(!course)continue;
        along=course.advance;side=course.gap;
      }else{
        along=dx*x+dy*y;
        side=Math.abs(dy*x-dx*y);
      }
      const short=a.side+.467+(route?shoulderRoom(a):0)-side;
      if(along<=.001||short<=0)continue;
      if(quick){
        // 横移缺口和实际冲刺速度给出所需时间，计入抬步的短暂准备。
        const time=.096+short/(a.burst*.956);
        target=Math.min(target,Math.max(12,(along-.156)/time));
      }
      // 栏中牛羊需要先转成侧身，再迈步离开。只有已进入它们转身的近处才短暂放慢。
      if(large&&along<2.89+2.72*a.round.r){
        const turn=.212+short/(a.burst*.746);
        target=Math.min(target,Math.max(3.4,(along-.681*a.round.r)/turn));
      }
    }
    const now=crowd[0].last??0,prior=yielding.get(q);
    let pace=target;
    // 松开按键或换岛后不携带上次步速。持续按住时，缓下和提速都按时间限幅。
    if(prior?.id===id&&now>=prior.t&&now-prior.t<.235&&prior.preferred===preferred){
      const d=target-prior.pace;
      pace=prior.pace+Math.max(-dt*58,Math.min(dt*45,d));
    }
    if(prior){prior.id=id;prior.preferred=preferred;prior.t=now;prior.pace=pace;}
    else yielding.set(q,{id,preferred,t:now,pace});
    return pace;
  }
  // 提前穿过兽径。选一侧后走完短程，收腿时顺着路转身，避免长吻和尾巴扫到人。
  // 简短折线结束时只看抵达点，去观察动物并不会令它一直后退。
  function passSpot(a,id,course){
    const {x,y,u:from,v:start,speed,before}=course,dx=a.u-from,dy=a.v-start;
    const along=dx*x+dy*y,side=dy*x-dx*y;
    if(along<.01||along+before>Math.min(19.1,speed*1.06+1.8))return;
    if(Math.abs(side)>a.size+.783)return;
    const left=Math.sin(a.yaw)*x-Math.cos(a.yaw)*y;
    const roomNeed=passingRoom(a,course),need=a.side+.694+roomNeed,home=(a.y-start)*x-(a.x-from)*y;
    const align=Math.cos(a.yaw)*x+Math.sin(a.yaw)*y>=0?1:-1;
    const yaw=Math.atan2(y*align,x*align);
    const first=side>.07?1:side<-.07?-1:left>=0?1:-1;
    const lead=Math.min(1.94,(along+before)/speed),until=a.last+lead+.49;
    // 已经站在路旁时仅转正身子。长尾不能在玩家经过时重新扫过脚面。
    if(Math.abs(side)>=need-.017)return {x,y,u:a.u,v:a.v,yaw,pace:0,length:0,until};
    // 牧场草坪的狭长走向由围栏限定，岸鸟的落点同样不能越过水线。
    // 散步到活动区另一端时仍可能被人追上，按那一侧所缺的净距再多退半步。
    const r=Math.max(1.22,Math.min(1.832,need+.154+Math.min(.694,Math.abs(home))));
    const slender=a.round&&a.round.r>1;
    const width=slender?a.round.width:r,depth=slender?a.round.depth:r;
    let best,top=-Infinity;
    for(const sign of [first,-first]){
      for(const bend of [0,.46,-.46,.91,-.91]){
        const ax=sign*(-y+x*bend),ay=sign*(x+y*bend);
        const length=Math.min(1/Math.hypot(ax/width,ay/depth),Math.max(0,need-sign*home));
        const u=a.x+ax*length,v=a.y+ay*length;
        const room=sign*home+length,travel=Math.hypot(u-a.u,v-a.v);
        if(room<Math.abs(side)-.01||room<.16)continue;
        const crossed=side*sign<-.043?Math.max(0,.62-lead*.4):0;
        const score=Math.min(room,need)-travel*.269+left*sign*.053-Math.abs(bend)*.043-crossed;
        if(score<=top||!roomAlong(a,id,u,v))continue;
        best={x,y,u,v,yaw,pace:0,length:travel,until,across:roomNeed>shoulderRoom(a)+.041};
        top=score;
      }
    }
    // 顺着矮槽走时，站在转身圆中间会挡住人。先转至与槽沿平行，从左端缓退一步。
    // 选离当前朝向最近的一端平移，离开仍先沿来路退出，再允许转身。
    if(slender&&a.round.r>1.5&&Math.abs(y)<.163&&Math.abs(side)<1.027&&
        Math.abs(a.v-a.y)<.089&&Math.abs(a.u-a.x)<1.49){
      const west=Math.cos(a.yaw)<-.02,u=a.x-(west?1.653:1.086),v=a.y+1.272;
      return {x,y,u,v,yaw:west?Math.PI:0,pace:0,length:Math.hypot(u-a.u,v-a.v),until,bank:true,parallel:true};
    }
    // 梳毛台正面只有一条窄草坡。从东侧快步过来时，向东北跑反而与人相撞。
    // 先侧身，顺着木栏往人行进的方向靠。保留约一肩宽，不向矮栏正面转过头来。
    if(slender&&a.round.r<1.5&&Math.abs(y)<.14&&Math.abs(side)<.762&&
        Math.abs(a.v-a.y)<.093&&Math.abs(a.u-a.x)<1.2){
      const u=Math.min(a.x+1.12,Math.max(a.x-1.12,a.u+x*.55)),v=a.y+.994;
      const yaw=Math.cos(a.yaw)<-.02?Math.PI:0;
      return {x,y,u,v,yaw,pace:0,length:Math.hypot(u-a.u,v-a.v),until,bank:true,parallel:true};
    }
    if(slender&&Math.abs(side)<a.side+.461){
      // 沿栏跑动时利用两端的草地。牛槽与梳毛台位置不同，南北各留一条已量过肩宽的路线。
      const bank=a.round.r>1.5?[[-1.842,.011],[1.391,-.063]]:
        [[-1.943,.123],[1.879,.175],[2.051,-1.143]];
      for(const [du,dv] of bank){
        const u=a.x+du,v=a.y+dv,room=Math.abs(home+x*dv-y*du);
        const travel=Math.hypot(u-a.u,v-a.v);
        const advance=(u-a.u)*x+(v-a.v)*y;
        const score=Math.min(need,room)-travel*.163+advance*.044;
        if(room<Math.abs(side)||score<=top||!roomAlong(a,id,u,v)||
            !roomAlong({...a,u,v},id,a.x,a.y))continue;
        best={x,y,u,v,yaw,pace:0,length:travel,until,bank:true};
        top=score;
      }
    }
    return best;
  }
  function makeWay(a,id,q,dt,d,route){
    const course=approach(a,q,dt,route);
    // 牛在矮槽、羊在梳毛位工作时保留确切的接触点。小鸡在窝外自由走动，
    // 巡回添草处的路线经过草坪，不能因刚收过蛋而忽略返程的人。
    if(!Number.isFinite(d)||(a.round?.r>1&&a.called)){a.pass=null;a.settled=false;return;}
    let pass=a.pass;
    // 人停了脚，留出能原地转身的距离就让它回头看。刚让过道的动物不能永远侧对来人。
    // 栏中的牛羊仍先沿侧道走回原处。主角继续走近时，新的方向仍有优先权。
    const clear=!a.round&&d>a.size+.459&&d<=a.panic+.51;
    if(!clear)a.settled=false;
    if(pass&&a.last>pass.until){
      const pause=clear&&!course&&a.last>pass.until+.24&&Math.hypot(a.u-pass.u,a.v-pass.v)<.018;
      if(pause||d>a.panic+.51){
        a.pass=pass=null;a.goal=null;a.flee=false;a.rest=1.4;a.settled=pause;
      }
    }
    if(course&&!a.parallel&&(!pass||course.x*pass.x+course.y*pass.y<.953)){
      const spot=passSpot(a,id,course);
      if(spot){
        if(pass)spot.pace=pass.pace;
        if(spot.bank)a.bank=true;
        if(spot.parallel){a.parallel=true;a.along=spot.yaw;}
        a.pass=pass=spot;a.flee=true;a.rest=0;a.goal=null;a.settled=false;
      }
    }
    if(!pass)return;
    const du=pass.u-a.u,dv=pass.v-a.v,r=Math.hypot(du,dv);
    // 踏出时先转向空地，走到外侧再顺着人行方向回身，让开伸出的鼻尖和长尾。
    const stride=Math.atan2(dv,du)-pass.yaw;
    const time=pass.until-a.last-.49;
    // 退向侧后方的小空地时侧步挪开，不能先把头朝来人转过去，又立刻扭回来。
    const sidestep=pass.parallel||pass.bank&&du*pass.x+dv*pass.y<-.01;
    // 地图折返时人还在转头，按最高跑速估算的剩余时间往往过短。
    // 宽肩动物在完整转身圈外先面向落脚处，待人接近再侧身，避免横滑过人眼前。
    const turnRoom=pass.across?(d-a.size-.658)/(.79+.228*a.size):0;
    const bend=!sidestep&&pass.length>.24?sm(Math.min(1,r/pass.length,Math.max(0,(time-.193)/.533,turnRoom))):0;
    const turn=pass.yaw+Math.atan2(Math.sin(stride),Math.cos(stride))*bend-a.yaw,limit=5.2*dt;
    a.yaw+=Math.max(-limit,Math.min(limit,Math.atan2(Math.sin(turn),Math.cos(turn))));
    if(r<.003||pass.parallel&&Math.cos(a.yaw-pass.yaw)<.51)return 0;
    // 雏鸡受惊会先快步蹿出草丛。只在近处加紧前两步，普通巡游仍按原步幅。
    const scatter=a.round?.r<.5&&d<3.62;
    pass.pace=Math.min(pass.bank?3.94:scatter?3.75:a.burst,pass.pace+(scatter?41:22)*dt,Math.sqrt(37*r));
    const step=Math.min(dt*pass.pace,r);
    a.u+=du*step/r;a.v+=dv*step/r;
    a.step+=step/a.stride;
    return step;
  }
  function newResident(id,i,species,height) {
    const [x,y]=den(id,i),seed=seedOf(id)*7+i+1;
    const timid=['deer','fox','rabbit','arctichare','arcticfox','antelope','marmot','fennec'].includes(species);
    const slow=['yak','cow','camel','capybara','penguin','hedgehog','porcupine'].includes(species);
    const samples=new Map();
    const ground=(u,v)=>{
      const key=u*128+v;
      if(!samples.has(key)) samples.set(key,hAt(id,u,v));
      return samples.get(key);
    };
    const round=id==='pasture'?pastureRounds[i]:null;
    const yaw=round?.facing??round?.to[2]??surveys[id]?.facing?.[i]??(i?.33:2.68);
    const [front,back,side]=reach[species]||[.41,.4,.22];
    return {u:x,v:y,x,y,gaps:feedingRoom(id,x,y,species,height),round,country:B[id].country?id:null,yaw,goal:null,seed,visit:0,step:0,rest:i?.7:1.65,
      front:front*height,back:back*height,side:side*height,size:Math.max(front,back,side)*height,
      burst:Math.min(3.89,2.12+height*.316+(timid?.26:0)),
      pace:slow?.37:timid?.59:.49,panic:round?.panic??(timid?3.15:slow?1.95:2.45),
      stride:Math.max(.49,height*.18),floor:(u,v)=>meshFloor(u,v,ground)};
  }
  function chooseSpot(a,player) {
    // 在预留空地内选落点。受惊时选离来人较远的一侧，防止朝水里或树干冲。
    const offset=H(a.seed,++a.visit)*Math.PI*2;
    let best=-Infinity;
    for(let j=0;j<8;j++){
      const angle=offset+j*Math.PI/4, r=player?1:.52+.38*H(a.visit,j);
      const u=a.x+Math.cos(angle)*r*(a.round?.width??1.46), v=a.y+Math.sin(angle)*r*(a.round?.depth??.94);
      if(blockedFeed(a,u,v)||a.country && PP.COUNTRY3D?.animalBlock(a.country,u,v,a.round?.r??.82))continue;
      const score=player?Math.hypot(u-player.u,v-player.v):Math.hypot(u-a.u,v-a.v);
      if(score>best){a.goal={u,v};best=score;}
      if(!player && score>1.05)break;
    }
  }
  function moveResident(a,player,dt,id,route) {
    const d=player && Math.abs((player.z??0)-a.floor(a.u,a.v))<6 ?
      Math.hypot(player.u-a.u,player.v-a.v):Infinity;
    const moved=makeWay(a,id,player,dt,d,route);
    if(moved!=null)return moved;
    if(a.bank){
      const du=a.x-a.u,dv=a.y-a.v,r=Math.hypot(du,dv);
      if(r>.027){
        // 先沿刚才留出的通道走回草地，再去各自的服务位，防止抄近路穿进梳毛台。
        if(player&&d<Infinity){
          const x=player.u-a.u,y=player.v-a.v,t=Math.max(0,Math.min(1,(x*du+y*dv)/(r*r)));
          if(t>.01&&Math.hypot(x-t*du,y-t*dv)<a.round.r+.336)return 0;
        }
        const angle=(a.parallel?a.along:Math.atan2(dv,du))-a.yaw,turn=Math.atan2(Math.sin(angle),Math.cos(angle));
        a.yaw+=Math.max(-3.9*dt,Math.min(3.9*dt,turn));
        if(Math.abs(turn)>.4)return 0;
        const step=Math.min(r,a.pace*2.36*dt);
        a.u+=du*step/r;a.v+=dv*step/r;a.step+=step/a.stride;
        return step;
      }
      a.bank=a.parallel=false;
    }
    // 接近先警觉，进一步靠近才让开。离开后有短暂的观察期，避免在边界反复转向。
    const grooming=a.called?.groom&&a.called.until>a.last;
    // 唤到台旁、站稳并侧身后才允许接近羊侧。其它方向及被挡住时照常让行。
    const combing=grooming&&a.called.ready&&player&&player.u-a.u>1.045&&Math.abs(player.v-a.v)<1.42;
    if(d<a.panic && !a.flee && !a.settled&&!combing) {
      a.flee=true; a.rest=0; chooseSpot(a,player);
    } else if(d>a.panic+.85 && a.flee) {
      a.flee=false; a.goal=null; a.rest=1.4;
    }
    if(a.called&&a.called.until<=a.last){a.called=null;if(!a.flee)a.goal=null;}
    const working=a.called && a.called.until>a.last && !a.flee;
    if(working){
      const target=a.called;
      // 与下面的停步判定共用边界，避免在 .034 到 .035 之间反复停步，永远没有机会转向。
      a.goal=Math.hypot(a.u-target.u,a.v-target.v)>=(grooming?.0001:.035)?target:null;
      if(!a.goal){
        const angle=target.yaw-a.yaw;
        a.yaw+=Math.max(-dt*2.7,Math.min(dt*2.7,Math.atan2(Math.sin(angle),Math.cos(angle))));
        // 进入停步动画时把第一口对到草料上。随后沿用自然反刍与眨眼时钟。
        if(target.graze&&Math.cos(angle)>.997)a.chewAt??=a.last;
        if(grooming)target.ready=Math.cos(angle)>.99999999;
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
    if(dist<(grooming&&working?.0001:.035)){
      a.goal=null;a.rest=1.7+H(a.seed,a.visit+19)*3.2;
      return 0;
    }
    const angle=Math.atan2(dy,dx)-a.yaw,turn=Math.atan2(Math.sin(angle),Math.cos(angle));
    const limit=(a.flee?5.2:2.7)*dt;
    a.yaw+=Math.max(-limit,Math.min(limit,turn));
    if(!a.goal || Math.abs(turn)>limit+.08)return 0;
    const speed=a.flee?a.pace*2.7:grooming?a.pace*1.63:a.pace;
    const travel=Math.min(dist,dt*speed*Math.min(1,.27+dist*2.1));
    const u=a.u+dx*travel/dist,v=a.v+dy*travel/dist;
    const wl=B[id].wl;
    if((wl!=null && a.floor(u,v)<wl+.14) || (a.country && PP.COUNTRY3D?.animalBlock(id,u,v,a.round?.r??.62))){a.goal=null;a.rest=1.4;return 0;}
    if(a.round)a.chewAt=null;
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
    if(verb==='milk'){crowd[0].called=null;if(!crowd[0].flee)crowd[0].goal=null;return;}
    const a=verb==='feed'?crowd[0]:verb==='fleece'?crowd[1]:verb==='nest'||verb==='lineNest'?crowd[2]:null;
    if(!a)return;
    const [u,v,yaw]=a.round.to;
    if(verb==='fleece'&&a.called?.groom&&!a.flee){a.called.until=a.last+a.round.stay;return;}
    a.called={u,v,yaw,until:a.last+a.round.stay,graze:verb==='feed'||verb==='lineNest',groom:verb==='fleece'};
  }
  function groomPost(progress){
    const a=herds.get('pasture')?.[1],s=a?.called;
    if(!s?.groom||!s.ready||a.flee||a.bank||s.until<=a.last||
       Math.hypot(s.u-a.u,s.v-a.v)>.00011||Math.cos(s.yaw-a.yaw)<.9999999)return false;
    if(progress!=null)s.progress=progress;
    return true;
  }
  // 只有镜头进入整只动物的转身范围时，才在正式提交的当帧顶点上量轮廓。
  // 沿身体三轴及六组斜向平面保守裁出可见范围。高过背部、低于角尖、
  // 在尾巴一侧等空隙都能继续看见动物。环看到体内时所有表面同步淡出。
  function lensGap(eye,a,p,n){
    const {max}=Math,ex=eye[0],ey=eye[1],ez=eye[2];
    const c=Math.cos(a.yaw),s=Math.sin(a.yaw);
    let left=9,right=-9,back=9,front=-9,bottom=9,top=-9;
    let a0=9,b0=9,c0=9,d0=9,e0=9,f0=9,a1=-9,b1=-9,c1=-9,d1=-9,e1=-9,f1=-9;
    for(let i=0;i<n;i+=3){
      const u=p[i]-ex,v=p[i+1]-ey,x=c*u+s*v,y=c*v-s*u,z=(p[i+2]-ez)*.408;
      // 眼位已经贴到一个真实顶点时，所有方向的间隙都小于完全淡出的距离。
      // 后续顶点只会继续撑大轮廓，无须量完整个模型。
      if(x*x+y*y+z*z<.284*.284)return 0;
      if(y<left)left=y;if(y>right)right=y;
      if(x<back)back=x;if(x>front)front=x;
      if(z<bottom)bottom=z;if(z>top)top=z;
      const A=x+y,B=x-y,C=x+z,D=x-z,E=y+z,F=y-z;
      if(A<a0)a0=A;if(A>a1)a1=A;
      if(B<b0)b0=B;if(B>b1)b1=B;
      if(C<c0)c0=C;if(C>c1)c1=C;
      if(D<d0)d0=D;if(D>d1)d1=D;
      if(E<e0)e0=E;if(E>e1)e1=E;
      if(F<f0)f0=F;if(F>f1)f1=F;
    }
    return max(left,-right,back,-front,bottom,-top,
      max(a0,b0,c0,d0,e0,f0,-a1,-b1,-c1,-d1,-e1,-f1)*Math.SQRT1_2);
  }
  function putWild(m,i,a,height,cam,pet){
    const eye=cam?.eye,z=a.floor(a.u,a.v),submit=m.capturePet;
    if(!eye||eye[2]>z+height*1.08+1.98||eye[2]<z-1.91||
       (eye[0]-a.u)**2+(eye[1]-a.v)**2>(a.size+a.side+.91)**2){
      PP.PET3DM.put(m,pet,a.u,a.v,z,a.yaw,height);return;
    }
    // 先按整段动作的外接框排除眼前没有动物的常见帧。
    const dx=eye[0]-a.u,dy=eye[1]-a.v,c=Math.cos(a.yaw),s=Math.sin(a.yaw),x=c*dx+s*dy;
    if(x>a.front+.651||x< -a.back-.651||Math.abs(c*dy-s*dx)>a.side+.651){
      PP.PET3DM.put(m,pet,a.u,a.v,z,a.yaw,height);return;
    }
    m.capturePet=function(t,p,normal,code){
      const gap=lensGap(eye,a,p,t.P.length);
      // 贴着羊背向下看时，目光会落在自己梳着的一小块毛上。保留原有穿入保护，
      // 仅在梳毛位缩短外缘淡出的距离，避免完整披毛在前两次俯身时发散成筛点。
      const close=a.called?.groom&&a.called.ready&&!a.flee&&dx>0;
      const onset=close?.418:.562;
      if(gap<onset)(cam.wildVeil??=[0,0,0])[i]=sm(Math.min(1,(onset-gap)/(onset-.284)));
      return submit?.call(this,t,p,normal,code);
    };
    try{PP.PET3DM.put(m,pet,a.u,a.v,z,a.yaw,height);}
    finally{m.capturePet=submit;}
  }
  function wildlife(m,id,t,player,o={}) {
    if (!PP.PET3DM || !residents[id]) return;
    const cam=o.wildCam;
    if(cam)cam.wildVeil=null;
    if(!herds.has(id))herds.set(id,residents[id].map(([sp,h],i)=>newResident(id,i,sp,h)));
    residents[id].forEach(([species,height,coat],i)=>{
      const palette=PP.SPR?.PAL?.[species], pal=palette?.[coat] || (palette && Object.values(palette)[0]);
      const a=herds.get(id)[i],dt=Math.min(.25,Math.max(0,t-(a.last??t)));
      // 地图寻路有时在两次绘制之间已走完，观察镜头此时已经停在目标身边。
      // 丢弃的是上一次脚点推算的玩家冲刺方向，动物的散步、进食和已开始的让行仍继续。
      if(dt>0&&o.observing===7200+i&&!o.route)a.seen=null;
      if(dt>0)a.walking=moveResident(a,player,dt,id,o.route)>0;
      else if(a.last==null&&player)a.seen={u:player.u,v:player.v};
      a.last=t;
      const anim=a.walking?(a.flee?'run':'walk'):'idle';
      // 模板每步 16 帧。用走过的距离驱动腿部，停下时改为呼吸和眨眼。
      const pet={d:{species,coat},pal,iw:{d:a.step*a.stride},groundAt:a.floor,wild:true,strideActor:a,strideTime:t,
        watch:!(a.called?.graze&&a.chewAt!=null)&&(!!a.called||!!player&&!a.flee&&Math.hypot(player.u-a.u,player.v-a.v)<a.panic+2.4),
        t:a.walking?a.step*16/(a.flee?18:12):a.chewAt!=null?2.552+(t-a.chewAt)*.893:t*.78+i,
        anim,blinking:!a.walking && (t+a.seed*.43)%(3.7+i*.6)<.12};
      if(a.called?.ready&&a.called?.groom&&!a.flee&&!a.walking){
        const f=a.called.progress;
        if(f>.288&&f<.382||f>.503&&f<.619)pet.blinking=true;
        a.called.progress=null;
      }
      m.pk(7200+i);
      putWild(m,i,a,height,cam,pet);
      m.pk(0);
    });
  }
  const waterBounds = (id) => {
    const b = B[id]; if (!b || b.wl == null) return null;
    const bounds = {metro:[23,17,45],lake:[14,15.8,27.5], desert:[14,17,9.2], snow:[32,18,7.6]};
    return [...(bounds[id] || [24, 24, 27]), b.wl];
  };
  // 北侧岬角与侧湾按生态区变化；南侧门区保持完整，避免构图改变截断回程。
  const coastRadius = (t, id='forest') => {
    if(id==='metro'&&PP.COVE)return PP.COVE.radius(t);
    const seed=Math.max(0,seedOf(id)), phase=seed*0.73;
    const mask=sm(Math.max(0,Math.min(1,(0.65-Math.sin(t))/1.2)));
    const shape=2.4*Math.sin(t*2+phase)+1.6*Math.sin(t*3-phase*.6);
    // 湿地建在谷底。将西边的针叶林和山口做成可以走到的土地，留出北岸车站、南岸机坪。
    if(id==='lake'&&Math.cos(t)<-.18){
      const dx=-Math.cos(t),dy=-Math.sin(t),sector=sm(unit((dx+.319*dy-.654)/.32));
      const head=sm(unit((dx-.18)/.34));
      return RAD+(fbm(Math.cos(t)*2+5,Math.sin(t)*2+5,41)-.5)*3+mask*shape
        +head*sector*(13.15+1.57*Math.sin(t*7-.12)+1.05*Math.sin(10*t));
    }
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
  // 一片湿地由山口、小溪、淤积的回水湾和两道冰蚀槽构成。水位以东岸的育苗田为准。
  // 剖面全部刻入可碰撞的三角网；收坡先缓后陡，在普通步幅内能踩到水边的浅滩。
  const unit=t=>Math.max(0,Math.min(1,t));
  function lakeBasin(x,y,soil,wl){
    if(y>33.3||x>39)return soil;
    const q=x+.43*Math.sin(y*.69+.36)+.28*Math.cos(y*1.371-x*.475);
    const r=y+.62*Math.sin(x*.587+.126)+.21*Math.cos(x*1.576+y*.425);
    const oval=(u,v,width,length,slope=0)=>Math.hypot((q-u)/width,(r-v-(q-u)*slope)/length);
    const head=oval(20.81,12.24,14.61,8.51,-.176);
    const spur=oval(11.15,16.23,6.67,5.17,.465);
    const neck=oval(21.4,17.64,6.42,8.9,.2);
    const shelf=oval(31.71,10.51,5.96,4.22,.14);
    const spill=oval(18.41,5.31,1.646,4.19,-.32);
    // 旧河床在西岬后方转了两次弯。与南面的育苗塘隔着一道砾洲，靠冲沟交换。
    const upper=oval(.58,16.81,10.93,8.15,-.216);
    const elbow=oval(-2.17,21.86,6.72,6.21,.12);
    const spring=oval(.61,9.04,3.26,6.61,.03);
    const rim=Math.min(head,spur,neck,shelf,spill,upper,elbow,spring);
    if(x<12.67&&y<33.24){
      soil+=knoll(x,y,-6.56,6.75,9.66,7.07,15.74)+knoll(x,y,5.28,6.48,5.4,7.43,7.48)
        +knoll(x,y,-10.6,22.85,7.81,8.4,7.45)+knoll(x,y,.72,28.48,6.75,4.46,4.32);
    }
    if(rim>1.38)return soil;
    const grit=(fbm(x/4.39,y/3.01,109)-.49)*1.374;
    const deeps=Math.max(17.34*sm(unit((1.01-head)*1.36)),
      6.36*sm(unit((1-spur)*1.35)),10.21*sm(unit((1-neck)*1.71)),
      5.26*sm(unit((1-shelf)*1.31)),1.35*sm(unit((1-spill)*2.84)),
      13.46*sm(unit((1-upper)*1.52)),8.24*sm(unit((1-elbow)*1.41)),2.85*sm(unit((1-spring)*1.72)));
    const scar=knoll(x,y,18.82,13.45,5.84,4.18,3.13)
      +knoll(x,y,24.51,22.51,4.62,4.45,2.12);
    const rock=knoll(x,y,13.71,10.38,3.71,2.18,4.48)+knoll(x,y,27.47,12.92,3.16,3.63,6.14)
      +knoll(x,y,21,17.78,2.15,2.12,1.82)+knoll(x,y,-1.42,12.97,3.37,3.19,15.8)
      +knoll(x,y,-3.17,14.09,2.31,3.28,9.87);
    const edge=sm(unit((1.29-rim)/.39)),silt=.284*grit+grit*sm(unit(1-rim));
    const bank=wl+.143+2.92*(rim-1)+silt+rock-deeps-scar;
    // 西岸的浅滩和东边的船屋保留一段干燥地，岬角下有出水石缝。
    const pad=sm(unit((Math.hypot(x-14.96,y-23.77)-1.63)/2.68));
    const house=sm(unit((Math.hypot(x-33.05,y-23.9)-6.63)/2.34));
    const ridge=sm(unit((Math.hypot(x-18.73,y-12.21)-9.12)/4.71))*
      (knoll(x,y,9.51,9.46,8.2,5.42,5.53)+knoll(x,y,27.62,4.96,8.98,4.1,4.45)
      +knoll(x,y,33.73,15.65,5.61,4.01,3.11)+knoll(x,y,15.9,3.68,3.15,4.6,3.53));
    const low=soil+edge*pad*house*(Math.min(soil,bank)-soil);
    return low+ridge*sm(unit((rim-.934)/.28));
  }
  function springPools(id,x,y,z,wl){
    if(id==='lake')return lakeBasin(x,y,z,wl);
    if(id==='jungle'){
      // 弯道外侧冲刷成潭，浅的砾滩仍让人走进去，主水脉不断。
      const bend=y-24-4*Math.sin(x*.25);
      if(Math.abs(bend)>4.25)return z;
      const side=.34*Math.cos(x*.37);
      const hole=(u,r,h)=>knoll(x,bend,u,side,r,2.58,h);
      return z-hole(13.48,5.64,6.71)-hole(38.36,5.84,5.69)-hole(29.53,4.13,3.73);
    }
    if(id==='snow'||id==='desert'){
      // 冰盖下的狭槽与沙丘低处的泉眼。轮廓和容量不同，小池不养大河里的成鱼。
      const dry=id==='desert',dx=x-(dry?13.48:32.21),dy=y-(dry?17.02:17.79);
      const ax=dx+(dry?.44:-.23)*dy;
      const k=Math.hypot(ax/(dry?6.49:5.02),dy/(dry?4.68:4.21))+.053*Math.sin(x*.88+y*.54);
      if(k>1.29)return z;
      const h=(dry?8.61:7.45)*sm(unit((1.03-k)*1.09));
      return Math.min(z,wl+.193+2.91*(k-1)-h+.28*Math.sin(2.18*x+.62*y));
    }
    return z;
  }
  function hAt(id,u,v) {
    const site=local(id);if(site)return site.height(u,v);
    const margin=id==='lake'?24:8,edge=48+margin*2;
    if(!Number.isInteger(u)||!Number.isInteger(v)||u< -margin||v< -margin||u>=edge-margin||v>=edge-margin)return reliefAt(id,u,v);
    let grid=fieldGrids.get(id);
    if(!grid){grid=new Float64Array(edge*edge).fill(NaN);fieldGrids.set(id,grid);}
    const i=(v+margin)*edge+u+margin;
    const z=grid[i];
    return z===z?z:(grid[i]=reliefAt(id,u,v));
  }
  // 按风、林线和水道排出的山肩。每条是 [中心 x、y、长半轴、短半轴、转角、落差]。
  // 它们进入统一高程，动物、碰撞、脚影和远近两端看到的是同一个坡面。
  const shoulders={
    forest:[[32.1,24.2,12.7,7.63,-.55,6.81],[40.5,31.4,9.67,5.85,1.17,4.12],
      [10.3,39.2,6.91,4.62,.48,3.14],[32.63,40.87,6.12,4.1,-.38,1.96]],
    jungle:[[9.34,33.8,10.7,5.76,1.03,7.35],[16.43,39.77,8.71,4.68,.568,3.24],
      [27.07,29.41,6.11,4.03,.63,3.58],[38.27,16.44,10.1,6.56,-.652,6.98]],
    savanna:[[10.89,28.57,9.69,6.81,.846,4.89],[21.81,17.67,12.62,5.26,-.45,4.92],
      [38.13,30.47,10.98,5.75,1.085,4.14],[13.97,39.31,8.02,4.33,.38,2.26]],
    desert:[[12.74,32.12,13.14,5.78,.852,5.34],[20.45,22.35,8.53,4.41,.95,4.48],
      [39.68,26.43,14.18,7.92,.948,6.74],[35.44,38.97,9.12,4.56,.973,2.93]],
    mountain:[[10.7,29.38,10.03,5.53,1.47,6.63],[21.14,19.18,12.69,7.14,.738,7.83],
      [40.56,25.67,12.34,6.93,-1.24,8.05],[15.74,40.44,7.46,4.11,.324,3.76]],
    snow:[[9.86,33.02,12.21,4.67,1.151,4.24],[23.33,22.64,11.54,6.18,.918,4.03],
      [39.54,30.78,12.69,6.21,1.041,4.71],[32.31,39.47,8.61,4.73,-.673,2.12]],
    antarctic:[[10.18,33.76,9.58,4.81,.481,2.81],[16.08,24.49,10.74,4.27,.581,3.38],
      [37.46,35.49,11.12,6.02,.601,4.26],[30.63,41.22,7.62,3.46,.631,1.32]],
  };
  for(const ranges of Object.values(shoulders))for(const p of ranges){
    const a=p[4],c=Math.cos(a),s=Math.sin(a),r=p[2],w=p[3];
    p[2]=c/r;p[3]=s/r;p[4]=-s/w;p[6]=c/w;
  }
  function raiseBank(id,x,y){
    const ridges=shoulders[id];
    if(!ridges)return 0;
    let relief=0;
    for(let i=0;i<ridges.length;i++){
      const p=ridges[i],a=x-p[0],b=y-p[1],u=a*p[2]+b*p[3],v=a*p[4]+b*p[6],t=1-u*u-v*v;
      if(t>0)relief+=t*t*p[5];
    }
    if(!relief)return 0;
    // 热带岛的河槽、绿洲水缘、北方冰湖和南岸海冰均保持水路连通。
    if(id==='jungle')relief*=sm(Math.max(0,Math.min(1,(Math.abs(y-24-Math.sin(x*.25)*4)-2.7)*.44)));
    if(id==='desert')relief*=sm(Math.max(0,Math.min(1,(Math.hypot(x-15,y-18)-6)*.344)));
    if(id==='snow')relief*=sm(Math.max(0,Math.min(1,(Math.hypot(x-32,y-18)-5.3)*.32)));
    if(id==='antarctic')relief*=sm(Math.max(0,Math.min(1,(y-15.8)*.331)));
    return relief;
  }
  // 沙脊与风蚀雪脊共用主地形。迎风坡缓、背风侧短，脊线绕着较长的缓坡错开。
  // 按干地、道路、工坊与岸线压低堆积，树、动物脚底以及晶球里的侧影均由这层高程生成。
  function windBank(id,x,y){
    const sand=id==='desert',long=id==='antarctic';
    const u=sand?.968*x-.253*y:.883*x+.47*y;
    const v=sand?.253*x+.968*y:.47*x-.883*y;
    const swell=Math.sin(u*.337+v*.239);
    const phase=v*(sand?.913:long?1.268:1.076)+.781*swell+.536*Math.sin(v*.462-u*.134);
    const wave=.5+.5*Math.sin(phase-.289*Math.sin(phase));
    const broken=.51+.309*Math.sin(.376*u-.178*v+.317*swell)+.181*Math.cos(v*.817+.312*u);
    return (.067+.933*wave*wave)*(.238+.762*broken);
  }
  function windLift(id,x,y,z,road,bench,wl){
    if(road<1.974||z<wl+1.044)return 0;
    let fade=sm(unit((road-1.974)*.481))*sm(unit((z-wl-1.044)*.621));
    fade*=sm(unit((Math.hypot(x-bench.u,y-bench.v)-6.387)*.527));
    fade*=sm(unit((Math.hypot(x-GATE.u,y-GATE.v+1.5)-4.384)*.5));
    if(id==='desert')fade*=sm(unit((Math.hypot(x-15,y-18)-8.967)*.38));
    if(id==='snow')fade*=sm(unit((Math.hypot(x-32,y-18)-7.22)*.391));
    if(id==='antarctic')fade*=sm(unit((y-16.582)*.531));
    return fade>0?fade*windBank(id,x,y)*(id==='desert'?.392:.369):0;
  }
  function reliefAt(id, u, v) {
    const bench=landmark(id);
    const b = B[id] || B.forest, floor = Math.max(b.wl != null ? b.wl + 0.65 : 0, 0.6);
    const base = (x, y) => {
      let z = b.h(x, y)+raiseBank(id,x,y);
      // 远侧山脊形成前中后景，坡面平滑衔接；水域保持原有盆地与生态。
      const ridge={forest:4.2,savanna:2.6,farm:5.8,garden:3.6,orchard:4.8,pasture:6.5,mountain:7,academy:3.4}[id]||0;
      const r=Math.hypot((x-11)/1.1,y-17)/13;
      if(r<1)z+=ridge*Math.pow(1-r*r,2);
      if(id==='forest'){
        z+=knoll(x,y,9.3,32.6,8.8,9.7,4.7)+knoll(x,y,32.1,31.3,10.7,9.4,4.18)
          +knoll(x,y,21.92,35.26,3.82,4.42,1.45)-knoll(x,y,24.92,35.11,4.2,6.1,.67);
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
        z+=PP.COUNTRY3D?.relief?.(id,x,y)||0;
        const stall=PP.COUNTRY3D?.stalls?.[id];
        if(stall)flatten(stall[0],stall[1],3.77,6.52,floor);
      }
      // 向阳林窗与树荫水洼要嵌在坡上，保持整块台面和侧边可见。
      if(id==='forest')flatten(23,26,1.66,4.79,1.78);
      if(id==='savanna')flatten(16,27,1.64,4.27,4.15);
      flatten(GATE.u, GATE.v - 1.5, 2.8, 6.5, floor);
      if(id==='forest')flatten(20.364,34.515,2.684,4.678,floor);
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
    if(id==='desert'||id==='snow'||id==='antarctic')z+=windLift(id,u,v,z,p.d,bench,b.wl);
    // 鱼群在深水道洄游，浅岸保留可涉水上岸的连续坡面。
    if (['lake', 'beach', 'sea'].includes(id) && z < b.wl) {
      const depth = b.wl - z;
      z -= 6 * sm(Math.min(1, depth / 1.8));
    }
    return b.wl!=null?springPools(id,u,v,z,b.wl):z;
  }
  const mix = (a, b, t) => {
    const aa = parseInt(a.slice(1), 16), bb = parseInt(b.slice(1), 16);
    return '#' + [16, 8, 0].map((s) => Math.round(((aa >> s) & 255) * (1 - t) + ((bb >> s) & 255) * t).toString(16).padStart(2, '0')).join('');
  };
  const shade = (c, k) => { const n = parseInt(c.slice(1), 16), f = (x) => Math.max(0, Math.min(255, Math.round(x * k))); return '#' + [f(n >> 16 & 255), f(n >> 8 & 255), f(n & 255)].map((x) => x.toString(16).padStart(2, '0')).join(''); };
  // 土地与站位在这里决定，植物自身的网格在 WILDLANDS 生成。
  const {gateBase}=g3;
  // 山风驿的门道。门框与门扇使用同一把木匠尺；门洞净宽 2.6，净高 9.1。
  // 以 -v 一面为正面。城堡用 warp 转成吊桥轴线，远端直接按本地坐标落脚。
  function doorFrame(m,u,v,z,pk,id='',options={}){
    const P=(x,y,h)=>[u+x,v+y,z+h], T=Math.PI*2;
    const style=id&&PP.GATECRAFT.roofs[id],wash=id&&PP.GATECRAFT.timber(id);
    const polar=id==='snow'||id==='antarctic',sea=['lake','beach','sea','brook','metro'].includes(id);
    const dry=['desert','savanna'].includes(id),grove=id==='academy';
    const snow=!!(polar||options.snow&&!dry&&!['jungle','sea','beach'].includes(id));
    const spring=options.season==='spring',fall=options.season==='autumn',home=!id;
    const dark=wash?.[0]||'#49302c',oak=wash?.[2]||'#704233',beam=wash?.[3]||'#845138',
      rub=wash?.[5]||'#b57d52',bark=wash?.[1]||'#55352f',
      soot='#383538',iron='#48454a',chalk='#efdfbc',shade='#ab8a6f',rim='#a87b56',
      slates=dry?['#a35b43','#9a5140','#b86b4e','#c67c58']:grove?['#525068','#4a475d','#5c5974','#6c6275']:
        sea?['#506875','#445965','#45525d','#5e747a']:['#514f57','#565c67','#4c535e','#686971'],
      lime=sea?'#ddc9ab':dry?'#edd2a0':'#e7cfab',
      sprig=grove?'#8582a9':fall?'#b0753f':sea?'#658377':'#69794b',leaf=grove?'#b7a8c0':fall?'#d49b56':sea?'#95aa80':'#8f9b55';
    const Q=(a,b,c,d,col,mat=M.plank)=>m.quad(P(...a),P(...b),P(...c),P(...d),col,mat);
    const stem=(a,b,r,R,c,mat=M.plank,n=6)=>m.stem(P(...a),P(...b),r,R,c,mat,n);
    const slab=(x,y,h,X,Y,H,c,mat=M.plank)=>m.box(u+Math.min(x,X),v+Math.min(y,Y),z+h,u+Math.max(x,X),v+Math.max(y,Y),z+H,c,mat);
    // 顺着纤维走的斜撑，方截面，两边留一小条晒浅的刨口。
    function strut(a,b,w,d,c,tint,ends=3,omit=0){
      const dx=b[0]-a[0],dz=(b[2]-a[2])/2.45,l=Math.hypot(dx,dz);
      const at=([x,y,h],s,t)=>[x+s*dz*w/l,y+d*t,h-s*dx*w*2.45/l];
      for(const k of [-1,1]){
        if(omit!==k)Q(at(a,1,k),at(b,1,k),at(b,-1,k),at(a,-1,k),c);
        Q(at(a,k,-1),at(b,k,-1),at(b,k,1),at(a,k,1),k===-1&&tint?tint:c);
      }
      for(const o of ends===0?[]:ends===1?[a]:ends===2?[b]:[a,b])Q(at(o,1,-1),at(o,1,1),at(o,-1,1),at(o,-1,-1),dark);
    }
    if(pk)m.pk(pk);
    // 磨旧的石踏步。一块门槛横过两片门，省掉会绊脚的边条。
    slab(-2.127,-.575,-.408,2.121,.527,.093,'#8f7b68',M.stone);
    for(const s of [-1,1]){
      slab(.008*s,-.606,.093,1.295*s,.566,.194,s>0?'#b49d82':'#c4ac8f',M.rock);
      Q([0,-.614,.145],[s*1.284,-.614,.145],[s*1.284,-.607,.193],[0,-.607,.193],'#d1b898',M.flat);
      const x=s*1.746;
      // 不同高度的垫石和榑石，不在石头上平贴金属章饰。
      const caps=s===1?[.105,.816,1.361,2.184,2.581,2.794]:[.105,.721,1.613,2.184,2.581,2.794];
      for(let j=0;j<5;j++){
        const h=caps[j],top=caps[j+1],w=[.419,.379,.357,.401,.365][j],d=w+.081;
        const tint=['#ae957b',s<0?'#c2ac90':'#ae9b84',s>0?'#c5af92':'#ad9782','#8b786a','#c3a889'][j];
        const corners=(q,sz)=>[[-w*sz+.066,-d*sz],[w*sz-.066,-d*sz],[w*sz,-d*sz+.063],[w*sz,d*sz-.051],
          [w*sz-.055,d*sz],[-w*sz+.071,d*sz],[-w*sz,d*sz-.069],[-w*sz,-d*sz+.053]].map(([a,b])=>[x+a*(w-.083)/w+s*.083,b,q]);
        const low=corners(h,1),bevel=corners(top-.071,.996),high=corners(top-.009,.954);
        for(let k=0;k<8;k++){
          const n=(k+1)%8;
          Q(low[k],low[n],bevel[n],bevel[k],tint,M.rock);
          Q(bevel[k],bevel[n],high[n],high[k],j===3?shade:'#cbb396',M.stone);
          m.tri(P(...high[k]),P(...high[n]),P(x,0,top-.009),tint,M.stone);
        }
      }
      slab(x-.307,-.331,2.765,x+.307,.322,9.826,oak);
      // 止口用嵌条贴住门扇，深埋的旧方柱在斜向会占到门心一格。
      slab(1.302*s,-.056,.199,1.476*s,.014,9.331,bark);
      for(const f of [-1,1]){
        const side=(a,b,h)=>[x+s*a,f*b,h];
        for(const a of [-1,1]){
          Q(side(.308*a,.331,2.77),side(.267*a,.36,2.77),side(.267*a,.36,9.4),side(.308*a,.331,9.4),a===1?beam:bark);
        }
        Q(side(-.266,.36,2.765),side(.266,.36,2.765),side(.266,.36,9.392),side(-.266,.36,9.392),beam);
        for(let j=0;j<12;j++){
          const a=-.244+.042*j,h=2.804+H(13*j,s*f)*4.952;
          m.tri(P(...side(a,.362,h)),P(...side(a+.009,.362,h+.332)),P(...side(a-.016,.362,Math.min(h+2.338,9.274))),j%3?oak:rub,M.flat);
        }
        strut([x-s*.084,.437*f,8.076],[s*.838,.437*f,9.666],.083,.068,oak,beam);
        if(f===1)strut([x+s*.072,0,7.68],[s*2.346,0,style?10.225:9.931],.118,.142,beam,undefined,0);
        // 半埋的铆头共用一片端面。内侧紧贴木梁，不重复封底。
        function tack(a,y,h,r,t,c){
          const q=(i,d,h1)=>P(x+a+i*r,(y+d)*f,h+h1*r*2.43);
          const peak=q(0,t,0);
          for(const [i,j] of [[1,1],[-1,-1]]){
            m.tri(q(-i,0,j),q(i,0,j),peak,c,M.metal);
            m.tri(q(i,0,j),q(i,0,-j),peak,c,M.metal);
          }
        }
        for(const [a,h] of [[.155,3.288],[-.157,8.651],[.154,9.647]])tack(a,.358,h,.037,.035,dark);
        for(const h of [3.025,7.539]){
          for(const k of [-1,1])Q(side(.312*k,.316,h),side(.312*k,.382,h),side(.312*k,.382,h+.164),side(.312*k,.316,h+.164),iron,M.metal);
          Q(side(-.312,.382,h),side(.312,.382,h),side(.312,.382,h+.164),side(-.312,.382,h+.164),iron,M.metal);
          Q(side(-.312,.316,h+.164),side(.312,.316,h+.164),side(.312,.382,h+.164),side(-.312,.382,h+.164),soot,M.metal);
          for(const a of [-1,1])tack(a*.23,.381,h+.083,.024,.032,rim);
        }
      }
      for(const h of [2.916,7.52,9.222,9.531]){
        slab(x-.32,-.342,h,x+.321,.338,h+.206,h===7.52?dark:bark);
      }
    }
    slab(-2.232,-.367,9.308,2.232,.365,9.811,bark);
    slab(-2.024,-.382,9.731,2.024,.377,9.878,beam);
    if(style){
      PP.GATECRAFT.build(m,id,{P,Q,stem,slab,strut,beam,oak,bark,soot,iron,rim,rub,slates,H,snow,fall,spring},style);
    }else{
      // 结实的山墙。内侧白灰略有凹凸，正反面均能读到梁架的连接方式。
      const peak=15.627;
      for(const f of [-1,1]){
        const Y=.277*f;
        m.tri(P(-2.019,Y,9.838),P(2.019,Y,9.838),P(0,Y,peak),lime,M.plaster);
        for(const s of [-1,1]){
          const a=[1.916*s,.328*f,9.718],b=[.017*s,.328*f,15.383];
          strut(a,b,.113,.082,oak,rub,0,-f);
          slab(s*.835,.288*f,9.787,s*.989,.37*f,12.697,beam);
          strut([.954*s,.322*f,10.101],[1.334*s,.322*f,11.07],.061,.068,bark);
          strut([.08*s,.335*f,11.986],[.657*s,.335*f,13.08],.072,.065,beam);
          slab(1.535*s,.346*f,9.455,1.826*s,.508*f,9.838,oak);
        }
        slab(-.087,.291*f,12.106,.094,.401*f,15.567,bark);
        slab(-.894,.323*f,12.292,.882,.417*f,12.548,oak);
        // 钟楼上的百叶与落灰的窗台。
        for(let j=0;j<4;j++){
          const w=.405-.059*j;
          const h=12.805+.343*j;
          Q([-w,.392*f,h],[w,.392*f,h],[w,.392*f,h+.276],[-w,.392*f,h+.276],soot);
          Q([-w-.012,.436*f,h-.056],[w+.018,.436*f,h-.056],[w+.018,.395*f,h+.063],[-w-.012,.395*f,h+.063],beam);
        }
      }
      // 顶面和檐底都是真实几何。逐行错缝，瓦片朝落水处搭接，前后略微翘起。
      for(const s of [-1,1]){
        const end=s>0?2.688:2.512;
        const r=(x,y,lift=0)=>[x*s,y,peak+.215-2.84*x+.275*x*x+.07*y*y+lift];
        const front=home?-1.253:-1.109,back=.924;
        for(let j=0;j<6;j++){
          const a=j*end/6,b=(j+1)*end/6;
          Q(r(a,front,-.186),r(b,front,-.186),r(b,back,-.186),r(a,back,-.186),dark);
          Q(r(a,front),r(b,front),r(b,back),r(a,back),slates[0],M.tile);
          if(j<5)for(const y of [-.221,.221]){
            Q(r(a,y,-.095),r(b,y,-.095),[s*b,y,9.812],[s*a,y,9.812],lime,M.plaster);
          }
        }
        for(const y of [front+.086,0,back-.101]){
          for(let j=0;j<3;j++)strut(r(j*end/3,y,-.248),r((j+1)*end/3,y,-.248),.065,.074,oak,undefined,(j===2?2:0));
        }
        for(const y of [front-.012,back+.012]){
          for(let j=0;j<6;j++) {
            const a=end*j/6,b=end*(j+1)/6;
            // 连续的封檐，曲线内侧的木板尾端相接。正反两个方向均有轮廓。
            const f=y>0?1:-1,edge=(x,off,d)=>r(x,y+f*d,off);
            Q(edge(a,-.452,.049),edge(b,-.452,.049),edge(b,.168,.049),edge(a,.168,.049),j%4?beam:oak);
            Q(edge(a,-.452,.049),edge(b,-.452,.049),edge(b,-.452,-.074),edge(a,-.452,-.074),bark);
            Q(edge(a,.159,.088),edge(b,.159,.088),edge(b,.309,.088),edge(a,.309,.088),slates[2]);
            Q(edge(a,.309,.088),edge(b,.309,.088),edge(b,.309,-.084),edge(a,.309,-.084),snow?'#d9e4ec':slates[3]);
            if(j===5)Q(edge(b,-.452,-.084),edge(b,.309,-.084),edge(b,.309,.087),edge(b,-.452,.087),bark);
          }
        }
        for(let j=0;j<9;j++){
          const a=end*j/9,b=end*(j+1)/9,d=(back-front)/7,shift=j%2?.5:0;
          for(let k=0;k<7+Math.ceil(shift);k++){
            const y=Math.max(front,front+d*(k-shift)),Y=Math.min(back,front+d*(k+1-shift))-.006;
            const po=H(k+404,s*j+13),lip=.206+.048*po,flange=.017+po*.023;
            const A=r(a,y,.074),B=r(b+flange,y,lip),C=r(b+flange,Y,lip),D=r(a,Y,.074);
            const col=snow?(po<.6?'#d8e3e9':'#e7eef0'):slates[Math.floor(4*po)];
            Q(A,B,C,D,col,snow?M.snow:M.flat);
            Q(B,r(b+flange,y,lip-.095),r(b+flange,Y,lip-.095),C,snow?'#bccdd9':slates[1],M.flat);
            if(k===0||po<.34)Q(A,B,r(b+flange,y,lip-.082),r(a,y,-.022),slates[0],M.flat);
          }
        }
        slab(s*(end-.203),front-.053,r(end,0)[2]-.739,s*(end+.013),back+.105,r(end,0)[2]-.094,oak);
        for(const y of [front+.097,-.391,.264,back-.075]){
          strut([s*1.934,y,9.742],r(end+.054,y,-.583),.099,.098,beam,rub,2);
        }
      }
      stem([0,-1.358,peak+.529],[0,1.058,peak+.477],.152,.14,snow?'#d0dee5':slates[2],M.tile,10);
      for(let j=0;j<7;j++)stem([0,-1.351+j*.372,peak+.525],[0,-1.318+j*.372,peak+.525],.169,.166,slates[1],M.metal,7);
    }
    // 面向来者的珐琅时盘，煨弯的铁箍涂过几层深漆，时标单独打入。
    const clock=(a,r,d,off=0)=>[r*Math.sin(a)+off*Math.cos(a),d,10.934+2.39*(r*Math.cos(a)-off*Math.sin(a))];
    const cv=(a,r,d,w)=>P(...clock(a,r,d,w));
    for(let i=0;i<36;i++){
      const a=T*i/36,b=T*(i+1)/36;
      m.tri(cv(a,0,-.412),cv(a,.521,-.414),cv(b,.521,-.414),chalk,M.flat);
      for(const [r,d,R,D,c] of [[.521,-.414,.538,-.422,'#c09e77'],[.538,-.422,.576,-.442,soot],[.576,-.442,.599,-.415,rim],[.599,-.415,.599,-.276,bark]]){
        m.quad(cv(a,r,d),cv(b,r,d),cv(b,R,D),cv(a,R,D),c,M.metal);
      }
    }
    for(let i=0;i<60;i++){
      const a=T*i/60,r=i%5===0?.375:.482,w=i%5===0?.022:.006;
      m.quad(cv(a,r,-.418,-w*.65),cv(a,r,-.418,w*.65),cv(a,.499,-.418,w),cv(a,.499,-.418,-w),i%15===0?'#8e4132':'#604637',M.flat);
      if(i%5===0)m.tri(cv(a,.346,-.42,0),cv(a,.379,-.42,-.016),cv(a,.379,-.42,.016),soot,M.flat);
    }
    if(!style){
      // 背后不再放一只假钟。斜板封住检修口，采光条透出深色屋瓦。
      for(let j=0;j<6;j++){
        const x=-.61+j*.205;
        Q([x,.381,9.86],[x+.201,.381,9.86],[x+.201,.381,12.303],[x,.381,12.303],j%2?oak:beam);
      }
      strut([-.529,.403,10.187],[.495,.403,11.953],.061,.052,dark);
      // 屋脊处一根折弯的铁风箭，两支燕尾布取风。回门时按海陆读出不同织色。
      const streamer=grove?'#82536a':sea?'#466c80':dry?'#965c42':home?'#9f4439':'#935344';
      m.cyl(...P(0,.446,15.879),z+17.976,.041,.023,soot,M.metal,7);
      m.ball(...P(0,.446,17.983),.064,.174,rim,M.metal,3,7);
      for(const j of [0,1]){
        const point=(t,k)=>[.016+t*(.898-.095*j),.442+.133*Math.sin(t*5.62)+.19*t,17.665-j*.45-Math.sin(4*t)*.143-t*.376+k*(.428-.216*t)];
        for(let i=0;i<6;i++){
          const a=i/6,b=(i+1)/6;
          Q(point(a,0),point(a,-1),point(b,-1),point(b,0),j===0?(i===1?'#f3d7a4':streamer):'#be764f',M.cloth);
        }
      }
    }
    // 风雨灯嵌在门柱上沿而非通行净空内。投影的门洞只用 M.glow，灯纸单独取暖玻璃。
    for(const s of [-1,1]){
      const x=1.758*s,y=-.61,h=7.117;
      strut([x,-.352,h+1.22],[x,-.798,h+1.327],.047,.045,soot);
      stem([x,-.293,h+1.087],[x,y,h+1.365],.049,.038,soot,M.metal);
      stem([x,y,h+1.343],[x,y,h+.692],.021,.022,iron,M.metal);
      const layer=(a,b,r,R,c,mat=M.metal)=>m.cyl(...P(x,y,h+a),z+h+b,r,R,c,mat,7,mat===M.metal);
      layer(.503,.789,.202,.065,soot);
      if(pk)m.pk(0);
      layer(-.39,.516,.126,.171,'#ffe3ac',M.glow);
      if(pk)m.pk(pk);
      layer(-.525,-.38,.088,.152,iron);
      layer(.444,.532,.201,.207,rim);
      for(let i=0;i<4;i++){
        const a=i*T/4+T/16;
        const st=(r,k)=>[x+r*Math.cos(a),y+r*Math.sin(a),h+k];
        stem(st(.127,-.396),st(.175,.462),.014,.016,soot,M.metal,4);
      }
      m.ball(...P(x,y,h-.571),.052,.166,rim,M.metal,2,6);
    }
    // 一根老枝从石缝向上攀。迎风和背风面生长量不同，小叶用一道折面接住天光。
    function shoot(xs,ys,Z,turn,len,density,tone){
      const pt=t=>[xs+turn*(.124*Math.sin(t*6.76)+t*.067),ys+.032*Math.sin(10*t),Z+len*t];
      for(let i=0;i<density;i++){
        const a=i/density,b=(i+1)/density;
        const A=pt(a),B=pt(b);
        stem(A,B,.025-.013*a,.024-.013*b,'#5d4c34',M.bark,3);
        if(!polar)for(let k=0;k<(snow?1:3);k++){
          // 取木质藤条的实际弦上位置，背面的一枝向门外长，护板不能吞掉叶柄。
          const branch=i*3+k+Math.floor(xs*38)+Math.floor(Z*101),front=ys>0?1:-1;
          const p=A.map((v,j)=>v+(B[j]-v)*(.051+.319*k+.122*H(branch,13)));
          const outward=(i+k)%2?1:-1,spread=H(branch,27);
          const scale=(snow?.694:dry?.768:1)*(.107+.136*H(branch,9));
          const slope=-.964+.931*spread+(k===2?.497:0);
          const yaw=(.127+.718*H(branch,12))*front;
          const co=Math.cos(yaw)*outward,si=Math.sin(yaw),rise=Math.sin(slope),away=Math.cos(slope);
          const twist=(H(branch,25)-.5)*1.247;
          const reach=scale*(dry?.37:.451+.142*H(branch,3));
          const at=(t,w,bend)=>{
            const l=t*scale*away-w*reach*rise,side=w*reach*twist;
            return P(p[0]+co*l-si*side,p[1]+si*l+co*side+front*scale*bend,
              p[2]+2.45*(scale*t*rise+w*reach*away));
          };
          const a0=at(0,-.834,0),a1=at(0,.834,0),a2=at(1,1.079,.238),a3=at(1,-1.079,.238);
          const b0=[-1,0,0],b1=[1,0,0],b2=[1,1,.074],b3=[-1,1,.074];
          const nx=si*.322,tx=-co*.137;
          const N=[nx,front*.679,Math.sqrt(1-nx*nx-.679*.679)];
          const T0=[tx,front*.518,Math.sqrt(1-tx*tx-.518*.518)];
          const base=snow?'#889ea0':grove?'#574961':fall?'#866045':sea?'#45625d':'#485441';
          const tip=snow?'#cad7db':spread<.297?sprig:tone;
          const kind=dry?12:k===1&&spread>.306?15:grove?11:10;
          m.triN(a0,a1,a2,N,N,T0,base,base,tip,M.leaf).crownUV(kind,b0,b1,b2);
          m.triN(a0,a2,a3,N,T0,T0,base,tip,tip,M.leaf).crownUV(kind,b0,b2,b3);
          if(k===1&&(i%3===0||i%5===0)&&!dry&&!snow){
            const tint=fall?'#c1815c':grove?'#d6adcf':spring?'#f4e4d0':'#e1b888';
            const r=.078+.042*spread,tw=.624*H(branch,16);
            const center=[p[0]+.043*co,p[1]+.113*front,p[2]+.063];
            stem(p,center,.012,.009,base,M.bark,3);
            const petal=(x,h)=>P(center[0]+r*(x-h*tw),center[1]+front*r*(.319+.17*h+.034*x),
              center[2]+r*(h+x*tw)*2.45);
            const g=petal(-1,-1),h=petal(1,-1),j=petal(1,1),l=petal(-1,1);
            m.triN(g,h,j,N,N,T0,tint,tint,tint,M.leaf).crownUV(23,[-1,0,0],[1,0,0],[1,1,0]);
            m.triN(g,j,l,N,T0,T0,tint,tint,tint,M.leaf).crownUV(23,[-1,0,0],[1,1,0],[-1,1,0]);
          }
        }
      }
    }
    if(!polar){
      shoot(1.944,-.353,2.561,1,7.424,style?16:23,leaf);
      shoot(1.914,-.526,.424,1,2.396,7,leaf);
      shoot(2.033,-.365,9.736,-1,-1.464,style?5:7,sprig);
      shoot(-1.993,-.547,.263,-1,2.286,8,leaf);
      shoot(-1.908,.353,2.399,1,4.002,style?7:11,sprig);
    }
    if(pk)m.pk(0);
  }
  function doorLeaves(m,u,v,z,open,pk,glow='#bfe8ff',id='',rotation=0){
    const axles=PP.DOORWAY?.profile?.(open),cut=axles?.[0].to??.652;
    const theta=Math.min(1,Math.max(0,open))*1.55,co=axles?.[0].c??Math.cos(theta),sn=axles?.[0].s??Math.sin(theta);
    const mitre=axles?(co*axles[1].s-sn*axles[1].c)/(1+co*axles[1].c+sn*axles[1].s):0;
    // 城堡一侧的门板始终用当地栗木。只有柳叶窗随所选目的地透色。
    const wash=!rotation&&id&&PP.GATECRAFT.timber(id);
    const wood=wash?.[2]||'#713e2e',edge=wash?.[0]||'#493230',frame=wash?.[3]||'#774332';
    const coast=['lake','beach','sea','brook'].includes(id),field=!!B[id]?.country,lunar=id==='academy';
    if(pk)m.pk(pk);
    const hour=PP.env?.get?.()?.time?.hour??10.12;
    const hand=(angle,r,w,d,c)=>{
      const position=(a,b)=>[u+a*Math.sin(angle)+b*Math.cos(angle),v+d,z+10.934+2.39*(a*Math.cos(angle)-b*Math.sin(angle))];
      m.quad(position(-.112,0),position(.129,-w),position(r,0),position(.129,w),c,M.metal);
    };
    // 玩家从门前沿局部 +v 看向钟面，画面右边对应 -u。
    hand(-hour*Math.PI/6,.308,.042,-.463,'#563a32');
    hand(-hour*Math.PI*2,.45,.024,-.479,'#392930');
    m.ball(u,v-.488,z+10.934,.046,.113,'#954e3c',M.metal,3,8);
    const glassColor=(id==='garden'||id==='forest'||id==='jungle')?['#b1bf94','#799176','#435958']:coast?['#86a3a8','#608190','#344b5e']:lunar?['#a8a0bb','#746784','#4f4059']:
      field?['#dfb879','#b47a4e','#6e4e44']:['#c7b07f','#8c8268','#574f4e'];
    const leaves=m=>{
    for(const s of [-1,1]){
      // 两片相接处取等厚斜口。铜轴在外翼的背面，向外折时露出木头和包边。
      const p=(x,d,h)=>{
        if(!axles)return [u+s*(1.3-x*co-d*sn),v-x*sn+d*co,z+h];
        const e=x>cut?axles[1]:axles[0];
        const t=x-e.from+(x===cut?d*mitre:0);
        return [u+s*(e.x-t*e.c-d*e.s),v+e.y-t*e.s+d*e.c,z+h];
      };
      const panel=(x,y,w,h,d,color,mat=M.plank)=>{
        if(x<cut&&w>cut){
          panel(x,y,cut,h,d,color,mat);x=cut;
        }
        m.quad(p(x,d,y),p(w,d,y),p(w,d,h),p(x,d,h),color,mat);
      };
      const beam=(x,y,w,h,d,t,color,mat=M.plank)=>{
        panel(x,y,w,h,d,color,mat);panel(x,y,w,h,t,color,mat);
        for(const a of [x,w])m.quad(p(a,d,y),p(a,t,y),p(a,t,h),p(a,d,h),color,mat);
        for(const b of [y,h]){
          const edge=(a,B)=>m.quad(p(a,d,b),p(a,t,b),p(B,t,b),p(B,d,b),color,mat);
          if(x<cut&&w>cut){edge(x,cut);edge(cut,w);}
          else edge(x,w);
        }
      };
      const iron='#37343a',worn='#665448',bright='#b18359',ink='#422a28';
      // 老橡木框。细暗缝兼做折页，在两面都能看到竖拼板的刀边。
      beam(.006,.236,1.29995,9.269,-.084,.001,edge);
      const plate=(x,h,a,b,depth,c,mat=M.flat)=>m.quad(p(x,depth,h),p(a,depth,h),p(a,depth,b),p(x,depth,b),c,mat);
      const line=(x,h,X,H,w,d,col,mat=M.metal)=>{
        const dx=X-x,dy=(H-h)/2.45,L=Math.hypot(dx,dy)||1;
        const a=dy*w/L,b=-2.45*dx*w/L;
        m.quad(p(x+a,d,h+b),p(X+a,d,H+b),p(X-a,d,H-b),p(x-a,d,h-b),col,mat);
      };
      const disc=(x,h,r,depth,col,n=8,mat=M.metal)=>{
        const C=p(x,depth-.002,h),pt=i=>p(x+Math.sin(2*i*Math.PI/n)*r,depth,h+Math.cos(2*i*Math.PI/n)*r*2.45);
        for(let i=0;i<n;i++)m.tri(C,pt(i),pt(i+1),col,mat);
      };
      for(const q of [0,cut]){
        for(let j=0;j<3;j++){
          const a=q+.018+j*.208,b=a+.197;
          const col=wash?wash[4+Number(j===Number(s>0))]:s>0?['#92563c','#9a5c43','#885137'][j]:['#8d553c','#834737','#94593d'][j];
          plate(a,.261,b,9.233,-.112,col,M.plank);
          plate(a,.261,b,9.233,.003,wash?wash[(j%2)+2]:['#815039','#744134','#774332'][j],M.plank);
          m.quad(p(a,-.112,.247),p(a,-.112,9.23),p(a-.009,-.086,9.23),p(a-.009,-.086,.247),'#ae754f',M.plank);
          m.quad(p(b,-.112,.247),p(b,-.112,9.23),p(b+.006,-.086,9.23),p(b+.006,-.086,.247),ink,M.plank);
          for(let v=0;v<6;v++){
            const seed=1+v*6+j+s*55+q,t=a+.014+H(seed,1)*.167,h=.389+H(seed,2)*7.362;
            const key=wash?wash[v%3?2:5]:v%3===0?'#b16f4a':'#653b2f';
            m.tri(p(t,-.113,h),p(t+.007,-.114,h+.181),p(t-.007,-.113,h+.343+H(seed,3)*1.111),key,M.flat);
          }
        }
        for(const [h,l] of [[.294,.743],[5.18,5.442],[8.689,9.209]]){
          beam(q+.009,h,q+.637,l,-.139,-.107,frame);
          plate(q+.01,h,q+.636,h+.054,-.142,ink);
          plate(q+.01,l-.033,q+.632,l,-.141,'#b07752');
          plate(q+.013,h,q+.63,l,.005,frame,M.plank);
        }
        for(const a of [q+.018,q+.559]){
          beam(a,.673,a+.073,8.986,-.145,-.112,wood);
          plate(a+.061,.68,a+.073,8.979,-.148,'#b17350');
        }
        // 一开一合的小柳叶窗。向内收尖的铅条内嵌一块吹制玻璃，按沿途水色换暖冷。
        const mx=q+.325;
        const curve=[[-.19,5.81],[-.19,7.424],[-.158,7.728],[-.094,7.999],[0,8.258],[.094,7.999],[.158,7.728],[.19,7.424],[.19,5.81]];
        const pane=(i,w,d)=>p(mx+curve[i][0]*w,d,6.924+(curve[i][1]-6.924)*w);
        for(let j=0;j<9;j++){
          const k=(j+1)%9;
          m.quad(pane(j,1.184,-.12),pane(j,1.083,-.154),pane(k,1.083,-.154),pane(k,1.184,-.12),j<5?edge:'#b0764d',M.plank);
          m.quad(pane(j,1.083,-.155),pane(j,.96,-.149),pane(k,.96,-.149),pane(k,1.083,-.155),iron,M.metal);
          m.tri(pane(j,.96,-.139),pane(k,.96,-.139),p(mx,-.137,6.957),glassColor[j===8?2:j>1&&j<6?0:1],M.flat);
        }
        line(mx,5.821,mx,8.233,.011,-.146,iron);
        for(const f of [-1,1]){
          for(const h of [6.464,7.161]){
            line(mx,h,mx+f*.179,h-.414,.011,-.149,iron);
            line(mx,h,mx+f*.176,h+.429,.011,-.149,iron);
          }
          line(mx,7.159,mx+.165*f,7.59,.004,-.15,'#c4a681');
        }
        disc(mx,7.151,.032,-.152,bright,6);
        for(const [x,h,X,b] of [[q+.05,1.24,q+.603,2.16],[q+.604,7.994,q+.031,8.773]]){
          line(x,h,X,b,.052,.006,edge,M.plank);
        }
        for(const a of [.088,.551])for(const h of [.548,8.951])disc(q+a,h,.023,.009,iron,6);
      }
      // 铁匠敲薄的榉叶铰带，卷回的末端只压在相应的一片木板上。
      for(const h of [1.289,4.388,8.793]){
        plate(.015,h-.16,.245,h+.16,-.151,iron,M.metal);
        plate(.229,h-.082,.578,h+.082,-.152,iron,M.metal);
        for(const side of [-1,1]){
          const curve=[[.183,0],[.244,.071],[.346,.229],[.436,.364],[.52,.376],[.559,.303],[.527,.221],[.487,.268]];
          for(let j=0;j<curve.length-1;j++){
            const a=curve[j],b=curve[j+1];
            line(a[0],h+a[1]*side,b[0],h+b[1]*side,.033-.0026*j,-.154,iron);
          }
        }
        for(const x of [.071,.329,.522])disc(x,h,.023,-.157,bright,6);
        disc(.56,h,.043,-.155,iron,7);
      }
      // 锁母、垂下的环和拇指擦亮的内沿。轮廓与挡人的门环限制在同一厚度内。
      const x=1.152,h=4.644;
      for(const [w,l,d,t,col] of [[.103,.538,-.148,-.112,ink],[.087,.487,-.161,-.148,worn]]){
        beam(x-w,h-l,x+w,h+l,d,t,col,M.metal);
      }
      for(const y of [h+.416,h-.421])disc(x,y,.085,-.17,worn,12);
      disc(x,h-.416,.026,-.179,iron,7);
      plate(x-.022,h-.558,x+.021,h-.44,-.18,iron);
      disc(x,h+.265,.097,-.19,iron,12);
      disc(x,h+.269,.062,-.197,bright,11);
      const ring=(j,k)=>{
        const a=j*Math.PI/10,b=k*Math.PI/3,r=.113+.0215*Math.cos(b);
        return p(x+r*Math.sin(a),-.218+.021*Math.sin(b),h-.017+2.45*r*Math.cos(a));
      };
      for(let j=0;j<20;j++)for(let k=0;k<6;k++){
        const c=k===3&&j>5&&j<13?'#cfaa72':k===1?iron:k===4?bright:worn;
        m.quad(ring(j,k),ring(j+1,k),ring(j+1,k+1),ring(j,k+1),c,M.metal);
      }
      beam(x-.041,h+.199,x+.042,h+.377,-.242,-.171,bright,M.metal);
    }
    };
    if((open===0||open===1)&&m.capturePet&&g3.detail){
      // 模板在世界坐标中缓存，包含城堡端旋转。动态的表针和通向下一景的窗口不进缓存。
      const key=['oak-door',u,v,z,open,rotation,frame,glassColor[0]].join('/');
      g3.detail(m,key,b=>{
        if(rotation)PP.isleModels.parts.warp(b,[u,v,z],rotation,0,0,()=>leaves(b));
        else leaves(b);
      },pk,0);
    }else leaves(m);
    if(open>.05){
      const d=v+(PP.DOORWAY?.pad??.012);
      m.quad([u-1.3,d,z+.2],[u+1.3,d,z+.2],[u+1.3,d,z+9.3],[u-1.3,d,z+9.3],glow,M.glow);
    }
    if(pk)m.pk(0);
  }
  function door(m, u, v, z, open, pk) { doorFrame(m, u, v, z, pk); doorLeaves(m, u, v, z, open ? 1 : 0, pk); }
  /* ---------- 各地的地标 ---------- */
  // 工坊室内的漫反射范围与吊灯共用实物尺度。露天摊位只补工作案附近的光。
  const workrooms=new Map();
  function rooms(id){
    if(id==='metro')return [...local(id).sites,...(PP.QUARTER?.homes||[])].map(s=>s.room);
    const room=workroom(id);
    return room?[room]:[];
  }
  function workroom(id){
    if(local(id))return id==='metro'?local(id).sites.find(s=>s.id==='civic').room:local(id).lightRoom||null;
    if(workrooms.has(id))return workrooms.get(id);
    const site=B[id];
    if(!site)return null;
    const {u,v}=landmark(id),z=hAt(id,u,v);
    const room=site.country?PP.COTTAGES?.room(id,u,v,z):PP.WILDLANDS.room(id,u,v,z);
    workrooms.set(id,room);
    return room;
  }
  // 每处取当地材料，按地形分组做灯帽。灯芯和交互范围保持原尺寸。
  // 岛上的工匠选用当地材料。透镜单独点亮，开关不重建整座塔。
  // 灯随当地建材换涂装。雪地里保留赭色标记，林道只让铜帽和透镜发亮。
  const weathering={
    forest:{Mefc877:'#bc9566'},
    lake:{M307f77:'#446e68',M244c62:'#415661',Mefc877:'#bc965e',W975c3b:'#885c44','#327677':'#487469','#91bfa0':'#98ab84'},
    jungle:{'#3c9365':'#587950','#268a63':'#446e52','#d69b53':'#bc8954'},
    savanna:{'#e75c3b':'#a45a3c','#33a5a2':'#526d65','#d3954f':'#b28458'},
    desert:{M1b8e91:'#446d69',M39a7a6:'#55786d',M52b5b6:'#779384',Mefc877:'#be9864',Md99c54:'#a87653',M936043:'#84533d'},
    antarctic:{Me66324:'#9b543b',M244c62:'#4f3e37','#f8e5bb':'#d5b884',M879d9e:'#8b7869',M34414a:'#53483d'},
    academy:{Mefc877:'#bd955c',M72b4c1:'#6f9694'},
  };
  function lamp(m,id,x,y,z,i){
    if(id==='coffee')return PP.WILDLANDS.copperLight(m,[x,y,z]);
    PP.ATELIER.draw(m,'trail_'+id,x,y,z,1,i*2.648,{palette:weathering[id]});
    // 柳堤和栈桥各有自己的灯冠。船屋的翠鸟风向标与玻璃分开，关灯仍会随湖风转动。
    if(id==='lake'&&i<2)PP.ATELIER.draw(m,i?'trail_lake_reed':'trail_lake_willow',x,y,z,1,i*2.648);
  }
  function rotor(m,x,y,z,angle){
    const p=(t,r,d=0)=>[x+Math.cos(t)*r,y+Math.sin(t)*r,z+4.89+d];
    for(let k=0;k<3;k++){
      const a=angle+k*Math.PI*2/3;
      m.stem(p(a,.05),p(a,.287),.014,.014,'#334956',M.metal,4);
      const pos=(dr,side,dh)=>[x+Math.cos(a)*dr-Math.sin(a)*side,y+Math.sin(a)*dr+Math.cos(a)*side,z+4.89+dh];
      for(let i=0;i<6;i++){
        const edge=t=>pos(.293+.071*Math.cos(t),.04,.166*Math.sin(t));
        m.tri(pos(.293,-.062,0),edge(i*Math.PI/3),edge((i+1)*Math.PI/3),k?'#9b543b':'#d7b978',M.metal);
      }
    }
  }
  // 为洄游线选取有足够深度的水域，坐标仅供自然生境、鱼群与潜水巡检定位。
  const HABITATS={lake:[22,20],beach:[26,5],sea:[10,10]};
  const habitat=id=>local(id)?.habitat||HABITATS[id];
  // 礁盘保留每块沙底的真实水深。等距视图看到潮带断面，漫游时着色器将断面沿径向展开，
  // 在同一帧的海天远景上淡出。平面范围仍是实际海岸，地图、碰撞和钓点不往外延伸。
  function lagoon(m,id,wl){
    const reef=id==='sea',lip=new Map(),chart=new Map(),up=[0,0,1],harbor=id==='metro'?[]:null;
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
        if(harbor&&!wet)return;
        if(harbor)harbor.push([a,b]);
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
      if(harbor)PP.METRO3D.tideLip(m,harbor);
    }
    return {add,seal,face,sample,border};
  }
  // 冰原的断面是实体蓝冰。西侧雨林上游则有石隙涌泉，与东崖已有的出水瀑布相对。
  // 两地都复用实际三角网截得的潮线和外缘，所有延伸朝岛外，不把游道向内挤。
  function waterRim(m,id,edge,b){
    const {cos,sin,atan2,min,max,abs,hypot}=Math,ice=id==='antarctic',wl=b.wl;
    const theta=p=>atan2(p[1]-24,p[0]-24);
    const q=Array.from(new Map(edge.map(p=>[p[0]+','+p[1],p])).values()).sort((a,b)=>theta(a)-theta(b));
    const cut=(a,b)=>a.map((v,j)=>v+(b[j]-v)*(wl-a[2])/(b[2]-a[2]));
    const station=p=>{
      const t=theta(p),s=sin(t),c=cos(t),d=max(0,wl-p[2]);
      const at=(r,h,l=0)=>[p[0]+r*c-l*s,p[1]+r*s+l*c,wl+h];
      const rim=min(1,d/.71),key=100*t;
      if(!ice){
        const moss=H(key,67),cap=rim*(1.849+1.476*moss);
        const beyond=.854+.494*H(key,37);
        const row=[p,at(-.015*rim,-.062*rim),at(.046*rim,cap*.716),at(.317*rim,cap),
          at(.897*rim,cap*.763),at(beyond*rim,.36*cap),
          at(.971*rim,-.67*d),at(0,-d)];
        return {row,d,at,moss,rim};
      }
      const cracks=abs(sin(6*t+.71*sin(13*t)));
      const spur=H(key,7),frost=H(key,121);
      // 外海压线沿岸分成洼口和隆起的冰角，避免一条同高白边截断远处海面。
      const bank=sm(unit(.486+.573*sin(t*18+1.4*cos(t*7-.212))));
      const beat=.53+.41*sin(31*t+.436*sin(t*24));
      const step=sm(min(1,cracks*1.56)),crest=bank*(.42+.58*beat);
      const scale=rim*(.368+.465*spur+.27*cracks+.593*crest);
      const cap=rim*(.034+.096*step+.13*frost+crest*(.534+1.526*spur));
      // 晶瓣交错的压裂角。冰夹层在海压线内退，外壳重新膨出，再收回真实崖脚。
      const row=[at(0,0),at((.197+.207*beat)*scale,cap),at(.64*scale,cap*(.28+.57*cracks)),
        at(.732*scale,-d*(.098+.119*frost)),at(.534*scale,-d*(.264+.083*step)),
        at(.768*scale,-d*(.462+.101*spur)),at(.581*scale,-d*.783),at(.26*scale,-d*.913),p];
      // 风积雪只在外缘受压抬高。最薄的一层和冻结海面共用同一水深染色，
      // 再顺风爬上不等高的硬肩，避免岸线看起来像贴了一根白胶带。
      const tint=driftIceTone(p[0],p[1],d),tilt=cap/(.78*scale+.001);
      const normal=slope=>{
        const v=slope*tilt,inverse=1/hypot(v,1);
        return [-c*v*inverse,-s*v*inverse,inverse];
      };
      const rest=.424+.227*beat;
      const shoulder=(.197+.207*beat)*scale;
      const ledge=[row[0],at(shoulder*rest,cap*(.046+.11*spur)),
        at(shoulder*(.73+.12*frost),cap*(.45+.16*beat)),row[1],row[2]];
      const normals=[normal(0),normal(.46),normal(1.19),normal(.021),normal(-.28)];
      return {d,row,at,scale,rim,tint,ledge,normals};
    };
    const freeze=['#e3edea','#cfdfdd','#b9d1d7','#94b7c7','#a3c8d3','#79a2b7','#688ba7','#46627e'];
    const basalt=['#394d52','#637468','#99a96f','#75864f','#636950','#485850','#38454a'];
    let source;
    for(let i=0;i<q.length;i++){
      let a=q[i],r=q[(i+1)%q.length];
      if(min(a[2],r[2])>=wl||!b.wet((a[0]+r[0])*.5,(a[1]+r[1])*.5)||!ice&&a[0]>=24)continue;
      if(a[2]>wl)a=cut(a,r);
      if(r[2]>wl)r=cut(r,a);
      const A=station(a),B=station(r),len=hypot(a[0]-r[0],a[1]-r[1]);
      const tones=ice?freeze:basalt;
      if(len<1e-5)continue;
      if(ice){
        const w=m.sway;m.sway=-976;
        for(let j=0;j+1<A.ledge.length;j++){
          if(A.d>1e-5)m.triN(A.ledge[j],A.ledge[j+1],B.ledge[j],A.normals[j],A.normals[j+1],B.normals[j],
            A.tint,A.tint,B.tint,M.pice);
          if(B.d>1e-5)m.triN(A.ledge[j+1],B.ledge[j+1],B.ledge[j],A.normals[j+1],B.normals[j+1],B.normals[j],
            A.tint,B.tint,B.tint,M.pice);
        }
        m.sway=w;
      }
      for(let j=ice?2:0;j<tones.length;j++){
        const c=shade(tones[j],.903+.127*H(i,37)+.059*H(i,j+9));
        const mat=ice?M.pice:ROCK;
        if(A.d>1e-5)m.tri(A.row[j],B.row[j],A.row[j+1],c,mat);
        if(B.d>1e-5)m.tri(A.row[j+1],B.row[j],B.row[j+1],shade(c,.952+.083*H(i,j)),mat);
      }
      if(ice){
        if(min(A.d,B.d)<1.72||len<.341||H(i,31)<.718)continue;
        // 薄冰柱只从向外的台缘生长，截面根部嵌在第一道压裂线以内。
        const k=1+Math.floor(H(i,412)*4);
        for(let j=0;j<k;j++){
          const f=(j+.452)/k,t=theta(a),r=.037+.051*H(j,i);
          const center=A.row[3].map((x,h)=>x+(B.row[3][h]-x)*f);
          const end=[center[0]+.026*cos(t),center[1]+.026*sin(t),center[2]-.27-H(i,j+41)*1.519];
          m.stem(center,end,r,.004,j%2?'#c2dce1':'#a4c7cd',M.pice,4);
        }
      }else {
        if(!source||min(A.d,B.d)>source.deep)source={A,B,deep:min(A.d,B.d)};
        // 顺着湿缝横生的小蕨。叶根取自上一层实际石台，末端朝光线方向微卷。
        if(A.rim<.51)continue;
        for(let j=0;j<8;j++){
          const t=H(i,j)-.5,root=A.row[3],f=(.416+.54*H(i,j+41))*A.rim;
          const leaf=(k,w,h)=>[root[0]+f*k,root[1]+k*t*1.736+w,root[2]+h*f];
          const a=leaf(.43,-.096,.339),b=leaf(.43,.096,.339),tip=leaf(1,0,-.43-.984*H(i+3,j));
          m.tri(root,a,b,'#526542',M.leaf);m.tri(a,tip,b,j%2?'#769456':'#9fbc6f',M.leaf);
        }
      }
    }
    if(!source)return;
    const {A,B}=source;
    for(let j=0;j<3;j++){
      const f=.327+.167*j,w=j===1?.107:.068;
      const lip=A.row[2].map((x,k)=>x+(B.row[2][k]-x)*f);
      const stream=(t,r)=>[lip[0]-.026+.702*t,lip[1]+r*w*(1+.481*t),lip[2]+.057-(lip[2]-wl+.093)*t*t];
      let a=stream(0,-1),b=stream(0,1);
      for(const t of [.241,.426,.63,.846,1]){
        const c=stream(t,1),d=stream(t,-1);
        m.quad(a,b,c,d,mix('#639493','#c0dcd3',t*.734),M.water);
        a=d;b=c;
      }
    }
  }
  // 海冰与积雪接触处的霜舌。沿每片真实水线找法向，邻片共享端点，不能按整格另铺一层雪。
  // 内外边埋回冰面与坡地。中段是浅浅的积雪，给足迹、凿冰与水下真实深度留出余量。
  function frostShore(m,edges,b,floor){
    const {cos,sin,hypot,ceil,max,min}=Math,nodes=new Map(),lines=[];
    const vertex=(x,y)=>{
      const key=Math.round(x*1e5)+','+Math.round(y*1e5);
      if(!nodes.has(key))nodes.set(key,{x,y,dx:0,dy:0});
      return nodes.get(key);
    };
    for(const [a,t,wet] of edges){
      const x=t[0]-a[0],y=t[1]-a[1],len=hypot(x,y);
      if(len<.003)continue;
      const sign=x*(wet[1]-a[1])>y*(wet[0]-a[0])?1:-1;
      const n=ceil(len/.103);
      let prev;
      for(let j=0;j<=n;j++){
        const s=j/n,q=vertex(a[0]+s*x,a[1]+s*y);
        q.dx-=y/len*sign;q.dy+=x/len*sign;
        if(prev)lines.push(sign>0?[prev,q]:[q,prev]);
        prev=q;
      }
    }
    const z=(x,y)=>{const v=floor(x,y);return y<16?max(v,b.wl):v;};
    for(const q of nodes.values()){
      const {x,y}=q,d=max(.001,hypot(q.dx,q.dy)),nx=q.dx/d,ny=q.dy/d;
      const grain=vn(x*3.73,y*3.73,133),hard=vn(x*.814,y*.77,498);
      const tilt=.083+.242*hard+.139*grain,fan=.25+.27*sin(2*x-.73*y)+.38*grain;
      const coat=.019+.051*grain+.062*hard;
      q.ring=[[-.59,-.021],[-.32,.14],[-.051,.67],[.24,1],[.61,.55],[.81+.53*fan,-.024]].map(([broad,level],i)=>{
        const shift=tilt*broad,X=x+shift*nx,Y=y+shift*ny,h=z(X,Y);
        const dx=(z(X-.04,Y)-z(X+.04,Y))/(.08*2.45),dy=(z(X,Y-.04)-z(X,Y+.04))/(.08*2.45);
        const slope=[.0,-.062,-.132,-.012,.121,0][i]*coat/tilt;
        const A=dx+nx*slope,B=dy+ny*slope,l=hypot(A,B,1);
        return {p:[X,Y,h+(level<0?level:level*coat)],n:[A/l,B/l,1/l],
          c:mix(i<3?'#adc1cc':'#aac6d6','#e5e9e6',unit(.21+.33*grain+.57*level))};
      });
    }
    const link=(a,b,c)=>m.triN(a.p,b.p,c.p,a.n,b.n,c.n,a.c,b.c,c.c,M.snow);
    for(const [a,t] of lines)for(let j=1;j<a.ring.length;j++){
      link(a.ring[j-1],t.ring[j-1],t.ring[j]);
      link(a.ring[j-1],t.ring[j],a.ring[j]);
    }
  }
  /* 水面裁到地形三角形的水线，不让整块方格水片铺上岸。 */
  // 南极蓝冰的底色来自封冻前的水深。薄雪坡脚和冰面必须从这里取同一种冰。
  function driftIceTone(u,v,depth){
    const band=vn(.435*u-.149*v,.572*v,349);
    const ice=mix('#4d91ae','#7bb7bf',sm(unit((band-.41)*1.79)));
    return mix('#cedce0',ice,Math.min(1,Math.pow(Math.max(0,depth)/(2.885-.623*band),.728)));
  }
  function waterTri(m, points, level, color, mat, bay, frozenEdges) {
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
    if(frozenEdges&&clipped.length>=3){
      const line=clipped.filter((p,i)=>depths[i]===0);
      if(line.length===2)frozenEdges.push([line[0],line[1],clipped[depths.findIndex(d=>d>0)]]);
    }
    const tone=depths.map((x,i)=>{
      if(!frozenEdges)return mix('#e5f2fa','#4689ab',Math.min(1,Math.pow(x/2.57,.643)));
      return driftIceTone(clipped[i][0],clipped[i][1],x);
    });
    const up=[0,0,1];
    for(let i=1;i+1<clipped.length;i++)m.triN(clipped[0],clipped[i],clipped[i+1],up,up,up,tone[0],tone[i],tone[i+1],mat);
  }
  function edgeClip(points, h, inside, coast) {
    const out = [];
    for (let i = 0; i < points.length; i++) {
      const a = points[i], b = points[(i + 1) % points.length], ain = inside(a[0], a[1]), bin = inside(b[0], b[1]);
      if (ain) out.push(a);
      if (ain !== bin) {
        let lo = 0, hi = 1;
        for (let k = 0; k < 10; k++) { const t = (lo + hi) / 2; if (inside(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t) === ain) lo = t; else hi = t; }
        const t = (lo + hi) / 2, x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t;
        const edge=[x,y,h(x,y)];
        out.push(edge);coast.push(edge);
      }
    }
    return out;
  }
  /* ---------- 整块地 ---------- */
  // 石板按地面三角形实际高度铺设；两侧的碎石、草尖和落叶不占据行走空间。
  function trailGarden(m,id,o,h) {
    const stones=['#ada18c','#c6b59b','#b7aea0'];
    const tread=PP.CRAFTYARDS?.district(id)?.tread;
    const ink=PP.CRAFTYARDS?.treadInk||(()=>0);
    const floor=(x,y)=>meshFloor(x,y,h);
    // 弯道相邻两块踏石保留排水缝。两块分别投影到连心线上，窄处缩小后铺的一块，
    // 在拐折太急的位置给碎石让路。按外圈和斜角校验，不把长石都当成等径圆盘。
    const laid=[];
    const slab=(x,y,rx,ry,angle,seed,col)=>{
      for(const [xx,yy,a,b,t] of laid){
        const dx=xx-x,dy=yy-y;
        if(dx*dx+dy*dy>3.2)continue;
        const bearing=Math.atan2(dy,dx);
        const half=(u,v,r)=>Math.hypot(u*Math.cos(bearing-r),v*Math.sin(bearing-r))*1.063;
        const limit=(Math.hypot(dx,dy)-.041-half(a,b,t))/half(rx,ry,angle);
        if(limit<.657)return;
        if(limit<1){rx*=limit;ry*=limit;}
      }
      laid.push([x,y,rx,ry,angle]);
      const tiny=Math.max(rx,ry)<.137,n=tiny?6:9;
      const top=[],rim=[],foot=[],cs=Math.cos(angle),sn=Math.sin(angle);
      const press=tread?.(x,y,Math.max(rx,ry)*1.061)||0;
      const high=(tiny?.019+.016*H(seed,42):.046+.028*H(seed,42))*(1-.852*press);
      const stone=tiny?M.flat:M.rock,chipped=H(seed,29),stain=H(seed,48);
      const tone=o.snowy?mix(col,'#bac0b9',.79):mix(col,'#666255',.233+.183*stain);
      // 手推车从同一处碾过，踏面低而干，压入泥里的扁石在背阴唇边留一点水痕。
      // 从石心到土下用连续弧面过渡，不把整块石头描一圈黑边。沿用岩隙湿度的两个七位通道。
      const normal=(a,b)=>{const z=1/Math.hypot(1,a,b);return [z*a,z*b,z];};
      const center={p:[x,y,floor(x,y)+high*1.023],n:[0,0,1],c:shade(tone,1.069-.078*press),w:ink(.938+.052*press,.046+.082*stain)};
      const stamped=(a,b,c,snow)=>{
        if(snow){
          m.triN(a.p,b.p,c.p,a.n,b.n,c.n,a.ice,b.ice,c.ice,M.snow);
          return;
        }
        m.triN(a.p,b.p,c.p,a.n,b.n,c.n,a.c,b.c,c.c,stone);
        if(!tiny){const j=m.w.length-3;m.w[j]=a.w;m.w[j+1]=b.w;m.w[j+2]=c.w;}
      };
      for(let i=0;i<n;i++){
        const a=(i+.364*H(seed,i))*6.2831853/n;
        const along=Math.max(0,Math.cos(a-6.283*chipped));
        const chip=i===Math.floor(chipped*n);
        const r=.857+.171*H(seed,i+8)-(chip?.104:0)-.085*along**3;
        const u=rx*Math.cos(a)*r,v=ry*Math.sin(a)*r;
        const X=u*cs-v*sn,Y=v*cs+u*sn,len=Math.hypot(X,Y)||1;
        const side=H(seed,93+i),water=.437+.23*stain-.126*press+.057*side;
        const lee=.461+.246*stain+.352*(X*.731-Y*.68)/len-.218*press;
        const point=(f,d,s,dry,damp,c,ice)=>{
          const U=x+f*X,V=y+f*Y,bend=(1-.493*press)*s/len;
          return {p:[U,V,floor(U,V)+d],n:normal(X*bend,Y*bend),c:shade(tone,c),
            ice:mix('#9a9b94','#d8e1e5',ice),w:ink(dry,damp),lee};
        };
        const z=high*(.698+.236*H(seed,21+i)-.241*along);
        top.push(point(.639+.138*side,z,.105+.052*stain,.783+.103*side,.127+.048*side,.938+.082*side,.202));
        rim.push(point(.861+.083*H(seed,92+i),z*(.297+.273*side-.194*along),.362+.097*stain,.427+.134*side,water,.872+.056*side,.731));
        foot.push(point(1.011,-.043-.025*side,.788+.163*side,.117+.107*side,.197+water,.719,.934));
      }
      for(let i=0;i<n;i++){
        const j=(i+1)%n;
        const edge=o.snowy&&!tiny&&.5*(rim[i].lee+rim[j].lee)>.514;
        const lip=edge&&rim[i].lee>.814&&rim[j].lee>.689;
        stamped(center,top[i],top[j],false);
        stamped(top[i],rim[i],rim[j],lip);stamped(top[i],rim[j],top[j],lip);
        stamped(rim[i],foot[i],foot[j],edge);stamped(rim[i],foot[j],rim[j],edge);
      }
    };
    const way=roads(id);
    for(let j=1;j<way.length;j++){
      const a=way[j-1],b=way[j],dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy),n=Math.max(1,Math.round(len/(id==='garden'?.886:.808))),angle=Math.atan2(dy,dx);
      for(let i=0;i<n;i++){
        const seed=i+j*110+seedOf(id)*311,t=(i+.45)/n;
        for(let k=-1;k<=1;k++){
          const w=k*.64+.13*(H(seed,k)-.5),l=k*.1,x=a[0]+dx*t+(l*dx-w*dy)/len,y=a[1]+dy*t+(l*dy+w*dx)/len;
          // 车道、窄踏石、果树下的碎砾、牧草间的泥路采用不同步幅和砌法。
          const roll=H(seed,k+43);
          if(id==='farm'){
            if(!k)continue;
            if(roll>.59){
              const d=(H(seed,49+k)-.43)*.673;
              const u=x+k*.234+d*dy/len,v=y-d*dx/len;
              slab(u,v,.046+roll*.06,.036+roll*.032,angle+1.174*d,seed+k,o.snowy?'#afbdc1':'#a99880');
              if(roll>.813)slab(u+.189,v-.119,.042,.053,angle+roll,seed+29,o.snowy?'#a49f92':'#97866b');
            }
          }else if(id==='garden'){
            if(k)continue;
            slab(x+dy*.107*Math.sin(i*1.56)/len,y-dx*.107*Math.sin(i*1.56)/len,.342+roll*.093,.54+.133*roll,angle+.259*(H(seed,81)-.5),seed,roll>.47?'#c8b697':'#aab29a');
          }else if(id==='orchard'){
            if(roll>.42)slab(x,y,.191+roll*.145,.144+.097*roll,angle+.268*H(seed,21),seed+k,roll>.65?'#b58e74':'#c6b192');
            if(!o.snowy&&H(seed,77+k)>.427)for(let fl=0;fl<3;fl++){
              const t=seed*5+k*29+fl*7,u=x+H(t,3)*.75-.42,v=y+H(t,18)*.596-.24;
              const d=H(t,8)*6.283,r=.072+.074*H(t,9),cs=Math.cos(d)*r,sn=Math.sin(d)*r;
              const pt=(a,b)=>{const U=u+cs*a-sn*b,V=v+cs*b+sn*a;return [U,V,floor(U,V)+.021+.031*b];};
              const A=pt(-.38,0),B=pt(.38,0),C=pt(.38,1),D=pt(-.38,1),N=[0,0,1];
              const dry=o.season==='autumn',c=dry?'#b1734d':fl?'#e6d6b4':'#e0b4a1',p=shade(c,.813);
              const L=[-1,0,0],R=[1,0,0],T=[1,1,0],U=[-1,1,0];
              m.triN(A,B,C,N,N,N,p,p,c,M.leaf).crownUV(15,L,R,T);
              m.triN(A,C,D,N,N,N,p,c,c,M.leaf).crownUV(15,L,T,U);
            }
          }else if(!k&&roll>.339){
            const step=(H(seed,13)>.49?.132:-.104)+.096*(H(seed,7)-.5);
            slab(x-dy*step/len,y+dx*step/len,.199+roll*.168,.21+.188*H(seed,15),
              angle+.476*(H(seed,37)-.5),seed,roll>.727?'#bdab92':'#a7a38d');
          }
        }
      }
    }
    const grass=o.season==='autumn'?['#83784d','#aa905b','#b6885a']:['#4c7656','#73905d','#9caf69'];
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
      m.sprig(floor,x,y,i,.561,size,i%3,color,grass[2],.159);
      m.sprig(floor,x+.123,y-.116,i+1.417,.628,size*.94,i%4,grass[0],shade(color,1.19),.171);
    }
  }
  // 林下苔石、落枝和草根的一部分会钻进土里。仅裁完全藏在实绘地表内的静止面。
  // 用已经画出来的完整地格登记可作遮挡的土层。缺角、岸线和地形以外均保留原模型。
  // 三角地形在 x、y、x-y 为整数处换平面，顶点与所有棱线交点都埋在土下才能省去。
  function soilMask(){
    const span=80,offset=21,heights=new Float64Array(span*span),solid=new Uint8Array(span*span);
    const key=(x,y)=>(y+offset)*span+x+offset;
    return {
      put(u,v,points){
        if(points.length!==4||points[0][0]!==u||points[0][1]!==v||
          points[2][0]!==u+1||points[2][1]!==v+1||
          points[1][0]!==u+1||points[1][1]!==v||points[3][0]!==u||points[3][1]!==v+1)return;
        solid[key(u,v)]=1;
        for(const [x,y,z] of points)heights[key(x,y)]=z;
      },
      full(x,y){return x>=-20&&x<=52&&y>=-18&&y<=52&&solid[key(x,y)];},
      z(x,y){return heights[key(x,y)];}
    };
  }
  function coveredBySoil(m,start,mask){
    const grid=mask.z;
    const {p,c,n,w,m:material}=m;
    const below=(x,y,z)=>z+.009<meshFloor(x,y,grid);
    const edge=(i,j)=>{
      const x=p[i],y=p[i+1],z=p[i+2],u=p[j],v=p[j+1],h=p[j+2];
      const through=(a,b)=>{
        const end=Math.max(a,b);
        for(let k=Math.floor(Math.min(a,b))+1;k<end;k++){
          const t=(k-a)/(b-a);
          if(!below(x+(u-x)*t,y+(v-y)*t,z+(h-z)*t))return false;
        }
        return true;
      };
      return through(x,u)&&through(y,v)&&through(x-y,u-v);
    };
    const hidden=i=>{
      if(w[i]>.001||w[i+1]>.001||w[i+2]>.001||w[i]<-13.01)return false;
      // 触发物底脚和门框留给碰撞与存档恢复，不让遮挡裁面影响它们的最低点。
      const pk=Math.floor(material[i]/32);
      if(pk&&(pk<PK.tree||pk>=PK.lamp))return false;
      const a=i*3,b=a+3,d=a+6;
      if(p[a+2]>9.7||!mask.full(Math.floor(p[a]),Math.floor(p[a+1]))||!below(p[a],p[a+1],p[a+2]))return false;
      const l=Math.min(p[a],p[b],p[d]),r=Math.max(p[a],p[b],p[d]);
      const t=Math.min(p[a+1],p[b+1],p[d+1]),u=Math.max(p[a+1],p[b+1],p[d+1]);
      if(r-l+u-t>=1.87||Math.ceil(l)<=r&&Math.ceil(t)<=u)return false;
      for(let x=Math.floor(l);x<=Math.floor(r);x++)for(let y=Math.floor(t);y<=Math.floor(u);y++){
        if(!mask.full(x,y))return false;
      }
      if(!below(p[b],p[b+1],p[b+2])||!below(p[d],p[d+1],p[d+2]))return false;
      return edge(a,b)&&edge(b,d)&&edge(d,a);
    };
    let dst=start;
    for(let j=start;j<w.length;j+=3){
      if(hidden(j)){
        // 离线还需把树梢的采样范围换到剔除地下三角形之后的编号。
        m.firTrim?.(j);
        continue;
      }
      if(dst!==j){
        for(let k=0;k<3;k++){w[dst+k]=w[j+k];material[dst+k]=material[j+k];}
        for(let k=0;k<9;k++){
          const a=3*dst+k,b=3*j+k;
          p[a]=p[b];n[a]=n[b];c[a]=c[b];
        }
      }
      dst+=3;
    }
    p.length=n.length=c.length=dst*3;w.length=material.length=dst;
  }
  // 同一阵风下的草分布成片，林脚密、开阔处矮，成丛露出泥土和枯叶。
  // 只在开放的自然地表生长。露水、秋草和树影交给统一光照，不直接画进贴片。
  function lowMeadow(m,id,oo,land,support,inside,planted,bench) {
    if(oo.snowy||id==='snow'||id==='antarctic'||['sea','beach','desert'].includes(id))return;
    const wet=id==='lake',wood=id==='forest',broad=wood||id==='jungle'||id==='coffee';
    const country=land.country,fallow=oo.dry||oo.season==='autumn';
    const seed=67231+941*seedOf(id),floorId=wet?-16:-9;
    const pad=wet?1.91:1.31;
    const cache=new Map();
    const h=(x,y)=>{
      const k=x*128+y;
      let z=cache.get(k);
      if(z==null)cache.set(k,z=support(x,y));
      return z;
    };
    const floor=(x,y)=>meshFloor(x,y,h);
    const ok=(x,y,r)=>{
      if(!inside(x,y,r+.876))return false;
      if(x>bench.u-5.878-r&&x<bench.u+5.957+r&&y>bench.v-4.341-r&&y<bench.v+4.061+r)return false;
      if(y>43.2&&Math.abs(x-24)<2.167+r)return false;
      if(country&&PP.COUNTRY3D?.reserve(id,x,y,r))return false;
      return true;
    };
    // 工位到站位的草会被踩矮。小铲停靠时在未伸手的一侧，不能只按玩家双脚避草。
    const walking=(PP.FIELDWORK?.sites?.(id)||[]).map(s=>{
      const x=s.x-s.u,y=s.y-s.v;
      return {u:s.u,v:s.v,x,y,n:1/(x*x+y*y||1),base:s.kind==='reed'?1.132:1.003};
    });
    const apron=PP.CRAFTYARDS?.district(id)?.workGap;
    const footprint=(u,v,width,height,bow)=>{
      let clearance=wet?PP.WILDLANDS?.pierGap?.(u,v)??3:3;
      if(apron)clearance=Math.min(clearance,apron(u,v)-.504);
      for(const w of walking){
        const x=u-w.u,y=v-w.v;
        if(Math.abs(x)>4.91||Math.abs(y)>4.91)continue;
        const k=Math.min(1,Math.max(0,(x*w.x+y*w.y)*w.n));
        clearance=Math.min(clearance,Math.hypot(x-k*w.x,y-k*w.y)-w.base+(.428*w.base)*k);
      }
      // 按 Mesh.sprig 梢宽最大值、根颈外探和风动留边。毗邻常踩处只剩新芽。
      if(clearance<=.116)return 0;
      const breadth=width*1.048;
      const edge=Math.hypot(.835*breadth,height*bow+Math.min(.133*breadth,.33*height));
      const scale=(clearance-.067)/edge;
      return scale<.201?0:Math.min(1,scale);
    };
    const plants=wet?2620:country?6304:wood?4480:3016;
    const root=fallow?'#685037':wet?'#375440':broad?'#2d4935':'#394f32';
    const bright=fallow?'#c2a373':broad?'#82a665':wet?'#8cae6b':'#a4bb71';
    const bank=land.wl??-99;
    const pick=m.pick;m.pk(g3.PICK_THROUGH);
    // 距大片密集草带越远，可留出的低草越疏。在路边加一层收口，不盖住磨坊辙印。
    for(let j=0;j<plants;j++){
      let x,y;
      const k=seed+j;
      if(wet&&j%5===0&&PP.SPRINGS?.station){
        const path=PP.SPRINGS.station;
        const s=H(k,25)*(path.length-1),q=Math.floor(s);
        x=path[q][0]+(path[q+1][0]-path[q][0])*(s-q)+4.3*(H(k,28)-.5);
        y=path[q][1]+(path[q+1][1]-path[q][1])*(s-q)+4.3*(H(k,29)-.5);
      }else if(j%6===0&&planted.length){
        const a=H(k,11)*6.283,r=.377+1.445*H(k,12);
        const p=planted[Math.floor(H(k,13)*planted.length)];
        x=p[0]+r*Math.cos(a);y=p[1]+r*Math.sin(a);
      }else{
        x=floorId+(54-floorId)*H(k,4);y=floorId+(54-floorId)*H(k,5);
      }
      if(!ok(x,y,.126))continue;
      const z=floor(x,y);
      if(z<bank+.17||z>(land.snowAbove??100)-2.39)continue;
      const grain=vn(x*.36-y*.13,y*.439+x*.096,41),tuft=vn(.957*x,y*.871,14);
      const mood=.61*grain+.39*tuft,drift=H(k,19);
      const gap=Math.min(trailAt(x,y,id).d,wet&&PP.SPRINGS?PP.SPRINGS.pathGap(x,y)+.338:Infinity,
        country?(PP.COUNTRY3D?.trackGap?.(id,x,y)??Infinity)+.534:Infinity);
      if(gap<1.018||mood<.142+drift*.262&&gap>pad)continue;
      const sun=H(k,9)*.256+.665*mood+.082;
      const scale=sm(Math.min(1,(gap-.811)*.98))*.742+.297;
      const reach=(.274+.363*drift+.188*mood)*scale;
      const size=(.272+.243*drift+.368*mood)*(wood?.84:1);
      const n=1+(country||wet&&j%5===0||mood>.57?1:0)+(country&&mood>.698?1:0);
      const tone=mix(root,bright,.155+.34*sun);
      const leaf=shade(bright,.823+.259*sun+.111*H(k,7));
      for(let i=0;i<n;i++){
        const a=H(k,8)*6.283+i*1.956;
        const u=x+.178*i*Math.cos(a),v=y+.143*i*Math.sin(a);
        const wb=size*(.806+.289*H(k,i+11));
        const height=reach*(.708+.379*H(k,i+17));
        const style=wet&&z<bank+1.05?4:fallow&&drift>.684?5:broad&&i===0&&drift>.419?6:
          (id==='farm'||id==='pasture')&&i===1&&drift>.76?3:(i+j)%3;
        const bow=.078+.189*H(k,i+41),sizeAt=walking.length?footprint(u,v,wb,height,bow):1;
        if(sizeAt)m.sprig(floor,u,v,a,wb*sizeAt,height*sizeAt,style,tone,leaf,bow,.087+.068*H(k,i+58));
      }
    }
    m.pk(pick);
  }
  function build(id, o = {}) {
    const inside = (u,v,pad=0) => { const du=u-C0[0],dv=v-C0[1]; return Math.hypot(du,dv)<coastRadius(Math.atan2(dv,du),id)-pad; };
    if (!B[id]) id = 'forest';
    const site=local(id);
    if(site){
      const m=site.build(o);
      m.at(0,0,0);m.pk(0);
      if(id==='metro')doorFrame(m,GATE.u,GATE.v,gateBase(site.height(GATE.u,GATE.v-1.5)),PK.gate,id,o);
      else if(id==='brook')PP.WILDLANDS.verge(m,id,{...o,snowy:!!o.snow},a=>coastRadius(a,id),
        (x,y)=>meshFloor(x,y,site.height),site.water);
      PP.BENTHOS?.room(m,id,site.water,site.floor,o.season);
      return m;
    }
    const b = B[id], m = new Mesh(), STEP = 1.0, temperate = temperateZone(id);
    const snowy = !!b.snowy || !!(o.snow && temperate), leaf = (o.season === 'autumn' && temperate && !snowy) ? ['#b99364', '#bd8262', '#c7ad72', '#929775'] : ['#729266', '#89a576', '#a1b789', '#68895f'];
    const oo = { view:SPAWN, season: temperate ? o.season : 'summer', snow: snowy, leaf, snowy, dry: id === 'savanna' || id === 'desert' };
    const workGap=PP.CRAFTYARDS?.district(id)?.workGap;
    const surfaces=new Map(),coast=[];
    const bay=id==='beach'||id==='sea'?lagoon(m,id,b.wl):null;
    const h = (u,v)=>hAt(id,u,v), col = (u, v, z) => {
      if(b.country&&PP.COUNTRY3D?.groundPaint){
        const grain=vn(u*.173,v*.168,63)*.586+vn(u*.383,v*.397,77)*.242+vn(u*.78,v*.62,375)*.172;
        return PP.COUNTRY3D.groundPaint(id,u,v,z,grain,oo.season,snowy);
      }
      if(id==='snow'||id==='antarctic'){
        // 冰原的亮面留给屋脊、冰棱和动物。积雪随低洼和长风纹染上天色。
        const sweep=.5+.5*Math.sin(.494*u-.336*v+2.043*vn(u*.25,v*.14,37));
        const light=sm(.51*vn(u*.134,v*.134,77)+.263*sweep+.227*Math.min(1,Math.max(0,(z+.6)*.4)));
        return mix(id==='snow'?'#b4c7d5':'#b1cad7',id==='snow'?'#e2e6e4':'#e1e6e4',light);
      }
      if(id==='lake'){
        // 岸线一侧有退水留下的浅苇褐，另一侧是疏林下的冷草色。冬季积雪停在水线以上。
        const silt=vn(.15*u-.11*v,.27*v,69),speck=vn(u*.52,v*.52,37);
        const band=.5+.5*Math.sin(.613*u+.357*v+silt*2.914),dry=sm(Math.max(0,Math.min(1,(z-b.wl-.026)*1.16)));
        const bank=mix('#93846c','#c4b18e',sm(.621*silt+.379*speck));
        const pool=mix('#526e66','#8d9e83',sm(.541*speck+.459*band));
        const top=snowy?mix('#aec4cf','#e4e7de',sm(.73*silt+.27*speck)):
          oo.season==='autumn'?mix('#5b6751','#c1a267',sm(.65*silt+.35*band)):
          mix(oo.season==='summer'?'#426252':'#4f6d58',oo.season==='summer'?'#98b578':'#a9bb74',
            sm(.587*silt+.164*speck+.249*band));
        return mix(mix(bank,pool,sm(Math.min(1,Math.max(0,(b.wl-z)*.21)))),top,dry);
      }
      if(snowy&&shoulders[id]){
        // 积雪的两张面。风脊受顶光，凹面看见裸岩和草根。沿路硬雪由最后的脚印颜色收口。
        const skiff=vn(u*.185,v*.17,77),cross=vn(u*.348-v*.238,v*.289,113);
        const frost=sm(.616*skiff+.207*cross+.177*(.5+.5*Math.sin(.692*v+.407*u+2.335*skiff)));
        if(id==='antarctic')return mix('#aec9cb','#e9ece4',frost);
        if(id==='snow')return mix('#c3cbd4','#f4ede0',frost);
        if(id==='mountain')return mix('#c1d1d6','#eeefe3',frost);
        return mix(id==='forest'?'#b4bbb7':'#b5c6d2','#edece2',frost);
      }
      if (snowy || (b.snowAbove && z >= b.snowAbove)) return mix('#dde7ed', '#f2f5f4', vn(u * 0.16, v * 0.16, 77));
      if (b.snowAbove && z > b.snowAbove - 3) {
        const frost=mix('#dde7ed','#f2f5f4',vn(u*.16,v*.16,77));
        return mix('#829075',frost,sm((z+3-b.snowAbove)/3));
      }
      // 大块渐变的草色和泥土，避免每格一种颜色的棋盘。
      const values=vn(u*.19,v*.19,63)*.66+vn(u*.51,v*.51,77)*.34;
      if(bay){
        const shell=id==='beach',sun=.5+.5*Math.sin(.741*u+.57*v+4.18*values);
        const grain=.5+.5*Math.sin((shell?.793:1.057)*u-.54*v+2.46*values);
        const dunes=mix(shell?'#ad8d76':'#ad947f',shell?'#e1c69e':'#e6d5b6',sm(.647*values+.186*sun+.167*grain));
        const sand=mix(dunes,shell?'#a58f72':'#8d9e93',.457*sm(Math.min(1,Math.max(0,(b.wl+.37-z)*.464))));
        const moss=PP.WILDLANDS.duneTint(id,u,v);
        const dry=sm(Math.min(1,Math.max(0,(z-b.wl-.145)*1.961)));
        const mulch=mix('#89694f',shell?'#98a76a':'#789d78',sm(.69*values+.31*sun));
        return mix(sand,mulch,sm(moss)*dry*(.64+.29*values));
      }
      if(id==='desert'){
        const ripple=.5+.5*Math.sin(.82*u+.323*v+2.11*values);
        const salt=vn(.325*u-.217*v,.136*v,189);
        const dune=mix('#ad826c','#dfcb9f',sm(values*.529+.315*ripple+.156*salt));
        const blue=knoll(u,v,16.61,19.77,9.119,7.777,1);
        return mix(mix(dune,'#9f836f',sm(Math.max(0,(salt-.51)*1.72))*.51),'#8f925f',.839*blue);
      }
      if(id==='forest'){
        // 林下阴坡偏青，根盘向阳的一面被苔藓和枯叶染黄。
        const mound=Math.min(1,Math.max(0,(z-.3)*.267)),fall=oo.season==='autumn';
        const root=knoll(u,v,29.974,40.739,8.17,4.89,1)+knoll(u,v,17.826,32.681,5.36,8.38,1);
        const sun=knoll(u,v,26.81,31.91,5.739,6.938,1)+knoll(u,v,15.119,41.769,4.88,4.48,1);
        const moss=mix(fall?'#6a5a4c':'#395748',fall?'#c49a60':'#9dad65',sm(.72*values+.28*mound));
        return mix(mix(moss,fall?'#625346':'#395052',root*.427),fall?'#d7aa61':'#aabb70',sun*.557);
      }
      if(id==='jungle'){
        const canopy=.5+.5*Math.sin(.416*u-.292*v+1.36*Math.sin(v*.214)+2.08*values);
        const margin=sm(Math.min(1,Math.abs(v-24-Math.sin(.25*u)*4)*.178));
        const gap=knoll(u,v,20.4,34.184,6.187,5.658,1),litter=vn(.25*u+.5*v,.351*v,177);
        const shade=mix('#285051','#7c8e53',sm(.58*values+.42*canopy));
        const floor=mix(shade,mix('#927858','#b2ba64',litter),margin*sm(values)*.46);
        return mix(floor,'#a5b86e',gap*.729);
      }
      if(id==='mountain'){
        const snow=sm(Math.min(1,Math.max(0,(z-2.22)*.174)));
        const winds=.5+.5*Math.sin(.416*u+.292*v+1.23*Math.sin(u*.275)+2.23*values);
        const puff=knoll(u,v,23.117,37.691,7.031,4.978,1);
        const alpine=mix('#4c6655',oo.season==='autumn'?'#c7aa70':'#abb56f',sm(.584*values+.416*winds));
        return mix(mix(alpine,'#bcaf79',puff*.426),'#778689',snow*.617);
      }
      if(id==='academy')return mix('#386766',oo.season==='autumn'?'#c69a66':'#8faf7b',sm(values));
      if(id==='savanna'){
        const streak=.5+.5*Math.sin(.961*v-.397*u+2.591*values);
        const ochre=mix('#986a52','#c8b884',sm(.594*values+.314*streak+.092*Math.min(1,z*.411)));
        // 河谷浅滩保留一线发绿的草色，向上过渡到泥与燥草。
        const pool=knoll(u,v,16.927,26.137,7.033,6.137,.421)+knoll(u,v,30.57,28.79,7.71,5.903,.371);
        const flood=.575*sm(Math.max(0,Math.min(1,(vn(.17*u,.22*v,144)-.414)*2.12)));
        return mix(ochre,'#768254',pool+flood);
      }
      const c=mix(b.top[1],b.top[2],values),arid=['beach','sea','desert'].includes(id);
      const sunlit=arid?'#f4d79c':oo.dry?'#eac075':oo.season==='autumn'?'#eab968':'#bed379';
      const low=arid?'#b99472':oo.dry?'#a6844d':'#476e4e';
      return mix(c,mix(low,sunlit,sm(values)),.52);
    };
    function surface(p){
      const [x,y,z]=p,key=x*128+y,integer=Number.isInteger(x)&&Number.isInteger(y);
      if(integer&&surfaces.has(key))return surfaces.get(key);
      const dx=(h(x+.15,y)-h(x-.15,y))/.3,dy=(h(x,y+.15)-h(x,y-.15))/.3;
      const n=[-dx*1.155/2.83,-dy*1.155/2.83,1],len=Math.hypot(...n);
      const distance=Math.min(trailAt(x,y,id).d,Math.hypot(x-landmark(id).u,y-landmark(id).v)-4.3);
      const spread=id==='forest'?1.37:1.65;
      const blend=1-sm(Math.max(0,Math.min(1,(distance-.56+vn(x*.7,y*.7,9)*.53)/spread)));
      const shades=PP.WILDLANDS.pathTints[id];
      const road=b.country&&PP.COUNTRY3D?.pathPaint?PP.COUNTRY3D.pathPaint(id,vn(x*.57,y*.57,38),distance):
        shades?mix(shades[0],shades[1],.27+.48*vn(x*.57,y*.57,38)):mix(b.soil,'#e0c496',.38+.34*vn(x*.57,y*.57,38));
      const rock=sm(Math.min(1,Math.max(0,(Math.hypot(dx,dy)-.64)/1.35)));
      let bare=rock;
      let tone=mix(col(x,y,z),
        snowy&&shoulders[id]?'#adbfca':id==='desert'?'#ae8067':id==='savanna'?'#9a755d':'#969487',rock);
      if(id==='forest'&&!snowy&&rock>.001){
        // 林下雨水顺切坡汇到树脚。真正的陡壁露出石芯，其余坡面保留湿润的腐殖层。
        const plume=vn(.484*x-.238*y,.239*x+.412*y,43),rind=vn(x*.773,y*.69,137);
        const shadow=sm(unit(.817*plume+.537*rind-.154*dy+.079*dx-.073));
        const steep=sm(unit((Math.hypot(dx,dy)-2.046)*.681));
        const humus=mix('#615441','#a48a64',.48*plume+.52*rind);
        const shade=oo.season==='autumn'?mix('#675637','#968049',plume):mix('#354939','#809449',plume);
        const sod=mix(humus,shade,.286+.571*shadow);
        const stone=mix('#525047','#8c7763',sm(.639*plume+.361*rind));
        tone=mix(col(x,y,z),mix(sod,stone,steep*.923),rock);
        bare=rock*(.49+.48*steep-.289*shadow*(1-steep));
      }
      if(id==='desert'||snowy&&(id==='snow'||id==='antarctic'||id==='mountain')){
        // 一个坡顶只有一套光照法线。背风的沙凹沉淀深砂，雪槽偏冷，峰缘反射天光。
        const crest=windBank(id,x,y),sand=id==='desert';
        const weight=sm(unit((distance-.961)*.733))*sm(unit((z-(b.wl??-12)-.42)*.512))*(1-rock*.76);
        const dye=sand?mix('#b68468','#f6d496',sm(crest)):mix('#adbed4','#f3f5f4',sm(crest));
        tone=mix(tone,dye,(sand?.081+.313*crest:.226+.169*crest)*weight);
      }
      // 同一个岸线顶点按水深只着色一次，避免水边、雪地出现方格色块。
      if(id==='lake'){
        // 岸壁在退水后露出的部分比干土冷暗，背光侧仍带林下苔色。不能给悬崖
        // 抹上平缓沙滩的亮青边，也不能把整面岩坡当成一块等色灰石。
        const stain=vn(x*.314+y*.118,y*.382,89),shade=vn(x*.73,y*.661,137);
        const wall=mix('#444948','#736956',sm(.615*stain+.385*shade));
        const hung=mix(wall,snowy?'#a8b7bb':oo.season==='autumn'?'#6e623d':'#44583c',
          .619*sm(Math.max(0,Math.min(1,.423*stain+.774*shade))));
        const damp=sm(Math.min(1,Math.max(0,(b.wl+1.23-z)*.781)));
        const bank=mix(col(x,y,z),mix('#5d5949','#ad9369',stain),.418*damp);
        tone=mix(bank,mix(hung,'#303e3c',damp*.419),rock*.947);
      }else if(b.wl!=null && !snowy){
        const shore=sm(Math.max(0,Math.min(1,(b.wl+.68-z)/.77)));
        const depth=sm(Math.max(0,Math.min(1,(b.wl-z)/3)));
        tone=mix(tone,mix(mix(b.soil,'#dcd5b9',.62),'#5c9694',depth),shore);
      }
      const footpath=b.country?PP.COUNTRY3D?.trackGap?.(id,x,y):
        id==='lake'&&y<25?PP.SPRINGS?.pathGap?.(x,y):Infinity;
      const path=snowy?(shoulders[id]?mix('#99afbb','#d5ddd9',vn(x*.49,y*.61,79)):
        mix('#97b8cd','#dae7ee',vn(x*.49,y*.61,79))):road;
      // 走道中间留下踩出的土，边沿仍能读到下面的岩色和草地。雪地收窄硬边，别变成均宽的蓝毯。
      let wear=id==='lake'?blend*(1-rock)*sm(Math.min(1,Math.max(0,z-b.wl))):blend;
      if(id==='forest'&&!snowy)wear*=1-.809*rock;
      if(b.country){
        const dirt=vn(x*.474-y*.186,y*.561,73);
        wear*=snowy?.413+.223*dirt:.647+.244*dirt;
      }else if(shoulders[id]){
        const grains=vn(x*.334-.186*y,y*.24,.541);
        wear*=snowy?.52+.17*grains:id==='jungle'?.516+.19*grains:.72+.184*grains;
      }
      if(workGap){
        // 交班线和工作位共用同一张地表。常走处露出吸水的褐土，越偏离脚印，草叶越长。
        const wearAt=workGap(x,y);
        if(wearAt<1.664){
          const width=.982+.361*vn(x*.796,y*.632,37);
          wear=Math.max(wear,sm(Math.max(0,1-wearAt/width))*(snowy?.466:.789));
        }
      }
      if(footpath<2.062){
        const pebbles=vn(x*.784+y*.24,y*.69,21);
        const span=id==='lake'?1.38:id==='pasture'?1.227:1.043;
        const w=sm(Math.max(0,Math.min(1,(span+.163*pebbles-footpath)/span)));
        const edge=id==='lake'?sm(Math.min(1,Math.max(0,z-b.wl)))*(1-rock):1;
        wear=Math.max(wear,w*edge*(snowy?.574:.823+.146*pebbles));
      }
      // 草盖的厚度独立于草色。秋季黄叶不能被误认为踩实的地面。
      const margin=b.wl!=null?sm(Math.min(1,Math.max(0,(b.wl+.539-z)*1.963))):0;
      const thin=Math.max(bare,margin,wear,b.snowAbove&&z>b.snowAbove-2?Math.min(1,(z+2-b.snowAbove)*.5):0);
      const vertex={normal:n.map(v=>v/len),color:mix(tone,path,wear),thin};
      if(integer)surfaces.set(key,vertex);
      return vertex;
    }
    // 车轮压过的两道痕迹直接染进原地形，按二分最长边细分，复用公用边上的颜色。
    // 不加漂在泥面上的薄片，不改变高度、行走法线与碰撞。两端在门洞前渐渐消失。
    const pressed=new Map();
    const dryGrass=oo.season==='autumn'||id==='savanna'||oo.dry?255:0;
    function groundCode(a,b,c){
      const at=m.w.length-3,base=393216+dryGrass*256;
      // 负区间才表示静止实体。正数是能穿行的软枝，误用会穿过整片地面。
      m.w[at]=-base-Math.round(a*255);m.w[at+1]=-base-Math.round(b*255);m.w[at+2]=-base-Math.round(c*255);
    }
    const scuffs=PP.COUNTRY3D?.trampled?.[id];
    // 松土、杂草和被压薄的畦边共用这片地，保留人手犁出的秩序，同时不能有一块悬在草原上的褐色底板。
    const sheafBeds=id==='farm'?PP.COUNTRY3D.sites(id).filter(s=>s.kind==='wheat'):null;
    const byBed=(x,y,pad)=>sheafBeds&&sheafBeds.some(s=>{
      const a=Math.abs(x-s.u),b=Math.abs(y-s.v);
      return a<3.092+pad&&b<3.34+pad&&(a>1.734-pad||b>2.08-pad);
    });
    const byScuff=(x,y,pad)=>scuffs&&scuffs.some(([u,v,a,r])=>Math.abs(x-u)<a*1.16+pad&&Math.abs(y-v)<r*1.16+pad);
    function wheelColor(p,normal,soil){
      const [x,y]=p,key=x*4096+y;
      if(pressed.has(key))return pressed.get(key);
      const grit=vn(1.713*x,1.262*y,94),drift=vn(x*.71,y*.82,993);
      let color=soil,thin=surface(p).thin;
      if(id==='farm'&&x>18.59){
        const track=trailAt(x,y,id).d-.514-.087*drift;
        const faded=sm(Math.min(1,Math.max(0,(y-32.427)*.721)))*sm(Math.min(1,Math.max(0,(45.008-y)*1.15)));
        const groove=Math.exp(-track*track*(61+32*grit));
        const berm=Math.exp(-((track-.136)**2)*54);
        const dye=snowy?'#748ba3':'#795d43',dust=snowy?'#cfd9d8':'#c6af88';
        const rub=faded*(.208+.257*grit+.143*drift);
        color=mix(mix(soil,dye,rub*groove),dust,.358*berm*rub);
        thin=Math.max(thin,groove*faded);
      }
      // 水槽附近的泥脚印、谷场落秆和车轴两道浅痕都写进草皮本身。
      // 被踩薄的地面仍吃到同一片天空和草地的明暗，雪天透出压低的渐变。
      if(scuffs)for(const [u,v,a,r,key,kind] of scuffs){
        if(Math.abs(x-u)>a*1.16||Math.abs(y-v)>r*1.16)continue;
        const rut=kind==='rut',wet=kind==='wet';
        const du=(x-u)/a,dv=(y-v)/r;
        const noise=vn(x*3.7,y*2.53,key),grain=vn(x*6.27,y*5.21,key+.374);
        const reach=rut?Math.hypot(du,dv+.167*Math.sin(du*3.89)+.143*du):
          Math.hypot(du+.19*(drift-.5),dv+.149*(grit-.5));
        const t=sm(Math.min(1,Math.max(0,(1.016-reach+.279*(noise-.5)+.13*(grain-.5))/(rut?.697:.827))));
        const dust=snowy?mix('#91a2ac','#cad1d0',drift):wet?mix('#61513f','#a19162',noise):
          mix(rut?'#634632':'#876044','#baa471',grit*.56+grain*.44);
        const density=t*(.682+.172*noise+.084*grain);
        color=mix(color,dust,density*(snowy?.659:1));
        thin=Math.max(thin,t*(.871+.124*noise));
      }
      if(sheafBeds)for(const plot of sheafBeds){
        const u=x-plot.u,v=y-plot.v;
        if(Math.abs(u)>3.17||Math.abs(v)>3.35)continue;
        const r=((u/2.405)**8+(v/2.612)**8)**.125;
        const chips=vn(5.12*u,7.3*v,plot.pk+1),wind=vn(x*1.83,y*2.67,54);
        const edge=r+.086*(wind-.5)+.129*(grit-.5)+.049*(chips-.5);
        const wear=sm(Math.min(1,Math.max(0,(1.236-edge)*3.31)));
        const clay=snowy?mix('#a6acad','#d6d6cf',chips):mix('#78583e','#b18b5d',.39*grit+.37*wind+.24*chips);
        const stubble=sm(Math.min(1,Math.max(0,(1.28-edge)*3.86)));
        color=mix(mix(color,snowy?'#cfd4d5':'#beaa73',stubble*(.316+grit*.191)),clay,wear*.947);
        thin=Math.max(thin,wear*.956);
      }
      const len=Math.hypot(...normal);
      const v={p,normal:normal.map(n=>n/len),color,soil,thin};pressed.set(key,v);
      return v;
    }
    function axle(a,b,c,mt){
      const sq=(x,y)=>(x.p[0]-y.p[0])**2+(x.p[1]-y.p[1])**2;
      const f=sq(a,b),g=sq(b,c),j=sq(c,a),len=Math.max(f,g,j);
      if(g>f&&g>=j)[a,b,c]=[b,c,a];
      else if(j>f&&j>g)[a,b,c]=[c,a,b];
      if(len>.017){
        const x=(a.p[0]+b.p[0])*.5,y=(a.p[1]+b.p[1])*.5;
        if((id==='farm'&&x>18.59&&Math.abs(trailAt(x,y,id).d-.563)<.226+Math.sqrt(len)*1.205)||
           len>.052&&byScuff(x,y,Math.sqrt(len)*.673)||
           len>.139&&byBed(x,y,Math.sqrt(len)*.673)){
          const mid=wheelColor([x,y,(a.p[2]+b.p[2])*.5],a.normal.map((v,i)=>(v+b.normal[i])*.5),mix(a.soil,b.soil,.5));
          axle(c,a,mid,mt);axle(b,c,mid,mt);
          return;
        }
      }
      m.triN(a.p,b.p,c.p,a.normal,b.normal,c.normal,a.color,b.color,c.color,mt);
      if(mt===M.grass)groundCode(a.thin,b.thin,c.thin);
    }
    const cover=id==='forest'||id==='lake'||id==='jungle'?soilMask():null;
    const winterLane=sledway(id),pressSnow=winterLane?.mesh(m);
    const frozenEdges=id==='antarctic'?[]:null;
    // 地面：一格一格（四个角的高度各不相同，起伏是连续的），边上一圈往下收成岩石的根
    for (let u = id==='lake'?-20:C0[0] - RAD - 4; u < C0[0] + RAD + 4; u += STEP) for (let v = id==='lake'?-18:C0[1] - RAD - 4; v < C0[1] + RAD + 4; v += STEP) { const cu = u + STEP / 2, cv = v + STEP / 2; if (!inside(cu, cv, -STEP)) continue;
      const z00 = h(u, v), z10 = h(u + STEP, v), z11 = h(u + STEP, v + STEP), z01 = h(u, v + STEP), zc = (z00 + z10 + z11 + z01) / 4;
      // 使用整个网格一致的基材，顶点涂色、沉积与节理由真实高度、坡度和水线控制。
      const mt=snowy?M.snow:['desert','beach','sea'].includes(id)?M.soil:M.grass;
      const points = edgeClip([[u, v, z00], [u + STEP, v, z10], [u + STEP, v + STEP, z11], [u, v + STEP, z01]], h, inside, coast);
      cover?.put(u,v,points);
      if(bay)bay.add(points);
      for (let j = 1; j + 1 < points.length; j++) {
        const verts=[points[0],points[j],points[j+1]];
        const samples=verts.map(surface);
        const colors=samples.map(s=>s.color);
        const normals=samples.map(s=>s.normal);
        if(pressSnow&&winterLane.near(cu,cv)&&points.length===4&&verts.every(q=>Number.isInteger(q[0])&&Number.isInteger(q[1])))
          pressSnow(verts,samples);
        else if((id==='farm'&&cv>28.43&&cu>19.34&&cu<34.67&&trailAt(cu,cv,id).d<3.44)||byScuff(cu,cv,STEP)||byBed(cu,cv,STEP))
          axle(...verts.map((p,k)=>wheelColor(p,normals[k],colors[k])),mt);
        else {
          m.triN(...verts,...normals,...colors,mt);
          if(mt===M.grass)groundCode(samples[0].thin,samples[1].thin,samples[2].thin);
        }
      }
      if (b.wl != null && (bay?points.some(p=>p[2]<b.wl):Math.min(z00,z10,z11,z01)<b.wl) && (!b.wet || b.wet(cu, cv))) {
        const depth=Math.min(1,Math.max(0,b.wl-zc)/2.8);
        const wc=bay?null:b.ice?'#c9dfe8':id==='lake'?mix('#8ba89a','#537f85',depth):mix('#8ab5ad','#578e9c',depth);
        const wm=b.ice?M.pice:M.lake;
        for (let j = 1; j + 1 < points.length; j++) waterTri(m, [points[0], points[j], points[j + 1]], b.wl, wc, wm,bay,frozenEdges);
      } }
    // 水晶球下潜后只需要海床的顶面。留住真实的三角网、法线与颜色，另让内壁
    // 在边缘接住沙地，不将浮岛的岩根、防漏围板和外壁藤蔓折进水下。
    const bedEnd=bay||id==='lake'?m.w.length:0;
    if(bay)bay.seal();
    PP.ISLE_ROOTS.build(m,id,coast,{snow:snowy,season:oo.season,wl:b.wl,bay:!!bay,ice:b.ice,wet:b.wet,
      // 内陆的水底和岸崖可能比同方向上岩层收腰的位置低得多。
      floor:b.wl!=null&&!bay?(x,y)=>meshFloor(x,y,h):null});
    if(id==='jungle'||id==='antarctic')waterRim(m,id,coast,b);
    if(frozenEdges)frostShore(m,frozenEdges,b,(x,y)=>meshFloor(x,y,h));
    PP.WILDLANDS.verge(m,id,oo,a=>coastRadius(a,id),(x,y)=>meshFloor(x,y,h),b.wl,surface);
    if(bedEnd)m.globeLayers={wet:[[0,bedEnd,5],[m.w.length,-1]]};
    const strandStart=m.p.length;
    m.taperLeaves=!!cover;
    // 门 + 一条小路
    const gz = h(GATE.u, GATE.v - 1.5); doorFrame(m, GATE.u, GATE.v, gateBase(gz), PK.gate,id,oo);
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
    if(id==='antarctic')workOptions.swatch=(x,y)=>surface([x,y,h(x,y)]);
    if(b.country)PP.COTTAGES?.build(m,id,{...bench,z:lz},workOptions,PK.lmk);
    else PP.WILDLANDS.workshop(m,id,workOptions,bench,PK,(x,y)=>meshFloor(x,y,h));
    // 草木：按密度撒，不长在路上、门口、地标边上、水里
    const farmCore=(u,v,pad)=>id==='coffee'&&u>9.57-pad&&u<38.4+pad&&v>17.55-pad&&v<42.7+pad;
    const okAt = (u, v, pad) => !farmCore(u,v,pad) && !(b.country && PP.COUNTRY3D?.reserve(id,u,v,pad+.32)) && (b.country?!(u>16-pad&&u<24+pad&&v>29-pad&&v<36+pad):!dens.some(([x,y])=>Math.hypot(u-x,v-y)<2.66+pad)) && inside(u, v, 2 + Math.max(0, pad * 0.3)) && trailAt(u,v,id).d > pad + 1.5 && Math.hypot(u - GATE.u, v - GATE.v + 2) > pad + 3 && Math.hypot(u-bench.u,v-bench.v) > pad + 7 && !(b.wl != null && h(u, v) < b.wl + 0.25);
    // 原来的种树循环误放在单行注释后面，整片风景从未真正种过树。
    // 成群的高树与幼树间留空地；最多 36 棵，避免重新生成碰撞时暴涨。
    const nT = Math.min(id === 'jungle' || id === 'forest' ? 32 : id === 'lake' ? 19 : 36, Math.round(Math.PI * RAD * RAD * b.dens)), planted = [];
    woods.set(id,planted);
    let glade=-1;
    for (let i = 0; i < nT * 22 && planted.length < nT; i++) {
      const group = i % 7, a = group * 0.89 + 0.15, radius = 14 + H(group, 49) * 6;
      // 两株栎树框住入口，转弯后露出桦树根台。西侧栎树贴近林径，留出根系净宽。
      const stand=id==='forest'?forestEdge[i]:b.country?PP.COUNTRY3D?.grove?.[id]?.[i]:null,birch=!b.country&&stand?.[2]==='birch';
      const u=stand?stand[0]:24+Math.cos(a)*radius+(H(i,51)-.5)*14;
      const rawV=stand?stand[1]:24+Math.sin(a)*radius+(H(i,52)-.5)*14;
      // 湖的东岬栎木沿湿坡生长，给上岸和进站的行人留出山脊。仍按原序取种和拾枝。
      const v=id==='lake'&&u>27&&u<29&&rawV<1.907?3.139:rawV;
      if(!b.country){
        // 门口至工坊、驻留动物分别留出视廊，截掉挡住主体的树干，树冠仍可垂入构图。
        const obscures=(x,y,r,far=1.02)=>{
          const dx=x-SPAWN.u,dy=y-SPAWN.v,d=dx*dx+dy*dy;
          const t=((u-SPAWN.u)*dx+(v-SPAWN.v)*dy)/d;
          return t>-.05&&t<far&&Math.hypot(SPAWN.u+t*dx-u,SPAWN.v+t*dy-v)<r;
        };
        // 花坡上的幼鹿、沙丘的驼峰和草原上的角都要有完整轮廓。也要避开头顶正后方的树干。
        if(id==='academy'&&obscures(instrument[0],instrument[1],2.341,2.1))continue;
        if(id==='desert'&&obscures(dens[0][0]-1.076,dens[0][1],2.3,3.41))continue;
        if(id==='savanna'&&dens.some(([x,y],j)=>obscures(x+(j?-.27:1.76),y,j?3.47:3.23,4.54)))continue;
        if(obscures(bench.u,bench.v,2.15)||(open?open(u,v)<(birch?.54:.82):dens.some(([x,y])=>obscures(x,y,1.51))))continue;
      }
      // 南湾通向泉谷的出水坡。访客从水里站起和顺坡走下都要有落脚空间。
      if(id==='lake'&&u>-.75&&u<2.86&&v>25.5&&v<30.82)continue;
      if (!okAt(u,v,stand&&(b.country||i===2)?1.08:1.9) || lamps(id).some(([x,y])=>Math.hypot(x-u,y-v)<1.65) || Math.hypot(u-bench.u,v-bench.v) < 11.5 || planted.some((p) => Math.hypot(p[0] - u, p[1] - v) < 2.8)) continue;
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
      const pt=[u,v,floor(u,v)];
      if(!b.country||!PP.COUNTRY3D?.farmerTree?.(m,id,sp,pt,height,clearance,i*7+3,oo,floor))
        PP.WILDLANDS.tree(m,id,sp,pt,height,clearance,i*7+3,birch?{...oo,glade:true}:oo,floor);
      planted.push([u,v,sp,h(u,v)]);
      m.pk(0);
    }
    const fieldFloor=(x,y)=>meshFloor(x,y,h);
    if(b.country)for (let i = 0; i < 240; i++) {
      const cluster = Math.floor(i / 8) + seedOf(id)*31, cx = 24 + (H(cluster, 61) - 0.5) * 45, cy = 24 + (H(cluster, 62) - 0.5) * 45;
      const u = cx + (H(i, 64) - 0.5) * 5, v = cy + (H(i, 65) - 0.5) * 5;
      if (!okAt(u, v, 0)) continue;
      let kk = b.under[Math.floor(H(cluster, 63) * b.under.length)];
      if (kk === 'reed') kk = 'grass'; // 芦苇交给真正的岸线分布。
      if (snowy && kk !== 'rock') continue;
      if(workGap?.(u,v)<(kk==='grass'?.534:1.588))continue;
      PP.WILDLANDS.under(m, oo, kk, u, v, fieldFloor(u,v), i, {floor:fieldFloor,workGap});
    }
    if (b.country) {
      if(id==='coffee')PP.WILDLANDS.highland(m,{
        floor:(x,y)=>meshFloor(x,y,h),inside,landmark:bench,dens,trees:planted,way:roads(id),lamps:lamps(id),
        dist:(x,y)=>trailAt(x,y,id).d,seed:seedOf(id)+1
      });
      PP.COUNTRY3D?.understory?.(m,id,fieldFloor,oo,{
        inside,dist:(x,y)=>trailAt(x,y,id).d,lamps:lamps(id),trees:planted
      });
      PP.COUNTRY3D?.build(m,id,fieldFloor,{...oo,fixtureHeight:h,state:PP.COUNTRY?.state});
      m.pk(0);
    } else {
      PP.WILDLANDS.ground(m,id,oo,{
        driftTint:frozenEdges?driftIceTone:null,
        floor:(x,y)=>meshFloor(x,y,h),inside,landmark:bench,dens,valid:okAt,dist:(x,y)=>trailAt(x,y,id).d,wl:b.wl,
        seed:seedOf(id)+1,trees:planted,treePK:PK.tree,way:roads(id),lamps:lamps(id),open,glade,
        court:id==='academy'?court:null,instrument:id==='academy'?instrument:null,groundCode,swatch:(x,y)=>surface([x,y,h(x,y)])
      });
      if(id==='lake')PP.SPRINGS?.grow(m,id,oo,{height:(x,y)=>meshFloor(x,y,h),wl:b.wl,inside},planted,PK.tree);
      PP.FIELD_ART?.build(m,id,(x,y)=>meshFloor(x,y,h),oo);
      if(id==='sea')PP.BENTHOS?.room(m,id,b.wl,(x,y)=>meshFloor(x,y,h),o.season);
      if(habitat(id))PP.WILDLANDS.dive(m,id,{center:habitat(id),inside,radius:a=>coastRadius(a,id),floor:(x,y)=>meshFloor(x,y,h),wl:b.wl,season:oo.season,snowy:oo.snowy});
    }
    lowMeadow(m,id,oo,b,h,inside,planted,bench);
    PP.CRAFTYARDS?.build(m,id,(x,y)=>meshFloor(x,y,h),oo);
    if(m.rockSpans)m.rockSpans=new Int16Array(m.rockSpans);
    if(cover){coveredBySoil(m,strandStart/3,cover);delete m.taperLeaves;}
    if(b.fauna.includes('bird'))airways.set(id,flightTable(id,m.p));
    if(b.fauna.includes('crab'))shoreWalks(id,strandStones(m,strandStart,b.wl));
    if(b.wl!=null&&id!=='sea')PP.BENTHOS?.room(m,id,b.wl,(x,y)=>meshFloor(x,y,h),o.season);
    return m;
  }
  /* 会动的：鸟在天上绕、蝴蝶、萤火、水里的鱼、海边的螃蟹、湖里的野鸭、青蛙、海龟 */
  // 同一条航线在盛夏树冠、雪坡和磨坊叶轮上方有不同的净高。
  // 建模时由真实三角面采样。主线程每帧只读四个相邻控制点，不扫描场景或轮询存档。
  const airways=new Map(),SECTORS=128,STEP_AIR=2*Math.PI/SECTORS;
  const flightLevel=(id,i)=>22+i*1.61+(id==='farm'?11:id==='pasture'?9:id==='academy'?8:id==='orchard'?4:0);
  function flightTable(id,p){
    const S=96,ground=new Float32Array(S*S);
    for(let j=0;j<p.length;j+=9){
      const h=Math.max(p[j+2],p[j+5],p[j+8]);
      if(h<18)continue;
      const x0=Math.max(0,Math.floor(2*Math.min(p[j],p[j+3],p[j+6])));
      const y0=Math.max(0,Math.floor(2*Math.min(p[j+1],p[j+4],p[j+7])));
      const x1=Math.min(S-1,Math.floor(2*Math.max(p[j],p[j+3],p[j+6])));
      const y1=Math.min(S-1,Math.floor(2*Math.max(p[j+1],p[j+4],p[j+7])));
      for(let y=y0;y<=y1;y++)for(let n=y*S+x0,end=y*S+x1;n<=end;n++)if(ground[n]<h)ground[n]=h;
    }
    const loft=new Float32Array(5*SECTORS),arc=new Float32Array(SECTORS);
    for(let i=0;i<5;i++){
      const r=10+i*2.5,level=flightLevel(id,i),length=r*STEP_AIR;
      // 翅尖扫过的半径、风摇和两个样点之间的移动范围。垂直余量计入扑翼和呼吸起伏。
      const reach=1.586+length*.5;
      arc.fill(0);
      for(let k=0;k<SECTORS;k++){
        const a=(k+.5)*STEP_AIR,x=24+r*Math.cos(a),y=24+r*Math.sin(a);
        const l=Math.floor(2*(x-reach)),t=Math.floor(2*(y-reach)),b=2*(y+reach),e=2*(x+reach);
        let h=0;
        for(let v=t;v<=b;v++){
          const dy=Math.max(0,Math.abs(v*.5+.25-y)-.25);
          for(let u=l;u<=e;u++){
            const z=ground[v*S+u];if(z<=h)continue;
            const dx=Math.max(0,Math.abs(u*.5+.25-x)-.25);
            if(dx*dx+dy*dy<=reach*reach)h=z;
          }
        }
        const n=(k+1)%SECTORS,d=h+3.729-level;
        if(d>arc[k])arc[k]=d;if(d>arc[n])arc[n]=d;
      }
      // 提前爬升，过树后滑翔回原来的高度。往返各两圈使环缝的速度连续。
      for(let j=SECTORS*2-1;j>=0;j--){
        const k=j%SECTORS;arc[k]=Math.max(arc[k],arc[(k+1)%SECTORS]-length*1.258);
      }
      for(let j=0;j<SECTORS*2;j++){
        const k=j%SECTORS;arc[k]=Math.max(arc[k],arc[(k+SECTORS-1)%SECTORS]-length*1.061);
      }
      // 三次 B 样条的四个控制点都要覆盖该段，插值才不会切过山脊。
      for(let k=0;k<SECTORS;k++)loft[i*SECTORS+k]=Math.max(arc[k],arc[(k+1)%SECTORS],arc[(k+SECTORS-1)%SECTORS]);
    }
    return loft;
  }
  // 沿用已避开屋脊和树冠的航线。单独盘旋的猎鸟保留外圈，食虫燕在不同高度依次经过。
  const skyUse={forest:[0,2,4],jungle:[0,2,4],savanna:[3],desert:[4],mountain:[3],snow:[4],antarctic:[2,4]};
  const regularFlock=[0,1,2,3,4],flightSlots=id=>skyUse[id]||regularFlock;
  function flightPose(id,i,t){
    const a=t*.15+i*1.3,r=10+i*2.5,x=24+Math.cos(a)*r,y=24+Math.sin(a)*r;
    const profile=airways.get(id),u=a/STEP_AIR,k=Math.floor(u),s=u-k,w=1-s;
    let extra=0,climb=0;
    if(profile){
      const offset=i*SECTORS,j=(k%SECTORS+SECTORS)%SECTORS;
      const b0=profile[offset+(j+SECTORS-1)%SECTORS],b1=profile[offset+j];
      const b2=profile[offset+(j+1)%SECTORS],b3=profile[offset+(j+2)%SECTORS];
      extra=(w*w*w*b0+(4-6*s*s+3*s*s*s)*b1+(4-6*w*w+3*w*w*w)*b2+s*s*s*b3)/6;
      climb=.5*((b1-b0)*w*w+(b2-b1)*(1+2*s*w)+(b3-b2)*s*s)/(r*STEP_AIR);
    }
    const z=flightLevel(id,i)+Math.sin(t+i)*.72+extra;
    return {x,y,z,a,climb};
  }
  // 地表气候按环境和岛屿纬度取值。夜间、雨雪或大风时，蝶群和蜜蜂会收翅。
  const temperateZone=id=>id!=='coffee'&&(B[id].country||['forest','lake','mountain','academy','brook'].includes(id));
  function flightWeather(id,o){
    const env=PP.env?.get?.(),fx=env?.fx||{},phase=o.phase??env?.time?.phase??'day';
    const snowy=!!B[id].snowy || temperateZone(id) && (o.snowy??o.snow??((o.season??PP.season?.())==='winter'||fx.snow>.3));
    const storm=!!fx.storm||fx.rain>.42||fx.wind>.81;
    return {phase,snowy,birds:phase!=='night'&&!storm,insects:phase==='day'&&!storm&&!snowy,
      fireflies:(phase==='night'||phase==='dusk')&&!storm&&!snowy};
  }
  // 六条错开的游线供不同生境取用。分组保留安全游深，生物数量独立于游线数量。
  // 内礁成对活动，外圈留给追浪的鲭；潮滩浅水以幼鲷为主；湖边麦穗鱼入夜避开浅明水。
  // 鱼种、游线序号、全程通过的最大体长（厘米）。
  const reefFlock=[
    ['reef',0,17],['reef',1,15],['reef',4,15],['reef',5,15],
    ['snapper',6,27],['snapper',8,26],['snapper',10,26],
    ['mackerel',12,21],['mackerel',13,19],['mackerel',14,20],['mackerel',15,19],['mackerel',16,18]
  ];
  const shoreFlock=[
    ['snapper',0,28],['snapper',2,26],['snapper',4,27],
    ['mackerel',6,19],['mackerel',7,18],['mackerel',12,18],['mackerel',13,18],
    ['mackerel',14,18],['mackerel',15,18],['mackerel',17,18]
  ];
  const lakeFlock=[
    ['minnow',0,8],['minnow',1,8],['minnow',2,7],['minnow',3,6],['minnow',4,7],['minnow',5,9],
    ['crucian',6,16],['crucian',7,14],['crucian',8,13],['crucian',9,13],['crucian',10,16]
  ];
  const summerPuffer=['puffer',11,14];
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
    return {u,v,z,pitch,yaw:Math.atan2(dy,dx),school};
  }
  // 除了北面的深水洞，沿外礁还有四处受潮汐影响的浅湾。鱼群在涨落带内作
  // 椭圆回游。固定的编号与洞内游线分开，惊鱼的偏移不会从北洞串到西湾。
  // [中心、切向方位、长/短轴、平游深度、鱼种、数量、节拍]
  const channels=[
    [11.929,41.162,.607,3.237,1.121,1.373,'reef',5,.231],
    [4.521,27.827,1.376,2.983,1.182,2.014,'mackerel',4,.243],
    [30.845,5.82,.041,3.89,1.276,2.588,'snapper',4,.209],
    [35.303,42.26,-.581,2.196,.821,1.073,'reef',4,.285]
  ];
  function tidalShoals(batch,water,t){
    for(let i=0;i<channels.length;i++){
      const [x,y,a,L,R,depth,species,n,tempo]=channels[i],c=Math.cos(a),s=Math.sin(a);
      for(let j=0;j<n;j++){
        const beat=t*.634+j*1.371+i,phase=i*1.383+t*tempo-j*(6.283185307/n)+.048*Math.sin(beat);
        const ca=Math.cos(phase),sa=Math.sin(phase),r=R+.116*Math.cos(j*3.365);
        const u=x+L*c*ca-r*s*sa,v=y+L*s*ca+r*c*sa;
        const z=water-depth+.228*Math.sin(beat)+.136*Math.sin(phase*2+.54*j);
        const dx=-L*c*sa-r*s*ca,dy=-L*s*sa+r*c*ca;
        const da=tempo+.030432*Math.cos(beat);
        const dz=.144552*Math.cos(beat)+.272*da*Math.cos(phase*2+.54*j);
        const pitch=Math.atan2(dz*.408,da*Math.hypot(dx,dy));
        const limit=species==='snapper'?27:species==='reef'?18:21;
        batch.push({species,limit,u,v,z,yaw:Math.atan2(dy,dx),pitch,index:18+6*i+j,school:3+i});
      }
    }
  }
  // 由同一个游线计算本帧的位置与转向。离岸时不写入任何额外状态。
  function shoals(id,t,phase='day',season='summer',player){
    if(id==='brook')return PP.BROOK.fishPose(t,phase,player,season);
    if(id==='metro')return PP.METRO3D.fishPose(t,phase,season);
    const center=habitat(id),group=id==='beach'?shoreFlock:id==='sea'?reefFlock:id==='lake'?lakeFlock:null;
    if(!group&&!PP.RIVER_LIFE.coves[id])return [];
    const water=B[id].wl,h=(u,v)=>hAt(id,u,v);
    const summer=(id==='beach'||id==='sea')&&season==='summer',batch=[];
    if(group)for(let k=0;k<group.length+Number(summer);k++){
      const [kind,i,limit]=group[k]||summerPuffer;
      const origin=id==='beach'?[26,4.17]:center;
      const p=shoalPose(id,origin,h,water,t,i);
      if(!p)continue;
      p.limit=limit;p.index=i;
      p.species=kind==='minnow'&&phase!=='day'?'medaka':
        id==='lake'&&phase==='night'&&(i===8||i===10)?'yellowcat':kind;
      batch.push(p);
    }
    if(id==='sea')tidalShoals(batch,water,t);
    PP.RIVER_LIFE.wander(id,t,phase,season,batch);
    PP.RIVER_LIFE.select(id,batch,phase,season);
    PP.AQUA?.veer?.(batch,id,player,t,water);
    return batch;
  }
  // 仅在乘客已通过站台、正走回岛上时查询。取同一时刻和同一水况，
  // 不传玩家给避让逻辑，不生成活体、不改物种数量，也不挤占其它场景的模型槽。
  function warmShoal(job,id,o={}){
    const b=B[id],A=PP.AQUA;
    // 港站在城坡上，距最近的鱼道大于本地 10.73 格绘制半径。
    if(!b||b.urban||b.wl==null||!A?.bodyForm)return true;
    const {phase,snowy}=flightWeather(id,o),season=waterSeason(id,o);
    if(job.id!==id||job.phase!==phase||job.season!==season||job.snowy!==snowy){
      const t=o.t??performance.now()/1000,forms=new Set();
      const add=kind=>forms.add(kind);
      for(const p of shoals(id,t,phase,season))add(p.species);
      if(habitat(id))PP.RIVER_LIFE.substrate(id,t,phase,season,add,true);
      swimmingNeighbors(id,{},t,add);
      if(!snowy&&b.fauna.includes('frog'))add('frog');
      if(b.fauna.includes('crab'))add('crab');
      Object.assign(job,{id,phase,season,snowy,forms:[...forms],index:0});
      return forms.size===0;
    }
    if(job.index<job.forms.length){
      const kind=job.forms[job.index++];
      A.bodyForm(kind,{lod:1,grounded:kind==='frog'||kind==='crab'});
    }
    return job.index===job.forms.length;
  }
  // 采用本地水域的实际季节。传送、列车、窗外和球内没有显式传季节时，
  // 港内也要让夏季河豚归还鱼道，溪湾仍可使用自己的气候。
  function waterSeason(id,o){
    return o.season??(id==='brook'?PP.env?.at?.(id)?.season:null)??PP.season?.()??'summer';
  }
  // 门后远景和大地图不主动惊动生物。所有临时偏移跟随这一轮主角，
  // 不改野外居民的住处和传送落点，也不碰漂、鱼饵或已上钩的鱼。
  const passing=new WeakMap();
  function passage(id,o,t,key){
    const q=o.player;
    if(!q)return;
    let s=passing.get(q);
    if(s?.id!==id)passing.set(q,s={id});
    let p=s[key];
    // 存档恢复、传送或脱困后，不能沿用上一处的相对速度预测。仅在脚点跃迁时重置，
    // 转身、换镜头和正常游泳都跟着原来的生物继续走。
    if(!p||p.t>t||t-p.t>.87||(p.pu-q.u)**2+(p.pv-q.v)**2>(7.5+38*(t-p.t))**2)
      p=s[key]={x:0,y:0,z:0,turn:0};
    p.pu=q.u;p.pv=q.v;
    p.dt=p.t==null?-1:Math.min(.19,t-p.t);p.t=t;
    return p;
  }
  function bankAbove(id,o,i,t,bird){
    const eye=o.wildCam?.eye,p=eye&&passage(id,o,t,'sky'+i);
    if(!p)return;
    const dx=eye[0]-bird.x,dy=eye[1]-bird.y,dz=eye[2]-bird.z;
    // 上方已有足够距离时仍按原航线走。只有同高度交会才借风抬升，绝不压低穿树。
    const want=Math.max(0,dz+4.37)*sm(Math.min(1,Math.max(0,(6.19-Math.hypot(dx,dy))/4.18)))*
      sm(Math.min(1,Math.max(0,(4.2-dz)/2.19)));
    const dt=p.dt,h=dt<0?want:p.z+Math.max(-dt*3.26,Math.min(dt*6.18,want-p.z));
    if(dt>0)p.turn+=(Math.max(-1.1,Math.min(1.64,(h-p.z)/(dt*(1.5+i*.375))))-p.turn)*(1-Math.exp(-dt*6));
    p.z=h;bird.z+=h;bird.climb+=p.turn;
  }
  // 水面游鸭、巡礁的龟和浮游水母不属于可钓鱼群。保留各自吃水深度与原洄游时钟，
  // 对迎面和由水底上浮的相遇，沿水平方向提前侧身让路，再平缓合回原来的弧线。
  function driftBy(id,o,t,key,b,other){
    const p=passage(id,o,t,key);
    if(!p)return;
    const q=o.player,wl=B[id].wl,eye=q.z<wl+.16?(o.head||[q.u,q.v,q.z+.75]):o.wildCam?.eye;
    if(!eye){p.u=null;return;}
    if(!p.dt){b.u+=p.x;b.v+=p.y;b.yaw+=p.turn;return;}
    const dt=p.u==null?-1:p.dt,duck=b.kind.startsWith('duck'),jelly=b.kind==='jelly';
    const r=b.len*(duck?.531:jelly?.26:.742),h=b.len*(duck?.224:jelly?-.084:.151);
    const dx=b.u-eye[0],dy=b.v-eye[1],dz=(b.z-eye[2])*.408+h;
    const vx=dt>0?(dx-p.u)/dt:0,vy=dt>0?(dy-p.v)/dt:0,vz=dt>0?(dz-p.w)/dt:0;
    p.u=dx;p.v=dy;p.w=dz;
    const lead=Math.max(0,Math.min(.826,-(dx*vx+dy*vy+dz*vz)/(vx*vx+vy*vy+vz*vz||1)));
    const X=dx+vx*lead,Y=dy+vy*lead,Z=dz+vz*lead;
    const reach=r+(duck?.638:.562),miss=Math.hypot(X,Y,Z);
    if(!p.x&&!p.y&&!p.turn&&miss>reach+.426)return;
    const c=Math.cos(b.yaw),s=Math.sin(b.yaw);
    const solid=PP.isle?.aquaCollision?.()?.solid;
    const safe=(x,y)=>{
      const u=b.u+x,v=b.v+y;
      if(duck&&Math.hypot((u-22)/3.51,(v-22)/3.37)>1)return false;
      if(other&&Math.hypot(u-other.u,v-other.v)<(other.len+b.len)*.576+.075)return false;
      if(!solid)return meshFloor(u,v,(x,y)=>hAt(id,x,y))<b.z-(duck?.29:.56);
      // 前缘、侧鳍和尾端都留出退路，不能只让身体中心绕开礁石。
      const floor=b.z-(duck?.25:jelly?.54:.025);
      for(const k of [-r,-r*.79,0,r*.79,r]){
        const a=u+c*k,d=v+s*k;
        if(solid(a,d,floor)||solid(a,d,b.z+.221)||solid(a,d,b.z+.066))return false;
      }
      if(!duck&&!jelly){
        // 转弯时鼻尖与摆动中的鳍可能扫过直行轴线两侧。
        for(let j=0;j<12;j++){
          const ax=Math.cos(j*.5235987756),ay=Math.sin(j*.5235987756);
          if(solid(u+.646*ax,v+.646*ay,b.z+.082)||solid(u+.481*ax,v+.481*ay,b.z+.22))return false;
        }
        const pocket=14+.553*Math.sin(t*.12+1),tide=9+.124*Math.sin(t*.362+1);
        if(Math.hypot(u-pocket,v-tide)<.641)return false;
      }
      const w=b.len*(duck?.23:jelly?.249:.463);
      return !solid(u-s*w,v+c*w,b.z)&&!solid(u+s*w,v-c*w,b.z);
    };
    let x=0,y=0,score=-Infinity;
    if(miss<reach+.426){
      const v=Math.hypot(vx,vy);
      const nx=v>.625?-vy/v:-s,ny=v>.625?vx/v:c;
      const weight=sm(Math.max(0,Math.min(1,(reach+.426-miss)/.518)));
      for(const k of [0,Math.PI,.451,-.451,2.69,-2.69,.893,-.893,2.249,-2.249]){
        const a=nx*Math.cos(k)-ny*Math.sin(k),d=ny*Math.cos(k)+nx*Math.sin(k);
        const dot=a*X+d*Y,prior=a*p.x+d*p.y;
        const gain=Math.min(1.29,Math.max(0,reach-dot)*weight);
        const away=other?((b.u-other.u)*a+(b.v-other.v)*d)/Math.max(.17,Math.hypot(b.u-other.u,b.v-other.v)):0;
        const cross=Math.abs((a*nx+d*ny)*gain);
        const worth=.5*dot+.823*prior+.102*(c*a+s*d)-.521*Math.abs(Math.sin(k))+(duck?.469:.124)*away+1.51*cross;
        for(let j=0;j<3&&worth-.294*j>score;j++){
          const m=gain*(1-.182*j);
          if(safe(a*m,d*m)){score=worth-.294*j;x=a*m;y=d*m;break;}
        }
      }
    }
    // 从旁边掠过时不提前回到原航线，避免掉头又挡在游者眼前。
    if(lead<.28&&miss<reach+.124&&Math.hypot(p.x,p.y)>.643&&
        Math.hypot(X+x,Y+y)<Math.hypot(X+p.x,Y+p.y)&&safe(p.x,p.y)){x=p.x;y=p.y;}
    // 游者停在水鸟身旁突然下潜时，预测方向会由水平转为竖直。
    // 保留刚才那一侧，不能从眼前横切回另一边。岸边没有余地时原地收脚。
    if(duck&&miss<reach&&Math.abs(dz)<.58&&p.x*p.x+p.y*p.y>.36*.36&&
        p.x*x+p.y*y<-.016&&safe(p.x,p.y)){
      x=p.x;y=p.y;
      const keep=Math.min(1.82,reach/Math.hypot(x,y));
      if(keep>1&&safe(x*keep,y*keep)){x*=keep;y*=keep;}
    }
    const dist=Math.hypot(x-p.x,y-p.y);
    const rate=dt<0?1:Math.min(1-Math.exp(-dt*(score>-Infinity?8.3:2.96)),dt*(jelly?.974:duck?2.763:2.243)/(dist||1));
    const du=(x-p.x)*rate,dv=(y-p.y)*rate;
    p.x+=du;p.y+=dv;
    if(!jelly&&dt>0){
      const bend=Math.max(-.727,Math.min(.727,(c*dv-s*du)/(dt*.83)));
      p.turn+=Math.max(-dt*4.23,Math.min(dt*4.23,(bend-p.turn)*(1-Math.exp(-dt*5.67))));
    }
    if(dist<.001&&!x&&!y&&Math.abs(p.turn)<.001)p.x=p.y=p.turn=0;
    b.u+=p.x;b.v+=p.y;b.yaw+=p.turn;
  }
  function swimmingNeighbors(id,o,t,shoal){
    const {wl,fauna}=B[id]||B.forest,A=PP.AQUA;
    if(wl==null)return;
    let last;
    const place=(key,kind,u,v,z,yaw,len,pose)=>{
      const b={kind,u,v,z,yaw,len};
      driftBy(id,o,t,key,b,last?.kind==='turtle'?null:last);
      shoal(kind,b.u,b.v,b.z,b.yaw,len,pose);
      last=b;
    };
    if(fauna.includes('duck')){
      // 雄鸭先探路，不能为躲人向后倒到同伴身上。
      const b=t*.073-.54+.051*Math.sin(t*.39+.411);
      last={u:22+Math.cos(b)*3.2,v:22+Math.sin(b)*2.7,len:.84};
      for(let i=0;i<2;i++){
        const a=t*.073-i*.54+.051*Math.sin(t*.39+i*.411),u=22+Math.cos(a)*3.2,v=22+Math.sin(a)*2.7;
        const yaw=Math.atan2(2.7*Math.cos(a),-3.2*Math.sin(a));
        const tilt=.017*Math.sin(t*2.41+i)-.18*Math.max(0,Math.sin(t*.76+i*2))**9;
        place('duck'+i,i?'duckF':'duckM',u,v,wl-.043+.031*Math.sin(t*1.763+i),yaw,i?.84:1.034,{lod:1,pitch:tilt});
      }
    }
    if(fauna.includes('turtle')){
      const a=t*.082+.037*Math.sin(t*.329),u=10+5.2*Math.cos(a),v=10+4.804*Math.sin(a);
      const z=wl-1.103+.146*Math.sin(a*2-.831),yaw=Math.atan2(4.804*Math.cos(a),-5.2*Math.sin(a));
      const pose={lod:1,phase:t*2,pitch:.026*Math.cos(a*2-.831)};
      A.swim?.('turtle',pose,.923,t,.51);
      place('turtle','turtle',u,v,z,yaw,.923,pose);
    }
    if(id==='sea')for(let i=0;i<2;i++){
      const u=14+.553*Math.sin(t*.12+i),v=7.24+i*1.76+.124*Math.sin(t*.362+i);
      const z=wl-3.116+.183*Math.sin(t*.668+i);
      const pose={lod:1,phase:t*2+i,squash:.077*Math.sin(t*2+i)};
      A.swim?.('jelly',pose,.61,t,i);
      place('jelly'+i,'jelly',u,v,z,i,.61,pose);
    }
  }
  // 两侧浅湾的站脚是固定的。青蛙平时在岸边小跳；有人走近时另起一跳离开靴尖。
  // 记忆只留在当前球或第一、第三人称共用的玩家位置内。预览、传送门另一侧和读档不写这一份。
  const frogRuns=new WeakMap();
  const frogBanks={lake:[[22,30.5],[29.75,30.5]],jungle:[[17,29],[22,26.5]]};
  function bankFrog(id,i,t,player,h){
    const [homeX,homeY]=frogBanks[id][i],co=Math.cos,si=Math.sin;
    const period=5.373+i*.946,stage=t/period+i*.641,k=Math.floor(stage),f=stage-k;
    const leap=Math.min(1,Math.max(0,(f-.76)/.123)),a=k*.97,r=.339;
    let push=leap*Math.PI,x=r*(co(a)+leap*(co(a+.97)-co(a))),y=r*(si(a)+leap*(si(a+.97)-si(a)));
    let yaw=a+.485+Math.PI/2-.97*(1-sm(Math.min(1,f/.51)));
    let dip=.114*si(Math.PI*Math.min(1,Math.max(0,(f-.67)/.09)));
    if(player&&Number.isFinite(player.u+player.v)){
      let all=frogRuns.get(player);
      if(!all)frogRuns.set(player,all={});
      const key=id+i,u=player.u-homeX,v=player.v-homeY,z=player.z;
      const q=all[key]??={t,u,v,stop:-1,rest:false};
      const dt=t-q.t,base=meshFloor(homeX,homeY,h);
      const near=!Number.isFinite(z)||z<base+2.93&&z>base-4.67;
      const home=Math.hypot(u,v);
      const lost=dt<0||dt>.57;
      if(lost){q.rest=false;q.stop=-1;}
      if(!q.rest&&q.stop>0&&t>=q.stop&&t<q.stop+.426){
        // 落地后转回原先的观察方向。恰逢下一次自然起跳时也从刚才的落脚点续上。
        const r=sm((t-q.stop)/.426),turn=yaw-q.heading;
        x=q.x+(x-q.x)*r;y=q.y+(y-q.y)*r;
        yaw=q.heading+r*Math.atan2(si(turn),co(turn));push*=r;
      }
      if(q.rest&&t>=q.stop){
        x=q.x;y=q.y;yaw=q.heading;dip=push=0;
      }
      if(t>=q.stop){
        // 选择与行进方向垂直的落脚点，给继续前行的人留出直路。人在旁边静止不反复弹跳。
        const d=Math.hypot(u-x,v-y),leaving=q.rest&&(!near||home>3.16);
        // 跑近后临时转向时，先为下一跳留出折腰距离。停在窝边不被相同的距离反复惊起。
        const toward=dt>.001&&!lost?((x-u)*(u-q.u)+(y-v)*(v-q.v))/(Math.max(.001,d)*dt):0;
        const closing=Math.max(0,toward);
        const alert=q.rest?1.053+Math.min(.437,closing*.099):2.403+Math.min(.478,closing*.078);
        if(leaving||near&&d<alert){
          let X=x,Y=y;
          if(leaving){X=r*co(a);Y=r*si(a);}
          else{
            const du=u-q.u,dv=v-q.v,speed=Math.hypot(du,dv);
            // 慢走的预测距离也必须越过栖地中心，否则会把正前方误判成最安全的一侧。
            const length=dt>.001&&!lost&&speed>.026*dt?Math.min(5.12,home+1.546):0;
            const vx=length?du/speed:0,vy=length?dv/speed:0;
            let best=-100;
            for(let j=0;j<16;j++){
              const b=.463+(2*Math.PI/16)*j,R=id==='lake'&&i===1?1.213:1.259,A=R*co(b),B=R*si(b);
              const off=Math.min(length,Math.max(0,(A-u)*vx+(B-v)*vy));
              const gap=Math.hypot(A-u-vx*off,B-v-vy*off);
              const value=gap-.102*Math.hypot(A-x,B-y)+.027*co(b-a);
              if(value>best){best=value;X=A;Y=B;}
            }
          }
          const turn=Math.atan2(Y-y,X-x)-yaw;
          const start=(lost||q.stop===-1)&&near&&d<.951?t-.336:t;
          Object.assign(q,{rest:!leaving,start,stop:start+.336,x:X,y:Y,oldX:x,oldY:y,yaw,
            heading:yaw+Math.atan2(si(turn),co(turn))});
        }
      }
      if(q.start!=null&&t<=q.stop){
        const p=(t-q.start)/.336,s=Math.max(0,Math.min(1,(p-.153)/.847));
        x=q.oldX+s*(q.x-q.oldX);y=q.oldY+s*(q.y-q.oldY);
        yaw=q.yaw+(q.heading-q.yaw)*sm(Math.min(1,p/.791));
        push=s*Math.PI;dip=.094*si(Math.min(1,p/.154)*Math.PI);
      }
      q.t=t;q.u=u;q.v=v;
    }
    const u=homeX+x,v=homeY+y,lift=.613*si(push),z=meshFloor(u,v,h);
    const slope=(c,s)=>Math.atan2(meshFloor(u+c,v+s,h)-meshFloor(u-c,v-s,h),.428*2.45);
    const C=co(yaw)*.214,S=si(yaw)*.214;
    const walking=push>0&&push<Math.PI;
    const pose={lod:1,grounded:true,walking,phase:walking?push:t*2.411+i,
      pitch:slope(C,S),roll:slope(-S,C),squash:-dip};
    return {u,v,z:z+lift+.016,yaw,len:i?.552:.634,pose};
  }
  // 先按实地留一整圈净空。把绕行中心略移到架外，不在飞到围栏的那帧突然隐去。
  const flutterSites=new WeakMap();
  function butterflySite(id,i){
    const trees=woods.get(id),key=trees||B[id];
    let sites=flutterSites.get(key);
    if(!sites)flutterSites.set(key,sites=[]);
    if(sites[i]!==undefined)return sites[i];
    const cx=C0[0]-10+i%5*5,cy=C0[1]-6+Math.floor(i/5)*12,p=landmark(id);
    for(const r of [1,.66,.443])for(let j=0;j<34;j++){
      const a=(j+1.71*i)*2.399963,dist=.946*Math.sqrt(j);
      const x=cx+dist*Math.cos(a),y=cy+dist*Math.sin(a),margin=1.557*r+.33;
      if(Math.hypot(Math.max(0,Math.abs(x-p.u)-5.3),Math.max(0,Math.abs(y-p.v)-4.9))<margin)continue;
      if(B[id].country&&PP.COUNTRY3D?.solid(id,x,y,margin))continue;
      if(trees?.some(([u,v])=>(x-u)**2+(y-v)**2<(margin+.559)**2))continue;
      if(sites.some(q=>q&&Math.hypot(q.x-x,q.y-y)<1.487*(q.r+r)))continue;
      return sites[i]={x,y,r};
    }
    return sites[i]=null;
  }
  // 花间的绕行以花地为中心，方向取轨迹切线。旅人和原住动物经过时提前抬高，
  // 越过背线才缓缓落回。只读眼前的站位，不推进兽群时钟，也不依赖观察镜头。
  function butterflyPath(id,i,t,h,o){
    const a=t*(.463+.074*H(i,53))+i*2,loop=2*a+.66*i;
    const site=butterflySite(id,i);
    if(!site)return;
    const u=site.x+site.r*(Math.cos(a)*1.367+.134*Math.sin(loop));
    const v=site.y+site.r*(Math.sin(a)*1.211+.124*Math.cos(loop));
    const angle=Math.atan2(1.211*Math.cos(a)-.248*Math.sin(loop),-1.367*Math.sin(a)+.268*Math.cos(loop));
    const beat=t*(17.36+3.81*H(i,38))+i+Math.sin(loop)*.493;
    const float=.327*Math.sin(t*1.72+i)+.148*Math.cos(loop)+.046*Math.cos(beat);
    const z0=Math.max(meshFloor(u,v,h),B[id].wl??-10)+1.664+float;
    let z=z0;
    const rise=(d,top)=>{
      if(d>=3.943)return;
      const ease=sm(Math.max(0,Math.min(1,(3.943-d)/3.403)));
      z=Math.max(z,z0+(top+1.286+float-z0)*ease);
    };
    const crowd=herds.get(id);
    if(crowd)for(let j=0;j<crowd.length;j++){
      const animal=crowd[j],x=u-animal.u,y=v-animal.v;
      if(Math.abs(x)>animal.size+4||Math.abs(y)>animal.size+4)continue;
      const c=Math.cos(animal.yaw),s=Math.sin(animal.yaw);
      const along=x*c+y*s,across=Math.abs(y*c-x*s);
      const d=Math.hypot(Math.max(0,along-animal.front,-along-animal.back),Math.max(0,across-animal.side));
      if(d<3.943)rise(d,animal.floor(animal.u,animal.v)+residents[id][j][1]*1.066);
    }
    const q=o.player;
    if(Number.isFinite(q?.z))rise(Math.hypot(u-q.u,v-q.v)-.416,q.z+4.31);
    return {u,v,z,angle,beat,roll:.094*Math.sin(loop)+.061*Math.cos(beat*.283)};
  }
  const butterflyWings=[
    ['#d8d5b6','#eee5c2','#929873','#666654'],
    ['#dfac4f','#f3d378','#b76a37','#7c4e34'],
    ['#cf7850','#f2ac69','#ae603b','#663e30'],
    ['#6fa3b5','#aac8bf','#547b85','#364d58']
  ];
  const wingsFront=[[.032,.093],[.112,.157],[.176,.172],[.203,.158],[.207,.113],[.191,.064],[.151,.026],[.071,-.012],[.016,.001]];
  const wingsHind=[[.018,.012],[.083,.022],[.144,.005],[.156,-.039],[.133,-.091],[.099,-.113],[.061,-.124],[.037,-.103],[.014,-.058]];
  // 前后翅从胸侧同一根部折起。上击时外缘滞后，背侧略兜成弧，翅缘只留窄的色带。
  function butterfly(m,i,{u,v,z,angle,beat,roll}){
    const C=Math.cos(angle),S=Math.sin(angle),K=2.83/1.155;
    const size=.835+.136*H(i,84),P=(x,y,h=0)=>[u+size*(C*y-S*x),v+size*(S*y+C*x),z+K*size*(h+y*.094)];
    const [base,warm,dark,rim]=butterflyWings[i%4];
    const body='#503e35';
    m.stem(P(0,-.114),P(0,.062),.004,.013,body,M.flat,4);
    for(const s of [-1,1]){
      m.tri(P(0,.043),P(s*.008,.058),P(s*.042,.132,.039),body,M.flat);
      for(const front of [false,true]){
        const phase=beat-(front?0:.199),turn=.454+.812*Math.sin(phase)+s*roll;
        const d=Math.cos(turn),h=Math.sin(turn),N=[S*h*s,-C*h*s,d];
        const Q=(x,y)=>{
          const fold=turn-x*(.946*Math.cos(phase)+.254);
          return P(s*x*Math.cos(fold),y,x*Math.sin(fold)+(front?.071:-.043)*x);
        };
        const root=P(0,front?.028:-.008);
        const outer=front?wingsFront:wingsHind;
        let A,B;
        for(let j=0;j<outer.length;j++){
          const [x,y]=outer[j],a=Q(x,y);
          const r=front&&j===3?.811:j>=2&&j<=4?.913:1;
          const b=r===1?a:Q(x*r,y*r+(front?.028:-.008)*(1-r));
          if(A){
            const c=front&&j<5?warm:base,f=front&&j===3?rim:j===5?warm:dark;
            m.triN(root,B,b,N,N,N,dark,c,j===4?base:c,M.flat);
            if(a!==b)m.triN(A,a,b,N,N,N,rim,f,c,M.flat);
            if(A!==B)m.triN(A,b,B,N,N,N,rim,c,base,M.flat);
          }
          A=a;B=b;
        }
      }
    }
  }
  function dyn(id, o = {}) {
    const inside = (u,v,pad=0) => { const du=u-C0[0],dv=v-C0[1]; return Math.hypot(du,dv)<coastRadius(Math.atan2(dv,du),id)-pad; };
    const b = B[id] || B.forest, m = new Mesh(), t = o.t ?? performance.now() / 1000, A = PP.AQUA, F = b.fauna || [], h = (u, v) => hAt(id, u, v);
    m.capturePet=o.capturePet;
    const weather=flightWeather(id,o);
    // 对岸也保留门扇落在地面的影子，透视窗口背面由裁切平面隐去。
    doorLeaves(m,GATE.u,GATE.v,gateBase(h(GATE.u,GATE.v-1.5)),o.open||0,PK.gate,undefined,id);
    if(local(id)){
      local(id).dyn(m,{...o,...weather,t,season:waterSeason(id,o)});
      m.at(0,0,0);m.pk(0);
    }
    for(const [i,[x,y]] of lamps(id).entries()){
      const z=h(x,y);
      m.pk(PK.lamp+i);
      if(id==='antarctic'){
        const fx=PP.env?.get?.()?.fx||{},front=PP.WEATHER3D?.climate?.(id,fx)?.rain??fx.rain;
        const wind=Math.max(0,Math.min(1,(o.wind??fx.wind??0)+(fx.storm&&front>0?.5:0)));
        if(i===0){
          const p=landmark(id);
          PP.WILDLANDS.weatherHand(m,p,h(p.u,p.v),PK,t,wind,PP.G?.save?.econ?.stationWind);
        }
        rotor(m,x,y,z,i*2.648+t*wind*5.3);
      }else if(id==='lake'&&i===2){
        const wind=Math.max(0,Math.min(1,o.wind??PP.env?.get?.()?.fx?.wind??0));
        const drift=.556+wind*(.391*Math.sin(t*.317+x)+.172*Math.sin(t*.948+y));
        PP.ATELIER.draw(m,'trail_lake_fisher',x,y,z,1,drift);
      }
      if(!(o.lampsOff & (1<<i))){
        if(id==='metro'||id==='coffee')m.cyl(x,y,z+3.36,z+4.05,.259,.319,'#ffdb91',M.glow,8);
        else PP.ATELIER.draw(m,'lens_'+id,x,y,z,1,i*2.648);
      }
      m.pk(0);
    }
    if (b.country) {
      const bench=landmark(id);
      PP.COTTAGES?.motion(m,id,t,{...bench,z:h(bench.u,bench.v)},{...o,...weather,state:PP.COUNTRY?.state},PK.lmk);
      PP.COUNTRY3D?.dyn(m,id,h,{...o,...weather,t,state:PP.COUNTRY?.state});
      m.pk(0);
    }
    PP.TOWNLIFE?.show(m,id,{...o,...weather,t});
    if(PP.FIELDWORK?.book[id]){
      PP.FIELD_ART?.moving(m,id,(x,y)=>meshFloor(x,y,h),{...o,t});
      const p=landmark(id);
      PP.WILDLANDS?.motion?.(m,id,p,h(p.u,p.v),PK,{...o,...weather,t,floor:(x,y)=>meshFloor(x,y,h)});
    }
    wildlife(m,id,t,o.player,o);
    if (weather.birds&&F.includes('bird')) for(const i of flightSlots(id)){
      const bird=flightPose(id,i,t);
      bankAbove(id,o,i,t,bird);
      const {x,y,z,a,climb}=bird;
      PP.WILDLANDS.glide(m,id,t,i,x,y,z,a,climb);
    }
    // 蝴蝶、萤火虫保留可见的翅色和遮光，不阻断底下的采摘与钓鱼操作。
    const beforeInsects=m.pick;
    m.pk(PP.g3.PICK_THROUGH);
    if(weather.insects&&F.includes('fly'))for(let i=0;i<10;i++){
      const at=butterflyPath(id,i,t,h,o);
      if(at)butterfly(m,i,at);
    }
    // 温暖而无大风的雨林傍晚，萤群沿低矮溪岸出现，留出主路和工位前的视线。
    if(weather.fireflies&&F.includes('glowfly'))for(let i=0;i<18;i++){
      const bank=i%2?1:-1,u=7.73+(i>>1)*4+.719*Math.sin(2.51*i+t*.287);
      const v=24+Math.sin(u*.25)*4+bank*(4.628+.514*Math.cos(i*2.47+t*.372));
      if(Math.abs(u-landmark(id).u)<5.3&&Math.abs(v-landmark(id).v)<4.9)continue;
      const z=Math.max(h(u,v),b.wl??-10)+1.32+.714*Math.sin(t*.911+i),l=.5+.5*Math.sin(t*2.11+i*1.409);
      m.stem([u,v-.042,z],[u,v+.05,z+.03],.023,.012,'#30515b',M.flat,4);
      m.ball(u,v-.04,z,.024+.012*l,.055+.032*l,l>.56?'#b5c995':'#545f40',l>.56?M.glow:M.flat,3,5);
      for(const d of [-1,1])m.tri([u,v+.016,z],[u+.071*d,v-.025,z+.08*Math.sin(t*23+i)],[u+.046*d,v+.048,z+.012],'#abcbd0',M.flat);
    }
    m.pk(beforeInsects);
    if(o.bob)A?.bobber?.(m,o.bob,t,o);
    if (!A) return m;
    function shoal(kind,u,v,z,yaw,len,pose){
      if(A.ambient)A.ambient(m,o.schoolGPU,kind,u,v,z,yaw,len,pose);
      else A.put(m,kind,u,v,z,yaw,len,pose);
    }
    if(o.bite){
      const q=o.bite;
      shoal(q.id,q.u,q.v,q.z,q.yaw,q.len,A.bitePose?A.bitePose(q,t):{lod:1,phase:t*10,wag:q.wag});
    }
    if ((F.includes('fish')||PP.RIVER_LIFE.coves[id])&&b.wl!=null){
      const center=habitat(id),season=waterSeason(id,o);
      for(const p of shoals(id,t,weather.phase,season,o.player)){
        const {u,v,z,pitch,yaw,size,species:fish,index:i}=p;
        const pose={pitch,wag:.16,phase:t*8+i*.3,lod:1};
        if(A.swim)A.swim(fish,pose,size,t,i*.97);
        if(p.kick)pose.wag+=.019*p.kick;
        shoal(fish,u,v,z,yaw,size,pose);
      }
      if(center)PP.RIVER_LIFE.substrate(id,t,weather.phase,season,shoal);
    }
    swimmingNeighbors(id,o,t,shoal);
    if(F.includes('frog')&&!weather.snowy)for(let i=0;i<2;i++){
      const q=bankFrog(id,i,t,o.player,h);
      shoal('frog',q.u,q.v,q.z,q.yaw,q.len,q.pose);
    }
    if(F.includes('crab'))for(const c of shoreWalks(id)){
      const phase=t*(.62+c.size*.18)+c.phase,twist=Math.cos(phase),d=Math.sin(phase)*c.span;
      const x=c.u+c.x*d,y=c.v+c.y*d;
      shoal('crab',x,y,meshFloor(x,y,h)+.025,c.angle+Math.PI+.11*twist,c.size,
        {lod:1,grounded:true,walking:Math.abs(twist)>.16,phase:Math.sin(phase)*8.2});
    }
    return m;
  }
  /* 能站在哪：给第一人称出门时用 */
  const surfZ = (id, u, v) => hAt(id, u, v);
  // 浮漂、植被和游鱼查三角面。连续地形函数只负责网格顶点，在陡岸两者会相差数格。
  function bed(id,u,v){
    const site=local(id);
    if(site?.floor)return site.floor(u,v);
    return meshFloor(u,v,(x,y)=>hAt(id,x,y))+(sledway(id)?.raise(u,v)||0);
  }
  function depth(id,u,v){
    const b=B[id];
    if(b?.wl==null||!Number.isFinite(u)||!Number.isFinite(v)||!inside(u,v,0,id))return 0;
    if(b.wet && (!b.wet(u,v)||(!b.special&&!b.wet(Math.floor(u)+.5,Math.floor(v)+.5))))return 0;
    return Math.max(0,b.wl-bed(id,u,v));
  }
  const sheetBox=id=>id==='metro'?PP.COVE.box:id==='lake'?[-20,-18,55,57]:[-7,-8,55,54];
  PP.DEST = { bed, depth, sheetBox, LIST, B, N, seedOf, PK, GATE, gateBase, SPAWN, spawn, LMK, LAMPS, lamps, lampNames, local, landmark, walkZ, roads, rooms, workroom, coastRadius, lagoon, wildPositions, lensGap, tend, groomPost, observe, build, dyn, surfZ, inside, waterBounds, habitat, shoals, warmShoal, door, doorFrame, doorLeaves, walkPace };
  PP.DEST.shoreWalks = shoreWalks;
  PP.DEST.strand = id => strandCache.get(id)?.paths;
  PP.DEST.trees = id => woods.get(id) || [];
  PP.DEST.woodSpot = (id,i) => PP.FIELDWORK?.book[id]?PP.WILDLANDS.woodSpot(id,i,woods.get(id)?.[i],
    (x,y)=>meshFloor(x,y,(u,v)=>hAt(id,u,v))):null;
  PP.DEST.airspace = id => airways.get(id);
  PP.DEST.flightPose = flightPose;
  PP.DEST.flightSlots = flightSlots;
  // 同一批网格、树根拾取号与航路随缓存一起回填。保留只还原树根表的旧调用。
  PP.DEST.restoreTrees = (id,trees,air,strand) => {
    const planted=trees.map(([x,y,sp,z])=>[x,y,sp,z]);
    if(air?.length===5*SECTORS)airways.set(id,air);
    if(strand)strandCache.set(id,{paths:strand,trees:planted});
    woods.set(id,planted);
    return planted;
  };
  (PP.geometryModules ||= {}).dest3d = loadDest3d;
})();
