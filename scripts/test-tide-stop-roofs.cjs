// node scripts/test-tide-stop-roofs.cjs
// 逐面检查椽子、立柱和拉杆在实际三角形屋面以下。篷布有下垂、玻璃棚有抬升，
// 不能假定各站都和同一块平直屋顶等高。仅对离线沙盒加观测点，游戏不保留测试数据。
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const P={},ctx=vm.createContext({window:{PP:P}});
const read=n=>fs.readFileSync(path.join(__dirname,'../renderer/js/'+n+'.js'),'utf8');
for(const n of ['isle3d','airways','tideway'])vm.runInContext(read(n),ctx);
const hook='  P.TIDESTOP=';
const probe=String.raw`
  let gable=null;
  const makeRoof=roof;
  roof=(k,x,X,y,Y,z,h,bay,small,low)=>{
    const before=k.m.p.length;
    const f=makeRoof(k,x,X,y,Y,z,h,bay,small,low);
    if(!low)gable={x,X,y,Y,z,before,after:k.m.p.length,p:k.m.p,f,n:small?6:12,m:small?10:12};
    return f;
  };
  P.probeRoof=(id,wing,H,cold)=>{
    gable=null;
    const k=kit(id,{height:H,season:cold?'winter':'summer',snow:cold},dock);
    if(wing){
      const f=shade(k,wing<0),n=wing<0?8:24,m=wing<0?4:10;
      return {p:k.m.p,f,n,m,after:k.support};
    }
    if(H===D)pavilion(k);else tower(k);
    return gable;
  };
`;
vm.runInContext(read('tideStop').replace('    // 柱后置','    k.support=k.m.p.length;\n    // 柱后置').replace(hook,probe+hook),ctx);
const sample={tested:0,trusses:0,high:0,worst:[]};
for(const {key,height} of P.TIDEWAY.stops)for(const wing of [-1,0,1])for(const cold of [false,true]){
  const {x,X,y,Y,z,before,after,p,f,n,m}=P.probeRoof(key,wing,height,cold);
  if(wing){
    assert(after>0&&after<p.length);
    const faces=[];
    function face(A,B,C){
      const x=B[0]-A[0],y=B[1]-A[1],a=C[0]-A[0],b=C[1]-A[1],D=x*b-y*a;
      assert(D>.0001,key+' 顶面翻折');
      faces.push([A,x,y,a,b,D,B[2]-A[2],C[2]-A[2],Math.min(A[0],B[0],C[0]),Math.max(A[0],B[0],C[0])]);
    }
    for(let i=0;i<n;i++)for(let j=0;j<m;j++){
      const A=f(i/n,j/m),B=f((i+1)/n,j/m),C=f((i+1)/n,(j+1)/m),E=f(i/n,(j+1)/m);
      face(A,B,C);face(A,C,E);
    }
    // 四角可能被风拉斜，按实际三角形在平面上的重心坐标反求顶高。
    let hits=0,worst=0,sampled=0,example;
    function test(u,v,h){
      for(const [A,x,y,a,b,D,t,r,l,R]of faces){
        if(u<l-1e-7||u>R+1e-7)continue;
        const q=u-A[0],z=v-A[1],g=(q*b-z*a)/D,d=(x*z-y*q)/D;
        if(g< -1e-7||d< -1e-7||g+d>1.0000001)continue;
        const roof=A[2]+g*t+d*r,gap=h-roof;
        sampled++;
        if(gap>.013){
          sample.high++;hits++;
          if(gap>worst){worst=gap;example=[u,v,h,roof].map(q=>+q.toFixed(4));}
        }
        return;
      }
    }
    for(let j=after;j<p.length;j+=9)for(let k=0;k<3;k++){
      const a=j+3*k,b=j+3*((k+1)%3);
      if(Math.max(p[a+2],p[b+2])<12)continue;
      for(let e=0;e<5;e++){
        const t=e*.2;
        test(p[a]*(1-t)+p[b]*t,p[a+1]*(1-t)+p[b+1]*t,p[a+2]*(1-t)+p[b+2]*t);
      }
    }
    assert(sampled>100,'漏测 '+key+wing);
    if(hits&&!cold)sample.worst.push({key,wing,hits,worst:+worst.toFixed(4),example});
    sample.trusses++;sample.tested+=sampled;
    continue;
  }
  assert(before<after&&after<p.length);
  const h=Array.from({length:n+1},(_,i)=>Array.from({length:m+1},(_,j)=>f(i/n,2*j/m-1)[2]));
  let hits=0,worst=0,example;
  function test(u,v,t){
    if(u<x||u>X||v<y||v>Y||t<z-1.71)return;
    const a=(u-x)/(X-x)*n,b=(v-y)/(Y-y)*m;
    const i=Math.min(n-1,Math.floor(a)),j=Math.min(m-1,Math.floor(b)),r=a-i,s=b-j;
    // G.Mesh.quad 的对角线从左下至右上。
    const surface=h[i][j]*(1-Math.max(r,s))+h[i+1][j+1]*Math.min(r,s)
      +(r>s?h[i+1][j]*(r-s):h[i][j+1]*(s-r));
    sample.tested++;
    const gap=t-surface;
    if(gap>.013){
      sample.high++;hits++;
      if(gap>worst){worst=gap;example=[u,v,t,surface].map(q=>+q.toFixed(4));}
    }
  }
  for(let i=0;i<p.length;i+=9){
    if(i>=before&&i<after)continue;
    if(Math.max(p[i+2],p[i+5],p[i+8])<z-1.71)continue;
    for(let j=0;j<3;j++){
      const a=i+j*3,b=i+(j+1)%3*3;
      for(let k=0;k<4;k++){
        const t=k/4;
        test(p[a]*(1-t)+p[b]*t,p[a+1]*(1-t)+p[b+1]*t,p[a+2]*(1-t)+p[b+2]*t);
      }
    }
  }
  if(hits&&!cold)sample.worst.push({key,wing,hits,worst:+worst.toFixed(4),example});
  sample.trusses++;
}
console.log(JSON.stringify(sample));
assert(sample.tested>20000&&sample.trusses===36&&!sample.high,'屋面外有裸露的椽架或支柱');
