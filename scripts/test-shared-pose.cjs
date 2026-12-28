// 在同一帧里分别提交完整模型和自己的眼睛看到的模型。
// 指尖、器具和骨骼位置来自游戏本身。实际接触面的近照在 test-shared-actor 和 test-worktable 中留存。
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {M,P,A,step,pet}=require('./shared-pose-fixture.cjs')();
const [out,chosen,selected,limit]=process.argv.slice(2);
const all=Object.keys(P.SPECIES);
const actors=chosen&&chosen!=='all'?chosen.split(','):all;
const modes=(selected&&selected!=='all'?selected:'idle,walk,sit,lie,crouch,swim,glide,carry,rod,wood,sip,snack,water,sow,harvest,art,steam,eat').split(',');
const stages=limit?limit.split(',').map(Number):[.05,.25,.5,.75,.95];
const stats={},cases=[],failures=[];
const round=v=>Math.round(v*1e6)/1e6;
let comparisons=0;
const t0=performance.now();
function frame(a,p,eyes){
  const mesh=new M.Mesh(),batches=[];
  mesh.capturePet=function(t,P,N){
    assert.ok(t.I.length&&t.I.length%3===0);
    const v=P.slice(0,t.P.length),n=N.slice(0,t.P.length);
    for(let i=0;i<v.length;i++)if(!Number.isFinite(v[i]+n[i]))throw Error('顶点或法线无效 '+i);
    batches.push({shape:t,n,v,count:t.I.length/3});
    return true;
  };
  mesh.capturePet.eyelids=true;
  assert.ok(A.draw(mesh,p,a,eyes)&&batches.length,'骨架未提交');
  return {verts:mesh.p,batches};
}
function checkSame(a,p){
  const m=frame(a,p,false),v=frame(a,p,true);
  const h=m.batches.findIndex(b=>b.shape===a.frame.face.headMesh.t);
  assert.ok(h!==-1,'全身遗漏头部');
  m.batches.splice(h,1);
  assert.ok(!v.batches.some(b=>b.shape===a.frame.face.headMesh.t),'镜头穿过头骨');
  assert.ok(m.batches.length===v.batches.length,'器物批次发生变化');
  assert.deepEqual(m.verts,v.verts,'道具或系绳位置发生变化');
  for(let i=0;i<m.batches.length;i++){
    const x=m.batches[i],y=v.batches[i];
    assert.ok(x.shape===y.shape&&x.count===y.count&&y.count>0,'几何或三角形数异常');
    assert.deepEqual(x.v,y.v,'顶点漂移');assert.deepEqual(x.n,y.n,'法线漂移');
  }
  comparisons++;
}
for(const id of actors){
  const p=pet(id);
  for(const mode of modes){
    const moments=['idle','carry','rod','wood','walk','sit','lie','crouch','swim','glide'].includes(mode)?[.5]:stages;
    for(const u of moments){
      const key=[id,mode,u].join('/');
      try{
        const {a,r}=step(id,mode,1,u,{p});
        const f=a.frame,h=f.height;
        const grip=Math.max(0,...(r.contact||[]))/h;
        const ground=f.bottom/h,lip=r.taste>.95?r.mouthGap/h:0;
        const item={key,grip:round(grip),lowest:round(ground),mouth:round(lip),mesh:r.gear.length,hold:f.gripKind};
        cases.push(item);
        const k=stats[mode]||={n:0,maxGrip:0,minY:1,maxLip:0};
        k.n++;k.maxGrip=Math.max(k.maxGrip,item.grip);k.minY=Math.min(k.minY,item.lowest);k.maxLip=Math.max(k.maxLip,item.mouth);
        assert.ok(f.eye.every(Number.isFinite)&&[grip,ground,lip].every(Number.isFinite),'无效关节');
        if(['carry','sip','wood','rod','eat','water','sow','art','steam'].includes(mode)&&u===.5)
          assert.ok(a.objects.length>0&&r.grips?.some(Boolean),'器具丢失');
        assert.ok(grip<=.034,'掌或喙离柄 '+grip);
        if(mode!=='glide'&&mode!=='swim')assert.ok(ground>=-.033,'穿地 '+ground);
        if(u===.5&&['sip','eat','snack'].includes(mode))assert.ok(r.taste>.95,'未饮用或未入口');
        assert.ok(lip<=.074,'接触不到嘴 '+lip);
        if(u===.5||id==='cat')checkSame(a,p);
      }catch(e){failures.push([key,String(e).slice(0,174)]);}
    }
  }
}
const proof={species:actors.length,modes:stats,count:cases.length,comparisons,failures,cases};
if(out){fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'poses.json'),JSON.stringify(proof,null,1));}
console.log(JSON.stringify({species:actors.length,snapshots:cases.length,comparisons,seconds:round((performance.now()-t0)*.001),
  problems:failures.length,first:failures.slice(0,5)}));
if(failures.length)process.exitCode=1;
