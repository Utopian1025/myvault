// 雾岬纵谷 · 随身山行图。地形、已望见、已走过和脚下可达是四种不同的判断。
// 纸上只描当前层。山脊另一边的记号、道路和地名都要走到跟前才会出现。
(function loadDepthMap(){
  'use strict';
  const P=window.PP;
  const {PI,hypot,max,min,abs,round,floor,ceil,cos,sin,atan2}=Math;
  const tau=PI*2,clamp=(t,a,b)=>max(a,min(b,t)),mix=(a,b,t)=>a+t*(b-a);
  const distance=(a,b)=>hypot(b.u-a.u,b.v-a.v,(b.z-a.z)/P.DEPTH_LAND.K);
  const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
  const alphabet='0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ-_';
  const tile=12,chars=tile*tile/3;
  // 每格两位，空白、看见、走过、脚迹。只存触碰过的 12×12 小块，不连续写整幅图。
  const region=L=>[L.id,L.tier||0,L.seed,...L.main[0],...L.main.at(-1),L.main.length,L.pins.length].join('/');
  const edition=L=>[region(L),L.nx,L.ny,L.xmin,L.ymin,L.step,round(L.total*100),
    L.seg.reduce((n,s,i)=>n+(i+1)*(s.b[0]*13+s.b[1]*37+s.b[2]*167+s.b[3]*971),0).toFixed(3),
    L.pins.map(p=>[p.u,p.v].join('/')).join(',')].join(':');
  function readMap(L,book){
    const cols=ceil(L.nx/tile),rows=ceil(L.ny/tile),tag=edition(L);
    const blank=()=>({version:1,land:tag,tiles:{},pins:0});
    const item=own(book,L.id)&&book[L.id];
    const valid=item&&item.version===1&&item.land===tag&&Number.isInteger(item.pins)&&item.pins>=0&&
      item.pins<2**L.pins.length&&item.tiles&&typeof item.tiles==='object'&&!Array.isArray(item.tiles)&&
      Object.keys(item.tiles).length<=cols*rows&&Object.entries(item.tiles).every(([k,t])=>
        Number.isInteger(+k)&&String(+k)===k&&+k>=0&&+k<cols*rows&&typeof t==='string'&&t.length===chars&&
        !/[^0-9a-zA-Z_-]/.test(t));
    const ink=valid?item:blank(),cells=new Uint8Array(L.nx*L.ny);
    let left=L.nx,right=0,top=L.ny,bottom=0;
    function bounds(i,j){left=min(left,i);right=max(right,i);top=min(top,j);bottom=max(bottom,j);}
    for(const [k,bits] of Object.entries(ink.tiles)){
      const x=(+k%cols)*tile,y=floor(+k/cols)*tile;
      for(let t=0;t<bits.length;t++){
        const value=alphabet.indexOf(bits[t]);
        if(!value)continue;
        for(let b=0;b<3;b++){
          const p=t*3+b,i=x+p%tile,j=y+floor(p/tile),state=(value>>(b*2))&3;
          if(!state||i>=L.nx||j>=L.ny||state!==3&&L.raw.rim[j*L.nx+i]<0)continue;
          cells[j*L.nx+i]=state;bounds(i,j);
        }
      }
    }
    for(const p of L.pins){
      const n=ix(L,p.u)+iy(L,p.v)*L.nx;
      if(!(cells[n]>=2)&&(!obstructed(L,p)||!ring({L,cells},p,p).length))ink.pins&=~(1<<p.i);
    }
    const changed=new Set(),dirty=[];
    const reveal=(i,j,state)=>{
      const n=j*L.nx+i;
      if(cells[n]>=state)return;
      cells[n]=state;bounds(i,j);dirty.push(n);
      changed.add(floor(j/tile)*cols+floor(i/tile));
    };
    function commit(){
      for(const k of changed){
        const x=k%cols*tile,y=floor(k/cols)*tile;
        let bits='';
        for(let j=y;j<y+tile;j++)for(let i=x;i<x+tile;i+=3){
          const n=j*L.nx+i;
          const v=j>=L.ny||i>=L.nx?0:cells[n]+(i+1<L.nx?cells[n+1]<<2:0)+(i+2<L.nx?cells[n+2]<<4:0);
          bits+=alphabet[v];
        }
        ink.tiles[k]=bits;
      }
      changed.clear();book[L.id]=ink;
    }
    return {L,cells,ink,reveal,changed,commit,dirty,get box(){return {left,top,right,bottom};},
      version:0,previous:null,known:p=>!!(ink.pins&(1<<p.i))};
  }
  const ix=(L,u)=>round((u-L.xmin)/L.step),iy=(L,v)=>round((v-L.ymin)/L.step);
  function markAt(s,u,v){
    const {L,cells}=s,i=ix(L,u),j=iy(L,v);
    if(i<0||j<0||i>=L.nx||j>=L.ny)return 0;
    // 只在本次试走的几步内允许试探。这里没有任何图鉴页，也不会留下已探索标记。
    if(s.hop)return (u-s.hop.u)**2+(v-s.hop.v)**2<=s.r2?2:0;
    const n=j*L.nx+i;
    return L.raw.rim[n]<0&&L.edge(u,v)<0?0:cells[n];
  }
  // 每层的静态岩块、民居和工位由同一批几何一次交付，交付新数组时连同索引淘汰。
  // 脚下每走一步要测试多条短视线。按附近地格查实体，避开逐点扫描整层数百件器物。
  const bucketIndex=new WeakMap(),empty=[];
  function blockers(L,x,y){
    const list=L.solids;
    if(!list?.length)return empty;
    if(list.length<21)return list;
    let index=bucketIndex.get(L);
    if(!index||index.list!==list||index.size!==list.length){
      const cells=new Map();
      for(const q of list){
        const d=q.r+.755;
        for(let i=floor((q.u-d)/7);i<=floor((q.u+d)/7);i++)for(let j=floor((q.v-d)/7);j<=floor((q.v+d)/7);j++){
          const key=i*65536+j;
          if(!cells.has(key))cells.set(key,[]);
          cells.get(key).push(q);
        }
      }
      index={list,size:list.length,cells};bucketIndex.set(L,index);
    }
    return index.cells.get(floor(x/7)*65536+floor(y/7))||empty;
  }
  function free(L,p,eye=false){
    if(!Number.isFinite(p.z)||L.edge(p.u,p.v)<(eye?.05:.46))return false;
    const h=L.roof(p.u,p.v);
    if(!Number.isFinite(h)||h<p.z+(eye?.03:7.87))return false;
    for(const a of blockers(L,p.u,p.v)){
      const r=a.r+(eye?.021:.33);
      if(abs(p.u-a.u)>=r||abs(p.v-a.v)>=r)continue;
      if((a.z??-Infinity)>p.z+(eye?.02:7.75)||a.z+a.h<=p.z+.046)continue;
      if((p.u-a.u)**2+(p.v-a.v)**2<r*r)return false;
    }
    return true;
  }
  const ground=(L,u,v)=>P.DEPTH_WALK?.base(L,u,v)??L.ground(u,v);
  const point=(L,u,v)=>({u,v,z:ground(L,u,v)});
  const obstructed=(L,p)=>p.kind==='work'||!free(L,p);
  // 工位的几何中心是炉子、矿石和陶罐。落脚圈从实际走过的一侧挑选，不能穿过器具接近。
  function ring(s,p,q,canStep,known=true){
    const {L}=s,spots=[];
    for(let j=0;j<24;j++){
      const angle=j*tau/24;
      for(const r of [2.116,1.847,2.379]){
        const at=point(L,p.u+cos(angle)*r,p.v+sin(angle)*r);
        if(!Number.isFinite(at.z)||abs(at.z-p.z)>2.78)continue;
        const cell=markAt(s,at.u,at.v);
        if(known&&cell<2||!free(L,at))continue;
        if(!known&&!trace(s,q,at,canStep,false))continue;
        const score=distance(q,at)+abs(r-2.12)*1.6+(cell===3?0:.219);
        spots.push({at,score});break;
      }
    }
    return spots.sort((a,b)=>a.score-b.score).map(t=>t.at);
  }
  function sweeps(L,p,q){
    // 单个采样点安全不代表两点之间安全。对这段脚尖运动求到立柱的最短距离，防削过筐沿和细柱。
    const x=(p.u+q.u)*.5,y=(p.v+q.v)*.5,u=q.u-p.u,v=q.v-p.v,run=u*u+v*v;
    for(const b of blockers(L,x,y)){
      const r=b.r+.403;
      if(abs(b.u-x)>r+.205||abs(b.v-y)>r+.205||min(p.z,q.z)+.09>=b.z+b.h||max(p.z,q.z)+7.96<b.z)continue;
      const dot=(b.u-p.u)*u+(b.v-p.v)*v;
      if(dot<=0&&run>0)continue;
      const t=run?min(1,dot/run):0;
      if((p.u+u*t-b.u)**2+(p.v+v*t-b.v)**2<r*r)return true;
    }
    return false;
  }
  // 路线折线会掠过一格的角。旧寻路和画笔的等距探针步长不同，前者跳过格角时，
  // 已点选的线就会在中途断掉。按格界给整段切片，判断每个实际穿过的格。恰好沿对角
  // 擦过一个点不跨入旁边两格。首次寻找下一盏灯的短探针仍由 hop 自己限距。
  function markedSpan(s,a,b){
    if(s.hop)return true;
    const {xmin,ymin,step}=s.L;
    const dx=(b.u-a.u)/step,dy=(b.v-a.v)/step,x=(a.u-xmin)/step,y=(a.v-ymin)/step;
    const ix=dx?1/abs(dx):Infinity,iy=dy?1/abs(dy):Infinity;
    let tx=dx?(round(x)+(dx>0?.5:-.5)-x)/dx:Infinity;
    let ty=dy?(round(y)+(dy>0?.5:-.5)-y)/dy:Infinity;
    let t=0;
    const n=2+ceil(abs(dx))+ceil(abs(dy));
    if(!Number.isFinite(n)||n>2+s.L.nx+s.L.ny)return false;
    for(let j=0;j<n;j++){
      const stop=min(1,tx,ty),mid=(t+stop)*.5;
      if(stop-t>1e-8&&markAt(s,mix(a.u,b.u,mid),mix(a.v,b.v,mid))<2)return false;
      if(stop>=1-1e-8)return markAt(s,b.u,b.v)>=2;
      if(tx<=stop+1e-8)tx+=ix;
      if(ty<=stop+1e-8)ty+=iy;
      t=stop;
    }
    return false;
  }
  function trace(s,a,b,canStep,visited=true){
    if(visited&&!markedSpan(s,a,b))return false;
    const {L}=s,d=hypot(b.u-a.u,b.v-a.v),n=max(1,ceil(d/.396));
    let prev=a;
    for(let i=1;i<=n;i++){
      const next=i===n?b:point(L,mix(a.u,b.u,i/n),mix(a.v,b.v,i/n));
      if(!Number.isFinite(next.z)||visited&&markAt(s,next.u,next.v)<2)return false;
      if(visited){
        if(sweeps(L,prev,next))return false;
        // 岩壁的三角片边线会在半步中折向。宽处保留容差，靠墙起步和到站不锁死。
        const edge=L.edge(next.u,next.v);
        if(edge<.544){
          const other=L.edge(prev.u,prev.v);
          if(edge<.439&&edge<other&&i<n)return false;
          const x=(prev.u+next.u)*.5,y=(prev.v+next.v)*.5;
          if(L.edge(x,y)<min(.441,max(.371,min(edge,other))))return false;
        }
      }
      if(canStep?!canStep(L,prev,next):(!free(L,next)||abs(next.z-prev.z)>.086+d/n*2.05))return false;
      prev=next;
    }
    return true;
  }
  // 越过一道不连通的沟，即使平面很近也不能画成已见。近脚下的瞭望使用同一份地面和顶板。
  function visible(L,a,b){
    const n=ceil(hypot(b.u-a.u,b.v-a.v)/.923);
    for(let i=1;i<n;i++){
      const t=i/n,x=mix(a.u,b.u,t),y=mix(a.v,b.v,t),h=mix(a.z+5.451,b.z+.481,t);
      const floor=L.ground(x,y);
      if(!Number.isFinite(floor)||floor>h||!free(L,{u:x,v:y,z:h},true))return false;
    }
    return true;
  }
  function record(s,q,canStep){
    const {L,ink,previous}=s;
    if(!q||![q.u,q.v,q.z].every(Number.isFinite))return false;
    const z=ground(L,q.u,q.v);
    if(z==null||abs(q.z-z)>1.34)return false;
    const p={u:q.u,v:q.v,z};
    if(previous&&distance(previous,p)<.37)return false;
    s.previous=p;
    const dist=previous&&distance(previous,p),radius=L.id==='spill'?7.1:10.38;
    const continuous=previous&&dist<3.28&&trace(s,previous,p,canStep,false);
    const n=ceil(radius/L.step),x=ix(L,q.u),y=iy(L,q.v);
    // 转弯内侧有时仅格角能走，格心已经是墙。保留踩过的这一格，载入时也认；
    // 其余格子不外推，点选和规划仍用实际边界与每一段碰撞。
    if(x>=0&&x<L.nx&&y>=0&&y<L.ny&&L.edge(q.u,q.v)>=0)s.reveal(x,y,3);
    for(let j=max(0,y-n);j<=min(L.ny-1,y+n);j++)for(let i=max(0,x-n);i<=min(L.nx-1,x+n);i++){
      const k=j*L.nx+i;
      if(s.cells[k]===3||L.raw.rim[k]<.01)continue;
      const u=L.xmin+i*L.step,v=L.ymin+j*L.step,d=hypot(u-p.u,v-p.v);
      if(d>radius)continue;
      const b={u,v,z:L.raw.elev[k]};
      if(d<=L.step*1.663&&trace(s,p,b,canStep,false)){
        s.reveal(i,j,d<=.693*L.step?3:2);
      }else if(!s.cells[k]&&visible(L,p,b))s.reveal(i,j,1);
    }
    if(continuous){
      const n=max(1,ceil(dist/(L.step*.364)));
      for(let k=0;k<=n;k++){
        const i=ix(L,mix(previous.u,p.u,k/n)),j=iy(L,mix(previous.v,p.v,k/n));
        if(i>=0&&i<L.nx&&j>=0&&j<L.ny)s.reveal(i,j,3);
      }
    }
    const before=ink.pins;
    for(const pin of L.pins){
      if(s.known(pin)||distance(pin,p)>(pin.kind==='work'?2.873:2.277))continue;
      let at=pin;
      if(obstructed(L,pin)){
        at=ring(s,pin,p,canStep,false)[0];
        if(!at)continue;
      }else if(!trace(s,p,pin,canStep,false))continue;
      ink.pins|=1<<pin.i;
      const i=ix(L,at.u),j=iy(L,at.v);
      if(L.raw.rim[j*L.nx+i]>=0)s.reveal(i,j,2);
    }
    if(!s.changed.size&&before===ink.pins)return false;
    s.commit();s.version++;
    return true;
  }
  // 只在记过足迹的走廊上扩展。每个斜角、跨格和折线拉直后都重新走角色的真实通行判断。
  // 两边岩阶有时仅隔几步，不能使用直线距离跨过中间的断崖。
  function search(s,start,goal,canStep,split,targets){
    const {L}=s,step=L.step/split,width=L.nx*split,height=L.ny*split;
    const nodes=new Map(),queue=[],by=(a,b)=>a.priority<b.priority;
    const put=node=>{
      let i=queue.length;
      while(i>0&&by(node,queue[(i-1)>>1])){queue[i]=queue[(i-1)>>1];i=(i-1)>>1;}
      queue[i]=node;
    };
    function take(){
      const first=queue[0],tail=queue.pop();if(!queue.length)return first;
      let i=0;
      while(i*2+1<queue.length){
        const a=i*2+1,b=a+1,j=b<queue.length&&by(queue[b],queue[a])?b:a;
        if(!by(queue[j],tail))break;
        queue[i]=queue[j];i=j;
      }
      queue[i]=tail;return first;
    }
    const link=(i,j,from)=>{
      if(i<0||j<0||i>=width||j>=height)return;
      const n=j*width+i,known=nodes.get(n);
      if(known?.done)return;
      const p=known?.p||point(L,L.xmin+i*step,L.ymin+j*step);
      if(p.z==null||markAt(s,p.u,p.v)<2)return;
      const d=distance(from.p,p),cost=from.cost+d*(1+.043*min(L.clear(p.u,p.v),8));
      if(known&&known.cost<=cost+1e-5||!trace(s,from.p,p,canStep))return;
      const node={n,i,j,p,cost,priority:cost+distance(p,goal),from};
      nodes.set(n,node);put(node);
    };
    const seed={p:start,cost:0},x=round((start.u-L.xmin)/step),y=round((start.v-L.ymin)/step);
    for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++)link(x+i,y+j,seed);
    while(queue.length){
      if(s.hop&&nodes.size>892)return null;
      const a=take();
      if(nodes.get(a.n)!==a)continue;
      a.done=true;
      const near=distance(a.p,goal)<step*2.4+(targets.length>1?2.733:0);
      const touch=near&&targets.find(t=>distance(a.p,t)<step*2.41&&trace(s,a.p,t,canStep));
      if(touch){
        const rev=[touch],out=[];
        for(let n=a;n&&n!==seed;n=n.from)rev.push(n.p);
        let prior=start;
        for(let i=rev.length-1;i>=0;){
          let j=max(0,i-floor(15.14/step));
          while(j<i&&!trace(s,prior,rev[j],canStep))j++;
          prior=rev[j];out.push(prior);i=j-1;
        }
        return out;
      }
      for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++)if(i||j)link(a.i+i,a.j+j,a);
    }
    return null;
  }
  function plan(s,q,pin,canStep){
    const {L}=s;
    const target=L.pins.find(p=>p.id===(typeof pin==='string'?pin:pin?.id));
    if(!target||!s.known(target)||!q||![q.u,q.v,q.z].every(Number.isFinite))return null;
    const begin=point(L,q.u,q.v),end=point(L,target.u,target.v);
    if(begin.z==null||end.z==null||abs(q.z-begin.z)>1.34)return null;
    const goals=obstructed(L,target)?ring(s,target,begin,canStep):[end];
    if(!goals.length)return null;
    for(const b of goals)if(trace(s,begin,b,canStep))return [b];
    const center=goals.length===1?goals[0]:end;
    return search(s,begin,center,canStep,1,goals)||search(s,begin,center,canStep,2,goals)||
      search(s,begin,center,canStep,3,goals);
  }
  // 一张摊开的山径地图。纸上只画真正看过的地貌，边缘另画该层的气候，不能从它猜测未探明的路。
  const ink='#23394a',slate='#375a70',blue='#467281',cloud='#fbf8ef',apricot='#edbd76',coral='#aa4837';
  const palette={
    meadow:{base:[154,180,144],high:[211,220,166],dark:[98,144,132],edge:'#3d6860',dot:'#26544c'},
    fen:{base:[127,174,171],high:[192,211,175],dark:[81,126,135],edge:'#336967',dot:'#22595f'},
    hearth:{base:[191,154,120],high:[228,201,162],dark:[130,118,118],edge:'#804b39',dot:'#704836'},
    vortex:{base:[138,156,191],high:[181,198,213],dark:[76,107,148],edge:'#35517e',dot:'#344874'},
    canopy:{base:[144,173,139],high:[183,203,159],dark:[83,132,125],edge:'#416b59',dot:'#315545'},
    wind:{base:[180,165,127],high:[206,197,155],dark:[130,123,108],edge:'#725d43',dot:'#61513b'},
    spill:{base:[156,169,151],high:[203,201,160],dark:[98,130,133],edge:'#41666b',dot:'#2e515c'},
    grotto:{base:[137,164,175],high:[163,187,181],dark:[81,124,146],edge:'#31596e',dot:'#264d60'}
  };
  const rnd=(k,i)=>{const q=sin(k*92.874+i*174.163)*45253.777;return q-floor(q);};
  const layer=(w,h)=>{
    const c=document.createElement('canvas');c.width=w;c.height=h;
    return c;
  };
  function stroke(g,pts,c,weight=1,fill){
    g.beginPath();g.moveTo(pts[0][0],pts[0][1]);
    for(let i=1;i<pts.length;i++)g.lineTo(pts[i][0],pts[i][1]);
    if(fill){g.closePath();g.fillStyle=fill;g.fill();}
    if(c){g.lineWidth=weight;g.strokeStyle=c;g.stroke();}
  }
  const disc=(g,x,y,r,c,line,w=1)=>{
    g.beginPath();g.arc(x,y,r,0,tau);
    if(c){g.fillStyle=c;g.fill();}
    if(line){g.strokeStyle=line;g.lineWidth=w;g.stroke();}
  };
  const rect=(g,x,y,w,h,r,c,line,weight=1)=>{
    g.beginPath();g.roundRect(x,y,w,h,r);
    if(c){g.fillStyle=c;g.fill();}
    if(line){g.strokeStyle=line;g.lineWidth=weight;g.stroke();}
  };
  // Canvas 与桌面控件取同一套中文字体。字形保持自然宽度，不用 fillText 的横向挤压。
  let fonts;
  function type(g,size,title=false,bold=false){
    if(!fonts){
      const css=typeof getComputedStyle==='function'&&typeof document!=='undefined'&&getComputedStyle(document.documentElement);
      const face=(name,fallback)=>css&&css.getPropertyValue(name).trim()||fallback;
      fonts=[face('--story-text','"Microsoft YaHei UI","PingFang SC","Microsoft YaHei",sans-serif'),
        face('--story-title','"STKaiti","KaiTi","Kaiti SC","Microsoft YaHei",serif')];
    }
    g.font=(bold?'600 ':'400 ')+size+'px '+fonts[title?1:0];
  }
  function pen(g,t,x,y,size,c=ink,w=1200,align='left',title=false,bold=false){
    if(!t||w<4)return;
    type(g,size,title,bold);
    g.textBaseline='middle';g.textAlign=align;g.fillStyle=c;
    let a=t;
    if(g.measureText(a).width>w+.04){
      if(size>=14){
        const k=max(12,size-2);
        type(g,k,title,bold);
      }
      if(g.measureText(a).width>w+.04){
        while(a&&g.measureText(a+'…').width>w)a=a.slice(0,-1);
        if(!a)return;
        a+='…';
      }
    }
    g.fillText(a,x,y);
  }
  function skyRamp(g,y,h,stops){
    const r=g.createLinearGradient(0,y,0,y+h);
    for(const [at,c] of stops)r.addColorStop(at,c);
    return r;
  }
  function span(g,points,fill){
    g.beginPath();g.moveTo(...points[0]);
    for(const row of points.slice(1)){
      if(row.length===6)g.bezierCurveTo(...row);
      else if(row.length===4)g.quadraticCurveTo(...row);
      else g.lineTo(...row);
    }
    g.closePath();g.fillStyle=fill;g.fill();
  }
  function leaf(g,x,y,a,r,b,c){
    g.save();g.translate(x,y);g.rotate(a);
    span(g,[[0,0],[r*.11,-b,r*.74,-1.24*b,r,-b*.214],[r*.7,b*.24,r*.421,b*.77,0,0]],c);g.restore();
  }
  // 实际网格的三角分割与等高线相同，不外插跨越岩壁的高度。
  function contours(g,L,field,stride,color,thick=1){
    const {nx,ny}=L;
    g.beginPath();g.strokeStyle=color;g.lineWidth=thick;
    const tri=(i,j,a,b,c,k)=>{
      let lo=min(a,b,c),hi=max(a,b,c);
      if(lo===hi)return;
      for(let h=stride?ceil(lo/stride)*stride:0;h<hi;h+=stride||1e6){
        if(lo>h)continue;
        const x=(k?j:i),y=k?i:j;
        const pt=(u,v,move)=>{
          if(k)[u,v]=[v,u];
          if(move)g.moveTo(u,v);else g.lineTo(u,v);
        };
        let first=true;
        if((a>h)!==(b>h)){pt(x+(h-a)/(b-a),y,true);first=false;}
        if((b>h)!==(c>h)){pt(x+1,y+(h-b)/(c-b),first);first=false;}
        if((a>h)!==(c>h)){const f=(h-a)/(c-a);pt(x+f,y+f,first);}
      }
    };
    for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){
      const k=j*nx+i;
      if(L.raw.rim[k]<-2.6)continue;
      const x=field[k],u=field[k+1],v=field[k+nx],y=field[k+nx+1];
      tri(i,j,x,u,y,0);tri(i,j,x,v,y,1);
    }
    g.stroke();
  }
  // 每一片只有一幅横向景层，压到谷边，让中间的可走地形拥有最清楚的对比。
  // 远处山形、泉汽与植被各有折光，近景的灯、屋、蕈和水线不落进可点击区。
  function hills(s){
    if(s.map.hills)return s.map.hills;
    const L=s.L,k=L.id,d=L.index,base=layer(1260,704),g=base.getContext('2d');
    const low=['vortex','grotto'].includes(k),woods=k==='canopy'||k==='meadow',warm=k==='hearth'||k==='wind';
    const hue=low?'#d6e4ee':woods?'#dceadf':warm?'#eee5d6':'#daebec';
    g.fillStyle=skyRamp(g,0,704,[[0,cloud],[.268,hue],[.74,'#edf3ec'],[1,'#bfd6d5']]);g.fillRect(0,0,1260,704);
    g.lineCap=g.lineJoin='round';
    const pale=g.createRadialGradient(593,323,15,593,323,596);
    pale.addColorStop(0,'#fffdf7aa');pale.addColorStop(1,'#ffffff00');g.fillStyle=pale;g.fillRect(0,0,1260,704);
    const x=1070+56*sin(d*6.773),y=low?302:245;
    const light=g.createRadialGradient(x,y,1,x,y,180);
    light.addColorStop(0,warm?'#fff0c2':'#fffff6');light.addColorStop(1,'#fbf8ef00');
    g.fillStyle=light;g.fillRect(x-181,y-181,362,362);
    disc(g,x,y,low?25:33,'#fffff6b8');
    for(let j=0;j<72;j++){
      const a=rnd(j,d+79),v=rnd(j,d+12);
      const p=a<.5?32+a*503:966+(a-.5)*600,r=1.42*rnd(j,113),y=102+v*374;
      if(low&&a>.64)disc(g,p,y,r*1.47,'#ffffffb8');
      else if(a<.24||a>.85)leaf(g,p,y,-.73+v,r*5.55,r*1.37,'#fffff699');
    }
    function flank(side,band){
      const n=19,pts=[[0,704]],rough=low||k==='spill',offset=(side+1)*27+band*83+d*17;
      for(let i=0;i<=n;i++){
        const u=i/n,x=round(u*565);
        const y=134+band*118+411*(u*.521+.479*u*u)+34*sin(9*u+d+band)+38*rnd(offset,i);
        const p=pts.at(-1);
        if(i<1)pts.push([0,y]);
        else if(rough&&rnd(offset+18,i)>.684){
          pts.push([x-21,p.at(-1)-3],[x-16,y-4],[x-6,y+3],[x,y]);
        }else pts.push([x-19,mix(p.at(-1),y,.381)-6,x-6,y+5,x,y]);
      }
      pts.push([645,704]);
      const tone=band===0?'#7a9ba625':band===1?'#54838c30':'#385f7838';
      span(g,pts,tone);
    }
    for(const side of [-1,1]){
      g.save();if(side>0){g.translate(1260,0);g.scale(-1,1);}
      for(let i=0;i<3;i++)flank(side,i);g.restore();
    }
    for(let j=0;j<18;j++){
      const x=(j%2?946:-230)+rnd(j,d)*289,y=209+rnd(j,35)*207,r=133+160*rnd(j,d+3);
      span(g,[[x,y],[x+r*.58,y-2,x+r*.78,y-12,x+r,y-3],[x+r*.596,y+3,x+r*.331,y-1,x,y+6]],'#faf9ef5e');
    }
    function ridge(x,y,r,c){
      const path=[[x-r*1.52,728],[x-r*.84,y+87,x-r*1.11,y+32,x-r*.666,y+31],
        [x-r*.53,y+27,x-r*.461,y+7,x-r*.33,y+5],[x-r*.15,y+4,x+r*.15,y-5,x+r*.22,y+1],
        [x+r*.44,y+11,x+r*.56,y-1,x+r*.627,y+16],[x+r*.782,y+39,x+r*.68,y+44,x+r*1.08,y+71],
        [x+r*1.13,y+86,x+r*1.256,692,x+1.48*r,731]];
      span(g,path,c);
    }
    ridge(1168,577,278,'#86a6aa7c');ridge(100,528,224,'#82a59e80');
    function spring(x,y,r){
      g.save();g.translate(x,y);g.scale(r,r);
      for(let j=0;j<7;j++){
        g.beginPath();g.ellipse(0,-j*3,130-j*16,19-2.62*j,.051,0,tau);
        g.strokeStyle=j%2?'#47778172':'#f6fcf5';g.lineWidth=1.7;g.stroke();
      }
      for(let j=0;j<12;j++){
        const a=2*PI*rnd(j,335),l=rnd(j,8)*68;
        disc(g,l*cos(a),.19*l*sin(a)-25-j*4,rnd(j,7)*2.7+.84,j%2?'#f8ffef':'#7ebbcc');
      }
      g.restore();
    }
    function arch(x,y,d,wave){
      g.save();g.translate(x,y);g.scale(d,d);
      span(g,[[-131,22],[-79,9,-24,11,9,14],[82,17,103,5,134,2],[146,23],[71,17,42,6,21,89],
        [-7,89],[-31,9,-94,25,-130,38]],wave?'#608087':'#6c8587');
      for(let i=-4;i<5;i++){
        const z=i*28,h=11-9*sin(i*.653);
        stroke(g,[[z-2,h],[z-3,h-19]],'#506d76',2);
        if(i<4)stroke(g,[[z-2,h-17],[z+12,h-14],[z+25,8-9*sin((i+1)*.653)-15]],'#567985',1.3);
      }
      if(wave)for(let j=0;j<11;j++){
        const x=-32+7*j;
        span(g,[[x,16],[x+3,19,x+9,77,x-12,144],[x-9,97,x+6,54,x+1.7,16]],'#f8fff7ab');
      }
      g.restore();
    }
    function kiln(x,y,d,short){
      g.save();g.translate(x,y);g.scale(d,d);
      const ry=short?39:65;
      span(g,[[-34,-5],[-31,-38,-15,-34,-14,-ry],[-15,-ry-7],[13,-ry-9],[11,-ry-1],
        [15,-30,35,-31,36,-2],[48,8],[-51,9]],'#677c7d');
      span(g,[[-32,-7],[-31,-35,-10,-26,-11,-ry],[3,-ry-2],[7,-23,-7,-27,8,3]],'#8b9690');
      span(g,[[-17,-ry-8],[-18,-ry-14],[15,-ry-17],[16,-ry-12]],'#456571');
      span(g,[[-12,3],[-13,-29,13,-21,14,2]],'#385365');
      span(g,[[-8,2],[-8,-19,9,-13,11,1]],apricot);
      for(let i=0;i<4;i++){
        const p=-8+i*4,r=38-4*i;
        span(g,[[p,-ry-19],[p-39,-ry-58,p+r,-ry-52,p+12,-ry-99],
          [p+r+21,-ry-61,p-21,-ry-48,p+3,-ry-19]],'#fffaf0ad');
      }
      g.restore();
    }
    function fan(x,y,r,a,stem,bud){
      g.save();g.translate(x,y);g.rotate(a);
      const c=bud?'#52747f':'#4b706e';
      g.beginPath();g.moveTo(0,0);g.quadraticCurveTo(-r*.29,-stem*.49,0,-stem);
      g.strokeStyle=c;g.lineWidth=bud?r*.12:r*.043;g.stroke();
      g.translate(0,-stem);
      if(bud){
        span(g,[[-r,r*.125],[-r*.64,-r*.792,r*.662,-r*.523,r,r*.172],[r*.352,r*.073,-r*.382,r*.027,-r,r*.125]],'#74949c');
        span(g,[[-r,r*.125],[-r*.234,-r*.09,r*.684,r*.061,r,r*.172],[r*.41,r*.29,-r*.44,r*.25,-r,r*.125]],'#c9d9c8');
        for(let i=0;i<6;i++)disc(g,(rnd(i,r)-.51)*r,-r*(.062+rnd(i,r*3)*.142),r*.038,cloud);
      }else{
        span(g,[[0,0],[-r*.71,.27*r,-1.19*r,-.432*r,-r,-.688*r],[-.45*r,-.66*r,-.26*r,-.91*r,0,-r*.56],
          [.28*r,-.846*r,.69*r,-.53*r,r*.87,-.58*r],[r*.931,-.061*r,.252*r,r*.043,0,0]],c);
        for(const k of [-.87,-.441,.14,.54,.77])stroke(g,[[0,-1],[k*r,-r*(.58-.131*abs(k))]],'#93afa396',1.14);
      }
      g.restore();
    }
    function branch(x,y,h,lean,r){
      const wind=k==='wind',trunk='#526f75';
      const m=h*.299,curve=h*.127*lean;
      const P=t=>[x+lean*h*t*.436+curve*sin(t*5),y-h*t];
      g.save();g.lineCap='round';
      const bark=[];
      for(let j=0;j<=26;j++){
        const [u,v]=P(j/26);
        bark.push([u-.027*h*(1.12-j/26),v]);
      }
      span(g,[...bark,...bark.slice().reverse().map(([u,v],i)=>[u+(.009+.047*i/26)*h,v])],trunk);
      for(let i=0;i<13;i++){
        const t=.27+.692*rnd(i,r),[u,v]=P(t),side=wind?1:i%2?1:-1;
        const rx=m*(1.261-t*.754)*(.614+rnd(r,i)),ry=rx*(wind?.224:.417);
        const cx=u+side*rx*.671,cy=v-.471*rx;
        span(g,[[u-1,v+3],[u+rx*.5*side,v-.144*rx,cx+1,cy-1],
          [u+rx*.5*side,v-.118*rx,u+1,v+.22]],trunk);
        const bal=i%4===1?'#769589':i%3===1?'#5d857c':'#4d7473';
        span(g,[[cx-rx*.69,cy],[cx-rx*.517,cy-ry*.372,cx-rx*.314,cy-ry*.339],
          [cx-rx*.156,cy-ry*.521,cx+rx*.179,cy-ry*.381],[cx+rx*.307,cy-ry*.48,cx+rx*.524,cy-ry*.29],
          [cx+rx*.716,cy-ry*.32,cx+rx*.769,cy],[cx+rx*.67,cy+ry*.171,cx+rx*.46,cy+ry*.121],
          [cx+rx*.274,cy+ry*.338,cx+rx*.048,cy+ry*.201],[cx-rx*.277,cy+ry*.367,cx-rx*.514,cy+ry*.151,cx-rx*.69,cy]],bal);
        for(let j=0;j<12;j++){
          const a=tau*rnd(j,r+i),z=sin(j+1.17*i)*.74;
          const b=[cx+rx*z*cos(a),cy+ry*z*sin(a)],tone=j%4===1?'#819d8a':bal;
          stroke(g,[[cx,cy],[b[0],b[1]]],bal,.83);
          leaf(g,b[0],b[1],a*.76,rx*(.11+.151*rnd(i,j+12)),ry*.269,tone);
          if(k==='canopy'&&t>.41&&j%6===1){
            const end=b[1]+25*rnd(j+61,i);
            stroke(g,[b,[b[0],end]],bal,1.02);
            for(let q=0;q<3;q++)leaf(g,b[0],end-q*5,q%2?.419:2.45,5,2,bal);
          }
        }
      }
      g.restore();
    }
    // 两侧画居住痕迹和当地植被，标出的工作点与下方的风景插画在语义和位置上都分开。
    // 第一层的梯田背水成行，过隙画久经滴水的石桥，风口保留整段天光。
    function terraces(){
      const dye=['#97ac8c','#7b9881','#83a497','#6b9487'];
      for(let i=0;i<4;i++){
        const x=1118-i*51,y=423+i*28;
        span(g,[[x,619],[x-33,y+53],[x-68,y+13,x-17,y+12,x+19,y+7],
          [x+89,y+3,x+103,y,x+160,y-31],[x+203,y-34,1270,y-50],[1270,625]],dye[i]);
        span(g,[[x-35,y+39],[x-83,y+2,x+34,y+17,x+91,y-8],[x+162,y-33,x+161,y-2,x+93,y+1],
          [x+38,y+21,x-72,y+6,x-35,y+39]],'#e9edc795');
        for(let j=0;j<18;j++){
          const a=x-12+7*j,b=y+15-.082*j*j;
          const c=j%4===0?'#647f61':'#a1b280',h=5+9*rnd(i,j);
          leaf(g,a,b,-1.46,h*1.12,h*.162,c);leaf(g,a,b,-2.53,h*.922,h*.23,c);
        }
      }
      ridge(104,535,174,'#668c7f9c');
      for(let i=0;i<21;i++){
        const a=i*9+2,h=67+rnd(i,43)*100,b=548-h,z=(h-70)*.27;
        const c=i%3===1?'#648a76':'#558070';
        stroke(g,[[a-z,548],[a-z*.26,b+h*.47],[a,b]],c,1.53);
        for(let j=-1;j<=1;j++)leaf(g,a-z*.26,b+h*.47,-PI*.5+j*.97,h*.288,h*.053,c);
        const bloom=i%5?'#f8f9eb':'#f1ddae';
        for(let j=0;j<6;j++)leaf(g,a,b,j*PI/3,h*.087,h*.031,bloom);
        disc(g,a,b,h*.021,'#c3a975');
      }
    }
    function glen(){
      // 林冠下的细根挂到水边，叶从根的两侧长，光点留在树后。
      ridge(1224,493,228,'#73928a9b');
      for(let i=0;i<8;i++){
        const x=1075+i*25,y=540+rnd(i,28)*15,h=102+135*rnd(i,34);
        g.beginPath();g.moveTo(x+68,y-h);
        g.bezierCurveTo(x-84,y-h*.891,x+52,y-h*.595,x-34,y-12);
        g.strokeStyle=i%3?'#769b94':'#6d8c85';g.lineWidth=i%3?1.39:3.41;g.stroke();
        for(let j=1;j<13;j++){
          const t=j/13,a=1-t,u=x+68*a*a*a-3*84*a*a*t+3*52*a*t*t-34*t*t*t;
          const v=y-h*(a*a*a+.891*3*a*a*t+.595*3*a*t*t)-12*t*t*t;
          leaf(g,u,v,j%2?.952:2.198,7+10*rnd(i,j),4.1,i%2?'#6f9183':'#73988d');
        }
      }
      branch(49,579,318,.448,29);branch(151,540,132,-.52,55+d);
      branch(1238,566,333,-.371,52);
    }
    function tide(){
      spring(84,513,.943);spring(178,552,.711);
      for(let i=0;i<18;i++){
        const t=i/18,a=tau*t-1.06,r=145-60*t;
        g.beginPath();g.moveTo(1148+r*cos(a),435+r*.548*sin(a));
        for(let j=1;j<72;j++){
          const f=j/71,b=a+f*3.16,q=r-74*f;
          g.lineTo(1148+q*cos(b),435+q*.548*sin(b)+f*f*69);
        }
        g.strokeStyle=i%3===1?'#f5fffd97':'#5084a573';g.lineWidth=i%2?.964:2.68;g.stroke();
        disc(g,1148+r*cos(a),435+r*.548*sin(a),2.75,'#f4fff8');
      }
      spring(1148,501,.549);
    }
    if(k==='meadow')terraces();
    else if(k==='canopy')glen();
    else if(k==='vortex')tide();
    else if(k==='grotto'){
      spring(1093,548,.831);
      fan(182,541,51,.18,79,1);fan(95,529,68,-.23,132,1);fan(126,548,48,.064,60,1);
      for(let j=0;j<27;j++){
        const a=91+171*rnd(54,j),b=467-177*rnd(89,j);
        const l=g.createRadialGradient(a,b,0,a,b,9);l.addColorStop(0,'#e1ffea');l.addColorStop(1,'#efffc800');
        disc(g,a,b,9,l);
      }
    }else if(k==='hearth'){
      kiln(1087,524,.925,true);kiln(1153,517,1.31,false);
      span(g,[[977,511],[1037,478],[1104,502],[1084,510],[1040,491],[990,519]],'#55717c');
      for(const x of [994,1033,1077])stroke(g,[[x,509],[x-2,540]],'#506c74',5);
      ridge(1135,532,206,'#698b90');spring(57,539,.717);spring(154,561,.835);
    }else if(k==='fen'){
      fan(104,578,78,.562,169);fan(168,541,67,-.46,117);fan(211,554,33,.381,61);
      spring(1151,564,.96);
      for(let i=0;i<3;i++)fan(1179+i*29,583,33+i*8,.19*sin(i*2.6),137-23*i);
    }else if(k==='spill'){
      arch(1103,460,.853,true);
      ridge(966,479,146,'#719497');ridge(1256,461,121,'#729093');
      for(const d of [0,1,2])spring(20+d*81,498+21*d,.773-d*.153);
    }else{
      branch(25,512,173,.621,27+d);branch(122,539,113,.747,55+d);
      span(g,[[937,563],[1044,506],[1084,437],[1069,404],[1141,396],[1178,361],
        [1194,360],[1247,298],[1262,297],[1262,611]],'#6e898a');
      span(g,[[969,567],[1092,477],[1115,458],[1121,409],[1164,399],[1241,351],[1264,315],
        [1266,630]],'#50707d92');
      for(let i=0;i<5;i++){
        const a=1002+43*i,b=289+(i%2)*19+i*4;
        span(g,[[a,b],[a-9,b-7,a-20,b-7],[a-8,b-14,a+1,b-4],[a+9,b-13,a+18,b-5],[a+8,b-7,a,b]],'#597681');
      }
      for(let i=0;i<12;i++){
        const x=63+i*11,y=486-14*cos(i*3.1415),h=33+81*rnd(i,2),u=x+h*.671;
        stroke(g,[[x,y+41],[x+27,y],[u,y-h*.914]],'#566e6c',1.53);
        leaf(g,u,y-h*.914,-.74,h*.451,h*.068,'#758a7b');
      }
    }
    const haze=skyRamp(g,480,223,[[0,'#fbf8ef00'],[.48,'#f8f8eef7'],[1,cloud]]);
    g.fillStyle=haze;g.fillRect(0,479,1260,225);
    ridge(-2,650,142,'#6d95952a');ridge(1225,641,218,'#6d95952d');
    for(const a of [1,-1]){
      g.save();if(a===-1){g.translate(1260,0);g.scale(-1,1);}
      // 让每一枝花和幼蕨都从画幅外的根长起。近角叶留空隙，不能把比例尺裹住。
      for(let j=0;j<19;j++){
        const x=7+129*rnd(j+a,3),h=34+94*rnd(j,d)*max(.32,1-x*.006);
        const u=x+(rnd(j+a,8)-.22)*h*.331,y=713-h;
        const tint=j%4===1?'#688e8584':j%3===1?'#31556690':'#557b8099';
        g.beginPath();g.moveTo(x,713);g.quadraticCurveTo(x+4,708-h*.61,u,y);
        g.strokeStyle=tint;g.lineWidth=1.22;g.stroke();
        const flower=j%6===1;
        for(let q=0;q<5;q++){
          const t=q*.18,side=(j+q)%2?1:-1;
          const v=mix(u,x,t),r=mix(y,716,t),b=h*(.121+t*.267);
          leaf(g,v,r,-PI*.5+side*(q*.107+.42),b,b*.217,tint);
        }
        if(flower){
          const col=low?'#d2eae4':k==='meadow'?'#fffdf4':apricot+'a7';
          for(let q=-2;q<=2;q++)leaf(g,u,y,-PI*.5+q*.497,4+rnd(j,q)*7,3.2,col);
          disc(g,u,y-.14,1.74,'#8da293');
        }
      }
      g.restore();
    }
    return s.map.hills=base;
  }
  // 山坡的草、岩理、岸边小笔随真地形走。绝不用窑印、树印填未知地块，以免误报建筑或地标。
  function texture(g,L,i,x,y,r,Q){
    const n=rnd(i,11),side=(i&1)?1:-1;
    const ink=Q.edge+'92',tint=Q.edge+'4b';
    const kind=L.id;
    const t=r*(.60+n*.39);
    if(kind==='canopy'){
      const k=.518*t;
      for(const p of [[-.61,.09],[.38,-.06],[.05,-.74]]){
        const a=x+p[0]*t,b=y+p[1]*t;
        stroke(g,[[a-k,b],[a-k*.9,b-k*.64],[a-.3*k,b-.79*k],[a+k*.6,b-.99*k],
          [a+k,b-k*.56],[a+k*.9,b+.11*k],[a+k*.11,b+.33*k],[a-k*.54,b+k*.13]],ink,.111*r,tint);
      }
      stroke(g,[[x,y-.21*t],[x+.05*t,y+.55*t],[x+.45*t,y+.64*t]],ink,.16*r);
    }else if(kind==='meadow'||kind==='fen'||kind==='wind'){
      for(let j=0;j<3;j++){
        const u=x+(j-1)*.43*t,v=y+(j%2)*t*.25,z=kind==='wind'?1.23*t:(j-1)*t*.55;
        stroke(g,[[u,v+.45*t],[u+.21*z,v-.17*t],[u+z,v-(j%2?.89:.57)*t]],ink,.135*r);
      }
      if(n>.5&&kind==='meadow')disc(g,x,y-.64*t,t*.31,coral+'ab');
      if(kind==='fen')stroke(g,[[x-t,y+.79*t],[x-.12*t,y+.67*t],[x+.8*t,y+.71*t]],tint,.18*r);
    }else{
      const a=side*t,b=.24+t*.42;
      stroke(g,[[x-a,y+t*.22],[x-a*.61,y-b*.37],[x+a*.25,y-b*n-.29],[x+a*.92,y-b*.31]],ink,.137*r,tint);
      if(n<.5)stroke(g,[[x-a*.4,y+b*.76],[x+a*.36,y+b*.6],[x+a*.68,y+.29*b]],ink,.131*r);
      else{
        stroke(g,[[x-a*.96,y-b*.36],[x-a*.54,y-b*.76],[x+a*.18,y-b*1.213]],ink,.118*r);
        disc(g,x+a*.39,y+.73*b,r*.14,ink);
      }
    }
  }
  function bevel(g,L,i,a,c,unit,Q){
    // 迎光和背光坡的排线方向由实际曲面的坡向决定；稀疏的脊线把断崖与沙洲分开。
    const H=L.raw.elev,du=(H[i+1]-H[i-1]),dv=(H[i+L.nx]-H[i-L.nx]),z=hypot(du,dv);
    if(!z||z>15)return;
    const x=-du/z,y=-dv/z,n=rnd(i,39),len=unit*clamp(.18+z*.18,.216,.672);
    const count=n>.69?3:2;
    for(let j=0;j<count;j++){
      const u=a+len*(-.35*x+(j-.64)*y*.446),v=c+len*(-.35*y-(j-.64)*x*.446);
      const d=len*(1-.18*j+.22*n);
      stroke(g,[[u,v],[u+x*d-y*.517,v+y*d+x*.521]],Q.edge+(j?'68':'8a'),j?.7:.98);
      if(!j)stroke(g,[[u,v],[u+y*d*.41,v-.41*x*d]],Q.edge+'9e',.81);
    }
  }
  // 沿真实泉盆的三角剖面量水线。不能先把浅滩和深潭的水深截成同一个值，
  // 否则纸上轮廓会偏离实际站脚处。近看重描这一条线，不把六像素粗边拉大。
  function banks(L,s,line){
    const {nx,ny,raw:{elev:H,basin:B}}=L;
    const a=s?s.box:{left:0,right:nx-1,top:0,bottom:ny-1};
    function edge(n,i,j,q,flip){
      const end=n+nx+1,id=B[n]||B[end]||B[q];
      if(!id||s&&(!s.cells[n]||!s.cells[q]||!s.cells[end]))return;
      const z=L.sheets[id-1].z,ha=H[n]-z,hb=H[q]-z,hc=H[end]-z;
      if((ha<0)===(hb<0)&&(ha<0)===(hc<0))return;
      const x0=ha/(ha-hb),y0=hb/(hb-hc),v=ha/(ha-hc);
      const x=(ha<0)!==(hb<0)?x0:1,y=(ha<0)!==(hb<0)?0:y0;
      const u=(ha<0)!==(hc<0)?v:1,w=(ha<0)!==(hc<0)?v:y0;
      const alpha=s?frontier(min(s.map.pool[n],s.map.pool[q],s.map.pool[end])):1;
      if(alpha>0)line(i+(flip?y:x),j+(flip?x:y),i+(flip?w:u),j+(flip?u:w),alpha,id);
    }
    for(let j=a.top;j<min(a.bottom,ny-1);j++)for(let i=a.left;i<min(a.right,nx-1);i++){
      const n=j*nx+i;
      if(!B[n]&&!B[n+1]&&!B[n+nx]&&!B[n+nx+1])continue;
      edge(n,i,j,n+1,false);edge(n,i,j,n+nx,true);
    }
  }
  const factor=6;
  function terrain(L){
    const {nx,ny,step,raw,seed}=L,Q=palette[L.id],s=factor;
    const c=layer(nx*s,ny*s),g=c.getContext('2d'),mask=layer(nx,ny),ink=mask.getContext('2d');
    const patch=ink.createImageData(nx,ny),colors=patch.data;
    const wet=raw.basin;
    for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
      const k=j*nx+i,e=raw.rim[k];
      if(e<-1.38)continue;
      const z=raw.elev[k],water=e>0&&wet[k];
      const shadow=clamp(.483+(raw.elev[k-1]-raw.elev[k+1])*.186+(raw.elev[k-nx]-raw.elev[k+nx])*.142,0,1);
      const shade=clamp(.553+.332*sin(z*.103+seed)+.238*cos(i*.418+j*.31),0,1);
      const band=(rnd(k,seed)-.5)*18+6*sin(z*.76+seed);
      for(let t=0;t<3;t++){
        const h=mix(Q.base[t],Q.high[t],shade);
        colors[k*4+t]=water?[86,154,174][t]+band:mix(Q.dark[t],h,shadow*.8+.17*clamp(e*.28,0,1))+band;
      }
      colors[k*4+3]=e<0?69:e<.52?188:225;
    }
    ink.putImageData(patch,0,0);
    g.imageSmoothingEnabled=true;g.drawImage(mask,-s*.5,-s*.5,nx*s,ny*s);
    g.scale(s,s);g.lineJoin=g.lineCap='round';
    contours(g,L,raw.elev,3.87,'#32495c3a',.122);
    contours(g,L,raw.rim,0,Q.edge+'d2',.201);
    g.beginPath();banks(L,null,(x,y,u,v)=>{g.moveTo(x,y);g.lineTo(u,v);});
    g.strokeStyle='#e4edd69a';g.lineWidth=.148;g.stroke();
    for(let j=1;j<ny;j++)for(let i=1;i<nx;i++){
      const k=j*nx+i;
      if(raw.rim[k]<.52)continue;
      const n=rnd(i*17+j,seed);
      if(wet[k]&&n>.713){
        const x=i-.421+rnd(k,56)*.24,y=j+.285*(rnd(k,34)-.46);
        stroke(g,[[x,y],[x+.374+.312*rnd(k,78),y-.091]],'#f5fbfb88',.097);
      }
      else if(raw.rim[k]<2.01&&n>.35){
        const dx=(raw.rim[k-1]-raw.rim[k+1])*.192,dy=(raw.rim[k-nx]-raw.rim[k+nx])*.192;
        stroke(g,[[i,j],[i+dx,j+dy]],Q.edge+'78',.104);
      }else if(n>.955&&raw.track[k]>2.21&&!wet[k])texture(g,L,k,i,j,.449+.36*rnd(k,17),Q);
    }
    // 轻色虚线仅在已显露的范围内透出，远处看不出下一处地名或地形轮廓。
    for(const [j,points] of L.paths.entries()){
      const p=points.map(([u,v])=>[(u-L.xmin)/step,(v-L.ymin)/step]);
      stroke(g,p,'#fff8eaab',j?.372:.608);
      g.setLineDash([.773,.654]);stroke(g,p,'#314f687b',.142);g.setLineDash([]);
    }
    return c;
  }
  // 先按实际看见的地形测积墨量。只向已知笔触内部收淡，不能借此显出墙后和未知的路。
  function frontier(value){
    const t=clamp((value-41)/209,0,1);
    return t*t*(3-2*t);
  }
  function drawing(s){
    const {L,cells}=s,k=factor;
    let map=s.map;const redraw=!map;
    if(!map){
      const base=terrain(L),page=layer(base.width,base.height);
      const raw=base.getContext('2d').getImageData(0,0,base.width,base.height).data;
      const copy=page.getContext('2d').createImageData(page.width,page.height);
      s.map=map={raw,page,copy,states:new Uint8Array(cells.length),
        pool:new Uint16Array(cells.length),marks:new Uint8Array(cells.length)};
      s.dirty.length=0;for(let j=0;j<cells.length;j++)if(cells[j])s.dirty.push(j);
    }
    if(!s.dirty.length)return map.page;
    const b=map.page.getContext('2d'),w=map.page.width,h=map.page.height;
    const bits=map.copy.data,source=map.raw;
    let left=w,top=h,right=0,bottom=0;
    // 近景在大纸上放大几倍，按格叠圆会留下连串硬边。向四周铺两格笔锋，
    // 再在笔触里连续取值。走过的格子保留深色，状态只增不减，重开与分步查看一致。
    const {nx,ny}=L,{pool,marks,states}=map,queue=[],W=[1,4,6,4,1];
    for(const n of s.dirty){
      if(states[n]===cells[n])continue;
      const ix=n%nx,iy=floor(n/nx);
      if(!states[n]){
        for(let j=max(0,iy-2);j<=min(ny-1,iy+2);j++)for(let i=max(0,ix-2);i<=min(nx-1,ix+2);i++){
          const id=j*nx+i;
          pool[id]=min(256,pool[id]+W[j-iy+2]*W[i-ix+2]);
        }
      }
      if(cells[n]>=2)pool[n]=256;
      // 扩散二格，旧笔锋半径不到一格半，连同采样余量最多四格。
      const r=redraw||states[n]>=2?0:4;
      for(let j=max(0,iy-r);j<=min(ny-1,iy+r);j++)for(let i=max(0,ix-r);i<=min(nx-1,ix+r);i++){
        const id=j*nx+i;if(!cells[id]||marks[id])continue;
        marks[id]=1;queue.push(id);
      }
      states[n]=cells[n];
    }
    for(const n of queue){
      marks[n]=0;
      const a=n%L.nx*k,c=floor(n/L.nx)*k,d=floor(k*1.477);
      left=min(left,a-d);top=min(top,c-d);right=max(right,a+d+1);bottom=max(bottom,c+d+1);
      {
        const r=k*(1.08+.237*rnd(n,87));
        for(let y=max(0,c-d);y<=min(h-1,c+d);y++)for(let x=max(0,a-d);x<=min(w-1,a+d);x++){
          const at=(x+y*w)*4,t=((x-a)*(x-a)+(y-c)*(y-c))/(r*r);
          if(t>1.18||bits[at+3]===source[at+3])continue;
          const u=floor(x/k),v=floor(y/k),j=v*nx+u,m=u<nx-1?1:0,q=v<ny-1?nx:0;
          const sx=x/k-u,sy=y/k-v,lo=pool[j]+sx*(pool[j+m]-pool[j]);
          const hi=pool[j+q]+sx*(pool[j+q+m]-pool[j+q]),wash=frontier(lo+(hi-lo)*sy);
          const fade=clamp((t-.322)/.855,0,1),alpha=source[at+3]*(1-fade*fade*(3-2*fade))*wash;
          if(bits[at+3]>=alpha)continue;
          bits[at]=source[at];bits[at+1]=source[at+1];
          bits[at+2]=source[at+2];bits[at+3]=alpha;
        }
      }
    }
    if(right>left&&bottom>top){
      b.putImageData(map.copy,0,0,left,top,right-left,bottom-top);
      b.save();b.beginPath();b.rect(left,top,right-left,bottom-top);b.clip();b.beginPath();
      for(let j=max(0,floor(top/k));j<=min(L.ny-1,ceil(bottom/k));j++){
        for(let i=max(0,floor(left/k));i<=min(L.nx-1,ceil(right/k));i++){
          const n=j*L.nx+i;
          if(cells[n]!==3)continue;
          const r=rnd(n,51);
          const angle=.337+r*.39*(r>.5?1:-1);
          b.moveTo(i*k+1.71*cos(angle),j*k+1.71*sin(angle));b.ellipse(i*k,j*k,1.71,1.052,angle,0,tau);
        }
      }
      b.fillStyle=slate;b.fill();b.strokeStyle=cloud;b.lineWidth=.73;b.stroke();b.restore();
    }
    s.dirty.length=0;
    return map.page;
  }
  // 行迹图初次打开时，脚下几十个格被放得很大。按真实坡向续画笔触，只有三个角
  // 都走到或看见的地块才续等高线。主图、缩图和走过的区域共用同一条地形边线。
  function hillWash(g,s,X,Y,k){
    const {L,cells,box:b}=s,{raw,nx,step}=L,Q=palette[L.id],H=raw.elev,N=raw.rim;
    let z0=1e9,z1=-1e9;
    const tiles=[];
    for(let j=b.top;j<=b.bottom;j++)for(let i=b.left;i<=b.right;i++){
      const n=j*nx+i;
      if(!cells[n]||N[n]<.04)continue;
      z0=min(z0,H[n]);z1=max(z1,H[n]);
      const q=rnd(n,71),u=L.xmin+i*step,v=L.ymin+j*step,x=X(u),y=Y(v);
      if(raw.track[n]<.65||L.water(u,v)!=null)continue;
      const a=H[n-1]-H[n+1],b0=H[n-nx]-H[n+nx];
      const theta=atan2(b0,a)+PI*.5+(q-.53)*.72;
      if(!Number.isFinite(theta))continue;
      const shade=a+b0>0;
      const t=k*(q*.44+.51),p=x+(rnd(n,51)-.5)*k*.61,r=y+(rnd(n,43)-.5)*k*.77;
      g.globalAlpha=frontier(s.map.pool[n]);
      if(q>.482){
        const u=t*cos(theta),v=t*sin(theta),m=.172+rnd(n,1)*.368;
        // 笔触由粗渐细，低处略积色。留出足够纸地，不把每个方格画成一片椭圆鳞。
        g.beginPath();g.moveTo(p-u,r-v);
        g.quadraticCurveTo(p-.54*u+v*m,r-.54*v-u*m,p+u*.83+v*m*.5,r+v*.83-u*m*.5);
        g.lineTo(p+u*.647,r+v*.647);g.lineTo(p+u,r+v);
        g.quadraticCurveTo(p-u*.27-v*m,r-v*.27+u*m,p-u,r-v);
        g.fillStyle=shade?(q>.739?'#fbf8ef37':'#fbf8ef20'):Q.edge+(q>.7?'27':'18');g.fill();
      }
      if(q<.213){
        const u=t*cos(theta),v=t*sin(theta),color=shade?'#fbf8ef97':Q.edge+'64';
        stroke(g,[[p-u*.671,r-v*.671],[p-v*.13,r+u*.13],[p+u*.416,r+v*.416]],color,.83);
        stroke(g,[[p-u*.287-v*.29,r-v*.287+u*.29],[p+u*.236-v*.34,r+v*.236+u*.34]],color,.72);
      }
      if(g.globalAlpha>.42&&cells[n+1]&&cells[n+nx]&&cells[n+nx+1])tiles.push(n,x,y);
    }
    g.globalAlpha=1;let stride=1.31;
    if(z1-z0<5.65)stride=.577;
    else if(z1-z0>29)stride=2.33;
    // 绘图用的是地表三角面的真实交点，不按画面方向伪造山脊。
    g.beginPath();
    const pen=(x,y,a,b,c,flip)=>{
      if(max(a,b,c)-min(a,b,c)>stride*4)return;
      for(let h=stride*ceil(min(a,b,c)/stride);h<max(a,b,c);h+=stride){
        let first=true;
        const put=(u,v)=>{
          const p=x+k*(flip?v:u),q=y+k*(flip?u:v);
          if(first)g.moveTo(p,q);else g.lineTo(p,q);
          first=false;
        };
        if((a>h)!==(b>h))put((h-a)/(b-a),0);
        if((b>h)!==(c>h))put(1,(h-b)/(c-b));
        if((a>h)!==(c>h))put((h-a)/(c-a),(h-a)/(c-a));
      }
    };
    for(let j=0;j<tiles.length;j+=3){
      const n=tiles[j],x=tiles[j+1],y=tiles[j+2];
      pen(x,y,H[n],H[n+1],H[n+nx+1],false);
      pen(x,y,H[n],H[n+nx],H[n+nx+1],true);
    }
    g.strokeStyle=Q.edge+'7c';g.lineWidth=.91;g.stroke();
  }
  function sheet(g,x,y,w,h,s,o,full){
    const {L}=s,b=s.box,{q,yaw=0}=o;
    const step=L.step,d=full?3.134:1.97;
    const chosen=full&&b.left<=b.right;
    // 随行小圆图固定量尺；整幅图只用揭开的山脊求纸面范围，逐步展开。
    const dx=chosen?max(22.4,(b.right-b.left+2*d)*step):33;
    const dy=chosen?max(22.4,(b.bottom-b.top+2*d)*step):33;
    const safe=min(w,h)<139?8:min(w,h)<197?4:0;
    const scale=full?min((w-2*safe)/dx,(h-2*safe)/dy):w/35.5;
    const u=chosen?L.xmin+(b.left+b.right)*step*.5:q.u;
    const v=chosen?L.ymin+(b.top+b.bottom)*step*.5:q.v;
    const X=a=>x+w*.5+(a-u)*scale,Y=a=>y+h*.5+(a-v)*scale;
    g.save();g.beginPath();
    if(full)g.roundRect(x,y,w,h,7);else g.arc(x+w/2,y+h/2,w/2,0,tau);
    g.clip();
    if(!full){
      const mist=g.createRadialGradient(x+w*.38,y+h*.28,w*.05,x+w*.5,y+h*.5,w*.54);
      mist.addColorStop(0,'#c6dfdc');mist.addColorStop(1,'#88b0b4');
      g.fillStyle=mist;g.fillRect(x,y,w,h);
    }
    const art=drawing(s);
    g.drawImage(art,X(L.xmin),Y(L.ymin),L.nx*scale*step,L.ny*scale*step);
    if(!full){
      // 远景缩成圆图后，重描附近确实见过的路段。保持未发现的空白，也不补跨崖捷径。
      for(const seg of L.seg){
        if(q.u<min(seg.a[0],seg.b[0])-19||q.u>max(seg.a[0],seg.b[0])+19||
           q.v<min(seg.a[1],seg.b[1])-19||q.v>max(seg.a[1],seg.b[1])+19)continue;
        const n=ceil(seg.d/step*1.65);let first;
        for(let i=0;i<=n;i++){
          const t=i/n,u=seg.a[0]+t*seg.dx,v=seg.a[1]+t*seg.dy,known=markAt(s,u,v),tip=[X(u),Y(v)];
          if(known&&!first)first=tip;
          if(first&&(!known||i===n)){
            const end=known?tip:[X(u-seg.dx/n),Y(v-seg.dy/n)];
            if(hypot(end[0]-first[0],end[1]-first[1])>.41){
              stroke(g,[first,end],slate+'aa',seg.row!==0?1.87:2.86);
              stroke(g,[first,end],cloud,seg.row!==0?1.04:1.64);
            }
            first=null;
          }
        }
      }
    }
    if(full&&scale*step>6.83){
      // 刚出站时只有一小片纸面，放大同一张远景图会有像素块。沿真实走过的格补画近笔。
      const unit=scale*step,style=palette[L.id],lines=[],dots=[];
      hillWash(g,s,X,Y,unit);
      g.save();g.lineJoin=g.lineCap='round';
      const x0=X(L.xmin),y0=Y(L.ymin);
      banks(L,s,(a,b,c,d,alpha)=>{
        const x=x0+a*unit,y=y0+b*unit,u=x0+c*unit,v=y0+d*unit;
        g.globalAlpha=alpha;
        g.beginPath();g.moveTo(x,y);g.lineTo(u,v);
        g.lineWidth=clamp(unit*.137,2.22,5.91);g.strokeStyle='#4a777548';g.stroke();
        g.lineWidth=clamp(unit*.066,1.27,2.26);g.strokeStyle='#f6ffefdf';g.stroke();
      });
      g.restore();
      for(let j=b.top;j<=b.bottom;j++)for(let i=b.left;i<=b.right;i++){
        const t=j*L.nx+i,cell=s.cells[t];
        if(!cell)continue;
        g.globalAlpha=frontier(s.map.pool[t]);
        const a=X(L.xmin+i*step),c=Y(L.ymin+j*step);
        if(cell===3)dots.push([a,c,t]);
        const rg=L.raw.rim[t],track=L.raw.track[t],r=rnd(i*17+j,L.seed);
        if(rg>.52&&rg<2.01&&r>.35){
          const dx=(L.raw.rim[t-1]-L.raw.rim[t+1])*.219,dy=(L.raw.rim[t-L.nx]-L.raw.rim[t+L.nx])*.219;
          const tx=unit*dx,ty=unit*dy,dr=sin(t*371)*.22;
          stroke(g,[[a,c],[a+.74*tx-ty*dr,c+.74*ty+tx*dr],[a+tx,c+ty]],style.edge+'84',.94);
          if(unit>15)stroke(g,[[a+dy*3.8,c-dx*3.8],[a+tx*.62+dy*4.43,c+ty*.62-dx*4.43]],style.edge+'79',.704);
        }
        if(rg<=1.69||track<1.03)continue;
        const water=L.water(L.xmin+i*step,L.ymin+j*step);
        if(water!=null){
          if(r>.551){
            const k=unit*(.147+.27*rnd(t,66)),u=a+unit*.21*(rnd(t,77)-.5),v=c+unit*.48*(rnd(t,17)-.5);
            stroke(g,[[u-k,v],[u-k*.32,v-.718],[u+k,v-.174]],'#ebf9fbbb',1.26);
            if(r>.87)stroke(g,[[u-k*.28,v+2.443],[u+k*.56,v+2.19]],'#fafcf781',.946);
          }
        }else if(r>.955&&track>2.21){
          texture(g,L,t,a,c,clamp(unit*(.402+.33*rnd(t,17)),3,13.5),style);
        }else if(r>.636&&track>1.123)bevel(g,L,t,a,c,unit,style);
      }
      g.globalAlpha=1;
      for(const seg of L.seg){
        const n=ceil(seg.d/(step*.318));let points=[];
        for(let i=0;i<=n;i++){
          const t=i/n,a=seg.a[0]+t*seg.dx,c=seg.a[1]+t*seg.dy,known=markAt(s,a,c);
          if(known)points.push([X(a),Y(c)]);
          if(!known||i===n){
            if(points.length>1)lines.push([points,seg.row!==0]);
            points=[];
          }
        }
      }
      for(const [pts,branch] of lines){
        const width=clamp(unit*(branch?.28:.469),2.18,8.71);
        stroke(g,pts,'#3d5d7448',width+1.63);
        stroke(g,pts,'#fff9eade',width);
        g.setLineDash([width*.568,width*.576,.56*width,width*.703]);stroke(g,pts,'#3e6074ba',clamp(width*.149,.864,1.44));g.setLineDash([]);
      }
      for(const [a,c,t] of dots){
        g.beginPath();g.ellipse(a,c,.201*unit,.137*unit,.417+.418*rnd(t,51),0,tau);
        g.fillStyle=slate;g.fill();g.strokeStyle=cloud;g.lineWidth=1;g.stroke();
      }
    }
    // 墨线到已见处便止。岔路只露一小截铅笔箭头，不能凭它越过未走过的岩槽。
    if(full){
      for(const seg of L.seg){
        const n=ceil(seg.d/1.82);let before=0;
        for(let i=0;i<=n;i++){
          const t=i/n,a=seg.a[0]+t*seg.dx,b=seg.a[1]+t*seg.dy;
          const k=markAt(s,a,b);
          if(i&&!!before!==!!k){
            const angle=atan2(seg.dy,seg.dx)+(k?PI:0);
            g.save();g.translate(X(a),Y(b));g.rotate(angle);
            const len=clamp(1.12*scale,5.5,12.5);
            stroke(g,[[-.53*len,0],[.834*len,-.267]],'#375a70a7',1.1);
            stroke(g,[[.426*len,-.356*len],[.931*len,-.03],[.413*len,.319*len]],'#23394acd',1.16);
            g.restore();
          }
          before=k;
        }
      }
    }
    g.restore();
    return {x,y,w,h,s:scale,X,Y,full,sea:false,fov:1.14};
  }
  const inside=(p,b)=>p&&p.x>=b.x&&p.x<b.x+b.w&&p.y>=b.y&&p.y<b.y+b.h;
  const meters=d=>Math.max(0,d*P.DEPTH_LAND.scale).toFixed(d<22?1:0)+' 米';
  const depth=q=>max(0,-q.z*P.DEPTH_LAND.drop).toFixed(1)+' 米';
  const pinType=(p,L)=>p.i===0?'stair':p.kind==='work'?'tool':hypot(p.u-L.end.u,p.v-L.end.v)<.17?(p.kind==='end'?'water':'gate'):'pin';
  // 箭尖和双眼同向，杏色的视野开扇落在图内，不随整张图转向。
  function pilot(g,v,o){
    const {x,y,w,h,full}=v,cx=v.X(o.q.u),cy=v.Y(o.q.v),yaw=o.yaw||0;
    const r=full?clamp(min(w,h)*.027,5.38,11.82):clamp(w*.07,4.27,8.72);
    const lens=full?clamp(v.s*5.16,r*3.04,r*7.83):w*.436;
    g.save();g.beginPath();
    if(full)g.rect(x,y,w,h);else g.arc(x+w*.5,y+w*.5,w*.5,0,tau);
    g.clip();g.translate(cx,cy);g.rotate(yaw);
    const fade=g.createRadialGradient(0,0,0,0,0,lens);
    fade.addColorStop(0,'#fff9de');fade.addColorStop(.48,'#fbc966c4');fade.addColorStop(1,'#edbd7600');
    g.beginPath();g.moveTo(0,0);g.arc(0,0,lens,-v.fov*.5,v.fov*.5);g.closePath();g.fillStyle=fade;g.fill();
    disc(g,0,0,r*1.35,slate+'45');
    const pts=[[r*1.59,0],[-r*.8,-r*.88],[-r*.42,0],[-r*.8,r*.88],[r*1.59,0]];
    stroke(g,pts,ink,max(3,r*.442));
    stroke(g,pts,cloud,max(1.94,r*.276),coral);
    stroke(g,[pts[0].map(x=>x*.78),[-r*.57,-r*.596],[-r*.285,0]],null,0,'#f38c56');
    g.restore();
  }
  function traceWalk(g,v,q,route,s){
    if(!route)return;
    const next=Array.isArray(route)?route:route.pts?.slice(route.i||0);
    if(!next?.length)return;
    const pts=[[v.X(q.u),v.Y(q.v)]];
    let prev=q;
    for(const p of next){
      if(!Number.isFinite(p.u)||!Number.isFinite(p.v))return;
      if(!markedSpan(s,prev,p))break;
      pts.push([v.X(p.u),v.Y(p.v)]);prev=p;
    }
    if(pts.length<2)return;
    g.save();
    g.beginPath();
    if(v.full)g.rect(v.x,v.y,v.w,v.h);else g.arc(v.x+v.w*.5,v.y+v.w*.5,v.w*.5,0,tau);
    g.clip();
    stroke(g,pts,'#fbf8eff0',v.full?5.2:3.4);
    stroke(g,pts,coral,v.full?2.621:1.95);g.restore();
  }
  function marker(g,L,p,x,y,r,hot){
    const c=hot?coral:ink;
    if(hot)disc(g,x,y,r+4.37,apricot+'65',coral,1.24);
    disc(g,x,y,r,c,cloud,r*.151);
    g.save();g.translate(x,y);g.scale(r/10,r/10);
    const glyph=pinType(p,L),tint=hot?cloud:apricot;
    if(glyph==='tool'){
      span(g,[[-3.2,3.3],[-7,-2,-2,-5,5.4,-5.4],[5.9,.3,3.1,4,-1.4,3.4],[1.75,-1.8]],tint);
      stroke(g,[[-4.7,5],[.81,-1.14]],cloud,1.49);
    }else if(glyph==='gate'||glyph==='stair'){
      const t=glyph==='stair'?-1:1;
      stroke(g,[[4.67,4.38],[4.67,-2],[2.91,-4.56],[0,-5.3],[-2.8,-4.56],[-4.63,-2],[-4.63,4.38]],cloud,1.35);
      stroke(g,[[-2.31,-t*.5],[0,t*1.84],[2.31,-t*.5]],tint,1.65);
    }else if(glyph==='water'){
      span(g,[[-4,1],[-3.1,-3,-.6,-4.05,0,-6.2],[1.19,-3.56,3.73,-1.62,3.85,1],[3.85,6,-3.79,6,-4,1]],tint);
    }else{
      stroke(g,[[-5,2.71],[-1,-3.2],[1,-.19],[3,-2.19],[5.21,2.71]],cloud,1.41);
      disc(g,3.53,-4.14,1.36,tint);
    }
    g.restore();
  }
  // 指北和比例尺都从实际投影读数。极小窗口只留指北，不与地标抢位置。
  function compass(g,x,y,r,legend){
    g.save();g.translate(x,y);
    if(legend){
      disc(g,0,0,r*1.37,'#fbf8efd9');
      pen(g,'北',0,-r-11,12,ink,25,'center');
    }
    stroke(g,[[0,-r],[r*.397,r*.29],[0,r*.156],[-r*.397,r*.29]],cloud,1.04,coral);
    stroke(g,[[0,r*.9],[r*.32,r*.349],[0,r*.482],[-r*.32,r*.349]],null,0,slate);
    g.restore();
  }
  function survey(g,v){
    const {x,y,w,h,s}=v;
    if(w<435||h<258)return;
    const d=[.5,1,2,5,10,20,50].filter(a=>a*s/P.DEPTH_LAND.scale<min(103,w*.182)).at(-1);
    if(d==null)return;
    const u=x+2,b=y+h-10,f=d*s/P.DEPTH_LAND.scale;
    rect(g,u-6,b-11,f+61,23,9,'#fbf8efcc');
    stroke(g,[[u,b-4],[u,b+1],[u+f,b+1],[u+f,b-4]],ink,1.33);
    pen(g,d+' 米',u+f+7,b,12,ink,44);
  }
  function create({book={},canStep,onChange}={}){
    if(!book||typeof book!=='object'||Array.isArray(book))book={};
    const levels=new Map();
    let active;
    const use=L=>{
      let s=levels.get(L.id);
      if(!s||s.L!==L){
        s=readMap(L,book);levels.set(L.id,s);
      }
      return s;
    };
    function activeSheet(L){
      const s=use(L);
      if(active!==s){
        if(active){active.map=null;active.previous=null;active.dirty.length=0;}
        active=s;current=hover=dial=null;
      }
      return s;
    }
    function observe(L,q){
      if(!L?.pins||!record(activeSheet(L),q,canStep))return false;
      onChange?.();return true;
    }
    const path=(L,q,pin)=>plan(use(L),q,pin,canStep);
    const seen=(L,pin)=>{const s=use(L);return L.pins.some(p=>p.id===(pin?.id??pin)&&s.known(p));};
    let current=null,hover=null,dial=null;
    function paint(g,x,y,w,h,o){
      const {L,q,open,mouse}=o;
      current=null;
      if(!L?.pins||!q||!Number.isFinite(q.u)||!Number.isFinite(q.v)||!Number.isFinite(q.z))return;
      const s=activeSheet(L),col=palette[L.id],known=L.pins.filter(s.known);
      const tier=L.tier,number='〇一二三四五六七'[tier]||'';
      const letter=L.id==='spill'?'回流岩阶':number?'第'+number+'层':'雾岬';
      const m=mouse&&{x:mouse.x??mouse.mx??mouse[0],y:mouse.y??mouse.my??mouse[1]};
      const add=(kind,x,y,w,h,pin,role)=>{const b={kind,x,y,w,h,pin,role};current.hits.push(b);return b;};
      const hot=b=>inside(m,b);
      function clicked(pt){
        let nearest=null,d=Infinity;
        for(const b of current.hits){
          if(!inside(pt,b))continue;
          if(b.role!=='point')return b;
          const dx=pt.x-b.x-b.w*.5,dy=pt.y-b.y-b.h*.5,r=dx*dx+dy*dy;
          if(r<d){d=r;nearest=b;}
        }
        return nearest;
      }
      current={s,q:{...q},hits:[],open:!!open,clicked,known,m};
      if(!open){
        dial=null;s.drawer=false;hover=null;
        if(o.hideMini)return;
        const d=P.ATLAS.miniSize(w,h);
        if(!d)return;
        const a=x+(d<89?7:13),b=y+(d<89?9:17);
        const hasName=d>=100,hot=inside(m,{x:a,y:b,w:d,h:d+(hasName?26:5)}),cx=a+d*.5,cy=b+d*.5;
        g.save();g.lineJoin=g.lineCap='round';
        disc(g,cx,cy+2,d*.5+3,'#23394a57');
        const v=sheet(g,a,b,d,d,s,o,false);
        traceWalk(g,v,q,o.route,s);
        for(const p of known){
          const u=v.X(p.u),r=v.Y(p.v),dist=hypot(u-cx,r-cy);
          if(dist<d/2-8&&dist>9){
            if(p===o.route?.pin)disc(g,u,r,d<86?5.13:7.12,null,coral,1.73);
            if(d>103)marker(g,L,p,u,r,5.04,false);else disc(g,u,r,2.81,col.dot,cloud,1.17);
          }
        }
        pilot(g,v,o);
        disc(g,cx,cy,d*.5,null,hot?apricot:cloud,d>87?2:1.42);
        disc(g,cx,b+1,6.4,cloud);compass(g,cx,b+1,5.75,false);
        const r=d<77?8.78:10.51;
        let bottom=d;
        if(hasName){
          const label=hot?'展开地图':L.name;
          const l=min(d+4,18+15*label.length+r*2),left=cx-l*.5;
          rect(g,left,b+d-3,l,26,13,hot?slate:ink+'ea');
          disc(g,left+12.1,b+d+10,r,hot?apricot:cloud);
          pen(g,'M',left+12.1,b+d+10.2,13,ink,18,'center',false,true);
          pen(g,label,left+24+(l-31)*.5,b+d+10.3,14,cloud,l-29,'center');
          bottom+=23;
        }else{
          const u=cx+.341*d,j=cy+.357*d;
          disc(g,u,j,r,hot?apricot:ink,cloud,1.3);
          pen(g,'M',u,j,12,hot?ink:cloud,16,'center',false,true);
        }
        g.restore();add('open',a,b,d,bottom);
        return {box:[a,b,d,bottom]};
      }
      const W=max(0,w),H=max(0,h-(P.ui?.mapNoticeInset?.(x,y,w,h)||0));
      if(W<126||H<98)return;
      const micro=H<210||W<274,tiny=H<318||W<386,slim=W<636||H<436;
      const pad=micro?8:tiny?13:slim?21:32,head=micro?35:tiny?47:slim?61:84;
      const flat=H<147;
      const top=y+head,bot=flat?0:micro?34:tiny?44:slim?51:68;
      const bw=min(W,1512),bh=min(H,1096),left=x+(W-bw)*.5+pad,right=left+bw-2*pad;
      const cy=y+head*.492,bed=y+H-bot*.52;
      g.save();g.lineCap=g.lineJoin='round';
      g.beginPath();g.rect(x,y,W,H);g.clip();
      // 两侧景片各在本侧留一段，过宽窗只拉长山后的留白。
      drawing(s);
      const art=hills(s);
      const side=min(W*.392,H*.647);
      for(const [u,a,j,k] of [[0,456,x,side],[456,348,x+side,W-side*2],[804,456,x+W-side,side]]){
        g.drawImage(art,u,0,a,704,j-.42,y,k+.84,H);
      }
      const close=add('close',right-(micro?30:tiny?55:75),cy-(tiny?14:18),micro?30:tiny?55:75,tiny?28:36,null,'fold');
      const showPlaces=known.length>1;
      const switchW=showPlaces?(micro?42:tiny?63:slim?97:117):0;
      const headerEnd=close.x-(flat&&showPlaces?switchW+3:0),drawn=flat&&dial?.pin&&!s.drawer?dial.pin.name:L.name;
      if(!micro){
        rect(g,close.x,close.y,close.w,close.h,19,hot(close)?slate:cloud+'c2');
        pen(g,'收起',close.x+(tiny?31:39),cy,tiny?12:15,hot(close)?cloud:ink,tiny?24:34);
      }
      const cx=close.x+(micro?15:tiny?15:19),cr=tiny?10.67:12.61;
      disc(g,cx,cy,cr,hot(close)?apricot:slate);
      pen(g,'M',cx,cy,13,hot(close)?ink:cloud,18,'center',false,true);
      const nameSize=micro?18:tiny?22:slim?29:38,info=left+drawn.length*nameSize+(tiny?10:19);
      const room=headerEnd-info-5,tierName=L.id==='spill'?'三层与四层之间':letter;
      pen(g,drawn,left,cy,nameSize,drawn===L.name?ink:coral,min(info-left-6,headerEnd-left-6),'left',true);
      if(room>30){
        const str=tierName+'  ·  崖下 '+depth(q),small=letter+'  '+round(-q.z*P.DEPTH_LAND.drop)+' 米';
        pen(g,room> (slim?195:238)?str:room>92?small:tierName,info,cy+(slim?1:2),tiny?12:slim?14:17,slate,room);
      }

      // 仅有入口时不让空清单占住图。地点展开后，窄窗整页交给清单，背后没有隐藏的点击命中。
      if(known.length<=1)s.drawer=false;
      const drawer=s.drawer===true,split=drawer&&bw>=629&&H>=342;
      const fieldH=min(bh-head-bot,H-head-bot),fieldY=top+(H-head-bot-fieldH)*.5;
      const row=flat?26:tiny?31:slim?36:43;
      const flanks=flat&&known.length*row>fieldH,tab=flanks?26:0;
      const sideW=split?min(bw*.358,293):right-left-2*tab;
      const dw=split?sideW+16:0;
      const cap=max(1,known.length*row<=fieldH?known.length:floor((fieldH-(flat?0:32))/row));
      const pages=max(1,ceil(known.length/cap));s.page=clamp(s.page||0,0,pages-1);
      const list=known.slice(s.page*cap,(s.page+1)*cap);
      const preview=drawer&&!split,used=[],pins=[],labels=[],boxes=[];
      let v,foot,radiusP;
      const flipH=micro?27:tiny?32:slim?35:39;
      const lower=bot>0;
      const places=showPlaces?add('places',lower?right-switchW:headerEnd,lower?bed-flipH*.5:cy-flipH*.5,switchW,flipH,null,'places'):null;
      if(places)used.push(places);
      if(m&&dial&&(!dial.at||hypot(m.x-dial.at.x,m.y-dial.at.y)>1.21))dial=null;
      if(dial&&(!known.includes(dial.pin)||dial.s!==s))dial=null;
      Object.assign(current,{pages,cap,drawer});
      if(!preview){
        const fieldW=right-left-dw;
        v=sheet(g,left,fieldY,fieldW,fieldH,s,o,true);
        radiusP=clamp(min(fieldW,fieldH)*.033,5.47,11.47);
        foot=clamp(min(fieldW,fieldH)*.04,6.63,15.7);
        for(const p of known){
          const cx=v.X(p.u),cy=v.Y(p.v),r=radiusP+3.68;
          const b=add('go',cx-r,cy-r,2*r,2*r,p,'point');pins.push({p,cx,cy,b});
        }
        const u=v.X(q.u),j=v.Y(q.v),fr=foot*1.33;
        used.push({x:u-fr,y:j-fr,w:fr*2,h:fr*2},...pins.map(t=>t.b));
        if(fieldW>=229&&fieldH>=118){
          const t=fieldW>=298&&fieldH>=161,cx=left+fieldW-(t?21:10),cy=fieldY+(t?32:13);
          if(!used.some(b=>b.x+b.w>cx-19&&b.y<cy+19)){
            compass(g,cx,cy,t?12.7:9.4,t);
            used.push({x:cx-24,y:cy-33,w:48,h:51});
          }
        }
        if(!used.some(b=>b.x<left+157&&b.y+b.h>fieldY+fieldH-32)){
          survey(g,v);used.push({x:left,y:fieldY+fieldH-32,w:157,h:32});
        }
        const size=tiny?12:slim?14:16;
        for(const {p,cx,cy} of pins){
          const tw=p.name.length*size+14,th=size+8;
          const occupied=(x,y)=>used.some(r=>x+tw>r.x-3&&x<r.x+r.w+3&&y+th>r.y-3&&y<r.y+r.h+3);
          const dx=max(foot*1.42,radiusP+3.46)+3;
          for(const [a,b] of [[dx,-th*.5],[-dx-tw,-th*.5],[-tw*.5,dx],[-tw*.5,-th-dx],[-tw+9,dx],[-8,-th-dx]]){
            const x=cx+a,y=cy+b;
            if(x<left+3||x+tw>left+fieldW-3||y<fieldY+3||y+th>fieldY+fieldH-3||occupied(x,y))continue;
            const label=add('go',x,y,tw,th,p,'label');
            used.push(label);labels.push(label);break;
          }
        }
      }
      const bx=right-sideW-tab,by=fieldY+max(0,(fieldH-list.length*row-(!flanks&&pages>1?32:0))*.5);
      if(drawer){
        for(const p of list)boxes.push(add('go',bx,by+boxes.length*row,sideW,row,p,'entry'));
        if(pages>1){
          const b=flanks?fieldY+fieldH*.5:by+list.length*row+16;
          for(const dir of [-1,1]){
            const u=bx+sideW*.5+(flanks?sideW*.5+14:52)*dir;
            const a=add(dir<0?'prev':'next',u-(flanks?12:15),b-14,flanks?24:30,28);
            rect(g,a.x,a.y,a.w,a.h,14,hot(a)?slate:cloud+'e6');
            stroke(g,[[u-2.3*dir,b-5],[u+2.3*dir,b],[u-2.3*dir,b+5]],hot(a)?cloud:ink,1.73);
          }
          if(!flanks){
            rect(g,bx+sideW*.5-30,b-12,60,24,12,cloud+'e2');
            pen(g,(s.page+1)+' / '+pages,bx+sideW*.5,b,13,ink,57,'center');
          }
        }
      }
      const selected=dial?.pin||clicked(m)?.pin;
      let plan;
      if(selected){
        const key=L.id+'_'+selected.i+'_'+s.version+'_'+q.u+'_'+q.v;
        if(hover?.key!==key)hover={key,pts:path(L,q,selected)};
        plan=hover.pts;
      }
      const via=plan?.reduce((sum,b,i)=>sum+distance(b,i?plan[i-1]:q),0);
      if(v){
        traceWalk(g,v,q,plan||o.route,s);
        for(const {p,cx,cy} of pins){
          const on=p===selected;
          if(hypot(v.X(q.u)-cx,v.Y(q.v)-cy)>max(radiusP,foot)*.93)marker(g,L,p,cx,cy,radiusP,on);
          else disc(g,cx,cy,foot*1.21,null,on?coral:col.dot+'a8',on?2.58:1.16);
        }
        for(const {x,y,w,h,pin:p} of labels){
          const on=p===selected;
          if(on)rect(g,x,y,w,h,h*.5,coral);
          else{
            const bg=g.createLinearGradient(x-4,y,x+w+4,y);
            for(const [at,c] of [[0,'00'],[.14,'eb'],[.86,'e6'],[1,'00']])bg.addColorStop(at,cloud+c);
            rect(g,x-4,y,w+8,h,h*.5,bg);
          }
          pen(g,p.name,x+w*.5,y+h*.5+.24,h-8,on?cloud:ink,w-6,'center');
        }
        pilot(g,v,o);
      }
      if(drawer){
        const b=boxes.at(-1);
        if(b)rect(g,bx-2,by-3,sideW+4,b.y+b.h-by+6,13,cloud+'ee');
        for(const {x,y,w,h,pin:p} of boxes){
          const cy=y+h*.5,on=p===selected,here=distance(p,q)<.58;
          if(on)rect(g,x+1,y+1,w-2,h-2,12,'#e5eee9');
          const r=tiny?8:slim?9:10.5;
          const compact=w<119;
          if(w>90)marker(g,L,p,x+r+(compact?5:10),cy,r,on);
          const tx=w<=90?x+6:x+2*r+(compact?12:18),room=x+w-tx-(compact?5:12);
          const name=p.i===0&&!here&&room>(p.name.length+3)*16?'回到'+p.name:p.name;
          pen(g,name,tx,cy,tiny?13:slim?15:17,on?coral:ink,room-(compact?0:here?43:14));
          if(compact)continue;
          if(here)pen(g,'脚下',x+w-12,cy,13,slate,39,'right');
          else stroke(g,[[x+w-18,cy-4],[x+w-14,cy],[x+w-18,cy+4]],on?coral:blue,1.28);
        }
      }
      if(places){
        const {x,y,w,h}=places,c=hot(places)||drawer?ink:slate;
        rect(g,x,y,w,h,h*.51,c);
        if(!micro){
          const u=x+(tiny?13:slim?20:23),j=y+h*.5;
          for(let i=-1;i<=1;i++)stroke(g,[[u-6,j+5*i],[u+(i===0?3:7),j+5*i]],i===1?apricot:cloud,1.66);
        }
        const label=drawer?(tiny?'看图':'回到地图'):(tiny?'地点':'沿途地点');
        pen(g,label,x+w-(tiny?8:slim?12:17),y+h*.5,tiny?13:slim?14:16,cloud,tiny?29:w-36,'right');
      }
      if(lower){
        const work=selected&&P.DEPTH_CRAFT?.map(L,selected);
        const elevation=plan?.length?round((q.z-plan.at(-1).z)*P.DEPTH_LAND.drop):0;
        const grade=elevation>0?'下行 '+elevation+' 米':elevation<0?'上行 '+(-elevation)+' 米':'';
        const gap=places?10:0,avail=right-left-switchW-gap;
        const detail=selected?(!plan?'尚未找到连通的路':via<.59?'就在脚边':
          (dial?'回车前往':'沿脚印走')+' '+meters(via)):'';
        const clue=L.id==='hearth'?'跟着地热泉的白雾，穿过窑街':L.word;
        const footnote=selected?[selected.name,detail,grade,work].filter(Boolean):
          [drawer?'点地名出发，按方向键可随时停下':known.length<=1?clue:'点地名，沿脚印走过去'];
        let note=footnote.join('  ·  ');
        const size=tiny?12:slim?14:16;
        type(g,size);
        const fit=()=>g.measureText(note).width<=avail-10;
        while(!fit()&&footnote.length>2){footnote.pop();note=footnote.join('  ·  ');}
        if(!fit()&&selected)note=selected.name+'  '+(!plan?'未连通':via<.59?'脚下':meters(via));
        if(!fit()&&!selected)note=drawer?'点地名出发':known.length>1?'点地名去这里':'沿灯火探路';
        const l=min(avail,g.measureText(note).width+16);
        const xc=left+avail*.5;
        const shade=g.createLinearGradient(xc-l*.5-31,bed,xc+l*.5+31,bed);
        for(const [at,c] of [[0,'00'],[.12,'eb'],[.88,'ed'],[1,'00']])shade.addColorStop(at,cloud+c);
        rect(g,xc-l*.5-29,bed-size*.99,l+58,size*2,size,shade);
        pen(g,note,xc,bed,size,selected?ink:slate,avail,'center');
      }
      g.restore();
      return {box:[x,y,W,H],links:current.hits,preview:plan,selected,pages,drawer};
    }
    function depart(pin){
      const {s,q}=current;
      const pts=path(s.L,q,pin);
      return pts?.length?{kind:'go',pin,pts}:{kind:'stay'};
    }
    function click(x,y){
      const b=current?.clicked({x,y});
      if(!b)return current?.open?{kind:'stay'}:null;
      const {s,pages,cap,known}=current;
      if(b.kind==='close'||b.kind==='open')return {kind:b.kind};
      if(b.kind==='places'){
        s.drawer=!s.drawer;
        s.page=dial?.pin?max(0,floor(known.indexOf(dial.pin)/cap)):0;
        current=null;
        return {kind:'stay'};
      }
      if(b.kind==='prev'||b.kind==='next'){
        s.page=(s.page+(b.kind==='prev'?-1:1)+pages)%pages;
        current=null;dial=null;
        return {kind:'stay'};
      }
      return b.kind==='go'?depart(b.pin):null;
    }
    // 鼠标静止时保留键盘选项，换层、合图或主动移动鼠标后才交还焦点。
    function nudge(dir){
      if(!current?.open)return null;
      const {s,known,m,cap}=current;
      if(known.length){
        const start=known.indexOf(dial?.pin||current.clicked(m)?.pin);
        const j=start<0?(dir>0?0:known.length-1):(known.length+start+dir)%known.length;
        s.page=floor(j/cap);
        dial={pin:known[j],at:m,s};
      }
      return {kind:'stay'};
    }
    function blur(){
      if(active){active.drawer=false;active.wheel=0;active.turn=0;}
      dial=hover=current=null;
    }
    function key(code,repeat=false){
      // 在刚点清单还未画出下一帧时，退第一层也要归回地图。此时不沿用上一帧的焦点。
      if(code==='Escape'&&active?.drawer&&(current?.open||!current)){
        active.drawer=false;current=null;dial=null;
        return {kind:'stay'};
      }
      if(!current?.open)return null;
      if(code==='ArrowDown'||code==='ArrowRight')return nudge(1);
      if(code==='ArrowUp'||code==='ArrowLeft')return nudge(-1);
      if(code==='Enter'||code==='NumpadEnter'){
        const b=dial?.pin||current.clicked(current.m)?.pin;
        return b&&!repeat?depart(b):{kind:'stay'};
      }
      if(['KeyM','Tab','KeyP','Escape','KeyQ'].includes(code))blur();
      return null;
    }
    function wheel(delta){
      if(!current?.open||!Number.isFinite(delta)||!delta)return null;
      const now=typeof performance==='object'?performance.now():Date.now();
      const before=current.s.wheel||0;
      if(before&&current.s.turn===Math.sign(delta)&&now-before<115)return {kind:'stay'};
      current.s.wheel=now;current.s.turn=Math.sign(delta);
      return nudge(Math.sign(delta));
    }
    return {observe,path,seen,paint,click,key,wheel,blur};
  }
  // 首访时只指引到近处的路灯。和已走过的路径共用脚底检测和转弯余量。
  function hop(L,q,toward,canStep){
    const start=point(L,q.u,q.v);
    if(start.z==null||abs(q.z-start.z)>1.34)return null;
    const d=hypot(q.u-toward.u,q.v-toward.v);
    if(d>23.71)return null;
    const s={L,hop:q,r2:(d+4.39)**2};
    const goal=point(L,toward.u,toward.v);
    if(goal.z==null||!canStep(L,goal,goal))return null;
    if(trace(s,start,goal,canStep))return [goal];
    return search(s,start,goal,canStep,1,[goal])||search(s,start,goal,canStep,2,[goal]);
  }
  P.DEPTH_MAP={create,blockers,hop,type};
})();
