// node scripts/test-tide-views.cjs out [all|home,brook,...] [984x660] [day|dusk|rain|night|dawn] [walk,window,outside,seats,port,drift,bench,piercam,pierlook,pierpan] [cat] [spring]
// 镜头和座位抽样，进站、切换和存档另用连续行走脚本。每帧用实车、车上乘客、正式渲染和真实地理。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {runPlaytest}=require('./playtest-browser.cjs');
const [folder,ids='all',size='984x660',phase='day',parts='walk,window,outside,port',animal='cat',season='spring']=process.argv.slice(2);
const [vw,vh]=size.split('x').map(Number);
fs.mkdirSync(folder,{recursive:true});
const report={phase,animal,season,rows:[],failed:[]};
const write=()=>fs.writeFileSync(path.join(folder,'report.json'),JSON.stringify(report,null,2));
async function capture(page){
  report.driver=await page.evaluate(async({phase,animal,season,vw,vh})=>{
    const P=PP,I=P.isle,D=I.fpDebug,G=P.g3,T=P.TIDEWAY,R=P.TIDE_RIDE,C=P.TIDE_CAR,A=P.AIRWAYS;
    if(!G.init()||!await G.fullWorld())throw Error('未能启用世界');
    const gl=G.canvas().getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info');
    const dev=gl.getParameter(ext.UNMASKED_RENDERER_WEBGL);
    await Promise.all([A.warm('home'),...T.stops.map(st=>P.HORIZON.prepare(st.id).ready)]);
    Object.assign(P.G.save.settings,{fpHands:true,sound:false,quiet:true,fpFull:true,fpMouse:false,fpKeysHide:true,
      fpQ:'fine',fpAdaptive:false,fpFov:76,fpDist:0,fpSpeed:1,worldHigh:false,islePix:false,weather:phase==='rain'?'rain':'sun',seasonFix:season});
    P.G.save.flags.journalWelcome=1;
    const env=P.env.get(),light=phase==='rain'?'dusk':phase,rain=phase==='rain'?.83:0;
    const hour=({day:12.21,dusk:17.94,night:22.6,dawn:6.32})[light];
    P.env.get=()=>({...env,season,holiday:null,time:{...env.time,phase:light,hour,
      minutes:Math.floor(hour*60),rise:6,set:18.15,season,light:light==='day'?1:light==='night'?.08:.46},
      fx:{cloud:rain*.92,rain,dark:rain*.43,wind:.13+.38*rain,snow:0}});
    P.season=()=>season;
    P.JOURNEY.enter(true);
    const fp=I.fpState(),L={vw,vh},trip=D.tideTrip;
    if(animal!=='cat'){
      const p=P.Pet.create(animal,P.SPECIES[animal].coats[0],'看海');
      Object.assign(fp.p.d,{species:animal,coat:p.d.coat});fp.p.pal=p.pal;
    }
    const cv=document.createElement('canvas'),g=cv.getContext('2d',{willReadFrequently:true});
    cv.width=vw;cv.height=vh;
    const {sin,cos,PI,atan2,hypot}=Math;
    const wait=ms=>new Promise(r=>setTimeout(r,ms));
    const turn=a=>atan2(sin(a),cos(a));
    function update(r,until,sec=86){
      let k=0;
      while(!until()&&k++<sec*30)R.step(r,1/30);
      if(!until())throw Error('未到指定机位 '+JSON.stringify(R.save(r)));
    }
    const look=(st,x,y,z,u,v,h,fov=1.24)=>{
      const e=T.point(st,x,y,z),p=T.point(st,u,v,h);
      return {eye:[e.x,e.y,e.z],yaw:atan2(p.y-e.y,p.x-e.x),pitch:atan2((p.z-e.z)/T.K,hypot(p.x-e.x,p.y-e.y)),third:19,fov};
    };
    window.cases=async({id,parts})=>{
      const st=T.stop(id);
      if(I.dest()!==st.id)I.travel(st.id);
      D.rebuild();
      const begin=performance.now();
      // 预热与实际车站逐地取同一地表季节。否则冬夜首个同步批次只能拍到临时栈台。
      const snow=P.HORIZON.surfaceSeason(st.id,season,0)==='winter';
      P.TIDE_TRACK.prepare(st,season,snow);
      while(!P.TIDE_TRACK.ready(st,season,snow)&&performance.now()-begin<6000)await wait(33);
      if(!P.TIDE_TRACK.ready(st,season,snow))throw Error('实景站屋尚未就绪 '+st.key);
      const rows=[];
      // 同时记录实际交给显卡的乘客可见度。只在指定近身复拍时读取，保留原绘图调用。
      const collect=P.TIDE_TRACK.collect;
      let opacity;
      if(parts.includes('pierpan'))P.TIDE_TRACK.collect=(a,b,o)=>{
        opacity=o?.actor?1-(o.actor.fade||0):0;
        return collect(a,b,o);
      };
      const init=()=>{const r=R.start(st);r.view='eyes';r.pitch=-.082;return r;};
      const save=(name,r,view=null)=>{
        const key=id+'-'+name;
        const tic=performance.now();
        const frame=trip.render(r,L,1/30,{scale:1,view});
        const draw=performance.now()-tic;
        g.clearRect(0,0,vw,vh);g.drawImage(frame,0,0,vw,vh);
        const im=g.getImageData(0,0,vw,vh),px=im.data;
        let dark=0,empty=0,n=0,sum=0;
        for(let i=0;i<px.length;i+=16){
          const l=px[i]*.236+px[i+1]*.614+px[i+2]*.15;
          sum+=l;n++;if(l<8)dark++;if(px[i+3]<102)empty++;
        }
        const err=gl.getError();
        const jpeg=cv.toDataURL('image/jpeg',.94).split(',')[1];
        rows.push({key,jpeg,time:r.time,s:r.train.s,stage:R.station(r),phase:r.phase,seat:r.seat,opacity,
          eye:r.global,pupil:r.pupil,focus:r.focus,weight:r.coverage,calls:r.batches,draw,err,empty:empty/n,dark:dark/n,L:sum/n});
      };
      if(parts.includes('walk')){
        const r=init();
        save('upper',r);
        update(r,()=>r.y<T.BRINK+st.length*.48);save('bridge',r);
        if(st.flat){
          update(r,()=>r.y<T.LIFT);save('pavilion',r);
        }else{
          update(r,()=>r.hoist.to<0&&r.hoist.z<(st.height+T.FLOOR)*.5);
          save('lift',r);
        }
        update(r,()=>R.station(r)==='platform');save('gate',r);
        update(r,()=>r.y<4.83);save('threshold',r);
        update(r,()=>r.y<.16);save('aboard',r);
        update(r,()=>r.sit>=1);save('sitting',r);
      }
      if(parts.includes('port')){
        const r=init();
        save('shore',r,look(st,-27,-19,9.4,0,3,8.3));
        save('end',r,look(st,20,4.9,10.87,0,4.5,6.9));
        save('quay',r,look(st,9.3,4.86,8.66,-2.81,6.1,7.82));
        save('over',r,look(st,-31,-22,st.height+24,0,12,st.height*.49,1.07));
        save('arches',r,look(st,13,23,st.height+14,0,20,st.height));
      }
      if(parts.includes('bench')){
        // 跟实际乘降走到站台，走到外侧座、换到里座，再起身。侧面验落臀，正面验衣角和鞋，
        // 自己的双眼同时对照角色骨架，不能只让镜头对准凳子。
        const r=init(),seats=P.TIDESTOP.bench(st.key,st.side);
        update(r,()=>R.station(r)==='platform');
        for(const s of seats){
          const d=st.side,i=s.id,k='bench'+i;
          R.use(r,i?'swap':'bench',i);
          update(r,()=>r.bench===i&&r.sit>0);
          const face=look(st,i?-4.604:-9.487,5.236*d,7.427,s.x,s.y-.312*d,5.907,1.252);
          const side=look(st,i?-3.821:-9.693,7.183*d,7.101,s.x,s.y,6.027,1.363);
          save(k+'-rise',r,face);
          update(r,()=>r.sit>=.629);save(k+'-bend',r,side);
          update(r,()=>r.sit===1);save(k+'-front',r,face);
          save(k+'-side',r,side);
          save(k+'-eyes',r);
          const pose=C.pose(fp.p,{t:r.time,...s.approach,yaw:r.yaw,bench:s,sit:r.sit,pitch:r.pitch,lookYaw:r.lookYaw||0});
          const eye=P.TIDE_VIEW.where(st,pose.eyes);
          const delta=hypot(...eye.map((v,j)=>v-r.pupil[j]));
          const camera=hypot(...eye.map((v,j)=>v-r.global.eye[j]));
          Object.assign(rows.at(-1),{bench:i,delta,camera});
          if(delta>1e-5||camera>1e-5||!Number.isFinite(delta+camera))throw Error('候车长凳眼位与实际角色不符 '+k);
          r.lookYaw=i?.691:-.537;save(k+'-turn',r);r.lookYaw=0;
        }
        R.use(r,'stand');update(r,()=>!R.seated(r));
        if(!R.stand(r,r.x,r.y)||R.station(r)!=='platform')throw Error('起身未回站台');
        save('bench-away',r);
      }
      if(parts.includes('piercam')){
        // 进站的弯桥外侧、升降笼前的高梁，以及候车时的花器，都是原来跟随镜头容易穿过的位置。
        const r=init(),upper=T.BRINK+st.length;
        const follow=(key,v,p)=>{
          r.view='chase';
          r.chase=v==null?undefined:r.yaw+v;r.elevation=p;
          save(key,r);
        };
        update(r,()=>r.y<upper-.813);follow('ramp');
        update(r,()=>r.y<=upper-Math.min(st.length*.56,6.843));follow('curve');
        follow('curve-high',0,-.634);
        update(r,()=>r.y<T.BRINK+3.354);follow('pier-reverse',Math.PI,-.634);
        update(r,()=>r.y<T.BRINK+1.924);follow('porch-follow');
        update(r,()=>r.y<9.142);follow('pier-high',0,-1.027);
        update(r,()=>r.y<7.277);follow('pier-walk');
        R.use(r,'bench');update(r,()=>r.bench===0&&r.sit>=.563);follow('wait-pivot');
        update(r,()=>r.bench===0&&r.sit===1);
        follow('wait-follow');follow('wait-back',2.133,.054);
        R.use(r,'swap');update(r,()=>r.bench===1&&r.sit===1);follow('wait-second');
        R.use(r,'return');update(r,()=>r.y>T.BRINK+3.23);follow('back-arc');
        update(r,()=>r.y>upper-1.738);follow('back-shore');
        update(r,()=>r.returned);
      }
      if(parts.includes('pierlook')){
        const r=init(),upper=T.BRINK+st.length;
        const lookAt=(tag,angle,eye)=>{
          r.view=eye?'eyes':'chase';r.chase=eye?undefined:r.yaw;
          r.pitch=eye?angle:-.082;r.elevation=eye?undefined:angle;
          save(tag,r);
          r.view='chase';r.chase=r.elevation=undefined;r.pitch=-.082;
        };
        const sweep=key=>{
          lookAt(key+'-above',.913,true);lookAt(key+'-below',-1.128,true);
          lookAt(key+'-zenith',-1.321,false);lookAt(key+'-low',.435,false);
        };
        for(let i=1;i<=6;i++){
          update(r,()=>r.y<upper-i*.372);r.view='chase';save('enter-'+i,r);
        }
        update(r,()=>r.y<upper-.464*st.length);sweep('span');
        update(r,()=>r.y<T.BRINK+3.619);
        for(let i=1;i<=7;i++){update(r,()=>r.y<T.BRINK+3.656-i*.387);save('narrow-'+i,r);}
        update(r,()=>r.y<6.811);sweep('platform');
        R.use(r,'bench');
        for(let i=0;i<=7;i++){
          update(r,()=>r.bench===0&&r.sit>=i/7);save('swing-'+i,r);
        }
        sweep('seat');
        R.use(r,'swap');
        for(let i=0;i<=7;i++){
          update(r,()=>r.bench===1&&r.sit>=i/7);save('slide-'+i,r);
        }
        R.use(r,'return');update(r,()=>r.y>T.BRINK+1.118);
        for(let i=1;i<=6;i++){update(r,()=>r.y>T.BRINK+1.043+i*.513);save('island-'+i,r);}
      }
      if(parts.includes('pierpan')){
        // 靠近花盆侧的近景，从身后逐渐转到侧面，再抬高镜头。只用实际镜头，不覆写视角。
        const r=init();r.view='chase';
        update(r,()=>r.y<6.73);
        R.use(r,'bench');update(r,()=>r.bench===0&&r.sit===1);
        for(const [i,angle] of [1.68,1.816,1.92,2.02,2.08,2.133,2.23,2.32,2.47].entries()){
          r.chase=turn(r.yaw+angle);r.elevation=.054;R.step(r,1/30);save('turn-seat-'+i,r);
        }
        for(const [i,pitch] of [-.167,-.428,-.753,-1.067,-1.321].entries()){
          r.elevation=pitch;R.step(r,1/30);save('tilt-seat-'+i,r);
        }
        // 同一门口的左后方与右后方。固定脚步，角度跨 π 时不能突然从反方向转一大圈。
        const q=init();q.view='chase';
        update(q,()=>q.y<3.941);R.use(q,'cancel');
        const start=q.yaw;
        for(let j=0;j<9;j++){
          q.chase=turn(start+PI+(j-4)*.089);q.elevation=-.109;
          R.step(q,1/30);save('turn-door-'+j,q);
        }
      }
      if(parts.includes('clock')&&id==='metro'){
        const actual=P.env.get,r=init();
        for(const minutes of [0,180,270,540,1076]){
          P.env.get=()=>{const env=actual();return {...env,time:{...env.time,hour:minutes/60,minutes}};};
          save('time-'+minutes,r,look(st,7.73,4.21*st.side,11.24,7.73,8.629*st.side,11.24,.804));
        }
        P.env.get=actual;
      }
      if(parts.includes('names')){
        // 老机位留作同角度前后对照。实际眼高也看弯檐、空海和物象在取景里的位置。
        for(const seat of C.seats.filter(s=>s.side===st.side&&s.x>0)){
          const r=init();R.use(r,'window',seat.id);update(r,()=>r.sit>=1);
          if(r.phase==='run')throw Error('列车已经开出，无法检查候车处');
          r.lookYaw=0;save('arrival'+seat.id,r);
          r.lookYaw=turn(st.side*PI*.5-seat.yaw);save('sideName'+seat.id,r);
        }
        const r=init();
        save('memory',r,look(st,6.132,4.065,7.972,7.486,8.981,8.655,1.292));
        save('hush',r,look(st,10.552,4.096,7.641,-1.576,7.58,7.982,1.231));
        save('curve',r,look(st,-10.428,4.429,7.643,-3.955,7.416,8.964,1.249));
        save('carving',r,look(st,4.871,4.533,9.927,4.87,7.732,11.204,1.095));
        save('link',r,look(st,3.922,6.195,7.848,4.987,7.732,11.583,1.26));
      }
      if(parts.includes('seats')){
        for(const s of C.seats){
          const r=init();R.use(r,'window',s.id);
          update(r,()=>r.sit>=1);
          update(r,()=>r.phase==='run'&&r.timer>r.leg.run.duration*.34);
          r.blend=1;r.layer=st.key;
          save('seat'+s.id,r);
          r.lookYaw=turn(s.side*PI*.5-s.yaw);save('side'+s.id,r);
        }
      }
      if(parts.includes('window')||parts.includes('outside')||parts.includes('drift')){
        const r=init();
        update(r,()=>r.phase==='run');
        const seat=C.seats[r.seat];
        for(const [j,p] of [.11,.27,.47,.63,.8,.96].entries()){
          update(r,()=>r.timer>=p*r.leg.run.duration);
          if(parts.includes('window')){
            r.view='eyes';r.lookYaw=0;save('pane'+j,r);
            r.lookYaw=turn(PI*.5-seat.yaw);save('right'+j,r);
          }
          if(parts.includes('outside')){
            r.view='chase';r.lookYaw=0;save('coach'+j,r);
            r.view='high';save('pass'+j,r);
          }
          if(parts.includes('drift')){
            r.view='eyes';r.lookYaw=0;
            const p=R.save(r);R.use(r,'swap');update(r,()=>r.seat!==seat.id&&r.sit>=1);
            save('left'+j,r);Object.assign(r,R.restore(p));
          }
        }
      }
      P.TIDE_TRACK.collect=collect;
      return {rows,warm:P.TIDE_TRACK.worker,stats:P.TIDE_TRACK.stats};
    };
    return dev;
  },{phase,animal,season,vw,vh});
  for(const id of (ids==='all'?'home,brook,metro,beach,sea,lake':ids).split(',')){
    const result=await page.evaluate(cfg=>cases(cfg),{id,parts:parts.split(',')});
    for(const {jpeg,...r} of result.rows){
      fs.writeFileSync(path.join(folder,r.key+'.jpg'),Buffer.from(jpeg,'base64'));report.rows.push(r);
      if(r.err||r.empty>.025||r.dark>.95||!Number.isFinite(r.L))report.failed.push(r.key);
      if(r.opacity!=null&&/-(wait-pivot|wait-follow|wait-back|wait-second|turn-seat-5)$/.test(r.key)&&r.opacity<.94)
        report.failed.push(r.key+' 乘客意外消失');
      if(/-turn-door-[1-8]$/.test(r.key)){
        const d=r.eye.yaw-report.rows.at(-2).eye.yaw;
        if(Math.abs(Math.atan2(Math.sin(d),Math.cos(d)))>.14)report.failed.push(r.key+' 门前突转');
      }
    }
    report.stats=result.stats;report.thread=result.warm;write();
    console.log(id,result.rows.length,report.failed.length,result.stats.faces);
  }
  console.log(report.driver,report.rows.length);
  assert.deepEqual(report.failed,[]);
}
runPlaytest(capture,{nativeGPU:process.env.DESKTOPIA_GPU==='1',viewport:{width:vw,height:vh},
  setup:async page=>{
    await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;});
    const staged=process.env.DESKTOPIA_SKY_PREVIEW;
    if(staged){
      report.meshes=[];
      for(const key of fs.readdirSync(staged).filter(v=>/^[a-z]+\.js$/.test(v))){
        await page.route('**/art/flight/'+key,r=>{
          report.meshes.push(key);
          return r.fulfill({path:path.join(staged,key),contentType:'text/javascript'});
        });
      }
    }
  }})
  .catch(e=>{console.error(e);process.exitCode=1;});
