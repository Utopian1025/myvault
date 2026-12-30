// node scripts/test-harbor-roofs.cjs [out]
// 只读实际建模器。逐瓦验有限法线，垂直投线找漏口，对 24 小时的钟针读取端点。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {P,load}=require('./isolated-castle.cjs')(),out=process.argv[2];
load('js/fort',s=>s.replace('  PP.FORT = {','  PP.FORT = { towerCrown,tideClock,clockwork,galleryTread,RINGS,'));
const F=P.FORT,G=P.g3;
const data={parts:[],clocks:0,points:0,issues:[]};
function check(m){
  const p=m.p,n=m.n;
  assert.equal(p.length,n.length);
  for(const ar of [m.p,m.n,m.c,m.m,m.w])assert(ar.every(Number.isFinite),'建模非有限值');
  let thin=0;
  for(let i=0;i<p.length;i+=9){
    const x=p[i+3]-p[i],y=p[i+4]-p[i+1],z=p[i+5]-p[i+2];
    const u=p[i+6]-p[i],v=p[i+7]-p[i+1],w=p[i+8]-p[i+2];
    if(Math.hypot(y*w-z*v,z*u-x*w,x*v-y*u)<1e-10)thin++;
  }
  return thin;
}
function cover(m,x,y,inner,outer,z){
  const B=Math.ceil(outer+.77),K=15,T=B*2*K;
  const p=m.p,H=new Float64Array(T*T).fill(-999);
  for(let i=0;i<p.length;i+=9){
    const a=(p[i]-x+B)*K,b=(p[i+1]-y+B)*K;
    const u=(p[i+3]-p[i])*K,v=(p[i+4]-p[i+1])*K;
    const s=(p[i+6]-p[i])*K,t=(p[i+7]-p[i+1])*K;
    const den=u*t-s*v;
    if(Math.abs(den)<1e-10)continue;
    const x0=Math.max(0,Math.floor(a+Math.min(0,u,s))),x1=Math.min(T,Math.ceil(a+Math.max(0,u,s)));
    const y0=Math.max(0,Math.floor(b+Math.min(0,v,t))),y1=Math.min(T,Math.ceil(b+Math.max(0,v,t)));
    for(let j=y0;j<y1;j++)for(let k=x0;k<x1;k++){
      const X=k+.314-a,Y=j+.697-b;
      const A=(X*t-s*Y)/den,D=(u*Y-v*X)/den;
      if(A< -1e-7||D< -1e-7||A+D>1+1e-7)continue;
      const h=p[i+2]*(1-A-D)+p[i+5]*A+p[i+8]*D;
      H[j*T+k]=Math.max(H[j*T+k],h);
    }
  }
  let least=999,peak=0,hits=0,missing=0;const gaps=[];
  for(let i=0;i<H.length;i++){
    const a=(i%T+.314)/K-B,b=(Math.floor(i/T)+.697)/K-B;
    const d=Math.hypot(a,b);
    if(d<inner||d>outer)continue;
    data.points++;
    if(H[i]<z-.32){
      missing++;
      if(gaps.length<3)gaps.push([a+x,b+y,H[i]]);
    }else {
      least=Math.min(least,H[i]-z);peak=Math.max(peak,H[i]-z);hits++;
    }
  }
  return {least,peak,hits,missing,gaps};
}
for(const snow of [false,true]){
  for(const room of ['cockpit','attic','bedroom','shed','living','laundry','bath','dining',1,2,3]){
    const m=new G.Mesh(),r=F.RM[room],z=r?F.Z[r.lv]+F.roomH(r):F.Z[room];
    if(r)F.towerCrown(m,r,z,{snow});
    else F.galleryTread(m,room,snow);
    const thin=check(m);
    const [x,y,R]=r?r.c:[24,24,room===1?11.5:11];
    // 天坑开口保留。按折线内接半径检查整个廊面，另一侧也不能向井心多铺板。
    const inner=r?0:F.RAMPS[0].edge;
    if(!r){
      assert.equal(F.RINGS.find(q=>q.lv===room&&q.r1===R).r0,inner);
      for(let i=0;i<m.p.length;i+=3)assert(Math.hypot(m.p[i]-x,m.p[i+1]-y)>=inner-.0001,'环廊踏面伸进井口 '+[room,m.p[i],m.p[i+1],m.p[i+2],Math.hypot(m.p[i]-x,m.p[i+1]-y)]);
    }
    const item={room,snow,faces:m.p.length/9,thin,...cover(m,x,y,inner,r?R-.08:R*Math.cos(Math.PI/96)-.00001,z)};
    data.parts.push(item);
    if(thin||item.missing)data.issues.push({room,snow,thin,gaps:item.missing,examples:item.gaps});
  }
}
const center=F.tideClock(0,0,0);
for(let minute=0;minute<1440;minute++){
  const mesh=new G.Mesh(),hour=minute/60;
  F.clockwork(mesh,hour);
  assert.equal(check(mesh),0);
  // 正午直指上方，三点朝向从码头看过去的右手侧。
  for(const [i,time]of [[0,hour/12],[1,hour]]){
    const j=i*27+6;
    const t=Math.atan2(mesh.p[j]-center[0],(mesh.p[j+2]-center[2])*1.155/2.83);
    assert(Math.cos(t-time*2*Math.PI)>.999999);
    assert(mesh.p[j+1]>center[1]+.095);
  }
  data.clocks++;
}
if(out){fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'covers.json'),JSON.stringify(data,null,2));}
console.log({parts:data.parts.length,points:data.points,clocks:data.clocks,issues:data.issues.map(({room,snow,thin,gaps})=>[room,snow,thin,gaps])});
if(data.issues.length)process.exitCode=1;
