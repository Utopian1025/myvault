// 隔离存档与场景计时。读取正式工作台、碰撞体素、角色、背后和眼睛两种相机。
'use strict';
module.exports=function fixture(now){
const F=require('./inspect-traveler.cjs')(),castle=require('./isolated-castle.cjs')();
const {P,pet}=F;P.FORT=castle.P.FORT;
// 测试沙箱不写入玩家档案。
P.save={soon(){}};
const K=2.83/1.155;
castle.context.performance={now};
require('./load-landscapes.cjs')(castle.context);
castle.load('js/wildlands3d',s=>s.replace('  PP.WILDLANDS=Object.freeze({','  PP.exam={workstations,workPhase,workSamples};PP.WILDLANDS=Object.freeze({'));
const {DEST,WILDLANDS:W,COTTAGES,exam:{workstations,workPhase,workSamples}}=castle.P;
// 脚底随坡和动作共用正式的步行模块。主角和相机由两个隔离环境装配，
// 漏接时，即使游戏已经顺坡，测试里的人也仍会逐格上下跳。
Object.assign(P,{DEST,WILDLANDS:W,COTTAGES,GROUND_STEP:castle.P.GROUND_STEP});
Object.assign(castle.P,{EQUIPMENT:P.EQUIPMENT,PROTAGONIST:P.PROTAGONIST,SPECIES:P.SPECIES,HOME_PETS:P.HOME_PETS,CIV:{has:()=>false},ui:{toast(){}}});
castle.load('js/island',s=>s.replace('  function voxels() {','  function voxels() {if(vox)return vox;')
 .replace('  PP.isle = {',`  PP.qaCam={
 ready(m,id){S().dest=id;const g=voxStart(m,id);fillVox(g,null);routeVox=vox=g.V;},
 run(input,dist,w=500,h=500,high=false,reduce=false){
   fp=input;
   Object.assign(S(),{fpDist:dist,worldHigh:high,reduceMotion:reduce});
   fp.camD=dist;L={vw:w,vh:h};
   const a=actInScene(fp.last,false);if(!a)throw new Error(fp._herr);
   const cam=fpCam();
   return {a:fp._hero,fp,f:fp._hero.frame,cam};
 },

 camera(dist,orbit){
   S().fpDist=fp.camD=dist;
   fp._cam=fp._camT=null;fp.orbit=orbit||null;
   return fpCam();
 },
 surf
}; PP.isle = {`));
const QA=castle.P.qaCam;
return {P,pet,castle,workstations,workPhase,workSamples,DEST,W,COTTAGES,K,QA};
};
