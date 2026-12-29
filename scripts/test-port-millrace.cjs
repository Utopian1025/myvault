// 只检查维洛拉港水磨旁独立的供水渠、泉眼与贴水植株，不把海滩或港池水面计入。
// node scripts/test-port-millrace.cjs OUT [--before=旧版metroTerrain.js | --yard=旧版craftyards.js]
'use strict';
const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {max,min,hypot,abs}=Math,dir=process.argv[2],before=process.argv.find(s=>s.startsWith('--before='))?.slice(9);
const ctx=vm.createContext({window:{},console,Date,performance});
const P=require('./load-landscapes.cjs')(ctx),G=P.g3,M=G.MAT;
const model=fs.readFileSync(before||path.resolve(__dirname,'../renderer/js/metroTerrain.js'),'utf8');
vm.runInContext(model.replace('  PP.COVE={','  PP.COVE={millrace,runningWater,headwater,stream,'),ctx);
const C=P.COVE,m=new G.Mesh(),idx=new Map(),surface=[],issues=[];
const report={static:0,dynamic:0,checks:0,rows:0,split:0,shading:0,top:0,slivers:0,submerged:0,low:1e3,high:-1e3,buried:[],dry:0,orphan:0,edges:0,topology:0,issues};
const ok=(x,w)=>{if(!x)issues.push(w);};
const coord=(m,i)=>m.p.slice(3*i,3*i+3);
const norm=(a,b)=>Math.max(...a.map((v,i)=>Math.abs(v-b[i])));
C.millrace(m);
report.static=m.w.length/3;
report.headwater=[];
for(const winter of [false,true]){
  const detail=new G.Mesh();
  C.headwater(detail,winter);
  report.headwater.push(detail.p.length/9);
  ok(detail.p.length>0&&[detail.p,detail.n,detail.c,detail.m,detail.w].every(v=>v.every(Number.isFinite)),'水源近景失效 '+winter);
}
for(let j=0;j<m.w.length;j+=3)if(m.m[j]%32===M.water){
  const t=[];
  for(let i=j;i<j+3;i++){
    const p=coord(m,i),c=m.c.slice(i*3,i*3+3),n=m.n.slice(i*3,i*3+3),key=p.map(v=>v.toFixed(5)).join('/');
    if(idx.has(key)){
      const a=idx.get(key);
      if(norm(a.n,n)>.0001)report.split++;
      if(norm(a.c,c)>.0001)report.shading++;
    }else idx.set(key,{p,c,n});
    t.push(p);
    if(n[2]<0)report.topology++;
    if(p[0]>-8.67&&p[0]<13.17&&abs(p[1]-C.creekY(p[0]))<.56){
      const d=C.floor(p[0],p[1])-p[2];
      report.top=max(report.top,d);
      if(d>.044)report.dry++;
      if(d>.044&&report.buried.length<5)report.buried.push({d,p});
    }
  }
  surface.push(t);
}
report.rows=idx.size;
const at=(x,y)=>{
  let z=-Infinity;
  for(const [a,b,d] of surface){
    if(x<a[0]-.001||x>b[0]+.001)continue;
    const bx=b[0]-a[0],by=b[1]-a[1],dx=d[0]-a[0],dy=d[1]-a[1],X=x-a[0],Y=y-a[1],det=bx*dy-by*dx;
    const p=(X*dy-Y*dx)/det,q=(Y*bx-X*by)/det;
    if(p>=-.00001&&q>=-.00001&&p+q<=1.00001)z=max(z,a[2]+(b[2]-a[2])*p+(d[2]-a[2])*q);
  }
  return z;
};
report.channel=[];
for(let j=0;j<724;j++){
  const x=-8.61+j*.03,y=C.creekY(x),depths=[-.51,-.255,0,.255,.51].map(v=>at(x,y+v)-C.floor(x,y+v));
  const core=depths[2],through=Math.max(...depths),open=depths.filter(v=>v>.01).length;
  report.channel.push({x,y,core,through,open});
}
report.closed=report.channel.filter(q=>!(q.through>.01)).length;
report.filled=report.channel.filter(q=>!(q.core>.01)).length;
// 溪水落入真实潮面之前，河床不应提前封死，或从海湾看见一整片水平末端。
const mouth=[];
for(let j=0;j<=140;j++){
  const x=13.08+j*.0186,y=C.creekY(x),z=at(x,y),bed=C.floor(x,y);
  mouth.push({x,z,bed});
}
const join=mouth.find(q=>q.z<0);
report.mouth={join,tail:mouth.at(-1),dry:mouth.filter(q=>!Number.isFinite(q.z)||q.bed>=0&&q.z-q.bed<.01).length};
ok(join&&join.bed<-.075&&mouth.at(-1).z<mouth.at(-1).bed-.08&&!report.mouth.dry,'入海前水道封死或末端裸露');
if(!before){
  if(!P.WINDOWSILLS)vm.runInContext(fs.readFileSync(path.resolve(__dirname,'../renderer/js/coveRooms.js'),'utf8'),ctx);
  const yard=process.argv.find(v=>v.startsWith('--yard='))?.slice(7);
  if(yard)vm.runInContext(fs.readFileSync(yard,'utf8'),ctx);
  // 从实到的工位、库存和动画时间取 6 档水量。只检查真实提交的铜槽水面、细流和波圈。
  const Y=P.CRAFTYARDS,q=Y.quays.find(p=>p.id==='post-spring');
  const player={u:q.stand[0],v:q.stand[1],z:C.walkZ(...q.stand)},wells=report.wells=[];
  // 井边的草梗与细水同用 M.flat。记录装配时的真实三角面，仍扫描整套提交；
  // 不靠颜色或水平坐标的臆测去掉可能流错位置的水，也查活植株是否扎进井圈。
  const {box,query,tree}=require('./nearby-triangles.cjs');
  const art=P.WINDOWSILLS,drawHerb=art.herb,greens=new Set(),stem=new Set();
  const key=(m,i)=>m.p.slice(i*3,i*3+9).map(Math.fround).join(',');
  const tri=(m,i)=>box(coord(m,i),coord(m,i+1),coord(m,i+2));
  art.herb=function(m,...args){
    const begin=m.m.length;
    drawHerb(m,...args);
    for(let i=begin;i<m.m.length;i+=3){
      greens.add(key(m,i));
      if(m.m[i]%32===M.flat)stem.add(key(m,i));
    }
  };
  for(let n=0;n<=5;n++){
    const H=1.525+.042*n,rec={n,shots:0,stream:0,pool:0,ripples:0,high:-1,low:100,radius:0,marked:0,stems:0,plant:0,rooted:0,touch:0};
    for(let j=0;j<12;j++){
      const water=new G.Mesh(),t=.011+j*.092;
      Y.port(water,{t,player},{port:{spring:{head:n*95},tools:{hull:0}},pool:{grain:0,river:0,wood:0}});
      rec.shots++;
      const root=[],plant=[],rim=[],pool=[],jet=[];
      for(let a=0;a<water.m.length;a+=3){
        const code=water.m[a],mat=code%32;if((code>>5)!==q.pk)continue;
        rec.marked++;
        const hs=[0,1,2].map(i=>water.p[(a+i)*3+2]-q.z);
        if(greens.has(key(water,a))){
          rec.plant++;plant.push(tri(water,a));
          if(stem.has(key(water,a))){rec.stems++;root.push(tri(water,a));}
          continue;
        }
        if(mat===M.metal&&hs.every(v=>abs(v-H)<.0001)){rec.pool++;pool.push(tri(water,a));}
        if(mat===M.stone&&max(...hs)>1.44)rim.push(tri(water,a));
        if(mat!==M.flat)continue;
        jet.push(tri(water,a));
        if(hs.every(v=>abs(v-H-.008)<.0001)){
          rec.ripples++;
          for(let k=a;k<a+3;k++)rec.radius=max(rec.radius,hypot(water.p[k*3]-q.u,water.p[k*3+1]-q.v));
        }else{
          rec.stream++;rec.low=min(rec.low,...hs);rec.high=max(rec.high,...hs);
        }
      }
      const pedestal=tree(rim),waterSurface=tree(pool.concat(jet));
      let support=0;
      for(const p of root)query(pedestal,p,()=>support++);
      for(const p of plant)query(waterSurface,p,()=>rec.touch++);
      if(support)rec.rooted++;
    }
    wells.push(rec);
    ok(stem.size>0&&rec.stems===rec.shots*stem.size&&rec.plant===rec.shots*greens.size&&rec.rooted===rec.shots,
      '缺少泉畔贴石植被 '+n);
    ok(!rec.touch,'泉边植物穿入水面或水流 '+n);
    ok(rec.marked&&(n?rec.pool&&rec.stream&&rec.ripples&&abs(rec.high-3.178)<.0001&&abs(rec.low-H)<.0001&&H<1.8&&rec.radius<.344:
      !rec.pool&&!rec.stream&&!rec.ripples),'泉口、存量、水面或波纹不符 '+n);
  }
  art.herb=drawHerb;
}
for(let frame=0;frame<16;frame++){
  const s=new G.Mesh();
  C.runningWater(s,.037+frame*1.151);
  report.dynamic=max(report.dynamic,s.w.length/3);
  for(let i=0;i<s.w.length;i+=3){
    const row=[coord(s,i),coord(s,i+1),coord(s,i+2)],h=[];
    for(const [x,y,z] of row){
      const water=at(x,y);report.checks++;
      if(!Number.isFinite(water)){report.orphan++;continue;}
      h.push(z-water);
    }
    if(!h.length)continue;
    report.low=min(report.low,...h);report.high=max(report.high,...h);
    if(min(...h)<-.004)report.submerged++;
    if(max(...h)>.049&&min(...h)>.009)report.slivers++;
  }
}
ok(!report.topology&&!report.shading&&!report.split,'相邻面跟随同一点光、水色和切线');
ok(!report.orphan&&!report.submerged&&!report.slivers&&report.checks>1000,'贴水白沫出界、下穿或悬空');
ok(!report.closed&&!report.filled,'实地截断中央水流');
ok(report.dynamic<911,'流动预算过大');
fs.mkdirSync(dir,{recursive:true});
fs.writeFileSync(path.join(dir,'mill.json'),JSON.stringify(report,(_,v)=>typeof v==='number'?+v.toFixed(6):v,2));
console.log({...report,channel:undefined});
if(!before)assert(!issues.length,issues.join(' / '));
