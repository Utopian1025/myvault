// 地图引路到动物附近，实际到站后开始水平环看。在每个物种前分别数过陡、贴墙和缩入双眼的帧。
// node scripts/test-watch-ring.cjs 输出目录 [all|sea,forest] [cat] [--audit] [--before=island.js]
'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),path=require('node:path');
const [folder,list='all',who='cat',...args]=process.argv.slice(2),before=args.find(s=>s.startsWith('--before='))?.slice(9);
require('node:os').setPriority(16);
fs.mkdirSync(folder,{recursive:true});
const {P,load,context}=require('./isolated-castle.cjs')();
require('./load-landscapes.cjs')(context);
for(const name of ['coffee3d','fishdex','aqua3d','angling'])load('js/'+name);
load('art/walkableRooms');load('js/homeGrid');load('js/bankGuide');
const rig=require('./shared-pose-fixture.cjs')();
P.PROTAGONIST=rig.A;P.HOME_PETS=rig.P.HOME_PETS;P.SPECIES=rig.P.SPECIES;
P.ui={toast(){}};
load('js/island',src=>(before?fs.readFileSync(before,'utf8'):src).replace('  PP.isle = {',`  PP.watchRing={
  prepare(id,mesh){
    S().dest=id;
    const b=voxStart(mesh,id);fillVox(b,null);vox=routeVox=b.V;navC=navB=null;
    fp={q:{lv:1},keys:new Set(),p:{}};nav();
  },
  place(from,p,pk){
    Object.assign(S(),{fpDist:0,worldHigh:false,reduceMotion:true});
    fp={p,q:{...from,z:PP.DEST.surfZ(destId(),from.u,from.v),lv:1},keys:new Set(),camD:0,last:1};
    watchWalk(pk);
    let path=0;
    if(fp.auto?.animal===pk){
      let p=fp.q;
      for(const q of fp.auto.pts){path+=Math.hypot(q.u-p.u,q.v-p.v);p=q;}
      const {u,v}=p,base=PP.DEST.surfZ(destId(),u,v),g=surf(u,v,base+stepAt(u,v));
      fp.q={u,v,z:Number.isFinite(g.z)?g.z:base,lv:1};fp.auto=null;faceAnimal(pk);
    }
    if(!fp.bankAim)throw Error('观察点没有到达 '+destId()+' '+pk);
    const a=fp.bankAim;
    fp.camD=S().fpDist=U.clamp(Math.hypot(fp.q.u-a.x,fp.q.v-a.y),4,7);
    fp.bankAim=null;
    return {fp,path};
  },
  take(hero,yaw){
    fp.orbit={yaw,pitch:.036};fp._hero=hero;hero.lookInput=fp.pitch;
    fp.last+=1000/30;fp._cam=null;
    const c=fpCam(),e=c.eye;
    return {eye:e,dist:c.third,angle:c.pitch,hit:bodyHits(e[0],e[1],e[2]-.113,.236)};
  }
}; PP.isle = {`));
const W=P.watchRing,D=P.DEST;
const rows=[],issues=[];
const sum=k=>rows.reduce((s,r)=>s+r[k],0),size=144;
const length=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],(a[2]-b[2])*1.155/2.83);
const save=()=>fs.writeFileSync(path.join(folder,'ring.json'),JSON.stringify(rows,null,2));
for(const id of list==='all'?D.LIST:list.split(',')){
  W.prepare(id,D.build(id,{season:'summer',snow:false,furn:[],finishes:{},deco:[]}));
  const p=rig.pet(who),animals=D.wildPositions(id);
  let last=D.spawn(id);
  for(const a of animals)for(const mode of (args.includes('--angles')?['gate','after','field']:['gate'])){
    const field=id==='sea'?{u:38.302,v:24.711}:null;
    const from=mode==='gate'?D.spawn(id):mode==='after'?last:field;
    if(!Number.isFinite(from?.u+from?.v))continue;
    const {fp:f,path}=W.place(from,p,a.pk);
    if(mode==='after')last={...f.q};
    const hero=rig.step(who,'idle',.3,.51,{p,q:f.q,yaw:f.yaw,pitch:f.pitch},{id}).a;
    const row={id,mode,kind:a.species,who,point:[f.q.u,f.q.v,f.q.z],path,expected:f.camD,
      yaw:f.yaw,pitch:f.pitch,blocked:0,eyes:0,top:0,jump:0,steep:0,n:0,close:0,y:0};
    let prev;
    for(let k=-size;k<=size;k++){
      const yaw=f.yaw-Math.PI+Math.PI*k/size;
      const c=W.take(hero,yaw),dx=prev?length(c.eye,prev.eye):0;
      if(dx>row.jump){row.jump=dx;row.y=yaw;}
      row.blocked+=+c.hit;row.eyes+=+!c.dist;row.close+=+(c.dist<f.camD*.7);row.top=Math.max(row.top,-c.angle);
      row.steep+=+(c.angle< -1.153);
      row.n++;prev=c;
    }
    console.log(id,mode,a.species,f.q.u.toFixed(2),f.q.v.toFixed(2),path.toFixed(2),row.blocked,row.eyes,row.steep,row.close,row.jump.toFixed(3));
    rows.push(row);
    if(row.blocked+row.eyes||row.jump>.58)issues.push(id+' '+a.species);
    save();
  }
}
console.log(JSON.stringify({cases:rows.length,frames:sum('n'),steep:sum('steep'),close:sum('close'),length:sum('path'),worst:Math.max(...rows.map(o=>o.jump)),issues}));
if(!args.includes('--audit')){assert(rows.length);assert.deepEqual(issues,[]);}
