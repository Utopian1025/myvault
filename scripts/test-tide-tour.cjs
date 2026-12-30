// node scripts/test-tide-tour.cjs out [home] [lake] [1280x720] [30] [--stride=12] [--movie] [--hour=17.8] [--clock=31957.8] [--shell=目标站.js]
// 隔离存档。从真地图站点走至站桥、同一节车窗出发、经停、换边、按选站上岸。
// 物理一步一帧。抽帧用于巡检，影片按完整帧序列写入，不能替代 test-tide-live 的实时性能测试。
'use strict';
const fs=require('node:fs'),path=require('node:path'),{spawn}=require('node:child_process');
const {once}=require('node:events'),assert=require('node:assert/strict');
const {runPlaytest}=require('./playtest-browser.cjs');
const [out,from='home',to='lake',size='1280x720',hz='30']=process.argv.slice(2);
const flag=k=>process.argv.includes('--'+k),opt=(k,a)=>process.argv.find(v=>v.startsWith('--'+k+'='))?.split('=')[1]??a;
const [width,height]=size.split('x').map(Number),fps=+hz,stride=+opt('stride',1),movie=flag('movie'),hour=+opt('hour',17.78);
const clock=opt('clock');
assert(Number.isFinite(fps)&&fps>0,'帧率字段应是正数，例如 30。加 --stride 前仍要填帧率');
assert(Number.isInteger(stride)&&stride>=1,'抽帧间隔应是正整数');
assert(Number.isInteger(width)&&Number.isInteger(height)&&width>0&&height>0,'取景尺寸应为正整数宽x高');
assert(clock==null||Number.isFinite(+clock)&&+clock>=0,'时钟起点应是毫秒');
assert(!movie||stride===1,'影片必须逐帧绘制');
fs.mkdirSync(out,{recursive:true});
const log={from,to,size,fps,stride,movie,hour,shots:[],states:[],warnings:[]};
const save=()=>fs.writeFileSync(path.join(out,'trip.json'),JSON.stringify(log,(k,v)=>typeof v==='number'?+v.toFixed(5):v));

