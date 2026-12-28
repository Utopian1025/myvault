'use strict';
// node scripts/test-skyland-storage.cjs [oldFolder] [newFolder]
// 逐字节校验实际随包内容或上次未过滤的图集。可选输出仅用于比较两种包装。
const fs=require('node:fs'),vm=require('node:vm'),z=require('node:zlib'),path=require('node:path'),assert=require('node:assert/strict');
const {filterShell}=require('./skyland-surface.cjs');
const base=process.argv[2]||'renderer/art/flight',out=process.argv[3];
const world=vm.createContext({window:{PP:{}}});
vm.runInContext(fs.readFileSync('renderer/js/airways.js','utf8'),world);
const A=world.window.PP.AIRWAYS;
let old=0,packed=0,bytes=0,slow=0,total=0;
const log=[];
for(const s of A.all){
  const name=s.key+'.js',src=fs.readFileSync(path.join(base,name),'utf8');
  const raw=z.gunzipSync(Buffer.from(src.split('"')[1],'base64'));
  const source=raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength);
  const original=A.decode(s,source);
  assert(original.ink);
  const plain=Buffer.from(source);
  const zip=z.gzipSync(filterShell(plain),{level:9});
  const stored=src.replace(/(skyland=")[^"]+/,(_,k)=>k+zip.toString('base64'));
  if(raw[11]===1)assert.equal(src===stored,true,'打包内容漂移 '+s.key);
  const b=z.gunzipSync(zip),wire=b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);
  const then=performance.now();
  const shape=A.decode(s,wire);
  const t=performance.now()-then;
  slow=Math.max(t,slow);total+=t;
  assert(Buffer.from(wire).equals(plain),'还原结果不符 '+s.key);
  assert.equal(shape.faces.length,original.faces.length);
  assert.equal(shape.ink.side,original.ink.side);
  A.decode(s,wire);assert(Buffer.from(wire).equals(plain),'二次读取有误 '+s.key);
  if(out){fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,name),stored);}
  old+=src.length;packed+=stored.length;bytes+=plain.length;
  log.push({id:s.key,before:src.length,after:stored.length,ms:t});
}
console.log(JSON.stringify({count:log.length,old,packed,bytes,slow,total,log},null,2));
