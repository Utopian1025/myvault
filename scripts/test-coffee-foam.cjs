// node scripts/test-coffee-foam.cjs [证据目录]
// 从真实组装的器具反求所有拉花顶点在泡沫坐标里的高度。必须随液面升降，不能只在满杯时看起来正确。
'use strict';
const {frame}=require('./test-coffee-paws.cjs');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const samples=[],faults=[],templates=new Set();
let tested=0,under=0,aloft=0,maxRadius=0,low=Infinity,high=-Infinity;
function check(verb,t,drink,art,sips,coat='cat'){
  const {a}=frame(verb,t,{drink,art,sips,species:coat});
  const i=a.objects.findIndex(o=>o.key?.startsWith('art/'));
  if(!a.objects[i]||i<1||a.objects[i].key?.startsWith('mist/')){
    if((verb==='art'&&t>.73)||verb==='carry'||verb==='sip'&&sips>1)faults.push({verb,drink,t,art,sips,why:'杯面缺图'});
    return;
  }
  const face=a.objects[i-1],surface=face.transform,motif=a.objects[i],stamp=motif.transform;
  templates.add(motif.shape);
  const U=surface.r,V=stamp.r,P=motif.shape.P;
  const normal=drink==='cappuccino'?.142:.03;
  // 由器物自己的空间反推，不依赖相机、屏幕或固定颜色。
  let bottom=Infinity,top=-Infinity,clipped=0;
  const base=stamp.p.map((v,j)=>v-surface.p[j]);
  for(let j=0;j<P.length;j+=3){
    const x=P[j]*(stamp.sx??1),y=P[j+1],z=P[j+2]*(stamp.sz??1);
    const delta=d=>(base[d]+(V[d]*x+V[d+3]*y+V[d+6]*z)*stamp.k)/surface.k;
    const X=delta(0),Y=delta(1),Z=delta(2);
    const axis=d=>U[d]*X+U[d+1]*Y+U[d+2]*Z;
    const r2=axis(0)**2+axis(6)**2;
    const gap=axis(3)-(.026+normal*(1-r2));
    if(!Number.isFinite(gap))throw Error('无效坐标');
    tested++;if(gap<.0001){under++;clipped++;}if(gap>.034)aloft++;
    maxRadius=Math.max(maxRadius,Math.sqrt(r2));
    top=Math.max(top,gap);bottom=Math.min(bottom,gap);
  }
  low=Math.min(low,bottom);high=Math.max(high,top);
  const m={verb,t,drink,art,sips,bottom,top,clipped,n:P.length/3};
  samples.push(m);
  if(bottom<.0001||top>.034)faults.push(m);
}
for(const drink of ['latte','cappuccino'])for(const art of ['heart','leaf','rosette']){
  for(let k=0;k<=40;k++)check('art',k/40,drink,art,3);
  for(const n of [3,2,1]){
    check('carry',.5,drink,art,n);
    for(let k=0;k<=22;k++)check('sip',k/22,drink,art,n);
  }
}
// 从拉坯的实际分段重建内壁。耳根要埋进外壁，同时不能像一块白色小楔子露到杯内。
function checkHandle(drink){
  const {m:{P,I}}=frame('carry',.1,{drink}).items[0];
  const dist=j=>Math.hypot(P[j*3],P[j*3+2]);
  let n=1;
  while(n<96&&(Math.abs(P[(1+n)*3+2])>1e-6||P[(1+n)*3]<0))n++;
  assert(n===60,'杯唇细分 '+n);
  const rings=[[P[1],0]];
  let j=1;
  for(;j<P.length/3&&dist(j)>.00001;j+=n)rings.push([P[j*3+1],dist(j)]);
  rings.push([P[j*3+1],0]);
  const root=j+1,lip=rings.findIndex((a,i)=>i>0&&a[0]>0&&a[0]>rings[i+1][0]);
  const cross=(rows,h)=>{for(let k=1;k<rows.length;k++){
    const [v,r]=rows[k-1],[w,t]=rows[k];
    if(v<=h&&w>=h)return r+(t-r)*(h-v)/(w-v);
  }return 0};
  const outer=rings.slice(0,lip+1),inner=rings.slice(lip).reverse();
  let minRoom=Infinity,contact=[0,0],total=0,worst=[];
  function probe(x,h,z){
    if(x<.203||Math.abs(z)>.115||h<-.36)return;
    total++;
    const a=Math.atan2(z,x),d=2*Math.PI/n,angle=a-d*Math.floor(a/d);
    const r=Math.hypot(x,z)*Math.cos(angle-d*.5)/Math.cos(d*.5);
    const inside=cross(inner,h),outside=cross(outer,h);
    if(r<outside-.003&&r>inside+.001)contact[Number(h>0)]++;
    if(inside>0&&r-inside<minRoom){minRoom=r-inside;worst=[x,h,z];}
  }
  const pos=(j,k)=>P[3*j+k];
  for(let t=0;t<I.length;t+=3){
    const i=I[t],k=I[t+1],l=I[t+2];
    if(i<root||k<root||l<root)continue;
    for(const [a,b] of [[i,k],[k,l],[l,i]]){
      probe(pos(a,0),pos(a,1),pos(a,2));
      probe(...[0,1,2].map(u=>(pos(a,u)+pos(b,u))*.5));
    }
    probe(...[0,1,2].map(u=>(pos(i,u)+pos(k,u)+pos(l,u))/3));
  }
  const ends=[];
  // 圈足后的第一环和末环，找外侧第一枚封釉圈之前的 32 环杯耳。
  for(const end of [root+30*5,root+30*5+31*12]){
    const gap=Array.from({length:12},(_,k)=>cross(outer,pos(end+k,1))-dist(end+k));
    ends.push([Math.min(...gap),Math.max(...gap)]);
  }
  const q={drink,total,contact,minRoom,ends,worst};
  if(!total||!contact.every(Boolean)||minRoom<.002||ends.some(([x])=>x<.001))faults.push(q);
  return q;
}
const joints=['latte','cappuccino','espresso'].map(checkHandle);
const stats={joints,frames:samples.length,templates:templates.size,tested,under,aloft,maxRadius,low,high,problems:faults.length};
console.log(JSON.stringify(stats));
if(process.argv[2]){
  fs.mkdirSync(process.argv[2],{recursive:true});
  fs.writeFileSync(path.join(process.argv[2],'foam.json'),JSON.stringify({stats,faults,samples},null,2));
}
assert(templates.size===6&&maxRadius<.95);
assert.equal(faults.length,0,JSON.stringify(faults[0]));
