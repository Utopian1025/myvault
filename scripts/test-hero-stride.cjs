// node scripts/test-hero-stride.cjs OUT [hedgehog,cat|all] [--wind] [--fps=60] [--reduced] [--mesh] [--audit] [--record] [--only=walk,sprint]
// 原装主角和双腿，读取逆解以后实际提交的靴底轴、靴头、膝和手腕。鸣风峡以三角地形复原，
// 没有读档、键盘、GPU 或用户设置。此处只跑运动与支撑，实机地图障碍和相机需另用实际场景交叉测。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
require('node:os').setPriority(10);
const {P,load,pet,make}=require('./inspect-traveler.cjs')();
const {cos,sin,hypot,max,min,abs,PI,floor,atan2}=Math,T=PI*2,K=2.83/1.155;
const [out,species='hedgehog',...flags]=process.argv.slice(2),arg=k=>flags.find(a=>a.startsWith('--'+k+'='))?.split('=')[1];
const audit=flags.includes('--audit'),record=flags.includes('--record'),wind=flags.includes('--wind'),reduced=flags.includes('--reduced');
const fps=Number(arg('fps')||60),dt=1/fps,names=species==='all'?Object.keys(P.SPECIES):species.split(',');
assert(out&&Number.isFinite(dt)&&dt>0&&dt<.3);
fs.mkdirSync(out,{recursive:true});
const prior=arg('prior');
if(prior){load('folkRig',prior);load('folkTailor',prior);load('protagonist',prior);}
load('groundStep',prior);
if(wind)for(const n of ['fort_city','botany','depthEco','depthLand','depthRelief','depthLinks','depthCache','depthMap','depthWalk'])load(n);
const S=P.GROUND_STEP,W=P.DEPTH_WALK,L=wind?P.DEPTH_LAND.level('wind'):null;
const setup=(name,mult,yaw=0)=>{
  const p=pet(name);p.action='fp';p.d.id='stride-fake';
  const f={p,keys:new Set(),q:{u:0,v:0,z:0,lv:1},safe:{},yaw,pitch:-.122,last:902};
  if(!wind)return {f};
  const q={u:105,v:95,z:W.base(L,105,95)},saved={rev:2,id:L.id,...q,yaw:atan2(1,-14)+yaw,pitch:-.122};
  const settings={worldPoint:{rev:1,dest:null,depth:saved},depthRecord:{rev:2,book:{},seen:{},work:{},trips:[]},fpSpeed:mult,fpFov:110};
  const v=W.create({get:()=>f,settings:()=>settings,home:()=>true,speed:()=>settings.fpSpeed,sync(){},refresh(){},remember(){}});
  v.cache.cells.set(L.index,{L,gpu:{}});v.cache.prepare=()=>{};v.restore();
  assert.equal(f.depth.index,L.index);assert(!f.depth.pending&&hypot(f.q.u-q.u,f.q.v-q.v)<.01);
  return {v,f};
};
const dist=(a,b)=>hypot(a[0]-b[0],a[1]-b[1]);
const soleData=new WeakMap();
function shoes(F){
  if(!soleData.has(F.p)){
    const {t}=P.FOLK_BODY.clothPose(F),detail=['bootL','bootR'].map(k=>{
      const id=t.slots.indexOf(k),list=[];
      for(let j=0;j<t.muscle.length;j++)if(t.muscle[j]===id&&t.P[j*3+2]<.279)list.push(t.P.slice(j*3,j*3+3));
      assert(list.length>5);
      return list;
    });
    soleData.set(F.p,detail);
  }
  return soleData.get(F.p);
}
const diff=(a,b)=>atan2(sin(a-b),cos(a-b));
function boots(F,g){
  const {style,bones:B,theta}=F.rig,s=style.scale;
  const c=cos(F.yaw),u=sin(F.yaw),[x,y,z]=F.origin,w=s/K;
  const point=([a,b,h])=>[x+(c*a-u*b)*w,y+(u*a+c*b)*w,z+h*s];
  return ['L','R'].map((tag,i)=>{
    const phase=theta/T+i*.5,p=phase-floor(phase),leg=B['boot'+tag],o=leg[0],side=i?1:-1;
    const toe=point(o.map((r,k)=>r+.579*leg[1][k])),heel=point(o);
    const sole=P.FOLK_BODY.sole(leg,side*(1+(style.breadth-1)*.59),F);
    let height=heel[2]+sole*s;
    if(wind){
      height=1e9;
      for(const a of shoes(F)[i]){
        const v=o.map((q,j)=>q+a[0]*leg[1][j]+a[1]*leg[2][j]+a[2]*leg[3][j]),[X,Y,Z]=point(v);
        const base=W.base(L,X,Y);
        if(base!=null)height=min(height,Z-base);
      }
    }
    const a=F.ankles[i],k=F.knees[i],h=F.hips[i],elbow=F.elbows[i],wrist=F.wrists[i];
    const angle=atan2(leg[1][1],leg[1][0]),yaw=angle+F.yaw;
    const bend=(k[0]-(h[0]+a[0])*.5)*cos(angle)+(k[1]-(h[1]+a[1])*.5)*sin(angle);
    const step=F.move.stepPlan,settle=!!step?.rest;
    const shift=F.move.travel&&(settle?g.plant[i].load&&step.rest.age>.06:p<g.duty);
    return {heel,toe,angle,yaw,phase,height,shift,bend,wrist,elbow,point:o,knee:k,hip:h,settle};
  });
}
// 对照最终蒙皮后的真实靴筒口。每个顶点到胫骨轴的高度和半径应等于其原稿，
// 还要确认鞋底和后跟没有一起动。双脚分查，不能用平均值抵消偏移。
const checkMesh=flags.includes('--mesh');
function cuff(F,peak,stats){
  const {t,P:pos}=P.FOLK_BODY.clothPose(F),s=F.rig.style.scale,ranges=[];
  for(const [i,tag]of ['L','R'].entries()){
    const foot=F.rig.bones['boot'+tag],shin=F.rig.bones['leg'+tag][3];
    const id=t.slots.indexOf('boot'+tag),heel=F.ankles[i];
    const lo=t.muscle.indexOf(id),hi=t.muscle.lastIndexOf(id);
    ranges.push([3*lo,3*hi+3]);
    for(let j=3*lo;j<3*hi+3;j+=3){
      const x=t.P[j],y=t.P[j+1],z=t.P[j+2];
      if(z<.248){
        let err=0;
        for(let k=0;k<3;k++)err+=((foot[0][k]+x*foot[1][k]+y*foot[2][k]+z*foot[3][k])*s-pos[j+k])**2;
        peak('floorError',Math.sqrt(err),i);
        stats.heelVertices++;
      }
      if(z<.831||F.swing<.401)continue;
      const a=(pos[j]-heel[0])/s,b=(pos[j+1]-heel[1])/s,h=(pos[j+2]-heel[2])/s;
      const along=a*shin[0]+b*shin[1]+h*shin[2],radial=Math.sqrt(max(0,a*a+b*b+h*h-along*along));
      peak('cuff',abs(radial-hypot(x,y)),i);peak('ankle',abs(along-z+P.FOLK_RIG.bind.boot),i);
      stats.upperVertices++;
    }
  }
  // 用真实鞋底、鞋跟、靴筒检查双脚间隙。存在正的分隔平面才能确认两只靴子无交叠。
  // 缺少分隔平面只能说明还需实面复核，不能据此认定有穿模。
  let gap=-Infinity;
  for(const nz of [0,.173,-.173,.378,-.378,.635,-.635,.921,-.921,1.315,-1.315,2,-2,4,-4]){
    if(gap>.01)break;
    for(let k=0;k<48;k++){
      const nx=cos(T*k/48),ny=sin(T*k/48);
      let left=-Infinity,right=Infinity;
      for(let j=ranges[0][0];j<ranges[0][1];j+=3)left=max(left,pos[j]*nx+pos[j+1]*ny+pos[j+2]*nz);
      for(let j=ranges[1][0];j<ranges[1][1];j+=3)right=min(right,pos[j]*nx+pos[j+1]*ny+pos[j+2]*nz);
      gap=max(gap,(right-left)/s/hypot(1,nz));
    }
  }
  if(gap<stats.skinGap){stats.skinGap=gap;stats.worst.skin=stats.frames;}
}
const digits=(k,v)=>typeof v==='number'?+v.toFixed(6):v;
const trials=[],fail=[];
function trial(name,id,mult,parts,yaw=0,guide=false){
  const {v,f}=setup(name,mult,yaw),start={...f.q},track=[];
  const stats={name,id,mult,frames:0,walk:0,run:0,idle:0,noDrive:0,feet:0,move:0,stance:0,cross:0,miss:0,
    upperVertices:0,heelVertices:0,skinGap:1e9,cuff:0,ankle:0,floorError:0,rock:0,eyeLift:0,stepHz:0,travel:0,skate:0,toeDrift:0,rotate:0,shoeAir:0,ankleGap:1e9,bend:1e9,wrist:0,stop:0,start:0,tilt:0,views:0,worst:{}};
  const peak=(k,n,i=0)=>{assert(Number.isFinite(n),id+'/'+k);if(n>stats[k]){stats[k]=n;stats.worst[k]=[stats.frames,i];}};
  let prev=null,total=0;
  const end=id==='short25'?{u:103.74,v:95.09}:{u:91,v:96};
  if(guide&&v)f.depth.go={pts:id==='short25'?[{u:104.84,v:95.012},{u:104.56,v:95.031},end]:[{u:101,v:95.3},{u:97,v:95.58},end],i:0};
  for(const [len,keys]of parts)for(let j=0;j<Math.round(len*fps);j++){
    total+=dt;f.last+=dt*1000;
    const old={...f.q};
    let g,walked=0;
    function simulate(dt){
      g=S.start(f,null,dt,false,reduced);
      const before=g.cy;
      f.keys.clear();for(const k of keys.split(' '))if(k)f.keys.add(k);
      if(v)v.step(dt,false,false);
      else{
        const a=+f.keys.has('f')-+f.keys.has('b'),b=+f.keys.has('r')-+f.keys.has('l'),n=hypot(a,b)||1;
        f.yaw+=dt*2.4*(+f.keys.has('tr')-+f.keys.has('tl'));
        const x=cos(f.yaw),y=sin(f.yaw),cruise=S.pace(g,a,b,f.keys.has('run'),false,false,1,mult);
        g.manual=!!(a||b);
        const d=S.direct(g,dt,(x*a-y*b)/n,(y*a+x*b)/n,g.manual?cruise:0,false,true);
        if(d){f.q.u+=d[0];f.q.v+=d[1];}
        S.finish(f,g,null);
      }
      const flip=g.flipAt===g.stamp?g.flip:0;
      walked+=max(0,g.cy-before-flip);
      assert(g.contact.length<=1,id+' 单步重复触地');
      if(g.contact.length){
        const tap=g.contact[0];
        assert.equal(tap.side,floor(g.cy/PI)%2?1:-1);
        assert(floor(g.cy/PI)>floor((before+flip)/PI)||!prev||prev.load<.2,id+' 反向空打脚印');
        assert(tap.t>=0&&tap.t<=1);
        stats.taps=(stats.taps||0)+1;
      }
      if(flip)stats.reversals=(stats.reversals||0)+1;
    }
    if(S.advance)S.advance(dt,f.last,simulate);else simulate(dt);
    const delta=hypot(f.q.u-old.u,f.q.v-old.v),active=S.frame(f),moving=!!active&&g.weight>.017;
    const pose={t:f.last/1000,dt,moving,walking:moving,walk:active?g.weight*(1+.4*g.run):0};
    const F=make(f,pose).frame,feet=boots(F,g);
    if(!(stats.frames%17)){
      const X=make(f,pose).frame;
      assert.deepEqual([...F.hind.flat(),...F.wrists.flat(),...F.eye],[...X.hind.flat(),...X.wrists.flat(),...X.eye],id+' 同一时刻重绘重复推进');
      stats.views++;
    }
    stats.travel+=delta;stats.frames++;stats[F.anim]=(stats[F.anim]||0)+1;
    const eye=F.origin[2]+F.eye[2]-f.q.z;
    if(prev){peak('rock',abs(prev.eye-eye));peak('eyeLift',abs(prev.eye+prev.q.z-eye-f.q.z));}
    if(checkMesh)cuff(F,peak,stats);
    if(delta>.0001){stats.move++;if(!F.move.travel)stats.noDrive++;}
    const c=g.cy;
    if(prev&&delta>.0001&&g.weight>.8)peak('stepHz',walked/PI/dt);
    const width=hypot(feet[0].point[0]-feet[1].point[0],feet[0].point[1]-feet[1].point[1]);
    if(width<stats.ankleGap)stats.worst.close=stats.frames;
    stats.ankleGap=min(stats.ankleGap,width);
    const pelvic=F.rig.bones.pelvis[2];
    if((feet[1].point[1]-feet[0].point[1])*pelvic[1]+(feet[1].point[0]-feet[0].point[0])*pelvic[0]<=0)stats.cross++;
    if(keys.includes('run')&&delta>.001)peak('tilt',-F.rig.bones.chest[1][2]);
    for(const[i,b]of feet.entries()){
      const last=prev?.feet[i];
      stats.bend=min(stats.bend,b.bend);
      if(last)peak('wrist',Math.hypot(...b.wrist.map((x,k)=>x-last.wrist[k])),i);
      if(!b.shift)continue;
      stats.feet++;peak('shoeAir',b.height,i);
      if(b.height>.071)stats.miss++;
      if(!last?.shift||floor(b.phase)!==floor(last.phase))continue;
      const slip=dist(b.heel,last.heel),tip=dist(b.toe,last.toe);
      if(!keys&&!guide)peak('stop',tip,i);
      if(g.weight<=.84||prev.load<=.84){peak('start',tip,i);continue;}
      stats.stance++;peak('skate',slip,i);peak('toeDrift',tip,i);peak('rotate',abs(diff(b.yaw,last.yaw)),i);
    }
    prev={t:total,keys,q:{...f.q},delta,anim:F.anim,feet,down:F.move.stepPlan?.down,turn:F.move.stepPlan?.face,tread:F.move.treadDrop,cy:c,load:g.weight,run:g.run,duty:g.duty,span:g.length/(2*g.duty),dx:g.dx,dy:g.dy,hip:F.rig.bones.pelvis[0],eye};
    if(record)track.push(prev);
  }
  if(guide&&v){
    stats.endGap=hypot(f.q.u-end.u,f.q.v-end.v);
    if(stats.endGap>.047||f.depth.go)fail.push([name,id,'未走完路线',stats.endGap]);
  }
  if(!checkMesh)delete stats.skinGap;
  trials.push(stats);
  if(record)fs.writeFileSync(path.join(out,name+'-'+id+'.json'),JSON.stringify({stats,start,track},digits));
  if(!stats.move||stats.noDrive||stats.cross||!stats.feet)fail.push([name,id,'行程或骨架',stats.noDrive,stats.cross]);
  if(checkMesh&&(!stats.upperVertices||!stats.heelVertices||stats.cuff>.00001||stats.ankle>.00001||stats.floorError>.00001))
    fail.push([name,id,'靴筒与腿分离或挪动鞋底',stats.cuff,stats.ankle,stats.floorError]);
  if(stats.ankleGap<.667)fail.push([name,id,'双脚间距过近',stats.ankleGap]);
  if(checkMesh&&stats.skinGap<=0)fail.push([name,id,'靴面间隙待查',stats.skinGap]);
  if(stats.toeDrift>.023)fail.push([name,id,'靴尖承重滑移',stats.toeDrift]);
  if(stats.miss||!wind&&stats.shoeAir>.035)fail.push([name,id,'承重期浮起',stats.shoeAir]);
  console.log(name,id,stats.frames,stats.move,stats.noDrive,'hz',stats.stepHz.toFixed(3),'skate',stats.skate.toFixed(4),'toe',stats.toeDrift.toFixed(4),'height',stats.shoeAir.toFixed(4),'gap',stats.ankleGap.toFixed(3),'risk',stats.miss);
}
for(const name of names){
  const run=(id,...args)=>{if(!arg('only')||arg('only').split(',').includes(id))trial(name,id,...args);};
  if(wind){
    run('walk25',2.5,[[1.4,'f'],[.3,'']]);
    run('sprint25',2.5,[[.9,'f run'],[.3,'']]);
    run('lateral25',2.5,[[1,'r run'],[.3,'']],-PI*.5);
    run('route25',2.5,[[1.86,'']],0,true);
    run('short25',2.5,[[.903,'']],0,true);
  }else{
    run('walk',1,[[1.35,'f'],[.35,'']]);run('sprint',1,[[1.4,'f run'],[.35,'']]);
    run('sprint25',2.5,[[1.24,'f run'],[.35,'']]);run('turn',1,[[1.2,'f tr'],[.83,'f run tl'],[.35,'']]);
    run('side',1,[[.78,'l'],[.7,'l run'],[.8,'r run'],[.35,'']]);
    run('flip',1,[[.74,'f run'],[.5,'b run'],[.54,'f'],[.35,'']]);
    run('arc',1,[[.68,'f l run'],[.33,'l run'],[.63,'l b run'],[.57,'b'],[.34,'']]);
    run('lead',1,[[.066,'r'],[.124,''],[.14,'b'],[.066,''],[.112,'f run'],[.064,''],[.24,'l run'],[.51,'']]);
    run('reverse',2.5,[[.133,'f run'],[.37,'b'],[.115,'f'],[.315,'b run'],[.45,'']]);
    run('shift',1,[[.5,'f'],[.55,'f run'],[.49,'f'],[.65,'f run'],[.35,'']]);
  }
}
const report={wind,fps,reduced,names,trials,fail};
fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,digits,2)+'\n');
if(!audit)assert(!fail.length,JSON.stringify(fail.slice(0,6),digits));
