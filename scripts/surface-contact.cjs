// 地形和道具共用三角面接触检查。p 按地形的横向格、竖向高度单位传入。
'use strict';
const assert=require('node:assert/strict');
const K=2.83/1.155;
const delta=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a];
const dot=([x,y,z],[a,b,c])=>x*a+y*b+z*c;
function face(p,i){
  const at=j=>[p[j],p[j+1],p[j+2]/K],a=at(i),b=at(i+3),c=at(i+6);
  const sides=[delta(a,b),delta(b,c),delta(c,a)],normal=cross(sides[0],sides[1]);
  return {i:i/9,a,b,c,sides,normal,x:Math.min(a[0],b[0],c[0]),y:Math.min(a[1],b[1],c[1]),z:Math.min(a[2],b[2],c[2]),
    X:Math.max(a[0],b[0],c[0]),Y:Math.max(a[1],b[1],c[1]),Z:Math.max(a[2],b[2],c[2])};
}
function touches(l,r,e){
  const sep=v=>{
    const ll=dot(v,v);
    if(ll<1e-21)return false;
    const a=dot(v,l.a),b=dot(v,l.b),c=dot(v,l.c),d=dot(v,r.a),f=dot(v,r.b),g=dot(v,r.c);
    const gap=e*Math.sqrt(ll);
    return Math.max(a,b,c)<Math.min(d,f,g)-gap||Math.max(d,f,g)<Math.min(a,b,c)-gap;
  };
  if(sep(l.normal)||sep(r.normal))return false;
  for(const a of l.sides){
    if(sep(cross(a,l.normal)))return false;
    for(const b of r.sides)if(sep(cross(a,b)))return false;
  }
  return !r.sides.some(b=>sep(cross(b,r.normal)));
}
function detached(p,e=.047){
  const n=p.length/9,floor=n,groups=new Uint32Array(n+1),rank=new Uint32Array(n+1),faces=[];
  for(let i=0;i<=n;i++)groups[i]=i;
  function root(a){
    while(a!==groups[a]){
      groups[a]=groups[groups[a]];
      a=groups[a];
    }
    return a;
  }
  function join(a,b){
    a=root(a);b=root(b);
    if(rank[a]<rank[b])groups[a]=b;
    else{groups[b]=a;if(rank[a]===rank[b])rank[a]++}
  }
  for(let i=0;i<p.length;i+=9){
    const f=face(p,i);
    if(f.z<.082)join(floor,f.i);
    faces.push(f);
  }
  faces.sort((a,b)=>a.x-b.x);
  for(let i=0;i<faces.length;i++){
    const a=faces[i];
    for(let j=i+1;j<faces.length;j++){
      const b=faces[j];
      if(b.x>a.X+e)break;
      if(b.y>a.Y+e||a.y>b.Y+e||b.z>a.Z+e||a.z>b.Z+e)continue;
      if(root(a.i)!==root(b.i)&&touches(a,b,e))join(a.i,b.i);
    }
  }
  const free=new Map();
  for(const f of faces){
    const r=root(f.i);
    if(r===root(floor))continue;
    const o=free.get(r)||{n:0,first:f.i,lo:[Infinity,Infinity,Infinity],hi:[-Infinity,-Infinity,-Infinity]};
    o.n++;o.first=Math.min(o.first,f.i);
    for(let j=0;j<3;j++){
      o.lo[j]=Math.min(o.lo[j],f.a[j],f.b[j],f.c[j]);
      o.hi[j]=Math.max(o.hi[j],f.a[j],f.b[j],f.c[j]);
    }
    free.set(r,o);
  }
  const round=([x,y,z])=>[x,y,z*K].map(x=>+x.toFixed(3));
  return [...free.values()].sort((a,b)=>b.n-a.n).map(o=>[o.n,o.first,round(o.lo),round(o.hi)]);
}
// 检查绘制后的蒙皮。收获物沿用正式的直接顶点流和索引批次，按首个顶点的骨骼归属标记手、袖及躯干。
// 同一对三角面只计一次。先按横向坐标分箱，包围盒近似相邻的面再作精确分离轴检查。
const overlap=(batch,props,epsilon=0)=>{
 const bins=new Map(),result=props.map(()=>({}));
 let top=-Infinity,bottom=Infinity,left=Infinity,right=-Infinity,near=Infinity,far=-Infinity;
 const packet=(q,i,a)=>{
   const {I}=q.t,p=q.p;
   for(let k=0;k<3;k++){
    const j=I[i+k]*3;
    a[3*k]=p[j];a[3*k+1]=p[j+1];a[3*k+2]=p[j+2];
   }
 };
 const a=new Float64Array(9),cell=x=>Math.floor(x*38);
 for(let k=0;k<props.length;k++){
  const q=props[k];
  for(let i=0;i<q.t.I.length;i+=3){
    packet(q,i,a);
    const t=face(a,0);t.k=k;t.last=-1;
    left=Math.min(t.x-epsilon,left);right=Math.max(t.X+epsilon,right);near=Math.min(t.y-epsilon,near);far=Math.max(t.Y+epsilon,far);
    bottom=Math.min(t.z-epsilon,bottom);top=Math.max(t.Z+epsilon,top);
    for(let x=cell(t.x-epsilon);x<=cell(t.X+epsilon);x++){
      if(!bins.has(x))bins.set(x,[]);
      bins.get(x).push(t);
    }
  }
 }
 for(let i=0;i<batch.t.I.length;i+=3){
  packet(batch,i,a);
  if(Math.max(a[0],a[3],a[6])<left||Math.min(a[0],a[3],a[6])>right||Math.max(a[1],a[4],a[7])<near||
    Math.min(a[1],a[4],a[7])>far||Math.max(a[2],a[5],a[8])<bottom*K||Math.min(a[2],a[5],a[8])>top*K)continue;
  const t=face(a,0),name=batch.t.slots?.[batch.t.muscle[batch.t.I[i]]]||'head';
  for(let x=cell(t.x);x<=cell(t.X);x++){
    const bucket=bins.get(x);if(!bucket)continue;
    for(const q of bucket){
      if(q.last===i||t.x>q.X+epsilon||t.X<q.x-epsilon||t.y>q.Y+epsilon||t.Y<q.y-epsilon||t.z>q.Z+epsilon||t.Z<q.z-epsilon)continue;
      q.last=i;
      if(touches(t,q,epsilon)){
        const g=result[q.k];g[name]=(g[name]||0)+1;
      }
    }
  }
 }
 return result;
};
function propBatches(a,d){
 const rest=[...d.batches];
 let offset=0;
 const parts=a.objects.map(({shape})=>{
  const i=rest.findIndex(b=>b.t.P===shape.P&&b.t.I===shape.I);
  if(i>=0)return rest.splice(i,1)[0];
  const p=d.m.p.slice(offset,offset+=shape.I.length*3);
  assert.equal(p.length,shape.I.length*3,'绘制流缺失');
  return {p,t:{I:Array.from({length:p.length/3},(_,n)=>n)}};
 });
 assert.equal(offset,d.m.p.length,'多余的器具');
 return parts;
}
module.exports={K,face,touches,detached,overlap,propBatches};
