// node scripts/test-talent-timing.cjs <out> [--observe]
// 在隔离的游戏时钟下运行真实双击、原生动作、悬停、被打断和着陆，不读取存档，不接收系统事件。
'use strict';
const fs=require('node:fs'),path=require('node:path');
const out=path.resolve(process.argv[2]||'../Desktopia-evidence/B9/b112-valley/talent-timing'),observe=process.argv.includes('--observe');
const timers=new Map(),window={PP:{MODES:[]},addEventListener(){}},document={body:{style:{}},addEventListener(){},hasFocus:()=>true,querySelectorAll:()=>[]};
let time=0,next=0,random=.82;
const fixed=Object.create(Math);fixed.random=()=>random;
const defer=(fn,ms)=>{const key=++next;timers.set(key,{due:time+ms,fn});return key;};
function tickTimers(dt){
  time+=dt*1000;
  for(const [key,{due,fn}] of timers)if(time>=due){timers.delete(key);fn();}
}
const errors=[];
for(const f of ['core','sprites','data','beasts','world','pet','actions','modes','econ']){
  const js=fs.readFileSync(path.join(__dirname,'../renderer/js/'+f+'.js'),'utf8');
  new Function('window','document','setInterval','setTimeout','clearTimeout','Math','console','requestAnimationFrame','performance',js)(
    window,document,()=>0,defer,k=>timers.delete(k),fixed,{warn(){},error:e=>errors.push(String(e)),log(){}},()=>0,{now:()=>time});
}
const PP=window.PP,{G,Pet,SPECIES,ACTIONS}=PP;
let chirps=0,working=false,found=0;
const settings={mode:'mini',size:1,autoQuiet:false,quiet:true,sound:true,names:'never',reduceMotion:false};
Object.assign(PP,{events:{found(){found++;}},audio:{chirp(){chirps++;}},F:{hushed:()=>working},save:{soon(){}},
  mainPet:()=>G.pets[0],scene:{hot:()=>null,active:()=>false},diary:{count(){},add(){}},ui:{modalOpen:()=>false,atPortrait:()=>false}});
