// node scripts/test-cattails.cjs
// 用实际岸坡与石块的顶面判定七个香蒲根丛，独立检查每根花茎、每片叶鞘与整株的受风权重。
'use strict';
const assert=require('node:assert/strict'),{P,load}=require('./isolated-castle.cjs')();
load('js/fort_city',s=>s.replace('PP.CITY = {','PP.CITY = {typha,springBank,springStones,')
  .replace('        if(stem){\n          // 弯茎','        PP.roots.push({i,j,A,stem,first:m.w.length});if(stem){\n          // 弯茎'));
const C=P.CITY;
for(const season of ['spring','summer','autumn','winter']){
  const M=P.g3.MAT,o={season,snow:season==='winter'};
  const g=new P.g3.Mesh(),foot=C.springBank(g,o),base=g.p.length;
  C.springStones(g,o,foot);
  function roof(x,y){
    let top=-Infinity,bank=false;
    const p=g.p;
    for(let i=0;i<p.length;i+=9){
      const dx=p[i+3]-p[i],dy=p[i+4]-p[i+1],ex=p[i+6]-p[i],ey=p[i+7]-p[i+1],d=dx*ey-dy*ex;
      if(Math.abs(d)<1e-9)continue;
      const u=((x-p[i])*ey-(y-p[i+1])*ex)/d,v=(dx*(y-p[i+1])-dy*(x-p[i]))/d;
      if(u<0||v<0||u+v>1)continue;
      const z=p[i+2]+(p[i+5]-p[i+2])*u+(p[i+8]-p[i+2])*v;
      if(top<z){top=z;bank=i<base;}
    }
    return {top,bank};
  }
  const m=new P.g3.Mesh();
  P.roots=[];
  C.typha(m,o,foot);
  assert.equal(P.roots.length,112);
  const stat={season,shoots:0,leaves:0,low:Infinity,high:0,faces:m.p.length/9,flipped:0,still:0,fold:1};
  for(const [i,r] of P.roots.entries()){
    const [x,y,z]=r.A,{top,bank}=roof(x,y);
    assert.ok(bank&&Math.abs(top-z-.087)<.0001&&top<C.WL-.017,'根须须从泥中伸出 '+[r.i,r.j,top,z]);
    stat.low=Math.min(stat.low,C.WL-top);
    stat.high=Math.max(stat.high,C.WL-top);
    const end=P.roots[i+1]?.first??m.w.length;
    let up=0,earth=0;
    for(let j=r.first;j<end;j++){
      const h=m.p[3*j+2]-C.WL;
      if(h<=0){assert.equal(m.w[j],0);stat.still++;}
      assert.ok(m.w[j]>=0&&m.w[j]<.1);
      if(h>.033)up++;
      if(m.p[3*j+2]<top)earth++;
      assert.equal(m.m[j],M.leaf);
      if(r.stem||j%3)continue;
      const a=j*3,p=m.p,k=2.83/1.155;
      const dx=p[a+3]-p[a],dy=p[a+4]-p[a+1],dz=(p[a+5]-p[a+2])/k;
      const ex=p[a+6]-p[a],ey=p[a+7]-p[a+1],ez=(p[a+8]-p[a+2])/k;
      const X=dy*ez-dz*ey,Y=dz*ex-dx*ez,Z=dx*ey-dy*ex;
      const area=Math.hypot(X,Y,Z);
      assert.ok(area>1e-9,'零面 '+i);
      const dp=(X*m.n[a]+Y*m.n[a+1]+Z*m.n[a+2])/area;
      stat.fold=Math.min(stat.fold,dp);
      if(dp<0)stat.flipped++;
    }
    if(r.stem)stat.shoots++;else stat.leaves++;
    assert.ok(up>1&&earth>1,'叶鞘或花序未穿过泥水交界 '+i);
  }
  for(const a of [m.p,m.c,m.n,m.w])assert.ok(a.every(Number.isFinite));
  assert.equal(stat.shoots,21);assert.equal(stat.flipped,0);
  console.log(JSON.stringify(stat));
}
