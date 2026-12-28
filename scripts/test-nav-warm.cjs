// node scripts/test-nav-warm.cjs [summer|winter] [repeats]
// 游戏在按 F 当帧接管碰撞切片，不能留一份死任务令 mapGoal 一直等待。
// 用与实走相同的维洛拉地址量寻路时间。这里只测地形、体素和导航，完整帧间隔另见 test-civic-cadence。
'use strict';
const assert=require('node:assert/strict');
const {P,context,load}=require('./isolated-castle.cjs')();
require('./load-landscapes.cjs')(context);
for(const n of ['coffee3d','fishdex','aqua3d','angling'])load('js/'+n);
load('art/walkableRooms');load('js/homeGrid');
load('js/island',src=>src.replace('  function scene() {','  function scene() { return PP.mesh;').replace('  PP.isle = {',`
  PP.testRoad={
    start(id,m){
      PP.mesh={cpu:m};S().dest=id;vox=null;voxB=null;navC=null;navB=null;
      fp={q:{lv:1},keys:new Set(),p:{},mapGoal:{id}};
    },
    warm,voxels,navReady,navPath,navLos,navH,nav,blocked,
    same(){return voxB?.m===PP.mesh.cpu;},
    brush(){return voxB;},clearEdges(){navC.edges=null;}
  };
  PP.isle = {`));
const Q=P.testRoad,D=P.DEST,C=P.METRO3D;
const season=process.argv[2]||'summer',times=Number(process.argv[3]||3);
const stages={season};
for(const id of ['garden','metro']){
  const m=D.build(id,{season,snow:season==='winter',furn:[],finishes:{},deco:[]});
  let tick=0;
  const slice=()=>{context.performance={now:()=>{tick+=3;return tick;}};Q.warm();context.performance=performance;};
  Q.start(id,m);
  slice();
  assert(Q.same()&&Q.brush().t>0&&!Q.brush().res,'需要在网格预热过程中插入第一人称');
  const cursor=Q.brush().t,first=Q.brush().V;
  const map=Q.navReady(null);
  assert(map&&Q.brush()===null,'残留后台任务，导航会挂起');
  assert.equal(map.V===first,true,'第一人称没有复用同一网格');
  const v=Q.voxels();
  assert(v.m===m&&v.dest===id);
  if(id==='garden'){
    // 生成中切走、原地长成、取消布置回到旧版本，都不能继续消费另一张图的进度。
    const other={...m};Q.start(id,other);slice();
    P.mesh.cpu=m;slice();
    assert(Q.same(),'场景已变化但仍保留旧任务');
    const resident=Q.voxels();
    assert(resident.m===m&&Q.brush()===null);
    assert.equal(Buffer.compare(Buffer.from(v.g.buffer),Buffer.from(resident.g.buffer)),0);
    context.performance={now:()=>{tick+=3;return tick;}};
    P.mesh.cpu=other;
    Q.voxels();
    assert(Q.same());
    P.mesh.cpu=m;
    assert(Q.voxels()===resident&&!Q.brush(),'恢复原场景时仍在等另一版切片');
    context.performance=performance;
    stages[id]={cursor,lattice:v.g.length};
    continue;
  }
  const targets=[C.sites[0],C.sites[1],C.sites[3],C.sites[2],C.sites[5],C.extras[1],C.sites[4],
    C.spots[1],C.extras[0],C.spots[0],C.spots[2],{id:'home',u:24,v:44.5}];
  const paths=[],laps=[];
  for(let lap=0;lap<times;lap++){
    Q.clearEdges();
    let cur=[D.spawn(id).u,D.spawn(id).v];
    const run=[];
    for(const target of targets){
      const to=target.stand||[target.u,target.v];
      const start=performance.now(),route=Q.navPath(1,cur,to);
      run.push(+(performance.now()-start).toFixed(2));
      assert(route?.length&&Math.hypot(route.at(-1)[0]-to[0],route.at(-1)[1]-to[1])<.79,'路径错误 '+target.id);
      for(const p of route){
        assert(Q.navLos(1,cur,p),'路线不通 '+target.id+' '+JSON.stringify({cur,p}));
        cur=p;
      }
      if(!lap)paths.push(route);
      else assert.equal(JSON.stringify(route),JSON.stringify(paths[run.length-1]),'重走路线发生异常变化');
    }
    laps.push(run);
  }
  stages[id]={cursor,lattice:v.g.length,laps,paths};
}
console.log(JSON.stringify(stages));
