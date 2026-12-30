// 隔离试玩页面的远景校样。只读取压缩数据，不执行脚本，不覆盖发货资源。
'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
module.exports=async function preview(page,to,path){
  const raw=fs.readFileSync(path,'utf8').match(/currentScript\.skyland="([A-Za-z0-9+/=]+)"/);
  assert(raw,'校样文件缺少远景数据');
  return page.evaluate(async({id,data})=>{
    const air=PP.AIRWAYS,st=air.get(id);
    if(!st)throw Error('未知车站 '+id);
    await air.warm(id);
    const zip=Uint8Array.fromBase64?Uint8Array.fromBase64(data):Uint8Array.from(atob(data),c=>c.charCodeAt(0));
    const pipe=new Blob([zip]).stream().pipeThrough(new DecompressionStream('gzip'));
    const mesh=air.decode(st,await new Response(pipe).arrayBuffer());
    return {id,bytes:zip.length,nodes:mesh.nodes.length/12,faces:mesh.faces.length/3};
  },{id:to,data:raw[1]});
};
