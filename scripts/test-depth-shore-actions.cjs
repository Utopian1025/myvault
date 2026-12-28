// 新长出的附生株和珠贝不得扫过实物道具、身体和头部。
// node scripts/test-depth-shore-actions.cjs 报告文件 [cat,chick|all] [间隔数]
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const R=require('./depth-pose-fixture.cjs')(),{P}=R,G=P.g3;
const [file,ids='all',count='12']=process.argv.slice(2);
const species=ids==='all'?Object.keys(P.SPECIES):ids.split(','),n=Number(count);
assert(n>=1&&n<=240);
const report={species,frames:0,vertices:0,faces:{},locations:{},pass:false};
const {min,max,hypot}=Math,K=P.DEPTH_LAND.K;
function box(){return [Infinity,Infinity,Infinity,-Infinity,-Infinity,-Infinity];}
function capture(b,p,len,start=0){
  for(let j=start;j<len;j+=3){
    const x=p[j],y=p[j+1],z=p[j+2];
    b[0]=min(b[0],x);b[1]=min(b[1],y);b[2]=min(b[2],z);
    b[3]=max(b[3],x);b[4]=max(b[4],y);b[5]=max(b[5],z);
  }
}
function fringe(id){
  const L=P.DEPTH_LAND.level(id),m=new G.Mesh(),shared=new G.Mesh();
  P.DEPTH_ART.build(shared,L);
  P['DEPTH_'+id.toUpperCase()].build(m,L);
  const d=L[id+'Data'].stats,faces=id==='grotto'?d.galleries+d.reefs+d.imprints:d.mussels+d.ribbons+d.patina;
  const result=[];
  for(let j=m.p.length-faces*9;j<m.p.length;j+=9){
    const b=box();capture(b,m.p,j+9,j);
    assert(b.every(Number.isFinite));
    result.push(b);
  }
  assert(faces>0&&faces===result.length);
  report.faces[id]=faces;
  return result;
}
function check(verb,j){
  const b=box(),item=report.locations[verb]={bounds:b,distance:Infinity,id:j.L.id};
  let frames=0;
  // 把整个操作中所有物种的外表、尾巴、衣物以及工具全程包含在同一个包围盒中。
  // 即便进度较早的手臂与后段的工具都在盒中，仍须整盒不碰附生面。
  for(const who of species){
    const p=R.pet(who);
    for(let i=0;i<=n;i++){
      const {a}=R.pose(who,verb,i/n,{p}),m=new G.Mesh();
      let batches=0;
      m.capturePet=(part,x)=>{
        assert(x.length>=part.P.length);
        capture(b,x,part.P.length);
        report.vertices+=part.P.length/3;batches++;
        return true;
      };
      assert(R.A.draw(m,p,a,false)&&batches>=2);
      capture(b,m.p,m.p.length);
      report.vertices+=m.p.length/3;
      assert(b.every(Number.isFinite));
      frames++;
    }
  }
  item.frames=frames;report.frames+=frames;
  for(const [i,t] of sets[j.L.id].entries()){
    const axis=i=>max(0,t[i]-b[i+3],b[i]-t[i+3]);
    const d=hypot(axis(0),axis(1),axis(2)/K);
    if(d<item.distance){item.distance=d;item.nearest=i;item.other=t;}
  }
  console.log(verb,item.frames,item.distance);
}
const sets={grotto:fringe('grotto'),vortex:fringe('vortex')};
for(const [verb,j]of R.jobs)if(sets[j.L.id])check(verb,j);
report.pass=Object.keys(report.locations).length>=9&&Object.values(report.locations).every(r=>Number.isFinite(r.distance)&&r.distance>.01);
if(file)fs.writeFileSync(file,JSON.stringify(report,null,2));
console.log(report.frames,report.vertices,report.pass);
assert(report.pass,'操作时整身包围盒扫过附生面，需要逐帧逐面复核');
