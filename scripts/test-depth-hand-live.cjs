// 以正式存档落在动作前两步，按键启动，对同一物理帧分别从角色的眼位和外侧取样。
// 特写仅移动观察相机，取景前后逐顶点及逐骨骼检查同姿势。
'use strict';
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {runPlaytest}=require('./playtest-browser.cjs');
const [out,who='cat',verbs='reeds,sluice,vent',steps='46',angles='eye,side',res='1120x672']=process.argv.slice(2);
const dir=path.resolve(out),[width,height]=res.split('x').map(Number);
const reverse=process.argv.includes('--reverse');
const report={who,verbs,steps,angles,width,height,reverse,photos:[]};
fs.mkdirSync(dir,{recursive:true});
const write=()=>fs.writeFileSync(path.join(dir,'profile.json'),JSON.stringify(report,null,2));
async function test({who,verbs,steps,angles,reverse}){
  const P=window.PP,I=P.isle,G=P.g3,D=I.fpDebug,W=D.vale,Y=P.DEPTH_LAND,S=P.G.save.settings;
  const real=performance.now.bind(performance),sleep=t=>new Promise(r=>setTimeout(r,t));
  Object.assign(S,{fpKeysHide:true,fpMap:false,fpMouse:false,fpHands:true,fpFull:true,fpAutoJump:false,
    fpQ:'fine',fpAdaptive:false,islePix:false,fpDist:0,fpFov:76,fpSpeed:1,weather:'clear',seasonFix:'spring',
    worldHigh:false,sound:false,reduceMotion:false,quiet:true});
  const env=P.env.get();
  P.env.get=()=>({...env,season:'spring',holiday:null,time:{...env.time,hour:10.3,phase:'day',light:1,minutes:618,rise:6,set:18.15},fx:{}});
  P.season=()=>'spring';P.G.save.flags.journalWelcome=1;
  if(!G.init())throw Error('WebGL');
  G.warmDepth();
  if(!P.JOURNEY.enter(true))throw Error('未进入');
  const f=I.fpState(),q=f.q;
  let dt=2.368/96;
  f.keys.clear();f.mx=f.my=null;
  f.p.d.species=who;f.p.d.coat=P.SPECIES[who].coats[0];f.p.pal=P.SPR.PAL[who][f.p.d.coat];f.p.d.seed=91;
  const cv=document.createElement('canvas');cv.width=P.G.W;cv.height=P.G.H;
  const ctx=cv.getContext('2d'),gl=G.canvas().getContext('webgl2');
  const {abs,atan2,hypot}=Math;
  const snap=new Set(steps.split(',').map(Number)),lenses=angles.split(',');
  const targets=verbs.split(',');
  let stamp=84030,frames=0,pairs=0;
  const key=(type,code)=>window.dispatchEvent(new KeyboardEvent(type,{code,key:code.slice(-1).toLowerCase(),bubbles:true,cancelable:true}));
  function advance(){
    f.last=stamp+=dt*1000;D.tick(dt);frames++;
    if(f._herr||f.under||!Number.isFinite(q.u+q.v+q.z))throw Error('运动失效 '+String(f._herr));
  }
  const actual=W.camera;
  async function take(name,t){
    const raw=performance.now;
    performance.now=()=>stamp;
    try{
      let positions=null;
      for(const lens of lenses){
        f._camT=f._cam=null;
        f.camD=S.fpDist=lens==='follow'?7.43:0;
        W.camera=lens==='eye'||lens==='follow'?actual:function(head,yaw,pitch,d,rise,fov){
          const a=f._hero,g=a?.frame;
          if(!g)throw Error('角色未建好');
          const s=g.rig.style.scale,point=g.fore.map(p=>P.EQUIPMENT.world(g,p));
          const mid=point[1].map((p,i)=>p*.637+point[0][i]*.363);
          const [x,y,z]=({side:[.16,-1.95,1.71],palm:[-.25,-1.31,.61],front:[1.04,-.281,.436],top:[.21,.31,3.91]})[lens];
          const ca=Math.cos(g.yaw),sa=Math.sin(g.yaw),offset=[x*ca-y*sa,x*sa+y*ca,z];
          const eye=mid.map((p,i)=>p+offset[i]*s);
          const v=mid.map((p,i)=>p-eye[i]);
          return {eye,yaw:atan2(v[1],v[0]),pitch:atan2(v[2],Y.K*hypot(v[0],v[1])),fov:lens==='side'?.72:.851,third:5};
        };
        ctx.clearRect(0,0,cv.width,cv.height);
        I.renderBack(ctx);I.renderFront(ctx);
        const actor=f._hero,cm=D.cam(),mesh=P.FOLK_BODY.clothPose(actor.frame);
        if(!actor?.depthGrip||gl.getError()||gl.isContextLost())throw Error('取景无效 '+lens+' '+String(f._herr));
        if(positions){
          let shift=0;
          for(let j=0;j<positions.length;j++)shift=Math.max(shift,abs(positions[j]-mesh.P[j]));
          if(!(shift<1e-6))throw Error('视角切换改变角色 '+shift);
          pairs++;
        }else positions=mesh.P.slice();
        if(lens==='follow'&&!(cm.third>=.5))throw Error('跟随镜头未开启');
        const data=cv.toDataURL('image/jpeg',.976).split(',')[1];
        await capture({id:name+'-'+t+'-'+lens,who,t,eye:cm.eye,pitch:cm.pitch,yaw:cm.yaw,grip:actor.depthGrip,
          tool:actor.fieldTool,pet:actor.frame.rig.style.sp?.id,third:cm.third,xy:[q.u,q.v,q.z]},data);
      }
    }finally{performance.now=raw;W.camera=actual;S.fpDist=0;}
  }
  const activities=[];
  const seen=new Set();
  for(const k of Y.order)if(k!==3){
    const L=Y.level(k),eco=P.DEPTH_ECO.read(k);
    if(verbs==='craft'){
      const id=({meadow:'meadow',canopy:'undergrove',grotto:'cave'})[L.id];
      if(!id)continue;
      const F=P.FIELDWORK,pin=L.pins[F.chambers[id].i];
      dt=1.85/96;
      const u=pin.u,v=pin.v,z=L.ground(u,v);
      S.worldPoint={rev:1,dest:null,actor:f.p.d.id,depth:{rev:2,id:L.id,u,v,z,yaw:0,pitch:-.27}};
      f.depth=null;W.restore();
      const start=real();
      while(f.depth?.pending){
        advance();await sleep(8);
        if(real()-start>60000)throw Error('载入失败 '+JSON.stringify(W.cache.debug));
      }
      if(!f.depth)throw Error('未恢复 '+id);
      for(let j=0;j<10;j++)advance();
      if(!L.craftData)throw Error('缺少工艺 '+id);
      for(let j=0;j<16&&!F.state(id).done;j++){
        const pick=P.DEPTH_CRAFT.get(L,pin),site=pick.site;
        f.yaw=atan2(site.v-q.v,site.u-q.u);f._cam=f._hero=null;advance();
        const live=W.nearby();
        const name=pick.verb+site.i;
        if(live?.pick?.i!==site.i)throw Error('没瞄准 '+name+' '+JSON.stringify(live));
        const before=F.state(id).rev;
        key('keydown','KeyE');key('keyup','KeyE');
        for(let j=0;j<214&&!f.depth.work;j++)advance();
        if(!f.depth.work)throw Error('工艺没开始 '+name+' '+f.depth.message);
        if(hypot(q.u-site.x,q.v-site.y)>.000015)throw Error('迈步缺失 '+name);
        for(let j=0;j<105&&f.depth.work;j++){
          const t=Math.round(f.depth.work.t*96);
          if(!seen.has(name)&&snap.has(t))await take(name,t);
          advance();
        }
        const after=F.state(id);
        activities.push({name,before,after:after.rev,done:after.done,tip:f.depth.message});
        if(before===after.rev||f.depth.work)throw Error('工艺没有推进 '+JSON.stringify(activities));
        seen.add(name);
      }
      if(!F.state(id).done)throw Error('不能完成 '+id);
      continue;
    }
    for(const pin of L.pins.filter(p=>p.kind==='work')){
      const name=eco.actions[pin.at].verb;
      if(verbs!=='all'&&!targets.includes(name))continue;
      const u=pin.u-2.13-(reverse?.061:0),v=pin.v,z=L.ground(u,v);
      S.worldPoint={rev:1,dest:null,actor:f.p.d.id,depth:{rev:2,id:L.id,u,v,z,yaw:reverse?Math.PI:0,pitch:-.27}};
      f.depth=null;W.restore();
      const start=real();
      if(!f.depth)throw Error('存档入口失效');
      while(f.depth.pending){
        advance();await sleep(8);
        if(real()-start>50000)throw Error('未就绪 '+JSON.stringify(W.cache.debug));
      }
      for(let j=0;j<14;j++)advance();
      if(W.nearby()?.pin?.id!==pin.id)throw Error('未入位 '+name+' '+JSON.stringify(q));
      if(!W.nearby()?.action?.can)throw Error('未开放 '+name+' '+W.nearby()?.action?.why);
      key('keydown','KeyE');key('keyup','KeyE');
      for(let j=0;j<80&&!f.depth.work;j++)advance();
      if(!f.depth.work)throw Error('未启动 '+name);
      if(abs(Math.sin(f.yaw))>.002||Math.cos(f.yaw)<.99||hypot(pin.u-q.u-2.13,pin.v-q.v)>.000014)throw Error('未站稳 '+name);
      for(let j=0;j<104&&f.depth.work;j++){
        const t=Math.round(f.depth.work.t*96);
        if(snap.has(t))await take(name,t);
        advance();
      }
      if(f.depth.work||!S.depthRecord?.work?.[pin.id])throw Error('未结算 '+name);
    }
  }
  return {frames,pairs,activities,max:W.cache.debug.max,issues:W.cache.debug.issues};
}
runPlaytest(async page=>{
  await page.exposeFunction('capture',(info,data)=>{
    report.photos.push(info);write();
    console.log(info.id,info.third,info.tool?.tipGap);
    fs.writeFileSync(path.join(dir,info.id+'.jpg'),Buffer.from(data,'base64'));
  });
  report.result=await page.evaluate(test,{who,verbs,steps,angles,reverse});
  write();
  assert.equal(report.result.issues.length,0);
  assert.equal(report.photos.length,(verbs==='all'?21:verbs==='craft'?9:verbs.split(',').length)*steps.split(',').length*angles.split(',').length);
  return report.result;
},{viewport:{width,height},setup:page=>page.addInitScript(()=>{window.requestAnimationFrame=()=>0;})})
.catch(e=>{report.error=String(e.stack||e);write();console.error(e);process.exitCode=1;});
