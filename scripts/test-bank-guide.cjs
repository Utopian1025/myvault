// node scripts/test-bank-guide.cjs [证据目录] [jungle,desert,lake,beach,sea,metro,brook] [每类抽样数] [summer|winter]
// 默认跑 14 个模拟边界和历史难点。将每类抽样数设为 75 可另做水面、深度、礁缝与遮挡分层复查。
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {P,load,context}=require('./isolated-castle.cjs')();
require('./load-landscapes.cjs')(context);
P.PROTAGONIST=require('./shared-pose-fixture.cjs')().A;
for(const f of ['coffee3d','basinSurvey','fisheries','fishdex','aqua3d','angling'])load('js/'+f);
load('art/walkableRooms');load('js/homeGrid');load('js/bankGuide');
load('js/island',src=>src.replace('  function voxels() {','  function voxels() { if(vox)return vox;')
  .replace('  PP.isle = {',`  PP.guideQA={
    prepare(id,mesh){
      S().dest=id;
      const b=voxStart(mesh,id);fillVox(b,null);vox=b.V;navC=navB=null;
      fp={q:{lv:1},keys:new Set(),p:{d:{species:'cat'}}};
      return nav();
    },
    start([u,v,z]){Object.assign(fp.q,{u,v,z,lv:1});fp.keys.clear();fp.swim=true;fp.vz=0;},
    setSink(b){if(b)fp.keys.add('sink');else fp.keys.delete('sink');},
    get fp(){return fp;},swimStep,swimVertical,surf,navPath,navLos,gateAddress,
    standing(){const {u,v,z}=fp.q;return !fp.swim&&!fp.under&&!blocked(u,v,z,BODYH);}
  }; PP.isle = {`));
const D=P.DEST,T=P.guideQA;
const out=process.argv[2],size=Number(process.argv[4]||0),season=process.argv[5]||'summer';
assert(Number.isInteger(size)&&size>=0&&['summer','winter'].includes(season));
const ids=(process.argv[3]||'desert,metro,jungle,lake,beach,sea,brook').split(',');
function prepare(id,season='summer'){
  const map=T.prepare(id,D.build(id,{season,snow:season==='winter',furn:[],finishes:{},deco:[]}));
  const S=P.isle.fpDebug.bankServices(map),door=T.gateAddress().stand;
  return {S,door};
}

const gap=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
const point=(a,b,t)=>a.map((v,k)=>v+(b[k]-v)*t);
function drain(S,start,target) {
  const t0=performance.now(),it=P.BANKGUIDE.plan(start,S,target);
  let r,steps=0,peak=0;
  S.run(()=>{
    do {
      const t=performance.now();
      r=it.next();
      peak=Math.max(peak,performance.now()-t);
      assert(++steps<100000,'规划未终止');
    } while(!r.done);
  });
  return {route:r.value,steps,ms:performance.now()-t0,peak};
}

// 把静态薄墙、移动船只和浅水边界分开模拟，防止一条直线恰巧绕过测试点。
function synthetic() {
  let count=0;
  const no=()=>false;
  function fixture({wall=no,boat=no,shore=(x,y)=>x>=3&&Math.abs(y)<1,water=()=>true,dry=()=>true}={}) {
    const hit=(x,y,z)=>z< -3.2||wall(x,y,z);
    return {
      id:'test',waterZ:.4,run:f=>f(),dry,
      waterAt:(x,y)=>Math.abs(x)<=4&&Math.abs(y)<=3&&water(x,y),
      shoreAt:(x,y)=>shore(x,y)?{z:0,lv:1}:null,
      bodyHits:(x,y,z)=>hit(x,y,z)||boat(x,y,z),
      clear:(a,b)=>{
        const n=Math.ceil(gap(a,b)/.012);
        for(let i=0;i<=n;i++)if(hit(...point(a,b,n?i/n:0)))return false;
        return true;
      }
    };
  }
  function run(S,p=[0,0,0],target=null,exists=true) {
    count++;
    const {route}=drain(S,p,target);
    if(!exists){assert.equal(route,null);return;}
    assert(route);
    const {path,land}=route;
    assert(gap(path[0],p)<1e-9 && gap(path.at(-1),land)<=.074);
    assert(S.dry(...land)&&S.shoreAt(...land));
    for(let i=1;i<path.length;i++){
      const a=path[i-1],b=path[i],n=Math.ceil(gap(a,b)/.022);
      assert(S.clear(a,b));
      for(let k=1;k<=n;k++){
        const q=point(a,b,k/n);
        assert(S.waterAt(...q)&&!S.bodyHits(...q),'穿过墙、船体或无水边界 '+q);
      }
    }
    return route;
  }
  const plain=run(fixture(),[0,0,-2.5]);
  assert(gap(plain.path[1],[0,0,0])===0,'开阔处应先上浮');
  assert.equal(run(fixture({shore:()=>true})).path.length,1);
  for(const side of [-1,1]) {
    const q=run(fixture({shore:x=>Math.abs(x)>=2}),[0,0,0],[side*4,0]);
    assert(q.land[0]*side>=2,'对岸等距时应朝目标走');
  }
  const detour=(x,y)=>x>=1.1&&x<1.65&&Math.abs(y)<1.25;
  run(fixture({wall:detour}));
  run(fixture({boat:detour}));
  run(fixture({wall:(x,y,z)=>Math.abs(x)<1&&z> -1.5}),[0,0,-2.5]);
  const dive=run(fixture({wall:(x,y,z)=>x>.45&&x<1.4&&z> -1.5}));
  assert(dive.path.some(p=>p[2]< -1.4),'浅层封住时须能下潜绕行');
  const pass=run(fixture({shore:x=>x<=-.2||x>=3,dry:x=>x>=3}));
  assert(pass.land[0]>=3,'不能把独立礁台当岸');
  run(fixture({water:x=>x<1||x>1.5}),[0,0,0],null,false);
  run(fixture({dry:()=>false}),[0,0,0],null,false);
  run(fixture({wall:()=>true}),[0,0,0],null,false);
  run(fixture(),[NaN,0,0],null,false);
  run(fixture(),[0,0,1],null,false);
  return count;
}

