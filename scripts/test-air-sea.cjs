// node scripts/test-air-sea.cjs 输出目录 [--shells] [--full] [--record]
// 真实海拔、飞行动力和铁路站点。按飞行方向、站台、桥下和读档逐帧检查，不读写玩家数据。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
require('node:os').setPriority(16);
const {A,N,T,rails}=require('./inspect-airways.cjs')();
const folder=process.argv[2],flag=k=>process.argv.includes('--'+k);
fs.mkdirSync(folder,{recursive:true});
const {abs,min,max,hypot,PI,atan2,sin,cos}=Math;
const report={water:T.WATER,floor:N.LOW,ways:[],loads:[],docks:[],hits:[],failures:0,frames:0,vmax:0,climb:0,
  solids:0,observed:0,keel:Infinity,head:-Infinity,span:0};
const save=()=>fs.writeFileSync(path.join(folder,'air-sea.json'),JSON.stringify(report,(k,v)=>typeof v==='number'?+v.toFixed(6):v,2));
const fail=(why,obj)=>{
  report.failures++;
  if(report.hits.length<35)report.hits.push({why,...obj});
};
const valid=(a,z)=>z>=a.floor-.0001&&z<=a.roof+.0001;
const tube=(x,y,z,r)=>valid(N.airspace(x,y,z,r),z);
const portal=(s,x,y,z,yaw,speed=0)=>Object.assign(N.start(s,null,'manual'),{
  phase:'fly',wing:1,rise:1,power:.51,x,y,z,yaw,speed,view:'chase'
});
function step(f,dt,k,tag,ready=true){
  const before=[f.x,f.y,f.z,f.phase];
  N.step(f,dt,k,{wind:.97,ready});
  const v=hypot(f.x-before[0],f.y-before[1])/dt,dz=abs(f.z-before[2])/dt;
  report.frames++;
  report.vmax=max(v,report.vmax);report.climb=max(dz,report.climb);
  if(!(v<34.1&&dz<41.1))fail('瞬移或超速',{tag,before,v,dz,now:[f.x,f.y,f.z]});
  if(f.z<T.WATER+1.72)fail('低于最低安全艇位',{tag,z:f.z});
  if(f.phase==='fly'&&!tube(f.x,f.y,f.z))fail('侵入限界',{tag,x:f.x,y:f.y,z:f.z});
  if(!Number.isFinite(f.pitch+f.roll+f.speed+f.yaw+f.vz+f.z+f.x+f.y))throw Error('非有限坐标 '+tag);
  if(report.frames%31===0){
    const u=N.restore(JSON.parse(JSON.stringify(N.snapshot(f))));
    if(!u||hypot(f.x-u.x,f.y-u.y,f.z-u.z)>.001)fail('正常存读位置变化',{tag,phase:f.phase});
  }
}
const airTag=s=>s.key+' 海拔 '+s.h;
function masks(){
  const {P,load}=require('./shared-pose-fixture.cjs')();
  for(const n of ['airways','tideway','tideStop','tideMarks','tideBridge','tideCar','skiff3d'])load(n);
  // 单独测试铁路物件，避免岛屿岩壁代替桥、屋檐等部件挡住射线。
  const old=A.height;
  A.height=(s,x,y,pad,under)=>under?Infinity:-Infinity;
  function verify(name,base,m,step=1){
    let n=0,first;
    const a=m.p,c=cos(base.yaw),b=sin(base.yaw);
    for(let i=0;i<a.length;i+=3*step){
      const x=base.x+a[i]*c-a[i+1]*b,y=base.y+a[i]*b+a[i+1]*c,z=base.z+a[i+2];
      if(z<T.WATER)continue;
      if(tube(x,y,z,.001)){
        n++;
        first||=[a[i],a[i+1],a[i+2]];
      }
      report.solids++;
    }
    if(n)fail('铁路实物超出飞行限界',{name,n,first});
  }
  for(const st of T.stops){
    for(const lod of [0,1]){
      const o={side:st.side,height:st.height,flat:st.flat,lod,season:lod?'spring':'winter',snow:!lod};
      verify(st.key+'-station'+lod,st,P.TIDESTOP.mesh(st.key,o));
      verify(st.key+'-cage'+lod,st,P.TIDESTOP.cage(st.key,{...o,z:st.height,topOpen:1,bottomOpen:0}));
      verify(st.key+'-bridge'+lod,st,P.TIDE_BRIDGE.make(st,o));
      const c=T.car(st.s);
      verify(st.key+'-car'+lod,c,P.TIDE_CAR.body({lod}));
      verify(st.key+'-door'+lod,c,P.TIDE_CAR.motion({lod,doorSide:st.side,open:1,distance:st.s}));
    }
  }
  for(const m of rails.marks)verify('mark-'+m.kind,m.frame,P.TIDEMARKS.mesh(m.kind,m.side,0));
  A.height=old;
  for(const wing of [0,.5,1])for(const pitch of [-.23,0,.23])for(const roll of [-.407,0,.407])for(let k=0;k<7;k++){
    const g=P.SKIFF3D.build(null,{inspect:true,wing,pitch,roll,speed:32,steer:k%2?-1:1,t:k*.317});
    const a=g.skin.positions;
    for(let j=0;j<a.length;j+=3){
      report.keel=min(report.keel,a[j+2]);report.head=max(report.head,a[j+2]);
      report.span=max(report.span,hypot(a[j],a[j+1]));report.observed++;
    }
  }
  if(report.keel+N.LOW<T.WATER+.38||report.span>5.2||report.head>10.8)
    fail('艇翼包络不足',{keel:report.keel,low:N.LOW,span:report.span,head:report.head});
}
function legacy(){
  const spots=A.all.map(s=>[s,s.x,s.y]);
  for(const st of T.stops){
    const q=T.point(st,0,T.LIFT);spots.push([st.island,st.x,st.y],[st.island,q.x,q.y]);
  }
  spots.push([A.get(),172,-316]);
  for(const [s,x,y] of spots)for(const z of [-167.5,-87,-57]){
    const original=portal(s,x,y,z,.81,19);
    original.vz=-25;
    const f=N.restore(JSON.parse(JSON.stringify(N.snapshot(original))));
    if(!f||!tube(f.x,f.y,f.z)||f.z<T.WATER+1.72){
      fail('不安全的旧低空读档',{id:s.key,x,y,z,next:f?.z});
      continue;
    }
    report.loads.push([s.key,z,f.z]);
    for(let i=0;i<9;i++)step(f,1/60,{brake:true},'旧存档 '+s.key);
  }
  for(const s of A.all){
    for(const phase of ['board','rise','land','leave']){
      const f=N.start(s,s);
      f.phase=phase;f.z=phase==='leave'?-137:s.port[2]-26;
      const n=N.restore(N.snapshot(f));
      if(!n||n.z<s.port[2]-.005||n.z>N.onTop(s)+.005||abs(n.z-s.port[2])>.005&&(phase==='board'||phase==='leave'))
        fail('旧升降泊位未对齐',{key:s.key,phase,z:n?.z,port:s.port[2]});
    }
  }
}
function overWater(){
  const a=A.get(),f=portal(a,140,-315,31,.19);
  const steps=[.0166667,.033333,.105,.061];
  for(let i=0;i<176;i++){
    const input=i<101?{climb:-1,boost:1}:i<148?{climb:-1,boost:1,throttle:1,steer:1}:{brake:true};
    step(f,steps[i%4],input,'贴水反舵');
  }
  if(abs(f.z-N.LOW)>.02||f.speed>1.4)fail('贴水刹停失败',{z:f.z,speed:f.speed});
  const z=max(N.LOW+.14,T.WATER+2.49);
  for(const st of A.all){
    const w=N.airspace(st.x,st.y,z);
    if(!valid(w,z))continue;
    // 溪湾站棚就在东西方向上，不能把初始艇位塞进棚里。找一条两端都能进出的完整直径，
    // 保留岛心同一高度，任一方向通不过都计失败。真实站棚另有主动迎撞检查。
    const line=[0,-1,1,-2,2,3].map(k=>k*PI/6).find(q=>{
      for(let t=-78;t<=78;t++)if(!tube(st.x+cos(q)*t,st.y+sin(q)*t,z,6.2))return false;
      return true;
    });
    if(line==null){fail('没有穿越岛心的低空直径',{key:st.key});continue;}
    const c=cos(line),s=sin(line);
    for(const d of [-1,1]){
      const x=st.x-d*c*44,y=st.y-d*s*44;
      const a=portal(st,x,y,z,d>0?line:line+PI);
      const p=()=>d*((a.x-st.x)*c+(a.y-st.y)*s);
      for(let i=0;i<180&&p()<40;i++)step(a,.05,{throttle:1},'贴海过岛 '+st.key);
      if(p()<40||abs(a.z-z)>.1)
        fail('可通行岛底没有通过',{id:airTag(st),d,x:a.x-st.x,y:a.y-st.y,z:a.z,w:a.warning});
      report.ways.push([st.key,d,a.z,line]);
    }
  }
  if(report.ways.length<36)fail('可通行岛底过少',{count:report.ways.length});
}
function approaches(){
  for(const st of T.stops){
    for(const [dx,dy,goal,h] of [[1,0,0,9],[0,-1,0,12],[1,0,T.LIFT,st.height+5],[-1,0,T.LIFT,st.height+5],[1,0,T.LIFT,14]]){
      const a=T.point(st,dx*37,dy*37+goal,h);
      const mark=T.point(st,0,goal);
      if(!tube(a.x,a.y,a.z))continue;
      const f=portal(st.island,a.x,a.y,a.z,atan2(mark.y-a.y,mark.x-a.x),26);
      let closest=1e6;
      for(let i=0;i<126;i++){
        step(f,.038,{throttle:1,boost:1},st.key+' 对准站塔');
        closest=min(closest,hypot(f.x-mark.x,f.y-mark.y));
        if(f.z<st.z+(goal?(st.flat?24:st.height+21):14.64)&&hypot(f.x-mark.x,f.y-mark.y)<3.1){
          fail('穿入列车或塔',{key:st.key,goal,h,z:f.z});break;
        }
      }
      report.docks.push([st.key,goal,h,closest,f.z]);
    }
  }
  if(report.docks.length<22)fail('车站极限测线不足',{n:report.docks.length});
}
if(flag('shells')||flag('full'))masks();
if(!flag('shells')){
  overWater();approaches();legacy();
}
save();
console.log(JSON.stringify({...report,ways:report.ways.length,docks:report.docks.length,loads:report.loads.length,hits:report.hits.slice(0,5)}));
if(!flag('record'))assert.equal(report.failures,0,'海陆净空失败，见 air-sea.json');
