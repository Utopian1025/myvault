// node scripts/test-world-open.cjs out [expand|planet] [1132x725] [--profile] [--walk] [--twice] [--cancel] [--native] [--controls] [--links] [--relaunch] [--hold=15600]
// 从极简的真实入口计时。不等着色器、不重建碰撞、不暂停主循环。分开统计冷展开和第二次展开。
'use strict';
const fs=require('node:fs'),path=require('node:path');
const {runPlaytest}=require('./playtest-browser.cjs');
const [root,call='expand',size='1132x725']=process.argv.slice(2);
let out=root;
const [width,height]=size.split('x').map(Number);
const hold=Number(process.argv.find(a=>a.startsWith('--hold='))?.split('=')[1])||0;
const has=k=>process.argv.includes('--'+k),write=(file,data)=>fs.writeFileSync(path.join(out,file),JSON.stringify(data));
fs.mkdirSync(out,{recursive:true});
// 连续试一次看得见的入口。控制组沿用相同场景和计时器，只切换是否走鼠标、Tab 与 E。
async function followMap(page){
  await page.waitForFunction(()=>!!coldWorld.runs.at(-1).present,null,{timeout:46000});
  await page.waitForTimeout(500);
  await page.keyboard.press('Tab');
  await page.waitForFunction(()=>{
    const m=PP.isle.fpDebug.mapState();return m?.r&&m.stops?.some(p=>p.kind==='tide');
  },null,{timeout:7000});
  const [x,y]=await page.evaluate(()=>{
    const m=PP.isle.fpDebug.mapState(),p=m.stops.find(p=>p.kind==='tide');
    return [m.r.X(p.u),m.r.Y(p.v)];
  });
  await page.screenshot({path:path.join(out,'station-map.jpg')});
  await page.evaluate(([x,y])=>{
    const t=performance.now();coldWorld.runs.at(-1).walk=t;coldWorld.walks.push([t,x,y]);
  },[x,y]);
  await page.mouse.click(x,y);
  await page.waitForFunction(()=>!PP.isle.fpDebug.mapState(),null,{timeout:2800});
  await page.waitForFunction(()=>PP.isle.fpDebug.tideTrip.facing()||PP.isle.fpState()?.rail,null,{timeout:52000});
  if(!await page.evaluate(()=>!!PP.isle.fpState()?.rail))await page.keyboard.press('e');
  await page.waitForFunction(()=>!!PP.isle.fpState()?.rail,null,{timeout:4500});
  console.log('on rail',x,y);
}
async function run(page){
  const cpu=has('profile')&&await page.context().newCDPSession(page);
  if(cpu){await cpu.send('Profiler.enable');await cpu.send('Profiler.start');}
  // 深度计时允许继续观察超时后的实际完工时间。仍以原来的 34 秒判据报错。
  const measure=has('observe-full');
  const meta=await page.evaluate(({call,walk,prior,links,controls,hold,measure})=>{
    const P=PP,I=P.isle,G=P.g3,D=I.fpDebug,S=P.G.save.settings,clock=()=>performance.now();
    P.G.save.flags.journalWelcome=1;
    if(prior)P.SKYLANDS.prelink=null;
    const programs=[];
    if(links){
      const proto=WebGL2RenderingContext.prototype,pending=new Map(),parts=new WeakMap();
      const wrap=(k,next)=>{const fn=proto[k];proto[k]=function(...args){return next.call(this,fn,args);};};
      wrap('shaderSource',function(fn,[s,src]){
        parts.set(s,src);return fn.call(this,s,src);
      });
      wrap('attachShader',function(fn,[p,s]){
        parts.set(p,(parts.get(p)||[]).concat([parts.get(s)]));return fn.call(this,p,s);
      });
      const poll=(gl,ext)=>{
        for(const [p,r] of pending)if(gl.getProgramParameter(p,ext.COMPLETION_STATUS_KHR)){
          r.end=clock();pending.delete(p);
        }
        if(pending.size&&!gl.isContextLost())requestAnimationFrame(()=>poll(gl,ext));
      };
      wrap('linkProgram',function(fn,[p]){
        const src=parts.get(p)||[],fs=src.at(-1)||'';
        const record={start:clock(),length:fs.length,name:fs.replace(/\s+/g,' ').slice(0,102)};
        programs.push(record);
        const ext=this.getExtension('KHR_parallel_shader_compile'),start=!pending.size;
        const out=fn.call(this,p);
        if(ext){
          pending.set(p,record);
          if(start)requestAnimationFrame(()=>poll(this,ext));
        }
        return out;
      });
      wrap('deleteProgram',function(fn,[p]){
        pending.delete(p);return fn.call(this,p);
      });
    }
    if(S.mode!=='mini'||P.G.isle)throw Error('不是从极简模式开始');
    const runs=[],stalls=[],phases=[],frames=[],raf=[],spans=[],walks=[];
    const building=[];
    const mark=(name,...args)=>building.push([clock(),name,...args]);
    const wrap=(obj,name,around)=>{
      const fn=obj?.[name];if(fn)obj[name]=function(...args){return around(fn.bind(this),...args);};
    };
    wrap(P.GATE_BUILDER,'start',(fn,job,geometry,ok,fail)=>{
      mark('start',job.id);
      const stop=fn(job,geometry,data=>{
        mark('built',data.modelMs,data.collisionMs,data.mesh.p.length);
        // 在工作线程已完成、但结果还没有交回场景时慢交付一次。只影响测试的第一座城堡。
        const delay=hold&&job.id==null&&runs.length===1?hold-(clock()-runs[0].start):0;
        if(delay>0)return setTimeout(()=>{mark('released');ok(data);},delay);
        return ok(data);
      },e=>{mark('failed',String(e));return fail(e);});
      if(!stop){mark('inline');return stop;}
      return ()=>{mark('aborted');stop();};
    });
    wrap(G,'stageUpload',(fn,...args)=>{
      const a=fn(...args);mark('stage');
      wrap(a,'step',(step,ms)=>{
        const t=clock(),done=step(ms);mark('slice',clock()-t,!!done);
        return done;
      });
      return a;
    });
    wrap(I,'arrivalPrep',(fn,...args)=>{
      const obj=fn(...args);mark('preparing',!!obj);
      wrap(obj,'step',step=>{
        const ready=step();
        if(ready)mark('prepared');
        return ready;
      });
      return obj;
    });
    const before={loaded:!!G.canvas(),air:P.AIRWAYS.shells.size,mode:S.mode};
    if(window.PerformanceObserver)try{
      new PerformanceObserver(batch=>{for(const e of batch.getEntries())stalls.push([e.startTime,e.duration]);}).observe({type:'longtask',buffered:true});
    }catch{}
    let active=0;
    function track(obj,name,label){
      if(!obj?.[name])return;
      const fn=obj[name];
      obj[name]=function(...args){
        const now=clock();
        try{return fn.apply(this,args);}
        finally{
          const ms=clock()-now;
          if(ms>6)spans.push([now,ms,label||name,active]);
        }
      };
    }
    for(const n of ['primeWorld','primeCrystal','init','prepareVox','upload','stageUpload'])track(G,n);
    for(const n of ['fpStart','renderBack','renderFront'])track(I,n);
    for(const [obj,n,id] of [[P.FORT,'build','fort'],[P.TIDE_TRACK,'shore'],[P.SKYLANDS,'draw','isles'],[P.HORIZON,'draw','clouds'],[P.TIDEWATER,'draw','sea'],[P.FOLK,'draw','animal']])track(obj,n,id);
    const draw=G.draw;
    G.draw=function(list,o){
      const t=clock(),a=draw.apply(this,arguments),end=clock();
      if(active&&a&&!o.occ&&!o.mode&&!o.pickAt&&!o.cutPass&&(o.fp||o.crystal)){
        const stage=G.worldStage(),f=I.fpState(),run=runs.at(-1);
        frames.push({k:active,t,end,ms:end-t,stage,w:o.w,h:o.h,ball:!!o.crystal,atlas:P.AIRWAYS.shells.size,
          position:f&&[f.q.u,f.q.v,f.q.z],rail:!!f?.rail,on:!!f?.auto});
        if(!run.first)run.first=end;
        if(stage==='full'&&!run.full)run.full=end;
        if(run.stage!==stage){run.stage=stage;phases.push([end,stage]);}
      }
      return a;
    };
    function main(){
      const t=clock();
      if(active){
        const r=runs.at(-1),fp=I.fpState();
        raf.push([active,t]);
        if(!r.live&&fp)r.live=t;
        if(walk&&!controls&&call==='expand'&&r.first&&!r.walk&&t>r.first+775&&fp&&!fp.rail){
          r.walk=t;
          D.walkAddress({...P.TIDEWAY.stop(I.dest()).berth,tide:true,board:true,name:'潮汐线车站'});
          walks.push([t,!!fp.auto,!!fp.mapGoal]);
        }
        if(!r.rail&&fp?.rail)r.rail=t;
        if(r.first&&!r.present&&t>r.first+1)r.present=t;
      }
      requestAnimationFrame(main);
    }
    requestAnimationFrame(main);
    window.coldWorld={runs,frames,programs,phases,raf,spans,walks,stalls,building,before,
      open(observe){
        active=runs.length+1;const run={k:active,start:clock()};runs.push(run);
        if(!observe)P.JOURNEY[call]();
        // 原生鼠标由浏览器派发，记录触发点，不能拿监听器注册的耗时冒充游戏入口耗时。
        run.trigger=observe?0:clock()-run.start;
      },
      fold(){active=0;P.JOURNEY.fold();},
      ready(){
        const r=runs.at(-1),t=clock();
        return !!(r.first&&r.full&&t>r.full+3200&&(!walk||r.rail&&t>r.rail+2900)||t>r.start+(measure?176000:34000));
      }
    };
    return before;
  },{call,walk:has('walk'),prior:has('prior'),links:has('links'),controls:has('controls'),hold,measure});
  async function entry(other){
    const btn=page.locator('.jy-pair [data-h="'+other+'"]');
    const callOut=page.getByText(/^叫.+出来$/).first();
    for(let i=0;i<18&&!await btn.isVisible();i++){
      const pos=await page.evaluate(()=>{
        const p=PP.mainPet();
        return p&&!p.inDoor&&!p.held?[p.x,p.y-11*PP.G.S]:null;
      });
      if(pos)await page.mouse.move(...pos);
      else if(await callOut.isVisible())await callOut.click({timeout:1800}).catch(()=>{});
      await page.waitForTimeout(404);
    }
    if(!await btn.isVisible())throw Error('桌宠旁没有找到'+other);
    return btn;
  }
  if(has('cancel')){
    const other=call==='expand'?'planet':'expand',btn=await entry(other);
    await page.screenshot({path:path.join(out,'hover.jpg')});
    await btn.click({timeout:4300});
    await page.waitForSelector('.journey-arrival',{timeout:3200});
    await page.keyboard.press('Escape');
    await page.waitForSelector('.journey-arrival',{state:'detached',timeout:2800});
    await page.evaluate(other=>PP.JOURNEY[other](),other);
    await page.waitForTimeout(1700);
    const late=await page.evaluate(()=>!!document.querySelector('.journey-arrival'));
    if(late)await page.keyboard.press('Escape');
    else await page.evaluate(()=>PP.JOURNEY.fold());
    await page.waitForTimeout(340);
    const after=await page.evaluate(()=>({
      isle:PP.G.isle,hero:!!PP.isle.fpState(),pending:!!document.querySelector('.journey-arrival'),
      open:!!PP.G.save.settings.journeyOpen,mode:PP.G.save.settings.mode
    }));
    write('cancel.json',{late,after});
    if(after.isle||after.hero||after.pending||after.open||after.mode!=='mini')throw Error('已取消却进入世界 '+JSON.stringify(after));
  }
  const n=has('twice')?2:1;
  for(let i=0;i<n;i++){
    if(has('controls')){
      const btn=await entry(call);
      await btn.evaluate(el=>el.addEventListener('pointerdown',()=>coldWorld.open(true),{once:true,capture:true}));
      await btn.click({timeout:4600});
      await page.waitForFunction(k=>coldWorld.runs.length===k,i+1,{timeout:5000});
      if(has('walk'))await followMap(page);
    }else await page.evaluate(()=>coldWorld.open());
    await page.waitForFunction(()=>coldWorld.ready(),null,{polling:200,timeout:measure?187000:112000});
    if(i<n-1){
      await page.evaluate(()=>coldWorld.fold());
      await page.waitForFunction(()=>!PP.G.isle,null,{timeout:8000});
    }
  }
  const info=await page.evaluate(()=>{
    const gl=PP.g3.canvas()?.getContext('webgl2'),token=gl?.getExtension('WEBGL_debug_renderer_info');
    const driver=gl?.getParameter(token?.UNMASKED_RENDERER_WEBGL||gl.RENDERER);
    return {...coldWorld,driver,gl:gl?.getError(),load:performance.getEntriesByType('navigation')[0]?.loadEventEnd};
  });
  if(cpu){
    const {profile}=await cpu.send('Profiler.stop');write('open.cpuprofile',profile);
    await cpu.send('Profiler.disable');
  }
  write('scene.json',info);
  await page.screenshot({path:path.join(out,'last.jpg')});
  const results=info.runs.map(r=>{
    const frames=info.frames.filter(f=>f.k===r.k),use=frames.filter(f=>f.t>r.first+1000);
    const gaps=use.slice(1).map((f,i)=>f.t-use[i].t).sort((a,b)=>a-b);
    const ms=x=>x?Math.round(x-r.start):null;
    const long=info.spans.filter(v=>v[3]===r.k).sort((a,b)=>b[1]-a[1]).slice(0,7).map(v=>v[2]+' '+Math.round(v[1]));
    return {n:frames.length,trigger:Math.round(r.trigger),start:ms(r.live),first:ms(r.first),next:ms(r.present),
      full:ms(r.full),rail:ms(r.rail),peak:Math.round(gaps.at(-1)||0),p95:Math.round(gaps[Math.floor(.95*gaps.length)]||0),long};
  });
  write('result.json',results);
  console.log(JSON.stringify(results));
  if(measure&&results.some(r=>r.full>34000))throw Error('完整材质晚于 34 秒，保留实际首帧与收尾时间');
  if(info.gl||results.some(r=>!r.first||!r.full||r.n<5||has('walk')&&!r.rail))throw Error('展开、材质或步行未就绪');
  if(hold){
    const first=info.runs[0],marks=info.building.filter(([t])=>t>=first.start&&t<=first.first).map(([,k])=>k);
    const inline=info.spans.some(([t,,k])=>k==='fort'&&t>=first.start&&t<=first.first);
    if(!['built','released','stage','prepared'].every(k=>marks.includes(k))||
       ['failed','aborted','inline'].some(k=>marks.includes(k))||inline)
      throw Error('延迟交付的地形未复用，或重复建造城堡 '+JSON.stringify([...new Set(marks)]));
  }
  return {driver:info.driver,meta};
}
if(has('relaunch')&&!has('native'))throw Error('--relaunch 需配合 --native');
const relaunch=has('relaunch')&&((page,next)=>{out=next;return run(page);});
const task=has('native')?require('./playtest-world-native.cjs').nativeWorld(run,out,{width,height,relaunch}):
  runPlaytest(run,{viewport:{width,height},initialSettings:{mode:'mini',fpFull:false,fpDist:7,fpAdaptive:true,fpQ:'balanced'}});
task
  .catch(e=>{console.error(e);process.exitCode=1});
