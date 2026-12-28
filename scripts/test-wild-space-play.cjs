// node scripts/test-wild-space-play.cjs 证据目录 864 864 sea,academy,beach [--prior=旧dest3d.js] [--all] [--loop] [--orbit] [--watch=1] [--greet] [--dive] [--reef=近礁验收目录] [--mats] [--staff=7555] [--warp] [--glass] [--entry] [--speed=2.5]
// 在隔离档中从实际门口沿地图路线连续绘制，保留动物、主角和眼位。每帧只推进一次正式时钟。
'use strict';
const {runPlaytest}=require('./playtest-browser.cjs');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const [dir,w='864',h='864',ids='sea,academy,beach',...args]=process.argv.slice(2);
assert(dir);const out=path.resolve(dir);fs.mkdirSync(out,{recursive:true});
const option=k=>args.find(s=>s.startsWith('--'+k+'='))?.slice(k.length+3);
const prior=option('prior'),hour=+(option('hour')||11),watch=option('watch');
const opts={viewport:{width:+w,height:+h},nativeGPU:process.env.DESKTOPIA_GPU==='1',
  async setup(page){
    page.setDefaultTimeout(150000);
    await page.addInitScript(({hour})=>{
      window.requestAnimationFrame=()=>0;
      const D=Date,zero=+new D(2026,6,18,+hour,36);
      window.Date=class extends D{
        constructor(...x){super(...(x.length?x:[zero+performance.now()]));}
        static now(){return zero+performance.now();}
      };
      let seed=2072;Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    },{hour});
  }};
