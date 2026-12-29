// node scripts/test-companion-pat.cjs OUT [pig] [距伙伴的格数] [首个观察角度] [--place=初始落点目录] [--stroll] [--near] [--watch] [--dense] [--arrive] [--fallback] [--old-index=目录] [--low] [--late] [--folio=quick|idle] [--through=lake] [--egg] [--globe]
// 自养伙伴的「摸摸它」和外岛居民的「停下观察」两条入口不同。这里只验前者。
// 使用隔离初始档，在已有伙伴旁的合法位置放观察者，之后不固定伙伴的朝向或动画，不补画眼睛和身体。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {runPlaytest}=require('./playtest-browser.cjs');
const [out,sp='pig',distance='3.37',angle='0']=process.argv.slice(2).filter(a=>!a.startsWith('--'));assert(out&&Number.isFinite(+distance)&&Number.isFinite(+angle));
fs.mkdirSync(out,{recursive:true});
const through=process.argv.find(a=>a.startsWith('--through='))?.slice(10);
const folio=process.argv.find(a=>a.startsWith('--folio='))?.slice(8);
const egg=process.argv.includes('--egg');
const low=process.argv.includes('--low'),late=egg||!!through||!!folio||process.argv.includes('--late');
const place=process.argv.find(a=>a.startsWith('--place='))?.slice(8);
const reference=process.argv.find(a=>a.startsWith('--at='))?.slice(5)||sp;
const mark=place?require(path.resolve(place,'entry.json')).initial.find(s=>s.sp===reference):null;
if(place)assert(mark,'落点夹具中缺少当前物种');
const fixture=require('./living-eye-gauge.cjs')().replace('if(p.wild&&window.eyeGauge)','if(!p.wild&&window.eyeGauge)')
  .replace('sp:p.d.species});','sp:p.d.species,reply,eyes:!!t.watchEyes});');
