// node scripts/test-tide-coast.cjs [--inventory]
// 在同一个临时建岛槽重放两种方向的实际列车行程，含多次绘制、低帧率和冷岸。
// 同一岛的物理与渲染访问都计入。不能把 Worker 撤销误当成预取完成。
'use strict';
const assert=require('node:assert/strict');
require('node:os').setPriority(16);
const {P,ctx,pet,load}=require('./shared-pose-fixture.cjs')();
for(const name of ['airways','tideway','tideStop','tideCar','tideRide','tideView','tideTrip'])load(name);
const {TIDEWAY:T,TIDE_RIDE:R,TIDE_VIEW:V}=P;
ctx.document={hidden:false};P.save={soon(){}};
for(const s of P.AIRWAYS.all)P.AIRWAYS.shells.set(s,{});
const actor=pet('cat'),inventory=process.argv.includes('--inventory');
const output={inventory,routes:[],total:0};
const round=n=>Math.round(n*1000)/1000;
function run(from,to,hz,lag,draws=1,back=false){
  const start=T.stop(from),end=back?start:T.stop(to),dt=1/hz;
  let reversed=false;
  const fp={keys:new Set(),p:actor},requests=[],stops=[];
  let clock=0,finished=0,slot=null,canceled=0,swaps=0,hidden=0,prev=0,rough=0,window=0;
  const memory=()=>{
    if(!slot)return null;
    const ready=clock>=slot.at;
    return {ready,gpu:ready?{}:null};
  };
  const hooks={
    fp:()=>fp,id:()=>start.id,hold:()=>false,tools(){},
    local(s){
      if(s===start.island)return {gpu:{},ready:true};
      if(slot?.s!==s){
        if(slot&&!memory().ready)canceled++;
        if(slot)swaps++;
        slot={s,begin:clock,at:clock+lag};requests.push(s.key);
      }
      return memory();
    },
    arrive(s){
      assert.equal(s,end.island);assert(s===start.island||memory().ready);
      assert.equal(++finished,1);
    },
  };
  const trip=P.TIDE_TRIP.create(hooks);
  const f=fp.rail=R.start(start);
  Object.assign(f,{view:'eyes',lookPitch:0,lookYaw:0});
  if(back){
    // 只在站台候车、暂停到桌面时，不为未选的行程建岛。
    f.intention='';
    for(let i=0;i<100;i++)trip.step(dt);
    assert.equal(requests.length,0,'候车误占异地缓存');
    R.use(f,'travel',to);
    ctx.document.hidden=true;
    const hold=f.time;
    for(let i=0;i<100;i++)trip.step(dt);
    ctx.document.hidden=false;
    assert.equal(f.time,hold);
    assert.equal(requests.length,0,'后台桌面仍偷跑车站预热');
  }else R.use(f,'travel',to);
  while(fp.rail&&clock<500){
    clock+=dt;output.total++;
    if(back&&!reversed&&f.st!==start&&f.phase==='dwell'){
      // 已经到第一个经停车站，此时改签，原始场景应直接复用。
      trip.act('to:'+from);
      reversed=true;
    }
    const last=f.st,n=requests.length;
    trip.step(dt);
    if(!fp.rail)break;
    let scene;
    for(let i=0;i<draws;i++)scene=V.shore(f,hooks,R.frame(f),dt/draws);
    if(requests.length>n+1)hidden++;
    if(f.st!==last){
      const original=f.st===start;
      stops.push({id:f.st.key,at:round(clock),prior:original?null:round(clock-slot.begin),
        spare:original?null:round(clock-slot.at),weight:round(scene.weight)});
      assert.equal(scene.s,f.st.island);
    }
    if(!f.moving&&f.st!==start){
      if(f.st===last)rough=Math.max(rough,Math.abs(prev-scene.weight));
      if(scene.weight<.999)window++;
    }
    prev=scene.weight;
  }
  assert.equal(finished,1,'旅程没有完整上岸');
  const count=back?1:Math.abs(end.index-start.index);
  assert.equal(stops.length,count+Number(back));
  const result={from,to,back,hz,lag,draws,steps:Math.round(clock*hz),at:round(clock),stops,
    builds:requests.length,canceled,swaps,hidden,rough:round(rough),window};
  output.routes.push(result);
  if(inventory)return;
  assert.equal(canceled,0,'未用上就取消的岛');
  assert.equal(hidden,0,'同帧同时请求了两座外岛');
  assert.deepEqual(requests,stops.filter(s=>s.id!==from).map(s=>s.id),'只应预取每个真实经停点一次');
  assert.equal(swaps,count-1);
  if(lag<10){
    assert(stops.every(s=>s.weight>.999&&(s.id===from||s.spare>0)),'正常建模应在到站前完成');
    assert.equal(window,0,'车窗与下车之间不应退回简模');
  }else{
    assert(window>0,'人工延迟未命中降级');
    assert(rough<.35,'延迟到岸时实景突然弹入');
    assert(prev>.999,'交接到地面时仍是简模');
  }
}
for(const [a,b] of [['home','lake'],['lake','home']]){
  run(a,b,60,2.7);
  run(a,b,12,6.5,2);
}
run('home','brook',30,68);
if(!inventory){
  run('home','lake',30,2.7,1,true);
  run('lake','home',18,5.1,1,true);
}
console.log(JSON.stringify(output));
