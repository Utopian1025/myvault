// 与 test-castle-orbit.cjs 的 --body --solid-step=15 配合。
// 从角色当前蒙皮网格取样，按真实落脚点、退让量与转身角度变换顶点，并逐面核对门柱。
'use strict';
const {box,tree,query}=require('./nearby-triangles.cjs');
module.exports=function localSolids(world,materials,x,y,z){
  const surfaces=[],tags=Object.fromEntries(Object.entries(materials).map(([k,v])=>[v,k]));
  for(const m of [world,world.fitting?.mesh]){
    if(!m?.p)continue;
    const p=m.p,point=i=>[p[i],p[i+1],p[i+2]];
    for(let i=0;i<p.length;i+=9){
      if(Math.max(p[i],p[i+3],p[i+6])<x-4.3||Math.min(p[i],p[i+3],p[i+6])>x+4.3||
         Math.max(p[i+1],p[i+4],p[i+7])<y-4.3||Math.min(p[i+1],p[i+4],p[i+7])>y+4.3||
         Math.max(p[i+2],p[i+5],p[i+8])<z-.84||Math.min(p[i+2],p[i+5],p[i+8])>z+11)continue;
      const material=tags[m.m[i/3]&31];
      if(['glow','lake','water','pwater'].includes(material))continue;
      const t=box(point(i),point(i+3),point(i+6));
      t.material=material;t.id=m.m[i/3]>>5;t.index=i/9;
      surfaces.push(t);
    }
  }
  const root=tree(surfaces);
  const maybe=(t,x,y,z,X,Y,Z)=>{
    if(x>t.X||y>t.Y||z>t.Z||X<t.x||Y<t.y||Z<t.z)return false;
    if(t.items){
      for(const q of t.items)if(x<=q.X&&y<=q.Y&&z<=q.Z&&X>=q.x&&Y>=q.y&&Z>=q.z)return true;
      return false;
    }
    return maybe(t.left,x,y,z,X,Y,Z)||maybe(t.right,x,y,z,X,Y,Z);
  };
  return (mesh,actor,origin)=>{
    const scan=mesh.batches.map(b=>{
      const tag=b===mesh.head?'head':b===mesh.cloth?'body':b.t===actor.frame.face.tailMesh?.t?'tail':'tool';
      return {tag,t:b.t,initial:b.p.slice(),p:new Float32Array(b.p.length)};
    });
    return (foot,c,s)=>{
      const hits={},kinds={};
      let count=0;
      for(const {tag,t,initial:p,p:a} of scan){
        if(!t?.I)continue;
        let x=Infinity,y=Infinity,z=Infinity,X=-Infinity,Y=-Infinity,Z=-Infinity;
        for(let i=0;i<p.length;i+=3){
          const u=p[i]-origin[0],v=p[i+1]-origin[1];
          a[i]=foot[0]+u*c-v*s;a[i+1]=foot[1]+u*s+v*c;a[i+2]=foot[2]+p[i+2]-origin[2];
          x=Math.min(x,a[i]);X=Math.max(X,a[i]);y=Math.min(y,a[i+1]);Y=Math.max(Y,a[i+1]);
          z=Math.min(z,a[i+2]);Z=Math.max(Z,a[i+2]);
        }
        if(!maybe(root,x,y,Math.max(z,foot[2]+.16),X,Y,Z))continue;
        const point=i=>[a[i*3],a[i*3+1],a[i*3+2]],I=t.I;
        for(let i=0;i<I.length;i+=3){
          const tri=box(point(I[i]),point(I[i+1]),point(I[i+2]));
          if(tri.Z<foot[2]+.16)continue;
          query(root,tri,q=>{
            const limb=tag==='body'?t.slots[t.muscle[I[i]]]:tag;
            const id=limb+' '+q.id+'/'+q.material;
            const h=hits[id]??={n:0,index:q.index,low:[1e5,1e5,1e5],high:[-1e5,-1e5,-1e5]};
            h.n++;count++;kinds[tag]=(kinds[tag]||0)+1;
            for(let j=0;j<3;j++){
              const k='xyz'[j],t='XYZ'[j];
              h.low[j]=Math.min(h.low[j],Math.max(q[k],tri[k]));
              h.high[j]=Math.max(h.high[j],Math.min(q[t],tri[t]));
            }
          });
        }
      }
      return {count,kinds,hits};
    };
  };
};