const setup=async page=>{
  page.setDefaultTimeout(120000);
  const old=process.argv.find(x=>x.startsWith('--old-index='))?.slice(12);
  if(old){
    assert(process.argv.includes('--report')&&!process.argv.includes('--watch'));
    for(const name of ['homePets','island','gateBuilder']){
      const body=fs.readFileSync(path.resolve(old,name+'.js'),'utf8');
      await page.route('**/js/'+name+'.js',r=>r.fulfill({body,contentType:'text/javascript'}));
    }
  }
  await page.route('**/js/pets3dm.js',r=>r.fulfill({contentType:'text/javascript',body:fixture}));
  if(process.argv.includes('--watch')){
    const source=fs.readFileSync(path.join(__dirname,'../renderer/js/homePets.js'),'utf8');
    const body=source.replace('P.HOME_PETS={permits,','P.HOME_PETS={qaFacing:facingRoom,qaTail:highTail,permits,');
    if(body===source)throw Error('转向检查函数未取得');
    await page.route('**/js/homePets.js',r=>r.fulfill({body,contentType:'text/javascript'}));
  }
  await page.addInitScript(()=>{
    window.requestAnimationFrame=()=>0;
    const Native=Date,now=+new Date(2026,6,18,11,36);
    window.Date=class extends Native{constructor(...a){super(...(a.length?a:[now]));} static now(){return now;}};
    let seed=598625;
    Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  });
};
const report={sp,site:mark?reference:null,frames:[]},write=()=>fs.writeFileSync(path.join(out,'pat.json'),JSON.stringify(report,null,2));
async function audit(page){
  const shot=name=>page.screenshot({path:path.join(out,name+'.jpg'),type:'jpeg',quality:95});
  try{
    const arrive=process.argv.includes('--globe')?'globe':process.argv.includes('--fallback')?'fallback':process.argv.includes('--arrive')?'worker':'';
    report.start=await page.evaluate(async({sp,distance,angle,mark,arrive,low,late,folio,through,egg})=>{
      const P=PP,G=P.G,I=P.isle,D=I.fpDebug,H=P.HOME_PETS;
      const deck=H.deck,render=P.g3.draw,support=H.support;
      let grass;
      // 使用这一帧主相机实际提交的脚掌，不另假定爪尖和角色根位置。低质预览可能只有躯干，单列无脚掌情况。
      P.g3.draw=function(scenes,o,...rest){
        if(o?.fp?.eye){
          const feet=scenes.flatMap(a=>a?.feet||[]),hard=P.g3.gatherGrass;
          grass={time:o.time||0,wind:o.wind||0,feet:feet.map(a=>a.slice(0,6)),
            soles:hard?hard(scenes,o.fp.eye):feet.flatMap(a=>a[6]||[]),hasGrass:!!hard};
        }
        return render.call(this,scenes,o,...rest);
      };
      const metrics=window.patSupport=[];
      if(deck)H.deck=(...args)=>{
        const start=performance.now(),p=deck(...args);window.patMain=args[0];
        if(p)metrics.push({ready:p.ready,at:p.main.checked,size:p.main.length,
          bytes:[p.main,p.furn].reduce((sum,q)=>sum+(q?q.bins.byteLength+q.refs.length*32768+q.hot.reduce((n,cell)=>n+40+8*cell.faces.length,0):0),0),
          ms:performance.now()-start});
        return p;
      };
      if(support)H.support=(...args)=>{
        const start=performance.now(),r=support(...args);
        const q=metrics.at(-1),m=args[0]?.main;
        if(q&&m&&args[1]?.d.species===sp){
          q.localMs=performance.now()-start;q.local=m.rooms?.length||0;
          q.blocks=m.used?.reduce((a,b)=>a+b,0)||0;q.faces=m.n;
        }
        return r;
      };
      if(!P.g3.init()||!await P.g3.fullWorld()||P.g3.worldStage()!=='full')throw Error('未就绪');
      let pig=P.Pet.create(sp,P.SPECIES[sp].coats[0],'砂糖',{shiny:false});
      pig.d.id='pat-'+sp;pig.d.wild=false;pig.d.ownHome='castle';if(!late)P.addPet(pig);
      Object.assign(G.save.settings,{quiet:true,sound:false,fpFull:true,fpHands:true,fpMouse:false,islePix:false,fpQ:low?'pixel':'fine',
        fpAdaptive:false,isleBg:true,fpFov:78,fpDist:0,worldHigh:false,fpKeysHide:true});
      const start=performance.now(),entry={path:arrive,workers:0,attempts:0,quality:G.save.settings.fpQ,late};
      if(arrive==='globe'){
        // 跳过 arrivalPrep，直接从主线程首次预览。记录 g3 上传时产生的范围，避免建完整碰撞表后掩盖预览问题。
        const B=P.GATE_BUILDER,run=B.start,upload=P.g3.upload;
        B.start=(o,...args)=>{if(o.id||!o.house)return run(o,...args);entry.attempts++;return null;};
        P.g3.upload=function(m,...args){
          const hint=m.courtHint===true,handle=upload.call(this,m,...args);
          if(hint&&m.p.length>1000000){
            const q=m.courtHint;
            entry.preview={count:m.p.length/9,scope:q?.scope?.byteLength,
              aliases:q?.src===m.p&&q?.tags===m.m&&q?.wind===m.w,ms:performance.now()-start};
          }
          return handle;
        };
        if(G.isle)P.setView('top');
        G.save.settings.planetView=true;
      }else if(arrive){
        const B=P.GATE_BUILDER,run=B.start;
        B.start=(o,model,done,fail)=>{
          if(o.id||!o.house)return run(o,model,done,fail);
          entry.attempts++;
          if(arrive==='fallback')return null;
          return run(o,model,d=>{
            entry.workers++;
            const h=d.mesh.courtDeck,grid=d.mesh.courtHint;
            entry.worker={model:d.modelMs,collision:d.collisionMs,contacts:d.castle?.footingMs,
              bounds:grid?.scope?.byteLength,match:!!grid&&grid.src===d.mesh.p&&grid.tags===d.mesh.m&&grid.wind===d.mesh.w,
              count:h?.n,geometry:d.mesh.p.length/9,extra:h?.bins.byteLength+(h?.refs?.length||0)*32768,
              alias:!!h&&h.src===d.mesh.p&&h.tags===d.mesh.m&&h.wind===d.mesh.w&&h.checked===d.mesh.p.length};
            done(d);
          },e=>{entry.fail=String(e);fail(e);});
        };
        if(G.isle)P.setView('top');
        const action=I.arrivalPrep(null);
        if(!action)throw Error('没有进入城堡准备帧 '+JSON.stringify({isle:G.isle,dest:I.dest(),stage:P.g3.worldStage()}));
        while(!action.step()){
          if(performance.now()-start>60000)throw Error('进入城堡超时 '+JSON.stringify(entry));
          await new Promise(r=>setTimeout(r,7));
        }
        entry.prepared=performance.now()-start;
      }
      P.setView('isle');
      if(arrive==='globe'){
        I.primeView();
        entry.prepared=performance.now()-start;
      }
      if(folio){
        // 真实手册和确认按钮。先撤销一次，确保已排进浏览器的一次闲时回调不会继续预约下一次。
        const native=window.requestIdleCallback;
        const pending=[];
        const real=H.prepareFeet;
        const seen=entry.manual={cancel:false,stopped:false,calls:0,accepted:false,ms:[]};
        H.prepareFeet=function(m,here,open){
          let called=0;
          const idle=window.requestIdleCallback;
          window.requestIdleCallback=(job,opts)=>{
            const wrapped=deadline=>{
              called++;seen.calls++;
              const b=performance.now();job(deadline);seen.ms.push(performance.now()-b);
            };
            if(!seen.cancel){pending.push(wrapped);return 0;}
            return native.call(window,wrapped,opts);
          };
          seen.opened=(seen.opened||0)+1;
          return real(m,here,open);
        };
        const n=G.all.length;
        P.ui.adopt(sp);
        if(!document.querySelector('.adopt .go')||!pending.length)throw Error('手册没有使用城堡准备逻辑');
        pending.shift()({didTimeout:false,timeRemaining:()=>3.5});
        P.ui.closePanel();seen.cancel=true;
        while(pending.length)pending.shift()({didTimeout:false,timeRemaining:()=>4});
        seen.stopped=!document.querySelector('.adopt .go')&&G.all.length===n;
        window.requestIdleCallback=native;
        const fence=seen.calls;
        P.ui.adopt(sp);
        if(folio==='idle'){
          const t=performance.now();
          while(seen.calls<fence+16&&performance.now()-t<1200)await new Promise(r=>setTimeout(r,35));
        }
        const go=document.querySelector('.adopt .go');
        if(!go||go.disabled)throw Error('找不到正式确认按钮');
        go.click();
        seen.idle=seen.calls-fence;
        window.requestIdleCallback=native;H.prepareFeet=real;
        pig=G.all.at(-1);
        seen.accepted=G.all.length===n+1&&pig?.d.species===sp&&!document.querySelector('.adopt .go');
        if(!seen.accepted||!seen.stopped)throw Error('手册没有收束 '+JSON.stringify(seen));
      }else if(egg){
        // 隔离档走孵化箱入口。只固定未领养物种池这一次抽签和到期时刻，扣蛋和结算均用正式代码。
        const E=P.econ,all=G.all.length,n=E.count('egg'),chosen=P.U.pick;
        if(!E.give('egg',1)||!E.incubate()||E.count('egg')!==n)throw Error('孵化箱扣蛋异常');
        E.settle();
        if(G.all.length!==all||!E.E().incub)throw Error('未到期提前孵化');
        E.E().incub.end=Date.now()-1;
        P.U.pick=function(a){return Array.isArray(a)&&a.length>15&&a.includes(sp)?sp:chosen.call(this,a);};
        try{E.settle();E.settle();}finally{P.U.pick=chosen;}
        pig=G.all.at(-1);
        if(G.all.length!==all+1||pig.d.species!==sp||pig.d.ownHome!=='castle'||E.E().incub)throw Error('孵化结算有误');
        entry.incubated=true;
      }else if(late)P.addPet(pig);
      P.syncPets();I.sync();I.fpStart();
      entry.size=[G.W,G.H];
      const f=I.fpState(),canvas=document.getElementById('stage'),gl=P.g3.canvas().getContext('webgl2');
      const ext=gl.getExtension('WEBGL_debug_renderer_info'),driver=gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER);
      canvas.width=G.W;canvas.height=G.H;const ctx=canvas.getContext('2d');
      f.keys.clear();f.auto=f.mapGoal=f.mx=f.my=null;
      if(arrive==='globe'){
        const reframe=()=>{ctx.clearRect(0,0,G.W,G.H);I.renderBack(ctx);I.renderFront(ctx);};
        if(!G.save.settings.planetView)I.crystalView(true);
        reframe();
        const pre=entry.preview;
        if(!pre?.aliases||!pre.scope)throw Error('水晶球预览缺少分区 '+JSON.stringify(pre));
        pre.initial=metrics.at(-1);pre.first=performance.now()-start;pre.pet={...pig.ip};
        if(!pre.initial?.ready&&!pre.initial?.local)throw Error('首次预览未读取实际地面');
        const ball=window.patGlobe=[canvas.toDataURL('image/jpeg',.96).split(',')[1]];
        const origin=window.patMain,time=performance.now();
        I.crystalView(false);
        let n=0;
        while(P.WORLD_WINDOW?.transition?.()){
          if(performance.now()-time>10000)throw Error('恢复方形世界超时');
          await new Promise(r=>setTimeout(r,28));
          reframe();n++;
        }
        reframe();
        pre.duration=performance.now()-time;pre.frames=n;pre.same=origin===window.patMain;
        ball.push(canvas.toDataURL('image/jpeg',.96).split(',')[1]);
        if(!pre.same||pre.pet.u!==pig.ip.u||pre.pet.v!==pig.ip.v||G.save.settings.planetView)
          throw Error('水晶球展开后错用了另一张网格或落点');
      }
      if(!arrive)D.rebuild();
      for(let i=0;i<18;i++)D.tick(1/30);
      entry.activated=performance.now()-start;
      if(late){
        // 真正新领养的伙伴到下一次渲染才经 ipOf 找到位置。第一帧保留它自己找到的站点。
        ctx.clearRect(0,0,G.W,G.H);I.renderBack(ctx);I.renderFront(ctx);
        entry.spawn=pig.ip&&{...pig.ip};entry.lateDeck=metrics.at(-1);
        if(through){
          // 只在门前第一步放置测试角色。门扇、缓冲、前进与往返都走实际输入。
          const previous=window.patMain,photos=window.patDoors=[];
          entry.cross=[];
          for(const back of [false,true]){
            if(I.dest()!==(back?through:null))throw Error('出发地异常');
            const gate=D.portalFrame(I.dest()),target=back?null:through;
            G.save.settings.gateSel=through;
            const u=gate.u-gate.nx*2.3-gate.ny*.32,v=gate.v-gate.ny*2.3+gate.nx*.32;
            const g=D.surf(u,v,gate.z+2.1);
            if(!Number.isFinite(g?.z)||D.bodyHits(u,v,g.z,7.8))throw Error('门前未找到落点');
            Object.assign(f.q,{u,v,z:g.z,lv:1});
            Object.assign(f,{yaw:Math.atan2(gate.ny,gate.nx),pitch:.09,air:false,vz:0,swim:false,
              under:false,auto:null,pose:null,crouch:false,crouchT:false,eyeH:null,camZ:null,_cam:null});
            f.keys.clear();f.keys.add('f');f.keys.add('run');D.doorPush(back);D.doorWalk();
            const time=performance.now();
            let ready;
            while(!(ready=D.portalStatus()).ready){
              if(ready.error||ready.fallback||performance.now()-time>53000)throw Error('准备门外失败 '+JSON.stringify(ready));
              await new Promise(r=>setTimeout(r,66));
            }
            await new Promise(r=>setTimeout(r,790));
            let count=0;
            let peak=0;
            for(;count<240&&I.dest()!==target;count++){
              const {u:x,v:y}=pig.ip;
              G.t+=1/60;pig.update(1/60);D.tick(1/60);D.doorWalk();
              peak=Math.max(peak,Math.hypot(pig.ip.u-x,pig.ip.v-y));
            }
            if(peak>.129)throw Error('过门时伙伴位置跳变 '+peak);
            f.keys.clear();
            if(I.dest()!==target||f.fade||D.bodyHits(f.q.u,f.q.v,f.q.z,7.8))throw Error('未顺利过门 '+through);
            ctx.clearRect(0,0,G.W,G.H);I.renderBack(ctx);I.renderFront(ctx);
            const companion=G.all.filter(p=>p===pig);
            if(companion.length!==1||!pig.ip||pig.d.hidden||pig.d.wild)throw Error('过门丢失或重复领养');
            photos.push(canvas.toDataURL('image/jpeg',.96).split(',')[1]);
            entry.cross.push({back,count,peak,id:I.dest(),same:previous===window.patMain,at:{...f.q},
              pig:{...pig.ip},deck:back?metrics.at(-1):undefined});
          }
        }
      }
      if(!pig.ip||pig===f.p||I.dest())throw Error('家中未找到伙伴 '+JSON.stringify({entry,active:G.pets.includes(pig)}));
      // 可选复现 45 只同场时由正式寻路器分配的落脚点。重查新地面净空，仍由角色控制器定向和行动。
      if(mark){
        const {u,v,z,lv}=mark,g=D.surf(u,v,z+1.3);
        if(g.lv!==lv||Math.abs(g.z-z)>.371||D.bodyHits(u,v,g.z+.098,H.height(pig)))throw Error('该落点已不安全 '+JSON.stringify({mark,g}));
        // 本脚本换落点需同时重排桌面投影。否则 floorY 会把测试遗留的旧 p.x 当成鼠标拖放。
        const before={...pig.ip};void pig.floor;
        if(Math.hypot(before.u-pig.ip.u,before.v-pig.ip.v)>.001)throw Error('自然出生坐标被旧的桌面投影覆盖');
        if(through){
          // 只有人工切到对照用的另一个位置时结束上一地点的行程。正常返航路径不触碰动作、方向和落点。
          pig.interrupt(true);pig.iw=null;pig.isleSpot=null;pig.anim='idle';
        }
        Object.assign(pig.ip,{u,v,z,lv});
        I.camChanged();
        if(pig.ip.u!==u||pig.ip.v!==v)throw Error('备用站位与桌面投影未对齐');
        delete pig._3dYaw;
      }
      const q=pig.ip,K=2.83/1.155,Z=q.z+H.height(pig)*.58;
      // 记录本帧实际投到屏幕的坐标和三角索引。旧批次只记了走过的里程，不能复现抬腿转向的姿势。
      const buffers=window.patPackets=[],index=new WeakMap();
      let packet=null;
      window.eyeGauge=(t,v,meta)=>{
        if(meta.sp!==sp)return;
        if(!index.has(t.I)){index.set(t.I,buffers.length);buffers.push(Uint32Array.from(t.I));}
        packet={v:v.slice(0,t.P.length),meta,index:index.get(t.I)};
      };
      const draw=()=>{
        f.waitPick=null;f.aim=null;f.aimT=-Infinity;f.last=performance.now();f.fade=0;
        ctx.clearRect(0,0,G.W,G.H);I.renderBack(ctx);I.renderFront(ctx);
        if(!entry.first){
          gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
          entry.first=performance.now()-start;
          entry.firstDeck=metrics.at(-1);
        }
        if(f._herr||f._err||gl.isContextLost()||gl.getError())throw Error(f._herr||f._err||'WebGL');
      };
      const read=()=>{
        const c=f._cam,visible=f.vis?.find(z=>z.o===pig);
        const {eye,yaw,pitch,fov}=c,view=I.rect(),h=view.vh,w=view.vw;
        const projection=h*.5/Math.tan(fov/2),s=Math.sin(yaw),co=Math.cos(yaw),cp=Math.cos(pitch),b=Math.sin(pitch);
        let x0=w,x1=0,y0=h,y1=0,behind=0;
        if(!packet)throw Error('实际宠物顶点缺失');
        const v=packet.v;
        for(let j=0;j<v.length;j+=3){
          const x=(v[j]-eye[0])*K,y=(v[j+1]-eye[1])*K,z=v[j+2]-eye[2],d=x*co+y*s,dep=d*cp+b*z;
          if(dep<=0){behind++;continue;}
          const X=w*.5+projection*(y*co-x*s)/dep,Y=h*.5-projection*(z*cp-d*b)/dep;
          x0=Math.min(x0,X);x1=Math.max(x1,X);y0=Math.min(y0,Y);y1=Math.max(y1,Y);
        }
        return {eye,yaw,pitch,fov,w,h,...grass,aim:f.aim,x0,x1,y0,y1,behind,margin:Math.min(x0,w-x1,y0,h-y1),
          fold:pig._3dFold?{...pig._3dFold}:null,route:pig.iw?{i:pig.iw.i,pts:pig.iw.pts.slice(pig.iw.i,pig.iw.i+4),blocked:pig.iw.blocked,bearing:pig.iw.bearing,backed:pig.iw.backed,d:pig.iw.d}:null,
          t:pig.t,position:{...pig.ip},action:pig.action,anim:pig.anim,draw:packet.meta,vertices:v.length/3,
          index:packet.index,buffer:buffers.push(Float32Array.from(v))-1,
          hit:visible?[visible.sx,visible.sy,visible.px]:null};
      };
      const rejected=[];
      for(const range of [distance,distance*.853,distance*.719])for(let j=0;j<16;j++){
        const a=angle+(j%2?1:-1)*Math.ceil(j/2)*Math.PI/8;
        const u=q.u+range*Math.cos(a),v=q.v+range*Math.sin(a),g=D.surf(u,v,q.z+1.31);
        if(g.lv!==q.lv||Math.abs(g.z-q.z)>1.08||D.bodyHits(u,v,g.z+.097,7.68)){rejected.push([j,range,+u.toFixed(3),+v.toFixed(3),g.z,g.lv,'blocked']);continue;}
        Object.assign(f.q,{u,v,z:g.z,lv:g.lv});
        Object.assign(f,{air:false,swim:false,under:false,crouch:false,crouchT:false,vz:0,camZ:g.z,
          bankAim:null,_hero:null,_cam:null,_camT:null,waitPick:null,aim:null,waterPose:null,eyeH:null,orbit:null});
        for(let n=0;n<6;n++)D.tick(1/30);
        f.yaw=Math.atan2(q.v-v,q.u-u);
        for(let n=0;n<3;n++){
          draw();const eye=f._cam.eye;
          f.pitch=Math.atan2(Z-eye[2],K*Math.hypot(q.u-eye[0],q.v-eye[1]));
        }
        for(let n=0;n<3;n++){
          draw();gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
          await new Promise(r=>setTimeout(r,22));
        }
        if(f.vis?.some(z=>z.o===pig)&&packet){
          window.patQA={P,pig,f,G,D,draw,read};
          return {driver,entry,q:{...f.q},rejected,range,pet:{...q},clock:pig.t,angle:a,index:j,reading:read()};
        }
        rejected.push([j,range,'not visible']);
      }
      throw Error('合法接触距离中无法看见 '+JSON.stringify({q,rejected}));
    },{sp,distance:+distance,angle:+angle,mark,arrive,low,late,folio,through,egg});
    if(arrive==='globe'){
      const pictures=await page.evaluate(()=>window.patGlobe);
      for(let i=0;i<2;i++)fs.writeFileSync(path.join(out,i?'square.jpg':'globe.jpg'),Buffer.from(pictures[i],'base64'));
    }
    if(through){
      const pictures=await page.evaluate(()=>window.patDoors);
      assert.equal(pictures.length,2);
      pictures.forEach((base,j)=>fs.writeFileSync(path.join(out,j?'return.jpg':'leave.jpg'),Buffer.from(base,'base64')));
    }
    if(arrive&&!process.argv.includes('--report')){
      const e=report.start.entry;
      assert(!e.fail&&(arrive==='globe'?e.preview?.scope>0:e.attempts>0),'未走正式主岛准备路径');
      if(arrive==='worker'){
        assert.equal(e.workers,1,'未进入城堡 Worker');
        if(!late)assert(e.worker?.alias&&e.worker.extra<1.5*1024*1024,'索引丢失或重复传数据 '+JSON.stringify(e));
      }else assert.equal(e.workers,0,'未进入兼容路径');
      if(!late)assert(e.firstDeck?.ready||arrive==='globe'&&e.preview?.same&&e.firstDeck?.local>0,'第一张画面没有使用正式索引');
      if(egg)assert(e.incubated,'没有按时孵化');
      if(low)assert.equal(e.quality,'pixel');
      if(late){
        if(arrive==='worker')assert(e.worker?.match&&e.worker.bounds<100000,'局部实际面范围缺失或重复传输');
        for(const t of [e.firstDeck,e.lateDeck])assert(t?.ready||t?.local>0,'第一步未使用实面 '+JSON.stringify(e));
      }
      if(folio){
        assert.equal(e.manual.opened,2);
        assert(e.manual.accepted&&e.manual.stopped);
        assert(folio==='idle'?e.manual.idle>0:e.manual.idle===0,'手册开闭时机失效');
      }
    }
    write();
    await shot('01-approach');
    if(process.argv.includes('--near')){
      // 在实机提交的同一主岛内只截取身边的三角面，后续可用 test-companion-clearance 做实体复核。
      const {surface,materials,weights}=await page.evaluate(()=>{
        const rows=[],wind=[],q=window.patQA.pig.ip,main=window.patMain;
        if(!main?.p?.length)throw Error('当前主岛底图缺失');
        for(const mesh of [main,main.fitting?.mesh]){
          if(!mesh?.p)continue;
          const p=mesh.p;
          for(let k=0;k<p.length;k+=9){
            if(Math.min(p[k],p[k+3],p[k+6])>q.u+4||Math.max(p[k],p[k+3],p[k+6])<q.u-4||
               Math.min(p[k+1],p[k+4],p[k+7])>q.v+4||Math.max(p[k+1],p[k+4],p[k+7])<q.v-4||
               Math.min(p[k+2],p[k+5],p[k+8])>q.z+10||Math.max(p[k+2],p[k+5],p[k+8])<q.z-.35)continue;
            rows.push(mesh.m[k/3],k/9);
            wind.push(mesh.w[k/3],mesh.w[k/3+1],mesh.w[k/3+2]);
            for(let j=0;j<9;j++)rows.push(p[k+j]);
          }
        }
        const pack=values=>{
          const v=new Uint8Array(Float32Array.from(values).buffer),blocks=[];
          for(let i=0;i<v.length;i+=24576)blocks.push(btoa(String.fromCharCode(...v.subarray(i,i+24576))));
          return blocks;
        };
        return {surface:pack(rows),weights:pack(wind),materials:PP.g3.MAT};
      });
      fs.writeFileSync(path.join(out,'near.bin'),Buffer.concat(surface.map(s=>Buffer.from(s,'base64'))));
      fs.writeFileSync(path.join(out,'nearW.bin'),Buffer.concat(weights.map(s=>Buffer.from(s,'base64'))));
      fs.writeFileSync(path.join(out,'near.json'),JSON.stringify(materials));
    }

    if(process.argv.includes('--watch')){
      // 转身发生近墙异常时，保留以鼻尖肩线和尾梢扫过的角度图。只读真实体素，不使用相机遮罩。
      report.sweeps=await page.evaluate(()=>{
        const {P,pig,D}=patQA,H=P.HOME_PETS,q=pig.ip,parts={...H.walkingSize(pig),h:H.height(pig)};
        const rows=[];
        for(let i=-8;i<=8;i++)for(let j=-4;j<=4;j++){
          const u=q.u+j*.5,v=q.v+i*.5;
          if(!D.petCell(u,v,q.lv))continue;
          const space=[],curl=[];
          for(let k=0;k<36;k++){
            space.push(H.qaFacing(parts,{...q,u,v},Math.PI*k/18,D.bodyHits));
            curl.push(H.qaTail(parts,{...q,u,v},Math.PI*k/18,(x,y,z,h)=>D.col(x,y,z+.05,z+h).length>0));
          }
          rows.push([u,v,space,curl]);
        }
        return rows;
      });
      // 固定出生位与已选的朝向，遍历自然呼吸、间歇转耳和扫尾。恢复游戏时钟后再真实点击。
      report.idle=await page.evaluate(()=>{
        const {pig,draw,read}=patQA,t=pig.t,idle=[];
        try{
          for(let j=1;j<=13;j++){pig.t=t+j*.637;draw();idle.push(read());}
        }finally{pig.t=t;draw();}
        return idle;
      });write();
    }
    assert(!/software|swiftshader/i.test(report.start.driver));
    await page.keyboard.press('e');
    const pat=page.locator('button.sp[data-a="pat"]');
    await pat.waitFor({state:'visible',timeout:3000});
    await shot('02-menu');await pat.click();
    for(const index of [0,3,9,16,19,25,29,36,41,45,48,64]){
      const frame=await page.evaluate(index=>{
        const q=patQA;
        for(let j=q.tick||0;j<index;j++){q.G.t+=1/60;q.pig.update(1/60);q.D.tick(1/60);}
        q.tick=index;q.draw();return q.read();
      },index);
      report.frames.push(frame);write();
      if([3,9,16,25,36,45,64].includes(index))await shot('pat-'+index);
    }
    assert(report.frames.some(s=>s.action==='petted'),'点击摸摸后没有执行');
    for(const f of [report.start.reading,...report.frames]){
      assert(f.vertices>200&&f.hit,'伙伴失去可见性');
      assert(!f.behind&&f.margin>0,'耳尖、鼻子或身体离开画面 '+JSON.stringify(f));
    }
    if(process.argv.includes('--watch')){
      // 主角、伙伴均由原时钟更新。一直跟到离开柱间或进入下一动作，不截在最后一帧回应。
      const dense=process.argv.includes('--dense');
      report.depart=await page.evaluate(dense=>{
        const q=patQA,list=[],u=q.pig.ip.u,v=q.pig.ip.v;
        for(let j=0;j<264;j++){
          q.G.t+=1/60;q.pig.update(1/60);q.D.tick(1/60);
          if(!dense&&j%5!==0)continue;
          q.draw();const r=q.read();list.push(r);
          if(dense&&(j%10===0||j>58&&j<99&&j%5===0)){
            r.screen=document.getElementById('stage').toDataURL('image/jpeg',.952).split(',')[1];
          }
          if(Math.hypot(u-r.position.u,v-r.position.v)>(dense?2.796:2.437))break;
        }
        return list;
      },dense);
      for(const [i,r] of report.depart.entries())if(r.screen){
        fs.writeFileSync(path.join(out,'turn-'+String(i).padStart(3,'0')+'.jpg'),Buffer.from(r.screen,'base64'));
        delete r.screen;
      }
      write();await shot('03-depart');
    }
    if(process.argv.includes('--stroll')){
      // 不重写角色位置。由正式寻路从原站位慢走出去、原地换向并回到刚才的落脚处。
      report.walk=await page.evaluate(async()=>{
        const {pig,D,draw,read,P,f,G}=patQA;
        const src={...pig.ip},K=2.83/1.155,legs=[];
        const H=P.HOME_PETS,gap=(p,q)=>Math.hypot(p.u-q.u,p.v-q.v);
        const canSee=(u,v)=>D.petCell(u,v,src.lv)&&!D.nearPassage(u,v,src.lv)&&
          gap({u,v},f.q)>H.radius(pig)+1.218&&P.CITY.vergeClear(u,v,H.radius(pig)*.753);
        let end;
        for(let j=0;j<24;j++){
          const t=(j%2===0?1:-1)*Math.PI*(.447+Math.floor(j/2)*.062);
          const u=src.u+Math.cos(t)*1.138,v=src.v+Math.sin(t)*1.138;
          if(!canSee(u,v)||!canSee((src.u+u)/2,(src.v+v)/2))continue;
          if(!D.walkPlan(pig,u,v,src.lv,false)||pig.iw.len>1.91)continue;
          end={u,v,lv:src.lv};break;
        }
        if(!end)throw Error('初始点旁没有可行的散步弧线 '+JSON.stringify(src));
        for(const target of [end,src]){
          if(target===src&&!D.walkPlan(pig,target.u,target.v,target.lv,false))throw Error('不能原路返回');
          const leg={target,max:0,gap:9,blocked:0,reverse:0,backwards:0,angular:0,frontError:0,poses:[],trace:[]};
          const body=H.restSize(pig);
          for(let j=0;j<160&&pig.iw;j++){
            const last={...pig.ip,yaw:pig._3dYaw};G.t+=1/30;pig.t+=1/30;P.isle.step(pig,1/30);D.tick(1/30);
            const pt=pig.ip;
            const speed=gap(pt,last)*30;
            const yaw=pig._3dYaw,dx=pt.u-last.u,dy=pt.v-last.v;
            const front=Math.cos(yaw)*dx+Math.sin(yaw)*dy;
            const err=speed>.001?Math.acos(Math.max(-1,Math.min(1,30*front/speed))):0;
            const angular=30*Math.abs(Math.atan2(Math.sin(yaw-last.yaw),Math.cos(yaw-last.yaw)));
            const clear=D.petCell(pt.u-Math.cos(yaw)*body.tail,pt.v-Math.sin(yaw)*body.tail,pt.lv);
            leg.trace.push({u:pt.u,v:pt.v,z:pt.z,yaw,anim:pig.anim,speed,front,err,clear});
            leg.frontError=Math.max(leg.frontError,err);
            leg.angular=Math.max(leg.angular,angular);
            if(front<-.00001){leg.reverse++;leg.backwards-=front;}
            leg.max=Math.max(leg.max,speed);
            if(!D.petCell(pt.u,pt.v,pt.lv))leg.blocked++;
            leg.gap=Math.min(leg.gap,gap(pt,f.q)-H.radius(pig)-H.radius(f.p));
            if(!(j%3)||!pig.iw){
              draw();const pose=read();
              pose.meter=pig.iw?.d||0;
              leg.poses.push(pose);
            }
          }
          leg.arrival=gap(target,pig.ip);legs.push(leg);
        }
        return {legs,src};
      });
      await shot('walk-back');write();
      for(const l of report.walk.legs){
        assert(!l.blocked&&l.max>0&&l.max<3.3&&l.gap>=0&&l.arrival<.01,'散步与换向异常 '+JSON.stringify(l.target));
        if(!process.argv.includes('--report'))assert(!l.reverse&&l.frontError<.82&&l.angular<7.17,'折返时倒退或猛转身 '+JSON.stringify(l.target));
        assert(l.poses.every(p=>!p.draw.reply&&p.margin>=0&&!p.behind&&p.hit),'已开始散步后仍有靠拢动作，或走出镜头');
      }
    }
    const bench=process.argv.find(a=>a.startsWith('--bench='))?.slice(8);
    if(bench){
      const places=require(path.resolve(bench,'entry.json')).initial;
      report.cost=await page.evaluate(async places=>{
        const {P}=patQA,H=P.HOME_PETS;
        const gauge=window.eyeGauge;delete window.eyeGauge;
        const rows=[],samples=[],table=H.deck(window.patMain,500);
        if(!table.ready)throw Error('地形支撑表未就绪');
        // 同一实机进程交错取样。只计身体网格动画与贴地 CPU，不把渲染、模板载入或真实帧率混在一起。
        let vertices=0;
        const m={pick:0,m:[],capturePet:t=>{vertices+=t.P.length/3;return true;}};
        m.capturePet.eyelids=true;
        try{
          for(let i=0;i<places.length;i++){
            const q=places[i],p=P.Pet.create(q.sp,P.SPECIES[q.sp].coats[0],q.sp,{shiny:false});
            const height=H.height(p),yaw=i%7*.541-.984;
            p.ip=q;p.blinking=0;
            const row={sp:q.sp};rows.push(row);
            for(const anim of ['idle','walk']){
              p.anim=anim;p.iw=anim==='walk'?{d:.24}:null;
              const timings=[[],[]];
              for(let j=0;j<7;j++)for(let k=0;k<2;k++){
                const active=(j+k+i)%2,ts=performance.now();
                for(let h=0;h<8;h++){
                  if(p.iw)p.iw.d=.23+h*.063;
                  p.t=1.906+h*.061;
                  const deck=active?H.support(table,p,q):null;
                  P.PET3DM.put(m,p,q.u,q.v,deck?.root??q.z,yaw,height,deck);
                }
                if(j>1)timings[active].push((performance.now()-ts)/8);
              }
              row[anim]=timings.map(a=>a.sort((a,b)=>a-b)[2]);
            }
            if(i%12===0)await new Promise(r=>setTimeout(r,17));
          }
          for(const anim of ['idle','walk']){
            const [before,after]=[0,1].map(j=>rows.reduce((s,r)=>s+r[anim][j],0));
            samples.push({anim,before,after,perAnimal:(after-before)/rows.length});
          }
          return {samples,rows,vertices};
        }finally{window.eyeGauge=gauge;delete window.patMain;}
      },places);
    }
    const active=report.frames.filter(a=>a.draw.reply?.focus>.1);
    if(!process.argv.includes('--report'))assert(active.length,'伙伴没有切实回应');
    return {sp,entry:report.start.entry,active:active.length,cost:report.cost?.samples,samples:report.frames.length,clearance:Math.min(...report.frames.map(f=>f.margin))};
  }catch(e){
    report.error=e.stack;await shot('failure').catch(()=>{});throw e;
  }finally{
    write();
    const packets=await page.evaluate(()=>{
      const offsets=[],slices=[];
      let offset=0;
      for(const packet of window.patPackets||[]){
        const a=new Uint8Array(packet.buffer,packet.byteOffset,packet.byteLength);
        offsets.push([offset,packet.length]);
        for(let i=0;i<a.length;i+=24576)slices.push(btoa(String.fromCharCode(...a.subarray(i,i+24576))));
        offset+=a.length;
      }
      return {offsets,slices,floor:window.patSupport||[]};
    });
    report.floor=packets.floor;
    if(packets.offsets.length){
      const bytes=Buffer.concat(packets.slices.map(v=>Buffer.from(v,'base64')));
      fs.writeFileSync(path.join(out,'pose.bin'),bytes);
      report.offsets=packets.offsets;write();
    }
  }
}
runPlaytest(audit,{nativeGPU:true,viewport:low?{width:720,height:560}:{width:928,height:754},setup}).catch(e=>{console.error(e);process.exitCode=1;});
