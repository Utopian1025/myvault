// node scripts/test-town-backwater.cjs 目录 [--winter]。检查旧卡位、落差、承托和高侧退路。
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
require('node:os').setPriority(16);
const out=process.argv[2];assert(out);
const winter=process.argv.includes('--winter'),world='metro';
const {P,T,C,U,m}=require('./town-world-fixture.cjs')(winter);
const exposed=require('./town-supported-face.cjs')(m);
const pier=U.sites[4],high=P.QUARTER.find('ringer'),{f,l,w}=P.QUARTER.kit.aspect(pier,2);
const {abs}=Math;
const point=(x,y,h=0)=>f(x,l+y,h);
const lower=[32.7827230385,3.3109111781],base=C.floor(...lower),raised=C.walkZ(...lower);
const blocked=T.bodyHits(...lower,base+.116,7.21);
const report={winter,lower,base,raised,blocked,samples:0,dry:0,available:0,stuck:[],hit:[],paths:[],upper:0,errors:[]};
function error(label,data){if(report.errors.length<16)report.errors.push({label,data});}
if(!blocked||raised-base<7.45)error('旧站位仍能进入石壁',{blocked,raised,base});
for(let i=0;i<48;i++)for(let j=0;j<18;j++){
  const x=(2*(i+.5)/48-1)*w,y=.069+(C.backwater.last-.072)*(j+.5)/18;
  const [u,v]=point(x,y),h=C.floor(u,v),z=C.walkZ(u,v);
  const face=exposed(u,v,z),lift=z-h;
  report.samples++;
  if(lift>.1){report.dry++;if(abs(face.near-z)>.0002)error('设计落点与实际台面有缝',{x,y,h,z,face});}
  if(lift>4.55&&!T.bodyHits(u,v,h+.117,7.189)&&T.navFree(1,u,v))report.hit.push({x,y,u,v,z,h});
  if(lift<.18||!T.navFree(1,u,v)||T.bodyHits(u,v,z+.334,7.31))continue;
  const voxel=T.surf(u,v,z+.68).z;
  if(abs(voxel-z)>.551)continue;
  report.available++;
  // 所有可站且有足够净空的台面点都必须有返程，尤其是地表与压顶交界的半格。
  const node=[u,v],targets=[high.outside,pier.outside];
  // 寻路可能止于“最靠近”的可达点。实走曾在 32.5,2 结束，仍隔一段五格的峭壁。
  const routes=targets.map(p=>{
    const steps=T.navPath(1,node,p),end=steps?.at(-1);
    return end&&Math.hypot(end[0]-p[0],end[1]-p[1])<.051?steps:null;
  });
  if(routes.some(r=>!r))report.stuck.push({x,y,u,v,z});
  else{
    report.upper++;
    if(report.paths.length<12)report.paths.push({u,v,z,route:routes[0],shore:routes[1]});
  }
}
// 使用与实机时完全相同的旧站位，哪怕重建地表后不再高出原崖壁。
report.trials=[];
for(const goal of [[37.325606981,4.118266263],[37.97130985,4.9571225],[38.21298552,5.9586902],[35.56399527,3.4351549]]){
  const travel=(a,b)=>{
    const path=T.navPath(1,a,b),end=path?.at(-1);
    if(!end||Math.hypot(end[0]-b[0],end[1]-b[1])>.05)error('高巷未走到终点',{a,b,end});
    return path;
  };
  report.trials.push({goal,up:travel(goal,high.stand),back:travel(high.stand,goal)});
}
// 港湾的树根可从邻居家步行接近。不能只看导航返回了非空路径，必须真的走到树旁再回家。
// 取的是静态网格重建后的实际树表，号码同时供树枝拾取使用。
report.groves=[];
for(const [index,place,kind] of [[9,'cistern','oak'],[21,'quay','pine']]){
  const [x,y,name,z]=P.DEST.trees('metro')[index]||[];
  const lot=P.QUARTER.find(place),ok=[];
  const proof={index,place,kind,name,x,y,z,ok};report.groves.push(proof);
  if(name!==kind||!Number.isFinite(x+y+z)){error('树根或枝条拾取编号错位',proof);continue;}
  for(let i=0;i<20;i++){
    const a=Math.PI*i/10;
    const spot=[x+1.267*Math.cos(a),y+1.267*Math.sin(a)];
    if(!T.navFree(1,...spot))continue;
    const there=T.navPath(1,lot.stand,spot)?.at(-1),back=T.navPath(1,spot,lot.stand)?.at(-1);
    if(there&&back&&Math.hypot(there[0]-spot[0],there[1]-spot[1])<.05&&
      Math.hypot(back[0]-lot.stand[0],back[1]-lot.stand[1])<.05)ok.push(i);
  }
  if(ok.length<8)error('临水树下没有留下足够的往返路面',proof);
}
if(report.hit.length)error('台下仍留有空格',report.hit.slice(0,2));
if(report.stuck.length||report.upper<4)error('高处无法返回街巷',report.stuck.slice(0,3));
for(const s of [high,pier]){
  const end=T.navPath(1,s.outside,s.stand)?.at(-1);
  if(!T.navFree(1,...s.outside)||!T.navFree(1,...s.stand)||!end||Math.hypot(end[0]-s.stand[0],end[1]-s.stand[1])>.05)
    error('前门或柜台被阻断',s.id);
}
fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));
console.log({winter,raised,blocked,n:report.samples,dry:report.dry,available:report.available,found:report.upper,trees:report.groves.map(i=>i.ok.length),stuck:report.stuck.length,hit:report.hit.length,errors:report.errors.slice(0,2)});
assert.equal(report.errors.length,0);
