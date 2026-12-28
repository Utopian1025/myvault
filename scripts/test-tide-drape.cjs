// node scripts/test-tide-drape.cjs [--dense] [--train] [--both] [--after=180] [--sit]
// 同一张长凳，朝海斜坐和朝轨道正坐。不要只在坐下动画结束时检查衣物。
// 用生产路径的两个骨节、实际蒙皮网格与站台板条、座背逐三角形相交。
'use strict';
require('node:os').setPriority(16);
const assert=require('node:assert/strict');
const {box,tree,query}=require('./nearby-triangles.cjs');
const {P,M,pet,load}=require('./shared-pose-fixture.cjs')();
for(const name of ['tideCar','tideStop','airways','tideway'])load(name);
const F=P.TIDESTOP,C=P.TIDE_CAR,T=P.TIDEWAY;
const flag=k=>process.argv.includes('--'+k);
const start=+(process.argv.find(a=>a.startsWith('--after='))||'=0').split('=')[1];
const animals=Object.keys(P.FOLK_RIG.wear).filter(k=>P.FOLK_RIG.wear[k][4]==='rover');
const report={animals,poses:0,hits:0,triangles:0,contacts:{},examples:[]};
const floor=C.floor;
function mesh(parts){
  const all=[];
  for(const m of parts){
    const {p}=m,at=i=>[p[i],p[i+1],p[i+2]];
    for(let j=0;j<p.length;j+=9){
      const f=box(at(j),at(j+3),at(j+6));
      if(f.Z<floor||f.z>10.5)continue;
      f.idx=j/9;all.push(f);
    }
  }
  return tree(all);
}
function inspect(root,p,s,t,a,pitch,sit,train){
  const frame=C.pose(p,{...s.approach,t,lookYaw:a,pitch,sit,seat:train?s.id:-1,bench:train?null:s});
  const m=new M.Mesh(),tag=[p.d.species,train?'car':'pier',s.side,s.id,+t.toFixed(4),+sit.toFixed(3)];
  const cloth=[];
  m.capturePet=(layout,xyz)=>{
    const {I,muscle,slots}=layout;
    if(!muscle||!slots.includes('scarf'))return true;
    const at=i=>[xyz[3*i],xyz[3*i+1],xyz[3*i+2]];
    for(let i=0;i<I.length;i+=3){
      const a=I[i],b=I[i+1],c=I[i+2],key=slots[muscle[a]];
      if(key!=='scarf'&&key!=='streamer')continue;
      const f=box(at(a),at(b),at(c));
      f.key=key;cloth.push(f);
    }
    return true;
  };
  assert(C.passenger(m,frame,false));
  assert(cloth.length>=300,'没有找到巾角');
  let n=0;
  for(const f of cloth)query(root,f,q=>{
    if(!n&&report.examples.length<6)report.examples.push([...tag,q.idx]);
    report.contacts[f.key]=(report.contacts[f.key]||0)+1;n++;
  });
  report.triangles+=cloth.length;
  report.hits+=+(n>0);report.poses++;
}
for(const train of flag('both')?[false,true]:[flag('train')]){
  for(const side of train?[1]:[1,-1]){
    const root=mesh(train?[C.body(),C.motion({doorSide:0,open:0})]:
      [F.mesh('brook',{side,height:T.stop('brook').height,snow:side<0})]);
    const seats=train?C.seats:F.bench('brook',side);
    for(const id of animals){
      const p=pet(id);p.action='fp';
      for(const s of seats){
        const n=flag('dense')?600:62;
        for(let i=0;i<n;i++){
          const t=start+(flag('dense')?i/30:i*.317);
          const sit=flag('sit')?.5+.5*Math.cos(i*.17):1;
          inspect(root,p,s,t,2.071*Math.sin(t),.497*Math.sin(4*t),sit,train);
        }
      }
    }
  }
}
console.log(JSON.stringify(report));
assert(report.poses&&report.hits===0,'候车或乘车时，围巾和座椅交叠');
