// node scripts/test-air-approach.cjs 输出目录 [--rapid] [--smoke]
// 行车与飞行并存时的接管、刹停、上下桥和泊位检查。用正式的升降、领航和旧存档入口。
'use strict';
require('node:os').setPriority(16);
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {A,N,T,rails}=require('./inspect-airways.cjs')();
const out=process.argv[2],flag=k=>process.argv.includes('--'+k);
fs.mkdirSync(out,{recursive:true});
const {sin,cos,max,min,hypot,PI,abs,atan2}=Math,dt=flag('rapid')?1/60:.094;
const q={loads:0,checks:0,velocity:0,climb:0,landings:[],marks:[],towers:[],under:[],takeover:[],failure:[],ms:[]};
const write=()=>fs.writeFileSync(path.join(out,'approach.json'),JSON.stringify(q,(k,v)=>
  k==='ms'&&Array.isArray(v)?{count:v.length}:typeof v==='number'?+v.toFixed(6):v,2));
const valid=(s,z)=>s.floor<=z+.0001&&s.roof>=z-.0001;
const clamp=(x,a,b)=>min(max(x,a),b);
function air(s,x,y,z,yaw,v=0){
  const f=Object.assign(N.start(s,null,'manual'),{x,y,z,yaw,speed:v,power:.57,wing:1,rise:1,phase:'fly'});
  if(!valid(N.airspace(x,y,z),z))throw Error('测试初始高度非法 '+[s.key,x,y,z]);
  return f;
}
function frames(f,k,label){
  const start=[f.x,f.y,f.z],t=performance.now();
  N.step(f,dt,k,{ready:true,wind:.89});
  const spent=performance.now()-t;
  q.ms.push(spent);q.checks++;
  const distance=hypot(f.x-start[0],f.y-start[1])/dt,speed=abs(f.z-start[2])/dt;
  q.velocity=max(q.velocity,distance);q.climb=max(q.climb,speed);
  if(!(distance<=34&&speed<=40&&f.z>=N.LOW-1e-4&&f.z<=N.HIGH+1e-4))throw Error('艇速或升降异常 '+label+' '+[start,distance,speed,f.z]);
  if(f.phase==='fly'&&!valid(N.airspace(f.x,f.y,f.z),f.z))throw Error('命中陆地或铁路 '+label);
  if(q.checks%37===0){
    const saved=N.snapshot(f),h=N.restore(JSON.parse(JSON.stringify(saved)));
    if(!h||hypot(...N.shipAt(h).map((v,i)=>v-N.shipAt(f)[i]))>.0001)throw Error('存读位置偏移 '+label);
    q.loads++;
  }
}
function until(f,test,label,seconds,drive){
  const end=f.t+seconds;
  let still=0;
  while(!test()&&f.t<end){
    const b=[f.x,f.y,f.z,f.yaw];
    frames(f,drive||{},label);
    if(hypot(f.x-b[0],f.y-b[1],f.z-b[2],f.yaw-b[3])<.001)still++;else still=0;
    if(still>8/dt)break;
  }
  if(!test())throw Error('超时 '+label+' '+JSON.stringify({...N.snapshot(f),warning:f.warning,avoid:f.avoid?.to}));
}
function run(name,fn){
  try{fn();}
  catch(err){q.failure.push([name,err.message]);}
  write();
}
const real=A.height;
const railOnly=(x,y,z,r)=>{
  // 分离原有地形，保证检查到的阻挡来自对应的铁路设施。
  try{A.height=(s,u,v,p,under)=>under?Infinity:-Infinity;return N.airspace(x,y,z,r);}
  finally{A.height=real;}
};
function dock(s){
  const f=N.start(s);
  let n=0;
  for(let i=0;i<60/dt&&f.phase!=='arrived';i++){
    if(f.phase==='fly'&&!f.auto)N.command(f,s,true);
    frames(f,{},s.key);
    if(!valid(railOnly(f.x,f.y,f.z,3.13+2.07*f.wing),f.z))throw Error('起降翼面扫到站或桥 '+s.key);
    n++;
  }
  if(f.phase!=='arrived'||hypot(...N.shipAt(f).map((v,i)=>v-s.port[i]))>.01)throw Error('原泊位无法返回 '+s.key);
  q.landings.push([s.key,n,f.t]);
}
function regain(name,f,goal,push=true){
  const t=f.t,source=f.phase;
  if(!N.command(f,goal)||!f.auto)throw Error('未能设定领航');
  if(push){
    frames(f,{steer:.81,throttle:1,climb:-1,boost:1},name);
    if(f.auto||f.avoid||f.mode!=='manual')throw Error('按键未接管自动航线');
    if(!N.command(f,goal))throw Error('手动航行后未能恢复领航');
  }
  until(f,()=>f.phase==='arrived',name,85);
  if(hypot(...N.shipAt(f).map((v,i)=>v-goal.port[i]))>.004)throw Error('回程泊位错误');
  q.takeover.push([name,source,goal.key,f.t-t]);
}
for(const s of A.all)run('起降 '+s.key,()=>dock(s));
for(const {kind,frame:p} of rails.marks){
  run('航标 '+kind,()=>{
    const ground=p.z+(kind==='entry'?9.173:kind==='end'?5.17:8.094);
    const a=railOnly(p.x,p.y,ground,.04);
    if(a.floor<ground+2.2||a.floor>ground+6)throw Error('航标高度错误 '+kind+' '+[ground,a.floor]);
    const origin=T.point(p,0,0,0);
    const z=a.floor+1;
    if(valid(N.airspace(p.x,p.y,z),z)){
      const f=air(A.nearest(p.x,p.y).station,p.x,p.y,z,p.yaw);
      const limit=f.t+1.6;
      until(f,()=>f.t>=limit,kind,3,{brake:true});
      if(abs(f.z-z)>.003)throw Error('按下刹停仍在自动爬升 '+[z,f.z]);
    }
    q.marks.push([kind,ground,a.floor,origin.x,origin.y]);
  });
}
for(const st of T.stops){
  run('站顶 '+st.key,()=>{
    const a=T.point(st,0,T.LIFT),ceil=railOnly(a.x,a.y,a.z,.02).floor;
    for(const [x,y,top] of [[0,0,15.2],[-7,5,24],[0,T.LIFT,st.flat?24:st.height+22.1]]){
      const p=T.point(st,x,y);
      const floor=railOnly(p.x,p.y,p.z,.02).floor;
      if(abs(floor-p.z-top-3.8)>1e-5)throw Error('塔、车或廊棚的飞越高度有误 '+[st.key,x,y,floor,p.z,top]);
    }
    q.towers.push([st.key,ceil]);
  });
  run('舵手贴站 '+st.key,()=>{
    const pt=T.point(st,0,-22);
    const z=N.LOW+.18;
    const f=air(st.island,pt.x,pt.y,z,pt.yaw+PI/2,32);
    for(let i=0;i<2.6/dt;i++)frames(f,{throttle:1,climb:-1,boost:1},st.key);
    regain('站台 '+st.key,f,st.island);
  });
  // 靠岸那端有岩石，靠塔端有笼，挑实际净空足以穿越的桥段。
  let ray;
  for(let i=1;i<st.length-.2;i+=.43){
    const b=T.bridge(st,i);
    for(const d of [-1,1]){
      const z=N.LOW+.11;
      let ok=true;
      for(let t=-10;t<=10;t+=.5){
        const p=T.point(b,0,t*d);
        if(!valid(N.airspace(p.x,p.y,z,5.35),z)){ok=false;break;}
      }
      if(ok&&railOnly(b.x,b.y,z,5.35).kind==='栈桥'){ray={b,d,z};break;}
    }
    if(ray)break;
  }
  if(ray)run('桥底收帆 '+st.key,()=>{
    const {b,d,z}=ray,p=T.point(b,0,-9*d);
    const f=air(st.island,p.x,p.y,z,p.yaw+PI*.5*d,12);
    until(f,()=>d*T.local(b,f.x,f.y)[1]>.15,'驶向桥下',2,{throttle:1});
    if(f.z>z+.17)throw Error('桥下被强行升高');
    const g=N.restore(N.snapshot(f));
    regain('桥下 '+st.key,g,st.island);
    q.under.push(st.key);
  });
  if(!flag('smoke'))for(const dir of [-1,1]){
    const name=st.key+' 站塔背风 '+dir;
    run(name,()=>{
      const a=T.point(st,dir*18,11.77),x=a.x,y=a.y;
      const h=N.airspace(x,y,N.LOW);
      const z=clamp(N.LOW+.17,h.floor,h.roof);
      const f=air(st.island,x,y,z,st.yaw+(dir>0?PI:0),30);
      for(let i=0;i<1.4/dt;i++)frames(f,{throttle:1,boost:1,steer:i%4===0?dir*.8:0},name);
      regain(name,f,st.island);
    });
  }
}
for(const dir of [-1,1])run('外海旧位置 '+dir,()=>{
  const s=A.get('mountain'),z=42.1;
  const f=air(s,(N.EDGE+11)*dir,0,z,dir>0?0:PI,12),g=N.restore(N.snapshot(f));
  if(!g)throw Error('边界旧档不再可读');
  until(g,()=>hypot(g.x,g.y)<N.EDGE-2,'逆风调头',20,{throttle:1});
  regain('逆风 '+dir,g,s);
});
for(const t of [T.stop('sea'),T.stop('brook')])run('冷读 '+t.key,()=>{
  const s=t.island,view=A.shells.get(s);
  const o=Object.assign(N.start(s,s),{phase:'fly',x:s.x,y:s.y,z:-135,vz:-18,speed:11,wing:1,rise:1});
  A.shells.delete(s);
  let f;
  try{f=N.restore(N.snapshot(o));}
  finally{A.shells.set(s,view);}
  if(!f||f.z<N.LOW)throw Error('地形数据未到，旧位置仍在水下');
  N.step(f,.003);
  if(!valid(N.airspace(f.x,f.y,f.z),f.z))throw Error('恢复后未避开岩根');
  regain('冷读 '+t.key,f,s);
});
const list=q.ms.sort((a,b)=>a-b);
q.ms={count:list.length,median:list[Math.floor(list.length*.5)],p95:list[Math.floor(list.length*.95)],max:list.at(-1)};
write();
console.log(JSON.stringify({...q,landings:q.landings.length,marks:q.marks.length,takeover:q.takeover.length,
  towers:q.towers.length,failure:q.failure.slice(0,4),errors:q.failure.length}));
assert.equal(q.landings.length,A.all.length);assert.equal(q.marks.length,rails.marks.length);
assert.equal(q.towers.length,T.stops.length);
assert(q.under.includes('brook')&&q.under.includes('metro'),'两处实测净空足够的栈桥没有通过');
assert.equal(q.failure.length,0);
