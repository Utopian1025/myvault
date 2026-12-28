// node scripts/test-garden-veins.cjs
// 取实际提交的花房四季网格，核对风权、叶片局部坐标、叶轴连接和原材质、拾取号。
'use strict';
const strict=require('node:assert/strict');
const {P,load}=require('./isolated-castle.cjs')();
const {Mesh,MAT}=P.g3;
const joints=new Set(),key=p=>p.map(q=>q.toFixed(6)).join('/');
P.recordTwig=(points,mat)=>{
  if(mat===MAT.leaf)for(const p of points)joints.add(key(p));
};
load('js/fort_city',s=>s.replace('const end = pts.length - 1;','PP.recordTwig(pts,mat); const end = pts.length - 1;')
  .replace('  PP.CITY = {','  PP.arbor={glassSpan,glassClimber}; PP.CITY = {'));
load('js/fort',s=>s.replace('  PP.FORT = {','  PP.pots=glasshouseBench; PP.FORT = {'));
function decode(code){
  strict.ok(code>=2**23&&code<2**24&&code===Math.fround(code),'风和局部坐标应为 Float32 可表达的整数');
  const w=code-2**23;
  return {kind:Math.floor(w/2097152),wind:(Math.floor(w/16384)%128)/64,u:(w%128-64)/63,v:(Math.floor(w/128)%128)/127};
}
for(let i=0;i<128;i++)for(let k=0;k<4;k++){
  const m=new Mesh();
  m.sway=i/64;m.w.push(0,0,0);
  m.gardenUV(k,[1,0],[0,.5],[-1,1]);
  const [a,b,c]=m.w.map(decode);
  strict.equal(a.kind,k);strict.equal(b.wind,i/64);strict.equal(c.wind,i/64);
  strict.equal(a.u,1);strict.equal(a.v,0);strict.equal(b.u,0);strict.equal(c.u,-1);strict.equal(c.v,1);
}
const stats={};
const {glassClimber,glassSpan}=P.arbor;
function verify(name,build){
  joints.clear();
  const m=new Mesh();m.pk(157);build(m);
  const kinds=[0,0,0,0],starts=new Set(),ends=new Set();
  let peak=0;
  strict.ok(m.w.length===m.m.length&&m.p.length===m.w.length*3);
  strict.ok(m.p.every(Number.isFinite)&&m.n.every(Number.isFinite)&&m.c.every(Number.isFinite));
  for(let i=0;i<m.w.length;i+=3){
    const t=m.w.slice(i,i+3);
    if(!t.some(x=>x>=2**23))continue;
    const uv=t.map(decode);kinds[uv[0].kind]++;
    for(let j=0;j<3;j++){
      const q=uv[j];
      strict.equal(q.kind,uv[0].kind);
      strict.equal(m.m[i+j]>>5,157);
      strict.equal(m.m[i+j]&31,q.kind<2?MAT.leaf:MAT.flat);
      strict.ok(q.u>=-1&&q.u<=1&&q.v>=0&&q.v<=1);
      peak=Math.max(peak,q.wind);
      if(name==='bench')continue;
      if(q.u===0&&(q.v===0||q.v===1)){
        const p=m.p.slice((i+j)*3,(i+j)*3+3);
        if(q.v===0){
          strict.ok(joints.has(key(p)),name+' 叶柄脱离主轴 '+key(p));
          starts.add(key(p));
        }else ends.add(key(p));
      }
    }
  }
  if(name==='bench'){
    strict.ok(kinds.every(k=>k>0));strict.equal(peak,0);
  }else{
    strict.ok(starts.size>40&&ends.size>=starts.size&&peak<=.25);
  }
  stats[name]={faces:m.w.length/3,kinds,axes:starts.size,tips:ends.size,peak};
}
for(const season of ['spring','summer','autumn','winter']){
  verify(season,m=>glassClimber(m,glassSpan().P,{season,snow:season==='winter'}));
}
verify('bench',m=>P.pots(m,(x,y,z)=>[x,y,z]));
console.log(JSON.stringify(stats,null,2));
