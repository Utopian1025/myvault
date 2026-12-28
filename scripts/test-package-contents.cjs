// 构建后在项目根运行 node scripts/test-package-contents.cjs <app.asar> [证据.json]
// 逐字节核对交付给玩家的游戏文件。构建器会改写根 package.json，仅比对运行时字段。
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const asar=require('@electron/asar'),meta=require('../package.json');
const target=path.resolve(process.argv[2]),root=path.resolve(__dirname,'..');
const actual=JSON.parse(asar.extractFile(target,'package.json'));
for(const field of ['version','main','name'])assert.equal(actual[field],meta[field]);
const wanted=['main.js','preload.js','updater.js','changelog.json'];
const slash=f=>f.split(path.sep).join('/');
for(const dir of ['renderer','assets']){
  for(const entry of fs.readdirSync(path.join(root,dir),{recursive:true,withFileTypes:true})){
    if(entry.isFile())wanted.push(slash(path.relative(root,path.join(entry.parentPath,entry.name))));
  }
}
const entries=new Set(asar.listPackage(target).map(s=>slash(s.slice(1))));
const totals={};
for(const name of wanted){
  assert(entries.has(name),'文件缺失 '+name);
  const src=fs.readFileSync(path.join(root,name)),data=asar.extractFile(target,path.normalize(name));
  assert(data.equals(src),'内容已改变 '+name);
  const k=name.startsWith('renderer/art/')?name.split('/').slice(0,3).join('/'):name.split('/')[0];
  totals[k]=(totals[k]||0)+data.length;
}
for(const name of entries){
  if(name==='package.json'||name==='node_modules'||name.startsWith('node_modules/'))continue;
  assert(wanted.includes(name)||wanted.some(n=>n.startsWith(name+'/')),'意外文件 '+name);
}
assert([...entries].some(n=>n.endsWith('uiohook-napi.node')),'缺少桌面输入模块');
const result={version:actual.version,bytes:fs.statSync(target).size,verified:wanted.length,totals};
if(process.argv[3])fs.writeFileSync(process.argv[3],JSON.stringify(result,null,2));
console.log(result.version,result.verified,result.bytes);
