// node scripts/test-tide-car-controls.cjs [--dense]
// 只读正式运动网格。沿双向每一站量实轴、活动端、闸柄、支承和内窗净空。
'use strict';
require('node:os').setPriority(16);
const assert=require('node:assert/strict');
const {tree,box,query}=require('./nearby-triangles.cjs');
const {P,load,pet}=require('./shared-pose-fixture.cjs')();
for(const mod of ['airways','tideway','tideCar','tideRide','tideStop'])load(mod);
const T=P.TIDE_CAR,A=P.TIDEWAY,R=P.TIDE_RIDE,K=A.K;
const {abs,atan2,min,max,cos,sin,hypot}=Math;
const dense=process.argv.includes('--dense');
const near=(v,w,tolerance=1e-6)=>assert(abs(v-w)<=tolerance,[v,w].join(' ≠ '));
const rest=T.motion(),body=T.body(),truck=T.trucks();
const report={faces:(body.p.length+2*truck.p.length+rest.p.length)/9,routes:[],
  frames:0,restores:0,checked:0,collision:0,staticDrift:0,delta:0,normal:0,radius:0,angles:[],windows:[]};
assert(report.faces<=52000,'实车总预算超额 '+report.faces);
// 在停稳状态读取调速杆的实木握把、轮柄与表针。用相对轴心的构型求转角，
// 不要求模型暴露动画时钟或刻意增加拾取组。
const ends=[-1,1],sets=[{},{}];
const aux=(s,part)=>sets[s<0?0:1][part];
for(const s of ends){
  const out=sets[s<0?0:1];Object.assign(out,{lever:[],brake:[],dial:[]});
  for(let i=0;i<rest.p.length;i+=3){
    const x=rest.p[i]*s,y=rest.p[i+1]*s,z=rest.p[i+2];
    if(x>9.046&&x<9.312&&y>1.036&&y<1.401&&z>5.779&&z<6.791)out.lever.push(i);
    if(x>8.819&&x<8.991&&y>1.03&&y<1.5&&z>4.398&&z<5.331)out.brake.push(i);
    if(abs(x-9.242)<.000001&&y>1.581&&y<1.996&&z>5.485&&z<6.414)out.dial.push(i);
  }
  assert.equal(out.dial.length,3);
  assert(out.lever.length>=90&&out.brake.length>=48);
  for(const name of ['lever','brake'])assert.equal(out[name].length%3,0);
}
for(const part of ['lever','brake','dial'])assert.equal(aux(-1,part).length,aux(1,part).length);
const center=(m,part,s,i)=>part==='lever'?[m.p[i]*s-9.179,(m.p[i+2]-5.858)/K]:
  [m.p[i+1]*s-1.264,(m.p[i+2]-4.872)/K];
