// node scripts/test-companion-clearance.cjs OUT 伙伴实机 [同位场景] [--grass] [--report]
// 伙伴和房屋、家具逐面测试，灯和树分材质计数。脚下 .35 高度以内的地面由 test-companion-floor 单独检验。
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {box,tree,query}=require('./nearby-triangles.cjs');
const [out,source,world=source]=process.argv.slice(2).filter(a=>!a.startsWith('--'));
assert(out&&world);fs.mkdirSync(out,{recursive:true});
const r=require(path.resolve(source,'pat.json')),home=r.start.pet;
const f=require(path.resolve(world,'pat.json')).start.pet;
assert(Math.hypot(home.u-f.u,home.v-f.v,home.z-f.z)<.001,'不是同一落脚点');
const data=fs.readFileSync(path.resolve(world,'near.bin')),table=new Float32Array(data.buffer,data.byteOffset,data.byteLength/4);
const mat=require(path.resolve(world,'near.json'));
const names=Object.fromEntries(Object.entries(mat).map(([k,v])=>[v,k]));
// 不加 --grass 时测试收录的原始面。加上后只对正式材质编号的草调用着色器的 CPU 对照公式。
const shaped=process.argv.includes('--grass'),grass=shaped&&require('./isolated-castle.cjs')().P.g3;
const streamW=shaped&&fs.readFileSync(path.resolve(world,'nearW.bin'));
const W=shaped&&new Float32Array(streamW.buffer,streamW.byteOffset,streamW.byteLength/4);
if(shaped){
  assert.equal(W.length,table.length/11*3,'缺少与场景逐顶点对应的风权重');
  assert.equal(typeof grass.bentGrass,'function','未使用正式草面形变');
}
const active=x=>(x>=12&&x<13)||(x>=524288&&x<1048576);
const list=[],growth=[],coords=(p,i)=>[p[i],p[i+1],p[i+2]];
for(let j=0;j<table.length;j+=11){
  const F=box(coords(table,j+2),coords(table,j+5),coords(table,j+8));
  if(F.Z<home.z+.35||F.z>home.z+r.start.reading.draw.height+.54||F.x>home.u+4||F.y>home.v+4)continue;
  F.key=table[j]>>5;F.material=names[table[j]%32]??table[j]%32;F.id=table[j+1];
  if(shaped&&table[j]%32===mat.leaf){
    const n=j/11*3,weights=W.slice(n,n+3);
    if(weights.some(active)){
      growth.push({...F,weights});
      continue;
    }
  }
  list.push(F);
}
assert(list.length>20);
const root=tree(list),stream=fs.readFileSync(path.resolve(source,'pose.bin'));
function packet(type,id){
  const [offset,n]=r.offsets[id];
  return new type(stream.buffer,stream.byteOffset+offset,n);
}
const walk=(r.walk?.legs||[]).flatMap(leg=>leg.poses);
const frames=[],issues={};
let eyeGap=Infinity,heroGap=Infinity,moved=0,feet=0;
for(const record of [r.start.reading,...(r.idle||[]),...r.frames,...(r.depart||[]),...walk]){
  const {position:q,draw}=record;
  assert(Math.hypot(home.u-q.u,home.v-q.v)<2.86&&q.lv===home.lv);
  const I=packet(Uint32Array,record.index),v=packet(Float32Array,record.buffer),hits={};
  const point=j=>coords(v,3*I[j]);
  let bent;
  if(shaped){
    const {wind,time,soles}=record;
    assert(Number.isFinite(wind)&&Number.isFinite(time)&&Array.isArray(soles),'这帧缺少眼位时钟和脚掌');
    feet+=soles.length;
    const plants=[];
    for(const g of growth){
      const P=[g.a,g.b,g.c].map((p,i)=>{
        const w=g.weights[i];
        if(!active(w))return p;
        const d=grass.bentGrass([...p],w,soles,wind,time);
        assert(d.every(Number.isFinite),'非有限草尖');
        if(Math.abs(d[2]-p[2])>.001)moved++;
        return d;
      });
      const F=box(...P);
      F.id=g.id;F.material=g.material;F.key=g.key;plants.push(F);
    }
    if(plants.length)bent=tree(plants);
  }
  // 视线来自真实第一人称眼位，鼻、耳、浮毛要和眼位保持距离。另量角色脚下垂线上最近的顶点。
  const eye=record.eye;
  let face=Infinity,body=Infinity;
  for(let k=0;k<v.length;k+=3){
    const x=v[k],y=v[k+1],z=v[k+2];
    face=Math.min(face,Math.hypot(x-eye[0],y-eye[1],(z-eye[2])*1.155/2.83));
    if(z>=r.start.q.z&&z<=eye[2]+.91)body=Math.min(body,Math.hypot(x-r.start.q.u,y-r.start.q.v));
  }
  eyeGap=Math.min(eyeGap,face);heroGap=Math.min(heroGap,body);
  let bounds=[Infinity,-Infinity,Infinity,-Infinity];
  for(let k=0;k<I.length;k+=3){
    const A=point(k),B=point(k+1),C=point(k+2);
    if(Math.max(A[2],B[2],C[2])<q.z+.35)continue;
    const x=A[0]-q.u,y=A[1]-q.v,a=draw.yaw;
    const d=x*Math.cos(a)+y*Math.sin(a),side=-x*Math.sin(a)+y*Math.cos(a);
    bounds=[Math.min(bounds[0],d),Math.max(bounds[1],d),Math.min(bounds[2],side),Math.max(bounds[3],side)];
    const tile=box(A,B,C),visit=w=>{
      const id=w.material+'-'+w.key;
      const sample=hits[id]??={count:0,first:A,at:[d,side],tri:k/3,house:w.id};
      sample.count++;issues[id]=(issues[id]||0)+1;
    };
    query(root,tile,visit);
    if(bent)query(bent,tile,visit);
  }
  frames.push({t:record.t,q,yaw:draw.yaw,bounds,hits,face,body});
}
const result={sp:r.sp,faces:list.length+growth.length,grass:growth.length,moved,feet,poses:frames.length,issues,eyeGap,heroGap,frames};
fs.writeFileSync(path.join(out,'clearance.json'),JSON.stringify(result,null,2));
console.log(JSON.stringify({...result,frames:undefined,first:frames.find(r=>Object.keys(r.hits).length)||frames[0]}));
if(!process.argv.includes('--report')){
  if(shaped)assert(growth.length&&moved&&feet,'没有采集到真实脚掌及受压草面');
  assert(!Object.keys(issues).length,'场景和伙伴接触');
  assert(eyeGap>.31&&heroGap>.33,'贴近玩家身体或眼位');
}
