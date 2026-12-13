// DESKTOPIA_GPU=1 node scripts/test-bank-live.cjs [证据目录] [sea,beach,...] [summer|winter] [land|water]
// land 上岸再打开地图，water 在水中选回程门后跟游。每个场景仅在起点放置一次角色。
'use strict';
const {runPlaytest}=require('./playtest-browser.cjs');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const starts={
  jungle:[8.375,27.125,-1.6],desert:[13.875,17.375,-2.45],lake:[21.88,19.94,-5.29],
  beach:[25.48,3.28,-2.439],sea:[9.473,7.17,-5.381],metro:[45.875,25.625,-4.4],
  brook:[24.375,22.125,-11.9]
};
const [dir='../Desktopia-evidence/R044-bankLive',names=Object.keys(starts).join(','),season='summer',via='land']=process.argv.slice(2);
const ids=names.split(','),out=path.resolve(dir);
assert(ids.every(id=>Object.hasOwn(starts,id))&&new Set(ids).size===ids.length);
assert(['summer','winter'].includes(season)&&['land','water'].includes(via));
const viewport={width:1280,height:720},hardware=process.env.DESKTOPIA_GPU==='1';
const save=(name,data)=>fs.writeFileSync(path.join(out,name+'.json'),JSON.stringify(data,null,2));

// 浏览器侧的只读观察器。按游戏自己的帧标识采样，不替换时钟、事件处理或渲染循环。
function observe({id,start}){
  const I=PP.isle,D=I.fpDebug,f=I.fpState(),door=D.portalFrame(id);
  const gl=PP.g3.canvas().getContext('webgl2');
  const p=()=>[f.q.u,f.q.v,f.q.z];
  const dist=(a,b)=>Math.hypot(...a.map((n,i)=>n-b[i]));
  const rows=[],events=[],t0=performance.now();
  let previousLinks=null;
  let pending,phase='start',problem,last=f.last,land=null,walked=false;
  function status(){
    const q=f.q,local=D.portalLocal(q,door),yaw=Math.atan2(door.v-q.v,door.u-q.u)-f.yaw;
    const b=f.bank,a=f.auto||f.mapGoal;
    const blocked=f.swim?D.bodyHits(...p()):D.blocked(...p());
    const resting=!f.swim&&!f.under&&!f.air&&!blocked&&Math.abs(D.surf(q.u,q.v,q.z+.14).z-q.z)<.01;
    return {q:p(),swim:!!f.swim,under:!!f.under,air:!!f.air,pilot:f.keys.has('pilot'),guide:!!b,
      path:b?.path?.length||0,retries:b?.retries||0,goal:!!b?.goal?.address?.gate,
      map:!!D.mapState(),auto:!!a,gate:!!a?.address?.gate,blocked,resting,
      gateDistance:Math.hypot(local.depth+2.62,local.side),yawError:Math.abs(Math.atan2(Math.sin(yaw),Math.cos(yaw)))};
  }
  function sample(){
    pending=requestAnimationFrame(sample);
    if(problem||f.last===last)return;
    try{
      const r=status(),prev=rows.at(-1);
      rows.push({...r,phase,ms:Math.round(performance.now()-t0),delta:+(f.last-last).toFixed(2)});
      last=f.last;
      if(I.fpState()!==f||I.dest()!==id)throw Error('角色或目的地发生变化');
      if(gl.isContextLost()||f._herr)throw Error('渲染异常 '+(f._herr?.message||'WebGL'));
      if(!r.q.every(Number.isFinite)||r.blocked||(r.swim&&!D.waterAt(...r.q)))throw Error('穿入实体、脱离水面或坐标异常');
      if(r.swim&&land)throw Error('离岸后再次入水');
      if(r.auto&&r.gate)walked=true;
      if(prev?.swim&&!r.swim){
        if(!r.resting||r.guide||r.pilot)throw Error('上岸时未站稳或跟游未清除');
        land=r;
      }
    }catch(e){problem=e.message;}
  }
  function ready(kind,n){
    if(problem)return true;
    const r=status(),b=f.bank,m=D.mapState();
    if(kind==='start')return rows.length>=3;
    if(kind==='route')return r.path>0;
    if(kind==='moving')return r.pilot&&b?.path&&b.here&&dist(b.here,b.path[0])>.016;
    if(kind==='paused')return rows.length>=n+4;
    // 点击时页码立即改变，链接和它们的可点矩形要等实际绘制后才属于新页。
    if(kind==='map')return m?.r&&m.stops&&m.links?.length&&(n==null||m.page===n&&m.links!==previousLinks);
    if(kind==='selected')return !m&&(r.goal||r.gate||walked);
    if(kind==='land')return !!land;
    if(kind==='end')return walked&&!r.auto&&r.resting&&r.gateDistance<.005&&r.yawError<.001;
    throw Error('未知阶段 '+kind);
  }
  function mark(name){
    const item={name,frame:rows.length,...status()};
    if(name==='route')item.route=f.bank?.path;
    if(name==='paused')item.pausedFrames=rows.slice(events.at(-1).frame);
    events.push(item);phase=name;
    return {problem,...item};
  }
  function gateLink(){
    const m=D.mapState(),b=m.links.find(l=>l.p.kind==='gate');
    if(b)return {x:b.x+b.w/2,y:b.y+b.h/2,gate:true,name:b.p.t};
    previousLinks=m.links;
    const c=m.controls.find(v=>v[4]==='next');
    if(c&&m.page+1<m.pages)return {x:c[0]+c[2]/2,y:c[1]+c[3]/2,next:m.page+1};
    throw Error('实际地图目录中未找到回程传送门');
  }
  const [u,v,z]=start,w=D.waterAt(u,v);
  if(!w||D.bodyHits(...start)||I.dest()!==id||!D.warmSt().vox)throw Error('出发点不可用 '+id);
  Object.assign(f.q,{u,v,z,lv:1});
  Object.assign(f,{swim:true,under:z+.75<w.z,air:false,vz:0,yaw:Math.atan2(door.v-v,door.u-u),pitch:-.08});
  pending=requestAnimationFrame(sample);
  return {ready,mark,gateLink,finish(){
    cancelAnimationFrame(pending);
    return {id,start,events,rows,land,walked,problem,glError:gl.getError(),end:status()};
  }};
}

