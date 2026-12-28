// node scripts/test-fp-glow.cjs [输出目录]
// 使用实际城堡体素和正式光晕入口。动态角色只用其当前帧的坐标，不推进世界。
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
require('node:os').setPriority(15);
const {P,load,econ}=require('./isolated-castle.cjs')();
for(const mod of ['js/coffee3d','js/atelier','art/meshes/castleThermoscope','js/thermoscope'])load(mod);
const F=P.FORT;
const model=F.build({furn:econ.layout,livePots:true,season:'summer',deco:[],snow:false});
const actor=require('./inspect-traveler.cjs')();
P.PROTAGONIST=actor.P.PROTAGONIST;P.SPECIES=actor.P.SPECIES;
P.HOME_PETS=actor.P.HOME_PETS;P.EQUIPMENT=actor.P.EQUIPMENT;
load('js/island',s=>s.replace('  PP.isle = {',`  PP.glowQA={
 ready(m){const g=voxStart(m,null);fillVox(g,null);routeVox=vox=g.V;return vox;},
 glowClear,glowBehind,glowBodies,
 feed(input){fp=input;}
}; PP.isle = {`));
const Q=P.glowQA,V=Q.ready(model);
const kitchen=[39.263774431894234,33.3458432124184,4.680002356793425];
const shard=F.RELICS.find(r=>r.id==='shard'),to=r=>[r.u,r.v,r.z+1.6];
const aim=to(shard);
function old(V,e,p){
 const d=Math.hypot(p[0]-e[0],p[1]-e[1],(p[2]-e[2])/2.45),n=Math.ceil(d/.3);
 for(let i=2;i<n-2;i++){
  const [u,v,z]=e.map((a,j)=>a+(p[j]-a)*i/n);
  const x=Math.floor((u-V.u0)/.25),y=Math.floor((v-V.v0)/.25),k=Math.floor((z-V.z0)/.25);
  if(V.g[(k*V.ny+y)*V.nx+x]===1)return false;
 }
 return true;
}
function underwater(){
 return F.RELICS.map(r=>{
   const p=to(r);let before=0,after=0,blocked=0;
   for(const d of [1.24,2.51,3.72])for(let j=0;j<16;j++){
    const eye=[p[0]+d*Math.cos(j*Math.PI/8),p[1]+d*Math.sin(j*Math.PI/8),p[2]+1.337];
    const a=old(V,eye,p),b=Q.glowClear(V,eye,...p,true);
    before+=+a;after+=+b;blocked+=+(a&&!b);
   }
   return [r.id,before,after,blocked];
 });
}
const rows={kitchen:{before:old(V,kitchen,aim),after:Q.glowClear(V,kitchen,...aim,true)},
 water:underwater(),lamps:[],floors:0,walls:0,actors:0,axis:0};
