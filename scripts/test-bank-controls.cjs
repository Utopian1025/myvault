// node scripts/test-bank-controls.cjs [证据目录] [七地逗号分隔] [summer,winter] [test-bank-guide 的季节目录上级]
// 与 test-bank-guide 共用隔离场景和碰撞测具。把事件交给实际注册的监听器，按帧推进真实控制器。
// 在内存里指定每条路线的初始位置。行程中不写位置、按键集合、引导状态或寻路结果。
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
require('node:os').setPriority(16);
const {P,load,context,econ}=require('./isolated-castle.cjs')();
const out=process.argv[2],ids=(process.argv[3]||'jungle,desert,lake,beach,sea,metro,brook').split(',');
const seasons=(process.argv[4]||'summer,winter').split(',');
const replay=process.argv[5];
const events=new Map(),tips=[];
const G=P.G;
let elapsed=0,season='summer';
const epoch=Date.UTC(2026,11,13,2,1);
class Clock extends Date {
  static now(){return epoch+Math.floor(elapsed);}
  constructor(...a){super(...(a.length?a:[Clock.now()]));}
}
Object.assign(context,{atob,Date:Clock,performance:{now:()=>performance.now()+elapsed}});
context.window.addEventListener=(name,fn)=>{
  if(!events.has(name))events.set(name,[]);
  events.get(name).push(fn);
};
context.document.querySelector=()=>null;
Object.assign(P,{save:{soon(){}},ui:{toast(t){tips.push(t);}},season:()=>season,SCENES:{}});
const pet={action:'fp',d:{id:'cat',species:'cat'},name:'岸边',n:{energy:80}};
G.pets=G.all=[pet];G.isle=true;
Object.assign(G.save,{pets:[pet.d],econ:Object.assign(econ,{welcomed:1,fish:2000})});
Object.assign(G.save.settings,{mainId:'cat',fpMouse:false,fpMap:false,fpKeysHide:false});
for(const f of ['econ','craft','civ','life','coffee','country','vellora','metroGoods','portEconomy','metro'])load('js/'+f);
require('./load-landscapes.cjs')(context);
const poses=require('./shared-pose-fixture.cjs')();
P.PROTAGONIST=poses.A;
for(const f of ['coffee3d','basinSurvey','fisheries','fishdex','aqua3d','angling','fieldAtlas'])load('js/'+f);
load('art/walkableRooms');
for(const f of ['homeGrid','homePets','springGuide','bankGuide'])load('js/'+f);
// 仅固定当前离线网格并省略需要 DOM 的工具条。键盘、浮力、逐帧导航和水陆切换均用正式函数。
load('js/island',src=>src.replace('  function voxels() {','  function voxels() { if(vox)return vox;')
  .replace('  function fpBar() {','  function fpBar() { if(!L)return;')
  .replace('  PP.isle = {',`  PP.controlQA={
    prepare(id,mesh){
      S().dest=id;
      const b=voxStart(mesh,id);
      fillVox(b,null);vox=b.V;meshes.main={cpu:mesh};
      navC=navB=voxB=null;
      fp={q:{lv:1},keys:new Set(),p:G.pets[0]};
      // 冷启动时导航尚未构建，交给游戏分帧准备。
    },
    spawn([u,v,z],speed,swim,distance=0){
      S().fpDist=distance;
      S().fpSpeed=speed;
      fpMenu=false;bigMap=null;
      const w=waterAt(u,v);
      fp={p:G.pets[0],q:{u,v,z,lv:1},keys:new Set(),yaw:0,pitch:0,vz:0,bob:0,camD:fpDist(),last:performance.now(),saveT:0,
        swim,under:!!(swim&&w&&z+SWE<w.z),air:false};
      bodyNow=swim?SWH:BODYH;fpSync();
    },
    // 测试给定离屏的地图图例热区，选中动作仍经 mapClick 的正式分支。
    selectAddress(address){
      if(!bigMap)throw Error('地图未打开');
      bigMap.r={x:0,y:0,w:80,h:80,labels:[]};
      bigMap.links=[{x:90,y:0,w:20,h:20,p:{kind:address.gate?'gate':'bank',u:address.u,v:address.v,address}}];
      mapClick(100,10);
    },
    selectSpring(){
      if(!bigMap)throw Error('地图未打开');
      bigMap.r={x:0,y:0,w:80,h:80,cu:24,cv:24,sc:1,X:u=>u+16,Y:v=>v+16,labels:[]};
      bigMap.links=[{x:90,y:0,w:20,h:20,p:{kind:'water',u:25,v:4,t:'林间泉'}}];
      mapClick(100,10);
    },
    get map(){return !!bigMap;},gateAddress,startSpringWalk,springLanding,
    usePress(fn){const prior=L;try{L={vx0:0,vy0:0,vw:912,vh:634};fn();}finally{L=prior;}},
    standing(){const {u,v,z}=fp.q;return !fp.swim&&!fp.under&&!fp.air&&!blocked(u,v,z,BODYH);}
  }; PP.isle = {`));
