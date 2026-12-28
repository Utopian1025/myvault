// node scripts/test-wild-reach.cjs [all|academy,lake,…] [summer|winter]
// 实体碰撞和道路到案前的最后一段；逐帧检验模型曲面，不用截图中心假定爪尖已接触。
'use strict';
const assert=require('node:assert/strict');
const {P,load,context}=require('./isolated-castle.cjs')();
require('./load-landscapes.cjs')(context);
let clock=1000;
context.performance={now:()=>clock};
load('js/wildlands3d',src=>src.replace('  PP.WILDLANDS=Object.freeze(', '  PP.wildTools={benchActs,benchMoves}; PP.WILDLANDS=Object.freeze('));
for(const f of ['coffee3d','fishdex','aqua3d','angling'])load('js/'+f);
load('art/walkableRooms');load('js/homeGrid');load('js/bankGuide');
load('js/island',src=>src.replace('  function voxels() {','  function voxels() { if(vox)return vox;')
  .replace('  PP.isle = {',`  PP.reachQA={
    prepare(id,mesh){
      S().dest=id;
      const b=voxStart(mesh,id);fillVox(b,null);vox=b.V;navC=navB=null;
      fp={q:{lv:1},keys:new Set(),p:{}};
      return nav();
    },navPath,blocked,surf,navLos,fpPlan
  }; PP.isle = {`));
const T=P.reachQA,D=P.DEST,W=P.WILDLANDS;
const ids=(process.argv[2]&&process.argv[2]!=='all'?process.argv[2]:'academy,forest,jungle,savanna,desert,lake,beach,sea,mountain,snow,antarctic').split(',');
const season=process.argv[3]||'summer';
function prepare(id){
  const mesh=D.build(id,{season,snow:season==='winter',furn:[],finishes:{},deco:[]});
  T.prepare(id,mesh);
  const u=D.landmark(id).u,v=D.landmark(id).v,floor=D.workroom(id).b[2];
  const stand=(x,y)=>{
    const z=T.surf(u+x,v+y,floor+1.7).z;
    return !T.blocked(u+x,v+y,z,7.8)&&Math.abs(z-floor)<1.44?z:null;
  };
  const path=(x,y)=>T.fpPlan({u,v:v+.75,lv:1},u+x,v+y,1);
  return {mesh,u,v,floor,stand,path};
}

