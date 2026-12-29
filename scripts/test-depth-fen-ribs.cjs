// node scripts/test-depth-fen-ribs.cjs <证据目录>
// 水面边缘、叶脉和卷叶不是三个图片。直接比叶片三角形、法线和投影，找破口和穿出叶缘的筋。
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const out=process.argv[2],w={PP:{},addEventListener(){}},P=w.PP,K=2.83/1.155;
assert(out,'请传入证据目录');fs.mkdirSync(out,{recursive:true});
const context=vm.createContext({window:w,console,performance,Math}),{min,max,hypot,abs}=Math;
const bowls=P.testBowls=[],shelves=P.testShelves=[],fans=P.testFans=[],scrolls=P.testScroll=[],arcs=P.testBrow=[],reeds=P.testReed=[];
for(const k of ['isle3d','fort_city','botany','depthLand','depthRelief','depthFen']){
  let src=fs.readFileSync(path.join(__dirname,'../renderer/js/'+k+'.js'),'utf8');
  P.testLip??=[];
  if(k==='depthRelief')src=src.replace('const left=band(a.p,A,','const start=m.p.length/9; $&')
    .replace('if(left.length===2)join(left[0],right.at(-1),left[1]);','$& P.testLip.push({start,end:m.p.length/9,low:[a.p,b.p],high:[A,B]});');
  if(k==='depthFen'){
    // 只添一组索引标签，传给构建器的地表、工具、锚点均用游戏原值。
    src=src.replace('function bowl(m,p,r,a,seed,n,live=true){',
      '$&const inspect={n,r,p,seed,start:m.w.length/3,skin:[]};P.testBowls.push(inspect);')
      .replace('const tri=(i,j,k,l,s,t)=>{','$&inspect.skin.push(m.w.length/3);')
      .replace('const wet=p[2]-.019*h;','$&inspect.stop=m.w.length/3;inspect.wet=wet;')
        .replace('const tip=ring[wide?3:4][0];', 'inspect.fluid=m.w.length/3; $&inspect.tip=tip;')
      .replace('const sheath=k>6,fan=k===7', 'const begin=m.w.length/3; $&')
      .replace('return q[1];', 'if(sheath)P.testFans.push({p,a,w,h,seed,k,fan,old,begin,end:m.w.length/3}); $&')
      .replace('P.BOTANY.twig(m,path,r*(spread?', 'const twigStart=m.w.length/3; $&')
      .replace('r*(spread?.024:.011),col,M.bark,5);','$& const skinStart=m.w.length/3;')
      .replace('return {base,gap,top};', 'P.testScroll.push({seed:k,begin:twigStart,skin:skinStart,end:m.w.length/3,spread,host:P.testBowls.at(-1)});$&')
      .replace('roots.push(root);wet.tips+=rank;', 'P.testBrow.push({p,q,root,save,end:m.w.length,rank});$&')
      .replace('for(let i=2;i<blade.length;i+=2){','P.testReed.push({fall:fallen,start:m.w.length/3,count:2*n});$&')
      .replace('used.push([...center,w]);',
         'P.testShelves.push({i,center,start,end:m.w.length,p,under,top,toes,crown,seats,roots,garden,drape,fig});$&');
  }
  vm.runInContext(src,context,{filename:k+'.js'});
}
const G=P.g3,L=P.DEPTH_LAND.level('fen'),m=new G.Mesh();
const rock=new G.Mesh();
P.DEPTH_ART.build(rock,L);P.DEPTH_FEN.build(m,L);
assert(bowls.length>=29&&bowls.length===L.fenData.leaves.length);
// 真叶能卷边，但膜面不能穿过自身。对三条棱做半射线三角形相交，忽略邻面公边和端点。
function crosses(f,g){
  const u=g[1].map((x,i)=>x-g[0][i]),v=g[2].map((x,i)=>x-g[0][i]);
  const [a,b,c]=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
  const len=hypot(a,b,c),dot=x=>a*(x[0]-g[0][0])+b*(x[1]-g[0][1])+c*(x[2]-g[0][2]);
  if(len<1e-10)return null;
  const mass=f.map(dot);
  for(let i=0;i<3;i++){
    const j=(i+1)%3,d=mass[i],s=mass[j];
    if(d*s>=0||min(abs(d),abs(s))<len*1e-6)continue;
    const q=between(f[i],f[j],d/(d-s)).map((x,k)=>x-g[0][k]);
    const t=(q[1]*v[2]-q[2]*v[1])*a+(q[2]*v[0]-q[0]*v[2])*b+(q[0]*v[1]-q[1]*v[0])*c;
    const w=(u[1]*q[2]-u[2]*q[1])*a+(u[2]*q[0]-u[0]*q[2])*b+(u[0]*q[1]-u[1]*q[0])*c;
    if(min(t,w,len*len-t-w)>1e-7*len*len)return q.map((x,i)=>x+g[0][i]);
  }
  return null;
}
const report={leaves:bowls.length,fans:fans.length,lips:0,bladeFolds:0,bladeSkin:0,geometry:L.fenData.stats,skin:0,folds:0,broadphase:0,manifold:0,ribs:0,water:0,anchors:0,checks:0,
   holes:0,outside:0,dryEdge:0,stemGaps:0,high:0,worstWater:0,worst:0,samples:[]};
