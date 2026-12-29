// node scripts/test-companion-scatter.cjs OUT [--previous=旧版目录]
// 从正式地表的绘制函数拦截路缘花、接驳台花圃的根位。冷启动和反复查询用同一套实值。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),hash=require('node:crypto').createHash;
require('node:os').setPriority(16);
const out=process.argv[2];assert(out);fs.mkdirSync(out,{recursive:true});
const previous=process.argv.find(x=>x.startsWith('--previous='))?.slice(11);
const env=require('./isolated-castle.cjs')(),{P,context,load}=env,all=[];
let indexBuilds=0;
context.mark=(x,y,t)=>all.push({x,y,t});
context.countIndex=()=>{indexBuilds++;};
function init(old){
  load('js/fort_city',src=>{
    if(old)src=fs.readFileSync(path.join(previous,'fort_city.js'),'utf8');
    return src.replace('PP.CITY = {SHORE','PP.CITY = {ground,SHORE')
      .replace('if(!vergeIndex){','$& countIndex();')
      .replace('if(fan)fern(m,[x,y,z-.032],t,.332*f,s,snow);','mark(x,y,"dock");$&')
      .replace('function vergeHerb(m,o,x,y,along,seed,scale,mode){','$& mark(x,y,"road");');
  });
}
function digest(season){
  const m=new P.g3.Mesh();
  P.CITY.ground(m,{season,day:1,snow:season==='winter'});
  const out={faces:m.p.length/9};
  for(const key of ['p','n','w','m','c']){
    const bytes=Float64Array.from(m[key]).buffer;
    out[key]=hash('sha256').update(new Uint8Array(bytes)).digest('hex');
  }
  return out;
}
const keys=['summer','winter'],base={},current={};
if(previous){
  init(true);
  for(const key of keys){base[key]=digest(key);global.gc?.();}
}
all.length=0;init(false);
const world=P.CITY;
current.summer=digest('summer');
assert(all.length>100);
const flowers=all.slice(),dock=all.filter(o=>o.t==='dock').length;
all.length=0;global.gc?.();current.winter=digest('winter');
if(previous)assert.deepEqual(current,base,'静态网格的位置、材质、颜色、风权或法线发生变化');
const first=performance.now();world.vergeClear(18,47,.89);
const ready=performance.now();
let checks=0,miss=0;
for(let i=0;i<40;i++)for(const {x,y} of flowers){
  if(world.vergeClear(x,y,.491))miss++;checks++;
}
const elapsed=performance.now()-ready;
assert.equal(miss,0);assert.equal(indexBuilds,1);
const report={current,previous:!!previous,same:previous?true:null,checks,indexBuilds,miss,dock,road:flowers.length-dock,
  first:ready-first,elapsed,hazards:[world.vergeClear(19,47.14,1.12),world.vergeClear(28.185,47.685,1.12)]};
assert(!report.hazards.some(Boolean));
fs.writeFileSync(path.join(out,'verge.json'),JSON.stringify(report,null,2));
console.log(JSON.stringify({...report,current:undefined}));
