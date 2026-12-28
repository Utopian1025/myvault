// 从空白隔离档进入城堡，测试寻路与两种取景的交接。
// 只运行游戏时钟和网格。真实屏幕覆盖与着色请另跑 test-world-morph。
'use strict';
const {runPlaytest}=require('./playtest-browser.cjs');
const options={nativeGPU:false,async setup(page){
  await page.addInitScript(()=>{
    window.requestAnimationFrame=()=>0;
    let seed=375199;
    Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  });
}};
async function run(page){
  return page.evaluate(async()=>{
    const P=PP,G=P.G,I=P.isle,S=G.save.settings,W=P.WORLD_WINDOW,D=I.fpDebug;
    P.noWarm=true;
    G.save.flags.journalWelcome=1;
    Object.assign(S,{islePix:false,fpQ:'fine',pet3d:true,fpKeysHide:true,fpFull:false,
      fpMouse:false,fpDist:7,worldHigh:false,planetBox:{cx:.5,cy:.5,size:271},fpBox:{cx:.5,cy:.5,size:472}});
    P.g3.draw=()=>null;
    if(!P.JOURNEY.enter(false,true))throw Error('未进入水晶球');
    const cv=document.createElement('canvas');
    cv.width=G.W;cv.height=G.H;
    const ctx=cv.getContext('2d'),f=I.fpState(),actor=f.p,here=I.dest();
    let clock=performance.now(),frames=0,mail=[],st='';
    const step=W.step,at={...f.q};
    W.step=(_,L)=>step(clock,L);
    const pos=()=>[f.q.u,f.q.v,f.q.z].map(v=>+v.toFixed(3));
    function record(){
      const point=[f.mapGoal?'waiting':f.auto?'running':'arrived',
        W.transition()?.to|| (S.planetView?'orb':'world')];
      const id=point.join('-');
      if(id!==st||frames%30===0){
        mail.push([frames,id,pos(),D.warmSt()]);st=id;
      }
    }
    function tick(){
      clock+=1000/30;
      f.last=performance.now()-1000/30;
      I.renderBack(ctx);frames++;
      if(f!==I.fpState()||f.p!==actor||I.dest()!==here)throw Error('人物/地点改变');
      record();
    }
    try{
      tick();
      const goal={u:f.q.u,v:f.q.v-3.6,lv:f.q.lv};
      D.walkAddress(goal);
      if(!f.mapGoal&&!f.auto)throw Error('引路没有开始');
      record();
      P.JOURNEY.expand();
      for(let i=0;i<600&&(f.mapGoal||f.auto||W.transition());i++){
        if(f.auto&&!W.transition()&&!S.planetView)P.JOURNEY.planet();
        tick();
      }
      const distance=Math.hypot(f.q.u-at.u,f.q.v-at.v);
      if(f.mapGoal||f.auto||distance<.45)throw Error(JSON.stringify({distance,first:mail.slice(0,4),last:mail.slice(-3)}));
      return {frames,distance,mail};
    }finally{W.step=step;}
  });
}
runPlaytest(run,options).catch(e=>{console.error(e);process.exitCode=1;});
