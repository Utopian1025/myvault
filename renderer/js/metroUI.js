// 维洛拉手记。只有眼前的店能结账。图鉴可跨店翻阅，路线按钮让角色走去柜台。
(function(){
  'use strict';
  const PP=window.PP,M=PP.METRO,A=PP.METRO_ART,{icon:i,item,portrait}=A;
  // menu.js 会在捕获阶段把 Esc 当作收起整个世界。处于维洛拉的窗口时，先取消当前操作。
  window.addEventListener('keydown',e=>{
    if(e.key!=='Escape')return;
    const win=document.querySelector('.metro-book');
    if(!win)return;
    e.preventDefault();e.stopImmediatePropagation();
    if(e.repeat||e.isComposing)return;
    const query=win.querySelector('input[type=search]');
    if(query===document.activeElement&&query.value){
      query.value='';query.dispatchEvent(new Event('input',{bubbles:true}));return;
    }
    const back=win.querySelector('[data-bay="exitTest"],[data-bay="cancelSign"]');
    if(back)back.click();else PP.hud.close();
  },true);
  const keys={market:'生鲜',bakery:'烘焙',garden:'花房',works:'工房',pier:'驿站'};
  const lead={market:'freshmilk',bakery:'beansMedium',garden:'s_carrot',works:'beanie',pier:'bait_lure'};
  const esc=a=>String(a).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const pad=t=>String(t).padStart(2,'0'), clock=t=>{const d=new Date(t);return pad(d.getHours())+':'+pad(d.getMinutes());};
  const btn=(act,body,cls='',attrs='')=>'<button type="button" data-bay="'+act+'" class="'+cls+'" '+attrs+'>'+body+'</button>';
  const selected=k=>'aria-pressed="'+!!k+'"';
  const disabled=k=>k?'disabled':'';
  const fish=(n,size=18)=>'<span class="mb-fish">'+i('fish',size)+n+'</span>';
  const small=(k,v)=>'<span class="mb-small">'+i(k,15)+v+'</span>';
  const cover=(id,cls='')=>'<span class="mb-cover '+cls+'">'+item(id)+'</span>';
  const sign=n=>n>0?'+'+n:n;
  const summary=(id,g=M.goods[id])=>{
    const a=M.chain(id);
    const points=[a[0].name,...(a.length>2?[a.at(-2).place]:[]),a.at(-1).place,M.site(g.shop).name];
    return [...new Set(points)];
  };
  const recipeNote='手记展示一种常见的制作路线。地点为虚构，库存按批次而非真实配方比例变化。';
  const districts=Object.fromEntries(PP.VELLORA.shops.map(s=>[s.id,s.lane]));
  const orderIcons={launch:'truck',buy:'bag',drop:'truck',take:'box',order:'heart',stamp:'mark',boxes:'box',grounds:'leaf',sponsor:'city',
    feed:'heart',gift:'gift',garden:'leaf',coffee:'bag',brook:'box'};
  const orderNames={launch:'补给出港',buy:'采购',drop:'签收',take:'接单',order:'街坊采购',stamp:'手记盖章',boxes:'归还周转箱',grounds:'回收咖啡渣',
    sponsor:'街坊共建',feed:'喂伙伴',gift:'送给伙伴',garden:'田边买种',coffee:'咖啡补给',brook:'溪湾买饵'};
  const details={
    solar:['sun','向阳晒棚'],water:['drop','花房集雨罐'],ferry:['sail','轻帆补给']
  };
  // 手记边栏的小画。淡彩只落在碗、釉壶和船篷上，物资一律另排墨字。
  const sketch=kind=>'<svg class="mb-etch" aria-hidden="true" focusable="false" viewBox="0 0 96 74" fill="none" stroke="#593a2b" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">'+drawings[kind]+'</svg>';
  const drawings={
    food:`<ellipse cx="48" cy="62" rx="34" ry="4" fill="#906442" opacity=".18" stroke="none"/>
      <path d="M34 56v5q13 6 27 0v-5M12 30q4 28 36 30 30-2 35-30" fill="#bd8059"/>
      <path d="M13 32q21 22 69 1l-3 9q-26 18-64 0z" fill="#efd2a2"/>
      <ellipse cx="48" cy="30" rx="36" ry="10" fill="#f5dfb0"/>
      <path d="M21 32q0-6 11-6 4-5 10-4 6-5 13-2l6 4q13-1 14 9-23 9-54-1" fill="#d9aa5d" stroke-width="1.1"/>
      <path d="M49 28 85 6q6-1 3 4L59 30" fill="#ad7449"/>
      <path d="m35 27 6 2m1 3 3 1m-17-3h2m21-4 3 1m12 6h3m-47 9 4 2m4 1 4 2m5 0 4 1m8 0 4-1m5-1 4-1M39 6q-5 3 0 8m11-12q4 4-1 7t0 6m11-9q-3 4-1 7" stroke-width="1.4"/>
      <path d="M48 27q-12-1-13-9 10-1 13 9 9-1 11-8-1-3-11 8Z" fill="#84916e" stroke-width="1.2"/>`,
    water:`<ellipse cx="48" cy="65" rx="29" ry="3" fill="#845d3b" opacity=".2" stroke="none"/>
      <path d="M58 17q20-12 22 8 0 11-14 24l-2-6q18-23 3-23l-9 5" fill="#917356"/>
      <path d="M26 10q7 2 10 7c5 9-6 13-11 21-5 10-1 21 8 25q13 5 27 0 12-7 9-22C67 30 54 28 58 16l4-6z" fill="#9cadab"/>
      <path d="M26 10q20-4 36 0-11 9-36 0ZM34 26q12 5 25-1l3 5q-15 7-33 1ZM24 43q20 8 45 0l-1 8q-19 9-44-1z" fill="#ead1a4"/>
      <path d="M29 38q12 6 36 1M31 55q8 5 27 3M32 61q8 3 21 2M36 17l15 2M29 46l7 5 7-2 7 4 7-5 6 2m-6 6 9-4m-9 8 9-4M37 35l-5 5" stroke-width="1.2"/>
      <path d="M18 24q-10 14 0 14t0-14zM79 46q-11 14-1 14t1-14z" fill="#a7c0c5" stroke-width="1.4"/>`,
    fuel:`<ellipse cx="46" cy="63" rx="39" ry="4" fill="#7a503a" opacity=".22" stroke="none"/>
      <path d="m9 45 39-16 26 9 7 14-29 12-30-1z" fill="#a76c4a"/>
      <path d="m14 45 10-1 9 6 1 11-9 4-11-4-4-8zm19 3 9-4 11 4 5 9-3 7-14 1-7-4z" fill="#d6a773"/>
      <path d="m29 35 33-17 15 3 9 11-1 10-35 13z" fill="#6e5949"/>
      <path d="m22 37 7-5 12-1 10 9 1 13-12 6-16-6z" fill="#90755b"/>
      <path d="m27 39 6-3 8 1 2 7-4 8-10-3-2-7 8-1M45 33l22-12M53 40l24-11m-19 14 24-10M62 46l15-5m-16 16 15-6m-18 3 10-6M34 29l22-13m-27 13 20-11" stroke-width="1.4"/>
      <path d="M10 33q17-12 17-25 10 6 6 14 7-3 7-9 3 8-7 13" fill="#c07849" stroke-width="1.5"/>`,
    ship:`<path d="M4 61h19m-11 4q13-2 24 0m5-2q16 3 31 0m-8 5h11m-46 0h14m30-9h16M7 47q9 3 18 0m60 4h7" stroke="#536675" stroke-width="1.3"/>
      <path d="M20 48q36 5 64-1L72 58q-24 7-45-1z" fill="#996846"/>
      <path d="M47 8v42m23-8 3 6M49 44l-3 4M16 45l67-1M47 11 21 47M47 9l32 38"/>
      <path d="M49 12q9 8 17 3l-6-5 3-3-14-2z" fill="#ad6044"/>
      <path d="M43 13q-24 11-23 27 15-2 23 4zm8 3q19 11 24 29-9-8-22-6z" fill="#f4dfba"/>
      <path d="M40 18q-14 10-15 19M26 21l-7 6m16 8h6m14-14 9 11m-38 20q22 5 48-1M36 54v3m8-2v3m9-3v4m10-4v3" stroke-width="1.2"/>
      <path d="M6 16q5-3 9 2 3-7 8-6m-8 14q3-1 4 2 2-4 5-4"/>`
  };
  const members=Object.fromEntries(PP.VELLORA.roster.map(a=>[a.id,a]));
  const crews={
    '日用':['cook','spring','miller','courier','neighbour','cleaner'],
    '农牧':['farmer','reaper','tiller','herder','dairy','keeper','grower'],
    '山海':['coppice','charcoal','netter','boatwright','pier'],
    '手艺':['builder','potter','ringer','glazier','works'],
    '街市':['market','bakery','garden','civic']
  };
  const impacts={
    cook:'公灶停火。存饭吃完后，街坊得靠架上的面包。',
    spring:'泉水和雨水都要滤净才能喝。罐底见空，灶房也没水开锅。',
    miller:'磨坊停转，灶房改用粗粮。麦粉和面包会越来越少。',
    courier:'田里的收成和作坊的箱子等人拉，鲜货搁久了会坏。',
    neighbour:'各家要自己来公仓领饭、取水和搬炭。',
    cleaner:'驿站只在空当帮忙洗箱。净箱用完，铺子难补货。',
    farmer:'清晨少一人收粮播种，午前得等另一班人下田。',
    reaper:'午后少一人打理麦田，余下的活等早班。',
    tiller:'菜地无人采收、浇水和补种，灶房会少一味菜。',
    herder:'早班无人喂牲畜和挤奶，牧场得等午班。',
    dairy:'午后缺人照看牧场，原乳也难装瓶送店。',
    keeper:'果园少人照管蜂箱与采果，要等午班。',
    grower:'果园午后少人采收，枝上的果子等早班。',
    coppice:'林场无人轮伐、补苗。木料见底，炭窑也会停。',
    charcoal:'没人添柴启窑。存炭耗尽后，各家只能劈木料烧。',
    netter:'河鲜少人打捞，市集的鱼虾也会断档。',
    boatwright:'船板无人修补，船慢下来，破损过重就无法出海。',
    pier:'暮星号无人装船、卸货。运回的生豆和糖也不能入仓。',
    builder:'旧屋和公用梁架少人修，漏风的人家寒夜得多添柴。',
    potter:'河谷的陶土没人淘洗，修屋会缺陶泥。',
    ringer:'无人锻造和回收铜件，补磨轴、修船的配件会告缺。',
    glazier:'无人采砂、熔旧窗与吹制新玻璃，漏风的窗要等着补。',
    works:'木板少人打磨，织品和家具也难添新。存货仍可按册取。',
    market:'市集少人分拣上货。已摆好的东西仍可按册取。',
    bakery:'新面包、甜点和烘豆要等复工。存货仍可按册取。',
    garden:'花苗少人打理，花种和鲜花难补货。存货仍可按册取。',
    civic:'议事厅不再开新换货单，暮星号返港后要等下一单。'
  };
  const supplyGroups={
    '公灶':['meal','water','power','grain','flour','crop'],
    '田园':['seed','flower','orchard','honey','wax','straw'],
    '牧渔':['herd','egg','fleece','river','shrimp','worm'],
    '工料':['wood','earth','sand','ash','pin'],
    '外海':['beans','sugar','metal']
  };
  const providers={
    meal:'cook',water:'spring',power:'charcoal',grain:'farmer',flour:'miller',crop:'tiller',
    seed:'garden',flower:'garden',orchard:'grower',honey:'keeper',wax:'keeper',straw:'reaper',
    herd:'dairy',egg:'herder',fleece:'herder',river:'netter',shrimp:'netter',worm:'garden',
    wood:'coppice',earth:'potter',sand:'glazier',ash:'charcoal',pin:'ringer',
    beans:'pier',sugar:'pier',metal:'pier'
  };
  const basic=[['food','口粮','碗','meal'],['water','净水','罐','water'],['fuel','薪炭','捆','power']];
  const titleOf=a=>a.role||M.site(a.id)?.role;
  function nextDuty(m,id){
    const a=members[id],today=new Date(m.slot*M.STEP).getDate();
    for(let j=1;j<=100;j++){
      const at=new Date((m.slot+j)*M.STEP);
      if(PP.VELLORA.duty(a,at.getHours()))return (at.getDate()!==today?'明天 ':'')+clock(at);
    }
    return '下一班';
  }
  function open(pk,go,preset){
    let v=M.view(pk);if(!v)return null;
    const p=v.p,shop=!!p.items.length,el=document.createElement('div'),$=s=>el.querySelector(s);
    el.className='orb-pop map2 size-L metro-book';el.tabIndex=-1;
    el.setAttribute('role','dialog');el.setAttribute('aria-label','维洛拉港 · '+p.name);el.setAttribute('aria-modal','true');
    const street=p.pk>=7412;
    let tab=street?'talk':shop?'shop':p.id==='civic'?'city':'orders',sub='news',current=preset||p.story||lead[p.id]||'freshmilk',topic=0,
      hereId=current,qty=1,filter='全部',district='',search='',test=null,
      flashUntil=0,lastBuy=null,shopping=null;
    let station='cook',crew='日用',cargo='meal',freightPage=0,signing='';
    const close=()=>PP.hud.close();
    const move=(key,label,classes='mb-go')=>{
      const to=M.site(key);
      if(!to||!go)return small('pin',to?.name||'按 Tab 查看位置');
      return btn('go:'+to.id,label||'去'+to.name+i('right'),classes);
    };
    const notice=(text,ok=true)=>{
      const e=$('.mb-flash');if(!e)return;
      e.textContent=text;e.hidden=false;e.classList.toggle('bad',!ok);
      flashUntil=Date.now()+2800;
    };
    function head(){
      const m=v.m,d=new Date(),h=d.getHours(),night=h>=19||h<6,duty=M.staffed(p.id);
      const state=p.pk>=7410?p.lane||'维洛拉港':p.id==='civic'?(duty?'正在当值':'议事厅留簿'):duty?'开门':'按册取货';
      const weather=PP.env?.weatherName?.(m.sky)||'',total=Object.keys(m.stamps).length;
      const tabs=[...(street?[['talk','heart','交谈']]:shop?[['shop','shop','选购']]:[]),['book','hand','来历手记'],['orders','route','街坊委托'],['city','city','港务簿']];
      return '<header class="mb-head '+(night?'night':'')+'">'+A.bay(night)+
        '<div class="mb-portrait">'+portrait(p.id)+'</div><div class="mb-word"><h2>'+p.name+'<small lang="it" class="mb-inscription">'+(p.sign||p.local)+'</small></h2><div><b>'+(street?p.role:p.person)+'</b>'+
        '<span class="mb-dot"></span>'+state+(p.pk<7410?'<span class="mb-hours"> · '+pad(p.start)+':00–'+pad(p.end)+':00</span>':'')+
        '</div></div><div class="mb-wallet" aria-label="小鱼干余额">'+fish(PP.econ.E().fish,23)+'<small>小鱼干</small></div>'+
        btn('close',i('close',21),'mb-x','aria-label="关闭" title="关闭 (Esc)"')+'</header>'+
        '<nav class="mb-nav" aria-label="维洛拉服务">'+tabs.map(([k,key,name])=>btn('tab:'+k,i(key,18)+name+(k==='book'&&total?'<small>'+total+'</small>':k==='orders'&&m.carry?'<b class="mb-pulse"></b>':''),'',selected(k===tab))).join('')+
        '<span class="mb-clock">'+i(night?'moon':'sun',16)+'<span>'+esc(weather)+'</span><time>'+clock(d)+'</time></span></nav>';
    }
    function shopList(){
      const options=['全部',...new Set(p.items.map(g=>g.group))];
      const rank=g=>listed(g.id)?2:g.id===lead[p.id]?1:0;
      const list=p.items.filter(g=>filter==='全部'||g.group===filter).sort((a,b)=>rank(b)-rank(a));
      return '<aside class="mb-aside"><div class="mb-filters" aria-label="货架分组">'+
        options.map(c=>btn('filter:'+c,c,'',selected(c===filter))).join('')+
        '</div><div class="mb-products" aria-label="本店货架">'+list.map(g=>row(g,false)).join('')+'</div></aside>';
    }
    const listed=id=>shopping?.missing.find(q=>q.id===id);
    function row(g,book){
      const m=v.m,deal=M.trade(m,g.id),owned=g.own&&PP.econ.E().owned[g.id];
      const need=!book&&listed(g.id);
      const note=book?M.site(g.shop).name:owned?'已拥有':!deal.stock?'补货中':need?'清单缺 '+need.n+' 份':'余 '+deal.stock+' 份';
      const badge=book?(m.stamps[g.id]?'<span class="mb-seal">'+i('ok',13)+' 已学</span>':i('more',17)):
        '<span class="mb-tag">'+(deal.trend?'<em class="'+(deal.trend>0?'high':'low')+'">'+i(deal.trend>0?'up':'down',12)+'</em>':'')+fish(deal.unit,15)+'</span>';
      return btn('sel:'+g.id,cover(g.id)+'<span class="mb-item-word"><b>'+g.name+'</b><small>'+note+'</small></span>'+badge,'mb-product'+(need?' mb-listed':''),selected(g.id===current));
    }
    function filtered(){
      const term=search.trim();
      return M.ids.map(k=>M.goods[k]).filter(g=>(!district||g.shop===district)&&(!term||
        [g.name,g.group,M.site(g.shop).name,g.use].some(s=>s.includes(term))));
    }
    function bookList(){
      const list=filtered();
      return '<aside class="mb-aside"><div class="mb-find">'+i('search',17)+
        '<input type="search" placeholder="找物资或用途" aria-label="找物资或用途" maxlength="26" value="'+esc(search)+'"/>'+
        '<span>'+list.length+' 件</span></div><div class="mb-filters">'+['',...Object.keys(keys)].map(k=>btn('district:'+k,keys[k]||'全市','',selected(district===k))).join('')+
        '</div><div class="mb-products" aria-label="物资名录">'+(list.map(g=>row(g,true)).join('')||'<p class="mb-plain">没找到。换个物品名试试。</p>')+'</div></aside>';
    }
    // 只帮忙挑好货或调数量，仍要玩家自己核价、点购买。下一件优先找这家店里的。
    function checklist(){
      if(!shopping)return '';
      const need=listed(current);
      const others=shopping.missing.filter(q=>q.id!==current&&q.pk);
      const next=others.find(q=>q.pk===p.pk)||others[0];
      const n=need?Math.min(need.n,v.m.stock[current]):0;
      const portion=n&&qty!==n?btn('portions','选 '+n+' 份'):'';
      const to=next?btn('listed:'+next.id,(next.pk===p.pk?'看':next.shop+' · ')+M.goods[next.id].name+i('right',14)):'';
      const label=need?'还差 '+need.n+' 份':!shopping.missing.length?'材料齐了':next?'':'还有材料要自己找';
      return '<div class="mb-checklist">'+btn('checklist',i('rec',16)+'采购单','mb-review')+
        (label?'<small>'+label+'</small>':'')+(portion||to)+'</div>';
    }
    function product(){
      const g=M.goods[current],m=v.m,d=M.trade(m,current),s=M.chain(current),u=PP.econ.ITEMS[current],owned=!!PP.econ.E().owned[current];
      const group=g.group+(d.inSeason?' · 正当季':''),canUse=PP.econ.has(current)&&(PP.econ.edible(current)||g.group==='花礼');
      const why=d.trend>0?'货少，较平日多 '+d.trend+' 小鱼干':d.trend<0?'当季充足，少 '+(-d.trend)+' 小鱼干':'平日价';
      const storage=g.own?(owned?'已拥有':'尚未拥有'):'背包 '+(PP.econ.E().bag[current]||0)+' 份';
      const key=u.kind==='furn'?'city':u.kind==='hat'?'gift':u.kind==='seed'?'leaf':'bag';
      const points=summary(current);
      return '<article class="mb-detail"><div class="mb-showcase">'+
        '<div class="mb-display">'+A.specimen(p.id)+cover(current,'large')+'</div><div class="mb-caption"><small>'+group+'</small><h2>'+g.name+'</h2>'+
        '<div class="mb-cost">'+fish(d.unit,23)+'<span>小鱼干 / 份</span></div><small>'+why+'</small></div></div>'+
        '<div class="mb-detail-copy">'+checklist()+'<div class="mb-own">'+small(key,storage)+
        '<span>'+small('box','货架 '+d.stock+' 份'+(d.arriving?' · 待收 '+d.arriving+' 份':''))+'</span></div>'+
        '<p>'+g.use+'</p>'+
        btn('trace','<span class="mb-enter"><b>'+i('hand',19)+'它从哪里来？</b><small>'+s.length+' 道记录 '+i('right',16)+'</small></span>'+
          '<span class="mb-route">'+points.map(k=>'<span>'+k+'</span>').join(i('more',13))+'</span>','mb-preview')+
        (canUse?btn('use',i(PP.econ.edible(current)?'heart':'gift')+(PP.econ.edible(current)?'从背包喂一份':'从背包送一份给伙伴'),'mb-use'):
          '<p class="mb-voice">'+p.person+'的便签 · '+p.hello+'</p>')+
        '</div></article>';
    }
    function checkout(){
      const g=M.goods[current],q=M.quote(v,current,qty);
      if(!q.unit)return '<div class="mb-note">'+esc(q.why||'请重新核对报价')+'</div>';
      return '<div class="mb-note">'+small('truck','下次调拨 '+clock(M.nextAt(v.m)))+'</div><div class="mb-amount">'+
        (g.own?'':btn('minus',i('minus'),'mb-n','aria-label="减少数量" '+disabled(qty<=1))+'<b>'+qty+'</b>'+
        btn('plus',i('plus'),'mb-n','aria-label="增加数量" '+disabled(qty>=q.stock)))+'</div>'+
        btn('buy',q.ok?i('bag',19)+'购买 · '+fish(q.total,19):q.why,'mb-primary',disabled(!q.ok));
    }
    function cutState(a){
      if(a.making)return '鲜切台正做 '+a.making+' 盏';
      if(a.shipping)return '有 '+a.shipping+' 盏在路上';
      if(!a.space)return '已经备齐';
      if(a.missing.length)return '鲜切台在等'+a.missing.join('、');
      return '备料够做 '+a.n+' 盏';
    }
    function orchardNote(m){
      const g=m.grove,a=M.fruitStatus(m),today=m.day;
      const moisture=g.wet<4?'果园土偏干':g.wet>=9?'果园的土还湿着':'果园土里有水分';
      const flowers=g.bees<4?'近来蜂访少，坐果慢':'近来蜂访多，坐果好';
      const delivery=g.lastDelivery;
      const arrival=delivery?new Date(delivery.at*M.STEP):null;
      const latest=arrival?'最近一趟在 '+(arrival.getMonth()+1)+' 月 '+arrival.getDate()+' 日 '+clock(arrival)+' 送来 '+delivery.n+' 盏。':'开市的第一批已陈列。';
      const row=(icon,title,copy)=>'<div class="mb-service">'+i(icon,20)+'<div><b>'+esc(title)+'</b><small>'+esc(copy)+'</small></div></div>';
      return '<section class="mb-services" aria-label="鲜切台实况">'+
        row('leaf',moisture+'，'+flowers,'今日浇灌 '+today.watered+' 次，采收果蜜 '+today.picked+' 份。')+
        row('machine',cutState(a),a.inputs.map(q=>q.name+' '+q.stock+(q.arriving?'（在途 '+q.arriving+'）':'')).join(' · '))+
        row('truck','今天做好 '+today.cut+' 盏，抵店 '+today.landed+' 盏',latest+'居民取走 '+today.eaten+' 盏，你买走 '+today.bought+' 盏。')+
        row('leaf','四份果皮拌一堆肥','攒下 '+g.scraps+' 份果皮，'+a.curing+' 堆熟化中，'+g.mulch+' 堆可施用。今天还田 '+today.spread+' 堆。')+
        '</section>';
    }
    function chainPanel(){
      const g=M.goods[current],list=M.chain(current),s=M.site(g.shop),stamped=v.m.stamps[current];
      const line=(icon,n,title,hint,detail,links='',type='')=>'<div class="mb-step '+type+'"><span class="mb-symbol">'+i(icon,17)+'</span><div>'+
        '<div class="mb-step-title"><b>'+title+'</b><small>'+pad(n)+'</small></div><div class="mb-by">'+hint+'</div>'+
        (links?'<div class="mb-inputs">'+links+'</div>':'')+'<p>'+detail+'</p></div></div>';
      return '<article class="mb-detail mb-chain"><div class="mb-sign">'+cover(current)+
        '<div><small>'+s.name+' · '+g.group+'</small><h2>'+g.name+'</h2></div>'+
        (stamped?'<span class="mb-stamped">'+i('mark',20)+'已盖章</span>':'')+'</div>'+
        '<p class="mb-aside-note">'+(g.note||recipeNote)+'</p>'+
        (current==='d_fruitcup'?orchardNote(v.m):'')+
        list.map((n,idx)=>line(n.from.length?'machine':'leaf',idx+1,n.name,
          [n.place,n.role,n.tool].join(' · '),n.how,n.from.length?'原料 '+n.from.map(k=>M.nodes[k].name).join('、'):'',n.from.length?'':'from')).join('')+
        line('truck',list.length+1,'从港口到店里',['东堤货栈','理货员',g.freight[0]].join(' · '),g.freight[1],'','to')+
        line('shop',list.length+2,'买回家以后',[s.name,s.person].join(' · '),g.use+' '+g.freight[2],'','end')+
        '<p class="mb-aside-note">工序从原料追到成品，多条支线会合时只列一次共用原料。现实中的设备、包装和检验流程已简化。城内每刻为 15 分钟。</p>'+
        '</article>';
    }
    function bookFoot(){
      const g=M.goods[current],local=g.shop===p.id,learn=local||p.id==='civic';
      const left=local?btn('back',i('left')+'回店选购','mb-quiet'):
        move(g.shop,'去'+M.site(g.shop).name+i('right'),'mb-quiet');
      return left+(learn?btn('study',i('mark')+(v.m.stamps[current]?'复习这件工艺':'跟师傅学一遍'),'mb-primary'):
        move('civic','去议事厅学工艺'+i('right'),'mb-primary'));
    }
    function lesson(){
      const q=test.list[test.answers.length],g=M.goods[current];
      const pages=test.list.map((k,n)=>'<span class="'+(test.answers.length>n?'done':test.answers.length===n?'now':'')+'">'+(test.answers.length>n?i('ok',15):pad(n+1))+' '+k.label+'</span>').join('');
      const learnt=!!v.m.stamps[current];
      return '<section class="mb-lesson"><div class="mb-steps">'+pages+'</div><div class="mb-study">'+cover(current)+
        '<div><small>'+g.name+' · 学徒体验</small><h2>'+(q?q.title:'这批货可以出发了')+'</h2>'+
        '<p>'+(q?q.detail:'已核对来历、工具和运输方式。'+(learnt?'复习不重复发放报酬。':'提交后可收集一枚手记印章。当天前三枚各有 1 小鱼干报酬，有库存空位和原料时还会安排一次补货。'))+'</p></div></div>'+
        (q?'<div class="mb-answers">'+q.choices.map((c,n)=>btn('answer:'+n,'<span>'+['A','B','C'][n]+'</span>'+c,'',disabled(test.wrong.includes(n)))).join('')+'</div>':
          '<div class="mb-solution">'+test.list.map(q=>'<span>'+small('ok',q.answer)+'</span>').join('')+'</div>')+
        '<p class="mb-reply">'+(q&&test.wrong.length?'再读一下提示，试试剩下的选择。':'')+'</p></section>';
    }

    // 走出店门的居民只交谈和带路。布鲁诺在工作时可以直接收取空箱。
    function talk(){
      const m=v.m,k=p.home||p.id,g=M.goods[p.story],place=p.home||g.shop;
      const school={
        market:['今天的奶从哪来？','牧场刚挤的奶在南坡乳坊处理好，封进瓶里，再垫上冰运来。这会儿冰槽里还剩 '+m.stock.freshmilk+' 瓶。'],
        bakery:['面包怎么这么松软？','揉面时逐渐形成的面筋网能包住气泡。三穗的面包里还揉进了牧场牛奶。'],
        garden:['土豆也有种子？','平常种土豆，挑的是有芽眼的种薯。花房里袋子都放在种子架上，里面可未必都是籽。'],
        works:['为什么用蜂蜡？','上次取蜜留下的蜡盖没丢。过滤后用在木板上，擦亮的纹理很好看。工房还有 '+m.stock.kit_oak+' 块。'],
        pier:['木头也能钓到鱼？','小木鱼下水摆动，模仿小鱼的姿态。带一只去东边码头试试，游戏里一个能用八次。'],
        civic:['维洛拉港今天过得怎样？','从午夜起，镇民已经用掉 '+m.day.served+' 份货，周转箱洗了 '+m.day.reused+' 只。去议事厅能查镇上的薪炭和来水。'],
        tourist:['你在看什么？','从栈桥望向水磨，石桥那边有一只会唱歌的螺。散步回来我喜欢买一杯桃梨蜜盏。'],
        cleaner:['这些箱子去哪儿？','回到驿站，先检查再清洗。今天已经清洗了 '+m.day.reused+' 只。你手上还有 '+m.totes+' 只，我可以一起带回去。']
      };
      const [ask,reply]=school[k],service=M.site(place),used=p.home&&M.staffed(p.home);
      const guide=k==='tourist'?'从这儿沿栈桥往南走。看到屋檐下一尾红鱼的地方，就是比安卡的摊子。':
        k==='cleaner'?'把箱子交给我，或带回东堤的铁锚驿站。每攒三只，街区就记下一点贡献。':
          service.name+'在'+districts[place]+'。'+(used?'现在开门。':'我出门时，照柜台上的账册留钱取货就好。');
      const text=topic===0?p.hello:topic===1?reply:guide;
      const chat=(n,t)=>btn('chat:'+n,t,'',selected(n===topic));
      return '<section class="mb-scroll mb-talk"><div class="mb-chat">'+portrait(p.id)+
        '<div><small>'+p.role+' · '+p.person+'</small><p>'+text+'</p></div></div>'+
        '<div class="mb-topics">'+chat(0,'打个招呼')+chat(1,ask)+chat(2,'能给我带个路吗？')+'</div>'+
        '<div class="mb-recommend">'+cover(g.id)+'<div><small>提到的物资</small><h3>'+g.name+'</h3></div>'+
        btn('findStory',i('hand')+'翻开手记','mb-quiet')+'</div></section>';
    }
    function orders(){
      const {run,order:base,alternate,boxes,grounds,receipt}=M.tasks(v),order=alternate||base;
      const when=clock((order.period+1)*16*M.STEP)+' 换单。';
      const use=order.product?'可做'+M.goods[order.product].name+'。':'';
      const history=receipt?.text||'谢谢你帮忙。';
      const dest=M.site(run.to),buyer=M.site(order.to),smallStock=order.have<1;
      function parcel(owner,title,id,qty,caption,note,action){
        return '<section class="mb-ticket"><div class="mb-person">'+portrait(owner)+'<div><small>'+M.site(owner).person+' · '+M.site(owner).role+'</small><h3>'+title+'</h3></div></div>'+
        '<div class="mb-line">'+(id?cover(id):i('truck',37))+'<div><b>'+(id?M.goods[id].name+' × '+qty:'正在集货')+'</b>'+
        '<small>'+caption+'</small></div></div><p>'+note+'</p><div class="mb-cmd">'+action+'</div></section>';
      }
      function service(icon,name,n,copy,action){
        return '<div class="mb-service">'+i(icon,24)+'<div><b>'+name+' · '+n+'</b><small>'+copy+'</small></div>'+action+'</div>';
      }
      const primary=(act,t,off=false)=>btn(act,t,'mb-primary',disabled(off));
      return '<div class="mb-scroll mb-errands"><div class="mb-errand-grid">'+
        parcel('courier',run.active?'送到'+dest.name:'帮尼科送箱货',run.id,run.n,
          run.id?(run.active?'已接货':'待领取')+' · 运费 3 小鱼干':clock(run.after*M.STEP)+' 后再来',
          run.id?(run.active?'送到'+districts[run.to]+'的'+dest.name+'。到柜台按 E，打开街坊委托签收。':
            '从驿站或尼科手里领箱，送往'+dest.name+'。货物由港区提供，不扣背包。'):'刚送完的周转箱还在清洗，等港区发下一单。',
          !run.id?primary('take','稍后再来',true):run.allowed?primary(run.active?'drop':'take',run.active?'交货并领运费':'接下这批货'):
            move(run.active?run.to:'pier',null,'mb-primary'))+
        parcel('neighbour',order.done?'街坊已签收':alternate?'街坊也收这份':'帮街坊采购',order.id,1,
          order.done?'已领 '+order.pay+' 小鱼干 · 贡献 +1':'包里有 '+order.have+' · 收 '+order.pay+' 小鱼干',
          order.done?history+when:
            (alternate?'原单要'+M.goods[base.id].name+'，现可改交一份。':smallStock?order.origin+'。':use)+
            '交给阿达或'+buyer.name+'。'+when,
          order.done?(receipt?.id?primary('trace:'+receipt.id,'看这批成品'):primary('order','已交付',true)):
            order.allowed?primary('order:'+order.id,smallStock?'背包里还没有':'交付一份',smallStock):move(order.to,null,'mb-primary'))+
        '</div><div class="mb-services">'+
        service('box','归还外箱',boxes.n+' 只','交给驿站、议事厅、布鲁诺或尼科。累计 3 只，贡献 +1。',boxes.allowed?primary('boxes','全部归还',!boxes.n):move('pier'))+
        service('leaf','回收咖啡渣',grounds.n+' 份','和落叶一起熟化，补给花房。每份贡献 +1。',grounds.allowed?primary('grounds','送一份',!grounds.n||v.m.compost>10):move('garden'))+
        '</div></div>';
    }
    // 首屏只给一个去处。缺口按已经到饭点的人数算，空仓与早些时候错过一餐是两件事。
    function guide(id,word){
      if(PP.TOWNLIFE?.guide)return btn('visit:'+id,word+i('right',14),'mb-go');
      return M.site(id)?.pk<7410?move(id):btn('staff:'+id,'看工班'+i('right',14),'mb-go');
    }
    function postNote(m,sheet){
      const {workers,needs,sea,homes}=sheet,store=m.pool;
      const note=(title,text,action='',warn=false)=>'<section class="mb-letter'+(warn?' mb-urgent':'')+'">'+
        '<h3>'+title+'</h3><p>'+text+'</p>'+action+'</section>';
      const rota=id=>btn('staff:'+id,'查'+members[id].person+'的班次'+i('right',14),'mb-go');
      const route=btn('sub:sea','查航线'+i('right',14),'mb-go');
      const waiting=Object.values(workers).filter(w=>w.paused);
      const stopped=id=>note(members[id].person+'停工了',impacts[id],p.id==='civic'?
        btn('resume:'+id,'恢复排班','mb-go'):rota(id),true);
      if(M.pending())return note('正在核对旧账','等离开期间的到货和用量记完，再看今天的余量。');
      // 只在供给真的断开时追到上游。公仓缺粮还可改煮蔬薯、鱼羹，缺炭可以劈木柴。
      for(const [k,name,unit,raw] of [basic[1],basic[2],basic[0]]){
        const a=needs[k];
        if(a.stock&&(a.store||a.met===a.need))continue;
        let id=providers[raw],why='';
        if(a.arriving)return note(name+'正在补',a.arriving+unit+'还没入仓。'+
          (k==='food'?'架上还有 '+m.stock.d_milkbread+' 份面包。':'这批到仓再分给街坊。'),rota(id),true);
        if(k==='food'){
          if(store.water<2){id='spring';why='灶房要两罐水才能开锅。';}
          else if(!store.power&&!store.wood){id='coppice';why='公灶缺柴，炭窑也得等木料。';}
          else if(!store.grain&&!store.flour&&!store.crop&&!store.river){
            id=m.port.loads.some(a=>!a.shipped&&['grain','crop','river'].includes(a.k))?'courier':'farmer';
            why=id==='courier'?'有收成还在等车。':'灶房缺粮，蔬菜和河鲜也用完了。';
          }else why='灶房能开锅，架上还有 '+m.stock.d_milkbread+' 份面包。';
        }else if(k==='fuel'){
          if(!store.wood){id=m.port.loads.some(a=>a.k==='wood'&&!a.shipped)?'courier':'coppice';why='炭窑还在等木料。';}
          else why='还有 '+store.wood+' 捆木料，街坊可以劈柴应急。';
        }else why=m.port.spring.head+m.port.spring.roof<1?'水脉偏低，要等泉水回涨或接雨。':'水还要经过过滤才能喝。';
        if(workers[id].paused)return stopped(id);
        return note((a.stock?'公仓的':'')+name+'见底了',why+members[id].person+'在 '+nextDuty(m,id)+' 当班。',guide(id,members[id].world==='metro'?'去找'+members[id].person:'前往'+members[id].place),true);
      }
      if(waiting.length)return stopped((['spring','cook','courier','coppice','charcoal'].find(id=>workers[id].paused)||waiting[0].id));
      if(sea.closed)return note(sea.reason,'外海货暂不入仓。'+(sea.manual?'到航线页可解除封航。':'等风浪过去，驿站再开船。'),route,true);
      const missing=basic.find(([k])=>needs[k].met<needs[k].need);
      if(missing){
        const [k,name,unit,raw]=missing,a=needs[k];
        return note('早些时候缺过'+name,'今天有 '+(a.need-a.met)+unit+' 没领到。现在已补到 '+a.stock+unit+'，留给下一餐。',rota(providers[raw]));
      }
      const gone=Object.keys(sheet.imports).filter(k=>!store[k]);
      if(gone.length)return note('公仓缺'+M.resources[gone[0]][0],'看看暮星号带了什么。船到以后，街坊还要加工和送货。',route,true);
      const draft=homes.find(h=>h.draft||h.wear>=36);
      if(draft)return note('有户人家漏风','天气冷时，他们得多添一捆柴。屋瓦用陶泥和木板修，窗框还要玻璃和铜扣。',
        PP.TOWNLIFE?.guideHome?btn('home:'+draft.id,'去看看'+i('right',14),'mb-go'):rota('builder'));
      const met=needs.food.met;
      return note(met?'街坊吃过饭了':'下一餐有着落',met?'今天已分了 '+met+' 份正餐。吃完家里的存饭，也能来公仓领。':'麦粉下锅煮粥，留几罐净水，添一捆柴。饭熟了，阿达会送到各家。',
        guide('cook',workers.cook.duty?'去邻里灶房':'去找玛尔塔'));
    }
    function dailyPage(m,sheet){
      const rows=basic.map(([k,t,unit,raw])=>{
        const a=sheet.needs[k],lack=a.need-a.met;
        return btn('supply:'+raw,sketch(k)+'<span><strong>'+t+' <b>'+a.stock+'</b> '+unit+'</strong>'+
          '<small>公仓 '+a.store+' · 家中 '+a.home+(a.arriving?' · 待入仓 '+a.arriving:'')+'</small></span>'+
          '<span class="mb-tally">今日用了 '+a.met+'<small class="'+(lack?'mb-short':'')+'">'+(lack?'缺 '+lack+' '+unit:a.need?'已领齐':'还未领')+'</small></span>'+i('more',13),
          'mb-ration','data-need="'+k+'"');
      }).join('');
      const cups=M.fruitStatus(m);
      return '<div class="mb-spread mb-living"><div><h3>街坊的饭桌 <small>'+sheet.homes.length+' 户 · '+PP.VELLORA.roster.length+' 人</small></h3>'+
        rows+'</div>'+postNote(m,sheet)+'</div>'+
        '<div class="mb-shipment">'+cover('d_fruitcup')+'<span><b>桃梨蜜盏 · '+esc(cutState(cups))+'</b>'+
        '<small>今天抵店 '+m.day.landed+' 盏，吃掉 '+m.day.eaten+' 盏，果皮还田 '+m.day.spread+' 堆。</small></span>'+
        btn('trace:d_fruitcup','看鲜切台'+i('right',15),'mb-go')+'</div>';
    }
    function switchWork(m,id,sea=false){
      // 换班在议事厅登记，船旗在议事厅和驿站都能改。停工和封航需亲手确认。
      if(p.id!=='civic'&&!(sea&&p.id==='pier'))return move('civic','去议事厅办理'+i('right',14));
      const held=sea?m.port.manual:m.port.staff[id].paused;
      if(held)return btn((sea?'unseal:':'resume:')+id,sea?'解除封航':'恢复排班','mb-primary',disabled(M.pending()));
      if(signing!==id)return btn((sea?'flag:':'leave:')+id,sea?'申请封航':'安排停工','mb-go',disabled(M.pending()));
      return '<div class="mb-consent">'+
        '<p>'+(sea?'出港和卸货都会停下，直到你回来解禁。':members[id].person+'会一直停工，直到你回来恢复排班。')+'</p>'+
        btn('cancelSign','作罢','mb-quiet')+btn((sea?'seal:':'pause:')+id,sea?'确定封航':'确定停工','mb-primary',disabled(M.pending()))+'</div>';
    }
    function keyList(keys,focused,act,label=k=>k){
      return '<div class="mb-index">'+keys.map(k=>btn(act+':'+k,label(k),'',selected(k===focused))).join('')+'</div>';
    }
    function crewPage(m,sheet){
      const {workers,sites}=sheet,person=members[station],a=workers[station],work=sites[a.job];
      const paused=Object.values(workers).filter(w=>w.paused).map(w=>w.id);
      const groups=paused.length?{'停工':paused,...crews}:crews;
      if(!groups[crew]?.includes(station))crew=Object.keys(crews).find(g=>crews[g].includes(station));
      const nav=keyList(Object.keys(groups),crew,'crew',k=>k==='停工'?k+' '+paused.length:k);
      const shift=w=>w.paused?'停工':!w.duty?'歇息':w.active?'忙着':'当班';
      const people=groups[crew].map(id=>{
        const w=workers[id],b=members[id];
        return btn('staff:'+id,'<span>'+b.person+'</span><small>'+titleOf(b)+'</small><small class="'+(w.paused?'mb-short':'')+'">'+shift(w)+'</small>',
          'mb-roll',selected(id===station));
      }).join('');
      const hours=pad(person.start)+':00 – '+pad(person.end)+':00'+(station==='cleaner'?'、15:00 – 20:00':'');
      const when=(a.paused?'恢复后 ':'下次 ')+nextDuty(m,station)+' 轮值';
      return nav+'<div class="mb-spread mb-rota"><div>'+people+'</div><section class="mb-letter">'+
        '<h3>'+person.person+' <small>'+titleOf(person)+' · '+shift(a)+'</small></h3>'+
        '<small>'+hours+'　'+when+'</small><p>'+work.title+' · '+a.task+'<br>'+work.detail+'</p>'+
        '<p class="mb-impact">'+(a.paused?'停工后':'若停工')+'，'+impacts[station]+'</p>'+
        '<div class="mb-controls">'+(signing===station?'':guide(station,person.world==='metro'?'带我去看看':'前往'+person.place))+switchWork(m,station)+'</div>'+
        '</section></div>';
    }
    function seaPage(m,sheet){
      const {sea,workers}=sheet,{trade,asked,tools,counter}=m.port;
      const delay=sea.reason||(!sea.eta&&workers.pier.paused?'驿站无人值守':'');
      const demand=asked?.map(k=>M.resources[k][0]).join('、');
      const time=sea.eta?(new Date(sea.eta).getDate()===new Date(m.slot*M.STEP).getDate()?'':'明天 ')+clock(sea.eta):'';
      const load=parts=>Object.entries(parts).map(([k,v])=>M.resources[k][0]+' '+v).join('、');
      const title=delay||(!trade&&asked?'等候装船':trade?'返航途中':'航路通畅');
      const reason=delay?(sea.manual?'降下引航旗，暂停出航与卸货。':sea.closed?'等风浪过去，才能继续航行。':'请内里奥复工，才能装船或卸货。'):
        trade?'如天气允许，预计 '+time+' 卸货。':asked?'等换回'+demand+'。'+(tools.hull<25?'先修船板。':m.pool.power<8?'先补薪炭。':workers.pier.task+'。'):
        workers.civic.paused?'议事厅停工，没人开换货单。':'生豆、糖或铜坯不足时，议事厅开单，驿站用镇里多余的毛、蜡、麦秆或木料换货。';
      const rows=[['beans','袋','beansMedium','烘豆 '+(m.stock.beansLight+m.stock.beansMedium+m.stock.beansDark)+' 份'],
        ['sugar','份','cake','甜点 '+(m.stock.cake+m.stock.biscuit)+' 份'],
        ['metal','块','bait_lure','轴套和环扣 '+m.pool.pin+' 枚']].map(([k,unit,item,what])=>{
          const left=sheet.imports[k];
          return btn('supply:'+k,cover(item)+'<span><strong>'+M.resources[k][0]+'</strong><small>'+what+'</small></span>'+
            '<span class="mb-tally'+(!left?' mb-short':'')+'">'+(left?left+' '+unit:'已用尽')+
            '<small>'+(sea.load?.[k]?'船上 '+sea.load[k]:'公仓')+'</small></span>'+i('more',13),'mb-ration','data-import="'+k+'"');
        }).join('');
      const member=workers.pier.paused?'pier':!trade&&!asked&&workers.civic.paused?'civic':tools.hull<25?'boatwright':'pier';
      const controls=signing==='pier'?'':btn('staff:'+member,'看'+members[member].person+'的班次','mb-go');
      return '<div class="mb-spread mb-living"><div><h3>外海换货 <small>已到港 '+counter.voyages+' 趟</small></h3>'+rows+'</div>'+
        '<section class="mb-letter'+(delay?' mb-urgent':'')+'"><h3>'+title+'</h3>'+
        '<small>暮星号 · 船板 '+Math.floor(tools.hull)+'%</small><p>'+sketch('ship')+reason+'</p>'+
        (trade?'<p class="mb-impact">运出'+load(trade.offer)+'。换回'+load(trade.pack)+'。</p>':'')+
        '<div class="mb-controls">'+controls+switchWork(m,'pier',true)+'</div></section></div>';
    }
    function supplyPage(m,sheet){
      const s=m.port,c=s.counter,group=cargo==='货箱'?cargo:Object.keys(supplyGroups).find(k=>supplyGroups[k].includes(cargo));
      const nav=keyList([...Object.keys(supplyGroups),'货箱'],group,'ware');
      if(group==='货箱'){
        const boxes=m.road.concat(m.work,m.carry||[]),pages=Math.max(1,Math.ceil(boxes.length/4));
        freightPage=Math.max(0,Math.min(freightPage,pages-1));
        const goods=boxes.slice(freightPage*4,freightPage*4+4).map(a=>{
          const g=M.goods[a.id],to=M.site(g.shop),at=m.road.includes(a)?'运输中':a===m.carry?'你在送':a.ready<=m.slot?'等车':'制作中';
          const boat=sheet.sea.closed?sheet.sea.reason+' · 暂缓卸货':'补给艇 · '+clock(a.until)+' 到货';
          return '<div class="mb-shipment">'+cover(a.id)+'<span><b>'+g.name+' × '+a.n+'</b><small>'+to.name+' · '+(a.sail?boat:at)+'</small></span>'+
            (p.id===to.id?small('pin','本店'):move(to.id,'带路'+i('right',15)))+'</div>';
        }).join('');
        const turn=pages===1?'':btn('page:-1',i('left',15),'mb-go','aria-label="上一页" '+disabled(!freightPage))+
          (freightPage+1)+' / '+pages+btn('page:1',i('right',15),'mb-go','aria-label="下一页" '+disabled(freightPage===pages-1));
        return nav+'<div class="mb-controls"><small>净箱 '+m.boxes+' · 待洗 '+m.dirty+' · 制作与调拨 '+boxes.length+' 箱</small>'+turn+'</div>'+
          (goods||'<p class="mb-plain">暂时没有在途货物，店里缺货再发车。</p>')+
          '<small>今日装箱 '+m.day.produced+' 份，镇民取用 '+m.day.served+' 份，你买了 '+m.day.sold+' 份，洗好 '+m.day.reused+' 只箱。</small>';
      }
      const rows=supplyGroups[group].map(k=>btn('supply:'+k,'<span>'+M.resources[k][0]+'</span><span class="'+(m.pool[k]?'':'mb-short')+
        '">'+m.pool[k]+' / '+M.resources[k][1]+'</span><small>'+(s.pending[k]?'待入 '+s.pending[k]:'')+'</small>','mb-roll',selected(cargo===k))).join('');
      const person=members[providers[cargo]],source=sheet.sites[person.job],bins=s.bins[cargo];
      const types=bins?'<p class="mb-impact">'+Object.entries(bins).map(([k,n])=>M.goods[k].name+' '+n).join(' · ')+'</p>':'';
      const where=group==='外海'?'外海换货，公仓留料给镇里的作坊。':source.title+' · '+source.detail;
      return nav+'<div class="mb-spread mb-rota"><div>'+rows+'</div><section class="mb-letter">'+
        '<h3>'+M.resources[cargo][0]+' <small>公仓余 '+m.pool[cargo]+'</small></h3><p>'+where+'</p>'+
        '<p>立账时 '+s.initial[cargo]+'，累计入仓 '+c.in[cargo]+'<br>领用与外运 '+c.out[cargo]+'，损耗 '+c.loss[cargo]+'</p>'+types+
        (group==='外海'?btn('sub:sea','看船期'+i('right',14),'mb-go'):btn('staff:'+person.id,'看'+person.person+'的班次'+i('right',14),'mb-go'))+
        '</section></div>';
    }
    function city(){
      const m=v.m;
      const tabs=[['news','民生'],['crew','工班'],['sea','航线'],['stock','仓单'],['build','共建'],['receipts','账单']];
      const choice='<div class="mb-filters mb-categories" aria-label="港务簿分页">'+tabs.map(([k,t])=>btn('sub:'+k,t,'',selected(k===sub))).join('')+
        '<span>'+small('star','贡献 '+m.merit)+'</span></div>';
      const figure=(value,t)=>'<div><b>'+value+'</b><small>'+t+'</small></div>';
      let body='';
      const page={news:dailyPage,crew:crewPage,sea:seaPage,stock:supplyPage}[sub];
      if(page){
        body=page(m,M.ecology.snapshot(m));
      }else if(sub==='build'){
        body='<p class="mb-aside-note">首次学会一项手艺、交付一次委托或捐一份咖啡渣，各得 1 点贡献。每归还 3 只箱也得 1 点。到钟楼议事厅决定先建哪一项。</p><div class="mb-projects">'+
          Object.entries(M.projects).map(([k,[title,copy,to]])=>{
            const level=m.projects[k],need=(level+1)*3,parts=details[k];
            const action=level===2?'<span class="mb-complete">'+i('ok')+' 两期落成</span>':
              p.id==='civic'?btn('project:'+k,'建设 · '+need+' 点贡献','mb-primary',disabled(m.merit<need)):move('civic','去议事厅建设'+i('right',14));
            return '<div class="mb-scheme"><div class="mb-inset">'+i(parts[0],23)+'</div><div><h3>'+title+
              '<small>'+(level?'第 '+level+' 期已完工':'还没动工')+'</small></h3><p>'+copy+'</p>'+(level?move(to,'去看'+title+i('right',14),'mb-travel'):'<small>'+M.site(to).name+' · '+districts[to]+'</small>')+'</div>'+action+'</div>';
          }).join('')+'</div>';
      }else{
        body='<div class="mb-stats">'+figure(m.life.spent,'采购支出')+figure(m.life.earned,'镇内收入')+
          figure(m.life.freight,'完成投递')+figure(m.life.returns,'退还外箱')+figure(Object.keys(m.stamps).length,'手记印章')+'</div>'+
          '<h3 class="mb-recent">最近十二笔</h3>'+
          (m.ledger.map(a=>{
            const d=new Date(a.at),type=a.event,nm=M.goods[a.id]?.name||details[a.id]?.[1]||'';
            const what=['sponsor','stamp'].includes(type)?nm+(type==='sponsor'?' · '+a.n+' 点贡献':''):nm+(a.n?' × '+a.n:'');
            return '<div class="mb-bill">'+i(orderIcons[type]||'rec',18)+'<span>'+esc(orderNames[type]||'其他')+'</span><b>'+esc(what)+'</b>'+
              '<time>'+(d.getMonth()+1)+' 月 '+d.getDate()+' 日 '+clock(a.at)+'</time><strong class="'+(a.amount>0?'in':'')+'">'+(a.amount?fish(esc(sign(a.amount)),17):'—')+'</strong></div>';
          }).join('')||'<p class="mb-plain">在店里采购或帮街坊跑一趟，第一张小票就会收在这里。</p>');
      }
      return '<div class="mb-town">'+choice+'<div class="mb-scroll">'+body+'</div></div>';
    }
    function render(focus='',reset=false){
      const h=$('.mb-products')?.scrollTop||0,detail=$('.mb-detail,.mb-scroll')?.scrollTop||0;
      v=M.view(pk);if(!v){close();return;}
      shopping=tab==='shop'?PP.journal?.shopping?.():null;
      let body,foot;
      if(test){
        body=lesson();
        foot=btn('exitTest',i('left')+'翻回手记','mb-quiet')+
          (test.answers.length===test.list.length?
            btn(v.m.stamps[current]?'exitTest':'claim',v.m.stamps[current]?'完成复习':i('mark')+'盖章收录','mb-primary'):
            '<span class="mb-note">答错可以重试，不扣物资</span>');
      }else if(tab==='talk'){
        const dest=p.home||(p.id==='cleaner'?'pier':'market');
        body=talk();
        foot=(p.id==='cleaner'?btn('boxes','归还外箱 · '+v.m.totes,'mb-quiet',disabled(!v.m.totes)):btn('close','回头见','mb-quiet'))+
          move(dest,'去'+M.site(dest).name+i('right'),'mb-primary');
      }else if(tab==='shop'){
        body=shopList()+product();foot=checkout();
      }else if(tab==='book'){
        body=bookList()+chainPanel();foot=bookFoot();
      }else{
        body=tab==='orders'?orders():city();
        const receipt=tab==='orders'&&!v.m.request.done&&v.m.harvest?M.tasks(v).receipt:null;
        const msg=tab==='orders'?(receipt?'上回交货 · '+receipt.text:'送货和采购都要到店交付。每次完成，贡献 +1。'):'镇里每刻记一笔账，下一刻是 '+clock(M.nextAt(v.m))+'。';
        foot='<div class="mb-note">'+msg+'</div>'+btn('close','再逛逛'+i('right'),'mb-quiet');
      }
      el.innerHTML=head()+'<main class="mb-main '+(!test&&(tab==='shop'||tab==='book')?'columns':'')+'">'+body+'</main>'+
        '<div class="mb-flash" role="status" aria-live="polite" hidden></div><footer class="mb-foot">'+foot+'</footer>';
      const a=$('.mb-products'),b=$('.mb-detail,.mb-scroll');
      if(!reset&&b)b.scrollTop=detail;
      if(a){
        a.scrollTop=h;
        const active=a.querySelector('[aria-pressed=true]');
        if(active){
          if(active.offsetTop<a.scrollTop)a.scrollTop=active.offsetTop;
          else if(active.offsetTop+active.offsetHeight>a.scrollTop+a.clientHeight)a.scrollTop=active.offsetTop-a.clientHeight+active.offsetHeight;
        }
      }
      const target=focus&&[...el.querySelectorAll('button:enabled')].find(b=>b.dataset.bay===focus);
      if(el.isConnected){
        (target||el).focus({preventScroll:true});
        const shown=$('.mb-consent')||(reset&&focus?.startsWith('staff:')&&$('.mb-letter'));
        if(shown)shown.scrollIntoView({block:'nearest'});
      }
    }

    function choose(command,keyboard){
      if(!el.isConnected||PP.isle?.dest?.()!=='metro'){close();return;}
      const [act,key]=command.split(':');
      let target=keyboard?command:'',reset=true,result;
      if(act!=='seal'&&act!=='pause')signing='';
      switch(act){
        case 'close':close();return;
        case 'checklist':close();PP.journal.open('city');return;
        case 'portions':{
          const n=PP.journal?.listForShop(pk).find(q=>q.id===current)?.n;
          if(n&&v.m.stock[current])qty=Math.min(n,v.m.stock[current]);
          reset=false;break;
        }
        case 'listed':{
          const next=PP.journal?.shopping()?.missing.find(q=>q.id===key);
          if(!next?.pk)break;
          if(next.pk===p.pk){filter='全部';hereId=current=key;qty=1;break;}
          if(go&&M.preselect(key)){close();go(next.pk);return;}
          break;
        }
        case 'go':{
          const dest=M.site(key);
          if(dest&&dest.pk<7410&&go){if(tab==='book'&&dest.id===M.goods[current].shop)M.preselect(current);close();go(dest.pk);}return;
        }
        case 'tab':{
          test=null;
          if(key==='shop'&&!shop)return;
          if(key==='shop')current=hereId;
          tab=key;
          break;
        }
        case 'filter':{
          filter=key;
          if(filter!=='全部'&&M.goods[current].group!==filter){
            current=p.items.find(g=>g.group===filter).id;hereId=current;
          }
          qty=1;break;
        }
        case 'sel':current=key;if(tab==='shop')hereId=key;qty=1;break;
        case 'chat':topic=Number(key);break;
        case 'findStory':district='';search='';current=p.story;tab='book';break;
        case 'trace':if(key&&M.goods[key])current=key;district='';search='';tab='book';break;
        case 'district':district=key;current=filtered()[0]?.id||current;break;
        case 'back':if(!shop||M.goods[current].shop!==p.id)return;filter='全部';hereId=current;qty=1;tab='shop';break;
        case 'minus':case 'plus':qty=Math.min(Math.max(1,v.m.stock[current]),Math.max(1,qty+(act==='minus'?-1:1)));reset=false;break;
        case 'buy':{
          const t=performance.now();if(lastBuy&&lastBuy.id===current&&t-lastBuy.at<430)return;
          result=M.buy(v,current,qty);if(result.ok){lastBuy={id:current,at:t};PP.METRO3D?.wrapOrder?.(p.pk,current,qty);qty=1;}
          reset=false;break;
        }
        case 'use':result=M.quickUse(v,current);if(result.ok)PP.METRO3D?.wrapOrder?.(p.pk,current,-1);reset=false;break;
        case 'take':case 'drop':case 'order':case 'boxes':case 'grounds':result=M.job(v,act,key);reset=false;break;
        case 'study':test={list:M.lesson(current),answers:[],wrong:[]};break;
        case 'exitTest':test=null;break;
        case 'answer':{
          if(!test)return;const q=test.list[test.answers.length];if(!q)return;
          const choice=q.choices[Number(key)];
          if(q.answer===choice){test.answers.push(choice);test.wrong=[];}else test.wrong.push(Number(key));
          target='';break;
        }
        case 'claim':if(!test)return;result=M.practice(v,current,test.answers);if(result.ok)test=null;break;
        case 'sub':sub=key;break;
        case 'staff':station=key;sub='crew';break;
        case 'crew':{
          crew=key;
          station=key==='停工'?Object.keys(v.m.port.staff).find(id=>v.m.port.staff[id].paused):crews[key][0];
          if(!station)station='cook';
          break;
        }
        case 'ware':cargo=key==='货箱'?key:supplyGroups[key][0];freightPage=0;break;
        case 'supply':cargo=key;sub='stock';break;
        case 'page':freightPage+=Number(key);break;
        case 'home':case 'visit':{
          const done=act==='home'?PP.TOWNLIFE?.guideHome?.(key):PP.TOWNLIFE?.guide?.(key);
          if(!done)notice('暂时找不到去处，请从地图找路。',false);
          return;
        }
        case 'leave':case 'flag':
          signing=key;target='cancelSign';reset=false;break;
        case 'cancelSign':target=sub==='sea'?'flag:pier':'leave:'+station;reset=false;break;
        case 'seal':case 'unseal':case 'pause':case 'resume':{
          const ship=act==='seal'||act==='unseal',stop=act==='seal'||act==='pause';
          if(p.id!=='civic'&&!(ship&&p.id==='pier'))return;
          if(ship&&key!=='pier'||stop&&signing!==key)return;
          signing='';
          if(v.seq!==v.m.seq||v.slot!==v.m.slot){
            result={ok:false,why:'账簿更新了，请再核对一次'};
          }else result=M.ecology.act(v.m,key,ship?(stop?'close':'open'):act);
          target=keyboard&&sub!=='news'?(ship?(stop?'unseal:':'flag:'):stop?'resume:':'leave:')+key:'';
          reset=false;break;
        }
        case 'project':result=M.sponsor(v,key);reset=false;break;
        default:return;
      }
      render(target,reset);if(result)notice(result.text||result.why,result.ok);
    }
    el.addEventListener('click',event=>{
      const b=event.target.closest('button[data-bay]');
      if(!b||b.disabled||!el.contains(b))return;
      const act=b.dataset.bay;
      if(event.detail>1&&/^(use|buy|claim|order|drop|take|boxes|grounds|project|answer|leave|flag|seal|unseal|pause|resume)(:|$)/.test(act))return;
      choose(act,event.detail===0);
    });
    el.addEventListener('input',event=>{
      if(!event.target.matches('input[type=search]'))return;
      search=event.target.value;
      const rows=filtered();
      $('.mb-find span').textContent=rows.length+' 件';
      $('.mb-products').innerHTML=rows.map(g=>row(g,true)).join('')||'<p class="mb-plain">没找到。换个物品名试试。</p>';
    });
    el.addEventListener('keydown',e=>{
      e.stopPropagation();
      if(e.key==='Tab'){
        const list=[...el.querySelectorAll('button:enabled,input')],idx=list.indexOf(document.activeElement);
        const next=list[(idx+(e.shiftKey?-1:1)+list.length)%list.length];
        e.preventDefault();next?.focus();return;
      }
      if(e.target.matches('input[type=search]')){
        if(e.key==='Enter'&&!e.isComposing){e.preventDefault();const top=$('.mb-product');if(top)choose(top.dataset.bay,true);}return;
      }
      if(e.repeat&&['Enter','Space'].includes(e.code)){e.preventDefault();return;}
      if((e.key==='ArrowDown'||e.key==='ArrowUp')&&$('.mb-products')){
        const list=[...el.querySelectorAll('.mb-product')],idx=list.findIndex(b=>b.getAttribute('aria-pressed')==='true');
        if(!list.length)return;
        e.preventDefault();choose(list[(idx+(e.key==='ArrowDown'?1:-1)+list.length)%list.length].dataset.bay,true);
      }
    });
    render();PP.hud.pop(el,null);el.focus({preventScroll:true});
    function pulse(){
      if(!el.isConnected)return;
      if(PP.isle?.dest?.()!=='metro'){close();return;}
      const t=$('.mb-clock time');if(t)t.textContent=clock(Date.now());
      const f=$('.mb-flash');if(f&&flashUntil<Date.now())f.hidden=true;
      // 结算后换报价。输入法选字时保留焦点，真正购买时还有一次时段与版本检查。
      if(!document.activeElement?.matches('input')&&(v.seq!==v.m.seq||Date.now()>=M.nextAt(v.m))){
        signing='';
        render(document.activeElement?.dataset?.bay||'');
        notice(M.pending()?'港口还在核对离开期间的到货':'港口刚完成一次调拨，已更新货架');
      }
      setTimeout(pulse,950);
    }
    setTimeout(pulse,950);return el;
  }
  PP.METRO_UI={open};
})();
