// 田园的物产使用真实时间。重进传送门、图鉴预览、切换存档都不推进收获。
// 旧六块田、轮作地力、温室和背包仍是原来的对象。这里只补充果树和畜牧记录。
(function(){
  const PP=window.PP, EC=PP.econ, HOUR=3600000;
  const F=['apple','pear','peach'], yields=['苹果','脆梨','水蜜桃'];
  Object.assign(EC.ITEMS,{
    pear:{kind:'crop',name:'脆梨',icon:'apple',sell:4,hunger:15,thirst:24,desc:'花蜜果园的脆梨，秋日最甜'},
    peach:{kind:'crop',name:'水蜜桃',icon:'apple',sell:5,hunger:17,thirst:20,desc:'捧在手里的夏天气息，可以做桃梨蜜盏'},
    breadflour:{kind:'material',name:'小麦粉',icon:'seed',sell:6,desc:'风车磨坊磨出的细粉，加牛奶能做面包'},
    freshmilk:{kind:'snack',name:'牧场牛奶',icon:'drop',sell:5,hunger:18,thirst:23,desc:'向阳牧场的鲜奶，和麦粉一起送进厨房'},
    combedwool:{kind:'material',name:'梳好的羊毛',icon:'cloud',sell:7,desc:'在工作间用两束羊毛织毛线帽'}
  });
  // 鸟巢和蜂箱曾按本地日结算。跨版本当日已领过的份额不可重复获得。
  const today=()=>new Date().toDateString();
  const season=()=>PP.season?.() || 'summer';
  const prime=i=>(i===2?'summer':'autumn')===season();
  const fmt=(ms)=>{const m=Math.max(1,Math.ceil(ms/60000));return m>=60?Math.floor(m/60)+' 小时'+(m%60?' '+m%60+' 分':''):ms<60000?Math.max(1,Math.ceil(ms/1000))+' 秒':m+' 分钟';};
  const sites=id=>PP.COUNTRY3D?.sites(id)||[];
  const byPk=(id,pk)=>sites(id).find(s=>s.pk===pk);
  function state(site) {
    const e=EC.E(), {kind,i,pk}=site;
    if (!e) return null;
    if (kind.startsWith('coffee'))return PP.COFFEE.field(site);
    if (kind==='plot') {
      const info=EC.plotInfo(i);
      return info ? {...info,wet:(e.farm[i].water||0)>0,water:e.farm[i].water||0} : null;
    }
    const life=e.country||{}, day=today(), now=Date.now(), last=life[pk];
    const cycle=(crop,duration)=>{
      const left=last?Math.max(0,last+duration-now):0, k=Math.max(0,1-left/duration);
      return {crop,left,k,stage:k>=1?3:k>=.54?2:k>=.13?1:0};
    };
    if(kind==='pump'){
      const fields=sites('garden').filter(s=>s.kind==='plot').map(s=>({i:s.i,p:state(s)}))
        .filter(({p})=>p&&p.stage<3&&p.water<3).sort((a,b)=>a.p.water-b.p.water||a.i-b.i);
      const cost=PP.CIV.waterCost(), amount=Math.min(fields.length,Math.floor(PP.CIV.st().water/cost));
      return {stage:amount?1:0,amount,cost:amount*cost,fields};
    }
    if(kind==='compost'){
      const options=soilJobs();
      return {stage:options.some(a=>!a.lack)?1:0,options};
    }
    if(kind==='fruit')return cycle(F[i],HOUR*(prime(i)?4:8));
    if(kind==='wheat')return cycle('wheat',HOUR*(PP.cropSpeed?.('wheat')||1)*2);
    if(kind==='fleece')return cycle('combedwool',24*HOUR);
    if(kind==='mill')return {stage:EC.has('wheat')?3:0,crop:'breadflour'};
    if(kind==='trough'){
      const left=Math.max(0,(life.fed||0)+12500-now), fed=life.feedDay===day;
      return {stage:last===day?0:fed?(left>0?2:3):1,crop:'freshmilk',left,fed};
    }
    const egg=kind==='nest', legacy=egg?e.fort?.egg===day:e.isleDay?.d===day && !!e.isleDay?.honey && !life.hivesSplit;
    const dawn=egg && new Date().getHours()<6;
    return {stage:legacy||last===day||dawn?0:3,dawn,crop:egg?'henegg':'honeyjar'};
  }
  // 咖啡渣与落叶先在小格里熟化。时间存在当前档，防止重进菜园跳过等待。
  function coffeeCompost(){
    const st=EC.E().country,t=st?.brewCompost,now=Date.now();
    if(t){
      const left=Math.max(0,t.ready-now);
      return {verb:'spreadGrounds',text:'撒熟成的黑土',tool:'use',ms:1650,
        lack:left?'熟化中 · 剩 '+fmt(left):'',note:'给六块地补充 8% 地力',
        run:()=>{
          if(!st.brewCompost||st.brewCompost.ready>Date.now())return;
          delete st.brewCompost;
          const soil=PP.CIV.st().soil;
          for(let i=0;i<6;i++)soil[i]=Math.min(1.15,PP.CIV.soil(i)+.08);
          return '黑土混进菜地啦 · 每块地力恢复 8%，上限 115%';
        }};
    }
    return {verb:'mixGrounds',text:'咖啡渣拌落叶',tool:'use',ms:1850,
      lack:EC.has('coffeeGrounds')?'':'去咖啡角做一杯，带回 1 份渣',note:'用 1 份渣，8 小时后施用',
      run:()=>{
        const life=EC.E().country||={};
        if(life.brewCompost||!EC.has('coffeeGrounds'))return;
        EC.give('coffeeGrounds',-1);life.brewCompost={ready:Date.now()+8*HOUR};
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
        note:'带回池边作鱼饵',run:()=>c.findDo(worm)}
    ];
  }
  function action(s,choice){
    const p=state(s), busy=(text)=>({verb:'wait',text});
    const task=(verb,text,tool='harvest',ms=1000)=>({verb,text,tool,ms});
    const {i,kind}=s;
    if(kind.startsWith('coffee'))return PP.COFFEE.fieldAction(s,p);
    if(kind==='plot'){
      if(!p)return task('sow','播种','sow',900);
      const nm=EC.ITEMS[EC.CROPS[p.crop].item].name;
      if(p.stage===3)return task('pick','收获'+nm);
      if(p.water>=3)return busy(nm+' · 已浇透，还需 '+fmt(p.left));
      return task('water','浇水 '+p.water+'/3 · '+nm+'还需 '+fmt(p.left),'water',1100);
    }
    if(kind==='pump'){
      if(!p.fields.length)return busy('暂时没有需要浇水的作物');
      return p.amount?task('pump','灌溉 '+p.amount+' 块地 · 用水 '+p.cost+' 升','use',2150):busy('水窖见底，等下一场雨吧');
    }
    if(kind==='compost'){
      const job=p.options.find(a=>a.verb===choice);
      if(!choice)return task('soil','翻堆肥 · 拌咖啡渣 · 找蚯蚓','use');
      return job&&!job.lack?job:busy(job?.lack||'稍后再来');
    }
    if(kind==='mill')return p.stage?task('grind','磨粉 · 小麦 1 份','use',1550):busy('先到西侧麦田割麦');
    if(kind==='trough'){
      if(p.stage===0)return busy('今天挤过奶了');
      if(p.stage===1)return task('feed','添上新鲜牧草，唤奶牛过来','use',950);
      return p.stage===2?busy('奶牛正在进食 · '+fmt(p.left)):task('milk','挤一瓶鲜奶','use',1250);
    }
    if(p.stage!==3){
      if(kind==='nest')return busy(p.dawn?'早晨 6 点后再来':'今天已收蛋');
      if(kind==='hive')return busy('蜜蜂正在酿蜜，明天再来');
      return busy((kind==='fruit'?'结果':kind==='wheat'?'再熟':'再梳毛')+'还需 '+fmt(p.left));
    }
    const names={fruit:'采摘'+yields[i],hive:'收一罐蜂蜜',fleece:'梳下换季浮毛',nest:'捡鸡蛋',wheat:'收麦并留种'};
    return task(kind,names[kind]);
  }
  // 结束动作时重新检查存档、当前物产和数量。多次触发同一按键无法重复领取。
  function perform(id,site,verb,seed){
    if(!site||PP.isle.dest()!==id||byPk(id,site.pk)!==site||action(site,verb).verb!==verb||verb==='wait')return false;
    if(id==='coffee')return PP.COFFEE.tend(site,verb);
    const e=EC.E(), {i,pk}=site, now=Date.now(), life=e.country ||= {}, day=today();
    const toast=t=>PP.ui.toast(t,2.4);
    let produce;
    const award=(item,count,text)=>{produce=item;EC.give(item,count);toast(text||EC.ITEMS[item].name+' × '+count+' 已放进背包');};
    switch(verb){
      case 'sow':{
        const it=EC.ITEMS[seed];
        if(!it || it.kind!=='seed'|| !EC.CROPS[it.crop] || e.farm[i])return false;
        const buy=!EC.has(seed);
        if(buy){
          if(!Number.isFinite(it.price)||e.fish<it.price){toast('小鱼干不够了');return false;}
          e.fish-=it.price; EC.give(seed);
        }
        if(!EC.plant(i,seed)){
          if(buy){e.fish+=it.price;EC.give(seed,-1);}
          return false;
        }
        toast('种下了'+EC.ITEMS[it.crop].name+' · 再次对准田垄可以浇水'); break;
      }
      case 'pump':{
        const p=state(site);
        let n=0;
        for(const field of p.fields.slice(0,p.amount))if(EC.waterPlot(field.i))n++;
        if(!n)return false;
        toast('浇过 '+n+' 块地 · 水窖还剩 '+Math.floor(PP.CIV.st().water)+' 升');break;
      }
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
      case 'wheat':life[pk]=now;award('wheat',2,'小麦 × 2 · 已留种复播，去风车下的石磨磨粉');break;
      case 'grind':if(!EC.has('wheat'))return false;EC.give('wheat',-1);award('breadflour',1);break;
      case 'fruit':life[pk]=now;award(F[i],1+Number(prime(i))+(prime(i)&&PP.CIV?.has('grafting')?1:0));break;
      case 'hive':
        if(!life.hivesSplit && e.isleDay?.d===day && e.isleDay.honey)return false;
        life.hivesSplit=true;life[pk]=day;award('honeyjar',1);PP.quest?.on('honey',{place:id,id:'honeyjar'});break;
      case 'nest':
        life[pk]=day;PP.isle.fort().egg=day;award('henegg',2);PP.quest?.on('egg',{place:id,id:'henegg',count:2});break;
      case 'feed':life.fed=now;life.feedDay=day;toast('食槽添满了青草 · 等奶牛过来慢慢吃');break;
      case 'milk':life[pk]=day;award('freshmilk',1);break;
      case 'fleece':life[pk]=now;award('combedwool',PP.CIV?.has('herding')?2:1);break;
      default:return false;
    }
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
      if(goal==='compost'||goal==='pump')return s.kind===goal;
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
  const key=id=>sites(id).map(s=>{const p=state(s);return p?(p.crop||s.kind)+p.stage+(p.wet?'w':'')+(p.planted?'p':'')+(p.sapling?'s':''):'-';}).join('/');
  PP.COUNTRY={sites,byPk,state,action,perform,suggest,key};
})();
