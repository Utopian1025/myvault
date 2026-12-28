// node scripts/test-tidewater-mooring.cjs [输出目录]
// 水面合成前检查真实模型与倒影简模。以正式泊位、坡度、舷门和收帆状态为准。
// 分别沿斜向、顺船身、横看及近乎俯视测外形，不用单个中心点替代完整实体。
'use strict';
const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
require('node:os').setPriority(16);
const ctx=vm.createContext({window:{},performance,Date,console});
const P=require('./load-landscapes.cjs')(ctx);
for(const name of ['airways','tideway','mooring','skiff3d'])vm.runInContext(
  fs.readFileSync(path.join(__dirname,'../renderer/js',name+'.js'),'utf8'),ctx,{filename:name});
const {abs,sin,cos,min,max,floor,ceil,hypot,PI}=Math,A=P.AIRWAYS,T=P.TIDEWAY,K=A.K;
const simple=P.SKIFF3D.reflection(),summary={},out=process.argv[2];
function rows(m,s,local){
  assert(m.p.every(Number.isFinite)&&m.n.every(Number.isFinite));
  assert(m.p.length%9===0&&m.n.length===m.p.length&&m.w.length===m.m.length&&m.m.length*3===m.p.length);
  if(local)assert(m.m.every(id=>id<32));
  const a=s.launch,wl=T.WATER-s.h,pts=[];
  // 光学裁剪面是全球海面，真实码头有贯入海面的立柱，不把水下那一截也算成漏画。
  const position=i=>{
    let [x,y,z]=[m.p[i],m.p[i+1],m.p[i+2]];
    if(local)[x,y,z]=[a.u+x*cos(a.yaw)-y*sin(a.yaw),a.v+x*sin(a.yaw)+y*cos(a.yaw),z+a.z];
    return [x-a.u,y-a.v,(z-wl)/K];
  };
  for(let i=0;i<m.p.length;i+=9){
    const face=[position(i),position(i+3),position(i+6)],clip=[];
    for(let j=0;j<3;j++){
      const v=face[j],w=face[(j+1)%3];
      if(v[2]>=0)clip.push(v);
      if((v[2]>=0)!==(w[2]>=0)){
        const r=v[2]/(v[2]-w[2]);
        clip.push([v[0]+r*(w[0]-v[0]),v[1]+r*(w[1]-v[1]),0]);
      }
    }
    for(let k=2;k<clip.length;k++)pts.push(...clip[0],...clip[k-1],...clip[k]);
  }
  return Float32Array.from(pts);
}
const N=184,S=14.25;
function stamp(points,yaw,pitch){
  const out=new Uint8Array(N*N),cy=cos(yaw),sy=sin(yaw),cp=cos(pitch),sp=sin(pitch);
  const project=(i)=>N*.5+S*(-sy*points[i]+cy*points[i+1]);
  const lift=(i)=>N*.5+S*(cp*(points[i+2]-1.7)-sp*(cy*points[i]+sy*points[i+1]));
  for(let i=0;i<points.length;i+=9){
    const x=project(i),y=lift(i),X=project(i+3),Y=lift(i+3),a=project(i+6),b=lift(i+6);
    const x0=ceil(min(x,X,a)),x1=floor(max(x,X,a)),y0=ceil(min(y,Y,b)),y1=floor(max(y,Y,b));
    assert(x0>=0&&x1<N&&y0>=0&&y1<N,'采样窗口过小');
    const dx=X-x,dy=Y-y,du=a-x,dv=b-y,det=dx*dv-dy*du;
    if(abs(det)<1e-6)continue;
    for(let u=x0;u<=x1;u++)for(let v=y0;v<=y1;v++){
      const i=(dv*(u-x)-du*(v-y))/det,j=(dx*(v-y)-dy*(u-x))/det;
      if(i>=0&&j>=0&&i+j<=1)out[v*N+u]=1;
    }
  }
  return out;
}
function compare(s,name,mesh,lite){
  const left=rows(mesh,s,false),right=rows(lite,s,name==='hull');
  const report={faces:mesh.p.length/9,reflected:lite.p.length/9,views:0,covered:0,smallest:1,maxDrift:0};
  for(let i=0;i<16;i++)for(let p of [6,21,41,67]){
    const yaw=s.launch.yaw+i*PI/8,pitch=p*PI/180;
    const a=stamp(left,yaw,pitch),b=stamp(right,yaw,pitch);
    let common=0,total=0,na=0,nb=0,xa=0,ya=0,xb=0,yb=0;
    for(let j=0;j<a.length;j++)if(a[j]||b[j]){
      common+=a[j]&b[j];total++;
      if(a[j]){na++;xa+=j%N;ya+=floor(j/N);}
      if(b[j]){nb++;xb+=j%N;yb+=floor(j/N);}
    }
    assert(na>36&&nb>36);
    const ratio=common/total,drift=hypot(xa/na-xb/nb,ya/na-yb/nb)/S;
    report.covered+=ratio;report.views++;
    if(ratio<report.smallest){report.smallest=ratio;report.view=[i*22.5,p];}
    if(drift>report.maxDrift){report.maxDrift=drift;report.centroid=[i*22.5,p,(xa/na-xb/nb)/S,(ya/na-yb/nb)/S];}
  }
  report.covered/=report.views;
  return report;
}
for(const id of ['sea','beach']){
  const s=A.get(id),pier=P.MOORING.walkway(s),slim=P.MOORING.walkway(s,true);
  assert(T.stop(id).flat&&P.DEST.B[id].wl+s.h>T.WATER);
  assert(slim.m.every(id=>id<32),'不能将倒影传给拾取');
  const hull=P.SKIFF3D.moored({...s.launch,docked:true});
  summary[id]={hull:compare(s,'hull',hull,simple),pier:compare(s,'pier',pier,slim)};
}
console.log(JSON.stringify(summary,null,2));
if(out){
  fs.mkdirSync(out,{recursive:true});
  fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(summary,null,2));
}
for(const {hull,pier} of Object.values(summary)){
  assert(hull.reflected<900&&pier.reflected<300,'倒影面数过多');
  assert(hull.smallest>.785&&hull.covered>.86&&hull.maxDrift<.165,'船壳外形误差过大');
  assert(pier.smallest>.78&&pier.covered>.87&&pier.maxDrift<.16,'桥面外形误差过大');
}
