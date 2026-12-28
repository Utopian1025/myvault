// 测真正烘焙网格与人物脚下碰撞。每一站都从大门以及前一站出发，夏冬各一遍。
'use strict';
const assert=require('node:assert/strict');
const {P,load,context}=require('./isolated-castle.cjs')();
require('./load-landscapes.cjs')(context);
for(const n of ['coffee3d','fishdex','aqua3d','angling'])load('js/'+n);
load('art/walkableRooms');load('js/homeGrid');
load('js/island',s=>s.replace('  function voxels() {','  function voxels() { if(vox)return vox;').replace('  PP.isle = {','  PP.fieldQA={start(id,m){S().dest=id;const b=voxStart(m,id);fillVox(b,null);vox=b.V;navC=null;navB=null;fp={q:{lv:1},keys:new Set(),p:{}};return nav();},navFree,navPath,navLos,navH,blocked,waterAt,get fp(){return fp}}; PP.isle = {'));
const D=P.DEST,T=P.fieldQA,F=P.FIELDWORK;
const issues=[],data=[];let paths=0;
for(const season of (process.argv[2]||'summer,winter').split(',')){
  for(const id of Object.keys(F.book)){
    const o={season,snow:season==='winter',furn:[],finishes:{},deco:[]};
    const world=D.build(id,o),sites=F.sites(id),sp=D.spawn(id),home=[sp.u,sp.v],to=q=>[q.x,q.y];
    const G=new P.g3.Mesh(),s=(x,y)=>D.surfZ(id,x,y);
    P.FIELD_ART.build(G,id,s,o);
    const sceneN=G.p.length/9;
    assert.ok(sceneN>0&&G.p.every(Number.isFinite)&&G.n.every(Number.isFinite)&&G.c.every(Number.isFinite),id+' invalid mesh');
    for(const item of sites)assert.ok(world.m.some(v=>Math.floor(v/32)===item.pk),'missing '+item.nm);
    T.start(id,world);
    let longest=0;
    const marks=sites.map(to);
    for(const site of sites){
      const [x,y]=to(site),z=T.navH(1,x,y),why=[];
      // 身体落点和通往物件的整段射线要避开居民活动圈。不能靠遮挡时穿透动物强制拾取。
      for(const animal of D.wildPositions(id)){
        const dx=x-site.u,dy=y-site.v,au=animal.u-site.u,av=animal.v-site.v;
        const t=Math.max(0,Math.min(1,(au*dx+av*dy)/(dx*dx+dy*dy||1)));
        if(Math.hypot(au-t*dx,av-t*dy)<1.46+Math.max(.72,animal.height*.278)+.739)why.push('den '+animal.species);
      }
      if(!T.navFree(1,x,y)||T.blocked(x,y,z,7.8))why.push('feet');
      if(Math.abs(z-s(x,y))>1.1)why.push('z');
      for(const from of [home,...marks]){
        if(x===from[0]&&y===from[1])continue;
        const route=T.navPath(1,from,[x,y]),end=route?.at(-1)||[NaN,NaN];
        if(!(Math.hypot(end[0]-x,end[1]-y)<.54))why.push('route '+from);
        else longest=Math.max(longest,route.length);
        paths++;
      }
      if(why.length)issues.push({id,season,at:site.nm,x,y,z,why});
    }
    data.push({id,season,tri:sceneN,total:world.p.length/9,longest});
    console.log(id,season,sceneN,world.p.length/9,'errors',issues.filter(v=>v.id===id));
  }
}
console.log(JSON.stringify({paths,issues,max:Math.max(...data.map(s=>s.tri))}));
assert.deepEqual(issues,[]);
