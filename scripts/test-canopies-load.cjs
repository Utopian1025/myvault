// 用正式目的地线程的源代码比较两个本地版本。每次都启动新 Node 线程，测量纯 CPU 冷建模、碰撞和传输。
// node scripts/test-canopies-load.cjs <旧 wildlands3d.js> [forest,jungle,lake,snow] [summer,winter] [轮数]
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict');
const {Worker}=require('node:worker_threads');
const [oldFile,ids='forest,jungle,lake,snow',seasons='summer,winter',rounds='1']=process.argv.slice(2);
assert(oldFile&&Number.isSafeInteger(+rounds)&&+rounds>0);
const ctx=vm.createContext({window:{},Math,performance,console});
const P=require('./load-landscapes.cjs')(ctx);
const read=name=>fs.readFileSync(path.join(__dirname,'../renderer/js',name+'.js'),'utf8').replace(/\r\n/g,'\n');
const island=read('island'),begin=island.indexOf('  function voxStart('),end=island.indexOf('  function voxStep(',begin);
assert(begin>0&&end>begin);
const model=vm.runInContext('(()=>{const g3=window.PP.g3;'+island.match(/  const VX = [^\n]+/)[0]+
  '\n'+island.slice(begin,end)+';return {voxStart,fillVox,VX,VZ,MAT_SKIP}})()',ctx);
