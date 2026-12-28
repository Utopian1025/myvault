// node scripts/test-pier-pump.cjs [--dense]
// 在隔离的城堡中取码头、吊篮和水泵原网格。整数拾取号、各零件间隙和运动都用世界坐标检查。
'use strict';
require('node:os').setPriority(16);
const assert=require('node:assert/strict');
const {P,load}=require('./isolated-castle.cjs')();
if(!P.PIER_PUMP)load('js/pierPump');
const raw=P.PIER_PUMP;
load('js/fort',s=>s.replace('  PP.FORT = {','  PP.checkPier={landingPost,shoreRails,travelBalloon}; PP.FORT = {'));
const {g3:{Mesh,MAT},FORT:F,checkPier:fixtures}=P;
const {u:x,v:y}=F.TAP,PK=F.PK.tap,K=2.83/1.155,pivot=[x,y-.33,3.96];
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],(a[2]-b[2])/K);
const near=(a,b,label)=>assert(Math.abs(a-b)<1e-7,label+' '+a+' vs '+b);
const stats={samples:0,assembly:0,water:0,maxMotion:0,rigidError:0,minPiston:1,minInsertion:1,spindle:0,handle:1,hits:0};
const make=(fn,id=PK)=>{const m=new Mesh();m.pk(id);fn(m);return m;};
function check(m,name){
  const n=m.m.length;
  assert(n&&n%3===0&&m.p.length===n*3&&m.n.length===n*3&&m.c.length===n*3&&m.w.length===n,name);
  assert(m.m.every(code=>code>>5===PK)&&m.pick===PK&&m.w.every(v=>v===0)&&m._bk===undefined,name+' 拾取或叠片顺序改变');
  for(const a of [m.p,m.n,m.c])assert(a.every(Number.isFinite),name+' 非有限数');
  for(let k=0;k<m.p.length;k+=3){
    near(Math.hypot(m.n[k],m.n[k+1],m.n[k+2]),1,name+' 法线');
    if(k%9)continue;
    const v=m.p,dx=v[k+3]-v[k],dy=v[k+4]-v[k+1],dz=v[k+5]-v[k+2];
    const X=v[k+6]-v[k],Y=v[k+7]-v[k+1],Z=v[k+8]-v[k+2];
    assert(Math.hypot(dy*Z-dz*Y,dz*X-dx*Z,dx*Y-dy*X)>1e-10,name+' 退化面 '+k);
  }
  return n/3;
}
function segment(p,q,v,b,c){
 const dx=q[0]-p[0],dy=q[1]-p[1],dz=q[2]-p[2];
 const x=b[0]-v[0],y=b[1]-v[1],z1=b[2]-v[2];
 const X=c[0]-v[0],Y=c[1]-v[1],Z=c[2]-v[2];
 const hx=dy*Z-dz*Y,hy=dz*X-dx*Z,hz=dx*Y-dy*X;
 const det=x*hx+y*hy+z1*hz;if(Math.abs(det)<1e-14)return false;
 const sx=p[0]-v[0],sy=p[1]-v[1],sz=p[2]-v[2];
 const u=(sx*hx+sy*hy+sz*hz)/det;
 if(u<0||u>1)return false;
 const a=sy*z1-sz*y,b1=sz*x-sx*z1,c1=sx*y-sy*x;
 const w=(dx*a+dy*b1+dz*c1)/det;
 if(w<0||w+u>1)return false;
 const t=(X*a+Y*b1+Z*c1)/det;return t>1e-7&&t<.9999999;
}
function hit(a,b,c,p,q,r){return segment(a,b,p,q,r)||segment(b,c,p,q,r)||segment(c,a,p,q,r)||segment(p,q,a,b,c)||segment(q,r,a,b,c)||segment(r,p,a,b,c);}
function box(a,b,c){
 return {a,b,c,x:Math.min(a[0],b[0],c[0]),y:Math.min(a[1],b[1],c[1]),z:Math.min(a[2],b[2],c[2]),
 X:Math.max(a[0],b[0],c[0]),Y:Math.max(a[1],b[1],c[1]),Z:Math.max(a[2],b[2],c[2])};
}
const out=(a,b)=>a.x>b.X||a.y>b.Y||a.z>b.Z||a.X<b.x||a.Y<b.y||a.Z<b.z;

