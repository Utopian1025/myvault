// 港务册。Blender 木牌、街上人名、货单与对话共用一个拼写，只有地标保留原文。
(function vellora(){
  'use strict';
  const P=window.PP||={};
  // 编号、门楣原文、地图译名、居民原名、居民译名、临街方向。
  const entries=[
    ["market","La Triglia","红鱼市集","Bianca","比安卡","红鱼埠"],
    ["bakery","Le Tre Spighe","三穗面包坊","Matteo","马泰奥","南门坡"],
    ["garden","Il Giglio","百合花房","Livia","莉维娅","西坡花阶"],
    ["works","La Spola","飞梭工坊","Ivo","伊沃","水磨桥"],
    ["pier","L’Ancora","铁锚驿站","Nerio","内里奥","东堤"],
    ["civic","La Loggia","钟楼议事厅","Elio","埃利奥","钟楼广场"],
    ["courier","","","Nico","尼科",""],
    ["neighbour","","","Ada","阿达",""],
    ["tourist","","","Viola","薇奥拉",""],
    ["cleaner","","","Bruno","布鲁诺",""]
  ];
  const book=Object.create(null);
  for(const [id,sign,name,local,person,lane] of entries)book[id]={id,sign,name,local,person,lane};
  const names={port:'Porto Vellora',zh:'维洛拉港',ship:'Vespero',vessel:'暮星号',
    square:'Piazza della Loggia',bell:'Vicolo dei Campanelli',coast:'Riva della Luna'};
  // 常住者按户和工时登记。旅人只来观景；商户打烊后的散步也不能再算一口人。
  const posts=[
    ['market','market','glen',6,20],['bakery','bakery','sheaf',6,19],
    ['garden','flowers','potter',8,19],['works','workshop','woodside',9,20],
    ['pier','quay','ringer',5,21],['civic','council','glazier',8,18],
    ['courier','delivery','quay',7,20],['neighbour','commons','courtyard',7,19],
    ['cleaner','shore','cistern',5,11]
  ];
  const roster=posts.map(([id,job,home,start,end])=>{
    const r=book[id];return {id,job,home,person:r.person,local:r.local,start,end,world:'metro',place:r.name||'维洛拉港'};
  });
  // id、工种、工作地点、目的地、原名、译名、职业、上工、收工、住处。
  for(const [id,job,place,world,local,person,role,start,end,home] of [
    ["farmer","grain","风车农场","farm","Paolo","保罗","麦农",5,13,"sheaf"],
    ["reaper","grain","风车农场","farm","Clara","克拉拉","种粮人",11,19,"sheaf"],
    ["tiller","garden","四季菜园","garden","Rosa","罗莎","菜农",6,15,"courtyard"],
    ["herder","herd","向阳牧场","pasture","Pietro","彼得罗","牧人",5,13,"glen"],
    ["dairy","herd","向阳牧场","pasture","Alma","阿尔玛","乳酪师",12,20,"glen"],
    ["keeper","fruit","花蜜果园","orchard","Mira","米拉","蜂农",7,15,"courtyard"],
    ["grower","fruit","花蜜果园","orchard","Emilio","埃米利奥","果农",11,19,"courtyard"],
    ["coppice","forest","温带森林","forest","Silvio","西尔维奥","护林人",6,15,"woodside"],
    ["charcoal","charcoal","林边炭窑","forest","Teresa","特蕾莎","烧炭人",9,18,"woodside"],
    ["netter","fish","暮星栈桥","metro","Aldo","阿尔多","渔夫",4,12,"quay"],
    ["boatwright","dock","铁锚驿站","metro","Gino","吉诺","船匠",10,19,"quay"],
    ["spring","water","西坡泉眼","metro","Lorenzo","洛伦佐","守泉人",6,15,"cistern"],
    ["miller","mill","水磨桥","metro","Tessa","泰莎","磨坊主",5,14,"cistern"],
    ["potter","clay","陶匠之家","metro","Luca","卢卡","陶匠",8,17,"potter"],
    ["glazier","glass","彩窗作坊","metro","Irene","伊蕾内","彩窗匠",8,17,"glazier"],
    ["ringer","weave","铃匠之家","metro","Otto","奥托","制铃师",9,18,"ringer"],
    ["builder","repair","木料场","metro","Rocco","罗科","泥瓦匠",7,16,"stone"],
    ["cook","kitchen","邻里灶房","metro","Marta","玛尔塔","厨娘",10,19,"stone"]
  ]){
    const member={id,job,place,world,local,person,role,start,end,home};
    roster.push(member);book[id]=member;
  }
  const duty=(p,h)=>h>=p.start&&h<p.end||p.id==='cleaner'&&h>=15&&h<20;
  P.VELLORA={...names,book,roster,duty,get:id=>book[id],shops:entries.slice(0,6).map(([id])=>book[id])};
  (P.geometryModules||={}).vellora=vellora;
})();
