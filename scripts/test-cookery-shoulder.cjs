// node scripts/test-cookery-shoulder.cjs [输出目录] [all|cat,chick,…]
// 只读当前人物、厨具和岛屿相机。所有角度均由正式 fpCam 求得，测试仅投影和计量。
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const F=require('./inspect-traveler.cjs')(),castle=require('./isolated-castle.cjs')();
const {P,pet,make}=F;P.FORT=castle.P.FORT;
// 测试沙箱不写入玩家档案。
P.save={soon(){}};
F.load('cookery');F.load('cookery3d');
const C=P.COOKERY,{local}=P.EQUIPMENT,{sub}=P.FOLK_RIG.math;
const [out='',names='all']=process.argv.slice(2),species=names==='all'?Object.keys(P.SPECIES):names.split(',');
if(names==='all')assert.equal(species.length,45);
const K=2.83/1.155,rad=Math.PI/180;
const recipe=C.recipe("carrotsoup");
function scene(p,k,n=0,opt={}){
 const at=C.station(p,"carrotsoup");
 const q={u:at.u,v:at.v,z:.25,lv:at.lv};
 const t=n,clock=(opt.t??(k==='unfold'?0:2.7))+t;
 const h={kind:'cook',at:[q.u,q.v,q.z],face:at.face,yaw:at.face,pitch:-.4,scale:at.scale,t:clock,time:t,recipe:opt.food||recipe,state:k,still:!!opt.still};
 h.tools=C.pose(h);
 p.action="fp";const fp={p,q,hearth:h,yaw:at.face,pitch:opt.pitch??-.4,keys:new Set()};
 const a=make(fp,{t:clock},{snap:true}),f=a.frame;
 const T=h.tools,style=f.rig.style;
 const rim=local(f,T.rim),dish=local(f,T.dish),tip=local(f,T.tip);
 return {a,f,T,h,fp,style,rim,dish,tip};
}

for(const mod of ['js/coffee3d','js/atelier','art/meshes/castleThermoscope','js/thermoscope'])castle.load(mod);
const model=castle.P.FORT.build({furn:castle.econ.layout,livePots:true,season:'summer',deco:[],snow:false});
castle.P.EQUIPMENT=P.EQUIPMENT;castle.P.PROTAGONIST=P.PROTAGONIST;castle.P.SPECIES=P.SPECIES;castle.P.HOME_PETS=P.HOME_PETS;
castle.load('js/island',s=>s.replace('  PP.isle = {',`  PP.qaCam={
 ready(m){const g=voxStart(m,null);fillVox(g,null);routeVox=vox=g.V;},
 run(input,a,dist,w=686,h=687,high=false,reduce=false){
   fp=input;
   Object.assign(S(),{fpDist:dist,worldHigh:high,reduceMotion:reduce});
   fp._hero=a;a.lookInput=fp.pitch;fp._camT=fp._cam=null;
   fp.camD=dist;fp.last??=1000;
   L={vw:w,vh:h};
   return fpCam();
 },
 solid(e){return bodyHits(e[0],e[1],e[2]-.113,.236)||wallAt(...e)||surfTop(...e)+.75>e[2]||ceilAt(e[0],e[1],1)-.54<e[2];}
}; PP.isle = {`));
const QA=castle.P.qaCam;QA.ready(model);
function hit(m,eye,point){
 const p=m.p,dx=point[0]-eye[0],dy=point[1]-eye[1],dz=point[2]-eye[2];
 let floor=1;
 for(let i=0;i<p.length;i+=9){
  const a=p[i],b=p[i+1],c=p[i+2];
  const ux=p[i+3]-a,uy=p[i+4]-b,uz=p[i+5]-c;
  const vx=p[i+6]-a,vy=p[i+7]-b,vz=p[i+8]-c;
  const px=dy*vz-dz*vy,py=dz*vx-dx*vz,pz=dx*vy-dy*vx;
  const det=px*ux+py*uy+pz*uz;
  if(Math.abs(det)<1e-8)continue;
  const x=eye[0]-a,y=eye[1]-b,z=eye[2]-c;
  const u=(px*x+py*y+pz*z)/det;
  if(u<0||u>1)continue;
  const qx=y*uz-z*uy,qy=z*ux-x*uz,qz=x*uy-y*ux;
  const v=(qx*dx+qy*dy+qz*dz)/det;
  if(v<0||u+v>1)continue;
  const depth=(vx*qx+vy*qy+vz*qz)/det;
  if(depth>.001&&depth<floor)floor=depth;
 }
 return floor;
}
function localToWorld(f,point){
 const c=Math.cos(f.yaw)/K,s=Math.sin(f.yaw)/K,[x,y,z]=point;
 return [f.origin[0]+c*x-s*y,f.origin[1]+s*x+c*y,f.origin[2]+z];
}
function solid(shot){
 const m=new P.g3.Mesh();
 assert(P.PROTAGONIST.draw(m,shot.fp.p,shot.a,false)&&m.p.length>6000);
 return m;
}
const totals={species:species.length,placements:0,solid:0,poses:0,angles:0,blocked:0,nearest:1,heads:0,manual:0,steps:0,narrow:0,narrowSide:0,narrowTip:0,releases:0,extreme:0,startGap:0,abortTurn:0,abortSpeed:0,
 side:0,tip:0,speed:0,turn:0,worst:'',hidden:[],problems:[]};
