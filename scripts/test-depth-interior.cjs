// node --expose-gc scripts/test-depth-interior.cjs OUT hearth [--dense] [--move]
// 逐片连接实际岩体，垂直扫过上下表面。区分有净空的岩檐、埋在脚下的坡脚、悬空的碎石和实体内部。
// 与渲染三角面独立判断，V.hits/V.canStep 只验算实际角色的通行，不给判定提供几何。
'use strict';
const fs=require('fs'),path=require('path');
const R=require('./inspect-traveler.cjs')(),{P,load}=R;
for(const name of ['fort_city','botany','groundStep','depthEco','depthLand','depthRelief','depthLinks','depthAir',
  'depthUpland','depthBoughs','depthMap','depthCraft','depthCache','depthWind','depthMeadow','depthCanopy',
  'depthFen','depthGrotto','depthHearth','depthVortex','depthWildlife','depthWalk'])load(name);
const D=P.DEPTH_LAND,A=P.DEPTH_ART,C=P.DEPTH_CACHE,V=P.DEPTH_WALK,G=P.g3,K=D.K;
const [out,zone='hearth']=process.argv.slice(2);
const dense=process.argv.includes('--dense'),step=dense?.1321:.2247;
const {floor,min,max,hypot,ceil,abs,round}=Math;
const M=G.MAT,t0=performance.now();
const report={step,dense,key:zone,problems:[],hits:0,steps:0,samples:0,touch:0,under:0,buried:0,full:0,passes:0,open:0};
fs.mkdirSync(out,{recursive:true});
const off=D.defs.findIndex(o=>o.id===zone);
if(off<0)throw Error(zone+' 不在纵谷内');
const L=D.level(off),m=new G.Mesh();
const segments=[],arches=[];
for(const key of ['depthRelief','depthUpland','depthBoughs','depthWind','depthAir','depthGrotto','depthVortex','depthMeadow','depthFen','depthCanopy','depthHearth']){
  const module=P.geometryModules[key];if(!module)continue;
  let src=module.toString();
  if(key==='depthRelief')src=src.replace('surface(m,L);scree(m,L);','surface(m,L);L.dressing=m.p.length/9;scree(m,L);');
  const taps=Array.from(src.matchAll(/^  function (\w+)\(m[),]/gm),a=>a[1]);
  const hook=(name,fn)=>function(m,...rest){
    if(!m?.p?.length&&m?.p?.length!==0)return fn(m,...rest);
    const first=m.p.length/9,value=fn(m,...rest),last=m.p.length/9;
    if(key==='depthVortex'&&name==='arch'&&last>first){
      const [,p,a,span]=rest;arches.push({p,a,span});
    }
    if(last>first)segments.push({first,last,key,name});
    return value;
  };
  src=src.replace(/^  P\.DEPTH_/m,taps.map(name=>name+'=hook("'+name+'",'+name+');').join('\n')+'\n$&');
  new Function('window','hook','('+src+')()')({PP:P},hook);
}
P.DEPTH_ART.build(m,L);
const mark=m.p.length/9;
if(!L.dressing||L.dressing>=mark)throw Error('未识别原地表');
P['DEPTH_'+zone.toUpperCase()]?.build(m,L);
P.DEPTH_CRAFT.build(m,L);
const hood=m.p.length/9;
P.DEPTH_AIR?.build(m,L);
if([1,2,3,7].includes(off))P.DEPTH_WIND?.frameGrid(L);
const p=m.p;
const index=m.p.length/9;
const parents=new Int32Array(index),table=new Map(),piles=[];
const at=i=>{
  let root=i;
  while(parents[root]!==root)root=parents[root];
  while(i!==root){const k=parents[i];parents[i]=root;i=k;}
  return root;
};
for(let i=L.dressing;i<index;i++){
  const mat=m.m[3*i]%32;
  if(mat!==M.stone&&mat!==M.rock&&mat!==M.moss)continue;
  parents[i]=i;piles.push(i);
  for(let j=i*9;j<i*9+9;j+=3){
    const key=round(p[j]*1e4)+','+round(p[j+1]*1e4)+','+round(p[j+2]*1e4);
    const old=table.get(key);
    if(old==null)table.set(key,i);
    else parents[at(i)]=at(old);
  }
}
table.clear();
const groups=new Map();
for(const i of piles){
  const group=at(i),list=groups.get(group);
  if(list)list.push(i);else groups.set(group,[i]);
}
report.triangles=index;report.shell=piles.length;report.groups=groups.size;report.rocks=0;
const drift=dense?.05311:.11948;
// 垂直方向奇数片也可能是有入口的洞顶。到外部的四条水平线均两侧朝外穿过奇数次，才计作封闭岩芯。
function enclosed(nodes,x,y,z){
  const cross=[[],[],[],[]];
  for(const i of nodes){
    let k=i*9;
    const a=p[k+2],b=p[k+5],c=p[k+8];
    if(z>max(a,b,c)||z<min(a,b,c))continue;
    const v=[];
    for(const [l,r] of [[0,3],[3,6],[6,0]]){
      if((p[k+l+2]<z)===(p[k+r+2]<z))continue;
      const t=(z-p[k+l+2])/(p[k+r+2]-p[k+l+2]);
      v.push([p[k+l]-x+(p[k+r]-p[k+l])*t,p[k+l+1]-y+(p[k+r+1]-p[k+l+1])*t]);
    }
    if(v.length!==2)continue;
    const [[X,Y],[U,V]]=v;
    for(let j=0;j<4;j++){
      const a=j*Math.PI/4+.18372,u=Math.cos(a),v=Math.sin(a);
      const l=Y*u-X*v,r=V*u-U*v;
      if((l<0)===(r<0))continue;
      const k=l/(l-r);cross[j].push((X+(U-X)*k)*u+(Y+(V-Y)*k)*v);
    }
  }
  const count=arr=>{
    arr.sort((a,b)=>a-b);
    let plus=0,minus=0;
    for(let j=0;j<arr.length;j++)if(!j||arr[j]-arr[j-1]>.00001){if(arr[j]<0)minus++;else plus++;}
    return (plus%2)+(minus%2);
  };
  return cross.reduce((n,items)=>n+count(items),0);
}
report.vault=0;
function measure(nodes){
  const where=nodes[0]<mark?'shore':nodes[0]<hood?'site':'air';
  const xi=i=>i*step+drift,yi=i=>i*step+drift*.547;
  const ix=x=>ceil((x-drift)/step),iy=y=>ceil((y-drift*.547)/step);
  let minX=1e6,minY=1e6,maxX=-1e6,maxY=-1e6,minZ=1e6,maxZ=-1e6;
  for(const i of nodes)for(let j=i*9;j<i*9+9;j+=3){
    minX=min(minX,p[j]);maxX=max(maxX,p[j]);minY=min(minY,p[j+1]);maxY=max(maxY,p[j+1]);
    minZ=min(minZ,p[j+2]);maxZ=max(maxZ,p[j+2]);
  }
  if(maxZ-minZ<.816||hypot(maxX-minX,maxY-minY)<.426)return;
  report.rocks++;
  const lines=new Map();
  for(const i of nodes){
    const k=i*9,x0=p[k],y0=p[k+1],z0=p[k+2],x1=p[k+3],y1=p[k+4],z1=p[k+5],x2=p[k+6],y2=p[k+7],z2=p[k+8];
    const ax=x1-x0,ay=y1-y0,bx=x2-x0,by=y2-y0,w=ax*by-ay*bx;
    if(abs(w)<1e-11)continue;
    const l=ix(min(x0,x1,x2)),r=ix(max(x0,x1,x2)),d=iy(min(y0,y1,y2)),u=iy(max(y0,y1,y2));
    for(let j=d;j<u;j++)for(let h=l;h<r;h++){
      const x=xi(h)-x0,y=yi(j)-y0,a=(x*by-y*bx)/w,b=(y*ax-x*ay)/w;
      if(a<0||b<0||a+b>1)continue;
      const z=z0+a*(z1-z0)+b*(z2-z0),key=j*32768+h+16384;
      if(!lines.has(key))lines.set(key,[]);
      lines.get(key).push(z);
    }
  }
  let risky=0,walkable=0,body=0,cavity=0,raised=0,steps=0,sample,roof,edge;
  for(const [id,rr] of lines){
    const j=floor(id/32768),u=xi(id-j*32768-16384),v=yi(j),z=V.base(L,u,v);
    if(z==null)continue;
    report.samples++;rr.sort((a,b)=>a-b);
    if(rr.at(-1)<z+.663){report.buried++;continue;}
    const last=[];
    for(const h of rr)if(!last.length||h-last.at(-1)>.0001)last.push(h);
    const run=last.filter(h=>h>=z+.663);
    const close=run[0]<=z+7.781;
    const inside=!close&&run.length%2&&minZ<z+.624&&maxZ>z+7.81;
    if(!close&&!inside){report.under++;continue;}
    risky++;if(close)report.touch++;else report.full++;
    if(V.hits(L,u,v,z)){report.hits++;continue;}
    if(inside&&enclosed(nodes,u,v,z+3.3817)<7){report.vault++;continue;}
    walkable++;
    if(close)body++;else cavity++;
    let adjacent=0;
    for(let i=0;i<4;i++){
      const x=u+Math.cos(i*Math.PI/2)*.19,y=v+Math.sin(i*Math.PI/2)*.19,h=V.base(L,x,y);
      if(h==null||V.hits(L,x,y,h))continue;
      const a={u,v,z},b={u:x,v:y,z:h};
      if(V.canStep(L,a,b)&&V.canStep(L,b,a))adjacent++;
    }
    if(adjacent){report.steps++;steps++;}
    if(run[0]-z>raised){raised=run[0]-z;sample=[u,v,z];roof=last.map(h=>+(h-z).toFixed(3));edge=L.edge(u,v);}
    report.open++;
  }
  if(!risky)return;
  const key=walkable?segments.filter(q=>nodes[0]>=q.first&&nodes[0]<q.last)
    .map(q=>q.key+'.'+q.name).join('/'):null;
  if(walkable>0)report.problems.push({at:nodes[0],where,key,mat:m.m[nodes[0]*3]%32,
    count:nodes.length,width:maxX-minX,length:maxY-minY,height:maxZ-minZ,body,cavity,steps,raised,sample,roof,edge});
  else report.passes++;
}
for(const nodes of groups.values())measure(nodes);
const assert=require('node:assert/strict');
// 第一轮的碰撞样本没有用未知地标代替。这些坐标能真实地由旧版本行走或存档带入。
// 局部凹陷是否仍属人体可达站位由该版本地形决定，已修低的岩台不得把读取者挪走。
const prior={
  meadow:[[64.38581,71.23095]],
  canopy:[[4.28031,7.69085]],wind:[[-20.55449,80.61005],[-37.06699,55.51105]],
  spill:[[-25.83849,186.42215]],fen:[[76.80321,177.04305]],
  grotto:[[10.75321,103.85965],[11.94211,101.74605],[10.88531,104.78435]],
  hearth:[[-35.61389,8.48345],[12.60261,45.20725]],
  vortex:[[-62.29809,-107.50035],[8.37541,-171.30465],[65.44261,-156.64155],[-63.35489,-109.61395],[-13.42109,-33.26015],[19.86811,-222.03105]]
};
function restore(L,q,yaw){
  const saved={rev:2,id:L.id,...q,yaw,pitch:-.122};
  const s={worldPoint:{rev:1,dest:null,depth:saved},depthRecord:{rev:2,book:{},seen:{},work:{},trips:[]}};
  const p=R.pet('cat');p.d.id='wall';p.action='fp';
  const f={keys:new Set(),p,q:{},safe:{},last:902,glide:true};
  const v=V.create({get:()=>f,settings:()=>s,home:()=>true,speed:()=>1,sync(){},refresh(){},remember(){}});
  v.cache.cells.set(L.index,{L,gpu:{}});v.cache.prepare=()=>{};
  v.restore();
  assert.equal(f.depth.index,L.index);
  assert(!f.glide&&!f.depth.pending&&Number.isFinite(f.q.u+f.q.v+f.q.z));
  return {v,f,s};
}
// 两端之间查真实三角，不用碰撞圆作视线结论。
function ray(at){
  const faces=[];
  for(const face of piles){
    const i=face*9;
    if(min(p[i],p[i+3],p[i+6])>at.u+7||max(p[i],p[i+3],p[i+6])<at.u-7||
       min(p[i+1],p[i+4],p[i+7])>at.v+7||max(p[i+1],p[i+4],p[i+7])<at.v-7||
       min(p[i+2],p[i+5],p[i+8])>at.z+27||max(p[i+2],p[i+5],p[i+8])<at.z+1)continue;
    faces.push(i);
  }
  return (from,to)=>{
    const x=to[0]-from[0],y=to[1]-from[1],z=to[2]-from[2];
    for(const i of faces){
      const ax=p[i+3]-p[i],ay=p[i+4]-p[i+1],az=p[i+5]-p[i+2];
      const bx=p[i+6]-p[i],by=p[i+7]-p[i+1],bz=p[i+8]-p[i+2];
      const dx=from[0]-p[i],dy=from[1]-p[i+1],dz=from[2]-p[i+2];
      const cx=y*bz-z*by,cy=z*bx-x*bz,cz=x*by-y*bx;
      const den=ax*cx+ay*cy+az*cz;
      if(abs(den)<1e-11)continue;
      const a=(dx*cx+dy*cy+dz*cz)/den;
      if(a<0||a>1)continue;
      const wx=dy*az-dz*ay,wy=dz*ax-dx*az,wz=dx*ay-dy*ax;
      const b=(x*wx+y*wy+z*wz)/den;
      if(b<0||a+b>1)continue;
      const f=(bx*wx+by*wy+bz*wz)/den;
      if(f>1e-6&&f<.999999)return i/9+1;
    }
    return 0;
  };
}
function walkover(){
  const dt=1/60,rounds=dense?24:8,actors=dense?['cat','brownbear','chick']:['cat'];
  const stats=report.motion={saved:0,slid:0,turns:0,steps:0,jumps:0,peak:0,eyes:0,views:0,errors:[]};
  const distance=(p,q)=>hypot(p.u-q.u,p.v-q.v,(p.z-q.z)/K);
  for(const [u,v] of prior[zone]){
    const original={u,v,z:V.base(L,u,v)},bad=V.hits(L,u,v,original.z);
    const run=restore(L,original,.5),at=run.f.q,sight=ray(at),offset=distance(at,original);
    assert(run.v.persist(false));stats.saved++;
    const saved=run.s.worldPoint.depth,twice=restore(L,saved,.5);
    if(offset>.00001)stats.slid++;
    stats.peak=max(stats.peak,offset);
    if(offset>(bad?5.1:1e-6)||V.hits(L,at.u,at.v,at.z)||distance(twice.f.q,at)>1e-6)stats.errors.push({original,at,offset,bad});
    for(const who of actors)for(let j=0;j<rounds;j++){
      const yaw=j*Math.PI*2/rounds,look=j%2?.141:-.097;
      const {a}=R.step(who,'idle',27.49,.23,{q:{...at},yaw,depth:{index:L.index}},{pose:{ph:.74}});
      const eye=a.eyeWorld,camera=run.v.camera(eye,yaw,look,0,0,1.332);
      assert(camera.eye===eye&&camera.yaw===yaw&&!camera.third);
      const third=run.v.camera(eye,yaw,look,6.4,.19,1.332);
      const z=at.z+min(5.513,max(2.533,(eye[2]-at.z)*.814));
      const head=sight([at.u,at.v,eye[2]],eye),arm=third.third&&sight([at.u,at.v,z],third.eye);
      if((head||arm)&&stats.errors.length<6)stats.errors.push({who,j,at,head,arm,to:arm?third.eye:eye});
      stats.turns++;if(head)stats.eyes++;if(arm)stats.views++;
    }
    for(const angle of [0,Math.PI*.5,Math.PI]){
      const goal=Math.atan2(v-at.v,u-at.u)+angle,walk=restore(L,at,goal),f=walk.f;
      let hit=0,turn=0;
      for(let j=0;j<74||(f.air&&j<183);j++){
        if(j===1&&!f.swim){walk.v.jump();stats.jumps++;}
        if(j===1){f.keys.add('f');f.keys.add('run');}
        if(j===12){f.keys.add('tr');}
        if(j===21)f.keys.clear();
        if(j===61){f.keys.add('b');f.keys.add('tl');}
        if(j===74)f.keys.clear();
        f.last+=dt*1e3;
        P.GROUND_STEP.start(f,null,dt,false,false);walk.v.step(dt,false,false);
        assert(f.depth?.index===L.index);
        stats.steps++;
        if(V.hits(L,f.q.u,f.q.v,f.q.z,f.crouch?4.27:7.8))hit++;
        if(j===20)turn=f.yaw-goal;
      }
      if(hit||f.air||abs(f.q.z-V.base(L,f.q.u,f.q.v))>.002||abs(turn)<.28)stats.errors.push({at,angle,land:f.q,hit,air:f.air});
    }
  }
}
if(process.argv.includes('--move'))walkover();
// 天然拱洞的正中保留通路。尝试两侧一整列平行短步，用相同的预检反向再走一遍。
if(zone==='vortex'){
  report.archways=[];
  assert.equal(arches.length,4);
  for(const {p,a,span} of arches){
    const c=Math.cos(a),s=Math.sin(a),lanes=[];
    for(let i=-20;i<=20;i++){
      const x=.021*span*i;
      let prev=null,ok=true;
      for(let j=-14;j<=26;j++){
        const q={u:p[0]+c*x-s*.143*j,v:p[1]+s*x+c*.143*j};
        if(!V.canStep(L,prev||q,q)||prev&&!V.canStep(L,q,prev)){ok=false;break;}
        prev=q;
      }
      if(ok)lanes.push(i);
    }
    report.archways.push({u:p[0],v:p[1],lanes:lanes.length});
  }
  if(report.archways.some(q=>!q.lanes))report.open++;
}
report.problems.sort((a,b)=>b.steps-a.steps||b.raised-a.raised);
report.elapsed=performance.now()-t0;report.mb=process.resourceUsage().maxRSS/1024;
fs.writeFileSync(path.join(out,zone+'.json'),JSON.stringify(report,null,2));
const {problems,...stats}=report;
console.log(JSON.stringify({...stats,problems:problems.length,first:problems[0]}));
if(report.open||report.motion?.errors.length)process.exitCode=1;
