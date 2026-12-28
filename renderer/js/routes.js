// 旅行手册由一座门共用。只列实际可进入的 3D 地点，不改变 2D 宠物的栖息地。
(function(){
  const PP=window.PP;
  const groups=[
    {name:'田园生活',icon:'sprout',ids:['farm','garden','orchard','pasture','coffee']},
    {name:'山海风光',icon:'peak',ids:['forest','jungle','savanna','desert','mountain','lake','beach','sea','snow','antarctic']},
    {name:PP.METRO3D?'港镇与学院':'学院',icon:'star',ids:PP.METRO3D?['metro','academy']:['academy']}
  ];
  if(PP.BROOK)groups[0].ids.push('brook');
  const stories={
    metro:['逛市集 · 访工匠','南门下坡，朝左走能闻到烤面包的香味。沿石阶向右是鱼市和帆船，过桥到钟楼查阅港务簿。'],
    brook:['听瀑 · 户外垂钓','越过林间小径，瀑布在柳梢后分成两道。选好鱼饵，站上木栈桥，等浮漂真正沉下去再收竿。'],
    farm:['割麦 · 磨粉','搭上风的顺风车，去看麦浪。西边三片麦田收了麦，沿石径到风车下，把它磨成面粉。'],
    coffee:['摘果 · 日晒 · 脱壳','在云雾间采下熟透的红果，送上北坡的日晒床。摇下果壳，带生豆回家烘焙。品鉴屋里还有一堂拉花课。'],
    garden:['播种 · 浇水 · 收菜','在六块菜畦种下蔬果。用西侧的压水泵一起浇灌，去堆肥箱翻土，给下一茬养足地力。'],
    orchard:['摘果 · 采蜜','从桃树下走过，顺着蜂群找到花丛里的蜂箱。带些熟桃、脆梨和蜂蜜回家做甜点。'],
    pasture:['喂牛 · 梳羊毛 · 捡蛋','给奶牛添一槽新鲜牧草，等它吃好再挤奶。鸡窝在门边，绵羊的梳毛台在围栏旁。'],
    forest:['林间木屋 · 鹿与狐狸','穿过白桦和深绿的树荫，去小木屋看看烟熏的手艺。放轻脚步，留意林间的鹿。'],
    jungle:['雨林陶棚 · 虎与鹦鹉','沿着浓密的阔叶和小溪去找陶罐棚，看果蔬怎样在坛子里慢慢发酵。'],
    savanna:['金草坡 · 斑马与羚羊','到金色草海中的伞形树下歇一会，再去看看旱季里如何留住雨水。'],
    desert:['绿洲 · 陶器摊','沿沙丘的阴面走去绿洲，在陶器摊了解储存食物的办法。'],
    mountain:['高山水磨 · 牦牛','走过有风的高处，去水磨边看谷物怎样磨成细粉。留意岩坡上的小旱獭。'],
    lake:['芦苇岸 · 鱼苗场','在芦苇丛旁等野鸭游过，潜入水下，找找躲在沉木和水草间的小鱼。'],
    beach:['潮滩 · 盐田','追随海鸥的影子找一片浅滩。岸边的盐田让海水留下晶莹的盐。'],
    sea:['珊瑚 · 海龟','沿白沙间的水道慢慢游，看海龟掠过珊瑚，找找藏在礁石缝里的小鱼。'],
    snow:['冰原 · 雪地茶屋','沿亮起的航灯去茶屋取暖，看看北极狐的白毛怎样隐在雪中。'],
    antarctic:['企鹅 · 极地观测站','踩过蓝白色的海冰，在企鹅身边停留。走进观测站，看看仪器记录的风。'],
    academy:['高塔 · 节气书','走进藏书的高塔，读一读季节与播种的关系。抬头找找那只小龙。'],
  };
  const icons={
    city:'M3 21V8L11 3V21M11 10H21V21M1 21H23M6 11H8M6 15H8M14 13H17M14 17H17',
    sprout:'M12 21v-9C6 13 3 10 3 5c6 0 9 3 9 7m0 3c0-7 4-11 10-12 0 6-3 11-10 12M6 21h12',
    peak:'M2 19l8-14 5 9 3-5 5 10ZM7 11l3 2 3-2',
    star:'M10 3q1 8 8 9-7 1-8 9-1-8-8-9 7-1 8-9m9-2v6m-3-3h6m-3 13v4m-2-2h4',
    home:'M2 11l10-8 10 8M5 9v12h5v-7h4v7h5V9',
    arrow:'M3 12h18m-7-7 7 7-7 7',
    close:'M6 6l12 12M6 18 18 6',
    here:'M20 10c0 5-5 9-8 12-3-3-8-7-8-12a8 8 0 1 1 16 0m-5 0a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
    tick:'M3 12l6 6L21 5',
    compass:'M12 1v3m0 16v3M1 12h3m16 0h3M12 3a9 9 0 1 1 0 18 9 9 0 1 1 0-18m5 4-3 7-7 3 3-7 7-3Z'
  };
  const svg=k=>`<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${icons[k]}"/></svg>`;
  const groupOf=id=>groups.findIndex(g=>g.ids.includes(id));
  // 门口、手记和真正对话都读同一张手艺表，翻书不触发学习或初始化存档。
  function lesson(id){
    const first=PP.DEST.B[id]?.know,table=PP.CIV?.KNOW;
    if(!first||!table?.[first])return null;
    const learned=PP.G.save?.econ?.civ?.know||{};
    const order=[first,...Object.keys(table).filter(k=>k!==first&&table[k].where.includes(id))];
    const todo=order.filter(k=>!learned[k]);
    const key=todo[0]||first;
    return {key,skill:table[key],more:todo.slice(1),done:!todo.length,total:order.length};
  }
  function summary(id){
    if(id==='metro')return '三穗面包坊 · 港务簿 · 暮星号';
    if(id==='brook')return '听瀑栈桥 · 柳荫石 · 枫叶滩';
    const C=PP.COUNTRY, sites=C.sites(id);
    const ready=verb=>sites.filter(s=>C.action(s).verb===verb).length;
    if(id==='coffee')return ready('cpick')+' 株可采 · '+C.action(sites.find(s=>s.kind==='coffeeBed')).text;
    if(id==='garden')return ready('pick')+' 块可收 · '+ready('sow')+' 块可种';
    if(id==='orchard')return ready('fruit')+' 棵可摘 · '+ready('hive')+' 箱可采蜜';
    if(id==='farm')return ready('wheat')+' 片麦田可收 · 小麦 '+(PP.econ.E().bag.wheat||0)+' 份';
    if(id==='pasture'){
      const labels={nest:'捡蛋',feed:'添草',milk:'挤奶',fleece:'梳毛'};
      const todo=sites.map(s=>labels[C.action(s).verb]).filter(Boolean);
      return todo.length?'可'+todo.join('、'):'动物们在休息';
    }
    const local=lesson(id);
    return !local?stories[id][0]:(local.done?'已学会':'可以学习')+' · '+local.skill.name;
  }
  // 旅人先看得见手头那件没做完的事。这里只读工位，不领取、不替人决定如何用料。
  // 一次只留一条脚程，收完后回到工场与居民；直接去岛上的路始终保留。
  function farmPath(id){
    const C=PP.COUNTRY,sites=C.sites(id),jobs=new Map();
    for(const site of sites){
      const act=site.kind==='compost'?C.state(site).options.find(a=>
        !a.lack&&['spreadGrounds','mixLitter','mixGrounds'].includes(a.verb)):C.action(site);
      if(act&&act.verb!=='wait'&&!jobs.has(act.verb))jobs.set(act.verb,{site,act});
    }
    const point=(verb,title,story)=>{
      const pair=jobs.get(verb);
      return pair&&{story,title,goal:{site:pair.site},why:pair.site.nm+' · '+pair.act.text};
    };
    const cover=(title,how)=>point('layHusk',title,'把脱下的咖啡果壳'+how)||
      point('layStraw',title,'把收麦留下的干秸'+how);
    if(id==='farm')return point('bundle','去田边捆麦秸','割过的地里还有干秸。捆一束，带去牧场垫鸡窝，或铺在菜畦上保湿。')||
      point('grind','去石磨磨粉','麦子已经收好。进风车下的磨坊磨一袋粉，配上牧场的牛奶，回城堡烤面包。');
    if(id==='pasture'){
      const nest=jobs.get('nest'),laid=nest&&C.state(nest.site).bedded;
      return point('milk','去食槽边取奶','牛吃完草了。装一瓶鲜奶，带上面粉，回城堡烤面包。')||
        laid&&point('nest','去鸡窝收蛋','收蛋时换下昨天的垫草。送到菜园的堆肥箱，和落叶一起沤成黑土。')||
        point('lineNest','去鸡窝铺麦秸','鸡窝空出来了。把干麦秸铺好，下次收蛋时换下旧草，带去菜园沤肥。')||
        PP.econ.has('fieldMulch')&&point('nest','去鸡窝收蛋','先收好鸡蛋，再铺上带来的麦秸。下次换下的旧草可以送到菜园。');
    }
    if(id==='garden')return point('spreadGrounds','去堆肥箱取黑土','土已经沤好了。去堆肥箱取出黑土，撒回六块菜畦。')||
      point('mixLitter','去堆肥箱拌旧草','把鸡窝换下的垫草拌上落叶。八小时后，菜畦就有新土用了。')||
      point('mixGrounds','去堆肥箱拌咖啡渣','把冲咖啡留下的渣和落叶拌匀。八小时后，取出黑土撒回菜地。')||
      cover('去菜畦铺地','铺在浇透的土上，天晴时水分散得慢些。')||
      point('pick','去菜畦收菜','菜熟了。收好这一畦，带回家做饭。腾出的地可以换种别的。');
    if(id==='orchard')return cover('去树下护根','铺在刚采过的树下。下一茬能多收一个果子。')||
      point('press','去果棚榨汁','把一个苹果放进手压机，压一杯带着果肉的鲜汁。');
    if(id==='coffee')return point('ccollect','去收日晒干果','红果晒透了。收起干果，再到手摇机脱壳，带生豆回家烘焙。')||
      point('cturn','去翻晾红果','北坡的红果可以翻面了。让背阴的一层也晒晒太阳，能早些收豆。')||
      point('chull','去给干果脱壳','晒好的干果可以脱壳了。生豆带回家烘焙，果壳留给树苗护根。')||
      point('cdry','去北坡晒红果','把摘来的红果平铺在日晒床上。等果皮收紧，再来翻面。')||
      cover('去咖啡树下护根','围在树根旁，幼树会长得快些。')||
      point('cpick','去树下摘红果',stories.coffee[1])||point('cplant','去栽咖啡苗','空地还能种苗。新栽的咖啡树要等六小时才有第一篮红果。');
  }
  function riverside(){
    const box=PP.BROOK?.box,A=PP.ANGLING,D=PP.FISHDEX;
    if(!box||!A||!D)return null;
    const pools=A.feeding().filter(p=>p.alarm<=.56&&PP.econ.has(D.BAIT[p.bait].item));
    // 先挑没被惊动的鱼群。未见过的鱼只写水纹，潜水认过才点出鱼名。
    const a=pools.sort((x,y)=>x.alarm-y.alarm)[0];
    if(a){
      const bait=D.BAIT[a.bait].name;
      return {goal:{address:a.id},title:'带'+bait+'去'+a.spot.name,why:'到岸边按 L 抛竿',
        story:a.spot.name+'边'+(a.seen?'有'+a.target.name+'觅食':a.sign)+'。用带来的'+bait+'试试，等浮漂沉下去再收竿。'};
    }
    return {goal:{address:box.pk},title:'去听瀑亭选钓位',why:'靠近鱼饵箱看钓位',
      story:'在亭里的鱼饵箱挑一处钓位。沿着水纹找鱼，走到岸边按 L 抛竿，空钩也能钓。'};
  }
  function outing(id){
    if(id==='brook')return riverside();
    if(groupOf(id)===0){
      const next=farmPath(id);
      if(next)return next;
    }
    const f=PP.FIELDWORK,story=f?.book[id];
    if(story){
      const state=f.state(id),site=f.sites(id)[f.guide(id,state)];
      const follow=f.revisit(id,state),tea=id==='snow'&&state.done&&state.pours;
      const target=site||(tea?f.sites(id)[2]:follow?.site);
      const supply=follow?.ready?'带来的'+follow.goods+'能在这里用上。':'';
      return {story:follow?supply+follow.story:story.story,
        goal:target&&{site:target},title:target?(tea?'雪地花茶':follow?.title||story.title)+' · 去'+target.nm:'',
        why:target&&f.action(target,state)};
    }
    if(id==='metro'){
      const m=PP.G?.save?.econ?.metro;
      const stage=m?.port?.sample?.stage??0;
      const next=PP.QUARTER?.bellTrail[stage];
      const verb=['烧铃身','调彩釉','系风铃',m?.windcraft?.hung?'听自己的铃':'挂风铃'][stage];
      return next&&{story:'过水磨桥，沿坡找陶窑。做一枚自己的风铃，送到听风廊，风起时听它响。',goal:{address:next.pk},
        title:verb+' · 去'+next.nm,why:next.sign};
    }
    const field=PP.TOWNLIFE?.district(id);
    if(field)return {goal:{address:field.pk},title:'去'+field.nm+'搭把手',why:field.sign};
    return null;
  }
  // 实景只占一张主画。名册小图与 art/waymarks.svg 的三行标本顺序相同。
  const specimens='farm garden orchard pasture coffee brook forest jungle _ savanna desert mountain lake beach sea snow antarctic academy _ _ metro'.split(' ');
  function sign(id){
    const n=id==='_'?-1:specimens.indexOf(id);
    if(n<0)return '';
    return '<i class="rt-mark" aria-hidden="true" style="--pos:'+n%7/6*100+'% '+Math.floor(n/7)*50+'%"></i>';
  }
  function open({current,selected,go,choose,preview}){
    if(groupOf(current)<0)current=null;
    let pick=current||(groupOf(selected)>=0?selected:'farm'),group=groupOf(pick);
    const root=document.createElement('section');
    root.className='orb-pop map2 size-L routebook';root.setAttribute('role','dialog');
    root.setAttribute('aria-label','传送门');root.tabIndex=-1;
    const recent={};
    const $=s=>root.querySelector(s),name=id=>PP.DEST.N(id);
    const from=current?name(current):PP.JOURNEY?.where?.()||'浮岛城堡';
    root.innerHTML=`<header><b>${svg('compass')}传送门</b>
      <nav aria-label="目的地分类">${groups.map((g,i)=>`<button data-group="${i}"${g.ids.length===1?' data-dest="'+g.ids[0]+'"':''}>${svg(g.icon)}${g.name}</button>`).join('')}</nav>
      <button data-cmd="close" aria-label="关闭" aria-keyshortcuts="Escape G">${svg('close')}</button></header>
      <div class="rt-body"><article aria-live="polite" aria-atomic="true">
        <figure><img alt=""><figcaption></figcaption></figure>
        <div class="rt-copy">
          <div class="rt-name"><strong></strong><span></span></div>
          <p></p><button class="rt-hike" data-cmd="follow" hidden></button>
        </div></article>
        <div class="rt-list" role="group" aria-label="选择目的地"></div></div>
      <footer><div class="rt-from">${svg('here')}<span>出发地</span><b></b></div>
        ${current?`<button data-cmd="home">${svg('home')}回城堡</button>`:'<button data-cmd="choose" title="先走到门口，再按 E 推门">走到门前</button>'}
        <button data-cmd="sail" title="在航图中选帆翼艇，自由驾驶或跟随领航" aria-keyshortcuts="O">乘艇</button>
        <button data-cmd="go" aria-keyshortcuts="Enter E"></button></footer>`;
    const list=$('.rt-list'),art=$('article img'),goButton=$('[data-cmd=go]');
    // 单地点分类直接显示在分类键上。
    if(current&&groups[group].ids.length===1)$('nav [data-dest]')?.setAttribute('aria-current','location');
    $('.rt-from b').textContent=from;
    $('.rt-from').title='出发地 · '+from;
    let stoplet=null,quarter='shop';
    function waterfront(k=quarter){
      quarter=k;
      const Q=PP.QUARTER;
      const market=PP.METRO3D.sites;
      const intro=['蔬果与鲜奶','面包和点心','种子与花苗','家居与手作','当日到港物资','港务簿和委托'];
      const kinds={shop:'商街',work:'工坊',home:'街坊'};
      const yards=[...Q.bellTrail,...(PP.TOWNLIFE?.quays||[])];
      const spots=k==='shop'?market:k==='work'?yards:Q.neighbors;
      const short=['捏出铃身','调一层釉','编好铃索','迎海风挂铃'];
      const body=spots.map((p,j)=>{
        const hint=k==='shop'?intro[j]:k==='work'&&short[j]?short[j]:p.sign;
        const head=p.inscription||p.sign;
        const note=p.lane?' · '+p.lane:'';
        return `<button class="rt-stop" data-stop="${p.pk}" aria-label="去${p.nm}" title="${head}${note}"><em>${String(j+1).padStart(2,'0')}</em><span><b>${p.nm}</b><small>${hint}</small></span>${svg('arrow')}</button>`;
      }).join('');
      if(!$('.rt-shelves'))list.insertAdjacentHTML('beforeend','<div class="rt-shelves" role="group" aria-label="按街区找门牌">'+
        Object.keys(kinds).map(h=>'<button data-quarter="'+h+'">'+kinds[h]+'</button>').join('')+'</div><div class="rt-wharf"></div>');
      list.querySelectorAll('[data-quarter]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.quarter===k)));
      $('.rt-wharf').innerHTML=body;
      list.scrollTop=0;
    }
    function mark(id,focus=false){
      const changed=root.dataset.place!==id,ids=groups[group].ids;
      pick=id;recent[group]=id;root.dataset.place=id;
      list.querySelectorAll('[data-dest]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.dest===pick)));
      // 学院和港口同页，只有看港口时才摆出街区。切回学院后不留可误触的门牌。
      if(id==='metro'){if(!$('.rt-shelves'))waterfront();}
      else for(const el of list.querySelectorAll('.rt-shelves,.rt-wharf'))el.remove();
      if(changed){
        art.src='art/routes/'+id+'.webp';art.alt=name(id)+'实景';
        $('figcaption').textContent=current===id?'正在这里':id==='metro'?PP.VELLORA.port:
          String(ids.indexOf(id)+1).padStart(2,'0')+' / '+String(ids.length).padStart(2,'0');
      }
      stoplet=outing(id);
      $('article strong').textContent=name(id);$('article p').textContent=stoplet?.story||stories[id][1];
      const hike=$('.rt-hike');
      hike.hidden=!stoplet?.goal;
      if(!hike.hidden){
        hike.innerHTML=stoplet.title+svg('arrow');
        hike.title=stoplet.why||'';hike.setAttribute('aria-label',stoplet.title+(current===id?'':'，前往'+name(id)));
      }
      const label=summary(id);
      $('.rt-name span').textContent=label;$('.rt-name span').title=label;
      root.classList.toggle('rt-here',current===id);
      goButton.disabled=current===id;
      goButton.innerHTML=current===id?'所在地点':'直接前往 '+svg('arrow');
      goButton.title=current===id?'你正在'+name(id):'前往'+name(id);
      const b=list.querySelector('[aria-pressed=true]');
      if(b){
        if(focus)b.focus({preventScroll:true});
        if(focus||root.isConnected)b.scrollIntoView({block:'nearest'});
      }
      if(changed&&pick!==current)preview(pick);
    }
    function paint(i,focus=false){
      const ids=groups[i].ids;
      group=i;root.dataset.section=String(i);
      root.querySelectorAll('nav button').forEach((b,k)=>b.setAttribute('aria-pressed',String(k===group)));
      list.innerHTML=ids.length===1?'':ids.map(id=>`<button data-dest="${id}" title="${name(id)} · ${stories[id][0]}"${current===id?' aria-current="location"':''}>
        ${sign(id)}<span><b>${name(id)}</b><small>${stories[id][0]}</small></span>
        <i class="rt-tick">${svg(current===id?'here':'tick')}</i></button>`).join('');
      list.scrollTop=0;
      mark(recent[i]||ids[0],focus);
    }
    recent[group]=pick;
    function finish(doit){PP.hud.close();if(doit)doit();}
    root.addEventListener('click',e=>{
      const b=e.target.closest('button');if(!b||b.disabled)return;
      if(b.dataset.group!=null){paint(+b.dataset.group);return;}
      if(b.dataset.dest){mark(b.dataset.dest);return;}
      if(b.dataset.quarter){waterfront(b.dataset.quarter);return;}
      if(b.dataset.stop){finish(()=>go('metro',{address:Number(b.dataset.stop)}));return;}
      switch(b.dataset.cmd){
        case 'follow':if(stoplet?.goal)finish(()=>go(pick,stoplet.goal));break;
        case 'sail':finish(()=>PP.isle.skyChart(pick));break;
        case 'go':finish(()=>go(pick));break;
        case 'home':finish(()=>go(null));break;
        case 'choose':finish(()=>choose(pick));break;
        case 'close':finish();break;
      }
    });
    root.addEventListener('keydown',e=>{
      e.stopPropagation();
      const ids=groups[group].ids,index=ids.indexOf(pick);
      if(e.code==='KeyO'){e.preventDefault();e.stopPropagation();if(!e.repeat)finish(()=>PP.isle.skyChart(pick));return;}
      if(e.key==='Escape'||e.code==='KeyG'){e.preventDefault();finish();return;}
      if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();paint((group+(e.key==='ArrowRight'?1:groups.length-1))%groups.length,true);return;}
      if((e.key==='ArrowDown'||e.key==='ArrowUp')&&pick==='metro'&&e.target.closest('[data-stop],[data-quarter]')){
        const options=[...list.querySelectorAll('[data-stop]')],at=options.indexOf(e.target);
        e.preventDefault();
        const dest=options[e.key==='ArrowDown'?(at+1)%options.length:at<1?options.length-1:at-1];
        if(dest){dest.focus({preventScroll:true});dest.scrollIntoView({block:'nearest'});}
        return;
      }
      if(e.key==='Home'||e.key==='End'){
        e.preventDefault();
        const last=e.key==='End';
        if(pick!=='metro'||!e.target.closest('[data-stop],[data-quarter]'))mark(last?ids.at(-1):ids[0],true);
        else{
          const stops=list.querySelectorAll('[data-stop]');
          const next=stops[last?stops.length-1:0];
          if(next){next.focus({preventScroll:true});next.scrollIntoView({block:'nearest'});}
        }
        return;
      }
      if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();mark(ids[(index+(e.key==='ArrowDown'?1:ids.length-1))%ids.length],true);return;}
      if(e.key==='Tab'){
        const buttons=[...root.querySelectorAll('button:enabled:not([hidden])')].filter(b=>b.getClientRects().length),
          i=buttons.indexOf(document.activeElement);
        e.preventDefault();
        const dest=buttons[i===-1?e.shiftKey?buttons.length-1:0:(i+(e.shiftKey?buttons.length-1:1))%buttons.length];
        if(dest){dest.focus({preventScroll:true});dest.scrollIntoView({block:'nearest'});}
        return;
      }
      // 单地点分类的按钮也有 data-dest，未选中时回车只应换类别。
      if(e.target.closest('[data-group]')&&(e.key==='Enter'||e.code==='KeyE')){
        e.preventDefault();if(!e.repeat)e.target.closest('[data-group]').click();return;
      }
      if((e.key==='Enter'&&(e.target===root||e.target.closest('[data-dest]')))||e.code==='KeyE'){
        const target=e.target.closest('[data-stop],[data-quarter],[data-cmd]');
        if(target){if(e.code==='KeyE'&&!e.repeat){e.preventDefault();target.click();}return;}
        e.preventDefault();if(!e.repeat)goButton.click();
      }
    });
    paint(group);
    PP.hud.pop(root,null);root.focus({preventScroll:true});
    list.querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest'});
    return root;
  }
  PP.ROUTES={groups,groupOf,open,stories,summary,lesson,outing};
})();
