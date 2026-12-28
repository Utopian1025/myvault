// 维洛拉的物资、居民和码头使用同一份镇上账。世界时钟按刻推进，离城后照常运转。
// 交易和委托同时修改原有的小鱼干、物品或家具所有权。游戏存档仍只有一份。
(function(){
  'use strict';
  const PP=window.PP, EC=PP.econ, {goods,nodes,chain}=PP.METRO_GOODS;
  const STEP=15*60*1000, MAX_STEPS=96, CRATES=32, MAX_LOAN=6, CUP='d_fruitcup';
  const save=()=>PP.save?.soon(), here=()=>PP.isle?.dest?.()==='metro';
  const day=d=>d.getFullYear()*10000+(d.getMonth()+1)*100+d.getDate();
  const nextAt=m=>(m.slot+1)*STEP;
  const toSeason=d=>PP.season?.(d)||'summer';
  const slot=()=>Math.floor(Date.now()/STEP);
  const named=Object.create(null), numbered=Object.create(null), sites=[];
  function add(pk,id,name,person,role,start,end,hello){
    const locale=PP.VELLORA.get(id);
    const point={pk,id,name:locale?.name||name,person:locale?.person||person,
      sign:locale?.sign||'',local:locale?.local||'',lane:locale?.lane||'',role,start,end,hello,items:Object.values(goods).filter(g=>g.shop===id)};
    sites.push(point);named[id]=point;numbered[pk]=point;
  }
  const shop=(pk,id,role,a,b,text)=>add(pk,id,null,null,role,a,b,text);
  shop(7400,'market','摊主',6,20,'看见屋檐下那条红鱼了吗？那是我外祖父的船徽。今早的牛奶在冰槽里，桃子刚从果园下来。');
  shop(7401,'bakery','面包师',6,19,'我父亲把头一季收的三穗麦钉在炉门上。试试沾着盐花的这一角，趁热。');
  shop(7402,'garden','园艺师',8,19,'钟声一响，西坡就照到太阳了。你那儿向阳吗？我帮你挑种子。');
  shop(7403,'works','木匠兼织工',9,20,'窗下的水轮替我带动纺车。小心这匹刚下机的布，边上的蓝线还没剪。');
  shop(7404,'pier','驿站主人',5,21,'暮星号靠岸了。想去钓鱼，柜上有饵。要捎一箱货，就来找我。');
  shop(7405,'civic','议事厅书记员',8,18,'港口的钟归我上弦，账册也在我这儿。想知道街坊缺什么，就翻翻今日这一页。');
  add(7410,'courier','尼科的货单',null,'驿使',7,20,'我的手推车装不下了。你顺路捎一箱去店里好吗？交到柜台，店主会付你脚钱。');
  add(7411,'neighbour','阿达的菜篮',null,'街坊管事',7,19,'今晚邻里拼一桌，菜篮里还缺一样。家里正好有的话，匀一份给我吧。');
  const homeItems=['freshmilk','d_milkbread','s_potato','kit_oak','bait_lure','kit_glass'];
  for(const [n,b] of sites.slice(0,6).entries()){
    const id='after_'+b.id;
    add(7412+n,id,b.person,b.person,b.role,b.end,b.end+1,b.hello);
    Object.assign(named[id],{home:b.id,story:homeItems[n],portrait:b.id,local:b.local,lane:b.lane});
  }
  add(7418,'tourist',PP.VELLORA.get('tourist').person,null,'旅人',8,21,'从这里举起望远镜，能看见灯塔，也能望见海那头的白崖。');
  add(7419,'cleaner',PP.VELLORA.get('cleaner').person,null,'巡岸人',5,11,'退潮后石缝里常会留下散落的麻绳。把周转箱还到我这儿，也能少跑一趟。');
  named.tourist.story='d_fruitcup';named.cleaner.story='plant';
  const site=k=>(typeof k==='number'||typeof k==='string')?(numbered[k]||named[k]):undefined;
  const staffed=(k,h=new Date(Date.now()).getHours())=>{
    const a=site(k);
    if(!a)return false;
    if(PP.G?.save?.econ?.metro?.port?.staff?.[a.home||a.id]?.paused)return false;
    if(a.home)return h===site(a.home).end||h===({market:5,bakery:5,garden:6,civic:7})[a.home];
    return h>=a.start&&h<a.end||a.id==='cleaner'&&h>=15&&h<20;
  };
  const label=k=>{
    const p=site(k);if(!p)return '';
    if(p.pk>=7412)return p.person+' · 聊一聊';
    if(p.pk>=7410)return p.person+' · '+(p.pk===7410?'帮忙送货':'街坊采购');
    return p.name+' · '+(staffed(k)?'找'+p.person:p.pk===7405?'查阅账簿':'留钱取货');
  };
  const shops=sites.filter(p=>p.items.length);
  const ids=shops.flatMap(p=>p.items.map(g=>g.id));
  const paths=ids.map(k=>goods[k]);
  const {resources}=PP.PORT_ECONOMY;
  const projects={
    solar:['向阳晒棚','工匠在飞梭工坊向阳檐下架起新棚。晴天开窑前，每期可把晒柴时间缩短一刻。','works'],
    water:['花房集雨罐','百合花房分流屋面雨水，用于园艺灌溉。每期将屋檐接雨的面积扩大一半，过滤后才能饮用。','garden'],
    ferry:['轻帆补给','驿站升起引航旗。每期每趟多送 1 箱并先卸 1 箱，补给艇快 7 秒，外海船程短 1 小时。两期后随船的炊事薪炭省 1 捆。','pier']
  };
  // 最后一段工序按实际领料单结算。图上的源头已经随上游的劳动和采收结算。
  const cost=Object.create(null);
  for(const g of paths){
    const r=g.recipe;
    cost[g.id]={fixed:Object.entries(r.batch),units:Object.entries(g.perUnit||{}),
      take:Object.entries(r.take),reserve:r.reserve,out:r.out,typed:r.typed,power:r.batch.power||0};
  }
  const weatherAt=at=>PP.env?.weatherAt?.(at,'metro')||PP.env?.get?.()?.weather||{kind:'clear'};
  const initMap=f=>Object.fromEntries(ids.map(k=>[k,f(k)]));
  // 老镇首次交接的货架。常温货备得多些，鲜货随用随进，家具只放样品和少量现货。
  const firstShelf=k=>{
    const g=goods[k];
    return g.own?3:g.plant?6:Math.min(g.cap-2,['chill','oven','fruit'].includes(g.transport)?7:10);
  };
  const newStats=date=>({date,produced:0,served:0,missed:0,sold:0,reused:0,paid:0,
    processed:0,spoiled:0,picked:0,watered:0,cut:0,landed:0,eaten:0,bought:0,spread:0});
  // 公共果园的地块与玩家自留地独立。下列计数只跟踪实际到货、领料、鲜切和还田。
  const newGrove=()=>({wet:8,bees:4,growth:0,ripe:0,picked:0,used:0,cut:0,
    scraps:0,curing:[],mulch:0,spread:0,lastCut:null,lastDelivery:null});
  // 街坊按真实库存开采购单。背包里有能补上工坊缺口的收成时，阿达也愿意改收一份，
  // 两种交法用同一张单。查价不领货，麦秸、咖啡果壳和未加工的咖啡果都留在田园。
  const origin={
    wheat:'去风车农场收熟麦',breadflour:'在风车农场用石磨磨一份麦子',
    apple:'到花蜜果园摘苹果',pear:'到花蜜果园摘梨',peach:'到花蜜果园摘桃',
    honeyjar:'在花蜜果园取一罐熟蜜',freshmilk:'到向阳牧场喂牛挤奶',
    combedwool:'在向阳牧场给绵羊梳毛',henegg:'去向阳牧场的鸡窝捡蛋',
    coffeeGreen:'去云雾咖啡园采红果，晒干后手摇脱壳'
  };
  const needs=[...Object.keys(origin),...ids.filter(k=>EC.ITEMS[k]?.kind==='crop'&&EC.ITEMS[k].sell&&!origin[k])];
  const uses=Object.fromEntries(needs.map(k=>[k,ids.filter(id=>goods[id].recipe.take[k])]));
  const bid=id=>EC.ITEMS[id].sell||Math.max(1,Math.floor(goods[id].price*.65));
  function shortage(m,id){
    const shelf=m.stock[id]+incoming(m,id),cap=goods[id].cap;
    let score=(cap-shelf)/cap+m.want[id]*.28;
    let product=null,best=-Infinity;
    for(const item of uses[id]||[]){
      const {take,reserve}=cost[item],lack=room(m,item);
      if(lack<1)continue;
      const fit=take.every(([k,n])=>m.stock[k]+(k===id?1:0)>=reserve+n);
      const missing=reserve+goods[item].recipe.take[id]-shelf;
      const weight=m.want[item]+lack/goods[item].cap+(missing>0?.56:0);
      if(weight>best){product=item;best=weight;}
      if(missing===1&&fit&&lack*2>=goods[item].cap)score+=.45;
    }
    return {score,product};
  }
  function request(m){
    const b=Math.floor(m.slot/16);
    if(m.request&&m.request.period>=b)return;
    let score=-Infinity,id=needs[0];
    for(let j=0;j<needs.length;j++){
      const k=needs[(j+b)%needs.length],q=shortage(m,k);
      if(q.score>score){score=q.score;id=k;}
    }
    m.request={id,period:b,done:false};
  }
  function orderAt(m,k,bag){
    const r=m.request,candidate=id=>{
      const to=goods[id].shop;
      return {...r,id,to,have:bag[id]||0,pay:bid(id),allowed:!r.done&&(k===to||k==='neighbour'),
        origin:origin[id]||'在四季菜园种下'+goods[id].name,product:shortage(m,id).product};
    };
    const order=candidate(r.id);let alternate=null;
    if(!r.done&&order.have<1){
      let score=.333;
      for(const id of needs){
        if(!Number.isSafeInteger(bag[id])||bag[id]<1||room(m,id)<1)continue;
        const q=shortage(m,id);
        if(q.score>score){score=q.score;alternate=candidate(id);}
      }
    }
    return {order,alternate};
  }
  // 公仓会混合同品种。记录交货后首批实际动用同类原料的产品，
  // 只以箱号认领加工、发车和签收三个时刻，不虚构这份原料的归属。
  function delivery(m){
    const q=m.harvest;
    if(!q||!goods[q.id])return null;
    const tag=b=>b?.tag===q.tag;
    const name=goods[q.id].name,product=goods[q.product];
    if(!product){
      const to=goods[q.id].shop;
      return {phase:'shelf',to,text:name+'已收，'+site(to).name+'现余 '+m.stock[q.id]+' 份。'};
    }
    const to=product.shop,label=product.name+' × '+q.n;
    const phase=q.arrived?'arrived':tag(m.carry)?'carrying':m.road.some(tag)?'driving':
      m.work.some(tag)?'making':'missed';
    const text=phase==='arrived'?site(to).name+'已收到'+label+'。':
      phase==='carrying'?label+'正由你送到'+site(to).name+'。':phase==='driving'?label+' 已发车。':
      phase==='making'?label+' 已领料，等完工送店。':label+'没有签收记录。';
    return {phase,to,id:q.product,text:name+'交货后，'+text};
  }
  function fresh(s){
    const d=new Date(s*STEP);
    const m={v:1,slot:s,seq:1,season:toSeason(d),sky:weatherAt(s*STEP).kind,day:newStats(day(d)),grove:newGrove(),
      stock:initMap(firstShelf),want:initMap(()=>0),
      pool:PP.PORT_ECONOMY.initial(),
      work:[],road:[],dirty:0,boxes:CRATES,totes:0,compost:0,humus:0,
      carry:null,freightAfter:0,request:null,stamps:{},ledger:[],merit:0,projects:{solar:0,water:0,ferry:0},
      life:{spent:0,earned:0,freight:0,returns:0,orders:0,grounds:0}
    };
    port.setup(m);request(m);
    return m;
  }
  function quantity(m,id,limit){
    if(!m.boxes||limit<=0)return 0;
    const {fixed,units,take,reserve,out,typed}=cost[id];
    for(const [k,n] of fixed)if(m.pool[k]<n)return 0;
    for(const [k,n] of units){
      const remaining=port.available(m,k,k===typed?id:null);
      limit=Math.min(limit,out*Math.floor(remaining/n));
    }
    for(const [k,n] of take)limit=Math.min(limit,out*Math.floor((m.stock[k]-reserve)/n));
    return Math.max(0,limit);
  }
  function incoming(m,id){
    return m.work.concat(m.road).reduce((sum,b)=>sum+(b.id===id?b.n:0),m.carry?.id===id?m.carry.n:0);
  }
  function room(m,id){return goods[id].cap-m.stock[id]-incoming(m,id);}
  function produce(m,id,size){
    const n=quantity(m,id,Math.min(size,room(m,id)));if(!n)return null;
    const {fixed,units,take,typed,out}=cost[id],g=m.grove,rounds=Math.ceil(n/out);
    const bill=m.port.counter;
    for(const [k,v] of fixed)port.take(m,k,v);
    for(const [k,v] of units)port.take(m,k,v*rounds,k===typed?id:null);
    for(const [k,v] of take){
      const num=v*rounds;
      m.stock[k]-=num;m.day.processed+=num;
      bill.processed[k]=(bill.processed[k]||0)+num;
    }
    bill.made[id]=(bill.made[id]||0)+n;
    // 小单不足一炉时仍用一份原料。不能入箱的余料留在工序损耗账里。
    const trim=rounds*out-n;
    if(trim)bill.offcuts[id]=(bill.offcuts[id]||0)+trim;
    m.boxes--;m.day.produced+=n;
    const packed={id,n,at:m.slot,ready:m.slot+goods[id].recipe.ticks};
    const q=m.harvest;
    if(q&&!q.product&&take.some(([k])=>k===q.id)){
      q.product=id;q.n=n;q.made=m.slot;packed.tag=q.tag;
    }
    if(id!==CUP)return packed;
    g.cut+=n;m.day.cut+=n;
    // 四份果皮拌成一堆，在有盖的堆肥箱里熟化。与取走成品的时刻无关。
    g.scraps+=n;
    if(g.scraps>=4){
      g.curing.push({ready:m.slot+4,n:Math.floor(g.scraps/4)});
      g.scraps%=4;
    }
    g.lastCut={at:m.slot,n};
    return {...packed,cut:m.slot};
  }
  function unload(m,b){
    port.received(m,b.id,b.n);m.stock[b.id]+=b.n;
    if(m.harvest&&b.tag===m.harvest.tag)m.harvest.arrived=m.slot;
    m.want[b.id]=Math.max(0,m.want[b.id]-b.n);
    if(b.id===CUP){
      m.day.landed+=b.n;
      m.grove.lastDelivery={at:m.slot,n:b.n,cut:b.cut};
    }
    m.dirty++;
  }
  // 驾驶台调出一艇补给。货物直接占用全镇同一批原料、周转箱和货架余量。
  // 快艇是 road 中有到港时刻的批次，跨整刻和离线回来都只卸一次。
  const manifestTickets=new WeakSet();
  const activeBoat=m=>m.road.find(batch=>batch.sail);
  function receiveBoat(m,at){
    const b=activeBoat(m);
    if(!b||b.until>at||port.sea(m).closed)return;
    m.road.splice(m.road.indexOf(b),1);unload(m,b);
    m.lastBoat={id:b.id,n:b.n,at:Math.max(b.until,m.slot*STEP)};m.seq++;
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
    const sea=port.sea(m);
    if(!boat&&!sea.closed){
      for(const id of ids){
        const g=goods[id],available=room(m,id);
        const n=quantity(m,id,Math.min(available,3)),plan=cost[id];
        if(g.own||g.recipe.ticks>1||!n||plan.power+charge>m.pool.power)continue;
        const parts=plan.fixed.map(([k,v])=>[resources[k][0],v]);
        const rounds=Math.ceil(n/plan.out);
        for(const [k,v] of plan.units)parts.push([resources[k][0],v*rounds]);
        for(const [k,v] of plan.take)parts.push([goods[k].name,v*rounds]);
        items.push({id,name:g.name,n,amount:m.stock[id],capacity:g.cap,
          to:named[g.shop].name,pk:named[g.shop].pk,priority:available/g.cap+m.want[id]*.2,
          parts});
      }
      items.sort((a,b)=>b.priority-a.priority||a.amount-b.amount);
    }
    const v=Object.freeze({m,seq:m.seq,slot:m.slot,charge,seconds,items,boat,sea});
    manifestTickets.add(v);
    return v;
  }
  function launch(v,id){
    if(!berth(7420))return failure('请回到暮星号的驾驶台');
    if(!manifestTickets.has(v)||tick()!==v.m||v.seq!==v.m.seq||v.slot!==v.m.slot)
      return failure('舱单有更新，请再选一遍');
    const m=v.m;
    if(port.sea(m).closed)return failure(port.sea(m).reason);
    if(activeBoat(m))return failure('补给艇还在途中');
    const live=manifest()?.items.find(q=>q.id===id);
    if(!live||!v.items.some(q=>q.id===id&&q.n===live.n))return failure('货架或原料刚有变化，请重新装货');
    const pack=produce(m,id,live.n);
    if(!pack)return failure('没有可用的原料或周转箱');
    port.take(m,'power',boatCost(m));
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
      if(batch.sail)ships.push(batch);
      else unload(m,batch);
    }
    m.road=ships;
    if(ships.length&&!m.port.manual&&!port.blocked(climate)){
      m.port.blocked='';receiveBoat(m,at);
    }
    PP.BIOME?.step(m,climate,h);
    port.step(m,h,climate);
    request(m);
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
      // 跨刻追时先卸下在上一刻内就到港的快艇。否则离线和同一秒在线会错开一餐。
      receiveBoat(m,nextAt(m)-1);
      step(m,m.slot+1);n++;
      if(split&&m.slot<target&&(n>=MAX_STEPS||n%8===0&&window.performance.now()-started>=4)){
        window.setTimeout(()=>run(m,job,false),0);
        return;
      }
    }
    jobs.delete(m);
    receiveBoat(m,job.at);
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
    if(port.setup(m)){
      m.day={...newStats(m.day.date),...m.day};changed=true;
    }
    if(s>m.slot||activeBoat(m)?.until<=at&&!port.sea(m).closed){
      const job={at};jobs.set(m,job);run(m,job,flush);
    }else if(changed)save();
    return m;
  }
  function inhabit(at){
    if(!PP.G?.save?.settings||!Number.isFinite(+new Date(at)))return;
    const e=EC.E();
    if(e.metro?.watershed||e.metro&&e.metro.v!==1)return;
    const birth=PP.ECO.st().rs;
    if(!e.metro)e.metro=fresh(Math.floor(at/STEP));
    if(PP.BIOME.found(e.metro,birth))save();
  }
  function enterTown(){
    const e=EC.E();if(!e)return null;
    if(!e.metro){e.metro=fresh(slot());save();}
    return advance();
  }
  function tick(){return here()?enterTown():null;}
  const regionIds=new Set(['farm','garden','pasture','forest','orchard']);
  function visitRegion(id){
    if(!regionIds.has(id)||!PP.G?.isle||PP.isle?.dest?.()!==id)return null;
    return enterTown();
  }
  // 陶坊只做一件实物样品。手上留着已完工的部分，回到现场可从断点继续。
  // 漂亮的纹样和绳结由作坊另存，换样式不再走领料单。
  const bellParts=['clay','sand','pin'];
  function sampleState(m){
    const s=m?.port;if(!s)return null;
    const stage=s.sample?.stage??0,done=stage===3,next=bellParts[stage]||null;
    const p=m.pool,stock={clay:p.earth,sand:p.sand,pin:p.pin,scrap:s.scrap};
    const amount=k=>Number.isSafeInteger(k)&&k>=0?k:0;
    const intact=(s.tools.hull<42||s.tools.gears<42)?1:0;
    const reserve=next==='clay'&&s.tools.condition<42?1:next==='pin'?intact:0;
    const raw=next==='clay'?'earth':next;
    const used=next==='pin'&&amount(s.scrap)?'scrap':raw;
    const available=used==='scrap'?amount(s.scrap):Math.max(0,amount(p[raw])-reserve);
    let why='',eta=null;
    if(!done&&!available){
      const who=next==='clay'?'potter':next==='sand'?'glazier':'ringer';
      const person=PP.VELLORA.get(who).person;
      const item=next==='clay'?'陶土':next==='sand'?'彩釉砂':'铜环';
      const held=amount(p[raw])&&reserve?'最后一份'+item+'要先留给维修。':'还缺一份'+item+'。';
      const incoming=s.loads.filter(b=>b.k===raw&&b.shipped);
      if(incoming.length){
        eta=Math.min(...incoming.map(b=>b.ready))*STEP;
        why=held+'约 '+hhmm(eta)+' 送到公仓。';
      }else if(s.staff[who].paused)why=held+person+'已停工，搭把手或等复工后再来。';
      else if(next==='pin'&&!p.metal){
        const route=port.sea(m);
        eta=route.load?.metal?route.eta:null;
        why=held+(eta?'外海铜坯约 '+hhmm(eta)+' 到港，再等制铃师开炉。':
          route.closed?route.reason+'。等修船拆下旧铜件，或复航后再来。':'等暮星号换回铜坯，修缮时拆下的旧件也能用。');
      }else if(next==='pin'&&!p.power)why=held+'炉里没炭了，去林边炭窑搭把手。';
      else if(next!=='pin'&&/storm|heavysnow|heavyrain/.test(m.sky))why=held+'河岸不安全，等风雪或急雨过去。';
      else if(next!=='pin'&&s.shore[next==='clay'?'clay':'sand']<1)why=held+'等下一场雨从上游带来新泥砂。';
      else{
        const shift=PP.VELLORA.get(who).start;
        const on=port.ecology.worker(m,who).duty;
        why=held+'找'+person+'搭把手，'+(on?'下一刻再来看看。':'或等早上 '+shift+' 点开工。');
      }
    }
    return {...stock,next,done,stage,available,why,eta,used};
  }
  function makeSample(m,part){
    if(!here()||!PP.G?.isle)return failure('请回到维洛拉港的陶坊');
    if(m!==currentCity()||!m?.port||m.slot!==slot()||pending())return failure('等公仓核好这刻的物料，再接着做');
    const plan=sampleState(m);
    if(plan.done)return failure('风铃已经做好了，可以去作坊换花纹和挂绳');
    if(!plan.next||part!==plan.next)return failure('先把眼前这一道做完');
    if(!plan.available)return failure(plan.why);
    const s=m.port,used=plan.used;
    if(used==='scrap')s.scrap--;else port.take(m,used,1);
    const sample=s.sample||={stage:0,used:[]};
    sample.used.push(used);sample.stage++;sample.at=m.slot;
    const text=part==='clay'?'取一份陶土，捏好铃身':part==='sand'?'用一份彩釉砂，给铃身上色':
      (used==='scrap'?'把旧铜件弯成挂环':'系好铜环')+'，风铃做好了';
    m.seq++;save();
    return {ok:true,text,used,stage:sample.stage,done:sample.stage===3};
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
    for(const [k,v] of fixed)if(m.pool[k]<v)missing.push(k==='water'?'清水':'薪炭');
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
    if(!here())return '回到维洛拉港再办理吧';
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
    garden:{size:6,name:'田边种箱',hint:'去维洛拉港补货，也可用自留种'},
    coffee:{size:6,name:'咖啡角首箱',hint:'去维洛拉港补货，或去咖啡园、牧场取材'},
    brook:{size:6,name:'听瀑亭首箱',hint:'去维洛拉港补货，也能用空钩'}
  };
  const offers=new WeakMap();
  const hhmm=ms=>{
    const d=new Date(ms);
    return String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0');
  };
  function arriveAt(m,id){
    const next=nextAt(m);
    let eta=Infinity;
    for(const b of m.road)if(b.id===id&&(!b.sail||!port.sea(m).closed))eta=Math.min(eta,b.sail?b.until:next);
    if(m.work.length&&!m.port.staff.courier.paused){
      const driver=PP.VELLORA.roster.find(p=>p.id==='courier');
      for(let j=0;j<m.work.length;j++)if(m.work[j].id===id){
        let departure=Math.max(next,(m.work[j].ready||0)*STEP);
        for(let n=0;n<96&&!PP.VELLORA.duty(driver,new Date(departure).getHours());n++)departure+=STEP;
        eta=Math.min(eta,j<m.projects.ferry?departure:departure+STEP);
      }
    }
    return Number.isFinite(eta)?eta:null;
  }
  // 只读报价不会创建背包、城市、首箱或触发时钟。手记在远处也可以查价。
  function quickQuote(channel,id){
    const e=PP.G?.save?.econ,m=e?.metro,g=goods[id];
    if(typeof id!=='string'||!g||g.pickup!==channel||!Object.hasOwn(firstBoxes,channel))return null;
    const first=firstBoxes[channel],used=e?.firstBox?.[channel]??0;
    const cityReady=m?.v===1&&m.stock&&m.want&&m.pool&&m.road&&m.work&&m.port;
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
      why=cityReady?'等维洛拉核完到货再买':'暂时读不到维洛拉货架';
      short='等维洛拉核货';
    }else if(!Number.isSafeInteger(unit)||unit<1||!validStock){
      why=short='库存待核对';
    }else if(!stock){
      if(!m){why='首箱已用完，'+first.hint;short='首箱已空，去维洛拉';}
      else if(eta){why=source+'有 '+arriving+' 份在途，首批约 '+hhmm(eta)+' 抵店';short=hhmm(eta)+' 到货';}
      else if(arriving&&m.carry?.id===id){why='先把手里的货送到'+source;short='等你送货';}
      else if(arriving){why='驿站暂缓配送，复工或复航后再来看看';short='暂缓配送';}
      else if(m.port.staff[g.recipe.worker].paused){why='工坊停工了，可到港里帮忙';short='工坊停工';}
      else if(channel==='coffee'&&id!=='coffeeDairy'&&!m.pool.beans&&!m.stock.coffeeGreen){
        why=(port.sea(m).reason||'等下一班外海货')+'，也可以到自己的咖啡园采果';short='等豆到港';
      }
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
      const sales=m.port.counter.sales;sales[id]=(sales[id]||0)+n;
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

  // 先接已经做完、还在等车的常温货。没有积压时才由玩家在驿站分装新货。
  // 拿走队列里的箱子时不能再从原料仓重复领料，也不能等驿使复工后重复发货。
  function freight(m){
    if(m.carry)return {...m.carry,active:true};
    if(m.freightAfter>m.slot)return {after:m.freightAfter};
    const eligible=g=>g.shop!=='pier'&&['fruit','dry','seed','fragile'].includes(g.transport);
    const waiting=m.work.find(q=>(q.ready??m.slot)<=m.slot&&eligible(goods[q.id]));
    if(waiting)return {id:waiting.id,n:waiting.n,queued:true,active:false};
    const groups=['market','bakery','garden','works'];
    const list=groups.flatMap(k=>named[k].items);
    const roomRate=g=>room(m,g.id)/g.cap;
    const item=list.filter(g=>eligible(g)&&g.recipe.ticks===1
        &&quantity(m,g.id,room(m,g.id))>0)
      .sort((a,b)=>roomRate(b)-roomRate(a))[0];
    return item?{id:item.id,n:quantity(m,item.id,Math.min(2,room(m,item.id))),active:false}:{after:m.slot+1};
  }
  function tasks(v){
    const {p,m}=v,e=EC.E(),k=p.id,run=freight(m);
    const to=run.id?goods[run.id].shop:null;
    return {
      run:{...run,to,allowed:!!to&&(run.active?k===to:k==='pier'||k==='courier')},
      ...orderAt(m,k,e.bag),receipt:delivery(m),
      boxes:{n:m.totes,allowed:k==='pier'||k==='civic'||k==='courier'||k==='cleaner'},
      grounds:{n:e.bag.coffeeGrounds||0,allowed:k==='garden'||k==='civic'}
    };
  }
  function job(v,kind,picked){
    const why=expired(v);if(why)return failure(why);
    const m=v.m,e=EC.E(),{run,order:primary,alternate,boxes,grounds}=tasks(v);
    if(!Number.isSafeInteger(e.fish)||e.fish<0||!Number.isSafeInteger(e.fish+32))return failure('余额不可用');
    switch(kind){
      case 'take':{
        if(run.active||!run.allowed)return failure('请到铁锚驿站或找尼科领货');
        const index=run.queued?m.work.findIndex(q=>q.id===run.id&&q.n===run.n&&
          (q.ready??m.slot)<=m.slot):-1;
        const pack=run.queued?(index>=0?m.work.splice(index,1)[0]:null):produce(m,run.id,run.n);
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
        const order=picked===undefined||picked===primary.id?primary:picked===alternate?.id?alternate:null;
        if(!order)return failure('采购单或背包有变化，请核对后再交付');
        if(!order.allowed||!Number.isSafeInteger(order.have)||order.have<1)return failure('请带齐物资到指定地点');
        if(!EC.give(order.id,-1))return failure('背包刚有变化，请再试一次');
        e.fish+=order.pay;m.request.id=order.id;m.request.done=true;m.life.orders++;
        m.harvest={id:order.id,tag:m.seq,at:m.slot};
        const supplied=m.port.counter.orders;
        supplied[order.id]=(supplied[order.id]||0)+1;
        if(room(m,order.id)>0){port.received(m,order.id,1);m.stock[order.id]++;}
        else m.port.pantry[order.id]=(m.port.pantry[order.id]||0)+1;
        m.want[order.id]=Math.max(0,m.want[order.id]-1);
        log(m,'order',order.id,1,order.pay);
        return {ok:true,text:'阿达收到了'+goods[order.id].name+'，+'+order.pay+' 小鱼干'};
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
    if(v.p.id!=='civic'||!Object.hasOwn(projects,id))return failure('请到钟楼议事厅办理');
    const m=v.m,level=m.projects[id],need=(level+1)*3;
    if(level>=2||m.merit<need)return failure('核对可用的街坊贡献');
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
    if(!g||g.shop!==p.id&&p.id!=='civic')return failure('到商品所在店铺或钟楼议事厅体验');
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
  const port=PP.PORT_ECONOMY.bind({STEP,room,produce,quantity,unload,save,pending,currentCity,weatherAt});
  PP.METRO={ecology:port.ecology,visitRegion,sampleState,makeSample,manifest,launch,setChime,activeBoat,sites,shops,ids,goods,nodes,chain,site,staffed,label,trade,tick,view,quote,buy,job,tasks,lesson,practice,
    open,source,preselect,quickUse,quickQuote,quickBuy,quickChanged,resources,projects,sponsor,nextAt,advance,inhabit,pending,fruitStatus,STEP,CRATES,MAX_STEPS};
})();
