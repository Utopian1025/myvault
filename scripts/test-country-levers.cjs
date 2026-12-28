// node scripts/test-country-levers.cjs [--dense]
// 使用正式地图、碰撞体、拾取号、动作和手部网格。纯 CPU，水窖与材料只在隔离对象中变动。
'use strict';
require('node:os').setPriority(16);
const assert=require('node:assert/strict');
const castle=require('./isolated-castle.cjs')(),{P,load,context}=castle;
require('./load-landscapes.cjs')(context);
for(const n of ['coffee3d','fishdex','aqua3d','angling'])load('js/'+n);
load('art/walkableRooms');load('js/homeGrid');
let now=0;context.performance={now:()=>now};
P.ui={toast(){}};
const R=require('./inspect-traveler.cjs')();
require('./load-landscapes.cjs')(R.ctx);
Object.assign(P,{EQUIPMENT:R.P.EQUIPMENT,PROTAGONIST:R.P.PROTAGONIST,SPECIES:R.P.SPECIES,HOME_PETS:R.P.HOME_PETS});
load('js/island',src=>src.replace('  function voxels() {','  function voxels() { if(vox)return vox;')
  .replace('  PP.isle = {',`  PP.leverQA={
    start(id,m){
      S().dest=id;const b=voxStart(m,id);
      fillVox(b,null);vox=b.V;navC=null;navB=null;fp={q:{lv:1},keys:new Set(),p:{}};
      return nav();
    },
    bind(a){fp=a},frame(t){if(!actInScene(t,false))throw Error(fp._herr);return fp._hero},
    camera(d,high=false,aspect=1){
      L={vw:802*aspect,vh:802};Object.assign(S(),{fpDist:d,worldHigh:high,worldZoom:d,fpFov:78,reduceMotion:true});
      fp._cam=fp._camT=null;fp.last=performance.now();fp.camD=d;
      return fpCam();
    },
    navFree,navPath,navLos,navH,gu,gi,GN,surf,blocked,countryRoute,countryView,fpPlan,bodyHits,fpMove,countryUse,countryFace,countryStep,get fp(){return fp}
  }; PP.isle = {`));
const T=P.leverQA,D=P.DEST,C=P.COUNTRY3D;
const cases=[['garden','pump'],['orchard','press']];

const E=castle.econ;
E.bag={apple:4};E.farm=[{water:0,stage:1,wet:false,crop:'corn'}];
Object.assign(P.econ,{ITEMS:{},has:k=>!!E.bag[k],plotInfo:i=>E.farm[i],give(k,n){E.bag[k]=(E.bag[k]||0)+n}});
const cistern={water:99};
P.econ.waterPlot=i=>{if(!E.farm[i]||E.farm[i].water>=3||cistern.water<3)return false;E.farm[i].water++;cistern.water-=3;return true};
P.CIV={waterCost:()=>3,st:()=>cistern};P.coffeeSound={stop(){}};P.save={soon(){}};
P.econ.ITEMS.applejuice={name:'鲜榨苹果汁'};
load('js/country');
const K=2.83/1.155;
const diff=(a,b)=>Math.hypot((a[0]-b[0])*K,(a[1]-b[1])*K,a[2]-b[2]);
function rig(id,kind,season='summer'){
 const m=D.build(id,{season,snow:season==='winter',furn:[],finishes:{},deco:[]}),map=T.start(id,m),site=C.sites(id).find(s=>s.kind===kind),stand=C.leverStand(site);
 const {u,v}=stand,ground=D.surfZ(id,site.u,site.v),z=T.surf(u,v,ground+1.01).z;
 const h={k:'country',id,site,pk:site.pk},job=P.COUNTRY.action(site);
 assert.equal(job.verb,kind);
 const setup=(species='cat',pt=stand)=>{
   now=1000;const p=R.pet(species);p.action='fp';
   const a={p,q:{u:pt.u,v:pt.v,z:pt===stand?z:T.navH(1,pt.u,pt.v),lv:1},keys:new Set(),yaw:stand.yaw,pitch:-.12,bob:0,planted:true};
   T.bind(a);return a;
 };
 const target=phase=>(kind==='pump'?[C.pumpGrip(phase),C.pumpRest]:[C.pressRest,C.pressGrip(phase)]).map(p=>[p[0]+site.u,p[1]+site.v,p[2]+ground]);
 return {m,map,site,stand,h,job,ground,z,setup,target};
}
const who=Object.keys(P.SPECIES),dense=process.argv.includes('--dense');
assert(who.length>=45);

