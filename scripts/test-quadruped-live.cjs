// node scripts/test-quadruped-live.cjs OUT [--cost]。临时游戏档中的真实丛林居民和连续动作。
// --before=本机旧dest3d.js --grove=本机旧wildlands3d.js 可复测上次飞蝶路径，预期交错只记录在 walk.json。
// 定时推进野生动物，图像用游戏的真实相机与光照。性能对照只计姿态到提交入口。
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const {runPlaytest}=require('./playtest-browser.cjs');
const out=process.argv[2],cost=process.argv.includes('--cost');
const before=process.argv.find(x=>x.startsWith('--before='))?.slice(9);
fs.mkdirSync(out,{recursive:true});
const setup=async page=>{
  page.setDefaultTimeout(105000);
  await page.addInitScript(()=>{
    window.requestAnimationFrame=()=>0;
    let r=91517;
    Math.random=()=>(r=(Math.imul(1664525,r)+1013904223)>>>0)/4294967296;
  });
};
runPlaytest(async page=>{
  if(cost){
    const rows=await page.evaluate(()=>{
      const {PET3DM:A,Pet,SPECIES,HOME_PETS:H}=PP;
      const stats=[],floor=(x,y)=>.04*x+.03*y,terrace=(x,y)=>x>=.7?.064:.19;
      for(const id of ['tiger','polarbear','camel','hippo','fox','sheep','dog','otter']){
        const p=Pet.create(id,SPECIES[id].coats[0],id,{shiny:false}),h=H.height(p);
        Object.assign(p,{anim:'walk',iw:{d:0},blinking:0,wild:true});
        let count=0,clock=0,vertices=0;
        const m={m:[],feet:[],capturePet(t,v){vertices+=t.I.length;count+=v[0];return true;}};
        for(const mode of ['flat','slope','stair']){
          const board=mode==='stair'?{at:terrace}:null;
          p.groundAt=mode==='slope'?floor:null;
          const measure=(on,n)=>{
            p.strideActor=on?{}:null;
            const start=performance.now();
            for(let i=0;i<n;i++){
              const d=.029*i,theta=.029*i;
              m.feet.length=0;p.iw.d=d;p.t=p.strideTime=clock+=1/36;
              A.put(m,p,d,.04*i,board?terrace(d):p.groundAt?floor(d,.04*i):0,theta,h,board);
            }
            return (performance.now()-start)/n;
          };
          measure(false,22);measure(true,22);
          const a=[],b=[];
          for(let i=0;i<9;i++)for(let j=0;j<2;j++){
            const on=(i+j)%2;
            (on?b:a).push(measure(on,20));
          }
          a.sort((x,y)=>x-y);b.sort((x,y)=>x-y);
          if(!Number.isFinite(count)||!vertices)throw Error(id+' 提交失败');
          stats.push({id,mode,analytic:a[4],anchored:b[4],analyticP90:a[8],anchoredP90:b[8]});
        }
      }
      return stats;
    });
    fs.writeFileSync(path.join(out,'cost.json'),JSON.stringify(rows,null,2));
    const mean=k=>rows.reduce((s,r)=>s+r[k],0)/rows.length;
    return {cases:rows.length,analytic:mean('analytic'),anchored:mean('anchored')};
  }
  const land=process.argv.find(x=>x.startsWith('--grove='))?.slice(8);
  // 与 test-canopies-play 一致，在隔离测试上下文执行本地历史版模块。正式页面的内容安全策略不改。
  const local=filename=>page.evaluate(fs.readFileSync(path.resolve(filename),'utf8'));
  if(land)await local(land);
  if(before)await local(before);
  else if(land)await page.evaluate(()=>PP.geometryModules.dest3d());
  const report=await page.evaluate(async()=>{
    const I=PP.isle,D=I.fpDebug,G=PP.G,A=PP.PET3DM,env=PP.env.get();
    PP.season=()=>'summer';PP.env.get=()=>({...env,time:{...env.time,phase:'day'},fx:{}});
    Object.assign(G.save.settings,{fpFull:true,fpMouse:false,fpHands:true,fpKeysHide:true,fpQ:'fine',pet3d:true,fpDist:0,islePix:false});
    PP.setView('isle');I.sync();I.fpStart();
    await PP.HORIZON.prepare('jungle').ready;I.travel('jungle');D.rebuild();D.nav();
    const f=I.fpState(),c=document.createElement('canvas');c.width=G.W;c.height=G.H;
    Object.assign(f,{fade:0,under:false,swim:false,camD:0,auto:null,land:null,air:false,pose:null,bob:0});
    const ctx=c.getContext('2d'),frames=[],photos=[],identity=new Set(),raw=A.put,scene=PP.DEST.dyn;
    let time=2,shot=false,anchors;
    const pads=new WeakMap();
    PP.DEST.dyn=(id,o)=>{
      if(id!=='jungle')return scene(id,o);
      const i=frames.length,m=scene(id,{...o,t:time}),a=frames[i];
      if(a){
        const s=Math.sin(a.yaw),c=Math.cos(a.yaw);
        a.near=0;a.wingPoints=0;a.wingLow=null;
        for(let i=0;i<m.m.length;i++){
          if(m.m[i]!==PP.g3.PICK_THROUGH*32+PP.g3.MAT.flat)continue;
          const x=m.p[i*3]-a.u,y=m.p[i*3+1]-a.v;
          a.wingPoints++;
          if(Math.abs(x*c+y*s)>a.front+.251||Math.abs(y*c-x*s)>a.side+.251)continue;
          a.near++;
          const diff=m.p[i*3+2]-a.z-a.h;
          a.wingLow=a.wingLow==null?diff:Math.min(a.wingLow,diff);
        }
      }
      return m;
    };
    A.put=function(m,p,u,v,z,yaw,h){
      if(!p.wild||p.d.species!=='tiger'||m.pick<7200||m.pick>=7300)return raw.apply(this,arguments);
      if(!p.strideActor||p.strideTime!==time)throw Error('在场动物身份或时钟不连续');
      identity.add(p.strideActor);
      const cap=m.capturePet;
      m.capturePet=function(t,P,N,pick){
        // 眨眼会切换眼睑拓扑。模板各自解析趾底，不能把睁眼的顶点号沿用到闭眼帧。
        anchors=pads.get(t);
        if(!anchors){
          anchors=[null,null,null,null];
          for(let j=0;j<t.P.length;j+=3){
            if(t.P[j+2]>.0000001)continue;
            const k=(t.P[j]>0?2:0)+(t.P[j+1]>0?1:0);
            if(anchors[k]==null)anchors[k]=j;
          }
          if(anchors.some(j=>j==null))throw Error('缺少脚掌落点');
          pads.set(t,anchors);
        }
        const sole=anchors.map(j=>[P[j],P[j+1],P[j+2]-p.groundAt(P[j],P[j+1])]);
        frames.push({time,u,v,z,yaw,h,front:p.strideActor.front,side:p.strideActor.side,sole,anchors,vertices:t.P.length/3,triangles:t.I.length/3,anim:p.anim,shot});
        return cap?.call(this,t,P,N,pick);
      };
      try{return raw.apply(this,arguments);}finally{m.capturePet=cap;}
    };
    const draw=()=>{
      shot=true;
      ctx.clearRect(0,0,c.width,c.height);f.last=performance.now();I.renderBack(ctx);I.renderFront(ctx);
      const gl=PP.g3.canvas().getContext('webgl2');
      if(f._herr||gl.isContextLost()||gl.getError())throw Error(f._herr||'WebGL 绘制失败');
      shot=false;
    };
    draw();
    if(PP.g3.fullWorld){
      const gl=PP.g3.canvas().getContext('webgl2');
      gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
      const ready=await Promise.race([PP.g3.fullWorld(),new Promise(r=>setTimeout(()=>r(false),120000))]);
      if(!ready||PP.g3.worldStage()!=='full')throw Error('实拍必须在完整材质加载后开始');
    }
    const tiger=frames.at(-1);
    if(!tiger)throw Error('敞地未遇见虎');
    let here;
    for(const offset of [-1.176,1.176,.543,-.643,-1.678,1.742,2.374,-2.348]){
      const angle=tiger.yaw+offset,back=tiger.h*1.35;
      const u=tiger.u+back*Math.cos(angle),v=tiger.v+back*Math.sin(angle),z=PP.DEST.surfZ('jungle',u,v);
      if(!Number.isFinite(z)||D.blocked(u,v,z)||Math.abs(z-tiger.z)>1.781)continue;
      here={u,v,z,back,angle};break;
    }
    if(!here)throw Error('无可站立的拍摄位置');
    const {u,v,z,angle,back}=here;
    Object.assign(f.q,{u,v,z});
    Object.assign(f,{yaw:angle+Math.PI,pitch:Math.atan2(tiger.z+tiger.h*.454-z-3.6,2.45*back),camZ:z,eyeH:3.6,
      pose:null,crouch:true,aim:null,aimT:-Infinity,_cam:null,_camT:null});
    const start=frames.length;
    for(let i=0;i<278;i++){
      time=2+i/36;
      if([0,58,60,63,68,76,89,110,136,155,185,218,245,277].includes(i)){
        draw();
        const r=I.rect(),camera=D.camera(),view=document.createElement('canvas');
        view.width=r.vw;view.height=r.vh;
        view.getContext('2d').drawImage(c,-r.vx0,-r.vy0);
        photos.push({frame:i,size:[r.vw,r.vh],eye:[...camera.eye],yaw:camera.yaw,pitch:camera.pitch,
          fov:camera.fov,third:camera.third,data:view.toDataURL('image/jpeg',.954).split(',')[1]});
      }else PP.DEST.dyn('jungle',{t:time,schoolGPU:true,capturePet:()=>true,player:f.q});
    }
    return {frames:frames.slice(start),photos,identity:identity.size,anchors,here};
  });
  for(const img of report.photos){
    img.name='tiger-'+String(img.frame).padStart(3,'0')+'.jpg';
    fs.writeFileSync(path.join(out,img.name),Buffer.from(img.data,'base64'));
    delete img.data;
  }
  const {frames}=report;
  let checks=0,slip=0,low=0,moved=0,turns=0,peak,first=-1;
  for(let i=1;i<frames.length;i++){
    const prev=frames[i-1],q=frames[i];
    if(q.anim==='walk'||q.anim==='run')moved++;
    if(Math.abs(q.yaw-prev.yaw)>.00001)turns++;
    if(first<0&&(moved||turns))first=i;
    for(const [k,[x,y,z]] of q.sole.entries()){
      const [a,b,c]=prev.sole[k];low=Math.min(low,z);
      if(c>.000004||z>.000004)continue;
      checks++;
      const d=Math.hypot(x-a,y-b);
      if(d>slip){slip=d;peak=[i,k,z,c];}
    }
  }
  const wings=frames.reduce((s,a)=>s+(a.wingPoints||0),0),along=frames.filter(a=>a.near);
  const height=along.length?Math.min(...along.map(a=>a.wingLow)):null;
  report.summary={checks,slip,peak,low,moved,turns,first,count:frames.length,wings,near:along.length,height};
  fs.writeFileSync(path.join(out,'walk.json'),JSON.stringify(report,null,2));
  assert.equal(report.identity,1);
  if(!before)assert(wings>0&&(height==null||height>.359),JSON.stringify(report.summary));
  assert.equal(frames.length,278);
  assert(moved>8&&turns>4&&checks>320&&low>-.0001&&slip<.00002,JSON.stringify(report.summary));
  return report.summary;
},{nativeGPU:true,viewport:{width:928,height:570},setup}).catch(e=>{console.error(e);process.exitCode=1;});
