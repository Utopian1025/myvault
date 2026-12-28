// 实际衣袖三角面与有限杆身的净空。局部坐标单位是角色高度。
// 沿杆轴把每个三角形裁在两个端面之间，再在径向截面上求到轴线的最短距离。
'use strict';
const maps=new WeakMap();
// torso 取所有未标为胳膊、袖、掌及各指的衣片，包括背包、围巾和靴。palm 只取掌，不取指。
const regions={sleeve:/^(?:sleeve|arm)[LR]$/,torso:/^(?!(?:sleeve|arm|paw|finger|thumb)[LR])/,
  palm:/^paw[LR]$/,palmL:/^pawL$/,palmR:/^pawR$/,digitsL:/^(?:fingerL|thumbL)/,digitsR:/^(?:fingerR|thumbR)/,
  digits:/^(?:finger|thumb)[LR]/,sleeveL:/^(?:sleeve|arm)L$/,sleeveR:/^(?:sleeve|arm)R$/};
function sleeves(t,part){
  let parts=maps.get(t);if(!parts){parts=new Map;maps.set(t,parts);}
  let data=parts.get(part);if(data)return data;
  if(!regions[part])throw Error('未知服装分区 '+part);
  const raw=[],ix=[],seen=new Map,mask=t.slots.map(x=>regions[part].test(x));
  for(let i=0;i<t.I.length;i+=3){
    if(!mask[t.muscle[t.I[i]]]&&!mask[t.muscle[t.I[i+1]]]&&!mask[t.muscle[t.I[i+2]]])continue;
    for(let j=i;j<i+3;j++){
      const v=t.I[j];
      if(!seen.has(v)){seen.set(v,raw.length*3);raw.push(v*3);}
      ix.push(seen.get(v));
    }
  }
  if(!ix.length)throw Error('部位蒙皮失效 '+part);
  data={raw:Int32Array.from(raw),ix:Int32Array.from(ix),stream:new Float64Array(raw.length*3)};
  parts.set(part,data);
  return data;
}
function clipped(loop,z,k){
  const out=[];
  for(let i=0;i<loop.length;i++){
    const a=loop[i],b=loop[(i+1)%loop.length],da=(a[2]-z)*k,db=(b[2]-z)*k;
    if(da>=0)out.push(a);
    if(da*db<0){
      const f=da/(da-db);
      out.push([a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f,z]);
    }
  }
  return out;
}
function radial(loop){
  let pos=false,neg=false,dist=Infinity;
  for(let j=0;j<loop.length;j++){
    const a=loop[j],b=loop[(j+1)%loop.length];
    const c=a[0]*b[1]-a[1]*b[0];
    if(c>0)pos=true;
    if(c<0)neg=true;
    const dx=b[0]-a[0],dy=b[1]-a[1];
    const t=Math.max(0,Math.min(1,-(dx*a[0]+dy*a[1])/(dx*dx+dy*dy||1)));
    dist=Math.min(dist,(a[0]+dx*t)**2+(a[1]+dy*t)**2);
  }
  return pos!==neg&&loop.length>2?0:dist;
}
function shaft(m,{center,axis,radius,span:[lo,hi],part='sleeve'}){
  const {raw,ix,stream:q}=sleeves(m.t,part),p=m.P;
  const [a,b,c]=axis,r=Math.hypot(a,b);
  if(!(lo<hi&&radius>0&&Math.abs(Math.hypot(a,b,c)-1)<1e-5&&center.every(Number.isFinite)))throw Error('杆轴参数');
  const u=r?-b/r:1,v=r?a/r:0,ux=-c*v,uy=c*u,uz=a*v-b*u;
  for(let i=0;i<raw.length;i++){
    const j=raw[i],x=p[j]-center[0],y=p[j+1]-center[1],z=p[j+2]-center[2];
    q[3*i]=u*x+v*y;q[3*i+1]=ux*x+uy*y+uz*z;q[3*i+2]=a*x+b*y+c*z;
  }
  const point=i=>[q[i],q[i+1],q[i+2]];
  let d=Infinity,L=Infinity;
  for(let i=0;i<ix.length;i+=3){
    const j=ix[i],k=ix[i+1],l=ix[i+2],min=Math.min(q[j+2],q[k+2],q[l+2]),max=Math.max(q[j+2],q[k+2],q[l+2]);
    if(max<lo||min>hi)continue;
    if(Math.max(q[j],q[k],q[l]) < -L||Math.min(q[j],q[k],q[l])>L||
      Math.max(q[j+1],q[k+1],q[l+1]) < -L||Math.min(q[j+1],q[k+1],q[l+1])>L)continue;
    let loop=[point(j),point(k),point(l)];
    if(min<lo)loop=clipped(loop,lo,1);
    if(max>hi)loop=clipped(loop,hi,-1);
    const n=radial(loop);
    if(n<d){d=n;L=Math.sqrt(d);if(!d)break;}
  }
  return L-radius;
}
module.exports=shaft;
