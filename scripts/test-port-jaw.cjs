// 匹配下颌与颈顶的24/16个实际焊点，检验肩口覆盖、转身时的雅可比、侧脸与瞳孔。
// node scripts/test-port-jaw.cjs OUT [--full] [--before=同版原来的metro3d.js]
'use strict';
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {load}=require('./test-vellora-portrait-detail.cjs');
const args=process.argv.slice(2),out=args[0],full=args.includes('--full'),before=args.find(x=>x.startsWith('--before='))?.slice(9);
const {sin,cos,PI,min,max,hypot,abs}=Math,K=2.83/1.155;
const {draw,ids,PP}=load(before),where=new WeakMap();
const distance=(a,b)=>hypot(a[0]-b[0],a[1]-b[1],(a[2]-b[2])/K);
const read=(T,i)=>[T[i],T[i+1],T[i+2]];
const point=(p,T,r)=>{
 let d=Infinity,j;
 for(let i=r.from;i<r.to;i+=3){
   const k=distance(p,read(T,i));if(k<d){j=i;d=k;}
 }
 return [j,d];
};
function gather(rig){
 const {template:t,ranges:{head,nape},face}=rig;
 if(where.has(t))return where.get(t);
 const {P,I}=t,edge=[],patch=[],anchor=face.rings[0];
 // 在原网格上量缩放，避免沿用某个人物的身高、接头高度或预设坐标。
 let xmax=-Infinity;
 for(let j=nape.from;j<nape.to;j+=3)if(abs(P[j+2]-face.napeJoin)<.00001)xmax=max(xmax,P[j]);
 const scale=xmax/max(...anchor.map(p=>p[0]));
 assert(Number.isFinite(scale)&&scale>0);
 for(const p of anchor){
   const [a,d]=point(p,P,head);assert(d<.00001);
   const [b,d2]=point([p[0]*scale,p[1]*scale+.027,p[2]*scale+face.napeBase],P,nape);
   assert(d2<.00001);
   edge.push([a,b]);
 }
 const vector=(P,a,b)=>[P[b]-P[a],P[b+1]-P[a+1],(P[b+2]-P[a+2])/K];
 const form=(P,a,b,c)=>{
   const x=vector(P,a,b),y=vector(P,a,c);
   return [x[1]*y[2]-x[2]*y[1],x[2]*y[0]-x[0]*y[2],x[0]*y[1]-x[1]*y[0]];
 };
 for(let j=0;j<I.length;j+=3){
   const a=3*I[j],b=3*I[j+1],c=3*I[j+2];
   if(a>=nape.from&&a<nape.to){
     assert(b>=nape.from&&b<nape.to&&c>=nape.from&&c<nape.to);
     patch.push({a,b,c,area:hypot(...form(P,a,b,c))});
   }
 }
 assert.equal(patch.length,edge.length*6);
 const data={edge,patch,form};where.set(t,data);return data;
}
const profile=(face)=>{
 const rows=face.rings,outline=rows.map(r=>r[r.length/4]);
 const y=z=>{
   let k=1;while(k<rows.length-1&&outline[k][2]<z)k++;
   const a=outline[k-1],b=outline[k];
   return a[1]+(b[1]-a[1])*max(0,min(1,(z-a[2])/(b[2]-a[2])));
 };
 const relief=max(...outline.filter(p=>p[2]>-.384&&p[2]<-.24).map(p=>p[1]))-.5*(y(-.161)+y(-.46));
 return {relief};
};
const summary={rows:[],issues:[],poses:0,joined:0,triangles:0};
for(let i=10;i<ids.length;i++){
 const id=ids[i],row={id,gap:0,areaRatio:12,low:1,look:[],angle:0,delta:0};summary.rows.push(row);
 for(const d of full?[1.386,2.4,3.95,8.621]:[1.574,8.263])for(const season of full?['summer','winter']:['summer']){
   for(let j=0;j<(full?20:8);j++){
     const a=1.13*sin(j*2.71+.534),u=d*sin(a),v=d*cos(a),t=j*.578+.0662*i;
     const player={u,v,z:0},eye=[u,v,[2.89,4.87,5.836,6.748,8.611][j%5]];
     const meet={gaze:j%4===1?.56:1,feet:[0,0],lift:[0,0],weight:1,eye};
     const actor={working:j%4===2,talk:j%4===3?.887:0,walking:j%4===1,pace:j*.379,step:j%4===1?.685:0,meet};
     const {rig,local}=draw(i,t,actor,{player,season,remote:false});
     if(!rig.ranges.nape){if(before)continue;throw Error(id+' 缺颈部');}
     const {P,N,face,scale}=rig;
     const {edge,patch,form}=gather(rig);
     if(!j&&d<3)row.profile=profile(face);
     summary.poses++;summary.joined+=edge.length;summary.triangles+=patch.length;
     for(const [a,b]of edge)row.gap=max(row.gap,distance(read(P,a),read(P,b)));
     for(const {a,b,c,area} of patch){
       const normal=form(P,a,b,c),A=hypot(...normal),ratio=A/area/scale/scale;
       if(ratio<row.areaRatio){row.areaRatio=ratio;row.pose={d,season,j,eye};}
       const n=normal.reduce((s,v,j)=>s+v*(N[a+j]+N[b+j]+N[c+j]),0)/(3*A);
       if(n<row.low){row.low=n;row.fold={d,season,j,eye};}
     }
     const [x,y,z]=local(rig.ranges.gaze.from);
     if(y>.27&&j%4!==1){
       // 静态眼位也要按头模的当下宽度计算，不把脸宽变化误算成眼珠转动。
       const drift=x-rig.template.P[rig.ranges.gaze.from]*PP.qaHead.span;
       if(abs(a)>.981){row.look.push({a,drift});row.angle+=abs(a);row.delta+=drift*Math.sign(a);}
     }
   }
 }
 if(row.gap>1.8e-5||row.areaRatio<.069||row.low<=0)summary.issues.push([id,row.gap,row.areaRatio,row.low]);
 if(!row.profile||row.profile.relief<.04||row.profile.relief>.087)summary.issues.push([id,'鼻尖与脸颊',row.profile]);
 if(!row.look.length||row.delta/row.look.length<=.003)summary.issues.push([id,'侧身视线未跟向来人',row.delta,row.look.length]);
}
fs.mkdirSync(out,{recursive:true});
fs.writeFileSync(path.resolve(out,'jaw.json'),JSON.stringify(summary,null,2));
console.log('poses',summary.poses,'seams',summary.joined,'triangles',summary.triangles,'issues',summary.issues.slice(0,9));
if(!before)assert.deepEqual(summary.issues,[]);