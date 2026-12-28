// node scripts/test-flagstones.cjs [output]
// 几何复核实际路面。不在游戏帧内做多边形相交扫描。
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {P,load}=require('./isolated-castle.cjs')();
load('js/fort_city',s=>s.replace('  function causeways(m,o){',
  '  PP.pathQA={yardCourse,yardFlags,paved,laidFlag,pierEdges}; function causeways(m,o){'));
const {yardCourse,yardFlags,paved,laidFlag,pierEdges}=P.pathQA;
const laid=pierEdges(),points=[],report={};
const normalDistance=(p,q,x)=>
  ((q[0]-p[0])*(x[1]-p[1])-(q[1]-p[1])*(x[0]-p[0]))/Math.hypot(q[0]-p[0],q[1]-p[1]);
let tests=0,near=0,min=Infinity;
function separation(a,b){
  let greatest=-Infinity;
  for(let i=0;i<a.length;i++){
    const p=a[i],q=a[(i+1)%a.length];
    const d=Math.max(...b.map(x=>normalDistance(p,q,x)));
    greatest=Math.max(-d,greatest);
  }
  return greatest;
}
const m=new P.g3.Mesh();
for(const way of paved){
  const road=yardCourse(way);
  let count=0,area=0;
  yardFlags(road,laid,(f,seed,rise)=>{
    const {poly,x,y}=f;
    for(const mod of P.FORT.MODS){
      const d=Math.max(separation(poly,mod.poly),separation(mod.poly,poly));
      assert(d>=.03,JSON.stringify({key:mod.id,flag:f,space:d}));
    }
    for(const g of points){
      tests++;
      if(Math.abs(g.x-x)>2.6||Math.abs(g.y-y)>2.6)continue;
      const d=Math.max(separation(poly,g.poly),separation(g.poly,poly));
      near++;
      min=Math.min(d,min);
      assert(d>=-.0001,JSON.stringify({a:f,b:g,d}));
    }
    for(let i=0;i<poly.length;i++){
      const p=poly[i],q=poly[(i+1)%poly.length];
      area+=(p[0]*q[1]-p[1]*q[0])*.5;
      assert(normalDistance(p,q,[x,y])>0,'石心离开轮廓');
    }
    laidFlag(m,road,f,seed,rise,false,false);points.push({...f,key:road.key,seed});count++;
  });
  const coverage=area/road.length/2/road.w;
  report[road.key]={count,length:+road.length.toFixed(3),coverage:+coverage.toFixed(4)};
}
for(let j=0;j<m.p.length;j+=9){
  const p=m.p,a=p[j+3]-p[j],b=p[j+4]-p[j+1],c=p[j+5]-p[j+2];
  const x=p[j+6]-p[j],y=p[j+7]-p[j+1],z=p[j+8]-p[j+2];
  assert(Math.hypot(b*z-c*y,c*x-a*z,a*y-b*x)>.00000001,'退化面 '+(j/9));
}
const rows={count:points.length,tests,near,min,tris:m.p.length/9,report};
if(process.argv[2]){
  fs.mkdirSync(process.argv[2],{recursive:true});
  fs.writeFileSync(path.join(process.argv[2],'stones.json'),JSON.stringify({...rows,points},null,2));
}
console.log(rows);
for(const [key,r]of Object.entries(report)){
  assert(r.count>1&&r.coverage>.425&&r.coverage<=1,key+' 通行路面异常');
}