function faces(m,first=0,end=m.p.length){
  const V=[];
  for(let i=first;i<end;i+=9)V.push(box(m.p.slice(i,i+3),m.p.slice(i+3,i+6),m.p.slice(i+6,i+9)));
  return V;
}
function bounds(A){
  const q={x:Infinity,y:Infinity,z:Infinity,X:-Infinity,Y:-Infinity,Z:-Infinity};
  for(const p of A){
    q.x=Math.min(q.x,p.x);q.y=Math.min(q.y,p.y);q.z=Math.min(q.z,p.z);
    q.X=Math.max(q.X,p.X);q.Y=Math.max(q.Y,p.Y);q.Z=Math.max(q.Z,p.Z);
  }
  return q;
}
function tree(A){
  const q=bounds(A);
  if(A.length<12){q.faces=A;return q;}
  const axis=q.X-q.x>=q.Y-q.y?'x':'y',k=q.Z-q.z>K*(q[axis.toUpperCase()]-q[axis])?'z':axis;
  A.sort((a,b)=>a[k]-b[k]);
  q.l=tree(A.slice(0,A.length>>1));q.r=tree(A.slice(A.length>>1));return q;
}
function intersect(p,T){
  if(out(p,T))return false;
  if(!T.faces)return intersect(p,T.l)||intersect(p,T.r);
  return T.faces.find(q=>!out(q,p)&&hit(p.a,p.b,p.c,q.a,q.b,q.c))||false;
}
const shell=make(raw.shell),rest=make(m=>raw.motion(m));
stats.shell=check(shell,'静态');stats.rest=check(rest,'静置');
assert(stats.shell<=2100&&stats.rest<=520,'面数预算');
const fixed=faces(shell),T=tree(fixed),B=bounds(fixed);
const rails=faces(make(fixtures.shoreRails,0)).filter(p=>p.Y>=B.y&&p.y<=B.Y&&p.X>x);
const deck=faces(make(m=>fixtures.travelBalloon(m,{}),0));
const hanging=deck.filter(p=>p.z<B.Z&&p.Z>.287001);
const rail=bounds(rails).x,first=bounds(hanging).y;
assert(rails.length&&hanging.length);
stats.balloon=first-B.Y;stats.rail=rail-B.X;
assert(stats.balloon>.07&&stats.rail>.016,'需复核栏杆或吊索净空');
const level=F.BALLOON.v-1.6;
let step=false,front=false;
for(let k=0;k<shell.p.length;k+=3){
  const [u,v,z]=shell.p.slice(k,k+3);
  if(v>level+1e-7){assert(z>=.287-1e-7,'泵脚嵌入登乘板');step||=z===.287;}
  else front||=z<.081&&v>y-.39;
  if(v<y-.4&&z<1.5)assert(Math.hypot(u-F.trough.u,v-F.trough.v)<=F.trough.r,'木盆超出占地');
}
assert(step&&front,'底座没有兼顾码头和登乘板高度');
const post=make(fixtures.landingPost,0);
assert.equal(post.pick,0);
assert.equal(post.m.filter(code=>code>>5===PK).length,shell.m.length,'城堡未装入整套泵身');
const cached=make(m=>P.g3.detail(m,'pier-pump-rest',q=>raw.motion(q,null),PK));
for(const field of ['m','w','n','p','c']){
  const value=Float32Array.from(rest[field]);
  assert.deepEqual(Float32Array.from(cached[field]),value,'静置复用 '+field);
}
// 走一次真实楼层和遮挡分支。静止两次必须引用同一个批次，压柄时只有实时网格。
const captured=[];
function dock(cut,pumpAt){
  const start=captured.length;
  const m=F.dyn({t:0,cut,pumpAt,capturePet:(t,p,n,code)=>{
    if(code===32*PK)captured.push(t);
    return true;
  }});
  const live=m.m.filter(code=>code>>5===PK).length;
  return [captured.length-start,live];
}
const active={dock:true,state:'pour',time:.61,liquid:.37,stopAt:.62};
assert.deepEqual(dock({lv:0}),[0,0]);
assert.deepEqual(dock({lv:1,focus:'hall'},active),[0,0]);
assert.deepEqual(dock(null),[1,0]);
assert.deepEqual(dock({lv:1},active),[0,make(m=>raw.motion(m,active)).m.length]);
assert.deepEqual(dock({lv:1},{...active,dock:false}),[1,0]);
assert.equal(captured[0],captured[1],'空闲批次被反复重建');
// 在泵轴的垂直剖面求轴套内切半径、销钉外接半径。三角面切线段的最近点可能在边内。
function shaftSection(tris){
  let inner=Infinity,outer=0;
  for(const p of tris){
    if(p.y>=pivot[1]||p.Y<=pivot[1])continue;
    const V=[];
    for(const [a,b]of [[p.a,p.b],[p.b,p.c],[p.c,p.a]]){
      if((a[1]-pivot[1])*(b[1]-pivot[1])>=0)continue;
      const t=(pivot[1]-a[1])/(b[1]-a[1]);
      V.push([a[0]+(b[0]-a[0])*t-x,(a[2]+(b[2]-a[2])*t-pivot[2])/K]);
    }
    const [[u,v],[U,V2]]=V;
    const a=U-u,b=V2-v,t=Math.max(0,Math.min(1,-(u*a+v*b)/(a*a+b*b)));
    inner=Math.min(inner,Math.hypot(u+t*a,v+t*b));
    outer=Math.max(outer,Math.hypot(u,v),Math.hypot(U,V2));
  }
  return {inner,outer};
}
const pinRadius=shaftSection(fixed.filter(p=>p.z>3.4&&p.Z<4.4&&p.x>x-.08&&p.X<x+.08)).outer;
assert(pinRadius>.03);
let desc;
P.stations=(m,center,tip)=>desc.push({center,tip,i:m.p.length});
// 只给独立样本的放样与铸条记下起始顶点。核验实际绘制的轴心、杆长与握柄剖面。
load('js/pierPump',s=>s.replace('const ring=circle(n);','P.stations(m,[x,y,z]);const ring=circle(n);')
  .replace('  P.PIER_PUMP=', '  P.inspectPier={column,outlet,bowl};P.PIER_PUMP=')
  .replace('if(flow<.004)return;','if(flow<.004)return;P.stations(m,[x,y,0]);')
  .replace('const dx=X-x,dz=','P.stations(m,[x,y,z],[X,y,Z]);const dx=X-x,dz='));
