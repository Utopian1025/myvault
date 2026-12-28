// node scripts/test-quilt-cover.cjs --all [--dense]
// 蒙皮后逐面复查被子的内外两层、衣着、尾部。旧的衣料顶点测试漏过了膝盖撑起一列布边的空洞。
'use strict';
require('node:os').setPriority(16);
const assert=require('node:assert/strict');
const {P,F,placement,render,stations,names,clean}=require('./castle-seat-fixture.cjs');
const {tree,box,query}=require('./nearby-triangles.cjs');
const pr=placement(stations.find(p=>p.id===166));
pr.floor=F.Z[pr.at[2]];
const yaw=Math.atan2(pr.sleeper.v-pr.at[1],pr.sleeper.u-pr.at[0]);
const stats={species:names.length,poses:0,foot:0,side:0,xGap:10,yGap:10,
  body:0,head:0,tail:0,lifts:0,liftGap:0,contacts:{},intersections:0,failed:0,examples:[]};
function faces(obj,cb,quilt=false){
  if(!obj)return;
  const {P:p,t:{I}}=obj;
  const v=i=>quilt?[p[3*i+2],p[3*i],p[3*i+1]]:[p[3*i],p[3*i+1],p[3*i+2]];
  for(let j=0;j<I.length;j+=3)cb(box(v(I[j]),v(I[j+1]),v(I[j+2])),I[j]);
}
function inspect(sp,part,t,pitch){
  const {actor:a}=render(pr,sp,{part,t,yaw,pitch}),f=a.frame;
  const {shape,rows,cols}=a.quilt;
  const q=shape.P,n=cols+1,end=q[3*(rows*n+cols/2)+2],w=q[3*((rows/2)*n+cols)];
  let foot=0,side=0;
  for(let i=0;i<n;i++)foot=Math.max(foot,q[(rows*n+i)*3+1]);
  for(let i=0;i<=rows;i++)side=Math.max(side,q[i*n*3+1],q[(i*n+cols)*3+1]);
  let x=0,y=0;
  const hits={};
  const hit=k=>{hits[k]=(hits[k]||0)+1;stats.intersections++;};
  const envelope=[],fur=[];
  faces({P:q,t:shape},r=>envelope.push(r),true);
  const cover=tree(envelope);
  faces(f.face?.headMesh,r=>{
    stats.head++;
    query(cover,r,()=>hit('下颌穿被面'));
  });
  faces(f.face?.tailMesh,r=>{
    fur.push(r);stats.tail++;
    query(cover,r,()=>hit('尾巴穿被面'));
  });
  const tail=tree(fur);
  faces(f.mesh,(r,i)=>{
    x=Math.max(x,r.X);y=Math.max(y,-r.y,r.Y);stats.body++;
    const label=f.mesh.t.slots[f.mesh.t.muscle[i]];
    query(cover,r,()=>hit('被面/'+label));
    query(tail,r,()=>{
      // 骨盆、上腿和躯干包裹尾根，贴合次数另存。小腿、鞋、手臂和袖口不能穿尾巴。
      if(/^(pelvis|chest|thigh)/.test(label)){
        const u=stats.contacts;u[label]=(u[label]||0)+1;
      }else hit('尾巴/'+label);
    });
  });
  const xGap=end-Math.max(x,tail.X),yGap=w-Math.max(y,-tail.y,tail.Y);
  stats.xGap=Math.min(stats.xGap,xGap);stats.yGap=Math.min(stats.yGap,yGap);
  stats.foot=Math.max(stats.foot,foot);stats.side=Math.max(stats.side,side);
  if(f.rig.lie>.015&&f.rig.lie<.519){
    // 揭被时双手由下方托住被头。测衣料内沿的连续线段，不把布面网格采样间距记成脱手。
    const labels=f.mesh.t.slots.map(name=>/^(paw|thumb|finger)L/.test(name)?0:/^(paw|thumb|finger)R/.test(name)?1:-1);
    const p=f.mesh.P,gaps=[Infinity,Infinity];
    const h=q.length/2;
    for(let i=0;i<p.length;i+=3){
      const k=labels[f.mesh.t.muscle[i/3]];
      if(k<0)continue;
      const cell=Math.max(0,Math.min(cols-1,Math.floor((p[i+1]+w)*.5*cols/w)));
      for(let j=Math.max(0,cell-1);j<=Math.min(cols-1,cell+1);j++){
        const s=h+3*j;
        const dx=p[i]-q[s+2],dy=p[i+1]-q[s],dz=p[i+2]-q[s+1];
        const u=q[s+3]-q[s],v=q[s+4]-q[s+1],l=q[s+5]-q[s+2];
        const a=Math.max(0,Math.min(1,(dy*u+dz*v+dx*l)/(u*u+v*v+l*l)));
        gaps[k]=Math.min(gaps[k],Math.hypot(dx-a*l,dy-a*u,dz-a*v));
      }
    }
    for(const d of gaps){
      stats.lifts++;
      stats.liftGap=Math.max(stats.liftGap,d);
      if(d>.10)hit('被头离开手掌');
    }
  }
  stats.poses++;
  if(Object.keys(hits).length||xGap<.028||yGap<.027||foot>.186||side>.186){
    stats.failed++;
    if(stats.examples.length<22)stats.examples.push({sp,part,t,pitch,hits,xGap,yGap,foot,side});
  }
}
const dense=process.argv.includes('--dense');
for(const sp of names){
  const n=dense?29:11;
  for(let i=0;i<n;i++)inspect(sp,'lie',.061+i*1.064/(n-1),0);
  for(let i=0;i<(dense?11:3);i++)inspect(sp,'wake',.036+i*.794/(dense?10:2),0);
  if(dense)for(const look of [-.645,.577])for(const t of [.354,.711,1.286])inspect(sp,'lie',t,look);
}
console.log(clean(stats));
assert(!stats.failed,'被面闭合、触体或尾尖外露');
