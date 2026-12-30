// node scripts/test-depth-orbit.cjs OUT [--trace=Slive/timeline.json] [--audit]
// 鸣风峡横跑过树，逐帧对照真实岩面和树干。只使用测试角色，不接入存档。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
require('node:os').setPriority(10);
const out=process.argv[2],trace=process.argv.find(x=>x.startsWith('--trace='))?.slice(8);
fs.mkdirSync(out,{recursive:true});
const {P,load}=require('./inspect-traveler.cjs')();
for(const key of ['fort_city','botany','depthEco','depthLand','depthRelief','depthLinks','depthAir',
  'depthUpland','depthBoughs','depthMap','depthCraft','depthCache','depthWind','depthWildlife','depthWalk'])load(key);
const D=P.DEPTH_LAND,G=P.g3,V=P.DEPTH_WALK,L=D.level('wind'),K=D.K;
const {min,max,hypot,sin,cos,atan2,PI,abs}=Math;
const m=new G.Mesh();
P.DEPTH_ART.build(m,L);P.DEPTH_WIND.build(m,L);P.DEPTH_CRAFT.build(m,L);P.DEPTH_AIR.build(m,L);
const f={q:{u:67.27,v:91,z:-488.55,lv:0},last:21000,yaw:-6.2191,pitch:.0152,depth:{index:L.index}};
const H=V.create({get:()=>f,settings:()=>({})}),eyes=V.create({get:()=>f,settings:()=>({})});
H.cache.cells.set(L.index,{L,gpu:{}});
const mark=(x,y)=>hypot(x-67.27,y-91),caps=[];
const b=L.wallRibs;
for(let i=0;i<b.caps.length;i+=5)if(mark(b.caps[i],b.caps[i+1])-b.caps[i+4]<4.05)caps.push([i,...b.caps.slice(i,i+5)]);
const solids=L.solids.filter(a=>mark(a.u,a.v)-a.r<4.05);
const report={caps,solids,cases:[]};
// 针对当前树位筛出同一高度、实际穿过跟随臂范围的硬质面。不依赖玩法里的圆柱和岩壁索引。
const faces=[],packed=m.p;
for(let k=0;k<packed.length;k+=9){
  const mat=m.m[k/3]%32;
  if(mat!==G.MAT.bark&&mat!==G.MAT.rock)continue;
  const a=packed[k],b=packed[k+1],c=packed[k+2],d=packed[k+3],e=packed[k+4],g=packed[k+5];
  const h=packed[k+6],i=packed[k+7],j=packed[k+8];
  if(min(a,d,h)>70||max(a,d,h)<56||min(b,e,i)>96||max(b,e,i)<78||min(c,g,j)>-462||max(c,g,j)<-497)continue;
  faces.push(k);
}
assert(faces.length);
report.mesh=faces.length;
function testLine(p,q){
  const x=q[0]-p[0],y=q[1]-p[1],z=q[2]-p[2],v=packed;
  for(const k of faces){
    const u=p[0]-v[k],w=p[1]-v[k+1],t=p[2]-v[k+2];
    const a=v[k+3]-v[k],b=v[k+4]-v[k+1],c=v[k+5]-v[k+2];
    const d=v[k+6]-v[k],e=v[k+7]-v[k+1],g=v[k+8]-v[k+2];
    const h=y*g-z*e,i=z*d-x*g,j=x*e-y*d,det=a*h+b*i+c*j;
    if(abs(det)<1e-8)continue;
    const first=(u*h+w*i+t*j)/det;
    if(first<0||first>1)continue;
    const r=w*c-t*b,s=t*a-u*c,l=u*b-w*a;
    const second=(r*x+s*y+l*z)/det;
    if(second<0||second+first>1)continue;
    const distance=(d*r+e*s+g*l)/det;
    if(distance>0&&distance<1)return {face:k/9,distance,material:m.m[k/3]%32};
  }
}
const rad=180/PI,dist=(a,b)=>hypot(a[0]-b[0],a[1]-b[1],(a[2]-b[2])/K);
function line(name,list,standing=false){
  H.camera(list[0].eye,list[0].yaw,f.pitch,0,0,110/rad);
  const proof={name,rows:[],maxPitch:0,jump:0,first:0,hit:0,blocked:0,swept:0};
  let last;
  for(const [j,r] of list.entries()){
    const {q:[u,v,z],eye,yaw,at}=r;
    Object.assign(f.q,{u,v,z});f.last=at;f.yaw=yaw;f._hero={eyeWorld:eye};
    const a=H.camera(eye,yaw,f.pitch,8,0,110/rad),step={j,u,v,z,...a,head:eye};
    const first=eyes.camera(eye,yaw,f.pitch,0,0,110/rad);
    assert.equal(first.eye,eye);assert.deepEqual({...first},{eye,yaw,pitch:f.pitch,fov:110/rad,third:0});
    if(!a.third)proof.first++;
    const focus=[u,v,z+min(5.513,max(2.533,(eye[2]-z)*.814))];
    step.block=testLine(a.eye,focus);
    if(step.block)proof.blocked++;
    assert.equal(a.yaw,yaw);assert.equal(a.fov,110/rad);
    if(V.hits(L,a.eye[0],a.eye[1],a.eye[2]-.267,.561,.182))proof.hit++;
    if(last){
      step.pitchDelta=rad*abs(a.pitch-last.pitch);
      step.eyeStep=dist(a.eye,last.eye);
      step.sweep=testLine(last.eye,a.eye);
      if(step.sweep)proof.swept++;
      if(step.eyeStep>proof.jump)proof.jAt=j;
      if(step.pitchDelta>proof.maxPitch)proof.pAt=j;
      proof.maxPitch=max(proof.maxPitch,step.pitchDelta);proof.jump=max(proof.jump,step.eyeStep);
    }
    proof.rows.push(step);last=step;
  }
  if(standing){
    const wanted=f.pitch*.836-.219;
    proof.still=Math.abs(last.pitch-wanted)*rad;
    proof.released=last.third;
  }
  report.cases.push(proof);
}
if(trace)line('native',JSON.parse(fs.readFileSync(trace,'utf8')).filter(a=>a.section==='right'||a.section==='left'));
for(const step of [.02,.144,.413]){
  const list=[];
  for(let i=0;i<=Math.ceil(9/step);i++){
    const d=-6.2+i*step,yaw=-6.2191,u=67.26-sin(yaw)*d,v=90.998+cos(yaw)*d,z=V.base(L,u,v);
    if(z==null||V.hits(L,u,v,z))break;
    list.push({q:[u,v,z],eye:[u+.247,v+.021,z+4.62],at:20000+1000*i*step/12,yaw});
  }
  line('stride'+step,list.concat(list.slice(0,-1).reverse().map((x,i)=>({...x,at:list.at(-1).at+1000*(i+1)*step/12}))));
}
// 同一路段以实际 30Hz 走、跑、返身。停在树侧空地，抬高与收臂必须自行退净。
for(const speed of [2.9,5.54,11.37,14.18]){
  const list=[];
  let elapsed=0;
  const record=d=>{
    const yaw=-6.2191,u=67.26-sin(yaw)*d,v=90.998+cos(yaw)*d,z=V.base(L,u,v);
    assert(z!=null&&!V.hits(L,u,v,z));
    list.push({q:[u,v,z],eye:[u+.247,v+.021,z+4.62],at:30000+elapsed*1000/30,yaw});
    elapsed++;
  };
  for(let d=-8.7;d<=1.246;d+=speed/30)record(d);
  for(let d=1.246;d>=-4.548;d-=speed/30)record(d);
  for(let i=0;i<47;i++)record(-4.548);
  line('hold'+speed,list,true);
}
// 原地转身，含自动跟随与手动环看。镜头不能在左右相邻角度来回争用两条路径。
for(const hand of [false,true]){
  const list=[],u=67.322,v=90.074,z=V.base(L,u,v);
  const count=hand?94:178;
  for(let i=0;i<=count;i++){
    const yaw=hand?1.442-i*2.741/count:-1.299+i*2.741/count;
    list.push({q:[u,v,z],eye:[u+.247*cos(yaw),v+.247*sin(yaw),z+4.617],yaw,at:50000+i*1000/60});
  }
  f.orbit=hand?{dy:.07,dp:0}:null;
  line(hand?'drag':'rotate',list);
}
const round=(key,x)=>typeof x==='number'?+x.toFixed(6):x;
fs.writeFileSync(path.join(out,'orbit.json'),JSON.stringify(report,round,2));
console.log(JSON.stringify(report.cases.map(({rows,...x})=>({frames:rows.length,...x})),round));
if(!process.argv.includes('--audit'))for(const x of report.cases){
  assert(x.rows.length>32&&x.hit===0&&x.first===0);
  if(x.still!==undefined)assert(x.still<.01&&x.released===8,'停步后不要让树侧空位吸住视线');
  assert(!x.blocked&&!x.swept,x.name+' 视线或相邻机位之间穿过实面');
  assert(x.maxPitch<12,x.name+' 贴树横跑改变俯仰过快');
  assert(x.jump<1.9,x.name+' 镜头瞬移');
}
