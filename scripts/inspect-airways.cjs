// 读取与客户端相同的远景数据与净空，允许离线逐帧验证。
'use strict';
module.exports=()=>{
  const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),{gunzipSync}=require('node:zlib');
  const world=vm.createContext({window:{},console,Math,Float32Array,Uint8Array,Uint16Array,Uint32Array});
  const pathOf=file=>path.resolve(__dirname,'../renderer',file);
  // 和客户端同样先给出海面，再注册飞行代码及沿线的实际航标位置。
  for(const name of ['airways','isle3d','tideway','sailing','tideRails'])vm.runInContext(fs.readFileSync(pathOf('js/'+name+'.js'),'utf8'),world,{filename:name+'.js'});
  const P=world.window.PP,A=P.AIRWAYS;
  for(const s of A.all){
    const code=fs.readFileSync(pathOf('art/flight/'+s.key+'.js'),'utf8'),bytes=gunzipSync(Buffer.from(code.split('"')[1],'base64'));
    A.decode(s,bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
  }
  return {A,N:P.SAILING,T:P.TIDEWAY,rails:P.TIDE_RAILS};
};
