// node scripts/test-native-valley-entry.cjs <空的证据目录> [--fresh]。--fresh 直接冷开，其余流程相同。需要 DESKTOPIA_GPU=1 和原生验收环境。
// 极简 → 取消 → 持键进谷 → 水晶球 → 方窗 → 收起 → 暖开 → 重新启动，始终使用本轮创建的测试档。
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {nativeWorld}=require('./playtest-world-native.cjs');
const poll=require('./native-poll.cjs');
const out=path.resolve(process.argv[2]),fresh=process.argv.includes('--fresh');
assert.equal(process.env.DESKTOPIA_GPU,'1');
fs.mkdirSync(out,{recursive:true});assert.equal(fs.readdirSync(out).length,0,'使用新的证据目录');
const start={u:42.8756,v:79.3553,z:-504.6758,yaw:-6.2191,pitch:.0152};
const dist=(a,b)=>Math.hypot(a.u-b.u,a.v-b.v,a.z-b.z);
const round=x=>Math.round(x*10)/10;
const write=(dir,name,data)=>fs.writeFileSync(path.join(dir,name+'.json'),JSON.stringify(data,null,2));
let previousFile,rest,restored;
function configure(seed){
  if(previousFile){
    // nativeWorld 重启时默认会重新投放初档。保留整个合成档，重用的是退出后真正写盘的内容。
    const saved=JSON.parse(fs.readFileSync(previousFile,'utf8'));
    assert(saved.settings.worldPoint.depth.id==='wind'&&!saved.settings.journeyOpen&&!saved.settings.isle);
    assert(dist(saved.settings.worldPoint.depth,rest)<.04,'退出后的地点');
    restored=saved.settings.worldPoint.depth;
    for(const k of Object.keys(seed))delete seed[k];
    Object.assign(seed,saved);
    return;
  }
  const door={u:13.07,v:24,z:-33.5,lv:0};
  Object.assign(seed.pets[0],{species:'hedgehog',coat:'brown',stats:{pets:0,pokes:0,feeds:0,gifts:0,fetch:0,tricks:0}});
  Object.assign(seed.settings,{fpDist:8,fpSpeed:1,fpFov:76,fpQ:'fine',fpKeysHide:false,
    worldPoint:{rev:1,actor:'rider',dest:null,...door,safe:door,swim:false,crouch:false,yaw:Math.PI,pitch:-.129,
      t:Date.now(),depth:{rev:2,id:'wind',...start}}});
}
// 只读真正控制器的落点、步态、画布及缓存。不给输入、时钟、着色器和缓存伪造进度。
function observe(){
  const P=window.PP,I=P.isle,V=I.fpDebug.vale,C=V.cache,W=P.WORLD_WINDOW;
  const now=()=>performance.now(),log={entries:[],events:[],pictures:[],faults:[],workers:[],transitions:[]};
  const stage=document.getElementById('stage'),mini=document.createElement('canvas');
  mini.width=mini.height=112;
  const ctx=mini.getContext('2d',{willReadFrequently:true});
  const tracked=new WeakSet(),wasHere=new WeakSet();
  let current,watch=true,lastGPU,trip,token=0;
  const pos=p=>p&&({u:p.u,v:p.v,z:p.z});
  function snapshot(){
    const f=I.fpState(),s=P.G.save.settings;
    return {at:now(),busy:P.JOURNEY.busy(),cards:document.querySelectorAll('.journey-arrival').length,
      focus:document.hasFocus(),hidden:document.hidden,where:P.JOURNEY.where(),inWorld:!!P.G.isle,view:!!f,
      transit:!!W.transition(),ball:W.spherical(),settings:[s.isle,s.journeyOpen,s.planetView],scene:P.g3.worldStage(),
      state:s.worldPoint?.depth,point:pos(f?.q),yaw:f?.yaw,pitch:f?.pitch,actor:f?.p.d.species,phase:f?.p.action,
      layer:f?.depth?.index,pending:f?.depth?.pending,restore:!!f?.depth?.restore,
      keys:f&&[...f.keys].sort().join(','),rate:f?.stride?.rate,run:f?.stride?.run,
      cells:[...C.cells.keys()],chart:!!V.chart(),layers:C.debug.loads.length,issues:C.debug.issues.slice(),
      oldVAO:lastGPU?lastGPU.gl.isVertexArray(lastGPU.vao):null,errors:[f?._err,f?._herr,f?._petError].filter(Boolean).map(String)};
  }
  function readImage(save){
    const box=I.rect(),w=stage.width/P.G.W,h=stage.height/P.G.H;
    const canvas=save?document.createElement('canvas'):mini;
    if(save){canvas.width=Math.min(590,Math.ceil(box.vw*w));canvas.height=Math.min(590,Math.ceil(box.vh*h));}
    const pen=save?canvas.getContext('2d'):ctx;
    pen.clearRect(0,0,canvas.width,canvas.height);
    pen.drawImage(stage,w*box.vx0,h*box.vy0,w*box.vw,h*box.vh,0,0,canvas.width,canvas.height);
    if(save)return canvas.toDataURL('image/png').split(',')[1];
    const data=ctx.getImageData(0,0,112,112).data;
    let n=0,sum=0,sq=0;
    for(let y=19;y<93;y++)for(let x=19;x<93;x++){
      const k=(y*112+x)*4,lum=(data[k]*2+data[k+1]*5+data[k+2])/8;
      if(data[k+3]<82||lum<4)continue;
      n++;sum+=lum;sq+=lum*lum;
    }
    return {coverage:n/5476,mean:n?sum/n:0,sd:n?Math.sqrt(Math.max(0,sq/n-(sum/n)**2)):0};
  }
  function picture(why){log.pictures.push({why,at:now(),ball:W.spherical(),...readImage(false)});}
  function entry(name){
    current={name,request:now(),rows:[]};log.entries.push(current);P.menuRun('expand');
    current.pending=P.JOURNEY.busy();
  }
  function transit(to){
    trip={to,at:now(),seen:false,samples:0};log.transitions.push(trip);
  }
  function monitorWorkers(){
    for(const [i,c] of C.cells){
      if(c.worker&&!tracked.has(c.worker)){
        const w=c.worker,record={i,id:++token,at:now(),closed:0};
        log.workers.push(record);tracked.add(w);const stop=w.terminate;
        w.terminate=function(...args){record.closed++;return stop.apply(this,args);};
      }
      if(i===1&&c.gpu?.vao&&!wasHere.has(c.gpu.vao)){
        wasHere.add(c.gpu.vao);
        lastGPU={gl:P.g3.canvas().getContext('webgl2'),vao:c.gpu.vao};
      }
    }
  }
  function frame(){
    if(!watch)return;
    try{
      const t=now(),f=I.fpState(),tr=W.transition();
      if(current){
        if(!current.cell&&C.cells.has(1))current.cell=t;
        if(!current.mesh&&C.cells.get(1)?.gpu)current.mesh=t;
      }
      monitorWorkers();
      if(f){
        if(f.depth?.index!==1||f._err||f._herr||f._petError){
          if(log.faults.length<4)log.faults.push(snapshot());
        }
        if(current&&!tr&&!W.spherical()&&f.stride&&!f.depth?.pending&&!f.depth?.restore){
          if(!current.first){current.first=t;current.start=snapshot();picture(current.name+'-first');}
          if(current.rows.length<45){
            const step={at:t,rate:f.stride.rate,run:f.stride.run,keys:[...f.keys].sort().join(','),...pos(f.q)};
            if(current.rows.length===2)picture(current.name+'-third');
            current.rows.push(step);
          }
        }
        if(trip&&tr){
          trip.seen=true;
          if(trip.samples<8&&(!trip.last||t-trip.last>74)){
            trip.samples++;trip.last=t;picture('to-'+trip.to+'-'+trip.samples);
          }
        }else if(trip&&!tr&&(trip.to==='ball')===!!W.spherical()){
          trip.done=t;picture(trip.to+'-done');trip=null;
        }
      }
    }catch(e){log.faults.push(String(e));watch=false;}
    if(watch)requestAnimationFrame(frame);
  }
  for(const type of ['keydown','keyup']){
    window.addEventListener(type,e=>log.events.push({type,code:e.code,at:now(),trusted:e.isTrusted,
      busy:P.JOURNEY.busy(),ball:W.spherical(),focus:document.hasFocus(),repeat:e.repeat}),true);
  }
  // 记录当前谷地自己准备就绪的时刻，防止退回到等待整个城堡后才建地层。
  const resume=I.resumeLand;
  I.resumeLand=function(...args){
    const land=resume.apply(this,args),item=current;
    if(land&&item){
      const step=land.step;
      land.step=function(...args){
        const ready=step.apply(this,args);
        if(ready&&!item.landed)item.landed=now();
        if(ready==null)item.fallback=true;
        return ready;
      };
    }
    return land;
  };
  const handover=P.ROAM_INPUT.finishEntry;
  P.ROAM_INPUT.finishEntry=function(...args){
    const result=handover.apply(this,args);
    if(current&&!current.hand)current.hand=snapshot();
    return result;
  };
  window.testValley={log,snapshot,entry,transit,png:()=>readImage(true),
    get current(){return current;},get trip(){return trip;},stop(){watch=false;P.ROAM_INPUT.finishEntry=handover;I.resumeLand=resume;}};
  requestAnimationFrame(frame);
  return snapshot();
}
async function run(page,dir,again=false){
  const report={again,fresh,passed:false,checks:[],shots:[],steps:[],times:[],warnings:[]};
  const save=()=>write(dir,'route',report);
  page.on('console',m=>{if(m.type()==='warning'&&/落地|地形|着色|山路|WebGL/.test(m.text()))report.warnings.push(m.text().slice(0,196));});
  const wait=ms=>page.waitForTimeout(ms),kb=page.keyboard;
  const until=(f,v=null,timeout=90000)=>poll(page,f,v,{polling:28,timeout});
  function expect(label,ok){
    if(!ok){report.fail=label;save();assert.fail(label);}
    report.checks.push(label);
  }
  async function record(name){
    const data=await page.evaluate(()=>testValley.snapshot());
    report.steps.push({name,...data});save();return data;
  }
  async function shot(name){
    const png=await page.evaluate(()=>testValley.png());
    fs.writeFileSync(path.join(dir,name+'.png'),Buffer.from(png,'base64'));report.shots.push(name);
  }
  const quiet=(s,label)=>expect(label+' 已回到桌面且清空行程',
    !s.busy&&!s.cards&&!s.view&&!s.inWorld&&!s.ball&&!s.transit&&!s.cells.length&&!s.chart&&!s.oldVAO&&!s.issues.length);
  const wind=(s,label)=>expect(label+' 鸣风峡可操作',s.point&&s.layer===1&&!s.pending&&!s.restore&&s.view&&s.inWorld&&
    s.actor==='hedgehog'&&s.cells.includes(1)&&!s.errors.length&&s.where.includes('鸣风峡'));
  async function enter(name,held,origin){
    await page.evaluate(label=>testValley.entry(label),name);
    if(held){
      await kb.down('ShiftLeft');await kb.down('KeyW');
    }
    await until(()=>!!testValley.current.first||!!testValley.log.faults.length);
    if(held){
      await until(()=>testValley.current.rows.some(r=>r.rate>1&&r.keys==='f,run'),null,4500);
      await wait(234);
      await kb.up('ShiftLeft');await wait(82);
      const walk=await record(name+'-walk');
      await kb.up('KeyW');
      expect(name+' 只松 Shift 即转走',walk.keys==='f');
    }
    await wait(355);
    const s=await record(name+'-settle'),event=await page.evaluate(()=>testValley.current);
    await shot(name);
    const first=event.start,hand=event.hand;
    wind(s,name);wind(first,name+' 首帧');
    expect(name+' 首个控制点在存档坐标',hand&&dist(hand.point,origin)<.04);
    expect(name+' 不遗留按键',!s.keys&&!s.busy&&!s.cards);
    expect(name+' 首步前先准备所在层',!event.fallback&&event.landed<=hand.at&&event.cell&&event.mesh&&event.mesh<=event.first);
    if(held){
      expect(name+' 等待时的按键仅在交接后生效',event.pending&&hand.keys==='f,run'&&
        event.rows.some(r=>r.keys==='f,run'&&r.rate>2)&&s.point.u-origin.u>.5&&dist(s.point,origin)<9);
    }else expect(name+' 进入后保持原位、无旧键',!hand.keys&&!first.keys&&dist(s.point,origin)<.04);
    const row={name,toCell:round(event.cell-event.request),toMesh:round(event.mesh-event.request),
      toLand:round(event.landed-event.request),toHand:round(hand.at-event.request),toReady:round(event.first-event.request),
      next:round(event.first-hand.at),stage:first.scene,walk:dist(s.point,origin)};
    report.times.push(row);save();console.log('进谷',JSON.stringify(row));
    return s;
  }
  async function close(label,origin){
    await kb.press('q');
    await until(()=>!PP.G.isle&&!PP.isle.fpOn()&&!PP.JOURNEY.busy());
    await wait(370);
    const s=await record(label);
    quiet(s,label);
    expect(label+' 仍记得落点',s.state.id==='wind'&&dist(s.state,origin)<.04);
    return s.state;
  }
  try{
    await until(()=>!document.hidden);
    const first=await page.evaluate(observe);
    report.steps.push({name:'initial',...first});save();
    const origin=again?restored:start;
    quiet(first,'极简启动');
    expect('进入前档位与角色正确',first.where.includes('鸣风峡')&&first.state.id==='wind'&&dist(first.state,origin)<.04);
    expect('窗口可接收原生输入',first.focus&&!first.hidden);
    if(!again){
      if(!fresh){
        await page.evaluate(()=>testValley.entry('abort'));
        await until(()=>testValley.log.workers.some(w=>w.i===1)&&PP.JOURNEY.busy(),null,16000);
        await kb.down('ShiftRight');await kb.down('KeyD');
        const abort=await record('abort');
        expect('起点仍在极简，鸣风峡已在准备',abort.busy&&!abort.view&&abort.cells.includes(1));
        await kb.press('Escape');
        await until(()=>!PP.JOURNEY.busy(),null,5500);
        await kb.up('KeyD');await kb.up('ShiftRight');
        await wait(300);
        const after=await record('cancelled');
        quiet(after,'Esc 中止');
        const killed=await page.evaluate(()=>testValley.log.workers.filter(w=>w.i===1));
        expect('在途地形线程已停止',killed.length&&killed.every(w=>w.closed===1));
        expect('取消未覆盖原有地层与朝向',JSON.stringify(after.state)===JSON.stringify(first.state));
      }
      const active=await enter(fresh?'cold':'retry',true,origin);
      const settled=await record('idle');
      expect('停止按键后没有继续平移',dist(active.point,settled.point)<.04);
      await page.evaluate(()=>{testValley.transit('ball');PP.JOURNEY.planet();});
      await until(()=>!testValley.trip&&PP.WORLD_WINDOW.spherical()&&!PP.WORLD_WINDOW.transition());
      const ball=await record('crystal');await shot('crystal');
      wind(ball,'水晶球');expect('缩成水晶球留在原地',!ball.keys&&dist(ball.point,settled.point)<.04);
      await kb.down('ShiftRight');await kb.down('KeyW');await wait(180);
      const frozen=await record('ball-keys');expect('水晶球内不会移动',!frozen.keys&&dist(ball.point,frozen.point)<.04);
      await page.evaluate(()=>testValley.transit('square'));await kb.press('Enter');
      await until(()=>!testValley.trip&&!PP.WORLD_WINDOW.spherical()&&!PP.WORLD_WINDOW.transition());
      await wait(120);const back=await record('square');
      await kb.up('KeyW');await kb.up('ShiftRight');await shot('square');
      wind(back,'展开');expect('水晶球旧按键未转入方窗',!back.keys&&dist(ball.point,back.point)<.04);
      const saved=await close('fold',back.point);
      const next=await enter('warm',false,saved);
      rest=await close('end',next.point);
    }else{
      const next=await enter('reopen',false,origin);
      await kb.down('KeyS');await kb.down('ShiftRight');await wait(265);
      const run=await record('reopen-run');
      await kb.up('KeyS');await kb.up('ShiftRight');await wait(340);
      const stop=await record('reopen-stop');
      expect('重开后重新按方向再起跑',run.keys==='b,run'&&run.rate>1&&stop.point.u<next.point.u-.23&&!stop.keys);
      await close('end',stop.point);
    }
    await wait(270);quiet(await record('delayed'),'稍后回查');
    const log=await page.evaluate(()=>testValley.log);
    expect('键盘经过 Chromium',log.events.length>0&&log.events.every(e=>e.trusted));
    if(!again){
      expect('按住走跑发生在等待期',log.events.some(e=>e.busy&&e.code==='KeyW'&&e.type==='keydown'&&e.focus));
      expect('双向过渡期间均有可读画面',log.transitions.length===2&&log.transitions.every(t=>t.seen&&t.samples>0&&t.done));
    }
    expect('未切到其他地层或画面异常',!log.faults.length&&!report.warnings.some(x=>/落地后再准备山路|这段山路暂时/.test(x)));
    expect('采样画面有内容',log.pictures.length>=2&&log.pictures.every(p=>p.coverage>.18&&p.mean>6&&p.sd>2));
    expect('可见纵谷线程均已回收',log.workers.length>0&&log.workers.every(w=>w.closed===1));
    expect('已观察到真实的地层 GPU 网格',report.steps.some(s=>s.oldVAO===true)&&report.steps.at(-1).oldVAO===false);
    report.passed=true;
  }catch(e){
    report.error=String(e.stack||e);await record('failed').catch(()=>{});throw e;
  }finally{
    try{
      const trace=await page.evaluate(()=>{testValley.stop();return testValley.log;});
      write(dir,'trace',trace);
    }finally{save();}
  }
}
async function main(){
  await nativeWorld(async(page,app)=>{
    const data=await app.evaluate(({app})=>app.getPath('userData'));
    const folder=path.dirname(data);
    assert.equal(path.dirname(folder),out);assert(/^test-[a-zA-Z0-9]+$/.test(path.basename(folder)));
    assert.equal(path.basename(data),'PixelNest');
    await run(page,out);
    previousFile=path.join(data,'save.json');
  },out,{width:868,height:690,configure,relaunch:(page,next)=>run(page,next,true)});
  console.log(fresh?'已验证鸣风峡直接冷开、水晶球、收起与重启':'已验证鸣风峡取消与复进、水晶球、收起与重启');
}
main().catch(e=>{console.error(e);process.exitCode=1;});
