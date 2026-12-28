// 启动成本、换景和声音内容。空白页面用项目的 CSP、真实 Worker 与离线 Web Audio。
// 不运行整部游戏，不创建输出设备，不访问存档和外网，不用显卡。
// PLAYWRIGHT_MODULE / BROWSER_PATH 同其他浏览器检查。可选 --baseline=旧提交。
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {execFileSync}=require('node:child_process');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const root=path.resolve(__dirname,'..');
const read=name=>fs.readFileSync(path.join(root,'renderer',name),'utf8');
const csp=read('index.html').match(/<meta http-equiv="Content-Security-Policy"[^>]+>/)[0];
const baseline=process.argv.find(a=>a.startsWith('--baseline='))?.slice(11);
const code=read('js/ambient.js'),climate=read('js/weather3d.js');
const positions=['fort_city','fort','country3d','cottages','wildlands3d','isleRoots','vellora','metroTerrain','coveHouses','tideGardens','craftyards','metro3d','brook3d','gateCrown3d','dest3d']
  .map(id=>read('js/'+id+'.js')).join('\n');
const train=['airways','tideway','tideRails','tideStop','tideCar','tideRide'].map(id=>read('js/'+id+'.js')).join('\n');
const output={};

function fixture(options){
  const trace=window.trace={contexts:0,closed:0,workers:0,exited:0,creates:[],jobs:[],
    activeLoops:0,started:0,scheduledStops:0,peakLoops:0,maxCallback:0,synchronous:0,firstLoop:0,resumes:0};
  const onLoop=()=>{
    trace.activeLoops++;
    trace.peakLoops=Math.max(trace.peakLoops,trace.activeLoops);
    trace.firstLoop ||= performance.now()-trace.startTime;
  };
  const env=window.envState={season:'summer',time:{phase:'day'},fx:{wind:0,rain:0,snow:0,storm:false},weather:{kind:'clear',temp:22}};
  const view=window.view={id:'forest',under:false,indoors:false,hidden:false,asleep:false,task:false,room:'',q:null};
  const settings=window.settings={ambient:true,ambientVol:.5,sound:true,quiet:false,ambOff:{}};
  const G=window.G={t:4,save:{settings,econ:{eco:{pop:{cricket:.6}},fort:{fuel:70}}}};
  const PP=window.PP={G,g3:{MAT:{}},started:false,U:{rand:(a,b)=>(a+b)/2,randi:(a,b)=>a},
    env:{get:()=>env,at:()=>env},sleepTime:()=>view.asleep,F:{working:()=>view.task},
    scene:{active:()=>!G.isle&&!view.mini,inside:()=>view.indoors,view:()=>view.id,hidden:()=>view.hidden},
    isle:{dest:()=>view.id==='castle'?null:view.id,inside:()=>!!view.room,focus:()=>view.room,
      fpState:()=>view.q||view.under?{q:view.q,under:view.under,yaw:view.yaw,rail:view.rail}:null},
    METRO:{activeBoat:m=>m.road.find(b=>b.sail)}};
  if(options.fixed)Math.random=()=>.5;
  let hidden=false;
  Object.defineProperty(document,'hidden',{configurable:true,get:()=>hidden});
  window.petAPI={onWindowHidden:fn=>{window.trayHidden=fn;}};
  window.setHidden=on=>{hidden=on;document.dispatchEvent(new Event('visibilitychange'));};
  // 用手动脉冲控制镜头切换，不需要真实帧循环。
  window.setInterval=fn=>{window.pulse=fn;return 1;};
  const native=window.Worker;
  class WorkerBridge{
    constructor(url,opts){
      if(options.blocked)throw Error('Worker unavailable');
      trace.workers++;
      if(options.deferred||options.failure){window.held=this;return;}
      this.w=new native(url,opts);
      this.w.onmessage=e=>{
        const t=performance.now();
        this.onmessage?.(e);
        trace.maxCallback=Math.max(trace.maxCallback,performance.now()-t);
      };
      this.w.onerror=e=>this.onerror?.(e);
    }
    postMessage(data){trace.jobs.push(data.kind);if(options.failure)setTimeout(()=>this.onerror({}),1);else this.w?.postMessage(data);}
    terminate(){trace.exited++;this.w?.terminate();}
  }
  window.Worker=WorkerBridge;
  class Device{
    constructor(){
      trace.contexts++;
      const rate=options.rate||48000;
      const raw=this.raw=window.raw=new OfflineAudioContext(2,rate*2,rate);
      this.sampleRate=raw.sampleRate;this.destination=raw.destination;
      this.state=options.suspended?'suspended':'running';
      window.ctx=this;
      for(const k of ['Gain','Oscillator','BiquadFilter','Convolver','DynamicsCompressor','StereoPanner'])
        this['create'+k]=raw['create'+k].bind(raw);
    }
    get currentTime(){return this.raw.currentTime;}
    createBuffer(c,len,hz){
      trace.creates.push({c,len,hz,bytes:len*c*4});
      return this.raw.createBuffer(c,len,hz);
    }
    createBufferSource(){
      const src=this.raw.createBufferSource(),start=src.start.bind(src),stop=src.stop.bind(src);
      let alive=false;
      src.start=(...args)=>{
        trace.started++;
        if(src.loop){alive=true;onLoop();}
        return start(...args);
      };
      src.stop=(...args)=>{
        trace.scheduledStops++;
        if(alive){alive=false;trace.activeLoops--;}
        return stop(...args);
      };
      return src;
    }
    resume(){
      trace.resumes++;
      if(!window.gestureAllowed)return Promise.reject(Error('waiting for click'));
      this.state='running';return Promise.resolve();
    }
    close(){this.state='closed';trace.closed++;return Promise.resolve();}
  }
  window.AudioContext=window.webkitAudioContext=Device;
  window.poke=()=>{
    const t=performance.now();
    if(!trace.startTime)trace.startTime=t;
    PP.ambient.tick();
    trace.synchronous=performance.now()-t;
    return {ms:trace.synchronous,contexts:trace.contexts,allocations:trace.creates.length,started:trace.started};
  };
  window.layers=()=>PP.ambient.layers().map(v=>v.name);
  window.stats=()=>({...trace,bytes:trace.creates.reduce((n,c)=>n+c.bytes,0),names:layers()});
  window.measure=async(change)=>{
    const paused=raw.suspend(.9),done=raw.startRendering();
    await paused;change();poke();await raw.resume();
    const audio=await done;
    const rms=(channel,start,end)=>{
      const d=audio.getChannelData(channel).subarray(start*raw.sampleRate,end*raw.sampleRate);
      return Math.sqrt(d.reduce((sum,v)=>sum+v*v,0)/d.length);
    };
    return {before:[rms(0,.5,.85),rms(1,.5,.85)],after:[rms(0,1.5,1.95),rms(1,1.5,1.95)]};
  };
  window.render=async()=>{
    const data=(await raw.startRendering()).getChannelData(0);
    let peak=0,sum=0,step=0;
    for(let i=0;i<data.length;i++){
      if(!Number.isFinite(data[i]))throw Error('non-finite sample');
      peak=Math.max(peak,Math.abs(data[i]));
      if(i)step=Math.max(step,Math.abs(data[i]-data[i-1]));
      sum+=data[i]*data[i];
    }
    return {peak,rms:Math.sqrt(sum/data.length),step};
  };
}
async function run(){
  const browser=await chromium.launch({headless:true,executablePath:process.env.BROWSER_PATH||undefined,
    args:['--disable-gpu','--disable-audio-output','--disable-audio-input','--mute-audio','--disable-background-networking']});
  const failures=[];
  async function open(options={},source=code){
    const page=await browser.newPage();
    page.on('pageerror',err=>failures.push(err.message));
    page.on('console',msg=>{if(msg.type()==='error')failures.push(msg.text());});
    await page.route('**/*',route=>{
      const url=new URL(route.request().url());
      if(url.hostname!=='desktopia.test')return route.abort();
      const body=url.pathname==='/'?'<!doctype html><head><meta charset="utf-8">'+csp+'</head><body><script src="/positions.js"></script><script src="/weather3d.js"></script><script src="/ambient.js"></script></body>':
        url.pathname==='/ambient.js'?source:url.pathname==='/weather3d.js'?climate:url.pathname==='/positions.js'?options.tide?train:options.sites?positions:'':'';
      return route.fulfill({contentType:url.pathname==='/'?'text/html':'application/javascript',body});
    });
    await page.addInitScript(fixture,options);
    await page.goto('https://desktopia.test/');
    await page.evaluate(()=>{PP.started=true;});
    return page;
  }
  const wait=async(p,names)=>{
    try{await p.waitForFunction(ns=>ns.every(n=>layers().includes(n)),names,{timeout:7500});}
    catch(e){throw Error('等待音层 '+names+' 失败 '+JSON.stringify([await p.evaluate(()=>stats()),failures]),{cause:e});}
    return p.evaluate(()=>stats());
  };
  const includes=(layers,yes,no=[])=>{
    for(const n of yes)assert(layers.includes(n),'缺少 '+n+' '+layers.join(' '));
    for(const n of no)assert(!layers.includes(n),'多出 '+n+' '+layers.join(' '));
  };
  try{
    if(baseline){
      assert(/^[a-f0-9]+$/i.test(baseline));
      const prior=execFileSync('git',['show',baseline+':renderer/js/ambient.js'],{cwd:root,encoding:'utf8'});
      const old=await open({},prior);
      output.baseline=await old.evaluate(()=>{const s=poke();return {...s,bytes:stats().bytes};});
      await old.close();
    }
    const p=await open();
    // 隐藏、极简挂件、勿扰与全关的组合不能分配音频图。
    const disabled=await p.evaluate(()=>{
      const list=[];
      for(const [o,k,v] of [[PP,'started',false],[settings,'ambient',false],[settings,'ambientVol',0],[settings,'quiet',true],
        [view,'asleep',true],[view,'mini',true],[view,'hidden',true],
        [settings,'ambOff',{weather:true,scene:true,creature:true,indoor:true}]]){
        const was=o[k];o[k]=v;list.push(poke().contexts);o[k]=was;
      }
      trayHidden(true);list.push(poke().contexts);
      setHidden(true);trayHidden(false);list.push(poke().contexts);
      return list;
    });
    assert(disabled.every(n=>!n));output.silentCases=disabled.length;
    const first=await p.evaluate(()=>{
      trace.startTime=performance.now();
      setHidden(false);
      return {ms:performance.now()-trace.startTime,allocations:trace.creates.length};
    });
    assert.equal(first.allocations,0);
    const forest=await wait(p,['树叶沙沙','溪水','溪水低音','水波']);
    assert.equal(forest.creates.length,2);assert.equal(forest.exited,forest.workers);
    assert.equal(forest.activeLoops,4);assert(forest.bytes<=11520000);
    output.start={ms:first.ms,firstLoop:forest.firstLoop,bufferBytes:forest.bytes,
      syncBuffers:first.allocations,maxWorkerCallback:forest.maxCallback,loops:forest.activeLoops};
    const samples=await p.evaluate(()=>render());
    assert(samples.peak<.8&&samples.rms>1e-6);
    output.forest=samples;
    await p.close();
    const tide=await open({fixed:true,tide:true});
    await tide.evaluate(()=>{
      G.isle={};
      view.id='castle';view.q={u:33.5,v:50,z:.25};
      const f=view.rail=PP.TIDE_RIDE.start(PP.TIDEWAY.stop('home'));
      f.hoist.to=-1;f.y=PP.TIDEWAY.LIFT;
      poke();
    });
    const lift=await wait(tide,['水波','绞盘转动']);
    includes(lift.names,['绞盘转动'],['炉火','树叶沙沙','轮缘水花']);
    await tide.evaluate(()=>{
      const f=view.rail;
      f.hoist.to=0;f.y=0;f.view='eyes';f.seat=1;f.door=0;f.moving=true;f.phase='run';
      f.train=PP.TIDEWAY.ride(f.leg,f.leg.run.duration*.42);
      poke();
    });
    const roll=await wait(tide,['水波','轮缘水花','轮轨低鸣','屋内微响']);
    includes(roll.names,['轮轨低鸣'],['绞盘转动','炉火','风吹草']);
    const hit=await tide.evaluate(()=>{
      const f=view.rail,m=PP.TIDE_RAILS.marks.find(q=>q.kind==='sound');
      const base=trace.started;
      const at=(s,prev,phase='run',old='run')=>{
        f.phase=phase;f.train=PP.TIDEWAY.car(s,9);PP.ambient.rail(f,prev,old);return trace.started;
      };
      const s=PP.TIDE_RAILS.joint*2-PP.TIDE_CAR.axles[1];
      const no=at(s-.2,s-.3),once=at(s+.02,s-.03),rev=at(s-.02,s+.03);
      at(m.s+.1,m.s-.05);
      const door=at(0,0,'close','dwell'),open=at(0,0,'open','run');
      const live=layers();
      settings.quiet=true;at(s+.02,s-.03);const quiet=trace.started;
      settings.quiet=false;settings.ambOff.scene=true;at(s+.02,s-.03);
      const off=trace.started;
      settings.ambOff.scene=false;
      return {base,no,once,rev,door,open,live,quiet,off};
    });
    assert(hit.no===hit.base&&hit.once>hit.no&&hit.rev>hit.once&&hit.door>hit.rev&&hit.open>hit.door);
    assert.equal(hit.quiet,hit.open);
    assert.equal(hit.off,hit.open);
    includes(hit.live,['轮对过缝（偶尔）','浮标铜铃（偶尔）','车门开启（偶尔）','车门合拢（偶尔）']);
    const mix=await tide.evaluate(()=>render());
    assert(mix.peak<.8&&mix.rms>1e-6);
    const mute=await tide.evaluate(()=>{settings.quiet=true;poke();return stats();});
    assert.equal(mute.activeLoops,0);assert.deepEqual(mute.names,[]);
    output.rail={lift:lift.names,roll:roll.names,hit,mix,quiet:mute.names};
    await tide.close();
    const world=await open({fixed:true,sites:true});
    const matrix=output.layers={};
    async function visit(label,cfg,base,yes=[],no=[]){
      await world.evaluate(c=>{
        const {id,fp,weather,night,winter,room,inside,under,island=true,off={},fuel=70}=c;
        G.isle=island?{}:null;
        settings.ambOff=off;
        G.save.econ.fort.fuel=fuel;
        G.save.econ.metro={road:c.ship?[{sail:Date.now()-1000,until:Date.now()+60000}]:[]};
        G.pets=(c.pets||[]).map(species=>({d:{species}}));
        let q=fp||null;
        if(c.workroom!=null){
          const r=PP.DEST.rooms(id)[c.workroom];
          q={u:r.a[0],v:r.a[1],z:r.b[2]};
        }
        if(c.stove){
          const {at:[u,v],lv}=PP.FORT.FIX.find(s=>s.do==='stoke');
          q={u,v,lv,z:PP.FORT.Z[lv]};
        }
        Object.assign(view,{id,q,room:room||'',indoors:inside||false,under:!!under});
        envState.season=winter?'winter':'summer';
        envState.time.phase=night?'night':'day';
        envState.weather={kind:weather||'clear',temp:winter?-4:22};
        envState.fx=weather==='storm'?{wind:3,rain:1,snow:0,storm:true}:
          weather==='snow'?{wind:1,rain:0,snow:.6,storm:false}:{wind:0,rain:0,snow:0,storm:false};
        poke();
      },cfg);
      await wait(world,base);
      await world.waitForFunction(()=>trace.workers===trace.exited);
      const result=await world.evaluate(async()=>{
        await new Promise(r=>requestAnimationFrame(r));
        // 强制触发符合条件的短音，检查哪些能响，随后恢复普通随机源。
        const random=Math.random;Math.random=()=>0;
        poke();PP.ambientThunder(true);Math.random=random;
        return stats();
      });
      const layers=result.names.map(n=>n.replace('（偶尔）',''));
      includes(layers,[...base,...yes],no);
      assert(result.activeLoops<=9,'同时保留过多循环声 '+label);
      assert.equal(result.workers,result.exited);
      matrix[label]=layers;
      return result;
    }
    await visit('forest-day',{id:'forest',island:false},['树叶沙沙'],['鸟叫','啄木鸟'],['虫鸣','猫头鹰']);
    const before=await visit('forest-night',{id:'forest',night:true},['虫鸣'],['蟋蟀','猫头鹰'],['鸟叫','啄木鸟']);
    const still=await world.evaluate(()=>{for(let j=0;j<120;j++)poke();return stats();});
    assert.equal(still.creates.length,before.creates.length);
    assert.equal(still.activeLoops,before.activeLoops);
    await visit('forest-storm',{id:'forest',weather:'storm'},['雨丝','雨落地','风'],['雷声'],['鸟叫','虫鸣']);
    await visit('forest-winter',{id:'forest',winter:true,night:true},['树叶沙沙'],['猫头鹰'],['鸟叫','虫鸣','蟋蟀','水波']);
    await visit('academy',{id:'academy'},['树叶沙沙'],['学院钟声'],['海浪','蛙鸣']);
    await visit('jungle',{id:'jungle'},['树叶沙沙','溪水','虫鸣'],['鹦鹉'],['海浪']);
    await visit('jungle-local-rain',{id:'jungle',weather:'snow',winter:true},['雨丝'],[],['鹦鹉','落雪','虫鸣']);
    await visit('meadow',{id:'meadow',island:false},['风吹草'],['鸟叫'],['牛铃','母鸡']);
    await visit('savanna',{id:'savanna'},['风吹草'],[],['树叶沙沙','冰裂声']);
    await visit('mountain',{id:'mountain'},['溪水'],[],['风哨','鹦鹉']);
    await visit('wetland-night',{id:'lake',night:true},['水波','虫鸣'],['蛙鸣'],['母鸡']);
    await visit('garden',{id:'garden'},['风吹草','树叶沙沙'],['鸟叫'],['溪水','牛铃']);
    await visit('orchard',{id:'orchard'},['树叶沙沙'],['鸟叫'],['母鸡']);
    await visit('farm',{id:'farm'},['风吹草'],[],['母鸡','牛铃']);
    await visit('farm-pets',{id:'farm',island:false,pets:['cow','chick']},['风吹草'],['牛铃','母鸡']);
    await visit('farm-quiet',{id:'farm',island:false,pets:['cat']},['风吹草'],[],['牛铃','母鸡']);
    await visit('pasture',{id:'pasture'},['风吹草'],['母鸡','牛铃'],['蛙鸣']);
    await visit('coffee',{id:'coffee',night:true},['树叶沙沙','虫鸣'],['蟋蟀'],['海浪']);
    await visit('brook',{id:'brook',night:true},['溪水','溪水低音'],['蛙鸣'],['海浪']);
    await visit('desert',{id:'desert',weather:'storm'},['风卷细沙'],[],['雷声','雨丝','落雪','鸟叫','虫鸣']);
    await visit('dunes',{id:'desert'},['风卷细沙'],[],['雨丝','雷声','风']);
    await visit('arctic',{id:'snow',weather:'storm',winter:true},['落雪','风哨'],['冰裂声'],['雨丝','雷声','企鹅']);
    await visit('antarctic',{id:'antarctic'},['海浪','浪退沙沙'],['企鹅'],['落雪','鸟叫']);
    await visit('coast',{id:'sea'},['海浪','浪退沙沙'],['海鸥'],['水下低鸣','水泡']);
    const dive=await visit('dive',{id:'sea',under:true,weather:'storm'},['水下低鸣','水波'],['水泡'],
      ['海浪','海鸥','雷声','雨丝','落雪','风','浪退沙沙','蟋蟀']);
    assert.equal(dive.activeLoops,2);
    await visit('surface',{id:'sea',weather:'storm'},['海浪','雨丝'],['雷声'],['水下低鸣','水泡','海鸥']);
    await visit('reef-2d',{id:'sea',island:false,weather:'storm'},['水下低鸣'],['水泡'],['雷声','海鸥','雨丝']);
    await visit('cave',{id:'cave',island:false,night:true,weather:'storm'},['洞穴空气','洞穴回声'],['洞里滴水','蝙蝠'],['雨丝','风','雷声']);
    await visit('undergrove',{id:'undergrove',island:false,weather:'snow'},['洞穴空气','洞穴回声','溪水'],[],['蝙蝠','落雪']);
    await visit('castle',{id:'castle'},['树叶沙沙'],[],['炉火','洞穴回声']);
    await visit('living',{id:'castle',fp:{u:7.1,v:24,z:15,lv:2}},['屋内微响'],[],['鸟叫','风吹草','炉火','柴火噼啪']);
    const hearth=await visit('boiler',{id:'castle',stove:true},['屋内微响','炉火'],['柴火噼啪'],['鸟叫','风吹草']);
    const cold=await visit('empty-boiler',{id:'castle',stove:true,fuel:0},['屋内微响'],[],['炉火','柴火噼啪']);
    assert(hearth.activeLoops>cold.activeLoops);
    await visit('focused-cellar',{id:'castle',room:'store'},['屋内微响','炉火'],['柴火噼啪']);
    await visit('castle-pond-bank',{id:'castle',fp:{u:25,v:8.5,z:0,lv:1}},['水波'],[],['溪水','水下低鸣']);
    await visit('castle-pond',{id:'castle',under:true},['水下低鸣'],['水泡'],['屋内微响','炉火']);
    await visit('metro',{id:'metro',fp:{u:24,v:20,z:0},weather:'storm'},['街巷远响','雨丝'],[],['牛铃','虫鸣']);
    await visit('dock-boat',{id:'metro',fp:{u:42,v:29,z:1},ship:true},['补给艇引擎','水波']);
    await visit('dock-idle',{id:'metro',fp:{u:42,v:29,z:1}},['水波'],[],['补给艇引擎']);
    await visit('bridge-water',{id:'metro',fp:{u:27.37,v:31.63,z:4.029}},['水波','街巷远响'],[],['补给艇引擎']);
    await visit('town-climb',{id:'metro',fp:{u:23,v:40,z:14.066},ship:true},['街巷远响'],[],['补给艇引擎','水波']);
    await visit('city-inland',{id:'metro',fp:{u:23,v:40,z:1},ship:true},['街巷远响'],[],['补给艇引擎','水波']);
    const falls={u:48,v:20,z:0,lv:1};
    await visit('castle-falls',{id:'castle',fp:falls},['溪水','溪水低音'],[],['水波']);
    await visit('frozen-falls',{id:'castle',fp:falls,winter:true},['树叶沙沙'],[],['溪水','溪水低音','水波']);
    await visit('orchard-hive',{id:'orchard',fp:{u:34,v:31.8,z:1}},['蜂箱嗡鸣']);
    await visit('hive-rain',{id:'orchard',fp:{u:34,v:31.8,z:1},weather:'storm'},['雨丝'],[],['蜂箱嗡鸣']);
    await visit('far-hive',{id:'orchard',fp:{u:12,v:14,z:1}},['树叶沙沙'],[],['蜂箱嗡鸣']);
    await visit('far-nest',{id:'pasture',fp:{u:20,v:26,z:1}},['风吹草'],['牛铃'],['母鸡']);
    for(const id of ['metro','garden','brook','forest']){
      const count=await world.evaluate(id=>PP.DEST.rooms(id).length,id);
      assert(count>0);
      for(let i=0;i<count;i++){
        await visit(id+'-room-'+i,{id,workroom:i},['屋内微响'],[],['街巷远响','鸟叫','炉火','溪水','风吹草']);
      }
    }
    await visit('room-2d',{id:'forest',island:false,inside:true},['屋内微响'],[],['鸟叫','炉火','树叶沙沙']);
    await visit('indoor-disabled',{id:'castle',room:'store',weather:'storm',off:{indoor:true}},['雨丝'],[],['屋内微响','炉火']);
    await visit('weather-disabled',{id:'garden',weather:'storm',off:{weather:true}},['树叶沙沙'],[],['风','雨丝','雷声']);
    await visit('animals-disabled',{id:'pasture',off:{creature:true}},['风吹草'],[],['母鸡','牛铃']);
    await visit('scene-disabled',{id:'beach',weather:'storm',off:{scene:true}},['雨丝'],[],['海浪','浪退沙沙']);
    await world.evaluate(()=>{setHidden(true);});
    const asleep=await world.evaluate(()=>stats());
    assert.equal(asleep.activeLoops,0);assert.equal(asleep.closed,asleep.contexts);
    assert.deepEqual(asleep.names,[]);
    await world.evaluate(()=>setHidden(false));await wait(world,['雨丝']);
    const muted=await world.evaluate(()=>{
      settings.ambientVol=0;poke();return stats();
    });
    assert.equal(muted.activeLoops,0);assert.deepEqual(muted.names,[]);
    await world.waitForFunction(()=>trace.closed===trace.contexts);
    await world.evaluate(()=>{settings.ambientVol=.4;poke();});
    await wait(world,['雨丝']);
    await world.evaluate(()=>{settings.ambient=false;PP.ambient.stop();});
    await world.waitForFunction(()=>trace.closed===trace.contexts);
    await world.evaluate(()=>{settings.ambient=true;settings.sound=false;poke();});
    await wait(world,['雨丝']);
    const tray=await world.evaluate(()=>{
      trayHidden(true);
      if(document.hidden)throw Error('测试需要在页面可见时隐藏窗口');
      poke();return stats();
    });
    assert.equal(tray.contexts,tray.closed);assert.equal(tray.activeLoops,0);
    await world.evaluate(()=>trayHidden(false));await wait(world,['雨丝']);
    const stopped=await world.evaluate(()=>{
      window.dispatchEvent(new Event('pagehide'));
      return stats();
    });
    assert.equal(stopped.activeLoops,0);assert.equal(stopped.contexts,stopped.closed);
    assert.equal(stopped.workers,stopped.exited);
    await world.evaluate(()=>window.dispatchEvent(new Event('pageshow')));
    await wait(world,['雨丝']);
    output.switches={scenes:Object.keys(matrix).length,peakLoops:stopped.peakLoops,
      stops:stopped.scheduledStops,closed:stopped.closed,workersExited:stopped.exited};
    await world.close();

    // 只保留蜂箱。离线渲染到一半转身，左右实际能量也应翻转，不能仅靠面板名字判断方向。
    const stereo=await open({fixed:true,sites:true});
    await stereo.evaluate(()=>{
      const hive=PP.COUNTRY3D.sites('orchard').find(s=>s.kind==='hive');
      G.isle={};
      settings.ambOff={scene:true,weather:true,indoor:true};
      Object.assign(view,{id:'orchard',yaw:-Math.PI/2,q:{u:hive.u-2.2,v:hive.v,z:1}});
      poke();
    });
    await wait(stereo,['蜂箱嗡鸣']);
    output.turn=await stereo.evaluate(()=>measure(()=>{view.yaw=Math.PI/2;}));
    const {before:rightAhead,after:leftAhead}=output.turn;
    assert(rightAhead[1]>rightAhead[0]*2&&leftAhead[0]>leftAhead[1]*2,'转身后蜂箱声像错误');
    await stereo.close();

    // 外部雨幕同一条音轨进入不同状态。量实际振幅，检查室内滤波和专注自动压低。
    output.damping={};
    for(const mode of ['inside','task']){
      const p=await open({fixed:true,rate:mode==='inside'?44100:96000});
      await p.evaluate(()=>{
        settings.ambOff={scene:true,indoor:true,creature:true};
        envState.fx={rain:.5};poke();
      });
      const ready=await wait(p,['雨丝']);
      assert.equal(ready.activeLoops,1);
      assert.equal(ready.creates[0].hz,mode==='inside'?44100:48000);
      const sample=await p.evaluate(mode=>measure(()=>{
        if(mode==='inside')view.indoors=true;else view.task=true;
      }),mode);
      const ratio=sample.after[0]/sample.before[0];
      assert(ratio>.005&&ratio<(mode==='inside'?.35:.76),'未压低环境声 '+mode+' '+ratio);
      output.damping[mode]=ratio;
      await p.close();
    }

    const denied=await open({suspended:true,fixed:true});
    const locked=await denied.evaluate(()=>{poke();poke();return stats();});
    assert.equal(locked.resumes,1);assert.equal(locked.workers,0);assert.equal(locked.creates.length,0);
    await denied.evaluate(()=>{window.gestureAllowed=true;window.dispatchEvent(new Event('pointerdown'));});
    await wait(denied,['树叶沙沙','水波']);await denied.close();
    const pending=await open({deferred:true,fixed:true});
    const cancelled=await pending.evaluate(()=>{
      poke();
      const w1=held;
      G.isle=null;view.id='cave';poke();
      const w2=held;
      settings.ambient=false;poke();
      for(const w of [w1,w2])w.onmessage({data:[new Float32Array(123)]});
      return stats();
    });
    assert.equal(cancelled.creates.length,0);
    assert.equal(cancelled.workers,cancelled.exited);assert.equal(cancelled.workers,2);
    await pending.close();
    output.recovery={resumedByGesture:true,discarded:cancelled.workers};
    for(const mode of ['blocked','failure']){
      const fallback=await open({[mode]:true,fixed:true});
      const start=await fallback.evaluate(()=>{G.isle=null;view.id='meadow';return poke();});
      assert.equal(start.allocations,0);
      const ready=await wait(fallback,['树叶沙沙','风吹草']);
      assert.equal(ready.creates.length,1);
      assert.equal(ready.workers,ready.exited);
      output.recovery[mode]={syncMs:start.ms,firstLoop:ready.firstLoop};
      await fallback.close();
    }
    assert.deepEqual(failures,[]);
    console.log(JSON.stringify(output,null,2));
  }finally{await browser.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
