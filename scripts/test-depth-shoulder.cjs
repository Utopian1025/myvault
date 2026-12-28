// node --expose-gc scripts/test-depth-shoulder.cjs [全部层或以逗号分开的层 id] [--fixtures] [--shore] [--full] [--timing]
// 用实际岩层三角面反查镜头到主角之间是否越过一片岩壁。另查近门、主路转角、生态工位和站立点。
'use strict';
const assert=require('node:assert/strict');
const R=require('./inspect-traveler.cjs')(),{P,load}=R;
for(const name of ['fort_city','botany','depthEco','depthLand','depthRelief','depthLinks','depthAir',
  'depthUpland','depthBoughs','depthMap','depthCraft','depthCache','depthWind','depthMeadow','depthCanopy',
  'depthFen','depthGrotto','depthHearth','depthVortex','depthWildlife','depthWalk'])load(name);
const D=P.DEPTH_LAND,A=P.DEPTH_ART,C=P.DEPTH_CACHE,V=P.DEPTH_WALK,G=P.g3,K=D.K;
const f={q:{lv:0},last:2e4};
const vale=V.create({get:()=>f,settings:()=>({})});
const subset=(process.argv[2]||'all').split(','),full=process.argv.includes('--full');
const measure={rays:0,first:0,edges:0,doors:0,workers:0,corners:0,triangles:0,walls:0,close:0,collisions:0,cases:[]};
const {max,min,floor,cos,sin,hypot,PI}=Math;
// --fixtures 含各层岩、木工件；--shore 另把第五层菌裙与七层珠贝、凝露银须整套加入。
const shore=process.argv.includes('--shore');
function scan(m,fixtures=false,fringe){
  const p=m.p,list=new Map(),tile=3;
  let count=0;
  const key=(i,j)=>i*4096+j;
  for(let k=0;k<p.length;k+=9){
    const shell=fringe&&k>=fringe.from&&k<fringe.to;
    if(!shell&&m.m[k/3]%32!==G.MAT.rock&&(!fixtures||m.m[k/3]%32!==G.MAT.bark))continue;
    const x=p[k],y=p[k+1],z=p[k+2],a=p[k+3],b=p[k+4],c=p[k+5],d=p[k+6],e=p[k+7],g=p[k+8];
    if(!shell&&max(z,c,g)-min(z,c,g)<(fixtures?.274:1.284))continue;
    const xs=floor(min(x,a,d)/tile),xe=floor(max(x,a,d)/tile),ys=floor(min(y,b,e)/tile),ye=floor(max(y,b,e)/tile);
    for(let i=xs;i<=xe;i++)for(let j=ys;j<=ye;j++){
      const id=key(i,j);let group=list.get(id);if(!group)list.set(id,group=[]);
      group.push(k);
    }
    count++;
  }
  measure.triangles+=count;
  return (eye,body)=>{
    const dx=body[0]-eye[0],dy=body[1]-eye[1],dz=body[2]-eye[2];
    const xs=floor(min(eye[0],body[0])/tile),xe=floor(max(eye[0],body[0])/tile);
    const ys=floor(min(eye[1],body[1])/tile),ye=floor(max(eye[1],body[1])/tile);
    let hit=null;
    for(let i=xs;i<=xe;i++)for(let j=ys;j<=ye;j++){
      const entries=list.get(key(i,j));if(!entries)continue;
      for(const k of entries){
        const z=p[k+2];
        if(min(z,p[k+5],p[k+8])>max(eye[2],body[2])||max(z,p[k+5],p[k+8])<min(eye[2],body[2]))continue;
        const x=p[k],y=p[k+1],ax=p[k+3]-x,ay=p[k+4]-y,az=p[k+5]-z;
        const bx=p[k+6]-x,by=p[k+7]-y,bz=p[k+8]-z;
        const hx=dy*bz-dz*by,hy=dz*bx-dx*bz,hz=dx*by-dy*bx;
        const den=ax*hx+ay*hy+az*hz;
        if(Math.abs(den)<1e-6)continue;
        const ux=eye[0]-x,uy=eye[1]-y,uz=eye[2]-z;
        const s=(ux*hx+uy*hy+uz*hz)/den;
        if(s<0||s>1)continue;
        const rx=uy*az-uz*ay,ry=uz*ax-ux*az,rz=ux*ay-uy*ax;
        const t=(rx*dx+ry*dy+rz*dz)/den;
        if(t<0||s+t>1)continue;
        const d=(bx*rx+by*ry+bz*rz)/den;
        if(d>0&&d<1&&(!hit||hit.d>d))hit={d,face:k/9};
      }
    }
    return hit;
  };
}
function spot(L,u,v){
  const z=V.base(L,u,v);
  return z!=null&&!V.hits(L,u,v,z)?{u,v,z}:null;
}
function inspect(L,ray,q,mode){
  const when=measure.rays;
  Object.assign(f.q,q);f.depth={index:L.index};
  const head=[q.u,q.v,q.z+5.604],focus=[q.u,q.v,q.z+5.604*.814];
  const first=vale.camera(head,.149,-.165,0,0,1.247);
  assert(first.third===0&&first.eye===head&&first.pitch===-.165&&first.yaw===.149);
  const n=full?36:14;

  for(let j=0;j<n;j++){
    f.yaw=2*PI*j/n;f.last+=21;
    for(const pitch of (full?[-.91,-.511,-.237,.21,.441]:[-.61,-.261,.18])){
      const cam=vale.camera(head,f.yaw,pitch,7.4,0,1.247);
      measure.rays++;assert(cam.eye.every(Number.isFinite));assert.equal(cam.yaw,f.yaw);
      if(cam.third===0){measure.first++;continue;}
      const [x,y,z]=cam.eye;
      if(cam.third<2)measure.close++;
      if(V.hits(L,x,y,z-.267,.561,.182))measure.collisions++;
      const face=ray(cam.eye,focus);
      if(face){
        measure.walls++;
        if(measure.cases.length<(process.argv.includes('--fixtures')?256:14))measure.cases.push({id:L.id,q,mode,j,pitch,eye:cam.eye,face,edge:L.edge(x,y)});
      }
    }
  }
  assert(measure.rays>when);measure[mode]++;
}
const checks=[],timing=process.argv.includes('--timing');
const elapsed={withWall:[],withoutWall:[],bytes:0,max:0},refs=[];
function measureLayer(L){
  const r=L.wallRibs;
  assert(r?.points.length>0&&r.refs.length>0&&r.offsets.length>0);
  const size=r.points.byteLength+r.refs.byteLength+r.offsets.byteLength+(r.caps.byteLength??r.caps.length*8)+(r.crowns?.byteLength??(r.crowns?.length||0)*8)+(r.plants?r.plants.offsets.byteLength+r.plants.refs.byteLength:0);
  elapsed.bytes+=size;elapsed.max=Math.max(elapsed.max,size);
  assert(size<900000,'镜头附加索引过大 '+L.id+' '+size);
  const key=L.id,result={key,size,ribs:r.points.length/r.row,caps:r.caps.length/5,plantRefs:r.plants?.refs.length||0};
  checks.push(result);
  const points=L.pins.map(p=>spot(L,p.u-(p.kind==='work'?2.13:0),p.v)).filter(Boolean);
  function measure(key,w){
    L.wallRibs=w;
    const n=128;
    const base=performance.now();
    for(let j=0;j<n;j++){
      const q=points[j%points.length];
      Object.assign(f.q,q);f.depth={index:L.index};f.yaw=j*.042;f.last+=17;
      const frame=vale.camera([q.u,q.v,q.z+5.604],f.yaw,(j%5-3)*.21,7.4,0,1.247);
      assert(frame.third>=0&&frame.third<7.401);
    }
    const time=(performance.now()-base)/n;
    if(key)elapsed[key].push(time);
  }
  if(timing){
    measure(null,r);measure(null,null);
    for(let k=0;k<12;k++){
      if(k%2)measure('withWall',r);
      measure('withoutWall',null);
      if(!(k%2))measure('withWall',r);
    }
  }
  L.wallRibs=r;
  if(global.gc){
    for(const data of [r.points,r.caps,r.crowns,r.plants?.refs])if(data?.buffer)refs.push(new WeakRef(data.buffer));
  }
  vale.cache.dispose();
  assert(!vale.cache.cells.size&&!L.wallRibs&&D.level(L.id)===L,'退层后地形索引未释放 '+key);
}
function complete(){
  measure.layers=checks;measure.bytesPeak=elapsed.max;
  if(timing){
    const pct=(a,q)=>a.slice().sort((x,y)=>x-y)[Math.floor(q*a.length)];
    const withWall=pct(elapsed.withWall,.5),withoutWall=pct(elapsed.withoutWall,.5);
    measure.timing={withWall,withoutWall,diff:withWall-withoutWall,p95:pct(elapsed.withWall,.95),
      frames:128*elapsed.withWall.length*2,unit:'ms/frame'};
  }
  if(global.gc){
    global.gc();measure.released=refs.filter(w=>!w.deref()).length;
    assert.equal(measure.released,refs.length,'释放地形后仍有岩壁引用');
  }
  if(measure.walls||measure.collisions)console.error(JSON.stringify(measure));
  assert(measure.rays>0);assert.equal(measure.walls,0);assert.equal(measure.collisions,0);
  console.log(JSON.stringify(measure));
}
for(const i of D.order){
  const id=D.defs[i].id;
  if(subset[0]!=='all'&&!subset.includes(id))continue;
  const L=D.level(i),m=new G.Mesh();
  A.build(m,L);const walls=scan(m);
  const own=new G.Mesh();
  P['DEPTH_'+id.toUpperCase()]?.build(own,L);
  let fringe=null;
  if(shore&&(id==='grotto'||id==='vortex')){
    const data=L[id+'Data'].stats;
    const faces=id==='grotto'?data.galleries+data.reefs+data.imprints:data.mussels+data.ribbons+data.patina;
    assert(Number.isInteger(faces)&&faces>0&&own.p.length===data.total*9,'水边造物没有对齐最后一段网格');
    fringe={from:own.p.length-9*faces,to:own.p.length};
    (measure.fringe||={})[id]=faces;
  }
  P.DEPTH_CRAFT.build(own,L);P.DEPTH_AIR?.build(own,L);
  const extras=process.argv.includes('--fixtures')||fringe?scan(own,true,fringe):null;
  const ray=extras?(eye,body)=>{
    const hit=walls(eye,body);if(hit)return hit;
    const other=extras(eye,body);
    if(!other)return null;
    const p=other.face*9,kind=fringe&&p>=fringe.from&&p<fringe.to?'shore':'fixture';
    return {...other,kind,first:own.p.slice(p,p+3)};
  }:walls;
  vale.cache.cells.clear();vale.cache.cells.set(i,{L,gpu:{}});
  if(id==='grotto'){
    const q=spot(L,30.79580771903453,105.7113367346968);
    const eye=[37.18372579379813,106.2595270189912,-957.8088234699927];
    assert(q);
    const original=ray(eye,[q.u,q.v,q.z+4.5]);
    Object.assign(f.q,q);f.depth={index:i};f.yaw=-3.055985656898153;
    const current=vale.camera([q.u,q.v,q.z+5.37],f.yaw,-.3634439192590944,7.4,0,1.247);
    measure.regression={original,current,hit:ray(current.eye,[q.u,q.v,q.z+4.5])};
    assert(!measure.regression.hit&&current.third>2);
  }
  // 斜看空壳坡和透石廊，展厅实拍曾把镜头摆进钙塔中心。不要挪开原机位，
  // 同时从两侧环走到居民确实能落脚的各个位置，复查卷叶、结晶与头部之间的视线。
  if(fringe){
    measure.bays??=0;
    const pin=L.pins[6],s=L.seg.reduce((a,b)=>hypot(a.a[0]-pin.u,a.a[1]-pin.v)<hypot(b.a[0]-pin.u,b.a[1]-pin.v)?a:b);
    const yaw=Math.atan2(s.dy,s.dx)+PI*.527;
    const side=spot(L,pin.u-6.44*cos(yaw),pin.v-6.44*sin(yaw));
    assert(side,'第六处观景点失去侧方落脚空间 '+id);
    inspect(L,ray,side,'bays');
    const views=id==='grotto'?[6,8]:[6,8,9];
    for(const id of views){
      const q=L.pins[id];
      let count=0;
      for(let j=0;j<(full?16:8);j++){
        const t=j*PI/(full?8:4),r=[2.13,5.17,6.44][j%3];
        const a=spot(L,q.u+r*cos(t),q.v+r*sin(t));
        if(!a)continue;
        inspect(L,ray,a,'bays');
        count++;
      }
      assert(count>=(full?8:4),'观景点四周留白不足 '+[L.id,id,count]);
    }
  }
  for(const pin of L.pins){
    const q=spot(L,pin.u-(pin.kind==='work'?2.13:0),pin.v);
    if(q)inspect(L,ray,q,pin.kind==='work'?'workers':'corners');
  }
  for(const site of L.craftData?.sites||[]){
    const q=spot(L,site.x,site.y);
    assert(q,id+' 工位落脚点受阻');
    inspect(L,ray,q,'workers');
  }
  for(const b of L.doors){
    const q=spot(L,b.x+b.side*b.X*2.366,b.y+b.side*b.Y*2.366);
    if(q)inspect(L,ray,q,'doors');
  }
  const {rim}=L.raw;
  const picks=[];
  for(let j=1;j<rim.length;j++){
    if(rim[j]<.82||rim[j]>1.166)continue;
    const x=L.xmin+(j%L.nx)*L.step,y=L.ymin+floor(j/L.nx)*L.step;
    if(picks.some(b=>hypot(x-b.u,y-b.v)<(full?7.811:16.37)))continue;
    const q=spot(L,x,y);if(!q||L.water(x,y)!=null)continue;
    picks.push(q);inspect(L,ray,q,'edges');
  }
  measureLayer(L);
  console.log(id,picks.length,measure.rays,measure.walls);
}
setImmediate(complete);
