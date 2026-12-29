// node scripts/test-table-prompts.cjs
// 只替换最后一道绘字，抽查每个能看见的 E 键确实有对应动作。使用隔离背包。
'use strict';
const assert=require('node:assert/strict');
const {P,econ,load}=require('./isolated-castle.cjs')();
Object.assign(P.econ,{mine:()=>P.G.pets,ITEMS:{d_warm:{name:'浓汤'}}});
P.save={soon(){}};P.ui={toast(){}};
load('js/civ');load('js/hearth');load('js/tableware3d');
const act=P.HEARTH,civ=P.CIV.st(),g={save(){},restore(){},translate(){}};
const cam={eye:[1,1,7],yaw:.83,pitch:-.13,fov:1,third:0};
const pet={n:{thirst:16,energy:20,hunger:18},d:{id:'mist'},action:'fp'};
const f={p:pet,q:{u:1,v:1,z:0},yaw:cam.yaw,pitch:cam.pitch,keys:new Set()};
P.G.pets=[pet];econ.hearth={};
let row;
const lines=[];
P.ROAM_SETTINGS={prompt(ctx,x,y,w,h,q){
  assert.equal(ctx,g);assert.equal(w,389);assert.equal(row,null,'提示重复');row=q;
}};
function cue(needle=false,key='E',esc=true){
  row=null;act.hud(g,f,0,0,389,680);
  const label=f.hearth.state+'/'+f.hearth.time;
  lines.push([label,row?.key||'',row?.label||'']);
  if(!needle)return assert.equal(row,null,label+' 不应抢画面');
  assert(row,label+' 缺少提示');
  assert.equal(row.key,key,label);
  assert.match(row.label,needle,label);
  assert.equal(row.label.includes('Esc'),esc,label);
}
const step=sec=>{const n=Math.ceil(sec*60);for(let i=0;i<n;i++)assert(act.step(f,sec/n));};
const press=()=>act.press(f);
const start=()=>assert(act.start(f,{k:'prop',pr:{id:142,do:'drink',at:[1,1,3]}},cam));
Object.assign(civ,{water:.24,reserve:0,drunk:0});
start();cue();press();assert.equal(f.hearth.state,'cup');
step(.4);cue(/倒水/);press();step(.12);cue();press();assert.equal(f.hearth.stopAt??null,null);
step(.321);cue(/收壶/);press();cue();step(.751);cue(/喝完/);
assert.equal(f.hearth.amount,1);press();step(.62);cue();
assert.equal(civ.drunk,0);step(.09);cue();assert(Math.abs(civ.drunk-.08)<1e-6);
step(.73);cue();act.stop(f);
start();step(.42);press();step(1.412);cue();step(.61);
assert.equal(f.hearth.amount,2);cue(/喝一口/);
press();step(.78);cue();step(.72);cue(/喝完/);press();step(1.425);cue();
assert(Math.abs(civ.drunk-.24)<1e-6&&Math.abs(civ.water)<1e-6);act.stop(f);
start();step(.419);cue(/水|雨露/,'',false);act.stop(f);
// 码头先握稳杯子，不在抬杯时提示下一步；茶叶不在挥洒中重复消耗。
f.hearth={kind:'drink',owner:'mist',t:1,time:.41,state:'drink',dock:true,dockFilled:true,amount:2,pet};
cue();press();assert.equal(f.hearth.state,'drink');f.hearth.time=.461;cue(/喝一口/);press();cue();
Object.assign(f.hearth,{state:'pour',stopAt:null,amount:0,time:.398});
cue(/松开/);press();cue();assert.equal(f.hearth.stopAt,.62);
Object.assign(f.hearth,{state:'leaves',dock:false,tea:true});cue(/茶叶/);press();cue();
Object.assign(f.hearth,{state:'drink',leaf:true,hot:false,amount:2});cue(/凉茶/);
f.hearth.hot=true;cue(/热茶/);press();cue();
// 餐具留在掌中，空盘只出现一个明确的离席键。
f.hearth={kind:'dine',time:1,t:2,state:'plate',meal:true,dish:'d_warm',choices:['d_warm'],baseHunger:2,pet,seat:true};
cue(/浓汤/);
for(const [dish,name,sip] of [['d_grapejuice','葡萄汁',true],['d_carrotsoup','胡萝卜浓汤',true],['d_onigiri','饭团',false]]){
  P.econ.ITEMS[dish]={name};Object.assign(f.hearth,{dish,choices:[dish],half:false});
  cue(new RegExp((sip?'喝一口':'尝尝')+name));f.hearth.half=true;cue(new RegExp((sip?'喝完':'吃完')+name));
}
press();cue();f.hearth.state='empty';cue(/离席.*饱腹值已恢复 16 点/,'E',false);
f.hearth.baseHunger=18;cue(/^离席$/,'E',false);press();cue();
assert.equal(f.hearth.state,'rise');
console.log(JSON.stringify({samples:lines.length,drawn:lines.filter(q=>q[2]).length,drunk:civ.drunk,lines}));