Object.assign(G,{save:{settings},W:362,H:228,ground:222,pets:[],all:[],isle:false,bar:null});
const ids=Object.keys(SPECIES);
const report={observe,ids,checks:0,frames:0,channels:{},profiles:{},blocked:{},receipts:[],leaps:{},actions:[],api:{},exceptions:errors};
const check=(ok,key,row)=>{
  report.checks++;
  if(ok)return;
  const r=report.blocked[key]||(report.blocked[key]={count:0,ids:[],first:[]});
  r.count++;if(!r.ids.includes(row.id))r.ids.push(row.id);
  if(r.first.length<4)r.first.push(row);
};
const residue=p=>p.hideFraction!=null||p.eelRoll!=null||p.pounceLift>0||p.talentBeat!=null||p.leanTurn!=null;
function run(id,kind,options={}){
  let {mode='mini',size=1,hz=30,side=1,hover=false,quiet=true,working:work=false,reduce=false,edge=true,
    interrupt=false,rate=.92,bar=false,reminder=false,changing=false,take=null,vzone=false}=options;
  const slot=kind==='special'||kind==='play'?kind:'trick';
  random=rate;timers.clear();chirps=0;working=work;found=0;
  Object.assign(settings,{mode,size,reduceMotion:reduce,quiet});
  Object.assign(G,{W:mode==='mini'?362:601,H:228,ground:222,hoverPet:null,bar:bar?{free:[[45,242]],h:40}:null,particles:[]});
  Object.assign(G.mouse,{onScreen:false,down:false,lastMove:0,x:-100,y:-100});
  const p=Pet.create(id,SPECIES[id].coats[0],id,{shiny:false});
  G.all=G.pets=[p];
  PP.scene.vzone=()=>vzone?[141,443]:null;
  const [lo,hi]=mode==='mini'?PP.miniZone():PP.scene.vzone()||[Math.max(18*G.S,20),G.W-Math.max(18*G.S,20)];
  const start=edge?(side>0?hi:lo):.5*(lo+hi);
  Object.assign(p,{x:start,y:G.ground,facing:side,anim:'idle',eyes:'open',mouth:'w',blinkT:200,blinking:0,
    _shown:true,airborne:false,held:false,sleeping:false,hat:null,scaleMul:1,inDoor:false,outing:null,inDen:false,
    isleHide:false,edgePeek:null,peek:false,carry:null,petting:0,thrown:false});
  p.d.trick=['spin','bow','flip'].includes(kind)?kind:'';
  if(reminder)p.say('测试提醒',99,'remind');
  if(hover)G.hoverPet=p;
  p.run(slot,ACTIONS[slot]);
  let frames=0,min=p.x,max=p.x,top=p.y,maxStep=0,turns=0,aerial=0,pulses=0,loops=0,angle=p.facing,
    altered=0,firstAir=null,landed=0,previousAir=p.airborne,returnAt=null,buried=0,turned=0;
  const anims=new Set([p.anim]);
  while((p.gen||p.airborne)&&frames<10*hz){
    const prev=p.x;
    if(changing&&frames===Math.round(hz*.25))settings.reduceMotion=true;
    p.update(1/hz);tickTimers(1/hz);
    frames++;anims.add(p.anim);
    if(p.facing!==angle)turns++;
    angle=p.facing;
    if(p.transform||p.flying||residue(p))altered++;
    if(p.transform==='buried')buried++;
    if(p.airborne){
      if(firstAir==null)firstAir=frames;
      if(p.transform==='flipV'||p.transform==='rotL'||p.transform==='rotR')turned++;
      aerial++;
    }
    if(!p.airborne&&previousAir)landed++;
    if(Math.abs(p.jy)>.067||Math.abs(p.jsk)>.6)pulses++;
    previousAir=p.airborne;
    min=Math.min(min,p.x);max=Math.max(max,p.x);top=Math.min(top,p.y);maxStep=Math.max(maxStep,Math.abs(prev-p.x));
    if(changing&&settings.reduceMotion&&!p.airborne&&returnAt==null)returnAt=frames;
    if(returnAt!=null&&frames-returnAt>2&&(p.transform||p.airborne||p.flying||p.target!=null))loops++;
    if(take&&frames===take){
      G.mouse.x=p.x;G.mouse.y=p.y-15*G.S;
      const before=residue(p)||p.airborne||!!p.transform||!!p.flying||p.target!=null;
      p.pickUp();
      const locked=p.facing;
      for(let j=0;j<16;j++){p.update(1/hz);tickTimers(1/hz);frames++;}
      check(p.held&&p.anim==='held'&&!p.airborne&&p.facing===locked,'被抱住后还有动作',{id,kind,hz,anim:p.anim,frames});
      check(!p.gen&&!p.target&&!p.flying&&!p.transform&&!p.deskTravel&&!p.talentJump&&!residue(p)&&p.wingAt==null&&!p.pawStep,'被抱住后有残留',{id,kind,hz,frames});
      if(before)report.caught.push(id+'-'+kind);
      break;
    }
    if(interrupt&&frames===1){
      p.interrupt(true);
      const locked=p.facing;
      tickTimers(.31);
      check(locked===p.facing,'打断后仍转身',{id,kind,hz});
      check(!p.gen&&!p.flying&&p.wingAt==null&&!p.talentJump&&!residue(p)&&!p.transform&&!p.pawStep&&p.eyes==='open'&&p.anim==='idle'&&!p.target,'打断残留',{id,kind,anim:p.anim});
      break;
    }
  }
  const row={id,kind,hz,mode,size,side,bar,hover,work,quiet,reduce,rate};
  const bucket=kind==='play'?'play':vzone?'vertical':take?'picked':interrupt?'interrupt':changing?'change':reduce?'reduced':work?'work':hover?'hover':bar?'taskbar':mode;
  report.channels[bucket]=(report.channels[bucket]||0)+1;
  report.frames+=frames;
  if(take){check(p.held,'错过抱起时机',row);return;}
  if(interrupt)return;
  if(reminder)check(p.bubble?.kind==='remind'&&p.bubble.text==='测试提醒','提醒被覆盖',row);
  const chatter=G.particles.filter(x=>x.kind==='text');
  if(quiet||work||reminder){
    check(chirps===0,'静默仍发声',{...row,chirps});
    check(!p.bubble||p.bubble.kind==='remind','强制气泡',{...row,bubble:p.bubble?.kind});
    check(!chatter.length,'非提醒文字',{...row,words:chatter.map(t=>t.text)});
  }
  check(!p.gen&&!p.airborne&&!p.flying&&!p.transform&&!p.pawStep&&p.wingAt==null&&p.talentJump==null&&!residue(p)&&p.target==null&&!p._resume,'未能退出',{...row,frames,anim:p.anim,wait:!!p.waitFn,vy:p.vy});
  check(p.anim==='idle'&&p.eyes==='open'&&p.mouth==='w'&&p.y===p.floor&&Math.abs(p.hopY||0)<.01,'表演后残留',{...row,anim:p.anim,y:p.y,eyes:p.eyes,mouth:p.mouth});
  check(min>=lo-.01&&max<=hi+.01,'移动超界',{...row,lo,hi,min,max});
  check(top>=Math.min(p.floor,35*G.S)-.5,'越过屏幕顶',{...row,top,guard:35*G.S});
  check(turns<7,'反复闪转',{...row,turns});
  if(reduce)check(max-min<.01&&!altered&&!aerial&&!turns&&!pulses,'减少动效仍大幅改变',{...row,altered,aerial,turns,min,max,pulses});
  if(changing)check(!loops,'中途减弱仍新起动作',{...row,loops});
  if(kind==='flip'&&!reduce&&!changing){
    const motion=PP.motionOf(id),high=p.floor-top;
    if(motion==='heavy'||motion==='fixed')
      check(altered>14&&Math.abs(max-min)<.01&&Math.abs(high)<.01&&!aerial&&!landed,'原地翻身或沙窝离地',{...row,aerial,high,altered});
    else if(motion==='swim')
      check(high>=20&&high<=24&&landed===1&&aerial>=12&&turned>10,'水中翻滚弧线',{...row,aerial,high,landed,turned});
    else check(high>=74&&high<=81&&landed===1&&turned>10,'空翻弧线',{...row,high,landed,turned});
    report.leaps[id]={motion,high:+high.toFixed(2),landed,grounded:!aerial};
  }
  if(slot==='trick')check(p.d.stats.tricks===1,'才艺计数',{...row,count:p.d.stats.tricks});
  if(!changing&&!reduce&&slot==='special'&&id==='fox')check(turned>0&&buried>0&&landed===1,'狐狸没有完成扑雪',{...row,turned,buried,landed});
  if(!changing&&!reduce&&slot==='special'&&['parrot','albatross','seagull'].includes(id))check(altered>8,'正常展示被禁用',row);
  if(!changing&&!reduce&&slot==='special'&&id==='penguin'&&!hover&&edge)check(max-min>=5,'边缘原地踏空',{...row,max,min});
  return {frames,time:+(frames/hz).toFixed(3),min,max,maxStep:+maxStep.toFixed(3),turns,aerial,landed,turned,altered,anims:[...anims]};
}
report.caught=[];
for(const id of ids){
  run(id,'special',{size:2,mode:'band',vzone:true,side:-1});
  for(const rate of [.12,.38,.68,.94]){
    run(id,'play',{rate,size:4,mode:'band',vzone:true,side:-1});
    run(id,'play',{rate,size:4,mode:'full',side:1,reduce:true});
  }
  const rate=id==='hedgehog'?.14:.92;
  const paths=report.profiles[id]={};
  for(const side of [-1,1])for(const size of [1,4]){
    const opt={rate,hz:size===1?30:60,side,size};
    const v=run(id,'special',opt);
    if(side>0&&size===1)paths.special=v;
    run(id,'special',{...opt,quiet:false,working:true,reminder:true});
    run(id,'special',{...opt,reduce:true});
    run(id,'trick',{...opt,rate:.92,hover:true});
  }
  run(id,'special',{rate,quiet:false,reminder:true});
  run(id,'special',{rate,bar:true,size:3});
  run(id,'special',{rate,mode:'band',size:3,side:-1});
  run(id,'special',{rate,mode:'full',size:4});
  run(id,'special',{rate,changing:true});
  run(id,'special',{rate,interrupt:true});
  for(const kind of ['spin','flip','bow']){
    paths[kind]=run(id,kind,{size:4,side:-1});
    run(id,kind,{size:1,hover:true});
    run(id,kind,{size:2,reduce:true});
    run(id,kind,{size:3,interrupt:true});
    run(id,kind,{size:3,changing:true});
  }
  if(id==='cat'||id==='hedgehog'||id==='capybara')for(const r of [.12,.57,.94])run(id,'special',{rate:r,hz:30});
}
for(const id of ids){
  run(id,'flip',{size:3,take:15});
  run(id,'special',{size:3,take:{fox:78,arcticfox:61,fennec:62,rabbit:3,arctichare:3,penguin:19,pig:29,polarbear:26,brownbear:26,chick:39,tiger:46}[id]||5});
}
for(const id of ['fox','rabbit','arctichare','penguin','hedgehog','bat','tiger','yak','hippo','gardeneel','pig','polarbear','camel']){
  const runs=[24,30,60,120].map(hz=>run(id,'special',{rate:.22,hz,size:2,side:1,edge:false}));
  report.receipts.push({id,runs});
  const times=runs.map(x=>x.time);
  check(Math.max(...times)-Math.min(...times)<.41,'变帧率时长异常',{id,times});
}
// 非玩家点击的玩耍由实际 decide 分派。控制的是加权抽签结果，保留原本过滤与起动条件。
const weigh=PP.U.weighted,slumber=PP.sleepTime;
try{
  PP.sleepTime=()=>false;
  G.hoverPet=null;G.bar=null;G.W=362;G.H=228;G.ground=222;PP.scene.vzone=()=>null;
  PP.U.weighted=pairs=>pairs.find(a=>a[0]==='play')?.[0]||'idle';
  for(const id of ids){
    random=.77;working=false;G.user.typing=false;
    const p=Pet.create(id,SPECIES[id].coats[0],id,{shiny:false});
    G.pets=G.all=[p];
    Object.assign(p,{x:180,y:222,anim:'idle',_shown:true,blinkT:50,held:false});
    p.n.fun=20;p.n.energy=83;p.sulk=0;
    Object.assign(settings,{mode:'band',size:1,quiet:false,reduceMotion:false});
    p.decide();
    const auto=p.action==='play'&&p._autoPlay;
    check(PP.motionOf(id)==='fixed'?!p._autoPlay:auto,'自主玩耍识别',{id,action:p.action,auto});
    p.interrupt(true);
    p.run('play',ACTIONS.play);
    check(!p._autoPlay,'主动玩耍误判',{id});
    p.interrupt(true);
    Object.assign(settings,{mode:'mini',quiet:true});
    // 真实睡眠生成器，自然醒姿态中按用户主动选择的才艺，搔头后解除，再来一次。
    p.run('sleep',ACTIONS.sleep);
    let asleep=0,awake=0,dist=0;
    const x=p.x;
    for(let j=0;j<520&&p.gen;j++){
      p.update(1/30);report.frames++;
      if(p.sleeping){p.n.bladder=0;asleep++;}
      dist=Math.max(dist,Math.abs(p.x-x));
      if(p.anim==='stretch'&&++awake===7)break;
    }
    check(asleep>0&&awake===7&&!p.sleeping,'睡眠未转苏醒',{id,asleep,awake,anim:p.anim});
    if(PP.motionOf(id)==='fixed')check(dist===0,'睡前沙窝横移',{id,dist});
    p.d.trick='flip';p.run('trick',ACTIONS.trick);
    check(!p.sleeping&&!p.loosen&&p.action==='trick','醒来挡住动作',{id});
    for(let j=0;j<21;j++){
      p.update(1/30);report.frames++;
      if(p.airborne)while(p.airborne&&j<50){p.update(1/30);report.frames++;j++;}
    }
    p.petting=.94;p.run('petted',ACTIONS.petted);
    check(p.action==='petted'&&p.blush&&!residue(p)&&!p.talentJump&&!p.transform,'摸头有残留',{id});
    p.petting=0;
    for(let j=0;j<68&&p.gen;j++){p.update(1/30);report.frames++;}
    check(!p.blush&&!p.sleeping&&p.eyes==='open'&&p.mouth==='w'&&!p.gen,'摸头未还原',{id});
    p.run('special',ACTIONS.special);
    for(let j=0;j<12;j++){p.update(1/30);report.frames++;}
    if(PP.motionOf(id)==='fixed'||id==='hippo'||id==='yak'||id==='camel')check(residue(p),'缺物种专属动作',{id});
    if(!p.airborne){
      p.petting=.65;p.run('petted',ACTIONS.petted);
      check(!residue(p)&&!p.transform&&!p.flying&&p.blush,'摸头打断专属动作残留',{id});
    }
    p.interrupt(true);
    report.actions.push({id,auto,asleep,awake,dist});
  }
}finally{PP.U.weighted=weigh;PP.sleepTime=slumber;}
// 这里只验证共用调度与传入 3D 导航的目标和节奏。地形、姿态另由实景用例负责。
report.isle=[];
G.isle=true;G.hoverPet=null;G.bar=null;G.W=1000;G.H=552;G.ground=528;
Object.assign(settings,{mode:'full',size:2,quiet:false,reduceMotion:true});
for(const id of ['rabbit','arctichare','fox','fennec','tiger','monkey','chick','deer','shark','bat','octopus','pig','cow','camel','penguin','hedgehog']){
  const kind='special',row={id,kind};
  timers.clear();random=.21;
  const moves=[];
  PP.isle={zone:()=>[50,950],scale:()=>2,gotoX(p,x,run){moves.push([x,run]);p.iw=x;},step(p){p.x=p.iw;p.iw=null;}};
  const p=Pet.create(id,SPECIES[id].coats[0],id,{shiny:false});
  Object.assign(p,{x:500,y:528,facing:1,anim:'idle',_shown:true,sleeping:false,held:false,airborne:false});
  G.pets=G.all=[p];
  p.run(kind,ACTIONS[kind]);
  let start=null,frames=0,rolls=0;
  while((p.gen||p.airborne)&&frames<540){
    if(p.airborne&&!start)start=[p.vx,p.vy];
    if(p.transform)rolls++;
    p.update(1/60);tickTimers(1/60);frames++;
  }
  const jump={fox:[120,-620],rabbit:[0,-560],arctichare:[0,-520],fennec:[110,-560],tiger:[220,-380],monkey:[0,-640],chick:[0,-380]}[id];
  if(jump)check(start?.[0]===jump[0]&&start?.[1]===jump[1],'3D 起跳速度改变',{...row,start,jump});
  const calls={deer:[[-72.6,true]],shark:[[90,false],[0,false]],bat:[[-46.4,true],[-92.8,true]],octopus:[[-52.2,true]]}[id];
  if(calls)check(moves.length===calls.length&&calls.every(([dx,run],i)=>Math.abs(moves[i][0]-500-dx)<.001&&run===moves[i][1]),'3D 沿用导航目标',{...row,moves,calls});
  if(['fox','monkey','pig','penguin'].includes(id))check(rolls>0,'3D 失去展示动作',row);
  check(!p.gen&&!p.airborne&&!p.transform&&!p.talentJump&&!p.flying&&p.leanTurn==null,'3D 表演未能退出',{...row,frames});
  report.isle.push({...row,start,frames,rolls,moves,end:p.x});
}
for(const id of ids){
  const p=Pet.create(id,SPECIES[id].coats[0],id,{shiny:false});
  Object.assign(p,{x:500,y:528,facing:1,anim:'idle',_shown:true,sleeping:false,held:false,airborne:false});
  G.pets=G.all=[p];p.d.trick='flip';p.run('trick',ACTIONS.trick);
  let flips=0,n=0,wrong=0;
  while(p.gen&&n<210){p.update(1/60);n++;if(p.transform==='flipV')flips++;if(p.airborne||p.talentJump||residue(p))wrong++;}
  check(!p.gen&&flips>0&&!wrong&&!p.transform&&p.d.stats.tricks===1,'3D 训练翻滚失效',{id,flips,wrong,n});
  report.api[id]={flips,n,wrong};
}
report.ok=!Object.keys(report.blocked).length&&!errors.length;
fs.mkdirSync(out,{recursive:true});
fs.writeFileSync(path.join(out,'timing.json'),JSON.stringify(report,null,2));
console.log({ok:report.ok,ids:ids.length,channels:report.channels,frames:report.frames,checks:report.checks,blocked:Object.fromEntries(Object.entries(report.blocked).map(([k,v])=>[k,v.count])),errors:errors.slice(0,2)});
if(!report.ok&&!observe)process.exitCode=1;
