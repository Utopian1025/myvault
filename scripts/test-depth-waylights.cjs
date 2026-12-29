// node scripts/test-depth-waylights.cjs DIR [fen,...] [--full] [--before=旧版depthRelief.js] [--recolor]
// 只构造实际路径、相机阻挡和灯具。--full 另经同一层的地形、工作台、居民和岩壁，在原地检查避让。
// 对照只读上一版。门内远端渲染沿用相同的轮廓，不能为预览加入第二套路灯或碰撞。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {spawnSync}=require('node:child_process');
const dir=process.argv[2],full=process.argv.includes('--full');
assert(dir,'请传入独立证据目录');
const selected=process.argv.slice(3).find(q=>!q.startsWith('--'));
const ids=(selected||'meadow,canopy,wind,spill,fen,grotto,hearth,vortex').split(',');
const before=process.argv.find(v=>v.startsWith('--before='))?.slice(9);
fs.mkdirSync(dir,{recursive:true});
if(full&&ids.length>1){
  for(const id of ids){
    const entry=spawnSync(process.execPath,[__filename,dir,id,'--full',...(process.argv.includes('--recolor')?['--recolor']:[]),...(before?['--before='+before]:[])],
      {stdio:'inherit',windowsHide:true});
    if(entry.status!==0)process.exitCode=1;
  }
  process.exit(process.exitCode||0);
}
const {P,load}=require('./inspect-traveler.cjs')();
for(const key of ['fort_city','botany','depthEco','depthLand','depthRelief','depthLinks','depthAir',
  'depthUpland','depthBoughs','depthMap','depthCraft','depthCache','depthWind','depthMeadow','depthCanopy',
  'depthFen','depthGrotto','depthHearth','depthVortex','depthWildlife','depthWalk'])load(key);
const {min,max,hypot,floor,ceil,abs,cos,sin}=Math,D=P.DEPTH_LAND,M=P.g3.MAT,K=D.K;


