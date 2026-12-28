// node scripts/test-courtyard.cjs out all 60 day 986 [--shots] [--third] [--rain]
// 全程按 W。镜头前进方向只按转角调整，不自动寻路、不跳跃、不跨越卡点。
'use strict';
const fs=require('node:fs'),path=require('node:path'),{runPlaytest}=require('./playtest-browser.cjs');
const [out='../Desktopia-evidence/B9/courtyard',filter='all',rate='60',phase='day',size='986']=process.argv.slice(2);
const hz=Number(rate),photos=process.argv.includes('--shots'),third=process.argv.includes('--third');
const rain=process.argv.includes('--rain'),w=Number(size);
if(photos&&process.env.DESKTOPIA_GPU!=='1')throw Error('实拍须用硬件设备');
fs.mkdirSync(out,{recursive:true});
const config={nativeGPU:photos,viewport:{width:w,height:Math.floor(w*.709)},async setup(page){
  page.setDefaultTimeout(150000);
  await page.addInitScript(()=>{
    window.requestAnimationFrame=()=>0;
    let state=67891;Math.random=()=>(state=(Math.imul(1664525,state)+1013904223)>>>0)/4294967296;
  });
}};
async function run(page){
  const info=await page.evaluate(async ({photos,phase,rain,third,hz})=>{
    const P=PP,I=P.isle,S=P.G.save.settings,F=P.FORT,C=P.CITY;
    Object.assign(S,{fpSpeed:1,fpMouse:false,fpKeysHide:true,fpHands:true,fpFull:true,fpQ:'fine',islePix:false,
      fpDist:third?4.5:0,isleBg:true,weather:rain?'rain':'sun'});
    const orig=P.env.get(),hour=phase==='night'?23:phase==='dusk'?18.36:phase==='dawn'?6.23:12.52;
    P.env.get=()=>({...orig,time:{...orig.time,season:'spring',hour,phase,rise:6,set:18.15,minutes:Math.floor(hour*60),
        light:phase==='night'?.07:phase==='dusk'?.391:1},fx:{rain:rain?.74:0,cloud:rain?.73:.157,wind:.22,storm:false,snow:0,dark:0}});
    P.season=()=>'spring';
    let gpu='CPU',gl;
    if(photos){
      if(!P.g3.init()||!await P.g3.fullWorld())throw Error('WebGL 2 full');
      gl=P.g3.canvas().getContext('webgl2');
      const ext=gl.getExtension('WEBGL_debug_renderer_info');
      gpu=gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER);
      if(/swiftshader|llvmpipe/i.test(gpu))throw Error('需要硬件渲染器');
      await P.HORIZON.prepare(null).ready;
    }else P.g3.draw=()=>null;
    P.oops=(err,who)=>{throw Error(who+' '+(err?.stack||err));};
    P.setView('isle');I.sync();I.fpStart();
    const D=I.fpDebug,f=I.fpState(); D.rebuild();
    const a=F.GATEI.outward,at=(deg,r=9.592)=>[24+Math.cos(deg*Math.PI/180)*r,24+Math.sin(deg*Math.PI/180)*r];
    const arc=(start,end,r=9.592)=>{
      const n=Math.ceil(Math.abs(end-start)/7.16);
      return Array.from({length:n+1},(_,i)=>at(start+(end-start)*i/n,r));
    };
    const tree=at(a*180/Math.PI),turns=arc(90,a*180/Math.PI);
    const route=(key)=>C.WALKWAYS.find(q=>q.key===key).pts.map(p=>[...p]);
    const [gx,gy]=F.RM.green.c,door=Math.atan2(40.4-gy,24-gx);
    const leave=door+Math.PI*.85;
    const side=(t,r)=>[gx+Math.cos(t)*r,gy+Math.sin(t)*r];
    const A=route('gate'),B=route('fly'),cape=route('cape'),steps=[24,33.62];
    const shore=[[48.839,22.013],[48.835,24.681],[48.157,28.749],[47.017,33.431],[44.968,37.574],
      [39.08,44.419],[37.005,46.307],[36.745,49.386],[24.142,49.493]];
    const items=[
      ['hall',1,[[24,50.61],[24,27.74]]],
      ['bridge',1,[tree,F.GATEI.front]],
      ['return',1,[F.GATEI.front,...turns.slice().reverse(),[24,40.395],[24,49.19]]],
      ['pilot',2,[...arc(F.LIFT.deg,90),[24,37.84]]],
      ['east',1,[...arc(90,62.5),...route('east'),[42.661,39.453],[45,37.7]]],
      ['study',2,[...arc(180,90),[24,37.847]]],
      ['sleep',3,[[24,20.239],...arc(-90,-126),at(-126,14.431)]],
      ['cloister',1,[[24,40.4],[gx,gy],side(leave,6.475)]],
      ['fly',1,[[16.219,38.837],...B]],
      ['mail',1,[[24,49.03],...route('pier'),...B.slice(3)]],
      ['garden',1,[[gx,gy],side(leave,6.215),...cape,...B.slice(3)]],
      ['shrine',1,[[gx,gy],side(leave,6.234),...route('orchard')]],
      ['pond',1,[...arc(a*180/Math.PI,-90),...route('spring').slice(0,3)]],
      ['spring',1,[...C.SHORE_PATH.slice(8,-3),...route('shore'),A[4],F.GATEI.front]],
      ['rose',1,[F.GATEI.front,...route('rose'),...shore]],
      ['bench',1,[...C.SHORE_PATH.slice(8)]],
      ['circle2',2,[...arc(90,270),...arc(270,450).slice(1)]],
      ['circle3',3,[...arc(90,270),...arc(270,450).slice(1)]],
      ['circle',1,[[24,40.4],steps,...arc(90,270),...arc(270,450).slice(1),[24,40.434]]]
    ];
    const walks={};
    for(const [name,lv,p]of items){
      walks[name]={lv,points:p};
      if(name!=='circle')walks[name+'-back']={lv,points:p.slice().reverse()};
    }
    const ctx=document.createElement('canvas').getContext('2d');
    ctx.canvas.width=P.G.W;ctx.canvas.height=P.G.H;
    const clip=document.createElement('canvas').getContext('2d');
    const key=down=>window.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code:'KeyW',key:'w',cancelable:true}));
    window.walkTheYard=(name)=>{
      const {lv,points}=walks[name],[[u,v]]=points,base=F.Z[lv],g=D.surf(u,v,base+2.181);
      const r={name,lv,steps:0,dist:0,straight:0,rise:0,obstructed:0,paused:0,screens:[],errors:[],positions:[]},pictures={};
      const issue=(reason,loc)=>{r.errors.push({reason,step:r.steps,loc:loc||[f.q.u,f.q.v,f.q.z]});return {r,pictures}};
      if(!isFinite(g.z)||D.blocked(u,v,g.z)||Math.abs(g.z-base)>2)return issue('起点站不住',[u,v,g.z]);
      const q={u,v,z:g.z,lv};
      f.keys.clear();
      Object.assign(f.q,q);
      Object.assign(f,{safe:{...q},okUV:[u,v,g.z],swim:false,under:false,camZ:null,air:false,crouch:false,crouchT:false,
        _cam:null,_camT:null,eyeH:null,auto:null,lift:null,pose:null,fade:0,glide:false,aimT:-Infinity,vz:0,stuckT:0,last:performance.now()});
      S.fpDist=f.camD=third?4.5:0;
      f.pitch=third?-.233:-.156;
      const take=()=>{
        f.last=performance.now();
        ctx.clearRect(0,0,P.G.W,P.G.H);I.renderBack(ctx);I.renderFront(ctx);
        if(f._herr||gl.isContextLost()||gl.getError())throw Error(name+' 绘图失败 '+f._herr);
        const dims=I.rect();clip.canvas.width=dims.vw;clip.canvas.height=dims.vh;
        clip.drawImage(ctx.canvas,-dims.vx0,-dims.vy0);
        const file=name+'-'+String(r.screens.length).padStart(2,'0')+'.jpg';
        pictures[file]=clip.canvas.toDataURL('image/jpeg',.947).split(',')[1];
        r.screens.push({file,u:f.q.u,v:f.q.v,z:f.q.z,pitch:f.pitch,yaw:f.yaw});
      };
      let next=0,stall=0;
      key(true);
      try{
        for(let i=1;i<points.length;i++){
          const [x,y]=points[i],near=()=>Math.hypot(f.q.u-x,f.q.v-y);
          r.straight+=Math.hypot(x-points[i-1][0],y-points[i-1][1]);
          f.yaw=Math.atan2(y-f.q.v,x-f.q.u);
          r.positions.push({...f.q});
          let frames=0;
          while(near()>.163&&++frames<hz*27){
            if(photos&&r.dist>=next){take();next=r.dist+Math.max(3.19,name.includes('circle')?6.14:4.15)}
            const h=f.q.z,d=near(),a=f.q.u,b=f.q.v;
            f.yaw=Math.atan2(y-b,x-a);
            D.tick(1/hz);r.steps++;
            r.dist+=Math.hypot(f.q.u-a,f.q.v-b);
            r.rise=Math.max(r.rise,Math.abs(f.q.z-h));
            if(D.blocked(f.q.u,f.q.v,f.q.z)){
              if(!r.obstructed)r.firstCollision={...f.q};r.obstructed++;
            }
            if(f.air||f.swim||f.auto||Math.abs(f.q.z-base)>2.212)return issue('离开规定楼层或自动驾驶');
            if(f._herr||!Number.isFinite(near()))return issue('位置或渲染异常');
            stall=near()+.0001>=d?stall+1:0;
            if(stall>hz*.45)break;
          }
          if(near()>.179){r.goal=[x,y];if(photos)take();return issue('直行卡住')}
        }
      }finally{key(false)}
      if(photos)take();
      r.positions.push({...f.q});
      r.pass=!r.obstructed&&r.rise<=1.016;
      if(!r.pass)return issue('路线存在实体阻挡或高度跳变');
      return {r,pictures};
    };
    return {walks:Object.keys(walks),gpu};
  },{photos,hz,rain,phase,third});
  const rows=[],report={gpu:info.gpu,phase,hz,third,rain,rows};
  const names=filter==='all'?info.walks:filter==='there'?info.walks.filter(q=>!q.endsWith('-back')):filter.split(',');
  for(const name of names){
    const {r,pictures}=await page.evaluate(n=>walkTheYard(n),name);
    for(const [file,data] of Object.entries(pictures))fs.writeFileSync(path.join(out,file),Buffer.from(data,'base64'));
    rows.push(r);
    fs.writeFileSync(path.join(out,'walks.json'),JSON.stringify(report,(k,v)=>typeof v==='number'?+v.toFixed(5):v,2));
    console.log(name,r.pass?'PASS':'FAIL',r.steps,r.screens.length,JSON.stringify(r.errors));
  }
  const failed=rows.filter(x=>!x.pass);
  if(failed.length)throw Error('未通过 '+failed.map(q=>q.name).join(','));
  return {sections:rows.length,gpu:info.gpu,steps:rows.reduce((s,x)=>s+x.steps,0),pictures:rows.reduce((s,x)=>s+x.screens.length,0)};
}
runPlaytest(run,config).catch(e=>{console.error(e);process.exitCode=1});
