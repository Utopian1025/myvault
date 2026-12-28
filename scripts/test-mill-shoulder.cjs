// node scripts/test-mill-shoulder.cjs [输出目录] [all|cat,chick,…] [winter]
// 只读当前人物、风磨和岛屿相机。所有角度均由正式 fpCam 求得，测试仅投影和计量。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const F=require('./inspect-traveler.cjs')(),castle=require('./isolated-castle.cjs')();
const {P,pet}=F;P.FORT=castle.P.FORT;
// 测试沙箱不写入玩家档案。
P.save={soon(){}};

const [out='',names='all',mode='all']=process.argv.slice(2),species=names==='all'?Object.keys(P.SPECIES):names.split(',');
if(names==='all')assert.equal(species.length,45);
const K=2.83/1.155,rad=Math.PI/180;
require('./load-landscapes.cjs')(castle.context);
const {DEST,COUNTRY3D:C}=castle.P;
Object.assign(P,{DEST,COUNTRY3D:C});
const winter=mode==='winter';
const model=DEST.build('farm',{season:winter?'winter':'summer',snow:winter,furn:[],finishes:{},deco:[]});
const site=C.sites('farm').find(s=>s.pk===7103),floor=DEST.surfZ('farm',site.u,site.v);
const seat={u:site.u+C.millSeat,v:site.v,z:DEST.surfZ('farm',site.u+C.millSeat,site.v),lv:1};
function initial(p,opt={}){
 const q={...seat,u:seat.u+(opt.dx||0),v:seat.v+(opt.dy||0)};
 p.action='fp';
 const view=QA.face({p,q},site),yaw=opt.yaw??view.yaw,pitch=opt.pitch??view.pitch;
 const fp={p,q,yaw,pitch,bob:0,keys:new Set(),_actorProbe:true};
 // 默认走实际自动对准和开工入口。指定瞄准角时，模拟手动走近磨盘后的按键。
 now=1000;
 const auto=opt.pitch==null&&opt.yaw==null;
 QA.enter(fp,site,auto);
 assert(fp.work?.verb==='grind'&&fp.work.dur===2360&&!!fp.bankAim?.mill===auto);
 fp.work.turn=opt.turn??0;
 return fp;
}
let now=0;
castle.context.performance={now:()=>now};
castle.P.ui={toast(){}};
Object.assign(castle.P.econ,{ITEMS:{},has:key=>key==='wheat'});
castle.load('js/country');
castle.P.EQUIPMENT=P.EQUIPMENT;castle.P.PROTAGONIST=P.PROTAGONIST;castle.P.SPECIES=P.SPECIES;castle.P.HOME_PETS=P.HOME_PETS;
castle.load('js/island',s=>s.replace('  function voxels() {','  function voxels() {if(vox)return vox;')
 .replace('  PP.isle = {',`  PP.qaCam={
 ready(m){S().dest='farm';const g=voxStart(m,'farm');fillVox(g,null);routeVox=vox=g.V;},
 run(input,dist,w=686,h=687,high=false,reduce=false){
   fp=input;
   Object.assign(S(),{fpDist:dist,worldHigh:high,reduceMotion:reduce});
   fp.camD=dist;L={vw:w,vh:h};
   const a=actInScene(fp.last,false);if(!a)throw new Error(fp._herr);
   const cam=fpCam();
   return {a:fp._hero,fp,f:fp._hero.frame,cam};
 },
 step:countryStep,surf,face(input,site){fp=input;return countryView(site);},
 enter(input,site,auto){fp=input;if(auto)countryFace(site);countryUse({k:'country',id:'farm',site,pk:site.pk});},
 solid(e){return bodyHits(e[0],e[1],e[2]-.113,.236)||wallAt(...e)||surfTop(...e)+.75>e[2];}
}; PP.isle = {`));
const QA=castle.P.qaCam;QA.ready(model);
// 磨台落在地形标高，玩家站在实物铺板上。不能把脚底塞进地板。
const step=QA.surf(seat.u,seat.v,floor+1.07);
seat.z=step.z;seat.lv=step.lv;
assert(Math.abs(seat.z-1)<1e-7&&Math.abs(floor-.6)<1e-7);
console.log('seat',seat,'stoneZ',floor);
function scene(fp,t,d=5.4,...opts){
 fp.last=now=1000+t*2360;
 return QA.run(fp,d,...opts);
}
function hit(m,eye,point){
 const p=m.p,dx=point[0]-eye[0],dy=point[1]-eye[1],dz=point[2]-eye[2];
 let floor=1;
 for(let i=0;i<p.length;i+=9){
  const a=p[i],b=p[i+1],c=p[i+2];
  const ux=p[i+3]-a,uy=p[i+4]-b,uz=p[i+5]-c;
  const vx=p[i+6]-a,vy=p[i+7]-b,vz=p[i+8]-c;
  const px=dy*vz-dz*vy,py=dz*vx-dx*vz,pz=dx*vy-dy*vx;
  const det=px*ux+py*uy+pz*uz;
  if(Math.abs(det)<1e-8)continue;
  const x=eye[0]-a,y=eye[1]-b,z=eye[2]-c;
  const u=(px*x+py*y+pz*z)/det;
  if(u<0||u>1)continue;
  const qx=y*uz-z*uy,qy=z*ux-x*uz,qz=x*uy-y*ux;
  const v=(qx*dx+qy*dy+qz*dz)/det;
  if(v<0||u+v>1)continue;
  const depth=(vx*qx+vy*qy+vz*qz)/det;
  if(depth>.001&&depth<floor)floor=depth;
 }
 return floor;
}
function localToWorld(f,point){
 const c=Math.cos(f.yaw)/K,s=Math.sin(f.yaw)/K,[x,y,z]=point;
 return [f.origin[0]+c*x-s*y,f.origin[1]+s*x+c*y,f.origin[2]+z];
}
function solid(shot){
 const m=new P.g3.Mesh();
 assert(P.PROTAGONIST.draw(m,shot.fp.p,shot.a,false)&&m.p.length>6000);
 return m;
}

