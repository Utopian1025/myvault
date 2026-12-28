// node scripts/test-town-berth.cjs 输出目录。检查抵港时正对的上缘、粮屋和磨塔从屋面到承重处的实际几何。
// 用生产网格里两个区间分出旧屋身和新添的构件。各自求交，避免把构件自己当成支承面。
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
require('node:os').setPriority(16);
const out=process.argv[2];assert(out);
const ctx=vm.createContext({window:{},console,performance}),P=require('./load-landscapes.cjs')(ctx),G=P.g3;
const {abs,min,max,hypot,cos,sin,PI}=Math;
const load=(name,subs)=>{
  let text=fs.readFileSync(path.join(__dirname,'../renderer/js/'+name+'.js'),'utf8');
  for(const [a,b] of subs){assert(text.includes(a),a);text=text.replace(a,b);}
  vm.runInContext(text,ctx);
};
load('metroTerrain',[['PP.COVE={','PP.edgeQA={quaySeat,ground};PP.COVE={'],
  ['seam(-6.84','m.rockStart=m.p.length;seam(-6.84'],['seam(3.741,7.822,11);','seam(3.741,7.822,11);m.rockStop=m.p.length;']]);
load('coveHouses',[['PP.QUARTER={','PP.grainQA={grainGable,roof};PP.QUARTER={'],
  ['grainLift(m,s);grainGable(m,s,snow);','grainLift(m,s);']]);
load('metro3d',[['PP.METRO3D={','PP.millQA={bakery,mill,frame};PP.METRO3D={'],
  ['    // 磨坊上层承在','    m.lower=m.p.length;\n    // 磨坊上层承在'],
  ['const rings=[[0,1.936]','m.support=m.p.length;const rings=[[0,1.936]'],
  ['    // 低处的砖沿','    m.tower=m.p.length;\n    // 低处的砖沿']]);
