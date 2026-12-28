// node scripts/test-tide-echoes.cjs [test-tide-tour 输出目录] [可选秒数]
// 按真实行程将环境声离线重放。使用游戏声源、车轮位置、绞盘和开门状态，不占用系统音响。
'use strict';
const {runPlaytest}=require('./playtest-browser.cjs');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const dir=process.argv[2],clip=+process.argv[3]||Infinity,hz=48000;
const {fps,states,hour,scene}=JSON.parse(fs.readFileSync(path.join(dir,'trip.json'),'utf8'));
const frames=states.slice(0,Math.round(clip*fps));
assert(frames.length&&frames.every(a=>a.length>=14),'需记录上车、升降和行车位置');
async function generate({frames,fps,hour,hz,start}){
  const P=window.PP,A=P.ambient,raw=new OfflineAudioContext(2,Math.round(frames.length*hz/fps),hz);
  const sleep=ms=>new Promise(r=>setTimeout(r,ms));
  let time=0,f,seed=237581;
  // 每次测试保留相同的水声起点。环境定时器由离线时钟驱动。
  Math.random=()=>(seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296;
  window.AudioContext=function(){return new Proxy(raw,{
    get(a,k){
      if(k==='state')return 'running';
      if(k==='currentTime')return time;
      const v=Reflect.get(a,k,a);
      return typeof v==='function'?v.bind(a):v;
    },
    set(a,k,v){if(k!=='onstatechange')a[k]=v;return true;}
  });};
  const read=i=>{
    const [s,speed,key,phase,seat,door,view,x,layer,tx,ty,y,z,to]=frames[i];
    return {st:P.TIDEWAY.stop(key),train:{s,speed,x:tx,y:ty},phase,seat,door,view,x,y,layer,hoist:{z,to}};
  };
  P.G.isle=true;
  Object.assign(P.G.save.settings,{isle:true,mode:'mini',taskbar:false,journeyOpen:true,ambient:true,autoQuiet:false,quiet:false,ambientVol:.86,ambOff:{}});
  P.sleepTime=()=>false;
  const env=P.env.get(),phase=hour<7?'dawn':hour<17.56?'day':hour<18.73?'dusk':'night';
  P.env.get=()=>({...env,season:'summer',time:{...env.time,phase,hour:hour+time/3600},
    fx:{cloud:0,rain:0,dark:0,wind:.19,snow:0}});
  P.isle.fpState=()=>({rail:f});
  performance.now=()=>start+time*1000;
  const names=new Set(),changes=[];
  f=read(0);P.G.t=0;
  A.tick();
  for(let i=0;i<130&&!A.layers().some(v=>v.name==='水波');i++)await sleep(20);
  if(!A.layers().length)throw Error('环境声未准备好');
  await sleep(48);
  let next=0,empty=0,job;
  const batch=Math.max(2,Math.ceil(fps*.12));
  for(let i=0;i<frames.length;i+=batch){
    const end=Math.min(i+batch,frames.length),nextAt=end/fps;
    const fence=nextAt<raw.length/raw.sampleRate-.003?raw.suspend(nextAt):null;
    for(let j=i;j<end;j++){
      time=P.G.t=j/fps;
      const {train,phase:prior}=f;
      f=read(j);
      if(time>=next){A.tick();next+=.25;}
      A.rail(f,train.s,prior);
      if(f.phase!==prior)changes.push([j,prior,f.phase]);
    }
    const playing=A.layers();
    empty=playing.length?0:empty+1;
    if(empty>2)throw Error('环境声离开车厢 '+JSON.stringify({i,time,isle:P.G.isle,hidden:document.hidden,
      started:P.started,sleep:P.sleepTime(),settings:['quiet','ambient','ambientVol','ambOff'].map(k=>P.G.save?.settings?.[k]),
      phase:f.phase,view:f.view,room:f.door,st:f.st.key,layer:f.layer,context:raw.state}));
    for(const v of playing)names.add(v.name);
    if(!i)job=raw.startRendering();else await raw.resume();
    if(fence)await fence;
  }
  const audio=await job,channels=[audio.getChannelData(0),audio.getChannelData(1)];
  window.shoreSound=(start,size)=>{
    const bytes=new Int16Array(Math.min(size,audio.length-start)*2);
    for(let i=0;i<bytes.length;i++)bytes[i]=Math.round(Math.max(-1,Math.min(1,channels[i%2][start+(i>>1)]))*32767);
    const v=new Uint8Array(bytes.buffer);
    let s='';
    for(let i=0;i<v.length;i+=16384)s+=String.fromCharCode(...v.subarray(i,i+16384));
    return btoa(s);
  };
  return {length:audio.length,channels:audio.numberOfChannels,names:[...names],changes};
}
runPlaytest(async page=>{
  const report=await page.evaluate(generate,{frames,fps,hour,hz,start:scene?.time??10000}),pcm=[];
  for(let i=0;i<report.length;i+=hz*4){
    const data=await page.evaluate(([at,n])=>window.shoreSound(at,n),[i,hz*4]);
    pcm.push(Buffer.from(data,'base64'));
  }
  const data=Buffer.concat(pcm);
  assert.equal(data.length,report.length*4);
  fs.writeFileSync(path.join(dir,'coast.pcm'),data);
  let peak=0,total=0,quiet=0;
  const rms=[];
  for(let start=0;start<data.length;start+=hz*4){
    const end=Math.min(data.length,start+hz*4);
    let power=0;
    for(let i=start;i<end;i+=2){
      const value=data.readInt16LE(i)/32768;
      power+=value*value;peak=Math.max(peak,Math.abs(value));
    }
    total+=power;
    const r=Math.sqrt(power*2/(end-start));
    if(r<.0001)quiet++;
    rms.push(Math.round(1e6*r)/1e6);
  }
  const meta={...report,peak,rms,quiet,average:Math.sqrt(total*2/data.length),frames:frames.length,fps,hz};
  fs.writeFileSync(path.join(dir,'coast.json'),JSON.stringify(meta,null,2));
  assert(peak>0&&peak<.998&&quiet===0,'不能削波或整秒无声');
  if(frames.length>fps*50)
    for(const name of ['水波','轮轨低鸣','轮缘水花','车门合拢','轮对过缝','车门开启'])
      assert(report.names.some(v=>v.startsWith(name)),name);
  return {length:report.length,seconds:report.length/hz,layers:report.names,peak,quiet,average:meta.average};
},{nativeGPU:false,initialSettings:{ambient:false},setup:page=>page.addInitScript(()=>{
  window.requestAnimationFrame=()=>0;
  // 拦住真实桌面窗口的模式同步和自动保存。离线播放每秒可能前进数十个游戏秒。
  window.setInterval=()=>0;
})}).catch(e=>{console.error(e);process.exitCode=1;});
