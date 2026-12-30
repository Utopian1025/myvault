// node scripts/test-spring-bed.cjs
// 隔离采样真实春夏秋冬的地床、植株和卵石，不修改玩家数据。另用 test-home-shoals --fine 检查游鱼。
'use strict';
const assert=require('node:assert/strict');
const {P,load}=require('./isolated-castle.cjs')();
load('js/fort_city',s=>s.replace('  PP.CITY = {','  PP.bedTest=springBed; PP.CITY = {')
  .replace('    for(const [x,y,z,w,h,k,kind] of seeds){',
    '    PP.gravel={seeds,stones,plants:[]}; for(const [x,y,z,w,h,k,kind] of seeds){')
  .replace('      waterPlant(m,u,v,base-.1,h,k,kind,o.season);',
    '        {const start=m.w.length;waterPlant(m,u,v,base-.1,h,k,kind,o.season);'+
    'PP.gravel.plants.push({u,v,base,k,kind,start,end:m.w.length});}'));
const bed=P.CITY,results=[];
// 两条对角线的高差偏离量。水平格与高度单位不同，统一到水平格再计数。
// 门槛在贝台与深沟重叠处取样，实际错位、穿底和回转空间由另外两组测试负责。
const fold={n:0,excess:0,max:0};
for(let j=0;j<34;j++)for(let i=0;i<53;i++){
  const x=18.75+i*.25,y=3+j*.25,z=bed.groundZ(x,y);
  if(z> -6)continue;
  const a=bed.groundZ(x+.25,y),b=bed.groundZ(x,y+.25),r=bed.groundZ(x+.25,y+.25);
  const d=Math.abs(a+b-z-r)*(1.155/2.83);
  fold.n++;fold.max=Math.max(fold.max,d);
  if(d>.082)fold.excess++;
}
console.log(JSON.stringify({fold}));
assert(fold.n>1650&&fold.excess/fold.n<.067&&fold.max<.192,'沉砂坡出现陡折');
for(const season of ['summer','autumn','winter','spring']){
  const m=new P.g3.Mesh();
  const end=P.bedTest(m,{season,snow:season==='winter'});
  const {stones,seeds,plants}=P.gravel;
  const types=[0,0,0,0],anchor=[],codes=[0,0,0];
  const seedsPlaced=plants.filter(q=>q.kind!==3),small=plants.filter(q=>q.kind===3);
  assert.equal(seedsPlaced.length,seeds.length,'有植株被石头挤掉');
  for(const p of seedsPlaced)assert(!seedsPlaced.some(q=>q!==p&&Math.hypot(p.u-q.u,p.v-q.v)<.31999),
    '相邻母丛的根颈重叠 '+p.k);
  assert(small.length>=80&&small.length<200,'贴底矮草过于稀疏或密集');
  for(const p of small){
    assert(p.base<bed.WL-3.58&&p.base> -17.9,'浅岸和最深砂沟保持开放');
    assert(seedsPlaced.some(q=>Math.hypot(q.u-p.u,q.v-p.v)<1.96),'远离母株的散落嫩芽');
    assert(!small.some(q=>p!==q&&Math.hypot(q.u-p.u,q.v-p.v)<.148),'新芽根节彼此挤压');
  }
  assert(plants.length>30&&stones.length>200&&end>0);
  for(const {u,v,k,kind,base,start,end} of plants){
    types[kind]++;
    const gap=Math.min(...stones.map(([a,b,r])=>Math.hypot(a-u,b-v)-r));
    assert(gap>.0789,'草根在石冠里 '+[season,k,gap]);
    anchor.push([u,v,base,k,kind]);
    let wet=0,roots=0,shortest=Infinity,under=0;
    for(let i=start;i<end;i++){
      const x=m.p[i*3],y=m.p[i*3+1],z=m.p[i*3+2];
      assert(Number.isFinite(x+y+z+m.n[i*3]+m.n[i*3+1]+m.n[i*3+2]));
      assert.equal(m.m[i]&31,P.g3.MAT.leaf);
      assert(m.w[i]>=4&&m.w[i]<5&&Math.fround(m.w[i])===m.w[i]);
      const packed=(m.w[i]-4)*8192,integer=Math.floor(packed),wave=integer%8;
      const part=(packed-integer)*32,flex=part%16;
      assert(wave>=0&&wave<=4&&Number.isInteger(part)&&flex>=1&&flex<=15);
      codes[part>=16?1:integer&8?2:0]++;
      shortest=Math.min(shortest,flex);
      if(packed-integer>=.5)assert.equal(integer&8,0);
      const height=z-bed.groundZ(x,y);
      if(wave===0&&height<0)roots++;
      if(height>.021)wet++;
      // 最小长势遇下行波峰时，矮株仍有叶尖露出泥层。位移沿叶序，锚根不动。
      if(height-.3552*wave/4*flex/15>.021)under++;
      assert(z<bed.WL-.25,'出水 '+[season,k,z]);
    }
    assert(roots>0&&wet>0,'植株需同时入泥、露叶 '+[season,k,roots,wet]);
    if(kind===3)assert(shortest<11&&under>0,'短叶在弱生长季被水流压入砂中 '+[season,k,shortest]);
  }
  assert(types.every(n=>n>0));
  assert(codes.every(n=>n>0),'水草缺叶缘或中脉');
  if(results.length)assert.deepEqual(anchor,results[0].anchor,'季节变化不应把草根挪离原来的石缝');
  const row={season,types,codes,stones:stones.length,plants:plants.length,triangles:(end-plants[0].start)/3};
  console.log(JSON.stringify(row));results.push({row,anchor});
}
