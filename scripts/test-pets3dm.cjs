// 动物模型回归：使用真实物种和毛色，检查每种姿势的几何、尺寸和缓存隔离。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ctx = { console, Math, Date, Set, Map, Float32Array, Uint8Array };
ctx.window = ctx;
vm.createContext(ctx);
const source = path.join(__dirname, '..', 'renderer', 'js');
for (const name of ['core.js', 'sprites.js', 'data.js', 'beasts.js', 'isle3d.js', 'atelier.js', '../art/meshes/faunaAuricles.js', 'pets3dm.js']) vm.runInContext(fs.readFileSync(path.join(source,name),'utf8'),ctx,{filename:name});
const PP = ctx.PP;
PP.G = {isle:true,W:1000,ground:700,pets:[]};
vm.runInContext(fs.readFileSync(path.join(source,'pet.js'),'utf8'),ctx,{filename:'pet.js'});
function mesh(p, anim='idle', time=0) {
  p.anim=anim;p.t=time;const m=new PP.g3.Mesh();PP.PET3DM.put(m,p,0,0,0,.37,5);
  assert.equal(m.p.length,m.n.length);assert.equal(m.p.length,m.c.length);assert.equal(m.p.length,m.m.length*3);assert.equal(m.m.length,m.w.length);
  assert.ok(m.p.length>0 && m.p.length<220000, p.d.species+' 顶点预算');
  for(const arr of [m.p,m.n,m.c,m.m,m.w])assert.ok(arr.every(Number.isFinite),p.d.species+' 存在非有限值');
  for(let i=0;i<m.n.length;i+=3){const len=Math.hypot(m.n[i],m.n[i+1],m.n[i+2]);assert.ok(len>.99&&len<1.01,p.d.species+' 法线无效 '+len);}
  const bounds=[0,1,2].map(axis=>{let lo=Infinity,hi=-Infinity;for(let i=axis;i<m.p.length;i+=3){lo=Math.min(lo,m.p[i]);hi=Math.max(hi,m.p[i]);}return [lo,hi]});
  assert.ok(bounds[2][0]>-.4 && bounds[2][1]<7,p.d.species+' 姿势离地或异常放大');
  return {m,bounds};
}
let cases=0,maxVertices=0;
// 40 种 × 4 姿态会挤掉早期模板。重建同一姿态时，调色板不能被先前的局部染色污染。
const repeat=['dog','zebra'].map(id=>{
  const pet=PP.Pet.create(id,PP.SPECIES[id].coats[0],'重复染色',{shiny:false});
  return [pet,mesh(pet).m.c];
});
for(const species of Object.keys(PP.PET3DM.SP)){
  if(PP.PET3DM.SP[species].aqua)continue;
  const pet=PP.Pet.create(species,PP.SPECIES[species].coats[0],'模型回归',{shiny:false});
  for(const anim of ['idle','walk','sit','sleep']){const out=mesh(pet,anim,.5);cases++;maxVertices=Math.max(maxVertices,out.m.p.length/3);}
}
for(const [pet,colors] of repeat){
  assert.deepEqual(mesh(pet).m.c,colors,pet.d.species+' 跨物种切换后毛色发生变化');
}
const cat=PP.Pet.create('cat','orange','体型回归',{shiny:false});
const stand=mesh(cat),sleep=mesh(cat,'sleep');
assert.ok(sleep.bounds[2][1]<stand.bounds[2][1]*.80,'睡觉时应明显降低身体，不能归一放大');
for(const time of [.1,.3,.6,1]){const walk=mesh(cat,'walk',time);assert.ok(Math.abs(walk.bounds[2][1]-stand.bounds[2][1])<.22,'走路不应缩放整只动物');}
const a={d:{species:'cat'},pal:{base:'#b88a66',dark:'#452819',light:'#eedac0',pattern:'tabby',nose:'#ff1111'}},b={d:{species:'cat'},pal:{...a.pal,nose:'#1111ff'}};
assert.notDeepEqual(mesh(a).m.c,mesh(b).m.c,'同底色不同鼻色不能共用旧模板');
const h=PP.Pet.create('hedgehog','brown','场景回归',{shiny:false});
const human=mesh(h).m.p;PP.G.isle=false;const animal=mesh(h).m.p;assert.notDeepEqual(human,animal,'直立与四足造型必须分开缓存');
// 共享顶点只变换一次：睡觉收低身子，不能把相邻三角面反复压扁成尖刺。
for(const [species,lo,hi] of [['hamster',.68,.76],['penguin',.60,.68]]){
  const pet=PP.Pet.create(species,PP.SPECIES[species].coats[0],'曲面回归',{shiny:false});
  const normal=mesh(pet),rest=mesh(pet,'sleep'),ratio=rest.bounds[2][1]/normal.bounds[2][1];
  assert.ok(ratio>lo&&ratio<hi,species+' 睡姿曲面被重复变换 '+ratio);
}
console.log(JSON.stringify({cases,maxVertices,sleepHeight:sleep.bounds[2][1],standingHeight:stand.bounds[2][1],passed:true}));