const vec=(m,s,part,i)=>[m.n[i+(part==='lever'?0:1)]*s,m.n[i+2]];
const mark=(s,part)=>{
  let idx=-1,size=0;
  for(const i of aux(s,part)){
    const r=hypot(...center(rest,part,s,i));
    if(r>size){idx=i;size=r;}
  }
  return idx;
};
const ref=ends.map(s=>['lever','brake'].map(part=>mark(s,part)));
function angle(m,s,part){
  const i=ref[s<0?0:1][part==='lever'?0:1];
  const [x,y]=center(rest,part,s,i),[u,v]=center(m,part,s,i);
  return atan2((x*v-y*u)*(part==='lever'?-1:1),x*u+y*v);
}
function triangle(p,i){return box(p.slice(i,i+3),p.slice(i+3,i+6),p.slice(i+6,i+9));}
const panel=[],crown=[],under=[];
for(let i=0;i<body.p.length;i+=9){
  const t=triangle(body.p,i);
  if(t.Z>4.1&&t.z<6.939&&(t.x<-8.723||t.X>8.723))panel.push(t);
  if(t.Z>5.1)crown.push(t);
  if(t.z<2.493)under.push(t);
}
const cabinetry=tree(panel),visor=tree(crown),chassis=tree(under),issues={};
function check(m,s,part,alpha){
  // 铜弧排与棘轮轴是实际的销接面，轮辐末端压住轮圈。检查活动握把和
  // 调速杆的外段，近轴按半径与法线验证，避免把正确的轴孔接触记作相交。
  const sign=part==='lever'?-1:1,c=cos(sign*alpha),sn=sin(sign*alpha),indices=aux(s,part);
  for(const i of indices){
    const [x,y]=center(rest,part,s,i),[u,v]=center(m,part,s,i);
    const [X,Y]=vec(rest,s,part,i),[U,V]=vec(m,s,part,i);
    report.radius=max(report.radius,hypot(u-x*c+y*sn,v-x*sn-y*c));
    report.normal=max(report.normal,hypot(U-X*c+Y*sn,V-X*sn-Y*c));
    const j=i+(part==='lever'?1:0);
    near(m.p[j],rest.p[j]);near(m.n[j],rest.n[j]);report.checked++;
    if(i%9)continue;
    const t=triangle(m.p,i);
    if(part==='lever'?t.z<=5.971:min(abs(t.x),abs(t.X))>8.89)continue;
    query(cabinetry,t,q=>{
      report.collision++;
      issues[part]??={s,alpha,t,q};
    });
  }
}
function sampling(leg,seconds,verify=true){
  const p=A.ride(leg,seconds);
  const m=T.motion({t:seconds,dir:leg.dir,speed:p.speed,distance:p.s,trucks:p.trucks});
  const a=angle(m,leg.dir,'lever'),b=angle(m,leg.dir,'brake');
  report.frames++;
  if(verify){
    check(m,leg.dir,'lever',a);check(m,leg.dir,'brake',b);
    for(const part of ['brake','lever'])for(const i of aux(-leg.dir,part)){
      for(let j=i;j<i+3;j++)report.staticDrift=max(report.staticDrift,abs(m.p[j]-rest.p[j]),abs(m.n[j]-rest.n[j]));
    }
    for(const s of ends){
      const needle=aux(s,'dial'),i=needle[2];
      const target=Math.PI*(1.147-1.272*min(abs(p.speed)/12,1));
      near(m.p[i]*s,9.242);near(m.p[i+1]*s,1.785+.137*cos(target));near(m.p[i+2],5.934+K*.137*sin(target));
    }
  }
  return [a,b];
}
for(const run of A.runs)for(const dir of ends){
  const leg=A.service(dir<0?run.to:run.from,dir),duration=run.duration,hz=dense?60:12;
  const n=Math.ceil(duration*hz),count=report.frames;
  const times=[0,.49*run.accel,duration/2,duration-.49*run.accel,duration];
  const p=times.map(t=>sampling(leg,t));
  near(p[0][0],0);near(p[0][1],0);near(p[4][0],0);near(p[4][1],0);
  assert(p[1][0]>p[2][0]&&p[2][0]>.23&&p[3][0]<-.02);
  assert(p[2][1]<p[3][1]-.5&&p[1][1]<p[3][1]-.5);
  if(!report.angles.length)report.angles=p;
  else p.forEach((row,i)=>row.forEach((v,j)=>near(v,report.angles[i][j])));
  let prev=p[0];
  for(let i=1;i<=n;i++){
    const t=duration*i/n;
    const q=sampling(leg,t,i%13===0);
    report.delta=max(report.delta,abs(q[0]-prev[0]),abs(q[1]-prev[1]));
    prev=q;
  }
  const f=R.start(leg.st);
  if(leg.dir!==f.dir)R.use(f,'reverse');
  R.use(f,'window',2);
  let elapsed=0;
  while(!f.moving&&elapsed++<3000)R.step(f,1/60);
  assert(f.moving&&f.dir===leg.dir);
  for(const sec of times.slice(1,-1)){
    while(f.moving&&f.timer<sec)R.step(f,1/60);
    const copy=R.restore(R.save(f));assert(copy?.moving);
    const motion=q=>T.motion({t:q.time,distance:q.train.s,dir:q.dir,speed:q.train.speed,trucks:q.train.trucks});
    const a=motion(f),b=motion(copy);
    for(const s of ends)for(const part of ['lever','brake','dial'])for(const j of aux(s,part)){
      near(a.p[j],b.p[j]);near(a.p[j+1],b.p[j+1]);near(a.p[j+2],b.p[j+2]);
    }
    report.restores++;
  }
  report.routes.push([leg.st.key,leg.next.key,report.frames-count]);
}
assert(report.delta<(dense?.059:.275),'调速手柄跳变 '+report.delta);
assert(report.radius<1e-6&&report.normal<1e-6&&report.staticDrift===0);
// 量转向架的整段回转，避开本应嵌入身梁的中心销。
let turns=0;
for(const s of ends)for(let j=-12;j<=12;j++){
  const a=j*.097/12,c=cos(a),v=sin(a),src=truck.p,q=[];
  for(let i=0;i<src.length;i+=3)q.push(6.8*s+c*src[i]-v*src[i+1],v*src[i]+c*src[i+1],src[i+2]);
  for(let i=0;i<q.length;i+=9){
    const t=triangle(q,i);
    if(t.Z<1)continue;
    query(chassis,t,u=>{
      const pin=(h,r)=>[h.a,h.b,h.c].every(([x,y])=>hypot(x-6.8*s,y)<=r);
      if(u.z>=2.309&&t.z>=2.086&&pin(t,.393)&&pin(u,.539))return;
      report.collision++;issues.axle??={s,a,t,u};
    });
  }
  turns++;
}
report.turns=turns;
// 把装在门轨外侧的门扇和两侧暗槽、止挡逐一交叉测量。连同半开、快关、
// 压紧末段在内检查双向运动，不让座席的射线通过掩盖门角或端头的相交。
let panels=0;
for(const side of ends){
  const outside=[];
  for(let i=0;i<body.p.length;i+=9){
    const t=triangle(body.p,i);
    if(t.X<-3.42||t.x>3.42||t.Z<2.9||t.z>12.34)continue;
    if((side>0?t.Y:-t.y)>3.13)outside.push(t);
  }
  const stoppers=tree(outside);
  for(let h=0;h<=60;h++){
    const m=T.motion({doorSide:side,open:h/60,t:h/60});
    for(let i=0;i<m.p.length;i+=9){
      if(m.p[i+1]*side<3.14)continue;
      const t=triangle(m.p,i);panels++;
      query(stoppers,t,u=>{
        report.collision++;issues.door??={side,h,t,u};
      });
    }
  }
}
report.panels=panels;
// 两端正常站立，中央观察轨面和天空。独立取八种体型和宽高差异的眼高。
for(const sp of ['cat','chick','polarbear','dragon','tiger','albatross','turtle','hippo']){
  let clear=0,total=0;
  for(const s of ends){
    const p=T.pose(pet(sp),{x:8.352*s,y:0,z:T.floor,yaw:s<0?Math.PI:0,t:20});
    for(let j=-10;j<=10;j++)for(const h of [-.19,-.09,0,.19]){
      const {eyes:q}=p,far=[q[0]+25*s,q[1]+25*j*.052,q[2]+25*K*h];
      let blocked=false;
      query(visor,box(q,far,far),()=>blocked=true);
      if(!blocked)clear++;
      total++;
      if(abs(j)<8&&blocked)issues.window??={sp,s,j,h,q,far};
    }
  }
  report.windows.push({sp,clear,total});
}
console.log(JSON.stringify({report,issues},(k,v)=>typeof v==='number'?+v.toFixed(7):v));
assert.equal(Object.keys(issues).length,0,JSON.stringify(issues).slice(0,1200));
