// 维洛拉港南门。先扫一整轮真实巡路，再从十余个时刻起步，逐帧检查玩家走近时的视线与人物网格。
// 不写存档，不改行人或动物状态。实际地图选点与 GPU 拾取另见 test-resident-atlas.cjs。
'use strict';
const assert=require('node:assert/strict');
const noon=+new Date(2026,9,13,10,26);
class Clock extends Date {static now(){return noon;}}
const {P,context,load}=require('./isolated-castle.cjs')();
context.Date=Clock;
require('./load-landscapes.cjs')(context);
for(const name of ['coffee3d','fishdex','aqua3d','angling'])load('js/'+name);
load('art/walkableRooms');load('js/homeGrid');load('js/bankGuide');
// 用正式地形、体素和寻路算两段路。以前把看猫的站位当作看鸟终点，跨坡的七帧直线会跳过路口。
load('js/island',src=>src.replace('  function voxels() {','  function voxels() { if(vox)return vox;')
  .replace('  PP.isle = {',`  PP.civicQA={
    prepare(mesh){
      S().dest='metro';
      const b=voxStart(mesh,'metro');fillVox(b,null);vox=b.V;navC=navB=null;
      fp={q:{lv:1},keys:new Set(),p:{}};
      nav();
    },
    path(q,pk){
      fp.q={...q,z:PP.DEST.surfZ('metro',q.u,q.v),lv:1};
      fp.auto=null;watchWalk(pk);
      return fp.auto?.animal===pk&&fp.auto.pts;
    },
    speed:()=>RUN*.8*fpSpd(),
    speeds:SPDS,
    present(q,pts,i,animal){
      fp.q=q;
      fp.auto=i<pts.length?{pts,i,animal}:null;
    }
  }; PP.isle = {`));
const C=P.METRO3D,D=P.DEST,T=P.civicQA;
P.SPECIES||={};
P.PROTAGONIST||={eyeLevel:()=>4.75};
T.prepare(D.build('metro',{season:'summer',snow:false,furn:[],finishes:{},deco:[]}));
const start=D.spawn('metro'),animals=D.wildPositions('metro');
const clamp=x=>Math.max(0,Math.min(1,x));
const site=(q,a)=>{
  const d=Math.hypot(a.u-q.u,a.v-q.v);
  const u=a.u+(q.u-a.u)*4.67/d,v=a.v+(q.v-a.v)*4.67/d;
  return {u,v,z:C.walkZ(u,v)};
};
const catPath=T.path(start,animals[0].pk),cat=catPath.at(-1);
assert(Math.hypot(cat.u-23.521,cat.v-42.694)<.02,'请根据新测绘复查南门观察点');
const gullPath=T.path(cat,animals[1].pk),gull=gullPath.at(-1),perch=P.COVE.lookout(animals[1].pk);
assert(Math.hypot(gull.u-perch.u,gull.v-perch.v)<.02,'未到观鸟点');
assert(Math.hypot(gull.u-cat.u,gull.v-cat.v)>4,'观鸟点与看猫位置重叠');
const ray=(from,to,x,y)=>{
  const u=to.u-from.u,v=to.v-from.v;
  const k=clamp(((x-from.u)*u+(y-from.v)*v)/(u*u+v*v));
  return Math.hypot(x-from.u-k*u,y-from.v-k*v);
};
const eyes=animals.map((a,i)=>({pk:a.pk,name:a.species,start:i?cat:start,spot:i?gull:cat,path:i?gullPath:catPath,a,
  distance:Infinity,edge:Infinity,mesh:Infinity,checked:0,shown:0,blocked:0}));
