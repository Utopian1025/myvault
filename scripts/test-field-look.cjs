// node scripts/test-field-look.cjs OUT [cat,chick,...|all] [--report] [--dense] [--clock] [--pair-all] [--maxMiB=496]
// 两岸落脚标高由 test-field-controls 的真实地图读取。这里隔离角色动态，反复重放围巾、尾巴和持有物。
// 不重建整岛，几何遮挡另由 test-field-controls --scenery 和实际地图拍摄复查。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
require('node:os').setPriority(16);
const [root,ids='cat,chick,polarbear']=process.argv.slice(2);assert(root);fs.mkdirSync(root,{recursive:true});
const flag=k=>process.argv.includes('--'+k);
const peak=+(process.argv.find(a=>a.startsWith('--maxMiB='))?.slice(9)||1024);
const R=require('./inspect-traveler.cjs')(),{P,ctx}=R;
require('./load-landscapes.cjs')(ctx);
const {overlap}=require('./surface-contact.cjs'),F=P.FIELDWORK,D=P.DEST;
const s={id:'lake',fieldwork:{}},today=1797764545000;
P.econ.E=()=>s;P.G.save={econ:s,settings:{}};P.isle={dest:()=>s.id};
const who=ids==='all'?Object.keys(P.SPECIES):ids.split(',');
const sites=F.sites(s.id),offset=[1.5,1,1];
const make=F.make(s.id,today,'summer',.327),bed=F.resolve(sites[0],make,today).s;
let awake=make;
for(let j=0;j<39&&!awake.done;j++)awake=F.resolve(sites[F.guide(s.id,awake)],awake,today).s;
assert(awake.done);
const ops=[['take',0,make],['east',1,bed],['west',2,bed],['eastMove',1,awake],['westMove',2,awake]];
const times=flag('dense')?[...Array.from({length:41},(_,i)=>i*.025),.579].sort((a,b)=>a-b):[.134,.319,.428,.579,.675,.731,.824,.96];
const phases=flag('clock')?[0,1.168,2.585,3.917,5.731,7.841]:[1];
const species=new Set(),tailCache=new WeakMap(),palmCache=new WeakMap(),rows=[],faults={};
const summary={poses:0,pairs:0,carried:0,palms:0,nearFace:0,palmTouches:0,tails:0,tailKinds:[],collisions:0,tailTouches:0,up:0,
  head:[Infinity,-Infinity],toHand:[Infinity,-Infinity],drop:[Infinity,-Infinity],faults};
