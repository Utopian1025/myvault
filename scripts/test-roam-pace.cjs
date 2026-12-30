// node scripts/test-roam-pace.cjs [OUT]。陆地直线用速度解析积分作对照。
// 原生键盘/活场景属于 test-native-stride，水岸和实际碰撞属于 test-depth-stride。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {P,load,pet}=require('./inspect-traveler.cjs')();
load('groundStep');load('groundTracks');
const S=P.GROUND_STEP,T=P.TRACKS;
const directions=[[1,0],[1,-1],[0,1],[-1,1],[-1,0],[-1,-1],[0,-1],[1,1]];
const species=Object.keys(P.SPECIES);
const summary={species:species.length,paths:0,frames:0,updates:0,footprints:0,maxFrame:0,peakHz:0,peakDrift:0,
  walking:[],sprint:[],timings:{}};
const setup=sp=>({p:{...pet(sp),action:'fp'},q:{u:4,v:6,z:.25,lv:1},yaw:.52,keys:new Set()});
function trial(sp,hz,mult,fast,dirs,options={}){
  const f=setup(sp),start={...f.q};
  f.crouch=!!options.crouch;
  const [x,y]=dirs,n=Math.hypot(x,y),a=Math.cos(f.yaw),b=Math.sin(f.yaw);
  const u=(a*x-b*y)/n,v=(b*x+a*y)/n;
  let target,at=0,steps=0,phase=0;
  const advance=(dt,now)=>{
    const g=S.start(f,'beach',dt,false,false);
    const old=g.cy,s=g.distance,w={...f.q},m=g.weight;
    const rate=S.pace(g,x,y,fast,f.crouch,false,1,mult);
    const move=S.direct(g,dt,u,v,rate,false,true);
    f.q.u+=move[0];f.q.v+=move[1];
    S.finish(f,g,'beach');
    target=rate;
    assert(g.visible&&!g.lock&&S.frame(f)===g);
    const gain=g.cy-old;
    if(m>0)summary.peakHz=Math.max(summary.peakHz,gain/Math.PI/dt);
    assert(g.distance>s&&g.distance-s<=rate*dt+.0000001);
    // 支撑行程 2*(.5-.237r)*(2.16+1.86r) 在走跑过渡中段取约 2.358 的峰值。
    assert(g.duty>0&&g.duty<=.500001&&g.length<2.365,[sp,mult,g.duty,g.length].join('/'));
    assert(g.contact.length<=1);
    const prior=f.tracks?.marks.length||0;
    T.walk(f,'beach',w.u,w.v,w.z,dt,now,false,false);
    assert.equal(f.tracks.marks.length-prior,g.contact.length);
    if(g.contact.length){
      assert.equal(f.tracks.marks.at(-1).sign,g.contact[0].side);
      steps++;summary.footprints++;
    }
    phase+=gain;summary.maxFrame=Math.max(summary.maxFrame,dt);summary.updates++;
  };
  for(let j=0;j<hz;j++){
    at+=1000/hz;S.advance(1/hz,at,advance);summary.frames++;
  }
  const tau=fast&&!f.crouch?.079:.055,d=target*(1-tau*(1-Math.exp(-1/tau)));
  const dist=Math.hypot(f.q.u-start.u,f.q.v-start.v),drift=Math.abs(d-dist);
  assert(drift<.000001,'移动距离随刷新率漂移 '+[sp,hz,mult,dist,d]);
  assert(Math.hypot(f.q.u-start.u-u*d,f.q.v-start.v-v*d)<.000001);
  assert(steps||dist<1.42);assert(phase>0);
  if(fast&&!f.crouch)assert(f.stride.run>.97&&f.p.anim==='run');
  else assert(f.stride.run===0&&f.p.anim==='walk');
  assert(Number.isFinite(phase)&&phase>0);
  summary.peakDrift=Math.max(summary.peakDrift,drift);summary.paths++;
  return [target,dist,f];
}
for(const sp of species){
  for(const fast of [true,false]){
    const speed=fast?summary.sprint:summary.walking;
    for(const m of [.5,1,2.5]){
      const results=directions.map(dir=>trial(sp,30,m,fast,dir));
      const straight=results[0][0];
      if(m===1)speed.push(straight);
      for(const [v] of results)assert(v<=straight+.00001&&v>=straight*.73);
      assert(results[1][0]>straight*.88&&results[2][0]>=straight*.81);
      for(const [a,b] of [[1,7],[2,6],[3,5]])assert.equal(results[a][0],results[b][0]);
    }
  }
}
for(const hz of [3,4,5,10,12,15,20,24,30,60,90,120,144]){
  for(const fast of [false,true])for(const m of [.5,.75,1,1.25,1.5,2,2.5]){
    const [v,d,f]=trial('hedgehog',hz,m,fast,[1,0]);
    const h=1/hz;
    if(m===1||m===2.5)summary.timings[[hz,fast?'run':'walk',m].join('/')]=+d.toFixed(5);
    const q={...f.q};
    for(let j=0;j<hz;j++)S.advance(h,1000*(1+h*(j+1)),(dt,now)=>{
      const g=S.start(f,'beach',dt,false,false),v=S.direct(g,dt,0,0,0,false,true);
      if(v){f.q.u+=v[0];f.q.v+=v[1];}
      S.finish(f,g,'beach');
    });
    assert(Math.hypot(f.q.u-q.u,f.q.v-q.v)<.157);
    assert.equal(f.stride.vx,0);assert.equal(f.stride.vy,0);
    const low=trial('hedgehog',hz,m,fast,[0,-1],{crouch:true});
    assert(low[0]<v*.52);
  }
}
for(const k of ['walking','sprint'])summary[k]=[Math.min(...summary[k]),Math.max(...summary[k])];
assert(summary.sprint[0]>summary.walking[1]*1.5);
assert(summary.maxFrame<.0500001&&summary.peakHz<=5.4001);
// 一次内置动作会经过折点，最后才接触床、浴盆或花台。截取正在使用的同一个函数。
const island=fs.readFileSync(path.resolve(__dirname,'../renderer/js/island.js'),'utf8');
const source=island.slice(island.indexOf('function approachWalk('),island.indexOf('function restStep('));
const approach=Function('fp','fpSpd','fpStepTo',source+';return approachWalk;');
let furniture=0;
for(const [key,pace,limit] of [['rest',4.375,.151],['flower',3.67,.117]]){
  for(const hz of [3,4,5,10,15,30,60,120])for(const speed of [.5,1,2.5]){
    const f=setup('hedgehog'),q=f.q;
    const route=f.auto={[key]:{},i:0,pts:[{u:4.13,v:6},{u:4.13,v:6.3},{u:13.1,v:6.3}]};
    const enter=approach(f,()=>speed,(x,y)=>{
      assert(Math.hypot(q.u-x,q.v-y)<=limit+1e-7,'跨越碰撞边界');
      q.u=x;q.v=y;return true;
    });
    for(let i=1;i<=hz;i++)S.advance(1/hz,i*1000/hz,dt=>{
      const g=S.start(f,null,dt,false,false),a=q.u,b=q.v;
      const at=enter(route,dt,pace,limit,()=>true,1);
      assert(at>=0);
      if(at)f.auto=null;
      S.finish(f,g,null);
      if(Math.hypot(q.u-a,q.v-b)>1e-5)assert(S.frame(f)===g&&!g.run,'室内靠近要迈步');
    });
    const d=Math.min(9.4,pace*speed);
    assert(Math.abs(q.u-(4+d-.3))<.00001&&Math.abs(q.v-6.3)<.00001);
    if(d===9.4)assert.equal(f.auto,null);
    furniture++;
  }
  const f=setup('hedgehog'),q=f.q;
  const enter=approach(f,()=>2.5,(x,y)=>{q.u=x;q.v=y;return true;});
  assert.equal(enter({i:0,pts:[{u:6,v:6}]},.05,pace,limit,u=>u<4.26,1),-1);
  assert(q.u<4.26,'中途有障碍必须停在它之前');
}
summary.furniture=furniture;
for(const name of ['pierApproach','cookApproach','dewApproach','wheel']){
  const f=setup('hedgehog');f[name]={};
  const g=S.start(f,null,.05,false,false);f.q.u+=.165;S.finish(f,g,null);
  assert(S.frame(f)===g&&!g.run&&g.routed,'走到 '+name+' 之前要有步态');
  if(name==='wheel')f.wheel.raised=0;else f.hearth={};
  S.start(f,null,.05,false,false);S.finish(f,g,null);
  assert(g.lock&&!S.frame(f),'开始操作后不原地踱步');
}
// 对着不可移动的墙持续奔跑。碰撞判定拒绝位置修改时，不能积蓄速度、播放跑步或留下鞋印。
for(const hz of [3,4,5,15,30,60,120]){
  const f=setup('hedgehog');
  for(let i=0;i<hz;i++)S.advance(1/hz,i*1000/hz,dt=>{
    const g=S.start(f,null,dt,false,false);
    f.p.anim='run';S.direct(g,dt,1,0,S.pace(g,1,0,true,false,false,1,2.5),false,true);
    S.finish(f,g,null);
    assert(!g.contact.length&&!g.vx&&!g.vy&&!g.visible&&f.p.anim==='idle');
  });
  const g=S.start(f,null,1/hz,false,false);
  assert.equal(S.direct(g,1/hz,0,0,0,false,true),null);
}
// 逐毫秒扫描停顿时长，确认单步时间限定、暂停衰减和新按键的起点。
let previous=0;
for(let ms=0;ms<=1120;ms++){
  let total=0,count=0,t=0;
  S.advance(ms*.001,3000,(h,at)=>{
    assert(h>=0&&h<=.0500001&&at>t);
    total+=h;t=at;count++;
  });
  assert(count<=7&&t===3000);
  if(ms<=333)assert(Math.abs(total-ms*.001)<1e-9);
  if(ms>333&&ms<=500)assert(Math.abs(total-1/3)<1e-9);
  if(ms>500)assert(total<=previous+1e-9&&total>=.05-1e-9);
  if(ms>=1000)assert.equal(total,.05);
  assert(Math.abs(total-previous)<.0011);
  previous=total;
}
for(const [gap,held,expected] of [[322,8,50],[199,83,83],[311,500,311],[1500,303,50]]){
  let got=0;
  S.advance(gap*.001,6000,h=>{got+=h;},6000-held);
  assert(Math.abs(got*1000-expected)<1e-5);
}
summary.clock=1121;
const samples=[];
S.advance(1,2200,(dt,t)=>{samples.push([dt,t]);});
assert.deepEqual(samples,[[.05,2200]]);
S.advance(.2,2600,(dt,t)=>{samples.push([dt,t]);return false;});
assert.deepEqual(samples[1],[.05,2450]);assert.equal(samples.length,2);
if(process.argv[2]){
  const out=path.resolve(process.argv[2]);fs.mkdirSync(out,{recursive:true});
  fs.writeFileSync(path.join(out,'summary.json'),JSON.stringify(summary,null,2));
}
console.log(JSON.stringify({...summary,timings:undefined}));