async function setup({width:w,height:h,fps,stride,from,to,hour,hud,clock}){
  const P=PP,G=P.g3,I=P.isle,D=I.fpDebug,T=P.TIDEWAY,A=P.AIRWAYS,R=P.TIDE_RIDE,S=P.G.save.settings;
  if(!T.stop(from)||!T.stop(to)||from===to)throw Error('需要两个不同的车站');
  const trip=D.tideTrip,dt=1/fps,sleep=ms=>new Promise(r=>setTimeout(r,ms));
  const real=performance.now.bind(performance),season='summer';
  P.G.save.flags.journalWelcome=1;
  Object.assign(S,{fpHands:true,sound:false,ambient:false,quiet:true,fpFull:true,fpMouse:false,fpKeysHide:true,
    fpQ:'fine',fpAdaptive:false,fpFov:76,fpDist:0,fpSpeed:1,worldHigh:false,islePix:false,weather:'sun',seasonFix:season});
  const env=P.env.get(),now=hour,phase=now<7?'dawn':now<17.56?'day':now<18.73?'dusk':'night';
  const light=phase==='dusk'||phase==='dawn'?.46:phase==='day'?1:.08;
  let seconds=0;
  P.env.get=()=>({...env,season,holiday:null,time:{...env.time,phase,hour:now+seconds/3600,
    minutes:Math.floor(now*60+seconds/60),rise:6,set:18.15,season,light},fx:{cloud:0,rain:0,dark:0,wind:.19,snow:0}});
  P.season=()=>season;
  if(!G.init()||!await G.fullWorld())throw Error('未完成材质');
  const gl=G.canvas().getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info');
  const dev=gl.getParameter(ext?.UNMASKED_RENDERER_WEBGL||gl.RENDERER);
  await Promise.all([A.warm(from),...T.stops.map(st=>P.HORIZON.prepare(st.id).ready)]);
  P.JOURNEY.enter(true);
  const st=T.stop(from);
  if(I.dest()!==st.id)I.travel(st.id);
  D.rebuild();D.nav();
  const fp=I.fpState();
  const L={vx0:0,vy0:0,vw:w,vh:h},cv=document.createElement('canvas');
  cv.width=w;cv.height=h;
  const g=cv.getContext('2d',{alpha:false,willReadFrequently:true});
  if(!await P.ATLAS.warm(st.id,1).ready)throw Error('地图空缺');
  D.nav();D.mapToggle();D.mapRender(g,w,h);
  const m=D.mapState(),pin=m.stops.find(v=>v.kind==='tide');
  if(!pin)throw Error('起点地图找不到车站');
  D.mapClick(m.r.X(pin.u),m.r.Y(pin.v));
  for(let t=0;t<97*fps&&(fp.auto||fp.mapGoal);t++){
    D.tick(dt);D.doorWalk();
    if(fp.swim||fp.air||D.blocked(fp.q.u,fp.q.v,fp.q.z))throw Error('前往站口时偏离地面');
  }
  if(!trip.facing()||!trip.board(true))throw Error('没有从站口上车');
  const f=fp.rail;
  if(st.key==='home'&&to!=='brook')trip.act('sit:4');
  P.TIDE_TRACK.prepare(st,season,false);
  P.TIDE_TRACK.prepare(f.next,season,false);
  const deadline=real()+11000;
  while(!P.TIDE_TRACK.ready(st,season,false)&&real()<deadline)await sleep(28);
  // 按上次 trip.json 的 scene.time 重放。同一时段因设备编译用时不同，风、浪与飞鸟也要能逐帧对看。
  const time=clock==null?real():+clock,stamp=()=>time+seconds*1000;
  let n=0,switched=false,selected=false,mapAt=-1,prior='',ended=false;
  const events=[];
  const action=key=>{events.push([n,key]);trip.act(key);};
  const exterior=state=>{
    if((f.view!=='eyes')!==state)action('view');
  };
  function direct(){
    if(!selected){
      if(f.phase==='dwell'&&f.sit===1&&mapAt<0){
        action('map');mapAt=n;
      }
      if(mapAt>=0){
        const elapsed=(n-mapAt)*dt;
        if(elapsed>.57&&f.option.key!==to&&n%Math.max(2,Math.round(fps*.167))===0)
          trip.press(f.option.index<T.stop(to).index?'ArrowDown':'ArrowUp');
        if(elapsed>2.641&&f.option.key===to){
          trip.press('Enter');selected=true;events.push([n,'to:'+to]);
          if(f.goal!==to)throw Error('票面没有选中目的地');
        }
      }
      return;
    }
    if(!switched&&f.st.key==='brook'&&f.st!==st&&f.st.key!==to&&f.phase==='dwell'&&f.sit===1){
      if(f.seat===4)action('swap');
      switched=true;
    }
    if(!f.moving){
      if(f.view!=='eyes')exterior(false);
      return;
    }
    const p=f.timer/f.leg.run.duration;
    // 用游戏本身的内外景切换。经过维洛拉港时留在靠港一侧，最后一段出窗看回弯。
    const span={home:[.151,.475],brook:[.153,.326],metro:[.254,.547],beach:[.584,.819],sea:[.184,.425],lake:[.287,.637]}[f.st.key];
    exterior(p>span[0]&&p<span[1]);
  }
  const thumb=document.createElement('canvas');thumb.width=80;thumb.height=45;
  const small=thumb.getContext('2d',{willReadFrequently:true});
  window.nextTour=async()=>{
    const states=[];
    let draw,shot,image;
    for(let i=0;i<stride&&!ended;i++){
      seconds=n*dt;
      // 只在物理和画面执行期间使用游戏时钟。后台构建、上传、浏览器定时器仍按真实时间运行。
      const at=real();
      try{
        performance.now=stamp;
        direct();
        fp.last=stamp();D.tick(dt);
        if(!fp.rail){
          if(I.dest()!==T.stop(to).id||fp.air||fp.swim||fp.fade>.02||D.blocked(fp.q.u,fp.q.v,fp.q.z))
            throw Error('下车后未顺利上岸');
          ended=true;break;
        }
        const group=R.station(f),state=[f.st.key,f.phase,f.view,f.seat,group].join('-');
        const phase=f.phase==='run'?f.timer/f.leg.run.duration:0;
        states.push([f.train.s,f.train.speed,f.st.key,f.phase,f.seat,f.door,f.view,f.x,f.layer,f.train.x,f.train.y,f.y,f.hoist.z,!!f.hoist.to]);
        if(n%stride===0||state!==prior){
          const opts={hide:!hud&&!f.selecting,scale:1};
          trip.paint(g,L,Math.min(.12,dt*stride),opts);
          const err=gl.getError();
          if(err||!f.global||!f.renderWidth||G.lost())throw Error('画面失效 '+[err,n]);
          draw=real()-at;
          small.drawImage(cv,0,0,80,45);
          const pixels=small.getImageData(0,0,80,45).data;
          let luma=0,bright=0;
          for(let j=0;j<pixels.length;j+=4){
            const l=pixels[j]*.241+pixels[j+1]*.635+pixels[j+2]*.124;
            luma+=l;bright+=Number(l>18);
          }
          luma/=3600;
          if(luma<7||bright<98)throw Error('暗帧 '+[n,luma,bright]);
          image=cv.toDataURL('image/jpeg',.955).split(',')[1];
          shot={n,at:seconds,name:state,phase,scene:f.layer,weight:f.coverage,eye:f.global.eye,yaw:f.global.yaw,
            pitch:f.global.pitch,fov:f.global.fov,third:f.global.third,luma,draw,select:!!f.selecting,mark:prior!==state};
          prior=state;
        }
        n++;
      }finally{performance.now=real;}
      if(n>fps*372)throw Error('未按时抵达 '+JSON.stringify([f.st.key,f.phase,f.goal,f.timer,f.seat,f.selecting,f.returned]));
    }
    return {n,states,ended,image,shot,events:events.splice(0),end:ended?{island:I.dest(),q:fp.q}:null};
  };
  return {dev,time,pin:{u:pin.u,v:pin.v},w,h,from:st.key,station:T.stop(to).key};
}
async function tour(page){
  const mark=Date.now();
  page.on('console',m=>{if(['warning','error'].includes(m.type()))log.warnings.push(m.text().slice(0,216))});
  if(opt('shell'))log.shell=await require('./tide-shell-preview.cjs')(page,to,opt('shell'));
  log.scene=await page.evaluate(setup,{width,height,fps,stride,from,to,hour,clock,hud:flag('hud')});
  console.log(log.scene.dev,'start',Date.now()-mark);
  const enc=movie&&spawn(process.env.FFMPEG||'ffmpeg',['-loglevel','error','-y','-f','image2pipe','-vcodec','mjpeg',
    '-framerate',String(fps),'-i','-','-an','-c:v','libx264','-pix_fmt','yuv420p','-preset','fast',
    '-crf','16','-threads','5','-movflags','+faststart',path.join(out,'journey.mp4')],{stdio:['pipe','ignore','inherit'],windowsHide:true});
  const completed=enc&&once(enc,'close');
  let n=0,seen='';
  log.events=[];
  try{
    while(true){
      const {n:count,states,ended,image,shot,events,end}=await page.evaluate(()=>window.nextTour());
      log.states.push(...states);log.events.push(...events);
      if(shot){
        const data=Buffer.from(image,'base64');
        if(enc&&!enc.stdin.write(data))await once(enc.stdin,'drain');
        log.shots.push(shot);
        if(!movie||shot.mark||shot.n%(fps*2)===0||shot.select&&shot.n%fps===0)
          fs.writeFileSync(path.join(out,String(shot.n).padStart(5,'0')+'-'+shot.name+'.jpg'),data);
        if(seen!==shot.name||n%(fps*10)===0){
          seen=shot.name;console.log(shot.n,seen,shot.scene,shot.weight.toFixed(2),Math.round(shot.luma),Math.round((Date.now()-mark)/1000));
          save();
        }
      }
      n=count;
      if(ended){log.end=end;break;}
    }
  }finally{
    if(enc){enc.stdin.end();const [code]=await completed;assert.equal(code,0,'影片写入失败');}
    save();
  }
  if(movie)assert.equal(log.shots.length,log.states.length);
  assert(log.end&&log.events.some(v=>v[1]==='to:'+to),'没有完成选站和上岸');
  return {pictures:log.shots.length,ticks:log.states.length,s:log.states.length/fps,to};
}
runPlaytest(tour,{viewport:{width,height},setup:page=>page.addInitScript(()=>{window.requestAnimationFrame=()=>0;})})
  .catch(e=>{console.error(e);log.error=e.stack;save();process.exitCode=1;});
