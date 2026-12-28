// node scripts/test-tide-boundary.cjs out [home,brook,metro,beach,sea,lake] [30]
// 隔离存档。把同一主角放到已验收的实际站口，分别取来去两侧的世界相机。
// 与 test-tide-course 用途不同，这里专测镜头切换，不以站口定位替代真实行走验收。
'use strict';
const fs=require('node:fs'),path=require('node:path');
const {runPlaytest}=require('./playtest-browser.cjs');
const [out,keys='home,brook,metro,beach,sea,lake',rate='30']=process.argv.slice(2);
fs.mkdirSync(out,{recursive:true});
const report={keys,hz:+rate,runs:[],failures:[]};
function write(){fs.writeFileSync(path.join(out,'boundary.json'),JSON.stringify(report,null,2))}
async function start(){
  const P=PP,I=P.isle,D=I.fpDebug,A=P.AIRWAYS,G=P.g3,S=P.G.save.settings;
  P.G.save.flags.journalWelcome=1;
  Object.assign(S,{fpFull:true,fpKeysHide:true,fpAdaptive:false,fpDist:0,fpFov:78,fpMouse:false,fpSpeed:1});
  if(!G.init()||!await G.fullWorld())throw Error('no world');
  if(!I.fpState())P.JOURNEY.enter(true);
  await A.warm('home');
  window.trials=async(key,hz)=>{
    const R=P.TIDE_RIDE,C=P.TIDE_CAR,V=P.TIDE_VIEW,T=P.TIDEWAY;
    const st=T.stop(key),k=T.K,b=st.berth,trip=D.tideTrip;
    if((I.dest()||'home')!==st.key)I.travel(st.id);
    D.rebuild();D.nav();
    const fp=I.fpState(),p=fp.p,n=1/hz;
    const wide=S.fpFov*Math.PI/180;
    const {atan2,abs,sin,cos,hypot,PI,max}=Math;
    const turn=x=>atan2(sin(x),cos(x));
    const world=()=>{const a=D.cam();return {...a,eye:A.toWorld(st.island,...a.eye)}};
    const shot=(f,ball)=>{
      const foot=R.frame(f);
      const pose=C.pose(p,{t:f.time,x:foot.x,y:foot.y,z:foot.z,yaw:f.yaw,pitch:f.pitch+(f.lookPitch||0),
        lookYaw:f.lookYaw||0,speed:f.speed,distance:f.distance,seat:f.seat,bench:R.sitting(f),sit:f.sit});
      const lens=V.lens(f,pose,foot,wide,{land:S.fpDist});
      const a=ball?V.crystal(f,foot,lens,1,ball):lens;
      f.global=a;f.viewpoint=lens;f.globalTime=f.time;
      return a;
    };
    const diff=(a,b)=>[hypot(b.eye[0]-a.eye[0],b.eye[1]-a.eye[1],(b.eye[2]-a.eye[2])/k),
      abs(turn(b.yaw-a.yaw))*180/PI,abs(b.pitch-a.pitch)*180/PI,abs(b.fov-a.fov)*180/PI];
    const metrics=()=>({max:[0,0,0,0],at:['','','','']});
    function check(m,a,b,phase){
      const d=diff(a,b);
      if(!d.every(Number.isFinite))throw Error(phase+' 非数值 '+d);
      d.forEach((q,i)=>{if(q>m.max[i]){m.max[i]=q;m.at[i]=phase}});
      return d;
    }
    const runs=[];
    let now=performance.now();
    const clock=()=>{fp.last=now+=1000/hz};
    for(const mode of [0,7,14,22])for(const side of ['eyes','chase','turned']){
      clock();
      Object.assign(S,{fpDist:Math.min(14,mode),worldHigh:mode===22,worldZoom:22});
      Object.assign(fp.q,{u:b.u,v:b.v,z:b.z,lv:1});
      Object.assign(fp,{yaw:b.out,pitch:-.182,camZ:b.z,camD:mode,boom:+(mode===22),
        _hero:null,orbit:null,bankAim:null,_cam:null,auto:null,mapGoal:null,fade:0,swim:false,air:false,under:false});
      const begin=world();
      if(!trip.board(true))throw Error('board '+JSON.stringify([key,trip.facing(),fp.q,fp.rail?.phase]));
      const f=fp.rail,entry=metrics(),exit=metrics(),glass=metrics(),walk=metrics();
      let a=shot(f),prev=check(entry,begin,a,'进站口'),ticks=0,t=0,g=null;
      const yaw={yaw:.77,pitch:.477};
      while((f.y>T.BRINK||f.y>3.185)&&ticks++<hz*60){
        const y=f.y;
        R.step(f,n);clock();
        const next=shot(f),orb=shot(f,yaw);
        if(g)check(glass,g,orb,'进 '+y.toFixed(2));
        g=orb;
        check(y>R.upper(st)-.9?entry:walk,a,next,'进 '+y.toFixed(2));a=next;
      }
      if(ticks>=hz*60)throw Error('进站路径超时');
      if(side!=='eyes')f.view='chase';
      if(side==='turned'){f.chase=2.236;f.elevation=-.278;f.orbitSet=true;}
      R.use(f,'return');f.entry=null;
      g=null;a=null;
      while(fp.rail&&t++<hz*60){
        const y=f.y,orb=shot(f,yaw),next=shot(f);
        if(g)check(glass,g,orb,'出 '+y.toFixed(2));
        g=orb;
        if(a)check(y>R.upper(st)-.9?exit:walk,a,next,'出 '+y.toFixed(2));
        a=next;
        if(y>R.upper(st)-.385){clock();D.tick(n)}
        else {R.step(f,n);clock()}
      }
      if(fp.rail)throw Error('上岸超时 '+key+' '+f.y);
      const first=world(),gap=check(exit,a,first,'回岸');
      let end=first;
      for(let j=0;j<hz*2.7;j++){
        clock();const v=world();check(exit,end,v,'走后 '+j);end=v;
      }
      const close=diff(first,end);
      runs.push({key,mode,side,entry,exit,walk,glass,prev,gap,close,last:a,first,end});
    }
    return runs;
  }
}
async function run(page){
  await page.evaluate(start);
  for(const key of keys.split(',')){
    const rows=await page.evaluate(({key,hz})=>trials(key,hz),{key,hz:+rate});
    report.runs.push(...rows);
    write();
    const peak=k=>rows[0][k].max.map((_,i)=>+Math.max(...rows.map(r=>r[k].max[i])).toFixed(3));
    console.log(key,'entry',peak('entry'),'exit',peak('exit'),'glass',peak('glass'),'walk',peak('walk'));
    for(const row of rows){
      if(row.gap.some(q=>q>.001)||row.prev.some(q=>q>.001))throw Error('交界帧失配 '+JSON.stringify(row));
      const c=+rate/30;
      for(const name of ['entry','exit','glass']){
        const [shift,yaw,pitch]=row[name].max;
        if(shift*c>1.19||yaw*c>3.2||pitch*c>3.2)throw Error('突然跳变 '+name+' '+JSON.stringify(row));
      }
    }
  }
  return {runs:report.runs.length};
}
runPlaytest(run,{viewport:{width:1012,height:691},setup:page=>page.addInitScript(()=>window.requestAnimationFrame=()=>0)})
  .catch(e=>{report.failures.push(e.stack);write();console.error(e);process.exitCode=1;});
