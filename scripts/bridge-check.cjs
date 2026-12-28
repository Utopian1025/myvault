// node scripts/bridge-check.cjs [证据目录]
// 对实际 renderer/js/main.js 的 bridgeFrames、rescueFrame、loop 和 tickFrame 做纯时钟模拟。
// 不替换生产函数，不使用浏览器。占位的画面与 DOM 仅测计时、交还与帧数，不作为真实图形证据。
'use strict';
const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
require('node:os').setPriority(16);
const sourceFile=name=>fs.readFileSync(path.join(__dirname,'..','renderer','js',name),'utf8');
const source=sourceFile('main.js');
const start=source.indexOf('let last = performance.now(), acc = 0, lastBeat = 0;');
const end=source.indexOf('function oops(e, where)',start);
assert(start>0&&end>start,'实际主循环行发生改变，请重审测试范围');
const main=new vm.Script(source.slice(start,end)+'\n;globalThis.kick=loop;');
const ww=new vm.Script(sourceFile('worldWindow.js'));
const scenarios=[];
const silence=108,resume=370,eps=.001;
function shot({hz,load,plan,full,fromOrb,boot='ready',gap=0,after=3,phase=0,finishEarly=false,timeline}){
  let now=0,id=0,displayPulses=0,rescues=0,steps=0,mid=0,scheduled=0,done=false;
  let origin='start',priorSignal=null,signal=boot==='ready'?0:null,interrupted=null,resumed=null;
  let lateId,armed=0;
  const pulse=fn=>{
    displayPulses++;priorSignal=signal;signal=now;origin='display';fn(now);
  };
  const queue=new Map(),frames=[],game=[];
  const later=(fn,delay)=>{
    if(fn.name==='rescueFrame')assert(![...queue.values()].some(a=>a.fn.name==='rescueFrame'),'同时排了两次后备刷新');
    queue.set(++id,{at:now+delay,fn,id});return id;
  };
  const raf=fn=>{
    if(!hz)return;
    // 只推迟指定的一次显示回调。普通时钟仍可以执行，中间也可能有较慢的绘制。
    const lost=gap>0&&interrupted==null&&(phase?W.transition()?.t>=phase:displayPulses===after);
    if(lost){interrupted=now;after=displayPulses;}
    const tick=lost?gap:hz<0?[16.67,16.67,700,16.67,50,330,1600][scheduled++%7]:1000/hz;
    const target=later(()=>{
      if(lost)resumed=now;
      pulse(fn);
    },tick);
    if(lost)lateId=target;
  };
  const S={fpFull:full,planetView:fromOrb,fpBox:{size:523,cx:.255,cy:.415},planetBox:{size:204,cx:.848,cy:.736}};
  const G={W:1440,H:852,isle:true,save:{settings:S},mouse:{x:327,y:189,onScreen:true}};
  const controls=[{inert:false},{inert:true}];
  const PP={G,JOURNEY:{icon:()=>''},firstWalk:{active:()=>false},onboard:{active:()=>false},refreshInteractive(){},isle:{
    fpOn:()=>!!G.isle,hot(x,y){const cur=PP.WORLD_WINDOW.hit(x,y);return cur&&{cur,isle:true};}
  }};
  const node=()=>({style:{setProperty(){},removeProperty(){}},classList:{add(){},remove(){},toggle(){}},dataset:{},
    setAttribute(){},addEventListener(){},remove(){},appendChild(){}});
  const document={body:node(),createElement:node,getElementById:node,querySelector:()=>null,querySelectorAll:()=>controls};
  const window={PP,addEventListener(){},matchMedia:()=>({matches:false})};
  let W,goal=!fromOrb,last=Number(fromOrb),tail=null;
  const L={};
  // 桌面版 preload 从脚本第一刻就有报平安的接口。离线手动逐帧只提供所需的通知。
  const native=boot==='restore'||boot==='beforePaint';
  const api=native?{beat(){}}:boot==='manual'?{onWindowHidden(){}}:null;
  window.petAPI=api;
  const ctx=vm.createContext({window,document,PP,performance:{now:()=>now},api,requestAnimationFrame:raf,
    setTimeout:later,clearTimeout:t=>queue.delete(t),
    safe(fn){fn();},oops(e){throw e;},
    update(dt){game.push(dt);},
    render(){
      if(!W.transition())return;
      const a=W.step(now,L);
      const prev=frames.at(-1);
      const streak=origin==='backup'?(prev&&prev.signal===signal?prev.streak:0)+1:0;
      if(origin==='backup'){
        assert(signal==null||now-signal>=silence-eps,'最近 108 毫秒仍有显示刷新，提前使用了后备');
        assert(!prev||now-prev.at>=31.5-eps,'后备在前一次交图后过早接管');
        if(streak===2&&signal!=null){
          assert(now-signal>=resume-eps,'未确认显示持续断流就重复交图');
          const due=Math.max(signal+resume,armed+34,prev.at+Math.max(33.34,load+6));
          assert(now<=due+6+eps,'持续断流后没有及时接管');
        }else if(streak>1){
          assert(now-prev.at<=Math.max(33.34,load+6)+eps,'连续后备节拍中断');
        }
      }else assert(origin==='display'&&now===signal,'渲染来源不明');
      frames.push({at:now,orb:a?a.orb:Number(goal),source:origin,signal,priorSignal,pulses:displayPulses,streak});
      if(a){
        assert(controls.every(item=>item.inert),'中途旧按钮重新可用');
        if(plan===1&&a.t>.56&&mid<2){
          mid++;
          goal=!goal;W.begin(goal);S.planetView=goal;
          assert.equal(a.orb,frames.at(-1).orb);
        }
        if(plan===2&&a.t>.43){W.clear();G.isle=false;tail=now;done=true;}
      }else{W.layout(L,G.W,G.H);W.refresh();tail=now;done=true;}
      const orb=frames.at(-1).orb;
      assert(Math.abs(orb-last)<.071);last=orb;
      now+=load;
    }
  });
  ww.runInContext(ctx);W=PP.WORLD_WINDOW;
  main.runInContext(ctx);
  W.layout(L,G.W,G.H);
  if(boot==='ready')ctx.kick(0);
  else if(boot!=='restore')ctx.kick();
  assert.equal(typeof PP.bridgeFrames,native||boot==='ready'?'function':'undefined');
  assert(![...queue.values()].some(j=>j.fn.name==='rescueFrame'),'静止时启动了后备时钟');
  const previous=[...queue.keys()]; // 初次显示的操作提示有自己的关闭时钟。
  assert(W.begin(goal));S.planetView=goal;
  if(boot==='restore')ctx.kick();
  if(boot==='manual'){
    assert.deepEqual([...queue.keys()],previous,'离线手动预览意外启动了时钟');
    W.clear();
    assert(!W.transition());
    return {boot,full,fromOrb};
  }
  const duration=W.transition().duration;
  function nextUntil(until){
    const next=[...queue.values()].sort((a,b)=>a.at-b.at||a.id-b.id)[0];
    if(!next||next.at>until)return false;
    assert(++steps<2100,'定时器空转');
    queue.delete(next.id);now=Math.max(next.at,now);
    if(next.fn.name==='rescueFrame'){rescues++;origin='backup';}
    next.fn();
    return true;
  }
  if(timeline){
    // 事件脚本只喂指定的真实显示信号。所有普通时钟仍由产品代码调度。
    const advance=at=>{
      assert(now<=at);
      while(nextUntil(at)){}
      now=at;
    };
    for(const [at,action] of timeline.events){
      advance(at);
      if(action==='pulse')pulse(ctx.kick);
      else if(action==='reverse'){
        const current=W.transition(),orb=current.orb;
        goal=!goal;assert(W.begin(goal));S.planetView=goal;
        assert.equal(current,W.transition());assert.equal(current.orb,orb);
      }else if(action==='fold'){
        W.clear();G.isle=false;
        assert(!W.transition()&&!W.bounds());
        assert(!controls[0].inert&&controls[1].inert);
        assert(![...queue.values()].some(j=>j.fn.name==='rescueFrame'),'收起后残留定时器');
      }else if(action==='open'){
        assert(!G.isle);G.isle=true;W.layout(L,G.W,G.H);
        last=Number(S.planetView);goal=!S.planetView;
        armed=now;assert(W.begin(goal));S.planetView=goal;
      }else assert.fail('未知显示事件');
    }
    advance(timeline.until);
    assert.deepEqual(frames.map(r=>[+r.at.toFixed(3),r.source]),timeline.expect,timeline.name);
    assert(rescues<=timeline.wakes,timeline.name+' 断流间隙频繁空转 '+rescues);
  }
  while(!done)assert(nextUntil(Infinity),'过渡耗尽调度却未结束');
  assert(done&&frames.length>=10);
  assert(![...queue.values()].some(j=>j.fn.name==='rescueFrame'),'结束后残留定时器');
  assert(!W.transition());assert(!controls[0].inert&&controls[1].inert);
  if(plan!==2)assert.equal(W.bounds().type,goal?'planet':full?'full':'world');
  if(plan===1)assert.equal(mid,2);
  if(timeline)return {name:timeline.name,full,fromOrb,boot,tail,rescues,frames};
  const dt=frames.slice(1).map((r,i)=>r.at-frames[i].at),atTail=game.length,total=game.reduce((a,b)=>a+b,0);
  const min=Math.min(...dt),max=Math.max(...dt);
  const first=frames[0].at,backup=frames.filter(f=>f.source==='backup');
  // 直接从模拟的绘制开销、交图来源推算。轻负载的屏幕继续使用原来的 13 毫秒节拍。
  // 没有真实刷新时后备时钟自己管节拍，不能凭空进入高负载模式。
  const firstDisplay=frames.findIndex(f=>f.source==='display');
  const spacing=i=>load>=7&&firstDisplay>=0&&i>=firstDisplay?23:13;
  for(const [i,ms] of dt.entries())assert(ms>=spacing(i)-eps,'同一时刻重复交图或重负载下挤占合成时间');
  if(!gap&&hz>=60&&load<7)assert(max<=Math.max(13+1000/hz,load+7)+eps,'轻负载误限帧');
  const period=hz>0?1000/hz:0;
  if(!gap&&hz>=24){
    assert.equal(backup.length,0,'显示正常时后备抢先画了一帧');
    assert(max<=Math.max(40,period,load+7)+eps,'连续显示间隔过长 '+JSON.stringify({hz,load,plan,max,min}));
  }else if(!hz){
    assert.equal(backup.length,frames.length);
    assert(Math.abs(first-(boot==='ready'?silence:34))<eps,'无显示信号时的首帧等待异常');
    const second=boot==='ready'?resume:first+Math.max(33.34,load+6);
    assert(Math.abs(frames[1].at-second)<eps,'无显示信号时的第二帧等待异常');
  }else{
    // 刚错过一次后备检查时最短重试为 6 毫秒。断流前最后一次信号可能刚刚跳过了一张。
    for(const [i,elapsed] of dt.entries()){
      const frame=frames[i],next=frames[i+1];
      const signalAt=next.source==='display'?next.priorSignal:next.signal;
      const slack=signalAt!=null?Math.max(0,signalAt-frame.at):0;
      assert(slack<spacing(i)+eps,'有效的显示信号没有触发绘制');
      // 首张后备之后只等真实刷新。唯独这一个间隔允许延长至原信号后 370 毫秒。
      const waiting=frame.streak===1&&frame.signal!=null&&frame.signal===signalAt;
      const limit=waiting?signalAt+resume-frame.at:silence+slack;
      if(elapsed>Math.max(limit+6,load+7)+eps)
        assert.fail('断流期间画面失去响应 '+JSON.stringify({hz,load,gap,elapsed,slack,frame,next}));
    }
  }
  let handoff;
  if(gap){
    if(finishEarly){
      assert(interrupted!=null&&resumed==null,'预期在没有显示刷新期间已经落定');
      const late=queue.get(lateId),count=frames.length;
      assert(late&&late.at>now,'未保留后到的显示回调');
      queue.delete(lateId);now=late.at;late.fn();
      assert(!W.transition()&&frames.length===count,'迟来的显示信号重放了已结束的运动');
      assert(![...queue.values()].some(j=>j.fn.name==='rescueFrame'),'迟来的显示信号重启了后备时钟');
      assert(!controls[0].inert&&controls[1].inert,'迟来回调锁住了原有控件');
    }
    assert(interrupted!=null&&resumed!=null&&resumed>=interrupted+gap-eps,'未覆盖恢复显示');
    const between=backup.filter(r=>r.pulses===after),post=frames.filter(r=>r.pulses>after);
    const lost=resumed-interrupted;
    if(lost<silence-eps)assert(!between.length,'短暂抖动时启动了后备');
    if(lost>silence+6+eps)assert(between.length,'断流后没有后备交图');
    if(lost<resume-eps)assert(between.length<=1,'短时断流连发两张后备');
    if(!finishEarly&&lost>resume+6+eps)assert(between.length>=2,'持续断流缺少第二张后备');
    assert.equal(backup.length,between.length,'恢复显示后仍在使用后备');
    let wait=null;
    if(finishEarly)assert.equal(post.length,0);
    else{
      assert(post.length&&post.every(r=>r.source==='display'),'未交还给真实刷新');
      wait=post[0].at-resumed;
      assert(wait<=Math.max(load,spacing(frames.indexOf(post[0])-1))+period+eps,'恢复显示后没有及时绘制');
    }
    handoff={gap,after,phase,interrupted,resumed,lost,backup:between.length,wait};
  }
  // tickFrame 最多累计 250 毫秒，单次 update 最多推进 3 个 30Hz 步长。
  // 独立从所有帧的时间戳核算推进次数和被截掉的时间，不能把等待当成多余的游戏步。
  let spent=0,capped=0,ticks=0,updates=0;
  for(const interval of [first,...dt]){
    spent+=Math.min(interval,250);
    capped+=Math.max(0,interval-250);
    const due=Math.floor((spent+.5+1e-7)*.03);
    if(due>ticks){
      if(!(Math.abs(game[updates++]-Math.min(3,due-ticks)/30)<.00001))
        assert.fail('游戏推进不符合 30Hz 累计时间 '+JSON.stringify({boot,hz,plan,load,full,fromOrb,gap,spent,ticks,due,updates}));
      capped+=Math.max(0,due-ticks-3)*1000/30;
      ticks=due;
    }
  }
  assert.equal(updates,atTail,'游戏推进次数错误');
  const expected=(tail-capped)/1000;
  assert(Math.abs(total-expected)<.034,'游戏时钟偏离实际推进时间');
  // worldWindow.step 每次最多推进 39 毫秒，24Hz 和断流时会主动少走一小段，避免相机跳步。
  // 按真实提交间隔逐帧核对其余进度，必须在到达目标的第一帧结束。
  const elapsed=dt.reduce((sum,x)=>sum+Math.min(39,x),0),lostTime=tail-first-elapsed;
  if(plan===0){
    assert(elapsed>=duration-eps&&elapsed-Math.min(39,dt.at(-1))<duration+eps,'过渡提前结束或多停了一帧');
    if(!gap&&load<=24&&(hz===0||hz>=30)){
      // 无刷新时从第一帧开始算，第二帧固定在第 370 ms，仅推进 39 ms。
      const interrupted=!hz&&boot==='ready';
      const wait=interrupted?resume-39:0;
      assert(tail>=duration+wait-eps&&tail<duration+wait+(interrupted?33.34+eps:79),
        JSON.stringify({boot,hz,load,duration,tail,wait}));
    }
  }
  return {boot,hz,load,plan,full,fromOrb,frames:frames.length,updates,displayPulses,rescues,
    backup:backup.length,first,handoff,min,max,capped,drift:Math.abs(total-expected),wallDrift:Math.abs(total-tail/1000),
    duration,tail,lostTime};
}
const scripted=[];
const b=at=>[at,'backup'],d=at=>[at,'display'],p=at=>[at,'pulse'];
const timelines=[
  // 270 毫秒中只补一次。379 和 783 两个回调太近，跳过绘制也必须及时交还后备计时。
  {name:'短断流后只恢复一次',events:[p(270),p(379),p(783)],until:1188,wakes:9,
    expect:[b(108),d(270),b(378),b(487),b(749),b(782.34),b(891),b(1153),b(1186.34)]},
  {name:'每 270 毫秒一条真实信号',events:[270,540,810,1080].map(p),until:1190,wakes:6,
    expect:[b(108),d(270),b(378),d(540),b(648),d(810),b(918),d(1080),b(1188)]},
  {name:'从无刷新到收到首个回调',boot:'restore',events:[p(101)],until:505,wakes:6,
    expect:[b(34),b(67.34),b(100.68),b(209),b(471),b(504.34)]},
  {name:'短暂收起后重开',events:[[127,'fold'],[233,'open']],until:405,wakes:5,
    expect:[b(108),b(370),b(403.34)]},
  {name:'最小化后一直无刷新',events:[[127,'fold'],[800,'open']],until:905,wakes:5,
    expect:[b(108),b(834),b(867.34),b(900.68)]},
  {name:'收起期间刷新',events:[[127,'fold'],p(180),[190,'open']],until:585,wakes:6,
    expect:[b(108),b(288),b(550),b(583.34)]},
  {name:'等待第二张时反向',events:[30,60,90,120,150,180].map(p).concat([[321,'reverse']]),
    until:585,wakes:9,expect:[30,60,90,120,150,180].map(d).concat([b(288),b(550),b(583.34)])}
];
for(const timeline of timelines)for(const full of [false,true])for(const fromOrb of [false,true])
  scripted.push(shot({timeline,full,fromOrb,plan:0,load:0,hz:0,boot:timeline.boot}));
