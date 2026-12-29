// 对比游戏内工作线程的实际程序与兼容建模路径。使用同一份网格属性和完整碰撞表，不只比较总面数。
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict');
const read=name=>fs.readFileSync(path.join(__dirname,'../renderer/js',name+'.js'),'utf8').replace(/\r\n/g,'\n');
const context=vm.createContext({window:{},performance,console,Math});
require('./load-landscapes.cjs')(context);
vm.runInContext(read('gateBuilder'),context,{filename:'gateBuilder.js'});
const island=read('island');
const begin=island.indexOf('  function voxStart('),end=island.indexOf('  function voxStep(',begin);
assert.ok(begin>0&&end>begin);
const model=vm.runInContext('(()=>{const g3=window.PP.g3;'+island.match(/  const VX = [^\n]+/)[0]+'\n'+island.slice(begin,end)+';return {voxStart,fillVox,VX,VZ,MAT_SKIP}})()',context);
const PP=context.window.PP,D=PP.DEST;
let result;
const self={postMessage(data,buffers){
  if(data.error)throw new Error(data.error);
  const {bounds,indices,packed}=data.info;
  const transfer=[bounds,indices,packed?.vertices,packed?.order,data.mesh.rockSpans].filter(Boolean);
  assert.equal(buffers.length,6+transfer.length);
  for(const v of transfer)assert(buffers.includes(v.buffer));
  assert.equal(new Set(buffers).size,buffers.length);
  result=structuredClone(data,{transfer:buffers});
}};
vm.runInNewContext(PP.GATE_BUILDER.script(model),{self,performance,console,Math},{filename:'generated-gate-worker.js'});
const bytes=view=>Buffer.from(view.buffer,view.byteOffset,view.byteLength);
const ids=process.argv[2]?process.argv[2].split(','):D.LIST;
const seasons=process.argv[3]?process.argv[3].split(','):['summer','winter'];
const cases=[];
for(const season of seasons)for(const id of ids){
  const options={id,season,snow:season==='winter'};
  result=null;self.onmessage({data:{...options,models:PP.ATELIER.collect(id)}});
  assert.equal(result.id,id);
  const m=D.build(id,options);
  require('./check-globe-layers.cjs')(m,result,id,PP);
  const surface=require('./check-surface-index.cjs')(result,id);
  const info=PP.g3.staticIndex(result.mesh);
  for(const k of ['bounds','indices']){
    const a=info[k],b=result.info[k];
    assert((!a&&!b)||(a&&b&&bytes(a).equals(bytes(b))),id+' 渲染批次 '+k);
  }
  const grid=model.voxStart(m,id);
  model.fillVox(grid,null);
  for(const k of ['p','n','c','m','w'])assert.ok(bytes(result.mesh[k]).equals(bytes(new Float32Array(m[k]))),id+' '+k+' 与主线程网格不同');
  assert.equal(!!result.mesh.rockSpans,!!m.rockSpans,id+' 实岩区间缺失或误发');
  if(m.rockSpans)assert.ok(bytes(result.mesh.rockSpans).equals(bytes(m.rockSpans)),id+' 实岩区间不同');
  assert.equal(JSON.stringify(result.trees),JSON.stringify(D.trees(id)),id+' 树木拾取顺序不同');
  const bird=D.B[id].fauna.includes('bird');
  const crab=D.B[id].fauna.includes('crab');
  const shore=crab&&JSON.stringify(D.shoreWalks(id));
  assert.equal(!!result.air,bird,id+' 飞行净空表缺失或误发');
  if(bird){
    assert.ok(bytes(result.air).equals(bytes(D.airspace(id))),id+' 树冠和塔尖净高不同');
    const pose=D.flightPose(id,2,101.75);
    D.airspace(id).fill(NaN);
    D.restoreTrees(id,result.trees,result.air,result.strand);
    assert.deepEqual(D.flightPose(id,2,101.75),pose,id+' 从上个场景或季节切回时未重置航线');
  }
  assert.equal(!!result.strand,crab,id+' 岸蟹路线漏传或误传');
  if(crab){
    assert.equal(result.strand.length,5,id+' 岸蟹数量');
    assert.equal(JSON.stringify(result.strand),shore,id+' 线程的岸线与主页面不同');
    D.restoreTrees(id,result.trees,result.air,[]);
    D.restoreTrees(id,result.trees,result.air,result.strand);
    assert.equal(JSON.stringify(D.shoreWalks(id)),shore,id+' 重新入场时沿用上一批岸蟹路线');
  }
  for(const k of ['nx','ny','nz','u0','v0','z0','dest'])assert.equal(result.grid[k],grid.V[k]);
  assert.ok(bytes(result.grid.g).equals(bytes(grid.V.g)),id+' 碰撞表不同');
  const report={id,season,surface,triangles:m.p.length/9,trees:result.trees.length,cells:result.grid.g.length,ms:Math.round(result.modelMs+result.collisionMs)};
  cases.push(report);console.log(JSON.stringify(report));
}
console.log(JSON.stringify({passed:true,count:cases.length,cells:cases.reduce((n,r)=>n+r.cells,0)}));
