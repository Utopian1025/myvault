// node scripts/test-air-view.cjs 输出目录 [--short] [--record] [--ids=home,sea] [--sweep] [--moving]
// 在离线窗口中调试同一套真实机位、艇局部坐标、地形壳和站桥。镜头路径之外，另从
// 船心向眼位密采样一次，记录急转、收臂及水下错误。GPU 舵手双眼与实景见 test-air-shipyard。
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict');
require('node:os').setPriority(16);
const {A,N,T}=require('./inspect-airways.cjs')();
const {P,pet}=require('./inspect-traveler.cjs')();
Object.assign(P,{AIRWAYS:A,SAILING:N,TIDEWAY:T});
P.G||={};P.G.save={settings:{reduceMotion:false}};
const ext=vm.createContext({window:{PP:P},console,Math,performance});
function instrument(src,key,extra){
  const s=fs.readFileSync(path.join(__dirname,'../renderer/js/'+src+'.js'),'utf8');
  assert.equal(s.split(key).length,2,'请检查测试插桩位置 '+src);
  vm.runInContext(s.replace(key,extra+key),ext,{filename:src+'.js'});
}
instrument('skiff3d','P.SKIFF3D={','P.flightFrame=flight;');
instrument('aeronaut','return {active,open,underway','P.lens={camera,cameraStep};');
P.AERONAUT.create({});
const {camera,cameraStep}=P.lens;
const pilot=P.SKIFF3D.build(pet('cat'),{rise:1,wing:1,cockpit:true});
const eye0=pilot.eyes.map((v,i)=>i===2?v:v*A.K),center=pilot.focus.map((v,i)=>i===2?v:v*A.K);
const {min,max,abs,sin,cos,PI,hypot,atan2}=Math;
const out=process.argv[2],flag=s=>process.argv.includes('--'+s),short=flag('short');
const ids=(process.argv.find(s=>s.startsWith('--ids='))||'').split('=')[1]?.split(',');
if(!out)throw Error('缺目录');fs.mkdirSync(out,{recursive:true});
const which=s=>!ids||ids.includes(s.key);
const views=flag('tall')?[{vw:710,vh:897}]:[{vw:1012,vh:642}];
const step=short?1/30:1/60;
const stats={frames:0,eyes:0,rays:0,checks:0,clips:0,near:0,water:Infinity,minArm:Infinity,
  peak:0,yaw:0,radial:0,snap:0,p95:0,cost:0,reasons:{},worst:{},sequences:[]};
