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
  function trace(s,a,b,canStep,visited=true){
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
  // 山行图绘制。纸色与现有随身图鉴一致，手描等高线、溪流和采集处都对照实际地表。
  const ink='#382e29',dark='#4a4037',umber='#774833',sand='#eddab1',milk='#fff0cc',stamp='#9b412c';
  const palette={
    meadow:{base:[176,174,117],high:[198,194,128],dark:[122,143,83],edge:'#62723c',dot:'#4a5428'},
    fen:{base:[148,177,157],high:[175,193,154],dark:[94,143,137],edge:'#416d58',dot:'#275942'},
    hearth:{base:[199,147,91],high:[224,180,137],dark:[153,104,78],edge:'#82442c',dot:'#763625'},
    vortex:{base:[152,159,166],high:[191,185,163],dark:[100,109,129],edge:'#455166',dot:'#334361'},
    canopy:{base:[162,176,123],high:[192,189,125],dark:[95,129,95],edge:'#48634a',dot:'#315840'},
    wind:{base:[205,166,112],high:[217,187,139],dark:[154,116,87],edge:'#82523c',dot:'#6d422e'},
    spill:{base:[170,168,135],high:[205,181,131],dark:[121,128,107],edge:'#5d5a43',dot:'#454935'},
    grotto:{base:[143,166,157],high:[170,184,161],dark:[100,130,130],edge:'#315c61',dot:'#264e5b'}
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
  function pen(g,t,x,y,size,c=ink,w=1200,align='left',halo=false){
    g.font='400 '+size+'px "'+(size>=16?'Desktopia Brush':'Desktopia Ledger')+'","Microsoft YaHei",sans-serif';
    g.textBaseline='middle';g.textAlign=align;
    if(halo){g.lineWidth=3;g.strokeStyle='#f1dfb7';g.strokeText(t,x,y,max(1,w));}
    g.fillStyle=c;g.fillText(t,x,y,max(1,w));
  }
  let skin;
  function paper(g,x,y,w,h){
    if(!skin&&P.VELLUM&&typeof Image!=='undefined'){
      skin=new Image();skin.decoding='async';skin.src=P.VELLUM;
    }
    const k=w>=530?1:.647;
    g.save();g.shadowColor='#1615219c';g.shadowOffsetY=7;g.shadowBlur=21;
    rect(g,x,y,w,h,3,sand,'#6b4534',1.5);
    g.shadowColor='transparent';g.shadowBlur=0;
    if(skin?.complete&&(skin.naturalWidth||skin.width))g.drawImage(skin,x,y,w,h);
    for(const sign of [1,-1]){
      g.save();g.translate(sign>0?x:x+w,y);g.scale(sign*k,1);
      const silk=g.createLinearGradient(-4,0,13,0);
      for(const [stop,color] of [[0,'#704936'],[.14,'#ab7c4f'],[.373,'#fff1c8'],[.552,'#f1d595'],[.806,'#865b399a'],[1,'#6a443300']])silk.addColorStop(stop,color);
      g.fillStyle=silk;g.fillRect(-3,0,16,h);
      for(const j of [1,h-1]){
        g.beginPath();g.ellipse(1,j,4.57,2.31,.142,0,tau);g.fillStyle='#835831';g.fill();
      }
      g.setLineDash([4.43,4.12]);stroke(g,[[13,8],[12,h*.63],[13,h-8]],'#8f644672',.78);g.restore();
    }
    g.restore();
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
  function motif(g,L,x,y,r,c){
    g.save();g.translate(x,y);g.scale(r,r);
    if(L.id==='meadow'||L.id==='fen'){
      const rush=L.id==='fen';
      for(let j=-1;j<=1;j++){
        const p=j*.529,x=p*.31,y=abs(p)*.373-.691;
        stroke(g,[[x,.482],[x+.162,y*.13],[p,y]],c,.091);
        if(rush){
          stroke(g,[[p+.097,y+.073],[p-.026,y-.117]],c,.183);
        }else stroke(g,[[p-.115,y+.132],[p-.215,y-.02],[p-.089,y-.13],[p+.083,y-.077],[p+.206,y+.093],[p+.041,y+.155]],c,.078);
      }
      stroke(g,[[-.74,.752],[-.17,.61],[.13,.678],[.68,.513]],c,.075);
    }else if(L.id==='hearth'){
      stroke(g,[[-.822,.549],[-.701,-.047],[-.283,-.618],[-.286,-.862],[.127,-.879],[.139,-.584],[.667,-.183],[.843,.471],[-.822,.549]],c,.112);
      stroke(g,[[-.338,.465],[-.311,.021],[.006,-.139],[.324,-.011],[.341,.492]],c,.102);
      stroke(g,[[-.558,-.198],[.031,-.338],[.592,-.208]],c,.082);
    }else if(L.id==='vortex'){
      const p=[];
      for(let j=0;j<30;j++){
        const a=-.85+j*.371,r=.991-j*.0297;
        p.push([r*cos(a),.76*r*sin(a)]);
      }
      stroke(g,p,c,.139);
    }else if(L.id==='canopy'){
      stroke(g,[[0,-.97],[-.36,-.27],[-.17,-.25],[-.618,.382],[.019,.207],[.621,.357],[.14,-.238],[.376,-.288],[0,-.97]],c,.105);
      stroke(g,[[.03,-.31],[0,.643]],c,.112);
    }else if(L.id==='wind'){
      stroke(g,[[-.92,.456],[-.238,-.551],[.062,-.05],[.252,-.279],[.806,.446]],c,.113);
      stroke(g,[[-.536,.327],[-.179,-.194],[.089,.36]],c,.081);
    }else if(L.id==='spill'){
      for(let i=0;i<3;i++)stroke(g,[[-.57,-.43+i*.393],[-.057,-.59+i*.393],[.52,-.441+i*.393]],c,.083);
    }else{
      stroke(g,[[-.53,.574],[-.362,-.338],[.02,-.814],[.438,-.4],[.634,.523],[-.53,.574]],c,.113);
      stroke(g,[[-.35,-.338],[.086,-.165],[.438,-.4]],c,.093);
      stroke(g,[[.086,-.165],[.171,.532]],c,.086);
    }
    g.restore();
  }
  const factor=6;
  function terrain(L){
    const {nx,ny,step,raw,seed}=L,Q=palette[L.id],s=factor;
    const c=layer(nx*s,ny*s),g=c.getContext('2d'),mask=layer(nx,ny),ink=mask.getContext('2d');
    const patch=ink.createImageData(nx,ny),colors=patch.data;
    const wet=new Float32Array(nx*ny);
    const u=i=>i*step+L.xmin,v=j=>j*step+L.ymin;
    for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
      const k=j*nx+i,e=raw.rim[k];
      wet[k]=-1;if(e<-1.38)continue;
      const z=raw.elev[k],level=e>0?L.water(u(i),v(j)):null,water=level!=null;
      if(water)wet[k]=clamp(level-z,.02,.75);
      else if(e>0)for(const q of L.sheets){
        if(abs(u(i)-q.x)<q.rx*1.6&&abs(v(j)-q.y)<q.ry*1.6)wet[k]=max(wet[k],clamp(q.z-z,-1,-.027));
      }
      const shadow=clamp(.57+(raw.elev[k-1]-raw.elev[k+1])*.109+(raw.elev[k-nx]-raw.elev[k+nx])*.083,0,1);
      const shade=clamp(.557+.348*sin(z*.087+seed)+.137*cos((i+j)*.536),0,1);
      const band=(rnd(k,seed)-.5)*22;
      for(let t=0;t<3;t++){
        const h=mix(Q.base[t],Q.high[t],shade);
        colors[k*4+t]=water?[93,153,159][t]+band:mix(Q.dark[t],h,shadow*.8+.17*clamp(e*.28,0,1))+band;
      }
      colors[k*4+3]=e<0?69:e<.52?188:225;
    }
    ink.putImageData(patch,0,0);
    g.imageSmoothingEnabled=true;g.drawImage(mask,-s*.5,-s*.5,nx*s,ny*s);
    g.scale(s,s);g.lineJoin=g.lineCap='round';
    contours(g,L,raw.elev,6.438,'#54422f40',.132);
    contours(g,L,raw.rim,0,Q.edge,.273);
    contours(g,L,wet,0,'#e4edd6',.248);
    for(let j=1;j<ny;j++)for(let i=1;i<nx;i++){
      const k=j*nx+i;
      if(raw.rim[k]<.52)continue;
      const n=rnd(i*17+j,seed);
      if(wet[k]>0&&n>.6)stroke(g,[[i-.466,j],[i+.443,j-.083]],'#eef4c873',.102);
      else if(raw.rim[k]<2.01&&n>.35){
        const dx=(raw.rim[k-1]-raw.rim[k+1])*.314,dy=(raw.rim[k-nx]-raw.rim[k+nx])*.314;
        stroke(g,[[i,j],[i+dx,j+dy]],Q.edge+'94',.125);
      }else if(n>.956&&raw.track[k]>3&&wet[k]<0)motif(g,L,i,j,.665+n*.454,Q.edge+'c3');
    }
    // 轻色虚线仅在已显露的范围内透出，远处看不出下一处地名或地形轮廓。
    for(const [j,points] of L.paths.entries()){
      const p=points.map(([u,v])=>[(u-L.xmin)/step,(v-L.ymin)/step]);
      stroke(g,p,'#fff0c29a',j?.524:.835);
      g.setLineDash([.773,.654]);stroke(g,p,'#67553eb5',.142);g.setLineDash([]);
    }
    return c;
  }
  function drawing(s){
    const {L,cells}=s,k=factor;
    let map=s.map;
    if(!map){
      const base=terrain(L),page=layer(base.width,base.height);
      const raw=base.getContext('2d').getImageData(0,0,base.width,base.height).data;
      const copy=page.getContext('2d').createImageData(page.width,page.height);
      s.map=map={raw,page,copy,states:new Uint8Array(cells.length)};
      s.dirty.length=0;for(let j=0;j<cells.length;j++)if(cells[j])s.dirty.push(j);
    }
    if(!s.dirty.length)return map.page;
    const b=map.page.getContext('2d'),w=map.page.width,h=map.page.height;
    const bits=map.copy.data,source=map.raw;
    let left=w,top=h,right=0,bottom=0;
    // 只改动新揭开的纸面，按批次写入。不要为数千个已知格逐次剪裁整张山图。
    for(const n of s.dirty){
      if(cells[n]===map.states[n])continue;
      const a=n%L.nx*k,c=floor(n/L.nx)*k,d=floor(k*1.477);
      left=min(left,a-d);top=min(top,c-d);right=max(right,a+d+1);bottom=max(bottom,c+d+1);
      if(!map.states[n]){
        const r=k*(.862+.24*rnd(n,87));
        for(let y=max(0,c-d);y<=min(h-1,c+d);y++)for(let x=max(0,a-d);x<=min(w-1,a+d);x++){
          const at=(x+y*w)*4,t=((x-a)*(x-a)+(y-c)*(y-c))/(r*r);
          if(t>1.987)continue;
          const alpha=t>1.208?24:source[at+3]*clamp(2.613-t*2,.12,1);
          if(bits[at+3]>=alpha)continue;
          const feather=t>1.208;
          bits[at]=feather?108:source[at];bits[at+1]=feather?90:source[at+1];
          bits[at+2]=feather?67:source[at+2];bits[at+3]=alpha;
        }
      }
      map.states[n]=cells[n];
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
      b.fillStyle='#974e28';b.fill();b.strokeStyle='#fff0cb';b.lineWidth=.73;b.stroke();b.restore();
    }
    s.dirty.length=0;
    return map.page;
  }
  function sheet(g,x,y,w,h,s,o,full){
    const {L}=s,b=s.box,{q,yaw=0}=o;
    const step=L.step,d=full?3.134:1.97;
    const chosen=full&&b.left<=b.right;
    // 随行小圆图固定量尺；整幅图只用揭开的山脊求纸面范围，逐步展开。
    const dx=chosen?max(25,(b.right-b.left+2*d)*step):33;
    const dy=chosen?max(25,(b.bottom-b.top+2*d)*step):33;
    const scale=full?min(w/dx,h/dy):w/35.5;
    const u=chosen?L.xmin+(b.left+b.right)*step*.5:q.u;
    const v=chosen?L.ymin+(b.top+b.bottom)*step*.5:q.v;
    const X=a=>x+w*.5+(a-u)*scale,Y=a=>y+h*.5+(a-v)*scale;
    g.save();g.beginPath();
    if(full)g.roundRect(x,y,w,h,7);else g.arc(x+w/2,y+h/2,w/2,0,tau);
    g.clip();
    g.fillStyle=full?'#fbefc936':'#ddcfab';g.fillRect(x,y,w,h);
    if(full){
      const gap=clamp(w/6,51,88);
      g.setLineDash([1.3,5.2]);
      for(let i=x+w*.5%gap;i<x+w;i+=gap)stroke(g,[[i,y],[i,y+h]],'#61493146',.68);
      for(let j=y+h*.5%gap;j<y+h;j+=gap)stroke(g,[[x,j],[x+w,j]],'#61493146',.68);
      g.setLineDash([]);
    }
    const art=drawing(s);
    g.drawImage(art,X(L.xmin),Y(L.ymin),L.nx*scale*step,L.ny*scale*step);
    if(full&&scale*step>8.83){
      // 刚出站时只有一小片纸面，放大同一张远景图会有像素块。沿真实走过的格补画近笔。
      const unit=scale*step,style=palette[L.id],lines=[],dots=[];
      for(let j=b.top;j<=b.bottom;j++)for(let i=b.left;i<=b.right;i++){
        const t=j*L.nx+i,cell=s.cells[t];
        if(!cell)continue;
        const a=X(L.xmin+i*step),c=Y(L.ymin+j*step);
        if(cell===3)dots.push([a,c,t]);
        const rg=L.raw.rim[t],track=L.raw.track[t],r=rnd(i*17+j,L.seed);
        if(rg>.52&&rg<2.01&&r>.35){
          const dx=(L.raw.rim[t-1]-L.raw.rim[t+1])*.314,dy=(L.raw.rim[t-L.nx]-L.raw.rim[t+L.nx])*.314;
          stroke(g,[[a,c],[a+dx*unit,c+dy*unit]],style.edge+'a3',1.12);
          if(unit>15)stroke(g,[[a+dy*1.32,c-dx*1.3],[a+dx*unit*.78+dy*2.5,c+dy*unit*.78-dx*2.5]],style.edge+'83',.675);
        }
        if(rg<=1.99||track<=2.74)continue;
        const water=L.water(L.xmin+i*step,L.ymin+j*step);
        if(water!=null){
          if(r>.54)stroke(g,[[a-unit*.366,c],[a+unit*.003,c-.813],[a+unit*.322,c-.206]],'#fff3cebb',1.57);
        }else if(r>.956&&track>3){
          motif(g,L,a,c,(.665+r*.454)*unit,style.edge+'df');
        }else if(unit>11&&r>.755){
          const d=unit*(.131+.081*r);
          stroke(g,[[a-.712*d,c],[a,c+.076*d],[a+d,c-.227*d]],style.edge+'7d',.832);
          stroke(g,[[a,c],[a+d*.281,c-.678*d]],style.edge+'87',.721);
        }
      }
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
        stroke(g,pts,'#f8e9bfc4',unit*(branch?.439:.726));
        g.setLineDash([unit*.751,unit*.672]);stroke(g,pts,'#694e3fbe',clamp(unit*.066,1,2.137));g.setLineDash([]);
      }
      for(const [a,c,t] of dots){
        g.beginPath();g.ellipse(a,c,.201*unit,.137*unit,.417+.418*rnd(t,51),0,tau);
        g.fillStyle='#92482f';g.fill();g.strokeStyle='#ffeabf';g.lineWidth=1;g.stroke();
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
            stroke(g,[[-.53*len,0],[.834*len,-.267]],'#624738ab',1.1);
            stroke(g,[[.426*len,-.356*len],[.931*len,-.03],[.413*len,.319*len]],'#634939c7',1.16);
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
  const pinColor=(p,L)=>p.i===0?stamp:p.kind==='work'?'#734f37':palette[L.id].dot;
  const pilot=(g,v,o)=>P.ATLAS.pilot(g,v,{q:o.q,yaw:o.yaw||0});
  function traceWalk(g,v,q,route,s){
    if(!route)return;
    const next=Array.isArray(route)?route:route.pts?.slice(route.i||0);
    if(!next?.length)return;
    const pts=[[v.X(q.u),v.Y(q.v)]];
    let prev=q;
    walk:for(const p of next){
      if(!Number.isFinite(p.u)||!Number.isFinite(p.v))return;
      const n=ceil(hypot(p.u-prev.u,p.v-prev.v)/(.41*s.L.step));
      for(let t=1;t<=n;t++)if(markAt(s,mix(prev.u,p.u,t/n),mix(prev.v,p.v,t/n))<2)break walk;
      pts.push([v.X(p.u),v.Y(p.v)]);prev=p;
    }
    if(pts.length<2)return;
    g.save();
    g.beginPath();
    if(v.full)g.rect(v.x,v.y,v.w,v.h);else g.arc(v.x+v.w*.5,v.y+v.w*.5,v.w*.5,0,tau);
    g.clip();
    stroke(g,pts,'#fff2cdd9',v.full?5.2:3.4);
    stroke(g,pts,'#ae462e',v.full?2.621:1.95);g.restore();
  }
  function marker(g,L,p,x,y,r,hot){
    const col=pinColor(p,L);
    if(hot)disc(g,x,y,r+4,'#faf2d9ad',stamp,1.05);
    disc(g,x+.36,y+1.33,r+.63,'#4c34208f');
    disc(g,x,y,r,col,milk,1.143);
    P.ATLAS.mark(g,pinType(p,L),x,y,r*1.51,milk,1.83);
  }
  function legend(g,v,s){
    const {x,y,w,h}=v;
    if(w<213||h<128)return;
    const d=[.5,1,2,5,10,20,50].filter(a=>a*v.s/P.DEPTH_LAND.scale<min(92,w*.26)).at(-1);
    if(d!=null){
      const f=d*v.s/P.DEPTH_LAND.scale,b=y+h-14,a=x+12;
      rect(g,a-5,b-12,f+43,19,4,'#f2e2c0cf');
      stroke(g,[[a,b-5],[a,b],[a+f,b],[a+f,b-5]],ink,1.08);
      stroke(g,[[a+f*.5,b-3.1],[a+f*.5,b]],ink,1.08);
      pen(g,d+' 米',a+f+5,b-2,11,ink,34);
    }
    if(w>=305&&h>=167){
      const x0=x+w-25,y0=y+28;
      disc(g,x0,y0,13,'#f4e4c6ad','#94644199',.87);
      for(let i=0;i<4;i++){
        g.save();g.translate(x0,y0);g.rotate(PI*.5*i);
        stroke(g,[[0,-11],[3.2,-1],[0,0],[-3.2,-1]],i?ink:stamp,.446,i?'#8e714b':stamp);
        g.restore();
      }
      pen(g,'北',x0,y0-18,11,stamp,24,'center');
    }
    if(w>356&&h>223){
      const c=palette[s.L.id].edge;
      const X=x+w-133,Y=y+h-13;
      rect(g,X-7,Y-10,135,19,4,'#f2e2c0d7');
      for(let i=0;i<4;i++)disc(g,X+i*5,Y,1.386,'#974e28');
      pen(g,'足迹',X+22,Y,11,dark,30);
      g.setLineDash([3.6,2.89]);stroke(g,[[X+60,Y],[X+79,Y]],c,1.6);g.setLineDash([]);
      pen(g,'未走小径',X+84,Y,11,dark,46);
    }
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
        active=s;current=hover=null;
      }
      return s;
    }
    function observe(L,q){
      if(!L?.pins||!record(activeSheet(L),q,canStep))return false;
      onChange?.();return true;
    }
    const path=(L,q,pin)=>plan(use(L),q,pin,canStep);
    const seen=(L,pin)=>{const s=use(L);return L.pins.some(p=>p.id===(pin?.id??pin)&&s.known(p));};
    let current=null,hover=null;
    function paint(g,x,y,w,h,o){
      const {L,q,open,mouse}=o;
      current=null;
      if(!L?.pins||!q||!Number.isFinite(q.u)||!Number.isFinite(q.v)||!Number.isFinite(q.z))return;
      const s=activeSheet(L),A=P.ATLAS,col=palette[L.id],known=L.pins.filter(s.known);
      const tier=L.tier,number='〇一二三四五六七'[tier]||'';
      const letter=L.id==='spill'?'过隙':number?'第'+number+'层':'山行图';
      const m=mouse&&{x:mouse.x??mouse.mx??mouse[0],y:mouse.y??mouse.my??mouse[1]};
      const add=(kind,x,y,w,h,pin,role)=>{const b={kind,x,y,w,h,pin,role};current.hits.push(b);return b;};
      const hot=b=>inside(m,b);
      const clicked=pt=>{
        let nearest=null,d=1e8;
        for(const b of current.hits){
          if(!inside(pt,b))continue;
          if(b.role!=='point')return b;
          const dx=pt.x-b.x-b.w*.5,dy=pt.y-b.y-b.h*.5,r=dx*dx+dy*dy;
          if(r<d){d=r;nearest=b;}
        }
        return nearest;
      };
      current={s,q:{...q},hits:[],open:!!open,clicked};
      if(!open){
        if(o.hideMini)return;
        const d=A.miniSize(w,h);if(!d)return;
        const a=x+(d<89?7:13),b=y+(d<89?9:18);
        g.save();g.lineJoin=g.lineCap='round';
        const v=sheet(g,a,b,d,d,s,o,false);
        traceWalk(g,v,q,o.route,s);
        for(const p of known){
          const u=v.X(p.u),r=v.Y(p.v),dist=hypot(u-a-d/2,r-b-d/2);
          if(dist<d/2-8&&dist>9)disc(g,u,r,d<86?2.35:3.13,pinColor(p,L),milk,1);
        }
        pilot(g,v,o);A.border(g,v);
        const bottom=d<100?d:A.badge(g,a,b,d,max(0,round(-q.z*P.DEPTH_LAND.drop))+' 米 · '+L.name,'M',false);
        g.restore();add('open',a,b,d,bottom);
        return {box:[a,b,d,bottom]};
      }
      const W=max(0,w),H=max(0,h-(P.ui?.mapNoticeInset?.(x,y,w,h)||0));
      const margin=W<412||H<300?5:W<760?11:19;
      const bw=min(W-2*margin,1192),bh=min(H-2*margin,813);
      if(bw<143||bh<105)return;
      const bx=round(x+(W-bw)*.5),by=round(y+(H-bh)*.5);
      const tiny=bh<320||bw<384,slim=bw<600||bh<412,split=bw>=667&&bh>=395;
      const pad=tiny?10:slim?15:23;
      const left=bx+pad,right=bx+bw-pad,head=tiny?34:slim?53:68;
      const tip=bh<219?0:tiny?22:slim?27:39,top=by+head,bodyH=bh-head-tip-(tip?0:7);
      const row=tiny?30:slim?35:43;
      const side=split?clamp(bw*.244,188,277):0,spacer=split?18:0;
      const fieldW=right-left-side-spacer,fieldH=bodyH-(split?0:row+7);
      const headerText=depth(q),radius=tiny?10:slim?14:18,cy=by+head*.48;
      g.save();g.lineCap=g.lineJoin='round';
      g.fillStyle='#201b2396';g.fillRect(x,y,w,h);paper(g,bx,by,bw,bh);
      const sx=left+radius+1,tx=sx+radius+(tiny?6:11);
      disc(g,sx,cy,radius,col.dot,'#624832',.7);motif(g,L,sx,cy,radius*.689,milk);
      const close=add('close',right-(tiny?24:32),cy-(tiny?12:16),tiny?24:32,tiny?24:32);
      const ex=close.x+close.w*.5;
      disc(g,ex,cy,close.w*.46,hot(close)?stamp:'#52261916',hot(close)?stamp:umber,1);
      A.mark(g,'close',ex,cy,tiny?16:21,hot(close)?milk:ink,1.88);
      const drW=min(tiny?66:slim?91:117,(close.x-tx)*.464);
      const titleW=min(L.name.length*(tiny?18:slim?23:30)+(tiny?13:22),max(27,close.x-tx-drW-4));
      pen(g,L.name,tx,cy,tiny?18:slim?23:30,ink,titleW-5);
      pen(g,(tiny?'':'崖下 ')+headerText,tx+titleW,cy+1,tiny?12:slim?14:17,col.dot,drW);
      const space=close.x-tx-titleW-drW-16;
      if(space>44)pen(g,letter,close.x-11,cy+1,tiny?13:18,umber,min(tiny?46:65,space),'right');
      if(space>223){
        // 到过的地层留下小印。未探索者没有空格和编号，也不提前透露总层数。
        const chart=P.DEPTH_LAND.defs.filter(d=>d.tier&&d.id!=='spill'&&(d.id===L.id||
          (own(book,d.id)&&book[d.id]?.version===1&&book[d.id].pins>0&&Object.keys(book[d.id].tiles||{}).length&&
            typeof book[d.id].land==='string'&&book[d.id].land.startsWith(region(d)+':')))).sort((a,b)=>a.tier-b.tier);
        const size=min(33,(space-86)/max(chart.length,1));
        let prev;
        for(let j=0;j<chart.length;j++){
          const d=chart[j],a=close.x-90-(chart.length-j-.5)*size,b=cy-4.7+(d.tier-1)*1.46;
          if(prev)stroke(g,[prev,[a,b]],'#85594394',1.22);
          prev=[a,b];
        }
        for(let j=0;j<chart.length;j++){
          const d=chart[j],a=close.x-90-(chart.length-j-.5)*size,b=cy-4.7+(d.tier-1)*1.46;
          const on=d.id===L.id,r=min(12,size*.438);
          disc(g,a,b,r,on?col.dot:'#f0dcaf',palette[d.id].edge,on?1.36:.91);
          motif(g,d,a,b,r*.67,on?milk:palette[d.id].edge);
        }
      }
      const v=sheet(g,left,top,fieldW,fieldH,s,o,true);
      rect(g,left,top,fieldW,fieldH,7,null,'#785840aa',1.17);
      const capacity=split?max(1,floor((bodyH-72)/row)):max(1,floor((fieldW-57)/(tiny?106:137)));
      const sticky=capacity>1&&known[0]?.i===0&&known.length>capacity?1:0;
      const pages=max(1,ceil((known.length-sticky)/(capacity-sticky)));
      current.pages=pages;s.page=clamp(s.page||0,0,pages-1);
      const ahead=sticky+s.page*(capacity-sticky);
      const list=[...known.slice(0,sticky),...known.slice(ahead,ahead+capacity-sticky)];
      const rx=left+fieldW+spacer,bottom=top+bodyH;
      if(split){
        pen(g,'沿途记下',rx+4,top+16,19,umber,104);
        pen(g,known.length+' 处',right-4,top+17,13,dark,side-109,'right');
        stroke(g,[[rx,top+33],[right,top+31.77]],'#825739a6',1);
      }
      if(pages>1){
        for(const dir of [-1,1]){
          const cx=split?rx+side*.5+dir*min(57,side*.32):dir<0?left+11:right-11;
          const cy=bottom-(split?14.7:row*.5);
          const b=add(dir<0?'prev':'next',cx-12,cy-13,24,26);
          rect(g,b.x,b.y,b.w,b.h,6,hot(b)?'#b87745':'#9e654321','#8251438b');
          A.mark(g,dir<0?'left':'right',cx,cy,17,hot(b)?milk:ink);
        }
        if(split)pen(g,(s.page+1)+' / '+pages,rx+side*.5,bottom-14,13,ink,64,'center');
      }
      const available=split?side:(fieldW-(pages>1?56:0))/max(1,list.length);
      const boxes=list.map((p,i)=>{
        const x=split?rx:left+(pages>1?28:0)+available*i;
        const y=split?top+38+i*row:bottom-row;
        return add('go',x,y,available,row,p,'entry');
      });
      const radiusP=clamp(min(fieldW,fieldH)*.028,5.43,11.55),pins=[];
      for(const p of known){
        const cx=v.X(p.u),cy=v.Y(p.v),r=radiusP+3.46;
        const b=add('go',cx-r,cy-r,2*r,2*r,p,'point');pins.push({p,cx,cy,b});
      }
      const selected=clicked(m)?.pin;
      let plan;
      if(selected){
        const key=L.id+'_'+selected.i+'_'+s.version+'_'+q.u+'_'+q.v;
        if(hover?.key!==key)hover={key,pts:path(L,q,selected)};
        plan=hover.pts;
      }
      const via=plan?.reduce((sum,b,i)=>sum+distance(b,i?plan[i-1]:q),0);
      traceWalk(g,v,q,plan||o.route,s);
      const used=[{x:v.X(q.u)-15,y:v.Y(q.v)-15,w:30,h:30}];
      legend(g,v,s);
      for(const {p,cx,cy} of pins){
        const on=p===selected;
        marker(g,L,p,cx,cy,radiusP,on);
        const size=tiny?11:slim?12:14;
        const tw=p.name.length*size+12,th=size+8;
        const occupied=(x,y)=>used.some(r=>x+tw>r.x-3&&x<r.x+r.w+3&&y+th>r.y-3&&y<r.y+r.h+3)||
          pins.some(z=>z.p!==p&&abs(z.cx-x-tw*.5)<tw*.5+radiusP+1&&abs(z.cy-y-th*.5)<th*.5+radiusP+1);
        for(const [dx,dy] of [[radiusP+4,-th*.5],[-radiusP-4-tw,-th*.5],[-tw*.5,radiusP+3],[-tw*.5,-th-radiusP-3]]){
          const u=cx+dx,z=cy+dy;
          if(u<left+3||u+tw>left+fieldW-3||z<top+3||z+th>top+fieldH-24||occupied(u,z))continue;
          if(fieldW>=305&&fieldH>=167&&u+tw>left+fieldW-42&&z<top+46)continue;
          used.push(add('go',u,z,tw,th,p,'label'));
          rect(g,u,z,tw,th,4,on?stamp:'#f5e4bbda',on?milk:'#75532c72',.79);
          pen(g,p.name,u+tw*.5,z+th*.5+.37,size,on?milk:ink,tw-6,'center');break;
        }
      }
      pilot(g,v,o);
      for(const b of boxes){
        const {x,y,w,h,pin:p}=b,cy=y+h*.5,on=p===selected,first=p.i===0;
        if(on)rect(g,x,y+2,w,h-4,5,'#9853322d','#8f523661');
        else if(split)stroke(g,[[x+2,y+h-.67],[x+w-1,y+h-1.26]],'#83512f4e',.68);
        const r=tiny?8:slim?9:10.5;
        marker(g,L,p,x+r+4,cy,r,on);
        const tx=x+2*r+12,label=first&&w>145?'回程 · '+p.name:p.name;
        pen(g,label,tx,cy,tiny?13:slim?14:16,first?stamp:ink,w-tx+x-(split?55:6));
        if(split)pen(g,meters(distance(p,q)),x+w-3,cy,12,dark,49,'right');
      }
      if(tip){
        const work=selected&&P.DEPTH_CRAFT?.map(L,selected);
        const note=selected?(!plan?'还没走出一条连通的路':work&&(!tiny||via<.59)?
          work+(tiny||via<.59?'':' · '+meters(via)):via<.59?'就在脚边':selected.name+' · 沿足迹走 '+meters(via)):
          known.length<=1?(L.id==='hearth'?'循着地热泉的烟气，穿过窑街':L.word):tiny?'点地名可循足迹折返':'点已到过的地名，沿走过的道路前往';
        pen(g,note,left+1,bottom+tip*.47,tiny?11:slim?13:14,dark,fieldW);
        if(split)pen(g,'M 收起',right-2,bottom+tip*.47,13,umber,side,'right');
      }
      g.restore();
      return {box:[bx,by,bw,bh],links:current.hits,preview:plan,selected,pages};
    }
    function click(x,y){
      const b=current?.clicked({x,y});
      if(!b)return current?.open?{kind:'stay'}:null;
      if(b.kind==='close'||b.kind==='open')return {kind:b.kind};
      const {s,q,pages}=current;
      if(b.kind==='prev'||b.kind==='next'){
        s.page=(s.page+(b.kind==='prev'?-1:1)+pages)%pages;
        current=null;
        return {kind:'stay'};
      }
      if(b.kind!=='go')return null;
      const pts=path(s.L,q,b.pin);
      return pts?.length?{kind:'go',pin:b.pin,pts}:{kind:'stay'};
    }
    return {observe,path,seen,paint,click};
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
  P.DEPTH_MAP={create,blockers,hop};
})();
