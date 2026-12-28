// node scripts/test-city-wake.cjs
// 用林间泉的正式避人逻辑，在两个方向、三个帧率下复跑独游、群游和春季幼鱼。
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict');
const env=vm.createContext({console,performance,setInterval(){},PP:{G:{},ACTIONS:{}}});
env.window=env;
for(const id of ['isle3d','fort_city','botany']){
  const file=path.resolve(__dirname,'../renderer/js',id+'.js');
  vm.runInContext(fs.readFileSync(file,'utf8'),env,{filename:file});
}
const {swimWake}=env.PP.CITY;
function run({rate,sp,orbit,len,school=0,sign,angle}){
  const speed=sp*sign,count=school||1;
  const spread=school?Math.min(.4,.85*len+.08,.36*orbit):0;
  const c={orbit,sp:speed,school,len,category:school?'school':'fish',u:10,v:21,z:-6,spread};
  const stride=school?Math.min(.97,Math.max(school>7?.159:.21,1.02*len/orbit)):0;
  // 只守候原来的 22 秒会漏看青鳉不足一圈的后半程，基准组根本没游到镜头附近。
  const hold=Math.max(25,Math.ceil(3+2*Math.PI/Math.abs(speed))),end=hold+12;
  const previous=[];
  let nearest=Infinity,old=Infinity,fastest=0,spin=0;
  for(let k=0;k<=rate*end;k++){
    const t=k/rate,phase=t*speed+.171;
    const moving=t>hold?t-hold:0,distance=orbit+Math.min(7,moving*1.73);
    const eye=[10+Math.cos(angle)*distance,21+.72*Math.sin(angle)*distance,-6];
    const w=swimWake(c,t,eye,phase);
    assert(w.scale>=.229&&w.scale<=1,'半径失控');
    if(school)assert.equal(w.scale,1,'鱼群不能缩短间距');
    for(let i=0;i<count;i++){
      const base=phase+i*stride,a=base+w.extra,lane=school?Math.sin(i*2.1)*spread:0;
      const r=orbit*w.scale;
      const u=c.u+w.x+Math.cos(a)*(r+lane),v=c.v+w.y+Math.sin(a)*(r*.72+lane*.65);
      assert(Math.abs(u-c.u)<=orbit+spread+1e-7&&Math.abs(v-c.v)<=orbit*.72+spread+1e-7,'偏离整圈安全范围');
      const yaw=Math.atan2((orbit*.72+lane*.65)*Math.cos(a),-(orbit+lane)*Math.sin(a))+(speed<0?Math.PI:0)+w.steer[i];
      if(k>0){
        const prev=previous[i],turn=Math.atan2(Math.sin(yaw-prev.yaw),Math.cos(yaw-prev.yaw));
        spin=Math.max(spin,Math.abs(turn)*rate);
        fastest=Math.max(fastest,Math.hypot(u-prev.u,v-prev.v)*rate);
      }
      if(t>3&&t<hold){
        nearest=Math.min(nearest,Math.hypot(u-eye[0],v-eye[1]));
        old=Math.min(old,Math.hypot(c.u+Math.cos(base)*(orbit+lane)-eye[0],c.v+Math.sin(base)*(orbit*.72+lane*.65)-eye[1]));
      }
      previous[i]={yaw,u,v};
    }
    if(k===rate*end){
      assert(Math.hypot(w.x,w.y,w.turn,w.rate,1-w.scale,w.pace-1)<.001,'离人后没有恢复');
      assert.equal(swimWake(c,t,eye,phase),w);
    }
  }
  const round=n=>+n.toFixed(4);
  return {near:round(nearest),old:round(old),speed:round(fastest),turn:round(spin)};
}
const cases=[
  {sp:.373,len:.71,orbit:1.3},
  {sp:.2,len:.5,orbit:.36},
  {sp:.439,len:.28,orbit:1.35,school:6},
  {sp:.529,len:.14,orbit:1.078,school:12},
  // 继续覆盖原先的高密群与超大个体，再复核实际树根泉池的泳弧和量尺。
  {sp:.176,len:4/45,orbit:.913,school:4},
  {sp:.251,len:9/45,orbit:1.752,school:4},
  {sp:.193,len:7/45,orbit:1.186,school:2},
  {sp:.193,len:7/45,orbit:.971,school:2},
  {sp:.196,len:.617,orbit:1.083},
  {sp:.251,len:7/45,orbit:1.752,school:5},
  {sp:.209,len:60/45,orbit:2.067},
  {sp:.213,len:16/45,orbit:.891}
];
const logs=[];
for(const q of cases){
  const tests=[];
  for(const sign of [-1,1])for(const angle of [.176,1.479]){
    const series=[30,60,144].map(rate=>run({...q,sign,angle,rate}));
    tests.push(...series);
    const nearest=series.map(row=>row.near);
    assert(Math.max(...nearest)-Math.min(...nearest)<.026,'不同帧率下的避让距离变化过大');
  }
  const near=Math.min(...tests.map(q=>q.near)),old=Math.max(...tests.map(q=>q.old));
  const speed=Math.max(...tests.map(q=>q.speed)),turn=Math.max(...tests.map(q=>q.turn));
  assert(near>.38&&near>old+.172,'没有给镜头让出距离');
  assert(speed<2.06&&turn<2.75,'避让滑步或转向太快');
  logs.push({...q,near,old,speed,turn});
}
assert.equal(swimWake({orbit:0},1,[0,0,0],0),null);
assert.equal(swimWake({orbit:0,category:'bottom',id:'mussel',u:0,v:0,z:0},1,[0,0,0],0),null);
assert.equal(swimWake({orbit:1,len:.6,u:0,v:0,z:0},1,[23,41,0],0),null);
function transect(len,orbit,speed,sign,offset,heading,rate=60){
  const c={id:'fish',len,orbit,sp:speed*sign,category:'fish',u:10,v:10,z:-6};
  let near=1e4,fast=0,spin=0,prev,notIn=0,impact=0;
  for(let k=0;k<=rate*9;k++){
    const t=k/rate,dx=(t-4.5)*2.41,dy=offset*orbit,a=heading,px=10+dx*Math.cos(a)-dy*Math.sin(a),py=10+dx*Math.sin(a)+dy*Math.cos(a);
    const base=t*c.sp+heading*4.878,eye=[px,py,-6];const w=swimWake(c,t,eye,base);
    const ph=base+(w?.extra||0),r=orbit*(w?.scale??1);
    const x=10+(w?.x||0)+r*Math.cos(ph),y=10+(w?.y||0)+r*.72*Math.sin(ph);
    const yaw=Math.atan2(Math.cos(ph)*.72,-Math.sin(ph))+(sign<0?Math.PI:0)+(w?.steer?.[0]||0);
    const gap=Math.hypot(px-x,py-y);
    near=Math.min(near,gap); if(gap<.19+len*.29)impact++;
    if(Math.abs(x-10)>orbit+1e-5||Math.abs(y-10)>orbit*.72+1e-5)notIn++;
    if(prev){
      const d=Math.hypot(x-prev.x,y-prev.y)*rate;
      const turn=Math.abs(Math.atan2(Math.sin(yaw-prev.yaw),Math.cos(yaw-prev.yaw)))*rate;
      fast=Math.max(fast,d);spin=Math.max(spin,turn);
    }
    prev={x,y,yaw};
  }
  return {near,fast,spin,notIn,impact};
}
const crossing={passes:0,min:Infinity,peak:0,turn:0};
for(const rate of [30,60,144])for(const sign of [1,-1]){
  for(const offset of [0,.4,.8,1.12,-.25,-.637])for(let i=0;i<9;i++){
    const q=transect(2.273,2,.311,sign,offset,i*Math.PI/4.5,rate);
    crossing.passes++;
    crossing.min=Math.min(crossing.min,q.near);
    crossing.peak=Math.max(crossing.peak,q.fast);
    crossing.turn=Math.max(crossing.turn,q.spin);
    assert(!q.notIn&&!q.impact,'极大鱼体出界或贴脸 '+JSON.stringify(q));
  }
}
assert(crossing.peak<3.82&&crossing.turn<2.64,'大鱼迎面时急转');
const entering={u:24,v:5,z:-11,orbit:1.5,len:2.273,sp:.31};
const first=swimWake(entering,8,[25.5,5,-11],0);
assert(Math.hypot(1.5*Math.cos(first.extra)-1.5,1.08*Math.sin(first.extra))>1.6,'首帧落入鱼身');
console.log(JSON.stringify({passed:true,tests:cases.length*12,crossing,logs},null,2));