const Q=P.PIER_PUMP,home=Q.pose(null);
near(dist(home.right,[24.73,53.326,4.36]),0,'静止握点');
near(dist(home.lip,[24.91,52.493,4.265]),0,'水口');
near(dist(home.cup,[24.91,52.493,3.508]),0,'接水');
desc=[];
const C=P.inspectPier;
const base=make(m=>C.column(m,x,y)),pipe=make(m=>C.outlet(m,x,y)),basin=make(m=>C.bowl(m,F.trough));
const island=faces(base),faucet=faces(pipe),bucket=faces(basin);
const housing=tree(faces(base,0,desc[6].i));
assert(faucet.some(p=>intersect(p,housing)),'弯管没有接到立柱');
assert(bounds(bucket).Y<bounds(island).y&&bounds(bucket).Z<bounds(faucet).z,'泵体与木盆相交');
const core=tree(faces(base,desc[0].i,desc[1].i));
assert(faces(base,desc[5].i,desc[6].i).some(p=>p.z>3.6&&intersect(p,core)),'横轴无支点');
assert(faces(base,desc[6].i).some(p=>intersect(p,housing)),'导套脱离立柱');
near(bounds(bucket).Z,1.306,'木盆口');
near(bounds(faucet).z,home.lip[2],'弯嘴底面');
stats.cupTop=home.lip[2]-home.cup[2]-.446*.66;
assert(stats.cupTop>.44);
const span=Math.hypot(.297,.4/K),high=Math.atan2(.4,.297*K);
function exercise(h){
  const q=Q.pose(Object.freeze(h)),t=h?.time??0;
  const label=(h?.state||'静置')+' '+t;
  desc=[];
  const m=make(m=>Q.motion(m,h));
  stats.maxMotion=Math.max(stats.maxMotion,check(m,label));
  stats.samples++;
  assert.deepEqual(Array.from(q.axis),[0,1,0]);
  const [long,,eye,handle,pin,rod,link,piston,stream]=desc;
  if(stats.samples===1){
    stats.spindle=shaftSection(faces(m,eye.i,handle.i)).inner-pinRadius;
    assert(stats.spindle>.002&&stats.spindle<.006,'轴套与销钉');
  }
  assert(desc.length===8||desc.length===9);
  assert(q.stroke>=0&&q.stroke<=1&&q.flow>=0&&q.flow<=1);
  near(dist(eye.center,pivot),0,'销轴');
  near(dist(handle.center,q.right),0,'掌心');
  near(dist([q.right[0],pivot[1],q.right[2]],pivot),span,'长臂');
  near(dist(pin.center,pivot),.218,'短臂');
  near(dist(rod.center,piston.center),0,'活塞');
  near(dist(link.tip,piston.center),0,'杆下端');
  near(link.center[0],pin.center[0],'杆上端 U');
  near(link.center[2],pin.center[2],'杆上端 Z');
  near(dist(link.center,link.tip),.288,'定长连杆');
  near(piston.center[0],x+.211,'导套 U');
  near(piston.center[1],y-.247,'导套 V');
  const alpha=2*high*q.stroke,C=Math.cos(alpha),S=Math.sin(alpha);
  for(let k=long.i;k<eye.i;k+=3){
    const a=rest.p[k]-x,b=(rest.p[k+2]-3.96)/K;
    const err=Math.hypot(m.p[k]-x-C*a+S*b,m.p[k+1]-rest.p[k+1],(m.p[k+2]-3.96)/K-S*a-C*b);
    stats.rigidError=Math.max(stats.rigidError,err);
  }
  // 动臂有八段。长短臂分别嵌入轴套和两个端销，连杆接上下销，活塞插入下销。
  if(h?.state==='pour'&&h.dock&&!h.stopAt){
    const parts=desc.slice(0,8).map((d,k)=>faces(m,d.i,desc[k+1]?.i));
    const touch=[];
    for(let k=0;k<8;k++){
      const joint=tree(parts[k]);
      for(let i=0;i<k;i++)if(parts[i].some(p=>intersect(p,joint)))touch.push(i+'/'+k);
    }
    assert.equal(touch.join(' '),'0/2 1/2 0/3 1/4 4/6 5/7 6/7',label+' 连杆和销钉装配');
    stats.assembly++;
  }
  let samples=0;
  for(let k=handle.i;k<pin.i;k+=3){
    const v=m.p[k+1]-q.right[1];
    if(Math.abs(v)>.132001)continue;
    near(Math.hypot(m.p[k]-q.right[0],(m.p[k+2]-q.right[2])/K),.045,'木柄半径');
    samples++;
  }
  assert(samples>20,'木柄无等宽握面');
  const V=faces(m),moved=bounds(V);
  const lower=bounds(faces(m,piston.i,stream?.i)),shaft=bounds(faces(m,rod.i,link.i));
  stats.minPiston=Math.min(stats.minPiston,lower.z-2.714);
  stats.minInsertion=Math.min(stats.minInsertion,2.714-shaft.z);
  stats.handle=Math.min(stats.handle,first-moved.Y);
  assert(rail-moved.X>.2,'杠杆过近栏杆');
  for(const p of V){
    const q=intersect(p,T);
    if(q){stats.hits++;assert.fail(label+' 运动件与泵体相交 '+JSON.stringify({p,q}));}
  }
  const flowing=h?.dock&&h.state==='pour'&&!h.dry&&t>.48&&t<Math.min(1.36,h.stopAt??1.45);
  assert.equal(q.flow>0,!!flowing,label+' 水流时序');
  assert.equal(!!stream,q.flow>=.004,label+' 水流几何');
  if(stream){
    stats.water++;
    near(stream.center[0],q.lip[0],'水柱 U');
    near(stream.center[1],q.lip[1],'水柱 V');
    const level=q.cup[2]+.66*(h.liquid>.001?-.287+.206*h.liquid:-.36);
    let low=Infinity;
    for(let i=stream.i;i<m.p.length;i+=3){
      const d=Math.hypot(m.p[i]-q.cup[0],m.p[i+1]-q.cup[1]);
      assert(m.p[i+2]>=level-.015001&&d<.105,'杯底或杯沿');
      low=Math.min(low,m.p[i+2]);
    }
    if(t>=.558)near(low,level-(h.liquid>.001?.015:.001),'杯中落点');
    if(h.liquid<=.001)assert.equal(m.p.length-stream.i,104*9,'空杯不应画悬起的水纹');
  }
  if(!h?.dock||!['pour','pump'].includes(h.state)){
    assert.equal(q.stroke,0);
    assert(m.p.every((v,i)=>v===rest.p[i]),label+' 其他活动带动码头泵');
  }
}
for(const h of [null,{dock:false,state:'pour',time:.78},{dock:false,state:'pump',time:.39},
   ...['prime','cup','drink','sip','finish'].map(state=>({dock:true,state,time:.5}))])exercise(h);
