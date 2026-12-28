// node scripts/test-town-rooflines.cjs 目录。对十户分别裁取屋面和天花板，
// 以落雨射线复查两季瓦片、玻璃、通气井和烟道，再从立面和侧面量实际剪影。
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
require('node:os').setPriority(16);
const out=process.argv[2];assert(out);
const env=vm.createContext({window:{},console,performance,Date}),P=require('./load-landscapes.cjs')(env);
const src=fs.readFileSync(path.join(__dirname,'../renderer/js/coveHouses.js'),'utf8');
vm.runInContext(src.replace('PP.QUARTER={weather','PP.QUARTER={roof,loft,hearth,weather'),env);
const Q=P.QUARTER,M=P.g3.MAT,{abs,min,max,hypot,round}=Math;
const figures=[],errors=[];
const sm=x=>round(x*1e4)/1e4;
function inspect(s,draw){
  const mesh=new P.g3.Mesh();draw(mesh);
  const p=mesh.p,face=[],profiles=[[],[]],sample=27;
  let zMax=-Infinity;
  for(let i=0;i<p.length;i+=9){
    const mat=mesh.m[i/3]&31;
    const pts=[0,3,6].map(n=>[...s.local(p[i+n],p[i+n+1]),p[i+n+2]-s.z]);
    const [[x0,y0,z0],[x1,y1,z1],[x2,y2,z2]]=pts;
    const denominator=(y1-y2)*(x0-x2)+(x2-x1)*(y0-y2);
    for(const [x,y,z] of pts){
      if(!Number.isFinite(x+y+z))throw Error('无效顶点 '+s.id);
      zMax=max(zMax,z);
    }
    for(const axis of [0,1]){
      const span=(axis?s.d:s.w)*1.04;
      for(let j=0;j<sample;j++){
        const where=(2*j/(sample-1)-1)*span+.00011;
        for(let v=0;v<3;v++){
          const a=pts[v],b=pts[(v+1)%3],t=(where-a[axis])/(b[axis]-a[axis]);
          if(t>=0&&t<=1)profiles[axis][j]=max(profiles[axis][j]||0,a[2]+(b[2]-a[2])*t);
        }
      }
    }
    if(abs(denominator)>1e-8)face.push({x0,y0,z0,x1,y1,z1,x2,y2,z2,denominator,mat,
      x:min(x0,x1,x2),X:max(x0,x1,x2),y:min(y0,y1,y2),Y:max(y0,y1,y2)});
  }
  function rays(x,y){
    const hits=[];
    for(const q of face){
      if(x<q.x||x>q.X||y<q.y||y>q.Y)continue;
      const {x0,y0,z0,x1,y1,z1,x2,y2,z2,denominator,mat}=q;
      const a=((y1-y2)*(x-x2)+(x2-x1)*(y-y2))/denominator;
      const b=((y2-y0)*(x-x2)+(x0-x2)*(y-y2))/denominator;
      if(min(a,b,1-a-b)<-1e-7)continue;
      hits.push({z:sm(a*z0+b*z1+(1-a-b)*z2),mat});
    }
    return hits.sort((a,b)=>b.z-a.z);
  }
  return {faces:p.length/9,profiles:profiles.map(row=>row.map(sm)),rays,zMax:sm(zMax)};
}
for(const winter of [false,true])for(const s of Q.homes){
  const {w,d,top,rise,id,flip,bias}=s,lid=top-.467;
  const {rays,profiles,faces,zMax}=inspect(s,m=>Q.roof(m,s,winter));
  const ceiling=inspect(s,m=>Q.loft(m,s,lid));
  const g={id,winter,faces,zMax,profiles,covered:0,drops:0,glass:0,through:0,open:0,uncovered:[]};
  figures.push(g);
  const check=(ok,why,more={})=>{if(!ok)errors.push({id,winter,why,...more});};
  for(let ix=0;ix<51;ix++)for(let iy=0;iy<45;iy++){
    const x=w*((ix+.517)*2/51-1),y=d*((iy+.426)*2/45-1),r=rays(x,y);
    g.drops++;
    if(!r.length||r[0].z<top-1.253){
      if(g.uncovered.length<4)g.uncovered.push([sm(x),sm(y),r[0]?.z??null]);
    }else g.covered++;
    const glazed=r.some(h=>h.mat===M.glass);
    if(glazed)g.glass++;
    if(!ceiling.rays(x,y).length){
      g.open++;
      if(glazed)g.through++;
    }
  }
  check(g.covered===g.drops,'屋面漏缝',{n:g.drops-g.covered,example:g.uncovered});
  const hole=['cistern','potter','glazier','stone'].includes(id);
  check(hole?g.open>45:g.open===0,'室内天窗或通风井未成形',{open:g.open});
  check(zMax>top+rise,'屋脊高度不足',{zMax});
  if(id==='glazier')check(g.glass>113&&g.through>.93*g.open,'玻璃和天花开孔没对齐',{glass:g.glass,through:g.through,open:g.open});
  for(const k of [-1,1])for(const side of [-1,1]){
    const r=rays(k*(w+.194),side*(d+.234));
    check(r.length&&r[0].z>top-.979,'角柱外无挑檐',{k,side,r});
  }
  const flue=rays((w-1.142)*flip,-d+.339),lip=flue.find(h=>h.mat===M.rock);
  check(lip&&lip.z>top+1.34&&lip.z>(flue.find(h=>[M.pthatch,M.snow,M.tile].includes(h.mat))?.z||top),'烟囱被瓦坡压住',{flue});
  g.flue=lip?.z;
  const lamp=ceiling.rays(s.lamp[0]*flip,s.lamp[1]);
  if(!lamp.length){
    const real=inspect(s,m=>Q.hearth(m,s));
    const hold=real.rays(s.lamp[0]*flip,s.lamp[1]).filter(t=>t.z>lid-.578&&t.z<lid+.068&&t.mat===M.plank);
    check(hold.length,'灯索伸入天井却没有横梁支承',{hold});
  }
}
for(const g of figures.filter(r=>!r.winter)){
  const normalized=h=>h.profiles.flat().map(z=>(z-Q.find(h.id).top)/Q.find(h.id).rise);
  const base=normalized(g);
  g.closest=figures.filter(h=>h.id!==g.id&&!h.winter).map(h=>{
    const other=normalized(h);
    return {id:h.id,rms:sm(Math.sqrt(base.reduce((sum,z,i)=>sum+(z-other[i])**2,0)/base.length))};
  }).sort((a,b)=>a.rms-b.rms)[0];
  if(!(g.closest.rms>.069))errors.push({id:g.id,why:'归一化后轮廓重复',closest:g.closest});
}
fs.mkdirSync(out,{recursive:true});
fs.writeFileSync(path.join(out,'report.json'),JSON.stringify({figures,errors},null,2));
console.table(figures.filter(h=>!h.winter).map(({id,faces,zMax,covered,open,glass,flue,closest})=>
  ({id,faces,zMax,covered,open,glass,flue,other:closest.id,rms:closest.rms})));
if(errors.length)console.log(errors.slice(0,4));
assert.equal(errors.length,0,'屋面几何未通过');
