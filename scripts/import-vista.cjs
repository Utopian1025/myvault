// node scripts/import-vista.cjs <name> <image.png>
// 以原始 PNG 字节封装。file:// 的图片不能作为普通浏览器的 WebGL 纹理，
// 加载独立脚本中的 data: 源，保留离线启动及相册导出，不需要放宽浏览器权限。
const fs=require('node:fs'),path=require('node:path');
const [name,src]=process.argv.slice(2);
if(!/^[a-z][a-z-]{0,32}$/.test(name)||!src)throw Error('需要英文素材名和 PNG 路径');
const bytes=fs.readFileSync(src);
if(bytes.toString('hex',0,8)!=='89504e470d0a1a0a')throw Error('仅接受 PNG 远景原图');
const data=bytes.toString('base64');
const folder=path.resolve(__dirname,'..','renderer','art','vistas');
fs.mkdirSync(folder,{recursive:true});
const output=path.join(folder,name+'.js');
fs.writeFileSync(output,'// import-vista.cjs / '+name+'\ndocument.currentScript.vista="data:image/png;base64,'+data+'";\n');
if(!Buffer.from(fs.readFileSync(output,'utf8').split('base64,')[1].split('"')[0],'base64').equals(bytes)) throw Error('图片不一致');
console.log(name,bytes.readUInt32BE(16),bytes.readUInt32BE(20),bytes.length);
