// node scripts/test-tide-soft-step.cjs out [all|home,brook] [cat,polarbear,parrot,lion|all] [60]
// 连续走完廊口、升降台、车门前的收肩段。与顶点近裁检查分开，专门测一帧内的可见度跳变。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
require('node:os').setPriority(16);
const {P,M,pet,load}=require('./shared-pose-fixture.cjs')();
for(const file of ['airways','tideway','tideStop','tideCar','tideRide','tideView'])load(file);
const {TIDEWAY:T,TIDE_RIDE:R,TIDE_VIEW:V,TIDE_CAR:C}=P;
const [out,keys='all',animals='cat,polarbear,parrot,lion',fps='60']=process.argv.slice(2);
const species=animals==='all'?Object.keys(P.FOLK_RIG.wear):animals.split(',');
const output=[],rate=+fps,dt=1/rate;
fs.mkdirSync(out,{recursive:true});
for(const key of keys==='all'?T.stops.map(s=>s.key):keys.split(',')){
  const st=T.stop(key);
  for(const actor of species){
    const f=R.start(st),p=pet(actor);
    Object.assign(f,{view:'chase',pitch:-.082});p.action='fp';
    const row={key,actor,rate,poses:0,visible:0,soft:0,half:0,delta:0,peaks:[]};
    let last=null,done=false;
    for(let i=0;i<rate*68;i++){
      if(f.phase==='run'||R.inside(f)){done=true;break;}
      R.step(f,dt);
      const foot=R.frame(f),pose=C.pose(p,{...foot,t:f.time,yaw:f.yaw,pitch:f.pitch,speed:f.speed,distance:f.distance});
      const cam=V.lens(f,pose,foot,1.32);
      if(!Number.isFinite(cam.third))throw Error('未知的机位距离');
      const h=cam.third;
      const opacity=h<=.136||cam.inShoulder?0:h>=2.43?1:1-V.passenger(new M.Mesh(),pose,foot.base,cam,()=>true,false);
      if(opacity>.001)row.visible++;
      if(opacity>.001&&opacity<.999)row.soft++;
      if(opacity>.25&&opacity<.75)row.half++;
      if(last){
        const delta=Math.abs(last.opacity-opacity);
        if(delta>row.delta)row.delta=delta;
        if(delta>.18)row.peaks.push({t:f.time,phase:f.phase,y:f.y,delta,from:last.h,h,first:last.opacity,opacity});
      }
      last={h,opacity};
      row.poses++;
    }
    assert(done&&row.visible&&row.soft,'未覆盖动作或进站过程 '+key+' '+actor);
    output.push(row);
    fs.writeFileSync(path.join(out,'steps.json'),JSON.stringify(output,(k,v)=>typeof v==='number'?+v.toFixed(5):v,2));
    console.log(key,actor,row.poses,row.soft,row.peaks.length,row.delta.toFixed(3));
  }
}
