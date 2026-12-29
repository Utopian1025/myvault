// node scripts/test-companion-floor.cjs OUT 45伙伴初始站位目录 [实机目录...] [--season=winter] [--reuse=目录] [--cold]
// 从正式城堡的三角面测量落脚，不把体素取整结果当作最终脚面；实机同时用记录的姿势顶点逐点复查。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const [out,entry,...takes]=process.argv.slice(2).filter(a=>!a.startsWith('--'));
assert(out&&entry);fs.mkdirSync(out,{recursive:true});
const opt=key=>process.argv.find(a=>a.startsWith('--'+key+'='))?.split('=')[1];
const {P,econ,load}=require('./isolated-castle.cjs')();load('js/homePets');load('js/coffee3d');
const F=P.FORT,H=P.HOME_PETS,base=F.Z,C=P.CITY;
const seasons=opt('season')||'summer';
const occ=require(path.resolve(entry,'entry.json')).initial;
const usable=new Set([0,1,2,3,4,7,9,11,12,14,16,17,18,19,26,28,30,31]);
const faces=[],stats={season:seasons,measured:0,pass:0,cpu:0,triangles:0},bins=new Map();
let table;
function prepare(m){
  const slices=[];
  for(let i=0;i<4096;i++){
    const a=performance.now();table=H.deck(m);
    slices.push(performance.now()-a);
    if(table.ready&&(!table.furn||table.furn.checked>=table.furn.length))break;
  }
  assert(table.ready&&slices.length<4096);
  const start=performance.now();
  let passes=0,sum=0;
  for(let k=0;k<40;k++)for(const q of occ){sum+=H.footing(q,table);passes++;}
  const elapsed=performance.now()-start;assert(Number.isFinite(sum));
  const sorted=slices.slice().sort((a,b)=>a-b);
  stats.lookup={passes,elapsed,sum,slices:slices.length,cost:slices.reduce((a,b)=>a+b),peak:sorted.at(-1),
    p95:sorted[Math.floor(sorted.length*.95)],
    bytes:[table.main,table.furn].reduce((sum,q)=>sum+(q?q.bins.byteLength+q.refs.length*32768+q.hot.reduce((n,cell)=>n+40+8*cell.faces.length,0):0),0)};
  // 人工搬动一小块脚垫，再换掉下方的结构。主岛网格不应因为搬垫子而重复扫描。
  const tri=z=>({p:[10,10,z,11,10,z,10,11,z],m:[2,2,2]});
  const q={u:10.2,v:10.2,z:0,lv:1},stage=tri(.064);
  const a=H.deck(stage,20);assert.equal(H.footing(q,a),.064);
  stage.fitting={mesh:tri(.147)};
  const b=H.deck(stage,20);assert.equal(b.main,a.main);assert.equal(H.footing(q,b),.147);
  stage.fitting={mesh:tri(.229)};
  const c=H.deck(stage,20);assert.equal(c.main,b.main);assert.notEqual(c.furn,b.furn);assert.equal(H.footing(q,c),.229);
  stage.fitting=null;
  const d=H.deck(stage,20);assert.equal(d.main,a.main);assert.equal(H.footing(q,d),.064);
  stage.p=tri(.102).p;
  const e=H.deck(stage,20);assert.notEqual(e.main,a.main);assert.equal(H.footing(q,e),.102);
  // 再把同一张实物长毯从门厅挪到起居室，旋转四分之一圈，最后收回。两间房跨层。
  const rooms=['hall','living'].map(room=>{
    const {c,lv}=F.RM[room],z=base[lv],[u,v]=F.toW(F.frameOf(room),c[0],c[1]);
    return {u,v,z,lv,it:{f:'rugrun',room,u:c[0],v:c[1],r:room==='living'?1:0}};
  });
  const floors={p:[],m:[]};
  for(const {u,v,z} of rooms){
    floors.p.push(u-1,v-1,z,u+1,v-1,z,u,v+1,z);floors.m.push(2,2,2);
  }
  const layer=H.deck(floors,20).main;
  stats.move=[];
  for(const idx of [0,1,-1]){
    const mesh=F.furnitureMesh({furn:idx<0?[]:[rooms[idx].it]});
    floors.fitting={mesh};
    const d=H.deck(floors,20);
    assert.equal(layer,d.main);
    const top=rooms.map(q=>H.footing(q,d)-q.z);
    const high=idx<0?0:Math.max(...mesh.p.filter((_,i)=>i%3===2))-rooms[idx].z;
    stats.move.push({idx,top,high,faces:mesh.p.length/9});
    assert(idx<0||high>.068);
    for(const [k,h] of top.entries())assert(Math.abs(h-(k===idx?high:0))<1e-4,'真实地毯移位后承托滞留');
  }
}
function make(){
  const reuse=opt('reuse');
  if(reuse){
    const raw=require(path.resolve(reuse,'terrain.json'));
    assert.equal(raw.season,seasons);
    const m={p:[],m:[]};
    for(const a of raw.faces){
      const [x,y,h,u,v,e,A,B,f,inv,mat]=a;
      m.p.push(x,y,h,x+u,y+v,h+e,x+A,y+B,h+f);m.m.push(mat,mat,mat);faces.push(a);
    }
    prepare(m);
    stats.triangles=raw.triangles;
    return;
  }
  const m=F.build({season:seasons,snow:seasons==='winter',deco:[],furn:econ.layout,livePots:true,eco:{tree:1}});
  stats.triangles=m.p.length/9;
  prepare(m);
  const start=performance.now();
  for(let i=0,j=0;i<m.p.length;i+=9,j+=3){
    const h=m.p[i+2],lv=h>22?3:h>7?2:h< -8?0:1,z=base[lv];
    if(h<z-.351||h>z+.439)continue;
    const mat=m.m[j]%32;
    if(!usable.has(mat))continue;
    const x=m.p[i],y=m.p[i+1],u=m.p[i+3]-x,v=m.p[i+4]-y,a=m.p[i+6]-x,b=m.p[i+7]-y;
    const e=m.p[i+5]-h,f=m.p[i+8]-h,D=u*b-a*v;
    if(Math.abs(D)<.003||Math.abs(e)>.4||Math.abs(f)>.4)continue;
    const slope=Math.hypot((b*e-v*f)/D,(u*f-a*e)/D);
    if(slope>1.387)continue;
    faces.push([x,y,h,u,v,e,a,b,f,1/D,mat,j/3,lv]);
  }
  stats.cpu=performance.now()-start;
  fs.writeFileSync(path.join(out,'terrain.json'),JSON.stringify({triangles:stats.triangles,faces,season:seasons}));
}
make();
const key=(x,y,lv)=>lv*1048576+Math.floor(x)*512+Math.floor(y);
for(const a of faces){
  const [x,y,h,u,v,e,U,V,f,d,m,id,lv]=a;
  const x0=Math.floor(x+Math.min(0,u,U)),x1=Math.floor(x+Math.max(0,u,U));
  const y0=Math.floor(y+Math.min(0,v,V)),y1=Math.floor(y+Math.max(0,v,V));
  for(let j=x0;j<=x1;j++)for(let k=y0;k<=y1;k++){
    const hash=key(j,k,lv);
    if(!bins.has(hash))bins.set(hash,[]);
    bins.get(hash).push(a);
  }
}
function seek(U,V,lv){
  const list=bins.get(key(U,V,lv));if(!list)return;
  let top,at=-Infinity;
  for(const a of list){
    const x=U-a[0],y=V-a[1];
    const p=(x*a[7]-y*a[6])*a[9],q=(a[3]*y-a[4]*x)*a[9];
    if(p<-.000001||q<-.000001||p+q>1.000001)continue;
    const z=a[2]+p*a[5]+q*a[8];
    if(z>base[lv]+.427||z<=at)continue;
    at=z;top={z,m:a[10],id:a[11]};
  }
  return top;
}
const places=occ.map(q=>{
  const {sp,u,v,z,lv}=q,r=F.roomAt(u,v,lv)?.id||F.MODS.find(m=>m.lv===lv&&F.inMod(m,u,v))?.id||'outside';
  const h=seek(u,v,lv),target=H.footing(q,table);
  return {sp,u,v,lv,r,z,h,cold:H.footing(q),expected:target,diff:h?target-h.z:null,road:C.verge(u,v)};
});
const stats45=[];
if(process.argv.includes('--poses')){
  const parts=require('./companion-fixture.cjs')();
  if(process.argv.includes('--trace')){
    const src=fs.readFileSync(path.resolve(__dirname,'../renderer/js/pets3dm.js'),'utf8');
    require('vm').runInContext(src.replace('if(deck)z=fitDeck(T0,contacts,deck,z,height,sp);',
      'if(deck){z=fitDeck(T0,contacts,deck,z,height,sp);m.contacts=contacts?.map(c=>[...c,c.lift]);}'),parts.ctx);
  }
  const A=parts.P.PET3DM;
  const visible=occ.map(q=>({...parts.pet(q.sp),ip:q}));
  const chosen=opt('ids')?.split(',');
  for(const [i,q] of occ.entries()){
    if(chosen&&!chosen.includes(q.sp))continue;
    const p=visible[i],{sp,u,v,z,lv}=q;
    p._3dYaw=H.initialFacing(p,q,-Math.PI/2,visible,{p:visible[0],q:occ[0]},()=>true);
    const support=H.support(process.argv.includes('--cold')?null:table,p,q),height=H.height(p);
    const row={sp,lv,height,source:[u,v,z],yaw:p._3dYaw,poses:[]};
    for(const [anim,t]of [['idle',1.411],['idle',3.687],['walk',3.633]]){
      Object.assign(p,{t,anim,blinking:-1});
      if(anim==='walk')p.iw={d:.376};
      const m={pick:0,m:[],capturePet:(mesh,T)=>{
        let support=0,hits=0,low=Infinity,inner=Infinity,worst;
        for(let j=0;j<mesh.P.length;j+=3){
          const x=T[j],y=T[j+1],h=T[j+2];if(h-z>.86)continue;
          const pt=seek(x,y,lv);if(!pt)continue;
          const d=h-pt.z;
          if(d<low){low=d;worst=[x,y,h,pt.z,pt.m,pt.id];}
          if(d<-.025)hits++;
          if(Math.abs(d)<.025)support++;
          const distance=Math.hypot(x-u,y-v);
          if(distance<q.r*1.23)inner=Math.min(inner,d);
        }
        row.poses.push({anim,t,support,hits,low,inner,worst,contacts:m.contacts});
        return true;
      }};
      m.capturePet.eyelids=true;
      A.put(m,p,u,v,support?.root??z,p._3dYaw,height,support);
      const a=row.poses.at(-1);
      if(a.low>.035){
        const flat={m:[],capturePet:(mesh,T)=>{
          let least=Infinity;
          for(let j=2;j<mesh.P.length;j+=3)least=Math.min(least,T[j]);
          a.unfitted=least;return true;
        }};
        flat.capturePet.eyelids=true;
        A.put(flat,p,u,v,0,p._3dYaw,height);
      }
    }
    if(process.argv.includes('--bench')){
      // 同一副模型、同一动作在同次进程交错测量。先热身，各记录七次的中位数；不计世界构造或绘制。
      const m={pick:0,m:[],capturePet:()=>true};m.capturePet.eyelids=true;
      const costs={plain:[],cold:[],fitted:[]},cold=H.support(null,p,q),samples=[['plain',null],['cold',cold],['fitted',support]];
      for(let t=0;t<9;t++)for(let k=0;k<3;k++){
        const [key,deck]=samples[(k+t)%3],ts=performance.now();
        A.put(m,p,u,v,deck?.root??z,p._3dYaw,height,deck);
        if(t>1)costs[key].push(performance.now()-ts);
      }
      row.cost=Object.fromEntries(Object.entries(costs).map(([k,v])=>[k,v.sort((a,b)=>a-b)[3]]));
    }
    stats45.push(row);
    if(process.resourceUsage().maxRSS>484*1024&&opt('reuse'))throw Error('请按物种分批');
    global.gc?.();
  }
  stats.frames=stats45.reduce((a,b)=>a+b.poses.length,0);
  stats.sunk=stats45.filter(a=>a.poses.some(p=>p.low<-.025)).map(a=>a.sp);
  // 鲨鱼按原设定沿地面浮游；兔类步态的离地阶段另查幅度。不许借腾空放过沉进地板的情况。
  const flight=(s,p)=>Math.abs(p.low-p.unfitted)<.009&&(s.sp==='shark'?p.low>.035&&p.low<s.height*.104:
    p.anim==='walk'&&['rabbit','arctichare'].includes(s.sp)&&p.low>.035&&p.low<s.height*.19);
  stats.lifted=stats45.filter(a=>a.poses.some(p=>flight(a,p))).map(a=>a.sp);
  stats.loose=stats45.filter(a=>a.poses.some(p=>p.low>.035&&!flight(a,p))).map(a=>a.sp);
  if(stats45[0]?.cost)stats.costs=Object.fromEntries(Object.keys(stats45[0].cost).map(k=>[k,stats45.reduce((a,b)=>a+b.cost[k],0)]));
}
const shots=takes.map(file=>{
  const r=require(path.resolve(file,'pat.json')),stream=fs.readFileSync(path.join(file,'pose.bin'));
  const frames=[r.start.reading,...(r.idle||[]),...r.frames,...(r.depart||[]),...(r.walk?.legs.flatMap(l=>l.poses)||[])].map(f=>{
    const [off,n]=r.offsets[f.buffer],V=new Float32Array(stream.buffer,stream.byteOffset+off,n);
    let low=Infinity,hits=0,samples=0,worst;
    for(let i=0;i<V.length;i+=3){
      const u=V[i],v=V[i+1],z=V[i+2];
      if(z-f.position.z>.686)continue;
      const floor=seek(u,v,f.position.lv);
      if(!floor)continue;
      const h=z-floor.z;samples++;
      if(h<-.025)hits++;
      if(h<low){low=h;worst={u,v,z,floor};}
    }
    return {low,hits,samples,worst,anim:f.anim,t:f.t};
  });
  return {source:path.basename(file),id:r.sp,frames,peak:Math.min(...frames.map(f=>f.low)),hits:frames.reduce((s,a)=>s+a.hits,0)};
});
stats.measured=places.length;
stats.pass=places.filter(q=>q.diff!==null&&Math.abs(q.diff)<.035).length;
stats.surfaces=faces.length;
fs.writeFileSync(path.join(out,'floor.json'),JSON.stringify({stats,places,shots,stats45},null,2));
console.log(stats,shots.map(a=>[a.id,a.hits,a.peak]));
if(!process.argv.includes('--report')){
  assert.equal(stats.pass,stats.measured,'有伙伴站位未托住真实铺地');
  if(stats45.length){assert.deepEqual(stats.sunk,[],'姿势沉入真实地板');assert.deepEqual(stats.loose,[],'站立姿势离地');}
  for(const a of shots)assert(!a.hits,'实机脚底陷入铺地 '+a.id);
}
