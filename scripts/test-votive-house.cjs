// node scripts/test-votive-house.cjs
// 小祠实体、香灰与挂签的网格，单独按真顶点检查拾取和承托。无用户数据。
'use strict';
const {P,load}=require('./isolated-castle.cjs')(),assert=require('node:assert/strict');
load('js/fort',s=>s.replace('PP.FORT = {','PP.FORT = {sproutKeeper,votiveHouse,votivePaving,votiveVisit,ashBowl,SHRINE,PK,')
  .replace('function turnedClay(m,p,profile,n,material,glazed=false,lobe=0){','$& const begin=m.p.length;')
  .replace(/  }\s+function ashBowl\(/,'    m.clayBounds?.(begin,m.p.length);\n  }\n  function ashBowl('));
const {Mesh,MAT:M}=P.g3,F=P.FORT,{u,v}=F.SHRINE,h=P.CITY.GT,id=F.PK.shrine;
const p=(x,y,z)=>[u+x,v+y,h+z],report={};
const check=(m,part)=>{
  for(const a of [m.p,m.c,m.n,m.w,m.m])assert.ok(a.every(Number.isFinite),part+' 数值');
  assert.ok(m.c.every(a=>a>=0&&a<=1.01));
  let zero=0;
  for(let i=0;i<m.p.length;i+=9){
    const a=m.p,x=a[i+3]-a[i],y=a[i+4]-a[i+1],z=a[i+5]-a[i+2],
      X=a[i+6]-a[i],Y=a[i+7]-a[i+1],Z=a[i+8]-a[i+2];
    if(Math.hypot(y*Z-z*Y,z*X-x*Z,x*Y-y*X)<1e-11)zero++;
  }
  return {faces:m.m.length/3,zero};
};
const keeper=new Mesh();
keeper.pk(id);F.sproutKeeper(keeper,p);
report.keeper=check(keeper,'木雕');
assert.ok(keeper.m.every(a=>a===32*id+M.flat));
assert.equal(report.keeper.zero,0);
// 用实际壳面查坐像到桌边的净距。边穿越台面上下沿的交点也要算。
const contact=()=>{
  const vtx=i=>[keeper.p[i]-u,keeper.p[i+1]-v,keeper.p[i+2]-h];
  let farBase=-1e3,farKnee=farBase;
  for(let i=0;i<keeper.p.length;i+=9){
    for(let j=0;j<3;j++){
      const [x,y,z]=vtx(i+j*3),[X,Y,Z]=vtx(i+(j+1)%3*3);
      for(const [lo,hi,base] of [[.667,1.862,true],[1.854,2.119,false]]){
        const end=z>=lo&&z<=hi?x:-Infinity;
        const meet=a=>(a-z)*(a-Z)<0?x+(X-x)*(a-z)/(Z-z):-Infinity;
        const test=Math.max(end,meet(lo),meet(hi));
        if(base)farBase=Math.max(test,farBase);else farKnee=Math.max(test,farKnee);
      }
    }
  }
  // 按实际三角形查每段手指跟陶盆外壁相交的深度。与圆柱近似不同，盆壁有弧度与十六个面。
  const parts=[],hands=new Mesh();let pot;
  const render=hands.stem;
  hands.stem=function(a,b,r,s,color,mat,n){
    const lo=this.p.length;
    const res=render.call(this,a,b,r,s,color,mat,n);
    if(a[2]-h>2.9&&a[2]-h<3.25&&Math.abs(a[1]-v)>.09)
      parts.push({lo,hi:this.p.length,a,b});
    return res;
  };
  hands.clayBounds=(lo,hi)=>{pot={lo,hi};};
  F.sproutKeeper(hands,p);assert.ok(pot);assert.equal(parts.length,14);
  const data=hands.p;
  // 陶盆第一个底圈从轴心向外展开。用底圈自身定轴，不依赖在小祠中的坐标。
  const center=data[pot.lo],cy0=data[pot.lo+1];
  const hit=(x,y,z)=>{
    const base=center,dx=x-base,dy=y-cy0,d=Math.hypot(dx,dy),cx=dx/d,cy=dy/d;
    let radius=-1;
    for(let i=pot.lo;i<pot.hi;i+=9){
      const side=j=>cx*(data[j+1]-cy0)-cy*(data[j]-base);
      const a=side(i),b=side(i+3)-a,c=side(i+6)-a,D=data[i+2]-z,E=data[i+5]-z-D,F=data[i+8]-z-D;
      const det=b*F-E*c;
      if(Math.abs(det)<1e-11)continue;
      const t=(c*D-a*F)/det,r=(a*E-b*D)/det;
      if(t< -1e-9||r< -1e-9||t+r>1.00000001)continue;
      const k=j=>data[j]+t*(data[j+3]-data[j])+r*(data[j+6]-data[j]);
      radius=Math.max(radius,cx*(k(i)-base)+cy*(k(i+1)-cy0));
    }
    assert.ok(radius>0);return d-radius;
  };
  const digits=parts.map(({lo,hi})=>{
    const delta=[];
    for(let i=lo;i<hi;i+=3)delta.push(hit(data[i],data[i+1],data[i+2]));
    return [Math.min(...delta),Math.max(...delta)];
  });
  return {base:-.513-farBase,knee:-.616-farKnee,digits};
};
const grip=contact();
console.log('手指和桌面',JSON.stringify(grip,(k,a)=>typeof a==='number'?+a.toFixed(4):a));
assert.ok(grip.base>.012&&grip.knee>.012,'桌与坐像打架');
for(const [inner,outer] of grip.digits){
  assert.ok(inner<-.001&&inner>-.027,'手指离开了陶盆，或埋进盆壁过深');
  assert.ok(outer>.026&&outer<.12,'手指藏进陶盆');
}
const altar=new Mesh();
F.ashBowl(altar,p);
report.ash=check(altar,'香炉');
const stone=new Mesh();
F.votivePaving(stone,p);
report.paving=check(stone,'磨石');
assert.equal(report.paving.zero,0);
assert.ok(stone.m.every(t=>t===M.rock));
const feet=[];
let least=Infinity,most=-Infinity;
for(let i=0;i<altar.p.length;i+=3){
  const [x,y,z]=altar.p.slice(i,i+3);
  if(z>h+.672)continue;
  let high=-1e4;
  for(let j=0;j<stone.p.length;j+=9){
    const r=stone.p,ax=r[j],ay=r[j+1],az=r[j+2];
    const a=r[j+3]-ax,b=r[j+4]-ay,c=r[j+6]-ax,d=r[j+7]-ay;
    const det=a*d-b*c;if(Math.abs(det)<1e-11)continue;
    const t=((x-ax)*d-c*(y-ay))/det,k=(a*(y-ay)-(x-ax)*b)/det;
    if(t< -1e-8||k< -1e-8||k+t>1.00000001)continue;
    high=Math.max(high,az+(r[j+5]-az)*t+(r[j+8]-az)*k);
  }
  feet.push(high-z);
  least=Math.min(least,high-z);most=Math.max(most,high-z);
}
report.feet={rim:feet.length,least,most};
assert.ok(feet.length>48&&least>0&&most<.004,'香炉支点要落在石上');

