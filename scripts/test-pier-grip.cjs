// 真泵、真实装配的杯与同一副手指。纯 CPU、无存档、无界面。
// node scripts/test-pier-grip.cjs [all|cat,chick] [report.json] [--dense] [--skin]
'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
require('node:os').setPriority(15);
const {P,A,M,pet,load,pair,make}=require('./inspect-traveler.cjs')();
P.FORT=require('./isolated-castle.cjs')().P.FORT;
load('pierPump');
const K=2.83/1.155,R=P.FOLK_RIG,H=P.PIER_PUMP;
const {world,local,minus:sub,size:len}=P.EQUIPMENT;
const {dot,unit,sat}=R.math;
const angle=(a,b)=>180/Math.PI*Math.acos(sat(dot(unit(a),unit(b)),-1,1));
const args=process.argv.slice(2),dense=args.includes('--dense'),[names='all',out]=args.filter(a=>!a.startsWith('--'));
const skin=args.includes('--skin'),{handleContact}=require('./handle-contact.cjs'),{crossing}=require('./vessel-crossings.cjs');
const ids=names==='all'?Object.keys(P.SPECIES):names.split(',');
if(names==='all')assert.equal(ids.length,45);
const summary={names,dense,species:ids.length,poses:0,grips:[0,0],pairs:0,contacts:0,wet:0,failures:0,results:{},issues:[]};
function check(name,value,label,min=0,max=Infinity){
 const row=summary.results[name]??={min:Infinity,max:-Infinity,n:0,fail:0};
 row.n++;
 if(value<row.min){row.min=value;row.low=label;}
 if(value>row.max){row.max=value;row.high=label;}
 if(!Number.isFinite(value)||value<min||value>max){
  summary.failures++;row.fail++;
  if(row.fail<=5)summary.issues.push({name,label,value,min,max});
 }
}
const p3=(v,j)=>[v[j],v[j+1],v[j+2]];
const real=p=>[p[0]*K,p[1]*K,p[2]],distance=(a,b)=>len(real(sub(a,b)));
function sample(p,state,time,amount,t,extra={}){
 const q={...A.pierStand(p),lv:1},pitch=-.58;
 const h={kind:'drink',dock:true,state,time,t,amount,liquid:amount,yaw:0,pitch,contact:false,...extra};
 const fp={p,q,pitch,yaw:0,hearth:h,keys:new Set()};
 const a=make(fp,{t:50+t}),f=a.frame;
 assert(a.pier&&a.pier.grip>=0&&a.pier.grip<=1);
 return {q,h,a,f,p,target:H.pose(h),label:p.d.species+' '+state+' '+time.toFixed(4)+' '+amount};
}
function arms({q,h,a,f,target:t,label}){
 summary.poses++;
 const {load,pass,grip,cup,rim}=a.pier;
 assert.deepEqual(Array.from(a.objects,x=>x.key),h.liquid>.001?['enamel','water']:['enamel'],label+' 悬空的泵或水壶');
 const mug=a.objects[0],flat=load===1&&pass===0;
 assert.equal(mug.transform.k,.66);assert.equal(mug.scale,1);
 check('origin',len(sub(f.origin,[q.u,q.v,q.z])),label,0,1e-8);
 if(flat){
   check('spout',distance(cup,t.cup),label,0,1e-8);
   check('nozzleHeight',t.lip[2]-cup[2]-.446*.66,label,.4,.58);
   check('levelCup',Math.abs(mug.transform.r[4]-1),label,0,1e-8);
 }
 if(a.taste>.999){
   check('lip',distance(rim,a.mouthWorld),label,0,.026);
   summary.contacts++;
 }
 const {upper,lower,paw}=R.bind,s=f.rig.style,k=s.scale*s.sleeve;
 const goals=[a.pier.left,t.right];
 for(let i=0;i<2;i++){
   const tag=label+(i?' R':' L'),w=a.applied[i],g=f.rig.cook[i];
   const S=f.shoulders[i],E=f.elbows[i],W=f.wrists[i],F=f.fore[i];
   const arm=sub(E,S),fore=sub(W,E),palm=sub(F,W);
   check('bone',Math.max(Math.abs(len(arm)-upper*k),Math.abs(len(fore)-(lower-paw)*k),Math.abs(len(palm)-paw*k)),tag,0,1e-6);
   check('wrist',angle(fore,palm),tag,0,70);
   check('elbow',angle(arm,fore),tag,4,156);
   check('sole',Math.abs(f.hind[i][2]),tag,0,1e-6);
   if(w!==1)continue;
   summary.grips[i]++;
   check('reserve',(upper+lower-paw)*k-len(sub(S,W)),tag,.001);
   const axis=i?[0,1,0]:[mug.transform.r[5],mug.transform.r[3],mug.transform.r[4]];
   check('axis',dot(g.axis,axis),tag,.999999,1.000001);
   check('touch',Math.max(distance(world(f,g.hub),goals[i]),a.contact[i],a.pier.gap[i]),tag,0,1e-6);
 }
 if(grip===1)assert.equal(load,1);
 const water=a.objects[1];
 if(!water)return;
 summary.wet++;
 assert.equal(water.transform,mug.transform);
 // 取所有实际液面顶点的世界高度，接水状态另与水柱的落点核对。
 const v=water.shape.P,r=mug.transform.r;
 const z=j=>(v[j]*r[1]+v[j+1]*r[4]+v[j+2]*r[7])*mug.transform.k;
 let err=0,top=-1,bottom=1;
 for(let j=0;j<v.length;j+=3){
   err=Math.max(err,Math.abs(z(j)-z(0)));
   top=Math.max(top,v[j+1]);bottom=Math.min(bottom,v[j+1]);
 }
 check('gravity',err,label,0,2e-6);check('surfaceTop',top,label,-.36,.431);check('surfaceBottom',bottom,label,-.36,.431);
 if(flat)check('stream',Math.abs(z(0)-.66*(-.287+.206*h.liquid)),label,0,1e-6);
}
function meshes({a,f,h,target:t,label}){
 const {cloth,head,batches}=pair(a),mug=a.objects[0],cup=mug.at,r=mug.transform.r;
 summary.gauge??=require('./inspect-cup-marks.cjs')(mug.shape,true);
 summary.pairs++;
 const trace=batches.find(b=>b.t.I===mug.shape.I);
 assert(trace,label+' 缺杯');
 const fixed=a.pier.load===1&&a.pier.grip===1;
 // 从真实三角网格反找两段圆柱，排除只有姿势标记对、木柄或杯耳实际偏心。
 function rings(v,center,axis,offset,radius,n){
   for(const side of [-1,1]){
     const group=[];
     for(let j=0;j<v.length;j+=3){
       const p=real(sub(p3(v,j),center)),d=dot(axis,p);
       if(Math.abs(d-side*offset)>.00002||Math.abs(Math.sqrt(Math.max(0,dot(p,p)-d*d))-radius)>.00002)continue;
       if(!group.some(q=>len(sub(q,p))<1e-5))group.push(p);
     }
     assert.equal(group.length,n,label+' 握段 '+side);
   }
 }
 const left=f.rig.cook[0],right=f.rig.cook[1];
 rings(trace.p,a.pier.left,left.axis,.241*.66,.069*.66,12);
 if(fixed){
   const m=new M.Mesh();H.motion(m,h);
   rings(m.p,t.right,right.axis,.132*K,H.handleRadius*K,9);
 }
 const c=local(f,t.right),lip=local(f,t.lip),tap=local(f,[P.FORT.TAP.u,P.FORT.TAP.v,4.503]);
 const L=sub(lip,tap),D=L[0]**2+L[1]**2;
 // 旋压木柄的九边截面按上面实际抽出的半径验，不能拿指根包覆半径当成木柄尺寸。
 const wood=H.handleRadius*K;
 // 量掌、指、袖及头部实际顶点相对杯壁和泵的净空，唇边仅容许少量软组织接触。
 function inspect({p:v,t:mesh},face){
   let wall=Infinity,bar=Infinity,outlet=Infinity;
   const tips=new Map();
   for(let j=0;j<v.length;j+=3){
     const slot=face||mesh.slots[mesh.muscle[j/3]];
     const [x,y,z]=local(f,p3(v,j));
     const A=x-cup[0],B=y-cup[1],C=z-cup[2];
     const h=r[3]*B+r[4]*C+r[5]*A,b=r[0]*B+r[1]*C+r[2]*A,d=r[6]*B+r[7]*C+r[8]*A;
     const radius=.66*(h<-.211?.454:.49+h*.14);
     wall=Math.min(wall,Math.max(Math.hypot(b,d)-radius,h-.294,-.31-h));
     bar=Math.min(bar,Math.max(Math.hypot(x-c[0],z-c[2])-wood,c[1]-.60-y,y-c[1]-.403));
     const u=Math.max(0,Math.min(1,((x-tap[0])*L[0]+(y-tap[1])*L[1])/D));
     outlet=Math.min(outlet,Math.hypot(x-tap[0]-L[0]*u,y-tap[1]-L[1]*u,z-tap[2])-.159,
       Math.max(Math.hypot(x-lip[0],y-lip[1])-.161,z-lip[2]-.18,lip[2]-z));
     if(face||!/^finger|^thumb/.test(slot))continue;
     const i=+slot.includes('R');if(a.applied[i]!==1)continue;
     const g=f.rig.cook[i],dx=sub([x,y,z],g.hub),ax=dot(dx,g.axis);
     const gap=Math.sqrt(Math.max(0,dot(dx,dx)-ax*ax))-(i?wood:.069*.66);
     tips.set(slot,Math.min(gap,tips.get(slot)??Infinity));
   }
   if(!face)assert.equal(tips.size,4*a.applied.filter(w=>w===1).length);
   for(const [name,gap] of tips)check('finger',gap,label+' '+name,-.003,.007);
   check(face?face+'Bar':'bar',bar,label,-.004);
   check(face?face+'Pipe':'pipe',outlet,label,.018);
   if(face!=='mug')check(face?'muzzle':'cupWall',wall,label,face&&a.taste>.78?-.023:-.002);
 }
 inspect(cloth,false);inspect(head,'head');inspect(trace,'mug');
}
function performanceOf(p){
 const fps=dense?60:12;
 function run(state,start,duration,volume,extras=()=>({}),shots=[]){
   const times=new Set(shots);
   for(let j=0;j<=Math.ceil(fps*duration);j++)times.add(Math.min(duration,j/fps));
   let prev=null;
   for(const time of [...times].sort((a,b)=>a-b)){
     const s=sample(p,state,time,volume,time+start,extras(time));
     arms(s);
     if(skin){
       const cloth=P.FOLK_BODY.clothPose(s.f),m=new M.Mesh();H.motion(m,s.h);
       const surface=handleContact(P,m,s.f,cloth,local(s.f,s.target.right));
       const mug=crossing(cloth,s.a.objects[0],true,true);
       for(const [key,o,names] of [['泵',surface,['袖','器柄']],['瓷杯',mug,['袖','杯耳','杯身']]]){
         for(const k of names)check(key+k,o[k]?.count||0,s.label+(o[k]?' '+o[k].where:''),0,0);
       }
     }
     if(shots.includes(time))meshes(s);
     const f=s.f,points=[...f.elbows,...f.wrists,...f.fore,f.eye,s.a.objects[0].at];
     if(prev&&time-prev.time>1e-5){
       const speed=Math.max(...points.map((pt,i)=>len(sub(pt,prev.points[i]))/(time-prev.time)));
       check('speed',speed,s.label,0,31);
     }
     prev={time,points};
   }
 }
 run('prime',0,.55,0,undefined,[.25,.54]);
 run('pump',.55,.91,0,undefined,[.215,.43]);
 run('cup',1.46,.16,0);
 run('pour',1.62,1.93,0,t=>({liquid:Math.max(0,Math.min(3,(t-.61)/.355+1))}),[.64,1.418]);
 run('pour',1.62,1.10,0,t=>({liquid:t<.61?0:1,stopAt:.62}));
 run('drink',3.55,.49,3,()=>({dockFilled:true}),[.224,.451]);
 run('drink',0,.49,2,()=>({dockFilled:false}));
 for(let n=3;n>=1;n--)run('sip',4.04+(3-n)*1.33,1.33,n,t=>({
   contact:t>=.69,amount:n-Number(t>=.69),liquid:n-(t<.69?0:1-Math.exp(-13*(t-.69)))
 }),n===1?[.692,.818,.903]:[.70]);
 run('finish',8.03,.51,0,undefined,[.257]);
}
for(const id of ids)performanceOf(pet(id));
for(const [name,row] of Object.entries(summary.results))console.log(name,row.n,Number(row.min.toFixed(6)),Number(row.max.toFixed(6)),row.fail||'ok',row.fail?[row.low,row.high].join(' | '):'');
if(out)fs.writeFileSync(out,JSON.stringify(summary,null,2));
console.log('pier',summary.species,summary.poses,summary.grips,summary.pairs,summary.contacts,summary.wet,summary.failures);
if(summary.failures)process.exitCode=1;
