// 先运行 test-metro-art <目录> bellwalk,bellrange,belllane,bellbody,stage,fine,pet-hedgehog 790 day winter
// 再运行 node scripts/test-port-sleeve.cjs <目录> [all|cat,hedgehog] [--terrain=...] [--all-steps]
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict');
const {box,tree,query}=require('./nearby-triangles.cjs');
const {P,pet,ctx,load}=require('./shared-pose-fixture.cjs')();
const [out,id='all',...opts]=process.argv.slice(2);
const file=opts.find(k=>k.startsWith('--terrain='))?.slice(10)||path.resolve(__dirname,'../renderer/js/metroTerrain.js');
const full=opts.includes('--all-steps');
const {rail,hero,season}=JSON.parse(fs.readFileSync(path.join(out,'report.json'),'utf8'));
assert(rail?.trail?.length>=24,'必须先走一次山巷并启用 bellbody');
load('groundStep');load('vellora');
vm.runInContext(fs.readFileSync(file,'utf8').replace('PP.COVE={','PP.COVE={bellCurb,bellBank,'),ctx,{filename:file});
const m=new P.g3.Mesh(),fixed=[],frames=rail.trail;
P.COVE.bellCurb(m,p=>({p,c:[.4,.4,.4],n:[0,0,1]}),season==='winter');
for(let i=0;i<m.p.length;i+=9){
  const mat=m.m[i/3]&31;
  if(mat!==P.g3.MAT.plank&&(mat!==P.g3.MAT.stone||m.w[i/3]!==-64))continue;
  const f=box(...[0,3,6].map(j=>m.p.slice(i+j,i+j+3)));
  f.at=i/9;f.mat=mat;fixed.push(f);
}
assert(fixed.length>=102,'木柱或横木缺失');
const bank=tree(fixed);
const names=id==='all'?Object.keys(P.SPECIES):id.split(',');
assert(names.every(n=>Object.hasOwn(P.SPECIES,n)),'未知物种');
const tag=frames.findIndex(f=>f.key==='bell-range-07620');
assert(tag>=0,'缺少返身看花这一帧');
const framesNear=frames.filter((r,i)=>full||(!r.route||r.route==='bell-view')&&(Math.abs(i-tag)<=4||r.u<10&&r.v<=.42&&r.v>=-7.51));
const poses=framesNear.map(r=>({r,phase:0}));
// 实测链之外，取沿街三根柱子、弯心与前后一小步各自的八种摆臂相位，避免只验恰巧缩手的一瞬。
// 脚掌约束只复用在原物种、原相位。换物种或调整相位时按新的步态重新落脚。
const turn=frames[tag],on=frames.filter(r=>typeof r.key==='number'&&(!r.route||r.route==='bell-view'));
const post=y=>on.filter(r=>r.u<9&&r.move.strength>.8).sort((a,b)=>Math.abs(a.v-y)-Math.abs(b.v-y))[0];
const around=[post(-.17),post(-2.96),post(-4.87),on.findLast(r=>r.u<turn.u-.104&&r.move.strength>.8),turn,
  on.find(r=>r.u>turn.u+.104&&r.move.strength>.8)];
assert(around.every(Boolean)&&around.every(r=>r.move.travel&&r.move.strength>.8)&&new Set(around).size===around.length,
  '缺少栏柱或弯道前后的真实跑步样本');
for(const r of around)for(let i=1;i<8;i++)poses.push({r,phase:Math.PI*i/4});
const report={hero,season,wood:fixed.filter(f=>f.mat===P.g3.MAT.plank).length,wall:fixed.filter(f=>f.mat===P.g3.MAT.stone).length,replay:0,frames:0,pairs:0,cuts:0,maxFore:0,rows:[]};
const old=(opts.some(v=>v.startsWith('--terrain='))?'-before':'')+(full?'-all-steps':'')+(id==='all'?'':'-'+id);
for(const name of names){
  const p=pet(name);p.action='fp';
  const row={name,n:0,cuts:0,samples:[]};
  for(const {r,phase}of poses){
    const {move,origin,key,u,v,z}=r,t=move.travel;
    const same=name===hero&&!phase;
    // 顶住立柱时控制器切回站定姿势，骨架按 d 推算角度。此时不伪造移动周期。
    const motion={...move,cycle:move.cycle==null?undefined:move.cycle+phase,origin:origin.slice(),
      travel:t&&{...t,cy:t.cy+phase,plant:same?t.plant.map(q=>q&&{...q}):[]}};
    if(!same&&motion.travel)motion.travel.scale=P.FOLK_RIG.measure(p).scale;
    const frame=P.FOLK_BODY.heroPose(p,P.PROTAGONIST.height(p),motion);
    assert(Number.isFinite(frame.rig.theta+frame.fore[1][2]),'姿态失效 '+name+' '+key);
    if(same){
      for(let i=0;i<frame.fore.length;i++){
        const d=Math.hypot(...frame.fore[i].map((x,j)=>x-r.fore[i][j]));
        report.maxFore=Math.max(report.maxFore,d);
      }
      report.replay++;
    }
    const {P:pos,t:{I,slots,muscle}}=P.FOLK_BODY.clothPose(frame);
    const points=[];
    const world=i=>points[i]||=P.EQUIPMENT.world(frame,[pos[i*3],pos[i*3+1],pos[i*3+2]]);
    for(let i=0;i<I.length;i+=3){
      const a=I[i],b=I[i+1],c=I[i+2];
      if(Math.min(pos[a*3+2],pos[b*3+2],pos[c*3+2])+origin[2]>bank.Z)continue;
      const face=box(world(a),world(b),world(c));
      if(face.X<bank.x||face.x>bank.X||face.Y<bank.y||face.y>bank.Y||face.Z<bank.z)continue;
      report.pairs++;
      query(bank,face,f=>{
        row.cuts++;report.cuts++;
        if(row.samples.length<2)row.samples.push({key,phase,u,v,z,part:slots[muscle[a]],cloth:i/3,timber:f.at,face:[face.a,face.b,face.c],post:[f.a,f.b,f.c]});
      });
    }
    row.n++;report.frames++;
  }
  report.rows.push(row);
}
const {rows,...stats}=report;
const faults=rows.filter(r=>r.cuts);
fs.writeFileSync(path.join(out,'sleeves'+old+'.json'),JSON.stringify(report,null,2));
console.log({...stats,species:rows.length,failed:faults.map(r=>r.name)});
assert(report.pairs>0,'未覆盖护栏');
if(names.includes(hero))assert(report.replay===framesNear.length&&report.maxFore<.00001,'同体型复演手掌与实机不符');
assert.equal(report.cuts,0,'人物碰到听风廊木栏');
