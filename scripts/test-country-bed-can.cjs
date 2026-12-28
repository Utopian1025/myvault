// node scripts/test-country-bed-can.cjs 输出目录 [all|cat,chick] [--dense]
// 两侧进场。核对壶身、提耳和手袖真实三角面，量出水线与壶嘴、垄顶的距离。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const R=require('./inspect-traveler.cjs')(),P=require('./load-landscapes.cjs')(R.ctx);
const {COUNTRY3D:C,TRAVEL_KIT:T,DEST:D,EQUIPMENT:E}=P;
const {surface,fingers}=require('./contact-surface.cjs'),{crossing}=require('./vessel-crossings.cjs');
const out=process.argv[2],list=process.argv[3]||'cat,chick,crab,polarbear',dense=process.argv.includes('--dense');
const species=list==='all'?Object.keys(P.SPECIES):list.split(',');
const report={species,dense,poses:0,pairs:0,grips:0,drops:0,landed:0,source:0,maxGrip:0,minDrop:99,maxAngle:0,bad:0,issues:[]};
const n=x=>+x.toFixed(5),id='garden';
for(const side of [-1,1])for(const sp of species){
 const s=C.sites(id)[side<0?0:3],{u,v}=s,p=R.pet(sp);
 const q={u,v:v+side*1.86,z:.75,lv:1},z=D.surfZ(id,u,v),yaw=-side*Math.PI/2;
 const fp={q,p,yaw,pitch:-.723,work:{k:'country',verb:'water',pk:s.pk,id,site:s,origin:[q.u,q.v]}};
 const frames=dense?85:23;
 let soil=0,spout=0;
 for(let j=0;j<frames;j++){
   const t=(j+.137)/frames;
   const a=R.make(fp,{kind:'water',dur:1.1,el:t*1.1},{id});
   const fail=(tag,data)=>{if(report.issues.length<10)report.issues.push({sp,side,t:n(t),tag,data});report.bad++;};
   if(j===Math.floor(frames/2)){R.pair(a);report.pairs++;}
   const f=a.frame,skin=P.FOLK_BODY.clothPose(f),o=a.objects.find(o=>o.key==='bedCan');
   assert(o,'实用工位没有双耳壶');
   const cuts=crossing(skin,o,false,false);
   if(cuts.器柄||cuts.袖)fail('器具穿掌袖',cuts);
   const w=surface(o);
   for(const h of [0,1]){
     const gap=fingers(skin,h,w).hand;
     if(!a.actualGrips[h]||gap>.004)fail('提耳脱手',{h,gap});
     report.maxGrip=Math.max(report.maxGrip,gap);report.grips++;
   }
   const k=o.transform;
   const point=(p,i=T.pt({...k,p:[0,0,0]},p))=>o.at.map((x,j)=>x+o.scale*i[(j+2)%3]);
   const tip=point([0,.548,1.869]),fill=point([0,.49,.314]);
   report.maxAngle=Math.max(report.maxAngle,n(Math.acos(k.r[4])*180/Math.PI));
   for(const d of a.objects.filter(o=>o.key==='drop')){
     const [x,y,h]=E.world(f,d.at);
     const near=R.near(d.at,tip);
     if(near<.132)spout++;
     if(h-z<.542){
       if(Math.abs(x-u)>1.19||Math.abs(y-v-side*.562)>.21||h-z<.452)fail('水珠落到垄外',{x,y,h,z});
       soil++;
     }
     if(t<.31||t>.922)fail('开合时漏水',{t});
     if(t>.38&&t<.663&&tip[2]>fill[2]-.41)fail('壶嘴倒得不够',{tip,fill});
     ++report.drops;report.minDrop=Math.min(report.minDrop,h-z);
   }
   ++report.poses;
 }
 assert(spout>0&&soil>0,'水必须从壶口落到垄上 '+sp+' '+side);
 report.landed+=soil;report.source+=spout;
}
fs.mkdirSync(out,{recursive:true});
fs.writeFileSync(path.join(out,'spray.json'),JSON.stringify(report,null,2));
console.log(JSON.stringify(report,null,2));
assert.equal(report.bad,0);
