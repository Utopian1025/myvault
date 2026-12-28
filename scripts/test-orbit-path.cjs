// 方窗转盘连续环看。入口逐级旋转，冬林另检查穿过枝叶时的悬臂与近景遮挡。
// node scripts/test-orbit-path.cjs 证据目录 [forest,metro,castle|all] [winter] [--cpu]
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {runPlaytest}=require('./playtest-browser.cjs');
const [out,places='forest,metro,castle',season='winter']=process.argv.slice(2);
const live=!process.argv.includes('--cpu');
fs.mkdirSync(out,{recursive:true});
const report={live,season,sites:{},poses:0,photos:0,issues:[]};
const write=()=>fs.writeFileSync(path.join(out,'orbit.json'),JSON.stringify(report,null,2));
runPlaytest(async page=>{
 const list=await page.evaluate(async({places,season,live,dense})=>{
   const P=PP,I=P.isle,S=P.G.save.settings;
   P.noWarm=true;P.G.save.flags.journalWelcome=1;
   if(!P.g3.init()||live&&!await P.g3.fullWorld())throw Error('需要 WebGL 2');
   Object.assign(S,{seasonFix:season,fpBox:{cx:.52,cy:.52,size:626},fpDist:7,fpMouse:false,
     fpFull:false,worldHigh:false,reduceMotion:true,fpKeysHide:true,fpQ:'fine',fpAdaptive:false});
   const e=P.env.get();
   P.env.get=()=>({...e,season,holiday:null,time:{...e.time,phase:'day',light:1,hour:13,minutes:780,rise:6,set:18.15},fx:{}});
   P.season=()=>season;
   if(!P.JOURNEY.enter(false))throw Error('无法展开世界');
   const cv=document.createElement('canvas'),c=cv.getContext('2d');
   cv.width=P.G.W;cv.height=P.G.H;
   const gap=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],(a[2]-b[2])*1.155/2.83);
   window.walkAround=async name=>{
     const id=name==='castle'?null:name;
     if(live)await P.HORIZON.prepare(id).ready;
     I.orbit(null);
     Object.assign(S,{fpDist:7,worldHigh:false});
     if(I.dest()!==id)I.travel(id);
     if(I.dest()!==id)throw Error('未到达 '+name);
     const f=I.fpState(),p=f.p,D=I.fpDebug,q=f.q;
     const images=[],issues=[],rows=[],lanes=[];
     const start=[q.u,q.v,q.z,f.yaw,f.pitch];
     const camera=(yaw,pitch,label)=>{
       if(yaw!=null)I.orbit({yaw,pitch});
       f._camT=null;f.last=performance.now();
       const cam=D.cam(),row={yaw:cam.yaw,pitch:cam.pitch,d:cam.third,eye:cam.eye,asked:pitch,hero:f._hero.eyeWorld};
       if(![row.d,row.pitch,row.yaw,...row.eye].every(Number.isFinite)||row.d<1||gap(row.eye,row.hero)<.4){
         if(issues.length<8)issues.push({why:'视角缩回身体内',row});
       }
       if(yaw!=null&&Math.cos(yaw-row.yaw)<.999999)throw Error('视角未跟随');
       if(label&&live){
         c.clearRect(0,0,cv.width,cv.height);I.renderBack(c);I.renderFront(c);
         const gl=P.g3.canvas().getContext('webgl2');
         if(f._err||f._herr||f._petError||gl.isContextLost()||gl.getError())throw Error('绘制失败 '+(f._err||f._herr||f._petError));
         const b=P.WORLD_WINDOW.bounds(),dest=document.createElement('canvas');
         dest.width=b.w;dest.height=b.h;dest.getContext('2d').drawImage(cv,-b.x,-b.y);
         images.push([name+'-'+label,dest.toDataURL('image/jpeg',.94).split(',')[1]]);
       }
       return row;
     };
     f.keys.clear();
     Object.assign(f,{air:false,auto:null,bankAim:null,camD:7,boom:0,highTilt:0});
     const N=dense?720:180;
     for(const [k,pitch] of [-1.533,-.69,-.17,.09,1.52].entries()){
       let first,prev,worst=-1,example,shortest=100,jerk=0;
       const summary=[];
       for(let i=0;i<=N;i++){
         const yaw=i/N*Math.PI*2-Math.PI;
         const row=camera(yaw,pitch);
         rows.push(row);
         if(!first)first=row;
         if(prev){
           const d=gap(row.eye,prev.eye);
           jerk=Math.max(jerk,Math.abs(row.pitch-prev.pitch));
           if(d>worst){example=[prev,row];worst=d;}
           if(dense&&d>.245)summary.push([+yaw.toFixed(4),+prev.pitch.toFixed(3),+row.pitch.toFixed(3),+prev.d.toFixed(3),+row.d.toFixed(3),+d.toFixed(3)]);
         }
         prev=row;shortest=Math.min(shortest,row.d);
       }
       lanes.push({pitch,worst,shortest,jerk,example,summary});
       if(dense&&(jerk>.079||worst>.53))issues.push({why:'近处斜角不连续',pitch,jerk,worst,example});
       if(gap(first.eye,prev.eye)>.002)issues.push({why:'回到同角度但位置不一致',first,prev});
     }
     const blocked=D.blocked(q.u,q.v,q.z);
     if(blocked||p!==f.p||!P.fpOwns(p)||!start.every((v,i)=>[q.u,q.v,q.z,f.yaw,f.pitch][i]===v))issues.push({why:'人物或落点变化',start,end:[q.u,q.v,q.z,f.yaw,f.pitch],blocked});
     const risk=lanes.reduce((a,b)=>a.worst>b.worst?a:b);
     if(live){
       const [from,to]=risk.example;
       camera(from.yaw,from.asked,'a');camera(to.yaw,to.asked,'b');
       camera(-1.57,-.181,'port');camera(1.52,-.31,'front');
     }
     I.orbit(null);
     const high=[];
     if(id==='forest'){
       Object.assign(S,{fpDist:14,worldHigh:true,worldZoom:22});
       Object.assign(f,{yaw:-1.5257963,pitch:0,camD:22,boom:1,highTilt:0});
       const way=[[24.255,37.838,1.25],[24.54,31.46,4],[24.561,31.05,4],[28.4959,31.226,6.75]];
       for(const [i,[u,v,z]] of way.entries()){
         Object.assign(q,{u,v,z});
         const row=camera(null,null,'winter-'+i);
         // 记录的是从主角看相机的仰角。相机本身会向前看一小段路，俯角偏小。
         const elevation=Math.atan2((row.eye[2]-z)*1.155/2.83,Math.hypot(row.eye[0]-u,row.eye[1]-v));
         high.push({...row,elevation,at:[u,v,z]});
         if(row.d<21.9||elevation<.91)issues.push({why:'树冠阻断俯瞰',i,row});
       }
     }
     return {start,lanes,high,n:rows.length,issues,images};
   };
   return places==='all'?['castle',...Object.keys(P.DEST.B)]:places.split(',');
 },{places,season,live,dense:process.argv.includes('--dense')});
 for(const name of list){
   const r=await page.evaluate(name=>walkAround(name),name);
   report.poses+=r.n+r.high.length;report.photos+=r.images.length;
   for(const [key,data] of r.images)fs.writeFileSync(path.join(out,key+'.jpg'),Buffer.from(data,'base64'));
   delete r.images;report.sites[name]=r;
   if(r.issues.length)report.issues.push(name);
   write();
   console.log(name,r.issues.length,r.lanes.map(l=>l.worst.toFixed(2)).join('/'),r.high.map(v=>v.d));
 }
 assert.deepEqual(report.issues,[]);
 return {poses:report.poses,photos:report.photos};
},{nativeGPU:process.env.DESKTOPIA_GPU==='1',viewport:{width:1000,height:727},async setup(page){
  page.setDefaultTimeout(130000);
  await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;});
}}).catch(e=>{report.error=String(e);write();console.error(e);process.exitCode=1;});
