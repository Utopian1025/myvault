// 真实主循环的帧间隔、CPU 提交和可选 GPU 计时，测量窗内不截图、不读像素、不等待提交完成。
// DESKTOPIA_GPU=1 node scripts/test-sky-budget.cjs 证据目录 [2200] [1280x720] [地点列表] [fixed|adaptive|both|windows|depth|edges]
// depth 在同一次 WebGL 任务里重复旧深度写入和新只读路径，逐像素比较，再交错计时。
// edges 在 depth 基础上再加入 18 次小幅转头与树梢风动，专查单个 MSAA 样本的漏画或误画。
// windows 以新存档的实际小窗口开始，点击漫游栏全屏再返回小窗。
// 仅在开发对照时令 DESKTOPIA_SKY_BASELINE 指向另外保存的三份可信渲染源码。
'use strict';
const {runPlaytest}=require('./playtest-browser.cjs');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const [out,duration='2200',size='1280x720',places='castle,under,metro,pier,sea,swim,beach,forest,antarctic',mode='fixed']=process.argv.slice(2);
const [width,height]=size.split('x').map(Number);
assert(out&&width>=400&&height>=300&&+duration>=1150&&['fixed','adaptive','both','windows','depth','edges'].includes(mode));
assert.equal(process.env.DESKTOPIA_GPU,'1');
fs.mkdirSync(out,{recursive:true});
const baseline=process.env.DESKTOPIA_SKY_BASELINE,root=baseline||path.resolve(__dirname,'../renderer/js');
const hash=name=>crypto.createHash('sha256').update(fs.readFileSync(path.join(root,name))).digest('hex');
const report={sources:Object.fromEntries(['groundTracks.js','isle3d.js','horizons.js'].map(n=>[n,hash(n)])),
  duration:+duration,size,mode,customSource:!!baseline,warnings:[],cases:[]};