for(const hz of [0,1,-1,24,30,60,90,120,144,165,240])for(const load of [0,5,6.99,7,12,18,22.99,23,24,35,49])
  for(const plan of [0,1,2])for(const full of [false,true])for(const fromOrb of [false,true])
    scenarios.push(shot({hz,load,plan,full,fromOrb}));
const startup=[];
for(const full of [false,true])for(const fromOrb of [false,true]){
  const common={full,fromOrb,plan:0,load:0};
  // 原生在恢复后立即切换，或已有第一次同步 loop() 但没有刷新回调。网页则等到首个有效回调。
  for(const boot of ['restore','beforePaint'])for(const hz of [0,1,-1,60])startup.push(shot({...common,boot,hz}));
  for(const hz of [24,60])startup.push(shot({...common,boot:'web',hz}));
  startup.push(shot({...common,boot:'manual',hz:0}));
}
// 108 毫秒门槛的前后、计时器刚好到期、以及连续几帧没有刷新。包含折返与收回。
const recovery=[];
for(const hz of [24,60,120,165,240])for(const load of [0,18,35])
  for(const gap of [54.5,55,55.5,62,88.34,107.5,108,108.5,115,124,180,246.1,270,355,369.9,370,370.1,377,403.34,540])
    for(const plan of [0,1,2])for(const full of [false,true])for(const fromOrb of [false,true])
      recovery.push(shot({hz,load,plan,full,fromOrb,gap}));
