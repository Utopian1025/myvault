// 飞行艇实模回放。node scripts/test-skiff-flight.cjs 输出目录 all
// 所有距离都使用城堡的高度单位。检查真实表面、随艇姿态和姿势切换，不用插值后的相机画面量尺寸。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
require('node:os').setPriority(16);
const {P,M,pet,load}=require('./inspect-traveler.cjs')();
const {fingers}=require('./contact-surface.cjs');
load('skiff3d');load('airways');load('sailing');
const {dot,length,unit,sub,mul,sat}=P.FOLK_RIG.math;
const {sin,cos,hypot,abs,min,max,sqrt}=Math,K=2.83/1.155;
const [out,who='cat,chick,monkey,penguin,polarbear']=process.argv.slice(2);
if(!out)throw Error('请指定回放输出目录');
const S=P.SKIFF3D,ids=who==='all'?Object.keys(P.SPECIES):who.split(',');
const stats={species:ids.length,frames:0,pairs:0,boarding:0,tests:{},failures:{}};
let label='';
function check(key,value,lo=-1e6,hi=1e6,detail=''){
  assert(Number.isFinite(value),label+' '+key+' 无效数值');
  const row=stats.tests[key]||={n:0,min:Infinity,max:-Infinity};
  row.n++;
  const mark=label+(detail?' '+detail:'');
  if(row.min>value){row.min=value;row.low=mark;}
  if(row.max<value){row.max=value;row.high=mark;}
  if(value<lo||value>hi){
    const fail=stats.failures[key]||={n:0,cases:[]};
    fail.n++;
    if(fail.cases.length<3)fail.cases.push({at:mark,value,lo,hi});
  }
}

