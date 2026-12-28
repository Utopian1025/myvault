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
    ctx.fillText=(t,...args)=>{if(/正在绘制|古城入口|手动游往/.test(t))throw Error(t);paint(t,...args);};
    const render=()=>D.mapRender(ctx,1000,760);
    if(!render()?.sc)throw Error('首帧小地图未就绪');
    D.mapToggle();
    for(const lv of [1,2,3,0,1]){
      render();
      const tab=D.mapState().tabs.find(b=>b[4]===lv);
      D.mapClick(tab[0]+tab[2]/2,tab[1]+tab[3]/2);render();
      if(!D.mapState().r?.sc)throw Error('首帧大地图未就绪 '+lv);
      if(lv===0){
        const m=D.mapState();
        const stops=m.links.map(l=>l.p.hollow||l.p.kind).sort().join('/');
        if(stops!=='fog/pass/shelter/spring/stair'||m.lv!==0)throw Error('林谷地标缺失 '+stops);
        m.z=2;render();
        if(m.links.length)throw Error('缩放后索引仍拦截地图');
        m.z=1;
      }
    }
    const link=D.mapState().links[0];
    D.mapClick(link.x+12,link.y+12);
    if(!f.mapGoal&&!f.auto)throw Error('首帧地图选点失败');
    for(let j=0;j<800&&f.mapGoal;j++)D.tick(1/30);
    if(!f.auto)throw Error('冷启动路线规划失败');
    function finish(){
      for(let i=0;i<1400&&(f.mapGoal||f.auto);i++)D.tick(1/30);
      if(f.mapGoal||f.auto||f.swim||PP.isle.dest())throw Error('地图步行中断或误入水');
    }
    finish();
    window.assertAtDoor=id=>{
      const p=D.portalFrame(id),l=D.portalLocal(f.q,p),err=Math.atan2(p.v-f.q.v,p.u-f.q.u)-f.yaw;
      if(Math.abs(l.side)>.49||l.depth< -3.42||l.depth>-.36||f.swim||f.air||Math.abs(Math.atan2(Math.sin(err),Math.cos(err)))>.005)
        throw Error((id||'城堡')+' 未站稳并面向门心 '+JSON.stringify({l,err}));
    };
    for(const t of ['林间泉','传送门','林间泉','采露人小屋','雾林','萤石泉','西壁隘口 · 探第一层','回家石阶','传送门']){
      const lv=t==='林间泉'||t==='传送门'?1:0;
      D.mapToggle();render();
      const m=D.mapState(),tab=m.tabs.find(t=>t[4]===lv);
      if(m.lv!==lv){D.mapClick(tab[0]+8,tab[1]+8);render();}
      const link=m.links.find(l=>l.p.t===t);
      if(!link)throw Error('无目录 '+t);
      D.mapClick(link.x+10,link.y+10);
      if(!f.auto&&!f.mapGoal)throw Error('无路线 '+t+' '+JSON.stringify(f.q));
      finish();
      if(t==='传送门'){window.assertAtDoor(null);continue;}
      const [u,v]=t==='林间泉'?[25,9.631]:[link.p.u,link.p.v];
      if(f.q.lv!==lv||Math.hypot(f.q.u-u,f.q.v-v)>.5||D.blocked(f.q.u,f.q.v,f.q.z))
        throw Error(t+' 未抵达 '+JSON.stringify(f.q));
      if(link.p.hollow==='pass'&&Math.cos(f.yaw)>-.99)throw Error('到达西隘时没有朝向入口');
    }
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
      const walk=(p,offset=0)=>{
        D.mapToggle();D.mapRender(c.getContext('2d'),c.width,c.height);
        const {links,r}=D.mapState();
        const link=links.find(l=>l.p.u===p.u&&l.p.v===p.v);
        // 菜园等的索引按具体站点排列，路灯和超出本页的标记直接在地图上点。
        if(link)D.mapClick(link.x+15,link.y+12);
        else D.mapClick(r.X(p.u),r.Y(p.v));
        for(let j=0;j<800&&f.mapGoal;j++)D.tick(1/30);
        if(!f.auto)throw Error(id+' 无路线 '+p.t+' '+JSON.stringify(f.q));
        for(let t=0;f.auto&&t<400;t++)D.tick(1/30);
        const v=p.v+offset;
        if(f.auto||PP.isle.dest()!==id||D.blocked(f.q.u,f.q.v,f.q.z)||Math.hypot(f.q.u-p.u,f.q.v-v)>(p.pk?4.56:1.6))
          throw Error(id+' 未抵达 '+p.t+JSON.stringify(f.q));
      };
      const sites=PP.COUNTRY.sites(id);
      for(const p of sites)walk({...p,t:p.nm});
      if(!dest.local(id))walk({...dest.landmark(id),t:'工坊'},6);
      for(const [i,at] of dest.lamps(id).entries()){
        walk({u:at[0],v:at[1],t:'路灯 '+i});
        const click=()=>PP.isle.click({k:'trail',id,lamp:true,i,at});
        click();if(e.trailLights?.[id]!==1<<i)throw Error(id+' 关灯失败 '+i);
        click();if(e.trailLights[id]!==0)throw Error(id+' 开灯失败 '+i);
      }
      walk({...dest.GATE,t:'回程门'},-2.62);
      window.assertAtDoor(id);
      const at=dest.trees(id)[0];
      if(at){
        const [u,v]=at;
        // 同一游戏时刻连点两次，只计入一份干枝。先结算真实世界时钟积累的消耗。
        const clock=Date.now,now=clock();
        Date.now=()=>now;
        try{
          PP.worldTime.flush();e.fort.fuel=50;
          Object.assign(f.q,{u,v,z:dest.surfZ(id,u,v)});
          const take=()=>PP.isle.click({k:'trail',id,lamp:false,i:0,at});
          take();const first=e.fort.fuel;take();
          if(first!==54||e.fort.fuel!==54||e.branchTimes[id+'.0']!==now)
            throw Error(id+' 捡柴或冷却异常 '+JSON.stringify({first,end:e.fort.fuel,time:e.branchTimes[id+'.0'],now}));
        }finally{Date.now=clock;}
      }
      return {id,walks:1+Number(!dest.local(id))+dest.lamps(id).length+sites.length,wood:!!at};
    },id));
  }
  return report;
}).catch(e=>{console.error(e);process.exitCode=1;});
