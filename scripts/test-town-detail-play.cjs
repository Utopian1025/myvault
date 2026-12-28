// node scripts/test-town-detail-play.cjs 输出目录。真实港口反复绘制同机位，记录预算与重建差异。
'use strict';
const fs=require('node:fs'),path=require('node:path');
const {runPlaytest}=require('./playtest-browser.cjs');
require('node:os').setPriority(16);
const [out,season='summer',phase='day',select='--sample',ref]=process.argv.slice(2);
if(!out)throw Error('请指定实拍输出目录');
const prior=ref?JSON.parse(fs.readFileSync(ref,'utf8')).shots:null;
fs.mkdirSync(out,{recursive:true});
const options={viewport:{width:1116,height:702},nativeGPU:process.env.DESKTOPIA_GPU==='1',async setup(page){
  page.setDefaultTimeout(300000);
  await page.exposeFunction('storePortView',(key,data)=>{
    if(!/^[-a-zA-Z0-9]+$/.test(key)||data.length<6000)throw Error('无效实拍 '+key);
    fs.writeFileSync(path.join(out,key+'.jpg'),Buffer.from(data,'base64'));
  });
  await page.addInitScript(({season,phase})=>{
    window.requestAnimationFrame=()=>0;
    let seed=60472;Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    const D=Date,t=+new D(2026,{spring:3,summer:6,autumn:9,winter:0}[season],13,phase==='night'?22:11,17);
    window.Date=class extends D{constructor(...a){super(...(a.length?a:[t]));}static now(){return t;}};
  },{season,phase});
}};
runPlaytest(async page=>{
  const result=await page.evaluate(async({season,phase,select,prior})=>{
    const P=window.PP,I=P.isle,D=I.fpDebug,g=P.g3,Q=P.QUARTER,M=P.METRO3D,C=P.COVE,K=2.83/1.155;
    if(!g.init())throw Error('需要 WebGL2');
    const env=P.env.get(),fx=season==='winter'?{snow:1,cloud:.58}:phase==='rain'?{rain:.839,wind:.24,cloud:.792,dark:.129}:{};
    P.env.get=()=>({...env,time:{...env.time,phase:phase==='night'?'night':'day'},fx});P.season=()=>season;
    Object.assign(P.G.save.settings,{sound:false,quiet:true,fpFull:true,fpKeysHide:true,fpMouse:false,fpDist:0,worldHigh:false,
      isleBg:true,reduceMotion:true,fpQ:'fine',islePix:false,fpAdaptive:false});
    P.setView('isle');I.sync();I.fpStart();await P.HORIZON?.prepare('metro')?.ready;
    I.travel('metro');D.rebuild();if(g.fullWorld)await g.fullWorld();
    const f=I.fpState();f.keys.clear();D.nav();for(let i=0;i<16;i++)D.tick(1/30);
    const gl=g.canvas().getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info');
    const cv=document.createElement('canvas');cv.width=P.G.W;cv.height=P.G.H;
    const ctx=cv.getContext('2d'),stage=I.rect(),frame=document.createElement('canvas');
    frame.width=stage.vw;frame.height=stage.vh;
    const crop=frame.getContext('2d'),pixel=new Uint8Array(4),shots=[],missing=[],failed=[];
    const device=gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER);
    const render=()=>{
      f.last=performance.now();f._cam=null;f._camT=null;
      const start=performance.now();
      ctx.clearRect(0,0,cv.width,cv.height);I.renderBack(ctx);I.renderFront(ctx);
      const cpu=performance.now()-start;
      gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
      if(f._err||f._herr||gl.isContextLost()||gl.getError())throw Error('绘制失败 '+(f._err||f._herr||''));
      return [cpu,performance.now()-start];
    };
    const floor=(u,v)=>D.surf(u,v,C.walkZ(u,v)+.98).z;
    const fit=(u,v,z=floor(u,v))=>z>.08&&Number.isFinite(u+v+z)&&D.navFree(1,u,v)&&!D.bodyHits(u,v,z+.184,7.189);
    // 老上限的对照只在 detail 查询预算的几行对 dest() 临时遮蔽，造型函数、
    // 镜头和正式游戏帧仍在港内运行。两种上限都保留同一个包装函数。
    const detail=g.detail,dest=I.dest;
    const rows=[],old=()=>null,normal=()=>dest();
    let frameCalls=0,made=[],cost=0,isPrior=false;
    g.detail=function(mesh,key,make,...args){
      const t0=performance.now(),budget=isPrior?old:normal;
      I.dest=budget;frameCalls++;
      try{
        return detail(mesh,key,piece=>{
          made.push(key);I.dest=dest;
          try{return make(piece);}finally{I.dest=budget;}
        },...args);
      }finally{
        I.dest=dest;
        cost+=performance.now()-t0;
      }
    };
    const quantile=(a,p)=>a.sort((x,y)=>x-y)[Math.floor((a.length-1)*p)];
    function sample(){
      frameCalls=0;made=[];cost=0;
      const [cpu,sync]=render();
      return {requests:frameCalls,made,ms:cost,cpu,sync};
    }
    // 街巷、工场与住家重叠最密处。视点和朝向完全相同，先预热再读回。
    for(const [j,p] of [[31.9,7.5],[35.2,7.5],[28.6,3.8]].entries()){
      const candidates=[];
      for(let r=0;r<=2.1;r+=.183)for(let j=0;j<(r?16:1);j++)
        candidates.push([p[0]+r*Math.cos(j*Math.PI*.125),p[1]+r*Math.sin(j*Math.PI*.125)]);
      const at=candidates.find(([x,y])=>fit(x,y));
      if(!at)throw Error('实机找不到空闲位置 '+p);
      const [u,v]=at,z=floor(u,v);
      Object.assign(f.q,{u,v,z,lv:1});f.keys.clear();
      Object.assign(f,{_hero:null,eyeH:null,auto:null,mapGoal:null,swim:false,air:false,under:false,vz:0,crouch:false,
        glide:false,pose:null,_cam:null,_camT:null,camZ:null,lastP:null,bob:0,bankAim:null,highTilt:0,shoulder:null,
        aim:null,boom:0,camD:0,mx:null,my:null,pitch:-.14,last:performance.now()});
      for(const prior of [!(j%2),!!(j%2)]){
        isPrior=prior;f.yaw=2.372;
        for(let i=0;i<5;i++)sample();
        const frames=[];
        for(let i=0;i<24;i++){
          f.yaw+=i<12?.019:-.019;
          frames.push(sample());
          if(i%6===5)await new Promise(r=>setTimeout(r,1));
        }
        const key=(prior?'old-':'new-')+j;
        crop.drawImage(cv,-stage.vx0,-stage.vy0);
        await window.storePortView(key,frame.toDataURL('image/jpeg',.924).split(',')[1]);
        const eye=D.cam().eye;
        const row={key,u,v,z,fit:fit(u,v,z)&&!D.bodyHits(eye[0],eye[1],eye[2]-.067,.144),eye,frames,
          calls:frames.reduce((n,r)=>n+r.requests,0),rebuilt:frames.reduce((n,r)=>n+r.made.length,0)};
        for(const field of ['ms','cpu','sync'])row[field]=[.5,.95].map(p=>+quantile(frames.map(r=>r[field]),p).toFixed(2));
        rows.push(row);
      }
    }
    g.detail=detail;
    return {device,rows};
  },{season,phase,select,prior});
  fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(result,null,2));
  console.log(result.device);
  let count=0;
  for(const {frames,...row} of result.rows){
    console.log(row);
    if(!row.calls)throw Error('没有提交近景细节');
    if(!row.fit)throw Error('镜头在实体内 '+row.key);
    if(row.key.startsWith('new-'))count+=row.rebuilt;
  }
  if(count>3)throw Error('重复帧仍重建 '+count+' 件近景，请核对缓存和场景动画');
  return result.rows.length;
},options).catch(e=>{console.error(e);process.exitCode=1;});
