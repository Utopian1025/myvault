// 旅行手册由一座门共用。只列实际可进入的 3D 地点，不改变 2D 宠物的栖息地。
(function(){
  const PP=window.PP;
  const groups=[
    {name:'田园生活',icon:'sprout',ids:['farm','garden','orchard','pasture','coffee']},
    {name:'山海风光',icon:'peak',ids:['forest','jungle','meadow','savanna','desert','mountain','lake','beach','sea','snow','antarctic']},
    {name:'奇境探索',icon:'star',ids:['academy','cave','undergrove']}
  ];
  if(PP.BROOK)groups[0].ids.push('brook');
  if(PP.METRO3D)groups.push({name:'城市漫游',icon:'city',ids:['metro']});
  const stories={
    metro:['街市 · 生产 · 物流','从海边的街市买一篮食材，追溯原料如何变成手里的东西。沿街走到澄湾公所接份委托，看这座港城怎样度过一天。'],
    brook:['听瀑 · 户外垂钓','越过林间小径，瀑布在柳梢后分成两道。选好鱼饵，站上木栈桥，等浮漂真正沉下去再收竿。'],
    farm:['割麦 · 磨粉','搭上风的顺风车，去看麦浪。西边三片麦田收了麦，沿石径到风车下，把它磨成面粉。'],
    coffee:['摘果 · 日晒 · 脱壳','在云雾间采下熟透的红果，送上北坡的日晒床。摇下果壳，带生豆回家烘焙。品鉴屋里还有一堂拉花课。'],
    garden:['播种 · 浇水 · 收菜','在六块菜畦种下蔬果。用西侧的压水泵一起浇灌，去堆肥箱翻土，给下一茬养足地力。'],
    orchard:['摘果 · 采蜜','从桃树下走过，顺着蜂群找到花丛里的蜂箱。带些熟桃、脆梨和蜂蜜回家做甜点。'],
    pasture:['喂牛 · 梳羊毛 · 捡蛋','给奶牛添一槽新鲜牧草，等它吃好再挤奶。鸡窝在门边，绵羊的梳毛台在围栏旁。'],
    forest:['林间木屋 · 鹿与狐狸','穿过白桦和深绿的树荫，去小木屋看看烟熏的手艺。放轻脚步，留意林间的鹿。'],
    jungle:['雨林陶棚 · 虎与鹦鹉','沿着浓密的阔叶和小溪去找陶罐棚，看果蔬怎样在坛子里慢慢发酵。'],
    meadow:['花草坡 · 轮作田','循着野花和蝴蝶，观察兔子和幼鹿，在田埂边学会轮作。'],
    savanna:['金草坡 · 斑马与羚羊','到金色草海中的伞形树下歇一会，再去看看旱季里如何留住雨水。'],
    desert:['绿洲 · 陶器摊','沿沙丘的阴面走去绿洲，在陶器摊了解储存食物的办法。'],
    mountain:['高山水磨 · 牦牛','走过有风的高处，去水磨边看谷物怎样磨成细粉。留意岩坡上的小旱獭。'],
    lake:['芦苇岸 · 鱼苗场','在芦苇丛旁等野鸭游过，潜入水下，找找躲在沉木和水草间的小鱼。'],
    beach:['潮滩 · 盐田','追随海鸥的影子找一片浅滩。岸边的盐田让海水留下晶莹的盐。'],
    sea:['珊瑚 · 海龟','沿白沙间的水道慢慢游，看海龟掠过珊瑚，找找藏在礁石缝里的小鱼。'],
    snow:['冰原 · 雪地茶屋','沿亮起的航灯去茶屋取暖，看看北极狐的白毛怎样隐在雪中。'],
    antarctic:['企鹅 · 极地观测站','踩过蓝白色的海冰，在企鹅身边停留。走进观测站，看看仪器记录的风。'],
    academy:['高塔 · 节气书','走进藏书的高塔，读一读季节与播种的关系。抬头找找那只小龙。'],
    cave:['石拱 · 旧陶窑','沿灯光找寻岩壁下的陶窑，在巨大的天然石拱下听自己的脚步。'],
    undergrove:['发光菌林 · 段木','在夜光菌和飞萤的微光下寻找倒木，学会在旧树干上培育蘑菇。']
  };
  const icons={
    city:'M3 21V8L11 3V21M11 10H21V21M1 21H23M6 11H8M6 15H8M14 13H17M14 17H17',
    sprout:'M12 21v-9C6 13 3 10 3 5c6 0 9 3 9 7m0 3c0-7 4-11 10-12 0 6-3 11-10 12M6 21h12',
    peak:'M2 19l8-14 5 9 3-5 5 10ZM7 11l3 2 3-2',
    star:'M10 3q1 8 8 9-7 1-8 9-1-8-8-9 7-1 8-9m9-2v6m-3-3h6m-3 13v4m-2-2h4',
    home:'M2 11l10-8 10 8M5 9v12h5v-7h4v7h5V9',
    arrow:'M3 12h18m-7-7 7 7-7 7',
    close:'M6 6l12 12M6 18 18 6',
    shuffle:'M2 6h3c6 0 7 12 13 12h3m-3-3 3 3-3 3M2 18h3c2 0 3-1 5-4m4-6 3-2h4m-3-3 3 3-3 3',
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
    if(id==='metro')return '六处商铺与公共设施 · 滨海栈桥';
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
  function open({current,selected,go,choose,preview}){
    let pick=current||selected||'farm',group=groupOf(pick);
    if(group<0){group=0;pick='farm';}
    const root=document.createElement('section');
    root.className='orb-pop map2 size-L routebook';root.setAttribute('role','dialog');
    root.setAttribute('aria-label','传送门');root.tabIndex=-1;
    root.innerHTML=`<header><b>${svg('compass')}传送门</b>
      <nav aria-label="目的地分类">${groups.map((g,i)=>`<button data-group="${i}">${svg(g.icon)}${g.name}</button>`).join('')}</nav>
      <button data-cmd="close" aria-label="关闭">${svg('close')}</button></header>
      <div class="rt-body"><article aria-live="polite"><figure><img alt=""><figcaption></figcaption></figure>
      <div class="rt-copy"><strong></strong><p></p><span></span></div></article>
      <div class="rt-list" aria-label="选择目的地"></div></div>
      <footer><button data-cmd="rand" title="在这类地点里抽选一个，预览后再出发">${svg('shuffle')}随机看看</button>
      <span></span>${current?`<button data-cmd="home">${svg('home')}回城堡</button>`:'<button data-cmd="choose" title="设为门的去向，走到门口后按 E 推门">走到门前</button>'}
      <button data-cmd="go">直接前往 ${svg('arrow')}</button></footer>`;
    const $=s=>root.querySelector(s), list=$('.rt-list'), name=id=>PP.DEST.N(id);
    const card=id=>'art/routes/'+id+'.webp';
    function mark(id,focus=false){
      pick=id;
      list.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.dest===pick)));
      $('article img').src=card(id);$('article img').alt=name(id)+'实景';
      $('figcaption').textContent=current===id?'正在这里':groups[group].name+'  /  '+String(groups[group].ids.indexOf(id)+1).padStart(2,'0');
      $('article strong').textContent=name(id);$('article p').textContent=stories[id][1];
      $('article span').innerHTML=svg(groups[group].icon)+summary(id);
      $('footer [data-cmd=rand]').disabled=!groups[group].ids.some(k=>k!==id&&k!==current);
      $('footer [data-cmd=go]').disabled=current===id;
      $('footer [data-cmd=go]').innerHTML=(current===id?'所在地点':'直接前往 '+svg('arrow'));
      const b=list.querySelector('[aria-pressed=true]');
      if(focus && b){b.focus({preventScroll:true});b.scrollIntoView({block:'nearest'});}
      if(pick!==current)preview(pick);
    }
    function paint(i,focus=false){
      const ids=groups[i].ids;
      group=i;root.dataset.section=String(i);
      root.querySelectorAll('nav button').forEach((b,k)=>b.setAttribute('aria-pressed',String(k===group)));
      list.innerHTML=ids.map(id=>`<button data-dest="${id}" title="${name(id)} · ${stories[id][0]}">
      <img alt="" src="${card(id)}"><span><b>${name(id)}</b><small>${stories[id][0]}</small></span><i>${svg('tick')}</i></button>`).join('');
      if(ids[0]==='metro'){
        const intro=['蔬果与鲜奶','面包和点心','种子与花苗','家居与手作','当日到港物资','城市服务与委托'];
        list.insertAdjacentHTML('beforeend','<div class="rt-stop-title">选一站，步行到门内</div>'+PP.METRO3D.sites.map((p,i)=>
          `<button class="rt-stop" data-stop="${p.pk}" aria-label="去${p.nm}"><em>0${i+1}</em><span><b>${p.nm}</b><small>${intro[i]}</small></span>${svg('arrow')}</button>`).join(''));
      }
      list.scrollTop=0;
      mark(ids.includes(pick)?pick:ids[0],focus);
    }
    function finish(doit){PP.hud.close();if(doit)doit();}
    root.addEventListener('click',e=>{
      const b=e.target.closest('button');if(!b||b.disabled)return;
      if(b.dataset.group!=null){paint(+b.dataset.group);return;}
      if(b.dataset.dest){mark(b.dataset.dest);return;}
      if(b.dataset.stop){finish(()=>go('metro',{address:Number(b.dataset.stop)}));return;}
      switch(b.dataset.cmd){
        case 'rand':{const choices=groups[group].ids.filter(k=>k!==pick&&k!==current);
          if(!choices.length)return;
          mark(choices[Math.floor(Math.random()*choices.length)],true);break;}
        case 'go':finish(()=>go(pick));break;
        case 'home':finish(()=>go(null));break;
        case 'choose':finish(()=>choose(pick));break;
        case 'close':finish();break;
      }
    });
    root.addEventListener('keydown',e=>{
      e.stopPropagation();
      const ids=groups[group].ids,index=ids.indexOf(pick);
      if(e.key==='Escape'||e.code==='KeyG'){e.preventDefault();finish();return;}
      if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();paint((group+(e.key==='ArrowRight'?1:groups.length-1))%groups.length,true);return;}
      if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();mark(ids[(index+(e.key==='ArrowDown'?1:ids.length-1))%ids.length],true);return;}
      if(e.key==='Tab'){
        const buttons=[...root.querySelectorAll('button:not(:disabled)')],i=buttons.indexOf(document.activeElement);
        e.preventDefault();buttons[(i+(e.shiftKey?buttons.length-1:1))%buttons.length].focus();return;
      }
      if((e.key==='Enter'&&(e.target===root||e.target.closest('[data-dest]')))||e.code==='KeyE'){
        if(e.target.closest('[data-stop]')){if(e.code==='KeyE'&&!e.repeat)e.target.closest('[data-stop]').click();return;}
        e.preventDefault();if(!e.repeat)$('footer [data-cmd=go]').click();
      }
    });
    paint(group);
    PP.hud.pop(root,null);root.focus({preventScroll:true});
    list.querySelector('[aria-pressed=true]')?.scrollIntoView({block:'nearest'});
    return root;
  }
  PP.ROUTES={groups,groupOf,open,stories,summary,lesson};
})();
