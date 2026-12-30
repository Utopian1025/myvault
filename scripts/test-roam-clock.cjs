// node scripts/test-roam-clock.cjs OUT
// 在空白平地与合成的 .25 格台阶/墙上运行地表实际键盘、帧循环与物理。
// 这组只检查时钟和按键交界。真实窗口另用 test-native-stride，纵谷实体用 test-depth-stride --clock。
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const out=process.argv[2];
assert(out,'需要证据目录');
require('node:os').setPriority(10);
const read=id=>fs.readFileSync(path.join(__dirname,'../renderer/js',id+'.js'),'utf8').replaceAll('\r','');
const island=read('island'),cut=(a,b)=>{
  const i=island.indexOf(a),j=island.indexOf(b,i);
  assert(i>=0&&j>i,'漫游模块结构已变化，需复查 '+a);
  return island.slice(i,j);
};
const one=(a)=>cut('function '+a+'(','\n  }')+'\n  }';
const src=new vm.Script([
  read('roamInput'),read('groundStep'),
  cut("window.addEventListener('keyup',e=>{if(fp)PP.ROAM_INPUT.up(",'// 滚轮：拉远'),
  cut('function cycleCamera(kind)','function fpAct('),
  cut('function fpGlideKey()', '// 水域跟当前场景走'),
  cut('function fpJump()', '// ---- 鼠标：锁住'),
  cut('function fpStepTo(','/* 站在楼层地面'),
  cut('function controlActor(','// ---- 镜头 ----'),
  cut('function fpFrame(ctx)','fp.tideButton=null;')+'}',
  cut('const PH =',';')+';const VX=.25,VZ=VX;let bodyNow=BODYH;',
  island.split('\n').find(l=>l.includes('const BODYC =')),
  one('blocked'),one('headroom'),one('surf')
].join('\n'),{filename:'roam-clock-surface.js'});
const near=(x,y,eps=1e-7)=>assert(Math.abs(x-y)<eps,'实际 '+x+'，预期 '+y);
const data={clock:[],steps:0,peakSteps:0,largestStep:0,guards:[],jump:[],surfaces:[]};
const no=()=>false,nil=()=>{},yes=()=>true;
function setup(kind='flat',speed=1){
  const f={p:{d:{id:1,species:'cat'},n:{},action:'fp'},q:{u:0,v:0,z:.25,lv:1},
    bob:0,air:false,swim:false,yaw:0,pitch:0,saveT:0,last:0};
  const settings={mainId:1,fpAutoJump:false,fpMap:false,mode:'mini'};
  const events={},G={isle:true,pets:[f.p],uiDrag:false};
  let now=0,menu=false,site=null;
  const on=(event,fn)=>(events[event]??=new Set()).add(fn);
  const emit=(name,evt={})=>{for(const fn of events[name]||[])fn(evt);};
  const ctx={fp:f,G,S:()=>settings,Math,Map,Set,addEventListener:on,performance:{now:()=>now},
    PP:{G,PROTAGONIST:{eyeLevel:()=>5},COFFEE:{record:()=>({})},DEST:{walkPace:(_,q,v)=>v},ui:{toast:nil},g3:{},save:{soon:nil}},
    document:{hidden:false,querySelector:()=>null,addEventListener:on},
    U:{clamp:(v,a,b)=>Math.min(b,Math.max(a,v))},
    fpDist:()=>settings.fpDist||0,stepAt:()=>1,fpSpd:()=>speed,waterAt:()=>null,cliffFace:no,entersBasket:no,
    Z:[-18,.25],vox:null,navC:{V:null},onFloor:yes,solids:()=>[],area:()=>({ramps:[]}),lvAt:()=>1,routeVox:false,voxels:()=>null,
    fpMenu:false,bigMap:null,L:null,F:{},flightDeck:null,tideTrip:null,guided:no,dropOrbit:nil,uiOpen:()=>menu,
    sphere:no,travelling:no,lookOn:no,destId:()=>site,fpSync:nil,fpRemember:nil,fpBar:nil,vale:{consider:nil},lookPref:no};
  ctx.window=ctx;
  vm.createContext(ctx);src.runInContext(ctx);
  f.keys=ctx.PP.ROAM_INPUT.create();
  if(kind==='flat')ctx.surf=()=>({z:.25,lv:1});
  else{
    const nx=156,ny=56,nz=93,u0=-10,v0=-7,g=new Uint8Array(nx*ny*nz);
    // 斜移时肩膀会早于中心碰到墙。台阶高 .75，墙高 15，均为真实体素列。
    for(let i=0;i<nx;i++){
      const x=u0+i/4,top=kind==='steps'?1+Math.min(10,Math.max(0,Math.floor(x)))*3:x>=2?61:1;
      for(let j=0;j<ny;j++)for(let z=0;z<top;z++)g[(z*ny+j)*nx+i]=1;
    }
    ctx.voxels=()=>({nx,ny,nz,g,u0,v0,z0:0});
  }
  const key=(code,pressed=true,opts={})=>emit(pressed?'keydown':'keyup',{
    code,shiftKey:f.keys.has('run'),preventDefault(){this.defaultPrevented=true;},stopImmediatePropagation:nil,...opts});
  const run=()=>{key('ShiftLeft');key('KeyW');};
  const tick=ctx.fpTick;
  let batch=[],hook;
  ctx.fpTick=(dt,at)=>{batch.push({dt,at});tick(dt,at);hook?.();};
  function frame(ms){
    now+=ms;batch=[];
    const a={...f.q};
    ctx.fpFrame(null);
    assert(batch.length>0&&batch.length<=7);
    const total=batch.reduce((n,b)=>n+b.dt,0);
    for(const [i,b]of batch.entries()){
      assert(b.dt>=0&&b.dt<=.050001);
      if(i)near(b.at,batch[i-1].at+b.dt*1000);
      data.largestStep=Math.max(data.largestStep,b.dt);data.steps++;
    }
    data.peakSteps=Math.max(data.peakSteps,batch.length);
    return {ms,n:batch.length,sim:total,d:Math.hypot(f.q.u-a.u,f.q.v-a.v),last:batch.at(-1).at,now};
  }
  return {f,G,ctx,frame,key,run,emit,skip:t=>now+=t,change:s=>{site=s;},menu:v=>{menu=v;},hook:fn=>{hook=fn;}};
}
// 稳定跑速时测每一帧。250 毫秒两侧必须连续，0.5–1 秒逐步削弱旧输入。
{
  const {run,frame,ctx}=setup();
  run();
  for(let i=0;i<32;i++)frame(50);
  const G=ctx.PP.GROUND_STEP;
  let last=1/3;
  for(const ms of [200,249,250,250.000001,251,300,1000/3,334,400,500,500.000001,610,750,890,999,1000,3500]){
    const a=frame(ms);
    if(ms<=500)near(a.sim,Math.min(ms/1000,1/3));
    else if(ms<1000){
      assert(a.sim<=last+1e-12&&a.sim>.049999);
      if(ms===500.000001)near(a.sim,1/3);
      if(ms===750)near(a.sim,(1/3+.05)*.5);
      last=a.sim;
    }else near(a.sim,.05);
    near(a.last,a.now);near(a.d,G.run*a.sim);
    data.clock.push(a);
  }
  for(const pair of [[251,251],[249,251],[250,250.000001],[1000/3,1000/3]]){
    let real=0,d=0;
    for(let i=0;i<12;i++){const a=frame(pair[i%2]);real+=a.ms/1000;d+=a.d;}
    near(d,G.run*real);
  }
}
// 检查连续刷新、按键接管、失焦与位置切换。连按的系统重复不能假冒一次刚按下的键。
for(const mode of ['start','new','held','blur','pagehide','hidden','menu','changed','pending','switch']){
  const m=setup('flat',2.5),{frame,run,f,ctx,key,emit}=m;
  if(mode==='start'){
    const launch=island.match(/keys:PP\.ROAM_INPUT\.create\(\),resumeSteps:(\d+)/);
    assert(launch);f.resumeSteps=+launch[1];run();
    near(frame(451).sim,.05);near(frame(451).sim,.05);
  }else if(mode==='new'){
    frame(16);m.skip(300);run();
    const late=frame(8);
    near(late.sim,.05);assert(late.d<.3);
  }else{
    run();frame(100);frame(100);
    if(mode==='held'){
      m.skip(241);key('KeyW',true,{repeat:true});near(frame(10).sim,.251);
    }else if(mode==='changed'||mode==='switch'){
      if(mode==='switch'){f.depth={index:1};ctx.vale.step=nil;}
      m.hook(()=>{if(mode==='switch')f.depth.index=3;else m.change('lake');});
      const s=frame(251);
      assert(s.n===1&&s.sim<=.05&&s.last<s.now);
      m.hook(null);
      near(frame(290).sim,.05);
    }else if(mode==='pending'){
      f.depth={index:1,pending:true};ctx.vale.step=nil;
      near(frame(490).sim,.05);f.depth.pending=false;near(frame(490).sim,.05);
    }else{
      if(mode==='menu'){m.menu(true);near(frame(300).d,0);m.menu(false);}
      else if(mode==='hidden'){
        ctx.document.hidden=true;emit('visibilitychange');m.skip(1450);
        ctx.document.hidden=false;emit('visibilitychange');
      }else emit(mode);
      key('KeyW',true,{repeat:true,shiftKey:true});assert(!f.keys.size);
      const pause=frame(499);
      near(pause.d,0);near(pause.sim,.05);
      run();frame(100);
    }
  }
  near(frame(251).sim,.251);
  data.guards.push(mode);
}
// 连按只跳一次，松开后第二次真实按下才再起跳。水中保持上浮，松开停。
for(const mode of ['hold','repeat','menu','underwater','used']){
  const m=setup(),{key,f,frame}=m;
  if(mode==='underwater'){
    f.swim=true;key('Space');assert(f.keys.has('up')&&!f.air);
    key('Space',true,{repeat:true});assert(f.keys.has('up')&&!f.air);
    key('Space',false);assert(!f.keys.has('up'));
  }else if(mode==='hold'){
    m.run();frame(100);key('Space');assert(f.air);
    let maxZ=f.q.z,bounces=0;
    for(let i=0;i<60;i++){
      const before=f.air;key('Space',true,{repeat:true});
      if(!before&&f.air)bounces++;
      frame(33);maxZ=Math.max(maxZ,f.q.z);
    }
    assert(!f.air&&!bounces&&maxZ>3);
    key('Space',false);key('Space');assert(f.air);
  }else{
    if(mode==='repeat')m.emit('blur');
    if(mode==='menu')m.menu(true);
    key('Space',true,{repeat:mode==='repeat',defaultPrevented:mode==='used'});
    assert(!f.air&&!f.keys.has('up'));
  }
  data.jump.push(mode);
}
// 同一次按键组合的先后顺序不能决定首帧突然窜出几格。遇到慢帧时只接入新指令已发生的时间。
data.late=[];
for(const mode of ['jumpFirst','runFirst','turn','depthJump','runningTurn','runningJump']){
  const m=setup('flat',2.5),{f,frame,run,key,ctx}=m;
  frame(16);
  const moving=mode.startsWith('running'),depth=mode==='depthJump';
  if(depth){
    // 这里仅检查纵谷的键盘转发与时钟，实际跳跃和顶碰撞在 test-depth-stride 验证。
    f.depth={index:1};ctx.vale.jump=()=>{f.air=true;};ctx.vale.step=nil;
  }
  if(moving){run();for(let i=0;i<12;i++)frame(50);}
  m.skip(318);
  if(mode==='jumpFirst'||depth){key('Space');run();}
  else if(mode==='runFirst'){run();key('Space');}
  else if(mode==='runningJump')key('Space');
  else key('ArrowRight');
  const a=frame(8);
  near(a.sim,moving?.326:.05);
  if(moving)assert(a.d>4);
  else{
    assert(a.d<.25);
    if(mode==='turn'){
      near(f.yaw,.12);
      m.skip(243);key('ArrowRight',true,{repeat:true});
      near(frame(8).sim,.251);near(f.yaw,.12+.251*2.4);
    }else{
      assert(f.air);
      if(!depth)assert(f.q.z>.25&&f.q.z<=1.1);
    }
  }
  data.late.push({mode,sim:a.sim,d:a.d,z:f.q.z});
}
near(data.late[0].d,data.late[1].d);near(data.late[0].z,data.late[1].z);
// 用实际地表碰撞代码复算合成网格，逐帧验证地面高度、点按切镜和收步后能否离开。
for(const kind of ['steps','wall','jumpWall','side'])for(const ms of [1000/30,250,251,1000/3,500])for(const speed of [1,2.5]){
  const m=setup(kind,speed),{frame,f,ctx,key}=m;
  m.run();
  if(kind==='jumpWall')key('Space');
  let sim=0,peak=0,mx=0,above=0;
  for(let i=0;sim<1.48;i++){
    if(i===2)key('KeyV');
    const a=frame(ms);
    sim+=a.sim;
    const {u,v,z}=f.q;
    mx=Math.max(mx,u);peak=Math.max(peak,z);
    if(f.air)above++;
    else near(z,ctx.surf(u,v,z+1).z);
    assert(!ctx.blocked(u,v,z)&&f.keys.has('f')&&f.keys.has('run'));
  }
  assert(!f.air);
  const top={...f.q};
  if(kind==='steps'){
    assert(top.z>=6.25&&top.u>8.8&&f.p.anim==='run');
    near(top.u,ctx.PP.GROUND_STEP.run*speed*(sim-.079*(1-Math.exp(-sim/.079))));
  }else{
    assert(top.u>1.6&&mx<1.801&&f.p.anim==='idle');
    if(kind==='side'){
      key('KeyD');frame(251);frame(251);key('KeyD',false);
      assert(f.q.u<1.801&&f.q.v>1);
    }
    if(kind==='jumpWall')assert(above&&peak>2.6);
  }
  key('KeyW',false);key('ShiftLeft',false);
  const start={...f.q};
  frame(250);frame(250);
  const stop=Math.hypot(f.q.u-start.u,f.q.v-start.v);
  assert(stop<.16);
  const end={...f.q};
  key('KeyS');frame(250);frame(250);key('KeyS',false);
  const back=end.u-f.q.u;
  assert(back>1&&!ctx.blocked(f.q.u,f.q.v,f.q.z));
  data.surfaces.push({kind,ms,speed,top,peak,mx,stop,back});
}
// 方向键完整按下、松开均落在相邻两帧之间。方向与快慢取自按键发生时，结算完不留假按键。
data.taps=[];data.cancel=[];data.tapIssues=[];
function tap(combo,delay,hold,cancel){
  const m=setup(),{f,G,key,frame,ctx}=m;
  frame(16);
  m.skip(delay);
  const fast=combo.includes('+'),diag=combo.includes('D');
  if(fast)key('ShiftLeft');
  key('KeyW');
  if(diag)key('KeyD');
  m.skip(hold);
  key('KeyW',false);
  if(diag)key('KeyD',false);
  if(fast)key('ShiftLeft',false);
  if(cancel==='blur'||cancel==='pagehide')m.emit(cancel);
  if(cancel==='hidden'){ctx.document.hidden=true;m.emit('visibilitychange');}
  if(cancel==='menu')ctx.fpMenu=true;
  if(cancel==='panel')m.menu(true);
  if(cancel==='map')ctx.bigMap={};
  if(cancel==='drag')G.uiDrag=true;
  if(cancel==='place')m.change('lake');
  if(cancel==='species')f.p.d.species='duck';
  if(cancel==='stale')m.skip(505);
  if(cancel==='actor'){
    f.p={...f.p,d:{...f.p.d,species:'duck'}};G.pets=[f.p];
  }
  frame(251-delay-hold);
  const first=Math.hypot(f.q.u,f.q.v);
  if(cancel==='hidden'){ctx.document.hidden=false;m.emit('visibilitychange');}
  ctx.fpMenu=false;ctx.bigMap=null;G.uiDrag=false;m.menu(false);
  for(let i=0;i<15;i++)frame(40);
  const d=Math.hypot(f.q.u,f.q.v),after={...f.q};
  for(let i=0;i<4;i++)frame(251);
  const more=Math.hypot(f.q.u-after.u,f.q.v-after.v);
  const a={combo,delay,hold,cancel,first,d,more,x:f.q.u,y:f.q.v,keys:[...f.keys]};
  const ok=cancel?d===0:(
    first>.005&&f.q.u>0&&Math.abs(f.q.v-(diag?f.q.u:0))<1e-5&&d<(fast?.51:.32)
  );
  if(!ok||more>1e-7||f.keys.size||(f.p.anim!=='idle'&&d>0))data.tapIssues.push(a);
  return a;
}
for(const combo of ['W','Shift+W','WD','Shift+WD']){
  for(const [delay,hold] of [[10,40],[8,80],[81,80],[168,80],[30,120],[10,200]]){
    data.taps.push(tap(combo,delay,hold,null));
  }
  for(const event of ['blur','pagehide','hidden','menu','panel','map','drag','place','actor','species','stale']){
    data.cancel.push(tap(combo,30,80,event));
  }
}
for(const a of data.taps.filter(a=>a.combo.startsWith('Shift+'))){
  const walk=data.taps.find(b=>b.combo===a.combo.slice(6)&&b.delay===a.delay&&b.hold===a.hold);
  if(a.d<=walk.d*1.06)data.tapIssues.push({why:'短按 Shift 加速无效',a,walk});
}
// 将一次按下分散到相邻帧之间的十二个位置。跨过采样点的按键只能结算一次，不能松开又补走。
data.phases=[];data.holds=0;
for(const ms of [1000/60,1000/15,200,251,1000/3]){
  for(const duration of [40,80,120,200]){
    const distances=[];
    for(let i=0;i<12;i++){
      const {key,frame,f,skip}=setup();
      frame(16);
      const at=ms*(i+.5)/12;
      const events=[{t:at,pressed:true},{t:at+duration,pressed:false}];
      for(let t=ms;t<at+duration+720;t+=ms)events.push({t});
      let last=0;
      for(const {t,pressed} of events.sort((a,b)=>a.t-b.t)){
        skip(t-last);last=t;
        if(pressed==null)frame(0);
        else key('KeyW',pressed);
      }
      distances.push(f.q.u);
      assert(f.q.u>.001&&f.q.u<=.84&&!f.keys.size,'帧间轻点漏掉或重复行走 '+[ms,duration,i,f.q.u]);
      near(frame(ms).d,0);
    }
    data.phases.push({ms,duration,distances});
  }
  for(let i=0;i<12;i++){
    const {run,frame,f,skip,key,ctx}=setup();
    frame(16);
    const at=ms*(i+.5)/12;
    skip(at);run();
    let held=0;
    for(let t=0;t<Math.ceil(1100/ms);t++){
      const a=frame(t?ms:ms-at);
      assert(a.d>0&&f.keys.has('run')&&f.keys.has('f'));
      if(!t)near(a.sim,Math.min(ms,Math.max(50,ms-at))/1000);
      held+=a.sim;
    }
    near(f.q.u,ctx.PP.GROUND_STEP.run*(held-.079*(1-Math.exp(-held/.079))));
    const u=f.q.u;
    key('KeyW',false);key('ShiftLeft',false);
    frame(250);frame(250);
    assert(f.q.u-u<.16&&!f.keys.size);
    data.holds++;
  }
}
fs.mkdirSync(out,{recursive:true});
fs.writeFileSync(path.join(out,'clock.json'),JSON.stringify(data,null,2));
console.log(JSON.stringify({clock:data.clock.length,guards:data.guards.length,jump:data.jump.length,late:data.late.length,surfaces:data.surfaces.length,
  steps:data.steps,peak:data.peakSteps,max:data.largestStep,taps:data.taps.length,
  cancelled:data.cancel.length,phases:data.phases.length*12,holds:data.holds,issues:data.tapIssues.length}));
assert(!data.tapIssues.length,'短按未生效或松手后仍在移动，详见 clock.json 的 tapIssues');
