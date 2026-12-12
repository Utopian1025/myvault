// 使用实景碰撞和常规第一人称前进键，从工坊主路走到室内再退出。
const {runPlaytest}=require('./playtest-browser.cjs');
runPlaytest(async page=>{
  await page.evaluate(()=>{
    window.requestAnimationFrame=()=>0;
    PP.setView('isle');PP.isle.fpStart();
  });
  const report=[];
  for(const id of ['forest','farm','jungle','mountain','snow','antarctic','academy']){
    report.push(await page.evaluate(id=>{
      PP.isle.travel(id);
      const D=PP.isle.fpDebug,f=PP.isle.fpState();
      D.rebuild();f.keys.clear();f.auto=null;f.mx=null;f.my=null;
      for(let i=0;i<15;i++)D.tick(1/30);
      const route=[[24,41],[22.5,37],[24,34.5],[30,34],[30,28],[30,34]];
      const steps=[];
      for(const [x,y] of route){
        let n=0;
        for(;n<180;n++){
          const dx=x-f.q.u,dy=y-f.q.v;
          if(Math.hypot(dx,dy)<.19)break;
          f.yaw=Math.atan2(dy,dx);f.keys.add('f');D.tick(1/30);
          if(f.swim||f.crouch||D.blocked(f.q.u,f.q.v,f.q.z)||PP.isle.dest()!==id)throw Error(id+' 碰撞或误入水 '+JSON.stringify(f.q));
        }
        f.keys.clear();
        if(n===180)throw Error(id+' 无法到达 '+x+','+y+' '+JSON.stringify(f.q));
        steps.push(n);
        if(y===28){PP.isle.click({k:'lmk'});if(!PP.CIV.has(PP.DEST.B[id].know))throw Error(id+' 未学到本地技艺');}
      }
      return {id,steps};
    },id));
  }
  return report;
}).catch(e=>{console.error(e);process.exitCode=1;});
