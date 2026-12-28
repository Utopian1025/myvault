// 同一场景双向切镜，固定采样间隔逐帧检查可见区域、落点、实际人物与游戏进度。
// 另用原生窗口测试实时帧耗和输入法，避免把这里的读回开销计入动画。
// node scripts/test-world-morph.cjs 证据目录 castle,farm,reef day 535 path,distant,reverse,eyes,full [--verify] [--unpacked]
'use strict';
const {runPlaytest}=require('./playtest-browser.cjs');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const [folder,worlds='castle,metro,farm,sea',hours='day',D='518',views='path']=process.argv.slice(2);
const size=Number(D);
const opts={nativeGPU:process.env.DESKTOPIA_GPU==='1',viewport:{width:Math.max(size*1.8|0,840),height:size+110},async setup(page){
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
 await page.evaluate(async ({size,verify,unpacked})=>{
   const P=PP,G=P.G,I=P.isle,S=G.save.settings;
   P.noWarm=true;G.save.flags.journalWelcome=1;
   Object.assign(S,{islePix:false,fpQ:'fine',pet3d:true,fpKeysHide:true,fpFull:false,fpMouse:false,fpDist:7,worldHigh:false,
     planetBox:{cx:.5,cy:.5,size:Math.round(size*.49)},fpBox:{cx:.5,cy:.5,size}});
   const env=P.env.get(),h={};
   P.env.get=()=>({...env,...h});
   P.season=()=>h.season||'spring';
   if(!P.g3.init()||!await P.g3.fullWorld())throw Error('WebGL 2');
   // 在上传原始数据时额外保留同几何、无索引的对照，只在测试页启用。
   // 沿用模型上的天气/玻璃/分批/变换标记，另用独立 serial 使屋顶和阴影各自重画。
   // 从验收用 WebGL 上下文读回两份实际顶点。逐位比较五个通道，包含负零、重复角和透明面的顺序。
   const geometry={meshes:0,corners:0,channels:0,glass:0};
   function verifyBuffers(context,packed,base){
     const g=context,t=g.COPY_READ_BUFFER,old=g.getParameter(g.COPY_READ_BUFFER_BINDING);
     const bytes=buffer=>{
       g.bindBuffer(t,buffer);
       const out=new Uint32Array(g.getBufferParameter(t,g.BUFFER_SIZE)/4);
       g.getBufferSubData(t,0,out);
       return out;
     };
     try{
       const order=bytes(packed.bufs[5]),n=packed.count;
       if(order.length!==n+packed.transparent)throw Error('索引长度异常');
       for(let a=0;a<5;a++){
         const width=a<3?3:1,left=bytes(base.bufs[a]),right=bytes(packed.bufs[a]);
         if(left.length!==width*n)throw Error('未压缩通道长度异常 '+a);
         for(let i=0,k=0;i<n;i++){
           const m=order[i]*width;
           for(let j=0;j<width;j++,k++)if(left[k]!==right[m+j])throw Error('顶点通道或顺序不匹配 '+[a,i,j]);
         }
         geometry.channels+=left.length;
       }
       if(packed.transparent){
         const rawGlass=bytes(base.bufs[5]);
         if(rawGlass.length!==packed.transparent)throw Error('透明面索引长度异常');
         for(let i=0;i<rawGlass.length;i++)if(order[n+i]!==order[rawGlass[i]])throw Error('透明面顺序不匹配 '+i);
       }
       geometry.meshes++;geometry.corners+=n;geometry.glass+=packed.transparent;
       if(g.getError())throw Error('读取图形缓冲失败');
     }finally{g.bindBuffer(t,old);}
   }
   const raw=new WeakMap();
   if(unpacked){
     const g=P.g3,{stageUpload,upload,release}=g;
     const pair=(s,m)=>{
       if(s?.corners&&!raw.has(s.vao)){
         const base=upload(m,null,true);
         if(base.corners||base.count!==s.count||base.transparent!==s.transparent)throw Error('无索引对照错误');
         verifyBuffers(g.canvas().getContext('webgl2'),s,base);
         raw.set(s.vao,base);
       }
       return s;
     };
     const drop=s=>{
       if(!s||!raw.has(s.vao))return;
       release(raw.get(s.vao));raw.delete(s.vao);
     };
     g.release=s=>{drop(s);release(s);};
     g.upload=(m,old,stream)=>{drop(old);return pair(upload(m,old,stream),m);};
     g.stageUpload=(m,info)=>{
       const task=stageUpload(m,info),step=task.step;
       task.step=ms=>pair(step(ms),m);
       return task;
     };
   }
   await P.HORIZON.prepare(null).ready;
   if(!P.JOURNEY.enter(false,true))throw Error('无法进入水晶球');
   const cv=document.createElement('canvas');
   cv.width=G.W;cv.height=G.H;
   const ctx=cv.getContext('2d');
   const gl=P.g3.canvas().getContext('webgl2');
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
     const W=P.WORLD_WINDOW;
     const world={cx:.5,cy:.5,size},ball={cx:.5,cy:.5,size:Math.round(.53*size)};
     S.fpDist=index==='eyes'?0:7;S.fpFull=index==='full';S.reduceMotion=index==='reduce';
     if(index==='distant'){
       Object.assign(world,{cx:.15,cy:.79,size:size*.82});
       Object.assign(ball,{cx:1,cy:0,size:156});
     }
     f.camD=S.fpDist;
     const inside={coffee:114,dining:143,window:112,kettle:120,desk:111,bed:119,valve:165,herbs:157,greenBucket:156}[index];
     if(inside){
       if(id)throw Error('室内组要求城堡');
       const pr=I.fpDebug.props().find(p=>p.id===inside);
       if(!pr)throw Error('地点不存在 '+index);
       const [u,v,lv]=pr.at,z=P.FORT.Z[lv],room=P.FORT.RM[pr.room];
       Object.assign(f.q,{u,v,z,lv});
       Object.assign(f,{camZ:z,yaw:index==='valve'?room.deg*Math.PI/180-Math.PI/2:pr.spot?Math.atan2(pr.spot.v-v,pr.spot.u-u):
         room?.c?Math.atan2(v-room.c[1],u-room.c[0]):room?.rot||0,
         pitch:-.424,air:false,vz:0,eyeH:null,shoulder:null,_cam:null});
     }
     if(index==='overhead')I.orbit({yaw:1.993,pitch:1.26});
     S.crystalAngle=index==='back'?{yaw:-1.236,pitch:-1.503}:null;
     S.planetBox=ball;S.fpBox=world;
     const pref=()=>JSON.stringify([S.planetBox,S.fpBox,S.crystalAngle,S.worldOrbit]);
     const before=pref();
     const identity=f.p;
     const orig=W.step,frames=[],shots=[];
     // 读屏、编码和渲染各自花时间，对镜头以 30 Hz 的间隔取样，保持原曲线。
     // 取样只用来定位大面积遮挡和闪帧。它不进入游戏的渲染链。
     const origDraw=P.g3.draw,reference={bytes:0,checks:0,unpacked:0,mounted:0,mountedCorners:0};
     let lens=null,previous,failure;
     const area=reference.area={samples:0,allocated:0,drawn:0,smallest:1};
     let capacity=null;
     const tile=document.createElement('canvas');tile.width=tile.height=56;
     const read=tile.getContext('2d',{willReadFrequently:true});
     P.g3.draw=(models,o)=>{
       if(!o.pickAt&&!o.mode&&!o.occ&&!o.portTarget){
         const v=o.crystal?.sky||o.fp;
         if(v)lens={far:!!o.crystal,yaw:v.yaw,pitch:v.pitch,eye:v.eye,fov:v.fov,
           dist:o.crystal?.travel?.rail?.[1],clip:o.travelNear,profile:W.transition()?.route?.profile,
           cut:W.transition()?.route?.blocked};
       }
       if(o.lensBuffer&&!o.portTarget){
         const {w,h}=o.lensBuffer,b=W.transition()?.box;
         if(!b||o.w>w||o.h>h||o.w<1||o.h<1||!Number.isInteger(o.w)||!Number.isInteger(o.h)||
           o.h<Math.min(h,1088,b.h*Math.min(2,Math.max(1,devicePixelRatio)))-.01)
           failure||=Error('球面视区超出容量或密度不足 '+JSON.stringify({b,w,h,view:[o.w,o.h]}));
         if(capacity&&(capacity.w!==w||capacity.h!==h))failure||=Error('同一段行程重复调整缓冲尺寸');
         capacity={w,h};
         area.samples++;area.allocated+=w*h;area.drawn+=o.w*o.h;
         area.smallest=Math.min(area.smallest,o.w*o.h/(w*h));
       }
       const full=verify&&o.crystal?.travel?.aim[3]>=.424;
       const baseline=unpacked&&!o.pickAt&&!o.mode&&!o.occ&&!o.portTarget&&models.some(s=>s?.corners);
       if(full||baseline){
         const bytes=4*o.w*o.h,pixels=new Uint8Array(bytes),proof=new Uint8Array(bytes);
         const read=out=>gl.readPixels(0,0,o.w,o.h,gl.RGBA,gl.UNSIGNED_BYTE,out);
         const comparison=baseline?models.map(s=>{
           if(!s?.corners)return s;
           const v=raw.get(s.vao);
           if(!v)throw Error('缺少原始顶点 '+s.count);
           // rigid() 通过原型共享顶点数量、范围、分组和透明面。展开运算只会复制
           // 自身字段，使这类站台或车身及其投影从对照中消失。仅替换待比较的缓冲。
           const copy=Object.assign(Object.create(s),{
             corners:false,vao:v.vao,bufs:v.bufs,serial:'raw/'+v.serial+'/'+s.serial
           });
           if(s.site){
             copy.site={...s.site};
             reference.mounted++;reference.mountedCorners+=s.count;
           }
           if(copy.count!==v.count||copy.transparent!==v.transparent||copy.bounds!==s.bounds||
              copy.groups!==s.groups||copy.noShadow!==s.noShadow)throw Error('对照模型的绘制条件丢失');
           return copy;
         }):models;
         origDraw(comparison,full?{...o,fullMesh:true}:o);
         if(baseline)reference.unpacked++;
         read(proof);
         const result=origDraw(models,o);
         read(pixels);
         let diff=0,first;
         for(let i=0;i<bytes;i++)if(proof[i]!==pixels[i]){if(!diff)first=i;diff++;}
         if(diff){
           // 同帧重绘各自的输入，分出同一图形重复提交、视锥剔除、索引三种来源。
           // 仍以第一次的逐字节结果判定。等本次往返自然结束后报告，避免残留动作干扰下一组。
           const again=new Uint8Array(bytes),sample=(list,opts,original)=>{
             origDraw(list,opts);read(again);
             let count=0,peak=0;
             for(let k=0;k<bytes;k++)if(original[k]!==again[k]){
               count++;peak=Math.max(peak,Math.abs(original[k]-again[k]));
             }
             return {count,peak};
           };
           const repeat={source:sample(comparison,full?{...o,fullMesh:true}:o,proof),
             indexedFull:baseline&&full?sample(models,{...o,fullMesh:true},proof):null,
             final:sample(models,o,pixels)};
           if(baseline&&!full){
             // 两次只交换 VAO，沿用各自刚才的投影缓存。借此区分投影差异和主画面差异。
             const fixed=(other,initial)=>other.map((s,i)=>s?.vao!==initial[i]?.vao?Object.assign(Object.create(s),{serial:initial[i].serial}):s);
             repeat.shadowFromIndex=sample(fixed(comparison,models),o,pixels);
             origDraw(comparison,o);
             repeat.shadowFromRaw=sample(fixed(models,comparison),o,proof);
             origDraw(models,o);
           }
           failure||=Error('同帧图像不一致 '+name+' '+frames.length+' '+diff+' / '+bytes+
             ' 首处 '+[Math.floor(first/4)%o.w,Math.floor(first/o.w/4),proof[first],pixels[first]]+
             ' '+JSON.stringify({baseline,full,repeat}));
         }
         reference.checks++;
         reference.bytes+=bytes;
         return result;
       }
       return origDraw(models,o);
     };
     function compare(b){
       read.clearRect(0,0,56,56);read.drawImage(cv,b.x,b.y,b.w,b.h,0,0,56,56);
       const pixels=read.getImageData(0,0,56,56).data;
       let diff=0,count=0,high=0;
       if(previous){
         for(let i=0;i<pixels.length;i+=4){
           if(pixels[i+3]<245||previous[i+3]<245)continue;
           const delta=Math.abs(pixels[i]-previous[i])*.25+Math.abs(pixels[i+1]-previous[i+1])*.65+Math.abs(pixels[i+2]-previous[i+2])*.1;
           diff+=delta;count++;if(delta>90)high++;
         }
       }
       previous=pixels;
       return {diff:diff/(count||1),jump:high/(count||1)};
     }
     let clock=performance.now(),phase='before',step=0;
     W.step=(_,L)=>orig(clock,L);
     function frame(capture){
       const prev=W.transition();
       clock+=1000/30;
       const time=performance.now();
       ctx.clearRect(0,0,cv.width,cv.height);I.renderBack(ctx);
       const cpu=performance.now()-time;
       const t=W.transition(),b=W.bounds(),a=ctx.getImageData(0,0,cv.width,cv.height).data;
       const err=gl.getError();
       if(err||gl.isContextLost())throw Error('图形错误 '+err);
       if(f._err||f._herr||f._petError)throw Error(f._err||f._herr||f._petError);
       if(I.fpState()!==f||f.p!==identity||!P.fpOwns(f.p)||f._hero?.frame.p!==f.p)throw Error('丢失主角');
       if(!b||before!==pref()||I.dest()!==id||!!f.under!==below)throw Error('相机/地点偏好改变 '+pref());
       const R=t?.radius??(b.type==='planet'?b.h*.491:0),pad=t?.inset??(b.type==='planet'?b.h*.009:0);
       let spill=0,voids=0,lum=0,l2=0,count=0,hit=0;
       for(let y=2;y<cv.height;y+=5)for(let x=1;x<cv.width;x+=5){
         const dx=Math.abs(x+.5-b.cx)-b.w*.5+pad+R,dy=Math.abs(y+.5-b.cy)-b.h*.5+pad+R;
         const d=Math.hypot(Math.max(0,dx),Math.max(0,dy))+Math.min(Math.max(dx,dy),0)-R;
         const n=(y*cv.width+x)*4;
         if(d>2&&a[n+3]>3)spill++;
         if(d< -2){
           if(a[n+3]<245)voids++;
           const c=.23*a[n]+.67*a[n+1]+.1*a[n+2];lum+=c;l2+=c*c;count++;
         }
         if(Math.abs(d)>3&&y%25===2&&x%25===1&&(d<0)!==!!W.hit(x+.5,y+.5))hit++;
       }
       const luma=lum/count,rms=Math.sqrt(l2/count-luma*luma);
       const n=frames.length,orb=t?.orb??Number(S.planetView);
       const cam=f._cam;
       const row={phase,n,...compare(b),lens,third:cam?.third,eye:cam?.eye,yaw:cam?.yaw,pitch:cam?.pitch,q:{...f.q},H:f.eyeH,feet:f._hero.frame.origin,cpu,luma,rms,spill,voids,count,hit,orb,b,clock,dir:prev?.to};
       frames.push(row);
       if(capture){
         const box=document.createElement('canvas');box.width=box.height=size;
         const t=box.getContext('2d');t.fillStyle='#19242d';t.fillRect(0,0,size,size);
         t.drawImage(cv,b.x,b.y,b.w,b.h,0,(size-size*b.h/b.w)*.5,size,size*b.h/b.w);
         shots.push({n,pic:box.toDataURL('image/jpeg',.96).split(',')[1]});
       }
       if(!count||!Number.isFinite(luma)||luma<=9||luma>=246||rms<3||spill||voids||hit)throw Error('画面中断或轮廓异常 '+JSON.stringify(row));
       if(n&&index!=='reduce'&&Math.abs(frames[n-1].orb-orb)>.078)throw Error('跳帧 '+JSON.stringify(row));
     }
     try{
       I.frameChange();P.CRYSTAL.close();frame(true);
       const at={...state};
       const objective={u:state.u,v:state.v-3.6,lv:state.lv};
       if(index==='route'){
        // 此组检验已经在走的角色。新场景寻路网还在分帧建立时，游戏只保留目标，不该虚构步伐。
        I.fpDebug.rebuild();I.fpDebug.nav();
        I.fpDebug.walkAddress(objective);
        f.last=performance.now()-33;
        frame(true);
        if(!f.auto)throw Error('行走起点未就绪 '+JSON.stringify({at,after:f.q,pending:f.mapGoal,warm:I.fpDebug.warmSt()}));
      }
       for(const target of [false,true]){
         phase=target?'close':'open';
         P.JOURNEY[target?'planet':'expand']();
         if(index==='route'&&!target&&!f.auto&&!f.mapGoal)throw Error('转场取消了正在进行的引路');
         if(index==='reduce'?W.transition():!W.transition())throw Error('转场错误 '+phase);
         step=0;
         do{
           if(index==='reverse'&&step===12)P.JOURNEY[target?'expand':'planet']();
           if(index==='reverse'&&step===19)P.JOURNEY[target?'planet':'expand']();
           frame(!target&&!['distant','full'].includes(index)||step%5===0);
           if(++step>91)throw Error('停在半途');
         }while(W.transition());
         frame(true);
         if(S.planetView!==target||document.body.classList.contains('world-changing'))throw Error('终态未归位');
       }
       if(index==='route'){
         if(Math.hypot(f.q.u-at.u,f.q.v-at.v)<.33)throw Error('视角切换时没有继续行走 '+JSON.stringify({at,state,after:f.q,auto:f.auto?.i,map:f.mapGoal,action:f.p.action,steps:frames.length}));
         f.auto=f.mapGoal=null;
       }else if(!below&&Math.hypot(f.q.u-at.u,f.q.v-at.v)>.1)throw Error('没有走路却移动 '+JSON.stringify([at,f.q]));
       if(index==='overhead')I.orbit(null);
     }finally{W.step=orig;P.g3.draw=origDraw;}
     if(unpacked&&!reference.unpacked)throw Error('测试未覆盖压缩网格 '+name);
     if(index!=='reduce'&&!area.samples)throw Error('未覆盖水晶球和方窗的渲染视区 '+name);
     return {name,day,index,frames,shots,reference,geometry:{...geometry},error:failure?.message};
   };
   window.tryMorph={shot};
 },{size,verify:process.argv.includes('--verify'),unpacked:process.argv.includes('--unpacked')});
 const sites=worlds==='all'?await page.evaluate(()=>['castle',...Object.keys(PP.DEST.B),'spring','reef','shoal']):worlds.split(',');
 for(const id of sites)for(const day of hours.split(','))for(const i of views.split(',')){
   const label=id+'_'+day+'_'+i;
   try{
     const data=await page.evaluate(a=>tryMorph.shot(...a),[id,day,i]);
     for(const {n,pic} of data.shots)fs.writeFileSync(path.join(folder,label+'_'+n+'.jpg'),Buffer.from(pic,'base64'));delete data.shots;
     if(data.error){
       record.issues.push([label,data.error]);
       console.error(label,data.error);
     }else record.checks.push(data);
     record.geometry=data.geometry;
     console.log(label,data.frames.length,data.reference.bytes);
   }catch(e){
     console.error(label,String(e).slice(0,750));record.issues.push([label,String(e)]);write();
     if(!record.checks.length||record.issues.length>4)throw e;
   }
   write();
 }
 assert.equal(record.issues.length,0);
 return {count:record.checks.length,frames:record.checks.reduce((s,q)=>s+q.frames.length,0)};
}
runPlaytest(run,opts).catch(e=>{record.error=String(e);write();console.error(e);process.exitCode=1;});
