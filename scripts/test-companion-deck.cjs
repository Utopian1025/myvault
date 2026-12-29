// node scripts/test-companion-deck.cjs OUT [--previous=旧版目录]
// 第一层的两座斜台和三段栈道在同一组坐标内测实木端面、倒角和木纹。雪面不能套用木料编码。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const out=process.argv[2];assert(out);fs.mkdirSync(out,{recursive:true});
const prior=process.argv.find(v=>v.startsWith('--previous='))?.slice(11);
const env=require('./isolated-castle.cjs')(),{P,load}=env;
const records=[];
function deck(id,snow,old){
  load('js/fort',value=>{
    if(old)value=fs.readFileSync(path.join(prior,'fort.js'),'utf8');
    return value.replace('PP.FORT = { bedLevel','PP.FORT = { patioFloor, boardedWalk, inFrame, mFrame, bedLevel');
  });
  const F=P.FORT,m=new P.g3.Mesh(),q=F.MD[id];
  F.inFrame(m,F.mFrame(q),()=>{
    if(q.kind==='patio')F.patioFloor(m,q,{snow});
    else F.boardedWalk(m,q,{snow},id==='dock'?.6:.5);
  });
  return m;
}
for(const id of ['seaview','bower','dock','walk1','walk2'])for(const snow of [false,true]){
  const before=prior&&deck(id,snow,true),m=deck(id,snow,false);
  const patio=id==='seaview'||id==='bower';
  let changed=0;
  if(before){
    for(const key of ['p','n','c','m'])assert.deepEqual(before[key],m[key],id+' 外形或色差');
    changed=m.w.filter((v,i)=>v!==before.w[i]).length;
    assert.equal(changed,(patio&&!snow?216:0)+(patio?72:12));
  }
  let boards=0,rims=0,peak=0,min=1;
  for(let k=0;k<m.m.length;k++){
    if(m.m[k]%32!==P.g3.MAT.plank||m.w[k]>-64)continue;
    const first=-m.w[k],row=Math.floor((first-64)*.5);
    const code=row*2+64.2;
    if(Math.abs(first-code)>.0001){
      // 收边条以首边表示板宽，A->B 以第一个面的第四个不同点为参考。
      const a=m.w[k+2]-m.w[k],b=m.w[k+5]-m.w[k];
      assert(Math.abs(a)>.04&&Math.abs(b)<1e-9,'沿长轴横纹应当连续');
      const dx=Math.abs(m.p[(k+5)*3]-m.p[k*3]),dy=Math.abs(m.p[(k+5)*3+1]-m.p[k*3+1]);
      min=Math.min(min,(row>=32?dy:dx)/Math.hypot(dx,dy));
      rims++;k+=5;continue;
    }
    for(let s=0;s<3;s++){
      const off=k+6*s,p=[0,.038,.962,1];
      for(const [j,r] of [0,0,1,0,1,1].entries())peak=Math.max(peak,Math.abs(-m.w[off+j]-code-p[s+r]));
      const dx=Math.abs(m.p[(off+1)*3]-m.p[off*3]);
      const dy=Math.abs(m.p[(off+1)*3+1]-m.p[off*3+1]);
      min=Math.min(min,(row>=32?dy:dx)/(Math.hypot(dx,dy)||1));
    }
    boards++;k+=17;
  }
  assert.equal(rims,patio?12:2);
  assert.equal(peak<.00001,true,id+' 没有对齐实际窄边和倒角 '+peak);
  if(!snow){
    if(patio)assert.equal(boards,12);
    else assert(boards>=2);
    assert(min>.69,id+' 结疤参考轴偏向板宽 '+min);
  }else assert(!boards);
  records.push({id,snow,changed,boards,rims,peak,min});
}
fs.writeFileSync(path.join(out,'boards.json'),JSON.stringify(records,null,2));
console.log(records.filter(d=>!d.snow));
