// 验 35 株四季生长画稿。在真正的浏览器 2D 画布上比较四个阶段、透明边、盆沿和可重复性。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const out=process.argv[2],root=path.resolve(__dirname,'../renderer/js');
const plants=[...fs.readFileSync(path.join(root,'life.js'),'utf8').matchAll(/\bpl\('([a-z]+)', \{ name: '([^']+)'/g)].map(m=>m.slice(1,3));
assert.equal(plants.length,35);
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.BROWSER_PATH||undefined,
   args:['--disable-gpu','--disable-webgl','--disable-background-networking']});
 try{
   const page=await browser.newPage({viewport:{width:880,height:960}});
   await page.setContent('<body style="margin:0;background:#fcf7ea"><main></main></body>');
   await page.evaluate(()=>{window.PP={};});
   await page.addScriptTag({path:path.join(root,'plantPlates.js')});
   const result=await page.evaluate(plants=>{
     const errors=[],stages=[],faces=new Set(),cost=[];let variants=0;
     const grid=document.querySelector('main');
     function sheet(name,width,count){
       const el=document.createElement('section');el.id=name;
       Object.assign(el.style,{display:'grid',gridTemplateColumns:'repeat('+count+',1fr)',width:width+'px',background:'#faf7ea'});grid.append(el);return el;
     }
     const packets=sheet('packets',490,7),seen=new Set();
     const ripe=sheet('ripe',840,7),later=sheet('rare',736,8),seed=sheet('seed',736,8),early=sheet('crops',736,8);
     function put(root,img,name){
       const box=document.createElement('div');
       box.style='text-align:center;font:13px Microsoft YaHei;color:#2b434e;padding-bottom:6px';
       img.style='width:97%;height:auto;display:block;margin:auto';
       box.append(img,name);root.append(box);
     }
     for(const [i,[id,n]] of plants.entries()){
       const history=new Set(),bag=document.createElement('canvas');
       PP.plantPlate(bag,id,0,{pot:false});
       const rgba=bag.getContext('2d').getImageData(0,0,bag.width,bag.height).data;
       let full=0,border=0;
       for(let a=3,j=0;a<rgba.length;a+=4,j++)if(rgba[a]>120){
         full++;
         if(!(j%bag.width)||j%bag.width===bag.width-1||j<bag.width||j>=bag.width*(bag.height-1))border++;
       }
       if(border||full<bag.width*bag.height*.37)errors.push([id,'seed packet',full,border]);
       put(packets,bag,n);seen.add(bag.toDataURL());
       for(let k=0;k<4;k++){
         const cv=document.createElement('canvas'),start=performance.now(),opts={variant:i%3};
         PP.plantPlate(cv,id,k,opts);cost.push(performance.now()-start);
         const w=cv.width,h=cv.height,p=cv.getContext('2d').getImageData(0,0,w,h).data;
         let touch=0,above=0;
         for(let j=0;j<w*h;j++)if(p[4*j+3]>128){
           if(j<w||j>=w*(h-1)||j%w===0||j%w===w-1)touch++;
           if(j<w*h*.654)above++;
         }
         if(touch||above<15)errors.push([id,k,touch,above]);
         for(const scale of [2,5]){
           const copy=document.createElement('canvas'),zoom=scale===2?1.5:4;
           PP.plantPlate(copy,id,k,{scale,pot:true});
           const {width:x,height:y}=copy;
           if(x!==112*zoom||y!==116*zoom)errors.push([id,k,scale,'分辨率']);
           const data=copy.getContext('2d',{willReadFrequently:true}).getImageData(0,0,x,y).data;
           let cut=0;
           for(let row=0;row<y;row++)cut+=(data[4*x*row+3]+data[4*x*(row+1)-1]);
           for(let col=0;col<x;col++)cut+=(data[4*col+3]+data[4*(x*(y-1)+col)+3]);
           if(cut)errors.push([id,k,scale,'触边',cut]);
           copy.width=0;
           variants++;
         }
         const raw=cv.toDataURL();
         const b=document.createElement('canvas');PP.plantPlate(b,id,k,opts);
         if(raw!==b.toDataURL())errors.push([id,k,'时序漂移']);
         history.add(raw);
         if(k===3){
           const f=document.createElement('canvas');PP.plantPlate(f,id,3,{variant:0});
           faces.add(f.toDataURL());put(ripe,f,n);
         }
         put(i>=22?later:i<12?seed:early,cv,k===0?n:'');
       }
       if(history.size!==4)errors.push([id,'重复阶段']);
       stages.push(history.size);
     }
     const page=(id,opts)=>{
       const cv=document.createElement('canvas');PP.plantPlate(cv,id,3,opts);return cv.toDataURL();
     };
     if(page('lotus',{})===page('lotus',{dusk:true}))errors.push(['睡莲','夜间未合拢']);
     if(page('moonfern',{})!==page('moonfern',{dusk:true}))errors.push(['非开闭花','受夜色干扰']);
     if(page('moonfern',{empty:true})!==page('orchid',{empty:true}))errors.push(['空盆残影']);
     if(page('lotus',{empty:true})!==page('seagrape',{empty:true}))errors.push(['空水盆残影']);
     cost.sort((a,b)=>a-b);
     return {errors,variants,packets:seen.size,uniqueMature:faces.size,states:stages.reduce((a,b)=>a+b),medianMs:cost[70],p95Ms:cost[132]};
   },plants);
   if(out){
     fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'result.json'),JSON.stringify(result,null,2));
     for(const id of ['ripe','rare','seed','crops','packets'])await page.locator('#'+id).screenshot({path:path.join(out,id+'.png')});
   }
   console.log(JSON.stringify(result));assert.equal(result.states,140);assert.equal(result.packets,35);assert.equal(result.uniqueMature,35);assert.deepEqual(result.errors,[]);
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