// 旧版手动潜水的最深点，以及桥下、礁缝、入口和曾出现落地后断路的坐标。z 为脚底高度。
const fixed={
  jungle:[[13.625,23.625,-.6],[11.375,25.125,-.6],[-1.375,22.125,-1.35],[-1.125,22.625,-1.6]],
  desert:[[13.875,17.375,-.7],[13.375,17.125,-2.2],[12.625,15.125,-.95]],
  lake:[[21.88,19.94,-5.29],[18.125,19.625,-3.95],[21.875,22.875,-8.45],[24.375,25.375,-4.95]],
  beach:[[25.48,3.28,-2.439],[32.14534010599554,10.674371832270175,-.9955635920446366],[34.875,6.875,-1],[16.125,.125,-3.5],[22.125,-.875,-3.25],[37.125,6.375,0]],
  sea:[[9.473,7.17,-5.381],[1.125,9.375,-5.5],[7.875,8.875,-7],[20.375,6.875,-4.5]],
  metro:[[44.875,24.625,-.4],[45.875,25.625,-4.4],[44.875,19.375,-.4],[41.875,22.875,-5.15],[41.375,24.125,-3.4],[42.125,25.375,-3.9]],
  brook:[[22.625,22.625,-.4],[24.375,22.125,-11.9],[23.375,29.125,-.65],[22.125,30.125,-2.15]]
};

