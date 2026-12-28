// 每两小时走一次真实观察路线。按渲染使用的班次、步态和坐标布置工人。
// 这里用三档眼高抽查道路和寻路缓存，真实角色准星与肩后视线见 test-resident-atlas.cjs。
'use strict';
const assert=require('node:assert/strict');
const {P,context,load}=require('./isolated-castle.cjs')();
require('./load-landscapes.cjs')(context);
for(const n of ['coffee3d','fishdex','aqua3d','angling','townLife'])load('js/'+n);
load('art/walkableRooms');load('js/homeGrid');
load('js/island',src=>src.replace('  function scene() {','  function scene() { return PP.mesh;').replace('  PP.isle = {',`
  PP.watch={
    build(id,m){
      PP.mesh={cpu:m};S().dest=id;vox=null;voxB=null;navC=null;navB=null;
      fp={q:{lv:1},keys:new Set(),p:{}};return nav();
    },
    from(q,eye){
      fp={q:{...q,lv:1},p:{eye},keys:new Set()};return fp;
    },
    watchWalk,faceAnimal,watchCrowd,watchBlocked,watchHeight,nav,navLos,navPath
  };
  PP.isle = {`));
const W=P.watch,D=P.DEST,T=P.TOWNLIFE;
P.PROTAGONIST={eyeLevel:p=>p.eye};
P.SPECIES={};P.ui={toast(){}};
const worlds=(process.argv[2]||'orchard').split(',');
const dist=(a,b)=>Math.hypot(a.u-b.u,a.v-b.v);
const season=process.argv[3]||'summer';
function go(id){
  const start=D.spawn(id),q={...start,z:D.walkZ(id,start.u,start.v)};
  const m=D.build(id,{season,snow:season==='winter',furn:[],finishes:{},deco:[]});
  const map=W.build(id,m),grid=map.g[1].slice();
  const herd=D.wildPositions(id);
  assert(herd.length);
  const summary={id,season,checks:0,shifts:0,off:0,closest:Infinity,passing:Infinity,paths:0};
  let people=[];
  T.visible=k=>k===id?people:[];
  const point=(a,b,t)=>({u:a.u+(b.u-a.u)*t,v:a.v+(b.v-a.v)*t});
  for(let hour=0;hour<24;hour+=2){
    const time=new Date(2026,11,21,hour,25).getTime();
    for(const t of [2.77,39.33])for(const eye of [4.55,5.82,6.48]){
      people=T.actors(id,t,time,null);
      if(people.length)summary.shifts++;else summary.off++;
      let from=q;
      for(const a of herd){
        const f=W.from(from,eye),label=[id,hour,t,eye,a.pk].join('/');
        W.watchWalk(a.pk);
        const pts=f.auto?.pts;
        assert(pts?.length,label+' 没有路线');
        const end=pts.at(-1),z=D.surfZ(id,end.u,end.v);
        for(const p of people){
          if(Math.abs(z-p.z)<3.9)summary.closest=Math.min(summary.closest,dist(end,p));
          let prev=from;
          for(const b of pts){
            for(let j=0,n=Math.ceil(dist(prev,b)*16);j<=n;j++){
              const at=point(prev,b,j/(n||1));
              if(Math.abs(p.z-D.walkZ(id,at.u,at.v))<3.9)summary.passing=Math.min(summary.passing,dist(p,at));
            }
            prev=b;
          }
        }
        assert(!W.watchBlocked(W.watchCrowd(id,a.pk),end.u,end.v,z,a.u,a.v,W.watchHeight(id,a)),label+' 视线遮挡');
        from={...end,z};
        summary.checks++;
        summary.paths+=pts.length;
      }
    }
  }
  assert(summary.closest>=1.78,'与居民重合 '+JSON.stringify(summary));
  assert(summary.passing>1.02,'路线穿过工作人员 '+JSON.stringify(summary));
  assert(W.nav()===map);
  assert.deepEqual(map.g[1],grid,'临时绕路污染了永久地图');
  if(id==='orchard'){
    assert(summary.shifts&&summary.off);
    people=[];
    const f=W.from(q,5.82),pk=herd[0].pk;
    W.watchWalk(pk);
    const land=f.auto.pts.at(-1);
    f.q={...land,z:D.surfZ(id,land.u,land.v)};
    // 走到后原地出现居民，再走完一次仍有人过来，不可无限改道。
    people=[{...f.q}];f.auto=null;W.faceAnimal(pk);
    assert(f.auto?.replanned&&dist(f.auto.pts.at(-1),land)>=1.78);
    f.auto=null;W.faceAnimal(pk,true);
    assert(!f.auto&&f.bankAim?.animal===pk);
    people=[];
    const after=W.from(q,5.82);W.watchWalk(pk);
    assert(dist(land,after.auto.pts.at(-1))<.001);
    assert.deepEqual(map.g[1],grid);
    summary.restored=true;
  }
  return summary;
}
for(const id of worlds)console.log(JSON.stringify(go(id)));
