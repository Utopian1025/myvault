// node scripts/test-home-forage.cjs [证据目录] [--dense]
// 用正式房屋、真实水床、体素、地表和背包验收。只创建内存档，不触碰安装目录或用户配置。
'use strict';require('node:os').setPriority(16);
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {P,econ:e,load,context}=require('./isolated-castle.cjs')(),D=P.FURN,C=P.CITY,M=P.g3.MAT;
context.setTimeout=()=>{};
for(const n of ['coffee3d','fishdex','aqua3d','angling','souvenir','ecology','homeGrid'])load('js/'+n);
load('js/ravine');
load('js/fort',src=>src.replace('  PP.FORT = {','  PP.artQA={groundClear,gardenBounds,wallProfile,roundRoom,orchardCanopy,plants,coppiceStump,adds,ecoFeats,ecoDyn,pondBrood,tree,traceBeds,herbs}; PP.FORT = {'));
const F=P.FORT,H=P.artQA,{K,face,touches,detached}=require('./surface-contact.cjs');
P.G.save.econ=e;e.welcomed=1;P.save={soon(){}};load('js/econ');load('js/craft');
load('js/island',src=>src.replace('  function voxels() {','  function voxels() { if(vox)return vox;')
  .replace('  PP.isle = {',`  PP.foraging={
    measure(mesh){
      const b=voxStart(mesh,null);fillVox(b,null);
      vox=b.V;meshes.main={cpu:mesh};navB=navC=voxB=null;
      return vox;
    },
    surf,blocked,extraObs,body:BODYH
  }; PP.isle = {`));
const Q=P.foraging,E=P.ECO,s=E.st(),opts={season:'spring',t:100,water:1,snow:false,furn:e.layout},out=(...args)=>console.log(...args.map(q=>JSON.stringify(q,(k,v)=>typeof v==='number'?+v.toFixed(4):v)));

const directory=process.argv.slice(2).find(x=>!x.startsWith('--')),dense=process.argv.includes('--dense');
const report={dense};
const check=(ok,context)=>assert(ok,JSON.stringify(context));
const snap=()=>JSON.parse(JSON.stringify(E.snap()));
const keys=['shoot','lichen','drift','track','fronds','nestling'];
function migration(){
  const old=['birdhouse','bunting','lanterns','swing','bridge2','treehut'];
  const dates=[187775,207645,417880,688314,778365,1111245],r=1234;
  s.rs=r;s.gd=3016;
  s.add=Object.fromEntries(old.map((k,i)=>[k,dates[i]]));
  s.log=[{msg:'码头到栈道拉起了一串彩旗',t:207645},{msg:'神树的大枝上搭起了一座小小的观鸟屋',t:1111245}];
  assert.deepEqual(Object.keys(E.st().add),keys);
  assert.equal(s.rs,r);assert.equal(s.gd,3016);
  for(let i=0;i<6;i++)assert.equal(s.add[keys[i]],dates[i]);
  const raw=JSON.stringify(s.log),view=E.html();
  assert(!/神树|鸟屋|码头到栈道拉起|石灯笼|秋千|水城|古城/.test(view));
  assert(view.includes('衔着草茎')&&view.includes('地衣'));
  assert.equal(JSON.stringify(s.log),raw);
  s.add={track:dates[3],swing:dates[3]+1,unknown:42};
  assert.deepEqual(E.st().add,{track:dates[3],unknown:42});
  s.add={};s.log=[];
  let count=0;
  for(const [years,k,msg] of E.ADDS){
    s.gd=years*E.YEAR_GD-.0001;
    const t=Date.UTC(2026,6,1)+count*14400000;
    s.last=t;s.nextEventsFrom=t;
    E.advance(t+3600000,true);
    assert.equal(Object.keys(s.add).length,++count);
    assert(s.add[k]>=t&&s.add[k]<=t+3600000);
    assert(s.log.some(q=>q.msg===msg));
  }
  const saved=JSON.stringify(s.add);
  assert.deepEqual(snap().add,keys.slice().sort());assert.equal(JSON.stringify(s.add),saved);
  report.migration={times:dates,unlocks:JSON.parse(saved)};
}


