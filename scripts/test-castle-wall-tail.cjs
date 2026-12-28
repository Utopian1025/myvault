// node scripts/test-castle-wall-tail.cjs --species=cat,dragon --pair [--dense]
// 对比走廊和门柱旁的真实尾巴。尾根本就和躯干相接，另列与袖、手、脚、裙角的接触。
// 原地和迈步时各测一轮，不在存档里创建角色。
'use strict';
require('node:os').setPriority(16);
const {R,P,opt,clean}=require('./castle-seat-fixture.cjs');
const {box,tree,query}=require('./nearby-triangles.cjs');
const dense=process.argv.includes('--dense'),pair=process.argv.includes('--pair');
const names=opt('species')?opt('species').split(','):Object.keys(P.FOLK_RIG.wear);
const phases=dense?[0,.61,1.44,2.52,3.43,4.62,5.67]:[0,1.52,4.77];
const weights=dense?[0,.15,.26,.39,.525,.635,.751,.876,1]:[0,.33,.66,1];
const totals={all:names.length,poses:0,tail:0,clear:0,base:0,extra:0,radius:0,maxStep:0};
function trace(mesh,f){
  const batch=mesh.batches.find(b=>b.t===f.face.tailMesh?.t);
  if(!batch)return;
  let radius=0;
  const parts={},faces=[];
  const a=batch.p,idx=batch.t.I,pt=i=>[a[i*3],a[i*3+1],a[i*3+2]];
  for(let i=0;i<idx.length;i+=3){
    const b=box(pt(idx[i]),pt(idx[i+1]),pt(idx[i+2]));faces.push(b);
    for(const p of [b.a,b.b,b.c])radius=Math.max(radius,Math.hypot(p[0],p[1]));
  }
  const root=tree(faces);
  for(const b of [mesh.cloth,mesh.head]){
    const {p,t}=b,I=t.I,point=i=>[p[i*3],p[i*3+1],p[i*3+2]];
    for(let i=0;i<I.length;i+=3){
      const j=3*I[i],k=3*I[i+1],l=3*I[i+2];
      if(Math.min(p[j],p[k],p[l])>root.X||Math.max(p[j],p[k],p[l])<root.x||
        Math.min(p[j+1],p[k+1],p[l+1])>root.Y||Math.max(p[j+1],p[k+1],p[l+1])<root.y||
        Math.min(p[j+2],p[k+2],p[l+2])>root.Z||Math.max(p[j+2],p[k+2],p[l+2])<root.z)continue;
      const tag=b===mesh.head?'head':t.slots[t.muscle[I[i]]];
      if(/^(pelvis|chest|thigh)/.test(tag))continue;
      const tri=box(point(I[i]),point(I[i+1]),point(I[i+2]));
      query(root,tri,()=>{parts[tag]=(parts[tag]||0)+1;});
    }
  }
  return {radius,parts,p:a};
}
for(const sp of names){
  const animal=R.pet(sp);animal.action='fp';animal.anim='idle';animal.n={energy:70,thirst:60,fun:80};
  const item={sp,free:0,fold:0,extra:0,existing:{},new:{},examples:[],maxStep:0};
  for(const ph of phases){
    const moving=!!ph,fp={p:animal,q:{u:0,v:0,z:0,lv:1},yaw:0,pitch:-.321};
    const actor=R.make(fp,{t:1.34+ph,walking:moving,moving,ph,walk:moving?1:0},{snap:true}),f=actor.frame;
    let previous=null,base;
    for(const w of weights){
      f.headMove.roomFold=w;f.headMove.wallFold=w;f.headMove.hall=true;f.face=null;
      const mesh=pair?R.pair(actor,false):R.draw(actor,false,false);
      totals.poses++;
      const result=trace(mesh,f);
      if(!result)continue;
      totals.tail++;const {radius,parts,p}=result;
      if(previous)for(let j=0;j<p.length;j+=3)item.maxStep=Math.max(item.maxStep,
        Math.hypot(p[j]-previous[j],p[j+1]-previous[j+1],(p[j+2]-previous[j+2])*1.155/2.83));
      previous=p;
      if(!w){
        base=parts;item.free=Math.max(item.free,radius);
        if(Object.keys(parts).length)totals.base++;
        for(const k in parts)item.existing[k]=(item.existing[k]||0)+parts[k];
      }else if(w===1)item.fold=Math.max(item.fold,radius);
      if(!Object.keys(parts).length)totals.clear++;
      let bad=false;
      for(const k in parts){
        if(base?.[k]>=parts[k])continue;
        item.new[k]=(item.new[k]||0)+parts[k]-(base[k]||0);bad=true;
        if(item.examples.length<4)item.examples.push({ph,w,k,count:parts[k],base:base[k]||0});
      }
      if(bad){item.extra++;totals.extra++;}
    }
  }
  totals.radius=Math.max(totals.radius,item.fold);totals.maxStep=Math.max(totals.maxStep,item.maxStep);
  console.log(clean(item));
}
console.log(clean(totals));
if(process.argv.includes('--strict')&&totals.extra)process.exitCode=1;
