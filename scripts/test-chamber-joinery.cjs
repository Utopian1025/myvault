// node scripts/test-chamber-joinery.cjs OUT
// 读的是城堡实物在房间旋转前后的同一段绘制流，区别床边取物、针脚、承重件和灯座。
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {P,load,econ}=require('./isolated-castle.cjs')();
const {detached}=require('./surface-contact.cjs');
const out=process.argv[2];
load('js/coffee3d');
load('js/fort',src=>src
  .replace('  PP.FORT = {','  PP.FORT = {interiors,carveDoors,drawLights,')
  .replace('      chamberOak(m,P,B,CY,pad);','      PP.wood={a:m.p.length};$&')
  .replace('    madderCover(m,P);','    PP.wood.cloth=m.p.length;$&')
  .replace('    // 窗边只有一张灯柜','    PP.wood.cab=m.p.length;\n$&')
  .replace("    if(show('bedroom'))bedsideLamp(m,null);","    PP.wood.lamp=m.p.length;$&PP.wood.b=m.p.length;"));
const F=P.FORT,r=F.RM.bedroom,m=new P.g3.Mesh();
F.interiors(m,null,{season:'summer',focus:'bedroom',furn:econ.layout});
const {a,cloth,cab,lamp,b}=P.wood;
assert(a<cloth&&cloth<cab&&cab<b);
const parts=([lo,hi])=>m.p.slice(lo,hi).map((v,i)=>i%3===2?v-F.Z[r.lv]:r.c[i%3]-v);
const rail=parts([a,cloth]),stand=parts([cab,b]),linen=parts([cloth,cab]);
const report={};
for(const [tag,q] of Object.entries({rail,stand,linen})){
  const pos=d=>q.filter((_,i)=>i%3===d);
  report[tag]={faces:q.length/9,lo:[0,1,2].map(d=>Math.min(...pos(d))),hi:[0,1,2].map(d=>Math.max(...pos(d)))};
  if(tag!=='linen')report[tag].loose=detached(q,.0025);
  assert(q.every(Number.isFinite));
}
const pick=(l,h,id)=>m.m.slice(l/3,h/3).every(code=>(code>>5)===id);
report.bedIsPicked=pick(a,cab,166);
report.standIsFree=pick(cab,lamp,0)&&pick(lamp,b,F.nightLamp.id);
report.illumination=[];
for(const n of [0,1]){
  const q=new P.g3.Mesh(),lights=[];
  lights[F.nightLamp.room]=n;
  F.drawLights(q,{lights});
  const frame=m.p.slice(lamp,b);
  const skin=[];
  for(let j=0;j<q.p.length;j+=9)if((q.m[j/3]>>5)===F.nightLamp.id){
    assert.equal(q.m[j/3]&31,n?P.g3.MAT.glow:P.g3.MAT.cloth);
    skin.push(...q.p.slice(j,j+9));
  }
  assert.equal(skin.length,24*9);
  const world=m.p.slice(cab,b).concat(skin).map((v,i)=>i%3===2?v-F.Z[r.lv]:v);
  const free=detached(world,.0025);
  report.illumination.push({n,frame:frame.length/9,faces:skin.length/9,free});
}
const strings=()=>{
  const res=new Set();
  for(let i=0;i<m.p.length;i+=9)if((m.m[i/3]>>5)===166)res.add(m.p.slice(i,i+9).join(','));
  return res;
};
const before=strings();
F.carveDoors(m);
const after=strings();
report.clipped=Array.from(before).filter(k=>!after.has(k)).length;
fs.mkdirSync(out,{recursive:true});
fs.writeFileSync(path.join(out,'chamber.json'),JSON.stringify(report,null,2));
console.log(JSON.stringify(report));
assert(report.bedIsPicked&&report.standIsFree&&report.clipped===0);
assert(report.rail.faces+report.stand.faces<2600);
assert(report.linen.hi[1]<1.553&&report.rail.hi[1]<1.553&&report.rail.hi[0]<5.134);
assert.deepEqual(report.rail.loose,[]);
assert.deepEqual(report.stand.loose,[]);
for(const row of report.illumination)assert.deepEqual(row.free,[]);
