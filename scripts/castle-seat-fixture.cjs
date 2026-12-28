// 城堡坐卧的实景与相机测试共用同一套家具和主角装配。
'use strict';
const assert=require('node:assert/strict');
const R=require('./inspect-traveler.cjs')(),{P}=R,castle=require('./isolated-castle.cjs')();
castle.load('js/coffee3d');
const C=castle.P,F=C.FORT,M=C.g3.MAT;
const opt=k=>process.argv.find(x=>x.startsWith('--'+k+'='))?.split('=')[1];
const names=process.argv.includes('--all')?Object.keys(P.FOLK_RIG.wear):
  (opt('species')||'cat,chick,hippo,lion,albatross,bat,polarbear,octopus').split(',');
const ids=opt('ids')?.split(',').map(Number);
const stations=F.FIX.filter(f=>(f.sleeper||f.spot||f.do==='bath')&&(!ids||ids.includes(f.id)));
// 初始客厅的摇椅会随布置增减，读真实布局中的拾取编号和朝向。
const U=C.FURN;
for(const [i,it] of castle.econ.layout.entries()){
  const id=U.PICK0+i;
  if(it.f!=='rocker0'||ids&&!ids.includes(id))continue;
  const d=U.D[it.f],room=it.room||'living',lv=F.roomLv(room),frame=F.frameOf(room);
  const seat=U.seat(it),ground=F.toW(frame,...U.front(it,null,castle.econ.layout)),[u,v]=F.toW(frame,seat.u,seat.v);
  stations.push({id,it,room,lv,at:ground,do:d.use,label:d.name,
    spot:{u,v,dz:seat.z,yaw:((it.r||0)+1)*Math.PI/2+(frame?.rot||0)}});
}
P.econ.E=()=>castle.econ;
P.FORT=F;
P.CIV=C.CIV||{st:()=>({water:40,reserve:40})};
const clean=v=>JSON.stringify(v,(k,t)=>typeof t==='number'?Math.round(t*1e5)/1e5:t);
function placement(f){
  const {id,lv,at,spot,sleeper}=f,base=F.Z[lv];
  const pr={id,at:[at[0],at[1],lv],do:f.do,label:f.label,room:f.room};
  if(f.it)Object.assign(pr,{it:f.it,f:f.it.f});
  for(const k of ['activity','target','chairs'])if(f[k])pr[k]=f[k];
  if(f.do==='bath'&&f.ob[0][0]==='c')pr.basin={u:f.ob[0][1],v:f.ob[0][2],z:base+2.066};
  if(sleeper)pr.sleeper={...sleeper,z:base+sleeper.dz};
  if(spot){
    const {u,v,dz,yaw}=spot;
    pr.spot={u,v,z:base+dz,yaw:yaw==null?Math.atan2(at[1]-v,at[0]-u):yaw+(f.F?.rot||0)};
  }
  return pr;
}
const species=new Map();
function render(pr,sp,pose){
  const {part,t,yaw,turn=0,pitch=0}=pose;
  if(!species.has(sp))species.set(sp,R.pet(sp));
  const p=species.get(sp),[u,v,lv]=pr.at,z=pr.floor;
  p.d.id='tester';p.action='fp';p.anim='idle';p.n={energy:3,thirst:2,fun:19};
  P.G.pets=[p];
  const fp={p,q:{u,v,z,lv},yaw,pitch:-.31,keys:new Set()};
  if(part!=='stand'){
    P.HEARTH.start(fp,{k:'prop',pr},{yaw,pitch:fp.pitch,eye:[u,v,z+4.3]});
    const h=fp.hearth;
    assert(h?.seat&&h.chair||h?.bath&&h.basin,'没有进入座位 '+pr.id);
    h.time=t;
    if(h.bath){
      if(part==='enter'){h.t=1+t;h.state='rub';h.time=t*1.03/.67;h.wet=h.time>=.751;}
      else if(part==='seat'){h.t=3+t;h.state='soap';h.wet=true;}
      else if(part==='wring'){h.t=5+t;h.state='wring';h.wet=true;}
      else{h.t=6+t;h.state='finish';h.wet=true;h.time=t*.51/.63;}
    }else if(part==='enter'||part==='seat')h.t=t;
    else if(part==='lie'||part==='rest'){h.t=2+t;h.state='lie';}
    else if(part==='wake'){h.t=6+t;h.state='wake';h.reclined=1;}
    else if(part==='rise'){h.t=8+t;h.state='rise';h.opened=false;}
    fp.yaw+=turn;fp.pitch+=pitch;
  }
  const actor=R.make(fp,{t:1.66+t},{snap:true});
  const mesh=process.argv.includes('--pair')&&part==='seat'&&!turn?R.pair(actor,false):R.draw(actor,false,false);
  return {actor,mesh,fp};
}
module.exports={R,P,F,M,castle,names,stations,opt,clean,placement,render};
