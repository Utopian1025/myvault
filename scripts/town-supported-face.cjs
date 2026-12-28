// 查询港镇真实绘制网格。返回步高范围内最上方与最接近指定高度的两个三角面高度。
'use strict';
const {abs,max,min,floor}=Math;
function geometry(mesh){
  const p=mesh.p,grid=new Map();
  for(let i=0;i<p.length;i+=9){
    const x0=p[i],y0=p[i+1],z0=p[i+2],x1=p[i+3],y1=p[i+4],x2=p[i+6],y2=p[i+7];
    const denominator=(y1-y2)*(x0-x2)+(x2-x1)*(y0-y2);
    if(abs(denominator)<1e-10||max(z0,p[i+5],p[i+8])<-1)continue;
    const first=floor(min(x0,x1,x2)),last=floor(max(x0,x1,x2));
    for(let x=first;x<=last;x++)for(let y=floor(min(y0,y1,y2));y<=floor(max(y0,y1,y2));y++){
      const key=x*512+y;
      if(!grid.has(key))grid.set(key,[]);
      grid.get(key).push(i);
    }
  }
  return (x,y,h,rise=.372,depth=1.343)=>{
    let z=-Infinity,id=-1,near=-Infinity;
    for(const i of grid.get(floor(x)*512+floor(y))||[]){
      const x0=p[i],y0=p[i+1],z0=p[i+2],x1=p[i+3],y1=p[i+4],x2=p[i+6],y2=p[i+7];
      const den=(y1-y2)*(x0-x2)+(x2-x1)*(y0-y2);
      const a=((y1-y2)*(x-x2)+(x2-x1)*(y-y2))/den;
      const b=((y2-y0)*(x-x2)+(x0-x2)*(y-y2))/den;
      const c=1-a-b;
      if(min(a,b,c)<-1e-7)continue;
      const t=z0*a+p[i+5]*b+p[i+8]*c;
      if(t>h+rise||t<h-depth)continue;
      if(t>z){z=t;id=i/9;}
      if(abs(t-h)<abs(near-h))near=t;
    }
    return {z,id,near,mat:mesh.m[id*3]&31,pk:mesh.m[id*3]>>5};
  };
}
module.exports=geometry;
