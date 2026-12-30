// node scripts/test-window-linen.cjs OUT [--fort=..] [--audit]
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const [dir]=process.argv.slice(2),arg=process.argv.find(q=>q.startsWith('--fort='))?.slice(7);
const {P,load,econ}=require('./isolated-castle.cjs')();
load('js/coffee3d');
let room;
const panels=new Map();
P.linenPanel=(m,p,from,to,first)=>{
  const A=p(0,0,0),B=p(1,0,0),C=p(0,0,1),D=p(1,0,1);
  const key=[...A,...B].map(x=>x.toFixed(5)).join('/');
  if(panels.has(key))return;
  const width=Math.hypot(A[0]-B[0],A[1]-B[1]);
  const along=[B[0]-A[0],B[1]-A[1]],h=Math.hypot(...along);
  const out=[-along[1]/h,along[0]/h],dot=q=>out[0]*q[0]+out[1]*q[1];
  const gauge=(dot(C)+dot(D)-dot(A)-dot(B))/2;
  const row={room,width,span:to-from,pieces:(m.m.length-first)/3,near:1,far:0,hem:Infinity,drop:-Infinity,tip:0,sill:0,face:0,offset:0};
  for(let i=first;i<m.m.length;i++){
    const r=3*i,x=m.p[r]-m.ox,y=m.p[r+1]-m.oy,z=m.p[r+2]-m.oz-A[2];
    // 外接房间建模已绕母房旋转，但窗台参数仍是局部坐标。
    const r0=P.FORT.RM[room];
    const [u,v]=r0.hut?P.FORT.toL(r0,x,y):[x,y];
    const d=-dot([u-A[0],v-A[1]])/gauge;
    assert([x,y,z,d,...m.c.slice(r,r+3),...m.n.slice(r,r+3)].every(Number.isFinite));
    if((m.m[i]&31)!==P.g3.MAT.cloth)continue;
    row.near=Math.min(row.near,d);row.far=Math.max(row.far,d);
    row.hem=Math.min(row.hem,z-from);row.drop=Math.max(row.drop,z-to);
    if(d<.316)row.face++;
    if(z<=from+.025&&d<.398)row.sill++;
    if(d>.618)row.offset++;
    const size=Math.hypot(...m.n.slice(r,r+3));
    if(size<.95||size>1.05)row.tip++;
  }
  const r=P.FORT.RM[room];
  const world=([u,v,h])=>[...(r.hut?P.FORT.toW(r,u,v):[u,v]),h];
  row.aim=world(p(.856,from+1.27,-.414));
  row.base=world(p(.628,from+1.27,-.414));
  const N=world(p(.856,from+1.27,-1.414));
  row.normal=[N[0]-row.aim[0],N[1]-row.aim[1]];
  panels.set(key,row);
};
load('js/fort',s=>(arg?fs.readFileSync(arg,'utf8'):s).replace(/\r\n/g,'\n')
  .replace('  function linenTie(m,p,from,to,col) {','$& const initialLinen=m.m.length;')
  .replace('  }\n  // 每扇窗仍用原来的拾取编号','    PP.linenPanel(m,p,from,to,initialLinen);\n$&'));
const F=P.FORT;
for(const r of F.ROOMS){
  room=r.id;
  for(const side of [-1,1]){
    const cut={focus:room,lv:r.lv,vu:side,vv:side,low:.3};
    F.build({season:'summer',snow:false,furn:econ.layout,cut});
  }
}
const data=[...panels.values()];
fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(path.join(dir,'linen.json'),JSON.stringify(data,null,2));
const total=k=>data.reduce((s,r)=>s+r[k],0);
console.log({panels:data.length,rooms:new Set(data.map(q=>q.room)).size,pieces:total('pieces'),
  near:Math.min(...data.map(r=>r.near)),far:Math.max(...data.map(r=>r.far)),sill:total('sill'),face:total('face'),tip:total('tip'),out:total('offset')});
assert.equal(new Set(data.map(r=>r.room)).size,15);
assert(data.length>=80&&data.every(r=>r.hem<-.083&&Math.abs(r.drop)<.144),'帘头和窗台的收边丢失');
if(!process.argv.includes('--audit'))assert(!data.some(r=>r.sill||r.face||r.tip||r.offset),'帘面、窗台和系带相交，或法线长度异常');
