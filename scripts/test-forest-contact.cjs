// node scripts/test-forest-contact.cjs [forest,jungle,lake] [summer,winter]
// 在建模时取各片岩脚、落果和花箱的实际顶点。借用游戏的高度查询，不能只看生成时的圆心。
'use strict';
const assert=require('node:assert/strict'),os=require('node:os');
os.setPriority(14);
const {P,load,context}=require('./isolated-castle.cjs')();
require('./load-landscapes.cjs')(context);
const D=P.DEST,rows=[],failures=[];
let row,id;
const fail=(what,data)=>failures.push({tag:row.tag,what,data});
const record=(kind,m,start,list)=>{
  const position=m.p;
  if(kind==='sillSprig'){
    row.sprigs++;
    const root=list[1],x=root[0]+m.ox,z=root[2]+m.oz+.258;
    // 室内判定框比木墙大，直接量同面窗的玻璃和菱形镶片。
    let glass=-Infinity;
    for(let i=0;i<start;i+=3){
      if(m.m[i/3]%32!==P.g3.MAT.glass||Math.abs(position[i]-x)>1.913||
         position[i+2]<z-.011||position[i+2]>z+4.42||position[i+1]<=m.oy)continue;
      glass=Math.max(glass,position[i+1]);
    }
    let lowest=Infinity,nearest=Infinity;
    for(let i=start;i<position.length;i+=3){
      if(position[i+2]>z)nearest=Math.min(nearest,position[i+1]-glass);
      lowest=Math.min(lowest,position[i+2]-root[2]-m.oz);
    }
    row.gap=Math.min(row.gap,nearest);
    if(!Number.isFinite(nearest+lowest)||lowest>.01||nearest<.045)fail(kind,{root,lowest,nearest});
    return;
  }
  const crag=kind==='woodlandCrag',nut=kind==='fallenAcorn';
  const F=list[kind==='stone'?9:crag?2:nut?1:5];
  if(!F?.floor)return;
  if(crag)row.crags++;
  else if(nut)row.acorns++;
  else row.chips++;
  const center=list[crag?3:nut?2:1];
  let low=Infinity,high=-Infinity,under=0;
  for(let i=start;i<position.length;i+=3){
    const x=position[i]-m.ox,y=position[i+1]-m.oy,z=position[i+2]-m.oz;
    const delta=z-D.bed(id,x,y);
    if(delta<-.001)under++;
    low=Math.min(delta,low);high=Math.max(delta,high);
  }
  if(!under||!Number.isFinite(low+high))fail(kind,{center,low,high,under});
  if(high<.007)row.buried++;
};
P.contact=(kind,fn)=>function(...args){
  const m=args[0],start=m.p.length,ret=fn(...args);
  if(kind==='stone'&&args[9]?.floor&&args[6]==='chips')record(kind,m,start,args);
  if(kind!=='stone')record(kind,m,start,args);
  return ret;
};
const which=['stone','woodlandCrag','fallenAcorn','sillSprig'];
load('js/wildlands3d',src=>src.replace('  PP.WILDLANDS=Object.freeze({',
  which.map(name=>name+'=PP.contact("'+name+'",'+name+');').join('\n')+'\n  PP.WILDLANDS=Object.freeze({'));
for(id of (process.argv[2]||'forest,jungle,lake').split(',')){
  for(const season of (process.argv[3]||'summer,winter').split(',')){
    row={tag:id+'/'+season,sprigs:0,gap:Infinity,acorns:0,crags:0,chips:0,buried:0};
    const m=D.build(id,{season,snow:season==='winter'});
    row.faces=m.p.length/9;
    if(id==='forest'){
      if(!row.crags||row.sprigs!==10||(!row.acorns&&season!=='winter'))fail('漏测',row);
    }
    if((!row.chips&&season!=='winter')||row.faces>=250000)fail('散石或面数',row);
    rows.push(row);console.log(JSON.stringify(row));
  }
}
console.log(JSON.stringify({total:rows.length,errors:failures.length,first:failures.slice(0,5)}));
assert.equal(failures.length,0,'岩脚、落果没有入土，花叶穿过玻璃或面数异常');