// 在交接控件之前、中心和之后中断。另覆盖后备绘制到终点后才恢复的信号。
const finished=[];
for(const hz of [24,60,120])for(const load of [0,18,49])
  for(const full of [false,true])for(const fromOrb of [false,true]){
    const common={hz,load,full,fromOrb};
    for(const phase of [.32,.51,.68])for(const gap of [88.34,180])for(const plan of [0,1])
      recovery.push(shot({...common,plan,phase,gap}));
    for(const plan of [0,1,2]){
      // 较早断流须留出第二段等待。另保留短至 480 毫秒的迟到回调检验。
      finished.push(shot({...common,plan,phase:plan===2?.29:.82,gap:820,finishEarly:true}));
      finished.push(shot({...common,plan,phase:plan===2?.34:.9,gap:480,finishEarly:true}));
    }
  }
const initial=startup.filter(r=>r.boot!=='manual');
const subset=scenarios.filter(r=>r.load<=24);
const normal=scenarios.filter(r=>r.hz>=24);
const gaps=[...new Set(recovery.map(r=>r.handoff.gap))].map(ms=>{
  const rows=recovery.filter(r=>r.handoff.gap===ms);
  const counts=rows.map(r=>r.backup);
  return {ms,count:rows.length,minBackup:Math.min(...counts),maxBackup:Math.max(...counts)};
});
const report={synthetic:true,total:scenarios.length+startup.length+recovery.length+finished.length+scripted.length,
  silence,resume,scripted:scripted.length,startup:startup.length,manual:startup.length-initial.length,
  recovery:recovery.length,withBackup:recovery.filter(r=>r.backup).length,
  single:recovery.filter(r=>r.backup===1).length,continuous:recovery.filter(r=>r.backup>=2).length,
  maxAt270:Math.max(...recovery.filter(r=>r.handoff.gap===270).map(r=>r.backup)),
  middle:recovery.filter(r=>r.handoff.phase).length,finishedDuringGap:finished.length,
  maxRecoveryWait:Math.max(...recovery.map(r=>r.handoff.wait)),maxInterruptedGap:Math.max(...recovery.map(r=>r.max)),
  normalCount:normal.length,normalBackup:normal.reduce((n,r)=>n+r.backup,0),
  normalMax:Math.max(...normal.map(r=>r.max)),normalDrift:Math.max(...normal.map(r=>r.wallDrift)),
  backupWithoutRAF:scenarios.filter(r=>!r.hz).reduce((n,r)=>n+r.backup,0),
  maxStartupDelay:Math.max(...initial.map(r=>r.tail-r.duration)),maxStartupGap:Math.max(...initial.map(r=>r.max)),
  count:scenarios.length,frames:scenarios.reduce((v,r)=>v+r.frames,0),updates:scenarios.reduce((v,r)=>v+r.updates,0),
  maxGapThrough24ms:Math.max(...subset.map(r=>r.max)),noRAF:scenarios.filter(r=>!r.hz).length,
  minGap:Math.min(...scenarios.map(r=>r.min)),maxGap:Math.max(...scenarios.map(r=>r.max)),
  drift:Math.max(...scenarios.map(r=>r.drift)),wallDrift:Math.max(...scenarios.map(r=>r.wallDrift))};
console.log(JSON.stringify(report));
if(process.argv[2]){
  const folder=path.resolve(process.argv[2]);
  fs.mkdirSync(folder,{recursive:true});
  fs.writeFileSync(path.join(folder,'bridge-check.json'),JSON.stringify({report,gaps,scenarios,startup,recovery,finished,scripted},null,2));
}
