// 维洛拉港实景巡检。默认连续从传送门走到六家柜台、塞壬之螺、船舱和三个钓点，再沿岸返回。
// node scripts/test-metro-art.cjs [证据目录] [walk,city,front,crew,shore,lights,people,trees,swim,roof,projects,tide,quays,aisles,stride,short,rain,fine] [视口宽] [day|dusk|night] [summer|winter]
// stride 配合 aisles。在真实自动步行的固定经过时刻连续拍两帧，再抽一个侧转角度，不另放相机。
// trade 在十户后墙的可站地面查看吊架和基脚。tradeclose 在有落脚点的十户后墙靠近复查香草、储泉管和棚下晾挂物。
// housewares 在十户登记后分别看炉、顶和门。nook 另看背架、床角和吊灯的真实装配轴，追加 pillow 看枕边。
/* 如 housewares,nook,only-glen,only-sheaf,stage 只走牧人之家和麦穗院。 */
// pet-turtle 等附加模式在隔离档选择主角，记录每张照片实际角色和眼点高度。
// linger 额外等两次实际逻辑帧，核对第一次提示与稳定后的拾取，保留两张画面。
// bellwalk,bellrange 沿真实路线走向听风廊，在远近界线两侧回看铃身，记录上屏批次和实测距离。
// belllane 在路上转头查看陶匠窗槽、公所扶壁和挡土台，追踪眼位。bellfollow 走 V 键跟随，抵达后切回。
// bellbody 与 bellwalk,bellrange 同用。在靠近护栏的实走和拍照帧检查已蒙皮的身体，不改衣物与障碍。
// station 从港口出生处自动寻路到潮汐车站再步行返回，逐步核对落脚和碰撞，抽查六处眼位。
// foliage 在港口树下按同一套顺序取可落脚的视点，记下眼位、风动与抬头。trees 独立检查拾取。
// quays,only-post-spring,well 从地图走至供水石槽，操作、关闭、原地低头查接水口和压顶缝。
// aisles,swap 在柜前先后取过渡距离、第三人称与第一人称的实际瞄准目标。
// 仅用隔离档。walk 由真实地图自动寻路并对准，固定摄影机则用于跨版本的像素对照。
// recover 在自然故障后原地等待设备自动恢复并另存报告，故障本身仍让测试失败。
// buffers 记录当前游戏 WebGL 上下文的 bufferData 容量和写入量。
// memory 配合 trace，在 Windows 上额外记下本次测试浏览器的提交显存、共享内存和工作集。
// trace 记录绘制、读回、合成时间与上下文。cruise 在 quays 逐帧走完全程。
// 复用同一张导出画布。fresh 每次重建，可对照连续取景产生的资源和场景资源。
// 隔离画布按证据用途申请读回，raw-canvas 保留原先的 GPU 副本，stage 直接读游戏主画布。
// 另有 gpu-jpeg 重现旧的导出流程。三种都读真实合成，独立检查中心内容，绝不拼接底图、丢帧或用上一张代替。
const {runPlaytest}=require('./playtest-browser.cjs');
const path=require('node:path'),fs=require('node:fs');
const [directory='',arg,size,phase='day',season='summer']=process.argv.slice(2);
const modes=(arg||'walk,city,front,shore').split(',');
if(modes.some(m=>/\s/.test(m)))throw Error('模式不能含空格。经 PowerShell 调用时把逗号分隔的整组模式放在一对引号中。');
const width=Number(size)||880, height=Math.round(width*.62)+40;
const out=directory&&path.resolve(directory);
if(out)fs.mkdirSync(out,{recursive:true});
let stopWatch;
const opts={nativeGPU:process.env.DESKTOPIA_GPU==='1',viewport:{width,height},
  async setup(page){
    // 合成抛错时仍保留最初的游戏调用栈，避免只看到后续第一张空帧。
    page.on('pageerror',e=>console.error('页面异常',e.stack||e.message));
    page.on('console',m=>{if(m.type()==='error')console.error(m.location(),m.text());});
    if(modes.includes('memory'))stopWatch=await require('./monitor-town-memory.cjs')(page,out);
    page.setDefaultTimeout(120000);
    if(modes.includes('bellbody')){
      const source=fs.readFileSync(path.join(__dirname,'nearby-triangles.cjs'),'utf8');
      await page.addInitScript({content:'(()=>{const module={};\n'+source+'\nwindow.laneFaces=module.exports;})();'});
    }
    if(modes.includes('recover')&&out)await page.exposeFunction('metroRestore',async row=>
      fs.writeFileSync(path.join(out,'recovery.json'),JSON.stringify(row,null,2)));
    await page.exposeFunction('metroEvidence',async (key,jpeg)=>{
      if(!out||!/^[a-z0-9-]+$/i.test(key))throw Error('证据文件名无效');
      const bytes=Buffer.from(jpeg,'base64');
      fs.writeFileSync(path.join(out,key+'.jpg'),bytes);
      if(bytes.length<7000)throw Error(key+' 画面为空，保留现场 '+bytes.length+' B');
    });
    await page.addInitScript(({phase,season})=>{
      window.requestAnimationFrame=()=>0;
      const RealDate=Date, began=RealDate.now();
      const hour=phase==='night'?23:phase==='dusk'?18:10,month=season==='winter'?0:season==='autumn'?9:season==='spring'?2:6;
      const zero=new RealDate(2026,month,13,hour,26).getTime();
      window.Date=class extends RealDate{
        constructor(...args){super(...(args.length?args:[zero+RealDate.now()-began]));}
        static now(){return zero+RealDate.now()-began;}
      };
      let seed=260712;
      Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    },{phase,season});
  }};