// 仅保留磨坊内可遮住磨眼、双柄和吊灯的三角形。用实际几何检查穿越，补上细杆与灯罩。
function near(m,min,max){
 const a=m.p,q=[];
 faces:for(let i=0;i<a.length;i+=9){
   for(let k=0;k<3;k++)if(Math.min(a[i+k],a[i+k+3],a[i+k+6])>max[k]||Math.max(a[i+k],a[i+k+3],a[i+k+6])<min[k])continue faces;
   for(let j=0;j<9;j++)q.push(a[i+j]);
 }
 return {p:Float32Array.from(q)};
}
const room=near(model,[26.8,24.9,2.86],[33.91,29.8,14]);
const Zdist=(a,b)=>Math.hypot((a[0]-b[0])*K,(a[1]-b[1])*K,a[2]-b[2]);
const round=n=>+n.toFixed(4),snap=q=>q.map(round);
function mark(a){
 const [L,R]=a.mill.points;
 const lift=(p,d)=>[p[0],p[1],p[2]+d];
 const stone=[site.u,site.v,floor+3.82];
 return [lift(R,.414),lift(L,.414),stone,[site.u+.487,site.v-.405,floor+2.83],[site.u+.619,site.v+.171,floor+2.83]];
}

// 风车、传动轮、连杆和筛架在另一批动态网格里，不能只用静态墙体测试。
const moving=new Map(),bench=DEST.landmark('farm');
function gears(t){
 if(!moving.has(t)){
  const m=new castle.P.g3.Mesh();
  castle.P.COTTAGES.motion(m,'farm',1+2.36*t,{...bench,z:DEST.surfZ('farm',bench.u,bench.v)},{player:seat},DEST.PK.lmk);
  const g=near(m,[26.8,24.9,2.86],[33.91,29.8,14]);
  assert(g.p.length>900,'没有动态机械');
  moving.set(t,g);
 }
 return moving.get(t);
}

const counts={frames:0,drop:0,solid:0,segment:0,turn:0,speed:0,shake:0},worst={},errors=[];
const azimuth=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));

