// node scripts/test-air-shipyard.cjs 输出目录 [home,brook,metro,beach,sea,lake] [1012x678] [day|rain|night]
// 海面附近直接读入合法航行姿态，按真实帆翼艇物理向前、接管、转向和爬升。
// 只隔离摆初始点，不重做相机、主角、浮岛或水面。常规泊位起飞/落地另用 test-skiff-cabin。
'use strict';
const {runPlaytest}=require('./playtest-browser.cjs');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
require('node:os').setPriority(16);
const [dir,stations='home,brook,metro,beach,sea,lake',size='1012x678',weather='day']=process.argv.slice(2);
if(!dir)throw Error('缺少输出目录');
fs.mkdirSync(dir,{recursive:true});
const [width,height]=size.split('x').map(Number);
const report={size,weather,sites:[],frames:[],warn:[]};
const write=()=>fs.writeFileSync(path.join(dir,'report.json'),JSON.stringify(report,(k,v)=>typeof v==='number'?+v.toFixed(6):v,2));
async function enter(scene){
  const {weather}=scene,P=window.PP,I=P.isle,D=I.fpDebug,A=P.AIRWAYS,T=P.TIDEWAY,N=P.SAILING,
    G=P.g3,track=P.TIDE_TRACK,S=P.G.save.settings;
  if(!G.init()||!await G.fullWorld())throw Error('完整世界着色器未就绪');
  const gl=G.canvas().getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info');
  const driver=gl.getParameter(ext?.UNMASKED_RENDERER_WEBGL||gl.RENDERER);
  const {sin,cos,atan2,PI,min,max,abs,hypot}=Math;
  const season='spring',rain=weather==='rain'?.86:0,night=weather==='night',hour=night?21.3:rain?15.6:10.6;
  const env=P.env.get();P.env.get=()=>({...env,season,holiday:null,time:{...env.time,season,hour,
    phase:night?'night':'day',minutes:Math.floor(hour*60),light:night?.1:rain?.61:1,rise:6,set:18.2},
    fx:{cloud:.13+.71*rain,dark:rain*.59,rain,wind:.37+rain*.42,snow:0}});
  P.season=()=>season;
  Object.assign(S,{fpQ:'fine',fpKeysHide:true,fpFull:true,fpMouse:false,fpDist:0,fpHands:true,
    fpAdaptive:false,worldHigh:false,islePix:false,quiet:true,sound:false,weather:rain?'rain':'sun',seasonFix:season});
  P.G.save.flags.journalWelcome=1;
  await Promise.all([A.warm('home'),...T.stops.map(o=>P.HORIZON.prepare(o.id).ready)]);
  if(!I.fpState())P.JOURNEY.enter(true);
  const raw=document.createElement('canvas'),ctx=raw.getContext('2d'),clip=document.createElement('canvas');
  const c=clip.getContext('2d',{willReadFrequently:true});
  raw.width=P.G.W;raw.height=P.G.H;
  const send=(code,down)=>window.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code,key:code.slice(3).toLowerCase(),bubbles:true,cancelable:true}));
  const safe=(x,y,z,r=5.2)=>{
    const q=N.airspace(x,y,z,r);
    return z+.0001>=q.floor&&z<=q.roof+.0001;
  };
  let assembly=null,display=null,st,s,f,fp;
  const build=P.SKIFF3D.build,draw=G.draw;
  P.SKIFF3D.build=function(p,o){
    const a=build(p,{...o,inspect:true}),v=a.skin.positions;
    let keel=Infinity;
    for(let i=2;i<v.length;i+=3)keel=min(keel,v[i]);
    assembly={eyes:a.eyes,keel};
    return a;
  };
  G.draw=function(list,o){
    if(o.tide&&o.arch)display={train:o.tide.train?.s??o.tide.trains?.[0]?.s,models:list.length};
    return draw(list,o);
  };
  const wait=t=>new Promise(r=>setTimeout(r,t));
  function stage(key,pt,yaw,mode='chase',orbit){
    const old=Object.assign(N.start(s,null,'manual'),{phase:'fly',x:pt.x,y:pt.y,z:pt.z,yaw,
      wing:1,power:.49,rise:1,view:mode,t:12,airtime:7,rotor:31.3});
    f=N.restore(N.snapshot(old));
    if(!f||!safe(f.x,f.y,f.z)||hypot(f.x-pt.x,f.y-pt.y,f.z-pt.z)>.01)throw Error('起始位置不合法 '+key);
    fp.voyage=f;f.orbit=orbit;
  }
  function point(x,y,z){
    const p=T.point(st,x,y,0);
    p.z=z;return p;
  }
  function presets(){
    const options=[];
    const face=(p,q)=>atan2(q.y-p.y,q.x-p.x);
    const add=(key,pose,aim,mode='chase',orbit)=>{
      if(!safe(pose.x,pose.y,pose.z))return false;
      options.push({key,pose,yaw:face(pose,aim),mode,orbit});
      return true;
    };
    const level=N.LOW+.22;
    const bank=point(0,-27,level);
    add('keel',bank,st);
    add('cabin',bank,st,'cabin');
    add('skim',bank,st,'chase',{yaw:face(bank,st),pitch:.219});
    add('orbit',bank,st,'chase',{yaw:face(bank,st),pitch:.456});
    add('nadir',bank,st,'chase',{yaw:face(bank,st),pitch:1.52});
    add('brake',bank,st);
    const track=point(-29,-8.4,level+5.2);
    add('car',track,point(-2,-1,st.z));
    const high=point(14.5,-23.7,T.TOP+st.height+14);
    add('spire',high,point(0,11.7,st.z));
    const edge=point(-21,-12.3,T.TOP+st.height*.72+16.8);
    add('tower',edge,point(0,9,st.z),'chase',{yaw:face(edge,point(0,9,st.z)),pitch:-.279});
    const centre={x:s.x,y:s.y,z:level};
    if(add('below',centre,bank)){
      add('hull',centre,bank,'cabin');
      add('under',centre,bank,'high');
      add('rescue',centre,bank);
    }
    let pass;
    for(let r=1;r<st.length-.2&&!pass;r+=.43){
      const b=T.bridge(st,r);
      let ok=true;
      for(let a=-10;a<=10;a+=.5){
        const v=T.point(b,0,a);
        if(!safe(v.x,v.y,level,5.35)){ok=false;break;}
      }
      if(ok)pass=b;
    }
    if(pass){
      const view=T.point(pass,0,10);pass.z=level;
      add('span',pass,view);
      add('lintel',pass,view,'cabin');
    }
    return options;
  }
  const shot=(name,dt=0)=>{
    fp.last=performance.now()-dt*1000;
    assembly=display=null;ctx.clearRect(0,0,raw.width,raw.height);
    I.renderBack(ctx);I.renderFront(ctx);
    const error=gl.getError();
    if(!f.camera||!assembly||!display||error||gl.isContextLost()||fp._err||fp._herr)
      throw Error('视口异常 '+JSON.stringify({name,error,ship:!!assembly,display:!!display,msg:fp._err||fp._herr}));
    const r=I.rect();
    clip.width=r.vw;clip.height=r.vh;c.drawImage(raw,r.vx0,r.vy0,r.vw,r.vh,0,0,r.vw,r.vh);
    const data=c.getImageData(0,0,clip.width,clip.height).data;
    let n=0,empty=0,dark=0,mean=0;
    for(let i=0;i<data.length;i+=92){
      const light=data[i]*.23+data[i+1]*.67+data[i+2]*.1;
      if(data[i+3]<50)empty++;if(light<7)dark++;mean+=light;n++;
    }
    const base=A.get(f.island),eye=A.toWorld(base,...f.camera.eye);
    const head=A.height(base,eye[0],eye[1],.08),root=A.height(base,eye[0],eye[1],.08,true);
    const hit=eye[2]>root&&eye[2]<head;
    const pupil=hypot(...f.camera.eye.map((x,i)=>x-assembly.eyes[i]));
    const gap=assembly.keel+base.h-T.WATER;
    if(gap<.17||!safe(f.x,f.y,f.z)||f.phase!=='fly')throw Error('艇体触水或穿模 '+[name,gap,f.z]);
    const row={name,driver:f.view,phase:f.phase,speed:f.speed,heading:f.yaw,at:N.shipAt(f),t:f.t,
      floor:f.z-N.LOW,keel:gap,eye,camSea:eye[2]-T.WATER,root,head,hit,pupil,models:display.models,
      warning:f.warning,train:display.train,dark:dark/n,empty:empty/n,luma:mean/n};
    return {row,png:clip.toDataURL('image/jpeg',.972).split(',')[1]};
  };
  let options;
  window.airScene=async key=>{
    if(fp)fp.voyage=null;
    delete S.airPassage;
    st=T.stop(key);s=st.island;
    if(I.dest()!==s.id)I.travel(s.id);
    fp=I.fpState();D.rebuild();fp.keys.clear();
    Object.assign(fp.q,{u:s.berth.u,v:s.berth.v,z:s.berth.z,lv:1});
    track.prepare(st,season,false,true);
    const start=performance.now();
    while(!track.ready(st,season,false)){
      if(performance.now()-start>24000)throw Error('未装配车站 '+key);
      await wait(24);
    }
    options=presets();
    return {key,options:options.map(v=>v.key)};
  };
  window.airShot=(index,part)=>{
    const o=options[index],key=st.key+'-'+o.key;
    if(part===0)stage(key,o.pose,o.yaw,o.mode,o.orbit);
    if(o.key==='brake'){
      if(part===0){send('KeyW',true);send('ShiftLeft',true);}
      if(part===3){send('KeyW',false);send('ShiftLeft',false);send('KeyB',true);}
      for(let j=0;j<15;j++)D.tick(1/30);
      if(part===2&&f.speed<.1)throw Error('按键未接管 '+key);
      if(part===5)send('KeyB',false);
    }
    if(o.key==='rescue'){
      if(part===0)N.command(f,s,true);
      for(let j=0;j<19;j++)D.tick(1/30);
    }
    const image=shot(key+(o.key==='brake'||o.key==='rescue'?part:''));
    if(o.key==='brake'&&part===5&&f.speed>.5)throw Error('刹停失败 '+f.speed);
    return image;
  };
  return {driver,sites:A.shells.size};
}
runPlaytest(async page=>{
  report.entry=await page.evaluate(enter,{weather});
  for(const key of stations.split(',')){
    const s=await page.evaluate(key=>airScene(key),key);
    report.sites.push(s);
    for(const [i,k] of s.options.entries()){
      const parts=k==='brake'?6:k==='rescue'?9:1;
      for(let j=0;j<parts;j++){
        const {row,png}=await page.evaluate(([i,j])=>airShot(i,j),[i,j]);
        fs.writeFileSync(path.join(dir,row.name+'.jpg'),Buffer.from(png,'base64'));
        report.frames.push(row);
        if(row.dark>.68||row.empty>.057||row.camSea<.1||row.hit)report.warn.push(row.name);
        write();
      }
    }
    console.log(key,report.frames.length,report.warn.length);
  }
  assert(!report.warn.length,JSON.stringify(report.warn));
  return {sites:report.sites.length,frames:report.frames.length};
},{viewport:{width,height},async setup(page){await page.addInitScript(()=>{window.requestAnimationFrame=()=>0;});}})
  .catch(e=>{console.error(e);write();process.exitCode=1;});
