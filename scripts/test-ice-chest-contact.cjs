// node scripts/test-ice-chest-contact.cjs [输出目录] [all|cat,chick,…] [行程片数]
// 直接从工作台网格和角色皮肤读三角形，剔除需要触碰的手柄、铰链和曲柄。
// 验收的是可见右爪、前臂和大臂与转动的木盖、静态箱板的相交，不以屏幕重叠代替三维穿透。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),vm=require('node:vm');
const {ctx,P,A,pet,load}=require('./shared-pose-fixture.cjs')();
const [out='',names='cat,chick,polarbear',count='61']=process.argv.slice(2);
const species=names==='all'?Object.keys(P.SPECIES):names.split(',');
const sectors=+count,K=2.83/1.155,id='antarctic';
let now=1000;
ctx.performance={now:()=>now};
const file=path.join(__dirname,'../renderer/js/wildlands3d.js');
const source=fs.readFileSync(file,'utf8').replace('  PP.WILDLANDS=Object.freeze(','  PP.chestQA={iceChest,polarTable,southChest};PP.WILDLANDS=Object.freeze(');
vm.runInContext(source,ctx,{filename:file});
load('fieldwork');load('gateCrown3d');load('dest3d');
const W=P.WILDLANDS,{iceChest,polarTable,southChest}=P.chestQA,D=P.DEST;
const {u,v}=D.landmark(id),z=D.workroom(id).b[2],q={...W.stance(id),z:1.25,lv:1};
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const minus=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const avg=a=>[0,1,2].map(i=>a.reduce((s,p)=>s+p[i],0)/a.length);
const unit=(x,y,z)=>{const d=Math.hypot(x,y,z);return d>1e-8?[x/d,y/d,z/d]:null;};
const margin=(f,v)=>f[3]-dot(f,v);
const epsilon=.0001;
function hull(triangles,name){
 const all=triangles.flat(),o=avg(all),planes=[];
 const low=[0,1,2].map(i=>Math.min(...all.map(p=>p[i]))),high=[0,1,2].map(i=>Math.max(...all.map(p=>p[i])));
 for(const [a,b,c] of triangles){
  const [x,y,z]=minus(b,a),[l,m,n]=minus(c,a);
  let dv=unit(y*n-z*m,z*l-x*n,x*m-y*l);
  if(!dv)continue;
  if(dot(dv,minus(o,a))>0)dv=dv.map(v=>-v);
  if(planes.some(f=>dot(dv,f)>.9999999))continue;
  const f=[...dv,dot(dv,a)];
  assert(all.every(p=>margin(f,p)>-epsilon),'需要凸分解 '+name);
  planes.push(f);
 }
 assert(planes.length>=5);
 return {planes,low,high,name};
}
function fromMesh(m,select){
 const tri=[];
 for(let i=0;i<m.p.length;i+=9){
   const p=[i,i+3,i+6].map(k=>[m.p[k]*K,m.p[k+1]*K,m.p[k+2]]);
   if(!select||select(p))tri.push(p);
 }
 return tri;
}
function panels(){
 const m=new P.g3.Mesh(),box=m.box.bind(m),parts=[];
 m.box=(...a)=>{
  const [x,y,h,X,Y,H]=a;
  if(x>.5&&X<1.52&&h>3.74&&H<4.55&&x<X&&y<Y&&h<H){
    const panel=new P.g3.Mesh();panel.box(...a);
    parts.push(hull(fromMesh(panel),'panel'+parts.length));
  }
  return box(...a);
 };
 polarTable(m,true,D.PK);
 assert(parts.length>=5);
 return parts;
}
function lid(){
 const m=new P.g3.Mesh();iceChest(m,{}, {},false);
 // 盖面和侧板的三角形顶点均在两端面；中间两道捆带、铜铰和曲柄单独建模。
 const tri=fromMesh(m,p=>p.every(v=>[southChest.left,southChest.right].some(x=>Math.abs(v[0]-K*x)<epsilon)));
 assert.equal(tri.length,4*southChest.steps+2);
 return hull(tri,'lid');
}
function clip(shape,a,b,c){
 for(let i=0;i<3;i++){
  if(Math.min(a[i],b[i],c[i])>=shape.high[i]-epsilon||Math.max(a[i],b[i],c[i])<=shape.low[i]+epsilon)return 0;
 }
 let poly=[a,b,c];
 for(const f of shape.planes){
   const next=[];
   let p=poly.at(-1),h=margin(f,p)-epsilon;
   for(const v of poly){
     const d=margin(f,v)-epsilon;
     if((h>0)!==(d>0)){
        const u=h/(h-d);next.push([p[0]+u*(v[0]-p[0]),p[1]+u*(v[1]-p[1]),p[2]+u*(v[2]-p[2])]);
     }
     if(d>0)next.push(v);
     p=v;h=d;
   }
   poly=next;if(poly.length<3)return 0;
 }
 let lower=0;
 for(const p of [avg(poly),...poly]){
    let d=Infinity;
    for(const f of shape.planes)d=Math.min(d,margin(f,p));
    lower=Math.max(lower,d);
 }
 return lower;
}
const cache=new WeakMap();
function right(t){
 if(cache.has(t))return cache.get(t);
 const seen=new Set(),tri=[];
 for(let k=0;k<t.I.length;k+=3){
  const a=t.I[k],b=t.I[k+1],c=t.I[k+2],name=t.slots[t.muscle[a]];
  if(!/^(thumb|paw|arm|sleeve|finger)R/.test(name))continue;
  tri.push([a,b,c,name]);seen.add(a);seen.add(b);seen.add(c);
 }
 assert(tri.length>150);
 const data={tri,seen:[...seen]};cache.set(t,data);return data;
}
const fixed=panels(),covers=[],bad=[],rows=[];
let frames=0,tris=0,panelFrames=0,lidFrames=0,deepest=0;
for(const sp of species){
 const p=pet(sp);
 for(const wait of [0,719]){
   const fp={p,q:{...q},keys:new Set(),yaw:0,pitch:0};
   function calc(t){
    now=t;
    return fp._hero=A.make(fp,{t:t*.001,dt:0,kind:'hand',action:'hand',walk:0,ph:.376,dur:0,el:0,moving:false,walking:false},id);
   }
   W.faceBench(id,fp);const start=1200+wait;
   calc(1200);calc(start);W.observe(id,'icehouse');
   let peak=0,plate=0,when=0,hand,mark;
   for(let j=0;j<=sectors;j++){
    const phase=j/sectors,a=calc(start+2617*phase),f=a.frame,mesh=P.FOLK_BODY.clothPose(f);
    const cover=covers[j]||=lid();
    const {tri,seen}=right(mesh.t);
    const verts=[],co=Math.cos(f.yaw),si=Math.sin(f.yaw);
    for(const i of seen){
       const x=mesh.P[i*3],y=mesh.P[i*3+1];
       verts[i]=[(f.origin[0]-u)*K+co*x-si*y,(f.origin[1]-v)*K+si*x+co*y,f.origin[2]-z+mesh.P[i*3+2]];
    }
    let hit=0,wall=0,muscle;
    for(const [i,l,n,name] of tri){
      const A=verts[i],B=verts[l],C=verts[n],d=clip(cover,A,B,C);
      if(d>hit){hit=d;muscle=name;}
      for(const shape of fixed){
        const h=clip(shape,A,B,C);if(h>wall)wall=h;
      }
    }
    frames++;tris+=tri.length;
    if(hit){
      lidFrames++;
      if(hit>peak){peak=hit;when=phase;hand=muscle;mark=f.fore[1];}
    }
    if(wall)panelFrames++;
    if(hit||wall){bad.push([sp,wait,phase,hit,wall,muscle]);deepest=Math.max(deepest,hit,wall);}
    plate=Math.max(plate,wall);
   }
   rows.push({sp,wait,peak,plate,when,hand,mark});
 }
}
const stats={species:species.length,panels:fixed.length,sectors,frames,tris,lidFrames,panelFrames,deepest};
console.log(stats);console.log(rows.filter(r=>r.plate||r.peak).slice(0,4));
if(out){fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'chest.json'),JSON.stringify({stats,rows,bad}));}
if(bad.length)process.exitCode=1;
