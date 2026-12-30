// 隐藏的真实 Electron 窗口，合成存档，照常由渲染帧推进。键位走 Chromium 输入通道。
// 禁用系统输入钩子。鼠标甩动只在本页派发，绝不移动桌面光标。
// --circuit 从鸣风峡连续步行、转向、蹲行、起跳和切镜。全程只用窗口键盘，禁止锁鼠标。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {nativeWorld}=require('./playtest-world-native.cjs');
const pollPage=require('./native-poll.cjs');
const out=path.resolve(process.argv[2]);
fs.mkdirSync(out,{recursive:true});
const flag=k=>process.argv.includes('--'+k);
const opt=(k,d)=>process.argv.find(s=>s.startsWith('--'+k+'='))?.split('=')[1]??d;
const circuit=flag('circuit');
if(circuit)assert(!['lock','drag','meal','home'].some(flag),'--circuit 限定无菜单、无鼠标的纵谷操作');
const species=opt('species','hedgehog'),spd=+opt('speed',circuit?1:2.5),fov=+opt('fov',circuit?76:110);
const size=+opt('size',690),camera=+opt('dist',0),home=flag('home');
const entry={u:13.07,v:24,z:-33.5,lv:0};
function configure({settings:s,pets}){
  s.fpSpeed=spd;s.fpFov=fov;s.fpDist=camera;s.fpKeysHide=false;
  s.fpSens=2;s.fpMouse=flag('lock');
  Object.assign(pets[0],{species,coat:null});
  if(!home)s.worldPoint={rev:1,actor:'rider',dest:null,...entry,swim:false,crouch:false,yaw:Math.PI,pitch:-.129,safe:entry,t:Date.now(),
    depth:{rev:2,id:'wind',u:42.8756,v:79.3553,z:-504.6758,yaw:-6.2191,pitch:.0152}};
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
  assert(await page.evaluate(observe,{circuit,expand:flag('expand')}));
  await pollPage(page,home=>{
    const f=PP.isle.fpState();
    return f&&f.stride&&!document.hidden&&(home||f.depth&&!f.depth.pending);
  },home,{polling:25,timeout:75000}).catch(async e=>{console.log('未就绪',await snap());throw e;});
  console.log('准备入场到首个可用步态',Date.now()-begin,'ms');
  await wait(660);
  const start=await snap();console.log('落点',JSON.stringify(start));
  if(!flag('no-shot'))await shot('arrival');
  assert.equal(start.hero,species);assert.equal(start.view,camera);
  if(home)return homeRun(page,mark);
  if(flag('clip'))await evaluate(recordFrames);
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
  let drag;
  if(flag('drag')){
    const point=await evaluate(()=>{const r=PP.isle.rect();return [r.vx0+r.vw/2,r.vy0+r.vh/2];});
    await page.mouse.move(...point);await page.mouse.down();
    await page.mouse.move(point[0]+13,point[1]+1,{steps:3});await wait(86);
    drag=await snap();console.log('拖动视角',JSON.stringify([drag.turn,drag.drag,drag.lock,drag.yaw]));
    assert(drag.turn&&drag.drag,'应按住场景拖动视角');
  }
  await mark('walk','keydown:KeyW');await down('w');await wait(short?670:long?1440:1120);
  await mark('sprint','keydown:ShiftLeft');await down('ShiftLeft');await wait(short?640:long?1690:1030);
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
  Object.assign(data,{start,meal,guards,drag});data.stats=report(data);
  fs.writeFileSync(path.join(out,'trace.json'),JSON.stringify(data,null,1));
  console.log('终点',JSON.stringify([data.end.q,data.end.keys,data.end.action,data.end.anim,guards]));
  if(!flag('record')){
    const {walk,sprint,ease,after,afterFast}=data.stats;
    assert.equal(start.action,'fp');assert(!start.lock);
    if(drag)assert((!drag.lock||drag.action==='fed')&&!data.end.drag&&!data.end.turn,'压住鼠标转头不能锁腿');
    if(meal&&!flag('interrupt'))assert.equal(meal.action,'fp','用餐后应自动恢复');
    for(const phase of [walk,sprint,ease,after,afterFast].filter(Boolean)){
      assert(phase.ticks>=3);
      assert.equal(phase.slides,0,'位移时步态丢失');
      assert.equal(phase.stale,0,'手动时仍被锁住');
    }
    assert(data.stats.rest.distance<=.157,'松开方向键后还在长距离移动');
    assert(walk.speed>spd*1.87&&sprint.speed>walk.speed*1.48,'起跑提速不足');
    assert(walk.run===0&&sprint.run>=sprint.ticks*.48&&ease.run<ease.ticks*.5,'走跑姿态不符');
    if(after)assert(after.speed>spd*1.65&&afterFast.speed>after.speed*1.43,'鼠标移动后无法走跑');
    assert.deepEqual(data.end.keys,[]);assert.equal(data.end.action,'fp');
    assert(guards===0,'错误的屏幕越界处置');
  }
}
nativeWorld(play,out,{width:size,height:size,configure}).catch(e=>{console.error(e.stack);process.exitCode=1;});
