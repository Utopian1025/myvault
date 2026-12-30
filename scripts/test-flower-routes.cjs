// 四盆短行走线。离线生成真实花房与体素，沿相同物理步点检查脚、头和取消。
// node scripts/test-flower-routes.cjs 输出.json [--winter]
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {P,econ,load}=require('./isolated-castle.cjs')();
load('js/coffee3d');load('js/homePets');load('js/homeGrid');
const F=P.FORT,Z=F.Z,season=process.argv.includes('--winter')?'winter':'summer';
const mesh=F.build({season,snow:season==='winter',deco:[],furn:econ.layout,livePots:true,eco:{tree:1}});
function terrain(){
  const src=fs.readFileSync(path.join(__dirname,'../renderer/js/island.js'),'utf8').replace(/\r\n/g,'\n');
  const slice=(from,to)=>{
    const i=src.indexOf('  '+from),j=src.indexOf('\n  '+to,i+1);
    assert(i>=0&&j>i,'入口变动 '+from);return src.slice(i,j);
  };
  const fn=id=>slice('function '+id+'(','}').concat('\n  }');
  const decl=id=>{
    const line=src.match(new RegExp('  const '+id+' = [^\\n]+'));
    assert(line,'缺少 '+id);return line[0];
  };
  const parts=[
    'const PP=P,U=P.U,F=P.FORT,Z=F.Z,g3=P.g3,FURN=P.FURN,E=()=>econ,dirtyK=1;',
    'const destId=()=>null,area=()=>F.AREA;let fp,routeVox=null;',
    decl('VX'),decl('PH'),decl('ZK3'),decl('BODYC'),fn('voxStart'),fn('fillVox'),fn('clearColumns'),
    'const stageGrid=voxStart(model,null);fillVox(stageGrid,null);const V=stageGrid.V,voxels=()=>V;let bodyNow=BODYH;',
    'const fdrag=null,SLOTS=F.SLOTS;',slice('const furnObs =','const AREA ='),
    slice('const rampT =','// ---------- 位置'),decl('rampZ'),slice('const stepAt =','// ----'),fn('cliffFace'),fn('surf'),
    slice('let basketRevision','let bodyNow'),fn('blocked'),fn('fpStepTo'),fn('fpMove'),
    slice('function navCell(','// 脚底一小圈'),
    'const map={V,g:Z.map(()=>new Uint8Array(GN*GN)),h:Z.map(()=>new Float32Array(GN*GN))};',
    'const nav=()=>map,vox=V,voxB=null,meshes={main:{cpu:V.m}},fedit=false;let navC=map;',
    'for(let i=0;i<GN;i++)for(let j=0;j<GN;j++)navCell(F.AREA,map.g,map.h,1,i,j);',
    'const companions=P.HOME_PETS,CEN=F.CEN,S=()=>({}),bigMap=null,fpMenu=null,uiOpen=()=>false;',
    'const eyeAbove=()=>5.63,fpSpd=()=>1,potBegin=w=>{fp.begun=w;};PP.ui={toast(){}};',
    fn('restFloor'),fn('potFloor'),fn('potRoute'),fn('potHeld'),fn('approachWalk'),fn('potStep'),
    'return {blocked,surf,fpPlan,restFloor,potFloor,potRoute,potStep,set:f=>{fp=f;}};'
  ];
  return Function('P','econ','model',parts.join('\n'))(P,econ,mesh);
}
const T=terrain(),seed=[6.247671055115233,43.56899910876751];
const note={season,mesh:mesh.p.length/9,routes:[],fail:[],skipped:[],steps:0,detours:0,obstructions:0};
const owner={action:'fp'},poses=F.FIX.filter(p=>p.do==='pot');
econ.gh={pots:[null,null,null,null]};
const grid=(u,v)=>T.restFloor(u,v,1);
const line=[...Array(50)].map((_,j)=>Array.from({length:64},(_,i)=>{
  const x=4.16+.15625*i,y=39.7+.15625*j;
  if(poses.some(p=>Math.hypot(p.at[0]-x,p.at[1]-y)<.091))return 'O';
  if(Math.hypot(x-seed[0],y-seed[1])<.111)return '@';
  return grid(x,y)?'.':'#';
}).join(''));
note.grid=line;
const close=(a,b)=>Math.hypot(a.u-b.u,a.v-b.v);
function trial(raw,x,y,tag){
  const i=raw.i,lv=raw.lv,pr={...raw,at:[...raw.at,lv]},[u,v]=raw.at;
  const floor=T.surf(x,y,Z[lv]+1.061);
  if(!grid(x,y)||!F.inRoom(F.RM.green,x,y,-.12)||Math.hypot(x-u,y-v)>4.5)return;
  const q={u:x,v:y,z:floor.z,lv},f={q,p:owner,yaw:0,pitch:0,keys:new Set(),bob:0};
  T.set(f);
  const pts=T.potRoute(pr),record={tag,i,x,y,pts};
  if(!pts){
    record.path=T.fpPlan(q,u,v,lv);
    note.skipped.push(record);
    return;
  }
  if(pts.length>1)note.detours++;
  const setup=()=>f.auto={flower:{i,pr,owner,record:econ,item:null},pts,yaw:0,pitch:0,i:0};
  const states=[];
  setup();
  for(let k=0;k<390&&f.auto;k++){
    const before={...q};
    if(!T.potStep(1/60))break;
    note.steps++;
    if(close(before,q)>.118||!grid(q.u,q.v)||Math.abs(q.z-Z[lv])>.826||f.air)note.fail.push({tag:'越界',before,q:{...q}});
    if(k%5===0)states.push([q.u,q.v,q.z]);
  }
  if(!f.begun||f.begun.i!==i||Math.hypot(q.u-u,q.v-v)>.006)note.fail.push({...record,tag:'走停',q,states});
  note.routes.push(record);
  // 按任一移动键、换存档或换盆均不能把后续开始动作交回旧请求。
  for(const k of ['l','f','jump','换盆','换人']){
    Object.assign(q,{u:x,v:y,z:floor.z});setup();f.yaw=f.pitch=0;f.begun=null;
    if(k==='换盆')f.auto.flower.item={};
    else if(k==='换人')f.auto.flower.owner={};
    else f.keys.add(k);
    T.potStep(1/60);
    assert(!f.auto&&!f.begun&&q.u===x&&q.v===y,'中断后仍启动 '+k);
    f.keys.clear();note.obstructions++;
  }
}
trial(poses[0],...seed,'窗沿夹角');
for(const p of poses){
  const [x,y]=F.GPOTS[p.i],face=Math.atan2(p.at[1]-y,p.at[0]-x);
  for(const r of [1.4,1.61,1.9,2.3,2.946,3.48])for(let j=-14;j<=14;j++){
    const turn=face+j*.20943951;
    trial(p,x+r*Math.cos(turn),y+r*Math.sin(turn),'采样');
  }
}
// 另用八分之一格的独立泛洪，区分墙后完全封闭的点、脚下空心陶罐和主路上被漏掉的入口。
T.set({q:{z:.25}});
const near=new Set(),queue=[],key=(u,v)=>u+v*256;
for(const p of poses)queue.push(p.at.map(x=>Math.round(8*x)));
for(let j=0;j<queue.length;j++){
  const [u,v]=queue[j];
  for(const [du,dv] of [[1,0],[0,1],[-1,0],[0,-1]]){
    const x=u+du,y=v+dv,pk=key(x,y);
    if(x<36||x>134||y<315||y>397||near.has(pk)||!T.potFloor(x/8,y/8,1))continue;
    near.add(pk);queue.push([x,y]);
  }
}
for(const q of note.skipped){
  q.connected=false;
  for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){
    const x=Math.round(q.x*8)+i,y=Math.round(q.y*8)+j;
    if(!near.has(key(x,y)))continue;
    if(Array.from({length:8},(_,n)=>T.potFloor(q.x+(x/8-q.x)*(n+1)/8,q.y+(y/8-q.y)*(n+1)/8,1)).every(Boolean)){
      q.connected=true;
    }
  }
}
note.reachable=note.skipped.filter(q=>q.connected);
console.log('漏路',note.reachable.length,note.reachable.map(q=>[q.i,q.x.toFixed(3),q.y.toFixed(3)]));
if(process.argv[2])fs.writeFileSync(process.argv[2],JSON.stringify(note));
console.log(JSON.stringify({s:note.season,n:note.routes.length,detours:note.detours,steps:note.steps,skips:note.skipped.length,obstructions:note.obstructions,fail:note.fail.length}));
console.log(note.skipped[0],note.fail[0]);
if(note.fail.length||note.reachable.length||!note.detours||!poses.every(p=>note.routes.some(q=>q.i===p.i)))process.exitCode=1;