assert(rows.kitchen.before&&!rows.kitchen.after,'厨房围巾穿透遗物光晕');
assert(!Q.glowClear(V,kitchen,...aim,false),'只依赖楼层会漏掉倾斜射线和墙壁');
assert.equal(rows.water.length,F.RELICS.length);
for(const [name,,visible] of rows.water)assert(visible>=9,'水下遗物完全失去光晕 '+name);
for(const b of F.lightBoxes()){
 if(b.lampZ==null)continue;
 const [x,y]=b.a,z=b.lampZ;let seen=0;
 for(const d of [1.4,2.55])for(let j=0;j<8;j++){
   const eye=[x+d*Math.cos(j*Math.PI/4),y+d*Math.sin(j*Math.PI/4),z-3.64];
   seen+=+Q.glowClear(V,eye,x,y,z,true);
 }
 rows.lamps.push(seen);assert(seen>0,'房灯从下方完全不可见 '+[x,y,z]);
}
// 逐个穿过真实楼层。选在各房间中心的偏侧，避开过厅、门槛和台阶的开口。
for(const room of F.ROOMS){
 if(!room.c||!room.lv)continue;
 const [x,y]=room.c,z=F.Z[room.lv];
 if(!F.floorAt(room.lv,x,y))continue;
 for(const dir of [1,-1]){
   assert(!Q.glowClear(V,[x,y,z+dir*3],x,y,z-dir*3,true),'穿过 '+room.id+' 楼板');
   rows.floors++;
 }
}
assert(rows.floors>=10);
// 弧形外墙和相邻室之间，在明确定义的实墙部位穿过至少两个体素。
for(const room of F.ROOMS){
 if(!room.c||!room.lv)continue;
 const [x,y]=room.c,z=F.Z[room.lv]+5.1;
 for(const [a,b]of [[1,0],[0,1],[-1,0],[0,-1]]){
   let seenEmpty=false,seenWall=0;
   for(let j=4;j<36;j++){
     const d=j*.2,U=x+d*a,W=y+d*b;
     const i=Math.floor((U-V.u0)/.25),h=Math.floor((W-V.v0)/.25),k=Math.floor((z-V.z0)/.25);
     const full=V.g[(k*V.ny+h)*V.nx+i]===1;
     if(full&&seenEmpty)seenWall++;
     if(!full)seenEmpty=true;
     if(seenWall<3)continue;
     assert(!Q.glowClear(V,[x,y,z],U+a*1.25,W+b*1.25,z,false),'穿过 '+room.id+' 墙面');
     rows.walls++;break;
   }
 }
}
assert(rows.walls>=12,'未覆盖足够真实房间');
const small={u0:0,v0:0,z0:0,nx:12,ny:12,nz:12,g:new Uint8Array(12*12*12)};
// 轴向、斜向、从格线边缘开始。只挡在灯后的墙不应影响前面的灯。
for(const [dx,dy,dz] of [[1,0,0],[0,1,0],[0,0,1],[1,1,1],[1,1,0],[1,0,1],[0,1,1]]){
 const mid=[1.38,1.38,1.38],d=[dx,dy,dz];
 for(const sign of [1,-1]){
   const point=n=>mid.map((q,i)=>q+sign*n*d[i]),eye=point(-1);
   small.g.fill(0);
   assert(Q.glowClear(small,eye,...point(1),false));
   small.g[(5*12+5)*12+5]=1;
   assert(!Q.glowClear(small,eye,...point(1),false));
   assert(Q.glowClear(small,eye,...point(-.53),false));
   rows.axis++;
 }
}
// 使用游戏的只读位置接口，不调用推进人物行走的 people() 或 actors()。
const p={u:5,v:4,z:1,height:4},front=[2,4,4],far=[8,4,4];
Q.feed({q:{u:2,v:4,z:1},p:{}});
for(const kind of ['shop','worker','wild','pet']){
 P.METRO3D={traffic:()=>kind==='shop'?[p]:[]};
 P.TOWNLIFE={visible:()=>kind==='worker'?[p]:[]};
 P.DEST={wildPositions:()=>kind==='wild'?[p]:[],surfZ:()=>1};
 const world=kind==='pet'?null:kind==='wild'?'forest':'metro';
 P.G.pets=kind==='pet'?[Object.assign(actor.pet('polarbear'),{_3d:true,isleSpot:p})]:[];
 const bodies=Q.glowBodies(world,{eye:front});
 assert.equal(bodies.length,5,kind);
 assert(Q.glowBehind(bodies,front,...far),'从 '+kind+' 身上穿过');
 assert(!Q.glowBehind(bodies,front,3,4,4),'被 '+kind+' 后面的物体误挡');
 assert(!Q.glowBehind(bodies,[2,9,4],8,9,4),'被 '+kind+' 身旁物体误挡');
 rows.actors++;
}
P.G.pets=[];
for(const name of ['cat','chick','polarbear']){
 const p=actor.pet(name),fp={p,q:{u:5,v:4,z:1,lv:1},keys:new Set(),yaw:0,pitch:0};
 p.action='fp';fp._hero=actor.make(fp,{t:.52},{snap:true});
 Q.feed(fp);
 const bodies=Q.glowBodies(null,{eye:front,third:4});
 assert(bodies.length>=25);
 assert(Q.glowBehind(bodies,front,...far),'从旅行者衣身穿过 '+name);
 rows.actors++;
}
if(process.argv[2]){
 const dir=process.argv[2];fs.mkdirSync(dir,{recursive:true});
 fs.writeFileSync(path.join(dir,'glow.json'),JSON.stringify(rows,null,2)+'\n');
}
console.log(JSON.stringify(rows));
