// node scripts/test-port-treads.cjs OUT [旧版dest3d.js]
// 按实物切片复核各地踏石。边缘沿真实三角地形复测埋深，面积按平面投影计算。
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const [out,old]=process.argv.slice(2);
const ctx=vm.createContext({window:{},console,performance});
const P=require('./load-landscapes.cjs')(ctx),M=P.g3.MAT;
const source=fs.readFileSync(old||path.resolve(__dirname,'../renderer/js/dest3d.js'),'utf8');
const start=source.indexOf('  function trailGarden('),end=source.indexOf('    const way=roads(id);',start);
assert(start>=0&&end>start);
const begin=source.slice(0,start)+'  PP.roadTrial=(m,id,o)=>trailGarden(m,id,o,(x,y)=>hAt(id,x,y));\n';
const step=source.slice(start,end).replace('const slab=','const one=');
assert(step.includes('const one='));
const count='const slab=(...args)=>{const first=m.p.length/9;one(...args);if(m.p.length/9>first)PP.roadStones.push({first,last:m.p.length/9,args})};\n';
vm.runInContext(begin+step+count+source.slice(end),ctx,{filename:'road-only-dest3d'});
const report={rows:[],issues:[]};
const {min,max,hypot,abs}=Math;
function chk(v,code,args,stats){
  if(v)return;
  if(!stats.failed[code])report.issues.push({id:stats.id,season:stats.season,code,args});
  stats.failed[code]=(stats.failed[code]||0)+1;
}
const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
const cc=fs.readFileSync(path.resolve(__dirname,'../renderer/js/country3d.js'),'utf8');
const hut=cc.replace('  function yard(m,id,h,o){','  PP.footOfStall=yard; function yard(m,id,h,o){')
  .replace('    m.pk(post.pk);m.sway=0;','    return;');
