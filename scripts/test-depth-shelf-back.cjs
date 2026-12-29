// node --expose-gc scripts/test-depth-shelf-back.cjs OUT [--before=原depthAir.js]
// 从玩家走到星潮窟工位前的实眼位瞄准岩壁。该处岩棚的背板曾切出一条黑折线。
'use strict';
const {strict:assert}=require('node:assert'),fs=require('node:fs'),path=require('node:path');
const {P,load}=require('./inspect-traveler.cjs')();
for(const k of ['fort_city','botany','depthEco','depthLand','depthRelief','depthLinks','depthAir','depthMap','depthWind','depthWalk','depthCraft','depthGrotto'])load(k);
const {min,max,cos,sin,tan,abs}=Math,G=P.g3,D=P.DEPTH_LAND;
const folder=process.argv[2],file=process.argv.find(t=>t.startsWith('--before='))?.slice(9);
const actual=P.DEPTH_AIR;
const pose={w:886,h:537,fov:1.327,yaw:-2.593043251139265,pitch:-.153,u:-46.13,v:48};
const look=(m,p,px,py,from,to)=>{
  const {w,h,yaw,pitch,fov}=pose;
  const sy=sin(yaw),cy=cos(yaw),sp=sin(pitch),cp=cos(pitch),f=2*tan(fov/2)/h;
  const a=(px-w*.5)*f,b=(h*.5-py)*f;
  const dx=(cp-sp*b)*cy-sy*a,dy=(cp-sp*b)*sy+cy*a,dz=(sp+cp*b)*D.K;
  let nearest=1e3,hit;
  const q=m.p;
  for(let j=from;j<to;j+=9){
    if((m.m[j/3]&31)!==G.MAT.rock)continue;
    const x=q[j],y=q[j+1],z=q[j+2];
    const ax=q[j+3]-x,ay=q[j+4]-y,az=q[j+5]-z,bx=q[j+6]-x,by=q[j+7]-y,bz=q[j+8]-z;
    const gx=dy*bz-dz*by,gy=dz*bx-dx*bz,gz=dx*by-dy*bx;
    const det=ax*gx+ay*gy+az*gz;if(abs(det)<1e-9)continue;
    const cx=p[0]-x,cy=p[1]-y,cz=p[2]-z;
    const u=(cx*gx+cy*gy+cz*gz)/det;if(u<0||u>1)continue;
    const fx=cy*az-cz*ay,fy=cz*ax-cx*az,fz=cx*ay-cy*ax;
    const v=(dx*fx+dy*fy+dz*fz)/det;if(v<0||v+u>1)continue;
    const t=(bx*fx+by*fy+bz*fz)/det;
    if(t<.081||t>=nearest)continue;
    nearest=t;hit={face:j/9,t,x:p[0]+t*dx,y:p[1]+t*dy,z:p[2]+t*dz};
  }
  return hit;
};
function run(A){
  P.DEPTH_AIR=A;
  const m=new G.Mesh(),L=D.level('grotto');
  P.DEPTH_ART.build(m,L);const wall=m.p.length;
  P.DEPTH_GROTTO.build(m,L);P.DEPTH_CRAFT.build(m,L);const start=m.p.length;
  A.build(m,L);
  const {u,v}=pose,g=L.ground(u,v),eye=[u,v,g+5.181];
  assert(g!=null&&abs(eye[2]+1081.4461913631362)<.014,'地面或实眼位已变，应据实重拍');
  const result={eye,marks:[],tests:0,exposed:0,maxSpan:0,shelves:(m.p.length-start)/9};
  // 缝的中段及下角连同其两侧的母岩。原图黑线只宽约两个像素。
  for(let y=181;y<=191;y++)for(let x=614;x<=620;x++){
    const base=look(m,eye,x,y,0,wall),lip=look(m,eye,x,y,start,m.p.length);
    assert(base,'母岩存在空口');
    result.tests++;
    const span=lip?max(0,base.t-lip.t):0;
    if(span>.0001)result.exposed++;
    if((x===617&&y===190)||(x===616&&y===181)||span>.0001)result.marks.push({x,y,base,lip,span});
    result.maxSpan=max(result.maxSpan,span);
  }
  result.panels=[...new Set(result.marks.flatMap(p=>[p.base.face,p.lip?.face]).filter(Number.isFinite))].map(face=>{
    const t=face*9,vertices=[0,3,6].map(s=>m.p.slice(t+s,t+s+3));
    const anchor=(pt)=>L.airData.supports.find(pair=>pair.some(x=>x.every((v,i)=>abs(v-pt[i])<.00001)));
    return {face,vertices,anchors:vertices.map(anchor)};
  });
  return result;
}
const stats={pose};
if(file){
  new Function('window',fs.readFileSync(file,'utf8'))({PP:P});
  stats.before=run(P.DEPTH_AIR);global.gc?.();
}
stats.after=run(actual);
if(folder){
  fs.mkdirSync(folder,{recursive:true});
  fs.writeFileSync(path.join(folder,'backs.json'),JSON.stringify(stats,null,2));
}
for(const r of [stats.before,stats.after])if(r)console.log(JSON.stringify({samples:r.tests,black:r.exposed,span:r.maxSpan,shelves:r.shelves}));
if(file)assert(stats.before.exposed>0,'原黑缝未复现');
assert.equal(stats.after.exposed,0,'岩棚背板穿出内壁');
