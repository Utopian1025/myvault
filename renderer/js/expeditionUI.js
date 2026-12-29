// 行囊的页面只挑选、预览与带路。物资、料理、远行、城市和生活手记各自完成结算。
(function(){
  'use strict';
  const P=window.PP,G=P.G,C=P.econ,I=C.ITEMS,L=P.LIFE,M=P.METRO,A=P.METRO_ART;
  const e=C.E, ico=A.icon, stamp=P.expeditionArt.svg;
  const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
  const pages=[
    ['bag','随身',[['bag','背包'],['pet','伙伴'],['shop','采购']]],
    ['machine','居家',[['cook','厨房'],['craft','手作'],['home','布置'],['gh','花房'],['civ','冰窖与家务']]],
    ['sail','出行',[['trip','去哪儿'],['mail','信箱'],['book','纪念物']]],
    ['leaf','观察',[['plant','植物'],['fish','鱼类'],['eco','浮岛生态']]]
  ];
  const current=tab=>pages.find(row=>row[2].some(([id])=>id===tab));
  const idOf=p=>p?.d?.id;
  const active=()=>C.mine().find(p=>idOf(p)===state.pet)||C.main();
  const clock=t=>new Date(t).toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit',hour12:false});
  const duration=min=>min>=60?(min/60)+' 小时':min+' 分钟';
  const name=id=>C.sceneName(id);
  const keys=()=>Object.keys(e().bag).filter(id=>C.has(id));
  const nav=(where,text,goal='')=>`<button data-way="${esc(where)}" data-target="${esc(goal)}">${esc(text)}${ico('right',13)}</button>`;
  const choose=(key,id,label,selected)=>`<button data-${key}="${esc(id)}" aria-pressed="${selected===id}">${esc(label)}</button>`;
  const options=(rows,selected)=>rows.map(([id,n])=>`<option value="${esc(id)}" ${selected===id?'selected':''}>${esc(n)}</option>`).join('');
  const list=(key,rows,sel,label)=>`<select aria-label="${esc(label)}" data-select="${key}">${options(rows,sel)}</select>`;
  const itemName=id=>I[id]?.name||'物品';
  const routeImage=(id,alt='')=>P.journal?.depth?.(id)?P.journal.art.scene(id):`<img src="art/routes/${esc(id)}.webp" alt="${esc(alt)}" draggable="false">`;
  const blank=(text,act='')=>`<div class="ex-empty">${ico('leaf',27)}<p>${esc(text)}</p>${act}</div>`;
  let state,kitchen;
  const live=()=>state?.el.isConnected && state.owner===G.save;
  // 手记中的每道菜都有单独的图，锅前、背包、便当在同一张食谱上找。
  function art(id){
    const item=I[id];
    if(!item)return ico('box');
    if(id.startsWith('bait_')&&P.ANGLING?.baitArt){const art=P.ANGLING.baitArt(id);if(art)return art;}
    const seed=item.kind==='seed'?item.crop:item.kind==='rseed'?item.plant:null;
    if(seed&&L.PL[seed])return `<canvas data-part="${seed}:0:3"></canvas>`;
    if(M.goods[id])return A.item(id);
    if(P.journal?.art&&['applejuice','smoked_fish','dried_fish','pickle','jam','seeds','flatbread','jerky','treefruit','mushroom'].includes(id))return P.journal.art.food(id);
    if(item.kind==='dish')return P.journal.art.food(id);
    if(item.pic&&P.CRAFT)return `<img class="ex-bait" src="${P.CRAFT.iconURL(id)}" alt="">`;
    const plant=item.plant||L.PL[id]?.id||(id.startsWith('p_')?id.slice(2):null);
    if(plant&&L.PL[plant])return `<canvas data-part="${plant}:${item.plant?0:3}:3"></canvas>`;
    if(id==='fish_fresh')return `<canvas data-catch="crucian" width="130" height="76"></canvas>`;
    return `<canvas data-symbol="${esc(item.icon||'star')}"></canvas>`;
  }
  const image=id=>`<span class="ex-image">${art(id)}</span>`;
  const inventory=(id,q)=>`<em class="${q?'ex-ok':''}">${q?'× '+q:'缺货'}</em>`;
  const header=(key,filters,filter,placeholder,extra='')=>`<div class="ex-filter">
      ${list(key,filters,filter,'筛选'+placeholder)}
      <label>${ico('search',16)}<input class="ex-query" type="search" placeholder="${esc(placeholder)}" value="${esc(state.query)}" maxlength="28" aria-label="${esc(placeholder)}"></label>${extra}
    </div>`;
  const found=(id,other='')=>!state.query.trim() || (itemName(id)+other).includes(state.query.trim());
  const narrow=()=>window.matchMedia('(max-width:620px)').matches;
  const shelves={bag:'回背包',shop:'回货架',cook:'回菜谱',craft:'回手作'};
  const split=(detail,cards,more='')=>`<div class="ex-split${state.reading?' reading':''}">
    <aside><button data-shelf="">‹ ${shelves[state.tab]}</button>${detail}</aside>
    <div class="ex-shelf"><div class="ex-grid">${cards}</div>${more}</div></div>`;
  function tile(key,value,id,sub,selected,flag=''){
    return `<button class="ex-item" data-${key}="${esc(value)}" aria-pressed="${selected===value}">
      ${image(id)}<b>${esc(itemName(id))}</b><small>${sub}</small>${flag?'<i>'+esc(flag)+'</i>':''}
    </button>`;
  }
  function intro(id,sub,note){
    return `<div class="ex-intro">${image(id)}<div><small>${esc(sub)}</small><h3>${esc(itemName(id))}</h3></div></div>
      <p>${esc(note||I[id].desc)}</p>`;
  }
  function petRow(p){
    if(!p||p.d.wild)return blank('找一位伙伴一起生活','<button data-adopt="1">挑伙伴</button>');
    const rows=C.mine().map(q=>[q.d.id,q.name+(q.d.trip?' · 远行中':q===C.main()?' · 主角':'')]);
    const stats=C.growth(p);
    return `<div class="ex-partner"><canvas data-companion width="96" height="96"></canvas>
      <div>${list('pet',rows,p.d.id,'选择伙伴')}<small>${esc(stats.title)} · ${p.d.trip?'正在远行':'饱腹 '+Math.round(p.n.hunger)+'　水分 '+Math.round(p.n.thirst)}</small></div>
      ${state.tab==='pet'?'<button data-adopt="1">再邀一位</button>':'<button data-tab="pet">装扮与才艺</button>'}</div>`;
  }
  function storageText(id){
    const s=P.CIV.storage(id);
    if(!s)return '';
    const parts=[s.soon&&'先用 '+s.soon+' 份',s.fresh&&'冷藏 '+s.fresh+' 份',s.frozen&&'冻存 '+s.frozen+' 份'];
    const hours=s.next?Math.max(1,Math.ceil((s.next-Date.now())/3600000)):0;
    const when=hours?(hours<=24?hours+' 小时':Math.ceil(hours/24)+' 天')+'后转冻存':'取用时解冻';
    return `<button class="ex-cold" data-tab="civ">${ico('time',16)}<span>${parts.filter(Boolean).join(' · ')}<small>${when}</small></span>${ico('right',14)}</button>`;
  }
  const kinds={
    all:['全部物品',()=>true],
    food:['食物和饮品',C.edible],
    dish:['料理',id=>I[id].kind==='dish'],
    seeds:['种子和球茎',id=>['seed','rseed'].includes(I[id].kind)],
    bait:['鱼饵',id=>I[id].kind==='bait'],
    parts:['加工材料',id=>I[id].kind==='material'||I[id].coffee||id==='salt'||id==='flour'],
    gifts:['能送礼',C.gift],
    chilled:['冰窖 · 冷藏',id=>!!P.CIV.storage(id)?.next],
    soon:['冰窖 · 先用',id=>P.CIV.storage(id)?.soon>0],
    frozen:['冰窖 · 冻存',id=>P.CIV.storage(id)?.frozen>0]
  };
  function source(id,label){
    const from=M.source(id);
    if(!from)return '';
    return `<button data-counter="${id}" class="ex-source">${ico('pin',16)}<span>${esc(label||from.name)}<small>${from.available===0?'上次缺货':'约 '+from.price+' 小鱼干'} · 到店选购</small></span>${ico('right',14)}</button>`;
  }
  // 物品还不多时留出产地小卡，作物和种子可以从背包直接带路。
  function nearby(id){
    const it=I[id],field=L.PL[it.crop||id];
    let where,goal,line;
    if(field&&!field.rare){
      where='garden';goal='plant';
      const sow=C.count(field.seed);
      line=field.name+' · '+(field.sea.includes(L.season())?'正当季':'反季生长较慢');
      line+='。'+(sow?'还有 '+sow+' 份'+itemName(field.seed)+'。':'播种前，去百合花房备一份'+itemName(field.seed)+'。');
    }else if(it.kind==='bait'||id==='fish_fresh'){
      where='brook';line='溪边有鱼饵箱。钓到的鲜鱼可以带回城堡烤，也能做鱼汤或饭团。';
    }else if(it.kind==='rseed'||id.startsWith('p_')){
      const plant=L.PL[it.plant||id.slice(2)];
      if(plant){where=plant.from;goal='learn';line=plant.about;}
    }else if(['breadflour','wheat','rice'].includes(id)){
      where='farm';line='顺着麦田的路找到磨坊，把小麦送去磨粉。';
    }else if(id==='applejuice'||id==='apple'){
      where='orchard';goal=P.econ.has('apple')?'press':undefined;
      line='棚外摘一个苹果，带回藤架下的手压机榨汁。';
    }else if(['pear','peach','honeyjar'].includes(id)){
      where='orchard';line='果子成熟时，到树下摘一颗。蜂箱里还藏着花蜜。';
    }else if(['henegg','combedwool','freshmilk'].includes(id)){
      where='pasture';line='沿着栅栏逛逛，照看鸡窝和绵羊，去奶棚收一瓶牛奶。';
    }else if(M.source(id)){
      where='metro';line=M.source(id).use;
    }
    if(!where)return '';
    const text=where==='metro'?'街坊手记':'去'+name(where);
    return `<article class="ex-local"><figure>${routeImage(where,name(where))}</figure>
      <div><h3>${esc(name(where))}</h3><p>${esc(line)}</p>
        ${where==='metro'?'<button data-journal="city">街坊手记</button>':nav(where,text,goal)}</div></article>`;
  }
  function bag(p){
    const ids=keys().filter(id=>kinds[state.filter][1](id)&&found(id,I[id].desc));
    let h=petRow(p)+header('filter',Object.entries(kinds).map(([k,[title]])=>[k,title]),state.filter,'找物品或用途');
    if(e().incub)h+=`<p class="ex-mini">神秘蛋在孵化箱里 · ${clock(e().incub.end)} 破壳</p>`;
    if(!ids.length)return h+blank('这一栏暂时没有物品','<button data-stock="all">看全部物品</button><button data-tab="shop">去采购</button>');
    const id=ids.includes(state.item)?state.item:ids[0],it=I[id],q=C.count(id);
    const meal=C.edible(id),gift=C.gift(id);
    const desc=[it.hunger&&'饱腹 +'+it.hunger,it.thirst&&'水分 +'+it.thirst,it.energy&&'体力 +'+it.energy,
      gift&&'好感 +'+it.aff].filter(Boolean).join('　');
    let a=intro(id,'背包里有 '+q+' 份')+(desc?'<p class="ex-effect">'+esc(desc)+'</p>':'');
    const rows=[];
    const owner=p&&!p.d.wild;
    if((meal||gift)&&owner&&!p.d.trip)rows.push(`<button class="primary" data-${meal?'feed':'offer'}="${id}">${gift?'送给':it.hunger?'喂给':'给'}${esc(p.name)}${!it.hunger&&meal?'喝':''}</button>`);
    if(meal){
      if(P.journal?.picnic?.basket().length<2)rows.push(`<button data-pack="${id}">装进野餐篮</button>`);
      else rows.push('<button data-journal="picnic">看野餐篮</button>');
    }
    if(it.kind==='dish')rows.push(`<button data-lunch="${id}">远行便当</button>`);
    if(it.kind==='seed')rows.push(nav('garden','去播种','plant'),`<button data-plant="${it.crop}">看植株</button>`);
    if(it.kind==='rseed')rows.push('<button data-tab="gh">种进花盆</button>');
    if(it.kind==='egg'&&!e().incub)rows.push('<button data-incub="1">开始孵蛋</button>');
    if(it.kind==='bait')rows.push(nav('brook','去溪湾钓鱼'),'<button data-tab="fish">鱼类图鉴</button>');
    if(id.startsWith('kit_'))rows.push('<button data-design="">城堡手作</button>');
    if(id==='apple')rows.push(nav('orchard','去榨汁','press'));
    if(it.coffee||id==='freshmilk'){
      rows.push(id==='coffeeGrounds'?nav('garden','拌堆肥','compost'):['coffeeCherry','coffeeDried'].includes(id)?nav('coffee','回咖啡园'):nav('castle','去咖啡角','coffeeHome'));
    }
    if(P.CRAFT?.RECIPES.some(r=>r.in[id]))rows.push(nav('castle','去加工','workshop'));
    if(L.CRAFT.some(c=>c.need[id]))rows.push('<button data-tab="craft">看手作</button>');
    const cooks=Object.values(L.DISH).filter(d=>d.need[id]).sort((x,y)=>Number(L.canCook(y.id))-Number(L.canCook(x.id)));
    for(const d of cooks.slice(0,2))rows.push(`<button data-dish="${d.id}">${esc(d.name)}</button>`);
    const short=ids.length<=4;
    a+='<div class="row">'+rows.join('')+'</div>';
    let more='';
    const storage=storageText(id),counter=source(id);
    if(short)more=nearby(id)+'<div class="ex-local-info">'+storage+counter+'</div>';
    else a+=storage+counter;
    if(it.sell)a+=`<div class="row ex-resale"><button data-sell="${id}">卖 1 份 · +${it.sell}</button>${q>2?`<button data-sell="${id}" data-n="${q-1}">留一份 · 卖 ${q-1} 份</button>`:''}</div>`;
    return h+split(a,ids.map(k=>tile('item',k,k,'× '+C.count(k),id,P.CIV.storage(k)?.soon?'先用':'')).join(''),more);
  }
  function partner(p){
    if(!p||p.d.wild)return petRow();
    const g=C.growth(p),hats=Object.keys(e().owned).filter(k=>e().owned[k]&&I[k]?.kind==='hat');
    const recent=[
      ['尝过的味道',g.foods.map(itemName)],['收到的礼物',g.gifts.map(itemName)],['远行足迹',g.places.map(name)]
    ].filter(([,v])=>v.length);
    return petRow(p)+`<div class="ex-pair">
      <article><h3>${esc(g.title)}</h3><p>${esc(g.detail)}</p>
        ${recent.map(([k,v])=>`<p><b>${k}</b><br>${esc(v.join('、'))}</p>`).join('')}
        <div class="row"><button data-tab="bag">选份礼物</button><button data-journal="picnic">约去野餐</button></div></article>
      <article><h3>双击时的才艺</h3>
        <div class="row">${[['','随它挑'],...C.TRICKS].map(([id,n])=>choose('trick',id,n,p.d.trick||'')).join('')}</div>
        <h3>头饰</h3><div class="row">${['',...hats].map(id=>choose('wear',id,id?itemName(id):'不戴',p.d.outfit||'')).join('')}</div>
        ${p.d.trip?'<small>等它回到家再换装吧</small>':''}
        <div class="row"><button data-tab="craft">自己做一顶</button><button data-shop="works">去飞梭工坊</button></div>
      </article></div>`;
  }
  function shop(){
    const sites=M.sites.filter(s=>s.pk>=7400&&s.pk<7405);
    const groups=[['all','维洛拉港 · 全部'],...sites.map(s=>[s.id,s.name]),['other','桌面邮购']];
    const order=state.shop==='other';
    const ids=(order?Object.keys(I).filter(C.mailOrder):M.ids.filter(id=>state.shop==='all'||M.goods[id].shop===state.shop))
      .filter(id=>found(id,M.goods[id]?.use||I[id].desc));
    const h=header('shop',groups,state.shop,'找商品或用途');
    if(!ids.length)return h+blank('这一栏里没找到。','<button data-shop="all">看维洛拉港</button>');
    const id=ids.includes(state.product)?state.product:ids[0],it=I[id],q=M.source(id);
    let a='';
    if(q){
      const inStore=q.available===null?'进店查看库存':'上次有 '+q.available+' 份';
      a=intro(id,q.name+' · 约 '+q.price+' 小鱼干',q.use)+`<p>${inStore} · ${q.owned?'已持有 '+q.owned+' 份':'还没有'}</p>
        <div class="row"><button class="primary" data-counter="${id}">去${esc(q.name)} ${ico('right',16)}</button></div>
        <small>走到柜台后按 E 选购，价格和数量以到店为准。闭店后可以用自助柜。</small>
        <div class="row"><button data-journal="city">街坊与送货</button><button data-shop="other">桌面邮购</button></div>`;
    }else{
      const owned=e().owned[id];
      a=intro(id,'桌面邮购 · '+it.price+' 小鱼干')+`<div class="row"><button class="primary" data-buy="${id}" ${owned||it.price>e().fish?'disabled':''}>${owned?'已购入':'买一份 · '+it.price}</button>
        ${owned&&it.kind==='hat'?'<button data-tab="pet">戴上</button>':owned?'<button data-tab="home">去布置</button>':''}
        <button data-tab="bag">看背包</button></div><small>只邮寄维洛拉港货架以外的物品。家居送入布置目录，已有摆设保持原位。</small>`;
    }
    if((q?.price||it.price)>e().fish)a+='<p>小鱼干不够，试试卖出多余收成、钓鱼或帮街坊捎一箱货。</p>';
    return h+split(a,ids.map(k=>tile('product',k,k,ico('fish',15)+' '+(M.source(k)?.price||I[k].price),id,e().owned[k]?'已有':'')).join(''));
  }
  function needs(recipe){
    return '<div class="ex-needs">'+Object.entries(recipe.need).map(([id,n])=>{
      const got=C.count(id),ok=got>=n,origin=M.source(id);
      const how=!ok&&P.journal?.produce?.(id);
      return `<div>${image(id)}<b>${esc(itemName(id))}</b><em class="${ok?'good':'warn'}">${got} / ${n}</em>
        ${!ok?`<div class="row">
          ${origin?`<button data-counter="${id}">${esc(origin.name)} · 约 ${origin.price*(n-got)}</button>`:''}
          ${how?.action?.kind==='go'?nav(how.action.value,how.action.label,how.action.goal):
            id==='fish_fresh'?nav('brook','去垂钓'):id.startsWith('p_')?'<button data-tab="gh">看花房</button>':''}
        </div>`:''}</div>`;
    }).join('')+'</div>';
  }
  function cook(){
    const filters=[['all','全部菜谱'],['can','材料已齐'],['made','做过的菜']];
    const ids=Object.keys(L.DISH).filter(k=>found('d_'+k,Object.keys(L.DISH[k].need).map(itemName).join('')) &&
      (state.recipe==='all'||(state.recipe==='can'?L.canCook(k):e().cooked?.[k])));
    ids.sort((a,b)=>Number(L.canCook(b))-Number(L.canCook(a)));
    const h=header('recipe',filters,state.recipe,'找菜名或食材','<button data-tab="civ">冰窖</button>');
    if(!ids.length)return h+blank('这一栏暂时没有菜谱。','<button data-recipes="all">看全部菜谱</button>');
    const k=ids.includes(state.dish)?state.dish:ids[0],d=L.DISH[k],id='d_'+k,ready=L.canCook(k);
    const a=intro(id,'做过 '+(e().cooked?.[k]||0)+' 次 · 已有 '+C.count(id)+' 份')+needs(d)+
      `<div class="row">${P.G.isle&&P.isle.dest()?nav('castle','回城堡厨房','cook'):
        `<button class="primary" data-cook="${k}" ${ready?'':'disabled'}>${ready?P.G.isle?'到灶前做':'做一份':'还缺材料'}</button>`}
       <button data-journal="meal" data-pick="${k}">看食材来历</button></div>
       ${C.has(id)?`<div class="row"><button data-item="${id}">在背包里看</button><button data-lunch="${id}">装远行便当</button></div>`:''}
       <small>便当 · ${esc(L.TRIPN[d.trip])}</small>`;
    return h+split(a,ids.map(z=>tile('dish',z,'d_'+z,L.canCook(z)?'<em class="good">可做</em>':'缺 '+Object.entries(L.DISH[z].need).filter(([k,q])=>!C.has(k,q)).length+' 种',k)).join(''));
  }
  function craft(){
    const n=state.make||0,c=L.CRAFT[n],id=c.id;
    const own=e().owned[id],ready=Object.entries(c.need).every(([k,q])=>C.has(k,q));
    const hat=I[id].kind==='hat',listed=P.journal?.hasProject?.('craft',id);
    const plan=P.journal?.addProject&&(listed||!ready)?`<button data-plan="${id}">${listed?'看采购单':'材料记入采购单'}</button>`:'';
    const a=intro(id,(own?'已有':'手作')+' · '+(hat?'头饰':'回廊摆设'),c.desc)+(own?'':needs(c))+
      `<div class="row">${own?`<button data-tab="${hat?'pet':'home'}">${hat?'去换头饰':'去布置回廊'}</button>`:
        `<button class="primary" data-craft="${n}" ${ready?'':'disabled'}>${ready?'动手做':'备齐材料再做'}</button>${plan}`}</div>`;
    return `<div class="ex-summary"><button data-design="">${ico('gift')} 城堡纪念手作</button>${nav('castle','加工鱼饵和食材','workshop')}</div>`+
      split(a,L.CRAFT.map((x,i)=>tile('make',i,x.id,e().owned[x.id]?'已有':I[x.id].kind==='hat'?'头饰':'摆设',n)).join(''));
  }
  // 断面的两层架子取自背包的实际批次。点架上的食物可以直接带到背包里查看。
  function pantry(){
    const items=keys().map(k=>[k,P.CIV.storage(k)]).filter(([,q])=>q);
    const fresh=items.filter(([,q])=>q.next).sort((a,b)=>a[1].next-b[1].next).slice(0,3);
    const frozen=items.filter(([,q])=>q.frozen).slice(0,3);
    const row=(list,ice)=>list.map(([id,q])=>{
      const n=ice?q.frozen:q.soon+q.fresh;
      const label=(ice?'冻存':'冷藏')+itemName(id)+' × '+n;
      return `<button data-item="${id}" aria-label="${esc(label)}" title="${esc(label)}">${image(id)}</button>`;
    }).join('');
    const drawing=`<div class="ex-cellar">
      <svg viewBox="0 0 244 160" stroke-linecap="round" stroke-linejoin="round" fill="none" aria-hidden="true">
        <path fill="#b4d6d3" d="M3 138Q4 35 122 20Q232 18 241 136L238 151H6Z"/>
        <path fill="#6e9da6" stroke="#2f5965" stroke-width="2" d="M23 148V79C23 29 67 7 122 7S220 29 220 79V148Z"/>
        <path fill="#466f7c" d="M30 145V78C30 33 68 14 122 14S213 33 213 78V145Z"/>
        <path stroke="#3a5e69" stroke-width="2" d="M31 73H213M30 112H212M51 33L65 65M188 26L176 55M102 17L106 39M142 17L139 41"/>
        <path stroke="#abc7c5" stroke-width="6" d="M32 66C43 27 82 15 123 15S204 34 211 66"/>
        <path stroke="#d8e6d7" stroke-width="2" d="M71 19L79 33M46 35L58 45M173 19L166 33M199 35L186 45M120 8V24"/>
        <path fill="#365365" stroke="#203f4e" stroke-width="2" d="M51 40H193V143H51Z"/>
        <path fill="#517886" d="M56 45H188V85H56Z"/>
        <path fill="#608f9c" d="M56 47L96 85H77L56 65ZM138 47L174 85H189V77L159 47Z"/>
        <path fill="#6da9b5" d="M56 93H188V138H56Z"/>
        <path fill="#98cdd3" d="M56 94H188V100L179 103L165 99L151 102L121 98L108 101L90 99L73 102L56 99Z"/>
        <path stroke="#c4e9e6" stroke-width="1.5" d="M62 106V117M57 112H67M176 117V126M172 122H181M126 106H136M131 101V111"/>
        <g fill="#b58050" stroke="#4b4b44" stroke-width="1.7">
          <rect x="45" y="34" width="10" height="113" rx="3"/><rect x="189" y="34" width="10" height="113" rx="3"/>
          <rect x="42" y="33" width="160" height="9" rx="3"/><rect x="42" y="84" width="160" height="10" rx="3"/>
          <rect x="42" y="133" width="160" height="12" rx="3"/>
        </g>
        <path stroke="#f3c27b" stroke-width="3" d="M45 36H198M45 87H198M45 136H198"/>
        <path stroke="#274d55" stroke-width="6" d="M26 149H217"/>
        <path stroke="#d9ecdd" stroke-width="2" d="M8 149H230"/>
        <path stroke="#264d61" stroke-width="2" fill="#f7f0cd" d="M119 24L111 33V43L121 50L132 43V33L125 24Z"/>
        <path stroke="#4c858b" stroke-width="2" d="M122 29V46M115 33L129 41M129 33L115 41"/>
        <path stroke="#355564" stroke-width="2" fill="#fff5cd" d="M29 70Q29 63 37 66L38 107Q48 120 35 123Q20 120 29 107Z"/>
        <path stroke="#4298ab" stroke-width="4" d="M33 88V117"/><circle cx="33" cy="115" r="4.5" fill="#4298ab"/>
        <path stroke="#ba8354" stroke-width="2" d="M37 75H34M37 82H34M37 90H34"/>
        <g stroke="#487783" stroke-width="1.6">
          <path fill="#9bdbdf" d="M188 131L207 123L222 132V148L205 154L188 147Z"/>
          <path fill="#e1f8ee" d="M188 131L207 123L222 132L204 137Z"/>
          <path fill="#84bfcf" d="M204 137L222 132V148L205 154Z"/>
          <path fill="#b5e6df" d="M211 141L224 136L237 140L236 151L224 155L211 152Z"/>
          <path fill="#e1f8ee" d="M211 141L224 136L237 140L224 145Z"/>
        </g>
        <path stroke="#f3ffef" stroke-width="2" d="M205 108V120M199 114H211M222 76V83M218 80H226"/>
      </svg><div class="ex-chilled">${row(fresh,false)}</div><div class="ex-frozen">${row(frozen,true)}</div>
    </div>`;
    return P.CIV.html(drawing);
  }
  function home(){
    const owned=Object.keys(e().owned).filter(id=>I[id]&&e().owned[id]);
    const deco=owned.filter(id=>I[id].kind==='deco'),furn=owned.filter(id=>I[id].kind==='furn');
    const built=P.SOUVENIR?.catalog?.().filter(x=>x.owned)||[];
    const title='已添置 '+furn.length+' 件家具和 '+built.length+' 件纪念手作';
    return `<div class="ex-pair"><article><h3>城堡的房间</h3><p>${title}。到房间里打开布置目录，可以挪动、旋转或收起家具。</p>
      <div class="row">${nav('castle','去布置','furn')}<button data-design="">做纪念品</button><button data-shop="works">选购家具</button></div>
      <p>${esc(furn.map(itemName).concat(built.map(x=>x.name)).join('、'))}</p></article>
      <article><h3>回廊的六个角落</h3>
      ${deco.length?e().isleDeco.slice(0,6).map((id,i)=>`<label class="ex-slot">${esc(P.isle.SLOT_NAME[i])}
        ${list('slot'+i,[['','留空'],...deco.map(k=>[k,itemName(k)])],id||'','回廊第 '+(i+1)+' 个位置')}</label>`).join(''):'<p>做一盏南瓜灯或一张木长椅，挑一处喜欢的位置放下。</p>'}
      <div class="row"><button data-tab="craft">自己做</button><button data-shop="other">选购摆设</button></div></article></div>`;
  }
  function travel(){
    const spots=C.tripPlaces(),to=spots.includes(state.to)?state.to:spots[0];
    const art=routeImage(to,name(to)),main=C.main(),story=P.ROUTES?.stories[to]||[];
    if(state.bento&&!C.has(state.bento))state.bento=null;
    const q=state.bento;
    const spec=C.preview(to,state.duration,q);
    const f=P.CIV.KNOW[P.isle?.localLesson?.(to)||P.DEST.B[to].know];
    const at=G.isle&&P.isle.dest()===to,now=C.away(),people=C.mine().filter(p=>p!==main&&p!==P.mainPet?.());
    const chosen=people.find(p=>idOf(p)===state.flyer)||people[0];
    const options=P.ROUTES.groups.map(g=>`<optgroup label="${esc(g.name)}">${g.ids.filter(k=>spots.includes(k)).map(id=>
      `<option value="${id}" ${to===id?'selected':''}>${esc(name(id))}</option>`).join('')}</optgroup>`).join('');
    const header=`<div class="ex-summary"><label class="ex-route">${ico('pin')} 目的地 <select aria-label="选择目的地" data-select="to">${options}</select></label>
      <button data-journal="travel" data-pick="${to}">当地见闻 ${ico('right',14)}</button></div>`;
    let go=`<article class="ex-go"><figure>${art}<figcaption>${at?'正在这里':esc(name(to))}</figcaption></figure>
      <div class="ex-stamps">${C.SOUV[to].map(([key,n])=>`<span title="${esc(n)}">${stamp(key)}</span>`).join('')}<h3>和主角一起去</h3></div><p>${esc(story[1])}</p>
      <div class="row">${nav(to,at?'回到本地入口':'前往'+name(to))}${f?nav(to,'地标 · '+f.name,'learn'):''}</div></article>`;
    let alone=`<article><h3>伙伴独自远行</h3>`;
    if(now){
      const t=now.d.trip;
      alone+=`<p>${esc(now.name)} 已经乘热气球去了${esc(name(t.to))}。${clock(t.end)} 回来。${t.bento?'带了'+esc(itemName(t.bento))+'。':''}</p>
       <progress max="${t.end-t.start}" value="${Math.max(0,Date.now()-t.start)}" data-until="${t.end}"></progress>
       <p>提前回来会退回便当，这趟不带纪念物。</p>
       <div class="row">${state.recall===t.ticket?
        `<button data-recall="${t.ticket}">确认提前回家</button><button data-ask="0">按原计划</button>`:
        `<button data-ask="${t.ticket}">叫它回来</button>`}</div>`;
    }else if(!chosen){
      alone+=`<p>${main?esc(main.name)+' 是你的主角，会留在身边。':'先认识一位伙伴吧。'}有人陪你看风景，也可以再邀一位伙伴坐热气球去远方。</p>
       <p>${spec.seed?'这趟能带回'+esc(L.PL[spec.seed].name)+'的种子，自己到地标观察也能带回一份。':'你们一起去时可以亲手采集、观察或野餐。'}</p>
       <button data-adopt="1">邀请新伙伴</button>`;
    }else{
      const why=C.canTrip(chosen);
      const lunch=[['','不带便当'],...keys().filter(k=>I[k].kind==='dish').map(k=>[k,itemName(k)+' × '+C.count(k)])];
      const gains=[spec.souvenirs+' 件纪念物','一张明信片',spec.fish+' 小鱼干'];
      if(spec.seed)gains.push(L.PL[spec.seed].name+'的种子');
      if(spec.egg && spec.effect!=='luck')gains.push('偶尔有神秘蛋');
      alone+=`<p>主角留在身边，热气球每次送一位伙伴。关掉游戏后行程也会继续。</p>
        <label class="ex-slot">乘客${list('flyer',people.map(p=>[p.d.id,p.name]),chosen.d.id,'远行的伙伴')}</label>
        <label class="ex-slot">时长${list('duration',C.TRIP_MIN.map(n=>[n,duration(n)]),state.duration,'远行时长')}</label>
        <label class="ex-slot">便当${list('bento',lunch,q||'','选择便当')}</label>
        <small>${q?esc(L.TRIPN[spec.effect]):'旅店提供餐食，带上自制便当还会有惊喜。'}</small>
        <div class="ex-awards">${esc(gains.join(' · '))}</div>
        <div class="row"><button class="primary" data-go="${to}" data-flyer="${esc(chosen.d.id)}" ${why?'disabled':''}>送${esc(chosen.name)}出发</button>
        <button data-tab="cook">做便当</button></div>${why?'<p>'+esc(why)+'</p>':''}`;
    }
    return header+'<div class="ex-pair">'+go+alone+'</article></div>';
  }
  function mail(){
    const box=e().mail;
    if(!box.length)return blank('伙伴远行回来，会把明信片留在这儿。','<button data-tab="trip">一起选个地方</button>');
    return '<div class="ex-mail">'+box.map(m=>{
      const card=e().cards.find(c=>c.id===m.card&&C.allPlaces().includes(c.scene));
      return `<article>${card?`<figure>${routeImage(card.scene)}<figcaption>${esc(name(card.scene))}</figcaption></figure>`:''}
        <div>${card?`<span class="ex-postmark">${stamp(card.memento)}</span>`:''}<b>${esc(m.from)}</b> <small>${new Date(m.t).toLocaleDateString()} · ${clock(m.t)}</small><p>${esc(m.text)}</p>
          ${card?`<div class="row"><button data-design="${card.scene}">做当地纪念品</button><button data-way="${card.scene}">亲自去看看</button></div>`:''}
        </div></article>`;
    }).join('')+'</div>';
  }
  function book(){
    const places=C.allPlaces(),count=places.flatMap(id=>C.SOUV[id]).filter(([key])=>e().book[key]).length;
    return `<div class="ex-summary"><b>旅途纪念物 · ${count} / ${places.length*3}</b><small>与伙伴远行，或亲自到谷中找一找</small></div>
      <div class="ex-places">${places.map(id=>`<article> <figure>${routeImage(id)}<figcaption>${esc(name(id))}</figcaption></figure>
        ${C.SOUV[id].map(([k,n])=>`<span class="${e().book[k]?'':'muted'}">${stamp(k)}${esc(n)} <em>${e().book[k]?'× '+e().book[k]:'未遇见'}</em></span>`).join('')}
        ${P.journal?.depth?.(id)?nav(id,'去'+P.journal.depth(id).label.split(' · ')[1]):'<button data-trip="'+id+'">选为目的地</button>'}</article>`).join('')}</div>`;
  }
  function fillArt(root,p){
    L.bindArt(root);
    const face=root.querySelector('[data-companion]');
    if(face&&p){
      const ctx=face.getContext('2d');
      ctx.imageSmoothingEnabled=false;
      const pet=P.SPR.drawPet({species:p.d.species,pal:p.pal,coatKey:p.d.coat,facing:1,anim:'sit',t:0,eyes:'happy',mouth:'w',look:[0,0],outfit:p.d.outfit});
      P.SPR.blit(ctx,pet,0,0,3);
    }
    root.querySelectorAll('[data-symbol]').forEach(cv=>{
      const k=cv.dataset.symbol,[w,h]=P.SPR.iconSize(k)||[8,8];
      cv.width=w*4;cv.height=h*4;P.SPR.drawIcon(cv.getContext('2d'),k,0,0,4);
    });
    root.querySelectorAll('[data-catch]').forEach(cv=>{
      if(P.AQUA)cv.getContext('2d').drawImage(P.AQUA.paint(cv.dataset.catch,130,76),0,0);
    });
    if(state?.tab==='fish'&&root.querySelector('.fishdex'))P.FISHDEX.bind(root);
  }
  const views={bag,shop,pet:partner,cook,home,craft,civ:pantry,gh:()=>L.ghHtml(state),
    trip:travel,mail,book,plant:()=>L.plantHtml(state),fish:()=>P.FISHDEX.html(),eco:()=>P.ECO.html()};
  function render({top=false,keep=false}={}){
    if(!live())return;
    const el=state.el,tab=state.tab,area=current(tab),body=el.querySelector('.body'),p=active();
    const oldTop=body.querySelector('.ecobody')?.scrollTop||0;
    const activeButton=body.contains(document.activeElement)&&document.activeElement.closest('button');
    const focus=document.activeElement,track=keep&&focus?.classList.contains('ex-query'),cursor=track?focus.selectionStart:0;
    if(tab==='mail'&&C.unread()){
      e().mail.forEach(m=>m.read=true);C.badge();P.save.soon();
    }
    const motif=tab==='gh'||tab==='plant'?'fern':area[0]==='sail'||tab==='fish'?'tide':tab==='cook'?'wheat':'tea';
    if(P.marginArt&&el.dataset.motif!==motif){
      el.dataset.motif=motif;
      el.querySelector('.margin-herbs')?.remove();
      el.insertAdjacentHTML('afterbegin',P.marginArt(motif));
    }
    const nav=el.querySelector('.ex-tabs');
    nav.querySelectorAll('button').forEach((button,i)=>{
      button.setAttribute('aria-pressed',String(pages[i]===area));
      const badge=button.querySelector('i');
      if(badge)badge.hidden=!C.unread();
    });
    body.innerHTML=`<div class="ex-nav">${area[2].map(([key,n])=>choose('tab',key,n+(key==='mail'&&C.unread()?' · '+C.unread():''),tab)).join('')}
       <span aria-label="小鱼干 ${e().fish}">${ico('fish',19)} ${e().fish} <small>小鱼干</small></span></div>
       <section class="ecobody" data-area="${tab}">${views[tab](p)}</section>`;
    fillArt(body,p);
    const content=body.querySelector('.ecobody');
    content.scrollTop=top?0:oldTop;
    if(track){
      const text=body.querySelector('.ex-query');
      text?.focus({preventScroll:true});text?.setSelectionRange(cursor,cursor);
    }else if(focus?.dataset?.select){
      body.querySelector('select[data-select="'+focus.dataset.select+'"]')?.focus({preventScroll:true});
    }else if(activeButton){
      // 重建正文后仍在刚用过的物件上，翻图鉴也能用键盘连续向后翻。
      const alias=activeButton.getAttribute('aria-label');
      const key=Object.keys(activeButton.dataset)[0];
      const follow=activeButton.closest('.p-turn')&&alias?
        [...body.querySelectorAll('.p-turn button')].find(q=>q.getAttribute('aria-label')===alias):
        key&&[...body.querySelectorAll('button')].find(q=>q.dataset[key]===activeButton.dataset[key]);
      const target=follow&&!follow.disabled?follow:body.querySelector('.p-index,.ex-nav [aria-pressed=true]');
      target?.focus({preventScroll:true});
    }
  }
  function turnPlant(to){
    const grid=state.el.querySelector('.ecobody'),before=state.plant;
    if(!before&&state.tab==='plant')state.plantTop=grid?.scrollTop||0;
    const page=state.el.querySelector('.p-turn'),label=page?.contains(document.activeElement)?document.activeElement.getAttribute('aria-label'):null;
    switchTo('plant');
    state.plant=to||null;state.illustration=3;
    render({top:true});
    const area=state.el.querySelector('.ecobody');
    if(!to){
      const cell=[...area.querySelectorAll('.pcell')].find(c=>c.dataset.plant===before);
      area.scrollTop=state.plantTop||0;
      cell?.focus({preventScroll:true});
      cell?.scrollIntoView({block:'nearest'});
    }else if(!label)area.querySelector('.p-index')?.focus({preventScroll:true});
  }
  function switchTo(tab){
    if(!current(tab))return;
    state.tab=tab;state.query='';state.recall=null;state.plant=null;state.illustration=3;
    state.reading=false;state.shelfTop=0;
  }
  function shelf(){
    state.reading=false;
    render({top:true});
    const body=state.el.querySelector('.ecobody');
    body.scrollTop=state.shelfTop||0;
    const item=body.querySelector('.ex-item[aria-pressed=true]');
    item?.focus({preventScroll:true});item?.scrollIntoView({block:'nearest'});
  }
  function change(key,value){
    if(key.startsWith('slot')){
      const index=Number(key.slice(4)),slots=e().isleDeco;
      if(!Number.isInteger(index)||index<0||index>=6||value&&(!e().owned[value]||I[value]?.kind!=='deco'))return;
      const old=slots.indexOf(value);
      if(value&&old>=0)slots[old]=null;
      slots[index]=value||null;P.isle?.dirty();P.save.soon();
    }else{
      if(key==='duration')value=Number(value);
      state[key]=value;
      if(['recipe','shop','filter'].includes(key)){state.query='';state.reading=false;}
    }
    render({top:true});
  }
  function route(place,goal,product){
    if(!P.isle?.journalGo)return;
    if(goal&&/^\d+$/.test(String(goal)))goal=Number(goal);
    if(state.tab==='cook' && (product||goal==='cook')){
      kitchen={owner:G.save,dish:state.el.querySelector('[data-dish][aria-pressed=true]')?.dataset.dish||state.dish,pick:P.journal?.read()?.picks?.meal};
    }
    if(product)M.preselect(product);
    else M.preselect(null);
    if(!(P.journal?.travel?P.journal.travel(place,goal||undefined):P.isle.journalGo(place,goal||undefined)))M.preselect(null);
  }
  function click(ev){
    const button=ev.target.closest('button');
    if(!live()||!button||button.disabled||!state.el.contains(button)||ev.detail>1)return;
    const d=button.dataset,p=active();
    if(d.shelf!=null)return shelf();
    const picked=!!(d.item||d.product||d.dish||d.make!=null);
    const shelfTop=button.classList.contains('ex-item')?state.el.querySelector('.ecobody').scrollTop:0;
    let top=false;
    const jump=k=>{top=state.tab!==k||window.innerWidth<620;switchTo(k);};
    if(d.tab==='plant'&&state.plant)return turnPlant('');
    if(d.tab){jump(d.tab);top=true;}
    else if(d.way){return route(d.way,d.target);}
    else if(d.counter){const from=M.source(d.counter);if(from)return route('metro',from.pk,d.counter);}
    else if(d.plan){
      const j=P.journal;
      if(!j.hasProject('craft',d.plan)&&!j.addProject('craft',d.plan)){render();return;}
      P.ui.closePanel();j.open('city');return;
    }
    else if(d.journal){P.ui.closePanel();P.journal?.open(d.journal,d.pick);return;}
    else if(d.adopt){P.ui.adopt();return;}
    else if(d.design!=null){P.ui.closePanel();P.SOUVENIR?.open(d.design||undefined);return;}
    else if(d.stock){jump('bag');state.filter=d.stock;}
    else if(d.item){if(state.tab!=='bag'){jump('bag');state.filter='all';}state.item=d.item;top=window.innerWidth<620;}
    else if(d.feed){C.feedItem(p,d.feed);}
    else if(d.offer){C.offerGift(p,d.offer);}
    else if(d.pack){
      const r=P.journal?.picnic.pack(d.pack);
      if(!r?.ok)P.ui.toast(r?.why||'暂时不能装篮');
      else P.ui.toast(itemName(d.pack)+' 已经放进野餐篮','gift');
    }
    else if(d.sell){C.sell(d.sell,+(d.n||1));}
    else if(d.incub){C.incubate();}
    else if(d.wear!=null){C.wear(p,d.wear);}
    else if(d.trick!=null){C.chooseTrick(p,d.trick);}
    else if(d.buy){
      if(C.buy(d.buy)&&e().owned[d.buy])P.journal?.removeProject?.('craft',d.buy);
    }
    else if(d.shop){jump('shop');state.shop=d.shop;state.product=null;top=true;}
    else if(d.product){state.product=d.product;top=window.innerWidth<620;}
    else if(d.dish){if(state.tab!=='cook'){jump('cook');state.recipe='all';}state.dish=d.dish;top=window.innerWidth<620;}
    else if(d.recipes){state.recipe='all';state.query='';}
    else if(d.cook){
      if(P.G.isle)return P.isle.cookAtRange(d.cook);
      if(!L.cook(d.cook))P.ui.toast('食材有变化，请再看看');
    }
    else if(d.make!=null){state.make=+d.make;top=true;}
    else if(d.craft!=null){L.craft(+d.craft);}
    else if(d.fungi){P.CIV.pickMushrooms();}
    else if(d.plant!=null)return turnPlant(d.plant);
    else if(d.illustration!=null){state.illustration=Number(d.illustration);}
    else if(d.ghtemp||d.ghsow||d.ghwater||d.ghpol||d.ghharv){
      if(d.ghtemp)L.setTemp(d.ghtemp);
      if(d.ghsow){const [i,k]=d.ghsow.split(':');L.potSow(+i,k);}
      if(d.ghwater)L.potWater(+d.ghwater);
      if(d.ghpol)L.potPollinate(+d.ghpol);
      if(d.ghharv)L.potHarvest(+d.ghharv);
      P.isle?.dirty();
    }
    else if(d.lunch){jump('trip');state.bento=d.lunch;}
    else if(d.trip){jump('trip');state.to=d.trip;}
    else if(d.ask){state.recall=+d.ask;}
    else if(d.recall){C.recall(C.away(),+d.recall);state.recall=null;}
    else if(d.go){
      const flyer=C.mine().find(q=>q.d.id===d.flyer);
      if(C.startTrip(flyer,d.go,state.duration,state.bento||null))state.bento=null;
    }
    // 双栏缩窄时优先显示物品。只有选中或从其他页面直接指定时才单看详情。
    if(picked){
      state.shelfTop=shelfTop;
      state.reading=true;
      if(narrow())top=true;
    }
    // 小窗里吃掉最后一份后，不把别的东西直接换到原来的喂食/售卖位置上。
    if(state.tab==='bag'&&state.reading&&!C.has(state.item)&&narrow())return shelf();
    render({top});
    if(picked&&narrow())state.el.querySelector('[data-shelf]')?.focus({preventScroll:true});
  }
  function openPanel(tab='bag',opt={}){
    if(!G.save||!current(tab))return false;
    C.settle();
    P.hud?.close();
    const el=P.ui.panel('生活行囊','',{wide:true});
    el.classList.add('ecopanel');
    el.setAttribute('role','dialog');el.setAttribute('aria-label','生活行囊');
    el.querySelector('.x').setAttribute('aria-label','关闭行囊');
    const art=['knapsack','inn','fold','herb'];
    el.querySelector('.bar span').outerHTML=`<nav class="ex-tabs" aria-label="行囊目录">${pages.map(([group,label,tabs],i)=>
        `<button data-tab="${tabs[0][0]}">${P.littleArt?.(art[i],28)||ico(group,22)}${label}${group==='sail'?'<i aria-label="新来信" hidden></i>':''}</button>`).join('')}</nav>`;
    el.querySelector('.ex-tabs').addEventListener('click',click);
    el.querySelector('.bar .x').insertAdjacentHTML('beforebegin',
      '<button class="ex-journal" aria-label="生活手记" title="生活手记">'+(P.littleArt?.('logbook',24)||ico('hand',19))+'<span>生活手记</span></button>');
    el.querySelector('.ex-journal').onclick=()=>{P.ui.closePanel();P.journal?.open();};
    const picks=P.journal?.read()?.picks,pet=typeof opt.pet==='string'?opt.pet:idOf(opt.pet)||idOf(C.main());
    const recipe=kitchen?.owner===G.save&&kitchen.pick===picks?.meal?kitchen.dish:null;
    if(tab==='cook')kitchen=null;
    const to=opt.to||picks?.travel||C.away()?.d.trip?.to||P.isle?.dest?.()||'forest';
    const reading=!!({bag:opt.item,shop:opt.id,cook:opt.dish||recipe,craft:opt.make})[tab];
    state={el,owner:G.save,tab,pet,reading,flyer:pet,filter:'all',product:opt.id,
      shop:opt.shop||(C.mailOrder(opt.id)?'other':'all'),query:'',recipe:'all',item:opt.item||(C.has('carrot')?'carrot':null),
      make:Math.max(0,L.CRAFT.findIndex(c=>c.id===opt.make)),
      dish:opt.dish||recipe||P.journal?.mealChoice?.()||picks?.meal||'milkbread',to,duration:30,bento:opt.bento&&C.has(opt.bento)?opt.bento:null};
    const body=el.querySelector('.body');
    body.addEventListener('click',click);
    body.addEventListener('change',ev=>{if(ev.target.dataset.select)change(ev.target.dataset.select,ev.target.value);});
    const query=ev=>{if(ev.target.classList.contains('ex-query')&&!ev.isComposing){state.query=ev.target.value;state.reading=false;render({top:true,keep:true});}};
    body.addEventListener('input',query);
    body.addEventListener('compositionend',query);
    render();return true;
  }
  // 搜索框输入和 Esc 优先交给当前面板，不触发漫游快捷键或老板键。
  window.addEventListener('keydown',ev=>{
    if(!live())return;
    if(ev.key==='Escape'&&!ev.isComposing){
      ev.preventDefault();ev.stopImmediatePropagation();
      if(state.reading&&narrow()&&state.el.querySelector('.ex-split'))shelf();
      else if(state.query){state.query='';render({top:true,keep:true});}
      else if(state.tab==='plant'&&state.plant)turnPlant('');
      else P.ui.closePanel();
    }else if(ev.target.closest?.('.ecopanel input,.ecopanel select')){
      ev.stopImmediatePropagation();
    }
  },true);
  setInterval(()=>{
    if(!live()||state.tab!=='trip')return;
    const b=state.el.querySelector('[data-flyer]');
    if(!b)return;
    const p=C.mine().find(p=>p.d.id===b.dataset.flyer);
    if(b.disabled!==!!C.canTrip(p))render();
  },800);
  setInterval(()=>{
    if(!live())return;
    const progress=state.el.querySelector('[data-until]');
    if(state.tab==='gh'&&state.minute!==Math.floor(Date.now()/60000)){
      state.minute=Math.floor(Date.now()/60000);
      if(!state.el.contains(document.activeElement))render();
    }
    if(progress)progress.value=Math.max(0,progress.max-Number(progress.dataset.until)+Date.now());
  },10000);
  // 工坊和喂食共用行囊图样。物资图仅生成一次静态展示，不依赖行囊当前页。
  const tokens={
    prune:'M6 26L25 7l2 2-18 18zm19-19-4-2 1-3 7 4 1 6-3 1-1-3M8 17l3-3-3-4-4 1-1 4zm0-6 6-6 4 1-1 4-6 5',
    flour:'M11 9L8 4q7-2 16 0l-3 5m-12 0h14M11 11Q3 18 5 26q11 4 22 0 2-8-6-15M16 24V13m0 6-4-3m4 6-4-3m4 0 4-3m-4 6 4-3',
    salted_fish:'M3 18l3 9h20l3-9zM9 22h14M7 15q8-9 20-2-12 7-20 2l-4-4v6zM21 13h1M7 6h.5m3-3h.5m5 3h.5m9 1h.5m2-4h.5',
    dryflower:'M14 23L7 7m12 16L24 7m-8 14V7M11 19l11 2m-15-12q-5-1-2-6 6-3 5 3zM16 8q-6-4-1-7 7 0 3 5zm6-1q0-5 5-3 4 6-3 7ZM9 14l-5-2 2 5 7 1m6 0 7-2 1-4zM16 21l-4 8m5-8 5 8',
    incense:'M5 15h22q-2 9-11 9T5 15zm3 1h16M11 23l-2 4m12-4 2 4M14 15l-2-8m6 8 2-9M11 4Q8 2 11 1m9 2q3-2 0-3',
    wish:'M9 8h14v20H9zM12 8l4-5 4 5M14 12h4M11 26l10-8m-6 8 6-5M16 9V4q0-2 5-1',
    pat:'M6 16q-1-3 2-3l4 3V6a2 2 0 0 1 4 0v6-9a2 2 0 0 1 4 0v10-7a2 2 0 0 1 4 0v9-4a2 2 0 0 1 4 0v7q0 10-9 10-5 0-8-4z',
    lamp:'M5 11l11-6 11 6zm4 1v11l7 4 7-4V12M6 23h20M14 5a2 2 0 1 1 4 0m-2 9q-5 7 0 7t0-7z',
    sprout:'M5 26q11-5 22 0M16 23q1-12 6-14m-6 9Q5 18 5 7q12 1 11 11zM18 14Q17 4 28 3q-1 11-10 11Z',
    hook:'M15 8v12q0 6-5 6t-5-8l3 3M12 5a3 3 0 1 0 6 0 3 3 0 1 0-6 0m11 7v10m-2-7h4M17 26h11',
    dive:'M4 9q5-5 10 0t10 0l4-2M4 21q5-5 10 0t10 0l4-2M12 14l4 4 4-4M16 14V4'
  };
  function stampItem(id){
    if(Object.hasOwn(tokens,id))return '<svg class="sp-etch" viewBox="0 0 32 32" aria-hidden="true"><path d="'+tokens[id]+'" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>';
    return '<span class="sp-sample" aria-hidden="true">'+art(id)+'</span>';
  }
  P.expeditionUI={openPanel,stampItem,fillArt,refresh:()=>{if(live())render();}};
})();