function source(){
  vm.runInContext(read('gateBuilder'),ctx);
  return `'use strict';
    const {parentPort}=require('node:worker_threads');
    let start;
    const self={postMessage(d,b){
      if(start){
        const usage=process.threadCpuUsage(start);
        d.cpuMs=(usage.user+usage.system)/1000;
      }
      parentPort.postMessage(d,b);
    }};
    ${P.GATE_BUILDER.script(model)}
    parentPort.once('message',data=>{
      start=process.threadCpuUsage?.();
      self.onmessage({data});
    });`;
}
const current=source();
vm.runInContext(fs.readFileSync(oldFile,'utf8'),ctx);
const before=source();
const round=n=>Math.round(n*10)/10;
async function load(code,id,season){
  const data={id,season,snow:season==='winter',models:P.ATELIER.collect(id)};
  const t0=performance.now(),thread=new Worker(code,{eval:true});
  const result=await new Promise((resolve,reject)=>{
    thread.once('error',reject);
    thread.once('message',resolve);
    thread.once('exit',s=>reject(Error('线程未返回，退出码 '+s)));
    thread.postMessage(data);
  });
  const workerMs=round(performance.now()-t0);
  if(result.error)throw Error(result.error);
  const {grid,mesh,trees}=result;
  const bytes=grid.g.byteLength+Object.values(mesh).reduce((n,b)=>n+b.byteLength,0);
  return {grid,trees,stats:{triangles:mesh.p.length/9,cells:grid.g.length,bytes,workerMs,cpuMs:result.cpuMs,
    modelMs:round(result.modelMs),collisionMs:round(result.collisionMs)}};
}
// 软叶的外沿会改变网格尺寸。用世界坐标换算索引，双向核对每一个挡人的格子。
function diff(a,b){
  const dx=(a.u0-b.u0)/model.VX,dy=(a.v0-b.v0)/model.VX,dz=(a.z0-b.z0)/model.VZ;
  assert([dx,dy,dz].every(Number.isInteger));
  let solid=0,changed=0,first;
  for(let n=0;n<a.g.length;n++)if(a.g[n]===1){
    const x=n%a.nx+dx,t=Math.floor(n/a.nx),y=t%a.ny+dy,z=Math.floor(t/a.ny)+dz;
    solid++;
    if(x<0||y<0||z<0||x>=b.nx||y>=b.ny||z>=b.nz||b.g[(z*b.ny+y)*b.nx+x]!==1){
      changed++;first||=[x*model.VX+b.u0,y*model.VX+b.v0,z*model.VZ+b.z0];
    }
  }
  return {solid,changed,first};
}
function cell(V,u,v,z){
  const x=Math.floor((u-V.u0)/model.VX),y=Math.floor((v-V.v0)/model.VX),k=Math.floor((z-V.z0)/model.VZ);
  return x>=0&&x<V.nx&&y>=0&&y<V.ny&&k>=0&&k<V.nz?V.g[(k*V.ny+y)*V.nx+x]:0;
}
// 软枝不挡路，也不能伸进走路时的眼睛。沿原生道路中央和两侧采样，另记新进入该位置的软体。
function track(id,old,current){
  const D=P.DEST,path=D.roads(id);
  let eyes=0,before=0,after=0,added=0,first;
  for(let i=1;i<path.length;i++){
    const [u,v]=path[i-1],dx=path[i][0]-u,dy=path[i][1]-v,len=Math.hypot(dx,dy);
    if(!len)continue;
    const steps=Math.ceil(len/.17);
    for(let j=0;j<=steps;j++)for(const offset of [-.427,0,.427]){
      const x=u+dx*j/steps+dy*offset/len,y=v+dy*j/steps-dx*offset/len;
      const h=Math.ceil(D.walkZ(id,x,y)/model.VZ)*model.VZ+7.2;
      const a=cell(old,x,y,h)===2,b=cell(current,x,y,h)===2;
      eyes++;before+=+a;after+=+b;
      if(b&&!a){added++;first||=[x,y,h];}
    }
  }
  return {eyes,before,after,added,first};
}
// 在每株周围另外采样两个半径，只用于寻找需要实拍的机位。此处取地表估算高度，不能代替角色移动。
function underTrees(id,trees,old,current){
  const D=P.DEST,feet=[[0,0],[.2,0],[-.2,0],[0,.2],[0,-.2]];
  let eyes=0,before=0,after=0,first;
  for(const [index,[x,y,sp]] of trees.entries())for(const r of [1.48,2.36]){
    angle:for(let i=0;i<24;i++){
      const a=i*Math.PI/12,u=x+Math.cos(a)*r,v=y+Math.sin(a)*r;
      if(!D.inside(u,v,.59,id))continue;
      const h=Math.ceil(D.walkZ(id,u,v)/model.VZ)*model.VZ;
      if(h<(D.B[id].wl??-100)+.39)continue;
      for(const [du,dv] of feet)for(let z=.75;z<7.8;z+=model.VZ){
        if(cell(current,u+du,v+dv,h+z)===1)continue angle;
      }
      const b=cell(old,u,v,h+7.2)===2,c=cell(current,u,v,h+7.2)===2;
      eyes++;before+=+b;after+=+c;
      if(c&&!b)first||=[index,sp,u,v,h];
    }
  }
  return {eyes,before,after,first};
}
(async()=>{
  let cells=0,cases=0,failed=0,eyes=0,obscured=0;
  for(const season of seasons.split(','))for(const id of ids.split(',')){
    const rows={before:[],current:[]};
    for(let cycle=0;cycle<+rounds;cycle++){
      const pair={};
      for(const k of (cycle+cases)%2?['current','before']:['before','current']){
        const m=await load(k==='current'?current:before,id,season);
        pair[k]=m;
        rows[k].push(m.stats);
      }
      assert.deepEqual(pair.before.trees,pair.current.trees);
      const lost=diff(pair.before.grid,pair.current.grid),added=diff(pair.current.grid,pair.before.grid);
      const road=track(id,pair.before.grid,pair.current.grid);
      const near=underTrees(id,pair.current.trees,pair.before.grid,pair.current.grid);
      eyes+=road.eyes;obscured+=road.added;
      cells+=lost.solid;failed+=lost.changed+added.changed;
      console.log(JSON.stringify({id,season,cycle,lost,added,road,near,before:pair.before.stats,current:pair.current.stats}));
    }
    const median=(k,name)=>{
      const a=rows[k].map(r=>r[name]).sort((a,b)=>a-b);
      return round((a[Math.floor(a.length/2)]+a[Math.ceil(a.length/2)-1])*.5);
    };
    const summary={};
    for(const key of ['modelMs','collisionMs','workerMs','cpuMs']){
      if(Number.isFinite(rows.before[0][key]))summary[key]=[median('before',key),median('current',key)];
    }
    console.log(JSON.stringify({id,season,median:summary}));
    cases++;
  }
  console.log(JSON.stringify({passed:failed===0&&obscured===0,cases,rounds:+rounds,cells,failed,eyes,obscured}));
  assert.equal(failed,0,'岛内实心格子发生变化');
  assert.equal(obscured,0,'主路站立眼高新增软体遮挡');
})().catch(e=>{console.error(e);process.exitCode=1;});
