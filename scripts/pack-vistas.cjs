// 保持原尺寸，以原稿作唯一输入。此脚本只在开发机使用，不给桌宠增加依赖。
// node scripts/pack-vistas.cjs [原稿目录] [新建目录]  需开发机的 sharp
'use strict';
const {readVista}=require('./vista-image.cjs');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const crypto=require('node:crypto'),sharp=require(process.env.SHARP_MODULE||'sharp');
sharp.concurrency(1);sharp.cache(false);
const [from,to]=process.argv.slice(2);
assert(from&&to&&path.resolve(from)!==path.resolve(to),'必须分别指定原稿和输出目录');
assert(!fs.existsSync(to)||!fs.readdirSync(to).length,'请指定空的输出目录');
fs.mkdirSync(to,{recursive:true});
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
function score(a,b,w,h){
 let e=0,max=0,ss=0,sk=0,p=0,near=0;const bins=new Uint32Array(256);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=(y*w+x)*3;let peak=0,cd=0;
  for(let j=0;j<3;j++){const q=Math.abs(a[i+j]-b[i+j]);peak=Math.max(q,peak);ss+=q*q;e+=q;cd+=q;}
  if(y<Math.ceil(h*.45))sk+=cd;bins[peak]++;max=Math.max(max,peak);
 }
 for(let i=0;i<256;i++){near+=bins[i];if(near>=w*h*.99){p=i;break;}}
 const r=x=>+x.toFixed(3);
 return {mae:r(e/(w*h*3)),sky:r(sk/(w*Math.ceil(h*.45)*3)),p99:p,max,psnr:r(10*Math.log10(255*255*w*h*3/ss))};
}

const fits=r=>r.psnr>=40&&r.mae<1.85&&r.p99<=12&&r.sky<=1.54;
const raw=input=>sharp(input).removeAlpha().raw().toBuffer({resolveWithObject:true});
const trials=[{quality:94},{quality:97},{quality:74,nearLossless:true}];
async function pack(file){
  const source=readVista(path.join(from,file)),{bytes,width:w,height:h}=source;
  const pixels=await raw(bytes);
  assert.equal(pixels.info.width,w);assert.equal(pixels.info.height,h);
  const oldSize=Buffer.byteLength(source.source);
  let body=source.source,opt=null;
  // 已是 WebP 的维洛拉港只验不转，避免重复有损重压。
  if(source.format==='png'){
    const info=await sharp(bytes).stats();assert(info.isOpaque,'需要单独处理透明度 '+file);
    for(const trial of trials){
      const next=await sharp(bytes).removeAlpha().webp({...trial,effort:5,smartSubsample:true}).toBuffer();
      const {data:b,info}=await raw(next);
      assert.equal(info.width,w);assert.equal(info.height,h);assert.equal(info.channels,3);
      if(!fits(score(pixels.data,b,w,h)))continue;
      const packed='// 原始分辨率 '+w+' × '+h+'，'+(trial.nearLossless?'近无损 ':'')+'WebP '+trial.quality+'。原稿和复验见 docs/B9天空与光照.md。\n'+
        'document.currentScript.vista="data:image/webp;base64,'+next.toString('base64')+'";\n';
      if(Buffer.byteLength(packed)<oldSize){body=packed;opt=trial;}
      break;
    }
  }
  fs.writeFileSync(path.join(to,file),body,{flag:'wx'});
  const check=readVista(path.join(to,file));
  assert.equal(check.width,w);assert.equal(check.height,h);
  const out=await raw(check.bytes);
  const fidelity=score(pixels.data,out.data,w,h);
  assert(fits(fidelity),file);
  return {file,w,h,oldSize,newSize:Buffer.byteLength(body),inputSHA256:hash(bytes),outputSHA256:hash(check.bytes),opt,...fidelity,
    psnr:Number.isFinite(fidelity.psnr)?fidelity.psnr:'完全一致'};
}
(async()=>{
  const list=fs.readdirSync(from).filter(s=>s.endsWith('.js')).sort();
  const report={files:[],before:0,after:0};
  for(const n of list){
    const q=await pack(n);report.files.push(q);report.before+=q.oldSize;report.after+=q.newSize;
    console.log(n,q.newSize,q.opt,q.psnr,q.p99,q.sky);
  }
  fs.writeFileSync(to+'.json',JSON.stringify(report,null,2));
  console.log('远景合计',report.files.length,report.before,report.after);
})().catch(e=>{console.error(e);process.exitCode=1;});
