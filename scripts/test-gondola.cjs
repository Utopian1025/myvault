// node scripts/test-gondola.cjs [winter,summer]
// 仅从入口摆位与推进物理时间，其余直接走真实碰撞、轿厢、门扇和存档逻辑。
'use strict';
const assert=require('node:assert/strict');
const {P,econ,context,load}=require('./isolated-castle.cjs')(),F=P.FORT,L=F.LIFT;
require('./load-landscapes.cjs')(context);
for(const n of ['coffee3d','fishdex','aqua3d','angling','actorEquipment','folkFaces','folkRig','protagonist'])load('js/'+n);
P.save={soon(){}};
load('art/walkableRooms');load('js/homeGrid');
load('js/fort',src=>src.replace('  PP.FORT = {','  PP.rideMesh={liftBody,liftMotion,liftStation}; PP.FORT = {'));
load('js/island',src=>src.replace('  function voxels() {','  function voxels() { if(vox)return vox;').replace('  PP.isle = {',`
  PP.rideQA={
    mount(m){
      const b=voxStart(m,null);fillVox(b,null);vox=b.V;navC=navB=null;
    },
    reset(q,lv){
      liftFloor=lv;
      const p={action:'fp',d:{id:1,species:'cat',coat:'tabby'}};
      G.pets=[p];fp={q,p,keys:new Set(),yaw:1.39,pitch:-.41,camD:0,bob:0,t0:0,last:0};
      return fp;
    },
    surf,blocked,go:liftGo,release:liftRelease,step:liftStep,record:fpRemember,
    state:liftImage,ready:liftApproach,cam:fpCam1,face:liftFace,
    get save(){return S().fpLast;}
  };PP.isle = {`));
