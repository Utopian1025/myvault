// node scripts/test-tide-live.cjs <目录> [home] [brook] [882x618] [balanced] [--pics] [--eyes] [--ticket [--ticket-resize]] [--reenter] [--sound | --mute] [--cpu | --coast-cpu] [--trace-start | --start-only] [--ink-direct] [--glass] [--shore] [--shell=目标站.js]
// 不冻结 RAF，不改动画时间。不为逐帧读像素强制 GPU 同步。用桌面主循环实走至车站，候车、随车、下车。
// --start-only 只诊断始发站首次走动的实际提交，不生成路线通过记录。
// --ink-direct 只在短测中对照原来的即时绘制。默认完全由游戏决定贴图区间。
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
// 从正在行驶的车上预览别处，点票上的「回桌面」再用正式展开入口恢复。
// 只在隔离浏览器运行，原地复核保存的那份行程，而不重建车辆或指定新座。
async function desktopResume(page,out,goal,pics){
  const read=()=>page.evaluate(()=>{
    const p=PP.isle.fpState(),r=p?.rail,s=PP.G.save.settings;
    const pack=r&&PP.TIDE_RIDE.save(r);
    const ride=v=>v&&Object.fromEntries(['st','phase','goal','timer','seat','x','y','view','dir'].map(k=>[k,v[k]]));
    return {at:performance.now(),isle:!!PP.G.isle,live:ride(pack),saved:ride(s.tideJourney?.ride),map:r?.selecting,
      preview:r?.option?.key,exit:r?.areas?.find(a=>a[4]==='exit'),full:s.fpFull,mode:PP.curView()};
  });
  const snap=label=>pics?page.screenshot({path:path.join(out,'resume-'+label+'.png')}):null;
  const riding=await read();assert(riding.live?.phase==='run'&&riding.full&&riding.live.goal===goal,'尚未坐到车厢');
  await page.keyboard.press('m');
  await page.waitForFunction(()=>PP.isle.fpState()?.rail?.areas?.some(a=>a[4]==='exit'),null,{timeout:5400});
  await page.keyboard.press(goal==='lake'?'ArrowUp':'ArrowDown');
  const before=await read();assert(before.preview!==goal&&before.live.goal===goal,'预览不能提前改道');
  await page.waitForTimeout(147);await snap('map');
  const [x,y,w,h]=before.exit;await page.mouse.click(x+w*.5,y+h*.5);
  await page.waitForFunction(()=>!PP.G.isle&&!PP.isle.fpState(),null,{timeout:6400});
  const folded=await read();assert(!folded.isle&&folded.saved?.goal===goal&&folded.saved.timer>=before.live.timer,'收起时丢失行程');
  await page.waitForTimeout(720);await snap('desk');
  const paused=await read();assert.deepEqual(paused.saved,folded.saved,'桌面继续推进车程');
  await page.evaluate(()=>PP.JOURNEY.expand());
  await page.waitForFunction(()=>PP.G.isle&&PP.isle.fpState()?.rail?.moving,null,{timeout:62000});
  const back=await read();
  for(const key of ['st','phase','goal','seat','view','dir','x','y'])assert.equal(back.live[key],folded.saved[key],'重开后变化 '+key);
  assert(!back.map&&back.live.timer>=folded.saved.timer&&back.live.timer-folded.saved.timer<1,'恢复车程失去节奏或旧票未收');
  await page.waitForTimeout(530);await snap('ride');
  const resumed=await read();assert(resumed.live.timer>back.live.timer,'重开未继续行驶');
  // 默认再次展开是可调方窗。需要把票上的局部坐标换回实际桌面坐标。
  await page.keyboard.press('m');
  await page.waitForFunction(()=>PP.isle.fpState()?.rail?.areas?.some(a=>a[4]==='exit'),null,{timeout:5400});
  const rect=await page.evaluate(k=>{
    const {vx0,vy0,vw,vh}=PP.isle.rect(),r=PP.isle.fpState().rail;
    const [x,y,w,h]=r.areas.filter(a=>a[4]==='to:'+k).at(-1);
    return {vx0,vy0,vw,vh,x:vx0+x+w*.5,y:vy0+y+h*.5};
  },goal);
  await page.mouse.move(rect.x,rect.y);await page.waitForTimeout(134);
  await snap('square');
  await page.mouse.click(rect.x,rect.y);
  const square=await read();
  assert(!square.map&&square.live.goal===goal,'方窗按键偏移');
  return {riding,before,folded,paused,back,resumed,rect,square};
}
// 仅在 --coast-cpu 诊断中归类桥尾第一帧。CDP 与页面时钟有误差，保留边界和偏移量供复核。
// 抽样权重包含子调用，不能把同一栈的各级相加。省略本机路径。
function landingSamples(cpu,data){
  const frame=data.frames.find(f=>f.label==='land'&&f.dt>0);
  if(!frame||!Number.isFinite(data.profileStart)||!cpu.samples?.length)return null;
  const nodes=new Map(),parent=new Map();
  for(const n of cpu.nodes){
    const f=n.callFrame,file=f.url?.split('/js/')[1];
    nodes.set(n.id,(f.functionName||'匿名')+(file?'@'+file+':'+(f.lineNumber+1):''));
    for(const c of n.children||[])parent.set(c,n.id);
  }
  const a=frame.t-frame.dt,b=frame.t,inclusive=new Map(),stacks=new Map();
  const add=(m,k,v)=>m.set(k,(m.get(k)||0)+v);
  const top=m=>Array.from(m).sort((x,y)=>y[1]-x[1]).slice(0,12).map(([k,t])=>[k,+t.toFixed(2)]);
  let end=data.profileStart,count=0;
  for(const [i,id] of cpu.samples.entries()){
    const start=end;end+=cpu.timeDeltas[i]*.001;
    if(start>=b)break;
    if(end<=a)continue;
    const dt=Math.min(b,end)-Math.max(a,start),trace=[];count++;
    for(let k=id;nodes.has(k);k=parent.get(k))trace.push(nodes.get(k));
    for(const t of new Set(trace))if(t.includes('@')&&!/^(?:renderBack|fpFrame|loop|render|tickFrame|tick|safe)@/.test(t))add(inclusive,t,dt);
    add(stacks,trace.slice(0,9).join(' ← '),dt);
  }
  return {a,b,count,setupWindowMs:data.profileReady-data.profileStart,branches:top(inclusive),stacks:top(stacks)};
}
async function run(page){
  if(has('ticket-resize'))assert(has('ticket'),'--ticket-resize 需要 --ticket');
  if(has('reenter'))assert(has('eyes')&&!has('glass')&&!has('start-only'),'--reenter 用 --eyes 全程实走');
  page.on('pageerror',e=>console.log('browser error',e.message));
  page.on('console',m=>{if(m.type()==='warning'&&/exception|cannot|failed|webgl|timeout|Worker/i.test(m.text()))console.error(m.text().slice(0,274));});
  if(has('ink-direct'))assert(has('start-only'),'贴图对照必须在单独的短测里执行');
  if(has('start-only'))assert(!['cpu','coast-cpu','glass','sound'].some(has),'起步短测不能代替旅程实测');
  let profile=has('cpu')&&await page.context().newCDPSession(page);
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
  const shell=process.argv.find(s=>s.startsWith('--shell='))?.slice(8);
  if(shell)report.shell=await require('./tide-shell-preview.cjs')(page,to,shell);
  report.start=await page.evaluate(async cfg=>{
    const P=PP,G=P.g3,I=P.isle,D=I.fpDebug,T=P.TIDEWAY,R=P.TIDE_RIDE,M=P.TIDE_TRACK,A=P.AIRWAYS;
    const now=()=>performance.now(),start=now();
    P.G.save.flags.journalWelcome=1;
    Object.assign(P.G.save.settings,{fpFull:true,fpDist:cfg.eyes?0:7,fpFov:76,fpQ:cfg.quality,fpKeysHide:true,fpMouse:false,fpAdaptive:!!cfg.adapt,
      quiet:false,fpSpeed:1,fpHands:true,islePix:false,weather:'sun',seasonFix:'summer'});
    if(cfg.mute)P.G.save.settings.ambient=false;
    if(cfg.sound)Object.assign(P.G.save.settings,{ambient:true,ambientVol:.68,autoQuiet:false,ambOff:{}});
    const ink={mode:cfg.ink,tasks:[],handovers:[]},undo=[];
    if(cfg.trace&&P.CROWN_INK.prepare){
      const source=P.CROWN_INK,prepare=source.prepare,take=source.take,jobs=new WeakSet();
      source.prepare=function (...args){
        const t=now(),task=cfg.ink==='direct'?false:prepare(...args);
        if(task&&!jobs.has(task)){
          jobs.add(task);
          const call={at:t-start,submit:now()-t};ink.tasks.push(call);
          task.then(ready=>{call.total=now()-t;call.ready=ready;});
        }
        return task;
      };
      source.take=function(gl,key){
        const data=take(gl,key);
        ink.handovers.push({at:now()-start,key,bytes:data?.pixels?.byteLength||0});
        return data;
      };
      undo.push(()=>Object.assign(source,{prepare,take}));
    }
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
    // 仅在明确要求时追踪最初六次主画面。只测已有调用的耗时，不加同步读回或等待 GPU。
    const cold=[];
    let scope='outside',ordinal=0;
    if(cfg.trace){
      const wrap=(obj,name,tag,method=false)=>{
        if(!obj||typeof obj[name]!=='function')return;
        const original=obj[name],own=Object.hasOwn(obj,name);
        obj[name]=function(...args){
          const parent=scope,at=now();
          if(!method)scope=tag;
          try{return original.apply(this,args);}
          finally{
            const ms=now()-at;
            if(ms>.93||!method)cold.push({ordinal,scope:parent,op:tag,at,ms,
              origin:ms>5?new Error().stack.split('\n').slice(2,6):undefined});
            scope=parent;
          }
        };
        undo.push(()=>{if(own)obj[name]=original;else delete obj[name];});
      };
      for(const name of ['checkFramebufferStatus','getExtension','getParameter','getError','getShaderParameter','getProgramParameter',
        'createProgram','linkProgram','compileShader','getActiveUniform','getUniformLocation','useProgram',
        'bufferData','bufferSubData','texImage2D','texImage3D','texSubImage2D','texSubImage3D','texStorage2D','texStorage3D','generateMipmap',
        'renderbufferStorageMultisample','blitFramebuffer','drawArrays','drawElements','readPixels','flush'])wrap(gl,name,name,true);
      wrap(CanvasRenderingContext2D.prototype,'getImageData','2D.getImageData',true);
      wrap(CanvasRenderingContext2D.prototype,'drawImage','2D.drawImage',true);
      for(const [k,methods] of [['CROWN_INK',['bind']],['SWARD_INK',['bind','tuft']],['TRACKS',['bind']],
        ['WATER_LIGHT',['apply']],['ContactShadows',['apply']],['HORIZON',['draw']],['SKYLANDS',['draw']],['TIDEWATER',['draw']],
        ['WEATHER3D',['draw','prepare']],['TIDE_TRACK',['collect','shore','prepare']],['TIDESTOP',['mesh','cage']],['FORT',['dyn']],['DEST',['dyn']],['PROTAGONIST',['make']],
        ['g3',cfg.shore?['upload']:['prepareVox','setVox','upload']],['TIDE_CAR',['body']]]){
        for(const name of methods)wrap(P[k],name,k+'.'+name);
      }
    }
    const frames=[],stalls=[],crosses=[],requests=[],light=[],indoor=[],school=[];
    // 只记录同一真实 Worker 的生命周期。主岛记作 home，手动走来前的门口预热另列。
    if(cfg.shore){
      const ids=new WeakMap();
      for(const name of ['prepareVox','setVox']){
        const original=G[name];
        G[name]=function(V,...args){
          if(!V)return original.call(this,V,...args);
          if(!ids.has(V))ids.set(V,light.length+1);
          const start=now(),value=original.call(this,V,...args);
          light.push({name,v:ids.get(V),at:start,ms:now()-start,ready:name==='setVox'||!!value,
            dest:V.dest||'home',riding:!!I.fpState()?.rail,budget:args[2]});
          return value;
        };
      }
      const survey=P.DEST.warmShoal;
      if(survey)P.DEST.warmShoal=function(job,id){
        const start=now(),before=job.index,done=survey(job,id),ms=now()-start;
        const r=I.fpState()?.rail;
        school.push({at:start,ms,id,done,kind:job.index>before?job.forms[job.index-1]:null,
          season:job.season,phase:job.phase,models:job.forms?.length,side:r&&R.station(r),exit:r?.leaving});
        return done;
      };
      const prepare=P.FORT.warmLanding;
      if(prepare)P.FORT.warmLanding=function(i,o){
        const start=now(),r=I.fpState()?.rail,done=prepare(i,o);
        indoor.push({stage:i,at:start,ms:now()-start,detail:G.detailStats(),done,station:r?.st?.key,exit:r?.leaving});
        return done;
      };
      const builder=P.GATE_BUILDER,launch=builder.start;
      builder.start=(o,m,done,fail)=>{
        const note={id:o.id||'home',at:now(),riding:!!I.fpState()?.rail};
        requests.push(note);
        const stop=launch(o,m,data=>{
          note.built=now();note.ms=data.modelMs;note.vox=data.collisionMs;done(data);
        },err=>{note.error=String(err);fail(err);});
        if(!stop){note.fallback=true;return stop;}
        return ()=>{note.canceled=now();stop();};
      };
    }
    let previous=0,dt=0,first=false,arrived=0,current='',stride=0,measure=0,inside=null,seenGl=0;
    const cap=()=>Math.floor((performance.memory?.usedJSHeapSize||0)/1048576);
    if(window.PerformanceObserver)try{
      new PerformanceObserver(batch=>{for(const e of batch.getEntries())stalls.push([e.startTime,e.duration]);}).observe({entryTypes:['longtask']});
    }catch{}
    P.TIDE_VIEW.image=function(...args){
      const t=now(),cv=pass(...args);
      if(inside)inside.cost=now()-t;
      if(inside&&cfg.shore){
        const a=args[0],load=D.portalStatus();
        inside.isle=a.layer;inside.weight=+a.coverage.toFixed(5);
        inside.slots=load.cached;inside.shore=load.id||'home';
        inside.ready=load.ready;
      }
      return cv;
    };
    G.draw=function(list,o){
      if(!o.fp||o.occ||o.pickAt||o.mode||o.cutPass||o.portTarget)return frame(list,o);
      const t=now(),p=I.fpState(),r=p?.rail;
      if(!p)return frame(list,o);
      const station=r?(R.station(r)==='lift'&&r.st.flat?'hall':R.station(r)):null;
      const label=r?(r.phase==='run'?r.view==='eyes'?'route':'outside':station==='car'?r.phase:station):first?'land':'walk';
      const stage=(r?.st.key||I.dest()||'home')+'-'+label;
      if(undo.length){ordinal++;scope='world';}
      const out=frame(list,o),elapsed=now()-t;
      if(undo.length){
        scope='outside';
        if(ordinal>=6)while(undo.length)undo.pop()();
      }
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
    if(cfg.trace){
      // 将始发站进入首帧、真实走路和站台接管分开。没有强制刷新，只在前六帧采浏览器公开时序。
      const trace=ink.walk={from:{...hero.q},at:begin,frames:[],turns:[]};
      const type=PerformanceObserver.supportedEntryTypes?.includes('long-animation-frame')?'long-animation-frame':'longtask';
      if(PerformanceObserver.supportedEntryTypes?.includes(type)){
        const observer=new PerformanceObserver(list=>{
          for(const e of list.getEntries())if(e.startTime>=begin-50&&e.startTime<begin+5000){
            trace.turns.push({at:e.startTime,ms:e.duration,render:e.renderStart,
              scripts:e.scripts?.map(k=>[k.invoker,(k.sourceURL||'').split('/').at(-1),k.duration])});
          }
        });
        observer.observe({type});
        setTimeout(()=>observer.disconnect(),5000);
      }
      requestAnimationFrame(function sample(stamp){
        trace.frames.push({at:now(),stamp,q:{...hero.q},auto:!!hero.auto,rail:!!hero.rail,station:M.worker?.received});
        if(ordinal<6&&now()<begin+5500)requestAnimationFrame(sample);
      });
    }
    if(!D.walkAddress({...st.berth,tide:true,board:true,goal:dest.key,name:'潮汐线车站'})&&!hero.auto&&!hero.mapGoal&&!hero.rail)throw Error('无法走向车站');
    if(ink.walk)ink.walk.after=now();
    window.measureRail=(final=false)=>{
      const p=I.fpState(),r=p?.rail;
      return {done:arrived>16,active:!!r,label:current,elapsed:now()-begin,travel:r?.timer,move:r?.moving,q:p&&{...p.q},
        audio:window.tideVolume?.(),stats:M.stats,worker:M.worker,seenGl,errors:final?gl.getError():null,lost:gl.isContextLost(),id:I.dest()||'home',
        berth:dest.berth,scene:A.shells.size,walk:!!p?.auto,ready:!!P.JOURNEY.inTransit(),end:r?.goal,
        ink:cfg.trace?ink:undefined,cold:cfg.trace&&(final||ordinal>=6&&now()-begin<8500)?cold:undefined,
        requests:cfg.shore&&final?requests:undefined,light:cfg.shore&&final?light:undefined,indoor:cfg.shore&&final?indoor:undefined,school:cfg.shore&&final?school:undefined,
        frames:frames.splice(0),stalls:stalls.splice(0),crosses:crosses.splice(0)};
    };
    return {driver,shaders,built,init:now()-start,clock:begin,heap:cap(),actor:hero.p.d.species,target:dest.key};
  },{from,to,quality,trace:has('trace-start')||has('start-only'),ink:has('ink-direct')?'direct':'actual',shore:has('shore'),eyes:has('eyes'),adapt:has('adapt'),sound:has('sound'),mute:has('mute')});
  save();
  assert(!/software|basic render|swiftshader|llvmpipe|warp/i.test(report.start.driver),'需要硬件显卡');
  let a,view=0,shots=0,glass=0;
  report.stalls=[];
  while(true){
    await page.waitForTimeout(460);
    a=await page.evaluate(()=>measureRail());
    if(a.cold&&!report.entry){
      report.entry={ink:a.ink,calls:a.cold,frames:report.frames.concat(a.frames).slice(0,6)};
      fs.writeFileSync(path.join(out,'entry.json'),JSON.stringify(report.entry,null,2));
      if(has('start-only')){
        report.mode='仅始发站走动';report.finish=await page.evaluate(()=>measureRail(true));
        save();
        assert(!report.finish.lost&&!report.finish.errors&&!report.finish.seenGl);
        assert.equal(report.entry.frames.length,6);
        assert(report.entry.frames.some(f=>f.label==='walk'&&f.stage.startsWith(from)),'未见始发站实景');
        assert(report.entry.calls.some(c=>c.op==='SKYLANDS.draw'),'缺少首帧的远景观测');
        return {mode:report.mode,elapsed:report.entry.frames[0].elapsed};
      }
    }
    if(has('start-only'))assert(a.elapsed<8500,'启动六帧超时');
    if(has('coast-cpu')&&!profile&&(a.label===to+'-lift'||a.label===to+'-hall'||a.label===to+'-bridge')){
      // 只采近岸和落地，不把冷编译、整条海路采样记进来。
      profile=await page.context().newCDPSession(page);
      await profile.send('Profiler.enable');
      report.profileStart=await page.evaluate(()=>performance.now());
      await profile.send('Profiler.start');
      report.profileReady=await page.evaluate(()=>performance.now());
    }
    report.frames.push(...a.frames);report.stalls.push(...a.stalls);report.milestones.push(...a.crosses);
    if(a.audio)report.audio.push({ms:a.elapsed,stage:a.label,...a.audio});
    if(a.lost||a.seenGl||a.done||a.elapsed>360000||a.elapsed>44000&&!a.active&&!a.walk&&a.id===from)break;
    if(has('pics')&&!report.captures.includes(a.label)&&a.label){
      report.captures.push(a.label);
      const mark=has('trace-start')?await page.evaluate(()=>performance.now()):null;
      await page.screenshot({path:path.join(out,(++shots)+'-'+a.label+'.png')});
      if(mark!==null)(report.shotTiming??=[]).push([a.label,mark,await page.evaluate(()=>performance.now())]);
    }
    // 在真实桌面主循环以键鼠操作选站，窗口原尺寸留图，不调用路径内部 act 代替点击。
    if(has('ticket')&&!report.ticket&&a.label===from+'-dwell'){
      const state=()=>page.evaluate(()=>{const f=PP.isle.fpState()?.rail;
        return {open:f?.selecting,goal:f?.goal,key:f?.option?.key,areas:f?.areas};});
      const shot=id=>page.screenshot({path:path.join(out,'ticket-'+id+'.png')});
      await page.keyboard.press('m');
      await page.waitForFunction(()=>{
        const f=PP.isle.fpState()?.rail;
        return f?.selecting&&f.areas?.some(a=>a[4]==='to:lake');
      },null,{timeout:6000});
      await page.waitForTimeout(240);await shot('open');
      if(has('ticket-resize')){
        report.ticketWindows=[];
        try{
          for(const [w,h] of [[553,381],[360,404],[240,284]]){
            await page.setViewportSize({width:w,height:h});
            await page.waitForFunction(([x,y])=>PP.G.W===x&&PP.G.H===y,[w,h],{timeout:5500});
            await page.waitForTimeout(327);
            const phase=await state();
            const rows=phase.areas.filter(p=>p[4].startsWith('to:')).slice(-6);
            assert.equal(rows.length,6,'短窗隐藏目的地');
            const [x,y,W,H]=rows.find(p=>p[4]==='to:'+to);
            assert(H>=24&&W>=82,'票根选区过小');
            await page.mouse.move(x+W*.5,y+H*.5);
            await page.waitForTimeout(254);await shot('size-'+w);
            const preview=await state();
            report.ticketWindows.push({w,h,rows,preview:preview.key});
            assert(preview.open&&preview.key===to&&preview.goal===phase.goal,'缩放后预览错位');
          }
        }finally{
          await page.setViewportSize({width,height});await page.waitForTimeout(300);
        }
      }
      const before=await state();
      await page.keyboard.press(before.key==='home'?'ArrowDown':'ArrowUp');
      await page.waitForTimeout(230);await shot('keyboard');
      const keys=await state();
      assert(keys.open&&keys.key!==before.key&&keys.goal===before.goal,'预览目的地时提前改道');
      // 测试固定在 fpFull，票区原点和内容区同为 (0,0)。
      const [x,y,w,h]=keys.areas.filter(t=>t[4]==='to:'+to).at(-1);
      const point=[x+w*.5,y+h*.5];
      await page.mouse.move(...point);await page.waitForTimeout(260);
      await shot('hover');
      const hover=await state();
      assert(hover.open&&hover.key===to&&hover.goal===before.goal,'鼠标站名未接手键盘选项');
      await page.mouse.click(...point);await page.waitForTimeout(130);
      await shot('chosen');
      const chosen=await state();
      assert(!chosen.open&&chosen.goal===to,'未按真实点击下车');
      report.ticket={before,keys,point,hover,chosen};save();
    }
    if(has('glass')&&a.move&&((glass===0&&a.travel>3)||(glass===1&&a.travel>15))){
      const key=glass===0?'planet':'expand';
      await page.evaluate(k=>PP.JOURNEY[k](),key);glass++;
    }
    if(has('reenter')&&!report.reentry&&a.move&&a.travel>6){
      report.reentry=await desktopResume(page,out,to,has('pics'));save();
    }
    if(!has('glass')&&!has('eyes')&&a.move&&((view===0&&a.travel>5)||(view===1&&a.travel>10))){
      await page.keyboard.press('v');view++;
    }
  }
  if(profile){
    const {profile:raw}=await profile.send('Profiler.stop');
    fs.writeFileSync(path.join(out,'tide.cpuprofile'),JSON.stringify(raw));
    if(has('coast-cpu'))report.landingSamples=landingSamples(raw,report);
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
  if(has('shore')){
    const requests=report.finish.requests.filter(x=>x.riding);
    const lead=frames.find(x=>x.isle===to&&x.weight>.999);
    const stops=frames.filter(x=>x.station===to&&x.label!=='route'&&x.label!=='outside');
    const ready=frames.find(x=>x.shore===to&&x.ready);
    const at=ms=>Number.isFinite(ms)?Math.round(ms-report.start.clock):null;
    const bins=report.coast={loaded:at(ready?.t),near:at(lead?.t),arrival:at(stops[0]?.t),
      local:stops.filter(x=>x.weight>.999).length,dock:stops.length,
      slots:Math.max(...frames.map(x=>x.slots||0)),starts:requests.length,
      canceled:requests.filter(x=>x.canceled).length};
    const set=report.finish.light.filter(x=>x.name==='setVox'&&x.dest===to).at(-1);
    if(set){
      const slices=report.finish.light.filter(x=>x.name==='prepareVox'&&x.riding&&x.v===set.v);
      bins.lighting={transferMs:+set.ms.toFixed(3),slices:slices.length,ready:at(slices.find(x=>x.ready)?.at),
        longestMs:+Math.max(0,...slices.map(x=>x.ms)).toFixed(3)};
    }
    const school=report.finish.school;
    bins.school={forms:school.filter(r=>r.kind).map(r=>r.kind),calls:school.length,
      total:+school.reduce((n,x)=>n+x.ms,0).toFixed(2),longestMs:+Math.max(0,...school.map(x=>x.ms)).toFixed(2)};
    assert(school.every(x=>x.side==='bridge'&&x.exit),'非上岸阶段不提前生成鱼群');
    const indoor=report.finish.indoor;
    bins.indoor={slices:indoor.length,total:+indoor.reduce((n,x)=>n+x.ms,0).toFixed(2),
      longestMs:+Math.max(0,...indoor.map(x=>x.ms)).toFixed(2),bytes:Math.max(0,...indoor.map(x=>x.detail.bytes))};
    bins.dockGap=overview(stops.concat(frames.filter(x=>x.label==='land')),'dt');
    console.log('岸景交接',JSON.stringify(bins));
    assert(indoor.every(x=>x.exit&&x.station==='home'),'尚未确认回家就准备了陈设');
    save();
    assert(bins.slots<=2&&bins.canceled===0,'相邻岛重建或另开缓存');
    assert(bins.dock>0&&bins.local===bins.dock,'到站或下车时仍有简模遮挡');
  }
  save();
  if(has('ticket'))assert.equal(report.ticket?.chosen?.goal,to,'未在发车前操作车票');
  if(has('reenter'))assert.equal(report.reentry?.resumed?.live?.goal,to,'缺少桌面恢复');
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
