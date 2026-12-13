// node scripts/test-channels.cjs [winter|--quick]
'use strict';
const assert=require('node:assert/strict');
const {P,load,context}=require('./isolated-castle.cjs')(),F=P.FORT,C=P.CITY;
const season=process.argv[2]||'summer';
context.atob=atob;load('art/cityChannels');load('js/channelNav');
const A=P.CHANNELS;
let V;
if(season!=='--quick'){
  require('./load-landscapes.cjs')(context);
  for(const n of ['coffee3d','fishdex','aqua3d','angling'])load('js/'+n);
  load('art/walkableRooms');load('js/homeGrid');
  load('js/island',src=>src.replace('  PP.isle = {','  PP.channelsTest=m=>{const b=voxStart(m,null);fillVox(b,null);vox=b.V;meshes.main={cpu:m};return aquaCollision()};PP.isle = {'));
  V=P.channelsTest(F.build({season,snow:season==='winter',furn:[],finishes:{},deco:[]}));
}
const start={u:26.9,v:6,z:F.LAKE.z-2.75},exit={key:'exit',u:C.ROTUNDA.u,v:C.ROTUNDA.v};
const sites=[C.ARCHIVE];
for(const key of ['cath','hall','keep','mkt','clock','obs','bridge','gate']){
  const [u,v]=C.lm(key);sites.push({key,u,v});
}
C.TEMPLES.forEach(([u,v],i)=>sites.push({key:'temple'+i,u,v}));
for(const r of F.RELICS)sites.push({...r,key:r.id,relic:r});
for(const [id,h] of [['hall',6.4],['clock',8],['clock',13],['keep',6],['keep',10],['obs',10],['obs',18]]){
  const [u,v]=C.lm(id);sites.push({key:id+h,u,v,z:C.FLOOR+h});
}
// 铜印外的矮拱边。真实身体的头顶还差约 5 毫米才会撞上，带余量的引导圈已经贴顶。
if(V){
  const p={u:35.09686506220186,v:27.183712194200147,z:-19.804966162061525};
  const next=A.plan(p,sites.find(x=>x.key==='seal'),V,true);
  assert.ok(next&&A.freeRay(V,Object.values(p),next.points[1]),'低拱贴顶时不能丢掉水道');
}
const report=[],lost=[],issues=[],timings=[];
const retimes=[];
let pursuits=0,hops=0;
function chase(p,site,cap){
  let xy=[p.u,p.v,p.z],stale=[];
  pursuits++;
  for(let i=0;i<450;i++){
    const t=performance.now();
    const nav=A.plan({u:xy[0],v:xy[1],z:xy[2]},site,V);
    retimes.push(performance.now()-t);
    if(!nav){issues.push(['lost',site.key,xy]);return;}
    if(nav.at)return;
    const next=nav.points[1],factor=Math.min(1,cap/A.dist(xy,next));
    if(!A.freeRay(V,xy,next)){issues.push(['reroute obstruction',site.key,xy,next]);return;}
    const q=xy.map((x,j)=>x+(next[j]-x)*factor);
    stale.push(xy);hops++;
    if(stale.length>8)stale.shift();
    if(stale.some(a=>A.dist(a,q)<1e-5)){issues.push(['loop',site.key,cap,i,xy,next]);return;}
    xy=q;
  }
  issues.push(['limit',site.key,xy]);
}
function route(p,site){
  const t=performance.now(),r=A.plan(p,site,V);
  timings.push(performance.now()-t);
  if(!r){lost.push([p,site.key]);return;}
  if(!A.plan({u:r.endAt[0],v:r.endAt[1],z:r.endAt[2]},site,V)?.at)issues.push(['not arrived',site.key]);
  const path=r.points;
  for(let i=1;i<path.length;i++){
    if(!A.freeRay(V,path[i-1],path[i]))issues.push(['blocked',site.key,path[i-1],path[i]]);
  }
  if(V){
    for(let i=1;i<path.length;i++){
      const a=path[i-1],b=path[i];
      for(const k of [.18,.5,.83]){
        const point=a.map((x,j)=>x+(b[j]-x)*k);
        const nxt=A.plan({u:point[0],v:point[1],z:point[2]},site,V);
        if(!nxt||!A.freeRay(V,point,nxt.points[1]))issues.push(['reroute',site.key,i,k]);
      }
    }
  }
  if(!process.argv.includes('--static'))for(const v of [.27,.41])chase(p,site,v);
  report.push([site.key,+r.length.toFixed(1),path.length,r.endAt]);
  return r.endAt;
}
for(const site of [...sites,exit]){
  const at=route(start,site);
  if(at&&site!==exit)route({u:at[0],v:at[1],z:at[2]},exit);
}
// 在真实的夏/冬体素里走按住跟游的路线，最慢帧率与高倍速也不能跨过墙角。
// 路线只看游戏给出的航标和操作后的玩家坐标。另有浏览器的直接键盘回归。
const pilotLog=[];
function pilotTrip(p,site,hz,speed){
  const f={q:{...p},keys:new Set(),under:true,swim:true,atPond:false,yaw:Math.PI,pitch:.3,beacon:site};
  let time=0,prev=null,turns=0,meters=0;
  const dt=1/hz,view=V||{version:1,solid(){return false;}};
  const route=A.current(f,view,0),maxLength=route?.length||1;
  for(let j=0;j<hz*66;j++){
    const lastYaw=f.yaw,dr=A.strokes(f,view,dt,speed,time);
    const next=f._channel?.route?.points[1]?.join('|');
    if(prev!==next){prev=next;turns++;}
    if(dr?.stop){
      const r=A.current(f,view,time);
      if(site.key==='exit'&&!f.atPond||site.key!=='exit'&&!r?.at)issues.push(['提前停下',site.key,f.q]);
      pilotLog.push([site.key,hz,turns,Math.round(time),+meters.toFixed(2),+maxLength.toFixed(2)]);
      return f.q;
    }
    if(!dr){issues.push(['断水路',site.key,p,f.q]);return;}
    if(Math.abs(Math.atan2(Math.sin(f.yaw-lastYaw),Math.cos(f.yaw-lastYaw)))>2.83*dt+.009){
      issues.push(['过度急转',site.key]);return;
    }
    const {du,dv,dz}=dr,q=f.q,vec=[du,dv,dz],old=[q.u,q.v,q.z];
    const n=Math.max(1,Math.ceil(Math.max(Math.abs(du),Math.abs(dv),Math.abs(dz))/.055));
    for(let i=1;i<=n;i++){
      const here=old.map((v,k)=>v+vec[k]*i/n);
      if(!A.empty(V,...here)){
        issues.push(['穿墙',site.key,hz,old,here]);return;
      }
    }
    const step=A.dist([0,0,0],vec);
    if(step>speed*dt+1e-5){issues.push(['超速',site.key,step,speed*dt]);return;}
    meters+=step;
    q.u+=du;q.v+=dv;q.z+=dz;
    f.atPond=C.inPond(q.u,q.v,-.4)&&q.z+.75>C.WL-1.9;
    time+=1000/hz;
  }
  issues.push(['超时',site.key,hz,{p,start:p,q:f.q,prev}]);
}
if(process.argv.includes('--pilot')){
  for(const [fps,speed] of [[15,13],[30,5.1],[60,6.6],[120,9.15]]){
    for(const site of sites){
      const at=pilotTrip(start,site,fps,speed);
      if(at)pilotTrip(at,exit,fps,speed);
    }
    let p=start;
    for(const site of [C.ARCHIVE,...sites.filter(p=>p.relic),exit]){
      p=pilotTrip(p,site,fps,speed);
      if(!p)break;
    }
  }
  if(pilotLog.length!==264)issues.push(['跟游覆盖不全',pilotLog.length]);
  const sums=[0,0,0,0];
  for(const line of pilotLog)for(let j=0;j<4;j++)sums[j]+=line[j+2];
  console.log(JSON.stringify({pass:pilotLog.length,turns:sums[0],simulatedSeconds:Math.round(sums[1]/1e3),meters:sums[2],planned:sums[3]}));
  console.log(JSON.stringify(pilotLog.slice(-10)));
}
retimes.sort((a,b)=>a-b);
console.log(JSON.stringify({pursuits,hops,mean:retimes.reduce((s,x)=>s+x,0)/retimes.length,p95:retimes[Math.floor(retimes.length*.95)],max:retimes.at(-1)}));
console.log(JSON.stringify(report.filter(r=>r[0]!=='exit')));
console.log(JSON.stringify({season,lost,issues:issues.slice(0,8),errors:issues.length,routes:report.length,legs:report.reduce((s,r)=>s+r[2]-1,0),ms:timings.sort((a,b)=>a-b).filter((_,i)=>i%10===0).map(x=>+x.toFixed(2))}));
assert.equal(lost.length+issues.length,0,'存在断路');
assert.equal(report.length,57);
