// 澄湾的物资、居民和码头使用同一份城市账。世界时钟按刻推进，离城后照常运转。
// 交易和委托同时修改原有的小鱼干、物品或家具所有权。游戏存档仍只有一份。
(function(){
  'use strict';
  const PP=window.PP, EC=PP.econ, {goods,nodes,chain}=PP.METRO_GOODS;
  const STEP=15*60*1000, MAX_STEPS=96, CRATES=32, MAX_LOAN=6, CUP='d_fruitcup';
  const save=()=>PP.save?.soon(), here=()=>PP.isle?.dest?.()==='metro';
  const clamp=(n,max)=>Math.min(max,Math.max(0,n));
  const day=d=>d.getFullYear()*10000+(d.getMonth()+1)*100+d.getDate();
  const nextAt=m=>(m.slot+1)*STEP;
  const toSeason=d=>PP.season?.(d)||'summer';
  const slot=()=>Math.floor(Date.now()/STEP);
  const named=Object.create(null), numbered=Object.create(null), sites=[];
  function add(pk,id,name,person,role,start,end,hello){
    const point={pk,id,name,person,role,start,end,hello,items:Object.values(goods).filter(g=>g.shop===id)};
    sites.push(point);named[id]=point;numbered[pk]=point;
  }
  add(7400,'market','潮汐生鲜','阿芸','生鲜店主',6,20,'果筐底垫了软纸，桃子轻轻拿。今天的牛奶在冷柜里。');
  add(7401,'bakery','麦灯烘焙','成叔','面包师',6,19,'刚翻开一袋麦粉。要听听一颗麦子怎么变成面包吗？');
  add(7402,'garden','叶舟花房','小棠','园艺师',8,19,'春播前先看种袋。也有不用籽、只靠一小块茎就能长大的作物。');
  add(7403,'works','经纬工房','织原','木作与织物匠人',9,20,'木头的年轮、纱线的捻度，都会留在你的新家里。');
  add(7404,'pier','蓝港驿站','海宁','港务员',5,21,'鱼饵在左，货运在右。城里每只周转箱都在这儿洗过再出发。');
  add(7405,'civic','澄湾公所','闻川','市民服务员',8,18,'一座城要喝水、用电、吃饭。这里能看见它今天的开销。');
  add(7410,'courier','港湾快递','阿行','投递员',7,20,'帮我顺路捎一箱吧。送到指定店里的柜台，货款由城里结。');
  add(7411,'neighbour','街坊菜篮','辛姨','社区采购员',7,19,'菜篮里还缺一样东西。家里正好有的话，就给邻居们匀一份吧。');
  const homeItems=['freshmilk','d_milkbread','s_potato','kit_oak','bait_lure','kit_glass'];
  for(const [n,b] of sites.slice(0,6).entries()){
    const id='after_'+b.id;
    add(7412+n,id,b.person,b.person,b.role,b.end,b.end+1,b.hello);
    Object.assign(named[id],{home:b.id,story:homeItems[n],portrait:b.id});
  }
  add(7418,'tourist','小夏','小夏','摄影爱好者',8,21,'跟着光走，我找到了一处能把塔楼和海面都装进去的角度。');
  add(7419,'cleaner','老乔','老乔','环卫员',5,11,'退潮后石缝里常会留下包装。把周转箱还到我这儿，也能少跑一趟。');
  named.tourist.story='d_fruitcup';named.cleaner.story='plant';
  const site=k=>(typeof k==='number'||typeof k==='string')?(numbered[k]||named[k]):undefined;
  const staffed=(k,h=new Date(Date.now()).getHours())=>{
    const a=site(k);
    if(!a)return false;
    if(a.home)return h===site(a.home).end||h===({market:5,bakery:5,garden:6,civic:7})[a.home];
    return h>=a.start&&h<a.end||a.id==='cleaner'&&h>=15&&h<20;
  };
  const label=k=>{
    const p=site(k);if(!p)return '';
    if(p.pk>=7412)return p.person+' · 聊一聊';
    if(p.pk>=7410)return p.person+' · '+(p.pk===7410?'帮忙送货':'街坊采购');
    return p.name+' · '+(staffed(k)?'找'+p.person:p.pk===7405?'自助服务':'自助取货');
  };
  const shops=sites.filter(p=>p.items.length);
  const ids=shops.flatMap(p=>p.items.map(g=>g.id));
  const paths=ids.map(k=>goods[k]);
  const resources={
    seed:['谷蔬与种苗',90],orchard:['鲜果与花蜜',44],herd:['畜牧原料',34],
    wood:['林场木材',24],earth:['陶土与园土',20],river:['水产',16],
    water:['水库',70],power:['储能站',80]
  };
  const cap=k=>resources[k][1];
  const projects={
    solar:['工房屋顶光伏','经纬工房的屋顶光伏并入街区电网。晴朗白天，每级每刻多储 1 格电。','works'],
    water:['花房集雨罐','叶舟花房分流屋面雨水，用于园艺灌溉。降雨时，每级每刻额外储 2 格水。','garden'],
    ferry:['潮光号快线','把部分货运交给电动渡船，每级每刻可让 1 箱货提前一刻抵店，补给艇航程缩短 7 秒，二级后还省 1 格电。','pier']
  };
  // 分清一次开工用的水电、按产量消耗的原料和从架上取用的半成品。
  // 已经从到货批次领过料的配方不再扣来源图的根资源。其他工艺仍用整批估算。
  const cost=Object.create(null);
  for(const g of paths){
    const fixed=g.recipe?.batch||{power:chain(g.id).length>7?3:2};
    if(!g.recipe)for(const r of g.resources)if(!g.perUnit?.[r])fixed[r]=1;
    cost[g.id]={fixed:Object.entries(fixed),units:Object.entries(g.perUnit||{}),
      take:Object.entries(g.recipe?.take||{}),reserve:g.recipe?.reserve||0,power:fixed.power};
  }
  const weatherAt=at=>PP.env?.weatherAt?.(at,'metro')||PP.env?.get?.()?.weather||{kind:'clear'};
  const raining=w=>/rain|storm|sleet|drizzle/.test(w);
  const initMap=f=>Object.fromEntries(ids.map((k,i)=>[k,f(k,i)]));
  const newStats=date=>({date,produced:0,served:0,missed:0,sold:0,reused:0,paid:0,
    processed:0,picked:0,watered:0,cut:0,landed:0,eaten:0,bought:0,spread:0});
  // 公共果园的地块与玩家自留地独立。下列计数只跟踪实际到货、领料、鲜切和还田。
  const newGrove=()=>({wet:8,bees:4,growth:0,ripe:0,picked:0,used:0,cut:0,
    scraps:0,curing:[],mulch:0,spread:0,lastCut:null,lastDelivery:null});
  const needs=['wheat','carrot','pear','freshmilk','breadflour','corn','combedwool','berry','tomato','potato'];
  function request(m){
    const b=Math.floor(m.slot/16);
    if(m.request&&m.request.period>=b)return;
    const list=needs.slice(b%needs.length).concat(needs.slice(0,b%needs.length));
    const id=list.sort((a,z)=>(m.stock[a]-m.want[a])-(m.stock[z]-m.want[z]))[0];
    m.request={id,period:b,done:false};
  }
  function fresh(s){
    const d=new Date(s*STEP);
    const m={v:1,slot:s,seq:1,season:toSeason(d),sky:weatherAt(s*STEP).kind,day:newStats(day(d)),grove:newGrove(),
      stock:initMap((k,i)=>goods[k].cap-2-(i%3)),want:initMap(()=>0),
      pool:Object.fromEntries(Object.keys(resources).map(k=>[k,Math.ceil(cap(k)*.67)])),
      work:[],road:[],dirty:0,boxes:CRATES,totes:0,compost:0,humus:0,
      carry:null,freightAfter:0,request:null,stamps:{},ledger:[],merit:0,projects:{solar:0,water:0,ferry:0},
      life:{spent:0,earned:0,freight:0,returns:0,orders:0,grounds:0}
    };
    request(m);
    return m;
  }
  function put(m,k,n){m.pool[k]=clamp(m.pool[k]+n,cap(k));}
  function quantity(m,id,limit){
    if(!m.boxes||limit<=0)return 0;
    const {fixed,units,take,reserve}=cost[id];
    for(const [k,n] of fixed)if(m.pool[k]<n)return 0;
    for(const [k,n] of units)limit=Math.min(limit,Math.floor(m.pool[k]/n));
    for(const [k,n] of take)limit=Math.min(limit,Math.floor((m.stock[k]-reserve)/n));
    return Math.max(0,limit);
  }
  function incoming(m,id){
    return m.work.concat(m.road).reduce((sum,b)=>sum+(b.id===id?b.n:0),m.carry?.id===id?m.carry.n:0);
  }
  function room(m,id){return goods[id].cap-m.stock[id]-incoming(m,id);}
  function produce(m,id,size){
    const n=quantity(m,id,Math.min(size,room(m,id)));if(!n)return null;
    const {fixed,units,take}=cost[id],g=m.grove;
    for(const [k,v] of fixed){m.pool[k]-=v;if(k==='orchard')g.used+=v;}
    for(const [k,v] of units){m.pool[k]-=v*n;if(k==='orchard')g.used+=v*n;}
    for(const [k,v] of take){m.stock[k]-=v*n;m.day.processed+=v*n;}
    m.boxes--;m.day.produced+=n;
    if(id!==CUP)return {id,n};
    g.cut+=n;m.day.cut+=n;
    // 四份果皮拌成一堆，在有盖的堆肥箱里熟化。与取走成品的时刻无关。
    g.scraps+=n;
    if(g.scraps>=4){
      g.curing.push({ready:m.slot+4,n:Math.floor(g.scraps/4)});
      g.scraps%=4;
    }
    g.lastCut={at:m.slot,n};
    return {id,n,cut:m.slot};
  }
  function unload(m,b){
    m.stock[b.id]+=b.n;
    m.want[b.id]=Math.max(0,m.want[b.id]-b.n);
    if(b.id===CUP){
      m.day.landed+=b.n;
      m.grove.lastDelivery={at:m.slot,n:b.n,cut:b.cut};
    }
    m.dirty++;
  }
  // 半小时一轮。露地和温棚共同供应居民，原料先在枝上成熟，有库容时才采收。
  // wet、bees 是土壤蓄水和近来授粉活跃度的相对刻度。果蜜池按可分装份数计。
  function orchard(m,h,weather,soil){
    const g=m.grove,{kind:w,temp=18,wind=0}=weather;
    const light=h>=7&&h<18;
    const rain=(PP.env?.rainMM?.(w)??(raining(w)?10:0))*(w==='sleet'?0.5:1);
    const wet=rain>0&&!/snow/.test(w);
    if(wet)g.wet=Math.min(12,g.wet+(rain>=10?2:1));
    else if(light)g.wet=Math.max(0,g.wet-(temp>28||wind>=2?2:1));
    if(light&&g.wet<4&&m.pool.water>2){
      m.pool.water--;m.day.watered++;g.wet+=3;
    }
    if(light){
      const flying=!wet&&!/snow|storm/.test(w)&&temp>=10&&temp<=34&&wind<3;
      g.bees=clamp(g.bees+(flying?1:-1),8);
    }
    while(g.curing.length&&g.curing[0].ready<=m.slot)g.mulch+=g.curing.shift().n;
    // 光照、温度、前期蜂访决定下一批果实的成熟速度。霜冻或酷暑时温棚需要额外供电。
    if(light&&g.ripe<16){
      const shelter=temp<6||temp>36;
      const canGrow=!shelter||m.pool.power>=3;
      if(canGrow){
        if(shelter)m.pool.power--;
        const feed=Math.min(1,g.mulch);
        g.mulch-=feed;g.spread+=feed;m.day.spread+=feed;
        const pace=5+(m.season==='autumn'?2:m.season==='winter'?0:1)+(g.bees>=4?2:0);
        g.growth+=g.wet<3?1:pace+3*soil;
        g.growth+=4*feed;
        const ripe=Math.min(16-g.ripe,Math.floor(g.growth/4));
        g.ripe+=ripe;g.growth-=ripe*4;
      }
    }
    if(h>=6&&h<20){
      const n=Math.min(g.ripe,4,cap('orchard')-m.pool.orchard);
      g.ripe-=n;g.picked+=n;m.day.picked+=n;
      m.pool.orchard+=n;
    }
  }
  function renew(m,h,weather){
    const w=weather.kind;
    // 屋顶日照、城市电网、上游来水。阴雨天发电少，水库补给多。
    const light=h>=7&&h<18, wet=raining(w);
    const peak=h>=17&&h<21;
    put(m,'power',5+(light?(wet?0:/clear|sun/.test(w)?5+m.projects.solar:2):0)-(peak?3:2));
    put(m,'water',(wet?5+m.projects.water*2:m.season==='summer'?2:3)-(peak?2:1));
    if(m.dirty&&m.pool.water&&m.pool.power){
      const load=Math.min(m.dirty,5);
      m.dirty-=load;m.boxes+=load;m.day.reused+=load;
      put(m,'water',-1);put(m,'power',-1);
    }
    // 菜叶、果皮和送来的咖啡渣先收集，隔一段时间才作为有机肥回到种苗圃。
    if(m.slot%2===0){
      const soil=Math.min(2,m.humus);m.humus-=soil;
      put(m,'seed',(m.season==='winter'?2:3)+soil);
      orchard(m,h,weather,soil);
      put(m,'herd',1);
    }
    if(m.slot%4===0){
      m.humus+=Math.floor(m.compost/4);
      m.compost%=4;
    }
    if(m.slot%4===0){
      put(m,'wood',1);put(m,'earth',1);
      if(!/storm|heavyrain/.test(w))put(m,'river',1);
    }
  }
  function consume(m,id){
    const g=goods[id];
    if(m.stock[id]){
      m.stock[id]--;m.day.served++;
      // 蜜盏的果皮在鲜切时已经收集。吃掉或买回成品时不再重复获得一份。
      if(id===CUP)m.day.eaten++;
      else if(g.shop==='market'||g.shop==='bakery')m.compost=Math.min(12,m.compost+1);
    }else{
      m.want[id]=Math.min(6,m.want[id]+1);m.day.missed++;
    }
  }
  function demand(m,h){
    // 按早市、通勤、晚饭和夜班组成当刻的购物清单。用时段编号选品，重开不能重抽。
    const market=named.market.items, bakery=named.bakery.items;
    const pick=(list,offset=0)=>list[(m.slot+offset)%list.length].id;
    if(h>=6&&h<22){
      consume(m,pick(market));consume(m,pick(bakery,2));
      if(h<10||h>=17&&h<20)consume(m,pick(market,7));
      if(h<10)consume(m,['d_milkbread','freshmilk','henegg','beansMedium'][m.slot%4]);
      const group=m.slot%3===0?'pier':m.slot%3===1?'garden':'works';
      const table=named[group].items;consume(m,table[Math.floor(m.slot/3)%table.length].id);
    }else if(m.slot%2===0)consume(m,pick(bakery));
  }
  function restock(m,h){
    // 预留玩家正在运送的部分，工厂不会拿同一份缺货单再发一车。
    const pending=Object.create(null);
    for(const b of m.work.concat(m.road,m.carry||[]))pending[b.id]=(pending[b.id]||0)+b.n;
    const missing=k=>goods[k].cap-m.stock[k]-(pending[k]||0);
    const urgent=k=>missing(k)/goods[k].cap+m.want[k]*.2;
    const orders=ids.filter(id=>missing(id)>=Math.min(4,goods[id].cap-1)).sort((a,b)=>urgent(b)-urgent(a));
    let slots=(h>=5&&h<21)?3:1;
    for(const id of orders){
      const batch=produce(m,id,goods[id].own?2:4);
      if(batch){m.work.push(batch);if(!--slots)break;}
    }
  }
  // 驾驶台调出一艇补给。货物直接占用全市同一批原料、周转箱和货架余量。
  // 快艇是 road 中有到港时刻的批次，跨整刻和离线回来都只卸一次。
  const manifestTickets=new WeakSet();
  const activeBoat=m=>m.road.find(batch=>batch.sail);
  function landBoat(m,b){
    unload(m,b);
    if(b.sail){m.lastBoat={id:b.id,n:b.n,at:b.until};m.seq++;}
  }
  function berth(pk){
    const f=PP.isle?.fpState?.(),s=PP.METRO3D?.find(pk);
    return here()&&f&&s&&!f.air&&!f.swim&&Math.hypot(f.q.u-s.u,f.q.v-s.v)<=3.95&&Math.abs(f.q.z-s.z)<=3.5;
  }
  const boatCost=m=>m.projects.ferry>=2?1:2;
  const sailingTime=m=>1000*(46-7*Math.min(2,m.projects.ferry));
  function manifest(){
    if(!berth(7420))return null;
    const m=tick();if(!m||pending())return null;
    const boat=activeBoat(m),charge=boatCost(m),seconds=sailingTime(m)/1000;
    const items=[];
    if(!boat){
      for(const id of ids){
        const g=goods[id],available=room(m,id);
        const n=quantity(m,id,Math.min(available,3)),plan=cost[id];
        if(g.own||!n||plan.power+charge>m.pool.power)continue;
        const parts=plan.fixed.map(([k,v])=>[resources[k][0],v]);
        for(const [k,v] of plan.units)parts.push([resources[k][0],v*n]);
        for(const [k,v] of plan.take)parts.push([goods[k].name,v*n]);
        items.push({id,name:g.name,n,amount:m.stock[id],capacity:g.cap,
          to:named[g.shop].name,pk:named[g.shop].pk,priority:available/g.cap+m.want[id]*.2,
          parts});
      }
      items.sort((a,b)=>b.priority-a.priority||a.amount-b.amount);
    }
    const v=Object.freeze({m,seq:m.seq,slot:m.slot,charge,seconds,items,boat});
    manifestTickets.add(v);
    return v;
  }
  function launch(v,id){
    if(!berth(7420))return failure('请回到潮光号的驾驶台');
    if(!manifestTickets.has(v)||tick()!==v.m||v.seq!==v.m.seq||v.slot!==v.m.slot)
      return failure('舱单有更新，请再选一遍');
    const m=v.m;
    if(activeBoat(m))return failure('补给艇还在途中');
    const live=manifest()?.items.find(q=>q.id===id);
    if(!live||!v.items.some(q=>q.id===id&&q.n===live.n))return failure('货架或原料刚有变化，请重新装货');
    const pack=produce(m,id,live.n);
    if(!pack)return failure('没有可用的原料或周转箱');
    put(m,'power',-boatCost(m));
    const sail=Date.now(),until=sail+sailingTime(m);
    m.road.push({...pack,sail,until});
    log(m,'launch',id,live.n,0);
    return {ok:true,text:'补给艇出港 · '+live.to+' 等待收货',until};
  }
  // 贝雕的五枚簧片可留下八音短句。它只改变这座雕塑的回声与光色。
  function setChime(notes){
    if(!berth(7421)||!Array.isArray(notes)||notes.length>8)return false;
    for(const n of notes)if(!Number.isInteger(n)||n<0||n>4)return false;
    const m=tick();if(!m||pending())return false;
    if(notes.length)m.chime=notes.slice();
    else delete m.chime;
    save();return true;
  }

  function step(m,s){
    const at=s*STEP,d=new Date(at),date=day(d),h=d.getHours(),climate=weatherAt(at);
    if(date>m.day.date)m.day=newStats(date);
    m.slot=s;m.season=toSeason(d);m.sky=climate.kind;m.seq++;
    const ships=[];
    for(const batch of m.road){
      if(batch.sail&&batch.until>s*STEP)ships.push(batch);
      else landBoat(m,batch);
    }
    m.road=m.work;m.work=[];
    for(let i=0;i<m.projects.ferry&&m.road.length;i++)unload(m,m.road.shift());
    if(ships.length)m.road.push(...ships);
    renew(m,h,climate);demand(m,h);restock(m,h);request(m);
  }
  // 追时任务只存在内存中，存档始终停在一个完整时刻。关档时完成旧时段，
  // 意外中断则从已保存的 slot 续算。换档、重复唤醒都不会让旧回调再发一次货。
  const jobs=new WeakMap(),currentCity=()=>PP.G?.save?.econ?.metro;
  function pending(){
    const m=currentCity(),job=jobs.get(m);
    return job?Math.max(0,Math.floor(job.at/STEP)-m.slot):0;
  }
  function run(m,job,flush){
    if(jobs.get(m)!==job)return;
    if(m!==currentCity()){jobs.delete(m);return;}
    const target=Math.floor(job.at/STEP);
    const split=!flush&&typeof window.setTimeout==='function'&&window.performance?.now;
    const started=split&&window.performance.now();
    let n=0;
    while(m.slot<target){
      step(m,m.slot+1);n++;
      if(split&&m.slot<target&&(n>=MAX_STEPS||n%8===0&&window.performance.now()-started>=4)){
        window.setTimeout(()=>run(m,job,false),0);
        return;
      }
    }
    jobs.delete(m);
    const boat=activeBoat(m);
    if(boat&&job.at>=boat.until){
      m.road.splice(m.road.indexOf(boat),1);landBoat(m,boat);
    }
    save();
  }
  function advance(at=Date.now(),flush=false){
    // 预览、后台时钟和空白档不能创建城市。保留未来版本数据。
    const m=currentCity();
    if(m?.v!==1||!Number.isSafeInteger(m.slot)||!Number.isFinite(at)||
        !Number.isFinite(+new Date(at))||!m.day||!m.stock||!m.pool||!Array.isArray(m.road))return null;
    const active=jobs.get(m);
    if(active){
      active.at=Math.max(active.at,at);
      if(flush)run(m,active,true);
      return m;
    }
    const s=Math.floor(at/STEP);
    let changed=false;
    if(!m.grove){
      m.grove=newGrove();m.day={...newStats(m.day.date),...m.day};changed=true;
    }
    // 早期坏档里的负值、零和 1970 年时间原点不代表离线了几十年。
    // 只重新锚定时钟，保留现有库存和在途批次。正常的系统回拨则原样等待。
    if(m.slot*STEP<Date.UTC(1971,0,1)&&at>=Date.UTC(1971,0,1)){
      const d=new Date(at);
      m.slot=s;m.day=newStats(day(d));m.sky=weatherAt(at).kind;m.season=toSeason(d);
      m.seq++;request(m);changed=true;
    }
    if(s>m.slot||activeBoat(m)?.until<=at){
      const job={at};jobs.set(m,job);run(m,job,flush);
    }else if(changed)save();
    return m;
  }
  function tick(){
    if(!here())return null;
    const e=EC.E();if(!e)return null;
    if(!e.metro){e.metro=fresh(slot());save();}
    return advance();
  }
  // 价格以小鱼干为单位，售后在旧背包卖回不可套利。
  function trade(m,id){
    const g=goods[id];if(!g)return null;
    const p=m.stock[id],inSeason=g.seasons?.includes(m.season);
    const scarce=p<=2||m.want[id]>0;
    const delta=g.fixed?0:scarce?Math.max(1,Math.round(g.price*.15)):p>=g.cap-1&&inSeason?-1:0;
    const unit=Math.max(1,EC.ITEMS[id].sell||0,g.price+delta);
    return {unit,trend:unit-g.price,inSeason:!!inSeason,stock:p,arriving:incoming(m,id)};
  }
  // 供货手记读同一笔账。当前可开工数量已经扣除了货架预留和所有在途占位。
  function fruitStatus(m){
    const {take,fixed,reserve}=cost[CUP];
    const space=room(m,CUP),n=quantity(m,CUP,Math.min(4,space));
    const inputs=take.map(([id,unit])=>({id,name:goods[id].name,unit,stock:m.stock[id],arriving:incoming(m,id)}));
    const missing=inputs.filter(a=>a.stock<reserve+a.unit).map(a=>a.name);
    for(const [k,v] of fixed)if(m.pool[k]<v)missing.push(k==='water'?'清水':'电力');
    if(!m.boxes)missing.push('干净的周转箱');
    const making=m.work.reduce((sum,b)=>sum+(b.id===CUP?b.n:0),0);
    const curing=m.grove.curing.reduce((sum,b)=>sum+b.n,0);
    return {n,inputs,missing,making,curing,shipping:incoming(m,CUP)-making,stock:m.stock[CUP],space};
  }
  // UI 只拿到本次访问的报价。跨时段、换档、快速连按或离城后旧报价失效。
  const tickets=new WeakSet();
  function view(pk){
    const p=site(pk),m=p&&tick();if(!m)return null;
    const v=Object.freeze({p,m,slot:m.slot,seq:m.seq});tickets.add(v);
    return v;
  }
  function expired(v){
    if(!here())return '回到澄湾市再办理吧';
    if(!tickets.has(v)||v.m!==tick())return '柜台已更新，请核对后再操作';
    if(pending())return '港口正在核对离开期间的到货，请稍候';
    if(v.seq!==v.m.seq||v.slot!==v.m.slot)return '柜台已更新，请核对后再操作';
    return '';
  }
  const failure=why=>({ok:false,why});
  function log(m,event,id,n,amount){
    m.seq++;
    if(amount>0)m.life.earned+=amount;else m.life.spent-=amount;
    if(event==='order'||event==='drop'||event==='stamp'||event==='grounds')m.merit++;
    if(event==='boxes')m.merit+=Math.floor(m.life.returns/3)-Math.floor((m.life.returns-n)/3);
    m.ledger.unshift({at:Date.now(),event,id,n,amount});
    if(m.ledger.length>12)m.ledger.length=12;
    save();
    if(typeof CustomEvent==='function'&&window.dispatchEvent){
      window.dispatchEvent(new CustomEvent('desktopia:metro',{detail:{seq:m.seq,event,id,n,amount}}));
    }
  }
  function quote(v,id,n=1){
    const why=expired(v);if(why)return failure(why);
    const {m,p}=v,g=goods[id],e=EC.E();
    if(!g||g.shop!==p.id)return failure('请到对应的店内柜台选购');
    if(!Number.isInteger(n)||n<1||n>g.cap||g.own&&n!==1)return failure('请重新选择数量');
    const {unit,stock}=trade(m,id),total=n*unit;
    const owned=g.own?Number(!!e.owned[id]):(e.bag[id]||0);
    const reason=g.own&&owned?'已拥有':!stock?'正在补货':stock<n?'货架上只有 '+stock+' 份':
      !Number.isSafeInteger(e.fish)||e.fish<0?'余额不可用':e.fish<total?'还差 '+(total-e.fish)+' 小鱼干':
      !Number.isSafeInteger(owned+n)||owned<0?'背包数量异常':'';
    return {ok:!reason,why:reason,total,unit,stock,owned};
  }
  function buy(v,id,n=1){
    const q=quote(v,id,n);if(!q.ok)return q;
    return sellAt(EC.E(),v.m,id,n,q.total);
  }
  // 首访前各地商贩各带一箱，可在同类货物中混选。进城后统一从实际货架取货，
  // 不再另发首箱。售罄必须等货抵店，商贩不截走途中或玩家手里的货。
  const firstBoxes={
    garden:{size:6,name:'田边种箱',hint:'去澄湾市补货，也可用自留种'},
    coffee:{size:6,name:'咖啡角首箱',hint:'去澄湾市补货，或去咖啡园、牧场取材'},
    brook:{size:6,name:'听瀑亭首箱',hint:'去澄湾市补货，也能用空钩'}
  };
  const offers=new WeakMap();
  const hhmm=ms=>{
    const d=new Date(ms);
    return String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0');
  };
  function arriveAt(m,id){
    const next=nextAt(m);
    let eta=Infinity;
    for(const b of m.road)if(b.id===id)eta=Math.min(eta,b.sail?b.until:next);
    for(let j=0;j<m.work.length;j++)if(m.work[j].id===id)
      eta=Math.min(eta,j<m.projects.ferry?next:next+STEP);
    return Number.isFinite(eta)?eta:null;
  }
  // 只读报价不会创建背包、城市、首箱或触发时钟。手记在远处也可以查价。
  function quickQuote(channel,id){
    const e=PP.G?.save?.econ,m=e?.metro,g=goods[id];
    if(typeof id!=='string'||!g||g.pickup!==channel||!Object.hasOwn(firstBoxes,channel))return null;
    const first=firstBoxes[channel],used=e?.firstBox?.[channel]??0;
    const cityReady=m?.v===1&&m.stock&&m.want&&m.pool&&m.road&&m.work;
    const waiting=!!m&&(!cityReady||pending()>0);
    const supply=cityReady&&!waiting?trade(m,id):null;
    const unit=supply?.unit??g.price;
    const arriving=Number.isSafeInteger(supply?.arriving)&&supply.arriving>0?supply.arriving:0;
    const validBox=!e?.firstBox||typeof e.firstBox==='object'&&!Array.isArray(e.firstBox);
    const initial=validBox&&Number.isSafeInteger(used)&&used>=0?Math.max(0,first.size-used):0;
    const validStock=!supply||Number.isSafeInteger(supply.stock)&&supply.stock>=0&&supply.stock<=g.cap;
    const stock=m?(validStock&&supply?supply.stock:0):initial;
    const eta=arriving?arriveAt(m,id):null;
    const source=m?site(g.shop).name:first.name;
    const amount=e?.bag?.[id]??0;
    let why='',short=unit+' 小鱼干 · '+(m?'余 ':'箱余 ')+stock;
    if(waiting){
      why=cityReady?'等澄湾核完到货再买':'暂时读不到澄湾货架';
      short='等澄湾核货';
    }else if(!Number.isSafeInteger(unit)||unit<1||!validStock){
      why=short='库存待核对';
    }else if(!stock){
      if(!m){why='首箱已用完，'+first.hint;short='首箱已空，去澄湾';}
      else if(eta){why=source+'有 '+arriving+' 份在途，首批约 '+hhmm(eta)+' 抵店';short=hhmm(eta)+' 到货';}
      else if(arriving){why='先把手里的货送到'+source;short='等你送货';}
      else{why=source+'暂时售罄，'+hhmm(nextAt(m))+' 再看补货';short='售罄，稍后再看';}
    }else if(!Number.isSafeInteger(e?.fish)||e.fish<0){
      why=short='余额不可用';
    }else if(e.fish<unit){
      why='还差 '+(unit-e.fish)+' 小鱼干，可卖出多余收成';short='还差 '+(unit-e.fish)+' 小鱼干';
    }else if(!Number.isSafeInteger(amount)||amount<0||!Number.isSafeInteger(amount+1)){
      why=short='背包数量异常';
    }
    const q=Object.freeze({id,channel,ok:!why,why,short,source,first:!m,stock,arriving,eta,unit});
    offers.set(q,{owner:PP.G?.save,e,m,seq:m?.seq,slot:slot(),used,amount,cash:e?.fish});
    return q;
  }
  function quickChanged(q){
    const a=offers.get(q),e=PP.G?.save?.econ;
    return !a||a.owner!==PP.G?.save||a.e!==e||a.m!==e?.metro||a.seq!==e?.metro?.seq||
      a.used!==(e?.firstBox?.[q.channel]??0)||a.slot!==slot()||a.cash!==e?.fish||
      a.amount!==(e?.bag?.[q.id]??0);
  }
  function quickBuy(q,plot){
    const a=offers.get(q),changed='货架已更新，请再选一次';
    if(!a)return failure(changed);
    // 一张报价只允许确认一次。失败也须重新检查物品、余额和到货时间。
    const {channel,id}=q,dest=PP.isle?.dest?.();
    if(!PP.G?.isle||dest!==(channel==='coffee'?null:channel)){
      offers.delete(q);return failure('请回到取货处');
    }
    if(a.m===currentCity()&&a.m)advance();
    const stale=quickChanged(q);offers.delete(q);
    if(stale)return failure(changed);
    if(!q.ok)return failure(q.why);
    const live=quickQuote(channel,id);
    if(!live?.ok)return failure(live?.why||changed);
    if(live.unit!==q.unit||live.stock!==q.stock)return failure(changed);
    if(channel==='garden'&&(!Number.isInteger(plot)||plot<0||plot>=6||a.e.farm[plot]||EC.has(id)))
      return failure('菜地或背包变了，请重新选种');
    return sellAt(a.e,a.m,id,1,q.unit,channel,plot);
  }
  function sellAt(e,m,id,n,total,channel,plot){
    const g=goods[id];
    // 先确认收货，种子直接落地。扣款、出库、借箱与交易记录只在成功后发生。
    if(g.own)e.owned[id]=1;
    else if(!EC.give(id,n))return failure('背包未能收下，未扣款');
    if(channel==='garden'&&!EC.plant(plot,id)){
      EC.give(id,-1);
      return failure('播种未完成，未扣款');
    }
    e.fish-=total;
    if(!g.own&&g.shop!=='pier')PP.CIV?.tally('buy',n);
    let loan=false;
    if(m){
      m.stock[id]-=n;m.day.sold+=n;
      if(id===CUP)m.day.bought+=n;
      // 当地商贩自带容器，进店批买才能借港口周转箱。
      loan=!channel&&m.boxes>8&&m.totes<MAX_LOAN;
      if(loan){m.totes++;m.boxes--;}
      log(m,channel||'buy',id,n,-total);
    }else{
      const box=e.firstBox||={};
      box[channel]=(box[channel]||0)+n;
      save();
    }
    const where=channel==='garden'?'菜地':g.own?EC.ITEMS[id].kind==='hat'?'装扮栏':'城堡布置目录':'背包';
    return {ok:true,id,n,total,loan,text:g.name+' × '+n+' 已收进'+where};
  }
  function quickUse(v,id){
    const why=expired(v);if(why)return failure(why);
    const g=goods[id],p=PP.F?.main?.();
    if(!g||g.shop!==v.p.id||!EC.has(id)||!p||p.d?.wild)return failure('请先选择一位自己的伙伴');
    const edible=EC.edible(id);
    if(!(edible?EC.feedItem(p,id):EC.offerGift(p,id)))return failure('请按手记上的说明使用');
    log(v.m,edible?'feed':'gift',id,1,0);
    return {ok:true,text:edible?'伙伴吃了'+g.name:'把'+g.name+'送给了伙伴'};
  }

  // 蓝港调度单优先挑缺货的常温货物。接单即从原料、箱子中划走一批，送达时才进入货架。
  function freight(m){
    if(m.carry)return {...m.carry,active:true};
    if(m.freightAfter>m.slot)return {after:m.freightAfter};
    const groups=['market','bakery','garden','works'];
    const offset=Math.floor(m.slot/2)%groups.length;
    const list=groups.slice(offset).concat(groups.slice(0,offset)).flatMap(k=>named[k].items);
    const roomRate=g=>room(m,g.id)/g.cap;
    const item=list.filter(g=>['fruit','dry','seed','fragile'].includes(g.transport)
        &&quantity(m,g.id,room(m,g.id))>0)
      .sort((a,b)=>roomRate(b)-roomRate(a))[0];
    return item?{id:item.id,n:quantity(m,item.id,Math.min(2,room(m,item.id))),active:false}:{after:m.slot+1};
  }
  function tasks(v){
    const {p,m}=v,e=EC.E(),k=p.id,r=m.request,run=freight(m),receive=goods[r.id].shop;
    const to=run.id?goods[run.id].shop:null;
    return {
      run:{...run,to,allowed:!!to&&(run.active?k===to:k==='pier'||k==='courier')},
      order:{...r,to:receive,have:e.bag[r.id]||0,pay:EC.ITEMS[r.id].sell,allowed:!r.done&&(k===receive||k==='neighbour')},
      boxes:{n:m.totes,allowed:k==='pier'||k==='civic'||k==='courier'||k==='cleaner'},
      grounds:{n:e.bag.coffeeGrounds||0,allowed:k==='garden'||k==='civic'}
    };
  }
  function job(v,kind){
    const why=expired(v);if(why)return failure(why);
    const m=v.m,e=EC.E(),{run,order,boxes,grounds}=tasks(v);
    if(!Number.isSafeInteger(e.fish)||e.fish<0||!Number.isSafeInteger(e.fish+32))return failure('余额不可用');
    switch(kind){
      case 'take':{
        if(run.active||!run.allowed)return failure('请到蓝港驿站或找阿行领货');
        const pack=produce(m,run.id,run.n);
        if(!pack)return failure('这批货的原料还没到齐');
        m.carry=pack;log(m,'take',pack.id,pack.n,0);
        return {ok:true,text:'已接货，送去'+site(run.to).name+'柜台'};
      }
      case 'drop':{
        if(!run.active||!run.allowed)return failure('请到收货店铺的柜台签收');
        unload(m,m.carry);m.carry=null;m.freightAfter=m.slot+2;
        e.fish+=3;m.life.freight++;log(m,'drop',run.id,run.n,3);
        return {ok:true,text:site(run.to).name+' 已签收，运费 +3 小鱼干'};
      }
      case 'order':{
        if(!order.allowed||!Number.isSafeInteger(order.have)||order.have<1)return failure('请带齐物资到指定地点');
        EC.give(order.id,-1);e.fish+=order.pay;m.request.done=true;m.life.orders++;
        m.want[order.id]=Math.max(0,m.want[order.id]-1);
        log(m,'order',order.id,1,order.pay);
        return {ok:true,text:'辛姨收到了'+goods[order.id].name+'，+'+order.pay+' 小鱼干'};
      }
      case 'boxes':{
        if(!boxes.allowed||!boxes.n)return failure('没有可归还的周转箱');
        m.dirty+=boxes.n;m.life.returns+=boxes.n;m.totes=0;
        log(m,'boxes',null,boxes.n,0);
        return {ok:true,text:'已还 '+boxes.n+' 只箱，清洗后继续装货'};
      }
      case 'grounds':{
        if(!grounds.allowed||!Number.isSafeInteger(grounds.n)||grounds.n<1)return failure('带一份咖啡渣来吧');
        if(m.compost>10)return failure('收集桶快满了，整点处理后再送来');
        EC.give('coffeeGrounds',-1);m.compost+=2;m.life.grounds++;
        log(m,'grounds','coffeeGrounds',1,0);
        return {ok:true,text:'已将咖啡渣和落叶混合，熟化后送回种苗圃'};
      }
      default:return failure('请选择一项委托');
    }
  }
  function sponsor(v,id){
    const why=expired(v);if(why)return failure(why);
    if(v.p.id!=='civic'||!Object.hasOwn(projects,id))return failure('请到澄湾公所办理');
    const m=v.m,level=m.projects[id],need=(level+1)*3;
    if(level>=2||m.merit<need)return failure('核对可用的社区贡献');
    m.projects[id]++;m.merit-=need;
    log(m,'sponsor',id,need,0);
    return {ok:true,text:projects[id][0]+' 已完成第 '+(level+1)+' 期'};
  }
  // 学徒体验的三道题取自工艺图，最后一步为真实的运输方式。首次学会才签章。
  function lesson(id){
    const g=goods[id];if(!g)return [];
    const list=chain(id),k=Array.from(id).reduce((a,b)=>a+b.charCodeAt(0),0);
    const raw=list[0];
    const allTools=Object.values(nodes).map(n=>n.tool);
    function options(correct,others,seed){
      const a=[correct];
      for(let j=0;j<others.length&&a.length<3;j++){
        const name=others[(j+seed)%others.length];if(!a.includes(name))a.push(name);
      }
      const at=seed%3;
      return a.slice(at).concat(a.slice(0,at));
    }
    const steps=[];
    const first=raw.name;
    steps.push({label:'找源头',title:'先去哪里找'+first+'？',detail:raw.how,answer:raw.place,
      choices:options(raw.place,sites.filter(s=>s.items.length).map(p=>p.name),k+2)});
    const end=list.at(-1);
    steps.push({label:'选工具',title:'在'+end.place+'，'+end.role+'会用哪件工具？',detail:end.how,
      answer:end.tool,choices:options(end.tool,allTools,k+3)});
    steps.push({label:'安排配送',title:'这一批'+g.name+'怎么送到柜台？',detail:g.freight[1],
      answer:g.freight[0],choices:options(g.freight[0],Object.values(PP.METRO_GOODS.services).map(row=>row[0]),k+4)});
    return steps;
  }
  function practice(v,id,answers){
    const why=expired(v);if(why)return failure(why);
    const {p,m}=v,g=goods[id],e=EC.E();
    if(!g||g.shop!==p.id&&p.id!=='civic')return failure('到商品所在店铺或澄湾公所体验');
    const steps=lesson(id);
    if(!Array.isArray(answers)||answers.length!==steps.length||steps.some((q,i)=>q.answer!==answers[i]))return failure('核对手记，重新试一试');
    if(m.stamps[id])return failure('这件物资已经盖过章了');
    if(!Number.isSafeInteger(e.fish)||e.fish<0||!Number.isSafeInteger(e.fish+1))return failure('余额不可用');
    const pay=Number(m.day.paid<3);
    if(pay){e.fish++;m.day.paid++;}
    m.stamps[id]=m.day.date;
    const batch=produce(m,id,2);if(batch)m.work.push(batch);
    log(m,'stamp',id,batch?.n||0,pay);
    return {ok:true,pay,batch:batch?.n||0,text:'手记已盖章'+(batch?'，送出 '+batch.n+' 份补货':'')+(pay?'，+1 小鱼干':'')};
  }
  // 建造和愿望边栏只能读取上次记录，预览不推进时间、不写存档。进城到店时再次核实价格。
  function source(id){
    const g=goods[id];if(!g)return null;
    const {pk,name}=site(g.shop),e=PP.G?.save?.econ,m=e?.metro;
    const q=m?.v===1&&m.stock&&m.want&&!pending()?trade(m,id):null;
    return {id,pk,shop:g.shop,name,owned:g.own?Number(!!e?.owned?.[id]):(e?.bag?.[id]||0),
      price:q?.unit??g.price,available:q?.stock??null,use:g.use};
  }
  let held=null;
  function preselect(id){
    const g=goods[id];held=g?{owner:PP.G?.save,id}:null;
    return !!held;
  }
  function open(pk,go){
    if(!here()||!site(pk)||!PP.METRO_UI)return false;
    const item=held&&held.owner===PP.G?.save&&goods[held.id].shop===site(pk).id?held.id:null;
    const ok=!!PP.METRO_UI.open(pk,go,item);
    if(ok&&item)held=null;
    return ok;
  }
  PP.METRO={manifest,launch,setChime,activeBoat,sites,shops,ids,goods,nodes,chain,site,staffed,label,trade,tick,view,quote,buy,job,tasks,lesson,practice,
    open,source,preselect,quickUse,quickQuote,quickBuy,quickChanged,resources,projects,sponsor,nextAt,advance,pending,fruitStatus,STEP,CRATES,MAX_STEPS};
})();
