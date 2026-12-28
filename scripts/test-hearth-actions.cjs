// 用实际家政和房间动作代码检查物品守恒、动作中断与相机。实机准星和帧图由 test-hearth-play 补充。
'use strict';
const assert=require('node:assert/strict');
const {P,econ:state,load}=require('./isolated-castle.cjs')();
Object.assign(P.econ,{mine:()=>P.G.pets,ITEMS:{}});
P.ui={toast(){}};
let writes=0,frames=0,assertions=0;
P.save={soon(){writes++;}};
load('js/civ');load('js/hearth');
const act=P.HEARTH,home=P.CIV;
const rig=require('./inspect-traveler.cjs')();
Object.assign(rig.P,{FORT:P.FORT,CIV:home});
let cameraSamples=0,quilts=0;
function camera(f,base,verify=false){
  if(f.hearth.glass)return act.camera(f,base);
  // 生活视角取同一副骨架的双眼中点。望远镜走上方的独立物镜。
  rig.P.econ=P.econ;rig.P.CRAFT=P.CRAFT;rig.P.G.pets=P.G.pets;
  const a=rig.make(f,{t:1+f.hearth.t},{snap:true});
  const view=act.camera(f,{...base,...a.gaze,eye:a.eyeWorld});
  cameraSamples++;
  if(verify){
    const {batches}=rig.pair(a);
    assert(a.quilt&&a.quilt.key==='bedspread-'+f.hearth.quilt,'动作与实际被面不一致');
    assert(batches.some(b=>b.t.I===a.quilt.shape.I),'被子未送显');
    quilts++;
  }
  return view;
}
const eq=(a,b,msg)=>{assert.equal(a,b,msg||('expected '+b+', got '+a));assertions++};
const near=(a,b,k=1e-6)=>{assert.ok(Math.abs(a-b)<k,a+' diff '+b);assertions++};
const cam={eye:[1,1,7],yaw:.83,pitch:-.13,fov:1,third:0};
const scene=(id,t,details={})=>({k:'prop',pr:{id,do:t,at:[1,1,3],...details}});
const cup=scene(142,'drink'),bath=scene(144,'bath'),wash=scene(167,'wash');
const spot={u:3.2,v:1.6,z:2.247,yaw:.721};
const bed=scene(166,'sleep',{spot,room:'bedroom'});
const desk=scene(10,'read',{spot});
function fresh(){
  const p=rig.pet('cat');p.d.id='ivy';p.action='fp';p.n={energy:3,thirst:2,fun:19};
  P.G.pets=[p];
  return {p,q:{u:1,v:1,z:0},yaw:cam.yaw,pitch:cam.pitch,keys:new Set()};
}
for(const rate of [8,17,24,30,50,60,75,144]){
  const f=fresh(),n=f.p.n;
  const wait=t=>{
    const steps=Math.ceil(t*rate);
    for(let i=0;i<steps&&f.hearth;i++){
      act.step(f,t/steps);frames++;
      if(f.hearth){
        const c=camera(f,cam);assert([...c.eye,c.yaw,c.pitch,c.fov].every(Number.isFinite));
      }
    }
  };
  function start(obj,s){
    if(f.hearth)act.stop(f);
    eq(act.start(f,obj,cam),true);
    wait(.94);
    eq(f.hearth?.state,s);
  }
  function press(t,s,repeat=1){
    for(let i=0;i<repeat;i++)act.press(f);
    wait(t);eq(f.hearth?.state,s);
  }
  const serialize=()=>{
    const data=JSON.parse(JSON.stringify(state));
    for(const k in state)delete state[k];
    Object.assign(state,data);
  };
  state.hearth={};let v=home.st();Object.assign(v,{drunk:0,water:.24,reserve:0});
  start(cup,'cup');press(.49,'pour');act.stop(f);
  near(v.water,.24);near(v.drunk,0);near(n.thirst,2);
  start(cup,'cup');press(.71,'pour');press(.6,'drink',9);
  near(v.water,.16);near(v.drunk,0);eq(f.hearth.amount,1);
  act.stop(f);serialize();v=home.st();
  start(cup,'drink');press(.64,'sip',6);act.stop(f);
  near(v.water,.16);near(v.drunk,0);near(n.thirst,2);
  start(cup,'drink');press(.73,'sip',13);act.stop(f);
  near(v.water,.16);near(v.drunk,.08);near(n.thirst,26);
  start(cup,'cup');press(2.147,'drink');
  eq(f.hearth.amount,2);near(v.water,0);near(v.drunk,.08);
  press(1.53,'drink',11);press(2.02,undefined,13);
  near(v.water,0);near(v.drunk,.24);near(n.thirst,74);
  start(cup,'prime');press(.7,'prime');
  v.reserve=.77;press(.371,'pump');act.stop(f);near(v.reserve,.77);near(v.water,0);
  start(cup,'prime');press(.99,'cup',8);near(v.water,.75);near(v.reserve,.02);
  v.water=12;v.drunk=0;
  start(cup,'cup');press(2.11,'drink',13);near(v.water,11.76);near(v.drunk,0);
  act.stop(f);serialize();v=home.st();start(cup,'drink');eq(f.hearth.amount,3);
  press(1.46,'drink');near(v.water,11.76);near(v.drunk,.08);near(n.thirst,98);
  for(const [item,amount] of [[wash,.45],[bath,2],[scene(499,'nap',{f:'tub'}),2]]){
    const w=v.water;
    start(item,'dip');press(.35,'rub',2);act.stop(f);near(v.water,w);
    start(item,'dip');press(.413,'rub',9);act.stop(f);near(v.water,w-amount);
    serialize();v=home.st();start(item,'soap');press(1.27,'clean',11);press(.76,undefined);
    near(v.water,w-amount);
  }
  start(bed,'sit');eq(f.hearth.quilt,'loom');
  wait(9);near(n.energy,3);press(.571,'lie');near(n.energy,3);
  const prev=camera(f,cam,true);act.press(f);
  const mid=camera(f,cam,true);prev.eye.forEach((x,i)=>near(x,mid.eye[i]));
  wait(2);eq(f.hearth,null);near(n.energy,3);near(f._hpit,cam.pitch);
  start(bed,'sit');press(.99,'lie');near(n.energy,3);wait(3.05);
  near(n.energy,3+3.2*3,1e-5);eq(f.p.eyes,'closed');eq(f.p.anim,'sleep');
  const pillow=camera(f,cam,true).eye;near(pillow[0],spot.u+1.135*Math.cos(spot.yaw));near(pillow[1],spot.v+1.135*Math.sin(spot.yaw));
  press(.3,'wake');eq(f.p.eyes,'open');wait(2);near(n.energy,12.6);eq(f.hearth,null);
  for(const [object,quilt,flag] of [[scene(220,'nap',{f:'petbed',spot}),'nest',0],[scene(74,'sleep',{spot,f:'bed'}),'rose',1],[scene(326,'sleep',{spot,f:'bed'}),'willow',0]]){
    state.room.bed=flag;
    start(object,'sit');eq(f.hearth.quilt,quilt);near(f.hearth.face,spot.yaw);
    press(1.3,'lie');camera(f,cam,true);f.keys.add('jump');wait(.12);eq(f.hearth,null);eq(f.p.eyes,'open');f.keys.clear();
  }
  start(desk,'read');press(.731,'read',5);eq(f.hearth.page,1);
  press(.731,'read',5);eq(f.hearth.page,2);press(1.363,undefined,7);
  for(const reason of ['lift','swim','air','glide','fish','wood','cafeManual']){
    f[reason]=true;eq(act.start(f,cup,cam),true);eq(f.hearth,null);delete f[reason];
  }
  for(const k of ['f','b','l','r','jump','blur','player','move','owner']){
    start(cup,'drink');
    if(k==='move')f.q.u+=.55;
    else if(k==='owner')f.p.action='other';
    else if(k==='player')f.p.d.id='mint';
    else f.keys.add(k);
    eq(act.step(f,.01,k==='blur'),false);eq(f.hearth,null);
    f.q.u=1;f.p.action='fp';f.p.d.id='ivy';f.keys.clear();
  }
  eq(state.hearth.cups[142],2);
  act.stop(f);
  // 柴房、途中、炉前分别打断；出手前读取别的伙伴在途用掉的份额。
  const glass=scene(158,'tele');
  const old=[f.yaw,f.pitch];
  start(glass,'scope');
  const fov=act.camera(f,cam).fov;
  const source=P.FORT.SPYGLASS;
  eq(act.camera(f,cam).eye.join(','),source.eye.join(','));
  eq(act.aim(f,'ArrowLeft',true),true);wait(.341);
  eq(act.camera(f,cam).yaw<source.yaw,true);act.aim(f,'ArrowLeft',false);
  const angle=act.camera(f,cam).yaw;
  press(.5,'scope');near(act.camera(f,cam).yaw,angle);eq(act.camera(f,cam).fov<fov,true);
  eq(act.aim(f,'ArrowUp',true),true);wait(5.61);near(act.camera(f,cam).pitch,1.475);
  act.aim(f,'ArrowUp',false);act.aim(f,'ArrowDown',true);wait(9.131);
  near(act.camera(f,cam).pitch,-1.326);act.stop(f);
  near(f.yaw,old[0]);near(f.pitch,old[1]);
  const rack=scene(155,'wood',{target:[2,1,3.27]}),oven=scene(152,'stoke',{target:[1,3,1.47]});
  let other=0,route='';
  const fireOpt={walk:key=>{route=key;},stock:()=>Math.max(0,home.woodpile()-(f.wood||0)-other)};
  state.fort={t:1,fuel:4};state.eco={grove:[]};
  const fire=(at,t)=>{eq(act.start(f,at,cam,fireOpt),true);wait(t);};
  fire(oven,1);eq(route,'wood');eq(f.hearth,null);
  fire(rack,.501);act.stop(f);eq(!!f.wood,false);eq(home.woodpile(),105);
  fire(rack,1.3);eq(f.wood,35);eq(fireOpt.stock(),70);
  eq(f.hearth.state,'carry');act.press(f);eq(route,'stoke');eq(f.hearth,null);
  fire(oven,.64);act.stop(f);eq(f.wood,35);near(state.fort.fuel,4);eq(home.woodpile(),105);
  fire(oven,.72);act.stop(f);eq(f.wood,0);near(state.fort.fuel,39);eq(home.woodpile(),70);
  serialize();eq(state.fort.fuel,39);near(home.woodpile(),70);
  state.fort.fuel=95;
  fire(rack,1.18);f.keys.add('f');wait(.17);f.keys.clear();eq(f.hearth,null);eq(f.wood,35);
  fire(oven,2.11);eq(state.fort.fuel,100);eq(f.wood,0);near(home.woodpile(),65);
  fire(rack,.56);eq(f.hearth,null);eq(f.wood,0);
  state.fort.fuel=10;other=34;
  fire(rack,.31);other=65;wait(.6);eq(f.hearth,null);eq(f.wood,0);
  other=63;fire(rack,.93);act.stop(f);eq(f.wood,2);
  near(home.feedFire(35),35);near(home.feedFire(28),28);
  other=0;fire(oven,1.29);near(home.woodpile(),0);near(state.fort.fuel,75);
  wait(1.2);fire(rack,1.2);eq(f.hearth,null);
  eq(home.feedFire(4),0);eq(home.feedFire(-4),0);eq(home.feedFire(NaN),0);
  const hour=3600000;
  home.boiler(hour+1);near(home.woodpile(),0);near(state.fort.fuel,67.8);
  state.eco.grove=[{age:13,on:true},{age:12,on:false},{age:11,on:true,dead:true},{age:6,on:true}];
  home.boiler(2*hour+1);near(home.woodpile(),1.22);near(state.fort.fuel,60.6);
  home.boiler(2*hour+1);home.boiler(hour+1);near(home.woodpile(),1.22);near(state.fort.fuel,60.6);
  state.eco.grove=Array(12).fill({age:13,on:true});
  home.boiler(3*hour+1);near(home.woodpile(),8.54);
  home.boiler(73*hour);near(home.woodpile(),105);eq(state.fort.fuel,0);
  const tea=scene(114,'drink',{activity:'tea'});state.hearth={};
  let leaves=1;
  P.econ.count=id=>id==='tea'?leaves:0;
  P.econ.give=(id,n)=>{if(id!=='tea'||n!==-1||!leaves)return false;leaves--;return true;};
  v=home.st();v.water=.24;v.reserve=0;v.drunk=0;state.fort.fuel=78;
  start(tea,'leaves');press(.56,'scatter',4);act.stop(f);eq(leaves,1);
  start(tea,'leaves');press(.66,'scatter');act.stop(f);eq(leaves,0);eq(state.hearth.tea.cup,'114');near(v.water,.24);
  serialize();v=home.st();
  start(tea,'cup');eq(f.hearth.leaf,true);press(2.02,'drink');eq(f.hearth.amount,3);eq(f.hearth.hot,true);near(v.water,0);
  press(1.61,'drink');act.stop(f);near(v.drunk,.08);eq(state.hearth.cups[114],2);
  state.hearth.tea.brew-=481000;serialize();v=home.st();
  start(tea,'drink');eq(f.hearth.hot,false);press(1.59,'drink');press(2.2,undefined);
  near(v.drunk,.24);eq(state.hearth.tea,undefined);eq(state.hearth.cups[114],undefined);eq(leaves,0);
  start(tea,'prime');act.stop(f);v.water=.08;start(tea,'cup');eq(f.hearth.leaf,false);act.stop(f);
  leaves=1;start(tea,'leaves');leaves=0;press(.73,'cup');act.stop(f);near(v.water,.08);eq(state.hearth.tea,undefined);
  leaves=1;start(tea,'leaves');press(1.39,'cup');state.fort.fuel=0;press(2,'drink');
  eq(f.hearth.amount,1);eq(f.hearth.hot,false);near(v.water,0);
  press(.57,'sip');act.stop(f);eq(state.hearth.cups[114],1);
  start(tea,'drink');press(.71,'sip');act.stop(f);eq(state.hearth.tea,undefined);near(v.drunk,.32);
  const steam=scene(120,'sit',{activity:'steam',spot,target:[2,.11,1.46]});
  const lookout=scene(112,'sit',{activity:'view',spot});
  state.fort.fuel=30;v.water=.32;v.reserve=0;
  start(lookout,'lookout');near(camera(f,cam).yaw,spot.yaw-Math.PI/2);
  press(.88,undefined);
  start(steam,'steam');press(.648,'ladle',5);act.stop(f);
  near(v.water,.32);near(state.fort.fuel,30);
  start(steam,'steam');press(.699,'ladle',5);act.stop(f);
  near(v.water,.16);near(state.fort.fuel,29.64);
  start(steam,'steam');press(1.81,'steam');near(v.water,0);near(state.fort.fuel,29.28);
  press(.38,'prime',6);v.reserve=6;press(1.04,'steam');v.water=.08;
  press(.27,'prime');act.stop(f);v.water=1;
  start(steam,'steam');press(.51,'ladle');state.fort.fuel=0;wait(.2);eq(f.hearth.state,'steam');
  near(v.water,1);press(.39,undefined);near(state.fort.fuel,0);
  let walkTo='';act.start(f,steam,cam,{walk:t=>walkTo=t});wait(.39);press(.31,undefined);
  eq(walkTo,'wood');near(v.water,1);
  {
    const slab=scene(143,'dine',{chairs:[{...spot,yaw:0},{...spot,u:-3,yaw:Math.PI}]}),
      jar=scene(121,'rummage',{activity:'taste'}),old=P.econ,craft=P.CRAFT,bag=state.bag;
    let left=null,bites=0,packs=0,unseal=0,stage='pack';
    state.bag={d_fruitcup:1,d_peasoup:1};
    P.econ={...old,tableLeft:()=>left,edible:()=>true,count:id=>state.bag[id]||0,
      ITEMS:{d_fruitcup:{kind:'dish'},d_peasoup:{kind:'dish'}},
      tableBite(p,id,{finish}){
        if(finish){eq(left,id);left=null;}
        else if(state.bag[id]){state.bag[id]--;if(id!=='pickle')left=id;}
        else return false;
        bites++;return true;
      }};
    P.CRAFT={jar:()=>stage,tendJar:k=>{
      if(k==='pack'){packs++;stage='rest';}
      else if(k==='lift'){unseal++;state.bag.pickle=3;stage='short';}
      return true;
    }};
    start(slab,'plate');near(f.hearth.face,0);eq(f.hearth.dish,'d_fruitcup');
    eq(act.aim(f,'ArrowRight',true),true);eq(f.hearth.dish,'d_peasoup');
    press(.881,'bite',9);act.stop(f);eq(bites,0);
    start(slab,'plate');press(.916,'bite',8);act.stop(f);eq(left,'d_fruitcup');eq(bites,1);
    serialize();start(slab,'plate');act.aim(f,'ArrowLeft',true);eq(f.hearth.dish,'d_fruitcup');
    press(1.582,'empty',8);eq(left,null);eq(bites,2);
    press(.818,undefined);
    start(slab,'plate');press(.382,'bite');state.bag.d_peasoup=0;wait(.65);
    eq(f.hearth.state,'bare');eq(bites,2);act.stop(f);
    start(jar,'bare');press(.768,'seal',7);act.stop(f);eq(packs,0);
    start(jar,'bare');press(1.53,'bare',4);eq(packs,1);press(.67,undefined);
    stage='lift';start(jar,'bare');press(1.52,'plate',7);eq(unseal,1);
    press(1.51,'empty',4);eq(bites,3);eq(state.bag.pickle,2);act.stop(f);
    P.econ=old;P.CRAFT=craft;state.bag=bag;
  }}
console.log({frames,cameraSamples,quilts,assertions,writes,results:'drink, refill, interruption, wash, bath, 4 quilts, camera, seat, book, focus, reload, pickup, carry, feed stove, parallel use, ecology, tea, window, steam, table, pantry, telescope'});
