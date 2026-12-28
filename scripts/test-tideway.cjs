// node scripts/test-tideway.cjs [证据目录]
// 对正式路线逐点量曲率和轮轨接触。实走座位和泊位另测，几何通过不等同于试玩。
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const window={PP:{}};
for(const id of ['airways','tideway']){
  vm.runInNewContext(fs.readFileSync(path.resolve(__dirname,'../renderer/js/'+id+'.js'),'utf8'),{window},{filename:id});
}
const {TIDEWAY:T,AIRWAYS:A}=window.PP;
const {abs,hypot,ceil,max,min,sin,cos,atan2}=Math;
const angle=a=>atan2(sin(a),cos(a)),epsilon=1e-6;
const data={stops:[],radius:Infinity,maxStep:0,wheel:0,range:0,straight:0,displacement:0,bridges:0,
  speedChange:0,yawSpeed:0,duration:0,minutes:0,limits:[],samples:0,total:T.total,way:T.line.length};
const gap=(a,b)=>hypot(a.x-b.x,a.y-b.y,(a.z-b.z)/T.K);
for(let j=1;j<T.line.length;j++){
  const a=T.line[j-1],b=T.line[j],d=b.s-a.s;
  assert(d>0&&abs(gap(b,a)-d)<epsilon);
  assert(a.z===T.TOP&&b.z===a.z);
  data.radius=min(data.radius,d/abs(angle(b.yaw-a.yaw)));
  data.maxStep=max(data.maxStep,d);
  for(const s of A.all){
    const near=hypot(a.x-s.x,a.y-s.y);
    assert(near>(s.key==='home'||s.key==='metro'?43:32),s.key+' near '+near);
    assert(hypot(a.x-s.port[0],a.y-s.port[1])>13.4,'登艇处 '+s.key);
  }
}
for(const st of T.stops){
  const {berth:b,island:q}=st,from=A.toWorld(q,b.u,b.v,b.z);
  const start=T.bridge(st,0),end=T.bridge(st,st.length);
  assert(hypot(start.x-from[0],start.y-from[1],start.z-from[2])<epsilon);
  assert(gap(end,T.point(st,0,T.BRINK*st.side,st.height))<epsilon);
  if(st.flat){
    assert(['sea','beach'].includes(st.key));
    assert.equal(st.height,T.FLOOR);
    assert(abs(q.h+.4-T.WATER-.17)<epsilon);
    for(let j=0;j<st.path.length;j++){
      const p=st.path[j];
      assert(p.z>=T.WATER+.7);
      if(j&&(p.z-st.path[j-1].z)*(end.z-start.z)<-epsilon)throw Error('坡桥低洼 '+st.key);
    }
  }else assert(st.height>=14.25);
  let R=1e8;
  for(let j=1;j<st.path.length;j++){
    const a=st.path[j-1],b=st.path[j];
    R=min(R,(b.s-a.s)/abs(angle(b.yaw-a.yaw)));
    assert(abs(b.z-a.z)/(T.K*(b.s-a.s))<.182);
    const p=T.point(b,0,1.74),r=T.point(b,0,-1.74);
    const dp=T.local(a,p.x,p.y),dr=T.local(a,r.x,r.y);
    assert(dp[0]>0&&dr[0]>0);
    data.bridges++;
  }
  assert(R>4.8);
  for(let j=-145;j<=145;j++){
    const a=T.point(st,j/10,0),p=T.at(st.s+j/10);
    data.straight=max(data.straight,gap(p,a),abs(angle(p.yaw-st.yaw)));
  }
  const shore=T.car(st.s);
  assert(gap(shore,st)<epsilon&&abs(angle(shore.yaw-st.yaw))<epsilon);
  data.stops.push({key:st.key,x:st.x,y:st.y,s:st.s,height:st.height,R});
}
for(let i=0;i<=T.total;i+=.0375){
  const a=T.car(i);
  for(const truck of a.trucks){
    const q=T.point(a,truck.x,truck.y);
    q.yaw+=truck.yaw;
    for(const t of [-1.16,1.16]){
      const s=i+truck.x+t,axis=T.at(s);
      for(const side of [-1,1]){
        const w=T.point(q,t,side*1.48),rail=T.point(axis,0,side*1.48),[e,h]=T.local(rail,w.x,w.y);
        data.wheel=max(data.wheel,abs(h));
        data.range=max(data.range,abs(e));
      }
    }
  }
  data.samples++;
}
for(const dir of [1,-1]){
  const route=dir>0?[...T.stops]:[...T.stops].reverse();
  for(let n=1;n<route.length;n++){
    const st=route[n-1],leg=T.service(st,dir),duration=leg.run.duration;
    assert.equal(leg.dir,dir);assert.equal(leg.next,route[n]);
    for(const rate of [15,24,30,60,144]){
      let p=T.ride(leg,0);
      assert(gap(st,p)<epsilon&&p.speed===0);
      for(let k=1;k<=ceil(duration*rate);k++){
        const cur=T.ride(leg,k/rate);
        data.speedChange=max(data.speedChange,abs(cur.speed-p.speed)*rate);
        data.displacement=max(data.displacement,gap(p,cur)*rate);
        data.yawSpeed=max(data.yawSpeed,abs(angle(cur.yaw-p.yaw))*rate);
        assert((cur.s-p.s)*dir>=0);
        p=cur;
      }
      assert(gap(p,leg.next)<epsilon&&p.speed===0);
    }
    if(dir===1)data.duration+=duration;
    data.limits.push({from:st.key,to:leg.next.key,duration});
  }
}
data.minutes=data.duration/60;
assert.equal(T.service(T.stops[0],-1).dir,1);
assert.equal(T.service(T.stops.at(-1),1).dir,-1);
const str=JSON.stringify(data,(k,v)=>typeof v==='number'?+v.toFixed(6):v,2);
if(process.argv[2]){
  fs.mkdirSync(process.argv[2],{recursive:true});fs.writeFileSync(path.join(process.argv[2],'alignment.json'),str);
}
console.log(str);
assert(data.maxStep<.6&&data.straight<epsilon);
assert(data.radius>70&&data.wheel<.027&&data.range<.035);
assert(data.speedChange<1.71&&data.displacement<9.81&&data.yawSpeed<.135);
