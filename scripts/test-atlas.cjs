// 通过地图控件步行到达，物件交互直接调用点击入口。WebGL 编号另见 test-rendering。
const {runPlaytest}=require('./playtest-browser.cjs');
runPlaytest(async page=>{
  await page.evaluate(()=>{
    window.requestAnimationFrame=()=>0;
    PP.setView('isle');
    PP.G.save.settings.fpLast={u:25.871555957938863,v:49.752586825126464,z:.25,lv:1,t:Date.now()};
    PP.isle.fpStart();
    const D=PP.isle.fpDebug, f=PP.isle.fpState();
    const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
    canvas.width=1000;canvas.height=760;
    const paint=ctx.fillText.bind(ctx);
    ctx.fillText=(t,...args)=>{if(/正在绘制/.test(t))throw Error(t);paint(t,...args);};
    const render=()=>D.mapRender(ctx,1000,760);
    if(!render()?.sc)throw Error('首帧小地图未就绪');
    D.mapToggle();
    for(const lv of [1,2,3,0,1]){
      D.mapState().lv=lv;render();
      if(!D.mapState().r?.sc)throw Error('首帧大地图未就绪 '+lv);
    }
    const link=D.mapState().links[0];
    D.mapClick(link.x+12,link.y+12);
    if(!f.mapGoal&&!f.auto)throw Error('首帧地图选点失败');
    for(let j=0;j<800&&f.mapGoal;j++)D.tick(1/30);
    if(!f.auto)throw Error('冷启动路线规划失败');
    f.auto=null;
    if(D.blocked(f.q.u,f.q.v,f.q.z))throw Error('读档位置卡住');
  });
  const report=[];
  for(const id of await page.evaluate(()=>PP.DEST.LIST)){
    report.push(await page.evaluate(id=>{
      const D=PP.isle.fpDebug, dest=PP.DEST, e=PP.econ.E();
      PP.isle.travel(id);D.rebuild();
      const f=PP.isle.fpState(), c=document.createElement('canvas');
      c.width=1000;c.height=760;
      f.keys.clear();f.freeMouse=false;f.mx=f.my=null;
      const walk=i=>{
        D.mapToggle();D.mapRender(c.getContext('2d'),c.width,c.height);
        const {x,y,p}=D.mapState().links[i];
        D.mapClick(x+15,y+12);
        for(let j=0;j<800&&f.mapGoal;j++)D.tick(1/30);
        if(!f.auto)throw Error(id+' 无路线 '+p.t);
        for(let t=0;f.auto&&t<400;t++)D.tick(1/30);
        const v=p.v+(i===0?6:i===1?-2.5:0);
        if(f.auto||PP.isle.dest()!==id||D.blocked(f.q.u,f.q.v,f.q.z)||Math.hypot(f.q.u-p.u,f.q.v-v)>1.6)
          throw Error(id+' 未抵达 '+p.t+JSON.stringify(f.q));
      };
      walk(0);
      for(const [i,at] of dest.LAMPS.entries()){
        walk(i+2);
        const click=()=>PP.isle.click({k:'trail',id,lamp:true,i,at});
        click();if(e.trailLights?.[id]!==1<<i)throw Error(id+' 关灯失败 '+i);
        click();if(e.trailLights[id]!==0)throw Error(id+' 开灯失败 '+i);
      }
      walk(1);
      const at=dest.trees(id)[0];
      if(at){
        const [u,v]=at;
        e.fort.fuel=50;
        Object.assign(f.q,{u,v,z:dest.surfZ(id,u,v)});
        for(let j=0;j<2;j++)PP.isle.click({k:'trail',id,lamp:false,i:0,at});
        if(e.fort.fuel!==54)throw Error(id+' 捡柴或冷却异常');
      }
      return {id,walks:5,wood:!!at};
    },id));
  }
  return report;
}).catch(e=>{console.error(e);process.exitCode=1;});
