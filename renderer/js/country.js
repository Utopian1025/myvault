// 田园的物产使用真实时间。重进传送门、图鉴预览、切换存档都不推进收获。
// 旧六块田、轮作地力、温室和背包仍是原来的对象。这里只补充果树和畜牧记录。
(function(){
  const PP=window.PP, EC=PP.econ, HOUR=3600000;
  const F=['apple','pear','peach'], yields=['苹果','脆梨','水蜜桃'];
  Object.assign(EC.ITEMS,{
    pear:{kind:'crop',name:'脆梨',icon:'apple',sell:4,hunger:15,thirst:24,desc:'花蜜果园的脆梨，秋日最甜'},
    peach:{kind:'crop',name:'水蜜桃',icon:'apple',sell:5,hunger:17,thirst:20,desc:'捧在手里的夏天气息，可以做桃梨蜜盏'},
    breadflour:{kind:'material',name:'小麦粉',icon:'seed',sell:6,desc:'风车磨坊磨出的细粉，加牛奶能做面包'},
    applejuice:{kind:'snack',name:'鲜榨苹果汁',icon:'drop',sell:4,thirst:42,desc:'把苹果放进果棚里的手压机，接一杯带有果肉的鲜汁'},
    freshmilk:{kind:'snack',name:'牧场牛奶',icon:'drop',sell:5,hunger:18,thirst:23,desc:'向阳牧场的鲜奶，和麦粉一起送进厨房'},
    combedwool:{kind:'material',name:'梳好的羊毛',icon:'cloud',sell:7,desc:'在工作间用两束羊毛织毛线帽'},
    fieldMulch:{kind:'material',name:'干麦秸',icon:'hay',desc:'收麦后捆起的干秸。可以垫鸡窝、给菜地保墒，或铺在果树下护根'},
    coffeeHusk:{kind:'material',name:'咖啡干果壳',icon:'seed',desc:'日晒干果脱下的外壳。给咖啡树、果树护根，或铺在浇透的菜地上保墒'}
  });
  // 鸟巢和蜂箱曾按本地日结算。跨版本当日已领过的份额不可重复获得。
  const worldNow=()=>Math.max(Date.now(),EC.E()?.eco?.last||0);
  const today=()=>new Date(worldNow()).toDateString();
  const season=()=>PP.season?.() || 'summer';
  const prime=(i,se=season())=>(i===2?'summer':'autumn')===se;
  const fmt=(ms)=>{const m=Math.max(1,Math.ceil(ms/60000));return m>=60?Math.floor(m/60)+' 小时'+(m%60?' '+m%60+' 分':''):ms<60000?Math.max(1,Math.ceil(ms/1000))+' 秒':m+' 分钟';};
  const sites=id=>PP.COUNTRY3D?.sites(id)||[];
  const byPk=(id,pk)=>sites(id).find(s=>s.pk===pk);
  // 先用果壳，把能垫鸡窝的干秸留下。操作开始和结束都核实，避免途中换料。
  const cover=()=>EC.has('coffeeHusk')?'coffeeHusk':EC.has('fieldMulch')?'fieldMulch':null;
  const coverVerb=mat=>mat==='coffeeHusk'?'layHusk':'layStraw';
  function coverJob(tip){
    const mat=cover();
    return mat&&{verb:coverVerb(mat),text:'铺'+(mat==='coffeeHusk'?'干果壳':'麦秸')+' · '+tip,tool:'use',ms:1440};
  }
  function takeCover(verb){
    const mat=cover();
    if(!mat||coverVerb(mat)!==verb||EC.give(mat,-1)===false)return null;
    return mat;
  }
  function fruitCount(i,se){
    if(!prime(i,se))return 1;
    return PP.CIV?.has('grafting')?3:2;
  }
  function period(site,se){
    if(site.kind==='fruit')return HOUR*(prime(site.i,se)?4:8);
    const wheat=PP.LIFE?.PL.wheat;
    return HOUR*2*(wheat?.sea?(wheat.sea.includes(se) ? .85 : 1.25):(PP.cropSpeed?.('wheat')||1));
  }
  // 仍保留每棵果树、每块麦田上次采收的时间。新季节只改变之后一段的速度。
  function advance(from,to,se){
    const life=EC.E().country;
    if(!life||to<=from)return;
    for(const place of ['orchard','farm'])for(const site of sites(place)){
      const {kind,pk}=site, since=life[pk];
      if((kind!=='fruit'&&kind!=='wheat')||!Number.isFinite(since)||since>=to)continue;
      const cycles=life.cycles||={};
      if(cycles[pk]?.since!==since)cycles[pk]={since,through:since,g:0};
      const c=cycles[pk];
      if(c.g>=1||c.through>=to)continue;
      c.g+=(to-c.through)/period(site,se);
      c.through=to;
      if(c.g>=1-1e-12){
        c.g=1;c.ripeSeason=se;
        if(kind==='fruit')c.count=fruitCount(site.i,se);
      }
    }
  }
  function state(site) {
    const e=EC.E(), {kind,i,pk}=site;
    if (!e) return null;
    if (kind.startsWith('coffee'))return PP.COFFEE.field(site);
    if (kind==='plot') {
      const info=EC.plotInfo(i);
      if(!info)return null;
      return {...info,wet:info.wet??((e.farm[i].water||0)>0),water:info.water??e.farm[i].water??0,cover:e.farm[i].cover};
    }
    const life=e.country||{}, day=today(), now=worldNow(), last=life[pk];
    const claimed=d=>d===day||typeof d==='string'&&Date.parse(d)>Date.parse(day);
    const cycle=(crop,duration)=>{
      const c=life.cycles?.[pk], known=c&&c.since===last;
      const elapsed=Math.max(0,now-(known?c.through:last));
      const k=last?Math.min(1,(known?c.g:0)+elapsed/duration):1;
      return {crop,left:Math.round((1-k)*duration),k,stage:k>=1?3:k>=.54?2:k>=.13?1:0,
        ripeSeason:known?c.ripeSeason:undefined,count:known?c.count:undefined};
    };
    if(kind==='pump'){
      const fields=sites('garden').filter(s=>s.kind==='plot').map(s=>({i:s.i,p:state(s)}))
        .filter(({p})=>p&&p.stage<3&&p.water<3&&p.canWater!==false)
        .sort((a,b)=>(a.p.moisture??a.p.water)-(b.p.moisture??b.p.water)||a.i-b.i);
      const cost=PP.CIV.waterCost(), amount=Math.min(fields.length,Math.floor(PP.CIV.st().water/cost));
      return {stage:amount?1:0,amount,cost:amount*cost,fields};
    }
    if(kind==='compost'){
      const options=soilJobs();
      // 湿草与咖啡渣在同一个槽里熟化。画面按攒够的时间分段，时间倒退不能催熟。
      const batch=life.brewCompost;
      const left=batch?Math.max(0,batch.ready-now):0;
      const heap=!batch?'leaves':!left?'earth':left<=4*HOUR?'humus':batch.source==='straw'?'straw':'grounds';
      return {stage:options.some(a=>!a.lack)?1:0,options,heap};
    }
    if(kind==='fruit'||kind==='wheat'){
      const p=cycle(kind==='fruit'?F[i]:'wheat',period(site,season()));
      if(kind==='wheat')p.stubble=p.stage!==3&&!!last&&life.cut?.[pk]===last;
      if(kind==='fruit'&&last&&life.cover?.[pk]?.since===last){
        p.cover=life.cover[pk].mat;
        if(p.stage===3)p.count=(p.count??fruitCount(i,p.ripeSeason))+1;
      }
      return p;
    }
    if(kind==='fleece')return cycle('combedwool',24*HOUR);
    if(kind==='press')return {stage:EC.has('apple')?3:0,crop:'applejuice'};
    if(kind==='mill')return {stage:EC.has('wheat')?3:0,crop:'breadflour'};
    if(kind==='trough'){
      const left=Math.max(0,(life.fed||0)+12500-now), fed=life.feedDay===day;
      return {stage:claimed(last)?0:fed?(left>0?2:3):1,crop:'freshmilk',left,fed};
    }
    const egg=kind==='nest', legacy=egg?claimed(e.fort?.egg):claimed(e.isleDay?.d) && !!e.isleDay?.honey && !life.hivesSplit;
    const dawn=egg && new Date(now).getHours()<6;
    return {stage:legacy||claimed(last)||dawn?0:3,dawn,crop:egg?'henegg':'honeyjar',
      bedded:egg&&!!life.bedding,canBed:egg&&!life.bedding&&last===day&&!dawn};
  }
  // 咖啡渣与落叶先在小格里熟化。时间存在当前档，防止重进菜园跳过等待。
  function coffeeCompost(){
    const st=EC.E().country,t=st?.brewCompost,now=worldNow();
    if(t){
      const left=Math.max(0,t.ready-now);
      return {verb:'spreadGrounds',text:'撒熟成的黑土',tool:'use',ms:1650,
        lack:left?'熟化中 · 剩 '+fmt(left):'',note:'给六块地补充 8% 地力',
        run:()=>{
          if(!st.brewCompost||st.brewCompost.ready>worldNow())return;
          delete st.brewCompost;
          const soil=PP.CIV.st().soil;
          for(let i=0;i<6;i++)soil[i]=Math.min(1.15,PP.CIV.soil(i)+.08);
          return '黑土混进菜地啦 · 每块地力恢复 8%，上限 115%';
        }};
    }
    // 熟化槽只有一个。先处理当天换下的垫草，咖啡渣可以继续留在材料袋里。
    if(st?.litter>0)return {verb:'mixLitter',text:'旧垫草拌落叶',tool:'use',ms:1850,
      lack:'',note:'有 '+st.litter+' 份旧垫草 · 8 小时熟化',
      run:()=>{
        if(st.brewCompost||!(st.litter>0))return;
        st.litter--;st.brewCompost={ready:worldNow()+8*HOUR,source:'straw'};
        return '旧垫草已经和落叶混好，8 小时后来取黑土';
      }};
    return {verb:'mixGrounds',text:'咖啡渣拌落叶',tool:'use',ms:1850,
      lack:EC.has('coffeeGrounds')?'':'去咖啡角做一杯，带回 1 份渣',note:'用 1 份渣，8 小时后施用',
      run:()=>{
        const life=EC.E().country||={};
        if(life.brewCompost||!EC.has('coffeeGrounds'))return;
        EC.give('coffeeGrounds',-1);life.brewCompost={ready:worldNow()+8*HOUR,source:'grounds'};
        return '拌好咖啡渣和落叶了，8 小时后来取黑土';
      }};
  }
  // 使用老档的生物数量、技能、上次翻找时间和地力。
  function soilJobs(){
    const c=PP.CRAFT, recipe=c.RECIPES.find(r=>r.id==='compost'), worm=c.FIND.find(r=>r.id==='f_worm');
    return [
      {verb:'compost',text:'翻堆肥养地',tool:'use',ms:recipe.t*1000,
        lack:!PP.CIV.has('compost')?'先去风车磨坊学堆肥':c.lack(recipe)[0]||'',
        note:'给六块地补充养分',run:()=>c.make(recipe)},
      coffeeCompost(),
      {verb:'worm',text:'找蚯蚓',tool:'use',ms:worm.t*1000,lack:c.findLack(worm)[0]||'',
        // CRAFT.findDo 在结束时按种群和 0.7～1.2 倍丰度结算。保底有收获时才预演落篓。
        showWorm:Math.round(worm.max*(EC.E()?.eco?.pop?.worm??.5)*.7)>0,
        note:'带回池边作鱼饵',run:()=>c.findDo(worm)}
    ];
  }
  function action(s,choice){
    const p=state(s), busy=(text)=>({verb:'wait',text});
    const task=(verb,text,tool='harvest',ms=1000)=>({verb,text,tool,ms});
    const {i,kind}=s;
    if(kind.startsWith('coffee'))return PP.COFFEE.fieldAction(s,p);
    if(kind==='plot'){
      if(!p)return task('sow','播种','sow',1440);
      const nm=EC.ITEMS[EC.CROPS[p.crop].item].name;
      if(p.stage===3)return task('pick','收获'+nm,'harvest',p.crop==='sunflower'?2630:2390);
      if(p.canWater===false||p.water>=3){
        if(!p.cover&&cover())return coverJob('减缓土壤失水');
        return busy(nm+(p.cover?' · 畦面已覆盖，还需 ':p.rainWater>0?' · 雨水已润透田垄，还需 ':' · 已浇透，还需 ')+fmt(p.left));
      }
      return task('water','浇水 '+p.water+'/3 · '+nm+'还需 '+fmt(p.left),'water',1100);
    }
    if(kind==='pump'){
      if(!p.fields.length)return busy('暂时没有需要浇水的作物');
      return p.amount?task('pump','灌溉 '+p.amount+' 块地 · 用水 '+p.cost+' 升','use',2150):busy('水窖见底，等下一场雨吧');
    }
    if(kind==='compost'){
      const job=p.options.find(a=>a.verb===choice);
      if(!choice)return task('soil','翻堆肥 · '+p.options[1].text+' · 找蚯蚓','use');
      return job&&!job.lack?job:busy(job?.lack||'稍后再来');
    }
    if(kind==='press')return p.stage?task('press','榨一杯汁 · 苹果 1 个','use',2140):busy('去棚外的苹果树下摘一个苹果');
    if(kind==='mill')return p.stage?task('grind','磨粉 · 小麦 1 份','use',2360):busy('先到西侧麦田割麦');
    if(kind==='trough'){
      if(p.stage===0)return busy('今天的鲜奶已装瓶');
      if(p.stage===1)return task('feed','添上新鲜牧草，唤奶牛过来','use',2380);
      return p.stage===2?busy('奶牛正在进食 · '+fmt(p.left)):task('milk','舀鲜奶装瓶','use',2670);
    }
    if(p.stage!==3){
      if(kind==='nest'){
        if(p.canBed&&EC.has('fieldMulch'))return task('lineNest','给鸡窝换垫草 · 干麦秸 1 捆','use',1480);
        return busy(p.bedded?'垫草已铺好 · 早晨 6 点后收蛋时换下':p.dawn?'早晨 6 点后再来':'今天已收蛋 · 割麦后可来垫窝');
      }
      if(p.stubble)return task('bundle','捆起干麦秸 · 垫窝或护根','harvest',2270);
      if(kind==='fruit'){
        if(p.stage<2&&!p.cover&&cover())return coverJob('护住树根，下次多收 1 个果');
        return busy((p.cover?'根部已护好，下次多收 1 个 · ':'')+(season()==='winter'?'冬藏分拣':'结果')+'还需 '+fmt(p.left));
      }
      if(kind==='hive')return busy(season()==='winter'?'今天的冬藏蜜已取过，明天再来':'蜜蜂正在酿蜜，明天再来');
      return busy((kind==='wheat'?(season()==='winter'?'备麦':'再熟'):'再梳毛')+'还需 '+fmt(p.left));
    }
    const names={fruit:(season()==='winter'?'取冬藏':'采摘')+yields[i]+(p.cover?' · 护根多收 1 个':''),hive:season()==='winter'?'取一罐冬藏蜜':'收一罐蜂蜜',fleece:'梳下换季浮毛',nest:p.bedded?'收蛋并换下旧垫草':'捡鸡蛋',wheat:season()==='winter'?'取冬藏麦捆':'收麦并留种'};
    // 高枝需要展开竹杆，窝里有两枚蛋。逐次取下、落稳再收手。
    const span=kind==='fruit'?3120:kind==='fleece'?2780:kind==='hive'?2530:kind==='nest'?3910:kind==='wheat'?2330:1000;
    return task(kind,names[kind],'harvest',span);
  }
  // 结束动作时重新检查存档、当前物产和数量。多次触发同一按键无法重复领取。
  function perform(id,site,verb,seed){
    if(PP.worldTime?.flush)PP.worldTime.flush();
    else PP.ECO?.advance?.(Date.now(),true);
    if(!site||PP.isle.dest()!==id||byPk(id,site.pk)!==site||action(site,verb).verb!==verb||verb==='wait')return false;
    if(id==='coffee')return PP.COFFEE.tend(site,verb);
    const e=EC.E(), {i,pk}=site, now=worldNow(), life=verb==='sow'?null:(e.country||={}), day=today();
    const toast=t=>PP.ui.toast(t,2.4);
    let produce,affected=1;
    const award=(item,count,text)=>{produce=item;EC.give(item,count);toast(text||EC.ITEMS[item].name+' × '+count+' 已放进背包');};
    switch(verb){
      case 'sow':{
        const offered=seed&&typeof seed==='object',key=offered?seed.id:seed,it=EC.ITEMS[key];
        if(!it || it.kind!=='seed'|| !EC.CROPS[it.crop] || e.farm[i])return false;
        if(offered&&!seed.own&&EC.has(key)){toast('背包里已有种子，请重新选种');return false;}
        if(EC.has(key)||seed.own){
          // 选的是自留种，途中背包变化也不能改成收费。
          if(!EC.plant(i,key)){toast('自留种已用完，请重新选种');return false;}
          toast('种下了'+EC.ITEMS[it.crop].name+' · 再次对准田垄可以浇水');
        }else{
          const q=offered?seed:PP.METRO?.quickQuote('garden',key);
          if(q?.channel!=='garden')return false;
          const result=PP.METRO.quickBuy(q,i);
          if(!result.ok){toast(result.why);return false;}
          toast('种下了'+EC.ITEMS[it.crop].name+' · 买种花了 '+result.total+' 小鱼干');
        }
        break;
      }
      case 'pump':{
        const p=state(site);
        let n=0;
        for(const field of p.fields.slice(0,p.amount))if(EC.waterPlot(field.i))n++;
        if(!n)return false;
        affected=n;
        toast('浇过 '+n+' 块地 · 水窖还剩 '+Math.floor(PP.CIV.st().water)+' 升');break;
      }
      case 'mixLitter':
      case 'mixGrounds':
      case 'spreadGrounds':
      case 'worm':
      case 'compost':{
        const result=action(site,verb).run?.();
        if(!result)return false;
        toast(result);break;
      }
      case 'water': if(!EC.waterPlot(i))return false;toast('水渗进土里了 · '+e.farm[i].water+'/3');break;
      case 'pick':{
        if(!EC.harvest(i))return false;
        const f=PP.isle.fort(); f.fuel=Math.min(100,f.fuel+4);break;
      }
      case 'wheat':
        if(EC.fits?.('wheat',2)===false)return false;
        (life.cut||={})[pk]=life[pk]=now;
        award('wheat',2,'小麦 × 2 · 脚下有麦秸可捆，麦子可拿去石磨磨粉');break;
      case 'bundle':
        if(EC.give('fieldMulch')===false)return false;
        delete life.cut[pk];produce='fieldMulch';
        toast('收起一捆麦秸 · 可垫鸡窝、给浇透的菜畦保湿或给树护根');break;
      case 'layHusk':
      case 'layStraw':{
        const mat=takeCover(verb);
        if(!mat)return false;
        if(site.kind==='plot'){
          e.farm[i].cover=mat;
          toast('畦面盖好了 · 这茬蔬菜的土壤蒸发会慢些');
        }else{
          (life.cover||={})[pk]={since:life[pk],mat};
          toast('树根下有了一层护土的干料 · 下次多收 1 个'+yields[i]);
        }
        break;
      }
      case 'press':
      case 'grind':{
        const [raw,out]=verb==='press'?['apple','applejuice']:['wheat','breadflour'];
        if(!EC.has(raw)||EC.fits?.(out,1)===false||EC.give(raw,-1)===false)return false;
        award(out,1);break;
      }
      case 'fruit':{
        const ripe=state(site);
        const count=ripe.count??fruitCount(i,ripe.ripeSeason);
        if(EC.fits?.(F[i],count)===false)return false;
        life[pk]=now;if(life.cover)delete life.cover[pk];
        affected=count;
        award(F[i],count);break;
      }
      case 'hive':
        if(!life.hivesSplit && e.isleDay?.d===day && e.isleDay.honey)return false;
        if(EC.fits?.('honeyjar',1)===false)return false;
        life.hivesSplit=true;life[pk]=day;award('honeyjar',1);PP.quest?.on('honey',{place:id,id:'honeyjar'});break;
      case 'lineNest':
        if(EC.give('fieldMulch',-1)===false)return false;
        life.bedding=day;toast('窝里干爽了 · 下次收蛋会带上旧垫草，可在菜园堆肥');break;
      case 'nest':{
        if(EC.fits?.('henegg',2)===false)return false;
        const used=life.bedding;
        if(used){delete life.bedding;life.litter=(life.litter||0)+1;}
        life[pk]=day;PP.isle.fort().egg=day;
        award('henegg',2,used?'鸡蛋 × 2 · 带上旧垫草，去菜园堆肥箱拌落叶':'鸡蛋 × 2 · 有干麦秸可以给鸡窝换垫草');
        PP.quest?.on('egg',{place:id,id:'henegg',count:2});break;
      }
      case 'feed':life.fed=now;life.feedDay=day;toast('食槽添满了青草 · 等奶牛过来慢慢吃');break;
      case 'milk':
        if(EC.fits?.('freshmilk',1)===false)return false;
        life[pk]=day;award('freshmilk',1);break;
      case 'fleece':{
        const n=PP.CIV?.has('herding')?2:1;
        if(EC.fits?.('combedwool',n)===false)return false;
        life[pk]=now;award('combedwool',n);break;
      }
      default:return false;
    }
    PP.BIOME?.tend(id,verb,affected);
    if(!['sow','pick','pump','water','hive','nest'].includes(verb)){
      PP.journal?.note('work',{place:id,id:produce||({worm:'bait_worm',feed:'hay'})[verb]||site.kind,verb});
    }
    PP.save.soon();
    return true;
  }
  function suggest(id,goal) {
    const list=sites(id), eligible=list.find(s=>{
      const v=action(s).verb;
      if(id==='coffee' && goal)return s.kind===goal||v===goal;
      if(goal==='press'||goal==='compost'||goal==='pump')return s.kind===goal;
      if(goal==='harvest')return v==='pick';
      if(goal==='water')return v==='water';
      if(goal==='plant')return v==='sow';
      if(goal==='honey')return v==='hive';
      if(goal==='feed')return s.kind==='trough';
      if(goal==='egg')return v==='nest';
      return v!=='wait' && s.kind!=='compost' && s.kind!=='pump';
    });
    if(id==='coffee')return eligible||list.find(s=>action(s).verb!=='wait')||list[0];
    return eligible||list.find(s=>goal==='honey'?s.kind==='hive':goal==='egg'?s.kind==='nest':action(s).verb==='sow')||list[0];
  }
  const stateKey=s=>{
    const p=state(s);
    const base=p?(p.crop||s.kind)+p.stage+(p.wet?'w':'')+(p.planted?'p':'')+(p.sapling?'s':'')+
      (p.stubble?'b':'')+(p.bedded?'n':'')+(p.cover||''):'-';
    if(s.kind==='compost')return 'heap/'+p.heap;
    if(s.kind!=='plot')return base;
    const moisture=p?.moisture??PP.CIV.field?.(s.i)?.moisture??0;
    return base+'m'+Math.min(4,Math.floor(moisture*5));
  };
  const key=id=>sites(id).map(stateKey).join('/');
  PP.COUNTRY={advance,sites,byPk,state,action,perform,suggest,key,stateKey,coverJob,takeCover};
})();
