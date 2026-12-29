// node scripts/test-town-well.cjs 目录。在实际倾角下检查引水柱、铜花托、水柱与水面落差。
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
require('node:os').setPriority(16);
const ctx=vm.createContext({window:{},console,performance}),P=require('./load-landscapes.cjs')(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname,'../renderer/js/coveRooms.js'),'utf8'),ctx);
const G=P.g3,Y=P.CRAFTYARDS,s=Y.quays.find(p=>p.id==='post-spring');
const out=process.argv[2],K=2.83/1.155;assert(out);
const [A,B]=s.uv(1,0),a=A-s.u,b=B-s.v;
const local=(points,k)=>{
  const x=points[k]-s.u,y=points[k+1]-s.v;
  return [x*a+y*b,-b*x+a*y,points[k+2]-s.z];
};
const {abs,min,max,hypot}=Math;
const report={rows:[],errors:[]};
const check=(valid,reason,row)=>{if(!valid&&report.errors.length<10)report.errors.push({reason,row});};
for(let i=0;i<6;i++){
  let coil=0,tip=0,spread=0,high=-Infinity,low=Infinity,support=Infinity,spillage=0;
  const base=1.525+.042*i;
  const petals=Array.from({length:10},()=>({ridge:0,root:0,tip:0,fold:0}));
  let splash=0,ringLow=Infinity,jet=0,ring=0,outer=0;
  for(let j=0;j<61;j++){
    const m=new G.Mesh();
    m.capturePet=(t,p,n,pk)=>{
      check(pk===s.pk*32,'附着物丢失拾取号',{i,pk});
      if(j)return true;
      for(let k=0;k<p.length;k+=3){
        const [x,y,z]=local(p,k);
        if(z>2.814&&z<3.827&&t.M[(k/9)|0]===G.MAT.metal){
          const d=hypot(x,(z-3.323)/K);
          const a=Math.atan2((z-3.323)/K,x)*5/Math.PI;
          const sector=petals[(Math.round(a)+10)%10],theta=(a-Math.round(a))*Math.PI/5;
          // 卷边有两片向内的折角。逐瓣认背座、折边、冠脊和两片共用的瓣尖。
          if(abs(d-.069)<.001&&abs(y+.13)<.002&&abs(theta)<.002)sector.root++;
          if(abs(d-.129)<.001&&abs(y+.108)<.002&&abs(theta)<.002)sector.ridge++;
          if(abs(d-.151)<.001&&abs(y+.181)<.002&&abs(abs(theta)-.175)<.009)sector.fold++;
          if(d>.161){
            sector.tip++;tip++;
            spread=max(spread,abs(y+.138),abs(d-.163),abs(theta-.018));
          }
          if(d>.1&&d<.121&&y<-.212)coil++;
        }
        if(i&&z<2&&hypot(x,y)<.372)support=min(support,abs(z-base));
      }
      return true;
    };
    Y.port(m,{player:s,t:j/60},{port:{spring:{head:i*90}},pool:{}});
    if(!i){check(!m.p.length,'无水仍然落水',{i,j});continue;}
    for(let k=0;k<m.p.length;k+=3){
      if(m.m[k/3]%32!==G.MAT.flat)continue;
      const [x,y,z]=local(m.p,k);
      const r=hypot(x,y-.125);
      if(abs(z-base-.008)<1e-4){
        ring++;
        splash=max(splash,r);ringLow=min(ringLow,r);
        outer=max(outer,hypot(x,y));
      }else{
        jet++;
        low=min(low,z);high=max(high,z);
        spillage=max(spillage,r);
      }
      check(m.m[k/3]===s.pk*32,'泉流不能拾取',{i,j});
    }
  }
  const row={i,coil,tip,spread,support,high,low,spillage,jet,ring,splash,ringLow,outer};report.rows.push(row);
  check(petals.every(p=>p.ridge>=4&&p.root>=2&&p.tip===2&&p.fold>=2),'有花瓣离开铜座，或缺了折边',{i,petals});
  if(i)check(jet&&ring&&ringLow>.019&&splash>.18&&splash<.21&&outer<.374,'涟漪需要留在池壁内，从水柱落点周围展开',row);
  else check(!ring&&!jet,'干井仍在出水',row);
  check(coil>=10&&tip===20&&spread<.003,'花冠没有围绕本地管轴或底托没有入石',row);
  if(i)check(abs(low-base)<1e-4&&abs(high-3.178)<1e-4&&support<1e-4&&spillage<.053,'水流与黄铜口或盆面错开',row);
}
// 使用正式地形的三角形插值。逐三角形测泉口、泉石和近景节理，防止只检查圆心而忽略穿岩和浮空。
const isolated=vm.createContext({window:{PP:{g3:G}},console,performance});
const text='('+String(P.geometryModules.metroTerrain).replace('PP.COVE={','PP.qa={springRock,stream,headwater};PP.COVE={')+')()';
vm.runInContext(text,isolated);
const {springRock,headwater,stream}=isolated.window.PP.qa;
const terrain=isolated.window.PP.COVE;
const enclosing=(p,k,u,v)=>{
  const a=p[k],b=p[k+1],ex=p[k+3]-a,ey=p[k+4]-b,fx=p[k+6]-a,fy=p[k+7]-b;
  const area=ex*fy-ey*fx;
  if(abs(area)<1e-9)return -Infinity;
  const x=((u-a)*fy-(v-b)*fx)/area,y=((v-b)*ex-(u-a)*ey)/area;
  if(x<-.00002||y<-.00002||x+y>1.00002)return -Infinity;
  return p[k+2]*(1-x-y)+p[k+5]*x+p[k+8]*y;
};
const bank=new G.Mesh(),metrics={blocks:[],holes:[],cross:0,high:-Infinity,root:-Infinity,near:[]};
report.rocks=metrics;
for(let j=0;j<11;j++){
  const start=bank.p.length;springRock(bank,j,false,false);
  let root=Infinity,edges=new Map(),minGap=Infinity;
  const p=bank.p;
  for(let i=start;i<p.length;i+=3){
    const x=p[i],y=p[i+1],z=p[i+2];
    minGap=min(minGap,hypot(x-s.u,y-s.v));
    root=min(root,z-terrain.floor(x,y));
    const next=(i-start)%9===6?i-6:i+3;
    const key=[p.slice(i,i+3).join(','),p.slice(next,next+3).join(',')].sort().join('|');
    const edge=edges.get(key)||{n:0,d:z-terrain.floor(x,y)};
    edge.n++;edge.d=max(edge.d,p[next+2]-terrain.floor(p[next],p[next+1]));
    edges.set(key,edge);
  }
  const open=[...edges.values()].filter(e=>e.n===1);
  const lip=max(...open.map(e=>e.d));
  metrics.root=max(metrics.root,lip);
  const row={index:j,n:(p.length-start)/9,root,open:open.length,lip,minGap};
  metrics.blocks.push(row);
  check(Number.isFinite(root+minGap)&&lip<-.129&&minGap>.509,'泉石有悬边或伸入井台',row);
}
check(bank.m.every(v=>v===G.MAT.rock),'出水口的实石丢失岩石材质',null);
const topAt=(x,y)=>{
  let h=-Infinity;
  for(let i=0;i<bank.p.length;i+=9)h=max(h,enclosing(bank.p,i,x,y));
  return h;
};
for(let i=0;i<=24;i++){
  const [x,y,z]=stream(-9.49,-.982+i*1.964/24);
  const high=topAt(x,y);
  if(high<z-.023)metrics.holes.push({x,y,z,high});
}
check(!metrics.holes.length,'石缝里的起水口露出平切边',metrics.holes.slice(0,2));
// 石盆取水侧和靠山侧分别检查，包括三角形内点，不能仅检查轮廓顶点。
for(let i=0;i<36;i++){
  const a=i*Math.PI/18;
  for(const r of [.24,.389,.473]){
    const x=s.u+r*Math.cos(a),y=s.v+r*Math.sin(a),h=topAt(x,y);
    if(h>terrain.floor(x,y)-.01)metrics.cross++;
    metrics.high=max(metrics.high,h);
  }
}
check(!metrics.cross,'石层穿进泉台后沿',metrics.cross);
for(const winter of [false,true]){
  const m=new G.Mesh();headwater(m,winter);
  const n=m.p.length/9;
  metrics.near.push(n);
  check(m.p.every(Number.isFinite)&&m.n.every(Number.isFinite)&&n<1600&&m.sway===0,'近景几何、面预算或摆动状态失效',{winter,n,sway:m.sway});
}
fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));
console.log(report.rows.at(-1),report.errors.slice(0,2));assert.equal(report.errors.length,0);
