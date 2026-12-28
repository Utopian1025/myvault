// --fine 等到精细材质载入，--vessel 分段观察提放器物，--inspect 从同一站位蹲下检查轮廓。
// --return 在隔离存档内用同一名旅人往返伙伴岛，逐站实走、互换当地物料，快进测试时钟对照养成。
// --walk 保留日常引路时实际走出的步态画面，回访时还左右转身。
// --inspect --profiles 再从原来脚下位置转头观察接粉袋、盐母、伞柄、螺口等细部。
// --wrists 使用逗号分隔的岛名，--jobs=forest-stump0,sea-branch1 指定拍摄动作，检查相邻帧、背面和左右视角。
// 路上的手艺。使用地图、WebGL 拾取和键盘真实事件，在帧间移动测试时钟观测影响。
const {runPlaytest}=require('./playtest-browser.cjs'),assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs');
const [directory='',w='1080',h='690',place='metro',hour='11']=process.argv.slice(2);
// --season 让露天炉灶与休息点在隔离档按真实日期重复操作。原路线仍默认七月。
const season=process.argv.find(x=>x.startsWith('--season='))?.slice(9)||'summer';
const month={spring:3,summer:6,autumn:9,winter:0}[season];
assert(month!==undefined,'未知季节 '+season);
const out=directory&&path.resolve(directory);
if(out)fs.mkdirSync(out,{recursive:true});
const viewport={width:+w,height:+h},opts={persistOnReload:true,nativeGPU:process.env.DESKTOPIA_GPU==='1',viewport,
 async setup(page){
   page.setDefaultTimeout(90000);
   if(process.argv.includes('--wrists')&&process.env.DESKTOPIA_WRIST_BEFORE){
     const dir=process.env.DESKTOPIA_WRIST_BEFORE;
     await page.route(/\/renderer\/js\/(?:wildlands3d|protagonist|folkTailor|folkRig|hands3d)\.js(?:\?.*)?$/,request=>
       request.fulfill({path:path.resolve(dir,path.basename(new URL(request.request().url()).pathname)),contentType:'application/javascript; charset=utf-8'}));
   }
   await page.addInitScript(({hour,month})=>{
    window.requestAnimationFrame=()=>0;
    const D=Date,t=D.now(),zero=+new D(2026,month,18,+hour,36);
      let elapsed=0;window.advanceFieldClock=ms=>{elapsed+=ms;};
    window.Date=class extends D{
      constructor(...a){super(...(a.length?a:[zero+D.now()-t+elapsed]));}
      static now(){return zero+D.now()-t+elapsed;}
    };
    let seed=2072;Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
   },{hour,month});
 }};
