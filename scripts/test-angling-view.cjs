// node scripts/test-angling-view.cjs
// 真实岛屿按键、收竿、鱼讯与计时。使用内存背包、模拟时钟和无遮挡的钓位，无需显卡。
'use strict';
const assert=require('node:assert/strict');
const {P,econ,context,load}=require('./isolated-castle.cjs')();
const keys=[],visibility=[],caught=[],tips=[],S=P.G.save.settings;
let now=0,flight=null,popup='',seed=3987;
const math=Object.create(Math);
math.random=()=>((seed=Math.imul(48271,seed)>>>0)/4294967296);
Object.assign(context,{performance:{now:()=>now},Math:math,Date:class extends Date{getHours(){return 12;}}});
context.window.addEventListener=(name,handler)=>{if(name==='keydown')keys.push(handler);};
context.document.addEventListener=(name,handler)=>{if(name==='visibilitychange')visibility.push(handler);};
context.document.querySelector=selector=>popup&&selector.split(',').includes(popup)?{}:null;
Object.assign(P,{save:{soon(){}},ui:{toast:s=>tips.push(s)},ECO:{fishK:()=>1},env:{at:()=>({season:'summer',fx:{rain:0}})},
  WORLD_WINDOW:{begin:on=>(flight={controls:true,on}),transition:()=>flight,refresh(){}}});
P.G.isle=true;
P.U.rand=(lo,hi)=>lo+(hi-lo)*math.random();
P.econ.give=(id,n)=>{econ.bag[id]=(econ.bag[id]||0)+n;assert(econ.bag[id]>=0);};
load('js/basinSurvey');
load('js/fisheries');
load('js/fishdex');
load('js/angling',src=>src.replace('  P.ANGLING={','  P.setRodQA=line=>desk=line;P.ANGLING={'));
const A=P.ANGLING;
P.FISHDEX.caught=(_,sp)=>{caught.push(sp.id);return sp;};
// 不装入美术网格，保留真实落点距离、持竿和打断条件，仅在测试中注入角色和界面状态。
load('js/island',src=>src.replace('  function voxels() {','  function voxels() { if(!meshes.main)return null;')
  .replace('  PP.isle = {',`  PP.rodQA={
    prepare(line){L={vw:520,vh:520,vx0:0,vy0:0};fp={q:{u:22,v:11,z:1},eyeH:2,p:{action:'fp',tool:{k:'rod'}},keys:new Set(),fish:line};},
    overlay(name){fpMenu=name==='menu';bigMap=name==='map'?{}:null;}
  };PP.isle = {`));
const I=P.isle,D=I.fpDebug;
function key(code='KeyL'){
  for(const cb of keys)cb({code,key:code.slice(-1).toLowerCase(),preventDefault(){},stopImmediatePropagation(){}});
}
function cast(bait='worm',n=4){
  Object.assign(S,{planetView:false});flight=null;
  econ.bag=bait?{[P.FISHDEX.BAIT[bait].item]:n}:{};
  econ.lureUses=0;
  const f=A.start({scene:'home',kind:'pond',u:23.253,v:5.838,z:0},bait,now);
  f.firstPerson=true;P.rodQA.prepare(f);
  return f;
}
function tick(at){assert(at>=now);now=at;D.fishTick(now);}
function bite(f){
  tick(f.t0+600);tick(f.come);tick(f.arrive);
  while(f.ph==='nibble')tick(f.probe);
  assert.equal(f.ph,'bite');
}
function hide(hidden){context.document.hidden=hidden;for(const cb of visibility)cb();}
function toggle(on){I.crystalView(on);assert.equal(S.planetView,on);}

// 原故障为第 816 毫秒切到水晶球，约 49 秒后 4 份饵全丢。保持 140 秒，检查仍是最初那一条。
const f=cast(),first=f.sp,phases=new Set();
for(let ms=0;ms<=140000;ms+=16){
  now=ms;
  if(ms===816)toggle(true);
  if(ms===1440)flight=null;
  tick(ms);
  phases.add(f.ph);
  if(ms===1024||ms===70000)key();
  assert.equal(D.fishState(),f);assert.equal(f.sp,first);
  assert.equal(I.fpState().p.tool.k,'rod');assert.equal(econ.bag.bait_worm,4);
}
assert.deepEqual([...phases],['fly','wait','come','nibble','bite']);
assert.equal(caught.length,0);assert.equal(tips.length,0);
toggle(false);tick(now+650);key('KeyE');D.fish();
assert.equal(D.fishState(),f);assert.equal(A.reel(f,{},now),null);
flight=null;tick(now+16);
assert.equal(f.biteEnd-now,f.win);
tick(f.biteEnd);key('KeyE');assert.equal(D.fishState(),null);
assert.deepEqual(caught,[first.id]);assert.equal(econ.bag.bait_worm,3);
assert.equal(A.reel(f,{},now),null);

