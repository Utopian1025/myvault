// 实际手记站位和双眼追视。不是把工人移到模型展台上看朝向。
// node scripts/test-port-gaze.cjs OUT [--full] [--before=metro3d.js] [--town=townLife.js]
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const [out,...args]=process.argv.slice(2),option=k=>args.find(a=>a.startsWith('--'+k+'='))?.slice(k.length+3);
const before=option('before'),full=args.includes('--full');
const {PP,draw,ids}=require('./test-vellora-portrait-detail.cjs').load(before);
vm.runInNewContext(fs.readFileSync(option('town')||path.resolve(__dirname,'../renderer/js/townLife.js'),'utf8'),{window:{PP},performance,Date});
const {sin,cos,hypot,max,min,atan2,abs}=Math,K=2.83/1.155;
const pose=require('./shared-pose-fixture.cjs')(),T=PP.TOWNLIFE,when=+new Date(2026,6,13,12,32,0);
const check={eyes:[],posts:{},head:[],issues:[]},wrap=x=>atan2(sin(x),cos(x));
const species=full?Object.keys(pose.P.SPECIES):['cat','hedgehog','hamster','polarbear','hippo'].filter(x=>x in pose.P.SPECIES);
for(const type of species)for(const way of ['idle','crouch']){
 const {a}=pose.step(type,way,4.456,.417,{q:{u:0,v:0,z:0,lv:1},yaw:0,pitch:0},{id:'metro'});
 check.eyes.push({type,way,eye:Array.from(a.eyeWorld)});
}
const dots=new WeakMap();
// 反查虹膜中实际绘出的黑色瞳孔中心和眼白中点，下眼缘被遮时不能假定一对球心。
function eyes(rig){
 const {template,ranges,face}=rig;if(dots.has(template))return dots.get(template);
 const T=template.P;
 function find(key,x,z){
   let err=1e3,k;
   for(let j=ranges[key].from;j<ranges[key].to;j+=3){
     const d=hypot(x-T[j],z-T[j+2]);
     if(d<err){k=j;err=d;}
   }
   assert(err<.00002,key+' 对位点漏出 '+err);
   return k;
 }
 const q=[-1,1].map(s=>({s,pupil:find('gaze',s*(face.eyePos-.005),face.h+.008),lid:find('open',s*face.eyePos,face.h+.005)}));
 dots.set(template,q);return q;
}
function observe(a,p,eye,t,who,frame){
 const {rig,local}=draw(ids.indexOf(a.id),t,a,{player:p,remote:false});
 const head=PP.qaHead;
 const [u,v,z]=head.p;
 const dx=eye[0]-u,dy=eye[1]-v,h=(eye[2]-z)/K,scale=head.scale;
 const r=sin(head.yaw)*dx-cos(head.yaw)*dy,d=cos(head.yaw)*dx+sin(head.yaw)*dy;
 const up=cos(head.pitch)*h-sin(head.pitch)*d;
 const x=(cos(head.bank)*r+sin(head.bank)*up)/scale,y=(cos(head.pitch)*d+sin(head.pitch)*h)/scale,z0=(-sin(head.bank)*r+cos(head.bank)*up)/scale;
 const row={id:a.id,who:who.type,pose:who.way,frame,feet:[a.u,a.v,a.z],eye,weight:a.notice?.gaze||0,
   az:wrap(atan2(dy,dx)-head.yaw),pitch:atan2(h-rig.face.h*scale/K,hypot(dx,dy))-head.pitch,eyes:[]};
 for(const {s,pupil,lid} of eyes(rig)){
    const A=local(pupil),B=local(lid);
    if(A[1]<.268||B[1]<.268)continue;
    const dh=(A[2]-B[2])/K,ds=A[0]-B[0],depth=y-B[1];
    const tx=atan2(x-B[0],depth),tz=atan2(z0-B[2]/K,hypot(x-B[0],depth));
    row.eyes.push({s,dx:ds,dz:dh,tx,tz,u:atan2(ds,.073)-tx,v:atan2(dh,.073)-tz});
 }
 check.head.push(row);
}
for(const post of T.posts){
 const {world,stand:[u,v],yaw}=post,z=PP.DEST.bed?.(world,u,v)??PP.DEST.walkZ(world,u,v);
 const player={u,v,z,lv:1};
 const people=T.actors(world,2.91,when,null,null,[]);
 assert.equal(people.length,post.ids.length);
 const row=check.posts[world]={u,v,z,yaw,ids:post.ids,hello:[]};
 // 一前一后应答，随后即使站着不动也不再反复招手。交班中的来客用按键到达的同一位置。
 const visitor=[u+.36*cos(yaw),v+.36*sin(yaw),z+5.347];
 for(const step of [0,.36,.811,.962,1.26,3.03,7.66]){
   const s=T.actors(world,1+step,when,player,null,[],visitor);
   row.hello.push(post.ids.map(id=>s.find(p=>p.id===id)?.talk||0));
 }
 const [,first,reply,handOver,second,...hold]=row.hello;
 if(first[0]<.78||first[1]>.04||reply[1]>.04||handOver[0]>.29||handOver[1]>.08||second[0]>.018||(post.ids[1]&&second[1]<.78)||hold.flat().some(v=>v>.012))
   check.issues.push([world,'交班手势重复、同步或未回应',row.hello]);
 for(const [k,who]of check.eyes.entries()){
   const [x,y,h]=who.eye;
   const eye=[u+cos(yaw)*x-sin(yaw)*y,v+sin(yaw)*x+cos(yaw)*y,z+h];
   const start=5.01+2.137*k;
   T.actors(world,start-.103,when,{u:u+22,v:v+21,z},null,[]);
   T.actors(world,start,when,player,null,[],eye);
   for(const sec of [.667,2.001]){
     const t=start+sec,people=T.actors(world,t,when,player,null,[],eye);
     for(const person of people)observe(person,player,eye,t,who,sec);
   }
 }
}
const summary={};
for(const p of T.posts)for(const id of p.ids){
  const rows=check.head.filter(h=>h.id===id),samples=rows.flatMap(r=>r.eyes);
  const peak=(a,k)=>max(...a.map(r=>abs(r[k]))),mean=(a,k)=>a.reduce((s,h)=>s+h[k],0)/a.length;
  const s=summary[id]={poses:rows.length,pupils:samples.length,meanV:mean(samples,'v'),maxU:peak(samples,'u'),maxV:peak(samples,'v'),
    minAttend:min(...rows.map(h=>h.weight)),yaw:peak(rows,'az'),pitch:peak(rows,'pitch')};
  if(s.minAttend<.82||s.yaw>.194||s.pitch>.121||s.pupils<rows.length*1.59||s.maxU>.168||s.maxV>.167||abs(s.meanV)>.082)check.issues.push([id,s]);
}
check.summary=summary;
fs.mkdirSync(out,{recursive:true});
fs.writeFileSync(path.resolve(out,'gaze.json'),JSON.stringify(check,(_,v)=>typeof v==='number'?+v.toFixed(6):v));
console.log('roles',Object.keys(summary).length,'species',species.length,'poses',check.head.length,'pupils',check.head.reduce((s,h)=>s+h.eyes.length,0),'issues',check.issues.map(([id])=>id));
if(!before)assert.deepEqual(check.issues,[]);