// node scripts/test-sleeve-join.cjs 目录 [all|cat,hippo] [间隔] [动作,...]
// 近眼袖布从内侧看也必须连续。检查真实的卷边、里袖至肘下第四环，排除共享边，不排除相邻裁片。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {box,query,tree}=require('./nearby-triangles.cjs');
const R=require('./shared-pose-fixture.cjs')(),{P}=R;
const [dir,who='cat,monkey,duck,hippo,fox',steps='4',acts='idle,sip,art,water,walk,steam,fleece']=process.argv.slice(2);
const n=+steps;assert(dir&&n>0);fs.mkdirSync(dir,{recursive:true});
const cache=new WeakMap(),report={frames:0,sides:0,panels:0,crossed:0,pairs:{},samples:[]};
function panels(t){
  if(cache.has(t))return cache.get(t);
  const sleeves=['L','R'].map(tag=>{
    const slot=t.slots.indexOf('sleeve'+tag),start=t.muscle.indexOf(slot),end=t.muscle.lastIndexOf(slot)+1;
    const rim=t.muscle.indexOf(slot,start+18*14),ring=(end-rim)/24;
    assert(ring>=10&&Number.isInteger(ring),'袖边索引 '+[start,rim,end,ring]);
    const label=i=>i>=start&&i<start+18*5?'s'+Math.floor((i-start)/18):
      i>=rim&&i<end?'c'+Math.floor((i-rim)/24):'';
    const ids=new Set(),tris=[],edges=new Map();
    for(let k=0;k<t.I.length;k+=3){
      const a=t.I[k],b=t.I[k+1],c=t.I[k+2];
      if(!label(a)||!label(b)||!label(c))continue;
      ids.add(a);ids.add(b);ids.add(c);
      const type=label(a)[0]!==label(b)[0]||label(a)[0]!==label(c)[0]?'join':label(a);
      tris.push({a,b,c,type,k:k/3});
      for(const [x,y] of [[a,b],[b,c],[c,a]]){
        const i=Math.min(x,y)*65536+Math.max(x,y);
        edges.set(i,(edges.get(i)||0)+1);
      }
    }
    const holes=[];
    for(const [j,count] of edges){
      if(count===2)continue;
      if(count===1&&label(j>>16)==='s4'&&label(j&65535)==='s4')continue;
      holes.push([j>>16,j&65535,count]);
    }
    assert.equal(holes.length,0,'衣片脱缝或重复面 '+JSON.stringify(holes.slice(0,4)));
    assert.equal(tris.filter(t=>t.type==='join').length,42);
    return {tag,start,rim,end,ids:[...ids],tris};
  });
  cache.set(t,sleeves);return sleeves;
}
for(const id of who==='all'?Object.keys(P.SPECIES):who.split(',')){
  const p=R.pet(id);
  for(const action of acts.split(','))for(let i=0;i<=n;i++){
    const f=R.step(id,action,4+i/n,i/n,{p}).a.frame;
    const skin=P.FOLK_BODY.clothPose(f),{t,P:v}=skin;
    report.frames++;
    for(const side of panels(t)){
      report.sides++;
      const V=[];
      for(const j of side.ids)V[j]=[v[3*j],v[3*j+1],v[3*j+2]];
      const items=side.tris.map(t=>({...box(V[t.a],V[t.b],V[t.c]),tri:t}));
      const root=tree(items);report.panels+=items.length;
      const total=report.crossed;
      for(const x of items)query(root,x,y=>{
        const a=x.tri,b=y.tri;
        if(a.k>=b.k||a.a===b.a||a.a===b.b||a.a===b.c||a.b===b.a||a.b===b.b||a.b===b.c||a.c===b.a||a.c===b.b||a.c===b.c)return;
        const key=a.type+'-'+b.type;
        report.pairs[key]=(report.pairs[key]||0)+1;
        if(report.samples.length<64&&total===report.crossed)report.samples.push([id,action,i,side.tag,key,a.k,b.k]);
        report.crossed++;
      });
    }
  }
}
fs.writeFileSync(path.join(dir,'join.json'),JSON.stringify(report,null,2));
const {samples,...details}=report;
console.log({...details,samples:samples.slice(0,7)});
if(report.crossed)process.exitCode=1;
