// node scripts/test-coast-arrival.cjs OUT [--abort-rail] [--band|--band-only] [--dest=brook] [--rain] [--trial=临时副本目录]
// 走正式展开、取消、收回与重开入口，记录临时图集与实际 GL 上传。没有渲染时不推动主循环。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {runPlaytest}=require('./playtest-browser.cjs');
const dir=process.argv[2],abort=process.argv.includes('--abort-rail');
const justBand=process.argv.includes('--band-only');
const dest=process.argv.find(x=>x.startsWith('--dest='))?.slice(7)||null,band=justBand||process.argv.includes('--band');
if(dest)assert(/^[a-z][a-z0-9]*$/.test(dest));
fs.mkdirSync(dir,{recursive:true});
// 对照试验只在临时页面替换明确指定的渲染实现，留档此次使用了哪些副本。
const trial=process.argv.find(x=>x.startsWith('--trial='))?.slice(8),overrides=[];
const options={
  viewport:{width:1056,height:702},nativeGPU:true,initialSettings:{mode:'mini',dest,isle:false,journeyOpen:false,fpMap:true,fpFull:true,fpKeysHide:true,weather:process.argv.includes('--rain')?'rain':'clear',seasonFix:'summer'},
  setup:async page=>{
    if(trial){
      for(const name of ['tidewater','isle3d','contact3d','pets3dm','island','dio','crownInk']){
        const file=path.join(trial,name+'.js');
        if(!fs.existsSync(file))continue;
        const body=fs.readFileSync(file,'utf8');
        await page.route('**/js/'+name+'.js*',r=>{overrides.push(name);return r.fulfill({body,contentType:'application/javascript'});});
      }
    }
    return install(page);
  }
};
function install(page){
  return page.addInitScript(()=>{
    const Native=Date,delta=+new Native(2026,5,22,13,30)-Native.now();
    window.Date=class extends Native{constructor(...a){super(...(a.length?a:[Native.now()+delta]));}static now(){return Native.now()+delta;}};
    const time=()=>Math.round(performance.now()*10)/10;
    const record=window.inkQA={threads:[],railThreads:[],reservation:[],coasts:[],landings:[],copies:[],maps:[],tasks:[],transfers:[],home:[],room:[],filters:[]};
    const images=HTMLImageElement.prototype,src=Object.getOwnPropertyDescriptor(images,'src');
    Object.defineProperty(images,'src',{...src,set(value){
      if(value&&window.PP?.ROOM_INK===value){
        const sample={start:time()};record.room.push(sample);
        this.addEventListener('load',()=>{
          sample.loaded=time();sample.width=this.naturalWidth;sample.height=this.naturalHeight;
        },{once:true});
        src.set.call(this,value);sample.after=time();
      }else src.set.call(this,value);
    }});
    const originalBoard=HTMLCanvasElement.prototype.getContext,bitmap=window.createImageBitmap;
    const strips=new WeakMap();
    record.sheet=[];
    HTMLCanvasElement.prototype.getContext=function(k,...args){
      if(k==='2d'&&this.width===256&&this.height===6144&&!strips.has(this)){
        const strip={start:time()};strips.set(this,strip);record.sheet.push(strip);
      }
      return originalBoard.call(this,k,...args);
    };
    if(bitmap)window.createImageBitmap=function(source,...args){
      const probe=strips.get(source);
      if(!probe)return bitmap.call(this,source,...args);
      probe.read=time();
      const promise=bitmap.call(this,source,...args);probe.submitted=time();
      promise.then(()=>probe.received=time(),()=>{probe.failed=true;});
      return promise;
    };
    const real=window.Worker;
    window.addEventListener('error',e=>{if(!record.error)record.error=String(e.error?.stack||e.message);});
    const report=console.error;
    console.error=function(...msg){
      record.error??=msg.map(x=>String(x?.stack||x)).join(' ').slice(0,1300);return report.apply(this,msg);
    };
    window.Worker=class extends real{
      constructor(url,o){
        super(url,o);
        if(o?.name==='Desktopia fauna'){
          this.animals={start:time(),received:0};
          (record.fauna??=[]).push(this.animals);
          this.addEventListener('message',ev=>{if(ev.data.model)this.animals.received++;});
        }else if(o?.name==='Desktopia grove'||o?.name==='Desktopia tideway'){
          this.ink={started:time()};
          if(o.name==='Desktopia tideway')this.ink.jobs=[];
          (o.name==='Desktopia grove'?record.threads:record.railThreads).push(this.ink);
        }
      }
      postMessage(message,...args){
        this.ink?.jobs?.push(message?.key);
        if(this.animals){
          this.animals.jobs=message.jobs?.length;
          this.animals.species=message.actors?.map(v=>v.species);
        }
        return super.postMessage(message,...args);
      }
      terminate(){
        if(this.ink)this.ink.stopped=time();
        if(this.animals)this.animals.stop=time();
        return super.terminate();
      }
    };
    const api=WebGL2RenderingContext.prototype,upload=api.texSubImage3D,plane=api.texImage2D;
    record.grains=[];
    api.texImage2D=function(...args){
      if(args.length===9&&args[3]===args[4]&&(args[3]===768||args[3]===384)&&args[8]?.byteLength===args[3]*args[3]*4&&
        new Error().stack?.includes('swardInk.js'))record.grains.push({at:time(),bytes:args[8].byteLength});
      return plane.apply(this,args);
    };
    const extension=api.getExtension,limit=api.getParameter;
    api.getExtension=function(name){
      const start=time(),result=extension.call(this,name);
      if(name==='EXT_texture_filter_anisotropic')record.filters.push({name,at:start,after:time()});
      return result;
    };
    api.getParameter=function(key){
      const start=time(),result=limit.call(this,key);
      if(key===0x84ff)record.filters.push({name:'maxAnisotropy',at:start,after:time(),value:result});
      return result;
    };
    api.texSubImage3D=function(...args){
      if(args[0]===this.TEXTURE_2D_ARRAY&&args[5]===256&&args[6]===256){
        const q={z:args[4],n:args[7],bytes:args[10]?.byteLength,at:time(),from:new Error().stack?.split('\n').slice(2,10)};
        record.copies.push(q);
        const value=upload.apply(this,args);q.done=time();return value;
      }
      return upload.apply(this,args);
    };
  });
}
runPlaytest(async page=>{
  const js=(f,v)=>page.evaluate(f,v),capture=name=>page.screenshot({path:path.join(dir,name+'.jpg'),quality:93});
  const save=async()=>{
    const data=await js(()=>window.inkQA);data.overrides=overrides;
    fs.writeFileSync(path.join(dir,'usage.json'),JSON.stringify(data,null,2));
    return data;
  };
  const wait=(test,v)=>page.waitForFunction(test,v,{polling:80,timeout:130000});
  try{
    await js(()=>{
      const P=PP,q=inkQA,source=P.CROWN_INK,{prepare,prepareHome,take}=source;
      const seen=new WeakSet(),time=()=>Math.round(performance.now()*10)/10;
      // 只采第一批正常站位的画面，排除指向拾取和传送门离屏画面。
      const frames=q.frames=[],shore=q.shore=[],release=q.release=[];
      const undo=[],slow=q.slow=[],totals=q.totals={};
      function watch(where,keys,label){
        if(!where)return;
        for(const key of keys.split(' ')){
          const fn=where[key],tag=label+'.'+key;
          if(typeof fn!=='function'||Object.getOwnPropertyDescriptor(where,key)?.writable===false)continue;
          const sample=totals[tag]={ms:0,n:0,max:0};
          where[key]=function(...args){
            if(!q.probe)return fn.apply(this,args);
            const t=performance.now(),value=fn.apply(this,args),ms=performance.now()-t;
            sample.ms+=ms;sample.n++;sample.max=Math.max(sample.max,ms);
            if(ms>=3)slow.push({f:frames.length,tag,t,ms,n:args[0]?.length,token:typeof args[0]==='number'?args[0]:undefined,
              from:ms>=15&&label==='GL'?new Error().stack?.split('\n').slice(2,6):undefined});
            return value;
          };
          undo.push(()=>{where[key]=fn;});
        }
      }
      watch(WebGL2RenderingContext.prototype,'getProgramParameter getShaderParameter getParameter getExtension checkFramebufferStatus bufferData bufferSubData texImage2D texSubImage2D texImage3D texSubImage3D readPixels useProgram createProgram createShader compileShader linkProgram flush drawElements getUniformLocation','GL');
      watch(CanvasRenderingContext2D.prototype,'drawImage getImageData putImageData','2D');
      watch(P.g3,'upload beginItem update primeWorld primeDiorama ok','G');
      watch(P.DIO?.World?.prototype,'terrain','W');
      watch(P.SKIFF3D,'moored build','SKIFF');
      for(const id of ['AQUA','BIOME','WILDLANDS3D','PET3DM','CASTLE','FORT','TREE','CITY','BOTANY','WEATHER3D','DEW_HOUSE','DEW_KEEPER_ART'])watch(P[id],'drawFrogPad character avatar swimWake fauna waterStock warm putWater mesh make spawn avatarMesh wild','fauna-'+id);
      watch(P.DEST,'dyn','DEST');
      watch(P.FORT,'dyn','FORT');
      watch(P.PET3DM,'put','PET');
      watch(P.PROTAGONIST,'make','hero');
      for(const id of ['SKYLANDS','TIDEWATER','HORIZON','CROWN_INK','SWARD_INK','MOORING','WEATHER3D'])watch(P[id],'bind draw dyn get',id);
      const draw=P.g3.draw,track=P.TIDE_TRACK.shore;
      const R=P.TIDE_TRACK,reserve=R.reserve;
      R.reserve=(base,point)=>{
        const claim=reserve(base,point),record={base:base?.key,point:{...point},taken:!!claim,at:time()};
        q.reservation.push(record);
        if(!claim)return;
        return keep=>{
          Object.assign(record,{atEnd:time(),keep:!!keep,ready:R.stats.live,done:R.worker.received});
          claim(keep);record.left=R.stats.live;
        };
      };
      P.TIDE_TRACK.shore=function(...args){
        const batch=args[0],n=batch.length;
        const start=time(),out=track(...args);
        if(shore.length<6){
          shore.push([start,time()]);
          const items=batch.slice(n),cars=items.filter(x=>x.roof).map(x=>x.serial);
          q.coasts.push({cars,parts:items.filter(x=>x.serial&&x.count>2400).map(x=>x.serial),live:R.stats.live,
            received:R.worker.received,errors:R.worker.errors});
        }
        return out;
      };
      P.g3.draw=function(list,o){
        if(o?.diorama)(q.backdrop??=[]).push({solid:o.solid,lit:o.lit,mode:o.mode,at:time()});
        if(!o?.fp||o.occ||o.pickAt||o.mode||o.cutPass||o.portTarget)return draw(list,o);
        const start=time(),out=draw(list,o);
        frames.push([start,time()]);
        const end=release[frames.length-1]={after:time(),rain:o.rain||0,stage:P.g3.worldStage()};
        setTimeout(()=>{end.yield=time();},0);
        requestAnimationFrame(()=>{end.next=time();});
        if(frames.length>=6){q.probe=false;P.g3.draw=draw;P.TIDE_TRACK.shore=track;for(const restore of undo)restore();}
        return out;
      };
      const snapshot=window.atInkStep=label=>q.maps.push({label,at:time(),fp:P.isle.fpOn(),mode:P.curView(),
        threads:q.threads.length,busy:q.threads.filter(w=>!w.stopped).length,tasks:q.tasks.length,uploads:q.copies.length,stage:P.g3.worldStage()});
      source.prepare=(...args)=>{
        const start=time(),job=prepare(...args);
        if(job&&!seen.has(job)){
          seen.add(job);
          const t={start,end:time()};q.tasks.push(t);
          job.then(ok=>{t.success=ok;t.settled=time();});
        }
        return job;
      };
      source.prepareHome=(...args)=>{
        const at=time(),ok=prepareHome(...args);
        q.home.push({at,ok,end:time()});
        return ok;
      };
      source.take=(g,k)=>{
        const v=take(g,k);
        q.transfers.push({at:time(),k,bytes:v?.pixels?.byteLength||0});
        return v;
      };
      P.G.save.flags.journalWelcome=1;
      snapshot('desktop');
      P.ATLAS.warm(null,1);P.ATLAS.warm(null,2);
    });
    await page.waitForTimeout(510);
    const prepared=await js(()=>{atInkStep('atlas-only');return inkQA;});
    assert.equal(prepared.maps[0].mode,'top');
    assert.equal(prepared.railThreads.length,0,'预读地图不应准备铁道');
    assert(!prepared.fauna?.length,'极简待机或预读地图不应准备野生居民');
    assert.equal(prepared.threads.length,0,'极简或地图预读不应展开岛屿贴图');
    assert.equal(prepared.room.length,0,'极简或地图预读不应解码室内图案');
    assert.equal(prepared.copies.length,0,'桌面不应上传冠层');
    if(band){
      // 小景由玩家明确选择。只用实体时不应为这张小图准备整个 3D 树冠或房间。
      await js(probe=>{
        inkQA.probe=probe;atInkStep('band-start');
        PP.setView('band',true);atInkStep('band-switch');
      },justBand);
      await page.waitForTimeout(430);
      await js(probe=>{
        if(probe){
          inkQA.probe=false;
          const gl=PP.g3.canvas().getContext('webgl2');
          inkQA.gpu=gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL||gl.RENDERER);
          if(gl.getError()||gl.isContextLost())throw Error('小景绘制后 GL 状态异常');
        }
        atInkStep('band-ready');
      },justBand);
      const pre=await save();
      assert.equal(pre.maps.at(-1).mode,'band');
      assert(!pre.maps.at(-1).fp,'点击独立小景不应进入角色视角');
      assert(!pre.threads.length&&!pre.railThreads.length&&!pre.fauna?.length,'小景不应主动准备完整世界');
      assert(pre.backdrop?.length>=3&&pre.backdrop.every(v=>v.solid),'未创建实面小景');
      assert(!pre.copies.length&&!pre.grains.length&&!pre.room.length,'实面小景不该触发主岛贴图');
      await capture('diorama');
      if(justBand){
        if(pre.error)throw Error(pre.error);
        if(trial)assert(overrides.length>0,'没有载入试验替换文件');
        assert(pre.gpu&&!/swiftshader|software|llvmpipe|warp/i.test(pre.gpu));
        assert(!pre.maps.some(v=>v.stage!=='idle'),'小景触发了三维场景准备');
        return {gpu:pre.gpu,backdrop:pre.backdrop,shader:pre.totals['GL.getProgramParameter'],
          terrain:pre.totals['W.terrain'],switchMs:pre.maps.find(v=>v.label==='band-switch').at-pre.maps.find(v=>v.label==='band-start').at};
      }
    }
    await js(()=>new Promise(resolve=>{
      PP.JOURNEY.expand();
      requestAnimationFrame(()=>{
        atInkStep('prepare');
        inkQA.dismiss=PP.JOURNEY.dismiss();
        atInkStep('cancel');resolve();
      });
    }));
    await page.waitForTimeout(160);
    const clean=await save();
    assert(clean.dismiss&&clean.threads.length===1&&clean.threads[0].stopped&&!clean.tasks[0].success);
    assert(!clean.copies.length,'准备中取消不应把临时纹理传给显卡');
    if(abort){
      await js(()=>PP.JOURNEY.expand());
      await wait(()=>PP.TIDE_TRACK.stats.live>0||PP.isle.fpOn());
      await js(()=>{
        if(PP.isle.fpOn())throw Error('未在进入前捕获站线取消');
        atInkStep('stop-rail');
        if(!PP.JOURNEY.dismiss())throw Error('启程签未取消');
      });
      await page.waitForTimeout(160);
      const stopped=await save();
      assert(stopped.railThreads.length===1&&stopped.railThreads[0].stopped,'取消后还在备车');
      assert(stopped.reservation[0].ready>0&&!stopped.reservation[0].keep&&stopped.reservation[0].left===0,'已传了一部分的岸景没有回收');
      assert.equal(stopped.copies.length,0);
      if(dest)assert(stopped.fauna?.length===1&&stopped.fauna[0].stop,'临时居民在取消之后仍然建模');
    }
    const inkJobs=abort?3:2,inkReady=abort?2:1;
    for(let k=1;k<=2;k++){
      await js(i=>{if(i===1)inkQA.probe=true;atInkStep('opening-'+i);PP.JOURNEY.expand();},k);
      await wait(()=>inkQA.error||!PP.JOURNEY.busy()&&PP.isle.fpOn()&&inkQA.copies.some(c=>c.z===25&&c.n===4));
      const problem=await js(()=>inkQA.error);
      if(problem)throw Error(problem);
      if(k===1){
        await page.waitForFunction(()=>inkQA.error||inkQA.frames.length>=6,null,{timeout:4600});
        const issue=await js(()=>inkQA.error);if(issue)throw Error(issue);
      }
      await js(i=>{atInkStep('open-'+i);const gl=PP.g3.canvas().getContext('webgl2');
        const f=PP.isle.fpState();
        inkQA.landings.push({dest:PP.isle.dest(),u:f.q.u,v:f.q.v,z:f.q.z,lv:f.q.lv,yaw:f.yaw,pitch:f.pitch});
        inkQA.gpu=gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL||gl.RENDERER);
        if(gl.getError()||gl.isContextLost())throw Error('贴图上传后 GL 状态异常');
      },k);
      if(k===1){
        await page.waitForTimeout(380);
        await capture(dest||'home');
        if(dest){
          await js(()=>PP.isle.fpDebug.mapToggle());
          await wait(()=>!!PP.isle.fpDebug.mapState()?.r);
          await capture('island-chart');
          await js(()=>PP.isle.fpDebug.mapToggle());
        }else{
          await js(()=>PP.isle.fpDebug.mapToggle());
          for(const level of [1,2,1]){
            await wait(v=>PP.isle.fpDebug.mapState()?.tabs?.some(t=>t[4]===v),level);
            await js(v=>{
              const D=PP.isle.fpDebug,t=D.mapState().tabs.find(t=>t[4]===v);
              D.mapClick(t[0]+t[2]/2,t[1]+t[3]/2);
            },level);
            await wait(v=>PP.isle.fpDebug.mapState()?.lv===v&&!!PP.isle.fpDebug.mapState().r,level);
            await js(v=>atInkStep('map-'+v),level);
            if(level===2)await capture('upstairs');
          }
          await js(()=>PP.isle.fpDebug.mapToggle());
        }
      }else{
        await js(async()=>{
          if(!await PP.g3.fullWorld()||!await PP.g3.fullWorld())throw Error('精细材质没有就绪');
          atInkStep('full-world-repeat');
        });
        await capture('return');
      }
      await js(()=>PP.JOURNEY.fold());
      await wait(()=>!PP.isle.fpOn()&&!PP.JOURNEY.busy());
      await js(i=>atInkStep('fold-'+i),k);
    }
    const q=await save();
    if(trial)assert(overrides.length>0,'没有载入试验替换文件');
    assert(q.gpu&&!/swiftshader|software|llvmpipe|warp/i.test(q.gpu));
    assert.equal(q.filters.filter(t=>t.name==='EXT_texture_filter_anisotropic').length,1,'地面和树冠重复查询同一扩展');
    assert(q.filters.filter(t=>t.name==='maxAnisotropy').length<=1,'纹理上限只取一次');
    assert.equal(q.threads.length,inkJobs,'二次进入不应新建贴图线程');
    assert(q.threads.every(w=>w.stopped),'还有空转的贴图线程');
    assert.equal(q.tasks.filter(t=>t.success).length,inkReady,'只消费一套贴图');
    assert.equal(q.copies.filter(c=>c.z===0&&c.n===24&&c.bytes===6291456).length,1,'树冠或草簇重复上传');
    assert.equal(q.copies.filter(c=>c.z===25&&c.n===4).length,1,'家具图案未复用');
    assert.equal(q.room.length,1,'房间图样不应重复解码');
    assert(q.room[0].width===256&&q.room[0].height===1024,'室内四块原图尺寸不符');
    if(!dest)assert(q.home.some(h=>h.ok),'主岛没有预取家具图案');
    assert.deepEqual(q.grains.map(t=>t.bytes).sort((a,b)=>a-b),[589824,2359296],'土与砾只能由临时图集或小景各上传一次');
    assert.deepEqual(q.transfers.map(t=>t.bytes).sort((a,b)=>a-b),[589824,2359296]);
    assert(q.railThreads.every(w=>w.stopped),'收起后还有站线线程');
    assert(q.reservation.some(r=>r.keep&&r.ready>0),'没有实际预备岛岸');
    assert(!q.coasts.some(v=>v.errors),'站线建模器出错');
    if(q.fauna)assert(q.fauna.every(v=>v.stop),'收起后还有野生动物模型在准备');
    if(dest){
      const start=q.maps.find(v=>v.label==='opening-1').at,end=q.maps.find(v=>v.label==='open-1').at;
      const calls=q.fauna?.filter(v=>v.start>=start&&v.start<end);
      assert.equal(calls?.length,1,'站位、主角和返程门重复调用野生居民建模');
      assert(calls[0].start<q.reservation.find(r=>r.keep).atEnd,'实际进场后才预备动物');
      assert(calls[0].received===calls[0].jobs&&calls[0].received>0,'没有接收整套动作');
    }
    assert(q.coasts.length===6&&q.coasts.every(v=>v.cars.length===q.coasts[0].cars.length),'前六帧列车数量突变');
    for(const v of q.coasts)assert.deepEqual(v.parts,q.coasts[0].parts,'入场前六帧有整块岸景替换');
    for(const a of q.landings){
      const b=q.landings[0];
      assert.equal(a.dest,dest,'去向发生了变化');
      assert(Math.hypot(a.u-b.u,a.v-b.v,a.z-b.z)<.025&&a.lv===b.lv,'收回重开后站位不同');
    }
    return {threads:q.threads,uploads:q.copies,steps:q.maps.length,reservation:q.reservation};
  }finally{await save().catch(()=>{});}
},options).catch(e=>{console.error(e);process.exitCode=1;});
