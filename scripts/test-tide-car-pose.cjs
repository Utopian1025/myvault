// node scripts/test-tide-car-pose.cjs --all [--ids=0,1] [--dense] [--walk] [--pan] [--route-only --look] [--pair] [--strict]
// 用正式旅人、实际服装和运动门板，检查坐车、窗边转身与过门。仅在内存中组装。
'use strict';
require('node:os').setPriority(16);
const assert=require('node:assert/strict');
const {tree,box,query}=require('./nearby-triangles.cjs');
const {P,M,pet,load}=require('./shared-pose-fixture.cjs')();
load('tideCar');
const T=P.TIDE_CAR,K=2.83/1.155;
const option=k=>process.argv.find(s=>s.startsWith('--'+k+'='))?.split('=')[1];
const flag=k=>process.argv.includes('--'+k);
const species=flag('all')?Object.keys(P.FOLK_RIG.wear):(option('species')||'cat,chick,hippo,dragon,polarbear').split(',');
const ids=(option('ids')||'0,1').split(',').map(Number);
const MA=Object.fromEntries(Object.entries(M.MAT).map(([k,v])=>[v,k]));
const body=T.body(),work={};
const round=(k,v)=>typeof v==='number'?+v.toFixed(6):v;
const {sin,cos,max,min,hypot,PI,abs}=Math;
const gap=(p,q)=>hypot(p[0]-q[0],p[1]-q[1],(p[2]-q[2])/K);
const norm=(p,q)=>hypot(...p.map((v,i)=>v-q[i]));
function build(side){
  if(work[side])return work[side];
  const faces=[];
  for(const m of [body,T.motion({doorSide:side,open:side?1:0})]){
    const p=m.p,at=j=>[p[j],p[j+1],p[j+2]];
    for(let j=0;j<p.length;j+=9){
      const b=box(at(j),at(j+3),at(j+6));
      if(b.Z<=T.floor+.019||b.z>11.7)continue;
      b.id=m.m[j/3]>>5;b.mat=MA[m.m[j/3]&31];b.idx=j/9;b.body=body===m;
      faces.push(b);
    }
  }
  return work[side]=tree(faces);
}
function collect(v,eyes){
  const all=[],m=new M.Mesh().pk(12);
  m.capturePet=(t,p,n,id)=>{
    assert.equal(id,0);
    all.push({t,p:p.slice(0,t.P.length),n:n.slice(0,t.N.length)});
    return true;
  };
  T.passenger(m,v,eyes);assert.equal(m.pick,12);
  const b=all.find(q=>q.t===v.hero.mesh.t),head=all.find(q=>q.t===v.hero.face.headMesh.t);
  assert(b&&!!head===!eyes);assert.equal(m.p.length,0);
  return all;
}
const totals={poses:0,views:0,hard:0,pad:0,frames:0,legs:0,joints:0,eyes:0,minZ:Infinity,maxZ:0,step:0,
  uncovered:0,blocked:0,hits:{},soft:{},edge:{}};
