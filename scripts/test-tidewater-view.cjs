// node scripts/test-tidewater-view.cjs 输出目录 宽 高 [--short] [--ride] [--survey] [--restore] [--splash] [--prime|--cold] [--one]
// 路线上抽取静止机位，使用实际航图、相机变换、天空和海面。乘车走动另在主流程实测。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {runPlaytest}=require('./playtest-browser.cjs');
const [out,w='864',h='576',...args]=process.argv.slice(2);
fs.mkdirSync(out,{recursive:true});
// --against=304x192 只在隔离页面并排使用两种镜像分辨率。复用同一个设备和同一批预热后的实体，
// 双方的几何、天气、舱内座位与拍摄时刻一致。--doors 连拍停站开关门，--fringe 比较晨昏斜光。
const testSize=args.find(x=>x.startsWith('--against='))?.split('=')[1];
const detail=args.includes('--detail');
assert(!detail||testSize,'--detail 需要 --against 指定对照尺寸');
const opts={viewport:{width:+w,height:+h},async setup(page){
  await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;});
  if(args.includes('--motion'))assert(testSize,'--motion 需要 --against');
  if(!testSize)return;
  assert(/^\d{2,3}x\d{2,3}$/.test(testSize));
  const [mw,mh]=testSize.split('x').map(Number);
  const source=fs.readFileSync(path.join(__dirname,'../renderer/js/tidewater.js'),'utf8');
  const alternative=(x,y,name)=>{
    const copy=source.replace(/const MW=\d+,MH=\d+;/,'const MW='+x+',MH='+y+';');
    assert.notEqual(copy,source,'对照尺寸未改变');
    return copy.replace('P.TIDEWATER={','window.'+name+'={');
  };
  let body=source+'\n'+alternative(mw,mh,'tideControl');
  // 第三组较密的镜面只给固定帧做误差对照，不参与计时，正式游戏不分配这张图。
  if(detail)body+='\n'+alternative(768,480,'tideDetail');
  if(args.includes('--motion')){
    const fresh=source.replace('if(q&&c.shape===shape','if(false&&q&&c.shape===shape');
    assert.notEqual(fresh,source,'镜面复用处已改动');
    body+='\n'+fresh.replace('P.TIDEWATER={','window.tideFresh={');
  }
  await page.route('**/renderer/js/tidewater.js',r=>r.fulfill({body,contentType:'text/javascript'}));
}};
runPlaytest(async page=>{
 const report=await page.evaluate(async({w,h,ride,prime,cold,splash})=>{
   const P=PP,g=P.g3,A=P.AIRWAYS,T=P.TIDEWAY,H=P.HORIZON;
   const boot=performance.now();
   let primed=0,points=0;
   // 冷启比较只改预热时机。两条路径用同一版着色器、相机、场景和几何。
   const warm=P.TIDEWATER.prelink,beforeLink=H.prelink;
   if(cold)P.TIDEWATER.prelink=()=>{};
   else if(prime)H.prelink=function(...args){beforeLink(...args);primed++;warm(...args);};
   if(!g.init())throw Error('WebGL2');
   const gl=g.canvas().getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info');
   const driver=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);
   const plates=T.stops.map(s=>H.prepare(s.id));await Promise.all([A.warm('home'),g.fullWorld(),...plates.map(o=>o.ready)]);
   if(!P.TIDEWATER||A.shells.size!==A.all.length)throw Error('航图或海面依赖未接入');
   const linked=performance.now()-boot;
   const saved=P.env.get();
   P.season=()=>'summer';
   const controls=[null,window.tideControl,window.tideDetail,window.tideFresh],sizes=[];
   let versus=0,shapeProbe=false,owned=null,footprint=null;
   window.useMirror=on=>{if(on&&!controls[+on])throw Error('镜面反例未加载');versus=+on;};
   window.sizes=()=>sizes;
   let frame,block,count=0,muted=false,refresh=0,wetCost=0;
   const start=performance.now();
   const draw=P.TIDEWATER.draw,share=P.TIDEWATER.reflect;
   // 透射遍必须和外海读取同一个采样器。多套着色程序只在对照页存在。
   if(share)P.TIDEWATER.reflect=function(...args){return (controls[versus]?.reflect||share)(...args);};
   const arrays=gl.drawArrays;
   const shell=P.SKYLANDS.draw;
   P.SKYLANDS.draw=function(gl,o){
     if(o.tideMirror){
       refresh++;
       if(shapeProbe){
         const item={frame:gl.getParameter(gl.FRAMEBUFFER_BINDING)};
         if(!item.frame||gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('切换画册尺寸后镜面目标失效');
         for(const id of ['COLOR_ATTACHMENT0','DEPTH_ATTACHMENT']){
           item[id]=gl.getFramebufferAttachmentParameter(gl.FRAMEBUFFER,gl[id],gl.FRAMEBUFFER_ATTACHMENT_OBJECT_NAME);
           if(!item[id])throw Error('切换画幅时丢失镜像附件 '+id);
         }
         if(owned&&Object.keys(item).some(k=>item[k]!==owned[k]))throw Error('切换画幅时重复分配倒影');
         owned=item;
         footprint=Array.from(gl.getParameter(gl.VIEWPORT)).slice(2);
       }
       if(controls[1]&&!sizes[versus])sizes[versus]=Array.from(gl.getParameter(gl.VIEWPORT)).slice(2);
     }
     return shell.apply(this,arguments);
   };
   P.TIDEWATER.draw=function(){
     count++;if(muted)return;
     const before=performance.now();
     if(splash)gl.drawArrays=function(mode,start,n){
       if(mode===gl.POINTS)points+=n;
       return arrays.call(this,mode,start,n);
     };
     try{return (controls[versus]?.draw||draw).apply(this,arguments);}
     finally{if(splash)gl.drawArrays=arrays;wetCost+=performance.now()-before;}
   };
   async function shot({stop=0,offset=0,side=0,x=0,lift=7.3,turn=90,pitch=-.16,time=38.156,weather='day',msaa=true,station=false,
                         direction=1,seat=null,width=w,height=h,frameOnly=false,entry=false,plain=false,aimSun=false,cover=false}){
     if(ride&&!frameOnly){
       const st=T.stops[stop],tracks=P.TIDE_TRACK;
       tracks.prepare(st,'summer',false,true);
       const before=performance.now();
       while(!tracks.ready(st,'summer',false)){
         if(performance.now()-before>30000)throw Error('铁路细节未就绪 '+st.key);
         await new Promise(r=>setTimeout(r,14));
       }
     }
     const st=T.stops[stop],base=st.island,car=T.car(st.s+offset,station?0:8.71*direction,direction);
     let seated;
     if(seat!==null){
       const pet=P.Pet.create('cat','orange','观潮');
       seated=P.TIDE_CAR.pose(pet,{seat,sit:1,t:time});
       [x,side,lift]=seated.eyes;
       turn=seated.look*180/Math.PI;
     }
     const pt=T.point(car,x,side,lift);
     const fp={eye:A.toLocal(base,pt.x,pt.y,pt.z),yaw:car.yaw+turn*Math.PI/180,pitch,fov:1.243};
     const hour=({day:11.2,dusk:18.15,night:23.5,rain:14.2,am:6.26})[weather];
     const date=new Date(2026,6,17,Math.floor(hour),Math.round(hour%1*60));
     const phase=weather==='dusk'?'dusk':weather==='am'?'dawn':weather==='night'?'night':'day';
     const e={...saved,date,time:{hour,rise:6,set:18,phase},season:'summer',realSeason:'summer',
       fx:weather==='rain'?{wind:.938,rain:.841,cloud:.924,storm:true,dark:.72,fog:.2}:{wind:.286,cloud:.172}};
     P.env.get=P.env.at=()=>e;
     const {dir,sun,sky,gnd,lit,top,bot,solar,dim,tint,veil,mist}=H.siteLight(e,st.id,'summer',e.fx);
     const horizon={id:st.id,info:plates[stop],phase:e.time.phase,tint,overcast:dim,solar,veil,mist};
     const opts={w:width,h:height,k:1,ox:0,oy:0,center:[24,24,1],camC:[24,24],radius:134,fp,shadow:false,msaa,vox:false,
       day:solar.day,skyTop:top,skyBot:bot,sun:dir,sunCol:sun,sky,gnd,lit,time,wind:e.fx.wind,rain:e.fx.rain||0,
       arch:{station:base,shell:1},tide:{time,train:car,line:T.line},horizon};
     const draws=[];
     if(aimSun)fp.yaw=Math.atan2(solar.sun[1],solar.sun[0]);
     if(ride){
       const host={st,door:+entry,moving:!station};
       opts.tide=P.TIDE_TRACK.collect(draws,base,{eye:[pt.x,pt.y,pt.z],train:car,season:'summer',snow:false,host,time,night:lit});
       if(!draws.length)throw Error('没有站台或列车');
     }else if(station){
       const m=P.TIDESTOP.mesh(st.key,{height:st.height,side:st.side});
       const c=Math.cos(st.yaw),s=Math.sin(st.yaw);
       for(let i=0;i<m.p.length;i+=3){
         const p=T.point(st,m.p[i],m.p[i+1],m.p[i+2]);
         const q=A.toLocal(base,p.x,p.y,p.z),u=m.n[i],v=m.n[i+1];
         m.p[i]=q[0];m.p[i+1]=q[1];m.p[i+2]=q[2];m.n[i]=c*u-s*v;m.n[i+1]=s*u+c*v;
       }
       frame=g.upload(m,frame,true);draws.push(frame);
     }
     if(plain)opts.tide=null;
     if(cover){
       // 务必让四角也落在实体不透明面上。验证看不到水时的遮挡分支，不能把这帧当作岛上的实景。
       if(!block){
         const m=new g.Mesh(),[u,v,z]=fp.eye;
         m.box(u-64,v-64,z-5,u+64,v+64,z-2,'#915849',0);
         block=g.upload(m);
       }
       draws.push(block);
     }
     const last=wetCost,prev=points;
     const before=count,t0=performance.now(),mirrors=refresh,cv=g.draw(draws,opts),err=frameOnly?0:gl.getError();
     const cost=performance.now()-t0;
     if(err||gl.isContextLost()||count<=before)throw Error('海面绘制失败 '+err+' '+count);
     const served={fp,seat,door:opts.tide?.open,side:opts.tide?.doorSide,train:[car.x,car.y,car.yaw],day:solar.day,station:st.key,time,weather,
       objects:draws.length,refresh:refresh-mirrors,cost,waterTime:wetCost-last,
       droplets:splash?points-prev:undefined,elapsed:performance.now()-start};
     if(!frameOnly)served.data=cv.toDataURL('image/png').split(',')[1];
     return served;
   }
   window.tideShot=shot;
   window.fitMirror=async({width,height,time})=>{
     try{
       shapeProbe=true;footprint=null;
       const f=await shot({stop:3,offset:42,side:13,x:-6.2,lift:3.7,turn:-62,pitch:-.19,weather:'dusk',width,height,time});
       if(!footprint)throw Error('窗口变化未捕获镜面');
       return {width,height,size:footprint,data:f.data};
     }finally{shapeProbe=false;}
   };
   // 测量整帧提交再单点读回，分组交替开关海面。单帧计时包括 CPU 和同步开销，不能当作纯 GPU 时间。
   window.budget=async (scenario,{n=7,groups=6,compare=false}={})=>{
     const {key,setup}=scenario,gpu=new Uint8Array(4),stride=setup.station?0:8.71*(setup.direction||1)/30;
     const meter={key,groups,n,frames:n*groups,refresh:0,ms:[],submit:[],sea:[],peak:0,windows:[0,0]};
     const finish=()=>gl.readPixels(w>>1,h>>1,1,1,gl.RGBA,gl.UNSIGNED_BYTE,gpu);
     const mark=(j,prime=false)=>shot({...setup,offset:(setup.offset||0)+j*stride,time:120+j/30,frameOnly:!prime});
     await mark(0,true);
     if(compare){
       window.useMirror(true);
       for(let k=0;k<9;k++)await mark(k);
       window.useMirror(false);
     }
     for(let k=0;k<9;k++)await mark(k);
     finish();
     for(let i=0;i<groups;i++){
       await new Promise(r=>setTimeout(r,4));
       const control=i%4===0||i%4===3;
       if(compare)window.useMirror(control);
       else muted=control;
       const start=performance.now(),first=refresh,secs=wetCost;
       let submit=0;
       for(let k=0;k<n;k++){
         const f=await mark(10+n*Math.floor(i/2)+k);
         meter.peak=Math.max(meter.peak,f.cost);submit+=f.cost;
       }
       finish();
       const full=(performance.now()-start)/n;
       meter.windows[+!control]++;
       meter.refresh+=refresh-first;
       meter.ms.push([+!control,full]);
       meter.submit.push([+!control,submit/n]);
       meter.sea.push([+!control,(wetCost-secs)/n]);
       if(gl.getError()||gl.isContextLost())throw Error('测量中设备异常 '+key);
     }
     muted=false;window.useMirror(false);
     const med=(arr,p)=>{
       const q=arr.filter(a=>a[0]===p).map(a=>a[1]).sort((a,b)=>a-b);
       return q.length?(q[(q.length-1)>>1]+q[q.length>>1])*.5:null;
     };
     meter.enabled=med(meter.ms,1);meter.disabled=med(meter.ms,0);meter.delta=meter.enabled-meter.disabled;
     meter.submitSea=med(meter.sea,1);
     if(compare){
       meter.reference=meter.disabled;meter.current=meter.enabled;
       delete meter.disabled;delete meter.enabled;
     }
     return meter;
   };
   // 在同一车窗时间轴上逐帧多画一次强制更新的倒影，区分水纹本身的变化与复用带来的偏差。
   // 低机位的车轮旁为诊断视点。固定取下半屏带状区域，报告灯、车窗、轨道等实体也占据的实际画面。
   window.mirrorJourney=async({setup,key})=>{
     const cv=document.createElement('canvas'),rw=244,rh=96;
     cv.width=rw;cv.height=rh;
     const c=cv.getContext('2d',{willReadFrequently:true}),frames=[];
     const strip=()=>{
       c.drawImage(g.canvas(),w*.119,h*.532,w*.762,h*.335,0,0,rw,rh);
       return c.getImageData(0,0,rw,rh).data;
     };
     let prior=null;
     const delta=(a,b)=>{
       let sum=0,high=0;
       for(let i=0;i<a.length;i+=4){
         const d=(Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2]))/3;
         sum+=d;if(d>19)high++;
       }
       return [sum/(rw*rh),high/(rw*rh)];
     };
     await shot(setup);
     try{
       for(let j=0;j<37;j++){
         const q={...setup,time:setup.time+j/30,offset:setup.offset+8.71*j/30,frameOnly:true};
         window.useMirror(false);
         const f=await shot(q),a=strip();
         window.useMirror(3);
         const r=await shot(q),b=strip();
         if(!r.refresh||gl.getError())throw Error('逐帧反射对照未生效');
         const [gap,outlier]=delta(a,b),[movement]=prior?delta(a,prior.a):[0],[exact]=prior?delta(b,prior.b):[0];
         frames.push({j,refresh:f.refresh,gap,outlier,movement,exact});
         prior={a,b};
       }
     }finally{window.useMirror(false);}
     return {key,frames};
   };
   window.cycle=async ()=>{
     const E=gl.getExtension('WEBGL_lose_context');
     if(!E)throw Error('浏览器没有设备重建测试支持');
     const previous=g.generation(),first=refresh;
     const event=name=>new Promise((resolve,reject)=>{
       const stop=setTimeout(()=>reject(Error(name+' 超时')),25000);
       gl.canvas.addEventListener(name,()=>{clearTimeout(stop);resolve();},{once:true});
     });
     const lost=event('webglcontextlost');E.loseContext();await lost;
     const disrupted=g.lost();
     await new Promise(r=>setTimeout(r,116));
     const ready=event('webglcontextrestored');E.restoreContext();await ready;
     if(!g.init()||g.canvas().getContext('webgl2')!==gl)throw Error('无法在原设备恢复');
     await g.fullWorld();
     frame=block=null;
     const restored=g.generation();
     const check=await shot({station:true,side:-18,time:60});
     if(!disrupted||restored===previous||first===refresh)throw Error('未重建海面和倒影');
     return {previous,disrupted,restored,refresh:refresh-first,check};
   };

   return {driver,models:A.shells.size,w,h,frames:[],primed,linked,cold,parallel:!!gl.getExtension('KHR_parallel_shader_compile')};
 },{w:+w,h:+h,ride:args.includes('--ride'),prime:args.includes('--prime'),cold:args.includes('--cold'),splash:args.includes('--splash')});
 const samples=args.includes('--ride')?[
   ['home',{station:true,side:-18}],
   ['river',{stop:1,offset:-36,x:34,side:-8.12,turn:36}],
   ['harbor',{stop:2,offset:-21,side:-11,turn:45,weather:'dusk'}],
   ['beach',{stop:3,offset:-16,side:-15,turn:61}],
   ['reef',{stop:4,offset:-11,side:-15,turn:49,weather:'am'}],
   ['lake',{stop:5,station:true,side:-18,weather:'night'}],
   ['cross',{stop:2,offset:73,seat:6,weather:'rain'}],
   ['bridge',{stop:3,offset:38,seat:0}],
   ['forward',{stop:2,offset:-66,turn:0,weather:'day',x:8.09,lift:8.633}],
   ['water',{stop:4,offset:73,x:-8.4,side:-8.85,lift:3.467,pitch:-.17,turn:62,time:29.456}],
   ['fog',{stop:4,offset:121,side:-17.54,lift:5.7,pitch:-.245,turn:67,weather:'rain',time:179.135}],
   ['turn',{stop:4,offset:213,seat:5,weather:'am'}],
   ['aft',{stop:5,offset:-45,turn:180,x:-7.822,lift:8.8,direction:-1,msaa:false}],
   ['near',{stop:1,offset:25,side:7.48,lift:1.37,pitch:-.396,turn:-46,time:68.92}],
   ['shimmer',{stop:1,offset:46,side:18.7,lift:3.425,pitch:-.15,weather:'am',aimSun:true}]
 ]:[
   ['home',{station:true,side:-18}],
   ['river',{stop:1,offset:-36,turn:13}],
   ['harbor',{stop:2,offset:-21,turn:45,weather:'dusk'}],
   ['beach',{stop:3,offset:-16,turn:61}],
   ['reef',{stop:4,offset:-11,turn:49,weather:'am'}],
   ['lake',{stop:5,station:true,side:-14,weather:'night'}],
   ['cross',{stop:2,offset:73,weather:'rain'}]
 ];
 if(args.includes('--splash')){
   const rim={stop:1,offset:73,x:-8.41,side:-4.117,lift:.859,pitch:-.089,turn:79};
   samples.push(['wet-rim',{...rim,time:105.433333}],['dry-rim',{...rim,time:27.633333}],
     ['rain-rings',{stop:4,offset:73,x:-7.76,side:4.446,lift:2.973,weather:'rain',turn:-74,pitch:-.64,time:70.5}]);
 }
 if(args.includes('--fringe')){
   for(const weather of ['am','dusk']){
     samples.push(['line-'+weather,{stop:1,offset:46,side:15.32,x:-6.72,lift:3.925,pitch:-.178,turn:-62,weather,time:73.471}],
       ['light-'+weather,{stop:3,offset:87,side:4.79,x:-3.2,lift:4.91,pitch:-.227,aimSun:true,weather,time:83.727}]);
   }
 }
 if(args.includes('--doors')){
   for(const [j,entry] of [0,.331,.682,1,.72,.411,0].entries()){
     // 把静态受测车体停在离站台 67 格的直线段，免得站台板或电池槽遮住开口。
     // 用于看门和门影，不属于站点行程，也不修改游戏里的开门规则。
     samples.push(['door-'+j,{stop:4,offset:67,station:true,side:9.21,x:-4.9,lift:4.028,pitch:-.21,turn:-64,entry,time:39+j/19}]);
   }
 }
 for(const [key,setup] of samples.slice(0,args.includes('--one')?1:args.includes('--short')?3:undefined)){
   const f=await page.evaluate(o=>tideShot(o),setup);
   fs.writeFileSync(path.join(out,key+'.png'),Buffer.from(f.data,'base64'));delete f.data;
   if(key.startsWith('door-')){
     assert.equal(f.door,setup.entry);
     assert(f.refresh>0,'车门动了但未刷新镜面');
   }
   if(testSize){
     const copies=detail?['ref','detail']:['ref'];
     for(const [i,prefix] of copies.entries()){
       const alt=await page.evaluate(async({index,o})=>{
         useMirror(index);
         try{return await tideShot(o);}finally{useMirror(false);}
       },{index:i+1,o:setup});
       assert.deepEqual(alt.fp,f.fp);
       assert.deepEqual(alt.train,f.train);
       assert.equal(alt.door,f.door);
       fs.writeFileSync(path.join(out,prefix+'-'+key+'.png'),Buffer.from(alt.data,'base64'));
     }
     report.sizes=await page.evaluate(()=>window.sizes());
     const wanted=(x,y)=>+w/+h>1.36?[x,y]:+w/+h<1/1.36?[y,x]:Array(2).fill(Math.round(Math.sqrt(x*y)/8)*8);
     assert.deepEqual(report.sizes[1],wanted(...testSize.split('x').map(Number)));
     if(detail)assert.deepEqual(report.sizes[2],wanted(768,480));
   }
   report.frames.push({key,...f});assert(Number.isFinite(f.day));
   if(args.includes('--ride'))assert(f.objects>0);
   if(key==='wet-rim')assert(f.droplets>4,'轮缘接水没有喷起水珠');
   if(key==='dry-rim')assert.equal(f.droplets,0,'轮缘离开水面后仍有水花');
   fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));
 }
 if(args.includes('--survey')||testSize){
   const scenarios=[
     ['晴天停车看岛',{station:true,side:-18,turn:90}],
     ['行驶中的侧窗',{stop:1,seat:0,offset:119}],
     ['雨中湾道',{stop:4,offset:91,x:-9.72,side:-15.3,turn:68,weather:'rain'}],
     ['高处俯瞰',{stop:1,offset:28,station:true,lift:75,pitch:-.82}],
     ['完全遮挡',{stop:1,offset:28,station:true,lift:75,pitch:-1.26,cover:true}]
   ];
   report.budget=[];
   for(const [key,setup] of scenarios){
     if(args.includes('--survey')){
       const q=await page.evaluate(s=>budget(s,{n:9,groups:8}),{key,setup});
       report.budget.push(q);
     }
     if(testSize){
       const q=await page.evaluate(s=>budget(s,{n:10,groups:12,compare:true}),{key,setup});
       (report.comparison??=[]).push(q);
     }
     fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));
   }
 }
 if(args.includes('--motion')){
   report.motion=[];
   for(const [key,setup] of [
     ['窗边',{stop:1,seat:0,offset:119,time:81}],
     ['斜看同车',{stop:4,offset:73,x:-8.4,side:-8.85,lift:3.467,pitch:-.17,turn:62,time:29.456}],
     ['黄昏进港',{stop:2,offset:-26,side:-11,turn:45,weather:'dusk',time:43.807}],
     ['近水轮缘',{stop:1,offset:73,x:-8.41,side:-4.117,lift:.859,pitch:-.089,turn:79,time:105.433333}]
   ]){
     const series=await page.evaluate(row=>window.mirrorJourney(row),{setup,key});
     report.motion.push(series);
   }
   fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));
 }
 if(args.includes('--shapes')){
   report.shapes=[];
   const views=[[900,540,1],[751,600,1],[644,644,0],[562,704,0],[495,792,-1],[557,702,-1],[608,648,0],[836,592,1]];
   for(const [j,[width,height,mode]] of views.entries()){
     const row=await page.evaluate(x=>window.fitMirror(x),{width,height,time:72+j});
     const [mw,mh]=row.size;
     assert.equal(Math.sign(mw-mh),mode,'横竖镜面方向');
     if([0,2,4,7].includes(j))fs.writeFileSync(path.join(out,'shape-'+j+'.png'),Buffer.from(row.data,'base64'));
     delete row.data;report.shapes.push(row);
   }
   fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));
 }
 if(args.includes('--restore')){
   const q=await page.evaluate(()=>cycle());
   fs.writeFileSync(path.join(out,'restored.png'),Buffer.from(q.check.data,'base64'));
   delete q.check.data;
   report.recovery=q;
   fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));
 }
 return {gpu:report.driver,shots:report.frames.length};
},opts).catch(e=>{console.error(e);process.exitCode=1;});