// 咬钩快结束时切球。哪怕第一帧很慢，连续反向切换也只保留一次兜底时间。
const edge=cast();bite(edge);now=edge.biteEnd-13;
toggle(true);tick(now+3000);toggle(false);tick(now+120);toggle(true);tick(now+140);toggle(false);
flight=null;tick(now+500);assert.equal(edge.biteEnd-now,750);
tick(now+600);
for(let i=0;i<5;i++){
  const remaining=edge.biteEnd-now;
  toggle(true);tick(now+110);flight=null;tick(now+8000);
  toggle(false);tick(now+210);flight=null;tick(now+550);
  assert.equal(edge.biteEnd-now,remaining);
  tick(now+10);
}
assert.equal(edge.biteEnd-now,100);tick(edge.biteEnd+1);
assert.equal(edge.ph,'flee');assert.equal(econ.bag.bait_worm,3);
key();assert.equal(D.fishState(),null);assert.equal(econ.bag.bait_worm,3);assert.equal(caught.length,1);

// 超时先于切球时，不能靠切换重新获得这条鱼，拟饵只扣一格。下一条鱼可以正常钓起。
const late=cast('lure',1);bite(late);now=late.biteEnd+1;
toggle(true);tick(now+10);flight=null;tick(now+2201);
assert.equal(late.ph,'wait');assert.equal(econ.lureUses,7);assert.equal(caught.length,1);
tick(late.come);tick(late.arrive);while(late.ph==='nibble')tick(late.probe);
assert.equal(late.ph,'bite');tick(now+70000);toggle(false);flight=null;tick(now+16);
assert.equal(late.biteEnd-now,late.win);
key();assert.equal(econ.lureUses,6);assert.equal(econ.bag.bait_lure,1);assert.equal(caught.length,2);

// 地图、菜单、常见弹窗及窗口隐藏时无法收竿。关闭遮挡后无需等下一帧才收得到鱼。
const overlays=['map','menu','.panel','.seedpick','.orb-pop','.souvenir-book','hidden'];
for(const name of overlays){
  const line=cast(),before=caught.length;
  bite(line);tick(now+120);
  if(name==='hidden')hide(true);
  else if(name.startsWith('.'))popup=name;
  else P.rodQA.overlay(name);
  if(name!=='hidden')tick(now+1);
  tick(now+45000);key();D.fish();
  assert.equal(D.fishState(),line);assert.equal(econ.bag.bait_worm,4);assert.equal(caught.length,before);
  hide(false);popup='';P.rodQA.overlay('');
  key();assert.equal(D.fishState(),null);assert.equal(caught.length,before+1);assert.equal(econ.bag.bait_worm,3);
}
// 视图变化不会让已经断开的鱼线继续存在。
const invalid=cast();bite(invalid);toggle(true);I.fpState().q.u+=18;tick(now+1);
assert.equal(D.fishState(),null);assert.equal(I.fpState().p.tool,null);assert.equal(invalid.closed,true);
assert.equal(econ.bag.bait_worm,4);
// 生活手记 -> 桌面小景。点击处理、绘制时序和隐藏事件均走二维场景使用的函数。
P.G.isle=false;P.G.S=1;
const pet={d:{},action:'fishDesk',interrupt(){this.action='idle';}};
P.mainPet=()=>pet;P.G.pets=[pet];
const hit={kind:'river',scene:'brook',x:120,y:112,shoreX:80,shoreY:115,desktop:true,pet,owner:pet};
P.scene={waterAt:()=>hit,vrect:()=>({x0:0,x1:300,y0:0,y1:280}),geo:()=>({})};
const canvas=new Proxy({measureText:()=>({width:100})},{get:(o,k)=>o[k]||(()=>{})});
for(const mode of ['.panel','hidden']){
  const line=A.start(hit,'worm',now),before=caught.length,notes=tips.length;
  pet.action='fishDesk';P.setRodQA(line);
  const draw=at=>{now=at;A.drawDesktop(canvas,now/1000);};
  draw(now+600);draw(line.come);
  if(mode==='.panel')popup=mode;
  draw(line.arrive);while(line.ph==='nibble')draw(line.probe);
  if(mode==='hidden')hide(true);
  draw(now+45000);A.desktop(hit,pet);
  assert.equal(A.active(),line);assert.equal(caught.length,before);assert.equal(econ.bag.bait_worm,4);
  assert.equal(tips.length,notes+(mode==='hidden'?1:0));
  popup='';hide(false);draw(now+16);draw(now+33);assert.equal(tips.length,notes+1);
  A.desktop(hit,pet);assert.equal(A.active(),null);assert.equal(caught.length,before+1);
  assert.equal(econ.bag.bait_worm,3);econ.bag.bait_worm=4;
}
console.log(JSON.stringify({passed:true,globeMs:140000,phases:[...phases],keptBaits:4,normalMs:f.win,
  graceMs:750,reversals:5,overlays,desktop:true,expired:true,invalidLine:true,remainingLureUses:6,caught:caught.length}));
