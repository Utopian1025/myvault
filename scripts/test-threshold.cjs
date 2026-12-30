// node scripts/test-threshold.cjs OUT [--fort=file]
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {P,load}=require('./isolated-castle.cjs')();
const [out]=process.argv.slice(2),ref=process.argv.find(x=>x.startsWith('--fort='))?.slice(7);
fs.mkdirSync(out,{recursive:true});
load('js/fort',body=>(ref?fs.readFileSync(ref,'utf8'):body).replace('  PP.FORT = {',`  PP.FORT = {
  vault(o){const mesh=new Mesh();gatehouseVault(mesh,o);return mesh;},
  entry(o){const mesh=new Mesh();frontPortal(mesh,null,{...o,focus:true});return mesh;},
  rails(){const mesh=new Mesh();shoreRails(mesh);return mesh;},
  posts(){const mesh=new Mesh();LAMPS.forEach(([x,y],i)=>lampPost(mesh,x,y,i));return mesh;},`)
  .replace('return p(sign*(span+offset*Math.cos(a)),h,offset*Math.sin(a));',
    'PP.vines.push({h,a,offset,ring,x,front,sign});$&')
  .replace('function florets(m,p,angle,scale,tone,seed,tilt=0){','$& PP.flowers.push({p,angle,scale,tone,seed,tilt});'));
const F=P.FORT,lights=Object.values(F.outdoorFixtures).filter(f=>f.kind==='street');
const report={gate:[],rails:0,lanterns:0,lens:[],near:Infinity};
assert.equal(lights.length,4);
const state=off=>Object.fromEntries(lights.map(l=>[l.id,off]));
const [on,off]=[0,1].map(n=>F.fixtureMesh(null,null,state(n)));
function verify(m){
  assert(m.m.length%3===0&&m.p.length>0&&m.p.length===3*m.m.length);
  assert(m.p.every(Number.isFinite)&&m.c.every(Number.isFinite)&&m.n.every(Number.isFinite));
  return m.m.length/3;
}
report.rails=verify(F.rails());report.lanterns=verify(F.posts());
for(const season of ['spring','summer','autumn','winter']){
 P.flowers=[];
 const mesh=F.entry({season,snow:season==='winter'});
 const row={season,tris:verify(mesh),blossoms:P.flowers.length,tilts:new Set(P.flowers.map(f=>f.tilt)).size};
 P.vines=[];P.flowers=[];
 const vault=F.vault({season,snow:season==='winter'});
 row.vault=verify(vault);row.climbers=P.flowers.length;
 assert.equal(P.vines.length,36);
 for(const {h,a:angle,offset,ring} of P.vines){
   const i=ring.findIndex(q=>q[0]>=h);
   assert(i>0&&ring[i-1][0]<h);
   const [a,r]=ring[i-1],[b,R]=ring[i];
   const k=Math.PI*.25,u=angle/k-.5;
   const clearance=offset*Math.cos(k*(u-Math.round(u)))-(r+(R-r)*(h-a)/(b-a))*Math.cos(k*.5);
   assert(clearance>.006&&clearance<.016,'攀藤与木柱脱开');
   for(let n=1;n<ring.length;n++)assert(ring[n][0]>ring[n-1][0],'柱箍倒置');
 }
 for(const part of [mesh,vault]){
   assert(part.w.every(t=>Number.isFinite(t)&&t<4194304),'藤叶风权越界');
 }
 report.gate.push(row);
}
assert.equal(report.gate[0].blossoms,report.gate[1].blossoms);
for(const q of report.gate.slice(0,2)){
  assert(q.blossoms>=8&&q.tilts>q.blossoms*.64,'花冠又朝同一方向展开');
}
for(const q of report.gate.slice(2))assert.equal(q.blossoms,0,'秋冬仍有整墙夏花');
assert(report.gate[3].tris<report.gate[1].tris,'落叶季仍保留所有枝叶');
const {glow,metal}=P.g3.MAT;
for(const l of lights){
  const rows=new Set(),map=new Map(),tiers=new Map();
  for(let i=0;i<on.m.length;i++){
    if(on.m[i]>>5!==l.id)continue;
    assert.equal(off.m[i]>>5,l.id);
    assert.equal(on.m[i]%32,glow);assert.equal(off.m[i]%32,metal);
    const a=i*3;
    const p=on.p.slice(a,a+3),q=off.p.slice(a,a+3);
    assert.deepEqual(p,q,'切灯后灯罩漂移');
    const [x,y,h]=[p[0]-l.u,p[1]-l.v,p[2]-l.z];
    const at=+(h.toFixed(5));rows.add(at);
    const radius=.244*(.96+.155*(h+.41)/.82);
    const gap=radius-Math.hypot(x,y);
    report.near=Math.min(report.near,gap);
    assert(gap>.006&&gap<.019,'灯玻璃偏离铁箍');
    assert(Math.abs(Math.sin(3*Math.atan2(y,x)))<1e-5,'角部漏出框外');
    const tint=on.c.slice(a,a+3),dark=off.c.slice(a,a+3);
    assert(tint[0]>dark[0],'开关没有色差');
    const min=map.get(at)??Infinity;
    map.set(at,Math.min(min,tint[0]));tiers.set(at,(tiers.get(at)||0)+1);
  }
  const heights=Array.from(rows).sort((a,b)=>a-b);
  assert(heights.length>=5&&heights[0]<-.371&&heights.at(-1)>.371,'口沿没有扣住玻璃');
  assert(Math.max(...map.values())>map.get(heights.at(-1))+.091,'顶部没有遮荫');
  for(const n of tiers.values())assert(n===18||n===36,'六面罩未闭合');
  report.lens.push({id:l.id,heights,levels:Array.from(map.values())});
}
fs.writeFileSync(path.join(out,'entry.json'),JSON.stringify(report,null,2));
console.log(JSON.stringify({...report,lens:report.lens.length}));
