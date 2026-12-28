// 生活手记。选择只改变书签。背包、城里的货架、伙伴和房间仍各自由游戏本身结算。
// 城里的观光、传送、收货和吃饭是几件不同的事。只有真正完成的当地经历能留下手作灵感。
(function () {
  'use strict';
  const PP = window.PP, G = PP.G;
  const econ = () => G.save?.econ || {};
  const read = () => econ().journal || {};
  const edit = () => PP.econ.E().journal ||= { v: 1 };
  const sites = () => PP.DEST?.LIST || [];
  // 航图只列能抵达的外岛。手记还保留三处沿谷可达的手艺和老照片。
  const depth=id=>typeof id==='string'&&PP.FIELDWORK?.chambers?.[id]||null;
  const routes=()=>[...new Set([...sites(),...Object.keys(PP.FIELDWORK?.chambers||{})])];
  const placeOK = id => typeof id === 'string' && (!!depth(id)||sites().includes(id));
  const target=id=>{
    const d=depth(id);return d&&{depth:{id:d.id,pin:d.i,craft:id}};
  };
  function travel(id,goal){
    const deep=target(id);
    return deep?PP.isle.journalGo('castle',deep):PP.isle.journalGo(id,goal);
  }
  const here = () => G.isle ? PP.isle.dest() || 'castle' : 'desktop';
  const name = id => id === 'castle' ? '浮岛城堡' : id === 'desktop' ? '桌面' :
    depth(id)?depth(id).label.split(' · ')[0]:placeOK(id) ? PP.DEST.N(id) : '旅途';
  const item = id => id === 'fish' ? '小鱼干' : PP.econ.ITEMS[id]?.name || PP.FURN?.D?.[id]?.name || '';
  const room = id => PP.FORT?.RM?.[id]?.nm || '城堡';
  const count = id => (id === 'fish' ? econ().fish : econ().bag?.[id]) || 0;
  const mine = () => (G.all || []).filter(p => p?.d && !p.d.wild);
  // 传送门外和城堡屋顶下都会隐藏二维立绘。漫游模式只跟随实际主角，俯瞰时允许邀请它进入漫游。
  const atHand = p => p && !p.d.wild && !p.d.hidden && !p.d.trip && !p.held && !p.outing &&
    G.pets.includes(p) && (G.isle ? !PP.isle.fpOn() || PP.isle.fpState()?.p===p : !p.inDoor && !p.inDen && !p.isleHide);
  const main = () => PP.isle?.fpState?.()?.p || PP.mainPet?.() || PP.F?.main?.();
  // 伙伴钻进门、被拎起时，等它回到身边。不能悄悄把第一口或合影转给旁边那一只。
  const activePet = () => {
    const p = main();
    return atHand(p) ? p : null;
  };
  const picName = p => p?.name || p?.d?.name || '伙伴';
  const details = (place=here()) => {
    const scene = place === 'desktop' ? PP.scene?.view?.() : place;
    const site = !depth(scene)&&placeOK(scene) ? PP.env?.at?.(scene) : PP.env?.get?.();
    const k = site?.weather?.kind;
    return { scene, weather: k || '', sky: k ? PP.env.weatherName(k) : '',
      phase: site?.time?.phase || '', light: site?.time?.name || '' };
  };
  const has = place => placeOK(place) && !!read().atlas?.[place]?.stamp;
  const places = () => routes().filter(has);
  const hints = {
    desk: '陪伴', picnic: '野餐', meal: '厨房', field: '田园',
    fish: '垂钓', home: '安家', city: '采购', travel: '远行'
  };
  function choose(topic, pick) {
    if (!G.save || !(Object.hasOwn(hints, topic) || topic === '')) return false;
    if (pick != null) {
      if (topic === 'meal' && !Object.hasOwn(PP.LIFE.DISH,pick)) return false;
      if (['home','travel'].includes(topic) && !placeOK(pick)) return false;
      if (topic === 'fish' && !water(pick)) return false;
      if (topic === 'field' && !PP.DEST?.B[pick]?.country) return false;
      if (topic === 'picnic' && !['desktop','castle'].includes(pick) && (!placeOK(pick)||depth(pick))) return false;
      if (['desk','city'].includes(topic)) return false;
    }
    const s = edit();
    s.topic = topic;
    if (pick != null) (s.picks ||= {})[topic] = pick;
    else if(topic==='home' && s.picks)delete s.picks.home;
    PP.save.soon();
    return true;
  }
  function water(id) {
    if (id === 'castle') return 'pond';
    if (!placeOK(id) || depth(id) || PP.DEST.B[id]?.wl == null) return null;
    return PP.ANGLING?.kindOf(id) || null;
  }

  // 采购单只记「想做什么」。不同菜谱共用鸡蛋或小麦时先相加，再扣背包。
  // 自己采到、用掉或送人的材料会立刻反映在清单里。没有预订库存，也没有委托过期时间。
  function project(kind,id){
    if(typeof id!=='string')return null;
    if(kind==='meal' && Object.hasOwn(PP.LIFE.DISH,id)){
      const dish=PP.LIFE.DISH[id];
      return {kind,id,title:dish.name,need:dish.need};
    }
    if(kind==='home' && placeOK(id) && !econ().keepsakes?.[id]){
      const need=PP.SOUVENIR.materials(id);
      if(need)return {kind,id,title:item('voyage_'+id),need};
    }
    if(kind==='craft'&&!econ().owned?.[id]){
      const work=PP.LIFE.CRAFT.find(c=>c.id===id);
      if(work)return {kind,id,title:item(id),need:work.need};
    }
    return null;
  }
  const plans=()=>Array.isArray(read().projects)?read().projects:[];
  const hasProject=(kind,id)=>plans().some(p=>p?.kind===kind&&p.id===id);
  function addProject(kind,id){
    if(!G.save || !project(kind,id) || hasProject(kind,id))return false;
    const p={kind,id};
    if(kind==='meal')p.cooked=econ().cooked?.[id]||0;
    edit().projects=[...plans(),p];
    PP.save.soon();return true;
  }
  function removeProject(kind,id){
    if(!hasProject(kind,id))return false;
    edit().projects=plans().filter(p=>p?.kind!==kind || p.id!==id);
    PP.save.soon();return true;
  }
  // 维洛拉的柜台每一帧都可能读取清单。只在换单时汇总配方，数量每次直接读背包。
  let compiled;
  function shoppingList(){
    const list=read().projects;
    if(!Array.isArray(list)||!list.length)return null;
    if(compiled?.list===list)return compiled;
    const jobs=[],parts=new Map();
    for(const p of list){
      const q=p&&project(p.kind,p.id);
      if(!q || jobs.some(x=>x.kind===q.kind&&x.id===q.id))continue;
      jobs.push(q);
      for(const [id,n] of Object.entries(q.need)){
        const part=parts.get(id)||{id,total:0,pk:PP.METRO.site(PP.METRO.goods[id]?.shop)?.pk};
        part.total+=n;parts.set(id,part);
      }
    }
    return compiled={list,jobs,parts:[...parts.values()]};
  }
  function listForShop(pk){
    const out=[],list=shoppingList();
    if(list && Number.isInteger(pk))for(const part of list.parts){
      if(part.pk!==pk)continue;
      const n=part.total-count(part.id);
      if(n>0)out.push({id:part.id,n});
    }
    return out;
  }
  // 只把这次选中的作物带到对应菜地。不会自动买种、播种，或把目的地写进存档。
  let planting;
  function planSeed(pk,crop){
    const seed=PP.LIFE.PL[crop]?.seed;
    planting=seed&&Number.isInteger(pk)?{owner:G.save,pk,seed}:null;
  }
  function seedAt(pk){
    const next=planting;
    planting=null;
    return next?.owner===G.save && next?.pk===pk ? next.seed : null;
  }
  function shopping(){
    const list=shoppingList();
    if(!list?.jobs.length)return null;
    const parts=list.parts.map(({id,total,pk})=>{
      const got=count(id),n=Math.max(0,total-got),src=PP.METRO.source(id);
      return {id,total,got,n,pk,shop:src?.name,price:src?.price,available:src?.available};
    });
    const missing=parts.filter(x=>x.n>0);
    const jobs=list.jobs.map(({kind,id,title,need})=>({kind,id,title,
      stocked:Object.entries(need).every(([key,n])=>count(key)>=n)}));
    return {jobs,parts,missing,cash:count('fish'),cost:missing.reduce((a,x)=>a+x.n*(x.price||0),0)};
  }

  // 灯的制作者和亲历者可以是不同的伙伴。题字只存事件的副本，不存角色、照片内容或当前房间。
  function inscription(card){
    return {at:card.at,place:card.place,kind:'picnic',pet:card.pet,id:card.food[0],photo:card.key,
      text:card.caption || '和'+card.name+'分享了'+card.food.map(item).join('、')};
  }
  function snapshot(place,entry){
    const card=entry.photo!=null && picture(entry.photo);
    if(card && card.place===place && (!entry.pet || card.pet===entry.pet))return inscription(card);
    // 旧题字没有明确来源时保留文字，不把后来经过这里的伙伴记作亲历者。
    return {...entry,place};
  }
  function moment(place){
    if(!has(place))return null;
    const local=read().atlas[place];
    return snapshot(place,local.kept||local.stamp);
  }
  function memory(place){
    const kept=moment(place);
    if(!kept)return '';
    const date=new Date(kept.at);
    return (date.getMonth()+1)+'月'+date.getDate()+'日 · '+kept.text;
  }
  function remember(place,photo){
    if(!has(place))return false;
    const local=read().atlas[place],card=photo!=null && picture(photo);
    if(photo!=null && (!card || card.place!==place))return false;
    local.kept=card?inscription(card):snapshot(place,local.stamp);
    PP.save.soon();
    return true;
  }

  // 近况会翻页，伙伴自己去过哪里跟伙伴一起存。每只动物、每门当地手艺单独记，
  // 日常劳作和采购则留同类最近一次。换人、切换桌面和回家制作不会转移这些经历。
  const journeyKey=e=>[e.place,e.kind,e.kind==='observe'?e.pk:e.kind==='landmark'?e.id:e.verb].join('/');
  const newest=(a,b)=>b.at-a.at;
  function rememberJourney(p,entry){
    const list=Array.isArray(p.d.journeys)?p.d.journeys:[];
    const key=journeyKey(entry),at=list.findIndex(r=>journeyKey(r)===key);
    if(at>=0){
      if(list[at].at>entry.at)return; // 离线信件按实际归期插入，不顶掉更新的经历
      list.splice(at,1);
    }
    list.unshift(snapshot(entry.place,entry));
    list.sort(newest);
    if(list.length>96)list.length=96;
    p.d.journeys=list;
  }
  function memories(p){
    const actor=typeof p==='string'?mine().find(q=>q.d.id===p):p;
    const id=actor?.d?.id;
    if(!id || actor.d.wild || !G.all?.includes(actor))return [];
    const s=read(),list=Array.isArray(actor.d.journeys)?actor.d.journeys.slice():[];
    // 已留在灯上或影集里的照片，即使不再是当地最近一餐，也能由原来的伙伴再翻开。
    for(const place of routes()){
      const local=s.atlas?.[place];
      if(local?.kept)list.push(snapshot(place,local.kept));
      if(local?.stamp)list.push(snapshot(place,local.stamp));
    }
    for(const card of s.photos||[])if(card.pet===id && placeOK(card.place))list.push(inscription(card));
    const seen=new Set(),out=[];
    for(const e of list.sort(newest)){
      if(e.pet!==id || !placeOK(e.place) || !e.kind || e.desktop)continue;
      const key=e.photo!=null?'photo/'+e.photo:journeyKey(e);
      if(seen.has(key))continue;
      seen.add(key);
      out.push(snapshot(e.place,e));
    }
    return out;
  }
  // 手记翻开后可能又有新经历。点击时按原事件身份复查，题字始终由当前存档提供。
  const eventKeys=['pet','place','kind','at','id','pk','photo','verb'];
  function rememberEvent(event){
    if(!event || typeof event.pet!=='string' || !has(event.place))return false;
    const found=memories(event.pet).find(row=>eventKeys.every(k=>row[k]===event[k]));
    if(!found)return false;
    read().atlas[found.place].kept=found;
    PP.save.soon();
    return true;
  }

  // 存档只收小而确定的结果。一次动作只在一处记账，同城的交易序号和每趟远行的出发时间防止重播。
  const workNames = {
    wheat:'收了一捆小麦', grind:'用风车磨了小麦粉', fruit:'摘下树上熟透的果子', feed:'给奶牛添了草',
    milk:'挤了瓶鲜奶', fleece:'梳下绵羊的浮毛', pump:'用压水泵灌溉', worm:'在土里找鱼饵',
    mixGrounds:'拌好咖啡渣和落叶', spreadGrounds:'给菜畦铺上熟成的黑土', compost:'翻了堆肥',
    cplant:'栽下一棵咖啡苗', cpick:'摘了红果', cdry:'在日晒床铺开红果', cturn:'翻了翻日晒床上的果子',
    ccollect:'收起干果', chull:'摇出一批生豆', brew:'沏好一杯咖啡', roastBeans:'烘好一批咖啡豆'
  };
  const metroNames = {
    buy:'买回', take:'接过一箱', drop:'送到柜台', order:'帮阿达捎了', stamp:'学会了制作',
    boxes:'归还周转箱', grounds:'送去堆肥', sponsor:'和街坊一起建好'
  };
  const kinds = new Set(['visit','observe','landmark','work','plant','harvest','water','egg','honey','fish',
    'adopt','feed','gift','pat','cook','trip','recall','return','focus','build','place','use','picnic','metro']);
  const fieldOf = {plant:'garden',water:'garden',harvest:'garden',egg:'pasture',honey:'orchard'};
  function describe(kind,d,p,place) {
    const id=d.id, thing=item(id), who=p ? picName(p) : '伙伴', where=name(place);
    switch(kind) {
      case 'visit': return place==='castle' ? '穿过门，回到了家' : '抵达'+where;
      case 'observe': return '在'+where+'遇见了'+(PP.SPECIES?.[id]?.name||'小动物');
      case 'landmark': {
        const topic=PP.CIV?.KNOW[d.id];
        return topic ? '在'+where+'看了看「'+topic.name+'」的门道' : '在'+where+'的地标旁停了停';
      }
      case 'plant': return '在地里种下了'+(thing||'种子');
      case 'water': return '浇过'+(thing||'菜地')+'，泥土湿润了';
      case 'harvest': return '收获了'+(thing||'一季作物');
      case 'egg': return '从鸡窝里捡回'+(d.count===2?'两颗':'')+'鸡蛋';
      case 'honey': return '从蜂箱收了一罐蜂蜜';
      case 'work': if(d.verb==='fieldwork'&&PP.FIELDWORK?.cards[place]){
          const found=d.found&&PP.econ.SOUV?.[place]?.find(row=>row[0]===d.found);
          return '在'+(depth(place)?.label||where)+'，'+PP.FIELDWORK.cards[place].outcome+(found?'，还拾到'+found[1]:'');
        }
        return typeof id==='string' && id.startsWith('r_')?'在'+where+'带回'+thing:
        workNames[d.verb] || PP.CRAFT?.RECIPES?.find(r=>r.id===d.verb)?.name ||
        (thing ? '做好了'+thing : '在'+where+'做了点活');
      case 'cook': return '厨房飘出'+(thing||item('d_'+id)||'饭菜')+'的香味';
      case 'fish': {
        const f=PP.FISHDEX?.BY?.[id] || d;
        return (d.desktop?'在桌面小景钓起':'钓起')+(f.name||'一条鱼')+(d._size?' · '+d._size+' 厘米':'')+(f.release?'，放归水中':'');
      }
      case 'adopt': return who+'有家了';
      case 'feed': return id==='water' ? '给'+who+'喝了水' : who+'吃了'+(thing||'一顿饭');
      case 'gift': return '把'+(thing||'礼物')+'送给了'+who;
      case 'pat': return '轻轻摸了摸'+who;
      case 'trip': return who+'动身去'+where+'了';
      case 'recall': return who+'提前结束了去'+where+'的旅行'+(thing?'，带回了'+thing:'');
      case 'return': {
        const m=PP.econ.SOUV?.[place]?.find(q=>q[0]===id);
        return who+'从'+where+'回来'+(m?'，带回'+m[1]:'了');
      }
      case 'focus': return '安静地专注了 '+Math.max(1,Math.round(d.n||1))+' 分钟';
      case 'build': return '把'+where+'的风景做成了'+(thing?'「'+thing+'」':'一盏旅行灯');
      case 'place': return '把'+(thing?'「'+thing+'」':'旅行灯')+'摆进'+room(d.room);
      case 'use': return '在'+room(d.room)+'用上了'+(thing?'「'+thing+'」':'旅行灯');
      case 'picnic': return '和'+who+'在'+where+'分享了'+d.food.map(item).join('、');
      case 'metro': {
        if(d.verb==='boxes') return '把 '+d.n+' 只周转箱还给驿站';
        if(d.verb==='grounds') return '把咖啡渣送去堆肥';
        if(d.verb==='drop') return '把'+thing+'送到了'+(PP.METRO.source(id)?.name||'收货柜台');
        if(d.verb==='sponsor') return '和街坊一起建好'+(PP.METRO.projects[id]?.[0]||'新设施');
        return metroNames[d.verb]+thing+(d.verb==='buy' && d.n>1 ? ' × '+d.n:'');
      }
    }
  }
  let serving = false;
  function note(kind,d={}) {
    if (!G.save || !kinds.has(kind) || !d || (serving && kind==='feed')) return false;
    const p = typeof d.pet==='string' ? mine().find(q=>q.d.id===d.pet) :
      Object.hasOwn(d,'pet') ? d.pet?.d && d.pet : main();
    if (['pat','feed','gift','adopt'].includes(kind) && (!p || p.d.wild || d.auto)) return false;
    const dest=d.place || (kind==='trip' ? p?.d?.trip?.to : null) || fieldOf[kind] ||
      (kind==='cook'?'castle':here());
    const desktopCatch=kind==='fish' && !!d.desktop;
    const place=desktopCatch?'desktop':dest==='home'?'castle':dest;
    if (!placeOK(place) && place!=='castle' && place!=='desktop') return false;
    if(kind==='observe'){
      if(!d.pet || !p || p!==main() || p.d.trip || p.d.hidden || p.held || !G.pets.includes(p) ||
          !placeOK(d.place) || !Number.isSafeInteger(d.pk))return false;
      if(depth(place)){
        // 地层中仅接受亲眼观察时交来的当帧记录。保留从外岛时代继承的品种和旅途编号。
        if(here()!=='castle'||!PP.DEPTH_WILDLIFE?.witness?.(d,p))return false;
      }else if(here()!==place||!PP.DEST.wildPositions(place).some(a=>a.pk===d.pk && a.species===d.id))return false;
    }
    if(kind==='visit' && place!=='garden')planting=null;
    if (kind==='picnic' && (!spread || !spread.card || d.food!==spread.card.food || !d.food.length))return false;
    if (kind==='fish' && !Object.hasOwn(PP.FISHDEX.BY,d.id))return false;
    const recipe=kind==='cook'&&typeof d.id==='string'&&d.id.replace(/^d_/,'');
    if (kind==='cook' && (!recipe || !Object.hasOwn(PP.LIFE.DISH,recipe)))return false;
    if (kind==='landmark' && (!placeOK(place) || !PP.CIV?.KNOW[d.id]?.where?.includes(place)))return false;
    if (kind==='metro') {
      const m=econ().metro, latest=m?.ledger?.[0];
      if (place!=='metro' || !Object.hasOwn(metroNames,d.verb) || !Number.isSafeInteger(d.seq) ||
          !latest || m.seq!==d.seq || d.seq<=(read().metroSeq||0) || latest.event!==d.verb ||
          latest.id!==d.id || latest.n!==d.n || latest.amount!==d.amount) return false;
    }
    if (kind==='return' && d.key && p && (read().returned?.[p.d.id] || 0)>=d.key) return false;
    const text=describe(kind,d,p,place);
    if (!text) return false;
    const clock=Date.now(),s=edit();
    const now=kind==='return'&&Number.isSafeInteger(d.at)&&d.at>=d.key&&d.at<=clock?d.at:clock;
    if(recipe){
      const job=plans().find(x=>x?.kind==='meal'&&x.id===recipe);
      if(job && econ().cooked?.[recipe]>job.cooked)removeProject('meal',recipe);
    }
    if(kind==='build'&&econ().keepsakes?.[place])removeProject('home',place);
    if((kind==='work'||kind==='metro'&&d.verb==='buy')&&econ().owned?.[d.id])removeProject('craft',d.id);
    if (kind==='metro') s.metroSeq=d.seq;
    if (kind==='return' && d.key && p) (s.returned ||= {})[p.d.id]=d.key;
    const entry={at:now,place,kind,text};
    if(kind==='picnic')entry.photo=spread.card.key;
    if(kind==='observe')entry.pk=d.pk;
    if(desktopCatch){entry.desktop=true;entry.scene=dest;}
    if(typeof d.verb==='string' && (kind==='work'||kind==='metro'))entry.verb=d.verb;
    if(typeof d.id==='string')entry.id=d.id;
    if(p && !p.d.wild && G.all?.includes(p))entry.pet=p.d.id;
    if (placeOK(place)) {
      const site=(s.atlas ||= {})[place] ||= {};
      if (kind==='visit') site.visit=now;
      if (kind==='return') site.returned=now;
      if (kind==='fish') site.fish=entry;
      if (kind==='build'){
        site.build=entry;
        if(!site.kept && site.stamp)site.kept=moment(place);
      }
      const inspires=['observe','landmark','plant','harvest','water','egg','honey','work','return','metro','picnic'].includes(kind) ||
        kind==='fish' && d.eff!=='junk';
      if(inspires){
        if(!site.stamp||site.stamp.at<=now)site.stamp=entry;
        if(entry.pet)rememberJourney(p,entry);
      }
    }
    // 连着浇几畦地、摸伙伴、重复看地标，不挤掉更有纪念意义的事情。
    const rows=s.rows ||= [];
    if(kind==='observe'){
      const old=rows.findIndex(r=>r.kind===kind && r.place===place && r.pet===entry.pet &&
        r.pk===entry.pk && r.id===entry.id && r.at<=now && now-r.at<60000);
      if(old>=0)rows.splice(old,1);
    }
    const prev=rows[0],photo=entry.photo ? rows.findIndex(x=>x.photo===entry.photo) : -1;
    if (photo>=0)rows[photo]=entry;
    else if (['visit','landmark','pat','water'].includes(kind) && prev?.kind===kind &&
        prev.place===place && prev.pet===entry.pet && now-prev.at<60000 &&
        (kind==='water' || prev.text===text)) rows[0]=entry;
    else if(kind==='return'&&prev?.at>now){
      const index=rows.findIndex(r=>r.at<=now);
      rows.splice(index<0?rows.length:index,0,entry);
    }else rows.unshift(entry);
    if(rows.length>40) rows.length=40;
    PP.firstWalk?.note(entry);
    PP.save.soon();
    return true;
  }
  window.addEventListener('desktopia:metro', ev=>{
    const d=ev.detail;
    // 喂食与送花由伙伴确认，城市账本只负责商品流转。
    if(d && Object.hasOwn(metroNames,d.event)) note('metro',{...d,place:'metro',verb:d.event});
  });

  // 野餐篮是真正的两个储物格，不在背包上重复占用。装篮、拿回、入口都在同一轮同步事务里完成。
  const basket = () => read().basket || [];
  const canEat = id => typeof id==='string' && Object.hasOwn(PP.econ.ITEMS,id) && PP.econ.edible(id);
  const fail = why => ({ok:false,why});
  const commit = () => PP.save.write();
  let spread=null;
  function packMany(ids,rev) {
    if (spread || serving || rev!==(read().rev||0)) return fail('篮子变了，再看一眼吧');
    if (!ids.length || !ids.every(canEat)) return fail('篮里只放能和伙伴分享的食物');
    if (basket().length+ids.length>2) return fail('两格都放满了，先拿出一份吧');
    if (ids.some(id=>!PP.econ.has(id,ids.filter(x=>x===id).length))) return fail('背包里没有这份食物了');
    const moved=[];
    for(const id of ids){
      const chill=PP.CIV?.batch?.(id);
      if(!PP.econ.give(id,-1,chill)){
        for(const food of moved)PP.econ.give(food.id,1,food.chill);
        return fail('背包里的食物变了，重新选一份吧');
      }
      moved.push({id,key:rev+moved.length+1,chill});
    }
    const s=edit();
    s.rev=rev+moved.length;
    (s.basket ||= []).push(...moved);
    const target=replay(s.packing);
    if(target?.done)delete s.packing;
    commit();
    return {ok:true,key:s.rev};
  }
  function pack(id,rev=read().rev||0){return packMany([id],rev);}
  function unpack(key) {
    if (spread || serving) return fail('收好野餐布后再整理吧');
    const list=basket(), i=list.findIndex(o=>o.key===key);
    if(i<0) return fail('这份已经拿出来了');
    const {id,chill}=list[i];
    if(!PP.econ.give(id,1,chill)) return fail('背包没有位置，食物还在篮里');
    list.splice(i,1);
    edit().rev++;
    commit();
    return {ok:true};
  }
  // 看照片再备一篮。两份相同的食物也按两份查库存。缺料时只留便笺，绝不先拿走一半。
  const picture=key=>read().photos?.find(x=>x.key===key);
  function replay(key=read().packing){
    if(key==null)return null;
    const card=picture(key);
    if(!card || !card.food?.length || !card.food.every(canEat))return null;
    const left=card.food.slice();
    let extra=false;
    for(const {id} of basket()){
      const at=left.indexOf(id);
      if(at<0)extra=true;else left.splice(at,1);
    }
    const lack=[...new Set(left)].map(id=>({id,n:left.filter(k=>k===id).length-count(id)})).filter(x=>x.n>0);
    return {key,card,left,lack,extra,done:!extra&&!left.length};
  }
  function repack(key,rev) {
    if(spread||serving||rev!==(read().rev||0))return fail('篮子变了，再看一眼吧');
    const order=replay(key);
    if(!order)return fail('这张照片已经收起来了');
    if(order.done){cancelReplay();return {ok:true};}
    if(order.extra || order.lack.length){
      edit().packing=key;PP.save.soon();
      return {ok:true,pending:true};
    }
    const moved=packMany(order.left,rev);
    if(moved.ok)cancelReplay();
    return moved;
  }
  function cancelReplay(){
    if(!read().packing)return;
    delete edit().packing;PP.save.soon();
  }
  // 伙伴偏好随个体、天气和当下需求而变。先尝哪一份，会改变它这餐的反应。
  const flavor = id => {
    if(['freshmilk','honey','honeyjar','d_lavendertea'].includes(id))return 'milk';
    if(['d_berrycake','d_blueberryjam'].includes(id))return 'bake';
    if(/soup|stew|mash|ratatouille|tomatoegg/.test(id))return 'hot';
    if(/fish|jerky|tuna|henegg|onigiri|seagrapebowl/.test(id))return 'savory';
    if(/melon|grape|peach|berry|apple|pear|fruit|jelly|jam/.test(id))return 'fruit';
    return PP.econ.ITEMS[id]?.kind==='crop' || ['seeds','mushroom','pickle','d_salad'].includes(id) ? 'green' : 'bake';
  };
  const tastes={milk:'香甜的奶和蜜',savory:'咸香的滋味',fruit:'清甜的果子',hot:'热乎的家常菜',green:'新鲜的菜蔬',bake:'刚出炉的点心'};
  const pairings={milk:'bake',bake:'milk',savory:'fruit',fruit:'savory',hot:'green',green:'hot'};
  // 一处风景会让伙伴想起另一种味道。搭配是分享时的谈资，没有规定的菜式。
  const scents={
    castle:['bake','闻到厨房里烤面包的香气了。'],
    farm:['bake','风车在转，麦子也烤得香香的。'],
    garden:['green','刚从菜地摘下来的，咬起来会响吗？'],
    pasture:['milk','等牛儿吃完那一口草，我们也喝一杯。'],
    orchard:['fruit','树上有好多果子，我想尝一口。'],
    coffee:['milk','你的杯子里是咖啡，我的杯子里装牛奶吧。'],
    brook:['savory','要是有烤鱼，这条小溪就更好听了。'],
    metro:['bake','在街角闻到的面包香，一路跟过来了。'],
    forest:['savory','林子里有一缕烟，像是有人在熏鱼。'],
    jungle:['fruit','叶子上挂着水珠，想来一口多汁的水果。'],
    meadow:['milk','草丛里有花，花里会有蜜吗？'],
    savanna:['fruit','在树影里歇一歇，分一口清甜的果子吧。'],
    desert:['fruit','沙子暖暖的，想吃一口凉凉的水果。'],
    mountain:['hot','走过这段山路，想喝一点热汤。'],
    lake:['green','湖边的风好清爽，想吃点脆脆的菜。'],
    beach:['savory','海风咸咸的，让我想起了鱼干。'],
    sea:['fruit','水光一闪一闪的，像果冻。'],
    snow:['hot','冰面上凉，捧一碗热汤暖一暖吧。'],
    antarctic:['hot','这么远的地方，想来一口家里的热菜。'],
    academy:['bake','猜猜看，今天的口袋里能变出点心吗？'],
    cave:['hot','汤匙碰到碗，这里也会有回声吗？'],
    undergrove:['green','在发光的蘑菇旁边，吃菜会不会也发光？']
  };
  function appetite(p,place=here(),weather=details(place).weather) {
    if(!p) return null;
    const wish=(taste,cue)=>({taste,cue,also:pairings[taste]});
    if(p.n.thirst<50) return wish('fruit','有点渴，想先尝一口清甜的水果。');
    if(p.n.hunger<45) return wish('savory','肚子咕噜咕噜，想吃点咸香的。');
    if(p.n.energy<40) return wish('milk','歇一会儿，想来点甜甜的奶和蜜。');
    if(!['snow','antarctic'].includes(place) && /snow|rain|storm|sleet|drizzle/.test(weather))return wish('hot','这么凉，来点热乎的家常菜吧。');
    const past=p.d.picnic?.spots?.[place];
    if(past && canEat(past))return wish(flavor(past),'还记得上次的'+item(past)+'吗？我还想吃这个味道。');
    const local=scents[place];
    if(local)return wish(...local);
    const fav=p.sp?.favIcon;
    const taste=({fish:'savory',meat:'savory',bone:'savory',carrot:'green',leaf:'green',apple:'fruit',berry:'fruit',seed:'green',bread:'bake'})[fav] ||
      (p.tr?.playful>.65?'fruit':p.tr?.greedy>.63?'bake':p.tr?.lazy>.62?'milk':p.tr?.curious>.52?'green':'bake');
    return wish(taste,'今天想先尝尝'+tastes[taste]+'。');
  }
  function picnicReady() {
    const p=activePet();
    if (!basket().length) return '先往篮子里装一份吃的';
    if (!p) return mine().length ? '等伙伴回到身边再一起吃吧' : '先选一位伙伴，一起去野餐';
    if (G.isle && !PP.isle.fpOn()) return '先进入漫游，在喜欢的地方停下';
    if (!G.isle && PP.ANGLING?.active()) return '先收好鱼竿吧';
    return '';
  }
  function start() {
    if(spread || serving) return fail('野餐布已经铺好了');
    const why=picnicReady();if(why)return fail(why);
    const p=activePet(),place=here(), view=details();
    const spot = G.isle && PP.isle.fpState();
    if (spot && !PP.isle.journalPose?.(true)) return fail('先在干燥平地站稳，收好手里的东西再坐下吧');
    spread={owner:G.save,p,place,view,spot,served:[],want:appetite(p,place,view.weather)};
    return {ok:true,session:spread};
  }
  function current(session) {
    if(!spread || spread!==session || spread.owner!==G.save || spread.place!==here() || activePet()!==spread.p) return false;
    const fp=spread.spot;
    if (!fp) return !G.isle && PP.scene?.view?.()===spread.view.scene;
    return PP.isle.fpState()===fp && fp.pose==='sit' && fp.picnic && !fp.swim && !fp.air && !fp.fish;
  }
  function stop(session) {
    if(!spread || session!==spread || serving)return false;
    const fp=spread.spot;
    spread=null;
    if(fp && PP.isle.fpState()===fp) PP.isle.journalPose(false);
    return true;
  }
  // 只保存游戏画面的缩略图。封面最多收藏六张，另存最近十二次，原图和运行中的伙伴不进存档。
  const imageData=shot=>typeof shot==='string' && shot.length<=22528 && /^data:image\/webp;base64,[a-zA-Z0-9+/]+=*$/.test(shot);
  function post(session,shot) {
    const {p,place,view}=session, s=edit();
    const card={key:s.rev,place,at:Date.now(),name:picName(p),pet:p.d.id,sp:p.d.species,coat:p.d.coat,
      sky:view.sky,light:view.light,scene:view.scene,food:[]};
    if(p.d.custom)card.custom={...p.d.custom};
    if(p.d.shiny)card.shiny=true;
    if(PP.econ.ITEMS[p.d.outfit]?.kind==='hat')card.outfit=p.d.outfit;
    if(imageData(shot))card.shot=shot;
    const photos=s.photos ||= [];
    photos.unshift(card);
    let kept=0;
    s.photos=photos.filter(r=>r.star || ++kept<=12);
    if(!picture(s.packing))delete s.packing;
    return card;
  }
  function retake(session,shot) {
    if(!current(session) || !session.spot || !session.card || picture(session.card.key)!==session.card || !imageData(shot))
      return fail('没有拍到风景，原来的照片还在');
    session.card.shot=shot;
    commit();
    return {ok:true};
  }
  function caption(key,text){
    const card=picture(key);
    if(!card || typeof text!=='string')return fail('这张照片已经收起来了');
    const title=Array.from(text.replace(/[\u0000-\u001f\u007f]/g,' ').trim()).slice(0,28).join('');
    if(title)card.caption=title;else delete card.caption;
    const local=read().atlas?.[card.place];
    if(local?.kept?.photo===key)local.kept=inscription(card);
    const own=mine().find(p=>p.d.id===card.pet)?.d.journeys?.find(x=>x.photo===key);
    if(own)own.text=inscription(card).text;
    PP.save.soon();return {ok:true};
  }
  function favorite(key,value) {
    const list=read().photos, card=list?.find(x=>x.key===key);
    if(!card) return fail('这张照片已不在本册里');
    if(value&&!card.star&&list.filter(x=>x.star).length>=6)return fail('已珍藏六张，先取消一张再放进来吧');
    card.star=!!value;
    PP.save.soon();
    return {ok:true};
  }
  function eat(session,key,shot) {
    if(serving || !current(session))return fail('位置或伙伴变了，先收好野餐布吧');
    const list=basket(),i=list.findIndex(x=>x.key===key);
    if(i<0 || !canEat(list[i].id))return fail('换一份试试吧');
    const {p,place,served,want}=session,{id}=list[i],n=count(id);
    if(!Number.isSafeInteger(n+1))return fail('背包数量有变，食物还在篮里');
    const first=!served.length, matched=first && flavor(id)===want.taste;
    // 喂食走同一条入口，不额外加经验。旧按钮失效后也不能再吃第二次。
    serving=true;
    let ok=false,released=false;
    try {
      released=PP.econ.give(id,1,list[i].chill);
      if(released)ok=PP.econ.feedItem(p,id,{chill:list[i].chill,silent:true});
    } catch(error) {
      // 如果异常来自已结算之后的动作动画，入口的食物不能还留在篮内。
      ok=released && count(id)===n;
      console.warn('野餐分享中断',error);
    } finally {
      if(!ok && released && count(id)>n)PP.econ.give(id,-1,list[i].chill);
      serving=false;
    }
    if(!ok)return fail('伙伴现在吃不了，这一份还在篮里');
    list.splice(i,1);
    const s=edit(); s.rev++;
    served.push(id);
    if(first) session.card=post(session,shot);
    const card=session.card;
    card.food.push(id);
    const pair=!first && flavor(id)!==flavor(served[0]),perfect=pair && card.matched && flavor(id)===want.also;
    const old=p.d.picnic;
    const reply=matched ? old?.spots?.[place]===id?'还记得我的口味啊！和上次一样好吃。':'第一口就是我想要的！下次还想吃'+item(id)+'。' :
      perfect ? item(served[0])+'配'+item(id)+'，是我最喜欢的搭配！' :
      pair ? '两种味道放一起，真搭。下次也这么带吧。' :
      !first ? '最后一口也吃光啦。' :
      old?.place===place ? '又来这里了！这次有'+item(id)+'呀。' :
      '和你一起吃，'+item(id)+'也更香了。';
    if(first) card.matched=matched;
    if(perfect)card.pair=true;
    card.reply=reply;
    const spots=old?.spots||{};
    if(matched)spots[place]=id;
    p.d.picnic={place,at:card.at,food:served.slice(),favorite:matched ? id : old?.favorite,spots};
    if(first)p.n.social=Math.min(100,p.n.social+12);
    if(matched||pair) p.n.fun=Math.min(100,p.n.fun+(perfect?12:8));
    note('picnic',{place,pet:p,id:served[0],food:card.food});
    try{
      p.remember?.('heart');
      p.setExpr?.('happy','w',2.4);
      p.say?.(reply,3.8);
      PP.diary?.add(p,'在'+name(place)+'野餐，尝了'+item(id)+'。'+reply,'love');
    }finally{commit();}
    return {ok:true,card,reply,matched,pair,perfect};
  }
  PP.journal = { read,econ,sites,routes,depth,target,travel,placeOK,here,name,item,room,count,mine,main,activePet,picName,details,has,places,
    hints,choose,water,note,memory,remember,memories,moment,rememberEvent,hasProject,addProject,removeProject,shopping,listForShop,planSeed,seedAt,
    picnic: { basket,canEat,pack,unpack,replay,repack,cancelReplay,flavor,tastes,appetite,
      ready:picnicReady,start,current,stop,eat,favorite,retake,caption,imageData } };
})();
