// node scripts/test-steam-grip.cjs --all --strict
// 用两只手的真实网格检查取水、跨钵沿、倾勺和水柱落点。只使用隔离存档。
'use strict';
require('node:os').setPriority(16);
const assert=require('node:assert/strict');
const {tree,box,query}=require('./nearby-triangles.cjs');
const {R,P,F,castle,names,stations,clean,placement,render}=require('./castle-seat-fixture.cjs');
const K=2.83/1.155;
const pr=placement(stations.find(p=>p.id===120));
pr.floor=F.Z[pr.at[2]];
castle.econ.fort={fuel:41};P.CIV.st=()=>({water:42,reserve:47});
function* faces(batch){
  const {t,p}=batch,{I}=t;
  const pt=i=>[p[i*3],p[i*3+1],p[i*3+2]];
  for(let i=0;i<I.length;i+=3){
    const f=box(pt(I[i]),pt(I[i+1]),pt(I[i+2]));
    f.kind=t.muscle?t.slots[t.muscle[I[i]]]:'solid';
    f.index=i/3;
    yield f;
  }
}
function hits(body,target,op){
  for(const f of faces(body))query(target,f,p=>op(f,p));
}
const totals={runs:0,poses:0,tools:0,pairs:0,contact:0,joint:0,arc:0,hits:0,source:0};
const samples=process.argv.includes('--dense')?Array.from({length:98},(_,i)=>i/60):
  [0,.056,.097,.13,.162,.195,.235,.286,.318,.347,.383,.421,.454,.474,.511,.566,.623,.716,.808,.942,1.199,1.419,1.589];
for(const sp of names){
  const s=pr.spot,[x,y]=pr.at;
  assert(P.FOLK_RIG.wear[sp],'未知物种 '+sp);
  const {fp}=render(pr,sp,{part:'seat',t:1.28,yaw:Math.atan2(s.v-y,s.u-x)});
  const h=fp.hearth;h.hot=true;
  const issues={},soft={},raw={};
  let dipped=false,arc=0,grip=0;
  for(const t of [-.643,-.529,-.431,-.362,-.27,-.154,-.113,-.061,...samples]){
    h.state=t<0?'steam':'ladle';h.time=t<0?.67+t:t;h.t=t<0?.67+t:1.34+t;h.contact=t>=.675;
    const a=R.make(fp,{t:1.28+t},{snap:true}),f=a.frame,pair=t===0||Math.abs(t-.235)<.005||Math.abs(t-.716)<.005;
    const mesh=pair?R.pair(a,false):R.draw(a,false,false);
    const kit=key=>a.objects.find(o=>o.key===key);
    const item=key=>{
      const t=kit(key)?.shape;
      if(!t)return;
      // 小于提交批次阈值的水线由引擎展开到直接绘制缓冲，按实际物品次序截取。
      const batch=mesh.batches.find(b=>b.t===t||b.t.I===t.I);
      if(batch)return batch;
      let start=0;
      for(const it of a.objects){
        if(it.shape===t)break;
        if(!mesh.batches.some(b=>b.t.I===it.shape.I))start+=it.shape.I.length*3;
      }
      const n=t.I.length,p=mesh.m.p.slice(start,start+n*3);assert.equal(p.length,n*3);
      return {p,t:{I:Array.from({length:n},(_,i)=>i)}};
    };
    const scoop=item('steam-ladle'),pail=item('steam-bowl'),source=item('steam-source'),water=item('steam-scoop'),jet=item('steam-arc');
    assert(scoop&&pail&&source,'缺少木勺、水钵或水源');
    const record=(k,batch,n=1)=>{const q=batch[k]||={n:0,t};q.n+=n;};
    const src=tree([...faces(source)]),rim=tree([...faces(pail)]),cup=tree([...faces(scoop)]);
    hits(scoop,src,()=>{dipped=true;totals.source++;});
    hits(scoop,rim,()=>record('勺与木钵',issues));
    hits(mesh.cloth,rim,b=>record('钵 '+b.kind,raw));
    hits(mesh.cloth,cup,b=>record('勺 '+b.kind,raw));
    hits(mesh.head,rim,()=>record('钵与头',issues));
    hits(mesh.head,cup,()=>record('勺与头',issues));
    if(jet)hits(mesh.cloth,tree([...faces(jet)]),b=>record('水柱与'+b.kind,issues));
    for(const [j,id,pt] of [[0,'steam-bowl',[-1.094,-.163,0]],[1,'steam-ladle',[1.181,.2303,0]]]){
      const o=kit(id),{transform:tr,scale,at}=o,r=tr.r,[X,Y,Z]=pt;
      const g=[2,0,1].map(i=>(r[i]*X+r[i+3]*Y+r[i+6]*Z)*scale*tr.k);
      const d=Math.hypot(...g.map((u,i)=>at[i]+u-f.fore[j][i]));grip=Math.max(grip,d);
      if(d>1e-5)record(id+' 空握',issues);
      totals.tools++;
    }
    if(water&&!dipped)record('入水前勺里已有水',issues);
    if(jet&&!dipped)record('没有舀到水',issues);
    if(t>.693&&t<.803){
      assert(jet,'落水时没有水柱');
      let e=1e4;
      for(let i=0;i<jet.p.length;i+=3){
        e=Math.min(e,Math.hypot((jet.p[i]-h.target[0])*K,(jet.p[i+1]-h.target[1])*K,jet.p[i+2]-h.target[2]));
      }
      arc=Math.max(arc,e);if(e>.112)record('水柱未到石面',issues);
    }
    totals.poses++;if(pair)totals.pairs++;
  }
  for(const [k,v] of Object.entries(raw)){
    if((k.startsWith('钵')&&/L/.test(k)||k.startsWith('勺')&&/R/.test(k))&&/paw|finger|thumb/i.test(k)){soft[k]=v;totals.contact+=v.n;}
    else issues[k]=v;
  }
  assert(dipped,'勺没有碰到水面');
  const count=Object.keys(issues).length;
  console.log(clean({sp,grip,arc,count,issues,soft}));
  totals.runs++;totals.hits+=count;totals.joint=Math.max(totals.joint,grip);totals.arc=Math.max(totals.arc,arc);
}
console.log(clean(totals));
if(process.argv.includes('--strict')&&totals.hits)process.exitCode=1;
