// 截取隔离存档中游戏实际渲染的第一人称手部，指定物种、动作和时间点。
// node scripts/test-paws-gpu.cjs ../Desktopia-evidence/B7paws dock,farm,swim,dog,water-60,sow-45,nest-58 1152
'use strict';
const path=require('node:path'),fs=require('node:fs');
const {runPlaytest}=require('./playtest-browser.cjs');
const out=path.resolve(process.argv[2]||'../Desktopia-evidence/B7paws');
const ids=(process.argv[3]||'dock,farm,palm,swim,night,dog,rabbit,duck,cow,crab,water-55,sow-65,nest-66,rod').split(',');
const width=+process.argv[4]||1152,height=(+process.argv[5]||Math.round(width*.603))+44;
// --cast 用同一时钟和相机复拍四种实际手势。两份原模参数只在隔离对照中替换。
const cast=process.argv.includes('--cast');
const opts={nativeGPU:process.env.DESKTOPIA_GPU==='1',viewport:{width,height},async setup(page){
  page.setDefaultTimeout(100000);
  for(const name of ['hands3d','folkTailor','protagonist']){
    const flag='--'+name+'=',prior=process.argv.find(s=>s.startsWith(flag))?.slice(flag.length);
    if(prior)await page.route('**/'+name+'.js*',r=>r.fulfill({
      status:200,contentType:'application/javascript; charset=utf-8',body:fs.readFileSync(prior,'utf8')}));
  }
  await page.addInitScript(()=>{
    window.requestAnimationFrame=()=>0;
    let s=97531;Math.random=()=>((s=Math.imul(s,1664525)+1013904223>>>0)/4294967296);
  });
}};
async function capture(page){
  fs.mkdirSync(out,{recursive:true});
  await page.evaluate(require('./observe-traveler.cjs'));
  const gpu=await page.evaluate(async cast=>{
    if(!PP.g3.init()||!await PP.g3.fullWorld())throw Error('WebGL2 未初始化');
    const gl=PP.g3.canvas().getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info');
    const env=PP.env.get();window.sky='day';
    PP.env.get=()=>({...env,time:{...env.time,phase:window.sky},fx:{}});
    PP.season=()=>'summer';
    Object.assign(PP.G.save.settings,{fpKeysHide:true,fpFull:true,pet3d:true,worldHigh:false,fpAdaptive:false,reduceMotion:true,fpMouse:false,isleBg:true,fpQ:'fine',islePix:false});
    await PP.HORIZON?.prepare(null).ready;
    if(!PP.JOURNEY.enter(true))throw Error('无法进入 3D 世界');PP.isle.fpDebug.rebuild();
    const canvas=document.createElement('canvas');canvas.width=PP.G.W;canvas.height=PP.G.H;
    const x=canvas.getContext('2d');
    window.paint=()=>{
      x.clearRect(0,0,canvas.width,canvas.height);PP.isle.renderBack(x);PP.isle.renderFront(x);
      const fp=PP.isle.fpState();
      if(fp._herr||fp._err)throw Error(fp._herr||fp._err);
      if(gl.isContextLost()||gl.getError())throw Error('WebGL 错误');
    };
    window.getShot=()=>{
      const r=PP.isle.rect(),thumb=document.createElement('canvas');
      thumb.width=r.vw;thumb.height=r.vh;
      thumb.getContext('2d').drawImage(canvas,-r.vx0,-r.vy0);
      return thumb.toDataURL().split(',')[1];
    };
    const clock=performance.now.bind(performance);
    let t=cast?303840:clock()+2800;
    window.moveClock=(ms=2137)=>t+=ms;
    performance.now=()=>t;
    return ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);
  },cast);
  console.log(gpu);
  const shots=[];
  for(const id of ids) {
    if(!/^[a-z0-9_-]+$/i.test(id))throw Error('机位名不合法');
    const data=await page.evaluate(async ([id,cast])=>{
      const [name,amount,extra,tint]=id.split('-'),u=Number.isFinite(Number(amount))?Number(amount)/100:.55;
      const stations={water:['garden','plot'],sow:['garden','plot'],pick:['garden','plot'],nest:['pasture','nest'],wheat:['farm','wheat'],
        milk:['pasture','trough'],feed:['pasture','trough'],grind:['farm','mill'],pump:['garden','pump'],compost:['garden','compost'],
        worm:['garden','compost'],fruit:['orchard','fruit'],hive:['orchard','hive'],fleece:['pasture','fleece']};
      const station=stations[name];
      const II=PP.isle,dest=station?station[0]:name==='teacup'?'snow':PP.DEST.LIST.includes(name)?name:null;
      if(PP.HORIZON&&!(await PP.HORIZON.prepare(dest).ready))throw Error('远景加载失败 '+name);
      if(dest!==II.dest()){II.travel(dest);II.fpDebug.rebuild();II.fpDebug.nav();}
      const fp=II.fpState(),S=PP.G.save.settings,dive=name==='swim'||name==='dive';
      const now=window.moveClock();
      S.fpFov=name==='fov'?+amount:78;S.fpDist=fp.camD=0;
      window.sky=name==='night'?'night':name==='dusk'?'dusk':'day';
      if(!dest){
        Object.assign(fp.q,dive?{u:25,v:5,z:-10,lv:1}:{u:24.6,v:50.42,z:name==='glide'?22:.25,lv:1});
        Object.assign(fp,{yaw:dive?1.16:-1.594,pitch:dive?-.41:-.12});
      }
      Object.assign(fp,{swim:dive,under:dive,atPond:dive,camZ:null,eyeH:null,_cam:null,_camT:null,last:performance.now(),vz:0,air:false,fade:0,auto:null,aimT:-Infinity,glide:false,glideT:0,_hL:null,_hR:null});
      if(name==='glide'){fp.air=true;II.fpDebug.glide();if(!fp.glide)throw Error('无法启动滑翔');fp.glideT=performance.now()-800;}
      const sp=PP.SPECIES[name]?name:PP.SPECIES[extra]?extra:'cat',color=PP.SPECIES[name]?amount:tint;
      const coat=PP.SPR.PAL[sp]?.[color]?color:PP.SPECIES[sp].coats[0];
      const pet=PP.Pet.create(sp,coat,'试玩',{shiny:coat==='shiny'});
      // 设置隔离档主角形态及动作时间，观察器只读取正式主体，不替换任何生成函数。
      Object.assign(fp.p.d,{species:sp,coat,shiny:!!pet.d.shiny});
      fp.p.pal=pet.pal;fp.p.fpFood=null;
      fp.keys.clear();
      Object.assign(fp,{last:now,pose:['sit','lie'].includes(name)?name:null,_actorProbe:true,
        _hero:null,_heroReport:null,_vmPose:null,_wa:null,work:null,fish:null,cup:null,wood:0,
        _hwk:0,bob:0,under:dive,atPond:false,waterPose:null,_herr:'',_err:'',bankAim:null,orbit:null,
        boom:0,camD:0,useT:name==='tap'?now-u*420:0});
      if(name==='walk'||name==='run'||dive){
        fp.keys.add('f');if(name==='run')fp.keys.add('run');
        fp._hwk=name==='run'?1.4:1;fp.bob=u*Math.PI*4;
      }
      if(name==='lean'||name==='palm')fp.pitch=-1.175;
      if(name==='wood')fp.wood=5;
      const actions={water:'water',sow:'sow',pick:'harvest',nest:'harvest',wheat:'harvest',milk:'use',feed:'use',grind:'use',pump:'use',compost:'use',worm:'use',fruit:'harvest',hive:'harvest',fleece:'harvest',rod:'rod',eat:'eat',wood:'wood',snack:'snack',fish:'fish',use:'use'};
      if(name==='rod'||name==='fish'){
        const F=PP.FORT;
        Object.assign(fp.q,{...F.FISH,z:II.fpDebug.surf(F.FISH.u,F.FISH.v,2).z,lv:1});
        const site={scene:'home',kind:PP.ANGLING.kindOf('home'),...F.BOB,z:F.LAKE.z,firstPerson:true};
        if(cast){
          fp.pitch=tint==='bank'?-.436:tint==='edge'?-.87:-1.242;
          const line=PP.ANGLING.start(site,null,now-1000*(name==='fish'?1.5:u));
          if(!line)throw Error('主岛实际钓点未开 '+id);
          fp.fish=line;fp._floatView=null;
          if(u>1||name==='fish'){
            // 从同一条线的实际来鱼时刻逐次走到咬钩，再给观察相机预留 80ms。
            PP.ANGLING.tick(line,line.t0+601);
            PP.ANGLING.tick(line,line.come+1);
            PP.ANGLING.tick(line,line.arrive+1);
            while(line.ph==='nibble')PP.ANGLING.tick(line,line.probe+1);
            if(line.ph!=='bite'||!line.sp)throw Error('鱼没有咬钩');
            const shift=now-(line.biteEnd-line.win)-80;
            for(const k of ['t0','come','arrive','probe','nibT','biteEnd'])if(line[k])line[k]+=shift;
          }
        }else fp.fish={...site,ph:name==='rod'?'wait':'reel',t0:now-820,come:now+25000};
        fp.yaw=Math.atan2(F.BOB.v-fp.q.v,F.BOB.u-fp.q.u);
      }else if(actions[name]&&name!=='wood'){
        fp.work={k:'visual',verb:name,tool:actions[name],label:name,t0:now-1450*u,dur:1450};
        if(station){
          const site=PP.COUNTRY.sites(dest).find(s=>s.kind===station[1]);
          if(!site)throw Error('未找到作业点 '+name);
          const d=1.79,u=site.u,v=site.v+d,z=PP.DEST.surfZ(dest,u,v),e=PP.econ.E();
          Object.assign(fp.q,{u,v,z,lv:1});fp.yaw=-Math.PI/2;fp.pitch=-.63;
          if(name==='pick'||name==='water'){
            (e.farm||=[])[site.i]={crop:extra||'corn',t0:Date.now()-(name==='pick'?8e8:1000),water:name==='pick'?2:0};
          }
          Object.assign(fp.work,{id:dest,pk:site.pk,origin:[u,v],record:e,site});
        }
      }
      if(['carry','sip','steam','art'].includes(name)){
        const coffee={drink:'latte',roast:'medium',grind:'fine',art:'leaf',ice:false,sips:3};
        if(name==='carry')fp.cup=coffee;
        else {
          const dur=name==='sip'?1750:name==='steam'?2300:2800;
          fp.work={k:'visual',verb:name,tool:'use',coffee,t0:now-u*dur,dur};
        }
      }
      if(name==='teacup'){
        const F=PP.FIELDWORK,sites=F.sites('snow'),s=sites[2],time=Date.now(),e=PP.econ.E();
        let brewed=F.make('snow',time,'summer',.327);
        for(const step of sites)brewed=F.resolve(step,brewed,time).s;
        if(!brewed.done||!brewed.pours)throw Error('雪地花茶未准备好');
        (e.fieldwork||={}).snow=brewed;
        const z=PP.DEST.surfZ('snow',s.x,s.y),to=PP.DEST.surfZ('snow',s.u,s.v)+PP.FIELD_ART.height(s);
        Object.assign(fp.q,{u:s.x,v:s.y,z,lv:1});
        fp.yaw=Math.atan2(s.v-s.y,s.u-s.x);
        fp.pitch=Math.atan2(to-z-PP.PROTAGONIST.eyeLevel(fp.p),Math.hypot(s.u-s.x,s.v-s.y)*2.45);
        fp.bankAim={id:'snow',field:s.pk,u:s.x,v:s.y,x:s.u,y:s.v,z:to,yaw:fp.yaw,pitch:fp.pitch};
        fp.work={k:'field',site:s,id:'snow',pk:s.pk,step:1,drinking:true,tool:'use',verb:'field',rev:brewed.rev,code:brewed.code,
          a:brewed.a.slice(),load:brewed.load,after:F.resolve(s,brewed,time).s,dur:2138,hit:.731,t0:now-2138*u,label:F.action(s,brewed),
          origin:[s.x,s.y,z],view:fp.yaw,record:e};
      }
      if(name==='eat')fp.p.fpFood=PP.econ.edible?.(tint)?tint:'d_milkbread';
      const probe=window.travelerProbe,before=probe.frames,expected=fp.work?.verb;
      paint();paint();
      if(cast&&name==='fish'){
        fp.fish.closed=true;fp.fish=null;
        window.moveClock(16);paint();
        window.moveClock(Math.min(423,Math.max(0,(u-2)*1000)));paint();
      }
      const q=probe.last;
      if(probe.frames===before||q.sp!==sp||!q.eyes)throw Error('第一视角未送显 '+id);
      if(expected&&q.action!==expected)throw Error('动作被覆盖 '+id+' '+q.action);
      if(fp.fish&&(!q.tip||(!q.bob&&fp.fish.ph!=='fly')))throw Error('缺少鱼线 '+id);
      if(cast&&name==='fish'&&q.gear!==2)throw Error('收线中途没有竿和轮 '+id);
      const cam=II.fpDebug.camera();
      return {...q,id,coat,pitch:cam?.pitch,gaze:fp._hero?.gaze,png:getShot()};
    },[id,cast]);
    fs.writeFileSync(path.join(out,id+'.png'),Buffer.from(data.png,'base64'));
    delete data.png;console.log(data);shots.push(data);
  }
  fs.writeFileSync(path.join(out,'shots.json'),JSON.stringify({gpu,shots},null,2));
  return {gpu,count:shots.length};
}
runPlaytest(capture,opts).catch(e=>{console.error(e);process.exitCode=1;});
