// node scripts/test-field-verge.cjs OUT [lake[,forest,jungle]] [summer[,winter]] [--report]
// 花和树按真正提交的三角面测交。真实材质的草也检查展开后的梢部，不放过贴图透明边缘。
'use strict';
require('node:os').setPriority(16);
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {face,touches}=require('./surface-contact.cjs');
const [out,ids='lake',seasons='summer']=process.argv.slice(2);
assert(out);fs.mkdirSync(out,{recursive:true});
const {P,context,load}=require('./isolated-castle.cjs')();
require('./load-landscapes.cjs')(context);
let blooms=[],tips=[],errors=[];
P.vergeTrace=(m,from,p,s,sd,id)=>blooms.push({p,s,sd,id,shape:m.p.slice(from)});
load('js/wildlands3d',s=>s.replace('function wildflower(m,p,s,sd,id){',`
  function wildflower(m,p,s,sd,id){
    const from=m.p.length;
    drawBloom(m,p,s,sd,id);
    PP.vergeTrace(m,from,p,s,sd,id);
  }
  function drawBloom(m,p,s,sd,id){`));
const draw=P.g3.Mesh.prototype.sprig;
P.g3.Mesh.prototype.sprig=function(...a){
  const n=this.p.length,r=draw.apply(this,a);
  if(r&&this.pick===P.g3.PICK_THROUGH)tips.push({p:this.p.slice(n),x:a[1],y:a[2],w:a[4],h:a[5]});
  return r;
};
const D=P.DEST;
const gap=(x,y,w)=>{
  const dx=w.x-w.u,dy=w.y-w.v,a=x-w.u,b=y-w.v;
  const k=Math.min(1,Math.max(0,(a*dx+b*dy)/(dx*dx+dy*dy||1)));
  return Math.hypot(a-k*dx,b-k*dy)-(w.kind==='reed'?1.132:1.003)*(1-.428*k);
};
function audit(id,season){
  tips=[];blooms=[];
  const m=D.build(id,{season,snow:season==='winter',furn:[],deco:[],finishes:{}});
  const trees=D.trees(id),sites=P.FIELDWORK.sites(id),bark=trees.map(()=>[]);
  for(let i=0;i<m.p.length;i+=9){
    const material=m.m[i/3],n=(material>>5)-D.PK.tree;
    if(n<0||n>=trees.length||!([P.g3.MAT.bark,P.g3.MAT.plank].includes(material&31)))continue;
    const [x,y,sp,z]=trees[n];
    if(Math.min(m.p[i+2],m.p[i+5],m.p[i+8])>z+5)continue;
    bark[n].push(face(m.p,i));
  }
  const contact=[],hazards=[],close=[],plants=[];
  let minClear=10,petals=0;
  for(const {p,s,id:fl,sd,shape} of blooms){
    const at=trees.map(([x,y],n)=>[Math.hypot(p[0]-x,p[1]-y),n]).sort((a,b)=>a[0]-b[0]);
    plants.push({p,s,sd,fl});
    for(const [d,n] of at){
      if(d>2.09+.451*s)break;
      const tree=trees[n],base=p[2]+Math.min(s*.244,.31);
      let hits=0;
      if(d<1.44)close.push({p,s,fl,sd,n,tree,d});
      for(let j=0;j<shape.length;j+=9){
        if(Math.max(shape[j+2],shape[j+5],shape[j+8])<base)continue;
        const a=face(shape,j);
        petals++;
        for(const b of bark[n]){
          if(a.x>b.X||a.y>b.Y||a.z>b.Z||a.X<b.x||a.Y<b.y||a.Z<b.z)continue;
          if(touches(a,b,0))hits++;
        }
      }
      if(hits)contact.push({p,s,fl,sd,n,tree,d,hits});
    }
  }
  for(const {p,x,y,w,h} of tips)for(const site of sites){
    if(Math.abs(x-site.u)>6||Math.abs(y-site.v)>6)continue;
    for(let n=0;n<p.length;n+=9){
      // 端点及边中点都按工具走廊的变化宽度检查。
      for(let k=0;k<3;k++){
        const a=n+3*k,b=n+3*((k+1)%3);
        for(let j=0;j<5;j++){
          const q=j*.2;
          const d=gap(p[a]+(p[b]-p[a])*q,p[a+1]+(p[b+1]-p[a+1])*q,site);
          minClear=Math.min(minClear,d);
          if(d<0)hazards.push({x,y,w,h,d,site:site.i});
        }
      }
    }
  }
  if(contact.length||hazards.length)errors.push(id+season);
  const report={id,season,faces:m.p.length/9,flowers:blooms.length,bark:bark.reduce((n,b)=>n+b.length,0),trees:trees.length,
    skirts:tips.length,spots:sites.length,petals,contacts:contact.length,hazards:hazards.length,minClear};
  // 冬季没有这些草片。保留空样本，避免把「未发生测量」误写成十格净空。
  if(!tips.length)report.minClear=null;
  if(['forest','jungle','lake','academy','mountain'].includes(id)&&season!=='winter'){
    assert(report.flowers>1&&report.bark>0&&report.trees>1&&report.petals>0,id+' '+season+' 缺少生效的花木网格');
    assert(report.skirts>0&&report.spots>0,id+' '+season+' 没有实际工位或周围地被');
  }
  console.log(JSON.stringify(report));
  fs.writeFileSync(path.join(out,id+'-'+season+'.json'),JSON.stringify({report,contact,hazards,close,plants,trees},(_,v)=>typeof v==='number'?+v.toFixed(6):v,1));
}
for(const id of ids.split(','))for(const season of seasons.split(',')){audit(id,season);global.gc?.()}
if(!process.argv.includes('--report'))assert.deepEqual(errors,[]);
