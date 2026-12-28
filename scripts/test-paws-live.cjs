// node scripts/test-paws-live.cjs [截图目录] [可选目标，逗号分隔]
// 地图选站、步行、准星拾取、劳动、结果入包均用游戏原逻辑。仅通过临时档布置作物。
// 飞行和钓鱼测试将镜头移至浮岛上空与池边，再由游戏处理开伞、抛竿与回收。
'use strict';
const path=require('node:path'),fs=require('node:fs');
const {runPlaytest}=require('./playtest-browser.cjs');
const out=path.resolve(process.argv[2]||'../Desktopia-evidence/B7pawsLive');
const chosen=process.argv[3]?.split(',');
const opts={nativeGPU:process.env.DESKTOPIA_GPU==='1',viewport:{width:1024,height:662},
  async setup(page){
    page.setDefaultTimeout(120000);
    await page.addInitScript(()=>{
      window.requestAnimationFrame=()=>0;
      let s=42017;Math.random=()=>((s=Math.imul(s,1664525)+1013904223>>>0)/4294967296);
    });
  }
};
async function play(page){
  fs.mkdirSync(out,{recursive:true});
  await page.evaluate(require('./observe-traveler.cjs'));
  const setup=await page.evaluate(async()=>{
    const I=PP.isle,D=I.fpDebug,g=PP.g3;
    if(!g.init())throw Error('WebGL 2 未初始化');
    const gl=g.canvas().getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info');
    const env=PP.env.get();PP.env.get=()=>({...env,time:{...env.time,phase:'day'},fx:{}});
    PP.season=()=>'summer';
    Object.assign(PP.G.save.settings,{fpKeysHide:true,fpFull:true,pet3d:true,worldHigh:false,fpMouse:false,isleBg:true,fpQ:'fine',islePix:false,fpDist:0});
    const e=PP.econ.E();e.farm=Array(6).fill(null);e.farm[1]={crop:'corn',t0:Date.now()-8e8,water:2};
    PP.econ.give('s_carrot',1);
    PP.CIV.learn('compost');PP.CIV.st().soil[2]=.53;PP.ECO.st().pop.worm=.9;
    await PP.HORIZON?.prepare(null).ready;
    if(!PP.JOURNEY.enter(true))throw Error('无法进入世界');
    const canvas=document.createElement('canvas');canvas.width=PP.G.W;canvas.height=PP.G.H;
    const ctx=canvas.getContext('2d');
    const check=(ok,reason)=>{if(!ok)throw Error(reason);};
    const times=[],probe=window.travelerProbe;
    const paint=()=>{
      const f=I.fpState(),before=probe.frames;
      f.last=performance.now();
      ctx.clearRect(0,0,canvas.width,canvas.height);I.renderBack(ctx);I.renderFront(ctx);
      check(!f._herr,f._herr);check(!gl.isContextLost()&&!gl.getError(),'WebGL 错误');
      check(probe.frames>before&&probe.last.id===f.p.d.id,'实际主角未提交');
      if(probe.last!==times.at(-1))times.push(probe.last);
      return probe.last;
    };
    const copy=()=>{
      const r=I.rect(),c=document.createElement('canvas');
      c.width=r.vw;c.height=r.vh;c.getContext('2d').drawImage(canvas,-r.vx0,-r.vy0);
      return c.toDataURL().split(',')[1];
    };
    const pause=ms=>new Promise(r=>setTimeout(r,ms));
    async function go(id){
      if(id!==I.dest()){
        await PP.HORIZON?.prepare(id).ready;
        I.travel(id);D.rebuild();D.nav();
      }
      const f=I.fpState();f.fade=0;f.aim=null;f.aimT=-Infinity;f.waitPick=null;
      g.cancelHover?.();paint();return f;
    }
    async function step(id,kind,i,verb){
      const f=await go(id),site=PP.COUNTRY.sites(id).find(s=>s.kind===kind&&(i==null||s.i===i));
      check(site,'地点不存在 '+id+' '+kind);
      D.mapToggle();D.mapRender(ctx,canvas.width,canvas.height);
      const map=D.mapState(),link=map.links?.find(l=>l.p.site===site);
      if(link)D.mapClick(link.x+45,link.y+15);
      else D.mapClick(map.r.X(site.u),map.r.Y(site.v));
      let ticks=0;
      while(ticks<2400&&(f.mapGoal||f.auto)){D.tick(1/30);ticks++;}
      for(let j=0;j<10;j++)D.tick(1/30);
      f.aim=null;f.aimT=-Infinity;f.waitPick=null;g.cancelHover?.();
      let h;
      for(let j=0;j<4;j++){
        paint();gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));await pause(0);h=D.hot();
        if(h?.site===site&&!D.fpRange(h))break;
      }
      check(h?.site===site&&!D.fpRange(h),id+'/'+site.nm+' 准星错位 '+h?.pk+' 目标 '+site.pk);
      if(verb==='milk'){
        const state=PP.COUNTRY.state(site);
        if(state.left>0)await pause(state.left+120);
      }
      const job=PP.COUNTRY.action(site,verb);
      const soil=PP.CIV.soil(2),wet=e.farm[0]?.water,water=PP.CIV.st().water;
      if(verb==='nest'&&job.verb==='wait')return {id,verb,skipped:job.text};
      check(job.verb===verb,site.nm+' 动作不符 '+job.verb+' 需要 '+verb);
      const before={...e.bag};
      D.use();
      if(verb==='sow'){
        const choice=document.querySelector('.seedpick button[data-k="s_carrot"]');
        check(choice&&!choice.disabled,'未弹出种子选择');choice.click();
      }
      if(kind==='compost'){
        const choice=document.querySelector('.soilpick button[data-soil="'+verb+'"]');
        check(choice&&!choice.disabled,'未弹出堆肥选择');choice.click();
      }
      const task=f.work;
      check(task?.verb===verb,site.nm+' 没有启动劳动');
      const frames=[];
      const target=verb==='sow' ? .677:verb==='water' ? .471:verb==='pump' ? .45:verb==='worm' ? .466:verb==='grind' ? .693:.526;
      let best=Infinity,png=null,selected;
      while(performance.now()-task.t0<task.dur+120){
        const sample=paint();
        if(!f.work)break;
        if(sample.kind!==task.tool)throw Error(verb+' 工具不一致 '+sample.kind+' 应为 '+task.tool);
        frames.push(sample);
        const delta=Math.abs(sample.phase-target);
        if(delta<best){best=delta;png=copy();selected=sample;}
        await pause(22);
      }
      if(f.work)D.tick(1/30);
      check(!f.work&&frames.length&&png,site.nm+' 未自然完成');
      const changed=Object.keys({...before,...e.bag}).filter(k=>before[k]!==e.bag[k]).map(k=>[k,(e.bag[k]||0)-(before[k]||0)]);
      if(verb==='sow')check(e.farm[i]?.crop==='carrot','未种下胡萝卜');
      else if(verb==='water')check(e.farm[i]?.water>0,'浇水未记录');
      else if(verb==='pump')check(e.farm[0].water>wet&&PP.CIV.st().water<water,'泵水未记录');
      else if(verb==='compost')check(PP.CIV.soil(2)>soil,'地力未恢复');
      else if(verb==='feed')check(PP.COUNTRY.state(site).fed,'未记录添草');
      else check(changed.some(([,n])=>n>0),verb+' 没有产出');
      return {id,verb,ticks,count:frames.length,selected,changed,png};
    }
    async function flight(){
      const f=await go(null);
      Object.assign(f.q,{u:24.6,v:50.42,z:28,lv:1});
      Object.assign(f,{yaw:-1.594,pitch:-.29,air:true,swim:false,vz:0,_cam:null,_camT:null,camZ:null,eyeH:null});
      D.glide();check(f.glide,'未展开伞');
      const start=performance.now();
      while(performance.now()-start<620){paint();await pause(20);}
      // GPU 截图回读会阻塞数秒，在它之后单独画一帧作为开伞终点。
      const png=copy(),open=paint();
      D.glide();check(!f.glide,'未能收伞');
      const closing=paint();await pause(325);const closed=paint();
      check(open.v>closed.v&&closing.v>closed.v,'收伞帧没有过渡 '+JSON.stringify({open,closing,closed,z:f.q.z}));
      return {id:'home',verb:'glide',png,open,closing,closed};
    }
    async function fishing(){
      const f=await go(null);
      Object.assign(f.q,{u:24,v:9.8,z:0,lv:1});
      Object.assign(f,{yaw:-1.54,pitch:-.44,air:false,swim:false,glide:false,vz:0,_cam:null,_camT:null,camZ:null,eyeH:null});
      paint();D.fish();document.querySelector('.baitpick button[data-b=""]')?.click();
      check(f.fish,'未抛竿');
      const values=[],casting=[];
      for(let i=0;i<68&&values.length<32;i++){
        D.fishTick(performance.now());
        const frame=paint();
        check(frame.kind==='rod'&&frame.tip?.every(Number.isFinite),'没有真实 3D 竿尖 '+JSON.stringify(frame));
        if(f.fish?.ph==='fly'){
          check(!frame.bob,'抛竿时浮标提前漂在水面');
          casting.push(frame.tip);await pause(21);continue;
        }
        check(frame.bob?.every(Number.isFinite),'浮标落水后丢失');
        values.push(frame.tip);await pause(21);
      }
      check(values.length===32,'没有完成浮标落水');
      const png=copy();paint();D.fish();check(!f.fish,'未能收竿');
      const closing=paint();
      check(!closing.tip&&!closing.bob,'收竿时仍残留鱼线锚点');
      for(let j=0;j<13;j++){paint();await pause(35);}
      const closed=paint();
      check(!closed.tip&&closing.v>closed.v,'收竿帧没有过渡 '+JSON.stringify({closing,closed}));
      return {id:'home',verb:'rod',png,count:values.length,tip:values,casting,closing,closed};
    }
    function toggle(){
      const S=PP.G.save.settings,f=I.fpState(),start=f.p;
      const switchTo=distance=>{
        S.fpDist=distance;S.worldHigh=false;f.camD=distance;f.boom=0;f._cam=null;f._camT=null;
        const v=paint();
        check(f.p===start&&v.eyes===(distance===0),'切换视角未显示原角色');
        return v;
      };
      const a=switchTo(0),b=switchTo(7),c=switchTo(0);
      check(b.v>a.v&&a.v===c.v,'换视角未仅剔除头部');
      return {verb:'toggle',frames:[a,b,c]};
    }
    window.pawTest={step,flight,fishing,toggle,times};
    return {driver:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)};
  });
  const tasks=[
    ['garden','plot',0,'sow'],['garden','plot',0,'water'],['garden','plot',1,'pick'],
    ['garden','pump',null,'pump'],['garden','compost',null,'compost'],['garden','compost',null,'worm'],
    ['farm','wheat',null,'wheat'],['farm','mill',null,'grind'],
    ['orchard','fruit',0,'fruit'],['orchard','hive',null,'hive'],
    ['pasture','trough',null,'feed'],['pasture','nest',null,'nest'],['pasture','fleece',null,'fleece'],
    ['pasture','trough',null,'milk'],[null,null,null,'glide'],[null,null,null,'rod'],[null,null,null,'toggle']
  ];
  const steps=[];console.log(setup);
  for(const task of tasks){
    const key=task[3];if(chosen&&!chosen.includes(key))continue;
    const item=await page.evaluate(async t=>{
      const kit=window.pawTest;
      if(t[3]==='glide')return kit.flight();
      if(t[3]==='rod')return kit.fishing();
      if(t[3]==='toggle')return kit.toggle();
      return kit.step(...t);
    },task);
    if(item.png){fs.writeFileSync(path.join(out,key+'.png'),Buffer.from(item.png,'base64'));delete item.png;}
    console.log(item);steps.push(item);
  }
  const times=await page.evaluate(()=>window.pawTest.times);
  const values=times.map(q=>q.ms).sort((a,b)=>a-b);
  const cpu={frames:values.length,median:values[Math.floor(values.length*.5)],p95:values[Math.floor(values.length*.95)],max:values.at(-1)};
  fs.writeFileSync(path.join(out,'live.json'),JSON.stringify({setup,steps,cpu,times},null,2));
  return {...setup,steps:steps.map(s=>s.verb),cpu};
}
runPlaytest(play,opts).catch(e=>{console.error(e);process.exitCode=1;});
