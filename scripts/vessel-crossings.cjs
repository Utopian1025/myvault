// 逐面检查手和器具。双向用边检测对方三角面，只有端点接触时不记。
// 相邻关节共用的袖口和指缝也参与检查。器物按形状建一次树，不按动作预设握点。
'use strict';
const {box,tree,query}=require('./nearby-triangles.cjs');
const {regions,local}=require('./contact-surface.cjs');
const cutters=new WeakMap(),patterns=new WeakMap();
function cutting(shape){
  if(cutters.has(shape))return cutters.get(shape);
  const {P,I}=shape,items=[];
  const points=Array.from({length:P.length/3},(_,i)=>[P[i*3],P[i*3+1],P[i*3+2]]);
  for(let j=0;j<I.length;j+=3){
    const b=box(points[I[j]],points[I[j+1]],points[I[j+2]]);
    b.facet=j/3;items.push(b);
  }
  const root=tree(items);cutters.set(shape,root);return root;
}
function pattern(t){
  if(patterns.has(t))return patterns.get(t);
  const I=t.I,groups=regions(t).flat(),groupsAt=[],faces=[],verts=new Set();
  for(const g of groups)for(let j=g.begin/3;j<g.end/3;j++)groupsAt[j]=g;
  for(let j=0;j<I.length;j+=3){
    const a=I[j],b=I[j+1],c=I[j+2],part=groupsAt[a]||groupsAt[b]||groupsAt[c];
    if(!part)continue;
    faces.push({a,b,c,part,facet:j/3});verts.add(a);verts.add(b);verts.add(c);
  }
  const result={faces,verts:[...verts]};
  patterns.set(t,result);return result;
}
function crossing(mesh,object,home,primary){
  const root=cutting(object.shape),{verts,faces}=pattern(mesh.t),tf=local(object);
  const loc=[],cuts={};
  // 铰臂、液柱和伸缩托板只沿一根轴伸长。与 actorEquipment.put 逐轴对应。
  const sx=object.transform.sx??1,sz=object.transform.sz??1;
  for(const id of verts){
    const v=tf(mesh.P,id*3);v[0]/=sx;v[2]/=sz;
    loc[id]=v;
  }
  let face;
  const visit=q=>{
    const h=face.part;
    const ear=primary&&(home?q.X<-.548:q.x>.646);
    const k=h.sleeve?'袖':!primary?'器柄':ear?'杯耳':'杯身';
    const hit=cuts[k]||={count:0,last:-1,where:h.name+'@'+face.facet+'×'+q.facet};
    if(hit.last!==face.facet){hit.count++;hit.last=face.facet;}
  };
  for(face of faces){
    const {a,b,c}=face,x=loc[a],y=loc[b],z=loc[c];
    if(Math.max(x[0],y[0],z[0])<root.x||Math.min(x[0],y[0],z[0])>root.X||
        Math.max(x[1],y[1],z[1])<root.y||Math.min(x[1],y[1],z[1])>root.Y||
        Math.max(x[2],y[2],z[2])<root.z||Math.min(x[2],y[2],z[2])>root.Z)continue;
    query(root,box(x,y,z),visit);
  }
  return cuts;
}
// 以 b 的表面为静态树，a 的三角面逐个变换到 b 的原模空间。检测活动部件与固定台面、杯身和手把间的交叠。
function gearCrossing(a,b){
  const root=cutting(b.shape),tf=local(b),{P,I}=a.shape;
  const {r,k,sx=1,sz=1}=a.transform,scale=k*a.scale;
  const u=b.transform.sx??1,v=b.transform.sz??1,loc=[];
  let count=0,where='',first;
  for(let i=0;i<P.length;i+=3){
    const x=P[i]*sx,y=P[i+1],z=P[i+2]*sz;
    const p=tf([
      a.at[0]+(x*r[2]+y*r[5]+z*r[8])*scale,
      a.at[1]+(x*r[0]+y*r[3]+z*r[6])*scale,
      a.at[2]+(x*r[1]+y*r[4]+z*r[7])*scale
    ]);
    p[0]/=u;p[2]/=v;loc.push(p);
  }
  const collect=q=>{if(!count++)where=first/3+'×'+q.facet;};
  for(first=0;first<I.length;first+=3){
    const x=loc[I[first]],y=loc[I[first+1]],z=loc[I[first+2]];
    if(Math.max(x[0],y[0],z[0])<root.x||Math.min(x[0],y[0],z[0])>root.X||
       Math.max(x[1],y[1],z[1])<root.y||Math.min(x[1],y[1],z[1])>root.Y||
       Math.max(x[2],y[2],z[2])<root.z||Math.min(x[2],y[2],z[2])>root.Z)continue;
    query(root,box(x,y,z),collect);
  }
  return {count,where};
}
module.exports={crossing,gearCrossing};
