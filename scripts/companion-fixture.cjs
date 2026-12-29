// 原形伙伴校样按浏览器入口载入离线耳廓，保留 --fallback 单查快速预览路径。
// 只影响伙伴专项。主角双手等通用验具仍可独立运行，不增加其固定载入开销。
'use strict';
const fixture=require('./shared-pose-fixture.cjs');
module.exports=()=>{
  const a=fixture();
  if(!process.argv.includes('--fallback')){
    a.load('atelier');
    a.load('../art/meshes/faunaAuricles');
    if(!a.P.ATELIER.has('fauna_tiger'))throw Error('缺少动物离线耳廓');
  }
  return a;
};
