// 雾岬纵谷。层名只用于导览，地形的坐标和高度从崖顶贯通到最下面的泉床。
// 一格横向 45 cm；先落一块连续三角网，再从同一批顶点取角色脚高、岸线和地图。
// 不把各个生态放到传送门列表。旧家园的导航只负责走到西壁隘口。
(function loadDepthLand(){
  'use strict';
  const P=window.PP,{abs,floor,round,cos,sin,min,max,hypot,sqrt,PI}=Math;
  const K=2.83/1.155,TAU=2*PI,scale=.45,drop=scale/K;
  const clamp=(v,a=0,b=1)=>max(a,min(v,b)),smooth=v=>(v=clamp(v),v*v*(3-2*v));
  const ease=(a,b,v)=>smooth((v-a)/(b-a)),mix=(a,b,f)=>a+(b-a)*f;
  const rnd=(i,j=1)=>{const n=sin(i*198.137+j*71.137)*32167.331;return n-floor(n)};
  const point=(x,y,z)=>({u:x,v:y,z});
  // 入口在泉床西壁。三次转折令崖顶天光退出视野，谷内的光从下一道缝隙慢慢接进来。
  const throat=[[13.25,24,-33.5,1.59],[10.16,24,-33.5,1.69],[7.213,24,-34.041,1.703],
    [4.593,24.321,-35.383,1.651],[2.478,25.524,-36.949,1.891],[1.58,27.745,-38.35,1.934],
    [1.21,30.24,-39.892,1.776],[-.587,32.214,-40.911,1.975],[-3.357,32.753,-42.36,2.172],
    [-5.947,32.115,-42.36,2.489],[-8.05,31.15,-42.36,2.44]];
  const trail=[
    {
      id:'canopy',name:'雨冠林',word:'跟着滴水，找树梢间的风帆',seed:41,
      // 从桤木顶的云隙下到雾林。入口离谷底风架很近，中间却隔着两条真实的山脊。
      main:[[-8.05,31.15,-169,11],[-24,25,-171,12],[-37,16,-179,15],[-50,1,-192,10],
        [-45.77,-22,-201,18],[-39,-35,-209,14],[-20,-43,-217,11],[-6,-49,-228,21],
        [15,-43,-238,14],[32,-51,-247,11],[47,-61,-259,16],[64,-54,-267,11],
        [78,-38,-276,17],[81,-17,-282,17],[78,-5,-294,12],[62,6,-304,12],
        [50,13,-311,18],[54,25,-317,11],[62,34,-319,10]],
      branches:[
        [2,[-58,26,-188,11],[-71,19,-197,15],[-76,-3,-205,12],[-70,-18,-207,10],4],
        [4,[-32,-16,-209,11],[-24,-7,-211,17],[-7,-13,-222,12],[-1,-29,-225,10],7],
        [7,[-7,-66,-224,8],[6,-80,-218,15],[22,-75,-223,11],[28,-64,-235,8],9],
        [11,[52,-39,-272,10],[40,-29,-276,16],[46,-15,-289,11],[54,-1,-298,10],15],
        [13,[104,-20,-284,8],[108,-4,-289,14],[102,7,-293,9]],
        [16,[32,7,-309,10],[19,13,-306,17],[18,26,-301,11],[29,38,-297,14]]],
      pins:[
        ['view','驮篮台',-8.05,31.15],['view','折枝台',-37,16],['work','苔溪',-48,-21,0],
        ['view','鸟浴石',-71,19],['work','落果坡',-24,-7,1],['view','悬林天窗',-6,-49],
        ['view','风倒木',6,-80],['view','浮种隘',47,-61],['work','枯枝窝',40,-29,2],
        ['view','雨幕潭',108,-4],['view','金叶高地',29,38],['view','风帆台',62,34]],
      springs:[[-52,-22,8.6,6.73],[-72,17,6.61,4.796],[-8,-51,8.31,5.57],[107,-4,6.9,5.36]],
      eyes:[[-43,-19,14.6,12.51],[-6,-49,15.4,13.638],[19,12,10.6,9.08],[81,-31,11.6,11.63],[-74,19,8.32,6.89],[47,-61,7.2,6.118]],
      // 主林窗随岩层的走向撕开一条偏缝。它负责屋盖和入射光，不会移动原树根和落泉。
      cleft:[29.227,18.19,16.574,12.184,.647],
      links:['牵引篮','滑帆索道']
    },
    {
      id:'wind',name:'鸣风峡',word:'看风带的方向，沿背风面下行',seed:72,
      main:[[108,68,-453,10],[116,83,-457,10],[105,95,-469,15],[91,96,-476,10],
        [77,89,-486,17],[63,81,-492,9],[42,84,-504,10],[30,71,-516,11],
        [28,55,-521,17],[9,47,-530,12],[-8,55,-538,11],[-25,66,-541,18],
        [-37,86,-553,12],[-27,99,-566,16],[-9,106,-573,10],[4,115,-581,15],
        [12,127,-587,12],[11,136,-588,7],[16,141,-589,9]],
      branches:[
        [2,[105,113,-468,10],[97,126,-461,14],[81,129,-470,8],[65,119,-482,15],[71,104,-484,9],4],
        [5,[63,65,-496,10],[77,53,-502,14],[66,37,-512,9],[49,34,-523,12],[37,39,-522,9],8],
        [6,[38,106,-516,10],[27,111,-522,14],[14,101,-528,8],[17,85,-522,9],7],
        [9,[3,31,-534,9],[-19,20,-537,14],[-31,39,-544,9],11],
        [11,[-42,63,-542,9],[-58,74,-547,16],[-61,96,-558,10],[-49,108,-562,9],13],
        [15,[-9,123,-584,9],[-21,134,-588,14],[-12,148,-592,11],[1,144,-588,8],[9,138,-588,6],18]],
      pins:[
        ['view','迎风台',108,68],['work','热息岩口',77,89,0],['view','白沙岭',97,126],
        ['work','风穗坡',77,53,1],['view','悬翼壁',27,111],['view','鸣石廊',28,55],
        ['view','飞羽洼',-19,20],['work','背风巢',-58,74,2],['view','天琴梁',-27,99],
        ['view','暮照崖',-21,134],['view','潜流口',16,141]],
      springs:[[-24,68,6.9,4.61],[-17,22,5.9,4.6],[67,120,4.8,4.15]],
      eyes:[[75,88,11.2,8.3],[26,54,12.8,9.8],[-25,67,9.99,7.3],[-58,74,6.31,8.4],[97,126,7.8,4.9],[6,117,9.13,8.27]],
      links:['滑帆索道','回流岩阶']
    },
    {
      id:'grotto',name:'星潮窟',word:'沿着微光和水声，找到暗河的源头',seed:137,
      main:[[16,154,-738,10],[38,158,-745,11],[48,148,-757,15],[52,128,-767,12],
        [68,111,-772,19],[85,99,-783,12],[90,81,-794,13],[74,71,-801,11],
        [62,59,-811,21],[51,40,-821,12],[29,34,-830,11],[12,41,-839,17],
        [3,59,-848,12],[-13,74,-859,15],[-29,79,-868,10],[-49,68,-882,13],
        [-44,48,-893,21],[-62,37,-898,11],[-78,42,-907,19]],
      branches:[
        [2,[69,155,-764,9],[85,147,-772,13],[88,130,-777,9],4],
        [3,[33,121,-772,10],[20,111,-779,16],[26,96,-782,13],[43,98,-778,9],4],
        [6,[105,65,-798,11],[101,46,-807,17],[84,43,-809,8],8],
        [9,[51,22,-824,7],[36,6,-829,16],[13,16,-834,9],11],
        [13,[-3,95,-866,10],[-13,111,-878,13],[-38,103,-881,9],[-50,91,-882,11],15],
        [15,[-67,84,-891,10],[-85,77,-902,12],[-93,57,-905,8],18]],
      pins:[
        ['view','岩阶底',16,154],['view','滴萤顶',48,148],['work','漂木汊',68,111,0],
        ['view','潮音石室',20,111],['view','水镜廊',101,46],['work','星蕈床',61,55,1],
        ['view','空壳坡',36,6],['view','盲虾汀',12,41],['view','钟乳小径',-13,111],
        ['work','月砂浅湾',-44,48,2],['view','潮汐指骨',-85,77],['end','星泉眼',-78,42]],
      springs:[[46,148,5.91,4.27],[72,111,9.97,7.895],[19,109,7.11,5.878],[100,42,11.7,6.541],
        [66,68,10.4,5.82],[12,42,9.33,7.793],[-48,48,10.9,8.73],[-83,43,11.9,9.89]],
      eyes:[],links:['回流岩阶',null]
    }
  ];
  // 下层支流侵蚀出的石道。全段能走、能原路退，首尾隔着一整道拱壁，
  // 两边出口在水平面只相隔十来格，行程却顺着溶槽绕了两百多格。
  const chute=[[16,141,-589,4.2],[20,144,-590,5.16],[29,143,-594,5.76],[42,150,-604,7.23],[45,167,-614,6.54],[32,182,-624,6.8],[21,188,-630,8.7],
    [5,193,-638,6.1],[-11,188,-647,7.2],[-24,177,-659,10.4],[-36,158,-672,7],
    [-45,141,-683,6.8],[-34,124,-697,10.1],[-16,123,-709,6.4],[-6,138,-720,7.9],
    [1,153,-732,6.4],[16,154,-738,4.116]];
  const chuteDef={id:'spill',name:'回流岩阶',word:'沿水痕绕过风眼，下方有微光',seed:207,
    main:chute,branches:[],pins:[['view','潜流口',16,141],['view','回旋滩',21,188],
      ['view','烟瀑口',-24,177],['view','静听石',-34,124],['view','岩阶底',16,154]],
    springs:[[-26.42,179.27,6.37,5.12],[-35,126,4.65,4.013]],eyes:[[47.86,165.54,4.67,6.963],[-28.71,180.94,7.11,6.026]],links:['鸣风峡','云沼台']};
  // 各层的高度都相对上层谷口。同一个农沟的水会先进入林下，再从风口到达台沼。
  // ID 和层序分开，因而添加新地貌不改变原有工位、动植物和采样的标识。
  const meadow={
    id:'meadow',name:'谷口梯野',word:'顺着灯下的叶尖穿过花田，找水沟边的低拱',seed:351,
    main:[[-8.05,31.15,-106,11],[5,24,-107,11],[16,11,-112,14],[33,6,-114,11],
      [49,18,-120,17],[67,31,-124,12],[68,54,-126,16],[61,69,-131,10],
      [43,81,-135,18],[32,96,-138,11],[17,104,-142,14],[4,121,-144,17],[-19,125,-149,12],
      [-37,113,-151,16],[-49,94,-156,13],[-47,80,-162,11],[-34,70,-167,9],[-25,64,-169,9]],
    branches:[
      [2,[10,-6,-110,10],[20,-23,-115,14],[43,-24,-117,11],[56,-12,-119,14],[64,7,-121,11],4],
      [1,[21,35,-112,12],[41,47,-124,17],[52,52,-124,9],6],
      [5,[85,20,-122,8],[101,35,-122,13],[93,53,-124,12],6],
      [8,[60,96,-136,11],[67,116,-134,17],[53,134,-136,13],[30,128,-140,10],11],
      [10,[8,87,-139,12],[17,70,-137,16],[32,65,-133,9],8],
      [13,[-54,126,-155,11],[-73,117,-158,15],[-74,96,-158,14],14]],
    pins:[
      ['view','篾篮井',-8.05,31.15],['work','山麓浅畦',16,11,0],['view','石堤下',20,-23],
      ['view','栗草围',41,47],['view','朝露石',101,35],['work','授粉花坪',43,81,1],
      ['view','废鸟台',67,116],['view','麦芒台',17,70],['view','风车坡',4,121],
      ['work','倒榆林',-73,117,2],['view','林荫关',-25,64]],
    springs:[[18,7,6.8,5.17],[43,50,7.45,5.971],[96,38,5.4,5.7],[-45,97,5.13,6.128]],
    eyes:[[16,11,12.14,12.78],[51,23,17.5,14.16],[44,79,15.32,14.67],[19,76,11.23,13.44],
      [3,121,13.41,15.05],[-66,111,10.31,12.2],[68,114,13.79,12.814]],
    links:['牵引篮','林荫关']
  };
  const fen={
    id:'fen',name:'云沼台',word:'借巨叶遮雨，随水痕寻找下滩的木筏',seed:97,
    main:[[16,154,-738,11],[32,157,-746,12],[48,147,-751,16],[63,131,-757,14],
      [83,134,-765,21],[99,151,-771,14],[103,171,-778,12],[89,185,-787,18],
      [69,182,-796,12],[52,194,-804,19],[33,201,-814,11],[25,218,-823,17],
      [4,228,-831,13],[-14,216,-839,16],[-17,195,-843,11],[-35,178,-849,17],
      [-57,181,-853,12],[-63,195,-859,14],[-54,205,-861,11],[-48,201,-863,9]],
    branches:[
      [2,[40,125,-759,11],[53,108,-763,16],[76,109,-764,12],4],
      [5,[119,149,-776,11],[134,167,-779,17],[126,189,-783,11],[105,198,-786,12],7],
      [7,[84,208,-792,14],[65,225,-800,17],[47,218,-809,11],10],
      [9,[39,180,-808,11],[16,184,-819,17],[10,203,-822,9],11],
      [12,[-6,248,-835,10],[-30,257,-844,14],[-47,235,-849,12],[-34,221,-844,10],13],
      [15,[-38,157,-850,10],[-56,141,-855,17],[-76,144,-854,9],[-87,162,-859,14],[-83,187,-861,9],17]],
    pins:[
      ['view','岩阶底',16,154],['view','叶背滩',53,108],['work','芦苇弯',83,134,0],
      ['view','湿风口',134,167],['view','悬水林',89,185],['work','绒苔岸',65,225,1],
      ['view','青天涡',16,184],['view','白雨帘',4,228],['view','藻海眼',-30,257],
      ['work','萤卵泽',-35,178,2],['view','枯舟庭',-56,141],['view','引水槽',-48,201]],
    springs:[[48,146,8.7,7.34],[50,111,10.41,7.6],[86,134,12.7,9.72],[131,166,9.48,12.26],
      [88,182,10.87,8.241],[62,224,9.34,9.77],[16,184,8.9,12.31],[29,214,6.3,7.38],[-31,256,9.76,10.01],
      [-37,179,11.6,9.31],[-57,143,10.23,9.43],[-87,161,9.57,8.02],[-64,195,5.28,5.74]],
    eyes:[[88,138,13.3,16.15],[50,108,12.2,13.02],[129,166,10.53,8.63],[19,184,17.58,12.96],
      [67,226,15.34,12.76],[-32,179,12.5,13.234],[-30,256,8.7,10.4],[-57,144,13.5,11.06]],
    cleft:[44.28,203.316,34.737,18.964,.699],
    links:['回流岩阶','引水木筏']
  };
  const hearth={
    id:'hearth',name:'琥珀庭',word:'循着地热泉的烟气，穿过窑街去听石门',seed:1627,
    main:[[-78,42,-1184,12],[-61,55,-1189,11],[-42,55,-1194,18],[-24,55,-1204,13],
      [-4,40,-1214,21],[6,22,-1222,13],[27,14,-1227,18],[38,-5,-1236,12],
      [34,-24,-1246,18],[22,-43,-1257,12],[4,-51,-1265,20],[-8,-69,-1273,14],
      [-5,-90,-1283,18],[-25,-106,-1293,15],[-49,-107,-1301,13],[-69,-96,-1309,18],
      [-76,-75,-1317,13],[-65,-63,-1323,9],[-52,-62,-1327,8]],
    branches:[
      [1,[-70,73,-1191,11],[-49,89,-1199,16],[-23,83,-1202,14],3],
      [3,[-39,37,-1207,10],[-30,17,-1216,19],[-14,4,-1220,10],5],
      [5,[19,45,-1224,11],[41,49,-1231,19],[57,26,-1231,13],6],
      [7,[57,-8,-1240,10],[74,-29,-1249,17],[58,-50,-1251,11],[35,-61,-1259,14],9],
      [10,[-14,-36,-1274,10],[-35,-32,-1280,17],[-32,-54,-1281,10],11],
      [13,[-20,-127,-1299,13],[-45,-144,-1303,16],[-71,-132,-1307,11],15]],
    pins:[
      ['view','旧潜钟台',-78,42],['view','釉沙洞',-49,89],['view','灶烟道',-42,55],
      ['work','析晶泉',-4,40,0],['view','白土坡',-30,17],['view','水罐街',41,49],
      ['work','余火窑',34,-24,1],['view','萤市口',74,-29],['view','回烟廊',4,-51],
      ['view','热雾潭',-35,-32],['work','屋后灰田',-5,-90,2],['view','无声炉',-45,-144],
      ['view','听石门',-52,-62]],
    springs:[[-51,88,7.31,6.24],[1,43,10.34,7.63],[42,45,8.82,6.12],
      [70,-26,4.998,6.331],[-36,-31,10.13,9.43],[-66,-91,6.62,6.78]],
    eyes:[],links:['潜钟','听石门']
  };
  const vortex={
    id:'vortex',name:'静旋渊',word:'听落水的回响，找到逆流上涌的冷泉',seed:2724,
    main:[[-52,-62,-1327,9],[-33,-62,-1336,13],[-16,-48,-1347,16],[5,-48,-1362,11],
      [20,-61,-1371,20],[33,-83,-1382,12],[27,-102,-1394,18],[5,-120,-1408,11],
      [-19,-127,-1422,21],[-39,-129,-1435,14],[-58,-148,-1448,18],[-56,-172,-1462,13],
      [-39,-189,-1472,16],[-11,-192,-1487,12],[13,-179,-1496,18],[37,-182,-1511,13],
      [57,-164,-1529,21],[62,-144,-1546,11],[78,-127,-1562,14],[101,-119,-1576,20],
      [122,-135,-1590,14],[122,-156,-1602,12],[106,-174,-1612,23]],
    branches:[
      [2,[-19,-25,-1356,11],[9,-16,-1364,18],[31,-31,-1368,12],4],
      [4,[0,-83,-1381,12],[-24,-89,-1393,19],[-9,-104,-1403,10],7],
      [8,[-36,-110,-1434,11],[-62,-102,-1441,17],[-80,-126,-1444,12],10],
      [11,[-77,-183,-1461,12],[-62,-211,-1474,20],[-38,-215,-1479,11],12],
      [13,[-2,-212,-1491,11],[21,-228,-1502,17],[46,-204,-1513,12],15],
      [17,[49,-123,-1549,9],[59,-103,-1560,13],[80,-99,-1568,9],18],
      [20,[139,-113,-1595,11],[159,-134,-1598,16],[154,-162,-1603,12],[137,-187,-1609,9],22]],
    pins:[
      ['view','听石门',-52,-62],['view','凝霜坡',9,-16],['work','冰泉口',20,-61,0],
      ['view','漂鳞滩',-24,-89],['view','古漩崖',-62,-102],['view','雾笼',-58,-148],
      ['view','透石廊',-62,-211],['work','星尘弯',13,-179,1],['view','寒钟室',21,-228],
      ['view','双弧泉',57,-164],['view','逆水梯',59,-103],['work','沉砂汊',101,-119,2],
      ['view','虹晕林',159,-134],['end','回声之眼',106,-174]],
    springs:[[14,-60,10.581,8.3],[-25,-85,10.6,8.84],[-57,-150,7.4,11.87],[-56,-209,13.6,10.6],
      [15,-178,11.07,9.01],[59,-164,13.14,9.58],[99,-115,11.61,9.31],[105,-174,16.917,16.159]],
    eyes:[],links:['听石门',null]
  };
  const [canopy,wind,grotto]=trail;
  canopy.main[0][2]=-171;
  canopy.main.unshift([-25,64,-169,10],[-12,53,-169,11]);
  canopy.branches=canopy.branches.map(b=>b.map(v=>typeof v==='number'?v+2:v));
  canopy.links=['林荫关','滑帆索道'];
  canopy.pins[0]=['view','林荫关',-25,64];
  canopy.pins.push(['view','落花隘',-8.05,31.15]);
  grotto.links=['引水木筏','潜钟'];
  grotto.pins[0][1]='栈舟滩';
  grotto.pins.at(-1)[0]='view';grotto.pins.at(-1)[1]='潜钟井';
  grotto.main[1]=[34,150,-745,12];
  for(const p of [...grotto.main,...grotto.branches.flat()])if(Array.isArray(p))p[2]-=192;
  const defs=[canopy,wind,grotto,chuteDef,meadow,fen,hearth,vortex],order=[4,0,1,3,5,2,6,7];
  const layers=order.filter(i=>i!==3).map(i=>defs[i]);
  layers.forEach((q,i)=>{q.tier=i+1});chuteDef.tier=3.5;
  // 两条岩道共用同一个断面。相邻网格的采样间距可以不同，切口以内的路宽、拱顶和高度则精确一致。
  const runs=[
    {name:'牵引篮',a:-1,b:4,from:throat.at(-1),to:meadow.main[0],speed:1.62},
    {name:'滑帆索道',a:0,b:1,from:canopy.main.at(-1),to:wind.main[0],speed:3.26},
    {name:'引水木筏',a:5,b:2,from:fen.main.at(-1),to:grotto.main[0],speed:3.074},
    {name:'潜钟',a:2,b:6,from:grotto.main.at(-1),to:hearth.main[0],speed:1.721}
  ];
  for(const r of runs){
    const dx=r.to[0]-r.from[0],dy=r.to[1]-r.from[1],dz=r.to[2]-r.from[2];
    r.len=hypot(dx,dy);r.rise=dz;r.deep=r.len<.1;
    r.tx=r.deep?1:dx/r.len;r.ty=r.deep?0:dy/r.len;
    r.metres=hypot(r.len*scale,dz*drop);r.duration=r.metres/r.speed;
  }
  const cab=(index,f)=>{
    const r=runs[index],d=f*r.len;
    let t=f;
    if(!r.deep){
      // 平台收齐船尾和两片帆再下坡。二次过渡接直坡，给缆轮留下连续的切向。
      // 进度仍按主索水平投影计算，停靠点、反走、角色眼位与途中重进共享一个位置函数。
      const apron=index===1?5.07:5.691,span=r.len-2*apron,lip=2.81/span;
      const x=clamp((d-apron)/span),s=min(x,1-x);
      const y=(s<lip?s*s/(2*lip):s-lip*.5)/(1-lip);
      t=x>.5?1-y:y;
    }
    return point(r.from[0]+d*r.tx,r.from[1]+d*r.ty,mix(r.from[2],r.to[2],t)-
      (index===1?sin(t*PI)*5.343:index===2?sin(t*PI*2)*3.629:0));
  };
  function joint(side,p,a,b,link,cable=false){
    const k=hypot(a,b),h=cable?2.524:0,X=a/k,Y=b/k;
    return {side,x:p[0]-side*X*h,y:p[1]-side*Y*h,z:p[2],X,Y,link,cable,
      radius:cable?5.336:3.848,height:cable?24.86:16.881};
  }
  const doors=[
    [joint(1,canopy.main[0],.824,-.566,4),joint(-1,runs[1].from,runs[1].tx,runs[1].ty,1,true)],
    [joint(1,runs[1].to,runs[1].tx,runs[1].ty,0,true),joint(-1,chute[0],.802,.598,3)],
    [joint(1,runs[2].to,runs[2].tx,runs[2].ty,5,true)],
    [joint(1,chute[0],.802,.598,1),joint(-1,chute.at(-1),1,.139,5)],
    [joint(-1,canopy.main[0],.824,-.566,0)],
    [joint(1,chute.at(-1),1,.139,3),joint(-1,runs[2].from,runs[2].tx,runs[2].ty,2,true)],
    [joint(-1,hearth.main.at(-1),1,.019,7)],
    [joint(1,hearth.main.at(-1),1,.019,6)]
  ];
  const away=(j,x,y)=>j.side*((x-j.x)*j.X+(y-j.y)*j.Y);
  const along=(j,x,y)=>(y-j.y)*j.X-(x-j.x)*j.Y;
  // 四处码头共用停泊净空。起桩在站心，预留跳板、船舷和驶离时的一段直线。
  function inBerth(L,x,y,pad=0){
    for(const j of L.doors){
      if(!j.cable||abs(x-j.x)>9.23+1.415*pad||abs(y-j.y)>9.23+1.415*pad)continue;
      const run=2.524-away(j,x,y);
      if(run>=-.62-pad&&run<=10.7+pad&&abs(along(j,x,y))<=2.21+pad)return true;
    }
    return false;
  }
  const closest=(index,x,y,z)=>doors[index].find(t=>abs(t.z-z)<23&&abs(x-t.x)<23&&abs(y-t.y)<23&&away(t,x,y)>-13.7);
  // 法线采样可以多取山脊背后一格。行走检测则严格到两侧相接的平面为止。
  // 两条山路的外缘有时只差半格。两列负采样若被通行地包围，会被拉成几十层高的薄刀，
  // 还会错误接住横伸的悬岩。按实际三角网六邻域找小孤片，保留接外壁、石门和泉井的岩芯。
  function easeSpurs(rim,track,nx,ny,xmin,ymin,step,sheets,index,ends){
    const seen=new Uint8Array(rim.length),near=[-1,1,-nx,nx,-nx-1,nx+1],patch=[];
    for(let k=nx+1;k<rim.length-nx-1;k++){
      if(seen[k]||rim[k]>0||rim[k]<-.79*step)continue;
      const cells=[k];
      seen[k]=1;
      let keep=false;
      for(let i=0;i<cells.length;i++){
        const j=cells[i],ix=j%nx,iy=floor(j/nx);
        if(ix<1||iy<1||ix>=nx-1||iy>=ny-1)keep=true;
        if(rim[j]<-.79*step||cells.length>8)keep=true;
        if(!keep){
          const x=xmin+step*ix,y=ymin+step*iy;
          if(track[j]<7.43||sheets.some(w=>hypot((x-w.x)/w.rx,(y-w.y)/w.ry)<1.472)||
            doors[index].some(g=>hypot(x-g.x,y-g.y)<24.63)||
            ends.some(p=>hypot(x-p[0],y-p[1])<8.764))keep=true;
        }
        if(ix<1||ix>=nx-1||iy<1||iy>=ny-1)continue;
        for(const d of near)if(rim[j+d]<=0&&!seen[j+d]){seen[j+d]=1;cells.push(j+d);}
      }
      if(!keep)patch.push(...cells);
    }
    if(!patch.length)return;
    for(const j of patch)rim[j]=step*2.344;
    for(const j of patch)for(let y=-2;y<=2;y++)for(let x=-2;x<=2;x++){
      const k=j+y*nx+x,r=step*(2.344-hypot(x,y));
      if(r<=rim[k]||rim[k]<=0||near.some(d=>rim[k+d]<=0))continue;
      rim[k]=r;
    }
  }
  function layout(def,index,prepared,slice){
    const {seed,main,id}=def,paths=[main,...def.branches.map(list=>list.map(v=>typeof v==='number'?main[v]:v))];
    const narrow=id==='spill';
    const seg=[],points=paths.flat();
    const start=main[0],end=main.at(-1),pads=[start,end];
    let run=0;
    for(const [row,path] of paths.entries())for(let j=1;j<path.length;j++){
      const a=path[j-1],b=path[j],dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],n=dx*dx+dy*dy;
      const d=hypot(dx,dy,dz/K);
      seg.push({a,b,dx,dy,dz,n,d,row,run,j});run+=d;
    }
    const step=narrow?1.177:1.427;
    const ex=i=>points.map(p=>p[i]-p[3]),xx=i=>points.map(p=>p[i]+p[3]);
    const xmin=floor(min(...ex(0))-11),ymin=floor(min(...ex(1))-11);
    const nx=round((max(...xx(0))+11-xmin)/step)+1,ny=round((max(...xx(1))+11-ymin)/step)+1;
    function probe(x,y){
      let line=1e6,side=-1e6,near=1e6,base=0,total=0,weight=0;
      for(let i=0;i<seg.length;i++){
        const {a,b,dx,dy,dz,n}=seg[i],u=x-a[0],v=y-a[1];
        const k=clamp((dx*u+dy*v)/n);
        const dist=sqrt((u-dx*k)**2+(v-dy*k)**2);
        const breadth=mix(a[3],b[3],k);
        const f=breadth-dist;
        side=max(f,side);
        const z=a[2]+dz*k;
        if(dist<line)line=dist;
        if(dist<near){base=z;near=dist}
        if(f< -11)continue;
        const w=(narrow?1.-ease(4.8,9.4,dist):1)/(.49+(dist*.219)**3.4);
        total+=z*w;weight+=w;
      }
      const band=sin(.144*x+1.736*seed)*1.264+sin(.214*y+.247*x-.073*seed)*.739+
        cos(.453*x-.166*y+1.39*seed)*.651+sin(.794*x+.712*y+seed)*.332;
      if(narrow){
        // 凹岸掏出偏在一侧的两处旧河湾。阳坡收紧，另一侧留贴崖的高滩。
        // 支槽不改变引路灯的中轴，也不把邻边高低相差百余格的地表接在一起。
        const erode=(cx,cy,rx,ry,k)=>min(rx,ry)*(1.-hypot((x-cx+(y-cy)*k)/rx,(y-cy)/ry));
        side=max(side,erode(47.81,163.83,9.873,15.891,.16),erode(39.2,181.53,9.1,8.79,.46),
          erode(-29.16,181.99,10.637,11.61,.52),erode(-20.83,187.76,8.739,6.286,-.55),
          erode(-41.1,137.42,12.396,7.61,.63),erode(12.37,195.68,11.65,7.57,.27));
        side-=ease(3.147,6.25,line)*(3.21*ease(15.19,3.54,hypot(x-35.4,y-164.7))
          +2.76*ease(14.624,4.21,hypot(x+20.5,y-168.2))+.657*sin(.516*x-.392*y));
      }
      side+=band*(narrow?.56:1);
      const flatness=ease(.364,5.118,line);
      const shelf=1.-ease(-2.,3.,side);
      const high=2.76*sin(x*.181-y*.095)+2.476*sin(y*.291-x*.043)+1.02*band;
      let ht=mix(base,weight>.0000001?total/weight:base,ease(.082,5.72,line)*.911)
        +high*(.14*flatness+.314*ease(5.12,14.,line))+shelf*.879;
      for(const pad of pads)ht=mix(pad[2],ht,ease(3.217,8.132,hypot(x-pad[0],y-pad[1])));
      let cap=ht+(narrow?18.8:41.7)+(narrow?3.55:10.4)*sin(.083*x-.052*y+seed*.248)+
        (narrow?2.34:8.51)*cos(.058*x+.123*y);
      if(narrow){
        // 地下水沿裂隙扩出三座不等高的钟形溶腔，中间仍是紧收的岩喉。
        // 与两处泉眼同轴，展示用的顶、实走的顶、隔门的预览共取这一列高度。
        const open=ease(7.6,19.45,min(hypot(x-start[0],y-start[1]),hypot(x-end[0],y-end[1])));
        // 顶下的台地截住落石，来水侧留蚀沟。路边有起伏，正中不添加额外台阶。
        const reach=ease(1.174,6.86,line),fan=ease(36.,51.,x)*ease(23.,8.,abs(y-164.34));
        const rim=ease(-27.,-36.,x)*ease(23.,4.,abs(y-181.72));
        const grit=.687*band+1.432*sin(x*.439+y*.259)+.942*sin(y*.841-x*.257);
        const bump=(2.74+.82*grit)*ease(.351,7.41,line-2.21)+.41*grit*flatness;
        ht+=open*(bump+reach*(fan*(5.44+1.341*grit)+rim*(2.643+.797*grit)));
        const arch=ease(-.612,6.47,side+.473*band);
        const room=(u,v,w,l)=>ease(1.13,.091,((x-u)/w)**2+((y-v)/l)**2);
        const nave=10.76*room(46,165,19,27)+16.81*room(-28,180,32,21)+18.65*room(-35,126,25,28);
        const fissure=.527*sin(.229*x-.076*y)+.394*cos(.412*y-.027*x)+.313*band;
        cap+=open*max(0,bump+4.35+5.648*arch+2.13*fissure+nave*(.651+.374*arch+.085*fissure));
      }
      if(index===5){
        // 一条旧汊后面才留住沉积的泥炭。水脊循着低岸交错伸展，通行的泥滩不垫高。
        const hump=(u,v,w,l,amp,k)=>{
          const b=(y-v)/l,a=(x-u+k*(y-v))/w;
          return amp*ease(1.145,.039,a*a+b*b);
        };
        const far=hump(69,144,9.2,14.3,7.922,-.142)+hump(72,122,9.94,8.831,6.26,.524)
          +hump(95,159,9.46,16.26,7.361,.294)+hump(114,183,8.64,11.3,4.903,-.863)
          +hump(78,172,13.72,9.26,6.679,.441)+hump(76,194,11.,10.37,9.54,.329)
          +hump(10,238,11.3,8.649,6.223,.744)+hump(-27,191,9.62,10.54,6.627,.424);
        const wind=.53*cos(.492*y-.283*x+.553*sin(x*.432))+.746*sin(.552*x+.189*y)+.477*band;
        const lift=ease(2.881,9.753,line)*far*(.939+.106*wind);
        // 开口有光的一侧水土丰厚，暗壁旁老叶离开岩顶。回流岩阶与木筏两端都不移动。
        const head=hump(84,141,17.4,20.36,9.345,.17)+hump(96,176,14.,15.6,8.89,-.384);
        cap+=head+.437*lift;ht+=min(lift,max(0,cap-18.43-ht));
      }
      if(index===6){
        // 屋后的逆坡接住天顶剥下的岩粉，泉眼旁的钙华台向低处蔓延，
        // 穿过窑街的旧道保留自然落差。放坡仍送到同一份地表、投影和人物脚下。
        const mound=(u,v,w,l,s,skew)=>{
          const b=(y-v)/l,a=(x-u+skew*(y-v))/w;
          return s*ease(1.327,.157,a*a+b*b);
        };
        const flow=sin(x*.258-y*.339)+.354*sin(y*.546+x*.917)+.216*band;
        const bank=mound(-20.3,42.2,8.3,12.7,5.781,.32)+mound(-5.2,53.8,11.6,5.64,7.46,.44)
          +mound(-45.7,-22.6,10.1,9.39,10.243,-.254)+mound(-37.2,-18.3,11.5,6.8,6.419,.836)
          +mound(8.6,-63.1,8.9,12.768,8.889,.451)+mound(-8.7,-50.3,9.2,6.35,5.363,.749)
          +mound(17.73,.49,7.4,12.8,8.79,-.12)+mound(43.4,11.6,9.2,11.735,5.047,.44);
        const rise=ease(2.434,9.38,line)*bank*(.948+.193*flow+.079*sin(.77*band));
        cap+=rise*.737;ht+=min(max(0,cap-18.32-ht),rise);
        // 热泉上方的岩顶受裂隙控制。沿两组错层向上溶蚀，完整保留梁底净高与实际地面。
        // 井边和层间口沿用原接缝，不把风化槽带进井筒。
        const fracture=.227*x-.083*y+.366*sin(.612*y+.742*band)+.214*band;
        const cross=.113*x+.169*y+.124*flow;
        const throat=ease(.076,.891,sin(fracture)+.132*sin(cross+flow*.27));
        const vault=ease(-.87,.693,cos(cross)+.33*flow);
        const safe=ease(9.17,18.82,hypot(x+78,y-42))*ease(8.83,19.,hypot(x+52,y+62));
        cap+=safe*(throat*(1.142+4.267*vault)+vault*(1.554+.844*sin(.37*x+.22*y))+.43*abs(flow));
      }
      if(index===4||index===0){
        // 花甸上方是开阔的山隘，雨林留出倒挂树冠伸展所需的垂直空间。
        const hills=sin(.096*x-.054*y+seed)+.658*cos(.21*x+.107*y+1.23)+.379*band;
        cap+=max(0,(index===4?22.1:10.3)+hills*(index===4?12.36:6.62));
        // 雨林内弯就在梯野篮井下。把向上生长的山脊揉进上部岩床，不让洞顶刺出草地。
        // 以真实井位限高，整层与石门远观网格必须走同一条曲面。
        if(index===0){
          const [u,v,z]=meadow.main[0],r=hypot(x-u,y-v);
          if(r<27.63){
            const bed=z-11.276+.91*sin(.21*x+.289*y)+.837*cos(.342*x-.134*y)-.073*r;
            const blend=max(0,4.-abs(cap-bed));
            cap=mix(min(cap,bed)-blend*blend/16.,cap,ease(15.23,27.63,r));
          }
        }
      }
      return {ht,side,line,cap};
    }
    const sheets=def.springs.map(([x,y,rx,ry],i)=>({x,y,rx,ry,z:prepared?.springs?.[i]??(probe(x,y).ht+.113)}));
    // 只给离线建景的门口截取局部原网格。索引、噪声、平滑次序和泉岸处理都与整层一致，
    // 外扩十一格让邻居影响落入缓冲区，不把预览加入可走地形缓存。
    const a0=slice?max(0,floor((slice.x-slice.r-xmin)/step)-11):0;
    const b0=slice?max(0,floor((slice.y-slice.r-ymin)/step)-11):0;
    const a1=slice?min(nx,floor((slice.x+slice.r-xmin)/step)+13):nx;
    const b1=slice?min(ny,floor((slice.y+slice.r-ymin)/step)+13):ny;
    const i0=max(1,a0),j0=max(1,b0),i1=min(nx-1,a1),j1=min(ny-1,b1);
    const columns=nx*ny;
    const {elev,rim,track,roofH}=prepared||{elev:new Float32Array(columns),rim:new Float32Array(columns),
      track:new Float32Array(columns),roofH:new Float32Array(columns)};
    const relative=(w,x,y)=>hypot((x-w.x)/w.rx,(y-w.y)/w.ry)
      +.06*sin(.799*x+.377*y)+.04*cos(.423*x-.561*y+.62*seed)
      +(narrow?.122*sin(.841*x+.519*y)+.096*cos(.386*x-.721*y):0);
    if(!prepared){
    const ends=[...pads,...def.pins.filter(x=>x[0]==='work').map(p=>[p[2],p[3],probe(p[2],p[3]).ht])];
    const transform=(x,y,s)=>{
      let h=s.ht;
      for(let k=2;k<ends.length;k++){
        const p=ends[k],d=hypot(x-p[0],y-p[1]);
        h=mix(p[2]+.043*sin(x*.82+y*.726),h,ease(1.12,5.792,d));
      }
      for(const w of sheets){
        const r=relative(w,x,y);
        if(r>1.524)continue;
        const rim=1.-ease(.781,1.524,r);
        const bank=w.z-.134-.827*(1.-ease(.363,.944,r))+.73*ease(.784,1.212,r)
          +.041*cos(1.672*x-1.32*y);
        h=mix(h,bank,rim);
      }
      return h;
    };
    if(slice)rim.fill(-1e6);
    for(let j=b0;j<b1;j++)for(let i=a0;i<a1;i++){
      const k=j*nx+i,x=xmin+i*step,y=ymin+j*step;
      if(slice&&away(slice.door,x,y)>21*step)continue;
      const s=probe(x,y);
      rim[k]=s.side;track[k]=s.line;roofH[k]=s.cap;
      elev[k]=transform(x,y,s);
    }
    // 浅沟和斜坡相接处按周围实地摊开。山脊另一面的高度不可穿墙混入。
    const soft=new Float32Array(columns);
    for(let pass=0;pass<4;pass++){
      soft.set(elev);
      for(let j=j0;j<j1;j++)for(let i=i0;i<i1;i++){
        const k=j*nx+i;
        if(rim[k]<-.03)continue;
        const x=xmin+i*step,y=ymin+j*step;
        const pad=min(hypot(x-start[0],y-start[1]),hypot(x-end[0],y-end[1]));
        let sum=0,parts=0;
        for(const q of [k-1,k+1,k-nx,k+nx]){
          if(rim[q]<0||abs(elev[k]-elev[q])>7.)continue;
          sum+=elev[q]-elev[k];parts++;
        }
        soft[k]+=sum/max(1,parts)*ease(2.384,4.45,pad)*mix(.832,.187,ease(3.4,11.,track[k]));
      }
      elev.set(soft);
    }
    }
    // 先拢成可盛水的岩盆，再凿出回水深槽。下坡一侧内缘必须高过水位，
    // 堤背顺着石脊缓落。以脚印通道为约束，把反坡向地势低处摊开。
    if(!prepared){
      const bank=new Float32Array(columns);
      bank.fill(-1e4);
      for(const w of sheets){
        for(let j=j0;j<j1;j++)for(let i=i0;i<i1;i++){
          const k=j*nx+i,x=xmin+i*step,y=ymin+j*step;
          if(abs(x-w.x)>w.rx*1.73+6||abs(y-w.y)>w.ry*1.73+6||rim[k]<-.2)continue;
          const d=relative(w,x,y);
          if(d<.684||d>1.751)continue;
          let f=ease(.684,1.023,d)*(1-ease(1.186,1.422,d));
          if(d>=1.003&&elev[k]<w.z){
            for(const a of [-1,1])for(const b of [k+a,k+a*nx,k+a*(nx+1)]){
              if(elev[b]<w.z&&relative(w,xmin+(b%nx)*step,ymin+floor(b/nx)*step)<1.003)f=1;
            }
          }
          const high=w.z+.232+.162*sin(.64*x+.792*y);
          if(high>elev[k]&&f>.012)bank[k]=max(bank[k],mix(elev[k],high,f));
        }
      }
      // 垂直方向 2.45 格才等于一格水平宽度。沿泉岸先留缓坡，再接回坡地。
      for(let pass=0;pass<11;pass++)for(let j=j0;j<j1;j++)for(let i=i0;i<i1;i++){
        const k=j*nx+i;if(rim[k]<-.2)continue;
        const a=step*mix(.676,1.338,ease(2.036,5.967,track[k]));
        for(const h of [k-1,k+1,k-nx,k+nx]){
          const shift=bank[h]-elev[h];
          if(shift>.021)bank[k]=max(bank[k],min(bank[h]-a,elev[k]+shift+.121));
        }
      }
      for(let k=0;k<columns;k++)elev[k]=max(elev[k],bank[k]);
    }
    // 星潮窟和静旋渊里有一侧被回水反复冲刷的冷槽。岩脊、支路和工位保留可涉水的岸，
    // 只把离路较远、四周能围成潭的部分掏深。落脚、游泳、岸线、透色和水生物共用这张床。
    if(!prepared&&(index===2||index===7))for(const w of sheets){
      if(index===2&&![19,100,12,-83].includes(w.x))continue;
      for(let j=j0;j<j1;j++)for(let i=i0;i<i1;i++){
        const k=j*nx+i,x=xmin+i*step,y=ymin+j*step;
        if(abs(x-w.x)>1.6*w.rx||abs(y-w.y)>1.6*w.ry||rim[k]<.157)continue;
        const radial=relative(w,x,y);
        if(radial>=.967||track[k]<1.923)continue;
        // 纵向岩层先决定卵石滩伸出的方向，交叠的两道细沟再把滩缘侵蚀成尖岬和弧湾。
        // 约两格的落脚带保持原高。沟底仍落在原有泉眼一带，梯度由缓变陡，不在步道外侧等距直降。
        const outcrop=cos(.301*x+.127*y+seed*.147)+.687*sin(.478*x-.329*y)+.372*sin(.812*x+.611*y);
        const fluting=.677*sin(.239*x-.381*y+w.x)+.323*sin(.679*x+.472*y);
        const ledge=2.626+.653*outcrop+.286*fluting;
        const deep=6.372+.585*fluting+.288*outcrop;
        const toe=ease(max(1.923,ledge-1.247),deep+.933,track[k]);
        const channel=ease(max(1.923,ledge),deep,track[k]);
        const gap=mix(toe,channel,.394)*(1.-ease(.416,.967,radial))*ease(.164,3.321,rim[k]);
        const chisel=gap*(12.896+2.48*cos(.245*x+.387*y)+1.146*sin(.318*x-.531*y));
        elev[k]-=chisel;
      }
    }
    // 靠近接缝时把各层收成同一处石门。通道在两张图里都多算一点，以便脚步插值、连续碰撞和视线检查。
    if(!prepared)for(let j=b0;j<b1;j++)for(let i=a0;i<a1;i++){
      const k=j*nx+i,x=xmin+i*step,y=ymin+j*step;
      const g=closest(index,x,y,elev[k]);if(!g)continue;
      const u=away(g,x,y),t=abs(along(g,x,y)),r=hypot(x-g.x,y-g.y);
      const strength=1.-ease(2.24,g.cable?10.67:9.37,u);
      const f=strength*(1.-ease(14.,20.,r));
      if(f<=0.)continue;
      rim[k]=mix(rim[k],min(g.radius-t,2.42+u),f);
      elev[k]=mix(elev[k],g.z,f*ease(-9.2,-4.28,u)*(1.-ease(g.radius,g.radius+4.35,t)));
      roofH[k]=mix(roofH[k],g.z+g.height,f);
    }
    // 只改被道路包围、不能形成真正山脊的薄夹角。已铺好的地面、泉底、顶板高度保持不变。
    if(!prepared)easeSpurs(rim,track,nx,ny,xmin,ymin,step,sheets,index,pads);
    function sample(arr,x,y,skip=null){
      const a=(x-xmin)/step,b=(y-ymin)/step,i=floor(a),j=floor(b);
      if(i<0||i>=nx-1||j<0||j>=ny-1)return skip;
      const k=j*nx+i,t=a-i,v=b-j;
      return arr[k]*(1.-max(t,v))+min(t,v)*arr[k+nx+1]+abs(t-v)*arr[k+(t>v?1:nx)];
    }
    const edge=(x,y)=>sample(rim,x,y,-1e4),clear=(x,y)=>sample(track,x,y,1e4);
    const ground=(x,y)=>edge(x,y)<0?null:sample(elev,x,y);
    const roof=(x,y)=>edge(x,y)<0?null:sample(roofH,x,y);
    // 每个网格顶点标记所在泉盆。水和地形使用完全相同的三角剖分；
    // 水面在地表真正穿过水位线的位置结束，不能按离圆心的距离截断水体。
    const basin=new Uint8Array(columns);
    for(let i=0;i<sheets.length;i++){
      const w=sheets[i];
      const lowX=max(0,floor((w.x-1.21*w.rx-xmin)/step)),endX=min(nx,(w.x+1.21*w.rx-xmin)/step+1);
      const lowY=max(0,floor((w.y-1.21*w.ry-ymin)/step)),endY=min(ny,(w.y+1.21*w.ry-ymin)/step+1);
      for(let row=lowY;row<endY;row++)for(let col=lowX;col<endX;col++){
        const k=row*nx+col;
        if(elev[k]<w.z&&relative(w,xmin+col*step,ymin+row*step)<1.003)basin[k]=i+1;
      }
    }
    const sampleBasin=(x,y,lip)=>{
      const a=(x-xmin)/step,b=(y-ymin)/step,i=floor(a),j=floor(b);
      if(i<0||j<0||i>=nx-1||j>=ny-1)return null;
      const k=j*nx+i;
      const id=basin[k]||basin[k+nx+1]||basin[k+(a-i>b-j?1:nx)];
      if(!id)return null;
      const h=ground(x,y),z=sheets[id-1].z;
      return h!=null&&h<z+lip?z:null;
    };
    // 只在切过水线的同一片三角面上承认低矮的岸唇。水面、投影、生态仍只查真实水位。
    // 坐标数组常带 z，不能把传给 water 的第三个实参解释成容差。
    const water=(x,y)=>sampleBasin(x,y,0),onBank=(x,y)=>sampleBasin(x,y,1.16)!=null;
    const pins=def.pins.map(([kind,name,u,v,at],i)=>({kind,name,u,v,at,z:ground(u,v),i,id:id+'.'+i}));
    const result={...def,index,doors:doors[index],start:point(...start),end:point(...end),nx,ny,xmin,ymin,step,
      paths,points,seg,pins,sheets,solids:[],total:run,edge,clear,ground,water,onBank,roof,
      raw:{rim,track,elev,roofH,sample,basin},walk:seg.reduce((s,b)=>s+(b.row?0:b.d),0)};
    return result;
  }
  const cache=new Map();
  function level(key,prepared){
    const index=typeof key==='number'?key:defs.findIndex(v=>v.id===key);
    if(index<0||index>=defs.length)return null;
    if(!cache.has(index))cache.set(index,layout(defs[index],index,prepared));
    return cache.get(index);
  }
  const hoop={open:PI*.346,guide:2.514};
  const wellPad=(r,bed)=>mix(.337*ease(1.823,2.277,r),bed,ease(3.09,4.879,r));
  P.DEPTH_LAND={level,wellPad,hoop,apron:(index,slice)=>layout(defs[index],index,null,slice),trail:layers,order,layers,runs,defs,throat,scale,drop,rnd,ease,clamp,mix,K,PI,TAU,closest,away,along,inBerth,cab,doors};
  (P.geometryModules||={}).depthLand=loadDepthLand;
})();
