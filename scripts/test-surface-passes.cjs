// node scripts/test-surface-passes.cjs output [home,forest,sea,lake,metro,antarctic] [864x540]
// 同帧、同相机、同网格、同一组天空与光源。只在测试页面切换整段材质和并行材质。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {runPlaytest}=require('./playtest-browser.cjs');
const [out,list='home,forest,sea,lake,metro,antarctic',size='864x540']=process.argv.slice(2);
const [width,height]=size.split('x').map(Number);
const save=(n,x)=>fs.writeFileSync(path.join(out,n),x);
fs.mkdirSync(out,{recursive:true});
const arrival=process.argv.includes('--arrival');
// 首幅已使用实际近水折射。--pane 使用未分组的完整水面单独比较实体。
const pane=process.argv.includes('--pane'),reference=process.argv.find(a=>a.startsWith('--baseline='))?.slice(11);
const evidence={samples:[],arrival,pane,reference:reference?path.basename(reference):null};
const report=()=>save('surface.json',JSON.stringify(evidence,null,2));
async function compareSource(page){
  // 仅隔离窗口里注入切换器。复用同一套 GPU 缓冲，排除渲染时间和随机树形的影响。
  const src=fs.readFileSync(reference||path.resolve(__dirname,'../renderer/js/isle3d.js'),'utf8');
  const hook='  function selectProgram(diorama){';
  assert.equal(src.split(hook).length,2);
  const toggle='      const u=pane===prog?prog.u:bindView(pane,true);';
  assert.equal(src.split(toggle).length,2);
  const augmented=src.replace(hook,`
  let qaReference=null,qaWater=null;
  PP.unifiedMaterial=async()=>{
    const job=enqueue(VS,${arrival?'commonCode':'detailCode'}()),sea=enqueue(VS,${arrival&&!pane?'arrivalWater':'waterCode'}());
    while(parallel&&[job,sea].some(v=>!gl.getProgramParameter(v.program,parallel.COMPLETION_STATUS_KHR))){
      if(gl.isContextLost())throw Error('显卡上下文丢失');
      await new Promise(r=>setTimeout(r,40));
    }
    qaReference=collect(job);qaWater=collect(sea);
    if(${arrival})qaReference.u=new Proxy(qaReference.u,{get:(obj,key)=>obj[key]??null});
  };
  function selectProgram(diorama){
    if(PP.useReference&&qaReference&&!diorama)return qaReference;`).replace(toggle,`
      if(pane!==prog){
        if(PP.useReference)pane=qaWater;
        else PP.testPane=pane===(typeof distantProgram!=='undefined'?distantProgram:reflectedProgram)?'distant':'near';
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
    const compare=({eye,heading=-Math.PI/2,tilt=-.29,mode,fov=1.04})=>{
      const {scenes,o}=latest,fp=eye?{...o.fp,eye,yaw:heading,pitch:tilt,fov}:o.fp;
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
    if(arrival){
      if(id==='home')shots.push({name:'bridge',eye:[55.11,5.83,6.04],heading:-.53,tilt:.086},
        {name:'paving',eye:[25.2,47.9,5.5],heading:-1.271,tilt:-.781});
      if(id==='metro')shots.push({name:'harbor',eye:[24,41,21.82],heading:-1.564,tilt:-.135},
        {name:'quay',eye:[23.38,42.12,21.8],heading:-1.31,tilt:-.617});
      if(id==='forest')shots.push({name:'mill',eye:[17.46,38.45,6.12],heading:-1.288,tilt:-.058});
    }
    if(id==='home'&&process.argv.includes('--cove')){
      shots.push({name:'reeds',eye:[20.702,24.384,-28.024],heading:-.26,tilt:-.269},
        {name:'side',eye:[23.494,27.713,-27.855],heading:-1.125,tilt:-.409},
        {name:'back',eye:[27.428,22.341,-27.971],heading:2.724,tilt:-.338},
        {name:'underlip',eye:[22.004,21.444,-27.952],heading:.826,tilt:-.213},
        {name:'pool',eye:[21.544,24.127,-28.026],heading:-.047,tilt:-.719},
        {name:'fromdark',eye:[15.81,24.25,-27.85],heading:.09,tilt:-.15,mode:'night'});
    }
    if(id==='home'&&process.argv.includes('--windows')){
      // 花箱随小屋旋转。反向从室内看过窗，并沿外侧檐角斜看，确认花冠、枝叶和窗角都接合。
      const boxes=await page.evaluate(()=>{
        const F=PP.FORT,cases=[];
        for(const f of Object.values(F.outdoorFixtures)){
          if(f.kind!=='flowers')continue;
          const r=F.RM[f.room],a=r.rot||0;
          function look(prefix,d,l,h,t,mode){
            const u=f.u+d*Math.cos(a)-l*Math.sin(a),v=f.v+d*Math.sin(a)+l*Math.cos(a);
            cases.push({name:prefix+f.id,eye:[u,v,f.z+h],heading:Math.atan2(f.v-v,f.u-u),tilt:t,mode});
          }
          look('box',1.73,-.153,1.592,-.235);
          if([434,435,439].includes(f.id)){
            look('room',-2.72,.28,1.922,-.138);
            look('post',3.87,3.83,1.894,.021);
            look('base',2.052,1.231,.642,.023);
            look('dusk',2.95,-2.416,1.853,-.084,'night');
          }
        }
        return cases;
      });
      assert.equal(boxes.length,24);
      shots.push(...boxes);
    }
    if(id==='home'&&process.argv.includes('--bedroom')){
      shots.push(...await page.evaluate(()=>{
        const F=PP.FORT,r=F.RM.bedroom,s=[];
        function look(name,x,y,h,at,to,z,mode){
          s.push({name,eye:[r.c[0]-x,r.c[1]-y,F.Z[r.lv]+h],heading:Math.atan2(y-to,x-at),
            tilt:Math.atan2((z-h)*1.155,Math.hypot(at-x,y-to)*2.83),mode});
        }
        look('bed-overall',-.944,-.038,5.81,3.71,-.29,2.368);
        look('bed-aisle',2.375,3.287,4.427,3.841,1.539,2.106);
        look('bed-seam',3.01,2.851,3.018,3.754,1.692,2.221);
        look('bed-fabric',1.746,-.629,3.773,3.187,-.491,2.224);
        look('bed-short',1.47,1.219,1.494,3.413,-.261,1.896);
        look('bed-night',1.371,-2.734,4.69,3.829,.287,2.548,'night');
        look('bed-bolster',3.874,2.558,4.01,4.43,.734,2.257);
        look('bed-carve',3.053,-.534,3.748,4.947,-.462,3.809);
        look('bed-iron',2.563,-3.379,1.767,3.606,-3.025,1.283);
        look('bed-lamp',1.909,-3.09,3.135,3.954,-3.028,2.037);
        look('bed-awake',3.916,-1.17,3.41,2.037,-.912,3.014);
        return s;
      }));
    }
    if(id==='home'&&process.argv.includes('--garlands')){
      const garlands=await page.evaluate(()=>{
        const F=PP.FORT,cases=[];
        const look=(name,x,y,z,a,t,r,b,h,tilt,mode)=>{
          const u=x+t*Math.cos(a),v=y+t*Math.sin(a),d=a+b;
          const eye=[u+r*Math.cos(d),v+r*Math.sin(d),z+h];
          cases.push({name,eye,heading:Math.atan2(v-eye[1],u-eye[0]),tilt,mode});
        };
        for(const [id,i] of [['living',7],['bedroom',11],['attic',23],['library',4]]){
          const r=F.RM[id],[x,y,R]=r.c,base=F.Z[r.lv]+4.12,a=i*F.wallProfile(r).step;
          look(id,x,y,base,a,R+.74,2.213,-.239,1.24,-.175);
          look(id+'-edge',x,y,base,a,R+.68,4.556,.776,.116,.126);
        }
        for(const [lv,j] of [[1,15.5],[2,17.5],[2,40.5],[3,8.5],[3,35.5]]){
          const R=F.galleryPlan(lv).edge,base=F.Z[lv]+2.36,a=Math.PI*j/24;
          if(j===40.5)look('outer'+j,24,24,base,a,R+.479,1.936,-.724,.924,-.172);
          else look('outer'+j,24,24,base,a,R+.479,3.21,.48,.735,-.094);
          look('inside'+j,24,24,base,a,R+.479,1.964,3.749,2.132,-.441);
        }
        return cases;
      });
      assert.equal(garlands.length,18);
      shots.push(...garlands);
    }
    if(id==='metro'&&process.argv.includes('--facades')){
      // 实走过水磨桥到钟廊，沿墙迈前一步、后退，再朝石缝低头。近景可见纵向轴是否被压扁。
      const near={eye:[8.481033,-4.424030,26.255596],tilt:-.153,fov:Math.PI*78/180};
      const back={eye:[8.502275,-2.718462,26.086289],tilt:-.153,fov:near.fov};
      shots.push({name:'bell-along',...near},{name:'bell-reverse',...back},
        {name:'lane',...back,tilt:-1.089},{name:'wet',...back,mode:'rain',tilt:-.942},
        {name:'limestone',...back,heading:-.583,tilt:-.079},
        {name:'plaster',...near,heading:-.129},{name:'lamp',...near,mode:'night',heading:-.739},
        {name:'porch',...near,heading:-.839,tilt:-.688},{name:'market',eye:[23.999,43.081,22.554],tilt:0,fov:near.fov});
    }
    for(const shot of shots){
      const name=id+'-'+shot.name;
      const {before,after,...row}=await page.evaluate(q=>checkMaterials.compare(q),shot);
      evidence.samples.push({name,...row});report();
      save(name+'.png',Buffer.from(after,'base64'));
      if(arrival||row.diff)save(name+(arrival?'-first':'-unified')+'.png',Buffer.from(before,'base64'));
      console.log(name,row.n,row.diff,row.large,row.mean.toFixed(5),row.pane,row.timing.slice(2));
    }
  }
  // 初次显示有意省略部分细节，记录同场光照差而不替代完整着色的像素等价检查。
  const bad=evidence.samples.filter(q=>q.filled<q.n*.26||!Number.isFinite(q.mean)||
    (arrival?q.mean>38||q.large>q.n*.73:q.mean>.28||q.large>q.n*.001));
  assert.deepEqual(bad.map(q=>q.name),[],arrival?'初次显示画面异常':'分组材质与完整材质有明显差异');
  return {driver:evidence.driver,groups:evidence.samples.length,maxMean:Math.max(...evidence.samples.map(q=>q.mean))};
}
runPlaytest(test,{nativeGPU:true,viewport:{width,height},setup:async page=>{
  page.setDefaultTimeout(260000);await compareSource(page);
  const fort=process.argv.find(a=>a.startsWith('--fort='))?.slice(7);
  const frame=process.argv.find(a=>a.startsWith('--frame='))?.slice(8);
  const terrain=process.argv.find(a=>a.startsWith('--terrain='))?.slice(10);
  if(terrain)await page.route('**/metroTerrain.js*',r=>r.fulfill({status:200,contentType:'application/javascript; charset=utf-8',body:fs.readFileSync(terrain,'utf8')}));
  if(frame)await page.route('**/highFrame.js*',r=>r.fulfill({status:200,contentType:'application/javascript; charset=utf-8',body:fs.readFileSync(frame,'utf8')}));
  if(fort)await page.route('**/fort.js*',r=>r.fulfill({status:200,contentType:'application/javascript; charset=utf-8',body:fs.readFileSync(fort,'utf8')}));
  page.on('console',m=>{if(m.type()==='error'||/shader|detail|link/i.test(m.text()))console.warn(m.text().slice(0,360));});
  await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;let seed=32917;
    Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);});
}}).catch(e=>{console.error(e);process.exitCode=1;});
