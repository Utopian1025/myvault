// node scripts/test-ravine-incline.cjs [DIR]
// 萤石泉与台地齐平处，沿崖壁折返的岩褶不应再变成一道暗弧。独立验三角面朝向、法线和承重。
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {P}=require('./isolated-castle.cjs')(),{RAVINE:R,RAVINE_ART:A}=P;
const {atan2,hypot,max,min,abs}=Math;
const mesh=new P.g3.Mesh(),rows=A.earth(mesh),n=rows.length;
const report={columns:n,flat:0,ground:0,folds:0,downNormals:0,cliff:0,minStep:1,minUp:1,maxError:0};
const errors=[];
const observed=new Map();
for(let i=0;i<mesh.w.length;i++){
  const w=mesh.w[i];
  if(w> -983||w<=-991)continue;
  const key=mesh.p.slice(3*i,3*i+3).map(v=>v.toFixed(6)).join('/');
  if(observed.has(key))assert.equal(observed.get(key),w,'共点的坡面参数不同');
  observed.set(key,w);
  assert.equal(w,Math.fround(w));
}
assert.equal(observed.size,n*9);
const weight=mark=>Math.floor(-mark)-983;
const data=mark=>Math.round((-mark%1)*16384);
const levels=new Set();
for(const col of rows){
  assert.equal(data(col[7].inner),data(col[7].bed));
  assert.equal(data(col[15].inner),data(col[15].track));
  assert.equal(weight(col[7].inner),0);assert.equal(weight(col[15].inner),0);
  for(let j=7;j<=15;j++){
    const p=col[j],key=p.slice(0,3).map(v=>v.toFixed(6)).join('/');
    assert.equal(observed.get(key),p.inner);
    levels.add(weight(p.inner));
  }
}
assert.equal(levels.size,8);
report.talus=observed.size;
report.levels=levels.size;
const at=p=>R.levels(atan2(p[1]-24,p[0]-24)),d=p=>hypot(p[0]-24,p[1]-24);
for(let i=0;i<n;i++){
  const a=rows[i],b=rows[(i+1)%n],qa=at(a[7]),qb=at(b[7]);
  if(min(qa.height-qa.deep,qb.height-qb.deep)>9){
    report.cliff++;
    assert(a[15][2]-a[7][2]>8.7);
    continue;
  }
  if(max(qa.height-qa.deep,qb.height-qb.deep)>.43)continue;
  report.flat++;
  for(let j=7;j<=15;j++)assert.equal(weight(a[j].inner),0,'平坡不应出现半幅岩墙');
  for(let j=8;j<=15;j++){
    const width=d(a[j])-d(a[j-1]);
    report.minStep=min(report.minStep,width);
    for(const [p,q,r] of [[a[j-1],a[j],b[j]],[a[j-1],b[j],b[j-1]]]){
      const up=(q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0]);
      const normal=min(p.n[2],q.n[2],r.n[2]);
      report.minUp=min(report.minUp,normal);
      report.folds+=+(up<=0);report.downNormals+=+(normal<.79);
      const x=(p[0]+q[0]+r[0])/3,y=(p[1]+q[1]+r[1])/3,z=(p[2]+q[2]+r[2])/3;
      const h=A.stoneBed(x,y),error=h==null?99:abs(h-z);
      report.maxError=max(report.maxError,error);
      report.ground++;
      if(width<.031||normal<.79||up<=0||error>1e-5)errors.push({i,j,x,y,width,normal,up,error});
    }
  }
}
// 逐面检验改过的岩搁板。不是只查中心线，给行走中的肩头预留真实体素碰撞环的半径 .2。
// 体素步高 1，路网最高体型 7.8。只量能负重的下层岩床，西向低隘另作上坡复核。
report.head=report.shoulder=report.tests=report.ring=0;
report.margin=10;
for(let i=0;i<n;i++){
  const a=rows[i],b=rows[(i+1)%n];
  if(min(at(a[7]).height,at(b[7]).height)<-30.29)continue;
  for(let j=7;j<15;j++){
    for(const [p,q,r] of [[a[j],a[j+1],b[j+1]],[a[j],b[j+1],b[j]]]){
      for(let u=0;u<=10;u++)for(let v=0;v<=10-u;v++){
        const point=p.map((x,k)=>x+(q[k]-x)*u*.1+(r[k]-x)*v*.1);
        const z=point[2]+33.5;
        if(z<=1||z>=7.8)continue;
        const h=d(point)-at(point).ledge+.49;
        report.margin=min(report.margin,h);
        report[ z>=6.1?'head':'shoulder' ]++;
        report.tests++;
        const x=point[0],y=point[1];
        for(let k=0;k<12;k++){
          const t=k*Math.PI/6;
          const u=x+Math.cos(t)*.2,v=y+Math.sin(t)*.2;
          if(R.floor(u,v)===-33.5)errors.push({i,j,x,y,z,h,k});
          report.ring++;
        }
      }
    }
  }
}
// 检查东西两座台根在低层实际站位上的占地，东台根在岩唇以下必须退到泉壁之后。
// 从泉后看见的黑楔原来最低伸到 -33.997，出现在实际岩壁前面。
const platforms=new P.g3.Mesh();
A.switchback(platforms,{season:'summer'},P.FORT);
report.east=report.west=report.projections=report.wedge=0;
for(let k=0;k<platforms.w.length;k++){
  const [x,y,z]=platforms.p.slice(3*k,3*k+3),dx=x-24,dy=y-24;
  if((platforms.m[k]&31)!==P.g3.MAT.rock||z>=-19.41)continue;
  const q=R.levels(atan2(dy,dx)),r=hypot(dx,dy);
  report[x>24?'east':'west']++;
  if(x>24&&z<-24.875&&abs(dy)<3.24&&r<q.ledge+.226)report.wedge++;
  const h=R.floor(x,y);
  if(h==null||z<h+1||z>h+7.8)continue;
  report.projections++;
}
assert(report.east>0&&report.west>0);
assert.equal(report.projections,0,'两侧承重岩进入下层的站立区');
assert.equal(report.wedge,0,'台根在泉壁前露出');
const out=process.argv[2];
if(out){
  fs.mkdirSync(out,{recursive:true});
  fs.writeFileSync(path.join(out,'incline.json'),JSON.stringify({report,errors},null,2));
}
console.log(report);
assert(report.flat>50&&report.cliff>40&&report.ground>880);
assert.equal(errors.length,0,JSON.stringify(errors.slice(0,2)));