const D=P.DEST,T=P.controlQA,I=P.isle,B=I.fpDebug,state=()=>I.fpState();
const position=()=>{const {u,v,z}=state().q;return [u,v,z];};
const hdist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const dist=(a,b)=>Math.hypot(hdist(a,b),a[2]-b[2]);
function emit(type,code='',props={}) {
  let caught=false,stop=false;
  const e={type,code,key:code.replace(/^Key/,'').toLowerCase(),target:{tagName:'CANVAS'},
    preventDefault(){caught=true;},stopImmediatePropagation(){stop=true;},...props};
  for(const fn of events.get(type)||[]){
    fn(e);if(stop)break;
  }
  return caught;
}
function down(code){assert(emit('keydown',code),'按键没有被处理 '+code);}
function up(code){emit('keyup',code);}
function tap(code){down(code);up(code);}
function prepare(id){
  const o={season,snow:season==='winter',furn:[],finishes:{},deco:[]};
  P.HARBOR3D.reset();delete econ.metro;
  T.prepare(id,id?D.build(id,o):P.FORT.build(o));
}
function tick(hz=60) {
  elapsed+=1000/hz;
  B.tick(1/hz);
  const f=state(),q=position();
  assert(q.every(Number.isFinite),'坐标异常');
  if(f.swim)assert(B.waterAt(...q)&&!B.bodyHits(...q),'碰撞或离水 '+q);
}

