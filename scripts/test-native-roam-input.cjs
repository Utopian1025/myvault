// 真实 Electron 引导、按键、松手与视角切换。自造 QA 档，绝不聚焦或截取用户桌面。
// DESKTOPIA_DEV_EXE=<electron> 或 DESKTOPIA_TEST_EXE=<PixelNest.exe>
// node scripts/test-native-roam-input.cjs <证据目录> [--baseline] [--hedgehog] [--compact] [--entry [--profile] [--proof] [--snow] | --fresh]
'use strict';
const pollPage=require('./native-poll.cjs');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {_electron}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const dev=process.env.DESKTOPIA_DEV_EXE,root=path.resolve(__dirname,'..');
const exe=dev||process.env.DESKTOPIA_TEST_EXE||path.join(root,'dist/win-unpacked/PixelNest.exe');
const baseline=process.argv.includes('--baseline'),hedgehog=process.argv.includes('--hedgehog');
const out=path.resolve(process.argv[2]||fs.mkdtempSync(path.join(os.tmpdir(),'roam-evidence-')));
fs.mkdirSync(out,{recursive:true});
const dir=fs.mkdtempSync(path.join(out,'roam-')),home=path.join(dir,'PixelNest'),file=path.join(home,'save.json');
const profile={v:1,savedAt:Date.now(),settings:{guideVersion:'0.44.0',isle:false,mode:'mini',mainId:'qa',
  sound:false,quiet:false,sleepMode:{on:false},ambient:false,weather:process.argv.includes('--snow')?'snow':'clear',autoQuiet:false},
  pets:[{id:'qa',name:'试验',born:Date.now(),species:hedgehog?'hedgehog':'cat',coat:hedgehog?'brown':'orange',wild:false,
    traits:{},needs:{},affection:5,trust:50,rel:{},stats:{pets:0,pokes:0,feeds:0,gifts:0,fetch:0,tricks:0},memories:[],adapt:Array(24).fill(0)}],
  flags:{welcomed:1,onboard:9,journalWelcome:1}};
