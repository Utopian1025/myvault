// node scripts/test-country-boom.cjs [--dense]
// 重放地图到达的落脚点，沿实际机臂检查每帧和两帧中间的硬碰撞。
// 动态目标的拾取、站位与界面另见 test-country-traverse.cjs。
'use strict';
require('node:os').setPriority(16);
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const R=require('./inspect-traveler.cjs')(),P=require('./load-landscapes.cjs')(R.ctx);
for(const k of ['furn','isle_models','fort_city','pierPump','fort'])R.load(k);
const src=fs.readFileSync(require('node:path').join(__dirname,'../renderer/js/island.js'),'utf8').replace(/\r\n/g,'\n');
function grab(name){
  const lines=src.split('\n'),i=lines.findIndex(l=>l.startsWith('  function '+name+'(')||l.startsWith('  const '+name+' =')||l.startsWith('  const '+name+'='));
  assert(i>=0,'测试找不到函数 '+name);
  if(lines[i].startsWith('  const ')||lines[i].endsWith('}'))return lines[i];
  const j=lines.findIndex((l,k)=>k>i&&l==='  }');
  assert(j>i,'函数没有结束 '+name);return lines.slice(i,j+1).join('\n');
}
const deps='ZK3 VX PH SWH BODYC vAt vAny liftEase fpDist fpFovD portalLocal voxStart fillVox hitsVolume bodyHits surf surfTop ceilAt wallAt portalFrame orbitClearance orbitTilt blocked fpCam1 countryView countryShoulder normalEye eyeAbove'.split(' ');
const S=P.G.save.settings,C=P.COUNTRY3D,U=P.U,K=2.83/1.155;
P.COUNTRY={state:()=>null};
const core=vm.runInContext('(()=>{'+
  'const PP=window.PP,F=PP.FORT,Z=F.Z,g3=PP.g3,U=PP.U,S=()=>PP.G.save.settings;'+
  'const area=()=>F.AREA,destId=()=>id,destOpen=()=>0,homeOpen=()=>0,lvAt=()=>1,companions=PP.HOME_PETS;'+
  'let id,fp,grid;'+deps.map(grab).join('\n')+'\n'+
  'const bodyNow=BODYH,routeVox=null,voxels=()=>grid.V;'+
  'return {surf,bodyHits,vAny,wallAt,world(v,m){id=v;grid=voxStart(m,v);fillVox(grid,null)},'+
  'use(f,s){fp=f;Object.assign(f,countryView(s));},'+
  'resolve(){const a=fp._hero,ray={eye:a.eyeWorld,yaw:a.gaze?.yaw??fp.yaw,pitch:a.gaze?.pitch??fp.pitch};'+
  'if(!fp.orbit&&!S().worldHigh&&fp.camD>=.3&&fpDist()>=.5)countryShoulder(ray);return fpCam1(ray);}};})()',R.ctx);
