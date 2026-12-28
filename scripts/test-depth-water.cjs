// node scripts/test-depth-water.cjs [path.json]
// 湖面与地形交线、涉水与游泳交界、电缆舱开口、图形贴合。覆盖每一条经过岸线的网格边。
// 不把走过一条平顺的主路径等价为水岸通过。
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs');
const {P,load}=require('./isolated-castle.cjs')();
for(const n of ['depthLand','depthRelief','depthWalk'])load('js/'+n);
let out=[];
const D=P.DEPTH_LAND;
for(const index of D.order){
  const L=D.level(index),{raw:{basin,elev,rim},nx,ny,xmin,ymin,step,sheets}=L;
  let edges=0,tests=0,peak=0,peakDepth=0,wet=0,falls=0;
  const tag=(i,j)=>L.id+' '+i+' '+j;
  const pt=k=>[xmin+k%nx*step,ymin+Math.floor(k/nx)*step];
  const at=k=>sheets[basin[k]-1]?.z;
  const F=P.DEPTH_WALK;
  for(let j=1;j<ny-1;j++)for(let i=1;i<nx-1;i++){
    const k=j*nx+i;
    if(!basin[k])continue;
    const h=at(k);
    assert(h>elev[k],tag(i,j));
    if(rim[k]<=.004)continue;
    peakDepth=Math.max(peakDepth,h-elev[k]);
    const start=pt(k);
    assert.equal(L.water(...start),h,tag(i,j));wet++;
    for(const h1 of [-1,1])for(const d of [k+h1,k+nx*h1,k+(nx+1)*h1]){
      if(basin[d]){
        assert.equal(at(d),h,tag(i,j)+' 水平接缝');continue;
      }
      if(rim[d]<.012)continue;
      const end=pt(d);
      const f=(h-elev[k])/(elev[d]-elev[k]);
      assert(f>=0&&f<=1,tag(i,j)+' 湖面悬边 '+[elev[k],elev[d],h]);
      edges++;
      const d1=Math.min(.00002,f*.326,(1-f)*.343);
      const p=t=>start.map((v,n)=>v+(end[n]-v)*t);
      const inside=p(f-d1),outside=p(f+d1);
      const inner=L.water(...inside),outer=L.water(...outside);
      if(d1>1e-9){
        assert.equal(inner,h,tag(i,j)+' 缺失水片');
        assert.equal(outer,null,tag(i,j)+' 跨过岸线');
      }
      const gap=Math.abs(F.base(L,...inside)-F.base(L,...outside));
      assert(gap<.0016,tag(i,j)+' 水位跳变 '+gap);
      peak=Math.max(peak,gap);
      tests++;
    }
  }
  for(const seg of L.seg){
    const count=Math.ceil(seg.d*22);
    let prev=null;
    for(let n=0;n<=count;n++){
      const u=seg.a[0]+seg.dx*n/count,v=seg.a[1]+seg.dy*n/count;
      const z=F.base(L,u,v);
      assert(Number.isFinite(z),tag(u,v));
      if(prev!=null&&Math.abs(z-prev)>.183)falls++;
      prev=z;
    }
  }
  const mesh=new P.g3.Mesh();
  P.DEPTH_ART.build(mesh,L);
  let seen=0;
  for(let k=0;k<mesh.w.length;k+=3){
    if(mesh.m[k]%32!==P.g3.MAT.lake||mesh.w[k]!==-996)continue;
    const j=k*3;
    const u=(mesh.p[j]+mesh.p[j+3]+mesh.p[j+6])/3,v=(mesh.p[j+1]+mesh.p[j+4]+mesh.p[j+7])/3;
    const h=mesh.p[j+2];
    assert(Math.abs(mesh.p[j+5]-h)+Math.abs(mesh.p[j+8]-h)<.000001,L.id+' 斜水面');
    const z=L.ground(u,v);if(z==null||Math.abs(z-h)<1e-6)continue;
    assert.equal(L.water(u,v),h,tag(u,v)+' 显示不同步');
    seen++;
  }
  assert(falls===0&&edges>0&&seen>0,L.id+' 通道与水面');
  const entry={id:L.id,pools:sheets.length,wet,edges,tests,physicalMeshFaces:seen,peak,peakDepth};
  console.log(L.id,edges,seen,peak.toFixed(6),peakDepth.toFixed(2));out.push(entry);
}
if(process.argv[2])fs.writeFileSync(process.argv[2],JSON.stringify(out,null,2));