const round=n=>+n.toFixed(6);
// 在正式上传路径取当前帧，下一帧会复用暂存区，所以在捕获时复制顶点与法线。
let captured=null;
const factory=M.actorBatch;
M.actorBatch=()=>{
  const batch=factory(),start=batch.begin;
  batch.begin=function(){
    const raw=start.call(this);
    return function(shape,p,n,...args){
      if(captured)captured.push({shape,p:p.slice(0,shape.P.length),n:n.slice(0,shape.N.length)});
      return raw.call(this,shape,p,n,...args);
    };
  };
  return batch;
};
function compare(p,o){
  const seen=cockpit=>{
    captured=[];
    const a=S.build(p,{...o,cockpit}),pack=captured;
    captured=null;return {a,pack};
  };
  const third=seen(false),first=seen(true);
  assert.equal(third.pack.length,first.pack.length+1,label+' 两视角只能相差头部');
  for(const {shape,p:pos,n} of first.pack){
    const b=third.pack.find(v=>v.shape===shape);
    assert(b,label+' 近景有单独的模型');
    for(const [v,key] of [[pos,'p'],[n,'n']]){
      assert.deepEqual(v,b[key],label+' 同一时刻提交不一致 '+key);
    }
  }
  assert.deepEqual(first.a.eyes,third.a.eyes);
  assert.deepEqual(first.a.grips,third.a.grips);
  stats.pairs++;
}
function world(o,a){
  const [x,y,z]=a,yp=y*cos(o.roll)+z*sin(o.roll),zp=z*cos(o.roll)-y*sin(o.roll);
  const xp=x*cos(o.pitch)-zp*sin(o.pitch),high=zp*cos(o.pitch)+x*sin(o.pitch);
  return [o.u+(xp*cos(o.yaw)-yp*sin(o.yaw))/K,o.v+(xp*sin(o.yaw)+yp*cos(o.yaw))/K,o.z+high];
}
function distance(a,b){return hypot((a[0]-b[0])*K,(a[1]-b[1])*K,a[2]-b[2]);}
function placed(p,c){return p.map((x,i)=>x+c[i]);}
// 找出两端握柄各自的十二边形截面，从提交的艇身顶点反求轴线和握心。
// 测量手指前先改变角色坐标系，不能拿手臂解算器的目标点代替实体。
function handle(a,i,o){
  const {positions:v,shape,starts}=a.skin;
  const ring=[[],[]],y=i?.867:-.867;
  const cyl=(p,q)=>[(p[0]-q[0])*K,(p[1]-q[1])*K,p[2]-q[2]];
  for(let j=starts[2];j<starts[3];j+=3){
    const x=shape.P[j],w=shape.P[j+1]-y,z=shape.P[j+2];
    if(abs(abs(z)-.314)<.00001&&abs(hypot(x,w)-.072)<.00001)ring[z>0?1:0].push([v[j],v[j+1],v[j+2]]);
  }
  const center=ring.map(points=>{
    assert.equal(points.length,12,label+' 未找到握杆两端的十二边形');
    return [0,1,2].map(k=>points.reduce((s,p)=>s+p[k],0)/points.length);
  });
  const hub=center[0].map((x,k)=>(x+center[1][k])/2);
  const span=cyl(center[1],center[0]),axis=unit(span),l=length(span)*.5;
  const r=cyl(ring[0][0],center[0]),radius=length(r),ref=unit(r),step=Math.PI/6;
  check('握心与手柄',distance(hub,a.grips[i]),0,.00003);
  check('握柄半径误差',abs(radius-a.radius),0,.00003);
  const [x,b,z]=a.chair;
  return function gap(v,j=0){
    const q=world(o,[v[j]+x,v[j+1]+b,v[j+2]+z]);
    const d=cyl(q,hub),t=dot(d,axis);
    const a1=sub(d,mul(axis,t)),h=length(a1);
    const angle=h?Math.acos(sat(dot(a1,ref)/h,-1,1)):0;
    return max(abs(t)-l,h-radius*cos(step/2)/cos(angle%step-step/2));
  };
}
const solids=new WeakMap();
function lower(t){
  let entries=solids.get(t);
  if(entries)return entries;
  entries=[];
  for(let j=0;j<t.muscle.length;j++){
    const tag=t.slots[t.muscle[j]];
    if(!/^(chest|thigh|leg|pelvis|boot|harness)/.test(tag))continue;
    entries.push({j:j*3,tag});
  }
  solids.set(t,entries);return entries;
}
// 从送显铜轨与木面反算竖轴位置。靴底从踏板后沿踩到中央，踏板不能跟着鞋横移。
// 纵横两组壁沿读取船身网格底端，分别留出铜边升降的实测间隙。
function riser(a,side,o){
  const {positions:v,starts,shape}=a.skin,d=side?1:-1;
  const at=15+side,xBeg=starts[at],xEnd=starts[at+1];
  let left=Infinity,right=-Infinity,inner=Infinity,outer=-Infinity,low=Infinity,top=-Infinity;
  const C=cos(o.yaw),S1=sin(o.yaw),A=cos(o.pitch),B=sin(o.pitch),R=cos(o.roll),T=sin(o.roll);
  for(let j=xBeg;j<xEnd;j+=3){
    const dx=(v[j]-o.u)*K,dy=(v[j+1]-o.v)*K,dz=v[j+2]-o.z;
    const along=C*dx+S1*dy,across=-S1*dx+C*dy,depth=A*dz-B*along;
    const x=A*along+B*dz,y=d*(R*across-T*depth),z=R*depth+T*across;
    left=min(left,x);right=max(right,x);inner=min(inner,y);outer=max(outer,y);low=min(low,z);top=max(top,z);
  }
  if(!well[side]){
    const wall=new Set(),rail=new Set();
    for(let j=starts[0];j<starts[1];j+=3){
      if(abs(shape.P[j+2]-S.floor+.117)>.00001||d*shape.P[j+1]<=0)continue;
      wall.add(shape.P[j]);rail.add(d*shape.P[j+1]);
    }
    assert.equal(wall.size,2);assert.equal(rail.size,2);
    well[side]=[min(...wall),max(...wall),min(...rail),max(...rail)];
  }
  const [x0,x1,y0,y1]=well[side];
  check('铜边与舱壁',min(left-x0,x1-right,inner-y0,y1-outer),.004,.034);
  check('踏板横移',hypot(left+right-x0-x1,inner+outer-y0-y1)/2,0,.00004);
  check('升降轴穿过槽底',S.floor-.118-low,.005,.36);
  check('顶面实高',abs(top-a.steps[side][2]+.001),0,.00003);
  // 踏板最先提交的是木条。取实际后缘和内缘，只把平木面计为承重面。
  return [(x0+x1)/2,d*(y0+y1)/2,top,-shape.P[xBeg],abs(shape.P[xBeg+1])];
}
const well=[];
function pedals(a,m,o){
  for(let side=0;side<2;side++){
    const mark=side?'bootR':'bootL',where=riser(a,side,o),d=a.chair;
    let lo=100;
    for(const {j,tag} of lower(m.t)){
      if(tag!==mark||abs(m.P[j]+d[0]-where[0])>where[3]||abs(m.P[j+1]+d[1]-where[1])>where[4])continue;
      lo=min(lo,m.P[j+2]+d[2]-where[2]);
    }
    check('蹬踏实面',lo,-.004,.007,mark);
  }
}
// 下半身沿舵轴反算到艇的局部坐标。这里用各曲梁分段的保守包络测距，
// 与上面手指直接量取握柄实网格的检查分开。
const shield=[];
function bars(points,r){
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],d=sub(b,a);
    shield.push([...a,...d,1/dot(d,d),r]);
  }
}
bars([[0,.867,-.353],[0,.867,.353]],.089);
bars(Array.from({length:10},(_,i)=>[.284*sin(i*1.571/9),.867*cos(i*Math.PI/18),-.314-.323*sin(i*1.571/9)]),.077);
bars([[0,.867,.314],[.067,.824,.433],[.152,.732,.482],[.214,.572,.466]],.085);
bars([[.152,.732,.482],[.041,.434,.103]],.032);
bars([[0,0,0],[.282,0,-.631]],.057);
for(const j of [-1,1])bars([[0,0,0],[0,.353,.092*j],[0,.706,.291*j],[0,.833,.361*j]],.082);
function below(a,m){
  const f=a.pilot,center=a.targets[0].map((v,i)=>(v+a.targets[1][i])/2);
  const [x,y,z]=a.basis,k=a.radius/.072;
  let gap=10,key,shoe=10;
  for(const {j,tag} of lower(m.t)){
    const A=m.P[j]-center[0],B=m.P[j+1]-center[1],C=m.P[j+2]-center[2];
    const u=(x[0]*A+x[1]*B+x[2]*C)/k;
    const v=abs((y[0]*A+y[1]*B+y[2]*C)/k);
    const w=(z[0]*A+z[1]*B+z[2]*C)/k;
    if(tag.startsWith('boot'))shoe=min(shoe,m.P[j+2]+a.chair[2]-1.05);
    if(u<-.683||v>1.1||abs(w)>1.2)continue;
    const along=.871*w-.491*u;
    let d=max(-.07-along,along-.132,hypot(.871*u+.491*w,v)-.235);
    for(const [x,y,z,dx,dy,dz,n,r] of shield){
      const a=u-x,b=v-y,c=w-z,t=sat((a*dx+b*dy+c*dz)*n);
      const p=a-t*dx,q=b-t*dy,h=c-t*dz;
      d=min(d,sqrt(p*p+q*q+h*h)-r);
    }
    d*=k;
    if(gap>d){gap=d;key=tag;}
  }
  check('身体与舵',gap,-.008,10,key);
  check('足底与甲板',shoe,-.013,.322);
}
function posture(a,o,fully){
  const f=a.pilot,m=P.FOLK_BODY.clothPose(f);
  assert(a.mesh.actorBatch,'没有提交角色批次');
  stats.frames++;
  check('眼位',distance(a.eyes,world(o,placed(f.eye,a.chair))),0,1e-6);
  below(a,m);pedals(a,m,o);
  for(let i=0;i<2;i++){
    const key=i?'右':'左',fore=f.fore[i],w=f.wrists[i],e=f.elbows[i];
    const angle=Math.acos(sat(dot(unit(sub(fore,w)),unit(sub(w,e))),-1,1))*180/Math.PI;
    check('腕屈',angle,0,64,key);
    const skin=fingers(m,i,handle(a,i,o));
    check('舵柄袖口',skin.sleeve,-.002,3,key);
    if(!fully)continue;
    check('转舵握点',distance(world(o,placed(fore,a.chair)),a.grips[i]),0,.0001,key);
    check('转舵指垫',skin.digits,-.0045,.014,key);
    check('转舵拇指',skin.thumb,-.0045,.014,key);
  }
}
function dims(v,name){
  const l=[Infinity,Infinity,Infinity],r=l.map(x=>-x);
  for(let i=0;i<v.length;i++){
    const k=i%3;
    l[k]=min(l[k],v[i]);r[k]=max(r[k],v[i]);
  }
  const spans=l.map((x,i)=>r[i]-x);
  check(name+'总长',spans[0],5,6);check(name+'总高',spans[2],5,11);check(name+'接地',l[2],-.03,.012);
  check(name+'翼展',spans[1],name==='展开'?8:1.4,name==='展开'?10:2.2);
}
for(const wing of [0,1]){
  const a=S.build(pet('cat'),{wing,inspect:true});
  label=wing?'展开':'收拢';
  const {shape,positions:v,normals:n}=a.skin;
  dims(v,label);
  assert(v.every(Number.isFinite)&&n.every(Number.isFinite));
  assert(shape.I.length===shape.M.length*3&&shape.I.every(k=>k*3<v.length));
  assert(shape.C.every(k=>Number.isFinite(k)&&k>=0&&k<=1));
  for(let j=0;j<n.length;j+=3)check('艇身法线',hypot(n[j],n[j+1],n[j+2]),.999,1.001);
  stats.triangles=shape.I.length/3;
}
const moored=S.moored({docked:true});stats.staticTriangles=moored.p.length/9;
{
  const p=moored.p;
  // 沿踏板平面用不落在斜向拼缝的采样点复查，地板不能再与踏板同时占据一处。
  for(const d of [-1,1])for(let i=0;i<6;i++)for(let j=0;j<5;j++){
    const x=.522+(i-2.534)*.179,y=d*.464+(j-1.863)*.109;
    let n=0;
    for(let t=0;t<p.length;t+=9){
      if(abs(p[t+2]-S.floor)>.0001||abs(p[t+5]-S.floor)>.0001||abs(p[t+8]-S.floor)>.0001)continue;
      const X=p[t]*K,Y=p[t+1]*K,u=p[t+3]*K-X,v=p[t+4]*K-Y,a=p[t+6]*K-X,b=p[t+7]*K-Y;
      const h=u*b-v*a;if(abs(h)<1e-10)continue;
      const q=((x-X)*b-(y-Y)*a)/h,r=(u*(y-Y)-v*(x-X))/h;
      if(q>=0&&r>=0&&q+r<=1)n++;
    }
    check('踏板唯一实面',n,1,1);
  }
  // 两根木支架从驾驶舱底板接到座背。横截面逐层排除空档。
  for(const d of [-1,1])for(let j=0;j<=21;j++){
    const z=S.floor+j*.0549;let r0=10;
    for(let t=0;t<p.length;t+=9)for(let k=0;k<9;k+=3){
      const i=t+k,h=t+(k+3)%9,a=p[i+2]-z,b=p[h+2]-z;
      if(a*b>0||abs(a-b)<1e-9)continue;
      const w=a/(a-b),x=(p[i]+w*(p[h]-p[i]))*K,y=(p[i+1]+w*(p[h+1]-p[i+1]))*K;
      r0=min(r0,hypot(x+2.179,(y-d*.884)));
    }
    check('靠背弯木横截面半径',r0,0,.318);
  }
}
dims(moored.p,'靠岸');
for(const id of ids){
  const p=pet(id);
  for(let j=0;j<=16;j++){
    const t=j/16,steer=2*t-1;
    const o={inspect:true,t:2+t,u:21,v:16,z:55.7,wing:1,power:t,steer,speed:32*t,
      yaw:t*5.933,pitch:.23*steer,roll:.42*steer,light:1-t};
    label=id+'/转舵/'+j;
    if(j%8===0)compare(p,o);
    posture(S.build(p,o),o,true);
  }
  let last;
  for(let j=0;j<=24;j++){
    const t=j/24,h=.5-Math.sin(Math.asin(1-2*t)/3);
    const nod=P.SAILING.helmLook({phase:'board',source:'home',tm:.82+.43*2.48+h*1.02});
    const o={inspect:true,t:4+t,u:4.251,v:6,z:3.41,yaw:1.841,pitch:0,roll:0,rise:t,wing:0,nod,board:{offset:2.48,progress:1}};
    label=id+'/登艇/'+j;
    const a=S.build(p,o);
    posture(a,o,j===24);stats.boarding++;
    if(j===16||j===24)compare(p,o);
    if(nod>.99)for(const grip of a.grips){
      const [u,v,z]=grip.map((x,i)=>(x-a.eyes[i])*(i===2?1:K));
      const x=u*cos(o.yaw)+v*sin(o.yaw),y=v*cos(o.yaw)-u*sin(o.yaw);
      const c=cos(-1.042),s=sin(-1.042),d=(c*x+s*z)*Math.tan(1.365/2);
      check('落座转舵手柄方窗水平',abs(y/d),0,.94);
      check('落座转舵手柄方窗垂直',abs((c*z-s*x)/d),0,.94);
    }
    if(last){
      check('入座视线每秒',distance(a.eyes,last.eyes)*24,0,8);
      for(let i=0;i<2;i++)check('入座手腕每秒',distance(world(o,placed(a.pilot.wrists[i],a.chair)),
        world(o,placed(last.pilot.wrists[i],last.chair)))*24,0,17);
    }
    last=a;
  }
}
fs.mkdirSync(out,{recursive:true});
fs.writeFileSync(path.join(out,'skiff.json'),JSON.stringify(stats,null,2)+'\n');
console.log(stats.species,stats.frames,stats.pairs,stats.boarding);
for(const [k,v] of Object.entries(stats.tests))console.log(k,v.n,round(v.min),round(v.max),v.low,v.high,stats.failures[k]?.n||'ok');
if(Object.keys(stats.failures).length)process.exitCode=1;
