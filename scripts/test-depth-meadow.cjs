// node scripts/test-depth-meadow.cjs 输出目录 [--dense]
// 正式 Worker 的组装顺序；独立检视整圈桁杆和拉索、林缘、落水与谷口各支路，不开显卡。
'use strict';
const args=process.argv.slice(2),fs=require('node:fs'),path=require('node:path');
const out=args.find(a=>!a.startsWith('--')),dense=args.includes('--dense');
require('node:os').setPriority(14);
const {P,load}=require('./inspect-traveler.cjs')();
for(const name of ['fort_city','botany','depthLand','depthRelief','depthLinks','depthAir','depthCraft',
  'depthUpland','depthBoughs','depthMeadow'])load(name);
const G=P.g3,D=P.DEPTH_LAND,L=D.level('meadow'),M=P.DEPTH_MEADOW,B=P.DEPTH_BOUGHS,A=P.DEPTH_ART;
const {PI,sin,cos,min,max,hypot,abs,floor,round,ceil}=Math,K=D.K,m=new G.Mesh();
const r={seed:L.seed,faces:{},points:0,issues:[],peak:0,nav:{},rotor:{frames:0,ties:0,spans:0,lo:1e4,hi:0,rad:0,ground:1e4}};
const {rotor:R}=r;
const check=(value,key,where)=>{if(!value&&r.issues.length<12&&!r.issues.some(t=>t.key===key))r.issues.push({key,where});};
const at=(p,i)=>[p[i],p[i+1],p[i+2]];
const bad=(m,where)=>{
  check(m.m.length*3===m.p.length&&m.p.length===m.n.length&&m.n.length===m.c.length&&m.w.length===m.m.length,'顶点缺项',where);
  r.points+=m.m.length;
  for(const k of ['p','n','c','m','w']){
    const i=m[k].findIndex(q=>!Number.isFinite(q));
    check(i<0,'非有限数据 '+k,{where,i});
  }
};
let last=0;
const mark=name=>{r.faces[name]=m.m.length/3-last;last=m.m.length/3;};
A.build(m,L);mark('land');
const trees=B.build;
let treeStart,treeEnd;
try{
  B.build=(m,L)=>{mark('field');treeStart=m.p.length;trees(m,L);treeEnd=m.p.length;mark('trees');};
  M.build(m,L);mark('verge');
}finally{B.build=trees;}
P.DEPTH_CRAFT.build(m,L);mark('craft');
P.DEPTH_AIR.build(m,L);mark('sky');
r.total=last;r.obstacles=L.solids.length;
bad(m,'全层');
check(r.total<=313000,'静态超限',r.total);
// 拖篮落地处既有贴地三角草，也有比根更远的叶尖。只看苗心或整株碰撞圆会漏掉。
const room=r.landing={tested:0,nearest:1e5};
for(let i=r.faces.land*3;i<m.m.length;i++){
  if((m.m[i]&31)!==G.MAT.leaf)continue;
  const j=i*3,x=m.p[j]-L.start.u,y=m.p[j+1]-L.start.v,z=m.p[j+2]-L.start.z;
  if(z<-.42||z>7.9||abs(x)>10||abs(y)>10)continue;
  room.nearest=min(room.nearest,hypot(x,y));room.tested++;
}
check(room.tested>0&&room.nearest>2.478,'吊篮内冒出草叶',room);
const bits=L.meadowData.crown;
const crown=r.crown={bytes:bits.byteLength,cells:bits.filter(Boolean).length,checked:0,miss:0,blocked:0};
check(crown.bytes===2*L.nx*L.ny&&crown.bytes<=65536&&crown.cells>128,'树冠没有交付或占用过高',crown);
for(let i=treeStart;i<treeEnd;i+=3){
  const kind=m.m[i/3]&31;
  if(kind!==G.MAT.bark&&kind!==G.MAT.leaf)continue;
  const [x,y,z]=at(m.p,i),u=round((x-L.xmin)/L.step),v=round((y-L.ymin)/L.step);
  if(u<0||u>=L.nx||v<0||v>=L.ny)continue;
  const h=z-L.raw.elev[u+v*L.nx];if(h<7.2||h>48)continue;
  crown.checked++;if(!B.inCrown(L,x,y,z))crown.miss++;
}
for(const list of L.paths)for(let i=1;i<list.length;i++){
  const [x,y]=list[i-1],[u,v]=list[i],n=ceil(hypot(x-u,y-v)*4);
  for(let j=0;j<=n;j++){
    const a=x+(u-x)*j/n,b=y+(v-y)*j/n,z=L.ground(a,b);
    if(z!=null&&(B.inCrown(L,a,b,z+5.17)||B.inCrown(L,a,b,z+58)))crown.blocked++;
  }
}
check(crown.checked>1200&&!crown.miss&&!crown.blocked,'高枝没有标到或封住了路',crown);
const flora=r.flora={species:Array(5).fill(0),masks:0,wet:0,peak:0,minApproach:1e5};
const plants=new G.Mesh(),works=L.pins.filter(p=>p.kind==='work');
M.verge(plants,L,(id,[x,y,z],begin,end)=>{
  const ground=L.ground(x,y),water=L.water(x,y);
  flora.species[id]++;if(water!=null)flora.wet++;
  const gap=min(...works.map(p=>hypot(x-p.u+2.13,y-p.v)));
  flora.minApproach=min(flora.minApproach,gap);
  check(gap>2.14&&ground-z>.031&&ground-z<.093&&(water==null||id===2&&water-ground<=.297),
    '工位或根部浸水',[id,x,y,z,ground,water,gap]);
  let bottom=1e5,masks=0;
  for(let j=begin;j<end;j++){
    const [u,v,w]=at(plants.p,j*3),h=L.ground(u,v);
    const code=plants.w[j];
    if(code>=2097152&&code<4194304){
      ++masks;
      check((plants.m[j]&31)===G.MAT.leaf&&((code>>16)&3)===3,'叶缘裁切编码失效',id,code);
      const rank=(code-2097152)>>18;
      if(w-z<=.02)check(rank===0,'花根随风拔起',id,code);
    }
    if(h==null)continue;
    bottom=min(bottom,w-h);flora.peak=max(flora.peak,w-h);
    check(h-w<.112||hypot(x-u,y-v)<=.16,'草叶钻入斜坡',[id,x,y,u,v,w,h]);
  }
  flora.masks+=masks;
  if(id===0)check(masks===60,'沙参叶缘编码被风重写',masks,[x,y,z]);
  check(bottom<.001,'花簇悬在空中',[id,x,y,bottom]);
});
check(plants.m.length===r.faces.verge*3&&flora.species.every(n=>n>18)&&flora.wet>24,
  '五类植物没有实际生成或重建漂移',flora);
