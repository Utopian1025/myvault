// node scripts/test-tide-live.cjs <目录> [home] [brook] [882x618] [balanced] [--pics] [--eyes] [--sound | --mute] [--cpu] [--glass]
// 不冻结 RAF，不改动画时间。不为逐帧读像素强制 GPU 同步。用桌面主循环实走至车站，候车、随车、下车。
// 若指定 --pics，截图及定位耗时也保留，避免误作性能基准。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {runPlaytest}=require('./playtest-browser.cjs');
const [out,from='home',to='brook',size='882x618',quality='balanced']=process.argv.slice(2);
const [width,height]=size.split('x').map(Number);
const has=k=>process.argv.includes('--'+k);
const report={from,to,size,quality,captures:[],frames:[],milestones:[]};
fs.mkdirSync(out,{recursive:true});
function save(){fs.writeFileSync(path.join(out,'scene.json'),JSON.stringify(report,null,2));}
function overview(samples,prop){
  const ns=samples.map(v=>v[prop]).filter(Number.isFinite).sort((a,b)=>a-b);
  const at=q=>+(ns[Math.floor((ns.length-1)*q)]||0).toFixed(2);
  const avg=ns.reduce((a,b)=>a+b,0)/(ns.length||1);
  return {n:ns.length,p50:at(.5),p90:at(.9),p95:at(.95),p99:at(.99),max:at(1),mean:+avg.toFixed(2)};
}
async function run(page){
  page.on('pageerror',e=>console.log('browser error',e.message));
  page.on('console',m=>{if(m.type()==='warning'&&/exception|cannot|failed|webgl|timeout|Worker/i.test(m.text()))console.error(m.text().slice(0,274));});
  const profile=has('cpu')&&await page.context().newCDPSession(page);
  if(profile){await profile.send('Profiler.enable');await profile.send('Profiler.start');}
  if(has('sound')){
    // 仅将游戏已有总线旁接测量节点。输出仍经过原有的静音、衰减和音量控制。
    await page.evaluate(()=>{
      const original=AudioNode.prototype.connect,meters=[];
      AudioNode.prototype.connect=function(node,...args){
        if(node===this.context.destination){
          const m=this.context.createAnalyser();
          m.fftSize=4096;original.call(this,m);meters.push(m);
        }
        return original.call(this,node,...args);
      };
      const v=new Float32Array(4096);
      window.tideVolume=()=>{
        let rms=0;
        for(const m of meters){
          m.getFloatTimeDomainData(v);
          let total=0;
          for(const sample of v)total+=sample*sample;
          rms=Math.max(rms,Math.sqrt(total/v.length));
        }
        return {rms,contexts:meters.map(m=>m.context.state),layers:PP.ambient.layers().map(s=>s.name)};
      };
    });
    await page.keyboard.press('Shift');
    report.audio=[];
  }
  report.start=await page.evaluate(async cfg=>{
    const P=PP,G=P.g3,I=P.isle,D=I.fpDebug,T=P.TIDEWAY,R=P.TIDE_RIDE,M=P.TIDE_TRACK,A=P.AIRWAYS;
    const now=()=>performance.now(),start=now();
    P.G.save.flags.journalWelcome=1;
    Object.assign(P.G.save.settings,{fpFull:true,fpDist:cfg.eyes?0:7,fpFov:76,fpQ:cfg.quality,fpKeysHide:true,fpMouse:false,fpAdaptive:!!cfg.adapt,
      quiet:false,fpSpeed:1,fpHands:true,islePix:false,weather:'sun',seasonFix:'summer'});
    if(cfg.mute)P.G.save.settings.ambient=false;
    if(cfg.sound)Object.assign(P.G.save.settings,{ambient:true,ambientVol:.68,autoQuiet:false,ambOff:{}});
    if(!G.init()||!await G.fullWorld())throw Error('3D 未启用');
    const gl=G.canvas().getContext('webgl2');
    const driver=gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL||gl.RENDERER);
    const shaders=now()-start,st=T.stop(cfg.from),dest=T.stop(cfg.to);
    if(!st||!dest||st===dest)throw Error('站名错误');
    if(!I.fpState())P.JOURNEY.enter(true);
    if(I.dest()!==st.id)I.travel(st.id);
    const hero=I.fpState(),born=now();
    D.rebuild();D.nav();
    const built=now()-born;
    const frame=G.draw,pass=P.TIDE_VIEW.image;
    const frames=[],stalls=[],crosses=[];
    let previous=0,dt=0,first=false,arrived=0,current='',stride=0,measure=0,inside=null,seenGl=0;
    const cap=()=>Math.floor((performance.memory?.usedJSHeapSize||0)/1048576);
    if(window.PerformanceObserver)try{
      new PerformanceObserver(batch=>{for(const e of batch.getEntries())stalls.push([e.startTime,e.duration]);}).observe({entryTypes:['longtask']});
    }catch{}
    P.TIDE_VIEW.image=function(...args){
      const t=now(),cv=pass(...args);
      if(inside)inside.cost=now()-t;
      return cv;
    };
    G.draw=function(list,o){
      if(!o.fp||o.occ||o.pickAt||o.mode||o.cutPass||o.portTarget)return frame(list,o);
      const t=now(),p=I.fpState(),r=p?.rail;
      if(!p)return frame(list,o);
      const station=r?(R.station(r)==='lift'&&r.st.flat?'hall':R.station(r)):null;
      const label=r?(r.phase==='run'?r.view==='eyes'?'route':'outside':station==='car'?r.phase:station):first?'land':'walk';
      const stage=(r?.st.key||I.dest()||'home')+'-'+label;
      const out=frame(list,o),elapsed=now()-t;
      dt=previous?t-previous:null;
      previous=t;
      if(r)first=true;
      if(label==='land')arrived++;else arrived=0;
      if(stage!==current){
        current=stage;crosses.push([frames.length,current,t-born]);
        console.log('PLAYTEST '+stage+' '+frames.length);
      }
      let tri=0,drawn=0,tiles=0;
      for(const s of list)if(s?.site){
        tri+=s.count/3;tiles++;
        const a=s.site.ranges;
        if(!a){drawn+=s.count/3;continue;}
        for(let i=0;i<a.length;i+=2)drawn+=(a[i+1]-a[i])/3;
      }
      if(!out)seenGl++;
      const transition=!!P.WORLD_WINDOW.transition?.(),ball=!!P.G.save.settings.planetView;
      inside={stage,label,t,dt,elapsed,ball,transition,width:o.w,height:o.h,heap:cap(),cost:null,tri,drawn,tiles,distance:r?.train.s,
        sec:r?.time,station:r?.st.key,display:r?.view,v:r?.train.speed,ui:!!r?.selecting,model:M.worker?.received,
        preparation:M.worker?.slow,cold:M.stats.slow,mesh:M.stats.live,at:!!o.horizon?.info?.loaded};
      frames.push(inside);return out;
    };
    const begin=now();
    if(!D.walkAddress({...st.berth,tide:true,board:true,goal:dest.key,name:'潮汐线车站'})&&!hero.auto&&!hero.mapGoal&&!hero.rail)throw Error('无法走向车站');
    window.measureRail=(final=false)=>{
      const p=I.fpState(),r=p?.rail;
      return {done:arrived>16,active:!!r,label:current,elapsed:now()-begin,travel:r?.timer,move:r?.moving,q:p&&{...p.q},
        audio:window.tideVolume?.(),stats:M.stats,worker:M.worker,seenGl,errors:final?gl.getError():null,lost:gl.isContextLost(),id:I.dest()||'home',
        berth:dest.berth,scene:A.shells.size,walk:!!p?.auto,ready:!!P.JOURNEY.inTransit(),end:r?.goal,
        frames:frames.splice(0),stalls:stalls.splice(0),crosses:crosses.splice(0)};
    };
    return {driver,shaders,built,init:now()-start,clock:begin,heap:cap(),actor:hero.p.d.species,target:dest.key};
  },{from,to,quality,eyes:has('eyes'),adapt:has('adapt'),sound:has('sound'),mute:has('mute')});
  save();
  assert(!/software|basic render|swiftshader|llvmpipe|warp/i.test(report.start.driver),'需要硬件显卡');
  let a,view=0,shots=0,glass=0;
  report.stalls=[];
  while(true){
    await page.waitForTimeout(460);
    a=await page.evaluate(()=>measureRail());
    report.frames.push(...a.frames);report.stalls.push(...a.stalls);report.milestones.push(...a.crosses);
    if(a.audio)report.audio.push({ms:a.elapsed,stage:a.label,...a.audio});
    if(a.lost||a.seenGl||a.done||a.elapsed>360000||a.elapsed>44000&&!a.active&&!a.walk&&a.id===from)break;
    if(has('pics')&&!report.captures.includes(a.label)&&a.label){
      report.captures.push(a.label);await page.screenshot({path:path.join(out,(++shots)+'-'+a.label+'.png')});
    }
    if(has('glass')&&a.move&&((glass===0&&a.travel>3)||(glass===1&&a.travel>15))){
      const key=glass===0?'planet':'expand';
      await page.evaluate(k=>PP.JOURNEY[k](),key);glass++;
    }
    if(!has('glass')&&!has('eyes')&&a.move&&((view===0&&a.travel>5)||(view===1&&a.travel>10))){
      await page.keyboard.press('v');view++;
    }
  }
  if(profile){
    const {profile:raw}=await profile.send('Profiler.stop');
    fs.writeFileSync(path.join(out,'tide.cpuprofile'),JSON.stringify(raw));
  }
  report.finish=await page.evaluate(()=>measureRail(true));
  const frames=report.frames,groups=report.groups={};
  for(const kind of ['all',...new Set(frames.map(f=>f.label))]){
    const set=frames.filter(f=>f.dt>0&&(kind==='all'||f.label===kind));
    const detail={gap:overview(set,'dt'),draw:overview(set,'elapsed'),frame:overview(set,'cost'),submitted:overview(set,'drawn'),model:overview(set,'tri')};
    detail.fps=+(1000/detail.gap.mean).toFixed(2);
    detail.over100=set.filter(f=>f.dt>100).length;
    groups[kind]=detail;
    console.log(kind,detail.gap.n,detail.fps,'median',detail.gap.p50,'p95',detail.gap.p95,'max',detail.gap.max,'render',detail.frame.p95,'faces',detail.submitted.p50,'/',detail.model.p50);
  }
  if(has('glass')){
    const cruise=frames.filter(m=>m.ball&&!m.transition&&Math.abs(m.v)>.4);
    const flat=frames.filter(m=>!m.ball&&!m.transition&&Math.abs(m.v)>.4);
    const change=frames.filter(m=>m.transition);
    const still=cruise.slice(1);
    report.inGlass={switches:glass,flat:overview(flat,'dt'),orb:overview(still,'dt'),change:overview(change,'dt'),
      forward:still.every((v,i)=>v.distance>=cruise[i].distance)};
    console.log('玻璃行车',JSON.stringify(report.inGlass));
  }
  save();
  const b=a.berth,q=a.q;
  assert(a.done&&a.id===to&&Math.hypot(q.u-b.u,q.v-b.v,q.z-b.z)<.23,'未到达 '+JSON.stringify([a.id,a.label,q,b]));
  assert(!a.lost&&!a.seenGl&&!report.finish.errors&&!a.worker?.errors,'绘制丢失或报错');
  if(has('glass')){
    const g=report.inGlass;assert(g.forward&&g.switches===2&&g.change.n>12&&g.orb.n>80);
    assert(g.orb.p50<60&&g.orb.p95<100,'球中行驶不应按静置节奏刷新');
  }
  assert(groups.route?.gap.n>=50&&groups.bridge?.gap.n>=2&&groups.platform?.gap.n>=2);
  if(report.audio){
    const running=report.audio.filter(m=>/-(?:route|outside)$/.test(m.stage)),names=new Set(report.audio.flatMap(m=>m.layers));
    const gaps=running.filter(m=>m.rms<.00001);
    console.log('轮轨采样',running.length,'无声段',gaps.length,'环境',Array.from(names).join(' '));
    assert(running.length>10&&gaps.length===0,'行车断声');
    for(const term of ['轮轨低鸣','水波','轮对过缝','车门合拢','车门开启'])
      assert([...names].some(n=>n.startsWith(term)),'缺少'+term);
  }
  assert(!a.ready);
  return {driver:report.start.driver,frames:frames.length,elapsed:a.elapsed,stages:report.milestones.length,route:groups.route.gap,all:groups.all.gap};
}
runPlaytest(run,{viewport:{width,height},nativeGPU:true,initialSettings:has('sound')||has('mute')?{ambient:false}:undefined}).catch(e=>{report.failure=e.stack;save();console.error(e);process.exitCode=1;});
