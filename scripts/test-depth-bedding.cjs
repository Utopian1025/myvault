// node --expose-gc scripts/test-depth-bedding.cjs OUT [hearth,wind|all] [--before=旧版depthRelief.js]
// 从已交给渲染器的立壁三角形量，不用生成法线时的局部切线变量。地形、触面和灯位可和旧版逐字节对照。
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {createHash}=require('node:crypto');
const {P,load}=require('./inspect-traveler.cjs')();
for(const k of ['fort_city','botany','depthLand','depthRelief','depthAir'])load(k);
const out=process.argv[2],ids=(process.argv[3]||'all').split(','),D=P.DEPTH_LAND;
const before=process.argv.find(t=>t.startsWith('--before='))?.slice(9);
const {K}=D,{min,max,hypot,abs}=Math;
function digest(mesh,L){
  const sum=createHash('sha256');
  const chunk=new Float64Array(8192);
  for(const field of [mesh.p,mesh.m,mesh.w,L.wallRibs.points]){
    sum.update(String(field.length)+'-');
    for(let i=0;i<field.length;i+=chunk.length){
      const n=min(field.length-i,chunk.length);
      for(let j=0;j<n;j++)chunk[j]=field[i+j];
      sum.update(new Uint8Array(chunk.buffer,0,n*8));
    }
  }
  sum.update(JSON.stringify([L.solids,L.marks]));
  return sum.digest('hex');
}
function measure(code,key){
  const marker='const f=along(a),g=along(b);',sections=[];
  const mod={...P,geometryModules:{}};
  assert(code.includes(marker));
  new Function('window','sections',code.replace(marker,marker+'sections.push([m.p.length,f.length]);'))({PP:mod},sections);
  const L=D.level(key),mesh=new P.g3.Mesh();
  mod.DEPTH_ART.build(mesh,L);
  const {p,n}=mesh,{row,points}=L.wallRibs;
  assert.equal(sections.length,points.length/row);
  const r={sections:sections.length,triangles:mesh.m.length/3,probes:0,thin:0,flipped:0,
           worst:0,over45:0,unit:0,meanSlope:0,meanError:0,tall:0,spots:[],hash:digest(mesh,L)};
  // 每层的另两点分别是下端左右和上一排右上角。末排无下一层，取末面实际顶点。
  for(const [a,h] of sections){
    assert.equal(6*h,row);
    for(const side of [0,1]){
      const at=i=>a+(i<h-1?18*i+3*side:18*(h-2)+(side?6:15));
      for(let i=0;i<h;i++){
        const j=at(i),l=at(max(0,i-1)),u=at(min(h-1,i+1));
        const x=p[u]-p[l],y=p[u+1]-p[l+1],z=(p[u+2]-p[l+2])/K;
        const length=hypot(x,y,z),normal=hypot(n[j],n[j+1],n[j+2]);
        assert(Number.isFinite(length+normal));
        r.unit=max(r.unit,abs(normal-1));
        if(z<-.021)r.flipped++;
        if(z<.326){r.thin++;continue;}
        const e=abs(x*n[j]+y*n[j+1]+z*n[j+2])/length;
        r.probes++;r.worst=max(r.worst,e);r.meanError+=e;
        r.meanSlope+=hypot(x,y)/length;
        if(e>.70711){r.over45++;if(r.spots.length<3)r.spots.push([j/3,...p.slice(j,j+3),e]);}
        if(z>4)r.tall++;
      }
    }
  }
  assert(r.probes>500);r.meanError/=r.probes;r.meanSlope/=r.probes;
  return r;
}
fs.mkdirSync(out,{recursive:true});
const base=before&&fs.readFileSync(before,'utf8');
const source=fs.readFileSync(path.resolve(__dirname,'../renderer/js/depthRelief.js'),'utf8');
for(const k of (ids[0]==='all'?D.order:ids)){
  const name=D.level(k).id;
  const old=base?measure(base,k):null;global.gc?.();
  const now=measure(source,k);global.gc?.();
  fs.writeFileSync(path.join(out,name+'.json'),JSON.stringify({old,now},null,2));
  console.log(name,now.sections,now.probes,old?.meanError?.toFixed(5),now.meanError.toFixed(5),now.over45,now.flipped);
  assert(now.unit<1e-5,'非单位法线 '+name);
  if(old){
    assert.equal(old.hash,now.hash,'实际顶点、标记、材料编号或碰撞位置改变 '+name);
    assert(now.meanError<old.meanError,'平均垂直切线偏离没有改善 '+name);
    assert.equal(now.flipped,old.flipped);
  }
}
