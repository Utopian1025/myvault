// node scripts/test-tide-stop-pivot.cjs [--all] [--station=sea] [--shore]
// 同一物种均从岸侧走到候车席，测最近点、贴墙避让和转入水晶球时的剪裁。
// 摄影机和乘客各自做坐标变换，逐顶点算有向距离，不拿角色站位代替耳朵、帽子、鞋和尾巴。
'use strict';
const assert=require('node:assert/strict');
require('node:os').setPriority(16);
const {P,M,pet,load}=require('./shared-pose-fixture.cjs')();
for(const file of ['airways','tideway','tideStop','tideCar','tideRide','tideView'])load(file);
const {TIDEWAY:T,TIDE_RIDE:R,TIDE_VIEW:V,TIDE_CAR:C}=P;
const {sin,cos,min,max}=Math;
const key=process.argv.find(a=>a.startsWith('--station='))?.slice(10)||'home';
const species=process.argv.includes('--all')?Object.keys(P.FOLK_RIG.wear):['cat','antelope','polarbear','parrot','lion'];
const st=T.stop(key),route=[],f=R.start(st);
Object.assign(f,{view:'chase',pitch:-.082});
function reach(label,goal){
  for(let i=0;!goal()&&i<3600;i++)R.step(f,1/30);
  assert(goal(),'未抵达 '+label);
  route.push({label,...f,hoist:{...f.hoist}});
}
for(const d of [.86,1.5,2.06,st.length*.52,st.length-3.3,st.length-2.6,st.length-2.4])
  reach('桥'+d,()=>f.y<T.BRINK+st.length-d);
for(const d of [8.367,7.754,6.63])reach('廊'+d,()=>f.y<d);
for(const i of [0,1]){
  R.use(f,i?'swap':'bench');
  for(const n of [0,.25,.5,.75,1])reach('座'+i+'/'+n,()=>f.bench===i&&f.sit>=n);
}
R.use(f,'return');
for(const d of (process.argv.includes('--shore')?[1.976,2.377,2.761,3.814]:[1.976,2.377,2.761,3.814,st.length-1.128]))reach('岸'+d,()=>f.y>T.BRINK+d);
const shore=process.argv.includes('--shore');
const boundary=[];
if(shore){
  const inbound=R.start(st);
  for(const entering of [true,false]){
    const q=entering?inbound:f;
    const band=Math.min(4.87,st.length*.52);
    for(let j=0;j<=16;j++){
      const x=band*(entering?j:16-j)/16;
      const ahead=()=>R.upper(st)-q.y;
      for(let i=0;i<500&&!q.returned&&(entering?ahead()<x:ahead()>x);i++)R.step(q,1/60);
      assert(Math.abs(ahead()-x)<.084,'岸边距离异常');
      boundary.push({...q,label:(entering?'进桥':'上岸')+j,hoist:{...q.hoist},entering});
    }
  }
}
const stats={key,species:species.length,poses:0,views:0,glass:0,visible:0,soft:0,hidden:0,
  minimum:Infinity,bench:0,misses:[],profiles:0,profileMin:Infinity,vertices:0,errors:0,issues:[]};