// 从实际导航返回的折点逐段调用人物的 fpMove。包含泵前半格导航点之外的最后一小步。
function walk(id,profile,season){
  const {site,stand,h,setup,z,job}=profile;
  const sp=D.spawn(id),start=[sp],trace={season,routes:0,steps:0,returns:0,starts:0,stops:0};
  for(const s of C.sites(id)){
    if(s===site)continue;
    setup('cat',sp);
    const pt=T.countryRoute(s)?.at(-1);
    if(pt)start.push(pt);
  }
  for(const origin of start){
    const fp=setup('cat',origin),speed=.077;
    const route=T.countryRoute(site);
    assert(route?.length,id+' 无法规划 '+JSON.stringify(origin));
    for(const pt of route){
      for(let j=0;j<1000;j++){
        const du=pt.u-fp.q.u,dv=pt.v-fp.q.v,d=Math.hypot(du,dv);
        if(d<.0005)break;
        const k=Math.min(1,speed/d);
        assert(T.fpMove(du*k,dv*k)&&!fp.air&&j<999,id+' 过道受阻 '+JSON.stringify({pt,q:fp.q}));
        trace.steps++;
      }
    }
    assert(Math.hypot(fp.q.u-stand.u,fp.q.v-stand.v,fp.q.z-z)<.001,id+' 未到精确站位');
    assert.equal(T.countryRoute(site).length,0);
    trace.routes++;
    T.countryFace(site);
    T.countryUse(h);
    assert(fp.work?.site===site&&fp.work.verb===job.verb&&fp.work.dur===job.ms,id+' 到达后无法开工');
    trace.starts++;
    now+=job.ms*.44;fp.keys.add('b');T.countryStep();
    assert(!fp.work,id+' 离开后继续工作');trace.stops++;
    fp.keys.clear();
    assert(T.fpMove(-Math.cos(stand.yaw)*.38,-Math.sin(stand.yaw)*.38),id+' 离台受阻');
    T.countryUse(h);
    const aim=fp.mapGoal;
    assert(!fp.work&&aim?.site===site,id+' 侧边不能直接隔空启动');
    T.countryUse(h);assert.equal(fp.mapGoal,aim,id+' 重复按键重建路线');
    fp.mapGoal=null;
    const back=T.countryRoute(site);
    assert(back?.length&&back.at(-1).lv===1);
    for(const p of back)assert(T.fpMove(p.u-fp.q.u,p.v-fp.q.v));
    fp.yaw+=1.204;T.countryUse(h);
    assert(!fp.work&&fp.mapGoal?.site===site&&!T.countryRoute(site).length,id+' 转身应仅校正朝向');
    fp.mapGoal=null;T.countryFace(site);T.countryUse(h);
    assert(fp.work?.site===site,id+' 再次对准不能循环导航');trace.starts++;
    fp.yaw+=.16;T.countryStep();assert(!fp.work);trace.stops++;trace.returns++;
  }
  assert(trace.routes>=5&&trace.stops===trace.starts);
  return trace;
}
function finish(profile){
  const {h,job,site,setup}=profile;
  const before=[cistern.water,E.farm[0].water,E.bag.apple,E.bag.applejuice||0];
  const f=setup();T.countryFace(site);T.countryUse(h);
  assert(f.work?.site===site);
  now+=job.ms-1;T.countryStep();
  assert(f.work?.site===site);now++;T.countryStep();
  assert(!f.work&&P.COUNTRY.action(site).verb===job.verb);
  if(job.verb==='pump'){
    assert.equal(cistern.water,before[0]-3);assert.equal(E.farm[0].water,before[1]+1);
  }else{
    assert.equal(E.bag.apple,before[2]-1);assert.equal(E.bag.applejuice,before[3]+1);
  }
}
// 线段与三角形双向逐边检验。只记非共面、交点在线段内部的穿越。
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
function tree(items){
  const n={x:Infinity,y:Infinity,z:Infinity,X:-Infinity,Y:-Infinity,Z:-Infinity};
  for(const q of items){
    n.x=Math.min(n.x,q.x);n.y=Math.min(n.y,q.y);n.z=Math.min(n.z,q.z);n.X=Math.max(n.X,q.X);n.Y=Math.max(n.Y,q.Y);n.Z=Math.max(n.Z,q.Z);
  }
  if(items.length<7)n.items=items;
  else{
    const sizes=[n.X-n.x,n.Y-n.y,(n.Z-n.z)/K],i=sizes.indexOf(Math.max(...sizes));
    const lo='xyz'[i],hi='XYZ'[i];items.sort((a,b)=>a[lo]+a[hi]-b[lo]-b[hi]);
    n.left=tree(items.slice(0,items.length>>1));n.right=tree(items.slice(items.length>>1));
  }
  return n;
}
const out=(a,b)=>a.x>b.X||a.y>b.Y||a.z>b.Z||a.X<b.x||a.Y<b.y||a.Z<b.z;
function query(node,v,visit){
  if(out(node,v))return;
  if(node.items){for(const q of node.items)if(!out(q,v)&&hit(v.a,v.b,v.c,q.a,q.b,q.c))visit(q);}
  else{query(node.left,v,visit);query(node.right,v,visit);}
}

