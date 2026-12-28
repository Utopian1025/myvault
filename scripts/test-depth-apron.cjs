// node scripts/test-depth-apron.cjs [--dense]
// 门后哪部分在邻层就绪前能看到，必须是原网格的一部分。对照楼层实面、共享门槛和斜向视线。
'use strict';
const assert=require('node:assert/strict');
const {P,load}=require('./inspect-traveler.cjs')();
for(const k of ['fort_city','botany','depthLand','depthRelief','depthCache','depthWind','depthLinks','depthWalk'])load(k);
const D=P.DEPTH_LAND,A=P.DEPTH_CACHE,G=P.g3,K=D.K,dense=process.argv.includes('--dense');
const {abs,min,max,hypot,fround}=Math;
const report={surfaces:0,bytes:0,triangles:0,checks:0,visible:0,missing:0,peak:0,near:0,wrong:0,leaks:[],pairs:[]};
const sample=(j,d,s,z)=>[j.x+d*j.X*j.side-j.Y*s,j.y+d*j.Y*j.side+j.X*s,j.z+z];
const mask=(a,b,batch)=>{
  let row=0;
  for(let i=0;i<a.m.length;i+=3){
    const mat=a.m[i];
    let ok=false;
    for(;row<b.m.length;row+=3){
      if(mat!==b.m[row]||a.p[i*3]!==fround(b.p[row*3]))continue;
      for(let t=0;t<9;t++)if(a.p[i*3+t]!==fround(b.p[row*3+t]))break;else if(t===8)ok=true;
      if(ok){row+=3;break;}
    }
    if(!ok)throw Error('门窗取样偏离真地形 '+batch+' '+JSON.stringify({i,p:[...a.p.slice(3*i,3*i+9)]}));
    report.triangles++;
  }
};
function plan(m){
  const n=m.m.length/3,raw=new Float64Array(n*15);
  for(let k=0;k<n;k++){
    const i=k*9,b=k*15,p=m.p,x=p[i],y=p[i+1],z=p[i+2],X=p[i+3],Y=p[i+4],Z=p[i+5],u=p[i+6],v=p[i+7],w=p[i+8];
    raw.set([min(x,X,u),min(y,Y,v),min(z,Z,w),max(x,X,u),max(y,Y,v),max(z,Z,w),x,y,z,X-x,Y-y,Z-z,u-x,v-y,w-z],b);
  }
  return (a,t)=>{
    const [x,y,z]=a,dx=t[0]-x,dy=t[1]-y,dz=t[2]-z;
    const vx=1/dx,vy=1/dy,vz=1/dz;
    let first=167;
    for(let i=0;i<raw.length;i+=15){
      const ax=(raw[i]-x)*vx,ay=(raw[i+1]-y)*vy,az=(raw[i+2]-z)*vz;
      const bx=(raw[i+3]-x)*vx,by=(raw[i+4]-y)*vy,bz=(raw[i+5]-z)*vz;
      if(max(0,min(ax,bx),min(ay,by),min(az,bz))>min(first,max(ax,bx),max(ay,by),max(az,bz))+.001)continue;
      const ex=raw[i+9],ey=raw[i+10],ez=raw[i+11],fx=raw[i+12],fy=raw[i+13],fz=raw[i+14];
      const h=dy*fz-dz*fy,j=dz*fx-dx*fz,k=dx*fy-dy*fx,d=ex*h+ey*j+ez*k;
      if(abs(d)<1e-9)continue;
      const px=x-raw[i+6],py=y-raw[i+7],pz=z-raw[i+8],u=(px*h+py*j+pz*k)/d;
      if(u<-.0001||u>1.0001)continue;
      const p=py*ez-pz*ey,q=pz*ex-px*ez,r=px*ey-py*ex,v=(p*dx+q*dy+r*dz)/d;
      if(v<-.0001||u+v>1.0001)continue;
      const dist=(p*fx+q*fy+r*fz)/d;
      if(dist>.982&&dist<first)first=dist;
    }
    return first===167?Infinity:first*hypot(dx,dy,dz/K);
  };
}
const gates=[];
for(const i of D.order)for(const j of D.doors[i])if(!j.cable)gates.push([i,j]);
for(const [from,j] of gates){
  const key=D.defs[from].id+'-'+D.defs[j.link].id;
  const L=D.level(j.link),orig=L.wallRibs,own=L.solids;
  const timer=performance.now(),batch=A.preview(P,{doors:[j]})[j.link].mesh,elapsed=performance.now()-timer;
  assert.equal(L.wallRibs,orig);assert.equal(L.solids,own);assert.equal(L,D.level(j.link));
  assert(Object.values(batch).every(arr=>arr.every(Number.isFinite)),key+' 数据非有限值');
  const s={key,faces:batch.m.length/3,ms:+elapsed.toFixed(2),bytes:Object.values(batch).reduce((n,v)=>n+v.byteLength,0),rays:0,hit:0,lost:0,near:0,peak:0};
  report.bytes+=s.bytes;
  const info=A.pack(P,{item:{mesh:batch}}).item.info;
  assert.equal(info.cornerCount,batch.m.length);
  const {order,vertices}=info.packed,glass=info.indices?.length||0;
  const corners=vertices.length/11;
  assert.equal(order.length,info.cornerCount+glass);
  // 除了光栅化坐标，逐角比较脊线法线、干湿土色、所有材质和二次提交的透明水面。
  for(let i=0;i<info.cornerCount;i++){
    const j=order[i];assert(j<corners);
    for(let k=0;k<3;k++){
      assert.equal(vertices[3*j+k],batch.p[3*i+k]);
      assert.equal(vertices[corners*3+3*j+k],batch.n[3*i+k]);
      assert.equal(vertices[corners*6+3*j+k],batch.c[3*i+k]);
    }
    assert.equal(vertices[corners*9+j],batch.m[i]);assert.equal(vertices[corners*10+j],batch.w[i]);
  }
  for(let i=0;i<glass;i++)assert.equal(order[info.cornerCount+i],order[info.indices[i]]);
  s.corners=corners;s.glass=glass;
  s.payload=order.byteLength+vertices.byteLength+(info.bounds?.byteLength||0)+(info.indices?.byteLength||0);
  report.payload=(report.payload||0)+s.payload;
  report.corners=(report.corners||0)+s.corners;
  report.glass=(report.glass||0)+s.glass;
  const full=new G.Mesh();P.DEPTH_ART.surface(full,L);P.DEPTH_ART.trail(full,L);
  mask(batch,full,key);report.surfaces+=full.m.length/3;
  const sky=plan(full),gate=plan(batch),n=dense?13:7;
  const here=D.level(from);
  // 石门的两条路可能在平面图中重叠。除门槛外，山背的一张岩皮也不能刺进本层的通行面。
  s.overlap=0;s.space=null;
  for(let i=0;i<batch.m.length;i++){
    const x=batch.p[3*i],y=batch.p[3*i+1],z=batch.p[3*i+2],floor=here.ground(x,y);
    if(floor==null||abs(floor-j.z)>77||hypot(x-j.x,y-j.y)>93||here.edge(x,y)<.3)continue;
    if(abs(D.away(j,x,y))<4&&abs(D.along(j,x,y))<j.radius+1)continue;
    if(z>here.roof(x,y)+1)continue;
    s.overlap++;s.space=min(s.space??Infinity,floor-z);
    assert(z<floor-.1,key+' 远端岩皮突入通行面 '+[x,y,z,floor]);
  }
  if(from===4){
    assert(s.overlap>0&&s.space>1.63,'谷口篮井下方缺少岩床');
    // 用真实的取景函数确认落地时既不提交门后冷缓存也不提交已就绪的整层。
    const q=here.start,eye=[q.u,q.v,q.z+5.181];
    const cache={cells:new Map([[4,{L:here,gpu:{}}]]),link:()=>({}),apron(){throw Error('篮井与石门隔山相通')}};
    for(const warm of [false,true]){
      if(warm)cache.cells.set(j.link,{L,gpu:{}});
      const seen=P.DEPTH_WALK.landscape(cache,{index:from},here,q,{eye},0,{});
      assert.deepEqual([...seen.used],[from]);assert.equal(seen.aprons.size,0);
    }
  }
  for(let l=0;l<35;l++){
    const p=sample(j,.04,(l-17)*.181,0),a=here.ground(...p),b=L.ground(...p);
    assert(a!=null&&b!=null&&abs(a-b)<.015,key+' 落脚误差 '+[l,a,b]);report.near++;
  }
  for(const d of dense?[.467,1.121,4.256,7.313,15.364]:[1.351,5.43,16.34]){
    for(const side of dense?[-1.47,0,1.47]:[0]){
      const foot=sample(j,d,side,0);if(here.ground(...foot)==null)continue;
      const eye=sample(j,d,side,5.41);
      for(let y=0;y<n;y++)for(let x=0;x<n;x++){
        const b=sample(j,0,(x/(n-1)-.5)*7.26,.706+15.181*y/(n-1));
        const a=sky(eye,b),z=gate(eye,b);
        report.checks++;s.rays++;
        if(!Number.isFinite(a))continue;
        report.visible++;s.hit++;
        if(!Number.isFinite(z)){
          report.missing++;s.lost++;if(a<d+22.436)s.near++;
          if(report.leaks.length<8)report.leaks.push([key,d,side,x,y,a]);
          continue;
        }
        if(abs(a-z)>.0035){
          report.wrong++;
          if(report.leaks.length<8)report.leaks.push([key,d,side,x,y,a,z]);
        }
        report.peak=max(report.peak,abs(a-z));s.peak=max(s.peak,abs(a-z));
      }
    }
  }
  report.pairs.push(s);console.log(JSON.stringify(s));
}
const {pairs,...rest}=report;
console.log(JSON.stringify(rest));
// 单窗按原来至多 9,000 张非索引面对应的传输量守预算 (3 角 × 11 个 float)，并核对实际唯一顶点数。
assert.equal(pairs.length,8);assert(pairs.every(s=>s.faces>0&&s.corners<9000*3&&s.payload<9000*3*44&&s.near===0));
assert.equal(report.missing,0);
assert.equal(report.wrong,0);