function lands(world){
  Q.measure(world);
  const width=252,step=.25,off=-6,at=x=>off+x*step,idx=(x,y)=>Math.round((y-off)/step)*width+Math.round((x-off)/step);
  const map=new Uint8Array(width*width),h=new Float32Array(width*width);let solid=0,flat=0;
  for(let i=0;i<map.length;i++){
    const x=at(i%width),y=at(Math.floor(i/width));
    if(!C.inBasin(x,y,.3)||C.inPond(x,y,.56))continue;
    const f=Q.surf(x,y,1.65);
    if(!f||f.z<-.54||Q.blocked(x,y,f.z,Q.body))continue;
    flat+=Math.abs(f.z)<.15?1:0;solid++;h[i]=f.z;
    map[i]=1;
  }
  const starts=[];
  for(let k=0;k<map.length;k++)if(map[k]===1){
    const key=starts.length+2,Q=[k];map[k]=key;
    for(let j=0;j<Q.length;j++)for(const n of [Q[j]-width,Q[j]+width,Q[j]-1,Q[j]+1]){
      if(map[n]===1&&Math.abs(h[n]-h[Q[j]])<=.78){Q.push(n); map[n]=key;}
    }
    starts.push({key,n:Q.length,start:[at(k%width),at(Math.floor(k/width))]});
    if(starts.length===251)throw Error('grid fragments');
  }
  starts.sort((a,b)=>b.n-a.n);
  const key=starts[0].key;
  return {map,key,h,width,step,off,at,idx,starts,solid,flat};
}

