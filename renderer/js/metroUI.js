// 澄湾手记。只有眼前的店能结账。图鉴可跨店翻阅，路线按钮让角色走去柜台。
(function(){
  'use strict';
  const PP=window.PP,M=PP.METRO,A=PP.METRO_ART,{icon:i,item,portrait}=A;
  // menu.js 会在捕获阶段把 Esc 当作收起整个世界。处于城市窗口时，先取消当前操作。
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
    const back=win.querySelector('[data-bay="exitTest"]');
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
  const meter=(v,max)=>'<span class="mb-meter"><b style="width:'+Math.min(100,Math.max(0,Math.round(100*v/max)))+'%"></b></span>';
  const sign=n=>n>0?'+'+n:n;
  const summary=(id,g=M.goods[id])=>{
    const a=M.chain(id);
    const points=[a[0].name,...(a.length>2?[a.at(-2).place]:[]),a.at(-1).place,M.site(g.shop).name];
    return [...new Set(points)];
  };
  const recipeNote='手记展示一种常见的制作路线。地点为虚构，库存按批次而非真实配方比例变化。';
  const districts={market:'南街西侧',bakery:'南街东侧',works:'中街西侧',pier:'中街东侧',garden:'北街西侧',civic:'北端钟塔下'};
  const orderIcons={launch:'truck',buy:'bag',drop:'truck',take:'box',order:'heart',stamp:'mark',boxes:'box',grounds:'leaf',sponsor:'city',
    feed:'heart',gift:'gift',garden:'leaf',coffee:'bag',brook:'box'};
  const orderNames={launch:'补给出港',buy:'采购',drop:'签收',take:'接单',order:'街坊采购',stamp:'手记盖章',boxes:'归还周转箱',grounds:'回收咖啡渣',
    sponsor:'社区共建',feed:'喂伙伴',gift:'送给伙伴',garden:'田边买种',coffee:'咖啡补给',brook:'溪湾买饵'};
  const details={
    solar:['sun','屋顶光伏'],water:['drop','集雨系统'],ferry:['sail','渡船快线']
  };
  function open(pk,go,preset){
    let v=M.view(pk);if(!v)return null;
    const p=v.p,shop=!!p.items.length,el=document.createElement('div'),$=s=>el.querySelector(s);
    el.className='orb-pop map2 size-L metro-book';el.tabIndex=-1;
    el.setAttribute('role','dialog');el.setAttribute('aria-label','澄湾市 · '+p.name);el.setAttribute('aria-modal','true');
    const street=p.pk>=7412;
    let tab=street?'talk':shop?'shop':p.id==='civic'?'city':'orders',sub='news',current=preset||p.story||lead[p.id]||'freshmilk',topic=0,
      hereId=current,qty=1,filter='全部',district='',search='',test=null,
      flashUntil=0,lastBuy=null,shopping=null;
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
      const state=p.pk>=7410?'街坊见面':duty?'有人值班':p.id==='civic'?'自助服务':'自助取货';
      const weather=PP.env?.weatherName?.(m.sky)||'',total=Object.keys(m.stamps).length;
      const tabs=[...(street?[['talk','heart','交谈']]:shop?[['shop','shop','选购']]:[]),['book','hand','来历手记'],['orders','route','街坊委托'],['city','city','今日澄湾']];
      return '<header class="mb-head '+(night?'night':'')+'">'+A.bay(night)+
        '<div class="mb-portrait">'+portrait(p.id)+'</div><div class="mb-word"><h2>'+p.name+'</h2><div><b>'+(street?p.role:p.person)+'</b>'+
        '<span class="mb-dot"></span>'+state+(p.pk<7410?'<span class="mb-hours"> · '+pad(p.start)+':00–'+pad(p.end)+':00 在岗</span>':'')+
        '</div></div><div class="mb-wallet" aria-label="小鱼干余额">'+fish(PP.econ.E().fish,23)+'<small>小鱼干</small></div>'+
        btn('close',i('close',21),'mb-x','aria-label="关闭" title="关闭 (Esc)"')+'</header>'+
        '<nav class="mb-nav" aria-label="澄湾服务">'+tabs.map(([k,key,name])=>btn('tab:'+k,i(key,18)+name+(k==='book'&&total?'<small>'+total+'</small>':k==='orders'&&m.carry?'<b class="mb-pulse"></b>':''),'',selected(k===tab))).join('')+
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
        '<div class="mb-display">'+cover(current,'large')+'</div><div class="mb-caption"><small>'+group+'</small><h2>'+g.name+'</h2>'+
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
        line('truck',list.length+1,'从港口到店里',['港区集散仓','调度员',g.freight[0]].join(' · '),g.freight[1],'','to')+
        line('shop',list.length+2,'买回家以后',[s.name,s.person].join(' · '),g.use+' '+g.freight[2],'','end')+
        '<p class="mb-aside-note">工序从原料追到成品，多条支线会合时只列一次共用原料。现实中的设备、包装和检验流程已简化。城内每刻为 15 分钟。</p>'+
        '</article>';
    }
    function bookFoot(){
      const g=M.goods[current],local=g.shop===p.id,learn=local||p.id==='civic';
      const left=local?btn('back',i('left')+'回店选购','mb-quiet'):
        move(g.shop,'去'+M.site(g.shop).name+i('right'),'mb-quiet');
      return left+(learn?btn('study',i('mark')+(v.m.stamps[current]?'复习这件工艺':'跟师傅学一遍'),'mb-primary'):
        move('civic','去公所学工艺'+i('right'),'mb-primary'));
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

    // 走出店门的居民只交谈和带路。老乔在工作时可以直接收取空箱。
    function talk(){
      const m=v.m,k=p.home||p.id,g=M.goods[p.story],place=p.home||g.shop;
      const school={
        market:['今天的奶从哪来？','刚挤下来的奶先冷却，再用冷罐车送去乳品厂。这会儿柜里还剩 '+m.stock.freshmilk+' 瓶。'],
        bakery:['面包怎么这么松软？','揉面时逐渐形成的面筋网能包住气泡。麦灯的面包里还揉进了牧场牛奶。'],
        garden:['土豆也有种子？','平常种土豆，挑的是有芽眼的种薯。花房里袋子都放在种子架上，里面可未必都是籽。'],
        works:['为什么用蜂蜡？','上次取蜜留下的蜡盖没丢。过滤后用在木板上，擦亮的纹理很好看。工房还有 '+m.stock.kit_oak+' 块。'],
        pier:['木头也能钓到鱼？','小木鱼下水摆动，模仿小鱼的姿态。带一只去东边码头试试，游戏里一个能用八次。'],
        civic:['这座城今天过得怎样？','从午夜起，市民已经用掉 '+m.day.served+' 份货，周转箱洗了 '+m.day.reused+' 只。去公所能查街区储能和来水。'],
        tourist:['你拍到了什么？','在东岸潮信码头转身看西北，沿着海堤找潮音贝雕。散步回来我喜欢买一杯桃梨蜜盏。'],
        cleaner:['这些箱子去哪儿？','回到驿站，先检查再清洗。今天已经清洗了 '+m.day.reused+' 只。你手上还有 '+m.totes+' 只，我可以一起带回去。']
      };
      const [ask,reply]=school[k],service=M.site(place),used=p.home&&M.staffed(p.home);
      const guide=k==='tourist'?'我从花堤一路拍到码头。想要买杯鲜果，我带你去南街西侧。':
        k==='cleaner'?'把箱子交给我，或带回中街东侧的蓝港驿站。每攒三只，街区就记下一点贡献。':
          service.name+'在'+districts[place]+'。'+(used?'现在有人值班。':'我不在店的时候，自助柜也能用。');
      const text=topic===0?p.hello:topic===1?reply:guide;
      const chat=(n,t)=>btn('chat:'+n,t,'',selected(n===topic));
      return '<section class="mb-scroll mb-talk"><div class="mb-chat">'+portrait(p.id)+
        '<div><small>'+p.role+' · '+p.person+'</small><p>'+text+'</p></div></div>'+
        '<div class="mb-topics">'+chat(0,'打个招呼')+chat(1,ask)+chat(2,'能给我带个路吗？')+'</div>'+
        '<div class="mb-recommend">'+cover(g.id)+'<div><small>提到的物资</small><h3>'+g.name+'</h3></div>'+
        btn('findStory',i('hand')+'翻开手记','mb-quiet')+'</div></section>';
    }
    function orders(){
      const {run,order,boxes,grounds}=M.tasks(v);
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
        parcel('courier',run.active?'送到'+dest.name:'帮阿行送箱货',run.id,run.n,
          run.id?(run.active?'已接货':'待领取')+' · 运费 3 小鱼干':clock(run.after*M.STEP)+' 后再来',
          run.id?(run.active?'送到'+districts[run.to]+'的'+dest.name+'。到柜台按 E，打开街坊委托签收。':
            '从驿站或阿行手里领箱，送往'+dest.name+'。货物由港区提供，不扣背包。'):'刚送完的周转箱还在清洗，等港区发下一单。',
          !run.id?primary('take','稍后再来',true):run.allowed?primary(run.active?'drop':'take',run.active?'交货并领运费':'接下这批货'):
            move(run.active?run.to:'pier',null,'mb-primary'))+
        parcel('neighbour',order.done?'邻居已收到':'帮街坊采购',order.id,1,'包里有 '+order.have+' · 收 '+order.pay+' 小鱼干',
          order.done?'谢谢你帮忙。'+clock((order.period+1)*16*M.STEP)+' 更新采购单。':
          '把自家的收成或存货交给辛姨，也可以送到'+buyer.name+'。这张单 '+clock((order.period+1)*16*M.STEP)+' 更新。',
          order.done?primary('order','已交付',true):order.allowed?primary('order',smallStock?'背包里还没有':'交付一份',smallStock):move(order.to,null,'mb-primary'))+
        '</div><div class="mb-services">'+
        service('box','归还外箱',boxes.n+' 只','交给驿站、公所、老乔或阿行。累计 3 只，贡献 +1。',boxes.allowed?primary('boxes','全部归还',!boxes.n):move('pier'))+
        service('leaf','回收咖啡渣',grounds.n+' 份','和落叶一起熟化，补给花房。每份贡献 +1。',grounds.allowed?primary('grounds','送一份',!grounds.n||v.m.compost>10):move('garden'))+
        '</div></div>';
    }
    function city(){
      const m=v.m;
      const tabs=[['news','供货与生活'],['build','社区共建'],['receipts','我的小票']];
      const choice='<div class="mb-filters mb-categories">'+tabs.map(([k,t])=>btn('sub:'+k,t,'',selected(k===sub))).join('')+
        '<span>'+small('star','贡献 '+m.merit)+'</span></div>';
      const stat=(icon,text,val,cap)=>'<div><span>'+i(icon,17)+'<b>'+text+'</b><small>'+val+' / '+cap+'</small></span>'+meter(val,cap)+'</div>';
      const figure=(value,t)=>'<div><b>'+value+'</b><small>'+t+'</small></div>';
      let body='';
      if(sub==='news'){
        const deliveries=m.road.concat(m.work),goods=deliveries.map((a,n)=>{
          const g=M.goods[a.id],to=M.site(g.shop);
          return '<div class="mb-shipment">'+cover(a.id)+'<span><b>'+g.name+' × '+a.n+'</b><small>'+to.name+' · '+(a.sail?'潮光号补给艇 · '+clock(a.until)+' 到货':n<m.road.length?'运输中':'制作中')+'</small></span>'+
            (p.id===to.id?small('pin','本店'):move(to.id,'带路'+i('right',15)))+'</div>';
        }).join('');
        const cups=M.fruitStatus(m);
        body='<div class="mb-supply">'+
          '<div class="mb-grid">'+stat('power','街区储能',m.pool.power,80)+stat('drop','蓄水',m.pool.water,70)+stat('box','洁净周转箱',m.boxes,M.CRATES)+'</div>'+
          '<div class="mb-stats">'+figure(m.day.produced,'今日产出')+figure(m.day.served,'市民用量')+figure(m.day.missed,'缺货需求')+
          figure(m.day.sold,'你的采购')+figure(m.day.reused,'周转箱清洗')+'</div>'+
          '</div><div class="mb-shipment">'+cover('d_fruitcup')+'<span><b>桃梨蜜盏 · '+esc(cutState(cups))+'</b>'+
          '<small>今天抵店 '+m.day.landed+' 盏，市民取走 '+m.day.eaten+' 盏。果皮还田 '+m.day.spread+' 堆。</small></span>'+
          btn('trace:d_fruitcup','看鲜切台'+i('right',15),'mb-go')+'</div>'+
          '<div class="mb-split"><div><h3>'+i('truck')+' 港口调拨</h3>'+
          (goods||'<p class="mb-plain">暂时没有在途货物。居民购物后，货少的店先补货。</p>')+
          '</div><div><h3>'+i('leaf')+' 物资储备</h3><div class="mb-stores">'+
          Object.entries(M.resources).filter(([k])=>!['water','power'].includes(k)).map(([k,[n,a]])=>stat('leaf',n,m.pool[k],a)).join('')+
          '</div></div></div><p class="mb-aside-note">市民按三餐和作息采购。生产消耗原料和储能，成品经驿站送到货架。下次结算 '+clock(M.nextAt(m))+
          '。离城后供货照常。没有实况时，按当地时段和季节推演天气。</p>';
      }else if(sub==='build'){
        body='<p class="mb-aside-note">首次学会一项手艺、交付一次委托或捐一份咖啡渣，各得 1 点贡献。每归还 3 只箱也得 1 点。到澄湾公所决定先建哪一项。</p><div class="mb-projects">'+
          Object.entries(M.projects).map(([k,[title,copy,to]])=>{
            const level=m.projects[k],need=(level+1)*3,parts=details[k];
            const action=level===2?btn('done',i('ok')+' 已完工','mb-quiet','disabled'):
              p.id==='civic'?btn('project:'+k,'建设 · '+need+' 点贡献','mb-primary',disabled(m.merit<need)):move('civic','去公所建设'+i('right',14));
            return '<div class="mb-scheme"><div class="mb-inset">'+i(parts[0],23)+'</div><div><h3>'+title+
              '<small>第 '+level+' / 2 期</small></h3><p>'+copy+'</p><small>'+M.site(to).name+' · '+districts[to]+'</small></div>'+action+'</div>';
          }).join('')+'</div>';
      }else{
        body='<div class="mb-stats">'+figure(m.life.spent,'采购支出')+figure(m.life.earned,'城内收入')+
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
        const msg=tab==='orders'?'送货和采购都要到店交付。每次完成，贡献 +1。':'每刻 15 分钟，城中时间跟随本地时钟。';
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
      if(el.isConnected)(target||el).focus({preventScroll:true});
    }

    function choose(command,keyboard){
      if(!el.isConnected||PP.isle?.dest?.()!=='metro'){close();return;}
      const [act,key]=command.split(':');
      let target=keyboard?command:'',reset=true,result;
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
          result=M.buy(v,current,qty);if(result.ok){lastBuy={id:current,at:t};qty=1;}
          reset=false;break;
        }
        case 'use':result=M.quickUse(v,current);reset=false;break;
        case 'take':case 'drop':case 'order':case 'boxes':case 'grounds':result=M.job(v,act);reset=false;break;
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
        case 'project':result=M.sponsor(v,key);reset=false;break;
        default:return;
      }
      render(target,reset);if(result)notice(result.text||result.why,result.ok);
    }
    el.addEventListener('click',event=>{
      const b=event.target.closest('button[data-bay]');
      if(!b||b.disabled||!el.contains(b))return;
      const act=b.dataset.bay;
      if(event.detail>1&&/^(use|buy|claim|order|drop|take|boxes|grounds|project|answer)(:|$)/.test(act))return;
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
        render(document.activeElement?.dataset?.bay||'');
        notice(M.pending()?'港口还在核对离开期间的到货':'港口刚完成一次调拨，已更新货架');
      }
      setTimeout(pulse,950);
    }
    setTimeout(pulse,950);return el;
  }
  PP.METRO_UI={open};
})();
