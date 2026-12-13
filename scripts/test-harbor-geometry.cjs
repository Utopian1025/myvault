// 码头到补给艇的实模净距、拾取号、过弯、礼让和水下通行。独立模拟时间，不读取玩家数据。
'use strict';
const vm=require('node:vm'),assert=require('node:assert/strict');
let now=1799990000000,notice=0,saves=0;
class Timer extends Date{static now(){return now;}}
const ctx=vm.createContext({window:{},performance,console,Date:Timer,Math});
vm.runInContext('const Math=globalThis.Math;',ctx);
const P=require('./load-landscapes.cjs')(ctx),H=P.HARBOR3D,A=P.ATELIER,D=P.DEST;
const m={v:1,road:[]};
P.G={save:{econ:{metro:m}}};P.ui={toast:()=>notice++};P.save={soon:()=>saves++};
const {hypot,sin,cos,min,max,abs}=Math;
let tris=0;
for(const name of ['metroSkiff','metroCrates']){
  const {v,f,palette}=A.model(name);
  const budget=name==='metroSkiff'?5600:4100;
  assert(f.length/4<=budget);assert(v.every(Number.isFinite));
  for(let j=0;j<v.length;j+=6)assert(abs(hypot(v[j+3],v[j+4],v[j+5])-1)<.004,'法线 '+name);
  for(let i=0;i<f.length;i+=4){
    assert(f[i+3]<palette.length);
    assert(f[i]*6<v.length&&f[i+1]*6<v.length&&f[i+2]*6<v.length);
  }
  tris+=f.length/4;
}
assert(A.collect('harbor').length===2&&!A.collect('metro').some(x=>x.name==='metroSkiff'));
const ferry=A.model('metroFerry').v;
let rim=0;
for(let j=0;j<ferry.length;j+=6)rim=max(rim,41.15+4*1.155/2.83*ferry[j]);
function start(ms){
  H.reset();const b={id:'rice',n:3,sail:now,until:now+ms};
  m.road=[b];H.advance(null,b,now);
  return b;
}
let minGap=10,minWater=20,maxStep=0,minFloor=50,fish=8,bars=0;
const stats=[];
for(const ms of [32000,39000,46000]){
  const b=start(ms);
  let old=H.pose(),path=0;
  for(let i=0;i<ms;i+=10){
    now+=10;H.advance({u:41,v:19,z:1.25},b,now);
    const p=H.pose(),d=hypot(p.u-old.u,p.v-old.v);
    path+=d;maxStep=max(maxStep,d);
    assert(abs(sin((p.yaw-old.yaw)*.5))<.007,'船头突变 '+p.part);
    if(i%100===0){
      const c=cos(p.yaw),s=sin(p.yaw);
      for(const x of [-.535,0,.535])for(const y of [-1.14,0,1.11]){
        const u=p.u+c*x-s*y,v=p.v+s*x+c*y;
        minGap=min(minGap,u-rim);
        assert(!P.METRO3D.onPier(u,v,.15));
        assert(D.inside(u,v,.16,'metro'),'超出海域 '+JSON.stringify({u,v,p}));
        minWater=min(minWater,.01-D.surfZ('metro',u,v));fish=min(fish,hypot(u-45.56,v-29.15));
        assert(H.hit(u,v,-.84,1.3),'水线内可穿船');
        assert(!H.hit(u,v,-2.15,1.3),'船底不能通过');
      }
      bars++;
    }
    old=p;
  }
  assert(now===b.until&&b.until-b.sail===ms&&!H.waiting());
  assert(hypot(old.u-44.43,old.v-26.42)<1e-7&&path>21.4&&path<21.6);
  stats.push({ms,path:+path.toFixed(4)});
}
assert(minGap>.25&&minWater>4&&maxStep<.012&&fish>.47,JSON.stringify({minGap,minWater,maxStep,fish}));
// 定点游泳。等让、下潜放行，跨越真实的十几秒停留必须只推迟一次。
let waits=0,passes=0,stops=0,slowest=0;
for(const period of [17,60,191,618])for(let n=4;n<89;n+=3){
  const q={...H.cruise(n/100),z:-.73},b=start(32000);
  if(H.hit(q.u,q.v,q.z,1.3))continue;
  const due=b.until;
  let waited=0;
  for(let t=0;t<52000&&now<b.until;t+=period){
    now+=period;
    H.advance(q,b,now);
    if(H.waiting()){
      if(!waited)waits++;
      waited+=period;
      if(waited>1400)q.z=-2.8;
    }
    assert(!H.hit(q.u,q.v,q.z,1.3),'船撞入未移动的泳者 '+JSON.stringify({q,p:H.pose(),period,n}));
  }
  // 碰到泳者的那一帧只有后半段需要礼让，等待时间不会覆盖整个帧。
  assert(waited>0&&b.until<=due+waited&&b.until>due+waited-period&&b.until-b.sail===32000&&now>=b.until,JSON.stringify({n,period,waited,delay:b.until-due}));
  passes++;
}
// 真实先后顺序：先让船推进，再检测游泳者这一步。故意横穿或逆着船游。
let motion=0;
for(let seed=1;seed<=156;seed++){
  const b=start(32000),q={u:43.35+seed%15*.31,v:17.7+seed%17*.616,z:-.72};
  if(H.hit(q.u,q.v,q.z,1.3))continue;
  for(let k=0;k<850&&now<b.until;k++){
    const period=28+seed%71;now+=period;
    H.advance(q,b,now);
    if(H.waiting())stops++;
    assert(!H.hit(q.u,q.v,q.z,1.3),'移动中被挤占 '+JSON.stringify({q,k,p:H.pose(),seed}));
    const angle=seed*2.42+.8*sin(.01*k+seed);
    const u=q.u+cos(angle)*.076,v=q.v+sin(angle)*.076;
    if(!H.hit(u,v,q.z,1.3)&&u>43.27&&u<48.35&&v>16.8&&v<29.8){q.u=u;q.v=v;}
    else q.z=-2.75;
    motion++;
  }
  slowest=max(slowest,b.until-b.sail);
}
assert(stops>0&&motion>60000&&notice>20&&saves>20);
const b=start(46000);
let poses=0,vertices=0;
for(let j=0;j<=20;j++){
  now=b.sail+j*2300;H.advance(null,b,now);
  P.HARBOR={light:()=>({tone:j%5,at:performance.now()-110})};
  const mesh=new P.g3.Mesh(),before=JSON.stringify(m);
  let batches=0;
  mesh.capturePet=(t,p,n,pk)=>{
    assert(pk===7422*32&&t.M.length*3===t.I.length);
    assert(p.every(Number.isFinite)&&n.every(Number.isFinite));
    const mat=new Map(),pose=H.pose();
    for(let k=0;k<t.I.length;k++){
      const key=t.I[k],j=key*3;
      const value=t.M[(k/3)|0];
      if(mat.has(key))assert.equal(mat.get(key),value);
      else mat.set(key,value);
      assert(H.clearance(pose,p[j],p[j+1])<.08);
      if(p[j+2]<minFloor)minFloor=p[j+2];
    }
    batches++;vertices+=t.I.length;
    return true;
  };
  H.draw(mesh,{t:9.157*j},j%2);
  assert.equal(batches,2);assert(JSON.stringify(m)===before);
  assert(mesh.m.some(v=>(v>>5)===7421)&&mesh.p.every(Number.isFinite));
  poses++;
}
assert(minFloor>-.72&&minFloor<-.5);
console.log(JSON.stringify({tris,stats,bars,rim,minGap,minWater,fish,maxStep,passes,waits,motion,stops,slowest,poses,vertices,minFloor}));