async function run(page){
 const checks=[];
 async function boot(destination=place){
  await page.evaluate(async world=>{
    const P=PP,I=P.isle,D=I.fpDebug;
    if(!P.g3.init())throw Error('缺少 WebGL2');
    Object.assign(P.G.save.settings,{sound:true,quiet:true,fpKeysHide:true,fpFull:true,fpHands:true,fpMouse:false,fpDist:0,isleBg:true,fpQ:'fine',islePix:false});
    if(!window.trip){P.setView('isle');I.sync();I.fpStart();}
    if(P.HORIZON)await P.HORIZON.prepare(world).ready;
    I.travel(world);const f=I.fpState();D.rebuild();
    f.keys.clear();f.auto=null;f.mx=f.my=null;
    for(let j=0;j<18;j++)D.tick(1/30);
    const gl=P.g3.canvas().getContext('webgl2'),canvas=document.getElementById('stage');
    canvas.width=P.G.W;canvas.height=P.G.H;
    const ctx=canvas.getContext('2d'),m=P.G.save.econ.metro,Q=P.QUARTER,L=P.TOWNLIFE;
    function frame(){
      ctx.clearRect(0,0,canvas.width,canvas.height);I.renderBack(ctx);I.renderFront(ctx);
      if(f._herr||f._err||gl.isContextLost()||gl.getError())throw Error(f._herr||f._err||'画面错误');
    }
    async function aim(){
      Object.assign(f,{aimT:-Infinity,camZ:null,eyeH:null,_cam:null,_camT:null,last:performance.now(),fade:0});
      f.aim=null;f.waitPick=null;P.g3.cancelHover();
      frame();gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
      await new Promise(r=>setTimeout(r,18));
      frame();
      return D.hot()?.pk;
    }
    const F=P.FIELDWORK;
    const state=()=>F.state(world);
    function walkTo(goal,images,camera) {
      if(!f.auto&&!f.mapGoal)throw Error('地图选点后没有引路 '+goal);
      const target=F.sites(world)[goal];
      const angle=v=>Math.abs(Math.atan2(Math.sin(v),Math.cos(v)));
      let steps=0;
      for(;steps<3600&&(f.auto||f.mapGoal);steps++){
        const yaw=f.yaw,pitch=f.pitch;
        D.tick(1/30);
        if(target&&camera){
          const dy=angle(f.yaw-yaw),dp=Math.abs(f.pitch-pitch);
          if(!Number.isFinite(dy+dp))throw Error('镜头坐标异常 '+JSON.stringify([world,goal]));
          camera.yaw=Math.max(camera.yaw,dy);camera.pitch=Math.max(camera.pitch,dp);
          const d=Math.hypot(target.x-f.q.u,target.y-f.q.v);
          if(d<1.74&&angle(Math.atan2(target.v-target.y,target.u-target.x)-f.yaw)>1.187){
            camera.turning++;
            if(f.pitch<-.623)camera.down++;
          }
        }
        if(images&&(steps===7||steps===26)){
          frame();images.push({step:steps+1,q:[f.q.u,f.q.v,f.q.z,f.yaw,f.pitch],
            shot:canvas.toDataURL('image/jpeg',.93).split(',')[1]});
        }
        if(f.q.lv!==1||f.fade||f.swim||D.bodyHits(f.q.u,f.q.v,f.q.z+.097,7.68))throw Error('行走穿插 '+JSON.stringify([goal,f.q]));
      }
      if(f.auto||f.mapGoal||f.air||f.swim)throw Error('无法到达 '+goal);
      return steps;
    }
    let before;
    const part=pc=>{
      const w=f.work;
      if(!w||w.k!=='field')throw Error('没有动作 '+JSON.stringify([D.hot()?.label,D.hot()?.pk,f.q,f.work?.k]));
      if(!before||w!==before.w)before={w,s:state()};
      if(pc===-1)pc=w.hit+.003;
      w.t0=performance.now()-pc*w.dur;
      D.tick(1/30);
      frame();
      const s=state();
      if(pc>=1){
        const expect=F.resolve(w.site,before.s,Date.now(),w.step,w.conditions);
        if(expect.s.rev!==s.rev||JSON.stringify(expect.s.a)!==JSON.stringify(s.a)||expect.s.pours!==s.pours)throw Error('动作没有生效 '+JSON.stringify([w.label,w.step,w.touched,w.changed,s,expect.s]));
      }
      return {name:w.site.nm,i:w.site.i,verb:w.label,step:w.step,rev:s.rev,done:s.done,drink:w.drinking,cups:s.pours,thirst:f.p.n.thirst};
    };
    const inspectMap=()=>{
      frame();
      const m=D.mapState();if(!m)throw Error('Tab 没有打开地图');
      return {shelf:m.shelf,links:m.links.map(b=>[b.x+b.w/2,b.y+b.h/2,b.p.t,b.p.site?.i,b.p.current,b.p.kind,b.p.address?.id]),
        control:Object.fromEntries(m.controls.map(([x,y,w,h,k])=>[k,[x+w/2,y+h/2]])),pages:m.pages,n:m.stops.length};
    };
    window.trip={I,D,F,f,walkTo,frame,aim,part,inspectMap,world,state};
    await aim();
  },destination);
 }
 const press=k=>page.keyboard.press(k);
 const pic=async name=>{
   if(!out)return;
   await page.screenshot({path:path.join(out,name+'.jpg'),quality:91,timeout:14000});
 };
 const detail=async (index,name)=>{
   if(!process.argv.includes('--inspect'))return;
   const old=await page.evaluate(i=>{
     const {f,F,world,frame}=trip,s=F.sites(world)[i],config=PP.G.save.settings;
     const old={crouch:!!f.crouch,pitch:f.pitch,yaw:f.yaw,fov:config.fpFov??78};
     f.crouch=true;config.fpFov=50;
     f.pitch=Math.atan2(PP.DEST.surfZ(world,s.u,s.v)+PP.FIELD_ART.height(s)-f.q.z-3.6,
       2.45*Math.hypot(s.u-f.q.u,s.v-f.q.v));
     f.eyeH=f._cam=f._camT=null;frame();
     // 睛位因物种和脚下坡度而异。近看按实际出画的眼点转头，避免把工件留在画框下方。
     const eye=f._cam?.eye;
     if(eye&&!f._cam.third){
       const dx=s.u-eye[0],dy=s.v-eye[1],z=PP.DEST.surfZ(world,s.u,s.v)+PP.FIELD_ART.height(s);
       f.pitch=Math.atan2(z-eye[2],2.45*Math.hypot(dx,dy));
       f._cam=f._camT=null;frame();
     }
     return old;
   },index);
   await pic(name);
   if(process.argv.includes('--profiles')){
     const which=await page.evaluate(i=>{
       const {f,F,world,frame}=trip,site=F.sites(world)[i];
       const target=({mill:[.848,.126,.939],shell:[.157,.174,1.132],salt:[-.28,.074,1.38],
         fungi:[.145,.287,2.063],log:[.084,.142,1.674],bed:[.16,.209,.516],pool:[.084,-.167,.641],
         screen:[-.796,-.677,.719]})[site.kind];
       if(!target||f._cam.third)return null;
       const [x,y,h]=target,d=Math.hypot(site.y-site.v,site.u-site.x);
       const ca=(site.y-site.v)/d,sa=(site.u-site.x)/d;
       const point=[site.u+ca*x-sa*y,site.v+sa*x+ca*y,PP.DEST.surfZ(world,site.u,site.v)+h];
       PP.G.save.settings.fpFov=43;
       for(let j=0;j<2;j++){
         const eye=f._cam.eye;
         f.yaw=Math.atan2(point[1]-eye[1],point[0]-eye[0]);
         f.pitch=Math.atan2(point[2]-eye[2],2.45*Math.hypot(point[0]-eye[0],point[1]-eye[1]));
         f._cam=f._camT=null;frame();
       }
       return {profile:site.kind,world,point,at:[f.q.u,f.q.v,f.q.z,f.yaw,f.pitch],eye:f._cam.eye};
     },index);
     if(which){checks.push(which);await pic(name+'-detail');}
   }
   await page.evaluate(old=>{
     const {f,frame}=trip;
     PP.G.save.settings.fpFov=old.fov;
     f.crouch=old.crouch;f.pitch=old.pitch;f.yaw=old.yaw;f.eyeH=f._cam=f._camT=null;
     frame();
   },old);
 };
 const inspect=()=>page.evaluate(()=>trip.inspectMap());
 const click=async b=>{await page.mouse.click(b[0],b[1]);};
 const control=async k=>{const m=await inspect();assert(m.control[k],k+' '+JSON.stringify(m));await click(m.control[k]);return inspect();};
 async function tab(){
    await press('Tab');
    let m=await inspect();
    if(!m.links.length)m=await control('list');
    assert(m.links.length,'没有目录');
    return m;
 }
 const part=pc=>page.evaluate(pc=>trip.part(pc),pc);
 const data=()=>page.evaluate(()=>{const s=trip.state();return {...s,guide:trip.F.guide(trip.world,s)};});
 const walk=async(i,number)=>{
   let m=await tab();
   let row=m.links.find(p=>i==='gate'?p[5]==='gate':p[5]==='field'&&p[3]===i);
   for(let j=1;!row&&j<m.pages;j++){
     m=await control('next');row=m.links.find(p=>i==='gate'?p[5]==='gate':p[5]==='field'&&p[3]===i);
   }
   assert(row,'没有地图站点 '+i+' '+JSON.stringify(m));
   if(number===0||number===2||number===40||number===60)await pic('map-'+number);
   await click(row);
   const res=await page.evaluate(async({i,capture})=>{
    const {D,f,F,world,walkTo,aim}=trip,site=F.sites(world)[i];
    if(D.mapState())throw Error('地图选择失败');
    const camera={yaw:0,pitch:0,turning:0,down:0};
    const images=capture?[]:undefined,steps=walkTo(i,images,camera),pk=await aim();
    if(!site)return {i,pk,steps,u:f.q.u,v:f.q.v};
    return {i,world,camera,images,steps,pk,want:site.pk,d:Math.hypot(f.q.u-site.x,f.q.v-site.y),label:D.hot()?.label,
      blocked:D.hot()?D.fpRange(D.hot()):'no target',yaw:f.yaw,pitch:f.pitch,q:{u:f.q.u,v:f.q.v,z:f.q.z}};
   },{i,capture:!!out&&process.argv.includes('--walk')&&number<40&&(number%20)<3});
   for(const item of res.images||[]){
     const file='walk-'+res.world+'-'+number+'-'+item.step+'.jpg';
     fs.writeFileSync(path.join(out,file),Buffer.from(item.shot,'base64'));
     delete item.shot;item.file=file;
   }
   checks.push(res);
   await pic(('0'+number).slice(-2)+'-'+i+'-arrive');
   if(i!=='gate')assert(res.d<.41&&res.pk===res.want&&!res.blocked,'瞄准 '+place+' '+JSON.stringify(res));
 };
 async function wrists(){
   // 由真实地图选点，到场后按 E。冻结表演时刻，同一个角色在原眼位、背后和手动环看重绘。
   let n=0;
   const choice=new Set((process.argv.find(x=>x.startsWith('--jobs='))?.slice(7)||'').split(',').filter(Boolean));
   const seen=new Set();
   for(const [index,id] of place.split(',').entries()){
     if(index)await boot(id);
     let old;
     for(let step=0;step<28;step++){
       const state=await data(),drink=state.done&&id==='snow'&&state.pours;
       if(state.done&&!drink)break;
       const i=drink?2:state.guide;
       if(i!==old)await walk(i,n+100);
       else await page.evaluate(()=>trip.aim());
       if(drink)await page.evaluate(()=>{trip.f.p.n.thirst=18;});
       const start=await page.evaluate(()=>{
         const start=performance.now();Object.defineProperty(performance,'now',{configurable:true,value:()=>start});
         return start;
       });
       try{
         await press('e');
         const info=await page.evaluate(()=>{
           const {f}=trip,w=f.work;
           if(!w)throw Error('未起手 '+trip.D.hot()?.label);
           return {name:w.id+'-'+w.site.kind+w.site.i+(w.drinking?'-cup':''),dur:w.dur,hit:w.hit};
         });
         const capture=!seen.has(info.name)&&(!choice.size||choice.has(info.name));
         const result=await page.evaluate(({start,info,capture})=>{
           const {D,f,frame,part}=trip,S=PP.G.save.settings;
           const canvas=document.getElementById('stage');
           const frames=[],photos=[];
           const offsets=[-19,0,19].map(d=>info.hit+d/info.dur);
           const pts=capture?[0,7/96,8/96,9/96,.394,...offsets,.776,89/96,90/96,91/96,.99,1.025]:[.394,info.hit+.004,1.025];
           const view=(distance,orbit=null)=>{
             S.fpDist=distance;S.worldHigh=false;f.boom=0;f.camD=distance;f.orbit=orbit;f._camT=f._cam=null;
           };
           let last;
           for(const pc of pts.sort((a,b)=>a-b)){
             const t=start+info.dur*pc;Object.defineProperty(performance,'now',{configurable:true,value:()=>t});
             view(0);last=part(pc);
             if(!capture)continue;
             const eye=PP.PROTAGONIST.report(f._hero),tag=info.name+'-'+String(Math.round(pc*1000)).padStart(4,'0');
             const photo=side=>{
               const stamp=PP.PROTAGONIST.report(f._hero);
               if(stamp.signature!==eye.signature)throw Error('换视角改变动作 '+tag+' '+side);
               const cam=D.cam(),name=tag+'-'+side;
               if(side==='eye'&&cam.eye.some((x,i)=>Math.abs(x-stamp.eye[i])>.00015))throw Error('眼点不实 '+name);
               frames.push({name,pc,eye:cam.eye,yaw:cam.yaw,pitch:cam.pitch,stamp});
               photos.push({name,data:canvas.toDataURL('image/jpeg',.94).split(',')[1]});
             };
             photo('eye');
             if(Math.abs(pc-info.hit)<.00001||pc===.394||pc===90/96){
               view(4);frame();photo('back');
               if(pc===.394||pc===info.hit)for(const side of [-1,1]){
                 view(4,{yaw:f.yaw+side*1.383,pitch:-.441});frame();photo(side<0?'left':'right');
               }
               view(0);
             }
           }
           return {frames,photos,last};
         },{start,info,capture});
         for(const {name,data} of result.photos)fs.writeFileSync(path.join(out,name+'.jpg'),Buffer.from(data,'base64'));
         if(capture)seen.add(info.name);
         checks.push({id,info,frames:result.frames,done:result.last.done});
         assert(result.last.rev>state.rev,'动作未结算 '+info.name);
         n++;old=i;
         if(drink)break;
       }finally{await page.evaluate(()=>{delete performance.now;});}
     }
   }
   for(const name of choice)assert(seen.has(name),'缺动作 '+name);
   return {n,photos:checks.reduce((sum,c)=>sum+(c.frames?.length||0),0),jobs:[...seen]};
 }
 async function cross(back){
   const key=back?'s':'w';
   await page.keyboard.down(key);
   let status;
   try{
    status=await page.evaluate(async back=>{
      const {f,I,D,world,frame}=trip,from=back?null:world,to=back?world:null;
      let ticks=0,fade=0,hit=0;
      if(!f.keys.has(back?'b':'f'))throw Error('菜单截断方向键');
      for(;ticks<150&&I.dest()===from;ticks++){
        D.tick(1/60);D.doorWalk();
        if(f.fade)fade++;
        if(D.bodyHits(f.q.u,f.q.v,f.q.z+.03,7.65))hit++;
        if(ticks%7===0)frame();
      }
      if(I.dest()!==to||fade||hit||f.swim)throw Error('门槛 '+JSON.stringify([from,to,I.dest(),ticks,fade,hit,f.q]));
      for(let i=0;i<(back?28:12);i++){D.tick(1/60);D.doorWalk();}
      frame();return {from,to,ticks,fade,hit};
    },back);
   }finally{await page.keyboard.up(key);}
   await pic(back?'back':'castle');
   checks.push(status);
 }
 async function passage(){
   const before=await data();
   await press('e');
   await page.evaluate(async()=>{
     const {D,frame}=trip,t0=performance.now();
     for(;;){
       D.tick(1/60);frame();const m=D.portalStatus(),ms=performance.now()-t0;
       if(m.id===null&&m.ready&&ms>=935)return;
       if(ms>89000||m.error||ms>5700&&m.id!==null)throw Error('门尚未打开 '+JSON.stringify([m,D.hot()?.k]));
       await new Promise(r=>setTimeout(r,94));
     }
   });
   await pic('door');
   await cross(false);
   await cross(true);
   const next=await data();
   assert.deepEqual(next,before,'再次进门进度丢失');
   await walk(before.last,99);
 }
 const tour=async()=>{
   let m=await tab(),all=new Set(),count=0;
   const names=Object.keys(m.control).filter(k=>k.startsWith('shelf:'));
   assert.equal(names.length,4);
   for(const k of names){
     m=await control(k);
     for(let j=0;j<m.pages;j++){
       if(j)m=await control('next');
       await pic(k.slice(6)+j);
       for(const p of m.links){all.add(p[2]);count++;}
     }
   }
   assert(all.size>=23,'缺地址 '+Array.from(all).join(' '));
   await press('Tab');
   return {count,unique:all.size,stops:m.n,names:[...all]};
 };
 try{
   await boot(place.split(',')[0]);await page.evaluate(()=>document.fonts.ready.then(()=>true));
   if(process.argv.includes('--fine'))await page.evaluate(async()=>{
     if(!await PP.g3.fullWorld()||PP.g3.worldStage()!=='full')throw Error('未完成精细材质');
     await trip.aim();
   });
   await pic('entry');
   if(place==='metro')return tour();
   if(process.argv.includes('--wrists'))return await wrists();
   const turn=await page.evaluate(()=>['academy','antarctic','desert'].includes(trip.world));
   const vessel=process.argv.includes('--vessel');
   let n=0,old;
   while(n<32){
     const state=await data();
     if(state.done)break;
     const i=state.guide;
     if(i!==old)await walk(i,n);
     else await page.evaluate(()=>trip.aim());
     const prefix=('0'+n).slice(-2)+'-'+i+'-';
     if(process.argv.includes('--inspect')){
       await detail(i,prefix+'crouch');await page.evaluate(()=>trip.aim());
     }
     if(!n){
       await press('e');
       const interrupted=await page.evaluate(async()=>{
        const {f,D,state,aim}=trip,y=f.yaw;
        f.yaw+=1.29;D.tick(1/30);f.yaw=y;
        await aim();return [!!f.work,state().rev];
       });
       assert.deepEqual(interrupted,[false,state.rev]);
     }
     const reverse=turn&&n===(place==='antarctic'?1:0);
     await press(reverse?'Shift+e':'e');
     if(vessel){await part(.217);await pic(prefix+'hold');}
     if(place==='mountain'&&i===2){
       await part(.316);await pic(prefix+'pour');
       await part(.363);await pic(prefix+'chute');
     }
     const a=await part(.394);
     if(reverse)assert.equal(a.step,-1);
     if(a.rev!==state.rev)throw Error('提前扣料');
     await pic(('0'+n).slice(-2)+'-'+i+'-reach');
     if(vessel){await part(.487);await pic(prefix+'tilt');}
     await part(-1);await pic(('0'+n).slice(-2)+'-'+i+'-contact');
     if(vessel){await part(.661);await pic(prefix+'flow');}
     const b=await part(.781);
     await pic(('0'+n).slice(-2)+'-'+i+'-touch');
     if(vessel){await part(.937);await pic(prefix+'lift');}
     const c=await part(1.066);
     if(b.rev!==c.rev||state.rev===c.rev)throw Error('动作错账 '+JSON.stringify([a,b,c]));
     await pic(('0'+n).slice(-2)+'-'+i+'-after');
     if(process.argv.includes('--inspect'))await detail(i,prefix+'result');
     checks.push(c);n++;old=i;
   }
   let end=await data();
   assert.ok(end.done);
   if(place==='snow'){
     await page.evaluate(()=>{trip.f.p.n.thirst=14;});
     const sample=async pair=>{for(const [at,label] of pair){await part(at);await pic('tea-'+label);}};
     if(vessel){
       // 接到茶但尚未入口，此时转身不能结算口渴或重复扣一份茶。
       await page.evaluate(()=>trip.aim());await press('e');await part(.528);
       const untouched=await page.evaluate(async()=>{
         const {f,D,state,aim}=trip,y=f.yaw;
         f.yaw+=1.33;D.tick(1/30);f.yaw=y;await aim();
         return [!!f.work,state().rev,state().pours,f.p.n.thirst];
       });
       assert.deepEqual(untouched,[false,end.rev,3,14]);checks.push({untouched});
     }
     for(let j=0;j<4;j++){
       await page.evaluate(()=>trip.aim());await press('e');
       if(vessel&&j===0){
         await sample([[.161,'valve'],[.253,'stream'],[.33,'filled'],[.447,'raise']]);
         assert.equal(await page.locator('.toast').filter({hasText:'收回了手'}).count(),0,'重试时残留上次取消提示');
       }
       await part(.55);await pic('drink-'+j);
       if(vessel&&j===0){
         await sample([[.59,'cup'],[.629,'lip'],[.681,'sip']]);
         assert.equal((await data()).rev,end.rev,'还没喝到就结算了');
         await sample([[.764,'empty'],[.867,'lower']]);
         assert.equal((await data()).rev,end.rev+1,'喝完才应该扣一份');
       }
       const a=await part(1.005);
       assert.equal(a.rev,end.rev+Math.min(3,j+1),'只有确实喝到的三杯才更新记录');
       assert.equal(a.drink,j<3);assert.equal(a.cups,Math.max(0,2-j));assert.equal(a.thirst,Math.min(62,14+(j+1)*16));checks.push(a);
     }
     // 完成煮茶后还喝了三杯。以离开炉边时的状态检查回程和存档。
     end=await data();
     assert.equal(end.pours,0);
   }
   if(process.argv.includes('--return')){
     const paired=await require('./test-field-return.cjs')({page,checks,place,boot,data,pic,walk,part,press,detail});
     end=paired.end;n+=paired.steps;
   }
   await walk('gate',n);
   const gate=checks.at(-1);
   if(!process.argv.includes('--local'))await passage();
   let reload=false;
   if(process.argv.includes('--reload')){
     const file=await page.evaluate(id=>{
       PP.save.write();
       const raw=JSON.parse(localStorage.getItem('pixelpets.save.v1'));
       return raw.econ?.fieldwork?.[id];
     },place);
     assert(file&&file.done,'存档中缺少已完成的在地手艺');
     assert.equal(file.rev,end.rev,'离开场景时重扣了消耗');
     assert.deepEqual(file.a,end.a);
     await page.reload({timeout:120000});
     await page.waitForFunction(()=>window.PP?.started,null,{polling:90});
     const actual=await page.evaluate(id=>({
       file:PP.G.save.econ.fieldwork?.[id],
       current:PP.FIELDWORK.state(id)
     }),place);
     assert.deepEqual(actual.file,file);
     assert.equal(actual.current.rev,file.rev);
     assert(actual.current.done&&JSON.stringify(actual.current.a)===JSON.stringify(file.a));
     if(process.argv.includes('--return')){
        const handoff=checks.find(x=>x.pair);
        const check=await page.evaluate(id=>PP.G.save.econ.fieldwork?.[id],handoff.pair[1]);
        assert.equal(check.rev,handoff.partner.rev,'伙伴岛工序有误');
        assert.deepEqual(check.habitat,handoff.partner.habitat,'伙伴岛的环境没有保留');
        assert.equal(actual.current.offer,check.round,'重载时带回的材料消失');
      }
      checks.push({reload:true,place,file});reload=true;
   }
   return {place,steps:n,checks:checks.length,done:end.done,gate,reload};
 }catch(error){
   await pic('failure').catch(()=>{});throw error;
 }finally{
   if(out)fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(checks,null,2));
 }
}
runPlaytest(run,opts).catch(e=>{console.error(e);process.exitCode=1;});
