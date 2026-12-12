// 澄湾市南门。先扫一整轮真实巡路，再从十余个时刻起步，逐帧检查玩家走近时的视线与人物网格。
// 不写存档，不改行人或动物状态。实际地图选点与 GPU 拾取另见 test-resident-atlas.cjs。
'use strict';
const assert=require('node:assert/strict'),vm=require('node:vm');
const noon=+new Date(2026,9,13,10,26);
class Clock extends Date {static now(){return noon;}}
const ctx=vm.createContext({window:{},console,performance,Math,Date:Clock});
const P=require('./load-landscapes.cjs')(ctx),C=P.METRO3D,D=P.DEST;
const start=D.spawn('metro'),animals=D.wildPositions('metro');
const clamp=x=>Math.max(0,Math.min(1,x));
const site=(q,a)=>{
  const d=Math.hypot(a.u-q.u,a.v-q.v);
  return {u:a.u+(q.u-a.u)*4.67/d,v:a.v+(q.v-a.v)*4.67/d,z:1.25};
};
const cat=site(start,animals[0]);
assert(Math.hypot(cat.u-23.23,cat.v-41.68)<.02,'请根据新测绘复查南门观察点');
const ray=(from,to,x,y)=>{
  const u=to.u-from.u,v=to.v-from.v;
  const k=clamp(((x-from.u)*u+(y-from.v)*v)/(u*u+v*v));
  return Math.hypot(x-from.u-k*u,y-from.v-k*v);
};
const eyes=animals.map((a,i)=>({pk:a.pk,name:a.species,start:i?cat:start,spot:i?cat:site(start,a),a,
  distance:Infinity,edge:Infinity,mesh:Infinity,checked:0,shown:0,blocked:0}));
const edge=eyes.map(s=>Array.from({length:16},(_,j)=>{
  const a=j*Math.PI/8;
  const target={u:s.a.u+1.46*Math.cos(a),v:s.a.v+.94*Math.sin(a)};
  return {target,eye:site(s.start,target)};
}));
const hours=[5,6,7,8,9,10,15,16,17,18,19],times=[0,1.9,3.94,5.1,6.49,9.32,14.9,24.5,42.43,54.1,62.53,70.49,78.17];
let outside=0,fastest=0,minVisitor=Infinity;
for(const h of hours){
  for(let j=0;j<860;j++){
    const list=C.people(j*.125,h,null);
    assert.equal(list.filter(p=>p.pk===7419).length,1);
    for(const p of list){
      outside++;
      for(const [i,s] of eyes.entries()){
        const d=ray(s.spot,s.a,p.u,p.v);
        s.distance=Math.min(s.distance,d);
        if(d<.57)s.blocked++;
        if(d<4)for(const {target,eye} of edge[i])s.edge=Math.min(s.edge,ray(eye,target,p.u,p.v));
      }
    }
  }
}
for(const s of eyes)for(const t0 of times){
  let last;
  for(let j=0;j<=36;j++){
    const k=clamp(j/7),u=s.start.u+(s.spot.u-s.start.u)*k,v=s.start.v+(s.spot.v-s.start.v)*k;
    const player={u,v,z:1.25},t=t0+j/30;
    const list=C.people(t,10,player),p=list.find(p=>p.pk===7419);
    assert(p,'观察时人物消失');
    if(last)fastest=Math.max(fastest,Math.hypot(last.u-p.u,last.v-p.v));
    minVisitor=Math.min(minVisitor,Math.hypot(player.u-p.u,player.v-p.v));
    last=p;
    if(j<7||j%6)continue;
    const m=new P.g3.Mesh();
    const captured=[];
    m.capturePet=(model,xyz,normals,pk)=>{
      if((pk>>5)===7419){
        captured.push(pk>>5);s.shown++;
        for(let i=0;i<xyz.length;i+=3){
          s.mesh=Math.min(s.mesh,ray(player,s.a,xyz[i],xyz[i+1]));
          s.checked++;
        }
      }
      return true;
    };
    C.dyn(m,{player,t});
    assert.equal(captured.length,1,'清扫员必须带着完整的扫帚和拾取号');
  }
}
const report={hours,times,outside,fastest,minVisitor,eyes};
console.log(JSON.stringify(report));
for(const s of eyes){
  assert(s.checked>10000&&s.shown===5*times.length);
  assert.equal(s.blocked,0,s.name+' 站位与人行路线相交');
  assert(s.mesh>.41&&s.edge>.87,s.name+' 未给人物衣袖和工具留出视线');
}
assert(fastest<.156&&minVisitor>1.23);
console.log('南门巡扫、猫与海鸥观察视线通过');