// 第一处供中止、恢复和直接跟游，第二处含桥下、礁缝和非格心历史难点，第三处已能原地上岸。
const cases={
  jungle:[[8.375,27.125,-1.6],[-1.125,22.625,-1.6],[18.875,21.125]],
  desert:[[13.875,17.375,-2.45],[12.625,15.125,-.95],[16.125,13.125],[13.375,14.875]],
  lake:[[21.88,19.94,-5.29],[24.375,25.375,-4.95],[27.375,18.375],[21.875,15.625]],
  beach:[[25.48,3.28,-2.439],[32.14534010599554,10.674371832270175,-.9955635920446366],[23.625,9.625]],
  sea:[[9.473,7.17,-5.381],[7.875,8.875,-7],[35.375,37.625]],
  // 旧港 (36.625, 5.625) 在新海湾底部，地面 z = -14.5。改用足底连续、可步行回门的 -0.5 沙滩。
  metro:[[45.875,25.625,-4.4],[41.375,24.125,-3.4],[31.625,18.125]],
  brook:[[24.375,22.125,-11.9],[23.375,29.125,-.65],[30.875,28.875]]
};
const speeds=[.5,.75,1,1.25,1.5,2,2.5],rates=[90,144,60,120,45,30,24];
const report=[],issues=[];
let f,hz,row;
function setup(id,kind,start,index) {
  tips.length=0;
  hz=rates[index];
  T.spawn(start,speeds[index],true,[0,6,11][index%3]);f=state();
  row={id,season,kind,start,hz,speed:speeds[index],frames:0,stops:[],retries:0};
  assert(B.waterAt(...start)&&!B.bodyHits(...start),'起点不可游 '+start);
}
function frame(){
  tick(hz);row.frames++;
  assert.equal(state(),f);
  if(f.bank)row.retries=Math.max(row.retries,f.bank.retries);
}
function until(done,reason,limit=1800) {
  let n=0;
  while(!done()&&n++<limit)frame();
  assert(done(),reason+' '+JSON.stringify({pos:position(),tips,keys:[...f.keys]}));
}
const pilot=()=>f.keys.has('pilot');
function still(name) {
  emit('keydown','KeyI',{repeat:true});
  assert(!pilot(),name+' 后仍在跟游');
  const p=position();
  for(let i=0;i<4;i++)frame();
  // 松开后浅水区仍有垂直浮力。跟游不能自行恢复，也不能向岸继续移动。
  assert(!pilot()&&hdist(p,position())<1e-6,name+' 后仍有水平位移');
  row.stops.push(name);
}
function begin() {
  const p=position();
  down('KeyI');
  assert(pilot()&&f.bank,'未接到跟游请求');
  emit('keydown','KeyI',{repeat:true});
  until(()=>!pilot()||dist(position(),p)>.015,'未开始跟游');
  assert(pilot()&&f.swim&&f.bank?.path,'还没开始主动中止就丢失路线');
}
function choose(address=T.gateAddress()) {
  if(!T.map)tap('KeyM');
  T.selectAddress(address);
  assert(!T.map);
}
function arrive(automatic,bank) {
  assert(!f.swim&&!pilot()&&!f.bank&&T.standing(),'上岸后仍有游泳状态或无法站立');
  row.land=position();
  if(row.kind==='boat')row.shipAtLand=P.HARBOR3D.pose().part;
  if(automatic)assert(f.mapGoal||f.auto,'未继续地图选定的陆路');
  else choose();
  const start=row.frames;
  function walk(){
    const n=row.frames;
    while(f.auto||f.mapGoal) {
      frame();
      assert(!f.swim,'步行时误入水 '+position());
      assert(row.frames-n<3500,'地面导航超时');
    }
  }
  walk();
  if(bank){
    row.pier=position();row.name=bank.name;
    assert(T.standing()&&hdist(row.pier,bank.stand||[bank.u,bank.v])<.32,'未到达钓位 '+bank.name);
    const cast=B.castAt(null,null,false);
    assert(cast&&hdist([cast.u,cast.v],bank.aim)<.01,'视线偏离钓位落点 '+bank.name);
    row.cast=[cast.u,cast.v];row.distance=f.camD;
    choose();walk();
  }
  const door=T.gateAddress(),p=position(),want=Math.atan2(door.v-p[1],door.u-p[0]);
  const error=Math.abs(Math.atan2(Math.sin(f.yaw-want),Math.cos(f.yaw-want)));
  assert(T.standing()&&hdist(p,door.stand)<.005&&error<.001,'回门坐标或朝向错误 '+p);
  row.end=p;row.faceError=error;row.walkFrames=row.frames-start;
}
function finish(automatic=false,bank=null) {
  down('KeyI');
  const n=row.frames;
  while(f.swim&&pilot()&&row.frames-n<2000)frame();
  assert(f.swim||!pilot(),'站稳后仍占用跟游键');
  up('KeyI');
  assert(!f.swim,'中途失去引导 '+JSON.stringify({pos:position(),tips}));
  row.followFrames=row.frames-n;
  arrive(automatic,bank);
}
function interrupts() {
  emit('keydown','KeyI',{ctrlKey:true});
  emit('keydown','KeyU',{target:{tagName:'INPUT'}});
  assert(!f.bank&&!pilot(),'文字输入或组合键抢走操控');
  const p=position();
  tap('KeyU');
  assert(f.bank&&!pilot());
  emit('keydown','KeyU',{repeat:true});
  until(()=>!!f.bank?.path||!f.bank,'找岸超时');
  assert(f.bank?.path&&hdist(position(),p)<1e-6,'U 不应主动游动');
  row.seekFrames=row.frames;
  tap('KeyU');assert(!f.bank&&!pilot(),'再次按 U 没有清除引导');
  begin();up('KeyI');still('松开');
  begin();emit('blur');still('失焦');up('KeyI');
  begin();down('ArrowRight');frame();up('ArrowRight');up('KeyI');
  assert(!f.bank,'手动转向后路线没有取消');still('转向');
  begin();down('KeyW');frame();up('KeyW');up('KeyI');
  assert(!f.bank,'手动移动后路线没有取消');still('前进');
  begin();down('KeyC');frame();up('KeyC');up('KeyI');
  assert(!f.bank,'下潜后路线没有取消');still('下潜');
  begin();tap('KeyM');up('KeyI');
  assert(T.map);still('打开地图');
  choose();
  assert(f.bank?.goal?.address?.gate&&!pilot(),'水中地图选门没有保留目标');
  finish(true);
}
function nearBank(manual) {
  const [u,v]=position(),water=B.waterAt(u,v);
  const foot=B.shoreAt(u,v,water);
  assert(foot,'原地落岸用例不在浅滩');
  if(row.id==='metro'){
    const service=B.bankServices();
    assert(service.dry(u,v,foot.z),'港湾浅滩必须步行连通城门');
    assert(service.clear(position(),[u,v,Math.max(foot.z,f.q.z)]),'不能穿过栈桥底板上岸');
    row.shore={floor:foot.z,water:water.z};
  }
  if(!manual) {
    tap('KeyU');
    until(()=>!!f.bank?.path||!f.bank,'岸边找路超时');
    assert.equal(f.bank?.path?.length,1,'原地能站稳时不应绕行');
    finish();
  } else {
    // 同帧按 I 和一枚方向键，原生游泳先到岸也应清空 pilot。
    const d=2.16*row.speed/hz;
    const key=[['KeyW',d,0],['KeyA',0,-d],['KeyD',0,d],['KeyS',-d,0]]
      .find(([,x,y])=>B.shoreAt(u+x,v+y,water))?.[0];
    assert(key,'找不到相邻可站立点');
    down('KeyI');down(key);frame();up(key);
    assert(!f.swim&&!pilot()&&!f.bank,'手动上岸后 I 仍在接管');
    up('KeyI');arrive(false);
  }
}


