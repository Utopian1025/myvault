// 实测穿地和肢段。用最终送显的顶点算鞋底、后脑、尾尖、围巾和手，与关节哨点分开检查。
// node scripts/test-hero-contact.cjs <路径> [all | cat,duck] [12]
'use strict';
const fs=require('node:fs'),path=require('node:path');
const [out,list='all',n='12']=process.argv.slice(2),frames=+n;
if(!out||!Number.isFinite(frames)||frames<2)throw Error('需要输出路径，帧数须大于 1');
const F=require('./shared-pose-fixture.cjs')(),{P,pet}=F;
const R=P.FOLK_RIG,B=P.FOLK_BODY,{sub,length}=R.math;
const {pose,extents}=(function(F){
  const {pet,P,A}=F;const R=P.FOLK_RIG,B=P.FOLK_BODY,M=R.math;
  const round=n=>Math.round(n*100)/100;
  function extents(f){
    let {P:V,t}=B.clothPose(f);let ret={};
    const one=(part,x,y,z,k)=>{
      const q=ret[part]||={low:Infinity,high:-Infinity,tip:-Infinity,rear:Infinity,front:0};
      if(z<q.low){q.low=z;q.at=[x,y,z];q.index=k}
      q.high=Math.max(q.high,z);q.tip=Math.max(q.tip,x);q.rear=Math.min(q.rear,x);q.front=Math.max(q.front,Math.abs(y));
    }
    for(let i=0;i<V.length;i+=3)one(t.slots[t.muscle[i/3]],V[i],V[i+1],V[i+2],i);
    const a=P.FOLK_FACES.pose(f.p,f.rig.style.width,f.headMove);
    for(const name of ['head','tail'])if(a[name+'Mesh']){
      V=a[name+'Mesh'].P;for(let i=0;i<V.length;i+=3)one(name,V[i],V[i+1],V[i+2],i);
    }
    return ret;
  }
  function pose(p,{anim='idle',t=1.17,airborne=0,d=0,dir=[1,0],swim=false,pitch=-.09,cycle=0,walk=0,strength,crouch=false,seatZ=0, ...opt}={}){
    return B.heroPose(p,null,{origin:[0,0,0],anim,t,d,cycle,dir,swim,pitch,airborne,walk,strength,crouch,seatZ,...opt});
  }
  return {pose,extents};
})(F);
const issues=[],identities=[],stats={};
const species=list==='all'?Object.keys(P.SPECIES):list.split(',');
let bad=0,count=0,bones=0,points=0;
const test=(ok,sp,name,k,...values)=>{
 if(ok)return;
 if(bad++<150)issues.push([sp,name,k,...values]);
};
const min=(a,x)=>Math.min(Number.isFinite(a)?a:1e3,x);
const max=(a,x)=>Math.max(Number.isFinite(a)?a:-1e3,x);
const clock=performance.now();
function measure(p,tag,k,move){
 const f=pose(p,move),{sp,scale:s,sleeve}=f.rig.style;
 const row=stats[tag]||={n:0,implausible:0,maxDrift:0};
 const ext=extents(f),mesh=B.clothPose(f);
 count++;row.n++;
 const joint=(root,end,expected,id)=>{
  const miss=Math.abs(length(sub(root,end))-expected*s);
  bones++;row.maxDrift=Math.max(row.maxDrift,miss);
  test(miss<.000018,sp,tag,k,id,miss);
 };
 for(let n=0;n<2;n++){
   joint(f.shoulders[n],f.elbows[n],R.bind.upper*sleeve,'上臂');
   joint(f.elbows[n],f.wrists[n],(R.bind.lower-R.bind.paw)*sleeve,'前臂');
   joint(f.wrists[n],f.fore[n],R.bind.paw*sleeve,'腕掌');
   joint(f.hips[n],f.knees[n],R.bind.thigh,'大腿');
   joint(f.knees[n],f.ankles[n],R.bind.leg,'小腿');
 }
 const xyz=[f.eye,f.mouth,f.nose,f.head,f.chin,f.neck,...f.eyes,...f.hind,...f.fore];
 test(xyz.every(pt=>pt?.every(Number.isFinite)),sp,tag,k,'非数接点');
 if(k===0){
   test(mesh.t.P.length===mesh.P.length&&mesh.t.I.length%3===0&&mesh.t.M.length*3===mesh.t.I.length,sp,tag,k,'三角形');
   test(mesh.t.N.every(Number.isFinite)&&mesh.t.C.every(Number.isFinite),sp,tag,k,'静态色与法线');
 }
 for(let j=0;j<mesh.P.length;j++){
   if(!Number.isFinite(mesh.P[j]+mesh.N[j])){test(false,sp,tag,k,'无效网格',j);break;}
 }
 points+=mesh.P.length/3;
 const [key,low]=Object.entries(ext).reduce((a,b)=>a[1].low<b[1].low?a:b);
 const ground=Math.min(ext.bootL.low,ext.bootR.low);
 row.sole=min(row.sole,ground);
 row.highSole=max(row.highSole,ground);
 row.low=min(row.low,low.low);
 row.high=max(row.high,ext.head.high);
 if(!move.airborne&&!move.swim){
   test(low.low>-.018,sp,tag,k,'穿入地板',key,low.low);
   if(!move.seated&&!move.reclined){
     test(ground<.034,sp,tag,k,'双脚离地',ground);
     if(ground>=.034)row.implausible++;
   }
   if(move.reclined===1){
     row.headFloor=max(row.headFloor,ext.head.low);
     test(ext.head.low<.18,sp,tag,k,'后脑悬起',ext.head.low);
   }
   for(const [j,a] of ['bootL','bootR'].entries()){
     test(Math.abs(ext[a].low-f.hind[j][2])<.00015,sp,tag,k,'鞋底与脚印脱离',a,ext[a].low,f.hind[j][2]);
   }
 }
 return f;
}
for(const id of species){
 const p=pet(id);
 const meta=R.measure(p);
 test(meta.sp===id&&R.wear[id]&&P.PROTAGONIST.isHumanoid(p),id,'形态',0,'缺失物种');
 const f=pose(p,{}),mesh=B.clothPose(f);
 const face=P.FOLK_FACES.pose(p,f.rig.style.width,f.headMove);
 identities.push([id,meta.cut,meta.tint,meta.height,meta.scale,meta.breadth,meta.width,
   mesh.P.length/3,face.headMesh.P.length/3,face.tailMesh?.P.length/3||0,meta.beaked]);
 for(let k=0;k<frames;k++){
   const u=k/(frames-1),t=1.19+u*.731,cycle=Math.PI*2*u;
   const v={t,cycle,pitch:-.037-.125*Math.sin(cycle)};
   measure(p,'站稳',k,v);
   measure(p,'坐下',k,{...v,anim:'sit',seated:u});
   measure(p,'躺卧',k,{...v,anim:'lie',seated:1,reclined:u});
   measure(p,'蹲下',k,{...v,duck:u});
   measure(p,'走路',k,{...v,anim:'walk',walk:.931});
   measure(p,'跑步',k,{...v,anim:'run',walk:1.533});
   measure(p,'横移',k,{...v,anim:'walk',walk:.793,dir:[0,1]});
   measure(p,'倒退',k,{...v,anim:'walk',walk:.874,dir:[-1,0]});
   measure(p,'游泳',k,{...v,anim:'walk',swim:true,walk:1});
   measure(p,'滑翔',k,{...v,anim:'jump',airborne:true,glide:true});
 }
}
const result={species:species.length,frames,count,bones,points,stats,identities,issues,bad};
fs.mkdirSync(out,{recursive:true});
fs.writeFileSync(path.join(out,'contact.json'),JSON.stringify(result,null,2));
console.log(JSON.stringify({species:species.length,count,bones,points,exceptions:bad,first:issues.slice(0,3),
 seconds:Math.round((performance.now()-clock)/100)/10}));
if(bad)process.exitCode=1;
