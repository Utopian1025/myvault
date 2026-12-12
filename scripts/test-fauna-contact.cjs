// node scripts/test-fauna-contact.cjs
// 用游戏模板、场景单位和按索引提交入口验收斜坡上的足、掌、鳍与低垂的尾尖。
// 斜坡由不同倾角的相邻三角形组成。足底的期望值直接来自平地姿势和三角面重心坐标。
const assert=require('node:assert/strict');
const {models}=require('./test-fauna-turns.cjs');
const {PET3DM,Pet,SPECIES,HOME_PETS}=models();
const cell=(x,y)=>1.63+.051*x-.034*y+.109*Math.cos(x*.57)*Math.sin(y*.524);
function level(x,y){
  const u=Math.floor(x),v=Math.floor(y),s=x-u,t=y-v;
  const h0=cell(u,v),h1=cell(u+1,v+1);
  return s>=t?(1-s)*h0+(s-t)*cell(u+1,v)+t*h1:(1-t)*h0+(t-s)*cell(u,v+1)+s*h1;
}
let calls=0;
function groundAt(x,y){calls++;return cell(x,y);}
const targets=Object.keys(PET3DM.SP).filter(id=>!PET3DM.SP[id].aqua);
assert.equal(targets.length,40);
const report={species:targets.length,poses:0,comparisons:0,rms:0,worst:0,normal:0,calls:0,support:0,indexed:0,rows:[]};
const timing=[];
report.parityVertices=0;
function place(p,u,v,yaw,height,ground,copy=true){
  const z=level(u,v);
  let mesh;
  const m={m:[],pick:3,capturePet(t,P,N,pick){
    assert.equal(pick,96);
    mesh=copy?{P:P.slice(0,t.P.length),N:N.slice(0,t.P.length),I:t.I,C:t.C,M:t.M}:true;
    return true;
  }};
  p.groundAt=ground;
  PET3DM.put(m,p,u,v,z,yaw,height);
  assert(mesh,p.d.species+' 索引提交失败');
  return mesh;
}
// 同一位置与时间走一次无索引路径。逐项比对拾取编号、材质、边界、颜色、法线及坐标。
function checkPacked(p,u,v,yaw,height,real){
  const m={m:[11],w:[22],c:[33,44,55],n:[66,77,88],p:[99,110,121],pick:3};
  PET3DM.put(m,p,u,v,level(u,v),yaw,height);
  const {I,M,P,N,C}=real;
  assert.equal(m.m.length,I.length+1);
  assert.equal(m.p.length,3*(I.length+1));
  assert.deepEqual([m.m[0],m.w[0],m.c[2],m.n[2],m.p[2]],[11,22,55,88,121]);
  for(let i=0;i<I.length;i++){
    const j=I[i]*3,k=(i+1)*3;
    if(m.m[i+1]!==M[(i/3)|0]+96||m.w[i+1]!==-1)throw Error(p.d.species+' 材质或拾取编号改变');
    for(let n=0;n<3;n++){
      if(m.p[k+n]!==P[j+n]||m.n[k+n]!==N[j+n]||m.c[k+n]!==C[j+n])throw Error(p.d.species+' 顶点展开差异 '+i);
    }
  }
  report.parityVertices+=I.length;
}
for(const name of [...targets,'deer.buck','cow.jersey','penguin.fluffy','seal.pup']){
  const [id,key]=name.split('.');
  const pet=Pet.create(id,key||SPECIES[id].coats[0],'斜坡检查',{shiny:false});
  pet.iw={d:0};
  pet.wild=true;
  const height=HOME_PETS.height(pet);
  const stats={name,height,vertices:0,contacts:0,restGap:1e3,worst:0};
  for(const anim of ['idle','walk'])for(let i=0;i<6;i++){
    const u=19.617+i*.1121,v=23.09-i*.2147,yaw=i*.9-.684;
    pet.t=.111+i*.067;
    pet.iw.d=i*.099;
    pet.anim=anim;
    const flat=place(pet,u,v,yaw,height);
    calls=0;
    const real=place(pet,u,v,yaw,height,groundAt);
    const z=level(u,v);
    assert.equal(real.I.length,flat.I.length);
    assert.equal(real.I,flat.I,name+' 取地后不应改变动作模板');
    stats.vertices=Math.max(stats.vertices,real.I.length);
    report.calls=Math.max(calls,report.calls);
    report.poses++;
    let contact=1e3;
    for(let j=0;j<real.P.length;j+=3){
      const x=real.P[j],y=real.P[j+1],h=real.P[j+2];
      const nx=real.N[j],ny=real.N[j+1],nz=real.N[j+2];
      const normal=Math.abs(Math.hypot(nx,ny,nz)-1);
      report.normal=Math.max(report.normal,normal);
      assert(Number.isFinite(h)&&normal<.002,name+' 坐标或法线异常');
      contact=Math.min(contact,h-level(x,y));
      if(flat.P[j+2]-z>.012)continue;
      const delta=Math.abs(h-level(x,y)-(flat.P[j+2]-z));
      report.worst=Math.max(report.worst,delta);
      report.rms+=delta*delta;
      stats.worst=Math.max(stats.worst,delta);
      stats.contacts++;
      report.comparisons++;
    }
    if(anim==='idle')stats.restGap=Math.min(stats.restGap,contact);
    assert(contact>-.118,name+' 摄影台下方有模型 '+contact);
    if(i===3){
      checkPacked(pet,u,v,yaw,height,real);
      const then=performance.now();
      for(let k=0;k<5;k++)place(pet,u,v,yaw,height,groundAt,false);
      timing.push((performance.now()-then)/5);
    }
  }
  if(PET3DM.SP[id].plan==='quad'){
    pet.anim='walk';pet.iw.d=.042;pet.t=.021;
    const first=place(pet,9.355,14.461,0,height,groundAt);
    pet.iw.d+=.01;pet.t+=.013;
    const next=place(pet,9.365,14.461,0,height,groundAt);
    let support=0;
    for(let j=0;j<first.P.length;j+=3){
      const x=first.P[j],y=first.P[j+1],h=first.P[j+2];
      if(Math.abs(h-level(x,y))>.007)continue;
      if(Math.abs(next.P[j]-x)<.00001&&Math.abs(next.P[j+1]-y)<.0001&&Math.abs(next.P[j+2]-h)<.0001)support++;
    }
    stats.support=support;
    if(support)report.support++;
  }
  report.indexed+=stats.vertices;
  report.rows.push(stats);
}
report.rms=Math.sqrt(report.rms/report.comparisons);
timing.sort((a,b)=>a-b);
report.cpuMs={median:timing[Math.floor(.5*timing.length)],p95:timing[Math.floor(.95*timing.length)]};
console.log(JSON.stringify(report,null,2));
assert.equal(report.support,27,'四足及两种额外花色应都有承重足');
assert(report.worst<.0001,'坡面贴合误差超出范围');
assert(report.comparisons>10000);
assert(report.rows.every(r=>r.restGap<.03),'站姿离地');
