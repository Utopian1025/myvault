// 飞行中的翼尖相对鸟心的实际范围，以及整圈航线对树冠、山崖、塔顶的净空。
// 与生成算法分离，逐个检查航线附近的实际三角面包围盒，不读取航高表计算地形。
'use strict';
const vm=require('node:vm'),assert=require('node:assert/strict');
const P=require('./load-landscapes.cjs')(vm.createContext({window:{},performance,console}));
const D=P.DEST,W=P.WILDLANDS,turn=2*Math.PI;
const seasons=(process.argv[2]||'summer,winter').split(',');
const ids=process.argv[3]?.split(',')||D.LIST.filter(id=>D.B[id].fauna.includes('bird'));
const m=new P.g3.Mesh();
for(const id of ['forest','jungle','savanna','desert','mountain','snow','antarctic','beach','academy']){
  const slots=D.flightSlots(id);
  assert.equal(slots.length,({forest:3,jungle:3,savanna:1,desert:1,mountain:1,snow:1,antarctic:2})[id]??5);
  assert.equal(new Set(slots).size,slots.length);
  assert.ok(slots.every(i=>Number.isInteger(i)&&i>=0&&i<5));
  let span=0,low=0,high=0;
  for(let i=0;i<750;i++){
    const t=i*.177791,climb=1.258*Math.cos(1.51*t);
    for(const k of ['p','c','n','m','w'])m[k].length=0;
    W.glide(m,id,t,i%5,0,0,0,.15*t,climb);
    const p=m.p;
    for(let j=0;j<p.length;j+=3){
      span=Math.max(span,Math.hypot(p[j],p[j+1]));low=Math.min(low,p[j+2]);high=Math.max(high,p[j+2]);
    }
  }
  assert.ok(span<1.233&&low>-2.046&&high<2.09,id+' 鸟翼超过净空包络');
  console.log(JSON.stringify({id,triangles:m.p.length/9,span,low,high}));
}
function obstacleIndex(p){
  const cols=Array.from({length:2304},()=>[]);
  for(let j=0;j<p.length;j+=9){
    const z=Math.max(p[j+2],p[j+5],p[j+8]);if(z<18)continue;
    const u=Math.min(p[j],p[j+3],p[j+6]),r=Math.max(p[j],p[j+3],p[j+6]);
    const v=Math.min(p[j+1],p[j+4],p[j+7]),b=Math.max(p[j+1],p[j+4],p[j+7]);
    const box={u,v,r,b,z};
    for(let y=Math.max(0,Math.floor(v));y<=b&&y<48;y++)for(let x=Math.max(0,Math.floor(u));x<=r&&x<48;x++)cols[y*48+x].push(box);
  }
  for(const c of cols)c.sort((a,b)=>b.z-a.z);
  return (x,y)=>{
    // 实测半展翼之外，计入风摇与两次测试之间在水平面上的移动。
    const pad=1.544;
    let top=0;
    for(let j=Math.floor(y-pad);j<=y+pad;j++)for(let i=Math.floor(x-pad);i<=x+pad;i++){
      for(const o of cols[48*j+i]){
        if(o.z<=top)break;
        const u=Math.max(0,o.u-x,x-o.r),v=Math.max(0,o.v-y,y-o.b);
        if(u*u+v*v<pad*pad)top=o.z;
      }
    }
    return top;
  };
}
let cases=0,frames=0;
for(const season of seasons)for(const id of ids){
  const {p}=D.build(id,{season,snow:season==='winter'}),height=obstacleIndex(p);
  const profile=D.airspace(id),active=profile.filter(n=>n>0).length;
  let clearance=Infinity,slope=0,rise=0,previous=0,saved=0,delta=0;
  for(let i=0;i<5;i++)for(let k=0;k<256;k++){
    const t=((1+(k+.173)/256)*turn-i*1.3)/.15;
    const {x,y,z,climb}=D.flightPose(id,i,t),obstacle=height(x,y);
    const after=D.flightPose(id,i,t+1e-4),before=D.flightPose(id,i,t-1e-4);
    const speed=(after.z-before.z)/.0002;
    const expected=climb*.15*(10+2.5*i)+Math.cos(t+i)*.72;
    assert.ok(Math.abs(speed-expected)<.0001,id+' 航线速度不连续');
    const level=22+1.61*i+({farm:11,pasture:9,academy:8,orchard:4}[id]||0)+Math.sin(t+i)*.72;
    if(obstacle>level-2.046)previous++;
    if(z-obstacle>2.046) saved++;
    else throw Error(JSON.stringify({id,season,k,i,t,x,y,z,obstacle}));
    if(k)delta=Math.max(delta,Math.abs(climb-D.flightPose(id,i,t-.02).climb));
    clearance=Math.min(clearance,z-obstacle);
    rise=Math.max(rise,z-level);
    slope=Math.max(slope,Math.abs(climb));
    frames++;
  }
  assert.ok(slope<1.261&&delta<.19,id+' 鸟的转折过急');
  console.log(JSON.stringify({id,season,bytes:profile.byteLength,active,clearance:+clearance.toFixed(3),slope:+slope.toFixed(3),rise:+rise.toFixed(3),delta:+delta.toFixed(3),previous,saved}));
  cases++;
}
console.log(JSON.stringify({passed:true,cases,frames}));
