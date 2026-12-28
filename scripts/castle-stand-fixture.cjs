// 将城堡的真实建模、脚下碰撞与移动函数接入隔离 CPU 试走。
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
module.exports=function castleFeet(context,model){
  const src=fs.readFileSync(path.join(__dirname,'../renderer/js/island.js'),'utf8').replace(/\r\n/g,'\n');
  const fn=name=>{
    const i=src.indexOf('  function '+name+'('),j=src.indexOf('\n  }',i);
    assert.ok(i>=0&&j>i);
    return src.slice(i,j+4);
  };
  const decl=name=>src.match(new RegExp('  const '+name+' = [^\\n]+'))[0];
  context.model=model;
  return vm.runInContext(`(()=>{
  const P=window.PP,F=P.FORT,g3=P.g3;
  ${decl('VX')}
  ${decl('PH')}
  ${decl('BODYC')}
  ${fn('voxStart')}
  ${fn('fillVox')}
  let fp;
  const grid=voxStart(model,null);
  fillVox(grid,null);
  const voxels=()=>grid.V,area=()=>F.AREA,lvAt=()=>1,stepAt=()=>STEP,bodyNow=BODYH;
  const entersBasket=()=>false,cliffFace=()=>false,routeVox=null;
  ${['surf','blocked','fpStepTo','fpMove','pierFloor'].map(fn).join('\n')}
  function stand(u,v,z){
    const floor=surf(u,v,z+STEP);
    return Math.abs(floor.z-z)<.09&&!blocked(u,v,floor.z);
  }
  return {stand,pierFloor,surf,blocked,move:fpMove,set:v=>fp=v};
})()`,context);
};
