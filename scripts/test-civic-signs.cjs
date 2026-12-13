// 澄湾门楣视线。把真实 Blender 字面的三角形按面积采样，再把观察点与字面之间的树木投影回招牌。
// node scripts/test-civic-signs.cjs [参考版 metro3d.js]。提供早期文件时仅报告树木遮挡，不覆盖源码。
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const ctx=vm.createContext({window:{},performance,console,Math});
const P=require('./load-landscapes.cjs')(ctx);
if(process.argv[2])vm.runInContext(fs.readFileSync(process.argv[2],'utf8'),ctx,{filename:'metro3d-reference.js'});
const M=P.METRO3D,D=P.DEST;
const mesh=M.build({season:'spring'}),text=new P.g3.Mesh();
P.ATELIER.draw(text,'metroLettering',0,0,1.25);
const trees=[];
for(let i=0;i<mesh.m.length;i+=3){
  const id=(mesh.m[i]>>5)-D.PK.tree;
  if(id>=0&&id<D.trees('metro').length)trees.push(i*3);
}
assert(trees.length>1000);
const det=(p,q,r)=>(q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0]);
function inside(a,b,c,p){
  const u=det(a,b,p),v=det(b,c,p),w=det(c,a,p);
  return u>=0&&v>=0&&w>=0||u<=0&&v<=0&&w<=0;
}
function clip(points,y,sign){
  const next=[];
  for(let i=0;i<points.length;i++){
    const a=points[i],b=points[(i+1)%points.length];
    const left=(a[1]-y)*sign>0,right=(b[1]-y)*sign>0;
    if(left)next.push(a);
    if(left!==right){
      const k=(y-a[1])/(b[1]-a[1]);
      next.push([a[0]+(b[0]-a[0])*k,y,a[2]+(b[2]-a[2])*k]);
    }
  }
  return next;
}
const result=[];
for(const s of M.sites){
  const local=(v,i)=>{
    const x=v[i]-s.cx,y=v[i+1]-s.cy;
    return [s.dy*x-s.dx*y,s.dx*x+s.dy*y,v[i+2]-1.25];
  };
  const original=s.d+1.067,front=original-(s.signInset||0);
  const installed=new Set();
  const key=([x,y,z])=>[x.toFixed(4),z.toFixed(4)].join('/');
  for(let i=0;i<mesh.p.length;i+=3){
    const a=local(mesh.p,i);
    if(Math.abs(a[1]-front)<.006&&a[0]>=-1.5&&a[0]<=2.39)installed.add(key(a));
  }
  const glyph=[];
  for(let i=0;i<text.p.length;i+=9){
    const a=local(text.p,i),b=local(text.p,i+3),c=local(text.p,i+6);
    if(Math.abs(a[1]-original)>.006||a[0]<-1.5||a[0]>2.39)continue;
    for(const p of [a,b,c])assert(installed.has(key(p)),s.id+' 字面没有贴合门楣 '+p);
    glyph.push({pt:[(a[0]+b[0]+c[0])/3,(a[2]+b[2]+c[2])/3],
      weight:Math.abs(det([a[0],a[2]],[b[0],b[2]],[c[0],c[2]]))});
  }
  assert(glyph.length>100,s.id+' 没有采样到字形');
  const [x,y]=s.id==='garden'?[3.23,s.d+1.581]:[0,s.d+5.87];
  const shots=[-.22,0,.22];
  for(const shift of shots){
    const eye=[x+shift,y,7.2],p=s.pt(eye[0],eye[1]);
    assert.equal(M.room(p[0],p[1]),null);
    const occluders=[];
    for(const idx of trees){
      if(mesh.p[idx+2]<6&&mesh.p[idx+5]<6&&mesh.p[idx+8]<6)continue;
      const verts=[local(mesh.p,idx),local(mesh.p,idx+3),local(mesh.p,idx+6)];
      if(verts.every(a=>a[1]<=front)||verts.every(a=>a[1]>=eye[1]))continue;
      const poly=clip(clip(verts,front,1),eye[1]-.001,-1);
      const point=poly.map(a=>{
        const k=(eye[1]-front)/(eye[1]-a[1]);
        return [eye[0]+(a[0]-eye[0])*k,eye[2]+(a[2]-eye[2])*k];
      });
      if(point.every(a=>a[0]<-1.5)||point.every(a=>a[0]>2.39)||point.every(a=>a[1]<10.4)||point.every(a=>a[1]>12.41))continue;
      for(let j=2;j<point.length;j++)occluders.push([point[0],point[j-1],point[j]]);
    }
    let total=0,hidden=0;
    for(const {pt,weight} of glyph){
      total+=weight;
      if(occluders.some(([a,b,c])=>inside(a,b,c,pt)))hidden+=weight;
    }
    result.push({id:s.id,shift,triangles:glyph.length,occludedPct:Math.round(10000*hidden/total)/100});
  }
}
console.log(JSON.stringify({reference:!!process.argv[2],result}));
if(!process.argv[2])for(const r of result)assert(r.occludedPct<1.5,r.id+' 被树木遮挡：'+r.occludedPct+'%');
