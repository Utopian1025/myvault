// node scripts/test-country-paths.cjs summer,winter [farm,garden,orchard,pasture,coffee]
// 在 VM 调用正式脚本的路线与碰撞函数。候选落脚点沿路抽查，逐帧按键和到达另见 test-country-threshold。
'use strict';
const assert=require('node:assert/strict');
const {P,load,context}=require('./isolated-castle.cjs')();
require('./load-landscapes.cjs')(context);
for(const n of ['coffee3d','fishdex','aqua3d','angling'])load('js/'+n);
// 自动走去梳毛时会先读当日可用状态，和游戏走同一条叫羊逻辑。
Object.assign(P.econ,{ITEMS:{},has:key=>!!P.econ.E().bag?.[key]});
load('js/country');
load('art/walkableRooms');load('js/homeGrid');
load('js/island',src=>src.replace('  function voxels() {','  function voxels() { if(vox)return vox;')
  .replace('  PP.isle = {',`  PP.pathQA={
    start(id,m){
      S().dest=id;const b=voxStart(m,id);
      fillVox(b,null);vox=b.V;navC=null;navB=null;fp={q:{lv:1},keys:new Set(),p:{}};
      return nav();
    },
    navFree,navPath,navLos,navH,gu,gi,GN,surf,blocked,countryRoute,fpPlan,bodyHits,get fp(){return fp}
  }; PP.isle = {`));
const T=P.pathQA,D=P.DEST,{GN}=T;
const [arg='summer,winter',places='farm,garden,orchard,pasture,coffee']=process.argv.slice(2);
let issues=[];
function probe(id,season){
  const o={season,snow:season==='winter',furn:[],finishes:{},deco:[]},mesh=D.build(id,o);
  const map=T.start(id,mesh),occ=map.g[1],z=map.h[1];
  const sp=D.spawn(id),from=[sp.u,sp.v],pt=D.landmark(id),desk=[pt.u,pt.v+.144];
  const reach=new Uint8Array(occ.length),todo=[];
  const index=([x,y])=>T.gi(x)+T.gi(y)*GN;
  const where=i=>[T.gu(i%GN),T.gu(Math.floor(i/GN))];
  const add=i=>{if(!reach[i]&&occ[i]===1){reach[i]=1;todo.push(i)}};
  add(index(from));
  while(todo.length){
    const i=todo.pop();
    for(const d of [-1,1,-GN,GN]){
      const j=i+d;
      if(!reach[j]&&occ[j]===1&&Math.abs(z[i]-z[j])<1.01)add(j);
    }
  }
  const dead=[],core=[];
  let cells=0;
  for(let i=0;i<occ.length;i++){
    if(occ[i]!==1)continue;
    cells++;
    if(!reach[i]){
      const q=where(i);
      if(T.navPath(1,from,q))continue;
      dead.push(q);
      if(Math.abs(q[0]-pt.u)<5.14&&Math.abs(q[1]-pt.v)<4.81)core.push(q);
    }
  }
  const check=(ok,why)=>{if(!ok)issues.push([id,season,why])};
  const numbers={id,season,faces:mesh.p.length/9,cells,dead:dead.length,core,samples:dead.slice(0,12),paths:0,msTotal:0,msMax:0,snaps:0,peak:0,products:0};
  check(!core.length,'室内孤点 '+JSON.stringify(core));
  const start=(q)=>T.fp.q={u:q[0],v:q[1],z:T.navH(1,...q),lv:1};
  const travel=(s,t,name)=>{
    start(s);
    const t0=performance.now(),path=T.navPath(1,s,t),ms=Math.ceil(performance.now()-t0);
    numbers.msTotal+=ms;numbers.msMax=Math.max(ms,numbers.msMax);
    if(!path||!path.length||Math.hypot(path.at(-1)[0]-t[0],path.at(-1)[1]-t[1])>.55){
      check(false,'未到 '+name+' '+JSON.stringify({s,t,path}));return;
    }
    numbers.paths++;
    let a=s,alt=T.navH(1,...a);
    for(const b of path){
      const steps=Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1])/.114);
      for(let j=1;j<=steps;j++){
        const x=a[0]+(b[0]-a[0])*j/steps,y=a[1]+(b[1]-a[1])*j/steps;
        const level=T.surf(x,y,alt+1).z;
        numbers.snaps++;numbers.peak=Math.max(numbers.peak,Math.abs(level-alt));
        if(!Number.isFinite(level)||Math.abs(level-alt)>1.01||T.blocked(x,y,level,7.8)){
          check(false,'路径段 '+name+' '+JSON.stringify({a,b,x,y,level,alt}));
          return;
        }
        alt=level;
      }
      a=b;
    }
  };
  const dock=P.CRAFTYARDS.district(id);
  if(dock){
    const [x,y]=dock.stand;
    check(T.navFree(1,x,y),'柜前无法站立');
    for(const q of [dock.uv(1.206,0),dock.uv(-1.206,0),dock.stand])check(!T.blocked(...q,T.navH(1,...q),7.8),'柜边碰撞 '+q);
    const clerks=dock.ids.map((key,i)=>dock.uv(i?-1.206:1.206,-.044));
    for(let k=0;k<clerks.length;k++)for(let i=0;i<=22;i++){
      const q=dock.uv(k?-1.206:1.206,1.91*i/22-.044),z=T.navH(1,...q);
      check(Number.isFinite(z)&&!T.blocked(...q,z,7.8),'农户交班路径不通 '+q);
    }
    if(id==='orchard'){
      const eye=([u,v])=>Math.atan2(v-from[1],u-from[0]);
      const d=eye(clerks[0])-eye(clerks[1]);
      numbers.aisle=Math.abs(Math.atan2(Math.sin(d),Math.cos(d)));
      check(numbers.aisle>.227,'果园来路看不到桌子两边的农户');
    }
    travel(from,dock.stand,'摊位');
    travel(dock.stand,desk,'摊位到案前');
    travel(desk,dock.stand,'案前回摊位');
  }
  travel(from,desk,'进屋');travel(desk,from,'出屋');
  for(const [a,b] of [[1,0],[-1,0],[0,-1],[0,1]]){
    const side=[30+7.48*a,28+6.14*b];
    if(!T.navFree(1,...side))continue;
    travel(side,desk,'侧路');travel(desk,side,'离开');
  }
  for(const site of P.COUNTRY3D.sites(id)){
    start(from);
    const path=T.countryRoute(site);
    check(path,'无法到达 '+site.nm);
    if(!path)continue;
    const t=path.at(-1);
    if(t)travel([t.u,t.v],from,site.nm);
    numbers.products++;
  }
  console.log(JSON.stringify(numbers));
}
for(const season of arg.split(','))for(const id of places.split(','))probe(id,season);
console.log(JSON.stringify({issues}));
assert.equal(issues.length,0);
