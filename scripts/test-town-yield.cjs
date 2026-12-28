// node scripts/test-town-yield.cjs 目录 [--winter] [--trace]。单独检查驻地的九位居民被来客贴近、挤过和原地堵住时的让行。
// 站位和相邻器具采用正式体素，逐帧读人的中心、鞋底和脚下支撑，不修改用户存档。
'use strict';
require('node:os').setPriority(16);
const assert=require('node:assert/strict'),path=require('node:path');
const out=process.argv[2],winter=process.argv.includes('--winter');assert(out);
const fs=require('fs'),vm=require('vm');const {P,body,T,U,C,K,m}=require('./town-world-fixture.cjs')(winter);
const ctx=vm.createContext({window:{PP:P},performance,console,Date});vm.runInContext(fs.readFileSync(path.join(__dirname,'../renderer/js/townLife.js'),'utf8'),ctx);const L=P.TOWNLIFE,Y=P.CRAFTYARDS;
const {min,max,sin,cos,abs,PI,hypot,atan2}=Math;
const at=+new Date(2026,6,13,10,37,14),res=L.actors('metro',10,at,null).filter(p=>!p.walking);
const clean=(a)=>a.map(x=>+x.toFixed(3));

// 可弯曲的草叶会扫过鞋面。只将其从验脚的硬质支承三角面中剔除，体素仍用实景。
const groundMesh={p:m.p.slice(),m:m.m};
for(let i=0;i<groundMesh.p.length;i+=9){
  if((m.m[i/3]&31)===P.g3.MAT.leaf||m.w[i/3]>0)groundMesh.p[i+2]=groundMesh.p[i+5]=groundMesh.p[i+8]=-100;
}
const support=require('./town-supported-face.cjs')(groundMesh);
// 保存脚部各三角面的实际下缘。每段让行取样，另外覆盖离地和交谈时的支撑脚。
vm.runInContext(fs.readFileSync(path.join(__dirname,'../renderer/js/metro3d.js'),'utf8')
  .replace('  PP.METRO3D={','  PP.qa={outfits};PP.METRO3D={'),ctx);
