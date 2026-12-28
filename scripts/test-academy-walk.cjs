// node scripts/test-academy-walk.cjs out [summer] [day] [984] [academy] [walk|bench|survey|wrists]
// 隔离存档、显卡、主角旧档逻辑和连续门内移动。每个对照组在同一个物理步切相机。
// DESKTOPIA_ACADEMY_BEFORE 仅替换目录下的 wildlands3d.js，保留当前公共光线和相机。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {runPlaytest}=require('./playtest-browser.cjs');
const [folder,season='summer',phase='day',size='984',list='academy',mode='walk']=process.argv.slice(2);
if(!folder||process.env.DESKTOPIA_GPU!=='1')throw Error('请指定证据目录和显卡');
const out=path.resolve(folder),width=+size,height=Math.round(width*.6)+44;
const snapshot=process.env.DESKTOPIA_ACADEMY_BEFORE;
const handSnapshot=mode==='wrists'&&process.env.DESKTOPIA_WRIST_BEFORE;
let replaced=false;
const ids=list.split(',');
const report={season,phase,width,height,mode,baseline:!!snapshot||!!handSnapshot,frames:[],issues:[]};
fs.mkdirSync(out,{recursive:true});
const options={viewport:{width,height},nativeGPU:true,async setup(page){
  if(handSnapshot)await page.route(/\/renderer\/js\/(?:wildlands3d|protagonist|folkTailor|folkRig|hands3d)\.js(?:\?.*)?$/,route=>{
    replaced=true;
    return route.fulfill({path:path.resolve(handSnapshot,path.basename(new URL(route.request().url()).pathname)),contentType:'application/javascript; charset=utf-8'});
  });
  if(snapshot)await page.route(/\/renderer\/js\/wildlands3d\.js(?:\?.*)?$/,route=>{
    replaced=true;
    return route.fulfill({path:path.resolve(snapshot,'wildlands3d.js'),contentType:'application/javascript; charset=utf-8'});
  });
  await page.addInitScript(()=>{
    window.requestAnimationFrame=()=>0;
    let seed=97531;
    Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  });
  await page.exposeFunction('recordAcademy',(meta,data)=>{
    assert(/^[a-z0-9-]+$/.test(meta.name));
    const jpeg=Buffer.from(data,'base64');
    assert(jpeg.length>3084);
    fs.writeFileSync(path.join(out,meta.name+'.jpg'),jpeg);
    report.frames.push(meta);
  });
}};
async function inspect(page){
  if((snapshot||handSnapshot)&&!replaced)throw Error('未载入指定旧版');
  report.driver=await page.evaluate(async({season,phase})=>{
    const P=window.PP,I=P.isle;
    if(!P.g3.init())throw Error('WebGL 2 初始化失败');
    const env=P.env.get();
    P.env.get=()=>({...env,time:{...env.time,phase},fx:season==='winter'?{snow:1}:{}});
    P.season=()=>season;
    Object.assign(P.G.save.settings,{fpKeysHide:true,fpFull:true,fpHands:true,fpMouse:false,fpDist:0,
      worldHigh:false,isleBg:true,fpQ:'fine',islePix:false});
    P.G.save.flags.journalWelcome=1;
    if(!P.JOURNEY.enter(true))throw Error('无法展开主角所在世界');
    const gl=P.g3.canvas().getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info');
    const driver=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);
    if(/swiftshader|warp|software|llvmpipe|basic render/i.test(driver))throw Error('仅检测到软件渲染');
    const c=document.createElement('canvas');c.width=P.G.W;c.height=P.G.H;
    const ctx=c.getContext('2d'),frame=document.createElement('canvas');
    const render=()=>{
      const f=I.fpState();
      f.last=performance.now();
      ctx.clearRect(0,0,c.width,c.height);
      I.renderBack(ctx);I.renderFront(ctx);
      if(f._herr||gl.getError()||gl.isContextLost())throw Error(f._herr||'WebGL 错误');
    };
    const flush=()=>gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
    render();flush();
    if(P.g3.fullWorld&&!await Promise.race([P.g3.fullWorld(),new Promise(r=>setTimeout(()=>r(false),90000))]))
      throw Error('完整材质没有就绪');
    window.shootAcademy=async(id,name,pick=false)=>{
      const f=I.fpState();
      render();
      if(pick){
        flush();await new Promise(r=>setTimeout(r,0));render();
      }
      const r=I.rect();
      frame.width=r.vw;frame.height=r.vh;frame.getContext('2d').drawImage(c,-r.vx0,-r.vy0);
      const meta={name:id+'-'+name,at:{...f.q},yaw:f.yaw,pitch:f.pitch,cam:I.fpDebug.cam()?.eye,
        hero:f._hero?.eyeWorld,grip:P.WILDLANDS.grasp?.(id,f.q),actor:f.p?.d?.species,
        rig:f._hero&&P.PROTAGONIST?.report(f._hero)};
      await window.recordAcademy(meta,frame.toDataURL('image/jpeg',.935).split(',')[1]);
      return meta;
    };
    return driver;
  },{phase,season});
  for(const id of ids){
    const r=await page.evaluate(async({id,mode})=>{
      const P=window.PP,I=P.isle,T=I.fpDebug,D=P.DEST,W=P.WILDLANDS,s=P.G.save.settings,issues=[];
      const shoot=(name,pick)=>window.shootAcademy(id,name,pick);
      if(P.HORIZON&&!(await P.HORIZON.prepare(id).ready))throw Error('门内场景未载入');
      I.travel(id);T.rebuild();
      const f=I.fpState(),p=D.landmark(id),base=D.workroom(id).b[2];
      f.keys.clear();f.auto=null;f.mx=f.my=null;
      const camera=(distance=0,high=false)=>{
        s.worldHigh=high;s.fpDist=distance;f.camD=distance;f.boom=+high;f._cam=f._camT=null;
      };
      const look=(yaw,pitch)=>{
        Object.assign(f,{yaw,pitch,aim:null,aimT:-Infinity,waitPick:null,_cam:null,_camT:null});
        P.g3.cancelHover?.();
      };
      camera();
      for(let j=0;j<15;j++)T.tick(1/30);
      const walk=async(x,y,tag)=>{
        let j=0;
        for(;j<250;j++){
          const dx=x-f.q.u,dy=y-f.q.v;
          if(Math.hypot(dx,dy)<.176)break;
          f.yaw=Math.atan2(dy,dx);f.keys.add('f');T.tick(1/30);
          if(tag&&[3,6,10,13,17,23,33,48,63,83,121].includes(j))await shoot(tag+'-'+j);
          if(f.swim||f.crouch||T.blocked(f.q.u,f.q.v,f.q.z)||I.dest()!==id)break;
        }
        f.keys.clear();
        if(Math.hypot(f.q.u-x,f.q.v-y)>.211)issues.push('走路中断 '+[x,y]+' 遇到 '+[f.q.u,f.q.v]);
      };
      const path=D.roads(id).slice(1);
      for(const [i,[u,v]]of path.entries()){
        await walk(u,v,mode==='walk'&&i>=path.length-2?'road'+i:'');
        if(issues.length)return {id,issues};
      }
      if(mode==='survey'){
        // 只校验建筑和物件，不用新世界的操作接口替旧档学习。用相同的落脚点和角度。
        const shot=async(tag,yaw,pitch)=>{look(yaw,pitch);await shoot(tag);};
        const face=-Math.PI/2;
        await shot('outside',face,.151);
        for(const [dx,dy,tag]of [[0,2.23,'threshold'],[0,.73,'floor'],[-.079,-.66,'desk']]){
          await walk(p.u+dx,p.v+dy);
          if(issues.length)return {id,issues};
          await shot(tag,face,dy<0?-.869:-.123);
          if(dy<1){
            await shot(tag+'-high',face,.994);
            await shot(tag+'-west',-Math.PI,-.166);
            await shot(tag+'-east',0,-.099);
            await shot(tag+'-dial',face,-.054);
            await shot(tag+'-return',Math.PI/2,.096);
          }
        }
        return {id,issues,at:{...f.q}};
      }
      let touched=false,n=0;
      for(const [x,y,z]of [[0,-2.113,3.753],[0,-1.372,9.887],[0,0,10.631],[1.61,2.683,5.716],[-2.221,0,6.17],[0,0,12.08]]){
        const dx=p.u+x-f.q.u,dy=p.v+y-f.q.v,h=(f._hero?.eyeWorld?.[2]??(f.q.z+(f.eyeH||7.2)));
        look(Math.atan2(dy,dx),Math.atan2((base+z-h)*.408,Math.hypot(dx,dy)));
        await shoot('entrance-'+n++,true);
        if(T.hot()?.k==='lmk'){T.use();touched=true;break;}
      }
      if(!touched)return {id,issues:['未能瞄准门内物件']};
      if(!f.mapGoal?.learn)issues.push('门外没有走近提示');
      for(let j=0;j<800&&(f.mapGoal||f.auto);j++){
        T.tick(1/30);
        if(mode==='walk'&&j%4===0&&j<60)await shoot('toward-'+j);
        if(T.blocked(f.q.u,f.q.v,f.q.z)||f.swim||f.crouch){issues.push('导航遇阻 '+j);break;}
      }
      if(f.mapGoal||f.auto)issues.push('到案前超时');
      look(f.yaw,f.pitch);
      await shoot('arrive',true);
      if(W.approach(id,f.q)||T.hot()?.k!=='lmk')issues.push('到案前交互失败 '+T.hot()?.k);
      else{
        const known=I.localLesson(id),now=performance.now.bind(performance),start=now();
        // 固定动作时钟，只调相机。三个画面共享同一个实例、朝向、支点和时间。
        let t=start;
        Object.defineProperty(performance,'now',{configurable:true,value:()=>t});
        try{
          T.use();
          if(!P.CIV.has(known))issues.push('未学会 '+known);
          let j=0;
          for(const ms of (mode==='wrists'?[0,489,521,538,555,572,620,787,1304,1321,1338,2096,2321,2610]:mode==='walk'?[0,267,490,830,1103,1321,1617,1998,2371,2839]:[0,620,1321,1979,2839])){
            for(;j*1000/30<=ms;j++){t=start+j*1000/30;T.tick(1/30);}
            t=start+ms;
            const before={...f.q},a=W.grasp?.(id,f.q);
            let rig;
            for(const d of [4,0]){
              camera(d);const frame=await shoot('action-'+String(ms).padStart(4,'0')+(d?'-follow':'-eye'));
              if(!frame.rig?.signature)issues.push('角色骨架缺失 '+ms);
              else if(d)rig=frame.rig;
              else {
                if(rig?.signature!==frame.rig.signature)issues.push('第一和第三人称的动作不一致 '+ms);
                if(!frame.cam||frame.rig.eye.some((v,i)=>Math.abs(v-frame.cam[i])>.0001))issues.push('眼点与相机不符 '+ms);
              }
              if(ms>=700&&ms<2200&&(!a||!frame.rig?.paws))issues.push('接触阶段缺少爪或工具 '+ms);
              if(a&&frame.rig?.paws)for(const [i,key] of ['left','right'].entries()){
                if(!a[key]||a[i?'r':'l']<=.9)continue;
                const gap=Math.hypot(...a[key].map((v,j)=>(v-frame.rig.paws[i][j])*(j===2?1:2.83/1.155)));
                if(gap>.153)issues.push('未触到器具 '+key+' '+ms+' '+gap.toFixed(4));
              }
              if(before.u!==f.q.u||before.v!==f.q.v||before.z!==f.q.z)issues.push('切视角时移动 '+ms);
              if(JSON.stringify(a)!==JSON.stringify(W.grasp?.(id,f.q)))issues.push('切视角时动作变化 '+ms);
            }
            if(ms===1321&&mode==='wrists'){
              for(const side of [-1,1]){
                f.orbit={yaw:f.yaw+side*1.316,pitch:-.344};
                camera(4);const sample=await shoot('action-1321-'+(side<0?'port':'starboard'));
                if(sample.rig?.signature!==rig.signature)issues.push('手动环看改变骨架 '+side);
              }
              f.orbit=null;camera();
            }
            if(ms===1321){camera(17,true);await shoot('action-1321-high');camera();}
          }
        }finally{delete performance.now;}
      }
      if(mode==='walk'){
        camera();
        for(const [label,x,y,z]of [
          ['sky',.45,-3.27,17.73],['lamp',1.263,-.917,10.428],['wheel',0,-2.71,7.187],['east',3.3,-.29,7.4],
          ['door',0,3.2,5.47],['west',-3.33,-.43,6.1],['desk',-.1,-1.65,4.12]
        ]){
          const dx=p.u+x-f.q.u,dy=p.v+y-f.q.v;
          look(Math.atan2(dy,dx),Math.atan2((base+z-(f._hero?.eyeWorld?.[2]??(f.q.z+(f.eyeH||7.2))))*.408,Math.hypot(dx,dy)));
          await shoot('turn-'+label);
        }
        f.pitch=-.071;
        await walk(p.u,p.v+.72,'out');
        if(!issues.length)await walk(...path.at(-1),'leave');
      }
      return {id,issues,at:{...f.q}};
    },{id,mode});
    report.issues.push(...r.issues.map(v=>id+' '+v));
    fs.writeFileSync(path.join(out,'walk.json'),JSON.stringify(report,null,2));
    console.log(r.id,r.issues,report.frames.length);
  }
  assert.deepEqual(report.issues,[]);
  return {driver:report.driver,frames:report.frames.length};
}
runPlaytest(inspect,options).catch(e=>{
  fs.writeFileSync(path.join(out,'walk.json'),JSON.stringify({...report,error:String(e)},null,2));
  console.error(e);process.exitCode=1;
});
