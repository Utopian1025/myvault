// 给杯耳、笔杆和书页重放用。查询角色实模顶点到器物三角面的距离，不用握点代替手指。
'use strict';
const {min,max}=Math;
const marks=new WeakMap();

function regions(t){
  let groups=marks.get(t);
  if(groups)return groups;
  groups=[[],[]];
  for(let j=0;j<t.muscle.length;j++){
    const slot=t.slots[t.muscle[j]],m=/^(finger|thumb|paw|sleeve|arm)([LR])/.exec(slot);
    if(!m)continue;
    const group=groups[m[2]==='R'?1:0];
    if(group.at(-1)?.name!==slot)group.push({name:slot,begin:j*3,end:0,sleeve:m[1]==='sleeve'||m[1]==='arm'});
    group.at(-1).end=(j+1)*3;
  }
  marks.set(t,groups);
  return groups;
}

function local(o){
 const {at:c,transform:{k:s,r:R},scale}=o,k=s*scale;
 return (p,j=0)=>{
   const X=(p[j+1]-c[1])/k,Y=(p[j+2]-c[2])/k,Z=(p[j]-c[0])/k;
   return [R[0]*X+R[1]*Y+R[2]*Z,R[3]*X+R[4]*Y+R[5]*Z,R[6]*X+R[7]*Y+R[8]*Z];
 };
}

function edge(x,y,z,a,b,c){
  const len=a*a+b*b+c*c;
  const t=len>1e-20?max(0,min(1,(x*a+y*b+z*c)/len)):0;
  x-=t*a;y-=t*b;z-=t*c;
  return x*x+y*y+z*z;
}
const tables=new WeakMap();
function facets(g,part){
  let byPart=tables.get(g);
  if(!byPart)tables.set(g,byPart=new Map());
  if(byPart.has(part))return byPart.get(part);
  const facets=[],{I,P}=g;
  for(let i=0;i<I.length;i+=3){
    const a=3*I[i],b=3*I[i+1],c=3*I[i+2];
    const x=P[a],y=P[a+1],z=P[a+2],A=P[b],B=P[b+1],C=P[b+2],D=P[c],E=P[c+1],F=P[c+2];
    if(part==='left'&&max(x,A,D)>-.588||part==='right'&&min(x,A,D)<.685)continue;
    if(part==='shaft'&&(max(y,B,E)<.628||min(y,B,E)>1.232))continue;
    const X=A-x,Y=B-y,Z=C-z,U=D-x,V=E-y,W=F-z;
    const L=Y*W-Z*V,M=Z*U-X*W,N=X*V-Y*U,k=L*L+M*M+N*N;
    if(k<1e-18)continue;
    facets.push({x,y,z,X,Y,Z,U,V,W,L,M,N,k,l:min(x,A,D),r:max(x,A,D),u:min(y,B,E),v:max(y,B,E),p:min(z,C,F),q:max(z,C,F)});
  }
  if(!facets.length)throw Error('没有可测的三角面 '+part);
  byPart.set(part,facets);
  return facets;
}
// 搜索上限以器具局部尺寸计。小片残余食物体积很小时，调用方要显式扩大采样半径。
function surface(o,part,radius=.5){
  const tf=local(o),all=facets(o.shape,part),s=o.scale*o.transform.k;
  return function sample(p,j=0){
    const [a,b,c]=tf(p,j);
    let d=radius,d2=d*d;
    for(const t of all){
      if(a<t.l-d||a>t.r+d||b<t.u-d||b>t.v+d||c<t.p-d||c>t.q+d)continue;
      const x=a-t.x,y=b-t.y,z=c-t.z;
      const {X,Y,Z,U,V,W,L,M,N,k}=t;
      const r=(y*W-z*V)*L+(z*U-x*W)*M+(x*V-y*U)*N;
      const h=(Y*z-Z*y)*L+(Z*x-X*z)*M+(X*y-Y*x)*N;
      const e=x*L+y*M+z*N;
      const cur=r>=0&&h>=0&&r+h<=k?e*e/k:min(edge(x,y,z,X,Y,Z),edge(x,y,z,U,V,W),edge(x-X,y-Y,z-Z,U-X,V-Y,W-Z));
      if(cur<d2){d2=cur;d=Math.sqrt(cur);}
    }
    return d*s;
  };
}
function fingers(m,side,probe){
  let hand=Infinity,paw=Infinity,thumb=Infinity,digits=Infinity,sleeve=Infinity;
  for(const r of regions(m.t)[side]){
    let d=Infinity;
    for(let j=r.begin;j<r.end;j+=3)d=min(d,probe(m.P,j));
    if(r.sleeve){sleeve=min(sleeve,d);continue;}
    if(r.name.startsWith('thumb'))thumb=min(thumb,d);
    else if(r.name.startsWith('finger'))digits=min(digits,d);
    else paw=min(paw,d);
    hand=min(hand,d);
  }
  return {hand,paw,thumb,digits,sleeve};
}
module.exports={regions,local,surface,fingers};