function measure(key,d,sp,data){
 if(d>counts[key]){counts[key]=round(d);worst[key]=[sp,...data]}
}
// 正常桌面距离、最远档、走近自动瞄准，以及可起手的偏角和站位边界。
const routes=sp=>[
 ...[4,5.4,7,10,14].map(d=>({d})),
 {d:5.4,pitch:-.5893116882},
 ...(sp==='cat'?[...[-.046,-.023,0,.023,.046].flatMap(yaw=>[-.375,-.417,-.542,-.685,-.741,-.819].map(pitch=>({d:5.4,pitch,yaw:Math.PI+yaw}))),
 {d:5.4,dx:.0018,dy:.0005},{d:5.4,dx:-.0019,dy:-.0003}]:[])
];
for(const sp of species){
 const p=pet(sp);
 for(const opt of routes(sp)){
  const st=initial(p,opt),n=sp==='cat'||opt.d===5.4&&opt.pitch==null?71:12,dt=2.36/n;
  st._actorProbe=false;
  const goal=[st.q.u,st.q.v,st.q.z,st.yaw,st.pitch];
  let last=null,prev=null;
  for(let k=0;k<=n;k++){
   const t=k/n;
   if(k===n)st.work=null;
   const {cam,f}=scene(st,t,opt.d);
   if(Math.hypot(f.origin[0]-st.q.u,f.origin[1]-st.q.v)>.001)errors.push(['pose',sp,k,opt,snap(f.origin)]);
   counts.frames++;
   assert.deepEqual([st.q.u,st.q.v,st.q.z,st.yaw,st.pitch],goal);
   if(cam.third&&QA.solid(cam.eye)){counts.solid++;errors.push(['solid',sp,k,opt,snap(cam.eye)])}
   if(!k||k===n){if(cam.mill||st._millView)errors.push(['leak',sp,k,opt,snap(cam.eye)]);}
   else if(!cam.mill){
     counts.drop++;errors.push(['drop',sp,k,opt,snap(cam.eye),cam.third,st.pitch]);
   }
   if(last&&last.third&&cam.third){
     const d=Zdist(last.eye,cam.eye)/K/dt,turn=Math.hypot(azimuth(cam.yaw,last.yaw),cam.pitch-last.pitch)/rad/dt;
     const brief=[k,opt,snap(last.eye),snap(cam.eye),st._millView?.arc];
     if(d>0&&(hit(room,last.eye,cam.eye)<1||hit(gears(t),last.eye,cam.eye)<1)){counts.segment++;errors.push(['hit',sp,...brief]);}
     measure('speed',d,sp,brief);measure('turn',turn,sp,brief);
     if(n>30&&prev!=null)measure('shake',Math.abs(d-prev),sp,brief);
     prev=d;
   }
   last=cam;
  }
 }
}
console.log(counts,JSON.stringify(worst),JSON.stringify(errors.slice(0,5)));


// 射向两只铜钮的顶部、磨眼、近侧石面及远侧石面。
// 远手的固定柄可能被头和袖子自然挡住，单列。转动手柄与磨眼必须清晰。
function probe(cam,aspect=1){
 const t=Math.tan(cam.fov*.5),a=Math.cos(cam.yaw),b=Math.sin(cam.yaw),c=Math.cos(cam.pitch),d=Math.sin(cam.pitch);
 return (u,v,h)=>{
  const x=(u-cam.eye[0])*K,y=(v-cam.eye[1])*K,z=h-cam.eye[2],w=a*x+b*y;
  const depth=(w*c+d*z)*t;
  return [(a*y-b*x)/depth/aspect,(z*c-w*d)/depth];
 };
}

const framing={poses:0,rays:0,body:[0,0,0,0,0],room:[0,0,0,0,0],gears:[0,0,0,0,0],foreCore:0,deepCore:0,gripDepth:0,
               fields:0,head:0,hand:0,marks:0,upper:0,ear:0,upperCuts:0,bounds:{}};
const angles=[[.163,0],[.165,0],[.165,.2],[.181,.375],[.296,0],[.405,.78],[.5,0],[.642,0],
              [.714,.233],[.818,0],[.835,.5],[.837,0],[.837,.75]];
