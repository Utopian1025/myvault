// 不把器具直接造在测试选的高度。记录正式建岛和活动层实际传到 Mesh 的每个器具原点。
'use strict';
const {P,context}=require('./isolated-castle.cjs')(),assert=require('node:assert/strict');
require('./load-landscapes.cjs')(context);
const {g3:G,DEST:D,COUNTRY3D:C,BROOK:B}=P,report={sites:0,layers:{},ramps:[],feet:[],rooms:0,brook:{}};
const pk=G.Mesh.prototype.pk;
const near=(x,y)=>Math.abs(x-y)<1e-7;
for(const id of ['garden','farm','orchard','pasture','coffee']){
  const sites=C.sites(id),matched=new Set(),postHeights=[];
  let layer='static';
  const axis=(u,v)=>D.surfZ(id,u,v);
  const floor=(x,y)=>{
    const u=Math.floor(x),v=Math.floor(y),a=x-u,b=y-v;
    return (1-Math.max(a,b))*axis(u,v)+Math.min(a,b)*axis(u+1,v+1)+Math.abs(a-b)*(a>b?axis(u+1,v):axis(u,v+1));
  };
  G.Mesh.prototype.pk=function(num){
    const s=sites.find(x=>x.pk===num&&near(x.u,this.ox)&&near(x.v,this.oy));
    if(s){
      const z=axis(s.u,s.v);
      assert(near(this.oz,z),s.pk+' '+layer+' 高度错位 '+this.oz+' / '+z);
      matched.add(num);report.layers[layer]=(report.layers[layer]||0)+1;
    }
    return pk.call(this,num);
  };
  const frame=D.build(id,{season:'summer'});
  for(const s of sites){
    const z=axis(s.u,s.v),ground=floor(s.u,s.v);
    if(!near(z,ground))report.ramps.push({pk:s.pk,z,ground,delta:ground-z});
    if(s.kind==='compost'){
      for(const x of [-1.23,1.23])for(const y of [-.74,.74]){
        const u=s.u+x,v=s.v+y;
        let toe=Infinity;
        for(let i=0;i<frame.p.length;i+=3){
          if(Math.abs(Math.abs(frame.p[i]-u)-.104)<1e-4&&Math.abs(Math.abs(frame.p[i+1]-v)-.102)<1e-4)toe=Math.min(toe,frame.p[i+2]);
        }
        const buried=floor(u,v)-toe;
        assert(Math.abs(buried-.183)<.0001,'堆肥箱支柱埋深不符 '+buried);
        postHeights.push(buried);
      }
      report.feet=postHeights;
    }
  }
  layer='harvest';
  C.products(new G.Mesh(),id,axis,{season:'summer',state:s=>s.kind==='plot'?null:undefined});
  layer='motion';
  D.dyn(id,{season:'summer',t:.694,player:D.spawn(id)});
  for(const s of sites)assert(matched.has(s.pk),id+' '+s.pk+' 漏掉所有图层');
  report.sites+=matched.size;
  const r=D.landmark(id);
  assert(near(floor(r.u,r.v),axis(r.u,r.v)),'室内原点 '+id);report.rooms++;
}
G.Mesh.prototype.pk=pk;
assert.equal(report.sites,26);assert.equal(report.feet.length,4);
const b=B.box;
assert(near(b.z,B.floor(b.u,b.v))&&near(b.z,D.surfZ('brook',b.u,b.v)),'鱼饵箱');
for(const spot of B.spots){
  // 钓位站在木桥和岸石上，绝不能拿水下河床的标高代替站姿。
  const {u,v}=spot,feet=B.walkZ(u,v),bed=B.floor(u,v);
  assert(near(feet,1.25)&&feet>bed,'钓台与站位错位');
  report.brook[spot.id]={feet,bed};
}
console.log(JSON.stringify(report,null,2));
