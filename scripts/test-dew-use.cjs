// node scripts/test-dew-use.cjs [证据目录] [--fine]。隔离存档、实景准星与游戏操作入口。
'use strict';const path=require('node:path'),fs=require('node:fs');
const {runPlaytest}=require('./playtest-browser.cjs');
const out=path.resolve(process.argv[2]||'../Desktopia-evidence/B9/world-review/Mist');fs.mkdirSync(out,{recursive:true});
const opts={persistOnReload:true,nativeGPU:process.env.DESKTOPIA_GPU==='1',viewport:{width:1008,height:644},
  async setup(page){
    page.setDefaultTimeout(90000);
    await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;
      // 跨过整刻时真实作息会结算。这个场景检查只验证同一刻内的玩家动作。
      const slot=+sessionStorage.getItem('mistTestTime')||Math.floor(Date.now()/9e5)*9e5+12e4;
      sessionStorage.setItem('mistTestTime',String(slot));Date.now=()=>slot;
      let seed=16127;
      Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);});
  }};
async function play(page){
  const prepare=async fine=>{
    const I=PP.isle,D=I.fpDebug,F=PP.FORT,g=PP.g3;
    if(!g.init())throw Error('缺 WebGL 2');
    const gl=g.canvas().getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info');
    const env=PP.env.get();PP.env.get=()=>({...env,time:{...env.time,phase:'day',hour:10},fx:{}});
    PP.season=()=> 'summer';
    Object.assign(PP.G.save.settings,{fpKeysHide:true,fpFull:true,fpMouse:false,isleBg:true,fpQ:'fine',islePix:false,fpDist:0,worldHigh:false,fpAdaptive:false});
    await PP.HORIZON.prepare(null).ready;
    if(!I.fpOn()&&!PP.JOURNEY.enter(true))throw Error('展开失败');
    const canvas=document.createElement('canvas');canvas.width=PP.G.W;canvas.height=PP.G.H;
    const ctx=canvas.getContext('2d'),f=I.fpState(),K=PP.DEW_KEEPER,H=PP.HEARTH;
    const check=(ok,msg)=>{if(!ok)throw Error(typeof msg==='string'?msg:JSON.stringify(msg));};
    const tips=[],oldToast=PP.ui.toast;PP.ui.toast=(s,...a)=>{tips.push(s);return oldToast(s,...a)};
    const paint=()=>{
      f.last=performance.now();f._cam=null;ctx.clearRect(0,0,canvas.width,canvas.height);
      I.renderBack(ctx);I.renderFront(ctx);
      check(!f._herr&&f._hero,f._herr||'缺少角色');
      check(f._hero.frame.eye.every(Number.isFinite),'无效眼位');
    };
    const copy=()=>{
      const r=I.rect(),c=document.createElement('canvas');
      c.width=r.vw;c.height=r.vh;c.getContext('2d').drawImage(canvas,-r.vx0,-r.vy0);
      return c.toDataURL('image/jpeg',.94).split(',')[1];
    };
    const tick=t=>{for(let j=0,n=Math.ceil(t*60);j<n;j++){D.tick(t/n);check(!f._err,String(f._err));}};
    PP.worldTime.flush();
    const b=PP.BIOME.world(),s=b.sites.home,k=s.dew,U=K.CUP;
    check(k&&U>0,'没有小屋账本');
    const set=(action='away')=>Object.assign(k,{action,frozen:false,storm:false,previous:'path',since:action==='draw'?Date.now()-1300:k.slot*900000-25000});
    const move=(u,v,at)=>{
      const feet=D.surf(u,v,-16.6).z;
      if(!Number.isFinite(feet)||Math.abs(feet+18)>1.25||D.blocked(u,v,feet,7.8))return false;
      Object.assign(f.q,{u,v,z:feet,lv:0});Object.assign(f,{camZ:feet,air:false,vz:0,eyeH:6.55,swim:false,under:false,auto:null});
      f.keys.clear();f._cam=null;
      const [x,y,z]=at;f.yaw=Math.atan2(y-v,x-u);
      f.pitch=Math.atan2(z-feet-6.55,Math.hypot(x-u,y-v)*2.45);
      f._cam=null;f.aimT=-Infinity;return true;
    };
    const aim=(pk,draw=true)=>{
      const hot=D.hotFromId(pk);check(hot,'无目标 '+pk);
      const [x,y,z]=hot.target,spot=PP.RAVINE.spots[hot.key],probes=[],fails=new Map();
      if(spot)probes.push(spot);
      for(const r of [1.31,1.79,.976,2.23,2.864])for(let i=0;i<18;i++){
        const a=i*6.2832/18;probes.push([x+r*Math.cos(a),y+r*Math.sin(a)]);
      }
      for(const [u,v] of probes){
        if(!move(u,v,hot.target)||D.fpRange(hot))continue;
        for(const dz of pk===455?[5.39,3.61,5.92]:[0,.56,-.52,1.17]){
          f.pitch=Math.atan2(z+dz-f.q.z-6.55,Math.hypot(x-u,y-v)*2.45);f._cam=null;f.aimT=-Infinity;
          if(Math.abs(f.pitch)>1.305)continue;
          const got=D.hot();fails.set(got?.pk??got?.label??'-',1);
          if(got?.pk!==pk)continue;
          if(draw){paint();f.aimT=-Infinity;if(D.hot()?.pk!==pk)continue;}
          return {pk,target:hot.target,feet:[u,v,f.q.z],pitch:f.pitch,blocked:hot.blocked,key:hot.key,label:hot.label};
        }
      }
      throw Error('实景未命中 '+JSON.stringify({pk,hot,fails:[...fails.keys()].slice(0,9)}));
    };
    const bag=()=>({site:k.jar,spr:k.springLeft,net:k.net,guest:k.guest,soil:s.root,use:k.use,wat:k.watered,
      water:K.stored(s),thirst:f.p.n.thirst,energy:f.p.n.energy});
    const begin=pk=>{
      D.use();
      const path=[];for(let i=0;f.dewApproach&&i<136;i++){
        const {u,v,z}=f.q;tick(.016);
        check(Math.hypot(f.q.u-u,f.q.v-v)<.05&&Math.abs(f.q.z-z)<.45,'接近时跳变');
        check(!D.blocked(f.q.u,f.q.v,f.q.z,7.8),'接近时穿过碰撞体');
        path.push([f.q.u,f.q.v,f.q.z]);
      }
      check((pk===452?f.hearth?.dew:f.work?.k==='dew')&&!f.dewApproach,{msg:'未走到交互位',pk,path,tip:tips.at(-1)});
      return path;
    };
    const progress=p=>{check(f.work?.k==='dew','没有野外动作 '+tips.at(-1));f.work.t0=performance.now()-f.work.dur*p;D.dewStep();};
    const phaseImage=p=>{
      progress(p);paint();const a=f._hero,rep=PP.PROTAGONIST.report(a),camera=D.camera();
      const steer=rep.grips?.[1]||rep.paws[1],eye=rep.eye;
      const x=(steer[0]-eye[0])*2.83,y=(steer[1]-eye[1])*2.83,z=(steer[2]-eye[2])*1.155;
      const cs=Math.cos(camera.yaw),sn=Math.sin(camera.yaw),c=Math.cos(camera.pitch),s=Math.sin(camera.pitch);
      const h=x*cs+y*sn,d=h*c+z*s,half=d*Math.tan(camera.fov*.5),box=I.rect();
      return {phase:p,eye,wear:a.who,steer,walking:a.intent.walking,contact:a.contact,
        uv:[.5+(.5*(y*cs-x*sn)/half)*(box.vh/box.vw),.5-.5*(z*c-h*s)/half],
        camera:[camera.yaw,camera.pitch],gaze:a.gaze,drops:a.objects.filter(o=>o.key==='drop').length,
        image:copy()};
    };
    const cancel=()=>{f.keys.add('f');D.dewStep();f.keys.clear();};
    const same=(a,b)=>{for(const key of Object.keys(a))check(Math.abs(a[key]-b[key])<1e-8,{msg:'操作改变了 '+key,a,b});};
    window.mist={D,H,I,K,U,f,b,s,k,aim,paint,copy,tick,check,bag,set,tips,progress,cancel,move,same,begin,phaseImage};
    set();paint();if(fine)check(await g.fullWorld(),'完整材质未就绪');
    set();paint();f.p.n.thirst=46;f.p.n.energy=32;
    return {gpu:ext&&gl.getParameter(ext.UNMASKED_RENDERER_WEBGL),keys:PP.DEW_HOUSE.targets,state:K.read(),bag:bag(),
      color:{algae:PP.ECO.snap().algae,wet:PP.WATER_LIGHT.get(null,'summer')},beds:PP.RAVINE.spots};
  };
  const data=await page.evaluate(prepare,process.argv.includes('--fine'));
  console.log(JSON.stringify(data));const steps=[];
  async function shot(name,action,arg){
    let result;
    try{result=await page.evaluate(action,arg);}
    catch(e){
      result=await page.evaluate(()=>{const {D,H,f,k,bag,set,tips}=window.mist;
        const debug={hot:PP.isle.fpOn()?D.hot()?.pk:null,phase:f.hearth?.state,work:f.work?.k,bag:bag(),tip:tips.at(-1)};
        f.work=f.dewApproach=null;H.stop(f);f.keys.clear();set();return debug;});
      result.error=e.message;
    }
    for(const frame of result.motion||[])if(frame.image){
      fs.writeFileSync(path.join(out,name+'-'+Math.round(frame.phase*1000)+'.jpg'),Buffer.from(frame.image,'base64'));delete frame.image;
    }
    if(result.image){fs.writeFileSync(path.join(out,name+'.jpg'),Buffer.from(result.image,'base64'));delete result.image;}
    steps.push({name,...result});console.log(name,JSON.stringify(result));
    fs.writeFileSync(path.join(out,'dew-use.json'),JSON.stringify({data,steps},null,2));
    return result;
  }

  // 每个点都必须先通过实际地面和准星筛选，不能把 D.houseUse 当作命中证明。
  for(const p of [451,452,453,454,455])await shot('target-'+p,pk=>{
    const {D,K,k,aim,bag,set,copy,check,tips,same}=window.mist;
    set(pk===455?'tend':'away');
    const entry=aim(pk),a=bag(),image=copy();
    if(pk===451||pk===455){
      const n=tips.length;D.use();check(tips.length>n,'没有交互回复');same(a,bag());
      check(pk===455?/苗|水|泉|雾/.test(tips.at(-1)):/雾|网/.test(tips.at(-1)),tips.at(-1));
    }
    return {entry,bag:a,image,reply:pk===451||pk===455?tips.at(-1):undefined};
  },p);
  await shot('reach',()=>{
    const {D,K,H,f,k,move,aim,bag,set,check,same,tips}=window.mist;
    const keeper=D.hotFromId(455);set();
    const walker=D.hotFromId(455);
    check(walker&&D.fpRange(walker)&&walker.target[0]!==keeper.target[0],'没有跟随伊芙的真实位置');
    const a=bag(),n0=tips.length;D.houseUse(keeper);same(a,bag());check(tips.length===n0,'仍与离开的伊芙隔空交谈');
    const reached=[];
    for(const [i,action] of ['wring','draw','tend','rest'].entries()){
      const pk=i+451;set();aim(pk,false);
      const h=D.hotFromId(pk);set(action);
      check(D.hotFromId(pk).blocked,'本人正在使用时占位无效 '+pk);
      const n=tips.length;D.houseUse(h);same(a,bag());
      check(!f.work&&!f.hearth&&tips.length>n,'与伊芙重复使用 '+pk);
      if(pk===452){
        k.since-=70000;
        check(!D.hotFromId(pk).blocked&&/空出/.test(K.read().line),'伊芙已经离开，仍然占着水缸');
      }
      set();
      const near=D.hotFromId(pk===452?451:452);aim(near.pk,false);
      const denied=D.fpRange(h);check(denied,'异地可用 '+pk);
      D.houseUse(h);same(a,bag());check(!f.work&&!f.hearth,'离开仍能操作 '+pk);
      reached.push({pk,occupied:tips.at(-1),denied});
    }
    return {reached};
  });

  await shot('net-turn',()=>{
    const {D,K,U,f,s,k,aim,paint,copy,check,bag,set,tips,progress,cancel,same,begin,tick}=window.mist;
    set();
    // 隔离本次采雾的来水量，按真实水账将一杯水转移到待拧的湿网。
    s.aquifer-=U;k.intercepted+=U;k.condensed+=U;k.net+=U;
    const entry=aim(451),a=bag();
    D.use();check(f.dewApproach,'绞柄缺少挪步');tick(.082);f.keys.add('b');tick(.018);f.keys.clear();
    check(!f.dewApproach&&!f.work,'反向按键没有打断接近');same(a,bag());aim(451,false);
    begin(451);progress(.27);cancel();same(a,bag());check(!f.work,'移动没有取消绞柄');
    aim(451,false);const approach=begin(451),motion=[];
    for(const u of [.044,.112,.177,.241,.317,.418,.533])motion.push(window.mist.phaseImage(u));
    same(a,bag());D.use();motion.push(window.mist.phaseImage(.637));const b=bag();
    motion.push(window.mist.phaseImage(.76));const c=bag();
    paint();const image=copy(),actor=PP.PROTAGONIST.report(f._hero);
    check(!f._hero.lines.length,'出现临时延伸杆');
    check(actor.contact?.[1]<.069,{msg:'右掌没有贴合转轴',gap:actor.contact});
    if(f.work)progress(1.03);
    check(a.site+U===b.site&&a.net-U===b.net&&a.water===b.water&&k.springLeft===a.spr&&K.read().source==='mixed',
      {msg:'转柄水量不一致',a,b});
    same(b,c);same(c,bag());
    return {entry,a,b,c,image,motion,palm:actor.contact[1],steps:approach.length,final:approach.at(-1)};
  });
  await shot('jar-sip',()=>{
    const {D,H,K,U,f,s,k,aim,paint,copy,tick,check,bag,set,tips,same,begin}=window.mist;
    set();const entry=aim(452);f.p.n.thirst=46;
    const a=bag();
    begin(452);tick(1.92);check(f.hearth?.state==='drawDew','未探入水面 '+tips.at(-1));D.use();tick(.32);
    f.keys.add('f');tick(.012);f.keys.clear();check(!f.hearth,'喝前行走未取消');same(a,bag());
    aim(452,false);const approach=begin(452),motion=[];
    const inspect=target=>{
      tick(Math.max(.001,target-f.hearth.t));paint();
      const h=f.hearth,hero=f._hero,o=hero.ladle;
      check(h?.ladle&&o&&h.ladle===o&&hero.objects.length===0,'同一竹舀出现两份或根本没有');
      const camera=D.camera();
      motion.push({phase:target,state:h.state,time:+h.time.toFixed(4),eye:hero.eyeWorld,
        camera:[camera.yaw,camera.pitch],gaze:hero.gaze,grip:o.grip,hand:hero.contact[1],center:o.center,
        mouth:hero.toMouth,origin:hero.frame.origin,held:o.held,reserved:o.reserved,drop:o.drop,wave:o.wave,image:copy()});
      return o;
    };
    for(const t of [.34,.68,.94,1.18,1.346,1.62,2.02,2.23,2.57,2.93,3.21,3.5])inspect(t);
    check(f.hearth?.state==='drink','尚未提起竹舀');same(a,bag());D.use();
    inspect(3.84);inspect(4.14);same(a,bag());inspect(4.267);D.use();
    const b=bag(),image=copy();
    for(const t of [4.51,4.94,5.49,5.87])inspect(t);
    tick(.78);const c=bag();
    check(!f.hearth&&a.site-U===b.site&&b.thirst===a.thirst+24&&a.guest+U===b.guest&&a.use+U===b.use&&a.water===b.water,
      {msg:'舀取水量不一致',a,b,c});
    same(b,c);
    return {entry,a,b,c,image,motion,steps:approach.length,final:approach.at(-1)};
  });
  await shot('seedlings',()=>{
    const {D,H,K,U,f,s,k,aim,paint,copy,tick,check,bag,set,tips,same,progress,begin}=window.mist;
    set();const entry=aim(453),a=bag(),care=k.care;
    begin(453);progress(.46);
    aim(451,false);D.dewStep();check(!f.work,'离开花圃没有取消浇水');same(a,bag());
    aim(453,false);const approach=begin(453),motion=[.08,.16,.26,.36,.43,.51,.55].map(window.mist.phaseImage);same(a,bag());
    progress(.65);D.use();paint();const b=bag(),image=copy();
    if(f.work)progress(1.03);const c=bag();same(b,c);
    check(a.site-U===b.site&&a.water-U===b.water&&a.wat+U===b.wat&&a.soil+U===b.soil&&k.care>care,
      {msg:'苗床水量不一致',a,b,c});
    return {entry,a,b,c,care:[care,k.care],image,motion,steps:approach.length,final:approach.at(-1)};
  });
  await shot('rest',()=>{
    const {D,H,K,U,f,s,k,aim,paint,copy,tick,check,bag,set,tips,same}=window.mist;
    set();const entry=aim(454);f.p.n.energy=23;const a=bag();
    D.use();tick(.62);const start=bag();same(a,start);
    tick(2.08);const b=bag();
    check(f.hearth?.state==='sit'&&Math.abs(b.energy-a.energy-.92)<.02,{msg:'坐下体力差异',a,b,seat:f.hearth?.state});
    paint();const image=copy(),chair=f.hearth?.chair;
    D.use();check(f.hearth?.state==='rise','按 E 起身时误触其他动作');
    tick(.81);const c=bag();check(!f.hearth,'离座后仍在休息');tick(.35);same(c,bag());
    return {entry,a,b,c,image,chair};
  });

  const expected=await shot('leave',()=>{
    const {D,K,H,I,f,k,b,s,aim,check,bag,set,same,tips}=window.mist;
    set();const a=bag(),cell=PP.WATERSHED.balance(b);
    check(Math.abs(cell.water)<1e-7&&Math.abs(k.spring+k.intercepted-k.escaped-k.ground-a.water)<1e-8,{msg:'水量未闭合',a,k,cell});
    const entry=aim(452,false);window.mist.begin(452);window.mist.tick(2.82);check(f.hearth?.dew,'离开前未拿起水杯');
    PP.JOURNEY.fold();same(a,bag());
    check(!I.fpOn()&&!f.hearth,'收起游戏后仍能喝水');PP.save.write();
    return {entry,jar:k.jar,springLeft:k.springLeft,net:k.net,guest:k.guest,use:k.use,watered:k.watered,
      source:K.read().source,cups:K.read().cups,root:s.root,waterError:cell.water,care:k.care};
  });
  if(!expected.error){
    await page.reload();await page.waitForFunction(()=>window.PP?.started,null,{polling:47});
    const seen=await page.evaluate(async expected=>{
      PP.worldTime.flush();
      await PP.HORIZON.prepare(null).ready;
      if(!PP.JOURNEY.enter(true))throw Error('重开进屋失败');
      const I=PP.isle,D=I.fpDebug,f=I.fpState(),s=PP.BIOME.world().sites.home,k=s.dew,
        v=PP.DEW_KEEPER.read(),row={jar:k.jar,springLeft:k.springLeft,net:k.net,guest:k.guest,
          use:k.use,watered:k.watered,source:v.source,cups:v.cups,root:s.root,care:k.care};
      for(const x of Object.keys(row))if(row[x]!==expected[x]&&!(Math.abs(row[x]-expected[x])<1e-8))
        throw Error('重开时变化 '+x+' '+JSON.stringify({row,expected}));
      if(f?.hearth||f?.work)throw Error('重开后重复动作');
      return {...row,label:D.hotFromId(452)?.label};
    },expected);
    steps.push({name:'reload',...seen});console.log('reload',seen);
    fs.writeFileSync(path.join(out,'dew-use.json'),JSON.stringify({data,steps},null,2));
    await page.evaluate(prepare,false);
    await shot('last-cup',()=>{
      const {D,H,K,U,f,s,k,aim,paint,copy,tick,check,bag,set,tips,same,begin}=window.mist;
      set();const a=bag();check(a.site===U&&K.read().cups===1,'最后一杯初值错误');
      const entry=aim(452,false);begin(452);tick(1.823);
      k.frozen=true;tick(.025);check(!f.hearth,'结冰后继续舀');same(a,bag());k.frozen=false;
      aim(452,false);begin(452);tick(2.054);paint();
      const image=copy(),o=f._hero.ladle,surface=PP.DEW_HOUSE.opening(K.read());
      check(surface[2]>o.center[2]&&o.center[2]-PP.DEW_HOUSE.scoopSize.depth>PP.RAVINE.home.z+.391,'末杯没有入水或撞缸底');
      D.use();tick(1.995);same(a,bag());tick(.42);
      const b=bag();tick(2.55);
      check(!f.hearth&&b.site===0&&b.guest===a.guest+U&&b.use===a.use+U&&b.thirst===a.thirst+24,'最后一杯扣减不符');
      aim(452,false);check(!K.read().canDraw,'空缸还能舀水');const m=tips.length;D.use();tick(.57);
      check(tips.length>m&&!f.hearth&&!f.dewApproach,'空缸没有拒绝舀取');same(b,bag());
      return {entry,image,surface,center:o.center,wave:o.wave,a,b,denied:tips.at(-1)};
    });
  }
  const failures=steps.filter(r=>r.error);
  if(failures.length)throw Error(failures.map(r=>r.name+' '+r.error).join('\n'));
  return {steps:steps.length,proof:out};

}
runPlaytest(play,opts).catch(e=>{console.error(e);process.exitCode=1;});
