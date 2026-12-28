// node --expose-gc scripts/test-castle-build-cost.cjs [次数] [对照用的 fort.js]
// 固定存档、固定渲染器依赖，仅重载本次涉及的模型文本。首次预热另列，不把 Node 构建延迟当成帧率。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),vm=require('node:vm');
const {deflateRawSync}=require('node:zlib');
const loops=Number(process.argv[2]||3);
assert(Number.isSafeInteger(loops)&&loops>=1&&loops<=100);
const current=path.resolve(__dirname,'../renderer/js/fort.js'),old=process.argv[3];
const jobs=[...(old?[{model:old}]:[]),{model:current}].map(({model})=>{
  const {P,econ,load,context}=require('./isolated-castle.cjs')();
  load('js/coffee3d');
  const script=fs.readFileSync(model);
  if(model!==current)vm.runInContext(script.toString('utf8'),context,{filename:'fort-reference.js'});
  const opts={season:'summer',snow:false,t:1,water:1,cut:null,focus:null,eco:null,furn:econ.layout};
  function sample(){
    if(global.gc)global.gc();
    const at=performance.now(),m=P.FORT.build(opts),dt=performance.now()-at;
    const slots=['p','n','c','m','w'].reduce((acc,k)=>acc+m[k].length,0);
    assert.equal(m.p.length%9,0);
    assert.equal(slots,m.p.length*11/3);
    return {triangles:m.p.length/9,ms:Math.round(dt),MiB:+(slots*4/1048576).toFixed(3)};
  }
  const {triangles,ms,MiB}=sample(),report={model,bytes:script.length,deflated:deflateRawSync(script).length,
    triangles,MiB,firstMs:ms,ms:[]};
  return {report,sample};
});
for(let i=0;i<loops;i++){
  for(const job of i%2?[...jobs].reverse():jobs){
    const {ms,triangles}=job.sample();
    assert.equal(job.report.triangles,triangles,'固定条件下三角数变化');
    job.report.ms.push(ms);
  }
}
for(const {report} of jobs){
  const a=[...report.ms].sort((a,b)=>a-b);
  report.median=(a[Math.floor(loops/2)]+a[Math.floor((loops-1)/2)])/2;
}
console.log(JSON.stringify(jobs.map(j=>j.report),null,2));
