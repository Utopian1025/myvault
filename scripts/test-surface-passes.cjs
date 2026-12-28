// node scripts/test-surface-passes.cjs output [home,forest,sea,lake,metro,antarctic] [864x540]
// 同帧、同相机、同网格、同一组天空与光源。只在测试页面切换整段材质和并行材质。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {runPlaytest}=require('./playtest-browser.cjs');
const [out,list='home,forest,sea,lake,metro,antarctic',size='864x540']=process.argv.slice(2);
const [width,height]=size.split('x').map(Number);
const save=(n,x)=>fs.writeFileSync(path.join(out,n),x);
fs.mkdirSync(out,{recursive:true});
const evidence={samples:[]};
const report=()=>save('surface.json',JSON.stringify(evidence,null,2));
async function compareSource(page){
  // 仅隔离窗口里注入切换器。复用同一套 GPU 缓冲，排除渲染时间和随机树形的影响。
  const src=fs.readFileSync(path.resolve(__dirname,'../renderer/js/isle3d.js'),'utf8');
  const hook='  function selectProgram(diorama){';
  assert.equal(src.split(hook).length,2);
  const toggle='      const u=pane===prog?prog.u:bindView(pane,true);';
  assert.equal(src.split(toggle).length,2);
  const augmented=src.replace(hook,`
  let qaReference=null,qaWater=null;
  PP.unifiedMaterial=async()=>{
    const job=enqueue(VS,detailCode()),sea=enqueue(VS,waterCode());
    while(parallel&&[job,sea].some(v=>!gl.getProgramParameter(v.program,parallel.COMPLETION_STATUS_KHR))){
      if(gl.isContextLost())throw Error('显卡上下文丢失');
      await new Promise(r=>setTimeout(r,40));
    }
    qaReference=collect(job);qaWater=collect(sea);
  };
  function selectProgram(diorama){
    if(PP.useReference&&qaReference&&!diorama)return qaReference;`).replace(toggle,`
      if(pane!==prog){
        if(PP.useReference)pane=qaWater;
        else PP.testPane=pane===reflectedProgram?'reflect':'glass';
      }
`+toggle);
  await page.route('**/isle3d.js*',route=>route.fulfill({status:200,contentType:'application/javascript; charset=utf-8',body:augmented}));
}
async function test(page){
  if(!await page.evaluate(()=>typeof PP.unifiedMaterial==='function'))throw Error('材质对照未安装');
  evidence.driver=await page.evaluate(async()=>{
    const P=PP,G=P.G,I=P.isle,S=G.save.settings,D=I.fpDebug,R=P.g3;
    if(!R.init()||!await R.fullWorld())throw Error('并行材质未就绪');
    const gl=R.canvas().getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info');
    const driver=gl.getParameter(ext?.UNMASKED_RENDERER_WEBGL||gl.RENDERER);
    if(/swiftshader|software|llvmpipe|basic render/i.test(driver))throw Error(driver);

    Object.assign(S,{fpKeysHide:true,pet3d:true,fpFull:true,fpMouse:false,fpHands:true,fpQ:'fine',
      islePix:false,isleBg:true,weather:'sun',fpDist:0,worldHigh:false,fpAdaptive:false,seasonFix:'summer'});
    const env=P.env.get();
    const time={...env.time,hour:11.25,phase:'day',light:1,season:'summer'};
    P.env.get=()=>({...env,time,fx:{...env.fx,cloud:.29,rain:0,wind:.21,snow:0}});
    P.season=()=>'summer';G.save.flags.journalWelcome=1;
    await Promise.all([document.fonts.ready,P.AIRWAYS.warm('home'),P.HORIZON.prepare(null).ready]);
    if(!P.JOURNEY.enter(true))throw Error('没有进入游戏');
    const draw=R.draw,canvas=document.getElementById('stage'),g=canvas.getContext('2d');
    let latest,compared=false;const calls=[];
    R.draw=(scenes,o)=>{
      calls.push([!!o.fp,!!o.mode,!!o.vale,!!o.pickAt,!!o.portTarget]);
      if(o.fp&&!o.mode&&!o.vale&&!o.pickAt&&!o.portTarget)latest={scenes,o};
      return draw(scenes,o);
    };
    function frame(){
      const f=I.fpState();f._cam=f._camT=null;f.last=performance.now();
      g.clearRect(0,0,canvas.width,canvas.height);I.renderBack(g);I.renderFront(g);
      const err=gl.getError();
      if(f._err||f._herr||!latest||err)throw Error(f._err||f._herr||'没有实际世界 '+JSON.stringify({calls,err,ready:G.isle,fp:f.q}));
    }
    async function set(id){
      latest=null;
      const target=id==='home'?null:id;
      await P.HORIZON.prepare(target).ready;
      if(I.dest()!==target)I.travel(target);
      D.nav();D.tick(1/30);frame();
      if(!compared){console.log('PLAYTEST 开始对照');await P.unifiedMaterial();compared=true;}
      if(I.dest()!==target)throw Error('目的地不匹配 '+id);
    }
    const compare=({eye,heading=-Math.PI/2,tilt=-.29,mode})=>{
      const {scenes,o}=latest,fp=eye?{...o.fp,eye,yaw:heading,pitch:tilt,fov:1.04}:o.fp;
      const changes=mode==='pixel'?{cel:true,msaa:false}:mode==='rain'?{rain:.82,wind:.56}:
        mode==='snow'?{snow:true}:mode==='night'?{lit:.917,day:.17}:{};
      const opts={...o,fp,...changes};
      const images=[],timing=[];
      for(const alt of [true,false,true,false]){
        P.useReference=alt;P.testPane=null;
        const start=performance.now();
        const c=draw(scenes,opts);
        if(!c||gl.isContextLost())throw Error('实机未成帧');
        const x=new Uint8Array(c.width*c.height*4);
        gl.readPixels(0,0,c.width,c.height,gl.RGBA,gl.UNSIGNED_BYTE,x);
        timing.push(+(performance.now()-start).toFixed(2));
        const err=gl.getError();if(err)throw Error('GL '+err);
        if(images.length>=2)images.push([x,c.toDataURL('image/png').split(',')[1]]);
        else images.push(null);
      }
      P.useReference=false;
      const [[a,before],[b,after]]=images.slice(2);
      let max=0,diff=0,large=0,mean=0,filled=0;
      for(let i=0;i<a.length;i+=4){
        const d=Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]),Math.abs(a[i+3]-b[i+3]));
        max=Math.max(max,d);mean+=d;
        if(d>0)diff++;if(d>20)large++;
        if(b[i+3]>200&&(b[i]+b[i+1]+b[i+2])>40)filled++;
      }
      const n=a.length/4;
      return {n,mean:mean/n,max,diff,large,filled,timing,pane:P.testPane,eye:fp.eye,before,after};
    };
    window.checkMaterials={set,compare};
    return driver;
  });
  report();
  for(const id of list.split(',')){
    await page.evaluate(id=>checkMaterials.set(id),id);
    const shots=[{name:'view'},{name:'hill',eye:[23,55,48],tilt:-.626},
      {name:'rain',eye:[24,37,11],mode:'rain'},{name:'pixel',eye:[31,52,34],mode:'pixel',tilt:-.69}];
    if(id==='home')shots.push({name:'well',eye:[26,11,9],tilt:-.68},{name:'spring',eye:[24,2.52,-3.1],heading:.56,tilt:-.17},
      {name:'valley',eye:[15.81,24.25,-27.85],heading:.09,tilt:-.15},
      {name:'cave',eye:[22.88,23.81,.19],heading:-.01,tilt:-.22},
      {name:'dew',eye:[25.07,23.86,-12.37],heading:9.44,tilt:-.12},{name:'winter',eye:[24,43,42],mode:'snow',tilt:-.7},
      {name:'night',eye:[14,14,8],heading:.46,mode:'night'});
    for(const shot of shots){
      const name=id+'-'+shot.name;
      const {before,after,...row}=await page.evaluate(q=>checkMaterials.compare(q),shot);
      evidence.samples.push({name,...row});report();
      save(name+'.png',Buffer.from(after,'base64'));
      if(row.diff)save(name+'-unified.png',Buffer.from(before,'base64'));
      console.log(name,row.n,row.diff,row.large,row.mean.toFixed(5),row.pane,row.timing.slice(2));
    }
  }
  const bad=evidence.samples.filter(q=>q.filled<q.n*.26||q.mean>.28||q.large>q.n*.001);
  assert.deepEqual(bad.map(q=>q.name),[],'分组材质与完整材质有明显差异');
  return {driver:evidence.driver,groups:evidence.samples.length,maxMean:Math.max(...evidence.samples.map(q=>q.mean))};
}
runPlaytest(test,{nativeGPU:true,viewport:{width,height},setup:async page=>{
  page.setDefaultTimeout(260000);await compareSource(page);
  page.on('console',m=>{if(m.type()==='error'||/shader|detail|link/i.test(m.text()))console.warn(m.text().slice(0,360));});
  await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;let seed=32917;
    Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);});
}}).catch(e=>{console.error(e);process.exitCode=1;});