const {DEPTH_WALK:W,DEPTH_ART:A}=P;
let old;
if(before){
  const code=fs.readFileSync(before,'utf8'),copy={...P,geometryModules:{}};
  new Function('window',code)({PP:copy});old=copy.DEPTH_ART;
}
function pack(L,B,preview=false){
  const rig={...L,solids:[],banks:[],wallRibs:{caps:[],points:[],row:12}};
  const mesh=new P.g3.Mesh();
  const mask=preview?{mask:new Uint8Array(L.nx*L.ny).fill(7)}:null;
  B.trail(mesh,rig,mask);
  if(!preview)B.setWayLights?.(rig);
  return {rig,mesh};
}
for(const id of ids){
  const L=D.level(id),{mesh,rig}=pack(L,A),preview=pack(L,A,true);
  const prev=old&&pack(L,old);
  const {marks,solids}=rig;
  const issues=[];
  const report={id,full,count:marks.length,faces:mesh.w.length/3,before:prev?.mesh.w.length/3,
    preview:0,bare:0,prior:0,proxies:solids.length,peripheral:0,edges:0,floats:0,
    blocked:0,rim:0,height:0,clear:1e3,steps:0,stuck:0,gaps:0,contacts:0,fixtures:0,issues};
  const problem=(label,...args)=>{if(issues.length<20)issues.push([label,...args])};
  if(prev)assert.deepEqual(structuredClone(marks),structuredClone(prev.rig.marks),'灯芯或照度变化');
  if(process.argv.includes('--recolor')){
    assert(prev,'--recolor 需要 --before 的灯具版本');
    for(const field of ['p','n','w'])assert.deepEqual(mesh[field],prev.mesh[field],id+' 材料替换触及坐标和法线 '+field);
    assert.deepEqual(structuredClone(solids),structuredClone(prev.rig.solids),'灯身范围被改写');
    report.litPoints=0;
    for(let i=0;i<mesh.m.length;i++){
      if(mesh.m[i]%32!==M.glow&&prev.mesh.m[i]%32!==M.glow)continue;
      report.litPoints++;
      assert.equal(mesh.m[i],prev.mesh.m[i],'灯芯被移除');
      for(let k=i*3;k<i*3+3;k++)assert.equal(mesh.c[k],prev.mesh.c[k],id+' 改了灯芯原色');
    }
    assert(report.litPoints>=marks.length*3,id+' 找不到灯芯');
  }
  assert.equal(marks.length*(id==='spill'?1:2),solids.length,'每盏灯登记一次灯柱和一次低签');
  assert.deepEqual(marks,preview.rig.marks);
  assert.equal(preview.rig.solids.length+preview.rig.wallRibs.caps.length,0);
  for(const field of ['p','c','n','m','w']){
    assert.deepEqual(mesh[field],preview.mesh[field],id+' 远端与近处不一致 '+field);
    assert(mesh[field].every(Number.isFinite));
    report.preview+=mesh[field].length;
  }
  const near=(p,x,y,r=0)=>hypot(x-p.u,y-p.v)-p.r-r;
  const at=(u,v)=>({u,v,z:L.ground(u,v)});
  const test=(world,q,r=.46)=>W.hits(world,q.u,q.v,q.z,7.8,r);
  if(id==='spill'){
    // 回流岩阶是另一副灯框。连同灯下石屑一起建，检查门外预览与正景同源。
    assert(marks.length>=15);
    for(const [x,y] of marks){
      const q=at(x,y);
      if(!test(rig,q)){report.bare++;problem('岩阶灯座穿透',x,y);}
      report.contacts++;
    }
    if(prev)for(const k of ['p','w','m'])assert.deepEqual(mesh[k],prev.mesh[k]);
    report.passed=!issues.length;
    fs.writeFileSync(path.join(dir,id+'.json'),JSON.stringify(report,null,2));
    console.log(id,'preview',marks.length,report.faces,issues[0]||'ok');
    if(!report.passed)process.exitCode=1;
    continue;
  }
  if(full){
    const m=new P.g3.Mesh(),k=L.index;
    A.build(m,L);
    P['DEPTH_'+id.toUpperCase()].build(m,L);
    P.DEPTH_CRAFT.build(m,L);
    P.DEPTH_AIR.build(m,L);
    if(k===6)P.DEPTH_LINKS.wellLip(m);
    report.scene=m.w.length/3;
    assert(report.scene<=313000,'场景面数超额 '+report.scene);
    assert.deepEqual(structuredClone(L.wallRibs.pickets),structuredClone(solids));
    const count=L.solids.length;
    A.setWayLights(L);
    assert.equal(count,L.solids.length);
    for(let j=0;j<solids.length;j++){
      const p=L.wallRibs.pickets[j];
      assert.equal(L.solids.filter(s=>s===p).length,1);
      assert(P.DEPTH_MAP.blockers(L,p.u,p.v).includes(p));
      report.fixtures++;
    }
  }
  const n=L.index===2?5:6,per=n*(L.index===2?13:15)+16;
  assert.equal(mesh.m.length,3*marks.length*per);
  for(let j=0;j<marks.length;j++){
    const [x,y,z]=marks[j],post=solids[j*2],flag=solids[j*2+1];
    const centre=at(x,y),end=at(flag.u,flag.v);
    if(prev&&!test(prev.rig,centre))report.prior++;
    for(const foot of [centre,end]){
      if(!test(rig,foot)||full&&!test(L,foot)){
        report.bare++;problem('中心可站入',j,foot);
      }
      if(test(rig,{...foot,z:z+1.11})){
        report.height++;problem('灯顶上方也被拦截',j);
      }
      report.contacts++;
    }
    for(const q of [post,flag])report.clear=min(report.clear,L.clear(q.u,q.v)-q.r);
    const from=3*j*per,to=from+3*per;
    const heights=new Set();
    let pathLamp=false;
    for(let v=from;v<to;v++){
      const [u,vv,h]=mesh.p.slice(3*v,3*v+3),g=L.ground(u,vv);
      report.edges++;
      if(mesh.m[v]%32===M.glow&&h>z-.48&&h<z+.41)pathLamp=true;
      if(h<g-.05)heights.add(u+'/'+vv);
      if(h>g+.097&&[post,flag].every(q=>near(q,u,vv)>.001||h<q.z-.001||h>q.z+q.h+.001)){
        report.gaps++;problem('露出碰撞',j,[u,vv,h]);
      }
    }
    if(heights.size<n){report.floats++;problem('石脚悬空',j,heights.size);}
    assert(pathLamp,'灯箱没有透光片');
    const yaw=Math.atan2(flag.v-post.v,flag.u-post.u);
    const p=at(post.u,post.v);
    const route=L.main.slice(1).find((b,i)=>{
      const a=L.main[i],v=.34*a[0]+.66*b[0],w=.34*a[1]+.66*b[1],t=Math.atan2(b[1]-a[1],b[0]-a[0]);
      return abs(hypot(p.u-v,p.v-w)-2.051)<.12&&cos(t-yaw)>.999;
    });
    if(!route){report.rim++;problem('灯签与路向不同',j);}
    for(let k=0;k<52;k++){
      const b=k*Math.PI/26,u=post.u+cos(b)*.373,v=post.v+sin(b)*.373,q=at(u,v);
      if(!test(rig,q,.275)){report.peripheral++;problem('从侧面穿入',j,k);}
    }
  }
  // 走居中线和左右错身两条线，用每 0.165 格双向短步实测。其余材料引起的碰撞另记。
  for(let j=1;j<L.main.length;j++){
    const a=L.main[j-1],b=L.main[j],dx=b[0]-a[0],dy=b[1]-a[1],len=hypot(dx,dy);
    const count=ceil(len/.165);if(count<1)continue;
    for(const lane of [0,-.577,.577]){
      let from=null;
      for(let s=0;s<=count;s++){
        const u=a[0]+dx*s/count-dy*lane/len,v=a[1]+dy*s/count+dx*lane/len;
        const q=at(u,v);if(q.z==null||!from){from=q;continue;}
        if(!W.canStep(full?L:rig,from,q)||!W.canStep(full?L:rig,q,from)){
          if(solids.some(p=>near(p,q.u,q.v,.465)<0||near(p,from.u,from.v,.465)<0)){
            report.stuck++;problem('路灯挡路',j,lane,q);
          }else report.blocked++;
        }
        report.steps+=2;
        from=q;
      }
    }
  }
  report.passed=issues.length===0&&report.clear>1.745;
  fs.writeFileSync(path.join(dir,id+'.json'),JSON.stringify(report,null,2));
  console.log(id,report.count,report.faces,report.scene,report.steps,report.clear,report.blocked,issues[0]||'ok');
  if(!report.passed)process.exitCode=1;
}