assert(hit([0,0,0],[1,0,0],[0,1,0],[.1,.1,-1],[.1,.1,1],[2,2,1]));
assert(!hit([0,0,0],[1,0,0],[0,1,0],[.8,.8,-1],[.8,.8,1],[2,2,1]));


// 以拾取号截取完整机器。认出两段真正可以握住的圆木，逐个端点核对圆截面和可握长度。
function parts(m,site,target,moving){
  const pieces=[],vec=i=>[Math.fround(m.p[i]),Math.fround(m.p[i+1]),Math.fround(m.p[i+2])];
  const pump=site.kind==='pump',side=(pump?0:1)^Number(!moving),[u,v,h]=target[side];
  const r=moving?.044:.043,L=moving?(pump?.172:.176):.398;
  const isHandle=p=>{
    const x=p[0]-u,y=p[1]-v,z=p[2]-h,d=pump?y:x;
    const width=moving?Math.hypot(d,z/K):Math.hypot(x,y);
    const length=moving?(pump?x:y):z;
    return (Math.abs(width-r)<.00001||!moving&&width<.00001)&&Math.abs(Math.abs(length)-L)<.00001;
  };
  let wood=0;
  for(let i=0;i<m.p.length;i+=9){
    const code=m.m[i/3];
    if((code>>5)!==site.pk)continue;
    const q=box(vec(i),vec(i+3),vec(i+6));
    assert(Number.isFinite(q.x+q.y+q.z+q.X+q.Y+q.Z));
    if((code&31)===P.g3.MAT.plank&&isHandle(q.a)&&isHandle(q.b)&&isHandle(q.c)){
      wood++;q.grip=side;
    }
    pieces.push(q);
  }
  assert(moving?wood===24:wood>=18,site.nm+' 握柄缺失或截面错误 '+wood);
  const mesh=tree(pieces);
  mesh.n=pieces.length;
  return mesh;
}
function skin(batch,base,motion,part,site,totals,label){
  const {p,t}=batch,I=t.I,vec=i=>[p[i],p[i+1],p[i+2]];
  const axis=site.kind==='pump'?1:0,far=axis?'Y':'X',end=Math.max(base[far],motion[far]);
  assert(I.length>=(part==='尾巴'?3:1500)&&I.length%3===0&&p.length===t.P.length);
  totals.body+=I.length/3;
  let j;
  function mark(q){
    const tag=part||t.slots[t.muscle[I[j]]];
    const hand=/^(finger|thumb|paw)(L|R)/.exec(tag);
    if(hand&&q.grip===(hand[2]==='L'?0:1)){
      totals.touch[q.grip]++;
      return;
    }
    totals.collisions++;
    if(totals.samples.length<6)totals.samples.push({label,tag,triangle:[q.a,q.b,q.c]});
  }
  for(j=0;j<I.length;j+=3){
    const a=3*I[j],b=3*I[j+1],c=3*I[j+2];
    if(p[a+axis]>end&&p[b+axis]>end&&p[c+axis]>end)continue;
    const node=box(vec(a),vec(b),vec(c));
    query(base,node,mark);query(motion,node,mark);
  }
}
// 对模型作双面中心射线，保留最前面的实际拾取号。

