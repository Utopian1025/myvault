// node scripts/test-depth-vegetation.cjs DIR [meadow,canopy,wind,spill,fen,grotto,hearth,vortex]
// 全层共因检查。从真实上传几何重建枝叶基点、底草、岩架支承及头顶天光。
// 一个子进程只保留一层，避免多层网格和地形索引同驻。
'use strict';
const fs=require('node:fs'),path=require('node:path');
const {spawnSync}=require('node:child_process');
require('node:os').setPriority(10);
const dir=process.argv[2],ids=(process.argv[3]||'meadow,canopy,wind,spill,fen,grotto,hearth,vortex').split(',');
fs.mkdirSync(dir,{recursive:true});
if(ids.length>1){
  const all=[];
  for(const id of ids){
    const q=spawnSync(process.execPath,[__filename,dir,id],{stdio:'inherit',windowsHide:true});
    const file=path.join(dir,id+'.json');
    if(fs.existsSync(file))all.push(JSON.parse(fs.readFileSync(file,'utf8')));
    if(q.status)process.exitCode=1;
  }
  fs.writeFileSync(path.join(dir,'all.json'),JSON.stringify(all,null,2));
  process.exit(process.exitCode||0);
}
const {P,load}=require('./inspect-traveler.cjs')();
for(const key of ['fort_city','botany','depthEco','depthLand','depthRelief','depthLinks','depthAir',
  'depthUpland','depthBoughs','depthMap','depthCraft','depthCache','depthWind','depthMeadow','depthCanopy',
  'depthFen','depthGrotto','depthHearth','depthVortex','depthWildlife','depthWalk'])load(key);
