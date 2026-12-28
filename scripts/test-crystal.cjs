// 在隔离页中直接调镜头取标准样片。按钮、鼠标、键盘、恢复另由 test-native-window 实走。
// node scripts/test-crystal.cjs 证据目录 castle,farm,metro,sea day,night 610 0,1,2
// 地点 all 包括 19 个地上地点与林间泉、自然礁区的两处下潜点。用 turn 连拍转向球底再转回的过程。
'use strict';
const {runPlaytest}=require('./playtest-browser.cjs');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const [folder,worlds='castle,metro,farm,sea',hours='day',D='646',views='0']=process.argv.slice(2);
const size=Number(D);
const opts={nativeGPU:process.env.DESKTOPIA_GPU==='1',viewport:{width:Math.max(size+94,813),height:size+110},async setup(page){
  page.setDefaultTimeout(150000);await page.addInitScript(()=>{
    window.requestAnimationFrame=()=>0;
    let seed=375199;
    Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  });
  page.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(0,470));});
}};
fs.mkdirSync(folder,{recursive:true});
const record={checks:[],issues:[]},write=()=>fs.writeFileSync(path.join(folder,'all.json'),JSON.stringify(record,null,2));
async function run(page){
 await page.evaluate(async (size)=>{
   const P=PP,G=P.G,I=P.isle,S=G.save.settings;
   P.noWarm=true;G.save.flags.journalWelcome=1;
   Object.assign(S,{islePix:false,fpQ:'fine',pet3d:true,fpKeysHide:true,fpFull:false,fpMouse:false,fpDist:7,worldHigh:false,
     planetBox:{cx:.5,cy:.5,size},fpBox:{cx:.5,cy:.5,size}});
   const env=P.env.get(),h={};
   P.env.get=()=>({...env,...h});
   P.season=()=>h.season||'spring';
   if(!P.g3.init()||!await P.g3.fullWorld())throw Error('WebGL 2');
   await P.HORIZON.prepare(null).ready;
   if(!P.JOURNEY.enter(false,true))throw Error('无法进入水晶球');
   const cv=document.createElement('canvas');
   cv.width=G.W;cv.height=G.H;
   const ctx=cv.getContext('2d');
   const gl=P.g3.canvas().getContext('webgl2');
   // 取第一遍的不透明世界及加入球底后的掩码。把 MSAA 解析到测试专用颜色缓冲，
   // 在天光和玻璃把背景完全填实以前，单独检查真实的轮廓与空洞。
   const source=P.CRYSTAL.bed;let before,after;
   function silhouette(w,h,gl,o,checkBed){
     const output=gl.createFramebuffer(),tex=gl.createTexture();
     const old=gl.getParameter(gl.FRAMEBUFFER_BINDING),oldTex=gl.getParameter(gl.TEXTURE_BINDING_2D);
     const bytes=new Uint8Array(w*h*4);
     try{
       gl.bindTexture(gl.TEXTURE_2D,tex);gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA8,w,h);
       gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,output);
       gl.framebufferTexture2D(gl.DRAW_FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);
       gl.blitFramebuffer(0,0,w,h,0,0,w,h,gl.COLOR_BUFFER_BIT,gl.NEAREST);
       gl.bindFramebuffer(gl.READ_FRAMEBUFFER,output);
       gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
     }finally{
       gl.bindTexture(gl.TEXTURE_2D,oldTex);
       gl.bindFramebuffer(gl.FRAMEBUFFER,old);gl.deleteTexture(tex);gl.deleteFramebuffer(output);
     }
     const c=Math.cos(o.crystal.pitch),s=Math.sin(o.crystal.pitch),D=4.67;
     let count=0,left=2,right=-2,top=-2,bottom=2,radius=0,spill=0,voids=0,required=0;
     for(let j=1;j<h;j+=2)for(let i=1;i<w;i+=2){
       const x=(2*i+1)/w-1,y=(2*j+1)/h-1,r=x*x+y*y;
       const alpha=bytes[(j*w+i)*4+3];
       if(alpha>152){
         count++;left=Math.min(left,x);right=Math.max(right,x);
         bottom=Math.min(bottom,y);top=Math.max(top,y);radius=Math.max(radius,r);
         if(r>.973**2)spill++;
       }
       if(!checkBed||r>.954**2)continue;
       // 正交投影平面上的光线落进缩小 0.8% 的球冠时，必须有实体遮挡天空。
       const A=1+r/(D*D),B=-r/D,disc=B*B-A*(r-.935**2);
       if(disc<0)continue;
       const t0=(-B+Math.sqrt(disc))/A,t1=(-B-Math.sqrt(disc))/A;
       const lowest=y*c+Math.min(t0*(s-y*c/D),t1*(s-y*c/D));
       if(lowest<o.crystal.level-(o.crystal.material===1?.009:.154)){
         required++;
         if(alpha<213)voids++;
       }
     }
     const total=w*h*Math.PI/16;
     return {left,right,bottom,top,radius:Math.sqrt(radius),span:(right-left)/2,
       body:(top-bottom)/2,coverage:count/total,spill,voids,required};
   }
   P.CRYSTAL.bed=function(gl,mk,o){
     before=silhouette(o.w,o.h,gl,o,false);
     source(gl,mk,o);
     after=silhouette(o.w,o.h,gl,o,true);
   };
   const angles=[null,[.6,.31],[-1.87,.88],[2.88,1.43],[.523,-.452],[-.98,-1.527],[1.379,.048]];
   for(let n=0;n<32;n++){
     const a=n/32*Math.PI*2;
     // 首先平视，依次朝下方、背面和上方转动，经过球底的最大倾角。
     angles.push([.53+a,-1.533*Math.sin(a)]);
   }
   // 选构图和查接缝时把俯仰固定，逐个方位比较。俯视/仰视仍走原来的 turn。
   for(let n=0;n<16;n++)angles.push([n*Math.PI/8,.472]);
   const dives={spring:null,reef:'sea',shoal:'sea',coralNorth:'sea',coralEast:'sea',coralWest:'sea',
     inlet:'beach',pond:'lake',gorge:'brook',harbour:'metro'};
   const beds={spring:[26.89,5.94],reef:[12.2,41.6],coralNorth:[30.845,5.82],
     coralEast:[35.303,42.26],coralWest:[4.521,27.827]};
   const shot=async(id,day,index)=>{
     const name=id;
     const below=Object.hasOwn(dives,id);
     id=below?dives[id]:id==='castle'?null:id;
     const hour=day==='night'?23:day==='dusk'?18.5:day==='dawn'?6.2:13;
     const rain=day==='rain'?1:0,snow=day==='snow'?1:0;
     h.season=snow?'winter':'spring';
     h.time={...env.time,hour,light:day==='night'?.07:day==='dusk'?.39:1,rise:6,set:18.15,minutes:Math.floor(hour*60),phase:rain||snow?'day':day,season:snow?'winter':'spring'};
     h.fx={...env.fx,dark:0,cloud:rain*.7+snow*.52,snow,rain,storm:false,wind:.23};
     await P.HORIZON.prepare(id).ready;
     if(I.dest()!==id){
       I.travel(id);if(I.dest()!==id)throw Error('未到 '+id);
     }
     const f=I.fpState(),state=f.q;
     if(below){
       const D=I.fpDebug,at=beds[name]||P.DEST.habitat(id);
       let ok;
       for(let r=0;r<6&&!ok;r+=.26)for(let a=0;a<6.28;a+=.384){
         const u=at[0]+r*Math.cos(a),v=at[1]+r*Math.sin(a),water=D.waterAt(u,v);if(!water)continue;
         const z=water.z-4.25,bed=D.surf(u,v,z+.08);
         if(!Number.isFinite(bed.z)||bed.z>z-.04||D.bodyHits(u,v,z,3.1))continue;
         ok={u,v,z,lv:1};break;
       }
       if(!ok)throw Error('没有下潜点');
       Object.assign(state,ok);Object.assign(f,{swim:true,under:true,air:false,waterPose:null,eyeH:null,vz:0,safe:null});
     }else if(f.swim){
       throw Error('请先跑陆地再跑潜水画面');
     }
     if(!S.planetView)P.JOURNEY.planet();
     f.last=performance.now();f.keys.clear();
     const pose=angles[index];if(pose===undefined)throw Error('没有这个角度');
     S.crystalAngle=pose?{yaw:pose[0],pitch:pose[1]}:null;
     P.CRYSTAL.close();
     const t=performance.now();
     ctx.clearRect(0,0,cv.width,cv.height);
     I.renderBack(ctx);I.renderFront(ctx);
     const cost=performance.now()-t;
     const b=P.WORLD_WINDOW.bounds(),x=P.CRYSTAL.canvas();
     if(!x||!b||b.type!=='planet')throw Error('未成像');
     if(f._err||f._herr||f._petError)throw Error(f._err||f._herr||f._petError);
     const p=x.getContext('2d').getImageData(0,0,x.width,x.height).data;
     let inside=0,leaks=0,bright=0,luma=0,count=0,hash=0;
     for(let y=0;y<x.height;y+=3)for(let i=0;i<x.width;i+=3){
       const n=(y*x.width+i)*4,r=Math.hypot((y+.5)/x.height-.5,(i+.5)/x.width-.5);
       if(r>.499&&p[n+3])leaks++;
       if(r<.45){
         if(p[n+3]>245)inside++;
         const t=(.23*p[n]+.67*p[n+1]+.10*p[n+2]);
         luma+=t;if(t>251)bright++;count++;
         hash=Math.imul(hash^Math.round(t),16777619)>>>0;
       }
     }
     const err=gl.getError();
     if(err||gl.isContextLost())throw Error('图形错误 '+err);
     if(!P.fpOwns(f.p)||f._hero?.frame.p!==f.p)throw Error('丢失主角');
     if(below!==!!P.CRYSTAL.report.submerged||below&&!f.under)throw Error('水层未跟随伙伴');
     if(!before||!after||after.voids||after.spill||before.spill||after.span<.776||
         after.coverage<.248||before.coverage<.105)throw Error('轮廓异常 '+JSON.stringify({before,after}));
     if(leaks||inside<count*.996||bright>count*.2||luma<12*count)throw Error(JSON.stringify({count,inside,leaks,bright,luma:luma/count}));
     return {name,day,index,cost,before,after,info:{...P.CRYSTAL.report},who:f.p.d.species,at:{...state,under:!!f.under,swim:!!f.swim},inside,count,leaks,
       luma:Math.round(luma/count),hash,picture:x.toDataURL().split(',')[1]};
   };
   // 通过真实按钮展开。切换时以 30 Hz 重放原镜轨，远、近端分别取当前像素；
   // 既不以切换字段代替点击，也不把取证读回的延时当作游戏帧耗。
   const W=P.WORLD_WINDOW;
   function button(){
     const b=W.bounds();
     const el=document.querySelector('[data-pw="expand"]');
     if(!el||!b||b.type!=='planet')throw Error('缺少展开世界按钮');
     const r=el.getBoundingClientRect(),x=r.x+r.width*.5,y=r.y+r.height*.5;
     return {x,y,cx:b.cx,cy:b.cy,own:el.contains(document.elementFromPoint(x,y)),q:{...I.fpState().q},a:W.crystalAngles()};
   }
   function tapped(before){
     const step=W.step,frames=[],images=[],f=I.fpState(),who=f.p;
     let clock=performance.now();
     if(!W.transition()||W.transition().to!=='world')throw Error('点按未命中展开');
     try{
       W.step=(_,L)=>step(clock,L);
       I.frameChange();
       for(let i=0;i<68;i++){
         clock+=1000/30;ctx.clearRect(0,0,cv.width,cv.height);I.renderBack(ctx);I.renderFront(ctx);
         const v=W.bounds(),active=!!W.transition();
         if(I.fpState()!==f||f.p!==who||!P.fpOwns(who)||!f.under||!f.swim||gl.getError()||gl.isContextLost())throw Error('主角或水层丢失');
         if(Math.hypot(f.q.u-before.q.u,f.q.v-before.q.v)>.08)throw Error('切换导致移位');
         if(f._err||f._herr||f._petError)throw Error(f._err||f._herr||f._petError);
         const center=!!W.hit(v.cx,v.cy);
         if(!center||W.hit(v.cx-v.w*.58,v.cy))throw Error('画面与点按区域分离');
         frames.push({i,type:v.type,orb:W.transition()?.orb||0,q:{...f.q},center});
         if(!i||i%5===0||!active){
           const x=document.createElement('canvas');x.width=x.height=size;
           x.getContext('2d').drawImage(cv,v.x,v.y,v.w,v.h,0,0,size,size);
           images.push({i,data:x.toDataURL().split(',')[1]});
         }
         if(!active)break;
       }
       if(W.transition()||S.planetView||W.bounds()?.type!=='world')throw Error('展开没有结束 '+JSON.stringify({last:frames.at(-1),type:W.bounds()?.type,on:S.planetView,u:W.transition()?.u,goal:W.transition()?.goal,steps:W.transition()?.frames}));
     }finally{W.step=step;}
     return {before,frames,images};
   }
   window.tryBall={shot,button,tapped};
 },size);
 const sites=worlds==='all'?await page.evaluate(()=>['castle',...Object.keys(PP.DEST.B),'spring','reef','shoal']):worlds.split(',');
 const samples=views==='turn'?Array.from({length:32},(_,i)=>i+7):views==='sides'?Array.from({length:16},(_,i)=>i+39):views.split(',').map(Number);
 for(const id of sites)for(const day of hours.split(','))for(const i of samples){
   const label=id+'_'+day+'_'+i;
   try{
     const data=await page.evaluate(([id,day,i])=>tryBall.shot(id,day,i),[id,day,i]);
     fs.writeFileSync(path.join(folder,label+'.png'),Buffer.from(data.picture,'base64'));delete data.picture;
     console.log(label,Math.round(data.cost),Math.round(data.info.rad),data.luma,data.hash);
     record.checks.push(data);
   }catch(e){
     console.error(label,String(e).slice(0,437));
     const missed=await page.evaluate(()=>PP.CRYSTAL.canvas()?.toDataURL().split(',')[1]).catch(()=>null);
     if(missed)fs.writeFileSync(path.join(folder,label+'_rejected.png'),Buffer.from(missed,'base64'));
     record.issues.push([label,String(e)]);write();
     if(!record.checks.length||record.issues.length>5)throw e;
   }
   write();
 }
 if(process.argv.includes('--tap')){
   const center=await page.evaluate(()=>tryBall.button());
   await page.mouse.move(center.cx,center.cy);
   await page.mouse.move(center.x,center.y,{steps:5});await page.waitForTimeout(180);
   const b=await page.evaluate(()=>tryBall.button());
   assert(b.own,'展开按钮被遮挡 '+JSON.stringify(b));
   await page.mouse.click(b.x,b.y);
   const result=await page.evaluate(before=>tryBall.tapped(before),b);
   for(const {i,data} of result.images)fs.writeFileSync(path.join(folder,'tap-'+i+'.png'),Buffer.from(data,'base64'));
   delete result.images;record.tap=result;write();
 }
 assert.equal(record.issues.length,0);
 assert.equal(new Set(record.checks.map(q=>q.hash)).size,record.checks.length,'站点或视角变化后图像仍然相同');
 return {photos:record.checks.length};
}
runPlaytest(run,opts).catch(e=>{record.error=String(e);write();console.error(e);process.exitCode=1;});