const compact=process.argv.includes('--compact'),entry=process.argv.includes('--entry'),fresh=process.argv.includes('--fresh');
if(fresh)assert(!entry&&!compact&&!hedgehog,'首开回归使用真实新档，不与预置档选项组合');
if(compact)profile.settings.fpBox={cx:.5,cy:.5,size:277};
if(entry)profile.settings.guideVersion=require('../package.json').version;
fs.mkdirSync(home);if(!fresh)fs.writeFileSync(file,JSON.stringify(profile));
const report={baseline,hedgehog,compact,entry,fresh,platform:process.platform,passes:[],failures:[],steps:[],errors:[]};
function save(){fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));}
function expect(s,test){report[test?'passes':'failures'].push(s);if(!test)console.warn('未通过',s);}
async function check(){
  const app=await _electron.launch({executablePath:exe,args:['--mute-audio',...(dev?[root]:[])],
    env:{...process.env,DESKTOPIA_QA_DIR:dir},timeout:100000});
  try{
    const page=await app.firstWindow();
    await page.waitForLoadState('domcontentloaded');
    page.on('pageerror',e=>report.errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error')report.errors.push(m.text().slice(0,260));});
    const poll=(fn,timeout=20000)=>pollPage(page,fn,null,{polling:80,timeout});
    await poll(()=>window.PP?.started&&PP.APP_VERSION,50000);
    const rt=report.runtime=await app.evaluate(({app,BrowserWindow})=>{
      const w=BrowserWindow.getAllWindows()[0],hidden=!w.isVisible();
      if(hidden){
        w.setOpacity(0);w.setIgnoreMouseEvents(true);w.setFocusable(false);
        w.setIgnoreMouseEvents=()=>{};w.qaFocusRequests=0;w.focus=()=>{w.qaFocusRequests++;};
        w.webContents.setBackgroundThrottling(false);w.showInactive();
      }
      return {hidden,packaged:app.isPackaged,version:app.getVersion(),dir:app.getPath('userData')};
    });
    assert(rt.hidden&&rt.packaged===!dev);
    assert.equal(fs.realpathSync(rt.dir),fs.realpathSync(home));
    await poll(()=>!document.hidden);
    const click=s=>page.locator(s).evaluate(el=>el.click());
    const press=k=>page.keyboard.press(k),down=k=>page.keyboard.down(k),up=k=>page.keyboard.up(k),wait=t=>page.waitForTimeout(t);
    async function shot(name,selector){
      const region=await page.evaluate(s=>{
        const r=s?document.querySelector(s).getBoundingClientRect():PP.isle.rect();
        const x=Math.max(0,Math.floor(s?r.x:r.vx0)),y=Math.max(0,Math.floor(s?r.y:r.vy0));
        return {x,y,width:Math.min(innerWidth-x,Math.ceil(s?r.width:r.vw)),height:Math.min(innerHeight-y,Math.ceil(s?r.height:r.vh))};
      },selector||'');
      await page.evaluate(async()=>{await document.fonts.ready;for(let i=0;i<5;i++)await new Promise(requestAnimationFrame);});
      await wait(250);
      const jpg=await app.evaluate(async({BrowserWindow},r)=>{
        const img=await BrowserWindow.getAllWindows()[0].webContents.capturePage(r);
        return img.toJPEG(94).toString('base64');
      },region);
      fs.writeFileSync(path.join(out,name+'.jpg'),Buffer.from(jpg,'base64'));
    }
    if(entry){
      const world=()=>poll(()=>PP.isle.fpOn()&&!PP.JOURNEY.busy()&&!PP.WORLD_WINDOW.transition()&&!PP.WORLD_WINDOW.spherical(),140000);
      const ball=()=>poll(()=>PP.isle.fpOn()&&!PP.WORLD_WINDOW.transition()&&PP.WORLD_WINDOW.spherical(),20000);
      const shape=async name=>{
        const r=await page.evaluate(()=>{
          const s=PP.isle.fpState();
          return {at:performance.now(),focus:document.hasFocus(),hidden:document.hidden,loading:PP.JOURNEY.busy(),transit:!!PP.WORLD_WINDOW.transition(),
            guide:PP.GUIDE.active(),overlay:PP.ui.modalOpen(),keys:[...(s?.keys||[])].sort().join(','),ready:!!s,
            u:s?.q.u,v:s?.q.v,rate:s?.stride?.rate};
        });
        report.steps.push({name,...r});save();return r;
      };
      const open=()=>page.evaluate(()=>{if(window.qaEntry)qaEntry.request=performance.now();PP.menuRun('expand');});
      const fold=async()=>{await page.evaluate(()=>{PP.JOURNEY.planet();});await ball();};
      const profileFrame=process.argv.includes('--profile'),probeFrames=process.argv.includes('--proof');
      if(probeFrames)await page.evaluate(()=>{
        // 在真实画布首个步进帧上截取视窗内部。测试读取使 GPU 同步，故只用于验画面，不用于计时。
        const canvas=document.createElement('canvas');
        const ctx=canvas.getContext('2d',{willReadFrequently:true});
        window.qaFirstScreens=[];
        window.qaCaptureWorld=(warm=false)=>{
          if(qaFirstScreens.filter(f=>f.warm===warm).length>=3)return;
          const stage=document.getElementById('stage'),r=PP.isle.rect();
          if(!stage||!r?.vw||!r?.vh)return;
          const sx=stage.width/PP.G.W,sy=stage.height/PP.G.H;
          canvas.width=Math.min(512,Math.ceil(r.vw*sx));canvas.height=Math.min(512,Math.ceil(r.vh*sy));
          ctx.drawImage(stage,r.vx0*sx,r.vy0*sy,r.vw*sx,r.vh*sy,0,0,canvas.width,canvas.height);
          const pixels=ctx.getImageData(0,0,canvas.width,canvas.height).data;
          let seen=0,bright=0;
          for(let i=0;i<pixels.length;i+=4){
            if(pixels[i+3]>160&&pixels[i]+pixels[i+1]+pixels[i+2]>24)seen++;
            if(pixels[i]+pixels[i+1]+pixels[i+2]>116)bright++;
          }
          const n=pixels.length/4;
          qaFirstScreens.push({warm,stage:PP.g3.worldStage(),seen:seen/n,bright:bright/n,
            weather:PP.env.weather?.().kind||PP.G.save.settings.weather,body:canvas.toDataURL('image/jpeg',.94).split(',')[1]});
        };
      });
      const checkScreens=async warm=>{
        if(!probeFrames)return;
        const frames=await page.evaluate(w=>qaFirstScreens.filter(f=>f.warm===w),warm);
        const mode=warm?'warm':'cold';
        (report.firstScreens||={})[mode]=frames.map(({body,...data},i)=>{
          fs.writeFileSync(path.join(out,mode+'-first-'+(i+1)+'.jpg'),Buffer.from(body,'base64'));return data;
        });
        expect(mode+' 首三帧显示了实际世界',frames.length===3&&frames.every(f=>f.seen>.8&&f.bright>.08));
      };
      await page.evaluate(profiling=>{
        window.qaHints=[];
        const q=window.qaEntry={start:null,frames:[],busy:[]};
        // 交权与真正迈步分开计时。仅观察 RAF、实钟和长任务，不代跑、不覆盖调度器。
        function sample(phase){
          const f=PP.isle.fpState();
          if(!f)return;
          const t=performance.now();
          if(!q.start)q.start={t,u:f.q.u,v:f.q.v};
          const ms=t-q.start.t;
          if(ms>2200)return;
          q.frames.push({phase,ms,dt:f.stride?.dt,keys:[...f.keys],action:f.p.action,lock:f.stride?.lock,
            distance:Math.hypot(f.q.u-q.start.u,f.q.v-q.start.v),rate:f.stride?.rate,run:f.stride?.run});
        }
        if(window.PerformanceObserver?.supportedEntryTypes.includes('longtask')){
          new PerformanceObserver(list=>{
            for(const e of list.getEntries())if(q.start&&e.startTime+e.duration>=q.start.t&&e.startTime<q.start.t+2200)
              q.busy.push([e.startTime-q.start.t,e.duration]);
          }).observe({type:'longtask'});
        }
        if(profiling){
          const spans=q.spans=[],once=[];
          // 预备阶段按函数收集耗时，避免保存编译等待时的每一次 RAF。
          const pre=q.pre={};
          const before=(name,t)=>{
            if(!q.request||q.start)return;
            const ms=performance.now()-t,at=t-q.request;
            const row=pre[name]??={first:at,n:0,max:0,ms:0};
            row.n++;row.ms+=ms;row.last=at;row.max=Math.max(row.max,ms);
          };
          const span=(name,t,kind='')=>{
            if(!q.start||spans.length>=320)return;
            const ms=performance.now()-t;
            if(ms<1.5)return;
            spans.push({name,t:t-q.start.t,ms,kind,
              stack:ms>=12?new Error().stack.split('\n').slice(2,7).map(s=>s.replace(/^.*\/(?:js\/)?([^/]+\.js:\d+:\d+).*/, '$1')):undefined});
          };
          const wrap=(obj,key,name)=>{
            const fn=obj?.[key];if(typeof fn!=='function'||Object.getOwnPropertyDescriptor(obj,key)?.writable===false)return;
            obj[key]=function(...args){
              if(!q.start){
                const t=performance.now();
                try{return Reflect.apply(fn,this,args);}
                finally{before(name+'.'+key,t);}
              }
              const t=performance.now();
              try{return Reflect.apply(fn,this,args);}
              finally{span(name+'.'+key,t,key==='draw'?args[1]?.pickAt?'pick':'scene':
                key==='drawImage'?args[0]?.width+'x'+args[0]?.height:
                key==='texImage2D'?args[3]+'x'+args[4]:
                key==='bufferData'?args[1]?.byteLength:key==='detail'?String(args[1]).slice(0,52):'');}
            };
            once.push(()=>{obj[key]=fn;});
          };
          const raf=window.requestAnimationFrame;
          window.requestAnimationFrame=function(fn){
            return raf.call(window,function(stamp){
              const at=performance.now();
              try{return fn.call(window,stamp);}finally{span('raf.'+fn.name,at);}
            });
          };
          once.push(()=>{window.requestAnimationFrame=raf;});
          for(const [mod,methods] of Object.entries({
            isle:['renderBack','renderFront','step','layout','fpStart','primeView','arrivalPrep'],
            g3:['primeWorld','primeCrystal','entryReady','draw','upload','release','actorBatch','stageUpload','prepareVox','init','updateVox','detail','rigid','gatherGrass','staticIndex'],
            GROUND_STEP:['advance','start','end','pace'],PROTAGONIST:['make','render','mesh','draw'],
            FORT:['dyn','build'],FOLK_RIG:['heroPose','measure','bind'],FOLK_BODY:['clothPose','draw','warmOutfit'],
            TIDEWATER:['draw','prepareFrame'],SKYLANDS:['draw','make'],HORIZON:['draw'],WEATHER3D:['prepare','draw'],
            ContactShadows:['apply','prepare','waterColor'],TRACKS:['bind','collect','settle'],
            ATLAS:['draw','mini','warm'],CROWN_INK:['prepare','warm','bind','take'],WORLD_WINDOW:['step','refresh','layout'],
            SWARD_INK:['bind','soil','gravel']
          }))for(const method of methods)wrap(PP[mod],method,mod);
          for(const type of ['WebGLRenderingContext','WebGL2RenderingContext']){
            for(const method of ['drawArrays','drawElements','texImage2D','texSubImage2D','generateMipmap','texStorage2D','readPixels',
              'bufferData','bufferSubData','getError','getShaderParameter','getProgramParameter','getProgramInfoLog','clientWaitSync',
              'getParameter','createTexture','createProgram','compileShader','linkProgram','getUniformLocation','useProgram','bindFramebuffer','checkFramebufferStatus','clear','flush','finish'])
              wrap(window[type]?.prototype,method,'gl');
          }
          for(const method of ['drawImage','putImageData','getImageData'])wrap(CanvasRenderingContext2D.prototype,method,'2d');
          if(window.PerformanceObserver?.supportedEntryTypes.includes('long-animation-frame')){
            q.loaf=[];
            const observer=new PerformanceObserver(list=>{
              for(const e of list.getEntries())if(q.start&&e.startTime+e.duration>=q.start.t&&e.startTime<q.start.t+2200)q.loaf.push({
                t:e.startTime-q.start.t,ms:e.duration,render:e.renderStart-e.startTime,layout:e.styleAndLayoutStart-e.startTime,
                scripts:e.scripts.map(s=>[s.sourceURL.split('/').at(-1),s.sourceFunctionName,s.duration,s.forcedStyleAndLayoutDuration])});
            });
            observer.observe({type:'long-animation-frame'});once.push(()=>observer.disconnect());
          }
          window.qaStopTrace=()=>once.forEach(fn=>fn());
        }
        const input=PP.ROAM_INPUT,land=input?.finishEntry;
        if(land)input.finishEntry=(...args)=>{
          const ret=land.apply(input,args);sample('handover');return ret;
        };
        requestAnimationFrame(function frame(){
          sample('frame');
          if(q.frames.at(-1)?.rate!=null)window.qaCaptureWorld?.(false);
          if(!q.start||performance.now()-q.start.t<2200)requestAnimationFrame(frame);
        });
        const r=PP.ROAM_SETTINGS,draw=r.keys;
        r.keys=function(...args){qaHints.push({expanded:args[5].expanded,t:performance.now()});return draw.apply(this,args);};
      },profileFrame);
      await open();
      const loading=await shape('初次冷展开');expect('冷展开时收到了按键',loading.focus&&loading.loading&&!loading.guide);
      await down('ShiftLeft');await down('KeyW');
      await world();await wait(230);
      const cold=await shape('冷展开落地');expect('冷展开期间按住的动作落地生效',cold.keys==='f,run'&&cold.rate>.1);
      await wait(480);
      const moved=await shape('冷展开持续移动');
      await up('KeyW');await up('ShiftLeft');
      const trace=await page.evaluate(()=>{window.qaStopTrace?.();return qaEntry;});
      report.entryMotion={setupMs:trace.request?trace.start.t-trace.request:undefined,firstMs:trace.frames.find(r=>r.distance>.001)?.ms,
        quarterMs:cold.at-trace.start.t,quarterDistance:Math.hypot(cold.u-trace.start.u,cold.v-trace.start.v),
        heldMs:moved.at-trace.start.t,heldDistance:Math.hypot(moved.u-trace.start.u,moved.v-trace.start.v)};
      const motion=report.entryMotion,frameSteps=trace.frames.filter(f=>f.rate!=null).slice(0,5);
      motion.readyToFirstMoveMs=motion.firstMs+motion.setupMs;
      motion.firstFive=frameSteps.map((f,i)=>({ms:f.ms,step:f.ms-(frameSteps[i-1]?.ms||0),distance:f.distance}));
      expect('有持续位移',moved.keys==='f,run'&&motion.heldDistance>motion.quarterDistance+.2);
      fs.writeFileSync(path.join(out,'entry-trace.json'),JSON.stringify(trace,null,2));
      await wait(180);await shot('arrival');await checkScreens(false);
      if(profileFrame){
        await press('KeyQ');await poll(()=>!PP.G.isle&&!PP.JOURNEY.busy()&&!PP.isle.fpOn());
        await wait(600);
        await page.evaluate(()=>{
          const q=window.qaWarm={request:performance.now(),frames:[]};
          const input=PP.ROAM_INPUT,land=input?.finishEntry;
          if(land)input.finishEntry=function(...args){
            const now=performance.now();
            try{return land.apply(input,args);}
            finally{q.handover=now;}
          };
          PP.menuRun('expand');
          requestAnimationFrame(function frame(){
            const f=PP.isle.fpState();
            if(f&&q.handover)q.frames.push({since:performance.now()-q.handover,u:f.q.u,v:f.q.v,rate:f.stride?.rate});
            if(f&&q.handover&&f.stride?.rate!=null)window.qaCaptureWorld?.(true);
            if(!q.handover||performance.now()-q.handover<1200)requestAnimationFrame(frame);
          });
        });
        await world();await wait(540);
        const warm=await page.evaluate(()=>qaWarm);
        report.warm={setupMs:warm.handover-warm.request,firstMs:warm.frames.find(f=>f.rate!=null)?.since};
        fs.writeFileSync(path.join(out,'warm-trace.json'),JSON.stringify(warm,null,2));
        await shot('warm');await checkScreens(true);
        expect('热启动首帧已绘制',Number.isFinite(report.warm.firstMs));
        expect('无运行错误',!report.errors.length);console.log('profile',report.entryMotion,report.warm,report.failures);
        if(!baseline)assert.deepEqual(report.failures,[]);
        return;
      }
      await fold();
      await down('ShiftLeft');await down('KeyW');await wait(140);
      const distance=(a,b)=>Math.hypot(a.u-b.u,a.v-b.v);
      const frozen=await shape('球内');expect('水晶球不能行走',!frozen.keys);
      await press('Enter');await world();
      const before=await shape('此前按住');
      expect('球内先前的输入不带入',!before.keys&&distance(frozen,before)<.01);
      await up('KeyW');await up('ShiftLeft');
      for(const how of ['hold','release','blur','reverse','editor','hidden']){
        await fold();await press('Enter');await wait(80);
        await down('KeyW');await down('ShiftRight');
        const pending=await shape('球到方窗 '+how);expect(how+' 在过渡时不提前移动',pending.transit&&!pending.keys);
        if(how==='release'){await up('ShiftRight');await up('KeyW');}
        if(how==='blur')await page.evaluate(()=>window.dispatchEvent(new Event('blur')));
        if(how==='hidden')await page.evaluate(()=>window.dispatchEvent(new Event('pagehide')));
        if(how==='editor')await page.evaluate(()=>{
          const el=document.createElement('textarea');document.body.append(el);el.focus();el.remove();
        });
        if(how==='reverse'){await press('Escape');await ball();await press('Enter');}
        await world();await wait(175);
        const settled=await shape('落地 '+how);
        expect(how+' 交还控制',how==='hold'?
          settled.keys==='f,run'&&settled.rate>.1&&distance(pending,settled)>.01:
          !settled.keys&&distance(pending,settled)<.01);
        if(how!=='release'){await up('ShiftRight');await up('KeyW');}
      }
      const hint=report.hint=await page.evaluate(()=>({n:qaHints.length,ms:qaHints.length?qaHints.at(-1).t-qaHints[0].t:0,
        expanded:qaHints.some(a=>a.expanded)}));
      expect('一次轻量按键提示',hint.n>0&&hint.ms<4350&&!hint.expanded);
      // 同一只主角收回桌面，仍然可以摸摸、绕圈。只分发到隔离的渲染进程。
      await press('KeyQ');await poll(()=>!PP.G.isle&&!PP.JOURNEY.busy()&&!PP.isle.fpOn());
      await wait(250);
      const pet=report.pet=await page.evaluate(()=>{
        const p=PP.mainPet(),[x,y]=p.headPos,prev=p.d.stats.pets||0;
        const at=(u,v)=>window.dispatchEvent(new MouseEvent('mousemove',{clientX:u,clientY:v}));
        const hit=p.hit(x,y);
        for(const dx of [-3,3,-3,3,-3])at(x+dx,y);
        for(let i=0;i<=96;i++)at(x+65*Math.cos(i*Math.PI/12),y+65*Math.sin(i*Math.PI/12));
        return {hit,pets:p.d.stats.pets-prev,petting:p.petting,dizzy:p.dizzy,held:p.held};
      });
      expect('回桌面可绕圈',pet.dizzy>0&&!pet.held);
      expect('回桌面可摸摸',pet.hit&&pet.pets>0&&pet.petting>0);
      expect('无运行错误',!report.errors.length);
      console.log('entry',rt.version,report.passes.length,report.failures);
      if(!baseline)assert.deepEqual(report.failures,[]);
      return;
    }
    await page.locator('.sf-guide').waitFor({state:'visible'});
    await click('[data-guide=next]');await click('[data-guide=next]');
    const guide=report.guide=await page.evaluate(()=>{
      const p=document.querySelector('.dg-text p'),b=document.querySelector('.sf-guide'),r=p.getBoundingClientRect(),a=b.getBoundingClientRect();
      return {text:p.innerText,inside:r.left>=a.left-1&&r.right<=a.right+1&&r.bottom<=a.bottom+1&&p.scrollWidth<=p.clientWidth+1};
    });
    expect('首次指引的行走和起跑',guide.inside&&guide.text.includes('Shift'));
    await shot('guide','.sf-guide');
    await click('[data-guide=next]');await click('[data-guide=next]');
    await poll(()=>PP.isle.fpOn()&&!PP.JOURNEY.busy()&&!PP.WORLD_WINDOW?.transition()&&
      document.querySelector('.dg-in-world [data-guide=leave]'),140000);
    await page.evaluate(()=>{
      const whitelist=/^(Key[WASDVHPMCQ]|Shift(Left|Right)|Arrow(Up|Down)|Tab|F11)$/;
      const e=window.qaEvents=[];
      for(const name of ['keydown','keyup'])window.addEventListener(name,a=>{
        if(whitelist.test(a.code))e.push([name,a.code,a.shiftKey,a.isTrusted,a.repeat]);
      },true);
      window.qaFrames=[];
      function sample(t){
        const f=PP.isle.fpState(),g=f?.stride;
        if(f)qaFrames.push({t,u:f.q.u,v:f.q.v,z:f.q.z,action:f.p.action,keys:[...f.keys],run:g?.run||0,
          rate:g?.rate||0,dt:g?.dt,lock:g?.lock,auto:!!f.auto,anim:f.p.anim,swim:!!f.swim});
        requestAnimationFrame(sample);
      }
      requestAnimationFrame(sample);
    });
    async function state(key){
      const r=await page.evaluate(()=>{
        const s=PP.G.save.settings,f=PP.isle.fpState(),g=f.stride;
        return {t:performance.now(),count:qaFrames.length,keys:[...f.keys].sort(),u:f.q.u,v:f.q.v,z:f.q.z,
          action:f.p.action,anim:f.p.anim,lock:g?.lock,rate:g?.rate,run:g?.run,dist:s.fpDist,high:!!s.worldHigh,full:!!s.fpFull,
          guide:PP.GUIDE.inField(),reading:PP.isle.reading(),hud:s.fpKeysHide===false,focus:document.hasFocus()};
      });
      report.steps.push({key,...r});save();return r;
    }
    async function keys(key,expected){
      const r=await state(key);expect(key,r.keys.join(',')===expected);return r;
    }
    const move=async(key,t)=>{
      const start=await state(key+'-start');
      await wait(t);
      const last=await state(key),r=report.steps.at(-1);
      r.speed=1000*Math.hypot(last.u-start.u,last.v-start.v)/(last.t-start.t);
      return r;
    };
    const init=await state('入口');expect('首次进入跟随',init.dist>=.5&&!init.high&&init.guide);
    await press('KeyV');await wait(180);
    const first=await state('切入眼位');expect('切入第一人称',first.dist<.5&&!first.high);
    await press('Tab');await wait(140);
    const map=await state('引导开图');expect('引导开图',map.reading);
    await press('Tab');await wait(180);
    await click('.dg-in-world [data-guide=stay]');
    if(fresh){
      await wait(1300);
      const card=page.locator('.walk-invite');
      if(await card.count()){
        await shot('walk');
        await click('.walk-invite [data-walk-pause]');
      }
    }
    await wait(200);
    await down('KeyW');
    const walk=await move('眼位行走',490);
    await down('ShiftLeft');
    const sprint=await move('走转跑',415);
    await up('ShiftLeft');await keys('松开跑键仍走','f');
    const slow=await move('跑转走',265);
    await up('KeyW');await keys('松开停步','');
    await wait(230);
    expect('走路有实际位移',walk.speed>.3);
    expect('同一路段跑快于走',sprint.speed>walk.speed*1.25&&sprint.run>.5);
    expect('恢复走路',slow.run<.5);
    await poll(()=>!document.querySelector('#ui>.toast[data-layer="3d"]:not(.out)'));
    await press('KeyH');await wait(330);
    expect('显示按键',(await state('H')).hud);await shot('help');
    await press('KeyH');expect('收起按键',!(await state('H2')).hud);
    await down('ShiftRight');await down('KeyS');await wait(250);await keys('右 Shift 先按','b,run');
    await down('ShiftLeft');await up('ShiftRight');await keys('左 Shift 仍在','b,run');
    await press('KeyV');await keys('俯瞰中保留跑动','b,run');
    await press('KeyV');await wait(120);await keys('切回跟随保留跑动','b,run');
    await up('KeyS');await up('ShiftLeft');await wait(130);
    await down('ShiftLeft');await down('ShiftRight');await up('ShiftLeft');await keys('右 Shift 仍在','run');await up('ShiftRight');
    await down('KeyW');await down('ArrowUp');await up('KeyW');await keys('前进键仍在','f');await up('ArrowUp');
    for(const k of ['KeyM','KeyP']){
      await down('ShiftLeft');await down('KeyD');await press(k);await wait(150);
      const opened=await keys(k+'打开停步','');expect(k+'面板可见',opened.reading);
      await up('KeyD');await down('KeyW');await keys(k+'拦截前进','');await up('KeyW');
      if(k==='KeyP'){
        await shot('menu','.fpmenu');
        const tap=sel=>page.locator('.fpmenu [data-a='+sel+']').click({timeout:6000});
        await tap('roam0');
        await tap('slow');
        const speed=()=>page.evaluate(()=>{
          const el=document.querySelector('.fpmenu [data-a=slow]').closest('.roam-line');
          return {label:el.innerText,value:PP.G.save.settings.fpSpeed,overflow:el.scrollWidth-el.clientWidth};
        });
        const low=report.low=await speed();
        expect('减速可识别',low.value<1&&low.label.includes('×1')&&low.label.includes('Shift')&&low.overflow<=2);
        await page.locator('.fpmenu [data-a=slow]').evaluate(e=>e.closest('.roam-line').scrollIntoView({block:'nearest'}));
        await shot('settings','.fpmenu');
        await tap('fast');
        expect('恢复常速',(await speed()).value===1);
        await tap('roam3');
        const tips=await page.locator('.fpmenu .roam-keys').first().innerText();
        expect('P 按键页同时写明左右 Shift',tips.includes('左或右 Shift'));
        await shot('shortcut','.fpmenu');
      }
      await press(k);await wait(180);
      await down('KeyD');await keys(k+'关闭后按住 Shift 再移动','r,run');
      await up('KeyD');await up('ShiftLeft');await keys(k+'关闭后停步','');
    }
    await wait(240);await shot('follow');
    await down('KeyA');await down('ShiftRight');await press('F11');await wait(170);
    expect('全屏保留步态',(await keys('全屏行走','l,run')).full);
    await press('F11');await wait(130);expect('还原保留步态',!(await keys('小窗行走','l,run')).full);
    await page.evaluate(()=>window.dispatchEvent(new Event('blur')));
    await keys('失焦停步','');
    await down('KeyA');await keys('旧按键重复不抢控制','');
    await up('ShiftRight');await up('KeyA');
    await down('KeyA');await keys('重新获得输入','l');await up('KeyA');
    for(const tag of ['input','textarea','div']){
      await page.evaluate(tag=>{const el=document.createElement(tag);el.id='qaTyping';if(tag==='div')el.contentEditable='true';
        document.body.appendChild(el);el.focus();},tag);
      await down('ShiftLeft');await down('KeyW');await keys(tag+' 输入区不驱动人物','');
      await up('KeyW');await up('ShiftLeft');
      await page.evaluate(()=>document.getElementById('qaTyping').remove());
    }
    await down('ShiftLeft');await down('KeyW');
    const gesture=report.gesture=await page.evaluate(()=>{
      const f=PP.isle.fpState(),p=f.p,[x,y]=p.headPos;
      for(let i=0;i<=96;i++){
        const a=i*Math.PI/12;
        window.dispatchEvent(new MouseEvent('mousemove',{clientX:x+65*Math.cos(a),clientY:y+65*Math.sin(a)}));
      }
      return {x,y,action:p.action,dizzy:p.dizzy||0,curl:p.curlT||0,anim:p.anim};
    });
    expect('环看不打断主角',gesture.action==='fp'&&!gesture.dizzy&&!gesture.curl);
    await up('KeyW');await up('ShiftLeft');
    const trace=await page.evaluate(()=>({frames:qaFrames,events:qaEvents}));
    fs.writeFileSync(path.join(out,'trace.json'),JSON.stringify(trace));
    expect('可信按键',trace.events.length>25&&trace.events.every(e=>e[3]));
    report.focusRequests=await app.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows()[0].qaFocusRequests);
    expect('运行无异常',!report.errors.length);
    console.log('native',rt.version,report.passes.length,'项通过',report.failures,report.errors,walk.speed,sprint.speed);
    if(!baseline)assert.deepEqual(report.failures,[]);
  }finally{save();await app.close();}
}
check().catch(e=>{report.error=e.stack;save();console.error(e);process.exitCode=1;});
