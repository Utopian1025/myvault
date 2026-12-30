// 隐藏的真实 Electron 窗口，合成存档，照常由渲染帧推进。键位走 Chromium 输入通道。
// 禁用系统输入钩子。鼠标甩动只在本页派发，绝不移动桌面光标。
// --circuit 从鸣风峡连续步行、转向、蹲行、起跳和切镜。全程只用窗口键盘，禁止锁鼠标。
// --pine --exit=s|a|d|wa|wd 正面对树停步后脱身。--home --panels 跑着开图再接管。
// --drag --sweep 鼠标持续转向时走和跑。--record 仅采旧版数据，不作验收。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {nativeWorld}=require('./playtest-world-native.cjs');
const pollPage=require('./native-poll.cjs');
const out=path.resolve(process.argv[2]);
fs.mkdirSync(out,{recursive:true});
const flag=k=>process.argv.includes('--'+k);
const opt=(k,d)=>process.argv.find(s=>s.startsWith('--'+k+'='))?.split('=')[1]??d;
const circuit=flag('circuit');
const sweep=flag('sweep'),pine=flag('pine');
if(flag('panels'))assert(flag('home')&&!flag('lock'),'--panels 使用 --home');
if(pine)assert(!['circuit','lock','home','meal','drag'].some(flag),'--pine 是单独的碰撞路线');
if(sweep)assert(flag('drag')&&!flag('lock'),'--sweep 需配合 --drag 在自由鼠标模式下操作');
if(circuit)assert(!['lock','drag','meal','home'].some(flag),'--circuit 限定无菜单、无鼠标的纵谷操作');
const species=opt('species','hedgehog'),spd=+opt('speed',circuit?1:2.5),fov=+opt('fov',circuit?76:110);
const size=+opt('size',690),camera=+opt('dist',0),home=flag('home');
const entry={u:13.07,v:24,z:-33.5,lv:0};
function configure({settings:s,pets}){
  s.fpSpeed=spd;s.fpFov=fov;s.fpDist=camera;s.fpKeysHide=false;
  s.fpSens=2;s.fpMouse=flag('lock');
  Object.assign(pets[0],{species,coat:null});
  // 2.5 倍路线原来会随机撞上 (85.769,84.364) 处的旗形松，无法独立检验落地跑速。
  // 仍走同一条坡道，向后移起点给跳跃留出净空。另从原来实测的着地位置正面对树。
  const from=pine?{u:80.1492,v:83.8517,z:-485.4932,yaw:-6.19558}:
    circuit&&spd>1.8?{u:35,v:78.8512584,z:-510.01453326,yaw:-6.2191}:
    {u:42.8756,v:79.3553,z:-504.6758,yaw:-6.2191};
  if(!home)s.worldPoint={rev:1,actor:'rider',dest:null,...entry,swim:false,crouch:false,yaw:Math.PI,pitch:-.129,safe:entry,t:Date.now(),
    depth:{rev:2,id:'wind',...from,pitch:.0152}};
}
function observe({circuit,expand}){
  const P=window.PP,G=P.G,I=P.isle,M=P.GROUND_STEP;
  const rows=[],events=[],get=()=>I.fpState();
  const now=()=>performance.now();
  let section='load',prev;
  const log=(evt,detail)=>events.push({at:now(),section,evt,detail});
  // 以浏览器真正收到按键的时刻为界。自动化进程和渲染器之间有延迟，不能把松键前的帧算进刹车。
  let armed;
  const mark=(name,when)=>{
    if(armed)throw Error('上一个输入还未触发 '+armed.when);
    if(when){armed={name,when};return;}
    section=name;log('section',name);
  };
  for(const type of ['keydown','keyup','blur','focus','visibilitychange'])window.addEventListener(type,e=>{
    if(armed?.when===type+':'+e.code){const name=armed.name;armed=null;mark(name);}
    log(e.type,e.code);
  },true);
  function snap(){
    const f=get(),g=f?.stride,p=f?.p;
    if(!f)return {hidden:document.hidden,world:G.isle};
    return {q:[f.q.u,f.q.v,f.q.z],yaw:f.yaw,depth:f.depth?.index,load:!!f.depth?.pending,view:G.save.settings.fpDist,active:G.pets.length,
      drag:!!G.uiDrag,turn:!!f.cancelTurn,pose:f.pose,hidden:document.hidden,reading:I.reading(),hero:p.d.species,head:p.headPos,action:p.action,anim:p.anim,curl:p.curlT,hunt:p.cooldown.hunt,
      keys:[...f.keys],visible:!!g?.visible,lock:!!g?.lock,swim:!!f.swim,air:!!f.air,weight:g?.weight,scale:g?.scale,run:g?.run,cy:g?.cy};
  }
  const begin=M.start;
  M.start=function(f,id,h,...rest){
    const g=begin.apply(this,arguments);
    const row={section,t:now(),dt:h,x:f.q.u,y:f.q.v,z:f.q.z,a:f.p.action,anim:f.p.anim,keys:[...f.keys],drag:!!G.uiDrag,turn:!!f.cancelTurn,locked:g.lock,reset:g!==prev,hidden:document.hidden};
    rows.push(row);prev=g;return g;
  };
  const finish=M.finish;
  M.finish=function(f,g,id){
    const result=finish.apply(this,arguments),row=rows[rows.length-1];
    if(row)Object.assign(row,{d:Math.hypot(f.q.u-row.x,f.q.v-row.y),live:g.visible,step:g.contact.length,
      run:g.run,weight:g.weight,cy:g.cy,anim:f.p.anim,speed:Math.hypot(g.vx,g.vy),yaw:f.yaw});
    if(circuit&&row&&section!=='load'&&f.depth&&!f.depth.pending)Object.assign(row,{dx:f.q.u-row.x,dy:f.q.v-row.y,alt:f.q.z,vz:f.vz,
      air:!!f.air,hop:!!g.hop,down:g.landing,crouch:!!f.crouch,read:I.reading(),auto:!!(f.auto||f.depth?.go),
      height:f.q.z-P.DEPTH_WALK.base(P.DEPTH_LAND.level(f.depth.index),f.q.u,f.q.v),lock:!!document.pointerLockElement});
    return result;
  };
  window.runProof={mark,snap,events,rows};
  if(circuit){
    // 真正交给镜头的姿态。一个慢帧内的多个物理子步只算作一个绘制样本。
    const samples=runProof.samples=[],stage=document.getElementById('stage'),paint=I.renderFront;
    I.renderFront=function(ctx){
      const r=paint.apply(this,arguments),f=get(),a=f?._hero,F=a?.frame,b=f?._cam;
      if(ctx.canvas===stage&&F&&b&&f.stride&&section!=='load'){
        const [x,y,z]=a.eyeWorld,g=f.stride;
        samples.push({section,t:now(),n:rows.length,anim:F.anim,cy:g.cy,run:g.run,
          weight:F.move.travel?.weight,landing:F.move.travel?.rise,duck:F.move.duck,
          q:[f.q.u,f.q.v,f.q.z],air:!!f.air,crouch:!!f.crouch,height:z-f.q.z,
          left:F.ankles[0].slice(),right:F.ankles[1].slice(),view:G.save.settings.fpDist,
          mode:G.save.settings.worldHigh?'high':G.save.settings.fpDist<.5?'eyes':'follow',
          boom:f.boom,arm:b.third,eyeGap:Math.hypot(b.eye[0]-x,b.eye[1]-y,b.eye[2]-z)});
      }
      return r;
    };
  }
  if(expand){P.menuRun('expand');return true;}
  return P.JOURNEY.enter();
}
function report({events,rows}){
  const stats={};
  const cuts=events.filter(e=>e.evt==='section');
  for(let i=0;i+1<cuts.length;i++){
    const key=cuts[i].detail,r=rows.filter(x=>x.section===key);
    const wall=(cuts[i+1].at-cuts[i].at)/1000,d=r.reduce((s,x)=>s+(x.d||0),0);
    stats[key]={ticks:r.length,wall:+wall.toFixed(3),sim:+r.reduce((s,x)=>s+x.dt,0).toFixed(3),
      responseMs:r.some(x=>x.d>.001)?+(r.find(x=>x.d>.001).t-cuts[i].at).toFixed(1):null,
      distance:+d.toFixed(3),speed:+(d/wall).toFixed(3),contacts:r.reduce((s,x)=>s+(x.step||0),0),
      stale:r.filter(x=>x.locked).length,reset:r.filter(x=>x.reset).length,slides:r.filter(x=>x.d>.001&&!x.live).length,
      run:r.filter(x=>x.run>.48).length,keys:[...new Set(r.map(x=>x.keys.join('+')))],states:[...new Set(r.map(x=>x.a))]};
    console.log(key,JSON.stringify(stats[key]));
  }
  return stats;
}
// 只录制合成存档的实际游戏帧。播放速度和游戏时钟不受脚本控制。
function recordFrames(){
  const I=PP.isle,proof=window.runProof,paint=I.renderFront,stage=document.getElementById('stage');
  const c=document.createElement('canvas'),k=c.getContext('2d',{alpha:false});
  const frames=proof.frames=[];let last=-Infinity;
  I.renderFront=function(ctx){
    const r=paint.apply(this,arguments),at=performance.now();
    if(ctx.canvas!==stage||at-last<(proof.samples?49:30)||frames.length>=395||!I.fpState())return r;
    last=at;
    const L=I.rect(),scale=stage.width/PP.G.W;
    if(!c.dataset.sized){
      c.width=Math.min(730,Math.round(L.vw*scale));c.height=Math.round(c.width*L.vh/L.vw);
      c.dataset.sized='1';
    }
    k.drawImage(stage,L.vx0*scale,L.vy0*scale,L.vw*scale,L.vh*scale,0,0,c.width,c.height);
    const f=I.fpState();
    frames.push({at,segment:proof.events.at(-1)?.section,keys:[...f.keys],action:f.p.action,
      q:[f.q.u,f.q.v,f.q.z],cy:f.stride?.cy,run:f.stride?.run,
      img:c.toDataURL('image/jpeg',.932).split(',')[1]});
    return r;
  };
  proof.stop=()=>{I.renderFront=paint;return frames.map(({img,...r})=>r);};
}
// 真实操作从正门落地，起身、开图点目的地、路上读图和打开设置、再手动接管。
async function homeRun(page,mark){
  const kb=page.keyboard,wait=ms=>page.waitForTimeout(ms);
  const state=()=>page.evaluate(()=>{
    const I=PP.isle,f=I.fpState();
    return {q:[f.q.u,f.q.v,f.q.z],auto:!!f.auto,goal:!!f.mapGoal,reading:I.reading(),
      pose:f.pose,action:f.p.action,anim:f.p.anim,run:f.stride?.run,keys:[...f.keys]};
  });
  const poll=fn=>pollPage(page,fn,null,{polling:24,timeout:9000});
  await mark('sit','keydown:KeyZ');await kb.press('z');await wait(215);
  assert.equal((await state()).pose,'sit');
  await mark('rise','keydown:KeyW');await kb.down('ShiftLeft');await kb.down('w');await wait(450);
  await mark('still','keyup:KeyW');await kb.up('w');await kb.up('ShiftLeft');await wait(413);
  assert(!(await state()).pose);
  await mark('atlas','keydown:KeyM');await kb.press('m');
  await poll(()=>PP.isle.fpDebug.mapState()?.r);
  const list=await page.evaluate(()=>{
    const m=PP.isle.fpDebug.mapState();
    return m.controls.find(c=>c[4]==='list'&&!m.open)?.slice(0,4);
  });
  if(list)await page.mouse.click(list[0]+list[2]/2,list[1]+list[3]/2);
  await poll(()=>PP.isle.fpDebug.mapState()?.links?.length);
  const choices=await page.evaluate(()=>{
    const I=PP.isle,q=I.fpState().q;
    return I.fpDebug.mapState().links.map(({x,y,w,h,p})=>({x:x+w/2,y:y+h/2,name:p.t,kind:p.kind,
      d:Math.hypot(p.u-q.u,p.v-q.v)})).sort((a,b)=>b.d-a.d);
  });
  console.log('目录',JSON.stringify(choices));
  const to=choices.find(v=>v.d>14&&v.kind!=='water');assert(to);
  await page.mouse.click(to.x,to.y);
  await poll(()=>PP.isle.fpState().auto);
  await mark('route');await wait(435);
  const pauses=[];
  for(const k of ['m','p']){
    const when='keydown:Key'+k.toUpperCase();
    await mark('open-'+k,when);await kb.press(k);await poll(()=>PP.isle.reading());
    const before=await state();await wait(685);const after=await state();
    const moved=Math.hypot(...before.q.map((a,i)=>a-after.q[i]));
    pauses.push({k,before,after,moved});console.log('阅读中',k,moved);
    await mark('resume-'+k,when);await kb.press(k);await poll(()=>!PP.isle.reading());
    await wait(420);
  }
  await mark('take','keydown:KeyS');await kb.down('ShiftRight');await kb.down('s');await wait(480);
  const take=await state();console.log('反向接管',JSON.stringify(take));
  await mark('stop','keyup:KeyS');await kb.up('s');await kb.up('ShiftRight');await wait(430);await mark('end');
  const data=await page.evaluate(()=>({events:runProof.events,rows:runProof.rows,end:runProof.snap()}));
  data.stats=report(data);Object.assign(data,{choices,pauses,take});
  fs.writeFileSync(path.join(out,'home.json'),JSON.stringify(data,null,1));
  if(flag('record'))return;
  assert.equal(data.stats.rise.slides,0,'起身时不应平移');
  assert(data.stats.rise.run>0&&data.stats.rise.distance>.38);
  for(const {k,before,after,moved} of pauses){
    assert(before.auto&&after.auto,'保留原路线');assert(moved<.0001,'读图或操作设置时暂停行路');
    assert.equal(data.stats['open-'+k].distance,0);
    assert(data.stats['resume-'+k].distance>.28,'关闭界面后恢复行路');
    assert.equal(data.stats['resume-'+k].slides,0);
  }
  assert(!take.goal&&!take.auto&&take.action==='fp'&&take.run>.48,'方向键接管寻路');
  assert.equal(data.stats.take.slides,0);assert.deepEqual(data.end.keys,[]);
}
async function saveClip(page){
  const evaluate=fn=>page.evaluate(fn);
  const dir=path.join(out,'frames');fs.mkdirSync(dir,{recursive:true});
  const frames=await evaluate(()=>runProof.stop());
  assert(frames.length>30,'未获得连续画面');
  for(let i=0;i<frames.length;i+=14){
    const images=await page.evaluate(i=>runProof.frames.slice(i,i+14).map(f=>f.img),i);
    for(const [j,src] of images.entries()){
      const name=String(i+j).padStart(4,'0')+'.jpg';
      fs.writeFileSync(path.join(dir,name),Buffer.from(src,'base64'));frames[i+j].name=name;
    }
  }
  fs.writeFileSync(path.join(out,'timeline.json'),JSON.stringify(frames));
}
// 用路径上的自然空地转向和起跳。测试不写角色位置、速度、输入集或相机状态。
async function circuitRun(page,mark,start,guards){
  const key=page.keyboard,wait=ms=>page.waitForTimeout(ms);
  const input=async(label,op,k,ms=0)=>{
    const code=k.length===1?'Key'+k.toUpperCase():k;
    await mark(label,(op==='up'?'keyup:':'keydown:')+code);
    await key[op](k);
    if(ms)await wait(ms);
  };
  const until=(fn,arg)=>pollPage(page,fn,arg,{polling:16,timeout:3800});
  const snapshot=async()=>{
    const data=await page.evaluate(()=>({events:runProof.events,rows:runProof.rows,samples:runProof.samples,end:runProof.snap()}));
    Object.assign(data,{start,guards:guards(),speed:spd,fov,dist:camera});
    const intervals=data.samples.slice(1).map((s,i)=>({segment:s.section,at:s.t,ms:s.t-data.samples[i].t,q:s.q}));
    data.longFrames=intervals.filter(x=>x.ms>125);
    data.maxMs=Math.max(0,...intervals.map(x=>x.ms));
    data.stats=report(data);
    for(const [phase,r] of Object.entries(data.stats)){
      const rows=data.rows.filter(x=>x.section===phase),samples=data.samples.filter(x=>x.section===phase);
      let forward=0,side=0;
      for(const x of rows){
        if(x.dx==null)continue;
        forward+=x.dx*Math.cos(x.yaw)+x.dy*Math.sin(x.yaw);
        side+=x.dy*Math.cos(x.yaw)-x.dx*Math.sin(x.yaw);
      }
      // 起身过程中骨盆和双膝分阶段伸展。比较最后三帧中位值，另存全段中位值，避免将起身中段当站姿。
      const recent=samples.slice(-3).map(x=>x.height).sort((a,b)=>a-b);
      const rank=samples.map(x=>x.height).sort((a,b)=>a-b);
      Object.assign(r,{forward,side,frames:samples.length,animations:[...new Set(rows.map(x=>x.anim))],
        height:rank[Math.floor(rank.length/2)],standing:recent[1],apex:Math.max(0,...rows.map(x=>x.height||0)),
        yaw:rows.at(-1)?.yaw,arm:samples.at(-1)?.arm,mode:samples.at(-1)?.mode});
    }
    // 跑上坡时，脚下的地面在升高。另测相对起跳地面的真实升幅，不能用脚下余隙代替。
    const air=data.rows.filter(x=>x.section==='jump'&&x.air);
    if(air.length&&data.stats.jump)data.stats.jump.rise=Math.max(...air.map(x=>x.alt))-(air[0].alt-air[0].height);
    fs.writeFileSync(path.join(out,'trace.json'),JSON.stringify(data,null,1));
    fs.writeFileSync(path.join(out,'circuit.json'),JSON.stringify(data.stats,null,1));
    fs.writeFileSync(path.join(out,'long-frames.json'),JSON.stringify({maxMs:data.maxMs,longFrames:data.longFrames},null,1));
    console.log('最长实绘间隔',data.maxMs,'毫秒，超过 125 毫秒',data.longFrames.length,'次');
    return data;
  };
  let data;
  try{
    await input('forward','down','w',552);
    await input('low','down','ControlLeft',664);
    await input('up','up','ControlLeft',426);
    await input('toggle','press','c',543);
    await input('tall','press','c',424);
    await until(()=>PP.isle.fpState().q.u>=51.43);
    // 先用方向键改变实际朝向，再将路线对准鸣风峡的空地。在同一组按键中连续跨过八个方位。
    await input('turnR','down','ArrowRight');
    await until(y=>PP.isle.fpState().yaw>y+.425,start.yaw);
    await key.up('ArrowRight');
    await input('turnL','down','ArrowLeft');
    await until(y=>PP.isle.fpState().yaw<y+.032,start.yaw);
    await key.up('ArrowLeft');
    const sector=Math.max(253,Math.min(691,492/spd));
    for(const [name,op,k] of [['frontR','down','d'],['right','up','w'],['backR','down','s'],
      ['back','up','d'],['backL','down','a'],['left','up','s'],['frontL','down','w'],['level','up','a']]){
      await input(name,op,k,sector);
    }
    // 右侧绕开横路上的树根，留出连续跑跳的空间。
    if(await page.evaluate(()=>PP.isle.fpState().q.v<82.03)){
      await input('cross','down','d');
      await until(()=>PP.isle.fpState().q.v>=82.03);
      await key.up('d');
    }
    await input('run','down','ShiftLeft',366);
    await input('jump','press','Space');
    await until(()=>runProof.rows.some(r=>r.section==='jump'&&r.air));
    await until(()=>!PP.isle.fpState().air);
    await mark('landed');await wait(366);
    // 反向跑回已走过的路，切镜时始终保持 Shift 和方向键按下。
    await key.up('w');
    await input('reverse','down','s',399);
    for(const name of ['v1','v2','v3'])await input(name,'press','v',526);
    await input('settle','up','s');
    await key.up('ShiftLeft');await wait(803);
    await mark('end');
  }finally{
    data=await snapshot();
  }
  if(flag('clip'))await saveClip(page);
  validateCircuit(data);
}
function validateCircuit({stats:s,start,end,guards,rows,samples}){
  const ticks=name=>rows.filter(r=>r.section===name&&r.dt>0);
  const pictures=name=>samples.filter(r=>r.section===name);
  const active=rows.filter(r=>r.section!=='load'&&r.section!=='end'&&r.dt>0);
  const firstOff=active.find(r=>r.read||r.hidden||r.locked||r.lock||r.auto||r.reset||r.a!=='fp'||r.dx==null);
  assert(!guards&&!firstOff,'窗口失去操控或重置了步态 '+JSON.stringify(firstOff));
  const travel=active.filter(r=>r.d>.001&&!r.hop&&!r.air);
  assert(travel.length>=75);
  let prev;
  for(const r of active){
    if(prev&&!r.hop&&!r.air&&r.d>.003){
      assert(r.live&&Math.abs(r.cy-prev.cy)>1e-5,'有位移但步态未推进 '+JSON.stringify(r));
    }
    prev=r;
  }
  function stride(name,f,b,running=false){
    const p=s[name],frames=pictures(name),expected=running?'run':'walk';
    assert(p&&p.frames>=3&&p.ticks>=3&&p.distance>.14,name+' 实际行进过短');
    assert((p.forward*f+p.side*b)/Math.hypot(f,b)>p.distance*.81,name+' 方向与按键不符');
    assert(p.animations.includes(expected)&&frames.some(x=>x.anim===expected),name+' 没有实际绘出对应姿态');
    if(running)assert(p.run>=p.ticks*.47,name+' 跑姿不连续');
    else assert.equal(p.run,0,name+' 步行时误跑');
    // 相机切换后，即使计时器正常，实际画出的脚也必须在迈动。
    const lift=side=>Math.max(...frames.map(x=>Math.hypot(...x[side].map((v,i)=>v-frames[0][side][i]))));
    assert(Math.max(lift('left'),lift('right'))>.109,name+' 脚踝停在同一个位置');
  }
  for(const name of ['forward','low','up','toggle','tall','level'])stride(name,1,0);
  for(const [name,f,b] of [['frontR',1,1],['right',0,1],['backR',-1,1],['back',-1,0],['backL',-1,-1],['left',0,-1],['frontL',1,-1]]){
    stride(name,f,b);
    assert(s[name].speed>1.48*spd&&s[name].speed<3.88*spd,name+' 实际水平移速异常');
  }
  assert(s.forward.speed>1.87*spd&&s.turnR.yaw-s.tall.yaw>.35&&s.turnR.yaw-s.turnL.yaw>.29,'方向键未改变实际朝向');
  assert(s.turnL.distance>.16&&s.turnR.distance>.16,'转向期间丢失位移');
  for(const [low,up] of [['low','up'],['toggle','tall']]){
    assert(ticks(low).every(x=>x.crouch)&&ticks(up).every(x=>!x.crouch),'蹲行与解除失效 '+low);
    assert(s[low].speed>.8*spd&&s[low].speed<s[up].speed*.74,'蹲行速度错误 '+low);
    assert(s[low].standing<s[up].standing-.45,'蹲行时眼位未降低 '+low);
    assert(pictures(low).at(-1).duck>.8&&pictures(up).at(-1).duck<.17,'骨架未完成蹲行和起身 '+low);
  }
  stride('run',1,0,true);
  assert(s.run.speed>s.forward.speed*1.48);
  const jump=ticks('jump'),air=jump.filter(r=>r.air);
  assert(air.length>=5&&s.jump.distance>spd*1.9&&s.jump.forward>s.jump.distance*.89,'未真实向前起跳');
  assert(air.every(r=>r.height>0)&&s.jump.rise>3.30&&s.jump.rise<3.54,'跳跃升幅与原运动轨迹不符');
  assert(air.some(r=>r.vz>0&&r.anim==='jump')&&air.some(r=>r.vz<0&&r.anim==='fall'),'缺少上升或下落');
  assert(air.every(r=>!r.step)&&pictures('jump').some(x=>x.air&&x.anim==='jump'),'空中误触地或缺少起跳画面');
  const landing=jump.concat(ticks('landed')).find(r=>r.hop&&!r.air);
  assert(landing&&Math.abs(landing.height)<.001&&landing.down>0,'未接回实地');
  const impact=pictures('jump').concat(pictures('landed')).filter(x=>!x.air&&x.t>=landing.t);
  assert(impact.some(x=>x.landing>0),'骨架没有接到落地缓冲');
  assert(impact.find(x=>x.anim==='run'&&x.weight>.48)?.t-landing.t<235,'落地后未恢复实际迈步');
  stride('landed',1,0,true);
  assert(s.landed.contacts&&s.landed.speed>s.forward.speed*1.54,'落地未恢复跑姿和足音');
  stride('reverse',-1,0,true);
  const modes=camera<.5?['high','follow','eyes']:['eyes','high','follow'];
  for(const [i,mode] of modes.entries()){
    const name='v'+(i+1),p=s[name],shots=pictures(name);
    stride(name,-1,0,true);
    assert(p.mode===mode&&p.speed>3.17*spd&&p.contacts>0,name+' 切镜时中断了跑步或切错方向');
    assert(ticks(name).every(r=>r.run>.48&&r.d>0),name+' 切镜时跑步停顿');
    assert(shots.some(x=>x.mode===mode&&(mode==='eyes'?x.arm===0&&x.eyeGap<.001:
      mode==='high'?x.arm>1.438&&x.boom>.91:x.arm>1.438&&x.boom<.08)),name+' 实际镜头未到位');
  }
  assert(s.settle.distance<=.157,'松键后未及时站稳');
  const still=ticks('settle').slice(-4);
  assert(still.length===4&&still.every(r=>r.d<1e-6&&r.speed===0&&r.weight<.003&&!r.step&&!r.air&&!r.crouch));
  assert.equal(pictures('settle').at(-1).anim,'idle');
  assert.equal(end.action,'fp');assert(!end.reading&&!end.swim&&!end.air);assert.deepEqual(end.keys,[]);
  assert.equal(start.view,end.view);
  console.log('连续操控通过',JSON.stringify({ticks:active.length,frames:samples.length,
    distance:active.reduce((n,x)=>n+x.d,0),rise:s.jump.rise,apex:s.jump.apex,order:modes,rest:s.settle.distance}));
}
// 单独测一次正面撞树、原地握住前进键、松开并向外跑。先从真实地层读取树，
// 若将来布景搬迁，应先重看同机位并调整路线，不能把碰撞缺失当成提速。
async function pineRun(page,mark,guards){
  const kb=page.keyboard,wait=t=>page.waitForTimeout(t);
  const trunk=await page.evaluate(()=>{
    const I=PP.isle,f=I.fpState(),L=I.fpDebug.vale.cache.cells.get(f.depth.index).L;
    const a=L.solids.find(s=>Math.hypot(s.u-85.76947,s.v-84.36417)<.01);
    return a&&{u:a.u,v:a.v,r:a.r,z:a.z,h:a.h};
  });
  assert(trunk&&trunk.h>7&&trunk.r>.6,'未找到预定松树');
  const route=opt('exit','s');
  assert(['s','a','d','wa','wd'].includes(route));
  await kb.down('ShiftLeft');
  await mark('approach','keydown:KeyW');await kb.down('w');
  await wait(710+1280/spd);
  await mark('press');await wait(365);
  if(!route.includes('w')){await mark('release','keyup:KeyW');await kb.up('w');}
  const k=route.at(-1);
  await mark('away','keydown:Key'+k.toUpperCase());
  await kb.down(k);await wait(301+233/spd);
  // 斜行先松横键、再松 W。两件事之间仍在主动直行，刹车只从最后一枚方向键松开时算。
  await mark(route.includes('w')?'straight':'settle','keyup:Key'+k.toUpperCase());
  await kb.up(k);
  if(route.includes('w')){await mark('settle','keyup:KeyW');await kb.up('w');}
  await kb.up('ShiftLeft');await wait(550);await mark('end');
  const v=await page.evaluate(()=>{
    const I=PP.isle,f=I.fpState(),L=I.fpDebug.vale.cache.cells.get(f.depth.index).L;
    const {rows,events,samples}=runProof;
    const bad=rows.filter(x=>x.dx!=null&&(Math.abs(x.height)>.002||PP.DEPTH_WALK.hits(L,x.x+x.dx,x.y+x.dy,x.alt)));
    return {end:runProof.snap(),rows,events,samples,bad};
  });
  const gap=(u,v)=>Math.hypot(u-trunk.u,v-trunk.v)-trunk.r-.363;
  const stats=report(v),active=v.rows.filter(r=>r.dx!=null&&r.dt>0);
  const still=active.filter(r=>r.section==='press'),s=still.at(-1);
  const nearest=Math.min(...active.map(r=>gap(r.x+r.dx,r.y+r.dy)));
  const free=gap(...v.end.q);
  Object.assign(v,{route,trunk,stats,nearest,free,guards:guards()});
  fs.writeFileSync(path.join(out,'pine.json'),JSON.stringify(v,null,1));
  if(flag('clip'))await saveClip(page);
  assert(!v.guards&&!v.bad.length&&nearest>=-1e-5&&nearest<.008,'穿入或未真正遇到树干');
  assert(stats.approach.contacts>=1&&stats.approach.distance>4,'未跑到障碍');
  assert(still.length>=3&&still.every(r=>r.keys.includes('f')&&r.keys.includes('run')));
  assert(stats.press.distance<.005&&!stats.press.contacts&&s.anim==='idle'&&s.speed<.001,'顶着树仍在原地跑步');
  assert(stats.away.distance>1&&stats.away.run>0&&stats.away.contacts>0&&free>.72,'未能离开障碍');
  assert(active.every(r=>!r.locked&&!r.reset&&r.a==='fp'&&(r.d<.001||r.live)));
  assert(!v.end.keys.length&&v.end.anim==='idle'&&stats.settle.distance<.158);
  console.log('正面停步后脱离',route,nearest,free,stats.away.distance,stats.away.responseMs);
}
// 已经在跑，开关地图或设置。按住 Shift，读图时松开 W，关闭后重新按 S。
// 观察实际位移、恢复延迟和按键，不用脚本清空游戏状态。
async function panelRun(page,mark,guards){
  const kb=page.keyboard,wait=ms=>page.waitForTimeout(ms);
  const read=async expected=>pollPage(page,isOpen=>!!PP.isle.reading()===isOpen,expected,{polling:20,timeout:6000});
  for(const [i,k] of ['m','p','m','p','m'].entries()){
    const action='keydown:Key'+k.toUpperCase();
    await kb.down(i%2?'ShiftLeft':'ShiftRight');
    await mark('push'+i,'keydown:KeyW');await kb.down('w');await wait(390);
    await mark('show'+i,action);await kb.press(k);await read(true);
    await wait(185);await kb.up('w');await wait(370);
    await mark('close'+i,action);await kb.press(k);await read(false);await wait(100);
    await mark('again'+i,'keydown:KeyS');await kb.down('s');await wait(531);
    await mark('halt'+i,'keyup:KeyS');await kb.up('s');await kb.up(i%2?'ShiftLeft':'ShiftRight');await wait(367);
  }
  await mark('end');
  const v=await page.evaluate(()=>({rows:runProof.rows,events:runProof.events,end:runProof.snap()}));
  const stats=v.stats=report(v);
  v.guards=guards();
  v.gaps=v.rows.slice(1).map((r,i)=>[r.section,+(r.t-v.rows[i].t).toFixed(1)]).filter(x=>x[1]>125);
  fs.writeFileSync(path.join(out,'panels.json'),JSON.stringify(v,null,1));
  for(let i=0;i<5;i++){
    const push=stats['push'+i],again=stats['again'+i],halt=stats['halt'+i];
    assert(stats['show'+i].distance<.002&&stats['close'+i].distance<.002,'阅读或关图时滑行 '+i);
    assert(push.distance>.35&&push.run>0&&push.slides===0,'开图前没有实际跑动 '+i);
    assert(again.distance>.35&&again.run>0&&again.contacts>0&&!again.slides&&!again.stale,'关图后未接回跑步 '+i);
    assert(halt.distance<=.157,'松开后滑动过远 '+i);
  }
  assert(!v.guards&&!v.end.keys.length&&v.end.anim==='idle'&&v.end.action==='fp');
  console.log('跑步开图恢复',Array.from({length:5},(_,i)=>stats['again'+i].responseMs),'慢帧',v.gaps);
}
async function play(page){
  let guards=0;
  page.on('console',msg=>{if(msg.text().startsWith('[guard]'))guards++;});
  const evaluate=fn=>page.evaluate(fn);
  const snap=()=>evaluate(()=>window.runProof.snap());
  const mark=(name,when)=>page.evaluate(a=>window.runProof.mark(...a),[name,when]);
  const wait=ms=>page.waitForTimeout(ms);
  const shot=async name=>{
    const rect=await evaluate(()=>{const L=PP.isle.rect();return {x:L.vx0,y:L.vy0,width:L.vw,height:L.vh};});
    if(rect.width&&rect.height)await page.screenshot({path:path.join(out,name+'.png'),clip:rect});
  };
  const down=k=>page.keyboard.down(k),up=k=>page.keyboard.up(k);
  const begin=Date.now();
  assert(await page.evaluate(observe,{circuit:circuit||pine,expand:flag('expand')}));
  await pollPage(page,home=>{
    const f=PP.isle.fpState();
    return f&&f.stride&&!document.hidden&&(home||f.depth&&!f.depth.pending);
  },home,{polling:25,timeout:75000}).catch(async e=>{console.log('未就绪',await snap());throw e;});
  console.log('准备入场到首个可用步态',Date.now()-begin,'ms');
  await wait(660);
  const start=await snap();console.log('落点',JSON.stringify(start));
  if(!flag('no-shot'))await shot('arrival');
  assert.equal(start.hero,species);assert.equal(start.view,camera);
  if(flag('panels'))return panelRun(page,mark,()=>guards);
  if(home)return homeRun(page,mark);
  if(flag('clip'))await evaluate(recordFrames);
  if(pine)return pineRun(page,mark,()=>guards);
  if(circuit)return circuitRun(page,mark,start,()=>guards);
  let meal;
  if(flag('meal')){
    await mark('eat');
    await evaluate(()=>{
      const e=PP.econ,p=PP.isle.fpState().p;
      p.n.hunger=52;
      if(!Object.keys(e.E().bag).some(k=>e.E().bag[k]>0&&e.edible(k))){
        const id=Object.keys(e.ITEMS).find(k=>e.edible(k)&&e.ITEMS[k].hunger>0);
        if(!id||!e.give(id,1))throw Error('验收档没有可食用物品');
      }
    });
    await page.keyboard.press('b');
    await page.locator('.seedpick .sp[data-a="feed"]').first().click({timeout:5800});
    if(flag('interrupt'))await wait(310);
    else{
      await wait(4350);
      if(!flag('record'))await pollPage(page,()=>{
        const f=PP.isle.fpState();
        return f.p.action==='fp'&&!f.stride?.lock&&f.p.mealUntil==null&&f.p.fpFood==null;
      },null,{polling:25,timeout:3200});
    }
    meal=await snap();
    const bite=await evaluate(()=>{
      const proof=window.runProof,first=proof.rows.find(r=>r.section==='eat'&&r.a==='fed');
      const done=first&&proof.rows.find(r=>r.t>first.t&&r.section==='eat'&&r.a==='fp');
      return {ate:!!first,returned:!!done,ms:done?Math.round(done.t-first.t):null};
    });
    console.log('餐后',JSON.stringify([meal.action,meal.anim,meal.lock,guards,bite]));
    if(!flag('record')){
      assert(bite.ate,'必须实际进入进食动作');
      if(!flag('interrupt'))assert(bite.returned&&bite.ms<7700,'停止用餐后应自动交还控制');
    }
  }
  const short=flag('short'),long=flag('long');
  let drag,point;
  const arcs=[];
  // 鼠标必须在行进过程中来回转动，仅在按下方向前拖一次无法验证连续转向。
  async function hold(ms,fast){
    if(!sweep)return wait(ms);
    const start=Date.now(),before=await snap();
    let last=before;
    for(const offset of [14,-14,0]){
      await page.mouse.move(point[0]+13+offset,point[1]+1,{steps:4});
      await wait(94);
      const s=await snap();
      const yaw=Math.atan2(Math.sin(s.yaw-last.yaw),Math.cos(s.yaw-last.yaw));
      const distance=Math.hypot(s.q[0]-last.q[0],s.q[1]-last.q[1]);
      arcs.push({fast,offset,yaw,distance,keys:s.keys,live:s.turn&&s.drag&&!s.lock&&s.action==='fp'});
      last=s;
    }
    await wait(Math.max(0,ms-(Date.now()-start)));
  }
  if(flag('drag')){
    point=await evaluate(()=>{const r=PP.isle.rect();return [r.vx0+r.vw/2,r.vy0+r.vh/2];});
    await page.mouse.move(...point);await page.mouse.down();
    await page.mouse.move(point[0]+13,point[1]+1,{steps:3});await wait(86);
    drag=await snap();console.log('拖动视角',JSON.stringify([drag.turn,drag.drag,drag.lock,drag.yaw]));
    assert(drag.turn&&drag.drag,'应按住场景拖动视角');
  }
  await mark('walk','keydown:KeyW');await down('w');await hold(short?670:long?1440:1120,false);
  await mark('sprint','keydown:ShiftLeft');await down('ShiftLeft');await hold(short?640:long?1690:1030,true);
  await mark('ease','keyup:ShiftLeft');await up('ShiftLeft');await wait(short?480:long?1030:640);
  await mark('rest','keyup:KeyW');await up('w');if(drag)await page.mouse.up();await wait(480);
  if(!flag('no-shot'))await shot('before-turn');
  if(!flag('no-mouse')){
    await mark('flick');
    for(let i=0;i<5;i++){
      await page.evaluate(i=>{
        const [x,y]=PP.isle.fpState().p.headPos;
        window.dispatchEvent(new MouseEvent('mousemove',{clientX:x+(i%2?-295:295),clientY:y,bubbles:true}));
      },i);
      await wait(25);
    }
    console.log('转身后',JSON.stringify(await snap()));
    await mark('after','keydown:KeyW');await down('w');await wait(short?690:940);
    await mark('afterFast','keydown:ShiftRight');await down('ShiftRight');await wait(short?610:870);
    await mark('hold');
    if(!flag('no-shot'))await shot('run');
    await up('w');await up('ShiftRight');await mark('release');await wait(420);
  }
  await mark('end');
  if(flag('clip'))await saveClip(page);
  const data=await evaluate(()=>({rows:runProof.rows,events:runProof.events,end:runProof.snap()}));
  Object.assign(data,{start,meal,guards,drag,arcs});data.stats=report(data);
  fs.writeFileSync(path.join(out,'trace.json'),JSON.stringify(data,null,1));
  console.log('终点',JSON.stringify([data.end.q,data.end.keys,data.end.action,data.end.anim,guards]));
  if(!flag('record')){
    const {walk,sprint,ease,after,afterFast}=data.stats;
    assert.equal(start.action,'fp');assert(!start.lock);
    if(drag)assert((!drag.lock||drag.action==='fed')&&!data.end.drag&&!data.end.turn,'压住鼠标转头不能锁腿');
    if(sweep){
      assert.equal(arcs.length,6);
      for(const a of arcs){
        assert(a.live&&a.keys.includes('f')&&a.keys.includes('run')===a.fast,'转向时丢失前进或跑步 '+JSON.stringify(a));
        assert(a.distance>.03&&Math.abs(a.yaw)>.037,'拖动时没有同时转头和迈步 '+JSON.stringify(a));
      }
      for(const i of [0,3]){
        const [a,b,c]=arcs.slice(i,i+3).map(t=>t.yaw);
        assert(a*b<0&&b*c<0&&Math.abs(a+b+c)<.02,'回正后朝向漂移 '+JSON.stringify({a,b,c}));
      }
      console.log('连续转向通过',arcs.map(a=>[+a.yaw.toFixed(3),+a.distance.toFixed(3)]));
    }
    if(meal&&!flag('interrupt'))assert.equal(meal.action,'fp','用餐后应自动恢复');
    for(const phase of [walk,sprint,ease,after,afterFast].filter(Boolean)){
      assert(phase.ticks>=3);
      assert.equal(phase.slides,0,'位移时步态丢失');
      assert.equal(phase.stale,0,'手动时仍被锁住');
    }
    assert(data.stats.rest.distance<=.157,'松开方向键后还在长距离移动');
    assert(walk.speed>spd*1.87&&sprint.speed>walk.speed*1.48,'起跑提速不足');
    // 位置、跑步混合值和脚落地都要成立。仅移动模型或仅切动画都不能通过。
    assert(walk.contacts+ease.contacts>0&&sprint.contacts>0,'走跑期间没有实际落脚');
    assert(ease.speed>spd*1.55&&ease.speed<sprint.speed*.88,'松开 Shift 后未恢复行走速度');
    assert(walk.run===0&&sprint.run>=sprint.ticks*.48&&ease.run<ease.ticks*.5,'走跑姿态不符');
    if(after)assert(after.speed>spd*1.65&&afterFast.speed>after.speed*1.43,'鼠标移动后无法走跑');
    assert.deepEqual(data.end.keys,[]);assert.equal(data.end.action,'fp');
    assert(guards===0,'错误的屏幕越界处置');
  }
}
nativeWorld(play,out,{width:size,height:size,configure}).catch(e=>{console.error(e.stack);process.exitCode=1;});
