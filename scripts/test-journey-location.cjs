// 地点按同一趟旅程保存。隔离的游戏页，每段通过真正的收起、展开和存档读回。
'use strict';
const {runPlaytest}=require('./playtest-browser.cjs');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const [folder,list='castle,bedroom,city,coffee,sea,metro',size='996x660']=process.argv.slice(2);
const [width,height]=size.split('x').map(Number);
fs.mkdirSync(folder,{recursive:true});
const log={steps:[],issues:[]};
const write=()=>fs.writeFileSync(path.join(folder,'resume.json'),JSON.stringify(log,null,2));
const options={nativeGPU:process.env.DESKTOPIA_GPU==='1',persistOnReload:true,viewport:{width,height},
 async setup(page){
  page.setDefaultTimeout(120000);
  await page.addInitScript(()=>{
    const frame=window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame=fn=>fn.name==='loop'?0:frame(fn);
  });
 }};
async function install(page){
 await page.waitForFunction(()=>window.PP?.started,null,{polling:48});
 return page.evaluate(async()=>{
  if(window.petAPI)throw Error('只可在隔离页验收进度');
  const P=PP,G=P.G,I=P.isle,D=I.fpDebug,S=G.save.settings;
  const ok=(x,label)=>{if(!x)throw Error(label)};
  if(!P.g3.init())throw Error('WebGL 2');
  S.fpKeysHide=true;S.fpQ='fine';S.pet3d=true;S.islePix=false;S.fpMouse=false;S.fpFull=true;S.fpAdaptive=false;
  G.save.flags.journalWelcome=1;
  const cv=document.createElement('canvas');
  cv.width=G.W;cv.height=G.H;const c=cv.getContext('2d'),gl=P.g3.canvas().getContext('webgl2');
  const point=(f=I.fpState())=>({u:f.q.u,v:f.q.v,lv:f.q.lv,z:f.q.z,dest:I.dest(),actor:f.p.d.id,kind:f.p.d.species,
    yaw:f.yaw,pitch:f.pitch,swim:!!f.swim,crouch:!!f.crouch,main:P.mainPet().d.id,all:G.pets.map(p=>p.d.id).sort()});
  const snap=(dist)=>{
    const f=I.fpState();
    S.worldHigh=dist>10;S.worldZoom=18;S.fpDist=dist;
    f.last=performance.now();f.camD=dist;f.boom=Number(dist>10);f._cam=f._camT=null;
    c.clearRect(0,0,cv.width,cv.height);I.renderBack(c);I.renderFront(c);
    ok(!f._err&&!f._herr&&!f._petError,f._err||f._herr||f._petError);
    ok(!gl.getError()&&!gl.isContextLost(),'画面异常');
    ok(f._hero?.humanoid&&f._hero.frame.p===f.p&&P.fpOwns(f.p),'可操纵角色丢失');
    ok(G.pets.filter(P.fpOwns).length===1,'主角数量异常');
    ok(!f.fade,'出现黑场');
    const camera=D.camera(),eye=camera.eye;
    const live=point();
    return {...live,eye,third:camera.third,visible:f._hero.frame.mesh?.t?.I?.length,
      blocked:D.bodyHits(live.u,live.v,live.z,live.swim?.942:7.8),
      picture:cv.toDataURL('image/jpeg',.921).split(',')[1]};
  };
  const enter=async()=>{
    if(I.fpOn())return point();
    const id=I.dest()||S.worldPoint?.dest||null;
    await P.HORIZON.prepare(id).ready;
    ok(P.JOURNEY.enter(true),'无法展开');
    return point();
  };
  const save=()=>{
    const old=point();I.checkpoint();
    const stored=structuredClone(S.worldPoint);
    ok(P.JOURNEY.fold(true),'收起失败');
    ok(!I.fpOn()&&!G.isle&&P.mainPet().d.id===old.actor,'桌宠没有归位');
    P.save.write();
    return {old,stored,desk:P.curView(),main:S.mainId};
  };
  const set=(id)=>{
    const f=I.fpState(),q=f.q;
    f.keys.clear();Object.assign(f,{air:false,under:false,swim:false,pose:null,glide:false,atPond:false,
      vz:0,crouch:false,crouchT:false,auto:null,fade:0,_hero:null,eyeH:null,camZ:null,waterPose:null,bankAim:null});
    const F=P.FORT;
    if(id==='city'||id==='sea'){
      const u=id==='sea'?12.2:26.89,v=id==='sea'?41.6:5.94,water=D.waterAt(u,v);
      ok(water,'没有水体');
      let target=null;
      for(let r=0;r<4&&!target;r+=.257)for(let a=0;a<6.27;a+=.412){
        const x=u+r*Math.cos(a),y=v+r*Math.sin(a),w=D.waterAt(x,y);
        if(!w)continue;
        const z=w.z-4.25,bed=D.surf(x,y,z+.08);
        if(!Number.isFinite(bed.z)||bed.z>z-.04||D.bodyHits(x,y,z,3.1))continue;
        target={u:x,v:y,lv:1,z};break;
      }
      ok(target,'缺可潜位置');
      Object.assign(q,target);Object.assign(f,{swim:true,under:true,vz:0});
    }else if(id==='bedroom'){
      const bed=D.props().find(e=>e.id===166);
      ok(bed,'没有床');
      const [u,v,lv]=bed.at;
      Object.assign(q,{u,v,lv,z:F.Z[lv]});
      ok(!D.blocked(u,v,q.z,7.8),'床边被挡');
    }else if(id!=='castle'){
      const at=P.PROTAGONIST.supportOf(id)?.stance(id)||P.DEST.spawn(id);
      const floor=P.DEST.workroom(id)?.b?.[2];
      let target=null;
      for(let r=0;r<7&&!target;r+=.247)for(let a=0;a<6.27;a+=.288){
        const x=at.u+Math.cos(a)*r,y=at.v+Math.sin(a)*r;
        const terrain=P.DEST.walkZ(id,x,y);
        const g=D.surf(x,y,(id==='coffee'?floor:terrain)+.4),z=g.z;
        if(!Number.isFinite(z)||D.blocked(x,y,z,7.8)||D.bodyHits(x,y,z,7.8))continue;
        if(id==='coffee'?Math.abs(z-floor)>.217:Math.abs(z-terrain)>.217)continue;
        target={u:x,v:y,lv:1,z:g.z};break;
      }
      ok(target,'找不到可留宿净空');Object.assign(q,target);
    }
    f.yaw=id==='bedroom'?2.327:1.655;f.pitch=-.141;
    if(!f.swim)f.safe={...q};
    return point();
  };
  window.saved={point,snap,enter,save,set};
  return [P.curView(),S.worldPoint,G.pets.length];
 });
}
async function run(page){
 const one=async(id,label,dist)=>{
   const r=await page.evaluate(dist=>saved.snap(dist),dist);
   fs.writeFileSync(path.join(folder,id+'_'+label+'.jpg'),Buffer.from(r.picture,'base64'));delete r.picture;
   assert.ok(r.visible,'成像缺少主角');return r;
 };
 const same=(a,b,label)=>{
   for(const key of ['actor','lv','dest','swim','crouch'])assert.equal(a[key],b[key],label+' '+key);
   for(const key of ['u','v','z','yaw','pitch'])assert.ok(Math.abs(a[key]-b[key])<.023,label+' '+key+' '+a[key]+' / '+b[key]);
   if(a.all&&b.all)assert.deepEqual(a.all,b.all,label+' 有伙伴丢失');
 };
 await install(page);await page.evaluate(()=>saved.enter());
 for(const id of list.split(',')){
   const entry={id};log.steps.push(entry);write();
   try{
     const dest=['castle','bedroom','city'].includes(id)?null:id;
     await page.evaluate(async dest=>{
       const I=PP.isle;
       if(I.dest()!==dest){
          await PP.HORIZON.prepare(dest).ready;I.travel(dest);
       }
     },dest);
     await page.waitForFunction(dest=>PP.isle.dest()===dest&&PP.isle.fpOn(),dest,{polling:50});
     const start=await page.evaluate(id=>saved.set(id),id);
     entry.at=start;
     const initial=entry.first=await one(id,'eye',0);
     same(start,initial,'第一视角');
     if(initial.blocked)throw Error('初始地点不可站立');
     same(initial,entry.follow=await one(id,'follow',6.52),'跟随视角');
     same(initial,entry.high=await one(id,'high',18),'俯瞰');
     if(id==='bedroom'){
       await page.evaluate(()=>PP.isle.journalGo('castle','furn'));
       await page.waitForFunction(()=>PP.isle.furnEditing(),null,{polling:50,timeout:4000});
       await page.getByRole('button',{name:'完成布置'}).click({timeout:4000});
       await page.waitForFunction(()=>PP.isle.fpOn()&&!PP.isle.furnEditing(),null,{polling:50,timeout:4000});
       entry.arranged=await one(id,'decor',7);
       same(start,entry.arranged,'布置完成');
     }
     const folded=await page.evaluate(()=>saved.save());entry.written=folded;
     same(start,folded.stored,'保存');
     assert.equal(start.actor,folded.main,'桌宠身份');write();
     await page.evaluate(()=>saved.enter());
     const again=entry.expanded=await one(id,'expand',5.9);same(start,again,'再次展开');
     await page.evaluate(()=>saved.save());write();
     await page.reload();entry.after=await install(page);
     await page.evaluate(()=>saved.enter());
     entry.opened=await one(id,'reload',0);
     same(start,entry.opened,'重读');
     console.log('OK',id,start.dest,start.lv,start.swim,entry.opened.kind);
   }catch(err){
     const failure=String(err);log.issues.push([id,failure]);console.error(id,failure);
     try{await page.evaluate(async()=>{if(PP.isle.furnEditing())PP.isle.furnEdit(false);await saved.enter();});}catch{}
   }
   write();
 }
 if(log.issues.length)throw Error(JSON.stringify(log.issues));
 return {checks:log.steps.length};
}
runPlaytest(run,options).catch(e=>{log.error=String(e);write();console.error(e);process.exitCode=1;});