const bread=C.recipe('milkbread');
for(const sp of species){
 const p=pet(sp);
 function camera(shot,d=7,orbit=null){
   shot.fp.orbit=orbit;
   const c=QA.run(shot.fp,shot.a,d);
   if(QA.solid(c.eye)){totals.solid++;totals.problems.push([sp,d,c.eye]);}
   if(!orbit&&d>3&&!c.kitchen)totals.problems.push(['no camera',sp,d]);
   totals.placements++;
   return c;
 }
 const short=scene(p,'prep',.5);
 for(const d of [4,4.838,6,7,10,14]){
   const c=camera(short,d);
   const q=local(short.f,c.eye);
   if(!(c.third>1&&q[0]<0&&q[0]>-.51&&q[1]>4&&q[2]>6.48))totals.problems.push([sp,d,q]);
 }
 for(const [k,t]of [['prep',.51],['pour',.755],['pour',1.17],['stir',.835],['stir',1.614],['oven',.84],['serve',.27],['plate',.959]]){
   const shot=scene(p,k,t,{food:bread});
   const c=camera(shot,4.838),m=solid(shot),s=shot.T.scale;
   const aim=localToWorld(shot.f,[shot.rim[0],0,shot.rim[2]+.039+shot.T.cover*.371]);
   const rays=[aim];
   for(let j=0;j<4;j++)rays.push(localToWorld(shot.f,[shot.rim[0]+.348*Math.cos(j*Math.PI/2),.348*Math.sin(j*Math.PI/2),shot.rim[2]+.056+.299*shot.T.cover]));
   for(const pt of rays){
     const d=hit(m,c.eye,pt);totals.angles++;
     if(d<1){totals.blocked++;totals.nearest=Math.min(d,totals.nearest);totals.hidden.push([sp,k,t,d]);}
   }
   // 整副身躯的上部，含角、耳、帽和抬高的手，要求不被方形画幅切掉。
   const W=Math.tan(c.fov*.5),cx=Math.cos(c.yaw),cy=Math.sin(c.yaw),a=Math.cos(c.pitch),b=Math.sin(c.pitch);
   let side=0,tip=0;
   for(let j=0;j<m.p.length;j+=3){
     if(m.p[j+2]-shot.f.origin[2]<4*s)continue;
     const x=(m.p[j]-c.eye[0])*K,y=(m.p[j+1]-c.eye[1])*K,z=m.p[j+2]-c.eye[2];
     const fw=x*cx+y*cy,depth=(fw*a+z*b)*W;
     side=Math.max(side,Math.abs(y*cx-x*cy)/depth);
     tip=Math.max(tip,(z*a-fw*b)/depth);
   }
   if(Math.max(side,tip)>1)totals.heads++;
   totals.side=Math.max(totals.side,side);totals.tip=Math.max(totals.tip,tip);
   for(const width of [600,450]){
     const portrait=QA.run(shot.fp,shot.a,4.838,width,800);
     assert(portrait.third&&portrait.kitchen&&!QA.solid(portrait.eye),'竖向跟随视角退入墙内');
     const zoom=Math.tan(portrait.fov*.5);
     const x=Math.cos(portrait.yaw),y=Math.sin(portrait.yaw),h=Math.cos(portrait.pitch),v=Math.sin(portrait.pitch);
     let edge=0,ear=0;
     for(let j=0;j<m.p.length;j+=3){
       if(m.p[j+2]-shot.f.origin[2]<4*s)continue;
       const u=(m.p[j]-portrait.eye[0])*K,q=(m.p[j+1]-portrait.eye[1])*K,z=m.p[j+2]-portrait.eye[2];
       const fw=u*x+q*y,D=(fw*h+z*v)*zoom;
       edge=Math.max(edge,Math.abs(q*x-u*y)/D*800/width);
       ear=Math.max(ear,(z*h-fw*v)/D);
     }
     if(Math.max(edge,ear)>1)totals.heads++;
     totals.narrowSide=Math.max(totals.narrowSide,edge);
     totals.narrowTip=Math.max(totals.narrowTip,ear);
     totals.narrow++;
   }
   totals.poses++;
 }
 for(const delta of [-1.26,1.209]){
   const c=camera(short,4.838,{yaw:short.fp.yaw+delta,pitch:-.31});
   assert(!c.kitchen,'手动镜头被覆盖');totals.manual++;
 }
}
for(const sp of species.filter(q=>['chick','cat','polarbear','frog','antelope','octopus','shark'].includes(q))){
 const p=pet(sp);
 for(const d of [4,7,14])for(const k of ['unfold','finish']){
  let last;
  for(let i=0;i<=54;i++){
   const t=C.duration[k]*i/54,shot=scene(p,k,t);
   const c=QA.run(shot.fp,shot.a,d);
   if(QA.solid(c.eye)){totals.solid++;totals.problems.push([sp,k,d,t,c.eye]);}
   if(last){
     const dt=C.duration[k]/54;
     const v=Math.hypot(c.eye[0]-last.eye[0],c.eye[1]-last.eye[1],(c.eye[2]-last.eye[2])/K)/dt;
     const arc=Math.hypot(c.yaw-last.yaw,c.pitch-last.pitch)/dt/rad;
     totals.speed=Math.max(totals.speed,v);
     if(arc>totals.turn){totals.worst=[sp,d,k,t];totals.turn=arc;}
   }
   last=c;totals.steps++;
  }
 }
}

