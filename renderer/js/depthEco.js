// 崖下七个主层经同一条溪水串联，共用林间泉下游的水、冲沙和养分。打开场景不会结算。
// 各层自己的水窝、拦沙石、枯叶、菌床都入账；小时步从下往上算，一次只过一道岩坎。
(function(){
  'use strict';
  const P=window.PP,{max,min,exp,abs}=Math;
  // index 是留档和几何编号，order 才是下泄次序。3 是鸣风峡末端的过路水，不另占库存。
  const ids=['canopy','wind','grotto','spill','meadow','fen','hearth','vortex'];
  const order=[4,0,1,5,2,6,7],tier=[2,3,5,3.5,1,4,6,7];
  const index=id=>Number.isInteger(id)?id:ids.indexOf(id);
  const cap=[.52,.42,.97,0,.44,.814,.59,.89],cover=[.34,.263,.238,0,.316,.372,.225,.246];
  const home=[.066,.057,.054,0,.058,.075,.036,.054],berry=[.073,.057,.037,0,.071,.058,.044,.042];
  const blockage=[.031,.039,.037,0,.024,.011,.021,.023],nest=[.046,.036,.057,0,.034,.047,.032,.035];
  const baseFlow=[.266,.477,.155,0,.39,.317,.37,.244],conduct=[.63,.18,.63,0,.51,.21,.49,.57];
  const births=[.163,.57,.061,0,.281,.124,.128,.032];
  const fields=['soil','leaf','plant','fruit','flower','sprout','animals','sticks','dust'];
  const clamp=x=>min(1,max(0,x)),limited=(x,k)=>x/(x+k);
  function debit(q,k,n){
    const d=min(max(0,n),q[k]);
    q[k]-=d;return d;
  }
  const shift=(q,k,to,n)=>{const a=debit(q,k,n);q[to]+=a;return a;};
  function settle(s,slot){
    const old=s.depths;
    if(old?.v===2)return old;
    const D={v:2,slot:old?.slot??slot,layers:Array(8).fill(null)};
    // 保留原有三层全部存量、生态和时间，缺的层只能向主岛借出一部分现存料。
    // 即使在极端干旱的旧档，也不能一次掏空根区和主河滩，更不能用固定初值补给。
    const share=(k,f,want)=>min(1,s[k]*f/(old?want[1]:want[0]));
    const litter=share('fallen',.795,[4.285,1.918]),rock=share('bank',.902,[.778,.302]);
    const sand=share('mud',.723,[.019,.009]),water=share('aquifer',.31,[3.037,1.789]);
    for(const i of order){
      if(old?.layers?.[i]){D.layers[i]=old.layers[i];continue;}
      const seed=P.WATERSHED.random(s.seed,0,94+i),r=.865+.216*seed;
      const plant=i>3?.628*r:r;
      const take=n=>debit(s,'fallen',n*plant*litter);
      const q={water:debit(s,'aquifer',cap[i]*(.46+.23*seed)*water),flow:0,
        stone:debit(s,'bank',(i>3?.049+.013*seed:.086+.055*seed)*rock),
        bar:debit(s,'bank',blockage[i]*r*rock),mud:debit(s,'mud',.0027*r*sand),rim:0,
        wind:births[i],air:.793,heat:(i===6?25:i===7?7:14)+2*seed,mist:.523,
        leaf:take(.239),soil:take(.225),plant:take(.173),flower:take([1,4,7].includes(i)?.038:.013),
        fruit:take(.042),sprout:0,dust:0,animals:take(.034),sticks:take(.008)};
      if(i===5){q.pad=debit(q,'water',q.water*.048);q.brood=debit(q,'fruit',q.fruit*.286);}
      if(i===6){q.ash=debit(q,'leaf',q.leaf*.112);q.kiln=clamp(q.sticks*48);}
      if(i===7)q.eddy=clamp(q.water*.53);
      D.layers[i]=q;
    }
    return s.depths=D;
  }
  function balance(s){
    let water=0,nutrients=0,sediment=0;
    for(const q of s.depths.layers){
      if(!q)continue;
      water+=q.water+(q.pad||0);nutrients+=(q.brood||0)+(q.ash||0);
      sediment+=q.bar+q.stone+q.mud+q.rim;
      for(const key of fields)nutrients+=q[key];
    }
    return {water,nutrients,sediment};
  }
  const shelter=(q,i)=>clamp((i===2||i===4||i===6||i===7?q.rim:q.sticks)/nest[i]);
  const open=(q,i)=>1-clamp(q.bar/blockage[i]);
  const dark=i=>i===2||i>5;
  function life(q,i,d,light){
    const shade=shelter(q,i),wet=clamp(q.water/cap[i]),deep=dark(i),wind=i===1;
    // 冷泉浮游群和热泉菌带的适温不同，不能套用地表菜地的 17 度生长峰。
    const optimum=i===7?8.2:i===6?24:i===2?14:17;
    const warm=clamp(1-abs(q.heat-optimum)/(deep?15:25)),thrive=clamp((wet-.079)*1.83)*warm;
    const canopy=clamp(q.plant/cover[i]),sun=deep?.77:light?.43+.64*warm:.088;
    // 叶片先成为腐殖层。最深处的菌毯没有光合作用，受漂来的腐叶和溶氧限制。
    shift(q,'leaf','soil',q.leaf*(.025+(.117+.22*deep)*thrive)*d);
    const germinate=debit(q,'sprout',q.sprout*(.32+.97*thrive)*d);
    const alive=germinate*thrive*(1-.7*canopy);q.plant+=alive;q.soil+=germinate-alive;
    const shelterAir=deep?.42+.58*q.air:i===4?.93+.239*shade:1;
    const growth=(.005+q.plant*.143)*sun*shelterAir*thrive*limited(q.soil,.052)*(1-canopy);
    shift(q,'soil','plant',growth*d);
    const fade=(.009+(1-thrive)*.019)*max(0,q.plant-.028);
    shift(q,'plant','leaf',fade*d);
    const buds=(deep?.023:.049)*sun*thrive*max(0,q.plant-.046)*clamp(1-q.flower/.063);
    shift(q,'plant','flower',buds*d);
    const flower=q.flower,visit=clamp(q.animals/home[i]);
    const pollinate=wind?.093+.365*q.wind+.127*visit:.097+.31*visit;
    shift(q,'flower','fruit',flower*pollinate*d*thrive*clamp(1-q.fruit/berry[i]));
    shift(q,'flower','leaf',flower*(.027+.133*(1-warm))*d);
    // 食果小兽带走种子，崖燕从草巢育雏，暗河中的浮游生物借菌丝和水底碎屑为生。
    const meals=q.animals*(.013+.162*thrive)*limited(q.fruit,.013)*d;
    const ate=debit(q,'fruit',meals),gain=ate*(.137+.27*shade)*clamp(1-visit);
    const disperse=ate*(i===0||i===4?.27:.083);q.sprout+=disperse;q.animals+=gain;
    q.soil+=ate-gain-disperse;
    shift(q,'fruit','leaf',q.fruit*(.018+.056*(1-warm))*d);
    shift(q,'animals','soil',max(0,q.animals-.008)*(.007+.011*(1-shade)+.025*(1-thrive))*d);
    shift(q,'sticks','leaf',q.sticks*(.047+.071*q.wind)*d);
    if(i===0||wind||i===5)shift(q,'leaf','sticks',q.leaf*visit*.012*clamp(1-shade)*d);
  }
  // 芦茎和湿苔只延缓水的去向。白天蒸腾进总蒸发账，入夜和退水时缓慢回滴。
  function marsh(q,d,light,b,humid,shade,hot){
    const store=clamp(q.pad/.089);
    shift(q,'water','pad',q.water*(.056+.208*shade)*(1-store)*d);
    const amount=debit(q,'pad',q.pad*(.036+.51*hot)*(light?1:.13)*d);
    b.water.evap+=amount;
    shift(q,'pad','water',q.pad*(.38+.763*(1-humid))*d);
    const hatch=clamp(q.air*humid*(1.257+.44*shade));
    // 成虫的体量和吃到的食物共同限制卵量。没有母群的空沼不会由一片果实生出虫卵。
    const laying=hatch*clamp(1-q.brood/.011)*(.52+.74*shade)*limited(q.animals,.008);
    shift(q,'animals','brood',q.animals*.062*laying*d);
    shift(q,'fruit','brood',q.fruit*.194*laying*d);
    shift(q,'brood','animals',q.brood*(.074+.32*hatch)*clamp(1-q.animals/home[5])*d);
    shift(q,'brood','soil',q.brood*(1-hatch)*.217*d);
    return store;
  }
  // 居民在白天重新窑烧碎陶。枯枝、炭灰各自在养分账里，陶坯和碎陶则由矿砂支付。
  function kiln(q,d,light,steam){
    if(light){
      shift(q,'leaf','sticks',min(.0058,q.leaf*.15)*clamp(1-q.sticks/.018)*d);
    }
    const fuel=debit(q,'sticks',q.sticks*(.55+.72*light+.81*clamp(q.kiln))*d);
    q.ash+=fuel;
    q.kiln+=(clamp(fuel/(.015*d))-q.kiln)*(1-exp(-d*6.23));
    shift(q,'stone','rim',q.stone*.166*q.kiln*d);
    shift(q,'ash','soil',q.ash*(.031+.121*steam)*d);
    // 温泉析出的晶壳来自本层悬沙，水少时补得更慢。
    shift(q,'mud','bar',q.mud*clamp(1-q.bar/blockage[6])*steam*.46*d);
  }
  function gyre(q,d,volume,exposed,shade){
    const swirl=clamp((.074+.53*volume+.481*exposed)*(1-.72*shade));
    q.eddy+=(swirl-q.eddy)*(1-exp(-d*9.18));
    // 弱旋流让一部分浮游物停留在洄湾。转速过高时浮游物被打散，食物落向深口。
    const broth=q.air*clamp(q.water/cap[7])*clamp(1-q.flower/.021)*limited(q.soil,.032);
    shift(q,'soil','flower',(.001+.0029*q.eddy)*broth*d);
    shift(q,'flower','dust',q.flower*(.022+.197*q.eddy)*d);
    shift(q,'dust','fruit',q.dust*(.28+.93*q.air)*clamp(1-q.fruit/berry[7])*d);
    shift(q,'dust','soil',q.dust*(.063+.273*q.eddy)*d);
  }
  // 同一口井回用坡上截留的雨水。风弱、土干或浅畦淤塞时回用量下降，溢流始终下泄。
  function lift(wind,wet,channel){
    return clamp((wind-.018)*5.612)*clamp(wet*1.47)*(.27+.73*channel);
  }
  function step(b,s,c,d,light,run,cargo,plume){
    if(s.depths?.slot>=b.slot||!(d>0&&d<=1/24))return;
    const D=settle(s,b.slot-b.sky.length),L=D.layers;
    // 只取这一小时新进入下泄队列的支流。其余沿原河道直接流走，绝不反复抽取积存量。
    const first=L[order[0]];
    first.water+=debit(s,'run',run*.68);
    first.mud+=debit(s,'plume',plume*.68);
    first.soil+=debit(s,'cargo',cargo*.68);
    // 顺坡离开林地的落叶。根边的枯叶越少，真正落进天坑的也越少。
    const litter=debit(s,'fallen',min(max(0,s.fallen-.35)*.0053,.037)*(.67+.19*c.wind+min(1,s.flow*.016))*d);
    first.leaf+=litter;
    const heat=clamp((c.T+7)/33),hours=d*24;
    for(let k=order.length-1;k>=0;k--){
      const i=order[k],q=L[i],to=L[order[k+1]],deep=dark(i),wind=i===1;
      const exposed=open(q,i),shade=shelter(q,i),rain=clamp(c.rain/8),humid=clamp(q.water/cap[i]);
      const pad=i===5?marsh(q,d,light,b,humid,shade,heat):0;
      if(i===6)kiln(q,d,light,humid);
      const localWind=deep?(i===2?.06+.19*L[1].wind:.03+.084*L[2].wind):
        wind?.25+.21*c.wind+.574*exposed:i===5?.076+.314*L[1].wind:.08+.203*c.wind;
      q.wind+=(clamp(localWind)-q.wind)*(1-exp(-hours*.643));
      const rock=i===7?9-3.3*exposed+1.4*L[6].kiln:
        i===6?20+6.32*exposed+4.16*q.kiln:
        deep?12+.126*c.T:wind?.68*c.T+5+5.37*exposed:i===5?4+.646*c.T-2.31*pad:1+.913*c.T-1.7*c.sun;
      q.heat+=(rock-q.heat)*(1-exp(-hours*(deep?.066:.169)));
      const fog=.16+.38*humid+.27*rain+.18*clamp(s.cover)-q.wind*.249+.327*pad+(i===6?.32*humid*exposed:0);
      q.mist+=(clamp(fog)-q.mist)*(1-exp(-hours*.252));
      const loss=debit(q,'water',q.water*(.005+.039*heat+.057*q.wind)*(deep?.112:light?1:.29)*d);
      b.water.evap+=loss;
      // 在坡地，挖出的是沿等高线截留雨水的浅畦。下层自然沟渠的疏通才加快排水。
      const rate=i===4?.47*(1-.39*exposed)*(1-.22*lift(q.wind,humid,exposed)):baseFlow[i]+conduct[i]*exposed;
      const drained=debit(q,'water',q.water*(1-exp(-rate*d))*(1-.213*shade)+max(0,q.water-cap[i])*(1-exp(-12*d)));
      q.flow=drained/d;
      const v=clamp(q.flow/.32),crowd=clamp(q.mud/.026);
      if(i===7)gyre(q,d,v,exposed,shade);
      const oxygen=clamp(.263+.419*humid+.32*v-.314*crowd+.185*shade+(i===7?.154*q.eddy:0));
      q.air+=(oxygen-q.air)*(1-exp(-hours*.267));
      life(q,i,d,light);
      // 水带走细沙、腐叶与可溶物；石舌渐渐沉积堵塞。激流会卷走一部分旧护岸。
      const erode=q.stone*(.0012+.0094*v)*d;
      shift(q,'stone','mud',erode);
      shift(q,'stone','bar',(.042+.058*(wind?q.wind:v))*exposed*d*q.stone);
      shift(q,'rim','stone',q.rim*(.018+.173*v*v)*d);
      shift(q,'mud','stone',q.mud*(.23+.484*shade)*d);
      const washed=drained/max(.003,q.water+drained);
      const mud=debit(q,'mud',q.mud*washed*(.96-.614*shade));
      const leaf=debit(q,'leaf',q.leaf*washed*(.27-.159*shade));
      const air=wind?debit(q,'flower',q.flower*.111*q.wind*d)+debit(q,'dust',q.dust*(1-exp(-hours*(.21+.63*q.wind)))):
        i===7?debit(q,'dust',q.dust*washed*q.eddy*.62):0;
      const soil=debit(q,'soil',q.soil*washed*.112);
      if(to){
        to.water+=drained;to.mud+=mud;to.leaf+=leaf+air;to.soil+=soil;
      }else{
        s.run+=drained;s.plume+=mud;s.cargo+=leaf+soil+air;
      }
    }
    D.slot=b.slot;
  }
  const works=[
    [['rill','疏开苔沟'],['sow','把落果埋进湿苔'],['brushwood','堆拢枯枝']],
    [['vent','挪开风口碎石'],['pollen','轻摇花穗'],['weave','把草茎编进巢托']],
    [['sluice','疏通暗河落枝'],['mulch','翻松腐叶菌床'],['shelve','把碎石垒成浅湾']],
    [],
    [['ridge','顺坡开浅畦'],['brush','给野花传粉'],['rot','把朽木翻进土里']],
    [['reeds','扶起倒伏的芦苇'],['wick','把苔垫挪到浅水边'],['hatch','拨开卵床上的浮叶']],
    [['crust','松开泉眼的晶壳'],['fire','添枯枝续窑火'],['ash','把冷灰拌进菌土']],
    [['seep','疏开冷泉石缝'],['skim','分散挤在洄湾的浮游群'],['shoal','把沉砂拢成浅脊']]
  ];
  function blocked(q,i,verb){
    switch(verb){
      case 'rill':case 'vent':case 'sluice':case 'crust':case 'seep':
        return q.bar<blockage[i]*.472?'这一段已经通了，等雨水和碎石慢慢改变它。':
          i!==1&&q.water<.017?'水脉太浅，等上游滴水汇进来。':'';
      case 'sow':return q.fruit<.008?'树下还没有熟透的落果。':q.sprout>.022?'等先前的种子扎根。':q.water<.046?'苔面发干，等雨落下来。':'';
      case 'brushwood':case 'weave':
        return q.leaf<.013?'能用的枯枝草茎还不够。':q.sticks>nest[i]*.78?'这里的窝已经很牢了。':'';
      case 'pollen':return q.flower<.0046?'花穗还没攒够花粉。':q.wind<.162?'风停了，花粉飞不远。':'';
      case 'mulch':return q.leaf<.017?'等上游再漂来些腐叶吧。':q.air<.181?'水里有些闷，先让暗河流起来。':'';
      case 'shelve':return q.stone<.024?'能挪动的石头不够了。':q.rim>nest[i]*.719?'浅湾已经能拦住细沙了。':'';
      case 'ridge':return q.bar<.007?'坡面已松开，等新土淤上来。':q.rim>.028?'这几道浅畦已经能接住雨水。':'';
      case 'brush':return q.flower<.005?'还有花苞没开。':q.fruit>berry[i]*.9?'花枝已经挂满果子了。':'';
      case 'rot':return q.leaf<.018?'地面还没积够朽木。':'';
      case 'reeds':return q.leaf<.012?'芦苇丛已经理过了。':q.sticks>nest[i]*.76?'芦苇已经能挡住水流了。':'';
      case 'wick':return q.water<.05?'浅滩退水了。':q.pad>.052?'湿苔已经吸饱了水。':'';
      case 'hatch':return q.water<.06||q.air<.24?'等浅滩重新透气。':
        q.brood<.00098?'卵床里还没有成熟的虫卵。':q.leaf<.009?'卵床已经露出来了。':'';
      case 'fire':return q.leaf<.007?'窑边没有可用的枯枝了。':q.stone<.002?'这炉已经没有待烧的碎陶。':q.sticks>.008?'窑里还有柴，先让它慢慢烧吧。':'';
      case 'ash':return q.ash<.0037?'还要等一炉灰冷下来。':'';
      case 'skim':return q.water<.052?'洄湾太浅，浮游物躲进了石缝。':q.flower<.004||q.dust>.011?'浮游群已经散开了。':'';
      case 'shoal':return q.stone<.011?'沉砂还没积起来。':q.rim>.024?'浅脊已经把旋流挡在外面了。':'';
      default:return '这里用不上这个动作。';
    }
  }
  function describe(v){
    if(v.index===3)return v.flow>.57?'崖口挂着细瀑，水正往云沼台流去。':'石缝里传来下一层的水声。';
    if(v.index===4)return v.wet<.183?'田畦见了底，坡背还有些潮土。':
      v.food>.632?'坡地结了果，熟透的几颗落在朽木旁。':v.bloom>.25?'野花开过斜坡，蜂群正绕着花蕊飞。':v.pump>.233?'风车舀起井水，一股股送回浅畦。':'雨水顺着浅畦渗进土里。';
    if(v.index===5)return v.wick>.534?'湿苔含着水，芦苇梢头起了雾。':
      v.larvae>.368?'芦苇影里有幼虫贴着水面游过。':'几片浮叶停在卵床边。';
    if(v.index===6)return v.heat>.537?'窑膛烧得正旺，有一炉碎陶在回火。':
      v.mineral>.67?'泉眼结出一层薄晶，热气从边缘冒出来。':'热泉旁还能闻到窑灰的气味。';
    if(v.index===7)return v.eddy>.546?'冷泉正顺着石壁打旋，细砂越过了浅脊。':
      v.glow>.156?'浮游物聚在洄湾，微光沿水面散开。':'沉砂落进了背流的浅滩。';
    if(v.wet<.14)return ['石槽里只剩断续的滴水。','风把花穗吹得发干。','岩缝的水很浅，菌光也淡了。'][v.index];
    if(v.silt>.67)return ['沟里夹着碎叶和黄沙。','水里浮着上层冲下来的泥。','泥沙漫过了菌床，浅湾里还有清水。'][v.index];
    if(v.flow>.72)return ['细流沿着树根落进下方的峡口。','水越过了石脊，流向更深的暗处。','暗河送来一阵凉意。'][v.index];
    if(v.index===0)return v.food>.38?'熟果落在苔上，小兽沿树根找过来。':'树冠还在往下滴水。';
    if(v.index===1)return v.wind>.581?'热风带着细小的花粉，顺崖壁打了个弯。':'风翼在崖壁的草巢边绕行。';
    return v.glow>.32?'菌丝的微光映着缓缓流过的水。':'星点散在背流的浅湾里。';
  }
  const waiting='还在核对离开时的雨水，稍后再来。';
  function read(id){
    const place=index(id),i=place===3?1:place;
    if(!ids[i])return null;
    const b=P.BIOME?.world?.(),D=b?.sites?.home?.depths,q=D?.layers?.[i];
    const pending=(P.METRO?.pending?.()||0)>0;
    const v={id:ids[place],index:place,tier:tier[place],ready:!!q&&!pending,pending,slot:D?.slot??-1,
      wet:0,flow:0,mist:0,cover:0,food:0,fauna:0,bloom:0,glow:0,shelter:0,silt:0,air:0,wind:0,
      channel:0,pollen:0,shoots:0,litter:0,humus:0,mineral:0,larvae:0,heat:0,fuel:0,ash:0,wick:0,bed:0,eddy:0};
    if(q){
      v.wet=clamp(q.water/cap[i]);v.flow=clamp(q.flow/.423);v.mist=q.mist;
      v.cover=clamp(q.plant/cover[i]);v.food=clamp(q.fruit/berry[i]);
      v.fauna=clamp(q.animals/home[i]);v.bloom=clamp(q.flower/.044);v.shelter=shelter(q,i);
      v.channel=open(q,i);v.pollen=clamp(q.dust/.009);v.shoots=clamp(q.sprout/.024);
      v.litter=clamp(q.leaf/.28);v.humus=clamp(q.soil/.41);
      v.silt=clamp(q.mud/max(.016,q.water*.072));v.air=q.air;v.wind=q.wind;
      if(i===4)v.pump=lift(v.wind,v.wet,v.channel);
      v.mineral=clamp(q.bar/blockage[i]);v.heat=i===6?q.kiln:clamp((q.heat+7)/42);
      if(i===5){v.wick=clamp(q.pad/.089);v.larvae=v.fauna;v.bed=clamp(q.brood/.004);}
      if(i===6){v.ash=clamp(q.ash/.021);v.fuel=clamp(q.sticks/.016);}
      if(i===7)v.eddy=q.eddy;
      v.glow=i===7?clamp((.37*v.fauna+.38*v.bloom+.57*v.pollen)*(.46+.58*v.air)*(1-.662*v.silt)):
        i===2?clamp((.37*v.cover+.41*v.fauna+.22*v.food)*(.5+.5*q.air)*(1-.64*v.silt)):0;
    }
    v.line=v.ready?describe(v):waiting;
    v.actions=works[place].map(([verb,label])=>{
      const why=v.ready?blocked(q,i,verb):waiting;
      return {verb,label,can:!why,why};
    });
    return v;
  }
  function act(id,verb){
    const owner=P.G?.save,i=index(id);
    if(!owner||!ids[i])return {ok:false,line:'先到崖下找一处落脚点。',state:null};
    P.worldTime?.resume?.();
    const state=read(i),action=state.actions.find(a=>a.verb===verb);
    if(owner!==P.G?.save||!action?.can)return {ok:false,line:action?.why||'这里用不上这个动作。',state};
    const q=P.BIOME.world().sites.home.depths.layers[i];
    let line,amount;
    switch(verb){
      case 'rill':case 'vent':case 'sluice':case 'crust':case 'seep':{
        // 原地挪动石块，细沙仍在上游；下一个实际水文步才会往下层传播。
        amount=debit(q,'bar',q.bar*.86);
        const mud=amount*(i===1?.016:.083);
        q.mud+=mud;q.stone+=amount-mud;
        if(i===1)q.wind+=.38*(1-q.wind);
        line=i===6?'晶壳松动了，热泉透过泉眼冒出来。':i===7?'冷泉重新汇进了旋流。':
          ['水开始越过石坎，顺着苔沟向下滴。','碎石挪开了，一阵暖风从侧谷吹过。','落枝下的碎石松开了，水往暗河深处流去。'][i];
        break;
      }
      case 'sow':
        amount=shift(q,'fruit','sprout',.008);line='种子埋进了湿苔。过一阵来看看新芽。';break;
      case 'brushwood':case 'weave':
        amount=shift(q,'leaf','sticks',.013);line=i?'草茎卡进了巢托，穿堂风小了些。':'枯枝挡住了水流，落叶能在这里多留一会儿。';break;
      case 'pollen':{
        amount=debit(q,'flower',.0046);
        const drift=amount*(.19+.37*q.wind);q.dust+=drift;q.fruit+=amount-drift;
        line='一阵花粉落在旁边的花穗上，余下的随风飘入岩隙。';break;
      }
      case 'mulch':
        amount=shift(q,'leaf','soil',.017);
        line='翻开的腐叶贴住了菌丝，水会把养分慢慢带进去。';break;
      case 'shelve':
        amount=shift(q,'stone','rim',.024);
        line='小石头隔出了一汪缓水，细沙在外侧沉下去。';break;
      case 'ridge':amount=shift(q,'bar','rim',.007);line=lift(q.wind,q.water/cap[i],open(q,i))>.149?'疏通浅畦，风车提上来的水能流到田里了。':'畦沟浅浅地绕过坡面，雨水有了落脚处。';break;
      case 'brush':{
        amount=debit(q,'flower',.005);
        const seed=amount*(.19+.47*q.air);q.sprout+=seed;q.fruit+=amount-seed;
        line='花粉沾上另一朵花，种子会在坡上扎根。';break;
      }
      case 'rot':amount=shift(q,'leaf','soil',.018);line='潮湿的木屑翻进了土里。';break;
      case 'reeds':amount=shift(q,'leaf','sticks',.012);line='苇茎重新交错在一起，水流轻了些。';break;
      case 'wick':amount=shift(q,'water','pad',.033);line='苔垫慢慢吸满了水，退水时还能回滴。';break;
      case 'hatch':
        shift(q,'leaf','sticks',.009);amount=shift(q,'brood','animals',.00098);
        line='浮叶挪到了苇边，初生的小虫钻出了卵床。';break;
      case 'fire':amount=shift(q,'leaf','sticks',.007);line='枯枝搭进窑膛，等火透了再拢冷灰。';break;
      case 'ash':amount=shift(q,'ash','soil',.0037);line='冷灰拌进菌床，水会带走一部分养分。';break;
      case 'skim':amount=shift(q,'flower','dust',.004);line='拥在一起的细小浮游物沿着水流散开了。';break;
      case 'shoal':amount=shift(q,'stone','rim',.011);line='细砂拢出浅脊，洄湾里慢慢静了下来。';break;
    }
    P.save?.soon?.();return {ok:true,line,amount,state:read(i)};
  }
  P.DEPTH_ECO={read,act,ids,tier,order:[4,0,1,3,5,2,6,7],flowOrder:order,step,settle,balance};
})();
