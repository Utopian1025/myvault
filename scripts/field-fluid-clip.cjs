// 提水入桶。把已经蒙皮并装配的水柱和幼鱼实面逆变换至手中容器，检查全部木板、箍圈、壶肩和耳把。
// 倒出时水会沿壶嘴、桶缘接触，留给端点连续性和落点检查，不计为进水中穿壁。
'use strict';
const assert=require('node:assert/strict');
const {box,tree,query}=require('./nearby-triangles.cjs');
const solids=new WeakMap();
function triangles(shape,project,emit){
  const {P,I}=shape,pts=[];
  for(let j=0;j<P.length;j+=3)pts.push(project(P[j],P[j+1],P[j+2]));
  for(let j=0;j<I.length;j+=3)emit(box(pts[I[j]],pts[I[j+1]],pts[I[j+2]]));
}
const mapped=({shape})=>{
  if(!solids.has(shape)){
    const faces=[];
    triangles(shape,(x,y,z)=>[x,y,z],q=>faces.push(q));
    solids.set(shape,tree(faces));
  }
  return solids.get(shape);
};
function transfer(vessel,obj){
  const {k,r:V}=vessel.transform,{k:q,r:R,sx=1,sz=1}=obj.transform;
  const inv=1/(vessel.scale*k),s=obj.scale*q;
  const dx=obj.at[1]-vessel.at[1],dy=obj.at[2]-vessel.at[2],dz=obj.at[0]-vessel.at[0];
  return (x,y,z)=>{
    x*=sx;z*=sz;
    const a=(dx+s*(R[0]*x+R[3]*y+R[6]*z))*inv,b=(dy+s*(R[1]*x+R[4]*y+R[7]*z))*inv;
    const c=(dz+s*(R[2]*x+R[5]*y+R[8]*z))*inv;
    return [V[0]*a+V[1]*b+V[2]*c,V[3]*a+V[4]*b+V[5]*c,V[6]*a+V[7]*b+V[8]*c];
  };
}
function inspect(actor,mode,row,when){
  if(!mode.fill||!mode.moving)return;
  const vessel=actor.objects.find(o=>o.key==='dryPail'||o.key==='dryJug');
  if(!vessel)return;
  const parts=actor.objects.filter(o=>o.key==='fieldSpring'||o.key==='fieldFry');
  if(!parts.length)return;
  const stats=row.rim??={frames:0,water:0,fish:0,faces:0,crossed:0};
  assert((vessel.transform.sx??1)===1&&(vessel.transform.sz??1)===1);
  const limit=mapped(vessel);
  stats.frames++;
  let index=0,failed=false;
  for(const part of parts){
    const coord=transfer(vessel,part);
    const fish=part.key==='fieldFry',tag=fish?'fish':'water';
    stats[tag]++;
    triangles(part.shape,coord,blade=>{
      stats.faces++;
      query(limit,blade,wall=>{
        failed=true;
        if(!stats[part.key])stats[part.key]={when,index,wall:wall.a,at:blade.a};
      });
    });
    index++;
  }
  if(failed)stats.crossed++;
}
module.exports={inspect,transfer};
