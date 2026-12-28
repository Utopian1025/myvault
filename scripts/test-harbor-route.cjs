// 城市导航、回声记忆、真实游泳碰撞和跨重开卸货。通过新页面读回这个测试档。
// node scripts/test-harbor-route.cjs
'use strict';
const assert=require('node:assert/strict');
const {runPlaytest}=require('./playtest-browser.cjs');
async function walk(page){
  const first=await page.evaluate(async ()=>{
    window.requestAnimationFrame=()=>0;PP.g3.draw=()=>null;
    const P=window.PP,I=P.isle,M=P.METRO,S=P.G.save.settings,D=I.fpDebug,H=P.HARBOR3D;
    Object.assign(S,{fpSpeed:1,fpFull:true,fpMouse:false,fpDist:0,dest:'metro',sound:false,quiet:false});
    let clock=Math.floor(Date.now()/M.STEP)*M.STEP+116000;
    Date.now=()=>clock;
    P.setView('isle');I.sync();I.fpStart();
    const m=M.tick(),f=I.fpState(),steps=[];
    const check=(x,label,info)=>{if(!x)throw Error(label+' '+JSON.stringify(info||{}));};
    check(m&&I.dest()==='metro','没有进入城市',I.dest());
    D.nav();
    function move(dt){
      clock+=Math.round(dt*1000);
      D.tick(dt);
      check(!D.bodyHits(f.q.u,f.q.v,f.q.z+.06,f.swim?1.23:7.69),'身体碰撞',f.q);
    }
    function go(pk,hz=60){
      f.keys.clear();D.walkAddress(P.METRO3D.find(pk));
      let n=0;
      while((f.auto||f.mapGoal)&&n++<4800)move(1/hz);
      for(let i=0;i<hz*.3;i++)move(1/hz);
      const h=D.hotFromId(pk);
      check(n<4800&&!f.swim&&!D.fpRange(h),'导航停在操作范围外',{pk,h,n,q:f.q,why:D.fpRange(h)});
      steps.push({pk,n,hz,light:P.HARBOR.light()?.tone});
    }
    go(7421);check(M.setChime([1,3,4,0]),'旋律保存失败');
    for(const hz of [30,60,144,23]){
      go(7420,hz);
      check(!P.HARBOR.light(),'离开贝雕后仍有灯光');
      const old=S.quiet;
      S.quiet=hz===144;
      go(7421,hz);
      const first=P.HARBOR.light();
      check(first&&first.tone===1,'再次靠近没有响应',{steps,quiet:S.quiet,menu:P.hud.isOpen(),html:[...document.querySelectorAll('.seedpick,.orb-pop,.menu,.panel')].map(el=>el.className)});
      for(let i=0;i<hz;i++)move(1/hz);
      check(P.HARBOR.light()===first,'停在原地重复触发');
      S.quiet=old;
    }
    go(7420);
    const v=M.manifest(),item=v.items.find(i=>i.n>=2)||v.items[0];
    const result=M.launch(v,item.id),b=M.activeBoat(m);
    check(result.ok&&b,'没有发船',result);
    check(!M.launch(v,item.id).ok,'重复扣货');
    // 把临时档角色放在内航道上，之后靠真实潜水、前进和上浮按键离开。
    Object.assign(f.q,{u:44.43,v:22.43,z:-.44,lv:1});
    Object.assign(f,{swim:true,air:false,under:false,vz:0,auto:null,pose:null,safe:{u:41.15,v:21.65,z:1.25,lv:1},lastP:null,stuckT:0});
    f.keys.clear();f.yaw=0;
    let holds=0;
    for(let i=0;i<480;i++){
      move(1/60);
      if(H.waiting())holds++;
    }
    check(holds>=60&&m.stock[item.id]===item.amount&&b.until-result.until>1000,'没有等游泳者',{holds,q:f.q,p:H.pose(),ship:b});
    const savedDelay=b.until-result.until;
    f.keys.add('sink');
    // 先检查短按时仍需避让，再按到足以让船底通过的水深。
    for(let i=0;i<17;i++)move(1/60);
    check(f.q.z<-.96&&f.q.z>-1.32&&H.waiting(),'短按下潜过快或货艇提前启动',f.q);
    for(let i=17;i<39;i++)move(1/60);
    f.keys.clear();
    const depth=f.q.z;check(depth< -2.6&&depth>-3.12&&!H.waiting(),'未潜至船底',{depth,q:f.q,p:H.pose()});
    for(let i=0;i<177;i++)move(1/60);
    const passed=H.pose().v;
    check(passed<f.q.v,'艇未通过泳者上方',{passed,depth});
    f.keys.add('f');for(let i=0;i<12;i++)move(1/60);
    f.keys.clear();f.keys.add('up');
    for(let i=0;i<48;i++)move(1/60);
    f.keys.clear();
    check(f.q.z>-.55&&f.swim,'无法浮回水面',f.q);
    P.save.write();
    check(!!localStorage.getItem('pixelpets.save.v1'),'临时档没写入');
    return {steps,id:b.id,n:b.n,stock:item.amount,due:b.until,savedDelay,holds,depth,passed,surface:f.q.z,sound:S.sound};
  });
  const stage=await page.evaluate(()=>localStorage.getItem('pixelpets.save.v1'));
  const second=await page.context().browser().newPage();
  try{
    await second.addInitScript(({stage,due})=>{
      Date.now=()=>due+100;
      localStorage.setItem('pixelpets.save.v1',stage);
    },{stage,due:first.due});
    await second.goto(page.url());await second.waitForFunction(()=>window.PP?.started,null,{polling:70});
    const restored=await second.evaluate(id=>{
      window.requestAnimationFrame=()=>0;PP.g3.draw=()=>null;
      const I=PP.isle,M=PP.METRO;
      const before=PP.econ.E().metro;
      PP.G.save.settings.dest='metro';
      const m=M.tick(),n=m.stock[id];for(let j=0;j<280;j++)M.tick();
      return {id,mode:I.dest(),n,stock:m.stock[id],tone:m.chime,landed:m.lastBoat,remaining:m.road.filter(b=>b.sail).length,same:before===m};
    },first.id);
    assert.equal(restored.n,first.stock+first.n);assert.equal(restored.n,restored.stock);
    assert.equal(restored.landed.at,first.due);assert.equal(restored.remaining,0);
    assert.deepEqual(restored.tone,[1,3,4,0]);assert(restored.same);
    return {first,restored};
  }finally{await second.close();}
}
runPlaytest(walk).catch(e=>{console.error(e);process.exitCode=1;});
