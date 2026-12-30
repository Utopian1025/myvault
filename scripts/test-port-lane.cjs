// node --expose-gc scripts/test-port-lane.cjs OUT [--before=原版四文件目录]
// 真实地表、支承、窗下植物和近景批次。照片配合 test-metro-art 的 bellwalk,bellrange,belllane。
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {min,max,abs,hypot,PI}=Math,K=2.83/1.155;
const [out,...args]=process.argv.slice(2),baseline=args.find(s=>s.startsWith('--before='))?.slice(9);
const report={baseline:!!baseline,seasons:[],errors:[]};
const check=(ok,message)=>{if(!ok)report.errors.push(message);};
const ctx=vm.createContext({window:{},console,performance,Date});
const P=require('./load-landscapes.cjs')(ctx);
for(const [name,prefix,fields]of [
  ['metroTerrain','PP.COVE',baseline?'nearest':'nearest,bellBank,bellCurb'],
  ['coveHouses','PP.QUARTER','roots'],
  ['tideGardens','P.SEAWALL',baseline?'herbBeds':'herbBeds,potterVerge'],
  ['metro3d','PP.METRO3D',baseline?'frame,vault,casement,litPanes':'frame,archivePier,vault,casement,litPanes'],
  ['coveRooms']
]){
  const active=path.resolve(__dirname,'../renderer/js/'+name+'.js');
  const file=baseline&&fields?path.join(baseline,name+'.js'):active;
  let src=fs.readFileSync(file,'utf8');
  if(fields)src=src.replace(prefix+'={',prefix+'={'+fields+',');
  vm.runInContext(src,ctx,{filename:file});
}
const C=P.COVE,A=P.METRO3D,G=P.g3,M=G.MAT,Q=P.QUARTER,H=P.SEAWALL;
const point=(p,q,t)=>p.map((x,i)=>x+t*(q[i]-x));
const mix3=(p,q,r,a,b)=>p.map((x,i)=>x+(q[i]-x)*a+(r[i]-x)*b);
const dist=(p,q)=>hypot(p[0]-q[0],p[1]-q[1],(p[2]-q[2])/K);
const id=F=>F.flat().map(x=>Math.round(x*1e5)).join(',');
function area([p,a,b]){
  const x=a[0]-p[0],y=a[1]-p[1],z=(a[2]-p[2])/K,X=b[0]-p[0],Y=b[1]-p[1],Z=(b[2]-p[2])/K;
  return .5*hypot(y*Z-z*Y,z*X-x*Z,x*Y-y*X);
}
function at([p,a,b],u,v){
  const x=a[0]-p[0],y=a[1]-p[1],X=b[0]-p[0],Y=b[1]-p[1],d=x*Y-y*X;
  if(abs(d)<1e-10)return -Infinity;
  const l=((u-p[0])*Y-(v-p[1])*X)/d,r=(x*(v-p[1])-y*(u-p[0]))/d;
  return l>=-1e-7&&r>=-1e-7&&l+r<=1.0000001?p[2]+(a[2]-p[2])*l+(b[2]-p[2])*r:-Infinity;
}
function inspect(m,i){
  const pos=i*9,w=i*3;
  return {f:[0,3,6].map(d=>Array.from(m.p.slice(pos+d,pos+d+3))),mat:m.m[w]&31,
    pk:m.m[w]>>5,wind:Array.from(m.w.slice(w,w+3))};
}
function faces(m){return Array.from({length:m.m.length/3},(_,i)=>inspect(m,i));}
function vegetation(m){
  const row={triangles:m.w.length/3,leaves:0,surface:0,ink:0,free:0,biggest:0};
  for(let i=0;i<m.m.length/3;i++){
    if((m.m[i*3]&31)!==M.leaf)continue;
    const {f,wind}=inspect(m,i),a=area(f);
    row.leaves++;row.surface+=a;
    const draw=wind.filter(w=>w>=1048576&&w<2097152);
    if(draw.length){
      check(draw.length===3&&new Set(draw.map(w=>Math.floor(w/4096)%16)).size===1,'一张叶片混有不同采样图案');
      row.ink+=a;
    }else{row.free+=a;row.biggest=max(a,row.biggest);}
  }
  row.share=row.surface?row.ink/row.surface:0;
  return row;
}
const street=(p)=>({p,c:[.5,.5,.5],n:[0,0,1]});
function structural(){
  const row={role:'civic',piers:[],minClear:99,maxError:0,maxPitch:0,n:0,below:0};
  const curb=new G.Mesh();C.bellCurb(curb,street,false);
  const {section,flats}=C.bellBank(),fixed=faces(curb);
  row.curbFaces=fixed.length;
  row.wood=fixed.filter(s=>s.mat===M.plank).length;
  const verge=fixed.filter(s=>s.mat===M.stone);
  row.minArea=min(...fixed.map(s=>area(s.f)));
  check(row.wood>0&&row.minArea>1e-6,'护栏缺横木或存在退化面');
  // 顺弯让出甩袖空间后，木柱四只角仍须埋入石坎顶面，不能侧向悬挑或错开落在小路上。
  const feet=new Map(),lidHi=max(...section.map(p=>p.inside[2]))+.61;
  for(const s of fixed)if(s.mat===M.plank)for(const p of s.f)if(p[2]<lidHi)feet.set(p.join(','),p);
  row.postCorners=feet.size;row.minSocket=Infinity;
  for(const [u,v,z]of feet.values()){
    const cover=max(...verge.map(q=>at(q.f,u,v)))-z;
    row.minSocket=min(row.minSocket,cover);
    check(cover>.061&&cover<.361,'木柱脚未完整埋进墙顶 '+[u,v,z].map(x=>x.toFixed(3)).join(' '));
  }
  check(row.postCorners===20,'五根木柱底脚不足');
  for(const [p,a,b]of flats){
    const f=verge.find(q=>id(q.f)===id([p,a,b]));
    check(!!f,'地面台阶未画出支承面');
    const u=(p[0]+a[0]+b[0])/3,v=(p[1]+a[1]+b[1])/3,z=at([p,a,b],u,v);
    const slope=hypot(at([p,a,b],u+1e-5,v)-z,at([p,a,b],u,v+1e-5)-z)*1e5;
    row.maxPitch=max(row.maxPitch,slope);
    for(let i=0;i<=12;i++)for(let j=0;j<=12-i;j++){
      const q=mix3(p,a,b,i/12,j/12),ground=C.floor(q[0],q[1]),surface=C.walkZ(q[0],q[1]);
      row.maxError=max(row.maxError,abs(surface-max(ground,q[2])));
      row.n++;
      if(ground>q[2]+.015)row.below++;
    }
  }
  for(let j=1;j<section.length;j++)for(let k=0;k<=40;k++){
    const p=point(section[j-1].inside,section[j].inside,k/40);
    row.minClear=min(row.minClear,C.nearest(p[0],p[1]).d);
  }
  check(row.maxError<1e-6&&row.maxPitch<.751,'路肩实面与行走标高不符或出现断崖');
  check(row.minClear>.802,'矮栏侵入路心');
  const {box,tree,query}=require('./nearby-triangles.cjs');
  const wall=tree(fixed.map(({f,mat})=>({...box(...f),mat})));
  const s=A.sites.find(s=>s.id==='civic');
  for(const side of [-1,1])for(const h of [-s.d+.441,s.d-.437]){
    const b=A.frame(s.pt,side*s.w,.191,0,-side*PI/2),m=new G.Mesh();
    A.archivePier(m,b,h,side*11+h,false);
    const all=faces(m),pts=all.flatMap(q=>q.f),low=min(...pts.map(q=>q[2])),high=max(...pts.map(q=>q[2]));
    const base=pts.filter(p=>p[2]<low+.025),gap=max(...base.map(([x,y,z])=>z-C.floor(x,y)));
    const radius=max(...pts.map(p=>dist(p,b(h,.264,p[2]-s.z))));
    // 深埋挡土斜面可以收在扶壁的岩基里。街面、压顶和木栏不得穿到扶壁里。
    let embankment=0,exposed=0;
    for(const {f}of all)query(wall,box(...f),q=>{
      if(q.mat===M.rock)embankment++;else exposed++;
    });
    row.piers.push({side,h,low,high,gap,radius,faces:all.length,embankment,exposed});
    check(exposed===0,'石坎顶或栏杆穿进议事所扶壁');
    check(gap<-.03&&high>s.z+13.63&&radius<.434,'扶壁悬浮或越出原柱占地');
    check(all.every(q=>q.mat===M.stone&&q.wind.every(v=>v<0)&&area(q.f)>1e-7),'扶壁部分石材再次分砖或出现退化面');
  }
  report.bank=row;
  return new Set(fixed.map(q=>id(q.f)));
}
// 反向走到温室前才会看到档案厅背墙。拱脚即使只超出墙面两千分之一格，也会露出整片深色木楔。
function windows(){
  const s=A.sites.find(s=>s.id==='civic'),v=new G.Mesh();
  A.vault(v,s,15.237);
  const row={heels:0,overhang:-Infinity,panes:0,rays:0,skylight:0,shoulders:0};
  for(const {f,mat}of faces(v)){
    if(mat!==M.plank)continue;
    const local=f.map(p=>[...s.local(p[0],p[1]),p[2]-s.z]);
    if(!local.every(q=>abs(q[0])>s.w-1.15&&abs(q[1])>s.d-.181&&q[2]>10.9&&q[2]<13.33))continue;
    row.heels++;row.overhang=max(row.overhang,...local.map(q=>abs(q[1])-s.d));
  }
  for(const pane of A.litPanes){
    const {f,x,y,z,w,h}=pane,m=new G.Mesh();
    A.casement(m,pane);
    const o=f(x,y,z+h),rx=f(x+1,y,z+h),ry=f(x,y+1,z+h);
    const dot=(p,q)=>(p[0]-o[0])*(q[0]-o[0])+(p[1]-o[1])*(q[1]-o[1]);
    const q=faces(m).map(s=>({mat:s.mat,f:s.f.map(p=>[dot(p,rx),p[2]-o[2],dot(p,ry)])}));
    row.panes++;
    for(let j=-18;j<=18;j++){
      const dx=j*w/19;
      const strips=q.filter(s=>min(...s.f.map(p=>p[0]))<=dx&&max(...s.f.map(p=>p[0]))>=dx);
      for(let k=0;k<150;k++){
        const height=.004+.008*k;
        let top=-Infinity,mat=-1;
        for(const t of strips){
          const d=at(t.f,dx,height);
          if(d>top){top=d;mat=t.mat;}
        }
        row.rays++;
        if(!Number.isFinite(top))row.skylight++;
        else if(height>1.08&&mat===M.plank)row.shoulders++;
      }
    }
  }
  if(!baseline){
    check(row.heels>=4&&row.overhang<-.035,'拱脚露出公所前后墙体');
    check(row.panes>=18&&row.skylight===0,'拱石与上亮玻璃间有看穿的缝');
    check(row.shoulders===0,'露出深色木楔的窗拱顶角');
  }
  report.head=row;
}
windows();
const ramp=baseline?new Set():structural();
// 单独测低叶的连接处。叶片两侧可以高低不同，检验的是它们之间的根与真实地皮，
// 不把避开脚点的巷边低叶误算作悬空。小石片须一边见光、另两点扎在地内。
function seam(season){
  const q=new G.Mesh();H.potterVerge(q,season);
  const row={leaf:0,shards:0,tip:99,buried:0};
  for(const {f,wind,mat}of faces(q)){
    for(const [u,v]of f)row.tip=min(row.tip,C.roadDistance(u,v));
    const gap=([x,y,z])=>z-C.walkZ(x,y);
    if(mat===M.rock){
      row.shards++;
      check(gap(f[0])>0&&gap(f[0])<.051&&gap(f[1])<0&&gap(f[2])<0,season+' 陶屑没有贴进路面');
    }
    if(mat===M.leaf){
      const base=f.filter((p,i)=>wind[i]>=1048576&&wind[i]%4096<64);
      if(base.length!==2)continue;
      const dz=gap(point(...base,.5));
      row.leaf++;row.buried=max(row.buried,abs(dz));
      check(dz>=-.077&&dz<-.001,season+' 杂草根部没有落在土里');
    }
  }
  check(row.tip>.826&&row.leaf&&row.shards,season+' 巷边草石缺失或侵入路心');
  return row;
}
// 十户承台和脚下的真地形。独立重算边缘有符号距离，并把原本等高的屋内
// 地皮逐点投回实际提交的三角面，既能发现伸出悬崖的屋角，也防止并面误删坡脚。
function plinths(m,season){
  const result=[];
  for(const s of Q.homes){
    const h={id:s.id,minMargin:1e4,below:0,points:0,lost:0,maxError:0},bed=[];
    for(let i=0;i<m.p.length;i+=9){
      if(abs(m.p[i]-s.cx)>9||abs(m.p[i+1]-s.cy)>9)continue;
      // 铃匠宅后角的三角形从低两格的路肩接上基座。不能只凭第一个点排除整张面。
      const a=m.p[i+2],b=m.p[i+5],c=m.p[i+8];
      if(min(a,b,c)>s.z+1.2||max(a,b,c)<s.z-1.2)continue;
      const {f,mat}=inspect(m,i/9);
      if([M.stone,M.grass,M.snow,M.rock].includes(mat))bed.push(f);
    }
    for(let i=0;i<=16;i++)for(let j=0;j<=16;j++){
      const x=(i/8-1)*(s.w+.118),y=-s.d-.137+(2*s.d+.255)*j/16;
      const [u,v]=s.uv(x,y),z=C.floor(u,v);
      const margin=C.radius(Math.atan2(v-24,u-24))-hypot(u-24,v-24);
      h.points++;h.minMargin=min(h.minMargin,margin);
      if(margin<0)h.below++;
      let err=Infinity;
      for(const f of bed){
        err=min(err,abs(at(f,u,v)-z));
        if(err<1e-6)break;
      }
      if(err>1e-5){h.lost++;h.first??={u,v,z};}
      if(Number.isFinite(err))h.maxError=max(h.maxError,err);
    }
    if(!baseline)check(h.minMargin>.36&&!h.below&&!h.lost,season+' '+s.id+' 承台有悬空或地面缺口 '+JSON.stringify(h));
    result.push(h);
  }
  return result;
}
function scene(season){
  const viewer={u:8,v:-2.163121133,z:20},o={player:viewer,viewer,season,snow:season==='winter',fx:{rain:0},t:.742};
  const row={season,near:{},staticCorner:{},unwrapped:[],bank:0,bankMissing:[]};
  const m=P.DEST.build('metro',o);
  row.total=m.w.length/3;
  row.snowBank=0;row.otherSnow=0;
  row.plinths=plinths(m,season);
  const missing=new Set(ramp);
  const corner=new G.Mesh();H.herbBeds(corner,9,season,false);
  row.staticCorner=vegetation(corner);
  const fromBed=new Set(faces(corner).map(s=>id(s.f)));
  for(let i=0;i<row.total;i++){
    const j=9*i,x=m.p[j],y=m.p[j+1],z=m.p[j+2];
    const k=3*i;
    if(m.w[k]===-977||m.w[k+1]===-977||m.w[k+2]===-977){
      row.snowBank++;
      check(season==='winter'&&[k,k+1,k+2].every(p=>(m.m[p]&31)===M.snow&&m.w[p]===-977),
        '港镇坡雪标记跨材质或顶点 '+season+' '+i);
    }else if((m.m[k]&31)===M.snow)row.otherSnow++;
    if(x<5.2||x>12.7||y< -8.32||y>.71||z<12.62||z>24.217)continue;
    const {f,mat,wind}=inspect(m,i);
    if(missing.delete(id(f)))row.bank++;
    if(mat===M.leaf&&x<7.45&&x>5.46&&y< -6.1&&z>20.912&&wind[0]<500&&area(f)>.007)
      row.unwrapped.push({face:i,bed:fromBed.has(id(f)),x,y,z,area:area(f)});
  }
  if(!baseline&&season==='winter')check(row.snowBank>0&&row.otherSnow>0,'坡雪和原有屋瓦、堤缘积雪未分开');
  row.bankMissing=Array.from(missing);
  check(!missing.size,season+' 路肩实面未提交');
  check(row.total<=220000,season+' 港镇静态面数超限 '+row.total);
  const old=G.detail,actual=new G.Mesh();
  try{
    G.detail=(target,key,draw)=>{
      if(!(/^(?:sward-potter-|facade-potter-)/.test(key)||key==='rush-'+season+9))return;
      const q=new G.Mesh();draw(q);row.near[key]=vegetation(q);
    };
    Q.verge(actual,o,A.sites);H.close(actual,o);
  }finally{G.detail=old;}
  const keys=Object.keys(row.near);
  check(keys.length===3,season+' 未在正常距离提交陶匠窗槽、墙脚或街角地被');
  if(!baseline){
    for(const key of keys)check(row.near[key].ink>.1&&row.near[key].share>.86,key+' 大片叶子未采用独立细脉和圆肩');
    check(row.staticCorner.share>.86&&!row.unwrapped.length,season+' 街角常驻叶片仍为尖片');
    row.seam=seam(season);
  }
  report.seasons.push(row);
}
if(!baseline)console.log('路肩',report.bank.n,'点，最大误差',report.bank.maxError,'最近中心距离',report.bank.minClear);
for(const season of ['summer','winter','spring','autumn']){
  scene(season);global.gc?.();
  const row=report.seasons.at(-1);
  console.log(season,row.total,'片，常驻',row.staticCorner.share.toFixed(2),'近景叶面积占比',
    Object.values(row.near).map(q=>q.share.toFixed(2)).join('/'),'街角未标记大叶',row.unwrapped.length);
}
fs.mkdirSync(out,{recursive:true});
fs.writeFileSync(path.join(out,'lane.json'),JSON.stringify(report,(k,v)=>typeof v==='number'?+v.toFixed(7):v,2));
if(report.errors.length){console.error(report.errors.slice(0,12));process.exitCode=1;}
