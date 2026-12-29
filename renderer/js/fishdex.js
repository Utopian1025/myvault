// 钓鱼图鉴：小岛鱼塘里能钓到的鱼。不同季节、时段、天气出现的鱼不一样，越稀有越难钓。
// 每种鱼都有自己的“效果”：加心情、加体力、让菜长得快、好运气（更容易钓到稀有的）、夜里引来萤火虫、放进屋里的鱼缸……
(function () {
  const PP = (window.PP = window.PP || {});
  const U = PP.U, G = PP.G;
  // rare: 1 常见 / 2 少见 / 3 稀有 / 4 传说；when: day / night / dawn（清晨 5~8 点）/ dusk（傍晚 17~19 点）；season 空 = 四季都有；rain = 下雨天更多
  // look: [身体, 肚子, 鳍, 花纹类型, 形状] 形状：n 普通 / r 圆 / l 长 / e 鳗 / p 河豚 / c 虾 / b 靴子 / o 瓶子
  const FISH = [
    { id: 'crucian', name: '小鲫鱼', rare: 1, size: [8, 16], look: ['#9aa8a0', '#d8dccc', '#7a8a84', '', 'n'], eff: 'gold', n: 1, say: '最常见的小鱼，煎着吃香香的', tip: '一年四季都有' },
    { id: 'minnow', name: '麦穗鱼', rare: 1, size: [5, 9], when: 'day', look: ['#b8a878', '#e8e0c4', '#8a7a58', 'dot', 'l'], eff: 'fun', n: 6, say: '白天在浅水里一群一群地游', tip: '白天' },
    { id: 'bitterling', name: '鳑鲏', rare: 1, size: [4, 7], season: ['spring', 'summer'], look: ['#a8b8c8', '#f0d0d8', '#e07a8a', 'stripe', 'r'], eff: 'fun', n: 8, say: '身上有一抹粉色，像害羞的小姑娘', tip: '春天、夏天' },
    { id: 'loach', name: '泥鳅', rare: 1, size: [10, 18], rain: 1, look: ['#8a7a5a', '#c8b88a', '#6a5a3a', 'dot', 'e'], eff: 'grow', n: 10, say: '滑溜溜的，钻进菜地里松了松土', tip: '下雨天多' },
    { id: 'crayfish', name: '小龙虾', rare: 1, size: [8, 12], season: ['summer'], look: ['#d8483a', '#f08a6a', '#a8302a', '', 'c'], eff: 'fun', n: 8, release: true, say: '挥了挥钳子，钻回了水草丛。已放流。', tip: '夏天' },
    { id: 'medaka', name: '青鳉', rare: 1, size: [3, 4], look: ['#c8d8c0', '#f4f4e8', '#9ab0a0', '', 'n'], eff: 'tank', say: '小小一尾，鳍尖几乎透明。', tip: '一年四季都有' },
    { id: 'boot', name: '旧靴子', rare: 1, size: [25, 30], look: ['#6a4a34', '#8a6a4a', '#3a2a20', '', 'b'], eff: 'junk', say: '……这是谁的靴子？', tip: '运气不好的时候' },
    { id: 'carp', name: '鲤鱼', rare: 2, size: [25, 50], look: ['#c8a050', '#f0d890', '#b07830', 'scale', 'n'], eff: 'energy', n: 40, say: '有劲儿的大鲤鱼，吃了浑身是力气', tip: '一年四季都有' },
    { id: 'grass', name: '草鱼', rare: 2, size: [30, 60], season: ['summer', 'autumn'], look: ['#8a9a5a', '#d8dca8', '#6a7a3a', '', 'l'], eff: 'fun', n: 60, say: '吃水草长大的，很有营养', tip: '夏天、秋天' },
    { id: 'yellowcat', name: '黄颡鱼', rare: 2, size: [12, 22], when: 'night', look: ['#d8a838', '#f0d070', '#6a4a20', 'band', 'n'], eff: 'fun', n: 40, say: '晚上出来，会“嘎嘎”地叫', tip: '晚上' },
    { id: 'mandarin', name: '鳜鱼', rare: 2, size: [20, 35], season: ['spring'], look: ['#a8a060', '#e8e0b0', '#5a5030', 'spot', 'n'], eff: 'fun', n: 16, say: '桃花流水鳜鱼肥，带去厨房做奶白鱼汤吧。', tip: '春天' },
    { id: 'goldfish', name: '金鱼', rare: 2, size: [6, 12], look: ['#f08a2a', '#ffc070', '#f06a3a', '', 'r'], eff: 'tank', say: '大尾巴轻轻一摆，像一小团霞光。', tip: '一年四季都有' },
    { id: 'puffer', name: '河豚', rare: 2, size: [10, 18], season: ['summer'], look: ['#c8c070', '#f8f4d8', '#8a8040', 'spot', 'p'], eff: 'puff', n: 20, say: '一碰就鼓成一个球，把大家都逗笑了', tip: '夏天' },
    { id: 'catfish', name: '鲶鱼', rare: 2, size: [30, 70], when: 'night', rain: 1, look: ['#5a5a6a', '#9a9aa8', '#3a3a48', '', 'l'], eff: 'grow', n: 30, say: '大胡子鲶鱼，翻了翻塘底的泥，菜长得更快了', tip: '晚上、下雨天' },
    { id: 'trout', name: '虹鳟', rare: 3, size: [25, 45], season: ['autumn', 'winter'], when: 'dawn', look: ['#8aa0a8', '#f0e8e0', '#e07a8a', 'rainbow', 'l'], eff: 'funAll', n: 20, say: '身上一道彩虹，大家看了都好开心', tip: '秋冬的清晨' },
    { id: 'glowfish', name: '萤光鱼', rare: 3, waters: ['lake', 'cave'], size: [6, 10], when: 'night', look: ['#6ad8c8', '#d8fff8', '#3aa8a0', 'glow', 'n'], eff: 'glow', n: 30, say: '会发光的小鱼！今晚浮岛上飞满了萤火虫', tip: '黄昏后，在湖湾的浅水找一找' },
    { id: 'koi', name: '锦鲤', rare: 3, size: [30, 60], look: ['#f4f0e8', '#ffffff', '#e04a3a', 'koi', 'n'], eff: 'luck', n: 30, say: '锦鲤！接下来半小时运气超好', tip: '一年四季都有，很少见' },
    { id: 'icefish', name: '冰鱼', rare: 3, size: [8, 14], season: ['winter'], look: ['#d8eef8', '#ffffff', '#a8d0e8', 'clear', 'l'], eff: 'energyAll', n: 50, say: '透明得像冰一样，大家都精神了', tip: '冬天' },
    { id: 'sakura', name: '樱花鱼', rare: 3, size: [8, 14], season: ['spring'], when: 'day', look: ['#f4b8c8', '#fff0f4', '#e88aa8', 'petal', 'r'], eff: 'petal', n: 25, say: '花瓣一样的鱼，浮岛下了一场花瓣雨', tip: '春天的白天' },
    { id: 'bottle', name: '漂流瓶', rare: 3, size: [20, 22], look: ['#9ad4c8', '#e8fff8', '#5a8a7a', '', 'o'], eff: 'letter', n: 8, say: '瓶子里有一封信！', tip: '偶尔会漂过来' },
    { id: 'goldcarp', name: '金鳞鲤', rare: 4, size: [40, 80], when: 'dawn', look: ['#f0c030', '#fff0a0', '#d89020', 'scale', 'n'], eff: 'gold', n: 30, say: '传说中的金鳞鲤！闪闪发光', tip: '传说：清晨' },
    { id: 'mooneel', name: '月光鳗', rare: 4, waters: ['lake'], size: [60, 100], when: 'night', look: ['#3a4a8a', '#a8b8f0', '#d8e0ff', 'glow', 'e'], eff: 'funGlow', n: 35, say: '月光一样的鳗鱼，游过的地方都亮了', tip: '入夜，把小鱼饵抛向湖心深槽' },
    { id:'goby', name:'潮纹虾虎鱼', rare:1, waters:['sea'], size:[3,8], look:['#a17d55','#f3dfb1','#775840','dot','l'], eff:'fun', n:5, release:true, say:'胸鳍往石头上一撑，倏地钻进了缝里。已放流。', tip:'潮池、礁缝和河口的浅水' },
    { id:'reef', name:'蓝纹蝶鱼', rare:1, waters:['sea'], size:[10,21], look:['#238896','#f1df94','#1b5478','stripe','r'], eff:'fun', n:8, release:true, say:'它钻回珊瑚枝，露出一截金尾巴。已放流。', tip:'暖海里的珊瑚丛' },
    { id:'mackerel', name:'青花鲭', rare:1, waters:['sea'], size:[18,39], look:['#315987','#dcf3ee','#56839a','stripe','l'], eff:'gold', n:2, say:'转身一闪，背上有一排潮水似的青纹。', tip:'沿海和港湾，喜欢追拟饵' },
    { id:'snapper', name:'真鲷', rare:2, waters:['sea'], size:[26,57], look:['#d37765','#fff0d6','#bc574a','spot','n'], eff: 'fun', n:19, say:'背鳍像一把小扇，鳞间闪着细碎的蓝点。', tip:'海岸岩礁和港口，试试虾饵' },
    { id:'char', name:'霜点红腹鱼', rare:1, waters:['polar'], size:[19,42], look:['#495873','#ee9277','#d85d43','spot','l'], eff:'energy', n:8, say:'冰下浮起一线橘红，白点一颗颗像雪。', tip:'北极冰原的冰下泉塘，往深处凿孔' },
    { id:'silvercod', name:'银鳍冰鳕', rare:2, waters:['polar'], size:[23,61], look:['#5a7581','#e8f8f5','#94bcb0','spot','n'], eff: 'fun', n:23, say:'腹鳍在冰孔下慢慢地摆，像两片薄云。', tip:'南极冰下海沟，试试小鱼或拟饵' },
    { id:'caver', name:'月砂盲鱼', rare:1, waters:['cave'], size:[4,13], look:['#c69ca0','#ffe9e2','#e7b7b2','clear','l'], eff: 'fun', n:8, release:true, say:'它顺着水纹找到了回洞的路。已放流。', tip:'在桌面小景的林下暗潭或洞穴试试红虫，钓到后放流' },
    { id:'darter', name:'溪斑马口', rare:2, waters:['river'], size:[8,22], look:['#70839a','#f0e3b1','#d98542','stripe','l'], eff:'funAll', n:7, say:'溪水冲过彩鳞，像拨响了一串风铃。', tip:'溪湾和雨林河道，爱追水面的虫' },
  ];
  const BY = Object.fromEntries(FISH.map((f) => [f.id, f]));
  /* 0.38 鱼饵和咬钩：每种鱼爱吃什么饵（like 很爱、ok 也吃），从游过来到咬钩要多久（wait 秒）、先试探着啄几下（nib）、
     真咬住的时候给你多长时间收竿（win 秒）——鲤鱼谨慎、要啄好几下；虹鳟、鳜鱼是一口猛冲；小龙虾慢吞吞夹住不放 */
  const BAIT = {
    worm: { name: '蚯蚓', item: 'bait_worm' }, blood: { name: '红虫', item: 'bait_blood' }, shrimp: { name: '小河虾', item: 'bait_shrimp' }, hopper: { name: '蚱蜢', item: 'bait_hopper' }, cricket: { name: '蟋蟀', item: 'bait_cricket' },
    duck: { name: '浮萍', item: 'bait_duck' }, minnow: { name: '活麦穗鱼', item: 'bait_minnow' }, dough: { name: '面团', item: 'bait_dough' }, sweetcorn: { name: '蜜玉米粒', item: 'bait_corn' }, leaf: { name: '菜叶团', item: 'bait_leaf' }, lure: { name: '木头小拟饵', item: 'bait_lure' }, jerky: { name: '肉干', item: 'jerky' },
  };
  /* 每种鱼爱吃什么（第一个最爱）：按真的食性——鲫鱼杂食、鲤鱼爱甜香、草鱼吃草、鳜鱼只吃活鱼虾、虹鳟追水面的虫子、鲶鱼黄颡夜里找荤的 */
  const PREF = { goby:['worm','shrimp','blood'], reef:['shrimp','blood'], mackerel:['lure','minnow','shrimp'], snapper:['shrimp','worm','minnow'], char:['lure','cricket','worm'], silvercod:['minnow','lure','shrimp'], caver:['blood','worm'], darter:['hopper','cricket','worm'], crucian: ['dough', 'blood', 'worm'], minnow: ['blood', 'worm', 'dough'], bitterling: ['dough', 'blood'], loach: ['worm', 'blood'], crayfish: ['jerky', 'shrimp'], medaka: ['blood', 'dough'], boot: [], carp: ['sweetcorn', 'dough', 'worm'], grass: ['leaf', 'duck', 'hopper'], yellowcat: ['worm', 'shrimp', 'minnow'], mandarin: ['minnow', 'shrimp', 'lure'], goldfish: ['blood', 'dough'], puffer: ['shrimp', 'jerky'], catfish: ['minnow', 'worm', 'jerky'], trout: ['hopper', 'cricket', 'lure'], glowfish: ['blood', 'worm'], koi: ['sweetcorn', 'dough'], icefish: ['blood', 'worm'], sakura: ['dough', 'blood'], bottle: [], goldcarp: ['sweetcorn'], mooneel: ['minnow', 'worm'] };
  const BITE = { goby:[2,6,2,1.8], reef:[3,7,2,1.7], mackerel:[4,8,0,1.3], snapper:[7,15,3,1.6], char:[4,10,1,1.9], silvercod:[7,14,2,1.6], caver:[3,7,3,2.1], darter:[2,6,1,1.4], crucian: [3, 8, 2, 1.3], minnow: [2, 5, 3, 0.9], bitterling: [3, 7, 2, 1.0], loach: [4, 10, 1, 1.4], crayfish: [6, 14, 2, 3.0], medaka: [2, 6, 3, 0.8], boot: [6, 12, 0, 2.5], carp: [10, 24, 4, 1.5], grass: [8, 18, 3, 1.4], yellowcat: [5, 12, 2, 1.2], mandarin: [5, 12, 0, 0.8], goldfish: [4, 9, 2, 1.2], puffer: [5, 11, 3, 1.3], catfish: [8, 20, 2, 1.8], trout: [2, 6, 0, 0.7], glowfish: [4, 9, 2, 1.0], koi: [12, 26, 4, 1.4], icefish: [4, 9, 1, 1.0], sakura: [4, 9, 2, 1.0], bottle: [8, 16, 0, 2.5], goldcarp: [15, 30, 5, 1.2], mooneel: [12, 26, 2, 1.6] };
  /* 这一竿：按鱼饵挑一条鱼（爱吃的 ×4，也吃的 ×1.5，不对胃口的 ×0.25；空钩只有很少的鱼来、来得也慢） */
  function rollBait(bait,water='pond',site,reach,cast) {
    const P=pool(water,site,cast).map(([f,w])=>{
      const pr=PREF[f.id]||[];
      let k=!bait?(f.eff==='junk'?2:.35):pr[0]===bait?4:pr.includes(bait)?1.5:pr.length?.25:.6;
      if(bait==='lure'&&!pr.includes('lure'))k*=.3;
      // 鱼讯只影响已在当前鱼池内的种类。选准地点和食物有利，不能让禁季的鱼出现。
      if(site==='brook'&&reach?.target===f){
        const match=pr.includes(bait);
        const attract=match?(reach.seen?5.3:3.9):!bait?1.47:1.15;
        k*=attract*(1-reach.alarm)**2+.22*reach.alarm;
      }
      return [f,w*k*(PP.ECO?PP.ECO.fishK(f.id,site):1)];
    }).filter(([,w])=>w>0);
    if(!P.some(([f])=>f.eff!=='junk'&&f.eff!=='letter'))return null;
    let r=Math.random()*P.reduce((a,[,w])=>a+w,0);
    for(const [f,w] of P)if((r-=w)<=0)return f;
    return P[0]?.[0]||null;
  }
  const RARE = ['', '常见', '少见', '稀有', '传说'];
  const E = () => PP.econ.E();
  const D = () => { const e = E(); e.dex = e.dex || {}; return e.dex; };
  function phase() { const h = new Date().getHours(); return h >= 5 && h < 8 ? 'dawn' : h >= 17 && h < 19 ? 'dusk' : h >= 19 || h < 5 ? 'night' : 'day'; }
  function season() { try { return (PP.env && PP.env.at && PP.env.at('forest').season) || 'summer'; } catch (e) { return 'summer'; } }
  function raining(site) { try { const f = PP.env.at(site||'forest').fx; return (f.rain || 0) > 0.2 || (f.storm || 0) > 0; } catch (e) { return false; } }
  const lucky = () => (E().luckUntil || 0) > Date.now();
  // 现在能钓到哪些、各自的机会
  const WATERS = {pond:'林间泉',lake:'湖泊',river:'溪流',sea:'海岸',polar:'冰钓',cave:'地下水域'};
  const outside = {
    sea:['puffer','bottle','boot'], polar:['icefish'], cave:['loach','crayfish'],
    river:['crucian','minnow','bitterling','loach','crayfish','medaka','carp','yellowcat','mandarin','catfish','trout','sakura','goldcarp','bottle'],
    lake:['crucian','minnow','bitterling','loach','crayfish','medaka','carp','grass','yellowcat','mandarin','catfish','trout','icefish','sakura','goldcarp','bottle','boot']
  };
  function lives(f,water) { return f.waters ? f.waters.includes(water) : water==='pond'||!!outside[water]?.includes(f.id); }
  function active(f,water,ph,se){
    return lives(f,water)&&(!f.season||f.season.includes(se))&&
      (!f.when||f.when===ph||f.when==='night'&&ph==='dusk');
  }
  function pool(water='pond',site,cast) {
    const H=PP.FISHERY,h=site&&H?.place(site,cast),food=h&&H.reserve(site);
    // 溪湾的觅食、可见鱼群和咬钩共用当地日出入，而非始终按固定整点换鱼。
    const local=site&&PP.env?.at?.(site);
    const ph=local?.time?.phase||phase(),se=local?.season||season(),rn=raining(site),L=lucky();
    return FISH.map((f) => {
      if (!active(f,water,ph,se)) return [f,0];
      let w = [0, 30, 10, 2.6, 0.5][f.rare];
      if (f.rain && rn) w *= 3;
      if (f.id === 'boot') w = L ? 1 : 6;
      if (L && f.rare >= 3) w *= 2.5;
      if(h)w*=H.affinity(h,f,food,H.room(h,f,food));
      return [f,w];
    }).filter(([,w])=>w>0);
  }
  function roll() { const P = pool('pond','home').map(([f,w])=>[f,w*(PP.ECO?.fishK?.(f.id)??1)]), tot = P.reduce((a, [, w]) => a + w, 0); let r = Math.random() * tot; for (const [f, w] of P) if ((r -= w) <= 0) return f; return P[0]?.[0]; }

  // ---------- 鱼的样子（像素小图，画一次存起来） ----------
  const cache = {};
  function sprite(id, unknown) {
    const k = id + (unknown ? '?' : ''); if (cache[k]) return cache[k];
    const f = BY[id], [body, belly, fin, pat, shape] = f.look, W = 22, H = 12, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const c = cv.getContext('2d'), px = [];
    const set = (x, y, col) => { if (x >= 0 && y >= 0 && x < W && y < H) px[y * W + x] = col; };
    const cx = 10, cy = 6;
    if (shape === 'b') { // 靴子
      for (let y = 1; y < 9; y++) for (let x = 6; x < 11; x++) set(x, y, body); for (let y = 7; y < 11; y++) for (let x = 6; x < 17; x++) set(x, y, y === 10 ? fin : body); for (let x = 7; x < 10; x++) set(x, 2, belly);
    } else if (shape === 'o') { // 瓶子
      for (let y = 3; y < 10; y++) for (let x = 4; x < 15; x++) set(x, y, (y === 4 && x < 13) ? belly : body); for (let y = 5; y < 8; y++) for (let x = 15; x < 18; x++) set(x, y, body); set(18, 6, '#a8784a'); set(18, 5, '#a8784a'); for (let x = 6; x < 11; x++) set(x, 7, '#f4ead8');
    } else if (shape === 'c') { // 虾
      for (let i = 0; i < 12; i++) { const a = i / 11, x = 4 + i, y = Math.round(7 - Math.sin(a * 3) * 2); set(x, y, body); set(x, y + 1, i % 3 ? body : fin); set(x, y - 1, i > 7 ? body : null); }
      set(16, 3, body); set(17, 2, body); set(16, 2, fin); set(15, 4, body); set(15, 3, '#2a1a20'); set(3, 7, fin); set(2, 6, fin); set(2, 8, fin);
    } else {
      const rx = shape === 'e' ? 9 : shape === 'l' ? 8 : shape === 'r' ? 5.5 : shape === 'p' ? 5.5 : 7, ry = shape === 'e' ? 1.6 : shape === 'l' ? 2.4 : shape === 'r' ? 3.6 : shape === 'p' ? 4.6 : 3;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry; if (dx * dx + dy * dy > 1) continue;
        let col = dy > 0.25 ? belly : body;
        if (pat === 'stripe' && Math.abs(dy) < 0.25 && dx > -0.7) col = fin;
        if (pat === 'band' && (x % 4 === 0) && dy < 0.3) col = fin;
        if (pat === 'dot' && (x * 7 + y * 3) % 5 === 0 && dy < 0.4) col = fin;
        if (pat === 'spot' && (x * 5 + y * 11) % 7 === 0) col = fin;
        if (pat === 'scale' && (x + y) % 2 === 0 && dy < 0.3) col = PP.DIO ? PP.DIO.shade(body, 0.86) : body;
        if (pat === 'rainbow' && Math.abs(dy) < 0.35) col = dx < -0.3 ? '#e07a8a' : dx < 0.2 ? '#f0b060' : '#8ac0e0';
        if (pat === 'koi' && ((x * 3 + y * 5) % 9 < 3) && dy < 0.5) col = fin;
        if (pat === 'petal' && (x + y * 2) % 5 === 0) col = '#ffffff';
        if (pat === 'clear' && dx > -0.5 && dx < 0.5 && Math.abs(dy) < 0.4) col = '#f4fbff';
        if (pat === 'glow' && dy < 0 && x % 3 === 0) col = belly;
        set(x, y, col);
      }
      // 尾巴、背鳍、眼睛
      const tx = Math.round(cx - rx);
      if (shape !== 'e') for (let k = 0; k < 4; k++) { set(tx - k, cy - 1 - k, fin); set(tx - k, cy + k, fin); if (k < 3) set(tx - k, cy, fin); }
      else { set(tx, cy, fin); set(tx - 1, cy, fin); }
      if (shape !== 'p') for (let k = -2; k <= 1; k++) set(cx + k, Math.round(cy - ry) - 1, fin);
      if (shape === 'p') for (let a = 0; a < 10; a++) { const t = a * 0.63; set(Math.round(cx + Math.cos(t) * (rx + 1)), Math.round(cy + Math.sin(t) * (ry + 1)), fin); }
      const ex = Math.round(cx + rx * 0.55), ey = Math.round(cy - ry * 0.25); set(ex, ey, '#ffffff'); set(ex + 1, ey, '#1a1420');
    }
    // 描边（外面一圈深色）+ 没钓到过的是黑影
    const out = []; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (!px[y * W + x] && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => px[(y + b) * W + x + a] && x + a >= 0 && x + a < W)) out.push([x, y]);
    for (const [x, y] of out) set(x, y, unknown ? '#3a3448' : PP.DIO ? PP.DIO.shade(fin, 0.5) : '#2a2026');
    for (let i = 0; i < W * H; i++) if (px[i]) { c.fillStyle = unknown ? '#3a3448' : px[i]; c.fillRect(i % W, (i / W) | 0, 1, 1); }
    return (cache[k] = cv);
  }

  // ---------- 钓到以后 ----------
  function apply(f, p, size) {
    const e = E(), main = p || (PP.F && PP.F.main()), all = G.pets.filter((q) => !q.d.wild);
    const fx = (icon, n = 6) => { if (!main) return; for (let i = 0; i < n; i++) PP.fx({ x: main.x + U.rand(-24, 24) * G.S, y: main.y - U.rand(10, 36) * G.S, vy: -U.rand(16, 40), icon, life: 1.2, s: 1 }); };
    switch (f.eff) {
      case 'gold': PP.econ.addFish(f.n, `钓到${f.name}`); if (f.rare >= 4) { e.luckUntil = Date.now() + 20 * 60000; fx('sparkle', 10); } break;
      case 'fun': if (main) main.n.fun = Math.min(100, main.n.fun + f.n); fx('note', 3); break;
      case 'funAll': for (const q of all) q.n.fun = Math.min(100, q.n.fun + f.n); fx('heart', 6); break;
      case 'energy': if (main) main.n.energy = Math.min(100, main.n.energy + f.n); fx('sparkle', 4); break;
      case 'energyAll': for (const q of all) q.n.energy = Math.min(100, q.n.energy + f.n); fx('sparkle', 8); break;
      case 'funGlow': if(main)main.n.fun=Math.min(100,main.n.fun+f.n); e.glowUntil = Date.now() + 40 * 60000; fx('sparkle', 12); break;
      case 'grow': (e.farm || []).forEach((pl) => { if (pl && pl.t0) pl.t0 -= f.n * 60000; }); fx('sparkle', 4); break;
      case 'puff': for (const q of all) q.n.fun = Math.min(100, q.n.fun + f.n); if (main) { main.think('heart', 1.5); } break;
      case 'luck': e.luckUntil = Date.now() + 30 * 60000; fx('sparkle', 8); break;
      case 'glow': e.glowUntil = Date.now() + 40 * 60000; fx('sparkle', 6); break;
      case 'petal': e.petalUntil = Date.now() + 10 * 60000; for (const q of all) q.n.fun = Math.min(100, q.n.fun + f.n); break;
      case 'letter': PP.econ.addFish(f.n, '漂流瓶里夹着小鱼干'); if (PP.econ.mail) PP.econ.mail('漂流瓶', U.pick(['你好呀，捡到这个瓶子的人！我在很远很远的海边，今天看到了好大的月亮。', '不知道这封信会漂到哪里。祝你每天都有好吃的。', '如果你看到这封信，请替我摸摸你的小动物。'])); break;
      case 'junk': break;
    }
  }
  const fmtEff = {
    gold: (f) => `钓获奖励 ${f.n} 条小鱼干${f.rare >= 4 ? '，接下来 20 分钟好运' : ''}`, fun: (f) => `主角心情 +${f.n}`, funAll: (f) => `所有小伙伴心情 +${f.n}`, energy: (f) => `主角体力 +${f.n}`, energyAll: (f) => `所有小伙伴体力 +${f.n}`,
    funGlow: (f) => `心情 +${f.n}，浮岛上萤火虫飞 40 分钟`, grow: (f) => `菜地里的菜提前 ${f.n} 分钟长好`, tank: () => '放进图鉴里的鱼缸',
    puff: (f) => `大家被逗笑，心情 +${f.n}`, luck: () => '30 分钟内更容易钓到稀有的鱼', glow: () => '今晚浮岛上飞满萤火虫（40 分钟）', petal: (f) => `下一场花瓣雨，大家心情 +${f.n}`, letter: (f) => `${f.n} 条小鱼干 + 一封漂流来的信`, junk: () => '没什么用……但也算一种收藏',
  };
  // 食材与观赏鱼、放流记录分开。鲜鱼只发一份，料理和加工在厨房、工坊完成。
  const foodCatch=f=>f.id!=='minnow'&&!f.release&&!['puff','junk','tank','letter'].includes(f.eff);
  const rewardText=(f,fresh=foodCatch(f),live=f.id==='minnow')=>fmtEff[f.eff](f)+(fresh?' · 鲜鱼 × 1':live?' · 活麦穗鱼 × 1':'');
  // 钓到：记进图鉴、给效果、弹一张小卡片
  // 在第一眼看见来鱼之前决定这一尾的长度和花色。脱钩后再接近的是另一尾。
  function available(f,cast){
    const H=PP.FISHERY;
    if(!H||!cast)return true;
    const site=cast.scene||'home',h=H.place(site,cast);
    const cap=H.room(h,f);
    return cap>0&&(!cast.body||cast.body.id===f.id&&cast.body.cm<=cap)&&!PP.BIOME?.fishing(site,f,h)?.closed;
  }
  function individual(f,cast){
    const H=PP.FISHERY,h=H?.place(cast?.scene||'home',cast);
    const limit=h?H.room(h,f):Infinity;
    if(!limit)return null;
    const size=Math.round(U.rand(f.size[0],Math.min(f.size[1],limit)));
    let vr=null;
    if(PP.ECO?.rng&&f.eff!=='junk'&&f.look[4]!=='o'){
      const r=PP.ECO.rng();
      vr=r<.012?'gold':r<.025?'albino':r<.05&&size*1.7<=limit?'giant':null;
    }
    return {id:f.id,cm:vr==='giant'?Math.round(size*1.7):size,vr};
  }
  // 鱼缸仍沿用旧存档的物种数组。旁边只存六尾新鱼需要的源水域信息，绝不写入宠物对象、镜头或整张地图。
  function keep(e,f,seq,body,site,origin,habitat,landed,homeDebit){
    const rows=Array.isArray(e.tank)?e.tank:[],records=rows.map((id,i)=>e.tankOrigins?.[i]?.id===id?e.tankOrigins[i]:null);
    const b=PP.BIOME?.world?.(),s=PP.BIOME?.get?.(site);
    const row={id:f.id,seq,site,kind:origin?.kind||PP.ANGLING?.kindOf(site),cm:body.cm,vr:body.vr||null,homeDebit,
      pool:habitat?.pool||null,desktop:!!origin?.desktop};
    if(Number.isFinite(origin?.u)&&Number.isFinite(origin?.v)){
      row.u=origin.u;row.v=origin.v;
      if(Number.isFinite(origin.clearDepth))row.clearDepth=origin.clearDepth;
      if(row.desktop&&origin.poolFloor){
        const {id,depth,top,area,volume,edge}=origin.poolFloor;
        row.poolFloor={id,depth,top,area,volume,edge:!!edge};
      }
    }
    if(landed==='kept'&&s&&b){row.slot=b.slot;row.seed=s.seed;}
    rows.push(f.id);records.push(row);e.tank=rows;e.tankOrigins=records;
  }
  function caught(p,forced,origin){
    const f=forced||roll();
    if(!f||!available(f,origin))return null;
    const body=origin?.body?.id===f.id?origin.body:individual(f,origin);
    if(!body)return null;
    const {cm:size2,vr}=body;
    const d=D(),rec=d[f.id]||{n:0,best:0,first:Date.now()},isNew=!rec.n;
    if(vr){rec.vars=rec.vars||{};rec.vars[vr]=(rec.vars[vr]||0)+1;}
    if(origin && WATERS[origin.kind]) {
      rec.water=origin.kind;
      rec.site=String(origin.scene||'home').slice(0,24);
      rec.waters=rec.waters||{};
      rec.waters[origin.kind]=(rec.waters[origin.kind]||0)+1;
    }
    const record = !isNew && size2 > rec.best;
    rec.n++; if (size2 > rec.best) rec.best = size2; d[f.id] = rec;
    const site=origin?.scene||'home',protectedFish=f.release||f.eff==='puff',e=E();
    const tankFull=f.eff==='tank'&&Array.isArray(e.tank)&&e.tank.length>=6;
    const store=f.id==='minnow'?'bait_minnow':foodCatch(f)?'fish_fresh':null;
    const noRoom=!!store&&PP.econ.fits?.(store,1)===false;
    const returned=protectedFish||tankFull||noRoom||origin?.letGo&&!['junk','letter'].includes(f.eff);
    const habitat=PP.FISHERY?.place(site,origin);
    const landed=PP.BIOME?.land(site,f,returned,habitat,size2);
    const letGo=!protectedFish&&(returned||landed==='refuge');
    const reward=!origin?.letGo&&tankFull?'鱼缸已满 · 已放流':!origin?.letGo&&noRoom?'背包已满 · 已放流':
      landed==='refuge'?'鱼群正在恢复 · 已放流':'已放流 · 记入图鉴';
    // 同一尾鱼只有一个去向。达到缸上限时交还刚钓到的这一尾，不会用新鱼挤掉老住客。
    const fish=letGo?{...f,release:true,say:'它摆了摆尾巴，转身钻入水里。'}:{...f};
    const homeDebit=PP.ECO&&!protectedFish&&!letGo&&(site==='home'||!landed)?PP.ECO.caught(f.id)||0:0;
    fish._var=vr;fish._size=size2;
    if(!letGo&&f.eff==='tank')keep(e,f,rec.n,body,site,origin,habitat,landed,homeDebit);
    else if(!letGo)apply(f,p,size2);
    const fresh=foodCatch(fish)&&PP.econ.give('fish_fresh',1);
    const live=!letGo&&f.id==='minnow'&&PP.econ.give('bait_minnow',1);
    if(fresh)PP.CIV?.tally('made',1);
    // 统一桌面与展开世界的回执。保护鱼不会入袋，图鉴保留真实体长与变体。
    const result=letGo?reward:(protectedFish?'已放流 · ':'')+rewardText(f,fresh,live);
    const receipt={id:f.id,name:f.name,size:size2,isNew,record,vr,rare:RARE[f.rare],
      kind:origin?.kind,water:WATERS[origin?.kind]||'岸边',reward:result};
    if(origin?.firstPerson)origin.receipt=receipt;else card(fish,receipt);
    PP.save && PP.save.soon && PP.save.soon();
    if (PP.quest) PP.quest.on('fish',{...fish,place:origin?.scene==='home'?'castle':origin?.scene||'castle',pet:p,desktop:!!origin?.desktop});
    return fish;
  }
  // 收获和图鉴共用同一幅水下小景。地形取钓到它的水域，色变仅落在鱼身。
  const motion=()=>!G.save?.settings?.reduceMotion&&!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const waterscape=new Map();
  const palettes={
    river:['#d9ede7','#84b5b7','#3c7284','#304f60'],
    lake:['#ebefd9','#94b6a6','#517f86','#375c6e'],
    pond:['#ebf1d2','#9fbba1','#56858b','#355569'],
    cave:['#bfcfd5','#7094a1','#495b7a','#33455a'],
    sea:['#e4f0e6','#80bcbc','#40778f','#345674'],
    polar:['#f7f8fa','#afd4df','#698eae','#455977']
  };
  function waterStudy(kind){
    if(!WATERS[kind])kind='river';
    if(waterscape.has(kind))return waterscape.get(kind);
    const cv=document.createElement('canvas');cv.width=320;cv.height=224;
    const c=cv.getContext('2d'),[top,tide,depth,rock]=palettes[kind];
    c.scale(2,2);
    const gradient=c.createLinearGradient(0,0,38,102);
    gradient.addColorStop(0,top);gradient.addColorStop(.53,tide);gradient.addColorStop(1,depth);
    c.fillStyle=gradient;c.fillRect(0,0,160,112);
    const fill=(color,path)=>{
      c.fillStyle=color;c.beginPath();c.moveTo(...path[0]);
      for(let i=1;i<path.length;i++)c.lineTo(...path[i]);c.closePath();c.fill();
    };
    const line=(color,width,x,y,u,v,a,b)=>{
      c.lineWidth=width;c.strokeStyle=color;c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(u,v,a,b);c.stroke();
    };
    for(const [x,w,drop] of [[24,21,66],[66,11,59],[103,9,73],[117,22,58],[147,7,65]]){
      fill('#f6f7e627',[[x,-1],[x+w,-1],[x+w-drop*.67,drop],[x-drop*.78,drop]]);
    }
    for(let j=0;j<17;j++){
      const x=(43*j)%151,y=4+(j*11)%15,l=6+8*(1+Math.cos(j));
      line(j%3?'#ffffff81':'#49757d37',.67+.41*(j%3),x,y,x+l*.42,y-1.1,x+l,y-.2);
    }
    if(kind==='polar'){
      fill('#f4f8fae6',[[0,0],[86,0],[42,7],[32,6],[19,11],[9,9],[0,16]]);
      fill('#a1c2d6cc',[[0,16],[9,9],[19,11],[30,7],[21,22],[19,17],[13,19],[7,17],[0,31]]);
    }else if(kind==='cave'){
      fill('#31445a84',[[0,0],[61,0],[39,7],[33,12],[29,8],[18,19],[13,14],[0,33]]);
      fill('#304156aa',[[0,0],[20,0],[11,13],[6,25],[0,28]]);
    }
    fill(rock+'63',[[0,69],[18,78],[21,84],[38,86],[48,96],[81,97],[103,87],[160,73],[160,112],[0,112]]);
    fill(rock+'ad',[[0,80],[13,83],[29,95],[37,93],[59,101],[97,100],[114,95],[124,85],[160,79],[160,112],[0,112]]);
    for(let i=0;i<13;i++){
      const x=(17*i)%143,y=100+6*Math.sin(i*2.741),r=2+2*(1+Math.sin(i*1.6));
      fill(i%3===0?top+'56':tide+'73',[[x-r,y],[x-.8*r,y-1.8],[x+.33*r,y-2.3],[x+r,y],[x+.09*r,y+.6]]);
    }
    if(kind==='sea'){
      for(const [x,y,k] of [[8,108,.87],[21,108,.573],[116,116,.641]]){
        const shade=k>.683?'#d48f7b':'#dfb095';
        line(shade,4,x,y,x+8,y-21*k,x+5,y-41*k);
        line(shade,2.3,x+5,y-18*k,x+19,y-19*k,x+15,y-31*k);
        line(shade,2,x+5,y-24*k,x-2,y-21*k,x-2,y-33*k);
      }
    }else if(kind!=='polar'&&kind!=='cave'){
      for(const [x,y,n,k] of [[8,108,6,1],[27,112,4,.47],[118,115,5,.708]]){
        for(let j=0;j<n;j++){
          const f=(j+.5)/n,d=33*(f-.33)*k,h=(46+18*Math.sin(j*2.16))*k;
          c.fillStyle=j%2?'#5c8d83':'#285865';c.beginPath();c.moveTo(x-2,y);
          c.bezierCurveTo(x-4,y-h*.46,x+d+2,y-h*.658,x+d,y-h);
          c.bezierCurveTo(x+d+6,y-h*.728,x+1,y-h*.287,x+2,y);c.fill();
          line('#d1e7b282',.78,x,y,x+d*.16,y-h*.366,x+d,y-h+.4);
        }
      }
    }
    c.lineWidth=.84;
    for(let i=0;i<13;i++){
      const x=i<6?12+(.5+.5*Math.sin(3.47*i))*15:110+Math.sin(2.15*i)*12,y=13+(i*37%70);
      c.beginPath();c.arc(x,y,.58+.32*(i%4),0,6.283);
      if(kind==='cave'){c.fillStyle='#a7efe4';c.fill();}
      else{c.strokeStyle='#e4f3e7b9';c.stroke();}
    }
    const mist=c.createLinearGradient(97,0,159,4);
    mist.addColorStop(0,'#fbf8ef00');mist.addColorStop(.66,'#fbf8ef90');mist.addColorStop(1,'#fbf8ef');
    c.fillStyle=mist;c.fillRect(89,0,72,112);
    waterscape.set(kind,cv);
    return cv;
  }
  const catchMark=c=>({gold:'金色个体',albino:'白化个体',giant:'巨型个体'})[c.vr]||(c.isNew?'初见':c.record?'新纪录':'');
  function catchInk(ctx,c,age,width=160,height=112){
    // 动画只在展示的几秒里前进。旧靴和漂流瓶不是鱼，不摆尾。低动态使用相同信息的静帧。
    const slow=!c.dark&&c.id!=='boot'&&c.id!=='bottle'&&motion();
    const frame=slow?Math.floor(Math.max(0,age)/138)%8:-1;
    if(!c.image||c.shot!==frame){
      c.image=PP.AQUA?.paint(c.id,256,154,{yaw:.37,pitch:.144,dark:!!c.dark,catchStep:frame<0?null:frame})||sprite(c.id,c.dark);
      c.shot=frame;
    }
    if(!ctx.save){ctx.drawImage(c.image,0,0,width,height);return;}
    ctx.save();ctx.scale(width/160,height/112);ctx.drawImage(waterStudy(c.kind),0,0,160,112);
    const drift=slow?Math.sin(age*.00468):0;
    ctx.translate(74+drift*1.45,57+drift*1.65);
    ctx.rotate(-.123+(slow?.034*Math.sin(age*.00373):0));
    ctx.shadowColor='#132e5540';ctx.shadowBlur=4;ctx.shadowOffsetY=5;
    if(c.vr==='gold')ctx.filter='sepia(1) saturate(1.8) hue-rotate(-13deg) brightness(1.1)';
    if(c.vr==='albino')ctx.filter='grayscale(1) brightness(1.45) sepia(.25) hue-rotate(-30deg)';
    ctx.imageSmoothingEnabled=true;
    ctx.drawImage(c.image,-68,-41,136,82);ctx.restore();
  }
  let cardEl=null,cardT=0,frameT=0;
  function card(f,receipt){
    if(cardEl)cardEl.remove();
    clearTimeout(cardT);clearTimeout(frameT);
    const el=cardEl=document.createElement('div'),mark=catchMark(receipt);
    el.className='fishcard r'+f.rare;el.setAttribute('role','status');
    el.innerHTML='<div class="creel-sketch"><canvas width="320" height="224" aria-hidden="true"></canvas></div>'+
      '<div class="creel-tally"><div class="creel-where">'+receipt.water+' · '+receipt.rare+(mark?'<i class="new">'+mark+'</i>':'')+'</div>'+
      '<div class="creel-catch"><b>'+f.name+'</b><small>'+receipt.size+' 厘米</small></div>'+
      '<small class="eff">'+receipt.reward+'</small></div>';
    const cv=el.querySelector('canvas'),ctx=cv.getContext('2d');
    catchInk(ctx,receipt,0,320,224);
    document.getElementById('ui').appendChild(el);requestAnimationFrame(()=>{if(el===cardEl)el.classList.add('in');});
    const stamp=ctx.save?performance.now():0;
    const swim=()=>{
      if(cardEl!==el||!el.isConnected||!motion())return;
      if(!document.hidden)catchInk(ctx,receipt,performance.now()-stamp,320,224);
      frameT=setTimeout(swim,141);
    };
    if(ctx.save&&motion()&&!['boot','bottle'].includes(f.id))frameT=setTimeout(swim,141);
    cardT=setTimeout(()=>{
      clearTimeout(frameT);el.classList.remove('in');setTimeout(()=>el.remove(),300);
      if(cardEl===el)cardEl=null;
    },receipt.isNew?6500:4500);
  }
  // 旧档保留鱼种、地点和尺寸原值，但不能把已经失去的钓位当作今天的攻略。
  const lastWater=(f,r)=>!WATERS[r.water]?'':lives(f,r.water)?' · '+WATERS[r.water]:' · 旧渔获';
  // 上一次钓到的水域只用于图鉴。鱼缸逐尾使用自己的来源，不能用后来钓到的同种鱼覆盖。
  function tankBook(){
    const list=E().tank;
    if(!Array.isArray(list)||!list.length)return '';
    return '<details class="fd-tank"><summary>鱼缸 <i>'+list.length+' / 6</i><small>照看观赏鱼</small></summary>'+
      '<div class="fd-water"></div><div class="fd-resident"><span aria-live="polite"></span>'+
      '<button type="button" hidden>送回原水域</button></div></details>';
  }
  const plants='<svg class="fd-shore" viewBox="0 0 530 112" preserveAspectRatio="none" aria-hidden="true">'+
    '<path d="M0 1Q59 9 131 4T273 6T458 5L530 2V112H0Z" fill="#659693" opacity=".23"/>'+
    '<path fill="#faedb9" opacity=".25" d="M74 6L14 64L92 5 M124 6L68 81L147 5 M350 8L268 92L359 8 M365 7L305 87L392 7"/>'+
    '<g fill="#59827a" opacity=".35"><path d="M2 95Q33 84 54 93Q73 85 102 98Q109 88 141 91Q146 79 173 87Q194 85 204 98L2 112Z M308 102Q328 90 337 96Q360 84 395 89Q402 85 421 88Q457 79 459 89Q479 65 514 82L530 93V112Z"/>'+
    '<path d="M48 98Q61 86 68 56Q69 78 58 90Q80 67 93 70Q67 86 60 98 M460 99Q440 49 475 37Q455 50 463 73Q467 49 490 49Q470 55 466 76Q467 64 481 65Q467 77 466 100"/></g>'+
    '<path d="M0 80Q82 109 174 95Q279 80 372 98Q490 108 530 75V112H0Z" fill="#446861" opacity=".30"/>'+
    '<path d="M0 97Q86 103 164 99T337 102T530 88V112H0Z" fill="#b79760" opacity=".45"/>'+
    '<path d="M0 7L72 8M5 10L38 11M119 7L201 6M234 9L264 9M386 6L466 7M492 9L525 7" stroke="#f9f1cb" stroke-width="2" opacity=".73"/>'+
    '<g fill="#496b58" opacity=".68"><path d="M10 96Q27 75 19 46Q15 80 12 83Q19 53 4 26Q10 64 5 88Q4 77 0 68V98Z"/>'+
    '<path d="M510 96Q480 69 493 47Q488 66 509 84Q507 52 488 36Q511 44 516 83Q507 29 526 18Q517 42 519 72Q522 53 530 47V98Z"/>'+
    '<path d="M35 103Q23 70 44 62Q34 77 39 96Q43 72 67 69Q54 78 44 101Z M451 105Q438 94 431 75Q446 79 457 101Q452 82 462 67Q466 90 461 103Z"/></g>'+
    '<g stroke="#d4c383" stroke-width="1" opacity=".66" fill="none"><path d="M7 93Q6 57 5 31 M15 92Q26 61 19 46 M412 100Q424 85 426 62 M454 100Q461 83 462 69 M513 93Q508 53 491 40 M514 74Q514 38 523 24"/></g>'+
    '<path fill="#83905c" opacity=".89" d="M20 99Q13 84 21 76Q26 82 20 95Q26 69 33 70Q33 86 22 96Q28 86 33 89L23 99 M487 99Q479 84 478 74Q486 73 491 89Q487 78 500 71Q502 82 491 92Q506 77 510 86L493 99"/>'+
    '<g fill="#526745" opacity=".89"><path d="M116 103L106 89Q119 91 118 101Q123 90 133 91Q128 99 116 103 M452 104Q414 95 422 73Q428 89 449 99 M436 101Q408 101 407 83Q409 79 411 86Q417 97 436 99 M513 99Q534 63 529 42Q533 94 517 99"/></g>'+
    '<path fill="#706652" d="M11 106L17 98L29 94L39 96L45 101L48 107L28 109 M66 112L70 106L81 104L88 108L88 112 M326 111Q339 99 350 104L366 111 M470 109L478 94L489 90L500 94L507 103L517 103L529 111"/>'+
    '<path fill="#c2ad84" d="M17 98L29 94L42 98L27 98L24 105 M70 107L80 105L84 106L74 109 M334 107L345 103L349 104L343 107 M477 99L489 90L500 94L489 95L487 101"/>'+
    '<g fill="#efe0ae"><path d="M10 105L17 103L19 104L15 107 M43 106L50 104L54 107H44 M89 108L94 105L99 106L92 108 M258 103L266 102L269 104L262 105 M445 108L451 105L456 107L448 110 M500 103L505 100L511 102L507 104"/><circle cx="58" cy="108" r="1.7"/><circle cx="322" cy="107" r="1.6"/><circle cx="245" cy="104" r="1"/></g>'+
    '<g stroke="#fff4cd" fill="none" opacity=".82"><circle cx="31" cy="34" r="3"/><circle cx="37" cy="23" r="1.6"/><circle cx="478" cy="62" r="3"/><circle cx="472" cy="51" r="1.8"/></g></svg>';
  function bindTank(root){
    const book=root.querySelector('.fd-tank');
    if(!book)return;
    const e=E(),pond=book.querySelector('.fd-water'),hint=book.querySelector('.fd-resident span');
    const submit=book.querySelector('.fd-resident button'),total=book.querySelector('summary i');
    let selected=-1,record=null,clock=0;
    // 小窗展开时把鱼和下方出处一起放在手记可见区。只移动手记内页，不改变世界焦点。
    const reveal=(detail=false)=>{
      const parent=book.closest('.ecobody');
      if(!parent||!book.open||!book.isConnected)return;
      const a=parent.getBoundingClientRect(),b=book.getBoundingClientRect();
      if(!a.height)return;
      const margin=Math.min(6,Math.max(0,(a.height-b.height)/2));
      const y=detail&&b.height>a.height?b.bottom-a.bottom:
        b.top<a.top+margin?b.top-a.top-margin:b.bottom>a.bottom-margin?
        Math.min(b.top-a.top-margin,b.bottom-a.bottom+margin):0;
      if(Math.abs(y)>.51)parent.scrollTop+=y*parent.offsetHeight/a.height;
    };
    const swimmers=[],samples=new Map();
    const motion=()=>!PP.G.save.settings.reduceMotion&&!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const swim=()=>{
      clearTimeout(clock);
      if(!book.isConnected||!book.open||!swimmers.length||E()!==e)return;
      const still=!motion();
      book.toggleAttribute('data-still',still);
      if(still)return;
      // 关卷、换页即停绘。在小窗内滚出可见区域，只低频检查可见性。热身阶段一次只绘一张新姿态。
      const box=pond.getBoundingClientRect(),page=(book.closest('.ecobody')||root).getBoundingClientRect();
      if(document.hidden||!box.width||box.top>page.bottom||box.bottom<page.top){
        clock=setTimeout(swim,680);return;
      }
      const now=performance.now();let fresh=false;
      for(const fish of swimmers){
        const {id,i,c,cv}=fish;
        const phase=Math.floor(now/(85+i*7)+i*3)%10,key=id+':'+phase;
        if(fish.pose===phase)continue;
        let img=samples.get(key);
        if(!img){
          if(fresh)continue;
          img=PP.AQUA.paint(id,cv.width,cv.height,{bowlStep:phase});
          samples.set(key,img);fresh=true;
        }
        c.clearRect(0,0,cv.width,cv.height);c.drawImage(img,0,0,cv.width,cv.height);fish.pose=phase;
      }
      clock=setTimeout(swim,fresh?39:79);
    };
    const describe=(i)=>{
      const id=e.tank[i],stored=e.tankOrigins?.[i],known=stored?.id===id&&Number.isInteger(stored.slot);
      const place=known&&WATERS[stored.kind]?stored.site==='home'?'树根泉池':PP.DEST?.N?.(stored.site)||WATERS[stored.kind]:null;
      const size=known&&Number.isFinite(stored.cm)?' · '+stored.cm+' 厘米':'';
      return [BY[id]?.name||'旧时养的小鱼',size,place];
    };
    const rows=()=>{
      selected=-1;record=null;submit.hidden=true;swimmers.length=0;
      const n=e.tank.length;total.textContent=n+' / 6';
      hint.textContent=n?'点一尾鱼，看看它从哪里来。':'鱼都游回去了。';
      pond.innerHTML=plants;
      for(let i=0;i<n;i++){
        const [name,size,place]=describe(i),id=e.tank[i],b=document.createElement('button');
        b.type='button';b.dataset.swim=i;b.setAttribute('aria-pressed','false');
        b.setAttribute('aria-label',name+size+(place?' · '+place:' · 来处不详'));
        // 最多六尾分成两列游带，同一列始终留出一尾摆尾的位置。
        const band=i%2,k=Math.floor(i/2),cols=Math.ceil((n-band)/2);
        b.style.left=((k+([.47,.64,.36,.52,.45,.41][i]||.5))/cols*100)+'%';
        b.style.top=(n===1?50:(band?73:27)+Math.sin(4.29*i)*2.3)+'%';
        const cm=e.tankOrigins?.[i]?.cm||BY[id]?.size[0]||5;
        b.style.setProperty('--span',Math.min(1,Math.max(.54,.31+.078*cm)));
        b.style.setProperty('--drift-time',(4.1+i*.87)+'s');
        b.style.setProperty('--drift-lag',(-i*.59)+'s');
        const cv=document.createElement('canvas');cv.width=136;cv.height=74;
        const c=cv.getContext('2d');
        if(BY[id]){
          const vr=e.tankOrigins?.[i]?.vr;
          if(vr==='gold')c.filter='sepia(1) saturate(2) hue-rotate(-13deg) brightness(1.11)';
          if(vr==='albino')c.filter='grayscale(1) brightness(1.42) sepia(.28) hue-rotate(-29deg)';
          if(band!==k%2){c.translate(cv.width,0);c.scale(-1,1);}
          c.drawImage(PP.AQUA?PP.AQUA.paint(id,cv.width,cv.height):sprite(id),0,0,cv.width,cv.height);
          if(PP.AQUA&&(id==='medaka'||id==='goldfish'))swimmers.push({id,i,c,cv});
        }else{c.font='32px serif';c.fillText('鱼',66,54);}
        b.appendChild(cv);pond.appendChild(b);
      }
    };
    // 懒绘制。关闭鱼缸后浏览图鉴没有逐帧脚本，动效随页面暂停。
    book.addEventListener('toggle',()=>{
      if(book.open&&e===E()&&!pond.childElementCount)rows();
      if(!book.open)samples.clear();else reveal();
      swim();
    });
    pond.addEventListener('click',ev=>{
      const b=ev.target.closest('[data-swim]');
      if(!b||!book.isConnected||e!==E())return;
      ev.stopPropagation();
      selected=+b.dataset.swim;
      if(!e.tank[selected])return;
      const [name,size,place]=describe(selected);
      record=e.tankOrigins?.[selected];
      for(const other of pond.querySelectorAll('button'))other.setAttribute('aria-pressed',String(other===b));
      hint.textContent=name+size+(place?' · '+place:' · 来处不详，继续留养');
      submit.hidden=!place;reveal(true);
    });
    submit.addEventListener('click',ev=>{
      ev.stopPropagation();
      if(!record||selected<0||ev.detail>1||!book.isConnected||e!==E()||submit.hidden)return;
      const [name,,place]=describe(selected);
      const result=PP.BIOME?.releaseKeeper(selected,record);
      if(result===true){
        rows();swim();hint.textContent=name+'游回了'+place+'。';
        book.querySelector('summary').focus({preventScroll:true});
      }else hint.textContent=result||'暂时不能送回，先留在缸里。';
      reveal(true);
    });
  }
  // 鱼类页只铺开当前一幅。水域来自实钓记录，旧钓位仍保留在记录里。
  const targetWater=(f,r)=>r?.water&&lives(f,r.water)?r.water:
    Object.keys(WATERS).find(k=>lives(f,k))||'river';
  // 钓起弹窗写当次收获，这里记下的是每一种鱼在水里的样子。
  // 翻图鉴不会再发一次食材，也不把旧记录说成刚放回池里的鱼。
  const observations={
    crucian:'它掉了个头。褐灰的背往下一沉，鳞上闪过一线银白。',
    minnow:'浅处忽地亮了一下。等水纹散开，能数出一小群。',
    bitterling:'鳃畔泛着一点粉，身侧的细纹一直延到尾根。',
    loach:'淤泥间留下一道细细的弯，末端还冒着气泡。',
    crayfish:'两只钳子各朝一边。稍有动静，尾巴一收便退进草间。',
    medaka:'迎着光，只看见一双眼。转过身，才看清薄薄的鳍。',
    boot:'水从靴筒淌净了，鞋尖还在滴答。',
    carp:'慢慢摆着尾巴，嘴边的须擦过了水底。',
    grass:'缺了一角的嫩叶打着转，有条长影从底下游过去。',
    yellowcat:'天快黑时，先在石头边见到几根长须。',
    mandarin:'树影一晃，鱼背上的花斑也跟着晃。',
    goldfish:'尾鳍扇开，合拢，浮萍间露出一小团橘红。',
    puffer:'团成球以后，还在认真地扇着两侧的小鳍。',
    catfish:'须梢扫过泥沙，身后腾起一层薄雾。',
    trout:'它转向亮处，侧腹那道淡红便深了一点。',
    glowfish:'岸上还没见到萤火，水草间已经亮了起来。',
    koi:'看水里的云看久了，忽然有一团朱红从云下游过。',
    icefish:'停下来就快认不出了，只有黑眼珠还在动。',
    sakura:'顺流漂下来的粉色花瓣里，有一片正往上游。',
    bottle:'瓶里的信卷得紧紧的，最外一圈沾了点潮气。',
    goldcarp:'日头落下去，水面最后一点金光还没停。',
    mooneel:'水下拖着一道细长的月光，过了石坎，才缓缓弯过来。',
    goby:'胸鳍在石面上一撑，倏地钻进了缝里。',
    reef:'珊瑚枝间露出一截黄尾。绕过去看，又只剩下蓝纹。',
    mackerel:'转身一闪，背上有一排潮水似的青纹。',
    snapper:'背鳍像一把小扇，鳞间闪着细碎的蓝点。',
    char:'冰下浮起一线橘红，白点一颗颗像雪。',
    silvercod:'腹鳍在冰孔下慢慢地摆，像两片薄云。',
    caver:'洞里黑得看不见手，它却贴着石壁拐了个弯。',
    darter:'水面落了一只小虫。涟漪往外跑，彩纹往里游。'
  };
  function entry(f,r){
    const known=!!r?.n,preferred=known&&BAIT[PREF[f.id]?.[0]],where=known&&lastWater(f,r);
    const name=known?f.name:'还没遇见';
    const label=RARE[f.rare];
    const line=known?r.n+' 次 · 最长 '+r.best+' 厘米'+where:f.tip;
    const hint=known?(preferred?'偏爱'+preferred.name+' · ':'')+f.tip:'';
    const extra=foodCatch(f)?' · 鲜鱼一份':f.id==='minnow'?' · 活麦穗鱼一尾':'';
    const reward=known?((f.release||f.eff==='puff'?'放流 · ':'')+
      fmtEff[f.eff](f).replace(/^钓获奖励 /,'')+extra):'';
    return {name,label,line,hint,reward,known,kind:targetWater(f,r)};
  }
  function html() {
    const d=D(),got=FISH.filter(f=>d[f.id]?.n).length;
    const light=({dawn:'清晨',day:'白天',dusk:'傍晚',night:'夜里'})[phase()];
    const now=(({spring:'春',summer:'夏',autumn:'秋',winter:'冬'})[season()]||'')+' · '+light+(raining()?' · 有雨':'');
    const fortune=lucky()?'　好运还剩 '+Math.ceil((E().luckUntil-Date.now())/60000)+' 分钟':'';
    const mark=(n,v)=>'<button type="button" class="fd-flip" data-page="'+n+'" aria-label="'+v+'">'+
      '<svg width="16" height="24" viewBox="0 0 16 24" aria-hidden="true"><path d="'+(n>0?'M4 4L12 12L4 20':'M12 4L4 12L12 20')+'" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="1.7"/></svg></button>';
    // 每条记录的地点、线索仍随图签可访问，未知的种类不在提示和读屏名里泄露。
    const pages=FISH.map((f,i)=>{
      const info=entry(f,d[f.id]),number=String(i+1).padStart(2,'0');
      const title=[number,info.label,info.name,info.line,info.hint,info.reward].filter(Boolean).join('，');
      return '<button type="button" class="fd'+(info.known?'':' unk')+'" role="option" tabindex="-1" '+
        'aria-selected="false" aria-label="'+title+'"><i>'+number+'</i>'+
        '<canvas data-fish="'+f.id+'" data-unk="'+(info.known?'':1)+'" width="200" height="110" aria-hidden="true"></canvas></button>';
    }).join('');
    return '<div class="fd-book"><header class="fd-heading"><h3>钓鱼图鉴 <small>'+got+' / '+FISH.length+'</small></h3>'+
      '<span>'+now+fortune+'</span></header>'+tankBook()+
      '<section class="fishdex"><div class="fd-look">'+
      '<canvas class="fd-portrait" width="384" height="269" aria-hidden="true"></canvas>'+
      '<div class="fd-record" aria-live="polite" aria-atomic="true"><h4><b></b><i></i></h4>'+
      '<p class="fd-line"></p><p class="fd-like"></p><p class="fd-reward"></p><p class="fd-story"></p></div></div>'+
      '<div class="fd-nav">'+mark(-1,'上一页')+'<div class="fd-reel" role="listbox" aria-orientation="horizontal" aria-label="浏览垂钓记录">'+
      pages+'</div>'+mark(1,'下一页')+'</div></section>'+
      '<p class="fd-method">展开世界，对准水面或浮冰按 <kbd>L</kbd> 选饵。浮漂沉下，再按 <kbd>E</kbd> 收竿。</p></div>';
  }
  function bind(root){
    const book=root.querySelector('.fd-book');
    if(!book||book._bound)return;
    book._bound=true;
    bindTank(book);
    const list=book.querySelector('.fd-reel'),tiles=[...list.querySelectorAll('.fd')];
    for(const cv of list.querySelectorAll('canvas[data-fish]')){
      const ctx=cv.getContext('2d'),dark=!!cv.dataset.unk;
      const ink=PP.AQUA?.paint(cv.dataset.fish,cv.width,cv.height,{dark})||sprite(cv.dataset.fish,dark);
      ctx.imageSmoothingEnabled=!!PP.AQUA;
      ctx.drawImage(ink,0,0,cv.width,cv.height);
    }
    const owner=G.save,d=D(),portrait=book.querySelector('.fd-portrait'),pen=portrait.getContext('2d');
    const tank=book.querySelector('.fd-tank');
    let selected=-1,sheet,clock=0,started=0;
    const show=(query,s)=>{
      const el=book.querySelector(query);el.hidden=!s;el.textContent=s||'';
    };
    // 不为未点选的 29 个缩略图排动画。离开页签、切档或合拢行囊时随节点停止。
    function paint(){
      clearTimeout(clock);
      if(owner!==G.save)return;
      const live=motion()&&book.isConnected&&!sheet.dark&&!['boot','bottle'].includes(sheet.id);
      if(!document.hidden)catchInk(pen,sheet,performance.now()-started,portrait.width,portrait.height);
      if(live&&!tank?.open)clock=setTimeout(paint,document.hidden?749:144);
    }
    function choose(i,focus=false){
      if(i<0||i>=tiles.length||owner!==G.save)return;
      if(i!==selected){
        if(selected>=0){tiles[selected].setAttribute('aria-selected','false');tiles[selected].tabIndex=-1;}
        selected=i;
        const tile=tiles[i],f=FISH[i],a=entry(f,d[f.id]);
        list.parentElement.dataset.progress=(i+1)+' / '+tiles.length;
        tile.setAttribute('aria-selected','true');tile.tabIndex=0;
        show('.fd-record b',a.name);show('.fd-record i',a.label);
        show('.fd-line',a.line);show('.fd-like',a.hint);show('.fd-reward',a.reward);
        show('.fd-story',a.known?observations[f.id]:'');
        sheet={id:f.id,kind:a.kind,dark:!a.known};started=performance.now();paint();
        if(tile.offsetLeft<list.scrollLeft||tile.offsetLeft+tile.offsetWidth>list.scrollLeft+list.clientWidth)
          list.scrollLeft=tile.offsetLeft-(list.clientWidth-tile.offsetWidth)*.5;
      }
      if(focus)tiles[i].focus({preventScroll:true});
    }
    const step=v=>choose((selected+v+tiles.length)%tiles.length,true);
    list.addEventListener('keydown',ev=>{
      if(ev.altKey||ev.ctrlKey||ev.metaKey||ev.isComposing)return;
      if(ev.key==='ArrowRight'||ev.key==='ArrowLeft')step(ev.key==='ArrowRight'?1:-1);
      else if(ev.key==='Home'||ev.key==='End')choose(ev.key==='Home'?0:tiles.length-1,true);
      else return;
      ev.stopPropagation();ev.preventDefault();
    });
    book.querySelector('.fd-nav').addEventListener('click',ev=>{
      const btn=ev.target.closest('button');if(!btn)return;
      ev.stopPropagation();
      if(btn.dataset.page)step(Number(btn.dataset.page));
      else choose(tiles.indexOf(btn),true);
    });
    list.addEventListener('wheel',ev=>{
      if(!ev.deltaY||ev.ctrlKey||ev.metaKey||Math.abs(ev.deltaX)>Math.abs(ev.deltaY))return;
      const old=list.scrollLeft;list.scrollLeft+=Math.sign(ev.deltaY)*tiles[0].offsetWidth;
      if(list.scrollLeft!==old){ev.preventDefault();ev.stopPropagation();}
    },{passive:false});
    tank?.addEventListener('toggle',paint);
    choose(Math.max(0,FISH.findIndex(f=>d[f.id]?.n)));
  }
  const readingDesk=()=>!!(cardEl?.isConnected&&cardEl.dataset?.desk);
  PP.FISHDEX = { catchInk,catchMark,readingDesk,FISH, BY, BAIT, PREF, BITE, rollBait, available, individual, caught, html, bind, sprite, lucky, phase, pool, lives, active, WATERS };
})();
