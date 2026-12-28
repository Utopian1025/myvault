// 维洛拉港实景巡检。默认连续从传送门走到六家柜台、塞壬之螺、船舱和三个钓点，再沿岸返回。
// node scripts/test-metro-art.cjs [证据目录] [walk,city,front,crew,shore,lights,people,trees,swim,roof,projects,tide,quays,aisles,stride,short,rain,fine] [视口宽] [day|dusk|night] [summer|winter]
// stride 配合 aisles。在真实自动步行的固定经过时刻连续拍两帧，再抽一个侧转角度，不另放相机。
// pet-turtle 等附加模式在隔离档选择主角，记录每张照片实际角色和眼点高度。
// aisles,swap 在柜前先后取过渡距离、第三人称与第一人称的实际瞄准目标。
// 仅用隔离档。walk 由真实地图自动寻路并对准，固定摄影机则用于跨版本的像素对照。
// recover 在自然故障后原地等待设备自动恢复并另存报告，故障本身仍让测试失败。
// buffers 记录当前游戏 WebGL 上下文的 bufferData 容量和写入量。
// memory 配合 trace，在 Windows 上额外记下本次测试浏览器的提交显存、共享内存和工作集。
// trace 记录绘制、读回、合成时间与上下文。cruise 在 quays 逐帧走完全程。
// 复用同一张导出画布。fresh 每次重建，可对照连续取景产生的资源和场景资源。
// 默认仅在证据画布上申请频繁读回，等 GPU 同步点后检查拾取。gpu-jpeg 和 peek 可分别重放旧合成及旧同步读取，single 只写单张。
const {runPlaytest}=require('./playtest-browser.cjs');
const path=require('node:path'),fs=require('node:fs');
const [directory='',arg,size,phase='day',season='summer']=process.argv.slice(2);
const modes=(arg||'walk,city,front,shore').split(',');
const width=Number(size)||880, height=Math.round(width*.62)+40;
const out=directory&&path.resolve(directory);
if(out)fs.mkdirSync(out,{recursive:true});
let stopWatch;
const opts={nativeGPU:process.env.DESKTOPIA_GPU==='1',viewport:{width,height},
  async setup(page){
    if(modes.includes('memory'))stopWatch=await require('./monitor-town-memory.cjs')(page,out);
    page.setDefaultTimeout(120000);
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
    const canvas=document.createElement('canvas');canvas.width=PP.G.W;canvas.height=PP.G.H;
    const trace=modes.includes('trace'),copyHint=modes.includes('gpu-jpeg')?{}:{willReadFrequently:true};
    const ctx=canvas.getContext('2d'),exportCanvas=modes.includes('fresh')?null:document.createElement('canvas');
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
    function cycle(label,prefs){
      const key={key:'v',code:'KeyV',cancelable:true,bubbles:true};
      const event=new KeyboardEvent('keydown',key);
      document.body.dispatchEvent(event);
      document.body.dispatchEvent(new KeyboardEvent('keyup',key));
      const actual=prefs.worldHigh?'high':prefs.fpDist<.5?'return':'third';
      if(!event.defaultPrevented||actual!==label||!f.bankAim?.desk)throw Error('按 V 切换后对焦失效 '+JSON.stringify({label,actual,pose:!!f.bankAim?.desk}));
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
      shots.push({key,hero,eyeHeight:D.cam().eye[2]-f.q.z,pk,k:aim?.k||'',at:{...f.q},yaw,pitch,renderMs:Math.round(performance.now()-t)});
      if(key.startsWith('stride-')){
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
        target.drawImage(canvas,-r.vx0,-r.vy0);
        const jpeg=frame.toDataURL('image/jpeg',.944).split(',')[1];
        if(!jpeg||jpeg.length<9400)console.log('PLAYTEST 空帧 '+JSON.stringify(diagnostics(key)));
        await window.metroEvidence(key,jpeg);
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
      const targets=[...M.extras,PP.QUARTER.arch,...L.quays];
      for(const resident of L.visible('metro'))if(!resident.walking)targets.push(L.find(resident.pk));
      if(targets.length<=8)failures.push('无可拜访的住户');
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
        console.log('PLAYTEST '+label+' '+n+' '+failures.length);
      }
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
    if(modes.includes('lights')){
      const map=document.createElement('canvas');
      map.width=PP.G.W;map.height=PP.G.H;
      const g=map.getContext('2d');
      D.nav();
      for(const [i,[u,v]] of M.lamps.entries()){
        const pk=PP.DEST.PK.lamp+i;
        D.mapToggle();D.mapRender(g,map.width,map.height);
        const state=D.mapState(),link=state.links.find(l=>l.p.u===u&&l.p.v===v);
        if(link)D.mapClick(link.x+26,link.y+11);
        else D.mapClick(state.r.X(u),state.r.Y(v));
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
        lights.push({i,n,hits,at:{...f.q},d,gpu,toggled,ok});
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
    return {driver,hero,phase,season,fx,legs,shots,lights,people,trees,swim,failures,triangles:D.cpu().p.length/9};
  },{modes,phase,season,save:!!out});
  if(out)fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(result,null,2));
  const {driver,legs,shots,triangles,lights,people,trees,swim,failures}=result;
  if(failures.length)throw Error('维洛拉港巡检未通过 '+failures.join('、'));
  return {driver,triangles,legs:legs.length,lights:lights.length,people:people.length,trees:trees.length,swim:swim.length,ticks:[...legs,...lights].reduce((a,b)=>a+b.n,0),shots:shots.length,
    clipped:shots.filter(s=>s.clipped).map(s=>s.key)};
}
runPlaytest(run,opts).catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>stopWatch?.());
