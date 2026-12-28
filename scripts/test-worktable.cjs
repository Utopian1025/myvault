// 由正式学艺入口启动动作，冻结工作台和角色共同时间，转到正、侧、后和双眼检查。
// node scripts/test-worktable.cjs 证据目录 pasture,coffee cat 0,1,2 .38,.58,.72 first,follow,front,side
// node scripts/test-worktable.cjs 证据目录 academy,desert cat 0 .265,.48,.7,.866 first,follow,front,side,opposite
'use strict';
const fs=require('node:fs'),path=require('node:path');
const {runPlaytest}=require('./playtest-browser.cjs');
const [folder,worlds='pasture,coffee',species='cat',slots='0,1,2',phases='.18,.38,.58,.72,.88',views='first,follow,side',size='984x606']=process.argv.slice(2);
const [width,h]=size.split('x').map(Number),height=h+44;
fs.mkdirSync(folder,{recursive:true});
const opts={nativeGPU:process.env.DESKTOPIA_GPU==='1',viewport:{width,height},async setup(page){
  page.setDefaultTimeout(150000);await page.addInitScript(()=>{
    window.requestAnimationFrame=()=>0;
    let seed=1377192;
    Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  });
}};
async function gate(page,id,home){
  await page.evaluate(({id,home})=>{
    const I=PP.isle,D=I.fpDebug,f=I.fpState(),g=D.portalFrame(I.dest());
    PP.G.save.settings.gateSel=id;
    if(home){
      if(Math.abs(f.q.u-g.u)>1||Math.abs(f.q.v-g.v)>3.4)throw Error(id+' 回程未到门前');
    }else{
      const u=g.u-g.nx*2.4,v=g.v-g.ny*2.4,z=D.surf(u,v,g.z+1.81).z;
      if(!Number.isFinite(z)||D.bodyHits(u,v,z,7.8))throw Error(id+' 门外不能站立');
      Object.assign(f.q,{u,v,z,lv:1});
      Object.assign(f,{vz:0,air:false,swim:false,under:false,auto:null,pose:null,crouch:false,crouchT:false,eyeH:null,camZ:null,_cam:null});
    }
    f.yaw=Math.atan2(g.v-f.q.v,g.u-f.q.u);f.pitch=-.097;
    f.keys.clear();f.keys.add('f');f.keys.add('run');D.doorPush(home);D.doorWalk();
  },{id,home});
  await page.waitForFunction(()=>{const s=PP.isle.fpDebug.portalStatus();if(s.error||s.fallback)throw Error(s.error||s.fallback);return s.ready},null,{polling:75});
  await page.waitForTimeout(740);
  return page.evaluate(({id,home})=>{
    const I=PP.isle,D=I.fpDebug,f=I.fpState(),target=home?null:id;
    let ticks=0;
    for(;ticks<240&&I.dest()!==target;ticks++){D.tick(1/60);D.doorWalk()}
    f.keys.clear();
    if(I.dest()!==target||f.fade||D.bodyHits(f.q.u,f.q.v,f.q.z,7.8))throw Error('过门失败 '+id);
    return {ticks,at:{...f.q}};
  },{id,home});
}
async function run(page){
 const results=[],issues=[];
  await page.evaluate(async sp=>{
    const P=PP,I=P.isle,D=I.fpDebug,S=P.G.save.settings;
    if(!P.g3.init()||!await P.g3.fullWorld())throw Error('WebGL 2');
    const base=P.env.get();
    P.env.get=()=>({...base,time:{...base.time,hour:12.5,phase:'day',light:1},fx:{},season:'summer'});
    P.season=()=>'summer';
    Object.assign(S,{pet3d:true,fpKeysHide:true,fpMouse:false,islePix:false,weather:'clear',fpQ:'fine',
       fpFull:true,fpAdaptive:false,fpDist:0,worldHigh:false,fpMap:false,reduceMotion:true});
    await P.HORIZON.prepare(null).ready;
    if(!P.JOURNEY.enter(true))throw Error('展开游戏失败');
    const f=I.fpState(),cv=document.createElement('canvas');cv.width=P.G.W;cv.height=P.G.H;
    const x=cv.getContext('2d'),gl=P.g3.canvas().getContext('webgl2'),p=f.p;
    let stats={},params;
    f._actorProbe=true;
    const coat=P.SPECIES[sp].coats[0],n=P.Pet.create(sp,coat,'道具');
    p.d.species=sp;p.d.coat=coat;p.pal=n.pal;
    // 侧拍相机会绕到角色身侧。即使实际跟随镜头刚好因撞墙退到眼睛里，
    // 诊断反打仍要提交全身。真实第一、第三视角通过原来的完整流程渲染。
    const look=P.PROTAGONIST.draw;
    P.PROTAGONIST.draw=(m,p,actor,eyes)=>look(m,p,actor,params?.orbit?false:eyes);
    const draw=P.g3.draw;
    P.g3.draw=function(models,config,...args){
      if(params?.orbit&&config?.fp?.eye)config={...config,fp:{...config.fp,...params.orbit}};
      return draw.call(this,models,config,...args);
    };
    const now=performance.now.bind(performance);
    let clock,job;
    performance.now=()=>clock??now();
    function photo(view){
      const when=performance.now(),first=view==='first',high=view==='high';
      const dist=first?0:high?14:6;
      S.worldHigh=high;S.fpDist=dist;
      f.boom=high?1:0;f.camD=dist;f.last=when;
      f._cam=f._camT=f.aim=f.waitPick=null;f.aimT=-Infinity;P.g3.cancelHover?.();
      const h=P.PROTAGONIST.height(p),a=(f._hero?.frame?.yaw??f.yaw)+(view==='side'?1.14:view==='opposite'?-1.32:view==='front'?2.66:0);
      const d=Math.max(1.65,Math.min(3.45,h*.489));
      params={orbit:/side|opposite|front/.test(view)?{eye:[(f._hero?.frame.origin[0]??f.q.u)-d*Math.cos(a),(f._hero?.frame.origin[1]??f.q.v)-d*Math.sin(a),(f._hero?.frame.origin[2]??f.q.z)+h*.864],yaw:a,pitch:-.243,fov:1.02}:null};
      x.clearRect(0,0,cv.width,cv.height);I.renderBack(x);I.renderFront(x);
      if(f._err||f._herr||f._petError||gl.getError())throw Error(f._err||f._herr||f._petError||'WebGL');
      const r=f._heroReport;
      const desk=job?.shop?.grasp(job.id,f.q);
      const gap=desk&&[desk.left,desk.right].map((a,i)=>a?Math.hypot(...a.map((v,j)=>(v-r.paws[i][j])*(j===2?1:2.83/1.155))):null);
      return {q:{...f.q},t:clock,cam:D.camera(),rig:r,desk,gap,seen:D.hot()?.k,photo:view==='init'?null:cv.toDataURL('image/jpeg',.948).split(',')[1]};
    }
    function stand(id,slot){
      const shop=P.PROTAGONIST.supportOf(id);
      if(!shop)throw Error('没有站位 '+id);
      const wild=shop===P.WILDLANDS;
      const at=shop.stance(id),ground=D.surf(at.u,at.v,P.DEST.workroom(id).b[2]+(wild?.75:.4));
      clock=now()+slot*4400+1550;
      job={shop,id,slot,t:clock+871,duration:wild?2617:1641};
      Object.assign(f.q,{...at,z:ground.z,lv:1});
      Object.assign(f,{swim:false,air:false,glide:false,under:false,auto:null,work:null,bankAim:null,
        mapGoal:null,_hero:null,_cam:null,eyeH:null,_herr:null,aim:null,aimT:-Infinity});
      f.keys.clear();shop.faceBench(id,f);photo('init');
      clock=job.t;photo('init');shop.faceBench(id,f);
      const hit=photo('init').seen;
      if(hit!=='lmk')return {hit:hit||'empty',q:{...f.q},r:f._heroReport,cam:D.camera()};
      const idle=slot===0?photo('first'):null;
      D.use();
      if(f.auto||f.mapGoal)throw Error('站位错误 '+id+' '+slot);
      return {hit,idle};
    }
    window.bench={stand,shoot:(view,t)=>{
      clock=job.t+t*job.duration;
      const row=photo(view);
      if(job.shop===P.WILDLANDS&&t>=.265&&t<=.866&&!row.desk)throw Error(job.id+' 动作中缺失握点');
      return row;
    },
      end(){clock=undefined;params=null;const g=D.portalFrame(I.dest());
        Object.assign(f.q,{u:g.u-g.nx*2,v:g.v-g.ny*2,z:g.z,lv:1});f._hero=f._cam=null;f.last=now();}};
  },species);
  const flush=()=>fs.writeFileSync(path.join(folder,'bench.json'),JSON.stringify({issues,results},null,1));
  for(const id of worlds.split(',')){
    await gate(page,id,false);
    if(!await page.evaluate(id=>PP.ATLAS.warm(id,1)?.ready,id))throw Error('未取得目的地地图 '+id);
    for(let n=0;n<=Math.max(...slots.split(',').map(Number));n++){
      const result=await page.evaluate(q=>bench.stand(...q),[id,n]);
      console.log(id,n,result.hit);
      if(result.hit!=='lmk'){issues.push([id,n,result]);flush();break;}
      if(result.idle){
        const key=id+'_idle';
        fs.writeFileSync(path.join(folder,key+'.jpg'),Buffer.from(result.idle.photo,'base64'));
        delete result.idle.photo;
        results.push({key,...result.idle});
      }
      if(!slots.split(',').includes(String(n)))continue;
      for(const t of phases.split(',').map(Number)){
        let original;
        for(const view of views.split(',')){
          const row=await page.evaluate(args=>bench.shoot(...args),[view,t]);
          const key=[id,n,Math.round(t*100),view].join('_');
          fs.writeFileSync(path.join(folder,key+'.jpg'),Buffer.from(row.photo,'base64'));
          delete row.photo;
          if(!original)original=row;
          if(row.rig.signature!==original.rig.signature)issues.push(key+' 角色道具变化');
          if(view==='first'&&row.rig.eye.some((v,i)=>Math.abs(v-row.cam.eye[i])>.0001))issues.push(key+' 眼睛对不上');
          if(row.gap&&view===views.split(',')[0])for(let i=0;i<2;i++){
            if(row.gap[i]!=null&&row.desk[i?'r':'l']>.9&&row.gap[i]>.153)issues.push([key,'握持',i,row.gap[i]]);
          }
          results.push({key,...row});
        }
        flush();
      }
    }
    await page.evaluate(()=>bench.end());
    await gate(page,id,true);
  }
  flush();if(issues.length)throw Error('问题 '+issues.length+' '+JSON.stringify(issues.slice(0,3)).slice(0,434));
  return {photos:results.length};
}
runPlaytest(run,opts).catch(e=>{console.error(e);process.exitCode=1;});