check(L.solids.filter(s=>s.roost).length===2&&L.solids.filter(s=>s.bank).length>=9,'鸟台或石堤没有承托');
const s=L.meadowData.mill;
const local=p=>{
  const x=p[0]-s.x,y=p[1]-s.y;
  return [s.dx*x+s.dy*y,-s.dy*x+s.dx*y,(p[2]-s.z)/K-s.top];
};
const length=(a,b)=>hypot(a[0]-b[0],a[1]-b[1],(a[2]-b[2])/K);
const peakOf=(a,g)=>a.map((v,k)=>v-g[k]);
const distance=(a,b,p)=>{
  const [x,y,z]=peakOf(b,a),[u,v,w]=peakOf(p,a);
  const t=max(0,min(1,(x*u+y*v+z*w/(K*K))/(x*x+y*y+z*z/(K*K))));
  return hypot(x*t-u,y*t-v,(z*t-w)/K);
};
// 在轮轴坐标下以每个三角形的包围盒给出一个保守的净距下界。
// 比只量树中心或每隔几帧比对叶尖更严格，整个圆柱包含转动的帆、绑箍与斜拉索。
function envelope(start,end){
  let gap=1e5;
  for(let i=start;i<end;i+=9){
    if(abs(m.p[i]-s.x)>100||abs(m.p[i+1]-s.y)>100)continue;
    const [a,b,c]=[0,3,6].map(j=>local(at(m.p,i+j)));
    const d=(k,lo=0,hi=0)=>max(0,lo-max(a[k],b[k],c[k]),min(a[k],b[k],c[k])-hi);
    gap=min(gap,hypot(d(0,1.011,2.861),max(0,hypot(d(1),d(2))-5.543)));
  }
  return gap;
}
R.treeGap=envelope(treeStart,treeEnd);
R.rimGap=envelope(0,r.faces.land*9);R.skyGap=envelope(treeEnd,m.p.length);
check(r.faces.trees>0&&min(R.treeGap,R.rimGap,R.skyGap)>.742,'植被、石壁或吊藤占扫掠区',R);
const orig=P.CITY.rootLine,steps=dense?360:48;
for(const close of [true,false]){
  for(let i=0;i<steps;i++){
    const t=11+i*.093,wind=[0,.218,.812,1][i%4],pump=[.314,1,.093,0,.009][i%5],w=new G.Mesh();
    const rods=[],ties=[],caps=[];
    let drip=null;
    P.CITY.rootLine=(m,pts,a,b,col,mat,n)=>{
      if(col==='#b89968'&&a===.014)ties.push(pts);
      if(col==='#b89968'&&a>.05)caps.push(pts);
      if(a===.104&&b===.051)rods.push(pts);
      if(col==='#99b3aa')drip=pts;
      orig(m,pts,a,b,col,mat,n);
    };
    // 把齿轮相位设在采样角，时间保持不动。实际生成的网格、缝边和拉索均取产品函数。
    s.theta=i*PI*2/steps;s.t=t;
    try{M.dyn(w,L,{eye:[s.x+4,s.y+(close?3:39),s.z+5.2],eco:{wind,pump},t});}
    finally{P.CITY.rootLine=orig;}
    R.frames++;r.peak=max(r.peak,w.m.length/3);
    bad(w,'转动 '+i);
    check(rods.length===8&&(!close||ties.length===8&&caps.length===8),'桁杆、绳结及斜索不齐',{i,close});
    check(!!drip===(pump>.008),'停泵后继续喷水或有风无水',{pump,drip});
    if(drip){
      const p=drip.at(-1),z=L.ground(p[0],p[1]);
      check(Number.isFinite(z)&&abs(p[2]-z)<.019,'水没落在实际地面',{p,z});
    }
    for(const [j,[outer,anchor]] of ties.entries()){
      const next=(j+1)%8,rod=rods[next],cap=caps[next];if(!rod||!cap)continue;
      let gap=1e3;
      for(let k=0;k<w.m.length;k++)if((w.m[k]&31)===G.MAT.cloth)gap=min(gap,length(at(w.p,k*3),outer));
      check(gap<.00001&&distance(...rod,anchor)<.00001&&distance(...cap,anchor)<.00001,
        '拉索没有真正系在帆角和下一根桁杆的绳箍上',{i,j,gap,outer,anchor});
      R.ties++;
    }
    for(let j=0;j<w.m.length;j++)if((w.m[j]&31)===G.MAT.cloth){
      const p=at(w.p,3*j),[a,b,z]=local(p);
      R.lo=min(R.lo,a);R.hi=max(R.hi,a);R.rad=max(R.rad,hypot(b,z));
      R.ground=min(R.ground,p[2]-L.ground(p[0],p[1]));
      R.spans++;
    }
  }
}
check(R.spans>1000&&R.lo>1.011&&R.hi<2.861&&R.rad<5.543&&R.ground>8.09,'帆布超出净空',R);
for(const [i,p] of s.way.entries()){
  const gap=p[2]-L.ground(p[0],p[1]);
  check(gap>.069&&(!i||p[2]<s.way[i-1][2]),'水槽断流或埋入土中',{p,i,gap});
}
const solid=(u,v,z,rad=.474)=>{
  if(z==null||L.edge(u,v)<rad||L.roof(u,v)-z<8)return true;
  for(const s of L.solids){
    const d=rad+s.r;
    if(abs(s.u-u)>=d||abs(s.v-v)>=d||s.z>=z+8||s.z+s.h<=z+.09)continue;
    if((s.u-u)**2+(s.v-v)**2<d*d)return true;
  }
  return false;
};
for(const p of L.pins)if(p.kind==='work'){
  const u=p.u-2.13,v=p.v,z=L.ground(u,v);
  check(!solid(u,v,z),'工位没留站位',p);
  for(let i=0;i<=24;i++){
    const t=i/24,q=M.aim(L,p,t),w=new G.Mesh();
    M.dyn(w,L,{eye:[u,v,z+5.18],t:t*2,work:{pin:p,t},eco:{wind:.82,pump:.728}});
    bad(w,p.name);r.peak=max(r.peak,w.m.length/3);
    check(q.every(Number.isFinite)&&w.m.some(c=>(c>>5)===7800+p.at),'工作时动作目标或拾取丢失',p);
  }
}
function flood(){
  const step=dense?.321:.537,w=ceil(L.nx*L.step/step),h=ceil(L.ny*L.step/step);
  const seen=new Uint8Array(w*h),queue=new Int32Array(w*h);
  const cell=(u,v)=>round((u-L.xmin)/step)+w*round((v-L.ymin)/step);
  const start=cell(L.start.u,L.start.v);
  seen[start]=1;queue[0]=start;
  let placed=1;
  for(let j=0;j<placed;j++){
    const i=queue[j],z=L.ground(L.xmin+i%w*step,L.ymin+floor(i/w)*step);
    for(const d of [1,-1,w,-w]){
      const k=i+d;if(seen[k]||k<0||k>=seen.length)continue;
      const u=L.xmin+k%w*step,v=L.ymin+floor(k/w)*step,foot=L.ground(u,v);
      if(solid(u,v,foot)){seen[k]=2;continue;}
      if(abs(z-foot)>.093+step*2.034)continue;
      seen[k]=1;queue[placed++]=k;
    }
  }
  const targets=L.pins.map(p=>[p.name,p.kind==='work'?p.u-2.13:p.u,p.v]);
  for(const [i,row] of L.paths.entries())for(const [j,[u,v]] of row.entries()){
    if(!L.pins.some(p=>p.u===u&&p.v===v))targets.push([i+'.'+j,u,v]);
  }
  for(const [name,u,v] of targets)check(!solid(u,v,L.ground(u,v))&&seen[cell(u,v)]===1,
    '主线、支路或工位被挡',{name,u,v,cell:seen[cell(u,v)]});
  r.nav={placed,targets:targets.length,paths:L.paths.length,step};
}
flood();
if(out){
  fs.mkdirSync(out,{recursive:true});
  fs.writeFileSync(path.join(out,'meadow.json'),JSON.stringify(r,null,2));
}
console.log(JSON.stringify(r));
if(r.issues.length)process.exitCode=1;