const rounded=(_,x)=>typeof x==='number'?+x.toFixed(7):x;
const note=(name,label,hits)=>{
  const g=faults[name]??={count:0,by:{},samples:[]};
  g.count+=hits;g.by[label.sp]=(g.by[label.sp]||0)+hits;
  if(g.samples.length<5)g.samples.push(label);
};
const span=(v,x)=>{v[0]=Math.min(v[0],x);v[1]=Math.max(v[1],x);};
const skin=(cloth,cache,parts)=>{
  let t=cache.get(cloth.t);
  if(!t){
    const mesh=cloth.t,I=[];
    for(let j=0;j<mesh.I.length;j+=3)for(let k=0;k<3;k++){
      const part=mesh.slots[mesh.muscle[mesh.I[j+k]]];
      if(parts.test(part)){
        I.push(mesh.I[j],mesh.I[j+1],mesh.I[j+2]);break;
      }
    }
    if(!I.length)return null;
    t={...mesh,I};cache.set(mesh,t);
  }
  return {t,p:cloth.p};
};
for(const sp of who){
  assert(P.SPECIES[sp],sp);species.add(sp);
  const p=R.pet(sp);
  for(const [op,i,old] of ops){
    const site=sites[i],after=F.resolve(site,old,today).s;
    assert(after.rev>old.rev);
    const {x,y,u,v}=site,work={id:s.id,k:'field',a:old.a,site,after,load:old.load,step:1,hit:.579,verb:'field'};
    const fp={p,work,q:{u:x,v:y,z:offset[i],lv:1},yaw:Math.atan2(v-y,u-x),pitch:-.795};
    for(const start of phases)for(const t of times){
      s.fieldwork.lake=t>=work.hit?after:old;
      const a=R.make(fp,{kind:'use',t:start+t,el:t,dur:1},{id:'lake'}),f=a.frame;
      const at={sp,op,start,t};
      summary.poses++;
      const pick=flag('pair-all')||Math.abs(t-.579)<.01||Math.abs(t-.675)<.001;
      const drawn=pick?R.pair(a,false):R.draw(a,false,false),{head,cloth,batches}=drawn;
      if(pick)summary.pairs++;
      const cape=skin(cloth,tailCache,/^(scarf|streamer)$/),tail=f.face.tailMesh&&batches.find(b=>b.t===f.face.tailMesh.t);
      const cuffs=skin(cloth,palmCache,/^(paw|sleeve|finger|thumb)[LR]/);
      assert(cuffs&&cuffs.t.I.length>120);
      summary.palms+=2;
      // 先在世界坐标里量上下净距，重叠时对比真正提交的两手、手指和袖口三角面。
      let bottom=Infinity;
      for(let i=2;i<head.p.length;i+=3)bottom=Math.min(bottom,head.p[i]);
      if(cuffs.t.I.some(i=>cuffs.p[i*3+2]>=bottom)){
        summary.nearFace++;
        const n=Object.values(overlap(head,[cuffs])[0]).reduce((a,b)=>a+b,0);
        if(n){summary.palmTouches++;note('headCuff',at,n)}
      }
      const row={...at,pitch:f.headMove.pitch,items:a.objects.map(x=>x.key)};
      if(t>.319&&t<.723){
        const [X,Y,Z]=f.eye;
        const hands=f.fore,aim=hands[0].map((v,i)=>.6*v+.4*hands[1][i]);
        const theta=Math.atan2(aim[2]-Z,Math.hypot(aim[0]-X,aim[1]-Y));
        row.handAngle=theta;
        span(summary.head,row.pitch);span(summary.toHand,theta);span(summary.drop,row.pitch-theta);
        if(row.pitch>-.395)summary.up++;
      }
      if(cape&&tail){
        summary.tails++;if(!summary.tailKinds.includes(sp))summary.tailKinds.push(sp);
        const n=Object.values(overlap(cape,[tail])[0]).reduce((a,b)=>a+b,0);
        if(n){summary.tailTouches++;row.tailHits=n;note('tail',at,n)}
      }
      for(const o of a.objects){
        if(!['fieldReeds','fieldSpade'].includes(o.key))continue;
        const m=new P.g3.Mesh();
        P.EQUIPMENT.draw(m,{frame:f,objects:[o],lines:[]});
        const t={I:Int32Array.from({length:m.p.length/3},(_,i)=>i)};
        const n=Object.values(overlap(head,[{p:m.p,t}])[0]).reduce((a,b)=>a+b,0);
        summary.carried++;
        if(n){
          summary.collisions++;row.headHits=n;note(o.key,at,n);
        }
      }
      rows.push(row);
    }
  }
  if(process.memoryUsage.rss()>354*1048576)global.gc?.();
  if(process.memoryUsage.rss()>peak*1048576)throw Error('超过分批内存上限，请排互斥测试');
}
summary.species=species.size;summary.memory=Math.round(process.resourceUsage().maxRSS/1024);
assert(summary.pairs&&summary.carried&&Number.isFinite(summary.head[0]));
if(ids==='all')assert(summary.tails&&summary.tailKinds.length);
fs.writeFileSync(path.join(root,'look.json'),JSON.stringify({summary,rows},rounded));
console.log(JSON.stringify(summary,rounded));
if(!flag('report')){assert.deepEqual(faults,{});assert.equal(summary.up,0)}
