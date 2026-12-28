// node scripts/test-castle-sink.cjs --species=cat,dragon --pair --strict
// 仅在隔离世界中检验厨房水槽、人物和壶杯的真实网格。角色使用实际的 142 取水站位。
'use strict';
require('node:os').setPriority(16);
const assert=require('node:assert/strict');
const {tree,box,query}=require('./nearby-triangles.cjs');
const {R,P,F,M,castle,names,clean,placement,render}=require('./castle-seat-fixture.cjs');
const sink=F.FIX.find(f=>f.id===142),pr=placement(sink);
assert.equal(pr.do,'drink');
const [u,v,lv]=pr.at,z=F.Z[lv],[,x,y]=sink.ob[1];
const mesh=F.build({season:'summer',snow:false,t:1,water:1,furn:castle.econ.layout});
const p=mesh.p,vtx=i=>[p[i],p[i+1],p[i+2]],mine=[],room=[];
for(let j=0;j<p.length;j+=9){
  if(Math.abs(p[j]-x)>3||Math.abs(p[j+1]-y)>3||p[j+2]<z-.1||p[j+2]>z+6)continue;
  const t=box(vtx(j),vtx(j+3),vtx(j+6));
  if(t.Z<=z+.17)continue;
  const id=mesh.m[j/3]>>5; t.id=id;t.mat=mesh.m[j/3]&31;
  if(id===142)mine.push(t);else room.push(t);
}
const shell=tree(room);
assert(mine.length>400&&room.length>200);
const wall={};
for(const t of mine)query(shell,t,o=>{wall[o.id]=(wall[o.id]||0)+1});
const total={wall,faces:mine.length,world:room.length,tests:0,touches:0,origin:0,grips:0,gap:0,poses:{},parts:{}};
const scan=require('./castle-turn-clearance.cjs')(mesh,M,x,y,z);
for(const name of names){
  const yaw=Math.atan2(y-v,x-u),fixture={at:[u,v,lv],floor:z};
  const {fp}=render(fixture,name,{part:'stand',yaw,t:0});
  const actor=R.make(fp,{t:1.34},{snap:true});
  assert(P.HEARTH.start(fp,{k:'prop',pr},{yaw,pitch:fp.pitch,eye:actor.eyeWorld}));
  assert.equal(fp.hearth.kind,'drink');
  const dense=process.argv.includes('--dense');
  const sequence=[['cup',.6,0],['pour',1.961,3],['drink',.971,3],['sip',1.336,3]];
  if(process.argv.includes('--sips'))sequence.push(['sip',1.336,2],['sip',1.336,1]);
  for(const [state,duration,full] of sequence){
    const steps=dense?24:5;
    for(let i=0;i<=steps;i++){
      const time=duration*i/steps;
      const h=fp.hearth;
      const contact=state==='sip'&&time>=.69;
      Object.assign(h,{state,time,t:time+1,contact,liquid:state==='pour'?Math.min(3,time*2):full-(contact?1-Math.exp(-13*(time-.69)):0),
        amount:full-Number(contact),pouredAt:state==='drink'?1:0});
      const a=R.make(fp,{t:h.t+3},{snap:true});
      assert(h.rim&&a.objects.length&&a.targets?.some(Boolean),'没有手和杯沿');
      const m=process.argv.includes('--pair')?R.pair(a,false):R.draw(a,false,false);
      for(const [j,c] of (a.contact||[]).entries())if(c!=null&&a.applied[j]>.999){
        total.grips++;total.gap=Math.max(total.gap,c);
      }
      const f=a.frame.origin;
      total.origin=Math.max(total.origin,Math.hypot(f[0]-u,f[1]-v,f[2]-z));
      const hits=scan(m,a,f)(f,1,0).hits;
      total.tests++;
      const keys=Object.keys(hits);
      if(!keys.length)continue;
      total.touches++;
      for(const key of keys)total.parts[key]=(total.parts[key]||0)+1;
      const id=name+'-'+state+'-'+full;
      total.poses[id]=(total.poses[id]||0)+1;
      if(process.argv.includes('--detail')&&total.poses[id]===1)console.log(clean({name,state,time,hits}));
    }
  }
}
console.log(clean(total));
if(process.argv.includes('--strict')&&(Object.keys(wall).length||total.touches||total.origin>1e-5||
   total.grips<total.tests||total.gap>1e-4))process.exitCode=1;