function ray(mesh,eye,yaw,pitch,bound=30){
 const dx=Math.cos(yaw)*Math.cos(pitch),dy=Math.sin(yaw)*Math.cos(pitch),dz=K*Math.sin(pitch);
 let near=bound,hit=null;
 for(const m of mesh){
  const p=m.p;
  for(let j=0;j<p.length;j+=9){
   const x=p[j],y=p[j+1],z=p[j+2],ax=p[j+3]-x,ay=p[j+4]-y,az=p[j+5]-z,
         bx=p[j+6]-x,by=p[j+7]-y,bz=p[j+8]-z;
   const hx=dy*bz-dz*by,hy=dz*bx-dx*bz,hz=dx*by-dy*bx;
   const det=ax*hx+ay*hy+az*hz;if(Math.abs(det)<1e-12)continue;
   const sx=eye[0]-x,sy=eye[1]-y,sz=eye[2]-z;
   const u=(sx*hx+sy*hy+sz*hz)/det;
   if(u<0||u>1)continue;
   const a=sy*az-sz*ay,b=sz*ax-sx*az,c=sx*ay-sy*ax;
   const v=(dx*a+dy*b+dz*c)/det;
   if(v<0||v+u>1)continue;
   const t=(bx*a+by*b+bz*c)/det;if(t<.012||t>=near)continue;
   near=t;hit={pk:m.m[j/3]>>5,t,point:[eye[0]+dx*t,eye[1]+dy*t,eye[2]+dz*t]};
  }
 }
 return hit;
}

