// 复用漫游地形的实际体素构建与查询逻辑。
'use strict';
const assert=require('node:assert/strict'),vm=require('node:vm');
module.exports=(frame,source)=>{
  // 从实际体素建模生成水生生物所用的 solid 查询器。几何复核仍另用实绘的硬质表面。
  const js=source('island');
  function section(name){
    const i=js.indexOf('  function '+name+'('),end=js.indexOf('\n  }',i);
    assert(i>0&&end>i,'未找到 '+name);return js.slice(i,end+4);
  }
  const defs=js.match(/^  const (?:VX|vAt) = [^\n]+/gm);
  assert.equal(defs.length,2,'水域体素定义');
  const build=vm.runInContext('(()=>{const g3=window.PP.g3;'+defs.join('\n')+'\n'+
    section('voxStart')+'\n'+section('fillVox')+'\n'+
    'return (m,id)=>{const part=voxStart(m,id);fillVox(part,null);const V=part.V;return {solid:(x,y,z)=>vAt(V,x,y,z)};};})()',frame);
  return build;
};
