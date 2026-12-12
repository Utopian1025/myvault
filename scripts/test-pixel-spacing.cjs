// 只跑桌面行动和站位，使用合成地面与内存宠物。用于验证谁可以改落点、谁必须原地留着。
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
global.window={};
for(const file of ['core','sprites','data','beasts','world','pet','actions'])require('../renderer/js/'+file+'.js');
const PP=window.PP,{G,Pet,ACTIONS:A}=PP;
const lo=580,hi=920,depth=84,rear=480,center=750;
const spots={grass:{c:center/2},tree:{perch:true,c:center/2},water:{water:true,c:center/2},hang:{hang:true,c:center/2}};
const banks=[];
for(let x=0;x<=hi-lo;x+=8)for(let y=0;y<=depth;y+=6)banks.push([x,y,0]);
const v={cx0:lo,p:1,banks};
let indoors=false;
PP.scene={inside:()=>indoors,view:()=>'farm',vzone:()=>[lo,hi],vdepth:()=>depth,vground:()=>rear+depth,
  layout:()=>({g:{y0:rear,u:G.S},L:{v,spots}}),active:()=>true};
PP.eco={floorY:p=>rear+(p.lane??.5)*depth};
Object.assign(G,{save:{settings:{mode:'band',quiet:true,size:4}},t:1,W:1120,H:720,ground:rear+depth});
const hero=Pet.create('cat','orange','主角',{shiny:false});
PP.F={main:()=>hero};G.hoverPet=hero;
const reset=()=>{
  G.t+=1;
  indoors=false;
  Object.assign(hero,{x:center,y:rear+depth*.5,lane:.5,facing:1,target:null});
  G.pets=[hero];G.all=G.pets;
};
const visitor=(task={},attrs={})=>{
  const p=Pet.create('sheep',null,'同伴',{shiny:false});
  G.pets.push(p);
  p.d.wild=true;
  Object.assign(p,{x:center,lane:.5,y:rear+depth*.5,action:'eco',taskStart:G.t,
    ecoTask:{scene:'farm',spot:'grass',kind:'graze',...task},...attrs});
  p.goto(center,false,.5);
  return p;
};
const tick=()=>{G.t+=1/30;hero.update(1/30);};
const state=p=>[p.x,p.y,p.lane,p.target,p.tLane];
const report={};
const reserved=[
  [{home:true}],[{friend:'a'}],[{scene:'jungle'}],[{kind:'visit'}],[{jit:0}],[{spot:'water',kind:'drink'}],
  [{spot:'hang'}],[{},{held:true}],[{},{airborne:true}],[{},{sleeping:true}],[{},{partner:hero}],
  [{},{surf:{r:12}}],[{},{transit:true}],[{},{inDen:true}],[{},{inDoor:true}],[{},{sinkOut:.4}],
  [{},{outing:{until:500}}],[{},{action:'deskVisit'}],[{},{action:'fishDesk'}],
];
for(const args of reserved){
  reset();const p=visitor(...args),before=state(p);tick();
  assert.deepEqual(state(p),before,JSON.stringify(args[0]));
}
for(const mode of ['adopted','ring','room','bar','mini','interrupted']){
  reset();const p=visitor();
  if(mode==='adopted')p.d.wild=false;
  if(mode==='ring')PP.ringPet=p;
  if(mode==='room')indoors=true;
  if(mode==='bar')G.bar={h:44};
  if(mode==='mini')G.save.settings.mode='mini';
  if(mode==='interrupted')p.interrupt(true);
  const before=state(p);tick();assert.deepEqual(state(p),before,mode);
  PP.ringPet=null;G.bar=null;G.save.settings.mode='band';
}
report.exempt=reserved.length+6;
reset();
const walking=visitor({},{_deskScene:'farm',_deskSeen:G.t,x:lo});
tick();
assert.equal(walking.x,lo);assert.notEqual(walking.target,null);
const result=state(walking);tick();assert.deepEqual(state(walking),result);
report.existingWalk=true;
// 只有一只动物在场时，不能在第二只动物一秒后出现时补做出生点调整。
reset();
const single=visitor({},{x:lo});
G.pets=[single];
single.goto(center,false,.5);
const solo=state(single);
G.t+=1; G.pets=[hero,single];
tick();
assert.deepEqual(state(single),solo);
report.single=true;
report.positions=[];
for(const size of [1,2,3,4]){
  reset();G.save.settings.size=size;
  const herd=Array.from({length:7},()=>visitor());
  tick();
  assert.equal(hero.x,center);
  const sites=herd.map(p=>[p.target,p.tLane*depth]);
  assert.equal(new Set(sites.map(String)).size,herd.length);
  for(const [x,y] of sites){
    assert.ok(x>=lo&&x<=hi&&y>=0&&y<=depth);
    assert.ok(banks.some(([u,r])=>x===lo+u&&Math.abs(y-r)<.001));
  }
  report.positions.push({size,sites});
}
for(const [spot,kind] of [['tree','nap'],['water','swim']]){
  reset();
  const pair=[visitor({spot,kind}),visitor({spot,kind})];
  tick();
  const [a,b]=pair;
  assert.equal(b.target-a.target,28*G.S);
  assert.equal(a.tLane,.5);assert.equal(b.tLane,.5);
  report[spot]=[a.target,b.target];
}
reset();
const followers=Array.from({length:4},()=>visitor({kind:'follow'}));
for(const p of followers){p.x=center;p.target=null; A.follow.call(p).next();}
assert.equal(new Set(followers.map(p=>p.target)).size,4);
assert.ok(followers.every(p=>p.target>=lo&&p.target<=hi&&p.target!==hero.x));
report.followers=followers.map(p=>p.target);
reset();
const bath=visitor({kind:'soak'});bath.d.species='hippo';
bath.run('eco',function*(){this.anim='lie';this.wade=12*G.S;yield 2;});
assert.equal(bath.wade,5*G.S);
report.waterline=bath.wade/G.S;
if(process.argv[2]){
  fs.mkdirSync(process.argv[2],{recursive:true});
  fs.writeFileSync(path.join(process.argv[2],'spacing.json'),JSON.stringify(report,null,2));
}
console.log(JSON.stringify(report));
