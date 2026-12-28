// node scripts/test-traveler-cuts.cjs <证据目录>
// 使用正式骨架、职业服和两台镜头的同一批几何数据。这里检验动态服装，床椅另见 test-rest-contact。
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {P,pet,step,pair,make}=require('./inspect-traveler.cjs')();
const out=process.argv[2];
if(!out)throw Error('需要证据目录');
fs.mkdirSync(out,{recursive:true});
const cases=[
 ['idle',.3],['walk',.746,.437],['walk',.863,.841],['swim',.674],['glide',.825],['sit',1.002],
 ['lie',.612],['crouch',1.273],['carry',.364],['sip',1.21,.517],['sip',1.517,.752],['wood',.934],
 ['rod',.594],['eat',.82,.61]
];
const signatures=Object.create(null);
const stats={species:0,paired:0,points:0,total:0,maximum:0,minimum:Infinity,extremes:{},errors:[]};
const digest=raw=>{
 let s=0;
 for(let i=0;i<raw.length;i++)s=(Math.imul(s,29)+Math.round(raw[i]*100000))>>>0;
 return s;
};
const baseline={
 cat:[491484919,754067003],monkey:[2620456370,3241278020],porcupine:[2716823664,2979001116]
};
const extrema=(k,x,who,upper=true)=>{
 if(!stats.extremes[k]||(upper?x>stats.extremes[k][0]:x<stats.extremes[k][0]))stats.extremes[k]=[x,who];
};
const demand=(ok,subject,which,...details)=>{if(!ok)stats.errors.push([subject,which,...details]);};
const classes=['rover','coach','herbs','snow','warden','dune','baker','sail','pond'];
const {wear}=P.FOLK_RIG;
assert.equal(Object.keys(wear).length,45);
for(const id of Object.keys(P.SPECIES)){
 const p=pet(id),cut=wear[id][4];
 const {length}=cases;
 let template;
 for(let k=0;k<length;k++){
   const [kind,time,fraction=.511]=cases[k];
   const walking=kind==='walk';
   const {a:initial,fp}=step(id,kind,time,fraction,{p},{snap:true});
   let a=initial;
   if(walking){
     // 真实步态来自行进距离 d。只改手部 ph 会重复截取同一个落脚相位。
     const length=initial.frame.rig.style.scale*3.632*1.155/2.83;
     fp.q.u+=length*fraction*Math.cos(fp.yaw);fp.q.v+=length*fraction*Math.sin(fp.yaw);
     a=make(fp,{kind:'hand',walking:true,moving:true,walk:1,t:time+.3},{snap:true});
     assert(Math.abs(a.frame.move.d/length-fraction)<.0001,id+' 行走相位不符');
   }
   const f=a.frame,who=id+'/'+kind+'/'+k,{style}=f.rig,s=style.scale;
   assert.equal(style.cut,cut);
   const mesh=pair(a);
   const {P:V,N,t}=f.mesh;
   assert.equal(mesh.cloth.t,t);
   if(!template){
     template=t;stats.species++;
     const xyz=digest(t.P),rgb=digest(t.C),tri=t.I.length/3;
     const counts=t.slots.map(()=>0);
     for(const x of t.muscle)counts[x]++;
     const portions=Object.fromEntries(t.slots.map((x,i)=>[x,counts[i]]));
     const body=['chest','collar','pelvis','harness','scarf','bag','armL','sleeveL','legL','thighL'].map(x=>portions[x]||0);
     const sig=signatures[cut]||={body,tri,ids:[]};
     assert.deepEqual(body,sig.body,cut+' 不同体型丢失了关键裁片');
     sig.ids.push({id,vertices:V.length/3,tri,xyz,rgb});
     if(baseline[id]){
       assert.equal(xyz,baseline[id][0],id+' 基础旅行装的剪裁发生变化');
       assert.equal(rgb,baseline[id][1],id+' 基础旅行装的颜色发生变化');
     }
     stats.total+=tri;stats.maximum=Math.max(stats.maximum,tri);stats.minimum=Math.min(stats.minimum,tri);
     demand(tri<17610,who,'单套衣装超出改造前上限',tri);
     assert.equal(!!portions.bag,cut==='coach'||cut==='rover',cut+' 缺少挎包或佩戴了多余的包');
     assert.equal(!!portions.scarf,cut==='rover',cut+' 多余的原旅行围巾');
   }else assert.equal(t,template,'只切换动作时重新造了服装 '+who);
   stats.paired++;stats.points+=V.length/3;
   const {slots,muscle}=t,eye=f.eye;
   let nearest=Infinity,skin=Infinity,bottom=Infinity,nearForward=-Infinity,minN=100;
   const finger=slots.map(x=>/^(thumb|paw|finger)/.test(x));
   const joint=slots.map(name=>{
     const j=name.endsWith('R')?1:0;
     if(/^arm[RL]$/.test(name))return f.shoulders[j];
     if(/^sleeve[RL]$/.test(name))return f.wrists[j];
     if(/^thigh[RL]$/.test(name))return f.hips[j];
     if(/^leg[RL]$/.test(name))return f.knees[j];
     return null;
   });
   const clearances=slots.map(()=>Infinity);
   for(let i=0,j=0;i<V.length;i+=3,j++){
     const slot=muscle[j],q=joint[slot];
     const x=V[i],y=V[i+1],z=V[i+2];
     const dx=x-eye[0],dy=y-eye[1],dz=z-eye[2];
     if(finger[slot])skin=Math.min(skin,dx*dx+dy*dy+dz*dz);
     else nearest=Math.min(nearest,dx*dx+dy*dy+dz*dz);
     minN=Math.min(minN,N[i]**2+N[i+1]**2+N[i+2]**2);
     bottom=Math.min(bottom,z);
     if(dx>.02*s&&Math.abs(dy)<dx+.034*s)nearForward=Math.max(nearForward,dz/dx);
     if(q)clearances[slot]=Math.min(clearances[slot],(x-q[0])**2+(y-q[1])**2+(z-q[2])**2);
   }
   const nearEye=Math.sqrt(nearest)/s;
   extrema('nearEye',nearEye,who,false);
   extrema('handFromEye',Math.sqrt(skin)/s,who,false);
   demand(Math.sqrt(skin)/s>.215,who,'手指挡住眼睛',Math.sqrt(skin)/s);
   extrema('normal',Math.sqrt(minN),who,false);
   demand(nearEye>.323,who,'衣领或袖口碰到眼睛',nearEye);
   if(kind==='idle'){
      if(Number.isFinite(nearForward))extrema('front',nearForward,who);
      demand(nearForward<-.421,who,'正视被衣领遮住',nearForward);
   }
   if(kind!=='swim'&&kind!=='glide'){
     extrema('foot',bottom,who,false);
     demand(bottom>-.018,who,'衣角穿入地板',bottom);
   }
   for(let j=0;j<joint.length;j++){
      if(!joint[j])continue;
      const d=Math.sqrt(clearances[j])/s;
      const name=slots[j].slice(0,-1);
      extrema(name,d,who);
      demand(d<.485,who,'衣料离开关节',slots[j],d);
   }
 }
}
assert.equal(stats.species,45);
assert.deepEqual(Object.keys(signatures).sort(),classes.sort());
assert.equal(new Set(Object.values(signatures).map(q=>q.body.join('/'))).size,classes.length,'不同版型仍沿用同一套衣片');
stats.average=stats.total/stats.species;
assert(stats.average<17234,'整体绘制成本超过改造前');
fs.writeFileSync(path.join(out,'tailoring.json'),JSON.stringify({stats,signatures},null,2));
console.log(JSON.stringify({...stats,errors:stats.errors.slice(0,5),failures:stats.errors.length}));
assert.equal(stats.errors.length,0);