async function test(page){
  fs.mkdirSync(out,{recursive:true});
  page.setDefaultTimeout(60000);
  const driver=await page.evaluate(({season,hardware})=>{
    const P=window.PP,I=P.isle;
    if(!P.g3.init())throw Error('WebGL 2 启动失败');
    const gl=P.g3.canvas().getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info');
    const renderer=gl.getParameter(ext?.UNMASKED_RENDERER_WEBGL||gl.RENDERER);
    if(hardware&&/swiftshader|warp|basic render|software|llvmpipe/i.test(renderer))throw Error(renderer);
    Object.assign(P.G.save.settings,{seasonFix:season,weather:'clear',fpFull:true,fpSpeed:1,fpDist:0,
      fpMouse:false,fpMap:true,fpHands:true,fpKeysHide:false,fpQ:'fine',fpAdaptive:false,islePix:false});
    P.setView('isle');I.sync();I.fpStart();
    return renderer;
  },{season,hardware});
  const report=[];
  for(const id of ids){
    const prefix=id+'-'+season+'-'+via;
    let watch,failed,log,stage='travel';
    const clicks=[];
    const wait=async(kind,n)=>{
      stage=kind;
      const result=await page.waitForFunction(({w,kind,n})=>w.ready(kind,n),{w:watch,kind,n});
      await result.dispose();
    };
    const mark=async name=>{
      const r=await watch.evaluate((w,k)=>w.mark(k),name);
      if(r.problem)throw Error([id,name,r.problem,r.q].join(' '));
      return r;
    };
    const photo=async name=>{
      const bytes=await page.screenshot({path:path.join(out,prefix+'-'+name+'.jpg'),quality:93});
      assert(bytes.length>7000,'截图为空 '+name);
    };
    const follow=async target=>{
      await page.keyboard.down('i');
      try{await wait(target);}finally{await page.keyboard.up('i');}
    };
    const mapGate=async()=>{
      await page.keyboard.press('m');await wait('map');
      for(let i=0;i<16;i++){
        const link=await watch.evaluate(w=>w.gateLink());
        if(link.gate)await photo('map');
        clicks.push(link);
        await page.mouse.click(link.x,link.y);
        if(link.gate){
          await page.mouse.move(viewport.width/2,viewport.height/2);
          await wait('selected');
          const r=await mark('selected');
          assert(!r.map&&!r.pilot&&(via==='water'?r.goal&&r.swim:r.gate&&!r.swim),'回程门选中状态无效');
          return;
        }
        await wait('map',link.next);
      }
      throw Error('无法翻到回程门');
    };
    try{
      await page.mouse.move(viewport.width/2,viewport.height/2);
      await page.evaluate(id=>PP.isle.travel(id),id);
      await page.waitForFunction(id=>PP.isle.dest()===id&&PP.isle.fpDebug.warmSt().vox,id);
      watch=await page.evaluateHandle(observe,{id,start:starts[id]});
      await wait('start');const start=await mark('start');
      assert(start.swim&&!start.guide&&!start.pilot,'开局泳姿异常');
      await page.keyboard.press('u');
      await wait('route');const route=await mark('route');
      assert(route.swim&&!route.pilot&&Math.hypot(route.q[0]-start.q[0],route.q[1]-start.q[1])<1e-6,'U 导致移动');
      await photo('route');
      await follow('moving');
      const release=await mark('release');
      assert(release.swim&&!release.pilot,'松开 I 没有交还操控');
      await wait('paused',release.frame);
      const paused=await mark('paused');
      assert(paused.pausedFrames.length>=4&&paused.pausedFrames.every(a=>a.swim&&!a.pilot&&
        Math.hypot(a.q[0]-release.q[0],a.q[1]-release.q[1])<1e-6),'松开后仍在跟游');
      await photo('paused');
      if(via==='water')await mapGate();
      await follow('land');
      const shore=await mark('land');
      assert(!shore.swim&&!shore.guide&&!shore.pilot&&(via==='water'||shore.resting),'上岸异常');
      await photo('land');
      if(via==='land')await mapGate();
      await wait('end');const end=await mark('end');
      assert(end.resting&&!end.auto&&end.gateDistance<.005&&end.yawError<.001,'未面向门心站稳');
      await photo('gate');
    }catch(e){
      failed=e;
      await photo('failed').catch(()=>{});
    }finally{
      if(watch){
        try{log=await watch.evaluate(w=>w.finish());}
        catch(e){failed||=e;log={observerError:e.message};}
        await watch.dispose().catch(()=>{});
      }
      save(prefix,{id,driver,season,via,stage,clicks,failed:failed?.message,...log});
    }
    if(failed)throw Error(prefix+' '+stage+' '+failed.message+' '+JSON.stringify(log?.end),{cause:failed});
    assert(!log.problem&&!log.glError&&log.walked&&log.land?.resting,'碰撞、落地或绘制异常 '+prefix);
    const summary={id,frames:log.rows.length,land:log.land.q,door:log.end.q,paused:true};
    report.push(summary);
    console.warn('PLAYTEST '+prefix+' '+JSON.stringify(summary));
  }
  return {driver,season,via,report};
}
runPlaytest(test,{viewport}).catch(err=>{console.error(err);process.exitCode=1;});
