// 手记的建议从当下物产反查。这里只读：不能推进城里生产、花房授粉、远行或厨房。
(function () {
  'use strict';
  const P=window.PP,J=P.journal,G=P.G,C=P.COUNTRY,M=P.METRO,D=P.FISHDEX;
  const {here,name,read,count,item,room,econ,picnic,main,mine,activePet}=J;
  const clock=at=>{
    if(!Number.isFinite(at))return '';
    const dt=new Date(at),today=new Date(),day=d=>d.getFullYear()+'-'+d.getMonth()+'-'+d.getDate();
    const hm=String(dt.getHours()).padStart(2,'0')+':'+String(dt.getMinutes()).padStart(2,'0');
    return (day(dt)===day(today)?'':(dt.getMonth()+1)+'月'+dt.getDate()+'日 ')+hm;
  };
  const wait=left=>left<=0?'现在':left<60000?Math.ceil(left/1000)+' 秒后':clock(Date.now()+left);
  const choice=(label,kind,value,goal)=>({label,kind,value,goal});
  const topic=(label,id,pick)=>choice(label,'topic',id,pick);
  const go=(label,id,goal)=>J.depth(id)?choice(label,'go','castle',J.target(id)):choice(label,'go',id,goal);
  const panel=(label,id,options)=>choice(label,'panel',id,options);
  const menu=(label,id)=>choice(label,'menu',id);
  const shop=(id,label)=>M.source(id) && choice(label||'去'+M.source(id).name,'shop',id);
  const row=(icon,title,body,...acts)=>({icon,title,body,acts:acts.filter(Boolean)});
  const group=(title,picture,body,rows,extra={})=>({title,picture,body,rows:rows.filter(Boolean),...extra});
  const places=()=>P.ROUTES.groups.flatMap(g=>g.ids);
  const select=(label,id,ids,describe=name)=>({label,id,values:ids.map(k=>[k,describe(k)])});
  const pick=(key,fallback)=>read().topic&&read().picks?.[key]||fallback;
  const where=(id,kind)=>C.sites(id).filter(s=>s.kind===kind);
  const known=k=>!!econ().civ?.know?.[k];
  const near=()=>here()==='desktop'?P.scene?.view?.()||'forest':here();
  const fieldIds=()=>places().filter(id=>P.DEST.B[id]?.country);
  const workshop={garden:'育苗房',farm:'风车磨坊',orchard:'蜂蜜亭',pasture:'牧草谷仓',coffee:'品鉴屋'};
  function lesson(id){
    const lesson=P.ROUTES.lesson(id);
    if(!lesson)return null;
    const {key:k,skill,more:other}=lesson;
    const more=other.length?' 再聊聊还能学'+other.map(key=>P.CIV.KNOW[key].name).join('、')+'。':'';
    const tip=known(k)?'这里的手艺都学会了。':'走近后按 E。';
    return row('travel',(known(k)?'已经学会':'可以学到')+' · '+skill.name,tip+skill.does.replace(/。$/,'')+'。'+more,
      go('去'+(workshop[id]||'地标'),id,'learn'),J.water(id)&&topic('看鱼情','fish',id));
  }
  const desk=()=> {
    const p=activePet(),pet=p || mine().find(q=>q===main()) || mine()[0],title=p?J.picName(p)+'在身边':pet?'等它回来':'从一声招呼开始';
    const rows=[homeRow()];
    const journey=p&&memoryRow(p);
    if(journey)rows.push(journey);
    if(!pet) {
      const wild=G.pets.find(q=>q.d.wild && !q.inDen && !q.inDoor && !q.isleHide);
      rows.push(row('desk','认识一位伙伴','野外的动物会自己生活。想靠近谁，就右键点它，给它取个名字。',
        wild&&choice('认识这只'+wild.sp.name,'wild',wild.d.id),choice('自己挑一只','adopt')));
    } else if(p) {
      const last=p.d.picnic, fave=last?.favorite, ready=fave&&count(fave);
      const growth=P.econ.growth(p);
      rows.push(row('desk',growth.title,growth.detail,panel('看它的喜好','pet',{pet:p.d.id}),
        panel('挑一份礼物','bag',{pet:p.d.id}),panel('做一顶帽子','craft',{pet:p.d.id,make:'straw'})));
      const intro=last ? '还记得'+name(last.place)+'那次野餐。'+(fave?'它喜欢'+item(fave)+'。':'装些不同的口味，再尝尝？') :
        '可以直接用背包里的点心。把它装进篮里，在哪儿停下都能一起吃。';
      rows.push(row('picnic',picnic.basket().length?'篮里还有'+picnic.basket().map(x=>item(x.id)).join('和'):'来一场小野餐',intro,
        ready&&picnic.basket().length<2&&choice('装一份'+item(fave),'pack',fave),topic('打开野餐篮','picnic')));
    }else{
      const q=pet.d.trip?mine().find(x=>!x.d.trip):pet;
      if(q)rows.push(row('desk',q.name+'在哪里？',
        G.save.settings.allAway?'大家在电脑里休息，准备好了随时叫它们回来。':
        q.d.hidden?'它已经回了家，留好点心再叫它出来吧。':q.inDoor?'它正从小门里出来，等它站稳再一起玩。':'在别处玩耍时，回城堡就能一起漫游。也可以请它来桌面陪你。',
        G.save.settings.allAway?menu('叫大家出来','toggleAll'):q.d.hidden?menu('叫伙伴出来','showAll'):go('回到城堡','castle'),
        !q.d.hidden&&!P.isMinimal?.()&&choice('来桌面陪我','view','top')));
    }
    const clockState=P.F.pomo, running=clockState.phase!=='off',minutes=G.save.settings.pomo.focus;
    const pending=mine().filter(q=>q.d.trip).sort((a,b)=>a.d.trip.end-b.d.trip.end);
    if(pending.length){
      const q=pending[0],trip=q.d.trip;
      rows.push(row('travel',q.name+'去了'+name(trip.to),(trip.end>Date.now()?clock(trip.end)+' 回来':'正在回家')+
        (pending.length>1?'，还有 '+(pending.length-1)+' 位伙伴在外面。':'。')+'等它回来再一起玩也行。',
        panel('看看行程','trip'),panel('收信','mail')));
    }
    const unread=econ().mail?.find(m=>!m.read);
    if(unread){
      const card=unread.card&&econ().cards?.find(c=>c.id===unread.card);
      const where=card&&J.placeOK(card.scene)&&card.scene;
      rows.push(row('mail','来自'+unread.from+'的信',unread.text,panel('读信','mail'),
        where&&J.has(where)&&topic('看'+name(where)+'的旅行灯','home',where)));
    }
    const mature=plots().filter(x=>x.info?.stage===3);
    if(mature.length) rows.push(row('field',mature[0].label+'可以收了','这次有 '+mature.length+' 块地成熟，留着也好。',topic('看我的地','field','garden')));
    rows.push(row('focus',running?(clockState.phase==='break'?'正在休息':'正在专注')+' · '+clock(clockState.end)+' 结束':'各忙各的，也能在一起',
      running?'番茄钟会自动交替专注和休息。':(P.isMinimal?.()?'去桌面小景看风景':'让伙伴回桌面')+'，或者一起专注 '+minutes+' 分钟。番茄钟会循环，想停随时停。',
      choice(running?'停下番茄钟':'开始专注','focus',running?'stop':'start'),
      choice(P.isMinimal?.()?'去桌面小景':'在桌面陪我','view',P.isMinimal?.()?'band':'top')));
    rows.push(row('time','日子按你的节奏来',G.save.settings.quiet?'工作模式中，伙伴会安静陪着你。':'可以给自己设个喝水、起身或自定义提醒。工作模式让伙伴安静下来。',
      menu('设提醒','reminders'),menu(G.save.settings.quiet?'结束工作模式':'安静陪我','quiet')));
    return group(title,near(),p?(p.moodName||'在你身边')+' · '+(p.affName||'伙伴')+'。'+picnic.appetite(p).cue :
      pet?'趁这会儿看看菜地、做顿饭，或者独自去转转。':'在桌上待一会儿，或者去风车脚下看看。随时能换个打算。',rows,{pet:p,companions:companions()});
  };
  // 全部选择沿用宠物菜单里的主角。远行、隐藏与暂时不便移动的伙伴说明原因。
  const waitFor=p=>p.d.trip?'远行中':p.d.hidden||G.save.settings.allAway?'休息中':
    p.held||p.inDoor||p.outing||p.doorBusy?.()?'稍等一会儿':'';
  function companions(){
    return mine().map(p=>({id:p.d.id,name:J.picName(p),species:p.sp?.name,
      active:p===main(),wait:waitFor(p)}));
  }
  function repeatRow(order){
    if(!order)return null;
    const label='再带一份 · '+(order.card.caption||order.card.food.map(item).join('、'));
    const clear=choice('不照这份带了','cancelReplay');
    if(order.extra)return row('picnic',label,'篮子里还有别的食物，点「拿回」放回背包。',clear);
    if(!order.lack.length)return row('album',label,'背包里有现成的，随时可以装篮。',
      {kind:'repeat',label:'装好这份',value:order.key,goal:order.card.place},clear);
    const {id,n}=order.lack[0],d=id.startsWith('d_') && P.LIFE.DISH[id.slice(2)];
    const title='还缺 '+n+' 份'+item(id);
    const source=d?{body:'厨房可以做，备好再装篮。',action:topic('看菜谱','meal',d.id)}:produce(id);
    const alt=shop(id);
    return row('album',title,source.body,source.action,alt&&source.action?.kind!=='shop'&&alt,clear);
  }
  const suggested={milk:'freshmilk',savory:'d_grilledfish',hot:'d_carrotsoup',fruit:'apple',green:'carrot',bake:'biscuit'};
  function tasteRow(want,pantry,basket){
    if(!want)return null;
    const stocked=basket.map(x=>x.id).concat(pantry);
    const ready=stocked.some(id=>picnic.flavor(id)===want.taste);
    const target=ready?want.also:want.taste, id=suggested[target];
    const has=stocked.find(k=>picnic.flavor(k)===target);
    const title='先尝'+picnic.tastes[want.taste]+'，再配'+picnic.tastes[want.also];
    if(ready && has)return row('desk',title,'合口味的第一口会被记住。两种味道搭在一起，伙伴会更开心。');
    const dish=id.startsWith('d_')&&P.LIFE.DISH[id.slice(2)];
    const a=dish?topic('做'+dish.name,'meal',dish.id):produce(id).action;
    return row('desk',title,'试试'+item(id)+'，也可以只带你喜欢的那一份。',a,shop(id,'买'+item(id)));
  }
  function picnicPlan(){
    const p=activePet(),place=pick('picnic',here()),basket=picnic.basket();
    const picnicPlace=id=>id==='desktop'?'桌面小景':name(id);
    const want=picnic.appetite(p,place);
    const pantry=Object.keys(econ().bag||{}).filter(id=>count(id)>0 && picnic.canEat(id));
    const wanted=id=>picnic.flavor(id)===want?.taste;
    pantry.sort((a,b)=>Number(wanted(b))-Number(wanted(a)) || Number(b.startsWith('d_'))-Number(a.startsWith('d_')));
    const rows=[],again=picnic.replay();
    if(again)rows.push(repeatRow(again));
    else if(!pantry.length && !basket.length) rows.push(row('field','先摘一颗水果','果子成熟就能摘。想吃热的，也可以备些材料下厨。',topic('看果树','field','orchard'),topic('挑道菜','meal')));
    if(!p)rows.push(row('desk',mine().length?'等伙伴到身边':'想和谁一起？',mine().length?'回来再吃也行，篮子会替你留好。':'可以右键身边的动物认养，也可以自己挑一只。',mine().length?topic('看看伙伴','desk'):choice('选伙伴','adopt')));
    else if(basket.length){
      const walk=G.isle&&!P.isle.fpOn();
      // 透明桌面与独立小景在旧记录里都叫 desktop，出发前要看玩家实际打开了哪一个。
      const local=place===here()&&!(place==='desktop'&&P.isMinimal?.());
      const head=local?'就在这里吃':'带去'+picnicPlace(place);
      const text=walk?'先进入漫游，找块平地停下，再按 N 拿出野餐布。':
        !local?(place==='desktop'?'到了小景，点「铺开野餐布」。':'找块平地停下，按 N 翻开生活手记。')+'也可以留在这里。':
        G.isle?'在平地坐下，点餐盘开吃。分享后还可以取景拍照。':'点盘子分享，没吃完的会留在篮里。';
      rows.push(row('travel',head,text,!local&&(place==='desktop'?choice('去桌面小景','view','band','picnic'):go('去'+name(place),place)),
        walk?go('进入漫游',here()):choice(local?'铺开野餐布':'就在这里吃','spread')));
    }
    return group(p?'和'+p.name+'去野餐':'野餐篮',place===here()?near():place,
      want?want.cue:'装好一两样食物，挑个喜欢的地方停一停。',rows,{
        select:select('想去哪里',place,['desktop','castle',...places()],picnicPlace),
        idea:!again&&tasteRow(want,pantry,basket),
        pantry:pantry.map(id=>({id,total:count(id),wanted:wanted(id)})),basket,pet:p,companions:companions()
      });
  }

  // 时间读取与菜畦判定走同一条逻辑。找得到成熟的，就不建议再等一茬。
  function plots() {
    return where('garden','plot').map(site=>{
      const info=econ().farm?.[site.i] ? P.econ.plotInfo(site.i) : null;
      const label=(site.i+1)+' 号地'+(info?'的'+item(info.crop):'');
      return {site,info,label};
    });
  }
  function produce(id) {
    let place,kind,test=()=>true;
    switch(id) {
      case 'applejuice':
        place='orchard';kind=count('apple')?'press':'fruit';test=s=>s.i===0;break;
      case 'breadflour':case 'wheat':
        place='farm';kind=id==='breadflour' && count('wheat')?'mill':'wheat';break;
      case 'freshmilk':case 'henegg':case 'combedwool':
        place='pasture';kind=({freshmilk:'trough',henegg:'nest',combedwool:'fleece'})[id];break;
      case 'honeyjar':case 'apple':case 'pear':case 'peach':
        place='orchard';kind=id==='honeyjar'?'hive':'fruit';
        if(kind==='fruit')test=s=>['apple','pear','peach'][s.i]===id;
        break;
      case 'fish_fresh':return {body:'在水边钓到能带回的鱼。',action:topic('去水边','fish')};
      case 'fish':return {body:'可以接配送、卖出收成，或用专注时间换小鱼干。',action:topic('帮忙送货','city')};
      default:{
        const crop=P.LIFE.PL[id];
        if(crop && !crop.rare){
          const fields=plots(), own=fields.filter(x=>x.info?.crop===id).sort((a,b)=>a.info.left-b.info.left)[0];
          if(own) {
            const ready=own.info.stage===3;
            return {body:own.label+(ready?'成熟了。':'约 '+wait(own.info.left)+' 成熟。'),
              action:go(ready?'去收菜':'去照看','garden',own.site.pk)};
          }
          const empty=fields.find(x=>!x.info);
          if(!empty) return {body:'六块地都有作物，收一茬再种吧。',action:topic('看菜园','field','garden')};
          const stocked=count(crop.seed)>0;
          const minutes=Math.ceil(P.econ.CROPS[id].min*(P.cropSpeed?.(id)||1));
          const supply=stocked?null:P.METRO?.quickQuote?.('garden',crop.seed);
          const source=stocked?'有'+item(crop.seed):supply?(supply.ok?supply.short:supply.why||supply.short):'播种时可用 '+P.econ.ITEMS[crop.seed].price+' 小鱼干买种';
          return {body:source.replace(/[，。]$/,'')+'。通常约 '+minutes+' 分钟成熟，雨水和浇灌能让它长得更快。',
            action:{...go('去'+(empty.site.i+1)+'号地','garden',empty.site.pk),crop:id}};
        }
        if(id.startsWith('p_')&&P.LIFE.PL[id.slice(2)]?.rare){
          const r=P.LIFE.PL[id.slice(2)],pot=econ().gh?.pots?.find(x=>x?.id===id.slice(2));
          const grow=pot||count('r_'+r.id);
          return {body:grow?'在家里花房养好再收。':'从'+name(r.from)+'带回'+item(r.seed)+'，在家中花房培育。',action:grow?panel('看花房','gh'):topic('去找种苗','travel',r.from)};
        }
        const recipe=P.CRAFT.RECIPES.find(r=>r.out?.[id]);
        if(recipe){
          const skill=recipe.need&&!known(recipe.need) && P.CIV.KNOW[recipe.need];
          const place=skill?.where.find(k=>P.DEST.B[k]?.know===recipe.need);
          if(place)return {body:'在'+name(place)+'学会'+skill.name+'，回工坊加工。',action:go('去学手艺',place,'learn')};
          return {body:'到城堡工坊，选择「'+recipe.name+'」。',action:go('去工坊','castle','workshop')};
        }
        if(P.econ.mailOrder(id))return {body:'在行囊里邮购一份，送到背包。',action:panel('去邮购','shop',{id})};
        if(M.source(id))return {body:'可以在'+M.source(id).name+'买到。',action:shop(id)};
        return {body:'查看现有物资和用法。', action:panel('看背包','bag')};
      }
    }
    const sites=where(place,kind).filter(test);
    const site=sites.find(s=>C.action(s).verb!=='wait')||sites[0];
    if(!site)return {body:'可去'+name(place)+'看看。',action:go('去'+name(place),place)};
    const action=C.action(site),waiting=action.verb==='wait';
    const tip=kind==='wheat' && id==='breadflour'?'收麦后，在风车边磨粉。':
      kind==='trough' && action.verb==='feed'?'给奶牛添草，吃完就能挤奶。':action.text;
    return {body:name(place)+' · '+tip,action:go(waiting?'去看看':kind==='mill'?'去磨粉':kind==='press'?'去榨汁':kind==='wheat'?'去收麦':'到现场',place,site.pk)};
  }
  function offering(id,n=1){
    const source=M.source(id);
    if(!source)return '';
    return ' · '+source.name+(source.available===0?'上次缺货':'约 '+(n*source.price)+' 小鱼干');
  }
  const mealIds=()=>[...new Set(['milkbread','fruitcup','carrotsoup','tomatoegg','pancake',...Object.keys(P.LIFE.DISH)])]
    .filter(k=>P.LIFE.DISH[k]);
  const mealReady=k=>Object.entries(P.LIFE.DISH[k].need).every(([id,n])=>count(id)>=n);
  function mealChoice(){
    const saved=pick('meal');
    if(saved&&Object.hasOwn(P.LIFE.DISH,saved))return saved;
    // 新档第一顿就能用背包中现成的两根胡萝卜。之后优先展示自己的选择或刚做好的成品。
    const cooked=read().rows?.find(x=>x.kind==='cook'&&x.id?.startsWith('d_')&&count(x.id))?.id.slice(2);
    return cooked||mealIds().find(mealReady)||'milkbread';
  }
  function meal() {
    const dishes=P.LIFE.DISH,ids=mealIds(),current=mealChoice();
    const d=dishes[current]||dishes[ids[0]],k=d.id,id='d_'+k;
    const ready=mealReady(k),have=count(id),rows=[];
    if(have)rows.push(row('picnic','有 '+have+' 份可以吃','装到篮里和伙伴分享，或者留给出发的伙伴作便当。',
      picnic.basket().length<2 ? choice('装一份','pack',id):topic('看野餐篮','picnic'),panel('准备便当','trip',{bento:id})));
    if(ready)rows.push(row('meal','材料都齐了','到家里的厨房，选「'+d.name+'」。做好的饭菜会进背包。',go('去厨房','castle','cook')));
    for(const [need,total] of Object.entries(d.need)) {
      const got=count(need),lack=total-got;
      if(lack<=0) continue;
      const source=produce(need);
      const price=offering(need,lack);
      rows.push(row('field','还缺 '+lack+' 份'+item(need), price ? source.body.replace(/。$/,'')+price : source.body,source.action,shop(need)));
    }
    if(!ready && M.source(id))rows.push(row('city','想快一点？','也可以买一份做好的'+d.name+offering(id),shop(id)));
    if(!ready && !have)rows.push(row('home','回家再烧火','备齐食材，在厨房选「'+d.name+'」。愿意慢慢等的话，菜地会按现实时钟生长。',panel('看看菜谱','cook',{dish:d.id})));
    const needs=Object.entries(d.need).map(([id,total])=>({id,total,got:count(id)}));
    return group(d.name,k==='fruitcup'?'orchard':k==='milkbread'?'farm':k.includes('fish')?'brook':'garden',d.desc,rows,
      {needs,select:select('换道菜',k,ids,x=>dishes[x].name+(count('d_'+x)?' · 有成品':mealReady(x)?' · 可做':''))});
  }

  function field(){
    const ids=fieldIds(),saved=pick('field',ids.includes(here())?here():'garden'),id=ids.includes(saved)?saved:'garden';
    const rows=[],sites=C.sites(id);
    const at=(label,s)=>s&&go(label,id,s.pk);
    let body=P.ROUTES.stories[id][1];
    if(id==='garden'){
      const fields=plots(),ripe=fields.filter(x=>x.info?.stage===3),empty=fields.filter(x=>!x.info);
      const growing=fields.filter(x=>x.info&&x.info.stage!==3).sort((a,b)=>a.info.left-b.info.left);
      const cost=P.CIV.waterCost?.()??(known('drip')?1.5:5),water=econ().civ?.water??300;
      body=ripe.length+' 块可以收，'+growing.length+' 块在长，'+empty.length+' 块空地。水窖还有 '+Math.floor(water)+' 升。';
      if(ripe.length) {
        const a=ripe[0],d=Object.values(P.LIFE.DISH).find(x=>Object.hasOwn(x.need,a.info.crop));
        rows.push(row('field',a.label+'成熟了','收菜会带走地力，下一茬可以换一种作物。',at('去收获',a.site),d&&topic('做'+d.name,'meal',d.id)));
      }
      if(growing.length) {
        const thirsty=growing.filter(x=>x.info.canWater??((x.info.water??econ().farm[x.site.i].water??0)<3));
        const a=thirsty[0]||growing[0],f=a.info;
        const rain=f.rainWater>=.05?'这茬接过 '+f.rainWater.toFixed(1)+' 升雨。':'';
        const damp=Number.isFinite(f.moisture)?'根边的土'+['偏干','微潮','湿润','很湿','已浸透'][Math.min(4,Math.floor(f.moisture*5))]+'。':'';
        const tip=!thirsty.length?'暂时不用再浇。':water<cost?'水窖不够，等雨给它补水。':'水泵能浇 '+Math.min(thirsty.length,Math.floor(water/cost))+' 块地，每块 '+cost+' 升。';
        rows.push(row('time',a.label+'约 '+wait(f.left)+' 成熟',rain+damp+tip,at('看这块地',a.site),
          thirsty.length>0&&water>=cost&&at('去压水泵',sites.find(x=>x.kind==='pump'))));
      }
      if(empty.length){
        const first=empty[0].site;
        const seeds=Object.keys(econ().bag||{}).filter(k=>count(k)&&P.econ.ITEMS[k]?.kind==='seed');
        rows.push(row('field','选一颗种子',seeds.length?'带着'+seeds.slice(0,2).map(item).join('、')+'。还能去花房买别的品种。':'田边有少量种子可买，也能去维洛拉港挑选。',
          at('去'+(first.i+1)+'号地',first),go('百合花房','metro',7402)));
      }
      const pile=econ().country?.brewCompost;
      rows.push(row('leaf','让土地歇一歇',pile?pile.ready<=Date.now()?'黑土熟成了，可以施用。':'咖啡渣正和落叶一起熟化，'+clock(pile.ready)+' 就好。':
        count('coffeeGrounds')?'把咖啡渣拌进落叶，八小时后给六块地施肥。':'堆肥箱里能找鱼饵。做过咖啡的话，还能把渣拌进落叶。',
        at('去堆肥箱',sites.find(s=>s.kind==='compost')),!pile&&!count('coffeeGrounds')&&go('去咖啡角','castle','coffeeHome')));
    }else{
      // 同类麦垄和蜂箱优先指路到真正可用的一处，果树按果实区分。
      const groups=new Map();
      for(const s of sites){
        const k=s.kind==='fruit'?s.kind+s.i:s.kind, found=groups.get(k);
        if(!found || C.action(found).verb==='wait' && C.action(s).verb!=='wait') groups.set(k,s);
      }
      for(const s of groups.values()){
        const act=C.action(s),busy=act.verb==='wait',t=s.kind;
        const dish=({fruit:'fruitcup',hive:'fruitcup',wheat:'milkbread',mill:'milkbread',trough:'milkbread',nest:'tomatoegg'})[t];
        const tip=({trough:'挤出的鲜奶可以和麦粉烤面包，也能给自己做拿铁。',fleece:'两束羊毛可以在工作间织一顶帽子。',mill:'麦粉加上鲜奶就能烤小面包。',
          press:'带一个苹果，沿压杆接一杯鲜汁。',wheat:P.season?.()==='winter'?'取两小捆冬麦，够磨两份面粉。':'收两份麦子，麦田会自行复播。',hive:'花蜜可以搭配水果，也可以拿去做鱼饵。',fruit:'洗净就能装进野餐篮。',nest:'带回两颗鸡蛋，可以炒菜或烘焙。',
          coffeeBed:'铺开红果约 90 秒，在日晒中途可以翻动。',coffeeMill:'一批生豆回家烘焙后够做五杯。',coffeeTree:'红果摘下来，送上北坡的日晒床。'})[t];
        rows.push(row(id==='coffee'?'cup':'field',act.text,busy?s.nm+' · 可以先忙别的。':tip||s.nm,!busy&&at('去'+s.nm,s),
          dish&&topic('看菜谱','meal',dish),t==='fleece'&&panel('看工作间','craft')));
      }
      if(id==='coffee')rows.unshift(row('cup','想现在喝一杯？','家里备好的熟豆也能直接冲煮。咖啡留给自己。',go('去咖啡角','castle','coffeeHome')));
    }
    rows.push(lesson(id));
    return group(name(id),id,body,rows,{select:select('田园去处',id,ids)});
  }
  function fish(){
    const ids=['castle',...places().filter(J.water)],chosen=pick('fish',J.water(here())?here():'brook');
    const id=ids.includes(chosen)?chosen:ids[0],kind=J.water(id);
    const fish=D.pool(kind,id==='castle'?'home':id).map(([f])=>f).filter(f=>!['junk','letter'].includes(f.eff));
    const baits=Object.keys(D.BAIT).map(k=>({k,pool:fish.filter(f=>D.PREF[f.id]?.includes(k)),n:count(D.BAIT[k].item)}))
      .filter(x=>x.pool.length).sort((a,b)=>Number(b.n>0)-Number(a.n>0)||b.pool.length-a.pool.length);
    const bait=baits[0],rows=[],bite=fish.filter(f=>!econ().dex?.[f.id]);
    const desc=fish.length?'这个时段有 '+fish.length+' 种水生动物。'+(bite.length?'有机会初见'+bite.slice(0,2).map(f=>f.name).join('、')+'。':'这里的种类已经见过了，看看能不能遇到不同花色。'):'这会儿鱼群很少，换个水域试试。';
    const pier=id==='brook'&&P.BROOK?.spots?.[0];
    rows.push(row('fish',kind==='polar'?'在冰上等一等':'等浮漂真正沉下去',
      pier?'走到栈桥，按 L 选饵。等浮漂沉下去再按 E 收竿。想换个地方，按 Tab 看其他钓位。':
      '按 Tab 找地图上的鱼标记，走到岸边按 L 选饵、E 收竿。空钩也能试一试。',
      pier?go('去'+pier.name,id,{address:pier.id}):
      id===here() && P.isle.fpOn() ? choice('回到水边','close'):go(id==='castle'?'去林间泉':'动身去'+name(id),id,id==='castle'?'fish':undefined),panel('鱼图鉴','fish')));
    if(bait)rows.push(row('leaf',(bait.n?'带着':'可以试试')+D.BAIT[bait.k].name,
      bait.pool.slice(0,3).map(f=>f.name).join('、')+'喜欢这种饵。'+(bait.n?'背包里有 '+bait.n+' 份。':
        id==='brook'?'听瀑亭有自助饵箱，能买蚯蚓、蟋蟀、面团或拟饵。':'城里有饵，菜园的堆肥箱里还能找蚯蚓。'),
      !bait.n&&(pier?go('去听瀑亭','brook',P.BROOK.box.pk):shop(D.BAIT[bait.k].item,'到港口买饵')),!bait.n&&go('去找蚯蚓','garden',where('garden','compost')[0]?.pk)));
    if(D.BY.caver&&!econ().dex?.caver&&P.scene?.go&&P.ANGLING?.desktop){
      rows.push(row('fish','听一听林下的水声','桌面小景里有一汪暗潭。点水面选红虫，等浮漂沉下去再点一次。月砂盲鱼记入图鉴后会游回去。',
        choice('去桌面林下暗潭','view','band','undergrove')));
    }
    const fresh=count('fish_fresh');
    if(fresh) {
      const recipe=Object.values(P.LIFE.DISH).find(d=>d.need.fish_fresh);
      rows.push(row('meal','带回了 '+fresh+' 份鲜鱼','做好料理再带去野餐，或者到森林学会烟熏，回工坊加工。',recipe&&topic('看看'+recipe.name,'meal',recipe.id),
        known('smoke')?go('去工坊','castle','workshop'):go('学烟熏','forest','learn')));
    }
    if(id!=='castle' && J.has(id))rows.push(row('home','把水岸留在家里','这里已经有属于你们的经历了。',topic('看纪念手作','home',id)));
    return group(id==='castle'?D.WATERS.pond:name(id),id,desc,rows,{select:select('垂钓水域',id,ids,k=>k==='castle'?D.WATERS.pond:name(k)+' · '+D.WATERS[J.water(k)])});
  }
  function homeRow(){
    const where=here(),home=where==='castle';
    return row('home',home?'古树上的家':'家在云海上',
      home?'沿回廊到厨房和花房，过长桥去星环亭。':'门厅通向各个房间。想出去走走，可以从星环亭挑个去处。',
      go(home?(P.isle?.fpOn?.()?'继续漫游':'进屋走走'):where==='desktop'?'进城堡':'回城堡','castle','home'),
      go('自由布置','castle','furn'),go('去星环亭','castle','gate'));
  }
  const seeLamp=q=>q?.placed&&go('去'+room(q.room),'castle',{visit:q.id});
  function memoryRow(p){
    const saved=J.memories(p);
    if(!saved.length)return null;
    const e=saved[0],q=P.SOUVENIR.catalog().find(q=>q.place===e.place);
    const selected=J.moment(e.place);
    const placed=q?.placed && selected?.pet===e.pet && selected?.at===e.at;
    return row('history',J.picName(p)+'的回忆',e.text+(placed?'。那天的灯放在'+room(q.room)+'。':''),
      placed&&seeLamp(q),choice('一起回想','memories',p.d.id),!placed&&topic('带回家','home',e.place));
  }
  function home(){
    const list=P.SOUVENIR.catalog(),saved=pick('home');
    const entry=list.find(x=>x.place===saved);
    if(!entry){
      const p=activePet(),rows=[homeRow()],journey=p&&memoryRow(p);
      if(journey)rows.push(journey);
      const latest=list.filter(q=>q.placed).sort((a,b)=>(econ().keepsakes?.[b.place]?.at||0)-(econ().keepsakes?.[a.place]?.at||0))[0];
      if(latest)rows.push(row('home',latest.name+' · '+room(latest.room),J.memory(latest.place),
        seeLamp(latest),topic('看看这盏灯','home',latest.place)));
      const rare=Object.keys(P.LIFE.PL).find(k=>count('r_'+k)>0);
      rows.push(row('leaf','花房与厨房',rare?'带回的'+item('r_'+rare)+'可以种在花房。':'试试用手头的食材做饭。带回的种苗可以种到花房里。',
        panel('去花房','gh'),topic('挑道菜','meal'),go('去咖啡角','castle','coffeeHome')));
      rows.push(row('craft','回廊与工坊','做一张大家都能坐的长椅，摆在回廊上。也可以在工坊加工食材。',
        panel('看工作间','craft'),panel('布置回廊','home'),go('去工坊','castle','workshop')));
      const places=list.slice().sort((a,b)=>(read().atlas?.[b.place]?.stamp?.at||0)-(read().atlas?.[a.place]?.stamp?.at||0));
      const select={label:'旅行灯',id:'',values:[['','选一段旅行'],...places.map(v=>[v.place,name(v.place)+' · '+v.name])]};
      return group('浮岛城堡','castle',p?'和'+J.picName(p)+'一起生活。房间可以随时重排。':'屋子已经收拾好了。认养前就可以进来，随意挪动家具。',rows,{select});
    }
    const edit=go('自由布置','castle','furn');
    if(!entry)return group('今天住成什么样？','castle','先给伙伴留个舒服的角落。',[row('home','回家看看','选好家具就能摆，之后也能收起来或换个位置。',edit)]);
    const {place,id,materials,owned,placed}=entry;
    const rows=[],stamp=read().atlas?.[place]?.stamp;
    const choose=choice(placed?'看旅行灯':owned?'去安放':'挑选颜色','build',place);
    if(owned)rows.push(row('home',placed?'摆在'+room(entry.room):'已经做好了',placed?'走近按 E 看这盏灯，也能在布置里换个位置。':'这盏灯已经收入家居目录。',seeLamp(entry),choose));
    else{
      if(!stamp){
        const d=J.depth(place);
        rows.push(row('travel','给旅行灯留一段回忆',d?'在'+d.label+'做完「'+P.FIELDWORK.cards[place].title+'」，就有了灯里的故事。':
          '在'+name(place)+'劳动、探访地标、野餐，或等伙伴带回当地见闻。',topic('去看看','travel',place),!d&&topic('带上野餐篮','picnic',place)));
      }
      let total=0;
      for(const [part,n] of Object.entries(materials)){
        const lack=n-count(part);
        if(lack<=0)continue;
        const store=M.source(part);
        if(store)total+=store.price*lack;
        rows.push(row('city','还缺 '+lack+' 份'+item(part),'维洛拉港'+offering(part,lack)+'。',shop(part,'去选购')));
      }
      if(total>count('fish'))rows.push(row('city','材料费还差约 '+(total-count('fish'))+' 小鱼干','帮街坊送一趟货，或者卖一点多出的收成。',topic('去搭把手','city'),panel('看背包','bag')));
      if(stamp&&!total)rows.push(row('home','材料都带齐了','给灯挑选釉色与灯光，再选一间房。放下以后还可以随时调整。',choose));
    }
    if(stamp){
      const kept=read().atlas[place].kept,photos=read().photos?.filter(x=>x.place===place);
      const photo=photos?.find(x=>x.key===(kept||stamp).photo)||photos?.[0];
      const newer=kept&&stamp.at>kept.at;
      const actor=mine().find(p=>p.d.id===J.moment(place)?.pet);
      rows.push(row('album',actor?J.picName(actor)+'那天的经历':kept?'这盏灯记得':'留在灯里的那一天',J.memory(place),
        photo&&choice('看野餐照','openPhoto',photo.key),
        newer&&choice('换成最近经历','remember',place),
        !photo&&(J.depth(place)?topic('去看看','travel',place):topic('在这里野餐','picnic',place))));
    }
    rows.push(row('craft','在家里做点小东西','用麦秆给伙伴编顶草帽，也可以做一张木长椅，摆在回廊。',panel('看工作间','craft'),panel('布置回廊','home')));
    const needs=owned?[]:Object.entries(materials).map(([id,total])=>({id,total,got:count(id)}));
    return group(entry.name||item(id),place,entry.desc||'灵感来自'+name(place)+'。',rows,
      {lamp:place,needs,edit,select:select('旅行灯',place,list.map(x=>x.place),k=>name(k)+' · '+list.find(x=>x.place===k).name)});
  }
  function city(){
    const m=econ().metro,rows=[],box=m?.carry,order=m?.request,shopAt=id=>M.source(id)?.pk,shopping=J.shopping();
    const stop=M.site(7404).name;
    const market=row('city','去维洛拉港挑货','生鲜、烘焙、花种、木作和鱼饵都能买。到柜台按 E，也能查原料和做法。',
      panel('看全市物资','shop',{shop:'all'}),go('去逛街','metro'));
    if(!box)rows.push(market);
    if(box) {
      const dest=M.source(box.id);
      rows.push(row('city',item(box.id)+'要送到'+dest.name,'箱子在你手里。到柜台按 E，在街坊委托里签收，货物就会补上货架。',go('去签收','metro',dest.pk)));
      rows.push(market);
    } else {
      const after=(m?.freightAfter||0)*M.STEP;
      rows.push(row('travel',after>Date.now()?'下一批约 '+clock(after)+' 调度':'顺路捎一箱货',
        '去'+stop+'，在街坊委托里接货。签收后拿到运费，店里多一批货。',go('去驿站','metro',7404)));
    }
    if(order && !order.done && order.period===Math.floor(Date.now()/(M.STEP*16))){
      const id=order.id,have=count(id)>0,source=produce(id);
      rows.push(row('field','阿达需要一份'+item(id),
        (have?'带着去'+M.source(id).name+'的柜台交付。':source.body)+' 这份采购需求到 '+clock((order.period+1)*M.STEP*16)+' 更新。',
        have?go('送过去','metro',shopAt(id)):source.action));
    }
    if(m?.totes || count('coffeeGrounds')) rows.push(row('leaf','送回循环利用',
      [m?.totes&&m.totes+' 只周转箱可以还给驿站。',count('coffeeGrounds')&&'咖啡渣可送去花房或议事厅。'].filter(Boolean).join(''),
      go('去议事厅','metro',7405),count('coffeeGrounds')&&topic('自己堆肥','field','garden')));
    const next=Object.keys(M.projects).filter(k=>(m?.projects?.[k]||0)<2);
    const can=next.filter(k=>(m?.merit||0)>=((m?.projects?.[k]||0)+1)*3);
    rows.push(row('home',can.length?'可以共建'+M.projects[can[0]][0]:'一起改变这座城',
      '现有 '+(m?.merit||0)+' 点贡献。学手艺、交付、回收都能帮上忙。去议事厅选择向阳晒棚、蓄水或渡船。',go('去议事厅','metro',7405)));
    rows.push(row('city','跟着一种物资走','到店挑一件东西，翻开来历手记，看看它怎样加工、运送到店。也可以亲手试一试。',shop('kit_oak','看蜂蜡木板'),shop('d_milkbread','看面包')));
    if(!shopping)rows.splice(1,0,row('book','想带什么回家？','在菜谱、工作间和旅行灯旁点「记入采购单」。同一家店缺的东西会写在一起。',
      topic('挑道菜','meal'),topic('挑一盏灯','home'),panel('做点手工','craft')));
    else for(const q of shopping.missing){
      const src=produce(q.id);
      if(!q.pk)q.source=src;
      else if(src.action.kind==='go'&&P.DEST.B[src.action.value]?.country){
        const label=({farm:'农场',pasture:'牧场',orchard:'果园',garden:'菜园'})[src.action.value];
        q.farm={action:src.action,label:label||name(src.action.value),body:src.body};
      }
    }
    const details=!shopping?'身上有 '+count('fish')+' 条小鱼干。营业时间外有自助柜，实际售价和库存到店再看。':
      !shopping.missing.length?'背包里都备齐了。用掉材料时，手记会帮你再算算还缺什么。':
      shopping.missing.some(q=>q.farm)?'点材料去柜台，按 E 选购。点绿叶去田园，自己采到的也会从清单里划掉。':
      shopping.missing.some(q=>q.pk)?'挑一件缺的材料，到了柜台按 E 选购。实际售价和库存到店再看。':
      '这几样材料得自己准备。点一下看看，在哪里可以采到？';
    return group('维洛拉港','metro',details,rows,{shopping});
  }
  function inValley(id,ids){
    const F=P.FIELDWORK,room=J.depth(id),title=room.label.split(' · ')[1],card=F.cards[id],s=F.state(id);
    const resume=F.revisit(id,s),i=F.guide(id,s),piece=F.pieces(id)[i<0?resume?.i:i];
    const way=F.action(piece,s),waiting=P.econ.findDepth?.(id);
    const path=({meadow:'谷口的梯田旁开着三色野花。',undergrove:'沿雨林的侧径，找长满青苔的倒木。',cave:'走进浅水，音石上的一、二、三道亮纹代表低、中、高音。'})[id];
    const rows=[row('travel',room.label,'从家园西侧天坑下谷。'+path,go('带我去'+title,id))];
    const help=resume?.ready?'带来的'+resume.goods+'能在这里用上。':'';
    rows.push(row('craft',(resume?.title||card.title)+' · '+piece.nm,help+((s.care||s.done||s.wake)?resume?.story||card.story:card.story)+
      ' 对准目标，按 E '+way+'。'));
    if(id==='undergrove')rows.push(row('leaf',known('logshroom')?'学会了段木种菇':'段木种菇',
      known('logshroom')?P.CIV.KNOW.logshroom.does:'让菌丝连起两段朽木，就懂得怎么种菇了。'));
    const rare=P.LIFE.rareAt(id),cutting=rare&&item('r_'+rare),seeded=rare&&econ().samples?.[rare];
    if(rare)rows.push(row('leaf',P.LIFE.PL[rare].name+'的原乡',
      seeded?'带回过'+cutting+'。种在家中花房，收获时还可以留种。':'完成「'+card.title+'」可以带回'+cutting+'。',
      (seeded||count('r_'+rare))&&panel('看花房','gh')));
    const saved=read().atlas?.[id]?.stamp;
    rows.push(row('home',saved?.text||'带走一段回忆',waiting?'看看'+title+'旁边的'+waiting[1]+'。今天做完第一轮就能收进图册。':
      saved?'这段经历可以留在旅行灯里。':'亲手做完一轮，这一页就会留下你们的故事。',saved&&topic('看旅行灯','home',id)));
    const send=F.exchange(id);
    if(send?.ready)rows.push(row('travel',send.goods+' · '+name(send.to),'送去'+name(send.to)+'，下一轮可以试试别的做法。',topic('看看去处','travel',send.to)));
    return group(name(id),id,card.story,rows,{select:select('下一站',id,ids,k=>name(k)+(J.has(k)?' · 有回忆':''))});
  }
  function travel(){
    const ids=[...new Set([...places(),...Object.keys(P.FIELDWORK?.chambers||{})])],fallback=J.placeOK(here())?here():read().rows?.find(x=>J.placeOK(x.place))?.place||'forest';
    const chosen=pick('travel',fallback),id=ids.includes(chosen)?chosen:fallback;
    if(J.depth(id))return inValley(id,ids);
    const site=read().atlas?.[id],b=P.DEST.B[id];
    const rows=[],spot=name(id);
    if(id==='metro')rows.push(row('city','从铁锚驿站出发','沿街送货、采购，或者选一种物资学做法。',topic('看看街坊','city'),go('去驿站',id,7404)));
    else if(id==='brook')rows.push(row('fish','听溪湾的水声','从林间木栈桥抛出鱼竿，或在树荫下吃一餐。',topic('看看鱼情','fish',id),go('去钓场',id)));
    else if(b.country) rows.push(row('field',P.ROUTES.stories[id][0],'看一眼现在能做什么，再决定从哪里开始。',topic('看物产','field',id),go('去'+spot,id)));
    else rows.push(lesson(id));
    const handoff=P.FIELDWORK?.exchange(id);
    if(handoff?.craft&&handoff.ready)rows.push(row('travel',handoff.toLabel, handoff.goods+'能用在这里。回家后从西侧天坑下谷。',topic('找手艺','travel',handoff.craft)));
    const rare=P.LIFE.rareAt(id);
    if(rare){
      const plant=P.LIFE.PL[rare],stock=count('r_'+rare),tried=econ().samples?.[rare];
      const cutting=item(plant.seed);
      const detail=stock?'带着 '+stock+' 份'+cutting+'，可以种到城堡花房。':tried?'在这里带回过'+cutting+'。收获时可以留种，也能请伙伴远行时再带回来。':
        P.FIELDWORK?.book?.[id]?.gift===plant.seed?'第一次完成「'+P.FIELDWORK.book[id].title+'」能带回一份'+cutting+'。也可带认养的伙伴在地标学习。':
        '带着认养的伙伴，第一次到这里的地标学习，就能捎回一份'+cutting+'。';
      rows.push(row('leaf',plant.name+'的原乡',detail,
        stock||tried?panel('看花房','gh'):!mine().length&&choice('认识伙伴','adopt')));
    }
    rows.push(row('picnic',site?.stamp?.text || (site?.visit?'上回在这里停过':'选一处好风景'),
      site?.stamp?'可以把喜欢的回忆留在一盏旅行灯里。':'在这里亲手做点事、吃一顿野餐，或等伙伴带回见闻，就有了旅行灯的灵感。',
      site?.stamp&&topic('看旅行灯','home',id),topic('带上野餐','picnic',id)));
    const trip=P.econ.away(),spare=mine().find(q=>q!==main() && q!==P.mainPet?.() && !q.d.trip);
    if(trip){
      const t=trip.d.trip;
      rows.push(row('mail',trip.name+'正乘热气球去'+name(t.to),
        (t.end>Date.now()?clock(t.end)+' 回家。':'快到家了。')+'这时你仍然可以和主角一起出发。',
        panel('看行程','trip',{to:t.to,pet:trip.d.id}),panel('收信','mail')));
    }else rows.push(row('mail',spare?'也可以让伙伴独自去':'再邀一位伙伴',
      !spare?'主角留在身边，其他伙伴可以独自坐热气球远行。':
        rare?'回来时捎上'+item('r_'+rare)+'，种在城堡花房。':'把做好的料理当便当，等它带回见闻。',
      spare?panel('看伙伴远行','trip',{to:id,pet:spare.d.id}):choice('挑伙伴','adopt')));
    return group(spot,id,P.ROUTES.stories[id][1],rows,{select:select('下一站',id,ids,k=>name(k)+(J.has(k)?' · 有回忆':''))});
  }
  const routes={desk,picnic:picnicPlan,meal,field,fish,home,city,travel};
  function current(){
    const pinned=read().topic;
    if(pinned && Object.hasOwn(routes,pinned))return pinned;
    if(pinned==null&&(picnic.basket().length||picnic.replay()))return 'picnic';
    const place=here();
    if(place==='desktop')return 'desk';
    if(place==='castle')return 'home';
    if(place==='metro')return 'city';
    if(place==='brook')return 'fish';
    return fieldIds().includes(place)?'field':'travel';
  }
  function plan(key=current()){
    return (Object.hasOwn(routes,key)?routes[key]:desk)();
  }
  Object.assign(J,{clock,current,plan,produce,companions,mealChoice});
})();