for(const season of ['summer','winter']){
  const m=new Mesh();
  F.votiveHouse(m,{season,snow:season==='winter'});
  report[season]=check(m,'祈愿亭');
  assert.ok(m.m.some(mat=>mat>>5===id));
  assert.equal(report[season].zero,0);
  assert.ok(report[season].faces<19000,'小龛超出本次几何预算');
  assert.equal(m.pick,0);
}
let poses=0,small=Infinity,large=0,smoke=0;
for(const d of [2,17,57])for(const count of [0,1,4,5,6,10])for(let j=0;j<=30;j++){
  const m=new Mesh(),left=1-j/30;
  m.pk(3);m.sway=.061;
  F.votiveVisit(m,{count,left},.437*j,p(d,0,4.1));
  const info=check(m,'还愿');
  assert.equal(m.sway,.061);assert.equal(m.pick,3);
  if(d>56||!count&&!left){assert.equal(m.w.length,0);continue;}
  let coals=0,rope=0,top=0,burnt=0;
  for(const [i,a] of m.m.entries()){
    const t=a%32;
    if(t===M.glass){
      assert.equal(a>>5,0);
      assert.ok(m.w[i]>=-998&&m.w[i]<=-997);smoke++;
    }else{
      assert.equal(a>>5,id);
      if(t===M.glow){coals++;top=Math.max(top,m.p[3*i+2]-h);}
      if(t===M.cloth)rope++;
      if(t===M.flat&&m.p[i*3]>u+1)burnt++;
    }
  }
  assert.equal(!!left,!!coals&&!!burnt);
  assert.equal(!!count,!!rope);
  if(left){assert.ok(Math.abs(top-1.982-.217-left*.946)<.007);small=Math.min(small,top);large=Math.max(large,top);}
  poses++;
}
console.log({...report,poses,small,large,smoke});
