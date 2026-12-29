// node scripts/test-port-shell.cjs [输出目录] [Blender 导出的 metroShell.js]
// 在正式材质、真实台座与五个触点上验收。坐标单位先为 Blender 米，触点再转回该局部坐标。
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),os=require('node:os'),assert=require('node:assert/strict');
os.setPriority(10);
const ctx=vm.createContext({window:{},performance,console});
const P=require('./load-landscapes.cjs')(ctx);
const target=process.argv[3];
if(target)vm.runInContext(fs.readFileSync(target,'utf8'),ctx,{filename:'metroShell.js'});
const {v,f,palette}=P.ATELIER.model('metroShell'),report={count:f.length/4,materials:{},parts:[],contacts:[],issues:[]};
const check=(x,why)=>{if(!x)report.issues.push(why);};
check(report.count<=10280,'不应超过原海螺三角面预算');
const verts=new Map(),edges=new Map(),pts=[],faces=[],part=[],find=i=>part[i]===i?i:(part[i]=find(part[i]));
const union=(i,j)=>{const a=find(i),b=find(j);if(a!==b)part[b]=a;};
const diff=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const pids=[];
for(let i=0;i<v.length;i+=6){
  const p=[v[i],v[i+1],v[i+2]],id=p.join(',');
  assert(Math.abs(Math.hypot(v[i+3],v[i+4],v[i+5])-1)<.0001,'平滑法线无效');
  if(!verts.has(id)){verts.set(id,pts.length);part.push(pts.length);pts.push(p);}
  pids.push(verts.get(id));
}
const axis=[0,1,2],span=(a,b,c,fn)=>axis.map(k=>fn(a[k],b[k],c[k]));
for(let i=0;i<f.length;i+=4){
  const q=[pids[f[i]],pids[f[i+1]],pids[f[i+2]]];
  for(let j=0;j<3;j++){
    const x=q[j],y=q[(j+1)%3];union(x,y);
    const key=Math.min(x,y)*pts.length+Math.max(x,y);
    let edge=edges.get(key);
    if(!edge){edge={count:0,sum:0};edges.set(key,edge);}
    edge.count++;edge.sum+=x>y?1:-1;
  }
  const [a,b,c]=q.map(n=>pts[n]),ab=diff(b,a),ac=diff(c,a),n=cross(ab,ac),area=Math.hypot(...n)/2;
  const mat=palette[f[i+3]].name;
  assert(area>1e-11,'塌面');
  const summary=report.materials[mat]??={color:palette[f[i+3]].col.map(c=>Math.round(c*255)),n:0,area:0};
  summary.n++;summary.area+=area;
  faces.push({q,a,b,c,n,ab,ac,mat,min:span(a,b,c,Math.min),max:span(a,b,c,Math.max)});
}
const collect=new Map();
for(const r of faces){
  const tag=find(r.q[0]);
  if(!collect.has(tag))collect.set(tag,[]);
  collect.get(tag).push(r);
}
const bodies=[...collect.values()].sort((a,b)=>b.length-a.length);
for(const [i,row] of bodies.entries()){
  let vol=0;
  row.forEach(r=>{r.body=i;vol+=dot(r.a,r.n)/6;});
  const lo=axis.map(k=>Math.min(...row.map(r=>r.min[k]))),hi=axis.map(k=>Math.max(...row.map(r=>r.max[k])));
  report.parts.push({faces:row.length,lo,hi,vol});
  check(vol>0,'零体积或表面翻转 '+i);
}
report.edgeErrors=[...edges.values()].filter(e=>e.count!==2||e.sum).length;
check(!report.edgeErrors,'所有陶壳、托足和铜鞍均需独立封口');
const penetration=(a,b,r,margin=2e-5)=>{
  const d=diff(b,a),h=cross(d,r.ac),det=dot(r.ab,h);
  if(Math.abs(det)<1e-12)return null;
  const t=diff(a,r.a),u=dot(t,h)/det;
  if(u<margin||u>1-margin)return null;
  const n=cross(t,r.ab),w=dot(d,n)/det;
  if(w<margin||u+w>1-margin)return null;
  const f=dot(r.ac,n)/det;
  return f>margin&&f<1-margin?f:null;
};
function cuts(l,r){
  return penetration(l.a,l.b,r)||penetration(l.b,l.c,r)||penetration(l.c,l.a,r);
}
const rows=[...faces].sort((l,r)=>l.min[0]-r.min[0]),touch=bodies.map(()=>new Set());
let self=0;
report.examples=[];
for(let i=0;i<rows.length;i++){
  const a=rows[i];
  for(let j=i+1;j<rows.length&&rows[j].min[0]<a.max[0];j++){
    const b=rows[j];
    if(a.min[1]>b.max[1]||a.max[1]<b.min[1]||a.min[2]>b.max[2]||a.max[2]<b.min[2])continue;
    if(a.q.some(x=>b.q.includes(x))||!cuts(a,b)&&!cuts(b,a))continue;
    if(a.body!==b.body){touch[a.body].add(b.body);touch[b.body].add(a.body);continue;}
    if(++self<=7)report.examples.push({tag:a.body,m:[a.mat,b.mat],at:a.a,other:b.a});
  }
}
report.self=self;
report.touch=touch.map(q=>[...q]);
check(!self,'同一连续部件内的三角面不得穿出 '+self);
const base=report.parts.findIndex(p=>p.lo[2]<=.0001),seat=report.parts.findIndex(p=>p.lo[2]>.199&&p.lo[2]<.349&&p.hi[2]>.49);
check(base>=0&&seat>=0&&touch[base].has(seat)&&touch[seat].has(0),'石基、瓷托、器身逐层实接');
for(let i=1;i<bodies.length;i++){
  if(i===base||i===seat)continue;
  check(touch[i].has(0)&&touch[i].has(seat),'鞍榫应同时插入器身和台座 '+i);
}
// 从正式挤压触点取得坐标，不复制角度、半径或交互标高。
const src=name=>fs.readFileSync(path.join(__dirname,'../renderer/js/'+name+'.js'),'utf8');
vm.runInContext(src('harborArt'),ctx);
vm.runInContext(src('harbor3d').replace('  PP.HARBOR3D={','  PP.HARBOR3D={bells,'),ctx);
const post=P.METRO3D.find(7421),buttons=[],glass=[],m={pk(pk){this.pick=pk;},
  cyl(x,y,z,top,r){buttons.push({pk:this.pick,x,y,z,top,r});},
  ball(x,y,z,r,h){glass.push({x,y,z,r,h});}};