const time=[],steps=[];
function save(){
  const short=(k,v)=>typeof v==='number'?+v.toFixed(6):v;
  fs.writeFileSync(path.join(out,'camera.json'),JSON.stringify(stats,short,2));
}
const angle=v=>atan2(sin(v),cos(v));
const dist=(a,b)=>hypot(a[0]-b[0],a[1]-b[1],(a[2]-b[2])/A.K);
function air(s,x,y,z,yaw=0){
  const f=N.start(s,null,'manual');
  Object.assign(f,{phase:'fly',x,y,z,yaw,rise:1,wing:1,power:.55});
  const q=N.airspace(x,y,z);
  if(q.floor>z+.001||q.roof<z-.001)return null;
  return f;
}
function examine(label,f,L){
  let prev=null,prior=0;
  const rec={label,n:0,fail:0,gap:Infinity,d:0,dr:0,yaw:0,pitch:0,snap:0,issues:{}};
  stats.sequences.push(rec);
  function shoot(){
    const s=A.nearest(f.x,f.y).station,[u,v,z]=A.toLocal(s,f.x,f.y,f.z);
    const g=P.flightFrame({u,v,z,yaw:f.yaw,pitch:f.pitch,roll:f.roll});
    const m={eyes:g.world(eye0),focus:g.world(center)};
    const a=performance.now();
    const c=camera(f,s,m,L,cameraStep(f));
    time.push(performance.now()-a);
    const eye=A.toWorld(s,...c.eye),target=A.toWorld(s,...m.focus),w=f.cam,arm=dist(eye,target);
    const key=label+' #'+rec.n;
    const item={key,t:f.t,phase:f.phase,pose:[f.x,f.y,f.z],yaw:f.yaw,mode:f.view,orbit:f.orbit,eye,target,arm,
      tilt:w.tilt,roof:w.roof,base:w.base,safe:w.safe,look:[c.yaw,c.pitch],cabin:w.cabin};
    function fail(why,detail){
      stats.clips++;rec.fail++;
      stats.reasons[why]=(stats.reasons[why]||0)+1;
      if(!rec.issues[why])rec.issues[why]={...item,detail};
    }
    function peak(type,value){
      if(value>rec[type])rec[type]=value;
      const k=({d:'peak',dr:'radial'})[type]||type;
      if(value>(stats[k]||0)){stats[k]=value;stats.worst[k]={prev,item};}
    }
    rec.n++;stats.frames++;
    const gap=eye[2]-T.WATER;
    stats.water=min(stats.water,gap);rec.gap=min(rec.gap,gap);
    if(![...eye,c.yaw,c.pitch,c.third].every(Number.isFinite))fail('非数值');
    if(gap<.081)fail('相机入海',gap);
    if(w.cabin===1){
      stats.eyes++;
      if(dist(m.eyes,c.eye)>.00001)fail('驾驶眼位偏移',dist(m.eyes,c.eye));
    }
    if(w.cabin<1&&f.phase==='fly'){
      stats.rays++;
      const n=max(1,Math.ceil(arm/(short?.61:.264)));
      for(let i=max(1,Math.floor(1.5*n/arm));i<=n;i++){
        const p=target.map((v,j)=>v+(eye[j]-v)*i/n);
        const k=A.nearest(p[0],p[1]).station;
        const top=A.height(k,p[0],p[1]),bottom=A.height(k,p[0],p[1],0,true);
        if(p[2]>bottom+.01&&p[2]<top-.01){fail('岛体挡住机位',{p,i,n,top,bottom});break;}
        const q=N.viewBand(p[0],p[1],target[2],.025);
        stats.checks++;
        if(p[2]<q.floor-1.07||p[2]>q.roof+1.32){fail('桥站与船不通视',{p,i,n,q});break;}
      }
    }
    if(!w.cabin&&f.phase==='fly'){
      stats.minArm=min(stats.minArm,arm);
      if(arm<4.32){stats.near++;fail('压到机身',arm);}
    }
    if(prev&&prev.cabin===w.cabin&&w.cabin===0){
      const offset=v=>v.eye.map((x,i)=>x-v.target[i]);
      const d=dist(offset(item),offset(prev));
      const dc=abs(item.arm-prev.arm);
      peak('d',d);peak('dr',dc);peak('snap',abs(d-prior));
      peak('yaw',abs(angle(c.yaw-prev.look[0])));peak('pitch',abs(c.pitch-prev.look[1]));
      if(rec.n>2)steps.push(abs(d-prior));prior=d;
    }
    prev=item;
  }
  return shoot;
}
function sweep(label,s,p,L){
  const f=air(s,p.x,p.y,p.z,p.yaw||0);if(!f)return;
  const shot=examine(label,f,L);
  const frames=short?118:374;
  for(let i=0;i<frames;i++){
    const t=2*PI*i/(frames-1);
    f.orbit={yaw:f.yaw+t,pitch:1.529*cos(t*2)};
    f.t+=step;
    shot();
  }
  f.orbit=null;
  for(const view of ['high','cabin','chase']){
    f.view=view;
    for(let j=0;j<.87/step;j++){f.t+=step;shot();}
  }
}
function moving(label,s,p,L,mode){
  const f=air(s,p.x,p.y,p.z,p.yaw||0);if(!f)return;
  const shot=examine(label,f,L);
  f.view=mode;
  N.command(f,s);
  for(let i=0;i<(short?14:21)/step&&f.phase==='fly';i++){
    shot();
    N.step(f,step,{},{wind:.64,ready:true});
  }
}
function cases(s,p,label,L){
  if(!flag('moving'))sweep(label,s,p,L);
  if(!flag('sweep'))for(const v of short?['high']:['high','chase'])moving(label+'-'+v,s,p,L,v);
}
function dock(s,L,mode){
  const f=N.start(s,null,'manual');
  f.view=mode;
  const shot=examine(s.key+'-harbor-'+mode,f,L);
  let elapsed=0,stages='';
  while(elapsed<36&&f.phase!=='arrived'){
    shot();
    stages+=stages.endsWith(f.phase)?'':'/'+f.phase;
    if(f.phase==='fly'&&f.tm>1.07&&!f.auto)N.command(f,s);
    N.step(f,step,{},{wind:.16,ready:true});
    elapsed+=step;
  }
  if(f.phase!=='arrived'||stages!=='/board/rise/fly/land/leave')throw Error('泊位阶段异常 '+stages);
}
for(const L of views){
  if(flag('docks')){
    for(const s of A.all.filter(which))for(const mode of ['chase','high'])dock(s,L,mode);
    continue;
  }
  for(const s of A.all.filter(which)){
    const z=N.LOW+.14,t=N.airspace(s.x,s.y,z);
    if(t.floor>z)continue;
    cases(s,{x:s.x,y:s.y,z},s.key+'-low',L);
    if(!short&&t.roof<N.HIGH)cases(s,{x:s.x,y:s.y,z:t.roof-.16,yaw:1.41},s.key+'-root',L);
  }
  for(const st of T.stops.filter(which)){
    for(const [name,x,y,z] of [['train',0,-9.18,.23],['pillar',17.66,11.7,12],['top',0,0,24.9]]){
      const p=T.point(st,x,y);p.z=N.LOW+z;p.yaw+=PI/2;
      cases(st.island,p,st.key+'-'+name,L);
    }
    if(!st.flat)for(let d=1;d<st.length;d+=.517){
      const b=T.bridge(st,d),z=N.LOW+.168;
      const q=N.airspace(b.x,b.y,z);
      if(q.floor<=z&&q.roof>z&&q.kind==='栈桥'){
        b.z=z;b.yaw+=PI/2;cases(st.island,b,st.key+'-span',L);break;
      }
    }
  }
}
time.sort((a,b)=>a-b);steps.sort((a,b)=>a-b);
stats.p95=time[Math.floor(.95*time.length)];stats.cost=time.reduce((a,b)=>a+b,0)/time.length;
stats.delta95=steps[Math.floor(.95*steps.length)];stats.delta99=steps[Math.floor(.99*steps.length)];
save();
console.log(JSON.stringify({...stats,sequences:stats.sequences.length,worst:undefined},(k,v)=>typeof v==='number'?+v.toFixed(6):v));
assert(stats.frames>0,'没有可测案例');
if(!flag('record'))assert.equal(stats.clips,0,'存在穿透、越水或眼位偏离，见 camera.json');
