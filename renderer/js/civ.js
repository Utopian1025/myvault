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
    pottery: { name: '陶罐', where: ['desert'], how: '在沙海陶房看泥坯进窑，在罐口抹上釉', does: '新入库的食物用陶罐收好，冷藏期加长一半' },
    icehouse: { name: '冰窖', where: ['snow', 'antarctic'], how: '冰原上的人冬天切冰块，埋在地窖里用到夏天', does: '冬天存冰，冰充足时新入库的冷藏期加倍' },
    rotation: { name: '轮作', where: ['farm', 'garden'], how: '在风车农场和四季菜园看农人换茬养土', does: '一块地换着种不同的菜，收成多两成' },
    grafting: { name: '果树嫁接', where: ['orchard'], how: '花蜜果园的老枝上长出了新品种', does: '采摘当季水果时，每棵树多收一颗' },
    herding: { name: '羊毛梳理', where: ['pasture'], how: '向阳牧场的谷仓里挂着宽齿梳和细齿梳', does: '梳理绵羊的换季浮毛时，能多留下一束完整羊毛' },
    coffee:{name:'叶脉拉花',where:['coffee'],how:'在云雾咖啡园的品鉴屋学会控制奶流的粗细和摆动',does:'咖啡角可以在拿铁和卡布奇诺上画出多层蕨叶'},
    compost: { name: '堆肥养地', where: ['farm', 'forest'], how: '在风车磨坊学习怎样把落叶和菜渣制成黑土', does: '在四季菜园西南角翻堆肥，把种薄了的菜地养回来' },
    cistern: { name: '集雨水窖', where: ['savanna', 'desert'], how: '干旱的地方家家都有大水窖接雨', does: '水窖从 400 升扩到 1500 升' },
    drip: { name: '滴灌', where: ['desert'], how: '沙漠里的人用竹管一滴一滴地浇', does: '浇一次地只用 1.5 升水（原来 5 升）' },
    stocking: { name: '放养鱼苗', where: ['lake'], how: '湖泊湿地的渔人春天往湖里撒鱼苗', does: '池里的鱼长回来快一倍' },
    almanac: { name: '节气', where: ['academy'], how: '魔法学院的书里写着二十四节气什么时候种什么', does: '顺着季节种菜，收成多一成半' },
    logshroom: { name: '段木种菇', where: ['undergrove'], how: '在雨冠林的风倒木上看菌丝从一段潮木传到另一段', does: '岛上的倒木每周能收一次蘑菇' },
  };

  // 游戏里的冷藏周期（天），跨品种按份记录。鲜鱼、蔬果和菜肴不共用一个保鲜钟。
  const FOOD={
    fish_fresh:1, applejuice:1, freshmilk:2, pear:5, peach:3, carrot:10, berry:2, corn:5, tomato:5, cabbage:6,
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
  const PLACE = { forest: '温带森林', jungle: '热带雨林', beach: '海岸', sea: '珊瑚礁', lake: '湖泊湿地', mountain: '高山', cave: '星潮窟', desert: '沙漠', snow: '北极冰原', antarctic: '南极', meadow: '谷口梯野', savanna: '稀树草原', farm: '风车农场', garden:'四季菜园', orchard:'花蜜果园', pasture:'向阳牧场', coffee:'云雾咖啡园', academy: '魔法学院', undergrove:'雨冠林 · 风倒木',brook:'溪湾钓场',metro:'维洛拉港' };

  Object.assign(PP.econ.ITEMS,ADD_ITEMS);
  function st(){
    const s=E().civ ||= {};
    s.know ||= {};s.seen ||= {};s.soil ||= {};s.last ||= {};
    s.ice ??= 0;s.water ??= 300;
    s.reserve ??= 6;s.drunk ??= 0;
    s.made ||= [];s.ate ||= [];s.buy ||= [];
    return s;
  }
  const has=k=>!!st().know[k];
  const note=m=>PP.ECO?.note?.(m);
  function learn(k){
    if(!Object.hasOwn(KNOW,k)||has(k))return false;
    PP.worldTime?.flush?.();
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
  const worldNow=()=>Math.max(Date.now(),G().save?.econ?.eco?.last||0);
  function stamp(id,atTime=worldNow()){
    const at=Math.floor(atTime/60000)*60000,s=st();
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
    const now=worldNow(), result={fresh:0,soon:0,frozen:0,next:null};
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
  const today=()=>{const d=new Date(worldNow());return Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/DAY;};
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

  // 一畦按一平方米计，毫米降水与升等量。根层水量和肥力分开，采收后土仍然在。
  const ROOT=3.6, DOSE=1.2;
  const clamp=(n,max=1)=>Math.max(0,Math.min(max,n));
  const seasonAt=t=>PP.season?.(new Date(t))||'summer';
  function beds(s,e){
    // 旧田只记浇过几次。只在第一次建立水账时把这部分折成根层存量。
    if(!s.beds){
      s.beds=Array.from({length:6},(_,i)=>clamp((e.farm[i]?.water||0)*DOSE,ROOT));
      s.bedBudget={initial:s.beds.reduce((n,x)=>n+x,0),natural:0,irrigation:0,runoff:0,evaporation:0,uptake:0};
    }
    return s.beds;
  }
  function field(i){
    if(!Number.isInteger(i)||i<0||i>=6)return null;
    const s=st(),litres=s.beds?.[i]??clamp((E().farm[i]?.water||0)*DOSE,ROOT);
    return {litres,capacity:ROOT,moisture:litres/ROOT,wet:litres>=ROOT*.2,soil:s.soil[i]??1};
  }
  // 水分效应随根层含水量变化。一份水先润透表层，深层蓄水可以延缓晴天失水。
  const moistureEffect=x=>.6*clamp(x/DOSE)+.4*clamp(x/ROOT);
  function meanEffect(a,b){
    if(Math.abs(b-a)<1e-8)return moistureEffect((a+b)/2);
    // 线性增减到上下限后的积分，在任意时点拆段都得到相同的湿润时长。
    const area=(x,cap)=>x<=0?0:x>=cap?x-cap/2:x*x/(2*cap);
    const mean=cap=>(area(b,cap)-area(a,cap))/(b-a);
    return .6*mean(DOSE)+.4*mean(ROOT);
  }
  const duration=pl=>pl.duration||PP.econ.CROPS[pl.crop].min*60000;
  function rate(pl,T,season){
    const seasons=PP.LIFE?.PL[pl.crop]?.sea;
    const factor=seasons?(seasons.includes(season) ? .85 : 1.25):1;
    const thermal=T<1 ? .5 : T<8 ? .75 : T>36 ? .8 : 1;
    return thermal*duration(pl)/(PP.econ.CROPS[pl.crop].min*60000*factor);
  }
  // through 是这茬已经历的真实时间终点，bonus 是在不同天气下多长或少长的等效毫秒。
  function accrued(pl,from){
    if(pl.ripeAt)return 1;
    if(Number.isFinite(pl.through))return clamp((pl.through-pl.t0+pl.bonus)/duration(pl));
    const elapsed=Math.max(0,from-pl.t0);
    return clamp(elapsed/(duration(pl)*(1-Math.min(3,pl.water||0)*.1)));
  }
  // 覆盖只减缓地表蒸发。根部吸水、降雨和水窖扣量不受影响，收获后随该茬清空。
  const evaporation=(T,pl)=>Math.max(.25,1.2+.075*(T-15))*
    (pl?.cover==='fieldMulch'||pl?.cover==='coffeeHusk' ? .62 : 1);
  const rootUse=.8;
  function growthCurve(pl,T,season,water,net){
    const speed=rate(pl,T,season)/duration(pl);
    const effect=t=>meanEffect(water,water+net*t/DAY);
    const amount=t=>speed*t*(1+3/7*effect(t));
    function until(remaining){
      let lo=0,hi=remaining/speed;
      if(remaining<=0)return 0;
      if((water<=0&&net<=0)||(water>=ROOT&&net>=0)||!net)return hi/(1+3/7*moistureEffect(water));
      // 单调分段二次曲线。以无水分加速的时长为上界，求到达成熟的同一时刻。
      while(hi-lo>1){
        const t=(lo+hi)/2;
        if(amount(t)<remaining)lo=t;
        else hi=t;
      }
      return hi;
    }
    return {speed,effect,amount,until};
  }
  function grow(i,pl,from,to,T,season,initial,net,mm){
    if(pl.ripeAt||to<=pl.t0||!PP.econ.CROPS[pl.crop])return;
    const start=Math.max(from,pl.t0,pl.through||0);
    if(start>=to)return;
    const before=accrued(pl,start),water=clamp(initial+net*(start-from)/DAY,ROOT);
    const curve=growthCurve(pl,T,season,water,net);
    let time=to-start;
    if(before+curve.amount(time)>=1-1e-12){
      // 只累计成熟前的用水，收成不能因为过几天才来采摘而改变。
      time=Math.min(time,curve.until(1-before));
      pl.ripeAt=start+time;
      pl.ripeSeason=season;
    }
    pl.through=start+time;
    pl.bonus=(pl.ripeAt?1:before+curve.amount(time))*duration(pl)-(pl.through-pl.t0);
    pl.hydrated=(pl.hydrated||0)+curve.speed*time*curve.effect(time);
    // 这茬熟了以后，新增的堆肥和学到的种植技艺留给下一茬。
    if(pl.ripeAt)pl.harvestK=yieldK(i,pl.crop,season)*(1+.5*pl.hydrated);
    pl.rainWater=(pl.rainWater||0)+Math.max(0,mm*time/DAY-Math.max(0,water+net*time/DAY-ROOT));
  }
  function plotState(i,pl){
    const bed=field(i), now=Date.now(), from=pl.through??Math.max(pl.t0,E().eco?.last||now);
    const weather=PP.env?.get?.()?.weather||{},T=weather.temp??18,season=seasonAt(now);
    const {kind}=weather,mm=PP.env?.rainMM?.(kind)||0;
    const liquid=/snow/.test(kind)?0:kind==='sleet'?mm*.5:mm;
    const growthRate=rate(pl,T,season)*(1+3/7*moistureEffect(bed.litres));
    const before=accrued(pl,from),elapsed=Math.max(0,now-from);
    const curve=growthCurve(pl,T,season,bed.litres,liquid-evaporation(T,pl)-rootUse);
    const k=clamp(before+curve.amount(elapsed));
    const left=k>=1?0:Math.max(1,Math.ceil(curve.until(1-before)-elapsed));
    const y=pl.harvestK??yieldK(i,pl.crop,pl.ripeSeason||season)*(1+.5*(pl.hydrated||0));
    return {...bed,k,crop:pl.crop,stage:k>=1?3:k>.55?2:k>.15?1:0,
      left,growthRate,yieldK:y,rainWater:pl.rainWater||0,
      water:pl.water||0,canWater:k<1&&(pl.water||0)<3&&bed.litres<ROOT-.01};
  }
  function irrigate(i){
    const s=st(),water=beds(s,E()),amount=waterCost();
    const retained=Math.min(DOSE,ROOT-water[i]);
    if(!(retained>0)||!takeWater(amount))return false;
    water[i]+=retained;
    s.bedBudget.irrigation+=amount;
    s.bedBudget.runoff+=amount-retained;
    return true;
  }
  function fields(s,e,dt,T,mm,slice){
    const water=beds(s,e),ledger=s.bedBudget;
    for(let i=0;i<6;i++){
      const pl=e.farm[i], root=pl ? rootUse : 0, evap=evaporation(T,pl);
      const net=mm-evap-root,available=water[i]+mm*dt;
      const losses=Math.min(available,(evap+root)*dt);
      if(pl&&slice)grow(i,pl,slice.from,slice.to,T,slice.season,water[i],net,mm);
      ledger.natural+=mm*dt;
      ledger.evaporation+=losses*evap/(evap+root);
      ledger.uptake+=losses*root/(evap+root);
      ledger.runoff+=Math.max(0,available-losses-ROOT);
      water[i]=clamp(available-losses,ROOT);
      if(!pl && (s.soil[i]??1)<1)s.soil[i]=Math.min(1,s.soil[i]+.008*dt);
    }
  }

  // t 只记录常规炉火，降温额外用柴走生态时刻。老档两只时钟常常相差数分钟甚至数天。
  // 柴架按炉膛容量折算，每束最多供 35 点。架上的储备包含尚未入炉的在途柴。
  // 从旧存档第一次切入时带三束干柴，以后只随树丛的落枝回补。
  const woodpile=()=>{
    const rack=E().fort?.rack;
    return Number.isFinite(rack)?Math.max(0,Math.min(105,rack)):105;
  };
  function feedFire(amount){
    if(!Number.isFinite(amount)||amount<=0)return 0;
    PP.worldTime?.flush();
    const f=E().fort;
    if(!f||!Number.isFinite(f.fuel))return 0;
    const stock=woodpile(),used=Math.min(amount,35,stock,100-f.fuel);
    if(used<.001)return 0;
    f.fuel+=used;f.rack=stock-used;
    return used;
  }
  function boiler(to){
    const f=E().fort||={fuel:70,t:to,egg:''};
    if(!Number.isFinite(f.fuel))f.fuel=70;
    if(!Number.isFinite(f.t))f.t=to;
    if(to>f.t){
      const elapsed=(to-f.t)/3600000;
      f.fuel=Math.max(0,f.fuel-elapsed*7.2);
      const dry=woodpile();
      if(dry<105){
        let mature=0;
        for(const g of E().eco?.grove||[])if(g?.on&&!g.dead&&g.age>6&&++mature===6)break;
        // 六棵成树一天约五束，寒潮额外耗柴，要出门拾枝或修剪。
        f.rack=Math.min(105,dry+elapsed*mature*1.22);
      }
      f.t=to;
    }
    return f;
  }
  function day(dt,T,rain,snow,m,live,mm,slice){
    if(!Number.isFinite(dt)||dt<=0||!Number.isFinite(T))return;
    const s=st(),e=E(),n=residents().length;
    // 饮水和做饭用水统一按居住日计量，liveTick 不再另扣一遍。
    const rainMM=mm??(snow?4:rain?10:0);
    const net=rainMM*40*.8-n*2, evap=T>25 ? .005 : 0;
    // dW/dt = 入水 - 日常用水 - 蒸发率 × 存量。短时多次结算与一次跨过同一时段一致。
    // 手饮已实际从水塔支取，抵扣等量居住日用水。按先抵扣、后日耗分段，离线推进保持同一个结果。
    const credit=n?Math.min(dt,s.drunk/(n*2)):0;
    const advance=(v,rate,t)=>clamp(v+(evap?(rate-evap*v)*(-Math.expm1(-evap*t))/evap:rate*t),cap());
    s.water=advance(advance(s.water,net+n*2,credit),net,dt-credit);
    s.drunk=Math.max(0,s.drunk-credit*n*2);
    // 西檐独立的六升集露罐只供手压泵，雨天加快。水塔和副罐都用完后要等补给。
    s.reserve=clamp(s.reserve+dt*(rainMM*.6+(T>0&&T<23?1.2:.3)),6);
    const f=slice?boiler(slice.to):e.fort;
    if(f && Number.isFinite(f.fuel) && T<12)f.fuel=Math.max(0,f.fuel-(12-T)*.5*dt);
    if(has('icehouse')){
      if(T<-2)s.ice=Math.min(100,s.ice+8*dt);
      if(T>10)s.ice=Math.max(0,s.ice-(T-10)*.25*dt);
    }
    fields(s,e,dt,T,rainMM,slice);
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
  function yieldK(i,crop,season=seasonAt(Date.now())){
    const prior=st().last[i];
    const rot=has('rotation')&&prior&&FAMILY[prior]!==FAMILY[crop]?1.2:1;
    const inSeason=(SEASONAL[season]||[]).includes(crop)||PP.LIFE?.PL[crop]?.sea?.includes(season);
    return (.45+.55*soil(i))*rot*(has('almanac')&&inSeason?1.15:1);
  }
  function onHarvest(i, crop, n) { const s = st(); s.soil[i] = Math.max(0.1, soil(i) - (DEP[crop] || 0.15)); s.last[i] = crop; tally('made', n); }
  function waterCost() { return has('drip') ? 1.5 : 5; }
  function useWater(L) {
    PP.worldTime?.flush?.();
    return takeWater(L);
  }
  function takeWater(L) { const s = st(); if (!Number.isFinite(L)||L<=0||s.water+1e-9 < L) return false; s.water = Math.max(0,s.water-L); return true; }
  // 水塔按倒出的量扣水，饮水额度按实际吞咽结算，杯中留水不会抵扣家中用水。
  function swallow(litres){
    if(!(litres>0&&Number.isFinite(litres)))return false;
    PP.worldTime?.flush?.();
    const s=st();s.drunk=Math.min(2*Math.max(1,residents().length),s.drunk+litres);return true;
  }
  function drinkWater(litres){return useWater(litres)&&swallow(litres);}
  function pumpWater(){
    PP.worldTime?.flush?.();
    const s=st(),amount=Math.max(0,Math.min(.75,s.reserve,cap()-s.water));
    s.water+=amount;s.reserve-=amount;
    return amount;
  }
  function compost() { PP.worldTime?.flush?.(); const s = st(); for (let i = 0; i < 6; i++) s.soil[i] = Math.min(1.15, soil(i) + 0.35); note('翻好堆肥，给每块菜地补了些黑土'); }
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
      '<span>炉火 '+bar(fuel,100)+fuel+'% · 柴架 '+(woodpile()/35).toFixed(1)+' 捆</span>'+
      (has('icehouse')?'<span>冰块 '+bar(s.ice,100)+Math.floor(s.ice)+' 份</span>':'')+'</div>'+
      '<div class="ex-summary"><b>四季菜园</b><button data-way="garden">去看菜畦</button></div>'+
      '<div class="ex-supplies">'+e.farm.map((p,i)=>'<span>'+ (i+1)+' 号 · '+(p?esc(PP.econ.ITEMS[p.crop]?.name||'菜苗'):'休耕')+' '+bar(soil(i),1.15)+Math.round(soil(i)*100)+'%</span>').join('')+'</div>'+
      '<p class="muted">空畦能慢慢恢复地力。每次浇水用 '+waterCost()+' 升，换个品种轮作或翻堆肥也能改善收成。</p>'+
      '<div class="ex-summary"><b>各地技艺</b><small>在地标观察、停留或让伙伴带回见闻</small></div>'+
      '<div class="ex-lessons">'+Object.entries(KNOW).map(([k,K])=>'<article><b>'+(s.know[k]?'✓ ':'')+K.name+'</b><small>'+esc(K.does)+'</small>'+
      '<div class="row">'+K.where.map(id=>'<button data-way="'+id+'" data-target="learn">'+esc(PLACE[id])+'</button>').join('')+'</div></article>').join('')+'</div>';
  }
  setInterval(liveTick,60000);
  PP.CIV={PLACE,KNOW,FOOD,st,has,learn,day,boiler,woodpile,feedFire,field,plotState,irrigate,onTrip,yieldK,onHarvest,waterCost,useWater,drinkWater,swallow,pumpWater,compost,prune,soil,
    selfRate,tally,html,residents,selfCare,liveTick,served,stamp,batch,changeStock,storage,pickMushrooms};
})();
