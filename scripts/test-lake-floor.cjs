// node scripts/test-lake-floor.cjs OUT [lake,sea,beach] [--report] [--frames=24] [--objects] [--survey|--vacant] [--scenery=winter]
// 捕获正式场景提交的每只螺、虾、贝，逐顶点对真实三角床面验高度。查询不改存档。
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const dir=path.resolve(process.argv[2]);fs.mkdirSync(dir,{recursive:true});
const ids=(process.argv[3]||'lake,sea,beach').split(','),frames=+(process.argv.find(v=>v.startsWith('--frames='))?.slice(9)||24);
const context=vm.createContext({window:{},console,performance}),P=require('./load-landscapes.cjs')(context);
const source=name=>fs.readFileSync(path.join(__dirname,'../renderer/js/'+name+'.js'),'utf8').replaceAll('\r','');
for(const name of ['aqua3d','watershed','biome'])vm.runInContext(source(name),context,{filename:name});
const {AQUA:A,DEST:D,BIOME:B,WATERSHED:W,FISHDEX:S,FISHERY:F}=P;
const model=W.create(17439,1968421),save={watershed:model};
P.G={save:{econ:{metro:save}}};
let phase='day',season='summer';
P.env={get:()=>({time:{phase,hour:phase==='day'?11:22},fx:{},season})};P.season=()=>season;
const report={total:0,frames:0,points:0,issues:0,minGap:1,maxGap:-1,bad:[],rows:[],cases:[]};
const record=(title,info)=>{report.issues++;if(report.bad.length<12)report.bad.push([title,info]);};
const write=()=>fs.writeFileSync(path.join(dir,'floor.json'),JSON.stringify(report,null,2)+'\n');
const original=A.ambient;
let creatures;
A.ambient=(m,instanced,kind,u,v,z,yaw,len,pose)=>{
  if(['snail','mussel','shrimp','crayfish'].includes(kind))creatures.push({kind,u,v,z,yaw,len,pose});
};
const next=(id,t)=>{
  const prev=JSON.stringify(save.watershed);
  creatures=[];D.dyn(id,{t,season,phase,schoolGPU:true,wind:.08,insects:false});
  assert.equal(prev,JSON.stringify(save.watershed),'观察发生写档');
  report.frames++;
  return creatures;
};
const r=v=>Math.round(v*1e6)/1e6;
for(const id of ids){
  phase='day';season='summer';
  const seen=new Set(),stats=new Map(),floor=new Map();
  // 与正式网格共用两个三角形的对角线，缓存相邻整数顶点。
  const at=(x,y)=>{
    const k=Math.floor(y)*512+Math.floor(x);
    if(!floor.has(k))floor.set(k,D.surfZ(id,x,y));
    return floor.get(k);
  };
  const bed=(x,y)=>{const a=Math.floor(x),b=Math.floor(y),u=x-a,v=y-b;
    return (1-Math.max(u,v))*at(a,b)+Math.min(u,v)*at(a+1,b+1)+Math.abs(u-v)*(u>v?at(a+1,b):at(a,b+1));};
  const T=require('./nearby-triangles.cjs'),vacant=process.argv.includes('--vacant'),extra=process.argv.includes('--objects')||vacant;
  const keyOf=a=>[Math.floor(a.u),Math.floor(a.v),a.u%1>a.v%1?1:-1,a.kind].join('/');
  const trees=new Map(),grids=new Map();
  if(extra){
    // 食台附近有碎石、水草、沉木。投影重叠不算穿面，基础三角床本身已另作全顶点支撑验收。
    const scenery=process.argv.find(v=>v.startsWith('--scenery='))?.slice(10)||season;
    report.scenery=scenery;
    // 各季水草、沉木与卵石都单独建模。即使只在夏季出现的虾，也用全年环境交叉验余量。
    const world=D.build(id,{season:scenery,snow:scenery==='winter'}),v=world.p,mat=world.m;
    const [u,v0]=({lake:[22,20],beach:[26,5],sea:[10,10]})[id];
    for(let j=0;j<v.length;j+=9){
      if(Math.max(v[j],v[j+3],v[j+6])<u-8||Math.min(v[j],v[j+3],v[j+6])>u+8||
        Math.max(v[j+1],v[j+4],v[j+7])<v0-7||Math.min(v[j+1],v[j+4],v[j+7])>v0+7||
        Math.min(v[j+2],v[j+5],v[j+8])>D.B[id].wl-.15)continue;
      const pts=[0,3,6].map(t=>[v[j+t],v[j+t+1],v[j+t+2]]);
      if(pts.every(([x,y,z])=>Math.abs(bed(x,y)-z)<.00008))continue;
      const q=T.box(...pts);q.index=j/9;q.mat=mat[j/3]%32;
      for(let x=Math.floor(q.x);x<=q.X;x++)for(let y=Math.floor(q.y);y<=q.Y;y++){
        const k=512*x+y;if(!grids.has(k))grids.set(k,[]);grids.get(k).push(q);
      }
    }
    for(const q of next(id,.1937)){
      const local=grids.get(Math.floor(q.u)*512+Math.floor(q.v))||[];
      const k=keyOf(q);if(local.length)trees.set(k,T.tree(local.slice()));
      (report.nearby||=[]).push({id,key:k,count:local.length});
    }
  }
  function clearSpot(x,y,u,v,z,body){
    let gap=.5;
    for(const a of grids.get(512*x+y)||[]){
      const dx=Math.max(0,a.x-u,u-a.X),dy=Math.max(0,a.y-v,v-a.Y),dz=Math.max(0,a.z-z-.25,z-a.Z)/2.45;
      gap=Math.min(gap,Math.hypot(dx,dy,dz));
    }
    return gap>(body?.15:.105)?r(gap):null;
  }
  if(vacant||process.argv.includes('--survey')){
    // 在原栖息区周围挑一片基床。内切圆约 .293 格，即使前进一点也要整个身体落在同一个三角坡面。
    const [x0,y0]=({lake:[22,20],beach:[26,5],sea:[10,10]})[id],snaps=[];
    for(let i=0;i<5;i++){
      const u0=x0+Math.cos(i*1.7)*4.1,v0=y0+Math.sin(i*1.7)*3.1,spots=[];
      for(let x=Math.floor(u0)-3;x<=u0+3;x++)for(let y=Math.floor(v0)-3;y<=v0+3;y++)for(let d of [1,-1]){
        const f=d===1?Math.SQRT1_2:1-Math.SQRT1_2;
        const u=x+f,v=y+1-f,z=bed(u,v),depth=D.B[id].wl-z;
        const dx=(bed(u+.1,v)-bed(u-.1,v))*5,dy=(bed(u,v+.1)-bed(u,v-.1))*5,slope=Math.hypot(dx,dy)/2.45;
        if(slope>.6||depth<1.4||snaps.some(([a,b])=>Math.hypot(a-u,b-v)<1))continue;
        const margin=vacant?clearSpot(x,y,u,v,z,!(i%2)):.25;
        if(!margin||D.depth(id,u,v)<1.4)continue;
        spots.push({margin,face:[x,y,d],point:[u,v,z].map(r),slope:r(slope),dir:r(Math.atan2(dy,dx)),score:Math.hypot(u-u0,v-v0)+1.9*slope-margin});
      }
      spots.sort((a,b)=>a.score-b.score);snaps.push(spots[0].point);(report.survey||=[]).push({id,i,choices:spots.slice(0,7)});
    }
  }
  for(let step=0;step<frames;step++){
    const t=.1937+step*1.377;
    const rows=next(id,t);
    for(const [i,a] of rows.entries()){
      const {kind,u,v,z,yaw,len,pose}=a,m=new P.g3.Mesh();
      A.put(m,kind,u,v,z,yaw,len,pose);
      const key=kind+'/'+i;
      const data=stats.get(key)||{id,key,at:[u,v,z].map(r),cm:r(len*45),bottom:1,hover:-1,above:-1,centers:0,vertices:0,body:0};
      assert(m.p.length>0&&Math.abs(bed(u,v)-D.bed(id,u,v))<1e-5);
      let low=Infinity,high=-Infinity;
      for(let j=0;j<m.p.length;j+=3){
        const x=m.p[j],y=m.p[j+1],level=m.p[j+2],gap=level-bed(x,y);
        low=Math.min(low,gap);high=Math.max(high,level-D.B[id].wl);
        data.vertices++;report.points++;
      }
      data.bottom=r(Math.min(data.bottom,low));data.hover=r(Math.max(data.hover,low));data.above=r(Math.max(data.above,high));
      const tree=extra&&trees.get(keyOf(a));
      if(tree){
        let crossed;
        for(let j=0;j<m.p.length&&!crossed;j+=9){
          const pts=[0,3,6].map(t=>[m.p[j+t],m.p[j+t+1],m.p[j+t+2]]);
          T.query(tree,T.box(...pts),q=>{crossed=q;});
        }
        if(crossed)record('身体和静态景物真正相交',{id,key,step,crossed});
      }
      data.centers++;
      if(kind==='crayfish'&&F.room(F.place(id,{u,v}),S.BY[kind])>0)data.body++;
      if(!seen.has(key))seen.add(key);
      stats.set(key,data);report.total++;
    }
  }
  for(const item of stats.values()){
    const {bottom,hover,above,key,centers}=item;
    report.minGap=Math.min(report.minGap,bottom);report.maxGap=Math.max(report.maxGap,hover);
    if(bottom<-.005||hover>.016||above>-.012||centers!==frames)record('悬空、入土、露水或突然消失',item);
    if(key.startsWith('crayfish')){
      const f=S.BY.crayfish;
      if(item.cm<f.size[0]||item.cm>f.size[1]||item.body!==frames)record('虾体长不符',item);
    }
    report.rows.push(item);
  }
  assert(seen.size,id+' 没有底栖生物');
  const stable=JSON.stringify(save.watershed);
  for(const [state,v] of Object.entries({summer:{},winter:{},dry:{pool:0},thin:{air:.01},scarce:{species:{crayfish:1024}}})){
    season=state==='winter'?'winter':'summer';save.watershed=JSON.parse(stable);
    Object.assign(save.watershed.sites[id],v);
    for(phase of ['day','night']){
      const list=next(id,1.33),case0={state,phase,id,ids:list.map(a=>a.kind)};
      report.cases.push(case0);
      if(id==='lake'){
        const cray=list.filter(a=>a.kind==='crayfish'),stock=B.fishing(id,S.BY.crayfish);
        if((state==='summer')!==!!cray.length||cray.length>Math.ceil(stock.remaining))record('小龙虾季节与存量',case0);
      }
      if((state==='thin'||state==='dry')&&list.length)record('枯水或缺氧没有退回',case0);
    }
  }
  save.watershed=JSON.parse(stable);write();global.gc?.();
}
A.ambient=original;
console.log(report.frames,report.total,report.points,report.minGap,report.maxGap,report.issues,report.bad.slice(0,1));
if(!process.argv.includes('--report'))assert.equal(report.issues,0);