const save=()=>fs.writeFileSync(path.join(out,'budget.json'),JSON.stringify(report,null,2));
async function setup(page){
  if(baseline)await page.route(/\/js\/(isle3d|groundTracks|horizons)\.js$/,r=>r.fulfill({path:path.join(root,path.basename(r.request().url()))}));
  if(mode==='depth'||mode==='edges'){
    const code=fs.readFileSync(path.join(root,'isle3d.js'),'utf8');
    const entry='if(covered&&!s.stream){';
    assert(code.includes(entry),'没有找到预绘深度复用入口');
    const source=code.replace(entry,'if(covered&&!s.stream&&!window.keepDepthWrite){window.depthTests++;');
    await page.route(/\/js\/isle3d\.js$/,r=>r.fulfill({body:source,contentType:'application/javascript; charset=utf-8'}));
  }
  page.on('console',m=>{if(m.type()==='warning'&&/GL_INVALID|context lost|world detail|first view|isle3d|incomplete framebuffer/i.test(m.text()))report.warnings.push(m.text().slice(0,280));});
  page.setDefaultTimeout(135000);
  await page.addInitScript(()=>{
    let seed=21588;
    Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    const Clock=Date,shift=+new Clock(2026,6,18,12,17)-Clock.now();
    window.Date=class extends Clock{constructor(...a){super(...(a.length?a:[Clock.now()+shift]));}static now(){return Clock.now()+shift;}};
  });
}
async function run(page){
  const js=(f,x)=>page.evaluate(f,x);
  report.boot=await js(async windowed=>{
    const P=PP,I=P.isle,G=P.g3,H=P.HORIZON,D=I.fpDebug,S=P.G.save.settings;
    if(window.petAPI||!G.init())throw Error('需在隔离的 WebGL2 试玩页执行');
    const gl=G.canvas().getContext('webgl2'),debug=gl.getExtension('WEBGL_debug_renderer_info');
    const driver=gl.getParameter(debug?.UNMASKED_RENDERER_WEBGL||gl.RENDERER);
    if(/swiftshader|warp|llvmpipe|software|basic render/i.test(driver))throw Error(driver);
    const timer=gl.getExtension('EXT_disjoint_timer_query_webgl2');
    const now=()=>performance.now(),round=n=>Math.round(n*100)/100;
    const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
    const pause=async ms=>{const t=now();do{await frame();}while(now()-t<ms);};
    const get=P.env.get;
    const climate=(hour,weather,season='summer')=>{
      S.weather=weather;S.seasonFix='spring';get();S.seasonFix=season;
      const e=get();
      if(e.weather.kind!==weather)throw Error('天气未生效 '+weather);
      const phase=hour>18.7?'night':hour>17.1?'dusk':'day';
      const date=new Date(2026,season==='winter'?0:6,18,0,Math.round(hour*60));
      const light=Math.max(0,Math.min(1,(18.9-hour)/1.8));
      const state={...e,date,holiday:null,season,time:{...e.time,phase,hour,light,rise:6,set:18}};
      P.env.get=()=>state;P.season=()=>season;
    };
    if(windowed){
      // 通用试玩夹具将全屏写为 true。仅在开局前移除该测试值，沿用实际默认布局。
      delete S.fpFull;
      if(S.fpBox||S.fpAdaptive===false||S.fpQ==='pixel')throw Error('需要默认小窗设置的全新隔离存档');
    }else Object.assign(S,{fpHands:true,fpKeysHide:true,fpFull:true,fpMouse:false,fpMap:false,fpQ:'fine',fpAdaptive:false,fpDist:0,isleBg:true,islePix:false});
    climate(13,'clear');
    let active=null,current=null,live=null,packet=null,first=null,complete=null,used=0;
    let cpuDraw=0,cpuUpload=0,cpuDynamics=0;
    // 同一次运行记录悬停查询的 CPU 调用时间和从发出到收到的墙钟时间。
    // 允许跨越多个绘制帧，面板、光标移出或切场的取消另计，不当成零毫秒返回。
    function countHover(g,report){
      const probes=report.signals=[];
      const start=g.draw,read=g.readHover,cancel=g.cancelHover;
      const snap=x=>Math.round(x*1000)/1000;
      let current=null;
      g.draw=function(s,o){
        if(!o.pickAt||!o.hover)return start.apply(this,arguments);
        const t=performance.now();
        const result=start.apply(this,arguments),a=performance.now();
        current={at:snap(t),draw:snap(a-t),used:0,max:0,sum:0};
        probes.push(current);
        if(result!=null){current.immediate=result;current=null;}
        return result;
      };
      g.readHover=function(){
        const a=performance.now(),x=read.apply(this,arguments),b=performance.now();
        if(current){
          current.used++;current.max=snap(Math.max(b-a,current.max));current.sum=snap(current.sum+b-a);
          if(x!=null){current.wait=snap(b-current.at);current.id=x;current=null;}
        }
        return x;
      };
      g.cancelHover=function(){
        if(current){current.cancel=snap(performance.now()-current.at);current=null;}
        return cancel.apply(this,arguments);
      };
    }
    const hoverReport={};countHover(G,hoverReport);
    const back=I.renderBack,front=I.renderFront,draw=G.draw,boot=now();
    G.draw=function(s,o){
      if(o.fp&&!o.mode&&!o.pickAt&&!o.scissor&&!o.occ&&!o.cutPass){live=o;packet=s;}
      const t=now(),value=draw.apply(this,arguments);
      cpuDraw+=now()-t;
      return value;
    };
    const upload=G.upload;
    G.upload=function(){
      const t=now(),value=upload.apply(this,arguments);
      cpuUpload+=now()-t;
      return value;
    };
    for(const builder of [P.DEST,P.FORT]){
      if(!builder?.dyn||Object.isFrozen(builder))continue;
      const dyn=builder.dyn;
      builder.dyn=function(){
        const t=now(),value=dyn.apply(this,arguments);
        cpuDynamics+=now()-t;
        return value;
      };
    }
    I.renderBack=function(ctx){
      const r=active,f=I.fpState();
      if(!f)return back.apply(this,arguments);
      let query=null;
      if(r){
        const e=(now()-r.start)/1000;
        f.yaw=r.yaw+.285*Math.sin(e*2.24);
        f.pitch=r.pitch+.069*Math.sin(e*1.67);
        if(timer&&r.sample&&r.rows.length%5===0){
          query=gl.createQuery();gl.beginQuery(timer.TIME_ELAPSED_EXT,query);
        }
      }
      live=current=null;cpuDraw=cpuUpload=cpuDynamics=0;
      const begin=now(),result=back.apply(this,arguments),end=now();
      if(query)gl.endQuery(timer.TIME_ELAPSED_EXT);
      if(live){
        used++;
        if(first===null)first=round(end-boot);
        if(complete===null&&G.worldStage()==='full')complete=round(end-boot);
        if(r){
          current={start:round(begin),cpuBack:round(end-begin),cpuFront:0,draw:round(cpuDraw),upload:round(cpuUpload),dynamics:round(cpuDynamics),w:live.w,h:live.h,msaa:!!live.msaa,
            tier:f._pace?.tier||0,full:!!S.fpFull,yaw:round(live.fp.yaw),pitch:round(live.fp.pitch),immersed:!!f.under,sun:round(live.day||0)};
          r.rows.push(current);
        }
      }
      if(query)r.probes.push({query,row:current});
      return result;
    };
    I.renderFront=function(ctx){
      if(!active||!current)return front.apply(this,arguments);
      const t=now(),result=front.apply(this,arguments);
      current.cpuFront=round(now()-t);
      return result;
    };
    const check=()=>{
      const f=I.fpState(),err=gl.getError();
      if(err||gl.isContextLost()||!f||f._herr||f._err)throw Error('渲染异常 '+[err,f?._herr,f?._err]);
    };
    P.setView('isle');I.sync();I.fpStart();
    while(first===null&&now()-boot<45000)await frame();
    check();if(first===null)throw Error('未画出第一帧');
    async function ready(){
      const before=used;
      if(!await G.fullWorld())throw Error('未能载入完整材质');
      while(complete===null&&now()-boot<141000)await frame();
      check();
      if(complete===null)throw Error('没有实际绘制完整材质');
      return {complete,previews:used-before,delta:round(complete-first),stage:G.worldStage()};
    }
    const pose=()=>{const f=I.fpState();return {...f.q,yaw:f.yaw,pitch:f.pitch,swim:!!f.swim,immersed:!!f.under};};
    async function stage({place,hour,weather,adaptive}){
      if(D.mapState())D.mapToggle();
      const base={under:null,castle:null,pier:'metro',swim:'sea'};
      const id=Object.hasOwn(base,place)?base[place]:place;
      if(id&&!P.DEST.LIST.includes(id))throw Error('未知地点 '+place);
      climate(hour,weather,place==='antarctic'||place==='snow'?'winter':'summer');
      S.fpAdaptive=adaptive;S.fpDist=0;
      await Promise.all([H.prepare(id).ready,P.ATLAS.warm(id,1).ready]);
      if((I.dest()||null)!==id){I.travel(id);D.rebuild();}
      const f=I.fpState(),q=f.q;
      f.keys.clear();f.mx=f.my=f.auto=f.mapGoal=null;f.freeMouse=false;
      const pos={
        under:[25,5,-12,1.16,-.33],swim:[9.6806,9.68946,-3.6411,-1.64784,-.083],
        pier:[35.96,24.88,place==='pier'?P.COVE.walkZ(35.96,24.88):0,-2.998,-.243]
      }[place];
      if(pos){
        const [u,v,z,yaw,pitch]=pos,water=place==='under'||place==='swim';
        Object.assign(q,{u,v,z,lv:1});
        Object.assign(f,{swim:water,under:water,pose:null,crouch:false,air:false,auto:null,vz:0,yaw,pitch,fade:0,_cam:null,_camT:null,camZ:null,eyeH:null,last:now()});
      }else{f.yaw=place==='castle'?Math.PI*.5:-Math.PI*.5;f.pitch=-.116;}
      const yaw=f.yaw,pitch=f.pitch;
      active={rows:[],probes:[],sample:false,start:now(),yaw,pitch};
      await pause(900);
      active=null;check();
      if((I.dest()||null)!==id)throw Error('地点发生改变 '+place);
      const detail=packet?.map(o=>o&&({v:o.count,glass:o.transparent,stream:!!o.stream}));
      const lights={rooms:(live?.rlights||[]).map(x=>[x.a,x.b,x.k]),bulbs:live?.bulbs||[],wide:live?.wideLights};
      return {pose:pose(),yaw,pitch,adaptive:S.fpAdaptive,stage:G.worldStage(),detail,lights};
    }
    const quant=(xs,r)=>{
      const a=xs.slice().sort((x,y)=>x-y);
      return a.length?round(a[Math.min(a.length-1,Math.floor(a.length*r))]):null;
    };
    const stats=xs=>({count:xs.length,p50:quant(xs,.5),p95:quant(xs,.95),peak:quant(xs,1),
      mean:xs.length?round(xs.reduce((a,b)=>a+b,0)/xs.length):null});
    async function sample({yaw,pitch,ms}){
      const f=I.fpState(),destination=I.dest();
      if(timer)gl.getParameter(timer.GPU_DISJOINT_EXT);
      const run=active={rows:[],probes:[],sample:true,start:now(),yaw,pitch};
      await pause(ms);
      active=null;
      const {rows,probes}=run;
      if(rows.length<6||f!==I.fpState()||I.dest()!==destination||G.worldStage()!=='full')throw Error('测量帧不足或场景改变');
      const after=pose(),finish=now();
      if(probes.length){
        while(!gl.getQueryParameter(probes.at(-1).query,gl.QUERY_RESULT_AVAILABLE)&&now()-finish<850)await frame();
        const disjoint=gl.getParameter(timer.GPU_DISJOINT_EXT);
        for(const {query,row} of probes){
          if(row&&!disjoint&&gl.getQueryParameter(query,gl.QUERY_RESULT_AVAILABLE)){
            const elapsed=gl.getQueryParameter(query,gl.QUERY_RESULT);
            if(elapsed>0)row.gpu=round(elapsed*1e-6);
          }
          gl.deleteQuery(query);
        }
      }
      check();
      const deltas=rows.slice(1).map((q,i)=>q.start-rows[i].start);
      const fps=round((rows.length-1)*1000/(rows.at(-1).start-rows[0].start));
      const coverage={};
      for(const q of rows){
        const tag=q.w+'x'+q.h+(q.msaa?' AA':'');
        coverage[tag]=(coverage[tag]||0)+1;
      }
      const signals=hoverReport.signals.filter(v=>v.at>=run.start&&v.at<=finish);
      return {signals,fps,coverage,frames:rows.length,after,interval:stats(deltas),
        cpu:stats(rows.map(q=>q.cpuBack+q.cpuFront)),draw:stats(rows.map(q=>q.draw)),upload:stats(rows.map(q=>q.upload)),dynamics:stats(rows.map(q=>q.dynamics)),gpu:stats(rows.filter(q=>q.gpu).map(q=>q.gpu)),
        probes:probes.length,stalls:deltas.filter(x=>x>100).length,rows};
    }
    async function compareDepth(angles){
      if(!packet||!live||G.worldStage()!=='full')throw Error('需要实际精细场景');
      // 在同一次脚本任务中重绘完全相同的提交包，不让玩家、相机、风和阴影时间继续走。
      const scenes=packet,view={...live,fp:{...live.fp}},w=gl.drawingBufferWidth,h=gl.drawingBufferHeight;
      const render=write=>{
        window.keepDepthWrite=write;
        draw.call(G,scenes,view);
      };
      const read=()=>{
        const pixels=new Uint8Array(w*h*4);
        gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
        return pixels;
      };
      const compare=(a,b)=>{
        let changed=0,peak=0,magnitude=0;const points=[];
        for(let i=0;i<a.length;i+=4){
          let n=0;
          for(let k=0;k<4;k++){
            const d=Math.abs(a[i+k]-b[i+k]);
            if(d){magnitude+=d;peak=Math.max(peak,d);n++;}
          }
          if(n){
            if(changed<12)points.push({x:(i/4)%w,y:h-1-Math.floor(i/(4*w)),a:[...a.subarray(i,i+4)],b:[...b.subarray(i,i+4)]});
            changed++;
          }
        }
        return {changed,peak,magnitude,points};
      };
      const measures=[];
      try{
        window.depthTests=0;
        const orig=performance.now;
        const frozen=orig.call(performance);
        try{
          performance.now=()=>frozen;
          render(true);
          const a=read(),oldCount=window.depthTests;
          render(false);
          const b=read(),newCount=window.depthTests-oldCount;
          const diff=compare(a,b);
          render(true);
          const control=compare(a,read());
          if(!newCount||oldCount)throw Error('深度复用对照组未切换');
          const sweep=[];
          if(angles){
            const {yaw,pitch}=view.fp,t=view.time;
            for(let j=0;j<angles;j++){
              view.fp.yaw=yaw+.0095*Math.sin(j*.355);
              view.fp.pitch=pitch+.002*Math.sin(j*.775);
              view.time=t+j*.117;
              render(true);
              const ref=read();
              render(false);
              const diff=compare(ref,read());
              sweep.push({yaw:view.fp.yaw,pitch:view.fp.pitch,time:view.time,diff});
            }
            view.fp.yaw=yaw;view.fp.pitch=pitch;view.time=t;
          }
          if(timer){
            gl.getParameter(timer.GPU_DISJOINT_EXT);
            for(let i=0;i<24;i++){
              const write=i%4===0||i%4===3;
              const query=gl.createQuery();
              gl.beginQuery(timer.TIME_ELAPSED_EXT,query);
              render(write);
              gl.endQuery(timer.TIME_ELAPSED_EXT);
              measures.push({write,query});
            }
            gl.flush();
          }
          window.keepDepthWrite=false;
          window.depthCheck={w,h,n:w*h,newCount,sweep,diff,control,msaa:!!view.msaa};
        }finally{performance.now=orig;}
        const cpuDone=now();
        const before=[],after=[];
        if(measures.length){
          while(!gl.getQueryParameter(measures.at(-1).query,gl.QUERY_RESULT_AVAILABLE)&&now()-cpuDone<2500)await frame();
          const disjoint=gl.getParameter(timer.GPU_DISJOINT_EXT);
          for(const {write,query} of measures){
            if(!disjoint&&gl.getQueryParameter(query,gl.QUERY_RESULT_AVAILABLE)){
              const ns=gl.getQueryParameter(query,gl.QUERY_RESULT);
              if(ns>0)(write?before:after).push(round(ns*1e-6));
            }
          }
        }
        check();
        return {...window.depthCheck,before,after,oldGPU:stats(before),newGPU:stats(after)};
      }finally{
        for(const {query} of measures)gl.deleteQuery(query);
        window.keepDepthWrite=false;
      }
    }
    window.skyBudget={stage,sample,ready,pose,compareDepth};
    return {driver,timer:!!timer,first,stage:G.worldStage(),pose:pose(),full:!!S.fpFull};
  },mode==='windows');
  save();
  await page.keyboard.down('ArrowRight');await page.waitForTimeout(340);await page.keyboard.up('ArrowRight');
  const after=await js(()=>skyBudget.pose());
  report.turn=after.yaw-report.boot.pose.yaw;
  assert(Math.abs(report.turn)>.01,'首屏没有响应真实键盘转身');
  report.ready=await js(()=>skyBudget.ready());
  console.log('PLAYTEST boot',report.boot.first,'ready',report.ready.complete,'turn',report.turn,'timer',report.boot.timer);
  save();
  const phases=[['day',13,'clear'],['night',22,'clear']];
  report.issues=[];
  for(const place of places.split(',')){
    const weatherSet=place==='metro'?[...phases,['storm',17.6,'storm']]:phases;
    const modes=mode==='windows'?['small','full','back']:mode==='both'?['fixed','adaptive']:[mode];
    const sizesByPhase=new Map();
    for(const format of modes)for(const [phase,hour,weather] of weatherSet){
      const adaptive=format!=='fixed'&&format!=='depth'&&format!=='edges';
      if(mode==='windows'&&phase==='day'){
        const target=format==='full';
        if(target!==await js(()=>!!PP.G.save.settings.fpFull)){
          const toggle=page.locator('button[data-a="full"]:visible');
          await toggle.click({timeout:5000});
          await page.waitForFunction(value=>!!PP.G.save.settings.fpFull===value,target,{timeout:5000});
        }
      }
      const id=place+'-'+phase+(mode==='windows'?'-'+format:adaptive?'-auto':'');
      const start=await js(o=>skyBudget.stage(o),{place,hour,weather,adaptive});
      assert.equal(start.stage,'full');
      await page.screenshot({path:path.join(out,id+'.jpg'),type:'jpeg',quality:94});
      await page.waitForTimeout(260);
      if(mode==='depth'||mode==='edges'){
        const record=await js(n=>skyBudget.compareDepth(n),mode==='edges'?18:0);
        if(record.diff.changed||record.control.changed||record.sweep.some(q=>q.diff.changed))report.issues.push(id+' 图像不一致');
        report.cases.push({id,start,...record});
        console.log('PLAYTEST',id,'diff',record.diff.changed,'control',record.control.changed,'p50 GPU',record.oldGPU.p50,record.newGPU.p50);
        save();continue;
      }
      const {rows,...record}=await js(o=>skyBudget.sample(o),{yaw:start.yaw,pitch:start.pitch,ms:+duration});
      if(['under','swim'].includes(place)&&rows.some(q=>!q.immersed))report.issues.push(id+' 水下机位露出水面');
      const sizes=Object.keys(record.coverage);
      if(mode==='windows'){
        const area=Math.round(rows[0].w*rows[0].h);
        if(rows.some(row=>row.full!==(format==='full')||!row.msaa))report.issues.push(id+' 画幅或抗锯齿错位');
        if(format==='small')sizesByPhase.set(phase,area);
        if(format==='full'&&area<=sizesByPhase.get(phase))report.issues.push(id+' 全屏实际像素没有增加');
        if(format==='back'&&phase==='day'&&area!==sizesByPhase.get(phase))report.issues.push(id+' 恢复小窗后初始像素改变');
      }
      if(!adaptive&&sizes.length!==1)report.issues.push(id+' 固定模式分辨率变化');
      report.cases.push({id,start,...record});
      fs.writeFileSync(path.join(out,id+'.json'),JSON.stringify(rows,null,2));
      console.log('PLAYTEST',id,record.fps,record.interval.p95,record.cpu.p50,record.gpu.p50,record.stalls,sizes.join(','));
      save();
    }
  }
  assert.deepEqual(report.issues,[]);
  assert.deepEqual(report.warnings,[]);
  return {gpu:report.boot.driver,timer:report.boot.timer,first:report.boot.first,full:report.ready.complete,tests:report.cases.length};
}
runPlaytest(run,{nativeGPU:true,setup,viewport:{width,height}}).catch(e=>{console.error(e);process.exitCode=1;}).finally(save);
