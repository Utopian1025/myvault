// 按实际角色的游泳碰撞体做三维连通性检查。只在隔离内存中构造岛屿，实机按键另见 test-wildlands.cjs swim。
// node scripts/test-shore-art-passages.cjs [证据目录] [sea,beach 或 all 加测湖与溪] [summer]
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {P,load,context}=require('./isolated-castle.cjs')();
require('./load-landscapes.cjs')(context);
for(const f of ['coffee3d','fishdex','aqua3d','angling','actorEquipment','folkFaces','folkRig','protagonist'])load('js/'+f);
load('art/walkableRooms');load('js/homeGrid');
load('js/island',src=>src.replace('  function voxels() {','  function voxels() { if(vox)return vox;')
  .replace('  PP.isle = {',`  PP.shoreQA={
    prepare(id,mesh){
      S().dest=id;
      const b=voxStart(mesh,id);fillVox(b,null);vox=b.V;navC=navB=null;
      fp={q:{lv:1},keys:new Set(),p:{d:{species:'cat'}}};
      return PP.DEST.B[id].wl-SWE+.35;
    },
    vx:VX,vz:VZ,waterAt,bodyHits,surf,
    start(u,v,z){
      Object.assign(fp.q,{u,v,z,lv:1});fp.keys.clear();fp.swim=true;fp.vz=0;
    },
    step(u,v,z){
      fp.keys.add('sink');
      // 升降每步的累加会在 -.2、-.4 水面留下浮点尾差。与实际 swimVertical 的精度一致，
      // 目标同高时仍要真正执行横游，再核对整个人体的位置和碰撞。
      if(Math.abs(fp.q.z-z)>1e-8)swimVertical(z);
      else {
        if(fp.q.z!==z)this.rounding=Math.max(this.rounding||0,Math.abs(fp.q.z-z));
        if(!swimStep(u,v))return false;
      }
      return fp.swim&&Math.hypot(fp.q.u-u,fp.q.v-v,fp.q.z-z)<.0001&&!bodyHits(u,v,z);
    },
    land(u,v){
      fp.keys.clear();
      return swimStep(u,v)&&!fp.swim&&!fp.under&&!blocked(fp.q.u,fp.q.v,fp.q.z,BODYH);
    }
  }; PP.isle = {`));
const D=P.DEST,T=P.shoreQA;
const sites=['sea','beach','lake','brook'];
const out=process.argv[2],ids=process.argv[3]==='all'?sites:(process.argv[3]||'sea,beach').split(',');
assert(ids.every(id=>sites.includes(id)));
const season=process.argv[4]||'summer';
assert(['spring','summer','autumn','winter'].includes(season));
function check(id){
  const step=T.vx,zstep=T.vz,N=Math.round(56/step),span=N*N,K=42*span;
  const top=T.prepare(id,D.build(id,{season,snow:season==='winter'}));
  const world=i=>(i+.5)*step-4;
  const position=i=>[world(i%N),world(Math.floor(i/N)%N),top-Math.floor(i/span)*zstep];
  // 海床以下、实心体素内部以及不可游水的地图区域都不是玩家能站立的候选。
  const open=new Uint8Array(K),distance=new Int32Array(K),back=new Int32Array(K);
  const queue=new Int32Array(K);
  let inputs=0,surface=0,swims=0,seen=0,head=0,blocked=0,far=0,exits=0;
  for(let j=0;j<span;j++){
    const [x,y]=position(j);
    if(!T.waterAt(x,y))continue;
    const bed=D.surfZ(id,x,y);
    for(let i=j,z=top;z>bed+.008&&i<K;z-=zstep,i+=span){
      inputs++;
      if(T.bodyHits(x,y,z)){blocked++;continue;}
      open[i]=1;swims++;
      if(i<span)surface++;
    }
  }
  // 以能够真的迈上岸的点为起点，不假设靠近沙滩就能落脚。
  const horizontal=[0,1,-1,N,-N],all=[...horizontal.slice(1),span,-span];
  const landing=new Int8Array(span);
  for(let i=0;i<span;i++){
    if(!open[i])continue;
    const [x,y]=position(i);
    for(const delta of horizontal){
      const j=i+delta;
      // swimStep 以水位、脚底和站立净空判断相邻落脚点。delta=0 覆盖原地上浮。
      // 同海平面起点的判断一致，相邻起点可以复用已检验的结果。
      if(!landing[j]){
        const [u,v]=position(j);
        T.start(x,y,top);
        landing[j]=T.land(u,v)?1:-1;
      }
      if(landing[j]<0)continue;
      queue[seen++]=i;distance[i]=1;back[i]=-j;exits++;
      break;
    }
  }
  // 每条边只跨一次体素分界。由于是轴向移动，两个端点都通过完整身体检查时不会跳过任何中间体素。
  while(head<seen){
    const i=queue[head++];
    if(distance[i]>distance[far])far=i;
    for(const delta of all){
      const j=i+delta;
      if(!open[j]||distance[j])continue;
      queue[seen++]=j;distance[j]=distance[i]+1;back[j]=i;
    }
  }
  // 体素只填岩柱的表面。被岩顶覆盖且没有入口的空腔与露天卡点分别计数。
  let noExit=0;
  const isolated=[],sky=[],cells=[];
  for(let i=0;i<K;i++)if(open[i]&&!distance[i]){
    if(i<span){
      noExit++;
      const [u,v]=position(i),g=T.surf(u,v,top+32);
      if(g.z<top+.09||!T.bodyHits(u,v,top,32))sky.push([u,v,g.z]);
      cells.push([u,v,g.z]);
    }
    if(isolated.length<4)isolated.push(position(i));
  }
  const route=[];
  for(let i=far;i>0;i=back[i])route.push(i);
  const result={id,season,inputs,blocked,swims,surface,exits,reached:seen,noExit,isolated,air:sky.length,samples:sky.slice(0,4),longest:route.length};
  console.log(JSON.stringify(result));
  assert(!sky.length,id+' 发现露天无出口点 '+JSON.stringify(result.samples));
  assert(exits>0&&surface>0&&route.length,id+' 无可用上岸点');
  T.start(...position(far));
  T.rounding=0;
  for(const i of route.slice(1))assert(T.step(...position(i)),id+' 游泳碰撞 '+position(i));
  result.rounding=T.rounding;
  const goal=position(-back[route.at(-1)]);
  assert(T.land(goal[0],goal[1]),id+' 上岸失败 '+goal);
  return {...result,route:route.map(position),goal:goal.slice(0,2),sky,cells};
}
const report=ids.map(check);
if(out){
  fs.mkdirSync(out,{recursive:true});
  fs.writeFileSync(path.join(out,'passages.json'),JSON.stringify(report,null,2));
}
