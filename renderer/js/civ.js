// 城堡家政。水、柴和菜地由生态时钟推进，伙伴自己觅食不会动玩家准备的行李。
(function () {
  const PP = (window.PP = window.PP || {});
  const E = () => PP.econ.E(), G = () => PP.G;
  /* 知识：在哪儿学（风景的 id），学会了能干什么 */
  const KNOW = {
    smoke: { name: '烟熏', where: ['forest'], how: '在温带森林看见猎人的小木屋里挂着熏肉', does: '工坊里能把鲜鱼熏成熏鱼，放入常温储架' },
    drying: { name: '晒鱼干', where: ['sea', 'beach'], how: '在海边看见渔家把鱼剖开晾在竹架上', does: '晴天能把鲜鱼晒成鱼干' },
    salt: { name: '晒盐和腌制', where: ['beach'], how: '在海岸看见盐田里一格格的白盐', does: '从海边远行带回盐，能做咸鱼和腌菜' },
    ferment: { name: '发酵', where: ['jungle', 'lake'], how: '雨林里的人把菜叶埋进坛子里，几天后酸香扑鼻', does: '能把卷心菜做成能放很久的酸菜' },
    mill: { name: '石磨', where: ['mountain'], how: '高山村子里的水磨坊把谷子磨成面', does: '玉米能磨成面粉，再烤成饼' },
    pottery: { name: '陶罐', where: ['cave', 'desert'], how: '洞穴里的老陶窑、沙漠集市上一排排陶罐', does: '新入库的食物用陶罐收好，冷藏期加长一半' },
    icehouse: { name: '冰窖', where: ['snow', 'antarctic'], how: '冰原上的人冬天切冰块，埋在地窖里用到夏天', does: '冬天存冰，冰充足时新入库的冷藏期加倍' },
    rotation: { name: '轮作', where: ['meadow', 'farm', 'garden'], how: '草原上的农人今年种这个、明年换那个', does: '一块地换着种不同的菜，收成多两成' },
    grafting: { name: '果树嫁接', where: ['orchard'], how: '花蜜果园的老枝上长出了新品种', does: '采摘当季水果时，每棵树多收一颗' },
    herding: { name: '羊毛梳理', where: ['pasture'], how: '向阳牧场的谷仓里挂着宽齿梳和细齿梳', does: '梳理绵羊的换季浮毛时，能多留下一束完整羊毛' },
    coffee:{name:'叶脉拉花',where:['coffee'],how:'在云雾咖啡园的品鉴屋学会控制奶流的粗细和摆动',does:'咖啡角可以在拿铁和卡布奇诺上画出多层蕨叶'},
    compost: { name: '堆肥养地', where: ['farm', 'forest'], how: '在风车磨坊学习怎样把落叶和菜渣制成黑土', does: '在四季菜园西南角翻堆肥，把种薄了的菜地养回来' },
    cistern: { name: '集雨水窖', where: ['savanna', 'desert'], how: '干旱的地方家家都有大水窖接雨', does: '水窖从 400 升扩到 1500 升' },
    drip: { name: '滴灌', where: ['desert'], how: '沙漠里的人用竹管一滴一滴地浇', does: '浇一次地只用 1.5 升水（原来 5 升）' },
    stocking: { name: '放养鱼苗', where: ['lake'], how: '湖泊湿地的渔人春天往湖里撒鱼苗', does: '池里的鱼长回来快一倍' },
    almanac: { name: '节气', where: ['academy'], how: '魔法学院的书里写着二十四节气什么时候种什么', does: '顺着季节种菜，收成多一成半' },
    logshroom: { name: '段木种菇', where: ['undergrove'], how: '地底森林的倒木上长满了蘑菇', does: '岛上的倒木每周能收一次蘑菇' },
  };

  // 游戏里的冷藏周期（天），跨品种按份记录。鲜鱼、蔬果和菜肴不共用一个保鲜钟。
  const FOOD={
    fish_fresh:1, freshmilk:2, pear:5, peach:3, carrot:10, berry:2, corn:5, tomato:5, cabbage:6,
    pumpkin:12, melon:5, apple:9, henegg:7, mushroom:2, flatbread:3, cake:2, treefruit:7,
    potato:12, radish:5, pea:4, eggplant:4, pepper:5, onion:12, blueberry:3, grape:4,
    d_milkbread:3, d_fruitcup:1, d_grilledfish:2, d_fishsoup:1, d_melonslush:1,
    d_grapejuice:1,d_lavendertea:1
  };
  const ADD_ITEMS = {
    fish_fresh: { kind:'material', name:'鲜鱼', icon:'fish', desc:'可做烤鱼、奶白鱼汤、饭团，也能去工坊熏、晒、腌' },
    smoked_fish: { kind: 'snack', name: '熏鱼', icon: 'fish', hunger: 40, desc: '柴火熏过的鱼，自带木香' },
    dried_fish: { kind: 'snack', name: '鱼干', icon: 'fish', hunger: 30, desc: '晴天晒干的鱼，带着海风的咸香' },
    salted_fish: { kind: 'snack', name: '咸鱼', icon: 'fish', hunger: 40, desc: '海盐腌出的咸香' },
    salt: { kind: 'crop', name: '盐', icon: 'drop', desc: '从海边带回来的盐，腌东西用（岛上不产盐）' },
    pickle: { kind: 'snack', name: '酸菜', icon: 'leaf', hunger: 25, desc: '坛子里发酵的卷心菜，放一冬都不坏' },
    flour: { kind: 'crop', name: '玉米面', icon: 'corn', desc: '石磨磨的玉米面，能烤饼、揉面团' },
    flatbread: { kind: 'snack', name: '玉米饼', icon: 'bread', hunger: 45, desc: '玉米面烤的饼，顶饱' },
  };
  const DEP = { carrot: 0.12, berry: 0.1, corn: 0.22, tomato: 0.15, cabbage: 0.18, pumpkin: 0.2, melon: 0.25, sunflower: 0.18, tulip: 0.08 }; // 每种菜收一茬，把地力吃掉多少
  const FAMILY = { carrot: 'root', berry: 'berry', corn: 'grain', tomato: 'night', cabbage: 'leaf', pumpkin: 'gourd', melon: 'gourd', sunflower: 'flower', tulip:'flower',potato:'night',radish:'root',pea:'bean',eggplant:'night',pepper:'night',onion:'bulb',wheat:'grain',rice:'grain',blueberry:'berry',grape:'vine',lavender:'flower',rose:'flower',tea:'leaf' };
  const SEASONAL = { spring: ['carrot', 'cabbage', 'berry', 'tulip'], summer: ['tomato', 'corn', 'melon', 'sunflower'], autumn: ['pumpkin', 'cabbage', 'carrot'], winter: ['cabbage'] };
  const PLACE = { forest: '温带森林', jungle: '热带雨林', beach: '海岸', sea: '珊瑚礁', lake: '湖泊湿地', mountain: '高山', cave: '洞穴', desert: '沙漠', snow: '北极冰原', antarctic: '南极', meadow: '温带草原', savanna: '稀树草原', farm: '风车农场', garden:'四季菜园', orchard:'花蜜果园', pasture:'向阳牧场', coffee:'云雾咖啡园', academy: '魔法学院', undergrove:'地底森林',brook:'溪湾钓场',metro:'澄湾市' };

  Object.assign(PP.econ.ITEMS,ADD_ITEMS);
  function st(){
    const s=E().civ ||= {};
    s.know ||= {};s.seen ||= {};s.soil ||= {};s.last ||= {};
    s.ice ??= 0;s.water ??= 300;
    s.made ||= [];s.ate ||= [];s.buy ||= [];
    return s;
  }
  const has=k=>!!st().know[k];
  const note=m=>PP.ECO?.note?.(m);
  function learn(k){
    if(!Object.hasOwn(KNOW,k)||has(k))return false;
    const K=KNOW[k];st().know[k]=Date.now();
    note('学会了「'+K.name+'」。'+K.how+'。'+K.does);
    PP.ui?.toast('学会了「'+K.name+'」 · '+K.does,4);
    PP.save?.soon();return true;
  }
  const residents=()=>PP.econ.mine().filter(p=>!p.d.trip);
  const cap=()=>has('cistern')?1500:400;
  const DAY=86400000;
  const shelf=id=>FOOD[id] || (PP.econ.ITEMS[id]?.kind==='dish'?2:0);
  const validStamp=pair=>Array.isArray(pair) && Number.isSafeInteger(pair[0]) && Number.isSafeInteger(pair[1]) && pair[0]<=pair[1];
  function stamp(id){
    const at=Math.floor(Date.now()/60000)*60000,s=st();
    const span=shelf(id)*(s.know.pottery?1.5:1)*(s.know.icehouse&&s.ice>=5?2:1);
    return [at,at+Math.round(span*DAY)];
  }
  // 只在物资进出时写批次。背包是唯一数量来源，批次只记录进货与移入冻藏的时间。
  function changeStock(id,before,n,chill){
    if(!shelf(id))return;
    const stock=st().batches ||= {};
    if(before+n===0){delete stock[id];return;}
    let lots=stock[id] ||= [];
    if(!before)lots=stock[id]=[];
    const stamped=lots.reduce((q,row)=>q+row[2],0);
    if(stamped!==before){
      lots=stock[id]=before?[[...stamp(id),before]]:[];
    }
    if(n>0){
      const [start,end]=validStamp(chill)?chill:stamp(id);
      const found=lots.find(o=>o[0]===start&&o[1]===end);
      if(found)found[2]+=n;
      else lots.push([start,end,n]);
      lots.sort((a,b)=>a[1]-b[1]);
      // 很久前的冻存品已无时间差。大批量采收也只保留 32 批。
      while(lots.length>32){
        const row=lots.shift();row[2]+=lots[0][2];lots[0]=row;
      }
      return;
    }
    // 野餐篮有自己的食物日期，吃掉它不会让背包里另一批食物变新。
    let i=validStamp(chill)?lots.findIndex(o=>o[0]===chill[0]&&o[1]===chill[1]):-1;
    let left=-n;
    while(left>0 && lots.length){
      if(i<0)i=0;
      const q=Math.min(left,lots[i][2]);
      lots[i][2]-=q;left-=q;
      if(!lots[i][2])lots.splice(i,1);
      i=0;
    }
  }
  function batch(id){
    return shelf(id)&&PP.econ.has(id)?st().batches?.[id]?.[0]?.slice(0,2)||stamp(id):undefined;
  }
  function storage(id){
    if(!shelf(id)||!PP.econ.has(id))return null;
    const n=PP.econ.count(id), lots=st().batches?.[id]||[[...stamp(id),n]];
    const now=Date.now(), result={fresh:0,soon:0,frozen:0,next:null};
    for(const [start,end,q] of lots){
      if(now>=end)result.frozen+=q;
      else{
        if(end-now<=(end-start)/4)result.soon+=q;
        else result.fresh+=q;
        result.next ??= end;
      }
    }
    return result;
  }
  // 七天账本按本地日历分格。翻日历、空档与夏令时都不会让旧数字一直停留。
  const today=()=>{const d=new Date();return Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/DAY;};
  function tally(kind,n){
    if(!['made','ate','buy'].includes(kind)||!Number.isFinite(n)||n<=0)return;
    const s=st(),d=today(),log=s[kind]=s[kind].filter(([k])=>k>d-7&&k<=d);
    const current=log.find(([k])=>k===d);
    if(current)current[1]+=n;else log.push([d,n]);
  }
  const served=id=>tally('ate',1);
  function sum7(k){
    const d=today();return st()[k].reduce((a,[day,n])=>day>d-7&&day<=d?a+n:a,0);
  }

  function day(dt,T,rain,snow,m,live,mm){
    if(!Number.isFinite(dt)||dt<=0||!Number.isFinite(T))return;
    const s=st(),e=E(),n=residents().length;
    // 饮水和做饭用水统一按居住日计量，liveTick 不再另扣一遍。
    const rainMM=mm??(snow?4:rain?10:0);
    s.water=Math.max(0,Math.min(cap(),s.water+rainMM*40*.8*dt-n*2*dt-(T>25?s.water*.005*dt:0)));
    const f=e.fort;
    if(f && Number.isFinite(f.fuel) && T<12)f.fuel=Math.max(0,f.fuel-(12-T)*.5*dt);
    if(has('icehouse')){
      if(T<-2)s.ice=Math.min(100,s.ice+8*dt);
      if(T>10)s.ice=Math.max(0,s.ice-(T-10)*.25*dt);
    }
    for(let i=0;i<6;i++)if(!e.farm[i] && soil(i)<1)s.soil[i]=Math.min(1,soil(i)+.008*dt);
    // 段木出菇只在场景里存下成熟状态，不往长期离线的背包里囤几千份鲜货。
    if(has('logshroom') && PP.ECO){
      const dead=(PP.ECO.st().grove||[]).filter(g=>g.dead).length;
      if(dead && !s.mushrooms){
        s.fungi=Math.min(7,(s.fungi||0)+dt);
        if(s.fungi>=7){s.mushrooms=Math.min(6,dead);note('段木上长出一簇蘑菇，回城堡可以收了。');}
      }
    }
  }
  function pickMushrooms(){
    const s=st(),q=s.mushrooms;
    if(!q||!PP.econ.give('mushroom',q))return false;
    s.mushrooms=0;s.fungi=0;tally('made',q);
    PP.econ.act('work','mushroom');
    PP.save?.soon();return true;
  }
  // 每位伙伴都能就近找食物和水。不调用交互动作，不抢走镜头、玩家库存或野餐。
  function selfCare(p){
    const result={food:false,water:false};
    if(!p?.n || p.d.wild || p.d.trip)return result;
    if(p.n.hunger<35){p.n.hunger=78;result.food=true;}
    if(p.n.thirst<35){p.n.thirst=84;result.water=true;}
    return result;
  }
  function liveTick(){
    if(!PP.started||!G().save)return;
    for(const p of residents()){
      if(!p.n||p.held||['eat','drink','fed'].includes(p.action))continue;
      selfCare(p);
    }
    // 只有真实停留才可旁观学习。翻目的地预览或切回桌面后残留的 dest 不参与。
    const s=st(),v=G().isle?PP.isle?.dest?.():null;
    if(!v || !PP.DEST?.LIST.includes(v)){delete s.study;return;}
    if(!s.study||s.study.place!==v)s.study={place:v,minutes:0};
    if(++s.study.minutes>=3){
      s.study.minutes=0;
      for(const [k,K] of Object.entries(KNOW))if(K.where.includes(v)&&learn(k))break;
    }
  }
  function onTrip(p,t,rew){
    rew.extra ||= [];
    const preferred=PP.DEST?.B[t.to]?.know;
    for(const k of new Set([preferred,...Object.keys(KNOW)])){
      if(KNOW[k]?.where.includes(t.to)&&learn(k)){
        rew.extra.push('学会了「'+KNOW[k].name+'」');break;
      }
    }
    if(['beach','sea'].includes(t.to)&&PP.econ.give('salt',2))rew.extra.push('盐 × 2');
  }
  /* 菜地：地力、轮作、节气 → 收成倍数 */
  function soil(i) { const v = st().soil[i]; return v == null ? 1 : v; }
  function yieldK(i, crop) { const s = st(), k = 0.45 + 0.55 * soil(i), rot = has('rotation') && s.last[i] && FAMILY[s.last[i]] !== FAMILY[crop] ? 1.2 : 1, se = PP.ECO ? PP.ECO.seasonOf(new Date().getMonth()) : 'summer', alm = has('almanac') && ((SEASONAL[se] || []).includes(crop)||PP.LIFE?.PL[crop]?.sea?.includes(se)) ? 1.15 : 1; return k * rot * alm; }
  function onHarvest(i, crop, n) { const s = st(); s.soil[i] = Math.max(0.1, soil(i) - (DEP[crop] || 0.15)); s.last[i] = crop; tally('made', n); }
  function waterCost() { return has('drip') ? 1.5 : 5; }
  function useWater(L) { const s = st(); if (!Number.isFinite(L)||L<=0||s.water < L) return false; s.water -= L; return true; }
  function compost() { const s = st(); for (let i = 0; i < 6; i++) s.soil[i] = Math.min(1.15, soil(i) + 0.35); note('翻好堆肥，给每块菜地补了些黑土'); }
  function prune() { const eco = PP.ECO && PP.ECO.st(), G2 = (eco && eco.grove) || [], big = G2.filter((g) => g.on && g.age > 6); if (!big.length) return 0; const g = big[Math.floor(Math.random() * big.length)]; g.age = Math.max(4, g.age - 0.4); const n = Math.round(4 + big.length * 0.6); const f = E().fort; if (f) f.fuel = Math.min(100, f.fuel + n); return n; }

  function selfRate(){
    const made=sum7('made'), ate=sum7('ate'), buy=sum7('buy');
    return {made,ate,buy,rate:made/(made+buy||1)};
  }
  const esc=t=>String(t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  function html(drawing=''){
    const s=st(),e=E(),R=residents(),sr=selfRate(),fuel=Math.floor(e.fort?.fuel||0);
    const bar=(n,max)=>'<meter value="'+n+'" max="'+max+'"></meter>';
    const stock=Object.keys(e.bag).map(id=>[id,storage(id)]).filter(([,q])=>q);
    const frozen=stock.reduce((n,[,q])=>n+q.frozen,0),soon=stock.reduce((n,[,q])=>n+q.soon,0);
    return '<div class="ex-larder">'+drawing+'<div><div class="ex-summary"><b>城堡冰窖</b><span>冷藏 '+stock.reduce((n,[,q])=>n+q.fresh+q.soon,0)+' 份 · 冻存 '+frozen+' 份</span></div>'+
      '<p class="muted">上层冷藏，剩四分之一时间时提醒你。到期自动转入下层冻存，料理和分享时就能解冻。先用最早到期的一批。</p>'+
      '<div class="row">'+(soon?'<button data-stock="soon">先用这 '+soon+' 份</button>':'')+
      '<button data-stock="chilled">查看冷藏</button><button data-stock="frozen">查看冻存</button>'+
      (s.mushrooms?'<button data-fungi="1">收段木菇 × '+s.mushrooms+'</button>':'')+'</div></div></div>'+
      '<div class="ex-summary"><b>家里的这一周</b><small>'+R.length+' 位在家 · 田地与鱼获 '+Math.round(sr.made)+' 份 · 分享食物 '+sr.ate+' 份 · 采购 '+sr.buy+' 件</small></div>'+
      '<div class="ex-supplies"><span>屋顶集雨 '+bar(s.water,cap())+Math.floor(s.water)+' / '+cap()+' 升</span>'+
      '<span>柴火 '+bar(fuel,100)+fuel+' 捆</span>'+
      (has('icehouse')?'<span>冰块 '+bar(s.ice,100)+Math.floor(s.ice)+' 份</span>':'')+'</div>'+
      '<div class="ex-summary"><b>四季菜园</b><button data-way="garden">去看菜畦</button></div>'+
      '<div class="ex-supplies">'+e.farm.map((p,i)=>'<span>'+ (i+1)+' 号 · '+(p?esc(PP.econ.ITEMS[p.crop]?.name||'菜苗'):'休耕')+' '+bar(soil(i),1.15)+Math.round(soil(i)*100)+'%</span>').join('')+'</div>'+
      '<p class="muted">空畦能慢慢恢复地力。每次浇水用 '+waterCost()+' 升，换个品种轮作或翻堆肥也能改善收成。</p>'+
      '<div class="ex-summary"><b>各地技艺</b><small>在地标观察、停留或让伙伴带回见闻</small></div>'+
      '<div class="ex-lessons">'+Object.entries(KNOW).map(([k,K])=>'<article><b>'+(s.know[k]?'✓ ':'')+K.name+'</b><small>'+esc(K.does)+'</small>'+
      '<div class="row">'+K.where.map(id=>'<button data-way="'+id+'" data-target="learn">'+esc(PLACE[id])+'</button>').join('')+'</div></article>').join('')+'</div>';
  }
  setInterval(liveTick,60000);
  PP.CIV={PLACE,KNOW,FOOD,st,has,learn,day,onTrip,yieldK,onHarvest,waterCost,useWater,compost,prune,soil,
    selfRate,tally,html,residents,selfCare,liveTick,served,batch,changeStock,storage,pickMushrooms};
})();