const dense=process.argv.includes('--dense');
for(const [state,stopAt,dry]of [['pump'],['pour'],['pour',.62],['pour',1.04],['pour',.65,true]]){
  const press=state==='pump',end=press?.91:stopAt??1.45,last=press?.91:end+.48;
  const steps=dense?192:28;
  const moments=new Set([0,.16,.335,.43,.48,.49,.51,.544,.558,.61,.62,.82,.91,.965,1.32,1.36,
    end-.066,end-.001,end,end+.001,end+.245,last]);
  for(let k=0;k<=steps;k++)moments.add(k/steps*last);
  const pose=time=>Q.pose({dock:true,state,time,stopAt,dry});
  near(pose(0).stroke,0,'起手');
  near(pose(press?.43:.51).stroke,1,'下压');
  near(pose(press?.43:.51).right[2],3.56,'握点最低');
  near(pose(last).stroke,0,'收回');
  if(!press)near(pose(end).stroke,1,'提前停止');
  for(const time of [...moments].filter(t=>t<=last)){
    const liquid=[.61,.965,1.32].reduce((v,t)=>t>end?v:v+Math.max(0,1-Math.exp((t-time)*13)),0);
    exercise({dock:true,state,time,stopAt,liquid,dry});
  }
}
assert(stats.water>0&&stats.maxMotion<=700&&stats.rigidError<1e-8);
assert(stats.handle>.35&&stats.minPiston>.1&&stats.minInsertion>.05);
console.log(JSON.stringify(stats,(_,v)=>typeof v==='number'?+v.toFixed(8):v));