// 时间按各自动作的正式工时，显式包含起止、全握和松手过渡，以及三次泵水的最低点。
function timeline(kind){
  const sample=[0,.085,.118,.136,.147,.153,.158,.198,.272,.386,.50,.614,.728,.789,.842,.854,.887,.909,.946,.999];
  if(kind==='press')for(const q of [.406,.569,.775,.787])sample.push(.147+q*.706);
  if(dense)for(let j=0;j<108;j++)sample.push(j/108);
  if(dense)for(const t of [.095,.136,.854,.909])for(let dt=-12;dt<=12;dt++)sample.push(t+dt*.001);
  return [...new Set(sample)].sort((x,y)=>x-y);
}
function measure(id,kind,profile){
  const {m,site,stand,h,job,ground,z,setup,target}=profile;
  const base=parts(m,site,target(0),false);
  const floor=(x,y)=>D.surfZ(id,x,y);
  const rest=new P.g3.Mesh();
  C.dyn(rest,id,floor,{phase:'day',season:'summer',t:1.134});
  const view=[m,rest].map(o=>({p:Float64Array.from(o.p),m:Int32Array.from(o.m)}));
  const totals={kind,job:job.ms,standing:[stand.u,stand.v,z],base:base.n,moving:0,shots:0,paired:0,body:0,held:0,visible:0,
    touch:[0,0],maxGap:0,collisions:0,samples:[],aim:0,offsets:0,miss:[],manual:0,digits:0,edge:1,depth:99};
  const snapshots=timeline(kind).map(u=>{
    const active=new P.g3.Mesh(),grips=target(u);
    C.dyn(active,id,floor,{work:{verb:kind,pk:site.pk},progress:u,season:'summer',t:1+u*job.ms/1000});
    const moving=parts(active,site,grips,true);
    totals.moving=Math.max(totals.moving,moving.n);
    if(kind==='pump'){
      const [x,y,z]=C.pumpGrip(u);
      assert(Math.abs(Math.hypot(x-.241+.926,(z+1.201-5.13)/K)-1.159)<1e-7,'摇臂伸缩');
      assert(Math.abs(y-.692)<1e-7);
    }else{
      const [x,y,z]=C.pressGrip(u);
      assert(Math.abs(x-1.316)+Math.abs(y+.273)<1e-7&&z-1.803>.89&&z-1.803<2.65,'滑杆离开导套');
    }
    return {u,moving,grips};
  });
  for(const species of who){
    // 轻推鼠标取消自动对焦后，准星仍须落在器具上。上一站低头、抬头均可来此。
    for(const [x,y] of [[-.112,0],[.112,0],[0,-.054],[0,.054]]){
      const trial=setup(species);trial.eyeH=P.PROTAGONIST.eyeLevel(trial.p)+(x+y>0?.14:-.419);
      T.countryFace(site);trial.yaw+=x;trial.pitch+=y;
      T.frame(now);
      const cam=T.camera(0),hit=ray(view,cam.eye,cam.yaw,cam.pitch,60);
      assert(!trial.bankAim&&cam.third===0);
      totals.offsets++;
      if(hit?.pk!==site.pk)totals.miss.push({species,x,y,eye:cam.eye,pitch:cam.pitch,yaw:cam.yaw,pk:hit?.pk});
    }
    if(['brownbear','chick','cat'].includes(species))for(const d of [4,4.28,7,14]){
      for(const [x,y]of [[-.112,0],[.112,0],[0,-.054],[0,.054],[0,0]]){
        const trial=setup(species);trial.camD=d;
        T.countryFace(site);trial.yaw+=x;trial.pitch+=y;
        T.frame(now);
        const cam=T.camera(d),hit=ray(view,cam.eye,cam.yaw,cam.pitch,60);
        assert(cam.third&&hit?.pk===site.pk,[kind,species,d,x,y,hit?.pk,'手动转动后拾取或机位失效'].join(' '));
        totals.turns=(totals.turns||0)+1;
      }
    }
    const f=setup(species);T.countryFace(site);T.frame(now);
    for(const [d,high] of [[0,false],[4,false],[6,false],[7,false],[9,false],[14,false],[24,true]]){
      const cam=T.camera(d,high);
      assert.equal(!!cam.third,d>0,[species,kind,d,'第三视角意外退回眼位',JSON.stringify(cam)].join(' '));
      const hit=ray(view,cam.eye,cam.yaw,cam.pitch,60);
      assert.equal(hit?.pk,site.pk,[species,kind,d,'准星落空',JSON.stringify({cam,hit})].join(' '));
      totals.aim++;
    }
    T.countryUse(h);assert.equal(f.work?.site,site);
    let viewAngle;
    for(const {u,moving,grips} of snapshots){
      now=f.work.t0+job.ms*u;
      const a=T.frame(now),b=a.frame,cam=T.camera(0);
      const label=[kind,species,u].join('/');
      assert.equal(a.lines.length,0,label+' 不应再绘延长杆');
      assert(!cam.third&&diff(cam.eye,a.eyeWorld)<.00001,label+' 镜头偏离双眼');
      assert(diff(b.origin,[stand.u,stand.v,z])<.00001,label+' 保护体素把角色推离了握点');
      const held=u>=.147&&u<=.854;
      for(const [i,p] of grips.entries()){
        assert(diff(P.EQUIPMENT.world(b,a.actualGrips[i]),p)<1e-6,label+' 实际握点漂移');
        if(!held)continue;
        const gap=diff(P.EQUIPMENT.world(b,b.fore[i]),p);
        assert(gap<1e-5,label+' 手掌离开握点 '+gap);
        totals.maxGap=Math.max(totals.maxGap,gap);totals.held++;
        const h=b.holds[i],movingHand=i===(kind==='pump'?0:1);
        assert(h.type==='wrap'&&Math.abs(h.radius-(movingHand?.044:.043)*K)<1e-6,label+' 木柄半径');
        assert(h.axis[movingHand?1:2]*(movingHand&&i?-1:1)>.999,label+' 虎口轴向');
        if(u>=.16&&u<=.847){
          const screen=R.project(a,p,802,802,cam.fov,cam);
          assert(screen.seen,label+' 握点离开方窗 '+JSON.stringify(screen));totals.visible++;
          if(viewAngle==null)viewAngle=cam.fov;
          assert(Math.abs(cam.fov-viewAngle)<1e-7,label+' 开角跟着泵水起落');
        }
      }
      const paired=u===.272||u===.909;
      const {head,cloth,batches}=paired?R.pair(a,u===.272):R.draw(a,false,false);
      if(paired)totals.paired++;
      // 实拍见到木柄中心在画面中，指尖却有一截在外。单独投影已蒙皮的指节和拇指。
      if(u>=.16&&u<=.847){
        const {p,t}=cloth;
        for(let j=0;j<t.slots.length;j++){
          if(!/^(finger|thumb)[LR]/.test(t.slots[j]))continue;
          for(let k=t.muscle.indexOf(j);k>=0&&t.muscle[k]===j;k++){
            const pt=R.project(a,[p[k*3],p[k*3+1],p[k*3+2]],802,802,cam.fov,cam);
            totals.edge=Math.min(totals.edge,pt.u,1-pt.u,pt.v,1-pt.v);
            totals.depth=Math.min(totals.depth,pt.d);totals.digits++;
            if(!pt.seen)assert.fail(label+' '+t.slots[j]+' 指尖离开方窗 '+JSON.stringify(pt));
          }
        }
      }
      skin(head,base,moving,'头脸',site,totals,label);
      skin(cloth,base,moving,null,site,totals,label);
      if(b.face.tailMesh)skin(batches.find(q=>q.t===b.face.tailMesh.t),base,moving,'尾巴',site,totals,label);
      totals.shots++;
    }
    f.pitch+=.037;
    const manual=T.camera(0);
    assert(!f.bankAim&&Math.abs(manual.pitch-f.pitch)<1e-5,kind+' 手动转头未解除对焦');
    totals.manual++;
  }
  assert(totals.touch[0]&&totals.touch[1]);
  assert.equal(totals.digits,totals.visible*6*(3*10+12),'每只手三根长指和一根拇指各有六圈顶点');
  return totals;
}
const report={dense,species:who.length,results:[]};
for(const [id,kind] of cases){
  const profile=rig(id,kind);
  const routes=[walk(id,profile,'summer')];
  const data=measure(id,kind,profile);
  finish(profile);
  const winter=rig(id,kind,'winter');routes.push(walk(id,winter,'winter'));finish(winter);
  report.results.push({...data,routes});
}
console.log(JSON.stringify(report));
for(const q of report.results)assert.equal(q.collisions,0,q.kind+' 除掌指接触木柄之外有穿越');
for(const q of report.results)assert.equal(q.miss.length,0,q.kind+' 微调视角时失焦');