const posts={
  7100:["farm",15.510229,35.510229,0.75,"wheat"],
  7101:["farm",13.8,29.85,0.75,"wheat"],
  7102:["farm",19.141474,26.579772,0.75,"wheat"],
  7110:["garden",13.7,24.94,0.75,"layStraw"],
  7111:["garden",19.9,28.66,0.75,"layStraw"],
  7112:["garden",13.7,25.06,0.75,"layStraw"],
  7113:["garden",19.9,25.06,0.75,"sow"],
  7114:["garden",13.7,21.46,0.75,"layStraw"],
  7115:["garden",19.9,21.46,0.75,"layStraw"],
  7117:["garden",8.77,31.87,0.75,"mixLitter"],
  7120:["orchard",20.7,29.75,0.75,"layStraw"],
  7121:["orchard",12.8,27.45,0.75,"layStraw"],
  7122:["orchard",15.734493,30.665507,0.75,"layStraw"],
  7130:["pasture",29.042993,40.980428,0.75,"lineNest"],
  7132:["pasture",16.148898,33.061189,0.75,"fleece"],
  7140:["coffee",13.2,34.8,1,"layHusk"],
  7141:["coffee",13.4,28.9,0.75,"layHusk"],
  7142:["coffee",18.8,28.3,0.75,"layHusk"]
};
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],(a[2]-b[2])/K);
let previous,model;
function start(pk,sp,D,season='summer'){
  const [id,u,v,z,verb]=posts[pk],site=C.sites(id).find(s=>s.pk===pk);
  const p=R.pet(sp),q={u,v,z,lv:1};
  const f={p,q,keys:new Set(),camD:D,last:1000,auto:null,camZ:z,vz:0};
  S.fpDist=D;S.fpFov=78;S.worldHigh=false;
  if(previous!==id+season){
    previous=id+season;
    model=P.DEST.build(id,{season,snowy:season==='winter'});
    core.world(id,model);
  }
  core.use(f,site);
  const job={k:'country',id,pk,site,verb,look:{yaw:f.yaw,pitch:f.pitch},placeYaw:f.yaw,canPutBack:true,
    t0:1000,dur:verb==='lineNest'?1480:verb==='mixLitter'?1850:1440,origin:[u,v],record:{}};
  if(verb==='sow')job.seedBed=C.seedBed(site,'corn',Math.sign(v-site.v));
  return{f,job,site,id};
}
function view(bench,progress,acting=true){
  const {f,job,id}=bench;
  f.last=job.t0+progress*job.dur;
  const pose=acting?{kind:job.verb==='sow'?'sow':['fleece','wheat'].includes(job.verb)?'harvest':'use',dur:job.dur/1000,el:progress*job.dur/1000}:undefined;
  f.work=acting?job:null;
  f._hero=R.make(f,pose,{id});
  return core.resolve();
}
function rides({keys=Object.keys(posts).map(Number),actors=['cat','chick','brownbear'],distances=[4.28,7,14],seasons=['summer'],count=61}={}){
 let clips=[],hops=[],jumps=[],stat={frames:0,rays:0},bySite={};
 const block=x=>core.bodyHits(x[0],x[1],x[2]-.113,.236);
 for(const season of seasons)for(const pk of keys){
   const rec=bySite[pk]??={peak:0,drop:0,hits:0,faults:0};
   for(const sp of actors)for(const D of distances){
    const b=start(pk,sp,D,season);
    const verb=b.job.verb;
    b.job.placeYaw=verb==='wheat'||verb==='fleece'?null:b.f.yaw;
    b.job.dur=verb==='wheat'?1720:verb==='fleece'?1480:b.job.dur;
    let prev=null,worst=0,bad=0,maxAt=null,hit=0,drop=0;
    for(let i=-1;i<=count+1;i++){
      const c=view(b,i/count,i>=0&&i<=count);
      stat.frames++;
      if(!c.third){drop++;if(!bad++)hops.push([pk,sp,D,season,i]);}
      if(c.third&&block(c.eye)){if(!hit++)clips.push([pk,sp,D,season,i,'on']);}
      if(prev&&prev.third&&c.third){
        const d=distance(c.eye,prev.eye),delta=d/D;
        if(delta>worst){worst=delta;maxAt=[+delta.toFixed(3),i,+prev.third.toFixed(2),+c.third.toFixed(2)];}
        for(const t of [.25,.5,.75]){
          stat.rays++;const p=c.eye.map((x,j)=>x+t*(prev.eye[j]-x));
          if(block(p)&&!hit++)clips.push([pk,sp,D,season,i,'along']);
        }
      }
      prev=c;
    }
    if(worst>.159)jumps.push([pk,sp,D,season,...maxAt]);
    if(worst>rec.peak){
      rec.peak=worst;rec.worst=[sp,D,season,...maxAt];
    }
    rec.hits+=hit;rec.drop+=drop;rec.faults+=Number(worst>.159);
   }
   console.log(pk,'drop',rec.drop,'clip',rec.hits,'gaps',rec.faults,'peak',rec.worst?.join('/'));
 }
 console.log(JSON.stringify({stat,clip:clips.length,drop:hops.length,cut:jumps.length,clips:clips.slice(0,28),hops:hops.slice(0,28),jumps:jumps.slice(0,28)}));
 assert.equal(clips.length+hops.length+jumps.length,0,'跟随视角擦过硬物、切回眼位或突然跳动');
}
rides({distances:process.argv.includes('--dense')?[4,4.28,5,6,7,7.2,7.35,7.45,7.5,7.65,7.8,8,9,11,14]:[4.28,7,7.5,14]});
