// 深层近处的悬岩必须从岩壁生长出来，不浮在路上。换季时不能把多份碰撞体叠在一起。
// node scripts/test-depth-ridges.cjs 证据目录
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const contact=require('./depth-ledge-contact.cjs');
const {P}=require('./depth-pose-fixture.cjs')(),D=P.DEPTH_LAND;
const out=process.argv[2],report={};
function survey(k){
  const L=D.level(k),m=new P.g3.Mesh();
  P.DEPTH_ART.build(m,L);
  const start=m.m.length,wall=L.wallRibs,before=wall.caps.length;
  // 星潮窟和静旋渊在各层自己开始搭建拱廊时先清除上一批石唇。此处只抽取公共段。
  if(k===2||k===7)P.DEPTH_AIR.beginFrame(L);
  P.DEPTH_AIR.build(m,L);
  const after=wall.caps.length;
  const measure=contact(L,m,start,P.g3.MAT.rock);
  for(let i=start;i<m.m.length;i++){
    const j=i*3,n=Math.hypot(m.n[j],m.n[j+1],m.n[j+2]);
    assert(Math.abs(n-1)<.002&&Number.isFinite(m.p[j]+m.p[j+1]+m.p[j+2]+m.c[j]+m.c[j+1]+m.c[j+2]),
      L.id+' 岩舌法线或顶点异常 '+i);
  }
  assert(measure.anchors>90&&measure.air>8.006+17.51**2/(2*44.8),L.id+' 跳起会撞到岩舌 '+JSON.stringify(measure.lowest));
  assert(after>before&&wall.cavern===before,L.id+' 摄像机没有载入石唇');
  const first=Array.from(wall.caps),supports=L.airData.supports;
  const copy=new P.g3.Mesh();
  if(k===2||k===7)P.DEPTH_AIR.beginFrame(L);
  P.DEPTH_AIR.build(copy,L);
  assert.equal(wall.caps.length,after,L.id+' 重建后碰撞数量变化');
  assert.equal(m.m.length-start,copy.m.length,L.id+' 重建后石唇数量变化');
  assert.deepEqual(L.airData.supports,supports,L.id+' 重建后离开岩根');
  for(let i=0;i<after;i++)assert.equal(wall.caps[i],first[i],L.id+' 摄像机边界 '+i);
  report[L.id]={...measure,before,after,faces:copy.m.length/3};
  console.log(L.id,measure.anchors,measure.probes,measure.root.toPrecision(4),measure.air.toFixed(3),before,after);
}
for(const k of [4,0,5,2,6,7]){survey(k);global.gc?.();}
if(out){
  fs.mkdirSync(out,{recursive:true});
  fs.writeFileSync(path.join(out,'ridges.json'),JSON.stringify(report,null,2));
}
