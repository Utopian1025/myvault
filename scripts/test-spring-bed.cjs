// node scripts/test-spring-bed.cjs
// 隔离采样真实春夏秋冬的地床、植株和卵石，不修改玩家数据。另用 test-home-shoals --fine 检查游鱼。
'use strict';
const assert=require('node:assert/strict');
const {P,load}=require('./isolated-castle.cjs')();
load('js/fort_city',s=>s.replace('  PP.CITY = {','  PP.bedTest=springBed; PP.CITY = {')
  .replace('    for(const [x,y,z,w,h,k,kind] of seeds){',
    '    PP.gravel={seeds,stones,plants:[]}; for(const [x,y,z,w,h,k,kind] of seeds){')
  .replace('        waterPlant(m,u,v,base-.1,h,k,kind,o.season);',
    '        {const start=m.w.length;waterPlant(m,u,v,base-.1,h,k,kind,o.season);'+
    'PP.gravel.plants.push({u,v,base,k,kind,start,end:m.w.length});}'));
const bed=P.CITY,results=[];
for(const season of ['summer','autumn','winter','spring']){
  const m=new P.g3.Mesh();
  const end=P.bedTest(m,{season,snow:season==='winter'});
  const {stones,seeds,plants}=P.gravel;
  const types=[0,0,0],anchor=[];
  assert.equal(plants.length,seeds.length,'有植株被石头挤掉');
  assert(plants.length>30&&stones.length>200&&end>0);
  for(const {u,v,k,kind,base,start,end} of plants){
    types[kind]++;
    const gap=Math.min(...stones.map(([a,b,r])=>Math.hypot(a-u,b-v)-r));
    assert(gap>.0789,'草根在石冠里 '+[season,k,gap]);
    anchor.push([u,v,base,k,kind]);
    let wet=0,roots=0;
    for(let i=start;i<end;i++){
      const x=m.p[i*3],y=m.p[i*3+1],z=m.p[i*3+2];
      assert(Number.isFinite(x+y+z+m.n[i*3]+m.n[i*3+1]+m.n[i*3+2]));
      assert.equal(m.m[i]&31,P.g3.MAT.leaf);
      assert(m.w[i]>=4&&m.w[i]<5&&Math.fround(m.w[i])===m.w[i]);
      const wave=(m.w[i]-4)*8192%8;
      assert(wave>=0&&wave<=4);
      const height=z-bed.groundZ(x,y);
      if(wave===0&&height<0)roots++;
      if(height>.021)wet++;
      assert(z<bed.WL-.25,'出水 '+[season,k,z]);
    }
    assert(roots>0&&wet>0,'植株需同时入泥、露叶 '+[season,k,roots,wet]);
  }
  assert(types.every(n=>n>0));
  if(results.length)assert.deepEqual(anchor,results[0].anchor,'季节变化不应把草根挪离原来的石缝');
  const row={season,types,stones:stones.length,plants:plants.length,triangles:(end-plants[0].start)/3};
  console.log(JSON.stringify(row));results.push({row,anchor});
}
