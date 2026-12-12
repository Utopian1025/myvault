// Responsiveness is measured separately in test-frame-cost. Here the controller
// sees deterministic bursts, slow frames, menu pauses and display changes.
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const window={PP:{}};
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../renderer/js/renderPace.js'),'utf8'),{window});
const {density,create}=window.PP.PACE;
const sizes=[[480,320],[900,600],[1200,720],[1920,1080],[2560,1440],[3000,1900],[3840,2160]];
let modes=0;
for(const [w,h]of sizes)for(const dpr of [1,1.5,2,3]){
  let previous=10;
  const full=density(w,h,dpr,0,false);
  assert(full>=1&&full<=2);
  for(let t=0;t<6;t++){
    const f=density(w,h,dpr,t);
    assert(f>0&&f<=previous&&f<=full&&f*f*w*h<=3686400.01);
    assert.equal(density(w,h,dpr,t,false),full);
    if(w*h<600000)assert.ok(f>=.98);
    if(w*h>=8000000)assert.ok(w*f>=1650);
    previous=f;modes++;
  }
}
const clock=create();let now=0;
function run(ticks,steps,tag='home',paused=false){
  for(let i=0;i<ticks;i++)clock.sample(now+=steps[i%steps.length],tag,paused);
  return clock.tier;
}
assert.equal(run(400,[33,34,33]),0);
assert.equal(run(240,[41.67,25]),0);
assert.equal(run(80,[33,33,34,33,33,34,33,33,34,33,33,34,33,33,34,100]),0);
assert.equal(run(60,[85],'home',true),0);
assert.equal(run(25,[260]),0);
const down=run(57,[50]);assert.equal(down,1);
assert.equal(run(4,[50]),down,'no fast oscillation');
assert.equal(run(220,[50]),4);
assert.equal(run(165,[33,34,33]),4);
assert.ok(run(3600,[33,34,33])===0);
assert.equal(run(60,[50],'home'),1);
assert.equal(run(1,[100],'changed'),0);
assert.equal(run(45,[16.67],'changed'),0);
console.log('验证像素密度 '+modes+' 组，刷新率抖动、掉帧、地图、临时挂起、稳定恢复和跨场景均通过');
