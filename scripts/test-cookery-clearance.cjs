// node scripts/test-cookery-clearance.cjs [目录] [all|cat,dog,chick] [采样频率]
// 隔离模型空间中逐帧对照正式料理用具和厨房台柜、后排铜锅、汤煲。只运行一个低优先级进程。
'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict');
try{os.setPriority(process.pid,os.constants.priority.PRIORITY_LOW);}catch{}
const [dir='../Desktopia-evidence/B9/cook-clearance',names='all',sample='30']=process.argv.slice(2);
const hz=Number(sample);assert(Number.isFinite(hz)&&hz>=10&&hz<=120);
const castle=require('./isolated-castle.cjs')(),{P}=castle,party=require('./inspect-traveler.cjs')();
P.FOLK_RIG=party.P.FOLK_RIG;
const species=names==='all'?Object.keys(party.P.SPECIES):names.split(',');
if(names==='all')assert.equal(species.length,45);
assert(!fs.existsSync(path.join(dir,'report.json')),'请为本轮使用独立输出目录，保留上次的验收证据');
fs.mkdirSync(dir,{recursive:true});
const report={hz,species:[],checks:0,poses:0,frames:0,vertices:0,candidates:0,ranges:{},failures:{}};
report.mount={pairs:0,drift:0};
const save=()=>fs.writeFileSync(path.join(dir,'report.json'),JSON.stringify(report,(k,v)=>v instanceof Set?[...v]:v,2)+'\n');
const mesh=()=>new P.g3.Mesh();
const timedMesh=()=>{
  const m=mesh();m.groups=[];
  m.mark=name=>m.groups.push({name,i:m.p.length});
  return m;
};
function hook(src,token,addition){
  assert(src.includes(token),'缺少部件标记 '+token);return src.replace(token,addition+token);
}
// 仅标记原始模型批次。测量用的点和实际绘制相同，不手写一套锅的直径或家具碰撞框。
castle.load('js/furn',src=>{
  for(const [token,name] of [['const x = 3.541;','burner'],['thrown(t,x,y0,0,1,','copper'],
    ['thrown(t,x,y1,0,1,','enamel'],['turn(t, 3.909, -1.437','pipe']])src=hook(src,token,"t.m.mark('"+name+"');");
  return src;
});
castle.load('js/cookery');
castle.load('js/cookery3d',src=>{
  const out=src.replace('return {shell,tri,',"return {mark:(name)=>m.mark?.(name),shell,tri,")
    .replace('return function place(key,build,moving,g){',
      "return function place(key,build,moving,g){ m.mark(build===rack?'bracket':build.name);")
    .replace('if(moving||m.nFn)','if(moving||m.nFn||build===rack)')
    .replace('fire(g,h);',"m.mark('fire');fire(g,h);")
    .replace('else contents(g,h);',"else {m.mark('contents');contents(g,h);}");
  return hook(out,'g.board(near,end,',"g.mark('rack');");
});
const C=P.COOKERY,F=P.FURN,room=P.FORT.RM.kitchen;
const fixed=timedMesh();fixed.mark('range');
F.fixed.kitchenRange(new F.TM(fixed,0,0,0,0));
const co=Math.cos(room.deg*Math.PI/180),si=Math.sin(room.deg*Math.PI/180),floor=P.FORT.Z[room.lv];
// 沿厨房的纵深 X 比较两个可见面的前后关系。按 Y、Z 投影后，两面在每个三角形上的深度为线性函数。
// 因此相交投影多边形上最小间距只可能出现在一面的顶点或两边交点，不漏掉穿过稀疏大三角面的细柄。
function tri(p,i){
  const a=p[i],b=p[i+1],c=p[i+2],d=p[i+3],e=p[i+4],f=p[i+5],g=p[i+6],h=p[i+7],j=p[i+8];
  return {p,i,x0:Math.min(a,d,g),x1:Math.max(a,d,g),y0:Math.min(b,e,h),y1:Math.max(b,e,h),
    z0:Math.min(c,f,j),z1:Math.max(c,f,j),area:(e-b)*(j-c)-(f-c)*(h-b)};
}
function gapAt(a,b,sign){
  if(Math.abs(b.area)<1e-12)return Infinity;
  const p=a.p,q=b.p,j=b.i;
  const u=q[j],v=q[j+1],z=q[j+2],dv=q[j+4]-v,dz=q[j+5]-z,ev=q[j+7]-v,ez=q[j+8]-z;
  let gap=Infinity;
  for(let i=a.i;i<a.i+9;i+=3){
    const y=p[i+1]-v,h=p[i+2]-z,t=(y*ez-h*ev)/b.area,s=(h*dv-y*dz)/b.area;
    if(t< -1e-8||s< -1e-8||s+t>1.00000001)continue;
    gap=Math.min(gap,sign*(u+(q[j+3]-u)*t+(q[j+6]-u)*s-p[i]));
  }
  return gap;
}
function depth(a,b){
  let gap=Math.min(gapAt(a,b,1),gapAt(b,a,-1));
  const p=a.p,q=b.p;
  for(let i=a.i;i<a.i+9;i+=3){
    const i2=i<a.i+6?i+3:a.i,dy=p[i2+1]-p[i+1],dz=p[i2+2]-p[i+2];
    for(let j=b.i;j<b.i+9;j+=3){
      const j2=j<b.i+6?j+3:b.i,ey=q[j2+1]-q[j+1],ez=q[j2+2]-q[j+2],det=dy*ez-dz*ey;
      if(Math.abs(det)<1e-12)continue;
      const y=q[j+1]-p[i+1],z=q[j+2]-p[i+2],t=(y*ez-z*ey)/det,s=(y*dz-z*dy)/det;
      if(t< -1e-8||t>1.00000001||s< -1e-8||s>1.00000001)continue;
      gap=Math.min(gap,q[j]+s*(q[j2]-q[j])-p[i]-t*(p[i2]-p[i]));
    }
  }
  return gap;
}
const cell=(y,z)=>y*512+z,iy=v=>Math.floor(v*16),iz=v=>Math.floor(v*7);
function bins(a,put){
  const end=iy(a.y1),top=iz(a.z1);
  for(let y=iy(a.y0);y<=end;y++)for(let z=iz(a.z0);z<=top;z++)put(cell(y,z));
}
const staticBins=new Map();
let minimum=Infinity;
for(const [i,g] of fixed.groups.entries()){
  const end=fixed.groups[i+1]?.i??fixed.p.length;
  assert(end>g.i,'固定炉台空批次 '+g.name);
  for(let j=g.i;j<end;j+=9){
    const b=tri(fixed.p,j);b.name=g.name;minimum=Math.min(minimum,b.x0);
    bins(b,k=>{
      let bin=staticBins.get(k);
      if(!bin)staticBins.set(k,bin=[]);
      bin.push(b);
    });
  }
}
assert.deepEqual(fixed.groups.map(g=>g.name),['range','burner','copper','enamel','pipe']);
report.fixed={triangles:fixed.p.length/9,left:minimum};
const stock=timedMesh(),marks=new Set();
let epoch=0;
function measure(h,id){
  const m=stock,p=m.p;
  m.groups.length=p.length=m.w.length=m.n.length=m.c.length=m.m.length=0;
  C.draw(m,h);report.poses++;
  if(!p.length){assert(h.tools.slide<.008);return;}
  report.frames++;report.vertices+=p.length/3;
  const [cx,cy]=room.c;
  const seats=[Infinity,-Infinity,Infinity,-Infinity];
  for(let i=0;i<p.length;i+=3){
    const u=p[i]-cx,v=p[i+1]-cy;
    p[i]=u*co+v*si;p[i+1]=v*co-u*si;p[i+2]-=floor;
  }
  const record=()=>({id,recipe:h.id,state:h.state,time:+h.time.toFixed(5),shift:h.tools.move,rise:h.tools.liftRack});
  for(const [j,g] of m.groups.entries()){
    const k=g.name;marks.add(k);
    const r=report.ranges[k]??={peak:-100,peakLow:-100,gaps:{}},end=m.groups[j+1]?.i??p.length;
    for(let i=g.i;i<end;i+=9){
      const xmax=Math.max(p[i],p[i+3],p[i+6]);
      if(!Number.isFinite(xmax+p[i+1]+p[i+2]+p[i+4]+p[i+5]+p[i+7]+p[i+8]))throw Error('顶点无效 '+k);
      if(xmax>r.peak){r.peak=xmax;r.furthest=record();}
      if(Math.min(p[i+2],p[i+5],p[i+8])<=3.163&&xmax>r.peakLow)r.peakLow=xmax;
      if(xmax<minimum-.015)continue;
      const a=tri(p,i);epoch++;
      bins(a,key=>{
        const bin=staticBins.get(key);
        if(!bin)return;
        for(const t of bin){
          if(t.seen===epoch)continue;t.seen=epoch;
          if(t.x0>xmax+.015||t.y0>a.y1||t.y1<a.y0||t.z0>a.z1||t.z1<a.z0)continue;
          report.candidates++;
          const gap=depth(a,t);
          if(!Number.isFinite(gap))continue;
          if(k==='bracket'&&t.name==='range'&&Math.abs(gap)<1e-5){
            // 只接受实际柜体的两道倒角。不把留缝悬空、压进炉门或靠炉把支撑算作合格。
            const side=a.y1< -2.303?0:a.y0>-.466?2:-1;
            if(side>=0){seats[side]=Math.min(seats[side],a.z0);seats[side+1]=Math.max(seats[side+1],a.z1);}
          }
          const old=r.gaps[t.name];
          if(!old||gap<old.gap)r.gaps[t.name]={gap,...record(),point:p.slice(i,i+3),triangle:t.i/9};
          if(gap>=-1e-5)continue;
          const label=k+'-'+t.name;
          const fault=report.failures[label]??={hits:0,depth:0,ids:new Set()};
          fault.hits++;fault.ids.add(id);
          if(-gap>fault.depth)Object.assign(fault,{depth:-gap,worst:{...record(),triangle:p.slice(i,i+9),against:t.p.slice(t.i,t.i+9)}});
        }
      });
    }
  }
  assert(seats[1]-seats[0]>.72&&seats[3]-seats[2]>.72,'未同时挂住左右两对销座 '+JSON.stringify({...record(),seats}));
  if(!h.seats)h.seats=seats;
  const drift=Math.max(...seats.map((v,i)=>Math.abs(v-h.seats[i])));
  assert(drift<1e-5,'抽架移动时固定销座跟着动 '+JSON.stringify({...record(),seats,drift}));
  report.mount.drift=Math.max(report.mount.drift,drift);report.mount.pairs+=2;
}
function run(id,recipe){
  const pet=party.pet(id),station=C.station(pet,recipe),scale=P.FOLK_RIG.measure(pet).scale;
  const h={kind:'cook',pet,id:recipe,recipe:C.recipe(recipe),face:station.face,at:[station.u,station.v,floor],scale,still:false,t:0};
  const stats={id,recipe,scale,phases:{},start:report.poses};
  for(const state of ['unfold','prep','pour','tend','stir',...(h.recipe.oven?['oven']:[]),'serve','plate','finish']){
    const duration=C.duration[state]||0,steps=Math.ceil(hz*duration);
    h.state=state;stats.phases[state]=steps+1;
    for(let tick=0;tick<=steps;tick++){
      h.time=tick*duration/(steps||1);h.t+=1/hz;
      h.tools=C.pose(h);measure(h,id);
    }
  }
  stats.poses=report.poses-stats.start;report.checks++;
  report.species.push(stats);
}
const begin=performance.now();
for(const id of species){
  for(const recipe of ['milkbread','carrotsoup'])run(id,recipe);
  report.ms=Math.round(performance.now()-begin);save();
  console.log(id,report.frames,report.ms,JSON.stringify(Object.keys(report.failures)));
}
assert(species.length>0);
assert.equal(report.mount.pairs,report.frames*2);
for(const tag of ['bracket','rack','hearthLid','pot','saucer','spoon','contents'])assert(marks.has(tag),'缺少 '+tag);
for(const f of Object.values(report.failures))f.ids=[...f.ids];
report.passed=!Object.keys(report.failures).length;save();
console.log(JSON.stringify({pass:report.passed,ms:report.ms,poses:report.poses,frames:report.frames,vertices:report.vertices,failures:report.failures}));
assert(report.passed,'抽架与后灶干涉，见 report.json');