function nestContact(o){
 const nest=new P.g3.Mesh(),wall=new P.g3.Mesh(),r=F.RM.laundry;
 H.adds(nest,{...o,eco:{add:['nestling']}});H.roundRoom(wall,r,null,o);
 let contacts=0,low=Infinity,high=-Infinity,points=[];
 const faces=(mesh,filter)=>{const p=mesh.p,Q=[];for(let i=0;i<p.length;i+=9){
   const f=face(p,i);if(filter(f))Q.push(f);
 }return Q};
 const N=faces(nest,()=>true),extrema=(k,l)=>Math[l](...N.map(f=>f[k]));
 const [x,X,y,Y,z,Z]=['x','X','y','Y','z','Z'].map(k=>extrema(k,k.toLowerCase()===k?'min':'max'));
 const near=faces(wall,f=>f.x<=X&&f.X>=x&&f.y<=Y&&f.Y>=y&&f.z<=Z&&f.Z>=z);
 for(const f of N)for(const g of near)if(f.x<=g.X&&f.X>=g.x&&f.y<=g.Y&&f.Y>=g.y&&f.z<=g.Z&&f.Z>=g.z&&touches(f,g,.0005)){
   contacts++;low=Math.min(low,f.i);high=Math.max(high,f.i);
   if(points.length<4)points.push([f.i,g.i,wall.m[3*g.i]]);
 }
 const airborne=detached(nest.p.map((v,i)=>i%3===2?v-z*K:v),.006);
 return {n:N.length,contacts,low,high,points,airborne:airborne.slice(0,3)};
}
const items={meteor:'starstone',fruit:'treefruit',hive:'honeyjar',fairy:'mushroom',wild:'berry'};
const stale=[[24,24],[23.253,5.838],[99,99],[-22,12],[12,10],[3,24],[36,33]];
function setPieces(seed){
  return ['hive','fruit','kite','meteor','wild','fairy','wild','wild','wild','wild','ducks'].map((k,i)=>{
    const id=seed*31+i,j=i===4?0:i-5,sp=k==='wild'?['berry','sun','poppy','daisy','dandelion'][j]:undefined;
    const [u,v]=stale[(seed+i)%stale.length],gi=k==='hive'||k==='kite'?39:undefined;
    return {k,id,gi,n:k==='fruit'?6:k==='ducks'?5:k==='fairy'||k==='wild'?4:1,u,v,
      item:k==='wild'&&i!==4?undefined:items[k],sp,r:sp?(i%2?.6:2.6):undefined};
  });
}
function markMeshes(){
  const data={};
  for(const key of keys){
    const m=new P.g3.Mesh();H.adds(m,{...opts,eco:{add:[key]}});
    assert(m.p.length&&m.p.every(Number.isFinite),key+' 没有真实网格');
    const lower=m.p.map((v,i)=>i%3===2?v-C.GT:v);
    if(key!=='nestling')assert.deepEqual(detached(lower,.02),[],key+' 离地');
    data[key]=m.p.length/9;
  }
  report.marks=data;
  report.nest=[nestContact(opts),nestContact({...opts,snow:true,season:'winter'})];
  const [occupied,empty]=report.nest;
  assert(occupied.contacts>0&&empty.contacts>0&&occupied.n>empty.n&&occupied.high<empty.n,'巢或归燕碰撞');
  for(const n of report.nest)assert.deepEqual(n.airborne,[]);
}
function getPosition(p,ground){
  const {idx,key,map,h,step}=ground,index=idx(p.u,p.v);
  if(map[index]===key&&Math.abs(h[index]-p.z)<1.03)return [p.u,p.v,h[index],0];
  let dist=Infinity,position;
  for(let a=-5;a<=5;a++)for(let b=-5;b<=5;b++){
    const d=Math.hypot(a,b)*step;
    if(d>1.24||d>=dist)continue;
    const x=p.u+a*step,y=p.v+b*step,index=idx(x,y);
    if(map[index]!==key||Math.abs(h[index]-p.z)>1.03)continue;
    position=[x,y,h[index],d];dist=d;
  }
  return position;
}
function oldDropRuns(ground,seed,many=false){
  const samples=[];
  s.feat=setPieces(seed);
  const copy=JSON.stringify(s.feat),prev=s.rs;
  const a=snap();
  assert.deepEqual(a,snap());assert.equal(s.rs,prev);assert.equal(JSON.stringify(s.feat),copy);
  assert.equal(a.feat.length,10);
  const byID=Object.fromEntries(a.feat.map(p=>[p.id,p]));
  for(const p of a.feat){
    const {u,v,z,k}=p;
    assert.equal(z,C.GT);check(C.inBasin(u,v,p.r)&&!C.inPond(u,v,.43)&&!C.inSpring(u,v),p);
    check(!F.ROOMS.some(q=>q.lv===1&&F.inRoom(q,u,v,-p.r)),p);
    check(!C.FLAT.some(([x,y,X,Y])=>u>x&&u<X&&v>y&&v<Y),p);
    if(['hive','fruit','kite'].includes(k)){
      const [x,y]=F.groveSites().find(t=>t[4]===-1);
      check(Math.hypot(x-u,y-v)<=2.16,p);
    }
    if(!many){
      const m=new P.g3.Mesh();H.ecoFeats(m,{...opts,eco:{feat:[p]}});
      if(k!=='kite')assert(m.p.length);
      const detachedParts=detached(m.p.map((v,i)=>i%3===2?v-z:v),.016);
      assert.deepEqual(detachedParts,[],k+' 有与地物分离的部件');
    }
    if(!p.ripe)continue;
    const touch=getPosition(p,ground);check(!!touch,p);
    samples.push({p,touch});
  }
  const before=JSON.stringify(s.feat),bag=JSON.stringify(e.bag);
  for(const {p} of samples){
    assert.equal(E.nearPick(p.u,p.v,p.z+15),null);
    assert.equal(E.nearPick(p.u,p.v,p.z-18),null);
    assert.equal(E.nearPick(p.u,p.v),null);
  }
  assert.equal(JSON.stringify(s.feat),before);assert.equal(JSON.stringify(e.bag),bag);
  for(const {p,touch} of samples){
    const item=items[p.k],n=p.n,have=P.econ.count(item);
    if(!many){
      e.bag[item]=Number.MAX_SAFE_INTEGER;
      const active=JSON.stringify(s.feat);
      assert.equal(E.nearPick(...touch),null);
      assert.equal(JSON.stringify(s.feat),active);assert.equal(P.econ.count(item),Number.MAX_SAFE_INTEGER);
      if(!have)delete e.bag[item];else e.bag[item]=have;
    }
    const msg=E.nearPick(...touch);
    check(msg&&P.econ.count(item)===have+n,{seed,p,msg,have,after:P.econ.count(item)});
    // 所有其它可捡的位置均要保留，不能随着列表下标改变而跳走。
    for(const q of E.placeFeats()){
      const old=byID[q.id];
      check(old.u===q.u&&old.v===q.v,{old,q});
    }
  }
  assert(!s.feat.some(q=>q.item),'有奖励残留');
  const amounts=JSON.stringify(e.bag);
  s.feat=JSON.parse(JSON.stringify(s.feat));
  for(const {touch} of samples)assert.equal(E.nearPick(...touch),null);
  assert.equal(JSON.stringify(e.bag),amounts);
  return samples;
}
function forageTrial(){
  s.feat=setPieces(0);
  for(const g of s.grove){g.on=true;g.age=60;g.hk=1.21;}
  const env=snap();env.bloom=true;env.scars=6;
  const world=F.build({...opts,eco:env}),ground=lands(world);
  markMeshes();
  assert.equal(F.groveSites().length,3);
  const samples=oldDropRuns(ground,0);let worst=Math.max(...samples.map(q=>q.touch[3]));
  const seeds=dense?256:24;
  for(let j=1;j<seeds;j++){
    const s=oldDropRuns(ground,j,true);worst=Math.max(worst,...s.map(q=>q.touch[3]));
  }
  report.foraging={trees:F.groveSites(),paths:ground.starts.slice(0,3),mesh:world.p.length/9,
    seeds,picked:seeds*samples.length,items:e.bag,maxApproach:worst,samples};
}

