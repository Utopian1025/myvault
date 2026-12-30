// node scripts/test-spring-bank.cjs [DIR]
// 对每一簇石生苔单独回查寄主。别处更高的岩石不能代替它的埋根证据。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {P,load}=require('./isolated-castle.cjs')(),G=P.g3,M=G.MAT;
const dir=process.argv[2];if(dir)fs.mkdirSync(dir,{recursive:true});
load('js/fort_city',s=>s.replace('  PP.CITY = {','  PP.CITY = {springBank,springStones,')
  .replace('    function ledge(x,y,z,rx,ry,h,a,seed,bare=false){',
    '    function ledge(x,y,z,rx,ry,h,a,seed,bare=false){PP.ledges.push({x,y,z,rx,ry,h,a,seed,bare,start:m.p.length,roots:[]});')
  .replace('    m.sway=-993;\n    for(let j=0;j<n;j++){',
    '    PP.ledges.at(-1).roots.push({p,sd,r,s,rim:rim.map(k=>k.a),top});\n    m.sway=-993;\n    for(let j=0;j<n;j++){'));
function faces(m,from,to){
  const q=m.p,list=[];
  for(let i=from;i<to;i+=9){
    if(m.m[i/3]!==M.rock)continue;
    const x=q[i],y=q[i+1],z=q[i+2],ax=q[i+3]-x,ay=q[i+4]-y,az=q[i+5]-z;
    const bx=q[i+6]-x,by=q[i+7]-y,bz=q[i+8]-z,det=ax*by-ay*bx;
    if(Math.abs(det)>1e-10)list.push({x,y,z,ax,ay,az,bx,by,bz,det});
  }
  return ([x,y,z])=>{
    let base=Infinity,roof=-Infinity,on=Infinity;
    for(const f of list){
      const u=x-f.x,v=y-f.y;
      const i=(u*f.by-v*f.bx)/f.det,j=(f.ax*v-f.ay*u)/f.det;
      if(i< -1e-6||j< -1e-6||i+j>1.000001)continue;
      const q=f.z+f.az*i+f.bz*j;
      base=Math.min(q,base);roof=Math.max(q,roof);
      on=Math.min(on,Math.abs(q-z));
    }
    return {base,roof,on,inside:base<=z&&z<=roof};
  };
}
function inspect(season){
  P.ledges=[];
  const m=new G.Mesh(),o={season,snow:season==='winter'},foot=P.CITY.springBank(m,o);
  P.CITY.springStones(m,o,foot);
  const ledges=P.ledges,stats={season,ledges:ledges.length,moss:0,anchors:0,points:0,contact:0,bare:0},issues=[];
  for(let i=0;i<ledges.length;i++){
    const l=ledges[i],end=ledges[i+1]?.start??m.p.length,hit=faces(m,l.start,end);
    if(l.bare)stats.bare++;
    for(const {sd,p,r,s,rim,top} of l.roots){
      stats.moss++;
      const o=hit(p);
      if(o.on<.001)stats.anchors++;
      const inside=rim.filter(point=>hit(point).inside).length;
      stats.points+=rim.length;stats.contact+=inside;
      if(inside!==rim.length||o.on>=.001)issues.push({seed:l.seed,sd,p,r,s,offset:o.on,inside});
    }
  }
  stats.issues=issues.length;
  console.log(JSON.stringify(stats));
  if(dir)fs.writeFileSync(path.join(dir,season+'.json'),JSON.stringify({stats,issues},null,2));
  return stats;
}
const result=['summer','autumn','winter'].map(inspect);
for(const r of result){
  assert(r.ledges>38&&r.bare>=6);
  if(r.season==='winter')assert.equal(r.moss,0);
  else assert(r.moss>28);
  assert.equal(r.issues,0,'苔根接触不足');
}
