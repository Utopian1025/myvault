// 同一条鱼只结算一次。城堡、远行和桌面共用咬钩时序与背包，动画只读状态。
(function(){
  'use strict';
  const P=window.PP, G=P.G, D=P.FISHDEX, E=()=>P.econ.E();
  let deskTip=null;
  function endDeskTip(){
    if(typeof deskTip==='function')deskTip();
    deskTip=null;
  }
  function tip(s,t=1.65){
    if(G.isle)return P.ui?.toast(s,t);
    endDeskTip();
    deskTip=P.ui?.toast(s,t,true);
  }
  const kindOf = scene=> ({home:'pond',brook:'river',forest:'river',mountain:'river',jungle:'river',
    lake:'lake',desert:'lake',savanna:'lake',snow:'polar',antarctic:'polar',
    cave:'cave',undergrove:'cave',metro:'sea',sea:'sea',beach:'sea'})[scene];
  // 岸名、脚下位置和希望浮漂落下的水面。只用来指路，手动抛竿仍按真实视线和水深。
  const shores={
    // 新石岸外的深水带。保留原站位与朝向，浮漂越过岸边的石舌，给大鱼留出回旋空间。
    home:[['林间泉钓岸',22,11,23.593,4.438]],
    jungle:[['竹溪回水湾',28,32.5,29.86,27.33],['藤荫潭',15,27,13.58,22.73]],
    desert:[['绿洲南坡',16.5,23.5,15.05,18.19],['沙丘西岸',6.5,17,11.43,17.4]],
    // 南岸看湖心洄游，西湾看水草浅滩。夜间的萤光鱼和月光鳗需要不同的水深。
    // 站在石台的临水侧，让开身后的老树和西湾移栽位。原落漂点和鱼群水深不变。
    lake:[['南岸芦汀',25.5,29.5,23.17,24.52],['西湾钓石',14.5,25,17.06,22.63]],
    beach:[['贝沙长滩',31.5,15,28.33,10.51],['椰湾潮汀',11.5,10,14.51,5.4]],
    sea:[['南礁水道',23,41.5,17.78,39.78],['东岸浅礁',40.5,26.5,43.93,22.2]],
    snow:[['冰湖钓口',31,23.5,31.98,18.09]],
    // 从海岬伸向外侧的冰下海沟，西岸保留冰缘。两个落漂点使用同一套钓线净空和鱼种判据。
    antarctic:[['蓝冰海岬',28.5,15,23.98,3.10],['西岸冰穴',13,16.5,13.41,11.02]]
  };
  const banks=Object.fromEntries(Object.entries(shores).map(([scene,rows])=>[scene,rows.map(
    ([name,u,v,x,y])=>({name,u,v,aim:[x,y],bank:true,yaw:Math.atan2(y-v,x-u)})
  )]));
  const bankList=id=>banks[id||'home']||P.DEST?.local(id)?.spots||[];
  const count=k=>k==null?1:typeof k==='string'&&Object.hasOwn(D.BAIT,k)?Math.max(0,Math.floor(Number(E().bag?.[D.BAIT[k].item])||0)):0;
  const uses=k=>k!=='lure'?count(k):count(k)?(count(k)-1)*8+Math.min(8,E().lureUses||8):0;
  // 潭里有三处觅食带。鱼种、季节、时段和数量用实际图鉴与生态账。落漂处决定水域，站在哪岸没有特权。
  const periods={dawn:1,day:2,dusk:4,night:8};
  const eddies={
    pier:{sign:'水面追虫',bait:'cricket'},willow:{sign:'草根冒泡',bait:'dough'},maple:{sign:'洄流翻银',bait:'worm'}
  };
  let shoals=null;
  function feeding(){
    if(!P.BROOK||!G?.save||!P.econ?.E)return [];
    const env=P.env?.at?.('brook'),phase=env?.time?.phase||D.phase(),season=env?.season||'summer';
    const wet=env?.fx?.rain>.2||!!env?.fx?.storm,now=Date.now(),e=E();
    if(shoals&&shoals.e===e&&shoals.phase===phase&&shoals.season===season&&shoals.wet===wet&&
      now>=shoals.at&&now-shoals.at<500)return shoals.sites;
    const evening=phase==='dusk'||phase==='night',cold=season==='autumn'||season==='winter';
    const feedingNow={
      pier:evening?['medaka','darter']:wet?['minnow','darter','medaka']:['darter','minnow','medaka'],
      willow:evening?['yellowcat','loach','crucian']:wet?['loach','crucian','carp']:
        season==='spring'?['bitterling','crucian','carp']:['crucian','bitterling','carp'],
      maple:evening?['catfish','carp','loach']:cold&&phase==='dawn'?['trout','carp','loach']:
        season==='spring'?['mandarin','carp','loach']:['carp','loach','crucian']
    };
    const whole=D.pool('river','brook');
    const sites=[];
    for(const spot of P.BROOK.spots){
      if(!spot.eddy||!eddies[spot.id])continue;
      const [u,v,z]=spot.eddy,reach={...eddies[spot.id],id:spot.id,u,v,z};
      const local=P.DEST?D.pool('river','brook',reach):whole;
      const available=new Map(local.map(([fish])=>[fish.id,fish]));
      let target,best=0;
      for(const [i,id]of feedingNow[reach.id].entries()){
        if(!available.has(id))continue;
        const food=(P.ECO?.fishK?.(id,'brook')??1)*[1,.68,.41][i];
        if(food>best){best=food;target=available.get(id);}
      }
      if(!target)continue;
      const saved=e.creekPools?.[reach.id],age=now-(saved?.landed??-Infinity);
      const seen=!!(saved?.seen?.[target.id]&periods[phase]);
      // 起鱼会惊散这一小片，水流带来的食物让它渐渐恢复。不同钓点独立，不阻止继续抛竿。
      const alarm=Number.isFinite(age)&&age>=0?Math.max(0,1-age/165000):0;
      const prefs=D.PREF[target.id],bait=prefs.includes(reach.bait)?reach.bait:
        prefs.find(k=>['cricket','dough','worm','lure'].includes(k))||prefs[0];
      sites.push({...reach,spot,phase,target,alarm,seen,bait,landed:saved?.landed});
    }
    shoals={e,phase,season,wet,at:now,sites};return sites;
  }
  function drift(f){
    if(f?.scene!=='brook'||f.desktop||!Number.isFinite(f.u)||!Number.isFinite(f.v))return null;
    let best=null,d=4.64;
    for(const a of feeding()){
      const r=Math.hypot(f.u-a.u,f.v-a.v);
      if(r<d){d=r;best=a;}
    }
    return best;
  }
  function traceMessage(a){
    if(a.alarm>.56)return a.spot.name+'的鱼散开了，试试别处的水纹。';
    return a.spot.name+' · '+(a.seen?a.target.name:a.sign)+'，试试'+D.BAIT[a.bait].name+'。';
  }
  function poolRecord(id){
    const e=E();
    return (e.creekPools||={})[id]||={};
  }
  function landed(f,got){
    if(f.scene!=='brook'||!f.firstPerson||['junk','letter'].includes(got.eff))return;
    const a=drift(f);
    if(!a)return;
    poolRecord(a.id).landed=Date.now();
    shoals=null;
    P.save.soon();
  }
  // 只认约两步内、眼前实际出现的觅食鱼。每个钓点按鱼种与四个时段各记一次，不累计奖励。
  function observe(fp){
    if(!fp?.under||!fp.swim||!P.BROOK?.feedingNear)return;
    const now=performance.now();
    if(now<(fp.nextShoalAt||0))return;
    fp.nextShoalAt=now+147;
    const q=fp.q,cp=Math.cos(fp.pitch);
    for(const p of P.BROOK.feedingNear(q,now/1000)){
      const a=p.reach;
      if(!a||a.seen||a.alarm>.56)continue;
      const x=p.u-q.u,y=p.v-q.v,z=(p.z-q.z-.75)*1.155/2.83,d=Math.hypot(x,y,z);
      const sight=cp*(x*Math.cos(fp.yaw)+y*Math.sin(fp.yaw))+Math.sin(fp.pitch)*z;
      if(d>2.71||sight<.72*d)continue;
      // 眼睛和身向不总是同步，特别是窄窗、自由环拍和第一人称潜泳。
      // 只认上一帧真正落在取景框中的鱼，屏幕外擦肩而过不会提前揭底。
      const c=fp._cam;
      if(c?.eye){
        const dx=p.u-c.eye[0],dy=p.v-c.eye[1],dz=(p.z-c.eye[2])*1.155/2.83;
        const cs=Math.cos(c.yaw),sn=Math.sin(c.yaw),co=Math.cos(c.pitch),si=Math.sin(c.pitch);
        const fwd=dx*cs+dy*sn,side=dy*cs-dx*sn;
        const r=(fwd*co+dz*si)*Math.tan(c.fov*.5)*.94,rect=P.isle?.rect?.();
        if(r<=0||Math.abs(side)>r*(rect?.vh?rect.vw/rect.vh:1)||Math.abs(dz*co-fwd*si)>r)continue;
      }else if(fp.orbit)continue;
      const seen=poolRecord(a.id).seen||={},bit=periods[a.phase];
      if(!bit||seen[p.species]&bit)continue;
      seen[p.species]=(seen[p.species]||0)|bit;
      shoals=null;P.save.soon();
      if(!G.save.settings.quiet&&!P.F?.hushed?.())tip(traceMessage({...a,seen:true}),2.2);
      return;
    }
  }
  function consume(f) {
    if(!f.bait||f.consumed)return true;
    if(!count(f.bait))return false;
    f.consumed=true;
    if(f.bait==='lure'){
      const e=E();e.lureUses=Math.max(0,Math.min(8,e.lureUses||8)-1);
      if(e.lureUses){P.save.soon();return true;}
    }
    P.econ.give(D.BAIT[f.bait].item,-1);
    return true;
  }
  // 一套小笺图样供选饵、听瀑亭和行囊使用。按真实外形认饵，缩到 32 像素仍留眼、足、虾须和钩尖。
  function baitArt(key){
    if(key?.startsWith('bait_'))key=key==='bait_corn'?'sweetcorn':key.slice(5);
    const ink='#433c3c',sepia='#90594a',light='#fff6d2',reed='#7a8753',blue='#446c7c';
    const path=(d,fill='none',stroke=ink,width=1.3)=>'<path d="'+d+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+width+'"/>';
    const shine=d=>path(d,'none',light,1.25),line=(d,c=ink,w=1)=>path(d,'none',c,w);
    const dot=(x,y,r,c)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'"/>';
    const eye=(x,y)=>dot(x,y,3,light)+dot(x-.3,y,2.1,ink)+dot(x-.85,y-.74,.78,light);
    let art;
    switch(key){
      case 'worm': {
        const tail='M9 31C5 25 12 13 19 14C29 14 22 34 35 33C43 33 52 22 45 14Q42 11 41 8';
        art=line(tail,ink,8.5)+line(tail,'#c57558',6.3)+line('M11 22Q15 13 21 16M29 28Q35 36 43 28','#edb880',2)+
          line('M5 27L12 28M9 18L14 22M14 12L16 18M26 14L21 18M23 25L30 23M30 36L32 30M39 29L41 35M44 24L49 27M43 18L49 17',sepia)+shine('M20 16Q24 17 24 22M45 24L44 25');
        break;
      }
      case 'blood': {
        art='';
        for(const d of ['M8 28Q3 14 16 11C37 5 17 32 33 35Q41 35 44 28','M10 36C21 42 17 16 36 15Q54 14 43 25','M26 9C38 3 42 22 31 26C15 32 6 19 17 17Q23 16 24 22']){
          art+=line(d,'#783935',4.4)+line(d,'#cd644e',2.7);
        }
        art+=line('M12 14L14 12M15 25L19 26M32 27L36 25M42 18L45 20M28 32L30 34','#f9b381',1.2);break;
      }
      case 'shrimp':
        art=line('M29 17Q15 37 7 31Q2 28 11 27M27 19C-7 33 2 8 18 13M26 20L15 35M30 22L24 33M33 21L30 31M37 22L36 28',sepia,1.15)+
          path('M39 30Q41 27 46 28Q55 34 54 40L46 37Q40 42 34 38Q38 34 39 30Z','#c77450')+
          path('M6 16L19 16Q27 4 40 11Q53 17 46 30L39 31Q43 23 36 21Q28 27 18 24L14 20Z','#e89c70')+
          path('M15 19L24 18L31 11L35 20L25 24L19 24Z','#c6734e','none')+
          line('M28 12Q26 21 32 24M35 10Q31 16 37 21M43 13Q38 15 38 22M48 19L40 24M47 25L42 27M43 33L48 36',sepia,1.1)+
          shine('M25 14Q30 10 35 12M38 12L41 14M42 18L45 20')+eye(19,18);break;
      case 'hopper':
        art=line('M14 16Q10 7 4 6M16 14Q16 6 9 4M19 24L12 34L9 34M20 24L24 35L28 36M34 14L45 34L49 34')+
          path('M15 23Q20 15 47 17L53 14Q47 25 26 28Z','#e7bc5d')+
          path('M18 15Q32 11 52 16Q41 23 19 22Z','#94a053')+
          path('M9 20Q10 10 19 13L25 15L21 24L17 26L14 24L11 25Z','#a5a55b')+
          path('M20 24L34 11Q37 9 38 13L44 35L48 37L41 37L35 16Q28 27 20 24Z','#c4b85d')+
          line('M22 19L28 17M40 19L50 16M18 15L17 21L21 23',reed)+eye(14,17)+shine('M26 21L34 14');break;
      case 'cricket':
        art=line('M17 20C13 1 40 2 46 7M15 22Q6 13 5 6M14 24L8 33L5 34M21 24L18 33L22 37M26 25L31 35M40 18L52 9M41 21L53 18M31 15L41 30L45 31',ink,1.35)+
          path('M14 25Q18 12 30 15Q39 12 46 18L42 24Q33 32 14 25Z','#72513c')+
          path('M19 17Q29 13 45 18L31 23L20 23Z','#9e7045')+
          path('M11 23Q10 17 17 17L21 18L20 25L14 28L11 27Z','#574738')+
          path('M22 27Q25 15 34 14L46 35L51 36L45 37L33 20Q29 26 22 27Z','#b68349')+
          eye(14,22)+shine('M22 18L27 18M26 22L32 17M36 16L40 17');break;
      case 'duck':
        art=line('M5 31Q16 36 29 32M25 36Q47 34 50 29M34 37L42 36',blue,1.3)+
          line('M20 18Q21 25 15 30M35 16Q42 24 35 31',reed)+
          path('M23 20C6 24 6 9 15 10C25 9 24 17 23 20ZM24 19C22 9 34 3 36 11C38 18 29 20 24 19Z','#98a856')+
          path('M32 23C29 17 45 13 48 20C51 28 37 30 32 23ZM31 23C23 31 16 26 20 20C23 16 29 17 31 23Z',reed)+
          line('M14 14L21 18M32 11L26 17M35 22L44 20M23 21L28 23','#e8d479',1.24)+dot(13,24,2,'#b6aa55');break;
      case 'minnow':
        art=line('M8 33Q26 37 42 32M27 38L36 37',blue)+
          path('M20 15L24 8L33 16M25 26L28 32L32 27M39 19L54 11L50 20L54 27L39 23','#c18b55')+
          path('M5 22Q17 7 43 19L43 23Q20 38 5 22Z','#c9bf94')+
          path('M6 21Q16 8 43 19L43 21L22 20Q14 16 6 21','#758781','none')+
          line('M19 15Q26 20 18 27M9 24L6 23M22 22L40 21',blue)+shine('M13 24Q19 28 24 25M27 24L34 23')+eye(14,20);break;
      case 'dough':
        art=path('M19 15Q21 5 30 7Q38 8 38 17Q36 25 26 24Q18 25 19 15Z','#e7c58a')+
          path('M8 29Q7 24 13 22Q18 15 25 20Q33 29 23 33C17 36 9 34 8 29Z','#f5daa2')+
          path('M26 26Q28 19 33 19Q37 15 42 19Q50 19 49 28Q46 35 38 35Q30 36 26 26Z','#dcb678')+
          line('M10 30Q18 35 24 30M31 29Q40 36 46 28M39 24L42 22M28 17Q29 13 33 13','#b78756',2)+shine('M12 25L18 21L22 23M24 12L29 10M31 24Q37 19 40 21')+dot(19,37,1.4,sepia)+dot(25,36,1,sepia);break;
      case 'sweetcorn':
        art=path('M15 22Q7 18 12 13Q18 5 25 8Q31 10 27 22L20 25Z','#db9038')+
          path('M28 19Q26 12 34 12Q44 11 47 17Q48 21 38 29L33 28Z','#efb849')+
          path('M10 29Q8 21 21 19Q31 17 32 24L30 35L24 37Z','#f3be56')+
          line('M18 30L24 34L29 29L28 35L24 36Z M30 20Q34 26 39 26M18 19L23 18','#be782c',1.5)+
          shine('M14 15L19 11L23 11M14 24L21 22L27 23M32 16L39 15L43 17');break;
      case 'leaf':
        art=path('M13 30Q4 27 9 20Q7 15 14 13Q17 7 22 12Q29 4 38 13Q46 10 46 18Q54 23 47 27Q46 34 39 32Q34 38 25 34Q18 36 13 30Z','#899954')+
          path('M15 28Q10 18 19 21Q27 13 32 18Q39 15 43 21Q39 34 31 31Q22 37 15 28Z',reed)+
          line('M13 17Q20 30 35 32M17 25L19 18M25 29L33 24M42 15Q39 23 34 24','#d8ce76',1.75)+
          path('M26 11Q24 21 30 35L34 34Q27 19 30 9Z','#b78d52');break;
      case 'lure':
        art=line('M9 18L4 18L4 22L7 20M21 26L21 33Q17 39 14 33L15 30L17 32M22 34Q27 39 29 32M46 13L51 12Q57 20 50 22L48 19L51 18',ink,1.4)+
          path('M10 23L4 31L11 30L15 24','#c9b799')+
          path('M7 21Q8 13 21 13Q29 11 44 9L48 12Q32 26 17 27Q9 27 7 21Z','#df9c4e')+
          path('M8 19Q11 11 26 12L44 9L46 11Q25 18 8 19Z','#aa5041','none')+
          line('M20 14L24 18M27 13L30 17M35 12L38 14',ink,1.55)+shine('M18 24L28 21L39 16')+eye(14,19);break;
      case 'jerky':
        art=path('M10 17L15 11L31 26L27 32L19 28Z M20 12L27 8L30 13L43 25L42 32L37 34L28 27Z M35 10L41 12L45 19L50 32L44 34L39 23Z','#a65740')+
          line('M15 16L26 26M23 12L37 26L39 31M39 14L46 29','#e5a267',1.5)+line('M15 20L20 26M28 18L33 25M44 23L47 30','#773d35');break;
      case '':case null:
        art=line('M4 33L14 32M34 33L48 32M10 38L34 37',blue)+
          path('M28 9L31 8L33 26C34 40 11 40 12 23L13 16L21 23L15 22Q15 32 22 32Q30 32 29 26Z','#c7924f')+
          dot(29,9,5,ink)+dot(29,9,3.6,'#e4b366')+dot(29,9,2,ink)+line('M27 2L29 9M27 16L33 15M27 14L33 13M28 18L34 17',blue,1.3)+shine('M31 22L31 27');break;
      default:return '';
    }
    return '<svg class="bait-etch" viewBox="0 0 58 46" aria-hidden="true" stroke-linecap="round" stroke-linejoin="round">'+
      '<path d="M5 34C16 38 31 31 53 34Q41 38 23 38L9 36Z" fill="#79432c" opacity=".16"/>'+art+'</svg>';
  }
  // 水边随行的饵盘直接借水面作画。四种岸形分别画沟渠、石壁、暗礁和冰舌。
  // 水草在纸外侧叠色，字与鱼之间保持大块空白。所有形状用本作的钓具与水域重新画。
  function stillWater(kind='river'){
    const cold=kind==='polar',dark=kind==='cave',sea=kind==='sea';
    const shore=cold?'<path d="M0 14L40 25L73 6L97 27L114 26L130 39L139 39L147 43H0Z" fill="#abc4d7"/>'+
      '<path d="M44 26L72 6L97 27L82 22L76 29L57 25L63 20ZM0 22L22 29L14 35H0Z" fill="#fffef5"/>'+
      '<path d="M0 23L37 30L51 42L88 44H0Z" fill="#708fab"/>':
      sea?'<path d="M0 7Q25 11 29 20L33 32L51 30L70 39L86 43H0Z" fill="#749699"/>'+
      '<path d="M21 38L53 31L64 34L75 42L100 44H50Z" fill="#567983"/>'+
      '<path d="M118 41L135 20L135 40ZM139 42L138 24L148 42Z" fill="#fbf8ef" stroke="#92abab" stroke-width=".6"/>'+
      '<path d="M116 42L149 42L145 46H122Z" fill="#ae7460"/>':
      dark?'<path d="M0 0H148Q141 8 126 9L119 20L113 11L99 13L86 28L81 18Q54 16 58 32Q61 41 69 43H0Z" fill="#517383"/>'+
      '<path d="M0 0H80L48 10L43 27L37 16L27 38L41 44H0Z" fill="#345368"/>':
      '<path d="M0 14Q27 26 52 15Q64 13 79 25Q84 32 107 28L132 32L144 31L156 38H0Z" fill="#b3c7bb"/>'+
      '<path d="M0 10L23 14L41 22L52 23L66 31L100 35L121 39L69 41L45 39L35 43H0Z" fill="#809f9a"/>'+
      '<path d="M17 34L23 23L20 24L26 13L31 24L29 23L35 34ZM29 35L34 24L33 25L36 17L41 27L39 26L46 36Z" fill="#537884"/>'+
      '<path d="M0 36L33 33L68 37L95 43L39 45H0Z" fill="#577b7d"/>'+
      '<path d="M137 13Q141 13 144 16Q146 13 150 14M150 19Q154 19 156 22L160 21" stroke="#6d8f91" stroke-width="1.35" fill="none"/>';
    const rim=cold?'<path d="M0 57L20 53L45 58L60 68L72 67L109 79H0Z" fill="#9cb7c9"/>'+
      '<path d="M0 57L20 53L45 58L35 62L57 68L22 67L24 62L0 66Z" fill="#e6f0f4"/>':
      '<path d="M0 54Q17 64 39 64L66 75L98 80H0Z" fill="#4a7380"/>'+
      '<path d="M25 77Q24 62 12 52Q26 55 31 73Q34 55 54 48Q40 56 34 75Q46 66 57 68Q45 72 39 78Z" fill="#2d596b"/>'+
      '<path d="M33 74Q32 54 22 41M27 75Q29 52 34 43" stroke="#284957" stroke-width="1.15" fill="none"/>'+
      '<path d="M19 35L23 44M36 39L33 47" stroke="#b07152" stroke-width="3.2"/>'+
      '<path d="M26 70Q13 52 4 62Q17 60 26 70M38 73Q47 61 60 60Q47 65 38 73" fill="#88a080"/>';
    return '<svg class="tide-bank" viewBox="0 0 226 80" preserveAspectRatio="none" aria-hidden="true" stroke-linecap="round">'+
      '<circle cx="114" cy="28" r="16" fill="#edbd76" opacity=".57"/>'+shore+
      '<path d="M0 42L92 41L142 45L155 43L202 44L185 49L217 49L186 62L205 66L170 77L194 79H0Z" fill="#a7c7c7"/>'+
      '<path d="M0 48L32 47L97 54L75 55L128 59L90 62L179 69L138 71L164 75L150 80H0Z" fill="#759ca5" opacity=".73"/>'+
      '<path d="M43 47L72 49M142 47L119 47M157 52L179 53M74 67L119 65M93 71L135 73M78 52L91 52" stroke="#fbfbef" stroke-width="1.22"/>'+
      '<path d="M104 46L122 46M113 49L129 49" stroke="#f7d291" stroke-width="1.44"/>'+rim+'</svg>';
  }
  const shut='<button type="button" data-dismiss aria-label="收起"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6L18 18M6 18L18 6" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="1.8"/></svg></button>';
  const skip=(step)=>'<button type="button" data-skip="'+step+'" aria-label="'+(step>0?'下一排饵':'上一排饵')+
    '"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5L16 12L9 19" stroke="currentColor" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg></button>';
  // 选饵时保留当前画面中心的浮漂落点。桌面小景能露出上缘时就贴近岸脚，放不下时仍须能看到所有控件。
  function shoreLayout(el,site){
    el.toggleAttribute?.('data-still',!!G.save.settings.reduceMotion);
    el.layout=()=>{
      const room=Math.min(G.H,P.safeB?.()||G.H),width=G.W;
      const R=G.isle&&P.isle?.rect?.(),g=site?.desktop&&P.scene.geo();
      const left=R?.vx0||0,right=R?.vx1||width,low=Math.min(R?.vy1||room,room);
      const top=Math.max(0,R?.vy0||0);
      const cap=Math.min(width-12,Math.max(312,right-left-28));
      el.style.setProperty('--tide-fit',Math.floor(cap)+'px');
      el.style.setProperty('--tide-max',Math.floor(room-12)+'px');
      let rect=el.getBoundingClientRect(),z=parseFloat(getComputedStyle(el).zoom)||1;
      // 只显示完整一格。滚动、翻排、按键都从真实的饵格宽度计算。
      const list=el.querySelector('.tide-baits'),n=list?.childElementCount;
      if(n){
        const tray=list.parentNode;
        const slots=Math.min(5,Math.max(2,Math.floor((tray.clientWidth-46)/76)));
        const gap=n<=slots+1&&(tray.clientWidth/n>=71);
        const shown=gap?n:Math.min(n,slots);
        tray.toggleAttribute('data-full',n<=shown);
        el._slots=shown;
        const space=Math.max(1,list.clientWidth)/shown;
        const old=el._cell;el._cell=space;
        if(old!==space){
          list.style.setProperty('--cell',space+'px');
          const b=list.querySelector('.kfocus')||list.children[0];
          if(old)b.scrollIntoView({block:'nearest',inline:'nearest'});
          el._arrows?.();
        }
      }
      rect=el.getBoundingClientRect();
      const center=g?g.x0+g.W*.5:(left+right)*.5;
      const y=g?g.y0-rect.height-14:R?low-rect.height-Math.min(32,(low-top)*.044):(room-rect.height)*.5;
      el.style.left=Math.round(Math.max(5,Math.min(width-rect.width-5,center-rect.width*.5))/z)+'px';
      el.style.top=Math.round(Math.max(5,Math.min(room-rect.height-5,y))/z)+'px';
    };
  }
  // 唯一一条鱼讯随键盘、鼠标与触屏焦点更新，不在每份饵下重复抄一排鱼名。
  function browse(el,preview){
    const options=()=>[...el.querySelectorAll('button.sp:enabled')];
    const select=(b,scroll=false)=>{
      const a=options(),i=a.indexOf(b);if(i<0)return;
      el._ki=i;
      a.forEach(q=>q.classList.toggle('kfocus',q===b));
      if(scroll)b.scrollIntoView({block:'nearest',inline:'nearest'});
      preview(b);
    };
    el._preview=preview;
    el.addEventListener('focusin',e=>{
      const b=e.target.closest('.sp');if(b)select(b);
    });
    el.addEventListener('pointermove',e=>{
      const b=e.target.closest('.sp');
      if(!b||e.pointerType==='touch'||!e.movementX&&!e.movementY)return;
      if(b.disabled)preview(b);else if(!b.classList.contains('kfocus'))select(b);
    });
    const list=el.querySelector('.tide-baits');
    if(!list)return;
    const prev=el.querySelector('[data-skip="-1"]'),next=el.querySelector('[data-skip="1"]');
    el._arrows=()=>{
      const num=list.childElementCount,offset=Math.round(list.scrollLeft/(el._cell||1));
      prev.disabled=offset<1;next.disabled=offset+(el._slots||1)>=num;
      if(el._slots){
        el.style.setProperty('--view',el._slots/num*100+'%');
        el.style.setProperty('--shift',Math.max(0,Math.min(num-el._slots,offset))/num*100+'%');
      }
    };
    list.addEventListener('scroll',el._arrows,{passive:true});
    let wait=-Infinity;
    function shift(step){
      const start=Math.round(list.scrollLeft/el._cell),end=list.children.length-el._slots;
      const i=Math.min(end,Math.max(0,start+el._slots*step));
      if(start===i)return;
      list.scrollLeft=i*el._cell;
      select(list.children[step>0?Math.max(i,start+el._slots):Math.min(start-1,i+el._slots-1)]);
      el._arrows();
    }
    list.parentNode.addEventListener('wheel',e=>{
      if(e.ctrlKey||e.metaKey||Math.abs(e.deltaX)>Math.abs(e.deltaY)||!e.deltaY)return;
      e.preventDefault();e.stopPropagation();
      if(e.timeStamp-wait<150)return;
      wait=e.timeStamp;shift(Math.sign(e.deltaY));
    },{passive:false});
    for(const b of [prev,next])b.addEventListener('click',()=>shift(+b.dataset.skip));
  }
  function choose(site,go) {
    const saved=G.save.settings,pool=D.pool(site.kind,site.scene,site).map(([fish])=>fish);
    const H=P.FISHERY,h=H?.place(site.scene,site),here0=drift(site);
    const here=pool.includes(here0?.target)?here0:null;
    const live=pool.filter(f=>!['junk','letter'].includes(f.eff)).length;
    if(!live){tip(h?H.hint(h):'这里暂时没有鱼靠近',2.5);return false;}
    const like=k=>pool.filter(f=>D.PREF[f.id]?.includes(k)).sort((a,b)=>D.PREF[a.id].indexOf(k)-D.PREF[b.id].indexOf(k));
    const baits=Object.keys(D.BAIT).filter(count);
    // 有实际喂食迹象时先给出匹配的饵，随后是上次使用的饵与当下偏好。没有携带也能空钩。
    const weight=k=>+(here?.alarm<=.56&&here.bait===k)*200+ +(saved.bait===k)*100+like(k).length;
    baits.sort((a,b)=>weight(b)-weight(a));
    const el=document.createElement('div');
    el.className='seedpick baitpick tidepick';el.setAttribute('role','dialog');
    el.setAttribute('aria-label',D.WATERS[site.kind]+'选饵');
    const zone=D.WATERS[site.kind],place=here?.spot.name||(h?H.name(h):zone);
    const cue=here?(here.alarm>.56?'鱼群散开了':here.seen?here.target.name:here.sign):
      site.ice?'冰钓':h?.depth<1.35?'浅水':'';
    const title=place+(cue?' · '+cue:'');
    el.dataset.bay=site.kind;
    const rescue=here&&here.alarm>.56?'等鱼群游回来，或换个钓位':
      here&&!count(here.bait)?'听瀑亭有'+D.BAIT[here.bait].name+'，也能空钩':
      !baits.length?'溪湾钓场可以补饵':'浮漂沉下再收竿';
    const binfo={};
    const kinds=baits.map(k=>{
      const name=D.BAIT[k].name,list=like(k);
      const match=here&&here.alarm<=.56&&here.bait===k;
      const hint=match?(here.seen?here.target.name+'正在觅食':'水下有鱼在找这种饵'):
        list.length?list.slice(0,2).map(f=>f.name).join('、')+'爱吃':'这里的鱼不太爱吃';
      const n=uses(k),use=k==='lure'?'可用 '+n+' 竿':'还剩 '+n+' 份';
      binfo[k]={hint,fish:match?here.target:list[0],name,use};
      return '<button class="sp" data-b="'+k+'" aria-label="'+name+'，'+use+'，'+hint+'">'+baitArt(k)+
        '<span>'+name+'</span></button>';
    }).join('');
    binfo['']={hint:baits.length?'不用饵，可能要多等一会儿':rescue,name:'空钩',use:'不耗饵'};
    const start=binfo[baits[0]||''];
    const sign=kind=>'<i>'+kind.name+'</i> · '+kind.use;
    el.innerHTML='<div class="tide-title">'+stillWater(site.kind)+
      '<canvas class="tide-specimen" aria-hidden="true" width="192" height="98"></canvas>'+
      '<div class="tide-word"><b title="'+zone+'，目前有 '+live+' 种鱼讯">'+title+'</b><small aria-live="polite">'+start.hint+'</small></div>'+
      '<label class="let-go" title="这次只记入图鉴，放回原水域"><input type="checkbox" data-release>这竿放流</label>'+shut+'</div>'+
      '<div class="tide-tray">'+(baits.length?'<div class="tide-slide">'+skip(-1)+'<div class="sp-list tide-baits">'+
        kinds+'</div>'+skip(1)+'<i class="tide-range" aria-hidden="true"></i></div>':'')+
      '<button class="sp bare" data-b="" aria-label="空钩，不用饵，也许要等久些">'+baitArt('')+
      '<span>'+(baits.length?'空钩':'空钩试试')+'</span></button></div>'+
      '<div class="tide-cast"><span class="tide-supply">'+sign(start)+'</span>'+
      '<span class="tide-note">'+(baits.length?rescue:'浮漂沉下再收竿')+'</span></div>';
    const sample=el.querySelector('.tide-specimen');
    let chosen;
    const preview=b=>{
      const info=binfo[b.dataset.b];if(!info||info===chosen)return;
      chosen=info;
      el.querySelector('.tide-supply').innerHTML=sign(info);
      el.querySelector('.tide-word small').textContent=info.hint;
      const f=info.fish;
      sample.hidden=!f;
      if(f){
        const unseen=!(E().dex?.[f.id]?.n||here?.seen&&here.target===f);
        sample.classList.toggle('unseen',unseen);
        const ctx=sample.getContext('2d'),w=sample.width,h=sample.height;
        // 极小预览只显示已给出鱼名的水下实例。未识别的实际觅食踪迹仍用淡墨隐藏种属。
        const shade=unseen&&here&&here.target===f;
        const paint=P.AQUA?.paint(f.id,w,h,{yaw:.348,pitch:.18,dark:shade})||D.sprite(f.id,shade);
        ctx.clearRect(0,0,w,h);ctx.drawImage(paint,0,0,w,h);
      }
    };
    shoreLayout(el,site);browse(el,preview);
    // 只让这枚放流勾旁的导航、选饵键交给弹窗。空格仍归复选框，输入法合成和系统组合键不抛竿。
    const release=el.querySelector('input[data-release]');
    el._passKeys=(active,e)=>active===release&&!e.isComposing&&e.keyCode!==229&&!e.altKey&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&
      /^(?:Arrow(?:Up|Down|Left|Right)|Enter|Escape|[1-9wasdef])$/i.test(e.key);
    let done=false;
    el.addEventListener('click',ev=>{
      const button=ev.target.closest('button');if(!button||done||!el.isConnected||button.hasAttribute('data-skip'))return;
      const release=el.querySelector('[data-release]').checked;
      done=true;P.hud.close();
      if(button.hasAttribute('data-dismiss'))return;
      site.letGo=release;
      const k=button.dataset.b||null;
      if(k&&!count(k)){tip('这种鱼饵已经用完了');return;}
      saved.bait=k;go(k);
    });
    P.hud.pop(el,null);
  }
  // 听瀑亭自助饵箱。货架报的是单件价，拟饵额外显示可用竿数，选钓位只带路。
  function cabinet(go,nearby){
    const bank=P.BROOK;
    if(!bank||!nearby())return false;
    const el=document.createElement('article'),keys=['worm','cricket','dough','lure'];
    el.className='seedpick tidepick creek-box';
    el.setAttribute('role','dialog');el.setAttribute('aria-label','听瀑亭自助饵箱');
    const lore={worm:'沉入水底',cricket:'溪面轻点',dough:'揉成小团',lure:'每枚能用八次'};
    const offers=new Map(),owner=G.save;
    const priceIcon='<svg viewBox="0 0 22 16" aria-hidden="true"><path d="M5 8Q11 -1 21 8Q13 16 5 8L1 12L2 8L1 3Z" fill="#426478"/><circle cx="16" cy="6.6" r="1.35" fill="#fbf8ef"/><path d="M5 7L10 4L8 2L14 3" fill="#426478"/></svg>';
    const render=()=>{
      const pool=D.pool('river','brook').map(([fish])=>fish).filter(f=>!['junk','letter'].includes(f.eff));
      for(const key of keys)offers.set(key,P.METRO.quickQuote('brook',D.BAIT[key].item));
      const worm=offers.get('worm');
      const source=worm.first?(worm.stock?'首箱可混选 '+worm.stock+' 份':'首箱已空，去维洛拉补货'):'铁锚驿站供货';
      el.innerHTML='<div class="tide-title">'+stillWater('river')+
        '<div class="tide-word"><b>听瀑亭</b><small>自助饵箱</small></div>'+
        '<div class="creek-offer">小鱼干 <strong>'+E().fish+'</strong></div>'+shut+'</div>'+
        '<div class="creek-source">'+(E().fish?'点选买一份 · '+source:'小鱼干不够，仍能用空钩')+'</div>'+
        '<div class="sp-list">'+keys.map(key=>{
          const item=D.BAIT[key].item,q=offers.get(key),price=q?.unit||P.econ.baitQuote(item);
          const lovers=pool.filter(f=>D.PREF[f.id]?.includes(key)).sort((a,b)=>D.PREF[a.id].indexOf(key)-D.PREF[b.id].indexOf(key));
          const detail=lovers.slice(0,2).map(f=>f.name).join('、');
          const disabled=q?!q.ok:!price||price>E().fish;
          const empty=q&&!q.stock,low=disabled&&!empty&&price>E().fish;
          const info=empty&&q.first?'可自制或空钩':low?'还差 '+(price-E().fish)+' 个小鱼干':q?.why||lore[key]+(detail?' · '+detail:'');
          const left=q&&!q.first&&!empty?(key==='cricket'?'溪湾捉的，':'店余 '+q.stock+' 份，'):'';
          const pay=empty?(q.first?'售完':'等补货'):price;
          const name=D.BAIT[key].name,pack='有 '+uses(key)+(key==='lure'?' 竿':' 份');
          return '<button class="sp" data-stock="'+key+'" data-offer="'+left+info+'" title="'+left+info+
            '" aria-label="'+name+'，'+(empty?pay:'每份 '+pay+' 个小鱼干')+'，'+pack+'，'+left+info+'" '+(disabled?'disabled':'')+'>'+
            baitArt(key)+'<span>'+name+'</span><small><b>'+(empty?'':priceIcon)+pay+'</b><i>'+pack+'</i></small></button>';
        }).join('')+'</div>'+
        '<div class="creek-offer-note" aria-live="polite">点选买一份</div>'+
        '<div class="creek-ways"><small>带我去钓位</small><div>'+
        bank.spots.map(s=>'<button class="sp" data-spot="'+s.id+'">'+s.name+'</button>').join('')+
        '</div><span class="tide-note" aria-live="polite">到岸后按 L 抛竿</span></div>';
    };
    function inspect(b){
      const memo=el.querySelector('.creek-offer-note');
      memo.textContent=b?.dataset.offer||'选一处水纹看看';
      if(!b?.dataset.spot)return;
      const a=feeding().find(a=>a.id===b.dataset.spot);
      if(a)el.querySelector('.tide-note').textContent=traceMessage(a);
    }
    function focusStock(key,scroll,shouldFocus){
      const stock=key&&el.querySelector('button[data-stock="'+key+'"]:enabled');
      el._ki=stock?[...el.querySelectorAll('button.sp:enabled')].indexOf(stock):-1;
      if(stock)stock.classList.add('kfocus');
      el.querySelectorAll('button.sp').forEach((b,i)=>{
        const kn=document.createElement('i');kn.className='kn';kn.textContent=i+1;b.prepend(kn);
      });
      el.querySelector('.sp-list').scrollTop=scroll;inspect(stock||el.querySelector('[data-stock]'));
      if(shouldFocus&&stock)stock.focus({preventScroll:true});
    }
    el.addEventListener('click',e=>{
      const b=e.target.closest('button');
      if(!b||b.disabled||!el.isConnected)return;
      if(owner!==G.save||!nearby()||b.hasAttribute('data-dismiss'))return P.hud.close();
      const spot=bank.spots.find(p=>p.id===b.dataset.spot);
      if(spot){P.hud.close();go(spot);return;}
      const key=b.dataset.stock;
      if(!keys.includes(key)||e.detail>1)return;
      const id=D.BAIT[key].item,old=el.querySelector('.sp-list').scrollTop,q=offers.get(key);
      const paid=q?.unit||P.econ.baitQuote(id),ok=P.econ.buyBait(id,q);
      if(ok){G.save.settings.bait=key;P.save.soon();}
      render();
      // 购买后若余额不足，焦点留空，按 E 不会误购下一种。
      focusStock(key,old,!e.detail);
      el.querySelector('.tide-note').textContent=ok?'已放进背包 · '+D.BAIT[key].name+' × 1　花了 '+paid+' 个小鱼干':
        offers.get(key)?.why||'没有扣款，确认新价格后再选一次';

    });
    function refresh(){
      if(!el.isConnected||owner!==G.save||!nearby())return;
      if([...offers.values()].some(q=>q&&P.METRO.quickChanged(q))){
        // 进货、余额或世界时钟变化也会重画。保留物品与钓位的真实键号，不能跳到另一种货。
        const active=el.querySelector('button.sp:focus,button.sp.kfocus'),top=el.querySelector('.sp-list').scrollTop;
        const focused=!!active&&active===document.activeElement;
        const key=active?.dataset.stock,spot=active?.dataset.spot;
        render();focusStock(key,top,focused);
        if(spot){
          const target=[...el.querySelectorAll('button[data-spot]')].find(b=>b.dataset.spot===spot);
          if(target){
            el._ki=[...el.querySelectorAll('button.sp:enabled')].indexOf(target);
            target.classList.add('kfocus');if(focused)target.focus({preventScroll:true});
          }
        }
      }
      setTimeout(refresh,1000);
    }
    render();shoreLayout(el);browse(el,inspect);P.hud.pop(el,null);setTimeout(refresh,1000);return true;
  }
  const random=(a,b)=>a+(b-a)*Math.random();
  function next(f,from){
    const sp=D.rollBait(f.bait,f.kind,f.scene,drift(f),f);
    const body=sp&&D.individual(sp,f);
    if(!body){tip(P.FISHERY?.hint(P.FISHERY.place(f.scene,f))||'现在没有鱼靠近，换个时段再来吧');f.closed=true;return;}
    const [lo,hi,n,window]=D.BITE[sp.id]||[4,10,2,1.35];
    // 芦苇湾、护过的礁丛与观测过的极地出海口更容易找到鱼群。
    const come=from+random(lo,hi)*(f.bait?490:810)*(P.FIELDWORK?.fishingRate?.(f.scene,Date.now(),undefined,f)??1)*
      (P.BIOME?.fishing(f.scene,sp)?.wait??1);
    Object.assign(f,{sp,body,come,arrive:come+random(1700,3000),nibN:n,nib:0,nibT:0,
      win:Math.max(1150,window*1000),consumed:false,len:body.cm/45});
  }
  function start(site,bait,now=performance.now()){
    if(!site||typeof site.scene!=='string'||!Object.hasOwn(D.WATERS,site.kind)||
       kindOf(site.scene)!==site.kind||!count(bait)||!Number.isFinite(now))return null;
    const f={...site,ph:'fly',t0:now,bait,closed:false};
    next(f,now+600);
    return f.closed?null:f;
  }
  function bite(f,now,pulse){
    f.ph='bite';f.biteEnd=now+f.win;f.holdAt=null;f.rejoined=false;f.notified=false;pulse?.(f);
  }
  // 水晶球里仍能看着鱼游近、试探、咬钩。只在无法收竿时保留这条鱼剩余的反应时间。
  function blockReel(f,now,blocked){
    if(f?.ph!=='bite'||f.closed||!Number.isFinite(now)||now<f.t0)return;
    if(blocked){
      if(f.holdAt==null&&now<=f.biteEnd)f.holdAt=now;
    }else if(f.holdAt!=null&&now>=f.holdAt){
      // 每条鱼仅首次回来时保底 750 毫秒。反复开关不刷新时限，已超时的鱼无法追回。
      const left=f.biteEnd-f.holdAt;
      f.biteEnd=now+(f.rejoined?left:Math.max(750,left));
      f.holdAt=null;f.rejoined=true;
    }
  }
  function tick(f,now,pulse,blocked=false) {
    if(!f||f.closed||!Number.isFinite(now)||now<f.t0)return;
    if(f.ph==='fly'&&now-f.t0>=600){f.ph='wait';pulse?.(f);}
    else if(f.ph==='wait'&&now>=f.come)f.ph='come';
    else if(f.ph==='come'&&now>=f.arrive){
      if(!f.nibN)bite(f,now,pulse);
      else {f.ph='nibble';f.nibT=now;f.probe=now+random(700,1150);pulse?.(f);}
    }else if(f.ph==='nibble'&&now>=f.probe){
      f.nibT=now;f.probe=now+random(700,1150);
      if(++f.nib>=f.nibN)bite(f,now,pulse);else pulse?.(f);
    }else if(f.ph==='flee'&&now-f.fleeT>2200){
      if(!count(f.bait)){f.closed=true;return;}
      f.ph='wait';next(f,now);
    }
    if(f.ph==='bite'){
      blockReel(f,now,blocked);
      if(f.holdAt!=null)return;
      if(now<=f.biteEnd){
        if(!f.firstPerson&&!f.desktop&&!f.notified){
          f.notified=true;
          tip('咬钩了！按 E 或单击收竿',1.2);
        }
        return;
      }
      consume(f);f.ph='flee';f.fleeT=now;
      tip(f.sp.name+'游走了'+(!count(f.bait)?'，鱼饵已用完':'，等下一条吧'));
    }
  }
  function reel(f,p,now=performance.now()){
    if(!f||f.closed||f.holdAt!=null||!Number.isFinite(now)||now<f.t0)return null;
    const good=f.ph==='bite'&&now<=f.biteEnd;
    f.closed=true;
    if(good){
      // 窗口可能在咬钩时被收起很久。收竿前先结算其他地点的时间与栖息地，
      // 不能凭过去的鱼讯重复领鱼，生态变化导致的落空也不扣饵。
      P.worldTime?.flush();
      if(!D.available(f.sp,f)){tip('鱼已离开这里，饵还留着');return null;}
    }
    if(f.ph==='bite'&&!consume(f)){tip('饵已经用完了');return null;}
    if(!good){
      tip(f.ph==='nibble'?'还在试探，等漂沉下去再收':f.ph==='bite'||f.ph==='flee'?'慢了一点，它已经游走了':'收好鱼竿，饵还留着');
      return null;
    }
    const got=D.caught(p,f.sp,f);
    if(!got){tip('鱼沿着水草游远了');return null;}
    landed(f,got);
    return got;
  }
  const dip=(f,t)=>f.ph==='bite'?.32+Math.sin(t/60)*.08:f.ph==='nibble'?Math.max(0,1-(t-f.nibT)/250)*.12:Math.max(0,Math.sin(t/420))*.04;
  const phrase=f=>({fly:'抛竿',wait:'等鱼靠近',come:'水面有动静',nibble:'在试探，先别收',bite:'现在收竿！',flee:'鱼游走了'})[f.ph]||'收竿';
  let desk=null;
  const deskBlocked=()=>!!(document.hidden||document.querySelector('.seedpick,.orb-pop,.menu,.panel,.petbar.is-open,.souvenir-book'));
  // 最小化时可能没有后续绘制帧，先记住两种视图中正在发生的咬钩。
  if(typeof document!=='undefined')document.addEventListener?.('visibilitychange',()=>{
    if(!document.hidden)return;
    const now=performance.now();
    blockReel(desk,now,true);
    blockReel(P.isle?.fpState?.()?.fish,now,true);
  });
  function leaveDesk(){
    if(document.querySelector('.tidepick[data-desk]'))P.hud?.close();
    document.querySelector('.fishcard[data-desk]')?.remove();
    const prev=desk;desk=null;
    if(prev?.pet?.action==='fishDesk')prev.pet.interrupt(true);
  }
  function placeDeskCard(card,g){
    if(!card||!g)return;
    const dock=document.querySelector('.sdock')?.getBoundingClientRect?.();
    const width=G.W,height=G.H,safe=P.safeB?.()||height;
    // 侧栏在靠近桌面小景时才显现，用它的真实占位预留位置。视口过窄时改放到小景上方。
    const left=dock?.width&&dock.left<g.x0?dock.left:g.x0;
    const room=Math.floor(left-22),top=g.y0-17;
    card.style.width='';
    let rect=card.getBoundingClientRect();
    if(room<rect.width&&room>=276&&top<rect.height+10){
      card.style.width=room+'px';rect=card.getBoundingClientRect();
    }
    const side=room>=rect.width;
    card.style.right=(side?width-left+11:10)+'px';
    card.style.bottom=Math.min(height-rect.height-9,side?height-safe+20:height-top)+'px';
  }
  function valid(f){
    const p=f?.pet;
    if(!p||f.owner!==P.mainPet?.()||G.isle||!G.save||G.editing||!G.pets?.includes(p)||p.d.wild||p.held||p.airborne||p.inDoor||p.d.trip)return false;
    if(f.ph&&p.action!=='fishDesk')return false;
    const w=P.scene?.waterAt?.(f.x,f.y);
    return w&&w.scene===f.scene&&w.kind===f.kind&&w.shoreX===(f.bankX??f.shoreX)&&w.shoreY===(f.bankY??f.shoreY);
  }
  // 冰面和沙洲的颜色不代表钓位深度。悬停先看同一池的水深、时令和鱼讯，
  // 不移动落点，也不消耗饵料。点击时仍由 choose 重新核对当时的生态。
  function deskAdvice(hit){
    const H=P.FISHERY;
    if(!hit||!H||!D?.pool)return '';
    const site={...hit,desktop:true};
    if(D.pool(hit.kind,hit.scene,site).some(([f])=>H.animal(f)))return '';
    const h=H.place(hit.scene,site);
    return h.closed?'浅滩 · 找连通的水面':h.depth<1.35?
      (hit.ice?'冰下水浅 · 往潭心试试':'近岸太浅 · 试试深水'):H.hint(h);
  }
  function desktop(hit,pet){
    if(!hit||!D.WATERS[hit.kind])return false;
    // 从冰缘点到深潭，上一处的水深、到站和选饵提示都应让位于当前落点。
    P.scene?.endArrival?.();
    endDeskTip();
    if(desk){
      if(deskBlocked())return true;
      const f=desk;
      const canReel=valid(f)&&f.ph!=='walk';
      if(canReel)blockReel(f,performance.now(),false);
      leaveDesk();
      if(canReel&&reel(f,f.pet)){
        const card=document.querySelector('.fishcard'),g=P.scene.geo();
        if(card&&g){
          // 桌面下方留给场景和浮漂。横向空间不足时，退到上方，下一次选饵即收起。
          // 在通知测量前给出真实边界。延到下一帧才淡入时，布局会把整块鱼签看成空白。
          card.dataset.desk=f.scene;card.classList.add('in');
          placeDeskCard(card,g);
        }
      }
      return true;
    }
    if(!pet||pet.d.wild){tip('带一位伙伴来水边吧');return true;}
    if(pet.doorBusy()||pet.held||pet.airborne||pet.inDoor){tip('等伙伴站稳再抛竿吧');return true;}
    document.querySelector('.fishcard[data-desk]')?.remove();
    const site={...hit,desktop:true,pet,owner:P.mainPet?.()};
    choose(site,bait=>{
      if(!valid(site)||desk)return;
      const S=P.scene, g=S.geo(), depth=S.vdepth(),front=S.vground();
      const landing=S.waterAt(site.x,site.y,pet);
      if(!landing)return;
      site.bankX=site.shoreX;site.bankY=site.shoreY;
      site.shoreX=landing.shoreX;site.shoreY=landing.shoreY;
      const lane=depth?Math.max(0,Math.min(1,1+(site.shoreY-front)/depth)):.5;
      const walk={...site,ph:'walk',bait};
      pet.interrupt(true);pet.surf=null;pet.wade=0;pet._resume=null;
      desk=walk;
      pet.run('fishDesk',function*(){
        try{
          yield this.goto(site.shoreX,Math.abs(this.x-site.shoreX)>g.W*.22,lane);
          if(desk!==walk||!valid(walk))return;
          this.facing=site.x>=site.shoreX?1:-1;
          if(site.scene==='sea'){
            // 从礁底游向沙洲。真实水线仅在画面上缘，不能从海底向上抛竿。
            const px=this.x,py=this.y;
            this.anim='swim';this.transit=true;
            for(let k=1;k<=37;k++){
              const a=k/37,ease=a*a*(3-2*a);
              this.x=px+Math.sin(a*Math.PI)*Math.sin(a*6.28)*g.W*.027;
              this.y=py+(site.shoreY-py)*ease;
              this.surf={r:(this.y-g.y0)/g.u,fishDesk:true};
              yield .035;
            }
            this.transit=false;this.x=px;
          }
          if(desk!==walk||!valid(walk))return;
          this.surf={r:(site.shoreY-g.y0)/g.u,fishDesk:true};
          this.x=site.shoreX;this.y=site.shoreY;this.anim='sit';
          if(site.ice){this.jolt(-2,2);yield .36;}
          if(desk!==walk||!valid(walk))return;
          const hook=start(site,bait);
          if(!hook){tip('换一种鱼饵试试吧');return;}
          desk=hook;this.jolt(-2,1);
          yield ()=>desk!==hook||hook.closed;
        }finally{
          if(desk?.pet===this)desk=null;
          this.transit=false;this.tLane=null;this._resume=null;
          if(this.surf?.fishDesk){this.surf=null;this.y=this.floor;}
          this.anim='idle';
        }
      });
      if(pet.action!=='fishDesk')desk=null;
    });
    const popup=document.querySelector('.tidepick');
    if(popup){
      popup.dataset.desk=hit.scene;popup.dataset.owner=site.owner?.d.id||'';
      // 连续换景、咬钩的提示位于第 70 层。小窗选择鱼饵时，标题和按钮都要露在提示前面。
      popup.style.zIndex='71';
    }
    return true;
  }
  function drawDesktop(ctx,t){
    const f=desk;if(!f)return;
    if(!valid(f)){leaveDesk();return;}
    if(f.ph==='walk'){
      ctx.save();
      const s=G.S,phase=(t*.92)%1;
      ctx.strokeStyle='#fff7bd';ctx.lineWidth=Math.max(1,s*.84);
      ctx.globalAlpha=.86-phase*.42;
      ctx.beginPath();ctx.ellipse(f.x,f.y,(4+4*phase)*s,(2+1.4*phase)*s,0,0,6.284);ctx.stroke();
      if(f.pet.transit)for(let i=0;i<6;i++){
        const a=(t*1.25+i/6)%1;
        ctx.beginPath();ctx.arc(f.pet.x+(Math.sin(t*4+i)*4-5)*s,f.pet.y+6*s+a*22*s,(.6+a*1.6)*s,0,6.284);ctx.stroke();
      }
      ctx.restore();
      return;
    }
    const now=performance.now();
    tick(f,now,null,deskBlocked());
    if(f.closed){leaveDesk();return;}
    const x=f.x,y=f.y, sx=f.shoreX, sy=f.shoreY;
    if(![x,y,sx,sy].every(Number.isFinite)){leaveDesk();return;}
    const side=x>=sx?1:-1, s=Math.max(1,Math.min(3,Math.round(G.S||1)));
    const gripX=sx+side*5*s,gripY=sy-7*s;
    const a=gripX+side*13*s,b=gripY-17*s,fly=Math.max(0,Math.min(1,(now-f.t0)/600));
    const bx=a+(x-a)*fly,by=b+(y-b)*fly-Math.sin(fly*Math.PI)*13*s+dip(f,now)*7*s;
    const ready=f.ph==='bite';
    ctx.save();ctx.lineCap='round';
    const rod=(clr,w,off=0)=>{
      ctx.strokeStyle=clr;ctx.lineWidth=w*s;ctx.beginPath();
      ctx.moveTo(gripX-off,gripY);ctx.quadraticCurveTo(gripX+side*4*s-off,gripY-14*s,a-off,b);ctx.stroke();
    };
    rod('#483635',2.5);rod('#e5ae5b',1,.4*s);
    ctx.beginPath();ctx.moveTo(a,b);ctx.quadraticCurveTo((a+bx)*.5,by+(ready?0:3*s),bx,by);
    ctx.strokeStyle='#fffbe4da';ctx.lineWidth=1;ctx.stroke();
    if(fly===1){
      if(f.ice){ctx.fillStyle='#254e68';ctx.beginPath();ctx.ellipse(x,y,6*s,3*s,0,0,6.284);ctx.fill();}
      for(let k=0;k<2;k++){
        const p=(t*(ready?3:.85)+k*.5)%1;
        ctx.strokeStyle='rgba(226,255,253,'+(1-p)*.94+')';ctx.lineWidth=s;
        ctx.beginPath();ctx.ellipse(x,y,(3+p*9)*s,(1+p*3)*s,0,0,6.284);ctx.stroke();
      }
      if(['come','nibble','bite','flee'].includes(f.ph)&&!f.ice){
        const u=f.ph==='come'?Math.min(1,(f.arrive-now)/(f.arrive-f.come)):f.ph==='flee'?Math.min(1,(now-f.fleeT)/2000):0;
        const q=x+side*s*(u*20+3),r=y+s*(Math.sin(t*6)*.8+1);
        if(P.scene?.waterAt?.(q,r)?.scene===f.scene){
          ctx.fillStyle='#19536f80';ctx.beginPath();ctx.ellipse(q,r,4*s,1.3*s,.17*Math.sin(t*3),0,6.284);ctx.fill();
          ctx.fillRect(q+side*4*s,r+s*Math.sin(t*8),2*s,2*s);
        }
      }
    }
    ctx.fillStyle='#332f37';ctx.fillRect(bx-1*s,by-7*s,2*s,6*s);
    ctx.fillStyle='#fff7cd';ctx.fillRect(bx-1.5*s,by-3*s,3*s,3*s);
    ctx.fillStyle='#ec5732';ctx.fillRect(bx-1.5*s,by-5*s,3*s,2*s);
    const label=ready?'点水面收竿':phrase(f);
    ctx.font='14px '+(f.labelFont||=(window.getComputedStyle?.(document.documentElement)?.getPropertyValue('--story-text').trim()||'"PingFang SC","Microsoft YaHei",sans-serif'));
    const bounds=P.scene.vrect(),w=Math.ceil(ctx.measureText(label).width)+27;
    const px=Math.min(bounds.x1-w-3,Math.max(bounds.x0+3,x-w*.5));
    let py=Math.max(bounds.y0+3,y-11*s-22);
    // 伙伴的聊天气泡在前景之后绘制。先让出它所在的一行，窄窗口也能读到收竿提示。
    for(const p of G.pets){
      if(!p.bubble||p.inDoor||p.x<px-117||p.x>px+w+117)continue;
      const top=p.y-34*G.S*(p.scaleMul||1)-(p.d.note?30:0);
      const h=p.bubble.icon?Math.max(38,18*G.S):12+Math.min(3,p.bubble.lines?.length||Math.ceil((p.bubble.text?.length||1)/14))*17;
      if(py<top+7&&py+20>top-h-5)py=Math.max(bounds.y0+3,top-h-27);
    }
    // 浮漂、抛线、收竿共用同一朱色。按下的是水面，文字不截取指针。
    ctx.textAlign='left';ctx.translate(Math.round(px),Math.round(py));
    ctx.shadowColor='#18364f52';ctx.shadowBlur=5;ctx.shadowOffsetY=1;
    ctx.fillStyle=ready?'#aa4837':'#fbf8ef';
    ctx.beginPath();ctx.roundRect(0,0,w,21,10.5);ctx.fill();
    ctx.shadowColor='transparent';
    ctx.fillStyle=ready?'#fff4d9':'#375a70';
    ctx.fillRect(10,4,1.4,13);ctx.beginPath();ctx.ellipse(10.7,10,2.6,4.2,0,0,6.284);ctx.fill();
    ctx.fillStyle=ready?'#edbd76':'#aa4837';ctx.beginPath();ctx.ellipse(10.7,9,2.6,3.5,0,Math.PI,2*Math.PI);ctx.fill();
    ctx.fillStyle=ready?'#fffdf5':'#23394a';ctx.textBaseline='middle';ctx.fillText(label,18,10.7);ctx.restore();
  }
  P.ANGLING={baitArt,kindOf,bankList,cabinet,choose,start,tick,dip,reel,blockReel,phrase,desktop,deskAdvice,drawDesktop,leaveDesk,
    active:()=>desk,feeding,drift,observe};
})();
