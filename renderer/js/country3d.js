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
      site(7124, 'hive', 1, 36.7, 35.3, '南蜂箱', .93),
      site(7125,'press',0,27.32,27.854,'手压榨汁机',1.147)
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
  const shape = {coffeeTree:[.43],coffeeBed:[1.94,.96],coffeeMill:[1.04,.86],pump:[1.686, .77], compost:[1.347,.865],mill:[.846], press:[.901,1.041], fruit:[.42], hive:[.91, .75], nest:[1.08, .89],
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
    pasture:[[20, 32.5, 4.22, 3.69], [27.74, 39.24, 2.41, 1.56], [15.19, 29.4, 1.49, 1.74],
      [20.315,24.712,3.24,1.84],[14.717,36.041,2.825,1.456],[26.935,37.855,1.824,1.173]]
  };
  const props = {
    coffee:[[9.712,20.343,.674,.837],[9.831,21.857,.463,.604]],
    farm:[[16.07, 37.41, 1.873, .911], [16.37, 29.247, .219], [30.46, 38.47, 1.978, 1.029], // 踏脚梁和靴尖的占位，另加行走时通用半径 .2。
      [29.031, 28.4, .464, .538]],
    garden:[[11.513,32.681,.401,.641],[14.59, 29.12, .221, .526], [19.01, 29.12, .221, .526]],
    orchard:[[28.462,27.823,.277,.86],[14.74, 35.69, .767, .538], [29.75, 38.45, 1.562, .734]],
    pasture:[[15.19, 29.43, 1.626, .912], [12.88, 32.18, 1.263, .441], [19.37, 27.2, .435],
      [14.51,23.678,1.921,.646]]
  };
  // 在主路旁给维洛拉港农户保留一块平地。它不属于玩家的菜畦或牲畜。
  const stalls={
    farm:[20.7,40.88,0],garden:[27.13,39.94,Math.PI],
    // 果园的来路在南侧，横摆果筐，让人一进门就能看见果农、蜂农和桌上的物产。
    pasture:[19.46,41.87,0],orchard:[22.553,36.887,Math.PI/2]
  };
  // 柜台随分区转向，实际桌脚、装饰物留白和动物避让各用自己的范围。
  const booth=([u,v,a],depth,width)=>Math.abs(Math.sin(a))>.5?[u,v,width,depth]:[u,v,depth,width];
  const stallSpace={};
  for(const [id,s] of Object.entries(stalls)){
    props[id].push(booth(s,.486,.623));
    stallSpace[id]=booth(s,1.54,2.07);
  }
  const obstacle = {}, beds = {};
  for (const id of Object.keys(plots)) {
    obstacle[id] = [...props[id]];
    // 留出货摊布景，不把整块地误标成玩家碰撞体。
    beds[id] = [...lawn[id], [23.91, 41.48, 8.63, 2.36]];
    const spot=stalls[id];
    if(spot)beds[id].push(booth(spot,1.61,2.17));
    for (const s of sites(id)) {
      if (shape[s.kind]) obstacle[id].push([s.u, s.v, ...shape[s.kind]]);
      if (s.kind==='hive') obstacle[id].push([s.u-1.22,s.v+.104,.314,.327]);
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
  function animalBlock(id,u,v,r) {
    const spot=stallSpace[id];
    return solid(id,u,v,r)||!!spot&&Math.hypot(Math.max(0,Math.abs(u-spot[0])-spot[2]),Math.max(0,Math.abs(v-spot[1])-spot[3]))<r;
  }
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
  // 五片田地都保留平整的耕作面，但水线外的山脊、林隙和风口各不相同。
  // 同一势函数交给地表、站位、阴影和寻路。门前、摊位与作物走廊仍沿用原平场。
  const ridges={
    farm:[[9,11,8.9,7.6,4.4],[24,9,15.6,9.1,10.4],[37,14,9,7.9,7.2],[43,26,7.4,11.6,5.3],[6,34,5.4,8.6,3.8]],
    garden:[[12,9,9,9,5.9],[27,13,11.8,8.4,6.2],[39,16,7.3,7.5,6.6],[41,33,7.2,12.5,6.9],[5,20,7.3,13,4.4]],
    orchard:[[8,18,9,8,4.8],[21,9,7.7,8.1,10.7],[36,11,11.5,9.5,9.3],[41,23,6.9,9.3,3.7],[5,31,6.2,12,5.7]],
    pasture:[[11,16,8,12.8,6.1],[22,8,11.9,12.6,12.6],[36,11,9.4,7.3,13.2],[41,23,8.9,10,6.9],[5,31,8.4,8.1,5.8]],
    coffee:[[24,13,10.2,6.3,5.7],[39,19,10.8,9.2,6],[43,31,8.9,9.7,4.4],[6,24,7.3,12.8,5.9]]
  };
  function relief(id,x,y){
    const edge=Math.max((x-37.1)*.217,(9.33-x)*.201,(17.04-y)*.213,0);
    if(!edge)return 0;
    let n=0;
    for(const [u,v,du,dv,h] of ridges[id]){
      const t=1-((x-u)/du)**2-((y-v)/dv)**2;
      if(t>0)n+=h*t*t;
    }
    const t=Math.min(1,edge);
    return t*t*(3-2*t)*n*(.946+.071*Math.cos(x*.722+y*.203)+.083*Math.sin(x*.331-y*.726));
  }
  // 前排保留树冠框景，入口中间不挤进树干。每个点仍需通过生产区、灯、道路、海岸与采集间距检查。
  const grove={
    farm:[[36.4,41.6,'oak'],[12.72,41.27,'oak'],[38.49,37.21,'oak'],[42.69,31.77,'oak'],
      [37.41,18.85,'oak'],[34.66,15.16,'oak'],[30.25,13.79,'oak'],[7.42,34.3,'oak'],
      [5.42,28.44,'oak'],[13.65,13.24,'oak'],[16.35,11.91,'oak'],[21.3,12.51,'oak'],[29.84,7.11,'oak']],
    garden:[[34.76,39.91,'oak'],[12.22,40.48,'birch'],[17.37,41.4,'birch'],[38.25,35.89,'birch'],
      [42.17,26.34,'oak'],[39.21,18.7,'birch'],[35.76,16.67,'oak'],[31.31,12.51,'birch'],
      [7.72,35.16,'birch'],[5.62,30.77,'oak'],[7.55,22.19,'oak'],[8.03,17.71,'birch'],[10.38,14.08,'oak']],
    orchard:[[36.79,40.76,'oak'],[11.04,40.35,'birch'],[39.07,20.53,'birch'],[41.83,22.22,'oak'],
      [37.67,16.18,'oak'],[30.66,14.89,'oak'],[28.09,11.94,'birch'],[25.06,13.36,'oak'],
      [14.84,13.67,'oak'],[11.71,15.47,'birch'],[7.48,19.02,'oak'],[5.77,29.44,'oak'],[4.96,32.88,'birch']],
    pasture:[[36.1,41.93,'oak'],[12.94,41.52,'oak'],[38.71,35.98,'pine'],[41.82,33.56,'pine'],
      [42.45,22.4,'pine'],[39.36,18.58,'pine'],[30.96,13.78,'pine'],[34.21,13.51,'pine'],
      [16.32,16.74,'oak'],[11.41,17.14,'pine'],[7.72,22.77,'oak'],[6.48,31.86,'pine'],[8.17,36.74,'pine']],
    coffee:[[41.21,31.83,'jungle'],[43.37,27.77,'palm'],[41.56,22.51,'jungle'],[39.06,14.92,'jungle'],
      [34.19,14.17,'palm'],[29.63,15.12,'jungle'],[25.33,12.92,'jungle'],[19.73,12.63,'palm'],
      [13.18,12.91,'jungle'],[6.29,18.04,'jungle'],[6.79,27.54,'palm'],[6.39,31.47,'jungle'],[7.95,35.88,'jungle']]
  };
  // 近处草根比坡顶冷，坎上的草只在向光边缘接一点麦黄。屋脚用背阴的石色，
  // 让白灰面与屋顶的红陶成为视线的终点。这里给出的是各块地的固有色，日照另外计算。
  const fields={
    farm:['#35554b','#688b5f','#9eb576','#bba36d','#98826a','#cdb490'],
    garden:['#31534f','#558665','#96b978','#b1a16b','#8e806b','#c7b698'],
    pasture:['#3b615d','#659578','#a1b880','#c1ac71','#988870','#bfb096'],
    orchard:['#3e5a51','#648760','#9fb06e','#c3a16b','#9c7c65','#d1b28b'],
    coffee:['#2c514c','#497862','#87a276','#b6a26c','#906854','#bf9976']
  };
  // 时钟、任务与供需能独立运行。只有绘制地面才需要转换和缓存场景用色。
  const fieldPigments=Object.create(null);
  const fieldTones=id=>fieldPigments[id]??=fields[id].map(c=>PP.g3.hex(c));
  const band=v=>Math.min(1,Math.max(0,v));
  const ease=v=>v*v*(3-2*v);
  // 草地和路面还需由 DEST 的地表混色函数跟石面复合，在模块边界统一交还 #rrggbb。
  const asPigment=c=>'#'+c.map(v=>Math.round(255*band(v)).toString(16).padStart(2,'0')).join('');
  function groundPaint(id,x,y,z,grain,season,snow){
    const [dark,mid,light,warm]=fieldTones(id);
    const rim=ease(band((Math.hypot(24-x,24-y)-13.69)*.132));
    // 一块大色面穿过几列作物和田垄。横风压弯细草，坡脊和坡底的枯青量不同。
    const wind=Math.sin(x*.307+y*.294+.747*Math.sin(y*.392-x*.177)+1.867*grain);
    const drift=Math.cos(y*.462-x*.141+.721*Math.sin(x*.517));
    const edge=band(1-Math.max(Math.abs(x-30)*.194,Math.abs(y-28)*.226));
    const value=band(.713*grain+.111*wind+.104*drift+.221+.046*z-.194*rim-edge*.484);
    if(snow)return asPigment(mix(PP.g3.hex('#a1b4c3'),PP.g3.hex('#e5e7de'),.117+.867*value));
    let c=value<.49?mix(dark,mid,ease(value/.49)):mix(mid,light,ease((value-.49)/.51));
    if(season==='autumn'){
      const straw=ease(band(value*.705+.083*drift+.18));
      c=mix(c,warm,straw*.851);
    }else{
      const patches=ease(band((grain+wind*.143+.127*drift-.51)*2.84));
      c=mix(c,warm,(id==='farm'?.32:id==='garden'?.115:.206)*patches);
      if(season==='spring')c=mix(c,light,ease(value)*.114);
    }
    return asPigment(mix(c,PP.g3.hex('#77998b'),rim*.173));
  }
  function pathPaint(id,grain,dist){
    const [,,,straw,dark,dust]=fieldTones(id);
    return asPigment(mix(mix(dark,dust,.198+.612*grain),straw,.096+.068*band(dist)));
  }
  const foliage={
    farm:['#294d47','#51785a','#91ad66'],garden:['#2c5150','#5e8961','#a0b976'],
    pasture:['#30524e','#59836b','#95b475'],orchard:['#355146','#647e51','#a4b375'],
    coffee:['#254548','#40735d','#88a563'],autumn:['#5c4341','#98634b','#ce985f'],
    snow:['#536973','#8da39f','#d0dcdd'],spring:['#355e51','#668e58','#a7b96e'],
    blossom:['#644e55','#ae7672','#ecbea3'],mist:['#48665e','#6a897b','#98ae86']
  };
  // 田边树下可以一直看见主杈、枝轴和漏下的天光。所有梢丝都收在木质分叉上。
  // 根部风量为零，卷边和梢尖共用一条可弯折的叶轴。卷曲的小叶轮廓也写入阴影、拾取。
  function leafFan(m,p,a,len,rise,width,bow,seed,style,from,to,wind=.28){
    const ca=Math.cos(a),sa=Math.sin(a),tw=rand(seed,52)-.5,roll=.864*(rand(seed,41)-.5);
    const bend=width*(rand(seed,7)-.5)*.77,g=rand(seed,1)>.5?1:-1;
    const node=(s,t,y,k)=>{
      const edge=s*width*(1+.131*tw*s),u=bend*t*t+edge,arch=bow*4*t*(1-t);
      const v=(rise+(4-8*t)*bow)/(len*Z),tilt=roll+.52*s+tw*t*.688;
      return {
        p:t===0?p:[p[0]+ca*len*t-sa*u,p[1]+sa*len*t+ca*u,
          p[2]+rise*t+arch+edge*(tw*t+roll-.362*s)*Z],
        n:unit(-v*ca-tilt*sa+.28*ca,-v*sa+tilt*ca+.28*sa,1.24),
        c:shade(mix(from,to,t),k),uv:[g*s,y,wind*t]};
    };
    const start=node(0,0,0,1),end=node(0,1,1,1);
    for(const s of [-1,1]){
      const L=node(s,.122-s*tw*.054,.102,.961-.055*s);
      const R=node(s,.789+s*tw*.166,.833,1.017+.076*s);
      face(m,start,L,R,M.leaf);m.crownUV(style,start.uv,L.uv,R.uv);
      face(m,start,R,end,M.leaf);m.crownUV(style,start.uv,R.uv,end.uv);
    }
  }
  function clump(m,p,r,h,a,key,colors,frost=false,fringe=0,kind='shrub'){
    const [base,mid,tip]=colors,willow=kind==='willow',birch=kind==='birch';
    const shrub=kind==='shrub',tropic=kind==='highland';
    const sides=fringe===1?3:2,branches=fringe===3||shrub?6:7;
    const bark=mix(base,PP.g3.hex(tropic?'#674732':'#655040'),.703);
    if(frost)return PP.WILDLANDS.winterSprig(m,p,a,r,h,key,birch?'#a39784':'#6a5041',true,birch,true,shrub);
    const saved=m.sway;
    m.sway=0;
    for(let i=0;i<sides;i++){
      const id=key*43+i*67,t=(i+.36)/sides,d=a+2.39996*i+.588*rand(id,41);
      const lift=(shrub?.573:.833)*t-(shrub?.071:.237);
      const at=radial(p,d,r*(.281+.167*rand(id,4)),h*lift);
      m.stem(p,at,.029*r+.006,.013*r,bark,M.bark,3);
      const back=mix(base,mid,t*.529+.053),light=mix(mid,tip,.158+.77*t);
      const phase=TAU*rand(id,103);
      for(let j=0;j<branches;j++){
        const sd=id*11+j,yaw=phase+(j+.622*(rand(sd,2)-.5))*TAU/branches;
        const up=.251*t+rand(sd,9)*.857;
        const len=r*(.634+.387*rand(sd,17))*(shrub?.93:1);
        const droop=willow?1.145:birch?.738:shrub?.238:.498;
        const rise=h*(up-droop);
        const style=birch?4+(sd&1):willow?7+(sd&1):tropic?9:shrub?5:6;
        const width=len*(birch?.347:willow?.269:shrub?.38:.404)*(.927+.215*rand(sd,32));
        const hue=shade(light,.928+.171*rand(sd,8));
        const color=shade(back,.955+.152*up);
        leafFan(m,at,yaw,len,rise,width,r*(.139+.431*rand(sd,12)),
          sd,style,color,hue,(shrub?.16:.229)+.123*rand(sd,18));
      }
    }
    m.sway=saved;
  }
  function farmerTree(m,id,sp,p,height,clearance,key,o,h){
    if(sp==='pine'||sp==='palm')return false;
    const [x,y,z]=p,high=id==='coffee',lean=sp==='birch',close=y>26.3;
    const snow=!high&&(o.snowy||o.season==='winter');
    const spring=!high&&o.season==='spring',fall=!high&&o.season==='autumn';
    const bloom=spring&&(id==='orchard'||id==='garden'&&!lean)&&rand(key,61)>(id==='orchard'?.527:.827);
    const hue=snow?'snow':fall?'autumn':bloom?'blossom':y<10.2?'mist':id;
    const bark=lean?'#b6b298':high?'#66534b':'#624c40';
    const marks=rand(key,9)*.235;
    const tints=foliage[hue].map((c,i)=>{
      let pigment=PP.g3.hex(c);
      if(spring&&!bloom)pigment=mix(pigment,PP.g3.hex(foliage.spring[i]),marks+.23);
      if(fall)pigment=mix(pigment,PP.g3.hex(foliage[id][i]),.107+.469*rand(key,17));
      return mix(pigment,PP.g3.hex('#567672'),Math.min(1,Math.max(0,(23-y)/14))*.26);
    });
    const r=Math.min(lean?3.17:4.93,Math.max(2.136,clearance*.921));
    const H=(close?12.931:6.269)+height*(close?.736:.562)+(high?3.14:0)+(close?6.13:9.274)*rand(key,64);
    const a0=TAU*rand(key,9),raw=H*(lean?.0126:.0181),R=Math.min(raw,clearance*.41);
    const stem=(a,b,r,R,c=bark,n=6)=>m.stem(a,b,r,R,c,M.bark,n);
    // 方位从树心量，根部沿真实坡面伸展，树颈向有光的方向弯折。
    const foot=[x,y,z-.728],knee=radial(p,a0,.111,H*.144);
    const fork=radial(p,a0,.473,H*(lean?.361:.264)+.622*Math.cos(a0)),neck=radial(p,a0-.339,.762,H*.649);
    const top=radial(p,a0+.439,.84,H*.864);
    const wood=PP.WILDLANDS.timber;
    const heart=radial(mix(knee,fork,.52),a0+.911,R*(lean?.129:.381));
    const lower=radial(p,a0-.772,.096,1.069),warm=lean?'#ad9881':'#614437';
    wood(m,[[...foot,R*1.55,shade(warm,.731)],[...lower,R*1.24,mix(PP.g3.hex(warm),PP.g3.hex(bark),.38)],
      [...knee,R],[...heart,R*.873],[...fork,R*.859],[...neck,R*.517],[...top,R*.142]],bark,10,lean?.019:.084);
    for(let i=0;i<6;i++){
      const a=i*TAU/6+a0,t=rand(key,i);
      const A=radial(p,a+.203*t,R*1.62,.256),B=radial(p,a-.211,R*(2.487+1.29*t));
      B[2]=h(B[0],B[1])-.091;
      const joint=radial(p,a,R*.532,1.32+t*1.31);
      const arch=radial(p,a+.029,R*1.131,.617+t*.381);
      wood(m,[[...joint,R*.549],[...arch,R*.436],[...A,R*.279,shade(warm,.952)],
        [...B,R*.028,shade(warm,.768)]],bark,5);
    }
    const kind=high?'highland':sp,count=lean?8:9;
    for(let j=0;j<count;j++){
      const t=(j+rand(key,j+27)*.454)/count;
      const angle=a0+2.402*j+.262*rand(key,j+99);
      const spread=r*(.753+.223*rand(key,j+19))*(1-.622*t*t);
      const A=t<.621?mix(fork,neck,t/.621):mix(neck,top,(t-.621)/.379);
      const B=radial(A,angle+.21,spread*.46,.747+.063*H),D=radial(A,angle,spread,H*(.154+.063*rand(key,j+13)));
      const width=R*(.458-.197*t);
      const collar=radial(mix(A,B,.469),angle+.64,.052*spread,-.152);
      const elbow=radial(mix(B,D,.47),angle-1.14,.077*spread,-.177+.461*rand(key,j+613));
      const arc=[[...A,width*1.274,shade(bark,.894)],[...collar,width*.918],[...B,width*.614],
        [...elbow,width*.42],[...D,width*.131]];
      wood(m,arc,bark,5,.035);
      if(snow&&j%3!==1)PP.WILDLANDS.loadSnow(m,arc,key+j,true);
      const E=radial(B,angle-.986,spread*.446,H*.113);
      stem(B,E,width*.386,width*.092,bark,5);
      const size=(lean?.346:.421)+.193*rand(key+69,j),f=snow?.603:1;
      const s=r*size*f,L=H*(high?.173:lean?.218:.174)*f*(.809+.362*rand(key+47,j));
      const lit=Math.cos(angle+2.21)*.053+(t-.4)*.144;
      const faceTone=tints.map((c,i)=>shade(c,1+lit*(i===0?.48:1)));
      clump(m,D,s,L,angle+.73,key+41*j,faceTone,snow,snow?0:close?1:2,kind);
      clump(m,E,s*.838,L*.737,angle-.673,key+67*j,tints,snow,snow?0:3,kind);
      const knot=radial(D,angle+.461,s*.721,L*(.98*rand(key,j+17)-.629));
      if(!snow){
        const tuft=faceTone.map((c,i)=>mix(c,i===2?faceTone[2]:faceTone[i+1],.236*rand(key,j+833)));
        stem(D,knot,.033,.011,shade(bark,.837),3);
        clump(m,knot,s*.577,L*.479,angle-.74,key+773*j,tuft,false,2,kind);
      }
      if(close&&!snow){
        const F=radial(D,angle-.43,s*.732,-L*.748);
        const buds=bloom?shade(tints[2],1.086):hue==='autumn'?tints[2]:tints[1];
        stem(D,F,.021,.007,shade(bark,.796),3);
        for(let i=0;i<4;i++){
          const u=(i+1)/4,base=mix(D,F,u),b=angle+i*2.101;
          leafFan(m,base,b,.361+.306*rand(key,i+44),-.382-.31*u,
            .209,.111,key*3+i,lean?4:high?9:6,tints[0],buds,.29);
        }
        m.sway=0;
      }
    }
    clump(m,top,r*.54,H*.193,a0,key-317,tints,snow,snow?0:1,kind);
    return true;
  }
  const fieldColors={
    farm:['#f7e0a5','#af5c46','#d8a545'],garden:['#d79a8f','#f0dda6','#a99abb'],
    pasture:['#c9bfd6','#eee4c2','#c8b065'],orchard:['#e9a78a','#d58278','#f1dec4'],
    coffee:['#ca6850','#e39e5c','#dddbb1']
  };
  const bankColors={
    farm:['#6b6252','#9e8a69','#c4ab7e'],garden:['#615e50','#988466','#b59b78'],
    pasture:['#575956','#787c76','#a1a49a'],orchard:['#67584b','#948361','#baa076'],
    coffee:['#484f4a','#6b6b5d','#888b6e']
  };
  const lowGrass={
    farm:['#435b44','#788e53','#aebb6b'],garden:['#3c6048','#659059','#a2b874'],
    pasture:['#436457','#739667','#abb978'],orchard:['#426343','#688855','#a6af69'],
    coffee:['#395e4b','#54835e','#90a760'],frost:['#636562','#909282','#babb9f'],fall:['#695744','#99805a','#c7a66c']
  };
  function bankStone(m,mid,angle,r,h,sd,hues,o){
    const [x,y,z]=mid,n=7;
    let prev;
    // 断面随节理往坡内收，底座一直延入地表。石块不用于遮挡可走的田埂。
    const top={p:[x,y,z+h*.942],n:[0,0,1],c:o.snowy?'#d7dee0':hues[2]};
    for(let i=0;i<4;i++){
      const row=[];
      for(let j=0;j<n;j++){
        const t=TAU*j/n,a=t+angle+.224*rand(sd,j);
        const d=[.981,1,.877,.636][i]*r*(.894+.255*rand(sd+3,j));
        const alt=[-1.231,.276,.696,.914][i]+.212*(rand(sd+i,j+4)-.597)+Math.cos(t)*.121;
        const xx=x+Math.cos(a)*d,yy=y+.791*Math.sin(a)*d;
        row.push({p:[xx,yy,z+h*alt],n:unit(Math.cos(a),Math.sin(a),i<2?.121:i===2?.586:1.814),
          c:shade(i===3&&o.snowy?'#d8dfe3':hues[Math.max(0,i-1)],.883+.163*rand(sd+j,i+34))});
      }
      for(let j=0;j<n;j++){
        const b=(j+1)%n;
        if(i){
          face(m,prev[j],prev[b],row[j],M.rock);
          face(m,prev[b],row[b],row[j],M.rock);
        }
        if(i===3)face(m,row[j],row[b],top,o.snowy?M.snow:M.rock);
      }
      prev=row;
    }
  }
  function meadowFlower(m,floor,p,r,h,a,color,shade0){
    const base=[p[0],p[1],floor(p[0],p[1])-.025],stem=radial(base,a,r*.392,h*.637);
    const P=radial(base,a+.138,r*.822,h),w=.014;
    const tip=shade(color,1.024);
    const across=(t,f)=>radial(t,a+1.571,w*f);
    // 花心和茎尖同风同根。不能让可见的花瓣和梗使用不同风振幅。
    const wind=5/24,sw=m.sway;
    m.sway=wind;
    const l=across(base,-1),b=across(base,1),u=across(stem,.717),v=across(stem,-.717);
    const t=across(P,-.548),q=across(P,.548);
    const stalk=(a,b,c,g,k,o)=>{
      m.tri(a,b,c,shade0,M.leaf);
      const i=m.w.length-3;m.w[i]=g;m.w[i+1]=k;m.w[i+2]=o;
    };
    stalk(l,b,u,.001,.001,.091);stalk(l,u,v,.001,.091,.091);
    stalk(u,q,t,.091,wind,wind);stalk(u,t,v,.091,wind,.091);
    // 叶片和花盘都是固定在花梗上的面，俯视花心、平视可见上翘的一边。
    const n=unit(-.439*Math.cos(a),-.439*Math.sin(a),.908);
    const at=(x,y)=>{
      const u=1.15*r*x,v=r*y;
      return [P[0]+u*Math.cos(a)-v*Math.sin(a),P[1]+u*Math.sin(a)+v*Math.cos(a),
        P[2]+r*(1.193*x+.333*y)];
    };
    const A=at(-1,-1),B=at(1,-1),C=at(1,1),D=at(-1,1);
    const edge=shade(color,.863),a0=[-1,0,wind],b0=[1,0,wind],c0=[1,1,wind],d0=[-1,1,wind];
    m.triN(A,B,C,n,n,n,edge,tip,tip,M.leaf).crownUV(23,a0,b0,c0);
    m.triN(A,C,D,n,n,n,edge,tip,color,M.leaf).crownUV(23,a0,c0,d0);
    m.sway=sw;
  }
  // 草色从根的投影接到梢部。两至三道交错的叶脊固定生长方向，镜头绕行时不会跟着转。
  function sward(m,id,p,h,sd,colors,hues,flowers,near,floor){
    const gap=PP.CRAFTYARDS?.district(id)?.workGap(p[0],p[1])??Infinity;
    if(gap<.534)return;
    if(gap<1.177){flowers=false;h*=.143+.84*Math.max(0,(gap-.749)/.43);}
    const broad=id==='coffee'||id==='garden';
    const dry=colors===lowGrass.fall||colors===lowGrass.frost;
    const seed=sd*.718,warm=dry||id==='farm';
    const n=near?3:2;
    for(let j=0;j<n;j++){
      const a=seed+j*2.061,t=rand(sd,j),q=radial(p,a,.123*t);
      const tall=h*(.646+.351*t),width=.307+.334*tall+.153*rand(sd,j+43);
      const style=dry&&j===1?5:broad&&j===0?6:warm&&j===1?3:(j+Math.abs(Math.round(sd)))%3;
      const color=shade(colors[0],.814+.211*rand(sd,j+9));
      const leaf=shade(colors[2],.885+.257*rand(sd+8,j));
      m.sprig(floor,q[0],q[1],a,width,tall,style,color,leaf,.094+.107*rand(sd,j+9),.084+.117*t);
    }
    if(flowers){
      const hue=hues[Math.floor(rand(sd,17)*3)];
      for(let j=0;j<(near?3:1);j++){
        const a=j*2.153+seed;
        meadowFlower(m,floor,radial(p,a,.079+j*.091),(.068+rand(sd,j+18)*.059)*(near?1:1.216),(.923+rand(sd,j+19)*.35)*h,a,hue,colors[0]);
      }
    }
  }
  function understory(m,id,h,o,where){
    const {inside,dist,lamps,trees}=where,ws=m.sway,pk=m.pick;
    const cold=id!=='coffee'&&(o.snowy||o.season==='winter');
    const fall=id!=='coffee'&&o.season==='autumn';
    const grass=lowGrass[cold?'frost':fall?'fall':id],hues=fieldColors[id];
    const tint=foliage[cold?'snow':fall?'autumn':id].map(c=>PP.g3.hex(c));
    const spring=o.season==='spring'&&id!=='coffee';
    const [u,v]=[30,28],mark=stalls[id]&&booth(stalls[id],1.66,2.242);
    const open=(x,y,pad=0)=>{
      if(x>u-6.71-pad&&x<u+6.77+pad&&y>v-3.87-pad&&y<v+4.362+pad)return false;
      if(mark&&Math.abs(x-mark[0])<mark[2]+pad&&Math.abs(y-mark[1])<mark[3]+pad)return false;
      return inside(x,y,1.366+pad)&&dist(x,y)>1.128+pad&&!lamps.some(([x1,y1])=>Math.hypot(x-x1,y-y1)<.511+pad);
    };
    const around=(x,y,pad)=>open(x,y,pad)&&!reserve(id,x,y,pad)&&!trees.some(([u,v])=>Math.hypot(x-u,y-v)<.646+pad);
    m.pk(0);
    // 山坡断面和树下树莓丛。留透气的林隙，不把外圈围成密不透风的一堵墙。
    for(const [j,[x,y,sp]] of trees.entries()){
      const a=(j*2.497+id.length*.91),p=[x,y,0],H=1.197+rand(j,229)*1.227;
      for(let i=0;i<5;i++){
        const key=51*j+i+147,d=a+TAU*i/5;
        const [xx,yy]=radial(p,d,.924+1.392*rand(key,33)),r=.452+.726*rand(key,13);
        if(!open(xx,yy,r*.448)||reserve(id,xx,yy,.331))continue;
        const z=h(xx,yy),P=[xx,yy,z];
        if(i===0&&y<25&&Math.abs(x-21)>3.6&&around(xx,yy,r*.73)){
          m.sway=0;
          bankStone(m,P,d,r*1.536,r*H*1.597,key,bankColors[id],o);
        }else if(i<4){
          clump(m,[xx,yy,z+.223*r],r,H*r*.664,d,key,tint,cold,cold?0:2);
          if(!cold)clump(m,radial(P,d,.751*r,.194*r),.667*r,H*r*.357,d-1.331,key+1,tint,false,2);
        }
        m.sway=.101;
        for(let n=0;n<(cold?2:5);n++){
          const [s,t]=radial(P,d+n*1.319,.751*r+.336*rand(key,n));
          if(!open(s,t)||reserve(id,s,t,.181))continue;
          sward(m,id,[s,t,h(s,t)],.608+1.089*rand(key,n+2),key*70+n,grass,hues,!cold&&(n===1||n===2),false,h);
        }
      }
    }
    // 近景草按色带成簇。动物通路处低于脚踝，摊位、农具、攀梯、箱口和板路上不长草。
    m.sway=.193;
    for(let n=0;n<229;n++){
      const x=5.2+37.8*rand(n,538),y=11+34.2*rand(n,793),key=839+37*n;
      if(!open(x,y)||solid(id,x,y,.387)||overlaps(beds[id],x,y,.039))continue;
      const d=dist(x,y);
      if(d>4.18&&Math.sin(x*.963-y*.448)+Math.sin(x*.161+y*.817)<-.431)continue;
      const near=y>27&&y<44;
      const scale=(.733+.667*rand(n,51))*(near?1:1.212);
      const bloom=!cold&&rand(n,45)<(spring?.43:.237);
      const span=(near?1.614:2.211)*(.64+.774*rand(n,424));
      for(let i=0;i<(cold?3:near?9:7);i++){
        const [a,b]=radial([x,y,0],i*2.4+n,span*Math.sqrt(rand(key,i)));
        if(!open(a,b)||solid(id,a,b,.221)||overlaps(beds[id],a,b,.059))continue;
        const r=(.362+.768*rand(key+1,i))*scale;
        sward(m,id,[a,b,h(a,b)],r,key+i,grass,hues,bloom&&i%3===0,near,h);
      }
    }
    // 入口坛沿旧的马车道生长。中央是低草，受踩踏的位置空出土色。
    const names={
      farm:[[18.36,37.983],[23.88,36.14],[26.54,37.87],[34.27,35.18],[20.63,27.48]],
      garden:[[18.52,37.52],[25.54,37.48],[19.27,29.67],[32.58,34.68],[11.53,35.26]],
      orchard:[[19.25,37.826],[26.94,35.6],[30.48,36.91],[17.33,26.97],[23.96,30.19]],
      pasture:[[18.42,37.14],[24.91,37.828],[30.86,34.61],[16.443,25.41],[26.76,42.18]],
      coffee:[[14.8,37.36],[27.87,38.28],[23.31,39.61],[23.63,27.79],[33.49,34.89]]
    }[id];
    for(let i=0;i<names.length;i++){
      const [cx,cy]=names[i];
      for(let j=0;j<(cold?8:28);j++){
        const k=306+i*44+j;
        const xx=cx+(rand(k,133)-.5)*3.441,yy=cy+(rand(k,136)-.5)*1.713;
        if(!open(xx,yy)||solid(id,xx,yy,.183)||overlaps(beds[id],xx,yy,-.255))continue;
        const H=.553+rand(k,123)*.826,fl=!cold&&j%3===0;
        sward(m,id,[xx,yy,h(xx,yy)],H,k,grass,hues,fl,true,h);
      }
    }
    apron(m,id,h,o,where,grass,hues,around);
    m.pk(pk);m.sway=ws;
    if(stalls[id])yard(m,id,h,o);
  }

  // 从空港走进田地。草缘受车辙、潮气和脚步影响，长草不铺到路线中心或灯座上。
  const verges={
    farm:[[17.39,40.27,-.7,2.78],[20.32,44.08,.36,2.67],[29.12,42.42,-.65,3.16],
      [31.89,39.03,-.51,2.44],[33.21,35.41,1.48,1.71],[24.41,30.14,1.14,2.18],[8.43,31.71,1.12,2.32]],
    garden:[[19.41,42.05,.69,2.31],[29.96,39.92,-.14,2.69],[28.69,43.13,-.64,1.91],
      [32.86,37.04,1.74,1.73],[20.36,34.17,.26,2.17],[9.5,32.58,-1.11,2.85],[17.63,17.01,.13,2.54]],
    orchard:[[19.47,39.31,-.62,2.94],[26.08,43.64,.19,1.88],[32.29,38.46,.07,2.77],
      [32.88,35.21,.63,1.84],[35.22,29.74,-.63,1.56],[18.72,23.25,1.09,1.76],[12.41,37.8,.39,2.32]],
    pasture:[[16.89,40.75,-1.26,3.18],[26.66,42.49,.21,2.67],[30.72,40.89,-.38,2.33],
      [34.22,36.04,.81,2.47],[30.04,34.86,-.41,2.05],[16.92,31.24,1.26,1.77],[19.87,29.41,.98,1.52]],
    coffee:[[20.18,42.35,.64,2.47],[28.7,42.35,-.23,3.13],[29.97,38.14,-.57,2.93],
      [33.87,36.04,1.83,1.87],[22.38,29.56,-1.35,2.96],[15.8,34.73,.67,2.09],[21.56,22.09,-.82,1.68]]
  };
  function apron(m,id,h,o,where,grass,hues,around){
    const cold=id!=='coffee'&&(o.snowy||o.season==='winter'),fall=id!=='coffee'&&o.season==='autumn';
    const orchard=id==='orchard',farm=id==='farm',dairy=id==='pasture',coffee=id==='coffee';
    // 草根间只露出本来的土。小束回弯草叶从硬土的边沿引到较高的抽穗株，
    // 不在地上盖一片实色底。入冬枯叶压低，只留一两丛麦茬在积雪外。
    const bladelet=(x,y,a,r,seed)=>{
      const style=cold||fall?5:coffee||dairy?6:farm?3:1;
      const dark=shade(grass[0],.778+.182*rand(seed,71));
      const pale=shade(grass[2],.873+.163*rand(seed,15));
      for(let j=0;j<(cold?1:2);j++){
        const angle=a+2.197*j+.384*rand(seed,36+j),d=r*(j?.11:.329);
        const u=x+d*Math.cos(angle),v=y+d*Math.sin(angle);
        if(!around(u,v,.065))continue;
        const height=(cold?.312:.416)*r*(.768+.55*rand(seed,37+j));
        m.sprig(h,u,v,angle+.614,.561*r+.183,height,style,dark,pale,r*.153,.093);
      }
    };
    const tread=PP.CRAFTYARDS?.district(id)?.tread;
    const clipping=(x,y,a,key,c)=>{
      const t=.101+.226*rand(key,4),width=.012+.011*rand(key,144);
      const press=tread?.(x,y,t)||0;
      const tone=shade(c,.797+.158*rand(key,71)-.163*press);
      // 车辙里的碎秸有折断的茬口和顺着根茎的亮边。受踩的茬口压入土面，不竖起尖片。
      const N=[0,0,1],ca=Math.cos(a),sa=Math.sin(a);
      const p=(u,v,z)=>{
        const l=t*u,b=width*v*(1+.208*press);
        const X=x+ca*l-sa*b,Y=y+sa*l+ca*b;
        return [X,Y,h(X,Y)+.007+z*(1-.866*press)];
      };
      const A=p(.037,-.703,-.012),B=p(.896,-.331,.019),C=p(1,.373,.027),D=p(0,.944,.006);
      const split=shade(tone,.808),light=shade(tone,1.103);
      m.triN(A,B,D,N,N,N,split,tone,tone,M.flat);m.triN(D,B,C,N,N,N,tone,tone,light,M.flat);
    };
    for(const [j,[x,y,a,r]] of verges[id].entries()){
      const c=Math.cos(a),s=Math.sin(a);
      for(let i=0;i<(cold?19:31);i++){
        const k=783*j+41*i+id.length*14.53,t=2*rand(k,5)-1;
        const span=r*t,off=.298*Math.sin(4*t)+(.619+.488*Math.cos(3*t))*(rand(k,8)*2-1);
        const X=x+c*span-s*off,Y=y+s*span+c*off;
        if(!around(X,Y,.064))continue;
        const z=h(X,Y),p=[X,Y,z-.023],scale=.317+rand(k,7)*.596;
        m.sway=.001;
        if(i%3===0)bladelet(X,Y,a+.4*rand(k,11),scale,k);
        if(cold){
          if(i%4===1)m.ball(X,Y,z-.063,.236*scale,.247*scale,'#d8e0e5',M.snow,3,6);
          else clipping(X,Y,k,k,i%3?'#ac9367':'#927453');
          if(i%3!==2)continue;
        }
        m.sway=.164;
        const near=where.dist(X,Y)<2.79||Y>38;
        if(i%4===2||cold){
          sward(m,id,p,scale*(near?.893:1.143),k,grass,hues,!cold&&i%3===0,near,h);
        }else if(farm){
          // 路旁逸生麦长在低草之间。与田里共用穗轴和交错的小穗，
          // 麦芒疏一些、穗子短一些。穗和秆在同一位置得到相同的风量。
          const ht=scale*(near?1.399:1.963),section=.506+.147*rand(k,92);
          const start=m.w.length;
          grain(m,X,Y,z-.037,ht,k,fall||rand(k,41)>.462?3:2,false,section);
          const breeze=.164+.123*rand(k,49);
          for(let n=start;n<m.w.length;n++){
            const t=band((m.p[3*n+2]-z-m.oz)/(ht+.682*section));
            m.w[n]=.001+breeze*t*(1.765-.765*t);
          }
        }else{
          // 牧场三叶草贴地，咖啡园阴坡叶面宽长。每个地块保留不同的叶形和花序。
          const size=(coffee?.501:dairy?.21:.309)*scale;
          const bloom=i%6===3,root=dairy?radial(p,k,.053,.284*scale):p;
          if(dairy)beam(m,p,root,.012,grass[0],.009,M.leaf,3);
          for(let b=0;b<(dairy?3:coffee?6:5);b++){
            const dir=k+(dairy?2.094:2.391)*b;
            leaf(m,...root,dir,size*(1+.232*Math.sin(b+k)),size*(dairy?.544:coffee?.237:.331),
              size*(dairy?.583:coffee?1.827:1.082),size*(dairy?.26:.72),b%3?grass[0]:grass[1],grass[2]);
          }
          if(bloom){
            const top=radial(p,k,.171,scale*(dairy?.903:coffee?1.284:1.013));
            beam(m,p,top,.019,grass[1],.011,M.leaf,4);
            const color=coffee?'#f2dbbb':orchard?(fall?'#c4824d':'#efb7ad'):dairy?'#efe5ca':'#c0becd';
            daisy(m,...top,.129*scale+.053,color,k,dairy?8:5,'#ce924d',.394+.541*rand(k,7));
          }
        }
        if(!cold&&orchard&&i%3===0){
          m.sway=.001;
          const [u,v]=radial(p,k,.257);
          leaf(m,u,v,h(u,v)+.052,a+k,.173,.073,.028,.051,fall?'#c08948':'#eacad0');
        }
      }
    }
    // 路面只留下从一处走到另一处的连续使用痕迹。每个脚点和车轮的两边独立贴合地形。
    m.sway=.001;
    if(dairy||farm){
      const line=dairy?[[21.28,29.06],[19.9,30.19],[19.67,32.33],[18.32,34.96],[17,35.67]]:
        [[21.35,41.26],[23.11,40.66],[24.57,38.83],[26.56,36.12],[28.87,34.36]];
      for(let j=0;j<line.length-1;j++){
        const [x,y]=line[j],[u,v]=line[j+1],dx=u-x,dy=v-y,a=Math.atan2(dy,dx);
        const cw=Math.cos(a),sw=Math.sin(a),n=Math.ceil(Math.hypot(dx,dy)/(dairy?.547:.306));
        for(let i=0;i<n;i++){
          const k=j*157+i,side=i%2?-1:1,cx=x+dx*i/n,cy=y+dy*i/n;
          const t=.197*side+.067*rand(k,j+2);
          const w=cold?'#a6acac':dairy?'#766440':'#a2784f';
          if(dairy){
            for(const s of [-1,1]){
              const X=cx-sw*(t+s*.061),Y=cy+cw*(t+s*.061);
              // 分趾蹄印后圆前收，两瓣朝同一个趾尖合拢。压痕随踩过的坡面走，
              // 湿泥只在受力的跟端略深，轮廓和色值不会出现在草丛下方。
              const scale=.849+.177*rand(k,41),r=.126*scale,b=.045*scale;
              const at=(l,d,z)=>{
                const u=r*l,v=b*(d-.241*s*l);
                const U=X+cw*u-sw*v,V=Y+sw*u+cw*v;
                return [U,V,h(U,V)+z];
              };
              const N=[0,0,1],heel=at(-.27,0,.012),dark=shade(w,cold?.814:.712);
              const line=[[-1,0],[-.733,-.813],[.117,-.969],[.827,-.51],[1,.022],[.787,.563],[.023,1],[-.771,.774]];
              for(let n=0;n<line.length;n++){
                const A=at(...line[n],.009),B=at(...line[(n+1)%line.length],.009);
                m.triN(heel,A,B,N,N,N,dark,w,w,M.flat);
              }
            }
            if(i%3===0)clipping(cx,cy,a+.614,k,'#bc9a54');
          }else{
            for(const s of [-1,1]){
              const X=cx-sw*s*.618,Y=cy+cw*s*.618;
              // 轮痕已经在磨坊真实道路上着色，车边带出的碎秆只落在个别转弯。
              if(rand(k,44)>.787)clipping(X,Y,a+t*2.44,k,'#bc975e');
            }
          }
        }
      }
    }
    // 各处劳动的残留物靠实物的背风侧滞留。旧车下碎秸、蜂箱边的花瓣、湿沟碎砖和晒床干壳。
    const sweep={farm:[[21.53,40.761],[13.06,36.221],[15.17,29.62],[22.46,25.69]],
      garden:[[14.96,32.011],[11.16,28.09],[19.84,18.348],[9.34,29.963]],
      orchard:[[22.15,37.47],[36.12,32.65],[36.73,34.22],[20.45,27.17]],
      pasture:[[29.827,39.644],[19.9,27.99],[12.371,34.23],[22.476,27.812]],
      coffee:[[19.84,21.326],[18.366,19.57],[12.694,21.362],[16.565,23.1]]}[id];
    for(const [j,[x,y]]of sweep.entries())for(let i=0;i<21;i++){
      const k=j*51+i+296,a=i*2.408,q=Math.sqrt(rand(k,4)),X=x+Math.cos(a)*q*1.307,Y=y+Math.sin(a)*q*.534;
      if(!where.inside(X,Y,1.04)||solid(id,X,Y,.096))continue;
      const p=[X,Y,h(X,Y)+.036];
      if(farm||dairy)clipping(X,Y,a*.34,k,i%3?'#bb924d':'#d3b567');
      else if(orchard||coffee){
        const c=coffee?(i%3?'#9b5130':'#cf8b4e'):fall||cold?'#aa7943':i%2?'#eecaad':'#dbac99';
        leaf(m,...p,a,.08+.131*q,.055,.054,.041,c,shade(c,1.131));
      }else{
        const d=radial(p,a,.146),b=radial(p,a+1.247,.112),top=radial(p,a+.64,.076,.114);
        const col=i%2?'#a16c51':'#8f7459';
        m.tri(p,d,top,col,M.flat);m.tri(d,b,top,shade(col,1.2),M.flat);m.tri(b,p,top,shade(col,.84),M.flat);
      }
    }
  }
  // 村里的临时工作棚。原承重桌后两头借榫，托起翼架或篷布。只在实物工作站存在时生成。
  function yard(m,id,h,o){
    const post=stalls[id]&&PP.CRAFTYARDS?.district?.(id);
    if(!post)return;
    const [u,v]=stalls[id],z=h(u,v);
    const pk=m.pick,ws=m.sway;
    const [oak,trim,stripe,edge]={
      farm:['#895436','#584031','#934f3d','#deb37a'],
      garden:['#786344','#544033','#6b7a59','#d1bf8f'],
      orchard:['#82563e','#523831','#965053','#e2ac67'],
      pasture:['#835c40','#594337','#4b6667','#d8ceb1']
    }[id];
    const p=(x,y,t)=>[...post.uv(x,y),z+t];
    const line=(A,B,r,c=oak,mt=M.plank,n=6,R=r)=>m.stem(p(...A),p(...B),r,R,c,mt,n);
    const board=(a,b,c,d,t,mt=M.plank)=>m.quad(p(...a),p(...b),p(...c),p(...d),t,mt);
    const q=(x,y,d)=>{const [U,V]=post.uv(x,y);return [U,V,h(U,V)+d];};
    // 棚下的碎石从路边捡来，越往里越干，在人的脚下压平，沿泥缝露出暗边。
    m.pk(0);m.sway=0;
    const pieces=[],ink=PP.CRAFTYARDS.treadInk;
    const pave=(a,b,c)=>{
      m.triN(a.p,b.p,c.p,a.n,b.n,c.n,a.c,b.c,c.c,M.rock);
      const at=m.w.length-3;m.w[at]=a.w;m.w[at+1]=b.w;m.w[at+2]=c.w;
      pieces.push([a.p,b.p,c.p]);
    };
    const up=[0,0,1];
    const [salt,stoneFace,vein,earth]={
      farm:[151,'#a38d71','#a8957e','#866d54'],
      garden:[183,'#938e7f','#a19e8b','#756958'],
      orchard:[289,'#ad8b71','#987766','#946950'],
      pasture:[527,'#867764','#958975','#77614f']
    }[id];
    for(let i=-3;i<=3;i++)for(let j=-2;j<=2;j++){
      const key=salt+i*39+j,grain=rand(key,11);
      // 麦车沿中间的土辙进来，蜂架内留两条扫花的干缝，牧人避开槽下泼水处。
      // 菜园的平石靠出水口延伸，偏低处有一小段缝隙供水渗走。
      const gap=id==='farm'?i===0&&j!==-1:id==='garden'?i===-2&&j<1:id==='orchard'?Math.abs(i)===1&&j!==-2:Math.abs(i)<2&&j===-1;
      if(gap||(Math.abs(i)+Math.abs(j)>3&&grain<.612)||Math.abs(i)+Math.abs(j)===5)continue;
      const x=i*.566+(.5-rand(key,21))*.053+(j%2)*.124,y=j*.449+.026*Math.sin(i*2.56+salt);
      const rx=.202+rand(key,87)*.044,ry=(id==='orchard'?.112:.132)+.066*rand(key,24);
      const hue=o.snowy?'#b3aba4':grain>.692?stoneFace:grain>.284?vein:earth;
      const floor=q(x,y,0),press=post.tread(floor[0],floor[1],rx);
      const lift=(.042+.017*grain)*(1-.792*press);
      const center={p:q(x-.01,y-.01,lift),n:up,c:shade(hue,1.062),w:ink(.96,.068)};
      const n=7+Math.floor(4*grain),rotation=rand(key,32)*TAU;
      const ring=(k,foot)=>{
        const t=rotation+TAU*(k+.343*rand(key,k))/n;
        const r=(foot?1:.693+.139*rand(key,31+k))*(.821+.179*rand(key,k+89));
        const a=rand(key,k+77),p=q(x+rx*r*Math.cos(t),y+ry*r*Math.sin(t),foot?-.032:lift*(.584+.18*a));
        const dx=p[0]-floor[0],dy=p[1]-floor[1];
        const normal=unit(dx,dy,foot?.361:.947);
        return {p,n:normal,c:shade(hue,foot?.733:.841+.131*a),w:foot?ink(.141,.54+.175*a):ink(.675+.211*a,.179)};
      };
      const crown=Array.from({length:n},(_,k)=>ring(k,false)),edge=Array.from({length:n},(_,k)=>ring(k,true));
      for(let k=0;k<n;k++){
        const l=(k+1)%n;
        pave(center,crown[k],crown[l]);pave(crown[k],edge[k],edge[l]);pave(crown[k],edge[l],crown[l]);
      }
    }
    // 掉下来的秕粒和切下的草茎依着卵石的实面落地，留出取物和换班时的脚步。
    const support=(x,y)=>{
      let z=h(x,y);
      for(const [a,b,c]of pieces){
        if(x<Math.min(a[0],b[0],c[0])||x>Math.max(a[0],b[0],c[0])||
           y<Math.min(a[1],b[1],c[1])||y>Math.max(a[1],b[1],c[1]))continue;
        const X=x-a[0],Y=y-a[1],p=b[0]-a[0],q=b[1]-a[1],r=c[0]-a[0],s=c[1]-a[1],det=p*s-q*r;
        if(Math.abs(det)<1e-10)continue;
        const u=(X*s-Y*r)/det,v=(p*Y-q*X)/det;
        if(u>=0&&v>=0&&u+v<=1)z=Math.max(z,a[2]*(1-u-v)+b[2]*u+c[2]*v);
      }
      return z;
    };
    for(let k=0;k<47;k++){
      const j=salt+k,x=(rand(j,11)-.5)*3.445,y=(rand(j,13)-.5)*1.793;
      if(Math.abs(x)<.72&&Math.abs(y)<.618)continue;
      const [u,v]=post.uv(x,y);
      if(post.workGap(u,v)<.733||rand(j,56)<.248)continue;
      const d=.051+.103*rand(j,9),a=2.39*j,b=d*Math.sin(a),t=d*Math.cos(a);
      const dye=id==='pasture'||id==='farm'?'#b79461':id==='garden'?'#788952':'#93674c';
      const point=(s,l)=>{
        const X=u+b*s-t*l,Y=v+t*s+b*l;
        return [X,Y,support(X,Y)+.008];
      };
      const A=point(.036,-.14),B=point(.844,-.081),C=point(1,.057),D=point(0,.147);
      const flush=(X,Y)=>{
        const z0=support((X[0]+Y[0])*.5,(X[1]+Y[1])*.5);
        return Math.abs((X[2]+Y[2])*.5-.008-z0)<.005;
      };
      if(!flush(A,B)||!flush(B,C)||!flush(C,D)||!flush(A,D)||!flush(B,D))continue;
      const shade0=shade(dye,.716);
      m.triN(A,B,D,up,up,up,shade0,dye,dye,M.flat);
      m.triN(B,C,D,up,up,up,dye,shade0,dye,M.flat);
    }
    m.pk(post.pk);m.sway=0;
    const cold=o.snowy||o.season==='winter',garden=id==='garden',hay=id==='farm',dairy=id==='pasture';
    const span=garden?1.798:hay?1.962:dairy?1.774:1.899;
    const join=dairy?10.235:garden?10.498:hay?10.539:10.67;
    const front=dairy?.934:garden?.826:.762;
    // 立柱在桌背穿过厚料，束腰向两侧和前方开榫，梁底给直立行人、草帽和招呼手势留出空间。
    const cap=(x,y)=>{
      // 牧场老树在后左侧折出一枝。短掉后横梁的左榫，连椽子一起收进去。
      const c=dairy&&x< -1?.739+.189*(y+.416):1;
      return [x*c,y,join+.046*(y+.416)];
    };
    const band=(x,y,H,dia,tone,mat=M.plank)=>{
      const [u,v,w]=p(x,y,H);
      m.cyl(u,v,w,w+.139,dia,dia-.006,tone,mat,8);
    };
    for(const s of [-1,1]){
      const x=.384*s;
      line([x,-.416,2.554],cap(x,-.416),.077,trim,M.plank,7,.071);
      line([x,-.416,8.166],cap(s*span*.764,-.416),.059,oak);
      line([x,-.416,8.879],cap(x,front),.058,trim);
      for(const [stop,tone]of [[3.121,'#8b6645'],[8.133,trim],[join-.271,oak]])band(x,-.416,stop,.092,tone);
      // 两头短挑梁的楔木穿入正梁，吊带靠在同一根木料上。
      for(const X of [x,s*span*.876])line(cap(X,-.416),cap(X,front),.054,trim);
      for(const Y of [-.416,front])line(cap(s*span*.921,Y),cap(s*span*.846,Y),.094,oak,M.plank,6);
    }
    for(const Y of [-.416,front])line(cap(-span*.921,Y),cap(span*.921,Y),.082,trim);
    PP.CRAFTYARDS.fittings(m,p,id);
    if(id==='orchard'){
      // 藤架跟随实物横梁，藤在经线间上下交织。冬季只留卷须与背风面的木架。
      const slat=(k,l)=>[(k-4)*.463,-.896+1.839*l,join+.083+.112*l];
      for(let k=0;k<=8;k++)line(slat(k,0),slat(k,1),.055,oak);
      const vine=(j,i)=>{
        const q=(i-8)*.2315,t=(j+.534)/3,x=slat(i/2,t);
        return [q,x[1]+.063*Math.sin(i*3.13+j*.775),x[2]+.035+(i%2?.162*Math.sin(.826*i+j):.049)];
      };
      // 葡萄叶的基部在叶柄两侧抱合，掌状侧裂围着叶脉分开。拱高与片宽成比例，
      // 柱脚的嫩叶也遵守同一尺度，避免把所有叶子做成固定深度的倒 V。
      const leaf=(root,L,tilt,angle,col,seed,low=false)=>{
        const dx=Math.cos(angle),dy=Math.sin(angle),skew=Math.sin(seed+angle);
        const curl=.076*Math.cos(seed*4.13+angle),len=L*Z;
        const n=low?.091:.072;
        const at=(t,w)=>{
          const x=t*L,y=L*(w*(.616+.067*skew*w)+.103*t*t*skew);
          const level=w*w*.081+curl*w,arc=.114*Math.sin(t*Math.PI)-.079*t*t;
          const h=tilt*t+len*(arc-level);
          const incline=tilt/len+.114*Math.PI*Math.cos(t*Math.PI)-.158*t,roll=(-.162*w-curl)/.616;
          return {p:p(root[0]+dx*x-dy*y,root[1]+dy*x+dx*y,root[2]+h),
            n:unit(-incline*dx+roll*dy,-incline*dy-roll*dx,1),
            c:shade(col,.886+.185*t+.072*skew*w+.07*(1-Math.abs(w))),
            uv:[w,(t-n)/(1-n),Math.max(0,t-n)*.127]};
        };
        const foot=at(n,0),fold=at(.464,0),tip=at(1,0);
        // 两片交叉的窄棱延至叶轴，基点接在同一根藤上。远处能收成细线，近看从叶背辨认得到。
        const stem=mix(foot.p,fold.p,.337),stemCol=shade(col,.819);
        for(const side of [1,-1]){
          const V=.012*side,W=.012;
          const a=p(root[0]-dy*V,root[1]+dx*V,root[2]-W*Z);
          const b=p(root[0]+dy*V,root[1]-dx*V,root[2]+W*Z);
          m.tri(a,b,stem,stemCol,M.flat);
        }
        const tri=(a,b,c)=>{face(m,a,b,c,M.leaf);m.crownUV(11,a.uv,b.uv,c.uv);};
        for(const s of [-1,1]){
          const v=(t,w)=>at(t+.017*skew*s,w*s);
          const base=v(.107,.358),heel=v(.121,.662),lobe=v(.253,.791),cleft=v(.373,.533);
          const ear=v(.508,1),bead=v(.642,.822),notch=v(.673,.477),nose=v(.861,.418);
          const fan=(u,v,w)=>s<0?tri(u,w,v):tri(u,v,w);
          // 尚未长开的幼叶侧缘较短，保留两道主裂，省去尖裂边缘的次棱。
          if(low||L<.347){
            fan(foot,fold,heel);fan(fold,lobe,heel);fan(fold,cleft,lobe);
            fan(fold,ear,cleft);fan(fold,notch,ear);
          }else{
            fan(foot,fold,base);fan(fold,heel,base);fan(fold,lobe,heel);fan(fold,cleft,lobe);
            fan(fold,ear,cleft);fan(fold,bead,ear);fan(fold,notch,bead);
          }
          fan(fold,nose,notch);
          fan(fold,tip,nose);
        }
      };
      for(let j=0;j<3;j++)for(let i=0;i<16;i++){
        const a=vine(j,i),b=vine(j,i+1);
        line(a,b,.029,trim,M.bark,5);
        const t=i*2.399+j*1.926;
        if(cold){
          if(i%3===1)line(a,[a[0]-.109,a[1]-.153,a[2]+.313],.014,trim,M.bark,4);
          continue;
        }
        const warm=o.season==='autumn',spring=o.season==='spring';
        const color=warm?(i%2?'#b4703d':'#966344'):spring?'#9aaf60':(i+j)%2?'#648358':'#7a9752';
        for(let k=0;k<2;k++){
          const q=t+2.614*k;
          leaf(a,.24+.162*rand(i+31,j+k),.135+.199*rand(i+43,j+k),q,shade(color,.91+.183*rand(i+11,k)),t);
        }
        if((i+j*2)%5===0){
          const bend=d=>[a[0]+.118*Math.sin(t)*d+.043*Math.sin(6*d),a[1]+.176*d*Math.cos(t),a[2]-.842*d];
          for(let z=0;z<4;z++)line(bend(z*.25),bend((z+1)*.25),.014,oak,M.bark,4);
          leaf(bend(.75),.312,-.497,t+1.205,color,t,true);
          if(spring){
            // 花序从卷须自己的端头分出，不借周围屋顶或树冠定位。
            for(let k=0;k<4;k++){
              const a=t+1.57*k,[x,y,h]=bend(.972);
              const root=p(x,y,h),pt=(w,q)=>p(x+.071*Math.cos(w),y+.071*Math.sin(w),h+q);
              m.tri(root,pt(a-.616,-.094),pt(a,.046),'#e8daa2',M.flat);
              m.tri(root,pt(a,.046),pt(a+.603,-.103),'#dfc998',M.flat);
            }
          }
        }
      }
      // 老藤有主蔓，顺西面一根柱子绕到横架，避免葡萄棚只有空中一片叶。
      const trunk=i=>[-.384+.084*Math.sin(i*1.136),-.416+.081*Math.cos(i*1.136),-.078+(join+.161)*i/12];
      for(let i=0;i<12;i++)line(trunk(i),trunk(i+1),.034,trim,M.bark,5);
      line(trunk(12),vine(0,6),.034,trim,M.bark,5);
      if(!cold)for(let i=6;i<=11;i++){
        const base=trunk(i),j=i%2?-1:1;
        const foot=[-.381-.18,.01*j-.307,base[2]+.183];
        line(base,foot,.013,trim,M.bark,4);
        const dye=o.season==='autumn'?'#a77743':o.season==='spring'?'#92a65a':'#72894c';
        for(const a of [j*2.743+i*.042,.947+j*.316-i*.013])leaf(foot,.208+rand(i,2)*.071,-.232+.305*rand(i,7),a,shade(dye,.81+.34*rand(i,6)),i*4.13,true);
      }
    }else{
      // 麦场的风帆布偏脊向正面垂，菜圃用成排拱肋接水，乳车上方短茅分层起坡。
      // 后侧随树让出悬空枝的真实空间，前缘仍盖住称物和挤奶的位置。
      const cols=16,rows=garden?5:dairy?8:6;
      const roof=(x,l,d=0)=>{
        const rear=dairy?-.579:garden?-.779:-.841;
        const y=rear+(dairy?1.655:garden?1.695:1.948)*l;
        const tension=.062*Math.sin(x*11.32)-.029*Math.cos(4.5*l);
        if(garden)return [x*span,y,join+.156+.196*(1-l)+1.812*Math.cos(x*1.571)+d];
        if(dairy){
          const side=x<0?.722+.262*l:1;
          const e=.967-.091*Math.abs(2*l-1);
          const rise=Math.min(1.86*(1-Math.abs(2*l-1)),(1-Math.abs(x))*3.819);
          return [x*span*side*e,y,join+.315+rise+.082*x+tension+d];
        }
        const peak=l<1/3?3*l:1.5*(1-l);
        return [x*span,y,join+.254+peak*1.966+.154*(1-l)+tension+.214*x*x+d];
      };
      // 侧梁的各支接到真实椽条，拱肋和毡布的折点用同一套取样。
      for(const x of [-.855,-.384/span,.384/span,.855]){
        for(const Y of [-.416,front]){
          const t=Y<0?0:1;
          const lower=cap(x*span,Y),upper=roof(x,t,-.049);
          line(lower,upper,.052,trim);
          line(cap(x*span,Y),roof(x,.4+.2*t,-.056),.038,oak);
        }
        for(let j=0;j<rows;j++)line(roof(x,j/rows,-.056),roof(x,(j+1)/rows,-.056),.049,trim);
      }
      for(const l of [0,.5,1])for(let i=0;i<cols;i++){
        const x=i*2/cols-1,X=(i+1)*2/cols-1;
        line(roof(x,l,-.044),roof(X,l,-.044),.043,oak,M.plank,5);
      }
      for(let i=0;i<cols;i++){
        const x=i*2/cols-1,X=(i+1)*2/cols-1;
        const shade0=garden?shade('#637c77',.911+.143*rand(i,31)):
          dairy?shade('#b58a52',.845+.247*rand(i,13)):i===1||i===14?edge:shade(stripe,.942+.102*rand(i,17));
        for(let j=0;j<rows;j++){
          const t=j/rows,T=(j+1)/rows;
          const c=cold?'#dce3df':shade(shade0,garden?1-.032*(j%2):dairy?.902+.077*(j%2):1);
          const mt=cold?M.snow:dairy?M.pthatch:garden?M.plank:M.cloth;
          board(roof(x,t),roof(X,t),roof(X,T),roof(x,T),c,mt);
          if(garden){
            const a=roof(x,t),b=roof(X,t);
            board(a,b,roof(X,t,.071),roof(x,t,.071),cold?'#c7d6db':'#435f59',M.plank);
          }
          if(dairy&&(j===1||j===rows-2)){
            const q=j===1?t:T;
            board(roof(x,q),roof(X,q),roof(X,q,-.184),roof(x,q,-.193),shade(shade0,.817),M.pthatch);
          }
        }
        for(const l of [0,1]){
          const lip=a=>dairy?-.377-.229*rand(a,19):garden?-.177:-.212-.087*Math.sin(a*1.389);
          board(roof(x,l),roof(X,l),roof(X,l,lip(i+1)),roof(x,l,lip(i)),shade0,dairy?M.pthatch:garden?M.plank:M.cloth);
          if(hay){
            const hem=t=>roof((1-t)*x+t*X,l,(1-t)*lip(i)+t*lip(i+1)-.284*Math.sin(Math.PI*t));
            for(let k=0;k<3;k++){
              const t=k/3,T=(k+1)/3;
              const edgeAt=d=>roof((1-d)*x+d*X,l,lip(i)*(1-d)+lip(i+1)*d);
              if(k!==2)m.tri(p(...edgeAt(t)),p(...edgeAt(T)),p(...hem(T)),shade0,M.cloth);
              if(k!==0)m.tri(p(...edgeAt(t)),p(...hem(T)),p(...hem(t)),shade0,M.cloth);
              line(hem(t),hem(T),.012,edge,M.cloth,4);
            }
          }
          if(dairy){
            const stem=roof(.5*(x+X),l,-.032);
            const tip=k=>[stem[0]+.034*k,stem[1]+(l-.5)*.102,stem[2]+lip(i)-.168*rand(i,k+11)];
            for(const k of [-1,1])line(stem,tip(k),.012,k<0?'#d2af73':oak,M.pthatch,4,.008);
          }
        }
      }
      if(garden){
        for(const s of [-1,1]){
          const rail=(j,k)=>{
            const [x,y,h]=roof(s,j/5,-.081);
            return [x+s*.061*(1-Math.cos(k*Math.PI)),y,h-.122*Math.sin(k*Math.PI)];
          };
          for(let j=0;j<5;j++)for(let k=0;k<3;k++){
            const t=k/3,T=t+1/3;
            board(rail(j,t),rail(j+1,t),rail(j+1,T),rail(j,T),'#896348',M.metal);
          }
          line(rail(0,0),rail(5,0),.031,trim);
          line(rail(0,1),rail(5,1),.021,'#a17d52',M.metal);
          for(const j of [1,4])line(rail(j,.5),roof(s*.942,j/5,-.057),.028,oak);
        }
      }else{
        const ridge=hay?1/3:.5,r=dairy?.341:.996;
        for(let i=0;i<8;i++)line(roof((i/4-1)*r,ridge,.017),roof(((i+1)/4-1)*r,ridge,.017),.059,trim);
        if(dairy)for(let i=-3;i<=3;i++){
          const x=i*.092;
          const peak=roof(x,ridge,.116);
          line(roof(x,.388,.042),peak,.026,'#765339',M.cloth);
          line(peak,roof(x,.612,.042),.026,'#765339',M.cloth);
        }
      }
    }
    m.pk(pk);m.sway=ws;
  }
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
  // 作物与工具共用的接触点。平面坐标是世界坐标，高度从工位中心的实地算起。
  const grips={
    nest:[.012,.506,1.91],compost:[.165,.422,1.963],plot:[.215,.826,.33],
    fruit:[.25,.947,.126],coffeeTree:[.239,.809,.322]
  };
  function fieldContact(s){
    const p=grips[s?.kind];
    return p&&{u:s.u+p[0],v:s.v+p[1],z:p[2]};
  }
  // 食槽、西侧接蜜盘、梳毛架各有自己的工作面。地标远处可看清全景，干活时再走近。
  // 量杯伸到奶桶上方，羊面朝北，人站它侧面。短臂伙伴把最后半步迈得近些。
  const dairy=[-2.032,-.008,2.477],nectarDish=[-1.249,.104,2.762];
  const woolPost=[14.21,36.017,-Math.PI/2];
  function handStand(s,verb,p){
    if(!s||verb!=='milk'&&verb!=='hive'&&verb!=='fleece')return null;
    const body=p&&PP.FOLK_RIG?.measure(p);
    const size=body?body.scale*body.sleeve:1;
    const step=Math.min(1,Math.max(0,(size-.764)/.37));
    if(verb==='milk'&&s.kind==='trough')return {u:s.u+dairy[0]-.222-.077*step,v:s.v+.827+.117*step,
      yaw:-Math.PI/2,pitch:-.916,at:dairy};
    if(verb==='hive'&&s.kind==='hive')return {u:s.u+nectarDish[0]-.843-.112*step,v:s.v-.066-.064*step,
      yaw:0,pitch:-.868,at:nectarDish};
    if(verb==='fleece'&&s.kind==='fleece')return {u:woolPost[0]+1.163+.137*step,v:woolPost[1]+.323+.067*step,
      yaw:Math.PI,pitch:-.94,brush:true,at:[woolPost[0]-s.u,woolPost[1]-s.v,2.437]};
    return null;
  }
  const fixtures = {}, harvest = {}, motion = {}, landscape = {};
  function drawSites(m, id, h, o, group) {
    const fixed=group===fixtures,moving=group===motion;
    if(id==='coffee'){
      group=PP.COFFEE_GARDEN?.[group===fixtures?'fixtures':group===motion?'motion':'harvest'];
      if(!group)return;
    }
    const {ox, oy, oz, pick, sway} = m;
    const read = o.state || PP.COUNTRY?.state;
    // 工具轴、手和准星沿用同一个地形函数。非整格位置的实际地面三角形只决定承脚长度。
    const level=fixed&&o.fixtureHeight||h;
    for (const s of sites(id)) {
      if(!moving&&!fixed&&o.site&&o.site.pk!==s.pk)continue;
      const draw = group[s.kind];
      if (!draw) continue;
      m.at(ox + s.u, oy + s.v, oz + level(s.u,s.v)).pk(s.pk);
      // 常驻模型不依赖背包。静置中的泵不需要每帧遍历六块地，堆肥箱动画也只看手上的工作。
      const needsState=!fixed&&(!moving||id==='coffee'||s.kind==='fruit'||(s.kind==='pump'&&o.work?.verb==='pump'));
      draw(m,s,needsState?read?.(s):null,o,h);
      m.sway = sway;
    }
    m.at(ox, oy, oz).pk(pick);
  }
  function build(m, id, h, o = {}) {
    if (!plots[id]) return;
    if(id!=='coffee'){fieldMargins(m,id,h,o);windfalls(m,id,h,o);}
    if(id!=='coffee')for (const edge of barriers[id]) fence(m, h, edge, id === 'pasture');
    if(id==='coffee')PP.COFFEE_GARDEN?.landscape?.(m,h,o);
    if (landscape[id]) landscape[id](m, h, o);
    drawSites(m, id, h, o, fixtures);

  }
  // 哪一样已经离开枝头，由真正提交的道具决定。同一只手在方窗和水晶球里不会重复收取。
  // 这是绘制状态，未写回物产和背包。中途放弃，下帧会按未收成的实物复原。
  function taking(id,work,actor){
    if(!work||work.id!==id||work.k!=='country'||work.pk!==work.site?.pk)return 0;
    const verb=work.verb;
    if(id==='coffee')return Number(verb==='ccollect'||verb==='chull');
    if(actor?.id!==id||actor?.intent?.action!==verb||!actor.objects?.length)return 0;
    let n=0;
    for(const {key} of actor.objects){
      if(verb==='nest'&&key==='egg')n++;
      else if(verb==='fruit'&&['apple','pear','peach'].includes(key)||
        verb==='pick'&&(key==='carrot'||key==='tomato'||key?.startsWith('crop/'))||
        verb==='wheat'&&key==='wheat'||verb==='bundle'&&key==='strawBunch'||
        verb==='fleece'&&key==='wool')return 1;
    }
    return n;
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
    if(id==='coffee'){
      drawSites(m,id,h,o,motion);
      const bed=sites(id).find(s=>s.kind==='coffeeBed');
      local(m,bed.u,bed.v,h(bed.u,bed.v),m=>PP.COFFEE_GARDEN?.canvasRoof?.(m.pk(0),o.t||0));
    }
    if (id === 'pasture'){
      pennants(m, o.t || 0);
      if(o.work)drawSites(m,id,h,o,motion);
    }
    if (id === 'farm') {
      drawSites(m, id, h, o, motion);
      scarf(m,o.t||0,16.588,29.548,h(16.37,29.247)+5.372,.972,.162,'#9f4636');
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
      // 花盘边沿藏在瓣根下面，斜看不会漏出一圈空气。
      m.tri(ring(i, .346, .031), ring(i + 1, .346, .031), tip, center);
    }
  }
  function petals(m, x, y, z, height, radius, color, seed) {
    const p = [x + Math.sin(seed) * .129, y + Math.cos(seed) * .14, z + height];
    beam(m, [x, y, z], p, .023, LEAF, .018, M.leaf, 4);
    rosette(m, [x, y, z], 4, .372, height * .647, seed);
    daisy(m, ...p, radius, color, seed);
  }
  // 扁平泥印、木轮辙、踩出的干草地。只在平整的作业区使用。
  // 真正被踩薄的地块。长短轴以世界坐标给出，与地形同一张网，不在斜坡上叠一块土色平板。
  // wet 是饮水槽、浇灌点，rut 是刚滚过的窄辙，bound 为搬运麦束留下的干土。
  const trampled={
    farm:[[16.07,37.41,2.341,1.294,12,'bound'],[29.926,37.587,1.778,.277,27,'rut'],[29.926,39.353,1.778,.281,29,'rut']],
    garden:[[8.77,29.45,1.85,1.215,13,'wet'],[13.28,32.547,2.112,1.214,16,'wet']],
    orchard:[[29.75,38.45,2.016,1.078,16],[36.71,32.035,1.291,1.223,31.8],[36.71,35.535,1.291,1.223,35.3]],
    pasture:[[14.58,23.805,2.257,1.274,184,'wet'],[15.19,29.43,2.137,1.251,39],
      [21.213,27.6,2.378,1.319,48],[13.53,33.84,1.782,1.38,47],[29.9,38.72,1.718,1.531,68]]
  };
  function windfalls(m,id,h,o){
    const old=m.sway;
    m.sway=.001;
    for(const [cx,cy,rx,ry,k,kind] of trampled[id]||[]){
      if(o.snowy&&kind!=='bound')continue;
      const loose=kind==='bound',rut=kind==='rut',wet=kind==='wet';
      const base=wet?'#776745':o.snowy?'#8a764f':'#9d793c',pale=wet?'#a3a059':'#daba70';
      const n=loose?78:rut?11:34;
      for(let j=0;j<n;j++){
        // 一把破碎的麦秆随风落向下坡一侧。半埋在泥中的部分比露着的一侧暗。
        const a=j*2.396+rand(k,j)*.376,f=.219+.831*Math.sqrt(rand(k+j,23));
        const x=cx+rx*f*Math.cos(a),y=cy+ry*f*Math.sin(a);
        const b=rut?.172*rand(j,2):.26+.759*Math.sin(k*3.21+j)+rand(j,k)*1.274;
        const c=Math.cos(b),s=Math.sin(b),L=(.086+.227*rand(k+j,68))*(loose?1.32:wet?.717:1);
        const w=.011+.018*rand(j,k+4);
        const q=(u,v,z)=>{
          const X=x+c*L*u-s*w*v,Y=y+s*L*u+c*w*v;
          return [X,Y,h(X,Y)+z];
        };
        const mid=q(.376,-.077,.033),tint=mix(PP.g3.hex(base),PP.g3.hex(pale),rand(j,k));
        const l=q(.307,-1,.014),r=q(.459,1,.017),start=q(-.123,0,.008),end=q(1,-.272,.016);
        m.tri(start,l,mid,shade(tint,.782),M.leaf);
        m.tri(start,mid,r,tint,M.leaf);
        m.tri(mid,l,end,shade(tint,1.084),M.leaf);
        m.tri(mid,end,r,tint,M.leaf);
      }
    }
    m.sway=old;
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
  // 田园支路也生在主地形上。路宽由经过的人和脚印决定，不另外盖一道架空的土条。
  function trackGap(id,x,y){
    const ways=tracks[id];
    if(!ways||y<16||y>39||x<6||x>38)return Infinity;
    let best=Infinity;
    for(const path of ways){
      for(let j=1;j<path.length;j++){
        const a=path[j-1],b=path[j],u=b[0]-a[0],v=b[1]-a[1];
        const dx=x-a[0],dy=y-a[1],f=band((dx*u+dy*v)/(u*u+v*v));
        best=Math.min(best,(dx-f*u)**2+(dy-f*v)**2);
      }
    }
    return Math.sqrt(best);
  }
  function countryTrail(m,id,h,path,idx,o){
    const hoof=id==='pasture',snow=o.snowy,fall=o.season==='autumn';
    const width=hoof?.696:id==='garden'?.53:id==='orchard'?.432:.651;
    const old=m.sway;
    m.sway=.001;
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
        if(hoof&&k%2===1&&rand(key,21)>.189){
          const side=k%4===3?-1:1,d=angle+(.071+.127*rand(key,11))*side;
          const p=at(w*(.29+.23*rand(key,5))*side,.017);
          for(const s of [-1,1]){
            const [a,b]=radial(p,d+Math.PI/2,s*.048);
            const hoofPoint=(f,t,z)=>{
              const X=a+f*Math.cos(d)-s*t*Math.sin(d),Y=b+f*Math.sin(d)+s*t*Math.cos(d);
              return [X,Y,h(X,Y)+z];
            };
            const toe=hoofPoint(.097,-.009,.016),heel=hoofPoint(-.053,0,.017);
            const heel0=hoofPoint(-.037,-.031,.016),heel1=hoofPoint(-.038,.036,.025);
            const outside=hoofPoint(.048,.03,.024);
            const mud=snow?'#9caaaa':fall?'#876745':'#827157';
            m.tri(heel,heel0,heel1,mud,M.flat);
            m.quad(heel0,heel1,outside,toe,shade(mud,1.072),M.flat);
          }
        }else if(!snow&&rand(key,11)>.56){
          const a=at(w*(.59+.343*rand(key,14))*(k%2?-1:1),.019);
          if(id==='orchard'&&rand(key,3)>.413){
            const color=fall?'#c16c35':o.season==='spring'?'#dba694':'#aeb667';
            leaf(m,...a,2.41*key,.129,.047,.015,.041,color);
          }else{
            const q=radial(a,key,.067,.016),r=radial(a,key+1.25,.055,.007);
            const b=radial(a,key+.62,.084,.025);
            m.quad(a,q,b,r,k%3?'#8f805f':'#bda573',M.flat);
          }
        }
      }
    }
    m.sway=old;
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
  // 鸡把碎秸向两侧拨开，中央留出能兜住蛋的浅窝。短梗交叠，叶鞘沿着竹篓弯曲。
  function nestStraw(m,site,portion){
    const count=104,tones=['#c9964d','#e2b462','#f0cf8b','#e6bd74','#c58941','#f1d899'];
    // 细碎的谷壳先垫住凹下去的篓底，长茎搭在上面。边缘压进柳条内侧。
    const base=(i,r)=>{
      const t=i*Math.PI/12,d=r*(1+.035*Math.cos(5*t)+.024*Math.sin(7*t));
      return [d*Math.cos(t),.116+d*.811*Math.sin(t),1.716+.438*d*d+.008*Math.sin(11*t)*r];
    };
    for(let i=0;i<24;i++){
      if((i*13%24+.6)/24>portion*1.72)continue;
      const a=base(i,.28),b=base(i+1,.28),c=base(i,.554),d=base(i+1,.554);
      const col=['#b68042','#be8e4a','#b88547','#cb9851','#c1924b'][i%5];
      m.tri(base(0,0),a,b,shade(col,.937),M.flat);
      m.quad(a,c,d,b,col,M.flat);
      m.quad(c,[c[0],c[1],1.474],[d[0],d[1],1.474],d,shade(col,.682),M.flat);
    }
    for(let i=0;i<Math.floor(count*portion);i++){
      const key=site.pk*39+i,a=2.4*i+.487*rand(key,1),r=.526*Math.sqrt((i+.48)/count);
      const x=r*Math.cos(a),y=r*Math.sin(a);
      const axis=a+1.571+(.5-rand(key,2))*(2.514-2.8*r),cs=Math.cos(axis),sn=Math.sin(axis);
      const len=.094+.129*rand(key,3),width=.016+.021*rand(key,4);
      const lift=.057*rand(key,5),bend=.028+.034*rand(key,6);
      const strand=(u,v,z)=>{
        const offset=v*width+bend*u*u,px=x+cs*len*u-sn*offset,py=y+sn*len*u+cs*offset;
        return [px,.116+py*.811,1.723+.441*(px*px+py*py)+lift+z];
      };
      const A=strand(-1,-.41,-.082),B=strand(-.793,.48,-.041);
      const L=strand(.018,-1,.013),M0=strand(.132,.073,.038),R=strand(.031,1,.002);
      const tip=strand(1,.019,.059*rand(key,7)-.036);
      const col=tones[i%tones.length],shadow=shade(col,.741);
      m.tri(A,L,M0,col,M.flat);m.tri(A,M0,B,shadow,M.flat);
      m.tri(M0,R,B,shadow,M.flat);m.tri(L,tip,M0,shade(col,1.08),M.flat);
      m.tri(M0,tip,R,col,M.flat);
      if(i%4===0)m.tri(M0,strand(.463,-.67,.05),strand(1.119,-.83,.076),'#f1d085',M.flat);
    }
  }
  // 撒开的果壳向内弯，麦秸有切口。都按所在畦面、树根或窝沿的实际起伏铺开。
  // 只有操作结束才加入物产层，动作中依次落地的碎屑只画当前站点。
  function mulch(m,s,mat,portion=1) {
    if(!mat||portion<=0)return;
    const husk=mat==='coffeeHusk',row=s.kind==='plot',fruit=s.kind==='fruit',nest=s.kind==='nest';
    const col=husk?['#814f36','#985936','#bb7844','#c48a57']:['#b68a4d','#d1ab67','#c29755','#dfc182'];
    const n=nest?91:row?118:fruit?141:82,prev=m.pick;
    if(nest)nestStraw(m,s,portion);
    if(fruit)m.pk(0); // 树冠以下的护土散料和落叶一样，留出眼位拾取。
    for(let i=0;i<n&&i<Math.floor(n*portion);i++) {
      const k=s.pk*71+i,a=TAU*rand(k,3),t=rand(k,7),b=rand(k,8);
      let x,y,z,dir=a;
      if(row){
        x=(b-.5)*4.092;
        const v=(t-.5)*.88;
        y=(i%2?1:-1)*(.522+v);
        z=.536-.18*(v*1.916)**2-.123*(x/2.269)**12;
        dir=1.32*Math.sin(a)+(i&1)*Math.PI;
      }else{
        const r=nest?.465+.229*t:fruit?.716+.722*t:.488+.594*t;
        x=r*Math.cos(a);y=(nest?.083:0)+r*Math.sin(a)*(nest?.852:1);
        z=nest?1.651+.243*b:fruit?.079+.044*b:.361-.35*Math.max(0,r-.755);
        dir+=1.54+(b-.5)*1.637;
      }
      const p=[x,y,z+.013+.019*rand(k,1)];
      const tip=radial(p,dir,husk?.075+.074*rand(i,0):.148+.222*rand(k,5),.017+b*.047);
      const side=husk?.037+.015*rand(i,5):.019;
      const mid=mix(p,tip,.528),a1=radial(mid,dir+1.57,side,husk?.039:.015);
      const a2=radial(mid,dir-1.57,side,husk?.074:.026);
      m.tri(p,a1,tip,col[i%4],M.flat);
      m.tri(p,tip,a2,col[(i+1)%4],M.flat);
    }
    m.pk(prev);
  }
  function settleMulch(m,s,o){
    const job=o.work;
    if(job?.pk!==s.pk||!['layHusk','layStraw','lineNest'].includes(job.verb))return;
    const t=((o.progress||0)-(job.verb==='lineNest'?.535:.61))/(job.verb==='lineNest'?.255:.296);
    mulch(m,s,job.verb==='layHusk'?'coffeeHusk':'fieldMulch',Math.min(1,t));
  }
  // 一小把捆紧的穗子在垄头，割完主茎才露出扎好的麦秸。冬天只从棚下的木排取存粮。
  function sheaves(site,winter,straw){
    if(straw)return [[.068,.109,(winter?.50:.321)+.596]];
    if(winter)return [[-.493,.052,1.025],[.513,.037,1.025]];
    return [[.336,2.145,2.181],[-.336,-2.135,2.164],[-1.634,.267,2.176],[1.631,-.192,2.166]];
  }
  // 收秸时切口会来到眼前。每两根空心细秆有不同的斜茬与内壁暗线，仍从原扎口向上散开。
  function cutStraw(m,b,d,t,col,key){
    for(const sg of [-1,1]){
      const r=.0057+.00133*rand(key,12+sg);
      const angle=t+sg*1.547,shear=t+.673*sg;
      const a=radial(b,angle,.0067);
      const z=radial(mix(b,d,sg===1?1:.673+.251*rand(key,33)),angle,.0071);
      const cut=(k)=>{
        const u=TAU*k/6;
        const bevel=.019*Math.cos(u+shear)+.007*(rand(key+sg,k)-.5);
        const p=radial(z,u,r,bevel);
        return [radial(a,u,r*1.125),p,radial(z,u,r*.631,bevel-.003)];
      };
      const tint=shade(col,(sg===1?1.027:.846)+rand(key,4)*.154);
      let prev=cut(0);
      const inner=[z[0],z[1],z[2]-.038];
      for(let k=1;k<=6;k++){
        const row=cut(k%6);
        m.quad(prev[0],row[0],row[1],prev[1],shade(tint,.886+.135*Math.sin(k+key)),M.leaf);
        m.quad(prev[1],row[1],row[2],prev[2],k%2?'#e4be76':'#f0d996',M.leaf);
        m.tri(prev[2],row[2],inner,k<3?'#81542d':'#ac7438',M.leaf);
        prev=row;
      }
      if(sg>0&&key%3!==0){
        const tip=radial(z,t+.34,.021+.019*rand(key,6),.031+.031*rand(key,55));
        m.tri(radial(z,t,.005,-.025),radial(z,t+.51,.006,.003),tip,'#e1bc76',M.leaf);
      }
    }
  }
  function sheaf(m,p,k,straw,green=false){
    const [x,y,z]=p;
    const band=green?'#778b3c':'#876039',shine=green?'#a2ae53':'#c48d51';
    // 先绘接触秸秆的扎口，夹片靠这两圈交错的细绳支承。
    shell(m,x,y,[[z-.064,.102,band],[z-.038,.128,shine],[z-.011,.132,band],[z+.009,.131,shine],
      [z+.023,.129,band],[z+.037,.134,shine],[z+.067,.099]],12);
    for(let i=0;i<(green?17:13);i++){
      const t=k*.391+i*2.4,r=.088*Math.sqrt((i+.4)/13);
      const v=rand(k,i+3),h=(straw?.467:green?.59:.708)*(.641+.392*v);
      const a=radial(p,t+.091,r*1.21,-.562-.034*rand(k+11,i)),b=radial(p,t,r*.824,.017);
      const d=radial(p,t+.228,r*1.19,h);
      const c=shade(green?'#638342':'#c29a4d',.812+.439*rand(k+41,i));
      if(straw){
        beam(m,a,b,.015,c,.014,M.leaf,5);
        cutStraw(m,b,d,t,c,k*17+i);
      }else{
        beam(m,a,b,.021,c,.018,M.leaf,4);
        beam(m,b,d,.016,c,.014,M.leaf,4);
      }
      if(green){
        leaf(m,...mix(b,d,.526),t,.047+.043*v,.041,h*.613,.086,c,'#acc260');
      }else if(!straw){
        // 麦芒指向穗轴顶端，保留压扁的谷壳轮廓。
        for(let j=0;j<5;j++){
          const o=t+(j%2)*Math.PI,u=radial(d,t,.007,j*.05-.067);
          const l=radial(u,o-.767,.034,.067),r=radial(u,o+.698,.043,.058),q=radial(u,o,.042,.119);
          m.tri(u,r,l,c,M.leaf);m.tri(l,r,q,'#ebc981',M.leaf);
          m.tri(l,q,radial(u,o,.067,.203+.116*v),'#e7cc8e',M.leaf);
        }
      }else if(i%2)beam(m,mix(b,d,.725),radial(d,t,.071,.027),.012,'#d9b373',.003,M.leaf,3);
    }
  }
  function sheafLoad(site,state,q,winter){
    const feed=site.kind==='trough',straw=!!state?.stubble;
    const positions=feed?[[.017,-.035,3.376]]:sheaves(site,winter,straw);
    const distance=p=>Math.hypot(site.u+p[0]-q.u,site.v+p[1]-q.v);
    const point=positions.reduce((a,b)=>distance(a)<distance(b)?a:b),slot=positions.indexOf(point);
    const plant=pickedMesh(point,m=>sheaf(m,point,site.pk+slot,straw,feed));
    plant.collar=plant.M.indexOf(M.leaf);
    return {feed,straw,slot,spots:[point],radius:.134,bodies:[plant]};
  }
  // 麦田有垄、沟和压低的收割茬。谷粒和叶片共用风场，收割后不再摇晃。
  function furrow(m,x,y,a,b,z,h,col){
    const across=a>b,long=Math.max(a,b),short=Math.min(a,b);
    if(short>1){
      // 下层是被车辙压过的棕色土，垄与垄之间留出松土的暗沟。
      const pt=(u,v,d=0)=>[x+u*a,y+v*b,z+h*d];
      const ring=[[-.862,-1],[.875,-1],[1,-.874],[1,.821],[.866,1],[-.893,1],[-1,.847],[-1,-.904]];
      for(let i=0;i<ring.length;i++){
        const u=ring[i],v=ring[(i+1)%ring.length],p=pt(...u,.914),q=pt(...v,.914);
        m.quad(pt(...u),pt(...v),q,p,shade(col,.818),M.soil);
        m.tri(p,q,pt(0,0,.927),col,M.soil);
      }
      return;
    }
    const A=across?16:18,B=6;
    let last;
    for(let j=0;j<=A;j++){
      const f=j*2/A-1,s=j+a+x*17+y*11;
      const section=[];
      for(let k=0;k<=B;k++){
        const t=k*2/B-1,d=Math.abs(t),no=rand(s,k)-.5;
        const u=f*long*(1-.037*d*d),v=t*short*(.983+.088*no-.171*f**8);
        const e=Math.max(0,1-.799*d*d-.921*f**12);
        const dz=z+h*(.131+.865*e+.059*no);
        const nx=across?f**7*.094:t*.447,ny=across?t*.447:f**7*.094;
        const pt=[x+(across?u:v),y+(across?v:u),dz];
        const norm=unit(nx+no*.078,ny+no*.101,1);
        section.push({p:pt,n:norm,c:shade(col,.787+.229*e+.123*no)});
      }
      if(last)for(let i=0;i<B;i++){
        const p=last[i],q=section[i],r=section[i+1],s=last[i+1];
        if(across){
          face(m,p,q,s,M.soil);face(m,s,q,r,M.soil);
        }else{
          face(m,p,s,q,M.soil);face(m,s,r,q,M.soil);
        }
      }
      last=section;
    }
  }
  fixtures.wheat=(m,site,_,o={})=>{
    const winter=o.season==='winter';
    // 向外放坡的垄脚按田边草色收住。轮廓在尺许尺度上变化，不逐顶点抖动。
    const powder=!!o.snowy,raised=powder?'#bfbbb2':winter?'#785e49':'#795138';
    const center={p:[0,0,.108],n:[0,0,1],c:shade(raised,1)};
    let start,last;
    for(let j=0;j<=86;j++){
      const i=j%86,t=i*TAU/86,cs=Math.cos(t),sn=Math.sin(t),w=1/Math.pow(cs**10+sn**10,.1);
      const k=site.i*.817,v=.5+.294*Math.sin(t*7+k)+.152*Math.sin(t*13+2*k)+.051*rand(i,site.i);
      const edge=shade(powder?'#c9ccc5':winter?'#917258':'#987451',.796+.392*v+.107*rand(site.i,31+i));
      const ring=(r,z,e,s)=>({p:[2.553*cs*w*r,2.717*sn*w*r,z],
        n:unit(cs*s,sn*s,1),c:mix(center.c,edge,e)});
      const row=(i||!start)?[ring(.882,.103,.177,.027),ring(.911+.054*v,.069+.029*v,.563,.174),
        ring(.962+.082*v,.017+.009*v,.866,.09),ring(.986+.083*v,-.061,.982,.036)]:start;
      if(!start)start=row;
      if(last){
        face(m,center,last[0],row[0],M.soil);
        for(let k=0;k<3;k++){
          const mat=k===2&&powder?M.snow:M.soil;
          face(m,last[k],last[k+1],row[k+1],mat);
          face(m,last[k],row[k+1],row[k],mat);
        }
      }
      last=row;
    }
    for(let i=-3;i<=3;i++){
      const x=i*.658;
      const pale=powder;
      furrow(m,x,0,.331,2.561,.028,.264,shade(pale?'#bcbdb8':winter?'#826957':'#835c40',.923+.138*rand(i,site.i)));
      for(let j=0;j<13;j++){
        const s=site.i*81+13*i+j,d=rand(s,7);
        const y=(j-6)*.389+.062*Math.sin(i+j*12.619),side=j%2?1:-1;
        if(d<.53){
          const p=[x+side*.221,y,.176];
          m.tri(radial(p,s,.007,-.121),radial(p,s+.132,.142,.036),radial(p,s+.276,.217,.028),pale?'#d6dbdb':d<.3?'#96714d':'#b2976f',pale?M.snow:M.soil);
        }else{
          const p=[x+d*.126,y,.258];
          for(let n=0;n<5;n++){
            const r=.067+.049*rand(s,n),a=TAU*n/5;
            m.tri(radial(p,a,r,-.119),radial(p,a+TAU/5,r,-.127),radial(p,a,.026,.079),pale?d<.81?'#aaacac':'#d9dcdb':d<.81?'#614736':'#936b45',pale?M.snow:M.soil);
          }
        }
      }
    }
  };
  // 路肩细叶先贴秆向上，再向开阔处展平。两边共用弯曲的中肋，
  // 梢部顺重力垂下，只有下层叶尖出现麦黄。露土处留出短小的基生叶。
  function wildBlade(m,p,a,len,w,rise,arch,base,lite,twist){
    const c=Math.cos(a),s=Math.sin(a),n=6;
    const at=(t,k)=>{
      const f=Math.sin(Math.PI*t),v=.026+.923*Math.pow(Math.max(.001,Math.sin(Math.PI*(.112+.885*t))),.892);
      const d=len*t*(.53+.47*t),shift=twist*t*t*.069+w*v*k;
      const u=rise*(1.72*t-.72*t*t)+arch*f*(1.19-.41*t);
      const slope=(rise*(1.72-1.44*t)+arch*((1.19-.41*t)*Math.PI*Math.cos(t*Math.PI)-.41*f))/(Z*len*(.53+.94*t));
      const turn=.379*twist*t+.109*k;
      const P=[p[0]+c*d-s*shift,p[1]+s*d+c*shift,p[2]+u+.64*w*k*t*twist];
      return {p:P,n:unit(-c*slope-s*turn,-s*slope+c*turn,1),
        c:shade(mix(base,lite,.117+.804*t),.926+.066*k+.067*f)};
    };
    let L=at(0,-1),R=at(0,1);
    for(let i=1;i<=n;i++){
      const l=at(i/n,-1),r=at(i/n,1);
      face(m,L,l,R,M.leaf);face(m,R,l,r,M.leaf);L=l;R=r;
    }
  }
  function grain(m, x, y, z, ht, seed, stage, rice = false, wild = 0) {
    const phase = seed * 2.4;
    const c = Math.cos(phase), s = Math.sin(phase), lean = (.128 + .17 * rand(seed, 1)) * ht / 3.4;
    const p = (f, r, d) => [x + c * f * lean - s * r, y + s * f * lean + c * r, z + ht * f + d];
    const ripe=stage===3,v=.917+.157*rand(seed,682);
    const stem=shade(wild?ripe?'#8f864d':'#557143':stage===0?'#906e4b':ripe?rice?'#b29847':'#b08951':'#6c9050',v);
    const leafCol=shade(wild?ripe?'#baa061':'#92a35f':ripe?'#d1ac68':'#96af68',v),g=stage===0?.024:wild?.0098:.016;
    beam(m, [x, y, z], p(1, 0, 0), g, stem, g, M.leaf, 3);
    if (stage === 0) return;
    if(wild){
      const old=shade(ripe?'#796d3c':'#536a3f',v),green=shade(ripe?'#97894e':'#809556',v);
      for(let j=0;j<3;j++){
        const beta=phase+2.897*j+.356*rand(seed,17+j);
        const zf=.091+.197*j,t=.921+.147*rand(seed,84+j);
        wildBlade(m,p(zf,0,0),beta,(.421-.052*j)*t,.022+.006*t,ht*(.047+.161*j),
          ht*(.295-.045*j),old,j===0?leafCol:green,(rand(seed,53+j)-.5)*1.45);
      }
    }else for (const side of [-1, 1]) {
      const f = side < 0 ? .52 : .26;
      leaf(m, ...p(f, 0, 0), phase+side*1.24,.289+.104*rand(seed,7),rice?.053:.032,
        ht*.238,.257+.36*rand(seed,31+side),stem,leafCol);
    }
    if (stage < 2) return;
    const top = p(1, 0, 0), crop = ripe ? (rice?'#edce88':shade('#e7c57b',v)):'#b1c16b';
    const scale=wild||1;
    const offset=rice?.383:(.082+rand(seed,7)*.148)*scale;
    const pt=(f,d,w=0)=>[top[0]+c*(f*offset+w*scale)-s*d*scale,top[1]+s*(f*offset+w*scale)+c*d*scale,
      top[2]+f*(rice?.79-f*1.181:.734*scale)];
    // 交错的小穗绕着穗轴长，外稃的尖端继续长出细芒。水稻穗梗更重，末段下弯。
    if(rice){
      // 稻粒沿弯曲的穗梗分生，弧线按小穗的实际着生点分段。
      for(let j=0;j<8;j++)beam(m,pt(.103*j,0),pt(.103*(j+1),0),.013-.0007*j,leafCol,.0123-.0007*j,M.leaf,3);
    }else beam(m,top,pt(.979,0),.012,leafCol,.0067,M.leaf,3);
    for(let i=0;i<(rice?8:wild?7:10);i++){
      const side=i%2?-1:1,f=i*(rice?.103:wild?.136:.092),w=1.095-(wild?.061:.043)*i;
      const u=(rice?.052:.038)*side*w,width=(rice?.03:.034)*w;
      const twist=(rand(seed+i,37)-.5)*(rice?.063:.047),base=pt(f,0),tip=pt(f+.289,u*1.262,twist*.921);
      const sides=rice?6:wild?3:4;
      const hull=Array.from({length:sides},(_,k)=>{
        const t=k*TAU/sides;
        return pt(f+.141+.013*Math.cos(t),u+side*width*Math.sin(t),twist+width*Math.cos(t));
      });
      const hue=shade(crop,.92+.134*rand(i,seed));
      const axis=(P,w,t)=>({p:P,n:unit(c*t-s*w,s*t+c*w,.326),c:hue});
      const vertex=k=>axis(hull[k%sides],side*Math.sin(k*TAU/sides),Math.cos(k*TAU/sides));
      const v={...axis(base,0,0),c:stem},t={...axis(tip,0,0),c:crop};
      for(let k=0;k<sides;k++){
        const a=vertex(k),b=vertex(k+1);
        face(m,v,a,b,M.leaf);
        face(m,t,b,a,M.leaf);
      }
      if(!rice){
        const end=pt(f+.568+.327*rand(i+7,seed),u*(2.61+.543*rand(seed,i+3)),twist*1.73+.016);
        const gold=mix(hue,PP.g3.hex('#f7e2b2'),ripe?.415:.121);
        if(!wild||i%3!==1)m.tri(hull[1],hull[0],end,gold,M.leaf);
      }
    }
    if(!rice)m.tri(pt(.793,-.024),pt(.791,.024),pt(1.254,.016),crop,M.leaf);
  }
  // 过冬的麦田露着根茬。粮仓沿收获节拍送两小捆到田头，预留种粮，地里不在雪天一夜抽穗。
  function winterWheat(m,site,st,straw,snow){
    m.sway=0;
    for(let i=-3;i<=3;i++)for(let j=0;j<13;j++){
      const seed=site.i*963+i*39+j,x=i*.658+(rand(seed,2)-.5)*.211,y=(j-6)*.386+.122*rand(seed,6);
      if(Math.abs(x)<1.49&&Math.abs(y)<.719)continue;
      const b=[x,y,.147],s=rand(seed,15);
      // 雪盖下是镰刀割过的一簇簇断秆。外圈倒向低洼，露出淡色纤维和几片卷叶，留出压平的空处。
      if(s<.158)continue;
      for(let k=0;k<2+(s>.659);k++){
        const a=seed*.531+k*2.39,height=.196+.315*rand(seed,k);
        const p=radial(b,a,.034),lean=.063+rand(seed,k+8)*.067;
        const tip=radial(b,a,lean,height);
        const colour=shade(k?'#ba955c':'#967249',.794+.317*s);
        beam(m,p,tip,.019,colour,.014,M.leaf,3);
        if(k===0){
          const cut=radial(tip,a,.022,.038);
          beam(m,tip,cut,.016,'#dcc390',.008,M.flat,3);
          const mid=mix(p,tip,.656),edge=radial(mid,a,.133,.133);
          m.quad(mid,radial(mid,a+.763,.031),radial(edge,a+.443,.032),edge,colour,M.leaf);
          m.tri(edge,radial(edge,a+.443,.032),radial(edge,a,.102,-.046),'#cba571',M.leaf);
        }
      }
      if(st>0&&s<=.12+.146*st){
        m.sway=.163;
        for(let k=0;k<2;k++)leaf(m,...b,seed+2.39*k,.113+.083*s,.024,.212+.084*st,.126,'#647457','#a2ac71');
        m.sway=0;
      }
    }
    // 田头的小柳编席只有压过的半边留着一层碎雪。每束的切口压在本身的草圈里，捆秸时改用中间的厚垫。
    const rails='#745039',slat='#ad8252',cedar='#634636',h=.407;
    for(const k of [-1,1]){
      beam(m,[-1.293,k*.383,.284],[1.302,k*.391,.284],.081,cedar,.077,M.plank,6);
      beam(m,[1.126*k,-.543,.399],[1.126*k,.526,.399],.029,rails,.029,M.plank,5);
    }
    for(let r=-10;r<=10;r++){
      const tint=shade(slat,.836+.314*rand(r,site.i)),x=r*.118;
      const d=.504+.047*rand(r+88,site.i)-.127*(r/10)**8;
      beam(m,[x,-d,h-.037],[x+.014,d+.011,h-.037],.0575,tint,.059,M.plank,5);
      if(snow&&r%2===0&&r<8){
        const dusty=rand(r,site.i+24)>.312;
        const a=[x,-d+.051,h+.048],b=[x+.143,-d+.083,h+.058];
        m.tri(a,b,[x+.121,-d+.239,h+.009],dusty?'#d4dbe5':'#bea579',dusty?M.snow:M.flat);
      }
    }
    for(const side of [-1,1]){
      const y=side*.369;
      beam(m,[-1.197,y,h+.026],[1.231,y,h+.026],.021,rails,.019,M.bark,5);
      for(let j=-5;j<=5;j++){
        const x=.226*j;
        beam(m,[x-.038,y-.041,h+.036],[x+.041,y+.048,h+.039],.012,'#e1bc7b',.013,M.bark,4);
      }
      for(const x of [-1.116,1.116]){
        m.ball(x,y,h+.043,.046,.071,'#bc9053',M.flat,3,5);
        const a=[x,y,.348],b=[x+.042,y+.218*side,.136];
        beam(m,a,b,.024,rails,.019,M.bark,4);
        if(snow)m.ball(x,y+side*.157,.244,.168,.138,'#d0d9e1',M.snow,3,7);
      }
    }
    for(const [x,y,z] of sheaves(site,true,straw)){
      const top=z-.561;
      shell(m,x,y,[[h-.017,.184,'#65432c'],[top-.016,.158,'#896241'],[top,.137]],9);
      for(let j=0;j<6;j++){
        const a=site.i+j*1.041+rand(j,33)*.36;
        beam(m,radial([x,y,top],a,.124),radial([x,y,h+.007],a+.36,.204+.063*rand(site.i,j)),
          .013,j%3?'#b69056':'#d5b67d',.007,M.bark,3);
      }
    }
  }
  harvest.wheat = (m, site, state,o) => {
    const winter=o.season==='winter',st=state?.stage??0;
    const straw=!!state?.stubble;
    // 抓起的穗子单独离开，邻行与麦茬都等结算才变。松开按键不触发第二次收割。
    if(straw||st===3){
      for(const [j,p] of sheaves(site,winter,straw).entries()){
        if(!(o.taken&&(!o.work?.gather||o.work.gather.slot===j)))sheaf(m,p,site.pk+j,straw);
        if(!winter&&!straw){
          for(let i=0;i<8;i++){
            const a=2.398*i,low=radial([p[0],p[1],.131],a,.113),knot=radial(p,a,.083,-.571);
            beam(m,low,knot,.018,'#bb9656',.016,M.leaf,3);
          }
        }
      }
    }
    if(winter)return winterWheat(m,site,st,straw,o.snowy);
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
        const a=seed*2.4, c=Math.cos(a), s=Math.sin(a), stem=st===3?'#b38a56':'#608755';
        const u=x+c*.177, v=y+s*.187, z=.15+ht*.726;
        const base=[x,y,.179],tip=[u,v,z+.128];
        beam(m,base,tip,.014,stem,.009,M.leaf,3);
        leaf(m,x,y,.216,a+.526,.291,.035,ht*.56,.312,stem,st===3?'#dab571':'#a0b876');
        if(st>=2&&seed%4){
          const light=st===3?'#e7be78':'#abb968';
          const w=(r,f,k)=>[u+f*c-r*s,v+f*s+r*c,z+.127+k],J=w(0,.174,.788);
          const l=w(-.049,.076,.296),h=w(.054,.061,.322),b=w(0,.114,.316);
          m.tri(tip,l,b,stem,M.leaf);m.tri(tip,b,h,light,M.leaf);
          m.tri(l,J,b,light,M.leaf);m.tri(h,b,J,light,M.leaf);
          for(let k=0;k<4;k++){
            const n=(k%2?1:-1),t=.237+k*.097;
            m.tri(w(0,t*.21,t),w(.044*n,t*.218,t+.115),w(.09*n,t*.21+.095,t+.45),light,M.leaf);
          }
        }
      }
    }
  };

  // 磨坊侧石磨原有两层石盘，叠上木枋、料斗和出料槽，入口正中留空。
  // 磨坊里的一对磨石由建筑生成。下盘与出粉槽固定，磨齿和摇柄随实际工作进度转动。
  // 果园的手压榨汁机。横杆、压盘与玩家掌心共用同一个支点，不靠单独的计时条完成榨汁。
  const crush=t=>{
    const u=band((t-.147)/.706);
    const arc=x=>.5-.5*Math.cos(Math.PI*band(x));
    return arc((u-.102)/.304)*(1-arc((u-.423)/.231))*.739+
      arc((u-.569)/.206)*(1-arc((u-.787)/.204));
  };
  // 圆把手截面按世界尺度画。若把水平格长直接当成高度，手指贴住的横杆就会压成扁片。
  function leverRod(m,a,b,r,color,end=r,mat=M.metal,n=8,cap=false){
    const x=b[0]-a[0],y=b[1]-a[1],z=(b[2]-a[2])/Z;
    const d=Math.hypot(x,y),length=Math.hypot(d,z),u=d>1e-10?x/d:1,v=d>1e-10?y/d:0;
    if(!length)return;
    const radial=t=>{
      const c=Math.cos(t),s=Math.sin(t);
      return [-v*c-u*z*s/length,u*c-v*z*s/length,Z*d*s/length];
    };
    const at=(p,q,r)=>[p[0]+q[0]*r,p[1]+q[1]*r,p[2]+q[2]*r];
    const first=radial(0);
    let A=at(a,first,r),B=at(b,first,end);
    for(let j=1;j<=n;j++){
      const p=j===n?first:radial(TAU*j/n),C=at(a,p,r),D=at(b,p,end);
      m.quad(A,C,D,B,color,mat);
      if(cap){m.tri(a,C,A,color,mat);m.tri(b,B,D,color,mat);}
      A=C;B=D;
    }
  }
  function pressLever(t,r){
    const a=.037-.313*crush(t);
    // 枢轴偏右，接汁槽靠左，向下压时前臂不会横穿果汁和杯口。
    return [-.744+r*Math.cos(a)*.96,.122-r*.28,5.352+r*.96*Math.sin(a)*Z];
  }
  const pressRest=Object.freeze([1.314,.478,3.414]);
  const pumpRest=Object.freeze([-1.175,.703,3.407]);
  function leverStand(s){
    if(s?.kind==='pump')return {u:s.u-1.53,v:s.v+1.198,yaw:-Math.PI/2,h:3.56,reach:.53};
    if(s?.kind==='press')return {u:s.u+1.792,v:s.v+.033,yaw:Math.PI,h:3.61,reach:.55};
    return null;
  }
  // 转臂上的销钉在横向长孔里滑动。右手所握的木杆由导套约束，只会上下移动。
  const pressPin=t=>pressLever(t,.91);
  const pressGrip=t=>[1.316,-.273,pressPin(t)[2]-1.833];
  function leverView(s){
    if(s?.kind==='pump')return {aim:gaugePoint(0,0),top:[pumpGrip(0),pumpRest]};
    if(s?.kind==='press')return {aim:[.448,.033,3.48],top:[pressRest,pressGrip(0)]};
    return null;
  }
  function uprightGrip(m,p,lo,hi){
    const [x,y,z]=p;
    m.cyl(x,y,lo,z-.391,.034,.035,IRON,M.metal,7);
    m.cyl(x,y,z+.391,hi,.038,.038,IRON,M.metal,7);
    m.cyl(x,y,z-.398,z+.398,.043,.043,HONEY,M.plank,9);
    for(const side of [-1,1]){
      const h=z+.416*side;
      m.cyl(x,y,h-.035,h+.035,.054,.054,COPPER,M.metal,8);
    }
  }
  fixtures.press=m=>{
    const hull='#694538',oak='#a06a42',metal='#543e3a',bronze='#b27a4a';
    const iron=(a,b,r,c=metal,n=6)=>beam(m,a,b,r,c,r,M.metal,n);
    for(const j of [-1,1]){
      const y=.821*j;
      m.box(-.913,y-.112,.093,.742,y+.113,.542,hull,M.plank);
      m.box(-.861,y-.108,.312,-.634,y+.101,6.129,oak,M.plank);
      m.box(.352,y-.081,.51,.536,y+.08,2.457,hull,M.plank);
      for(const z of [.668,1.926,4.833,5.636]){
        m.box(-.87,y-.114,z,-.62,y+.117,z+.107,metal,M.metal);
        m.ball(-.624,y,z+.052,.033,.069,bronze,M.metal,6,4);
      }
      beam(m,[.426,y,1.93],[-.742,y,4.662],.061,hull,.085,M.plank,5);
    }
    m.box(-.876,-1.039,2.166,.604,1.018,2.439,hull);
    m.box(-.864,-1.041,5.896,-.641,1.041,6.224,oak);
    m.box(-.847,-.814,5.137,-.632,.021,5.534,hull);
    m.box(-.847,.22,5.137,-.632,.819,5.534,hull);
    iron([-.744,-1.011,5.352],[-.744,1.001,5.352],.059,bronze,8);
    for(let j=0;j<19;j++){
      const a=j*TAU/19;
      const P=(t,r,z)=>[r*Math.cos(a+t)-.058,r*Math.sin(a+t),z];
      const c=shade(oak,.873+.218*rand(j,18));
      const p=P(0,.586,2.46),q=P(.291,.586,2.46),X=P(0,.561,4.224),Y=P(.291,.561,4.224);
      m.quad(p,q,Y,X,c,M.plank);
      m.quad(p,X,P(0,.517,4.225),P(0,.514,2.465),hull,M.plank);
      m.quad(X,Y,P(.29,.517,4.225),P(0,.517,4.225),'#bd9668',M.plank);
      for(const z of [2.764,3.832]){
        const r=z>3?.579:.595;
        m.quad(P(0,r,z),P(TAU/19,r,z),P(TAU/19,r,z+.164),P(0,r,z+.164),metal,M.metal);
        if(j%2===0)m.ball(...P(.132,r,z+.084),.021,.059,bronze,M.metal,6,3);
      }
    }
    m.cyl(-.058,0,2.398,2.586,.647,.626,bronze,M.metal,18);
    m.cyl(-.058,0,2.564,3.173,.533,.524,'#512d28',M.plank,16);
    // 木槽刻出两道凸边，接汁杯放在下层伸出的托板上。
    for(const y of [.201,.428]){
      beam(m,[.336,y,2.624],[.923,y,2.367],.048,bronze,.041,M.metal,5);
    }
    m.quad([.352,.168,2.56],[.952,.168,2.291],[.952,.442,2.291],[.352,.442,2.56],bronze,M.metal);
    m.box(.309,-.164,.65,1.394,.782,.883,oak);
    for(const y of [-.111,.635])beam(m,[.303,y,.266],[1.01,y,.716],.05,hull,.074);
    const jug=[[.876,.162,'#A35136',M.plaster],[.982,.208,'#ce9153',M.plaster],
      [1.666,.257,'#e5c493',M.plaster],[1.749,.268,bronze,M.metal],
      [1.821,.238,'#b68351',M.plaster],[1.738,.213,'#785338',M.plaster],[.999,.126]];
    for(let j=1;j<jug.length;j++){
      const [z,r,c,mt]=jug[j-1],[Z,R]=jug[j];
      m.cyl(.981,.31,z,Z,r,R,c,mt,14,false);
    }
    m.cyl(.981,.31,.973,1.006,.131,.127,'#774432',M.plaster,13);
    for(let j=0;j<6;j++){
      const p=t=>[.978+.101*Math.sin(t),.523+.185*Math.sin(t),1.402+.302*Math.cos(t)];
      iron(p(j*Math.PI/6),p((j+1)*Math.PI/6),.027,bronze,4);
    }
    // 带底座的回程导套和左手扶杆，落在汁槽的两侧。接汁壶原位可见。
    m.box(.31,-.844,.65,1.394,-.161,.883,oak,M.plank);
    beam(m,[.33,-.781,.393],[1.281,-.709,.748],.05,hull,.074);
    const post=[1.174,.701],side=[1.316,-.694];
    for(const [x,y] of [side,post]){
      const top=x===post[0]?1.987:2.662;
      m.cyl(x,y,.882,1.057,.091,.078,metal,M.metal,8);
      m.cyl(x,y,1.054,top,.067,.068,hull,M.plank,8);
      for(const h of [1.065,top-.15,top])m.cyl(x,y,h-.04,h+.043,.066,.077,bronze,M.metal,8);
    }
    iron([...post,1.982],[pressRest[0],pressRest[1],2.713],.048);
    uprightGrip(m,pressRest,2.664,3.894);
    beam(m,[.536,.712,2.267],[pressRest[0],pressRest[1],2.572],.037,metal,.042,M.metal,6);
  };
  motion.press=(m,site,state,o)=>{
    const active=o.work?.verb==='press'&&o.work.pk===site.pk;
    const t=active?band(o.progress||0):0;
    const L=pressLever(t,0),H=pressLever(t,.689),pin=pressPin(t),Z0=H[2]-1.361;
    const [x,y,z]=pressGrip(t),h=pin[2],side=-.694;
    leverRod(m,L,pressLever(t,1.034),.083,NUT,.073,M.plank,7);
    for(const r of [.16,.962])leverRod(m,pressLever(t,r),pressLever(t,r+.052),.089,COPPER,.088,M.metal,7);
    // 销轴从木臂穿入滑扣。销头在外侧压住扣边，轴心始终留在长孔内。
    leverRod(m,pin,[pin[0],side-.078,h],.043,IRON,.043,M.metal,7);
    leverRod(m,[pin[0],side-.058,h],[pin[0],side-.097,h],.066,COPPER,.061,M.metal,8,true);
    for(const q of [-1,1]){
      const H=h+q*.147;
      m.box(-.011,side-.045,H-.037,.221,side+.045,H+.037,IRON,M.metal);
      const a=.106+q*.099;
      m.box(a-.019,side-.045,h-.112,a+.019,side+.045,h+.112,IRON,M.metal);
    }
    m.box(.217,side-.051,h-.122,x+.033,side+.051,h+.122,OAK,M.plank);
    for(const a of [.249,1.245])m.box(a-.021,side-.058,h-.136,a+.02,side+.058,h+.136,COPPER,M.metal);
    // 滑杆在最高点仍插在套筒中，最低点不触台板。掌心留给光滑的黄杨木。
    m.cyl(x,side,z-1.803,h,.039,.039,IRON,M.metal,7);
    leverRod(m,[x,side,z],[x,y-.17,z],.031,IRON,.031,M.metal,7);
    leverRod(m,[x,y-.176,z],[x,y+.176,z],.044,HONEY,.044,M.plank,12);
    for(const d of [-.189,.189])leverRod(m,[x,y+d-.014,z],[x,y+d+.014,z],.053,COPPER,.053,M.metal,8,true);
    m.cyl(-.057,0,Z0-.22,Z0+.044,.496,.477,'#805032',M.plank,12);
    m.cyl(-.057,0,Z0-.098,Z0+.025,.497,.496,'#624a40',M.metal,12);
    beam(m,[-.057,0,Z0],H,.071,IRON,.073,M.metal,6);
    m.ball(...H,.119,.248,COPPER,M.metal,7,4);
    if(!active)return;
    const f=band((t-.235)*1.593),c='#e7a448';
    const flow=band((t-.234)*17)*band((.906-t)*14)*(.68+.32*crush(t));
    const top=1.035+f*.589;
    if(flow>.005){
      const r=.031*flow;
      m.quad([.406,.23,2.603],[.952,.26,2.317],[.951,.332,2.312],[.406,.388,2.6],c,M.flat);
      beam(m,[.952,.303,2.343],[.979,.313,top],r,c,r*.73,M.flat,5);
      beam(m,[.971,.287,2.343],[.991,.302,top],r*.28,'#fff0b3',r*.17,M.flat,3);
      for(let j=0;j<5;j++){
        const a=2.4*j+t*4.33;
        m.ball(.979+.107*Math.cos(a),.313+.091*Math.sin(a),top+.048+.061*Math.sin(a),.024*flow,.059*flow,CREAM,M.flat,5,3);
      }
    }
    if(f>0)m.cyl(.981,.31,1.03,top,.137,.14+.067*f,c,M.flat,12);
  };
  // 侧摇磨。两轮等径，一周皮带带动上磨盘一周，受力点保留在台边。
  // 所有尺寸相对磨心，握柄高度按真实基座计算。桌面的影子和双手用同一转角。
  const millHub=[1.525,-.345,3.90],millRest=[1.49,.382,3.985];
  const millSeat=2.15,millRadius=.15;
  const stoneSite=plots.farm.find(s=>s.kind==='mill');
  // 机位在半格寻路点之外。退到磨盘东侧让出转身空间，再接室内通道。
  function millExit([x,y],[u,v]){
    const seat=stoneSite.u+millSeat;
    if(x<seat-.019||x>seat+.468||Math.abs(y-stoneSite.v)>.918||
      u>seat+.459||Math.hypot(u-x,v-y)<.465)return null;
    return [seat+.87,y];
  }
  function millSpace(q,yaw){
    const d=q.u-stoneSite.u-millSeat,b=Math.abs(q.v-stoneSite.v);
    if(d<-.64||d>.51||b>1.67||q.z>2.55)return 0;
    return band((.51-d)/.33)*band((1.67-b)/.47)*band((.73-Math.cos(yaw))*1.29);
  }
  // 站着推磨和原地转身所需的空隙不同。用披巾、尾巴扫过台沿的实测
  // 包络计算这一步的余量，远离工位时不影响穿过通道和港口居民的动线。
  const tailSwing={cat:.65,dragon:.84,snowleopard:.72,shark:.83,tiger:.60};
  function millStep(q,yaw,species){
    const gap=q.u-stoneSite.u-millSeat,b=Math.abs(q.v-stoneSite.v);
    if(gap<-.02||gap>.85||b>=1.70||q.z<.75||q.z>1.45)return 0;
    const a=Math.abs(Math.atan2(Math.sin(yaw-Math.PI),Math.cos(yaw-Math.PI)));
    const shoulder=.36*band((a-.13)/.67),tail=((tailSwing[species]||.56)-.36)*band((a-1.64)/.71);
    const need=Math.min(shoulder+tail,.84*band((1.70-b)/.65));
    return need>0?Math.max(0,need-gap):0;
  }
  // 停转角归当前世界所有。只记一圈内的位置，取景、切镜和远景烘焙都不驱动磨盘。
  const parkedTurns=new WeakMap();
  const millTurn=()=>parkedTurns.get(PP.econ?.E?.())||0;
  function millPose(t,turn=0){
    const load=band(t/.139)*band((1-t)/.139),close=band((t-.104)/.059)*band((.896-t)/.059);
    const d=band((t-.164)/.672),phase=d*d*(3-2*d);
    const spin=TAU*(turn+phase),angle=.383+spin;
    const [x,y,z]=millHub;
    return {left:millRest,right:[x+millRadius*Math.cos(angle),y+millRadius*Math.sin(angle),z],load,
      push:Math.cos(angle),grip:close*close*(3-2*close),spin,phase};
  }
  const millGrip=(t,turn)=>millPose(t,turn).right;
  function millPause(work,now){
    const t=band((now-work.t0)/work.dur);
    const pose=millPose(t,work.turn);
    const end=Math.max(t,1-t,.837);
    parkedTurns.set(work.record,pose.spin/TAU%1);
    return {at:now,end,site:work.site,pose,free:now+Math.max(.896-end,0)*280/.163};
  }
  function letGo(release,now){
    const dt=now-release.at;
    if(dt<0||dt>=280)return null;
    const t=release.end+.163*dt/280;
    if(t>=1)return null;
    // 原路张指，指尖离开柄帽才向后收肘。伸手途中取消也从实际姿态退回。
    const {load,grip}=millPose(t);
    return {...release.pose,load,grip};
  }
  function millWare(m,x,y,rows,n){
    const at=(j,z,r)=>[x+r*Math.cos(TAU*j/n),y+r*Math.sin(TAU*j/n),z];
    for(let i=1;i<rows.length;i++){
      const [z,r]=rows[i-1],[h,R,c,mat=M.plaster]=rows[i],color=PP.g3.hex(c);
      const dh=h-z,dr=(r-R)*Z,d=Math.hypot(dr,dh);
      const norm=j=>[dh*Math.cos(TAU*j/n)/d,dh*Math.sin(TAU*j/n)/d,dr/d];
      for(let j=0;j<n;j++){
        const a=at(j,z,r),b=at(j+1,z,r),q=at(j,h,R),p=at(j+1,h,R),u=norm(j),v=norm(j+1);
        if(r)m.triN(a,b,p,u,v,v,color,color,color,mat);
        if(R)m.triN(a,p,q,u,v,u,color,color,color,mat);
      }
    }
  }
  function millPeg(m,p){
    const [x,y,h]=p;
    millWare(m,x,y,[
      [h-.483,.065],[h-.397,.068,NUT,M.plank],[h-.352,.056,'#b68050',M.metal],
      [h-.311,.039,'#dfad6e',M.metal],[h-.237,.0246,'#a15e3a',M.plank],
      [h+.227,.0246,'#ac6f43',M.plank],[h+.263,.033,'#7f492c',M.plank],
      [h+.274,.035,'#bf8453',M.metal],[h+.291,.036,'#55382d',M.plank],
      [h+.318,.045,'#75472e',M.plank],[h+.349,.05,'#ae7346',M.plank],
      [h+.366,.048,'#713f2b',M.plank],[h+.373,.047,'#553f33',M.metal],
      [h+.392,.038,'#bd8550',M.metal],[h+.399,.033,'#e0af69',M.metal],
      [h+.399,.030,'#96613d',M.metal],[h+.395,.029,'#442e27',M.metal],
      [h+.397,0,'#394951',M.metal]
    ],16);
    // 左右旋钮都嵌一枚四翼风车。叶片的亮边和凹底分开，黄铜只沿帽沿露光。
    const blade=(a,r,s)=>[x+Math.cos(a)*r-Math.sin(a)*s,y+Math.sin(a)*r+Math.cos(a)*s,h+.401];
    for(let j=0;j<4;j++){
      const at=(r,s)=>blade(j*TAU/4+.274,r,s);
      m.tri(at(.002,0),at(.021,-.009),at(.024,.001),'#d6a259',M.metal);
      m.tri(at(.002,0),at(.024,.001),at(.014,.004),'#f2cf89',M.metal);
    }
    m.cyl(x,y,h+.396,h+.409,.006,.004,'#e4b36d',M.metal,7);
  }
  fixtures.mill=m=>{
    const warm='#9e9280',flint='#777268',slate='#565c60',light='#c7bba6';
    millWare(m,0,0,[
      [.141,.756],[.203,.819,flint],[.332,.832,warm],[.403,.816,'#ac9e8b'],
      [1.128,.816,'#a89b87'],[1.206,.842,flint],[1.265,.844,slate,M.metal],[1.308,.825,'#a9885b',M.metal],
      [1.364,.708,slate],[1.417,.713,'#473f39'],[1.459,.797,flint],[1.531,.837,warm],
      [1.618,.836,flint],[1.663,.819,'#b4a285'],[2.414,.819,warm],
      [2.467,.83,'#6e655a'],[2.532,.835,slate,M.metal],[2.604,.827,'#968265',M.metal],
      [2.709,.776,light],[2.755,.744,'#ab9f8a'],[2.781,.2,'#beb19a'],[2.78,0,flint]
    ],40);
    // 木槽穿过磨缝，接粉碗沿车坯曲面收口。容器边缘压一圈乳白色釉线。
    const chute=(x,y)=>[x,y,1.38-.63*(x-.747)];
    m.quad(chute(.765,-.175),chute(1.191,-.175),chute(1.191,.175),chute(.765,.175),OAK,M.plank);
    for(const s of [-1,1]){
      const edge=(x,y,d)=>{const p=chute(x,y*s);p[2]+=d;return p;};
      m.quad(edge(.782,.171,0),edge(1.191,.171,0),edge(1.191,.19,.142),edge(.782,.19,.142),NUT,M.plank);
      beam(m,edge(.78,.19,.141),edge(1.203,.19,.141),.023,'#ca965d');
      beam(m,[.741,s*.172,.674],edge(1.025,.17,0),.026,NUT);
      const a=s===1?.382:-.395;
      m.box(1.324,a-.058,.132,1.488,a+.058,2.757,NUT,M.plank);
      for(const h of [.328,2.286])m.box(1.314,a-.065,h,1.499,a+.065,h+.105,IRON,M.metal);
      beam(m,[.709,a,1.619],[1.338,a,2.459],.068,'#825335',.061,M.plank,6);
      m.box(.812,a-.083,2.548,1.615,a+.082,2.761,OAK,M.plank);
      m.ball(1.618,a,2.656,.022,.058,'#cca366',M.metal,3,7);
    }
    // 琢出两侧榫脚和贴地的脚踏横木。两脚收在支架下，转身时给最宽的靴尖留出空间。
    for(const s of [-1,1]){
      const y=s*.426;
      m.box(1.273,y-.086,.155,1.656,y+.086,.524,'#76523a',M.plank);
      m.box(1.517,y-.091,.175,1.59,y+.091,.563,IRON,M.metal);
    }
    m.box(1.523,-.537,.443,1.677,.537,.687,OAK,M.plank);
    m.box(1.6,-.498,.679,1.666,.498,.699,'#aa784b',M.plank);
    for(const s of [-1,1])m.cyl(1.619,.427*s,.694,.712,.022,.021,COPPER,M.metal,7);
    m.box(1.298,-.537,2.642,1.631,.505,2.794,'#885437',M.plank);
    // 穿轴的整块橡木面上有旧刨痕，沿木心留一条避开轮座的榫缝。
    const grain=(x,y,z,t,d,b)=>m.tri([x,y,z],[x+d,y+t*.46,z],[x-.001,y+t,z],b,M.flat);
    for(let i=0;i<18;i++){
      const w=rand(180,i),a=rand(47,i);
      const x=1.319+.29*w,y=-.482+.797*a;
      grain(x,y,2.8,.044+.107*rand(12,i),.002+.003*a,i%4?'#79462f':'#b47c4c');
    }
    for(const s of [-1,1]){
      const y=.376*s;
      m.box(1.352,y-.024,2.79,1.386,y+.024,2.806,'#593c31',M.plank);
      m.cyl(1.369,y,2.798,2.827,.016,.014,'#b58653',M.metal,8);
    }
    m.box(1.599,-.508,2.793,1.611,.471,2.801,'#633e30',M.plank);
    m.box(1.616,-.51,2.792,1.626,.47,2.807,'#b67a4b',M.plank);
    millWare(m,1.107,0,[[.127,.152],[.185,.174,BLUE],[.219,.168,JADE],[.281,.218,'#507c79'],
      [.467,.257,'#78998e'],[.521,.269,CREAM],[.616,.277,JADE],[.67,.286,CREAM],
      [.688,.246,'#f1dbad'],[.555,.224,'#cead77'],[.285,.142,CREAM],[.266,0,CREAM]],17);
    millWare(m,1.107,0,[[.529,.227],[.613,.081,'#e2c7a0',M.soil],[.634,0,'#f6e7bd',M.soil]],17);
    // 两个皮轮的切点与轴心共用半径，侧柄座横跨在接粉槽上方。
    const [u,v]=millHub,r=Math.hypot(u,v)/(Math.PI*3),a=Math.atan2(v,u);
    for(const [x,y] of [[0,0],[u,v]]){
      const lip=x===0?.195:.171;
      millWare(m,x,y,[[2.766,.132],[2.802,lip,IRON,M.metal],[2.841,lip,COPPER,M.metal],
        [2.866,r,NUT,M.plank],[3.009,r,'#694033',M.plank],[3.033,.194,COPPER,M.metal],
        [3.083,.193,IRON,M.metal],[3.091,.131,HONEY,M.metal],[3.103,.063,OAK,M.plank],[3.103,0,NUT,M.plank]],20);
    }
    for(const s of [-1,1]){
      const at=(i,h,d)=>[i*u-Math.sin(a)*d*s,i*v+Math.cos(a)*d*s,h];
      m.quad(at(0,2.866,r),at(1,2.866,r),at(1,3.009,r),at(0,3.009,r),'#5d382e',M.cloth);
      m.quad(at(0,3.009,r),at(1,3.009,r),at(1,3.009,r-.013),at(0,3.009,r-.013),'#b3845d',M.cloth);
    }
    const [x,y,H]=millRest;
    millWare(m,x,y,[[2.776,.104],[2.864,.105,IRON,M.metal],[2.912,.072,COPPER,M.metal],
      [3.422,.07,OAK,M.plank],[H-.4,.065,NUT,M.plank]],11);
    millPeg(m,millRest);
    millWare(m,u,v,[[3.076,.079],[3.147,.092,COPPER,M.metal],[3.352,.058,IRON,M.metal]],12);
    // 磨眼上方是空心的木斗。没有小麦时，从卷沿能一直看到下方的磨孔。
    millWare(m,0,0,[[3.083,.092],[3.222,.106,IRON,M.metal],[3.292,.119,HONEY,M.metal],
      [3.685,.315,'#8c5131',M.plank],[3.737,.319,NUT,M.plank],[3.78,.322,'#c49059',M.metal],
      [3.799,.294,'#ddac6a',M.metal],[3.688,.289,OAK,M.plank],
      [3.315,.083,NUT,M.plank],[3.112,.076,'#4e3426',M.plank],[3.105,0,'#352d28',M.flat]],20);
  };
  function crank(m,pose){
    const {right:[x,y,z],spin}=pose;
    const [u,v]=millHub;
    const dx=x-u,dy=y-v,l=millRadius;
    const corner=(end,s,h)=>[u+end*dx-.048*s*dy/l,v+end*dy+.048*s*dx/l,h];
    for(const s of [-1,1]){
      const side=(t,h)=>corner(t,s,h);
      m.quad(side(-.41,3.287),side(1.08,3.287),side(1.08,3.452),side(-.41,3.452),NUT,M.plank);
      const top=(t,k)=>corner(t,k,3.37+.081*s);
      m.quad(top(-.41,-1),top(1.08,-1),top(1.08,1),top(-.41,1),OAK,M.plank);
    }
    for(const end of [-.41,1.08]){
      const q=(s,z)=>corner(end,s,z);
      m.quad(q(-1,3.287),q(1,3.287),q(1,3.452),q(-1,3.452),'#76492d',M.plank);
    }
    millWare(m,u,v,[[3.213,.076],[3.432,.067,'#825139',M.metal],
      [3.448,.066,'#5c4133',M.metal],[3.46,.062,'#c79156',M.metal],
      [3.46,.039,'#a16b3c',M.metal],[3.453,.037,IRON,M.metal],[3.454,0,'#483a2e',M.metal]],14);
    m.cyl(u,v,3.452,3.491,.034,.03,'#9d805a',M.metal,6);
    millPeg(m,[x,y,z]);
    // 辐射状凿痕顺着上石一起移动，越靠近外圈越浅。
    for(let j=0;j<13;j++){
      const a=spin+j*TAU/13;
      const p=(r,b,h)=>[r*Math.cos(a+b),r*Math.sin(a+b),h];
      const rim=(r,b,h=.004)=>p(r,b,2.781-(r-.2)*.026/.544+h);
      const end=.642+.088*rand(18,j),b=.161+.058*rand(8,j);
      m.quad(rim(.254,0),rim(.279,.049),rim(end,b),rim(.627,.149),'#857968',M.flat);
      m.tri(rim(.279,.049),rim(.314,.091),rim(end+.012,b+.016),'#d3c4aa',M.flat);
      m.tri(rim(.478,-.103),rim(.531,-.109),rim(.713,-.067),'#9b907b',M.flat);
      for(let k=0;k<5;k++){
        const i=j*5+k,r=.297+.4*rand(728,i),a=.03+.393*rand(701,i),d=.006+.018*rand(294,i);
        m.tri(rim(r,a,.007),rim(r+d,a-.011,.007),rim(r+.013,a+.018,.007),k%3?'#a39987':'#d6c6ae',M.flat);
      }
      const port=(v,h)=>p(.8195,v,h);
      m.tri(port(.018,1.919),port(.039,1.88),port(.059,2.074),'#807464',M.flat);
    }
    // 皮带总长度为轴周长的四倍，转完一圈时四个接缝恰好轮换位置。
    const len=Math.hypot(u,v),theta=Math.atan2(v,u),r=len/(3*Math.PI);
    for(let i=0;i<4;i++){
      const a=(i+spin/TAU%1)*TAU*r,back=a>=len+Math.PI*r;
      const t=back?a-len-Math.PI*r:a;
      if(t>len)continue;
      const pos=back?1-t/len:t/len,side=back?1:-1;
      m.ball(pos*u-side*Math.sin(theta)*r,pos*v+side*Math.cos(theta)*r,2.937,.014,.043,HONEY,M.metal,3,6);
    }
  }
  motion.mill = (m, site, state, o) => {
    const active=o.work?.verb==='grind'&&o.work.pk===site.pk;
    const turn=active?o.work.turn:millTurn();
    const f=active?band(o.progress||0):0,pose=millPose(f,turn);
    if(!active&&m.capturePet&&PP.g3.detail){
      PP.g3.detail(m,'farm:crank',part=>crank(part.at(m.ox,m.oy,m.oz),pose),site.pk,m.oz+'@'+turn);
    }else crank(m,pose);
    if(f>.181&&f<.949){
      for(let k=0;k<31;k++){
        const q=5.45*(f-.181)+k/31-.95;
        if(q<0||q>3)continue;
        const r=q-Math.floor(q),y=.125*Math.sin(k*2.4);
        const x=.824+Math.min(.369,r*.55),z=1.354-.63*(x-.747)-.527*Math.max(0,(r-.67)/.33)**2;
        const size=.008+.008*rand(11,k);
        m.tri([x-size,y-size,z-.017],[x+size,y,z+.027],[x+size,y+size,z-.012],k%3?WOOL:CREAM,M.flat);
        m.tri([x-size,y+size,z-.014],[x+size,y,z+.028],[x+size,y-size,z-.013],CREAM,M.flat);
      }
    }
  };
  harvest.mill=(m,site,state)=>{
    if(state?.stage!==3)return;
    millWare(m,0,0,[[3.613,.264],[3.697,.135,'#c69556',M.soil],[3.737,0,'#d1a66b',M.soil]],20);
    for(let i=0;i<57;i++){
      const a=2.39996*i,r=.236*Math.sqrt((i+.55)/57),t=i*5.46;
      const x=r*Math.cos(a),y=r*Math.sin(a),z=3.738-.418*r;
      const p=(l,b,h)=>[x+.029*l*Math.cos(t)-.013*b*Math.sin(t),y+.029*l*Math.sin(t)+.013*b*Math.cos(t),z+h*.029];
      for(const s of [-1,1]){
        m.quad(p(-1,0,-.28),p(-.648,s,.33),p(.474,s,.46),p(1,0,-.22),s<0?'#ba8544':'#e6ba6b',M.flat);
        m.tri(p(-.648,s,.33),p(.474,s,.46),p(.116,0,.721),s<0?'#dca653':'#f2d9a0',M.flat);
      }
    }
  };
  landscape.farm = (m, h, o) => {
    local(m, 30.46, 38.47, h(30.46, 38.47), m=>{
      cart(m);
    });
    local(m, 16.37, 29.247, h(16.37, 29.247), m=>scarecrow(m,o.snowy));
    local(m, 16.07, 37.41, h(16.07, 37.41), m => {
      // 中束收紧、后移，避免麦田东南角的跟随机位扫进上沿的麦芒。
      const bed=(u,v)=>h(16.07+u,37.41+v)-h(16.07,37.41);
      for (const [x,y,r,ht] of [[-.86,.132,.683,3.949],[.24,.111,.616,3.253],[1.29,.161,.418,3.12]])
        hay(m,x,y,0,r,ht,23,bed);
    });
    if (o.snowy) return;
    cornVerge(m,h,o);
    border(m,h,10.232,36.668,4.604,.221,[CREAM,RED,'#6284b4'],15,92);
    border(m,h,9.2,24.2,0,11.9,[RED,RED,'#d2c98a'],21,43);
    border(m,h,34.63,31.8,.486,5.728,[CREAM,OCHRE],14,73);
  };

  // 六畦菜园。框宽留出相邻两畦之间的通道，号牌固定在畦角，空地也能指向。
  // 端木的裂口沿纤维延展。木节和细刨痕只落在外露的水平窄面，不把同一张纹理重复贴六次。
  function boardWear(m,x,y,z,width,length,a,key){
    const c=Math.cos(a),s=Math.sin(a),p=(u,v,d=.002)=>[x+c*u-s*v,y+s*u+c*v,z+d];
    const tint=key%3?'#8d633f':'#946641';
    for(let j=0;j<11;j++){
      const u=(rand(key,j)-.5)*length*.775,v=(rand(key,j+17)-.5)*width*.767;
      const len=Math.min(length*.104,.064+rand(key,j+22)*.249);
      m.tri(p(u-len,v),p(u,v+.013,.004),p(u+len,v+.006),j%3?tint:'#bb8852',M.flat);
    }
    const U=(rand(key,18)-.5)*length*.63,V=(rand(key,44)-.5)*width*.252;
    const n=13,r=width*(.182+.149*rand(key,38));
    const loop=(i,t)=>p(U+2.448*r*t*Math.cos(i*TAU/n),V+r*t*Math.sin(i*TAU/n),.006);
    for(let i=0;i<n;i++)m.quad(loop(i,.447),loop(i,1),loop(i+1,1),loop(i+1,.447),tint,M.flat);
    const u=length*.493*(key%2?-1:1),crack=p(u*.925,.011,.007);
    m.tri(p(u,-.024),p(u,.011),crack,'#734932',M.flat);
    m.tri(p(u*.961,.008,.008),crack,p(u*.818,-.019,.007),tint,M.flat);
  }
  fixtures.plot = (m, site) => {
    m.box(-2.34, -1.156, -.12, 2.34, 1.156, .302, SOIL, M.soil);
    for (const s of [-1, 1]) {
      m.box(-2.4, 1.172 * s - .06, -.031, 2.4, 1.172 * s + .06, .511, OAK, M.plank, HONEY);
      m.box(2.334 * s - .063, -1.142, -.031, 2.334 * s + .063, 1.142, .511, OAK, M.plank, HONEY);
      const key=site.pk+23*s;
      boardWear(m,0,1.172*s,.511,.121,4.443,0,key);
      boardWear(m,2.334*s,0,.511,.12,2.18,TAU/4,key+9);
      for (const d of [-1, 1]) {
        const x = 2.298 * s, y = 1.144 * d;
        m.box(x - .113, y - .103, -.067, x + .113, y + .103, .712, NUT, M.plank, HONEY);
        m.disc(x, y + .106*d, .44, .038, 'v', IRON, M.metal, 5);
        m.cyl(x,y,.705,.728,.043,.034,'#674b36',M.plank,7);
        m.cyl(x,y,.728,.733,.024,.02,HONEY,M.plank,7);
        if((site.i+s*d)%3===0){
          for(const h of [.393,.463,.537])
            m.box(x-.121,y-.108,h,x+.121,y+.109,h+.052,h===.463?'#875834':'#b9945e',M.cloth);
          beam(m,[x-.088,y+.094*d,.492],[x-.177,y+.111*d,.269],.025,'#ae8047',.015,M.cloth,4);
        }
      }
    }
    const x = 1.865, y = .934;
    m.box(x - .061, y - .061, .149, x + .061, y + .061, 2.497, OAK, M.plank);
    // 土牌正反都压上同一组谷粒标记，站在地垄任一侧都能与播种提示对上。
    const tone=['#874f3b','#6b6745','#825842'][site.i%3];
    for(const s of [-1,1]){
      const p=(a,b,t=.084)=>[x+a,y+t*s,b];
      m.box(x-.393,y+.078*s-.039,1.233,x+.392,y+.078*s+.039,2.402,'#704931',M.plank);
      m.box(x-.337,y+.121*s-.017,1.346,x+.337,y+.121*s+.017,2.291,tone,M.plank);
      for(let i=0;i<=site.i;i++){
        const n=Math.min(3,site.i+1-3*Math.floor(i/3)),u=.186*(i%3-(n-1)/2),v=(site.i<3?1.831:2.031)-.411*Math.floor(i/3);
        const q=(a,b)=>p(u+a,v+b,.142);
        m.quad(q(-.067,-.038),q(-.009,.123),q(.067,.059),q(.034,-.112),'#e0c892',M.plank);
        m.tri(q(-.067,-.038),q(.034,-.111),q(-.037,-.126),HONEY,M.plank);
      }
      for(const u of [-.366,.362])for(const b of [1.324,2.311])m.disc(x+u,y+s*.12,b,.022,'v',HONEY,M.metal,6);
      if(s>0)m.cyl(x,y,2.397,2.547,.092,.035,NUT,M.plank,6);
    }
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
  function flowerPlane(x,y,z,seed) {
    // 花盘沿畦边朝有空隙的日光偏转，给两侧通道都留出能看清花心的一排。
    const t = (y<0?-1:1)*(1.31+.61*(rand(seed,2)-.5)), c=Math.cos(t), s=Math.sin(t);
    const tilt = 1.092 + rand(seed,5)*.193, ct=Math.cos(tilt), st=Math.sin(tilt);
    const scale = .405 + .072*rand(seed,3);
    return (a,r,h) => {
      const u = Math.cos(a)*r, v = Math.sin(a)*r;
      return [x+scale*((u*ct+h*st)*c-v*s),y+scale*((u*ct+h*st)*s+v*c),z+scale*Z*(h*ct-u*st)];
    };
  }
  function sunflower(m,x,y,z,seed) {
    const p=flowerPlane(x,y,z,seed);
    const center=p(0,0,.273), back=p(0,0,-.162);
    const n=17;
    const amber=PP.g3.hex('#c27a25'),gold=PP.g3.hex('#f2b445'),rim=PP.g3.hex('#ffda82');
    // 花盘向上倾斜。花舌的脊与缘使用同一倾角，末段略向外翻，长短、弯曲各异。
    const normal=(a,slope)=>{
      const v=p(a,slope,1);
      return unit(v[0]-x,v[1]-y,(v[2]-z)/Z);
    };
    for (let i=0;i<n;i++) {
      const a=i*TAU/n,b=(i+1)*TAU/n;
      const L=p(a,.418,.056), R=p(b,.418,.056), P=p(a,.342,.191), Q=p(b,.342,.191);
      m.tri(center,P,Q,i%2 ? '#84472a' : '#97552d');
      m.quad(L,R,Q,P,i%2 ? '#b8732b' : '#b06822');
      // 总苞托住完整的花盘。花瓣张开时从旁边只能看到萼片，不会直接看穿到下一畦。
      const A=p(a,.669,.119),B=p(b,.669,.119);
      m.tri(back,B,A,i%2?'#597034':'#657d42',M.leaf);
      m.quad(L,A,B,R,i%2?'#a68636':'#b89441',M.leaf);
      m.tri(A,B,p(a+.156,.759,-.118),i%2?'#77864e':'#6a8146',M.leaf);
      const q=(a+b)*.5,len=.879+.157*rand(seed,i),bend=.045*Math.sin(2.43*i+seed);
      const curl=.116*Math.cos(i*5.439+seed),tint=.909+.115*rand(seed,i+34);
      const line=(j,side)=>{
        const t=j/3,off=[Math.PI/n,.179,.123,0][j]*side;
        const angle=q+off+bend*t*t,r=[.418,.632,len-.094,len][j];
        const h=[.056,.211,.164,.119][j]+t*t*curl-Math.abs(side)*t*(1-t)*.246;
        const tone=j?mix(gold,rim,t*t):amber;
        return {p:p(angle,r,h),n:normal(angle+side*1.139,.274+.327*t),
          c:shade(tone,tint*(side?side>0?.965:1.016:1.071))};
      };
      for(const sign of [-1,1]){
        const root=line(0,sign),lo=line(1,sign),hi=line(2,sign);
        const mid=line(1,0),fold=line(2,0),tip=line(3,0);
        const side=(l,r,u)=>face(m,l,sign<0?r:u,sign<0?u:r,M.flat);
        side(root,lo,mid);side(mid,lo,hi);side(mid,hi,fold);side(fold,hi,tip);
      }
      m.tri(L,line(1,0).p,R,'#d88928');
      // 后一轮花舌从前一轮的缝隙中长出，靠近花托的部分更暗、更厚。
      const lower=p(a-.038,.834+.083*rand(seed,34+i),-.074);
      m.quad(p(a-.171,.363,.044),p(a-.168,.622,.056),lower,L,'#c4802a');
      m.quad(L,lower,p(a+.149,.623,.036),p(a+.174,.365,.051),'#dd9b43');
    }
    // 籽盘按叶序向外旋开。窄端嵌入花托，中间的受光肩面从盘面略微抬起。
    for (let j=0;j<44;j++) {
      const a=j*2.39996+.086*seed,q=.029+.267*Math.sqrt(j/43),h=.273-.242*q;
      const A=p(a,q-.03,h+.006),B=p(a+.026/q,q,h+.022),C=p(a,q+.039,h-.009),D=p(a-.026/q,q,h+.022);
      m.tri(A,B,D,j%3?'#62361e':'#8d4925');
      m.tri(B,C,D,j>33?'#e5aa42':j%3?'#a9662d':'#c18235');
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
      const petal=[point(0,0,-.102,0),point(-1,.669,b-.184,.31),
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
        const t=a+d*(1.21-.41*k),size=(carrot?.103:.173)*(1-.41*k);
        if(carrot){
          // 细裂的羽状小叶。垄上和摘走时都保留同一株，近眼也能看见叶隙。
          const axis=t+.171*d,leaflet=(q,v,h)=>radial(base,axis+v*d,q*size,h);
          const lo=leaflet(.588,-.26,.086),hi=leaflet(.612,.263,.097),tip=leaflet(1.136,0,.189);
          m.tri(base,lo,tip,dark,M.leaf);m.tri(base,tip,hi,light,M.leaf);
          m.tri(lo,leaflet(1.026,-.456,.153),leaflet(.867,0,.138),dark,M.leaf);
          m.tri(hi,leaflet(.857,0,.127),leaflet(1.012,.419,.162),light,M.leaf);
          continue;
        }
        const q=radial(base,t,size,.173+.032*rand(j,seed));
        const l=radial(base,t+.49,size*.516,.151),r=radial(base,t-.518,size*.637,.113);
        const x=radial(q,t+.125,.072,.061);
        m.tri(base,r,q,dark,M.leaf);m.quad(base,q,x,l,light,M.leaf);
      }
    }
    if(carrot)leaf(m,...tip,a,.099,.023,.089,.046,dark,light);
    else leaf(m,...tip,a,.167,.056,.111,.125,dark,light);
  }
  // 近景单独调叶片的背光和亮缘，保留 2D 里便于认出品种的果皮颜色。
  const greens3d={
    sunflower:['#466239','#849456'],corn:['#63753e','#a3ac66'],tomato:['#3e6244','#819957'],
    berry:['#355d46','#789858'],pumpkin:['#506841','#81985c'],melon:['#486b52','#809965'],
    cabbage:['#587556','#95ac6d'],onion:['#567057','#899f62'],rose:['#386045','#719351']
  };
  function plotPlant(site,i,n,side){
    const seed=41*site.i+i+side*13;
    return {seed,p:[(i+.5-n*.5)*(4.06/n)+(rand(seed,5)-.5)*(n>=8?.128:.271),
      side*(.417+.194*rand(seed,2)),.496]};
  }
  const rowCount=crop=>['wheat','rice'].includes(crop)?9:['melon','pumpkin','corn','sunflower'].includes(crop)?3:4;
  // 手从远垄撒回脚边。散下的籽、刚冒出的芽和最后的果穗共用同一组位置。
  function seedBed(site,crop,side){
    const n=rowCount(crop),spots=[];
    for(const row of [-side,side])for(let i=0;i<n;i++){
      const j=row===side?n-1-i:i;
      spots.push(plotPlant(site,j,n,row).p);
    }
    return spots;
  }
  function shoot(p,seed,ready){
    const high=(ready?5.235:3.24)*(.846+.243*rand(seed,3));
    const dx=.195*(rand(seed,8)-.5),dy=.226*(rand(seed,4)-.5);
    return t=>[p[0]+dx*t*t,p[1]+dy*t*t,p[2]+high*t];
  }
  function cob(at,seed,row,side){
    const [u,v,h]=at(.546+side*.134+.047*rand(seed,2));
    return [u+.139*side,v+.093*row,h];
  }
  function plotFocus(site,state,player){
    if(state?.crop==='berry')return {u:site.u,v:site.v,h:.884};
    if(state?.stage!==3||!['sunflower','corn'].includes(state.crop))return null;
    const {p,seed}=plotPlant(site,1,3,player.v>site.v?1:-1);
    const at=shoot(p,seed,true),corn=state.crop==='corn';
    // 向日葵看花心，玉米看最靠近通道的上穗。先找实际植株，不把准星放在两棵之间。
    const [x,y,h]=corn?cob(at,seed,Math.sign(p[1]),1):flowerPlane(...at(1),seed)(0,0,.158);
    return {u:site.u+x,v:site.v+y,h,high:true};
  }
  function nearPlant(site,crop,x,y){
    const n=rowCount(crop),side=Math.sign(y-site.v)||1;
    const slot=Math.max(0,Math.min(n-1,Math.floor(((x-site.u)/4.06+.5)*n)));
    const index=crop==='sunflower'||crop==='corn'?1:slot;
    return {side,index,n};
  }
  function nearFruit(site,buds,x,y,winter){
    if(winter){
      // 雪天先看果兜的开口，挂绳上方的枝梢和人相距可差两个身位。
      const dist=j=>{
        const p=winterLoad(site,j).pick;
        return Math.hypot(p[0]+site.u-x,p[1]+site.v-y);
      };
      return buds.at(dist(0)<dist(1)?-2:-1);
    }
    const dist=({stem})=>Math.hypot(stem[2][0]+site.u-x,stem[2][1]+site.v-y,(stem[2][2]-4.5)/Z);
    return buds.reduce((a,b)=>dist(a)<dist(b)?a:b);
  }
  // 两颗蛋落在编窝内侧的软草上。旧蛋壳直径接近整只母鸡，换手时会缩到四分之一。
  const eggRad=.072,eggRatio=eggRad/.197;
  const nestEgg=side=>[side*.154,.15+.041*side,1.65+.509*eggRatio];
  const pomeSize=(stage,seed)=>(stage===2?.09:.131)*(.872+.243*rand(seed,47));
  function pickedMesh(point,make){
    // 仅在开工时拷一份离开枝头或巢窝的壳面。围绕实际支承点换成等比坐标，
    // 颜色、法线和果皮的雀斑全保留，临时副本随取消或完成的动作一起释放。
    const m=typeof make==='function'?new PP.g3.Mesh():make;
    if(typeof make==='function')make(m);
    const P=Float32Array.from(m.p,(v,i)=>(v-point[i%3])*(i%3===2?1:Z));
    return {P,N:Float32Array.from(m.n),C:Float32Array.from(m.c),M:Uint8Array.from(m.m,v=>v&31),
      I:Uint16Array.from(m.m,(_,i)=>i)};
  }
  // 只在拿起前量这株作物。采前与采后由同一个 grow 造型，保留根叶、邻穗和支架，
  // 从真正会离开植株的那部分确定接物位置，不能回退到菜地中点或空掌前的假位置。
  function harvestPoint(site,state,q,season){
    if(site?.kind==='wheat'&&(state?.stubble||state?.stage===3)||
       site?.kind==='trough'&&state?.stage===1)return sheafLoad(site,state,q,season==='winter');
    if(!site||state?.stage!==3)return null;
    if(site.kind==='nest'){
      const spots=[nestEgg(-1),nestEgg(1)];
      const bodies=spots.map((p,i)=>pickedMesh(p,m=>eggHull(m,p,i?1:-1)));
      return {spots,bodies,radius:eggRad};
    }
    if(site.kind==='fruit'){
      const winter=season==='winter',{buds}=skeleton(site);
      const {stem,a,seed}=nearFruit(site,buds,q.u,q.v,winter);
      if(winter){
        const j=buds.at(-1).stem===stem?1:0,{pick:p,angle:t}=winterLoad(site,j);
        return {winter,spots:[p],radius:.135,bodies:[pickedMesh(p,m=>winterFruit(m,p,t,site.i,1,j))]};
      }
      const r=pomeSize(3,seed),h=fruitProfile[site.i][0][1];
      const point=radial(stem[2],a,.093,-.262-.182*rand(seed,18));
      const stemEnd=point.slice();
      point[0]-=h*(rand(seed,5)-.5)*.371*r;
      point[2]-=h*Z*r;
      const body=pickedMesh(point,m=>pomes(m,...stemEnd,site.i,3,seed,season==='autumn',true));
      return {spots:[point],radius:r,bodies:[body]};
    }
    if(site.kind!=='plot')return null;
    const crop=state.crop,{index,n,side}=nearPlant(site,crop,q.u,q.v),{p,seed}=plotPlant(site,index,n,side);
    const full=new PP.g3.Mesh(),cut=new PP.g3.Mesh();
    grow(full,crop,p,3,seed);grow(cut,crop,p,3,seed,true);
    const len=full.p.length-cut.p.length;
    if(len<=0)return null;
    let at=0;
    while(at<cut.p.length&&cut.p[at]===full.p[at])at++;
    at-=at%9;
    const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
    for(let k=at;k<at+len;k++) {
      const i=k%3;
      lo[i]=Math.min(lo[i],full.p[k]);hi[i]=Math.max(hi[i],full.p[k]);
    }
    const mid=mix(lo,hi,.5),root=PP.LIFE?.PL?.[crop]?.shape==='root';
    const focus=plotFocus(site,state,q);
    const point=root?[p[0],p[1],p[2]+(crop==='carrot'?.116:.296)]:focus?.high?[focus.u-site.u,focus.v-site.v,focus.h]:mid;
    // 菜根只量可见肩部，长茎只取花头或果穗，不把两边的叶片当成收成果实。
    const width=Math.min(hi[0]-lo[0],hi[1]-lo[1]);
    const radius=root?(crop==='carrot'?.137:.148):crop==='corn'?.171:Math.max(.098,Math.min(.218,width*.5));
    const harvest={crop,root,side,index,spots:[point],radius};
    if(crop==='carrot'){
      // 根、肩和羽叶共用垄上的实际植株。软夹夹住结实的根肩，不能捏着叶片拔起。
      const plant=pickedMesh(point,full);
      plant.collar=plant.M.indexOf(M.leaf);
      harvest.bodies=[plant];
    }
    return harvest;
  }
  // 高秆菜从通道看几乎贴到眼前。玉米叶沿长折线下弯，向日葵是短叶柄和宽肩的心形叶。
  function tallLeaf(m,base,a,seed,i,corn,dark,light){
    // 两行间的空隙比株距小。上部的长叶顺田垄舒展，不横穿近处的果穗和通道。
    if(corn&&i>=3)a=Math.atan2(.58*Math.sin(a),Math.cos(a)+.52*Math.sign(Math.cos(a)));
    const c=Math.cos(a),s=Math.sin(a),L=(corn?.751-.014*i:.616)*(.846+.227*rand(seed,27+i));
    const W=(corn?.103:.19)*(.914+.193*rand(seed,41+i));
    const rise=.119+.129*i,arch=(corn?.731:.454)+.046*i,twist=.07*Math.cos(seed*3+i);
    const shape=corn?[0,.4,.798,1,.721,.443,0]:[0,.197,.898,1,.809,.426,0];
    const tint=mix(PP.g3.hex(dark),PP.g3.hex(light),.283+.268*rand(seed+743,i));
    const start=shade(tint,.738),end=shade(tint,1.167);
    const row=(j,k)=>{
      const t=j/6,w=shape[j]*W*k;
      const b=t*L,d=w+twist*Math.sin(Math.PI*t),f=4*t*(1-t);
      const h=t*rise+f*arch-Math.abs(w)*(.782+.28*Math.sin(j*4.17))+w*Math.cos(seed)*.497;
      const p=[base[0]+b*c-d*s,base[1]+b*s+d*c,base[2]+h];
      const slope=-(rise+arch*4*(1-2*t))/(Z*L),rim=k*.48+twist;
      return {p,n:unit(c*slope-s*rim,s*slope+c*rim,1),c:shade(mix(start,end,t),k===0?1.102:k>0?.938:1)};
    };
    let last=[row(0,-1),row(0,0),row(0,1)];
    for(let j=1;j<=6;j++){
      const next=[row(j,-1),row(j,0),row(j,1)];
      for(let k=0;k<2;k++){
        if(j<6)face(m,last[k],next[k],next[k+1],M.leaf);
        if(j>1)face(m,last[k],next[k+1],last[k+1],M.leaf);
      }
      if(j>1&&j<5){
        const p=last[1].p,q=next[1].p;
        m.tri([p[0]-.008*s,p[1]+.008*c,p[2]+.006],[p[0]+.008*s,p[1]-.008*c,p[2]+.006],
          [q[0],q[1],q[2]+.006],shade(tint,1.18),M.leaf);
      }
      last=next;
    }
  }
  function ripeBerry(m,u,v,z,seed){
    const n=11,rows=[[0,-.645],[.103,-.473],[.161,-.226],[.14,-.047],[.048,-.017]];
    const p=(j,k)=>{
      const [r,h]=rows[j],a=k*TAU/n+seed;
      return [u+r*Math.cos(a)+.019*h,v+r*Math.sin(a)-.052*h,z+h];
    };
    const dark=PP.g3.hex('#933842'),light=PP.g3.hex('#e5654d');
    const at=(j,k)=>{
      const a=k*TAU/n+seed,up=[-1,-.462,.011,.546,.94][j];
      return {p:p(j,k),n:unit(Math.cos(a),Math.sin(a),up),c:mix(dark,light,.446+.266*Math.cos(a-1.13)+.041*j)};
    };
    for(let j=0;j<4;j++)for(let k=0;k<n;k++){
      const A=at(j,k),B=at(j,k+1),C=at(j+1,k+1),D=at(j+1,k);
      if(j)face(m,A,B,C,M.flat);
      face(m,A,C,D,M.flat);
      if(!j||j===3||k%2===j%2)continue;
      const stem=mix(A.p,C.p,.47),out=mix(A.n,C.n,.5);
      const q=(a,b)=>[stem[0]+out[0]*.006-out[1]*a,stem[1]+out[1]*.006+out[0]*a,stem[2]+b];
      m.tri(q(-.011,.022),q(.011,.021),q(0,-.029),'#ebaf72',M.flat);
    }
    for(let j=0;j<n;j++)m.tri(p(4,j),p(4,j+1),[u,v,z],'#b04d39',M.flat);
    for(let j=0;j<5;j++){
      const a=seed+TAU*j/5,L=[u,v,z],M0=radial(L,a,.086,.019),T=radial(L,a,.173,-.118);
      m.quad(L,radial(L,a-.326,.098,-.02),T,M0,LEAF,M.leaf);
      m.quad(M0,T,radial(L,a+.335,.098,-.026),L,'#738945',M.leaf);
    }
  }
  function kernels(m,X,Y,h,seed,side,row){
    // 共享相邻行的谷底，用凸起的小肩面接住天光。籽粒和穗芯用同一张表面，
    // 近看没有漂浮的金色小片，远看也没有两层材质互闪。
    const a=.09*Math.sin(seed),n=10;
    const axis=z=>[X+.065*side*z,Y+.037*row*z,h+z];
    const base={p:axis(-.568),n:[0,0,-1],c:PP.g3.hex('#b07c36')};
    const tip={p:axis(.802),n:[0,0,1],c:PP.g3.hex('#f2cd78')};
    const pale=PP.g3.hex('#ffd377'),gold=PP.g3.hex('#c16e22');
    const ring=(j,r,z)=>Array.from({length:n},(_,i)=>{
      const t=a+i*TAU/n+.013*j;
      return {p:radial(axis(z),t,r,0),n:unit(Math.cos(t),Math.sin(t),[-.59,-.241,-.085,-.033,0,.043,.138,.278,.657][j]),
        c:mix(gold,pale,.188+.057*j+.058*rand(seed+j,i))};
    });
    const radius=[.086,.099,.104,.107,.108,.104,.096,.079,.054];
    let low=ring(0,radius[0],-.46);
    for(let i=0;i<n;i++)face(m,base,low[(i+1)%n],low[i],M.flat);
    for(let j=1;j<radius.length;j++){
      const upper=ring(j,radius[j],-.46+.14*j);
      for(let i=0;i<n;i++){
        const k=(i+1)%n,t=a+(i+.5)*TAU/n+.013*j;
        if(row*Math.sin(t)<0){
          face(m,low[i],low[k],upper[k],M.flat);face(m,low[i],upper[k],upper[i],M.flat);
          continue;
        }
        const shoulder={p:radial(axis(-.524+.14*j),t,.005+(radius[j]+radius[j-1])*.5,0),
          n:unit(Math.cos(t),Math.sin(t),.143+.033*j),c:shade(pale,.937+.154*rand(i+seed,j))};
        // 小穗面与壳沟共享柔和的受光法线，保留一粒一粒的明暗，避免折出尖刺。
        face(m,low[i],low[k],shoulder,M.flat);
        face(m,low[k],upper[k],shoulder,M.flat);
        face(m,upper[k],upper[i],shoulder,M.flat);
        face(m,upper[i],low[i],shoulder,M.flat);
      }
      low=upper;
    }
    for(let i=0;i<n;i++)face(m,low[i],low[(i+1)%n],tip,M.flat);
    // 枯黄的花丝从穗尖折向下风面，几束长短不同，根部仍在包叶内。
    for(let i=0;i<3;i++){
      const c=i===1?'#b07937':'#c89348';
      const at=(j,k)=>{
        const t=j/3,d=.066*(i-1);
        return [tip.p[0]+(.039*side+d)*t*t+.013*k*(1-.78*t),
          tip.p[1]+row*(.031+i*.044)*t*t,h+.766+.138*t+.688*t*(1-t)+t*.052*i];
      };
      for(let j=0;j<3;j++)m.quad(at(j,-1),at(j,1),at(j+1,1),at(j+1,-1),c,M.leaf);
    }
    return axis;
  }
  function grow(m, crop, p, st, seed, picked=false) {
    const [x, y, z] = p, ready = st === 3;
    const plant=PP.LIFE?.PL?.[crop],col=plant?.c?.[2]||RED;
    if(picked&&(plant?.shape==='root'||['rice','wheat','cabbage','lavender'].includes(crop)))return;
    const [dark,light]=greens3d[crop]||['#476942','#829957'];
    if (!st) {
      m.ball(x, y, z, .066, .104, '#dfb473', M.flat, 3, 5);
    } else if (st === 1) {
      rosette(m, p, 3, .208, .628, seed, dark, light);
    } else if (crop === 'wheat' || crop === 'rice') {
      grain(m, x, y, z, ready ? 2.72 : 1.61, seed, st, crop === 'rice');
    } else if (crop === 'corn' || crop === 'sunflower') {
      const at=shoot(p,seed,ready);
      beam(m,p,at(.568),.074,dark,.061,M.leaf);
      beam(m,at(.568),at(1),.061,dark,.042,M.leaf);
      const corn = crop === 'corn';
      for (let i=0;i<7;i++) {
        const a=seed+i*2.53+.074*rand(seed,i), f=.152+i*.097;
        tallLeaf(m,at(f),a,seed,i,corn,dark,light);
      }
      if (!ready) return;
      if (corn) {
        for (const side of [-1,1]) {
          if(picked&&side===1)continue;
          const row=Math.sign(y),[X,Y,h]=cob(at,seed,row,side);
          const root=at(.546+side*.134+.047*rand(seed,2)-.151);
          const axis=kernels(m,X,Y,h,seed+side,side,row);
          beam(m,root,axis(-.49),.066,dark,.075,M.leaf);
          // 苞衣先从穗柄贴住侧边，向上逐渐打开。开口外卷，穗尖露出金色籽粒。
          for(const wing of [-1,1]){
            const ear=(j,s)=>{
              const [r,w,l]=[[.052,.71,-.548],[.163,1.139,-.315],[.207,1.089,.057],[.224,.902,.33],[.249,.521,.534],[.288,0,.666]][j];
              const a=(wing>0?0:Math.PI)+w*s;
              const p=axis(l),c=Math.cos(a),b=Math.sin(a);
              return {p:[p[0]+r*c,p[1]+r*b,p[2]+.076*s*s],n:unit(c,b,j===0?-.621:j===1?-.278:-.105),
                c:shade(mix(PP.g3.hex(dark),PP.g3.hex('#c6c677'),.263+.129*j),s?.961:1.067)};
            };
            let lower=[ear(0,-1),ear(0,0),ear(0,1)];
            for(let j=1;j<=5;j++){
              const upper=[ear(j,-1),ear(j,0),ear(j,1)];
              for(let k=0;k<2;k++){
                face(m,lower[k],lower[k+1],upper[1],M.leaf);
                if(j<5)face(m,lower[k*2],upper[k*2],upper[1],M.leaf);
              }
              lower=upper;
            }
          }
          for (let j=0;j<3;j++) {
            leaf(m,...root,row*((side>0 ? -.852 : 3.994)+(j-1)*.543),.282,.086,.497+.122*j,.121,dark,light);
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
      } else if(!picked)bloom(m,at(1),crop,col,seed);
    } else if (crop === 'melon' || crop === 'pumpkin') {
      const root = [x-.315,y,z];
      rosette(m,root,7,.562,1.08,seed,dark,light);
      const side = y>0 ? -1 : 1;
      const vine = f=>[root[0]+.934*f, y+side*.387*Math.sin(f*Math.PI), z+.064+.088*Math.sin(f*7.28)];
      for (let i=0;i<5;i++) beam(m,vine(i/5),vine((i+1)/5),.029,dark,.024,M.leaf,4);
      for (let j=0;j<3;j++) leaf(m,...vine(.24+j*.262),seed+j*2.4,.322,.157,.16,.238,dark,light);
      if(picked)return;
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
      if(ready&&crop==='carrot'){
        // 露土的圆肩向下收成带着细根的锥体。倒数第二排的暖色浅环是经常露在土上的生长纹。
        shell(m,x,y,[[z-.477,.001,'#c17738'],[z-.405,.019,'#bd6631'],[z-.377,.039,'#c86b32'],
          [z-.189,.086,'#d47934'],[z-.157,.088,'#be5f28'],[z-.14,.095,'#df7b31'],
          [z+.051,.13,'#e88434'],[z+.116,.137,col],[z+.218,.131,'#ed8b39'],
          [z+.257,.113,'#ffab4f'],[z+.274,.096,'#ea8e43'],[z+.303,.043,'#c6994c'],[z+.314,.021]],13);
      }else if(ready)m.ball(x,y,z+.071,.234,.435,col,M.flat,6,11);
      if (crop === 'onion') {
        for (let j = 0; j < 6; j++) beam(m, [x, y, top], [x + .239 * Math.sin(j), y + .245 * Math.cos(j), top + .967 + rand(seed, j)], .036, light, .012, M.leaf, 4);
      } else if(crop==='carrot'){
        for(let j=0;j<5;j++){
          const k=rand(j,seed);
          pinnate(m,[x,y,top],seed+2.412*j,.079+.083*k,(ready?.596:.482)*(1.24-.698*k),seed+j,dark,light,true);
        }
      } else rosette(m, [x, y, top], 7, .434, ready ? 1.221 : .773, seed, dark, light);
      if (ready && crop === 'potato') petals(m, x, y, top, 1.38, .19, '#dfcaf8', seed);
    } else if (crop === 'berry') {
      rosette(m, p, 9, .49, 1.411, seed, dark, light);
      for (const side of [-1,1]) {
        const u = x+.239*side, v = y+.213, k = z + .813+.231*rand(seed,side);
        beam(m,p,[u,v,k],.021,dark,.016,M.leaf,4);
        if (!ready) daisy(m,u,v,k,.174,CREAM,seed);
        else if(!picked||side<0){
          ripeBerry(m,u,v,k,seed+side);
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
              m.cyl(tip[0],tip[1],a,a+.183,.081-.009*k,.044-.007*k,k%2?col:'#8d6bbe',M.leaf,5);
              // 每一轮小花从下方花萼探出，不留下悬空的套筒。
              const low=[tip[0],tip[1],a-.086],rim=i=>radial(tip,i*TAU/5,.081-.009*k,a-tip[2]);
              for(let i=0;i<5;i++)m.tri(low,rim(i+1),rim(i),k?'#68558f':dark,M.leaf);
            }
          }
        }
      } else {
        beam(m, p, [x, y, z + high], .029, dark);
        if(ready&&!picked)bloom(m,[x,y,z+high],crop,col,seed);
      }
    } else {
      const climbing = plant?.shape === 'vine', high = (climbing ? 4.349 : 2.477) *
        (ready ? 1 : .78)*(.891+.192*rand(seed,5));
      const pt = t => [x + .089 * Math.sin(seed + 8 * t), y * (climbing ? 1 - .91 * t : 1), z + high * t];
      let prev = p;
      for (let i = 0; i < 7; i++) {
        const q = pt((i + 1) / 7), a = seed + i * 2.4;
        beam(m, prev, q, .042, dark, .034, M.leaf, 4);
        if(i===6)beam(m,mix(prev,q,.821),[q[0],q[1],q[2]+.083],.036,dark,.004,M.leaf,4);
        if(crop==='tomato'&&i%2===0)pinnate(m,q,a,.433,.016+i*.064,seed+i,dark,light,false);
        else leaf(m, ...q, a, .386, .179, .134 + i * .077, .21, dark, light);
        if (!climbing) leaf(m, ...q, a + 2.18, .456, .162, .137, .21, dark, light);
        prev = q;
      }
      if(!ready){
        if(['tomato','pepper','eggplant','pea','blueberry'].includes(crop)){
          const t=seed*2.4,p=mix(pt(5/7),pt(6/7),.67),tip=radial(p,t,.193,.046);
          beam(m,p,tip,.021,dark,.015,M.leaf,4);
          bloomSpur(m,tip,t,.144,crop==='tomato'?'#f7ca48':plant?.flw||CREAM,seed);
        }
        return;
      }
      if (crop === 'tea') {
        if(picked)return;
        rosette(m, prev, 5, .33, .836, seed, light, col);
        daisy(m, prev[0], prev[1], prev[2] + .272, .168, CREAM, seed);
        return;
      }
      for (const s of [-1, 1]) {
        if(picked&&s>0)continue;
        // 从看得见的藤节分叉。弯曲的藤只在节上采样，不能直接用弧线中点。
        const frac=((s<0 ? .439 : .771)+.121*rand(seed,s))*7,joint=Math.floor(frac);
        const origin=mix(pt(joint/7),pt((joint+1)/7),frac-joint);
        const X = origin[0]+(.12+.119*rand(seed,8))*s;
        const Y = origin[1]+(y<0?-.171:.171), H=origin[2]-.039-.137*rand(seed,s+4);
        beam(m, origin, [X, Y, H], .023, LEAF, .021, M.leaf, 4);
        if (crop === 'grape' || crop === 'blueberry') {
          beam(m,[X,Y,H+.061],[X,Y,H-.58],.017,dark,.011,M.leaf,4);
          for (let k = 0; k < 6; k++) {
            const r = (6 - k) * .026;
            const fruit=[X+r*Math.cos(k*2.4),Y+r*Math.sin(k*2.4),H-k*.116];
            if(k<4)beam(m,[X,Y,fruit[2]+.048],fruit,.012,dark,.009,M.leaf,3);
            const hue=crop==='grape'?(k%3?'#79517d':'#634977'):(k%3?'#455778':'#66709e');
            m.ball(...fruit,.098,.238,hue,M.flat,3,5);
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
  const earth=['#9e7756','#896042','#784e36','#644631','#48352a'];
  // 小撮土屑、碎叶与雨沟。土块向垄面内收根，不在每个格子放一个正三角锥。
  function tilth(m,site,side,grade,wet){
    const base=earth[grade],seed=site.pk+side*754;
    const level=(x,v)=>.528-.217*(v/.52)**2-.228*(x/2.267)**12;
    for(let j=0;j<11;j++){
      const k=seed*13+j*139,x0=(rand(k,7)-.5)*4.126,v0=(rand(k,3)-.5)*.761;
      if(Math.abs(v0)<.109&&Math.abs((x0+.49)/.983-Math.round((x0+.49)/.983))<.147)continue;
      const rust=shade(base,.59+.373*rand(k,13));
      for(let l=0;l<5;l++){
        const a=l*2.378+k,x=x0+.187*Math.cos(a)*rand(k,l),v=v0+.118*Math.sin(a)*rand(k,l+11);
        const r=.042+.071*rand(k,l+15),y=side*.52+v,z=level(x,v);
        const b=a+.117,cs=Math.cos(b),sn=Math.sin(b);
        const pt=(f,d,h)=>[x+r*(cs*f-sn*d),y+r*(sn*f+cs*d),z+h*r];
        if(l===4){
          const col=wet?'#a57f52':'#c0a076';
          const c=pt(.311,.04,.566),p=pt(.436,-.283,.414);
          m.tri(pt(-1.716,-.15,-.195),p,c,col,M.flat);m.tri(c,p,pt(1.789,.106,.211),shade(col,.813),M.flat);
        }else{
          const top=pt(.077,-.237,.337+.468*rand(l,k+93));
          const s=pt(-.881,-.664,-.346),t=pt(.934,-.478,-.216),u=pt(.236,.724,-.304);
          m.tri(s,t,top,shade(base,1.03),M.soil);m.tri(t,u,top,l%2?rust:shade(base,1.2),M.soil);
          m.tri(u,s,top,shade(rust,.871),M.soil);
        }
      }
    }
    for(let i=0;i<73;i++){
      const x=(rand(seed,i)-.5)*4.228,v=(rand(seed+8,i)-.5)*.819,y=side*.52+v;
      const z=level(x,v),r=.024+.061*rand(i+1,seed);
      const p=[x-r,y,z+.003],q=[x+r,y-.02,z+.022],u=[x+r*.42,y+.029,z+.033];
      m.tri(p,q,u,shade(base,.653+rand(i,seed+13)*.525),M.soil);
    }
  }
  // 水沿两条土垄间的低洼处积起来，浸湿的泥面向外过渡。局部反光保持土色，
  // 不套用按海面标高和天空调色的整片水域材质。
  function seep(m,site,grade){
    const key=3271*site.pk,full=grade===4;
    const height=full?.401:.375,wet=full?'#56493c':'#533e31';
    let last;
    for(let i=0;i<=34;i++){
      const x=(i-17)*.116,v=.014*Math.sin(x*7+key);
      const band=Math.max(0,Math.min(1,(17-Math.abs(i))*.53));
      const width=band*Math.max(.004,(full?.122:.061)+.039*Math.sin(.72*i+key)+.043*(rand(key,i)-.58));
      const surface=.299+band*(height-.299);
      const edge=s=>[x,v+s*width*(.81+.32*rand(key+s,i)),surface-.009*rand(i,key+8)];
      const a=edge(-1),b=edge(1),center=[x,v,surface+.002];
      if(last){
        m.quad(last.a,a,center,last.center,shade(wet,.973+.069*rand(i,key)),M.soil);
        m.quad(last.center,center,b,last.b,shade(wet,1.029+.109*rand(i,key+5)),M.soil);
        const bed=p=>[p[0],p[1],.289];
        m.quad(bed(last.a),bed(a),a,last.a,wet,M.soil);
        m.quad(bed(b),bed(last.b),last.b,b,wet,M.soil);
        if(full&&width>.11&&band===1&&rand(key+7,i)>.526){
          const r=.021+.048*rand(key+19,i);
          m.tri([x-r,v,height+.007],[x+r,v-.016,height+.005],[x,v+.017,height+.008],'#94886d',M.flat);
        }
      }
      last={a,b,center};
    }
  }
  harvest.plot = (m, site, state,o) => {
    if(state?.cover)mulch(m,site,state.cover);
    // 雨后空畦也会吸水。与 COUNTRY.key 使用同一含水档，只在变档时重绘。
    const water=state?.moisture??o.field?.(site.i)?.moisture;
    const grade=Number.isFinite(water)?Math.max(0,Math.min(4,Math.floor(water*5))):state?.wet?3:0;
    const wet=grade>=3,crop=state?.crop;
    for (const side of [-1, 1]) {
      furrow(m, 0, .52 * side, 2.269, .519, .257, .271, earth[grade]);
      tilth(m,site,side,grade,wet);
      for (let j=0;j<4;j++) {
        const x=(j-1.5)*.983,y=side*.533;
        if(!state){
          const key=site.pk+j*187+side*39;
          const p=[x+.094*(rand(key,4)-.5),y+.11*(rand(key,6)-.5),.548-.011*Math.abs(x)],n=12;
          for(let k=0;k<n;k++){
            const q=(i,r,d)=>{
              const a=i*TAU/n,R=r*(.731+.428*rand(i%n,key+7));
              return [p[0]+.12*R*Math.cos(a),p[1]+.079*R*Math.sin(a),p[2]+d+(r?.021*rand(i%n,key):0)];
            };
            const a=q(k,1,.037),b=q(k+1,1,.037);
            m.tri(a,b,q(k,0,.003),shade(earth[grade],.462+.173*rand(key,k)),M.soil);
            m.quad(a,b,q(k+1,1.61,-.043),q(k,1.61,-.043),shade(earth[grade],.818+.227*rand(k,key)),M.soil);
          }
        }
      }
    }
    if(wet)seep(m,site,grade);
    if (!state) return;
    if (['pea', 'tomato', 'grape'].includes(crop) && state.stage >= 2) beanPole(m);
    const n=rowCount(crop);
    // 与 plotFocus 共用通道一侧的植株。拿掉上穗时保留下穗、叶和抽雄花序。
    const pick=o.taken&&state.stage===3?nearPlant(site,crop,...o.work.origin):null;
    m.sway = state.stage > 0 && !['melon', 'pumpkin', 'cabbage'].includes(crop) ? .132 : 0;
    for (const side of [-1, 1]) for (let i = 0; i < n; i++) {
      const {p,seed}=plotPlant(site,i,n,side);
      grow(m,crop,p,state.stage,seed,side===pick?.side&&i===pick.index);
    }
  };
  motion.plot=(m,s,_,o)=>settleMulch(m,s,o);

  // 三种果树的树冠由主枝和短果枝共同决定。静态和采摘层反复走同一套节点。
  const orchards=[
    {bark:'#73503b',summer:['#365f3b','#639142','#a4bc50'],spring:['#628444','#99ba56','#cedd76'],
      autumn:['#8c6335','#c78d39','#daba59'],blossom:'#fff0e5',n:7,span:2.29,h:11.26,width:.37},
    {bark:'#684833',summer:['#335f47','#608544','#94b556'],spring:['#538354','#96ae45','#bad973'],
      autumn:['#8e4936','#bf632e','#e2a050'],blossom:'#fffbdc',n:6,span:1.76,h:11.74,width:.31},
    {bark:'#895441',summer:['#356b51','#5b9958','#a6c268'],spring:['#64904f','#93be63','#d0dd87'],
      autumn:['#a15937','#d48a35','#ecc458'],blossom:'#fa9ab3',n:7,span:2.45,h:11.08,width:.236}
  ];
  function branch(m,pts,radii,col,n=6,seed=4,rings=null) {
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
      if(rings)rings.push(row);
      if(prev)for(let i=0;i<n;i++){
        const k=(i+1)%n;
        face(m,prev[i],prev[k],row[k],M.bark);face(m,prev[i],row[k],row[i],M.bark);
      }
      prev=row;
    }
    const normal=unit(pts.at(-1)[0]-pts.at(-2)[0],pts.at(-1)[1]-pts.at(-2)[1],(pts.at(-1)[2]-pts.at(-2)[2])/Z);
    for(let i=0;i<n;i++)m.triN(pts.at(-1),prev[i].p,prev[(i+1)%n].p,normal,normal,normal,col,col,col,M.bark);
  }
  // 擦痕和青苔直接落在曲干的同一片树皮上。既避开移位的近景贴花，也让侧光沿旧疤的边缘过渡。
  function fruitBark(m,rings,i,winter){
    const n=rings[0].length,col=PP.g3.hex(orchards[i].bark);
    for(let j=0;j<5;j++)for(let k=0;k<n;k++){
      const f=rand(147*i+39*j,k+43),g=rand(i+73,j*21+k),l=(k+1)%n;
      const a=rings[j][k],b=rings[j][l],c=rings[j+1][l],d=rings[j+1][k];
      const at=(u,v,r=.002)=>{
        // 与 branch 使用的对角线一致，跨越对角线的边允许微小起伏。
        const w0=1-Math.max(u,v),w1=Math.abs(u-v),w2=Math.min(u,v),q=u>v?b:d;
        const h=t=>a.p[t]*w0+q.p[t]*w1+c.p[t]*w2+
          (a.n[t]*w0+q.n[t]*w1+c.n[t]*w2)*r*(t===2?Z:1);
        return [h(0),h(1),h(2)];
      };
      const hue=shade(col,.97+.18*g);
      if(f<.686){
        // 桃干平滑，横向皮孔稀疏。梨干细鳞，苹果树干有更长的纵裂。
        const peach=i===2,seam=peach?.231:i===1?.108:.065;
        const x=.362+.269*g,y=.437+.167*f,h=peach?.042:i===1?.207:.321;
        const A=at(x-seam,y-.23*h),B=at(x+seam,y+.27*h),C=at(x-.046,y-h),D=at(x+.061,y+h);
        const mid=at(x,y,.007);
        m.tri(A,C,mid,shade(hue,.743),M.bark);
        m.tri(C,B,mid,shade(hue,.822),M.bark);
        m.tri(B,D,mid,shade(hue,1.172),M.bark);
        m.tri(D,A,mid,shade(hue,.89),M.bark);
      }
      if(j>2||a.n[1]>.322||g>.769)continue;
      // 低处背阴面保留一层灰绿色地衣，向上稀疏。
      const light=winter?'#878775':'#848d60',dark=winter?'#60624e':'#536340';
      const u=.312+.361*f,v=.214+.532*g;
      const moss=(x,y,r)=>at(u+x*(.87+.18*f),v+y*(.521+.742*g),r);
      const cap=moss(0,0,.011),N=moss(-.097,.258,.001),T=moss(.163,.091,.003),
        B=moss(.238,-.044,.001),S=moss(.076,-.168,.001),L=moss(-.256,-.027,.003);
      m.tri(cap,T,N,dark,M.bark);m.tri(cap,N,L,light,M.bark);m.tri(cap,L,S,dark,M.bark);
      m.tri(cap,S,B,dark,M.bark);m.tri(cap,B,T,light,M.bark);
      if(g<.375)m.tri(moss(-.281,.249,.003),moss(-.232,.149,.002),moss(-.196,.222,.004),light,M.bark);
    }
    // 老枝在靠近主干处截断，圆形愈伤组织微凸，深浅两圈截面和树皮相接。
    for(const [j,k]of [[1,(i*4+1)%n],[2,(i*3+8)%n],[3,(i+11)%n]]){
      const a=rings[j][k],b=rings[j+1][k],u=mix(a.p,b.p,.48),v=mix(a.n,b.n,.48);
      const end=[u[0]+.112*v[0],u[1]+.112*v[1],u[2]+.159];
      const stem=[u[0]-.079*v[0],u[1]-.079*v[1],u[2]-.049];
      leverRod(m,stem,end,.118,shade(col,.84),.082,M.bark,8,true);
      const mid=mix(stem,end,1.055);
      leverRod(m,end,mid,.076,shade(col,1.32),.061,M.bark,8,true);
      leverRod(m,mid,mix(stem,end,1.071),.036,shade(col,1.052),.034,M.bark,7,true);
    }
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
  // 一块系在叉枝下的果木牌。休果期也能看懂每行种的是什么，取景时牌面和树干同属这一株。
  function fruitTag(m,i){
    const a=i===2?Math.SQRT1_2:0,b=i===2?-a:1,z=i===1?3.431:4.386;
    const p=(u,v,h)=>[u*b+v*a,-u*a+v*b,z+h-.072*u];
    const slit=(x,y,t)=>p(x,y,t+.036);
    for(const h of [-.36,.321]){
      let last;
      for(let j=0;j<=18;j++){
        const t=j*Math.PI/9,d=.411-.056*Math.sin(t*2);
        const q=p(d*Math.cos(t),d*Math.sin(t),h);
        if(last)beam(m,last,q,.029,'#c8a36b',.028,M.flat,5);
        last=q;
      }
      for(const side of [-1,1])beam(m,p(.21*side,.317,h),p(.549*side,.472,h),.031,'#b88758',.033,M.flat,5);
    }
    const shape=[[-.671,-.509],[-.557,-.704],[.524,-.704],[.676,-.538],[.675,.507],[.547,.711],[-.556,.711],[-.669,.491]];
    const front=shape.map(([u,h])=>p(u,.532,h)),rear=shape.map(([u,h])=>p(u,.423,h));
    for(let j=0;j<shape.length;j++){
      const k=(j+1)%shape.length;
      m.quad(rear[j],rear[k],front[k],front[j],'#69482e',M.plank);
      m.tri(p(0,.532,0),front[k],front[j],'#bd8b59',M.plank);
      m.tri(p(0,.423,0),rear[j],rear[k],'#905f3d',M.plank);
      beam(m,front[j],front[k],.019,'#875632',.022,M.plank,5);
    }
    // 压印果子的半剖面，中心略凸。避开贴到木头上的写实图片。
    const hue=['#aa503b','#d2a447','#c97157'][i],rows=fruitProfile[i];
    const at=(s,[w,h])=>slit(s*w*.172,.557,h*.414-.097);
    for(let j=1;j<rows.length;j++){
      const B=rows[j-1],C=rows[j];
      for(const side of [-1,1]){
        const x=slit(0,.584,B[1]*.414-.097),y=slit(0,.584,C[1]*.414-.097);
        const t=shade(hue,(side===1?.982:1.171)-.02*j);
        m.quad(x,at(side,B),at(side,C),y,t,M.flat);
      }
    }
    beam(m,p(.018,.554,.187),p(.062,.563,.545),.022,'#63402d',.016,M.bark,4);
    m.quad(p(.038,.57,.343),p(-.013,.57,.559),p(-.181,.56,.566),p(-.109,.57,.398),'#526044',M.flat);
    for(const sign of [-1,1]){
      for(const v of [-.148,0,.148]){
        const x=.429*sign+v*.274*sign;
        beam(m,p(x,.55,v-.052),p(x+.061*sign,.549,v+.026),.013,'#785230',.012,M.flat,4);
      }
      for(const h of [-.36,.321])leverRod(m,p(sign*.549,.501,h),p(sign*.549,.569,h),.03,'#886140',.023,M.metal,6,true);
    }
  }
  // 树盘的内唇托住护根料，外侧散进泥地。每条主根各自入土，积雪只留在朝上的木皮褶里。
  function orchardFoot(m,s,base,bark,winter,h,level){
    const seed=s.pk,up=[0,0,1],z0=level(s.u,s.v);
    const ground=p=>h(s.u+p[0],s.v+p[1])-z0;
    const dirt=winter?'#79604b':'#85623d',rim=winter?'#c8d6dc':'#9f9c55';
    const n=31,center={p:[0,0,.144],n:up,c:'#59402e'};
    let prev;
    for(let j=0;j<4;j++){
      const row=[];
      for(let k=0;k<n;k++){
        const a=k*TAU/n+.084*j;
        const wave=.122*Math.sin(3*a+seed)-.115*Math.cos(5*a+s.i)+.176*(rand(seed,k)-.5);
        const r=[.53,1.061,1.381,1.544][j]+wave*(j===0?.37:1);
        const p=radial([0,0,0],a,r),wet=rand(seed+k,36);
        const bank=winter&&j>=2&&wave>.003;
        p[2]=ground(p)+[.122,.049,.039,-.052][j]+wet*.026+(bank&&j===2?.056:0);
        const c=j===3||bank?rim:j===0?'#5d4536':dirt;
        row.push({p,n:up,c:shade(c,.868+.253*wet)});
      }
      for(let k=0;k<n;k++){
        const l=(k+1)%n;
        if(!prev)face(m,center,row[k],row[l],M.soil);
        else{
          const mt=winter&&j===3?M.snow:M.soil;
          face(m,prev[k],row[k],row[l],mt);
          face(m,prev[k],row[l],prev[l],mt);
        }
      }
      prev=row;
    }
    for(let j=0;j<8;j++){
      const b=seed*11+j,a=j*2.4+s.i+.209*(rand(b,1)-.5);
      const bend=.575*(rand(b,2)-.5),k=.826+.272*rand(b,3);
      const p=radial(base,a,.235,.019+.254*rand(b,9));
      const q=radial(p,a+bend,.361*k),r=radial(q,a-bend,.312*k),t=radial(r,a+bend,.357*k);
      q[2]=ground(q)+.365+.181*rand(b,12);
      r[2]=ground(r)+.021+.118*rand(b,14);
      t[2]=ground(t)-.144;
      const root=[],width=.18+.044*rand(b,4);
      branch(m,[p,q,r,t],[width,width*.737,.068,.021],bark,7,b,root);
      // 侧根在木瘤下方分出，末端埋入土，不让白色三角面从树根伸到人行道上。
      if(rand(b,7)>.408){
        const f=radial(q,a+(j%2?1:-1)*.918,.274),g=radial(f,a+.32,.291);
        f[2]=ground(f)+.067;g[2]=ground(g)-.081;
        branch(m,[mix(q,r,.17),f,g],[.061,.049,.014],bark,5,b);
      }
      if(winter){
        for(let u=0;u<3;u++){
          const row=root[u].map(({p,n},l)=>{
            const z=u===0?-.076:u===2?.019:.029+.043*rand(b,l+61);
            return {p:[p[0],p[1],p[2]+z],n,c:u===1?'#eaf2f4':'#c8d8e4'};
          });
          if(u)for(let l=0;l<row.length;l++){
            const next=(l+1)%row.length;
            if((row[l].n[2]+row[next].n[2])*.5<.633)continue;
            face(m,prev[l],prev[next],row[next],M.snow);
            face(m,prev[l],row[next],row[l],M.snow);
          }
          prev=row;
        }
      }else{
        m.sway=.125;
        rosette(m,radial(r,a+.144,.178,.027-r[2]+ground(r)),5,.437,.587,j);
        m.sway=0;
      }
    }
  }
  fixtures.fruit=(m,s,state,o,h)=>{
    const {i}=s,spec=orchards[i],{bark,width}=spec,{trunk,limbs,buds}=skeleton(s);
    const winter=o.snowy||o.season==='winter',spring=o.season==='spring',autumn=o.season==='autumn';
    const colors=spec[o.season]||spec.summer;
    orchardFoot(m,s,trunk[1],bark,winter,h,o.fixtureHeight||h);
    const radii=[.577,.455,.351,.332,.303,.236,.16,.121,.038],rings=[];
    branch(m,trunk,radii,bark,13,i+1,rings);
    fruitBark(m,rings,i,winter);
    fruitTag(m,i);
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
  function pomes(m,x,y,z,i,stage,seed,autumn,lifted=false) {
    const r=pomeSize(stage,seed),n=i===2?22:18;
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
    if(!lifted)fruitLeaf(m,x,y,z,i,stage,seed,autumn);
  }
  function fruitLeaf(m,x,y,z,i,stage,seed,autumn){
    const r=pomeSize(stage,seed),cols=autumn?orchards[i].autumn:orchards[i].summer;
    leaf(m,x,y,z+.076,seed,r*1.732,r*.625,.176,.194,cols[1],cols[2]);
  }
  function winterLoad(s,j){
    // 两吊浅篮朝向采果的小径。篮背的双股吊绳靠里，为向外的取用口留出一只夹头的宽度。
    const angle=j?(s.i===2?-TAU/8:-TAU/4):TAU/4;
    const r=.431,bottom=8.263+.086*j,origin=radial([0,0,bottom],angle,1.918);
    const floor=radial(origin,angle+TAU/4,j?.211:-.28);
    const lip=[floor[0],floor[1],bottom+1.411*r];
    // 桃树的背篮朝东南斜挂。第一颗挨着软衬边缘，给沿小径伸进来的竹夹留出开口。
    const front=j&&s.i===2?.362:.254;
    return {r,floor,lip,angle,pick:radial(lip,angle,front,.302)};
  }
  function winterFruit(m,p,a,kind,i,j){
    const hue=['#c35b44','#d0a65f','#d88a61'][kind];
    m.ball(...p,.135,.311,shade(hue,.89+.061*i),M.flat,5,8);
    beam(m,radial(p,0,0,.251),radial(p,a,.034,.353),.014,'#68492b',.01,M.plank,4);
    if(i===j)m.ball(...radial(p,a,.02,.304),.071,.034,'#eaece5',M.snow,3,6);
  }
  harvest.fruit=(m,s,state,o)=>{
    const stage=state?.stage||0;
    if(state?.cover)mulch(m,s,state.cover);
    if(!stage)return;
    const {buds}=skeleton(s);
    // 先摘下靠近玩家的低枝上那颗。暂未碰到的果实保留到整篮收完，冬天从果兜里取。
    const [x0,y0]=o.work?.origin||[s.u,s.v];
    const picked=o.taken&&stage===3?nearFruit(s,buds,x0,y0,o.season==='winter'):null;
    if(o.season==='winter'){
      // 冬日不在裸枝上开花结果。靠近采摘处的短杈悬着两只防潮果兜，果箱仍留在分装台。
      if(stage===3)for(const [j,{stem}] of buds.slice(-2).entries()){
        const {floor,lip,r,pick,angle}=winterLoad(s,j);
        basket(m,...floor,r,'#b8874e',false);
        const tie=radial(lip,angle,-.096,1.43);
        beam(m,stem[2],tie,.053,'#885736',.038,M.bark,6);
        beam(m,[.164,.032,9.21],tie,.063,'#775137',.045,M.plank,6);
        for(const side of [-1,1]){
          const rope=radial(lip,angle+side*1.792,r,-.046);
          beam(m,rope,tie,.014,'#a37749',.012,M.bark,4);
          const a=angle+side*2.306;
          winterFruit(m,radial(lip,a,.247,.177),a,s.i,side+1,j);
        }
        if(picked?.stem!==stem)winterFruit(m,pick,angle,s.i,1,j);
      }
      return;
    }
    m.sway=.127;
    for(const {stem,a,seed} of buds){
      const tip=stem[2],p=radial(tip,a,.093,-.262-.182*rand(seed,18));
      beam(m,tip,p,.025,'#856039',.017,M.bark,5);
      if(picked?.stem===stem){
        fruitLeaf(m,...p,s.i,stage,seed,o.season==='autumn');
        continue;
      }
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
    settleMulch(m,s,o);
    const bloom = state?.stage === 1;
    if (o.snowy || (!bloom && o.season !== 'autumn')) return;
    const col = bloom ? ['#f7e0c6','#fff4d9','#f3b6c4'][s.i] : ['#dbab5a','#d4873d','#c07642'][s.i];
    m.pk(PP.g3.PICK_THROUGH);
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
    const color = s.i ? '#805446' : '#4b655f';
    for (const x of [-.646, .646]) for (const y of [-.458, .458])
      m.box(x - .089, y - .096, -.075, x + .089, y + .096, 1.14, NUT, M.plank);
    m.box(-.881, -.653, .928, .881, .825, 1.184, OAK, M.plank, HONEY);
    for (let j = 0; j < 3; j++) {
      const z = 1.171 + j * 1.046;
      m.box(-.787, -.582, z, .787, .582, z + .981, j === 1 ? '#c39863' : '#d6ba89', M.plank);
      m.box(-.802, -.608, z + .974, .802, .606, z + 1.053, OAK, M.plank);
      m.box(-.804, -.271, z + .42, -.788, .271, z + .616, NUT, M.plank);
      for (const x of [-.734, .734]) m.box(x - .056, .586, z, x + .056, .668, z + .99, color, M.plank);
    }
    for(const side of [-1,1]){
      const x=side*.798;
      for(const t of [-1,1])beam(m,[x,t*.512,1.002],[x,t*.169,1.846],.045,NUT);
      for(let j=0;j<3;j++){
        const z=1.282+j*1.046;
        for(const y of [-.417,.463])leverRod(m,[side*.776,y,z+.424],[side*.798,y,z+.424],.028,IRON,.024,M.metal,6,true);
        m.box(x-.024,-.18,z+.222,x+.031,.18,z+.461,NUT,M.plank);
        m.box(x-.038,-.223,z+.456,x+.034,.223,z+.528,HONEY,M.plank);
      }
    }
    m.box(-.486, .567, 1.183, .486, .596, 1.516, NUT);
    m.box(-.577, .583, 1.078, .577, .912, 1.214, color, M.plank);
    m.box(-.88,-.704,4.206,.88,.765,4.336,NUT,M.plank);
    littleRoof(m, .862, .769, 4.309, 1.347, color, NUT, '#c99253', o.snowy);
    m.disc(0, .781, 4.718, .116, 'v', NUT, M.plank, 10);
    m.box(-.427, .576, 2.203, .427, .629, 4.094, NUT, M.plank);
    for (let j = 0; j < 3; j++) m.disc(0, .633, 2.539 + .582*j, .13, 'v', '#805937', M.flat, 6);
    // 蜂路朝前，背面留一扇能看见蜜色的检查窗。
    for (const x of [-.719,.719]) m.box(x-.059,-.668,1.166,x+.059,-.588,4.262,color,M.plank);
    m.box(-.564,-.647,2.25,.564,-.583,3.996,color,M.plank);
    m.box(-.486,-.665,2.397,.486,-.638,3.844,NUT,M.plank);
    for (const x of [-.531,.531]) m.disc(x,-.652,3.157,.033,'v',CREAM,M.metal,6);
    // 西侧检蜜槽。用两枚三角托架托住小釉盏，铜槽从箱侧筛板下方引出，避开正面蜂路。
    const [x,y,z]=nectarDish;
    for(const side of [-1,1]){
      const t=y+.227*side;
      beam(m,[-.783,t,z-.912],[x-.156,t,z-.378],.053,NUT,.045,M.plank,6);
      beam(m,[-.784,t,z-.377],[x-.171,t,z-.377],.048,OAK,.045,M.plank,6);
    }
    m.box(x-.31,y-.342,z-.354,-.782,y+.342,z-.261,HONEY,M.plank);
    for(const [b,B,d,e,c,v] of [[-.262,-.209,.206,.221,NUT,M.plank],[-.21,-.072,.211,.302,JADE,M.flat],
      [-.076,.066,.297,.312,JADE,M.flat],[.064,.102,.31,.317,COPPER,M.metal],
      [.102,.109,.317,.284,CREAM,M.flat],[.109,-.165,.284,.224,'#8f4c24',M.flat]]){
      m.cyl(x,y,z+b,z+B,d,e,c,v,14,false);
    }
    m.cyl(x,y,z-.177,z-.153,.219,.232,'#78452c',M.flat,14);
    leverRod(m,[-.782,y,z+.514],[x+.267,y,z+.426],.072,COPPER,.068,M.metal,8,true);
    leverRod(m,[x+.267,y,z+.453],[x+.219,y,z+.312],.066,COPPER,.046,M.metal,8,true);
  };
  harvest.hive = (m, s, state) => {
    if (state?.stage !== 3) return;
    const [xx,yy,zz]=nectarDish;
    m.cyl(xx,yy,zz-.155,zz,.224,.247,'#e49a36',M.flat,14);
    for(let i=0;i<4;i++){
      const p=radial([xx,yy,zz+.001],i*1.7,.146);
      m.disc(...p,.008+.012*rand(i,93),'z',i%2?CREAM:'#ffcd66',M.flat,6);
    }
    for (const x of [-.215, 0, .215]) for (let j = 0; j < (x ? 2 : 3); j++)
      m.disc(x, .647, 2.536 + .582 * j + (x ? .288 : 0), .131, 'v', j % 2 ? '#ffd976' : BEESWAX, M.flat, 6);
    for (let j=0;j<4;j++) {
      const x=(j-1.5)*.225;
      m.box(x-.097,-.689,2.458,x+.097,-.664,3.641+rand(j,s.pk)*.161,j%2 ? '#e9a646' : '#efc05f',M.flat);
      m.disc(x,-.698,3.433,.045,'v',CREAM,M.flat,6);
    }
  };
  // 花托相对巢底的位置同时决定花茎长度和落蜂点。每只蜂都有自己的花。
  const nectar=[[1.008,1.44,2.014,'#e6aca2'],[1.216,1.974,2.47,'#f1d8ad'],[1.526,1.549,2.134,'#dcb6b3']];
  function beeBorder(m,s,h,level,fall){
    const z=level(s.u,s.v);
    for(let i=0;i<nectar.length;i++){
      const [dx,dy,H,col]=nectar[i],seed=s.pk+i*189;
      const x=s.u+dx,y=s.v+dy,a=s.u+1.24+(dx-1.24)*.412,b=s.v+1.55+(dy-1.55)*.405;
      const root=[a,b,h(a,b)-.056],knuckle=[(a+x)*.5,(b+y)*.5+.076,z+H*.654],top=[x,y,z+H];
      const light=fall?'#b3a05e':'#91a85a',stem=fall?'#756a46':'#5b763f';
      beam(m,root,knuckle,.019,stem,.014,M.leaf,5);
      beam(m,knuckle,top,.015,light,.012,M.leaf,5);
      for(let j=0;j<3;j++){
        const f=j===2?1:.172+.346*j,k=seed+j*2.4;
        const base=root.map((p,l)=>p+(knuckle[l]-p)*f);
        leaf(m,...base,k,.326-.035*j,.083,.294,.108,stem,light);
      }
      daisy(m,...top,.166,fall?'#d4a069':col,seed,7,'#ac723d',.052);
      m.cyl(x,y,z+H+.057,z+H+.124,.059,.052,BEESWAX,M.flat,7,true);
    }
  }
  // 尾尖到口器，一整圈蜂腹、蜜带、绒胸与深色的头。静止轮廓供六只蜜蜂共用。
  const beeBody=(()=>{
    const rings=[[-.068,0,-.008,'#604032'],[-.053,.016,-.004,'#e4aa49'],[-.037,.022,0,'#624137'],
      [-.024,.023,0,'#f3c967'],[-.01,.017,.002,'#815139'],[.012,.025,.005,'#d79a43'],
      [.032,.017,.004,'#563732'],[.045,.019,.004,'#473031'],[.06,0,0]];
    const points=[];
    const profile=rings.map(([x,r,z])=>Array.from({length:r?5:1},(_,i)=>{
      const a=i*TAU/5;
      return points.push([x,r*Math.sin(a),z+r*Math.cos(a)])-1;
    }));
    const faces=[];
    for(let k=1;k<profile.length;k++){
      const a=profile[k-1],b=profile[k],c=rings[k-1][3];
      for(let i=0;i<5;i++){
        const j=(i+1)%5;
        if(a.length>1)faces.push([a[i],b[i]??b[0],a[j],c]);
        if(b.length>1)faces.push([b[i],b[j],a[j]??a[0],c]);
      }
    }
    return {faces,points};
  })();
  motion.hive = (m, s, state, o) => {
    if(o.work?.pk===s.pk&&o.work.service){
      const [x,y,z]=nectarDish,f=o.progress||0;
      const b=band((f-.228)/.073)*band((.48-f)/.128);
      if(b)for(let i=0;i<4;i++){
        const p=radial([x,y,z+.005*b],i*1.62,.146*b);
        m.ball(...p,.013*b,.031*b,'#ffe8a2',M.flat,3,5);
      }
    }
    if (o.insects === false || o.snowy || o.phase === 'night') return;
    m.pk(PP.g3.PICK_THROUGH);
    const t=o.t||0,foot=.04*Z+.001,board=1.214+foot;
    for (let i = 0; i < 3; i++) {
      // 巢门有一小块落脚板。沿花篱一侧上升，低头绕回，避开西侧的采蜜通道。
      // 三只蜂错峰赴花，飞行方向取曲线切线，转弯时不突然掉头。
      const phase=t*(1.42+s.i*.113)+i*TAU/3+s.i,a=phase-.411*Math.sin(2*phase);
      const si=Math.sin(a),co=Math.cos(a),f=(1-co)*.5,bow=si*si;
      const [X,Y,W]=nectar[i],x=.084+(i-1)*.074,L=X-x,B=Y-.819,R=W+.124+foot-board;
      const loft=1.123+.167*i+.183*Math.sin(a*3+i);
      const u=x+L*f+.222*si,v=.819+B*f-.161*si,z=board+f*R+bow*loft;
      const U=.5*L*si+.222*co,V=.5*B*si-.161*co,H=(.5*si*R+2*si*co*loft+.549*bow*Math.cos(a*3+i))/Z;
      const d=Math.hypot(U,V),dx=U/d,dy=V/d,tilt=.55*Math.atan2(H,d)*Math.min(1,3*bow);
      const c=Math.cos(tilt),q=Math.sin(tilt);
      const point=([x,y,w])=>[u+dx*(c*x-q*w)-dy*y,v+dy*(c*x-q*w)+dx*y,z+Z*(q*x+c*w)];
      const body=beeBody.points.map(point);
      for(const [A,B,C,col]of beeBody.faces)m.tri(body[A],body[B],body[C],col,M.flat);
      const flap=(.46+.53*Math.sin(41*t+i*1.437))*(.41+.59*Math.min(bow*4,1));
      const span=.082*Math.cos(flap),rise=.082*Math.sin(flap);
      for(const k of [-1,1]){
        const p=(x,y,w)=>point([x,k*y,w]);
        const root=p(.018,.009,.016),edge=p(.031,span*.72,.025+rise*.71);
        const tip=p(.015,span,.027+rise),back=p(-.012,span*.924,.023+rise*.93);
        const fold=p(-.022,span*.47,.024+rise*.48);
        const wing=(a,b,col)=>k<0?m.tri(root,b,a,col):m.tri(root,a,b,col);
        wing(edge,tip,'#f1eac9');
        wing(tip,back,'#d0dfdb');
        wing(back,fold,'#acbfbe');
        wing(fold,p(-.008,.008,.011),'#9baeb4');
        m.tri(p(.011,.014,-.006),p(-.017,.027,-.04),p(-.004,.013,-.009),'#543931');
        m.tri(p(.022,.015,-.004),p(.034,.021,-.04),p(.012,.013,-.007),'#654439');
      }
    }
  };

  // 朝南的巢箱留着低门，铺实干草，鸡蛋在收取前后直接可辨。
  fixtures.nest = (m, s, state, o) => {
    for (const x of [-.889, .889]) for (const y of [-.582, .582])
      m.box(x - .112, y - .112, -.082, x + .112, y + .112, 1.406, NUT, M.plank);
    m.box(-1.045, -.763, .632, 1.045, .793, 1.165, OAK, M.plank, HONEY);
    const eave='#664432',wall='#c49765',lath='#76513a',sill='#b07b49';
    m.box(-1.022,-.769,1.166,1.022,-.596,4.586,wall,M.plank);
    for(const h of [1.382,2.238,4.269]){
      m.box(-1.067,-.804,h,1.073,-.741,h+.184,eave,M.plank);
    }
    for(const i of [-1,1]){
      const x=i*.939;
      m.box(x-.092,-.702,1.131,x+.092,.664,4.557,wall,M.plank);
      m.box(x-.121,.593,1.065,x+.121,.754,4.611,eave,M.plank);
      m.box(x-.121,-.783,1.065,x+.121,-.608,4.616,eave,M.plank);
      beam(m,[x,.739,3.219],[x*.438,.739,4.417],.078,lath);
      beam(m,[x*.831,-.813,2.281],[x*.486,-.812,4.286],.069,lath);
      for(const z of [1.213,2.178,3.831,4.372]){
        m.box(x-.129,-.712,z,x+.126,.691,z+.207,lath,M.plank);
      }
      for(let j=0;j<4;j++){
        const y=j*.277-.381;
        m.box(x-.098,y-.066,1.427,x+.098,y+.076,2.21,sill,M.plank);
      }
      m.disc(x+i*.096,.037,2.978,.327,'u',lath,M.plank,18);
      m.disc(x+i*.104,.037,2.978,.284,'u','#deb57a',M.plank,18);
      m.disc(x+i*.112,.037,2.978,.247,'u','#392e23',M.plank,18);
      for(const v of [-.151,0,.151]){
        const s=Math.sqrt(.251**2-v*v);
        beam(m,[x+i*.133,.037+v,2.978-s*Z],[x+i*.133,.037+v,2.978+s*Z],.017,IRON,.017,M.metal,5);
      }
      beam(m,[x+i*.136,-.213,2.979],[x+i*.136,.285,2.979],.023,sill);
      leverRod(m,[x,.741,3.758],[x,.767,3.758],.039,'#927344',.032,M.metal,7,true);
    }
    m.box(-.451,-.847,2.539,.45,-.762,3.991,NUT,M.plank);
    for(let j=0;j<6;j++){
      const x=j*.138-.403;
      m.box(x,-.872,2.596,x+.104,-.831,3.914,j%2?OAK:sill,M.plank);
    }
    for(const h of [2.704,3.699])m.box(-.439,-.889,h,.442,-.858,h+.087,eave,M.plank);
    littleRoof(m,1.022,.779,4.539,1.906,'#735e4e',eave,'#bf8e59',o.snowy);
    m.box(-1.113,.57,4.212,1.111,.796,4.59,lath,M.plank);
    m.box(-1.034,.608,4.146,1.038,.839,4.284,sill,M.plank);
    m.box(-1.03,.692,1.106,1.03,.827,1.533,lath,M.plank);
    // 山墙上方的蜂蜡色木盾压住中柱，三瓣穗浮在木纹面前，穗梗在盾背穿榫。
    leverRod(m,[0,.766,5.284],[0,.878,5.284],.244,eave,.247,M.plank,20,true);
    leverRod(m,[0,.874,5.284],[0,.894,5.284],.213,'#a67a46',.212,M.plank,20,true);
    leverRod(m,[0,.889,5.284],[0,.906,5.284],.173,'#485542',.181,M.flat,18,true);
    beam(m,[0,.915,4.937],[0,.914,5.527],.012,OCHRE,.009,M.flat,5);
    for(let j=0;j<3;j++)for(const s of [-1,1]){
      const h=5.012+j*.142,w=s*(.132-.018*j);
      m.quad([0,.916,h],[w*.765,.917,h+.079],[w,.917,h+.245],[w*.212,.917,h+.178],j===1?'#edc587':'#cf9d5c',M.flat);
      m.tri([0,.916,h],[w*.744,.919,h+.129],[w,.917,h+.245],'#fbdea6',M.flat);
    }
    // 两侧旧立柱压细边，立柱与挑出的檐板底部有木托。外侧收口不占喂养的开口。
    for(const k of [-1,1]){
      const u=.973*k;
      m.box(u-.09,.72,1.321,u+.091,.815,4.168,'#78452d',M.plank);
      for(const h of [1.612,3.492,3.912]){
        m.box(u-.114,.749,h,u+.118,.823,h+.088,'#624330',M.plank);
        leverRod(m,[u,.801,h+.046],[u,.842,h+.045],.031,'#b58c61',.022,M.metal,7,true);
      }
      beam(m,[k*.78,.749,3.829],[k*.603,.791,4.214],.051,sill,.054,M.plank,6);
      const b=[k*1.019,.802,4.191];
      beam(m,b,[k*1.107,.901,3.273],.018,'#544635',.014,M.bark,4);
      for(let j=0;j<(k===1?6:4);j++){
        const f=j/7,p=[k*(1.019+.088*f),.802+.099*f,4.191-.918*f];
        leaf(m,...p,k>0?-.879+j*1.778:2.55+j*1.71,.123+.054*rand(j,12),.073,-.213,.092,
          o.snowy?'#60726b':j%2?'#667b44':'#51643d','#b5ae68');
      }
    }
    // 底板分三片，夹板接缝和内沿可从低视角看见。
    for(let j=0;j<3;j++){
      const x=-.839+j*.56;
      m.box(x,-.593,1.101,x+.544,.711,1.209,['#826140','#785131','#9c6840'][j],M.plank);
    }
    m.box(-.917,.792,1.428,.921,.864,1.524,'#ab7542',M.plank);
    // 柳编底盘承托两枚蛋。每股压上一股，空窝能看见放射状经条和弯曲的丝草。
    const a0=.071;
    const reed=(a,r,h,k=0)=>[Math.cos(a)*(r+k),.103+Math.sin(a)*(r*.817+k),h];
    m.ball(0,.085,1.376,.596,.333,'#995b2e',M.soil,5,15);
    for(let j=0;j<32;j++){
      const a=a0+j*TAU/32,b=a+TAU/32;
      const rim=t=>1.798+.057*Math.cos(t*3)+.047*Math.sin(t*5)+.065*Math.sin(t);
      const face=(a,t,over=0)=>reed(a,.481+.187*t,1.207+(rim(a)-1.207)*t,over);
      m.quad(face(a,0),face(b,0),face(b,1),face(a,1),j%2?'#835434':'#754624',M.flat);
      m.quad(face(a,1),face(b,1),reed(b,.473,1.497),reed(a,.473,1.497),'#86562e',M.flat);
      for(let v=0;v<4;v++){
        const t=.049+v*.229,r=((j+v)%2?.021:.006);
        const col=['#a06832','#bf8847','#b07e43','#d1a365'][(j+v*3)%4];
        m.quad(face(a,t,r),face(b,t,.027-r),face(b,t+.162,.029-r),face(a,t+.162,r+.002),col,M.flat);
      }
      if(!(j%2))beam(m,face(a,.046,.016),face(a,.994,.026),.015,'#cb964c',.012,M.flat,4);
      for(let t=0;t<2;t++){
        const peak=t?.043:0;
        const side=(t^(j%2))?.028:-.028;
        beam(m,reed(a,.656,rim(a)+peak,side),reed(b,.656,rim(b)+peak,-side),
          .027,t?'#d4a053':'#a77236',.029,M.flat,5);
      }
    }
    for(let j=0;j<84;j++){
      const a=j*2.399,r=.24+rand(j,4)*.401,l=.121+rand(j,6)*.361;
      const z=1.671+.182*(r-.244)+.089*rand(j,7),v=rand(j,47)-.5;
      const A=reed(a-l,r*.759,1.511+v*.157),B=reed(a,r,z),C=reed(a+l,r+.087,1.71+v*.152);
      const d=[.015*Math.cos(a),.016*Math.sin(a),.013],top=B.map((q,i)=>q+d[i]);
      const col=['#cc8f43','#d6a357','#a57537','#e7c47d','#ecd091'][j%5];
      m.tri(A,B,top,col,M.flat);m.tri(B,C,top,shade(col,1.083),M.flat);
    }
    // 蛋下的软草是窝的一部分，收走两枚后仍在。
    for(const side of [-1,1]){
      const [x,y]=nestEgg(side);
      const point=(a,r,h)=>[x+Math.cos(a)*r,y+Math.sin(a)*r,h];
      for(let j=0;j<7;j++){
        const a=j*TAU/7+.124*side,R=.079+.02*rand(j,19+side);
        const A=point(a-.217,.029,1.679),B=point(a,R,1.731+.03*rand(j,3)),C=point(a+.763,R+.052,1.644);
        m.quad(A,B,C,point(a+.048,R-.012,B[2]-.022),j%2?'#c28c47':'#e8bf72',M.flat);
      }
    }
  };
  harvest.nest = (m, s, state,o) => {
    if(state?.bedded)mulch(m,s,'fieldMulch');
    if (state?.stage !== 3) return;
    // 每日两枚，窝内数量与入包一致。壳顶略收窄。
    for (const side of [-1,1]) {
      if(o.taken>=(side<0?1:2))continue;
      eggHull(m,nestEgg(side),side);
    }
  };
  function eggHull(m,[x,y,z],side){
    const c=side<0?'#edc390':'#fff4d6';
    shell(m,x,y,[[1.494,.046,shade(c,.83)],[1.582,.127,shade(c,.87)],[1.837,.192,shade(c,.943)],
      [2.003,.197,c],[2.122,.186,c],[2.379,.149,c],[2.539,.094,c],[2.592,.044,c],[2.606,.021]]
      .map(([h,r,t])=>[z+(h-2.003)*eggRatio,r*eggRatio,t]),15);
    for(let i=0;i<13;i++){
      const a=TAU*rand(i,79),h=2.137+rand(i,78)*.217,r=.187-(h-2.122)*.145;
      const chip=(t,b)=>[x+Math.cos(t)*(r-.145*b)*eggRatio,y+Math.sin(t)*(r-.145*b)*eggRatio,z+(h+b-2.003)*eggRatio];
      m.tri(chip(a-.063,0),chip(a+.061,-.012),chip(a,.021),shade(c,.76),M.flat);
    }
  }
  motion.nest=(m,s,_,o)=>settleMulch(m,s,o);
  fixtures.trough = m => {
    // 铺了洗净的棉巾，挤好的牛奶盛在矮桶里，和牛嘴隔开。
    const braces=[];
    for (let i=0;i<3;i++) {
      const a=i*TAU/3+.36, c=Math.cos(a), s=Math.sin(a);
      const foot=[-2.03+c*.309,s*.309,-.091],pin=[-2.03+c*.193,s*.193,1.212];
      leverRod(m,foot,pin,.063,OAK,.054,M.plank,6,true);
      leverRod(m,foot,mix(foot,pin,.268),.069,NUT,.069,M.plank,6,true);
      braces.push(mix(foot,pin,.412));
    }
    for(let j=0;j<3;j++)leverRod(m,braces[j],braces[(j+1)%3],.039,NUT,.034,M.plank,5);
    m.cyl(-2.03,0,1.049,1.153,.359,.374,NUT,M.plank,7);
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
      if(s>0){
        m.box(-l, w-.067, 2.362, l, w+.067, 2.614, HONEY, M.plank);
        m.quad([-l,.299,.673],[l,.299,.673],[l,w,2.428],[-l,w,2.428],'#a77442',M.plank);
      }else{
        // 牛一侧中央向外展开，口缘压低一掌，避免低头时下颚穿过背板。
        const rim=[[-l,-w,2.49],[-1.101,-w,2.49],[-.677,-.847,1.912],
          [.677,-.847,1.912],[1.101,-w,2.49],[l,-w,2.49]];
        for(let j=1;j<rim.length;j++){
          const a=rim[j-1],b=rim[j];
          m.quad([b[0],-.299,.673],[a[0],-.299,.673],a,b,j%2?'#a77442':'#906139',M.plank);
          beam(m,a,b,.098,HONEY,.098,M.plank,7);
        }
        for(const p of [-1,1]){
          beam(m,[.617*p,-.319,.681],[.617*p,-.841,1.958],.043,OAK,.061,M.plank,5);
          m.disc(.617*p,-.943,1.913,.031,'v',COPPER,M.metal,6);
        }
      }
    }
    m.box(-l, -.321, .578, l, .321, .749, NUT, M.plank);
    m.box(-.692, .505 - .064, 1.124, .692, .505 + .064, 2.52, NUT, M.plank);
    m.box(-.603, .552 - .054, 1.231, .603, .552 + .054, 2.419, JADE, M.plank);
    boardWear(m,0,w,2.614,.119,2.957,0,11);
    // 双穗烙印。包铁的铆头落在横梁和斜撑相交处。
    for(const s of [-1,1]){
      const stalk=t=>[s*(.036+.35*t),.61,1.472+.537*t+.153*t*t];
      for(let j=0;j<6;j++){
        const a=stalk(j/6),b=stalk((j+1)/6);
        m.tri(a,b,[a[0]+s*.011,a[1],a[2]+.099],CREAM,M.flat);
        if(!j)continue;
        for(const d of [-1,1]){
          const x=a[0]+s*(d*.069+.04);
          m.quad(a,[x,a[1],a[2]+.034],[x+s*.051,a[1],a[2]+.163],
            [a[0]+s*.038,a[1],a[2]+.062],d===1?'#e2c580':'#f1daa7',M.flat);
        }
      }
      for(const z of [1.376,2.269])m.disc(s*.526,.61,z,.031,'v',COPPER,M.metal,6);
      const u=s*1.216;
      m.box(u-.054,w-.073,2.307,u+.054,w+.073,2.627,'#574b42',M.metal);
      m.disc(u,.644,2.463,.032,'v',COPPER,M.metal,6);
      for(let j=0;j<5;j++){
        const x=.756+.181*rand(1,j),k=2.027+.23*rand(s,j+23);
        const p=(t,b)=>[s*(x+t),(.299+(k+b-.673)*.153+.004),k+b];
        m.tri(p(0,.011*j),p(.411,.061*j),p(.143,.012*j+.043),j%2?'#91603d':'#ba8052',M.flat);
      }
    }
    for (let i = 0; i < 58; i++) {
      const x = -1.328 + rand(53, i) * 2.517, y = (rand(65, i) - .5) * .459;
      leaf(m,x,y,.752,i*2.411,.186+.187*rand(i,4),.029,.077+.072*rand(i,8),.097,
        i%3?'#9e8446':'#707437',i%2?'#ceb76c':'#b0aa60');
    }
  };
  motion.trough=(m,s,_,o)=>{
    if(o.work?.pk===s.pk&&o.work.verb==='milk'&&o.work.service){
      const [x,y,z]=dairy,f=o.progress||0;
      // 杯沿先没入鲜奶，抬起时，残余的细沫向桶壁荡开。
      for(let j=0;j<2;j++){
        const t=band((f-.191-.051*j)/.206),a=Math.sin(t*Math.PI);
        if(a<.003)continue;
        const r=.055+.219*t,b=y+.109*(1-t);
        for(let i=0;i<10;i++){
          const p=radial([x-.035*(1-t),b,z+.003],i*TAU/10,r);
          m.ball(...p,.016*a,.016*a,j?'#fffdfa':'#ebd7b1',M.flat,3,5);
        }
      }
      return;
    }
    if(o.work?.pk!==s.pk||o.work.verb!=='feed')return;
    const f=o.progress||0;
    for(let i=0;i<35;i++){
      const t=band((f-.754-.066*rand(i,61))/.17);
      if(!t)continue;
      const p=[-.127+(rand(i,22)-.5)*2.141*t,-.155+.349*t*rand(i,5),2.352+.519*Math.sin(t*Math.PI)-1.366*t*t];
      leaf(m,...p,2.392*i+t*.573,(.248+.19*rand(i,7))*Math.min(1,t*5),.041,.317,.134,'#5a7439','#a3ac54');
    }
  };
  harvest.trough = (m, s, state) => {
    if (!state || state.stage < 2) return;
    const full = state.stage === 2;
    if(full)for(let j=0;j<34;j++){
      const x=-.582+1.157*rand(j,77),y=-.351-.172*rand(j,41);
      const mid=[x,y-.214,2.061+.366*rand(j,46)],tip=[x+.124*(rand(j,37)-.5),-.721-.237*rand(j,33),2.108+.582*rand(j,34)];
      const side=p=>[p[0]+.036,p[1],p[2]+.017];
      m.quad([x,y,1.663],[x+.036,y,1.663],side(mid),mid,'#5e833e',M.leaf);
      m.tri(mid,side(mid),tip,j%3?'#82a04b':'#abb967',M.leaf);
    }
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
      const [x,y,level]=dairy;
      for(const [z,Z,r,R,c,mt] of [
        [1.381,1.448,.212,.247,IRON,M.metal],[1.448,2.442,.246,.328,'#9b724b',M.plank],
        [2.442,2.516,.329,.34,COPPER,M.metal],[2.516,2.549,.34,.311,'#e4b77d',M.metal],
        [2.549,2.274,.311,.294,NUT,M.plank],[1.692,1.78,.277,.284,IRON,M.metal],
        [2.269,2.358,.325,.331,IRON,M.metal]
      ])m.cyl(x,y,z,Z,r,R,c,mt,15,false);
      m.cyl(x,y,2.273,level,.293,.301,'#fff2d7',M.flat,16);
      for(let j=0;j<10;j++){
        const a=TAU*j/10;
        beam(m,[x+.246*Math.cos(a),y+.246*Math.sin(a),1.452],[x+.329*Math.cos(a),y+.329*Math.sin(a),2.444],.008,NUT,.007,M.plank,3);
        // 奶桶提梁放倒在远侧，留出能从近侧探入的完整桶口。
        const loop=b=>[x+.331*Math.cos(b),y-.351*Math.sin(b),2.363-.237*Math.sin(b)];
        beam(m,loop(j*Math.PI/10),loop((j+1)*Math.PI/10),.019,IRON,.019,M.metal,4);
      }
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
    // 每绞羊毛缠在一根完整的筒芯上。两端木盘比线圈宽一点，线头在侧面压到最后一圈下。
    for (const x of [-.768, -.097, .587]) {
      const color=x>0?'#ac5947':x<-.5?'#517678':'#d9c499';
      m.cyl(x,0,.821,1.019,.296,.326,OAK,M.plank,7);
      m.cyl(x,0,.986,2.061,.244,.233,NUT,M.plank,7);
      for(let i=0;i<4;i++){
        const z=1.007+.224*i;
        m.cyl(x,0,z,z+.235,.309,.301,i%2?color:shade(color,.928),M.cloth,8);
      }
      m.cyl(x,0,1.899,2.034,.324,.314,HONEY,M.plank,7);
      m.cyl(x,0,2.031,2.097,.104,.088,NUT,M.plank,7);
      const thread=f=>radial([x,0,1.079+.784*f],TAU*(f*2.342+x),.306-.023*f);
      for(let j=0;j<30;j++)beam(m,thread(j/30),thread((j+1)/30),.016,shade(color,1.141),.014,M.cloth,4);
    }
    // 软木梳，放在右手可触的台边。
    m.box(.614, -.365, 2.988, .977, .255, 3.212, NUT, M.plank, HONEY);
    beam(m, [.797, .149, 3.109], [.797, .681, 3.162], .086, OAK, .07);
    for (let j = 0; j < 5; j++) for (const x of [.686, .806, .927])
      m.cyl(x, -.295 + j * .109, 3.207, 3.46, .024, .015, CREAM, M.flat, 4);
  };
  harvest.fleece = (m, s, state,o) => {
    const st=Math.max(0,(state?.stage||0)-(o.taken||0));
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

  // 果园蜂箱压一层鳞形木瓦，鸡窝用厚的锯木片。椽下压住梁托，山墙后有通风缝。
  function littleRoof(m,a,b,z,rise,col,edge,front,snowy){
    const n=7,wide=a>1,R=z+rise,D=b+.147,lo=z-rise*.165/a;
    for(const sign of [-1,1]){
      const y=b*sign,X=(a+.163)*sign;
      m.tri([-a,y,z],[a,y,z],[0,y,R],front,M.plank);
      const p=(t,u,h=0)=>[X*t,D*u,R+(lo-R)*t-.139*Math.sin(t*Math.PI)+h];
      const c=snowy?'#d8e1e5':col,mat=snowy?M.snow:M.plank;
      for(let i=0;i<4;i++){
        const t=i*.25,v=t+.252;
        m.quad(p(t,-1,-.074),p(t,1,-.074),p(v,1,-.074),p(v,-1,-.074),edge,M.plank);
        for(let j=0;j<n;j++){
          const u=j*2/n-1,w=(j+1)*2/n-1,hi=.102+.033*rand(j,i),dy=(w-u)*.09;
          const dye=shade(c,.879+.168*rand(i,j+61));
          m.quad(p(t,u),p(t,w),p(v,w-.009,hi),p(v,u+.009,hi),dye,mat);
          const V=v+(wide?.026:.054);
          m.quad(p(v,u+.006,hi),p(v,w-.006,hi),p(V,w-dy,hi),p(V,u+dy,hi),dye,mat);
          m.quad(p(V,u+dy,hi),p(V,w-dy,hi),p(V,w-dy,.007),p(V,u+dy,.007),snowy?'#aebdc6':edge,M.plank);
        }
        for(const g of [-1,1])beam(m,p(t,g,.022),p(v,g,.022),.066,edge);
      }
      m.box(X-.054,-D-.013,lo-.18,X+.054,D+.012,lo+.041,edge,M.plank);
      for(const side of [-1,1]){
        const Y=side*(b+.018);
        beam(m,[0,Y,R-.193],[a*sign*.807,Y,z+.024],.044,edge);
        m.box(-.041,Y-.036,z,.041,Y+.041,R-.224,edge,M.plank);
      }
    }
    beam(m,[0,-D-.083,R],[0,D+.083,R],.098,edge,.096,M.plank,9);
    for(const s of [-1,1]){
      m.disc(0,s*(D+.084),R,.099,'v',edge,M.plank,9);
      m.disc(0,s*(D+.087),R,.047,'v',HONEY,M.metal,8);
    }
    if(snowy)beam(m,[0,-D-.036,R+.178],[0,D+.062,R+.178],.111,'#e3e7e7',.111,M.snow,8);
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
  // 粗亚麻粮袋。先在车板上压实底角，再让经线沿袋腹向上拢成结。
  // 织带直接进棉布的色线。横向尺寸为车厢、同车的粮袋和草捆都留出了实测间距。
  function canvasSack(m,x,y,z,r,col,high){
    const N=36,key=x*19+y*12,large=r>.39;
    const sections=[
      [-.006,.685,.017],[.033,.829,.048],[.113,.922,.021],[.209,.972,.02],
      [.302,.986,.022],[.399,.976,.022],[.493,.932,.029],[.581,.887,.054],[.662,.801,.072],[.737,.628,.109],
      [.807,.318,.081],[.841,.261,.012],[.876,.301,.061],[.954,.482,.182],
      [1.016,.503,.213],[1.024,.413,.191],[.951,.381,.137],[.879,.096,.103]
    ];
    const pt=(j,k)=>{
      const a=TAU*k/N,[h,u,crumple]=sections[j];
      const twist=a+.18*h+.102*key,roll=.617*Math.sin(twist*6+h*.87)+.347*Math.sin(twist*9-.327*h);
      const pinch=h<.75?.068*Math.exp(-(((h-.302-.141*Math.cos(a+key))/.069)**2)):0;
      const belly=.044*Math.sin(4.13*h+key)*Math.cos(2*a+key);
      const w=r*u*(1+crumple*roll+.024*Math.sin(3*a+key)+belly-pinch);
      const ax=t=>Math.sign(t)*Math.abs(t)**(.78+.22*h);
      const collar=h>.874?(h-.874)*.443:0;
      const p=x+(large?.041:-.042)*h+.986*w*ax(Math.cos(a));
      const q=y+.04*r*Math.sin(h*5.13+key)+.918*w*ax(Math.sin(a));
      const fall=h+.011*Math.sin(3.4*h)*Math.sin(a*2+key)+collar*(.33*roll+.732*Math.cos(twist));
      return [p,q,z+high*fall];
    };
    const rings=sections.map((_,i)=>Array.from({length:N},(_,k)=>pt(i,k)));
    const verts=rings.map((row,i)=>row.map((p,j)=>{
      const low=rings[Math.max(0,i-1)][j],high=rings[Math.min(i+1,rings.length-1)][j];
      const a=row[(j+N-1)%N],b=row[(j+1)%N];
      const dx=b[0]-a[0],dy=b[1]-a[1],dz=(b[2]-a[2])/Z;
      const u=high[0]-low[0],v=high[1]-low[1],w=(high[2]-low[2])/Z;
      const n=unit(dy*w-dz*v,dz*u-dx*w,dx*v-dy*u);
      const lum=(i>=16?.636:i===10||i===11?.747:i>11?.981:Math.min(1,.684+.123*i))*
        (.988+.05*Math.sin(1.073*j+key)+.039*Math.cos(1.82*j+i*.42));
      return {p,n,lum};
    }));
    for(let j=1;j<verts.length;j++)for(let i=0;i<N;i++){
      const k=(i+1)%N,stripe=i%(N/2);
      const tone=stripe===3||stripe===7?(large?'#9e5843':'#746343'):
        stripe===4||stripe===6?(large?'#cb8c6e':'#aa885a'):col;
      const v=(layer,j)=>{
        const q=verts[layer][j];
        return {p:q.p,n:q.n,c:shade(tone,q.lum)};
      };
      const a=v(j-1,i),b=v(j-1,k),c=v(j,k),d=v(j,i);
      face(m,a,b,c,M.cloth);face(m,a,c,d,M.cloth);
      if(j===verts.length-1)m.tri(c.p,d.p,[x,y,z+high*.86],'#524030',M.cloth);
    }
    // 绳结在布褶收窄处穿过两圈外绳。松开的一段顺着布面向下落。
    const tie=(a,l)=>[x+(large?.034:-.035)+r*.289*Math.cos(a),
      y+.04*r*Math.sin(.84*5.13+key)+r*.264*Math.sin(a),z+high*.839+l+.017*Math.cos(2*a)];
    for(const level of [-.022,.031])for(let j=0;j<16;j++){
      const a=TAU*j/16;
      beam(m,tie(a,level),tie(a+TAU/16,level),.021,j%5?'#795238':'#956f47',.021,M.cloth,5);
    }
    const a=large?1.304:4.56,p=tie(a,.012);
    m.ball(...p,.042,.11,'#8e653e',M.cloth,3,7);
    for(const sign of [-1,1]){
      const root=radial(p,a+.627*sign,.091,-.041);
      const mid=radial(root,a+.243*sign,r*.228,-.171);
      const tip=radial(mid,a-.186*sign,r*.259,-.161-.034*sign);
      beam(m,p,root,.023,NUT,.021,M.cloth);beam(m,root,mid,.021,'#a4784d',.018,M.cloth);
      beam(m,mid,tip,.018,'#8b623b',.013,M.cloth);
    }
  }
  // 田边三垛晒麦和板车上的小把，细秆受绳束约束，梢头才逐渐散开。
  // 不用硬圆盖补体积。中心的短秆、外翻的穗、折叶和压扁的麻绳分开成形。
  function hay(m,x,y,z,r,h,seed,bed=null){
    const small=r<.33,step=small?.65:1;
    const count=small?44:r>.56?98:72,stemRad=small?.014:.017;
    const sway=m.sway,key=seed+x*61+y*49;
    const spool=(d,t,w)=>[x+d*Math.cos(t),y+d*Math.sin(t),z+w*h];
    const growth=t=>.494+.026*Math.sin(t*3+key)+.013*Math.cos(t*7+key*.764);
    const stemAt=(u,t,w)=>spool(r*u,t,w);
    const bottom=(a,t)=>[a[0],a[1],(bed?bed(a[0],a[1]):z)-.016-.017*t];
    // 顺着实际捆扎截面压出深部的麦草。下部要有重量，收腰处的深阴影透出外层。
    const rows=[[0,.766],[.132,.684],[.374,.469],[.492,.427],[.614,.495],[.686,.474],[.715,.281]];
    const hues=['#9e7241','#b98a48','#c28c48','#8f5b30','#b48746','#b58b46','#ad8646'];
    let back;
    m.sway=0;
    for(const [j,[height,radius]]of rows.entries()){
      const band=[];
      for(let k=0;k<24;k++){
        const t=TAU*k/24,v=rand(k,key),u=radius*(.91+.141*v);
        let p=stemAt(u,t+.023*j,height+(j>=5?.036*v:0));
        if(!j)p=bottom(p,v);
        const n=unit(Math.cos(t+.023*j),Math.sin(t+.023*j),j<3?.174:j>=5?.214:-.223);
        band.push({p,n,c:shade(hues[j],.733+.311*v)});
      }
      for(let k=0;k<24&&back;k++){
        const b=(k+1)%24;
        face(m,back[k],back[b],band[k],M.plank);
        face(m,band[k],back[b],band[b],M.plank);
      }
      back=band;
    }
    // 茎和穗的截面很小。只保留连续侧壁，所有连接点共用上一截端环。
    function culm(path,widths,color,segments=4,mat=M.leaf){
      let ring;
      for(let j=0;j<path.length;j++){
        const next=[];
        for(let k=0;k<segments;k++){
          const a=TAU*(k+.138)/segments;
          const p=radial(path[j],a,widths[j]);
          next.push({p,n:[Math.cos(a),Math.sin(a),0],c:shade(color,.768+.193*j/(path.length-1)+.17*Math.cos(a-1.71))});
        }
        if(ring)for(let k=0;k<segments;k++){
          const t=(k+1)%segments;
          face(m,ring[k],ring[t],next[k],mat);face(m,next[k],ring[t],next[t],mat);
        }
        ring=next;
      }
    }
    function spike(q,t,i,gold,variation){
      const len=(.512+.276*variation)*step,w=.052*step;
      const yaw=t+1.439+.44*rand(key,i+72);
      const bend=.018+.169*rand(i+1,key+13);
      const point=(u,d=0,turn=0)=>{
        const p=radial(q,t,bend*(u+.24*u*u)*step,u*len-.048*u*u);
        return radial(p,yaw+turn,w*d);
      };
      const shadow=shade(gold,.808),lit=shade(gold,1.163);
      culm([q,point(.489),point(1.046)],[w*.392,w*.597,w*.169],gold,3);
      // 两列颖壳交错包裹穗轴。给每片稃壳做一道棱，麦芒从壳尖长出，细于麦秆。
      const blades=7+Number(i%3!==0);
      for(let k=0;k<blades;k++){
        const side=k%2?1:-1,f=(k+.11)/(blades+1.26),roll=.287*Math.sin(k*2.4+key+i*.13);
        const head=.891-.214*f+.108*rand(k,i+key);
        const root=point(f,.04*side),tip=point(f+.306,side*(.927-.38*f),roll);
        const gold0=shade(gold,.84),gold1=shade(gold,1.06);
        const rib=unit(side*Math.cos(yaw+roll),side*Math.sin(yaw+roll),.815);
        const at=(u,d,a,tone)=>{
          const normal=yaw+roll+a;
          return {p:point(u,side*d,roll+a),n:unit(side*Math.cos(normal),side*Math.sin(normal),.571+(u-f)*1.938),c:tone};
        };
        const l=at(f+.142,.889*head,-.82,gold0),u=at(f+.123,1.33*head,.041,gold1);
        const v=at(f+.142,.848*head,.757,gold),a={p:root,n:rib,c:shadow},b={p:tip,n:rib,c:lit};
        face(m,a,l,u,M.leaf);face(m,a,u,v,M.leaf);face(m,l,b,u,M.leaf);face(m,u,b,v,M.leaf);
        if((i+k)%3||k>4){
          const end=at(f+.473+.182*rand(i+64,k),1.304-.516*f,.04,lit);
          face(m,b,at(f+.246,1.048-.344*f,.271,gold),end,M.leaf);
        }
      }
    }
    m.sway=.001;
    for(let j=0;j<count;j++){
      const outer=j<Math.floor(count*.584);
      const v=rand(j,key+1),w=rand(key,j+37);
      const t=(outer?j*2.397:j*2.364)+key,fall=t+.466*(w-.5);
      const p=stemAt(outer?.836+.152*w:.83*Math.sqrt(v),t-.164*(w-.5),0);
      const a=bottom(p,v),b=stemAt((outer?.706:.64*v)+.129*w,t-.092*(w-.5),.118+.116*v);
      const c=stemAt(growth(t)*(outer?1.014:.791*v),t,.444);
      const length=.761+.176*rand(key+11,j)+.044*Math.cos(t+.46)-.079*(outer?1:0);
      const d=stemAt((outer?.583+.109*w:.569*v),fall,.618+.077*rand(j,key));
      const e=stemAt(outer?.649+.242*w:.68*Math.sqrt(v),fall+.07*(v-.35),length);
      e[2]=Math.max(e[2],d[2]+.092);
      const stem=shade(outer?'#e9ba68':'#d09a4d',.847+.276*rand(j*3,key+27)),size=stemRad*(.813+.324*w);
      culm([a,b,c,d,e],[size,size,size*.982,size*.767,size*.531],stem,outer?4:3);
      if(j%7===0&&outer){
        const f=radial(d,fall+.46,.167*step,.061);
        const mid=radial(d,fall+.339,.126*step,.146);
        const tip=radial(d,fall+.127,.288*step,-.317*step);
        m.tri(d,mid,f,shade(stem,.86),M.leaf);m.tri(mid,tip,f,shade(stem,1.13),M.leaf);
      }
      spike(e,fall+.96*(v-.5),j,shade(j%3?'#eabe67':'#e7ad57',.842+.242*rand(key+93,j)),w);
    }
    // 麻绳是有厚度的两圈，打结的一侧从同一落点分出两根短绳尾。
    const knotAngle=.73+key*.16,ropeZ=(a,level)=>.444+.026*Math.sin(a*2+key)+level*(small?.051:.039);
    m.sway=0;
    for(const level of [-.78,.51]){
      let last;
      for(let j=0;j<=32;j++){
        const t=TAU*(j%32)/32,rho=growth(t)+.039;
        const mid=ropeZ(t,level);
        const row=[[-.035,-.027],[.036,-.024],[.036,.018],[-.039,.028]].map(([s,w])=>
          stemAt(rho+s,t,mid+w*(small?1.33:1)));
        if(last)for(let k=0;k<4;k++){
          const n=(k+1)%4,col=k===1?(j%3?'#9d7448':'#b98959'):k===2?'#c6a173':'#69523d';
          m.quad(last[k],row[k],row[n],last[n],col,M.cloth);
        }
        last=row;
      }
    }
    const tie=stemAt(growth(knotAngle)+.044,knotAngle,ropeZ(knotAngle,0));
    m.ball(...tie,.071*step,.148*step,'#815d3d',M.cloth,3,7);
    for(const side of [-1,1]){
      const a=radial(tie,knotAngle+.921*side,.106*step,-.112*step);
      const b=radial(a,knotAngle+.444*side,.102*step,-(.317+.097*side)*step);
      beam(m,tie,a,.029*step,'#aa8156',.024*step,M.cloth,4);
      beam(m,a,b,.026*step,'#8c6b48',.016*step,M.cloth,4);
    }
    m.sway=sway;
  }

  function wheel(m,x,y,z,rad){
    // 木榫分八段拼圆。轮箍比辐条薄一层，木榫不露到最外圈的铁面。
    const N=40,phase=TAU/N;
    const p=(a,r,d=0)=>[x+r*Math.cos(a),y+d,z+r*Z*Math.sin(a)];
    const rim=[[.786,-.065],[.815,-.087],[.932,-.087],[.953,-.075],
      [.964,-.088],[.998,-.071],[1,.062],[.974,.083],[.955,.069],[.927,.088],[.812,.088],[.786,.057]];
    const profile=(a,j,c)=>{
      const [r,w]=rim[j],[r0,w0]=rim[(j+rim.length-1)%rim.length],[r1,w1]=rim[(j+1)%rim.length];
      const slope=(r1-r0)*rad,v=w1-w0;
      return {p:p(a,r*rad,w),n:unit(v*Math.cos(a),-slope,v*Math.sin(a)),c};
    };
    for(let i=0;i<N;i++){
      const a=i*phase,b=a+phase;
      for(let j=0;j<rim.length;j++){
        const k=(j+1)%rim.length,tire=j>=3&&j<=7;
        const tone=tire?(j===4||j===6?'#807764':'#535354'):(j===11?'#65422e':i%10<5?'#ac784a':'#94603d');
        const col=shade(tone,i%5!==4||tire?1:.914),mat=tire?M.metal:M.plank;
        const A=profile(a,j,col),B=profile(b,j,col),C=profile(b,k,col),D=profile(a,k,col);
        face(m,A,B,C,mat);face(m,A,C,D,mat);
      }
      if(i%5===0){
        const c=i%10?'#82583a':'#95623d';
        leverRod(m,p(a,.101),p(a,.189),.063,c,.057,M.plank,6);
        leverRod(m,p(a,.178),p(a,rad*.832),.049,c,.032,M.plank,6);
        for(const sign of [-1,1]){
          const bolt=p(a,rad*.869,sign*.087);
          m.ball(...bolt,.024,.052,'#574131',M.metal,3,6);
        }
      }
    }
    leverRod(m,[x,y-.148,z],[x,y+.148,z],.134,'#84563a',.134,M.plank,12,true);
    for(const s of [-1,1]){
      const at=d=>[x,y+s*d,z];
      leverRod(m,at(.093),at(.135),.147,'#574640',.142,M.metal,12,true);
      leverRod(m,at(.131),at(.178),.081,'#a88257',.068,M.metal,8,true);
      leverRod(m,at(.166),at(.193),.046,'#69503a',.038,M.metal,6,true);
    }
  }
  // 刨过的梣木长板。每一圈共用截面，纹理沿长边，在榫端和磨圆的上口变浅。
  function cleftPlank(m,p,q,width,height,row,wood,warp=0){
    const X=q[0]-p[0],Y=q[1]-p[1],L=Math.hypot(X,Y),D=q[2]-p[2],A=.076*row;
    const K=row+(Math.abs(Y)>Math.abs(X)?32:0);
    const profile=[[-1,.1],[-.759,0],[.714,0],[1,.121],[1,.879],[.71,1],[-.641,1],[-1,.872]];
    const node=(t,i)=>{
      const [side,u]=profile[i],bow=warp*Math.sin(t*3.14),wear=.01*Math.cos(t*6.316+A*42.14+side);
      const z=p[2]+(u-.5)*height+t*D+bow+(t<.01||t>.99?-.024:0)+wear;
      const b=(side*width+.12*bow)/L;
      const h=u===1?1.073:u===0?.734:u<.12?.864:1;
      const c=shade(wood,h*(1+.034*Math.sin(1.98*i+row))*(t<.023||t>.934 ? .886 : 1));
      return {p:[p[0]+X*t-b*Y,p[1]+Y*t+b*X,z],c,u};
    };
    const panel=(a,b,c)=>{
      m.tri(a.p,b.p,c.p,a.c,M.plank);
      for(const [i,v] of [a,b,c].entries()){
        const k=m.w.length-3+i;
        m.w[k]=-64-2*K-.2-v.u;
        m.c[k*3]=v.c[0];m.c[k*3+1]=v.c[1];m.c[k*3+2]=v.c[2];
      }
    };
    let prev;
    for(const t of [0,.048,.271,.589,.833,.965,1]){
      const next=profile.map((_,i)=>node(t,i));
      if(prev)for(let i=0;i<profile.length;i++){
        const j=(i+1)%profile.length;
        panel(prev[i],prev[j],next[j]);panel(prev[i],next[j],next[i]);
      }
      if(!t||t===1){
        const end=[p[0]+t*X,p[1]+t*Y,p[2]+t*D];
        next.forEach((v,i)=>m.tri(end,v.p,next[(i+1)%next.length].p,shade(wood,.83),M.flat));
      }
      prev=next;
    }
  }
  function cart(m) {
    const z=.645*Z;
    leverRod(m,[0,-.956,z],[0,.956,z],.081,NUT,.081,M.plank);
    // 椴木车底分板压在长辕上，车轴外留出轮箍和地面的活动间隙。
    for(let i=0;i<5;i++){
      const y=(i-2)*.299;
      cleftPlank(m,[-1.269,y,1.831],[1.43,y,1.832],.149,.356,i,i%2?'#945f40':'#a7724b');
    }
    for(const s of [-1,1]){
      wheel(m,0,.883*s,z,.645);
      const y=s*.63;
      cleftPlank(m,[-1.948,y,.513],[1.356,y,1.704],.076,.342,s===1?6:7,'#815239',.026);
      // 辕向下倾，前半段用斜撑把重量送回车架。
      leverRod(m,[-1.482,y,.682],[-.944,y,1.729],.062,'#835338',.068,M.plank,6);
      leverRod(m,[-.684,y,.978],[-.926,y,1.712],.058,'#885739',.052,M.plank,6);
      leverRod(m,[-1.79,y,.644],[-1.914,y,-.017],.061,NUT,.057,M.plank,6,true);
      leverRod(m,[-1.91,y,.076],[-1.925,y,-.009],.066,'#574436',.066,M.metal,7,true);
      for(const [i,x] of [-1.162,1.253].entries()){
        const P=h=>[x+.016*(h-1.87)*(i*2-1),y+s*.042,h];
        leverRod(m,P(1.575),P(3.14),.086,'#764831',.073,M.plank,6,true);
        leverRod(m,P(3.063),P(3.145),.078,'#645249',.078,M.metal,6,true);
        leverRod(m,P(3.143),P(3.182),.071,'#a57d51',.053,M.plank,6,true);
        for(const h of [2.305,2.839]){
          const pin=d=>[P(h)[0],y+d*s,h];
          leverRod(m,pin(.095),pin(.129),.04,'#503f34',.037,M.metal,7,true);
          m.ball(...pin(.124),.024,.057,'#a07e56',M.metal,3,7);
        }
      }
      for(const [k,h] of [2.328,2.836].entries()){
        const x0=-1.322+.026*k,x1=1.428-.022*k;
        cleftPlank(m,[x0,y,h-.031*s],[x1,y,h+.024*s],.046,.404,9+k+(s+1),k?'#c78d58':'#b17945',-.044);
      }
    }
    for(const [k,x] of [-1.17,1.31].entries()){
      for(const [i,h] of [2.209,2.668].entries()){
        cleftPlank(m,[x,-.636,h],[x,.643,h-.015],.037,.399,14+2*k+i,i?'#ab774d':'#955e3d',.012*k);
      }
    }
    canvasSack(m,.633,.037,2.005,.465,'#ddc9a9',2.616);
    canvasSack(m,-.213,-.149,2.006,.344,'#ccb088',2.187);
    hay(m,-.772,.294,2.004,.292,2.329,28);
  }
  // 麦垄边缘的返青带。靠麦田的一面有落芒，向外过渡到矮草和零星野花。
  function cornVerge(m,floor,o){
    const fall=o.season==='autumn';
    for(const plot of sites('farm')){
      if(plot.kind!=='wheat')continue;
      for(let i=0;i<4;i++)for(let group=0;group<6;group++){
        const seed=193+plot.i*331+74*i+9*group;
        if(group!==3&&rand(seed,36)<.234)continue;
        const patch=(group+rand(seed,1)*.66+.16)/6;
        const count=4+Math.floor(5*rand(seed,11));
        const pos=(t,d)=>[plot.u+((i&1)?-1:1)*(i<2?2.52+d:2.47*(2*t-1)),
          plot.v+((i&1)?1:-1)*(i<2?2.6*(2*t-1):2.718+d)];
        for(let j=0;j<count;j++){
          const t=patch+(rand(seed,j+16)-.5)*.145,d=.313*rand(seed,j+19)-.043;
          const [x,y]=pos(t,d),a=.832*seed+2.377*j;
          const eaten=trackGap('farm',x,y)<.713;
          const high=(.236+.478*rand(seed,j+81))*(eaten?.59:1);
          const old=fall||j===1||d<.047;
          m.sprig(floor,x,y,a,.334+.243*rand(seed,j),high,old?j%2?5:3:j%3,
            shade(old?'#907243':'#53603f',.742+.337*rand(seed,j+26)),old?'#d7be85':'#aeb774',
            .077+.204*rand(seed,j+204),.079+.173*rand(seed,j+7));
        }
        if(rand(seed,30)<.276||group===3){
          const [x,y]=pos(patch,.124);
          if(trackGap('farm',x,y)>.649){
            const kind=(i+plot.i+group)%3;
            flowerStalk(m,floor,x,y,.774+.421*rand(seed,137),.108+.049*rand(seed,12),
              ['#f4e8c1','#7485b2','#c86245'][kind],seed,kind);
          }
        }
      }
    }
  }
  // 田边花从同一根梗长出来。虞美人是四瓣浅杯，野菊是细长舌瓣，矢车菊的边花各有小缺口。
  // 只在实面上做起伏，没有正对相机的平面或转动时突然换边的纸扇。
  function fieldBlossom(m,p,r,color,seed,tilt,type){
    const poppy=type===2,corn=type===1;
    const n=poppy?4:corn?7:9;
    const tone=poppy?shade(color,.878+.137*rand(seed,5)):color;
    const axis=2.39*seed,cs=Math.cos(axis),sn=Math.sin(axis);
    const h=Math.cos(tilt),v=Math.sin(tilt);
    const normal=(x,y,z)=>unit(cs*(h*x+v*z)-sn*y,sn*(h*x+v*z)+cs*y,h*z-v*x);
    const at=(a,q,d,slope,side,c)=>{
      const ca=Math.cos(a),sa=Math.sin(a),x=q*ca,y=q*sa;
      return {p:[p[0]+r*(cs*(h*x+v*d)-sn*y),p[1]+r*(sn*(h*x+v*d)+cs*y),p[2]+Z*r*(h*d-v*x)],
        n:normal(-ca*slope-sa*side,-sa*slope+ca*side,1),c};
    };
    const core=poppy?'#715038':corn?'#574866':'#c1863b';
    const tip=at(0,0,poppy?.241:.26,0,0,poppy?'#c4ac74':corn?'#9189a8':'#f9d46e');
    const depth=poppy?.327:corn?.25:.08;
    for(let j=0;j<n;j++){
      const a=TAU*j/n,b=TAU*(j+1)/n,ray=TAU/n;
      const length=.863+.187*rand(seed,j+319),u=(b+a)*.5+.073*rand(seed,j+83);
      const fan=poppy?.58:corn?.436:.402,open=fan*ray;
      const cup=depth+.256*rand(seed,j+97)+.061*Math.cos(seed+2.1*j);
      const edge=shade(tone,1.025+.097*rand(seed,j+45));
      const rim=at(u,.523,cup*.363,cup*.533,0,shade(tone,.879));
      const root=at(a,0,0,.033,0,shade(tone,poppy?.286:.664));
      const L=at(u-open,.543,cup*.57,.36,.32,shade(tone,.954));
      const R=at(u+open,.547,cup*.544,.32,-.34,tone);
      const end=at(u,length*(corn?.78:poppy?.922:1),cup-(corn?.141:0),cup*.62,0,edge);
      const l=at(u-open*.731,length*(corn?1:.92),cup+.056,.391,.4,edge);
      const s=at(u+open*.747,length*(corn?.982:.93),cup+.012,.329,-.372,edge);
      for(const [t,q] of [[root,L],[L,l],[l,end],[end,s],[s,R],[R,root]])face(m,rim,t,q,M.flat);
      const c=poppy?'#59372d':j%3?core:shade(core,1.176);
      const i=at(a,.288,.082,.76,0,c),k=at(b,.288,.082,.76,0,c);
      face(m,i,k,tip,M.flat);
      face(m,root,k,i,M.flat);
    }
  }
  function flowerStalk(m,floor,x,y,h,r,tone,key,type){
    const foot=floor(x,y)-.024,stem=m.w.length,sw=m.sway;
    const lean=key*2.399,top=radial([x,y,foot],lean,r*.957,h);
    const mid=radial([x,y,foot],lean-.826,r*.787,h*.55);
    const hue=shade('#637247',.896+.246*rand(key,33));
    // 风从较高的几株掠过，贴地的小叶留在茎根。各片花瓣和花托共享梗端的位移。
    const bow=.086+.149*rand(key,235)+.164*(h>1.363);
    m.sway=.001;
    beam(m,[x,y,foot],mid,.0144,hue,.013,M.leaf,3);
    beam(m,mid,top,.013,hue,.0096,M.leaf,3);
    const neck=m.w.length;
    m.sway=bow;
    fieldBlossom(m,top,r,tone,key,.177+.773*rand(key,164),type);
    for(let i=stem;i<neck;i++){
      const t=band((m.p[3*i+2]-m.oz-foot)/h);
      m.w[i]=.001+(bow-.001)*t*t;
    }
    m.sway=sw;
    m.sprig(floor,x,y,lean-1.971,r*3.187,.52+.24*h,6,shade(hue,.713),shade(hue,1.184),.124,.103);
    m.sprig(floor,x,y,lean+.676,r*2.674,.356+.192*h,key%3,shade(hue,.847),'#a8b669',.139,.081);
  }
  function border(m,h,x,y,dx,dy,colors,n,seed,scale=1){
    // 留出割草和踩踏造成的断口。高低和疏密都按花丛变化。
    for(let i=0;i<n;i++){
      const f=(i+rand(seed,i)*.73)/n;
      const lead=i%4===0,fan=lead?.72:.419;
      const u=x+dx*f+fan*(rand(seed,19+i)-.5),v=y+dy*f+fan*Math.sin(seed+i*2.31);
      const patch=Math.sin(f*14.127+seed),t=rand(seed+2,i);
      const tall=(.817+t*.467+.287*patch+(lead?.264:0))*scale;
      const color=colors[Math.floor(rand(i+17,seed)*colors.length)];
      const type=color===RED?2:color==='#6284b4'||color==='#bc91cf'||color==='#bb74ab'?1:0;
      const r=(.116+.043*t)*(type===2?1.324:type===1?1.084:1)*scale;
      flowerStalk(m,h,u,v,tall,r,color,seed*87+i,type);
    }
  }
  function scarecrow(m,snow=false){
    const pole='#674739',flax='#bc935a',grain='#e0c18b',button='#382734',linen='#e7cfaa',
      scarf='#9f4636',coat='#455f73',hem='#2f485a',faceCol='#e6c59c';
    const cord=(a,b,r,c=OAK,end=r,n=5)=>beam(m,a,b,r,c,end,M.cloth,n);
    const wood=(a,b,r,c=OAK,end=r,n=7)=>beam(m,a,b,r,c,end,M.bark,n);
    const root=[0,0,-.27],nape=[-.059,.072,5.534];
    wood(root,nape,.117,pole,.087,10);
    for(let i=0;i<8;i++){
      const a=i*2.4,P=radial(root,a,.278*rand(i,65)+.082,.307);
      m.blob(...P,.078+.097*rand(i,77),.161,i%2?'#826954':'#aa9680',M.stone,i+624,3,6);
    }
    // 两只袖子沿果木棍垂落，露出的麻绳捆住右侧弯折的草手。
    for(const side of [-1,1]){
      const bend=side>0;
      const A=[.153*side,0,4.934],B=[.681*side,-.026,bend?5.063:4.526];
      const C=[1.123*side,bend?.152:.083,bend?5.717:4.182];
      const elbow=mix(B,C,.435),wrist=mix(B,C,.694);
      wood([0,0,4.821],B,.071,pole,.055);
      wood(B,C,.057,pole,.036);
      cord(A,B,.228,coat,.162,9);
      m.ball(...B,.164,.417,coat,M.cloth,5,8);
      cord(B,elbow,.163,coat,.129,9);
      cord(mix(B,C,.19),mix(B,C,.27),.181,hem,.183,9);
      cord(mix(B,C,.213),elbow,.182,side>0?'#77918b':'#78939d',.171,9);
      cord(mix(B,C,.239),mix(B,C,.288),.185,linen,.184,9);
      for(let i=-4;i<=4;i++){
        const q=Math.abs(i)*.061,t=rand(i,72+side),a=rand(i,44)*TAU;
        const E=[C[0]+side*(t*.132-q*.35),C[1]-.16+t*.28,C[2]+i*.083];
        const joint=mix(wrist,E,.67);
        wood(mix(B,C,.364),joint,.031,flax,.022,4);
        wood(joint,[E[0]+.046*Math.sin(a),E[1],E[2]-.113],.022,i%2?grain:flax,.004,3);
      }
      cord(mix(B,C,.524),mix(B,C,.61),.082,scarf,.097,7);
    }
    // 风将左下摆吹开。前襟、中缝和补丁取自同一张衣片，颜色随褶裥折向变化。
    const lathe=(rows,n,point,mat)=>{
      let prev;
      for(let k=0;k<rows.length;k++){
        const row=rows[k],cc=PP.g3.hex(row[2]),list=[];
        for(let i=0;i<n;i++){
          const a=TAU*i/n;
          const p=point(a,...row,k);
          const na=point(a+.001,...row,k),j=k===rows.length-1?k-1:k+1;
          const nb=point(a,...rows[j],j);
          const dx=na[0]-p[0],dy=na[1]-p[1],dz=(na[2]-p[2])/Z;
          const ux=(nb[0]-p[0])*(j-k),uy=(nb[1]-p[1])*(j-k),uz=(nb[2]-p[2])*(j-k)/Z;
          list.push({p,n:unit(dy*uz-dz*uy,dz*ux-dx*uz,dx*uy-dy*ux),c:shade(cc,.946+.065*Math.cos(a*3.))});
        }
        if(prev)for(let i=0;i<n;i++){
          const j=(i+1)%n;
          face(m,prev[i],prev[j],list[j],mat);
          face(m,list[j],list[i],prev[i],mat);
        }
        prev=list;
      }
    };
    const skirt=(a,z,r)=>{
      const q=band((4.138-z)/1.77),d=r*(1+(.028+.109*q)*Math.sin(a*7+z*.214));
      return [d*Math.cos(a)-.026-.128*q,d*.951*Math.sin(a)+.039*q,z+q*(.223*Math.cos(a+.781)+.102*Math.cos(a*5.))];
    };
    lathe([[2.461,.436,hem],[2.494,.559,hem],[2.704,.547,coat],[2.76,.543,'#9aa698'],
      [2.835,.54,coat],[3.483,.441,coat],[4.218,.333,coat],[4.517,.349,'#506a78'],
      [4.87,.443,'#536e77'],[5.179,.376,coat],[5.491,.214,hem]],24,skirt,M.cloth);
    // 腰绳，一边垂下的线头与修补过的围裙。
    const rope=t=>skirt(t,4.292+.13*Math.cos(t+.127),.364);
    for(let i=0;i<24;i++)cord(rope(i*TAU/24),rope((i+1)*TAU/24),.024,i%2?'#ba9769':'#d3b479',.024,4);
    for(let j=0;j<2;j++){
      const A=rope(1.101),B=radial(A,1.681+j*.248,.081,-.211),C=radial(B,1.397+j*1.367,.106,-.393+j*.246);
      cord(A,B,.024,flax);cord(B,C,.024,grain,.019);
    }
    const patch=(x,z)=>{const v=z+.062*x;return skirt(1.86-x*.582,v,.454-.127*(v-3.48));};
    for(let i=0;i<4;i++){
      const x=i*.241-.5;
      m.quad(patch(x,3.12),patch(x+.241,3.12),patch(x+.241,3.731),patch(x,3.731),i%2?'#ae6850':'#b67551',M.cloth);
      cord(patch(x+.042,3.663),patch(x+.178,3.68),.008,linen,.009,3);
    }
    for(let i=0;i<2;i++){
      const q=skirt(1.499,4.554+.303*i,i?.422:.347);
      m.ball(...q,.043,.113,button,M.cloth,4,8);
      m.ball(q[0]-.007,q[1]+.037,q[2]+.016,.011,.021,linen,M.cloth,3,5);
    }
    lathe([[5.058,.304,scarf],[5.108,.388,'#7f3835'],[5.274,.401,scarf],[5.47,.35,'#b7583d'],[5.554,.246,scarf]],
      18,(a,z,r)=>[r*Math.cos(a)-.034,r*Math.sin(a)+.018,z-.133*Math.cos(a+.545)],M.cloth);
    m.ball(.218,.301,5.372,.111,.197,scarf,M.cloth,4,8);
    // 麻布头偏向田间小路。扣子、露出的针脚、浅粉腮红沿球面贴合，帽檐压着前额。
    const tilt=.476,D=[-.047,.054,6.224],c=Math.cos(tilt),s=Math.sin(tilt);
    const P=(x,y,z)=>[D[0]+x*c+y*s,D[1]+y*c-x*s,D[2]+z+.253*x];
    const head=(x,z,y=0)=>P(x,.481*Math.sqrt(Math.max(.001,1-x*x/.23136-(z+.253*x)**2/.9449))+y,z);
    m.ball(...D,.481,.972,faceCol,M.cloth,12,18);
    for(const side of [-1,1]){
      const x=side*.177,z=.077;
      const eye=head(x,z,-.009);
      m.ball(...eye,.056,.14,button,M.cloth,6,10);
      m.ball(...head(x-.016,z+.045,.042),.014,.034,WOOL,M.flat,4,6);
      const cheek=head(side*.271,-.116,-.047);
      m.ball(...cheek,.079,.13,'#cf8268',M.cloth,5,8);
      for(const u of [-.015,.015]){
        const stitch=(x,y,z)=>[cheek[0]+x*c+y*s,cheek[1]+y*c-x*s,cheek[2]+z];
        const tip=stitch(u,.079,.002);
        cord(stitch(u-.006,.049,-.036),tip,.006,'#ac6251',.006,3);
        cord(tip,stitch(u+.007,.05,.032),.006,'#ac6251',.006,3);
      }
      for(let i=0;i<8;i++){
        const t=i/8,az=(.158-1.386*t)*side+(side<0?Math.PI:0);
        const strand=(r,d,h)=>P(r*Math.cos(az)-.035*side,r*Math.sin(az)+d,h);
        const a=strand(.313,.016,.498),knot=strand(.553,.006,.226);
        const turn=strand(.568,.004,-.13-.182*t),end=strand(.537,-.054,-.313-.312*rand(i+side,31));
        wood(a,knot,.048,flax,.037,4);
        wood(knot,turn,.038,i%3?flax:grain,.031,5);
        wood(turn,end,.031,i%2?grain:flax,.009,4);
      }
    }
    const mouth=t=>head(t*.144,-.24+.088*t*t,.008);
    for(let i=0;i<8;i++){
      const t=i/4-1;
      cord(mouth(t),mouth(t+.25),.0095,'#643d34',.009,4);
      if(i%2)cord(head(t*.144-.012,-.257+.088*t*t,.011),head(t*.144+.011,-.211+.088*t*t,.011),.006,'#603f35',.006,3);
    }
    cord(head(0,-.034,-.017),P(-.018,.546,-.076),.038,'#a64d31',.012,7);
    // 草帽的顶、切面和底面一并塑形。侧边带缝补的浅色草圈、雏菊与弯曲的羽毛。
    const straw='#cf9e54',bright='#e2bc79',rim='#a16a38';
    const hat=(a,z,r)=>{
      const f=band((r-.461)/.39),u=r*Math.cos(a),v=r*Math.sin(a)*.932;
      return P(u-.102-.086*(z-.52),v-.033,z+.092*u+f*(.16*Math.cos(a*3+.322)+.105*Math.cos(a*2))+f*.076);
    };
    lathe([[.512,.32,rim],[.496,.725,'#ac8048'],[.549,.919,straw],[.592,.954,rim],
      [.653,.947,bright],[.667,.859,straw],[.706,.632,straw],[.751,.519,straw],
      [.783,.521,scarf],[.967,.498,scarf],[1.024,.478,bright],[1.213,.442,straw],
      [1.341,.345,bright],[1.415,.164,snow?'#dddcd1':bright],[1.404,.013,snow?'#e0e3dc':straw]],24,hat,M.cloth);
    for(let j=0;j<2;j++)for(let i=0;i<22;i++){
      const a=i*TAU/22,t=.671+j*.043;
      if(i%3===0&&j===0)continue;
      cord(hat(a,t-.026*j,.892-.099*j),hat(a+.217,t-.026*j,.893-.099*j),.0088,j%2?rim:bright,.008,3);
    }
    const brooch=hat(2.419,.921,.532);
    leaf(m,...brooch,2.97,.312,.082,.518,.18,'#4e6751','#9aab62');
    leaf(m,...brooch,2.41,.28,.072,.219,.187,'#4c7355','#afb778');
    daisy(m,...brooch,.131,CREAM,1.221,9,'#bf8844',1.149);
  }
  function scarf(m, t, u, v, z, len, width, col) {
    const p=(f,d)=>[u+f*len-.048*Math.sin(f*7)*f,v+(.243+.121*Math.sin(t*2.26-f*5))*f+d*.049*Math.sin(5.17*f),
      z+f*(.323*Math.sin(t*1.628-f*4)-.714)+(d+.147*Math.cos(f*8.47))*width*(1-f*.117)];
    const old=m.sway;
    for(let i=0;i<13;i++){
      const f=i/13,g=(i+1)/13,c=i===10?'#dbac71':i===8?'#c88756':col;
      m.quad(p(f,-1),p(f,.041),p(g,.011),p(g,-1),c,M.cloth);
      m.quad(p(f,.041),p(f,1),p(g,1),p(g,.011),shade(c,.87),M.cloth);
    }
    for(let i=0;i<6;i++){
      const d=i*.334-.896;
      beam(m,p(1,d),p(1.049+.04*Math.cos(i),d-.114),.012,i%2?col:'#b86d4f',.006,M.cloth,4);
    }
    m.sway=old;
  }

  // 接土小篓坐在前口矮板上。底圈比板窄，两个向下扣的铁耳防止翻铲时带落。
  const earthBasket=[.885,.736,1.692];
  function receivingBasket(m){
    const [x,y,z]=earthBasket,p=[x,y,z];
    const rows=[[0,.055],[.046,.059],[.083,.091],[.234,.126],[.338,.143],[.366,.152],
      [.401,.149],[.405,.128],[.366,.123],[.221,.104],[.091,.067],[.073,.009]];
    const shade=['#72513b','#89583a','#bf8650','#a36842','#bd8650','#d8a161','#efbc79','#976445','#774736','#563427','#402c23'];
    const at=(j,i)=>radial(p,i*TAU/13,rows[j][1],rows[j][0]);
    for(let i=0;i<13;i++){
      for(let j=0;j<rows.length-1;j++){
        const c=j>=2&&j<=4&&(i+j)%3===1?shade[j+1]:shade[j];
        m.quad(at(j,i),at(j,i+1),at(j+1,i+1),at(j+1,i),c,M.plank);
      }
      beam(m,at(5,i),at(5,i+1),.008,'#6b4939',.008,M.plank,4);
      if(i%2===0)beam(m,at(2,i),at(4,i),.006,'#d09857',.007,M.plank,4);
    }
    m.cyl(x,y,z+.061,z+.086,.051,.056,'#422d28',M.flat,8);
    for(const d of [-1,1]){
      m.box(x-.021,y+d*.079-.016,z-.128,x+.021,y+d*.079+.016,z+.069,IRON,M.metal);
      m.stem([x,y+d*.081,z-.077],[x,y+d*.101,z-.077],.013,.01,HONEY,M.metal,6);
    }
  }
  // 透气板箱内是已腐熟的堆肥。青叶、褐叶、浅色木屑分层，前口低一格方便翻土。
  fixtures.compost = (m,site,state,o,floor) => {
    const axis=(o.fixtureHeight||floor)(site.u,site.v);
    for(const x of [-1.23,1.23])for(const y of [-.74,.74]){
      const base=floor(site.u+x,site.v+y)-axis;
      m.box(x-.104,y-.102,base-.183,x+.104,y+.102,2.298,NUT,M.plank);
      m.box(x-.114,y-.112,base-.113,x+.114,y+.112,base+.158,'#5a483d',M.plank);
      m.box(x-.113,y-.113,2.26,x+.113,y+.113,2.368,COPPER,M.metal);
      m.cyl(x,y,2.355,2.47,.102,.054,'#b68448',M.metal,5);
      if(y>0)for(let i=0;i<5;i++){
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
    m.box(-1.172,-.686,.02,1.172,.686,1.621,'#513b2b',M.soil);
    // 绿釉牌嵌黄铜芽纹。
    m.box(-.489,.788,.565,.489,.885,1.438,JADE,M.metal);
    m.box(-.435,.882,.616,.435,.913,1.393,BLUE,M.metal);
    for(const d of [-1,1]){
      m.quad([0,.917,.899],[d*.192,.917,1.218],[d*.347,.917,1.251],[d*.231,.917,1.026],HONEY,M.metal);
      beam(m,[d*.258,.937,1.169],[0,.937,.913],.024,CREAM,.025,M.metal);
    }
    beam(m,[0,.936,1.018],[0,.936,.727],.027,CREAM);
    receivingBasket(m);
    if(o.snowy)for(const x of [-1.226,1.226])m.box(x-.074,-.69,2.117,x+.074,.69,2.196,'#ecf4ee',M.snow);
  };
  // 熟化槽露在空气中的部分单独存在物产层。五种外观、八小时一轮。
  // 横跨一片叶的土面直接在同一个三角形上取样，近看没有悬浮的叶片或一圈等距碎块。
  function mound(state){
    const kind=state?.heap||'leaves',rich=kind==='earth',dark=rich||kind==='humus';
    const turns=kind==='straw'?.14:kind==='grounds'?.071:rich?-.078:0;
    const base=dark?(rich?'#493532':'#544036'):kind==='grounds'?'#684439':'#734d36';
    const W=2.344,H=1.372,X=15,Y=9,q=(x,y)=>1/(1+x*x+y*y);
    const field=[];
    for(let j=0;j<=Y;j++){
      const y=H*(j/Y-.5),row=[];
      for(let i=0;i<=X;i++){
        const x=W*(i/X-.5),flank=(1-(x*2/W)**4)*(1-(y*2/H)**4);
        const heap=q((x+.36)*2.134,(y+.21)*2.553)*.283+q((x-.36)*2.57,(y-.291)*4.2)*.241;
        const t=rand(i+7,j*131),moist=rand(i+337,71*j),dust=rand(j+99,i*15);
        const z=1.612+flank*(.175+heap+turns+(t-.521)*.161);
        row.push({p:[x,y,z],c:shade(base,.723+flank*.189+.144*t+.107*moist+.093*dust),n:null});
      }
      field.push(row);
    }
    for(let j=0;j<=Y;j++)for(let i=0;i<=X;i++){
      const up=(i,j)=>field[Math.max(0,Math.min(j,Y))][Math.max(0,Math.min(i,X))].p[2];
      field[j][i].n=unit((up(i-1,j)-up(i+1,j))*X/(2*Z*W),(up(i,j-1)-up(i,j+1))*Y/(2*Z*H),1);
    }
    const height=(x,y)=>{
      const u=Math.max(0,Math.min(X-.0001,(x/W+.5)*X)),v=Math.max(0,Math.min(Y-.0001,(y/H+.5)*Y));
      const i=Math.floor(u),j=Math.floor(v),s=u-i,t=v-j,a=field[j],b=field[j+1];
      return a[i].p[2]*(1-Math.max(s,t))+b[i+1].p[2]*Math.min(s,t)+
        (s>t?a[i+1]:b[i]).p[2]*Math.abs(s-t);
    };
    return {height,kind,rich,dark,field,X,Y};
  }
  harvest.compost=(m,site,state)=>{
    const {height,kind,rich,dark,field,X,Y}=mound(state);
    for(let j=0;j<Y;j++)for(let i=0;i<X;i++){
      const a=field[j],b=field[j+1];
      face(m,a[i],a[i+1],b[i+1],M.soil);face(m,a[i],b[i+1],b[i],M.soil);
    }
    // 覆叶、风吹来的嫩枝、咖啡渣与旧垫草留下不同的湿边。发酵后只剩小块腐殖质。
    for(let i=0;i<(dark?67:49);i++){
      const x=(rand(71,i)-.5)*2.08,y=(rand(21,i)-.5)*1.13,z=height(x,y),a=rand(i,71)*TAU;
      const radius=(rich?.036:.059)*(.411+rand(i,8)),d=radius*(.66+rand(i,9)*.61);
      const p=[x,y,z+.018+d*.51],tone=shade(dark?'#54413c':'#715038',.708+.534*rand(47,i));
      const pt=k=>{
        const t=a+TAU*k/5,u=x+radius*Math.cos(t),v=y+d*Math.sin(t);
        return [u,v,height(u,v)-.021];
      };
      for(let k=0;k<5;k++)m.tri(pt(k),pt(k+1),p,tone,M.soil);
    }
    const debris=(i,H)=>{
      const edge=rand(i,4),a=rand(i,82)*TAU,c=Math.cos(a),s=Math.sin(a);
      const x=(rand(i,612)-.5)*1.746,y=(rand(i,115)-.5)*.971;
      const l=(rich?.069:dark?.115:.231)*(.511+edge*.691),w=l*(.143+rand(i,16)*.098);
      const q=(t,b=0,r=0)=>{
        const u=x+c*t*l-s*b*w,v=y+s*t*l+c*b*w;
        return [u,v,height(u,v)+r];
      };
      const col=dark?['#815d43','#78603a','#563e31']:['#b27942','#947737','#a35031','#666534','#8c904c'];
      const full=shade(col[i%col.length],.87+.18*rand(238,i));
      const A=q(-.518,0,-.014),B=q(.003,0,.021+l*.147),C=q(.492,.034,.062+l*.141);
      for(const sign of [-1,1]){
        const a=q(-.211,sign*.756,.009),b=q(.125,sign,.014+H),dye=shade(full,sign<0?.83:1.052);
        m.tri(A,a,B,dye,M.flat);m.tri(a,b,B,dye,M.flat);m.tri(B,b,C,shade(dye,1.16),M.flat);
      }
      m.tri(A,q(-.017,-.083,.032+l*.145),C,shade(full,1.22),M.flat);
    };
    for(let i=0;i<(rich?4:dark?14:kind==='leaves'?43:23);i++)debris(i,.079*rand(i,4));
    if(kind==='straw')for(let i=0;i<81;i++){
      const x=rand(i,3)*1.64-.86,y=rand(i,7)*.854-.447;
      const p=[x,y,height(x,y)-.024],r=radial(p,.27+3.97*rand(i,31),.073+.241*rand(i,33));
      r[2]=height(r[0],r[1])+.042;
      const b=mix(p,r,.604);b[2]=height(b[0],b[1])+.048;
      const col=['#9d7041','#b58954','#ca9e61','#856135'][i%4];
      beam(m,p,b,.013,col,.014,M.flat,3);beam(m,b,r,.014,col,.008,M.flat,3);
    }
    if(kind==='grounds')for(let i=0;i<122;i++){
      const x=(rand(i,104)+rand(i,134)-1)*.975,y=(rand(i,321)-.5)*.848;
      const a=TAU*rand(i,7),p=[x,y,height(x,y)-.011],v=.017+.041*rand(i,62);
      const A=radial(p,a,v),B=radial(p,a+2.09,v),C=radial(p,a-2.09,v);
      p[2]+=v*1.52;
      for(const [u,b]of [[A,B],[B,C],[C,A]])m.tri(u,b,p,i%2?'#472d25':'#5f3927',M.soil);
    }
  };
  motion.compost=(m,site,state,o)=>{
    const job=o.work;
    if(job?.pk!==site.pk||!['compost','worm','mixGrounds','mixLitter','spreadGrounds'].includes(job.verb))return;
    const [x,y,z]=grips.compost,add=job.verb==='mixLitter',wet=job.verb==='mixGrounds',s=o.progress||0;
    const windows=job.verb==='worm'?[[.308,.502]]:job.verb==='spreadGrounds'?[[.236,.514]]:[[.236,.499],[.579,.848]];
    for(let j=0;j<windows.length;j++){
      const [start,end]=windows[j];
      if(s<start||s>end+.043)continue;
      for(let i=0;i<23;i++){
        const a=rand(i,57)*TAU;
        const t=(s-start-.042*rand(i,11))/(end-start);
        if(t<0||t>1)continue;
        const r=t*(.197+.473*rand(i,41)),lift=t*(1-t)*4;
        const p=[x+Math.cos(a)*r,y-.76*r*Math.abs(Math.sin(a)),z+lift*(.161+.488*rand(i,9))-.086*t];
        const shade=wet?'#442e23':i%2?'#76563f':'#583926';
        if(add&&i%3===1)beam(m,p,radial(p,a+t*6,.138,.143*Math.cos(a+6*t)),.012,'#b5844f',.009,M.flat,3);
        else m.ball(...p,.014+i%4*.006,.041,shade,M.soil,3,4);
      }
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
  // 朝握柄稍稍仰起的铜表盘。刻度、指针和沿中线望去的落点共用这一张斜面。
  function gaugePoint(r,t,h=0){
    const c=Math.cos(.736),s=Math.sin(.736),v=r*Math.sin(t);
    return [-1.53+r*Math.cos(t),.228+h*c-v*s,3.436+(h*s+v*c)*Z];
  }
  function pressureDial(m){
    const a=gaugePoint(0,0,-.106),b=gaugePoint(0,0);
    leverRod(m,[-1.068,.098,3.183],a,.042,IRON,.042,M.metal,7);
    leverRod(m,a,b,.116,JADE,.149,M.metal,16,true);
    leverRod(m,gaugePoint(0,0,-.018),gaugePoint(0,0,.018),.163,COPPER,.161,M.metal,16,true);
    const mid=gaugePoint(0,0,.022);
    for(let j=0;j<16;j++)m.tri(mid,gaugePoint(.135,TAU*j/16,.022),gaugePoint(.135,TAU*(j+1)/16,.022),'#ede1b4',M.flat);
    for(let i=0;i<11;i++){
      const t=-.28+.37*i;
      m.tri(gaugePoint(.121,t-.061,.024),gaugePoint(.121,t+.061,.024),gaugePoint(i%5?.099:.079,t,.024),i<2?RED:IRON,M.flat);
    }
    m.ball(...gaugePoint(0,0,.03),.022,.057,IRON,M.metal,7,4);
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
    m.cyl(.08,0,3.313,3.498,.154,.184,IRON,M.metal,8);
    // 把摇臂放在水泵背后，销轴横穿两端铜套，吊杆只占左端。中间留出抬头的空间。
    const {metal}=M;
    leverRod(m,[-.926,-.514,5.13],[-.926,.369,5.13],.067,IRON,.067,metal,8);
    for(const y of [-.533,-.36,.302])leverRod(m,[-.926,y,5.13],[-.926,y+.053,5.13],.096,COPPER,.089,metal,8,true);
    m.disc(-.926,.359,5.13,.054,'v',OCHRE,metal,8);
    for(const h of [2.923,3.891])leverRod(m,[-1.072,.142,h],[pumpRest[0],pumpRest[1],h],.036,IRON,.042,metal,7);
    uprightGrip(m,pumpRest,2.919,3.898);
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
      if(j%3===2)leverRod(m,edge(j,.624,1.78),edge(j,.696,1.78),.029,COPPER,.023,M.metal,6,true);
    }
    for(const z of [.473,1.697]){
      const r=.512+(z-.29)*.104;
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
    pressureDial(m);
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
  // 摇臂有固定长度，水平一格相当于 Z 个高度单位。前三分之一秒伸手，再压三次。
  function pumpGrip(f){
    const a=.094+.152*Math.sin(3*Math.PI*band((f-.158)/.684))**2;
    return [-.926-1.159*Math.cos(a)+.241,.692,5.13-1.159*Z*Math.sin(a)-1.201];
  }
  fixtures.pump = (m,site,state,o) => washPump(m,o.snowy);
  motion.pump = (m,site,state,o) => {
    const f=o.work?.verb==='pump' && o.work.pk===site.pk ? band(o.progress||0):0;
    const [x,y,z]=pumpGrip(f),h=z+1.201,a=x-.241;
    leverRod(m,[-.926,-.422,5.13],[a,-.422,h],.064,OAK,.057,M.plank,8);
    // 窄销穿过背后的摇臂，前端的吊杆靠重力保持竖直。杆内侧只留圆木和端帽。
    leverRod(m,[a,-.463,h],[a,y+.051,h],.043,IRON,.043,M.metal,7,true);
    for(const b of [-.481,-.363,y-.05])leverRod(m,[a,b,h],[a,b+.046,h],.061,COPPER,.061,M.metal,8,true);
    beam(m,[a,y,h],[a,y,z],.034,IRON,.038,M.metal,6);
    leverRod(m,[a-.022,y,z],[x-.167,y,z],.053,COPPER,.048,M.metal,7,true);
    leverRod(m,[x-.172,y,z],[x+.172,y,z],.044,HONEY,.044,M.plank,12);
    leverRod(m,[x+.167,y,z],[x+.196,y,z],.048,COPPER,.042,M.metal,7,true);
    const needle=2.865-2.128*band((3.665-z)*2.354);
    m.tri(gaugePoint(.015,needle+1.571,.03),gaugePoint(.015,needle-1.571,.03),gaugePoint(.104,needle,.03),RED,M.flat);
    if(f<=0||f>=1)return;
    irrigationFlow(m,site,state,f);
    m.pk(site.pk);
    if(f<=.158||f>=.916)return;
    const t=3*band((f-.158)/.684),w=Math.sin((t-.09)*Math.PI)**2,r=.033+.071*w;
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
  // 水槽外沿的小片湿地。翅茎从同一株分叉，舌状花末端有浅裂，褪色后留下球状种盘。
  // 每个顶点沿实际生长高度分配风量，新分枝从母茎当前位置接续；雪后留短茬和少量干头。
  function sneezeBorder(m,h,o){
    const {cos,sin,tan,PI}=Math,sw=m.sway,snow=o.snowy||o.season==='winter',fall=o.season==='autumn',
      spring=o.season==='spring'&&!snow,stemColor=shade(snow?'#8a7153':fall?'#737346':'#577648',1);
    const tints=['#c46047','#d87e48','#ac5840','#ce805a','#b7514a','#d8a054'];
    const A=shade('#ece3b1',1),B=shade('#793e34',1),dust=shade('#ce9956',1);
    function capitulum(key,p,size,yaw,tilt,stage){
      const bud=stage==='bud',ripe=stage==='ripe',spent=stage==='dry',curl=stage==='cup';
      const u=cos(yaw),v=sin(yaw),C=cos(tilt),S=sin(tilt);
      const coord=(x,y,z)=>[p[0]+size*(u*(x*C+z*S)-v*y),p[1]+size*(v*(x*C+z*S)+u*y),p[2]+size*Z*(z*C-x*S)];
      const point=(a,t,r,z)=>coord(t*cos(a)-r*sin(a),t*sin(a)+r*cos(a),z);
      const normal=(a,x,z)=>unit(u*(x*C*cos(a)+z*S)-v*x*sin(a),v*(x*C*cos(a)+z*S)+u*x*sin(a),z*C-x*S*cos(a));
      const hue=shade(tints[key%tints.length],fall?.867:1),petal=mix(hue,A,curl?.129:.334);
      const kernel=shade(bud?'#73854a':spent?'#705039':ripe?'#7a4b3f':'#533846',1);
      const lip=bud?shade('#acb96a',1):spent?shade('#956f4e',1):dust;
      const star=bud||spent?7:12,count=star-1+(key%4);
      const dome=(j,k)=>{
        const a=j*TAU/star,q=1+.044*sin(a*5+key);
        const r=[.105,.316,.291,.188][k]*q*(bud?.783:1);
        const z=[-.122,.014,.157,.256][k]*(bud?1.131:spent?1.227:1);
        const t=k===0?stemColor:k===1?mix(kernel,lip,.181):k===2?mix(lip,kernel,ripe?.201:bud?.562:.395):
          snow?shade('#d0d6d5',1):mix(kernel,lip,.039+.086*rand(key,j%star));
        return {p:point(a,r,0,z),n:normal(a,[.416,.978,.864,.482][k],[-.73,.046,.423,.957][k]),c:t};
      };
      const top={p:coord(0,0,bud?.333:spent?.362:.28),n:normal(0,0,1),c:snow?A:kernel};
      const under={p:coord(0,0,-.163),n:normal(0,0,-1),c:stemColor};
      for(let j=0;j<star;j++){
        let a=dome(j,0),b=dome(j+1,0);
        face(m,under,b,a,M.leaf);
        for(let k=1;k<4;k++){
          const l=dome(j,k),r=dome(j+1,k);
          face(m,a,b,r,M.leaf);face(m,a,r,l,M.leaf);
          if((k===3||k===2)&&!snow&&!bud){
            // 舌瓣和紫褐色小花簇之间是一圈不齐的花药，顺花盘曲面长出。
            const u=mix(a.p,r.p,.123),v=mix(b.p,r.p,.588),w=mix(l.p,r.p,.441);
            const center=mix(v,w,.437);
            const seed=rand(541*k+j,key),n=mix(b.n,r.n,.583);
            for(let d=0;d<3;d++)center[d]+=(.019+.035*seed)*size*n[d]*(d===2?Z:1);
            const dye=k===2?mix(lip,kernel,.284):mix(lip,kernel,.316+.524*seed);
            const tip=mix(dye,A,(k===2?.652:.415)*(.487+.669*seed));
            m.triN(u,v,center,a.n,b.n,n,kernel,dye,tip,M.leaf);
            m.triN(v,r.p,center,b.n,r.n,n,dye,dye,tip,M.leaf);
          }
          a=l;b=r;
        }
        face(m,a,b,top,M.leaf);
      }
      if(bud||spent)return;
      for(let j=0;j<count;j++){
        const d=rand(key,211+j),a=(j+.034*sin(j*3+key))*TAU/count+.712*key;
        const width=tan(PI/count)*(.979+.067*d),len=(curl?.703:.846)+.133*d;
        const side=.049*cos(key-j*1.24),bow=.111+.166*rand(j,key);
        const fall=ripe?.366+.172*d:curl?-.327-.173*d:.047+.291*rand(key,168+j);
        const paint=mix(hue,petal,.334*d),light=mix(petal,paint,.36*d);
        const ray=(q,k,scale,tone)=>{
          const r=.119+len*q,w=k*width*scale*r;
          const z=-.012+sin(PI*q)*bow-fall*q*q+q*(side*k*scale+.072*k*k*scale);
          return {p:point(a,r,w,z),n:normal(a-.437*k,bow*PI*(-cos(PI*q))+2*fall*q,1),c:tone};
        };
        // 瓣面中部受光，两侧卷起。梢端的小缺口与较短的外侧弧一起破开齐整的多边形轮廓。
        const base=ray(0,0,0,mix(B,hue,.467)),mid=ray(.558,0,0,paint);
        const L=ray(.436,-1,1,mix(B,hue,.826)),R=ray(.436,1,1,mix(hue,paint,.262));
        const edge=[-1,-.847,-.534,-.279,0,.276,.552,.865,1].map((k,i)=>
          ray([.768,.938,.983,.932,1,.946,.984,.918,.774][i],k,.986,i%2?light:mix(light,paint,.278)));
        face(m,base,L,mid,M.leaf);face(m,base,mid,R,M.leaf);
        face(m,mid,L,edge[0],M.leaf);face(m,mid,edge[8],R,M.leaf);
        for(let i=1;i<edge.length;i++)face(m,mid,edge[i-1],edge[i],M.leaf);
      }
    }
    // 两块分蘖密集的根茎之间留低矮的夹道。低花在槽边，高花朝玻璃高窗和小径伸出。
    const group=[
      [28.426,37.593,2.294,3.272,2.761,.268,91],[28.853,37.873,1.683,2.731,1.739,.244,23],
      [28.958,37.288,3.842,3.744,3.115,.272,47],[29.475,37.344,.648,3.133,2.072,.273,12],
      [29.518,37.682,1.738,2.558,.466,.193,64],[30.141,37.423,2.861,3.213,1.616,.249,22],
      [30.477,37.296,.263,3.827,2.837,.282,68],[30.622,37.703,1.294,2.954,1.552,.231,87],
      [31.087,37.594,2.612,3.332,.743,.239,32]];
    for(const [x,y,a,height,yaw,size,key] of group){
      const z=h(x,y),seed=rand(key,5),H=snow?(key%3===1?.281+.234*seed:.818+.537*seed):
        spring?.689+1.012*seed:height;
      const wr=1/24,weight=snow?1:2+Math.round(H*.631);
      const lean=(snow?.041:spring?.134:.197)*(.791+.446*seed);
      const path=t=>radial(radial([x,y,z-.072+t*(H+.072)],a,t*lean),a+.963,Math.min(.102,H*.037)*sin(t*PI));
      const stalkColor=shade(stemColor,.81+.233*seed);
      const wind=t=>.001+wr*Math.round(weight*t*t);
      function branch(p,q,r,R,start,end){
        // 翅棱相邻的两段共用同一截面，弯曲和摆动都不露横缝。
        const edge=(point,radius,j)=>{
          const b=j*TAU/5+a;
          const u=cos(b),v=sin(b);
          return {p:[point[0]+radius*u,point[1]+radius*v,point[2]],
            n:[u,v,0],c:shade(stalkColor,j%5===1?1.139:.879)};
        };
        for(let j=0;j<5;j++){
          const l=edge(p,r,j),v=edge(p,r,j+1),t=edge(q,R,j+1),b=edge(q,R,j);
          m.sway=start;face(m,l,v,t,M.leaf);m.w[m.w.length-1]=end;
          m.sway=end;face(m,l,t,b,M.leaf);m.w[m.w.length-3]=start;
        }
      }
      let last=path(0);
      for(let j=1;j<=4;j++){
        const q=path(j/4);
        branch(last,q,.026-.002*j,.024-.002*j,wind((j-1)/4),wind(j/4));
        last=q;
      }
      if(!snow){
        for(let k=0;k<6;k++){
          const t=k<3?.25:k<5?.5:.75,lo=k<3;
          const len=(lo?.413:.306)*(.816+.307*rand(k,key)),b=a+2.4*k;
          const warm=fall&&k<3?shade('#9e7b4d',.878+.118*k):shade('#80974e',.824+.211*rand(key,4*k));
          const w=m.w.length;
          leafFan(m,path(t),b,len,.147+.431*rand(key,k+222),len*(.237+.073*seed),.217,
            key*55+k,4+k%3,stalkColor,warm,.168);
          // 风权值与母茎同量化。只提高伸出部分的梢端权重，叶柄不会与花茎分离。
          for(let j=w;j<m.w.length;j++){
            const code=m.w[j]-1048576,n=Math.floor(code/65536);
            m.w[j]+=65536*(Math.min(15,n+Math.round(weight*t*t))-n);
          }
        }
      }
      if(!snow){
        // 靠地表的轮叶留在低处。高花之间要看得到潮土。
        for(let i=0;i<3;i++){
          const b=i*TAU/3+a-.871;
          leafFan(m,[x,y,z-.031],b,.319+.177*rand(key,i+241),.176+.266*seed,.162,.276,
            key+i,6,shade(stemColor,.793),shade(stemColor,1.166),.0833);
        }
      }
      if(snow&&key%3===1){
        m.sway=wind(1);
        m.ball(...last,.016,.022,'#946e45',M.bark,2,5);
        continue;
      }
      if(spring){
        for(const d of [-1,1]){
          const w=m.w.length;
          leafFan(m,last,a+d*1.426,.184+.031*d,.39+.168*seed,.094,.106,key,4,stemColor,shade('#91aa66',1),.087);
          for(let j=w;j<m.w.length;j++)m.w[j]+=65536*weight;
        }
        continue;
      }
      const stage=snow?'dry':fall?(key%3===1?'dry':'ripe'):key===64||key===87?'cup':'open';
      m.sway=wind(1);
      capitulum(key,last,size*(snow?.859:1),yaw,snow?.518:.549+.719*rand(key,31),stage);
      if(!snow&&key%2){
        const tip=radial(path(.5),a+1.92,.244,H*(.351+.086*seed));
        branch(path(.5),tip,.016,.01,wind(.5),wind(.94));
        m.sway=wind(.94);
        capitulum(key+21,tip,size*.713,yaw-.74,.628+.377*seed,fall?'dry':key===91?'cup':'bud');
      }
    }
    m.sway=sw;
  }
  landscape.garden = (m,h,o) => {
    local(m,16.8,29.12,h(16.8,29.12),m=>roseGate(m,o.snowy,o.season));
    local(m,sluiceX,sluiceY,h(sluiceX,sluiceY),m=>sluice(m,o.snowy));
    sneezeBorder(m,h,o);
    if (o.snowy) return;
    border(m,h,10.421,28.294,3.865,.216,[CREAM,'#ce6853','#bc91cf'],13,17);
    border(m,h,11.518,33.579,3.684,.382,[OCHRE,'#bd7cc6',CREAM],14,23,1.247);
    border(m,h,20.544,28.621,1.883,.213,[OCHRE,'#e1aa7c'],8,64);
    const autumn=o.season==='autumn',spring=o.season==='spring';
    border(m,h,28.612,38.263,3.284,.731,autumn?['#b1775a','#c19559','#ead5ad']:
      spring?['#ba7e8f','#d9ab88',CREAM]:['#cd7564','#dda760',CREAM],spring?14:9,72,spring?1.073:.818);
    border(m,h,14.471,36.977,3.122,.981,['#bb74ab',CREAM,'#e49088'],15,93,1.213);
  };

  // 果梯由两副脚架撑开。旁观时看得见内外错开的梯脚、搭在横销上的铰板和两边绷紧的皮带。
  function pickingLadder(m,floor,o) {
    const seat=5.612,top=7.019,elm='#9c6543',light='#bd895c',rim='#6a4236',rust='#725148';
    const front=z=>.397-.454*z/seat,rear=z=>-.419+.362*z/seat;
    const foot=(x,at,isBack)=>{
      const c=isBack?elm:light,y=at(0),base=floor(x,y),z=isBack?seat+.143:top;
      const rail=(a,b,r,l,col,mat)=>leverRod(m,[x,at(a),a],[x,at(b),b],r,col,l,mat,8,true);
      rail(base-.167,z,isBack?.069:.082,isBack?.071:.066,c,M.plank);
      rail(base-.169,base+.346,.099,.091,rust,M.metal);
      rail(base+.285,base+.395,.095,.093,IRON,M.metal);
      if(isBack)return;
      for(const a of [6.382,6.523,6.664])rail(a,a+.089,.074,.074,rim,M.cloth);
      rail(6.946,7.077,.083,.077,'#bc804a',M.metal);
      m.ball(x,front(top),top+.057,.079,.114,'#ba7d4b',M.metal,3,7);
    };
    for(const s of [-1,1]){
      const x=.573*s,leg=.428*s;
      foot(x,front,false);foot(leg,rear,true);
      const pin=h=>[s*h,-.057,seat];
      leverRod(m,pin(.348),pin(.651),.081,IRON,.081,M.metal,8,true);
      leverRod(m,pin(.63),pin(.686),.114,rust,.101,M.metal,8,true);
      leverRod(m,pin(.681),pin(.719),.065,o.snowy?'#929ca1':'#ae754c',.052,M.metal,7,true);
      const z=2.197,from=[leg,rear(z),z],to=[x,front(z),z];
      const belt=(t,d)=>{const p=mix(from,to,t);p[2]+=d-.059*Math.sin(Math.PI*t);return p;};
      for(let j=0;j<5;j++)m.quad(belt(j/5,-.079),belt(j/5,.082),belt((j+1)/5,.082),belt((j+1)/5,-.079),rim,M.cloth);
      for(const [X,Y]of [from,to]){
        leverRod(m,[X,Y,z],[X+s*.093,Y,z],.031,COPPER,.029,M.metal,6,true);
      }
      // 长木的背光面留一条擦痕，手扶的位置包旧麻绳。
      const p=(h,d)=>[x+s*(.07+d),front(h)+.019,h];
      m.tri(p(.464,.009),p(1.613,.009),p(3.071,.004),'#c99d71',M.plank);
    }
    for(const s of [-1,1]){
      const p=h=>[s*(.437-.874*(h-1.18)/3.369),rear(h)-.026+.012*s,h];
      leverRod(m,p(1.18),p(4.549),.036,rim,.036,M.plank,5,true);
    }
    leverRod(m,[-.519,-.224,2.863],[.511,-.224,2.863],.029,OAK,.028,M.plank,5,true);
    for(let j=0;j<6;j++){
      const z=.79+j*.955,y=front(z),c=j%2?elm:OAK;
      m.box(-.657,y-.084,z-.132,.657,y+.102,z+.039,c,M.plank,light);
      // 常落脚的中段磨圆，两个榫头在扶手外露出浅色端木。
      leverRod(m,[-.511,y+.091,z-.007],[.512,y+.091,z-.007],.026,light,.022,M.plank,5,true);
      for(const s of [-1,1]){
        m.disc(s*.657,y+.009,z-.056,.026,'u',rim,M.plank,6);
        const p=(u,v)=>[u*s,y+v,z+.041];
        m.tri(p(.092,.044),p(.289,-.038),p(.332,-.018),j%2?HONEY:'#d1a175',M.plank);
      }
    }
    // 剪枝用的旧方巾叠在上层踏板上，前后各一片自然垂落，折边沿着布褶走。
    const h=.79+4*.955,y=front(h),rim0=h+.043;
    for(const s of [-1,1]){
      const shape=(t,v)=>[-.488+.365*t+.017*v,y+s*(.126+.026*v+.015*Math.sin(t*12.165)*v),
        rim0-(s===1?1.115:.638)*v+.089*Math.sin(t*4.267)*v];
      for(let j=0;j<7;j++){
        const t=j/7,b=(j+1)/7;
        if(s===1)m.quad(shape(t,0),shape(b,0),[shape(b,0)[0],y-.126,rim0],[shape(t,0)[0],y-.126,rim0],RED,M.cloth);
        for(const [u,v,c]of [[0,.744,RED],[.744,.813,'#d4aa78'],[.813,.887,RED],[.887,.924,CREAM],[.924,1,RED]]){
          m.quad(shape(t,u),shape(t,v),shape(b,v),shape(b,u),j%3===2?shade(c,.855):c,M.cloth);
        }
      }
    }
  }
  function packingBench(m,floor,o) {
    const red='#a65141',wax='#d49558';
    for (const x of [-1.321,1.321]) for(const y of [-.488,.488]){
      const toe=floor(x,y);
      m.box(x-.073,y-.096,toe-.113,x+.073,y+.096,2.703,NUT,M.plank);
      m.box(x-.087,y-.107,toe-.108,x+.087,y+.107,toe+.297,'#5c4941',M.plank);
      m.box(x-.082,y-.099,toe+.287,x+.082,y+.104,toe+.393,'#846145',M.plank);
      const tenon=x-Math.sign(x)*.382;
      leverRod(m,[x,y,1.849],[tenon,y,2.67],.064,OAK,.063,M.plank,6);
      m.disc(x,y+Math.sign(y)*.098,1.874,.035,'v',COPPER,M.metal,6);
    }
    for (const z of [.694, 2.666]) {
      m.box(-1.532,-.698,z,1.532,.699,z+.132,NUT,M.plank);
      for(let j=0;j<5;j++){
        const y=-.693+j*.276;
        m.box(-1.533,y,z+.112,1.532,y+.269,z+.249,OAK,M.plank,j%2?'#bc8554':'#c18d5e');
      }
      m.box(-1.553,.646,z,1.553,.701,z+.207,JADE,M.plank);
      for(const x of [-1.393,1.392])m.disc(x,.704,z+.104,.028,'v',COPPER,M.metal,6);
    }
    for (const x of [-.918,0,.918]) basket(m,x,0,.949,.424,HONEY,false);
    // 果酱出锅后留在木板桌上放凉，布巾的双道浅色经线随垂边起伏。
    m.box(-1.325,-.679,2.907,.133,.695,2.969,red,M.cloth);
    const cloth=(t,s)=>[-1.325+t*1.458-.013*s,.695+s*(.016+.02*Math.sin(t*18)),
      2.969-s*(.888+.137*Math.sin(t*7)+.061*Math.cos(t*17))];
    for(let j=0;j<14;j++){
      const t=j/14,b=(j+1)/14;
      for(const [s,r,c]of [[0,.633,red],[.633,.804,'#c67457'],[.804,.866,CREAM],[.866,.913,red],[.913,.94,CREAM],[.94,1,red]]){
        m.quad(cloth(t,s),cloth(b,s),cloth(b,r),cloth(t,r),j%4===1?shade(c,.912):c,M.cloth);
      }
    }
    for (let i=0;i<5;i++) {
      const x=-1.064+(i%3)*.459+(i>2?.061:0), y=i>2?.274+.017*(i-3):-.218-.037*(i%2);
      const color=['#ae5337','#bc7b3f','#80424d'][i%3],paper=i%2?'#e9c68e':'#dcbe98';
      shell(m,x,y,[[2.966,.154,'#7f4e39'],[3.055,.185,color],[3.723,.185,paper],
        [3.842,.145,JADE],[3.931,.184,paper,M.cloth],[4.023,.134]],8);
      // 纸签顺着罐身的十四边截面裹住，正面留果实和叶形的印记。
      const stamp=(j,h)=>[x+.188*Math.cos(TAU*j/14),y+.188*Math.sin(TAU*j/14),h];
      for(let j=2;j<5;j++){
        m.quad(stamp(j,3.213),stamp(j+1,3.213),stamp(j+1,3.579),stamp(j,3.579),CREAM,M.cloth);
      }
      m.disc(x,y+.185,3.383,.043,'v',color,M.flat,8);
      m.tri([x,y+.185,3.467],[x+.025,y+.185,3.541],[x+.043,y+.185,3.528],LEAF,M.flat);
      for (const d of [-1,1]) {
        const a=[x,y+.183,3.916],b=[x+.083*d,y+.204,4.027];
        beam(m,a,[x+.113*d,y+.206,3.787],.014,JADE,.019,M.cloth,4);
        beam(m,a,b,.013,JADE,.015,M.cloth,4);
        beam(m,b,[x+.107*d,y+.219,3.918],.014,JADE,.009,M.cloth,4);
        beam(m,[x+.107*d,y+.219,3.918],a,.009,JADE,.013,M.cloth,4);
      }
      m.ball(x,y+.177,3.91,.031,.079,'#6e8465',M.cloth,3,5);
    }
    basket(m,.819,0,2.916,.552,HONEY,true);
    const cold=o.snowy||o.season==='winter',spring=o.season==='spring';
    for(let i=0;i<5;i++){
      const a=TAU*i/5+.266,x=.819+Math.cos(a)*.262,y=Math.sin(a)*.26;
      if(cold){
        // 冬季收存的果干有果皮、浅肉和果芯，替换雪天仍摆出的整篮鲜果。
        const z=3.711+(i%2)*.047;
        m.cyl(x,y,z-.048,z+.058,.145,.143,red,M.plaster,7,true,wax);
        m.cyl(x,y,z+.055,z+.067,.043,.042,'#965d37',M.plaster,6);
      }else{
        const ripe=o.season==='autumn'?red:'#cd8b49';
        if(spring){
          const p=radial([x,y,3.719],a,.139,.486);
          beam(m,[x,y,3.687],p,.014,LEAF,.014,M.bark,4);
          daisy(m,...p,.112,i%2?'#f3ddca':'#deb7ae',i,6,'#ce9955');
        }else m.ball(x,y,3.854,.143,.318,i%2?ripe:'#d99e56',M.flat,4,7);
        leaf(m,x,y,spring?3.707:4.092,a+.615,.187,.067,.071,.091,LEAF,MOSS);
      }
    }
  }
  landscape.orchard = (m,h,o) => {
    for(const [u,v,draw]of [[14.74,35.69,pickingLadder],[29.75,38.45,packingBench]]){
      const level=h(u,v);
      local(m,u,v,level,m=>draw(m,(x,y)=>h(u+x,v+y)-level,o));
    }
    if (o.snowy) return;
    for(const s of sites('orchard'))if(s.kind==='hive')beeBorder(m,s,h,o.fixtureHeight||h,o.season==='autumn');
    for (const [i,x,y,dx,dy] of [[0,14.87,37.25,3.368,.072],[1,10.05,30.06,.091,5.077],
      [2,31.742,37.649,4.728,-.119],[3,34.947,30.394,.053,4.879],[4,15.373,24.019,2.112,1.761]]) {
      border(m,h,x,y,dx,dy,['#f2a6a4','#e7b4ae','#f6ecbf','#bba4cd'],17,61+i,.84);
    }
  };
  // 手割的长草成绺束紧，成捆后的截面、散梢和双股绳结从羊圈与牛棚两侧都可辨。
  function hayBales(m) {
    const tawny=['#b38852','#b49558','#d2ab67','#dfa963','#b58c49'];
    for(let i=0;i<3;i++){
      const top=i===2,x=top?.111:(i-.5)*1.463,z=top?2.859:1.014;
      const L=top?.848:.776,n=14;
      const p=(a,t,r=1)=>{
        const taper=.931+.097*Math.cos(t*6.33);
        return [x+t*L,.587*Math.cos(a)*r*taper+.051*t,z+1.081*Math.sin(a)*r*taper+.025*Math.sin(t*4.77)];
      };
      for(let j=0;j<n;j++){
        const a=j*TAU/n,b=a+TAU/n;
        const c=tawny[(j+3*i)%tawny.length];
        for(let u=0;u<6;u++){
          const l=u/3-1,r=l+.333333334;
          m.quad(p(a,l),p(a,r),p(b,r),p(b,l),shade(c,.91+.126*rand(j,u)),M.pthatch);
        }
        for(const sign of [-1,1]){
          const t=sign*.499;
          m.quad(p(a,t-.036,1.046),p(b,t-.036,1.046),p(b,t+.036,1.046),p(a,t+.036,1.046),'#775134',M.cloth);
          m.tri(p(a,sign),p(b,sign),p(0,sign*.997,0),shade(c,.859),M.pthatch);
        }
      }
      for(const sign of [-1,1]){
        for(let j=0;j<127;j++){
          const a=2.39996*j,r=.916*Math.sqrt(j/127),base=p(a,sign*.934,r);
          const A=p(a+.079,sign*(1.033+.101*rand(j,i+29)),r+.032);
          const B=p(a+.151,sign*1.019,r+.135),C=p(a-.123,sign*1.019,r+.107);
          const c=tawny[(i+j*13)%5];
          m.tri(base,A,B,c,M.pthatch);m.tri(A,B,C,shade(c,1.078),M.pthatch);
        }
        for(let j=0;j<42;j++){
          const a=j*2.391+.74,L=.231+.259*rand(j,i+4),c=tawny[(3*j+i)%5];
          m.tri(p(a,sign*.541),p(a+.078,sign*.644,1.021),p(a-.059,sign*(.655+L),1.089),c,M.pthatch);
          m.tri(p(a,0),p(a+.078,sign*.114,1.044),p(a-.022,sign*.529,1.025),shade(c,1.16),M.pthatch);
        }
        const knot=p(1.28,sign*.496,1.056);
        for(const a of [-1,1]){
          const A=p(1.28+.144*a,sign*.624,1.062);
          beam(m,knot,A,.016,'#775035',.009,M.cloth,4);
        }
      }
    }
  }
  function dryingRail(m) {
    for (const x of [-1.066,1.066]) {
      m.box(x-.087,-.411,-.051,x+.087,.411,.241,NUT,M.plank);
      m.box(x-.077,-.071,.191,x+.077,.096,6.449,OAK,M.plank);
      m.cyl(x,0,6.421,6.665,.128,.083,CREAM,M.plank,6);
    }
    for(const z of [1.245,6.265])leverRod(m,[-1.155,0,z],[1.155,0,z],.076,HONEY,.076,M.plank,8,true);
    for(const s of [-1,1]){
      const x=1.066*s;
      for(const y of [-.326,.326])leverRod(m,[x,y,.189],[x,.023,.968],.048,NUT,.048,M.plank,6);
      leverRod(m,[x,-.118,6.265],[x,.127,6.265],.042,IRON,.032,M.metal,6,true);
      m.box(x-.081,-.083,5.802,x+.081,.11,5.977,'#875441',M.plank);
    }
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
          if (side<0) pts.push([x+dx,0,6.454],[x+dx-.013,-.086,6.354],...curve);
          else pts.push([x+dx,0,low-.232],...curve.reverse(),[x+dx+.01,.086,6.354],[x+dx,0,6.454]);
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
    }
    if(snowy){
      // 背风的两角积雪压着卷边。中段饮水处和浮球阀旁露出金属，近水的薄冰贴住内壁。
      const between=(t,r,z)=>{
        const j=Math.floor(t);
        return mix(at(j,r,z),at(j+1,r,z),t-j);
      };
      for(const [a,b,n] of [[1.25,8.21,14],[9.38,12.615,7],[13.189,13.523,7],[17.153,25.712,18]]){
        let prev;
        for(let i=0;i<=n;i++){
          const v=i/n,t=a+(b-a)*v,f=Math.sin(v*Math.PI)**.68,r=rand(77+a,i);
          const z=1.806+(.046+.064*r)*f;
          const edge=.557-(.068+.058*r)*f;
          const row=[between(t,.628,1.746),between(t,.62,z-.019),between(t,.592,z),
            between(t,.566,z-.016),between(t,.553,1.751),between(t,.551,1.523+.049*f),
            between(t,edge,1.519+.026*f),between(t,edge-.031*f,1.462)];
          if(prev)for(let k=0;k<7;k++){
            if(k===4)continue;
            m.quad(prev[k],row[k],row[k+1],prev[k+1],
              ['#b9cbd5','#e7eff3','#e9f1ef','#cedfea',null,'#bfdae6','#a6c4cf'][k],M.snow);
          }
          prev=row;
        }
      }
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
      const p=[.46*Math.sin(i)+.536,.34*Math.cos(i),1.534];
      m.tri(p,radial(p,i,.087,.023),radial(p,i+1,.046,.017),i%2?'#8ec7be':'#b9e1cf',M.water);
    }
  }
  landscape.pasture = (m,h,o) => {
    local(m,14.51,23.678,h(14.51,23.678),m=>stockTank(m,o.snowy));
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
  PP.COUNTRY3D = {handStand,woolPost,harvestPoint,fieldContact,earthBasket,seedBed,mulch,settleMulch,groundPaint,pathPaint,trackGap,trampled,stalls,relief,grove,farmerTree,understory,animalBlock,millStep,millExit,millSpace,millPose,millSeat,millGrip,millTurn,millPause,letGo,pumpGrip,pumpRest,pressGrip,pressRest,leverStand,leverView,plotFocus,sites, obstacles, barriers:id=>barriers[id] || empty, solid, reserve, build, products, taking, dyn};
  (PP.geometryModules ||= {}).country3d = loadCountry3d;
})();