// 同一轮完整渲染记录水中邻居，另用相同时间回算原航线。试次之间换一列有水、能容纳全身的起点，
// 试次内玩家只按前进、上浮或下潜键，镜头、角色与生物全部按正式步进。
async function swim(page,id,report,out){
  const H=require('./wild-space-fixture.cjs')();
  const {P}=H;
  function gap(a,eye){
    const m=new P.g3.Mesh();
    P.AQUA.put(m,a.kind,a.u,a.v,a.z,a.yaw,a.len,a.pose);
    return H.waterGap(m.p,eye);
  }
  const jobs=await page.evaluate(({id,warp})=>{
    const {f,render,snap,D}=meet;
    const dyn=PP.DEST.dyn,ambient=PP.AQUA.ambient;
    let poses=[],elapsed=0;
    const water=PP.DEST.B[id].wl,targets=id==='lake'?['duckM','duckF']:['turtle','jelly','jelly'];
    PP.DEST.dyn=function(scene,o){if(scene===id)elapsed=o.t;return dyn.apply(this,arguments);};
    PP.AQUA.ambient=function(m,gpu,kind,u,v,z,yaw,len,pose){
      if(!pose.grounded&&targets.includes(kind))poses.push({kind,u,v,z,yaw,len,pose});
      return ambient.apply(this,arguments);
    };
    const jobs=[];
    function draw(dt){
      poses=[];
      const frame=render(dt),q=f.q;
      if(poses.length!==targets.length||!poses.every((a,i)=>a.kind===targets[i]))throw Error('水域邻居缺少 '+id+' '+poses.map(a=>a.kind));
      return {eye:frame.eye,head:f._hero?.eyeWorld?.slice(),stage:frame.stage,wet:D.eyeInWater(),q:frame.q,
        ok:!!f.swim&&!D.bodyHits(q.u,q.v,q.z),poses,elapsed};
    }
    try{
      for(const [i,name] of targets.entries())for(const motion of ['past','rise','sink']){
        const home={...PP.DEST.spawn(id)};
        Object.assign(f.q,{u:home.u,v:home.v,z:PP.DEST.surfZ(id,home.u,home.v),lv:1});
        Object.assign(f,{air:false,swim:false,under:false,atPond:false,vz:0,camZ:null,eyeH:null,waterPose:null,
          bank:null,bankAim:null,orbit:null,crouch:false,crouchT:false,_hero:null,_cam:null,_camT:null});
        f.keys.clear();
        const target=draw(1.32).poses[i];
        const level=Math.min(water+.275,target.z+(name==='turtle'?.164:name==='jelly'?-.16:.093))-.75;
        const dir=motion==='past'?'f':motion==='rise'?'up':'sink',lane=dir==='f';
        // 首选能直线经过目标的水道。若附近有礁石，试同一个水层的其他朝向。
        const valid=(u,v,z)=>D.waterAt(u,v)&&!D.bodyHits(u,v,z);
        let start;
        for(const length of lane?[4.724,3.828,3.016,2.341]:dir==='up'?[3.84,2.773,2.044,1.434]:[.42,.76,1.16]){
          for(let j=0;j<18;j++){
            const yaw=target.yaw+Math.PI*.628+j*Math.PI/9,c=Math.cos(yaw),s=Math.sin(yaw);
            const d=lane?length:.627,u=target.u-c*d,v=target.v-s*d;
            const z=lane?level:dir==='up'?level-length:water-length;
            let free=true;
            for(let k=0;k<=24;k++){
              const advance=lane?k*(length+1.217)/24:0;
              const depth=lane?z:dir==='up'?z+(water-.428-z)*k/24:z-k*2.16/24;
              if(!valid(u+c*advance,v+s*advance,depth)){free=false;break;}
            }
            if(!free)continue;
            // 先从外侧游近，避免直接把第一帧的脸放在鸭身里。
            // --warp 单独重现强制传送，保留和正常游近的差异。
            for(const entry of lane||warp?[0]:[11,9,7,6]){
              let open=true;
              const step=8.5/30;
              for(let k=0;k<=entry*2;k++)if(!valid(u-c*k*step/2,v-s*k*step/2,z)){open=false;break;}
              if(!open)continue;
              start={u:u-c*entry*step,v:v-s*entry*step,z,yaw,length,entry};
              break;
            }
            if(start)break;
          }
          if(start)break;
        }
        if(!start)throw Error('没有找到能通过的水道 '+name+' '+motion);
        const {u,v,z,yaw,length,entry}=start;
        Object.assign(f.q,{u,v,z,lv:1});
        Object.assign(f,{yaw,pitch:lane?-.072:dir==='up'?.316:-.61,air:false,swim:true,under:z+.75<water,
          atPond:false,vz:0,auto:null,mapGoal:null,glide:false,pose:null,camZ:null,eyeH:null,_cam:null,_camT:null,waterPose:null});
        draw(1/30);
        const frames=[],images=[];
        const total=lane?Math.ceil((length+1.11)/8.5*30):dir==='up'?Math.ceil((water-z)/5.8*30)+9:21;
        if(entry)f.keys.add('f');
        for(let k=-entry;k<total;k++){
          if(!k){f.keys.clear();f.keys.add(dir);}
          const frame=draw(1/30);frame.entry=k<0;frames.push(frame);
          if(k%4===0||k===total-1){
            frame.file=id+'-'+name+'-'+i+'-'+motion+'-'+String(k).padStart(3,'0');
            images.push([frame.file,snap()]);
          }
        }
        f.keys.clear();
        jobs.push({id,i,name,motion,start,water,target,images,frames});
      }
    }finally{PP.AQUA.ambient=ambient;PP.DEST.dyn=dyn;}
    return jobs;
  },{id,warp:args.includes('--warp')});
  for(const q of jobs){
    let baseline=99,nearest=99,peak=0,active=0,prev,delta=0;
    for(const f of q.frames){
      const before=[];
      P.fieldQA.swimmingNeighbors(id,{},f.elapsed,(kind,u,v,z,yaw,len,pose)=>before.push({kind,u,v,z,yaw,len,pose}));
      const a=f.poses[q.i],b=before[q.i];
      f.old=gap(b,f.eye);f.after=gap(a,f.eye);
      baseline=Math.min(baseline,f.old);nearest=Math.min(nearest,f.after);
      delta=Math.max(delta,Math.hypot(...f.head.map((v,i)=>(v-f.eye[i])*(i===2?.408:1))));
      if(Math.hypot(a.u-b.u,a.v-b.v)>.012)active++;
      if(prev)peak=Math.max(peak,30*Math.hypot(a.u-prev.u,a.v-prev.v));
      prev=a;
    }
    Object.assign(q,{baseline,nearest,peak,active,delta});
    for(const [name,src] of q.images)fs.writeFileSync(path.join(out,name+'.jpg'),Buffer.from(src,'base64'));
    report.pictures+=q.images.length;delete q.images;report.frames+=q.frames.length;
    const first=q.frames[q.start.entry].q,end=q.frames.at(-1).q;
    const movement=q.motion==='past'?Math.hypot(first[0]-end[0],first[1]-end[1]):Math.abs(first[2]-end[2]);
    if(nearest<.152||peak>3.42||movement<.325||q.frames.some(r=>!r.ok||r.stage!=='full'))
      report.issues.push({id,i:q.i,name:q.name,motion:q.motion,movement,baseline,nearest,peak});
    (report.dives??=[]).push(q);
    console.log(id,q.name,q.motion,active,'实面最近',baseline.toFixed(3),'→',nearest.toFixed(3),'与头部偏差',delta.toFixed(3));
  }
}

