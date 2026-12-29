// 从区域入口到小屋再折返，经手记到工作台。只用游戏寻路、碰撞、居民调度、渲染器和眼位。
// node scripts/test-port-yard-walk.cjs OUT forest,farm,garden,pasture,orchard hedgehog 828x482 summer [--eyes] [--screen] [--shift] [--by-stall] [--across] [--berries]
// 用 netter,boatwright,spring,miller,builder 可单测港镇工场，往返门口、案前、肩镜和地图。
'use strict';
const fs=require('node:fs'),path=require('node:path');
const {runPlaytest}=require('./playtest-browser.cjs');
const [out,sites='forest',species='hedgehog',size='828x482',season='summer']=process.argv.slice(2);
const [width,height]=size.split('x').map(Number),dir=path.resolve(out);
fs.mkdirSync(dir,{recursive:true});
const proof=process.argv.includes('--pine-proof');
const pine=proof||process.argv.includes('--pine'),pineBefore=process.argv.find(x=>x.startsWith('--pine-before='))?.slice(14);
const lantern=process.argv.includes('--lamplit'),berries=process.argv.includes('--berries'),footing=lantern||berries||process.argv.includes('--boots');
const screen=process.argv.includes('--screen'),verifyEyes=screen||pine||footing||process.argv.includes('--eyes');
const shiftHours=Number(process.argv.find(x=>x.startsWith('--shift='))?.slice(8)??(process.argv.includes('--shift')?4:0));
const day=new Date(2026,season==='winter'?0:season==='summer'?6:season==='spring'?3:9,18,sites.includes('netter')?11:12,32);
const across=process.argv.includes('--across'),byStall=across||process.argv.includes('--by-stall');
const report={width,height,species,season,verifyEyes,screen,shiftHours,byStall,across,footing,berries,lantern,sites:{},issues:[]};
const write=()=>fs.writeFileSync(path.join(dir,'walk.json'),JSON.stringify(report,(_,v)=>typeof v==='number'?+v.toFixed(5):v,2));
runPlaytest(async page=>{
  await page.exposeFunction('portShot',(name,bytes)=>fs.writeFileSync(path.join(dir,name+'.jpg'),Buffer.from(bytes.split(',')[1],'base64')));
  if(screen)await page.exposeFunction('portScreen',async name=>{
    if(!/^[a-z-]+$/.test(name))throw Error('未识别的机位');
    const bytes=await page.screenshot({type:'png',omitBackground:true,path:path.join(dir,name+'.png'),timeout:20000});
    if(bytes.length<4000||bytes.readUInt32BE(16)!==width||bytes.readUInt32BE(20)!==height)throw Error('窗口截取失败 '+name);
    return bytes.length;
  });
  await page.evaluate(async({species,season,city,shiftHours,day})=>{
    const P=PP,I=P.isle;
    const real=Date.now,hour=city?11:12,shift=(shiftHours?day:+new Date().setHours(hour,32,0,0))-real();
    Date.now=()=>real()+shift;
    if(!P.g3.init()||!await P.g3.fullWorld())throw Error('材质未就绪');
    Object.assign(P.G.save.settings,{seasonFix:season,fpKeysHide:true,fpMap:true,fpFull:true,fpMouse:false,fpHands:true,
      fpQ:'fine',fpAdaptive:false,fpAutoJump:true,islePix:false,fpDist:0,fpFov:76,fpSpeed:1,weather:'clear'});
    const e=P.env.get();
    P.env.get=()=>({...e,season,holiday:null,time:{...e.time,hour:hour+.517,phase:'day',light:1,rise:6,set:18.15},fx:{}});
    P.season=()=>season;
    if(shiftHours){
      // 先让测试档真实走过早班。把壁钟改到午间并不能保证上一班实际有产出，
      // 尤其在本机已经过了午间时，回拨日期会使经济时钟保持在下午而看不到作业。
      P.METRO.inhabit(day-3600000*shiftHours);
      const m=P.METRO.advance(day,true);
      if(!m||m.slot!==Math.floor(day/P.METRO.STEP))throw Error('港镇经济时钟未走到约定时刻');
    }
    P.G.save.flags.journalWelcome=1;
    if(!P.JOURNEY.enter(true))throw Error('未进入');
    const p=I.fpState().p,coat=P.SPECIES[species].coats[0];
    p.d.species=species;p.d.coat=coat;p.pal=P.Pet.create(species,coat,'旅者').pal;
  },{species,season,city:sites.includes('netter'),shiftHours,day:+day});
  for(const id of sites.split(/[, ]+/)){
    try{
      const entry=await page.evaluate(async({id,verifyEyes,screen,byStall,across,pine,proof,footing,berries,lantern})=>{
        const P=PP,I=P.isle,T=I.fpDebug,f=I.fpState(),D=P.DEST,L=P.TOWNLIFE,H=P.g3;
        const quay=L.quays.find(s=>s.ids[0]===id),world=quay?'metro':id;
        const out={legs:[],issues:[]},check=(b,m)=>{if(!b)out.issues.push(m);};
        if(!await PP.HORIZON.prepare(world).ready)throw Error('远景加载失败');
        if(I.dest()!==world)I.travel(world);
        T.rebuild();T.nav();f.keys.clear();f.mx=f.my=null;
        const post=quay||L.district(world),point=quay?null:D.landmark(world),gate=[f.q.u,f.q.v];
        if(!post)throw Error('找不到地区工位 '+id);
        const home=point?[point.u,point.v+2.47]:null,mask=L.onDuty(post);
        out.mask=mask;
        check(mask===4*(4**post.ids.length-1),'该时段未见在岗居民');
        check(!L.onDuty(post,+new Date().setHours(2,0,0,0)),'尚未上工');
        const cv=document.createElement('canvas'),ctx=cv.getContext('2d'),gl=H.canvas().getContext('webgl2');
        cv.width=P.G.W;cv.height=P.G.H;
        let nearest;
        const lens=D.lensGap,wall=Object.getOwnPropertyDescriptor(performance,'now');
        let watch,face;
        const advance=()=>{if(watch!=null)watch+=1000/45;T.tick(1/45);};
        D.lensGap=(eye,a,points,n)=>{
          const gap=lens(eye,a,points,n);
          if(post.ids.includes(a.id))nearest=Math.min(nearest,gap);
          return gap;
        };
        const staffAt=()=>L.visible(world).filter(s=>post.ids.includes(s.id));
        try{
          const render=(leg,n)=>{
            nearest=10;f.last=performance.now();f._camT=null;
            ctx.clearRect(0,0,cv.width,cv.height);I.renderBack(ctx);I.renderFront(ctx);
            if(!f._hero||f._herr||f._err||gl.isContextLost()||gl.getError())throw Error('角色或绘制错误 '+(f._herr||f._err||''));
            const actors=staffAt(),eye=T.cam().eye,veil=f._cam?.townVeil;
            check(actors.length===post.ids.length,'员工数量 '+actors.length);
            const feet=actors.map(a=>[a.id,a.u,a.v,a.z,Math.hypot(a.u-f.q.u,a.v-f.q.v),Math.hypot(a.u-eye[0],a.v-eye[1])]);
            leg.min=Math.min(leg.min,...feet.map(p=>p[4]));
            leg.sight=Math.min(leg.sight,...feet.map(p=>p[5]));
            leg.gap=Math.min(leg.gap,nearest);
            if(veil?.[1]||veil?.[3])leg.fade++;
            leg.samples.push({n,at:[f.q.u,f.q.v,f.q.z],yaw:f.yaw,eye:[...eye],feet,gap:nearest,veil});
            if(byStall&&leg.name==='corner'){
              // 眼睛与工人原点最接近的一刻可能恰逢整个人被遮淡，须同时保留真实网格最近帧。
              if(nearest===leg.gap&&nearest<9){
                leg.closestMesh=cv.toDataURL('image/jpeg',.952);
                leg.meshFrame=n;
              }
              if(!leg.entering&&Math.min(...feet.map(a=>a[5]))<1.87)leg.entering=cv.toDataURL('image/jpeg',.952);
            }
            const d=Math.min(...feet.map(a=>a[5]));
            if(d<leg.closest||!f.auto&&!f.mapGoal){
              if(d<leg.closest){leg.closest=d;leg.best=cv.toDataURL('image/jpeg',.952);}
              if(!f.auto&&!f.mapGoal)leg.last=cv.toDataURL('image/jpeg',.952);
            }
          };
          const route=[['stall',post.stand],['leave',gate]];
          if(home&&byStall){
            // 由真正能走到的摊角检查帽檐、衣袖与双眼。先从入口走到侧路，再沿视线走近、站定、回头。
            const woods=world==='forest';
            const near=woods?post.uv(2.811,2.911):post.uv(1.022,2.168);
            const aim=post.uv(woods?.524:post.work[post.ids[0]].x,0);
            face=Math.atan2(aim[1]-near[1],aim[0]-near[0]);
            // 同一站位可从广场正向走来也可沿坡切入。在坡线折身时，视点从工人的另一肩经过。
            const start=woods&&across?post.uv(2.947,5.047):
              [near[0]-3.195*Math.cos(face),near[1]-3.195*Math.sin(face)];
            route.unshift(['approach',start],['corner',near],['return',start]);
            watch=performance.now();
            Object.defineProperty(performance,'now',{value:()=>watch,configurable:true});
          }else if(home)route.unshift(['out',home],['back',gate]);
          for(const [name,goal] of route){
            const leg={name,goal,n:0,hits:0,air:0,min:100,sight:100,gap:10,closest:100,fade:0,samples:[]};
            out.legs.push(leg);
            const start=performance.now();
            if(name==='stall')T.walkAddress(post);
            else if(!T.go(goal[0],goal[1],1))throw Error(name+' 无步行路线');
            leg.ms=performance.now()-start;
            render(leg,0);
            while((f.mapGoal||f.auto)&&leg.n++<1120){
              advance();
              if(T.bodyHits(f.q.u,f.q.v,f.q.z+.096,7.658))leg.hits++;
              if(f.swim||f.air)leg.air++;
              if(f.auto&&(watch!=null&&staffAt().some(a=>Math.hypot(a.u-f.q.u,a.v-f.q.v)<4.1)||leg.n%7===0))render(leg,leg.n);
            }
            if(name==='corner'){
              f.yaw=face;f.pitch=-.228;f._cam=null;
              for(let j=0;j<42;j++){
                advance();
                render(leg,++leg.n);
              }
            }
            if(watch!=null&&name==='stall'){
              if(wall)Object.defineProperty(performance,'now',wall);
              else delete performance.now;
              watch=null;
            }
            for(let j=0;j<(name==='stall'?3:1);j++)render(leg,leg.n);
            leg.end=Math.hypot(f.q.u-goal[0],f.q.v-goal[1]);
            if(name==='stall'){
              const hot=T.hot();leg.hot=hot?.site?.pk||hot?.pk;
              check(leg.hot===post.pk&&!T.fpRange(hot),'准星或交互错位 '+JSON.stringify(leg.hot));
              if(verifyEyes){
                // 给港内工人真实的停步、回身和对焦时间。只补正常绘制帧，不改 NPC 状态。
                if(quay){
                  const begin=performance.now();
                  do{
                    await new Promise(ok=>setTimeout(ok,39));
                    render(leg,leg.n);
                  }while(performance.now()-begin<1400);
                }
                // 员工应该看向主角，切肩后时也一样。只移动相机，不移动来人。
                const read=()=>{
                  const eye=[...f._hero.eyeWorld],cam=[...T.cam().eye];
                  const gap=q=>q?Math.hypot(q[0]-eye[0],q[1]-eye[1],q[2]-eye[2]):100;
                  const staff=staffAt().map(p=>{
                    const a=quay?p.meet:p.notice;
                    return {id:p.id,weight:a?.gaze||0,d:gap(a?.eye),target:a?.eye&&Array.from(a.eye),working:p.working,busy:p.busy,task:p.status?.task};
                  });
                  const {yaw,pitch,fov}=T.cam();
                  return {cam,eye,yaw,pitch,fov,staff,shoulder:gap(cam)};
                };
                // 比较同一次呼吸中的眼位。回身后的头部有自然晃动，不把几帧后的颈部动作当成切镜偏差。
                const clock=Object.getOwnPropertyDescriptor(performance,'now'),now=f.last;
                const release=()=>clock?Object.defineProperty(performance,'now',clock):delete performance.now;
                const a=read(),back=P.G.save.settings.fpDist;
                const shot=(rear)=>{
                  P.G.save.settings.fpDist=rear;f.camD=rear;f._camT=null;
                  ctx.clearRect(0,0,cv.width,cv.height);I.renderBack(ctx);I.renderFront(ctx);
                  if(!f._hero||f._herr||f._err||gl.isContextLost()||gl.getError())throw Error('相机切换时绘制错误');
                  return read();
                };
                let third;
                try{
                  Object.defineProperty(performance,'now',{value:()=>now,configurable:true});
                  third=shot(6);
                }finally{release();}
                leg.eyes={a,third};
                check(third.shoulder>.77,'肩后相机未切到主角背后');
                for(const view of [a,third]){
                  check(view.staff.length===post.ids.length,'会话职员数量变化');
                  for(const p of view.staff)check(p.weight>.19&&p.d<.014,'未看向来客 '+p.id+' '+p.d);
                }
                await window.portShot(id+'-stall-shoulder',cv.toDataURL('image/jpeg',.952));
                if(footing){
                  // 抵达再看脚下。保持实走站位和原主角，只松开打招呼的视线锁定。
                  const {yaw,pitch,bankAim}=f;
                  leg.boots=[];
                  try{
                    f.bankAim=null;
                    const turns=[['soles',0,-1.361,0],['trail',-.232,-.883,4.176]];
                    if(berries&&id==='forest')turns.push(['drupes',-1.68,-1.095,0],['drupes-e',-.375,-.535,0],['drupes-s',1.353,-.942,0]);
                    for(const [name,turn,tilt,d]of turns){
                      f.yaw=yaw+turn;f.pitch=tilt;
                      const view=shot(d);
                      leg.boots.push({name,at:[f.q.u,f.q.v,f.q.z],turn,tilt,d,cam:view.cam,eye:view.eye,shoulder:view.shoulder});
                      await window.portShot(id+'-'+name,cv.toDataURL('image/jpeg',.988));
                      if(lantern){
                        // 保持同一班次和脚点，仅对照月夜光照。不能用这些照片判定实际的夜班排程。
                        const env=P.env.get,day=env();
                        try{
                          P.env.get=()=>({...day,time:{...day.time,phase:'night',hour:22.1,light:.069}});
                          const lamp=shot(d);
                          leg.boots.push({name:name+'-lit',turn,tilt,d,cam:lamp.cam,eye:lamp.eye,shoulder:lamp.shoulder});
                          await window.portShot(id+'-'+name+'-lit',cv.toDataURL('image/jpeg',.988));
                        }finally{P.env.get=env;}
                      }
                    }
                  }finally{Object.assign(f,{yaw,pitch,bankAim});}
                }
                if(pine&&id==='builder'){
                  // 保留实走的地点。围绕肩镜拍进出树缘的几帧，再从双眼抬头看腰枝、背枝和树顶。
                  const {yaw,pitch,bankAim}=f,[x,y]=P.SEAWALL.pines[2],front=Math.atan2(y-f.q.v,x-f.q.u);
                  leg.cypress=[];
                  try{
                    f.bankAim=null;
                    for(const [name,angle,tilt,d]of [
                      ['pass',yaw-.193,pitch,6],['side',yaw-.381,pitch,6],['cross',yaw-.553,pitch,6],
                      ['turn',yaw+.177,pitch,6],['veil',yaw-.253,-1.047,6],['apex',yaw-.382,-.892,6],
                      ['fringe',yaw-.598,-.766,6],['crosswind',yaw-.861,-.611,6],
                      ['waist',front,.777,0],['top',front,1.021,0],
                      ['pair',front-.465,.535,0],['grove',front-.092,.429,6]]){
                      f.yaw=angle;f.pitch=tilt;
                      // 同帧检验。对照仅取消匿名验收档这一帧的叶幕裁切，保留相机、天气、网格、材质和时间。
                      const draw=H.draw,compare=proof&&['veil','apex','fringe','crosswind'].includes(name);
                      let view,raw,branch;
                      try{
                        if(compare)H.draw=(scene,o)=>{
                          if(!o.fp?.canopy||o.pickAt||o.cutPass)return draw(scene,o);
                          const {yaw,pitch,canopy}=o.fp;
                          const uncut=draw(scene,{...o,fp:{...o.fp,canopy:null}});
                          if(uncut?.toDataURL){
                            raw=uncut.toDataURL('image/jpeg',.982);
                            branch={yaw,pitch,canopy:[...canopy]};
                          }
                          return draw(scene,o);
                        };
                        view=shot(d);
                      }finally{H.draw=draw;}
                      if(raw)await window.portShot('cypress-'+name+'-uncut',raw);
                      leg.cypress.push({name,angle,tilt,d,cam:view.cam,eye:view.eye,shoulder:view.shoulder,branch});
                      await window.portShot('cypress-'+name,cv.toDataURL('image/jpeg',.982));
                    }
                  }finally{Object.assign(f,{yaw,pitch,bankAim});}
                }
                shot(back);
                // 原始镜头不包含 DOM 状态栏。将同一次抵达的主窗口、状态和提示一并留下，
                // 避免把留给系统 UI 的下沿误当作场景黑屏，也方便判断交互文字是否遮住迎客人。
                if(screen){
                  const still=async name=>{
                    f._camT=null;f.last=performance.now();P.debug.render();
                    if(!f._hero||f._herr||f._err||gl.isContextLost()||gl.getError())throw Error('窗口绘制异常');
                    return window.portScreen(id+'-dialogue-'+name);
                  };
                  leg.eyes.shown=await still('first');
                  shot(6);leg.eyes.shownBack=await still('third');
                  shot(back);
                  // 点到小圆图边缘应展开地图。退距时使用正常尺寸和点击区，回到第一人称恢复紧凑状态。
                  const screenPose=()=>{
                    const b=document.querySelector('.fpbar [data-a="map"]').getBoundingClientRect();
                    return {width:b.width,height:b.height,x:b.x,y:b.y,angle:T.cam().fov*180/Math.PI,
                      pad:f._talkPad||null,aim:!!f.bankAim,hit:T.hot()?.pk};
                  };
                  const one=screenPose();
                  check(one.hit===post.pk,'实际窗口的准星没有落回本工位');
                  shot(6);P.debug.render();
                  const three=screenPose();
                  check(!three.pad,'退回肩视角后按钮仍紧缩');
                  shot(back);P.debug.render();
                  const again=screenPose(),L0=I.rect();
                  const norm=P.ATLAS.miniSize(L0.vw,L0.vh),bound=Math.min(norm,again.pad?.map??Infinity);
                  const off=bound<89?8:16,shut=()=>{
                    // 大图打开后的地图键在纸面后。此时只能点地图自己右上角的关页控件。
                    P.debug.render();
                    const close=T.mapState()?.close;
                    check(!!close,'没有大地图关闭按钮');
                    if(close)I.down(null,close[0]+close[2]/2,close[1]+close[3]/2);
                  };
                  const reading=()=>document.body.classList.contains('reading-map')&&!!T.mapState();
                  check(Math.abs(again.width-one.width)<.2,'来回后菜单宽度不一致');
                  if(bound){
                    const touch=(x,y)=>I.down(null,L0.vx0+x,L0.vy0+y);
                    touch(bound+off-.5,off+bound*.5);
                    check(reading(),'小地图实点未打开');
                    if(reading())shut();
                    P.debug.render();
                    check(!reading()&&!T.mapState()&&!document.body.classList.contains('reading-map'),'大地图未能收起');
                    if(bound<norm&&f.bankAim){
                      touch(bound+off+3,off+bound*.5);
                      check(!reading(),'小地图右侧已收起的位置仍可点');
                      if(reading())shut();
                      f.cancelTurn?.();
                    }
                  }
                  leg.eyes.viewport={one,three,again,norm,bound};
                }
              }
            }
            check(!leg.air&&!leg.hits&&!f.auto&&!f.mapGoal&&leg.end<.62,'未走到 '+name);
            check(!leg.fade&&leg.gap>=.673,'镜头触发人物淡出 '+name);
            check(leg.min>=1.16&&leg.sight>=1.21,'穿过身旁 '+name);
            await window.portShot(id+'-'+name,leg.best);
            await window.portShot(id+'-'+name+'-end',leg.last||leg.best);
            if(leg.closestMesh)await window.portShot(id+'-'+name+'-mesh',leg.closestMesh);
            if(leg.entering)await window.portShot(id+'-'+name+'-step',leg.entering);
            delete leg.best;delete leg.last;delete leg.closestMesh;delete leg.entering;
          }
        }finally{
          D.lensGap=lens;
          if(watch!=null){
            if(wall)Object.defineProperty(performance,'now',wall);
            else delete performance.now;
          }
        }
        return out;
      },{id,verifyEyes,screen,byStall,across,pine,proof,footing,berries,lantern});
      report.sites[id]=entry;
      for(const m of entry.issues)report.issues.push([id,m]);
      for(const g of entry.legs)console.log(id,g.name,g.n,g.hits,g.air,g.min.toFixed(3),g.sight.toFixed(3),g.gap.toFixed(3),g.fade,g.hot||0);
    }catch(e){report.issues.push([id,e.message]);console.error(e.message.slice(0,326));}
    write();
  }
  if(report.issues.length)throw Error('需核对 '+JSON.stringify(report.issues.slice(0,3)));
},{nativeGPU:process.env.DESKTOPIA_GPU==='1',viewport:{width,height},setup:async page=>{
  if(pine&&pineBefore)await page.route('**/js/tideGardens.js*',r=>r.fulfill({body:fs.readFileSync(pineBefore,'utf8'),contentType:'text/javascript'}));
  await page.addInitScript(at=>{
  if(at){const real=Date.now,delta=at-real();Date.now=()=>real()+delta;}
  window.requestAnimationFrame=()=>0;
  let n=628164;Math.random=()=>((n=(Math.imul(1103515245,n)+12345)>>>0)/4294967296);
  },shiftHours?+day-3600000*shiftHours:0);
}}).catch(e=>{console.error(e);process.exitCode=1;});
