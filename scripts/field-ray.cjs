// 检查从真实出发点到指定落点的三角面穿插。忽略水和玻璃，可给动态对象排除自己的顶点区间。
'use strict';
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const cross=(a,b)=>[a[1]*b[2]-b[1]*a[2],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
function near(m,eye,q,source){
  const list=[],p=m.p,mat=m.m;
  const a=eye.map((x,i)=>Math.min(x,q[i])-1.92),b=eye.map((x,i)=>Math.max(x,q[i])+1.92);
  for(let j=0;j<p.length;j+=9){
    const i=j/3,k=mat[i]%32;
    if(k===10||k===29||k===22||k===5)continue;
    if(p[j]<a[0]&&p[j+3]<a[0]&&p[j+6]<a[0]||p[j]>b[0]&&p[j+3]>b[0]&&p[j+6]>b[0]||
      p[j+1]<a[1]&&p[j+4]<a[1]&&p[j+7]<a[1]||p[j+1]>b[1]&&p[j+4]>b[1]&&p[j+7]>b[1]||
      p[j+2]<a[2]&&p[j+5]<a[2]&&p[j+8]<a[2])continue;
    const A=[p[j],p[j+1],p[j+2]],B=[p[j+3],p[j+4],p[j+5]],C=[p[j+6],p[j+7],p[j+8]];
    list.push({j,k,source,A,d:sub(eye,A),e:sub(B,A),f:sub(C,A)});
  }
  return list;
}
function first(list,eye,fish){
  const dir=sub(fish.at,eye);
  let hit=null,min=1;
  for(const t of list){
    if(t.source==='live'&&t.j>=fish.start&&t.j<fish.end)continue;
    const p=cross(dir,t.f),det=dot(t.e,p);
    if(Math.abs(det)<1e-10)continue;
    const u=dot(t.d,p)/det;
    if(u<0||u>1)continue;
    const q=cross(t.d,t.e),v=dot(dir,q)/det;
    if(v<0||u+v>1)continue;
    const z=dot(t.f,q)/det;
    if(z<0||z>=min)continue;
    min=z;hit=t;
  }
  return hit;
}

module.exports={near,first};
