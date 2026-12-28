// node scripts/test-traveller-walk.cjs 目录 [door,stairs,landing,turn] [960x540] [30] [first|back] [cat] [--calm]
// 固定同一镜头、方向键时序和地图终点，逐帧实绘。输出无裁切原图、瞳孔、站位、两脚和手腕。
// 不加播放器平滑或补帧。帧片按模拟时间采样，机器实时帧率另测。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {runPlaytest}=require('./playtest-browser.cjs');
const [folder,route='door,stairs',size='960x540',hz='30',lens='first',species='cat']=process.argv.slice(2);
const width=+size.split('x')[0],height=+size.split('x')[1],fps=+hz,calm=process.argv.includes('--calm');
const dir=path.resolve(folder);
assert(fps>=20&&fps<=144);
const scenes=route.split(',');
const report={width,height,fps,lens,species,calm,runs:[],fail:[]};
fs.mkdirSync(dir,{recursive:true});
const write=()=>fs.writeFileSync(path.join(dir,'walk.json'),JSON.stringify(report,(k,v)=>typeof v==='number'?+v.toFixed(6):v,2));
async function base(page){
  return page.evaluate(async({fps,lens,species,calm})=>{
    const P=PP,I=P.isle,S=P.G.save.settings,D=I.fpDebug,G=P.g3;
    if(!G.init()||!await G.fullWorld())throw Error('启动材质失败');
    Object.assign(S,{fpKeysHide:true,fpMap:true,fpMouse:false,fpHands:true,fpFull:true,fpAutoJump:false,
      fpQ:'fine',fpAdaptive:false,islePix:false,fpDist:lens==='back'?8:0,fpFov:76,fpSpeed:1,weather:'clear',
      seasonFix:'spring',worldHigh:false,sound:false,reduceMotion:calm,quiet:true});
    const env=P.env.get();
    P.env.get=()=>({...env,season:'spring',holiday:null,time:{...env.time,hour:10.3,phase:'day',light:1,minutes:618,rise:6,set:18.15},fx:{}});
    P.season=()=>'spring';
    P.G.save.flags.journalWelcome=1;
    if(!P.JOURNEY.enter(true))throw Error('不能从桌面进入');
    await P.HORIZON.prepare(null).ready;
    const f=I.fpState(),q=f.q;
    if(species!=='cat')f.p.d.species=species;
    f.p.d.seed=91;
    D.rebuild();D.nav();f.keys.clear();f.mx=f.my=null;
    const c=document.createElement('canvas');c.width=P.G.W;c.height=P.G.H;
    const ctx=c.getContext('2d'),gl=G.canvas().getContext('webgl2');
    const real=performance.now.bind(performance);
    let stamp=97123,step=0;
    const snap=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
    const spawn=(u,v,z,yaw,pitch)=>{
      const g=D.surf(u,v,z+.49);
      if(!Number.isFinite(g.z)||D.blocked(u,v,g.z))throw Error('起步受阻 '+[u,v,z]);
      Object.assign(q,{u,v,z:g.z,lv:g.lv});
      f.keys.clear();
      Object.assign(f,{air:false,swim:false,under:false,vz:0,spd:0,crouch:false,crouchT:false,pose:null,auto:null,glide:false,
        yaw,pitch,safe:{...q},okUV:[u,v,g.z],lastP:null,stuckT:0,mapGoal:null,_camT:null,_cam:null,offT:0});
    };
    const run=(key,on)=>on?f.keys.add(key):f.keys.delete(key);
    const key=(code,down)=>window.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code,key:code==='Space'?' ':code,cancelable:true}));
    window.startRoad=name=>{
      stamp+=3000;step=0;f.last=stamp;
      if(name==='stairs')spawn(24,33.6,0,-Math.PI/2,-.22);
      else if(name==='down')spawn(14.4,24,15,0,-.314);
      else spawn(25,49.5,.25,-1.61,-.238);
      for(let j=0;j<12;j++)D.tick(1/fps);
      window.road={name,elapsed:0,done:0,begun:false};
    };
    window.takeSteps=frames=>{
      const pack=[],state=window.road,name=state.name;
      const old=performance.now;
      try{
        performance.now=()=>stamp;
        for(let i=0;i<frames;i++){
          const t=step/fps;
          if(name==='stairs'||name==='down'){
            if(!state.begun&&t>=.5){
              if(!D.go(...(name==='down'?[24,33.6,1]:[14.4,24,2])))throw Error('通路寻路失败');
              state.begun=true;
            }
            if(state.begun&&!f.auto)state.done++;
          }else if(name==='door'){
            run('f',t>=.5&&t<1.7||t>=2.2&&t<3.24);
            run('run',t>=2.59&&t<3.24);
            f.pitch=-.238-.306*snap((t-.57)/.44)+.357*snap((t-1.57)/.61);
          }else if(name==='turn'){
            run('f',t>=.5&&t<1.474||t>=2.92&&t<3.66);
            run('l',t>=1.2&&t<1.73);run('r',t>=1.73&&t<2.27);
            run('b',t>=2.55&&t<2.92);
            f.yaw=-1.61+.936*snap((t-.7)/.81)-1.243*snap((t-2.21)/.71);
            f.pitch=-.471;
          }else if(name==='landing'){
            run('f',t>=.5&&t<2.63);
            if(step===Math.ceil(fps*1.15))key('Space',true);
            if(step===Math.ceil(fps*1.15)+3)key('Space',false);
            f.pitch=-.511;
          }else throw Error(name);
          stamp+=1000/fps;
          f._camT=null;
          ctx.clearRect(0,0,c.width,c.height);
          const ms=real();
          I.renderBack(ctx);I.renderFront(ctx);
          const a=f._hero,r=a?.frame,cam=D.cam(),canvas=G.canvas();
          if(!a||f._herr||f._err||I.fpState()!==f||gl.isContextLost()||gl.getError())throw Error('实机失帧 '+step+' '+(f._herr||f._err||''));
          const cost=real()-ms;
          const world=arr=>arr?.map(p=>P.EQUIPMENT.world(r,p));
          const rec={n:step,t,keys:[...f.keys],foot:[q.u,q.v,q.z],lv:q.lv,air:f.air,yaw:f.yaw,pitch:f.pitch,
            theta:r.rig?.theta,eye:[...a.eyeWorld],ray:cam.eye.slice(),cy:cam.yaw,cp:cam.pitch,third:cam.third,
            anim:r.anim,walk:r.move.walk,swing:r.swing,hand:world(r.wrists),feet:world(r.hind),root:r.origin.slice(),cost,
            auto:!!f.auto,blocked:D.bodyHits(q.u,q.v,q.z,7.8),resolution:[canvas.width,canvas.height]};
          const image=canvas.toDataURL('image/jpeg',.953).split(',')[1];
          step++;
          const done=state.done>=fps*.61||(name==='stairs'||name==='down'?t>=24:name==='landing'?t>=3.35:t>=4.25);
          pack.push({rec,image,done});
          if(done)break;
        }
      }finally{performance.now=old;}
      return pack;
    };
    return {w:c.width,h:c.height,species:f.p.d.species};
  },{fps,lens,species,calm});
}
runPlaytest(async page=>{
  report.viewport=await base(page);
  for(const name of scenes){
    await page.evaluate(n=>startRoad(n),name);
    const rows=[],root=path.join(dir,name);fs.mkdirSync(root,{recursive:true});
    const run={name,rows};report.runs.push(run);
    for(;;){
      const items=await page.evaluate(k=>takeSteps(k),9);
      for(const {image,rec} of items){
        fs.writeFileSync(path.join(root,String(rec.n).padStart(5,'0')+'.jpg'),Buffer.from(image,'base64'));
        rows.push(rec);
      }
      write();if(items.at(-1).done)break;
    }
    const end=rows.at(-1),widths=new Set(rows.map(x=>x.resolution.join('x')));
    const peak=rows.reduce((v,r,i)=>i?Math.max(v,Math.abs(r.eye[2]-rows[i-1].eye[2])):0,0);
    console.log(name,rows.length,[...widths],end.foot,peak);
    if(end.auto||name==='stairs'&&end.lv!==2||name==='down'&&end.lv!==1||
      name==='landing'&&!rows.some(r=>r.air)||rows.some(r=>r.foot.some(x=>!Number.isFinite(x))))report.fail.push(name);
  }
  write();assert.deepEqual(report.fail,[]);
  return report.runs.map(r=>[r.name,r.rows.length]);
},{viewport:{width,height},setup:page=>page.addInitScript(()=>{window.requestAnimationFrame=()=>0;})})
  .catch(e=>{console.error(e);process.exitCode=1;});
