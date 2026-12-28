// node scripts/test-coffee-garden.cjs [截图目录] [宽度] [day|night|dusk] [room]
// 用独立 Playwright 临时档。切换游戏目的地后点地图前往，使用键盘事件和正式劳动计时。
// 等待作物和日晒时向前平移该档的起始时间。room 参数单独检查学习站位与品鉴屋。
const fs=require('node:fs'),path=require('node:path');
const {runPlaytest}=require('./playtest-browser.cjs');
async function runGarden(page,out,phase='day',onlyRoom=false){
  if(out)fs.mkdirSync(out,{recursive:true});
  await page.exposeFunction('gardenEvidence',(id,png)=>{
    if(!/^[a-z0-9_-]+$/i.test(id))throw Error('无效机位');
    if(out)fs.writeFileSync(path.join(out,id+'.png'),Buffer.from(png,'base64'));
  });
  return page.evaluate(async({phase,photos,onlyRoom})=>{
    const {isle:I,COUNTRY:C,DEST:D,g3:g,econ,save}=PP,debug=I.fpDebug,id='coffee';
    const check=(v,msg)=>{if(!v)throw Error(msg);};
    const pause=n=>new Promise(resolve=>setTimeout(resolve,Math.max(n,0)));
    check(g.init()&&PP.COFFEE_GARDEN,'缺少 WebGL 或咖啡园');
    const env=PP.env.get();
    PP.env.get=()=>({...env,time:{...env.time,phase},fx:{}});
    Object.assign(PP.G.save.settings,{fpMouse:false,fpHands:true,fpKeysHide:true,fpDist:0,fpFull:true,fpQ:'fine',islePix:false});
    const canvas=document.createElement('canvas');canvas.width=PP.G.W;canvas.height=PP.G.H;
    const ctx=canvas.getContext('2d'),gl=g.canvas().getContext('webgl2');
    PP.setView('isle');I.sync();I.fpStart();
    await PP.HORIZON?.prepare(id).ready;I.travel(id);debug.rebuild();debug.nav();
    const f=I.fpState(),site=n=>C.byPk(id,7140+n),cur=n=>C.state(site(n)),E=()=>econ.E();
    const route=[],actions=[],stopped=[],scene=debug.cpu().p.length/9;
    const draw=async()=>{
      ctx.clearRect(0,0,canvas.width,canvas.height);
      f.last=performance.now();I.renderBack(ctx);I.renderFront(ctx);
      gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
      check(!f._herr&&!gl.getError()&&!gl.isContextLost(),'无效渲染帧 '+f._herr);
      await pause(0);
    };
    const snap=async name=>{
      if(!photos)return;
      const l=I.rect(),thumb=document.createElement('canvas');
      thumb.width=l.vw;thumb.height=l.vh;
      thumb.getContext('2d').drawImage(canvas,-l.vx0,-l.vy0);
      await window.gardenEvidence(name,thumb.toDataURL().split(',')[1]);
    };
    async function focus(n,name){
      f.aim=null;f.aimT=-Infinity;f.waitPick=null;g.cancelHover?.();
      for(let i=0;i<5&&!f.aim;i++)await draw();
      if(photos)await draw();
      const h=debug.hot(),target=site(n);
      await snap(name);
      const info={name,at:{...f.q},expected:target.pk,actual:h?.pk,aim:f.aim,range:h&&debug.fpRange(h),pitch:f.pitch};
      check(h?.site===target&&!info.range&&f.aim?.startsWith(target.nm),'准星与站点不符 '+JSON.stringify(info));
      return info;
    }
    async function go(n,name){
      debug.mapToggle();debug.mapRender(ctx,canvas.width,canvas.height);
      const map=debug.mapState(),target=site(n),link=map.links?.find(x=>x.p.site===target);
      if(!route.length)await snap('map');
      if(link)debug.mapClick(link.x+45,link.y+15);
      else debug.mapClick(map.r.X(target.u),map.r.Y(target.v));
      check(f.mapGoal?.site===target&&!debug.mapState(),name+' 地图未选中');
      let count=0,blocked=0;
      for(;count<2400&&(f.mapGoal||f.auto);count++){
        debug.tick(1/30);if(debug.blocked(f.q.u,f.q.v,f.q.z))blocked++;
      }
      check(count<2400&&!f.swim&&!blocked,name+' 导航卡住 '+JSON.stringify({count,blocked,q:f.q}));
      for(let i=0;i<20;i++)debug.tick(1/30);
      const report=await focus(n,name);
      route.push({...report,count,blocked});
    }
    const key=(code,down)=>window.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code,key:code.at(-1).toLowerCase(),cancelable:true}));
    const press=()=>{key('KeyE',true);key('KeyE',false);};
    function walk(code,d){
      const {u,v}=f.q,dist=()=>Math.hypot(f.q.u-u,f.q.v-v);
      key(code,true);
      try{
        for(let i=0;i<74&&dist()<d;i++)debug.tick(1/60);
      }finally{key(code,false);}
      debug.tick(1/60);
      check(!debug.blocked(f.q.u,f.q.v,f.q.z)&&dist()>=d,code+' 行走受阻 '+JSON.stringify(f.q));
      return +dist().toFixed(3);
    }
    async function cancelWork(n,verb){
      const balance=()=>[cur(n).stage,bag('coffeeDried'),bag('coffeeCherry'),bag('coffeeGreen'),bag('coffeeHusk')].join('/');
      const before=balance();
      press();const w=f.work;
      check(w?.verb===verb&&w.pk===site(n).pk,verb+' 中断用例未启动');
      await pause(w.t0+w.dur*.426-performance.now());await draw();
      press();check(f.work===w,verb+' 连按重启动作');
      const interruptAt=(performance.now()-w.t0)/w.dur;
      check(interruptAt<1,verb+' 动作已结束，不能用这帧测试中断 '+interruptAt);
      const dist=walk('KeyS',1.202);
      check(!f.work&&balance()===before,verb+' 走开后多结算 '+JSON.stringify({before,after:balance(),interruptAt,working:f.work?.verb}));
      // 画布仍是中断前的那一帧。PNG 编码与跨进程传输不能消耗中断窗口。
      await snap(verb+'-interrupted');
      await draw();await snap(verb+'-stopped');
      await go(n,verb+'-retry');
      check(balance()===before&&C.action(site(n)).verb===verb,verb+' 返回后原料状态变化');
      stopped.push({verb,dist,before,interruptAt});
    }
    async function work(n,verb,st){
      press();
      const w=f.work;
      check(w?.verb===verb&&w.pk===site(n).pk,verb+' 启动失败 '+f.aim);
      press();check(f.work===w,verb+' 连按改变工作目标');
      const samples=[];
      for(const p of photos?[.322,.505,.686]:[.51]){
        await pause(w.t0+w.dur*p-performance.now());
        const at=(performance.now()-w.t0)/w.dur;
        await draw();await snap(verb+Math.round(p*100));samples.push(+at.toFixed(3));
      }
      await pause(w.t0+w.dur-performance.now()+21);debug.tick(1/60);
      check(!f.work&&cur(n).stage===st,verb+' 未正确结算 '+JSON.stringify(cur(n)));
      const report=await focus(n,'after-'+verb);
      actions.push({verb,ms:w.dur,samples,pk:report.actual,stage:st});
    }
    async function tasting(){
      const {u,v}=D.landmark(id),stand=PP.COTTAGES.stance(id);
      // 从路线册的学习终点开始，复用实际寻路、转向和拾取。
      f.mapGoal={id,...stand,lv:1,learn:true};
      let steps=0;
      for(;steps<2400&&(f.mapGoal||f.auto);steps++){
        debug.tick(1/30);
        check(!debug.blocked(f.q.u,f.q.v,f.q.z),'学习路线受阻');
      }
      check(steps<2400&&Math.hypot(f.q.u-stand.u,f.q.v-stand.v)<.4&&!PP.COTTAGES.approach(id,f.q),
        '品鉴屋内学习点无法抵达 '+JSON.stringify({stand,at:f.q}));
      f.aim=null;f.aimT=-Infinity;f.waitPick=null;g.cancelHover?.();
      for(let j=0;j<5&&!f.aim;j++)await draw();
      await draw();await snap('tasting-approach');
      const study={steps,q:{...f.q},kind:debug.hot()?.k,aim:f.aim};
      check(study.kind==='lmk','学习路线未对准地标 '+JSON.stringify(study));
      debug.mapToggle();debug.mapRender(ctx,canvas.width,canvas.height);
      const map=debug.mapState(),link=map.links?.find(x=>x.p.t==='山间品鉴屋');
      if(link)debug.mapClick(link.x+45,link.y+15);
      else debug.mapClick(map.r.X(u),map.r.Y(v));
      check(!debug.mapState()&&(f.mapGoal||f.auto),'品鉴屋地图点击无效');
      let count=0,blocked=0;
      for(;count<2400&&(f.mapGoal||f.auto);count++){
        debug.tick(1/30);if(debug.blocked(f.q.u,f.q.v,f.q.z))blocked++;
      }
      if(Math.hypot(f.q.u-u,f.q.v-v-6)<.4){
        f.yaw=Math.atan2(v-f.q.v,u-f.q.u);walk('KeyW',5.81);
      }
      check(count<2400&&!blocked&&Math.hypot(f.q.u-u,f.q.v-v)<1.4,'品鉴屋寻路未完成 '+JSON.stringify({count,blocked,q:f.q}));
      for(let i=0;i<18;i++)debug.tick(1/30);
      const framings=[];
      for(const [name,y,h] of [['tasting-window',-.17,6.41],['tasting-left',-.17,2.809],['tasting-right',0,6.303],['tasting-wall',-2.37,5.958],['tasting-cups',-2.02,4.22],['tasting-room',-2.22,5.839]]){
        if(name==='tasting-room')walk('KeyS',1.342);
        const x=name==='tasting-left'||name==='tasting-window'?-3.02:name==='tasting-right'?2.932:0;
        const dx=u+x-f.q.u,dy=v+y-f.q.v;
        f.yaw=Math.atan2(dy,dx);
        // 当前角色的双眼位置会随转身略动，不能再假定固定 7.2 的旧镜头高度。
        for(let j=0;j<3;j++){
          f._cam=f._camT=null;
          const eye=debug.camera().eye,ex=u+x-eye[0],ey=v+y-eye[1];
          f.yaw=Math.atan2(ey,ex);f.pitch=Math.atan2(D.surfZ(id,u,v)+h-eye[2],Math.hypot(ex,ey)*2.45);
        }
        f._camT=null;f.aim=null;f.aimT=-Infinity;f.waitPick=null;g.cancelHover?.();
        for(let j=0;j<5&&!f.aim;j++)await draw();
        await draw();await snap(name);
        const hot=debug.hot();
        framings.push({name,q:{...f.q},kind:hot?.k,aim:f.aim});
        // 左侧挂架已改为通透的窗。保留向外看的原机位，另试窗下的护板。
        if(name!=='tasting-window')check(hot?.k==='lmk','品鉴屋地标拾取失败 '+JSON.stringify(framings.at(-1)));
      }
      press();
      for(let i=0;i<2400&&(f.mapGoal||f.auto);i++){
        debug.tick(1/30);check(!debug.blocked(f.q.u,f.q.v,f.q.z),'品鉴屋返回茶案受阻');
      }
      check(PP.CIV.has('coffee'),'品鉴屋按 E 没有学会拉花');
      return {study,count,blocked,framings,learned:true};
    }
    if(onlyRoom){await draw();return {scene,phase,tasting:await tasting()};}
    const bag=k=>E().bag[k]||0,before=bag('coffeeGreen'),peelings=bag('coffeeHusk');
    await draw();await snap('entrance');
    await go(0,'south-red');await work(0,'cpick',0);
    check(!cur(0).sapling&&bag('coffeeCherry')>0,'采摘后老树没有保留');
    await go(1,'west-red');await go(2,'east-empty');await work(2,'cplant',0);
    check(cur(2).planted&&cur(2).sapling,'补种未落苗');
    if(photos){
      walk('KeyA',2.707);await draw();await snap('aisle');
    }
    await go(3,'dry-empty');await work(3,'cdry',1);
    E().coffee.bed.start=Date.now()-26000;
    check(cur(3).canTurn,'无法翻晒');await focus(3,'turn-ready');await work(3,'cturn',2);
    E().coffee.bed.start=Date.now()-72000;
    await focus(3,'dried');await cancelWork(3,'ccollect');await work(3,'ccollect',0);
    check(bag('coffeeHusk')===peelings,'收干果时提前发出果壳');
    await go(4,'mill-full');await cancelWork(4,'chull');await work(4,'chull',0);
    check(bag('coffeeHusk')===peelings+1,'脱壳没有按批回收干果壳');
    check(bag('coffeeGreen')===before+1&&bag('coffeeDried')===0&&bag('coffeeCherry')===0,'原料守恒错误');
    for(const [stage,k,name] of [[1,.322,'flowers'],[2,.678,'unripe'],[3,1.004,'ripe']]){
      const tree=E().coffee.trees[2];tree.start=Date.now()-tree.duration*k;
      if(stage===1)await go(2,name);else await focus(2,name);
      check(cur(2).stage===stage,'重生阶段不符');
    }
    await go(0,'south-new');await cancelWork(0,'layHusk');
    const left=cur(0).left;
    await work(0,'layHusk',0);
    check(cur(0).cover==='coffeeHusk'&&bag('coffeeHusk')===peelings&&cur(0).left<=left*.834,'护根未缩短生长时间或材料多扣');
    const room=await tasting();
    save.write();check(await save.load(),'隔离存档重读失败');
    check(bag('coffeeGreen')===before+1&&cur(2).stage===3&&!E().coffee.bed&&cur(0).cover==='coffeeHusk','重读后进度错误');
    return {scene,phase,route,actions,stopped,room,green:bag('coffeeGreen'),readback:true};
  },{phase,photos:!!out,onlyRoom});
}
module.exports={runGarden};
if(require.main===module){
  const width=+process.argv[3]||964;
  runPlaytest(page=>runGarden(page,process.argv[2],process.argv[4],process.argv[5]==='room'),{
    nativeGPU:process.env.DESKTOPIA_GPU==='1',viewport:{width,height:Math.round(width*.616)+44},
    setup:page=>page.addInitScript(()=>{window.requestAnimationFrame=()=>0;})
  }).catch(err=>{console.error(err);process.exitCode=1;});
}