for(const sp of species){
 const p=pet(sp);
 for(const [t,turn] of angles){
  const fp=initial(p,{turn});
  const shot=scene(fp,t),{a,f,cam}=shot;
  assert(cam.mill&&cam.third&&!QA.solid(cam.eye),'推磨镜位被占用 '+sp);
  assert(a.mill.grip>.99&&cam.eye[0]>fp.q.u&&cam.eye[1]<fp.q.v-1.43,'不是操作中的右肩镜位');
  const marks=mark(a),body=solid(shot);
  marks.forEach((p,i)=>{
    if(hit(gears(t),cam.eye,p)<.994)framing.gears[i]++;
    if(hit(room,cam.eye,p)<.994)framing.room[i]++;
    if(hit(body,cam.eye,p)<.994){framing.body[i]++;if(i!==1)console.log('obstruction',sp,t,turn,i,hit(body,cam.eye,p));}
    framing.rays+=3;
  });
  framing.poses++;
  // 掌心位于实体内部。记录整个掌心前方的深度，另对真正的握点单独检查。
  const point=f.fore.map(q=>localToWorld(f,q));
  const depth=hit(body,cam.eye,point[1]);
  const reach=(1-depth)*Zdist(cam.eye,point[1]);
  if(reach>.48)framing.deepCore++;
  if(reach>framing.foreCore){
    framing.bounds.foreCore=[sp,t,turn,round(reach)];
    framing.foreCore=round(reach);
  }
  const hub=a.mill.points[1],cut=(1-hit(body,cam.eye,hub))*Zdist(cam.eye,hub);
  if(cut>framing.gripDepth){framing.bounds.gripDepth=[sp,t,turn,round(cut)];framing.gripDepth=round(cut);}
  for(const [width,height] of [[1152,704],[686,687],[600,800],[450,800]]){
    const s=scene(fp,t,5.4,width,height),c=s.cam;
    assert(c.mill&&Zdist(c.eye,cam.eye)<1e-6,'改变画幅后移动了眼点');
    framing.fields++;
    const project=probe(c,width/height),b=body.p;
    const extent=p=>Math.max(...project(...p).map(Math.abs));
    const note=(key,d)=>{
      if(d>framing[key]){
        framing[key]=round(d);
        framing.bounds[key]=[sp,t,turn,width,height,round(d)];
      }
    };
    for(const m of marks)note('marks',extent(m));
    for(const hand of point)note('hand',extent(hand));
    let edge=0,top=0,head=0;
    for(let j=0;j<b.length;j+=3){
      if(b[j+2]<seat.z+3.48)continue;
      const [x,y]=project(b[j],b[j+1],b[j+2]);
      const side=Math.abs(x);
      if(side>edge)edge=side;
      if(side>head&&b[j+2]>seat.z+4.75)head=side;
      if(y>top)top=y;
    }
    note('upper',edge);note('head',head);note('ear',top);
    if(edge>1)framing.upperCuts++;
  }
 }
}
console.log(JSON.stringify(framing));


