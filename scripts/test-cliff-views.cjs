// node scripts/test-cliff-views.cjs out [all|home,farm,...] [1024x680] [day] [solid,ridge,lee,hollow,shell,shore,far] [spring]
// 正式飞行/铁路共用的局部地表、远景、灯光、海平面。只固定观察点，不经过自动导航。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {runPlaytest}=require('./playtest-browser.cjs');
const [folder,ids='all',size='1024x680',phase='day',parts='solid,ridge,lee,hollow,shell,shore,far',season='spring']=process.argv.slice(2);
const animal='cat';
const [vw,vh]=size.split('x').map(Number);
fs.mkdirSync(folder,{recursive:true});
const report={phase,animal,season,rows:[],failed:[]};
const write=()=>fs.writeFileSync(path.join(folder,'report.json'),JSON.stringify(report,null,2));
async function capture(page){
  report.driver=await page.evaluate(async({phase,animal,season,vw,vh})=>{
    const P=PP,I=P.isle,D=I.fpDebug,G=P.g3,T=P.TIDEWAY,R=P.TIDE_RIDE,C=P.TIDE_CAR,A=P.AIRWAYS;
    if(!G.init()||!await G.fullWorld())throw Error('未能启用世界');
    const gl=G.canvas().getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info');
    const dev=gl.getParameter(ext.UNMASKED_RENDERER_WEBGL);
    await Promise.all([A.warm('home'),...T.stops.map(st=>P.HORIZON.prepare(st.id).ready)]);
    Object.assign(P.G.save.settings,{fpHands:true,sound:false,quiet:true,fpFull:true,fpMouse:false,fpKeysHide:true,
      fpQ:'fine',fpAdaptive:false,fpFov:76,fpDist:0,fpSpeed:1,worldHigh:false,islePix:false,weather:phase==='rain'?'rain':'sun',seasonFix:season});
    P.G.save.flags.journalWelcome=1;
    const env=P.env.get(),light=phase==='rain'?'dusk':phase,rain=phase==='rain'?.83:0;
    const hour=({day:12.21,dusk:17.94,night:22.6,dawn:6.32})[light];
    P.env.get=()=>({...env,season,holiday:null,time:{...env.time,phase:light,hour,
      minutes:Math.floor(hour*60),rise:6,set:18.15,season,light:light==='day'?1:light==='night'?.08:.46},
      fx:{cloud:rain*.92,rain,dark:rain*.43,wind:.13+.38*rain,snow:0}});
    P.season=()=>season;
    if(!P.JOURNEY.enter(true))throw Error('进入世界');
    let h;
    const render=P.TIDE_VIEW.image;
    P.TIDE_VIEW.image=(_,hooks)=>{h=hooks;};
    try{D.tideTrip.render({}, {vw,vh},0);}finally{P.TIDE_VIEW.image=render;}
    if(A.shells.size!==A.all.length)throw Error('远岛预热失败');
    const cv=document.createElement('canvas'),g=cv.getContext('2d',{willReadFrequently:true});
    cv.width=vw;cv.height=vh;
    const {sin,cos,PI,atan2,hypot}=Math;
    const wait=ms=>new Promise(r=>setTimeout(r,ms));
    const views={
      // 方位、距离、相对水面以上的最低高度、眼位、目标高程、视场角、实景占比
      solid:[-.97,58,3,-32,-15,.991,1],ridge:[.95,55,2.6,-21,-16,.998,1],
      lee:[2.13,54,1.82,-49,-22,.99,1],hollow:[-2.65,27,1.57,-58,-26,1.22,1],
      shore:[-.314,45,2,-18,-10,.97,1],bow:[.003,64,4,-32,-8,1.1,1],
      shell:[-.97,58,3,-32,-15,.991,0],half:[-.97,58,3,-32,-15,.991,.5],far:[1.998,124,2.21,-47,0,.758,0],
      fromSea:[-1.82,76,3,-200,-14,.94,1],north:[-1.77,53,4,-18,-17,.92,1],edge:[.76,34,1.24,-18,-16,1.21,1],
      above:[-1.145,53,1,23,-4,1.09,1],shaft:[.42,17,.5,-113,-39,1.4,1]
    };
    window.cases=async({id,parts})=>{
      const s=A.get(id);
      await P.HORIZON.prepare(s.id).ready;
      if(parts.some(k=>views[k][6]!==0)){
        if(I.dest()!==s.id)I.travel(s.id);
        D.rebuild();
      }
      const rows=[],now=performance.now(),st=T.stop(id);
      if(st?.island===s){
        const snow=P.HORIZON.surfaceSeason(s.id,season,0)==='winter';
        P.TIDE_TRACK.prepare(st,season,snow);
        while(!P.TIDE_TRACK.ready(st,season,snow)&&performance.now()-now<8000)await wait(32);
      }
      const lo=h.light(s.id,1),record=parts.some(k=>views[k][6]!==0)?h.local(s):null;
      if(record&&!record.gpu)throw Error('实景未加载 '+id);
      for(const part of parts){
        const [a,d,water,height,aim,fov,solid]=views[part],key=id+'-'+part;
        const deep=s.h-T.WATER,amend=(s.radius>32?1.46:1),r=d*amend;
        const z=Math.max(height,water-deep),target=Math.max(aim,4-deep);
        const fp={eye:[24+r*cos(a),24+r*sin(a),z],yaw:a+PI,pitch:Math.atan2((target-z)/A.K,r),fov,third:r};
        const batch=solid?[record.gpu,record.finish,P.MOORING?.get(s)].filter(Boolean):[];
        const tide=P.TIDE_TRACK.flight(batch,s,fp,lo);
        const opts={...lo,fp,tide,arch:{station:s,shell:1-solid},fullMesh:false,preDepth:!solid||solid>.999,
          w:vw,h:vh,k:1,ox:0,oy:0,msaa:true,immersed:false,vox:false,mode:0,cel:false,mirror:false,cut:null,
          bulbs:solid?lo.bulbs:[],rlights:solid?lo.rlights:[],contactShadows:true};
        const tic=performance.now(),frame=G.draw(batch,opts);
        const draw=performance.now()-tic;
        g.clearRect(0,0,vw,vh);g.drawImage(frame,0,0,vw,vh);
        const im=g.getImageData(0,0,vw,vh),px=im.data;
        let dark=0,empty=0,n=0,sum=0;
        for(let i=0;i<px.length;i+=16){
          const l=px[i]*.236+px[i+1]*.614+px[i+2]*.15;
          sum+=l;n++;if(l<8)dark++;if(px[i+3]<102)empty++;
        }
        const err=gl.getError();
        const jpeg=cv.toDataURL('image/jpeg',.94).split(',')[1];
        rows.push({key,jpeg,eye:A.toWorld(s,...fp.eye),solid,draw,err,empty:empty/n,dark:dark/n,L:sum/n,calls:batch.length});
      }
      return rows;
    };
    return {dev,ids:A.all.map(s=>s.key)};
  },{phase,animal,season,vw,vh});
  for(const id of ids==='all'?report.driver.ids:ids.split(',')){
    const result=await page.evaluate(cfg=>cases(cfg),{id,parts:parts.split(',')});
    for(const {jpeg,...r} of result){
      fs.writeFileSync(path.join(folder,r.key+'.jpg'),Buffer.from(jpeg,'base64'));report.rows.push(r);
      if(r.err||r.empty>.025||r.dark>.95||!Number.isFinite(r.L))report.failed.push(r.key);
    }
    write();console.log(id,result.length,report.failed.length);
  }
  console.log(report.driver,report.rows.length);
  if(report.roots)assert(report.reads>0,'崖岸对照未进入场景');
  assert.deepEqual(report.failed,[]);
}
runPlaytest(capture,{nativeGPU:process.env.DESKTOPIA_GPU==='1',viewport:{width:vw,height:vh},
  setup:async page=>{
    await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;});
    // 旧海岸只用于同一机位的外观对照，不替换已安装游戏或其他地点。
    const section=process.env.DESKTOPIA_CLIFF_PREVIEW;
    if(section){
      report.roots=path.basename(section);report.reads=0;
      await page.route('**/js/isleRoots.js*',r=>{
        report.reads++;
        return r.fulfill({path:path.resolve(section),contentType:'text/javascript'});
      });
    }
    const staged=process.env.DESKTOPIA_SKY_PREVIEW;
    if(staged){
      report.meshes=[];
      for(const key of fs.readdirSync(staged).filter(v=>/^[a-z]+\.js$/.test(v))){
        await page.route('**/art/flight/'+key,r=>{
          report.meshes.push(key);
          return r.fulfill({path:path.join(staged,key),contentType:'text/javascript'});
        });
      }
    }
  }})
  .catch(e=>{console.error(e);process.exitCode=1;});
