// node scripts/test-tide-ride.cjs 目录 [30,60,15]
// 独立时间步检验，和浏览器从地图出发按键走完整路两套证据分开保存。
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const window={PP:{}};
for(const key of ['airways','isle3d','tideway','tideStop','tideCar','tideRide']){
  vm.runInNewContext(fs.readFileSync(path.resolve(__dirname,'../renderer/js/'+key+'.js'),'utf8'),{window},{filename:key});
}
const {TIDEWAY:T,TIDE_RIDE:R,TIDE_CAR:C}=window.PP;
const {hypot,abs,min,max}=Math;
const log={tests:0,saves:0,bad:[],passengers:0,steps:0,switches:0,restore:0,snap:0,samples:[],zones:{},phases:{}};
function feet(f){
  const p=R.frame(f);return T.point(p.base,p.x,p.y,p.z);
}
function problem(what,f,a){
  log.bad.push({what,f:R.save(f),a});throw Error(what);
}
function tick(f,hz,k,input={}){
  const a=feet(f),last=f.st.key;
  R.step(f,1/hz,input);
  const b=feet(f),move=hypot(a.x-b.x,a.y-b.y,(a.z-b.z)/T.K)*hz;
  const area=R.station(f);log.zones[area]=(log.zones[area]||0)+1;
  log.phases[f.phase]=(log.phases[f.phase]||0)+1;
  if(last!==f.st.key)log.switches++;
  if(!R.stand(f,f.x,f.y))problem('撞到站车或未打开门',f);
  if(!Number.isFinite(move)||move>14)problem('位移异常',f,move);
  if(f.moving&&(!R.inside(f)||f.door!==0)||f.hoist.topOpen&&abs(f.hoist.z-f.st.height)>.09||
    f.hoist.bottomOpen&&abs(f.hoist.z-T.FLOOR)>.09)problem('门和运动不同步',f);
  log.snap=max(log.snap,move);
  if(k%max(1,Math.ceil(hz*.51))===0&&!f.returned){
    const saved=JSON.parse(JSON.stringify(R.save(f))),g=R.restore(saved);
    if(!g||g.st!==f.st||g.next!==f.next||g.phase!==f.phase||g.y!==f.y||
      abs(g.train.s-f.train.s)>.00001||g.sit!==f.sit||g.seat!==f.seat||
      abs(g.hoist.z-f.hoist.z)>.0001)problem('重读错站、错座或位置变化',f,g&&R.save(g));
    log.saves++;
    if(log.saves%3===0){f=g;log.restore++;}
  }
  log.steps++;
  return f;
}
function single(st,to,hz){
  let f=R.start(st);
  R.use(f,'travel',to.key);
  const estimate=R.tripTime(f,to);
  let n=0,depart=null,arrival=null;const seq=[f.st.key];
  for(;!f.returned&&n<hz*303;n++){
    f=tick(f,hz,n);
    if(seq.at(-1)!==f.st.key)seq.push(f.st.key);
    if(depart==null&&f.phase==='run')depart=f.time;
    if(arrival==null&&f.st===to)arrival=f.time;
  }
  const error=abs((arrival-depart)-estimate);
  log.samples.push({from:st.key,to:to.key,seq,n,hz,time:f.time,estimate,depart,arrival,error});
  if(depart==null||arrival==null||error>(seq.length-1)*4/hz+.05)problem('与票面车程不符',f,{error});
  if(!f.returned||f.st!==to||seq.length!==1+abs(st.index-to.index))problem('未到指定岸口',f);
  log.tests++;
}
function seating(id,hz){
  let f=R.start(T.stops[0]);
  R.use(f,'window',id);
  let n=0;
  const wait=(limit,fn,op)=>{let j=0;while(j++<hz*limit&&!fn())f=tick(f,hz,++n);if(!fn())problem(op,f,id);};
  wait(31,()=>f.sit===1&&f.seat===id,'未坐到所选的窗边');
  R.use(f,'swap');
  wait(14,()=>f.sit===1&&f.seat!==id&&C.seats[f.seat]?.x===C.seats[id].x,'无法换边');
  R.use(f,'stand');
  wait(1.22,()=>f.seat===-1,'无法起身');
  wait(19,()=>f.moving,'列车没有驶离');
  R.use(f,'return');
  wait(80,()=>f.returned,'半途选下站未能到岸');
  log.passengers++;
}
function changeMind(st,dir,hz){
  const f=R.start(st,{dir});
  const past=f.next;
  let n=0;
  while((!f.moving||f.timer<f.leg.run.duration*.587)&&n<hz*95)tick(f,hz,n++);
  assert(f.moving);
  const estimate=R.tripTime(f,st),start=f.time;
  R.use(f,'travel',st.key);
  let turned=false;
  while(n<hz*234){
    tick(f,hz,n++);
    if(f.st===past)turned=true;
    if(turned&&f.st===st)break;
  }
  const error=abs(f.time-start-estimate);
  if(!turned||f.st!==st||error>6/hz+.05)problem('中途改站折返预估不准',f,{estimate,error});
  (log.changes||=[]).push({st:st.key,through:past.key,estimate,error,hz});
}
try{
  for(const hz of (process.argv[3]||'30,60,15').split(',').map(Number)){
    for(const st of T.stops)for(const to of T.stops)if(st!==to)single(st,to,hz);
    for(const {id} of C.seats)seating(id,hz);
    for(const st of T.stops)for(const d of [-1,1])if(T.stops[st.index+d])changeMind(st,d,hz);
  }
  assert.deepEqual(log.bad,[]);
}finally{
  fs.mkdirSync(process.argv[2],{recursive:true});
  fs.writeFileSync(path.join(process.argv[2],'passengers.json'),JSON.stringify(log,null,2));
  console.log(JSON.stringify({...log,samples:log.samples.length,changes:log.changes?.length}));
}
