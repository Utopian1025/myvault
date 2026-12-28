// 纵谷动作和正式角色共用的姿态样本。按物件实座标和脚下三角网起算，不用镜头偏置。
'use strict';
const fs=require('node:fs'),path=require('node:path');
function rig(){
  const args=require('./shared-pose-fixture.cjs')(),{P,pet,load,step}=args;
  for(const j of ['fort_city','botany','depthEco','depthLand','depthRelief','depthHands','depthCraft','depthFen','depthGrotto','depthWind','depthHearth','depthVortex','depthAir','depthUpland','depthBoughs','depthMeadow','depthCanopy']){
    if(fs.existsSync(path.join(__dirname,'../renderer/js/'+j+'.js')))load(j);
  }
  const D=P.DEPTH_LAND,E=P.DEPTH_ECO;
  const jobs=new Map();
  for(const k of D.order){
    const L=D.level(k),layer=P['DEPTH_'+L.id.toUpperCase()],ec=E.read(L.id);
    P.DEPTH_CRAFT.build(new P.g3.Mesh(),L);
    const craft=L.craftData;
    if(craft)for(const site of craft.sites){
      const verb=craft.verb; jobs.set(verb+site.i,{L,pin:L.pins[craft.pin],verb,choice:{site,i:site.i}});
    }
    for(const pin of L.pins)if(pin.kind==='work'){
      const verb=ec.actions[pin.at].verb;
      jobs.set(verb,{L,layer,pin,ec,verb});
    }
  }
  function wheel(who,verb,t){
    if(!P.WILDLANDS){
      load('wildlands3d');load('fieldwork');load('gateCrown3d');load('dest3d');
    }
    const [id,key]=verb.split('.');
    let now=10000;
    args.ctx.performance={now:()=>now};
    P.ROUTES={lesson:()=>({key})};P.CIV={has:()=>false};
    const p=pet(who),W=P.WILDLANDS,q={...W.stance(id),lv:1,z:1};
    const fp={p,q,yaw:0,pitch:0,keys:new Set()};
    const frame=time=>{now=time;return args.A.make(fp,{t:time*.001,dt:0,kind:'hand',action:'hand',walk:0,ph:.376,dur:0,el:0,
      moving:false,walking:false},id,{swimEye:.75});};
    W.faceBench(id,fp);frame(now);frame(now+719);W.faceBench(id,fp);W.observe(id,key);
    return {fp,a:frame(now+t*2617)};
  }
  function pose(id,verb,phase=.48,options={}){
    if(verb==='holdTea'||verb==='sipTea'){
      const state=verb==='holdTea'?'drink':'sip';
      const hearth={kind:'drink',state,tea:true,time:phase,t:6.1+phase,liquid:1,amount:3,pouredAt:4.1,pr:{id:114,activity:'tea'}};
      return step(id,'idle',hearth.t,phase,{hearth},options);
    }
    if(verb.includes('.'))return wheel(id,verb,phase);
    const p=options.p||pet(id),stamp=options.stamp||31+2.368*phase;
    const j=jobs.get(verb);
    if(!j)return step(id,verb,stamp,phase,{p},options);
    const {L,layer,pin,ec,choice}=j,{cos,sin,PI,max,min}=Math;
    const u=choice?.site.x??pin.u-2.13,v=choice?.site.y??pin.v,z=L.ground(u,v);
    const tip=choice?P.DEPTH_CRAFT.aim(L,pin,phase,choice):layer?.aim?.(L,pin,phase,ec,stamp)||[pin.u-.921,v-.174,(L.water(pin.u,v)??pin.z)+1.636+.358*sin(phase*PI*4)];
    const work={u:pin.u,v:pin.v,z:pin.z,verb:j.verb,choice,tip,pin,at:pin.at,t:phase};
    const pitch=-.617*D.ease(.026,.231,phase)*D.ease(.991,.814,phase);
    const fp={p,q:{u,v,z,lv:0},depth:{index:L.index,work},yaw:choice?.site.yaw??0,pitch};
    return step(id,'idle',stamp,phase,fp,options);
  }
  return {...args,jobs,pose};
}
module.exports=rig;
