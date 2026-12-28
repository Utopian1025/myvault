// node scripts/test-country-aim.cjs <证据目录> [all|cat,chick,tiger] [--winter] [--dense]
// 采摘先看果实、后看筐，取蜜/取奶/梳毛看手。相机必须在双眼，第三视角不挪位。
// 与 test-country-framing 的常规携带、test-country-lift 的几何接触、真实进站三者分开。
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict');
const R=require('./inspect-traveler.cjs')(),P=require('./load-landscapes.cjs')(R.ctx),C=P.COUNTRY3D;
const src=fs.readFileSync(path.join(__dirname,'../renderer/js/island.js'),'utf8');
const read=name=>{
  const a=src.indexOf('  function '+name+'('),b=src.indexOf('\n  }',a);assert(a>0&&b>a);return src.slice(a,b+4);
};
let place;
const ctx=vm.createContext({PP:P,destId:()=>place,fp:null,U:{clamp:(x,a,b)=>Math.max(a,Math.min(b,x))}});
const ease=src.match(/const liftEase=[^;]+;/)[0];
const [view,frame]=vm.runInContext(ease+'\n'+['countryView','eyeAbove','normalEye','countryFrame'].map(read).join('\n')+'\n;[countryView,countryFrame]',ctx);
const jobs=[
 ['pasture',7132,16.148898,33.061189,'fleece',2.78],
 ['orchard',7120,20.7,29.75,'fruit',3.12],
 ['orchard',7121,12.8,27.45,'fruit',3.12],
 ['orchard',7122,15.734493,30.665507,'fruit',3.12],
 ['pasture',7130,29.042993,40.980428,'nest',3.91],
 ['garden',7110,13.7,24.94,'pick',2.63,'sunflower'],
 ['garden',7113,19.9,25.06,'pick',2.39,'corn'],
 ['garden',7113,19.9,25.06,'pick',2.39,'melon'],
 ['garden',7110,13.7,24.94,'pick',2.39,'carrot'],
 ['farm',7100,15.510229,35.510229,'wheat',2.33],
 ['farm',7101,13.8,29.85,'wheat',2.33],
 ['farm',7102,19.141474,26.579772,'wheat',2.33],
 ['farm',7100,15.510229,35.510229,'bundle',2.27,'bundle'],
 ['pasture',7131,21.249875,30.076085,'feed',2.38,'feed'],
 ['orchard',7123,34.882736,33.617264,'hive',2.53],
 ['pasture',7131,21.249875,30.076085,'milk',2.67]
];
const out=process.argv[2],sel=process.argv[3]||'cat,chick,polarbear';
const species=sel==='all'?Object.keys(P.SPECIES):sel.split(',');
const season=process.argv.includes('--winter')?'winter':'summer',dense=process.argv.includes('--dense');
const views=[[652,802,50],[802,802,78],[1235,802,50],[553,802,50]];
const stats={season,species,poses:0,views:0,checks:0,problems:0,by:{},maxSpeed:0};
const n=x=>+x.toFixed(5);
for(const [id,pk,u,v,verb,dur,crop]of jobs){
 place=id;
 const key=crop||String(pk),site=C.sites(id).find(s=>s.pk===pk);
 const state={crop,wet:true,stage:verb==='feed'?1:verb==='bundle'?0:3,stubble:verb==='bundle'};
 const record={farm:Array.from({length:6},()=>state)};
 const row=stats.by[key]={miss:{},edge:9,rate:0};
 P.COUNTRY={state:()=>state};
 for(const sp of species){
  const p=R.pet(sp);p.action='fp';
  const service=C.handStand(site,verb,p),q={u:service?.u??u,v:service?.v??v,z:.75,lv:1};
  const f=ctx.fp={p,q,keys:new Set(),planted:true,camD:0};
  const look=service||view(site);f.yaw=look.yaw;f.pitch=look.pitch;
  const gather=service?null:C.harvestPoint(site,state,q,season);
  f.work={k:'country',id,pk,site,verb,t0:0,dur,record,look,service,gather,origin:[q.u,q.v]};
  if(look.highCrop)f.work.pickBed={...view(site,true),startPitch:f.pitch,startYaw:f.yaw};
  const frames=dense?Math.ceil(60*dur):67;
  let old;
  for(let i=0;i<frames;i++){
   const t=(i+.21)/frames;f.last=t*dur;
   const a=R.make(f,{kind:verb==='milk'||verb==='feed'?'use':'harvest',dur,el:f.last},{id});
   ++stats.poses;
   const fail=(tag,info)=>{
    if(!row.miss[tag])row.miss[tag]={sp,t:n(t),...info,count:0};
    row.miss[tag].count++;stats.problems++;
   };
   const eye=a.eyeWorld,base={eye,yaw:a.gaze?.yaw??f.yaw,pitch:a.gaze?.pitch??f.pitch};
   const third={...base,third:5,fov:1.31};
   frame(third,a,1);assert.deepEqual(third,{...base,third:5,fov:1.31});
   for(const [w,h,angle]of views){
    const cam={...base,fov:angle*Math.PI/180};frame(cam,a,w/h);
    assert.equal(cam.eye,eye);++stats.views;
    assert(cam.fov>=angle*Math.PI/180-1e-6&&cam.fov<2.1);
    if(w===802){
     const speed=!old?0:Math.hypot(cam.pitch-old.pitch,Math.atan2(Math.sin(cam.yaw-old.yaw),Math.cos(cam.yaw-old.yaw)))*frames/dur*180/Math.PI;
     if(speed>row.rate){row.rate=n(speed);row.turn=[sp,n(t),n(cam.pitch),n(cam.yaw)];}
     stats.maxSpeed=Math.max(stats.maxSpeed,speed);
     old=cam;
    }
    const check=(tag,p)=>{
     const pt=R.project(a,p,w,h,cam.fov,cam);
     ++stats.checks;
     row.edge=Math.min(row.edge,n(Math.min(pt.u,1-pt.u,pt.v,1-pt.v)));
     if(!pt.seen)fail(tag,{w,p:[n(pt.u),n(pt.v),n(pt.d)]});
    };
    const items=a.objects;
    if(gather){
      const second=verb==='nest'&&t>=.5,U=verb==='nest'?(t-.049-(second?.451:0))/.451:verb==='feed'?1-t:t;
      const [x,y,z]=gather.spots[second?1:0];
      if(U>=.22&&U<.312)check('goal',[site.u+x,site.v+y,P.DEST.surfZ(id,site.u,site.v)+z]);
      if(U>=.312&&U<=.816){
       const fruit=items.findLast(o=>o.key==='egg'||o.key==='carrot'||o.key.startsWith('crop/')||
         ['apple','pear','peach','wheat','strawBunch','feed'].includes(o.key));
       if(!fruit)fail('missing',{});else check('fruit',P.EQUIPMENT.world(a.frame,fruit.at));
      }
      if(gather.feed&&t>=.696&&t<=.862)check('landing',P.EQUIPMENT.world(a.frame,items.find(o=>o.key==='feed').at));
      if(U<.698||U>.816)continue;
    }else if(t<.21||t>.823)continue;
    for(let j=0;j<2;j++)check(j?'right':'left',P.EQUIPMENT.world(a.frame,a.frame.fore[j]));
   }
  }
 }
}
if(out){fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'aim.json'),JSON.stringify(stats,null,2));}
console.log(JSON.stringify(stats,null,2));
assert(!stats.problems,'第一人称的器具、落料或握心出框');
assert(stats.maxSpeed<360,'追视转速过大');
