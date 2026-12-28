// 伊芙的集雾网。以家园流域的等效水深记账，杯是当地盛器的份数。
// 雾提高捕集率，水源只能是这段时间真从叶面和池面蒸腾出的水。过境干风不生成水。
(function dewKeeper(){
  'use strict';
  const P=window.PP,{min,max,floor,exp}=Math;
  const TICK=900000,HOUR=4*TICK,CUP=1/128,NET=3*CUP,JAR=16*CUP,MIST=12*CUP;
  const wet=x=>min(1,max(0,x));
  const spots={rest:'bed',away:'path',wring:'net',draw:'jar',tend:'bedside'};
  const stored=s=>{
    const k=s?.dew;
    return k?k.mist+k.net+k.jar+k.use:0;
  };
  function fresh(slot,temp){
    return {
      v:1,slot,spring:0,springLeft:0,previous:'bed',since:slot*TICK,action:'rest',back:0,
      mist:0,net:0,jar:0,use:0,skin:temp,warm:temp,frozen:false,storm:false,
      intercepted:0,escaped:0,ground:0,condensed:0,overflow:0,
      drank:0,watered:0,guest:0,care:0,turns:0
    };
  }
  // 伊芙先前打来的一小壶泉水。只在首次入住时从本流域的地下水扣一次，干泉不补发。
  function settle(s,slot){
    if(s.dew)return s.dew;
    const k=s.dew=fresh(slot,s.heat);
    const amount=min(2*CUP,max(0,s.aquifer));
    s.aquifer-=amount;
    k.spring=k.springLeft=k.jar=amount;
    return k;
  }
  function escape(b,k,n){
    b.water.evap+=n;k.escaped+=n;
  }
  function returnToRoots(s,k,n){
    const soil=min(max(0,41-s.root),n);
    s.root+=soil;s.pool+=n-soil;
    k.ground+=n;
  }
  function wring(s,k,n){
    const amount=min(k.net,n),held=min(JAR-k.jar,amount),spill=amount-held;
    k.net-=amount;k.jar+=held;
    if(spill>0){k.overflow+=spill;returnToRoots(s,k,spill);}
    return held;
  }
  function drink(k,guest=false){
    if(k.jar<CUP)return 0;
    k.jar-=CUP;k.springLeft=max(0,k.springLeft-CUP);k.use+=CUP;k.drank+=CUP;
    if(guest)k.guest+=CUP;
    return CUP;
  }
  function tend(s,k){
    if(k.jar<CUP||s.root>41-CUP)return 0;
    k.jar-=CUP;k.springLeft=max(0,k.springLeft-CUP);k.watered+=CUP;
    returnToRoots(s,k,CUP);
    k.care+=.47*(1-k.care);
    return CUP;
  }
  // 只有路况允许才去林间巡视。出门后持有一个返程时刻，进出画面不重抽。
  function live(b,s,k,h,fog){
    if(k.storm||k.frozen)k.back=0;
    if(h<5||h>=21)return 'rest';
    if(k.back>b.slot)return 'away';
    if(k.frozen)return 'rest';
    if(!k.storm&&(h===5||h===8||h===15||h===19)&&k.net>=CUP*.5&&k.jar<JAR){
      wring(s,k,k.net);return 'wring';
    }
    if((h===6||h===13||h===18)&&drink(k))return 'draw';
    if(k.storm)return 'rest';
    if(h===10&&fog<.75){
      const duration=k.jar<3*CUP?2:3;
      k.back=b.slot+duration*4;return 'away';
    }
    if(h===7||h===16){
      if(s.root<34&&k.care<.57)tend(s,k);
      return 'tend';
    }
    return 'rest';
  }
  // 只由流域每小时调用。第一次可能只有 1 至 3 个刻钟，已结算的时段不再汇集。
  function step(b,s,c,d,h,emitted){
    if(!b||b.sites?.home!==s||!s||!Number.isSafeInteger(b.slot)||b.slot%4||
       s.dew?.slot>=b.slot||!(d>0&&d<=1/24)||!Number.isFinite(emitted)||emitted<0)return;
    const k=settle(s,b.slot-b.sky.length),hours=24*d;
    if(!k.turns)k.warm=k.skin=c.T;
    let fog=0;
    for(const a of b.sky)if(a.kind==='fog')fog++;
    fog/=max(1,b.sky.length);
    const night=h<=7||h>=19,wind=wet(c.wind/3);
    const shade=wet(s.shade*.42+s.cover*.58);
    const ground=wet(.57*s.root/32+.27*s.aquifer/43+.16*s.pool/20);
    const damp=wet(.47*ground+.21*shade+.57*fog+.19*wet(c.rain/8));
    // 白天留在岩石中的暖意消退得慢，夜里细线比岩面先冷。霜冻和强风都妨碍采露。
    const sun=night?0:c.sun;
    k.warm+=(1-exp(-hours*.084))*(c.T+sun*3-k.warm);
    const cloth=c.T+(night?-1.82*(1-.65*wind):sun*(1.95-.71*shade));
    k.skin+=(1-exp(-hours*.97))*(cloth-k.skin);
    k.frozen=k.skin<(k.frozen?.54:-.66);
    k.storm=c.storm||c.wind>=2.8;
    const cool=wet((k.warm-k.skin-.61)/4.5);
    const supply=max(0,min(emitted,b.water.evap))*(.043+.096*damp+.067*shade);
    const intercepted=min(max(0,MIST-k.mist),supply);
    k.intercepted+=intercepted;k.mist+=intercepted;b.water.evap-=intercepted;
    const available=k.storm||k.frozen?0:wet(fog*.42+cool*max(0,damp-.26)*.58)*(.91+.28*wind);
    const drop=k.mist*(1-exp(-available*hours));
    k.mist-=drop;k.net+=drop;k.condensed+=drop;
    // 缸有盖，热天散失的是过境雾和网面水膜。滴水经竹槽落缸，满缸后流进苗床。
    const blown=k.mist*(1-exp(-hours*(.034+.163*wind+.29*sun)*(1-.57*damp)));
    const dry=k.frozen?0:k.net*(1-exp(-hours*(.027+.12*wind+.48*sun)*(1-.82*damp)));
    k.mist-=blown;k.net-=dry;escape(b,k,blown+dry);
    if(k.net>NET)wring(s,k,k.net-NET);
    if(!k.frozen&&!k.storm)wring(s,k,max(0,k.net-CUP*1.41)*(1-exp(-.46*hours)));
    const returned=k.use*(1-exp(-.16*hours));
    k.use-=returned;escape(b,k,returned*.28);returnToRoots(s,k,returned*.72);
    k.care*=exp(-hours*(.035+.031*sun));
    const action=live(b,s,k,h,fog);
    if(action!==k.action){
      k.previous=spots[k.action];k.since=b.slot*TICK;k.action=action;
    }
    k.slot=b.slot;k.turns++;
  }
  function describe(k,h){
    if(k.away)return '伊芙沿山路出门了，过午就回。';
    if(h<5||h>=21)return '灯熄了，伊芙已经睡下。';
    if(k.frozen)return '网眼结了霜，等暖和些再取水。';
    if(k.storm)return '风太急，伊芙把网收进了檐下。';
    if(k.action==='wring')return '伊芙在拧网，水珠顺着竹槽落进缸里。';
    if(k.action==='tend')return '伊芙在查看嚼草苗的新叶。';
    if(k.action==='draw')return P.DEW_KEEPER_ART?.occupies?.(k,'jar')===false?'伊芙正捧着杯子，缸边空出来了。':'伊芙在缸边舀水。';
    if(k.source==='spring')return '缸里是伊芙先前打来的山泉。';
    if(k.fill>=.999)return '缸满了，溢水槽通着苗圃。';
    if(k.canWring)return '网线沉甸甸的，可以拧水了。';
    if(!k.cups)return '缸里还凑不够一杯，等雾落到网上。';
    return '伊芙在窗边补网。';
  }
  function snapshot(b,now){
    const s=b?.sites?.home,k=s?.dew,slot=k?.slot??b?.slot??floor(now/TICK);
    const action=k?.action||'rest',spot=spots[action],jar=k?.jar||0,net=k?.net||0;
    const frozen=!!k?.frozen,storm=!!k?.storm,cups=floor(jar/CUP),canDraw=!frozen&&cups>0;
    const boundary=floor(slot/4)*HOUR,until=boundary+HOUR;
    const hour=new Date(slot*TICK).getHours();
    const observed=min(now,((b?.slot??slot)+1)*TICK);
    const out={action,spot,away:action==='away',asleep:action==='rest'&&(hour<5||hour>=21),
      previous:k?.previous||spot,since:k?.since??slot*TICK,until,
      slot,slotProgress:wet((observed-boundary)/HOUR),net:net/NET,fill:jar/JAR,cups,
      canWring:!frozen&&!storm&&net>=CUP*.25&&jar<JAR,canDraw,
      canWater:canDraw&&!storm&&s.root<=41-CUP,frozen,storm,
      seedlings:wet(.37*(k?.care||0)+.47*(s?.root||0)/32+.24*(s?.cover||0))};
    out.source=jar<=0?'empty':!k.springLeft?'mist':k.springLeft>=jar?'spring':'mixed';
    out.sourceLine=out.source==='spring'?'伊芙先前从山泉打来的水。':
      out.source==='mixed'?'晨雾凝下的水，缸底还有先前的山泉。':
      out.source==='mist'?'这是网布上凝下的雾水。':'还没有攒下水。';
    out.pending=(P.METRO?.pending?.()||0)>0;
    if(out.pending){
      out.canDraw=out.canWring=out.canWater=false;
      out.line='正在核对离开这段时间收了多少露水，请稍后再来。';
    }else out.line=describe(out,hour);
    return out;
  }
  // 只读。不能因远处看见屋顶、开手记或补动画就结算居民日程。
  const read=()=>snapshot(P.BIOME?.world?.(),Date.now());
  const fail=line=>({ok:false,line,amount:0});
  function act(verb){
    if(verb!=='wring'&&verb!=='sip'&&verb!=='water')return fail('看看缸里的水位吧。');
    const owner=P.G?.save;
    // 离线数月也不把剩余的整段追赶压在玩家按键的这一帧。
    if(P.worldTime?.resume)P.worldTime.resume();else P.worldTime?.flush?.();
    const b=P.BIOME?.world?.(),s=b?.sites?.home,k=s?.dew;
    if(!k||owner!==P.G?.save)return fail('缸里还没有攒下水。');
    const v=snapshot(b,Date.now());
    if(v.pending)return fail(v.line);
    if(v.frozen)return fail('网和缸都结冰了。');
    if(v.storm&&verb!=='sip')return fail('等风小一些再到檐下。');
    let amount,line;
    if(verb==='wring'){
      if(!v.canWring)return fail(k.jar>=JAR?'水缸已经满了。':'网上的水珠还很少。');
      amount=wring(s,k,k.net);line='拧下的水顺着竹槽流进缸里。';
    }else{
      if(!v.canDraw)return fail('缸里还凑不够一杯水。');
      if(verb==='water'){
        if(!v.canWater)return fail('苗床已经湿透了。');
        amount=tend(s,k);line='水顺着苗根慢慢洇进土里。';
      }else{
        amount=drink(k,true);line=v.source==='spring'?'舀了一杯伊芙先前打来的山泉。':'舀了一杯清水。';
      }
    }
    P.save?.soon?.();
    return {ok:true,amount,line};
  }
  P.DEW_KEEPER={settle,step,stored,read,act,CUP,NET,JAR,MIST};
})();