const Q=P.rideQA,geom=P.rideMesh;
let tris=0,frames=0,tours=0,escape=0,solid=0;
const orders=new Set();
const eps=1e-5;
function mesh(m,label,cap=1e3){
  const {p,n,m:mt,c,w}=m;
  assert(p.length===n.length&&p.length===mt.length*3&&p.length===c.length&&mt.length===w.length,label+' 断裂');
  for(let i=0;i<p.length;i+=9){
    const a=p[i+3]-p[i],b=p[i+4]-p[i+1],c=p[i+5]-p[i+2],x=p[i+6]-p[i],y=p[i+7]-p[i+1],z=p[i+8]-p[i+2];
    assert(Math.hypot(b*z-c*y,c*x-a*z,a*y-b*x)>1e-9,label+' 退化面 '+i/9);
    for(let j=i;j<i+9;j+=3){
      assert(Math.abs(Math.hypot(n[j],n[j+1],n[j+2])-1)<eps,label+' 非单位法线 '+j/3);
      assert(p[j+2]<=cap+eps,label+' 超出剖面 '+p[j+2]);
    }
    tris++;
  }
}
function verifyMesh(){
  for(let lv=0;lv<4;lv++){
    const cut=lv?{lv}:null,cap=lv?F.Z[lv]+4.364:44,m=new P.g3.Mesh();
    geom.liftStation(m,cut,true);
    mesh(m,'站台 '+lv,cap);
    for(const door of L.stops)for(const open of [0,.5,1]){
      const o=new P.g3.Mesh();
      geom.liftMotion(o,cut,{z:L.z[door],door,open});
      mesh(o,'门扇 '+door+'/'+open,cap);
    }
  }
  for(let i=0;i<=16;i++){
    const m=new P.g3.Mesh(),z=L.z[1]+i/16*(L.z[3]-L.z[1]);
    geom.liftMotion(m,null,{z,door:0,open:0});mesh(m,'吊篮 '+i);
    const min=Math.min(...m.p.filter((_,i)=>i%3===2));assert(min<=z+.01);
  }
}
function position(lv,r=L.r,w=0){
  const [u,v]=L.at(r,w),g=Q.surf(u,v,F.Z[lv]+.83);
  return {u,v,z:g.z,lv};
}
function stable(q){
  assert(Number.isFinite(q.z)&&Math.abs(F.Z[q.lv]-q.z)<.76&&!Q.blocked(q.u,q.v,q.z),JSON.stringify(q));
  assert.strictEqual(Q.surf(q.u,q.v,q.z+.11).z,q.z);
}
function ride(lv,to,park,hz,abort=0){
  const f=Q.reset(position(lv),park),q=f.q;
  stable(q);Q.face();assert(Q.ready(lv));assert(!Q.go(lv));assert(!Q.go(0));
  assert(Q.go(to));assert(!Q.go(lv));
  let old={...q},dir=Math.sign(to-lv),prev=Q.state().z,mid=0,look=null;
  for(let j=0;f.lift&&j<hz*15;j++){
    if(j===4){f.lift.free=true;look=f.yaw+=.51;}
    if(j===5)f.keys.add('tr');
    if(j===6){f.keys.clear();assert(f.yaw>look);look=f.yaw;}
    const dt=1/hz;
    Q.step(dt);frames++;
    const r=Q.state(),z=r.z;
    assert(!f.fade&&!f.air&&!f.swim&&!f.glide);
    if(f.lift)orders.add(r.phase);
    assert(!Q.blocked(q.u,q.v,q.z),JSON.stringify({lv,to,j,r,q}));
    assert(Math.abs(q.z-old.z)<16*dt+.02&&Math.hypot(q.u-old.u,q.v-old.v)<5*dt+.01,'乘客瞬移');
    assert(Math.abs(z-prev)<22*dt+.02,'篮子瞬移');
    if(j>=6)assert.equal(f.yaw,look);
    if(f.lift?.phase==='carry'){
      assert.equal(r.open,0);assert.equal(z,q.z);assert.equal(q.u,L.cu);assert.equal(q.v,L.cv);
      assert((q.z-old.z)*dir>=-eps);mid++;
    }
    const d=(q.u-L.u)*L.dx+(q.v-L.v)*L.dy;
    if(Math.abs(L.r+d-L.gate)<.335)assert(r.open>.999,'穿过尚未打开的门');
    Q.record();stable(Q.save);
    if(abort&&r.elapsed>=r.total*abort){
      Q.release();stable(q);stable(Q.save);assert(!f.lift);escape++;return;
    }
    prev=z;old={...q};
  }
  assert(!f.lift&&mid>0&&q.lv===to&&Math.abs(Q.state().z-L.z[to])<eps);
  stable(q);stable(Q.save);assert(Q.ready(to));assert.equal(f.safe.lv,to);
  tours++;
}
verifyMesh();
for(const season of (process.argv[2]||'winter,summer').split(',')){
  const m=F.build({season,snow:season==='winter',furn:econ.layout,finishes:{},deco:[]});Q.mount(m);
  for(const lv of L.stops){
    const f=Q.reset(position(lv),lv);
    for(const d of [-.49,0,.49])for(let r=9.64;r<11.24;r+=.12){
      const q=position(lv,r,d);
      stable(q);solid++;
    }
    for(let i=-6;i<=6;i++){
      const q=position(lv,L.gate,i*.13);
      assert(Q.blocked(q.u,q.v,F.Z[lv]+.5),'关门时进入井道');
    }
    for(const k of ['air','swim','glide','wood','fish']){
      f[k]=true;assert(!Q.ready(lv));f[k]=false;
    }
    assert(!Q.ready(lv%3+1));
    for(const to of L.stops)if(to!==lv){
      for(const hz of [10,30,60,144])for(const parked of L.stops)ride(lv,to,parked,hz);
      for(const at of [.01,.2,.38,.49,.58,.72,.82,.96])ride(lv,to,to,24,at);
    }
  }
  console.log(JSON.stringify({season,tours,escape,solid,tris,frames,phases:[...orders]}));
}
assert.equal(orders.size,8);
