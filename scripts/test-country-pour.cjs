// node scripts/test-country-pour.cjs [--dense]
// 沿用 country-sights-82a 中从地图抵达的三个实际站位。直接比较握点、袖口和倾倒轨迹。
'use strict';
const assert=require('node:assert/strict'),R=require('./inspect-traveler.cjs')(),P=R.P,T=R.T;
require('./load-landscapes.cjs')(R.ctx);
const {overlap,propBatches}=require('./surface-contact.cjs');
const work=(c,t,sp='cat')=>{
 const [id,pk]=c==='fleece'?['pasture',7132]:c==='milk'?['pasture',7131]:['orchard',7123];
 const site=P.COUNTRY3D.sites(id).find(s=>s.pk===pk);
 const [u,v,z,yaw,pitch]=stations[pk];
 const fp={p:R.pet(sp),q:{u,v,z,lv:1},yaw,pitch,work:{k:'country',id,pk,verb:c,site,record:{}}};
 const dur=c==='milk'?1.83:c==='fleece'?1.48:1;
 const a=R.make(fp,{kind:c==='milk'?'use':'harvest',dur,el:t*dur},{id}),draw=R.draw(a,false,false);
 const prop=propBatches(a,draw);
 const o=overlap(draw.cloth,prop);
 return {a,o,prop,draw};
};
const stations={
 7123:[34.882735572350576,33.61726442764943,.75,-.583203943254115,-.5382666932950055],
 7131:[21.249874808466068,30.076084565319125,.75,-1.5186458887453052,-.543538434110555],
 7132:[16.148897642344263,33.061189279731934,.75,2.869592653589792,-.3803254414944573],
};

const point=(o,v)=>{
 const q=T.pt({...o.transform,p:[0,0,0]},v);
 return o.at.map((x,k)=>x+o.scale*q[(k+2)%3]);
};
const nearest=(p,a,b)=>{
 const d=b.map((x,k)=>x-a[k]),norm=Math.hypot(...d);
 const t=Math.max(0,Math.min(1,d.reduce((z,y,k)=>z+y*(p[k]-a[k]),0)/(norm*norm)));
 return R.near(p,a.map((n,k)=>n+d[k]*t));
};

const dense=process.argv.includes('--dense'),species=Object.keys(P.SPECIES);
const report={species:species.length,frames:0,paired:0,grips:0,missed:0,collisions:0,drops:0,height:Infinity,worst:0,
  liquid:0,tilt:0,edge:0,low:0,first:Infinity,last:-Infinity,spread:{milk:Infinity,hive:Infinity}};
function points(o){
 const result=[],v=o.shape.P;
 for(let i=0;i<v.length;i+=3)result.push(point(o,v.subarray(i,i+3)));
 return result;
}
const issues=[];
for(const sp of species)for(const c of ['hive','milk','fleece']){
 const many=dense||['cat','chick','frog','tiger','zebra','penguin'].includes(sp);
 const times=many?Array.from({length:49},(_,i)=>(i+.2)/49):[.03,.088,.175,.327,.479,.532,.646,.737,.798,.87,.928,.992];
 for(const t of times){
  const {a,o,prop,draw}=work(c,t,sp);
  let fail='';
  if(o.some(item=>Object.keys(item).some(k=>!/^(finger|thumb|paw)/.test(k)))||
    Object.keys(o[0]).some(k=>k.includes('R'))||Object.keys(o[1]).some(k=>k.includes('L'))){
    report.collisions++;fail='袖口、身体或对侧器具相交';
  }
  if(t>.19&&t<.81){
   for(let i=0;i<2;i++){
    const side=i?'R':'L';
    const touching=x=>Object.keys(x).some(k=>k.includes(side));
    if(!touching(o[i])&&!touching(overlap(draw.cloth,[prop[i]],.004)[0])){
     report.missed++;fail='未碰到握持物 '+side;
    }
    report.grips++;
   }
  }
  const [vessel,handle,...drops]=a.objects;
  if(c==='milk'){
   const surface=drops.pop();
   assert.equal(surface.key,'measuredMilk');
   const flat=points(surface).map(p=>(p[2]-handle.at[2])/handle.scale);
   assert(flat.length>=4&&Math.max(...flat)<.241&&Math.min(...flat)>-.24);
   report.tilt=Math.max(report.tilt,Math.max(...flat)-Math.min(...flat));
   if(t<.27)report.first=Math.min(report.first,...flat);
   if(t>.92)report.last=Math.max(report.last,...flat);
   report.liquid++;
  }
  if(c==='fleece'){
   if(t>.45)assert.equal(drops[0]?.key,'wool');
  }else if(drops.length){
   const milk=c==='milk';
   const mouth=point(vessel,[0,.441,0]);
   let lip=point(handle,[-.535,-.165,0]);
   if(milk){
    // 从最靠近源头的一滴反求出液口，独立对照杯口十四条真实的棱和最低顶点。
    const rim=points(handle).filter((p,i)=>Math.abs(handle.shape.P[i*3+1]-.26)<.000001);
    assert.equal(rim.length,14);
    const i=drops.findIndex((_,j)=>(t*3.861+j/drops.length)%1<.175);
    const flow=(t*3.861+i/drops.length)%1;
    lip=mouth.map((x,k)=>x+(drops[i].at[k]-x)/(1-flow));
    report.edge=Math.max(report.edge,Math.min(...rim.map((p,i)=>nearest(lip,p,rim[(i+1)%rim.length]))));
    report.low=Math.max(report.low,(lip[2]-Math.min(...rim.map(p=>p[2])))/handle.scale);
   }
   const eyes=a.frame.eye;
   const u=p=>(p[1]-eyes[1])/((p[0]-eyes[0])*Math.cos(a.gaze.pitch)+(p[2]-eyes[2])*Math.sin(a.gaze.pitch));
   report.spread[c]=Math.min(report.spread[c],u(a.actualGrips[1])-u(a.actualGrips[0]));
   report.height=Math.min(report.height,lip[2]-mouth[2]);
   assert.equal(drops.length,milk?6:3);
   for(const d of drops){
    assert.equal(d.key,milk?'dropMilk':'nectar');
    const n=nearest(d.at,lip,mouth);
    report.worst=Math.max(report.worst,n);report.drops++;
   }
  }
  if(fail&&issues.length<25)issues.push({fail,sp,c,t,o});
  report.frames++;
 }
 const {a}=work(c,.603,sp);R.pair(a,true);report.paired++;
}
for(const i of issues)console.log(JSON.stringify(i));
console.log(JSON.stringify(report,null,2));
assert.equal(issues.length,0);
assert(report.height>.05&&report.worst<.002&&report.drops>900);
assert(report.tilt<.00001&&report.edge<.0001&&report.low<.01);
assert(report.first>.12&&report.last<-.04&&report.liquid*3===report.frames);
assert(report.spread.hive>.095&&report.spread.milk>.095);