// 靠近大动物时在球形与方窗之间双向切换。镜头沿真实轨道远离身体之后，动物应回到画面。
// 本组只记录相机与模型，不用静态方窗的终点替代转场当帧的镜头。
async function glass(page,id,row,report,out){
  const data=await page.evaluate(({id,index})=>{
    const {f,I,render,snap}=meet,W=PP.WORLD_WINDOW,P=PP,q=f.q;
    const base=P.DEST.wildPositions(id)[index],yaw=Math.atan2(q.v-base.v,q.u-base.u);
    const draw=P.g3.draw,dyn=P.DEST.dyn,optics=P.CRYSTAL.optics,person=f.p;
    let world,actual,submitted,rendered,mix;
    P.g3.draw=function(mesh,o){
      if(o?.fp?.eye&&o.travelNear!=null)rendered={eye:o.fp.eye,fade:o.fp.wildVeil?.[index]||0};
      return draw.apply(this,arguments);
    };
    P.DEST.dyn=function(where,o){
      if(id===where)submitted=o.wildCam;
      return dyn.apply(this,arguments);
    };
    P.CRYSTAL.optics=function(t,angle,cam){
      const x=optics.apply(this,arguments);
      actual=x.camera;mix=x.light;world=cam;
      return x;
    };
    const frames=[],images=[];
    try{
      f.orbit={yaw,pitch:.036};
      for(let i=0;i<11;i++)render(1/30);
      for(const on of [true,false]){
        I.crystalView(on);
        if(!W.transition())throw Error('未开始切换 '+id);
        let k=0;
        do{
          world=actual=submitted=rendered=mix=null;
          const frame=render(1/30,true),focus=frame.actors[index];
          if(actual){
            if(!focus||f.p!==person||I.fpState()!==f)throw Error('转场中丢失主角或动物');
            const fade=rendered?.fade||0;
            const delta=submitted?.eye?Math.hypot(...submitted.eye.map((v,i)=>(v-actual.eye[i])*(i===2?.408:1))):null;
            const d=Math.hypot(focus.u-actual.eye[0],focus.v-actual.eye[1],
              Math.max(0,focus.z-actual.eye[2],actual.eye[2]-focus.z-focus.height)*.408);
            const r={k,on,caller:submitted?.eye,eye:actual.eye,base:world.eye,draw:rendered?.eye,focus,delta,d,fade,mix,frame};
            if(k%3===0||fade>0&&fade<1){
              r.file=id+'-'+(on?'shrink':'open')+'-'+String(k).padStart(3,'0');
              images.push([r.file,snap()]);
            }
            frames.push(r);
          }
          if(++k>190)throw Error('切换未结束 '+id);
        }while(W.transition());
      }
    }finally{
      P.g3.draw=draw;P.DEST.dyn=dyn;P.CRYSTAL.optics=optics;
    }
    return {id,index,frames,images};
  },{id,index:row.index});
  for(const [name,src] of data.images)fs.writeFileSync(path.join(out,name+'.jpg'),Buffer.from(src,'base64'));
  report.pictures+=data.images.length;delete data.images;report.frames+=data.frames.length;
  const used=data.frames.filter(r=>r.mix>0);
  const miss=used.filter(r=>r.delta==null||r.delta>.0001||!r.draw);
  const distant=used.filter(r=>r.fade>.001&&r.d>3.3);
  if(!used.length||miss.length||distant.length)report.issues.push({id,used:used.length,miss:miss.length,distant:distant.length});
  (report.glass??=[]).push(data);
  console.log(id,'球形切换',data.frames.length,'透视',used.length,'偏移',miss.length,'过远淡出',distant.length);
}

