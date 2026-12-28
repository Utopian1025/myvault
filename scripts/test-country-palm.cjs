// node scripts/test-country-palm.cjs <证据目录> [all|cat,chick,tiger] [--dense]
// 从正式站位、骨架、服饰和场景网格独立复原手与工具的接触。液面是工作面，桶沿、托架和梳板不可穿。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const R=require('./inspect-traveler.cjs')(),P=require('./load-landscapes.cjs')(R.ctx);
const {surface,fingers}=require('./contact-surface.cjs');
const {crossing,gearCrossing}=require('./vessel-crossings.cjs');
const {box,tree,query}=require('./nearby-triangles.cjs');
const {DEST:D,COUNTRY3D:C,g3:G,TRAVEL_KIT:T,EQUIPMENT:E}=P;
const out=process.argv[2],dense=process.argv.includes('--dense');
const list=(process.argv[3]||'cat,chick,polarbear,frog,albatross,hippo,crab');
const species=list==='all'?Object.keys(P.SPECIES):list.split(',');
const stats={species:species.length,poses:0,contacts:0,hardware:0,brushed:0,issued:0,handoffs:0,parts:{},problems:0,issues:[]};
const worst={milk:0,hive:0,fleece:0},fail=(where,problem)=>{
  ++stats.problems;
  if(stats.issues.length<30)stats.issues.push({...where,problem});
};
const fixtures=new Map(),n=x=>+x.toFixed(6);
function scene(id,site,service){
  const key=site.pk;
  if(fixtures.has(key))return fixtures.get(key);
  const h=(x,y)=>D.surfZ(id,x,y);
  const m=new G.Mesh(),tiles=[],data=[];
  C.build(m,id,h,{season:'summer',fixtureHeight:h});
  const fixed=m.p.length;
  C.products(m,id,h,{site,state:()=>({stage:3})});
  const [x,y,z]=service.at,high=h(site.u,site.v)+z;
  for(let j=0;j<m.p.length;j+=9){
    if((m.m[j/3]>>5)!==site.pk)continue;
    const p=[0,3,6].map(k=>m.p.slice(j+k,j+k+3));
    const f=box(...p);
    // 背景木板继续计入。产品中恰在液面上的奶、蜜、浮泡单独计浸入，不当成固体。
    if(j>=fixed&&Math.abs(f.Z-high)<.005&&f.z>high-.176&&
      p.every(q=>Math.hypot(q[0]-site.u-x,q[1]-site.v-y)<.304)&&m.m[j/3]%32===G.MAT.flat)continue;
    if(f.z>high+2.9||f.Z<high-1.15||f.x>site.u+x+1.55||f.X<site.u+x-1.6||
       f.y>site.v+y+1.53||f.Y<site.v+y-1.58)continue;
    tiles.push(f);data.push(...p);
  }
  assert(tiles.length>25);
  const result={tiles:tree(tiles),data};
  fixtures.set(key,result);return result;
}
function solid(data,f){
  const v=[],idx=[];
  for(const p of data){
    const [x,y,z]=E.local(f,p);
    v.push(y,z,x);idx.push(idx.length);
  }
  return {at:[0,0,0],scale:1,transform:{k:1,r:[1,0,0,0,1,0,0,0,1]},shape:{P:v,I:idx}};
}
const from=(o,v)=>{
  const q=T.pt({...o.transform,p:[0,0,0]},v);
  return o.at.map((x,k)=>x+o.scale*q[(k+2)%3]);
};
function projected(f,o,scene,inspect){
  const {P:points,I}=o.shape,all=[];
  for(let i=0;i<points.length;i+=3){
    const p=E.world(f,from(o,[points[i],points[i+1],points[i+2]]));
    if(inspect)inspect(p,i);all.push(p);
  }
  for(let j=0;j<I.length;j+=3){
    const a=all[I[j]],b=all[I[j+1]],c=all[I[j+2]];
    let hit;
    query(scene.tiles,box(a,b,c),()=>(hit=a.map(n)));
    if(hit)return hit;
  }
}
// 始终用正式羊的三角网格。纵向投射到东侧真实披毛，考察每个梳齿与硬木梳背。
function wool(clock){
  const m=new G.Mesh(),[x,y,yaw]=C.woolPost,z=D.surfZ('pasture',x,y),tri=[];
  const pet={...R.pet('sheep'),iw:{d:0},groundAt:(u,v)=>D.surfZ('pasture',u,v),wild:true,
    watch:true,t:clock,anim:'idle'};
  m.capturePet=(s,p)=>{
    for(const j of s.I)tri.push([p[3*j],p[3*j+1],p[3*j+2]]);
    return true;
  };
  P.PET3DM.put(m,pet,x,y,z,yaw,3.7);
  assert(tri.length>10000);
  const tiles=[],data=[];
  for(let j=0;j<tri.length;j+=3){
    const b=box(tri[j],tri[j+1],tri[j+2]);
    if(b.X<x+.08||b.Z<z+.55)continue;
    data.push(b.a,b.b,b.c);tiles.push(b);
  }
  return {tiles:tree(tiles),data};
}
const coats=[.073,1.11,2.683].map(wool);
function woolBrush(f,o,fur){
  let hard=false,soft=0;
  const {P:p,I}=o.shape,points=[];
  for(let j=0;j<p.length;j+=3)points.push(E.world(f,from(o,[p[j],p[j+1],p[j+2]])));
  for(let j=0;j<I.length;j+=3){
    const u=I[j],v=I[j+1],w=I[j+2];
    query(fur.tiles,box(points[u],points[v],points[w]),()=>{
      if(Math.max(p[3*u+2],p[3*v+2],p[3*w+2])<.195)hard=true;
      else ++soft;
    });
  }
  return {soft,hard};
}
const basic=[.001,.016,.033,.053,.076,.114,.147,.169,.194,.216,.243,.261,.285,.303,.324,.344,
 .373,.392,.417,.442,.469,.486,.5,.522,.549,.57,.604,.626,.646,.67,.692,.711,.735,.749,.779,.795,.828,
 .844,.867,.884,.899,.919,.942,.967,.982,.999];