// 提前按 Esc 或材料发生变化也走同一收镜路径。真正调用 stop 后逐个时刻重建角色。
P.ui={toast:s=>{throw Error(s);}};
P.LIFE.canCook=id=>Object.hasOwn(P.LIFE.DISH,id);
function abort(p,dist,pitch,state,time){
 p.action='fp';
 const site=C.station(p,'carrotsoup');
 const fp={p,q:{u:site.u,v:site.v,z:.25,lv:site.lv},yaw:site.face,pitch,keys:new Set()};
 C.arrive(fp,site,()=>true);
 for(let i=0;i<45&&fp.cookApproach;i++){
   const last=fp.pitch;
   C.stride(fp,1/30,()=>false,false);
   assert(Math.abs(fp.pitch-last)<=2.6/30+.002,'进炉台时突然俯冲');
 }
 const h=fp.hearth;
 assert(h?.kind==='cook'&&h.pitch===fp.pitch&&fp.pitch>=-.511&&fp.pitch<=-.263,'到位后应朝向炉台');
 const extreme=Math.abs(pitch)>1;
 if(extreme)totals.extreme++;
 for(let i=0;i<390&&fp.hearth;i++){
   if(h.state===state&&h.time>=time)break;
   if(h.state!==state&&['prep','tend','serve'].includes(h.state))P.HEARTH.press(fp);
   P.HEARTH.step(fp,1/30);
 }
 assert(fp.hearth&&h.state===state&&h.time>=time);
 const during=make(fp,{t:h.t,dt:1/30},{snap:true});
 assert(during.cooking);
 let prev=QA.run(fp,during,dist);
 assert(fp._cookView,'缺失厨房的最后一帧');
 P.HEARTH.stop(fp);
 assert(!fp.hearth);
 for(let j=0;j<=27;j++){
   fp.last=1000+j*1000/30;
   const actor=make(fp,{t:h.t+j/30,dt:1/30},{snap:true});
   assert(!actor.cooking&&!actor.frame.rig.cook);
   const cam=QA.run(fp,actor,dist);
   if(cam.third&&QA.solid(cam.eye)){totals.solid++;totals.problems.push([p.d.species,state,time,'esc',j]);}
   if(!cam.third)assert(cam.eye===actor.eyeWorld);
   assert(!!cam.third===!!prev.third,'退出时不应自动切换第一、第三视角');
   if(j===0&&extreme){
     const gap=Math.hypot(cam.yaw-prev.yaw,cam.pitch-prev.pitch);
     totals.startGap=Math.max(totals.startGap,gap);
     assert(gap<.001,'从高处进入时按 Esc 应沿用上一帧的角度');
   }
   const yaw=cam.yaw-prev.yaw,delta=Math.atan2(Math.sin(yaw),Math.cos(yaw));
   const rate=Math.hypot(delta,cam.pitch-prev.pitch)*30/rad;
   const speed=Math.hypot(cam.eye[0]-prev.eye[0],cam.eye[1]-prev.eye[1],(cam.eye[2]-prev.eye[2])/K)*30;
   if(rate>totals.abortTurn){totals.abortTurn=rate;totals.abortWorst=[p.d.species,dist,pitch,state,j];}
   if(cam.third&&speed>totals.abortSpeed){totals.abortSpeed=speed;totals.abortRush=[p.d.species,dist,pitch,state,j];}
   totals.releases++;
   prev=cam;
 }
 assert(!fp._cookView,'提前放下后镜头没有归还');
}
for(const sp of species.filter(id=>['chick','cat','monkey','polarbear','penguin'].includes(id))){
 const p=pet(sp);
 for(const dist of [0,4,7,14]){
   abort(p,dist,-.4,'pour',.79);
   abort(p,dist,-.4,'stir',1.664);
   abort(p,dist,1.288,'prep',.4);
   abort(p,dist,-1.333,'serve',.12);
 }
}
if(out){fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'angles.json'),JSON.stringify(totals,null,2)+'\n');}
console.log(JSON.stringify({...totals,problems:totals.problems.slice(0,3),hidden:totals.hidden.slice(0,3)}));
assert.equal(totals.solid,0,'镜头穿墙');
assert.equal(totals.heads,0,'耳廓出框');
assert.equal(totals.blocked,0,'主角挡住锅里的食物');
assert.equal(totals.problems.length,0,'镜位未抵达肩侧');
assert(totals.turn<182&&totals.abortTurn<185,'收架转向过急');
assert(totals.speed<13&&totals.abortSpeed<14,'收架镜位移动过急');
