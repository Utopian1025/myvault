// 维洛拉港的公共腹地、十户人家与驿站。所有状态都随 metro 保存，所有结算都用它的 15 分钟时钟。
// 本模块没有计时器，不碰玩家的地、背包或钱。公共地的生长速度和家里的作物一样经过游戏压缩。
(function(){
  'use strict';
  const PP=window.PP,{roster,duty}=PP.VELLORA;
  const members=Object.fromEntries(roster.map(p=>[p.id,p]));
  const {goods}=PP.METRO_GOODS;
  // 第三个数是已经住在这里的人家交接的第一批存货。只在开档或旧版缺这个仓时用一次。
  // 单位是该工序的一份原料，不能把一份生麦、一片木板和一份熟饭相加当作产量。
  const stores={
    grain:['原粮',144,60],flour:['灶间麦粉',52,20],meal:['熟食',112,42],crop:['鲜蔬',64,32],
    seed:['分种苗床',110,66],flower:['花圃枝条',24,12],orchard:['果园鲜果',44,24],
    honey:['封盖蜜脾',24,8],wax:['蜂蜡',16,6],herd:['原乳',24,12],egg:['鲜蛋',20,8],
    fleece:['原毛',20,6],straw:['麦秆',36,10],river:['河鲜',20,7],shrimp:['河虾',16,6],worm:['蚯蚓床',12,4],
    wood:['林场木料',56,27],earth:['河谷陶土',36,14],sand:['河滩砂料',26,10],ash:['窑灰',18,6],
    beans:['外海生豆',18,6],sugar:['南岸蔗糖',15,6],metal:['锡青铜坯',10,4],pin:['轴套和环扣',12,4],
    water:['净水池',70,56],power:['薪炭',80,56]
  };
  const resources=Object.fromEntries(Object.entries(stores).map(([k,[name,max]])=>[k,[name,max]]));
  const kinds=Object.keys(stores);
  const groups={};
  const workshops={};
  for(const g of Object.values(goods)){
    const r=g.recipe;
    if(!members[r?.worker])throw Error('缺少实际工序 '+g.id);
    if(r.typed)(groups[r.typed]||=[]).push(g.id);
    (workshops[r.worker]||=[]).push(g.id);
  }
  const lo=(a,n)=>Math.max(0,Math.min(n,a));
  const capacity=k=>stores[k][1];
  const zero=()=>Object.fromEntries(kinds.map(k=>[k,0]));
  const add=(map,k,n=1)=>{map[k]=(map[k]||0)+n;};
  const metric=()=>({need:0,met:0});
  const demands=()=>({food:metric(),water:metric(),fuel:metric()});
  const byHome={};
  for(const p of roster)(byHome[p.home]||=[]).push(p);
  const coffeeByJob={
    grain:'beansMedium',mill:'beansDark',fish:'beansDark',forest:'beansDark',water:'beansLight',
    market:'beansLight',dock:'beansMedium',delivery:'beansMedium',glass:'beansLight'
  };
  // 根据实际开工时间安排当家的餐点。早班人家提前吃早饭、带午饭。
  const households=Object.entries(byHome).map(([id,people])=>{
    const start=Math.min(...people.map(p=>p.start)),n=people.length;
    const breakfast=Math.max(4,Math.min(8,start-1));
    return {id,n,breakfast,lunch:Math.min(13,breakfast+6),supper:Math.min(20,breakfast+13),
      coffee:people.map(p=>coffeeByJob[p.job]).filter(Boolean),
      pastry:people.some(p=>['clay','council','dock','garden','market'].includes(p.job)),
      milk:people.some(p=>['mill','market','herd','grain'].includes(p.job)),
      orchard:people.some(p=>['fruit','flowers','garden','glass','council'].includes(p.job))};
  });
  const N=roster.length;
  const perishable={freshmilk:48,coffeeDairy:36,d_fruitcup:36,henegg:144,d_milkbread:72,cake:48,
    biscuit:336,bait_dough:48,bait_corn:48,bait_leaf:36,bait_shrimp:72,apple:168,pear:120,peach:60,
    tomato:96,carrot:192,corn:120,cabbage:144,potato:360,pumpkin:360,melon:120,berry:48,
    tulip:96,sunflower:120,rose:96,lavender:144};
  const timers=Object.keys(perishable);
  const rawLife={herd:18,meal:36,crop:168,orchard:120,river:36,shrimp:72,egg:168,flower:96};
  const seedRows=(n)=>Array.from({length:n},(_,i)=>Math.floor((i+1)*100/n));
  const field=n=>({beds:seedRows(n),reserve:2,wet:12,soil:6,harvest:0,sowed:0});
  const rawKinds=Object.keys(groups);
  function initialize(m){
    if(m.port)return false;
    for(const k of kinds)if(m.pool[k]==null)m.pool[k]=stores[k][2];
    // 原账以畜牧原料合并计数。保留其中能装入乳缸的部分，余量按原毛入仓。
    if(m.pool.herd>capacity('herd')){
      m.pool.fleece=lo(m.pool.fleece+m.pool.herd-capacity('herd'),capacity('fleece'));
      m.pool.herd=capacity('herd');
    }
    const initialStock={...m.stock};
    for(const b of m.work.concat(m.road,m.carry||[]))add(initialStock,b.id,b.n);
    const bins={};
    for(const k of rawKinds){
      const list=groups[k];
      bins[k]=Object.fromEntries(list.map((id,i)=>[id,Math.floor((m.pool[k]+i)/list.length)]));
    }
    const homes={};
    for(const h of households)homes[h.id]={food:h.n*2,water:h.n*2,fuel:2,wear:h.breakfast,repairs:0};
    const staff=Object.fromEntries(roster.map(p=>[p.id,{paused:false,last:null,helpAt:null,
      task:'',reason:'等下一趟活',turns:0}]));
    m.port={
      v:1,bins,homes,staff,manual:false,wind:0,temp:18,blocked:'',pantry:{},
      counter:{harvest:zero(),in:zero(),out:zero(),loss:zero(),made:{},offcuts:{},processed:{},used:{},waste:{},
        exports:{},imports:{},barter:0,voyages:0,repairs:0,reforged:0,reclaimed:0,boxes:0,
        rain:0,recharge:0,roof:0,milled:0,cooked:0,fetch:0,staples:0,cart:0,carried:0,aid:0,orders:{},sales:{},rations:{},fieldLoss:{},workLoss:{},burn:0},
      need:demands(),today:demands(),date:m.day.date,initial:{...m.pool},initialStock,
      spoil:{},loads:[],pending:zero(),scrap:0,cullet:0,credits:0,
      grain:field(10),crop:field(7),nursery:field(4),nectar:4,comb:3,
      pasture:{grass:68,fed:5,bran:6,milk:4,eggs:2,wool:1,health:8,manure:0},
      forest:{stands:seedRows(18),woodcut:0,planted:0,wet:12},
      spring:{head:480,roof:0},kiln:null,
      shore:{school:62,shrimp:34,clay:68,sand:60,bed:9},
      tools:{condition:96,hull:96,gears:90,repairs:0},trade:null,asked:null,
      fresh:{}
    };
    return true;
  }
  // 成熟和到货是两件事。装上车前就占好仓位，卸车前不能再拿同一份原料。
  function space(m,k){return capacity(k)-m.pool[k]-m.port.pending[k];}
  function available(m,k,id){
    return id?Math.min(m.pool[k],m.port.bins[k]?.[id]||0):m.pool[k];
  }
  function largest(bins){
    let best=null;
    for(const id in bins)if(!best||bins[id]>bins[best])best=id;
    return best;
  }
  function take(m,k,n,id,loss=false){
    if(!n)return;
    if(n<0||available(m,k,id)<n)throw Error('维洛拉领料超过库存 '+k+' '+n);
    const s=m.port,bins=s.bins[k];
    m.pool[k]-=n;
    if(bins){
      if(id)bins[id]-=n;
      else for(let i=0;i<n;i++)bins[largest(bins)]--;
    }
    s.counter[loss?'loss':'out'][k]+=n;
    if(k==='orchard')m.grove.used+=n;
  }
  function credit(m,k,n,ids){
    const s=m.port;
    m.pool[k]+=n;s.counter.in[k]+=n;
    if(ids)for(const [id,qty] of Object.entries(ids))s.bins[k][id]+=qty;
  }
  const bulk=new Set(['grain','crop','orchard','honey','wax','herd','egg','fleece','straw','wood','river','shrimp','seed','flower']);
  // 混种地块按品系分仓。选种、采果和脱粒时优先补已短缺的品种，打包后不能改作另一品种。
  function parcel(s,k,n,m){
    if(!groups[k])return null;
    const bins=s.bins[k],pack={};
    const stocks={...bins};
    for(const load of s.loads)if(load.k===k&&load.types){
      for(const part in load.types)stocks[part]+=load.types[part];
    }
    for(let i=0;i<n;i++){
      let best=null,low=Infinity;
      for(const id of groups[k]){
        const fieldStock=stocks[id]+m.stock[id]*.35-m.want[id];
        const score=k==='grain'&&id==='wheat'?fieldStock*.5:fieldStock;
        if(score<low){best=id;low=score;}
      }
      add(pack,best);stocks[best]++;
    }
    return pack;
  }
  function send(m,k,n,source,lag=1,local=!bulk.has(k)){
    if(!(n>0)||n>space(m,k))throw Error('维洛拉仓位不足 '+k+' '+n);
    const s=m.port,types=parcel(s,k,n,m);
    s.loads.push({k,n,source,types,ready:m.slot+lag,local,shipped:local});
    s.pending[k]+=n;
    if(bulk.has(k))s.counter.harvest[k]+=n;
  }
  function land(m){
    const s=m.port;
    for(let i=s.loads.length-1;i>=0;i--){
      const b=s.loads[i];if(!b.shipped||b.ready>m.slot)continue;
      credit(m,b.k,b.n,b.types);s.pending[b.k]-=b.n;s.loads.splice(i,1);
    }
  }
  // 每名常住者一刻最多承担一项工作，帮工由玩家另做，不改店员的排班记录。
  function mark(m,id,task){
    const w=m.port.staff[id];w.last=m.slot;w.turns++;w.task=task;w.reason='';
  }
  function free(m,id,h){
    const w=m.port.staff[id];
    return !w.paused&&w.last!==m.slot&&duty(members[id],h);
  }
  function onHold(m,id,reason){m.port.staff[id].reason=reason;return '';}
  const severe=k=>k==='storm'||k==='heavysnow';
  function climate(m,h,weather){
    const s=m.port,k=weather.kind,temp=weather.temp??({winter:3,summer:27,autumn:17,spring:16})[m.season]??18;
    const rain=PP.env?.rainMM?.(k)??({rain:10,drizzle:3,heavyrain:25,sleet:6,storm:30,snow:4,heavysnow:8})[k]??0;
    const light=h>=(m.season==='winter'?8:6)&&h<(m.season==='winter'?17:19);
    const wet=rain>0,storm=severe(k),wind=weather.wind||0;
    const sky=storm?.32:k==='heavyrain'?.52:wet?.74:k==='cloudy'||k==='fog'?.82:1;
    s.wind=wind;s.temp=temp;s.blocked=blocked(weather);
    return {h,temp,rain,light,wet,storm,sky,wind};
  }
  // 地块一格是一小畦。1..100 是积温与光合作用进度，-1 是割完后尚未播种的空畦。
  // 居民必须留种、收割、再播。气候只会改变生境和长在地里的作物，不能给仓库加粮。
  function weatherStep(m,c){
    const s=m.port,{light,temp,rain,sky,wind,wet}=c,g=m.grove;
    const land=PP.BIOME?.supply(m);
    const hour=m.slot%4===0,high=temp>=31,freeze=temp<3,summer=m.season==='summer';
    if(hour){
      const seep=rain*(freeze?.22:.68),evap=light?(high||wind>=2?2:1):0;
      const flows=(temp>=34?2.25:summer?4.2:5)*(land?.spring??1);
      const recharge=Math.min(720-s.spring.head,flows+seep);
      const roof=Math.min(60-s.spring.roof,rain*(1+m.projects.water*.5)*.35);
      s.spring.head+=recharge;s.counter.recharge+=recharge;
      s.spring.roof+=roof;s.counter.roof+=roof;
      const shore=s.shore;
      // 港内的可下网鱼群滞后于河口，不能每逢整点凭空补满。新淤积的小部分变成可淘的泥砂。
      if(land){
        const clay=Math.min(.23,80-shore.clay),sand=Math.min(.17,72-shore.sand);
        const deposit=PP.BIOME.sediment(m,clay+sand);
        if(deposit>0){
          shore.clay+=deposit*clay/(clay+sand);
          shore.sand+=deposit*sand/(clay+sand);
        }
        shore.school=lo(shore.school+(land.fish-shore.school)*(freeze?.028:.061),82);
      }else{
        shore.clay=lo(shore.clay+rain*.035,80);
        shore.sand=lo(shore.sand+rain*.026,72);
        shore.school=lo(shore.school+.018*shore.school*(1-shore.school/82)*(freeze?.45:1),82);
      }
      shore.shrimp=lo(shore.shrimp+.025*shore.shrimp*(1-shore.shrimp/48)*(freeze?.38:1)*(land?.shrimp??1),48);
      shore.bed=lo(shore.bed+.18*(freeze?.45:1),12);
      for(const field of [s.grain,s.crop,s.nursery,s.forest,g]){
        field.wet=lo(field.wet+(wet?Math.min(4,Math.ceil(rain*.4)):0)-evap,field===g?12:18);
      }
      if(light)g.bees=lo(g.bees+(!wet&&temp>=10&&temp<=34&&wind<3?1:-1),8);
      if(m.compost>=4){
        const n=Math.floor(m.compost/4),used=Math.min(36-m.humus,n);
        m.humus+=used;m.compost-=n*4;add(s.counter,'litter',(n-used)*4);
        PP.BIOME?.compost(m,'garden',(n-used)*4);
      }
      // 屋顶、磨轴和船板会受雨雪、盐雾与使用磨损。停航的船也需要检查。
      s.tools.condition=lo(s.tools.condition-(c.storm?.42:wet?.14:.07),100);
      s.tools.hull=lo(s.tools.hull-(c.storm?.34:.052),100);
      s.tools.gears=lo(s.tools.gears-(freeze?.22:.12),100);
      for(const home of Object.values(s.homes))home.wear=lo(home.wear+(c.storm?.35:wet?.14:.07),100);
    }
    while(g.curing.length&&g.curing[0].ready<=m.slot)g.mulch+=g.curing.shift().n;
    const herd=s.pasture;
    if(herd.fed>0){
      herd.fed--;
      const rate=herd.health/8*(high||freeze?.78:1);
      herd.milk=lo(herd.milk+rate*.21,10);herd.eggs=lo(herd.eggs+rate*.12,7);
      herd.wool=lo(herd.wool+rate*.048,6);herd.manure=lo(herd.manure+.12,9);
    }else if(hour&&c.h>=6&&c.h<19)herd.health=lo(herd.health-.5,8);
    if(!light)return;
    const pace=sky*(temp>=36?.55:freeze?.65:temp<12?.78:1);
    for(const field of [s.grain,s.crop,s.nursery]){
      const resilient=field===s.grain;
      const growth=pace*(field.wet>=4?1:.26)*(field.soil>1?1:.73)*(resilient?1.35:1.2)*
        (land?(resilient?land.grain:land.veg):1);
      for(let i=0;i<field.beds.length;i++){
        const b=field.beds[i];if(b>=0&&b<100)field.beds[i]=Math.min(100,b+growth);
      }
    }
    const forest=s.forest;
    const sap=(forest.wet>=3?1:.76)*sky*(freeze?.48:temp>=35?.6:m.season==='winter'?.64:1);
    for(let i=0;i<forest.stands.length;i++)if(forest.stands[i]>=0)
      forest.stands[i]=Math.min(100,forest.stands[i]+sap*.64*(land?.wood??1));
    herd.grass=lo(herd.grass+pace*(s.grain.wet>=3?.48:.12)*(land?.grass??1),84);
    // 对果园，蜂访有滞后。只有蜂农能从封盖蜜脾里取蜜；取蜜和挑鲜果分开结账。
    if(g.wet>=3&&g.bees>=2)s.nectar=lo(s.nectar+sky*g.bees*.04*(land?.flowers??1),14);
    if(s.nectar>=1&&s.comb<8){s.nectar--;s.comb=lo(s.comb+1,8);}
    if(g.ripe<16){
      const success=g.bees>=4?1:g.bees>=1?.69:.43;
      const season=m.season==='winter'?.42:m.season==='autumn'?1.2:1;
      g.ripe+=PP.BIOME?.harvest(m,16-g.ripe)??0;
      g.growth+=pace*success*season*(g.wet>=3?.77:.16)*(land?.fruit??1);
      const ripe=Math.min(16-g.ripe,Math.floor(g.growth));
      g.ripe+=ripe;g.growth-=ripe;
    }
  }
  function compost(m,n){
    // 堆肥池有限，装不下的落叶和厨余在当地分解。已收集的果皮单独记账。
    const kept=Math.min(n,Math.max(0,8-m.compost));
    m.compost+=kept;add(m.port.counter,'litter',n-kept);
    PP.BIOME?.compost(m,'farm',n-kept);
  }
  function irrigate(m,f,orchard=false){
    if(f.wet>=5||m.pool.water<=N)return false;
    take(m,'water',1);f.wet+=orchard?4:7;
    if(orchard)m.day.watered++;
    return true;
  }
  function tend(m,id,field,k,yieldN,c){
    if(c.storm)return onHold(m,id,'风雪封田，等风小些');
    const ripe=field.beds.indexOf(100),open=field.beds.indexOf(-1);
    const out=yieldN-(field.soil<2?2:0);
    if(ripe!==-1&&space(m,k)>=out){
      field.beds[ripe]=-1;
      field.reserve++;field.harvest+=out;field.soil=lo(field.soil-1,8);
      send(m,k,out,id);
      if(k==='grain'){
        const straw=Math.min(3,space(m,'straw'));
        if(straw)send(m,'straw',straw,id);
        compost(m,3-straw);
      }
      return '留种一袋，收'+stores[k][0]+' '+out+' 份';
    }
    if(open!==-1&&field.reserve){
      field.reserve--;field.sowed++;field.beds[open]=0;
      if(m.humus&&field.soil<7){m.humus--;field.soil=lo(field.soil+2,8);}
      return '翻土播种，铺好畦面';
    }
    if(irrigate(m,field))return '开沟，浇灌根部';
    if(field.soil<6&&m.humus){m.humus--;field.soil++;return '把熟肥翻进土里';}
    return onHold(m,id,ripe!==-1?'仓位留满了，等车来取':field.wet<4?'等泉水灌溉':'等作物成熟');
  }
  function orchard(m,id,c){
    const s=m.port,g=m.grove;
    if(c.storm)return onHold(m,id,'风雪封园');
    if(id==='keeper'&&s.comb>=3&&space(m,'honey')>=2){
      s.comb-=2;send(m,'honey',2,id);
      if(space(m,'wax'))send(m,'wax',1,id);
      return '留足蜂粮，割蜡取蜜';
    }
    if(id==='grower'&&g.ripe&&space(m,'orchard')){
      const n=Math.min(5,g.ripe,space(m,'orchard'));
      g.ripe-=n;g.picked+=n;m.day.picked+=n;
      send(m,'orchard',n,id);
      return '摘果分级，装筐 '+n+' 份';
    }
    if(irrigate(m,g,true))return '给果树浇水';
    if(g.mulch&&g.ripe<16&&g.wet>=3){
      g.mulch--;g.spread++;m.day.spread++;g.growth+=.45;
      PP.BIOME?.compost(m,'orchard',4);
      return '把熟透的果皮肥铺到树下';
    }
    return onHold(m,id,id==='keeper'?(g.bees<2?'蜂群歇在巢里':'等蜜脾封盖'):(g.ripe?'果筐暂满':'等枝头转色'));
  }
  function livestock(m,id){
    const a=m.port.pasture;
    if(a.fed<=4&&m.pool.water>N&&Math.floor(a.grass)+a.bran>=3){
      const feed=Math.min(a.bran,2);
      if(Math.floor(a.grass)<3-feed&&a.bran<3)return onHold(m,id,'等新牧草');
      const grass=Math.min(3-feed,Math.floor(a.grass));
      a.grass-=grass;a.bran-=3-grass;
      take(m,'water',1);a.fed+=18;a.health=lo(a.health+1,8);
      return '添水，拌草料和麦麸';
    }
    const product=id==='herder'?[['eggs','egg'],['wool','fleece']]:[['milk','herd']];
    for(const [field,k] of product){
      const n=Math.min(5,Math.floor(a[field]),space(m,k));
      if(n>=2||n&&m.pool[k]===0){
        a[field]-=n;send(m,k,n,id);
        return '收好'+stores[k][0]+' '+n+' 份';
      }
    }
    if(a.manure>=3&&m.compost<28){a.manure-=3;compost(m,3);return '打扫畜栏，收粪堆肥';}
    return onHold(m,id,!a.fed?'缺饲草或净水':'等下一次挤奶或收蛋');
  }
  function fell(m,id,c){
    const f=m.port.forest;
    if(c.storm||c.wind>=3)return onHold(m,id,'风大，暂缓伐木');
    const empty=f.stands.indexOf(-1),grown=f.stands.indexOf(100);
    if(empty>=0){f.stands[empty]=0;f.planted++;return '护桩补植，拢土留墒';}
    if(grown>=0&&space(m,'wood')>=6){
      f.stands[grown]=-1;f.woodcut+=6;send(m,'wood',6,id,2);
      return '择伐一丛，捆木料 6 份';
    }
    if(irrigate(m,f))return '引水护新梢';
    return onHold(m,id,grown<0?'等幼林成材':'木场已满，等工坊领料');
  }
  function kiln(m,id,c){
    const s=m.port;
    if(s.kiln){
      if(s.kiln.ready>m.slot)return onHold(m,id,'窑里正在焖炭');
      const n=Math.min(space(m,'power'),s.kiln.n);
      if(!n)return onHold(m,id,'薪炭仓已满');
      send(m,'power',n,id);s.kiln.n-=n;
      if(!s.kiln.n){
        if(space(m,'ash'))send(m,'ash',1,id);
        s.kiln=null;
      }
      return '启窑取炭 '+n+' 捆';
    }
    const logs=Math.min(3,m.pool.wood,Math.floor(space(m,'power')/6));
    if(!logs)return onHold(m,id,m.pool.wood?'薪炭还够用':'等林场的木料');
    take(m,'wood',logs);
    const dry=c.light&&!c.wet?m.projects.solar:0;
    s.kiln={ready:m.slot+6+(c.wet?2:0)-dry,n:logs*6};s.counter.burn+=logs;
    return '劈柴入窑，封住窑口';
  }
  function spring(m,id){
    const s=m.port,a=s.spring;
    const n=Math.min(s.tools.condition<35?3:6,space(m,'water'),Math.floor(a.head)+Math.floor(a.roof));
    if(!n)return onHold(m,id,space(m,'water')?'水脉偏低，等来水':'净水池蓄满了');
    const rain=Math.min(n,Math.floor(a.roof));
    a.roof-=rain;a.head-=n-rain;s.counter.rain+=rain;s.counter.fetch+=n;
    send(m,'water',n,id,1,true);
    return '滤净泉水，送入池中 '+n+' 罐';
  }
  function collect(m,id,c){
    const a=m.port.shore;
    if(id==='netter'){
      if(c.storm||c.wind>=3)return onHold(m,id,'风大，渔船留在埠头');
      if(m.pool.shrimp+m.port.pending.shrimp<6&&a.shrimp>=20){
        const amount=PP.BIOME?.net(m,4,true)??4;
        if(!amount)return onHold(m,id,'让浅滩先养一阵虾');
        a.shrimp-=amount;send(m,'shrimp',amount,id);
        return '起虾笼，分装河虾 '+amount+' 份';
      }
      const n=Math.min(4,space(m,'river'),Math.floor(a.school)-24);
      if(n<=0)return onHold(m,id,a.school<25?'留足种群，休渔':'活水槽装满了');
      // 渔夫用同一间饵房的诱饵，饵料耗尽时用普通网，单趟渔获更少。
      const bait=['bait_dough','bait_leaf','bait_corn'].find(k=>m.stock[k]>1);
      const wanted=bait?n:Math.min(2,n);
      const catchN=PP.BIOME?.net(m,wanted)??wanted;
      if(!catchN)return onHold(m,id,'留足种群，休渔');
      if(bait)eat(m,bait);
      a.school-=catchN;send(m,'river',catchN,id);
      return '起网，分装河鲜 '+catchN+' 份';
    }
    const k=id==='potter'?'earth':'sand',bank=k==='earth'?'clay':'sand';
    if(c.storm||c.rain>=25)return onHold(m,id,'河水涨了，等退潮');
    const n=Math.min(4,space(m,k),Math.floor(a[bank]));
    if(!n)return onHold(m,id,space(m,k)?'沉积层太薄，等上游来砂':'料仓已满');
    a[bank]-=n;send(m,k,n,id,2);
    return '淘洗'+stores[k][0]+' '+n+' 份';
  }
  function grind(m,id){
    const s=m.port;
    const n=Math.min(s.tools.gears<30?2:s.tools.gears<58?3:6,space(m,'flour'),available(m,'grain','wheat'));
    if(n<2||m.pool.water<=N)return onHold(m,id,available(m,'grain','wheat')<2?'等农场送麦子':m.pool.water<=N?'先留够饮水':'麦粉仓已满');
    take(m,'grain',n,'wheat');take(m,'water',1);
    send(m,'flour',n,id,1);
    s.pasture.bran=lo(s.pasture.bran+Math.floor(n/2),32);
    s.tools.gears=lo(s.tools.gears-.32,100);s.counter.milled+=n;
    return '过筛磨粉，麦麸留作饲料';
  }
  function cook(m,id){
    const s=m.port;
    if(space(m,'meal')<12)return onHold(m,id,'灶房已有两顿饭');
    // 一锅最多 20 碗。面粉、蒸杂粮、煨薯、鱼羹四条路，后备做法每碗用料更多。
    const options=[['flour',4,'麦粥'],['grain',3,'杂粮饭'],['crop',2,'蔬薯汤'],['river',2,'鱼羹']];
    let source=null,n=0,dish='';
    for(const [k,out,item] of options){
      const use=Math.min(5,m.pool[k],Math.floor(space(m,'meal')/out));
      if(!use)continue;
      if(use*out>n){n=use*out;source=[k,use];dish=item;}
      if(n>=12)break;
    }
    const burn=m.pool.power?'power':'wood';
    if(!source||m.pool.water<2||!m.pool[burn])
      return onHold(m,id,!source?'灶间缺粮':!m.pool[burn]?'灶下缺柴':'缺净水');
    take(m,source[0],source[1]);take(m,'water',2);take(m,burn,1);
    if(burn==='wood')add(s.counter,'stoveLogs');
    send(m,'meal',n,id,source[0]==='grain'?3:2);
    s.counter.cooked+=n;compost(m,1);
    return (burn==='wood'?'劈木救急，':'')+'煮'+dish+' '+n+' 碗';
  }
  function wash(m,id){
    if(!m.dirty)return onHold(m,id,'周转箱都洗好了');
    if(!m.pool.water||!m.pool.power)return onHold(m,id,'等净水和薪炭洗箱');
    const n=Math.min(6,m.dirty);
    m.dirty-=n;m.boxes+=n;
    take(m,'water',1);take(m,'power',1);m.day.reused+=n;m.port.counter.boxes+=n;
    return '洗好周转箱 '+n+' 只';
  }
  function smith(m,id){
    const s=m.port;
    if(m.pool.pin+s.pending.pin>2)return onHold(m,id,'轴套和环扣够用了');
    if(!m.pool.power)return onHold(m,id,'等炉火');
    if(s.scrap>=5){s.scrap-=5;s.counter.reforged+=3;}
    else if(m.pool.metal)take(m,'metal',1);
    else return onHold(m,id,'等外海铜坯或攒足五枚旧件');
    take(m,'power',1);send(m,'pin',3,id,3);
    return '熔铸轴套和环扣 3 枚';
  }
  // 屋瓦用陶土，船舷用木材。拆下的环扣有损耗，五换三，不能靠循环炼出新金属。
  function mend(m,id){
    const s=m.port,t=s.tools;
    // 轴套没到也先修还能修的水渠和房屋，不能让一个缺件堵住整条维修队列。
    const k=id==='boatwright'?'hull':t.gears<t.condition&&(m.pool.pin||t.gears<42||t.condition>81)?'gears':'condition';
    const roof=households.find(h=>s.homes[h.id].wear>=23);
    if(id==='builder'&&roof&&t.condition>65&&t.gears>=42){
      if(m.stock.kit_clay&&m.stock.kit_oak){
        eat(m,'kit_clay');eat(m,'kit_oak');
        const home=s.homes[roof.id];
        if(home.repairs%2===0){
          const window=m.stock.kit_glass&&m.pool.pin;
          if(window){eat(m,'kit_glass');s.cullet++;take(m,'pin',1);s.scrap++;}
          home.draft=!window;
        }
        home.wear=0;home.repairs++;s.counter.repairs++;t.repairs++;
        return home.draft?'先补屋瓦，等换窗的材料':'替邻居补屋瓦、修窗框';
      }
    }
    if(t[k]>81)return onHold(m,id,'梁架和机件尚好');
    const metal=k!=='condition';
    if(!m.pool.wood||!metal&&!m.pool.earth)return onHold(m,id,'等木料和陶土');
    if(metal&&!m.pool.pin&&t[k]>=42)return onHold(m,id,'等制铃师铸好轴套');
    const splice=metal&&!m.pool.pin;
    take(m,'wood',1);
    if(!metal)take(m,'earth',1);
    if(metal&&!splice){take(m,'pin',1);s.scrap++;}
    t[k]=lo(t[k]+(splice?9:18),100);
    t.repairs++;s.counter.repairs++;
    return splice?'先用木楔支住，等新配件':k==='hull'?'换船舷木与旧环扣':k==='gears'?'检修磨轴':'补好引水渠和仓顶';
  }
  function reclaim(m,id){
    const s=m.port;
    if(s.cullet<3||space(m,'sand')<2||!m.pool.power)return '';
    s.cullet-=3;take(m,'power',1);send(m,'sand',2,id,2);s.counter.reclaimed+=2;
    return '把旧窗料拣净回炉';
  }
  function blocked(w){
    return severe(w.kind)?(w.kind==='storm'?'雷暴封港':'大雪封港'):w.kind==='heavyrain'?'暴雨停航':
      w.wind>=3||w.kind==='windy'?'强风停航':'';
  }
  function sea(m){
    const s=m.port,now=Date.now();
    const reason=s.manual?'驿站已封航':m.slot===Math.floor(now/STEP)?blocked(weatherAt(now)):s.blocked;
    let eta=null;
    if(!reason&&s.trade&&!s.staff.pier.paused){
      eta=Math.max(m.slot+1,s.trade.ready)*STEP;
      for(let i=0;i<96&&!duty(members.pier,new Date(eta).getHours());i++)eta+=STEP;
    }
    return {closed:!!reason,manual:s.manual,reason,eta,waiting:!!s.trade,load:s.trade?{...s.trade.pack}:null};
  }
  // 议事厅给一份明确的换货单。木料不足三天不外运，保留生产与修缮的底线。
  const exchange=[['fleece',4,3],['wax',5,2],['straw',14,1],['wood',32,2]];
  const imports=[['metal',3,4,2],['beans',6,2,7],['sugar',6,2,6]];
  function approve(m,id){
    const s=m.port;
    if(s.asked||s.trade)return onHold(m,id,'等暮星号返港');
    const ask=imports.filter(([k,min])=>m.pool[k]<min);
    if(!ask.length)return onHold(m,id,'外来原料还有结余');
    s.asked=ask.map(x=>x[0]);
    return '核对余量，写好暮星号的换货单';
  }
  function exchangeGoods(m,id){
    const s=m.port;
    if(s.manual||s.blocked)return onHold(m,id,s.manual?'驿站已封航':s.blocked);
    if(s.trade){
      if(s.trade.ready>m.slot)return onHold(m,id,'暮星号还在海上');
      for(const [k,n] of Object.entries(s.trade.pack)){
        credit(m,k,n);s.pending[k]-=n;add(s.counter.imports,k,n);
      }
      s.counter.voyages++;s.trade=null;
      return '验收暮星号带回的外海货';
    }
    if(!s.asked)return onHold(m,id,'等议事厅的换货单');
    if(s.tools.hull<25)return onHold(m,id,'等船匠补好船舷');
    if(m.pool.power<8)return onHold(m,id,'先留下灶火');
    const offer={},pack={};
    let credits=s.credits;
    for(const [k,keep,price] of exchange){
      const n=Math.min(8,Math.max(0,m.pool[k]-keep),Math.ceil((24-credits)/price));
      if(n>0){offer[k]=n;credits+=n*price;}
    }
    for(const [k,,price,size] of imports)if(s.asked.includes(k)){
      const n=Math.min(Math.floor(credits/price),size,space(m,k));
      if(n){pack[k]=n;credits-=n*price;}
    }
    if(!Object.keys(pack).length)return onHold(m,id,'等工坊攒够交换的货物');
    for(const [k,n] of Object.entries(offer)){
      take(m,k,n);add(s.counter.exports,k,n);
    }
    for(const [k,n] of Object.entries(pack))s.pending[k]+=n;
    take(m,'power',1);
    s.trade={pack,offer,ready:m.slot+32-4*m.projects.ferry+(s.tools.hull<60?16:0)};
    s.tools.hull=lo(s.tools.hull-3,100);s.credits=credits;s.asked=null;s.counter.barter++;
    return '装好交换货，暮星号出港';
  }
  // 先运压在产地的食物和木料，再运居民缺的成品，最后填满尚有余货的铺子。
  function haul(m,id,carry,unload){
    const s=m.port;
    const capacity=(s.tools.condition<35?1:3)+m.projects.ferry;
    let seats=capacity,n=0;
    const awaiting=s.loads.filter(b=>!b.shipped&&b.ready<=m.slot);
    const priority=b=>1-m.pool[b.k]/stores[b.k][1]+(m.slot-b.ready)*.045+
      (['grain','wood','herd'].includes(b.k)&&m.pool[b.k]<12?2:0);
    awaiting.sort((a,b)=>priority(b)-priority(a));
    function board(b){
      b.shipped=true;b.ready=m.slot+(b.k==='wood'||b.k==='grain'?2:1);
      seats--;n++;s.counter.carried+=b.n;
    }
    while(seats&&awaiting.length&&(priority(awaiting[0])>=1||!m.work.length))board(awaiting.shift());
    if(carry&&seats&&m.work.some(b=>b.ready<=m.slot)){
      const weight=b=>(m.want[b.id]||0)+1-m.stock[b.id]/goods[b.id].cap+
        (m.slot-(b.at??m.slot))*.05;
      m.work.sort((a,b)=>weight(b)-weight(a));
      let fast=m.projects.ferry;
      for(let i=0;seats&&i<m.work.length;){
        if(m.work[i].ready>m.slot){i++;continue;}
        const pack=m.work.splice(i,1)[0];
        if(fast>0){unload(m,pack);fast--;}
        else m.road.push(pack);
        n++;seats--;s.counter.carried+=pack.n;
      }
    }
    while(seats&&awaiting.length)board(awaiting.shift());
    if(!n)return onHold(m,id,'等产地收好货');
    s.counter.cart+=n;
    return '装车送货 '+n+' 箱';
  }
  function eat(m,id){
    if(!m.stock[id])return false;
    m.stock[id]--;m.day.served++;add(m.port.counter.used,id);
    if(id==='d_fruitcup')m.day.eaten++;
    else if(goods[id].shop==='market'||goods[id].shop==='bakery')compost(m,1);
    return true;
  }
  function choose(m,list,preferred){
    if(preferred&&eat(m,preferred))return true;
    let best=null;
    for(const id of list)if(m.stock[id]&&(!best||m.stock[id]>m.stock[best]))best=id;
    if(best)return eat(m,best);
    const id=preferred||list[0];
    m.want[id]=Math.min(6,m.want[id]+1);m.day.missed++;return false;
  }
  function provision(m,id){
    const s=m.port;
    let out=0;
    for(const h of households){
      const a=s.homes[h.id];
      for(const [k,raw,target] of [['water','water',2*h.n],['fuel','power',2],['food','meal',2*h.n]]){
        const n=Math.min(Math.max(0,target-a[k]),m.pool[raw],16-out);
        if(n){take(m,raw,n);add(s.counter.rations,k,n);a[k]+=n;out+=n;}
        if(out>=16)break;
      }
      if(out>=16)break;
    }
    return out?'分送各户 '+out+' 份口粮、水和柴':onHold(m,id,'家家都备好了下一餐');
  }
  function record(s,k,need,met){
    for(const a of [s.today[k],s.need[k]]){a.need+=need;a.met+=met;}
  }
  function serve(m,h,k,n,side=0){
    const s=m.port,a=s.homes[h.id],raw={food:'meal',water:'water',fuel:'power'}[k];
    let need=n-side;
    const held=Math.min(need,a[k]);a[k]-=held;need-=held;
    // 家里见底可以自己来领，不能拿在途的饭，也不靠玩家交货才能活下去。
    const central=Math.min(need,m.pool[raw]);
    if(central){take(m,raw,central);add(s.counter.rations,k,central);need-=central;add(s.counter,'walkIn',central);}
    // 只有熟食和面包抵正餐。水果、咖啡、甜点和其他配菜另记，不能用来掩盖缺粮。
    if(k==='food'){
      while(need&&eat(m,'d_milkbread')){need--;side++;add(s.counter,'emergency');}
      s.counter.staples+=side;
    }
    if(need&&k==='fuel'&&m.pool.wood){
      const logs=Math.min(m.pool.wood,Math.ceil(need/2)),split=logs*2;
      take(m,'wood',logs);a.fuel+=Math.max(0,split-need);need=Math.max(0,need-split);
      add(s.counter,'split',logs);
    }
    record(s,k,n,n-need);if(need)m.day.missed+=need;
  }
  function dine(m,c){
    const h=c.h,s=m.port;
    for(const house of households){
      const breakfast=house.breakfast===h,lunch=house.lunch===h,supper=house.supper===h;
      if(!(breakfast||lunch||supper))continue;
      let side=0;
      if(breakfast){
        if(house.milk){
          if(choose(m,['d_milkbread']))side++;
          choose(m,['freshmilk','coffeeDairy'],'freshmilk');
        }
        for(const roast of house.coffee){
          if(choose(m,['beansLight','beansMedium','beansDark'],roast)&&house.milk)choose(m,['coffeeDairy','freshmilk'],'coffeeDairy');
        }
        if(house.pastry)choose(m,['biscuit','cake']);
      }
      if(lunch){
        if(house.orchard){
          choose(m,['apple','pear','peach'],'d_fruitcup');
        }else if(c.temp>=28)choose(m,['honey','melon','berry']);
        else choose(m,['carrot','tomato','cabbage','corn','potato','pumpkin']);
      }
      if(supper){
        if(!house.milk&&m.pool.river>3){take(m,'river',1);add(s.counter,'fishDinner');}
        else choose(m,['henegg','cabbage','tomato'],'henegg');
      }
      if(!lunch||c.temp>=28)serve(m,house,'water',house.n);
      if(supper){
        const home=s.homes[house.id];
        const cold=c.temp<10?1:0,frost=c.temp<2?1:0,leak=c.temp<12&&(home.wear>=36||home.draft)?1:0;
        serve(m,house,'fuel',1+cold+frost+leak);
      }
      serve(m,house,'food',house.n,side);
    }
  }
  // 鲜货按在架时长失去新鲜度。卖出、领料与吃掉的先从旧批次中扣；新箱到店有自己的时刻。
  function stockAge(m,id){
    const s=m.port,q=s.fresh[id]||=[];
    let n=m.stock[id];
    for(const pair of q)n-=pair[1];
    if(n>0)q.push([s.heat||0,n]);
    while(n<0&&q.length){
      const take=Math.min(-n,q[0][1]);q[0][1]-=take;n+=take;
      if(!q[0][1])q.shift();
    }
    return q;
  }
  function received(m,id,n){
    if(perishable[id])stockAge(m,id).push([m.port.heat||0,n]);
  }
  function spoil(m,c){
    const s=m.port;
    s.heat=(s.heat||0)+(c.temp>=30?1.3:c.temp<=6?.78:1);
    if(m.slot%4)return;
    for(const id of timers){
      const q=stockAge(m,id);
      while(q.length&&s.heat-q[0][0]>=perishable[id]*4){
        const n=q.shift()[1];
        m.stock[id]-=n;m.day.spoiled+=n;add(s.counter.waste,id,n);compost(m,n);
      }
    }
    // 原料仓按储量和温度累积损耗，一整份才扣账。空仓不累计。
    for(const k in rawLife){
      if(!m.pool[k]){s.spoil[k]=0;continue;}
      const risk=(c.temp>=30?1.3:c.temp<=6?.65:1);
      const wear=(s.spoil[k]||0)+risk*m.pool[k]/(rawLife[k]*3);
      const n=Math.min(m.pool[k],Math.floor(wear));
      if(n){take(m,k,n,null,true);compost(m,n);}
      s.spoil[k]=wear-n;
    }
    for(let i=s.loads.length-1;i>=0;i--){
      const b=s.loads[i],limit=rawLife[b.k];
      if(b.shipped||!limit||m.slot-b.ready<4*limit)continue;
      s.pending[b.k]-=b.n;add(s.counter.fieldLoss,b.k,b.n);s.loads.splice(i,1);compost(m,b.n);
    }
    // 玩家代送的箱子由驿站保存封签，公共仓排队等驿使的鲜货单独计损。
    for(let i=m.work.length-1;i>=0;i--){
      const b=m.work[i];
      if(!perishable[b.id]||m.slot-b.at<4*perishable[b.id])continue;
      m.work.splice(i,1);m.dirty++;m.day.spoiled+=b.n;
      add(s.counter.workLoss,b.id,b.n);compost(m,b.n);
    }
  }
  let STEP,room,produce,quantity,unload,save,pending,currentCity,weatherAt;
  function replenish(m,id,help=false){
    const options=workshops[id];
    if(!options)return '';
    let weight=-Infinity,choice=null,count=0,shortage=false;
    for(const item of options){
      const g=goods[item],r=g.recipe;
      const gap=room(m,item),level=g.cap-gap;
      const low=g.own?1:g.plant?3:g.id==='d_fruitcup'?5:
        g.transport==='chill'||g.transport==='fruit'||g.transport==='oven'?4:Math.ceil(g.cap*.5);
      if(!gap||!help&&level>low&&!m.want[item])continue;
      const score=(level===0?3:0)+gap/g.cap+m.want[item]*.5+(item==='freshmilk'?.2:0);
      if(score<=weight)continue;
      const s=m.pool;
      if(r.batch.water&&s.water<=N||r.batch.power&&s.power<14||
         (item==='rice'||item==='wheat')&&s.grain<N||item==='breadflour'&&s.flour<10||
         g.perUnit?.wood&&s.wood<8){shortage=true;continue;}
      const lot=g.own?1:r.out>1?r.out:Math.min(4,gap);
      const n=quantity(m,item,Math.min(gap,lot));
      if(!n){shortage=true;continue;}
      weight=score;choice=item;count=n;
    }
    if(!choice){
      if(shortage)return onHold(m,id,!m.boxes?'等干净的周转箱':'缺原料，先留民生用量');
      if(id==='market'||id==='bakery'||id==='works')return onHold(m,id,'货架够用，等下一笔订单');
      return '';
    }
    const b=produce(m,choice,count);
    if(!b)return '';
    m.work.push(b);
    return '备好'+goods[choice].name+' '+b.n+' 份';
  }
  // 工作顺序反映同一班人能做多少事。优先吃饭和修缮，其次按缺口补货，没活可做就等候。
  function work(m,id,c,help=false){
    const s=m.port,store=m.pool;
    switch(id){
      case 'farmer':
      case 'reaper':return tend(m,id,s.grain,'grain',10,c);
      case 'tiller':return tend(m,id,s.crop,'crop',8,c);
      case 'keeper':
      case 'grower':return orchard(m,id,c);
      case 'herder':return livestock(m,id);
      case 'dairy':return livestock(m,id)||replenish(m,id);
      case 'coppice':return fell(m,id,c);
      case 'charcoal':return kiln(m,id,c);
      case 'spring':return spring(m,id);
      case 'miller':
        if(store.flour<16)return grind(m,id)||replenish(m,id);
        return replenish(m,id)||(store.flour<32?grind(m,id):onHold(m,id,'磨坊已有充足麦粉'));
      case 'cook':return store.meal+s.pending.meal<Math.ceil(1.5*N)||help?cook(m,id):onHold(m,id,'灶房备好了两餐');
      case 'garden':{
        const shelf=replenish(m,id);if(shelf)return shelf;
        if(s.shore.bed>=2&&space(m,'worm')>=2&&m.humus){
          m.humus--;s.shore.bed-=2;send(m,'worm',2,id);
          return '筛好蚯蚓，补一层腐殖土';
        }
        const bloom=space(m,'flower')/capacity('flower')>space(m,'seed')/capacity('seed');
        return tend(m,id,s.nursery,bloom?'flower':'seed',bloom?4:11,c);
      }
      case 'netter':return replenish(m,id)||collect(m,id,c);
      case 'potter':return replenish(m,id)||collect(m,id,c);
      case 'glazier':return reclaim(m,id)||replenish(m,id)||collect(m,id,c);
      case 'courier':return haul(m,id,true,unload);
      case 'boatwright':return mend(m,id)||replenish(m,id);
      case 'builder':return mend(m,id);
      case 'ringer':return smith(m,id);
      case 'civic':return approve(m,id);
      case 'pier':
        return exchangeGoods(m,id)||(m.dirty&&(m.boxes<12||!duty(members.cleaner,c.h))?wash(m,id):'')||replenish(m,id);
      case 'neighbour':return provision(m,id);
      case 'cleaner':return wash(m,id);
      case 'bakery':
      case 'works':
      case 'market':return replenish(m,id,help);
      default:return '';
    }
  }
  function step(m,h,weather){
    const s=m.port,c=climate(m,h,weather);
    if(s.date!==m.day.date){s.date=m.day.date;s.today=demands();}
    if(s.trade&&(s.manual||s.blocked))s.trade.ready++;
    land(m);
    for(const k in s.pantry){
      const n=Math.min(s.pantry[k],room(m,k));if(!n)continue;
      received(m,k,n);m.stock[k]+=n;s.pantry[k]-=n;
      if(!s.pantry[k])delete s.pantry[k];
    }
    weatherStep(m,c);
    spoil(m,c);
    if(m.slot%4===0)dine(m,c);
    // 发车排在生产之前，本刻才入箱的货物不能在这一刻被运走。
    for(const id of ['courier','spring','charcoal','miller','cook','neighbour','cleaner','builder','ringer',
      'boatwright','civic','pier','farmer','reaper','tiller','coppice','herder','dairy','keeper','grower',
      'potter','glazier','netter','garden','market','bakery','works']){
      if(!free(m,id,h))continue;
      const task=work(m,id,c);
      if(task)mark(m,id,task);
    }
  }
  function worker(m,id){
    const p=members[id],s=m?.port,w=s?.staff?.[id];if(!p||!w||!Object.hasOwn(members,id))return null;
    const scheduled=duty(p,new Date(m.slot*STEP).getHours());
    const paused=w.paused,active=scheduled&&!paused&&w.last===m.slot;
    const reason=paused?'已停工':!scheduled?'收工歇息':active?'':w.reason||'准备开工';
    return {id,home:p.home,job:p.job,duty:scheduled,paused,active,reason,task:active?w.task:reason,
      last:w.last,help:w.helpAt!==m.slot,turns:w.turns};
  }
  function snapshot(m){
    const s=m?.port;if(!s)return null;
    const p=m.pool,g=m.grove,t=s.tools;
    const workers=Object.fromEntries(roster.map(({id})=>[id,worker(m,id)]));
    const homes=households.map(({id,n})=>({id,n,...s.homes[id]}));
    const needs={};
    for(const [key,k] of [['food','meal'],['water','water'],['fuel','power']]){
      const home=homes.reduce((n,a)=>n+a[key],0);
      needs[key]={...s.today[key],stock:p[k]+home,store:p[k],home,arriving:s.pending[k]};
    }
    const sites={};
    function site(job,title,k,detail,progress=null,stock=p[k],cap=capacity(k)){
      sites[job]={title,detail,stock,cap,progress:lo(progress??stock/cap,1),arriving:s.pending[k]||0};
    }
    const beds=f=>f.beds.filter(a=>a>=100).length+' 畦成熟，土湿 '+f.wet+'/18';
    const growth=f=>Math.max(...f.beds)/100;
    const loaded=s.loads.filter(q=>!q.shipped);
    const ready=s.forest.stands.filter(x=>x>=100).length;
    site('grain','风车农场','grain',beds(s.grain)+'，余粮 '+p.grain+' 袋',growth(s.grain));
    site('garden','四季菜园','crop',beds(s.crop)+'，菜筐 '+p.crop+' 份',growth(s.crop));
    site('herd','向阳牧场','herd','牧草 '+Math.floor(s.pasture.grass)+' 束，原乳 '+p.herd+' 份，鲜蛋 '+p.egg+' 枚',s.pasture.health/8);
    site('fruit','花蜜果园','orchard','枝上熟果 '+g.ripe+' 枚，蜂访 '+g.bees+'/8，蜜脾 '+p.honey+' 框',(g.ripe+g.growth)/16);
    site('forest','轮伐林地','wood','可采 '+ready+' 丛，木料 '+p.wood+' 捆',ready/s.forest.stands.length);
    site('charcoal','林边炭窑','power',s.kiln?'窑里 '+s.kiln.n+' 捆，'+(s.kiln.ready>m.slot?'还要 '+(s.kiln.ready-m.slot)+' 刻':'等人启窑'):'炭仓 '+p.power+' 捆');
    site('water','西坡泉眼','water','引水池 '+Math.floor(s.spring.head)+' 罐，净水 '+p.water+' 罐');
    site('fish','暮星栈桥','river','河湾鱼群 '+Math.floor(s.shore.school)+' 尾，鲜鱼 '+p.river+' 份',s.shore.school/82);
    site('mill','水磨桥','flour','原粮 '+p.grain+' 袋，麦粉 '+p.flour+' 份');
    site('kitchen','邻里灶房','meal','熟饭 '+p.meal+' 碗，灶上 '+s.pending.meal+' 碗');
    site('clay','河谷陶坊','earth','备好陶土 '+p.earth+' 份，河岸余 '+Math.floor(s.shore.clay)+' 份');
    site('glass','彩窗作坊','sand','砂料 '+p.sand+' 份，窑灰 '+p.ash+' 份，旧窗片 '+s.cullet+' 片');
    site('weave','铃匠之家','pin','铜坯 '+p.metal+' 份，旧件 '+s.scrap+' 枚，轴套 '+p.pin+' 枚');
    site('repair','木料场','wood','梁架 '+Math.floor(t.condition)+'%，磨轴 '+Math.floor(t.gears)+'%',t.condition/100);
    site('dock','船匠棚','wood','船板完好 '+Math.floor(t.hull)+'%',t.hull/100);
    site('quay','铁锚驿站','beans',sea(m).reason||(s.trade?'暮星号正在返航':'待发船')+'，生豆 '+p.beans+' 袋');
    site('delivery','驿使推车','wood','等车 '+(loaded.length+m.work.length)+' 批，途中 '+(s.loads.length-loaded.length+m.road.length)+' 批',null,m.boxes,32);
    site('commons','邻里长桌','meal','各家备饭 '+needs.food.home+' 碗，存水 '+needs.water.home+' 罐');
    site('shore','洗箱处','water','待洗 '+m.dirty+' 只，干净 '+m.boxes+' 只',null,m.boxes,32);
    site('council','钟楼议事厅','meal',homes.length+' 户，常住 '+N+' 人，今日分饭 '+needs.food.met+' 碗');
    site('flowers','百合花圃','seed','留种 '+p.seed+' 份，鲜枝 '+p.flower+' 把');
    site('market','红鱼市集','herd','原乳 '+p.herd+' 份，店里牛奶 '+m.stock.freshmilk+' 瓶');
    site('bakery','三穗后厨','flour','麦粉 '+p.flour+' 份，甜点用糖 '+p.sugar+' 份');
    site('workshop','飞梭工坊','fleece','原毛 '+p.fleece+' 束，蜂蜡 '+p.wax+' 块');
    return {workers,sites,sea:sea(m),needs,imports:{beans:p.beans,sugar:p.sugar,metal:p.metal},
      repairs:{condition:Math.floor(Math.min(t.condition,t.hull,t.gears)),done:t.repairs},homes,slot:m.slot};
  }
  const fail=why=>({ok:false,why});
  function act(m,id,choice){
    if(!m?.port||m!==currentCity()||pending()||m.slot!==Math.floor(Date.now()/STEP))return fail('请等账簿核好这一刻的到货');
    if(typeof id!=='string'||!Object.hasOwn(members,id))return fail('这位没有在镇上当班');
    const s=m.port,w=s.staff[id],p=members[id];
    let text;
    if(choice==='pause'||choice==='resume'){
      const stop=choice==='pause';
      if(w.paused===stop)return fail(stop?'已经停工':'已经恢复排班');
      w.paused=stop;w.reason=stop?'已停工':'等下一班';
      text=p.person+(stop?'已停工':'按原来的时段复工');
    }else if(id==='pier'&&(choice==='close'||choice==='open')){
      const close=choice==='close';
      if(s.manual===close)return fail(close?'已经封航':'没有人工封航');
      s.manual=close;
      const reason=sea(m).reason;
      text=close?'收起引航旗，暂停出港与卸货':reason?'已解禁，'+reason:'引航旗升起，恢复航行';
    }else if(choice==='help'){
      if(w.helpAt===m.slot)return fail('这一趟已经帮过忙了');
      const wNow=weatherAt(Date.now());
      const c={h:new Date(m.slot*STEP).getHours(),light:false,temp:wNow.temp??s.temp,wind:wNow.wind||0,
        storm:severe(wNow.kind),wet:/rain|snow|storm|sleet|drizzle/.test(wNow.kind),rain:PP.env?.rainMM?.(wNow.kind)||0};
      c.light=c.h>=7&&c.h<18;
      const prior=w.reason,done=work(m,id,c,true),reason=w.reason;
      w.reason=prior;
      if(!done)return fail(reason||'眼下没有能搭手的活');
      w.helpAt=m.slot;s.counter.aid++;text='搭了把手，'+done;
    }else return fail('请选择停工、复工或搭把手');
    m.seq++;save();
    return {ok:true,text};
  }
  function setup(m){
    if(!initialize(m))return false;
    climate(m,new Date(m.slot*STEP).getHours(),weatherAt(m.slot*STEP));
    for(const id of timers)stockAge(m,id);
    return true;
  }
  function bind(api){
    ({STEP,room,produce,quantity,unload,save,pending,currentCity,weatherAt}=api);
    return {step,setup,available,take,received,sea,blocked,ecology:{snapshot,worker,act}};
  }
  PP.PORT_ECONOMY={bind,resources,initial:()=>Object.fromEntries(kinds.map(k=>[k,stores[k][2]]))};
})();
