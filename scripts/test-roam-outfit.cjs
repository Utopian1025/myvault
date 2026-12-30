// B9-128、129。用同一批体型检验提前量体不会更换毛色、外套、眼睛或姿势。
// node scripts/test-roam-outfit.cjs [cat,hedgehog,...]
'use strict';
const assert=require('node:assert/strict');
const {models,sample}=require('./test-fauna-turns.cjs');
const P=models(),prior=global.window;
try{
  global.window={PP:P};
  for(const key of ['art/travelOutfit','js/folkFaces','js/folkRig','js/folkTailor'])require('../renderer/'+key+'.js');
}finally{
  if(prior===undefined)delete global.window;
  else global.window=prior;
}
const {FOLK_FACES:F,FOLK_RIG:R,FOLK_BODY:B}=P;
const cases=process.argv[2]?.split(',')||Object.keys(P.PET3DM.SP).flatMap(id=>P.SPECIES[id].coats.map(k=>id+'.'+k));
if(!process.argv[2])cases.push('rabbit.dutch.lop','cat.shiny','dog.shiny','fox.shiny','rabbit.shiny');
const steps=[['idle',.394],['run',.867],['idle',.311,'bath'],['idle',.923,'night'],['walk',.57]];
const report={species:new Set(cases.map(s=>s.split('.')[0])).size,coats:cases.length,poses:0,buffers:0,bytes:0};
const snapshot=p=>JSON.stringify([p.d,p.pal,p.x,p.y,p.action]);
const bytes=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength);
for(const key of cases){
  const cold=sample(P,key),ready=sample(P,key);
  ready.d.seed=cold.d.seed;
  const start=snapshot(ready);
  for(const [anim,t,indoorWear] of steps){
    const suit=p=>{
      const style=R.measure(p);
      const f=R.heroPose(p,style.height,{anim,t,d:.913*t,origin:[0,-3.012,2.05],yaw:.844,indoorWear});
      const face=F.pose(p,style.width,f.headMove);
      return [B.clothPose(f),face.headMesh,face.tailMesh].filter(Boolean);
    };
    const normal=suit(cold);
    // 多次穿脱、开始新动作时复用的是同一批静态顶点，不能覆盖正在使用的姿态槽。
    B.warmOutfit(ready);
    assert.equal(snapshot(ready),start,key+' 主角状态');
    const early=suit(ready);
    assert(normal.length>=2);assert.equal(normal.length,early.length);
    for(let j=0;j<normal.length;j++){
      for(const field of ['P','N','C','I','M']){
        const a=normal[j][field]||normal[j].t[field],b=early[j][field]||early[j].t[field];
        if(!a&&!b)continue;
        assert(ArrayBuffer.isView(a)&&ArrayBuffer.isView(b)&&bytes(a).equals(bytes(b)),key+' '+anim+' '+j+' '+field);
        report.buffers++;report.bytes+=a.byteLength;
      }
    }
    report.poses++;
  }
}
console.log(report);
