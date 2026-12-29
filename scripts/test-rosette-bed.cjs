// node scripts/test-rosette-bed.cjs OUT [desert,savanna] [summer] [--report] [--previous=目录]
// 在实际场景构造器里查所有龙舌兰、芦荟和绿洲的蒲草根，辨认同款植株与入土点。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const [out,ids='desert,savanna',season='summer']=process.argv.slice(2).filter(a=>!a.startsWith('--'));
assert(out);fs.mkdirSync(out,{recursive:true});
const {P,context,load}=require('./isolated-castle.cjs')();
require('./load-landscapes.cjs')(context);
const old=process.argv.find(a=>a.startsWith('--previous='))?.slice(11);
const report=process.argv.includes('--report');
if(old)assert(report);
let rows=[],shore=[],F,terrain;
P.clusters={
  plant(m,p,s,seed,id,kind,before){
    if(!['desert','savanna'].includes(id))return;
    const crc=m.p.slice(3*before),wind=m.w.slice(before),u=p[0],v=p[1];
    const within=Math.hypot(u-15,v-18),z=terrain(u,v),tips=[];let hi=0,lo=Infinity,rad=0;
    for(let i=0;i<crc.length;i+=3){
      const x=crc[i],y=crc[i+1],h=crc[i+2]-z;
      if(!Number.isFinite(x+y+h))throw Error('非数值叶片');
      hi=Math.max(hi,h);lo=Math.min(lo,h);rad=Math.max(rad,Math.hypot(x-u,y-v));
      if(Math.abs(wind[i/3])<.00001&&h>.06*s)tips.push(h);
    }
    rows.push({id,kind,s,seed,p:[u,v,z],faces:crc.length/9,within,hi,lo,rad,wind:Math.max(...wind),nFixed:tips.length});
  },
  shore(p,s,kind){shore.push({p,s,kind});},
  corolla(m,base,t,stemScale,start){
    // 取花被第一圈与穗轴的距离，以及侧面横向厚度。三角纸片没有闭合半径。
    const flower=rows.at(-1);assert.equal(flower.kind,'aloe');
    const K=2.83/1.155,perianth=m.p.slice(start),n=perianth.length/9;
    let reach=0,low=Infinity,high=-Infinity,attach=Infinity;
    const xs=[];
    for(let j=0;j<perianth.length;j+=3){
      const x=perianth[j]-base[0],y=perianth[j+1]-base[1],z=(perianth[j+2]-base[2])/K;
      const dist=Math.hypot(x,y,z);
      if(!Number.isFinite(dist))throw Error('非数值花筒');
      attach=Math.min(attach,dist);reach=Math.max(reach,dist);
      low=Math.min(low,z);high=Math.max(high,z);
      if(dist<.019*stemScale)xs.push([x,y,z]);
    }
    let aperture=0;
    for(const [x,y,z] of xs)for(const [a,b,c] of xs)
      aperture=Math.max(aperture,Math.hypot(x-a,y-b,z-c));
    (flower.perianth||=[]).push({age:t,stemScale,n,attach,reach,low,high,aperture});
  }
};
load('js/wildlands3d',src=>(old?fs.readFileSync(path.join(old,'wildlands3d.js'),'utf8'):src)
  .replace('function leafBed(m,p,s,sd,id','function leafBed(m,p,s,sd,id,...more){\n    const start=m.w.length;const result=qaBed(m,p,s,sd,id,...more);PP.clusters.plant(m,p,s,sd,id,more[1]?"aloe":"agave",start);return result;\n  }\n  function qaBed(m,p,s,sd,id')
  .replace('function coralFloret(m,base,a,t,sd,s){',`function coralFloret(m,base,a,t,sd,s){
    const start=m.p.length;plainFloret(m,base,a,t,sd,s);
    PP.clusters.corolla(m,base,t,s,start);
  }
  function plainFloret(m,base,a,t,sd,s){`)
  .replace(/function reeds\(m,p,s,sd,[^)]*\)\{/,'$& if(arguments[5]==="desert")PP.clusters.shore(p,s,"reed");')
  .replace('function shore(m,id,o,F){','$& PP.qaContext=F;')
   .replace('function fern(m,p,size,','function fern(m,p,s,...args){PP.clusters.shore(p,s,"fern");return qaFern(m,p,s,...args);}\n  function qaFern(m,p,size,'));
for(const id of ids.split(',')){
  rows=[];shore=[];
  terrain=require('./field-ground.cjs')(P.DEST,id);
  const m=P.DEST.build(id,{season,snow:false,furn:[],deco:[]});
  F=P.qaContext;
  const near=rows.filter(r=>r.within<7.32);
  for(const r of rows)r.fromTrail=F.dist(r.p[0],r.p[1]);
  const reeds=shore.filter(q=>q.kind==='reed');
  const ferns=shore.filter(q=>q.kind==='fern'&&Math.hypot(q.p[0]-15,q.p[1]-18)<6.5);
  let closest=Infinity,pair;
  for(const a of reeds)for(const b of ferns){
    const d=Math.hypot(a.p[0]-b.p[0],a.p[1]-b.p[1]);
    if(d<closest){closest=d;pair=[a,b];}
  }
  const stats={id,season,faces:m.p.length/9,n:rows.length,buds:rows.reduce((a,b)=>a+b.faces,0),corollas:rows.reduce((a,b)=>a+(b.perianth?.length||0),0),near:near.length,
    exposed:rows.filter(q=>q.fromTrail<3.6).length,reeds:reeds.length,ferns:ferns.length,closest,pair};
  fs.writeFileSync(path.join(out,id+'-'+season+'.json'),JSON.stringify({stats,rows,shore},null,2));
  console.log(stats);
  if(!report){
    assert(rows.length>4&&stats.faces<250000,'缺植被或者超过预算');
    for(const r of rows){
      assert(r.lo<-.011&&r.hi>.321*r.s,'莲座没有扎实生长 '+r.seed);
      assert(r.rad<.96*r.s&&r.hi<2.15*r.s,'莲座过大');
      if(r.kind==='aloe'){
        assert(r.perianth?.length>=64,'花序不完整');
        assert.equal(r.perianth.filter(f=>f.age===1).length,2);
        for(const f of r.perianth){
          const ratio=f.attach/f.stemScale;
          assert(f.n>=25&&f.aperture>.008*f.stemScale&&ratio<.013,'花筒未接入花轴 '+r.seed);
          if(f.age<.08)assert(f.low<-.075*f.stemScale,'老花未下垂');
          if(f.age>.89)assert(f.high>.072*f.stemScale,'新花苞没有指向上方');
        }
      }
    }
    if(id==='desert'){
      assert(reeds.length===10&&ferns.length===7,'不能移除湿岸植物来消除冲突');
      assert(near.length>0&&closest>.461,'根茎叠在一起 '+closest);
    }
  }
}