assert(hut.includes('PP.footOfStall=')&&!hut.includes('    m.pk(post.pk);m.sway=0;'));
vm.runInContext(hut,ctx,{filename:'shed-stones-country3d'});
function shed(id,season,floor,post,r){
  const m=new P.g3.Mesh(),pieces=[];
  P.footOfStall(m,id,floor,{season,snow:season==='winter',snowy:season==='winter'});
  const sample=r.shed={faces:0,grit:0,atBoot:0,top:0,low:1,gap:0,area:0};
  for(let j=0;j<m.p.length;j+=9){
    const points=[0,3,6].map(k=>m.p.slice(j+k,j+k+3));
    const mat=m.m[j/3]&31;
    const [a,b,c]=points;
    const scale=cross(a,b,c);
    chk(scale>0,'棚脚不朝上',{j,points},r);
    if(mat===M.rock){
      sample.area+=scale/2;sample.faces++;
      for(const [k,[x,y,z]] of points.entries()){
        const w=m.w[j/3+k];
        chk(w<=-982&&w> -983,'棚脚材料',{j,w},r);
        if(post.tread(x,y)>.998){sample.atBoot++;sample.top=max(sample.top,z-floor(x,y));}
      }
      pieces.push(points);
    }else{
      chk(mat===M.flat,'棚脚碎屑材料',{j,mat},r);
      sample.grit++;
      for(const p of [...points,a.map((x,i)=>(x+b[i]+c[i])/3)]){
        let start=floor(...p);
        for(const [u,v,w] of pieces){
          const d=cross(u,v,w),x=cross(u,p,w)/d,y=cross(u,v,p)/d;
          if(x< -1e-7||y< -1e-7||x+y>1.0000001)continue;
          start=max(start,u[2]*(1-x-y)+v[2]*x+w[2]*y);
        }
        const gap=p[2]-start;
        sample.low=min(sample.low,gap);sample.gap=max(sample.gap,gap);
      }
    }
  }
  chk(sample.faces>0&&sample.grit>0&&sample.atBoot>0,'未取到工位石与落屑',sample,r);
  chk(sample.top<.022,'交班实脚突起',sample.top,r);
  chk(sample.gap<.021&&sample.low>-.005,'碎屑悬空或压入石面',sample,r);
}
for(const id of ['farm','garden','pasture','orchard'])for(const season of ['summer','winter']){
  const m=new P.g3.Mesh(),stones=P.roadStones=[];
  const floor=(x,y)=>P.DEST.bed(id,x,y);
  const post=P.CRAFTYARDS.district(id),lines=[];
  P.roadTrial(m,id,{season,snow:season==='winter',snowy:season==='winter'});
  assert(stones.length&&post.tread);
  const r={id,season,blocks:stones.length,faces:0,area:0,stone:0,weathered:0,snow:0,worn:0,base:0,free:-1,peak:0,shoe:0,hard:0,failed:{}};
  for(const {first,last,args} of stones){
    let bottom=0,top=-100,base=1;
    for(let j=first;j<last;j++){
      const pts=[0,1,2].map(k=>m.p.slice(9*j+3*k,9*j+3*k+3)),h=pts.map(([x,y,z])=>z-floor(x,y));
      const area=.5*cross(...pts);
      chk(area>1e-11,'退化或内翻',{args,j,pts},r);
      const mat=m.m[3*j]&31;
      chk([M.rock,M.flat,M.snow].includes(mat),'材料',{args,j,mat},r);
      const normals=m.n.slice(9*j,9*j+9),z=min(normals[2],normals[5],normals[8]);
      chk(normals.every(Number.isFinite),'无效法线',{args,j},r);
      if(z<.53&&max(...h)>.007)r.hard+=area;
      r.faces++;r.area+=area;
      if(mat===M.rock){
        r.stone+=area;
        const wet=m.w.slice(3*j,3*j+3).filter(t=>t<=-982&&t> -983).length;
        if(wet===3)r.weathered+=area;
        chk(!wet||wet===3,'湿度标记混入边坡',{args,j,wet},r);
      }
      if(mat===M.snow)r.snow+=area;
      top=max(top,...h);base=min(base,...h);
      for(const [k,[x,y]]of pts.entries()){
        const t=post.tread(x,y);
        if(t>.997){r.shoe=max(r.shoe,h[k]);r.worn++;}
        const q=(k+1)%3;
        if(h[k]>=0||h[q]>=0)continue;
        r.base++;bottom++;
        const a=pts[k],b=pts[q];
        lines.push([a,b,first]);
        for(const u of [0,.125,.25,.5,.75,.875,1]){
          const near=a.map((v,i)=>v+(b[i]-v)*u);
          const gap=near[2]-floor(...near);r.free=max(r.free,gap);
          chk(gap<.00001,'石脚离地',{args,j,gap,near},r);
        }
      }
    }
    chk(bottom>=3&&base<0&&top>0,'实心脚边',{args,bottom,base,top},r);
    r.peak=max(r.peak,top);
  }
  for(let i=0;i<lines.length;i++){
    const [a,b,f]=lines[i];
    for(let j=0;j<i;j++){
      const [p,q,g]=lines[j];
      if(g===f||abs(p[0]-a[0])+abs(p[1]-a[1])>2.6)continue;
      if(cross(a,b,p)*cross(a,b,q)<0&&cross(p,q,a)*cross(p,q,b)<0)chk(false,'排水缝交叠',{f,g,a,b,p,q},r);
    }
  }
  chk(r.hard<1e-7,'石边过陡',r.hard,r);
  chk(r.shoe<=.026,'站面突起',r.shoe,r);
  if(id!=='farm')chk(r.stone>0&&r.stone-r.weathered<1e-7,'未处理的原岩',r.stone-r.weathered,r);
  if(id!=='farm'&&season==='winter')chk(r.snow>0&&r.snow<r.area*.48,'残雪覆盖面积',r.snow/r.area,r);
  shed(id,season,floor,post,r);
  report.rows.push(r);
  console.log(id,season,r.blocks,r.faces,'占地',r.area.toFixed(2),'站面',r.shoe.toFixed(4),'底线',r.free.toFixed(4),r.failed);
}
fs.mkdirSync(out,{recursive:true});
fs.writeFileSync(path.join(out,'apron.json'),JSON.stringify(report,(_,x)=>typeof x==='number'?+x.toFixed(7):x,2));
if(!old)assert.deepEqual(report.issues,[]);
