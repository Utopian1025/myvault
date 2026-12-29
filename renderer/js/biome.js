// 群岛与人。地貌、居民和每次真实操作共享同一座世界。绘图与查看地图只能取样。
(function(){
  'use strict';
  const P=window.PP,W=P.WATERSHED,{atlas,clamp,tell,take}=W;
  const {min,max,floor}=Math;
  const world=()=>P.G?.save?.econ?.metro?.watershed;
  const key=id=>!id||id==='castle'||id==='skyisle'?'home':id;
  const get=(id,b=world())=>b?.v===1&&Object.hasOwn(atlas,key(id))?b.sites[key(id)]:null;
  function found(m,seed){
    const old=m.watershed,home=old?.sites?.home;
    if(old?.v===1&&home&&P.DEPTH_ECO&&home.depths?.v!==2){
      // 旧世界保留岛间水账，新增层从本岛原有库存分账。
      P.DEPTH_ECO.settle(home,old.slot);return true;
    }
    if(old||!Number.isSafeInteger(m.slot))return false;
    m.watershed=W.create(seed,m.slot);
    return true;
  }
  function step(m,weather,h){
    W.advance(m.watershed,m.slot,weather,m.season,h);
  }
  // 天气观测缺口只用来模拟当地经过。半日窗、世界种子和用户已选择的城市决定天气序列。
  function localSeed(t,city){
    const b=world();if(!b||b.v!==1)return t;
    const area=Math.round((+city?.lat||0)*4)*1800+Math.round((+city?.lon||0)*4);
    return W.random(b.seed,t,area)*4294967296>>>0;
  }
  function exposure(id){
    const s=get(id);if(!s)return;
    return {cover:s.cover,wet:clamp(s.root/40)};
  }
  const fishStock=(id,s)=>s.shoal/atlas[id].pond;
  const deficit=(s,id)=>s.species[id]||0;
  const alive=f=>f&&!['junk','letter'].includes(f.eff);
  // 计的是水中可循环的养分。吃同样一条大鱼比带走小青鳉留下更长的空缺。
  const weight=(f,cm)=>.042+.000195*Math.min(105,cm??(f.size[0]+f.size[1])*.5)**1.76;
  function fishing(id,f,h,cm){
    const s=get(id);if(!s||!alive(f))return null;
    const k=atlas[key(id)].pond,n=fishStock(key(id),s);
    const density=clamp((n-.17)/6.7),air=.37+.63*s.air;
    const age=Math.max(1,f.rare),size=(f.size[0]+f.size[1])*.5;
    const band=k*(.44+1.08*density)*air*(.69+.31*clamp(s.shelter));
    // 受限于整群、该类群及不相通的池子三者中较小的一项。最后一小群只观察和放流。
    const room=Math.max(1,band*92/((8+size)*age**.67));
    const lone=h?.pool&&h.area<150,share=lone?Math.max(1,Math.sqrt(h.area)*.419):Infinity;
    const stock=Math.min(room-deficit(s,f.id),share-(lone?s.pools?.[h.pool]||0:0));
    const remaining=Math.max(0,stock),scare=(s.spooked?.[f.id]||0)/Math.min(12,room);
    const presence=clamp(remaining/Math.min(share,room))/(1+scare*1.43);
    const closed=remaining<.38||scare>1.63||s.shoal<=.183*k||s.air<.094;
    const refuge=closed||s.shoal-weight(f,cm)<.54*k||remaining<.96;
    return {odds:closed?0:(.085+.915*density)*air/(1+scare),wait:1.54-.72*density+.56*(1-air)+.39*clamp(scare),
      presence,closed,refuge,remaining};
  }
  function land(id,f,release,h,cm){
    if(!alive(f)||!get(id))return;
    P.worldTime?.flush();
    const b=world(),s=get(id,b);
    if(!s)return;
    const stock=fishing(id,f,h,cm),safe=stock.refuge;
    s.spooked||={};
    s.spooked[f.id]=min(32,(s.spooked[f.id]||0)+((release||safe)?.71:1));
    if(release||safe){
      s.freed++;
      tell(b,s,safe?'refuge':'release',s.freed);
      return safe?'refuge':'release';
    }
    const mass=take(s,'shoal',weight(f,cm));
    if(h?.pool){s.pools||={};s.pools[h.pool]=(s.pools[h.pool]||0)+1;}
    s.kept++;s.species[f.id]=(s.species[f.id]||0)+1;b.nutrients.angler+=mass;
    tell(b,s,'kept',s.kept);
    return 'kept';
  }
  // 水族缸只接纳有记录的原住鱼。旧存档缺少来源时保留饲养，不推断是哪一处天然水体。
  // 队列中的同种鱼按实长、源池和入缸顺序分别交还。图鉴的旧按钮不能影响相邻鱼或第二份存档。
  function releaseKeeper(index,record){
    const stale='这尾鱼的记录变了，请重开图鉴',blocked='水位或鱼群有变化，先留在缸里';
    if(!Number.isInteger(index)||index<0||index>=6||!record)return stale;
    const e=P.G.save?.econ;
    if(!e||e.tankOrigins?.[index]!==record)return stale;
    P.worldTime?.flush();
    const id=record.site,b=world(),s=get(id,b),f=P.FISHDEX.BY[record.id];
    if(P.G.save?.econ!==e||e.tankOrigins?.[index]!==record||!Array.isArray(e.tank)||e.tank[index]!==record.id||
        !s||!Number.isInteger(record.slot)||record.slot>b.slot||s.seed!==record.seed||f?.eff!=='tank'||
        P.ANGLING?.kindOf(id)!==record.kind||!P.FISHDEX.lives(f,record.kind)||!(record.seq>0&&record.seq<=e.dex?.[record.id]?.n))return stale;
    const h=P.FISHERY?.place(id,record),cm=record.cm;
    if(!h||(h.pool||null)!==record.pool||!Number.isFinite(cm)||cm<f.size[0]||!(P.FISHERY.room(h,f)>=cm))return blocked;
    const mass=weight(f,cm),k=atlas[id].pond;
    // 与流域更新使用相同的成鱼、幼鱼负载及遮蔽系数。干涸、低氧、原水域已满时，既不消耗也不转投别处。
    if(!(b.nutrients.angler+1e-9>=mass)||!(s.air>=.094&&s.shoal+mass+.48*s.fry<=9*k*s.shelter)||
        (id==='home'&&P.ECO?.fishRoom&&!P.ECO.fishRoom(f.id,record.homeDebit)))return blocked;
    e.tank.splice(index,1);e.tankOrigins.splice(index,1);
    s.shoal+=mass;b.nutrients.angler=max(0,b.nutrients.angler-mass);
    // 空缺会随着自然补充淡去，不能把已经恢复的那一份再加给鱼群。
    for(const [table,k] of [[s.species,f.id],[s.pools,h.pool]]){
      if(k&&table?.[k]>0){table[k]=max(0,table[k]-1);if(!table[k])delete table[k];}
    }
    if(id==='home')P.ECO?.fishRoom?.(f.id,record.homeDebit,true);
    // 送还与当场放流分开计数，不改钓到次数或历史收竿数。惊动按原来的速度自然消退。
    s.rehomed=(s.rehomed||0)+1;tell(b,s,'release',1);
    P.save?.soon?.();
    return true;
  }
  function returnTo(b,id,amount){
    const s=get(id,b);
    if(!s||!(amount>0))return;
    s.fallen+=amount;s.returned+=amount;b.nutrients.given+=amount;
    tell(b,s,'return',amount);
  }
  // 农作有自己的田亩、种子和水账。这里交换的是果篱、草地与公共地块边缘真实的
  // 余物，不能把玩家仓库的物件隔空扣掉，不能把一次操作按每帧重复记入。
  function tend(id,verb,amount=1){
    const b=world(),s=get(id,b);if(!s)return;
    const mulch=['layHusk','layStraw','spreadGrounds','compost'].includes(verb);
    if(verb==='field'||mulch){
      const cover=mulch?.24:.39;
      s.care+=cover*(1-s.care);
      if(mulch)returnTo(b,id,verb==='compost'?.68:.34);
      tell(b,s,'shelter',s.care);
    }
    if(verb==='water'||verb==='pump'){
      const n=min(max(0,40-s.root),amount*.34);
      s.root+=n;b.water.given+=n;
      if(n)tell(b,s,'water',n);
    }
    if(verb==='fruit'||verb==='wheat'||verb==='pick'){
      const store=verb==='fruit'?'fruit':'green',reserve=store==='green'?atlas[id].capacity*.24:.45;
      const n=take(s,store,.071*amount,reserve);
      s.fallen+=n*.31;b.nutrients.crop+=n*.69;
      s.harvest+=n;tell(b,s,'pick',n);
    }
  }
  const margin=id=>W.margin(id,get(id));
  function habitat(id,bed,first=true){
    if(!get(id))return;
    // 先结清旧水路的时段。开新一段苇巢或换引水方向本身不额外发鱼、补水、叠加照料。
    P.worldTime?.flush();
    if(first)tend(id,'field');
    if(bed)W.connect(id,get(id),bed);
  }
  // 田野供给只影响之后一刻的生长和渔汛。水网中的成鱼是一份存量，不能同时供给渔船和玩家。
  const yieldOf=s=>.58+.31*s.cover+.14*clamp(s.root/26)+.15*clamp(s.earth/24)+.12*s.care;
  function supply(m){
    const b=m.watershed;if(b?.v!==1)return;
    const x=b.sites,q=x.metro,o=x.orchard;
    const survey=fishStock('metro',q);
    return {fruit:.65+.32*clamp(o.bees/1.24)+.29*o.visits+.13*o.care,
      flowers:.56+.68*o.bloom,grain:yieldOf(x.farm),veg:yieldOf(x.garden),
      wood:yieldOf(x.forest),grass:yieldOf(x.pasture),
      spring:.41+.69*clamp(q.aquifer/37),
      fish:min(82,13.7*survey*(.65+.35*q.air)),shrimp:clamp(.17+q.weeds/29+q.algae/16)};
  }
  function net(m,n,shrimp=false){
    const b=m.watershed;if(!n||b?.v!==1)return n;
    const a=b.sites.metro,k=shrimp?'siltFood':'shoal',unit=shrimp?.006:.014;
    const safe=atlas.metro.pond*(shrimp?.31:1.7);
    n=min(n,max(0,floor((a[k]-safe)/unit)));
    if(n){
      b.nutrients.landed+=take(a,k,n*unit);
      tell(b,a,shrimp?'prawn':'net',n);
    }
    return n;
  }
  function sediment(m,room){
    const b=m.watershed;if(!room||b?.v!==1)return 0;
    const amount=take(b.sites.metro,'bed',room*.0024,.28);
    b.sediment.kiln+=amount;
    return amount/.0024;
  }
  function harvest(m,room){
    const b=m.watershed;if(room<1||b?.v!==1||m.slot%4)return 0;
    const s=b.sites.orchard;
    if(s.fruit<1.54||s.visits<.18||s.lastBasket!=null&&m.slot-s.lastBasket<48)return 0;
    const n=take(s,'fruit',.116);
    s.harvest+=n;s.lastBasket=m.slot;b.nutrients.crop+=n;
    tell(b,s,'basket',n);
    return 1;
  }
  function compost(m,place,quantity){
    if(m.watershed?.v===1)returnTo(m.watershed,place,quantity*.023);
  }
  P.BIOME={found,step,localSeed,world,get,exposure,fishing,land,releaseKeeper,tend,habitat,margin,supply,net,sediment,harvest,compost};
})();
