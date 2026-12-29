// 菜园、花房和城堡手作共用同一套种子、原料与产物。菜谱只扣真实食材。
(function () {
  const PP = (window.PP = window.PP || {});
  const G = PP.G;
  const EC = PP.econ, I = EC.ITEMS, C = EC.CROPS, E = () => EC.E();
  const save = () => PP.save && PP.save.soon();
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const SN = { spring: '春', summer: '夏', autumn: '秋', winter: '冬' };
  const season = () => { try { return (PP.env && PP.env.at && PP.env.at('forest').season) || 'summer'; } catch (e) { return 'summer'; } };
  const sceneName=EC.sceneName;

  // ---------- 植物：菜园作物 + 花房稀有植物 ----------
  // shape：root 根茎 / leafy 叶菜 / vine 爬藤 / stalk 高秆 / bush 灌木 / flower 花 / cactus 仙人掌 / fern 蕨 / shroom 蘑菇 / tree 小树
  // c：[叶子深, 叶子浅, 果实 / 花, 果实暗面]；sea：当季；temp：花房里喜欢的温度
  const PL = {};
  const pl = (id, o) => (PL[id] = Object.assign({ id }, o));
  // 原有的 9 种
  pl('carrot', { name: '胡萝卜', shape: 'root', c: ['#3f8a44', '#7cc35a', '#f08a3a', '#c8602a'], sea: ['spring', 'autumn'], about: '埋在土里慢慢变甜，叶子像小羽毛。' });
  pl('berry', { name: '草莓', shape: 'bush', c: ['#3f8a44', '#6ab85a', '#e8405a', '#a82a40'], sea: ['spring'], flw: '#ffffff', about: '先开小白花，再结红红的果子。' });
  pl('corn', { name: '玉米', shape: 'stalk', c: ['#4c9a48', '#86cc6a', '#ffd36a', '#d8a030'], sea: ['summer'], about: '长得比主人还高，穗子一摇一摇。' });
  pl('sunflower', { name: '向日葵', shape: 'stalk', head: 'sun', c: ['#3f8a44', '#6ab85a', '#f6c43a', '#7a4a2a'], sea: ['summer'], about: '整天追着太阳转。' });
  pl('pumpkin', { name: '南瓜', shape: 'vine', ground: true, c: ['#3f8a44', '#6ab85a', '#f2832a', '#c05a1a'], sea: ['autumn'], about: '藤爬满一地，秋天结出大南瓜。' });
  pl('tomato', { name: '番茄', shape: 'vine', c: ['#3f8a44', '#6ab85a', '#e0402a', '#a02a1a'], sea: ['summer'], about: '要搭竹架子，一串一串地红。' });
  pl('cabbage', { name: '卷心菜', shape: 'leafy', c: ['#5a9a4a', '#a8d880', '#d8f0b0', '#8ab868'], sea: ['spring', 'autumn'], about: '一层层包得紧紧的。' });
  pl('tulip', { name: '郁金香', shape: 'flower', c: ['#3f8a44', '#6ab85a', '#f2608a', '#c03a5a'], sea: ['spring'], about: '春天第一批开的花。' });
  pl('melon', { name: '西瓜', shape: 'vine', ground: true, c: ['#3f8a44', '#6ab85a', '#3f8a44', '#245a2a'], stripe: '#9ad070', sea: ['summer'], about: '夏天的味道，切开是红瓤。' });
  // 新增的 13 种
  pl('potato', { name: '土豆', shape: 'root', round: true, c: ['#4c8a44', '#7cbc5a', '#d8b47a', '#a8844a'], sea: ['spring', 'autumn'], flw: '#e8d8f8', min: 50, n: [2, 4], sell: 5, hunger: 35, price: 3, about: '开淡紫色的小花，挖出来一串圆滚滚。' });
  pl('radish', { name: '小萝卜', shape: 'root', round: true, c: ['#4c9a48', '#86cc6a', '#e8506a', '#ffffff'], sea: ['spring', 'autumn', 'winter'], min: 25, n: [2, 4], sell: 3, hunger: 15, price: 2, about: '长得最快的菜，红皮白肉，脆脆的。' });
  pl('pea', { name: '豌豆', shape: 'vine', c: ['#4c9a48', '#a0dc78', '#7cc35a', '#4c8a3a'], sea: ['spring'], flw: '#f2b6d0', min: 50, n: [3, 5], sell: 4, hunger: 15, price: 2, about: '卷须会抓住架子往上爬，豆荚里排着一列小绿豆。' });
  pl('eggplant', { name: '茄子', shape: 'bush', long: true, c: ['#3f7a44', '#6aa858', '#7a4ab0', '#4a2a78'], sea: ['summer'], flw: '#c8a0f0', min: 70, n: [2, 3], sell: 7, hunger: 35, price: 4, about: '紫得发亮，花也是紫色的。' });
  pl('pepper', { name: '彩椒', shape: 'bush', c: ['#3f8a44', '#6ab85a', '#f0c030', '#e0602a'], sea: ['summer'], flw: '#ffffff', min: 80, n: [2, 4], sell: 7, hunger: 25, price: 4, about: '先绿后黄再变红，一株上三种颜色。' });
  pl('onion', { name: '洋葱', shape: 'root', round: true, tall: true, c: ['#4c9a48', '#86cc6a', '#e8c8a8', '#b88a5a'], sea: ['autumn', 'winter'], min: 60, n: [2, 3], sell: 5, hunger: 20, price: 3, about: '叶子是空心的管子。切的时候会流眼泪。' });
  pl('wheat', { name: '小麦', shape: 'stalk', head: 'ear', c: ['#6a9a48', '#a8c870', '#e8c860', '#c8a040'], sea: ['summer', 'autumn'], min: 100, n: [3, 5], sell: 6, hunger: 20, price: 3, about: '风一吹一片金浪。磨成面粉能做松饼。' });
  pl('rice', { name: '稻子', shape: 'stalk', head: 'ear', droop: true, c: ['#5a9a48', '#9ac870', '#f0d878', '#c8a850'], sea: ['summer', 'autumn'], min: 130, n: [3, 5], sell: 7, hunger: 30, price: 4, about: '稻穗越饱满头垂得越低。' });
  pl('blueberry', { name: '蓝莓', shape: 'bush', c: ['#3f7a50', '#6aa868', '#4a6ad0', '#2a3a90'], sea: ['summer'], flw: '#f4f0e6', min: 110, n: [3, 5], sell: 9, hunger: 15, aff: 1, price: 5, about: '小铃铛一样的白花，结一簇簇蓝果子。' });
  pl('grape', { name: '葡萄', shape: 'vine', bunch: true, c: ['#4c8a44', '#7cbc5a', '#8a4ab0', '#5a2a80'], sea: ['autumn'], min: 150, n: [2, 3], sell: 12, thirst: 30, hunger: 15, price: 6, about: '爬满棚架，秋天一串串垂下来。' });
  pl('lavender', { name: '薰衣草', shape: 'bush', spike: true, c: ['#5a8a6a', '#8ab890', '#a888d8', '#7a5ab0'], sea: ['summer'], min: 90, n: [2, 4], sell: 8, aff: 2, price: 4, about: '香香的紫色花穗，蜜蜂最喜欢。' });
  pl('rose', { name: '玫瑰', shape: 'flower', bush: true, c: ['#3f7a44', '#6aa858', '#e0304a', '#a01a3a'], sea: ['spring', 'summer'], min: 120, n: [1, 3], sell: 12, aff: 4, price: 6, about: '有刺，但花开得特别好看。送给它好感大涨。' });
  pl('tea', { name: '茶树', shape: 'bush', c: ['#2f6a3a', '#5aa64e', '#9ad070', '#5aa64e'], sea: ['spring'], flw: '#ffffff', min: 140, n: [2, 4], sell: 9, thirst: 30, price: 5, about: '取嫩叶泡茶。' });
  // 花房里的稀有植物：只能从外面带回种子
  pl('moonfern', { name: '月光蕨', rare: true, shape: 'fern', c: ['#2f6a5a', '#5aa68e', '#cfeaff', '#8ac8e8'], from: 'forest', temp: 'cool', min: 120, about: '老林子深处的蕨，夜里叶尖会发微光。' });
  pl('bellflower', { name: '风铃草', rare: true, shape: 'flower', bell: true, c: ['#3f8a44', '#6ab85a', '#8a9af0', '#5a6ad0'], from: 'meadow', temp: 'mild', min: 90, about: '风一吹，像一串小铃铛在摇。' });
  pl('lotus', { name: '睡莲', rare: true, shape: 'flower', water: true, c: ['#3f8a5a', '#6ab87a', '#f8b8d0', '#e08aa8'], from: 'lake', temp: 'warm', min: 150, about: '要种在水盆里。白天开，傍晚合上。' });
  pl('edelweiss', { name: '雪绒花', rare: true, shape: 'flower', star: true, c: ['#7a9a7a', '#b8ccb0', '#f8f8f0', '#d8d8c8'], from: 'mountain', temp: 'cool', min: 140, about: '长在高山石缝里，花瓣毛茸茸的。' });
  pl('cactus', { name: '月下仙人掌', rare: true, shape: 'cactus', c: ['#3f8a54', '#7cc36a', '#ff8ab0', '#e05a8a'], from: 'desert', temp: 'warm', min: 180, about: '很少开花，一开就是一整夜。' });
  pl('orchid', { name: '兰花', rare: true, shape: 'flower', orchid: true, c: ['#3f7a44', '#6aa858', '#f0a8e8', '#c060b8'], from: 'jungle', temp: 'warm', min: 160, about: '雨林里挂在树上长的花，怕冷。' });
  pl('seagrape', { name: '海葡萄', rare: true, shape: 'vine', bunch: true, c: ['#3f8a6a', '#6ab88a', '#5ac8a8', '#2a8a7a'], from: 'beach', temp: 'warm', min: 100, about: '海边的藻，一颗颗像绿珍珠，咬起来会爆。' });
  pl('snowdrop', { name: '雪滴花', rare: true, shape: 'flower', bell: true, c: ['#4c8a5a', '#7cb88a', '#ffffff', '#d8e8f0'], from: 'snow', temp: 'cool', min: 110, about: '雪还没化就从雪里钻出来开花。' });
  pl('glowshroom', { name: '荧光蘑菇', rare: true, shape: 'shroom', c: ['#5a6a8a', '#8a9ab8', '#7af0d8', '#3ab8a8'], from: 'cave', temp: 'cool', min: 90, about: '星潮窟水边的蘑菇，入夜后会泛起青绿色的光。' });
  pl('baobab', { name: '猴面包树苗', rare: true, shape: 'tree', c: ['#4c8a44', '#86cc6a', '#c8a07a', '#8a6a4a'], from: 'savanna', temp: 'warm', min: 200, about: '长大了树干又粗又胖，能存很多水。' });
  pl('cloudflower', { name: '云朵花', rare: true, shape: 'flower', puff: true, c: ['#6a9ab8', '#a8c8e0', '#ffffff', '#d8e8f8'], from: 'farm', temp: 'mild', min: 130, about: '开出来像一小团云，会慢慢飘起来一点点。' });
  pl('starlily', { name: '星星百合', rare: true, shape: 'flower', star: true, c: ['#3f6a8a', '#6a9ab8', '#ffe070', '#f0a830'], from: 'academy', temp: 'mild', min: 160, about: '魔法学院后院的花，花心里有一颗小星星。' });
  pl('mossball', { name: '青苔球', rare: true, shape: 'shroom', moss: true, c: ['#3f7a3a', '#6aa858', '#86cc6a', '#4c8a44'], from: 'undergrove', temp: 'mild', min: 80, about: '雨冠林的风倒木上长出的小苔球，摸起来软软的。' });
  const PLANTS = Object.keys(PL), CROPS_IDS = PLANTS.filter((k) => !PL[k].rare), RARE_IDS = PLANTS.filter((k) => PL[k].rare);
  const ICON_OF = { root: 'carrot', bush: 'berry', vine: 'melon', stalk: 'corn', leafy: 'leaf', flower: 'flower', cactus: 'leaf', fern: 'leaf', shroom: 'sparkle', tree: 'leaf' };
  // 把新作物登记进商店 / 背包 / 菜地
  function timeText(min){return (min>=60?Math.floor(min/60)+' 小时':'')+(min%60?' '+min%60+' 分钟':'');}
  for (const id of CROPS_IDS) {
    const P = PL[id];
    if (!I[id]) I[id] = { kind: 'crop', name: P.name, sell: P.sell, icon: ICON_OF[P.shape], hunger: P.hunger, thirst: P.thirst, aff: P.aff, desc: P.about };
    if (!C[id]) C[id] = { min: P.min, item: id, n: P.n };
    const sid = Object.keys(I).find((k) => I[k].kind === 'seed' && I[k].crop === id) || 's_' + id;
    if (!I[sid]) I[sid] = { kind: 'seed', name: (id==='potato'?'马铃薯种薯':P.name+'种子'), price: P.price, icon: 'seed', crop: id, desc: '' };
    I[sid].desc = `${timeText(C[id].min)}成熟 · 当季：${P.sea.map((x) => SN[x]).join('')}`;
    P.seed = sid;
  }
  // 物品编号沿用背包的栽培材料。非开花类保留自己的生长阶段，也不等待访花蜂。
  const nonFlower={
    moonfern:['蕨苗','定植','抽叶','展叶','成株'],
    glowshroom:['菌种','入盆','菌丝','出菇','成熟'],
    mossball:['分株','分株','返青','铺展','成团'],
    seagrape:['藻枝','着生','长枝','结珠','成串']
  };
  for (const id of RARE_IDS) {
    const P = PL[id],cycle=nonFlower[id];
    P.flowering=!cycle;
    P.aquatic=!!(P.water||id==='seagrape');
    P.starts=cycle?.[0]||'种子';
    P.stages=cycle?cycle.slice(1):['播种','发芽','开花','成熟'];
    I['r_' + id] = { kind: 'rseed', name: P.name+(id==='moonfern'?'苗':P.starts), icon: 'seed', plant: id, desc: `来自${sceneName(P.from)}，种在城堡花房` };
    I['p_' + id] = { kind: 'crop', name: P.name, sell: 20, icon: 'flower', aff: 4, desc: `花房收获的${P.name}，可以送给伙伴` };
    P.seed = 'r_' + id;
  }
  // 当季长得快一点，反季慢一点
  PP.cropSpeed = (id) => { const P = PL[id]; if (!P || !P.sea) return 1; return P.sea.includes(season()) ? 0.85 : 1.25; };

  // ---------- 植物图鉴：记下见过哪些阶段 ----------
  function L0() { const e = E(); e.pdex = e.pdex || {}; e.gh = e.gh || { pots: [null, null, null, null], temp: 'mild' }; while (e.gh.pots.length < 4) e.gh.pots.push(null); return e; }
  function seen(id, st) { const e = L0(), d = (e.pdex[id] = e.pdex[id] || { st: -1, n: 0 }); if (st > d.st) { d.st = st; save(); } }
  function harvested(id, n) { const e = L0(), d = (e.pdex[id] = e.pdex[id] || { st: -1, n: 0 }); d.st = 3; d.n += n || 1; save(); }
  setInterval(()=>{
    if(!PP.started||!G.save)return;
    E().farm.forEach((pl,i)=>{
      if(!pl)return;
      const inf=EC.plotInfo(i);if(inf)seen(inf.crop,inf.stage);
    });
    ghTick();
  },20000);

  // 花房有四个花盆。按浇水时刻、花期和蜂访分段积分，离线重开也不会跳过授粉。
  const TEMPS=[['cool','凉爽'],['mild','温和'],['warm','暖和']];
  const potStage=pt=>pt.g>=1?3:pt.g>=.55?2:pt.g>=.15?1:0;
  const slot=i=>Number.isInteger(i)&&i>=0&&i<4;
  const inPot=i=>slot(i)&&L0().gh.pots[i];
  function ghTick(){
    const e=L0(),now=Date.now();
    for(const pt of e.gh.pots){
      if(!pt||!PL[pt.id]?.rare||pt.g>=1)continue;
      const P=PL[pt.id];
      let from=pt.tl??now;
      if(now<=from)continue;
      const speed=(P.temp===e.gh.temp?1:.5)/(P.min*60000);
      const advance=(until,rate)=>{
        if(from>=until)return;
        if(!P.flowering){
          pt.g=Math.min(1,pt.g+(until-from)*rate);
          from=until;return;
        }
        if(pt.g<.55 && !pt.pol){
          const opens=from+(.55-pt.g)/rate;
          if(until<opens){pt.g+=(until-from)*rate;from=until;return;}
          pt.g=.55;from=opens;
        }
        if(!pt.pol){
          pt.visitor ??= from+40*60000;
          if(e.econBees===false||until<pt.visitor){from=until;return;}
          from=Math.max(from,pt.visitor);
          pt.pol='bee';
        }
        pt.g=Math.min(1,pt.g+(until-from)*rate);
        from=until;
      };
      advance(Math.min(pt.wet||0,now),speed);
      advance(now,speed*.25);
      pt.tl=now;
      seen(pt.id,potStage(pt));
    }
  }
  function potInfo(i){
    const pt=inPot(i);
    if(!pt||!PL[pt.id]?.rare)return null;
    ghTick();
    const P=PL[pt.id];
    return {id:pt.id,name:P.name,stage:potStage(pt),g:pt.g,wet:Date.now()<(pt.wet||0),pol:P.flowering&&!!pt.pol,flowering:P.flowering,tempOk:L0().gh.temp===P.temp,temp:P.temp};
  }
  // 剪走花与果串以后，水盘、根垫仍在。它们不占栽种名额，也不参与成长、领水或再次收成。
  function potBed(i){
    if(!slot(i))return null;
    const gh=L0().gh,b=gh.beds?.[i];
    if(gh.pots[i]||!PL[b?.id]?.aquatic)return null;
    return {id:b.id,stage:3,wet:Number(b.wet)>Date.now(),spent:true};
  }
  function potView(i){
    const f=potInfo(i);
    if(!f)return potBed(i);
    const p={id:f.id,stage:f.stage,wet:f.wet};
    // 刚换下水盘时泥炭比普通植床深；原水分不冒充给新苗浇过水。
    if(!f.stage&&inPot(i).mulch)p.mulch=true;
    return p;
  }
  function potSow(i,id){
    if(!slot(i)||inPot(i)||!RARE_IDS.includes(id)||!EC.give('r_'+id,-1))return false;
    const gh=L0().gh,bed=potBed(i),next={id,g:0,tl:Date.now(),wet:0,pol:false};
    if(bed&&!PL[id].aquatic)next.mulch=true;
    if(gh.beds){
      delete gh.beds[i];
      if(!Object.keys(gh.beds).length)delete gh.beds;
    }
    gh.pots[i]=next;
    seen(id,0);EC.act('plant','r_'+id,EC.main(),'castle');save();return true;
  }
  function potWater(i,{auto=false,pet=EC.main()}={}){
    const pt=inPot(i);
    if(!pt)return false;
    ghTick();
    const now=Date.now();
    if(pt.g>=1 || pt.wet>now)return false;
    if(PP.CIV&&!PP.CIV.useWater(.5)){if(!auto)PP.ui.toast('水窖暂时没水，盆土仍会保持一点潮气。');return false;}
    pt.wet=now+12*3600000;
    if(!auto)EC.act('water','p_'+pt.id,pet,'castle');
    save();return true;
  }
  function potPollinate(i){
    const pt=inPot(i);
    if(!pt)return false;
    ghTick();
    if(!PL[pt.id]?.flowering||potStage(pt)!==2||pt.pol)return false;
    pt.pol='paw';save();return true;
  }
  function potHarvest(i){
    const pt=inPot(i);
    if(!pt)return false;
    ghTick();
    if(potStage(pt)!==3||!PL[pt.id]?.rare||PL[pt.id].flowering&&!pt.pol)return false;
    const flowers=1+Number(Math.random()<.5),seeds=1+Number(Math.random()<.4);
    const id='p_'+pt.id,seed='r_'+pt.id;
    if(!EC.fits(id,flowers)||!EC.fits(seed,seeds))return false;
    const gh=L0().gh;
    if(PL[pt.id].aquatic)(gh.beds??={})[i]={id:pt.id,wet:pt.wet||0};
    gh.pots[i]=null;
    EC.give(id,flowers);EC.give(seed,seeds);harvested(pt.id,1);
    EC.act('harvest',id,EC.main(),'castle');
    PP.ui.toast('花房收获 '+PL[pt.id].name+' × '+flowers+' · 留下'+PL[pt.id].starts+' × '+seeds,'gift');save();return true;
  }
  function setTemp(t){
    if(!TEMPS.some(([id])=>id===t))return false;
    ghTick();L0().gh.temp=t;save();return true;
  }
  const ghKey=()=>{const e=L0();return e.gh.temp+'|'+e.gh.pots.map((pt,i)=>{const b=pt||potBed(i);return b?(pt?pt.id+potStage(pt)+(pt.mulch?'m':''):'~'+b.id)+((pt?Date.now()<pt.wet:b.wet)?'w':''):'-';}).join(',');};
  const rareAt=place=>RARE_IDS.find(id=>PL[id].from===place);
  // 一个人也可以带回当地的种子。采样只给一次，之后可在花房留种或让伙伴带种回来。
  function takeSeed(place){
    const id=rareAt(place),sid='r_'+id;
    if(!id||!G.isle||PP.isle?.dest?.()!==place||!EC.main()||EC.main().d.wild||E().samples?.[id])return false;
    if(!EC.give(sid))return false;
    (E().samples ||= {})[id]=true;
    EC.act('work',sid,EC.main(),place);
    PP.ui.toast('带回 '+I[sid].name+' · 在城堡花房可以栽培','gift');save();return true;
  }

  const DISH={};
  function dish(id,o){
    DISH[id]={id,...o};
    const {name,icon,hunger,thirst,aff,energy,desc}=o;
    I['d_'+id]={kind:'dish',name,icon,hunger,thirst,aff,energy,desc};
  }
  const TRIPN={fish:'多带回 2 条小鱼干',souv:'多带一件纪念物',seed:'多带本地种苗或两份菜种',supply:'顺路带两块饼干',luck:'有一半机会找到神秘蛋'};
  dish('carrotsoup', { name: '胡萝卜浓汤', icon: 'bowl', need: { carrot: 2 }, hunger: 50, trip: 'supply', desc: '暖暖的一碗，喝完浑身是劲' });
  dish('tomatoegg', { name: '番茄炒蛋', icon: 'bowl', need: { tomato: 2, henegg: 1 }, hunger: 55, aff: 1, trip: 'fish', desc: '家常味道' });
  dish('mash', { name: '土豆泥', icon: 'bowl', need: { potato: 2 }, hunger: 50, trip: 'souv', desc: '绵绵软软，配什么都好吃' });
  dish('salad', { name: '田园沙拉', icon: 'leaf', need: { cabbage: 1, tomato: 1, radish: 1 }, hunger: 35, thirst: 20, trip: 'seed', desc: '三种菜拌在一起，清清爽爽' });
  dish('grilledfish', { name: '烤鱼', icon: 'fish', need: { fish_fresh: 1 }, hunger: 60, trip: 'fish', desc: '整条鲜鱼烤到外皮微焦，分一半装进便当' });
  dish('fishsoup', { name: '奶白鱼汤', icon: 'bowl', need: { fish_fresh: 1, cabbage: 1 }, hunger: 45, thirst: 30, trip: 'luck', desc: '熬得奶白奶白的' });
  dish('milkbread', { name: '牧场牛奶面包', icon: 'bread', need: { breadflour: 1, freshmilk: 1 }, hunger: 50, aff: 4, trip: 'supply', desc: '风车磨出的麦粉，揉进牧场的牛奶，烤成松软的小餐包' });
  dish('fruitcup', { name: '桃梨蜜盏', icon: 'apple', need: { peach: 1, pear: 1, honeyjar: 1 }, hunger: 25, thirst: 40, aff: 5, trip: 'luck', desc: '熟桃、脆梨切成小瓣，浇一圈花蜜' });
  dish('pancake', { name: '蜂蜜松饼', icon: 'bread', need: { wheat: 2, henegg: 1, honeyjar: 1 }, hunger: 55, aff: 2, trip: 'luck', desc: '一层层叠起来，淋上自己岛上的蜂蜜' });
  dish('onigiri', { name: '烤鱼饭团', icon: 'bread', need: { rice: 2, fish_fresh: 1 }, hunger: 50, trip: 'souv', desc: '最适合带出门的便当' });
  dish('pumpkinpie', { name: '南瓜派', icon: 'cake', need: { pumpkin: 1, henegg: 1, wheat: 1 }, hunger: 60, aff: 3, trip: 'supply', desc: '带着秋天甜香的一块南瓜派' });
  dish('berrycake', { name: '草莓蛋糕', icon: 'cake', need: { berry: 3, henegg: 1, wheat: 1 }, hunger: 45, aff: 5, trip: 'luck', desc: '特别的日子做一个' });
  dish('cornsoup', { name: '玉米浓汤', icon: 'bowl', need: { corn: 2, potato: 1 }, hunger: 55, trip: 'fish', desc: '甜甜的，喝完暖和' });
  dish('ratatouille', { name: '烤时蔬', icon: 'bowl', need: { eggplant: 1, pepper: 1, onion: 1 }, hunger: 50, trip: 'seed', desc: '茄子、彩椒、洋葱一起烤' });
  dish('melonslush', { name: '西瓜冰沙', icon: 'drop', need: { melon: 1, honeyjar: 1 }, thirst: 80, aff: 2, trip: 'supply', desc: '夏天一口下去透心凉' });
  dish('grapejuice', { name: '葡萄汁', icon: 'drop', need: { grape: 2 }, thirst: 70, trip: 'souv', desc: '鲜榨的，紫紫的' });
  dish('blueberryjam', { name: '蓝莓果酱面包', icon: 'bread', need: { blueberry: 2, wheat: 1 }, hunger: 40, trip: 'seed', desc: '果酱是自己熬的' });
  dish('lavendertea', { name: '薰衣草奶茶', icon: 'drop', need: { lavender: 1, tea: 1, freshmilk: 1 }, thirst: 60, aff: 3, energy: 30, trip: 'luck', desc: '喝完心情很平静，困的时候提提神' });
  dish('peasoup', { name: '豌豆汤', icon: 'bowl', need: { pea: 3 }, hunger: 40, trip: 'fish', desc: '绿油油的一碗' });
  dish('flowerjelly', { name: '花瓣果冻', icon: 'cake', need: { rose: 1, honeyjar: 1 }, hunger: 20, aff: 6, trip: 'luck', desc: '玫瑰花瓣冻在里面，舍不得吃' });
  dish('seagrapebowl', { name: '海葡萄盖饭', icon: 'bowl', need: { p_seagrape: 1, rice: 1 }, hunger: 60, aff: 3, trip: 'seed', desc: '用花房里种的海葡萄做的稀有料理' });
  dish('glowstew', { name: '荧光蘑菇炖菜', icon: 'bowl', need: { p_glowshroom: 1, potato: 1, onion: 1 }, hunger: 65, energy: 40, trip: 'luck', desc: '用星潮窟带回的菌种，种一茬蘑菇炖得热乎乎的' });

  function canCook(id){
    return Object.hasOwn(DISH,id)&&EC.fits('d_'+id)&&Object.entries(DISH[id].need).every(([k,n])=>EC.has(k,n));
  }
  function cook(id){
    if(!canCook(id))return false;
    const d=DISH[id],out='d_'+id,p=EC.main();
    if(!EC.make(d.need,out))return false;
    const cooked=E().cooked ||= {};
    cooked[id]=(cooked[id]||0)+1;
    EC.act('cook',out,p,'castle');
    if(p&&G.isle&&!PP.isle?.dest?.()&&!PP.fpOwns?.(p))PP.isle?.cookAnim?.(p,d.name);
    PP.ui.toast('做好了「'+d.name+'」 · 可以分享、装进野餐篮或带去远行','gift');
    save();return true;
  }

  // ---------- 工作间：用收成做东西 ----------
  const CRAFT = [
    { id: 'beanie', need: { combedwool: 2 }, desc: '梳齐两束牧场羊毛，捻成线，给伙伴织一顶暖帽' },
    { id: 'straw', need: { wheat: 4 }, desc: '用麦秆编一顶草帽' },
    { id: 'wreath', need: { tulip: 2, rose: 1 }, desc: '郁金香和玫瑰编的花环' },
    { id: 'hay', need: { wheat: 3, rice: 2 }, desc: '晒干的麦秆和稻草堆成垛' },
    { id: 'lantern', need: { pumpkin: 1 }, desc: '把南瓜掏空刻个笑脸' },
    { id: 'flowers', need: { tulip: 2, lavender: 2 }, desc: '一圈小花坛' },
    { id: 'scarecrow', need: { wheat: 3, corn: 1 }, desc: '稻草人' },
    { id: 'bench', need: { kit_oak: 2, wheat: 2 }, desc: '用两块蜡木板拼座面，麦秆编成坐垫' },
  ];

  function craft(i){
    const c=Number.isInteger(i)&&CRAFT[i],e=E();
    if(!c||!I[c.id]||e.owned[c.id]||!EC.make(c.need))return false;
    const it=I[c.id];
    e.owned[c.id]=1;
    EC.act('work',c.id,EC.main(),'castle');
    PP.ui.toast('做好了「'+it.name+'」 · '+(it.kind==='hat'?'可以给伙伴戴上':'可在家居里摆放'),'gift');
    save();return true;
  }

  // ---------- 植物的像素画：24×24，4 个阶段（种子 / 发芽 / 长大开花 / 结果） ----------
  const artCache = {};
  function art(id, st) {
    const key = id + st; if (artCache[key]) return artCache[key];
    const P = PL[id], W = 24, H = 24, px = new Array(W * H).fill(null), cs = P.c;
    const set = (x, y, c) => { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < W && y < H && c) px[y * W + x] = c; };
    const rect = (x0, y0, w, h, c) => { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) set(x, y, c); };
    const ell = (cx, cy, rx, ry, fn) => { for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) { const nx = (x - cx) / rx, ny = (y - cy) / ry; if (nx * nx + ny * ny <= 1) set(x, y, typeof fn === 'function' ? fn(nx, ny) : fn); } };
    const sh = (a, b) => (nx, ny) => (nx + ny < -0.6 ? lighten(a) : nx + ny > 0.5 ? b : a);
    const line = (x0, y0, x1, y1, c) => { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) || 1; for (let i = 0; i <= n; i++) set(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, c); };
    const leaf = (x, y, dx, dy, len, c, c2) => { for (let i = 0; i < len; i++) { const t = i / len, w = Math.sin(t * Math.PI) * 1.4; set(x + dx * i, y + dy * i, c2 || c); if (w > 0.7) { set(x + dx * i - dy, y + dy * i + dx, c); set(x + dx * i + dy, y + dy * i - dx, c); } } };
    // 土和盆
    const soilY = 19; rect(3, soilY, 18, 3, '#6a4a34'); rect(4, soilY + 3, 16, 1, '#5a3e2c'); for (let x = 4; x < 20; x += 3) set(x, soilY, '#7a5a3e');
    const L1 = cs[0], L2 = cs[1], F1 = cs[2], F2 = cs[3], mx = 12;
    // 玻璃房里同一品种的轮廓、盆釉与生长方式也进入桌面图鉴。
    // 每盆 24×24，深描边由末尾统一生成。花期和成熟各有可辨认的形状。
    function pressedPlant() {
      const hi='#f8efce',honey='#e7b968',shade='#825736',water='#69aaad',pot=P.aquatic?'#507591':P.temp==='cool'?'#47756a':P.temp==='warm'?'#9e5443':'#b77949';
      const leafTip=lighten(L2),ink=darken(L1),late=st===3;
      const branch=(points,c=L1)=>{for(let i=1;i<points.length;i++)line(...points[i-1],...points[i],c);};
      const dust=(points,c)=>{for(const a of points)set(a[0],a[1],c);};
      const fan=(w,h,d,sy=18)=>{
        for(const n of [-1,1]){
          leaf(12,sy,n*.93,-h/w,w,L2,L1);
          leaf(12,sy,n*.44,-1,h+d,L1,ink);
          set(12+n,sy-1,leafTip);
        }
      };
      const petal=(x,y,dx,dy,c=F1,edge=F2)=>{
        const len=Math.max(Math.abs(dx),Math.abs(dy));
        line(x,y,x+dx,y+dy,edge);
        for(let k=1;k<len;k++) {
          const px=x+dx*k/len,py=y+dy*k/len;
          set(px-dy/len,py+dx/len,c);
          set(px,py,c);
        }
        set(x+dx,y+dy,lighten(c));
      };
      const star=(x,y,size=3,c=F1,rays=5)=>{
        for(let i=0;i<rays;i++) {
          const a=i*6.283/rays-1.7;
          petal(x,y,Math.round(size*Math.cos(a)),Math.round(size*Math.sin(a)),c);
        }
        if(size>=4){
          // 深色底会吃掉相邻的花瓣，用花苞本色收住齿状的缝隙。
          for(let a=0;a<8;a++)set(x+Math.round(2*Math.cos(a*Math.PI/4)),y+Math.round(2*Math.sin(a*Math.PI/4)),c);
          ell(x,y,1.5,1.5,honey);
        }
        set(x,y,honey);set(x+1,y,shade);set(x,y-1,hi);
      };
      const curl=(x,y,s)=>{
        branch([[x,18],[x,y+1],[x+s,y],[x+3*s,y],[x+3*s,y+2],[x+s,y+2]],L2);
        set(x+s,y,leafTip);set(x+2*s,y+1,L1);
      };
      const pearl=(x,y,large)=>{
        ell(x,y,large?1.42:1,large?1.41:1,sh(F1,F2));
        set(x,y-1,large?'#d4edc3':'#9dd9a4');set(x+1,y,F2);
      };
      const cap=(x,y,r)=>{
        const tray='#e4d9c6',edge='#438893';
        for(let i=18;i>=y;i--){set(x,i,tray);set(x+1,i,'#a29287');}
        line(x-1,18,x,18,tray);
        ell(x,y,r,r*.88,(u,v)=>v>.38?edge:v>.12?F2:u+v<-.5?'#a5e7d1':'#65bcb0');
        rect(x-r,y+1,r*2+1,1,'#95dacc');rect(x-r+1,y+2,Math.max(1,r*2-1),1,'#457082');
        set(x-r+1,y,hi);set(x+1,y-1,hi);if(r>3)set(x-1,y-2,hi);
      };
      // 带波纹釉边的陶盘。水生种类从第一格起就能看到水面。
      px.fill(null);
      ell(11.5,18.83,9.5,2.54,pot);
      rect(4,20,16,2,darken(pot));rect(5,22,14,1,shade);
      ell(11.5,18.45,8.5,1.63,P.aquatic?sh(water,'#478399'):sh('#855a3f','#593c34'));
      rect(3,20,18,1,pot);rect(5,21,14,1,pot);set(4,20,hi);
      for(let j=7;j<=17;j+=4){set(j,21,'#f6ca85');set(j+1,20,'#e5bb81');}
      if(P.aquatic){line(5,18,7,18,'#bfddd8');line(15,19,18,19,'#a5cdc7');set(17,17,hi);}
      else dust([[6,18],[10,19],[16,18],[14,17]],'#be895b');
      if(id==='moonfern'){
        if(st<2){curl(11,st===0?14:10,1);if(st===1)curl(9,13,-1);return;}
        const frond=(x,y,h,tilt,c)=>{
          let prev=[x,y];
          for(let i=1;i<=h;i++){
            const k=i/h,X=Math.round(x+tilt*k*k),Y=y-i;
            line(...prev,X,Y,ink);prev=[X,Y];
            if(i>1&&i%2===1&&i<h){
              const width=i>h*.73?1:2;
              for(const s of [-1,1]){
                line(X,Y,X+s*width,Y-1,c);set(X+s,Y,c);
                if(width===2){
                  set(X+s*2,Y-1,s===1?L2:leafTip);
                  set(X+s,Y-1,c===L1?L2:leafTip);
                }
              }
            }
          }
          set(...prev,late?'#d4ebd6':leafTip);
        };
        frond(10,18,late?12:9,-5,L1);frond(14,18,late?10:7,5,L1);
        frond(12,18,late?16:12,2,L2);
        if(late){curl(8,14,-1);dust([[9,7],[15,6],[12,3],[19,9]],'#c3e1ee');}
        return;
      }
      if(id==='glowshroom'){
        if(st<=1){
          ell(11,17,4,1.5,sh('#a0785b','#6b4840'));
          branch([[8,18],[10,17],[12,17],[14,18],[16,18]],'#e3c6a0');
          if(st){branch([[7,18],[9,16],[13,16],[15,14],[17,15]],'#c9cab5');dust([[10,18],[12,15],[13,17],[8,15],[14,13]],'#83bfad');}
        }else{
          cap(11,late?7:12,late?5:3);
          if(late){cap(6,13,3);cap(17,12,3);dust([[5,8],[16,5],[19,9]],'#c5f1d7');}
        }
        return;
      }
      if(id==='mossball'){
        const h=[2,3,4,6][st],y=19-h;
        ell(12,y,h+1,h,(u,v)=>v+u<-.56?'#a6c474':u+v>.64?ink:L2);
        for(let j=0;j<=h*2;j++){
          const x=12+Math.round(Math.cos(j*2.4)*h*.845),yy=y+Math.round(Math.sin(j*2.4)*h*.85);
          set(x,yy,j%3===0?L1:j%2?F1:'#afc473');set(x+1,yy-1,j%2?L1:L2);
        }
        if(late)for(let s=-1;s<=1;s++){
          const x=12+s*3;line(x,9,x+s,4+Math.abs(s)*2,'#8d7342');set(x+s,4+Math.abs(s)*2,honey);set(x+s+1,3+Math.abs(s)*2,'#b77c44');
        }
        return;
      }
      if(id==='seagrape'){
        const alg=(X,T,S)=>{
          branch([[12,18],[X,T+3],[X+S,T]],ink);
          if(st<2){set(X+S,T,L2);set(X,T+1,L1);return;}
          for(let j=0;j<=(late?3:1);j++){
            const y=T+j*3;
            pearl(X+(j===0?S:0)+(j%2?1:-1),y,late&&j%2===0);
          }
        };
        alg(11,st===0?15:st===1?11:late?4:8,1);
        if(st){alg(6,late?8:14,-1);alg(17,late?7:13,1);}
        if(late){pearl(9,15,true);pearl(14,16,false);}
        return;
      }
      if(st===0){
        // 同样是留种，树种、睡莲的果粒及细碎花种大小不同。
        const large=id==='baobab',pair=P.aquatic||large;
        for(const [x,y] of pair?[[10,17],[14,16]]:[[8,17],[12,16],[15,17]]){
          ell(x,y,large?1.6:1,large?1.91:1,sh('#bf8a59','#8b5235'));
          set(x,y-1,hi);set(x-1,y,P.water?'#bed8b7':honey);
        }
        return;
      }
      if(id==='lotus'){
        ell(8,16,5,2,sh(L2,L1));line(5,16,8,16,ink);
        if(st>=2){
          ell(16,17,4,1.5,sh(L2,L1));line(16,17,19,18,ink);
          line(12,16,12,13,L1);
          if(late){
            for(const dx of [0,-4,4,-6,6,-3,3])petal(12,13,dx,-7+Math.abs(dx),F1,F2);
            rect(10,11,4,2,honey);rect(11,11,2,1,hi);
            for(const d of [-1,1])petal(12,14,d*4,-1,lighten(F1),F2);
          }else{
            for(const x of [-2,0,2])petal(12,13,x,-5,F1,F2);
            rect(10,12,4,1,hi);
          }
        }
        return;
      }
      if(st===1){
        if(id==='cactus'){ell(12,15,3,3.5,sh(L2,L1));dust([[10,15],[13,13],[13,17],[14,15]],hi);}
        else if(id==='baobab'){rect(11,13,2,6,F2);leaf(11,13,-1,-.46,5,L2,L1);leaf(11,13,1,-.53,5,L1,L2);}
        else if(id==='snowdrop'||id==='bellflower'||id==='starlily')fan(4,3,2);
        else fan(6,2,2);
        return;
      }
      if(id==='baobab'){
        rect(10,9,5,10,F1);rect(13,10,2,9,F2);line(11,12,11,16,'#d8bc86');
        for(const s of [-1,1]){line(12,9,12+s*6,5,F2);line(12+s,15,12+s*4,18,F2);}
        ell(6,6,4,2.5,sh(L2,L1));ell(17,6,4,3,sh(L2,L1));ell(11,4,5,3,sh(L2,L1));
        line(8,7,7,10,L1);star(7,11,2,hi,5);
        if(late){line(17,6,17,10,L1);ell(17,12,1.5,2.5,sh(honey,'#a0583c'));}
      }else if(id==='cactus'){
        ell(11,13,4.2,6,sh(L2,L1));line(10,8,10,17,ink);
        line(13,9,13,17,L1);line(11,9,11,17,leafTip);
        ell(16,12,2,3,sh(L2,L1));if(late)ell(6,14,2,2,sh(L2,L1));
        dust([[8,12],[8,15],[10,13],[11,10],[14,15],[16,11],[13,12],[11,16]],hi);
        star(11,late?5:6,late?4:2,F1,7);
      }else if(id==='bellflower'||id==='snowdrop'){
        const snow=id==='snowdrop';fan(7,snow?6:4,2);
        const bell=(x,y,s,h)=>{
          branch([[11,17],[x-s*3,y+6],[x-s*3,y],[x-s,y-2],[x,y-2],[x,y]],L1);
          ell(x,y+1,1.95,h,sh(F1,F2));
          line(x-1,y,x-1,y+2,lighten(F1));
          if(!snow)rect(x-2,y+2,5,1,F2);
          for(const n of [-1,1])set(x+n,y+h+1,snow?L2:lighten(F1));
          set(x,y+h,late?honey:F2);set(x-1,y,hi);
        };
        bell(14,5,1,2.65);if(late){bell(6,9,-1,2.15);bell(18,10,1,2.05);}else{leaf(11,16,-.69,-1,6,L2,L1);set(8,11,leafTip);}
      }else if(id==='orchid'){
        fan(7,4,1);branch([[12,17],[10,10],[11,6],[16,4]],L1);
        const moth=(x,y)=>{
          for(const n of [-1,1])ell(x+2*n,y,2,1.71,sh(F1,F2));
          ell(x,y+2,1.55,2,sh('#eba1be','#b76383'));set(x,y,hi);set(x,y+1,honey);
        };
        moth(15,5);if(late)moth(8,10);
      }else if(id==='cloudflower'){
        fan(6,3,2);
        const puff=(x,y)=>{
          line(12,18,x,y,L1);ell(x,y,4,2,sh(F1,L2));
          ell(x+2,y,2.58,2.24,sh(F1,'#b8d1db'));
          ell(x-3,y+.4,2,1.8,sh(F1,'#b8d1db'));
          ell(x-1,y-1,2.83,2.51,sh('#fffaea',F2));
          line(x-3,y+2,x+2,y+2,L2);set(x+4,y,hi);
        };
        puff(14,6);if(late){puff(7,10);puff(17,13);}
      }else{
        const snow=id==='edelweiss';fan(7,3,2);
        line(12,18,12,7,ink);
        if(snow){
          star(12,7,late?5:4,F1,8);
          dust([[12,6],[11,7],[12,8],[13,6]],'#ce9a57');
          dust([[12,7],[11,8],[13,7]],'#f8da92');
        }else{
          const len=late?6:4;
          for(const s of [-1,1]){
            petal(12,8,s*len,-2,F1,F2);petal(12,8,s*(len-2),3,honey,F2);
          }
          petal(12,8,1,-len,F1,F2);petal(12,8,0,4,honey,F2);
          ell(12,8,1.7,1.49,'#d08042');set(12,7,hi);
        }
        if(late){
          for(const s of [-1,1]){
            line(12,18,12+6*s,12,L1);
            if(snow||s<0)star(12+s*6,snow?13:12,3,F1,snow?8:5);
            else{petal(18,12,2,-3,F1,F2);set(18,12,L1);}
          }
          if(!snow)dust([[11,6],[13,7],[11,8],[12,8]],hi);
        }
      }
    }
    if(P.rare)pressedPlant();
    else if (st === 0) { // 普通作物
      for (const [x, y] of [[9, 18], [12, 17], [15, 18]]) { ell(x, y, 1.3, 0.9, sh('#d8b878', '#a8844a')); set(x - 0.5, y - 0.5, '#fff4d8'); }
    } else if (st === 1) { // 发芽：两片子叶
      line(mx, soilY, mx, soilY - 4, L1); leaf(mx, soilY - 4, -1, -0.4, 4, L2, L1); leaf(mx, soilY - 4, 1, -0.4, 4, L2, L1);
    } else {
      const big = st === 3, s = P.shape;
      if (s === 'root') { for (let i = 0; i < 5; i++) leaf(mx, soilY - 1, (i - 2) * 0.45, -1, P.tall ? 9 : 7, i % 2 ? L1 : L2, L1); if (big || st === 2 && P.flw) { if (big) { if (P.round) ell(mx, soilY + 0.5, 3.4, 2.4, sh(F1, F2)); else for (let y = 0; y < 5; y++) rect(mx - 2 + (y >> 1), soilY - 1 + y, 4 - y, 1, y > 2 ? F2 : F1); set(mx - 1, soilY - 1, lighten(F1)); } else ell(mx, soilY - 9, 1.6, 1.2, P.flw); } }
      else if (s === 'leafy') { ell(mx, soilY - 3, big ? 7 : 5, big ? 4.5 : 3.4, sh(L1, darken(L1))); ell(mx, soilY - 4, big ? 4.6 : 3.4, big ? 3.4 : 2.4, sh(L2, L1)); if (big) { ell(mx, soilY - 4.4, 2.6, 2, sh(F1, F2)); line(mx - 3, soilY - 5, mx + 3, soilY - 2, darken(L2)); } }
      else if (s === 'stalk') { const top = big ? 3 : 7; line(mx, soilY, mx, top, L1); line(mx + 1, soilY, mx + 1, top + 2, darken(L1)); for (let i = 0; i < 4; i++) leaf(mx, soilY - 3 - i * 3, i % 2 ? 1 : -1, -0.5, 5, L2, L1);
        if (P.head === 'sun') { if (big) { ell(mx + 1, top + 1, 4.4, 4.4, F1); ell(mx + 1, top + 1, 2, 2, sh(F2, darken(F2))); } else ell(mx + 1, top + 1, 2, 1.6, L2); }
        else if (P.head === 'ear') { for (let i = 0; i < 6; i++) { const y = top + i, x = mx + (P.droop && big ? i * 0.6 : 0); set(x - 1, y, big ? F1 : L2); set(x + 1, y, big ? F2 : L1); set(x, y - 0.5, big ? lighten(F1) : L2); } }
        else if (big) { ell(mx + 2, top + 6, 1.6, 3.6, sh(F1, F2)); leaf(mx + 2, top + 9, 0.4, 1, 3, L2); } }
      else if (s === 'vine') { if (!P.ground) { line(5, soilY, 5, 4, '#c8b07a'); line(19, soilY, 19, 4, '#c8b07a'); line(5, 5, 19, 5, '#c8b07a'); }
        const pts = P.ground ? [[4, soilY - 2], [8, soilY - 3], [13, soilY - 2], [18, soilY - 3], [21, soilY - 2]] : [[mx, soilY], [mx - 2, 14], [mx + 2, 10], [mx - 1, 7], [mx + 3, 5]];
        for (let i = 0; i < pts.length - 1; i++) line(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], L1);
        pts.forEach(([x, y], i) => { leaf(x, y, i % 2 ? 1 : -1, -0.6, 4, L2, L1); });
        if (st === 2 && P.flw) pts.slice(1).forEach(([x, y]) => ell(x + 1, y - 1, 1, 1, P.flw));
        if (big) { if (P.ground) { ell(13, soilY - 3, 5, 3.6, sh(F1, F2)); if (P.stripe) for (let x = 9; x < 18; x += 2) line(x, soilY - 6, x, soilY - 0.5, P.stripe); set(11, soilY - 5, lighten(F1)); line(13, soilY - 6, 14, soilY - 8, L1); }
          else if (P.bunch) { for (let k = 0; k < 2; k++) { const bx = 8 + k * 8; for (let r = 0; r < 4; r++) for (let q = 0; q <= 3 - r; q++) ell(bx - (3 - r) * 0.8 + q * 1.6, 7 + r * 1.6, 0.9, 0.9, sh(F1, F2)); } }
          else pts.slice(1).forEach(([x, y], i) => (P.id === 'pea' ? (line(x, y + 1, x + 3, y + 3, F1), line(x, y + 2, x + 3, y + 4, F2)) : ell(x + 1, y + 2, 1.6, 1.6, sh(F1, F2)))); } }
      else if (s === 'bush') { ell(mx, soilY - 5, big ? 7.5 : 6, big ? 6 : 5, sh(L1, darken(L1))); for (let i = 0; i < 9; i++) { const a = i * 0.7, r = 3 + (i % 3); leaf(mx + Math.cos(a) * r, soilY - 6 + Math.sin(a) * r * 0.7, Math.cos(a) * 0.6, Math.sin(a) * 0.5 - 0.4, 3, L2, L1); }
        if (P.spike) { for (let i = 0; i < 5; i++) { const x = mx - 4 + i * 2; line(x, soilY - 8, x, soilY - 13 - (i % 2), L1); if (st >= 2) for (let k = 0; k < 4; k++) set(x + (k % 2), soilY - 12 - k - (i % 2), k % 2 ? F2 : F1); } }
        else if (st === 2 && P.flw) for (let i = 0; i < 5; i++) { const x = mx - 4 + i * 2, y = soilY - 9 + (i % 2) * 2; set(x, y, P.flw); set(x + 1, y, P.flw); set(x, y + 1, P.flw); set(x + 0.5, y + 0.5, '#ffd36a'); }
        if (big && !P.spike) for (let i = 0; i < 6; i++) { const x = mx - 5 + (i * 7) % 11, y = soilY - 8 + ((i * 5) % 6); if (P.long) ell(x, y + 1, 1, 2.2, sh(F1, F2)); else ell(x, y, P.id === 'blueberry' ? 0.9 : 1.3, P.id === 'blueberry' ? 0.9 : 1.3, sh(F1, F2)); set(x, y - 1.5, L1); } }
      else if (s === 'flower') { const n = P.bush ? 3 : P.water ? 1 : 2;
        if (P.water) { ell(mx, soilY - 1, 9, 2, sh('#5aa8d8', '#3a7ab0')); ell(mx - 4, soilY - 2, 3, 1.2, sh(L2, L1)); ell(mx + 5, soilY - 1.5, 2.6, 1, sh(L2, L1)); }
        for (let k = 0; k < n; k++) { const x = mx + (k - (n - 1) / 2) * 5, top = soilY - (P.water ? 4 : 11 + (k % 2) * 2); if (!P.water) { line(x, soilY, x, top + 2, L1); leaf(x, soilY - 4, k % 2 ? 1 : -1, -0.7, 5, L2, L1); }
          if (st === 2 && !big) ell(x, top + 1, 1.4, 2, sh(L2, L1));
          else if (P.bell) { for (let i = 0; i < 3; i++) { const by = top + i * 3; line(x, by, x + 2, by + 1, L1); ell(x + 2.5, by + 2.4, 1.4, 1.4, sh(F1, F2)); set(x + 2.5, by + 3.6, F2); } }
          else if (P.star) { for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.28 - 1.57; line(x, top + 1, x + Math.cos(a) * 3, top + 1 + Math.sin(a) * 3, F1); } ell(x, top + 1, 1, 1, P.id === 'starlily' ? '#ffffff' : '#ffe070'); }
          else if (P.orchid) { ell(x - 2, top, 2, 1.4, sh(F1, F2)); ell(x + 2, top, 2, 1.4, sh(F1, F2)); ell(x, top + 2, 1.6, 2, sh(lighten(F1), F2)); set(x, top + 1, '#ffe070'); }
          else if (P.puff) { for (let i = 0; i < 5; i++) ell(x + Math.cos(i * 1.3) * 2, top + Math.sin(i * 1.3) * 1.4, 2, 1.6, sh(F1, F2)); }
          else if (P.water) { for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.28; ell(x + Math.cos(a) * 2.2, top + Math.sin(a) * 1.2, 1.4, 1, sh(F1, F2)); } ell(x, top - 0.5, 1.2, 1, '#ffe070'); }
          else { ell(x, top + 1, 2.4, 2.6, sh(F1, F2)); line(x, top - 1, x, top + 3, darken(F1)); set(x - 1, top, lighten(F1)); } } }
    }
    // 描一圈深色边
    const cv = document.createElement('canvas'); cv.width = W + 2; cv.height = H + 2; const c = cv.getContext('2d');
    const out = P.rare?'#49383a':'#2e2430';
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (!px[y * W + x]) { const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => { const X = x + dx, Y = y + dy; return X >= 0 && Y >= 0 && X < W && Y < H && px[Y * W + X] && px[Y * W + X] !== '#6a4a34' && px[Y * W + X] !== '#5a3e2c' && px[Y * W + X] !== '#7a5a3e'; }); if (nb) { c.fillStyle = out; c.fillRect(x + 1, y + 1, 1, 1); } }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const v = px[y * W + x]; if (v) { c.fillStyle = v; c.fillRect(x + 1, y + 1, 1, 1); } }
    return (artCache[key] = cv);
  }
  function hexMix(h, k) { const n = parseInt(h.slice(1), 16), f = (v) => Math.max(0, Math.min(255, Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k)))); return '#' + ((1 << 24) | (f((n >> 16) & 255) << 16) | (f((n >> 8) & 255) << 8) | f(n & 255)).toString(16).slice(1); }
  const lighten = (h) => hexMix(h, 0.35), darken = (h) => hexMix(h, -0.28);
  // 画到一个 canvas 上（放大 s 倍）
  function artCanvas(id, st, s = 3) { const a = art(id, st), cv = document.createElement('canvas'); cv.width = a.width * s; cv.height = a.height * s; const c = cv.getContext('2d'); c.imageSmoothingEnabled = false; c.drawImage(a, 0, 0, cv.width, cv.height); cv.className = 'pixart'; return cv; }

  // ---------- 面板：植物图鉴 / 厨房 / 工作间 / 花房 ----------
  const TEMPN = { cool: '凉爽', mild: '温和', warm: '暖和' };
  // 目录只给一个入口。草木的画页可依次翻看，尚未见过的阶段也有图，和实际观察分开标。
  function plantHtml(open){
    const e=L0(),got=PLANTS.filter(k=>e.pdex[k]?.st>=0).length;
    const id=PLANTS.includes(open.plant)?open.plant:null;
    const count=PLANTS.length;
    if(!id){
      return `<div class="ex-summary"><b>植物图鉴</b><small>已观察 ${got} / ${count}</small></div>
        <div class="pgrid">${PLANTS.map(k=>{
          const st=e.pdex[k]?.st??-1;
          return `<button class="pcell ${st<0?'no':''} ${PL[k].rare?'rare':''}" data-plant="${k}" aria-label="${esc(PL[k].name)}，${st<0?'尚未观察':'已观察'}">
            <canvas data-part="${k}:3:2" ${st<0?'data-sil="1"':''}></canvas><small>${esc(PL[k].name)}</small></button>`;
        }).join('')}</div>`;
    }
    const p=PL[id],d=e.pdex[id]||{st:-1,n:0},seen=d.st>=0;
    const uses=Object.values(DISH).filter(x=>x.need[id]||x.need['p_'+id]).map(x=>x.name);
    const no=PLANTS.indexOf(id);
    const labels=p.stages||['播种','发芽',p.shape==='flower'?'开花':'长大','收获'];
    const stage=Number.isInteger(open.illustration)?Math.min(3,Math.max(0,open.illustration)):3;
    const site=p.rare?sceneName(p.from):p.sea.map(s=>SN[s]).join('、');
    const field=p.rare?('喜欢'+TEMPN[p.temp]+'的'+(p.aquatic?'水池':'花房')):timeText(C[id].min)+'成熟';
    const habitat=p.rare?field+'，约 '+timeText(p.min)+'长成。'+(p.flowering?'开花后可帮它授粉。':''):field+'，当季长得更快。';
    const route=p.rare?
      '<button class="primary" data-way="'+esc(p.from)+'" data-target="learn">去原产地</button><button data-tab="gh">看花房</button>':
      '<button class="primary" data-way="garden" data-target="plant">去种植</button>';
    return `<section class="pdetail" aria-label="${esc(p.name)}的生长">
      <div class="row p-turn">
        <button class="p-index" data-plant="">‹ 图鉴</button>
        <small>${no+1} / ${count}</small>
        <button aria-label="上一株" data-plant="${PLANTS[(no+count-1)%count]}">‹</button>
        <button aria-label="下一株" data-plant="${PLANTS[(no+1)%count]}">›</button>
      </div>
      <div class="p-book">
        <div class="p-plate" role="img" aria-label="${esc(p.name)} · ${labels[stage]}"><canvas data-part="${id}:${stage}:5"></canvas></div>
        <div class="p-copy">
          <h3>${esc(p.name)}${p.rare?'<small>稀有</small>':''}</h3>
          <p>${esc(p.about)}</p>
          <p class="muted"><b>${esc(site)}</b>　${esc(habitat)}</p>
          ${uses.length?`<p class="muted">可以做${esc(uses.join('、'))}。</p>`:''}
          <div class="row">${route}</div>
        </div>
      </div>
      <div class="p-timeline" role="group" aria-label="查看生长阶段">
        ${labels.map((s,i)=>`<button data-illustration="${i}" aria-pressed="${i===stage}">${s}</button>`).join('')}
      </div>
      <p class="muted p-notes" aria-live="polite">${d.n?'已收获 '+d.n+' 次':seen?'已观察到「'+labels[d.st]+'」':'还没观察过这一株'}${d.st<stage?'　·　图中为生长示意':''}</p>
    </section>`;
  }
  function bindArt(body) {
    body.querySelectorAll('canvas[data-part]').forEach(cv=>{
      const [id,st,s]=cv.dataset.part.split(':'),empty=cv.hasAttribute('data-empty');
      const frame=cv.closest('.pot,.p-plate,.pcell');
      if(PP.plantPlate&&(frame||cv.closest('.ex-image'))){
        cv.classList.add('herb-plate');
        cv.setAttribute('aria-hidden','true');
        const time=id==='lotus'&&PP.env?.get?.()?.time;
        PP.plantPlate(cv,id,+st,{pot:!!frame,scale:+s,empty,variant:+cv.dataset.pot%3||0,
          ghost:cv.hasAttribute('data-sil'),dusk:!!time&&(time.hour<6||time.hour>=18)});
      }else if(PL[id]){
        const a=art(id,+st);cv.width=a.width*+s;cv.height=a.height*+s;
        const c=cv.getContext('2d');c.imageSmoothingEnabled=false;
        if(cv.dataset.sil){c.globalAlpha=.74;c.filter='saturate(.68)';}
        c.drawImage(a,0,0,cv.width,cv.height);
      }
    });
  }
  function ghHtml(open={}){
    const e=L0();
    ghTick();
    const seeds=RARE_IDS.filter(k=>EC.has('r_'+k));
    const choice=seeds.includes(open.bloom)?open.bloom:seeds[0];
    const next=RARE_IDS.find(id=>!e.samples?.[id]&&!seeds.includes(id))||RARE_IDS.find(id=>!e.samples?.[id]);
    let h=`<div class="ex-summary"><b>城堡花房</b>
      <button data-tab="plant">植物图鉴 ${PLANTS.filter(id=>e.pdex[id]?.st>=0).length} / ${PLANTS.length}</button></div>
      <div class="row gh-air"><span>室温</span>${TEMPS.map(([k,n])=>`<button aria-pressed="${e.gh.temp===k}" data-ghtemp="${k}">${n}</button>`).join('')}
      ${choice?`<select aria-label="挑选种苗" data-select="bloom">${seeds.map(k=>`<option value="${k}" ${choice===k?'selected':''}>${esc(PL[k].name)} × ${EC.count('r_'+k)} · ${TEMPN[PL[k].temp]}</option>`).join('')}</select>`:''}</div>
      <div class="pots">`;
    e.gh.pots.forEach((pt,i)=>{
      if(!pt){
        h+=`<div class="pot"><b>花盆 ${i+1}</b>
          <canvas data-part="${choice||''}:0:3" data-empty data-pot="${i}"></canvas>
          ${choice?`<button data-ghsow="${i}:${choice}">种${esc(PL[choice].name)}</button>`:
          '<small>还空着</small>'}</div>`;
        return;
      }
      const f=potInfo(i),P=PL[f.id],ready=f.stage===3;
      const wait=pt.visitor&&e.econBees!==false?Math.max(1,Math.ceil((pt.visitor-Date.now())/60000)):0;
      const stage=ready?'可以收获':!P.flowering||f.stage!==2?P.stages[f.stage]:f.pol?'已经授粉':wait?'野蜂约 '+wait+' 分钟后来':'等你授粉';
      h+=`<div class="pot"><b>${esc(P.name)}</b><canvas data-part="${f.id}:${f.stage}:3" data-pot="${i}"></canvas>
        <progress value="${f.g}" max="1" aria-label="生长进度"></progress>
        <small>${stage}</small>
        ${ready?'':`<small>${P.aquatic?(f.wet?'水位正常':'需要补水'):f.wet?'土壤湿润':'土壤偏干'} · ${f.tempOk?'温度刚好':'喜欢'+TEMPN[f.temp]}</small>`}
        <div class="row">${f.wet||ready?'':`<button data-ghwater="${i}">${P.aquatic?'补水':'浇水'}</button>`}
        ${P.flowering&&f.stage===2&&!f.pol?`<button data-ghpol="${i}">帮它授粉</button>`:''}
        ${ready?`<button class="primary" data-ghharv="${i}">收获</button>`:''}</div></div>`;
    });
    h+=`</div><p class="muted gh-care">每盆补半升水，约 12 小时后再看。开花后可以轻刷花心${e.econBees===false?'':'，也能等野蜂来'}。</p>`;
    if(next){
      const P=PL[next],name=sceneName(P.from),pin=PP.journal?.depth?.(P.from);
      const picture=pin?PP.journal.art.scene(P.from):`<img src="art/routes/${esc(P.from)}.webp" alt="${esc(name)}">`;
      h+=`<article class="ex-sample"><figure>${picture}</figure>
        <div><b>${esc(name)} · ${esc(P.name)}</b><p>${esc(P.about)}</p>
        <button data-way="${esc(P.from)}" data-target="learn">${pin?'到'+esc(pin.label.split(' · ')[1])+'取种':'到地标取种'}</button></div></article>`;
    }else h+='<p>各地的种苗都带回来过了。收获时记得留种，也能请远行的伙伴捎回来。</p>';
    return h;
  }
  PP.LIFE={PL,PLANTS,CROPS_IDS,RARE_IDS,DISH,TRIPN,CRAFT,art,artCanvas,cook,canCook,craft,
    potInfo,potView,potBed,potSow,potWater,potPollinate,potHarvest,setTemp,ghKey,ghTick,seen,harvested,season,rareAt,takeSeed,TEMPN,
    plantHtml,ghHtml,bindArt};
})();
