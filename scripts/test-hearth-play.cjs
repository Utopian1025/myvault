// 用独立存档摆在家具前。实际玩家入口与数字模拟分别验证，不改现有桌宠。
'use strict';
const path=require('node:path'),fs=require('node:fs');
const {runPlaytest}=require('./playtest-browser.cjs');
const out=path.resolve(process.argv[2]||'../Desktopia-evidence/B9/main/hearth');
const opts={persistOnReload:true,nativeGPU:process.env.DESKTOPIA_GPU==='1',viewport:{width:Number(process.argv[3])||1024,height:Number(process.argv[4])||662},
  async setup(page){
    page.setDefaultTimeout(120000);
    const fort=process.argv.find(x=>x.startsWith('--fort='))?.slice(7);
    if(fort)await page.route('**/fort.js*',r=>r.fulfill({status:200,
      contentType:'application/javascript; charset=utf-8',body:fs.readFileSync(fort,'utf8')}));
    await page.addInitScript(()=>{
      window.requestAnimationFrame=()=>0;
      let s=42017;Math.random=()=>((s=Math.imul(s,1664525)+1013904223>>>0)/4294967296);
    });
  }};
async function play(page){
  fs.mkdirSync(out,{recursive:true});
  console.log(await page.evaluate(async winter=>{
    const I=PP.isle,D=I.fpDebug,F=PP.FORT,g=PP.g3;
    if(!g.init())throw Error('缺 WebGL 2');
    const gl=g.canvas().getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info');
    const env=PP.env.get();PP.env.get=()=>({...env,time:{...env.time,phase:'day'},fx:{}});
    PP.season=()=>winter?'winter':'summer';
    Object.assign(PP.G.save.settings,{fpKeysHide:true,fpFull:true,fpMouse:false,isleBg:true,fpQ:'fine',islePix:false,fpDist:0,worldHigh:false,fpAdaptive:false});
    await PP.HORIZON.prepare(null).ready;
    if(!PP.JOURNEY.enter(true))throw Error('展开失败');
    const canvas=document.createElement('canvas');canvas.width=PP.G.W;canvas.height=PP.G.H;
    const ctx=canvas.getContext('2d');
    const check=(ok,msg)=>{if(!ok)throw Error(msg);};
    const f=I.fpState(),V=PP.CIV.st(),times=[],hits=[];
    const build=PP.PROTAGONIST.make,realNow=performance.now.bind(performance);
    PP.PROTAGONIST.make=(...params)=>{
      const start=realNow(),actor=build(...params);times.push(realNow()-start);
      if(!actor?.frame.eye.every(Number.isFinite)||!actor.frame.humanoid||!actor.frame.fore.every(pt=>pt.every(Number.isFinite)))throw Error('角色有无效坐标');
      return actor;
    };
    const paint=()=>{
      f.last=performance.now();f._cam=null;
      // renderBack 记录绘制异常并跳过该帧。保留实际异常，避免只留下缺少角色的二次错误。
      const original=console.error,errors=[];
      console.error=(...args)=>{errors.push(args.map(e=>e?.stack||String(e)).join(' '));original.apply(console,args);};
      try{ctx.clearRect(0,0,canvas.width,canvas.height);I.renderBack(ctx);I.renderFront(ctx);}
      finally{console.error=original;}
      check(!errors.length,errors.join('\n'));
      check(!f._herr&&f._hero,f._herr||'没有角色');
      const posed=f._hero.frame;
      // 负例故意把人塞进四面不通的盆背。正式 stageHero 在 tight 时避免反拍颈内，
      // 此处仍用完整模型单独核查头身。任何实际动作和能行走的正例都必须由引擎本帧绘制。
      if(window.hk?.sealed&&f._cam?.tight&&!posed.mesh){
        check(!f.work&&!f.auto&&!f._cam.third,'紧贴避障时不应启动花房操作');
        const m=new PP.g3.Mesh();
        check(PP.PROTAGONIST.draw(m,f.p,f._hero,false)&&m.p.length>0,'盆后紧贴时无法生成完整主角');
        window.hk.guard=(window.hk.guard||0)+1;
      }
      if(!(posed.mesh?.P.every(Number.isFinite)&&posed.face?.headMesh?.P.every(Number.isFinite)))
        check(false,'身体或头部未正常绘制 '+JSON.stringify({q:f.q,model:f.p.d.species,body:posed.mesh?.P.findIndex(x=>!Number.isFinite(x)),head:posed.face?.headMesh?.P.findIndex(x=>!Number.isFinite(x)),blocked:posed.headMove,eye:f._cam?.eye,third:f._cam?.third,tight:f._cam?.tight}));
      const actor=f._hero,spine=posed.rig;
      if(f.hearth?.quilt&&spine.lie>.003){
        check(actor.quilt?.key==='bedspread-'+f.hearth.quilt,'起卧时缺少实际盖在身上的被子');
        const q=actor.quilt.shape;
        check(q.P.length&&q.P.every(Number.isFinite)&&q.I.length>1000&&q.N.every(Number.isFinite),'被面缺失');
        check(actor.objects.filter(o=>o.key===actor.quilt.key).length===1,'重复绘制被子');
      }else check(!actor.quilt,'离床后身上仍有被子');
      const lost=gl.isContextLost(),error=gl.getError();
      check(!lost&&!error,'WebGL 错误 '+JSON.stringify({lost,error,work:f.work?.k,actor:f.p?.d?.species,eye:f._cam?.eye}));
    };
    const copy=()=>{
      const r=I.rect(),c=document.createElement('canvas');
      c.width=r.vw;c.height=r.vh;c.getContext('2d').drawImage(canvas,-r.vx0,-r.vy0);
      return c.toDataURL().split(',')[1];
    };
    const tick=t=>{for(let j=0,n=Math.ceil(t*60);j<n;j++){D.tick(t/n);check(!f._err,String(f._err));}};
    // 每个镜头对准真实可拾取网格，并在视角内寻找可见点，不能直接调用动作代替交互。
    function aimAt(pr){
      const cpu=pr.it?D.cpu().fitting.mesh:D.cpu(),p=cpu.p,m=cpu.m,pts=[],mean=[0,0,0];
      for(let i=0;i<m.length;i+=3)if(Math.floor(m[i]/32)===pr.id){
        const tri=[0,1,2].map(k=>(p[i*3+k]+p[i*3+3+k]+p[i*3+6+k])/3);
        pts.push(tri);for(let k=0;k<3;k++)mean[k]+=tri[k];
      }
      if(!pts.length)throw Error('无拾取面 '+pr.id);
      const eye=D.cam().eye;
      for(const vec of [mean.map(v=>v/pts.length),...Array.from({length:26},(_,i)=>pts[Math.floor(i*pts.length/26)])]){
        const [x,y,z]=vec.map((v,k)=>v-eye[k]);
        f.yaw=Math.atan2(y,x);f.pitch=Math.atan2(z*1.155,Math.hypot(x,y)*2.83);
        if(Math.abs(f.pitch)>1.3)continue;
        f._cam=null;
        if(D.hot()?.pr?.id===pr.id)return true;
      }
      if(pr.do==='pot'&&PP.G.save.settings.fpDist>0){
        // 肩后绕人物转，不能把角色头顶当成固定眼位。沿转身轴从盆沿向土面轻推，
        // 仍须准星光线照到实际网格，隔着身体或花房墙壁一律按失败处理。
        const [x,y]=F.GPOTS[pr.i],q=f.q,base=Math.atan2(y-q.v,x-q.u),attempts=[];
        for(const yaw of [0,.117,-.117,.234,-.234])for(const pitch of [-.214,-.338,-.445,-.513,-.622,-.752,-.912,-1.12,.01]){
          f.yaw=base+yaw;f.pitch=pitch;f._cam=f._camT=null;
          const cam=D.cam(),hot=D.hot();
          if(hot?.pr?.id===pr.id)return true;
          if(yaw===0)attempts.push([pitch,cam.yaw,cam.pitch,cam.eye,hot?.pr?.id]);
        }
        throw Error('盆前准星没有可用方向 '+JSON.stringify({id:pr.id,q,base,x,y,attempts}));
      }
      return false;
    }
    const begin=(id,advance=.76,range=null)=>{
      PP.HEARTH.stop(f);const pr=D.props().find(p=>p.id===id||p.do===id||p.f===id);check(pr,'missing '+id);
      let [u,v,lv]=pr.at,z=F.Z[lv];const room=F.RM[pr.room];
      if(pr.do==='pot'){
        const [x,y]=F.GPOTS[pr.i],d=Math.hypot(u-x,v-y);
        if(range==='around'||range==='blocked'){
          // 一个是窗缝内无出口的小格，另一个能绕到接水盘前。保留两处已复现过的反例。
          const face=Math.atan2(v-y,u-x),a=u,b=v,blocked=range==='blocked';
          const turn=face+(blocked?2:8*Math.PI/15),r=blocked?1.49:1.4;
          u=x+r*Math.cos(turn);v=y+r*Math.sin(turn);
          const h=D.surf(u,v,z+1.061).z;
          let barrier=false;
          for(let t=.05;t<.97;t+=.04)if(D.blocked(u+(a-u)*t,v+(b-v)*t,h))barrier=true;
          check(barrier&&F.inRoom(room,u,v,-.12),'原来的受阻点不再隔着花盆');
        }else if(range){u=x+(u-x)*range/d;v=y+(v-y)*range/d;}
        z=D.surf(u,v,z+1.061).z;
        check(Number.isFinite(z)&&!D.blocked(u,v,z)&&Math.abs(z-F.Z[lv])<.826,'花房起步点被挡 '+JSON.stringify([u,v,z]));
        // 下一工序人工摆回远处重新走。这与 where 中原地松手后的镜头交接分开，不能沿用上个盆的余角。
        f.auto=f.bankAim=f._potArc=f._camT=f.aim=null;
      }
      Object.assign(f.q,{u,v,z,lv});Object.assign(f,{camZ:z,yaw:pr.spot?Math.atan2(pr.spot.v-v,pr.spot.u-u):room?.c?Math.atan2(v-room.c[1],u-room.c[0]):room?.rot||0,pitch:-.478,air:false,vz:0,eyeH:6.55});
      f.keys.clear();f.p.n.energy=23;f.p.n.thirst=22;f._cam=null;
      if(pr.do==='pot'&&(range==='around'||range==='blocked')){
        const [x,y]=F.GPOTS[pr.i];
        f.yaw=Math.atan2(y-v,x-u);f.pitch=Math.atan2(1.86-z-f.eyeH,Math.hypot(x-u,y-v)*2.45);
        f._hero=f._cam=null;
      }
      if(id===114){
        const st=PP.COFFEE3D.station(D.props().find(q=>q.id===F.PK.coffee));
        const [x,y,h]=PP.COFFEE3D.point(st,1.571,.367,4.248),cam=D.cam();
        f.yaw=Math.atan2(y-v,x-u);f.pitch=Math.atan2(h-cam.eye[2],Math.hypot(x-u,y-v)*2.45);f._cam=null;
      }
      const item={k:'prop',pr};check(!D.fpRange(item),'unreachable '+id);paint();
      if(D.hot()?.pr?.id!==pr.id)aimAt(pr);
      const aim=D.hot();check(aim?.pr?.id===pr.id,'准星未命中 '+id+' '+aim?.label);
      if(advance!==false)D.use();
      hits.push([pr.id,aim?.pr?.id]);
      if(id==='desk'||id===111){check(f.deskPage,'没打开日记');return;}
      if(advance===false)return;
      check(f.hearth,'没启动 '+pr.id+' '+f.p.action);tick(advance);
    };
    const mid=PP.env.get(),sky=fx=>{PP.env.get=()=>({...mid,fx});};
    window.hk={f,tick,begin,V,D,times,hits,paint,copy,check,canvas,sky,aimAt};
    V.water=270;
    return [f.p.action,f.p.d.species,ext&&gl.getParameter(ext.UNMASKED_RENDERER_WEBGL),D.props().filter(p=>['wash','bath','drink','sleep','sit','read'].includes(p.do)).map(p=>p.do+p.id)];
  },process.argv.includes('--winter')));
  await page.evaluate(()=>Promise.all(['Desktopia Brush','Desktopia Ledger'].map(name=>document.fonts.load('17px "'+name+'"'))));
  if(process.argv.includes('--fine'))await page.evaluate(()=>PP.g3.fullWorld().then(()=>true));
  const linen=process.argv.find(x=>x.startsWith('--linen='))?.slice(8);
  if(linen)return require('./linen-play.cjs')(page,out,linen);
  if(process.argv.includes('--handoff'))return require('./test-hero-handoff.cjs')(page,out);
  const positions=process.argv.find(x=>x.startsWith('--switches='))?.slice(11);
  if(positions)return require('./switch-play.cjs')(page,out,positions);
  if(process.argv.includes('--bedside'))return require('./bedside-play.cjs')(page,out);
  if(process.argv.includes('--pier'))return require('./pier-play.cjs')(page,out);
  if(process.argv.includes('--desk'))return await writeDiary(page);
  const checks=[];
  const snap=async(name,code)=>{
    const result=await page.evaluate(op=>{
      const {f,tick,begin,paint,copy,D,V,times,check}=window.hk;
      for(const a of op)if(typeof a==='number')tick(a);else if(a==='E')D.use();else if(a==='off')PP.HEARTH.stop(f);else begin(a[0]);
      paint();const h=f.hearth;return {png:copy(),n:[f.p.n.thirst,f.p.n.energy].map(x=>+x.toFixed(2)),state:h?.state??'-',amount:h?.amount,w:+V.water.toFixed(4),ms:+times.at(-1)?.toFixed(2),eye:D.camera().eye.map(x=>+x.toFixed(2))};
    },code);
    fs.writeFileSync(path.join(out,name+'.png'),Buffer.from(result.png,'base64'));delete result.png;checks.push({name,...result});
    console.log(name,JSON.stringify(result));return result;
  };
  if(process.argv.includes('--seats'))return require('./test-castle-rest-play.cjs')(page,out,snap,checks);
  if(process.argv.includes('--sink'))return require('./test-castle-sink-play.cjs')(page,out,snap,checks);
  if(process.argv.includes('--beakers'))return require('./test-beaker-play.cjs')(page,out,snap,checks);
  if(process.argv.includes('--rest'))return await restViews(page,snap,checks);
  if(process.argv.includes('--tea'))return await drinkTea(page,snap,checks);
  if(process.argv.includes('--steam'))return await mist(page,snap,checks);
  if(process.argv.includes('--dinner'))return await meal(page,snap,checks);
  if(process.argv.includes('--coat'))return await wardrobe(page,snap,checks);
  if(process.argv.includes('--learn'))return await jarLesson(page,snap,checks);
  if(process.argv.includes('--kit'))return await gearTest(page,snap,checks);
  if(process.argv.includes('--herb'))return await testSprouts(page,snap,checks);
  if(process.argv.includes('--glass'))return await glassViews(page,snap,checks);
  if(process.argv.includes('--easel'))return await easel(page,snap,checks);
  if(process.argv.includes('--scope'))return await scope(page,snap,checks);
  if(process.argv.includes('--wood'))return await firewood(page,snap,checks);
  await snap('a-cup',[[142]]);
  await snap('b-stream',['E',.84]);
  await snap('c-water',[1.35]);
  await snap('d-sip',['E',.76]);
  await snap('e-bench',[[140]]);
  await snap('f-book',[[146]]);
  await snap('g-fold',['E',.197]);
  await snap('g-turn',[.133]);
  await snap('g-back',[.118]);
  await snap('g-fish',[.53]);
  await snap('g-lamp',['E',.88]);
  const sit=await snap('h-bed',[[166]]);
  await page.keyboard.press('e');
  const mid=await snap('h-lie',[.75]);
  const lying=await snap('i-blanket',[.71]);
  await page.evaluate(()=>{
    const {f,D,check}=window.hk;
    const cam=D.camera(),bed=PP.FORT.RM.bedroom,r=bed.deg*Math.PI/180;
    const [x,y]=cam.eye.map((v,i)=>v-bed.c[i]);
    check(Math.abs(x*Math.cos(r)+y*Math.sin(r)-4.377)<.035&&Math.abs(y*Math.cos(r)-x*Math.sin(r)+1.162)<.035,'没有靠在近侧枕头上');
  });
  const wake=await snap('j-wake',[4,'E',1.8]);
  if(sit.state!=='sit'||mid.state!=='lie'||lying.state!=='lie'||wake.state!=='-'
    ||sit.n[1]!==mid.n[1]||wake.n[1]<=lying.n[1])throw Error('起卧顺序或恢复时机错误');
  await page.evaluate(()=>window.hk.begin(166));
  await page.keyboard.press('e');
  await page.evaluate(()=>{
    const {f,tick,check}=window.hk;tick(1.5);const {yaw,pitch}=f.hearth;
    window.dispatchEvent(new Event('blur'));
    check(!f.hearth&&f.p.eyes==='open'&&f.pitch===pitch&&f.yaw===yaw&&f._hpit===pitch,'失焦后仍在床上');
  });
  await snap('k-cloth',[['wash'],'E',.45]);
  const soak=await snap('l-basin',[['bath'],'E',1.25]);
  const rub=await snap('l-face',['E',.51]);
  const dry=await snap('l-towel',[.87]);
  const outOfBath=await snap('l-out',['E',.82]);
  if(soak.state!=='soap'||rub.state!=='wring'||dry.state!=='clean'||outOfBath.state!=='-'
      ||outOfBath.eye[2]-soak.eye[2]<1.6)throw Error('浴缸镜头未落到水边或起身时未归位');
  await page.evaluate(()=>{
    const {f,V}=window.hk;PP.HEARTH.stop(f);
    V.water=0;V.reserve=6;PP.econ.E().hearth.cups={};
  });
  await snap('m-pump',[[142],'E',.48]);
  await snap('n-primed',[.51]);
  const hits=await page.evaluate(()=>window.hk.hits);console.log('hits',hits);
  fs.writeFileSync(path.join(out,'live.json'),JSON.stringify({checks,hits},null,2));
  return {count:checks.length};
}
async function restViews(page,snap,checks){
  const states=[];
  async function camera(which){
    await page.evaluate(which=>{
      const {f}=window.hk,settings=PP.G.save.settings;
      settings.fpDist=which?4:0;f.camD=settings.fpDist;
      f.orbit=which?{yaw:f.hearth.face+which[0],pitch:which[1]}:null;
      f._cam=f._camT=null;
    },which);
  }
  async function inspect(name,view,op=[]){
    await camera(view);
    const picture=await snap(name,op);
    const row=await page.evaluate(()=>{
      const {f,D,check}=window.hk,cam=D.camera(),a=f._hero,v=a.frame;
      return {dist:cam.third,eye:a.eyeWorld,wrist:v.fore[0],toe:v.hind[0],lie:v.rig.lie,
        cover:a.quilt?.key,kind:f.hearth?.kind,slot:a.who};
    });
    states.push({name,...row});
    console.log('pose',name,JSON.stringify(row));
    if(view&&row.dist<.6)throw Error('跟随相机过近 '+name);
    if(!view&&row.dist>.1)throw Error('第一视角仍在身后 '+name);
    return picture;
  }
  const side=[1.91,-.48],foot=[Math.PI,-.47],high=[2.46,-.849];
  await inspect('00-bed-first',null,[[166]]);
  await inspect('01-bed-seated',side);
  await camera(null);await page.keyboard.press('e');
  await inspect('02-settle-first',null,[.372]);
  await inspect('03-pull',side,[.274]);
  await inspect('04-pull-first',null);
  await inspect('05-asleep',high,[.536]);
  await inspect('06-asleep-side',side);
  await inspect('07-asleep-front',foot);
  await inspect('08-asleep-first',null);
  await page.keyboard.press('e');
  await inspect('09-wake',side,[.424]);
  await inspect('10-stood',null,[1.546]);
  const placed=await page.evaluate(()=>window.hk.D.props().filter(p=>['armchair','bed','stool','chair','rocker0'].includes(p.f)).map(p=>p.f));
  for(const key of [...new Set(placed)]){
    await inspect('rest-'+key,null,[[key]]);
    await inspect('rest-'+key+'-side',high);
    if(key==='bed'){
      await camera(null);await page.keyboard.press('e');
      await inspect('rest-bed-lie',high,[1.4]);
    }
  }
  await camera(null);
  const hits=await page.evaluate(()=>window.hk.hits);
  fs.writeFileSync(path.join(out,'rest-play.json'),JSON.stringify({checks,states,hits},null,2));
  return {count:checks.length,hits};
}
async function firewood(page,snap,checks){
  const pathlog=[];
  const key=()=>page.keyboard.press('e');
  await page.evaluate(()=>{
    const {f,begin}=window.hk;
    PP.worldTime?.flush();
    Object.assign(PP.isle.fort(),{fuel:5,rack:105});
    begin(152,false);
  });
  async function transit(id){
    const trace=await page.evaluate(id=>{
      const {f,tick,check,D,paint}=window.hk;
      check(f.auto?.address?.pk===id,'没有向目的地引路 '+id+' '+JSON.stringify([f.q,f.auto,f.hearth?.state,D.hot()?.label]));
      const t=D.props().find(p=>p.id===id);
      let steps=0,route=f.auto.pts.length;
      const start=[f.q.u,f.q.v];
      do{tick(1/30);steps++;}while(f.auto&&steps<36*30);
      tick(.1);paint();
      const end=[f.q.u,f.q.v],hit=D.hot()?.pr?.id;
      const trace={id,start,end,steps,route,w:f.wood,hit,target:t.target,at:t.at,pitch:f.pitch,hot:D.hot()?.label};
      check(!f.auto&&Math.hypot(f.q.u-t.at[0],f.q.v-t.at[1])<.85&&hit===id,'行走或到达后对准错误 '+JSON.stringify(trace));
      return trace;
    },id);
    pathlog.push(trace);console.log(trace);
  }
  await snap('a-cold',[]);
  await key();await transit(155);
  await snap('b-rack',[]);
  await key();await snap('c-pick',[.44]);
  await page.keyboard.press('Escape');
  const test=async(q,w,r)=>page.evaluate(([phase,wood,stock])=>{
    const {f,check}=window.hk;
    const rack=PP.CIV.woodpile(),fuel=PP.isle.fort().fuel;
    check((f.hearth?.state||'-')===phase&&(f.wood||0)===wood&&Math.abs(stock-rack)<.05,
      '动作或柴量不符 '+JSON.stringify([phase,wood,stock,f.hearth?.state,f.wood,rack,fuel]));
    return fuel;
  },[q,w,r]);
  await test('-',0,105);
  await key();await snap('d-lift',[.64]);
  await snap('e-carry',[.54]);
  await test('carry',35,105);
  await key();
  await snap('f-trip',[.77]);
  await page.keyboard.press('Escape');await test('-',0,105);
  await page.evaluate(()=>{const {f,check,begin}=window.hk;check(!f.auto,'放回柴后仍然在跟走');begin(155,false);});
  await key();
  await snap('g-walk',[1.13]);
  await key();await transit(152);
  await snap('h-return',[]);
  await key();await snap('i-stove',[.53]);
  const old=await test('feed',35,105);
  await snap('j-spark',[.283]);const hot=await test('feed',0,70);
  if(Math.abs(hot-old-35)>.12)throw Error('未逐份扣柴 '+[hot,old]);
  await snap('k-fire',[.57]);await snap('l-warm',[.625]);
  await test('-',0,70);
  const stored=await page.evaluate(()=>{PP.save.write();return PP.isle.fort().fuel;});
  await page.reload();await page.waitForFunction(()=>PP.started,null,{polling:46});
  const back=await page.evaluate(()=>({rack:PP.CIV.woodpile(),fuel:PP.econ.E().fort.fuel}));
  if(Math.abs(back.rack-70)>.15||Math.abs(stored-back.fuel)>.15)throw Error('重开柴量错误 '+JSON.stringify(back));
  fs.writeFileSync(path.join(out,'fire.json'),JSON.stringify({pathlog,checks,back},null,2));
  return {guided:pathlog.length,visits:checks.length,stored,back};
}
async function drinkTea(page,snap,checks){
  const start=await page.evaluate(()=>{
    const {f,begin,check,V}=window.hk;
    // 日常用水有独立的现实时间计量。先结算，再固定本次动作的环境时钟。
    const now=Date.now();Date.now=()=>now;PP.worldTime.flush();
    PP.econ.E().fort.fuel=74;PP.econ.E().hearth={};
    V.water=.24;V.reserve=0;
    check(PP.econ.give('tea',1),'茶叶不可用');
    // 截获正式渲染传给城堡的标志和真实 114 拾取面，额外检查撒叶末尾与已泡好未收壶的帧。
    const F=PP.FORT,draw=F.dyn;
    F.dyn=function(o,...rest){
      let n=0,foot=Infinity,top=-Infinity;
      const capture=o?.capturePet;
      // 机内可能走角色批次，也可能将同一块缓存铺回顶点流。从真正提交的一侧取数。
      const args=capture?{...o,capturePet:(t,P,N,code)=>{
        const ok=capture(t,P,N,code);
        if(ok&&(code>>5)===114){
          n+=t.I.length;
          for(let j=2;j<P.length;j+=3){foot=Math.min(foot,P[j]);top=Math.max(top,P[j]);}
        }
        return ok;
      }}:o;
      const mesh=draw.call(this,args,...rest);
      if(o&&'teapot' in o){
        const m=mesh.m,p=mesh.p;
        for(let i=0;i<m.length;i++)if((m[i]>>5)===114){n++;foot=Math.min(foot,p[3*i+2]);top=Math.max(top,p[3*i+2]);}
        window.hk.counter={flag:!!o.teapot,visible:n/3,foot,top};
      }
      return mesh;
    };
    begin(114,false);
    return PP.econ.count('tea');
  });
  const log=[];
  async function see(name,op,phase,n=0,carried=phase==='cup'||phase==='pour'){
    const v=await snap(name,op);if(v.state!==phase||n&&n!==v.amount)throw Error('茶壶状态不符 '+JSON.stringify(v));
    const now=await page.evaluate(()=>{
      const {f,V}=window.hk;
      const gear=PP.PROTAGONIST.report(f._hero).gear;
      const body=gear.filter(e=>e[0]==='copperPot'),bail=gear.filter(e=>e[0]==='copperLoop');
      const st=PP.COFFEE3D.station({do:'coffee',it:PP.FORT.CAFE});
      return {items:PP.econ.count('tea'),cup:PP.econ.E().hearth.tea,hot:f.hearth?.hot,water:V.water,
        ...window.hk.counter,hand:!!f.hearth?.teaInHand,body,bail,rest:PP.COFFEE3D.point(st,1.571,.367,3.787)};
    });
    log.push({name,...now});
    if(now.hand!==carried||now.flag!==now.hand||now.body.length!==+carried||now.bail.length!==+carried||
      (carried?now.visible!==0:!(now.visible>=50&&Math.abs(now.foot-now.rest[2])<.027)))
      throw Error('铜壶桌面、提梁、实物数量或底座离台 '+name+' '+JSON.stringify(now));
    return now;
  }
  await see('a-clay',[],'-');
  await page.keyboard.press('e');
  await see('b-sprig',[.76],'leaves');
  await see('c-scatter',['E',.55],'scatter');
  await see('c-raise',[.322],'scatter',0,true);
  const dry=await see('d-empty',[.508],'cup');
  if(dry.items!==start-1||dry.water!==.24||dry.cup?.cup!=='114')throw Error('茶与水扣错');
  await page.keyboard.press('Escape');
  await see('e-counter',[.16],'-');
  await see('f-lift',[[114]],'cup');
  await see('g-jet',['E',.92],'pour');
  await see('g-lower',[1.079],'drink',3,true);
  const warm=await see('h-tea',[.841],'drink',3);
  if(!warm.hot||warm.water>1e-5||!warm.cup?.brew)throw Error('第一壶未泡好');
  await see('i-cup',['E',.76],'sip',2);
  await page.keyboard.press('Escape');
  await see('j-recover',[[114]],'drink',2);
  await see('k-drink',['E',1.53],'drink',1);
  const last=await see('l-table',['E',2.48],'-');
  if(last.cup||last.items!==start-1)throw Error('同一杯重复扣茶叶');
  const report={shots:checks.length,start,log};
  fs.writeFileSync(path.join(out,'tea.json'),JSON.stringify(report));return report;
}
async function mist(page,snap,checks){
  const start=await page.evaluate(()=>{
    const {f,begin,check,V}=window.hk;
    const now=Date.now();Date.now=()=>now;PP.worldTime.flush();
    PP.econ.E().fort.fuel=44;V.water=6;V.reserve=0;begin(120,false);
    const q=f.q;
    return {fuel:PP.econ.E().fort.fuel,water:V.water,pos:[q.u,q.v,q.z],view:[f.yaw,f.pitch]};
  });
  async function see(name,op,phase){
    const v=await snap(name,op);if(v.state!==phase)throw Error('窗台或蒸房状态不符 '+JSON.stringify(v));
    return await page.evaluate(()=>{
      const {f,V}=window.hk;const q=f.q;
      return {fuel:PP.econ.E().fort.fuel,water:V.water,pos:[q.u,q.v,q.z],view:[f.yaw,f.pitch],spray:f.hearth?.plume,heat:f.hearth?.hot};
    });
  }
  const close=(a,b)=>Math.abs(a-b)<.001,match=(a,b)=>a.every((t,i)=>close(t,b[i]));
  await see('a-pot',[],'-');
  await page.keyboard.press('e');
  await see('b-pail',[.875],'steam');
  await see('c-full',['E',.368],'ladle');
  const wet=await see('d-jet',[.381],'ladle');
  if(!wet.spray||!wet.heat||!close(start.water-.16,wet.water)||!close(start.fuel-.36,wet.fuel))throw Error('热石无反馈 '+JSON.stringify(wet));
  await see('e-mist',[1.02],'steam');
  await see('f-mist',[1.52],'steam');
  await page.keyboard.press('Escape');
  await see('g-rise',[.253],'rise');
  const back=await see('g-step',[.45],'-');
  if(!match(start.pos,back.pos)||!match(start.view,back.view))throw Error('离开凳子后没有回到原位');
  await page.evaluate(()=>PP.econ.E().fort.fuel=0);
  const cold=await see('h-cold',[[120]],'steam');
  if(cold.heat)throw Error('炉膛空了仍然能烧蒸汽');
  const paths=[];
  for(const id of [110,112]){
    await page.evaluate(id=>window.hk.begin(id,false),id);
    const near=await see('i-'+id,[],'-');
    await page.keyboard.press('e');await see('j-'+id,[1.1],'lookout');
    await page.evaluate(()=>{const {f}=window.hk;f.yaw-=.641;f.pitch+=.28;});
    await see('k-'+id,[.23],'lookout');
    const ret=await see('l-'+id,['E',.883],'-');
    if(!match(near.pos,ret.pos))throw Error('离开窗框后位置变了 '+JSON.stringify([near,ret]));
    paths.push({id,near,ret});
  }
  const report={shots:checks.length,start,wet,back,cold,paths};
  fs.writeFileSync(path.join(out,'steam.json'),JSON.stringify(report));return report;
}
async function meal(page,snap,checks){
  const roster=process.argv.includes('--roster'),quick=process.argv.includes('--short');
  const ids=await page.evaluate(()=>{
    const {f,begin,check}=window.hk;
    const stamp=Date.now();let now=stamp;window.hk.jump=n=>now+=n;Date.now=()=>now;PP.worldTime.flush();
    const ids=Object.keys(PP.LIFE.DISH).map(k=>'d_'+k);
    for(const id of [...ids,'pickle','cabbage']){
      const n=PP.econ.count(id);if(n)check(PP.econ.give(id,-n),'清空隔离档'+id);
    }
    delete f.p.d.plate;delete PP.econ.E().pickleAt;
    PP.CIV.st().know.ferment=stamp;PP.econ.give('cabbage',2);
    f.p.n.hunger=0;begin(143,false);
    return ids;
  });
  async function see(name,op,expected){
    const item=await snap(name,op);
    if(item.state!==expected)throw Error('进食动作 '+expected+' '+JSON.stringify(item));
    return page.evaluate(()=>{
      const {f}=window.hk,id=f.hearth?.dish;
      return {id,half:f.hearth?.half,count:id?PP.econ.count(id):0,left:PP.econ.tableLeft(f.p),
        hunger:f.p.n.hunger,chair:f.hearth?.chair,energy:f.p.n.energy,q:f.q};
    });
  }
  if(!quick){
    const near=await see('a-before',[],'-');
    await page.keyboard.press('e');
    await see('b-bare',[.82],'bare');
    await page.keyboard.press('e');
    const path=await page.evaluate(()=>{
      const {f,check,D,tick,paint}=window.hk;
      check(f.auto?.address?.pk===141,'没找到厨房的路');
      const pts=f.auto.pts.length,trace=[f.auto.address,...f.auto.pts];
      let steps=0;while(f.auto&&steps<60*35){
        if(!(steps%24)){const q=f.q;trace.push([+q.u.toFixed(3),+q.v.toFixed(3),q.z,D.blocked(q.u,q.v,q.z),f.auto.i]);}
        steps++;tick(1/60);
      }
      tick(.245);
      check([f.pitch,f.yaw,f.q.u,f.q.v,...D.cam().eye].every(Number.isFinite),'无效到达视线 '+JSON.stringify([trace,f.q,D.cam(),f.yaw,f.pitch]));
      paint();
      const hit=D.hot()?.pr?.id;
      const goal=D.props().find(p=>p.id===141).at;
      return {hits:window.hk.hits,pts,steps,trace,hit,goal,auto:!!f.auto,q:f.q,look:[f.yaw,f.pitch]};
    });
    await see('c-kitchen',[],'-');
    console.log('去灶台',path);
    if(path.auto||path.hit!==141||Math.hypot(path.goal[0]-path.q.u,path.goal[1]-path.q.v)>.9)throw Error('没到灶台 '+JSON.stringify(path));
    if(process.argv.includes('--route'))return {near,path};
  }
  await page.evaluate(()=>{
    const {begin}=window.hk;
    PP.econ.give('d_carrotsoup',1);PP.econ.give('d_milkbread',1);PP.econ.give('d_lavendertea',1);
    begin(143,false);
  });
  await page.keyboard.press('e');
  const plate=await see('d-plate',[1.136],'plate');
  await page.keyboard.press('ArrowRight');
  const bread=await see('e-bread',[.51],'plate');
  await page.keyboard.press('ArrowRight');
  const milk=await see('f-lavender',[.494],'plate');
  if([plate.id,bread.id,milk.id].join('/')!=='d_carrotsoup/d_milkbread/d_lavendertea')throw Error('上菜或翻菜有误');
  await see('g-beaker',['E',.674],'bite');
  await page.keyboard.press('Escape');
  await see('h-return',[],'-');
  if(await page.evaluate(()=>PP.econ.count('d_lavendertea'))!==1)throw Error('未入口就扣掉了饮料');
  await see('i-seated',[[143]],'plate');
  await page.keyboard.press('e');
  await see('j-dip',[.344],'bite');
  const near=await see('k-spoon',[.32],'bite');
  const mid=await see('l-finish',[.321],'bite');
  if(!mid.left||near.count!==1||mid.count!==0||mid.hunger<=near.hunger)throw Error('送到嘴边没有按份结算 '+JSON.stringify({near,mid}));
  const half=await see('m-half',[.686],'plate');
  await page.keyboard.press('Escape');
  const saved=await page.evaluate(()=>{
    const {f}=window.hk;PP.save.write();
    return {count:PP.econ.count('d_carrotsoup'),left:PP.econ.tableLeft(f.p)};
  });
  const again=await see('n-resume',[[143]],'plate');
  if(!again.half||again.left!==plate.id||again.left!==saved.left||saved.count!==0)throw Error('回到同一张桌子没吃到剩菜');
  const empty=await see('o-empty',['E',1.527],'empty');
  if(empty.count||empty.left||half.hunger>=empty.hunger)throw Error('第二口结算出错');
  await see('p-stand',['E',.743],'-');
  if(roster){
    await page.evaluate(ids=>{for(const id of ids)if(!PP.econ.count(id))PP.econ.give(id,1);},ids);
    for(const id of ids){
      await page.evaluate(id=>{
        const {f,begin,check,tick}=window.hk;
        begin(143);
        for(let i=0;i<35&&f.hearth.dish!==id;i++)PP.HEARTH.aim(f,'ArrowRight',true);
        check(f.hearth.dish===id,'没有这道菜 '+id);
        tick(.48);
      },id);
      await see('food-'+id,[],'plate');
      await see('bite-'+id,['E',.66],'bite');
      await page.keyboard.press('Escape');
    }
  }
  const jar=await see('q-jar',[[121]],'bare');
  await see('r-drop',['E',.336],'seal');
  await see('s-lid',[.536],'seal');
  await see('t-close',[.87],'bare');
  await page.keyboard.press('Escape');
  const sealed=await page.evaluate(()=>{
    const wait=PP.econ.E().pickleAt-Date.now();
    window.hk.jump(wait);
    return {wait,count:PP.econ.count('cabbage'),pickled:PP.econ.count('pickle')};
  });
  if(sealed.wait!==1800000||sealed.count||sealed.pickled)throw Error('封坛日程错误 '+JSON.stringify(sealed));
  await see('u-ripe',[[121]],'bare');
  await see('v-open',['E',.879],'seal');
  const pick=await see('w-bowl',[.775],'plate');
  await see('x-nibble',['E',.66],'bite');
  const tasted=await see('y-ate',[.909],'empty');
  await see('z-home',['E',.791],'-');
  if(pick.count!==3||tasted.count!==2||tasted.left)throw Error('腌菜份量不符');
  const report={plate,bread,milk,near,mid,half,saved,again,empty,jar,sealed,pick,tasted,recipes:roster?ids.length:3};
  fs.writeFileSync(path.join(out,'meal.json'),JSON.stringify({report,checks},null,2));return report;
}
async function wardrobe(page,snap,checks){
  const info=await page.evaluate(()=>{
    const {begin,D,f,check}=window.hk;
    window.hk.pocket=()=>PP.econ.E().fish;
    begin(119,false);
    check(!f.p.d.rainCape,'新档不该穿着雨披');
    return {id:f.p.d.id,cash:window.hk.pocket()};
  });
  await snap('a-rainroom',[]);
  await page.evaluate(()=>{
    const {f,D,check}=window.hk;D.use();
    check(f.p.d.rainCape,'没有穿上雨披');
    f._dressAt=performance.now()-423;
  });
  await snap('b-tie',[]);
  await page.evaluate(()=>{
    const {f,D,sky,check,paint}=window.hk;
    sky({wind:.65,rain:.93,cloud:.86,dark:.05});
    f._dressAt=0;paint();
    check(!f._hoodOn,'室内错误出现兜帽');
    PP.save.write();
    const s=JSON.parse(localStorage.getItem('pixelpets.save.v1'));
    check(JSON.stringify(s).includes('rainCape'),'雨具没有存档');
  });
  await snap('c-inside',[]);
  await page.evaluate(()=>{
    const {f,D,sky,check,paint}=window.hk;
    let here;
    for(let v=53;v>=45&&!here;v-=.25)for(const u of [24,22,26,23,25,21,27,19,29]){
      const g=D.surf(u,v,.88);
      if(g.lv!==1||D.blocked(u,v,g.z)||D.surf(u,v,67).z>g.z+1.5)continue;
      here=g;Object.assign(f.q,{u,v,z:g.z,lv:1});break;
    }
    check(here,'没有在花廊外找到露天站位');
    Object.assign(f,{yaw:-2.15,pitch:-.073,camZ:0,_cam:null});
    f.q.z=f.camZ=here.z;paint();
    check(f._hoodOn,'室外下雨兜帽未生效 '+JSON.stringify(f.q));
  });
  await snap('d-rain',[]);
  await page.evaluate(()=>{
    const {f,D,sky,check,paint}=window.hk;
    sky({wind:.77,snow:.84,cloud:.5,dark:.1});
    paint();check(f._hoodOn,'下雪未生效');
  });
  await snap('e-snow',[]);
  await page.evaluate(()=>{
    const {f,D,sky,check,paint}=window.hk;
    sky({});paint();check(!f._hoodOn,'天晴后仍有兜帽');
  });
  await snap('f-fair',[]);
  await page.evaluate(()=>{
    const {f,D,sky,check,paint,begin}=window.hk;
    begin(119,false);
    f.air=true;D.use();check(f.p.d.rainCape,'腾空时仍能脱下雨披');
    f.air=false;D.use();
    check(!f.p.d.rainCape,'没能收起雨具');
    f._dressAt=0;
  });
  await snap('g-return',[]);
  for(const [id,sel] of [[115,'.craftpick'],['parts','.craftpick'],[149,'.relic-book'],[151,'.routebook']]){
    const rect=await page.evaluate(({id,sel})=>{
      const {f,D,begin,paint,check}=window.hk;
      const end=PP.ui.toast('喝水提醒','remind',true);
      PP.ui.toast('场景上一条短提示',2.3);
      begin(id,false);D.use();paint();
      check(document.querySelector('#ui .toast.remind')?.textContent.includes('喝水提醒'),'打开了卷册却漏掉提醒 '+id);
      check(!document.querySelector('#ui .toast.info'),'打开卷册后仍有旧互动提示 '+id);
      end();
      const live=document.getElementById('stage'),screen=live.getContext('2d');
      screen.save();screen.resetTransform();screen.clearRect(0,0,live.width,live.height);
      screen.drawImage(window.hk.canvas,0,0,live.width,live.height);screen.restore();
      const el=document.querySelector(sel);
      check(el,'物品没有打开对应入口 '+id+' '+D.hot()?.label);
      return [el.clientWidth,el.clientHeight,el.scrollHeight,el.className];
    },{id,sel});
    await page.evaluate(()=>document.fonts.ready.then(()=>true));
    await page.waitForTimeout(460);
    await page.screenshot({path:path.join(out,'h-'+id+'.png')});
    await page.evaluate(()=>PP.hud.close());
    await page.evaluate(selector=>{
      window.hk.check(!document.querySelector(selector),'没能关闭 '+selector);
    },sel);
    checks.push({id,popup:rect});
  }
  await page.evaluate(({cash})=>{
    const {pocket,check,hits}=window.hk;
    check(pocket()===cash,'开箱仍改变鱼干数量');
    check(hits.length===6&&hits.every(([id,hit])=>id===hit),'准星没有命中');
  },info);
  const report={info,checks};
  fs.writeFileSync(path.join(out,'coat.json'),JSON.stringify(report,null,2));
  return report;
}
async function jarLesson(page,snap,checks){
  const pick=await page.evaluate(()=>{
    const {f,begin,check}=window.hk;
    check(PP.CRAFT.jar()==='learn','不是从未学过的新手开始');
    begin(121,.77);check(f.hearth.state==='bare','腌菜坛不是空的');
    return PP.CRAFT.jarHint();
  });
  await snap('a-invite',[]);
  await page.evaluate(()=>window.hk.D.use());
  await page.waitForFunction(()=>PP.isle.dest()==='jungle',null,{polling:50,timeout:43000});
  await snap('b-valley',[]);
  const trip=await page.evaluate(()=>{
    const {f,D,check}=window.hk;
    const initial={id:PP.isle.dest(),goal:f.mapGoal?.id,pos:{...f.q}};
    let frames=0,hits=0;
    while((f.mapGoal||f.auto||frames<60)&&frames<5400){
      frames++;D.tick(1/60);
      if(D.blocked(f.q.u,f.q.v,f.q.z,7.8))hits++;
    }
    const site=PP.WILDLANDS.stance(PP.isle.dest());
    return {initial,frames,hits,here:{...f.q},site,remaining:Math.hypot(f.q.u-site.u,f.q.v-site.v),
      learnedEarly:PP.CIV.has('ferment'),hit:D.hot()?.k,prompt:D.hot()?.label,
      more:!!PP.WILDLANDS.approach(PP.isle.dest(),f.q)};
  });
  console.log(JSON.stringify(trip));await snap('c-bench',[]);
  const lesson=await page.evaluate(()=>{
    const {D,f,tick}=window.hk;
    D.use();tick(.78);
    const grip=PP.WILDLANDS.grasp(PP.isle.dest(),f.q);
    const reach=grip?Math.hypot(grip.right[0]-f.q.u,grip.right[1]-f.q.v):null;
    return {learned:PP.CIV.has('ferment'),next:PP.CRAFT.jar(),hit:D.hot()?.label,grip,reach};
  });
  await snap('d-crush',[]);
  const report={pick,trip,lesson};
  fs.writeFileSync(path.join(out,'lesson.json'),JSON.stringify(report,null,2));
  if(trip.hits||trip.more||trip.hit!=='lmk'||!lesson.learned||trip.frames>=5400||
     trip.learnedEarly||trip.remaining>.064||lesson.reach===null||lesson.reach>1.05)throw Error('腌菜坛路线 '+JSON.stringify(report));
  return report;
}
async function testSprouts(page,snap,checks){
  const all=process.argv.includes('--varieties'),clipped=[],angles=[],long=process.argv.includes('--approach');
  const option=k=>process.argv.find(x=>x.startsWith('--'+k+'='))?.split('=')[1];
  const collect=process.argv.includes('--transfer'),around=process.argv.includes('--around');
  const steering=[],ebb=process.argv.includes('--ebb');
  const ids=await page.evaluate(({all,subject,distance,ebb})=>{
    const {D,paint,check,f}=window.hk,c=PP.econ;
    if(subject){
      const coat=PP.SPECIES[subject].coats[0];
      f.p.d.species=subject;f.p.d.coat=coat;f.p.pal=PP.Pet.create(subject,coat,'花匠').pal;
      f._hero=null;
    }
    PP.G.save.settings.fpDist=f.camD=distance;
    f._cam=f._camT=null;
    paint();
    window.addEventListener('keydown',e=>{if(e.key==='Escape')setTimeout(()=>window.escTaken=[e.code,e.target?.tagName,e.defaultPrevented],0)},true);
    const here=Date.now();window.added=0;Date.now=()=>here+window.added;
    // 每张静帧从 tick 到保存使用同一时刻。慢机若在两次绘制之间阻塞，不能把下一个时段误当成这一帧。
    // 只在花房 where 里停住时间，走近、转身、按键及动作的实际时长不变。性能仍取外层真实时钟。
    const descriptor=Object.getOwnPropertyDescriptor(performance,'now'),now=performance.now.bind(performance);
    window.hk.holdFrame=hold=>{
      if(hold){
        const mark=now();
        Object.defineProperty(performance,'now',{configurable:true,value:()=>mark});
      }else if(descriptor)Object.defineProperty(performance,'now',descriptor);
      else delete performance.now;
    };
    const names=ebb?['lotus','glowshroom','lotus','seagrape','lotus']:all?PP.LIFE.RARE_IDS:['moonfern','bellflower','lotus','glowshroom'];
    window.hk.whole=D.cpu();
    window.hk.original=f.p.d.id;
    c.E().econBees=false;
    for(const name of names)check(c.give('r_'+name,2),'没有材料 '+name);
    return names;
  },{all,ebb,subject:option('species'),distance:Number(option('distance'))||0});
  const inspect=async (at,label,verb,germ,abort=false)=>{
    const detour=around&&at===2&&verb==='sow'&&!abort;
    const rect=await page.evaluate(({at,verb,germ,range})=>{
      const {begin,f,D,paint,tick,check}=window.hk;
      check(!f.work&&!f.hearth,'上一动作没有结束 '+JSON.stringify(f.work?.verb));
      window.hk.sealed=range==='blocked';
      begin(160+at,false,range);
      D.use();paint();
      const stage=document.getElementById('stage'),ctx=stage.getContext('2d');
      ctx.save();ctx.resetTransform();ctx.clearRect(0,0,stage.width,stage.height);
      ctx.drawImage(window.hk.canvas,0,0,stage.width,stage.height);ctx.restore();
      const panel=document.querySelector('.herb-page');
      check(panel?.dataset.scroll==='letter','没有打开种植札记 '+D.hot()?.label);
      const sel=panel.querySelector('select');
      if(germ&&sel){
        sel.value=germ;
        sel.dispatchEvent(new Event('change',{bubbles:true}));
      }
      const el=panel.querySelector('[data-herb="'+verb+'"]');
      check(el,'缺少 '+verb+' '+panel.textContent);
      for(const which of [panel,document.querySelector('.scrollwork')])for(const a of which.getAnimations())a.finish();
      const r=panel.getBoundingClientRect(),b=el.getBoundingClientRect(),body=panel.querySelector('.body');
      check(!panel.textContent.includes('undefined'),'图文缺失');
      if(germ&&!PP.LIFE.PL[germ].flowering)check(!/授粉|开花|花粉|刷花/.test(panel.textContent),'非开花植物仍在授粉');
      return {name:el.innerText,w:r.width,h:r.height,dx:body.scrollWidth-body.clientWidth,dy:body.scrollHeight-body.clientHeight,
        inside:r.x>0&&r.y>0&&r.right<innerWidth&&r.bottom<innerHeight&&b.top>r.top&&b.bottom<=r.bottom,
        touch:el.contains(document.elementFromPoint(b.left+b.width*.5,b.top+b.height*.5))};
    },{at,verb,germ,range:abort==='closed'?'blocked':detour?'around':long||abort?2.946:null});
    if(!rect.inside||rect.dx>1||!rect.touch)clipped.push([label,rect]);
    if(label)await page.screenshot({path:path.join(out,label+'.png')});
    await page.locator('.herb-page [data-herb="'+verb+'"]').click();
    rect.walk=await page.evaluate(({verb,abort,at,detour})=>{
      const {check,f,D,tick}=window.hk;
      check(!document.querySelector('.herb-page'),'没有收起卷面');
      const [x,y]=PP.FORT.GPOTS[at],steps=[];
      if(abort==='closed'){
        tick(.284);
        check(!f.auto&&!f.work&&!f.mapGoal&&!PP.LIFE.potInfo(at),'窗沿无路仍跨盆播种');
        window.hk.sealed=false;
        return {blocked:true,tight:window.hk.guard||0};
      }
      const path=f.auto?.flower?f.auto.pts.map(p=>[p.u,p.v]):[];
      if(detour)check(path.length>1,'没有实际绕行 '+JSON.stringify([f.q,path]));
      while(f.auto?.flower&&steps.length<(abort?4:392)){
        const {u,v}=f.q;
        tick(1/60);
        const q=f.q;
        check(!D.blocked(q.u,q.v,q.z)&&Math.hypot(q.u-u,q.v-v)<.14&&Math.abs(q.z-PP.FORT.Z[1])<.826,'穿盆、跳跃或落点错误 '+JSON.stringify([q,steps.length]));
        steps.push([q.u,q.v,q.z]);
      }
      const dist=Math.hypot(x-f.q.u,y-f.q.v);
      if(abort)check(!!f.auto?.flower&&!f.work,'没有走近便开始操作');
      else check(dist>=1.795&&dist<1.95&&f.work?.verb===verb,'触发了错误动作 '+JSON.stringify([f.work?.verb,verb,dist,steps.length,f.q,f.auto?.flower?.verb]));
      return {steps:steps.length,dist,path};
    },{verb,abort,at,detour});
    return rect;
  };
  const where=async (ratio,tag)=>{
    const a=await page.evaluate(r=>{
      const {f,D,check,tick,paint,times}=window.hk;
      check(f.work,'途中丢失动作');
      window.hk.holdFrame(true);
      const hook=f.work.hit,op=f.work.verb,at=f.work.i;
      f.work.t0=performance.now()-r*f.work.dur;
      tick(1/60);paint();
      check(f.work?.touched?r>=hook:r<hook||r>=1,'接触点错误 '+op+' '+r);
      check(D.cpu()===window.hk.whole,'重新构建了整岛 '+op);
      const frame={r,op,hook,ms:times.at(-1),q:f.q,dur:f.work?.dur};
      if(r>=1){
        const hot=D.hot();
        check(hot?.pr?.id===160+at,'结束后准星偏离花盆 '+JSON.stringify([op,at,hot?.label,hot?.pr?.id,D.cam()]));
        if(!window.hk.triedTurn&&D.cam().third&&op==='pick'){
          window.hk.triedTurn=true;
          const prev=D.cam(),turn=f.yaw+.126;
          f.yaw=turn;f._cam=f._camT=null;paint();
          const next=D.cam();
          frame.steer={turn:f.yaw-turn,jump:Math.atan2(Math.sin(next.yaw-prev.yaw),Math.cos(next.yaw-prev.yaw)),
            dist:Math.hypot(next.eye[0]-prev.eye[0],next.eye[1]-prev.eye[1],(next.eye[2]-prev.eye[2])*1.155/2.83)};
          check(!f.bankAim&&!f.auto&&Math.abs(frame.steer.turn)<.0001,'主动转身没有立即释放对焦');
          check(frame.steer.jump>.027&&frame.steer.jump<.245&&frame.steer.dist<.91,'松手转向产生镜头跳变 '+JSON.stringify(frame.steer));
        }
      }
      if(f.work){
        const v=D.cam(),[u,x,z]=f.work.target.map((s,i)=>(s-v.eye[i])*(i===2?1:2.83/1.155));
        const along=u*Math.cos(v.yaw)+x*Math.sin(v.yaw),lateral=x*Math.cos(v.yaw)-u*Math.sin(v.yaw);
        const h=along*Math.cos(v.pitch)+z*Math.sin(v.pitch),ti=2*h*Math.tan((v.fov||1.15)/2),rect=PP.isle.rect();
        frame.aim=[.5+lateral/ti*rect.vh/rect.vw,.5-(z*Math.cos(v.pitch)-along*Math.sin(v.pitch))/ti,h];
        frame.kind=f.work.seed;frame.actor=f.p.d.species;frame.follow=v.third||0;
        frame.at=(performance.now()-f.work.t0)/f.work.dur;
        check(Math.abs(frame.at-r)<.00001,'录帧时刻漂移 '+JSON.stringify(frame));
        const project=p=>{
          const [d,b,w]=p.map((s,i)=>(s-v.eye[i])*(i===2?1:2.83/1.155));
          const a=d*Math.cos(v.yaw)+b*Math.sin(v.yaw),e=b*Math.cos(v.yaw)-d*Math.sin(v.yaw);
          const h=a*Math.cos(v.pitch)+w*Math.sin(v.pitch),q=2*h*Math.tan((v.fov||1.15)/2);
          return [.5+e/q*rect.vh/rect.vw,.5-(w*Math.cos(v.pitch)-a*Math.sin(v.pitch))/q,h];
        };
        frame.carry={};
        for(const o of f._hero.objects)if(o.key.startsWith('sprout-')||['filbertTip','filbert','basket','grain','pickerPin','pickerGrip'].includes(o.key)){
          frame.carry[o.key]=project(PP.EQUIPMENT.world(f._hero.frame,o.at));
        }
        const cargo=f._hero.objects.find(o=>op==='sow'?o.key==='grain':op==='pick'&&o.key.startsWith('sprout-'));
        if(cargo&&r>.18&&r<=.925){
          const [x,y,z]=frame.carry[cargo.key];
          check(z>0&&x>.025&&x<.975&&y>.025&&y<.975,'种子或回篮的花枝出画 '+JSON.stringify(frame));
        }
        // 用实际头身网格沿眼位到操作点投射线。花蕊在屏内也可能完全被耳朵挡住。
        if(v.third&&r<.925){
          const F=f._hero.frame,E=PP.EQUIPMENT,eye=E.local(F,v.eye),dir=E.local(F,f.work.target).map((x,i)=>x-eye[i]);
          const cross=(x,y)=>[x[1]*y[2]-x[2]*y[1],x[2]*y[0]-x[0]*y[2],x[0]*y[1]-x[1]*y[0]];
          const dot=(x,y)=>x[0]*y[0]+x[1]*y[1]+x[2]*y[2],sub=(x,y)=>[x[0]-y[0],x[1]-y[1],x[2]-y[2]];
          const hits=mesh=>{
            const {P,t:{I}}=mesh,at=j=>[P[j*3],P[j*3+1],P[j*3+2]];
            for(let i=0;i<I.length;i+=3){
              const a=at(I[i]),b=sub(at(I[i+1]),a),c=sub(at(I[i+2]),a),p=cross(dir,c);
              const det=dot(b,p);
              if(Math.abs(det)<1e-8)continue;
              const d=sub(eye,a),u=dot(d,p)/det;
              if(u<0||u>1)continue;
              const h=cross(d,b),r=dot(dir,h)/det;
              if(r<0||u+r>1)continue;
              const dist=dot(c,h)/det;
              if(dist>.003&&dist<.998)return i/3;
            }
            return -1;
          };
          frame.wall=[hits(F.face.headMesh),hits(F.mesh)];
          if(cargo&&r>.18){
            for(let k=0;k<3;k++)dir[k]=cargo.at[k]-eye[k];
            frame.trayRay=hits(F.face.headMesh);
            check(frame.trayRay<0,'头部挡住交接的物件 '+JSON.stringify(frame));
          }
          if(op==='pollinate'||op==='pick'&&r<.58||op==='water'||op==='sow'&&r>.49&&r<.78)
            check(frame.wall.every(i=>i<0),'身体挡住照料点 '+JSON.stringify(frame));
        }
        if(op==='pollinate'||op==='pick'&&r<hook)check(h>0&&frame.aim.slice(0,2).every(x=>x>.081&&x<.919),'花心出画 '+JSON.stringify(frame));
        const handle=frame.carry[op==='pollinate'?'filbert':'pickerGrip'];
        if(op!=='water'&&r>=.195&&r<=.929)check(handle?.[2]>0&&handle.slice(0,2).every(x=>x>.015&&x<.985),'握柄出画 '+JSON.stringify(frame));
      }
      return frame;
    },ratio);
    if(a.aim)angles.push(a);
    if(a.steer)steering.push(a.steer);
    try{if(tag)await snap(tag,[]);}
    finally{await page.evaluate(()=>window.hk.holdFrame(false));}
    return a;
  };
  // 第四盆是新家正在开花的风铃草。保留默认新档，走完第一次授粉和收获，再轮换四个站位。
  const starter=await page.evaluate(()=>{
    const g=PP.LIFE.potInfo(3);
    window.hk.check(g?.id==='bellflower'&&g.stage===2&&!g.pol&&!g.wet,'初始风铃草缺失');
    return {flower:PP.econ.count('p_bellflower'),seed:PP.econ.count('r_bellflower')};
  });
  await inspect(3,'welcome-thirst','water','bellflower');
  await where(.547,'welcome-pour');await where(1.067);
  await inspect(3,'welcome-bloom','pollinate','bellflower');
  await where(.514,'welcome-pollinate');await where(1.073);
  await page.evaluate(()=>{
    const g=PP.LIFE.potInfo(3);
    window.hk.check(g?.pol&&g.wet,'初次浇灌和授粉没有作用');
    window.added+=PP.LIFE.PL.bellflower.min*60000*.534;
    window.hk.check(PP.LIFE.potInfo(3)?.stage===3,'初次照料后未成熟');
  });
  await inspect(3,'welcome-ready','pick','bellflower');
  await where(.57,'welcome-harvest');await where(1.078);
  await page.evaluate(({flower,seed})=>{
    window.hk.check(!PP.LIFE.potInfo(3)&&PP.econ.count('p_bellflower')>flower&&PP.econ.count('r_bellflower')>seed,'初次收获未留种');
  },starter);
  const record=[];
  for(let j=0;j<ids.length;j++){
    const at=ebb?(j===4?0:2):j%4,id=ids[j],shoot=ebb||!all||j<2||process.argv.includes('--shoot-all'),tag=k=>shoot?(ebb?j+'-':'')+id+'-'+k:'';
    const before=await page.evaluate(({id,at})=>{
      const {f,check,V}=window.hk;
      check(!PP.LIFE.potInfo(at),'上一盆未采');
      const bed=PP.LIFE.potBed(at);
      if(bed){
        check(bed.spent&&PP.LIFE.PL[bed.id].aquatic&&!PP.LIFE.potHarvest(at),'残根重复收获');
        check(!PP.LIFE.potWater(at)&&!PP.LIFE.potPollinate(at),'残根占用水或接受了授粉');
      }
      // 跳时数小时也会推进水窖供养。先结清其他用水，再单独核这半升。
      PP.worldTime.flush();
      PP.LIFE.setTemp(PP.LIFE.PL[id].temp);
      return {start:PP.econ.count('r_'+id),stock:PP.econ.count('p_'+id),water:V.water,f:PP.LIFE.PL[id].flowering,bed};
    },{id,at});
    if(!j){
      // 第一盆窗后是无路的反例，第三盆窗后本来就能沿弧线走出。
      if(around)await inspect(0,tag('blocked'),'sow',id,'closed');
      await inspect(at,tag('approach'),'sow',id,true);
      await page.keyboard.press('Escape');
      await page.evaluate(({at,before,id})=>{
        const {f,check,tick}=window.hk;
        tick(.317);
        check(!f.auto&&!f.work&&!PP.LIFE.potInfo(at)&&PP.econ.count('r_'+id)===before.start,'中断靠近后有延迟播种');
      },{at,before,id});
      if(process.argv.includes('--cancel-input')){
        await inspect(at,null,'sow',id);
        await page.evaluate(({at,before,id})=>{
          // 前一帧仍悬在盆沿，接触帧按下后退应先接管移动。不能等人物已经离盆才拒绝扣种。
          const {f,check,tick}=window.hk,w=f.work;
          w.t0=performance.now()-w.dur*(w.hit+.001);
          f.keys.add('b');tick(1/60);f.keys.delete('b');
          check(!f.work&&!PP.LIFE.potInfo(at)&&PP.econ.count('r_'+id)===before.start,'接触前转身仍消耗了种子');
        },{at,before,id});
      }
      await inspect(at,tag('abort'),'sow',id);await where(.271);
      await page.keyboard.press('Escape');
      await page.evaluate(({id,at,before})=>{
        const {f,check}=window.hk;check(PP.isle.fpState()===f&&!PP.LIFE.potInfo(at)&&!f.work&&before.start===PP.econ.count('r_'+id),'中断失败 '+JSON.stringify([PP.LIFE.potInfo(at),f.work?.verb,before.start,PP.econ.count('r_'+id),document.activeElement?.tagName,document.querySelector('.herb-page')?.className,window.escTaken]));
      },{id,at,before});
    }
    if(ebb&&before.bed){
      // 在转床中间按下退出。此时引流已经开始，种子还在夹子上。
      await inspect(at,tag('shelf'),'sow',id);
      await where(.382,tag('mix'));await page.keyboard.press('Escape');
      await page.evaluate(({id,at,before})=>{
        const {check,f,paint,tick}=window.hk;
        check(!f.work&&PP.econ.count('r_'+id)===before.start,'打断换床消耗了种苗');
        check(JSON.stringify(PP.LIFE.potBed(at))===JSON.stringify(before.bed),'换床途中丢了原水盘');
        if(f._bedReset)f._bedReset.now-=501;
        tick(1/60);paint();
        check(!f._bedReset,'托盘没有复位');
      },{id,at,before});
      await snap(tag('back'),[]);
    }
    const paper=await inspect(at,tag('paper'),'sow',id);
    if(collect){await where(.211,tag('lift'));await where(.327,tag('seed'));}
    if(ebb)await where(.403,tag('trough'));
    await where(.533,tag('start'));
    if(collect)await where(.763,tag('earth'));
    await where(.803,ebb?tag('seated'):'');await where(1.08);
    await page.evaluate(({id,at,before})=>{
      const {check}=window.hk,p=PP.LIFE.potView(at);
      check(p?.id===id&&!p.spent&&!p.wet&&!PP.LIFE.potBed(at),'新植株误用了旧水');
      check(!!p.mulch===(!!before.bed&&!PP.LIFE.PL[id].aquatic),'换床后介质错误');
    },{id,at,before});
    const watered=await inspect(at,tag('thirst'),'water',id);
    const pour=await where(.559,tag('pour'));await where(1.06);
    await page.evaluate(({id,at,before})=>{
      const {f,check,V}=window.hk;
      const g=PP.LIFE.potInfo(at);check(g?.id===id&&g.wet,'种下或浇水失败');
      check(before.start-1===PP.econ.count('r_'+id),'植材没有扣一次');
      check(Math.abs(before.water-.5-V.water)<.005,'浇水用量 '+before.water+' '+V.water);
      window.added+=PP.LIFE.PL[id].min*60000*.623;
      check(PP.LIFE.potInfo(at)?.stage===2,'第二阶段未到');
    },{id,at,before});
    if(before.f){
      await inspect(at,tag('bloom'),'pollinate',id);
      await where(.514,tag('flower'));await where(1.09);
    }
    await page.evaluate(({at,id,before})=>{
      const g=PP.LIFE.potInfo(at);
      window.hk.check(before.f===g.pol,'授粉规则错误 '+id);
      window.added+=PP.LIFE.PL[id].min*60000*.511;
      window.hk.check(PP.LIFE.potInfo(at)?.stage===3,'没有成熟');
      window.hk.paint();
    },{at,id,before});
    await inspect(at,tag('ready'),'pick',id);
    await where(.446,tag('hand'));await where(.686,tag('harvest'));
    if(collect){await where(.759,tag('pass'));await where(.846,tag('basket'));await where(.924,tag('put'));}
    await where(1.083);
    const after=await page.evaluate(({id,at,before})=>{
      const {f,check,whole,D}=window.hk;
      check(!PP.LIFE.potInfo(at)&&PP.econ.count('p_'+id)>before.stock&&PP.econ.count('r_'+id)>=before.start,'收获或留种错误');
      const bed=PP.LIFE.potBed(at);
      check(PP.LIFE.PL[id].aquatic?bed?.id===id&&bed.spent:!bed,'采后介质错误 '+id);
      return {tag:id,same:D.cpu()===whole,stock:PP.econ.count('p_'+id),next:PP.econ.count('r_'+id),bed};
    },{id,at,before});
    record.push({id,at,before,paper,watered,pour,after});console.log(id,after,clipped.length);
  }
  const beds=await page.evaluate(()=>{PP.save.write();return PP.econ.E().gh.beds||null;});
  await page.reload();await page.waitForFunction(()=>PP.started,null,{polling:43});
  await page.evaluate(({ids,beds})=>{
    for(const id of ids)if(!PP.econ.has('p_'+id)||!PP.econ.has('r_'+id))throw Error('重开后丢失 '+id);
    const kept=PP.econ.E().gh.beds||null;
    if(JSON.stringify(kept)!==JSON.stringify(beds))throw Error('重开后水盘不同');
    for(const [i,b] of Object.entries(beds||{})){
      const q=PP.LIFE.potView(+i);
      if(PP.LIFE.potInfo(+i)||!q?.spent||q.id!==b.id)throw Error('重开后水盘不可改种 '+i);
    }
  },{ids,beds});
  fs.writeFileSync(path.join(out,'herbs.json'),JSON.stringify({record,checks,clipped,angles,steering},null,2));
  if(clipped.length)throw Error('滚轴内容超出 '+JSON.stringify(clipped.slice(0,3)));
  return {count:ids.length,clipped,saved:true};
}
async function glassViews(page,snap,checks){
  // 真实站位。从花架向对面看、走出两道门，再从露台和主路回望。
  const shots=[
    ['porch',21,53,0,0,5.97],['west',17.79,54.89,0,0,5.38],['hall',20.74,42.46,0,0,6.75],
    ['shore',10.189,50.475,0,0,6.73],['court',21.758,49.632,0,0,5.97],
    ['shelf',0,0,0,-5,5.58],['sun',0,0,4.76,2.6,5.67],['dome',0,0,1.1,1.26,14.2]
  ];
  for(const [name,...args] of shots){
    const view=await page.evaluate(([a,b,tu,tv,tz])=>{
      const {D,f,check}=window.hk,[u,v]=PP.FORT.RM.green.c;
      let ok;
      for(let j=0;j<14&&!ok;j++)for(let k=0;k<14;k++){
        const x=(a||u)+.136*j*Math.cos(k*.45),y=(b||v)+.136*j*Math.sin(k*.45);
        const g=D.surf(x,y,1.25);
        if(g.lv!==1||Math.abs(g.z)>.69||D.blocked(x,y,g.z))continue;
        ok={u:x,v:y,z:g.z,lv:1};break;
      }
      check(ok,'没有站位 '+[a,b]);
      const x=u+tu-ok.u,y=v+tv-ok.v;
      Object.assign(f.q,ok);Object.assign(f,{camZ:ok.z,yaw:Math.atan2(y,x),pitch:Math.atan2(tz-ok.z-7.2,Math.hypot(x,y)*2.45),
        air:false,swim:false,_cam:null,aimT:-Infinity,zoneT:-1e5});
      return ok;
    },args);
    const r=await snap(name,[]);r.q=view;
  }
  fs.writeFileSync(path.join(out,'glass.json'),JSON.stringify(checks,null,2));
  return {count:checks.length};
}
async function gearTest(page,snap,checks){
  const verify=async(n,op)=>{
    const s=await page.evaluate(({n,op})=>{
      const {f,D,begin,check,paint,sky}=window.hk;
      const p=f.p.d;
      if(op==='wet'||op==='dry'||op==='snow'){
        const fly=op==='wet';
        sky(fly?{wind:.37,rain:.79,dark:.01}:op==='snow'?{snow:.78,cloud:.65}:{});
        let here;
        for(let v=53;v>=45&&!here;v-=.25)for(const u of [24,22,26,23,25,21,27,19,29]){
          const g=D.surf(u,v,.88);
          if(g.lv!==1||D.blocked(u,v,g.z)||D.surf(u,v,67).z>g.z+1.5)continue;
          here=g;Object.assign(f.q,{u,v,z:g.z,lv:1});break;
        }
        Object.assign(f,{yaw:-2.16,pitch:-.064,camZ:f.q.z,_cam:null});
        paint();check(f._canopy===(op==='dry'?0:n),'未按天气开合 '+op+'/'+f._canopy);
        return {hat:f._hoodOn,rain:f._canopy};
      }
      sky({});
      const F=PP.FORT,r=F.RM.hut9,z=F.Z[r.lv],[,b,c,d]=r.r;
      begin(119,false);
      const a=[null,[c-.765,b+2.196,2.27],[c-.765,b+3.522,2.27],[c-1.822,d-.728,.435],
        [c-1.265,b+.858,2.52],[c-.716,b+.701,2.55],[c-.865,b+1.289,2.58]];
      if(op==='return'&&n<=2)a[n]=[c-.655,b+(n===1?2.196:3.522),3.855];
      const [x,y,h]=a[n],eye=D.cam().eye,seen={};
      function search(){
        for(const dz of [0,-.36,.387,.771,-.804,1.198,-1.438])for(const dy of [0,-.136,.122,-.279,.259])for(const dx of [0,-.136,.117]){
          const [u,v]=F.toW(r,x+dx,y+dy);
          f.yaw=Math.atan2(v-eye[1],u-eye[0]);f.pitch=Math.max(-1.3,Math.atan2(z+h+dz-eye[2],Math.hypot(u-eye[0],v-eye[1])*2.45));f._cam=null;
          const hit=D.hot();
          if(hit?.pr?.gear===n)return hit.label;
          seen[hit?.pr?.gear||hit?.pr?.id||'-']=hit?.label||'空';
        }
      }
      const title=search();
      check(title,'没有正面拾取 '+n+' '+op+' 可见 '+JSON.stringify(seen));
      D.use();f._dressAt=0;f.aimT=-Infinity;paint();
      const actual=n===3?p.rainBoots:n>=4?p.rainParasol===n:p.rainCape===(n===1?'wax':'madder');
      check(!!actual===(op!=='return'),'拿放不符 '+n+' '+title+' '+[p.rainCape,p.rainBoots,p.rainParasol]);
      if(n===3){
        const probe={p:f.p,q:{u:1,v:0,z:0,lv:1}};
        PP.TRACKS.walk(probe,'beach',0,0,0,.1,12345,false,false);
        const mark=probe.tracks.marks[0];check(mark&&(mark.kind===11)===!!p.rainBoots,'鞋印与穿戴不符');
      }
      return {title,coat:p.rainCape,boot:p.rainBoots,parasol:p.rainParasol};
    },{n,op});
    checks.push({n,op,...s});console.log(n,op,s);
  };
  await verify(1,'take');await snap('a-cape',[]);
  await verify(2,'take');await snap('b-red',[]);
  await verify(0,'wet');await snap('c-hood',[]);
  await verify(3,'take');await snap('d-boots',[]);
  for(const i of [4,5,6]){
    await verify(i,'take');await snap('e-stand-'+i,[]);
    await verify(i,'wet');await snap('f-sky-'+i,[]);
  }
  await verify(6,'snow');await snap('g-snow',[]);
  await verify(0,'dry');await snap('h-dry',[]);
  await verify(6,'return');await verify(3,'return');await verify(2,'return');await snap('i-close',[]);
  fs.writeFileSync(path.join(out,'items.json'),JSON.stringify(checks,null,2));
  await verify(2,'take');await verify(3,'take');await verify(5,'take');
  const id=await page.evaluate(()=>{PP.save.write();return window.hk.f.p.d.id;});
  await page.reload();await page.waitForFunction(()=>PP.started,null,{polling:48});
  const after=await page.evaluate(id=>{
    const d=PP.G.all.find(p=>p.d.id===id)?.d;
    if(d?.rainParasol!==5||d?.rainCape!=='madder'||!d?.rainBoots)throw Error('重开后衣物不符');
    return [d.rainCape,d.rainParasol,d.rainBoots];
  },id);
  return {size:checks.length,after};
}
async function easel(page,snap,checks){
  const W=opts.viewport.width,H=opts.viewport.height;
  await page.evaluate(()=>{
    const {f,begin,canvas,check}=window.hk;
    Object.assign(canvas.style,{display:'block',position:'fixed',top:'0',left:'0',zIndex:'1',pointerEvents:'none'});
    const ui=document.getElementById('ui');ui.before(canvas);ui.style.zIndex=20;
    begin(116,false);
    check(f.p.action==='fp'&&!f.auto&&!f.hearth,'预设画室落脚点失败');
  });
  await snap('before',[]);
  await page.keyboard.press('e');
  await page.waitForSelector('.atelier canvas',{state:'visible',timeout:5000});
  const frame=async name=>{
    await page.evaluate(()=>{
      const {f,tick,paint}=window.hk;
      if(f.deskPage)f.deskPage.started=performance.now()-1050;
      tick(.05);paint();
    });
    await page.screenshot({path:path.join(out,name+'.png')});
  };
  await page.waitForTimeout(317);
  const layout=await page.evaluate(()=>{
    const {f,check}=window.hk,el=document.querySelector('.atelier'),r=el.getBoundingClientRect();
    const field=el.querySelector('canvas').getBoundingClientRect(),box=b=>b.getBoundingClientRect();
    check(el.dataset.scroll,'未使用卷轴');
    check(f.deskPage?.art&&!f.hearth,'没有接到画台');
    check(r.left>=0&&r.right<=innerWidth+1&&r.top>=0&&r.bottom<=innerHeight,'纸面出界');
    check(Math.abs(field.width/field.height-512/264)<.02,'画纸比例错误');
    const all=[...el.querySelectorAll('button,canvas')];
    for(const b of all){
      const q=box(b),center=document.elementFromPoint(q.left+q.width/2,q.top+q.height/2);
      check(q.width>14&&q.height>14&&q.bottom<r.bottom+1&&q.left>=r.left-1&&q.right<=r.right+1&&
        (b===center||b.contains(center)),'画材被挡 '+b.outerHTML.slice(0,43)+' '+JSON.stringify([q.width,q.height,q.left,q.top,center?.outerHTML.slice(0,84)]));
    }
    return {width:field.width,height:field.height,buttons:all.length,x:field.left,y:field.top,at:[f.q.u,f.q.v,f.q.z].join(',')};
  });
  await frame('unrolled');
  const xy=(u,v)=>[layout.x+u/512*layout.width,layout.y+v/264*layout.height];
  const draw=async(color,size,pts,key)=>{
    await page.click('[data-paint="'+color+'"]');await page.click('[data-tip="'+size+'"]');
    await page.mouse.move(...xy(...pts[0]));await page.mouse.down();
    for(let j=1;j<pts.length;j++)await page.mouse.move(...xy(...pts[j]));
    if(key)await frame(key);
    await page.mouse.up();
  };
  const wave=(x,y,n)=>Array.from({length:n},(_,j)=>[x+57*j,y-3*Math.sin(j*4.126)]);
  const lines=()=>page.evaluate(()=>PP.econ.E().hearth?.easel?.length||0);
  const size=()=>page.evaluate(()=>JSON.stringify(PP.econ.E().hearth?.easel||[]));
  await draw(4,2,[[22,154],[92,116],[128,123],[192,98],[232,124],[319,100],[421,91],[486,113]]);
  await draw(3,1,[[23,166],[83,123],[128,134],[191,109],[224,128]]);
  await draw(5,1,wave(19,178,9));
  await draw(5,0,wave(25,203,7));
  await draw(5,0,wave(62,235,6));
  await draw(0,1,[[181,167],[198,196],[293,196],[328,173],[181,167]]);
  await draw(0,0,[[254,162],[254,36]]);
  await draw(2,1,[[254,33],[296,29],[281,42],[255,47]]);
  await draw(1,1,[[243,51],[191,146],[244,149],[243,51]]);
  await draw(1,2,[[234,92],[216,137],[231,130],[229,125]]);
  await draw(7,1,[[270,67],[304,155],[269,154],[270,67]]);
  const sun=Array.from({length:23},(_,i)=>[412+24*Math.cos(i*Math.PI/11),53+24*Math.sin(i*Math.PI/11)]);
  await draw(2,1,sun);
  await draw(0,0,[[102,54],[117,60],[124,71],[134,57],[146,55]],'drawing');
  await draw(0,0,[[65,32],[75,36],[82,44],[91,33],[98,31]]);
  if(await lines()!==14)throw Error('笔画数错误 '+await lines());
  await frame('applied');
  const source=await size();
  await page.keyboard.press('Control+z');
  if(await lines()!==13)throw Error('不能撤销');
  await page.click('[data-edit=redo]');
  if(await size()!==source)throw Error('恢复画作有误');
  await page.click('[data-edit=reset]');
  if(await lines())throw Error('没有清空');
  await page.click('[data-edit=undo]');
  if(await size()!==source)throw Error('换纸不能撤销');
  await draw(6,2,[[3,260],[520,278]]);
  await page.keyboard.press('Control+z');
  if(await size()!==source)throw Error('边缘拖曳异常');
  await page.keyboard.press('Tab');
  await page.keyboard.press('w');
  await page.evaluate(()=>{
    const {f,check}=window.hk;
    check(!f.keys.size&&!f.auto&&f.deskPage?.art,'绘画时角色移动');
    check(document.activeElement?.closest('.atelier'),'焦点到画架外');
  });
  await page.click('.ds-done');
  await snap('on-easel',[.16]);
  const hit=await page.evaluate(at=>{
    const {D,f,check}=window.hk;
    check(!f.deskPage&&!document.querySelector('.atelier'),'画卷没有合上');
    check([f.q.u,f.q.v,f.q.z].join(',')===at,'书写时改变站位');
    const hit=D.hot()?.pr?.id;
    check(hit===116,'未能再次点击画板 '+hit);
    return hit;
  },layout.at);
  await page.keyboard.press('e');
  await frame('again');
  if(await size()!==source)throw Error('再打开时画面有误');
  await page.keyboard.press('Escape');await page.evaluate(()=>PP.save.write());
  await page.reload();await page.waitForFunction(()=>PP.started,null,{polling:50});
  if(await size()!==source)throw Error('重开游戏后画被覆盖');
  const report={W,H,layout,hit,bytes:Buffer.byteLength(source),reloaded:true,checks};
  fs.writeFileSync(path.join(out,'easel.json'),JSON.stringify(report,null,2));return report;
}
async function scope(page,snap,checks){
  const start=await page.evaluate(()=>{
    const {begin,f,check}=window.hk;
    begin(158,false);
    check(!f.air&&!f.swim,'望远镜旁无法站立');
    return {yaw:f.yaw,pitch:f.pitch,dist:PP.G.save.settings.fpDist};
  });
  await snap('scope-cabin',[]);
  await page.keyboard.press('e');
  const view=async(name,t)=>{
    const v=await snap(name,[t]);if(v.state!=='scope')throw Error('没有进入镜筒 '+name);
    return await page.evaluate(()=>{
      const {f,D,check}=window.hk;
      const c=D.camera(),b=PP.FORT.SPYGLASS;
      check(c.eye.every((n,i)=>Math.abs(n-b.eye[i])<.0001),'镜头不在屋顶的物镜前');
      check(!f.keys.size&&!f.auto,'观测时角色移动');
      return {yaw:c.yaw,pitch:c.pitch,fov:c.fov,zoom:f.hearth.power};
    });
  };
  const a=await view('scope-wide',.66);
  await page.keyboard.press('e');const b=await view('scope-medium',.71);
  await page.keyboard.press('e');const c=await view('scope-close',.63);
  if(!(a.fov>b.fov&&b.fov>c.fov&&c.zoom>3.2))throw Error('调焦未改变视野');
  await page.mouse.move(40,40);await page.waitForTimeout(176);
  await page.mouse.wheel(0,130);await page.waitForTimeout(112);
  const d=await view('scope-wheel',.61);
  if(Math.abs(d.fov-b.fov)>.022)throw Error('滚轮没有向外调焦 '+JSON.stringify(d));
  await page.keyboard.down('ArrowLeft');await page.keyboard.down('ArrowUp');
  const e=await view('scope-sky',1.31);
  await page.keyboard.up('ArrowLeft');await page.keyboard.up('ArrowUp');
  const settled=await view('scope-stop',.2);
  if(e.yaw>=a.yaw-.1||e.pitch<=a.pitch+.148||Math.abs(e.yaw-settled.yaw)>.0001||Math.abs(e.pitch-settled.pitch)>.0001)throw Error('方向控制出错');
  await page.keyboard.press('Escape');
  await snap('scope-cabin-back',[.1]);
  await page.evaluate(start=>{
    const {f,check}=window.hk;
    check(!f.hearth&&f.yaw===start.yaw&&f.pitch===start.pitch&&PP.G.save.settings.fpDist===start.dist,'离开后相机未恢复 '+JSON.stringify({start,yaw:f.yaw,pitch:f.pitch,dist:PP.G.save.settings.fpDist}));
  },start);
  const v=await snap('scope-second',[[117]]);
  if(v.state!=='scope')throw Error('瞭望小屋仍然只给读书');
  await page.evaluate(()=>{
    const {f,check}=window.hk;
    window.dispatchEvent(new Event('blur'));check(!f.hearth,'切换窗口后仍在镜头内');
  });
  await snap('scope-room',[.12]);
  const report={a,b,c,d,e,settled,checks};
  fs.writeFileSync(path.join(out,'scope.json'),JSON.stringify(report,null,2));return {visits:checks.length,a,b,c};
}
async function writeDiary(page){
  const W=opts.viewport.width,H=opts.viewport.height;
  const sample='傍晚从维洛拉港回到窗边。\n晾好外衣，记下今天那艘红帆船。';
  const shot=async key=>{
    await page.evaluate(()=>{window.hk.tick(.043);window.hk.paint();});
    await page.screenshot({path:path.join(out,key+'.png')});
  };
  await page.evaluate(study=>{
    const {canvas,f,begin}=window.hk;
    Object.assign(canvas.style,{display:'block',position:'fixed',top:'0',left:'0',zIndex:'1',pointerEvents:'none'});
    const ui=document.getElementById('ui');ui.before(canvas);ui.style.zIndex=20;
    PP.diary.inscribe('2025-02-13',f.p,'早春。第一场小雨。');
    PP.diary.add(f.p,'在窗台上，听见了码头远处的船钟。');
    begin(study?111:'desk');f.deskPage.started-=1050;
  },process.argv.includes('--study'));
  const pos=()=>page.evaluate(()=>{const q=window.hk.f.q;return [q.u,q.v,q.z].join(',')});
  const here=await pos();
  await page.waitForTimeout(266);await shot('desk');
  await page.keyboard.insertText(sample);
  await shot('script');
  const result=await page.evaluate(expected=>{
    const {f,check}=window.hk,e=document.querySelector('.desk-leaf');
    check(e&&e.dataset.scroll==='letter','缺卷边');check(document.activeElement===e.querySelector('textarea'),'未聚焦日记');
    check(PP.diary.handwriting(PP.U.dateKey(),f.p)===expected,'没有正确保存');
    const r=e.getBoundingClientRect(),a=e.querySelector('textarea').getBoundingClientRect();
    check(r.left>=2&&r.right<=innerWidth-2&&r.top>=2&&r.bottom<=innerHeight-2,'日记超窗');
    check(a.height>=46&&e.scrollWidth<=e.clientWidth+2&&e.scrollHeight<=e.clientHeight+2,'日记内部截断 '+[a.height,e.clientWidth,e.scrollWidth,e.clientHeight,e.scrollHeight]);
    const bar=document.querySelector('.fpbar');
    check(!bar||getComputedStyle(bar).visibility==='hidden','快捷栏盖住纸页');
    check([...document.querySelectorAll('.petbar,.cutbar,.hud')].every(b=>!b.offsetWidth||getComputedStyle(b).visibility==='hidden'),'状态栏盖住卷端');
    check(!document.querySelector('.fphud')||[...document.querySelectorAll('.fphud')].every(el=>!el.offsetWidth||getComputedStyle(el).visibility==='hidden'),'热键提示没有收起');
    check(f.deskPage.lettering?.mesh?.I?.length>0||innerWidth<=845,'手上的卷面没有字迹');
    return {height:a.height,width:a.width};
  },sample);
  const flip=async move=>{
    const pos=await page.evaluate(n=>{
      const button=document.querySelector('.desk-leaf [data-move="'+n+'"]'),r=button.getBoundingClientRect();
      if(button.disabled)throw Error('没有相邻的一页');return [r.x+r.width/2,r.y+r.height/2];
    },move);
    await page.mouse.click(...pos);
  };
  await flip(-1);await shot('prior');
  await page.evaluate(()=>{
    const area=document.querySelector('.desk-leaf textarea');
    window.hk.check(area.readOnly&&area.value==='早春。第一场小雨。','昨天的内容错误');
  });
  await flip(1);
  await page.keyboard.press('End');await page.keyboard.press('e');await page.keyboard.press('w');
  await page.keyboard.press('Tab');await page.keyboard.press('Shift+Tab');
  await page.evaluate(sample=>{
    const {check,f}=window.hk;
    check(document.activeElement.tagName==='TEXTAREA','焦点离开卷面');
    check(PP.diary.compose(PP.U.dateKey(),f.p).at(-1)===sample+'ew','手记不同步');
    check(!f.keys.size&&!f.auto,'游戏误响应键盘');
  },sample);
  await page.keyboard.press('Escape');
  await page.evaluate(()=>{const {check,f}=window.hk;check(!f.deskPage&&!document.querySelector('.desk-leaf'),'未关闭');});
  if(here!==await pos())throw Error('输入导致角色移动');
  const info=await page.evaluate(()=>{
    const {f,check}=window.hk;
    PP.save.write();
    const snapshot=JSON.parse(localStorage.getItem('pixelpets.save.v1'));
    const date=PP.U.dateKey(),id=f.p.d.id;
    check(snapshot.diary?.[date]?.hand?.some(q=>q.pid===id&&q.text.endsWith('ew')),'没有写入本地档');
    return {date,id};
  });
  await page.reload();
  await page.waitForFunction(()=>PP.started,null,{polling:41});
  await page.evaluate(({info,sample})=>{
    const p=PP.G.all.find(p=>p.d.id===info.id);
    if(!p||PP.diary.handwriting(info.date,p)!==sample+'ew')throw Error('重开丢字');
    PP.ui.diaryPanel(p);
    if(!document.querySelector('.diary .page').textContent.includes(sample+'ew'))throw Error('桌面日记没有同一页');
  },{info,sample});
  return {W,H,...result,reloaded:true,reviewed:true};
}
runPlaytest(play,opts).catch(e=>{console.error(e);process.exitCode=1;});
