// 生命周期、GL 状态和分帧提交由 test-gate-upload 覆盖。这里逐角点验证工作线程发回的实际网格。
'use strict';
const assert=require('node:assert/strict');
module.exports=function compare({mesh,info},name,expectPacking=true){
  const {indices,packed}=info, count=mesh.w.length;
  const bytes=count*44+(indices?.byteLength||0);
  assert.equal(!!packed,expectPacking,name+' 合并条件与预期不符');
  if(!packed)return;
  const {vertices,order}=packed,total=vertices.length/11;
  assert.equal(order.length,count+(indices?.length||0));
  assert(Number.isInteger(total)&&total>0&&total<count);
  const asWords=v=>new Uint32Array(v.buffer,v.byteOffset,v.length);
  const words=asWords(vertices);
  let offset=0;
  for(const k of ['p','n','c','m','w']){
    const dim=k==='m'||k==='w'?1:3,base=asWords(mesh[k]);
    assert.equal(base.length,dim*count);
    for(let i=0,x=0;i<count;i++){
      const read=order[i];
      if(read>=total)throw Error(name+' 顶点越界 '+i);
      const start=offset+read*dim;
      for(let j=0;j<dim;j++,x++)if(base[x]!==words[start+j])
        throw Error(name+' 第 '+i+' 个角点的 '+k+'.'+j+' 改变');
    }
    offset+=dim*total;
  }
  assert.equal(offset,words.length);
  for(let i=0;i<(indices?.length||0);i++)if(order[count+i]!==order[indices[i]])
    throw Error(name+' 透明面顺序变化 '+i);
  const actual=vertices.byteLength+order.byteLength;
  assert(actual<bytes);
  return {count,total,bytes,actual,transparent:indices?.length||0};
};