const support=require('./town-supported-face.cjs'),Q=P.QUARTER,U=P.METRO3D,C=P.COVE;
const report={rows:[],fail:[]};
const expect=(v,label,data)=>{if(!v&&report.fail.length<20)report.fail.push({label,data});};
const slice=(m,a,b)=>({p:m.p.slice(a,b),m:m.m.slice(a/3,b/3)});
for(const winter of [false,true]){
  const row={winter};
  const edge=new G.Mesh();P.edgeQA.quaySeat(edge,winter);
  const [u,v,z,a]=C.landing,dx=cos(a),dy=sin(a);
  let minW=Infinity,maxW=-Infinity,under=-Infinity,apron=-Infinity,outer=-Infinity,lowest=Infinity;
  let bare=0,buried=0;
  for(let i=0;i<edge.p.length;i+=3){
    const x=edge.p[i],y=edge.p[i+1],h=edge.p[i+2],w=(x-u)*dy-(y-v)*dx,r=(x-u)*dx+(y-v)*dy;
    if(C.inside(x,y)){
      buried++;under=max(under,h-C.floor(x,y));
    }else{bare++;outer=max(outer,r);}
    if(abs(w)<.89)apron=max(apron,h-z);
    lowest=min(lowest,h-z);minW=min(minW,w);maxW=max(maxW,w);
  }
  const rim=row.rim={minW,maxW,lowest,under,apron,outer,buried,bare,count:edge.p.length/9};
  expect(bare>0&&buried>0&&lowest<-3.15&&minW<-3.77&&maxW>2.96,'码头扶壁没有回接岛岩',rim);
  expect(apron<.04,'石压顶突出桥根',rim);
  // 从岛外沿泊台的法线朝里发射射线，使用公共岛根实际画出的上缘和岩层，不能用地表高程代替。
  const base=new G.Mesh(),wall=P.ISLE_ROOTS.build;let shell;
  P.ISLE_ROOTS.build=(m,...args)=>{
    const start=m.p.length;
    const result=wall(m,...args);
    shell=slice(m,start,m.p.length);return result;
  };
  try{P.edgeQA.ground(base,{snow:winter});}finally{P.ISLE_ROOTS.build=wall;}
  // 将左右、上下和朝海方向变到平面查询器的三个轴，抬高第三轴免得剔除岛内的负半轴。
  const project=([x,y,h])=>[(x-u)*dy-(y-v)*dx,h,(x-u)*dx+(y-v)*dy+96];
  for(let i=0;i<shell.p.length;i+=3){
    const [x,y,z]=project(shell.p.slice(i,i+3));shell.p[i]=x;shell.p[i+1]=y;shell.p[i+2]=z;
  }
  const hit=support(shell),sides=new Map();
  for(let i=edge.rockStart;i<edge.rockStop;i+=3){
    const a=edge.p.slice(i,i+3),j=(i+3)%9?i+3:i-6,b=edge.p.slice(j,j+3);
    const k=[a.join(','),b.join(',')].sort().join('/');
    const pair=sides.get(k)||{a,b,n:0};pair.n++;sides.set(k,pair);
  }
  const cover={edges:0,probes:0,low:Infinity,high:-Infinity,above:0,open:[]};
  for(const {a,b,n}of sides.values()){
    if(n!==1)continue;
    cover.edges++;
    for(let j=0;j<5;j++){
      const p=a.map((x,k)=>x+(b[k]-x)*.2*(j+.5)),[x,h,t]=project(p);
      const d=t-hit(x,h,t,16,16).z;
      cover.probes++;cover.high=max(cover.high,d);cover.low=min(cover.low,d);
      if(d>-.012){cover.above++;if(cover.open.length<70)cover.open.push({p,x,h,t,d});}
    }
  }
  row.cover=cover;
  expect(cover.edges>=48&&cover.high<-.012,'港墙末端的岩片开边悬在岛面外',cover);
  // 粮房。按前后檐在实际瓦面上的点，逐行量各层挡雨瓦的后缘是否放到瓦坡以内。
  const s=Q.find('sheaf'),house=new G.Mesh(),gable=new G.Mesh();
  P.grainQA.roof(house,s,winter);P.grainQA.grainGable(gable,s,winter);
  const roof=support(house),points=new Map();
  for(let i=0;i<gable.p.length;i+=3){
    if((gable.m[i/3]&31)!==(winter?G.MAT.snow:G.MAT.tile))continue;
    const p=gable.p.slice(i,i+3);
    const tile=roof(...p,7,12);
    if(!Number.isFinite(tile.z))continue;
    const d=p[2]-tile.z;
    points.set(p.join('/'),[...p,d,tile.mat]);
  }
  const ends=[...points.values()];
  row.gable={ends,count:gable.p.length/9,positive:ends.filter(a=>a[3]>0).length,negative:ends.filter(a=>a[3]<=0).length};
  expect(row.gable.positive>=8&&row.gable.negative>=8,'粮屋百叶横脊后缘或前檐未交瓦面',row.gable);
  // 磨塔。圈脚是第一圈的全体顶点，不能靠单个圆心的高度推算承托。
  const m=new G.Mesh(),bakery=U.sites.find(s=>s.id==='bakery');
  P.millQA.bakery(m,bakery,{snow:winter});
  const beam=support(slice(m,m.lower,m.support)),hall=support(slice(m,0,m.lower));
  const pts=new Map(),ring=slice(m,m.support,m.tower);
  let z0=Infinity;
  for(let i=0;i<ring.p.length;i+=3)z0=min(z0,ring.p[i+2]);
  for(let i=0;i<ring.p.length;i+=3){
    if(ring.p[i+2]>z0+.001)continue;
    const p=ring.p.slice(i,i+3);
    const b=beam(...p,2,2),h=hall(...p,12,1.5);
    pts.set(p.join(' '),[...p,b.z-z0,h.z-z0]);
  }
  const feet=[...pts.values()],top=feet.filter(p=>max(p[3],p[4])<0);
  row.mill={feet,top,count:(m.tower-m.lower)/9};
  expect(!top.length&&feet.length>=20,'塔基下边缘悬在檐外',row.mill);
  // 两边挑梁。横跨上下枋量斜撑下段、中段和上枋端，房顶本身不参与支承判定。
  const links=row.mill.links=[];
  const {frame}=P.millQA;
  for(let side=0;side<2;side++){
    const f=side?frame(bakery.pt,-2.218,-bakery.d,0,PI):frame(bakery.pt,-bakery.w,-2.104,0,PI*.5);
    for(const sign of [-1,1]){
      const h=(x,y,z,w)=>beam(...f(x,y,z),w,w).near-bakery.z;
      const x=side&&sign<0?-.827:sign*1.13;
      const lower=h(x,.103,10.181,.08),middle=h(x,.304,10.77,.466),upper=h(x,.418,12.148,.08);
      const bed=h(x,.054,12.661,.08);
      const ends={side,sign,lower,middle,upper,bed};links.push(ends);
      expect(Math.abs(lower-10.181)<.005&&Math.abs(upper-12.148)<.005&&Math.abs(middle-10.77)<.465&&
        Math.abs(bed-12.661)<.005,'磨塔支承从窗外斜撑到枋上垫石有空档',ends);
    }
  }
  expect(feet.filter(p=>p[3]>=0).length>=2,'磨塔底缘与垫石不交叠',row.mill);
  report.rows.push(row);
}
fs.mkdirSync(out,{recursive:true});
fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));
for(const {winter,rim,gable,mill} of report.rows)console.log(winter,rim,gable.positive,gable.negative,mill.feet.length,mill.top.length);
console.log(report.fail.map(e=>e.label));
assert.equal(report.fail.length,0);
