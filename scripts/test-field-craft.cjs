// node scripts/test-field-craft.cjs OUT [jungle,desert,mountain,antarctic] [--quick]
// 近景装配件实际取样。只提交各地工位，完整地形与角色接触另验 test-field-controls。
// 关闭绘制批缓存，令竹帘旋转后的三角顶点也经过同一测量。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const [out,where='jungle,desert,mountain,antarctic',...opts]=process.argv.slice(2);
assert(out);fs.mkdirSync(out,{recursive:true});
const {P,context}=require('./isolated-castle.cjs')();
require('./load-landscapes.cjs')(context);
const F=P.FIELDWORK,D=P.DEST,H=P.FIELD_ART,G=P.g3,M=G.MAT,e=P.econ.E();
G.detail=null;
const report={measurements:{},failures:[]};
const TAU=Math.PI*2,now=+new Date(2026,6,18,11,33),segs=opts.includes('--quick')?5:19;
const d=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]),r=(p,o)=>Math.hypot(p[0]-o.u,p[1]-o.v);
const errors=report.failures;
function check(test,why,frame){
  if(!test&&!errors.some(e=>e.why===why))errors.push({why,frame});
}
const observe=(mesh,fn,cb)=>{
  const orig=mesh[fn];
  mesh[fn]=function(...args){cb(...args);return orig.apply(this,args);};
};
function fixed(id,floor,S){
  const m=new G.Mesh(),centres=new Map(),bowls=[];
  observe(m,'cyl',(x,y,lo,hi,a,b,col,mat,n,cap)=>{
    const site=S.find(s=>r([x,y],s)<1e-7);if(!site)return;
    if(!centres.has(site.pk))centres.set(site.pk,[]);
    centres.get(site.pk).push({lo,hi,a,b,col,mat,n,cap});
  });
  const rain=S.find(s=>s.kind==='rain');
  if(rain)observe(m,'triN',(a,b,c,N,O,V,l,p,q,mat)=>{
    if(mat!==M.flat||d(a,[rain.u,rain.v])>.5||q!=='#345f58')return;
    bowls.push([a,b,c]);
  });
  H.build(m,id,floor,{t:0,season:'summer'});
  for(const key of ['p','n','c'])assert(m[key].every(Number.isFinite),id+' 静态 '+key);
  const base={fixed:m.p.length/9,bands:0,maxJoint:-Infinity,arms:0,stems:0,clearance:Infinity,
    screen:0,blades:0,fill:0,dry:0,maxWaterEdge:0,frames:0,dynamic:0};
  for(const s of S){
    if(!['screen','flag','wind','windmill'].includes(s.kind))continue;
    const cols=centres.get(s.pk),shaft=cols.find(c=>c.hi-c.lo>3&&c.a>.121&&c.b<.108);
    assert(shaft,s.nm+' 缺杆体');
    const radius=h=>shaft.a+(shaft.b-shaft.a)*(h-shaft.lo)/(shaft.hi-shaft.lo);
    const sleeves=cols.filter(c=>c.mat===M.metal&&Math.abs(c.hi-c.lo-.055)<1e-6&&Math.abs(c.a-c.b)<1e-6);
    check(sleeves.length===4,s.nm+' 箍不完整',sleeves);
    for(const g of sleeves){
      const low=cols.find(c=>Math.abs(c.hi-g.lo)<1e-7&&Math.abs(c.b-g.a)<1e-7);
      const top=cols.find(c=>Math.abs(c.lo-g.hi)<1e-7&&Math.abs(c.a-g.b)<1e-7);
      if(!top||!low){check(false,s.nm+' 空箍',g);continue;}
      const joint=Math.max(top.b-radius(top.hi),low.a-radius(low.lo));
      base.bands++;base.maxJoint=Math.max(base.maxJoint,joint);
      check(joint<-.003&&g.a>radius(g.lo),s.nm+' 未抱住柱',g);
    }
  }
  return {base,bowls};
}
function sample(id,S,floor,s,b,a,step,base,bowls){
  const x=s.u,y=s.v,z=D.surfZ(id,x,y),before={...b,a:b.a.slice()},after={...b,a:b.a.slice()};
  before.a[s.i]=a;after.a[s.i]=(a+1)%4;
  const work={site:s,id,k:'field',a:before.a,after,step:1};
  const f=step/segs,p=.168+f*.568,t=1.861*f+.417*a,m=new G.Mesh(),tag=[s.nm,a,step];
  e.fieldwork={[id]:p<.57?before:after};
  let on=false,stems=0,blades=0,leading=0;
  const water=[],reeds=[];
  observe(m,'pk',pk=>{on=pk===s.pk;});
  observe(m,'ball',(X,Y,H,R,h,col)=>{
    if(on&&col==='#a3c9bc')leading++;
  });
  observe(m,'triN',(u,v,w,n,o,g,c,d,l,mat)=>{
    if(!on)return;
    if(s.kind==='rain'){
      if(mat===M.metal&&c==='#527f72'&&d==='#416057'&&l==='#416057')water.push(w);
      if(mat===M.leaf&&u[2]>z+3.14&&['#375347','#325748','#314e43'].includes(c)){
        blades++;
      }
    }
    if(s.kind==='screen'&&mat===M.plank&&u[2]-z>.91&&w[2]-u[2]>1.97&&r(u,s)<.88){
      reeds.push(u,v,w);stems++;
    }
  });
  H.moving(m,id,floor,{t,player:s,work,progress:p,season:'summer'});
  base.frames++;base.dynamic=Math.max(base.dynamic,m.p.length/9);
  for(const key of ['p','n','c'])assert(m[key].every(Number.isFinite),tag+' 非法顶点 '+key);
  for(const side of [-1,1]){
    const grip=H.grip(work,p,side);
    check(grip.every(Number.isFinite)&&Math.hypot(grip[0],grip[1])<1.1,s.nm+' 手部偏移',tag);
    base.arms++;
  }
  if(s.kind==='screen'){
    check(stems>=13*9,s.nm+' 缺苇',tag.concat(stems));
    const shaft=h=>.132+(.076-.132)*(h-z-.26)/3.73;
    for(const pt of reeds){
      const clear=r(pt,s)-shaft(pt[2]);
      base.clearance=Math.min(base.clearance,clear);
      check(clear>.012,s.nm+' 穿杆',{tag,pt,clear});
    }
    base.stems+=stems;base.screen++;
  }
  if(s.kind==='rain'){
    check(blades>=7*8,'缺收雨叶片',tag.concat(blades));
    base.blades+=blades;
    if(!after.a[0]||p<.57){
      check(!water.length&&!leading,'闭斗仍在出水',tag);base.dry++;
    }else{
      check(water.length===49&&bowls.length===98,'陶斗内壁水面边数',tag.concat(water.length,bowls.length));
      base.fill++;
      // 将实际外水线同陶斗对应角度的内壁圆锥比较，不能缩成漂浮水片或越过内缘。
      const points=bowls.flat();
      if(points.length&&water.length){
        const hi=points.reduce((a,b)=>a[2]>b[2]?a:b);
        const lo=points.reduce((a,b)=>a[2]<b[2]?a:b);
        for(const pt of water){
          const q=(pt[2]-lo[2])/(hi[2]-lo[2]),delta=r(pt,s)-r(lo,s)-(r(hi,s)-r(lo,s))*q;
          base.maxWaterEdge=Math.max(base.maxWaterEdge,Math.abs(delta));
          check(Math.abs(delta)<.001,'斗边液面与内釉错开',tag.concat(delta));
        }
      }
    }
  }
}
for(const id of where.split(',')){
  const S=F.sites(id),floor=require('./field-ground.cjs')(D,id);
  const {base,bowls}=fixed(id,floor,S);
  const b=F.make(id,now,'summer',.36);
  report.measurements[id]=base;
  for(const s of S){
    if(!['screen','rain','pipe','flag','windmill'].includes(s.kind))continue;
    for(const a of s.kind==='screen'?[0,1,2,3]:[0]){
      for(let j=0;j<=segs;j++)sample(id,S,floor,s,b,a,j,base,bowls);
    }
  }
  if(!base.bands)base.maxJoint=null;
  if(!base.screen)base.clearance=null;
  console.log(id,base);
  global.gc?.();
}
report.success=!errors.length;
fs.writeFileSync(path.join(out,'fixtures.json'),JSON.stringify(report,null,2));
console.log({failed:errors.slice(0,6),peakMiB:Math.ceil(process.resourceUsage().maxRSS/1024)});
assert.equal(errors.length,0,JSON.stringify(errors.slice(0,6)));
