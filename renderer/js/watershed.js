// 岛上的小流域。每份存档各自生长，只有世界时钟能推进。以同等集水样地的水深和
// 可循环养分当量记账，不把花、鱼、土的显示数量直接相加。单位和边界见 docs/B9群岛生态.md。
(function(){
  'use strict';
  const P=window.PP;
  const {min,max,abs,floor,imul}=Math;
  const clamp=x=>min(1,max(0,x)),lim=(x,k)=>x/(x+k);
  // 高岸的泉塘和坡地各有蓄水量。最后一列指汇入海面后受影响的河口、潮滩或礁坪，
  // 不向另一座高岛倒灌。大洋、蒸发、冰川外排等越过样地边界的通量单独入账。
  //                 植被量  遮阴  降水截留  岩隙来水  水域  沿海流向   漂流天数
  const profiles={
    home:       [ 68, .52, 1.00, 1.23, 1.0, 'metro', 1.8],
    farm:       [ 72, .24,  .98,  .99, .24, 'metro', 2.6],
    orchard:    [ 86, .59, 1.03,  .77, .29, 'metro', 3.5],
    garden:     [ 74, .47, 1.10,  .91, .31, 'metro', 3.2],
    pasture:    [ 69, .31,  .95,  .76, .27, 'metro', 2.5],
    meadow:     [ 73, .42, 1.07,  .69, .33, 'metro', 1.2],
    brook:      [ 81, .59, 1.16, 2.75, 1.12,'metro',  .8],
    forest:     [ 98, .82, 1.23, 1.97, 1.16,'metro', 1.4],
    lake:       [ 89, .65, 1.18, 2.36, 1.48,'beach',  .8],
    metro:      [ 46, .26,  .82, 1.51, 1.36,'beach',  .7],
    beach:      [ 42, .29,  .86,  .61, 1.49,'sea',    .7],
    sea:        [ 21, .22,  .82,  .31, 2.03,'',        0],
    antarctic:  [  5, .03,  .76,  .51,  .98,'beach', 1.4],
    coffee:     [ 96, .75, 1.23, 1.44, .39, 'sea',   1.4],
    jungle:     [104, .86, 1.51, 2.32, 1.21,'sea',    .9],
    undergrove: [ 38, .86, 0,    1.96,  .86,'sea',   2.4],
    cave:       [ 13, .84, 0,    1.67,  .78,'sea',   3.5],
    academy:    [ 62, .46,  .94,  .79,  .28,'metro', 3.3],
    mountain:   [ 54, .34, 1.27, 1.64,  .99,'',        0],
    snow:       [ 16, .15, 1.19,  .86,  .87,'',        0],
    savanna:    [ 47, .25,  .71, 1.17,  .88,'metro', 3.6],
    desert:     [ 17, .17, 0,    3.91,  .83,'',        0]
  };
  const ids=Object.keys(profiles);
  const land=ids.map((id,index)=>{
    const [capacity,shade,rain,spring,defaultPond,to,delay]=profiles[id];
    // 离线推进或从未到访的地方也使用实际地形测得的容量，无需生成地面。
    const pond=P.BASINS?.sites[id]?.capacity??defaultPond;
    const shore=P.BASINS?.sites[id]?.open??['metro','beach','sea','antarctic'].includes(id);
    const polar=['snow','antarctic'].includes(id);
    const cave=id==='cave'||id==='undergrove',flowers=!(polar||cave||id==='sea');
    return {id,index,capacity,shade,rain,spring,pond,to,delay,shore,cave,polar,flowers};
  });
  const atlas=Object.fromEntries(land.map(a=>[a.id,a]));
  // 冷暖传到深水慢于浅滩。用实测平均水深估算庇护层，不能拿单个最深孔代表整个水面。
  const refuges=Object.fromEntries(ids.map(id=>{
    const h=P.BASINS?.sites[id],mean=h?.area>0?h.volume/h.area:0;
    return [id,.53*clamp((mean-4)/18)];
  }));
  // 传粉者循相近的林缘和花带停歇，食果鸟携少量种子迁移。海鱼只在相通的海岸之间移动。
  const paths=[
    ['forest','home','farm','orchard','garden','pasture','meadow','brook','forest'],
    ['lake','forest','coffee','jungle'],['farm','pasture','savanna','desert'],
    ['meadow','metro','beach','lake'],['mountain','academy','orchard'],
    ['academy','home','brook','lake']
  ].flatMap(chain=>chain.slice(1).map((id,i)=>[chain[i],id]));
  const coasts=[['metro','beach'],['beach','sea']];
  const pools=['earth','fallen','fungi','green','flowers','fruit','bees','grazer','hunter',
    'food','siltFood','weeds','algae','roe','fry','shoal','cargo'];
  function mass(s){
    let n=0;for(const k of pools)n+=s[k];return n;
  }
  function water(s){return s.snow+s.root+s.aquifer+s.pool+s.run+(s.dew?P.DEW_KEEPER?.stored(s)||0:0);}
  // 时间与地点直接决定扰动。打开地图、换视角和种群数量都不改变下一场风或下次结籽的抽样。
  function random(seed,t,k){
    let n=seed^imul(t,0x9e3779b1)^imul(k,0x6d2b79f5);
    n=imul(n^(n>>>16),0x7feb352d);n=imul(n^(n>>>15),0x846ca68b);
    return ((n^(n>>>16))>>>0)/4294967296;
  }
  function create(seed,slot){
    const b={v:1,seed:seed>>>0,born:slot,slot,sky:[],sites:{},
      water:{start:0,rain:0,springs:0,given:0,evap:0,sea:0,ice:0},
      nutrients:{start:0,dust:0,given:0,beyond:0,landed:0,crop:0,angler:0},
      sediment:{start:0,worn:0,beyond:0,kiln:0},passes:0};
    for(const a of land){
      const {id,pond,capacity,flowers,polar}=a,seed=random(b.seed,0,a.index+1)*4294967296>>>0;
      const r=k=>random(seed,-1,k),n=capacity/70,v=.81+.35*r(1);
      const s=b.sites[id]={
        seed,stone:.83+.34*r(2),fertile:.82+.38*r(3),shelter:.74+.46*r(4),
        root:15+14*r(5),aquifer:19+15*r(6),snow:polar?24+r(7)*48:0,pool:(24+r(8)*18)*pond,
        run:0,cargo:0,plume:0,bank:.72+.63*r(21),bed:.51+.28*r(22),mud:.045+.12*r(9),air:.84+.12*r(10),
        earth:(19+12*r(11))*n,fallen:(5+7*r(12))*n,fungi:.86*n*v,green:capacity*(.49+.25*r(13)),
        flowers:flowers?n*(.76+1.3*r(14)):0,fruit:flowers?n*(1.23+2.1*r(15)):0,
        bees:flowers?n*(.56+.77*r(16)):0,grazer:(.88+1.75*r(17))*n,hunter:.38*(n+pond)*v,
        food:5.7*pond*v,siltFood:4.8*pond*v,weeds:10*pond*(.83+.53*r(18)),algae:3.5*pond*v,
        roe:pond*.34*v,fry:pond*(.72+.73*r(19)),shoal:pond*(3.7+2.2*r(20)),
        shade:a.shade,care:0,cover:0,bloom:0,visits:0,forage:0,flow:0,loss:0,into:0,
        rain:0,heat:polar?-4:17,settled:0,arrivals:0,spawn:0,harvest:0,
        digest:0,kept:0,freed:0,returned:0,travel:0,species:{},history:[]
      };
      // 有水草的水岸是鱼苗的庇护处。深水海湾与小洼地用不同的参照量。
      s.cover=s.green/capacity;
      s.bloom=flowers?clamp(s.flowers/(2.7*n)):0;
      s.visits=s.bloom*s.bees/max(.12,n)*.5;
      s.forage=s.grazer/max(.2,3*n);
      b.sediment.start+=s.bank+s.bed+s.mud;
      if(id==='home')P.DEW_KEEPER?.settle(s,slot);
      b.nutrients.start+=mass(s);b.water.start+=water(s);
      if(id==='home')P.DEPTH_ECO?.settle(s,slot);
    }
    return b;
  }
  const fallRates={drizzle:3,rain:10,heavyrain:25,storm:30,sleet:6,snow:4,heavysnow:8};
  function precipitation(kind){return P.env?.rainMM?.(kind)??fallRates[kind]??0;}
  function tell(b,s,event,amount,other){
    const last=s.history.find(x=>x.event===event);
    if(last&&b.slot-last.slot<48)return;
    s.history.unshift({event,slot:b.slot,amount,other});
    if(s.history.length>5)s.history.pop();
  }
  function climate(b,a,s,samples){
    let rain=0,snow=0,heat=0,wind=0,sun=0,storm=false;
    for(const sample of samples){
      const local=P.env?.localWeather?.(a.id,sample)||sample;
      const {kind}=local,mm=precipitation(kind),cold=kind==='sleet'?.5:kind.includes('snow')?1:0;
      const temp=Number.isFinite(local.temp)?local.temp:17;
      rain+=mm*(1-cold);snow+=mm*cold;heat+=temp;wind+=local.wind||0;
      sun+=kind==='storm'?.27:mm>12?.46:mm>0?.65:kind==='cloudy'||kind==='fog'?.74:1;
      if(kind==='storm'||kind==='heavysnow')storm=true;
    }
    const i=1/samples.length;
    const gradient=a.rain*(.76+.49*random(s.seed,floor((b.slot-1)/24),5));
    return {rain:rain*i*gradient,snow:snow*i*gradient,T:heat*i,wind:wind*i,sun:sun*i,storm};
  }
  // 先排出上一段在途水体。水、泥、养分一起走，离开样地之后才可能到达下一处。
  function drift(b,d){
    for(const a of land){
      if(!a.to)continue;
      const s=b.sites[a.id],q=b.sites[a.to],portion=d/a.delay;
      const water=s.run*portion,food=s.cargo*portion,mud=s.plume*portion;
      s.run-=water;s.cargo-=food;s.plume-=mud;
      q.pool+=water;q.food+=food;q.mud+=mud;q.into+=water;
      if(mud>.0025)tell(b,q,'current',mud,a.id);
    }
  }
  // 湾口两片根／藻床，或一座水窖的两条分水路。left、right 表示原有生境里
  // 靠近两个工位的成活/润湿程度，不另设鱼、水和淤泥仓。改道只换水路，旧根要慢慢退。
  function connect(id,s,h){
    if(!h||!s||!['lake','sea','jungle','savanna'].includes(id))return;
    const old=s.margin,form=h.form===1||h.form===2?h.form:0;
    const roots=id==='lake'||id==='sea';
    const seed=roots?.32*clamp(s.weeds/(11*atlas[id].pond)):.26;
    s.margin={form,bound:!!h.imported,left:old?.left??seed,right:old?.right??seed};
  }
  // 先分本小时真正流过的水。雨林由岩隙来水和溢雨供给，草原只引浅塘高过
  // 饮水线的部分。未入根的水回到原水面。水窖绝不反复凭空装水。
  // 分水片一转就换流向。生境里已经湿润的泥土则按小时慢慢干，不随开关瞬移。
  function shareOf(form,orchids){
    return form===1?(orchids?.8:.5):form===2?(orchids?.18:0):orchids?.5:1/3;
  }
  function irrigate(a,s,c,d,inlet){
    const m=s.margin,k=a.pond,orchids=a.id==='jungle';
    if(!m||!orchids&&a.id!=='savanna')return;
    const share=shareOf(m.form,orchids);
    const keep=m.bound?1.19:1;
    const free=max(0,s.pool-19*k),channel=orchids?min(inlet,.88*keep*d):min(free,free*.11*d,1.27*keep*d);
    const shade=channel*(1-share);
    // 越湿，根带容纳的新水越少。把余量留在可继续流往下游的水面。
    const roots=min(max(0,41-s.root),shade*clamp((41-s.root)/18));
    s.pool-=roots;s.root+=roots;
    const rain=clamp(c.rain/8),flow=clamp(channel/(d*(orchids?.79:.91)));
    const sun=clamp((c.T-11)/24)*(.38+.62*c.sun);
    const soak=(before,supply,dry)=>{
      const fill=clamp(supply+rain*.66);
      return clamp(before+d*(fill*2.38*(1-before)-dry*(1.06-fill)*before/keep));
    };
    m.left=soak(m.left,flow*share*1.58,.74+1.39*sun);
    m.right=soak(m.right,flow*(1-share)*1.16,.46+.63*sun);
    m.flow=flow;
  }
  // 迎水侧长得快也易受冲刷，背浪侧蓄藻与护卵。收拢水草需要时间，
  // 反复挪绳不累加成活率。台风过后等水草重新着根，幼鱼才重新进入近岸。
  function bindRoots(a,s,c,d,depth,clear){
    const m=s.margin,k=a.pond;
    if(!m||a.id!=='lake'&&a.id!=='sea')return;
    const surge=clamp(max(0,s.flow/k-2.2)/10+(c.storm?.54:0));
    const life=depth*clamp(s.weeds/(8.3*k))*(.44+.56*clear)*clamp(s.air/.68);
    const wear=(m.bound?.63:1)*surge;
    const grow=(before,i,rate,drag)=>{
      const place=m.form===0?.72:m.form===i?1:.29;
      const goal=life*place;
      return clamp(before+d*((goal-before)*(before>goal?.7:rate)-wear*drag*before));
    };
    m.left=grow(m.left,1,1.72,1.51);
    m.right=grow(m.right,2,.88,.38);
  }
  // 供器械、岸边、地图和两种钓鱼视图读取。查看不推进水钟，也不写存档。
  function margin(id,s){
    if(!s||!['lake','sea','jungle','savanna'].includes(id))return;
    const k=atlas[id].pond,m=s.margin;
    const levels=[0,m?.left??0,m?.right??0],form=m?.form||0;
    const depth=clamp(s.pool/(21*k)),air=clamp((s.air-.12)/.58),clear=clarity(s);
    if(id==='savanna'||id==='jungle'){
      const storage=id==='jungle'?clamp((s.aquifer-3)/19):clamp((s.pool/k-19)/7);
      const river=min(m?.flow??storage,storage*3),share=shareOf(form,id==='jungle');
      const flow=[river,river*share,river*(1-share)];
      const shade=clamp(s.root/27),bees=clamp(s.visits*3.5);
      return {form,levels,flow,shade,storage,bees,windy:s.rain>18,
        bird:levels[1]>.19&&s.grazer>.055&&s.rain<18&&s.heat>-5,
        flower:levels[2]>.38&&shade>.53&&s.flowers>.06&&s.heat>8};
    }
    // 取两湾总量再分配，不在每处各复制一群。仅画易辨认的近岸个体；
    // 苗篓里三尾与两湾共享上限。低水位与缺氧时它们退回深水休息。
    const wet=clamp((depth-.19)/.71)*air;
    const capacity=min(17,floor(s.fry/k*16*wet*(.57+.43*clear)));
    const basket=id==='lake'&&capacity>=5?3:0;
    let free=capacity-basket;
    const count=[0,0,0],limit=[0,1,2].map(i=>min(7,Math.round(1.4+5.9*levels[i]*wet+clear)));
    while(free>0){
      const i=(count[1]+.5)/limit[1]<=(count[2]+.5)/limit[2]?1:2;
      if(count[i]>=limit[i])break;
      count[i]++;free--;
    }
    const stock=clamp((s.shoal/k-.54)/3.5);
    const activity=capacity?wet*stock*clamp(s.fry/(.35*k))*clamp(s.weeds/(6.8*k))*(.48+.52*clear):0;
    return {form,levels,count,basket,capacity,depth,air,clear,activity};
  }
  function basin(b,a,s,c,d,light){
    const {pond,shore,shade,cave,polar}=a;
    const warm=clamp((c.T+4)/32),canopy=clamp(s.cover*.64+shade*.36+s.care*.20);
    const evaporation=(cave?.19:polar?.14:.43+1.94*warm+.19*c.wind)*(light?.09+.92*c.sun:.22)*d;
    const melt=min(s.snow+c.snow*d,max(0,c.T*.88)*d);
    s.snow+=c.snow*d-melt;
    // 永冻地的冰向崖缘流去，不能把数十年的降雪永远堆在原地。
    const ice=max(0,s.snow-75)*.057*d;
    s.snow-=ice;b.water.ice+=ice;
    const incoming=c.rain*d+melt;
    b.water.rain+=(c.rain+c.snow)*d;
    const permeable=(4.7+canopy*12.4+s.care*2.8)*s.stone;
    const infiltrate=min(incoming,permeable*d,max(0,41-s.root));
    s.root+=infiltrate;
    const seep=max(0,s.root-24)*.114*d;
    s.root-=seep;
    const spring=a.spring*s.stone*d;
    s.aquifer+=spring+seep;
    const draw=min(s.aquifer*.034*d,max(0,23-s.root)*.11*d*(.28+canopy));
    s.aquifer-=draw;s.root+=draw;
    const stream=min(s.aquifer,(s.aquifer*.034+max(0,s.aquifer-44)*.17)*d);
    s.aquifer-=stream;
    const use=min(s.root,evaporation*(1.24-.54*canopy)+d*.39*warm*s.cover);
    s.root-=use;
    // 水位高于根带时，毛细补水由相邻浅水支付。枯水时没有这笔供给。
    const capillary=min(max(0,s.pool-20*pond),max(0,11-s.root)*min(1,pond)*.22*d);
    s.pool-=capillary;s.root+=capillary;
    const over=incoming-infiltrate,sea=shore?max(0,33*pond-s.pool)*.85*d:0;
    s.pool+=stream+over+sea;
    if(s.margin)irrigate(a,s,c,d,stream+over);
    b.water.springs+=spring+sea;
    // 深水池的蒸发取决于水面与总水量的比例。窄浅坡塘没有深槽的缓冲。
    const exposure=1-.58*refuges[a.id];
    const vapour=min(s.pool,evaporation*pond*(.47-.16*shade)*exposure);
    s.pool-=vapour;b.water.evap+=use+vapour;
    // 贯通外海的湾口除正常泄流外还会换水。涨退潮交换量相等，只把其中悬移的泥与养分带走。
    // 冰缘下也有沿岸水流，隔绝的冰湖只有泉水和降雪，不参与海潮交换。
    const tide=shore?min(s.pool,pond*(.71+.19*c.wind+.51*abs(Math.sin((b.slot%49)*Math.PI/24.5)))*d):0;
    const out=min(s.pool,d*(.012*s.pool+max(0,s.pool-34*pond)*.66));
    b.water.springs+=tide;b.water.sea+=tide;
    s.pool-=out;
    s.flow=(out+tide)/d;
    s.rain=c.rain;s.heat=c.T;
    const worn=(.0016+.0033*(1-canopy)+.00057*incoming/d)*d;
    s.bank+=worn;b.sediment.worn+=worn;
    const erosion=min(s.bank,over*(.029-.024*canopy)*(.65+.35*s.stone));
    s.bank-=erosion;
    const stir=min(s.bed,max(0,over/d-2)*.0058*d/(1+s.weeds/(pond*9)));
    s.bed-=stir;s.mud+=erosion+stir;
    const mat=s.margin&&(a.id==='lake'||a.id==='sea')?.16*s.margin.left+.052*s.margin.right:0;
    const settle=s.mud*(.29+.29*clamp(s.weeds/(14*pond))+.22*s.care+mat)*d;
    s.mud-=settle;s.bed+=settle;s.settled+=settle;
    const wash=min(s.earth,s.earth*(.00071*over*(1.12-canopy)+.00037*seep)+erosion*.17);
    s.earth-=wash;s.food+=wash;
    const fraction=min(.53,(out+tide)/max(.05,s.pool+out)),silt=s.mud*fraction,food=s.food*fraction*.098;
    // 长期没有被冲走的风化土和旧淤泥压进深层，离开可侵蚀土和表层泥的账面。
    const crust=max(0,s.bank-1.7)*.004*d,bottom=max(0,s.bed-1.55*pond)*.005*d;
    s.bank-=crust;s.bed-=bottom;b.sediment.beyond+=crust+bottom;
    s.mud-=silt;s.food-=food;
    const plume=a.to?.17:0;
    s.run+=out*plume;s.plume+=silt*plume;s.cargo+=food*plume;
    if(a.id==='home')P.DEPTH_ECO?.step(b,s,c,d,light,out*plume,food*plume,silt*plume);
    b.water.sea+=out*(1-plume);b.sediment.beyond+=silt*(1-plume);b.nutrients.beyond+=food*(1-plume);
    if(over>.17)tell(b,s,'wash',over/d,a.to||null);
    else if(melt>.03)tell(b,s,'thaw',melt/d);
    else if(s.root<7)tell(b,s,'dry',s.root);
    return use+vapour;
  }
  // 每次转移都由供给端支付。保留的根茎、休眠卵和避难种群也占养分，干旱后要先有水、食物
  // 和足够多的亲代才会恢复。衰退时腐殖质增多，但归还土壤仍取决于温度、水与分解者。
  function take(s,key,wanted,floor=0){
    const n=min(max(0,s[key]-floor),max(0,wanted));
    s[key]-=n;return n;
  }
  function eat(s,prey,predator,loss,wanted,efficiency,reserve=0){
    const n=take(s,prey,wanted,reserve);
    s[predator]+=efficiency*n;s[loss]+=(1-efficiency)*n;
    return n;
  }
  function plants(b,a,s,c,d,light,se){
    const n=a.capacity/70,T=c.T;
    const humid=clamp((s.root-.5)/18),warm=clamp((T+3)/19)*clamp((46-T)/16);
    const climate=a.polar?.21:a.cave?.44:warm;
    const fertile=s.fertile,canopy=a.capacity*fertile;
    const growth=a.cave?.38:a.polar?.19:light?c.sun*1.82:.055;
    const wet=.06+.94*humid;
    // 风尘、岩石缓慢风化带来微量矿物。多出的可溶养分随雨水下渗，离开这片样地。
    const dust=.041*d*n*s.stone*(.3+.7*wet);
    b.nutrients.dust+=dust;s.earth+=dust;
    const deep=take(s,'earth',max(0,s.earth-34*n)*.017*d);
    b.nutrients.beyond+=deep;
    const rot=take(s,'fallen',s.fungi*lim(s.fallen,4.6*n)*(.13+climate*1.42)*wet*d);
    const fungal=rot*.128*clamp(1-s.fungi/(n*3.3));
    s.fungi+=fungal;s.earth+=rot-fungal;s.digest+=rot;
    // 堆肥和落叶厚过活跃腐殖层时，底部逐渐压入深层。不能让无人照管的菜园无限囤积。
    const buried=max(0,s.fallen-16*n)*(.0025+.023*wet)*d;
    s.fallen-=buried;b.nutrients.beyond+=buried;
    s.fallen+=take(s,'fungi',s.fungi*(.046+.042*(1-wet))*d,.108*n);
    const photo=take(s,'earth',s.green*.113*climate*growth*wet*lim(s.earth,8*n)*clamp(1-s.green/canopy)*d);
    s.green+=photo;
    const storm=c.storm?(.024+.037*random(s.seed,floor(b.slot/48),7)):0;
    const autumn=se==='autumn'&&!a.cave?.005:0;
    const fall=take(s,'green',s.green*(.006+.018*(1-humid)+storm+autumn)*d,canopy*.072);
    const wetLitter=fall*min(.18,.065*a.pond+s.flow*.0012);
    s.siltFood+=wetLitter;s.fallen+=fall-wetLitter;
    if(a.flowers){
      const season=se==='spring'?1.59:se==='summer'?.91:se==='autumn'?.61:.17;
      const bud=take(s,'green',s.green*.011*season*wet*climate*d*clamp(1-s.flowers/(4.2*n)),canopy*.16);
      s.flowers+=bud;
      const calm=light?clamp(1-c.wind*.21)*clamp(1-c.rain*.061)*climate:0;
      const feed=eat(s,'flowers','bees','fallen',s.bees*.59*calm*lim(s.flowers,.79*n)*d,.39,.026*n);
      s.fallen+=take(s,'bees',s.bees*(.031+.011*(1-wet)+s.bees*.023/n)*d,.067*n);
      // 当天蜂访保留到入夜，前几日的果实不会因下雨消失。
      s.visits+=min(1,2*d)*(clamp(feed/(.184*n*d))-s.visits);
      const fruit=take(s,'flowers',s.flowers*(.022+.251*s.visits)*wet*climate*d);
      s.fruit+=fruit;
      s.fallen+=take(s,'flowers',s.flowers*(.042+.068*(1-climate)+storm)*d);
      s.fallen+=take(s,'fruit',s.fruit*(.039+storm*2)*d);
      s.bloom=clamp(s.flowers/(2.7*n));
      if(feed>.006*n&&s.bloom>.48)tell(b,s,'visits',s.visits);
      if(fruit>.012*n&&s.fruit>2*n)tell(b,s,'fruit',s.fruit);
    }
    const appetite=s.grazer*(.042+.204*climate)*d;
    const fed=eat(s,'fruit','grazer','fallen',appetite*.41*lim(s.fruit,1.2*n),.44);
    const grazed=eat(s,'green','grazer','fallen',(appetite-fed)*lim(s.green,19*n),.37,canopy*.12);
    s.fallen+=take(s,'grazer',s.grazer*(.008+.008*climate+.008*s.grazer/n+.016*(1-humid))*d,.09*n);
    s.forage=clamp((grazed+fed)/(n*d*.51));
    if(fed>0){
      // 鸟食掉的果肉大部分在本地回土，小份未消化种实随栖地间的移动转移。
      s.travel+=fed*.12;
    }
    s.cover=clamp(s.green/canopy);
    if(rot>.047*n&&s.root>17)tell(b,s,'decay',rot/d);
  }
  const clarity=s=>1/(1+3.9*s.mud+.022*s.algae);
  function waterLife(b,a,s,c,d,light,se,annual){
    const k=a.pond,n=a.capacity/70,depth=clamp(s.pool/(21*k));
    const refuge=refuges[a.id]*depth,T=c.T+(15-c.T)*refuge;
    const temp=a.polar?.43:a.cave?.64:.17+.83*clamp((T+1)/21)*clamp((45-T)/15);
    // 极地体感常冷，冰下仍有昼夜和全年入光变化，不能全天靠同一束光养藻。
    const solar=annual==='summer'?1.16:annual==='winter'?.67:.94;
    const glint=a.cave?.69:a.polar?(light?1.64*solar*(.74+.26*c.sun):.08):
      light?1.88*c.sun*(1-.52*refuge):.08;
    const clear=clarity(s);
    const mat=s.margin&&(a.id==='lake'||a.id==='sea')?s.margin:null;
    if(mat)bindRoots(a,s,c,d,depth,clear);
    const cover=clamp(s.weeds/(14*k)*s.shelter+s.care*.38+(mat?.038*mat.left+.123*mat.right:0));
    const currents=clamp(s.flow/(4*k)+s.into/6);
    const stress=1-depth;
    const enriched=lim(s.food,2.25*k);
    const released=take(s,'siltFood',s.siltFood*(.028+.093*temp)*(.28+.72*depth)*d);
    // 一部分有机物长久埋入湖泥。泥滩又会在下次涨水时交换。
    const burial=released*.012,water=released-burial;
    s.food+=water;
    s.earth+=burial;
    // 山泉夹带溶解盐，水草则能从塘底取食。暴雨退去后养分过剩会引发藻类竞争。
    const minerals=k*d*s.stone*(.018+.012*currents);
    b.nutrients.dust+=minerals;s.food+=minerals;
    const ground=mat?1+.17*mat.left+.056*mat.right:1;
    const root=take(s,'food',s.weeds*.109*depth*glint*temp*enriched*clear*clamp(1-s.weeds/(17*k*s.shelter))*d*ground);
    s.weeds+=root;
    const shed=take(s,'weeds',s.weeds*(.014*temp+.093*stress+.012*(1-clear))*d,.61*k);
    s.siltFood+=shed;
    const algae=take(s,'food',s.algae*.75*depth*temp*glint*enriched*lim(clear,.26)*clamp(1-s.algae/(12*k))*d);
    s.algae+=algae;
    // 浓藻上层遮光，底层死亡沉降，供给底栖食物链。幼鱼不能靠退水后重置数量来恢复。
    const sink=.039*max(0,s.algae/k-6)*temp;
    s.siltFood+=take(s,'algae',s.algae*(.052*temp+.019*currents+.096*stress+sink)*d,.13*k);
    const loads=clamp((s.algae/k-5)/8);
    // 有风时水面复氧，受光的水草和藻类产氧，夜间也会呼吸。浓藻仍有缺氧风险。
    const wind=a.polar||a.cave?0:.043*clamp(c.wind/3);
    const exchange=a.cave?0:(light?c.sun:-1)*(.036*cover+.043*loads);
    const oxygen=clamp(.58+wind+exchange+.22*cover+.17*currents+.15*depth-.39*loads-.23*stress-.14*(1-clear)-.17*clamp((T-26)/11));
    s.air+=min(1,3.5*d)*(oxygen-s.air);
    const healthy=depth*(.29+.71*s.air);
    const crowd=(s.shoal+s.fry*.48)/(9*k*s.shelter);
    const room=clamp(1-crowd);
    // 水草床有分散的产卵处。即使成年鱼占满开水面，健康亲鱼仍可在草丛边换代。
    const nursery=room+.072*cover*(1-room);
    // 成鱼拥挤时，摄入食物更多回到水与泥中，不能仅靠吃就无限长大。
    const growth=.11+.89*clamp((1.04-crowd)/.34);
    const season=se==='spring'?1.43:se==='summer'?1:se==='autumn'?.67:.48;
    const eggs=take(s,'shoal',d*s.shoal*.033*temp*season*(.29+.71*cover)*healthy*nursery,.16*k);
    s.roe+=eggs;s.spawn+=eggs;
    const hatch=take(s,'roe',s.roe*(.092+temp*.55)*d);
    // 水草饱和也要有亲鱼与受精卵。背浪处减少被水冲走的比例，失去的仍回到塘泥。
    const safe=mat?clamp(.23*mat.right+.07*mat.left):0;
    const brood=hatch*(.38+.62*(cover+(1-cover)*safe))*healthy;
    s.siltFood+=hatch-brood;s.fry+=brood;
    // 底栖碎屑食物链为藻类低谷和越冬留出第二个食源。
    const benthic=eat(s,'siltFood','shoal','food',s.shoal*.091*healthy*temp*lim(s.siltFood,2.9*k)*d,.39*growth);
    const small=eat(s,'algae','fry','siltFood',s.fry*.42*temp*healthy*lim(s.algae,1.61*k)*d,.45,.12*k);
    const food=eat(s,'algae','shoal','siltFood',s.shoal*.115*healthy*temp*lim(s.algae,1.52*k)*d,.34*growth,.12*k);
    const nibble=eat(s,'weeds','shoal','siltFood',s.shoal*.041*healthy*temp*lim(s.weeds,6*k)*d,.26*growth,.89*k);
    const fed=clamp((small+food+nibble+benthic)/max(.001,(s.fry*.26+s.shoal*.123)*d*temp));
    const grow=take(s,'fry',d*s.fry*(.068+.146*temp)*healthy*(.45+.55*fed)*(.26+.74*room));
    s.shoal+=grow;
    const thinning=1-fed;
    s.siltFood+=take(s,'fry',d*s.fry*(.021+.041*thinning+.035*(1-cover)+.28*stress+.077*(1-s.air)));
    s.siltFood+=take(s,'shoal',d*s.shoal*(.003+.16*stress+.008*thinning+.041*(1-s.air)+.029*(1-room)**3*temp),.16*k);
    // 食谱随可见猎物改变。水草庇护小鱼，草丛庇护幼兽，食物减少则捕食者更难繁殖。
    const open=(1-cover)*.82+.18,land=(1-s.cover)*.62+.38;
    const game=s.grazer*land*lim(s.grazer,1.26*n),reach=clear*depth*lim(s.shoal+s.fry,2.62*k);
    const fish=(s.fry*open+.26*s.shoal)*reach;
    const effort=d*s.hunter*(.055+.161*temp)/(game+fish+.55*(k+n));
    const a1=eat(s,'grazer','hunter','fallen',effort*game,.39,.093*n);
    const a2=eat(s,'fry','hunter','siltFood',effort*s.fry*open*reach,.33);
    const a3=eat(s,'shoal','hunter','siltFood',effort*s.shoal*.26*reach,.32,.16*k);
    const returned=take(s,'hunter',s.hunter*(.011+.012*temp+.057*s.hunter/(k+n))*d,.029*(k+n));
    s.siltFood+=returned*k/(k+n);s.fallen+=returned*n/(k+n);
    s.loss=a1+a2+a3;
    if(brood>.008*d*k&&cover>.55&&s.fry>.56*k)tell(b,s,'nursery',cover);
    if(s.loss>.0045*(k+n))tell(b,s,'hunt',s.loss/d);
    if(loads>.48&&s.air<.57)tell(b,s,'bloom',s.air);
    if(s.air>.75&&clear>.65&&s.mud>.04&&s.settled>.28)tell(b,s,'clear',clear);
    // 地点内的种类压力会随真实成鱼补充而减弱。缺水或没有鱼苗时，不靠时间抹掉捕捞。
    if(s.kept&&(grow>0||s.df>0)){
      const factor=max(0,1-(2.8*grow+.29*max(0,s.df||0))/max(.16*k,s.shoal));
      for(const table of [s.species,s.pools])if(table)for(const key in table){
        table[key]*=factor;
        if(table[key]<.0002)delete table[key];
      }
    }
    // 鱼群受惊后何时敢再次觅食，取决于掩护、水流和饥饱。不会改变鱼群总量。
    if(s.spooked)for(const key in s.spooked){
      s.spooked[key]*=Math.exp(-d*(1.6+3.6*cover+2.1*currents+2.4*fed));
      if(s.spooked[key]<.001)delete s.spooked[key];
    }
  }
  // 同一小时内迁入的种群不能再跳到第三处。所有出发量从同一份状态算，一起入账。
  function migrate(b,d,light){
    const S=b.sites;
    for(const a of land){
      const s=S[a.id];s.db=0;s.df=0;s.dh=0;s.ds=0;
    }
    for(const [id,jd] of paths){
      const a=S[id],c=S[jd],n=atlas[id].capacity/70,m=atlas[jd].capacity/70;
      if(light&&a.heat>7&&c.heat>7&&a.rain<6&&c.rain<6){
        const move=(a.bees*(.17+c.bloom)-c.bees*(.17+a.bloom))*.047*d;
        a.db-=move;c.db+=move;
      }
      const pred=(a.hunter*(.2+c.forage)-c.hunter*(.2+a.forage))*.025*d;
      a.dh-=pred;c.dh+=pred;
      const seeds=a.travel*min(1,m/n)*.19-c.travel*min(1,n/m)*.19;
      a.ds-=seeds;c.ds+=seeds;
    }
    for(const [id,jd] of coasts){
      const a=S[id],c=S[jd],k=atlas[id].pond,j=atlas[jd].pond;
      const drift=(a.shoal/k*(.21+c.air)-c.shoal/j*(.21+a.air))*.091*d;
      a.df-=drift;c.df+=drift;
    }
    for(const a of land){
      const s=S[a.id];
      s.bees+=s.db;s.hunter+=s.dh;s.shoal+=s.df;
      s.fallen+=s.ds;s.travel=0;s.arrivals+=max(0,s.df);
      if(s.df>.0041)tell(b,s,'shoal',s.df/d);
      if(s.db>.0027)tell(b,s,'swarm',s.db/d);
    }
  }
  function advance(b,slot,weather,se,h){
    if(!b||b.v!==1||!Number.isSafeInteger(slot)||slot<=b.slot)return;
    b.slot=slot;
    // 小镇每刻钟进货，天气同刻采样。存读时保留不足一小时的部分。
    b.sky.push({kind:weather.kind||'clear',temp:weather.temp,wind:weather.wind||0});
    if(slot%4)return;
    const d=b.sky.length/96;
    drift(b,d);
    for(const a of land){
      const s=b.sites[a.id],c=climate(b,a,s,b.sky);
      const season=P.CLIMATE?.[a.id]?.season(se)??se;
      const light=h>(season==='winter'?7:6)&&h<=(season==='winter'?17:19);
      s.care*=1-d*(.024+(c.storm?.14:0));
      s.into*=1-min(1,d);
      const emitted=basin(b,a,s,c,d,light);
      plants(b,a,s,c,d,light,season);
      waterLife(b,a,s,c,d,light,season,se);
      if(a.id==='home')P.DEW_KEEPER?.step(b,s,c,d,h,emitted);
    }
    b.sky.length=0;
    migrate(b,d,h>6&&h<=18);b.passes++;
  }
  function balance(b){
    let liquid=0,nutrients=0,solids=0;
    for(const id of ids){
      const s=b.sites[id];
      liquid+=water(s);nutrients+=mass(s);solids+=s.bank+s.bed+s.mud+s.plume;
      if(s.depths&&P.DEPTH_ECO){
        const q=P.DEPTH_ECO.balance(s);
        liquid+=q.water;nutrients+=q.nutrients;solids+=q.sediment;
      }
    }
    const w=b.water,m=b.nutrients,k=b.sediment;
    return {water:w.start+w.rain+w.springs+w.given-liquid-w.evap-w.sea-w.ice,
      nutrients:m.start+m.dust+m.given-nutrients-m.beyond-m.landed-m.crop-m.angler,
      sediment:k.start+k.worn-solids-k.beyond-k.kiln};
  }
  P.WATERSHED={ids,atlas,pools,create,advance,clamp,clarity,random,take,tell,balance,connect,margin};
})();
