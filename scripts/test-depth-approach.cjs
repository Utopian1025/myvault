// node scripts/test-depth-approach.cjs OUT [--fast] [--audit]
// 从新档起步，真实手记定位，沿岛内通道走向西隘。量进入井口第一次需要几何的时刻和 CPU 代价。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {runPlaytest}=require('./playtest-browser.cjs');
const dir=path.resolve(process.argv[2]),fast=process.argv.includes('--fast'),audit=process.argv.includes('--audit');
fs.mkdirSync(dir,{recursive:true});
const report={fast,audit,frames:[]};
const write=()=>fs.writeFileSync(path.join(dir,'approach.json'),JSON.stringify(report,(k,v)=>typeof v==='number'?+v.toFixed(5):v,2));
async function enter(fast){
  const P=window.PP,I=P.isle,G=P.g3,D=I.fpDebug,W=D.vale,S=P.G.save.settings;
  const now=performance.now.bind(performance),delay=ms=>new Promise(r=>setTimeout(r,ms));
  Object.assign(S,{fpKeysHide:true,fpMap:false,fpMouse:false,fpHands:true,fpFull:true,fpAutoJump:false,fpQ:'fine',fpAdaptive:false,
    islePix:false,fpDist:0,fpFov:76,fpSpeed:1,weather:'clear',seasonFix:'spring',worldHigh:false,sound:false,ambient:false,quiet:true});
  const env=P.env.get();
  P.env.get=()=>({...env,season:'spring',holiday:null,time:{...env.time,hour:10.3,phase:'day',light:1,minutes:618,rise:6,set:18.15},fx:{}});
  P.season=()=>'spring';P.G.save.flags.journalWelcome=1;
  if(!G.init()||!await G.fullWorld()||!P.JOURNEY.enter(true))throw Error('世界未就绪');
  await P.HORIZON.prepare(null).ready;
  const f=I.fpState(),q=f.q;D.rebuild();D.nav();
  f.p.d.seed=91;f.keys.clear();f.mx=f.my=null;
  const cv=document.createElement('canvas');cv.width=P.G.W;cv.height=P.G.H;
  const ctx=cv.getContext('2d'),gl=G.canvas().getContext('webgl2');
  const steps=[],sync=[],orig=P.DEPTH_LINKS.build;
  let tick=0,t=97123,elapsed=0,sum=0,peak=0,visible=null;
  const spot=()=>[q.u,q.v,q.z],mark=name=>steps.push({name,tick,q:spot(),ms:elapsed});
  P.DEPTH_LINKS.build=(m,k)=>{const a=now(),r=orig(m,k);sync.push({k,tick,q:spot(),ms:now()-a});return r;};
  async function snap(name){
    const orig=performance.now;
    try{
      performance.now=()=>t;
      ctx.clearRect(0,0,cv.width,cv.height);I.renderBack(ctx);I.renderFront(ctx);
      if(!f._hero||f._herr||gl.getError()||gl.isContextLost())throw Error('渲染失败 '+name);
      await frame({name,tick,q:spot(),eye:D.cam().eye},cv.toDataURL('image/jpeg',.949).split(',')[1]);
    }finally{performance.now=orig;}
  }
  try{
    mark('start');
    const {id,i:pin}=P.FIELDWORK.chambers.meadow;
    if(!I.journalGo('castle',{depth:{craft:'meadow',id,pin}}))throw Error('手记无法启动');
    const before=now();let under=false,depth=false;
    for(;tick<30*180;tick++){
      const start=now(),z=q.z;
      f.last=t+=1000/30;D.tick(1/30);elapsed=now()-before;
      if(!Number.isFinite(q.u+q.v+q.z)||f.under||f._herr)throw Error('脚步异常 '+JSON.stringify(q));
      if(!depth){
        for(const level of [2,0,-1,-2,-4,-6,-8,-10,-12,-14,-16,-18,-20,-26,-31])if(q.z<level&&z>=level)mark('z'+level);
        const a=now(),link=W.homeLink(),ms=now()-a;
        sum+=ms;peak=Math.max(ms,peak);
        if(link&&!visible){
          visible={tick,q:spot(),ms,elapsed,faces:link.count/3};
          mark('reveal');
          await snap('reveal');
        }else if(link&&visible&&tick-visible.tick===24)await snap('approach');
        if(f.depth){
          mark('threshold');depth=true;
          if(!visible||f.depth.index!==-1)throw Error('进入时缺少井道');
          await snap('threshold');
        }
      }else{
        if(!f.depth)throw Error('意外离谷');
        if(f.depth.run?.k===0){mark('lift');await snap('lift');break;}
        if(tick%22===0&&f.depth.index===-1&&!f.depth.go&&!f.depth.run){
          const next=W.nearby();
          if(next?.type==='ride'||next?.type==='onward')W.use();
        }
      }
      under=q.z< -1||!!f.stair;
      if(fast||!under){if(!(tick%17))await delay(1);}
      else await delay(Math.max(1,1000/30-(now()-start)));
    }
    if(!f.depth?.run||f.depth.run.k!==0)throw Error('未走到篾篮 '+JSON.stringify({q,depth:f.depth?.index,go:f.depth?.go?.i,near:W.nearby()?.label,pass:f.passGuide}));
    return {steps,visible,sync,sum,peak,debug:W.cache.debug};
  }finally{P.DEPTH_LINKS.build=orig;W.dispose();}
}
runPlaytest(async page=>{
  await page.exposeFunction('frame',(probe,jpg)=>{
    report.frames.push(probe);write();console.log(probe.name,probe.tick,...probe.q);
    fs.writeFileSync(path.join(dir,probe.name+'.jpg'),Buffer.from(jpg,'base64'));
  });
  const r=report.result=await page.evaluate(enter,fast);write();
  assert.deepEqual(r.debug.issues,[]);assert(r.visible.faces>12000);assert(report.frames.length>=3);
  if(!audit&&!fast)assert.equal(r.sync.length,0,'正常速度沿灯步行时，入口不应阻塞建造');
  return {visible:r.visible,sync:r.sync,peak:r.peak,steps:r.steps.length};
},{nativeGPU:process.env.DESKTOPIA_GPU==='1',viewport:{width:960,height:576},setup:page=>page.addInitScript(()=>{window.requestAnimationFrame=()=>0;})})
.catch(e=>{report.error=String(e.stack||e);write();console.error(e);process.exitCode=1;});
