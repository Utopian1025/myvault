// 对照实际岸带三角面。根必须埋下，主要叶片要从同一个颈部连续冒出，不能只剩几片不相连的尖角。
const assert=require('node:assert/strict');
const {P,load}=require('./isolated-castle.cjs')();
load('js/fort_city',s=>s.replace('PP.CITY = {','PP.CITY = {shoreWalk,pierGarden,')
  .replace('    wallBeds(m,o,height);','    return height;'));
load('js/fort',s=>s.replace('PP.FORT = {','PP.FORT = {gardenBounds,'));
P.FORT.gardenBounds();
const surface=P.CITY.shoreWalk();
// 靠码头这一簇长在结构下压的地面，不能回退成没有码头的原坡。
assert.ok(Math.abs(surface(26.823371,51.170035)+.4)<.00001);
const leaf=P.BOTANY.leaf;
const data=[];
const outside=(m,i)=>{
  for(let j=i;j<i+3;j++)if(surface(m.p[j*3],m.p[j*3+1])!=null)return false;
  return true;
};
for(const season of ['spring','summer','autumn','winter']){
  const m=new P.g3.Mesh(),plants=new Map(),sites=new Map();
  const o={season,snow:season==='winter'};
  const key=(x,y)=>x+','+y;
  P.CITY.pierGarden(null,o,surface,(x,y,r)=>sites.set(key(x,y),r));
  let leaves=0,deep=0,broken=0,buried=0,overRim=0,buds=0,fliers=0,max=0;
  P.BOTANY.leaf=(mesh,p,a,d,h,b,w,...rest)=>{
    const id=key(p[0],p[1]),seat=sites.get(id),root=surface(p[0],p[1])-p[2];
    assert.ok(seat>0&&d+w<seat,'叶冠越出预留的接驳台花圃');
    if(!(root>0))fliers++;
    if(root>seat*.12)deep++;
    if(rest[3]===3)return leaf(mesh,p,a,d,h,b,w,...rest);
    const from=m.w.length;
    leaf(mesh,p,a,d,h,b,w,...rest);
    leaves++;
    const steps=new Map();
    let aboveCliff=false;
    for(let i=from;i<m.w.length;i++){
      const l=m.w[i]-2097152,x=m.p[3*i],y=m.p[3*i+1],z=m.p[3*i+2];
      if(l%256!==128)continue;
      const t=Math.floor(l/256)%256/255,q=surface(x,y);
      if(q==null){aboveCliff=true;continue;}
      steps.set(t,z-q);
    }
    let rise=0,turns=0,on=false;
    for(const [t,dz] of Array.from(steps).sort((a,b)=>a[0]-b[0])){
      if(!on&&dz>0)turns++;
      on=dz>0;
      rise=Math.max(rise,dz);
    }
    if(turns>1)broken++;
    if(aboveCliff){overRim++;assert.ok(rise>0,'悬崖外展的蕨根要先从土面穿出');}
    if(rise<seat*.18&&!aboveCliff)buried++;
    if(rise>seat*.24)plants.set(id,(plants.get(id)||0)+1);
    else if(!plants.has(id))plants.set(id,0);
    max=Math.max(max,rise);
  };
  P.CITY.pierGarden(m,o,surface);
  for(const n of plants.values())if(n<4)buds++;
  let loam=0;
  for(let i=0;i<m.w.length;i+=3){
    if(m.w[i] < -975.5||m.w[i]> -975)continue;
    loam++;
    assert.equal(m.m[i],o.snow?P.g3.MAT.snow:P.g3.MAT.grass);
    assert.ok(!outside(m,i),'根旁土层超出悬崖');
    for(let j=i;j<i+3;j++){
      const h=surface(m.p[j*3],m.p[j*3+1]);
      assert.ok(h!=null&&Math.abs(h-m.p[3*j+2])<.028,'表土超出坡面');
    }
  }
  assert.ok(loam>plants.size*25&&loam<=plants.size*33);
  for(const a of [m.p,m.c,m.n,m.w])assert.ok(a.every(Number.isFinite));
  data.push({season,beds:plants.size,leaves,loam,overRim,faces:m.p.length/9,deep,buried,broken,buds,fliers,max});
}
P.BOTANY.leaf=leaf;
console.table(data);
assert.ok(data.every(a=>a.beds>40&&a.leaves>=a.beds*5&&!a.deep&&!a.fliers&&!a.buds&&!a.broken&&!a.buried));