const jobs=[['pasture',7131,'milk',2.67],['orchard',7123,'hive',2.53],['pasture',7132,'fleece',2.78]];
const selected=process.argv.find(v=>v.startsWith('--job='))?.slice(6);
if(selected)assert(jobs.some(j=>j[2]===selected),'未知任务 '+selected);
for(const [id,pk,verb,dur] of jobs)for(const [index,sp]of species.entries()){
  if(selected&&selected!==verb)continue;
  const site=C.sites(id).find(o=>o.pk===pk),p=R.pet(sp);
  const service=C.handStand(site,verb,p),{u,v,yaw,pitch}=service;
  const floor=D.surfZ(id,u,v),offset=process.argv.find(x=>x.startsWith('--pad='))?.slice(6);
  const q={u,v,z:offset==null?Math.ceil(floor*4)*.25:floor+Number(offset),lv:1},work={k:'country',id,pk,site,verb,record:{},service};
  const fp={q,p,yaw,pitch,work};
  const rig=scene(id,site,service),brush=verb==='fleece',milk=verb==='milk';
  assert(!C.solid(id,u,v,.398),'工位过窄 '+pk+' '+sp);
  const [x,y,z]=service.at,liquid=z+D.surfZ(id,site.u,site.v);
  const frames=dense?Array.from({length:Math.ceil(60*dur)},(_,i)=>(i+.05)/Math.ceil(60*dur)):basic;
  const skins=[],hit=[0,0],part=stats.parts[verb]||={minHand:1,maxHand:0,post:0,issued:0};
  let place,source=0,outflow=0,jar=0;
  const mark={sp,verb};
  for(const t of frames){
    const a=R.make(fp,{kind:milk?'use':'harvest',dur,el:t*dur},{id});
    const f=a.frame,skin=P.FOLK_BODY.clothPose(f),[left,right]=a.objects;
    const shot={sp,verb,t:n(t)};++stats.poses;
    const check=(o,tag)=>{
      const cut=crossing(skin,o,false,false);
      ++stats.hardware;
      if(cut.器柄||cut.袖)fail(shot,{tag,...cut});
    };
    place??=solid(rig.data,f);check(place,'固定件');
    const gear=gearCrossing(right,left);
    if(gear.count)fail(shot,{tag:'两侧器具交叠',gear});
    for(const [h,o] of [left,right].entries()){
      check(o,o.key);
      if(t>.146&&t<.818){
        const dist=fingers(skin,h,surface(o)).hand;
        ++stats.contacts;
        part.minHand=Math.min(part.minHand,dist);part.maxHand=Math.max(part.maxHand,dist);
        if(!(a.actualGrips[h]&&dist<.004))fail(shot,{tag:o.key,dist});
      }
      const touch=projected(f,o,rig,(v,j)=>{
        if(h!==1||brush||t<.167||t>.316||v[2]>liquid-.007)return;
        if(Math.hypot(v[0]-site.u-x,v[1]-site.v-y)<(milk?.301:.248))++source;
      });
      if(touch)fail(shot,{tag:o.key+'穿过工位',touch});
    }
    if(brush){
      const c=index%coats.length,fur=coats[c];
      skins[c]??=solid(fur.data,f);
      check(skins[c],'羊');
      const basket=projected(f,left,fur);
      if(basket)fail(shot,{tag:'篮碰羊',basket});
      const {soft,hard}=woolBrush(f,right,fur);
      if(hard)fail(shot,'硬梳体穿过羊');
      if(soft){
        ++stats.brushed;
        if(t>.193&&t<.379)++hit[0];
        if(t>.426&&t<.548)++hit[1];
      }
      const tuft=a.objects.find(o=>o.key==='wool');
      if(tuft){
        const stuck=gearCrossing(tuft,left);
        if(stuck.count)fail(shot,{tag:'羊毛穿过提篮',stuck});
      }
      if(tuft&&t<.649)fail(shot,'梳毛前已有羊毛');
      if(tuft&&t>.873){
        const err=R.near(tuft.at,from(left,[0,.143,0]));
        if(err>.00001)fail(shot,{tag:'羊毛落在篮外',err});
        ++stats.handoffs;
      }
    }else{
      const fluid=a.objects.find(o=>o.key==='measuredMilk');
      if(milk&&t<.2&&fluid)fail(shot,'未入桶已有奶');
      if(fluid){
        const heights=[];
        for(let i=0;i<fluid.shape.P.length;i+=3)heights.push(from(fluid,fluid.shape.P.subarray(i,i+3))[2]);
        if(heights.length<4||Math.max(...heights)-Math.min(...heights)>1e-5)fail(shot,'量杯液面倾斜');
      }
      const drops=a.objects.filter(o=>o.key===(milk?'dropMilk':'nectar'));
      for(const d of drops){
        const mouth=from(left,[0,.441,0]);
        const miss=Math.hypot(d.at[0]-mouth[0],d.at[1]-mouth[1]);
        worst[verb]=Math.max(worst[verb],miss);
        if(miss>.035||d.at[2]<mouth[2]-.0001)fail(shot,{tag:'流束没对准瓶口',miss});
        ++outflow;
      }
      if(a.objects.some(o=>o.key===(milk?'filledMilk':'filledHoney')))++jar;
    }
  }
  if(brush&&hit.includes(0))fail(mark,{tag:'没有两次实际梳到羊毛',hit});
  if(!brush&&(!source||!outflow||!jar))fail(mark,{tag:'没有从容器里舀入，或没有实际装瓶',source,outflow,jar});
  part.post+=source;part.issued+=outflow;stats.issued+=outflow;
  if((index+1)%8===0)console.log(verb,index+1,stats.poses,stats.problems);
}
stats.drift=worst;
if(out){fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'palm.json'),JSON.stringify(stats,null,2));}
console.log(JSON.stringify(stats,null,2));
assert.equal(stats.problems,0,'乡间工位实际接触失败');
