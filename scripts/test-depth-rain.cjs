// node scripts/test-depth-rain.cjs 证据目录
// 检查实地层上悬顶来水、各个水柱的竖直落差、波圈与实际潭床；另验林木限界和木石材质。
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {P}=require('./depth-pose-fixture.cjs')(),D=P.DEPTH_LAND,G=P.g3,M=G.MAT;
const L=D.level('canopy'),m=new G.Mesh(),out=process.argv[2];
const {min,max,hypot,abs}=Math;
L.solids.length=0;
P.DEPTH_ART.build(m,L);
const start=m.m.length,ceiling=new Set();
for(let i=0;i<start;i++)if(m.m[i]===M.rock&&m.w[i]===-992)ceiling.add(m.p.slice(i*3,i*3+3).join('/'));
P.DEPTH_CANOPY.build(m,L);
const end=m.m.length,trees=L.canopyData;
P.DEPTH_CRAFT.build(m,L);P.DEPTH_AIR.build(m,L);
const report={faces:m.m.length/3,patch:trees.bank,edge:trees.fringe,roots:trees.roots,solids:L.solids.length,
  crowns:trees.crown.byteLength,stations:trees.springs.run,seasons:[],tests:0,above:1e5,foam:0,exceptions:[]};
function finite(m){
  for(const k of ['p','c','n','w','m'])assert(m[k].every(Number.isFinite),k+' 非有限顶点');
  assert.equal(m.p.length,m.m.length*3);
  assert.equal(m.p.length,m.n.length);assert.equal(m.p.length,m.c.length);
  assert.equal(m.w.length,m.m.length);
}
finite(m);
assert(report.faces<=313000&&report.roots>0&&report.crowns===L.nx*L.ny*2);
assert(trees.trees.length>=23&&trees.bank.mats>=103&&trees.bank.stand>=36&&trees.fringe.count>=36);
for(const [x,y,z,r] of trees.trees){
  assert(abs(z-L.ground(x,y))<.1&&!D.inBerth(L,x,y,r*4.39));
}
let rooted=0;
for(let i=0;i<m.w.length;i++)if(m.w[i]===-991){
  assert(i>=start&&i<end&&[M.rock,M.bark,M.moss].includes(m.m[i]));
  rooted++;
}
assert(rooted>140000);
for(const s of report.stations){
  const {x,y,z,h}=s;
  assert(ceiling.has([x,y,z].join('/')),'落泉离开悬顶');
  assert(h===L.water(x,y)&&h-L.ground(x,y)>.219&&z>h+21&&L.clear(x,y)>3.21);
}
assert.deepEqual([...new Set(report.stations.map(s=>s.j))].sort(),[0,3]);
for(const [wet,wind,channel] of [[.09,.08,0],[.62,.47,.39],[.96,1,1]]){
  let wetFaces=0,peak=0;
  for(let j=0;j<L.sheets.length;j++)for(let k=0;k<5;k++)for(let i=0;i<36;i++){
    const s=L.sheets[j],t=i*.1979762+381.12+k*.773,angle=k*2.401,r=k?6.56:0;
    const eye=[s.x+r*Math.cos(angle),s.y+r*Math.sin(angle),s.z+5.43];
    const d=new G.Mesh();
    P.DEPTH_CANOPY.dyn(d,L,{t,eye,day:.6,eco:{wet,wind,channel}});
    finite(d);report.tests++;peak=max(peak,d.m.length/3);
    let n=0;
    for(let k=0;k<d.m.length;k++){
      if(d.m[k]!==M.glass||d.w[k]>=-997||d.w[k]<-998)continue;
      const x=d.p[k*3],y=d.p[k*3+1],z=d.p[k*3+2],closest=report.stations.reduce((v,q)=>
        hypot(q.x-x,q.y-y)<hypot(v.x-x,v.y-y)?q:v);
      n++;
      assert(hypot(x-closest.x,y-closest.y)<1.476,'落水离开水源');
      const delta=z-closest.h;
      report.above=min(report.above,delta);
      if(delta<.042){
        report.foam++;
        if(L.water(x,y)==null&&report.exceptions.length<4)report.exceptions.push({j,i,k,wet,x,y,z,base:L.ground(x,y)});
      }
    }
    if(j===3||j===0)assert(n>100,'近水丢失');
    wetFaces+=n/3;
  }
  report.seasons.push({wet,wind,channel,peak,wetFaces});
}
if(out){fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'springs.json'),JSON.stringify(report,null,2));}
console.log(report.faces,report.roots,report.tests,report.foam,report.above,report.exceptions.length);
assert(!report.exceptions.length&&report.above>0&&report.foam>12000,JSON.stringify(report.exceptions));
