// node scripts/test-town-foundation.cjs 目录 [--winter]。逐面量港镇的实景支承和体素所在高度。
// 测量网格包含实际街石、门槛、桥面、码头和栈板，不把脚底全部压回地形。
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
require('node:os').setPriority(16);
const out=process.argv[2];assert(out);
const winter=process.argv.includes('--winter'),world='metro';
const {P,T,C,D,U,s,b,K,way,m,opts}=require('./town-world-fixture.cjs')(winter);
const proper=require('./field-ground.cjs')(D,world),{abs,max,min,hypot,cos,sin,floor}=Math;
const values=q=>Math.round(q*100000)/100000;
const geometry=require('./town-supported-face.cjs');
const face=geometry(m),plank=geometry(way),reports={},fails=[];
function sample(group,row){
  const g=reports[group]||={n:0,unsupported:0,delta:[],voxel:[],worst:[],grid:0};
  g.n++;
  if(!Number.isFinite(row.delta)){g.unsupported++;if(g.worst.length<=5)g.worst.push(row);return;}
  g.delta.push(abs(row.delta));
  if(Number.isFinite(row.voxel))g.voxel.push(abs(row.voxel));
  g.grid=max(g.grid,abs(row.grid||0));
  if(g.worst.length<6||abs(row.delta)>abs(g.worst.at(-1).delta)){
    g.worst.push(row);g.worst.sort((a,b)=>abs(b.delta)-abs(a.delta));g.worst.length=min(6,g.worst.length);
  }
}
function foot(tag,group,u,v,needFree){
  const ground=D.surfZ(world,u,v),grid=proper(u,v)-ground,walk=D.walkZ(world,u,v);
  const vox=T.surf(u,v,walk+.917).z,mesh=face(u,v,walk),free=T.navFree(1,u,v);
  const row={tag,u,v,grid,walk,vox,mesh,free,delta:mesh.z-walk,voxel:vox-mesh.z};
  sample(group,row);
  if(group==='街巷'&&!Number.isFinite(row.delta))fails.push({...row,error:'街巷无支承面'});
  if(needFree&&(!free||!Number.isFinite(mesh.z)||abs(vox-walk)>1.077||T.bodyHits(u,v,vox+.187,7.41)))fails.push(row);
}
for(const place of [...U.sites,...P.QUARTER.homes]){
  foot(place.id,'柜前',...place.stand,true);foot(place.id,'街面',...place.outside,true);
  for(const x of [-.351,0,.351])for(let i=0;i<19;i++)foot(place.id,'门口',...place.uv(x,place.d-1.35+.15*i),false);
}
for(const place of [...P.CRAFTYARDS.quays,...U.extras,P.QUARTER.arch])foot(place.id,'室外工场',...place.stand,true);
for(const [i,[u,v]] of U.lamps.entries()){
  const q=face(u,v,D.walkZ(world,u,v),.053);
  const grid=proper(u,v)-D.surfZ(world,u,v);sample('灯座',{tag:i,u,v,grid,delta:q.z-D.walkZ(world,u,v)});
}
for(const [j,pts] of C.lanes.entries())for(let i=1;i<pts.length;i++){
  const [u,v]=pts[i-1],[a,c]=pts[i],n=Math.ceil(hypot(a-u,c-v)/.128);
  for(let k=0;k<n;k++){
    const x=u+(a-u)*k/n,y=v+(c-v)*k/n;
    if(T.navFree(1,x,y))foot(j,'街巷',x,y,false);
  }
}
const dx=cos(b.out),dy=sin(b.out),length=b.offset*K-2.3;
foot('中心','泊位',b.u,b.v,true);
for(let j=0;j<62;j++){
  const t=.049+.077*j;
  for(const a of [-.25,0,.25]){
    const x=b.u-t*dx+a*dy-.421*sin(t*.828),y=b.v-t*dy-a*dx;
    foot(j,'码头石路',x,y,false);
  }
}
// 让街坊在真实的街面上走，不能只凭水平坐标判断有没有撞上桥、房角或路灯。
const routeMetrics={};
for(let slot=0;slot<32;slot++){
  const hour=slot<24?slot:[5,8,10,15,18,19,20,21][slot-24],frames=slot<24?1620:1200;
  for(let j=0;j<frames;j++)for(const p of U.people(slot<24?j*.15:j/9,hour,null)){
    const {id,u,v,z}=p,mesh=face(u,v,z,.439,1.549);
    const vox=T.surf(u,v,z+1).z;
    const body=!Number.isFinite(vox)||vox>z+1.001||vox<z-.26||T.bodyHits(u,v,vox+.014,7.56)||T.blocked(u,v,z+.123,7.742);
    const stand=T.navFree(1,u,v);
    const r=routeMetrics[id]||={n:0,lost:0,highest:0,nearest:0,clips:0,closed:0,examples:[]};
    r.n++;
    if(!stand)r.closed++;
    if(body)r.clips++;
    if(!Number.isFinite(mesh.z))r.lost++;else{
      // 苔草和垫石都可能高于街面。分别记录最高面和鞋底最近支承。
      r.highest=max(r.highest,values(abs(mesh.z-z)));
      r.nearest=max(r.nearest,values(abs(mesh.near-z)));
    }
    if((!stand||body||!Number.isFinite(mesh.z)||abs(mesh.near-z)>.407)&&r.examples.length<4)
      r.examples.push({hour,j,u,v,z,vox,mesh,body,stand});
  }
}
for(const [id,q] of Object.entries(routeMetrics))if(q.examples.length)fails.push({id,error:'巡路净空',...q});
let inGap=0;
for(let i=0;i<241;i++){
  const t=(i+.5)/241,r=t*length,expect=b.z+1.53*t;
  for(const width of [-.616,0,.616]){
    const x=b.u+(dx*r+dy*width)/K,y=b.v+(dy*r-dx*width)/K;
    const projected=plank(x,y,expect,.236,.51),land=face(x,y,expect,1.133,1.89);
    const row={i,x,y,t,width,expect,plank:projected.z,land:land.z,mat:land.mat,pk:land.pk,id:land.id,delta:projected.z-expect};
    if(!Number.isFinite(projected.z)){
      // 踏在两块红松板的接缝上，复核鞋尖和脚跟能否同时获得支撑。
      const flanks=[-1,1].map(k=>plank(x+.026*dx*k,y+.026*dy*k,expect,.17,.29).z);
      inGap++;
      if(flanks.some(z=>!Number.isFinite(z)||abs(z-expect)>.097))fails.push({...row,error:'板缝过宽'});
    }
    sample('栈板',row);
    if(land.z>expect+.113)fails.push({...row,error:'地面盖住栈板'});
  }
}
assert(abs(s.launch.z+1.05-b.z-1.53)<1e-7);
for(const row of Object.values(reports)){
  for(const k of ['delta','voxel']){
    const a=row[k].sort((a,b)=>a-b);
    row[k]=a.length?[.5,.95,1].map(q=>values(a[floor(q*(a.length-1))])):[];
  }
}
const summary=Object.fromEntries(Object.entries(reports).map(([k,{worst,...r}])=>[k,r]));
fs.mkdirSync(out,{recursive:true});
fs.writeFileSync(path.join(out,'report.json'),JSON.stringify({b,opts,summary,reports,fails,inGap,routeMetrics},null,2));
console.log(summary,'失败',fails.length,fails.slice(0,2));
assert.equal(fails.length,0,'站位或支承异常');
assert.equal(reports['街巷'].grid,0,'真实地面和网格插值用错坐标');
