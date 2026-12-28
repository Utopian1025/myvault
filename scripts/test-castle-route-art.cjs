// 隔离存档走一次极简 → 展开世界 → 码头进门。其余机位从可站立处看建筑，不冒充步行路线。
// node scripts/test-castle-route-art.cjs ../Desktopia-evidence/B9/castle/test day summer
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {runPlaytest}=require('./playtest-browser.cjs');
const out=path.resolve(process.argv[2]||'../Desktopia-evidence/B9/castle/current');
const phase=process.argv[3]||'day',season=process.argv[4]||'summer';
const selected=new Set((process.argv[5]||'').split(',').filter(x=>x&&x!=='all'));
const opts={nativeGPU:process.env.DESKTOPIA_GPU==='1',viewport:{width:1060,height:704},
  async setup(page){
    page.setDefaultTimeout(120000);
    await page.addInitScript(()=>{
      let state=61503;
      Math.random=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
      window.testRaf=window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame=()=>0;
    });
  }};
async function inspect(page) {
  fs.mkdirSync(out,{recursive:true});
  const conf=await page.evaluate(async ({phase,season})=>{
    const s=PP.G.save.settings,i=PP.isle;
    if(!PP.g3.init())throw Error('缺少 WebGL2');
    const gl=PP.g3.canvas().getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info');
    const env=PP.env.get();PP.env.get=()=>({...env,season,time:{...env.time,phase,hour:phase==='day'?11.48:phase==='night'?22.1:17.81,light:phase==='day'?1:phase==='night'?.07:.412},fx:season==='winter'?{snow:.6}:{}});
    PP.season=()=>season;
    Object.assign(s,{fpKeysHide:true,fpFull:true,fpHands:true,fpMouse:false,fpQ:'fine',islePix:false,fpDist:0,isleBg:true});
    PP.setView('top');
    if(!await PP.g3.fullWorld())throw Error('精细着色未启用');
    await PP.HORIZON.prepare(null).ready;
    // 先从桌面展开，再进入漫游。一帧不靠任意停顿猜测预热时长。
    PP.G.save.flags.journalWelcome=1;
    if(!PP.JOURNEY.enter(true))throw Error('不能从桌面进入');
    i.sync();PP.debug.render();
    return {gpu:gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER),view:PP.curView()};
  },{phase,season});
  assert.equal(conf.view,'isle');
  const report={...conf,phase,season,frames:[],walk:[]};
  const write=()=>fs.writeFileSync(path.join(out,'tour.json'),JSON.stringify(report,null,2));
  const snap=async (name,point)=>{
    const frame=await page.evaluate(async point=>{
      const i=PP.isle,d=i.fpDebug,f=i.fpState(),g=PP.g3.canvas().getContext('webgl2'),F=PP.FORT;
      if(f&&point){
        const [a,b,targetX,targetY,pitch,lv=1]=point;
        let q=null;
        for(let j=0;!q&&j<28;j++)for(let k=0;!q&&k<16;k++){
          const u=a+.119*j*Math.cos(k*Math.PI/8),v=b+.119*j*Math.sin(k*Math.PI/8),s=d.surf(u,v,F.Z[lv]+.7);
          if(Number.isFinite(s.z)&&Math.abs(s.z-F.Z[lv])<1.4&&!d.blocked(u,v,s.z))q={u,v,z:s.z,lv};
        }
        if(!q)throw Error('不可站 '+point);
        Object.assign(f.q,q);
        Object.assign(f,{safe:{...q},okUV:[q.u,q.v,q.z],swim:false,under:false,air:false,glide:false,camD:0,pose:null,vz:0,auto:null,crouch:false,crouchT:false,
           yaw:Math.atan2(targetY-q.v,targetX-q.u),pitch,stuckT:0,lastP:null,bob:0});
        f.keys.clear();
        d.tick(1/60);
      }
      for(let j=0;j<2;j++){
        if(f){f.last=performance.now();f._cam=null;}
        PP.debug.render();
        if(g.isContextLost()||g.getError()||f?._herr||f?._err)throw Error(f?._herr||f?._err||'绘制错误');
        await new Promise(r=>setTimeout(r,0));
      }
      const {vx0:x,vy0:y,vw:width,vh:height}=i.rect();
      if(f&&d.blocked(f.q.u,f.q.v,f.q.z))throw Error('肩膀碰墙');
      const hot=d.hotFromId(F.PK.workshop);
      const bench=f&&hot?.k==='workshop'&&!d.fpRange(hot);
      return {pos:f&&{...f.q,yaw:f.yaw,pitch:f.pitch},clip:{x,y,width,height},bench};
    },point);
    const clip=frame.clip;
    await page.screenshot({path:path.join(out,name+'.png'),clip,animations:'disabled'});
    report.frames.push({name,...frame});console.log(name,frame.pos?.u,frame.pos?.v);write();
  };
  await snap('isle');
  report.origin=await page.evaluate(()=>{
    const i=PP.isle,d=i.fpDebug,f=i.fpState();
    if(!i.fpOn()||!f||f.camD!==0)throw Error('展开未恢复第一人称');
    if(!d.cpu())d.rebuild();
    return {pos:{...f.q},triangles:d.cpu().p.length/9};
  });
  await snap('first');
  // 固定落脚点后只发 W，不改玩家的逐帧位置。
  await snap('door',[24,50.42,24,43,.098]);
  await page.keyboard.down('w');
  report.walk=await page.evaluate(()=>{
    const i=PP.isle,d=i.fpDebug,f=i.fpState(),samples=[];
    // 6.67 格加起步。按常速行走，一帧最多仍只前进游戏允许的距离。
    const limit=Math.ceil(60*(7/PP.GROUND_STEP.walk+.58));
    for(let k=0;k<limit&&f.q.v>43.75;k++){
      d.tick(1/60);
      if(d.blocked(f.q.u,f.q.v,f.q.z))throw Error('门框阻挡 '+JSON.stringify(f.q));
      samples.push({...f.q});
    }
    return samples;
  });
  await page.keyboard.up('w');
  assert(report.walk.length&&report.walk.at(-1).v<43.85,'无法走入门厅');
  await snap('inside');
  const stations=await page.evaluate(()=>{
    const F=PP.FORT,{c,front}=F.GATEI;
    const inner=(id,tilt,reverse=false)=>{
      const r=F.RM[id],[a,b,z,d]=r.r,m=r.c||F.toW(r,(a+z)*.5,(b+d)*.5);
      const yaw=(r.c?r.deg*Math.PI/180:r.rot)+(reverse?Math.PI:0);
      const radius=r.c?r.c[2]-1.383:(z-a)*.5-.47;
      return [m[0]-Math.cos(yaw)*radius,m[1]-Math.sin(yaw)*radius,m[0],m[1],tilt,r.lv];
    };
    return {
      heartFoot:[24,31.3,24,24,.119],sunBlind:[24,27.7,24,24,1.13],
      midLook:[18.85,24,24,24,-.38,2],midUp:[20.31,24,24,24,.821,2],
      topLook:[24,20.3,24,24,-.78,3],leafVault:[24,20.3,24,24,.711,3],
      beyond:[15.66,24,24,24,.04,2],roofIn:[24,14.74,24,24,.023,3],
      stairs:[24,33.65,24,24,.047],trunk:[24,29,24,24,.093], gallery:[33.9,24,32.2,17.76,.094,2],
      portal:[...front,...c,.109], gate:[c[0]+5.1,c[1]+7.3,...c,.21],
      quay:[22.6,9.6,22.8,6.2,-.29], shore:[27,8.97,27,25,.336],
      shrine:[6.41,32.8,2.92,32.87,-.182], offering:[6.39,32.873,4.961,32.873,-.842],
      votive:[7.09,35.5,3.389,32.672,-.314], west:[.31,28.7,3.25,32.74,-.215],
      shelter:[30.05,4,36,3.2,.017], watch:[11.61,12.86,20,22,.258,2],
      greenhouse:[18.61,48.01,10.45,44.52,.091], bower:[49.11,30.1,49.09,23.1,.079],
      wayside:[39.8,41,33,33,.382], spa:[19.56,3.9,15,9,.254],
      branch:[13.2,46.1,21,27,.61], beacon:[26.2,51.5,22,30,.346],
      balcony:[29.8,48.81,28.36,44.1,.117], lintel:[23.88,48.28,24,40,.529],
      bench:[35.02,3.2,37.25,3,-.32], bait:[34.21,2.92,35.03,.7,-.448],
      smoker:[35.87,3.06,34.9,5,-.179], rake:[31.17,7.3,35.25,3.24,.2],
      eaves:[31.5,3.87,36,3.19,.39], cups:[35.87,3.07,37.26,2.73,-.467],
      amber:[24,31.1,25.29,30.92,-.457], root:[22.78,12.37,23.2,19.3,-.337],
      heart:[23.17,11.61,24,27,.721], elm:[26.55,11.8,24,25,.45], panorama:[29.3,49.73,16,27,.61], shell:[43,13.62,34,21,.468],
      linen:inner('hut9',.726), tower:inner('hut6',.694), pantry:inner('hut4',.661),
      lintinside:inner('hut3',.537,true), orchard:inner('hut5',.551,true), beam:inner('living',.532),
      plaster:inner('store',.195), corner:inner('bedroom',.238,true), copper:inner('bath',.071),
      upper:inner('cockpit',.412), upperport:[24.59,38.667,24,49,.294,2],
      ramp:[15.1,24,24,24,.04,2], north:[24,14.51,24,25,.03,3], pillar:[43.44,40.85,38,32,.323]
    };
  });
  for(const [name,pt] of Object.entries(stations)){
    if(selected.size&&!selected.has(name))continue;
    await snap(name,pt);
    if(name==='bench')assert.equal(report.frames.at(-1).bench,true,'未进入工作台触发范围');
  }
  if(process.argv[6]==='use'){
    report.actions=[];
    for(const [name,aim,selector] of [
      ['craft',[35.02,3.2,37.25,3.19,-.427],'.craftpick'],
      ['pray',[6.41,32.873,5.019,32.873,-1.039],'.shrinepop']
    ]){
      await snap(name,aim);
      await page.keyboard.press('e');
      const title=await page.evaluate(selector=>document.querySelector(selector+' .sp-head b')?.textContent,selector);
      report.actions.push({name,aim,title});write();
      assert(title,'准星对准并按 E 无反馈 '+name);
      await page.screenshot({path:path.join(out,name+'Pick.png'),animations:'disabled'});
      await page.keyboard.press('Escape');
      if(await page.evaluate(selector=>!!document.querySelector(selector),selector)){
        await page.evaluate(()=>PP.hud.close());
      }
    }
  }
  write();return {gpu:conf.gpu,...report.origin,frames:report.frames.length,steps:report.walk.length};
}
runPlaytest(inspect,opts).catch(e=>{console.error(e);process.exitCode=1;});
