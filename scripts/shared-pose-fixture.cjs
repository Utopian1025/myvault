// 从正式渲染入口读取角色和器具。没有替身手模，也不使用屏幕坐标搭建检查样本。
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
function fixture(){
  const ctx={console,atob,performance,Date,Float32Array,Uint8Array,Uint16Array,Uint32Array,TextEncoder,AbortController,
    structuredClone,Math,Map,Set,PP:{ACTIONS:{},G:{W:998,H:754,pets:[],save:{settings:{}}}},setInterval(){},setTimeout(){}};
  ctx.window=ctx;ctx.globalThis=ctx;vm.createContext(ctx);
  function load(mod,dir=path.join(__dirname,'../renderer/js')){
    const file=path.join(dir,mod+'.js');
    vm.runInContext(fs.readFileSync(file,'utf8'),ctx,{filename:file});
  }
  for(const mod of ['core','sprites','data','beasts','isle3d','econ','life','tableware3d','hearth','hearthHands3d',
      'coffeeHands3d','homePets','aqua3d','pets3dm','country3d','hands3d','actorEquipment','../art/travelOutfit','folkFaces','folkRig','folkTailor','protagonist'])load(mod);
  const P=ctx.PP,M=P.g3,A=P.PROTAGONIST;
  const pet=(id,coat=P.SPECIES[id].coats[0])=>({d:{species:id,coat},pal:P.SPR.PAL[id][coat],anim:'idle',t:.2323});
  function step(id,action,t=1,percent=.51,more={},options={}){
    const p=more.p||pet(id);
    const fp={p,q:{u:19,v:18,lv:1,z:0},yaw:.714,pitch:-.122,keys:new Set(),...more};
    const coffee={drink:'latte',sips:3,art:'leaf'};
    let kind=action,dur=1;
    if(action==='carry'){fp.cup=coffee;kind='hand';dur=0;}
    if(['swim','glide','walk','idle','crouch','sit','lie'].includes(action)){
      kind='hand';dur=0;
      if(action==='swim')fp.swim=true;
      if(action==='glide')fp.glide=fp.air=true;
      if(action==='crouch')fp.crouch=true;
      if(action==='sit'||action==='lie')fp.pose=action;
    }
    if(['sip','art','steam'].includes(action))fp.work={coffee,verb:action};
    if(action==='wood'){fp.wood=5;dur=0;}
    if(action==='rod'){fp.fish={t0:0,ph:'wait'};dur=0;}
    if(options.override)Object.assign(fp,options.override);
    const pose={t,dt:0,kind,action:kind==='hand'?'hand':action,walk:0,ph:.376,dur,el:dur*percent,
      moving:action==='walk'||!!fp.swim,walking:action==='walk',...options.pose};
    const a=A.make(fp,pose,options.id||null,{swimEye:.75,...options});
    if(!a)throw Error('没有主角姿势 '+id);
    return {fp,a,r:A.report(a)};
  }
  return {ctx,P,A,M,pet,load,step};
}
module.exports=fixture;
