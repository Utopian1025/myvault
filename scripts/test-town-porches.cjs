// node scripts/test-town-porches.cjs 目录。在四季分别取立柱、檐架和近处工艺物件，核实唯一入口与实际承托。
// 按每组连续三角面检查，能经龙骨、绳或枝条回接到静态建筑才算挂牢。
'use strict';
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
require('node:os').setPriority(16);
const out=process.argv[2];assert(out);
const env=vm.createContext({window:{},console,performance,Date}),P=require('./load-landscapes.cjs')(env);
const raw=fs.readFileSync(path.join(__dirname,'../renderer/js/tideGardens.js'),'utf8');
vm.runInContext(raw.replace('  P.SEAWALL={','  P.aim={streetPosts,homestead};P.SEAWALL={'),env);
const {min,max,abs}=Math,Q=P.QUARTER,H=2.83/1.155,tol=.029,sq=tol*tol;
const minus=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const norm=v=>dot(v,v),shift=(a,b,t)=>[a[0]+b[0]*t,a[1]+b[1]*t,a[2]+b[2]*t];
function frame(s,m,near){
  const f=[];
  for(let i=0;i<m.p.length;i+=9){
    const pos=[];
    for(let j=i;j<i+9;j+=3){
      const [x,y]=s.local(m.p[j],m.p[j+1]);
      pos.push([x,y-s.d,(m.p[j+2]-s.z)/H]);
    }
    const lo=[0,1,2].map(k=>min(pos[0][k],pos[1][k],pos[2][k]));
    const hi=[0,1,2].map(k=>max(pos[0][k],pos[1][k],pos[2][k]));
    if(!near&&(hi[1]<-.14||lo[1]>2.2||lo[0]>s.w||hi[0]<-s.w||lo[2]>5.381))continue;
    const e=pos.map((a,i)=>minus(pos[(i+1)%3],a)),n=cross(e[0],e[1]);
    if(norm(n)<1e-15){if(near)throw Error('近景退化面 '+s.id);continue;}
    f.push({pos,e,n,ln:norm(n),lo,hi,kind:m.m[i/3]&31});
  }
  return f;
}
const contained=(p,q)=>q.e.every((e,i)=>dot(cross(e,minus(p,q.pos[i])),q.n)>=-1e-13);
function meets(a,b){
  for(let k=0;k<3;k++)if(a.lo[k]>b.hi[k]+tol||a.hi[k]<b.lo[k]-tol)return false;
  function from(u,v){
    for(let j=0;j<3;j++){
      const p=u.pos[j],d=dot(v.n,minus(p,v.pos[0]));
      if(d*d<sq*v.ln&&contained(p,v))return true;
      const offset=dot(v.n,u.e[j]);
      if(abs(offset)>1e-12){
        const t=-d/offset;
        if(t>=0&&t<=1&&contained(shift(p,u.e[j],t),v))return true;
      }
      for(let i=0;i<3;i++){
        const e=v.e[i],a=minus(v.pos[i],p);
        if(norm(shift(a,e,max(0,min(1,-dot(a,e)/norm(e)))))<sq)return true;
      }
    }
    return false;
  }
  return from(a,b)||from(b,a);
}
function connected(rows,back){
  const n=rows.length,parent=Array.from({length:n+1},(_,j)=>j);
  function find(i){while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;}
  for(let i=0;i<n;i++){
    const a=rows[i];
    for(let j=0;j<i;j++){
      if(find(j)===find(i)||!meets(a,rows[j]))continue;
      parent[find(i)]=find(j);
    }
    if(find(i)!==find(n)&&back.some(b=>meets(a,b)))parent[find(i)]=find(n);
  }
  const lost=new Map();
  for(let i=0;i<n;i++){
    const id=find(i);
    if(id===find(n))continue;
    const e=lost.get(id)||{at:rows[i].pos[0],kind:rows[i].kind,n:0};
    e.n++;lost.set(id,e);
  }
  return [...lost.values()];
}
const base=new P.g3.Mesh();Q.build(base);
const report={rows:[],failed:[]};
for(const id of ['glen','courtyard','stone','woodside']){
  const s=Q.find(id),f=Q.kit.step(s.pt,0,s.d),post=new P.g3.Mesh();
  P.aim.streetPosts(post,s,f);
  const back=frame(s,base,false),posts=frame(s,post,true);
  for(const season of ['spring','summer','autumn','winter']){
    const m=new P.g3.Mesh();P.aim.homestead(m,s,f,season);
    assert(m.p.every(Number.isFinite)&&m.c.every(Number.isFinite));
    const faces=frame(s,m,true),lost=connected(faces,back);
    const risk=[...posts,...faces].filter(p=>p.hi[0]>-.815&&p.lo[0]<.815&&p.lo[2]*H<8.213);
    report.rows.push({id,season,n:faces.length,shell:post.p.length/9,lost,risk:risk.length});
    if(lost.length||risk.length)report.failed.push({id,season,lost,risk:risk.length});
  }
}
fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));
console.log(report.rows.length,report.failed.slice(0,3));assert.equal(report.failed.length,0);