function measure(actor,q,pose,foot,camera,glass=false){
  stats.views++;if(glass)stats.glass++;
  const b=foot.base,cb=cos(b.yaw),sb=sin(b.yaw);
  const dx=cos(camera.yaw)*cos(camera.pitch),dy=sin(camera.yaw)*cos(camera.pitch),dz=sin(camera.pitch)/T.K;
  const [x,y,z]=camera.eye;
  let near=Infinity,n=0;
  const capture=(t,p)=>{
    for(let i=0;i<t.P.length;i+=3){
      const X=b.x+cb*p[i]-sb*p[i+1],Y=b.y+sb*p[i]+cb*p[i+1];
      near=min(near,(X-x)*dx+(Y-y)*dy+(p[i+2]+b.z-z)*dz);
      n++;
    }
    return true;
  };
  const opacity=1-V.passenger(new M.Mesh(),pose,b,camera,capture,glass);
  assert(opacity>=0&&opacity<=1);
  stats.vertices+=n;
  if(opacity===0){stats.hidden++;return 0;}
  assert(n>0,'不能画出空角色');
  if(opacity<1)stats.soft++;
  stats.visible++;
  const margin=near-(camera.near||.25)/2.83;
  stats.minimum=min(stats.minimum,margin);
  if(margin<.121){
    stats.errors++;
    if(stats.issues.length<8)stats.issues.push({actor,label:q.label,glass,margin,opacity,d:camera.third});
  }
  return opacity;
}
function boundaryTest(actor,p){
  const a=boundary[0],first=R.frame(a),initial=C.pose(p,{...first,t:0,yaw:a.yaw,pitch:a.pitch});
  const yaw=first.base.yaw+initial.look;
  for(const q of boundary){
    const foot=R.frame(q),pose=C.pose(p,{...foot,t:q.time,yaw:q.yaw,pitch:q.pitch,speed:q.speed,distance:q.distance});
    for(const land of [0,4,7,14])for(const angle of [-.217,-1.27]){
      // 从真实入站脚点的双眼或肩后机位出发；离站另查主动选择高位环看的情形。
      const at=V.where(first.base,land?initial.focus:initial.eyes);
      const eye=[at[0]-land*cos(yaw)*cos(angle),at[1]-land*sin(yaw)*cos(angle),at[2]-land*sin(angle)*T.K];
      const entry={yaw,pitch:angle,eye,third:land,fov:1.32};
      const side={...q,view:q.entering?'eyes':angle< -1?'high':'chase',
        chase:q.entering?undefined:q.yaw,elevation:q.entering?undefined:angle,entry:q.entering?entry:null};
      const view=V.lens(side,pose,foot,1.32,{land});
      if(q.entering)stats.entry++;else stats.shore++;
      stats.heights[land]++;
      if(angle< -1)stats.high++;
      if(view.third<.136){stats.pupil++;continue;}
      measure(actor,side,pose,foot,view);
    }
  }
}
if(shore)Object.assign(stats,{entry:0,shore:0,high:0,pupil:0,heights:{0:0,4:0,7:0,14:0}});
for(const actor of species){
  const p=pet(actor);p.action='fp';
  if(shore)boundaryTest(actor,p);
  for(const q of route){
    const foot=R.frame(q);
    const pose=C.pose(p,{...foot,t:q.time,seat:q.seat,bench:R.sitting(q),sit:q.sit,yaw:q.yaw,
      speed:q.speed,distance:q.distance,lookYaw:q.lookYaw||0,pitch:q.pitch});
    stats.poses++;
    for(const [angle,pitch] of [[null],[2.133,.054],[0,-1.321],[.83,-.638],[-1.25,.46],[Math.PI,-.172]]){
      const view=V.lens({...q,chase:angle==null?undefined:q.yaw+angle,elevation:pitch},pose,foot,1.32);
      if(view.third<.136)continue;
      const amount=measure(actor,q,pose,foot,view);
      if(q.bench>=0&&angle===null){
        stats.bench++;
        if(amount<.999)stats.misses.push([actor,q.label,amount]);
      }
      if(q.bench===0&&q.sit===1&&angle===2.133){
        if(amount>.94)stats.profiles++;
        stats.profileMin=min(stats.profileMin,amount);
      }
      if(q.bench>=0&&q.sit===1&&angle===null)for(const t of [.012,.054,.128,.293,.617]){
        const globe=V.crystal(q,foot,view,t,{yaw:.432,pitch:.454});
        measure(actor,q,pose,foot,globe,true);
      }
    }
  }
}
console.log(JSON.stringify(stats,(k,v)=>typeof v==='number'?+v.toFixed(6):v));
assert.equal(stats.errors,0,'肩后有实物穿过近裁面');
assert.equal(stats.bench,species.length*10,'两座必须全程有取景');
assert.equal(stats.misses.length,0,'坐姿、落座、换座不应隐去人物');
assert(stats.profiles>=species.length*.8,'侧面应保留人物');
assert(stats.visible>stats.hidden&&stats.hidden>0&&stats.soft>0);
