// 港镇和农事居民的接肘。包括花商的短卷袖和冬天的加绒长袖。
// node scripts/test-port-sleeves.cjs OUT [--full] [--before=旧版metro3d.js]
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {load}=require('./test-vellora-portrait-detail.cjs'),{tree,box,query}=require('./nearby-triangles.cjs');
const {sin,cos,max,abs,hypot}=Math;
require('node:os').setPriority(16);
const args=process.argv.slice(2),out=args.find(s=>!s.startsWith('--')),full=args.includes('--full');
const before=args.find(s=>s.startsWith('--before='))?.slice(9),{draw,ids}=load(before),rows=[],failed=[];
const plans={hello:{},walking:{walking:true,step:.919,pace:.753},work:{working:true,busy:true},talk:{talk:.986}};
const count=full?23:6,selection=full?ids.map((_,i)=>i):[0,4,10,11,12,13,15,19,25];
const delta=(a,b)=>hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
// 缝合处有共点，浮点求交会把同一个端点误报成切入极细的三角形。
// 保持所有不共点的报告。共点的面在 Float32 原坐标上作精确符号判定。
// 仅当两片除了相接的点和边还拥有重叠线段或面积时才算穿过。
function crossesSeam(f,g){
  const A=[f.a,f.b,f.c],B=[g.a,g.b,g.c],same=(a,b)=>a.every((x,i)=>x===b[i]);
  const common=A.filter(p=>B.some(q=>same(p,q)));
  if(!common.length||common.length===3)return true;
  // Float32 的最小步长是 2^-149，因此所有顶点乘以同一因子后都是整数。
  const whole=p=>p.map(x=>BigInt(x*2**149)),s=whole(common[0]);
  const diff=p=>whole(p).map((x,i)=>x-s[i]),solo=p=>!common.some(q=>same(p,q));
  const [a,b]=A.filter(solo).map(diff),[c,d]=B.filter(solo).map(diff);
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  if(common.length===2){
    const edge=diff(common[1]),normal=cross(edge,a);
    return !dot(normal,c)&&dot(normal,cross(edge,c))>0n;
  }
  const ab=cross(a,b),cd=cross(c,d),ray=cross(ab,cd);
  const inside=(v,u,w,n)=>dot(cross(u,v),n)>=0n&&dot(cross(v,w),n)>=0n;
  if(dot(ray,ray)===0n){
    // 共面时投影到各自法线，检查两片是否朝同一侧展开。
    const strict=(v,u,w,n)=>dot(cross(u,v),n)>0n&&dot(cross(v,w),n)>0n;
    const sum=(a,b)=>a.map((v,i)=>v+b[i]);
    return [a,b,sum(a,b)].some(p=>strict(p,c,d,cd))||[c,d,sum(c,d)].some(p=>strict(p,a,b,ab));
  }
  // 两平面的交线经过共点。两条半线上只要有一条落在双方张角之内，就有真实交段。
  return [ray,ray.map(x=>-x)].some(q=>inside(q,a,b,ab)&&inside(q,c,d,cd));
}
{
  const s=[0,0,0],a=[1,0,0],b=[0,1,0],f=box(s,a,b);
  assert(!crossesSeam(f,box(s,[0,1,-1],[-1,0,1])));
  assert(crossesSeam(f,box(s,[1,1,-1],[1,1,1])));
  assert(!crossesSeam(f,box(s,a,[0,-1,0])));
  assert(crossesSeam(f,box(s,a,[.5,.6,0])));
  assert(!crossesSeam(f,box(s,[-1,.1,0],[0,-1,0])));
  assert(crossesSeam(f,box(s,[1,.1,0],[0,2,0])));
}
const groups=new WeakMap();
function inspect(rig,side,row,details){
  const {template:{P:q,I},ranges,P,N}=rig;
  if(!groups.has(rig)){
    const data=[];
    for(let j=0;j<2;j++){
      const upper=ranges['upper'+j],lower=ranges['lower'+j];
      const ring=(range,z)=>{
        const tab=new Map();
        for(let i=range.from;i<range.to;i+=3)if(abs(q[i+2]-z)<1e-5)
          tab.set(q[i]+' '+q[i+1],i);
        return tab;
      };
      const a=ring(upper,-1.105),b=ring(lower,0);
      const high=[],low=[];
      for(let k=0;k<I.length;k+=3){
        const i=3*I[k],indices=[i,3*I[k+1],3*I[k+2]];
        if(i>=upper.from&&i<upper.to)high.push(indices);
        if(i>=lower.from&&i<lower.to)low.push(indices);
      }
      assert(high.length&&low.length);
      data.push({a,b,high,low});
    }
    groups.set(rig,data);
  }
  const {a,b,high,low}=groups.get(rig)[side];
  const xyz=(i,p=P)=>[p[i],p[i+1],p[i+2]];
  if(a.size<6||a.size!==b.size)row.open++;
  for(const [key,v] of a){
    if(!b.has(key)){row.open++;continue;}
    const w=b.get(key);
    row.seams++;
    row.gap=max(row.gap,delta(xyz(v),xyz(w)));
    row.normal=max(row.normal,delta(xyz(v,N),xyz(w,N)));
  }
  const face=([u,v,w])=>box(xyz(u),xyz(v),xyz(w));
  const shell=tree(high.map(face));
  for(const tri of low){
    const f=face(tri);query(shell,f,g=>{
      if(!crossesSeam(f,g)){row.touch++;return;}
      row.cuts++;
      row.first??={...details,side,f:[f.a,f.b,f.c],g:[g.a,g.b,g.c]};
    });
  }
  row.arms++;
}
for(const i of selection){
  const id=ids[i];
  const row={id,poses:0,arms:0,seams:0,open:0,gap:0,normal:0,cuts:0,touch:0};rows.push(row);
  for(const season of (full?['summer','winter']:['summer']))
    for(const d of (full?[2.434,8.146]:[2.434]))
      for(const [kind,turn]of Object.entries(plans))for(let j=0;j<count;j++){
        const t=kind==='hello'?j*1.749/count:.513+j*.219;
        const ang=.371*sin(j*.193),player={u:d*sin(ang),v:d*cos(ang),z:0};
        const eye=[player.u,player.v,5.999];
        const actor={...turn,meet:kind==='hello'?{eye,gaze:1,feet:[0,0],lift:[0,0],weight:1}:null};
        const {rig}=draw(i,t,actor,{season,player,remote:kind!=='hello'});
        row.poses++;
        for(let k=0;k<2;k++)inspect(rig,k,row,{kind,t,season,d});
      }
  if(row.open||row.gap>1e-5||row.normal>1e-5||row.cuts)failed.push(id);
}
const sum=key=>rows.reduce((x,r)=>x+r[key],0);
const summary={poses:sum('poses'),arms:sum('arms'),seams:sum('seams'),maxGap:max(...rows.map(r=>r.gap)),
  maxNormal:max(...rows.map(r=>r.normal)),open:sum('open'),cuts:sum('cuts'),endpointOnly:sum('touch'),failed};
if(out){fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'seams.json'),JSON.stringify({summary,rows},null,2));}
console.log(summary);
if(!before)assert(!failed.length,'上下袖筒有裂缝或交面');
