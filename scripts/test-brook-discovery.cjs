// node scripts/test-brook-discovery.cjs [目录]
// 隔离档，在三条实景泳道设置观察起点，实测渲染、潜观、选饵、切球、收竿和往返。
// 固定天气和初始背包。鱼游近与咬钩按实际时间，不改鱼种、库存结果或咬钩时限。
'use strict';
const {runPlaytest}=require('./playtest-browser.cjs');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const dir=process.argv[2]&&path.resolve(process.argv[2]);
if(dir)fs.mkdirSync(dir,{recursive:true});
async function run(page){
  const shot=async name=>{if(dir)await page.screenshot({path:path.join(dir,name+'.png')});};
  const out={seen:[],landings:[],line:null};
  await page.evaluate(async()=>{
    const P=PP,I=P.isle,D=I.fpDebug,B=P.BROOK,A=P.ANGLING,S=P.G.save.settings,env=P.env.get(),g=P.g3;
    Object.assign(S,{quiet:false,fpKeysHide:true,fpFull:true,fpMouse:false,fpHands:true,fpFov:75,fpDist:0,fpQ:'fine',islePix:false,isleBg:true});
    P.G.save.flags.journalWelcome=1;
    const sky={...env,season:'summer',fx:{cloud:0,rain:0,wind:.17},time:{...env.time,light:1,hour:12.12,phase:'day'}};
    P.env.get=()=>sky;P.env.at=()=>sky;P.season=()=>sky.season;
    if(!g.init()||!P.JOURNEY.enter(true)||!await g.fullWorld())throw Error('无法展开');
    await P.HORIZON.prepare('brook').ready;
    I.travel('brook');D.rebuild();D.nav();const f=I.fpState();
    const E=()=>P.econ.E(),frame=document.getElementById('stage'),c=frame.getContext('2d');
    const gl=g.canvas().getContext('webgl2');
    for(const item of ['worm','dough','cricket','lure'])P.econ.give('bait_'+item,3);
    function render(){
      f.last=performance.now();f.mx=f.my=null;
      c.clearRect(0,0,frame.width,frame.height);I.renderBack(c);I.renderFront(c);
      if(f._herr||gl.isContextLost()||gl.getError())throw Error('实机渲染失败 '+f._herr);
    }
    function spawn(u,v,z,yaw,pitch){
      const h=z??D.surf(u,v,B.walkZ(u,v)+.99).z,wet=h<0;
      if(!Number.isFinite(h)||D.bodyHits(u,v,h+.105,wet?1.18:7.68))throw Error('起点被挡 '+[u,v,h]);
      Object.assign(f.q,{u,v,z:h,lv:1});
      Object.assign(f,{yaw,pitch,swim:wet,under:wet,air:false,vz:0,auto:null,mapGoal:null,crouch:false,
        glide:false,aimT:-Infinity,aim:null,waitPick:null,fade:0,camZ:null,eyeH:null,_cam:null,_camT:null});
      f.keys.clear();g.cancelHover?.();
    }
    const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
    async function until(test,limit=12000){
      const from=performance.now();
      while(performance.now()-from<limit){
        render();
        if(test())return performance.now()-from;
        await pause(32);
      }
      throw Error(JSON.stringify({reason:'状态未到达',q:f.q,swim:f.swim,under:f.under,fish:f.fish?.ph,alert:f._herr,records:E().creekPools}));
    }
    window.discovery={P,I,D,B,A,S,f,E,render,spawn,pause,until,sky};
  });
  for(let i=0;i<3;i++){
    const fish=await page.evaluate(async i=>{
      const {A,B,f,spawn,until,E}=discovery,a=A.feeding()[i];
      spawn(a.u,a.v+1.85,a.z-.81,-Math.PI/2,-.052);
      await until(()=>A.feeding()[i].seen);
      const p=B.feedingNear(f.q,performance.now()/1000).find(f=>f.reach?.id===a.id);
      if(!p||p.species!==a.target.id)throw Error('眼前鱼种与记录不符');
      return {id:a.id,fish:p.species,q:{...f.q},saved:E().creekPools[a.id].seen[p.species]};
    },i);
    out.seen.push(fish);await shot('spot-'+fish.id);
  }
  for(const i of [1,2,0]){
    const a=await page.evaluate(async i=>{
      const {A,B,D,E,spawn,render}=discovery,s=B.spots[i];
      spawn(s.u,s.v,null,s.yaw,s.pitch);
      render();render();
      const cast=D.castAt(null,null,true),a=A.drift(cast);
      if(!a||a.spot.id!==s.id||!a.seen)throw Error('浮漂落点不在当前觅食带 '+JSON.stringify({s,cast,actual:a?.id}));
      return {id:a.id,bait:a.bait,fish:a.target.name,cast};
    },i);
    await page.keyboard.press('KeyL');
    const title=await page.locator('.baitpick .tide-title b').textContent();
    assert(title.includes(a.fish),title);
    await page.locator('.baitpick').evaluate(async paper=>{
      await Promise.allSettled(paper.getAnimations().map(a=>a.finished));
      const r=paper.getBoundingClientRect(),header=paper.querySelector('.tide-title small').getBoundingClientRect();
      const note=paper.querySelector('.tide-note').getBoundingClientRect();
      if(header.top<r.top||note.bottom>r.bottom+1||paper.scrollHeight>paper.clientHeight+1)
        throw Error('饵单展开后有文字越界');
    });
    await shot('survey-'+a.id);
    out.landings.push({id:a.id,title,bait:a.bait,cast:a.cast});
    if(i){await page.keyboard.press('Escape');continue;}
    const b=await page.locator('.baitpick [data-b="'+a.bait+'"]').boundingBox();
    await page.mouse.click(b.x+b.width*.5,b.y+b.height*.5);
  }
  const poise=await page.evaluate(async()=>{
    const {P,f,E,until,S,render}=discovery,line=f.fish;
    if(!line)throw Error('没有抛出鱼竿');
    const bait='bait_'+line.bait,before=E().bag[bait];
    P.JOURNEY.planet();
    await until(()=>S.planetView&&!P.WORLD_WINDOW.transition());
    const waited=await until(()=>line.ph==='bite',35000);
    const start=performance.now();
    await until(()=>performance.now()-start>line.win+320);
    if(f.fish!==line||line.holdAt==null||E().bag[bait]!==before)throw Error('切换丢饵');
    return {waited,held:performance.now()-start,before,bait,fish:line.sp.id,win:line.win};
  });
  await shot('crystal-bite');
  const left=await page.evaluate(async()=>{
    const {P,f,until,S}=discovery;
    P.JOURNEY.expand();
    await until(()=>!S.planetView&&!P.WORLD_WINDOW.transition());
    return f.fish.biteEnd-performance.now();
  });
  await page.keyboard.press('KeyE');
  const back=await page.evaluate(async b=>{
    const {I,A,D,f,E,render,pause}=discovery;
    render();
    if(f.fish||!E().creekPools.pier.landed||!E().dex?.[b.fish]?.n)throw Error('收竿未结算 '+JSON.stringify(E().creekPools));
    const after=E().bag[b.bait],receipt=f.catchShow?.name;
    await pause(385);render();
    return {after,receipt,alarm:A.feeding()[0].alarm};
  },poise);
  assert(left>poise.win*.75&&poise.before-back.after===1&&back.alarm>.93);
  out.line={...poise,...back,left};await shot('receipt');
  out.reentry=await page.evaluate(async()=>{
    const {I,D,A,E,sky}=discovery;
    I.travel(null);D.rebuild();
    if(I.dest())throw Error('未能回家');
    I.travel('brook');D.rebuild();
    const saved=E().creekPools,sites=A.feeding();
    if(!sites.every(s=>s.seen)||!sites[0].alarm||sites[1].alarm||sites[2].alarm)throw Error('往返丢失鱼讯');
    const same=sites.map(a=>a.target.id);
    sky.time={...sky.time,phase:'night',hour:22.12,light:.07};
    const later=A.feeding().map(a=>({fish:a.target.id,seen:a.seen}));
    return {saved,same,later};
  });
  assert(out.reentry.later.some((a,i)=>out.reentry.same[i]!==a.fish&&!a.seen));
  if(dir)fs.writeFileSync(path.join(dir,'result.json'),JSON.stringify(out,null,2));
  return out;
}
runPlaytest(run,{nativeGPU:process.env.DESKTOPIA_GPU==='1',viewport:{width:1080,height:703},async setup(page){
  page.setDefaultTimeout(115000);
  await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;let seed=1971;
    Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);});
}}).catch(e=>{console.error(e);process.exitCode=1;});
