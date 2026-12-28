// node scripts/test-town-loggia.cjs 目录。只读取实景节点，不启动存档或外部服务。
// 对列拱的每一跨取顶面，对十六户的侧厅模型取屋脊，并按本机时间复核议事厅吊盘。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),vm=require('node:vm');
require('node:os').setPriority(16);
const out=process.argv[2];assert(out);
let epoch=Date.now();
const env=vm.createContext({window:{},console,performance,Date:class extends Date{static now(){return epoch;}}});
const P=require('./load-landscapes.cjs')(env),src=fs.readFileSync(path.join(__dirname,'../renderer/js/metro3d.js'),'utf8');
vm.runInContext(src.replace('  PP.METRO3D={','  PP.inHall={vault,townRelief,reliefHouse,publicBoard,townArms,compassRose,routePins,instruments}; PP.METRO3D={'),env);
const A=P.inHall,s=P.METRO3D.sites[5],M=P.g3.MAT,H=2.83/1.155;
const {min,max,abs,hypot,cos,sin,PI}=Math;
const report={vessel:[],faces:{},model:[],dial:[],scale:[],samples:0,problems:[]};
const check=(ok,comment,data)=>{if(!ok&&report.problems.length<12)report.problems.push({comment,data});};
function draw(key,make){
  const m=new P.g3.Mesh();make(m);
  report.faces[key]=m.p.length/9;
  for(const q of [m.p,m.n,m.c,m.m,m.w])assert(q.every(Number.isFinite),key+' 存在非法顶点');
  const triangles=[];
  for(let i=0;i<m.p.length;i+=9){
    const a=[0,3,6].map(d=>[...s.local(m.p[i+d],m.p[i+d+1]),m.p[i+d+2]-s.z]);
    triangles.push({a,mat:m.m[i/3]&31,pk:m.m[i/3]>>5});
  }
  function height(x,y){
    const result=[];
    for(const {a,mat} of triangles){
      const [[x0,y0,z0],[x1,y1,z1],[x2,y2,z2]]=a;
      const d=(y1-y2)*(x0-x2)+(x2-x1)*(y0-y2);
      if(abs(d)<1e-9)continue;
      const u=((y1-y2)*(x-x2)+(x2-x1)*(y-y2))/d;
      const v=((y2-y0)*(x-x2)+(x0-x2)*(y-y2))/d;
      if(min(u,v,1-u-v)>=-1e-6)result.push({mat,z:z0*u+z1*v+z2*(1-u-v)});
    }
    return result.sort((a,b)=>a.z-b.z);
  }
  return {triangles,height};
}
const V=draw('roof',m=>A.vault(m,s,15.237));
for(let j=0;j<39;j++){
  const y=-s.d+.19+j*(2*s.d-.38)/38;
  let low=Infinity,high=-Infinity;
  for(let i=0;i<49;i++){
    const x=(-1+2*i/48)*(s.w-.19),r=V.height(x,y);
    report.samples++;
    // 靠墙的托木比肋拱低，按斜托由柱脚升至拱肩的实测线另验，不把它当成屋顶。
    const fromWall=s.w-.079-abs(x),brace=fromWall<.653&&[0,s.d/2,s.d-.207].some(k=>abs(abs(y)-k)<.209);
    check(r.length&&r.at(-1).z>12.67&&r.at(-1).z<16.169,'肋拱断开或超过塔楼承台',{x,y,r});
    if(brace)check(r.some(k=>abs(k.z-(10.993+fromWall*2.266/.653))<1e-5),'托木斜撑未到实墙',{x,y,r});
    else check(r.length&&r[0].z>12.2,'通行范围内有垂坠构件',{x,y,r});
    if(r.length){low=min(low,r[0].z);high=max(high,r.at(-1).z);}
  }
  check(high-low>2.48,'顶跨缺少起拱',{y,low,high});
  report.vessel.push({y,low,high});
}
const [lx,ly]=s.lantern,fixture=V.height(lx,ly);
check(fixture.some(r=>r.z<=14.86)&&fixture.some(r=>r.z>=15.61),'吊梁没有与肋拱咬合',fixture);
const chart=draw('relief',m=>A.townRelief(m,s));
const detail=draw('inscriptions',m=>A.routePins(m,s));
const x0=(s.w+1.12)*.5,y0=s.d-1.548,z0=3.867;
for(const b of P.COVE.homes){
  const x=x0+(b.cx-23)*.031,y=y0+(b.cy-19)*.031;
  const r=chart.height(x,y),floor=r.find(c=>c.z>=3.867),roof=r.at(-1);
  check(floor&&roof&&roof.z>floor.z+.19,'沙盘没有独立屋顶',{id:b.id,x,y,r});
  const bx=x+b.dx*(b.d*.854*.031+.001),by=y+b.dy*(b.d*.854*.031+.001);
  const door=detail.triangles.filter(g=>g.mat===M.plank&&g.a.every(([u,v,h])=>hypot(u-bx,v-by)<.027&&h>3.816));
  check(door.length>=2,'门洞没有按真实街道方向落下',b.id);
  report.model.push({id:b.id,floor:floor?.z,roof:roof?.z,doors:door.length});
}
const C=draw('rose',m=>A.compassRose(m,s));
const center=s.pt(0,(s.d+.317)*.5,.089);
const tip=C.triangles.flatMap(g=>g.a.map(p=>s.pt(...p))).find(([u,v])=>hypot(u-center[0],v-center[1])>1.02);
check(tip&&abs(tip[0]-center[0])<1e-6&&tip[1]<center[1]-1.02,'风向花的长针偏离北方',{tip,center});
draw('abacus',m=>A.publicBoard(m,s));draw('clock',m=>A.townArms(m,s));
for(const h of [0,2,5,8,10]){
  epoch=+new Date(2026,11,19,h,23,47);
  const lens=draw('hands',m=>A.instruments(m,.2)).triangles.filter(g=>g.a.every(([x,y,z])=>abs(y+s.d-.605)<1e-5&&abs(x)<.75&&z>8&&z<13));
  const tip=lens.flatMap(g=>g.a).find(([x,y,z])=>hypot(x,(z-10.647)/H)>.628);
  check(!!tip,'室内没有时针',h);
  if(!tip)continue;
  const r=(h+23/60+47/3600)*PI/6;
  const drift=hypot(tip[0]-.653*sin(r),(tip[2]-10.647)/H-.653*cos(r));
  check(drift<.00002,'挂盘与实际时间不合',{h,drift,tip});report.dial.push({h,drift});
}
for(const n of [0,2,5,8]){
  P.G={save:{econ:{metro:{pool:{water:n*70/8,power:n*80/8},boxes:n*4,projects:{}}}}};
  const before=JSON.stringify(P.G),face=draw('beads',m=>A.instruments(m,.23));
  const active=face.triangles.filter(t=>t.pk===7405&&t.mat===M.glow);
  check(active.length===6*n,'算盘读数与真实存量不合',{n,triangles:active.length});
  const groups=new Map();
  for(const t of face.triangles)if(t.pk===7405)for(const [x,y,z] of t.a){
    if(abs(y+.043)>.0001||x< -2.174||x>-.73)continue;
    const j=Math.round((5.837-z)/.431);
    const a=groups.get(j)||[];a.push(x);groups.set(j,a);
  }
  check(groups.size===3,'拨珠不齐',n);report.scale.push({n,triangles:active.length});
  assert.equal(JSON.stringify(P.G),before);
}
fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));
console.log(report.samples,report.faces,report.model.length,report.dial.length,report.scale,report.problems);
assert.equal(report.problems.length,0);
