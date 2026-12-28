// node scripts/test-tide-car-palms.cjs --all --samples=10 --strict [--bench]
// 读取最终软装表面，用重力方向的投影检验掌部距自己膝盖、衣摆或包的距离。
// 这是接触的近似量，不把袖筒与腰带的投影重叠当成穿透深度；车座实面另测。
'use strict';
require('node:os').setPriority(16);
const assert=require('node:assert/strict');
const {P,load,pet}=require('./shared-pose-fixture.cjs')();load('tideCar');
const T=P.TIDE_CAR;
const bench=process.argv.includes('--bench');
if(bench)for(const id of ['airways','tideway','tideStop'])load(id);
const gain=k=>process.argv.find(a=>a.startsWith('--'+k+'='))?.split('=')[1];
const sample=(gain('species')||'cat,chick,polarbear,dragon,albatross').split(',');
const values=process.argv.includes('--all')?Object.keys(P.FOLK_RIG.wear):sample;
const {min,max,floor,abs}=Math;
const round=(k,v)=>typeof v==='number'?+v.toFixed(5):v;
function touch(f){
  const {P:v,t:{I,slots,muscle}}=P.FOLK_BODY.clothPose(f);
  const names=Array.from(muscle,i=>slots[i]);
  const sides=['L','R'],r=[{},{}],cuts=new Map();
  function cell(x,y){return x*256+y;}
  for(let i=0;i<I.length;i+=3){
    const name=names[I[i]];
    if(!/^(pelvis|thigh|leg|bag|harness)/.test(name))continue;
    const a=3*I[i],b=3*I[i+1],c=3*I[i+2];
    const x=v[a],y=v[a+1],z=v[a+2],u=v[b]-x,w=v[b+1]-y,p=v[c]-x,q=v[c+1]-y,det=u*q-w*p;
    if(abs(det)<1e-8)continue;
    const A=floor(6*(x+min(u,p,0))),B=floor(6*(x+max(u,p,0)));
    if(B<2)continue;
    const C=floor(6*(y+min(w,q,0))),D=floor(6*(y+max(w,q,0)));
    const face={x,y,z,u,w,p,q,det,a:v[b+2]-z,b:v[c+2]-z,name};
    for(let h=A;h<=B;h++)for(let k=C;k<=D;k++){
      const l=cell(h,k);
      if(cuts.has(l))cuts.get(l).push(face);else cuts.set(l,[face]);
    }
  }
  for(let i=0;i<names.length;i++){
    const m=/^(finger|thumb|paw|sleeve)(L|R)/.exec(names[i]);
    if(!m)continue;
    const side=m[2]==='L'?0:1,type=m[1];
    const x=v[3*i],y=v[3*i+1],z=v[3*i+2];
    let d=5,kind='';
    for(const a of cuts.get(cell(floor(x*6),floor(y*6)))||[]){
      const u=x-a.x,w=y-a.y,s=(u*a.q-w*a.p)/a.det,t=(a.u*w-a.w*u)/a.det;
      if(s<0||s>1||t<0||s+t>1)continue;
      const gap=z-a.z-s*a.a-t*a.b;
      if(gap<d){d=gap;kind=a.name}
    }
    const data=r[side][type]||={d:10};
    if(d<data.d)Object.assign(data,{d,kind,part:names[i],p:[x,y,z]});
  }
  let palm=0,low=1;
  for(const side of sides){
    const B=f.rig.bones['paw'+side];
    const down=B[2][2]*(side==='L'?-1:1);
    palm+=down;low=min(low,down);
  }
  return {id:f.p.d.species,cut:f.rig.style.cut,r:f.rig.style.sleeve,k:f.knees[0][2]/f.rig.style.scale,
    s:f.rig.style.scale,w:f.rig.style.breadth,palm:palm/2,low,
    side:r.map(a=>({tip:min(a.finger.d,a.thumb.d),hand:a.paw.d,cuff:a.sleeve.d})),contacts:r};
}
const reports=[];
for(const species of values){
  const p=pet(species);p.action='fp';
  const count=+gain('samples')||1;
  for(let i=0;i<count;i++){
    const b=bench?P.TIDESTOP.bench('home',1)[0]:null;
    const o={...(b||T.seats[0]).approach,seat:b?-1:0,bench:b,sit:+gain('sit')||1,t:1.034+i*.383,pitch:-.58};
    const f=T.pose(p,o).hero;
    const r=touch(f);r.time=o.t;if(!process.argv.includes('--details'))delete r.contacts;
    reports.push(r);
  }
}
if(process.argv.includes('--strict')){
  const range=[],fail=[];
  for(const r of reports){
    const p=r.side.map(v=>min(v.tip,v.hand));
    range.push(...p);
    if(r.low<.66||min(...p)<-.044||max(...p)>.072||r.side.some(v=>v.cuff<-.12))
      fail.push({id:r.id,time:r.time,p,low:r.low,cuff:r.side.map(v=>v.cuff)});
  }
  console.log(JSON.stringify({bench,poses:reports.length,sides:range.length,gap:[min(...range),max(...range)],
    palm:min(...reports.map(r=>r.low)),n:fail.length,fail:fail.slice(0,6)},round));
  assert.equal(fail.length,0,'旅客掌心方向或膝上接触偏离');
}
if(!process.argv.includes('--strict')||process.argv.includes('--details'))console.log(JSON.stringify(reports,round));
