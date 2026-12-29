// 桌面、城堡和旅行共用一个背包。成长记在伙伴身上，远行按出发时的行程结算。
(function () {
  'use strict';
  const PP = (window.PP = window.PP || {});
  const {U,G,ACTIONS:A}=PP;
  const own=(o,k)=>typeof k==='string' && Object.hasOwn(o,k);
  const MIN=60000;
  const save=()=>PP.save?.soon();
  const commit=()=>PP.save?.write ? PP.save.write() : save();
  const toast=(msg,kind)=>PP.ui?.toast(msg,kind);
  const refresh=()=>PP.expeditionUI?.refresh();
  const main=()=>PP.isle?.fpState?.()?.p || PP.mainPet?.() || PP.F?.main?.();
  const place=()=>G.isle ? PP.isle?.dest?.() || 'castle' : 'desktop';
  const act=(kind,id,pet=main(),where=place())=>PP.quest?.on(kind,{id,pet,place:where});
  const mine=()=>G.all.filter(p=>p?.d && !p.d.wild);
  const actor=p=>p?.d && p.n && !p.d.trip && (G.all.includes(p)||p===main());

  // 材料、作物和家具的登记表。其余物品在各自的玩法里登记。
  const ITEMS = {
    biscuit: { kind: 'snack', name: '小饼干', price: 3, icon: 'bread', aff: 1, hunger: 30, desc: '奶油小饼，掰开时咔嚓一声' },
    jerky: { kind: 'snack', name: '肉干', price: 5, icon: 'meat', aff: 1.5, hunger: 40, desc: '风干成细条，出门方便带' },
    tuna: { kind: 'snack', name: '鱼罐头', price: 8, icon: 'fish', aff: 2, hunger: 60, desc: '开罐就能吃的鱼肉' },
    henegg: { kind: 'snack', name: '鸡蛋', icon: 'egg', aff: 1, hunger: 25, desc: '从向阳牧场鸡窝里捡的，热乎乎' },
    honeyjar: { kind: 'snack', name: '一罐蜂蜜', icon: 'drop', aff: 2, hunger: 20, thirst: 40, desc: '花蜜果园的蜂蜜' },
    apple: { kind: 'snack', name: '苹果', icon: 'apple', aff: 1, hunger: 20, thirst: 10, desc: '果园的苹果' },
    honey: { kind: 'snack', name: '蜂蜜水', price: 4, icon: 'drop', aff: 1, thirst: 60, desc: '甜甜的，解渴' },
    cake: { kind: 'snack', name: '小蛋糕', price: 20, icon: 'cake', aff: 5, hunger: 50, desc: '小块奶油蛋糕，适合庆祝' },

    s_carrot: { kind: 'seed', name: '胡萝卜种子', price: 2, icon: 'seed', crop: 'carrot', desc: '30 分钟成熟' },
    s_berry: { kind: 'seed', name: '草莓种子', price: 3, icon: 'seed', crop: 'berry', desc: '1 小时成熟' },
    s_corn: { kind: 'seed', name: '玉米种子', price: 4, icon: 'seed', crop: 'corn', desc: '1.5 小时成熟' },
    s_sun: { kind: 'seed', name: '向日葵种子', price: 4, icon: 'seed', crop: 'sunflower', desc: '2 小时开花' },
    s_pumpkin: { kind: 'seed', name: '南瓜种子', price: 6, icon: 'seed', crop: 'pumpkin', desc: '3 小时成熟，个头大' },
    s_tomato: { kind: 'seed', name: '番茄种子', price: 3, icon: 'seed', crop: 'tomato', desc: '45 分钟成熟' },
    s_cabbage: { kind: 'seed', name: '卷心菜种子', price: 3, icon: 'seed', crop: 'cabbage', desc: '1 小时成熟' },
    s_tulip: { kind: 'seed', name: '郁金香球茎', price: 5, icon: 'seed', crop: 'tulip', desc: '1.5 小时开花' },
    s_melon: { kind: 'seed', name: '西瓜种子', price: 8, icon: 'seed', crop: 'melon', desc: '4 小时成熟，又大又甜' },

    carrot: { kind: 'crop', name: '胡萝卜', sell: 4, icon: 'carrot', hunger: 30, desc: '能做胡萝卜浓汤' },
    berry: { kind: 'crop', name: '草莓', sell: 6, icon: 'berry', hunger: 20, aff: 1, desc: '酸甜' },
    corn: { kind: 'crop', name: '玉米', sell: 8, icon: 'corn', hunger: 40, desc: '磨成玉米面，或和蜂蜜一起做鱼饵' },
    sunflower: { kind: 'crop', name: '向日葵', sell: 9, icon: 'star', aff: 3, desc: '送给它，好感大涨' },
    pumpkin: { kind: 'crop', name: '南瓜', sell: 14, icon: 'melon', hunger: 60, desc: '果肉能做派，外壳能做灯' },
    tomato: { kind: 'crop', name: '番茄', sell: 5, icon: 'berry', hunger: 25, desc: '和鸡蛋一起炒，或拌一份沙拉' },
    cabbage: { kind: 'crop', name: '卷心菜', sell: 6, icon: 'leaf', hunger: 35, desc: '做沙拉、鱼汤或菜叶团' },
    tulip: { kind: 'crop', name: '郁金香', sell: 10, icon: 'flower', aff: 3, desc: '送给它，好感大涨' },
    melon: { kind: 'crop', name: '西瓜', sell: 18, icon: 'melon', hunger: 60, thirst: 40, desc: '果肉解渴，也能打成冰沙' },

    bed: { kind: 'furn', name: '软软小床', price: 25, icon: 'moon', slot: 'bed', desc: '小屋里：困了会去床上睡' },
    rug: { kind: 'furn', name: '圆地毯', price: 12, icon: 'heart', slot: 'rug', desc: '小屋里：喜欢在上面打滚、踩奶' },
    lamp: { kind: 'furn', name: '暖光台灯', price: 15, icon: 'sun', slot: 'c1', desc: '小屋里：晚上亮起暖光' },
    plant: { kind: 'furn', name: '大盆栽', price: 10, icon: 'leaf', slot: 'c2', desc: '小屋里：绿绿的' },
    shelf: { kind: 'furn', name: '小书架', price: 22, icon: 'book', slot: 'c2', desc: '小屋里：会凑过去“看书”' },
    painting: { kind: 'furn', name: '挂画', price: 14, icon: 'star', slot: 'wall', desc: '小屋墙上：一幅小风景' },
    table: { kind: 'furn', name: '小书桌', price: 18, icon: 'bowl', slot: 'c1', desc: '小屋里：桌上一杯热可可' },
    piano: { kind: 'furn', name: '小钢琴', price: 45, icon: 'note', slot: 'c3', desc: '小屋里：会坐上去弹一曲' },
    rocker: { kind: 'furn', name: '摇椅', price: 16, icon: 'moon', slot: 'c3', desc: '小屋里：摇啊摇，打个盹' },
    sofa: { kind: 'furn', name: '双人沙发', price: 30, icon: 'heart', slot: 'free', desc: '小屋里：软软的，能挤下两只' },
    petbed: { kind: 'furn', name: '宠物窝', price: 15, icon: 'moon', slot: 'free', desc: '小屋里：困了会窝进去打盹' },
    beanbag: { kind: 'furn', name: '懒人沙发', price: 18, icon: 'heart', slot: 'free', desc: '小屋里：一坐就陷进去' },
    gramophone: { kind: 'furn', name: '留声机', price: 28, icon: 'note', slot: 'free', desc: '小屋里：放唱片，会跟着跳舞' },

    bench: { kind: 'deco', name: '木长椅', price: 15, icon: 'friend', desc: '浮岛上：会坐上去发呆' },
    swing: { kind: 'deco', name: '木秋千', price: 30, icon: 'heart', desc: '浮岛上：会去荡秋千' },
    lampPost: { kind: 'deco', name: '小路灯', price: 12, icon: 'sun', desc: '浮岛上：晚上亮灯' },
    scarecrow: { kind: 'deco', name: '稻草人', price: 10, icon: 'hay', desc: '手作摆件，可放在花园里' },
    hay: { kind: 'deco', name: '干草垛', price: 6, icon: 'hay', desc: '浮岛上：可以趴上面晒太阳' },
    lantern: { kind: 'deco', name: '南瓜灯', price: 8, icon: 'melon', desc: '浮岛上：秋天的味道' },
    flowers: { kind: 'deco', name: '花坛', price: 8, icon: 'flower', desc: '浮岛上：一圈小花' },

    straw: { kind: 'hat', name: '草帽', price: 18, icon: 'sun', desc: '戴在头上' },
    bow: { kind: 'hat', name: '蝴蝶结', price: 12, icon: 'heart', desc: '戴在头上' },
    beanie: { kind: 'hat', name: '毛线帽', price: 15, icon: 'cloud', desc: '冬天也暖暖的' },
    wreath: { kind: 'hat', name: '花环', price: 16, icon: 'flower', desc: '小花编的' },
    glasses: { kind: 'hat', name: '圆眼镜', price: 14, icon: 'book', desc: '看起来很有学问' },
    crown: { kind: 'hat', name: '小皇冠', price: 60, icon: 'star', desc: '细小的金色花冠' },

    egg: { kind: 'egg', name: '神秘蛋', price: 80, icon: 'egg', desc: '孵 20 分钟，会出来一只新伙伴' },
  };
  const CROPS = {
    carrot: { min: 30, item: 'carrot', n: [2, 3] },
    berry: { min: 60, item: 'berry', n: [2, 4] },
    corn: { min: 90, item: 'corn', n: [2, 3] },
    sunflower: { min: 120, item: 'sunflower', n: [1, 2] },
    pumpkin: { min: 180, item: 'pumpkin', n: [1, 2] },
    tomato: { min: 45, item: 'tomato', n: [2, 4] },
    cabbage: { min: 60, item: 'cabbage', n: [1, 2] },
    tulip: { min: 90, item: 'tulip', n: [2, 3] },
    melon: { min: 240, item: 'melon', n: [1, 2] },
  };
  // 每个地方的特产（图鉴）：[id, 名字, 图标, 稀有度 1 常见 / 2 少见 / 3 稀有]
  const SOUV = {
    forest: [['pinecone', '松果', 'seed', 1], ['acorn', '橡子', 'seed', 1], ['owlfeather', '猫头鹰羽毛', 'leaf', 3]],
    meadow: [['clover', '四叶草压花', 'leaf', 2], ['dandelion', '蒲公英', 'flower', 1], ['ladybug', '瓢虫徽章', 'butterfly', 2]],
    farm: [['earring', '麦穗环', 'corn', 1], ['windmill', '纸风车', 'sun', 2], ['horseshoe', '幸运马蹄铁', 'star', 3]],
    garden: [['sprouttag', '幼苗名牌', 'leaf', 1], ['rainmeter', '雨量筒模型', 'drop', 2], ['shellspoon', '铜柄小铲', 'star', 3]],
    orchard: [['fruitseal', '果箱贴纸', 'apple', 1], ['beeswax', '蜡花', 'flower', 2], ['beepin', '蜜蜂别针', 'star', 3]],
    pasture: [['milkcap', '牛奶瓶盖', 'drop', 1], ['woolball', '彩色毛球', 'ball', 2], ['cowbell', '牧场铜铃', 'note', 3]],
    coffee: [['beanbagtag', '豆袋标签', 'leaf', 1], ['dripper', '迷你滤杯', 'drop', 2], ['leafpitcher', '叶纹拉花缸', 'sparkle', 3]],
    brook: [['brookstone', '水纹石', 'ball', 1], ['bobber', '漆木浮漂', 'fish', 2], ['fallsong', '瀑布八音盒', 'note', 3]],
    metro: [['ferryticket', '暮星号船票', 'book', 1], ['harborpin', '港湾纪念章', 'star', 2], ['seaglass', '蓝玻璃海鸥', 'sparkle', 3]],
    lake: [['pebble', '光滑石子', 'ball', 1], ['lotus', '睡莲花', 'flower', 2], ['goldfish', '小金鱼挂件', 'fish', 3]],
    mountain: [['edelweiss', '雪绒花', 'flower', 2], ['crystal', '山里的水晶', 'sparkle', 3], ['stone', '山石', 'ball', 1]],
    cave: [['glowshroom', '发光蘑菇', 'sparkle', 2], ['batbadge', '蝙蝠徽章', 'moon', 2], ['amber', '琥珀', 'star', 3]],
    snow: [['icicle', '冰棱', 'drop', 1], ['snowglobe', '雪花水晶球', 'sparkle', 3], ['mitten', '小手套', 'heart', 2]],
    antarctic: [['krill', '磷虾贴纸', 'shrimp', 1], ['penguinfeather', '企鹅剪影', 'leaf', 2], ['aurora', '极光瓶', 'sparkle', 3]],
    desert: [['sandrose', '沙漠玫瑰石', 'flower', 2], ['date', '椰枣木雕', 'berry', 1], ['scarab', '金甲虫', 'star', 3]],
    savanna: [['baobab', '猴面包果图签', 'apple', 1], ['zebra', '斑马纹围巾', 'note', 2], ['lionmane', '狮鬃围领', 'star', 3]],
    jungle: [['mango', '芒果挂件', 'apple', 1], ['parrot', '鹦鹉羽毛', 'leaf', 2], ['orchid', '兰花', 'flower', 3]],
    beach: [['shell', '贝壳', 'gift', 1], ['starfish', '海星', 'star', 2], ['bottle', '漂流瓶', 'drop', 3]],
    sea: [['coral', '珊瑚纹拓印', 'kelp', 2], ['pearl', '珍珠', 'ball', 3], ['seaweed', '海带', 'kelp', 1]],
    academy: [['potion', '魔法药水', 'drop', 2], ['wand', '小魔杖', 'sparkle', 3], ['scroll', '咒语卷轴', 'book', 1]],
    undergrove: [['rootcharm', '树根护身符', 'leaf', 2], ['lightorb', '小光球', 'sparkle', 3], ['moss', '一团青苔', 'leaf', 1]],
  };

  // 只有初次建立背包才放入启程物资。回到游戏、换主角、过午夜都不发钱。
  function E(){
    const s=G.save;
    if(!s)return null;
    const e=s.econ ||= {};
    e.bag ||= {}; e.owned ||= {}; e.book ||= {}; e.cards ||= []; e.mail ||= [];
    e.farm ||= []; while(e.farm.length<6)e.farm.push(null);
    e.isleDeco ||= []; while(e.isleDeco.length<6)e.isleDeco.push(null);
    e.room ||= {};
    if(e.fish==null)e.fish=30;
    if(!e.welcomed){
      e.welcomed=1;
      // 新家留一株正开花的风铃草。它和亲手种下的植株经历相同的
      // 授粉、缺水、收获和留种，收完就空盆。玩家已使用的花房永不重置。
      if(!e.gh){
        const tl=Date.now();
        e.gh={temp:'mild',pots:[null,null,null,
          {id:'bellflower',g:.55,tl,wet:0,pol:false,visitor:tl+40*60000}]};
      }
      for(const [k,n] of Object.entries({s_carrot:2,s_berry:1,carrot:2,biscuit:2})){
        if(e.bag[k]==null){PP.CIV?.changeStock?.(k,0,n);e.bag[k]=n;}
      }
    }
    return e;
  }
  const known=id=>own(ITEMS,id);
  const count=id=>known(id)?(E().bag[id]??0):0;
  const has=(id,n=1)=>Number.isSafeInteger(n)&&n>0&&Number.isSafeInteger(count(id))&&count(id)>=n;
  const fits=(id,n=1)=>known(id)&&Number.isSafeInteger(n)&&n>0&&Number.isSafeInteger(count(id))&&count(id)>=0&&Number.isSafeInteger(count(id)+n);
  // 一次性验证整份配方。旧按钮、负数量、库存不足或数量溢出都不能使背包部分变化。
  function give(id,n=1,chill){
    if(!Number.isSafeInteger(n) || !n || !(n>0?fits(id,n):has(id,-n)))return false;
    const e=E(), before=count(id);
    PP.CIV?.changeStock?.(id,before,n,chill);
    if(before+n===0)delete e.bag[id]; else e.bag[id]=before+n;
    save();
    return true;
  }
  function make(uses,output,n=1){
    if(!uses || !Object.entries(uses).every(([id,q])=>has(id,q)) || (output && !fits(output,n)))return false;
    for(const [id,q] of Object.entries(uses))give(id,-q);
    if(output)give(output,n);
    return true;
  }
  function addFish(n,why,quiet=false){
    const e=E();
    if(!e || !Number.isSafeInteger(n) || !n || !Number.isSafeInteger(e.fish+n) || e.fish+n<0)return false;
    e.fish+=n;
    if(!quiet && why)toast((n>0?'+':'')+n+' 小鱼干 · '+why+' · 现有 '+e.fish);
    save();refresh();return true;
  }
  function onFocusDone(min){
    if(!Number.isFinite(min) || min<1)return false;
    return addFish(Math.max(1,Math.round(Math.min(180,min)/5)),'专注了 '+Math.round(min)+' 分钟');
  }

  // 一个伙伴一份经历。反复喂同样的东西不会改变它的经历数。
  function remember(p,kind,id){
    if(!p?.d || p.d.wild || !id)return;
    const profile=p.d.experiences ||= {};
    const list=profile[kind] ||= [];
    if(!list.includes(id))list.push(id);
  }
  function growth(p){
    const {foods=[],gifts=[],places=[]}=p?.d?.experiences||{};
    const n=foods.length, g=gifts.length, t=places.length, total=n+g+t;
    const title=!total?'新朋友':t>=n && t>=g?'旅行家':g>=n?'收藏家':'美食家';
    const detail=[n&&('尝过 '+n+' 种味道'),g&&('收过 '+g+' 种礼物'),t&&('去过 '+t+' 处远方')].filter(Boolean).join(' · ')||'陪它尝尝新味道，或送一朵花';
    return {title,count:total,detail,foods:foods.slice(),gifts:gifts.slice(),places:places.slice()};
  }
  const TRICKS=[['spin','转圈圈'],['flip','后空翻'],['bow','鞠躬']];
  const listless=p=>p.n.hunger<20 || p.n.thirst<20;
  // 新才艺
  A.spinTrick = function* () {
    const p=this,face=p.facing;
    p.eyes='happy';
    if(G.isle){
      for(let i=0;i<10;i++){p.facing=-p.facing;p.jolt(0,-1);yield .09;}
    }else{
      try{
        p.anim='crouch';yield .12;
        // 蹬腿、转身和站稳各一拍，停下时仍面向原来的一侧。
        for(const wait of [.18,.25]){
          p.anim='idle';p.jolt(-.58,-face*.72);yield .1;
          p.facing=-face;p.jolt(-.41,-face*1.11);yield wait;
          p.facing=face;p.jolt(.39,face*.96);yield wait;
        }
      }finally{p.facing=face;}
    }
    p.mouth='open';yield G.isle?.6:.46;p.mouth='w';
  };
  A.flipTrick = function* () {
    const p=this;
    p.anim='crouch';yield G.isle?.35:.29;
    if(G.isle){
      p.anim='jump';
      for(let i=0;i<10;i++){p.jolt(0,-3);p.transform=i>2&&i<7?'flipV':null;yield .06;}
      p.transform=null;
    }else{
      const motion=PP.motionOf?.(p.d.species);
      if(motion==='heavy'){
        p.eyes='happy';yield* A.backRoll(p,1.37);
        p.anim='crouch';p.jolt(-.34,p.facing*.54);yield .17;
        p.anim='idle';p.jolt(.27,-p.facing*.46);yield .48;return;
      }
      if(motion==='fixed'){
        // 沙穴仍是身体的支点。仅升出沙面的长颈翻卷，松开以后再探头。
        p.anim='idle';p.eelRoll=0;
        const t=p.t;
        try{yield ()=>{p.eelRoll=Math.min(1,(p.t-t)/1.37);return p.eelRoll===1;};}
        finally{p.eelRoll=null;}
        p.eyes='happy';yield .44;return;
      }
      if(motion==='swim')yield* A.talentJump(p,526,'flip',0,.33);
      else yield* A.talentJump(p,566,'flip');
    }
    p.anim='land';yield G.isle?.3:.22;p.anim='idle';p.eyes='happy';yield G.isle?.8:.67;
  };
  A.bowTrick = function* () { const p = this; p.anim = 'crouch'; p.eyes = 'closed'; yield 1; p.anim = 'idle'; p.eyes = 'happy'; p.think('heart', 1.2); yield 1; };
  const TRICK_ACT = { spin: A.spinTrick, flip: A.flipTrick, bow: A.bowTrick };

  function chooseTrick(p,id){
    if(!actor(p)||p.d.wild||(id && !own(TRICK_ACT,id)))return false;
    p.d.trick=id||'';save();return true;
  }
  const baseTrick=A.trick;
  A.trick=function* (){
    const p=this, preferred=p.d.trick;
    const k=own(TRICK_ACT,preferred)?preferred:Math.random()<.65?U.pick(TRICKS)[0]:null;
    if(p.d.wild||!k||(!G.isle&&G.save?.settings?.reduceMotion)){yield* baseTrick.call(p);return;}
    p.d.stats.tricks=(p.d.stats.tricks||0)+1;
    yield* TRICK_ACT[k].call(p);
    p.n.fun=Math.min(100,p.n.fun+10);
  };

  // 菜苗、花束、鲜鱼原料与咖啡专料不会被当成零食。
  const edible=id=>{
    const it=known(id)&&ITEMS[id];
    return !!it && !it.coffee && ['snack','dish','crop'].includes(it.kind) && (it.hunger>0 || it.thirst>0);
  };
  const gift=id=>known(id)&&ITEMS[id].kind==='crop' && ITEMS[id].aff>0 && !ITEMS[id].coffee && !edible(id);
  function animateMeal(p,id,what){
    if(!G.pets.includes(p)||p.held)return;
    const controlled=PP.fpOwns?.(p),allow=PP.fpAllow;
    // 仅本次已结算的进食可以打断第一人称待机。不能吞掉钓鱼、游泳或端杯的手势。
    if(controlled && !PP.isle?.fpCanEat?.())return;
    p.interrupt?.(true);
    try{
      if(controlled){PP.fpAllow=true;p.fpFood=id||null;}
      p.run?.('fed',A.fed,what);
    }finally{PP.fpAllow=allow;}
  }
  function recordFeed(p,id){
    if(p.d.wild)return;
    const stats=p.d.stats ||= {};
    stats.feeds=(stats.feeds||0)+1;
    if(id!=='food')remember(p,'foods',id);
    act('feed',id,p);
  }
  // 桌面菜单提供基本照料。喝水、自己觅食不记为喂饭，吃饱后也不会靠连点涨好感。
  PP.feedPet=function(p,what='food'){
    if(!actor(p)||!['water','food','both'].includes(what))return false;
    const food=what!=='water' && p.n.hunger<100, water=what!=='food' && p.n.thirst<100;
    if(!food&&!water)return false;
    const enjoying=food && p.n.hunger<=75;
    if(food){p.n.hunger=100;recordFeed(p,'food');}
    if(water)p.n.thirst=100;
    if(enjoying && Date.now()-(p.d.mealAt||0)>=15*MIN){
      p.addAff?.(1);p.d.trust=Math.min(100,(p.d.trust||50)+1);p.d.mealAt=Date.now();
    }
    animateMeal(p,null,food?water?'both':'food':'water');
    save();return true;
  };
  function offerGift(p,id){
    if(!actor(p)||!gift(id)||!give(id,-1))return false;
    const it=ITEMS[id];
    p.addAff?.(it.aff);p.think?.('heart',1.5);
    if(!p.d.wild){
      const stats=p.d.stats ||= {};
      stats.gifts=(stats.gifts||0)+1;
      remember(p,'gifts',id);
      act('gift',id,p);
    }
    toast('把'+it.name+'送给了'+p.name+'，好感 +'+it.aff);
    save();return true;
  }
  // 餐桌上的一份菜只在第一口取出。剩下的半份跟着这只伙伴，重开也能续吃。
  // 一次进食的关系和家账只记一次。背包直接喂食沿用整份吃完。
  function tableLeft(p){
    const q=p?.d?.plate;
    return q&&known(q.id)&&ITEMS[q.id].kind==='dish'&&Date.now()<q.until?q.id:null;
  }
  function tableBite(p,id,{finish=false}={}){
    if(!actor(p)||!edible(id))return false;
    const it=ITEMS[id],taste=id==='pickle';
    if(!taste&&it.kind!=='dish')return false;
    if(finish){
      if(taste||tableLeft(p)!==id)return false;
      delete p.d.plate;
      nourish(p,it,.5);save();return true;
    }
    if(!taste&&tableLeft(p)||!give(id,-1))return false;
    if(!taste)p.d.plate={id,until:Date.now()+240*MIN};
    nourish(p,it,taste?1:.5);
    creditMeal(p,id,it);
    save();return true;
  }
  function nourish(p,it,portion){
    for(const key of ['hunger','thirst','energy'])if(it[key])p.n[key]=Math.min(100,(p.n[key]||0)+it[key]*portion);
  }
  function creditMeal(p,id,it){
    p.addAff?.(it.aff||1);
    if(it.hunger>0){
      recordFeed(p,id);
      PP.CIV?.served?.(id);
    }
    if(it.kind==='dish')(E().ate ||= {})[id]=1;
  }
  function feedItem(p,id,{chill,silent=false}={}){
    if(!actor(p)||!edible(id)||!give(id,-1,chill))return false;
    const it=ITEMS[id];
    nourish(p,it,1);
    creditMeal(p,id,it);
    animateMeal(p,id,it.hunger>0?'food':'water');
    if(!silent)toast(p.name+(it.hunger>0?' 吃了':' 喝了')+it.name);
    save();return true;
  }
  function wear(p,id){
    if(!actor(p)||p.d.wild||id&&(!known(id)||ITEMS[id].kind!=='hat'||!E().owned[id]))return false;
    p.d.outfit=id||null;
    if(G.pets.includes(p))p.think?.('heart',1.5);
    save();return true;
  }

  // 城里的商品要在柜台成交。邮购只发非城市商品，永远不挪动已经布置好的家。
  const unique=id=>['furn','deco','hat'].includes(ITEMS[id].kind);
  const mailOrder=id=>known(id) && !['bed','painting','sofa'].includes(id) && Number.isSafeInteger(ITEMS[id].price) && ITEMS[id].price>0 && !PP.METRO?.goods[id];
  function buy(id){
    if(!mailOrder(id))return false;
    const it=ITEMS[id],e=E();
    if(!Number.isSafeInteger(e.fish)||e.fish<it.price){
      toast('还差 '+Math.max(0,it.price-e.fish)+' 小鱼干，可以卖掉多出的收成');return false;
    }
    if(unique(id)){
      if(e.owned[id])return false;
      e.owned[id]=1;
    }else{
      if(!give(id,1))return false;
      PP.CIV?.tally('buy',1);
    }
    e.fish-=it.price;
    toast('买了'+it.name+' · 剩 '+e.fish+' 小鱼干');save();return true;
  }
  // 蟋蟀由溪湾本地提供，另三种常用饵同维洛拉码头共用货架。
  const BAIT_PRICES={bait_worm:2,bait_dough:2,bait_cricket:3,bait_lure:6};
  const baitQuote=id=>own(BAIT_PRICES,id)?PP.METRO?.quickQuote?.('brook',id)?.unit??BAIT_PRICES[id]:0;
  function buyBait(id,offer){
    const price=own(BAIT_PRICES,id)&&BAIT_PRICES[id];
    if(!price||!G.isle||PP.isle?.dest?.()!=='brook')return false;
    if(id!=='bait_cricket'){
      const q=offer||PP.METRO?.quickQuote?.('brook',id);
      return !!(q&&q.channel==='brook'&&q.id===id&&PP.METRO.quickBuy(q).ok);
    }
    if(offer)return false;
    const e=E();
    if(!Number.isSafeInteger(e.fish)||e.fish<price||!give(id,1))return false;
    return addFish(-price,'买了'+ITEMS[id].name);
  }
  function sell(id,n=1){
    const it=known(id)&&ITEMS[id],e=E(),price=it?.sell*n;
    if(!it || !Number.isSafeInteger(price) || price<=0 || !Number.isSafeInteger(e.fish+price) || !has(id,n))return false;
    give(id,-n);
    return addFish(price,'卖出'+it.name+' × '+n);
  }


  // 为信箱和明信片保留同一上限，缩略图从本地实景读，不把图像塞进存档。
  const unread=()=>E()?.mail.filter(m=>!m.read).length||0;
  const badge=()=>PP.hud?.refresh?.();
  function mail(from,text,extra){
    const e=E();
    e.mail.unshift({id:U.uid(),t:Date.now(),from,text,read:false,...extra});
    if(e.mail.length>40)e.mail.length=40;
    badge();save();
  }
  function incubate(){
    const e=E();
    if(e.incub||!give('egg',-1))return false;
    const now=Date.now();e.incub={start:now,end:now+20*MIN};commit();
    toast('蛋放进了孵化箱，20 分钟后就能见到新伙伴');return true;
  }
  function hatchCheck(){
    const e=E(),box=e.incub;
    if(!box||Date.now()<box.end || !Number.isSafeInteger(box.end))return false;
    const species=new Set(mine().map(p=>p.d.species));
    const all=(PP.SPECIES_LIST||Object.keys(PP.SPECIES)).filter(k=>PP.SPECIES[k]);
    const pool=all.filter(k=>!species.has(k));
    const sp=U.pick(pool.length?pool:all);
    const p=PP.Pet.create(sp,null,PP.randomName());
    p.d.ownHome='castle';
    e.incub=null;PP.addPet(p);
    mail('孵化箱','一只'+PP.SPECIES[sp].name+'从蛋壳里探出头来，取名叫'+p.name+'。');
    PP.diary?.add(p,'从蛋壳里钻了出来。','love');commit();
    if(!G.isle && G.pets.includes(p))PP.petEmerge?.(p,U.rand(G.W*.3,G.W*.7));
    toast('新伙伴「'+p.name+'」孵出来了','egg');return true;
  }

  // 和玩家同行用传送门。只有伙伴独自走这一条航线，使用城堡唯一的一只热气球。
  const TRIP_MIN=[15,30,60,120];
  // 这些地点的旧名仍是种苗和纪念物的存档键。新气球不再售票，已出发的航程照常结算。
  const valley=Object.freeze({meadow:'谷口梯野',undergrove:'雨冠林',cave:'星潮窟'});
  const tripPlaces=()=> (PP.DEST?.LIST || Object.keys(SOUV)).filter(k=>own(SOUV,k)&&!own(valley,k));
  const allPlaces=()=>[...tripPlaces(),...Object.keys(valley)];
  function findDepth(id,claim){
    if(!own(valley,id))return null;
    const e=G.save?.econ,book=e?.book||{},s=e?.fieldwork?.[id];
    const today=Date.now(),day=Math.floor((today-new Date(today).getTimezoneOffset()*60000)/86400000);
    if(claim){
      if(claim!==s||!s?.done||s.award!==day||s.found>=day)return null;
    }else if(s?.award>=day)return null;
    const row=SOUV[id].find(([k])=>!book[k]);if(!row)return null;
    if(claim){(e.book||={})[row[0]]=1;s.found=day;}
    return row;
  }
  const sceneName=id=>own(valley,id)?valley[id]:PP.DEST?.N?.(id)||PP.CIV?.PLACE?.[id]||PP.SCENES?.[id]?.name||id;
  const away=()=>mine().find(p=>p.d.trip);
  function canTrip(p){
    if(!p||!G.all.includes(p)||p.d.wild)return '先认养一位伙伴';
    if(p.d.trip)return '正在独自远行';
    if(p===main()||p===PP.mainPet?.()||PP.fpOwns?.(p))return '主角和你同行，换位伙伴乘气球吧';
    if(p.held||p.inDoor||p.doorBusy?.()||p.outing||p.airborne)return '等伙伴站稳再出发';
    if(away())return '热气球已经出发，等它回来吧';
    return null;
  }
  // 目的地、时长、便当均要在扣库存之前核实。收益从行程推导，回拨时间不会重置行程。
  const preview=(to,min,bento)=>fare(to,min,bento,false);
  function fare(to,min,bento,issued){
    if(!(tripPlaces().includes(to)||issued&&own(valley,to))||!TRIP_MIN.includes(min))return null;
    const dish=bento && known(bento) && ITEMS[bento].kind==='dish' && PP.LIFE?.DISH[bento.slice(2)];
    if(bento && !dish)return null;
    const reward={
      fish:({15:2,30:4,60:7,120:12})[min],souvenirs:min>=60?2:1,
      seed:PP.LIFE?.RARE_IDS.find(id=>PP.LIFE.PL[id].from===to),
      effect:dish?.trip||null,egg:min>=120
    };
    if(reward.effect==='souv')reward.souvenirs++;
    if(reward.effect==='fish')reward.fish+=2;
    return reward;
  }
  function startTrip(p,to,min=30,bento=null){
    const why=canTrip(p);
    if(why){toast(why);return false;}
    if(!preview(to,min,bento) || bento&&!has(bento))return false;
    const now=Date.now(),e=E();
    if(!Number.isSafeInteger(now))return false;
    const chill=bento&&PP.CIV?.batch?.(bento);
    if(bento&&!give(bento,-1))return false;
    const ticket=(e.flightNumber||0)+1;
    e.flightNumber=ticket;
    p.d.trip={to,start:now,end:now+min*MIN,min,bento:bento||null,chill,ticket,seed:Math.floor(Math.random()*2147483647)};
    p.interrupt?.(true);
    act('trip',to,p,to);
    PP.diary?.add(p,'坐热气球去了'+sceneName(to)+'。','normal');
    commit();
    // 离场一次完成，不安排延迟回调。秒内召回、换主角、切场景都不会误送走任何一位。
    PP.syncPets?.();
    toast(p.name+' 去了'+sceneName(to)+'，'+min+' 分钟后带信回家');
    refresh();return true;
  }
  function validTicket(t,e){
    return !!t && Number.isSafeInteger(t.ticket) && t.ticket===e.flightNumber && t.ticket>(e.landed||0) &&
      Number.isSafeInteger(t.start) && Number.isSafeInteger(t.end) && t.end===t.start+t.min*MIN &&
      Number.isSafeInteger(t.seed) && !!fare(t.to,t.min,t.bento,true);
  }
  function recall(p,ticket){
    const t=p?.d?.trip,e=E();
    if(!G.all.includes(p)||!validTicket(t,e)||t.ticket!==ticket || Date.now()>=t.end)return false;
    if(t.bento && !give(t.bento,1,t.chill))return false;
    e.landed=t.ticket;p.d.trip=null;
    PP.journal?.note('recall',{pet:p,place:t.to,id:t.bento});
    commit();
    PP.syncPets?.();toast(p.name+' 提前回家了'+(t.bento?'，便当已放回背包':''));refresh();return true;
  }
  function rewardTrip(p,t){
    const e=E(),spec=fare(t.to,t.min,t.bento,true);
    const rew={fish:spec.fish,souv:[],extra:[]};
    let seed=t.seed>>>0;
    const roll=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
    // 同一趟不重复。先补这座岛还缺的纪念物，第三次短途就能集齐。
    const left=SOUV[t.to].slice();
    while(left.length && rew.souv.length<spec.souvenirs){
      const missing=left.filter(row=>!e.book[row[0]]);
      const list=missing.length?missing:left;
      const row=list[Math.floor(roll()*list.length)];
      rew.souv.push(row);left.splice(left.indexOf(row),1);
      e.book[row[0]]=(e.book[row[0]]||0)+1;
    }
    function bring(id,n=1){
      if(give(id,n))rew.extra.push(ITEMS[id].name+(n>1?' × '+n:''));
    }
    if(spec.seed)bring('r_'+spec.seed, spec.effect==='seed'?2:1);
    else if(spec.effect==='seed')bring(PP.LIFE.PL[PP.LIFE.CROPS_IDS[Math.floor(roll()*PP.LIFE.CROPS_IDS.length)]].seed,2);
    if(spec.effect==='supply')bring('biscuit',2);
    if(spec.effect==='luck'?roll()<.5:spec.egg && roll()<.15)bring('egg');
    if(t.bento){
      remember(p,'foods',t.bento);
      PP.CIV?.served?.(t.bento);
    }
    // 出行中的日常进食和休息由旅店安排，不再扣背包或重复扣体力。
    for(const k of ['hunger','thirst','energy'])p.n[k]=Math.max(p.n[k]||0,75);
    remember(p,'places',t.to);
    p.addAff?.(1);
    PP.CIV?.onTrip?.(p,t,rew);
    const card={id:U.uid(),scene:t.to,pet:p.d.id,sp:p.d.species,coat:p.d.coat,name:p.name,
      t:t.end,pose:['idle','sit','dance','lie'][Math.floor(roll()*4)],memento:rew.souv[0][0]};
    e.cards.unshift(card);
    if(e.cards.length>40)e.cards.length=40;
    if(Number.isSafeInteger(e.fish+rew.fish))e.fish+=rew.fish;
    const parts=rew.souv.map(row=>row[1]).concat(rew.extra,rew.fish+' 小鱼干');
    const note='从'+sceneName(t.to)+'带回了'+parts.join('、')+'。';
    // 关掉游戏几天后再回来，信、明信片和手记都保留当时抵达的日期。
    mail(p.name,note,{pet:p.d.id,card:card.id,t:card.t});
    PP.diary?.add(p,note,'love');
    PP.journal?.note('return',{pet:p,place:t.to,id:rew.souv[0]?.[0],key:t.start,at:card.t});
  }
  function tripCheck(){
    const e=E(),now=Date.now();
    let settled=0;
    for(const p of mine()){
      const t=p.d.trip;
      if(!t)continue;
      if(!validTicket(t,e)){
        p.d.trip=null;commit();PP.syncPets?.();continue;
      }
      if(now<t.end)continue;
      // 先作废船票再发放。存档只在信件、图鉴、行李和伙伴全部落地后写入。
      p.d.trip=null;e.landed=t.ticket;rewardTrip(p,t);commit();settled++;
      PP.syncPets?.();
      if(!G.isle && G.pets.includes(p))PP.petEmerge?.(p,U.rand(G.W*.3,G.W*.7));
      toast(p.name+' 从'+sceneName(t.to)+'回来了 · 远行信箱里有一张明信片','gift');
    }
    if(settled)refresh();
    return settled;
  }

  // 先按旧条件走完上个时段，再播种、浇水或收获。没有自然时钟时仍可单独使用背包。
  function syncFields(){
    if(PP.worldTime?.flush)PP.worldTime.flush();
    else PP.ECO?.advance?.(Date.now(),true);
  }
  const plot=i=>Number.isInteger(i)&&i>=0&&i<6;
  // 每一茬只在播种时决定基础产量与留种机会。土壤、水分和季节随后影响实际收成。
  const easySeed=new Set(['sunflower','corn','pumpkin','melon','tomato','berry','tulip','potato','pea','wheat','rice','pepper','eggplant']);
  function planting(i,pl){
    if(Number.isFinite(pl.potential)&&typeof pl.keepsSeed==='boolean')return pl;
    // 旧档没有保存这两次抽样。用原来的地块、品种和播种时刻给出可复现的结果。
    let h=2166136261;
    for(const ch of i+'/'+pl.crop+'/'+pl.t0)h=Math.imul(h^ch.charCodeAt(0),16777619);
    h^=h>>>16;
    const [lo,hi]=CROPS[pl.crop].n;
    return {potential:lo+(hi-lo)*(h>>>1)/2147483648,keepsSeed:easySeed.has(pl.crop)||!!(h&1)};
  }
  function plant(i,seedId){
    syncFields();
    const e=E(),it=known(seedId)&&ITEMS[seedId];
    if(!plot(i)||!it||it.kind!=='seed'||!own(CROPS,it.crop)||e.farm[i]||!give(seedId,-1))return false;
    const duration=Math.round(CROPS[it.crop].min*MIN*(PP.cropSpeed?.(it.crop)||1));
    const t0=Math.max(Date.now(),e.eco?.last||0);
    e.farm[i]={crop:it.crop,t0,water:0,duration,through:t0,bonus:0,
      potential:U.rand(...CROPS[it.crop].n),keepsSeed:easySeed.has(it.crop)||Math.random()<.5};
    PP.LIFE?.seen(it.crop,0);
    act('plant',seedId);save();return true;
  }
  function plotInfo(i){
    const pl=plot(i)&&E().farm[i];
    if(!pl||!own(CROPS,pl.crop)||!Number.isFinite(pl.t0))return null;
    if(PP.ECO?.advance&&PP.CIV?.plotState)return PP.CIV.plotState(i,pl);
    const dur=(pl.duration||CROPS[pl.crop].min*MIN)*(1-Math.min(3,pl.water||0)*.1);
    const elapsed=Math.max(0,Date.now()-pl.t0),k=Math.min(1,elapsed/dur);
    return {crop:pl.crop,k,stage:k>=1?3:k>.55?2:k>.15?1:0,left:Math.max(0,dur-elapsed)};
  }
  function harvest(i){
    syncFields();
    const e=E(),inf=plotInfo(i);
    if(!inf||inf.stage<3)return false;
    const c=CROPS[inf.crop],{potential,keepsSeed}=planting(i,e.farm[i]);
    const n=Math.max(1,Math.round(potential*(inf.yieldK??PP.CIV?.yieldK(i,inf.crop)??1)));
    if(!fits(c.item,n))return false;
    e.farm[i]=null;give(c.item,n);
    PP.CIV?.onHarvest(i,inf.crop,n);
    // 成熟果实、谷物与鳞茎容易留种。根菜留一株抽薹才有下一季的种子。
    const seed=PP.LIFE?.PL[inf.crop]?.seed;
    const saved=seed && keepsSeed && give(seed,1);
    PP.LIFE?.harvested(inf.crop,1);
    act('harvest',c.item);
    toast('收获 '+ITEMS[c.item].name+' × '+n+(saved?' · 留下 '+ITEMS[seed].name+' × 1':''),'gift');
    save();refresh();return true;
  }
  function waterPlot(i){
    syncFields();
    const info=plotInfo(i),pl=info&&E().farm[i];
    if(!info||info.stage>=3||info.canWater===false||(pl.water||0)>=3)return false;
    const paid=PP.ECO?.advance&&PP.CIV?.irrigate ? PP.CIV.irrigate(i) : !PP.CIV||PP.CIV.useWater(PP.CIV.waterCost());
    if(!paid){
      toast('水窖暂时不够。作物仍会慢慢长，下雨后再来浇水吧。');return false;
    }
    pl.water=(pl.water||0)+1;
    act('water',pl.crop);save();return true;
  }

  // 唯一在线检查点。离线回来可立即补算，不需要等下一轮计时器。
  function settle(){
    if(!G.save)return 0;
    const n=tripCheck();hatchCheck();return n;
  }
  setInterval(()=>{if(PP.started)settle();},10000);
  PP.econ={ITEMS,CROPS,SOUV,E,addFish,give,has,count,fits,make,growth,listless,edible,gift,offerGift,
    feedItem,tableBite,tableLeft,wear,chooseTrick,TRICKS,buy,sell,mailOrder,baitQuote,buyBait,incubate,startTrip,canTrip,tripPlaces,sceneName,preview,valley,allPlaces,findDepth,
    TRIP_MIN,away,recall,settle,plant,plotInfo,harvest,waterPlot,mail,unread,badge,onFocusDone,
    main,mine,place,act,openPanel:(...args)=>PP.expeditionUI?.openPanel(...args)};
})();