function inspect(p,o,tag){
  const v=T.pose(p,o),f=v.hero,all=collect(v,false),id=8140+o.seat,root=build(o.door||0);
  const style=f.rig.style,bind=P.FOLK_RIG.bind,w=style.scale;
  assert(v.eyes.every(Number.isFinite));
  const [x,y,z]=v.origin,a=cos(v.yaw),b=sin(v.yaw),q=f.eye;
  const eyes=[x+(q[0]*a-q[1]*b)/K,y+(q[0]*b+q[1]*a)/K,z+q[2]];
  totals.eyes=max(totals.eyes,gap(v.eyes,eyes));
  for(const l of [0,1]){
    totals.joints=max(totals.joints,abs(norm(f.elbows[l],f.shoulders[l])-bind.upper*w*style.sleeve),
      abs(norm(f.elbows[l],f.wrists[l])-(bind.lower-bind.paw)*w*style.sleeve),
      abs(norm(f.fore[l],f.wrists[l])-bind.paw*w*style.sleeve),abs(norm(f.knees[l],f.hips[l])-bind.thigh*w),
      abs(norm(f.knees[l],f.ankles[l])-bind.leg*w));
  }
  if(flag('pair')){
    const first=collect(v,true);
    assert.equal(first.length,all.length-1);
    for(const a of first){
      const m=all.find(q=>q.t===a.t);assert(m,'双眼使用了另外的模型');
      for(const k of ['p','n'])assert(Buffer.from(a[k].buffer).equals(Buffer.from(m[k].buffer)),k+' 第一人称骨架有偏移');
    }
    totals.views++;
  }
  let contact=0;
  const faults={};
  for(const {p:xyz,t} of all){
    const {I}=t,at=i=>[xyz[3*i],xyz[3*i+1],xyz[3*i+2]];
    const part=t===v.hero.face.headMesh?.t?'head':t===v.hero.face.tailMesh?.t?'tail':'';
    for(let j=0;j<xyz.length;j+=3){
      totals.minZ=min(totals.minZ,xyz[j+2]);totals.maxZ=max(totals.maxZ,xyz[j+2]);
      if(xyz[j+2]<T.floor-.013)totals.legs++;
    }
    for(let j=0;j<I.length;j+=3){
      const a=I[j],b=I[j+1],c=I[j+2];
      if(min(xyz[3*a+2],xyz[3*b+2],xyz[3*c+2])>6.38&&
        max(abs(xyz[3*a]),abs(xyz[3*b]),abs(xyz[3*c]))<8.31&&
        max(abs(xyz[3*a+1]),abs(xyz[3*b+1]),abs(xyz[3*c+1]))<2.61)continue;
      const tri=box(at(a),at(b),at(c));
      query(root,tri,q=>{
        const who=part||t.slots[t.muscle[a]],key=who+'/'+q.id+'/'+q.mat;
        const soft=o.sit>0&&q.id===id&&q.mat==='cloth';
        if(soft){
          totals.pad++;contact++;totals.soft[who]=(totals.soft[who]||0)+1;
          if(!/^(pelvis|tail|thigh)/.test(who)){
            const k=p.d.species+'/'+who;
            const m=totals.edge[k]??={n:0};
            if(!m.n)m.first=tag;m.last=tag;m.n++;
            const s=T.seats[o.seat],lo=at(a),u=(lo[0]-s.x)*cos(s.yaw)+(lo[1]-s.y)*sin(s.yaw);
            m.near=min(m.near??10,u);m.zLo=min(m.zLo??10,lo[2]-s.z);m.zHi=max(m.zHi??-10,lo[2]-s.z);
          }
          return;
        }
        const v=faults[key]??={n:0,lo:[1e4,1e4,1e4],hi:[-1e4,-1e4,-1e4]};
        v.n++;v.face=[q.idx,q.body];
        for(let k=0;k<3;k++){
          v.lo[k]=min(v.lo[k],max(q['xyz'[k]],tri['xyz'[k]]));
          v.hi[k]=max(v.hi[k],min(q['XYZ'[k]],tri['XYZ'[k]]));
        }
      });
    }
  }
  if(o.sit===1&&!contact)totals.uncovered++;
  if(Object.keys(faults).length)totals.frames++;
  for(const [key,info] of Object.entries(faults)){
    const hit=totals.hits[key]??={n:0,worst:0,frames:0};
    hit.n+=info.n;hit.frames++;totals.hard+=info.n;
    if(info.n>hit.worst)Object.assign(hit,{worst:info.n,sp:p.d.species,tag,info});
  }
  totals.poses++;return v;
}
function traverse(p,s){
  const n=flag('dense')?32:flag('brief')?5:10;
  assert(T.walkable(s.approach.x,s.approach.y));
  let last=null;
  for(let i=0;i<=60;i++){
    const o={...s.approach,t:.153+.83*i/60,seat:s.id,sit:i/60};
    const v=T.pose(p,o);
    if(last)totals.step=max(totals.step,gap(v.eyes,last));
    last=v.eyes;
  }
  if(flag('pan')||flag('pan-only')){
    let first,last;
    const edge=112*PI/180;
    for(let k=0;k<=240;k++){
      // 旧存档可能有超过转肩范围的角度。从左后方到右后方再回来，需沿原路径平稳回中。
      const a=PI*(1-abs(k-120)/60),limit=max(-edge,min(edge,a));
      const q=T.pose(p,{...s.approach,t:1.32,seat:s.id,sit:1,pitch:-.086,lookYaw:a});
      assert(abs(T.glance(a)-limit)<1e-7);
      if(last)totals.step=max(totals.step,gap(q.eyes,last));
      if(!k)first=q.eyes;last=q.eyes;
      if(k===90)assert(q.hero.headMove.turn>.6,'坐着看海时头部未跟随');
      if(k===0||k===120){
        const safe=T.pose(p,{...s.approach,t:1.32,seat:s.id,sit:1,pitch:-.086,lookYaw:limit});
        assert(gap(q.eyes,safe.eyes)<1e-6,'旧环视角度未收至肩线');
      }
    }
    assert(gap(first,last)<1e-6,'左右回望后眼位断开');
    for(const pitch of [-1.18,-.086,.8])for(const t of (flag('dense')?[.421,1]:[1])){
      for(let k=0;k<12;k++){
        const o={...s.approach,t:3.117+k*.136,seat:s.id,sit:t,pitch,lookYaw:edge*(2*k/11-1)};
        inspect(p,o,s.id+'/look/'+t+'/'+k+'/'+pitch);
      }
    }
    if(flag('pan-only'))return;
  }
  for(let i=0;i<=n;i++){
    const o={...s.approach,t:.153+.83*i/n,seat:s.id,sit:i/n};
    inspect(p,o,s.id+'/'+i+'/'+n);
  }
  if(!flag('brief'))for(const pitch of [-.616,.413])inspect(p,{...s.approach,t:3.58,seat:s.id,sit:1,pitch},s.id+'/watch/'+pitch);
}
function walk(p){
  const detailed=flag('dense');
  const spots=[[0,3.24,1],[.736,3.12,1],[.736,2.99,1],[0,0]];
  const near=flag('edge')?[0,.615,1.1,1.68,1.72,1.88,2.13,2.466,2.81,3.111,3.238,3.384,3.495,
    3.8,4.31,4.56,4.901,5.09,5.211,5.4,5.71,6.193,6.79,7.29,7.456,8.011,8.152,8.311,8.47]:
    [0,1.68,2.4,3.384,4.69,5.4,6.97,7.45,8.47];
  for(const x of near){
    for(const sign of (flag('both')?[-1,1]:[1])){
      let lo=0,hi=3.26;
      assert(T.walkable(x,0));
      for(let i=0;i<15;i++){
        const mid=(lo+hi)*.5;
        if(T.walkable(x,mid*sign))lo=mid;
        else hi=mid;
      }
      spots.push([x,sign*Math.floor(lo*10000)/10000]);
    }
  }
  for(const [x,y,door=0] of spots){
    assert(T.walkable(x,y,door),'无法步行至 '+[x,y]);
    const n=detailed?12:4;
    for(let j=0;j<n;j++){
      const yaw=2*PI*j/n;
      inspect(p,{x,y,yaw,t:+option('time')||.739,distance:+option('stride')||.417,speed:+option('speed')||1,door},'walk/'+x+'/'+y+'/'+j);
    }
  }
}
// 按车内实际路线驱动；相机只读同一人物的眼点。抬脚和衣物碰撞在每一步或间隔 1/20 秒复查。
function route(p){
  if(!P.TIDE_RIDE)for(const mod of ['airways','tideway','tideRide','tideStop','tideBridge'])load(mod);
  const A=P.TIDEWAY,R=P.TIDE_RIDE,st=A.stop(option('station')||'home');
  const f=R.start(st),s=+(option('ride')||6);
  R.use(f,'window',s);
  let prev=null,k=0;
  const until=(tag,goal,input)=>{
    let n=0;
    while(!goal()&&n++<3600){
      R.step(f,1/60,input);
      if(f.y>3.863)continue;
      const {x,y,z,base}=R.frame(f),t=f.time;
      const o={x,y,z,t,yaw:f.yaw,distance:f.distance,speed:f.speed,seat:f.seat,sit:f.sit,
        pitch:flag('look')?.591*sin(t*1.78)-.048:-.086,lookYaw:flag('look')?.96*sin(t*1.106):0,
        door:f.door===1?f.st.side:0};
      const sample=flag('dense')||k++%3===0||f.seating!==0||f.door>0&&f.door<1;
      const v=sample?inspect(p,o,'route/'+tag+'/'+t.toFixed(3)):T.pose(p,o);
      if(prev){
        const d=gap(v.eyes,prev);
        if(d>totals.step)totals.peak=[p.d.species,tag,t,d];
        totals.step=max(totals.step,d);
      }
      prev=v.eyes;
      if(n%17===0){
        const b=R.restore(R.save(f));
        assert(b&&b.x===f.x&&b.y===f.y&&b.sit===f.sit&&b.seat===f.seat);
      }
    }
    assert(goal(),tag+' 未按时抵达 '+JSON.stringify(R.save(f)));
  };
  until('board',()=>f.sit===1);
  assert.equal(f.seat,s);
  R.use(f,'use');until('close',()=>f.phase==='run'&&f.timer>.54);
  R.use(f,'swap');until('swap',()=>f.sit===1&&f.seat!==s);
  assert.equal(T.seats[f.seat].side,-T.seats[s].side);
  R.use(f,'stand');until('up',()=>f.seat<0);
  // 以正常转头速度对准走道方向，先选一侧端窗，再在另一端停下。
  const turnTo=yaw=>{
    let done=false;
    const step=()=>{ const delta=Math.atan2(sin(yaw-f.yaw),cos(yaw-f.yaw));
      f.yaw+=max(-.047,min(.047,delta));done=abs(delta)<.048;return done; };
    until('turn',step);
  };
  turnTo(-Math.sign(f.y)*PI/2);
  until('toAisle',()=>abs(f.y)<.158,{forward:1});
  turnTo(0);
  until('east',()=>f.x>8.28,{forward:1});
  turnTo(PI);
  until('west',()=>f.x< -8.28,{forward:1});
  R.use(f,'window',s);
  until('return',()=>f.seat===s&&f.sit===1);
}
for(const sp of species){
  assert(P.FOLK_RIG.wear[sp],sp);
  const p=pet(sp);p.action='fp';
  const count=totals.frames;
  if(!flag('walk-only')&&!flag('route-only'))for(const id of ids)traverse(p,T.seats[id]);
  if(flag('route')||flag('route-only'))route(p);
  if(flag('walk')||flag('walk-only'))walk(p);
  console.log(JSON.stringify({sp,poses:totals.poses,collision:totals.frames-count,uncovered:totals.uncovered}));
}
console.log(JSON.stringify(totals,round));
if(flag('strict')){
  assert.equal(totals.hard+totals.legs+totals.uncovered,0,'车内实体或着座问题');
  assert.equal(Object.keys(totals.edge).length,0,'鞋或小腿不能挤入软垫');
  assert(totals.joints<1e-5&&totals.eyes<1e-6&&totals.step<.2);
}
