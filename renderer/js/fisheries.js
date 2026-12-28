// 水域先由真实湖床与通道决定，然后才查物种、食物、季节和人。看图鉴、移镜头和
// 打开选饵窗都只读同一份数据，不增加鱼，也不刷新鱼群的警觉。
(function fisheries(){
  'use strict';
  const P=window.PP,B=P.BASINS;
  const {max,min,floor,round,sqrt,abs}=Math;
  const sat=x=>max(0,min(1,x));
  const animal=f=>f&&!['junk','letter'].includes(f.eff);
  // 留下当地能维持的类群。温泉和季节性小池即使有个深孔，也不会长出湖河的大鱼。
  const local={
    home:'medaka goldfish koi crucian bitterling minnow loach',
    lake:'crucian minnow bitterling loach crayfish medaka carp grass yellowcat mandarin catfish sakura goldcarp glowfish mooneel',
    jungle:'crucian minnow loach medaka darter yellowcat',
    forest:'minnow medaka darter loach crucian bitterling',
    mountain:'minnow darter',
    desert:'medaka',savanna:'medaka minnow loach',
    snow:'char icefish',antarctic:'silvercod icefish',
    cave:'loach glowfish caver crayfish',undergrove:'caver glowfish loach',
    beach:'goby mackerel snapper puffer',metro:'goby mackerel snapper puffer',
    sea:'goby reef mackerel snapper puffer'
  };
  for(const [id,keys] of Object.entries(local))local[id]=new Set(keys.split(' '));
  const predators=new Set(['trout','catfish','mandarin','yellowcat','mooneel','goldcarp','snapper','silvercod']);
  const veg=new Set(['crucian','bitterling','grass','medaka','koi','goldfish']);
  const benthic=new Set(['goby','loach','crayfish','caver','yellowcat','catfish']);
  function flags(a,u,v){
    const i=floor((v-B.min)*B.n)*B.width+floor((u-B.min)*B.n);
    // 同一张连通区间表也供每帧的洄游群采样。生成脚本保证区间已排序且互斥。
    let l=0,r=a.spans.length;
    while(l<r){
      const m=(l+r)>>>1,row=a.spans[m];
      if(i<row[0])r=m;
      else if(i>row[1])l=m+1;
      else return row[2];
    }
    return 0;
  }
  // 2D 是独立构图。按水面与土层的差、相通面积、离岸的格数测量，不把画布位置
  // 当作浮岛坐标。海岸内侧不相通的小潮池也不会继承外海的水量。
  function surveyDesk(W){
    const n=round(sqrt(W.water.length)),labels=new Int16Array(n*n).fill(-1);
    const pools=[],distance=new Int16Array(n*n),queue=[];
    const wet=i=>Number.isFinite(W.water[i])&&W.water[i]>W.h[i];
    const around=(i,fn)=>{
      if(i%n>0)fn(i-1);if(i%n<n-1)fn(i+1);
      if(i>=n)fn(i-n);if(i<n*(n-1))fn(i+n);
    };
    for(let i=0;i<labels.length;i++){
      if(labels[i]>=0||!wet(i))continue;
      const k=pools.length,a={id:i,area:0,volume:0,top:0,edge:false};
      pools.push(a);
      const nodes=[i];labels[i]=k;
      for(let j=0;j<nodes.length;j++){
        const t=nodes[j],depth=W.water[t]-W.h[t];a.area++;a.volume+=depth;a.top=max(a.top,depth);
        if(t%n===0||t%n===n-1||t<n||t>=n*(n-1))a.edge=true;
        let border=false;
        around(t,o=>{
          if(!wet(o)||abs(W.water[o]-W.water[t])>1.32){border=true;return;}
          if(labels[o]===-1){labels[o]=k;nodes.push(o);}
        });
        if(border){queue.push(t);distance[t]=1;}
      }
    }
    for(let j=0;j<queue.length;j++){
      const t=queue[j];
      around(t,o=>{if(!distance[o]&&labels[o]===labels[t]){distance[o]=distance[t]+1;queue.push(o);}});
    }
    return (u,v)=>{
      if(!W.ok(u,v))return null;
      const i=floor(v)*n+floor(u),a=pools[labels[i]];
      if(!a)return null;
      const d=W.water[i]-W.h[i];
      return {area:a.area,volume:round(a.volume),top:a.top,id:a.id,depth:min(d,.61+.681*(distance[i]||5)),edge:a.edge};
    };
  }
  const deskNames={desert:'泉眼',savanna:'草原饮水塘',cave:'洞潭',undergrove:'林下暗潭',forest:'林溪',mountain:'山溪'};
  function place(id='home',cast){
    const a=B.sites[id];
    if(!cast||!Number.isFinite(cast.u)||!Number.isFinite(cast.v)){
      return {id,depth:a?.top??3.81,area:a?.area??130,volume:a?.volume??272,top:a?.top??3.81,open:!!a?.open,flag:0,whole:true};
    }
    const {u,v}=cast;
    if(cast.desktop&&id!=='sea'){
      const d=cast.poolFloor;
      if(!d)return {id,depth:0,closed:true};
      const deep=d.edge&&d.area>128&&!!a;
      const open=deep&&a.open;
      const pool=deep?null:'desk'+d.id;
      return {id,depth:d.depth,top:deep?a.top:d.top,area:deep?a.area:d.area,volume:deep?a.volume:d.volume,
        open,flag:0,pool,closed:(!deep&&d.area<10),desk:true};
    }
    if(!a)return {id,depth:0,closed:true};
    if(cast.desktop&&id==='sea')return {...place(id),whole:false,desk:true,depth:4.61};
    let depth;
    if(id==='home'){
      const c=P.CITY;
      // 水面的落漂点由抛竿入口判定。水下仍与泉口连通的两翼也按真实水深控制体型。
      depth=c?.inSpring?.(u,v)?(c.inPond(u,v)?c.WL:c.CEIL)-c.groundZ(u,v):0;
    }else depth=P.DEST.depth(id,u,v);
    if(Number.isFinite(cast.clearDepth))depth=min(depth,cast.clearDepth);
    const flag=flags(a,u,v);
    return {id,depth,top:a.top,area:a.area,volume:a.volume,flag,sweep:cast.sweep,open:a.open,closed:!!(flag&1)||depth<.4};
  }
  function name(h){
    if(h.closed)return '水太浅或不通';
    if(h.pool&&h.area<42)return '岸边小水洼';
    if(h.id==='home')return '林间泉';
    if(h.id==='snow')return '冰下泉塘';
    if(h.id==='antarctic')return h.depth>3.3?'冰下海沟':'浅冰缘';
    if(deskNames[h.id])return deskNames[h.id];
    if(h.depth<1.35)return h.open?'潮间浅滩':'浅滩';
    if(h.depth<3.3)return h.open?'近岸浅湾':'水草湾';
    if(h.open)return h.id==='metro'?'港湾水道':h.id==='sea'?'礁间水道':'外海';
    if(h.id==='jungle'||h.id==='brook')return '回水潭';
    return h.depth>7.8?'湖心深槽':'湖汊';
  }
  function reserve(id){
    const s=P.BIOME?.get(id),k=P.WATERSHED?.atlas[id]?.pond||1;
    if(!s)return {k,depth:1,air:1,food:1,clear:1,cover:1,prey:1,adults:1,s:null};
    const depth=sat(s.pool/(21*k)),cover=sat(s.weeds/(14*k)*s.shelter+s.care*.38);
    return {s,k,depth,air:s.air,clear:1/(1+3.9*s.mud+.022*s.algae),cover,
      food:sat((s.siltFood+.41*s.algae)/(4.6*k)),prey:sat((s.fry+.36*s.shoal)/(2.1*k)),adults:sat(s.shoal/(5*k))};
  }
  function room(h,f,r=reserve(h.id)){
    if(h.closed||!Number.isFinite(h.depth))return 0;
    if(!animal(f))return h.pool||h.id==='desert'||h.id==='savanna'||h.id==='snow'?0:Infinity;
    const id=f.id;
    if(local[h.id]&&!local[h.id].has(id))return 0;
    // 夜行的小鱼在浅水觅食，月光鳗只沿能转身的湖心深槽捕食，不能借用近岸小池的水量。
    if(id==='glowfish'&&(r.food<.072||!h.whole&&h.depth>3.7))return 0;
    if(id==='mooneel'&&(h.id!=='lake'||h.pool||r.air<.34||!h.whole&&h.depth<6.4))return 0;
    if(id==='goby'&&!h.whole&&h.depth>3.7)return 0;
    if(id==='reef'&&!h.whole&&h.depth<1.35)return 0;
    // 日照不足的孤坑没有稳定食物来源，缺氧或枯水时鱼退入主槽。
    const small=f.size[0]<=10,medium=f.size[0]<=22;
    const minimal=small?.41:medium?1.35:3.3;
    if(r.depth<.093||r.air<.094||r.adults<.034)return 0;
    if(!h.whole&&(h.depth<minimal+.76*(1-r.depth)||!small&&(h.flag&2)||!medium&&(h.flag&4)))return 0;
    if(!h.open&&!small){
      if(h.area<41||h.volume<88)return 0;
      if(!medium&&(h.area<238||h.volume<732||h.top<6.4))return 0;
      if(f.size[0]>=35&&(h.area<367||h.volume<1840||h.top<11))return 0;
    }
    if(benthic.has(id)&&r.food<.051)return 0;
    if(id==='trout'&&(r.air<.55||r.clear<.26))return 0;
    if(id==='grass'&&r.cover<.32||predators.has(id)&&r.prey<.13)return 0;
    const span=h.open?116:min(154,4.56*sqrt(h.area),6.78*Math.cbrt(h.volume));
    const localCap=h.whole?span:min(span,6+9.37*h.depth);
    const cap=h.id==='desert'?5:h.id==='savanna'?12:h.id==='snow'?24:h.id==='jungle'?21:154;
    const viable=min(r.depth,r.air*.844+.24,r.adults+.37);
    // 支沟有时很深，通向湖心的门槛却很浅，不能借深度生成出不去的成年大鱼。
    const passage=h.whole?154:h.flag&2||h.depth<1.35?10:h.flag&4||h.depth<3.3?22:154;
    let ceiling=floor(min(cap,passage,localCap,f.size[1]*1.48)*(.62+.38*viable));
    if(h.sweep&&ceiling>=f.size[0]){
      // 只需查一次模板。体长线性缩放，额外的体素余量不缩放。
      const shape=P.FORT.aquaBounds(id,1,.14,.186);
      let safe=0;
      for(let i=0;i<h.sweep.length;i++){
        const radius=.16+i*.16;
        const cm=45*min((radius-.09)/(shape.r-.09),(h.sweep[i]-.14)/(shape.up+shape.down-.14));
        safe=max(safe,floor(cm));
      }
      ceiling=min(ceiling,safe);
    }
    return ceiling<f.size[0]?0:ceiling;
  }
  function affinity(h,f,r,cap){
    if(!cap)return 0;
    if(!animal(f))return 1;
    const small=f.size[1]<=16,large=f.size[0]>=23;
    const d=h.depth,k=h.whole?1:small?.19+.94*sat((5.5-d)/4.25):large?.38+.72*sat((d-2)/4):.86;
    const food=veg.has(f.id)?r.cover:predators.has(f.id)?r.prey:benthic.has(f.id)||f.id==='glowfish'?r.food:r.clear;
    const stock=P.BIOME?.fishing(h.id,f,h);
    return stock?.closed?0:k*(.19+.81*food)*(.22+.78*r.air)*(stock?.presence??1);
  }
  function hint(h){
    const r=reserve(h.id);
    return h.closed?'换到与主水道相通的地方':r.air<.33?'水里缺氧，等水流带来新鲜空气':r.depth<.49?'水位低，试试深槽':
      h.depth<1.35?'浅水里多是小鱼，往深水抛试试':h.id==='desert'?'泉眼只养得起小小的青鳉':
      h.id==='snow'?'小冰塘里只有小型冷水鱼':h.pool&&h.area<72?'这处小水塘容不下大鱼':'鱼群正休养，换个水域看看';
  }
  P.FISHERY={surveyDesk,animal,place,name,room,reserve,affinity,hint};
})();
