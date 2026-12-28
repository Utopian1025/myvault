// B9-48。隔离浏览器中按小地图使用的寻路和正常碰撞推进，路上每隔一小段采集原生 3D 帧。
// node scripts/test-world-footsteps.cjs 目录 all|castle,farm,… spring day|dusk|night|rain 960x570 11
// 固定天候和视野。刻意保留在路口走偏、看向墙壁和手臂抬起时的画面。此脚本不评价艺术好坏。
'use strict';
const fs=require('node:fs'),path=require('node:path');
const {runPlaytest}=require('./playtest-browser.cjs');
const [folder,places='all',season='spring',sky='day',size='960x570',every='13',mode='hands']=process.argv.slice(2);
if(!folder)throw Error('缺少证据目录');
const dir=path.resolve(folder),[width,height]=size.split('x').map(Number);
const pace=Number(every);
if(!(pace>=1&&pace<=200&&Number.isInteger(pace)))throw Error('无效取样步长');
fs.mkdirSync(dir,{recursive:true});
runPlaytest(async page=>{
  const list=await page.evaluate(async({season,sky,mode})=>{
    const P=PP,I=P.isle,S=P.G.save.settings;
    if(!P.g3.init()||!await P.g3.fullWorld())throw Error('材质未就绪');
    Object.assign(S,{seasonFix:season,fpKeysHide:true,fpMap:true,fpFull:true,fpMouse:false,fpHands:mode!=='clear',
      fpQ:'fine',fpAdaptive:false,fpAutoJump:true,islePix:false,fpDist:0,fpFov:76,fpSpeed:1,weather:sky==='rain'?'rain':'clear'});
    const e=P.env.get();
    const [hour,phase,l]=({day:[10.3,'day',1],dusk:[17.788,'dusk',.449],night:[21.187,'night',.017],rain:[13.1,'day',1]})[sky];
    P.env.get=()=>({...e,season,holiday:null,time:{...e.time,hour,phase,light:l,rise:6,set:18.15},
      fx:sky==='rain'?{rain:.62,cloud:.93,dark:.2,wind:.51}:{}});
    P.season=()=>season;
    P.G.save.flags.journalWelcome=1;
    if(!P.JOURNEY.enter(true))throw Error('从桌面展开失败');
    const pad=document.createElement('canvas'),clean=document.createElement('canvas');
    pad.width=clean.width=P.G.W;pad.height=clean.height=P.G.H;
    const ctx=pad.getContext('2d'),lens=clean.getContext('2d',{willReadFrequently:true});
    window.stepView=(f,ui)=>{
      const gl=P.g3.canvas().getContext('webgl2');
      f.last=performance.now();f._camT=null;ctx.clearRect(0,0,pad.width,pad.height);
      I.renderBack(ctx);I.renderFront(ctx);
      if(f._herr||f._err||gl.isContextLost()||gl.getError()||P.g3.worldStage()!=='full')throw Error('材质或绘制失败 '+(f._herr||f._err));
      lens.drawImage(ui?pad:P.g3.canvas(),0,0,clean.width,clean.height);
      const pix=lens.getImageData(0,0,clean.width,clean.height).data;
      let n=0,l=0,l2=0,bright=0,dark=0,sat=0,cluster=new Map();
      for(let i=0;i<pix.length;i+=188){
        const R=pix[i],G=pix[i+1],B=pix[i+2],a=pix[i+3],v=(R+G*2+B)/4;
        if(a<193)continue;
        const b=(R>>4)+(G>>4)*16+(B>>4)*256;
        cluster.set(b,(cluster.get(b)||0)+1);
        n++;l+=v;l2+=v*v;if(v>242)bright++;if(v<14)dark++;
        sat+=Math.max(R,G,B)-Math.min(R,G,B);
      }
      const q=f.q;
      return {bytes:clean.toDataURL('image/jpeg',.934).split(',')[1],v:{at:[q.u,q.v,q.z,f.yaw,f.pitch].map(x=>+x.toFixed(3)),
        mean:l/n,sd:Math.sqrt(Math.max(0,l2/n-(l/n)**2)),light:bright/n,dark:dark/n,chroma:sat/n,
        flat:Math.max(...cluster.values())/n,coverage:n/(pix.length/188)}};
    };
    return ['castle',...P.DEST.LIST];
  },{season,sky,mode});
  const report={width,height,pace,sky,season,mode,sites:{},review:[],failures:[]};
  const write=()=>fs.writeFileSync(path.join(dir,'walk.json'),JSON.stringify(report,(_,v)=>typeof v==='number'?+v.toFixed(4):v,2));
  for(const area of places==='all'?list:places.split(',')){
    if(!list.includes(area))throw Error('未知区域 '+area);
    try{
      const result=await page.evaluate(async({area,pace,mode})=>{
        const I=PP.isle,A=PP.DEST,T=I.fpDebug,f=I.fpState(),id=area==='castle'?null:area;
        if(!await PP.HORIZON.prepare(id).ready)throw Error('远景加载失败');
        if(I.dest()!==id)I.travel(id);
        T.rebuild();T.nav();
        if(I.dest()!==id)throw Error('目的地没有切换');
        f.keys.clear();f.mx=f.my=null;
        const start={...f.q},lm=id&&A.landmark(id);
        const dist=([x,y])=>Math.hypot(x-start.u,y-start.v);
        const road=id?A.roads(id).map(p=>Array.isArray(p)?p:[p.u,p.v]):
          [PP.FORT.GATEI.door,[25,26],[23,14]].map(p=>Array.isArray(p)?p:[p.u,p.v]);
        const ends=id?[[lm.u,lm.v+2.47],...road.slice().reverse()]:road;
        const candidates=ends.filter(p=>p.every(Number.isFinite)&&dist(p)>7);
        if(!candidates.length)throw Error('无合适实走目标');
        const goal=candidates.find(([x,y])=>T.go(x,y,1));
        if(!goal)throw Error('无步行路线 '+JSON.stringify({start,candidates}));
        const frames={},events=[],flags=[];
        let n=0,touch=0,jump=0,highest=0,steps=0;
        const render=()=>{
          const {bytes,v}=stepView(f,mode==='ui');
          const key=String(n).padStart(4,'0');
          frames[key]=bytes;events.push({key,...v});
          if(v.coverage<.69||v.sd<3||!Number.isFinite(v.mean))flags.push('缺画 '+key);
        };
        render();
        while(f.auto&&n<1600){
          const {u,v,z}=f.q;
          T.tick(1/45);n++;
          if(T.bodyHits(f.q.u,f.q.v,f.q.z,7.8))touch++;
          const d=Math.hypot(f.q.u-u,f.q.v-v);
          steps+=d;if(d>.79)jump++;
          highest=Math.max(highest,Math.abs(f.q.z-z));
          if(n%pace===Math.floor(pace*.38))render();
        }
        if(n!==Number(events.at(-1).key))render();
        const miss=Math.hypot(f.q.u-goal[0],f.q.v-goal[1]);
        if(f.auto||n>=1600||touch||jump||miss>1.6||n<12||f.swim||I.dest()!==id)
          flags.push('步行异常 '+JSON.stringify({n,touch,jump,miss,swim:f.swim,id:I.dest(),end:f.q}));
        return {frames,entry:{start,goal,lm,n,touch,jump,steps,highest,miss,events,flags,tris:T.cpu().p.length/9}};
      },{area,pace,mode});
      const {entry,frames}=result;
      for(const [key,data] of Object.entries(frames))fs.writeFileSync(path.join(dir,area+'-'+key+'.jpg'),Buffer.from(data,'base64'));
      report.sites[area]=entry;
      for(const msg of entry.flags)report.failures.push([area,msg]);
      for(const v of entry.events)if(v.flat>.26||v.sd<17||v.dark>.18||v.light>.16)report.review.push(area+'-'+v.key);
      console.error(area,entry.n,entry.events.length,entry.flags.join(' '));
    }catch(e){report.failures.push([area,e.message]);console.error(area,e.message.slice(0,315));}
    write();
  }
  console.log(JSON.stringify({locations:Object.keys(report.sites).length,
    frames:Object.values(report.sites).reduce((n,r)=>n+r.events.length,0),review:report.review.length,fail:report.failures.length}));
  if(report.failures.length)throw Error('步行或渲染需复查 '+JSON.stringify(report.failures[0]));
},{viewport:{width,height},setup:async page=>page.addInitScript(()=>{
  window.requestAnimationFrame=()=>0;
  let n=628164;Math.random=()=>((n=(Math.imul(1103515245,n)+12345)>>>0)/4294967296);
})}).catch(e=>{console.error(e);process.exitCode=1;});
