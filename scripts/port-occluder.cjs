// 检查从真实眼位到交互点的线段。限制在两者之间，支持场景内的分离批次和带工具的动作。
'use strict';
const assert=require('node:assert/strict'),{hypot,max,min,abs}=Math,K=2.83/1.155;
const U=new Float64Array(36000),V=new Float64Array(36000),W=new Float64Array(36000);
function occluder(rig,batches,eye,target){
  const ux=target[0]-eye[0],uy=target[1]-eye[1],uz=(target[2]-eye[2])/K;
  const h=hypot(ux,uy),dx=ux/h,dy=uy/h,k=uz/h;
  for(const {tpl,pos} of batches){
    assert(pos.length<U.length*3);
    let hi=-Infinity,lo=Infinity;
    for(let i=0,n=0;i<pos.length;i+=3,n++){
      const x=pos[i]-eye[0],y=pos[i+1]-eye[1],z=(pos[i+2]-eye[2])/K;
      U[n]=y*dx-x*dy;
      W[n]=x*dx+y*dy;
      V[n]=z-k*W[n];
      if(W[n]>.01){hi=max(hi,U[n]);lo=min(lo,U[n]);}
    }
    if(hi<0||lo>0)continue;
    const I=tpl.I;
    for(let j=0;j<I.length;j+=3){
      const a=I[j],b=I[j+1],c=I[j+2];
      if(max(U[a],U[b],U[c])<0||min(U[a],U[b],U[c])>0||max(V[a],V[b],V[c])<0||min(V[a],V[b],V[c])>0)continue;
      const p=U[a]*V[b]-V[a]*U[b],q=U[b]*V[c]-V[b]*U[c],r=U[c]*V[a]-V[c]*U[a];
      if(min(p,q,r)<0&&max(p,q,r)>0||abs(p+q+r)<1e-12)continue;
      const d=(p*W[c]+q*W[a]+r*W[b])/(p+q+r);
      if(d<.015||d>=h-.015)continue;
      const part=tpl===rig.template?Object.keys(rig.ranges).find(key=>a*3>=rig.ranges[key].from&&a*3<rig.ranges[key].to):'tool';
      return {part:part||'body',d:+d.toFixed(4)};
    }
  }
}
module.exports=occluder;
