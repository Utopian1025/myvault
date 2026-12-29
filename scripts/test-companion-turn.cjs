// node scripts/test-companion-turn.cjs OUT [all|pig,dog,...] [--report]
// 真正的 step，输入确定的同层折返线，检查转身角速度、脚下支撑、回头弧和靠墙尾尖。
// 不把运动半径当作尾端。墙边试验用提交绘制的整身网格与墙平面逐顶点相交。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const [out,filter='all']=process.argv.slice(2);assert(out);fs.mkdirSync(out,{recursive:true});
const {P,pet}=require('./companion-fixture.cjs')(),H=P.HOME_PETS;
const source=fs.readFileSync(path.join(__dirname,'../renderer/js/island.js'),'utf8').replaceAll('\r\n','\n');
const start=source.indexOf('  function step(p, dt) {'),end=source.indexOf('  function gotoX(',start);
assert(start>0&&end>start);
const G={pets:[],S:1},fp={p:{},q:{u:-90,v:-90,lv:1,z:0}};
let checks=0,edge=-Infinity;
const free=(x,y)=>{checks++;return y>edge;};
const step=Function('PP','G','fp','roomFree',[
  'const S=()=>({pet3d:true}),area=()=>({}),destId=()=>null,ipOf=p=>p.ip,companions=PP.HOME_PETS,clearWalk=()=>true;',
  'const rotUV=(u,v)=>[u,v],mir=()=>false,CEN=[0,0],Zf=()=>0,scrU=(u,v)=>u-v,scrV=(u,v)=>u+v;',
  source.slice(start,end),'return step;'
].join('\n'))(P,G,fp,free);
const report={rows:[],spin:0,poses:0,ticks:0,contacts:0,failures:[]};
const issue=(sp,kind,value)=>report.failures.push({sp,kind,value});
const ids=filter==='all'?Object.keys(H.sizes):filter.split(',');
function fixture(id,theta,points){
  const p=pet(id);
  Object.assign(p,{_3dPrev:[0,0],_3dYaw:theta,ip:{u:0,v:0,lv:1,z:0},t:.314,jolt(){},gen:1,
    iw:{gen:1,i:0,d:0,t:0,pts:points.map(([u,v])=>({u,v,lv:1})),pace:1,len:points.reduce((s,[x,y],i,a)=>{
      const [u,v]=a[i-1]||[0,0];return s+Math.hypot(x-u,y-v);
    },0)}});
  G.pets=[p];return p;
}
const delta=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
function mesh(p){
  let shape;
  const m={pick:0,m:[],capturePet:(t,v)=>{
    const pts=v.slice(0,t.P.length);let lowest=Infinity,tail=Infinity,rear=0,front=0,side=0;
    const {u}=p.ip,c=Math.cos(p._3dYaw),s=Math.sin(p._3dYaw);
    for(let j=0;j<pts.length;j+=3){
      const a=pts[j]-u,b=pts[j+1]-p.ip.v;
      const local=c*a+s*b;
      lowest=Math.min(lowest,pts[j+1]);
      if(local<-.46*H.radius(p))tail=Math.min(tail,pts[j+1]);
      rear=Math.min(rear,local);front=Math.max(front,local);side=Math.max(side,Math.abs(c*b-s*a));
    }
    shape={pts,lowest,tail,rear,front,side};return true;
  }};
  m.capturePet.eyelids=true;
  P.PET3DM.put(m,p,p.ip.u,p.ip.v,0,p._3dYaw,H.height(p));
  assert(shape);report.poses++;return shape;
}
function turning(id,delta0,dt,points,probe=false){
  const p=fixture(id,delta0,points);
  let max=0,err=0,reverse=0,i=0,spin=0,feet=0,rear=0,front=0,side=0,total=0,lowest=Infinity,tail=Infinity,offset=0,prev;
  while(p.iw&&i++<12/dt){
    const q={...p.ip},yaw=p._3dYaw;
    p.t+=dt;step(p,dt);
    const turn=delta(p._3dYaw,yaw);
    const a=p.ip.u-q.u,b=p.ip.v-q.v,d=Math.hypot(a,b);
    const along=a*Math.cos(p._3dYaw)+b*Math.sin(p._3dYaw);
    max=Math.max(max,Math.abs(turn)/dt);
    if(d>1e-7)err=Math.max(err,Math.abs(delta(p._3dYaw,Math.atan2(b,a))));
    if(along<-1e-7)reverse++;
    if(Math.abs(turn)>1e-6){spin++;total+=turn;}
    if(probe&&(Math.abs(turn)>.0001||i<=2||i%8===0||!p.iw)){
      const shape=mesh(p);
      lowest=Math.min(lowest,shape.lowest);tail=Math.min(tail,shape.tail);rear=Math.min(rear,shape.rear);front=Math.max(front,shape.front);side=Math.max(side,shape.side);
      if(prev&&prev.pts.length===shape.pts.length&&d<1e-6){
        for(let j=0;j<shape.pts.length;j+=3){
          if(shape.pts[j+2]>.004||prev.pts[j+2]>.004)continue;
          const x=shape.pts[j],y=shape.pts[j+1];
          const distance=Math.hypot(x-prev.pts[j],y-prev.pts[j+1]);
          offset=Math.max(offset,distance);feet++;
        }
      }
      prev=shape;
    }
    if(!Number.isFinite(p._3dYaw+p.ip.u+p.ip.v+p.ip.z))throw Error(id+' 非有限坐标');
    p._3dPrev=[p.ip.u,p.ip.v];
  }
  report.ticks+=i;report.spin+=spin;report.contacts+=feet;
  const [x,y]=points.at(-1),end=Math.hypot(p.ip.u-x,p.ip.v-y);
  if(p.iw||end>1e-5||max>7.161||reverse||err>.813||!spin)issue(id,'动作',{delta0,dt,end,max,reverse,err,spin});
  return {dt,delta0,ticks:i,end,max,err,reverse,spin,total,rear,front,side,feet,offset,lowest,tail};
}
for(const id of ids){
  const turns=[];
  for(const dt of [1/60,1/30,1/15])turns.push(turning(id,2.679,dt,[[1.138,0],[0,0],[.19,-1],[-.8,-1]]));
  // 猪崽镜头相反的方向，转过 180°，跟同伴回到台前。工作台、坡道和人的操作不在这组脚本中。
  const physical=turning(id,Math.PI,1/30,[[1.138,0]],true);
  // 不用虚假的半径点代替尾梢。下侧模拟一面紧贴站位的厚墙，短弧会把展开的尾巴送入墙。
  const walls={fox:1.429,otter:1.513,fennec:.949,cat:1.071,porcupine:.951,seal:1.447};
  let wall;
  if(walls[id]){
    edge=-walls[id];
    const alternate=turning(id,Math.PI,1/30,[[1.138,0]],true);
    wall={edge,original:physical.lowest,alternate};
    if(physical.tail>=edge||alternate.lowest<=edge||alternate.total<3.14)issue(id,'近墙转身',wall);
    edge=-Infinity;
  }
  report.rows.push({id,turns,physical,wall});
  if(process.resourceUsage().maxRSS>491*1024)throw Error('请分物种运行');
  global.gc?.();
}
report.checks=checks;
fs.writeFileSync(path.join(out,'turn.json'),JSON.stringify(report,null,2));
const {spin,poses,ticks,contacts,failures}=report;
console.log({spin,poses,ticks,contacts,failures:failures.length,checks},failures.slice(0,4));
if(!process.argv.includes('--report'))assert.equal(failures.length,0);