// 从 CPU 实体层检查过的深水带中，每片礁取一处能够浮出的短途路线。
// 各组开始时换到该条起点。组内实按前进、上浮、回潜，留住水线穿越和回望时的相机。
async function riseAtReef(page,id,report,out,file){
  const data=JSON.parse(fs.readFileSync(path.join(file,id+'.json'),'utf8'));
  assert.equal(data.id,id);assert.equal(data.faults.length,0);
  const best=new Map();
  for(const r of data.rises){
    const score=(r.up[2]-r.near[2])-r.away*.52;
    if(!best.has(r.sd)||score>best.get(r.sd).score)best.set(r.sd,{...r,score});
  }
  assert(best.size>=2);
  for(const it of best.values()){
    const j=await page.evaluate(({id,it,mats})=>{
      const {f,render,snap,D}=meet;
      const [u,v,z]=it.from,yaw=it.angle*Math.PI/12+Math.PI;
      const water=PP.DEST.B[id].wl;
      f.keys.clear();
      Object.assign(f.q,{u,v,z,lv:1});
      Object.assign(f,{yaw,pitch:-.227,air:false,swim:true,under:z+.75<water,
        atPond:false,vz:0,auto:null,mapGoal:null,glide:false,pose:null,camZ:null,eyeH:null,_cam:null,_camT:null,waterPose:null});
      const frames=[],images=[];
      const draw=(tag,step=1/30)=>{
        const g=PP.g3,real=g.draw,probe=mats&&tag==='ledge';
        let args=null;
        if(probe)g.draw=function(items,o){
          if(o?.fp&&!o.pickAt&&!o.mode&&!o.occ&&!o.portTarget){
            args=[items,{...o,mode:1,msaa:false}];
          }
          return real.apply(this,arguments);
        };
        let frame;
        try{frame=render(step);}finally{g.draw=real;}
        const {q,eye,stage,t}=frame;
        const wet=!!f.under,clear=!!f.swim&&!D.bodyHits(q[0],q[1],q[2]);
        const file=tag?id+'-'+it.sd+'-'+tag:null;
        frames.push({t,q,eye,file,stage,wet,clear,eyeWet:!!D.eyeInWater()});
        if(file)images.push([file,snap()]);
        if(probe){
          if(!args)throw Error('缺少实际场景参数');
          const o=args[1],gl=g.canvas().getContext('webgl2');
          real.apply(g,args);
          const p=new Uint8Array(4),samples=[];
          for(let j=-1;j<=1;j++)for(let i=-2;i<=2;i++){
            gl.readPixels(Math.round((.5+i*.152)*o.w),Math.round((.5+j*.234)*o.h),1,1,gl.RGBA,gl.UNSIGNED_BYTE,p);
            samples.push(p[2]&31);
          }
          frames.at(-1).surface={samples,cel:o.cel,yaw:o.fp.yaw,pitch:o.fp.pitch,fov:o.fp.fov};
          if(gl.getError()||gl.isContextLost())throw Error('材质采样失败');
        }
      };
      draw('',0);
      f.keys.add('f');draw('foot');f.keys.clear();
      f.keys.add('up');
      const n=Math.ceil((it.up[2]-z)/5.8*30)+8;
      for(let k=1;k<=n;k++){
        f.pitch=-.227+.351*Math.sin(Math.PI*k/n);
        draw(k===Math.round(.59*n)?'ledge':k===n?'surface':'');
      }
      f.keys.clear();
      const top=frames.at(-1).q[2];
      f.keys.add('sink');
      // 未到海底前松键。不要用脚本直接更改中途位置。
      const steps=Math.max(4,Math.floor((top-z)/5.1*30));
      for(let k=1;k<=steps;k++){
        f.pitch=-.227-.112*Math.sin(Math.PI*k/steps);
        draw(k===steps?'return':'');
      }
      f.keys.clear();
      return {id,it,top,frames,images};
    },{id,it,mats:args.includes('--mats')});
    for(const [name,im] of j.images)fs.writeFileSync(path.join(out,name+'.jpg'),Buffer.from(im,'base64'));
    report.pictures+=j.images.length;delete j.images;
    report.frames+=j.frames.length;
    const delta=it.up[2]-j.top;
    j.wetFrames=j.frames.filter(f=>f.eyeWet).length;
    j.dryFrames=j.frames.length-j.wetFrames;
    const drift=Math.hypot(...it.near.map((v,i)=>v-j.frames[1].q[i]));
    const transition=j.frames[0].eyeWet&&j.frames.at(-1).eyeWet&&
      j.frames.some(f=>f.file?.endsWith('-surface')&&!f.eyeWet);
    if(j.frames.some(f=>!f.clear||f.stage!=='full')||Math.abs(delta)>.013||!transition||drift>1e-5)
      report.issues.push({id,sd:it.sd,delta,drift,transition,hit:j.frames.find(f=>!f.clear)});
    (report.rises??=[]).push(j);
  }
  console.log(id,'近礁',best.size,'组');
}

