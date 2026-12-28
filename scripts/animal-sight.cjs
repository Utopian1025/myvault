// 校验真实主角三角网格是否挡住了观察对象。Node 场景采样、Edge 实际拾取共用。
'use strict';
module.exports=function project(P,f,c){
  const {hypot,min,max,abs,cos,sin}=Math,K=2.83/1.155;
  const round=x=>+x.toFixed(4);
  const m=new P.g3.Mesh();
  if(!f._hero||!f.bankAim||!P.PROTAGONIST.draw(m,f.p,f._hero,false)||!m.p.length)throw Error('未取得真实第三人称网格或瞄准点');
  // 以动物为中心对三角形做透视投影。只检查位于相机与目标之间的身体。
  const p=m.p,u=cos(c.yaw),v=sin(c.yaw),a=cos(c.pitch),b=sin(c.pitch);
  const [x,y,z]=c.eye,H=f.bankAim,far=hypot(x-H.x,y-H.y,(z-H.z)/K);
  let covered=0,gap=Infinity,count=0;
  const U=[],V=[];
  for(let i=0;i<p.length;i+=9){
    let inFront=true;
    for(let j=0;j<3;j++){
      const n=i+j*3,dx=p[n]-x,dy=p[n+1]-y,dz=(p[n+2]-z)/K;
      const along=dx*u+dy*v,d=a*along+b*dz;
      if(d<.01||d>far){inFront=false;break;}
      U[j]=(dy*u-dx*v)/d;V[j]=(dz*a-along*b)/d;
    }
    if(!inFront)continue;
    count++;
    // 对每条线段求准星到边缘的精确投影距离。长边横过准星时只看顶点会严重高估余量。
    for(let j=0;j<3;j++){
      const n=(j+1)%3,x=U[j],y=V[j],dx=U[n]-x,dy=V[n]-y;
      const k=max(0,min(1,-(x*dx+y*dy)/(dx*dx+dy*dy||1)));
      gap=min(gap,hypot(x+dx*k,y+dy*k));
    }
    const r=U[0]*V[1]-V[0]*U[1],s=U[1]*V[2]-V[1]*U[2],t=U[2]*V[0]-V[2]*U[0];
    if(abs(r+s+t)>1e-10&&min(r*s,s*t,t*r)>=0)covered++;
  }
  return {covered,gap:covered?0:round(gap),triangles:count};
};
