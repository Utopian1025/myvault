// 每次从绘制器重新取得整把工具的真实三角形（包括缠绳、尾箍和柄头）。坐标映回主角骨骼。
// node scripts/test-depth-contact.cjs 目录 [cat,penguin|all] [间隔数] [vent,reeds|all]
'use strict';
require('node:os').setPriority(12);
const fs=require('node:fs'),path=require('node:path'),{crossing}=require('./vessel-crossings.cjs');
const R=require('./depth-pose-fixture.cjs')(),{P}=R;
const [out,list='cat',steps='32',acts='all']=process.argv.slice(2);
const subjects=list==='all'?Object.keys(P.SPECIES):list.split(',');
const n=Number(steps),jobs=acts==='all'?[...R.jobs.keys()]:acts.split(',');
const report={subjects,n,jobs,shots:0,failed:0,faces:0,errors:{}};
function check(id,verb,j,p){
  const {a}=R.pose(id,verb,j/n,{p});
  const tool=a.fieldTool;
  if(!tool)return;
  const f=a.frame,m=P.FOLK_BODY.clothPose(f),mesh=new P.g3.Mesh();
  P.DEPTH_HANDS.draw(mesh,a);
  const pts=mesh.p,coords=new Float32Array(pts.length),I=new Uint16Array(pts.length/3);
  for(let k=0;k<pts.length;k+=3){
    const q=P.EQUIPMENT.local(f,pts.slice(k,k+3));
    coords.set(q,k);I[k/3]=k/3;
  }
  if(pts.length<9||pts.length%9||!coords.every(Number.isFinite)||I.length>65535)throw Error(verb);
  report.shots++;report.faces+=pts.length/9;
  const cuts=crossing(m,{at:[0,0,0],scale:1,transform:{k:1,r:[0,0,1,1,0,0,0,1,0]},shape:{P:coords,I}});
  if(Object.keys(cuts).length){
    report.failed++;
    const row=report.errors[verb]||={failures:0,at:{},max:0};
    row.failures++;
    for(const g of Object.values(cuts)){
      const part=g.where.split('@')[0];
      if(!row.at[part]||g.count>row.at[part].count)row.at[part]={id,j,...g};
      row.max=Math.max(row.max,g.count);
    }
  }
}
for(const id of subjects){
  const p=R.pet(id);
  for(const verb of jobs)for(let j=0;j<=n;j++)check(id,verb,j,p);
}
report.passed=!report.failed&&report.shots>0;
fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'contact.json'),JSON.stringify(report,null,2));
console.log({shots:report.shots,failed:report.failed,faces:report.faces});
for(const [verb,row] of Object.entries(report.errors))console.log(verb,row.failures,Object.values(row.at).map(e=>e.id+'/'+e.j+' '+e.where+' '+e.count).join(', '));
if(!report.passed)process.exitCode=1;
