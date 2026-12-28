// 复算手摇磨与旅人第三人称真实提交的三角面。纯 CPU，不读存档，不依赖浏览器。
// node scripts/test-mill-clearance.cjs [--dense] [--release]
'use strict';
const vm=require('node:vm'),assert=require('node:assert/strict');
require('node:os').setPriority(16);
const {ctx,P,pet,make,draw,load}=require('./inspect-traveler.cjs')();
for(const name of ['wildlands3d','isleRoots','gateCrown3d','dest3d','country'])load(name);
const src=P.geometryModules.country3d.toString().replace('PP.COUNTRY3D = {',
  'PP.millQA={fixtures,crank,millPeg}; PP.COUNTRY3D = {');
vm.runInContext('('+src+')()',ctx);
const {COUNTRY3D:country,millQA:Q}=P;
const site=P.COUNTRY.byPk('farm',7103),ids=Object.keys(P.SPECIES),K=2.83/1.155;
P.econ.has=k=>k==='wheat'; // 只在隔离环境令工作可用。工时、站位、地基均取游戏值。
const job=P.COUNTRY.action(site),dur=job.ms/1000,z=P.DEST.surfZ('farm',site.u,site.v);
assert.equal(job.verb,'grind');assert.equal(job.ms,2360);
assert.equal(site.kind,'mill');assert.equal(country.millSeat,2.15);assert.equal(z,.6);
assert(ids.length>=45&&ids.includes('chick')&&ids.includes('crab'));
const dense=process.argv.includes('--dense'),release=process.argv.includes('--release');
function setup(id){
  const p=pet(id);p.action='fp';
  // 脚踩铺面，磨盘在基底。复现 countryFace 完成后正对磨坊的姿态。
  const q={u:site.u+country.millSeat,v:site.v,z:1,lv:1};
  const pitch=Math.atan2(z+2.4-q.z-P.PROTAGONIST.eyeLevel(p),country.millSeat*2.45);
  return {p,q,yaw:Math.PI,pitch,keys:new Set(),
    work:{k:'country',id:'farm',tool:job.tool,verb:job.verb,site,pk:site.pk,t0:1000,dur:job.ms,origin:[q.u,q.v]}};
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

// 同第三人称的世界坐标 Float32 精度。按真实柄几何定位子件，保留锥台、端帽、托架、传动件。
// 静件只建一棵包围盒树，曲柄由相同相位的所有物种共用。飞粉不作为硬物。
const fresh=()=>new P.g3.Mesh().at(site.u,site.v,z);
function machine(pose,fixed){
  const m=fresh(),q=fresh(),peg=fixed?pose.left:pose.right;
  if(fixed)Q.fixtures.mill(m);else Q.crank(m,pose);
  Q.millPeg(q,peg);
  const at=m.p.findIndex((v,i)=>i%9===0&&v===q.p[0]&&m.p[i+1]===q.p[1]&&m.p[i+2]===q.p[2]&&m.p[i+5]===q.p[5]);
  assert(at>=0&&q.p.length>0&&q.p.every((x,i)=>x===m.p[at+i]),'手柄没有按目标位置装入实体');
  assert(m.p.length%9===0&&m.p.every(Number.isFinite));
  const vec=i=>[Math.fround(m.p[i]),Math.fround(m.p[i+1]),Math.fround(m.p[i+2])];
  const pieces=[];
  for(let i=0;i<m.p.length;i+=9){
    const b=box(vec(i),vec(i+3),vec(i+6));
    if(i>=at&&i<at+q.p.length){
      const h=(b.z+b.Z)/2-z-peg[2];
      b.group=(fixed?'左':'右')+(h<-.236?'柄根':h>.226?'柄帽':'握杆');
    }else b.group=fixed?'机座与支架':'曲柄与传动';
    pieces.push(b);
  }
  const root=tree(pieces);root.count=pieces.length;return root;
}

// 由实际旋转曲线反解右柄的东南西北四个极值，不假定匀速。
function angles(){
  const p=country.millGrip(0),q=country.millGrip(.5),tau=2*Math.PI;
  const offset=Math.atan2(p[1]-q[1],p[0]-q[0]);
  return [0,1,2,3].map(i=>{
    const goal=(i*tau/4-offset+tau)%tau;
    let a=0,b=1;
    for(let j=0;j<48;j++){
      const mid=(a+b)/2;
      if(country.millPose(mid).spin<goal)a=mid;else b=mid;
    }
    assert(Math.abs(country.millPose(b).spin-goal)<1e-10);
    return b;
  });
}
const extreme=angles(),switches=[.104,.139,.163,.164,.836,.837,.861,.896];
function schedule(){
  const times=new Set([-1,0,job.ms-1,job.ms]);
  const add=(t,ms=0)=>times.add(+(job.ms*t+ms).toFixed(6));
  for(const t of [.062,.123,.151,.384,.4258,.443,.468,.497,.5,.845,.878,.938])add(t);
  for(const t of [...switches,...extreme]){
    add(t);
    if(dense)for(const d of [.5,1,2,4,8]){add(t,-d);add(t,d);}
  }
  if(dense){
    for(let ms=0;ms<job.ms;ms+=12)times.add(ms);
    for(const [lo,hi] of [[.101,.167],[.38,.506],[.833,.899]]){
      for(let ms=Math.floor(lo*job.ms);ms<=hi*job.ms;ms+=3)times.add(ms);
    }
  }
  return [...times].sort((a,b)=>a-b);
}
const base=machine(country.millPose(0),true),parked=new Map();
function plan(ms,offset=0){
  const active=ms>=0&&ms<job.ms;
  const pose=country.millPose(active?(ms/1000)/dur:0,offset);
  if(!parked.has(pose.spin))parked.set(pose.spin,machine(pose,false));
  return {ms,active,pose,offset,turn:parked.get(pose.spin)};
}
const plans=(release?[0]:schedule()).map(ms=>plan(ms));
// 中断重开时，按停下的角度接近、放开转柄。近端和远端必测，密采增加八方位。
const start=country.millPose(0),opposite=country.millPose(.5);
const startTurns=Math.atan2(start.right[1]-opposite.right[1],start.right[0]-opposite.right[0])/(2*Math.PI);
for(const i of release?[]:dense?[0,1,2,3,4,5,6,7]:[0,4]){
  const offset=(1+i/8-startTurns)%1;
  for(const t of dense?[0,.06,.104,.119,.13,.139,.146,.154,.163,.837,.846,.854,.861,.87,.881,.896,.94,.999]:[.139,.163,.861]){
    plans.push(plan(t*job.ms,offset));
  }
}
const stats={dense,release,duration:job.ms,species:ids.length,samples:release?0:plans.length,extremaMs:extreme.map(t=>+(job.ms*t).toFixed(3)),
  fixedTriangles:base.count,movingTriangles:plans[0].turn.count,frames:0,head:0,tail:0,clothing:0,limbs:0,checks:0,grips:0,maxGrip:0,
  intersections:0,byPart:{},examples:[]};
const tags=new WeakMap();
function limbs(t){
  if(tags.has(t))return tags.get(t);
  const parts=t.slots.map(s=>/^(finger|thumb|paw|sleeve|arm)/.test(s));
  let count=0;
  for(let k=0;k<t.I.length;k+=3){
    if(parts[t.muscle[t.I[k]]]||parts[t.muscle[t.I[k+1]]]||parts[t.muscle[t.I[k+2]]])count++;
  }
  assert(count>=500);tags.set(t,count);return count;
}
function check(batch,turn,id,ms,part){
  const {p,t}=batch,I=t.I;
  assert(I.length>=(part==='tail'?3:1500)&&I.length%3===0&&p.length===t.P.length);
  if(part==='head'||part==='tail')stats[part]+=I.length/3;
  else{stats.clothing+=I.length/3;stats.limbs+=limbs(t);}
  const x=Math.max(base.X,turn.X),h=Math.max(base.Z,turn.Z);
  const vec=i=>[p[i],p[i+1],p[i+2]];
  let ix,face;
  function capture(q){
    const tag=(part==='head'?'头脸':part==='tail'?'尾巴':t.slots[t.muscle[I[ix]]])+'/'+q.group;
    stats.intersections++;
    stats.byPart[tag]=(stats.byPart[tag]||0)+1;
    if(stats.examples.length<6&&stats.byPart[tag]===1)stats.examples.push({id,ms,tag,
      body:[face.a,face.b,face.c],mill:[q.a,q.b,q.c]});
  }
  for(ix=0;ix<I.length;ix+=3){
    const a=3*I[ix],b=3*I[ix+1],c=3*I[ix+2];
    if(p[a]>x&&p[b]>x&&p[c]>x)continue;
    if(p[a+2]>h&&p[b+2]>h&&p[c+2]>h)continue;
    face=box(vec(a),vec(b),vec(c));
    assert(Number.isFinite(face.x+face.y+face.z+face.X+face.Y+face.Z));
    query(base,face,capture);query(turn,face,capture);stats.checks++;
  }
}

function drawAndCheck(actor,turn,label,ms,verify=false){
  const {head,cloth,batches}=draw(actor,false,verify),f=actor.frame;
  assert(head.t===f.face.headMesh.t&&cloth.t===f.mesh.t);
  check(head,turn,label,ms,'head');
  check(cloth,turn,label,ms,'body');
  if(f.face.tailMesh){
    const tail=batches.find(q=>q.t===f.face.tailMesh.t);
    assert(tail,'缺少尾批次 '+label);
    check(tail,turn,label,ms,'tail');
  }
  stats.frames++;
}

if(!release)for(const id of ids){
  const fp=setup(id),work=fp.work;
  for(const {ms,pose,active,turn,offset} of plans){
    work.turn=offset;
    fp.work=active?work:null;
    const shot={t:(work.t0+ms)/1000,el:active?ms/1000:0,dur:active?dur:0,
      action:active?job.verb:'hand',kind:active?job.tool:'hand'};
    // 在位时机具净空由真实网格裁定。木柄附近的粗体素会误把喙与鼻端往外推。
    let guards=0;
    const actor=make(fp,shot,{id:'farm',snap:true,protectBody:()=>guards++}),f=actor.frame;
    assert.equal(guards,active?0:1,id+' @ '+ms+'ms 防撞切换');
    assert.equal(!!actor.mill,active,id+' @ '+ms+'ms 实际工时');
    if(active){
      assert(Math.abs(actor.mill.grip-pose.grip)<1e-8);
      if(pose.grip===1){
        for(const [i,v] of [pose.left,pose.right].entries()){
          const p=P.EQUIPMENT.world(f,actor.actualGrips[i]);
          const d=Math.hypot((p[0]-site.u-v[0])*K,(p[1]-site.v-v[1])*K,p[2]-z-v[2]);
          assert(d<1e-5,id+' @ '+ms+'ms 掌心离柄 '+d);
          stats.maxGrip=Math.max(stats.maxGrip,d);stats.grips++;
        }
      }
    }
    drawAndCheck(actor,turn,id+'/'+offset.toFixed(5),ms,ms===0&&!offset);
  }
}
// 站位外即使还有工作状态也必须恢复防撞。避免范围扩大到普通走路。
for(const id of ['chick','crab']){
  const fp=setup(id);fp.q.u+=.005;
  let guards=0;
  make(fp,{t:1+dur/2,el:dur/2,dur,action:job.verb,kind:job.tool},
    {id:'farm',snap:true,protectBody:()=>guards++});
  assert.equal(guards,1,id+' 离位仍免防撞');
}

// 取消工作再迈步，取真实农田体素、按键意图、行走受阻和身体防撞。
// 测试驱动只提供时间与水平方向，不触碰玩家数据。
function releaseQA(){
  const farm=require('./isolated-castle.cjs')(),V=farm.P;
  require('./load-landscapes.cjs')(farm.context);
  let now=0;
  farm.context.performance={now:()=>now};
  V.ui={toast(){}};
  Object.assign(V,{EQUIPMENT:P.EQUIPMENT,PROTAGONIST:P.PROTAGONIST,SPECIES:P.SPECIES,HOME_PETS:P.HOME_PETS});
  const mesh=V.DEST.build('farm',{season:'summer',snow:false,furn:[],finishes:{},deco:[]});
  farm.load('js/island',s=>s.replace('  function voxels() {','  function voxels() { if(vox)return vox;')
    .replace('  PP.isle = {',`  PP.releaseQA={
      ready(m){S().dest='farm';const g=voxStart(m,'farm');fillVox(g,null);vox=g.V;},
      bind(input){fp=input;},
      pause:countryStep,
      step:fpMove,
      frame(t){if(!actInScene(t,false))throw Error(fp._herr);return fp._hero}
    }; PP.isle = {`));
  const T=V.releaseQA;T.ready(mesh);
  const sides={f:[-1,0],b:[1,0],l:[0,1],r:[0,-1]};
  const times=dense?[0,5,8,12,17,22,36,44,64,86,100,104,123,145,165,182,199,217,233,251,265,279,281,315,347,375,392,410,431,452,483,524]:
    [0,8,12,22,44,77,104,145,199,233,279,281,347,410,524];
  const pivot=dense?[0,44,77,102,121,145,167,193,211,229,241,257,271,288,302,321,343,365,392,427,473,
    ...Array.from({length:15},(_,i)=>500+68*i)]:[0,44,102,229,271,343,427,500,636,772,908,1044,1112,1248,1316,1384,1452];
  const subjects=dense?ids:['cat','chick','pig','crab','octopus','seal','polarbear','dragon','snowleopard','shark','tiger'];
  const stops=dense?[.13,.164,.445,.735]:[.445,.735];
  const report={stops,walkMs:times.length,pivotMs:pivot.length,walk:0,pivot:0,minX:Infinity,maxStep:0,maxCorrection:0};
  stats.species=subjects.length;
  for(const id of subjects)for(const t of stops){
    // 2.5 格/秒查慢速过渡，密采另在旧穿袖时刻按实际默认速度 6.8 格/秒复查。
    const paths=Object.entries(sides).map(([key,vector])=>({key,vector,speed:2.5}));
    if(dense&&t===.445)for(const [key,vector] of Object.entries(sides))paths.push({key,vector,speed:6.8});
    for(const direction of [-1,1])paths.push({key:direction<0?'l':'r',direction});
    for(const {key,vector,direction,speed} of paths){
      const fp=setup(id),q=fp.q,work=fp.work;
      fp.bob=0;fp.planted=true;work.record=farm.econ;work.turn=0;
      const at=work.t0+t*work.dur;now=at;T.bind(fp);
      assert(T.frame(now).mill);
      fp.keys.add(key);T.pause();
      const stop=fp.millRelease;
      assert(!fp.work&&stop?.pose&&stop.at===now);
      const pose=stop.pose;
      assert(Math.abs(V.COUNTRY3D.millTurn()-pose.spin/(2*Math.PI)%1)<1e-9);
      if(pose.grip===1)assert(stop.free-at>100&&stop.free-at<102);
      if(!parked.has(pose.spin))parked.set(pose.spin,machine(pose,false));
      const turn=parked.get(pose.spin);
      const label=[id,t,direction?'转身':'行走',key,speed||2.4].join('/');
      let last=0;
      for(const ms of direction?pivot:times){
        now=at+ms;
        const dt=(ms-last)/1000;last=ms;
        const x=q.u,y=q.v;
        if(direction){
          fp.keys.clear();
          fp.yaw=Math.PI+direction*2.4*Math.max(0,now-stop.free)/1000;
          report.pivot++;
        }else{
          if(dt&&now>=stop.free)T.step(vector[0]*speed*dt,vector[1]*speed*dt);
          if(Math.hypot(q.u-x,q.v-y)>.03*speed*dt)fp.bob+=9*dt;
          report.walk++;
        }
        const away=V.COUNTRY3D.millStep(q,fp.yaw,id);
        if(away>1e-5)assert(T.step(away,0),label+' 转身受阻 '+ms);
        fp.planted=!dt||Math.hypot(q.u-x,q.v-y)/dt<.113;
        if(ms>=280)fp.millRelease=null;
        const actor=T.frame(now);
        if(now<stop.free)assert(!Math.hypot(q.u-x,q.v-y)&&actor.mill,label+' 未松手便移动');
        if(ms>=280)assert(!actor.mill,label+' 松手未结束');
        drawAndCheck(actor,turn,label,ms);
        report.minX=Math.min(report.minX,q.u-site.u);
        if(direction)report.maxStep=Math.max(report.maxStep,q.u-site.u-country.millSeat);
        report.maxCorrection=Math.max(report.maxCorrection,Math.hypot(q.u-actor.frame.origin[0],q.v-actor.frame.origin[1]));
      }
    }
  }
  assert(report.minX>=2.145-1e-6&&report.maxStep>.8);
  assert.equal(stats.frames,report.walk+report.pivot);
  return report;
}
if(release){
  stats.cancel=releaseQA();
  stats.samples=stats.frames/stats.species;
  delete stats.extremaMs;delete stats.grips;delete stats.maxGrip;
}
else{
  assert.equal(stats.frames,ids.length*plans.length);
  assert(stats.grips>ids.length*8);
}
assert(stats.checks>stats.frames*100&&stats.tail>0);
console.log(JSON.stringify(stats,null,2));
assert.equal(stats.intersections,0,'旅人与磨坊三角面穿插，见上方首例');
