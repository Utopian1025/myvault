// 使用实景碰撞和常规第一人称前进键，从工坊主路走到室内再退出。
const {runPlaytest}=require('./playtest-browser.cjs');
runPlaytest(async page=>{
  await page.evaluate(()=>{
    window.requestAnimationFrame=()=>0;
    PP.setView('isle');PP.isle.fpStart();
  });
  const report=[];
  for(const id of await page.evaluate(()=>PP.DEST.LIST.filter(id=>!PP.DEST.local(id)&&(!PP.DEST.B[id].country||id==='farm')))){
    report.push(await page.evaluate(id=>{
      PP.isle.travel(id);
      const D=PP.isle.fpDebug,f=PP.isle.fpState();
      D.rebuild();f.keys.clear();f.auto=null;f.mx=null;f.my=null;
      for(let i=0;i<15;i++)D.tick(1/30);
      const item=id==='snow'?PP.DEST.PK.tea:id==='antarctic'?PP.DEST.PK.station:null;
      const e=PP.econ.E(),{u,v}=PP.DEST.landmark(id);
      if(item){
        // 实拍时使用的屋内相机。分别点壶身和仪器屏幕，检查立体遮挡和实际 GPU 编号。
        const g=PP.g3,gpu=g.upload(PP.DEST.build(id,{season:'summer'}));
        try{
          const eye=[u,v+1.8,PP.DEST.surfZ(id,u,v+1.8)+7.2];
          const pickAt=id==='snow'?[300,115]:[250,45];
          const hit=g.draw([gpu],{w:500,h:340,k:6,ox:0,oy:0,fp:{eye,yaw:-Math.PI/2,pitch:-.48,fov:1.12},
            center:[24,24,0],radius:120,sunCol:[1,.95,.86],sky:[.58,.63,.7],gnd:[.5,.47,.4],day:1,vox:false,time:12,pickAt});
          if(hit!==item)throw Error(id+' 实景拾取错误 '+hit);
        }finally{g.release(gpu);}
        f.p.n.energy=70;
        PP.isle.click(D.hotFromId(item));
        if(e.teaAt && id==='snow'||e.stationWind!=null && id==='antarctic')throw Error(id+' 远程误用');
      }
      const route=[...PP.DEST.roads(id).slice(1),[u,v+1.8],[u,v],[u,v+6]];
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
        if(x===u&&y===v&&item){
          const hit=D.hotFromId(item);
          if(!hit || hit.pk!==item)throw Error(id+' 物品拾取丢失');
          if(id==='snow'){
            f.p.n.energy=70;
            PP.isle.click(hit);PP.isle.click(hit);
            if(f.p.n.energy!==82||!e.teaAt)throw Error('热茶恢复或冷却异常');
          }else{
            PP.isle.click(hit);
            if(!Number.isFinite(e.stationWind))throw Error('气象读数异常');
          }
        }
        if(x===u&&y===v){PP.isle.click({k:'lmk'});if(!PP.CIV.has(PP.DEST.B[id].know))throw Error(id+' 未学到本地技艺');}
      }
      return {id,steps};
    },id));
  }
  return report;
}).catch(e=>{console.error(e);process.exitCode=1;});
