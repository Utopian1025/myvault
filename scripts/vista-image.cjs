// 离线远景测试共用。先核验容器，再读真实尺寸。浏览器试拍负责解码和像素对比。
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
function readVista(file){
  const source=fs.readFileSync(file,'utf8');
  const m=source.match(/document\.currentScript\.vista\s*=\s*"(data:image\/(png|webp);base64,([A-Za-z0-9+/=]+))"/);
  assert(m,'远景不是本地内嵌图 '+file);
  const [,url,format,data]=m,bytes=Buffer.from(data,'base64');
  let width,height;
  if(format==='png'){
    assert.equal(bytes.toString('hex',0,8),'89504e470d0a1a0a');
    assert.equal(bytes.toString('ascii',12,16),'IHDR');
    width=bytes.readUInt32BE(16);height=bytes.readUInt32BE(20);
  }else{
    assert.equal(bytes.toString('ascii',0,4),'RIFF');
    assert.equal(bytes.readUInt32LE(4)+8,bytes.length);
    assert.equal(bytes.toString('ascii',8,12),'WEBP');
    const tag=bytes.toString('ascii',12,16);
    if(tag==='VP8X'){
      width=bytes.readUIntLE(24,3)+1;height=bytes.readUIntLE(27,3)+1;
    }else if(tag==='VP8 '){
      assert.equal(bytes.toString('hex',23,26),'9d012a');
      width=bytes.readUInt16LE(26)&0x3fff;height=bytes.readUInt16LE(28)&0x3fff;
    }else{
      assert.equal(tag,'VP8L');assert.equal(bytes[20],0x2f);
      const size=bytes.readUInt32LE(21);width=(size&0x3fff)+1;height=(size>>>14&0x3fff)+1;
    }
  }
  assert(width>1900&&width<4096&&height>700&&height<1600,'远景尺寸异常 '+file);
  return {source,url,format,bytes,width,height};
}
module.exports={readVista};