// 从露天且水深超过涉水线的水面向外遍历，避免把岩石和地壳的密闭中空部分误报成可达泳姿。
function survey(id,S) {
  const N=224,span=N*N,cells=span*53,top=S.waterZ-.4;
  const state=new Uint8Array(cells),sources=new Uint8Array(span),queue=new Int32Array(cells);
  let count=0,read=0,maxDepth=0;
  const pos=k=>[(k%N+.5)*.25-4,(Math.floor(k/N)%N+.5)*.25-4,top-.25*Math.floor(k/span)];
  S.run(()=>{
    for(let i=0;i<span;i++) {
      const p=pos(i),[u,v]=p;
      if(!S.waterAt(u,v))continue;
      const bed=D.surfZ(id,u,v);
      for(let j=i,z=top;j<cells && z>bed+.008;j+=span,z-=.25){
        if(!S.bodyHits(u,v,z))state[j]=1;
      }
      if(!state[i] || T.surf(u,v,top+36).z>=S.waterZ-.55)continue;
      state[i]=2;sources[i]=1;queue[count++]=i;
    }
    const neighbors=[1,-1,N,-N,span,-span];
    for(;read<count;read++) {
      const i=queue[read];
      for(const delta of neighbors) {
        const j=i+delta;
        if(state[j]!==1)continue;
        // 候选轴向移动只有一格。用正式体素和船体再检验一次。
        const a=pos(i),b=pos(j);
        if(!S.clear(a,b))continue;
        if(id==='metro'&&S.bodyHits((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2))continue;
        state[j]=2;queue[count++]=j;
      }
    }
  });
  const surface=[],deep=[],roof=[],tight=[],under=[];
  for(let i=0;i<count;i++){
    const k=queue[i];
    if(Math.floor(k/span)>maxDepth)maxDepth=Math.floor(k/span);
    if(k<span)surface.push(k);
    else{
      if(state[k-span]!==2)roof.push(k);
      if(k>=12*span)deep.push(k);
      if(!sources[k%span])under.push(k);
    }
    if((state[k-1]===2)+(state[k+1]===2)+(state[k+N]===2)+(state[k-N]===2)<=2)tight.push(k);
  }
  return {
    counts:{exposed:sources.reduce((a,b)=>a+b,0),reachable:count,maxDepth:maxDepth*.25+.4,
      surface:surface.length,roof:roof.length,deep:deep.length,tight:tight.length,under:under.length},
    pos,groups:{surface,deep,tight,roof,under}
  };
}

function pick(seq,n) {
  const count=Math.min(seq.length,n);
  return Array.from({length:count},(_,i)=>seq[Math.floor((i+.5)*seq.length/count)]);
}
function samples(id,S,n) {
  const {counts,groups,pos}=survey(id,S),cases=[],seen=new Set();
  for(const [kind,arr]of Object.entries(groups)){
    for(const k of pick(arr,n)){
      if(seen.has(k))continue;
      seen.add(k);cases.push({kind,start:pos(k)});
    }
  }
  return {counts,cases};
}

// 直接回放正式的水平、升降、最后一划和站立判定。中途经过浅滩时保留泳姿。
function replay(S,start,route,goal,index) {
  const {path:p,land}=route;
  assert(p.length&&gap(p[0],start)<1e-8);
  let strokes=0,length=0;
  S.run(()=>{
    T.start(start);
    T.setSink(true);
    for(let i=1;i<p.length;i++){
      const a=p[i-1],b=p[i],d=gap(a,b),vertical=b[2]!==a[2];
      assert(d>0 && (!vertical || a[0]===b[0]&&a[1]===b[1]));
      assert(S.clear(a,b),'航线切入体素 '+a+' 到 '+b);
      length+=d;
      const stride=[.073,.059,.047][(index+i)%3],n=Math.ceil(d/stride);
      for(let j=1;j<=n;j++){
        const q=point(a,b,j/n);
        if(vertical)T.swimVertical(q[2]);
        else assert(T.swimStep(q[0],q[1]),'划水碰撞 '+q);
        const {u,v,z}=T.fp.q;
        assert(T.fp.swim&&gap([u,v,z],q)<.0001&&S.waterAt(u,v)&&!S.bodyHits(u,v,z),'游动偏移或卡住 '+q);
        strokes++;
      }
    }
    T.setSink(false);
    const a=T.fp.q;
    assert(Math.hypot(a.u-land[0],a.v-land[1])<=.074,'最后一步跨得太远');
    assert(T.swimStep(land[0],land[1])&&T.standing()&&Math.abs(T.fp.q.z-land[2])<.001&&S.dry(...land),'无法站上连通岸 '+land);
  });
  const walk=T.navPath(1,land.slice(0,2),goal),end=walk?.at(-1);
  assert(end&&Math.hypot(end[0]-goal[0],end[1]-goal[1])<.001,'上岸后接不到步行目的地 '+land+' 到 '+goal);
  assert(T.navLos(1,land,walk[0]),'上岸第一步不通 '+land+' 到 '+walk[0]);
  return {strokes,length,walkSegments:walk.length,first:walk[0],end};
}

function percentile(rows,k,p) {
  const a=rows.map(row=>row[k]).sort((x,y)=>x-y);
  return +a[Math.min(a.length-1,Math.floor(p*a.length))].toFixed(3);
}
const summary={season,size,synthetic:synthetic(),scenes:[]},issues=[];
for(const id of ids) {
  assert(Object.hasOwn(fixed,id));
  const {S,door}=prepare(id,season);
  const banks=P.ANGLING.bankList(id);
  assert(banks.length&&S&&S.id===id);
  const {counts,cases}=size ? samples(id,S,size) : {cases:[]};
  const focus=fixed[id].map(start=>({kind:'fixed',start}));
  while(focus.length<2+banks.length)focus.push(focus[0]);
  const rows=[];
  for(const [i,{start,kind}] of [...cases,...focus].entries()) {
    const j=i-cases.length;
    const choice=j<0 ? i%3 : Math.min(j,2);
    const bank=choice===2 ? banks[(j<0?Math.floor(i/3):j-2)%banks.length] : null;
    const goal=bank ? bank.stand||[bank.u,bank.v] : door;
    const row={start,kind,goal,mode:bank?bank.name:choice?'gate':'near'};
    try {
      const {route,steps,ms,peak}=drain(S,start,choice?goal:null);
      assert(route,'没有找到岸');
      Object.assign(row,{route,steps,ms,peak},replay(S,start,route,goal,i));
      rows.push(row);
    } catch(e) {
      issues.push({id,...row,error:e.message});
    }
  }
  const scene={id,counts,cases:cases.length,fixed:focus.length,success:rows.length,failed:cases.length+focus.length-rows.length,
    fishing:rows.filter(r=>r.mode!=='near'&&r.mode!=='gate').length,strokes:rows.reduce((sum,r)=>sum+r.strokes,0)};
  if(rows.length) {
    scene.ms=[.5,.95,1].map(p=>percentile(rows,'ms',p));
    scene.slowestStepMs=[.5,.95,1].map(p=>percentile(rows,'peak',p));
  }
  summary.scenes.push(scene);
  console.log(JSON.stringify(scene));
  if(out){
    fs.mkdirSync(out,{recursive:true});
    fs.writeFileSync(path.join(out,id+'.json'),JSON.stringify(rows));
  }
}
if(out)fs.writeFileSync(path.join(out,'summary.json'),JSON.stringify({...summary,issues},null,2));
assert.equal(issues.length,0,JSON.stringify(issues.slice(0,5)));
console.log('通过',summary.synthetic,'个模拟边界、',summary.scenes.reduce((sum,r)=>sum+r.success,0),'条实际地形路线');
