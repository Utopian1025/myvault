// node scripts/test-pier-approach.cjs
// 与温室同一组真实体素和行走入口。不能跳过栈道、木盆或信箱。
'use strict';
const assert=require('node:assert/strict');
const {load,P,econ,context}=require('./isolated-castle.cjs')();
const party=require('./shared-pose-fixture.cjs')();
for(const file of ['js/coffee3d','js/atelier','art/meshes/castleThermoscope','js/cookery','js/hearth'])load(file);
party.P.FORT=P.FORT;
P.PROTAGONIST=party.A;
P.CIV={st:()=>({water:4,reserve:2})};
const notes=[];
P.ui={toast:s=>notes.push(s)};
P.save={soon(){}};
const F=P.FORT,H=P.HEARTH,species=Object.keys(party.P.SPECIES);
assert.equal(species.length,45);
const mesh=F.build({furn:econ.layout,livePots:true,season:'summer',deco:[],snow:false});
const {set,stand,surf,pierFloor,move}=require('./castle-stand-fixture.cjs')(context,mesh);
const sites=[[24,48.91],[24.819,50.111],[23.092,51.408],[23.79,52.21],[24.13,52.658],
  [23.855,53.461],[23.245,53.631]];
const count={species:species.length,sites,rates:[24,60,120],entries:0,steps:0,turns:0,interruptions:0};
function at(id,u,v){
  const p=party.pet(id);
  p.action='fp';p.n={thirst:28,energy:72};
  const g=surf(u,v,1.25);
  assert(pierFloor(u,v),'出发点不可站 '+[u,v,g?.z].join('/'));
  const f={q:{u,v,z:g.z,lv:g.lv},p,yaw:-2.62,pitch:-.243,keys:new Set(),bob:0};
  set(f);
  return f;
}
function stride(f,hz,stop){
  const p={...f.q};
  H.pierStep(f,1/hz,move,1,stop);
  assert(Math.hypot(f.q.u-p.u,f.q.v-p.v)<=4.35001/hz,'瞬移');
  assert(pierFloor(f.q.u,f.q.v),'走进信箱、木盆或气球 '+JSON.stringify(f.q));
  count.steps++;
}
for(const id of species)for(const [u,v] of sites)for(const hz of count.rates){
  const f=at(id,u,v),goal=P.PROTAGONIST.pierStand(f.p);
  assert(stand(goal.u,goal.v,goal.z),'不能站稳 '+id+' '+JSON.stringify(goal));
  H.approachPier(f,pierFloor);
  assert(f.pierApproach,'未出发 '+id+' '+[u,v]+' '+notes.at(-1));
  if(f.pierApproach.path.length>1)count.turns++;
  for(let i=0;i<hz*4&&f.pierApproach;i++)stride(f,hz);
  assert(f.hearth?.dock&&f.hearth.state==='cup','未拿杯 '+id+' '+[u,v]+' '+JSON.stringify(f.q)+' '+notes.at(-1));
  assert(Math.hypot(f.q.u-goal.u,f.q.v-goal.v,f.q.z-goal.z)<.00011&&f.yaw===goal.yaw);
  count.entries++;
}
for(const id of species)for(const cause of ['f','jump','tl','crouch','map','blur','change']){
  const f=at(id,24,50.33);
  H.approachPier(f,pierFloor);
  stride(f,60);
  assert(f.pierApproach);
  if(cause==='blur')H.stop(f);
  else if(cause==='change')f.p=party.pet(id);
  else f.keys.add(cause);
  stride(f,60,cause==='map');
  assert(!f.hearth&&!f.pierApproach,'未中断 '+cause);
  count.interruptions++;
}
assert(count.turns>0);
assert.deepEqual(notes,[]);
const f=at('cat',24,50.33);
H.approachPier(f,()=>false);
assert(!f.pierApproach&&!f.hearth&&notes.length===1,'路不通时应保留站位及操作提示');
console.log(JSON.stringify(count));
