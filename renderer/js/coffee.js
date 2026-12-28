// 云雾咖啡园与家的咖啡角。庄园时间和制作进度各自保存，浏览地图不产生物品。
(function () {
  'use strict';
  const PP=window.PP, EC=PP.econ, HOUR=3600000;
  const record = () => EC.E()?.coffee || {};
  const edit = () => EC.E().coffee ||= {};
  const save = () => PP.save?.soon();
  const amount = id => EC.E().bag[id] || 0;
  const say = msg => PP.ui?.toast(msg,2.35);
  const skills = () => PP.CIV?.has('coffee');
  const limits = { grow:6*HOUR,fruit:3*HOUR,dry:90000,turn:24000 };
  const beans = {light:'beansLight',medium:'beansMedium',dark:'beansDark'};
  const degree = {light:'浅烘',medium:'中烘',dark:'深烘'};
  const batch = {
    coffeeDairy:['咖啡鲜奶','咖啡角备好的小瓶牛奶，一瓶冲一杯奶咖'],
    coffeeGrounds:['咖啡渣','湿润的咖啡渣，可送去四季菜园的堆肥箱，混入枝叶再熟化'],
    coffeeCherry:['咖啡红果','一篮手摘成熟果，送到咖啡园北坡的日晒床'],
    coffeeDried:['日晒干果','在手摇脱壳机旁摇落果壳'],
    coffeeGreen:['咖啡生豆','一批日晒生豆，在家里可烘成五杯的量'],
    beansLight:['浅烘咖啡豆','18 克一份，花香、柑橘和明亮果酸'],
    beansMedium:['中烘咖啡豆','18 克一份，烤榛果和焦糖的甜香'],
    beansDark:['深烘咖啡豆','18 克一份，厚实的可可和焦糖尾韵']
  };
  for(const [id,[name,desc]] of Object.entries(batch))
    EC.ITEMS[id]={kind:'material',coffee:true,name,desc,icon:'seed'};
  // 小瓶奶和厨房的牧场奶同样保留入库、冻藏时间。
  if(PP.CIV?.FOOD)PP.CIV.FOOD.coffeeDairy=PP.CIV.FOOD.freshmilk;
  const fits=(id,n=1)=>EC.fits?.(id,n)??Number.isSafeInteger(amount(id)+n);
  function clock(ms){
    const s=Math.max(1,Math.ceil(ms/1000));
    if(s<60)return s+' 秒';
    if(s<3600)return Math.floor(s/60)+' 分'+(s%60?s%60+' 秒':'');
    const m=Math.ceil(s/60);
    return Math.floor(m/60)+' 小时'+(m%60?' '+m%60+' 分':'');
  }
  // 老的两株已可采，空的东坡使用园里预留的苗。收果后保留树，不必反复栽种。
  const fieldTime=()=>Math.max(Date.now(),EC.E()?.eco?.last||0);
  function field(s){
    const st=record(),now=fieldTime(),kind=s.kind;
    if(kind==='coffeeTree'){
      const t=st.trees?.[s.i],planted=s.i!==2||!!t;
      // 铺干料之后的剩余生长期缩短六分之一，以前已经走过的时间不追溯加速。
      const since=t?.cover&&Number.isFinite(t.coveredAt)?Math.max(t.start,t.coveredAt):null;
      const extra=since==null?0:Math.max(0,now-since)*.2;
      const k=!planted?0:!t?1:Math.min(1,Math.max(0,(now-t.start+extra)/t.duration));
      const stage=k>=1?3:k>=.54?2:k>=.215?1:0;
      const end=t?t.start+t.duration:0,saved=since==null?0:Math.max(0,end-since)/6;
      return {planted,sapling:t?.duration===limits.grow,k,stage,cover:t?.cover,crop:'coffeeCherry',left:Math.max(0,Math.round(end-saved-now))};
    }
    if(kind==='coffeeBed'){
      const b=st.bed,elapsed=b?Math.max(0,now-b.start):0;
      const k=b?Math.min(1,(elapsed+(b.turned?limits.turn:0))/limits.dry):0;
      return {stage:!b?0:k>=1?3:k>=.38?2:1,k,crop:'coffeeDried',canTurn:!!b&&!b.turned&&elapsed>=limits.turn&&k<1,
        left:Math.max(0,limits.dry-elapsed-(b?.turned?limits.turn:0))};
    }
    if(kind==='coffeeMill'){
      const k=Number(EC.has('coffeeDried'));
      return {k,stage:k*3,crop:'coffeeGreen'};
    }
    return null;
  }
  function fieldAction(s,p=field(s)){
    const task=(verb,text,ms)=>({verb,text,ms,tool:'use'});
    const wait=text=>({verb:'wait',text});
    if(s.kind==='coffeeTree'){
      if(!p.planted)return task('cplant','栽下咖啡苗',1450);
      if(p.stage===3)return task('cpick','摘一篮红果',1680);
      const cover=p.stage<2&&!p.cover&&PP.COUNTRY?.coverJob?.('护根，余下生长期缩短六分之一');
      if(cover)return cover;
      return wait((p.cover?'已护根 · ':'')+['正在长叶','白花开放','青果转红'][p.stage]+' · 还需 '+clock(p.left));
    }
    if(s.kind==='coffeeBed'){
      if(!p.stage)return EC.has('coffeeCherry')?task('cdry','铺开一篮红果',1800):wait('先从树上采下红果');
      if(p.stage===3)return task('ccollect','收起干果',1400);
      if(p.canTurn)return task('cturn','翻动红果 · 缩短 24 秒',1550);
      return wait('日晒中 · 还需 '+clock(p.left));
    }
    return p.stage===3?task('chull','手摇脱壳',2300):wait('先去日晒床收一篮干果');
  }
  function tend(s,verb){
    if(PP.isle?.dest()!=='coffee'||PP.COUNTRY.byPk('coffee',s?.pk)!==s||
      verb==='wait'||fieldAction(s).verb!==verb)return false;
    const now=fieldTime(),st=edit();
    switch(verb){
      case 'cplant':
      case 'cpick':{
        const planting=verb==='cplant';
        if(!planting&&!fits('coffeeCherry'))return false;
        (st.trees||={})[s.i]={start:now,duration:planting?limits.grow:limits.fruit};
        if(!planting)EC.give('coffeeCherry');
        say(planting?'咖啡苗种好了，6 小时后迎来第一次采收':'采下一篮红果，送到北坡的日晒床吧');break;
      }
      case 'layHusk':
      case 'layStraw':{
        const mat=PP.COUNTRY.takeCover(verb);
        if(!mat)return false;
        Object.assign(st.trees[s.i],{cover:mat,coveredAt:now});
        say('树根已护好 · 约 '+clock(field(s).left)+' 后收红果');break;
      }
      case 'cdry':
        if(EC.give('coffeeCherry',-1)===false)return false;
        st.bed={start:now};
        say('晾晒约 90 秒，稍后可以翻动红果');break;
      case 'cturn':st.bed.turned=true;say('果子晒得更均匀了');break;
      case 'ccollect':
        if(EC.give('coffeeDried')===false)return false;
        delete st.bed;say('干果收好了，去旁边的手摇脱壳机');break;
      case 'chull':
        if(!fits('coffeeGreen')||!fits('coffeeHusk')||EC.give('coffeeDried',-1)===false)return false;
        EC.give('coffeeGreen');EC.give('coffeeHusk');
        say('生豆可烘 5 杯 · 干果壳可带回树下护根，也可以铺菜畦');break;
      default:return false;
    }
    const item={cpick:'coffeeCherry',ccollect:'coffeeDried',chull:'coffeeGreen'}[verb];
    PP.journal?.note('work',{place:'coffee',id:item||s.kind,verb});
    save();return true;
  }
  // 在家。咖啡不是伙伴的零食，原料进自己的材料格，出杯记录归当前玩家。
  const drinks={
    latte:{name:'热拿铁',milk:180,tone:'柔滑牛奶 · 薄层奶泡',art:'leaf',icon:'latte'},
    cappuccino:{name:'卡布奇诺',milk:110,tone:'绵厚奶泡 · 可可余韵',art:'heart',icon:'cap'},
    icedLatte:{name:'冰拿铁',milk:160,tone:'冰鲜牛奶 · 层层晕染',ice:true,icon:'cold'},
    espresso:{name:'意式浓缩',tone:'小杯 · 奶油般的油脂',icon:'shot'},
    americano:{name:'热美式',water:145,tone:'热水舒展 · 清透回甘',icon:'americano'},
    icedAmericano:{name:'冰美式',water:95,tone:'澄澈冰块 · 清冽尾韵',ice:true,icon:'icedBlack'},
    filter:{name:'手冲黑咖啡',filter:true,water:270,tone:'闷蒸 · 分段注水',icon:'filter'},
    flash:{name:'冰手冲',filter:true,water:160,tone:'热萃落冰 · 留住明亮果香',ice:true,icon:'flash'}
  };
  const grinds={fine:'细研磨',medium:'中研磨',coarse:'中粗磨'};
  const arts={leaf:'叶心',heart:'爱心',rosette:'蕨叶'};
  const body={light:'花香和柑橘',medium:'榛果和焦糖',dark:'黑巧和烤杏仁'};
  const DEFAULT={drink:'latte',roast:'medium',grind:'fine',art:'leaf'};
  const owns=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
  function recipe(input=DEFAULT) {
    const drink=owns(drinks,input?.drink)?input.drink:'latte',d=drinks[drink];
    const art=!d.art?'':owns(arts,input?.art)&&(input.art!=='rosette'||skills())?input.art:d.art;
    return {drink,roast:owns(beans,input?.roast)?input.roast:'medium',
      grind:owns(grinds,input?.grind)?input.grind:d.filter?'medium':'fine',art,ice:!!d.ice};
  }
  function choose(drink,from=DEFAULT){
    const d=drinks[drink];
    return recipe({drink,roast:from.roast,grind:d?.filter?'medium':'fine',art:d?.art});
  }
  function details(q) {
    const d=drinks[q.drink], ice=d.ice?' · 冰块':'';
    if(d.filter)return '18 克粉 · '+d.water+' 克热水'+(d.ice?' · 110 克冰':'');
    return '18 克粉 → 36 克浓缩'+(d.milk?' · 鲜奶 '+d.milk+' 毫升':d.water?' · 加水 '+d.water+' 毫升':'')+ice;
  }
  function flavour(q) {
    const d=drinks[q.drink];
    let note=d.milk?(q.drink==='cappuccino'?'厚奶泡衬出':'柔滑的奶香托着')+body[q.roast]:
      body[q.roast]+(d.ice?'在冰块间慢慢散开':d.filter?'，尾韵清澈':d.water?'，入口清爽':'，入口浓郁');
    const drift=d.filter?({fine:1,medium:0,coarse:-1})[q.grind]:({fine:0,medium:-1,coarse:-2})[q.grind];
    if(drift>0)note+='。粉细，尾韵略苦';
    if(drift<0)note+=drift===-1?'。研磨稍粗，口感偏轻':'。流速太快，试试细磨';
    return note;
  }
  function serveTime(cup=record().cup,now=Date.now()) {
    if(!cup)return '';
    const min=Math.max(0,now-cup.brewed)/60000;
    if(cup.ice)return min>22?'冰已融化':min>8?'微凉':'冰爽';
    return min>22?'常温':min>8?'温润':'热饮';
  }
  function greet() {
    const st=edit();
    if(st.welcome||!fits(beans.medium,3)||!fits('coffeeDairy',3))return false;
    st.welcome=1;
    EC.give(beans.medium,3);EC.give('coffeeDairy',3);save();
    return true;
  }
  const prices={beansLight:2,beansMedium:2,beansDark:2,coffeeDairy:2};
  function restock(item,offer){
    if(!owns(prices,item))return false;
    if(PP.METRO){
      const q=offer||PP.METRO.quickQuote('coffee',item);
      return !!(q&&q.id===item&&q.channel==='coffee'&&PP.METRO.quickBuy(q).ok);
    }
    // 单独运行咖啡角时也只使用同一个首箱。已有城市却未加载货架时不得另买。
    const e=EC.E();
    const used=e.firstBox?.coffee??0;
    if(offer||e.metro||!Number.isSafeInteger(used)||used<0||used>=6||!fits(item)||
      !Number.isSafeInteger(e.fish)||e.fish<prices[item]||EC.give(item)===false)return false;
    (e.firstBox||={}).coffee=used+1;
    e.fish-=prices[item];PP.CIV?.tally('buy',1);save();return true;
  }
  const milk=()=>amount('coffeeDairy')+amount('freshmilk');
  function lack(q,fromGreen=false) {
    if(fromGreen&&!EC.has('coffeeGreen'))return '需要一批生豆';
    if(!fromGreen&&!EC.has(beans[q.roast])&&!EC.has('coffeeGreen'))return '缺一份'+degree[q.roast]+'豆';
    if(drinks[q.drink].milk&&!milk())return '还需要一份鲜奶';
    return '';
  }
  const steps={
    roastBeans:['手摇烘焙',3200],grindBeans:['现磨咖啡豆',2200],tamp:['布粉和压粉',1700],
    espresso:['萃取浓缩',3100],steam:['打发牛奶',2300],art:['注奶与拉花',2800],
    bloom:['浸润闷蒸',1800],pour:['绕圈注水',3200],dilute:['调和浓缩',1900],sip:['慢慢品尝',1750]
  };
  function plan(q){
    const d=drinks[q.drink];
    if(d.filter)return ['grindBeans','bloom','pour'];
    const seq=['grindBeans','tamp','espresso'];
    if(d.milk&&!d.ice)seq.push('steam','art');
    if(d.milk&&d.ice)seq.push('art');
    if(d.water)seq.push('dilute');
    return seq;
  }
  // 索引只在每一步完成时递增。手被打断或在动画中重启，回到正在做的那一步。
  function start(input,opts={}) {
    const st=edit(),q=recipe(input),only=!!opts.roastOnly;
    if(st.cup||st.brew)return false;
    const raw=only||!!opts.fromGreen||!EC.has(beans[q.roast]);
    if(only?!EC.has('coffeeGreen'):lack(q,raw))return false;
    const todo=only?[]:plan(q);
    if(raw)todo.unshift('roastBeans');
    st.serial=(st.serial||0)+1;
    st.brew={id:st.serial,q,at:0,todo,only,manual:!only&&!!opts.manual,held:[]};
    save();return true;
  }
  function pending() {
    const r=record().brew;
    if(!r)return null;
    const verb=r.todo[r.at],step=steps[verb];
    if(!step)return null;
    const q=r.q;
    let label=step[0];
    if(verb==='roastBeans')label=degree[q.roast]+' · 摇匀生豆';
    if(verb==='grindBeans')label=grinds[q.grind]+' · 18 克';
    if(verb==='art')label=q.ice?'沿冰块注入鲜奶':'拉花 · '+arts[q.art];
    if(verb==='steam')label=q.drink==='cappuccino'?'打出绵厚奶泡':'打出细腻薄奶泡';
    if(verb==='dilute')label=q.ice?'加冰与凉水':'加热水';
    if(verb==='pour'&&q.ice)label='手冲落冰';
    return {id:r.id,at:r.at,verb,ms:step[1],label,count:r.todo.length,q};
  }
  function cancel(){
    const st=edit(),r=st.brew;
    if(!r)return false;
    if(!r.held.every(item=>fits(item)))return false;
    for(const item of r.held)EC.give(item,1,r.chill?.[item]);
    delete st.brew;
    save();return true;
  }
  function finish(token) {
    const st=edit(),r=st.brew;
    if(!r||!token||r.id!==token.id||r.at!==token.at||token.verb!==r.todo[r.at])return false;
    const q=r.q;
    if(!r.only&&r.at===r.todo.length-1&&!fits('coffeeGrounds'))return false;
    if(token.verb==='roastBeans'){
      if(!EC.has('coffeeGreen')||!fits(beans[q.roast],5))return false;
      EC.give('coffeeGreen',-1);EC.give(beans[q.roast],5);
    }
    if(token.verb==='grindBeans'){
      const dry=beans[q.roast];
      if(!EC.has(dry)||(drinks[q.drink].milk&&!milk()))return false;
      const required=[dry];
      if(drinks[q.drink].milk)required.push(amount('coffeeDairy')?'coffeeDairy':'freshmilk');
      if(!required.every(item=>EC.has(item)))return false;
      for(const item of required){
        const chill=PP.CIV?.batch?.(item);
        if(chill)(r.chill||={})[item]=chill;
        EC.give(item,-1,chill);r.held.push(item);
      }
    }
    r.at++;
    if(r.at===r.todo.length){
      delete st.brew;
      if(!r.only){
        const brewed=Date.now();
        st.cup={...q,id:r.id,sips:3,brewed};
        st.last={...q};
        st.history=[{...q,brewed,id:r.id},...(st.history||[])].slice(0,21);
        st.count=(st.count||0)+1;EC.give('coffeeGrounds');
        PP.journal?.note('work',{place:'castle',id:q.drink||'coffee',verb:'brew'});
      }
    }
    save();return true;
  }
  function sip(id,left){
    const st=edit(),c=st.cup;
    if(c?.id!==id||!c||left!==c.sips||c.stowed||!(c.sips>0))return false;
    if(--c.sips===0){
      const h=st.history?.find(u=>u.id===c.id);
      if(h)h.finished=Date.now();
      delete st.cup;
    }
    save();return true;
  }
  function hold(on){
    const c=record().cup;
    if(!c)return false;
    c.stowed=!on;save();return true;
  }
  const same=(a,b)=>!!a&&!!b&&['drink','roast','grind','art'].every(k=>a[k]===b[k]);
  function favorite(q){
    const st=edit();
    if(!q||same(q,st.favorite))delete st.favorite;else st.favorite=recipe(q);
    save();
  }
  PP.COFFEE={record,amount,field,fieldAction,tend,clock,beans,degree,limits,drinks,grinds,arts,body,DEFAULT,
    recipe,choose,details,flavour,serveTime,greet,prices,restock,milk,lack,plan,steps,start,pending,cancel,finish,sip,hold,same,favorite};
})();
