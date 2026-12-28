// node scripts/test-brook-forage.cjs
// 同一套正式场景、鱼群、图鉴和钓竿。仅用隔离背包、可调时钟与有种子的随机数。
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
let seed=1971,now=1760000000000,frame=1000,season='summer',phase='day',rain=0,saved=0;
const math=Object.create(Math);
math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
const ctx=vm.createContext({window:{},Math:math,Date:class extends Date{static now(){return now;}getHours(){return 12;}},performance:{now:()=>frame},console});
const P=require('./load-landscapes.cjs')(ctx),B=P.BROOK,sky=()=>({season,time:{phase},fx:{rain}});
const notices=[],caught=[],stock={},pet={d:{},n:{energy:10,fun:10}};
P.G={save:{settings:{},econ:{bag:{bait_cricket:6,bait_dough:4,bait_worm:4},fish:0}},S:1,pets:[pet]};
const E=()=>P.G.save.econ;
P.econ={E,give(id,n){const bag=E().bag;bag[id]=(bag[id]||0)+n;assert(bag[id]>=0);return true;},addFish(n){E().fish+=n;}};
P.U={...P.U,rand:(a,b)=>(a+b)*.5};
P.fx=()=>{};P.env={get:sky,at:sky};P.save={soon(){saved++;}};
P.ui={toast:s=>notices.push(s)};
P.ECO={rng:()=>.4,fishK:id=>stock[id]??.6,caught:id=>caught.push(id)};
for(const k of ['fishdex','aqua3d','angling'])vm.runInContext(fs.readFileSync(path.join(__dirname,'../renderer/js/'+k+'.js'),'utf8'),ctx,{filename:k});
const A=P.ANGLING,D=P.FISHDEX;
const tick=(ms=800)=>{now+=ms;frame+=ms;};
const mark=spot=>({scene:'brook',kind:'river',u:spot.aim[0],v:spot.aim[1],z:0});
function chance(site,a,bait,n=5000){
  seed=3299;
  let count=0;
  for(let i=0;i<n;i++)if(D.rollBait(bait,'river','brook',site)?.id===a.target.id)count++;
  return count/n;
}
function cast(site,a){
  const f=A.start(site,a.bait,frame);assert(f);
  f.firstPerson=true;A.tick(f,frame+600);A.tick(f,f.come);A.tick(f,f.arrive);
  for(let i=0;i<8&&f.ph==='nibble';i++)A.tick(f,f.probe);
  assert.equal(f.ph,'bite');return f;
}
function get(spot){return A.drift(mark(spot));}
function observe(f,at,age=0){
  const p=f.q;
  const m=new P.g3.Mesh();
  B.dyn(m,{phase,t:frame/1000-age,schoolGPU:true,player:p});
  const candidates=B.feedingNear(p,frame/1000).filter(a=>a.reach.id===at.id);
  if(age>.61){assert.equal(candidates.length,0);A.observe(f);return;}
  assert.equal(candidates.length,1);
  const fish=candidates[0];
  assert.equal(m.school.filter(v=>v.id===fish.species&&v.u===fish.u&&v.v===fish.v).length,1);
  A.observe(f);
}
const riverResults=[],seenIds=new Set();
let minGap=99,minBed=99,minDepth=99,swim=0;
const legal=new Set(['worm','cricket','dough','lure']);
function check(p){
  for(let i=16;i<p.length;i++){
    const fish=p[i],h=fish.z-B.floor(fish.u,fish.v);
    minBed=Math.min(h,minBed);minDepth=Math.min(minDepth,-fish.z);
    assert(h>1.21&&fish.z<-.68&&!B.onPier(fish.u,fish.v,.41)&&Number.isFinite(fish.yaw));
    for(let j=0;j<i;j++){
      const b=p[j],d=Math.hypot(b.u-fish.u,b.v-fish.v,(b.z-fish.z)*.408);
      minGap=Math.min(minGap,d/((b.size+fish.size)*.5));
    }
    swim++;
  }
}
for(season of ['spring','summer','autumn','winter'])for(phase of ['dawn','day','dusk','night'])for(rain of [0,1]){
  tick();
  const a=A.feeding(),pool=new Set(D.pool('river','brook').map(([f])=>f.id));
  assert.equal(a.length,3);
  for(const spot of B.spots){
    const current=get(spot),id=current.target.id;
    assert.equal(current.spot,spot);assert(pool.has(id));
    assert(D.PREF[id].includes(current.bait)&&legal.has(current.bait),[spot.id,id,current.bait]);
    seenIds.add(id);
  }
  assert.equal(A.drift({...mark(B.spots[0]),scene:'lake'}),null);
  assert.equal(A.drift({...mark(B.spots[0]),desktop:true}),null);
  if(phase==='dawn'&&['autumn','winter'].includes(season))assert.equal(a[2].target.id,'trout');
  if(phase==='night')assert.equal(a[1].target.id,'yellowcat');
  const points=Array.from(a,x=>x.target.id);
  for(let i=0;i<240;i++){
    const p=B.fishPose(i/2+now*.000003,phase);
    assert.equal(p.length,19);check(p);
    assert.deepEqual(Array.from(p.slice(-3),x=>x.species),points);
  }
  riverResults.push([season,phase,rain,points]);
}
season='summer';phase='day';rain=0;tick();
const stats=[];
for(const s of B.spots){
  const a=get(s),initial=saved;
  const good=chance(a,a,a.bait),bad=chance(null,a,a.bait);
  assert(good>bad);
  const f={q:{u:a.u,v:a.v+1.85,z:a.z-.75},swim:true,under:true,yaw:Math.PI/2,pitch:0};
  tick();observe(f,a);assert.equal(get(s).seen,false);
  f.yaw=-Math.PI/2;tick();observe(f,a,.9);assert.equal(get(s).seen,false);
  f.under=false;tick();observe(f,a);assert.equal(get(s).seen,false);
  f.under=true;f._cam={eye:[f.q.u,f.q.v,a.z],yaw:Math.PI/2,pitch:0,fov:1.2};
  tick();observe(f,a);assert.equal(get(s).seen,false);
  f._cam.yaw=-Math.PI/2;tick();observe(f,a);assert.equal(get(s).seen,true);
  tick();observe(f,a);assert.equal(saved,initial+1);
  const after=chance(get(s),a,a.bait);assert(after>good);
  stats.push({key:s.id,fish:a.target.id,bait:a.bait,base:bad,at:good,seen:after});
}
assert.equal(notices.length,3);
const slot=B.spots[0],p=get(slot),site=mark(slot);
const first=cast(site,p);A.tick(first,first.biteEnd+1);assert.equal(get(slot).alarm,0);
assert.equal(caught.length,0);assert.equal(E().bag.bait_cricket,5);
seed=1971;const line=cast(site,p),got=A.reel(line,pet,line.biteEnd);
assert(got);assert.equal(A.reel(line,pet,line.biteEnd),null);
assert.equal(E().bag.bait_cricket,4);assert.deepEqual(caught,[got.id]);
assert.equal(E().bag.fish_fresh,1);assert.equal(get(slot).alarm,1);
const scattered=chance(get(slot),p,p.bait);assert(scattered<stats[0].base);
assert.equal(get(B.spots[1]).alarm,0);assert.equal(get(B.spots[2]).alarm,0);
for(let n=0;n<300;n++){tick(20);check(B.fishPose(frame/1000,phase));}
P.G.save=JSON.parse(JSON.stringify(P.G.save));tick();
assert(get(slot).seen&&get(slot).alarm>.9);
phase='night';tick();assert.equal(get(slot).seen,false);
const silent=get(slot);P.G.save.settings.quiet=true;
observe({q:{u:silent.u-1.88,v:silent.v,z:silent.z-.75},swim:true,under:true,yaw:0,pitch:0},silent);
assert.equal(get(slot).seen,false);assert.equal(notices.length,4);
tick(166000);assert.equal(get(slot).alarm,0);
observe({q:{u:silent.u-1.88,v:silent.v,z:silent.z-.75},swim:true,under:true,yaw:0,pitch:0},silent);
assert(get(slot).seen);assert.equal(notices.length,4);
phase='day';tick();assert(get(slot).seen);
const restored=chance(get(slot),p,p.bait);assert.equal(restored,stats[0].seen);
stock.darter=.15;tick();assert.equal(get(slot).target.id,'minnow');
assert.equal(get(slot).seen,false);
assert(minGap>1,'鱼身重叠 '+minGap);
console.log(JSON.stringify({passed:true,states:riverResults.length,species:[...seenIds],swim,minGap,minBed,minDepth,
  records:E().creekPools,stats,scattered,restored,catch:got.id,otherSpots:true,depleted:true,roundTrip:true}));