// 单独把实景的镜头沿着当班人员的一条横截线匀速移动。对照组只在提交时撤掉衣饰淡出，
// 两组共用同一帧的人员、脚点和时间，便于检查深度、颜色和拾取能否同步。常规操作另行实走。
async function staffLens(page,id,report,out,pk){
  const s=await page.evaluate(async({id,pk})=>{
    const {f,render,snap,D}=meet,P=PP,L=P.TOWNLIFE;
    if(id!=='orchard'||pk!==7555)throw Error('员工镜头样本应为果园当班人 7555');
    const z=P.DEST.walkZ(id,20.7,29.75);
    Object.assign(f.q,{u:20.7,v:29.75,z,lv:1});
    Object.assign(f,{air:false,swim:false,under:false,pose:null,bank:null,bankAim:null,auto:null,
      mapGoal:null,vz:0,camZ:null,eyeH:null,_cam:null,_camT:null,camD:7});
    Object.assign(P.G.save.settings,{fpDist:7,worldHigh:false});
    const a=L.actors(id,28.63,Date.now(),f.q).find(a=>a.pk===pk);
    if(!a)throw Error('此时未值班');
    const yaw=Math.atan2(f.q.v-a.v,f.q.u-a.u);
    f.yaw=yaw;f.pitch=-.141;
    const images=[],frames=[];
    const old=P.DEST.dyn,gl=P.g3.canvas().getContext('webgl2');
    let d=0,restore=false;
    P.DEST.dyn=function(world,o){
      if(world!==id||!o.wildCam)return old.apply(this,arguments);
      const cam=o.wildCam;
      Object.assign(cam,{eye:[a.u-d*Math.sin(yaw),a.v+d*Math.cos(yaw),a.z+5.494],yaw,pitch:-.118});
      const m=old.apply(this,arguments);
      if(restore)cam.townVeil=null;
      return m;
    };
    const shoot=async(tag,control=false)=>{
      restore=control;
      f._cam=f._camT=null;f.aimT=-Infinity;
      f.aim=f.waitPick=null;P.g3.cancelHover();
      let q;
      for(let i=0;i<3;i++){
        q=render(0);
        gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
        if(i<2)await new Promise(r=>setTimeout(r,13));
      }
      const cam=f._cam,veil=cam.townVeil;
      const amount=veil&&veil[0]===pk?veil[1]:veil&&veil[2]===pk?veil[3]:0;
      const at=L.visible(id).find(e=>e.pk===pk);
      const file=id+'-'+pk+'-'+tag;
      const draw=P.g3.draw;
      let raw=null,hot;
      try{
        P.g3.draw=function(items,o){
          const hit=draw.apply(this,arguments);
          if(o?.pickAt)raw=hit;
          return hit;
        };
        hot=D.hot()?.pk;
      }finally{P.g3.draw=draw;}
      frames.push({d,control,file,amount,eye:cam.eye,pos:[at.u,at.v,at.z],aim:f.aim,raw,hot,q:q.q,stage:q.stage});
      images.push([file,snap()]);
    };
    try{
      for(let i=-6;i<=6;i++){
        d=i*.274;
        if(!i)await shoot('off',true);
        await shoot(String(i+6).padStart(2,'0'));
      }
    }finally{P.DEST.dyn=old;}
    return {frames,images};
  },{id,pk});
  for(const [name,im] of s.images)fs.writeFileSync(path.join(out,name+'.jpg'),Buffer.from(im,'base64'));
  report.pictures+=s.images.length;report.frames+=s.frames.length*3;
  const normal=s.frames.filter(a=>!a.control);
  if(!normal.some(a=>a.amount===1)||!normal.some(a=>a.amount>0&&a.amount<1)||normal.at(-1).amount>0||
     normal.some(a=>a.stage!=='full'||a.raw===null||a.amount===1&&a.raw===pk))report.issues.push({id,pk,frames:normal});
  (report.staff??=[]).push({id,pk,frames:s.frames});
}