P.HARBOR3D.bells(m,0);
assert(buttons.length===10&&glass.length===5);
const rot=Math.cos(.39),off=Math.sin(.39),xy=(4*1.155/2.83)*.737;
for(let i=0;i<5;i++){
  const disc=buttons[i*2],bead=glass[i],x=(bead.x-post.u)/xy,y=(bead.y-post.v)/xy;
  const p=[x*rot+y*off,-x*off+y*rot],r=disc.r/xy;
  let support=0;
  for(let j=0;j<17;j++){
    const u=p[0]+(j?r*.86:0)*Math.cos(Math.PI*j/8),v=p[1]+(j?r*.86:0)*Math.sin(Math.PI*j/8);
    const from=[u,v,(disc.z-post.z)/2.948-.002],to=[u,v,(disc.top-post.z)/2.948+.016];
    if(bodies[base]?.some(t=>penetration(from,to,t,-1e-6)!=null))support++;
  }
  const free=Math.min(...bodies[0].map(t=>t.min[2]))-(bead.z+bead.h-post.z)/2.948;
  report.contacts.push({n:i,p,support,free});
  check(support===17&&free>.061&&disc.pk===7421,'触点要落在台座并与器身分离 '+i);
}
const out=process.argv[2];
if(out){fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'shell.json'),JSON.stringify(report,(_,v)=>typeof v==='number'?+v.toFixed(6):v,2));}
console.log({faces:report.count,closed:!report.edgeErrors,parts:bodies.length,self,buttons:report.contacts.map(n=>n.support),issues:report.issues.slice(0,6)});
assert.deepEqual(report.issues,[]);
