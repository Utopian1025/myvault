// node scripts/test-country-basket.cjs [--skin|--dense]
// 世界坐标中复原活动的收获物和篮。用真实三角形检验越过提梁、穿过篮衬和旁边留的蛋。
'use strict';
const assert=require('node:assert/strict'),R=require('./inspect-traveler.cjs')(),P=R.P,T=R.T;
require('./load-landscapes.cjs')(R.ctx);
const {K,face,touches,detached,overlap,propBatches}=require('./surface-contact.cjs');
const {surface,fingers}=require('./contact-surface.cjs');
const {crossing}=require('./vessel-crossings.cjs');
const all=[...P.LIFE.CROPS_IDS,'apple','pear','peach','egg'],species=Object.keys(P.SPECIES);
const get=(crop,t,sp='cat')=>{
 const i=['apple','pear','peach'].indexOf(crop);
 const [id,verb,dist]=i>=0?['orchard','fruit',4.15]:crop==='egg'?['pasture','nest',2.53]:['garden','pick',1.86];
 const site=P.COUNTRY3D.sites(id)[i<0?0:i],u=site.u,v=site.v+dist,z=P.DEST.surfZ(id,u,v);
 const fp={p:R.pet(sp),q:{u,v,z,lv:1},yaw:-Math.PI/2,pitch:-.431,work:{k:'country',id,pk:site.pk,verb,site,record:{farm:[{crop}]}}};
 const a=R.make(fp,{kind:'harvest',dur:1,el:t},{id});
 const [b,...rest]=a.objects,f=rest.pop();
 assert.equal(b.key,'basket');
 if(t>.267)assert.equal(f.key,verb==='pick'&&crop!=='carrot'&&crop!=='tomato'?'crop/'+crop:crop);
 return {a,b,f,other:rest[0]};
};
// 先按道具空间朝向、比例变换到世界，再逆变换到藤篮本身的局部坐标。
const into=(b,f)=>{
 const r=f.transform.r,s=b.transform.r,F=f.transform.k*f.scale/b.scale,D=f.at.map((v,j)=>(v-b.at[j])/b.scale);
 const out=[],p=f.shape.P;
 for(let j=0;j<p.length;j+=3){
  const a=p[j]*F,c=p[j+1]*F,d=p[j+2]*F;
  const x=D[1]+r[0]*a+r[3]*c+r[6]*d,y=D[2]+r[1]*a+r[4]*c+r[7]*d,z=D[0]+r[2]*a+r[5]*c+r[8]*d;
  out.push(s[0]*x+s[1]*y+s[2]*z,s[3]*x+s[4]*y+s[5]*z,s[6]*x+s[7]*y+s[8]*z);
 }
 return out;
};
const xyz=(p,I)=>{const r=[];for(const i of I)r.push(p[3*i],p[3*i+1],p[3*i+2]);return r;};
const bottom=p=>{
 let floor=Infinity;
 for(let j=1;j<p.length;j+=3)floor=Math.min(floor,p[j]);
 return floor;
};
const faces=(p,I)=>{
 const a=xyz(p,I).map((n,j)=>j%3===2?n*K:n);
 return Array.from({length:I.length/3},(_,j)=>face(a,j*9));
};
const hit=(A,B)=>{
 let n=0;
 for(const p of A)for(const q of B){
   if(p.x>q.X||p.X<q.x||p.y>q.Y||p.Y<q.y||p.z>q.Z||p.Z<q.z)continue;
   if(touches(p,q,0))n++;
 }
 return n;
};
const mesh=T.prop('sideBasket'),fixed=faces(mesh.P,mesh.I);
const report={species:species.length,crops:all.length,paired:0,portions:0,tracks:0,docked:0,maxGrip:0};
for(const c of all){
 for(let i=56;i<85;i++){
  const {a,b,f,other}=get(c,i/100),p=into(b,f),label=c+' '+i;
  if(i===56){
   const batches=detached(xyz(f.shape.P,f.shape.I).map((v,k)=>k%3===2?v*K+3:v),.003);
   assert.equal(batches.length,1,label+' 道具分离');
   report.portions++;
  }
  const floor=bottom(p),candidates=fixed.filter(q=>q.Y>=floor);
  if(other){
   const q=into(b,other),shell=faces(q,other.shape.I);
   assert(Math.abs(bottom(q)+.097)<.001,label+' 原有的蛋未落稳');
   assert.equal(hit(shell,fixed),0,label+' 原有的蛋穿篮');
   candidates.push(...shell);
  }
  const count=hit(faces(p,f.shape.I),candidates);
  assert.equal(count,0,label+' 与篮或另一颗蛋相交');
  assert(floor>=-.103,label+' 穿底 '+floor);
  report.tracks++;
 }
}
for(const sp of species)for(const c of all){
 for(const t of [.641,.749,.751,.753,.815,.956]){
  const {a,b,f}=get(c,t,sp),label=sp+' '+c+' '+t;
  assert.equal(b.shape,mesh);
  for(const [i,v] of a.actualGrips.entries()){
   if(i===0&&t===.956){
    // 已放回胯侧。掌指先展开，再离开侧耳。此时不能继续把它标为握住。
    assert.equal(v,null,label+' 松手后还锁在侧耳上');
    const u=(.981-t)/(.981-.913),release=.342*(1-u*u*(3-2*u))*a.frame.rig.style.scale;
    assert(Math.abs(R.near(a.fieldTargets[0],a.frame.fore[0])-release)<.00001,label+' 松手行程不符');
    continue;
   }
   const gap=R.near(v,a.frame.fore[i]);
   report.maxGrip=Math.max(gap,report.maxGrip);
   assert(gap<.004,label+' 手与握点脱节 '+gap);
  }
  const p=into(b,f),floor=bottom(p);
  if(t>=.815){
   assert(Math.abs(floor+.097)<.001,label+' 未随篮落稳 '+floor);
   report.docked++;
  }else assert(floor>-.097,label+' 提前穿底 '+floor);
  if(t===.749&&(c==='corn'||c==='sunflower')){
   R.pair(a,true);
   report.paired++;
  }
 }
}