// Esc 走菜单所用的 dismissRoamPanel。比较撤销瞬间、放指和普通镜位归还后的三段。
const interrupts={maxSlip:0,cancel:0,release:0,eyes:0,manual:0,move:0,orbit:0,short:0,maxStep:0,maxTwist:0};
function setup(p,t=.5,extra={}){
 const fp=initial(p,extra);
 fp._actorProbe=!!extra.snap;
 const q=scene(fp,t);
 assert(q.cam.third&&q.cam.mill&&fp._millView,'没有进入肩侧');
 return q;
}
for(const sp of species){
 const p=pet(sp);
 for(const t of [.061,.116,.234,.432,.712,.879,.938]){
   const {cam,fp,a}=setup(p,t,{turn:.372});
   assert(castle.P.isle.dismissRoamPanel(),'Esc 没有释放磨柄');
   assert(!fp.work&&fp.millRelease?.site===site&&fp.millRelease.at===now);
   interrupts.cancel++;
   let prev=cam;
   for(let j=0;j<=19;j++){
    const dt=j/30;
    const cur=scene(fp,t+dt/2.36),c=cur.cam;
    assert(c.third&&!QA.solid(c.eye),'松开时镜位越界');
    if(dt<.28&&fp.millRelease.end+.163*dt/.28<1){
      assert(cur.a.mill&&cur.a.mill.load<=a.mill.load+1e-8);
      assert(Zdist(cur.a.mill.points[1],a.mill.points[1])<1e-6,'放开时摇柄继续旋转');
    }else assert(!cur.a.mill);
    interrupts.maxSlip=Math.max(interrupts.maxSlip,Math.hypot(cur.f.origin[0]-fp.q.u,cur.f.origin[1]-fp.q.v));
    const dist=Zdist(c.eye,prev.eye)/K,turn=Math.hypot(c.yaw-prev.yaw,c.pitch-prev.pitch)/rad;
    if(dist>interrupts.maxStep)interrupts.worst=[sp,t,j,snap(prev.eye),snap(c.eye),snap(cur.f.origin),fp.pitch];
    if(!j)assert(dist<1e-6&&turn<1e-6,'按下 Esc 时突跳');
    if(dist>1e-8)assert.equal(hit(room,prev.eye,c.eye),1,'松手穿过屋内实物');
    interrupts.maxStep=Math.max(interrupts.maxStep,dist);
    interrupts.maxTwist=Math.max(interrupts.maxTwist,turn);
    if(dt>.52)assert(!c.mill&&!fp._millView,'松手后仍有取景缓存');
    prev=c;interrupts.release++;
   }
 }
 for(const key of ['f','b','l','r']){
   const {fp}=setup(p);
   fp.keys.add(key);
   QA.step();
   assert(!fp.work&&fp.millRelease);
   const q=scene(fp,.501);
   assert(!q.cam.mill&&!fp._millView,'移动未立即交回控制');
   fp.keys.clear();const free=scene(fp,.516);
   assert(!free.cam.mill&&!fp._millView,'松开移动键后重新进入肩镜');
   interrupts.move++;
 }
 for(const kind of ['orbit','high','eye','step','look','walk','still']){
   const {fp,a}=setup(p,.5,{snap:true}),grips=a.actualGrips.map(g=>g.slice());
   if(kind==='orbit')fp.orbit={yaw:2.255,pitch:-.453};
   if(kind==='step')fp.keys.add('b');
   if(kind==='look'||kind==='walk'){
     assert(castle.P.isle.dismissRoamPanel());
     if(kind==='look')fp.yaw+=.071;else fp.q.u+=.06;
   }
   const {cam:c,a:after}=scene(fp,.5,kind==='eye'?0:5.4,687,687,kind==='high',kind==='still');
   if(kind==='still'){
     assert(c.third&&c.mill);
     assert(castle.P.isle.dismissRoamPanel());
     assert(!scene(fp,.508,5.4,687,687,false,true).cam.mill);
     interrupts.short++;continue;
   }
   assert(!c.mill&&!fp._millView,'视角切换仍有缓存 '+kind);
   if(kind==='orbit'){
    assert(Math.abs(c.yaw-fp.orbit.yaw)<.0001);
    interrupts.orbit++;
   }
   if(kind==='eye'){
    assert(!c.third&&Zdist(c.eye,after.eyeWorld)<1e-5);
    for(const i of [0,1])assert(Zdist(after.actualGrips[i],grips[i])<1e-6,'切换改变持柄动作');
    interrupts.eyes++;
   }
   interrupts.manual++;
 }
}
console.log('release',interrupts);


const report={season:winter?'winter':'summer',seat,stoneZ:floor,species:species.length,counts,worst,framing,interrupts,errors};
if(out){
 fs.mkdirSync(out,{recursive:true});
 fs.writeFileSync(path.join(out,'shoulder.json'),JSON.stringify(report,null,2)+'\n');
}
assert.deepEqual(errors,[],'操作镜头丢失、占用实物、跨过实物或提前遗留状态');
assert(counts.frames&&counts.speed<18&&counts.turn<205,'移镜过急');
assert(interrupts.maxSlip<.001&&interrupts.maxStep<.55&&interrupts.maxTwist<7);
assert.equal(framing.poses,species.length*angles.length);
assert(framing.gripDepth<.48,'右爪之外的身体挡住转动握点');
assert.equal(framing.fields,framing.poses*4);
assert(!framing.room.some(Boolean)&&!framing.gears.some(Boolean),'磨坊或传动遮挡');
assert(!framing.body.some((n,i)=>i!==1&&n),'转动铜柄或磨眼被挡住');
assert(Math.max(framing.head,framing.ear,framing.marks,framing.hand,framing.upper)<1,'磨眼、手、耳角或背部出框');
console.log('风磨跟随通过');
