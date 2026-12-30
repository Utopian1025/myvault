// node scripts/test-street-stone.cjs [--terrain=file]
// 街口与升坡路肩来自两段网格。比较实际写入的顶点，不靠同一个采样函数给自己作证。
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict');
const ctx=vm.createContext({window:{},Math,performance,console});
const P=require('./load-landscapes.cjs')(ctx);
const ref=process.argv.find(x=>x.startsWith('--terrain='))?.slice(10)||path.resolve(__dirname,'../renderer/js/metroTerrain.js');
vm.runInContext(fs.readFileSync(ref,'utf8').replace('PP.COVE={','PP.COVE={ground,bellCurb,bellBank,'),ctx);
const C=P.COVE,M=P.g3.MAT,delta=(a,b)=>Math.max(...a.map((t,j)=>Math.abs(t-b[j])));
for(const season of ['spring','summer','autumn','winter']){
  const m=new P.g3.Mesh(),snow=season==='winter';
  const street=C.ground(m,{season,snow}),n=m.m.length;
  const {section,flats}=C.bellBank(),stop=n+flats.length*3;
  C.bellCurb(m,street,snow);
  assert(m.w.length===m.m.length&&m.w.every(Number.isFinite));
  const vector=(p,i)=>p.slice(3*i,3*i+3);
  const shared=new Map(section.map(s=>[s.lane.slice(0,2).join(','),[[],[]]]));
  let pairs=0,colour=0,normal=0,height=0,masked=0,road=0,earth=0;
  for(let i=0;i<stop;i++){
    const material=m.m[i]&31;
    const row=shared.get(vector(m.p,i).slice(0,2).join(','));
    if(row&&[M.stone,M.grass,M.snow,M.rock].includes(material))row[+(i>=n)].push(i);
    if(i%3)continue;
    const mask=m.w.slice(i,i+3).filter(w=>w<=-973&&w>=-973.5);
    if(!mask.length)continue;
    assert.equal(mask.length,3,'路面权重没有覆盖整面');
    masked++;
    if(material===M.stone)road++;
    else{assert.equal(material,snow?M.snow:M.grass,'坡土覆盖到了别的材质');earth++;}
  }
  for(const [key,[floor,lip]] of shared){
    assert(floor.length&&lip.length,key+' 街与路肩之间有断点');
    for(const j of lip)for(const i of floor){
      height=Math.max(height,delta(vector(m.p,i),vector(m.p,j)));
      normal=Math.max(normal,delta(vector(m.n,i),vector(m.n,j)));
      colour=Math.max(colour,delta(vector(m.c,i),vector(m.c,j)));
      pairs++;
    }
  }
  console.log({season,pairs,colour,normal,height,road,earth,masked});
  assert(pairs>=section.length&&road>10&&earth>10);
  assert(Math.max(colour,normal,height)<1e-7,'路肩位置、颜色或法线断裂');
}
