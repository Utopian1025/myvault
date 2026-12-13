// 截取隔离存档中游戏实际渲染的第一人称手部，指定物种、动作和时间点。
// node scripts/test-paws-gpu.cjs ../Desktopia-evidence/B7paws dock,farm,swim,dog,water-60,sow-45,nest-58 1152
'use strict';
const path=require('node:path'),fs=require('node:fs');
const {runPlaytest}=require('./playtest-browser.cjs');
const out=path.resolve(process.argv[2]||'../Desktopia-evidence/B7paws');
const ids=(process.argv[3]||'dock,farm,palm,swim,night,dog,rabbit,duck,cow,crab,water-55,sow-65,nest-66,rod').split(',');
const width=+process.argv[4]||1152,height=(+process.argv[5]||Math.round(width*.603))+44;
const opts={nativeGPU:process.env.DESKTOPIA_GPU==='1',viewport:{width,height},async setup(page){
  page.setDefaultTimeout(90000);
  await page.addInitScript(()=>{
    window.requestAnimationFrame=()=>0;
    let s=97531;Math.random=()=>((s=Math.imul(s,1664525)+1013904223>>>0)/4294967296);
  });
}};
async function capture(page){
  fs.mkdirSync(out,{recursive:true});
  const gpu=await page.evaluate(()=>{
    if(!PP.g3.init())throw Error('WebGL2 未初始化');
    const gl=PP.g3.canvas().getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info');
    const env=PP.env.get();window.sky='day';
    PP.env.get=()=>({...env,time:{...env.time,phase:window.sky},fx:{}});
    PP.season=()=>'summer';
    Object.assign(PP.G.save.settings,{fpKeysHide:true,fpFull:true,fpHands:true,fpMouse:false,isleBg:true,fpQ:'fine',islePix:false});
    PP.setView('isle');PP.isle.sync();PP.isle.fpStart();
    const canvas=document.createElement('canvas');canvas.width=PP.G.W;canvas.height=PP.G.H;
    const x=canvas.getContext('2d');
    window.paint=()=>{
      x.clearRect(0,0,canvas.width,canvas.height);PP.isle.renderBack(x);PP.isle.renderFront(x);
      const fp=PP.isle.fpState();
      if(fp._herr)throw Error(fp._herr);
      if(gl.isContextLost()||gl.getError())throw Error('WebGL 错误');
    };
    window.getShot=()=>{
      const r=PP.isle.rect(),thumb=document.createElement('canvas');
      thumb.width=r.vw;thumb.height=r.vh;
      thumb.getContext('2d').drawImage(canvas,-r.vx0,-r.vy0);
      return thumb.toDataURL().split(',')[1];
    };
    const build=PP.HANDS.build;
    if(!build)throw Error('手部模块尚未加载');
    PP.HANDS.build=(pose,cam,fp)=>{
      const q=window.action,ps={...pose,...q.ps};
      const p=q.p||fp.p;
      const g=build(ps,cam,{...fp,...q.f,p});
      window.lastPaw={v:g.p.length/3,kind:ps.kind,sp:p.d.species};
      return g;
    };
    return ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);
  });
  console.log(gpu);
  const shots=[];
  for(const id of ids) {
    if(!/^[a-z0-9_-]+$/i.test(id))throw Error('机位名不合法');
    const data=await page.evaluate(async id=>{
      const [name,amount,extra,tint]=id.split('-'),u=Number.isFinite(Number(amount))?Number(amount)/100:.55;
      const II=PP.isle,dest=PP.DEST.LIST.includes(name)?name:null;
      if(PP.HORIZON&&!(await PP.HORIZON.prepare(dest).ready))throw Error('远景加载失败 '+name);
      if(dest!==II.dest())II.travel(dest);
      const fp=II.fpState(),S=PP.G.save.settings,dive=name==='swim'||name==='dive';
      S.fpFov=name==='fov'?+amount:78;S.fpDist=fp.camD=0;
      window.sky=name==='night'?'night':name==='dusk'?'dusk':'day';
      if(!dest){
        Object.assign(fp.q,dive?{u:25,v:5,z:-10,lv:1}:{u:24.6,v:50.42,z:name==='glide'?22:.25,lv:1});
        Object.assign(fp,{yaw:dive?1.16:-1.594,pitch:dive?-.41:-.12});
      }
      Object.assign(fp,{swim:dive,under:dive,atPond:dive,camZ:null,eyeH:null,_cam:null,_camT:null,last:performance.now(),vz:0,air:false,fade:0,auto:null,aimT:-Infinity,glide:false,glideT:0,_hL:null,_hR:null});
      if(name==='glide'){fp.air=true;II.fpDebug.glide();if(!fp.glide)throw Error('无法启动滑翔');fp.glideT=performance.now()-800;}
      const sp=PP.SPECIES[name]?name:PP.SPECIES[extra]?extra:'cat',color=PP.SPECIES[name]?amount:tint;
      const coat=PP.SPR.PAL[sp]?.[color]?color:PP.SPECIES[sp].coats[0];
      const q=window.action={ps:{t:name==='palm'?10.96:1.321,tap:name==='tap'?u:1,moving:dive},f:{_hlx:0,_hly:0,_hwk:0,swim:dive},p:PP.Pet.create(sp,coat,'试玩',{shiny:coat==='shiny'})};
      if(name==='glide')q.ps.t=performance.now()/1000;
      if(name==='walk'||name==='run'){
        const run=name==='run';
        Object.assign(q.ps,{walking:true,moving:true,ph:u*Math.PI*4});
        q.f._hwk=run?1.4:1;q.f.keys=new Set(run?['f','run']:['f']);
      }
      if(name==='lean'){q.f._hlx=-8.8;q.f._hly=6.1;}
      if(name==='sit')q.f.pose='sit';
      const actions={water:'water',sow:'sow',pick:'harvest',nest:'harvest',wheat:'harvest',milk:'use',feed:'use',grind:'use',pump:'use',compost:'use',worm:'use',fruit:'harvest',hive:'harvest',fleece:'harvest',rod:'rod',eat:'eat',wood:'wood',snack:'snack',fish:'fish',use:'use'};
      if(actions[name]){
        Object.assign(q.ps,{kind:actions[name],dur:1.15,el:1.15*u,t:2+u*1.15});
        q.f.work={verb:name,site:{i:0},label:name};
        if(name==='pick'&&extra)q.f.work.record={farm:[{crop:extra}]};
        if(name==='rod'||name==='fish')q.f.fish={ph:name==='rod'?'wait':'reel',t0:1000};
      }
      if(name==='carry'||name==='sip'||name==='steam'||name==='art'){
        const coffee={drink:'latte',roast:'medium',grind:'fine',art:'leaf',ice:false,sips:3};
        if(name==='carry')q.f.cup=coffee;
        else {
          const dur=name==='sip'?1.75:name==='steam'?2.3:2.8;
          Object.assign(q.ps,{kind:'use',dur,el:u*dur,t:2+u*dur});
          q.f.work={verb:name,coffee};
        }
      }
      if(name==='eat')q.p.fpFood=PP.econ.edible?.(tint)?tint:'d_milkbread';
      paint();paint();return {id,coat,...window.lastPaw,png:getShot()};
    },id);
    fs.writeFileSync(path.join(out,id+'.png'),Buffer.from(data.png,'base64'));
    delete data.png;console.log(data);shots.push(data);
  }
  fs.writeFileSync(path.join(out,'shots.json'),JSON.stringify({gpu,shots},null,2));
  return {gpu,count:shots.length};
}
runPlaytest(capture,opts).catch(e=>{console.error(e);process.exitCode=1;});