const {min,max,hypot,floor,ceil,abs,cos,sin}=Math,zone=ids[0],D=P.DEPTH_LAND,M=P.g3.MAT,K=D.K;
const L=D.level(zone),m=new P.g3.Mesh(),stems=[];
const result={id:zone,leaves:{},buds:0,hanging:0,worst:0,grass:0,roots:0,supports:0,loose:0,sun:0,sheltered:0,leaks:0,issues:[]};
let errors=0;
const footing=result.footing={pairs:0,above:0,samples:0,gap:0,under:0,absent:0};
function issue(key,...values){
  ++errors;if(result.issues.filter(x=>x.key===key).length<6)result.issues.push({key,values});
}
// 树枝木芯是真实 rootLine 的中轴，叶柄根据图集像素反推根点。检查上方两层与风谷，
// 不把地上的叶影、旧图中的枝梢或任意邻近物品视为授力端。
const rootLine=P.CITY.rootLine,twigs=[];
P.CITY.rootLine=function(mesh,points,r,s,c,mat,...rest){
  if(mesh===m&&mat===M.bark)for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],u=r+(s-r)*(i-1)/(points.length-1),v=r+(s-r)*i/(points.length-1);
    stems.push({start:m.m.length,a,b,u,v,dx:b[0]-a[0],dy:b[1]-a[1],dz:(b[2]-a[2])/K});
  }
  const start=m.m.length;
  const built=rootLine.call(this,mesh,points,r,s,c,mat,...rest);
  if(mesh===m&&mat===M.bark)twigs.push({start,end:m.m.length,points,r,s});
  return built;
};
let start=0,stop=0;
const old=P.DEPTH_BOUGHS.build;
P.DEPTH_BOUGHS.build=function(mesh,...args){
  start=mesh.m.length;const r=old(mesh,...args);stop=mesh.m.length;return r;
};
const t=performance.now();
P.DEPTH_ART.build(m,L);const terrain=m.m.length;
P['DEPTH_'+zone.toUpperCase()].build(m,L);const local=m.m.length;
P.DEPTH_CRAFT.build(m,L);
P.DEPTH_AIR.build(m,L);
if(L.index===6)P.DEPTH_LINKS.wellLip(m);
P.CITY.rootLine=rootLine;
P.DEPTH_BOUGHS.build=old;
result.buildMs=performance.now()-t;
result.faces=m.m.length/3;
if(result.faces>313000)issue('静态预算',result.faces);
const pts=m.p;
// B9-116 城堡碰撞按每面的权重判软硬。树干正权重编码只给纵谷，逐个检查可握高程的实体与实际拾取编号。
const bark=result.bark={faces:0,inReach:0,contacts:0,brush:0,pass:0,exceptions:[],sceneUse:[]};
if(zone==='meadow'){
  const dir=path.join(__dirname,'../renderer/js');
  for(const file of fs.readdirSync(dir)){
    if(!file.endsWith('.js')||file.startsWith('depth')||file==='botany.js')continue;
    if(/\b(?:BOTANY|[A-Za-z_$]+)\.(?:ridges|twig)\s*\(/.test(fs.readFileSync(path.join(dir,file),'utf8')))bark.sceneUse.push(file);
  }
  if(bark.sceneUse.length)issue('外部场景新使用纵谷树纹，请核对 fillVox 正权重约定',bark.sceneUse);
}
for(let i=0;i<m.m.length;i+=3){
  const positive=m.w[i]>=327680&&m.w[i]<393216;
  if(m.m[i]%32!==M.bark||!positive&&!(zone==='canopy'&&m.w[i]===-991))continue;
  ++bark.faces;
  if((m.m[i]>>5)!==(m.m[i+1]>>5)||(m.m[i]>>5)!==(m.m[i+2]>>5))issue('纹理改变拾取编号',i);
  const a=3*i,u=(pts[a]+pts[a+3]+pts[a+6])/3,v=(pts[a+1]+pts[a+4]+pts[a+7])/3,z=(pts[a+2]+pts[a+5]+pts[a+8])/3;
  const h=P.DEPTH_WALK.base(L,u,v);
  if(h==null||z<h+1.177||z>h+6.47)continue;
  bark.inReach++;
  if(P.DEPTH_WALK.hits(L,u,v,h)){bark.contacts++;continue;}
  const source=twigs.find(s=>s.start<=i&&i<s.end);
  // 榆、樟下新发的小灌木只有 1.346 高。属于可以跨过的枝梢，不能给每根细茎加硬墙。
  // 仅按完整的茎径与原构造区分。实际树干、延伸的老根和生长中的主枝都要核实到实体。
  if(source&&i>=start&&i<stop&&z-h<2.14&&source.points.length===2&&(
    source.r===.096&&source.s===.047&&abs(source.points[1][2]-source.points[0][2]-1.346)<.00001||
    source.r===.041&&source.s===.013)){
    bark.brush++;continue;
  }
  bark.pass++;
  if(bark.exceptions.length<17)bark.exceptions.push([i,u,v,z,h,source]);
}
// 低枝伸过主干时，补上的局部挡体必须允许从任一支路走回入口。
// 双向逐段验证，不用只看中心线或对测试网格做碰撞豁免。
if(zone==='canopy'){
  const W=P.DEPTH_WALK,d=.316,w=ceil(L.nx*L.step/d);
  const count=w*ceil(L.ny*L.step/d),seen=new Uint8Array(count),queue=new Int32Array(count);
  const col=Math.round((L.start.u-L.xmin)/d),row=Math.round((L.start.v-L.ymin)/d);
  const start=col+w*row;
  const cell=(u,v)=>start+Math.round((u-L.start.u)/d)+w*Math.round((v-L.start.v)/d);
  const loc=k=>({u:L.start.u+(k%w-col)*d,v:L.start.v+(floor(k/w)-row)*d});
  queue[0]=start;seen[start]=1;
  let n=1;
  for(let j=0;j<n;j++){
    const a=queue[j],p=loc(a);
    for(const shift of [1,-1,w,-w]){
      const k=a+shift;if(k<0||k>=count||seen[k])continue;
      const q=loc(k),z=W.base(L,q.u,q.v);
      if(z==null||W.hits(L,q.u,q.v,z)){seen[k]=2;continue;}
      const mid={u:(p.u+q.u)*.5,v:(p.v+q.v)*.5};
      if(!W.canStep(L,p,mid)||!W.canStep(L,mid,q)||!W.canStep(L,q,mid)||!W.canStep(L,mid,p))continue;
      seen[k]=1;queue[n++]=k;
    }
  }
  const targets=L.pins.map(p=>[p.name,p.kind==='work'?p.u-2.13:p.u,p.v]);
  for(const [i,list] of L.paths.entries())for(const [j,[u,v]] of list.entries()){
    if(!L.pins.some(p=>p.u===u&&p.v===v))targets.push([i+'.'+j,u,v]);
  }
  for(const [name,u,v] of targets){
    const center=cell(u,v),p={u,v};
    const safe=[center,center-1,center+1,center-w,center+w].find(k=>
      seen[k]===1&&W.canStep(L,p,loc(k))&&W.canStep(L,loc(k),p));
    if(safe==null)issue('从入口及回程不能双向通过',[name,u,v,seen[center],W.base(L,u,v)]);
  }
  result.passages={reachable:n,spacing:d,stations:targets.length,paths:L.paths.length,
    stems:L.canopyData.bank.wood,nearest:Math.min(...L.solids.filter(x=>x.twig).map(s=>L.clear(s.u,s.v)-s.r))};
}
if(bark.pass)issue('可从粗干穿过，需按实体核实',bark.pass,bark.exceptions[0]);
// 根肋不是 rootLine，林下枝从第 2 圈的真实顶点长出，按原几何验证重合。
const roots=new Set(),key=(x,y,z)=>[x,y,z].map(u=>Math.round(u*1e5)).join('_');
for(let i=start;i<stop;i++)if(m.m[i]%32===M.bark||m.m[i]%32===M.moss)roots.add(key(pts[i*3],pts[i*3+1],pts[i*3+2]));
result.grafts=0;
function checkStem(x,y,z,k){
  if(roots.has(key(x,y,z))){++result.grafts;++result.buds;return;}
  let worst=1e6,axis=1e6;
  for(const {a,dx,dy,dz,u,v} of stems){
    if(abs(x-a[0])>abs(dx)+1.7||abs(y-a[1])>abs(dy)+1.7)continue;
    const cx=x-a[0],cy=y-a[1],cz=(z-a[2])/K;
    const t=min(1,max(0,(cx*dx+cy*dy+cz*dz)/(dx*dx+dy*dy+dz*dz||1)));
    const d=hypot(cx-dx*t,cy-dy*t,cz-dz*t);
    const beyond=d-u-(v-u)*t;
    if(beyond<worst){worst=beyond;axis=d;}
    if(d<1e-6)break;
  }
  ++result.buds;result.worst=max(result.worst,worst);
  if(worst>.001){++result.hanging;issue('叶柄脱枝',[x,y,z],worst,axis,k);}
}
for(let i=0;i<m.w.length;i++){
  if(m.m[i]%32!==M.leaf)continue;
  const code=m.w[i],index=i*3;
  const type=code>=8388608?'low':code>=4194304?'bough':code>=2097152?'herb':code>=1048576?'other':'plain';
  result.leaves[type]=(result.leaves[type]||0)+1;
  if(type==='low'&&(code>>7&127)===126){
    const h=L.ground(pts[index],pts[index+1]);
    result.grass++;
    if(h==null||pts[index+2]>h+.002)issue('草鞘悬空',i,pts.slice(index,index+3),h);
    // 端点埋在地里仍可能在高低三角形之间形成有缝的横线。覆盖整段下边与叶柄起笔范围。
    const b=i%3===2?i-2:i+1;
    if((m.w[b]>>7&127)===126){
      const j=3*b;
      ++footing.pairs;
      for(let n=1;n<16;n++){
        const t=n/16,u=pts[index]*(1-t)+pts[j]*t,v=pts[index+1]*(1-t)+pts[j+1]*t;
        const z=pts[index+2]*(1-t)+pts[j+2]*t,s=L.ground(u,v);
        if(s==null){footing.absent++;issue('草鞘跨洞',i,[u,v,z]);continue;}
        footing.samples++;footing.gap=max(footing.gap,z-s);footing.under=max(footing.under,s-z);
        if(z-s>.002){footing.above++;issue('草鞘中段悬空',i,[u,v,z],s);}
      }
    }
  }
  if(type!=='bough'||!((i>=start&&i<stop)||((zone==='wind'||zone==='canopy')&&i>=terrain&&i<local)))continue;
  if(i%3===2||(code>>8&255)!==253||(m.w[i+1]>>8&255)!==253)continue;
  const col=floor((min(code&255,m.w[i+1]&255)-1)/63);
  const root=1+(col+127.5/256)*63.5;
  const f=(root-(code&255))/((m.w[i+1]&255)-(code&255));
  const get=j=>pts[index+j]+f*(pts[index+j+3]-pts[index+j]);
  if(!Number.isFinite(f)||f<0||f>1)issue('图集列',i,root,code&255,m.w[i+1]&255);
  else checkStem(get(0),get(1),get(2),i);
}
if((stop||zone==='wind')&&result.buds<200)issue('未采样叶柄',result.buds);

// 岩架实际顶点和岩壁的竖棱两两复核。沿同一竖棱插值，不把同 XY 的其他层当作接触点。
const rib=L.wallRibs,hard=new Set(),quant=x=>Math.round(x*1e4);
const address=(x,y,z)=>quant(x)+'/'+quant(y)+'/'+quant(z);
for(let i=terrain;i<m.m.length;i++)if(m.m[i]%32===M.rock)hard.add(address(pts[i*3],pts[i*3+1],pts[i*3+2]));
function host([x,y,z],walk=false){
  const a=rib.points,step=rib.row;
  for(let i=0;i<a.length;i+=step)for(let j=i;j<i+step-6;j+=6){
    if(z<a[j+2]-.0001||z>a[j+8]+.0001)continue;
    const v=(z-a[j+2])/(a[j+8]-a[j+2]);
    if(!(abs(a[j]+(a[j+6]-a[j])*v-x)<.001&&abs(a[j+1]+(a[j+7]-a[j+1])*v-y)<.001))continue;
    if(!walk)return true;
    const heights=new Set();
    for(let t=terrain;t<local;t++){
      if(m.m[t]%32!==M.rock)continue;
      const X=pts[t*3],Y=pts[t*3+1],Z=pts[t*3+2];
      if(abs(Z-z)>7.64||abs(X-x)>4.56||abs(Y-y)>4.56)continue;
      for(let l=i;l<i+step-6;l+=6){
        if(Z<a[l+2]-.0001||Z>a[l+8]+.0001)continue;
        const w=(Z-a[l+2])/(a[l+8]-a[l+2]);
        if(abs(a[l]+w*(a[l+6]-a[l])-X)<.001&&abs(a[l+1]+w*(a[l+7]-a[l+1])-Y)<.001)heights.add(quant(Z));
      }
    }
    return heights.size>=3;
  }
  return false;
}
for(const pair of L.airData?.supports||[])for(const anchor of pair){
  result.supports++;
  if(!host(anchor)||!hard.has(address(...anchor))){++result.loose;issue('岩座未接',anchor,host(anchor));}
}
for(const p of (L.windData||L.spillData)?.shelves||[]){
  result.roots++;
  if(!host(p,true)){++result.loose;issue('悬挑片缺三道承托',p);}
}
// 从每条路能站立的带内向上过视线高度再穿向天空，扫描实际岩面。
// 上面两层本身敞口。其余层只认可实测天窗、两端相邻场景、井口及长缝。
const {nx,ny,xmin,ymin,step}=L,originX=xmin+.418*step,originY=ymin+.473*step;
const ground=new Float32Array(nx*ny).fill(-1e4),ceiling=new Uint8Array(nx*ny);
for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){
  const x=originX+i*step,y=originY+j*step;
  if(L.edge(x,y)<.972||L.clear(x,y)>3.1)continue;
  if(min(hypot(x-L.start.u,y-L.start.v),hypot(x-L.end.u,y-L.end.v))<8.33)continue;
  ground[i+j*nx]=L.ground(x,y);
}
for(let i=0;i<m.m.length;i+=3){
  if(m.m[i]%32!==M.rock)continue;
  const k=i*3,x=pts[k],y=pts[k+1],z=pts[k+2],u=pts[k+3],v=pts[k+4],r=pts[k+6],s=pts[k+7];
  const dx=u-x,dy=v-y,da=r-x,db=s-y,d=dx*db-dy*da;
  if(abs(d)<1e-8)continue;
  const x0=max(0,ceil((min(x,u,r)-originX)/step)),x1=min(nx-1,floor((max(x,u,r)-originX)/step));
  const y0=max(0,ceil((min(y,v,s)-originY)/step)),y1=min(ny-1,floor((max(y,v,s)-originY)/step));
  for(let a=x0;a<=x1;a++)for(let b=y0;b<=y1;b++){
    const t=a+b*nx;if(ceiling[t]||ground[t]<-5e3)continue;
    const A=originX+a*step-x,B=originY+b*step-y,f=(A*db-B*da)/d,g=(B*dx-A*dy)/d;
    if(min(f,g)<-.00001||f+g>1.00001)continue;
    const h=z+f*(pts[k+5]-z)+g*(pts[k+8]-z);
    if(h>ground[t]+5.188)ceiling[t]=1;
  }
}
for(let t=0;t<ground.length;t++){
  if(ground[t]<-5e3)continue;
  if(ceiling[t]){++result.sheltered;continue;}
  ++result.sun;
  if(L.index===0||L.index===4)continue;
  const x=originX+t%nx*step,y=originY+floor(t/nx)*step;
  if(L.eyes.some(([a,b,r,s])=>hypot((x-a)/r,(y-b)/s)<1.201))continue;
  if(L.cleft){
    const [u,v,w,d,q]=L.cleft,a=(x-u)*cos(q)+(y-v)*sin(q),b=(y-v)*cos(q)-(x-u)*sin(q);
    if(hypot(a/w,(b+1.373*sin(a*.431))/d)<1.206)continue;
  }
  ++result.leaks;issue('路上非预期漏光',[x,y,ground[t]]);
}
if(result.sun+result.sheltered<350)issue('射线不足',zone);
result.timeMs=performance.now()-t;result.errors=errors;
fs.writeFileSync(path.join(dir,zone+'.json'),JSON.stringify(result,null,2));
console.log(zone,'faces',result.faces,'bud',result.buds,'hanging',result.hanging,'low',result.grass,'stone',result.supports,result.roots,'sun',result.sun,'coverage',result.sheltered,'issues',errors);
if(errors){console.log(result.issues[0]);process.exitCode=1;}
