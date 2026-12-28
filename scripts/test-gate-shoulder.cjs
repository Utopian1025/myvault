// 开门后慢慢接近和远离门槛。看真实第三人称的头、衣物、手足是否一起入镜。
// node scripts/test-gate-shoulder.cjs <目录> forest,metro 632 676 [cat,duck]
'use strict';
const {runPlaytest}=require('./playtest-browser.cjs');
const fs=require('node:fs'),path=require('node:path');
const [folder='dist/door-check',places='forest',w='632',h='676',pets='cat']=process.argv.slice(2);
const width=+w,height=+h;
fs.mkdirSync(folder,{recursive:true});
async function test(page){
  page.setDefaultTimeout(140000);
  const report=await page.evaluate(async()=>{
    const P=window.PP,I=P.isle,D=I.fpDebug,G=P.g3,W=P.DOORWAY;
    if(window.petAPI||!G.init())throw Error('请用隔离浏览器运行');
    const gl=G.canvas().getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info');
    const gpu=gl.getParameter(ext?.UNMASKED_RENDERER_WEBGL||gl.RENDERER);
    if(/swiftshader|basic render|software|warp|llvmpipe/i.test(gpu))throw Error(gpu);
    const settings=P.G.save.settings,env=P.env.get();
    P.season=()=> 'summer';
    P.env.get=()=>({...env,time:{...env.time,hour:10.3,phase:'day',light:1},fx:{}});
    Object.assign(settings,{fpKeysHide:true,fpFull:true,fpHands:true,fpMouse:false,fpDist:7,fpMap:false,worldHigh:false,pet3d:true,
      fpAdaptive:false,islePix:false,isleBg:true,fpQ:'fine'});
    await G.fullWorld();P.setView('isle');I.sync();I.fpStart();
    const canvas=document.createElement('canvas');
    canvas.width=P.G.W;canvas.height=P.G.H;
    const ctx=canvas.getContext('2d'),f=I.fpState();
    const put=P.FOLK_FACES.put;
    let head=false,body=false;
    P.FOLK_FACES.put=function(m,s,o,yaw,eyes){
      if(s===f._hero?.frame.face&&!eyes&&s.headMesh)head=true;
      if(s.tailMesh&&s.tailMesh===f._hero?.frame.mesh)body=true;
      return put.apply(this,arguments);
    };
    function setPose(back,dist,side=.12,yaw=0,pitch=-.144){
      const p=D.portalFrame(I.dest()),u=p.u-p.nx*dist-p.ny*side,v=p.v-p.ny*dist+p.nx*side,z=D.surf(u,v,p.z+2.32).z;
      if(!Number.isFinite(z)||D.bodyHits(u,v,z,7.8))throw Error('起点不通 '+[u,v,z,back]);
      f.keys.clear();
      Object.assign(f.q,{u,v,z,lv:1});
      Object.assign(f,{yaw:Math.atan2(p.ny,p.nx)+yaw,pitch,air:false,vz:0,swim:false,under:false,auto:null,pose:null,camZ:null,
        crouch:false,crouchT:false,eyeH:null,bob:0,land:0,fade:0,_cam:null,_camT:null,bankAim:null});
    }
    function check(back,dist,depart,side,photo,species){
      if(f.p.d.species!==species){
        const coat=P.SPECIES[species].coats[0],n=P.Pet.create(species,coat,'试衣');
        f.p.d.species=species;f.p.d.coat=coat;f.p.pal=n.pal;
      }
      setPose(back,dist,side,depart?Math.PI:0);
      f.camD=7;f.shoulder=null;f.last=performance.now();f.through=f.orbit=null;
      head=body=false;
      ctx.clearRect(0,0,canvas.width,canvas.height);
      I.renderBack(ctx);I.renderFront(ctx);
      if(f._herr||gl.getError()||W.stats().failed)throw Error('绘制错误 '+JSON.stringify([f._herr,W.stats()]));
      const cam=f._cam,eye=cam.eye,own=f._hero.eyeWorld;
      const separation=Math.hypot(eye[0]-own[0],eye[1]-own[1],(eye[2]-own[2])*1.155/2.83);
      const image=photo?G.canvas().toDataURL('image/jpeg',.942).split(',')[1]:null;
      const reject=separation>.58&&!head&&!cam.tight||cam.third>=.6&&!cam.tight&&!head||separation>1.64&&cam.tight;
      return {back,dist,side,depart,species,image,body,head,origin:{...f.q},third:cam.third,
        tight:!!cam.tight,eye,own,separation,ok:!reject};
    }
    window.seam={
      begin(id,back){
        if(I.dest()!==(back?id:null))throw Error('路线不连续');
        settings.gateSel=id;setPose(back,2.32);D.doorPush(back);D.doorWalk();
      },
      check,
      cross(id,back){
        setPose(back,.365);f.keys.add('f');
        for(let i=0;i<80&&I.dest()!==(back?null:id);i++){D.tick(1/60);D.doorWalk();}
        f.keys.clear();
        if(I.dest()!==(back?null:id)||f.fade||D.bodyHits(f.q.u,f.q.v,f.q.z,7.8))throw Error('过门失败');
      }
    };
    return {gpu};
  });

  report.rows=[];
  const dense=process.argv.includes('--dense');
  for(const id of places.split(','))for(const back of [false,true]){
    await page.evaluate(({id,back})=>seam.begin(id,back),{id,back});
    await page.waitForFunction(()=>{
      const s=PP.isle.fpDebug.portalStatus();
      if(s.error||s.fallback)throw Error(s.error||s.fallback);return s.ready;
    },null,{polling:100,timeout:45000});
    await page.waitForTimeout(995);

    for(const species of pets.split(','))for(const depart of [false,true]){
      const tag=[id,species,back?'away':'home',depart?'leave':'enter'].join('-');
      const N=dense?72:22,list=Array.from({length:N},(_,i)=>+(3.62*(i+1)/N).toFixed(3));
      if(!depart)list.reverse();
      const data=await page.evaluate(({list,back,species,depart,dense})=>list.map((d,i)=>
        seam.check(back,d,depart,.12,!dense||i%4===0,species)),{list,back,species,depart,dense});
      for(const [i,{image,...row}] of data.entries()){
        report.rows.push({...row,id});
        if(image)fs.writeFileSync(path.join(folder,tag+'-'+i+'.jpg'),Buffer.from(image,'base64'));
      }
    }
    fs.writeFileSync(path.join(folder,'proof.json'),JSON.stringify(report,null,2));
    await page.evaluate(({id,back})=>seam.cross(id,back),{id,back});
  }
  const misses=report.rows.filter(a=>!a.ok);
  if(misses.length)throw Error(misses.length+' 帧身首缺失 '+JSON.stringify(misses[0]));
  return {frames:report.rows.length,third:report.rows.filter(q=>q.head).length,min:Math.min(...report.rows.filter(q=>q.head).map(q=>q.separation))};
}
runPlaytest(test,{viewport:{width,height},nativeGPU:true,async setup(page){
  await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;});
}}).catch(err=>{console.error(err);process.exitCode=1;});
