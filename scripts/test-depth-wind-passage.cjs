// node scripts/test-depth-wind-passage.cjs <证据目录> [wind,spill]
// 从游戏网格反查主、支路的逐步脚底和手工点净空。石、根、树、岩台按实面复查，不删除游戏中的碰撞。
'use strict';
const {strict:assert}=require('node:assert'),fs=require('node:fs'),path=require('node:path');
const {P,load}=require('./inspect-traveler.cjs')();
const {min,max,hypot,floor,ceil,abs}=Math;
for(const mod of ['fort_city','botany','depthEco','depthLand','depthRelief','depthLinks','depthAir',
  'depthMap','depthCraft','depthCache','depthWind','depthWalk'])load(mod);
const D=P.DEPTH_LAND,G=P.g3,W=P.DEPTH_WALK,M=G.MAT;
const folder=process.argv[2],sites=(process.argv[3]||'wind,spill').split(',');
const summary={layers:[],errors:0,issues:[]};
function issue(...v){
  ++summary.errors;
  if(summary.issues.length<26)summary.issues.push(v);
}
function write(){
  if(folder){fs.mkdirSync(folder,{recursive:true});fs.writeFileSync(path.join(folder,'check.json'),JSON.stringify(summary,null,1));}
}
// 水平投影：真泥面上用重心插值找站立高度。胶囊的胸腹与硬件按上下边界裁切，
// 不能只看顶点是否进入胸腹。插入一块细长岩板时，靠边行走也须能发现它。
function clipped(poly,z,sign){
  const out=[];
  for(let i=0;i<poly.length;i++){
    const a=poly[i],b=poly[(i+1)%poly.length],u=(a[2]-z)*sign,v=(b[2]-z)*sign;
    if(u>=0)out.push(a);
    if((u>=0)!==(v>=0)){
      const t=u/(u-v);out.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,z]);
    }
  }
  return out;
}
function close(pts,r){
  if(pts.length===0)return false;
  let pos=0,neg=0;
  for(let i=0;i<pts.length;i++){
    const a=pts[i],b=pts[(i+1)%pts.length],dx=b[0]-a[0],dy=b[1]-a[1];
    const cross=a[0]*dy-a[1]*dx;
    if(cross>1e-10)pos++;if(cross<-1e-10)neg++;
    const k=dx*dx+dy*dy,t=k>1e-9?max(0,min(1,-(a[0]*dx+a[1]*dy)/k)):0;
    if((a[0]+t*dx)**2+(a[1]+t*dy)**2<r*r)return true;
  }
  return (pos>0)!==(neg>0);
}
function index(m,kind,start,end,r){
  const p=m.p,tag=m.m,shade=m.w,cells=new Map(),key=(x,y)=>x*4096+y;
  let count=0;
  for(let i=start;i<end;i+=3){
    const k=3*i,mat=tag[i]%32;
    if(kind==='mud'&&(mat!==M.soil||shade[i]!==-995))continue;
    if(kind==='solid'&&mat!==M.rock&&mat!==M.bark)continue;
    const x0=floor(min(p[k],p[k+3],p[k+6])-r),x1=floor(max(p[k],p[k+3],p[k+6])+r);
    const y0=floor(min(p[k+1],p[k+4],p[k+7])-r),y1=floor(max(p[k+1],p[k+4],p[k+7])+r);
    for(let x=x0;x<=x1;x++)for(let y=y0;y<=y1;y++){
      const id=key(x,y);if(!cells.has(id))cells.set(id,[]);cells.get(id).push(k);
    }
    count++;
  }
  return {count,sample(x,y,z,low=.348,high=7.737){
    const bad=[];
    for(const k of cells.get(key(floor(x),floor(y)))||[]){
      if(kind==='solid'&&(min(p[k+2],p[k+5],p[k+8])>z+high||max(p[k+2],p[k+5],p[k+8])<z+low))continue;
      const a=p[k]-x,b=p[k+1]-y,c=p[k+3]-x,d=p[k+4]-y,e=p[k+6]-x,f=p[k+7]-y;
      if(kind==='mud'){
        const det=(d-f)*(a-e)+(e-c)*(b-f);
        if(abs(det)<1e-8)continue;
        const i=((f-d)*e+(c-e)*f)/det,j=((b-f)*e+(e-a)*f)/det;
        if(i<-.0001||j<-.0001||i+j>1.0001)continue;
        return i*p[k+2]+j*p[k+5]+(1-i-j)*p[k+8];
      }
      if(min(a,c,e)>r||max(a,c,e)<-r||min(b,d,f)>r||max(b,d,f)<-r)continue;
      const pts=[[a,b,p[k+2]],[c,d,p[k+5]],[e,f,p[k+8]]];
      if(close(clipped(clipped(pts,z+low,1),z+high,-1),r))bad.push(k/9);
    }
    return kind==='mud'?null:bad;
  }};
}
function station(L,p){
  const goal=L.pins.find(q=>q.kind==='work'&&hypot(p[0]-q.u,p[1]-q.v)<.04);
  const u=p[0]-(goal?2.13:0),v=p[1];
  return {u,v,z:W.base(L,u,v)};
}
function slopes(L,soil,solids,result){
  function prove(q,kind){
    const {u,v,z}=q,at=[u,v,z].map(x=>Number(x.toFixed(4)));
    if(W.hits(L,u,v,z))issue(L.id,kind,'脚下受阻',at);
    const g=soil.sample(u,v,z);
    if(g==null||abs(g-z)>.03)issue(L.id,kind,'网格落脚差异',at,g);
    result.errorZ=max(result.errorZ,abs(z-g));
    const bad=solids.sample(u,v,z);
    if(bad.length)issue(L.id,kind,'实面进入人体',at,bad.slice(0,4));
    const water=L.water(u,v);
    if(water!=null&&water>=z)result.wet++;
    result.steps++;
  }
  for(let r=0;r<L.paths.length;r++){
    const road=L.paths[r];
    for(const sign of [1,-1]){
      let a=station(L,sign===1?road[0]:road.at(-1));
      for(let j=1;j<road.length;j++){
        const b=station(L,sign===1?road[j]:road[road.length-1-j]);
        const dist=hypot(b.u-a.u,b.v-a.v);
        const hops=max(1,ceil(dist/21.91));
        let here=a;
        for(let n=1;n<=hops;n++){
          const q={u:a.u+(b.u-a.u)*n/hops,v:a.v+(b.v-a.v)*n/hops};
          q.z=W.base(L,q.u,q.v);
          const walk=P.DEPTH_MAP.hop(L,here,q,W.canStep);
          if(!walk?.length){issue(L.id,r,'寻路无解',here,q);break;}
          if(walk.length>1)result.detours++;
          for(const goal of walk){
            const road=hypot(goal.u-here.u,goal.v-here.v),count=max(1,ceil(road/.077));
            result.length+=road;
            let last=here;
            for(let i=1;i<=count;i++){
              const u=here.u+(goal.u-here.u)*i/count,v=here.v+(goal.v-here.v)*i/count;
              const z=W.base(L,u,v),point={u,v,z};
              if(!W.canStep(L,last,point)||abs(z-last.z)>.686)issue(L.id,r,'连续走动中断',point,last.z);
              result.rise=max(result.rise,abs(z-last.z));prove(point,r);last=point;
            }
            here=last;
          }
        }
        a=b;result.legs++;
      }
      result.paths++;
    }
  }
  for(const pin of L.pins){
    const q=station(L,[pin.u,pin.v]);prove(q,pin.name);
    if(pin.kind==='work')result.jobs++;
  }
}
function inspect(id){
  const L=D.level(id),mod=P['DEPTH_'+id.toUpperCase()],m=new G.Mesh(),result={id,length:0,paths:0,legs:0,steps:0,detours:0,errorZ:0,rise:0,wet:0,jobs:0};
  summary.layers.push(result);
  const t=performance.now();
  P.DEPTH_ART.build(m,L);
  const start=m.m.length;
  mod.build(m,L);
  const end=m.m.length;
  P.DEPTH_AIR.build(m,L);
  result.build=performance.now()-t;
  result.parts=(end-start)/3;result.all=m.m.length/3;
  assert(result.parts<(id==='wind'?198200:100000),'网格预算');
  const data=L[id+'Data'];
  const copy=structuredClone({data,solids:L.solids,walls:L.wallRibs,air:L.airData});
  assert.equal(data.falls.length,copy.data.falls.length);
  assert.equal(L.wallRibs.plants.size,L.wallRibs.caps.length);
  result.stations=L.solids.length;result.leaf=0;result.needles=0;result.pineHigh=0;result.pineClear=1e9;result.high=0;result.gate=1e9;result.roads=1e9;
  for(let i=start;i<end;i++){
    const q=i*3,x=m.p[q],y=m.p[q+1],z=m.p[q+2],pk=m.m[i]>>5;
    assert(Number.isFinite(x+y+z+m.n[q]+m.n[q+1]+m.n[q+2]+m.c[q]+m.c[q+1]+m.c[q+2]),'顶点数据');
    const g=L.ground(x,y),roof=L.roof(x,y);
    if(g==null||z>roof+.0001)issue(L.id,'出了岩壁',i/3,[x,y,z,roof]);
    if(m.m[i]%32===M.leaf){
      const w=m.w[i];
      if(w>=4194304){
        const code=w-4194304,u=code&255,v=code>>8&255,row=code>>16&3,bend=code>>18;
        // 只有风峡旗松借用最末行最后两格的针束。遮挡和颜色必须取同一张图、同一片透明孔隙。
        assert(id==='wind'&&w<8388608&&Number.isInteger(w)&&[128,190,191,253].includes(u)&&row===3&&
          [[253,0],[179,2],[79,4],[1,6]].some(([y,z])=>v===y&&bend===z),'植被误入另一张图集 '+w);
        result.needles++;result.pineHigh=max(result.pineHigh,w);
        result.pineClear=min(result.pineClear,z-g);
      }else{result.leaf++;result.high=max(result.high,w);}
    }
    if(!pk&&z>g+1.12)result.roads=min(result.roads,L.clear(x,y));
    result.gate=min(result.gate,hypot(x-L.start.u,y-L.start.v),hypot(x-L.end.u,y-L.end.v));
  }
  assert(result.leaf>5000&&result.high<4194304,'普通植被进入另一张图集');
  if(id==='wind'){
    assert.equal(result.needles,3*7*5*4*6*data.flag.length,'旗松仍混用不透明带片');
    assert(result.pineClear>8.61,'针簇侵入主角净空 '+result.pineClear);
    const details=result.details={flutes:data.pipes.length,cones:data.flag.length,
      hollows:data.sockets,branchlets:data.branchlets,shales:data.shales};
    assert(details.hollows===34*details.flutes&&details.flutes>0,'风蚀穴未完全封底 '+JSON.stringify(details));
    assert(details.branchlets===3*14*details.cones&&details.shales>=28*6,'新枝与低岸残石丢失 '+JSON.stringify(details));
  }else assert.equal(result.needles,0);
  assert(result.gate>9&&result.roads>=1.75,'通道不足');
  const soil=index(m,'mud',0,start,0),solids=index(m,'solid',start,m.m.length,.31);
  result.ground=soil.count;result.hard=solids.count;slopes(L,soil,solids,result);
  const vault=L.airData.vault;
  const {roots,...lintel}=vault;
  result.vault={...lintel,groups:roots.length};
  assert(vault.low>=12.4&&vault.cheek>9.4&&roots.length>19,'岩顶根须侵入走道或整片缺失');
  assert((id==='wind'?vault.bands>300:vault.bands===0),'天窗卷边未落地');
  assert(result.parts+vault.faces<(id==='wind'?198200:100000),'近景与高处合并预算');
  const base=m.m.length-3*vault.faces;
  const hold=index(m,'solid',0,base+18*vault.bands,.001);
  for(const q of roots)if(!hold.sample(...q,-.001,.001).length)issue(id,'卷叶根部离开岩面',q);
  for(let i=base;i<m.m.length;i++){
    const k=i*3,[x,y,z]=m.p.slice(k,k+3),g=L.ground(x,y);
    if(!Number.isFinite(x+y+z+m.n[k]+m.n[k+1]+m.n[k+2])||g!=null&&z-g<12.4)issue(id,'垂根伸入过路高度',i,[x,y,z,g]);
    if(m.m[i]%32===M.leaf&&m.w[i]>=4194304)issue(id,'贴图编码越界',i);
  }
  result.sockets=L.airData.supports?.length||0;
  assert(result.sockets>0,'上方岩舌没有承托');
  const ribbons=L.wallRibs;
  for(const q of L.airData.supports.flat()){
    let nearest=Infinity;
    const p=ribbons.points;
    for(let i=0;i<p.length;i+=6){
      if((i+6)%ribbons.row===0)continue;
      if(q[2]<p[i+2]-.001||q[2]>p[i+8]+.001)continue;
      const k=min(1,max(0,(q[2]-p[i+2])/(p[i+8]-p[i+2])));
      nearest=min(nearest,hypot(p[i]+k*(p[i+6]-p[i])-q[0],p[i+1]+k*(p[i+7]-p[i+1])-q[1]));
    }
    if(nearest>.001)issue(id,'岩舌离壁',q,nearest);
  }
  if(id==='spill'){
    result.falls=data.falls.length;
    result.flows=data.falls.map(s=>[s.hit,s.source[2]-s.hit[2]]);
    assert.equal(data.falls.length,L.sheets.length);
    for(const s of data.falls){
      assert.equal(L.water(...s.hit),s.hit[2]);assert(s.source[2]>s.hit[2]+2.47);
    }
    result.shelves=data.shelves.length;result.drips=data.pendants.length;
    assert(result.shelves>5&&result.drips>5);
  }else{
    result.plumes=data.silts.length;result.wings=data.flight.length;result.flights=0;
    assert(result.plumes>35&&result.wings>=8);
    const sky=index(m,'solid',0,m.m.length,1.921);
    for(const track of data.flight)for(let lane=0;lane<2;lane++)for(let i=0;i<128;i++){
      const {p}=mod.orbit(track,i*.133,lane?.213:.774,lane),contacts=sky.sample(...p,-3.07,3.926);
      if(contacts.length)issue(id,'翼兽误入石林',p,contacts.slice(0,3));
      result.flights++;
    }
  }
  const watch=[],eye=L.main.slice(0,-1);
  let peak=0;
  for(let j=0;j<eye.length;j++)for(let t=0;t<16;t++){
    const [x,y]=eye[j],z=L.ground(x,y),live=new G.Mesh(),now=performance.now();
    mod.dyn(live,L,{t:t*.291+j,eye:[x,y,z+5.263],player:{u:x,v:y,z},eco:{wind:.713,cover:.78,fauna:1,bloom:.883,shelter:.47,wet:.83,channel:.147}});
    watch.push(performance.now()-now);peak=max(peak,live.m.length/3);
    assert.equal(live.pick,0);assert(live.p.every(Number.isFinite));
  }
  result.peak=peak;result.frames=watch.length;
  result.p95=watch.sort((x,y)=>x-y)[floor(.95*watch.length)];
  assert(peak<=(id==='wind'?2600:1160),'常态动态预算');
  console.log(JSON.stringify(result));write();
}
for(const id of sites)inspect(id);
write();if(summary.errors)console.error(JSON.stringify(summary.issues.slice(0,5)));
assert.equal(summary.errors,0,'通路或实体异常');
