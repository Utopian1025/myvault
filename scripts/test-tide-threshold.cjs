// node scripts/test-tide-threshold.cjs
// 旅客先于实岛网格走到岸边时，核对六站的停步、转身、读档与上岸。
// 驱动正式行程状态机，只把建岛任务换成可控的未到、已到两种时刻。
'use strict';
const assert=require('node:assert/strict');
require('node:os').setPriority(16);
const {P,ctx,pet,load}=require('./shared-pose-fixture.cjs')();
for(const mod of ['airways','tideway','tideStop','tideCar','tideRide','tideTrip'])load(mod);
const {TIDEWAY:T,TIDE_RIDE:R}=P;
ctx.document={hidden:false};
P.save={soon(){}};
for(const s of P.AIRWAYS.all)P.AIRWAYS.shells.set(s,{});
const info={cases:0,steps:0,restores:0,maxStep:0,rests:{},hand:[]};
const hero=pet('cat');
function transfer(st,dt,which){
  const old=T.stops[st.index?st.index-1:1];
  const fp={keys:new Set(),p:hero};
  const here=which==='same';
  const manual=which==='turn',jobs=[];
  let ready=manual||which==='warm'||which==='late',landings=0,expired=false,version=1;
  const trip=P.TIDE_TRIP.create({
    fp:()=>fp,id:()=>here?st.id:old.id,hold:()=>false,
    local(s,verify){
      if(which==='late'&&!expired&&verify&&fp.rail.returned){ready=false;expired=true;}
      return s===st.island&&ready?{gpu:{},ready,hallKey:st.key==='home'&&!here?version:null}:null;
    },tools(){},
    warmHall(i){
      jobs.push([version,i,fp.rail.time,fp.rail.y]);
      assert.equal(R.save(fp.rail)._hall,undefined,'预备状态不可写入存档');
      return i===10;
    },
    arrive(s,last,b){
      assert.equal(s,st.island);
      assert.equal(b.u,st.berth.u);assert.equal(b.v,st.berth.v);
      assert(ready||here,'岛还没接过身体');
      assert.equal(++landings,1);
    }
  });
  const rail=fp.rail=R.start(st,{auto:false,d:st.length-.09,yaw:Math.PI/2});
  Object.assign(rail,{exited:true,view:'eyes',lookPitch:0,lookYaw:0});
  R.use(rail,'return');
  const gap=()=>R.upper(st)-fp.rail.y;
  function step(t){
    for(let i=0;i<Math.ceil(t/dt)&&fp.rail;i++){
      const f=fp.rail,y=f.y;
      trip.step(dt);
      assert(R.stand(f,f.x,f.y),'站位离开桥板');
      assert(Math.abs(f.y-y)<=dt*4.751,'桥上跳步');
      info.maxStep=Math.max(info.maxStep,Math.abs(f.y-y));
      info.steps++;
    }
  }
  if(manual){
    // 按住前进键环视到身后，真实位移会离开岸口，不应继续预备。停住、换季后按原方向上岸。
    trip.press('KeyW');step(dt);
    assert.equal(jobs.length,0,'轻点即预备');
    step(.58);
    const count=jobs.length,s=gap();
    if(st.key==='home')assert(count>0);else assert.equal(count,0);
    trip.look(Math.PI,0);step(.286);
    assert(gap()>s+.75,'手动环视未带动真实脚步');
    assert.equal(jobs.length,count,'背向岸口走仍在预备');
    trip.up('KeyW');step(.31);
    assert.equal(jobs.length,count,'停步仍在预备');
    trip.look(-Math.PI,0);trip.press('KeyW');step(.47);
    version++;step(dt);
    assert.equal(fp.rail?._hall?.i||0,0,'新布置沿用旧进度');
    step(st.length/3+1.4);
    trip.up('KeyW');
    const next=jobs.filter(q=>q[0]===version);
    if(st.key==='home')assert.deepEqual(next.map(q=>q[1]),Array.from({length:11},(_,i)=>i));
    else assert.equal(jobs.length,0);
    info.hand.push({id:st.key,dt,started:count,renewed:next.length});
  }else step(st.length/3.44+1.2);
  if(which==='late'){
    assert(expired&&!ready&&fp.rail&&!fp.rail.returned&&gap()<.011,'末步过期应交回桥面控制');
    trip.press('KeyS');step(.373);trip.up('KeyS');
    assert(gap()>.94&&!fp.rail.intention,'末步换季被困在桥上');
    trip.press('KeyR');ready=true;step(2.4);
  }else if(!ready&&!here){
    assert(fp.rail&&gap()>=Math.min(5.73,st.length*.58)&&gap()<6.01,'冷岸过早抵近简模');
    assert.equal(fp.rail.intention,'leave');
    assert.equal(fp.rail.speed,0);
    info.rests[st.key]=gap();
    const hold=gap();
    if(which==='resume'||which==='lip'){
      if(which==='lip')fp.rail.y=R.upper(st)-1.17;
      const prev=gap(),data=JSON.parse(JSON.stringify(R.save(fp.rail)));
      fp.rail=R.restore(data);
      assert(fp.rail);
      info.restores++;
      step(2);
      assert(Math.abs(gap()-prev)<1e-5,'存档重开时被拉退');
    }else if(which==='back'){
      trip.press('KeyS');step(.316);trip.up('KeyS');
      assert(gap()>hold+.84&&!fp.rail.intention,'没有及时交回控制');
      trip.press('KeyR');step(1.16);
      assert(Math.abs(gap()-hold)<1e-4);
    }else if(which==='manual'){
      trip.press('KeyW');step(2.1);trip.up('KeyW');
      assert(gap()<.001&&!fp.rail.returned);
      trip.press('KeyS');step(.436);trip.up('KeyS');
      assert(gap()>1.17,'手动走到边界后不能回头');
      trip.press('KeyR');
    }else if(which==='cancel'){
      trip.press('KeyE');step(.7);
      ready=true;
      step(.92);
      assert(!fp.rail.intention&&Math.abs(gap()-hold)<1e-5);
      trip.press('KeyR');
    }else if(which==='reverse'){
      R.use(fp.rail,'travel',old.key);
      step(.438);
      assert(gap()>hold+.35,'改签后无法回车');
      trip.press('KeyR');
    }
    ready=true;
    step(3.94);
  }
  assert.equal(landings,1,[st.key,dt,which].join('/'));
  assert.equal(fp.rail,null);
  info.cases++;
}
for(const s of T.stops)for(const dt of [1/60,1/18,.112])for(const key of
  ['warm','same','empty','manual','resume','lip','back','cancel','reverse','late','turn'])transfer(s,dt,key);
console.log(JSON.stringify(info));