const edge=eyes.map(s=>Array.from({length:16},(_,j)=>{
  const a=j*Math.PI/8;
  const target={u:s.a.u+1.46*Math.cos(a),v:s.a.v+.94*Math.sin(a)};
  const eye=P.COVE.lookout(s.pk)||site(s.start,target);
  const range=Math.hypot(eye.u-target.u,eye.v-target.v);
  assert(range>=3&&range<7.8,'动物活动边缘超出观察范围');
  return {target,eye};
}));
const hours=[5,6,7,8,9,10,15,16,17,18,19],times=[0,1.9,3.94,5.1,6.49,9.32,14.9,24.5,42.43,54.1,62.53,70.49,78.17];
let outside=0,fastest=0,minVisitor=Infinity;
for(const h of hours){
  for(let j=0;j<860;j++){
    const list=C.people(j*.125,h,null);
    assert.equal(list.filter(p=>p.pk===7419).length,1);
    for(const p of list){
      outside++;
      for(const [i,s] of eyes.entries()){
        const d=ray(s.spot,s.a,p.u,p.v);
        s.distance=Math.min(s.distance,d);
        if(d<.57)s.blocked++;
        for(const {target,eye} of edge[i])s.edge=Math.min(s.edge,ray(eye,target,p.u,p.v));
      }
    }
  }
}
function approach(s){
  const frames=[{...s.start,turn:0}];
  for(const [turn,point] of s.path.entries()){
    const from=frames.at(-1),du=point.u-from.u,dv=point.v-from.v;
    // 沿实际转角前行，保留第一段历史 7 帧，跨坡用游戏自动行走的步距。
    const steps=s.pk===7200?7:Math.hypot(du,dv)*30/T.speed();
    for(let i=1;i<=Math.ceil(steps);i++){
      const k=clamp(i/steps);
      frames.push({u:from.u+du*k,v:from.v+dv*k,turn});
    }
    if(s.pk!==7200)frames.push({...point,turn:turn+1});
  }
  return frames;
}
function check(s,t0,capture){
  let last;
  const path=approach(s),end=path.length-1;
  for(let j=0;j<=end+30;j++){
    const {u,v,turn}=path[Math.min(j,end)];
    const player={u,v,z:C.walkZ(u,v)},t=t0+j/30;
    T.present(player,s.path,j>=end?s.path.length:turn,s.pk);
    const list=C.people(t,10,player),p=list.find(p=>p.pk===7410);
    assert(p,'观察时人物消失');
    if(last)fastest=Math.max(fastest,Math.hypot(last.u-p.u,last.v-p.v));
    minVisitor=Math.min(minVisitor,Math.hypot(player.u-p.u,player.v-p.v));
    last=p;
    if(!capture||j<=end||(j-end+1)%6)continue;
    const m=new P.g3.Mesh();
    const captured=[];
    m.capturePet=(model,xyz,normals,pk)=>{
      if((pk>>5)===7410){
        captured.push(pk>>5);s.shown++;
        for(let i=0;i<xyz.length;i+=3){
          s.mesh=Math.min(s.mesh,ray(player,s.a,xyz[i],xyz[i+1]));
          s.checked++;
        }
      }
      return true;
    };
    C.dyn(m,{player,t});
    assert.equal(captured.length,1,'送货人必须带着信囊和拾取号');
  }
}
for(const s of eyes)for(const t0 of times)check(s,t0,true);
const sweep=process.argv.includes('--sweep')?340:0;
const speeds=sweep?T.speeds:[];
for(const speed of speeds){
  P.G.save.settings.fpSpeed=speed;
  for(let i=0;i<sweep;i++)check(eyes[1],i*.24,false);
}
const report={hours,times,sweep,speeds,outside,fastest,minVisitor,eyes};
console.log(JSON.stringify(report));
for(const s of eyes){
  assert(s.checked>10000&&s.shown===5*times.length);
  assert.equal(s.blocked,0,s.name+' 站位与人行路线相交');
  assert(s.mesh>.41&&s.edge>.87,s.name+' 未给人物衣袖和工具留出视线');
}
assert(fastest<.156&&minVisitor>1.23);
console.log('南门捎货、猫与海鸥观察视线通过');
