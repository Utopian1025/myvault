// 真实门槛回归：按住前进跨过门平面，异步准备场景，不通过 travel() 绕过实际入口。
const {runPlaytest} = require('./playtest-browser.cjs');
async function runPortalEdges(page) {
  return page.evaluate(() => {
    const D=PP.isle.fpDebug,f=PP.isle.fpState(),p=D.portalFrame(null);
    const u=p.u-p.nx*.8-p.ny*.2,v=p.v-p.ny*.8+p.nx*.2,g=D.surf(u,v,p.z+2.1);
    Object.assign(f.q,{u,v,z:g.z,lv:1});Object.assign(f,{yaw:Math.atan2(p.ny,p.nx),pitch:.1,air:false,vz:0,swim:false,under:false,auto:null});
    f.keys.clear();f.keys.add('f');
    PP.G.save.settings.gateSel='desert';D.doorWalk();
    for(let i=0;i<20;i++){D.tick(1/60);D.doorWalk();}
    const closed=D.portalLocal(f.q,p).depth;
    if(closed>-.2||PP.isle.dest())throw Error('可以穿过关闭的木门');
    D.doorPush(false);D.doorWalk();
    // 推进开门时钟但不运行后台定时器，覆盖门打开而另一头尚未完成的边界。
    const original=performance.now.bind(performance),later=original()+1000;
    if(D.portalStatus().ready)throw Error('未就绪边界没有进入冷缓存状态');
    Object.defineProperty(performance,'now',{configurable:true,value:()=>later});
    let waiting;
    try{for(let i=0;i<10;i++){D.tick(1/60);D.doorWalk();}waiting=D.portalLocal(f.q,p).depth;if(PP.isle.dest()||waiting>0||f.fade)throw Error('门后未就绪时穿出场景或出现黑场');}
    finally{delete performance.now;f.keys.clear();}
    return{closedDepth:closed,waitingDepth:waiting,blackout:false};
  });
}
async function runPortalRegression(page) {
  await page.evaluate(() => { window.requestAnimationFrame=()=>0; PP.G.save.settings.fpMouse=false; PP.G.save.settings.fpSpeed=1; PP.setView('isle'); PP.isle.fpStart(); });
  const boundary = await runPortalEdges(page), ids = process.env.DESKTOPIA_PORTAL_TEST?.split(',')||await page.evaluate(() => PP.DEST.LIST), report = [];
  for (const id of ids) {
    const pair=[];
    for (const back of [false,true]) {
      await page.evaluate(({id,back}) => {
        PP.G.save.settings.gateSel=id;
        PP.G.save.settings.fpSpeed=back?2.5:1;
        const D=PP.isle.fpDebug, f=PP.isle.fpState(), p=D.portalFrame(PP.isle.dest()), side=back?-.28:.32;
        const u=p.u-p.nx*2.3-p.ny*side, v=p.v-p.ny*2.3+p.nx*side, g=D.surf(u,v,p.z+2.1);
        if(!Number.isFinite(g.z)||D.bodyHits(u,v,g.z,7.8))throw Error(id+' 门前起点不可站立');
        Object.assign(f.q,{u,v,z:g.z,lv:1}); Object.assign(f,{yaw:Math.atan2(p.ny,p.nx),pitch:.09,air:false,vz:0,swim:false,under:false,auto:null,pose:null,crouch:false,crouchT:false});
        f.keys.clear(); f.keys.add('f'); f.keys.add('run'); D.doorPush(back); D.doorWalk();
      },{id,back});
      await page.waitForFunction(() => {const s=PP.isle.fpDebug.portalStatus();if(s.error)throw Error(s.error);return s.ready;},null,{timeout:120000,polling:100});
      const preparation=await page.evaluate(()=>PP.isle.fpDebug.portalStatus());
      if(preparation.fallback)throw Error(id+' 后台建模失败 '+preparation.fallback);
      if(!back&&!preparation.background&&process.env.DESKTOPIA_ASSERT_WORKER)throw Error(id+' 没有使用后台线程');
      await page.waitForTimeout(750);
      const row=await page.evaluate(({id,back}) => {
        const D=PP.isle.fpDebug,f=PP.isle.fpState(),from=PP.isle.dest(),target=back?null:id,a=D.portalFrame(from),b=D.portalFrame(target),yaw=f.yaw,pitch=f.pitch;
        let frames=0,maxTick=0;
        for(;frames<240&&PP.isle.dest()===from;frames++){const t=performance.now();D.tick(back?1/20:1/60);D.doorWalk();maxTick=Math.max(maxTick,performance.now()-t);}
        const check=(ok,message)=>{if(!ok)throw Error(id+' '+(back?'回岛':'出发')+'：'+message);};
        check(PP.isle.dest()===target,'未真正跨过门槛');check(!f.fade,'过门出现黑屏淡入');check(f.keys.has('f')&&f.keys.has('run'),'跨门丢失持续移动按键');
        const delta=Math.atan2(-b.ny,-b.nx)-Math.atan2(a.ny,a.nx),error=Math.abs(Math.atan2(Math.sin(f.yaw-yaw-delta),Math.cos(f.yaw-yaw-delta)));
        check(error<1e-5&&Math.abs(f.pitch-pitch)<1e-5,'朝向或俯仰不连续');check(!D.bodyHits(f.q.u,f.q.v,f.q.z,7.8),'到达位置卡入模型');
        const arrival={...f.q},lateral=D.portalLocal(f.q,b).side;check(Math.abs(lateral+(back?-.28:.32))<.45,'横向位置没有穿门对应');
        for(let n=0;n<(back?2:6);n++){D.tick(1/60);D.doorWalk();}
        check(PP.isle.dest()===target,'刚出门就被传回');check(Math.hypot(f.q.u-arrival.u,f.q.v-arrival.v)>.2,'跨门后没有继续走');check(!D.blocked(f.q.u,f.q.v,f.q.z)&&!D.bodyHits(f.q.u,f.q.v,f.q.z+.3,7.5),'出门继续走卡入模型 '+JSON.stringify({q:f.q,arrival,swim:f.swim,blocked:D.blocked(f.q.u,f.q.v,f.q.z),col:D.col(f.q.u,f.q.v,f.q.z-.5,f.q.z+1),why:D.why(f.q.u,f.q.v,f.q.z)}));
        // 离开落地面后立即倒退，不重新摆放角色、不重置木门、也不快进时钟。
        // 之前的固定冷却会让人物穿出回程门背后，再也等不到第二次过零。
        const firstEnd={...f.q};
        f.keys.delete('f');f.keys.add('b');
        const reverse=expected=>{
          let n=0;
          for(;n<64&&PP.isle.dest()!==expected;n++){
            D.tick(1/60);D.doorWalk();
            check(!f.fade&&!f.swim&&!D.bodyHits(f.q.u,f.q.v,f.q.z,7.8),'连续折返时卡入门框');
          }
          check(PP.isle.dest()===expected,'倒退折返丢失跨门 '+JSON.stringify({expected,q:f.q}));
          const p=D.portalFrame(expected);
          check(D.portalLocal(f.q,p).depth<0,'在木门背后');
          return n;
        };
        const revoke=reverse(from);
        f.keys.delete('b');f.keys.add('f');
        const redo=reverse(target);
        check(D.portalStatus().cached<=2,'场景缓存超过两份'); f.keys.clear();
        return{back,speed:back?2.5:1,hz:back?20:60,frames,maxTickMs:Math.round(maxTick*100)/100,arrival,end:firstEnd,revoke,redo,cached:D.portalStatus().cached};
      },{id,back});
      pair.push({...row,worker:preparation.background});
    }
    report.push({id,passed:true,pair,...(id===ids[0]?{boundary}:{})});
  }
  return report;
}
module.exports={runPortalRegression,runPortalEdges};
if(require.main===module)runPlaytest(runPortalRegression,{nativeGPU:process.env.DESKTOPIA_GPU==='1'}).catch(e=>{console.error(e);process.exitCode=1;});



