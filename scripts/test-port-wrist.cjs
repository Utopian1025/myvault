// 从袖口到四指的腕面必须连续。测最终送绘的三角面和法线，不从手骨目标反推。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {load}=require('./test-vellora-portrait-detail.cjs'),{tree,box,query}=require('./nearby-triangles.cjs');
const {sin,cos,max,min,abs,hypot}=Math,H=2.83/1.155;
require('node:os').setPriority(14);
const args=process.argv.slice(2),out=args.find(a=>!a.startsWith('--')),full=args.includes('--full');
const before=args.find(a=>a.startsWith('--before='))?.slice(9),{draw,ids}=load(before);
const limit=args.find(a=>a.startsWith('--ids='))?.slice(6).split(',');
const groups=new WeakMap(),failed=[],rows=[],deep=args.includes('--deep'),plans={
  hello:{},walk:{walking:true,step:.919,pace:.753},work:{working:true,busy:true},talk:{talk:.986},
  turn:{working:false,step:.109,sidestep:{angle:.43,phase:1.326,weight:.835}}
};
const point=(a,i)=>[a[i],a[i+1],a[i+2]/H],dot=(u,v)=>u[0]*v[0]+u[1]*v[1]+u[2]*v[2];
const cross=(u,v)=>[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
const diff=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const make=({template:{P:q,I},ranges})=>[0,1].map(j=>{
  const palm=ranges['hand'+j],sleeve=ranges['lower'+j],idx=[],root=[],loop=[];
  const start=q[palm.from+2],rolled=start<-.73,ring=rolled?-.456:-.935;
  for(let v=palm.from;v<palm.to;v+=3)if(abs(q[v+2]-start)<1e-5)root.push(v);
  const known=new Set();
  for(let v=sleeve.from;v<sleeve.to;v+=3)if(abs(q[v+2]-ring)<1e-5){
    const k=q[v]+','+q[v+1];
    if(!known.has(k)){known.add(k);loop.push(v);}
  }
  loop.sort((u,v)=>Math.atan2(q[u+1],q[u])-Math.atan2(q[v+1],q[v]));
  for(let k=0;k<I.length;k+=3){
    const a=I[k]*3;if(a<palm.from||a>=palm.to)continue;
    const t=[a,I[k+1]*3,I[k+2]*3];
    if(t.some(v=>q[v+2]<-.154))idx.push(t);
  }
  return {idx,root,loop,start,rolled};
});
function examine(rig,j,r,sample,deep){
  if(!groups.has(rig))groups.set(rig,make(rig));
  const {idx,root,loop,start}=groups.get(rig)[j];
  r.arms++;
  if(start>-.64||!root.length||!idx.length||!loop.length){r.open++;return;}
  const {P,N}=rig,pos=v=>point(P,v),coords=loop.map(pos);
  const c=[0,1,2].map(a=>coords.reduce((n,p)=>n+p[a]/coords.length,0));
  const n=cross(diff(coords[0],c),diff(coords[1],c));
  // 近腕圈在真实袖口内的投影。姿势转动后仍须有一圈完整被布缘包含。
  for(let i=0;i<coords.length;i++){
    const a=coords[i],b=coords[(i+1)%coords.length],d=cross(n,diff(b,a));
    const length=hypot(...d);
    for(const v of root){
      const gap=dot(diff(pos(v),a),d)/length;
      if(gap<r.cover){r.cover=gap;r.edge={...sample,j,v,i};}
    }
  }
  const skin=[];
  for(const [i,h,k] of idx){
    const a=pos(i),b=pos(h),c=pos(k),axis=cross(diff(b,a),diff(c,a));
    const n=[0,1,2].map(l=>N[i+l]+N[h+l]+N[k+l]),length=hypot(...axis)*hypot(...n);
    const cos=length>1e-12?dot(axis,n)/length:-1;
    if(cos<r.cos){r.cos=cos;r.crease={...sample,j,p:[i,h,k],xyz:[a,b,c],s:[i,h,k].map(t=>rig.template.P[t+2])};}
    if(cos<=0)r.back++;
    if(deep){const t=box(a,b,c);t.key=skin.length;t.index=[i,h,k];skin.push(t);}
    r.faces++;
  }
  if(deep){
    r.dense++;
    const bvh=tree(skin.slice());
    for(const a of skin)query(bvh,a,b=>{
      if(a.key>=b.key||a.index.some(i=>b.index.includes(i)))return;
      r.cuts++;
      r.hit??={...sample,j,a:a.index,b:b.index};
    });
  }
}
for(const [i,id] of ids.entries()){
  if(limit&&!limit.includes(id))continue;
  const row={id,poses:0,arms:0,open:0,cuts:0,faces:0,back:0,dense:0,cover:1,cos:1};
  rows.push(row);
  for(const season of (full?['summer','winter']:['summer']))for(const d of (full?[2.29,8.51]:[2.29])){
    for(const [state,extra] of Object.entries(plans))for(let k=0;k<(full?10:3);k++){
      const ang=sin(.94*k)*.446,offset=.086+1.216*k;
      const t=state==='hello'?.036+.181*k:offset;
      const player={u:sin(ang)*d,v:cos(ang)*d,z:0},eye=[player.u,player.v,5.98];
      const actor={...extra,meet:state==='hello'?{eye,gaze:1,feet:[0,0],lift:[0,0],weight:1}:null};
      const {rig}=draw(i,t,actor,{season,player,remote:state!=='hello'});
      row.poses++;
      for(let j=0;j<2;j++)examine(rig,j,row,{state,k,season,d},deep||k===0||k===6);
    }
  }
  if(row.open||row.cuts||row.back||row.cover<=0)failed.push(id);
}
const sum=key=>rows.reduce((n,r)=>n+r[key],0);
const summary={poses:sum('poses'),arms:sum('arms'),faces:sum('faces'),dense:sum('dense'),open:sum('open'),back:sum('back'),
  cuts:sum('cuts'),cover:min(...rows.map(r=>r.cover)),cos:min(...rows.map(r=>r.cos)),failed};
fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'wrist.json'),JSON.stringify({summary,rows},null,2));
console.log(summary);
if(!before)assert(!failed.length,'手腕、袖边或掌底仍有错接');
