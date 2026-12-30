// node scripts/test-rock-interiors.cjs [mountain,desert,antarctic,…] [winter,summer]
// 复现冬峰空腔，再按每座山的真实体素、读档、寻路及天然拱下净空验收。
'use strict';
const assert=require('node:assert/strict');
require('node:os').setPriority(14);
const {P,load,context}=require('./isolated-castle.cjs')();
require('./load-landscapes.cjs')(context);
P.PROTAGONIST=require('./shared-pose-fixture.cjs')().A;
P.ui={toast(){}};
load('js/wildlands3d',s=>s.replace('  PP.WILDLANDS=Object.freeze({','  PP.ridgeTable=ridges;PP.WILDLANDS=Object.freeze({'));
load('js/island',s=>s.replace('  function voxels() {','  function voxels() {if(vox)return vox;')
 .replace('  PP.isle = {',`  PP.ledgeQA={
   start(id,m){
     S().dest=id;const b=voxStart(m,id);fillVox(b,null);vox=b.V;
     navC=navB=null;fp={q:{lv:1},p:{d:{species:'cat'}},keys:new Set()};
     return vox;
   },
   load(q){S().worldPoint={...q,dest:destId(),rev:1};return locatePlayer(fp.p);},
   navFree,navH,navPath,surf,blocked,bodyHits,readStanding,
   rescue(q){fp.q={...q};fp.safe={...q};fpRescue(true);return fp.q;}
 };PP.isle = {`));
const D=P.DEST,T=P.ledgeQA;
const world=process.argv[2]&&process.argv[2]!=='all'?process.argv[2].split(','):Object.keys(P.ridgeTable);
const arch={antarctic:[13.19,15.2,.14],desert:[30.31,11.757,.212]};
const spot={u:10.808329643641821,v:12.303358179479364,z:12.75,lv:1};
const failures=[];
let columns=0,samples=0,modes=0;
for(const season of (process.argv[3]||'winter,summer').split(',')){
  for(const id of world){
    const tag=id+' '+season;
    const m=D.build(id,{season,snow:season==='winter',finishes:{},deco:[],furn:[]});
    const runs=m.rockSpans;
    assert(runs&&runs.length&&runs.length%4===0,tag+' 缺少有效岩柱');
    const V=T.start(id,m),cell=P.g3.VOXEL;
    const I=V.u0/cell,J=V.v0/cell,K=V.z0/cell;
    let n=0,moved=0;
    for(let k=0;k<runs.length;k+=4){
      const i=runs[k]-I,j=runs[k+1]-J;
      assert(runs[k+2]<runs[k+3]);
      if(i<0||i>=V.nx||j<0||j>=V.ny)continue;
      for(let h=Math.max(0,runs[k+2]-K);h<Math.min(V.nz,runs[k+3]-K);h++){
        assert.equal(V.g[i+V.nx*(j+V.ny*h)],1,tag+' 内部有空腔');
        n++;
      }
    }
    const sp=D.spawn(id);
    if(id==='mountain'){
      const {u,v,z}=spot;
      assert(T.bodyHits(u,v,z,7.8)&&T.blocked(u,v,z,7.8),tag+' 肩或脚可进入石芯');
      assert(!T.navFree(1,u,v)&&!T.readStanding(spot,id),tag+' 错认岩内可达');
      for(const saved of [spot,{...spot,crouch:true,safe:spot},{...spot,swim:true,safe:spot}]){
        const state=T.load(saved);
        const q=state?.q;
        assert(q&&Math.hypot(q.u-u,q.v-v,q.z-z)>.9,tag+' 读档没脱困');
        assert(!T.blocked(q.u,q.v,q.z,7.8)&&T.readStanding(q,id),tag+' 读档后仍受困');
        const route=T.navPath(1,[q.u,q.v],[sp.u,sp.v]);
        const end=route?.at(-1);
        const distance=Math.hypot(q.u-sp.u,q.v-sp.v);
        if(distance>.82&&(!end||Math.hypot(end[0]-sp.u,end[1]-sp.v)>.86))
          failures.push({tag,saved,restore:q,end:route?.slice(-2)});
        moved++;
        console.log(JSON.stringify({tag,saved,restore:q,end}));
      }
    }
    const home=T.load(null)?.q;
    assert(home,tag+' 正常入场');
    const keep=T.load(home)?.q;
    assert(keep&&Math.hypot(keep.u-home.u,keep.v-home.v,keep.z-home.z)<.01,tag+' 正常站位被移动');
    if(id==='mountain'){
      const ledge={u:12.352373328846472,v:10.666767485940005,z:12,lv:1};
      for(const old of [spot,ledge]){
        const q=T.rescue(old);
        assert(Math.hypot(q.u-old.u,q.v-old.v)>1&&T.readStanding(q,id),tag+' R 仍停在原来的岩缝');
        assert(Math.hypot(q.u-sp.u,q.v-sp.v)<1,tag+' 紧急返回错误地点');
      }
    }
    if(arch[id]){
      const [u,v,a]=arch[id];
      for(let i=0;i<=45;i++){
        const t=4.8-i*8.9/45,x=u-t*Math.sin(a),y=v+t*Math.cos(a),z=D.walkZ(id,x,y);
        if(T.bodyHits(x,y,z+.724,6.98))failures.push({tag,arch:i,x,y,z});
        moved++;
      }
    }
    const rows=runs.length/4;
    console.log(tag,rows,n,moved,'grid');
    columns+=rows;samples+=n;modes+=moved;
  }
}
console.log(JSON.stringify({columns,samples,modes,bad:failures.length,first:failures.slice(0,8)}));
assert.equal(failures.length,0,'山路受阻或读档未脱困');
