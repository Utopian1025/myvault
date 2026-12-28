'use strict';
// 不改生产运行时。在隔离环境读入同一个准星函数，显式控制回包延迟、姿态及走动的对象。
// 可在任意 Node 环境执行。结合 test-sky-hover 和 test-sky-aim-world 验证真实 WebGL。
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('node:assert/strict');
const s=fs.readFileSync(path.join(__dirname,'../renderer/js/island.js'),'utf8');
const start=s.indexOf('  function aimActor('),end=s.indexOf('  function aimChip(',start);
assert(start>0&&end>start,'需要生产代码的目标更新区间');
const source=s.slice(start,end);
let verified=0;
function scene(opts={}){
  const a={u:5,v:1,z:4,worker:true},b={d:{name:'雪球'}};
  const world={a,b,near:opts.pet?b:null,id:'metro',cur:opts.cur??null,w:800,h:500,
    ready:true,count:0,cancel:0,read:0,sync:!!opts.sync,target:opts.target||'gate'};
  const fp=world.fp={q:{u:4,v:1,z:4},aimT:-Infinity,yaw:.15,pitch:.08};
  const g3={readHover(){world.read++;return world.ready?3:null;},cancelHover(){world.cancel++;}};
  const PP={ANGLING:{phrase:()=> '鱼上钩'},DEST:{wildPositions(){return world.away?[]:[{...a,pk:3}];}},
      TOWNLIFE:{find:()=>world.away?null:a}};
  const ctl={
    PP,fp,g3,destId:()=>world.id,
    liftTarget:(x,y,id)=>world.target==='empty'?null:{k:world.target,pk:id,label:world.target,id:world.id,a:{...a}},
    castAt:()=>world.cast,aimPet:()=>world.near,fpRange:()=>world.outOfReach?'too far':'',
    fpPick:()=>{world.count++;return world.sync?3:null;}
  };
  const update=vm.runInNewContext(source+'\naimUpdate',ctl);
  world.tick=t=>update(t,world.cur,0,0,world.w,world.h);
  return world;
}
const tests={
  yaw:w=>w.fp.yaw+=1,pitch:w=>w.fp.pitch-=.2,walk:w=>w.fp.q.v-=.6,jump:w=>w.fp.q.z+=3.4,
  resizeX:w=>w.w+=200,resizeY:w=>w.h-=90,
  submerge:w=>w.fp.under=true,swim:w=>w.fp.swim=true,destination:w=>w.id='forest',
  mouse:w=>w.cur=[400,250],cursor:w=>w.cur=[102,222]
};
for(const [k,move] of Object.entries(tests)){
  const opt=k==='cursor'?{cur:[70,220]}:{};
  const w=scene(opt);
  w.tick(0);assert(w.fp.waitPick);move(w);w.tick(33);
  assert.equal(w.cancel,1,k+'取消未返回探测');assert.equal(w.read,0,k+'不消费失效结果');
  assert.equal(w.fp.aim,null);assert.equal(w.fp.waitPick,null);
  if(k==='swim')w.target='relic';w.tick(133);w.tick(166);
  assert.equal(w.fp.aim,k==='swim'?'relic':'gate',k+'恢复');verified+=2;
  const v=scene(opt);v.tick(0);v.tick(33);assert.equal(v.fp.aimGate,true);
  move(v);v.tick(66);assert.equal(v.fp.aim,null,k+'立即清理已经显示的提示');
  assert.equal(v.fp.aimGate,false);assert.equal(v.fp.aimAt,null);assert.equal(v.fp.aimChart,null);
  assert.equal(v.count,1,'高速转身不能导致每帧都发出请求');verified++;
}
for(const target of ['resident','harbor']){
  for(const mode of ['away','sideways','height']){
    const w=scene({target});w.tick(0);w.tick(33);
    assert.equal(w.fp.aim,target);w.a.u+=.03;w.tick(66);
    assert.equal(w.fp.aim,target,'缓慢步行不闪烁');
    if(mode==='away')w.away=true;else if(mode==='sideways')w.a.v+=.28;else w.a.z+=1;
    w.tick(99);assert.equal(w.fp.aim,null,target+' '+mode);
    assert.equal(w.count,2,'走动目标 66 ms 发起新拾取');assert.equal(w.cancel,1,'已离开时丢掉在途命中');verified++;
  }
}
{
  const w=scene({pet:true});w.tick(0);w.tick(33);
  assert.equal(w.fp.aim,'雪球 · 摸摸 / 喂食');w.near=null;w.tick(66);
  assert.equal(w.fp.aim,null);verified++;
}
{
  const w=scene();w.tick(0);w.tick(501);
  assert.equal(w.cancel,1);assert.equal(w.read,0);assert.equal(w.fp.aim,null);
  assert.equal(w.count,2);w.tick(534);assert.equal(w.fp.aim,'gate');
  w.ready=false;w.tick(634);w.tick(1035);
  assert.equal(w.fp.aim,null,'悬停结果拖延时清理旧文字');
  w.ready=true;w.tick(1135);assert.equal(w.fp.aim,null,'过时回包不复活');
  w.tick(1168);assert.equal(w.fp.aim,'gate');verified+=3;
}
{
  const w=scene();w.tick(0);w.tick(265);assert.equal(w.fp.aim,'gate','仍在原地等候静态交互结果');
  for(const target of ['resident','harbor']){
    const v=scene({target});v.tick(0);v.tick(265);assert.equal(v.fp.aim,null,'不采纳迟到的走动对象');
    v.tick(298);assert.equal(v.fp.aim,target);verified++;
  }
  verified++;
}
{
  const w=scene();w.tick(0);w.fp.aimT=-Infinity;w.tick(30);
  assert.equal(w.cancel,1);assert.equal(w.read,0);assert.equal(w.count,2);verified++;
}
{
  const w=scene({sync:true});w.tick(0);assert.equal(w.fp.aim,'gate');assert.equal(w.fp.waitPick,undefined);
  w.fp.q.u+=.1;w.fp.yaw+=.01;w.tick(70);assert.equal(w.count,1);assert.equal(w.fp.aim,'gate');
  w.outOfReach=true;w.tick(133);assert.equal(w.fp.aim,null);verified+=2;
}
{
  const w=scene({target:'empty'});w.cast={ice:true};w.tick(0);w.tick(33);
  assert.equal(w.fp.aim,'凿孔冰钓');w.fp.fish={};w.tick(133);w.tick(166);
  assert.equal(w.fp.aim,'鱼上钩 · 收竿');verified+=2;
}
console.log(JSON.stringify({passed:true,verified}));