function shoe(a,g,t){
  const mesh=new P.g3.Mesh();let shape;
  mesh.capturePet=(s,p,n,k)=>{shape=s;return true;};
  P.METRO3D.resident(mesh,{player:g,t,snow:winter},a);
  const rig=[...P.qa.outfits.values()].find(o=>o.template===shape);
  assert(rig?.ranges.boot0);
  return [0,1].map(j=>{
    const {from,to}=rig.ranges['boot'+j];
    let least=Infinity,worst;
    for(let i=from;i<to;i+=3)if(rig.template.P[i+2]<-.301){
      const u=rig.P[i],v=rig.P[i+1],z=rig.P[i+2],floor=a.ground(u,v);
      const f=support(u,v,floor,.37,.467);
      const gap=z-f.z;
      if(gap<least){least=gap;worst=[...clean([u,v,z,f.z]),f.mat];}
    }
    return {least,worst};
  });
}
const report={winter,soles:{},frames:0,heels:0,minSole:Infinity,bothUp:-Infinity,rows:[],faults:[]};
// 每五步抽一次曾漏过铃匠第十二步踏进石台，正式复验默认逐步取样。
const trace=process.argv.includes('--trace'),each=!process.argv.includes('--sample');
report.sampleEvery=each?1:5;
let t=41;
const fault=(key,id,data)=>{if(report.faults.length<32)report.faults.push({key,id,data});};
function trial(id,name,seq,hz){
  const p=L.byId[id],[x,y]=L.jobPoint(p),z=C.walkZ(x,y);
  let worst,nearest=99,closeEye=99,peak=0,blocked=0,miss=0,whole=0,far=0;
  let previous,braced=0,steps=[],firstMiss,firstBlock,spurt;
  // 每段都从不同时间开始。相邻测试间隔超过一班内的短暂记忆。
  t+=12;
  for(let j=0;j<seq.length;j++,t+=1/hz){
    const [u,v]=seq[j],g={u,v,z:C.walkZ(u,v),lv:1},d=hypot(x-u,y-v);
    const porch=name==='泉边仰看横梁';
    const eye=porch?[-7.295404385,23.305621079,21.691414981]:[u+.416*(x-u)/(d||1),v+.416*(y-v)/(d||1),g.z+5.679];
    const a=L.actors('metro',t,at,g,null,[],eye).find(p=>p.id===id);
    assert(a&&Number.isFinite(a.u+a.v+a.z+a.yaw));
    const diff=hypot(u-a.u,v-a.v),look=hypot(eye[0]-a.u,eye[1]-a.v);
    if(porch){
      const ex=eye[0]-u,ey=eye[1]-v;
      const dot=(ex*(a.u-eye[0])+ey*(a.v-eye[1]))/hypot(ex,ey)/look;
      if(dot>.703&&look<1.83)fault('泉下视野受阻',id,{j,dot,look,u:a.u,v:a.v});
    }
    if(diff<nearest){nearest=diff;worst=[j,...clean([u,v,a.u,a.v])];}
    closeEye=min(closeEye,look);
    const speed=previous?hypot(a.u-previous.u,a.v-previous.v)*hz:0;
    if(speed>peak){peak=speed;spurt=j;}
    if(trace)steps.push(clean([u,v,a.u,a.v,diff,speed,a.sidestep?.weight||0]));
    if(T.bodyHits(a.u,a.v,a.z+.858,6.37)){blocked++;firstBlock??=[j,...clean([a.u,a.v,a.z])];}
    // 两脚之间恰好是木板接缝时，向两侧 0.08 格核对踏面。缝下的承木不算可站面。
    let land=support(a.u,a.v,a.z,.241,.069);
    if(C.onPier(a.u,a.v)&&!Number.isFinite(land.near)){
      const faces=[[.081,0],[-.081,0],[0,.081],[0,-.081]].map(([dx,dy])=>support(a.u+dx,a.v+dy,a.z,.088,.08));
      if(faces.filter(s=>abs(s.z-a.z)<.014).length>=2)land=faces.find(s=>abs(s.z-a.z)<.014);
    }
    if(abs(land.near-a.z)>.101){miss++;firstMiss??=[j,...clean([a.u,a.v,a.z]),land];}
    if(a.sidestep){
      if(each||braced%5===0){
        const feet=shoe(a,g,t),lowest=feet.reduce((a,b)=>a.least<b.least?a:b);
        report.heels+=2;
        const minSole=report.soles[id];
        if(!minSole||lowest.least<minSole.least)report.soles[id]={...lowest,hz,name,j};
        if(lowest.least<report.minSole){report.minSole=lowest.least;report.low={id,hz,name,j,feet};}
        if(lowest.least>report.bothUp){report.bothUp=lowest.least;report.high={id,hz,name,j,feet};}
      }
      braced++;
    }
    if(d<.006&&j>hz)whole=min(whole||99,diff);
    if(j===seq.length-1&&d>2.48){
      const [ax,ay]=L.jobPoint(p);
      far=hypot(ax-a.u,ay-a.v);
    }
    previous=a;report.frames++;
  }
  const q={id,name,hz,n:seq.length,nearest,closeEye,peak,blocked,miss,whole,far,braced,worst,firstBlock,firstMiss,spurt};
  report.rows.push(q);if(trace)q.steps=steps;
  if(nearest<1.011||closeEye<.712||peak>5.512||blocked||miss||whole&&whole<1.27||far>.324)fault('来客与驻点居民未安全错身',id,q);
}
for(const a of res){
  const {id}=a,p=L.byId[id],[x,y]=L.jobPoint(p),anchor=U.footPlace(L.point(p));
  trial(id,'原地相遇',Array.from({length:43},()=>[x,y]),30);
  if(id==='spring')trial(id,'泉边仰看横梁',Array.from({length:44},()=>[-7.2045242029,23.6761133063]),30);
  for(const [hz,speed] of [[15,3.61],[30,5.74],[60,8.2]]){
    const approach=[anchor];
    // 只取无遮挡的直行线，遇到墙面、桌角和柱脚就停步。
    for(let k=0;k<12;k++){
      const a=k*PI/6,u=x+2.558*cos(a),v=y+2.558*sin(a);
      let clear=true;
      for(let j=1;j<=14&&clear;j++){
        const a=x+j*(u-x)/14,b=y+j*(v-y)/14,h=C.walkZ(a,b);
        if(h<.18||abs(h-C.walkZ(x,y))>1.064||T.bodyHits(a,b,h+.848,6.5))clear=false;
      }
      if(clear)approach.push([u,v]);
    }
    const range=approach.length;
    for(let k=0;k<range;k++){
      const [u,v]=approach[k],count=Math.ceil(hypot(u-x,v-y)*hz/speed);
      const near=Array.from({length:count+1},(_,j)=>[u+(x-u)*j/count,v+(y-v)*j/count]);
      const seq=[...Array.from({length:Math.ceil(.48*hz)},()=>[u,v]),...near,
        ...Array.from({length:Math.ceil(.831*hz)},()=>[x,y]),...near.reverse(),
        ...Array.from({length:Math.ceil(1.17*hz)},()=>[u,v])];
      trial(id,'临岗往返 '+k,seq,hz);
    }
  }
}
const summary={};
for(const {id} of res){
  const rows=report.rows.filter(r=>r.id===id);
  const lo=k=>min(...rows.map(s=>s[k])),hi=k=>max(...rows.map(s=>s[k]));
  summary[id]=[rows.length,...clean([lo('nearest'),lo('closeEye'),hi('peak'),hi('blocked'),hi('miss'),hi('far')])];
}
report.summary=summary;
if(report.minSole<-.069)fault('让行时靴底进入硬质踏面',report.low.id,report.low);
if(report.bothUp>.09)fault('让行时双脚离地',report.high.id,report.high);
fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));
console.log(summary,report.frames,report.faults.length,report.faults[0]?.id);
assert.equal(report.faults.length,0);