function maps(id,start,index,address) {
  setup(id,address?.gate?'gate':address?'pier':'near',start,index);
  if(address){
    choose(address);
    assert(f.bank?.goal&&!pilot(),'选好地址后应等待 I');
  }
  finish(!!address,address&&!address.gate?address:null);
}
function destinations(id,open) {
  const banks=P.ANGLING.bankList(id);
  if(!replay) {
    banks.forEach((a,i)=>exercise(id,'pier',()=>maps(id,open,i+1,a)));
    return;
  }
  // 只复用起点和目的地，其余一切由真实按键和地图指令重新执行。
  const rows=JSON.parse(fs.readFileSync(path.join(replay,season,id+'.json'),'utf8'));
  assert(rows.length);
  rows.forEach(({mode,start},i)=>exercise(id,'sample',()=>{
    const address=mode==='near'?null:mode==='gate'?T.gateAddress():banks.find(b=>b.name===mode);
    assert(address!==undefined,'钓位不存在 '+mode);
    maps(id,start,i%speeds.length,address);
  }));
}
function movingBoat(){
  const s=P.METRO3D.find(7420);
  T.spawn([s.u,s.v,s.z],1,false);
  const M=P.METRO,m=M.tick(),v=M.manifest();
  assert(v?.items?.length,'无可发船物资');
  assert(M.launch(v,v.items[0].id).ok);
  const ship=M.activeBoat(m),H=P.HARBOR3D;
  assert(ship);
  const a=H.pose();
  setup('metro','boat',cases.metro[0],2);
  finish();
  const b=H.pose();
  row.ship=[a.part,row.shipAtLand,b.part];
  assert(row.shipAtLand>a.part&&b.part>=row.shipAtLand,'船位在跟游时未更新');
}
function home() {
  prepare(null);
  const S=P.FORT.LAKE;
  const emerge=()=>{
    assert(f.atPond,'没有到达敞口');
    T.usePress(()=>tap('KeyE'));
    assert(f.stair&&f.swim,'没有开始扶岸 '+tips.join());
    until(()=>!f.stair,'扶岸后没有离开水面');
    assert(T.standing(),'岸上净空不足');
    const q=position();
    for(let i=0;i<hz;i++)frame();
    assert(T.standing()&&dist(q,position())<.05,'落脚不稳定');
    row.end=position();
  };
  function turn(i){
    const a=i*Math.PI/6;
    for(const depth of [9.085,8.041,10.75,6.935,11.916])for(let k=0;k<38;k++){
      const r=.871-k*.019,u=S.u+Math.cos(a)*S.rx*r,v=S.v+Math.sin(a)*S.ry*r,z=S.z-depth;
      if(P.CITY.inSpring(u,v,.42)&&!B.bodyHits(u,v,z)&&B.surf(u,v,z).z<z-.52)return [u,v,z];
    }
    assert.fail('缺少可游的深水区 '+i);
  }
  for(let i=0;i<12;i++)exercise('home','channel',()=>{
    setup('home','channel',turn(i),i%speeds.length);
    f.yaw=i*Math.PI/6;
    const p=position();
    tap('KeyU');
    assert(f.beacon?.key==='exit'&&!f.bank,'北泉未指向泉口');
    down('KeyI');assert(pilot());
    until(()=>dist(p,position())>.03||!pilot(),'泉口水路未开始移动',hz*4);
    assert(f.swim&&!f.bank&&dist(p,position())>.03);
    up('KeyI');still('松开跟游');
    down('KeyI');until(()=>!pilot()||f.atPond,'没有游回泉口',hz*25);up('KeyI');
    row.at=position();emerge();
  });
  // 先面对岩岸一直按方向键。等碰撞修正把身体引入凹角，再从真实的接触位自救。
  // 用水面投影判断是否被挡住；潜水时即使贴住岩壁仍会有少许竖直浮力。
  for(let i=0;i<12;i++)exercise('home','wall',()=>{
    setup('home','wall',turn(i),(i+3)%speeds.length);
    f.yaw=i*Math.PI/6;
    down('KeyW');
    let prior=position(),stopped=0;
    while(stopped<Math.ceil(hz*.19)&&row.frames<hz*7){
      frame();
      const p=position();
      stopped=hdist(p,prior)*hz<.035?stopped+1:0;
      prior=p;
    }
    up('KeyW');row.edge=position();
    assert(f.swim&&stopped>=Math.ceil(hz*.19),'没有游到深水凹角 '+i);
    tap('KeyU');down('KeyI');
    until(()=>!pilot()||f.atPond,'水底贴墙后无法回岸 '+i,hz*25);up('KeyI');
    row.at=position();emerge();
  });
  const species=Object.keys(poses.P.SPECIES);
  const stand=(i,x,y)=>{
    const p=[x,y,B.surf(x,y,1.096).z],j=i%speeds.length;
    const actor=poses.pet(species[i]);
    Object.assign(pet.d,actor.d);pet.pal=actor.pal;
    tips.length=0;hz=rates[j];
    T.spawn(p,speeds[j],false,[0,6,11][i%3]);f=state();
    row={id:'home',season,kind:row.kind,start:p,species:species[i],frames:0,hz,speed:speeds[j],stops:[],retries:0};
    assert(T.standing()&&Number.isFinite(p[2]),'未站在安全岸边');
    return p;
  };
  species.forEach((id,i)=>exercise('home','entry',()=>{
    const [x,y]=T.springLanding(1).walk.at(-1);
    const p=stand(i,x+(i%2?-.07:.02),y);
    T.startSpringWalk();
    assert(f.auto?.spring&&!f.swim&&dist(p,position())<.001,'岸边按下后提前入水或未响应');
    let wet=false;
    while(f.auto&&row.frames<hz*8){
      const prior=position();frame();
      const d=hdist(prior,position())*hz;
      assert(d<3.54,'落水期间发生位移跳变 '+d);
      row.peak=Math.max(d,row.peak||0);
      assert(f.swim||T.standing(),'脚部进入浅岸实体');
      if(f.swim)wet=true;
      assert(!wet||f.swim,'下潜期间回到陆地');
    }
    assert(f.swim&&f.under&&!f.auto&&f.q.z<S.z-2.63,'沿浅滩下潜失败');
    row.below=position();
    down('Space');until(()=>f.atPond,'未上浮');up('Space');
    emerge();
  }));
  for(const key of ['Escape','KeyA'])for(const wet of [false,true]){
    exercise('home','interrupt',()=>{
      stand(0,25,9.631);T.startSpringWalk();
      // 越过可直接侧步站起的湿砂再横游，避免把正常踏上浅滩误当成未取消。
      until(()=>wet?f.swim&&f.q.v<4.987:f.q.v<8.953,'还没靠岸就中断');
      const p=position();down(key);frame();up(key);
      assert(!f.auto&&!f.stair&&!!f.swim===wet,'手动没有取回控制权 '+[key,wet,f.swim,!!f.auto]);
      for(let n=0;n<14;n++)frame();
      assert(hdist(p,position())<.263,'取消后仍在自动潜水');
      row.stops.push(key+' '+(wet?'水中':'岸上'));
    });
  }
  exercise('home','wade',()=>{
    stand(0,25,9.631);f.yaw=-Math.PI/2;
    down('KeyW');until(()=>f.swim&&f.q.v<4.913,'浅滩不能手动入水',hz*5);up('KeyW');
    down('KeyC');until(()=>f.q.z<S.z-4.3,'手动走入后不能下潜',hz*3);up('KeyC');
    row.deep=position();
    down('Space');until(()=>f.atPond,'手动入水后上潜失败',hz*4);up('Space');
    emerge();
  });
  exercise('home','map',()=>{
    stand(0,24,14.5);tap('KeyM');T.selectSpring();
    until(()=>!f.mapGoal&&!f.auto,'地图未送达泉边',hz*15);
    assert(T.standing()&&hdist(position(),[25,9.631])<.372,'岸上地图误入深水');
    row.at=position();T.startSpringWalk();
    until(()=>!f.auto,'按地图到达后无法下潜');
    assert(f.swim&&f.under,'下潜后不是游泳状态');
    tap('KeyM');T.selectSpring();
    assert(f.beacon&&f.beacon.key==='exit'&&!pilot(),'水下地图未留下返程指向');
    down('KeyI');until(()=>f.atPond,'返程未到浅岸');up('KeyI');
    emerge();
  });
  Object.assign(pet.d,poses.pet('cat').d);
  pet.pal=poses.pet('cat').pal;
}
function exercise(id,kind,fn) {
  row={id,kind,season};
  try{fn();report.push(row);}
  catch(e){
    const problem={...row,error:e.message,at:position(),tips:[...tips]};
    issues.push(problem);console.error(JSON.stringify(problem));
  }
}
for(season of seasons) {
  assert(['summer','winter'].includes(season));
  for(const id of ids) {
    if(id==='home')continue;
    const [open,roof,xy,former]=cases[id],shore=[...xy,D.B[id].wl-.4],idx=Object.keys(cases).indexOf(id);
    prepare(id);
    exercise(id,'pause',()=>{setup(id,'pause',open,2);interrupts();});
    exercise(id,'direct',()=>{setup(id,'direct',roof,idx);finish();});
    if(former)exercise(id,'former',()=>{
      setup(id,'former',[...former,D.B[id].wl-.4],idx);
      assert(!B.shoreAt(...former,B.waterAt(...former)),'旧浅滩仍可站立');finish();
    });
    exercise(id,'still',()=>{setup(id,'still',shore,2);nearBank(false);});
    exercise(id,'manual',()=>{setup(id,'manual',shore,0);nearBank(true);});
    destinations(id,open);
    if(id==='metro')exercise(id,'boat',movingBoat);
    console.log(season,id,report.length,'通过',issues.length,'失败');
  }
  home();
}
if(out){
  fs.mkdirSync(out,{recursive:true});
  fs.writeFileSync(path.join(out,'controls.json'),JSON.stringify({report,issues},null,2));
}
assert.equal(issues.length,0,JSON.stringify(issues.slice(0,3)));
console.log(report.length,'条按键与逐帧路线通过');
