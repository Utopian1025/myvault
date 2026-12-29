// 山海和奇境中的实物。不在碰到地标或看地图时擅自修改世界。
// 固定地标与落脚点也给异步建模线程使用。带水域的行末两数是岸外水面坐标。
(function fieldwork(){
  'use strict';
  const PP=window.PP;
  const projects={
    forest:['疏林育苗','从旧树桩捡一颗橡实，或取一株蕨芽。试试把它们分别栽在林窗和老根旁。','两片新绿在林下扎根','r_moonfern','老树桩|向阳林窗|背阴树根','stump|bed|bed'],
    jungle:['借雨浇兰','檐沟接满了雨水。依次接通竹筒，让兰花的根碰到水。','雨水从竹节流进兰圃','r_orchid','接雨斗|溪边竹槽|兰圃竹槽','rain|pipe|pipe'],
    meadow:['花粉与蜂','在三种野花间带一点花粉。选择不同的母花，新花的颜色会随之改变。','蜂群在新花上落脚','r_bellflower','胭脂花丛|姜黄花丛|蓝蓟花丛','bloom|bloom|bloom'],
    savanna:['留一汪水','水窖边有一只陶壶。给两处饮水石洼添水，留意哪一处更干。','草间的两处石洼又有水了','r_baobab','集雨水窖|金草浅洼|树荫大洼','jar|pool|pool'],
    desert:['挡沙护苗','看看风从哪边吹来，转动编好的芦帘，把宽面迎向风沙。','三片芦帘护住了幼苗','r_cactus','沙脊芦帘|绿洲芦帘|背坡芦帘','screen|screen|screen'],
    lake:['芦苇育鱼','岸边的苇束能给幼鱼藏身。把苇根栽进两处浅湾，再放鱼苗。','鱼苗游进新长的苇丛','r_lotus','育苗鱼篓|东岸浅湾|西岸浅湾','basket|reed|reed'],
    beach:['潮汐盐田','带上木桶，在退潮的岸边汲海水。把卤水送去换一盘晒好的海盐。','收下盐花，接着晒下一盘','salt','木桶架|汲潮湾|风干盐盘','bucket|tide|salt'],
    sea:['守护珊瑚','顺着海螺旁的沙纹，到东西两侧的浅礁取走缠住珊瑚的断线。','小鱼重回两座珊瑚礁','bait_lure','潮声海螺|西侧鹿角礁|东侧扇珊瑚','shell|branch|fan'],
    mountain:['借风磨谷','背上一袋晒干的麦子。看山脊上的飘带，把小风车转向风来的地方。','借着山风磨出一袋麦粉','breadflour','山路谷袋|山脊风轮|接粉石磨','grain|windmill|mill'],
    snow:['雪地花茶','捡些松果作引火物，在雪坡上取一把晾好的花茶，回炉边煮茶。','炉上的花茶冒起热气','r_snowdrop','松果篮|晾茶架|石砌茶炉','cone|herb|stove'],
    antarctic:['给企鹅让路','从风向架看出海方向。把两侧的引路旗转向同一处开阔的水面。','引路旗标出了开阔的水面',null,'海风观测架|西侧引路旗|东侧引路旗','wind|flag|flag'],
    academy:['观星历','看三座星盘上的季节刻痕。大盘会带动下一座，按日、月、星的顺序校准。','日月星三盘照亮同一个节气','r_starlily','日晷|月轮|星盘','sun|moon|star'],
    cave:['回声石','轻敲三座音石，跟着洞壁的回声合奏。音高也会用亮纹显示。','石窟回应了你敲出的曲子','r_glowshroom','低音石|中音石|高音石','chime|chime|chime'],
    undergrove:['夜光菌床','在菌伞下接住飘落的孢子，种在潮湿的段木上。新菌丛也能传递孢子。','菌丝把两段朽木连成一片微光','mushroom','孢子伞|朽木菌床|苔藓菌床','fungi|log|log']
  };
  const points={
    forest:[[27,39,25.75,41.17],[23,26,23,28.5],[11,33,13.17,34.25]],
    jungle:[[27.5,43,25,43],[14,31,15.25,33.17],[24.5,31,25.75,33.17]],
    savanna:[[23,38,23,40.5],[30,33,28.75,35.17],[16,27,17.25,29.17]],
    desert:[[28.77,41.24,26.54,42.35],[33,32,30.5,32],[19,25,21.17,26.25]],
    lake:[[24,39,24,41.5],[27.5,28,27.5,30.5,25.51,26.85],[14.5,23.5,15.75,25.67,16.4,23.5]],
    beach:[[23.5,38.5,23.5,41],[23,14,23,16.5,25.15,10.28],[9,27,10.25,29.17]],
    sea:[[23.5,37.5,23.5,40],[14,22.5,15.25,24.67,11.66,21.15],[39,23.5,37.75,25.67,42.5,23.5]],
    mountain:[[27.5,39,26.25,41.17],[23,23.5,23,26],[38,31,35.5,31]],
    snow:[[26,39,24.75,41.17],[33,27.5,30.83,28.75],[18,32.5,18.74,33.782]],
    // 海风架在南极站入口雪道的东肩，读风者站在雪道一侧，正中的雪辙留给穿门和去观测屋的人。
    antarctic:[[29.5,38.12,28.25,40.29],[20,27,21.25,29.17],[34,30,32.75,32.17]],
    academy:[[26,39,24.75,41.17],[16.5,29,18.67,30.25],[33,26,31.75,28.17]],
  };
  const pk=7510,none=Object.freeze([]),plots=Object.create(null),book=Object.create(null);
  // 旧档的手艺编号留作账本键，不再作为海图目的地、拾取号或旧路口坐标。
  const below=Object.create(null),cards=Object.create(null);
  const chambers=Object.freeze({__proto__:null,
    meadow:{id:'meadow',i:4,label:'第一层谷口梯野 · 朝露石'},
    undergrove:{id:'canopy',i:6,label:'第二层雨冠林 · 风倒木'},
    cave:{id:'grotto',i:3,label:'第五层星潮窟 · 潮音石室'}
  });
  // 依据实测地表和器具前沿确定踏脚位。保留勘测时的朝向，避免把谷袋与苇根都当成高转轮。
  const foot={stump:1.297,bed:1.398,jar:1.684,pool:1.476,basket:1.642,reed:1.296,
    bucket:1.346,tide:1.418,salt:1.367,shell:1.364,branch:1.398,fan:1.398,grain:1.317,
    cone:1.292,herb:1.294,wind:1.354};
  for(const [id,[title,story,outcome,gift,names,types]] of Object.entries(projects)){
    const ns=names.split('|'),ks=types.split('|');
    const card=cards[id]=Object.freeze({title,story,outcome,gift});
    if(chambers[id]){
      below[id]=ns.map((nm,i)=>Object.freeze({id,i,nm,kind:ks[i],craft:true}));
      continue;
    }
    plots[id]=points[id].map(([u,v,x,y,wu,wv],i)=>{
      // 测绘点保留来向，沿同一踏脚线走到摇柄前。原地标、场地连线及进度编号不变。
      const kind=ks[i],crank=['rain','pipe','screen','windmill','mill','flag','sun','moon','star'].includes(kind);
      if(crank||foot[kind]){
        const scale=(foot[kind]||1.48)/Math.hypot(x-u,y-v);
        x=u+(x-u)*scale;y=v+(y-v)*scale;
      }
      return Object.freeze({id,u,v,x,y,wu,wv,i,pk:pk+i,kind,nm:ns[i],field:true,lv:1,crank});
    });
    book[id]=card;
  }
  const sites=id=>plots[id]||none;
  const pieces=id=>below[id]||sites(id);
  const byPk=(id,k)=>sites(id)[k-pk];
  const via=(site)=>site?.field&&byPk(site.id,site.pk)===site;
  const seasonNames=['春','夏','秋','冬'],compass=['北','东','南','西'],pitch=['低','中','高'];
  const dye=['胭脂红','姜黄','靛蓝','珊瑚橙','青绿','槿紫'];
  const layers=['','橡实','蕨芽'],reedCap=[0,1,2];
  const civilDay=t=>Math.floor((t-new Date(t).getTimezoneOffset()*60000)/86400000);
  function make(id,time=Date.now(),season=PP.season?.(),wind=PP.env?.get?.()?.fx?.wind){
    const day=civilDay(time);
    const sun=Math.max(0,['spring','summer','autumn','winter'].indexOf(season));
    const breeze=Math.min(3,Math.round(Math.max(0,Number(wind)||0)*3));
    const code=((day*13+id.length*7+breeze*11)%97+97)%97;
    // 校准中的风向与星位取本次观察，不在同一次操作中突然切换谜底。
    const key=id==='academy'?sun:code%4;
    const a=id==='academy'?[1,3,1].map(i=>(i+key)%4):
      id==='desert'?[1,3,2].map(i=>(i+key)%4):[0,0,0];
    return {day,key,a,code,load:0,count:0,changed:0,last:-1,done:0,award:-1,rev:0};
  }
  const data=()=>PP.econ?.E?.()?.fieldwork;
  // 一地只带一份上次留下的实物。对岸能自己开工，带着伙伴岛的材料则能做出不同的结果。
  // 只有安顿好当地第一件事后才会出现。领取配料、执行工序与状态提交同时发生。
  const pairs={
    forest:['undergrove','橡木段','照料林窗',1,'疏一片树荫','留下另一片苗床。把剪下的枝叶带回树桩，挑一株适合这块地的新苗。'],
    undergrove:['forest','菌丝土','接种朽木',1,'刮取成熟菌丝','从一段老木取菌丝，在菌伞下配孢子，再接到另一段木头上。'],
    jungle:['savanna','竹引水管','分流养兰',0,'合斗改水道','先合上接雨斗。把水引往溪边或林下，调好两段竹槽后再放水。'],
    savanna:['jungle','草根护土毡','给水洼留荫',0,'分一壶水','树荫大洼能存两份水。分一份给浅洼能招鸟，留在荫处则能滋养深根。'],
    meadow:['snow','三色花蕊','留一朵新花',0,'选第一丛母花','依次取两种花粉，轻点第三丛花。先后顺序会改变新花的主色。'],
    snow:['meadow','雪花莲种','雪坡调茶',1,'备一壶冷浸花茶','先摘花可冷浸，先拿松果可焙茶。两种做法都能在石炉上煮好。'],
    lake:['sea','芦苇绳','修复鱼道',1,'疏通一边的苇根','选一湾疏苇，带到对岸做鱼巢，再提一篓鱼苗放到新巢。'],
    sea:['lake','洗净的渔线','编一束藻绳',1,'取礁上的藻芽','从一处礁石取藻芽，到海螺旁编绳，带去另一处浅礁固定。'],
    beach:['antarctic','潮线盐样','留种结晶',2,'留一撮盐母','从盘底留盐母再取水，可养出粗晶。直接提桶取水，则铺开晒细盐。'],
    antarctic:['beach','浮冰潮尺','绕过浮冰',0,'从风向架辨水流','观察浮冰间的缺口，让两面旗依次指向入口和出口。'],
    mountain:['desert','麦秸草束','调风筛粉',0,'选一袋麦粒','换一袋麦粒可改粗细，迎风后再转石磨。细筛向着正风走，粗筛用侧风脱壳。'],
    desert:['mountain','风干谷粒','沙丘留风口',0,'从这里开一道风口','先转的一面帘留侧风口，另两面迎风。看护苗的沙纹落到哪一侧。'],
    academy:['cave','星盘拓纸','倒推星历',2,'从星盘回拨','从星盘往日晷倒推。外轮会带动内轮，三盘的目标刻度各不相同。'],
    cave:['academy','回声刻片','听回声变奏',0,'敲出第一声','选任意音石起头。照亮纹回应它的倒影，敲错时从仍然合拍的一声接起。']
  };
  const rounds=s=>s?.round||(s?.done||s?.habitat?1:0);
  const address=id=>chambers[id]?{to:'home',craft:id,toLabel:chambers[id].label}:{to:id};
  function exchange(id,now=Date.now(),e=data()){
    const pair=pairs[id];if(!pair)return null;
    const [to,goods]=pair,done=rounds(e?.[id]);
    return {...address(to),goods,ready:done>(e?.[to]?.received||0)};
  }
  // 只在看得见场景、地图或航线时按现实钟推算。离开后仍会结晶、发芽和换潮，
  // 不在存档里逐帧写倒计时，也不会因为离开太久就丢失操作进度。
  const canals=new Set(['lake','sea','savanna','jungle']);
  const bank=id=>canals.has(id)?PP.BIOME?.margin?.(id):undefined;
  // 苗少时只加固原巢，沿用同一束苇根和双手的实物交接。接过以后一直带着，
  // 换天、换岛、读档均不按新的鱼况把手里的苇根变成鱼。
  const shelterOnly=s=>s.load===2?false:!!s.reedOnly||bank('lake')?.basket===0;
  function waitForWater({id,i},s){
    if(!i&&id==='savanna'&&(s.done||s.wake||!s.load)&&bank(id)?.storage===0)
      return '窖水见底，去雨林接竹管，雨后再汲';
  }
  function observe(id,m){
    if(!m)return;
    const [_,left,right]=m.levels;
    if(id==='savanna'){
      const clue=!m.storage?'水窖见底了，等雨后再汲。':m.bird?'浅洼留着草雀能喝的水。':m.shade<.5?'荫下的幼苗缺水。':'深根还留着水。';
      return clue+'留一份浅水招鸟，或把两份都留给树根。';
    }
    if(id==='jungle'){
      const clue=m.flow[0]<=.033?'岩缝暂时断流。':m.flower&&Math.max(left,right)>.42?'兰花开了。':left>right?'溪岸比兰圃湿润。':'竹槽把雨水送进林下。';
      return clue+'合斗后先转哪边的竹槽，哪边就多分些水。';
    }
    const lake=id==='lake',front=lake?'东湾':'西礁',lee=lake?'西湾':'东礁';
    const choice=front+'水活，'+lee+'避浪。'+(lake?'把苇根':'把藻芽')+'移到对岸。';
    if(!m.capacity||!m.activity)return '鱼群退回了深水。'+choice;
    if(m.clear<.5)return '泥水还没沉下来。'+choice;
    return (Math.abs(left-right)>.12?(left>right?front:lee)+'的草床更密。':'两岸都有幼鱼藏身处。')+choice;
  }
  function ecology(id,now=Date.now(),e=data()){
    const pair=pairs[id];if(!pair)return null;
    const s=e?.[id],habitat=s?.habitat,partner=pair[0],fx=PP.env?.get?.()?.fx||{};
    const age=Math.max(0,now-(habitat?.since||s?.done||now));
    const time=new Date(now),hour=time.getHours()+time.getMinutes()/60;
    const rain=PP.WEATHER3D?.climate?.(below[id]?'home':id,fx)?.rain??Math.min(1,Math.max(0,Number(fx.rain)||0)),wind=Number(fx.wind)||0;
    const season=PP.season?.()||'spring';
    const life=age/(60000*(season==='winter'?13:season==='summer'?7:9));
    const phase=habitat?Math.min(3,Math.floor(Math.sqrt(life)*1.7)):0;
    const tide=(1-Math.cos(now*2*Math.PI/44712000))*.5;
    const sun=Math.max(0,Math.cos((hour-12)*Math.PI/12));
    const margin=canals.has(id)&&e===data()?bank(id):undefined;
    return {round:rounds(s),partner,margin,imported:!!s?.imported,habitat,phase,sun,tide,rain,wind,season,
      ready:rounds(e?.[partner])>(s?.received||0),goods:pairs[partner][1]};
  }
  function revisit(id,s=state(id)){
    if(!s||!rounds(s)||!pairs[id])return;
    const [to,,title,i,,story]=pairs[id];
    return {i,title,story:observe(id,bank(id))||story,...address(to),site:pieces(id)[i],goods:pairs[to][1],ready:!!s.offer};
  }
  function state(id,time=Date.now(),e=data()){
    if(!cards[id])return null;
    const raw=e?.[id];
    if(!raw||!Array.isArray(raw.a)||raw.a.length!==3)return make(id,time);
    if(!raw.done)return raw;
    const sender=e?.[pairs[id][0]],offered=rounds(sender);
    const offer=offered>(raw.received||0)?offered:0;
    const day=civilDay(time),wake=day>raw.day;
    if(!offer&&!wake)return raw;
    // 日界只提示有新手艺。玩家真正动手之前，不替他重置苗床、盐盘和正在工作的机械。
    return {...raw,offer,round:rounds(raw),wake,load:wake?0:raw.load,done:wake?0:raw.done};
  }
  const heading=(s,i)=>s.targets?.[i]??s.key;
  const echo=s=>{
    const root=s.start,other=(root+1+s.code%2)%3,third=3-root-other;
    const notes=[root,other,third,other,root];
    if(!s.imported)notes.splice(3,0,third);
    return notes;
  };
  // 下一步是地图上的一个地点，玩家可以直接走去其它地点做选择。
  const sequence=s=>s.start!=null?echo(s):[0,1+s.code%2,2-s.code%2,...(s.code%3===0?[0,2]:[s.code%2])];
  const stream=(s,i)=>s.targets?.[i]??(1+((s.code+i*2)%3));
  const first=(a,check)=>Math.max(0,a.findIndex(check));
  function guide(id,s=state(id)){
    if(!s||s.done)return -1;
    if(s.wake)return pairs[id][3];
    if(s.care)return nextCare(id,s);
    const a=s.a,c=s.load;
    switch(id){
      case 'forest':return c?(!a[1]?1:2):0;
      case 'jungle':return !a[0]?0:a[1]!==stream(s,1)?1:2;
      case 'meadow':return !c?first(a,v=>!v):first(a,(v,i)=>!v&&i+1!==c);
      case 'savanna':return !c?0:a[1]<1?1:2;
      case 'desert':case 'academy':return first(a,v=>v!==s.key);
      case 'lake':return !c?0:first(a,(v,i)=>i&&v<(s.reedOnly?2:c));
      case 'beach':return c;
      case 'sea':return !a[0]?0:!a[1]?1:!a[2]?2:0;
      case 'mountain':return !a[0]?0:a[1]!==s.key+1?1:2;
      case 'snow':return !a[0]?0:!a[1]?1:2;
      case 'antarctic':return !a[0]?0:a[1]!==s.key+1?1:2;
      case 'cave':return sequence(s)[s.count]??0;
      case 'undergrove':return !c?(a[1]?1:0):!a[1]?1:2;
    }
  }
  const signal=(id,s)=>pieces(id)[guide(id,s)]?.nm||'';
  const next=(s,i,step=1)=>(s.a[i]+step+4)%4;
  const pipeLabel=['向上','向溪','向坡','向林'];
  const canStart=(id,i)=>pairs[id][3]===i||['desert','meadow','cave'].includes(id)||
    i===2&&['forest','lake','sea','undergrove'].includes(id)||i===0&&(id==='snow'||id==='beach');
  // 新一轮使用同一套器械，不开第二排菜单。地图只给一条可行路线，站在别处也能自己选择。
  function nextCare(id,s){
    const a=s.a,n=s.count,i=s.start;
    switch(id){
      case 'forest':return !n?0:i;
      case 'jungle':return a[1]!==stream(s,1)?1:a[2]!==stream(s,2)?2:0;
      case 'meadow':return !n?(i+1)%3:3-i-s.second;
      case 'savanna':return s.load===2?1:2;
      case 'desert':return first(a,(v,j)=>v!==heading(s,j));
      case 'academy':return a[2]!==heading(s,2)?2:a[1]!==heading(s,1)?1:0;
      case 'lake':return n===1?0:3-i;
      case 'beach':return s.load;
      case 'sea':case 'undergrove':return !n?0:3-i;
      case 'mountain':return a[1]===s.key+1?2:1;
      case 'snow':return !a[0]?0:!a[1]?1:2;
      case 'antarctic':return a[1]===heading(s,1)+1?2:1;
      case 'cave':return sequence(s)[n]??0;
    }
  }
  function startCare(site,s){
    const {id,i}=site,p=pairs[id],way=p[3];
    if(id==='snow'&&i===2)return s.done&&s.pours?'斟花茶 · 余 '+s.pours+' 杯':'壶已空，先去备茶';
    const action=i===way?p[4]:({
      forest:i?'疏开老根旁的苗床':null,undergrove:i?'取苔藓床菌丝':null,
      meadow:'选'+dye[i]+'母花',snow:!i?'备一壶焙香茶':null,
      lake:i?'从西岸疏苇':null,sea:i?'从扇珊瑚取藻芽':null,
      beach:!i?'直接晒一盘细盐':null,desert:'把风口留在这里',cave:'从'+pitch[i]+'音起奏'
    })[id];
    if(!action)return '先去'+pieces(id)[way].nm;
    return action+(s.offer?' · 用'+pairs[p[0]][1]:'');
  }
  function careAction(site,s,step){
    const {id,i}=site,c=s.load,n=s.count;
    switch(id){
      case 'forest':return !i?n?'改种'+layers[3-c]:'用落叶换种苗':i===s.start&&n?'栽下'+layers[c]:'保留这株';
      case 'jungle':return !i?nextCare(id,s)?'水道尚未接好':'开斗放水':
        '转向'+pipeLabel[stream(s,i)]+' · 当前'+pipeLabel[s.a[i]];
      case 'meadow':return !n?'再蘸一色花粉':i===nextCare(id,s)?'给这朵花传粉':'换一种配色';
      case 'savanna':return !i?'壶里还有 '+c+' 份':i===1?'给草雀留水':'让水渗入树根';
      case 'lake':return !i?shelterOnly(s)?'留苗，取苇根加固':'提一篓鱼苗':
        !n?'铺开苇垫':n===1?'去育苗篓':s.reedOnly?'加固新巢':'放入新鱼巢';
      case 'beach':return ['提空桶',s.form?'浸湿盐母':'汲清卤',s.form?'养一盘粗晶':'摊成薄卤'][i];
      case 'sea':return !i?'把藻芽缠进绳结':'固定藻绳';
      case 'undergrove':return !i?'接入新孢子':'接种另一段木头';
      case 'mountain':return !i?s.form?'改用整粒麦':'筛细麦粒':i===1?'随'+compass[s.key]+'风调叶':'转磨 · '+(s.form?'细粉':'粗粉');
      case 'snow':return ['取松果引火','包一撮花茶',s.form?'煨冷浸花茶':'煮焙香茶'][i];
      case 'antarctic':case 'desert':return '转至'+compass[heading(s,i)]+'面 · 当前'+compass[(s.a[i]+(id==='antarctic'?3:0))%4]+'面';
      case 'academy':return '拨向'+seasonNames[heading(s,i)]+'刻 · 下一格'+seasonNames[next(s,i,step)];
      case 'cave':return pitch[i]+'音 · 回声 '+sequence(s).map((x,j)=>j<s.count?'·':pitch[x]).join(' ');
    }
  }
  function action(site,s=state(site.id),step=1){
    const {id,i}=site,a=s.a,c=s.load;
    const wait=waitForWater(site,s);if(wait)return wait;
    if(s.done||s.wake)return startCare(site,s);
    if(s.care)return careAction(site,s,step);
    switch(id){
      case 'forest':return i?(c?'种下'+layers[c]:a[i]?'照料嫩芽':'先去老树桩'):c?'换成'+layers[3-c]:'取'+layers[a[1]===1||a[2]===1?2:1];
      case 'jungle':return !i?(a[0]?'收起接雨斗':'打开接雨斗'):a[i]===stream(s,i)?'查看竹槽水流':'转动竹槽 · 缺口'+pipeLabel[stream(s,i)];
      case 'meadow':return !c?'蘸取'+dye[i]+'花粉':c===i+1?'轻抖去花粉':'授粉 · '+dye[c-1]+'与'+dye[i];
      case 'savanna':return !i?'汲满陶壶':a[i]===reedCap[i]?'端详水洼':c?'往石洼里倒水':'先去水窖汲水';
      case 'desert':return '转向'+compass[next(s,i,step)]+' · '+compass[s.key]+'面来风';
      case 'lake':return !i?(a[1]&&a[2]?shelterOnly(s)?'留苗，取苇根加固':'捧起鱼苗篓':'带一束苇根'):
        c===2?'放鱼入苇丛':s.reedOnly?'加固鱼巢':c?'种下苇根':'看浅湾';
      case 'beach':return !i?'取木桶':i===1?'舀一桶卤水':'换出晒好的盐';
      case 'sea':return i?(a[i]?'看看珊瑚':'解下缠住的渔线'):!a[0]?'循潮声找浅礁':c?'把旧线绕回木片':'听潮';
      case 'mountain':return !i?'扛一袋麦子':i===2?'转动石磨':'让风轮迎'+compass[s.key]+'风';
      case 'snow':return ['捡松果','取一撮花茶','点火煮茶'][i];
      case 'antarctic':return i?'旗尖转向'+compass[a[i]%4]:'辨认远处的水道';
      case 'academy':return '转至'+seasonNames[next(s,i,step)]+' · 当前为'+seasonNames[s.key]+'季';
      case 'cave':return '敲'+pitch[i]+'音 · 回声 '+sequence(s).map(j=>pitch[j]).join(' ');
      case 'undergrove':return !i||a[i]?'接一捧孢子':'让菌丝附在潮木上';
    }
  }
  // 纯推演。手碰到实物之前只读，离开或松开操作不会提前领到物品。
  function resolve(site,prev,now,step=1,conditions){
    const {id,i}=site,s={...prev,a:prev.a.slice()},a=s.a,c=s.load;
    // 动作开始时会预演一遍，真正接触才落档。改道不能把预演所用的缺口数组写回当前存档。
    if(prev.targets)s.targets=prev.targets.slice();
    const result={s,ok:true,changed:true},say=(text,ok=true)=>Object.assign(result,{text,ok});
    const keep=(text)=>{result.changed=false;result.s=prev;return say(text,false)};
    const wait=waitForWater(site,s);
    if(wait){result.blocked=true;return keep(wait);}
    const finish=(text=cards[id].outcome)=>{
      const follow=!!s.care;
      s.done=now;s.day=civilDay(now);s.round=rounds(prev)+1;
      if(id==='lake'&&s.reserve){
        text='留好新巢，等幼鱼自己来';delete s.reserve;delete s.reedOnly;
      }
      s.habitat={since:now,a:a.slice(),form:s.form||0,imported:!!s.imported};
      if(follow){s.load=0;delete s.care;}
      result.finished=true;
      result.first=s.award<civilDay(now);
      if(result.first)s.award=civilDay(now);
      return say(text);
    };
    const lift=where=>{
      if(shelterOnly(s)){
        s.load=1;s.reedOnly=s.reserve=true;
        return say('余苗留种，带苇根去'+where+'加固');
      }
      s.load=2;
      return say('把小鱼送到'+where);
    };
    const turn=()=>a[i]=next(s,i,step);
    s.rev++;s.last=i;s.changed=now;
    const n=pieces(id),name=j=>n[j].nm;
    // 把本次选择存到工序，而不把现实风向或日期当作操作中途会跳动的答案。
    if(s.done||s.wake){
      if(id==='snow'&&i===2){
        if(!s.done||!s.pours)return keep('茶壶已空。先捡松果可焙茶，先摘花可冷浸');
        s.pours--;result.cup=true;delete s.offer;
        return say(s.pours?'喝下花茶，壶里还剩 '+s.pours+' 杯':'喝了最后一杯，炉火还暖着');
      }
      if(!canStart(id,i))return keep('先去'+name(pairs[id][3])+' · '+pairs[id][4]);
      const weather=conditions||ecology(id,now),old=s.key,lot=rounds(prev);
      const shift=1+(lot+Math.round((weather.wind||0)*5))%3;
      s.round=lot;s.start=i;s.day=civilDay(now);s.done=0;s.count=0;s.load=0;s.care=true;
      s.code=(s.code+17+lot%5)%97;
      s.imported=!!s.offer;
      if(s.offer)s.received=s.offer;
      delete s.offer;delete s.wake;delete s.targets;delete s.grown;
      s.form=0;delete s.second;
      const open=text=>say(s.imported?'带来'+weather.goods+' · '+text:text);
      switch(id){
        case 'forest':
          s.form=i;a[i]=0;s.load=2;
          return open('剪下的枝叶可以换种苗，另一株留在原处');
        case 'jungle':{
          a[0]=0;
          // 先碰的竹槽决定水走哪面坡。引流期间合上斗，水不会凭空冒出来。
          const turn=1+(s.code%2);
          s.targets=[0,1+(a[1]-1+turn)%3,1+(a[2]+2-turn)%3];
          return open('水斗合上了。先转溪边可润溪岸，先转兰圃可荫林下');
        }
        case 'meadow':
          s.load=i+1;return open('先取'+dye[i]+'花粉，再挑一色相配');
        case 'savanna':
          // 先将前一壶水沿沟放到草根，再分新水。浅处一份，深处最多两份。
          a[1]=a[2]=0;s.load=2;
          return open('旧水已渗入草根。浅洼可留一份，树荫下能存两份');
        case 'desert':
          s.form=i;s.key=(old+(shift===3?3:1))%4;
          s.targets=a.map((_,j)=>j===i?(s.key+(step>0?1:3))%4:s.key);
          turn();
          // 若上轮风口恰好就在背风面，也要有新的风路可调。
          if(a.every((v,j)=>v===heading(s,j)))s.targets[i]=(s.key+2)%4;
          return open('风口留在'+name(i)+'，另两面迎'+compass[s.key]+'风');
        case 'lake':
          a[i]=1;s.form=3-i;s.load=1;
          return open('把这一束老苇根移到对岸去，给幼鱼遮荫');
        case 'sea':
          s.form=3-i;s.load=1;
          return open('带着藻芽去潮声海螺旁编绳，别拉动珊瑚');
        case 'beach':
          s.form=i===2?1:0;s.load=i===2?0:1;a[2]=0;
          return open(s.form?'留下一撮盐母，再去桶架提水':'带空桶去汲潮湾，这盘摊薄晒');
        case 'mountain':
          s.key=(old+shift)%4;a[2]=0;s.load=1;
          s.form=Number(s.imported);
          return open((s.form?'风干麦可磨细粉。再选一次换回整粒麦':'整粒麦可磨粗粉。再筛一次可磨细粉')+'，风轮要朝'+compass[s.key]+'面');
        case 'snow':
          s.form=i;s.load=1+i;a[0]=a[1]=a[2]=0;a[i]=1;s.pours=0;
          return open(i?'先浸花瓣，再取松果煨茶':'火种备好了，去晾茶架取花瓣焙香');
        case 'antarctic':
          s.key=(old+shift)%4;s.form=weather.tide>.5?1:3;
          if((s.key+s.form)%4===a[2]-1)s.form=4-s.form;
          s.targets=[s.key,s.key,(s.key+s.form)%4];
          return open('冰缝入口朝'+compass[s.key]+'，出口在'+compass[s.targets[2]]+'面');
        case 'academy':
          s.form=weather.tide>.5?1:3;s.targets=[old,(old+s.form)%4,(old+2)%4];
          if(s.imported)s.targets[1]=(old+4-s.form)%4;
          turn();a[1]=next(s,1,step);
          if(a.every((v,j)=>v===heading(s,j)))s.targets[2]=(a[2]+1)%4;
          return open('星盘牵动月轮。先校星，再校月，最后校日晷');
        case 'cave':
          s.form=i;s.count=1;return open('听'+pitch[i]+'音怎样折返，顺着下一道亮纹回应');
        case 'undergrove':
          s.load=a[i]||1;s.form=3-i;
          return open('老菌丝已取下，去伞下接一点新孢子');
      }
    }
    if(s.care){
      const start=s.start,n=s.count,goal=nextCare(id,s);
      const ahead=()=>keep('接下来到'+name(goal)+' · '+careAction(pieces(id)[goal],s,1));
      switch(id){
        case 'forest':
          if(!i){
            s.load=n?3-c:start===1?1:2;s.count=1;
            return say('挑了'+layers[s.load]+'。再触树桩可换，或回到'+name(start));
          }
          if(!n||i!==start)return ahead();
          a[i]=c;
          return finish((s.imported?'菌丝土盖住根部，':'')+layers[c]+'在'+name(i)+'安了家');
        case 'jungle':
          if(!i){
            if(goal)return ahead();
            a[0]=1;
            return finish((s.form===1?'竹槽引水去溪岸':'水路转向兰圃')+(s.imported?'，草毡留住了水':''));
          }
          if(!n){
            s.form=i;
            if(i===2)for(const j of [1,2])s.targets[j]=6-s.targets[j]-a[j];
          }
          s.count=1;turn();
          return say(a[i]===stream(s,i)?'竹节对上了缺口':'槽口朝'+pipeLabel[a[i]]+'，还要朝'+pipeLabel[stream(s,i)]);
        case 'meadow':
          if(!n&&i===start)return keep('还缺另一种花粉');
          if(!n||i!==goal){
            if(i===start)return keep('原来的母花要留给蜂群');
            s.second=i;s.load=i+1;s.count=1;
            return say('蘸好双色花粉，轻点'+name(3-start-i));
          }
          s.form=(start*2+Number(s.second>start)+(s.imported?1:0))%3+3;a[i]=s.form;
          return finish(name(i)+'上开出'+dye[s.form]+'色，蜂群记住了新花路');
        case 'savanna':
          if(!i)return ahead();
          if(a[i]>=reedCap[i])return keep('浅洼满了，深水留给树荫');
          a[i]++;s.load--;
          if(s.load)return say(i===2?'余水可继续喂树，也可给草雀留一汪':'草雀有水了，把余水倒在树荫下');
          s.form=a[1]?1:2;
          return finish(s.form===1?'留一洼给草雀，余水润树荫':'两份水都留给荫下的树根');
        case 'desert':case 'academy':{
          turn();
          if(id==='academy'&&i>0)a[i-1]=next(s,i-1,step);
          if(a.every((v,j)=>v===heading(s,j)))return finish(id==='academy'?'倒推的星历映出今晚的潮位':'沙纹从侧风口绕过幼苗');
          const mark=id==='academy'?seasonNames:compass;
          return say(name(i)+'指向'+mark[a[i]]+'，目标是'+mark[heading(s,i)]);
        }
        case 'lake':
          if(i!==goal)return ahead();
          if(!n){a[i]=1;s.load=0;s.count=1;return say('编好新巢了，去育苗篓看看');}
          if(n===1){s.count=2;return lift(name(3-start));}
          a[i]=2;return finish('鱼群游进'+name(i)+'的苇影里');
        case 'sea':case 'undergrove':{
          const kelp=id==='sea';
          if(i!==goal)return ahead();
          if(!n){
            s.load=kelp?2:1+(c+Number(s.imported))%3;s.count=1;
            return say(kelp?'把藻绳固定在对岸的礁脚':'孢子沾上菌丝，去另一段木头接种');
          }
          if(!kelp)a[i]=c;
          return finish(kelp?'藻绳系在'+name(i)+'，等幼鱼靠近':'两床菌丝长出不同颜色的菌伞');
        }
        case 'beach':
          if(i!==goal)return ahead();
          if(!i){s.load=1;return say('空桶在手，去汲水');}
          if(i===1){s.load=2;return say(s.form?'带卤水回去浸盐母':'去盐盘摊一层薄卤');}
          a[2]=1;return finish(s.form?'新卤养出了粗盐晶':'薄卤结成一层细盐花');
        case 'mountain':
          if(!i){
            s.form=1-s.form;s.key=(s.key+(s.form?1:3))%4;
            return say((s.form?'筛细麦，转向正风':'整粒麦，改用侧风')+' · 朝'+compass[s.key]+'面');
          }
          if(i===1){
            a[1]=(a[1]+(step>0?0:2))%4+1;
            return say(a[1]===s.key+1?'风轮拾到风了':'叶片朝'+compass[a[1]-1]+'，要迎'+compass[s.key]+'风');
          }
          if(i!==goal)return ahead();
          a[2]=1;return finish(s.form?'筛下细面粉，收起麦秸':'留下了麦香浓的粗粉');
        case 'snow':
          if(i!==goal)return ahead();
          if(i<2){a[i]=1;s.load=3;return say(s.form?'冷浸的花茶可以煨了':'松果已燃，可以焙茶了');}
          a[2]=1;s.pours=s.imported?4:3;
          return finish((s.form?'冷浸花茶':'松果焙茶')+'煮好了 · '+s.pours+' 杯');
        case 'antarctic':
          if(!i)return ahead();
          a[i]=(a[i]+(step>0?0:2))%4+1;
          if([1,2].every(j=>a[j]===heading(s,j)+1))return finish('两面旗标出了绕开浮冰的水道');
          return say('旗尖朝'+compass[a[i]-1]+'面，缺口在'+compass[heading(s,i)]+'面');
        case 'cave':{
          const song=sequence(s),notes=song.slice(0,n).concat(i);
          let count=notes.length;
          while(count&&!notes.slice(-count).every((v,j)=>v===song[j]))count--;
          s.count=count;
          if(count===song.length)return finish('洞口的回声合上了最后一拍');
          return say((count===n+1?'回声应和':'从亮纹接着来')+' · 下一声'+pitch[song[count]],count===n+1);
        }
      }
    }
    switch(id){
      case 'forest':{
        if(!i){
          s.load=c?3-c:a[1]===1||a[2]===1?2:1;
          return say('带上了'+layers[s.load]+' · 再碰树桩可换一种');
        }
        if(!c)return keep(a[i]?'嫩叶已经舒展开了':'到老树桩挑橡实或蕨芽');
        if(a[i])return keep('这里已经种下了，给另一处留一株吧');
        a[i]=c;s.load=0;
        if(!a[1]||!a[2])return say(layers[c]+'藏进落叶里了，再带一株回来');
        return finish((a[1]===1&&a[2]===2?'橡树迎光，蕨草在阴处舒展开':a[1]===a[2]?'同一种嫩芽在两处长出了不同的模样':'林窗里长出蕨草，老根旁多了一棵小树'));
      }
      case 'jungle':
        if(!i){a[0]=1-a[0];return say(a[0]?'檐下的雨水流向溪边':'接雨斗合上了')}
        if(!a[0])return keep('先打开接雨斗');
        if(i===2&&a[1]!==stream(s,1))return keep('水还没绕过溪边的竹槽');
        if(a[i]===stream(s,i))return keep('水已流向另一端');
        turn();
        if(a[i]!==stream(s,i))return say('竹槽'+pipeLabel[a[i]]+'，再转向缺口'+pipeLabel[stream(s,i)],false);
        return i===1?say('听，水流过第一道竹槽了'):finish();
      case 'meadow':{
        if(!c||c-1===i){
          s.load=c?0:i+1;return say(c?'轻抖掉了花粉':'蘸了'+dye[i]+'花粉，到别的花丛传粉');
        }
        // 让不同组合和传粉方向都能看见区别。
        a[i]=[0,3,5,4][c-1+i];s.load=i+1;
        return a.every(Boolean)?finish():say('这丛开出'+dye[a[i]]+'花 · 现在带着'+dye[i]+'花粉');
      }
      case 'savanna':
        if(!i){s.load=2;return say('陶壶装满了，能倒两次')}
        if(a[i]>=reedCap[i])return keep('这一洼已经蓄满水');
        if(!c)return keep('陶壶空了，回水窖汲水');
        a[i]++;s.load--;
        return a[1]&&a[2]===2?finish():say((a[i]===reedCap[i]?'石洼满了':'水还没到石沿')+(s.load?' · 还够倒一次':' · 陶壶空了'));
      case 'academy':case 'desert':{
        const stars=id==='academy';
        turn();if(stars&&i<2)a[i+1]=next(s,i+1,step);
        if(a.every(v=>v===s.key))return finish();
        return say(stars?seasonNames[a[i]]+'刻'+(i<2?' · '+name(i+1)+'也跟着转了':''):compass[a[i]]+'面'+(a[i]===s.key?'迎着风，沙停了':'，风沙还在穿过'));
      }
      case 'lake':{
        const stage=a[1]&&a[2]?2:1;
        if(!i){
          if(c){result.blocked=true;return keep('手里还拿着，先去'+name(guide(id,s)));}
          if(stage===2)return lift(name(first(a,(v,j)=>j&&v<2)));
          s.load=1;return say('抱起一束苇根，让幼鱼有处躲藏');
        }
        if(a[i]>=stage)return keep(stage===1?'这里已经种下苇根':'这一湾已经照看过了');
        if(c!==(s.reedOnly?1:stage))return keep(stage===1?'回育苗鱼篓取一束苇根':'浅滩有了庇护，去育苗篓看看');
        const fill=s.reedOnly?'加固了鱼巢，给幼鱼留个缺口':stage===1?'苇根站稳了':'小鱼游向苇丛';
        a[i]=stage;s.load=0;delete s.reedOnly;
        return a[1]===2&&a[2]===2?finish():say(fill);
      }
      case 'beach':
        if(i!==c)return keep('先到'+name(c));
        if(!i){s.load=1;return say('提起木桶，往潮汐退去的地方走')}
        if(i===1){s.load=2;return say('木桶里装满了卤水，去换下结晶的旧盘')}
        a[2]=1;s.load=0;return finish();
      case 'sea':
        if(!i){
          if(a[1]&&a[2]){s.load=0;return finish('旧线绕成拟饵，浅礁松开了')}
          a[0]=1;return say(c?'另一侧还有一段渔线':'海风里飘着断线，东西两处浅礁都要看看');
        }
        if(a[i])return keep('这里的珊瑚已经松开了');
        a[i]=a[0]=1;s.load++;
        return say(c?'把两段旧线带回海螺旁':'松开一段断线，去另一边看看');
      case 'mountain':
        if(!i){a[0]=1;s.load=1;return say('扛起一袋麦子 · '+compass[s.key]+'面来风')}
        if(i===1){
          if(a[1]===s.key+1)return keep('风轮正迎着风');
          a[1]=((a[1]+(step>0?0:2))%4)+1;
          return say('叶片朝'+compass[a[1]-1]+(a[1]===s.key+1?'，转起来了！':'，要迎着'+compass[s.key]+'风'));
        }
        if(!a[0])return keep('先去山路上取一袋麦子');
        if(a[1]!==s.key+1)return keep('风轮还带不动石磨');
        s.load=0;a[2]=1;return finish();
      case 'snow':
        if(!i||i===1){
          a[i]=1;s.load=a[0]+a[1]*2;return say(i?'用纸包好花茶':'收好几枚干松果');
        }
        if(!a[0]||!a[1])return keep('还缺'+(!a[0]?'引火用的松果':'晾好的花茶'));
        a[2]=1;s.load=0;s.pours=3;return finish('花茶煮好了，靠近茶炉再按 E 倒一杯');
      case 'antarctic':
        if(!i){a[0]=1;return say('浮冰之间露出一条水道，在'+compass[s.key]+'边')}
        if(!a[0])return keep('到观测架看出海方向');
        a[i]=(a[i]+(step>0?0:2))%4+1;
        return a[1]===s.key+1&&a[2]===s.key+1?finish():say('旗尖指向'+compass[a[i]-1]+' · 水道在'+compass[s.key]+'边');
      case 'cave':{
        const song=sequence(s);
        const good=i===song[s.count];
        s.count=good?s.count+1:(i===song[0]?1:0);
        if(s.count===song.length)return finish();
        return say((good?pitch[i]+'音响了':'换了调，从低音起')+' · 下一拍 '+pitch[song[s.count]]+'音',good);
      }
      case 'undergrove':
        if(!i||a[i]){s.load=i+1;return say('孢子落在掌心里，找一段潮木')}
        if(!c)return keep('手里没有孢子，在发光的菌伞下接一点');
        a[i]=c;s.load=0;
        return a[1]&&a[2]?finish(c>1?'第二片菌丛继承了新菌丝的微光':undefined):say('新菌床也能接孢子，试试把它传到另一边');
      default:return keep('');
    }
  }
  function playTone(i){
    const ac=PP.audio?.instrument?.();
    if(!ac||PP.F?.hushed?.())return;
    const freq=[261.63,329.63,392][i];
    for(const [ratio,decay,level] of [[1,.86,.072],[2.72,.25,.018],[4.1,.14,.006]]){
      const at=ac.currentTime,o=ac.createOscillator(),g=ac.createGain();
      o.type='sine';o.frequency.value=freq*ratio;
      g.gain.setValueAtTime(.0001,at);g.gain.exponentialRampToValueAtTime(level,at+.009);
      g.gain.exponentialRampToValueAtTime(.0001,at+decay);
      o.connect(g).connect(ac.destination);o.start(at);o.stop(at+decay+.02);
    }
  }
  function use(site,rev,pet,step=1,conditions){
    if(!via(site)||PP.isle?.dest?.()!==site.id)return null;
    return settle(site,rev,pet,step,conditions);
  }
  // 验证所在层、选择的簇和计算结果版本。到达与离开之间不得凭旧坐标结算第二遍。
  function atDepth(L,pin,choice,pet){
    const room=chambers[choice?.id];
    if(!room||L?.id!==room.id||pin?.i!==room.i||L.pins[room.i]!==pin)return null;
    const site=below[choice.id][choice.i];
    if(!site||!choice.site||!Number.isInteger(choice.code)||!Number.isInteger(choice.revision)||
      choice.site!==L.craftData?.sites?.[site.i]||PP.isle?.dest?.())return null;
    return settle(site,choice.revision,pet,1,null,choice.code);
  }
  function settle(site,rev,pet,step,conditions,code){
    const now=Date.now(),id=site.id;
    const e=PP.econ.E(),prev=state(id,now);
    if(prev.rev!==rev||code!=null&&prev.code!==code)return null;
    const result=resolve(site,prev,now,step,conditions);
    if(result.changed){
      const {gift}=cards[id];
      const seed=site.craft&&result.first&&PP.LIFE?.rareAt?.(id);
      const sample=seed&&!e.samples?.[seed]&&'r_'+seed;
      if(sample&&sample!==gift&&!PP.econ.fits(sample))return {text:'先给行囊腾个位置',ok:false};
      if(result.first&&gift&&!PP.econ.give(gift))return {text:'先给行囊腾个位置',ok:false};
      (e.fieldwork||={})[id]=result.s;
      if(result.cup&&Number.isFinite(pet?.n?.thirst))pet.n.thirst=Math.min(100,pet.n.thirst+16);
      if(result.first||result.finished&&canals.has(id))
        PP.BIOME?.habitat(site.craft?'home':id,canals.has(id)?result.s.habitat:null,!!result.first);
      if(result.first){
        if(site.craft){
          if(sample){
            // 花与菌的首作本身已经是一份种苗。潮木另有青苔球，取样仅一次。
            if(sample!==gift){
              PP.econ.give(sample);
              result.text+=' · 在湿木上取下'+PP.econ.ITEMS[sample].name;
            }
            (e.samples||={})[seed]=true;
          }
          if(id==='undergrove')PP.CIV?.learn?.('logshroom');
          const find=PP.econ.findDepth?.(id,result.s);
          if(find){
            result.found=find[0];
            result.text+=' · '+({meadow:'从花茎间拾到',undergrove:'在老根下找到',cave:'从石脚边捡起'})[id]+find[1];
          }
        }
        PP.journal?.note('work',{verb:'fieldwork',place:id,pet,id:gift||undefined,found:result.found});
        if(gift)result.text+=' · '+PP.econ.ITEMS[gift].name+' 已收好';
        else result.text+=' · 找到了更好的下钩处';
      }
      PP.save?.soon();
    }
    if(id==='cave')playTone(site.i);
    const target=guide(id,result.s);
    if(target>=0&&site.i!==target)result.to=pieces(id)[target].nm;
    return result;
  }
  const fishing=id=>['lake','sea','antarctic'].includes(id)&&rounds(data()?.[id])>0;
  function fishingRate(id,now=Date.now(),e=data(),cast){
    if(!['lake','sea','antarctic'].includes(id)||!rounds(e?.[id]))return 1;
    const {habitat:h,phase,rain,tide,margin:m}=ecology(id,now,e);
    if(!h)return .78;
    // 鱼道的效用跟已经成活的那一窝走。换巢、重编藻绳和调旗中途不会清空它。
    const flow=id==='lake'?rain:id==='sea'?tide:(h.form===3?1-tide:tide);
    const base=.78-.025*phase-.043*flow-(h.imported?.04:0);
    if(!m)return base;
    // 对整片水域取均值，桌面像素不是浮漂的世界坐标。实景则找两岸的衣食带，
    // 鱼巢中心留给幼鱼，成鱼在外缘觅食。稀缺时不再缩短等候，仍走原渔获保护。
    const [_,left,right]=m.levels;
    let near=.29+.68*(left+right)*.5;
    if(!cast?.desktop&&Number.isFinite(cast?.u)&&Number.isFinite(cast?.v)){
      near=0;
      for(const i of [1,2]){
        const {wu,wv}=pieces(id)[i];
        const d=Math.hypot(cast.u-wu,cast.v-wv);
        const edge=Math.min(1,Math.max(0,(d-.79)/.86),Math.max(0,(7-d)/3.87));
        near=Math.max(near,edge*(.35+.65*m.levels[i]));
      }
    }
    return 1-(1-base)*near*m.activity;
  }
  const active=(site,s)=>s.last===site.i&&s.changed>0;
  function list(id){
    const s=state(id),goal=guide(id,s);
    return sites(id).map(site=>{
      const current=goal===site.i,returning=!!s.done&&pairs[id][3]===site.i;
      return {u:site.u,v:site.v,t:(current?'› ':returning?'◇ ':'')+site.nm,site,kind:'field',current,returning};
    });
  }
  PP.FIELDWORK={book,sites,byPk,via,state,make,guide,action,resolve,use,signal,list,sequence,stream,fishing,fishingRate,active,
    compass,seasonNames,dye,heading,revisit,ecology,exchange,pieces,cards,chambers,atDepth};
  (PP.geometryModules||={}).fieldwork=fieldwork;
})();
