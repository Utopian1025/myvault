// 真实城堡、门与花架、体素碰撞、45 种主角站位。只隔离时钟与存档 IO。
// node scripts/test-heating-approach.cjs
'use strict';
const assert=require('node:assert/strict');
const {load,P,econ,context}=require('./isolated-castle.cjs')();
const party=require('./shared-pose-fixture.cjs')();
for(const name of ['js/coffee3d','js/atelier','art/meshes/castleThermoscope','js/thermoscope'])load(name);
party.P.FORT=P.FORT;
P.PROTAGONIST=party.A;
const F=P.FORT,T=P.THERMOSCOPE,room=F.RM.green,t=room.deg*Math.PI/180;
const point=(x,y)=>({u:room.c[0]+x*Math.cos(t)-y*Math.sin(t),v:room.c[1]+x*Math.sin(t)+y*Math.cos(t),z:.25,lv:1});
let now=1000,results=[],hints=[];
context.performance={now:()=>now};
P.LIFE={setTemp:v=>{econ.gh.temp=v;results.push([v,now]);return true;}};
P.ui={toast:t=>hints.push(t)};
econ.gh={temp:'mild',pots:[]};
const model=F.build({furn:econ.layout,livePots:true,season:'summer',deco:[],snow:false});
const {stand,move,set}=require('./castle-stand-fixture.cjs')(context,model);
const species=Object.keys(party.P.SPECIES);
const fpAt=(id,x=.6,y=-1.93)=>{
  const p=party.pet(id);
  p.action='fp';
  const fp={q:point(x,y),p,keys:new Set(),yaw:t-Math.PI/2,pitch:-.245,bob:0};
  const q=fp.q;
  assert(stand(q.u,q.v,q.z),'落脚点 '+id);
  set(fp);
  return fp;
};
assert.equal(species.length,45);
const stats={species:species.length,rates:[24,60,120],approaches:0,steps:0,latched:0,maxGap:0,interrupts:[]};
function step(fp,hz=60,blocked=false){
  now+=1000/hz;
  const before=results.length,old={...fp.q};
  T.step(fp,1/hz,move,1,blocked);
  const gap=Math.hypot(old.u-fp.q.u,old.v-fp.q.v);
  const name=fp.p.d.species;
  assert(gap<=5.7401/hz,'移步超速 '+name);
  stats.maxGap=Math.max(gap,stats.maxGap);
  if(gap>0)assert(stand(fp.q.u,fp.q.v,fp.q.z),'踩进家具 '+name);
  if(fp.heating){
    assert(P.PROTAGONIST.heatingReady(fp),'隔空转动 '+name);
    for(const k of ['grip','reach'])assert(fp.heating[k]>=0&&fp.heating[k]<=1);
    assert(Math.abs(fp.heating.setting-T.setting(now))<1e-8,'手柄与手不同步');
    if(results.length>before)assert.equal(fp.heating.grip,1,'尚未扣住');
  }
  const hit=fp.wheel?.changed;
  if(hit&&now-hit<=696){
    assert(fp.heating.grip===1&&fp.heating.reach===1);
    stats.latched++;
  }
  stats.steps++;
}
function drain(fp,hz=60){
  for(let i=0;i<4*hz&&fp.wheel;i++)step(fp,hz);
  assert(!fp.wheel&&!fp.heating,'动作未收势');
}
for(const hz of stats.rates)for(const id of species){
  for(const [x,y,yaw] of [[.6,-1.93,t-Math.PI/2],[2.58,-1.21,t-Math.PI/2-.581],[-1.7,-.86,t-.81]]){
    const fp=fpAt(id,x,y);
    fp.yaw=yaw;
    const n=results.length;
    for(const [i,target] of ['warm','mild','cool','mild'].entries()){
      T.begin(fp,false,stand);
      assert(fp.wheel,id+' 无法走近 '+[x,y,hints.at(-1)]);
      assert.equal(results.length,n+i,'按键时已经改了温度');
      drain(fp,hz);
      assert.equal(results.length,n+i+1,'一次只转一档 '+[id,hz,i]);
      assert.equal(econ.gh.temp,target,'进入目标档 '+id);
      assert.equal(T.setting(now),target==='warm'?1:target==='cool'?-1:0);
    }
    assert(P.PROTAGONIST.heatingReady(fp));
    stats.approaches++;
  }
}
for(const [name,act] of [
    ['移动',f=>f.keys.add('b')],['提前转头',f=>f.pitch+=.275],['起跳',f=>f.air=true],
    ['换角',f=>f.p=party.pet('dog')],['跟随导航',f=>f.mapGoal={}],['收起菜单',()=>true],
    ['不在使用面',f=>f.q.u+=.42],['切换记录',()=>econ.gh.temp='cool']
  ]){
  const fp=fpAt('cat'),n=results.length;
  T.begin(fp,false,stand);
  for(let j=0;j<88&&(!fp.heating||fp.heating.reach<.8);j++)step(fp);
  assert(fp.heating&&fp.heating.grip===0,'没有伸手阶段');
  const block=act(fp);
  step(fp,60,block===true);
  assert(!fp.heating&&!fp.wheel&&results.length===n,'未中断 '+name);
  econ.gh.temp='mild';
  T.setting(now);
  stats.interrupts.push(name);
}
{
  const fp=fpAt('cat'),n=results.length;
  T.begin(fp,false,()=>false);
  assert(!fp.wheel&&results.length===n);
  const aim=fp.q.u;
  T.begin(fp,true,stand);
  for(let j=0;j<120&&!fp.wheel.touched;j++)step(fp);
  assert.equal(econ.gh.temp,'cool');
  assert.notEqual(fp.q.u,aim);
  for(let i=0;i<21;i++)step(fp);
  const before=T.setting(now);
  assert(before>-.65&&before<-.39);
  T.begin(fp,false,stand);
  assert.equal(T.setting(now),before,'反转瞬移');
  assert.equal(econ.gh.temp,'mild');
  for(let i=0;i<49;i++)step(fp);
  assert(fp.heating?.grip<1);
  const grip=fp.heating.grip;
  T.begin(fp,false,stand);
  step(fp);
  assert(fp.heating?.grip>=grip&&fp.heating.grip<1,'松手时改主意');
  drain(fp);
  assert.equal(econ.gh.temp,'warm');
  P.G.save.settings.reduceMotion=true;
  T.begin(fp,true,stand);step(fp);
  assert.equal(econ.gh.temp,'mild');assert.equal(T.setting(now),0);
  assert(!fp.wheel&&!fp.heating);
}
console.log(JSON.stringify({passed:true,...stats,changes:results.length,hints}));
