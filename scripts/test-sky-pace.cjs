'use strict';
const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict'),path=require('node:path');
const src=path.join(__dirname,'../renderer/js/renderPace.js');
const window={PP:{}};
vm.runInNewContext(fs.readFileSync(src,'utf8'),{window});
const {create}=window.PP.PACE;
const c=create();
let now=0;
function run(name,delta,n){
 const changes=[];
 for(let i=0;i<n;i++){
  const before=c.tier;
  c.sample(now+=delta,name,false,30);
  if(c.tier!==before)changes.push([Math.round(i*delta),c.tier]);
 }
 return changes;
}
// 上一个场景用过自适应，不应延长下一个场景的首次恢复。
const first=[];
for(const name of ['港口','珊瑚礁','密林','城堡小窗','城堡全屏']){
  const down=run(name,50,57),up=run(name,1000/30,300);
  assert.equal(c.tier,0,name+' 没有在稳定十秒内恢复');
  assert.equal(down.length,1);assert.equal(up.length,1);
  first.push(up[0][0]);
}
assert.equal(new Set(first).size,1);
const down=run('持续压力',50,227);
assert.equal(c.tier,4);
const recover=run('持续压力',1000/30,1200);
assert.equal(c.tier,0,'单纯连续降档不应被误作多次升档失败');
assert.deepEqual(recover.map(a=>a[1]),[3,2,1,0]);
run('试探',50,57);
run('试探',1000/30,290);
assert.equal(c.tier,0);
run('试探',50,45);
assert.equal(c.tier,1);
run('试探',1000/30,290);
assert.equal(c.tier,1,'刚升档就再次掉帧时要延长等待');
run('试探',1000/30,150);
assert.equal(c.tier,0);
console.log({first,down,recover,changes:c.changes});