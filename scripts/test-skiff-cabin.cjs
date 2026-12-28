// --orbit 在松开舵的巡航段手动环看一周，确认机身和方向舵不跟着转，再复位原观察状态。
// 可选 --real 按实际步距让出间隔，以观察背景预热和进入时机。原有快进仍可测慢设备和预热未完成的情况。
// 第五参 --sweep 在入港时连续记录降落全过程的远景切换、镜头与高度。
// 第四参 metro、sea 或 beach 由各自的泊位往返，arrive 由城堡起飞入港并复测离舷石路。
// 单独复现登艇后船、手和世界的取景。在正式泊位开始，后续用按键和实际物理步进。
'use strict';
const fs=require('node:fs'),path=require('node:path');
const {runPlaytest}=require('./playtest-browser.cjs');
require('node:os').setPriority(16);
const out=process.argv[2],width=+process.argv[3]||1128,height=(+process.argv[4]||668)+44;
if(!out)throw Error('缺回放目录');fs.mkdirSync(out,{recursive:true});
runPlaytest(async page=>{
  const site=process.argv[5],town=['metro','sea','beach'].includes(site),arrive=process.argv[5]==='arrive',sweep=process.argv.includes('--sweep'),real=process.argv.includes('--real');
  // 默认检查追艇、手动转向与返航。--eyes 另查第一视角从踏板起步和途中切换。
  const eyes=process.argv.includes('--eyes'),reduced=process.argv.includes('--reduced');
  const boot=await page.evaluate(async ({town,arrive,real,site,eyes,reduced})=>{
    const P=window.PP,I=P.isle,A=P.AIRWAYS,D=I.fpDebug,g=P.g3;
    if(!g.init()||!P.SKIFF3D)throw Error('飞行艇或显卡未就绪');
    const gl=g.canvas().getContext('webgl2');
    const env=P.env.get();P.env.get=()=>({...env,time:{...env.time,phase:'day'},fx:{}});
    Object.assign(P.G.save.settings,{fpKeysHide:true,fpFull:true,fpMouse:false,isleBg:true,fpQ:'fine',islePix:false,fpDist:eyes?0:7,worldHigh:false,fpAdaptive:false,reduceMotion:reduced});
    await P.HORIZON.prepare(null).ready;
    if(!P.JOURNEY.enter(true))throw Error('未进入城堡');
    await A.warm('home');
    if(town){await P.HORIZON.prepare(site).ready;I.travel(site);D.rebuild();await g.fullWorld();}
    const s=A.get(town?site:'home'),b=s.berth,f=I.fpState(),canvas=document.createElement('canvas');
    canvas.width=P.G.W;canvas.height=P.G.H;
    const c=canvas.getContext('2d'),R=I.rect();
    if(town){
      D.nav();if(!D.go(b.u,b.v,1))throw Error('传送门到栈桥不通');
      for(let i=0;i<3200&&f.auto;i++){
        D.tick(1/30);
        if(f.swim||D.bodyHits(f.q.u,f.q.v,f.q.z+.104,7.68))throw Error('落水或撞墙');
      }
      if(Math.hypot(f.q.u-b.u,f.q.v-b.v,f.q.z-b.z)>.316)throw Error('泊位不平');
      window.flyBack=()=>P.SAILING.command(f.voyage,s,true);
    }else Object.assign(f.q,{u:b.u,v:b.v,z:b.z,lv:b.lv});
    const destination=A.get(arrive?'metro':s.key),end=destination.berth;
    if(arrive){
      // 从城堡原泊位起飞，领航器和实况预取仍走正常入口。
      window.flyBack=()=>P.SAILING.command(f.voyage,destination,true);
    }
    window.debark=()=>{
      if(f.voyage||I.dest()!==destination.id||f.swim||f.air)throw Error('落地状态不匹配');
      const dist=Math.hypot(f.q.u-end.u,f.q.v-end.v,f.q.z-end.z);
      if(dist>.326)throw Error('着陆偏离登艇位置 '+dist);
      D.nav();
      const before={...f.q},floor=D.surf(f.q.u,f.q.v,f.q.z+.917).z;
      const tx=end.u-Math.cos(end.out)*3.944,ty=end.v-Math.sin(end.out)*3.944;
      if(!D.go(tx,ty,1))throw Error('靠港后找不到石路');
      const steps=[];
      for(let j=0;j<90&&f.auto;j++){
        D.tick(1/30);
        const {u,v,z}=f.q,real=D.surf(u,v,z+.9).z;
        steps.push([u,v,z,real]);
        if(f.air||f.swim||D.bodyHits(u,v,z+.138,7.33))throw Error('离开栈桥时碰到障碍 '+JSON.stringify(steps.at(-1)));
      }
      const reach=Math.hypot(f.q.u-tx,f.q.v-ty);
      if(!steps.length||f.auto||reach>.781||Math.abs(before.z-floor)>.337)throw Error('没有到达实际石路 '+[floor,reach]);
      return {dist,before,floor,dest:I.dest(),reach,steps};
    };
    Object.assign(f,{camZ:b.z,yaw:b.yaw,pitch:-.24,vz:0,air:false,eyeH:6.55});
    f.keys.clear();
    window.shipFrame=async (dt,until)=>{
      // 航行相机也要逐帧接收时间。只快进物理会把跟随相机留在原来的屋顶后面。
      const n=Math.max(1,Math.ceil(dt*20));
      for(let j=0;j<n;j++){
        const then=performance.now();f.last=then-dt*1000/n;f._cam=null;
        c.clearRect(0,0,canvas.width,canvas.height);
        I.renderBack(c);I.renderFront(c);
        if(f._err||f._herr||gl.getError()||gl.isContextLost())throw Error(f._err||f._herr||'渲染失败');
        if(until&&f.voyage?.phase===until)break;
        if(real)await new Promise(done=>setTimeout(done,Math.max(1,dt*1000/n-(performance.now()-then))));
        else if(arrive&&j%6===5)await new Promise(done=>setTimeout(done,1));
      }
      const clip=document.createElement('canvas');
      const r=I.rect();clip.width=r.vw;clip.height=r.vh;
      clip.getContext('2d').drawImage(canvas,-r.vx0,-r.vy0);
      const a=f.voyage;
      return {png:clip.toDataURL().split(',')[1],mode:D.sailChart()?'chart':a?.view||'walk',phase:a?.phase,clock:a?.tm,
        landing:a&&P.SAILING.crossing(a),delay:a&&P.SAILING.stepDelay(a.stroll?.turn),position:[f.q.u,f.q.v,f.q.z],z:a?.z,wing:a?.wing,roll:a?.roll,cam:a?.camera,
        flight:a&&{island:a.island,full:a.full,detail:a.detail,inside:a.cam?.cabin,first:a.fromEyes,x:a.x,y:a.y,d:A.nearest(a.x,a.y).distance,
          targetD:Math.hypot(a.x-destination.port[0],a.y-destination.port[1]),speed:a.speed,turn:a.turn,yaw:a.yaw,range:a.range}};
    };
    return [s.key,A.shells.size,R.vw,R.vh,.82+.43*b.offset,.82+.43*end.offset];
  },{town,arrive,real,site,eyes,reduced});
  const rows=[];
  async function frame(name,dt,mode,until,soft=false){
    const a=await page.evaluate(([t,until])=>window.shipFrame(t,until),[dt,until]);
    if(!soft&&until&&a.phase!==until)throw Error('未进入航行阶段 '+until);
    fs.writeFileSync(path.join(out,name+'.png'),Buffer.from(a.png,'base64'));delete a.png;
    rows.push({name,...a});console.log(name,a.mode,a.phase,a.z);
    fs.writeFileSync(path.join(out,'frames.json'),JSON.stringify({boot,rows},null,2));
    if(a.mode!==mode)throw Error('没有进入 '+mode);
    return a;
  }
  await frame('01-walk',0,'walk');
  await page.keyboard.press('o');await frame('02-chart',0,'chart');
  const across=boot[4];
  const start=eyes?'cabin':'chase';
  await page.keyboard.press('Space');
  // 保留刚按下登艇后同一时刻的截图。转身结束再按板上进程取样，避免把站在岸上误算到握舵。
  const first=await frame('03-board',across*.213,start);
  if(first.delay>0&&!reduced)await frame('03a-pivot',first.delay,start);
  if(first.delay>.515001||reduced&&first.delay)throw Error('转身等待过长');
  await frame('03b-plank',across*.303,start);
  await frame('03c-door',across*.174,start);
  await frame('03d-heel',across*.187,start);
  await frame('03e-turn',across*.123,start);
  const grip=await frame('03f-grip',.627,start);
  if(grip.landing?.progress!==1||grip.clock<across+.58)throw Error('还没走进舱就开始转舵');
  if(eyes){
    await page.keyboard.press('v');await frame('03g-elevate',.553,'high');
    await page.keyboard.press('v');await frame('03h-chase',.68,'chase');
  }
  await frame('04-rising',.927,'chase');
  await frame('05-road',1.947,'chase');
  await frame('05-sky',3.04,'chase');
  if(process.argv.includes('--orbit')){
    const start=await page.evaluate(()=>{
      const I=PP.isle,f=I.fpState().voyage;
      return {look:I.orbit(),yaw:f.yaw,manual:f.orbit||null};
    });
    const turn=x=>Math.atan2(Math.sin(x),Math.cos(x));
    const orbit=[];
    let angle=0,last=start.look.yaw;
    try{
      for(let i=1;i<=16;i++){
        const yaw=start.look.yaw+i*Math.PI/8,pitch=start.look.pitch-.234*Math.sin(i*Math.PI/8);
        await page.evaluate(look=>PP.isle.orbit(look),{yaw,pitch});
        const image=await frame('05z-'+String(i).padStart(2,'0'),.232,'chase');
        const state=await page.evaluate(()=>{
          const f=PP.isle.fpState().voyage;
          return {yaw:f.shotYaw,pitch:f.shotPitch,turn:f.turn,ship:f.yaw};
        });
        const error=Math.abs(turn(state.yaw-yaw)),drift=Math.abs(turn(state.ship-start.yaw));
        const step=turn(state.yaw-last);angle+=step;last=state.yaw;
        orbit.push({...state,error,drift,step});
        fs.writeFileSync(path.join(out,'orbit.json'),JSON.stringify({start,angle,orbit},null,2));
        if(!image.cam||!image.cam.eye.every(Number.isFinite)||image.phase!=='fly')throw Error('环看期间脱离驾驶');
        if(drift>.026||Math.abs(state.turn)>.014)throw Error('环看带动方向舵 '+drift);
        if(step<=0||step>.62||error>.272||Math.abs(state.pitch-pitch)>.212)throw Error('相机没有稳定跟随 '+JSON.stringify(orbit.at(-1)));
      }
    }finally{
      await page.evaluate(old=>PP.isle.orbit(old),start.manual);
    }
    if(Math.abs(angle-2*Math.PI)>.272)throw Error('环看未闭合 '+angle);
    await frame('05z-reset',.438,'chase');
  }
  const turning=process.argv.includes('--cockpit');
  await page.keyboard.press('v');
  if(turning)for(let i=0;i<=15;i++)await frame('06a-'+('0'+i).slice(-2),.033,'cabin');
  await frame('06-wheel',.18,'cabin');
  await page.keyboard.down('d');await page.keyboard.down('w');
  await frame('07-tilt',.48,'cabin');
  await page.keyboard.press('v');
  if(turning)for(let i=0;i<=15;i++)await frame('07a-'+('0'+i).slice(-2),.033,'high');
  await frame('08-overhead',.64,'high');
  await page.keyboard.up('d');await page.keyboard.up('w');
  await page.keyboard.press('v');await frame('09-home',.81,'chase');
  // Home 走正式的领航和降落流程。只在进入离艇段时分帧，不人为设置靠岸位置。
  if(town||arrive)await page.evaluate(()=>window.flyBack());else await page.keyboard.press('Home');
  if(arrive){
    await frame('09b-offshore',6,'chase');
    await frame('09c-town',5.75,'chase');
  }
  if(arrive&&sweep){
    for(const [prefix,mode,limit,interval] of [['09d','land',84,.23],['10b','leave',39,.148]]){
      let reached=false;
      for(let j=0;j<limit;j++){
        const stamp=prefix+'-'+String(j).padStart(2,'0');
        const a=await frame(stamp,interval,'chase',mode,true);
        if(a.phase===mode){
          fs.copyFileSync(path.join(out,stamp+'.png'),path.join(out,(mode==='land'?'10-land':'11-stand')+'.png'));
          reached=true;break;
        }
      }
      if(!reached)throw Error('等待收翼过久 '+mode);
    }
  }else{
    await frame('10-land',arrive?37:19,'chase','land');
    await frame('11-stand',16,'chase','leave');
  }
  await frame('11b-rise',.56,'chase');
  await frame('11c-free',.49,'chase');
  await frame('11d-turn',.315,'chase');
  const cross=boot[5];
  await frame('11e-gap',cross*.345-.315,'chase');
  await frame('11f-plank',cross*.267,'chase');
  await frame('11g-shore',cross*.286,'chase');
  await frame('12-walk',cross*.16+.138,'walk');
  if(town||arrive){
    const steps=await page.evaluate(()=>window.debark());
    fs.writeFileSync(path.join(out,'landing.json'),JSON.stringify(steps,null,2));
    await frame('13-street',.224,'walk');
  }
  return {boot,n:rows.length};
},{nativeGPU:process.env.DESKTOPIA_GPU==='1',viewport:{width,height},async setup(page){
  page.setDefaultTimeout(125000);
  await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;});
}}).catch(e=>{console.error(e);process.exitCode=1;});
