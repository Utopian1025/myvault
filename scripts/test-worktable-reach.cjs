// 用实际工坊手艺和动作求解检查保持接触的整段。地面与落脚点的可达性由实走另验。
'use strict';
const fs=require('fs'),path=require('path');
const [out,list='cat',ids='farm,garden,orchard,pasture,coffee',samples='19']=process.argv.slice(2);
const {ctx,P,A,M,pet,load}=require('./shared-pose-fixture.cjs')();
const K=2.83/1.155;
let time=1e4;
ctx.performance={now:()=>time};
P.econ.E=()=>({});
load('fieldwork');load('cottages');load('wildlands3d');load('gateCrown3d');load('dest3d');
const shop=P.COTTAGES;
let count=0;
const data=[],issues=[];
for(const sp of (list==='all'?Object.keys(P.SPECIES):list.split(','))){
 const who=pet(sp);
 for(const id of ids.split(',')){
  const {u,v}=P.DEST.landmark(id),pt={u,v,z:P.DEST.workroom(id).b[2]};
  // 工坊地基与角色鞋底高度不同。脚印来自 test-bench-step 的实际表面采样。
  const ground=id==='orchard'?.75:1;
  const table=[];
  for(let index=0;index<3;index++){
    const at=shop.stance(id);
    const fp={p:who,q:{...at,z:ground,lv:1},keys:new Set(),yaw:0,pitch:0};
    const sample=()=>{
      const pose={t:time/1000,kind:'hand',action:'hand',walk:0,ph:0,dur:0,dt:1/30,el:0,moving:false,walking:false};
      const m=new M.Mesh();
      shop.motion(m,id,time*.001,pt,{player:fp.q},P.DEST.PK.lmk);
      const actor=fp._hero=A.make(fp,pose,id,{swimEye:.75});
      fp.eyeH=actor.eyeWorld[2]-ground;
      return actor;
    };
    const face=()=>Object.assign(fp,shop.benchFacing(id,fp,true));
    face();sample();time+=800;sample();face();
    const lesson=shop.observe(id);
    const slot={id,sp,index,max:[0,0],count:[0,0],bad:0,peak:null};
    for(let j=1;j<+samples;j++){
       time=lesson.t+1641*j/(+samples);
       const a=sample(),f=a.frame,g=shop.grasp(id,fp.q);
       count++;
       if(!a.bench||a.bench.up<.9||!g){issues.push([sp,id,index,j,'没有站稳或失去目标']);continue;}
       for(let i=0;i<2;i++){
         const hold=g[i?'r':'l'];if(hold<.72)continue;
         const raw=g[i?'right':'left'];
         if(!raw)continue;
         const pos=P.EQUIPMENT.world(f,f.fore[i]);
         const diff=a.targets?.[i]?P.EQUIPMENT.size(P.EQUIPMENT.minus(f.fore[i],a.targets[i])):999;
         const delta=Math.hypot(...raw.map((v,k)=>(pos[k]-v)*(k===2?1:K)));
         const gap=hold>.981?delta:diff;
         slot.count[i]++;
         slot.max[i]=Math.max(slot.max[i],gap);
         if(!slot.peak||gap>slot.peak.gap)slot.peak={gap,i,hold,j,pos,raw,origin:f.origin,shoulders:f.shoulders,reach:f.reach,fore:f.fore};
         if(gap>.135)slot.bad++;
       }
    }
    if(slot.bad||!slot.count.some(Boolean))issues.push([sp,id,index,slot.bad,slot.max]);
    table.push(slot.max.map(x=>+x.toFixed(3)));
    data.push(slot);time+=3500;
  }
  console.log(sp,id,JSON.stringify(table));
 }
}
if(out){fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'hands.json'),JSON.stringify({count,issues,data},null,1));}
console.log(count,'姿势',issues.length,'处未通过',JSON.stringify(issues.slice(0,3)));
if(issues.length)process.exitCode=1;