async function run(page){
  const result=await page.evaluate(async ({modes,phase,season,save})=>{
    if(!PP.g3.init())throw Error('WebGL2 初始化失败');
    // 只在隔离页核对引擎真正向 GL 声明的缓冲区。用弱引用避免统计器延长资源寿命。
    // 不含颜色和深度附件、图片、驱动暂存区等。没有显式删除的临时对象按上限累计。
    const graphics={bytes:0,high:0,writes:0,written:0,created:0,released:0};
    if(modes.includes('buffers')){
      const gl=PP.g3.canvas().getContext('webgl2'),lengths=new WeakMap(),elements=new WeakMap();
      const base={},bound=new Map();
      let vao=base;
      function watch(method,read){
        const call=gl[method];
        gl[method]=function(...args){const result=call.apply(this,args);read(result,...args);return result;};
      }
      watch('createBuffer',b=>{if(b)graphics.created++;});
      watch('bindVertexArray',(_,v)=>{vao=v||base;});
      watch('bindBuffer',(_,kind,b)=>{if(kind===gl.ELEMENT_ARRAY_BUFFER)elements.set(vao,b);else bound.set(kind,b);});
      watch('bufferData',(_,kind,data,usage,offset=0,length=0)=>{
        const b=kind===gl.ELEMENT_ARRAY_BUFFER?elements.get(vao):bound.get(kind);
        if(!b)return;
        const bytes=typeof data==='number'?data:
          (length?length*data.BYTES_PER_ELEMENT:data.byteLength-offset*(data.BYTES_PER_ELEMENT||1));
        graphics.writes++;
        graphics.written+=bytes;
        graphics.bytes+=bytes-(lengths.get(b)||0);lengths.set(b,bytes);
        graphics.high=Math.max(graphics.high,graphics.bytes);
      });
      watch('deleteBuffer',(_,b)=>{
        if(!b)return;
        graphics.released++;graphics.bytes-=lengths.get(b)||0;lengths.delete(b);
      });
    }
    const I=PP.isle,D=I.fpDebug,M=PP.METRO3D,env=PP.env.get();
    const fx=season==='winter'?{snow:1}:modes.includes('rain')?{rain:.82,cloud:.786,dark:.104,wind:.324}:{};
    PP.env.get=()=>({...env,time:{...env.time,phase},fx});
    PP.season=()=>season;
    Object.assign(PP.G.save.settings,{fpKeysHide:true,fpFull:true,fpHands:true,fpMouse:false,fpDist:0,isleBg:true,fpQ:'fine',islePix:false});
    const lead=modes.find(x=>x.startsWith('pet-'))?.slice(4);
    // 只在隔离档加一个指定物种，走正式主角选择、角色同步与出行入口，不替换摄像机或场景中身体。
    if(lead){
      if(!PP.SPECIES[lead])throw Error('找不到主角物种 '+lead);
      const p=PP.Pet.create(lead,PP.SPECIES[lead].coats[0],'海潮');
      Object.assign(p.d,{id:'qa-harbour-'+lead,wild:false,ownHome:'castle'});
      PP.addPet(p);PP.menuRun('pet:'+p.d.id+':main');
    }
    PP.setView('isle');I.sync();I.fpStart();
    if(PP.HORIZON)await PP.HORIZON.prepare('metro').ready;
    I.travel('metro'); const f=I.fpState();D.rebuild();
    const hero=f.p?.d?.species;
    if(lead&&hero!==lead)throw Error('主角未生效 '+hero);
    if(modes.includes('fine'))await PP.g3.fullWorld();
    f.keys.clear();f.auto=null;f.mx=f.my=null;
    for(let j=0;j<18;j++)D.tick(1/30);
    const gl=PP.g3.canvas().getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info');
    const onstage=modes.includes('stage'),raw=modes.includes('raw-canvas');
    const canvas=onstage?document.getElementById('stage'):document.createElement('canvas');
    if(!onstage){canvas.width=PP.G.W;canvas.height=PP.G.H;}
    const ratio=onstage?window.devicePixelRatio||1:1;
    const trace=modes.includes('trace'),copyHint=modes.includes('gpu-jpeg')?{}:{willReadFrequently:true};
    const ctx=canvas.getContext('2d',onstage||raw?{}:{willReadFrequently:true}),exportCanvas=modes.includes('fresh')?null:document.createElement('canvas');
    const readAt=(g,x,y,d=1)=>[...g.getImageData(Math.floor(d*x),Math.floor(d*y),1,1).data];
    let stage='',current='';
    const observe=(name,detail)=>{
      stage=name;
      if(trace)console.log('PLAYTEST 取景 '+JSON.stringify({key:current,stage,t:Math.round(performance.now()),lost:gl.isContextLost(),
        ctx:!!ctx.isContextLost?.(),size:[gl.drawingBufferWidth,gl.drawingBufferHeight],...detail}));
    };
    if(trace){
      const render=PP.g3.draw;
      PP.g3.draw=function(scenes,opts){
        observe('draw',{pick:!!opts.pickAt,lens:opts.fp?.eye,msaa:!!opts.msaa,pixels:[opts.w,opts.h],
          layers:scenes.map(s=>s&&[s.count,s.actors?.length||0])});
        const result=render.apply(this,arguments);
        observe('draw-return');
        return result;
      };
    }
    const driver=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);
    const shots=[],legs=[],lights=[],people=[],trees=[],swim=[],failures=[],panels=[];
    // 同样靠着栏杆，长袖与手掌有时只在屏幕上重叠。用实际蒙皮的三角面测双向穿面，
    // 包含两侧衣摆与靴尖，不用角色根节点代替手腕。只在指定复查模式中逐步取姿态。
    let bank=null,posts;
    const rail=modes.includes('bellbody')?{faces:0,steps:0,body:0,pairs:0,crossings:0,examples:[],photos:[],trail:[]}:null;
    function checkRail(key){
      const {u,v,z}=f.q;
      if(!rail||u<6.91||u>12.94||v<-8.193||v>1.742)return;
      const {query,tree,box}=window.laneFaces;
      if(!bank){
        const turf=D.cpu();posts=[];
        for(let i=0;i<turf.p.length;i+=9){
          const mat=turf.m[i/3]&31;
          if(mat!==PP.g3.MAT.plank&&(mat!==PP.g3.MAT.stone||turf.w[i/3]!==-64))continue;
          const [x,y,h]=turf.p.slice(i,i+3);
          if(x<8.38||x>12.178||y< -7.44||y>.048||h<18||h>24.72)continue;
          const node=box(...[0,3,6].map(j=>turf.p.slice(i+j,i+j+3)));
          node.at=i/9;posts.push(node);
        }
        if(posts.length<102)throw Error('护栏未完整送到实景地形 '+posts.length);
        bank=tree(posts);rail.faces=posts.length;
      }
      // 一次 requestAnimationFrame 内会连做若干逻辑步，时钟相同。让正式相机重新检查
      // 角色所在点，免得逐步验到的仍是上一次绘图的手脚。
      if(typeof key==='number')f._hero=f._cam=f._camT=null;
      const camera=D.cam(),frame=f._hero.frame;
      if(Math.hypot(u-frame.origin[0],v-frame.origin[1])>.0001)throw Error('听风廊蒙皮仍是前一步 '+key);
      const {P,t}=PP.FOLK_BODY.clothPose(frame),points=[];
      const world=i=>points[i]||=PP.EQUIPMENT.world(frame,[P[i*3],P[i*3+1],P[i*3+2]]);
      let cut=0,inside=0;
      const I=t.I;
      for(let i=0;i<I.length;i+=3){
        const a=I[i],b=I[i+1],c=I[i+2];
        if(Math.min(P[a*3+2],P[b*3+2],P[c*3+2])+frame.origin[2]>bank.Z)continue;
        const face=box(world(a),world(b),world(c));
        rail.body++;
        if(face.X<bank.x||face.x>bank.X||face.Y<bank.y||face.y>bank.Y||face.Z<bank.z)continue;
        inside++;
        query(bank,face,q=>{
          if(rail.examples.length<8)rail.examples.push({key,u,v,z,part:t.slots[t.muscle[a]],cloth:i/3,timber:q.at});
          cut++;
        });
      }
      rail.steps++;rail.pairs+=inside;rail.crossings+=cut;
      // 只留下这一帧的可复演数值，不碰存档、控制器、角色引用或真实用户输入。
      const state=source=>Object.fromEntries(Object.entries(source||{}).filter(([,v])=>
        Number.isFinite(v)||typeof v==='boolean'||typeof v==='string'||(Array.isArray(v)&&v.every(Number.isFinite))));
      const move=state(frame.move);
      if(frame.move.travel&&Math.abs((f.air?0:frame.move.travel.weight)-move.strength)>.000001)
        throw Error('听风廊停步后仍在测上一次姿态 '+JSON.stringify({key,route:rail.route,
          weight:frame.move.travel.weight,strength:move.strength,air:!!f.air,airborne:move.airborne,
          origin:frame.origin,yaw:frame.yaw}));
      if(frame.move.travel)move.travel={...state(frame.move.travel),
        plant:frame.move.travel.plant.map(p=>p?state(p):null)};
      rail.trail.push({key,u,v,z,cut,route:rail.route,origin:frame.origin.slice(),move,theta:frame.rig.theta,
        fore:frame.fore.map(a=>a.slice()),hind:frame.hind.map(a=>a.slice()),yaw:frame.yaw});
      if(typeof key==='string')rail.photos.push({key,u,v,z,third:camera.third||0,cut,inside});
    }
    const diagnostics=key=>({key,stage,lost:gl.isContextLost(),canvas:!!ctx.isContextLost?.(),
      size:[gl.drawingBufferWidth,gl.drawingBufferHeight],point:[f.q.u,f.q.v,f.q.z],yaw:f.yaw,pitch:f.pitch,
      hurt:f._herr||'',trips:shots.length,book:PP.hud.isOpen()});
    PP.g3.canvas().addEventListener('webglcontextlost',e=>
      console.log('PLAYTEST 失去绘图上下文 '+JSON.stringify({...diagnostics(current),last:shots.at(-1)?.key,reason:e.statusMessage})));
    function place(panel,key){
      const w=375,h=Math.round(w*panel.height/panel.width),i=panels.length%9;
      if(i===0){
        const sheet=document.createElement('canvas');sheet.width=w*3;sheet.height=(h+22)*3;
        const g=sheet.getContext('2d',copyHint);g.fillStyle='#152735';g.fillRect(0,0,sheet.width,sheet.height);
        window.sheet=sheet;
      }
      const g=window.sheet.getContext('2d'),x=i%3*w,y=Math.floor(i/3)*(h+22);
      g.drawImage(panel,x,y,w,h);g.fillStyle='#e8ebe8';g.font='15px sans-serif';g.fillText(key,x+7,y+h+16);
      panels.push(key);
      if(i===8)return window.metroEvidence('panel-'+Math.floor((panels.length-1)/9),window.sheet.toDataURL('image/jpeg',.94).split(',')[1]);
    }
    // 朝向指定世界点时先读取真正的第一人称眼点。四季天气和不同体型都不沿用一个固定身高。
    const sight=(u,v,z)=>{
      f.yaw=Math.atan2(v-f.q.v,u-f.q.u);
      for(let j=0;j<3;j++){
        Object.assign(f,{camZ:null,eyeH:null,_cam:null,_camT:null});
        const [a,b,h]=D.cam().eye;
        f.pitch=Math.atan2((z-h)*1.155,2.83*Math.hypot(u-a,v-b));
      }
      return [f.yaw,f.pitch];
    };
    function cycle(label,prefs,walking=false){
      const key={key:'v',code:'KeyV',cancelable:true,bubbles:true};
      const event=new KeyboardEvent('keydown',key);
      document.body.dispatchEvent(event);
      document.body.dispatchEvent(new KeyboardEvent('keyup',key));
      const actual=prefs.worldHigh?'high':prefs.fpDist<.5?'return':'third';
      if(!event.defaultPrevented||actual!==label||!walking&&!f.bankAim?.desk)throw Error('按 V 切换后对焦失效 '+JSON.stringify({label,actual,pose:!!f.bankAim?.desk}));
    }
    const asyncRead=!modes.includes('peek'),cruise=modes.includes('cruise');
    const waitForGPU=async key=>{
      const t=performance.now(),sync=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);
      if(!sync)throw Error('无法建立取景同步点 '+JSON.stringify(diagnostics(key)));
      gl.flush();
      try{
        for(;;){
          await new Promise(r=>setTimeout(r,2));
          const flag=gl.clientWaitSync(sync,0,0);
          if(flag===gl.ALREADY_SIGNALED||flag===gl.CONDITION_SATISFIED)return;
          if(flag!==gl.TIMEOUT_EXPIRED||performance.now()-t>10000)
            throw Error('等候实景画面失败 '+JSON.stringify({flag,...diagnostics(key)}));
        }
      }finally{gl.deleteSync(sync);}
    };
    const exposeShot=async (key,yaw=f.yaw,pitch=f.pitch,readPick=false)=>{
      if(!save&&!readPick)return null;
      current=key;
      Object.assign(f,{aimT:-Infinity,camZ:null,eyeH:null,_cam:null,_camT:null,last:performance.now(),fade:0,yaw,pitch});
      f.aim=null;f.waitPick=null;PP.g3.cancelHover();
      const pass=()=>{
        observe('render');
        ctx.clearRect(0,0,canvas.width,canvas.height);
        I.renderBack(ctx);I.renderFront(ctx);
        if(f._herr)throw Error(f._herr);
        const code=gl.getError();
        if(gl.isContextLost()||code)throw Error('WebGL 渲染失败 '+JSON.stringify({code,...diagnostics(key)}));
      };
      const t=performance.now();
      pass();
      if(f.waitPick||readPick){
        observe(asyncRead?'fence':'read');
        if(asyncRead)await waitForGPU(key);
        else gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
        observe('read-return');
        if(gl.isContextLost())throw Error('WebGL 读回时失效 '+JSON.stringify(diagnostics(key)));
        await new Promise(r=>setTimeout(r,1));
        observe('after-read');
        if(gl.isContextLost())throw Error('WebGL 等待拾取时失效 '+JSON.stringify(diagnostics(key)));
      }
      pass();
      const aim=D.hot(),pk=aim?.pk??null;
      const lens=D.cam(),world=PP.g3.worldStage?.();
      shots.push({key,hero,eyeHeight:lens.eye[2]-f.q.z,eye:Array.from(lens.eye),heading:lens.yaw,tilt:lens.pitch,third:lens.third||0,fov:lens.fov,world,pk,k:aim?.k||'',at:{...f.q},yaw,pitch,renderMs:Math.round(performance.now()-t)});
      if(modes.includes('fine')&&world&&world!=='full')failures.push(key+' 未进入完整着色 '+world);
      if(key.startsWith('stride-')||key.startsWith('lane-')||key.startsWith('bell-range-')){
        if(rail)checkRail(key);
        const {eye}=D.cam();
        const row=shots.at(-1);
        row.eye=eye;
        row.clipped=eye.some(a=>!Number.isFinite(a))||!!D.bodyHits(eye[0],eye[1],eye[2]-.092,.184);
        if(row.clipped)failures.push('camera-'+key);
      }
      if(save){
        observe('crop');
        const r=I.rect(),frame=exportCanvas||document.createElement('canvas');
        if(frame.width!==r.vw)frame.width=r.vw;
        if(frame.height!==r.vh)frame.height=r.vh;
        const target=frame.getContext('2d',copyHint);
        if(exportCanvas)target.clearRect(0,0,r.vw,r.vh);
        const probe=modes.includes('stage')||modes.includes('verify')||!raw;
        const pixel=probe?readAt(ctx,r.vx0+r.vw/2,r.vy0+r.vh/2,ratio):null;
        if(probe)shots.at(-1).composite={stage:onstage,pixel,ratio,visible:document.visibilityState};
        target.drawImage(canvas,-r.vx0,-r.vy0,canvas.width/ratio,canvas.height/ratio);
        const jpeg=frame.toDataURL('image/jpeg',.944).split(',')[1];
        if(!jpeg||jpeg.length<9400||pixel?.[3]===0){
          const taps=[[.5,.5],[.1,.5],[.91,.29],[.31,.87],[.7,.1]];
          const inspect=(g,x,y,d=1)=>taps.map(([u,v])=>readAt(g,x+u*r.vw,y+v*r.vh,d));
          const dst=inspect(target,0,0),src=inspect(ctx,r.vx0,r.vy0,ratio),off=PP.g3.canvas(),buf=new Uint8Array(4);
          const live=taps.map(([u,v])=>{gl.readPixels(Math.floor(u*off.width),Math.floor(v*off.height),1,1,gl.RGBA,gl.UNSIGNED_BYTE,buf);return Array.from(buf);});
          console.log('PLAYTEST 空帧 '+JSON.stringify({...diagnostics(key),dst,src,live,err:gl.getError(),cropLost:!!target.isContextLost?.(),
            transform:Array.from(ctx.getTransform().toFloat32Array()),ratio,visible:document.visibilityState,stageCanvas:onstage,gIsle:PP.G.isle}));
        }
        await window.metroEvidence(key,jpeg);
        if(pixel?.[3]===0)throw Error(key+' 主视口中心透明 '+JSON.stringify(diagnostics(key)));
        observe('panel');
        if(!modes.includes('single'))await place(frame,key);
        observe('done',modes.includes('buffers')?{graphics}:{});
      }
      return pk;
    };
    // 若显卡自行丢失上下文，保留同一机位观察自动恢复。不调用 restoreContext，
    // 不重启进程，不吞掉失败，记录恢复后仍将最初的错误交给巡检汇总。
    const snap=async (...args)=>{
      if(!modes.includes('recover'))return exposeShot(...args);
      const G=PP.g3,device=G.canvas(),actor=f.p,model=D.cpu(),first=G.generation();
      const state=()=>[I.dest(),f.p.d.id,f.q.u,f.q.v,f.q.z].map(v=>typeof v==='number'?Math.round(v*1e4):v);
      const before=state(),key=args[0];
      try{return await exposeShot(...args);}
      catch(original){
        if(!gl.isContextLost()&&!G.lost()&&G.generation()===first)throw original;
        const start=performance.now(),delay=ms=>new Promise(r=>setTimeout(r,ms));
        const report={key,driver,first,before,original:String(original).slice(0,580)};
        try{
          while(!(G.ok()&&G.generation()>first)&&performance.now()-start<30000){
            await delay(63);
            if(G.lost()){
              f.last=performance.now();
              I.renderBack(ctx);I.renderFront(ctx);
            }
          }
          if(!G.ok())throw Error('设备自动恢复超时');
          report.readyMs=Math.round(performance.now()-start);
          await G.fullWorld();
          const now=G.canvas().getContext('webgl2'),pic=document.createElement('canvas');
          pic.width=PP.G.W;pic.height=PP.G.H;
          const fresh=pic.getContext('2d',{willReadFrequently:true});
          for(let j=0;j<4;j++){
            f.last=performance.now();I.renderBack(fresh);I.renderFront(fresh);await delay(22);
          }
          const {vx0,vy0,vw,vh}=I.rect(),pixels=fresh.getImageData(vx0,vy0,vw,vh).data,colors=new Set();
          let count=0;
          for(let j=0;j<pixels.length;j+=68)if(pixels[j+3]>180){
            colors.add((pixels[j]>>3)*1024+(pixels[j+1]>>3)*32+(pixels[j+2]>>3));count++;
          }
          Object.assign(report,{endMs:Math.round(performance.now()-start),last:G.generation(),after:state(),
            sameActor:actor===f.p,sameCPU:model===D.cpu(),sameDevice:device===G.canvas(),
            lost:now.isContextLost(),error:now.getError(),hurt:f._herr||'',solid:count*68/pixels.length,colors:colors.size});
          report.ok=report.sameActor&&report.sameCPU&&!report.lost&&!report.error&&!report.hurt&&
            report.solid>.39&&report.colors>96&&JSON.stringify(report.after)===JSON.stringify(report.before);
          await window.metroEvidence('restored-'+key,pic.toDataURL('image/jpeg',.944).split(',')[1]);
        }catch(error){report.ok=false;report.problem=String(error);}
        console.log('PLAYTEST 恢复观察 '+JSON.stringify(report));
        await window.metroRestore(report);
        throw original;
      }
    };
    if(modes.includes('marketfork'))await snap('market-fork',f.yaw,f.pitch,true);
    if(modes.includes('bellwalk')){
      // 从正文指引到达，再直接向吊铃中心走。把物理上能站立的人与实际送绘的摆动铃身分开检查。
      const a=PP.QUARTER.arch,[u,v,z]=PP.COVE.windArch,city=PP.G.save.econ.metro,saved=city.windcraft,
        hand={form:2,glaze:1,tie:2},trial={...saved, ...hand, hung:hand};
      D.nav();
      city.windcraft=trial;
      const light=D.lightOpts('metro'),lit=light.bulbs.find(b=>a.light.every((v,j)=>Math.abs(v-b[j])<.0001));
      if(!lit||light.bulbs.length>48||Math.abs(lit[3]-(.06+.77*light.lit))>1e-4)failures.push('试音台实灯与夜景灯源未对齐');
      const frame=new PP.g3.Mesh();
      PP.WINDOWSILLS.show(frame,{player:{u:a.u,v:a.v,z:a.z},t:.761});
      const tips=[];
      for(let i=0;i<frame.m.length;i++){
        const k=3*i;
        const [x,y,h]=frame.p.slice(k,k+3);
        if((frame.m[i]>>5)===a.pk&&h>a.z+3.85&&h<a.z+7.82&&Math.abs(x-a.u)<1.09&&Math.abs(y-a.v)<.846)tips.push([x,y,h]);
      }
      if(!tips.length)failures.push('未提交钟体或纸幡');
      const spot=D.surf(a.u,a.v,z+1),blocked=D.bodyHits(a.u,a.v,spot.z+.09,7.69);
      console.log('PLAYTEST 铃底可直立',!blocked,spot.z,tips.length);
      const test=async(id,x,y,wait)=>{
        const start={...f.q};f.bankAim=null;
        if(rail)rail.route=id;
        if(id==='bell-view'&&modes.includes('bellmap')){
          // 使用游戏自己绘制的实图、地标坐标和点击分发，不直接把目标写入玩家状态。
          D.mapToggle();
          const paper=document.createElement('canvas');
          paper.width=canvas.width;paper.height=canvas.height;
          D.mapRender(paper.getContext('2d'),paper.width,paper.height);
          const m=D.mapState(),context=paper.getContext('2d');
          const tab=m.controls.find(q=>q[4]==='shelf:trade');
          if(!tab)throw Error('未找到地图工坊页');
          D.mapClick(tab[0]+tab[2]/2,tab[1]+tab[3]/2);
          context.clearRect(0,0,paper.width,paper.height);D.mapRender(context,paper.width,paper.height);
          const r=m.r,p=m.stops?.find(s=>s.address?.pk===a.pk);
          const x=r.X(p?.u??a.u),y=r.Y(p?.v??a.v);
          await window.metroEvidence('chart-chime',paper.toDataURL('image/jpeg',.94).split(',')[1]);
          D.mapClick(x,y);
          const got=f.mapGoal?.address;
          if(rail)rail.click={view:[paper.width,paper.height],x,y,shelf:m.shelf,label:p?.t,id:got?.id,pk:got?.pk};
          if(got?.pk!==a.pk||D.mapState())throw Error('地图未点中听风廊 '+[x,y,got?.id,got?.pk]);
        }else if(wait)D.walkAddress(a);else D.go(x,y,1);
        let n=0,hits=0,swim=0,air=0,nearest=999,toPin=999;
        // 从港口步行到听风廊，越过两处距离界线时转头看铃，记录实景实际提交的远近物件。
        const near=id==='bell-view'&&modes.includes('bellrange')?[4.85,7.62,11.388,11.958,12.413,15.33,19.141,19.658,20.289]:[],steps=[];
        while(n<1400&&(f.mapGoal||f.auto)){
          D.tick(1/30);n++;if(rail&&['bell-view','bell-wayback','bell-shoulder','bell-unwind'].includes(id))checkRail(n);
          const {u:x,v:y,z:h}=f.q;
          if(D.bodyHits(x,y,h+.09,7.69))hits++;
          if(f.swim)swim++;
          if(f.air)air++;
          const range=Math.hypot(x-a.u,y-a.v);
          if(range<=near.at(-1)){
            // 实际前后帧各自继续导航，期间可跨过分界。逐趟记录正式送绘用的落脚点和物件，不能套用拍前位置。
            const key='bell-range-'+String(Math.round(1000*near.pop())).padStart(5,'0'),
              {yaw,pitch,aimT}=f,mode=PP.g3.detail,submit=PP.WINDOWSILLS.show,passes=[];
            PP.WINDOWSILLS.show=function(m,o){
              const q=o.player||o.viewer,d=Math.hypot(q.u-a.u,q.v-a.v),batches=[];
              PP.g3.detail=function(M,k,...args){
                if(k.startsWith('chime-gallery')||k.startsWith('wind-shell'))batches.push(k);
                return mode.call(this,M,k,...args);
              };
              try{return submit.call(this,m,o);}
              finally{
                PP.g3.detail=mode;
                const expected=d>=19.376?[]:['chime-gallery','wind-shell'].map(k=>k+(d>11.693?'-street':''));
                passes.push({d,batches,match:batches.length===expected.length&&expected.every(k=>batches.includes(k))});
              }
            };
            try{await snap(key,...sight(a.u,a.v,a.z+5.631),true);}
            finally{PP.WINDOWSILLS.show=submit;Object.assign(f,{yaw,pitch,aimT,camZ:null,eyeH:null,_cam:null,_camT:null});}
            steps.push({key,range,passes});
            if(!passes.length||passes.some(p=>!p.match))failures.push(key+' 实际送绘范围错误');
            if(modes.includes('belllane')){
              // 站在去听风廊的实际路径上，只转头看工坊、挡墙和侧窗。另一侧从楼上回望。
              const aim={
                'bell-range-15330':['pier',9.49,-3.87,25.272],
                'bell-range-12413':['flowers',6.04,-7.546,24.98],
                'bell-range-11958':['stone',8.806,-5.21,21.637],
                'bell-range-11388':['corner',6.39,-7.183,22.031],
                'bell-range-07620':['back',8.761,-3.892,22.618],
              }[key];
              if(aim){
                try{await snap('lane-'+aim[0],...sight(...aim.slice(1)),true);}
                finally{Object.assign(f,{yaw,pitch,aimT,camZ:null,eyeH:null,_cam:null,_camT:null});}
              }
            }
          }
          if(range<4){
            toPin=Math.min(toPin,Math.hypot(x-a.u,y-a.v));
            for(const [X,Y,H]of tips)if(H<h+7.78)nearest=Math.min(nearest,Math.hypot(x-X,y-Y));
          }
        }
        const d=Math.hypot(f.q.u-x,f.q.v-y),ok=!f.mapGoal&&!f.auto&&!hits&&!swim&&!air&&nearest>.65&&(id==='bell-limit'?blocked:d<.54);
        if(near.length)failures.push('步行未到达听风廊内外各段');
        if(steps.length){
          const seen=new Set(steps.flatMap(s=>s.passes.map(p=>p.batches[0]||'far')));
          if(!['far','chime-gallery-street','chime-gallery'].every(k=>seen.has(k)))failures.push('听风廊远、中、近景记录不全');
        }
        legs.push({id,start,end:{...f.q},n,d,hits,swim,air,blocked,tips:tips.length,nearest,toPin,steps,ok});
        await snap(id,f.yaw,id==='bell-limit'?.227:f.pitch,true);
        if(!ok)failures.push(id+' 铃架通行');
      };
      const follow=modes.includes('bellfollow'),prefs=PP.G.save.settings;
      if(follow){
        prefs.followDist=5.25;
        for(const mode of ['high','third'])cycle(mode,prefs,true);
      }
      await test('bell-view',...a.stand,true);
      if(follow){
        const eyes=shots.filter(x=>x.key.startsWith('bell-range-'));
        if(!eyes.some(x=>x.third>1.75))failures.push('听风廊山巷全程无法退到跟随视角');
        cycle('return',prefs,true);
      }
      await test('bell-limit',a.u,a.v,false);
      {
        // 键盘直走顶住柜沿，再跳。测试主循环的前进、碰檐、落地、回转，不直接设速度或脚位。
        const key=(code,down)=>window.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{key:code==='Space'?' ':code.slice(3).toLowerCase(),code,cancelable:true,bubbles:true}));
        const start={...f.q};let peak=start.z,advance=0,hits=0,nearest=999;
        f.yaw=-Math.PI/2;
        for(let j=0;j<112;j++){
          if(!j)key('KeyW',true);
          if(j===28)key('Space',true);
          if(j===30)key('Space',false);
          if(j===78){key('KeyW',false);key('KeyS',true);}
          if(j===92)key('KeyS',false);
          D.tick(1/60);
          const {u:x,v:y,z:h}=f.q;
          if(D.bodyHits(x,y,h+.09,7.69))hits++;
          peak=Math.max(peak,h);advance=Math.max(advance,start.v-y);
          for(const [X,Y,H]of tips)if(H>h&&H<h+7.78)nearest=Math.min(nearest,Math.hypot(x-X,y-Y));
          if(j===22||j===43)await snap(j===22?'bell-push':'bell-jump',f.yaw,.283,true);
        }
        const ok=!hits&&!f.air&&peak>start.z+.42&&nearest>.65&&advance<1.06&&f.q.v>start.v+.17;
        legs.push({id:'bell-press',bulb:lit,level:light.lit,total:light.bulbs.length,start,end:{...f.q},n:112,peak,advance,hits,nearest,ok});
        if(!ok)failures.push('撞案起跳与折返');
      }
      // 廊前横路和回匠人家的原路都要畅通。原地折返不重新摆放玩家。
      await test('bell-left',u-1.329,v+.471,false);
      await test('bell-right',u+1.329,v+.471,false);
      await test('bell-cross',u-1.329,v+.471,false);
      await test('bell-return',...a.stand,true);
      if(modes.includes('bellboth')){
        const {u:su,v:sv}=legs.find(q=>q.id==='bell-view').start;
        await test('bell-wayback',su,sv,false);
        await test('bell-shoulder',8,-3,false);
        // 手动靠近最先发生指尖穿插的柱位，再沿着木栏走，最后从同一位置向街中返回。
        const key=(k,down)=>window.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{key:k.toLowerCase(),code:'Key'+k,cancelable:true,bubbles:true}));
        const start={...f.q};let furthest=start.u,hits=0,air=0,nearby=0,forward=0,returning=0,slip=0;
        if(rail)rail.route='bell-brush';
        f.yaw=-Math.PI*.5;f.pitch=-.153;f.bankAim=null;
        // 姿势记忆按真实帧间隔衰减。靠栏松脚时，单帧循环不能替代逐帧时钟。
        const realtime=modes.includes('bellclock');let held=performance.now();
        for(let i=0;i<212;i++){
          if(i===0)key('D',true);
          if(i===42)key('W',true);
          if(i===84){key('W',false);key('S',true);}
          if(i===165){key('S',false);key('D',false);key('A',true);}
          if(i===202)key('A',false);
          if(realtime){
            const left=1000/30-(performance.now()-held);
            if(left>0)await new Promise(ok=>setTimeout(ok,left));
            const now=performance.now(),dt=Math.min(.05,(now-held)/1000);
            f.last=held=now;D.tick(dt,now);
          }else D.tick(1/30);
          if(rail)checkRail(i);
          const {u:x,v:y,z:h}=f.q;
          if(D.bodyHits(x,y,h+.09,7.69))hits++;
          if(f.air)air++;
          if(x>start.u+.025)nearby++;
          furthest=Math.max(furthest,x);
          if(i===41)slip=Math.abs(y-start.v);
          if(i===83)forward=start.v-y;
          if(i===164)returning=y-start.v+forward;
          if(i===40||i===82||i===163)
            await snap(i===40?'bell-against':i===82?'bell-along':'bell-reverse',f.yaw,f.pitch,true);
        }
        const ok=!hits&&!air&&nearby>28&&f.q.u<furthest-.29&&slip<.027&&forward>.368&&returning>forward+.184;
        legs.push({id:'bell-brush',start,end:{...f.q},n:212,hits,air,nearby,furthest,forward,returning,slip,ok});
        if(!ok)failures.push('手动贴栏未能沿街离开');
        await test('bell-unwind',su,sv,false);
      }
      city.windcraft=saved;
    }
    if(modes.includes('station')){
      // 以真实出生点为回程目标。去程与返程沿正式点击寻路逐步记录脚位，不把定点取景算到实走里。
      const {u:x,v:y}=f.q,berth=PP.TIDEWAY.stop('metro')?.berth;
      if(!berth)throw Error('缺少港口车站');
      D.nav();
      for(const [id,u,v]of [['shore',berth.u,berth.v],['port',x,y]]){
        const start={...f.q},route=[];
        const sample=step=>{
          const {u:a,v:b,z}=f.q,hit=D.bodyHits(a,b,z+.09,7.69);
          route.push({step,u:a,v:b,z,d:Math.hypot(u-a,v-b),air:!!f.air,swim:!!f.swim,hit:!!hit});
        };
        sample(0);
        D.go(u,v,1);
        let n=0,hits=0,swim=0,air=0;
        const marks=id==='shore'?[7.5,3.87,1.16]:[8.58,6.94,4.85];
        for(;n<1080&&f.auto;){
          D.tick(1/30);sample(++n);
          const q=route.at(-1);
          hits+=q.hit;swim+=q.swim;air+=q.air;
          if(marks.length&&q.d<=marks[0]){
            marks.shift();
            await snap('stride-'+id+'-'+(3-marks.length));
          }
        }
        const d=route.at(-1).d,ok=d<.59&&!f.auto&&!hits&&!swim&&!air&&marks.length===0;
        legs.push({id,start,end:{...f.q},n,d,hits,swim,air,ok,route});
        if(!ok){failures.push(id+'-walk');break;}
      }
    }
    if(modes.includes('city'))await snap('spawn');
    if(modes.includes('walk')){
      D.nav();
      const targets=[M.sites[0],M.sites[1],M.sites[3],M.sites[2],M.sites[5],M.extras[1],M.sites[4],
        M.spots[1],M.extras[0],M.spots[0],M.spots[2],{id:'home',u:24,v:44.5,yaw:Math.PI/2}];
      for(const s of targets){
        let n=0,hits=0,swim=0,air=0;const touches=[];
        const [x,y]=M.footPlace(s,f),start={...f.q};
        D.walkAddress(s);
        for(;n<2000&&(f.mapGoal||f.auto);n++){
          D.tick(1/30);
          if(D.bodyHits(f.q.u,f.q.v,f.q.z+.09,7.69)){
            hits++;
            const {u,v,z}=f.q;
            touches.push({n,at:{...f.q},why:D.why(u,v,z),clear:[.1,.15,.25,.5].map(h=>!D.bodyHits(u,v,z+h,7.65)),air:f.air,swim:f.swim});
          }
          if(f.swim)swim++;
          if(f.air)air++;
        }
        const d=Math.hypot(x-f.q.u,y-f.q.v),end={...f.q};
        const good=d<.79&&!f.mapGoal&&!f.auto&&!f.swim&&!hits&&(!s.room||M.room(f.q.u,f.q.v)===s.room);
        let pk=await snap('walk-'+s.id,f.yaw,f.pitch,!!s.pk);
        if(s.pk&&s.pk!==pk&&good){
          for(let j=0;j<2&&pk!==s.pk;j++)pk=await snap('repeat'+j+'-'+s.id,f.yaw,f.pitch,true);
        }
        const row={id:s.id,start,end,d,n,hits,swim,air,touches,good,pk,expected:s.pk,ok:good&&(!s.pk||s.pk===pk)};
        if(!row.ok)failures.push(s.id);
        legs.push(row);
        console.log('PLAYTEST '+s.id+' '+n+' d='+d.toFixed(2)+' hits='+hits+' pk='+pk+' expected='+(s.pk||'-'));
      }
    }
    if(modes.includes('quays')){
      // 船头、回声台、听风廊、五处室外工场和当班住户。按地图到站后在原地走正式切镜和使用入口。
      const L=PP.TOWNLIFE,prefs=PP.G.save.settings;
      D.nav();
      if(!L.visible('metro').length)await snap('coast-start',f.yaw,f.pitch,true);
      const prior=legs.length;
      const targets=[...M.extras,PP.QUARTER.arch,...L.quays];
      for(const resident of L.visible('metro'))if(!resident.walking)targets.push(L.find(resident.pk));
      if(targets.length<=8){
        if(phase!=='night')failures.push('无可拜访的住户');
        else console.log('PLAYTEST 深夜，码头和工场保留，住户休息');
      }
      for(const s of targets){
        if(modes.some(q=>q.startsWith('only-'))&&!modes.includes('only-'+s.id))continue;
        const [x,y]=M.footPlace(s,f),start={...f.q};
        let n=0,hits=0,swim=0,air=0;
        D.walkAddress(s);
        while(n<3600&&(f.mapGoal||f.auto)){
          D.tick(1/30);n++;
          if(cruise){
            current='walk-'+s.id+'-'+n;stage='moving';
            const t=performance.now();
            f.last=t;ctx.clearRect(0,0,canvas.width,canvas.height);
            I.renderBack(ctx);I.renderFront(ctx);
            const code=gl.getError();
            if(f._herr||code||gl.isContextLost()||ctx.isContextLost?.())
              throw Error('行走绘制失败 '+JSON.stringify({code,...diagnostics(current)}));
            await new Promise(done=>setTimeout(done,Math.max(1,1000/30-(performance.now()-t))));
          }
          if(D.bodyHits(f.q.u,f.q.v,f.q.z+.096,7.68))hits++;
          if(f.swim)swim++;
          if(f.air)air++;
        }
        const d=Math.hypot(f.q.u-x,f.q.v-y),end={...f.q};
        const ok=!f.mapGoal&&!f.auto&&d<.73&&!hits&&!swim&&!f.air;
        const row={id:s.id,pk:s.pk,n,start,end,d,hits,swim,air,ok,angles:[]};
        legs.push(row);
        const label='coast-'+s.id;
        if(!ok){
          failures.push(label+' 步行');await snap(label+'-walk');continue;
        }
        prefs.followDist=5.25;
        for(const mode of ['first','high','third','return']){
          if(mode!=='first'){
            if(!f.bankAim?.desk){failures.push(label+' '+mode+' 没有对焦');break;}
            cycle(mode,prefs);
          }
          for(let j=0;j<42;j++){f._cam=null;f._camT=null;D.cam();}
          const pk=await snap(label+'-'+mode,f.yaw,f.pitch,true);
          const hot=D.hot(),aim=D.cam(),eye=aim.eye,third=aim.third;
          const clear=!D.bodyHits(...eye.slice(0,2),eye[2]-.093,.186);
          const offset=Math.hypot(end.u-f.q.u,end.v-f.q.v,end.z-f.q.z);
          const lens=['first','return'].includes(mode)?Math.hypot(...eye.map((x,i)=>x-f._hero.eyeWorld[i]))<.0001:third>1.75;
          const why=hot&&D.fpRange(hot);
          const aligned=pk===s.pk&&hot?.pk===s.pk&&!why&&clear&&offset<.0001&&lens;
          row.angles.push({mode,pk,eye,third,clear,offset,lens,why,aligned});
          if(!aligned)failures.push(label+' '+mode);
        }
        if(row.angles.at(-1)?.aligned){
          D.use();
          await new Promise(r=>setTimeout(r,42));
          row.opened=!!document.querySelector(s.pk===7420||s.pk===7421?'.harbor-life':'.vl-leaf');
          PP.hud.close();await new Promise(r=>setTimeout(r,12));
          if(!row.opened)failures.push(label+' 未打开');
        }
        if(modes.includes('well')&&s.id==='post-spring'){
          f.bankAim=null;
          const [u,v]=s.uv(.133,.022);
          const picked=await snap('well',...sight(u,v,s.z+1.822));
          row.well={picked,at:{...f.q}};
          if(picked!==s.pk)failures.push('低头未选中泉台 '+picked);
        }
        console.log('PLAYTEST '+label+' '+n+' '+failures.length);
      }
      if(legs.length===prior)failures.push('未匹配任何港口工场或居民');
      if(modes.includes('well')&&!shots.some(x=>x.key==='well'))failures.push('水台取景未执行');
    }
    if(modes.includes('aisles')){
      // 从地图站位开始，全程沿真实自动步行路线绕台与出门。仅转动玩家的视角。
      D.nav();
      for(const [i,s] of M.sites.entries()){
        if(modes.some(q=>q.startsWith('only-'))&&!modes.includes('only-'+s.id))continue;
        const walk=async (label,dest,indoor,exterior=false)=>{
          const [u,v]=M.footPlace(dest,f),start={...f.q};
          let n=0,hits=0,wrongRoom=0;
          const stop=label==='arrive'?14+i*3:label==='outside'?6+i:8+(i*3)%9;
          D.walkAddress(dest);
          while(n++<2400&&(f.mapGoal||f.auto)){
            D.tick(1/60);
            if(f.swim||f.air||D.bodyHits(f.q.u,f.q.v,f.q.z+.09,7.69))hits++;
            if(indoor&&M.room(f.q.u,f.q.v)!==s.room)wrongRoom++;
            if(modes.includes('stride')&&f.auto){
              const key='stride-'+s.id+'-'+label+'-'+String(n).padStart(3,'0');
              if(n===stop||n===stop+1||label==='arrive'&&n%31===4)await snap(key);
              if(n===stop+2){
                const {yaw,pitch}=f;
                await snap(key+'-side',yaw+(i%2?1:-1)*(label==='work'?-1.131:1.043),pitch-.111);
                Object.assign(f,{yaw,pitch,_cam:null,_camT:null});
              }
            }
          }
          const d=Math.hypot(f.q.u-u,f.q.v-v),id=s.id+'-'+label,room=M.room(f.q.u,f.q.v);
          const good=!hits&&!wrongRoom&&!f.auto&&!f.mapGoal&&d<.29&&(exterior?!room:room===s.room);
          const leg={id,start,end:{...f.q},d,n,hits,wrongRoom,good,ok:good};legs.push(leg);
          if(!good)failures.push(id+' 步行');
          return leg;
        };
        const look=(name,x,y,h)=>snap(name+'-'+s.id,...sight(...s.pt(x,y,h)));
        const leg=await walk('arrive',s,false);
        let pk,hot;
        for(let j=0;j<3;j++){
          pk=await snap('counter-'+s.id,f.yaw,f.pitch,true);hot=D.hot();
          if(pk===s.pk&&hot?.pk===s.pk&&!D.fpRange(hot))break;
        }
        if(modes.includes('swap')){
          // 刚站到柜前只切距离，不替换主角或挪动站位。中段、越肩、回到眼前各测实际拾取。
          const pose={...f.q},actor=f.p;
          leg.swaps=[];
          const prefs=PP.G.save.settings;
          prefs.followDist=5.25;
          for(const label of ['between','high','third','return']){
            if(label==='between')prefs.fpDist=2.045;
            else {
              if(label==='high')prefs.fpDist=0;
              cycle(label,prefs);
            }
            for(let j=0;j<32;j++){f._cam=null;f._camT=null;D.cam();}
            pk=await snap('swap-'+s.id+'-'+label,f.yaw,f.pitch,true);
            hot=D.hot();
            const {eye,third}=D.cam();
            const delta=Math.hypot(f.q.u-pose.u,f.q.v-pose.v,f.q.z-pose.z);
            const clear=!D.bodyHits(eye[0],eye[1],eye[2]-.093,.186);
            const depth=s.local(...eye)[1]-s.d;
            const aligned=!['third','high'].includes(label)||third>1.75&&depth<.723;
            const gap=label==='return'?Math.hypot(...eye.map((x,i)=>x-f._hero.eyeWorld[i])):0;
            const ok=f.p===actor&&delta<.0001&&gap<.0001&&clear&&hot?.pk===s.pk&&pk===s.pk&&!D.fpRange(hot)&&aligned;
            leg.swaps.push({label,eye,third,depth,delta,clear,pk,gap,ok});
            if(!ok)failures.push(s.id+' 切换视角 '+label);
          }
        }
        const aligned=hot?.pk===s.pk&&pk===s.pk&&!D.fpRange(hot);
        if(aligned)I.click(hot);
        const opened=!!document.querySelector('.metro-book');
        if(opened)PP.hud.close();
        Object.assign(f,{freeMouse:false,mx:null,my:null});
        Object.assign(leg,{pk,expected:s.pk,opened,ok:leg.good&&opened&&aligned});
        if(!leg.ok)failures.push(s.id+' 柜台');
        if(modes.includes('counter-only'))continue;
        if(!modes.includes('short')){
          await look('apron',-.351,-.169,2.224);
          await look('loft',.147,-1.631,i===5?16.093:i===2?17.183:12.201);
          await look('shelf',i===5?s.w-.706:-s.w+.706,-.644,4.451);
          for(const side of [-1,1])await look(side>0?'east':'west',(s.w+1.066)*.5*side,s.d-1.197,i===5?4.163:3.741);
        }
        const point=(x,y)=>{const [u,v]=s.pt(x,y);return {u,v};};
        await walk('work',point([2.947,3.068,3.036,2.873,2.731,-3.601][i],-1.871),true);
        await look('inside',i===5?2.064:-2.171,-2.482,5.826);
        if(!modes.includes('short')){
          const near=[[2.691,-s.d+.212,6.144],[2.344,-s.d+.82,5.978],[3.037,-s.d+.682,3.737],
            [3.922,-.523,3.861],[2.391,-s.d+.374,6.604],[-2.096,-s.d+.512,6.746]][i];
          await look('craft',...near);
        }
        await look('return',0,s.d,6.866);
        await walk('leave',s,true);
        const [u,v]=s.outside;
        await walk('outside',{u,v},false,true);
        await look('approach',0,-.271,6.12);
        console.log('PLAYTEST '+s.id+' pk='+leg.pk+' book='+opened+' failures='+failures.length);
      }
    }
    if(modes.includes('housewares')){
      // 走实际登记点再转头，检查灶门、彩窗、钟罩和近景件同处。屋脊单独由 roof 拍摄。
      D.nav();
      const homes=PP.QUARTER.homes.filter(s=>!modes.some(t=>t.startsWith('only-'))||modes.includes('only-'+s.id));
      if(!homes.length)throw Error('未指定可参观的港镇住宅');
      for(const s of homes){
        const start={...f.q},[x,y]=M.footPlace(s,f);
        let n=0,hits=0,swim=0,air=0;
        D.walkAddress(s);
        while(n++<3600&&(f.mapGoal||f.auto)){
          D.tick(1/30);
          if(D.bodyHits(f.q.u,f.q.v,f.q.z+.096,7.68))hits++;
          if(f.swim)swim++;
          if(f.air)air++;
        }
        const end={...f.q},d=Math.hypot(x-end.u,y-end.v);
        let pk=await snap('home-'+s.id,f.yaw,f.pitch,true);
        if(s.pk!==pk)pk=await snap('again-'+s.id,f.yaw,f.pitch,true);
        const ok=d<.724&&!f.mapGoal&&!f.auto&&!hits&&!swim&&!air&&pk===s.pk;
        legs.push({id:s.id,pk,expected:s.pk,n,d,start,end,hits,swim,air,ok});
        if(!ok){failures.push(s.id+' 住户站位');continue;}
        if(modes.includes('linger')){
          for(let i=0;i<2;i++)D.tick(1/30);
          const held=await snap('linger-'+s.id,f.yaw,f.pitch,true);
          const measured=legs.at(-1);
          measured.held=held;measured.still=Math.hypot(f.q.u-end.u,f.q.v-end.v);
          if(held!==s.pk||measured.still>.019)failures.push(s.id+' 住户留步后准星漂移');
        }
        // 已到达后松开引导视线，按常规眼点转头看窗与用具。
        f.bankAim=null;
        // lamp 使用旧记录中的同一抬头方向。部分住屋左右翻转，灯轴要取真实室内坐标。
        const turns=[['hearth',s.interior(s.w-1.14,-s.d+.917,5.27)],
          ['lamp',s.pt(s.lamp[0],s.lamp[1],s.lamp[2]-.617)],['exit',s.pt(0,s.d,6.826)]];
        if(modes.includes('nook')){
          const [a,b,h]=s.dresser,bed=s.beds[0];
          turns.push(['shelf',s.sideboard((a+b)/2,.31,h+2.531)],
            ['beam',s.room.bulb],['bed',bed.f(-.867,.111,bed.z+.429)]);
          if(modes.includes('pillow'))turns.push(['pillow',bed.f(1.047,-.12,bed.z+1.118)]);
        }
        for(const [edge,p]of turns){
          if(modes.includes('short')&&edge!=='hearth')continue;
          if(!Number.isFinite(p[0]+p[1]+p[2]))throw Error(s.id+' 取景无效 '+edge);
          await snap(edge+'-'+s.id,...sight(...p));
        }
        console.log('PLAYTEST 住户 '+s.id+' '+n+' '+pk+' '+hits);
      }
    }
    if(modes.includes('lights')){
      const map=document.createElement('canvas');
      map.width=PP.G.W;map.height=PP.G.H;
      const g=map.getContext('2d');
      D.nav();
      for(const [i,[u,v]] of M.lamps.entries()){
        const pk=PP.DEST.PK.lamp+i;
        D.mapToggle();D.mapRender(g,map.width,map.height);
        const state=D.mapState(),A=PP.ATLAS;
        const pin=(r,p)=>p&&[p.t,p.u,p.v,Math.hypot(r.X(u)-r.X(p.u),r.Y(v)-r.Y(p.v))];
        function marker(){
          const r=state.r,x=r.X(u),y=r.Y(v);
          return {x,y,sc:r.sc,section:r.section,label:pin(r,A.labelAt(r,x,y)),nearest:pin(r,A.nearest(r,state.stops,x,y))};
        }
        const before=marker();
        // 小比例尺的商街、街坊与工坊页不显示灯位。先从实绘按钮切到漫游，避免误点商铺牌。
        const choose=key=>{
          const box=state.controls?.find(k=>k[4]===key);
          if(!box)return false;
          D.mapClick(box[0]+box[2]*.5,box[1]+box[3]*.5);
          D.mapRender(g,map.width,map.height);return true;
        };
        if(before.section&&before.section!=='walk'){
          if(!choose('shelf:walk')){
            if(!choose('list')||!choose('shelf:walk'))failures.push('未能打开漫游页-'+i);
          }
        }
        const find=()=>state.links.find(l=>l.p.lamp===i&&l.p.u===u&&l.p.v===v);
        if(state.overlay)for(let page=0;page<(state.pages||1)&&!find();page++)if(!choose('next'))break;
        const chosen=marker(),link=find();
        if(chosen.section&&chosen.section!=='walk'||!link&&(chosen.label||chosen.nearest)?.[0]!==M.lampNames[i])failures.push('灯位被遮-'+i);
        if(link)D.mapClick(link.x+link.w*.5,link.y+link.h*.5);
        else D.mapClick(chosen.x,chosen.y);
        let hits=0,n=0;
        for(;n<1200&&(f.mapGoal||f.auto);n++){
          D.tick(1/30);
          if(D.bodyHits(f.q.u,f.q.v,f.q.z+.09,7.69))hits++;
        }
        const d=Math.hypot(u-f.q.u,v-f.q.v),[yaw,pitch]=sight(u,v,M.floor(u,v)+3.711);
        const target=D.hotFromId(pk),mask=()=>PP.econ.E().trailLights?.metro||0;
        const number=mask();
        let gpu=false,hot;
        for(let j=0;j<3&&!gpu;j++){
          await snap('lamp-'+i+'-'+j,yaw,pitch,true);
          hot=D.hot();gpu=!!(hot?.k==='trail'&&hot.lamp&&hot.i===i&&hot.id==='metro');
        }
        if(gpu)I.click(hot);
        const toggled=mask()===(number^(1<<i));
        if(toggled){
          if(i===0)await snap('lamp0-off',yaw,pitch,true);
          I.click(D.hotFromId(pk));
        }
        const ok=!D.mapState()&&!hits&&!f.swim&&!f.auto&&!f.mapGoal&&target?.lamp&&gpu&&toggled&&mask()===number;
        lights.push({i,n,hits,at:{...f.q},d,gpu,toggled,ok,before,chosen,card:!!link});
        if(!ok)failures.push('lamp-'+i);
      }
    }
    const fixed=async (key,u,v,yaw,pitch,z=null)=>{
      const bottom=D.surf(u,v,M.walkZ(u,v)+1),ground=z??bottom.z;
      if(!Number.isFinite(ground))throw Error(key+' 无落脚点');
      Object.assign(f.q,{u,v,z:ground,lv:1});
      const wet=z!=null&&z<0;
      Object.assign(f,{swim:wet,under:wet,air:false,vz:0,auto:null,mapGoal:null,crouch:false,glide:false});
      const clipped=D.bodyHits(u,v,ground+.1,wet?1.2:7.69);
      await snap(key,yaw,pitch);
      if(clipped){
        if(save)shots.at(-1).clipped=true;
        failures.push('camera-'+key);
      }
    };
    if(modes.includes('tradecliff')){
      // 崖外无落脚点，正常出界保护会送回安全位置。只在独立的外立面诊断中，
      // 人站在自家门外，借同一帧的渲染镜头看向岛壁。切勿算作实走或飞行验收。
      const G=PP.g3,draw=G.draw,prefs=PP.G.save.settings,map=prefs.fpMap;
      try{
        prefs.fpMap=false;
        for(const s of PP.QUARTER.homes.filter(t=>['courtyard','potter','stone'].includes(t.id))){
          if(modes.some(t=>t.startsWith('only-'))&&!modes.includes('only-'+s.id))continue;
          const [x0,y0]=s.outside;
          Object.assign(f.q,{u:x0,v:y0,z:s.z,lv:1});
          Object.assign(f,{under:false,swim:false,air:false,glide:false,crouch:false,bankAim:null,vz:0,auto:null,mapGoal:null});
          for(const [tag,x,d,h,t]of [['ledge',.357,8.534,2.263,1.96],['racktop',2.836,9.953,10.45,3.836],['sidewall',5.774,6.871,4.65,1.416]]){
            const [u,v,z]=s.pt(x,-s.d-d,h),key='air-'+tag+'-'+s.id;
            const [a,b,c]=s.pt(tag==='sidewall'?s.w*.546:0,-s.d-.179,t);
            const eye=[u,v,z],yaw=Math.atan2(b-v,a-u),pitch=Math.atan2(c-z,Math.hypot(a-u,b-v)*2.83/1.155);
            let actual;
            G.draw=function(parts,options,...args){
              if(options?.fp&&!options.pickAt){
                actual={...options.fp,eye,yaw,pitch};
                return draw.call(this,parts,{...options,fp:actual},...args);
              }
              return draw.call(this,parts,options,...args);
            };
            await snap(key,s.yaw,0);
            G.draw=draw;
            if(save&&!actual)throw Error(key+' 没有提交外立面机位');
            if(save)Object.assign(shots.at(-1),{eye,heading:yaw,tilt:pitch,yaw,pitch,diagnostic:true,eyeHeight:null,pk:null,k:''});
          }
        }
      }finally{G.draw=draw;prefs.fpMap=map;}
    }
    if(modes.includes('trade')){
      for(const s of PP.QUARTER.homes){
        if(modes.some(t=>t.startsWith('only-'))&&!modes.includes('only-'+s.id))continue;
        const tags=modes.includes('tradeclose')?['rack','stem']:['rack'];
        for(const tag of tags){
          const close=tag==='stem',b=close&&s.id==='cistern',x=b?1.33:0,target=s.pt(x,-s.d-.39,b?1.015:close?(s.rear?5.231:6.913):5.821);
          const candidates=[];
          for(const off of [0,-.921,1.072,-2.349,2.416,-3.512,3.615])for(const d of [1.49,1.965,2.486,3.01,3.685,4.326,5.791,6.249]){
            const [u,v]=s.uv(x+off,-s.d-d),z=D.surf(u,v,M.walkZ(u,v)+1).z;
            if(!Number.isFinite(z)||z<.81||D.bodyHits(u,v,z+.081,7.87))continue;
            if(PP.DEST.trees('metro').some(([a,b])=>Math.hypot(a-u,b-v)<1.55))continue;
            if(PP.COVE.homes.some(t=>t.id!==s.id&&PP.COVE.lotGap(t,u,v)<.61))continue;
            const score=Math.abs(d-(close?1.965:4.326))+Math.abs(off-(close?.91:0))*.51+Math.abs(s.z-z)*.46;
            candidates.push({u,v,z,score});
          }
          const label=tag+'-'+s.id;
          if(!candidates.length){failures.push(label+' 无净空实站点');continue;}
          const {u,v,z}=candidates.sort((a,b)=>a.score-b.score)[0];
          Object.assign(f.q,{u,v,z,lv:1});
          Object.assign(f,{swim:false,under:false,air:false,vz:0,auto:null,mapGoal:null,crouch:false,glide:false,bankAim:null});
          await fixed(label,u,v,...sight(...target));
          if(Math.hypot(f.q.u-u,f.q.v-v)>.16||Math.abs(f.q.z-z)>.36)failures.push(label+' 实站点已偏移');
        }
      }
    }
    if(modes.includes('edge')){
      await fixed('on-path',24.037,46.776,-1.571,-.235);
      await fixed('cliff-west',18.364,48.756,.27,-.339);
      await fixed('cliff-east',27.268,46.294,1.18,-.364);
      await fixed('cliff-rim',31.783,47.292,2.626,-.289);
      await fixed('home-gate',22.437,43.497,1.361,-.147);
      await fixed('edge-air',24.561,46.563,1.614,-.857,34);
    }
    if(modes.includes('tide')){
      await fixed('knoll',23.14,38.374,-1.294,.017);
      await fixed('harbour',27.37,31.63,-.991,.182);
      await fixed('promenade',41.15,21.62,-1.119,.16);
      await fixed('oars',35.68,16.34,-.698,.23);
      await fixed('foam',42.054,12.073,-.596,.137,-5.267);
      await fixed('ripples',47.608,12.42,-1.523,.181,-5.215);
      await fixed('waterline',49.11,15.714,-1.453,.216,-2.123);
      await fixed('lane',47.628,5.981,-.27,.064);
      await fixed('point',54.824,5.469,2.672,.013);
      await fixed('wharf',36.246,22.513,-.448,.139);
      for(const p of PP.QUARTER.homes){
        const candidates=[];
        for(let dist=6.56;dist>=0;dist-=.674){
          const [u,v]=p.uv(.331,p.d+dist+1.144),z=D.surf(u,v,M.walkZ(u,v)+1).z;
          if(!Number.isFinite(z)||z<.8||D.bodyHits(u,v,z+.069,7.781))continue;
          if(PP.DEST.trees('metro').some(([x,y])=>Math.hypot(x-u,y-v)<1.497))continue;
          const r=Math.hypot(p.cx-u,p.cy-v),h=(p.z-z)+6.187;
          candidates.push([u,v,Math.atan2(p.cy-v,p.cx-u),Math.atan2(h,r*2.448)]);
        }
        if(!candidates.length)throw Error('没有可用的入户机位 '+p.id);
        await fixed('porch-'+p.id,...candidates[0]);
      }
    }
    if(modes.includes('city')){
      await fixed('entry',23.41,39.06,-1.536,.04);
      await fixed('street',19.98,40.93,-2.449,.196);
      await fixed('square',21.11,32.51,-1.524,.055);
      await fixed('shell',11.62,22.13,-.344,-.168);
      await fixed('clock',18.08,7.79,-1.793,.663);
      await fixed('quay',35.95,15.93,-.238,-.149);
      await fixed('alley',12.35,27.88,-2.943,.098);
      await fixed('orchard',15.76,32.814,2.553,.317);
      await fixed('return',25.1,15.55,1.936,.112);
      await fixed('seaside',36.09,30.07,-1.21,-.091);
      await fixed('gardens',9.987,15.382,-2.422,.194);
      await fixed('pier-far',27.18,31.992,-1.362,.237);
      await fixed('bay-head',18.168,15.747,1.991,-.027);
      await fixed('mill',11.49,25.732,3.092,.09);
      await fixed('light-house',25.422,15.504,-.738,.422);
      await fixed('tongue',22.65,35.545,-.018,.022);
      await fixed('pine',17.43,38.442,-1.312,.093);
    }
    if(modes.includes('roof')){
      await fixed('roofs-entry',23.894,44.686,-1.555,-.309,26);
      await fixed('roofs-alley',-3.916,34.339,-.784,-.491,45.321);
      await fixed('roofs-bay',41.534,33.163,-2.578,-.463,39.784);
      await fixed('roof-guild',18.859,18.448,-1.813,.111,21.31);
      await fixed('roofs-high',27.004,50.117,-1.888,-.657,58.321);
      await fixed('bay-high',21.276,24.713,1.745,-.401,27.958);
      await fixed('mill-high',22.649,38.531,3.103,.115,18.661);
      await fixed('mill-close',17.26,39.013,3.083,.518);
      for(const s of M.sites){
        const [u,v]=s.pt(({garden:2.147,works:-1.331,civic:1.893})[s.id]||0,-s.d-4.676);
        const z=Math.max(s.z+10.133,M.walkZ(u,v)+(s.id==='works'||s.id==='civic'?22.73:11.7));
        await fixed('rear-'+s.id,u,v,s.yaw+Math.PI,Math.atan2((s.z+9.56-z)*.408,s.d+4.676),z);
      }
      await fixed('roof-door',22.88,37.76,-1.281,.269);
    }
    if(modes.includes('projects')){
      // 在本次临时浏览器档里走公所真实的验票与贡献扣减。确认实体完工后渲染不再动账。
      const account=PP.METRO.view('civic').m;
      if(!account)throw Error('共建缺少公所账簿');
      account.merit=27;
      for(const stage of [0,1,2]){
        for(const [key,site] of [['water','garden'],['solar','works'],['ferry','pier']]){
          if(stage){
            const result=PP.METRO.sponsor(PP.METRO.view('civic'),key);
            if(!result.ok||account.projects[key]!==stage)throw Error('共建失败 '+key+' '+JSON.stringify(result));
          }
          const before=JSON.stringify(account);
          const s=M.sites.find(p=>p.id===site),p=s.pt(-.441,s.d+4.976);
          const pose=[p[0],p[1],s.yaw-.062,site==='pier'?.26:-.186];
          await fixed('build-'+site+'-'+stage,...pose);
          if(M.room(pose[0],pose[1]))throw Error('共建机位被相邻店铺遮挡 '+site);
          if(JSON.stringify(account)!==before)throw Error(key+' 的绘制改写了账簿');
        }
      }
      if(account.merit!==0)throw Error('共建贡献扣减错误 '+account.merit);
    }
    if(modes.includes('front'))for(const s of M.sites){
      const p=s.pt(0,s.d+(s.id==='garden'?4.62:5.87));
      await fixed('front-'+s.id,p[0],p[1],s.yaw,.235);
      await fixed('door-'+s.id,...s.door,s.yaw,-.073);
    }
    if(modes.includes('crew'))for(const s of M.sites){
      const p=s.pt(-.65,1.12),q=s.pt(0,2.56);
      await fixed('crew-'+s.id,q[0],q[1],s.yaw,-.18);
      await fixed('stock-'+s.id,p[0],p[1],s.yaw-.934,-.263);
    }
    if(modes.includes('people')){
      // 逐小时在实体体素上复核，避免稀疏的测绘点遗漏灯柱、墙角或固定缆桩。
      const seen=new Set();
      for(let hour=0;hour<=23;hour++){
        for(let i=0;i<1620;i++){
          const list=M.people(i*.15,hour,null);
          for(const p of list){
            // 与玩家一样先在实际行走网格上找站立面。若底面离理论脚下超过一步也算错，
            // 防止在斜坡的高侧把鞋底处真正的石板统计成穿墙，或越过低墙站在上面。
            const g=D.surf(p.u,p.v,p.z+1);
            const hits=!Number.isFinite(g.z)||g.z>p.z+1.001||g.z<p.z-.26||
              D.bodyHits(p.u,p.v,g.z+.014,7.56)||D.blocked(p.u,p.v,p.z+.123,7.742);
            let sample=people.find(q=>q.pk===p.pk);
            if(!sample){sample={pk:p.pk,nm:p.nm,seconds:0,hits:0};people.push(sample);}
            sample.seconds+=.15;
            if(hits){sample.hits++;sample.first||={u:p.u,v:p.v,z:p.z,ground:g.z,hour,i};}
            seen.add(p.pk);
          }
        }
      }
      for(const p of people)if(p.hits)failures.push('crowd-'+p.pk);
      for(const p of M.people(performance.now()/1000)){
        const dest=M.people(performance.now()/1000,undefined,null).find(q=>q.pk===p.pk);
        if(!dest)continue;
        const offsets=[0,.38,-.38,1.19,-1.19,Math.PI,2.07,-2.07];
        for(const offset of offsets){
          const a=dest.yaw+offset,x=dest.u+Math.cos(a)*2.86,y=dest.v+Math.sin(a)*2.86;
          if(M.room(x,y)||M.walkZ(x,y)<1||D.bodyHits(x,y,M.walkZ(x,y)+.15,7.68))continue;
          await fixed('person-'+p.pk,x,y,a-Math.PI,-.237);
          break;
        }
      }
      if(seen.size!==10)failures.push('crowd-missing');
    }
    if(modes.includes('swim')){
      const route=[[35.95,15.93,0],[40.82,13.56,3.83],[44.86,15.44,5.153],[45.4,22,4.778],
        [44.43,29.62,5.094],[43.27,33.84,3.714],[37.43,33.44,0],[33.41,29.72,0]];
      if(modes.includes('tide'))route.splice(2,0,[43.717,12.761,4.62],[47.608,12.42,5.215],[52.317,11.763,4.277],[50.882,14.013,4.784]);
      if(PP.COVE.lotGap(PP.COVE.lots[0],...route.at(-2))<.41)throw Error('上岸目标压在市场台基上');
      if(PP.COVE.roadDistance(...route.at(-1))>.21)throw Error('上岸未接到栈桥公路');
      const [u,v]=route[0];
      Object.assign(f.q,{u,v,z:D.surf(u,v,M.walkZ(u,v)+.25).z,lv:1});
      Object.assign(f,{swim:false,under:false,air:false,vz:0,auto:null,mapGoal:null,crouch:false,glide:false});
      f.keys.clear();D.tick(1/60);
      let submerged=0,landed=0;
      for(let j=1;j<route.length;j++){
        const [x,y,depth]=route[j],dry=j>=route.length-2,last=j===route.length-1;
        let n=0,hits=0,wetSteps=0,groundSteps=0;
        for(;n<300;n++){
          const dx=x-f.q.u,dy=y-f.q.v,d=Math.hypot(dx,dy),dz=-depth-f.q.z;
          if(d<.118&&(dry?!f.swim&&!f.air:f.swim&&Math.abs(dz)<.221))break;
          f.keys.clear();
          if(d>=.118){f.yaw=Math.atan2(dy,dx);f.keys.add('f');}
          if(f.swim)f.keys.add(dry||f.vz<Math.min(9,Math.max(-9,dz*8))?'up':'sink');
          D.tick(1/60);
          if(f.swim){
            wetSteps++;if(f.under)submerged++;
            if(D.bodyHits(f.q.u,f.q.v,f.q.z))hits++;
          }else{
            if(submerged&&!f.air){landed++;groundSteps++;}
            if(D.bodyHits(f.q.u,f.q.v,f.q.z+.09,7.69))hits++;
          }
        }
        f.keys.clear();
        const next=route[last?0:j+1];
        await snap('swim-'+j,Math.atan2(next[1]-y,next[0]-x),last?-.285:-.142);
        swim.push({j,n,hits,submerged,landed,wetSteps,groundSteps,at:{...f.q},swim:f.swim,under:f.under,air:f.air});
        if(n===300||hits||I.dest()!=='metro'||dry&&(!submerged||!landed||!groundSteps||f.swim||f.air||last&&wetSteps)){
          failures.push('swim-'+j);break;
        }
      }
    }
    if(modes.includes('bakery')){
      // 入口街巷、柜前向里看和窗边的近处实拍，三种距离同一组实体，保留可被橱窗遮住的视角。
      const s=M.sites.find(p=>p.id==='bakery'),c=(s.w+1.066)*.5,d=s.d;
      for(const [key,U,V,x,y,z] of [
        ['street-cake',-c+.17,d+2.018,-c,d-1.203,3.45],
        ['street-board',c-.484,d+2.818,c,d-1.221,3.82],
        ['cake',-.54,d-2.38,-c+.236,d-1.359,3.918],
        ['board',.601,d-2.54,c,d-1.143,3.836],
        ['flour',-.346,d-2.528,-s.w+.706,1.306,4.421],
        ['oven',.46,1.407,2.344,-d+.591,6.218]
      ]){
        let [u,v]=s.pt(U,V);
        const [X,Y,Z]=s.pt(x,y,z);
        let bottom=D.surf(u,v,M.walkZ(u,v)+1);
        const rejected=[];
        if(key.startsWith('street-')){
          // 檐下的店招、麦束和花架也有实体。从正面人行道寻找能落脚的位置，保留被排除的点。
          search:for(const t of [0,-.421,.347,-.846,1.119,1.476])for(const h of [0,-.365,.365,-.757,.757,-1.148,1.148]){
            [u,v]=s.pt(U+h,V+t);
            bottom=D.surf(u,v,M.walkZ(u,v)+1);
            if(Number.isFinite(bottom.z)&&!D.bodyHits(u,v,bottom.z+.1,7.69))break search;
            rejected.push([u,v,bottom.z]);
          }
        }
        await fixed('bake-'+key,u,v,Math.atan2(Y-v,X-u),Math.atan2(Z-bottom.z-5.568,Math.hypot(Y-v,X-u)*2.45));
        if(save)shots.at(-1).rejected=rejected;
      }
    }
    if(modes.includes('spans')){
      const meshFeet=new WeakMap();
      const shoeContact=(b,q)=>{
        f._cam=f._camT=null;
        const eye=D.cam().eye,actor=f._hero,body=actor.frame;
        const {t,P}=PP.FOLK_BODY.clothPose(body);
        if(!meshFeet.has(t)){
          const sl=t.slots;
          meshFeet.set(t,['bootL','bootR'].map(tag=>{
            const id=sl.indexOf(tag),a=[];
            for(let k=0;k<t.muscle.length;k++)if(t.muscle[k]===id)a.push(3*k);
            if(a.length<12)throw Error(tag+' 无实际鞋靴顶点');
            return a;
          }));
        }
        const rows=meshFeet.get(t),N=b.stone?32:12;
        const feet=rows.map(vertices=>{
          let low=100;
          for(const k of vertices){
            const [x,y,z]=PP.EQUIPMENT.world(body,[P[k],P[k+1],P[k+2]]),[d,Y]=b.local(x,y);
            if(Math.abs(Y)>b.width-.137||d<.008||d>b.len-.008)continue;
            // 与木板和石板的实际三角剖面一致。横向榫缝比鞋跟窄，按两侧承重面插值。
            const i=Math.floor(d*N/b.len),w=b.stone?0:.008;
            const a=b.len*i/N+w,v=b.len*(i+1)/N-w;
            const h=b.z(a/b.len)+(b.z(v/b.len)-b.z(a/b.len))*Math.max(0,Math.min(1,(d-a)/(v-a)));
            low=Math.min(low,z-h-(b.stone?0:.013));
          }
          return low;
        });
        const at=Math.min(...feet);
        const eyeGap=Math.hypot(...actor.eyeWorld.map((v,i)=>v-eye[i]));
        // 自动指路也允许小跑。按已经发生的动作逐足分出着地和腾空，测量时不可把真实抬脚当悬浮，
        // 也不可拿另一只正常落地的脚为同相位接触失败开脱。
        const travel=body.move.travel,theta=body.rig.theta;
        const lift=feet.map((v,i)=>{
          if(!travel)return 0;
          const phase=theta/(Math.PI*2)+i*.5,p=phase-Math.floor(phase),d=travel.duty;
          if(p<d)return 0;
          const start=(p-d)/(1-d),a=Math.abs(travel.dy);
          return Math.sin(Math.PI*start)**2*body.swing*body.rig.style.scale*((.376+.295*travel.run)*(1-a)+(.272+.083*travel.run)*a);
        });
        // 接桥时有一只脚已落向坡岸，所有顶点都在桥面外。分开计，不拿无效高度当作静止脚或放过双脚脱离桥跨。
        const error=feet.map((v,i)=>v===100?null:v-lift[i]);
        return {at,feet,eyeGap,shift:body.origin[2]-q.z,lift,error};
      };
      // 双向沿真实桥面走。视点只在桥头按固定地点取一次，桥上、另一端和返程都来自逐步运动。
      D.nav();
      for(const [i,b] of PP.COVE.bridges.entries()){
        const bearing=Math.atan2(b.uy,b.ux);
        for(let side=0;side<2;side++){
          const way=side?-1:1,theta=bearing+side*Math.PI,key='span-'+i+'-'+side;
          const [u,v]=b.pt(side?.294:b.len-.294,0);
          if(!side){
            const [a,c]=b.pt(.294,0);
            await fixed(key+'-front',a,c,theta,-.408);
          }else await snap(key+'-front',theta,-.376);
          let n=0,hit=0,skip=0,off=0,clip=0,wet=0,shot=false;
          const trace=[];
          D.go(u,v,1);
          while(f.auto&&n<661){
            n++;D.tick(1/45);
            const q=f.q,[d,lateral]=b.local(q.u,q.v);
            if(D.bodyHits(q.u,q.v,q.z+.092,7.699))hit++;
            if(f.air||f.swim)wet++;
            if(Math.abs(lateral)>b.width-.395)off++;
            const top=b.z(d/b.len),gap=q.z-top;
            const contact=shoeContact(b,q);
            if(gap<-.19||gap>.48)skip++;
            trace.push({u:q.u,v:q.v,z:q.z,d,lateral,gap,...contact});
            if(!shot&&(d-b.len*.437)*way>.044){
              shot=true;
              const yaw=f.yaw,pitch=f.pitch;
              await snap(key+'-rail',theta+way*.948,-.863);
              const eye=D.cam().eye;
              if(!eye.every(Number.isFinite)||D.bodyHits(eye[0],eye[1],eye[2]-.082,.164))clip++;
              Object.assign(f,{yaw,pitch,_cam:null,_camT:null});
            }
          }
          const miss=Math.hypot(f.q.u-u,f.q.v-v);
          await snap(key+'-end',theta,-.611);
          const shift=Math.max(...trace.map(q=>Math.abs(q.shift)));
          // q.z 为体素防穿的上界。保留旧的跳阶统计，另测可见角色实际鞋底和镜头。
          const valid=trace.filter(q=>q.error.every(v=>v!=null));
          const apron=trace.length-valid.length;
          const voids=trace.filter(q=>q.error.every(v=>v==null)||Math.min(q.d,b.len-q.d)>.721&&q.error.includes(null)).length;
          const air=trace.filter(q=>q.error.some((v,i)=>v!=null&&(q.feet[i]<-.079||q.lift[i]===0&&v>.092))).length;
          const swing=Math.max(...trace.flatMap(q=>q.error.map((v,i)=>v!=null&&q.lift[i]>0?v:0)));
          const support=trace.filter(q=>Math.abs(q.gap+q.shift)>.071).length;
          const eyeGap=Math.max(...trace.map(q=>q.eyeGap));
          const ok=!!n&&!f.auto&&miss<.366&&!hit&&!off&&!wet&&!clip&&!air&&!support&&!voids&&valid.length>n*.87&&eyeGap<.0001&&shift<.75&&shot;
          legs.push({name:key,n,hit,miss,clip,wet,off,skip,air,swing,apron,voids,support,eyeGap,shift,shot,ok,trace});
          if(!ok)failures.push(key);
        }
      }
    }
    if(modes.includes('sweeper')){
      // 冻结港镇的班次时刻，保留真实寻路、临客让行、身体、相机与可达落脚。
      D.nav();
      const dyn=M.dyn;
      let t;
      M.dyn=(m,o)=>dyn(m,{...o,t});
      try{
        for(const [name,time,offset,distance,aimHeight] of [
          ['carry',.86,.53,2.87,3.728],['lift',2.041,.633,2.259,4.41],
          ['grip',2.603,.77,2.242,3.782],['cuffs',5.707,-.674,2.275,4.032],
          ['bristles',5.909,1.186,3.389,2.371],['shoulder',7.982,1.551,3.271,3.814],
          ['mill',11.55,1.1,3.445,3.482],['backswing',12.32,-.729,2.97,2.623]
        ]){
          t=time;
          const p=M.people(time,10,null).find(p=>p.pk===7419);
          if(!p)throw Error('拍巡岸人需选择白天 D.day');
          let taken=false;
          for(const turn of [0,.146,-.274,.315,-.413,.572,-.627,1.23,-1.381,2.09,-2.017]){
            const a=p.yaw+offset+turn,u=p.u+distance*Math.cos(a),v=p.v+distance*Math.sin(a);
            const z=D.surf(u,v,M.walkZ(u,v)+.92).z;
            if(!PP.DEST.inside(u,v,.508,'metro')||!Number.isFinite(z)||Math.abs(z-p.z)>2.52||
                M.room(u,v)||D.bodyHits(u,v,z+.074,7.759))continue;
            Object.assign(f.q,{u,v,z,lv:1});
            Object.assign(f,{swim:false,under:false,air:false,vz:0,auto:null,mapGoal:null,crouch:false,glide:false});
            const x=p.u+.232*Math.cos(p.yaw),y=p.v+.232*Math.sin(p.yaw);
            await snap('broom-'+name,...sight(x,y,p.z+aimHeight),true);
            const eye=[...D.cam().eye],seen=M.traffic().find(p=>p.pk===7419);
            shots.at(-1).cleaner={t,p,seen,eye};
            if(!seen||shots.at(-1).pk!==7419||Math.hypot(seen.u-p.u,seen.v-p.v)>.233)failures.push('miss-'+name);
            if(eye.some(n=>!Number.isFinite(n))||D.bodyHits(eye[0],eye[1],eye[2]-.092,.184))failures.push('broom-eye-'+name);
            taken=true;break;
          }
          if(!taken)failures.push('broom-no-footing-'+name);
        }
      }finally{M.dyn=dyn;}
    }
    if(modes.includes('races')){
      // 溪水从山泉到海湾。只取可站脚的肩位和真实眼位，右侧两桥各取顺流和回望。
      // 记录目标世界点，方便分辨潮沟、出水口、入海面的水色和水面断层。
      D.nav();
      const creek=x=>[x,PP.COVE.creekY(x),PP.COVE.creekZ(x)];
      const attempts=[[0,0],[.248,.135],[-.281,.162],[.212,-.315],[-.146,-.451],[.514,-.358],[-.507,.368]];
      for(const r of [.821,1.296,1.624])for(let i=0;i<12;i++)attempts.push([r*Math.cos(i*Math.PI/6),r*Math.sin(i*Math.PI/6)]);
      for(const [name,x,y,aim]of [
        ['basin',-5.263,22.286,[-8.345,24.116,18.136]],['basin-lip',-6.633,23.18,[-8.345,24.116,17.277]],
        ['spring',-5.116,23.611,creek(-7.268)],['spring-back',-4.428,27.168,creek(-7.339)],
        ['crest',-4.457,26.411,creek(1.28)],['fall',-2.357,28.135,creek(-3.262)],
        ['tailrace',3.125,28.121,creek(-1.864)],['lower',4.937,28.893,creek(7.207)],
        ['mill',11.961,26.972,creek(8.467)],['mill-back',12.143,27.566,creek(-.59)],
        ['mouth',11.816,26.322,creek(14.283)],['sea',18.472,30.059,[14.784,26.424,0]],
        ['estuary',14.016,24.351,[14.76,25.872,.134]],['chute',15.26,28.153,[14.58,25.727,.089]],
        ['far',20.143,26.386,[10.781,26.704,5.69]],['banks',16.317,31.614,[11.669,26.34,6.865]]
      ]){
        let taken=false;
        for(const [a,b]of attempts){
          const u=x+a,v=y+b,z=D.surf(u,v,M.walkZ(u,v)+1).z;
          if(!PP.DEST.inside(u,v,.508,'metro')||!Number.isFinite(z)||z<=0||D.bodyHits(u,v,z+.074,7.759))continue;
          Object.assign(f.q,{u,v,z,lv:1});
          Object.assign(f,{swim:false,under:false,air:false,vz:0,auto:null,mapGoal:null,crouch:false,glide:false});
          await snap('race-'+name,...sight(...aim));
          const eye=D.cam().eye;
          shots.at(-1).foot={u,v,z,aim,eye:[...eye],bed:PP.COVE.floor(u,v)};
          if(eye.some(n=>!Number.isFinite(n))||D.bodyHits(eye[0],eye[1],eye[2]-.092,.184))failures.push('race-eye-'+name);
          taken=true;break;
        }
        if(!taken)failures.push('race-no-footing-'+name);
      }
    }
    if(modes.includes('underfoot')){
      // 固定居民视角与低头位置。只在可落脚的实地拍摄，不改树林、地面和通行判定。
      for(const [name,x,y,yaw,pitch]of [
        ['trail-from-gate',24,43.5,.5071,-.18],['trail-birch',24.163,43.625,-.414,-1.114],
        ['trail-path',25.96,44.97,.4648,-.476],['trail-branch',26.96,45.276,.989,-.896],
        ['trail-oak',27.88,45.83,.251,-.974],['trail-sill',29.13,45.114,.71883,-.217],
        ['trail-steps',30.56,46.37,.71883,-.894],['trail-gap',31.554,47.989,.406,-.987],
        ['trail-back',32.56,48.115,-2.623,-.256],['trail-rim',31.78,47.292,2.626,-.821],
        ['trail-field',19.831,47.648,.164,-.611],['trail-shade',17.43,38.442,-1.312,-.826],
        ['trail-court',19.98,40.93,-2.449,-.614],['trail-stream',11.49,25.732,3.092,-.715],
        ['trail-hollow',27.37,31.63,-.991,-.616],['trail-quay',47.628,5.981,-.27,-.896]]){
        let taken=false;
        for(const [a,b]of [[0,0],[.397,.176],[-.372,.419],[-.193,-.571],[.47,-.414]]){
          const u=x+a,v=y+b,z=D.surf(u,v,M.walkZ(u,v)+1).z;
          if(!PP.DEST.inside(u,v,.508,'metro')||!Number.isFinite(z)||D.bodyHits(u,v,z+.074,7.759))continue;
          await fixed(name,u,v,yaw,pitch);
          const eye=D.cam().eye;
          shots.at(-1).foot={u,v,z,yaw,pitch,eye:[...eye],bed:PP.COVE.floor(u,v)};
          if(eye.some(q=>!Number.isFinite(q))||D.bodyHits(eye[0],eye[1],eye[2]-.092,.184))
            failures.push('sill-eye-'+name);
          taken=true;break;
        }
        if(!taken)failures.push('sill-no-footing-'+name);
      }
    }
    if(modes.includes('foliage')){
      const list=PP.DEST.trees('metro');
      const atTree=async (i,dist,start,focus,name,repeat=false)=>{
        const [u,v,sp,z]=list[i];
        for(const r of [dist,dist+.839,dist-.372,dist+.52]){
          for(let k=0;k<18;k++){
            const a=start+2.39996*k,x=u+Math.cos(a)*r,y=v+Math.sin(a)*r;
            if(!PP.DEST.inside(x,y,.57,'metro')||M.room(x,y)||M.walkZ(x,y)<1)continue;
            const H=D.surf(x,y,M.walkZ(x,y)+1).z;
            if(!Number.isFinite(H)||D.bodyHits(x,y,H+.074,7.759))continue;
            Object.assign(f.q,{u:x,v:y,z:H,lv:1});
            Object.assign(f,{swim:false,under:false,air:false,vz:0,auto:null,mapGoal:null,crouch:false,glide:false});
            const [yaw,pitch]=sight(u,v,z+focus),take=async tag=>{
              await snap(name+tag,yaw,pitch);
              const eye=D.cam().eye,shot=shots.at(-1);
              shot.leaf={i,sp,dist:r,aim:[u,v,z+focus],eye:[...eye],t:performance.now()};
              shot.leaf.people=M.traffic().map(p=>({id:p.id,pk:p.pk,u:p.u,v:p.v,z:p.z,step:p.step,
                footGap:Math.hypot(x-p.u,y-p.v),eyeGap:Math.hypot(p.u-eye[0],p.v-eye[1])}))
                .filter(p=>p.eyeGap<3.375).sort((a,b)=>a.eyeGap-b.eyeGap);
              if(eye.some(q=>!Number.isFinite(q))||D.bodyHits(eye[0],eye[1],eye[2]-.092,.184))
                failures.push('crown-eye-'+name+tag);
            };
            await take('');
            if(repeat){
              await new Promise(done=>setTimeout(done,416));
              await take('-wind');
            }
            return;
          }
        }
        failures.push('crown-no-footing-'+i);
      };
      await fixed('entry-canopy',24.13,47.170726,-Math.PI/2,.123);
      await atTree(1,3.46,2.227,11.843,'birch-fork',true);
      await atTree(1,5.89,3.269,14.451,'birch-edge');
      await atTree(0,4.16,.874,11.229,'oak-low');
      await atTree(2,3.14,1.204,12.819,'acacia',true);
      await atTree(2,6.42,.037,13.379,'acacia-side');
      await atTree(5,4.26,2.278,12.676,'orchard-edge');
      await atTree(20,3.638,1.616,14.146,'cypress-low',true);
      await atTree(21,8.648,2.144,19.657,'cypress-group');
      await atTree(22,5.276,2.955,17.604,'cypress-edge');
      await atTree(23,7.836,2.266,21.013,'cypress-lane');
      await atTree(23,5.518,2.768,16.225,'cypress-cliff');
      await fixed('city-canopy',19.98,40.93,-2.449,.196);
    }
    if(modes.includes('trees')){
      const e=PP.econ.E();
      e.fort||={egg:''};e.fort.t=Date.now();e.fort.fuel=0;e.branchTimes={};
      for(const [i,[u,v,sp,z]] of PP.DEST.trees('metro').entries()){
        const row={i,sp,at:[u,v],ok:false};
        for(const a of [0,1.72,-1.31,-2.96,-.657,2.28]){
          const d=2.18,x=u+Math.cos(a)*d,y=v+Math.sin(a)*d;
          const ground=D.surf(x,y,M.walkZ(x,y)+1).z;
          if(!Number.isFinite(ground)||!PP.DEST.inside(x,y,.52,'metro')||M.room(x,y)||M.walkZ(x,y)<1||D.bodyHits(x,y,ground+.068,7.75))continue;
          Object.assign(f.q,{u:x,v:y,z:ground,lv:1});
          Object.assign(f,{swim:false,under:false,air:false,vz:0,auto:null,mapGoal:null,crouch:false,glide:false});
          await snap('tree-'+i,...sight(u,v,z+3.975),true);
          const hot=D.hot();
          if(hot?.k!=='trail'||hot.i!==i||hot.id!=='metro'||hot.lamp)continue;
          const before=e.fort.fuel;
          I.click(hot);row.ok=!!e.branchTimes['metro.'+i]&&Math.abs(e.fort.fuel-before-4)<.01;
          if(row.ok)break;
        }
        trees.push(row);
        if(!row.ok)failures.push('tree-'+i);
      }
    }
    if(modes.includes('shore')){
      await fixed('ferry-high',36.212,30.178,-.934,.057,9.215);
      await fixed('ferry-side',37.098,25.453,-.897,.119);
      await fixed('rigging',41.177,28.784,-1.593,.295);
      await fixed('chart',41.145,20.947,-1.573,-.698);
      await fixed('tender',41.946,28.979,-.68,-.429);
      await fixed('ferry',35.57,28.93,-.757,-.16);
      await fixed('deck',41.15,29.14,-Math.PI/2,-.122);
      await fixed('cabin',41.15,24.56,-Math.PI/2,-.073);
      await fixed('dive',44.1,22.8,1.33,-.19,-3.97);
      await fixed('sea',42.1,29.15,.123,-.23);
      await fixed('north-bay',40.83,15.34,-1.056,-.18,-3.91);
      await fixed('under-pier',42.67,32.5,-1.281,-.065,-4.46);
      await fixed('west-bay',45.31,22.66,-3.035,-.11,-3.65);
      await fixed('toward',41.12,29.56,-2.97,.083);
    }
    if(panels.length%9)await window.metroEvidence('panel-'+Math.floor(panels.length/9),window.sheet.toDataURL('image/jpeg',.94).split(',')[1]);
    if(rail&&(rail.steps<24||rail.photos.length<3||!rail.pairs||rail.crossings))
      failures.push('山巷衣物净空 '+JSON.stringify({...rail,trail:rail.trail.length,photos:rail.photos.length,examples:rail.examples.slice(0,1)}));
    return {driver,hero,phase,season,fx,rail,legs,shots,lights,people,trees,swim,failures,triangles:D.cpu().p.length/9};
  },{modes,phase,season,save:!!out});
  if(out)fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(result,null,2));
  const {driver,legs,shots,triangles,lights,people,trees,swim,failures}=result;
  if(failures.length)throw Error('维洛拉港巡检未通过 '+failures.join('、'));
  return {driver,triangles,legs:legs.length,lights:lights.length,people:people.length,trees:trees.length,swim:swim.length,ticks:[...legs,...lights].reduce((a,b)=>a+b.n,0),shots:shots.length,
    clipped:shots.filter(s=>s.clipped).map(s=>s.key)};
}
runPlaytest(run,opts).catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>stopWatch?.());