const vsub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
function distance(pt,p){
  let best=Infinity;
  const at=i=>[p[i]-pt[0],p[i+1]-pt[1],(p[i+2]-pt[2])*1.155/2.83];
  function edge(a,b){
    const ab=vsub(b,a),t=Math.max(0,Math.min(1,-dot(a,ab)/(dot(ab,ab)||1)));
    best=Math.min(best,Math.hypot(a[0]+ab[0]*t,a[1]+ab[1]*t,a[2]+ab[2]*t));
  }
  for(let j=0;j<p.length;j+=9){
    const A=at(j),B=at(j+3),C=at(j+6);
    if(A.some((v,k)=>Math.min(v,B[k],C[k])>best||Math.max(v,B[k],C[k])< -best))continue;
    const e=vsub(B,A),f=vsub(C,A);
    const a=dot(e,e),b=dot(e,f),c=dot(f,f),d=-dot(A,e),g=-dot(A,f),den=a*c-b*b;
    if(den>1e-18){
      const u=(c*d-b*g)/den,v=(a*g-b*d)/den;
      if(u>=0&&v>=0&&u+v<=1){
        best=Math.min(best,Math.hypot(...A.map((q,i)=>q+e[i]*u+f[i]*v)));
        continue;
      }
    }
    edge(A,B);edge(B,C);edge(C,A);
  }
  return best;
}
const failures=[];
let actions=0,frames=0,claws=0;
const check=(ok,code)=>{if(!ok&&!failures.includes(code))failures.push(code);};
for(const id of ids){
  const {u,v,floor,stand,path}=prepare(id);
  for(const key of Object.keys(P.wildTools.benchActs[id])){
    actions++;
    P.ROUTES={lesson:()=>({key})};
    const tag=id+'/'+key,at=W.stance(id),x=at.u-u,y=at.v-v,z=stand(x,y);
    const q={...at,z,lv:1},old={u,v:v+3.1,z,lv:1},far=W.approach(id,old);
    const arrive=path(x,y)?.at(-1);
    check(z!==null&&!!arrive&&Math.hypot(arrive.u-q.u,arrive.v-q.v)<.004,tag+' 末步不达');
    check(far&&far.learn&&!far.atBench&&far.u===q.u&&far.v===q.v,tag+' 门外误触发');
    check(!W.approach(id,q)&&W.approach(id,{...q,z:floor+7}),tag+' 站位误判');
    const addr=W.samplePlace(id,true);
    const fp={q,yaw:0,pitch:0,_hero:{at:[q.u,q.v,q.z],eyeWorld:[q.u,q.v,q.z+3.1]}};
    const settled=W.benchFacing(id,fp,true),fallback=W.benchFacing(id,{q},true);
    for(const prior of [[q.u+4,q.v,q.z],[q.u,q.v-.25,q.z],[q.u,q.v,q.z+.44]]){
      const yaw=W.benchFacing(id,{q,_hero:{at:prior,eyeWorld:[q.u+1,q.v-1,q.z+7]}},true);
      check(yaw.yaw===fallback.yaw&&yaw.pitch===fallback.pitch,tag+' 使用已经移位的旧眼点');
    }
    check(Math.abs(settled.pitch-fallback.pitch)>.025,tag+' 没有使用当前眼点');
    check(W.faceBench(id,fp)&&W.aimedAtBench(id,fp),tag+' 拾取错误');
    check(!W.aimedAtBench(id,{...fp,yaw:fp.yaw+Math.PI}),tag+' 背身触发');
    clock+=3900;const t0=clock,act=W.observe(id,key);
    check(act&&act.key===key&&W.samplePlace(id).u===addr.u,tag+' 教学顺序有误');
    let gap=0,reach=0,low=Infinity,high=-Infinity;
    for(let j=0;j<41;j++){
      frames++;clock=t0+2617*j/41;
      const hand=W.grasp(id,q);
      if(!hand){check(false,tag+' 缺失接触 '+j);continue;}
      check(!W.grasp(id,old),tag+' 隔空');
      check(j<11||j>35||hand.r>.999,tag+' 器具提前移动');
      check(j>=6||hand.r===0,tag+' 跃上脚踏前不应先拿起工具');
      if(hand.l>.02&&hand.r>.02){
        const [du,dv,dz]=vsub(hand.right,hand.left);
        check(Math.hypot(du,dv,dz*1.155/2.83)>.37,tag+' 双爪接触点重叠');
      }
      const m=new P.g3.Mesh();
      P.wildTools.benchMoves[id](m.at(u,v,floor),{a:[0,0,0],key:0},{t:clock*.001},false);
      check(m.p.every(Number.isFinite)&&m.n.every(Number.isFinite),tag+' 无效网格');
      for(const vec of [hand.right,hand.left].filter(Boolean)){
        claws++;const [a,b,h]=vec;
        low=Math.min(low,h-z);high=Math.max(high,h-z);
        reach=Math.max(reach,Math.hypot(q.u-a,q.v-b));
        gap=Math.max(gap,distance(vec,m.p));
      }
    }
    clock=t0+2618;
    check(!W.grasp(id,q),tag+' 结束未松手');
    check(reach<.987,tag+' 站位边界越界');
    check(gap<.071,tag+' 目标与实物距离');
    check(high<5&&low>1.66,tag+' 握持高度');
    console.log(tag,'reach',reach.toFixed(4),'surface',gap.toFixed(4),'height',low.toFixed(3),high.toFixed(3),'aim',(addr.z-z).toFixed(3));
  }
}
assert.equal(W.stance('coffee'),null);
assert.equal(W.samplePlace('metro'),null);
assert.deepEqual(failures,[]);
console.log('passed',season,ids.length,'sites',actions,'lessons',frames,'frames',claws,'contacts');
