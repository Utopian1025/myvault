// 7 地的第一人称返查。保留玩家可站的位置、相机与朝向，记录耳羽、脚下阴影、居民和草坡。
// node scripts/test-landscape-eyes.cjs <隔离证据目录> [all|forest,jungle] [spring] [day|dusk|night] [984x635] [entry,animals,profiles,people,walk,field,far,home,birds,hud,locked,room,roof,wing,ground,canopy,rain,flakes] [旧机位.json]
'use strict';
const path=require('node:path'),fs=require('node:fs'),{runPlaytest}=require('./playtest-browser.cjs');
const available='forest,jungle,savanna,desert,mountain,snow,antarctic';
const [dest,list='all',season='spring',light='day',size='984x635',names='entry,animals,people,walk,field,far,home',poseFile]=process.argv.slice(2);
if(!dest)throw Error('需要独立目录');
const [width,height]=size.split('x').map(Number),ids=(list==='all'?available:list).split(','),out=path.resolve(dest);
const compare=poseFile?JSON.parse(fs.readFileSync(poseFile,'utf8')):null;
const sky=names.split(',').includes('rain')?'rain':names.split(',').includes('flakes')?'flakes':'clear';
const loadTime=({day:[10,28],dusk:[17,28],night:[21,10]})[light];
fs.mkdirSync(out,{recursive:true});
runPlaytest(async page=>{
  const gpu=await page.evaluate(async({season,light,loadTime,sky})=>{
    const P=window.PP,I=P.isle,s=P.G.save.settings;
    if(!P.g3.init()||!await P.g3.fullWorld())throw Error('无法启动 3D');
    const gl=P.g3.canvas().getContext('webgl2'),dbg=gl.getExtension('WEBGL_debug_renderer_info');
    Object.assign(s,{fpKeysHide:true,fpHands:false,fpFull:true,fpMouse:false,isleBg:true,fpQ:'fine',
      fpAdaptive:false,fpFov:75,fpDist:0,worldHigh:false,islePix:false,fpMap:false,seasonFix:season,weather:'sunny'});
    const e=P.env.get(),l=({day:1,dusk:.46,night:.084})[light],hour=loadTime[0]+loadTime[1]/60;
    const fx=sky==='rain'?{rain:.793,wind:.556,cloud:.897,dark:.438,snow:0}:
      sky==='flakes'?{snow:.804,wind:.356,cloud:.62,dark:.208,rain:0}:{};
    P.env.get=()=>({...e,season,holiday:null,time:{...e.time,hour,phase:light,light:l,rise:6,set:18.15},fx});
    P.season=()=>season;
    P.G.save.flags.journalWelcome=1;
    if(!P.JOURNEY.enter(true))throw Error('展开失败');
    const pageCanvas=document.createElement('canvas');pageCanvas.width=P.G.W;pageCanvas.height=P.G.H;
    const ctx=pageCanvas.getContext('2d'),animals=new Map(),put=P.PET3DM.put;
    P.PET3DM.put=function(m,p,u,v,z,yaw,h){
      if(p.wild&&p.groundAt)animals.set(m.pick,{species:p.d.species,pk:m.pick,pose:p.anim,u,v,z,yaw,h,closed:!!p.blinking,alert:!!p.watch});
      return put.apply(this,arguments);
    };
    window.checkLens={gl,animals,
      render(){
        animals.clear();ctx.clearRect(0,0,pageCanvas.width,pageCanvas.height);
        I.renderBack(ctx);I.renderFront(ctx);
        if(gl.isContextLost()||gl.getError()||I.fpState()?._herr)throw Error('绘制失败 '+I.dest());
      },
      photo(hud=false){
        const cv=hud?pageCanvas:P.g3.canvas(),copy=document.createElement('canvas');copy.width=cv.width;copy.height=cv.height;
        const g=copy.getContext('2d',{willReadFrequently:true});g.drawImage(cv,0,0);
        const a=g.getImageData(0,0,copy.width,copy.height).data;
        let n=0,s=0,k=0,black=0;
        for(let i=0;i<a.length;i+=128){
          if(a[i+3]<35)continue;
          const l=.213*a[i]+.715*a[i+1]+.072*a[i+2];
          n++;s+=l;k+=l*l;if(l<10)black++;
        }
        const mean=s/n,sd=Math.sqrt(Math.max(0,k/n-mean*mean));
        if(n<a.length*.68/128||sd<2.4||black/n>.85)throw Error(I.dest()+' 空画面');
        return {data:copy.toDataURL('image/jpeg',.943).split(',')[1],mean,sd,size:[copy.width,copy.height]};
      }
    };
    return dbg?gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);
  },{season,light,loadTime,sky});
  const report={season,light,sky,gpu,sizes:[width,height],areas:{}};
  for(const id of ids){
    const info=await page.evaluate(async({id,names,prev})=>{
      const I=PP.isle,T=I.fpDebug,D=PP.DEST,S=PP.G.save.settings,L=window.checkLens;
      if(!D.LIST.includes(id))throw Error('目标无效 '+id);
      if(!await PP.HORIZON.prepare(id).ready)throw Error('远景未装入 '+id);
      const start=performance.now();I.travel(id);
      if(I.dest()!==id)throw Error('未进入 '+id);
      const f=I.fpState(),gate={...f.q,yaw:f.yaw},initial=D.wildPositions(id),views=[],pics={};
      const report={id,make:performance.now()-start,tri:T.cpu().p.length/9,views,issues:[],animals:initial.length};
      const has=name=>names.split(',').includes(name);
      if(has('locked'))PP.DEST={...D,dyn:(id,o)=>D.dyn(id,{...o,t:2.671})};
      const {cos,sin,hypot,atan2,abs,min,max,PI}=Math,point=(u,v,crouch=false)=>{
        if(!D.inside(u,v,1.2,id))return;
        const z0=D.walkZ(id,u,v),surf=T.surf(u,v,z0+1.83),z=surf?.z;
        if(!Number.isFinite(z)||abs(z-z0)>1.37||T.bodyHits(u,v,z,crouch?4.2:7.8))return;
        return {u,v,z};
      };
      const place=p=>{
        if(!p)return false;
        f.keys.clear();Object.assign(f.q,{u:p.u,v:p.v,z:p.z,lv:1});S.fpFov=p.fov||75;S.fpDist=0;
        Object.assign(f,{yaw:p.yaw,pitch:p.pitch,eyeH:null,camZ:null,vz:0,air:false,land:0,bob:0,camD:0,auto:null,
          mapGoal:null,swim:false,under:false,pose:null,bankAim:null,crouch:!!p.crouch,crouchT:!!p.crouch,
          fade:0,aimT:-Infinity,_cam:null,_camT:null,last:performance.now()});return true;
      };
      const shoot=(key,p=null,subject=null)=>{
        let lock=false;
        if(prev?.views&&p){
          const fixed=prev.views.find(x=>x.key===key)?.at;
          if(fixed){
            const q=point(fixed.u,fixed.v,fixed.crouch);
            if(q){p={...fixed,...q};lock=true;}else report.issues.push({key,problem:'旧站位已被挡住'});
          }
        }
        if(p&&!place(p))throw Error(id+' '+key+' 未站稳');
        f.last=performance.now();L.render();f.last=performance.now();L.render();
        const shot=L.photo(key==='hud'||key==='grip'),at={u:f.q.u,v:f.q.v,z:f.q.z,yaw:f.yaw,pitch:f.pitch,crouch:!!f.crouch,fov:S.fpFov};
        pics[key]=shot.data;delete shot.data;
        const actors=Array.from(L.animals.values());
        if(initial.some(a=>!actors.some(b=>a.pk===b.pk&&a.species===b.species)))throw Error(id+' '+key+' 居民有遗漏');
        views.push({key,at,lock,subject,...shot,actors,people:PP.TOWNLIFE?.visible(id)?.map(({id,u,v,z,yaw,role})=>({id,u,v,z,yaw,role}))||[]});
      };
      const aim=(u,v,z,h,yaw,near,person)=>{
        const crouch=!person&&h<5.17,E=crouch?3.6:7.2;
        let base=person?4.39:near?max(h*.693,2.31):max(h*1.03,4.26),aim=null,high=-Infinity;
        for(const dd of [0,1.04,-.34])for(const da of [.594,-.594,.349,-.349,.94,-.94,.024,1.22,-1.22]){
          const d=base+dd,angle=yaw+da,r=point(u+d*cos(angle),v+d*sin(angle),crouch);
          if(!r||abs(z-r.z)>2.23)continue;
          const yaw0=atan2(v-r.v,u-r.u),pitch=atan2(z+h*.486-E-r.z,d*2.45),S=r.z+E;
          let score=-abs(dd)*.35-abs(abs(da)-.594)-abs(z-r.z)*.13;
          for(let k=1;k<19;k++){
            const a=k/20,t=S*(1-a)+(z+h*.53)*a;
            if(T.col(u*a+r.u*(1-a),v*a+r.v*(1-a),t-.18,t+.18).length)score-=1;
          }
          if(person)for(const other of people){
            const dx=other.u-r.u,dy=other.v-r.v,along=dx*cos(yaw0)+dy*sin(yaw0);
            if(along>=-.16&&along<d-.342)score-=max(0,1.26-abs(-dx*sin(yaw0)+dy*cos(yaw0)))*8;
          }
          if(score>high){aim={...r,yaw:yaw0,pitch,fov:near?55:68,crouch};high=score;}
        }
        return aim;
      };
      L.render();const startActors=Array.from(L.animals.values()),people=PP.TOWNLIFE?.visible(id)?.slice()||[];
      if(has('entry'))shoot('entry',{...gate,pitch:-.095});
      if(has('canopy'))shoot('canopy',{...gate,yaw:gate.yaw+.137,pitch:.372,fov:74});
      if(has('ground'))shoot('ground',{...gate,yaw:gate.yaw-.813,pitch:-.879});
      if(has('far'))shoot('far',{...gate,pitch:-.071,fov:55});
      if(has('hud')){
        S.fpHands=true;S.fpMap=true;T.nav();
        shoot('hud',{...gate,pitch:-.103});
        S.fpHands=false;S.fpMap=false;
      }
      if(has('birds')&&D.B[id]?.fauna?.includes('bird')){
        const source=PP.DEST;
        const i=D.flightSlots?.(id)?.at(-1)??4;
        // 真实出生眼高跟拍外圈。只固定运动图层的时间，体型、拍翼、地势、视场与渲染保持不变。
        for(const [idx,dt] of [-.18,.184,.528].entries()){
          const time=(PI/2+PI*2-1.3*i+.273)/.15+dt,{x,y,z}=D.flightPose(id,i,time);
          const yaw=atan2(y-gate.v,x-gate.u),pitch=atan2(z-gate.z-7.2,hypot(x-gate.u,y-gate.v)*2.45);
          const target={x,y,z,i,time};
          try{
            PP.DEST={...D,dyn:(id,o)=>D.dyn(id,{...o,t:time})};
            shoot('bird'+idx,{...gate,yaw,pitch,fov:55},target);
          }finally{PP.DEST=source;}
        }
      }
      for(const [i,a] of startActors.entries())if(has('animals')||has('profiles')){
        const key='animal'+i;
        const p=aim(a.u,a.v,a.z,a.h,a.yaw,true,false);
        if(!p){report.issues.push({key,problem:'找不到近看动物的位置'});continue;}
        if(has('animals'))shoot(key,p,a.species);
        if(has('profiles')){
          const q=aim(a.u,a.v,a.z,a.h,a.yaw+1.94,false,false);
          if(q)shoot('profile'+i,q,a.species);else report.issues.push({key,problem:'找不到侧面'});
        }
      }
      if(has('people'))for(const a of people){
        const key='person-'+a.id,p=aim(a.u,a.v,a.z,7.19,a.yaw,true,true);
        if(!p){report.issues.push({key,problem:'找不到看人的位置'});continue;}
        shoot(key,p,a.id);
      }
      if(has('field')){
        for(const [i,q] of (PP.FIELDWORK?.sites(id)||[]).entries()){
          const p=point(q.x,q.y,false);
          if(!p){report.issues.push({key:'field'+i,problem:'无法在操作位站立'});continue;}
          const d=hypot(q.u-p.u,q.v-p.v),g=D.surfZ(id,q.u,q.v);
          shoot('field'+i,{...p,yaw:atan2(q.v-p.v,q.u-p.u),pitch:atan2(g+2.27-7.2-p.z,d*2.45),fov:72},q.kind);
        }
      }
      PP.DEST=D;
      if(has('walk')){
        place({...gate,pitch:-.172});
        T.nav();
        const goal=D.roads(id).at(-1),ok=T.go(...goal,1),planned=f.auto?.pts?.length||0;
        let steps=0,pos={...f.q},travel=0,jumps=0;
        for(;ok&&f.auto&&steps<1440;steps++){
          T.tick(1/60);
          const d=hypot(f.q.u-pos.u,f.q.v-pos.v);
          if(d>.42)jumps++;
          travel+=d;pos={...f.q};
          if(steps%45===30&&f.auto)shoot('walk'+(steps+15)/45);
        }
        const miss=hypot(f.q.u-goal[0],f.q.v-goal[1]);
        report.walk={ok,goal,miss,planned,steps,travel,jumps,at:[f.q.u,f.q.v,f.q.z]};
        if(!ok||miss>1.15||jumps||steps>=1440)report.issues.push({key:'walk',problem:'自动走到近院有偏差',miss});
        shoot('walkEnd');
      }
      if(has('room')||has('roof')||has('wing')){
        const a=D.landmark(id);
        const inside=point(a.u,a.v+.21),approach=point(a.u,a.v+5.51);
        report.rain=PP.WEATHER3D?.climate?.(id,PP.env.get()?.fx);
        if(!inside||!approach)report.issues.push({key:'room',problem:'工坊中心或门口被挡住'});
        else{
          if(has('room')){
            shoot('door',{...approach,yaw:-PI/2,pitch:.12});
            shoot('work',{...inside,yaw:-PI/2+.071,pitch:-.318});
            shoot('outside',{...inside,yaw:PI/2+.068,pitch:-.163});
          }
          if(has('roof'))shoot('roof',{...inside,yaw:-PI/2-.207,pitch:.826});
          if(has('wing')){
            // 左右侧台、手的比例、低头与抬头都从同一个真实站立点比对。
            for(const side of [-1,1]){
              const offset=-.703;
              const yaw=atan2(offset,side*2.519);
              shoot(side<0?'left':'right',{...inside,yaw,pitch:-.396});
            }
            S.fpHands=true;S.fpMap=true;
            shoot('grip',{...inside,yaw:-PI/2+.077,pitch:-.52});
            S.fpHands=false;S.fpMap=false;
          }
        }
      }
      if(has('home')){
        const r=D.roads(id),u=r[Math.floor(r.length*.55)],q=point(u[0],u[1],false);
        if(q)shoot('home',{...q,yaw:atan2(gate.v-q.v,gate.u-q.u),pitch:-.121});
        else report.issues.push({key:'home',problem:'回望位置不可站'});
      }
      return {report,pics};
    },{id,names,prev:compare?.areas?.[id]||null});
    for(const [k,bytes] of Object.entries(info.pics))fs.writeFileSync(path.join(out,id+'-'+k+'.jpg'),Buffer.from(bytes,'base64'));
    report.areas[id]=info.report;
    fs.writeFileSync(path.join(out,'survey.json'),JSON.stringify(report,null,2));
    console.error(id,info.report.tri,info.report.views.length,info.report.issues);
  }
  const all=Object.values(report.areas),issues=all.flatMap(q=>q.issues.map(i=>[q.id,i]));
  if(issues.length)throw Error('拍摄和自动行走存在缺口 '+JSON.stringify(issues));
  return {gpu,scenes:all.length,photos:all.reduce((s,q)=>s+q.views.length,0),actors:all.reduce((s,q)=>s+q.animals,0)};
},{viewport:{width,height},setup:page=>page.addInitScript(({day,time})=>{
  const ms=new Date(2026,day,15,...time,0).getTime();
  Date.now=()=>ms;
  window.requestAnimationFrame=()=>0;
  let seed=18469;Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
},{day:({spring:3,summer:6,autumn:9,winter:11})[season],time:loadTime})}).catch(e=>{console.error(e);process.exitCode=1;});