function flockProbe(mode='quiet',fps=30,speed=1,seconds=60){
 const group={n:5},n=seconds*fps;let prior,margin=Infinity,pad=Infinity,separate=Infinity,near=Infinity,buoy=Infinity,step=0,rate=0,turn=0,worst=null,shallow=Infinity;
 for(let i=0;i<n;i++){
  const t=i/fps,a=t*.464*speed;
  const state={};
  if(mode==='swimmer')state.eye=[25+.1*Math.cos(a)+3.031*Math.sin(1.38*a),4.194+2.284*Math.sin(a*.652),C.WL+.59];
  if(mode==='angler')state.bob={u:23.253,v:5.838};
  if(mode==='drift')state.bob={u:25.163+2.097*Math.cos(a),v:4.214+1.285*Math.sin(a)};
  const q=H.pondBrood(group,state,t);
  if(mode==='quiet'&&i%(fps*3)===0)checkSwimmerMesh(group,t);
  for(let j=0;j<q.length;j++){
    const p=q[j],dist=(x,y)=>Math.hypot(p.u-x,p.v-y)-p.r;
    margin=Math.min(margin,-C.shoreDist(p.u,p.v)-p.r);
    shallow=Math.min(shallow,C.WL-C.groundZ(p.u,p.v));
    if(state.eye)near=Math.min(near,dist(...state.eye));
    if(state.bob)buoy=Math.min(buoy,dist(state.bob.u,state.bob.v));
    for(const [x,y] of C.FROG_PADS)pad=Math.min(pad,dist(x,y)-.583);
    for(let h=0;h<j;h++)separate=Math.min(separate,dist(q[h].u,q[h].v)-q[h].r);
    if(prior){
      const d=Math.hypot(p.u-prior[j].u,p.v-prior[j].v);
      if(d>step){step=d;worst=[i,j,p.u,p.v];}
      turn=Math.max(turn,Math.abs(p.yaw-prior[j].yaw));
      rate=Math.max(rate,d*fps);
    }
  }
  prior=q;
 }
 return {mode,speed,fps,n,poses:n*5,margin,pad,separate,near,buoy,shallow,step,rate,turn,worst};
}
function checkSwimmerMesh(group,t){
  // 量原模型的足迹，白天、夜晚和上帝视角都使用同一个水位。
  for(const near of [true,false]){
    const m=new P.g3.Mesh(),o={schoolGPU:true,eye:near?[25,5,.4]:null};
    H.ecoDyn(m,o,t);
    check(m.school?.length===5,{t,school:m.school?.length});
    for(const f of m.school){
      const mesh=new P.g3.Mesh();
      P.AQUA.put(mesh,f.id,f.u,f.v,f.z,f.yaw,f.len,f.pose);
      let z0=Infinity,z1=-Infinity,r=0;
      for(let j=0;j<mesh.p.length;j+=3){
        const x=mesh.p[j],y=mesh.p[j+1],z=mesh.p[j+2];
        z0=Math.min(z0,z);z1=Math.max(z1,z);r=Math.max(r,Math.hypot(x-f.u,y-f.v));
      }
      check(z0<C.WL-.036&&z0>C.WL-.372&&z1>C.WL+.319&&r<f.len*.509&&C.inPond(f.u,f.v,-r),{z0,z1,r,body:f.id});
      report.meshBirds+=mesh.p.length/3;
    }
  }
}
function duckTrial(){
  report.meshBirds=0;s.feat=[{k:'ducks',n:5}];const data=[];
  for(const mode of ['quiet','angler','drift'])data.push(flockProbe(mode));
  for(const fps of dense?[24,30,60]:[30])for(const k of [1,2,4])data.push(flockProbe('swimmer',fps,k,50));
  for(const q of data){
    check(q.margin>.27&&q.pad>0&&q.separate>.014&&q.near>.497&&q.buoy>.169&&q.shallow>3.3,q);
    check(q.turn<=4.201/q.fps,q);
    check(q.rate<=(q.mode==='quiet'||q.mode==='angler'?.497:q.mode==='drift'?3.37:8.54),q);
  }
  report.ducks=data;
}
migration();forageTrial();duckTrial();
if(directory){
  fs.mkdirSync(directory,{recursive:true});
  fs.writeFileSync(path.join(directory,'home-forage.json'),JSON.stringify(report,null,2)+'\n');
}
out('PASS',{growth:report.marks,picked:report.foraging.picked,seeds:report.foraging.seeds,
    maxApproach:report.foraging.maxApproach,poses:report.ducks.reduce((n,q)=>n+q.poses,0),vertices:report.meshBirds});
