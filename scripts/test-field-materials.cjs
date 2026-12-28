// node scripts/test-field-materials.cjs [--strict] [--dense]
// 读取真实场景的局部三角网格。法线、几何接缝和液位从提交给 WebGL 的数据反查。
'use strict';
require('node:os').setPriority(16);
const assert=require('node:assert/strict');
const {P,context}=require('./isolated-castle.cjs')();
require('./load-landscapes.cjs')(context);
const F=P.FIELDWORK,A=P.FIELD_ART,D=P.DEST,G=P.g3,M=G.MAT;
const now=+new Date(2026,6,18,12,21),dense=process.argv.includes('--dense');
context.Date=class extends Date{static now(){return now;}};
let rain=.147;
P.env={get:()=>({fx:{wind:.318,rain}})};
P.season=()=>'summer';
const active=P.econ.E().fieldwork={},paths={},station={},fixed={},floor={};
const report={frames:0,triangles:0,checks:{},failed:0,samples:[]};
const {abs,sqrt,hypot,atan2,min,max,sin,cos,PI}=Math;
const key=p=>p.map(x=>Math.round(x*1e8)).join('/');
const eps=1e-7;
function check(name,value,lo,hi,where=''){
  const r=report.checks[name]??={n:0,min:Infinity,max:-Infinity,bad:0};
  r.n++;r.min=min(r.min,value);r.max=max(r.max,value);
  if(!Number.isFinite(value)||value<lo||value>hi){
    if(r.bad++<3)report.samples.push({name,value,where});
    report.failed++;
  }
}
for(const id of ['forest','beach','sea','savanna','mountain','undergrove','desert']){
  const s=station[id]=F.pieces(id),runs=paths[id]=[];
  let q=active[id]=F.make(id,now,'summer',.329);
  for(let i=0;!q.done&&i<42;i++){
    const site=s[F.guide(id,q)],act=F.resolve(site,q,now);
    assert(act.changed,id+' '+act.text);
    runs.push({k:'field',site,id,s:q,a:q.a,load:q.load,after:act.s,hit:.579});
    q=active[id]=act.s;
  }
  assert(q.done,id+' 旅行未完成');
  if(F.chambers[id])continue;
  floor[id]=require('./field-ground.cjs')(D,id);
  const mesh=fixed[id]=new G.Mesh();
  A.build(mesh,id,floor[id],{season:'summer',snow:false,t:1.87});
}
function scene(id,i,options={}){
  const site=station[id][i],{x,y,u,v,pk}=site,base=D.surfZ(id,u,v);
  const d=hypot(y-v,u-x),ca=(y-v)/d,sa=(u-x)/d;
  const {work,progress,state,t=2.64,range=0,motion=false}=options;
  const m=motion?new G.Mesh():fixed[id];
  if(motion){
    const old=active[id];
    active[id]=state||work?.s||old;
    const before=JSON.stringify(active);
    A.moving(m,id,floor[id],{player:{u:x+range,v:y},t,work,progress,season:'summer'});
    assert.equal(before,JSON.stringify(active),id+' 几何改动工序');
    active[id]=old;
  }
  report.frames++;
  const triangles=[];
  const xyz=j=>{
    const X=m.p[j]-u,Y=m.p[j+1]-v;
    return [X*ca+Y*sa,Y*ca-X*sa,m.p[j+2]-base];
  };
  for(let j=0;j<m.p.length;j+=9){
    const mat=m.m[j/3];
    if((mat>>>5)!==pk)continue;
    const a=xyz(j),b=xyz(j+3),c=xyz(j+6);
    triangles.push({a,b,c,m:mat&31,col:m.c.slice(j,j+3),x:min(a[0],b[0],c[0]),X:max(a[0],b[0],c[0]),
      y:min(a[1],b[1],c[1]),Y:max(a[1],b[1],c[1])});
  }
  report.triangles+=triangles.length;assert(triangles.length,id+' 未得到 '+site.nm);
  return triangles;
}
function heights(tris,x,y,mat){
  const hits=[];
  for(const q of tris){
    if(q.m!==mat||x<q.x-eps||x>q.X+eps||y<q.y-eps||y>q.Y+eps)continue;
    const {a,b,c}=q;
    const s=b[0]-a[0],t=b[1]-a[1],u=c[0]-a[0],v=c[1]-a[1],det=s*v-t*u;
    if(abs(det)<1e-10)continue;
    const i=((x-a[0])*v-(y-a[1])*u)/det,j=((y-a[1])*s-(x-a[0])*t)/det;
    if(i>=-eps&&j>=-eps&&i+j<=1+eps)hits.push(a[2]+i*(b[2]-a[2])+j*(c[2]-a[2]));
  }
  return hits;
}
const nearest=(arr,z)=>min(...arr.map(q=>abs(q-z)));
function seeds(){
  for(const i of [1,2]){
    const [x,y,z]=A.gatheringAt({site:station.forest[i]})[4];
    const q=max(...heights(scene('forest',i),x,y,M.soil));
    check('blade',q-z,0,.021,i);
    const initial=scene('forest',i,{motion:true});
    const growth=scene('forest',i,{motion:true,state:{...active.forest,changed:now-4000}});
    if(active.forest.last===i)check('newSeed',max(...heights(initial,x,y,M.soil))-q,0,.029,i);
    const planted=max(...heights(growth,x,y,M.soil));
    check('mulch',planted-q,.074,.229,i);
    const roots=growth.filter(q=>q.m===M.bark||q.m===M.leaf).flatMap(q=>[q.a,q.b,q.c]);
    const at=roots.filter(p=>p[2]<=planted+.001);
    check('root',min(...at.map(p=>hypot(p[0]-x,p[1]-y))),0,.073,i);
  }
}
function fungi(){
  // 原段木平铺在地上。现在菌穴朝向玩家，沿该实物正面法线量菌柄在树皮下的埋深。
  const deep=require('./test-depth-craft.cjs')(F,context.Date),{base:m,L,sites}=deep.rooms.undergrove;
  const caps=new G.Mesh(),stem=caps.stem,roots=[[],[],[]];
  caps.stem=function(a,b,r,R){
    if(r===.023&&R===.017)roots[this.pick-7920].push(a);
    return stem.apply(this,arguments);
  };
  active.undergrove.habitat.since=now-3600000;
  deep.D.dyn(caps,L,{t:2.64});report.frames++;
  for(const i of [1,2]){
    const site=sites[i],tris=[];
    const xyz=(x,y,z)=>{
      const dx=x-site.u,dy=y-site.v;
      return [dy*site.a-dx*site.b,z-site.z,-dx*site.a-dy*site.b];
    };
    for(let j=0;j<m.p.length;j+=9){
      const mat=m.m[j/3];
      if((mat>>>5)!==7920+i)continue;
      const [a,b,c]=[j,j+3,j+6].map(k=>xyz(...m.p.slice(k,k+3)));
      tris.push({a,b,c,m:mat&31,x:min(a[0],b[0],c[0]),X:max(a[0],b[0],c[0]),
        y:min(a[1],b[1],c[1]),Y:max(a[1],b[1],c[1])});
    }
    report.triangles+=tris.length;
    assert.equal(roots[i].length,7);
    for(let j=0;j<7;j++){
      const [x,y,z]=xyz(...roots[i][j]),root=z-max(...heights(tris,x,y,M.bark));
      check('bark',root,-.101,-.012,[i,j]);
    }
  }
}
function shell(){
  const T=scene('sea',0).filter(s=>s.m===M.flat);
  const links=new Map(),todo=[],visit=new Set(),edges=new Map();
  for(const t of T){
    const id=t.col.map(q=>Math.round(q*255)).join();
    if(id==='245,223,189')todo.push(t);
    for(const p of [t.a,t.b,t.c]){
      const K=key(p);
      if(!links.has(K))links.set(K,[]);
      links.get(K).push(t);
    }
  }
  while(todo.length){
    const face=todo.pop();
    if(visit.has(face))continue;
    visit.add(face);
    const pts=[face.a,face.b,face.c];
    for(let j=0;j<3;j++){
      const k=key(pts[j]),b=key(pts[(j+1)%3]),id=k<b?k+'>'+b:b+'>'+k;
      edges.set(id,(edges.get(id)||0)+1);
      for(const other of links.get(k))if(!visit.has(other))todo.push(other);
    }
  }
  check('shell',visit.size,2200,4600);
  check('openEdges',[...edges.values()].filter(count=>count!==2).length,0,0);
  const rock=scene('sea',0);
  let gap=Infinity;const contacts=new Set();
  for(const p of [...visit].flatMap(t=>[t.a,t.b,t.c]).filter(p=>p[2]<.706)){
    const z=max(...heights(rock,p[0],p[1],M.rock));
    if(Number.isFinite(z))gap=min(gap,p[2]-z);
    if(z>=p[2])contacts.add(key(p));
  }
  check('stone',gap,-.162,.001);
  check('bearing',contacts.size,3,Infinity);
}
function salt(){
  const base=scene('beach',2);
  const work=paths.beach.find(w=>w.site.kind==='salt');
  const steps=dense?96:18;
  for(let j=1;j<=steps;j++){
    const progress=.374+.351*j/steps;
    const seen=scene('beach',2,{motion:true,work,progress}).filter(t=>t.m===M.water);
    const z=seen[0]?.a[2],angles=[];
    let gap=0;
    for(const {a,b,c} of seen){
      assert(abs(a[2]-z)<eps&&abs(b[2]-z)<eps&&abs(c[2]-z)<eps);
      gap=max(gap,nearest(heights(base,b[0],b[1],M.flat),z));
      angles.push(atan2(b[1],b[0]));
    }
    angles.sort((a,b)=>a-b);
    angles.push(angles[0]+2*PI);
    check('brineAngle',max(...angles.slice(1).map((a,k)=>a-angles[k])),.015,.278,j);
    check('brineEdge',gap,0,eps,j);
    check('brineLevel',z,1.285,1.43,j);
  }
}
function pool(){
  for(const i of [1,2]){
    const wet=paths.savanna.find(q=>q.site.i===i);
    assert(wet);
    let prior=0;
    for(let j=0;j<=20;j++){
      const progress=.379+.353*j/20;
      const triangles=scene('savanna',i,{motion:true,work:wet,progress}).filter(q=>q.m===M.water);
      const radius=max(...triangles.flatMap(q=>[q.a,q.b,q.c]).map(p=>hypot(p[0],p[1])));
      check('revealed',radius-prior,-1e-8,.39,[i,j]);
      prior=radius;
    }
  }
}
function flour(){
  const base=scene('mountain',2);
  for(let i=0;i<=50;i++){
    const [x,y,z]=A.millSpout(i/50);
    check('chute',nearest(heights(base,x,y,M.plank),z),0,eps,i);
  }
  const work=paths.mountain.at(-1);
  assert.equal(work.site.kind,'mill');
  const {x,y,foot,mouth}=A.millBag;
  check('table',nearest(heights(base,x+.09,y+.057,M.plank),foot),0,eps);
  const n=dense?144:48;
  let first=2,last=-1,level=0,powder=0;
  for(let j=0;j<=n;j++){
    const progress=j/n,view=scene('mountain',2,{motion:true,work,progress});
    const grains=view.filter(t=>t.m===M.flat&&t.x>.56&&t.X<1.12&&t.y>.003&&t.Y<.352&&
      t.a[2]<1.315&&t.a[2]>.911);
    for(const t of grains){
      const [a,b,h]=t.a;
      if(a<.857){
        const d=(a-.579+.229*(b-.064))/(.286+.229*.071);
        const side=(b-.064-.071*d)/(.054-.016*d);
        const [,,z]=A.millSpout(d,side);
        check('gristPath',h-z,-.024,.042,progress);
        check('gristWidth',abs(side),0,.93,progress);
      }else check('gristDrop',hypot(a-x,b-y),0,.16,progress);
      first=min(first,progress);last=max(last,progress);powder++;
    }
    const z=max(...heights(view,x,y,M.flat));
    if(progress<.685)assert(!Number.isFinite(z),'还没出粉，袋中已有面粉');
    if(progress>.702){
      check('fill',z-level,-.002,mouth+.074,progress);
      check('inside',z,.224,mouth+.05,progress);
      level=z;
    }
  }
  check('first',first,.538,.563);
  check('last',last,.864,.916);
  check('dust',powder,340,8000);
  check('bag',level,mouth-.14,mouth+.05);
}
function cactus(){
  const count=dense?24:8;
  const tone=t=>t.col.map(q=>Math.round(q*255)).join();
  for(const i of [0,1,2]){
    let peak=0;
    for(let step=0;step<=count;step++){
      const state={...active.desert,last:i,changed:now-Math.round(1250*step/count)};
      const view=scene('desert',i,{motion:true,state});
      const body=view.filter(t=>t.m===M.leaf&&['88,110,69','108,128,81','100,144,87','139,158,88',
        '78,121,85','112,148,87','154,170,107'].includes(tone(t)));
      check('padCount',body.length/156,1,2,[i,step]);
      const main=body.slice(0,156),dots=view.filter(t=>t.m===M.leaf&&tone(t)==='156,136,72');
      if(body.length>156){
        const root=body.slice(156,180).map(t=>t.a);
        const contact=max(...root.map(p=>max(...heights(main,p[0],p[1],M.leaf))-p[2]));
        check('shoot',contact,.001,1.14,[i,step]);
      }
      const {u,v,x,y}=station.desert[i],d=hypot(y-v,u-x);
      const ca=(y-v)/d,sa=(u-x)/d;
      const root=main.slice(0,24).map(t=>t.a);
      const rise=root.map(p=>D.surfZ('desert',u,v)+p[2]-floor.desert(u+p[0]*ca-p[1]*sa,v+p[1]*ca+p[0]*sa));
      check('trunk',min(...rise),-.4,-.01,[i,step]);
      for(const t of dots){
        const contact=max(...[t.a,t.b].map(p=>max(...heights(body,p[0],p[1],M.leaf))-p[2]));
        check('areole',contact,-.0001,1.61,[i,step,t.a]);
      }
      peak=max(peak,dots.length);
    }
    check('spines',peak,58,60,i);
  }
}
function cached(){
  const id='mountain',site=station[id][2],work=paths[id].at(-1),old=active[id],seen=new Set();
  for(const gap of [0,16,2,15,12,17]){
    for(const progress of [null,.18,.45,.78,null]){
      active[id]=progress==null?old:work.s;
      const draw={player:{u:site.u+gap,v:site.v},work:progress==null?null:work,progress,t:1.3,season:'summer'};
      const direct=new G.Mesh(),copy=new G.Mesh();
      copy.capturePet=(t,P,N,code)=>{
        if(code===32*site.pk)seen.add(t);
        return false;
      };
      A.moving(direct,id,floor[id],draw);
      A.moving(copy,id,floor[id],draw);
      for(const k of ['p','n','c','m','w']){
        assert.equal(copy[k].length,direct[k].length,k+' 停磨前后网格长度有误');
        let error=0;
        for(let j=0;j<copy[k].length;j++)error=max(error,abs(copy[k][j]-direct[k][j]));
        check('cache'+k,error,0,k==='p'?4e-6:1e-7,[gap,progress]);
      }
    }
  }
  active[id]=old;
  check('runner',seen.size,2,2);
}
seeds();fungi();shell();salt();pool();flour();cactus();cached();
console.log(JSON.stringify(report,(k,v)=>typeof v==='number'?+v.toFixed(8):v));
if(process.argv.includes('--strict')&&report.failed)process.exitCode=1;