async function run(page){
  const report={ids,w,h,hour,speed:+(option('speed')||1),prior:!!prior,routes:[],issues:[],frames:0,pictures:0};
  const save=()=>fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report));
  if(prior){
    // 保留本轮地形、光影、手势。只比较旧的野外移动逻辑。
    const old=fs.readFileSync(path.resolve(prior),'utf8');
    const src=fs.readFileSync(path.resolve(__dirname,'../renderer/js/dest3d.js'),'utf8');
    const start='  const residents = {',end='  const waterBounds =';
    assert([old,src].every(x=>x.indexOf(start)>0&&x.indexOf(end)>x.indexOf(start)));
    const block=old.slice(old.indexOf(start),old.indexOf(end));
    // 旧动作没有让行速度接口，重播时仍取原先固定速度。
    const walk=block.includes('function walkPace(')?'':'  const walkPace=(id,q,speed)=>speed;\n';
    const lens=block.includes('function lensGap(')?'':'  const lensGap=window.PP.DEST.lensGap;\n';
    const before=src.slice(0,src.indexOf(start))+block+walk+lens+src.slice(src.indexOf(end));
    await page.evaluate('(()=>{'+before+'\n})()');
  }
  report.gpu=await page.evaluate(speed=>{
    const P=PP,I=P.isle;
    if(!P.g3.init())throw Error('缺少 WebGL2');
    Object.assign(P.G.save.settings,{quiet:true,sound:false,ambient:false,fpKeysHide:true,fpFull:true,fpHands:true,
      fpDist:0,fpMouse:false,fpSpeed:speed,isleBg:true,fpQ:'fine',islePix:false});
    P.setView('isle');I.sync();I.fpStart();
    const gl=P.g3.canvas().getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info');
    return ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);
  },report.speed);
  for(const id of ids.split(',')){
    try{
      await page.evaluate(async world=>{
        const P=PP,I=P.isle,D=I.fpDebug;
        if(window.meet)window.meet.close();
        if(P.HORIZON)await P.HORIZON.prepare(world).ready;
        Object.assign(P.G.save.settings,{fpDist:0,worldHigh:false});
        I.travel(world);const f=I.fpState();D.rebuild();f.orbit=null;
        f.keys.clear();f.auto=null;f.mx=f.my=null;f.fade=0;
        for(let j=0;j<18;j++)D.tick(1/30);
        const canvas=document.getElementById('stage'),gl=P.g3.canvas().getContext('webgl2');
        canvas.width=P.G.W;canvas.height=P.G.H;
        const ctx=canvas.getContext('2d');
        const raw=performance.now.bind(performance);
        let time=28630,actors=[],move=null;
        const walk=P.DEST.walkPace;
        if(walk)P.DEST.walkPace=function(id,q,preferred,dt,route){
          const pace=walk.apply(this,arguments);
          if(pace<Math.min(preferred,id==='pasture'?3.4:12)-.001||pace>preferred+.001)throw Error('异常步幅 '+preferred+' '+pace);
          move=[preferred,pace,dt,!!route];return pace;
        };
        Object.defineProperty(performance,'now',{value:()=>time,configurable:true});
        const put=P.PET3DM.put;
        P.PET3DM.put=function(m,p,u,v,z,yaw,height){
          if(p.wild)actors.push({id:p.d.species,u,v,z,yaw,height,anim:p.anim});
          return put.apply(this,arguments);
        };
        const close=()=>{P.PET3DM.put=put;if(walk)P.DEST.walkPace=walk;Object.defineProperty(performance,'now',{value:raw,configurable:true});};
        f.last=time;f._cam=f._camT=null;
        function render(dt,changing=false){
          time+=dt*1000;actors=[];move=null;ctx.clearRect(0,0,canvas.width,canvas.height);
          // renderBack 内部已经 fpTick，一次绘制仅走当前帧的时间。
          I.renderBack(ctx);I.renderFront(ctx);
          if(f._err||f._herr||gl.isContextLost()||gl.getError())throw Error(f._err||f._herr||'绘制错误 '+world);
          if(changing&&(!f._cam?.eye||!actors.length)&&I.dest()===world)return {actors};
          if(I.dest()!==world||!f._cam?.eye)throw Error('未形成目的地相机 '+world);
          const q=f.q,eye=f._cam.eye,pet=P.DEST.wildPositions(world);
          if(!actors.length)throw Error('未读取野外模型 '+world);
          const center=Math.min(...actors.map(a=>Math.hypot(a.u-q.u,a.v-q.v)));
          const d=Math.min(...actors.map(a=>Math.hypot(a.u-eye[0],a.v-eye[1],Math.max(0,eye[2]-a.z-a.height)*.408)));
          return {q:[q.u,q.v,q.z,f.yaw,f.pitch],eye:[...eye],t:time,actors,center,d,move,stage:P.g3.worldStage(),fade:f._cam.wildVeil||null,
            body:D.bodyHits(q.u,q.v,q.z+.097,7.68),matched:actors.length===pet.length&&pet.every((a,i)=>Math.hypot(a.u-actors[i].u,a.v-actors[i].v)<.0001)};
        }
        const snap=()=>canvas.toDataURL('image/jpeg',.941).split(',')[1];
        const sites=P.FIELDWORK.sites(world);
        const aim=async()=>{
          Object.assign(f,{aimT:-Infinity,camZ:null,eyeH:null,_cam:null,_camT:null});
          f.aim=f.waitPick=null;P.g3.cancelHover();
          render(0);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
          await new Promise(resolve=>setTimeout(resolve,19));render(0);
          return {pk:D.hot()?.pk,hot:D.hot()?.label};
        };
        window.meet={I,D,f,sites,render,snap,close,aim};await aim();
        if(!await P.g3.fullWorld()||P.g3.worldStage()!=='full')throw Error('完整材质未就绪');
        await aim();
      },id);
      if(args.includes('--entry')){
        const r=await page.evaluate(()=>{
          const {f,render,snap}=meet;
          return {at:render(1/30),fov:f._cam.fov,shot:snap()};
        });
        fs.writeFileSync(path.join(out,id+'-entry.jpg'),Buffer.from(r.shot,'base64'));delete r.shot;
        (report.entries??={})[id]=r;report.pictures++;report.frames++;save();
      }
      if(option('staff')){await staffLens(page,id,report,out,+option('staff'));save();continue;}
      if(option('reef')){await riseAtReef(page,id,report,out,option('reef'));save();continue;}
      if(args.includes('--dive')){await swim(page,id,report,out);save();continue;}
      const route=watch!=null?[]:({desert:[0,2,1],savanna:[0,2,1],jungle:[0,1,2],lake:[0,2,1]})[id]||[0,1,2];
      if(args.includes('--loop'))route.push(route[1],0);
      for(const [j,i] of route.entries()){
        const row=await page.evaluate(async({id,i,j,all,forcePitch,down})=>{
          const {f,D,sites,render,snap,aim}=meet,site=sites[i];
          f.mapGoal={u:site.x,v:site.y,lv:1,id,site};f.auto=null;
          const frames=[],images=[];
          if(forcePitch&&j===1)f.pitch=id==='sea'?-.9628812:-.2364721;
          for(let step=1;step<=325&&(f.auto||f.mapGoal);step++){
            if(j===1&&down&&Math.hypot(site.x-f.q.u,site.y-f.q.v)>2.7)f.pitch=-1.061;
            const frame=render(1/30);
            if(all||step===8||step===27||frame.center<3.52||frame.fade){
              frame.file=id+'-'+j+'-'+String(step).padStart(3,'0');
              images.push([frame.file,snap()]);
            }
            frames.push(frame);
          }
          if(f.auto||f.mapGoal||f.swim||f.air)throw Error(id+' 未到达 '+i+' '+JSON.stringify(f.q));
          const mark=await aim();
          images.push([id+'-'+j+'-end',snap()]);
          return {id,i,j,images,frames,mark,pk:site.pk,end:Math.hypot(f.q.u-site.x,f.q.v-site.y),label:site.nm};
        },{id,i,j,all:args.includes('--all'),forcePitch:args.includes('--pitch'),down:args.includes('--down')});
        for(const [name,src] of row.images)fs.writeFileSync(path.join(out,name+'.jpg'),Buffer.from(src,'base64'));
        report.pictures+=row.images.length;delete row.images;
        if(row.mark.pk!==row.pk||row.end>.55||row.frames.some(x=>x.body||!x.matched||x.stage!=='full'))report.issues.push({id,i,pk:row.mark.pk,want:row.pk,end:row.end});
        report.frames+=row.frames.length;report.routes.push(row);save();
        console.log(id,row.label,row.frames.length,row.mark.pk,Math.min(...row.frames.map(x=>x.center)).toFixed(3));
      }
      if(args.includes('--orbit')||watch!=null){
        const q=await page.evaluate(async({id,index,greet})=>{
          const {f,render,snap,aim}=meet,settings=PP.G.save.settings;
          const animal=PP.DEST.wildPositions(id)[index].pk;
          f.mapGoal={id,animal,lv:1};f.auto=null;
          let steps=0;
          const approach=[];
          while((f.mapGoal||f.auto)&&steps<390){approach.push(render(1/30));steps++;}
          if(f.auto||f.mapGoal||f.swim||f.air||steps>=390)throw Error('观察时未顺利走到 '+id);
          const mark=await aim(),images=[[id+'-watch-'+index,snap()]];
          const greeting=greet?{}:null;
          if(greeting){
            const frames=greeting.frames=[];
            f.crouchT=true;
            for(let i=0;i<9;i++)frames.push(render(1/30));
            greeting.low=!!f.crouch;
            f.crouchT=false;
            for(let i=0;i<12;i++)frames.push(render(1/30));
            greeting.stood=!f.crouch;
            const from={...f.q};
            f.keys.add('f');f.keys.add('run');
            for(let i=0;i<2;i++)frames.push(render(1/30));
            f.keys.clear();
            greeting.approach=Math.hypot(from.u-f.q.u,from.v-f.q.v);
            // 保持角色实际位置。移动会自动取消观察镜头，用真实准星重新朝动物中心看。
            for(let i=0;i<3;i++){
              const pose=frames.at(-1),focus=pose.actors[index],eye=pose.eye;
              const z=focus.z+(/^(rabbit|arctichare)$/.test(focus.id)?.32:.44)*focus.height;
              f.yaw=Math.atan2(focus.v-eye[1],focus.u-eye[0]);
              f.pitch=Math.atan2(z-eye[2],Math.max(.63,Math.hypot(focus.u-eye[0],focus.v-eye[1])*2.45));
              frames.push(render(1/30));
            }
            const focus=frames.at(-1).actors[index];
            greeting.mark=await aim();
            images.push([id+'-greet-'+index,snap()]);
            const observe=PP.DEST.observe;
            PP.DEST.observe=function(scene,pk){
              greeting.scene=scene;greeting.pk=pk;return observe.apply(this,arguments);
            };
            try{
              if(greeting.mark.pk===animal)for(const mode of ['keydown','keyup'])
                window.dispatchEvent(new KeyboardEvent(mode,{code:'KeyE',key:'e',cancelable:true}));
              for(let i=0;i<3;i++)frames.push(render(1/30));
            }finally{PP.DEST.observe=observe;}
            greeting.gap=Math.hypot(focus.u-f.q.u,focus.v-f.q.v);
            f.keys.add('b');f.keys.add('run');
            for(let i=0;i<2;i++)frames.push(render(1/30));
            f.keys.clear();
          }
          const a=PP.DEST.wildPositions(id)[index],dx=f.q.u-a.u,dy=f.q.v-a.v;
          const yaw=Math.atan2(dy,dx),radius=Math.hypot(dx,dy);
          Object.assign(settings,{fpDist:Math.max(4,Math.min(14,radius)),worldHigh:false});
          f.bankAim=null;
          const frames=[];
          // 从正常观察位置手动环看。镜头绕到动物身后再穿回，不把动物挪走。
          for(let k=-54;k<=54;k++){
            f.orbit={yaw:yaw+.016*k,pitch:.036};
            const frame=render(1/30),cover=frame.fade?.[index]||0;
            if(k%5===0||cover>0&&cover<1){
              frame.file=id+'-orbit-'+String(k+54).padStart(3,'0');
              images.push([frame.file,snap()]);
            }
            frames.push(frame);
          }
          return {id,steps,radius,who:a.species,index,images,frames,approach,animal,mark,greeting};
        },{id,index:Number(watch||0),greet:args.includes('--greet')});
        for(const [name,src] of q.images)fs.writeFileSync(path.join(out,name+'.jpg'),Buffer.from(src,'base64'));
        report.pictures+=q.images.length;delete q.images;
        const g=q.greeting;
        if(g&&(!g.low||!g.stood||g.pk!==q.animal||g.frames.some(x=>x.body||!x.matched||x.stage!=='full')))
          report.issues.push({id,low:g.low,stood:g.stood,mark:g.mark,pk:g.pk,animal:q.animal,gap:g.gap});
        report.frames+=q.frames.length+q.approach.length+(g?.frames.length||0);
        if(q.mark.pk!==q.animal||q.approach.some(x=>x.body||!x.matched||x.stage!=='full')||
          q.frames.some(x=>x.body||!x.matched||x.stage!=='full'))report.issues.push({id,steps:q.steps,who:q.who,mark:q.mark,animal:q.animal});
        (report.orbits??=[]).push(q);save();
        if(args.includes('--glass')){await glass(page,id,q,report,out);save();}
        console.log(id,'观察',q.who,q.steps,q.radius.toFixed(3),'环看遮淡',q.frames.filter(x=>x.fade).length);
      }
    }catch(error){
      await page.screenshot({path:path.join(out,id+'-failed.jpg')}).catch(()=>{});
      report.issues.push({id,error:String(error)});save();throw error;
    }
  }
  if(!prior)assert.deepEqual(report.issues,[]);
  return {gpu:report.gpu,routes:report.routes.length,frames:report.frames,pictures:report.pictures,issues:report.issues};
}
runPlaytest(run,opts).catch(e=>{console.error(e);process.exitCode=1;});