const err=(k,b,e)=>{report[k]++;if(!report.samples.some(s=>k===s.k&&b.seed===s.seed&&s.i===e.i)&&report.samples.length<60)report.samples.push({k,seed:b.seed,r:b.r,...e});};
const face=i=>[0,3,6].map(t=>m.p.slice(9*i+t,9*i+t+3));
const key=p=>Array.from(p,x=>Math.round(x*1e6)).join('/');
const between=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t);
function over([a,b,c],[x,y]){
  const A=b[0]-a[0],B=b[1]-a[1],C=c[0]-a[0],D=c[1]-a[1],u=x-a[0],v=y-a[1],det=A*D-B*C;
  if(abs(det)<1e-14)return null;
  const e=(u*D-v*C)/det,f=(A*v-B*u)/det;
  if(e<-1e-6||f<-1e-6||e+f>1.000001)return null;
  return a[2]+e*(b[2]-a[2])+f*(c[2]-a[2]);
}
for(const b of bowls){
  const ids=new Set(b.skin),membrane=b.skin.map(face),edges=new Map();
  report.skin+=ids.size;
  assert(b.fluid-b.stop>=b.n&&b.stop>=b.start+ids.size);
  const pos=membrane.flat().filter(v=>key(v)===key(b.tip));
  assert(pos.length>=4&&b.tip[2]<b.wet-.03,'出水处必须由叶面本身的下唇承载');
  report.lips++;
  function volume(p){
    let low=Infinity,high=-Infinity;
    for(const f of membrane){
      const z=over(f,p);if(z==null)continue;
      low=min(low,z);high=max(high,z);
    }
    return [low,high];
  }
  const spans=membrane.map(f=>[0,1,2].map(i=>[min(...f.map(q=>q[i])),max(...f.map(q=>q[i]))]));
  for(let j=1;j<membrane.length;j++)for(let k=0;k<j;k++){
    const box=spans[j],other=spans[k];
    if(box.some(([u,v],t)=>v<other[t][0]||u>other[t][1]))continue;
    report.broadphase++;
    const g=membrane[j],h=membrane[k];
    const hit=crosses(g,h)||crosses(h,g);
    if(hit)err('folds',b,{i:j,v:k,hit});
  }
  for(const f of membrane)for(let i=0;i<3;i++){
    const h=[key(f[i]),key(f[(i+1)%3])].sort().join('~');
    edges.set(h,(edges.get(h)||0)+1);
  }
  for(const [edge,count]of edges)if(count!==2)err('holes',b,{edge,count});else report.manifold++;
  for(let i=b.start;i<b.stop;i++)if(!ids.has(i)){
    const f=face(i);report.ribs++;
    let on=0;
    for(let j=0;j<3;j++)for(const t of [0,.25,.5,.75]){
      const p=between(f[j],f[(j+1)%3],t),[low,high]=volume(p);
      report.checks++;
      if(!Number.isFinite(low)){err('outside',b,{p,i,t});continue;}
      if(t===0&&min(abs(low-p[2]),abs(high-p[2]))<1e-5)on++;
      if(p[2]>high+1e-5)err('high',b,{p,high,i,t});
      const gap=(low-p[2])/b.r;report.worst=max(report.worst,gap);
    }
    if(!on)err('stemGaps',b,{i,f});else report.anchors+=on;
  }
  for(let i=b.stop;i<b.fluid;i++){
    const f=face(i);report.water++;
    assert(f.every(a=>abs(a[2]-b.wet)<1e-5));
    for(const t of [0,.25,.5,.75]){
      const p=between(f[1],f[2],t),[low,high]=volume(p);
      const dist=abs(high-p[2]);report.worstWater=max(report.worstWater,dist);
      if(dist>1e-5||low>p[2])err('dryEdge',b,{i,j:i-b.stop,n:b.n,t,low,high,p});
    }
  }
}
// 伞底腋芽从侧面卷起。对每片腋芽的实际三角片做穿面检查，排除只在边缘重合的相邻三角片。
assert(fans.length===10*L.fenData.leaves.filter(x=>x.tall).length);
assert(fans.some(x=>x.fan&&x.old)&&fans.some(x=>x.fan&&!x.old));
for(const b of fans){
  const {begin,end}=b; report.bladeSkin+=end-begin;
  assert(end-begin===(b.fan?8:4)*b.k);
  for(let i=begin;i<end;i++)for(let j=begin;j<i;j++){
    const q=face(i),s=face(j),hit=crosses(q,s)||crosses(s,q);
    if(hit)err('bladeFolds',b,{i:i-begin,j:j-begin,hit,fan:b.fan,old:b.old});
  }
}
const buds=report.newLeaves={leaves:scrolls.length,broad:scrolls.filter(b=>b.spread).length,crossed:0,folds:0,faces:0};
for(const b of scrolls){
  const start=b.skin;
  for(let i=b.begin;i<b.end;i++){
    const q=face(i);
    buds.faces++;
    for(let j=start;j<i;j++){
      const h=face(j);
      if(crosses(q,h)||crosses(h,q))buds.folds++;
    }
    const high=max(...q.map(p=>p[2]));
    for(const n of b.host.skin){
      const h=face(n);
      if(h.every(p=>p[2]>high))continue;
      if(crosses(q,h)||crosses(h,q)){
        if(!buds.crossed++)console.log('branch crosses cap',b.seed,i-start,n-b.host.start);
      }
    }
  }
}
// 每处岩台都应由相同岩壁的上下锚点承托。
const R=L.wallRibs,S=L.fenData.stats.mistWall;
const garden=report.garden={figs:[],anchors:0,joins:0,selfCuts:0,shade:0,slope:0,vertices:0,samples:0,head:1e4,track:1e4,hanging:0,visible:0,wet:0};
assert.equal(shelves.length,S.ledges);
function seat(p,a,b){
  const t=(p[2]-a[2])/(b[2]-a[2]),s=between(a,b,t);
  return t>=0&&t<=1&&hypot(...s.map((v,j)=>v-p[j]))<1e-6;
}
for(const [k,b]of shelves.entries()){
  const known=new Set();
  for(let j=0;j<R.row;j+=3)known.add(key(R.points.slice(b.i+j,b.i+j+3)));
  assert([b.p,b.under,b.top].every(v=>known.has(key(v))),'与原壁无公共边');
  assert(seat(b.crown,b.p,b.top)&&seat(b.toes,b.p,b.under),'锚点未落在壁棱');
  const material=new Map(),[x,y,lo,hi,r]=R.caps.slice(R.fenStart+5*k,R.fenStart+5*k+5);
  function sample([u,v,z]){
    const foot=L.raw.sample(L.raw.elev,u,v);
    garden.samples++;if(foot==null)return;
    garden.head=min(garden.head,z-foot);garden.track=min(garden.track,L.clear(u,v));
  }
  for(let j=b.start;j<b.end;j+=3){
    const f=face(j/3);
    if(m.m[j]%32===G.MAT.rock){
      for(const [ix,p] of f.entries())material.set(key(p),3*(j+ix));
      for(let n=b.start;n<j;n+=3){
        if(m.m[n]%32!==G.MAT.rock)continue;
        const prior=face(n/3);
        if(crosses(f,prior)||crosses(prior,f)){
          if(garden.selfCuts++===0)console.log('wall self-cut',b.i,(j-b.start)/3,(n-b.start)/3,JSON.stringify(b.seats));
        }
      }
    }
    for(const p of f){
      garden.vertices++;
      if(!(zIn(p[2])&&hypot(p[0]-x,p[1]-y)<=r+.001))garden.hanging++;
      sample(p);
    }
    function zIn(z){return z>=lo&&z<=hi;}
    sample(between(between(f[0],f[1],.5),f[2],1/3));
    if(process.argv.includes('--dense'))for(let i=0;i<3;i++)for(const t of [.25,.5,.75])
      sample(between(f[i],f[(i+1)%3],t));
  }
  for(const seat of b.seats)for(const j of [seat-6,seat+6]){
    const offset=material.get(key(R.points.slice(j,j+3))),parent=P.DEPTH_ART.cliffTint(R,j);
    if(offset==null||parent==null){garden.hanging++;continue;}
    for(let x=0;x<3;x++){
      garden.shade=max(garden.shade,abs(parent.c[x]-m.c[offset+x]));
      garden.slope=max(garden.slope,abs(parent.n[x]-m.n[offset+x]));
    }
    garden.joins++;
  }
  if(!material.has(key(b.crown))||!material.has(key(b.toes))||!b.roots.every(v=>material.has(key(v))))garden.hanging++;
  if(b.garden)garden.wet++;
  if(b.center[0]>83&&b.center[0]<108&&b.center[1]>99&&b.center[1]<135)garden.visible++;
  if(b.fig){
    assert(b.fig.knot>=6&&material.has(key(b.fig.origin)),'垂根离开母岩');
    if(hypot(b.center[0]-4,b.center[1]-207)<6)garden.turn=b.fig.knot;
    garden.figs.push([b.i,b.fig.knot,(b.end-b.fig.start)/3]);
  }
  garden.anchors+=2;
}
const drip=report.drip={panels:P.testLip.length,faces:0,seams:0,clear:1e5,folds:0},rim=[],wall=new Map();
for(const {start,end,low,high} of P.testLip){
  let cap=[];
  for(let i=start;i<end;i++){
    const tri=[0,3,6].map(j=>rock.p.slice(i*9+j,i*9+j+3));
    for(let k=0;k<3;k++){
      const [x,y,z]=tri[k],base=L.ground(x,y);
      drip.clear=min(drip.clear,z-base);
      const id=[key(tri[k]),key(tri[(k+1)%3])].sort().join('.');
      wall.set(id,1+(wall.get(id)||0));cap.push(id);
    }
    for(const previous of rim)if(crosses(tri,previous)||crosses(previous,tri))drip.folds++;
    rim.push(tri);drip.faces++;
  }
  for (const pair of [low,high])assert(cap.includes(Array.from(pair,key).sort().join('.')),'石唇离开岩缝');
}
for (const v of wall.values()){if(v===1)drip.seams++;assert(v===1||v===2);}

