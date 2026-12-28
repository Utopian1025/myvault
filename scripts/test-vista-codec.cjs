// 在隔离的无网络 Chromium 中解码两份等尺寸全景，按每像素最大通道误差判定长尾。
// node scripts/test-vista-codec.cjs [原稿目录] [远景目录] [报告.json]
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const {readVista}=require('./vista-image.cjs');
const [first,current=path.resolve(__dirname,'../renderer/art/vistas'),out]=process.argv.slice(2);
assert(first&&path.resolve(first)!==path.resolve(current),'单独指定原稿和成品');
const list=dir=>fs.readdirSync(dir).filter(s=>s.endsWith('.js')).sort();
async function compare({before,after}){
 const decode=async url=>{
   const im=new Image();im.src=url;await im.decode();
   const c=document.createElement('canvas');
   c.width=im.naturalWidth;c.height=im.naturalHeight;
   const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(im,0,0);
   return ctx.getImageData(0,0,c.width,c.height);
 };
 const a=await decode(before),b=await decode(after);
 const {width:w,height:h}=a,top=w*Math.ceil(h*.45)*4;
 if(b.width!==w||b.height!==h)throw Error('尺寸变化');
 let mae=0,sky=0,sq=0,max=0,bi=0,p99=0,dark=0,alpha=0;
 const hist=new Uint32Array(256);
 for(let i=0;i<a.data.length;i+=4){
   if(a.data[i+3]!==b.data[i+3])alpha++;
   if(Math.max(b.data[i],b.data[i+1],b.data[i+2])<16)dark++;
   let peak=0;
   for(let j=i;j<i+3;j++){
     const d=Math.abs(a.data[j]-b.data[j]);
     peak=Math.max(peak,d);mae+=d;sq+=d*d;
     if(i<top)sky+=d;
   }
   hist[peak]++;max=Math.max(peak,max);
 }
 for(let j=0;j<hist.length;j++){bi+=hist[j];if(bi>=w*h*.99){p99=j;break;}}
 const r=n=>+n.toFixed(5);
 return {w,h,max,alpha,p99,mae:r(mae/(w*h*3)),sky:r(sky/(top*.75)),dark:r(dark/(w*h)),
   psnr:sq?r(10*Math.log10(255*255*w*h*3/sq)):null};
}
(async()=>{
 const retired=new Set(['downs.js','cavern.js','luminous.js']);
 const names=list(first).filter(n=>!retired.has(n));assert.equal(names.length,19);assert.deepEqual(names,list(current));
 const browser=await chromium.launch({executablePath:process.env.BROWSER_PATH||undefined,headless:true,args:['--disable-gpu']});
 const report={engine:browser.version(),sources:[],checks:[]};
 try{
   const page=await browser.newPage();
   await page.route('**/*',r=>r.abort());
   for(const file of names){
      const a=readVista(path.join(first,file)),b=readVista(path.join(current,file));
      const q=await page.evaluate(compare,{before:a.url,after:b.url});
      const identical=q.psnr===null;
      const ok=q.w===a.width&&q.h===a.height&&q.w===b.width&&q.h===b.height&&
         q.alpha===0&&q.dark<.55&&(identical||q.psnr>=40)&&q.mae<1.85&&q.p99<=12&&q.sky<=1.54;
      report.sources.push({file,before:a.format,after:b.format});
      report.checks.push({file,...q,identical,ok});
      if(out)fs.writeFileSync(out,JSON.stringify(report,null,2));
      console.log(file,q.w,q.h,q.psnr??'相同',q.mae,q.p99,q.sky,ok);
   }
   assert.deepEqual(report.checks.filter(e=>!e.ok),[]);
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
