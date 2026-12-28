// node scripts/test-tide-stop-joins.cjs [--dense] [--approach]
// 检查外露的铁件、行李、屋面、舱与井之间有没有真的接合。湿苔、站徽浮雕和面料也参加，
// 容差按水平格折算到三轴。此项只查悬空，人体碰撞与露出屋面另由相邻两项检查。
'use strict';
require('node:os').setPriority(16);
const assert=require('node:assert/strict'),path=require('node:path');
const fs=require('node:fs'),vm=require('node:vm'),P={},ctx=vm.createContext({window:{PP:P}});
for(const n of ['isle3d','airways','tideway','tideStop','tideMarks','tideBridge'])vm.runInContext(fs.readFileSync(path.join(__dirname,'../renderer/js/'+n+'.js'),'utf8'),ctx);
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],clamp=t=>Math.min(1,Math.max(0,t));
const H=2.83/1.155,TOL=.009,eps=TOL*TOL;
// 先在另一面的法线方向取线段的最近点，再用有向边判断是否落在三角形内。
function incident(a,b,t){
  const v=sub(b,a),w=sub(a,t.V[0]),n=t.n;
  const d=dot(n,w),dv=dot(n,v);
  const f=Math.abs(dv)>1e-12?clamp(-d/dv):0;
  if(Math.abs(d+f*dv)>TOL)return false;
  for(let i=0;i<3;i++){
    const q=dot(t.N[i],sub(a,t.V[i]))+f*dot(t.N[i],v);
    if(q<-1e-8)return false;
  }
  return true;
}
// 两条边的有限线段距离也要测。装饰线和柱棱常常只从一侧擦到。
function near(a,b,c,d){
  const u=sub(b,a),v=sub(d,c),w=sub(a,c),A=dot(u,u),B=dot(u,v),C=dot(v,v),D=dot(u,w),E=dot(v,w);
  const det=A*C-B*B;
  let p=det>1e-11?clamp((B*E-C*D)/det):0;
  const q=clamp((B*p+E)/(C||1));p=clamp((B*q-D)/(A||1));
  const x=w[0]+p*u[0]-q*v[0],y=w[1]+p*u[1]-q*v[1],z=w[2]+p*u[2]-q*v[2];
  return x*x+y*y+z*z<=eps;
}
function hit(a,b){
  for(let k=0;k<3;k++)if(a.L[k]>b.R[k]+TOL||b.L[k]>a.R[k]+TOL)return false;
  for(let i=0;i<3;i++)if(incident(a.V[i],a.V[(i+1)%3],b)||incident(b.V[i],b.V[(i+1)%3],a))return true;
  for(let i=0;i<3;i++)for(let j=0;j<3;j++)if(near(a.V[i],a.V[(i+1)%3],b.V[j],b.V[(j+1)%3]))return true;
  return false;
}
const checks=[],errors=[];
function inspect(key,m){
  const ts=[],parent=[];
  function root(i){while(i!==parent[i]){parent[i]=parent[parent[i]];i=parent[i];}return i;}
  function join(i,j){const a=root(i),b=root(j);if(a!==b)parent[b]=a;}
  // 先合并共顶点的面，再按实际空间索引检查不同零件的表面距离。
  const seen=new Map(),cells=new Map(),mat=Object.fromEntries(Object.entries(P.g3.MAT).map(([k,v])=>[v,k]));
  for(let j=0;j<m.p.length;j+=9){
    const V=[],idx=j/9;
    parent.push(idx);
    for(let k=j;k<j+9;k+=3){
      const p=[m.p[k],m.p[k+1],m.p[k+2]/H];V.push(p);
      const v=p.map(x=>Math.round(1e4*x)).join(',');
      if(seen.has(v))join(seen.get(v),idx);else seen.set(v,idx);
    }
    const t={V,L:[0,1,2].map(k=>Math.min(V[0][k],V[1][k],V[2][k])),R:[0,1,2].map(k=>Math.max(V[0][k],V[1][k],V[2][k]))};
    const n=cross(sub(V[1],V[0]),sub(V[2],V[0])),mag=Math.hypot(...n)||1;
    t.n=n.map(x=>x/mag);t.N=[0,1,2].map(i=>cross(t.n,sub(V[(i+1)%3],V[i])));
    ts.push(t);
  }
  for(let j=0;j<ts.length;j++){
    const t=ts[j],low=t.L.map(x=>Math.floor((x-TOL)*2.5)),high=t.R.map(x=>Math.floor((x+TOL)*2.5));
    for(let x=low[0];x<=high[0];x++)for(let y=low[1];y<=high[1];y++)for(let z=low[2];z<=high[2];z++){
      const cell=(x*128+y)*256+z;
      if(!cells.has(cell))cells.set(cell,[]);
      const pool=cells.get(cell);
      for(const i of pool){
        if(ts[i].done===j||root(i)===root(j))continue;ts[i].done=j;
        if(hit(ts[i],t))join(j,i);
      }
      pool.push(j);
    }
  }
  const lumps=new Map();
  for(let i=0;i<ts.length;i++){
    const r=root(i);if(!lumps.has(r))lumps.set(r,[]);lumps.get(r).push(i);
  }
  const groups=[...lumps.values()].sort((a,b)=>b.length-a.length);
  const extras=groups.slice(1,12).map(g=>{
    const i=g[0],p=ts[i].V[0];
    return {size:g.length,i,material:mat[m.m[i*3]&31],at:[p[0],p[1],p[2]*H].map(n=>+n.toFixed(4))};
  });
  checks.push({key,tri:ts.length,parts:groups.length});
  if(groups.length!==1)errors.push({key,extras});
}
const dense=process.argv.includes('--dense'),approach=process.argv.includes('--approach'),D=2.85;
for(const {key,height,flat} of P.TIDEWAY.stops){
  for(const snow of dense?[false,true]:[false]){
    const opts={height,season:snow?'winter':'summer',snow,side:snow?-1:1};
    for(const lod of [0,1])inspect(key+'/'+opts.season+'/bridge/'+lod,P.TIDE_BRIDGE.make(P.TIDEWAY.stop(key),{snow,lod}));
    if(approach)continue;
    const station=P.TIDESTOP.mesh(key,opts);
    if(dense)inspect(key+'/'+opts.season+'/waiting',P.TIDESTOP.mesh(key,{...opts,lod:1}));
    if(flat){inspect(key+'/'+opts.season+'/pavilion',station);continue;}
    const above=(D+height)*.5;
    const poses=dense?[[height,1,0],[height,.365,0],[above,0,0],[D,0,.79],[D,0,1]]:[[above,0,0]];
    for(const [z,topOpen,bottomOpen] of poses){
      const cab=P.TIDESTOP.cage(key,{...opts,z,topOpen,bottomOpen});
      inspect([key,opts.season,z,topOpen,bottomOpen].join('/'),{p:station.p.concat(cab.p),m:station.m.concat(cab.m)});
    }
  }
}
for(const name of ['entry','sound','end'])for(const lod of [0,1])inspect(name+'/'+lod,P.TIDEMARKS.mesh(name,1,lod));
const triangles=checks.reduce((n,c)=>n+c.tri,0);
console.log(JSON.stringify({dense,tolerance:TOL,total:checks.length,triangles,errors}));
assert.equal(checks.length,(approach?0:dense?56:6)+(dense?24:12)+6);
assert.equal(errors.length,0,'有零件离开了主体');
