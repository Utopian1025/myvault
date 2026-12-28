// 逐层从两侧按灯走一遍。只读通道，不创建或写入已探索的山行图。
'use strict';
const path=require('node:path'),fs=require('node:fs');
const R=require('./depth-pose-fixture.cjs')(),{P}=R;
const [dir,layers='all',source='simple']=process.argv.slice(2);
for(const j of ['depthMap','depthLinks','depthWalk','depthAir','depthCache'])
  if(fs.existsSync(path.join(__dirname,'../renderer/js',j+'.js')))R.load(j);
const D=P.DEPTH_LAND,W=P.DEPTH_WALK;
const lengths=(a,b)=>Math.hypot(b.u-a.u,b.v-a.v);
const names=layers==='all'?D.order:layers.split(',');
const routes=[],errors=[];
for(const id of names){
  const L=D.level(id),m=new P.g3.Mesh();
  L.solids.length=0;
  if(source==='full')P.DEPTH_CACHE.assemble(P,L.index);
  else{
    P['DEPTH_'+L.id.toUpperCase()]?.build?.(m,L);
    P.DEPTH_CRAFT.build(m,L);
  }
  function run(a,b,kind){
    const q={...a},record={name:L.id,kind,solids:L.solids.length,via:[],why:null,maxMs:0,steps:0};
    const log=(err='')=>{
      if(err){record.why=err;errors.push([L.id,kind,err,...record.via.slice(-3)]);}
      routes.push(record);
    };
    q.z=W.base(L,q.u,q.v);
    while(lengths(q,b)>.27&&record.steps++<67){
      const now=performance.now(),pts=W.lamp(L,q,b);
      record.maxMs=Math.max(record.maxMs,performance.now()-now);
      if(!pts?.length)return log('无处落脚');
      for(const target of pts){
        const prev={...q},dist=lengths(prev,target);
        const n=Math.max(1,Math.ceil(dist/.081));
        for(let i=1;i<=n;i++){
          const u=prev.u+(target.u-prev.u)*i/n,v=prev.v+(target.v-prev.v)*i/n,z=W.base(L,u,v);
          if(z==null||W.hits(L,u,v,z)||z-q.z>.293||q.z-z>.672)return log('障碍 '+[u.toFixed(2),v.toFixed(2)]);
          Object.assign(q,{u,v,z});
        }
      }
      record.via.push([+q.u.toFixed(2),+q.v.toFixed(2)]);
      if(record.steps>3&&String(record.via.at(-1))===String(record.via.at(-3)))return log('兜圈');
    }
    log(lengths(q,b)>.27?'没到':'');
  }
  run(L.start,L.end,'往');run(L.end,L.start,'回');
  const C=L.craftData;
  if(C){
    const q=L.pins[C.pin];
    run(L.start,q,'去手艺点');run(q,L.start,'原路退');run(L.end,q,'逆向取物');run(q,L.end,'离开');
  }
}
const r={passed:!errors.length,routes,errors};
fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(path.join(dir,'lamps.json'),JSON.stringify(r,null,2));
console.log('条数',routes.length,'最慢',Math.round(Math.max(...routes.map(r=>r.maxMs))),'ms',errors.length);
for(const a of errors)console.log(...a);
if(!r.passed)process.exitCode=1;