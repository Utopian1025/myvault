// 透门实景 → 走过门槛 → 用同一副眼睛复绘对岸。原图保留，由实际跨门画面判断差异。
// DESKTOPIA_GPU=1 node scripts/test-doorway-light.cjs 证据目录 forest,sea 1280x800 winter day 0 [每机位计时毫秒]
// 可用 DESKTOPIA_DOOR_BASELINE 指向同仓库旧版 doorway.js 与 isle3d.js，门亭与目的地资产仍用当前版本。
'use strict';
const {runPlaytest}=require('./playtest-browser.cjs');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const [out,places='forest,metro,sea,brook',size='1280x800',season='winter',sky='day',level='0',budget='0']=process.argv.slice(2);
const [width,height]=size.split('x').map(Number),tier=Number(level),duration=Number(budget);
assert(out&&width>=320&&height>=290&&[0,1,2,3,4].includes(tier)&&duration>=0);
assert.equal(process.env.DESKTOPIA_GPU,'1','请先确认真实 GPU 可用');
const baseline=process.env.DESKTOPIA_DOOR_BASELINE,js=path.resolve(__dirname,'../renderer/js');
const hash=file=>crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const report={size,season,sky,tier,duration,baseline:!!baseline,files:{},rows:[],warnings:[]};
for(const n of ['doorway','isle3d','island','fort','gateCrown3d','dest3d']){
  const src=baseline&&['doorway','isle3d'].includes(n)?baseline:js;
  report.files[n]=hash(path.join(src,n+'.js'));
}
fs.mkdirSync(out,{recursive:true});
const save=()=>fs.writeFileSync(path.join(out,'light.json'),JSON.stringify(report,null,2));
async function setup(page){
  if(baseline)await page.route(/\/js\/(doorway|isle3d)\.js$/,r=>r.fulfill({path:path.join(baseline,path.basename(r.request().url()))}));
  // 保留真实刷新供计时，由测试按同一序列调度世界。手动重绘不会乱入读像素的时间。
  await page.addInitScript(()=>{
    window.paintNext=window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame=fn=>fn.name==='placePop'?setTimeout(fn,0):0;
  });
}
async function test(page){
  page.setDefaultTimeout(60000);
  page.on('console',m=>{
    if(m.type()==='warning'&&/WebGL|GL_|光|失败|跨门/.test(m.text())&&report.warnings.length<10)report.warnings.push(m.text().slice(0,500));
  });
  const call=(fn,a)=>page.evaluate(fn,a);
  report.device=await call(async({season,sky,tier,baseline})=>{
    const P=PP,I=P.isle,D=I.fpDebug,B=P.g3,W=P.DOORWAY,S=P.G.save.settings;
    if(window.petAPI||!B.init()||!await B.fullWorld())throw Error('只在临时浏览器档与硬件加速下运行');
    const gl=B.canvas().getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info');
    const gpu=gl.getParameter(ext?.UNMASKED_RENDERER_WEBGL||gl.RENDERER);
    if(/swiftshader|basic render|software|warp|llvmpipe/i.test(gpu))throw Error(gpu);
    if(baseline===('shadowSize' in W.stats()))throw Error('未载入对应对照资源');
    const env=P.env.get(),hour=sky==='night'?22.2:sky==='dusk'?17.58:10.32;
    const phase=sky==='night'||sky==='dusk'?sky:'day',fx=sky==='rain'?{rain:.84,cloud:.74,wind:.36}:sky==='snow'?{snow:.86,cloud:.62,wind:.26}:{rain:0,snow:0,cloud:0,wind:.16};
    P.season=()=>season;
    const d=new Date(2026,season==='winter'?11:season==='spring'?2:season==='summer'?5:9,20,Math.floor(hour),0,0,0);
    P.env.get=()=>({...env,fix:true,holiday:null,date:d,season,fx,time:{...env.time,phase,hour,light:phase==='day'?1:.5,rise:6,set:18}});
    Object.assign(S,{fpKeysHide:true,fpFull:true,fpMap:false,fpHands:false,fpMouse:false,fpDist:0,fpFov:78,
      worldHigh:false,fpAdaptive:true,islePix:false,isleBg:true,fpQ:'fine',seasonFix:season});
    P.setView('top');P.syncPets();
    await P.HORIZON.prepare(null).ready;
    if(!P.JOURNEY.enter())throw Error('极简模式未能展开主角所在世界');
    const f=I.fpState(),canvas=document.createElement('canvas');
    canvas.width=P.G.W;canvas.height=P.G.H;
    const ctx=canvas.getContext('2d');
    f._pace={tier,sample(){return tier;}};
    let last,record=false;
    const original=B.draw;
    B.draw=function(s,o){
      const cv=original.apply(this,arguments);
      if(o.fp&&!o.pickAt&&!o.mode&&!o.occ&&!o.scissor&&!o.cutPass&&cv)last={s,o,cv};
      return cv;
    };
    function ensure(){
      const code=gl.getError(),state=W.stats();
      if(!last||code||state.failed||state.shadowMisses||gl.isContextLost()||f._err||f._herr){
        throw Error(JSON.stringify([!!last,code,state,f._err,f._herr]));
      }
    }
    function paint(){
      f.last=performance.now()-16;
      last=null;ctx.clearRect(0,0,canvas.width,canvas.height);
      I.renderBack(ctx);I.renderFront(ctx);
      if(!record)ensure();
      return last;
    }
    function position(db,side=.06,turn=0){
      const p=D.portalFrame(I.dest()),u=p.u-db*p.nx-side*p.ny,v=p.v-db*p.ny+side*p.nx,z=D.surf(u,v,p.z+2.1).z;
      if(!Number.isFinite(z)||D.bodyHits(u,v,z,7.72))throw Error('起点无效 '+[I.dest(),u,v,z,db,side]);
      f.keys.clear();Object.assign(f.q,{u,v,z,lv:1});
      Object.assign(f,{yaw:Math.atan2(p.ny,p.nx)+turn,pitch:-.144,air:false,vz:0,swim:false,under:false,auto:null,pose:null,camZ:null,
        crouch:false,crouchT:false,eyeH:null,bob:0,land:0,fade:0,_cam:null,_camT:null,bankAim:null,_cba:0});
      return p;
    }
    function photo(cv){
      const c=document.createElement('canvas');
      c.width=cv.width;c.height=cv.height;
      c.getContext('2d').drawImage(cv,0,0);
      return c;
    }
    const encode=c=>c.toDataURL('image/jpeg',.945).split(',')[1];
    function compare(a,b){
      if(a.width!==b.width||a.height!==b.height)throw Error('同位两图尺度不一致');
      const {width:w,height:h}=a;
      const data=c=>c.getContext('2d').getImageData(0,0,w,h).data,A=data(a),B=data(b);
      const lum=(p,i)=>(54*p[i]+183*p[i+1]+19*p[i+2])/256;
      function sample(x0,y0,x1,y1){
        let n=0,a=0,b=0,m=0,z=0;
        for(let y=Math.ceil(h*y0);y<h*y1;y+=2)for(let x=Math.ceil(w*x0);x<w*x1;x+=2){
          const i=4*(y*w+x),l=lum(A,i),r=lum(B,i),delta=Math.abs(l-r);
          n++;a+=l;b+=r;m+=delta;if(delta>24)z++;
        }
        const r=v=>Math.round(v/n*1000)/1000;
        return {n,from:r(a),to:r(b),drift:r(b-a),mae:r(m),large:r(z)};
      }
      return {all:sample(.05,.06,.95,.94),path:sample(.17,.59,.83,.91),left:sample(.06,.25,.37,.75),far:sample(.12,.065,.88,.26)};
    }
    const frame=()=>new Promise(resolve=>window.paintNext(resolve));
    async function pace(distance,ms){
      if(!ms)return;
      position(distance);const base=f.yaw;
      let start,previous;
      const deltas=[];
      record=true;
      try{
        do{
          await frame();const now=performance.now();
          if(start==null)start=now;
          if(previous!=null&&now-start>500)deltas.push(now-previous);
          f.yaw=base+.073*Math.sin((now-start)*.0041);
          paint();previous=now;
        }while(previous-start<ms+500);
      }finally{record=false;}
      ensure();
      const avg=deltas.reduce((v,s)=>v+s,0)/deltas.length;
      deltas.sort((a,b)=>a-b);
      const at=p=>+deltas[Math.floor((deltas.length-1)*p)].toFixed(2);
      return {n:deltas.length,fps:+(1000/avg).toFixed(1),median:at(.5),p95:at(.95),max:at(1)};
    }
    window.lightQA={
      async start(id,back){
        if(I.dest()!==(back?id:null))throw Error('前一段未到达目标');
        S.gateSel=id;
        position(2.52);
        D.doorWalk();if(!back)D.doorPush(false);
        const aim=back?null:id;
        await P.HORIZON.prepare(aim).ready;
        const start=performance.now();
        for(;;){
          const d=D.portalStatus();
          if(d.error||d.fallback||performance.now()-start>38500)throw Error('准备失败 '+JSON.stringify(d));
          if(d.id===aim&&d.ready&&performance.now()-start>=970)break;
          await new Promise(resolve=>setTimeout(resolve,75));
        }
        paint();
        return D.portalStatus();
      },
      async take(back,id,ms){
        const photos={},from=D.portalFrame(I.dest()),to=D.portalFrame(back?null:id);
        position(2.45);photos.open=photo(paint().cv);
        const timings=ms?{open:await pace(2.45,ms),threshold:await pace(.15,ms)}:null;
        position(.52,-.15,.132);photos.angle=photo(paint().cv);
        position(.005);
        const pre=paint(),stats=W.stats(),a=pre.o.fp;
        const pose=()=>{
          const a=f._hero,m=a?.frame.move;
          return {tick:f.last,at:[f.q.u,f.q.v,f.q.z],eye:a?.eyeWorld?.slice(),anchor:a?.frame.origin?.slice(),stance:m?.t,
            motion:m?.walk,turn:m?.yaw,dir:m?.dir,step:m?.d};
        };
        const departure=pose();
        photos.before=photo(pre.cv);
        const mapped=W.camera(a,from,to);
        // 沿实际门轴送出最后一厘米，进入同一个 doorWalk 与 travel。位置、碰撞和姿态均由游戏决断。
        f.q.u+=from.nx*.011;f.q.v+=from.ny*.011;D.doorWalk();
        if(I.dest()!==(back?null:id)||f.fade||D.bodyHits(f.q.u,f.q.v,f.q.z,7.72))throw Error('门槛未连通 '+[id,back,I.dest(),f.fade]);
        const crossed=paint();
        const landing=pose();
        photos.after=photo(crossed.cv);
        const b=crossed.o.fp;
        const camera={xy:Math.hypot(mapped.eye[0]-b.eye[0],mapped.eye[1]-b.eye[1]),z:b.eye[2]-mapped.eye[2],
          yaw:Math.atan2(Math.sin(b.yaw-mapped.yaw),Math.cos(b.yaw-mapped.yaw)),pitch:b.pitch-mapped.pitch};
        // 保持实际过门结果不动，另渲染一张以过门前的眼睛为基准的对岸图，分离相机前移造成的合理视差。
        const clip=[to.nx,to.ny,to.u*to.nx+to.v*to.ny-.016,1];
        photos.aligned=photo(original(crossed.s,{...crossed.o,fp:mapped,beyond:null,portPlane:clip}));
        ensure();
        const direct=compare(photos.before,photos.after),aligned=compare(photos.before,photos.aligned);
        const fileData=Object.fromEntries(Object.entries(photos).map(([n,c])=>[n,encode(c)]));
        return {id,back,screen:[pre.cv.width,pre.cv.height],stats,camera,direct,aligned,timings,departure,landing,fileData};
      },
      finish(){
        P.JOURNEY.fold();
        return {stats:W.stats(),folded:!I.fpOn()&&!P.G.isle,errors:gl.getError()};
      }
    };
    return gpu;
  },{season,sky,tier,baseline:!!baseline});
  save();
  const ids=places==='all'?await call(()=>PP.DEST.LIST):places.split(',');
  for(const id of ids)for(const back of [false,true]){
    await call(({id,back})=>lightQA.start(id,back),{id,back});
    const {fileData,...row}=await call(({id,back,duration})=>lightQA.take(back,id,duration),{id,back,duration});
    const prefix=id+(back?'-return':'-out');
    for(const [name,data]of Object.entries(fileData))fs.writeFileSync(path.join(out,prefix+'-'+name+'.jpg'),Buffer.from(data,'base64'));
    report.rows.push(row);save();
    const q=row.stats;
    console.warn('PLAYTEST '+prefix+' '+JSON.stringify([q.w,q.h,q.shadowSize,q.shadowPasses,row.aligned.all.mae,row.aligned.path.mae,row.direct.all.drift,row.timings]));
    assert.ok(Math.abs(row.camera.yaw)<.001&&Math.abs(row.camera.pitch)<.001&&row.camera.xy<.23,'过门相机偏移 '+JSON.stringify(row.camera));
    if(!baseline){
      assert.ok(Math.abs(row.camera.z)<.001,'门两侧的地表采样差带动视线上下跳 '+JSON.stringify(row.camera));
      assert.ok(q.shadowPasses>0&&q.shadowHits>0,'静态光照未建立或未复用');
      assert.equal(q.shadowSize,tier>=3?1024:2048);
      assert.equal(q.failed+q.shadowMisses+q.fallbacks,0);
    }
  }
  report.end=await call(()=>lightQA.finish());save();
  assert.equal(report.end.folded,true);assert.equal(report.end.errors,0);
  if(!baseline)assert.equal(report.end.stats.estimatedBytes,0,'收为桌宠后未释放');
  return {pairs:report.rows.length/2,device:report.device,stats:report.end.stats};
}
runPlaytest(test,{viewport:{width,height},nativeGPU:true,setup}).catch(e=>{report.failure=e.stack;save();console.error(e);process.exitCode=1;});