// 两处天窗的侵蚀口各自从实面延伸，逐段验证没有漏边。不能靠总数抵消缺口。
const split=drip.runs=[];
for(const west of [false,true]){
  const group=P.testLip.filter(({low})=>(low[0][0]<L.cleft[0]-19.4)===west);
  const boundary=new Set(),endpoints=new Map();
  for(const {low,high} of group){
    for(const pair of [low,high])boundary.add(Array.from(pair,key).sort().join('.'));
    for(const i of [0,1]){
      const tag=[key(low[i]),key(high[i])].sort().join('.');
      endpoints.set(tag,(endpoints.get(tag)||0)+1);
    }
  }
  const ends=Array.from(endpoints.entries()).filter(([,n])=>n===1).map(([q])=>q);
  for(const q of ends)boundary.add(q);
  assert(group.length>10&&ends.length===2&&boundary.size===2*group.length+2,'同一条井肩被断开');
  for(const edge of boundary)assert.equal(wall.get(edge),1,'天窗外沿三角面缺邻边');
  split.push({west,panels:group.length,seams:boundary.size});
}
assert(drip.panels>20&&drip.clear>23&&!drip.folds&&drip.seams===split.reduce((a,b)=>a+b.seams,0));
const lip=P.DEPTH_ART.mistEdges(R),eyebrow=report.brow={clusters:arcs.length,anchors:0,roots:0,clear:1e5,head:1e5,tears:0,cover:0};
for(const {p,q,root,save,end,rank} of arcs){
  const edge=lip.find(([a,b])=>a===p&&b===q);
  if(!edge){eyebrow.tears++;continue;}
  assert(seat(root,p,q));
  eyebrow.anchors+=2;eyebrow.roots+=rank;
  for(let i=save;i<end;i++){
    const u=m.p[3*i],v=m.p[3*i+1],z=m.p[3*i+2];
    eyebrow.clear=min(eyebrow.clear,L.clear(u,v));
    eyebrow.head=min(eyebrow.head,z-L.ground(u,v));
    eyebrow.cover=max(eyebrow.cover,z-L.roof(u,v));
  }
}
const rushes=report.sedge={cover:0,stale:0,traces:0,err:0,missing:0};
for(const {fall,start,count} of reeds){
  if(fall)rushes.stale++;else rushes.cover++;
  for(let i=0;i<count;i++){
    const q=face(start+i);
    for(let j=0;j<i;j++){
      const f=face(start+j);
      if(crosses(q,f)||crosses(f,q))rushes.err++;
    }
    for(let j=0;j<3;j++){
      const x=(i+start)*3+j;
      if(m.m[x]%32!==G.MAT.leaf||Math.floor(m.w[x]/65536)%4!==3)rushes.missing++;
    }
    rushes.traces++;
  }
}
function crestline(m){
  // 玩家沿 4 层主路经 u69,v182 望向两侧天窗交会的背坡。按八倍亚像素量实际天际边，
  // 任何一个尖锐 V 内既出现天色又突然回到同一高台肩部，都应逐点确认。
  const K=2.83/1.155,cf=2*Math.tan(1.327/2)/518;
  const yaw=2.5269297016676275,pitch=-.153,eye=[69,182,-787.1031056925312];
  const cy=Math.cos(yaw),sy=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch);
  const lo=262,hi=592,ratio=8;
  const peaks=new Float32Array((hi-lo)*ratio).fill(1e5);
  const proj=i=>{
    const x=m.p[i]-eye[0],y=m.p[i+1]-eye[1],z=(m.p[i+2]-eye[2])/K;
    const fore=x*cy+y*sy,right=-x*sy+y*cy,screen=fore*cp+z*sp;
    if(screen<.31)return null;
    return [((432-lo)+right/(screen*cf))*ratio,259-(z*cp-fore*sp)/(screen*cf)];
  };
  const edge=(a,b)=>{
    if(!a||!b||Math.min(a[1],b[1])<40||a[0]===b[0])return;
    if(a[0]>b[0])[a,b]=[b,a];
    const left=Math.max(0,Math.ceil(a[0])),right=Math.min(peaks.length-1,Math.floor(b[0]));
    for(let i=left;i<=right;i++)peaks[i]=Math.min(peaks[i],a[1]+(b[1]-a[1])*(i-a[0])/(b[0]-a[0]));
  };
  for(let i=0;i<m.p.length;i+=9){
    if(m.m[i/3]%32!==28||m.p[i+2]<-791)continue;
    const a=proj(i),b=proj(i+3),c=proj(i+6);
    edge(a,b);edge(b,c);edge(c,a);
  }
  return [[272,376],[382,510],[518,588]].map(([from,to])=>{
    let cut=-1,corner=0,contrast=0,high=1e5,low=-1e5;
    for(let i=(from-lo)*ratio;i<=(to-lo)*ratio;i++){
      const notch=peaks[i]-Math.max(peaks[i-2*ratio],peaks[i+2*ratio]);
      if(notch>cut){cut=notch;corner=i/ratio+lo;}
      contrast=Math.max(contrast,Math.abs(peaks[i]-peaks[i-1]));
      high=Math.min(high,peaks[i]);low=Math.max(low,peaks[i]);
    }
    return {from,to,cut,corner,contrast,high,low};
  });
}
report.crest=crestline(rock);
const gaps=report.crest.every(x=>x.cut<1.5&&x.contrast<1.5&&x.high>71&&x.low<217);
const walls=gaps&&eyebrow.clusters>=4&&eyebrow.head>13.41&&eyebrow.clear>2.44&&eyebrow.cover<.593&&!eyebrow.tears&&
  rushes.cover>2500&&rushes.stale>1300&&!rushes.err&&!rushes.missing&&garden.figs.length>=5&&garden.turn>=6&&garden.figs.length===S.drapes&&garden.head>11.82&&garden.track>2.371&&garden.hanging===0&&garden.selfCuts===0&&garden.shade<.002&&garden.slope<.003&&garden.wet===S.gardens&&
   garden.vertices===3*S.faces&&garden.anchors>=60&&garden.visible>=2;
report.passed=buds.leaves>=8&&!buds.crossed&&!buds.folds&&buds.broad>=3&&walls&&!(report.bladeFolds+report.folds+report.holes+report.outside+report.high+report.dryEdge+report.stemGaps)&&
  report.water>1200&&report.worst<.077&&report.checks>24000;
fs.writeFileSync(path.join(out,'fen-ribs.json'),JSON.stringify(report,null,2));
console.log(JSON.stringify({...report,geometry:report.geometry.core,samples:report.samples.slice(0,1)}));
assert(report.passed,'请检查 fen-ribs.json 里的叶膜和接水线');