function testSkin(){
 const tall=['sunflower','corn','melon','egg','apple'];
 const dense=process.argv.includes('--dense');
 const whole=[.002,.043,.082,.136,.212,.287,.314,.334,.351,.363,.394,.429,.49,.574,.651,.688,.711,.729,.75,.772,.797,.841,.878,.916,.939,.963,.991];
 const selected=[.034,.303,.341,.393,.562,.659,.739,.824,.943,.995];
 const summary=report.skin={species:species.length,frames:0,hold:0,carry:0,loose:0,brush:0,other:0};
 const failures=[];
 for(const sp of species){
  const every=dense||['cat','chick','tiger'].includes(sp);
  for(const c of every?all:tall)for(const t of every?whole:selected){
   const {a}=get(c,t,sp),d=R.draw(a,false,false),parts=propBatches(a,d);
   const contacts=overlap(d.cloth,parts),tray=Object.keys(contacts[0]),fruit=Object.keys(contacts.at(-1));
   // 接触不能再以左右掌穿进篮带来证明。用正式蒙皮到侧耳的最近距，并双向检查所有穿面。
   const grip=t>=.127&&t<=.873;
   const cuts=crossing(a.frame.mesh,a.objects[0],false,false);
   const left=grip&&fingers(a.frame.mesh,0,surface(a.objects[0])).hand<=.004;
   const right=fruit.some(k=>/^(finger|thumb|paw)R/.test(k));
   const brush=tray.some(k=>/^(finger|thumb|paw)R/.test(k));
   const holding=t>=.361&&t<=.664;
   const loose=grip&&!left||holding&&!right;
   const other=!!(cuts.袖||cuts.器柄)||contacts.some(item=>Object.keys(item).some(k=>!/^(finger|thumb|paw)/.test(k)));
   summary.frames++;summary.carry+=Number(left);summary.hold+=Number(holding&&right);
   summary.loose+=Number(loose);summary.brush+=Number(brush);summary.other+=Number(other);
   if((loose||brush||other)&&failures.length<30)failures.push({sp,c,t,contacts,cuts,left,right});
  }
 }
 if(failures.length){
  for(const item of failures)console.log(JSON.stringify(item));
  assert.fail(JSON.stringify(summary));
 }
}
if(process.argv.includes('--skin')||process.argv.includes('--dense'))testSkin();
console.log(JSON.stringify(report,null,2));
