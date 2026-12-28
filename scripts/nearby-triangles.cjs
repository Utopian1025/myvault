// CPU 净空检查。对地形和最终蒙皮后的实物网格使用同一套三角面坐标。
// 以高度单位折算包围盒跨度，先按最长轴分层，再逐边检查穿面。端点接触不算穿入。
'use strict';
const K=2.83/1.155;
function segment(p,q,v,b,c){
  const dx=q[0]-p[0],dy=q[1]-p[1],dz=q[2]-p[2];
  const x=b[0]-v[0],y=b[1]-v[1],z1=b[2]-v[2];
  const X=c[0]-v[0],Y=c[1]-v[1],Z=c[2]-v[2];
  const hx=dy*Z-dz*Y,hy=dz*X-dx*Z,hz=dx*Y-dy*X;
  const det=x*hx+y*hy+z1*hz;if(Math.abs(det)<1e-14)return false;
  const sx=p[0]-v[0],sy=p[1]-v[1],sz=p[2]-v[2];
  const u=(sx*hx+sy*hy+sz*hz)/det;
  if(u<0||u>1)return false;
  const a=sy*z1-sz*y,b1=sz*x-sx*z1,c1=sx*y-sy*x;
  const w=(dx*a+dy*b1+dz*c1)/det;
  if(w<0||w+u>1)return false;
  const t=(X*a+Y*b1+Z*c1)/det;return t>1e-7&&t<.9999999;
}
function hit(a,b,c,p,q,r){return segment(a,b,p,q,r)||segment(b,c,p,q,r)||segment(c,a,p,q,r)||segment(p,q,a,b,c)||segment(q,r,a,b,c)||segment(r,p,a,b,c);}
function box(a,b,c){
  return {a,b,c,x:Math.min(a[0],b[0],c[0]),y:Math.min(a[1],b[1],c[1]),z:Math.min(a[2],b[2],c[2]),
  X:Math.max(a[0],b[0],c[0]),Y:Math.max(a[1],b[1],c[1]),Z:Math.max(a[2],b[2],c[2])};
}
function tree(items){
  const n={x:Infinity,y:Infinity,z:Infinity,X:-Infinity,Y:-Infinity,Z:-Infinity};
  for(const q of items){
    n.x=Math.min(n.x,q.x);n.y=Math.min(n.y,q.y);n.z=Math.min(n.z,q.z);n.X=Math.max(n.X,q.X);n.Y=Math.max(n.Y,q.Y);n.Z=Math.max(n.Z,q.Z);
  }
  if(items.length<7)n.items=items;
  else{
    const sizes=[n.X-n.x,n.Y-n.y,(n.Z-n.z)/K],i=sizes.indexOf(Math.max(...sizes));
    const lo='xyz'[i],hi='XYZ'[i];items.sort((a,b)=>a[lo]+a[hi]-b[lo]-b[hi]);
    n.left=tree(items.slice(0,items.length>>1));n.right=tree(items.slice(items.length>>1));
  }
  return n;
}
const out=(a,b)=>a.x>b.X||a.y>b.Y||a.z>b.Z||a.X<b.x||a.Y<b.y||a.Z<b.z;
function query(node,v,visit){
  if(out(node,v))return;
  if(node.items){for(const q of node.items)if(!out(q,v)&&hit(v.a,v.b,v.c,q.a,q.b,q.c))visit(q);}
  else{query(node.left,v,visit);query(node.right,v,visit);}
}
module.exports={hit,tree,box,query};
