// node scripts/test-depth-rooting.cjs [证据目录] [--meadow]
// 雨冠林与谷口逐片检查根肋接缝、受光方向、承土和角色中心，保留逐面反向共边检查。
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const {ctx,P,load}=require('./depth-pose-fixture.cjs')();
const D=P.DEPTH_LAND,G=P.g3,{min,max,hypot}=Math;
const meadow=process.argv.includes('--meadow'),out=process.argv.slice(2).find(v=>!v.startsWith('--'));
const source=fs.readFileSync(path.resolve(__dirname,'../renderer/js/depthBoughs.js'),'utf8')
  .replace('const rings=[],n=cuff.length*4;', 'const first=m.m.length;$&');
const hook=/\n  \}\n  function pillar\(/;
assert(hook.test(source));
vm.runInContext(source.replace(hook,'\n(P.flareChecks??=[]).push({first,last:m.m.length,p,n,cuff});$&'),ctx);
load(meadow?'depthMeadow':'depthCanopy');
const L=D.level(meadow?'meadow':'canopy'),m=new G.Mesh();
L.solids.length=0;
P.DEPTH_ART.build(m,L);
(meadow?P.DEPTH_MEADOW:P.DEPTH_CANOPY).build(m,L);
P.DEPTH_CRAFT.build(m,L);
P.DEPTH_AIR.build(m,L);
const report={skins:0,stems:0,collarCodes:0,neutral:0,faces:0,rim:0,collar:0,samples:0,body:0,maxGap:0,minDot:1,offSlope:0,walk:0,first:[]};
const point=j=>m.p.slice(j,j+3);
const minus=(a,b)=>[a[0]-b[0],a[1]-b[1],(a[2]-b[2])/D.K];
const pair=(a,b)=>a.join(',')+'|'+b.join(',');
const N=9;
for(const {p,n,cuff,first,last}of P.flareChecks){
  const tangents=L.solids.filter(q=>hypot(q.u-p[0],q.v-p[1])<11);
  const open=new Map();
  report.stems++;
  for(let j=first;j<last;j++){
    const mat=m.m[j]%32;
    assert.equal(mat,G.MAT.bark,'板根与树干断开，引入整片阈值色块 '+j);
    report.skins++;
  }
  const collar=new Set(cuff.map(q=>q.q.join(',')));
  for(let i=last-cuff.length*15;i<last;i++){
    const row=point(i*3).join(','),code=m.w[i];
    if(!meadow&&code===-991){report.neutral++;continue;}
    assert(code>=327680&&code<393216,'根颈少树皮坐标 '+i);
    if(!collar.has(row))continue;
    const z=Math.floor((code-327680)/256),u=(code-327680)%256;
    const k=cuff.findIndex(q=>q.q.join(',')===row);
    assert.equal(z,Math.round((meadow?.25:.2)*255));
    assert(u===Math.round(k*255/cuff.length)||(!k&&u===255),'根颈纹路接缝');
    report.collarCodes++;
  }
  function edge(a,b){
    if(open.delete(pair(b,a)))return;
    const id=pair(a,b);
    assert(!open.has(id),'根面同方向重合 '+id);
    open.set(id,[a,b]);
  }
  for(let j=first;j<last;j+=3){
    const i=3*j,a=point(i),b=point(i+3),c=point(i+6);
    const u=minus(b,a),v=minus(c,a);
    const x=u[1]*v[2]-u[2]*v[1],y=u[2]*v[0]-u[0]*v[2],z=u[0]*v[1]-u[1]*v[0];
    const [dx,dy,dz]=[0,1,2].map(k=>m.n[i+k]+m.n[i+k+3]+m.n[i+k+6]);
    assert(hypot(x,y,z)>1e-6,'根面退化 '+j);
    report.minDot=min(report.minDot,(x*dx+y*dy+z*dz)/(hypot(x,y,z)*hypot(dx,dy,dz)));
    report.faces++;
    edge(a,b);edge(b,c);edge(c,a);
    for(let k=0;k<=N;k++)for(let l=0;l<=N-k;l++){
      const t=N-k-l;
      const u=(a[0]*t+b[0]*k+c[0]*l)/N,v=(a[1]*t+b[1]*k+c[1]*l)/N;
      const z=(a[2]*t+b[2]*k+c[2]*l)/N,soil=L.ground(u,v);
      report.samples++;
      if(soil==null){report.offSlope++;continue;}
      if(z-soil<.363||z-soil>7.91)continue;
      report.body++;
      let d=Infinity;
      for(const q of tangents)if(q.z+q.h>soil+.14&&q.z<soil+7.8)d=min(d,hypot(u-q.u,v-q.v)-q.r);
      report.maxGap=max(report.maxGap,d);
      if(d>=.363){
        if(report.first.length<5)report.first.push({u,v,z,d,j});
        report.walk++;
      }
    }
  }
  for(let i=0;i<cuff.length;i++){
    const a=cuff[i].q,b=cuff[(i+1)%cuff.length].q;
    assert(open.delete(pair(b,a)),'根颈上沿必须与干身下沿反向共边');
    report.collar++;
  }
  assert.equal(open.size,n);
  for(const [[x,y,z]]of open.values()){
    assert(z<L.ground(x,y)-.21,'根肋末端未埋入土中');
    report.rim++;
  }
}
assert.equal(report.stems,(meadow?L.meadowData:L.canopyData).trees.length);
if(out){fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'roots.json'),JSON.stringify(report,null,2));}
console.log(report);
if(meadow)assert(report.samples>290000&&report.body>130000&&report.stems>=18&&!report.walk&&!report.offSlope&&report.minDot>0);
else assert(report.samples>900000&&report.body>700000&&report.stems>=23&&!report.walk&&!report.offSlope&&report.minDot>0);
