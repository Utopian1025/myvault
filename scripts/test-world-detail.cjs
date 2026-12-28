// 单独新档。19 地从传送口沿路走到当地核心、转身观景、到岸、下看支点、回望及寻船。
// node scripts/test-world-detail.cjs out [all|home,forest,...] [1000x700] [day|dusk|night|rain] [spring] [cat] [--gates]
 // --gates 沿真实道路离门，回望后再走回，近景看门灯和钟架。
'use strict';
const fs=require('fs'),path=require('path'),{runPlaytest}=require('./playtest-browser.cjs');
const [folder,group='all',size='984x685',phase='day',season='spring',kind='cat']=process.argv.slice(2);
const [width,height]=size.split('x').map(Number);
const dirs=group==='all'?['home',...fs.readdirSync('renderer/art/flight').filter(x=>x.endsWith('.js')&&x!=='home.js').map(x=>x.slice(0,-3))]:group.split(',');
require('node:os').setPriority(10);
fs.mkdirSync(folder,{recursive:true});
const gates=process.argv.includes('--gates');
const shots={phase,season,size,kind,gates,sites:{},problems:[]};
const save=()=>fs.writeFileSync(path.join(folder,'route.json'),JSON.stringify(shots,null,2));
const ctx={nativeGPU:process.env.DESKTOPIA_GPU==='1',viewport:{width,height},async setup(page){
 await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;
  let seed=362310;Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
 });
 page.setDefaultTimeout(175000);
 page.on('console',msg=>{if(msg.type()==='error')console.log('PLAYER',msg.text().slice(0,180));});
}};
async function run(page){
 shots.driver=await page.evaluate(async({season,phase,kind,gates})=>{
   const P=PP,I=P.isle,T=I.fpDebug,A=P.AIRWAYS,S=P.G.save.settings;
   if(!P.g3.init()||!await P.g3.fullWorld())throw Error('三维或材质');
   const gl=P.g3.canvas().getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info');
   const device=gl.getParameter(ext.UNMASKED_RENDERER_WEBGL);
   if(!device||/swiftshader|software/i.test(device))throw Error(device);
   await Promise.all([A.warm('home'),P.HORIZON.prepare(null).ready]);
   Object.assign(S,{fpHands:true,fpFull:true,fpMouse:false,fpKeysHide:true,fpQ:'fine',fpAdaptive:false,fpFov:75,fpDist:0,worldHigh:false,islePix:false,seasonFix:season,weather:'sun'});
   P.G.save.flags.journalWelcome=1;
   const env=P.env.get(),light=phase==='rain'?'dusk':phase,rain=phase==='rain'?.77:0;
   const hour=({day:11.11,dusk:17.91,night:22.6})[light];
   P.env.get=()=>({...env,season,holiday:null,time:{...env.time,phase:light,hour,minutes:Math.floor(hour*60),rise:6,set:18.15,
     season,light:light==='day'?1:light==='dusk'?.487:.08},fx:{cloud:rain*.9,rain,dark:rain*.43,wind:.12+.23*rain,snow:0}});
   P.season=()=>season;
   if(!P.JOURNEY.enter(true))throw Error('世界未装入');
   const f=I.fpState(),surface=document.createElement('canvas'),g=surface.getContext('2d');
   if(kind!=='cat'){
     const q=P.Pet.create(kind,P.SPECIES[kind].coats[0],'徒步');
     Object.assign(f.p.d,{species:kind,coat:q.d.coat});f.p.pal=q.pal;
   }
   surface.width=P.G.W;surface.height=P.G.H;
   const pic=document.createElement('canvas'),pen=pic.getContext('2d',{willReadFrequently:true});
   const {hypot,sin,cos,floor,atan2,abs,max,min,PI}=Math;
   window.tour=async key=>{
     const place=A.get(key),id=place.id,b=place.berth,order=[];
     await P.HORIZON.prepare(id).ready;
     const t0=performance.now();
     if(I.dest()!==id)I.travel(id);
     if((I.dest()||null)!==id)throw Error('地点未切换 '+id);
     T.nav();
     const result={at:{...f.q},yaw:f.yaw,k:place.key,verts:T.cpu().p.length/3,startup:performance.now()-t0,pics:[],traces:[],problems:[]};
     const tick=(j=1)=>{for(let i=0;i<j;i++){T.tick(1/30);T.doorWalk();}};
     const walk=(name,u,v,view=true)=>{
       const start={...f.q},meters=hypot(u-start.u,v-start.v);
       const ok=meters<.109||T.go(u,v,1),way=f.auto?.pts.length;
       let steps=0,move=0,wet=0,air=0,stalled=0,hit=0,longest=0;
       let seen=false;
       while(f.auto&&steps<1490){
          const p={...f.q};tick();steps++;
          if(f.swim)wet++;if(f.air)air++;
          const d=hypot(p.u-f.q.u,p.v-f.q.v);
          longest=max(d,longest);move+=d;
          if(d<.0005)stalled++;
          if(steps%7===1&&!f.swim&&!f.air&&T.blocked(f.q.u,f.q.v,f.q.z))hit++;
          if(!seen&&view&&move>meters*.494){
            capture(name+'-path',f.yaw,-.246,6.65,true);seen=true;
          }
       }
       const miss=hypot(f.q.u-u,f.q.v-v);
       result.traces.push({name,start,u,v,ok,way,steps,miss,move,wet,air,stalled,hit,longest});
       if(!ok||miss>1.09||steps===1490||longest>1||hit)result.problems.push([name,ok,steps,+miss.toFixed(2),hit,longest]);
       f.auto=null;tick(6);
       if(hypot(f.q.u-u,f.q.v-v)>max(.6,miss+.12))result.problems.push([name,'停下后离开落点',{...f.q},u,v]);
       return miss;
     };
     function capture(name,yaw,pitch,dist=0,moving=false){
       const prior={yaw:f.yaw,pitch:f.pitch,dist:S.fpDist};
       f.yaw=yaw;f.pitch=pitch;S.fpDist=dist;f.camD=dist;f.camZ=f.q.z;
       f.orbit=f._cam=f._camT=f._hero=f.bankAim=f.aim=f.waitPick=null;
       f.last=performance.now();g.clearRect(0,0,surface.width,surface.height);
       I.renderBack(g);I.renderFront(g);
       const err=gl.getError();
       if(f._herr||f._err||err||gl.isContextLost())throw Error('绘制异常 '+[f._herr,f._err,err]);
       const r=I.rect(),L=P.g3.canvas();
       const cam=T.camera();
       const w=r.vw,h=r.vh;
       if(pic.width!==w||pic.height!==h){pic.width=w;pic.height=h;}
       pen.imageSmoothingQuality='high';
       if(moving)pen.drawImage(surface,r.vx0,r.vy0,w,h,0,0,w,h);
       else pen.drawImage(L,0,0,w,h);
       const q=pen.getImageData(0,0,w,h).data;
       let sum=0,total=0,sum2=0,low=0,high=0,colors=0,clear=0;
       for(let i=0;i<q.length;i+=124){
        if(q[i+3]<37){clear++;continue;}
        const l=.213*q[i]+.715*q[i+1]+.072*q[i+2];
        sum+=l;sum2+=l*l;if(l<12)low++;if(l>245)high++;
        colors+=(max(q[i],q[i+1],q[i+2])-min(q[i],q[i+1],q[i+2]))/255;total++;
       }
       const mean=sum/total,contrast=Math.sqrt(sum2/total-mean*mean);
       if(!Number.isFinite(mean)||contrast<9||mean<11||high/total>.59||clear>total*.25)result.problems.push([name,'色阶',mean,contrast,high/total,clear]);
       result.pics.push({name,where:{...f.q},yaw,pitch,dist,eye:cam.eye,dir:cam.yaw,tilt:cam.pitch,under:!!f.under,low:low/total,high:high/total,mean,contrast,color:colors/total});
       order.push([name,pic.toDataURL('image/jpeg',.963).split(',')[1]]);
       f.yaw=prior.yaw;f.pitch=prior.pitch;S.fpDist=prior.dist;f.camD=prior.dist;
       f._cam=f._camT=f._hero=null;
     }
     tick(8);
     const start={...f.q};
     if(gates&&id){
       const D=P.DEST,{u,v}=D.GATE,Z=start.z;
       const aim=(name,h,dist=0)=>{
         const dx=u-f.q.u,dy=v-f.q.v,m=hypot(dx,dy);
         const tilt=atan2(Z+h-f.q.z-5.363,2.45*max(1,m-.36+dist));
         capture(name,atan2(dy,dx),tilt,dist,!!dist);
         if(I.dest()!==id||T.blocked(f.q.u,f.q.v,f.q.z))result.problems.push([name,'入口站立点被挡']);
       };
       const path=D.roads(id).filter(([x,y])=>hypot(x-u,y-v)>5);
       const range=([x,y])=>abs(hypot(x-u,y-v)-9.716);
       const [x,y]=path.sort((a,b)=>range(a)-range(b))[0];
       walk('lane',x,y,false);aim('lane',8.71);aim('shoulder',8.76,4.606);
       walk('approach',start.u,start.v,false);aim('threshold',5.887);aim('clock',12.693);
       return {result,order};
     }
     const yaw=id?P.DEST.spawn(id).yaw:-1.56;
     capture('gate',yaw,-.084);
     capture('side',yaw+(!id?-.99:.99),-.18);
     capture('turn',yaw+PI,-.122);
     const roads=id?P.DEST.roads(id):[[24,50],[24,43.11],[24,40.44]];
     let [x,y]=roads.at(-1);
     walk('core',x,y);
     const dir=id?atan2(24-f.q.v,24-f.q.u):-.71;
     capture('field',dir,-.237);
     capture('ground',dir-.481,-.954);
     capture('sky',dir+1.38,.349);
     walk('shore',b.u,b.v);
     capture('bay',b.out,-.345);
     capture('settle',b.yaw,-.111);
     walk('return',start.u,start.v,false);
     capture('return',yaw+.29,-.12,7,true);
     return {result,order};
   };
   return device;
 },{season,phase,kind,gates});
 for(const key of dirs){
   const data=await page.evaluate(key=>tour(key),key);
   shots.sites[key]=data.result;
   for(const [name,jpg] of data.order)fs.writeFileSync(path.join(folder,key+'-'+name+'.jpg'),Buffer.from(jpg,'base64'));
   for(const prob of data.result.problems)shots.problems.push({key,prob});
   save();console.log(key,data.order.length,JSON.stringify(data.result.problems).slice(0,197));
 }
 return {device:shots.driver,places:Object.keys(shots.sites).length,pictures:Object.values(shots.sites).reduce((n,s)=>n+s.pics.length,0),problems:shots.problems.length};
}
runPlaytest(run,ctx).then(()=>{if(shots.problems.length)process.exitCode=1;}).catch(e=>{console.error(e);process.exitCode=1;});
