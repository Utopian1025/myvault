// 维洛拉港。--land 只测坡地和桥，默认整镇，测 16 户商用与住宅地块和公共工场。
// 真实过门、点击及购物另跑 test-metro-entry.cjs 等。
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {P,load,context}=require('./isolated-castle.cjs')();
require('./load-landscapes.cjs')(context);
for(const n of ['coffee3d','fishdex','aqua3d','angling'])load('js/'+n);
load('art/walkableRooms');load('js/homeGrid');load('js/homePets');
// 实际抛竿线从主角的物种眼高出发。角色测试夹具从正式渲染模块构造肤色、面部和直立骨架。
const body=require('./shared-pose-fixture.cjs')();
P.PROTAGONIST=body.A;
load('js/island',s=>s.replace('  function voxels() {','  function voxels() { if(vox)return vox;').replace('  PP.isle = {','  PP.coveQA={start(id,m){S().dest=id;const b=voxStart(m,id);fillVox(b,null);vox=b.V;navC=null;navB=null;fp={q:{lv:1},keys:new Set(),p:null};return nav();},navFree,navPath,navLos,navH,blocked,surf,bodyHits,openWater,clearCast,waterAt,get fp(){return fp}}; PP.isle = {'));
const T=P.coveQA,C=P.COVE,world='metro',D=P.DEST,U=P.METRO3D,justLand=process.argv.includes('--land');
const o={season:process.argv.includes('--winter')?'winter':'summer',snow:process.argv.includes('--winter'),furn:[],finishes:{},deco:[]};
assert(C&&C.lanes.length>=12&&C.bridges.length>1);
if(justLand)Object.assign(U,{height:C.height,floor:C.floor,walkZ:C.walkZ});
else assert.equal(U.height,C.height,'仍沿用旧镇高程');
const m=justLand?C.build(new P.g3.Mesh(),o):D.build(world,o);
for(const field of ['p','n','c','m','w'])assert(m[field].every(Number.isFinite),'invalid '+field);
const start=D.spawn(world),home=[start.u,start.v],shape=new Map(),failures=[],report={season:o.season,land:justLand,triangles:m.p.length/9,stations:0,paths:0,feet:0,issues:failures};
T.start(world,m);T.fp.p=body.pet('cat');
const castEyes=Object.keys(body.P.FOLK_RIG.wear).map(kind=>body.pet(kind));
assert(castEyes.length>=45);report.casts=0;
let high=0,low=0;
function round(q){return q.map(n=>Number(n.toFixed(2)))}
function inspect(a){
  const [x,y]=a,z=T.navH(1,x,y),h=C.walkZ(x,y),clear=T.navFree(1,x,y);
  if(!clear||!Number.isFinite(z)||Math.abs(z-h)>1.025||T.blocked(x,y,z,7.8))return {at:round(a),z,h:+h.toFixed(3),clear};
  report.feet++;return null;
}
function pathTo(tag,a,b){
  const head=inspect(a),tail=inspect(b);report.paths++;
  const path=T.navPath(1,a,b),end=path?.at(-1);
  const d=Math.hypot(b[0]-a[0],b[1]-a[1]);
  if((!end&&d>.4)||end&&Math.hypot(b[0]-end[0],b[1]-end[1])>.6||tail||head)failures.push({tag,head,tail,end:end&&round(end)});
}
for(const s of C.homes){
  let lo=99,hi=-99;
  for(let x=-s.w;x<=s.w+.001;x+=.18)for(let y=-s.d;y<=s.d+.001;y+=.18){
    const z=C.floor(s.cx+s.dy*x+s.dx*y,s.cy-s.dx*x+s.dy*y);lo=Math.min(lo,z);hi=Math.max(hi,z);
  }
  if(hi>s.z+.031||lo<s.z-.075)failures.push({lot:s.id,z:s.z,lo,hi});
  high=Math.max(high,s.z);low=low?Math.min(low,s.z):s.z;report.stations++;
  const stop=!justLand&&(U.find(s.id)||P.QUARTER?.find?.(s.id))?.stand||s.foot.slice(0,2);
  pathTo(s.id,home,stop);pathTo('home-'+s.id,stop,home);
}
assert(high-low>10);
for(const [i,lane]of C.lanes.entries()){
  if(justLand&&i===10)continue;
  for(let j=1;j<lane.length;j++){
    const a=lane[j-1],b=lane[j],u=b[0]-a[0],v=b[1]-a[1];
    if(justLand&&(C.onPier(...a)||C.onPier(...b)))continue;
    const key=i+'/'+j;
    pathTo(key,a,b);
    const n=Math.max(1,Math.ceil(Math.hypot(u,v)*(justLand?6:105))),blocked=[];
    for(let k=0;k<=n;k++){
      const t=k/n,p=[a[0]+u*t,a[1]+v*t],q=inspect(p);
      if(q)blocked.push(q);
    }
    if(blocked.length)shape.set(key,{n:blocked.length,first:blocked[0],last:blocked.at(-1)});
  }
}
for(const [i,span] of C.bridges.entries()){
  const ends=[span.a.slice(0,2),span.b.slice(0,2)];
  for(const p of ends)pathTo('bridge-'+i,home,p);
  for(const side of [-.72,0,.72]){
    for(let j=0;j<=50;j++){
      const p=span.pt(span.len*j/50,side).slice(0,2),bad=inspect(p);
      if(bad){failures.push({bridge:i,side,bad});break}
    }
  }
}
for(const a of C.spots){
  if(justLand&&a.id==='landing')continue;
  const p=[a.u,a.v];pathTo(a.id,home,p);
  T.fp.q={u:a.u,v:a.v,z:T.navH(1,...p),lv:1};
  const water=T.openWater('metro',...a.aim,0,false,.32);
  for(const p of castEyes){
    T.fp.p=p;
    const cast=T.clearCast(...a.aim,0,false);report.casts++;
    if(!water||!cast)failures.push({spot:a.id,species:p.d.species,water,cast});
  }
}
T.fp.p=body.pet('cat');
if(!justLand){
  for(const s of [...U.extras,P.QUARTER.arch,...P.CRAFTYARDS.quays]){
    pathTo(s.id,home,s.stand);
    pathTo('return-'+s.id,s.stand,home);
  }
  if(shape.size)failures.push({roads:[...shape.keys()]});
  // 旧检查只对海床高度。再将三个鱼群的头、身、尾与实际墙脚、桥桩和船底比对。
  report.fish=report.reef=0;
  for(let tick=0;tick<2400;tick++){
    for(const p of U.fishPose(tick/10)){
      for(const s of [-.454,0,.38]){
        const x=p.u+Math.cos(p.yaw)*s*p.size,y=p.v+Math.sin(p.yaw)*s*p.size;
        if(T.bodyHits(x,y,p.z-.334,.681)){
          if(++report.reef<=3)failures.push({species:p.species,tick,x,y,z:p.z});
        }
        report.fish++;
      }
    }
  }
}
report.centerline=Object.fromEntries(shape);
console.log(JSON.stringify(report));
if(failures.length)process.exitCode=1;
