// 通过真实门槛后在居民附近站立或蹲下。只调整玩家的观测点，不移动居民，不更改动画或模型。
// node scripts/test-b9-creature-portal.cjs ../Desktopia-evidence/B9/creatures/live forest,pasture,lake 1152 [watch|normal] [cycle]
// cycle 按黄昏、雨天、雪天、夜间顺序给每个岛固定环境，用原有地方气候换算降水。
// watch 沿用设置中的 58° 视角和游戏“观察”动作，等动物自己回头。
'use strict';
const fs=require('node:fs'),path=require('node:path');
const {runPlaytest}=require('./playtest-browser.cjs');
const out=path.resolve(process.argv[2]||'../Desktopia-evidence/B9/creatures/live');
const ids=(process.argv[3]||'forest,pasture,lake').split(',');
const width=+(process.argv[4]||1152),height=Math.round(width*.57)+44,watch=process.argv[5]==='watch';
const lights=process.argv[6]==='cycle'?['dusk','rain','snow','night']:['day'];
async function cross(page,id,back){
  await page.evaluate(({id,back})=>{
    const I=PP.isle,D=I.fpDebug,f=I.fpState(),p=D.portalFrame(I.dest());
    if(I.dest()!==(back?id:null))throw Error('出发点异常 '+id);
    PP.G.save.settings.gateSel=id;
    const u=p.u-p.nx*2.3-p.ny*.32,v=p.v-p.ny*2.3+p.nx*.32,g=D.surf(u,v,p.z+2.1);
    if(!Number.isFinite(g.z)||D.bodyHits(u,v,g.z,7.8))throw Error('门前无法站立 '+id);
    Object.assign(f.q,{u,v,z:g.z,lv:1});
    Object.assign(f,{yaw:Math.atan2(p.ny,p.nx),pitch:.09,air:false,vz:0,swim:false,under:false,auto:null,pose:null,crouch:false,crouchT:false,eyeH:null,camZ:null,_cam:null});
    f.keys.clear();f.keys.add('f');f.keys.add('run');D.doorPush(back);D.doorWalk();
  },{id,back});
  await page.waitForFunction(()=>{const s=PP.isle.fpDebug.portalStatus();if(s.error||s.fallback)throw Error(s.error||s.fallback);return s.ready;},null,{polling:100});
  await page.waitForTimeout(760);
  return page.evaluate(({id,back})=>{
    const I=PP.isle,D=I.fpDebug,f=I.fpState(),target=back?null:id;
    let steps=0;
    for(;steps<240&&I.dest()!==target;steps++){D.tick(1/60);D.doorWalk();}
    f.keys.clear();
    if(I.dest()!==target||f.fade||D.bodyHits(f.q.u,f.q.v,f.q.z,7.8))throw Error('过门失败 '+id);
    return {steps,target,point:{...f.q}};
  },{id,back});
}
async function run(page){
  fs.mkdirSync(out,{recursive:true});
  const gpu=await page.evaluate(()=>{
    if(!PP.g3.init())throw Error('WebGL2 未初始化');
    const gl=PP.g3.canvas().getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info');
    const e=PP.env.get();
    window.creatureWeather=key=>{
      const options={
        day:['day',14.25,1,'summer','clear',{}],
        dusk:['dusk',18.1,.444,'autumn','partly',{cloud:.35}],
        rain:['day',13,1,'spring','rain',{rain:.65,cloud:.95,dark:.2,wind:.6}],
        snow:['day',11,1,'winter','snow',{snow:.6,cloud:.95,dark:.1,wind:.3}],
        night:['night',21.5,0,'summer','clear',{}]
      };
      const [phase,hour,light,season,kind,fx]=options[key];
      const month={winter:0,spring:3,summer:5,autumn:9}[season];
      const date=new Date(2026,month,18,Math.floor(hour),Math.round((hour%1)*60));
      PP.env.get=()=>({...e,date,season,holiday:null,time:{...e.time,phase,hour,light,rise:6,set:18},weather:{...e.weather,kind},fx});
      PP.season=()=>season;
    };
    window.creatureWeather('day');
    Object.assign(PP.G.save.settings,{fpKeysHide:true,fpFull:true,fpHands:true,fpMouse:false,isleBg:true,fpQ:'fine',fpAdaptive:false,islePix:false,fpDist:0,fpFov:78,fpSpeed:1});
    PP.setView('isle');PP.isle.sync();PP.isle.fpStart();
    const canvas=document.createElement('canvas');canvas.width=PP.G.W;canvas.height=PP.G.H;
    const x=canvas.getContext('2d');
    const animals=new Map(),original=PP.PET3DM.put;
    PP.PET3DM.put=function(m,p,u,v,z,yaw,h){
      if(p.wild&&p.groundAt)animals.set(m.pick,{species:p.d.species,pose:p.anim,u,v,z,yaw,h,t:p.t,closed:!!p.blinking,watch:!!p.watch});
      return original.apply(this,arguments);
    };
    window.animalPhoto=(pk,mode)=>{
      const I=PP.isle,D=I.fpDebug,f=I.fpState(),id=I.dest(),a=animals.get(pk);
      PP.G.save.settings.fpFov=mode&&pk?58:78;
      if(pk&&(!mode||mode==='place')){
        if(!a)throw Error('未找到居民 '+pk);
        const crouch=a.h<5.15;
        const timid=['deer','fox','rabbit','arctichare','arcticfox','antelope','marmot','fennec'].includes(a.species);
        const d=mode?Math.max(timid?3.49:2.77,a.h*.854):Math.max(2.2,a.h*.75),E=crouch?3.6:7.2;
        let found=false;
        for(const delta of [.85,-.85,.45,-.45,0,1.4,-1.4,2.1,-2.1,3.14]){
          const angle=a.yaw+delta,u=a.u+d*Math.cos(angle),v=a.v+d*Math.sin(angle),g=D.surf(u,v,a.z+4);
          if(!Number.isFinite(g.z)||D.bodyHits(u,v,g.z,crouch?4.2:7.8)||Math.abs(g.z-a.z)>2.3)continue;
          Object.assign(f.q,{u,v,z:g.z,lv:1});
          Object.assign(f,{yaw:Math.atan2(a.v-v,a.u-u),pitch:Math.atan2(a.z+a.h*.413-g.z-E,d*2.45),eyeH:null,camZ:null,land:0,bob:0,
            camD:0,bankAim:null,auto:null,air:false,swim:false,under:false,crouch,crouchT:crouch,_cam:null,_camT:null});
          found=true;break;
        }
        if(!found)throw Error('找不到安全观察点 '+a.species);
        if(mode==='place')return PP.DEST.observe(id,pk,f.q);
      }
      animals.clear();
      x.clearRect(0,0,canvas.width,canvas.height);
      I.renderBack(x);I.renderFront(x);
      if(f._herr||gl.isContextLost()||gl.getError()||f._cam?.third)throw Error('第一人称渲染异常 '+f._herr);
      const r=I.rect(),thumb=document.createElement('canvas');
      thumb.width=r.vw;thumb.height=r.vh;
      thumb.getContext('2d').drawImage(canvas,-r.vx0,-r.vy0);
      const expected=PP.DEST.wildPositions(id);
      if(!expected.length||expected.some(t=>animals.get(t.pk)?.species!==t.species))throw Error('居民绘制不完整 '+id+' '+JSON.stringify([...animals]));
      if(mode==='wait')return;
      return {pk,fov:PP.G.save.settings.fpFov,subject:pk?animals.get(pk):null,residents:expected.map(t=>t.pk),photo:thumb.toDataURL().split(',')[1],camera:{...f.q,crouch:f.crouch,yaw:f.yaw,pitch:f.pitch}};
    };
    return ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);
  });
  const report={gpu,watch,scenes:[]};
  for(const [i,id] of ids.entries()){
    const lighting=lights[i%lights.length];
    if(lighting!=='day')await page.evaluate(key=>window.creatureWeather(key),lighting);
    if(!/^[a-z]+$/.test(id))throw Error('目的地名异常');
    const arrival=await cross(page,id,false),shots=[];
    const snap=async pk=>{
      let response;
      if(watch&&pk){
        response=await page.evaluate(pk=>window.animalPhoto(pk,'place'),pk);
        for(let j=0;j<3;j++){
          await page.waitForTimeout(118);
          await page.evaluate(pk=>window.animalPhoto(pk,'wait'),pk);
        }
      }
      const {photo,...detail}=await page.evaluate(({pk,watch})=>window.animalPhoto(pk,watch?'record':''),{pk,watch});
      if(response)detail.response=response;
      const name=id+'-'+(pk?pk+'-'+detail.subject.species:'gate')+'.png';
      fs.writeFileSync(path.join(out,name),Buffer.from(photo,'base64'));
      shots.push({name,...detail});
      return detail;
    };
    const first=await snap(0);
    for(const pk of first.residents)await snap(pk);
    const home=await cross(page,id,true);
    report.scenes.push({id,lighting,arrival,home,shots});
    fs.writeFileSync(path.join(out,'portal.json'),JSON.stringify(report,null,2));
    console.log(id,shots.map(x=>x.name).join(', '));
  }
  return {gpu,scenes:report.scenes.length,photos:report.scenes.reduce((n,s)=>n+s.shots.length,0)};
}
runPlaytest(run,{viewport:{width,height},async setup(page){
  page.setDefaultTimeout(180000);
  await page.addInitScript(()=>{
    // 隔离存档，逐帧推进。城门预载由原游戏 Worker 与时钟驱动。
    window.requestAnimationFrame=()=>0;
    let s=13811;
    Math.random=()=>((s=Math.imul(s,1664525)+1013904223>>>0)/4294967296);
  });
}}).catch(e=>{console.error(e);process.exitCode=1;});
