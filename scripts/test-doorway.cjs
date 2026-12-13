'use strict';
const assert=require('node:assert/strict');
const {P,load}=require('./isolated-castle.cjs')();
load('js/doorway');
const D=P.DOORWAY,gate=P.FORT.GATEI;
const make=(x,y,z,a)=>({u:x,v:y,z,nx:Math.cos(a),ny:Math.sin(a)});
const home=make(...gate.door,gate.z,Math.atan2(gate.door[1]-gate.front[1],gate.door[0]-gate.front[0]));
let seed=8109;
const rand=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
function uv(cam,p,w,h){
  const y=cam.yaw,f=cam.pitch,cy=Math.cos(y),sy=Math.sin(y),cp=Math.cos(f),sp=Math.sin(f);
  const [ex,ey,ez]=cam.eye,x=p[0]-ex,v=p[1]-ey,z=(p[2]-ez)*1.155/2.83,d=x*cy+v*sy;
  const r=-x*sy+v*cy,u=z*cp-d*sp,depth=z*sp+d*cp,g=.5/Math.tan(cam.fov/2);
  return [.5+r*g*h/w/depth,.5-u*g/depth,depth];
}
let error=0,projections=0,culls=0,visible=0,frames=0;
for(const [w,h] of [[720,540],[1920,1080],[900,1280],[3200,900]]){
  for(let i=0;i<430;i++){
    const dest=make(24,47.2,rand()*14-6,i%5?Math.PI/2:rand()*2*Math.PI),[a,b]=i%2?[dest,home]:[home,dest];
    const yaw=Math.atan2(a.ny,a.nx),off=rand()*5-2.5,depth=.001+rand()*18;
    const cam={yaw:yaw+(rand()-.5)*3.1,pitch:(rand()-.5)*1.52,eye:[...D.match(a,depth,off),a.z+rand()*9],fov:.74+rand()*.83};
    const mapped=D.camera(cam,a,b),back=D.camera(mapped,b,a);
    for(let k=0;k<3;k++)assert(Math.abs(back.eye[k]-cam.eye[k])<1e-11);
    assert(Math.abs(Math.sin(cam.yaw-back.yaw))<1e-11);
    const view=D.windowOf(cam,a,w,h);
    frames++;
    if(!view)culls++;
    for(let j=0;j<=20;j++){
      const s=(rand()-.5)*2.6,z=.2+rand()*9.1;
      const [x,y,d]=uv(cam,[...D.match(a,-D.pad,s),a.z+z],w,h);
      if(d>.001&&x>=0&&y>=0&&x<=1&&y<=1){
        visible++;assert(view&&x>=view.l-1e-10&&x<=view.r+1e-10&&y>=view.t-1e-10&&y<=view.b+1e-10);
      }
      const dist=rand()*30;
      const pt=[...D.match(a,-dist,s),a.z+z],to=[...D.match(b,dist,-s),b.z+z];
      const l=uv(cam,pt,w,h),r=uv(mapped,to,w,h);
      if(l[2]>.1&&Math.abs(l[0])<2&&Math.abs(l[1])<2){
        error=Math.max(error,Math.abs(l[0]-r[0])*w,Math.abs(l[1]-r[1])*h);projections++;
      }
    }
  }
}
assert(error<.001);
assert(culls>100&&visible>2000&&projections>10000);
console.log(JSON.stringify({frames,projections,culls,visible,maxPixelError:error}));
// 两扇门打开时，外缘和黄铜拉环也要让玩家通过。以实体脚圈半径 .2 检查。
{

let frames=0,walks=0,maxStride=0,missed=0,worst=1,first=null;
for(const hz of [15,24,30,48,60,72,144])for(const speed of [2.7,5.7,9.6,19.6])for(const begin of [-.48,-1,-2.24,-3.6])for(let lane=-11;lane<=11;lane++){
 let p={depth:begin,side:lane*.08},touched=false;
 for(let i=0;i<hz*5;i++){
  const a=Math.min(1,i/(hz*.9)),q={side:p.side,depth:p.depth+speed/hz};
  const r=D.clearance(q,p,a)||q;
  if(a<.778&&p.depth<-.22&&r.depth>=-.22)r.depth=-.24;
  const ang=a*1.55,c=Math.cos(ang),s=Math.sin(ang),d=1.3-Math.abs(r.side),l=c*d-s*r.depth,t=d*s+r.depth*c;
  const dx=Math.max(0,.009-l,l-1.296),dy=Math.max(0,-.155-t,t-.001);
  const rw=Math.max(0,1.028-l,l-1.29);
  const knuckle=Math.hypot(Math.max(0,1.107-l,l-1.211),Math.max(0,-.243-t,t+.156));
  const sep=Math.min(Math.hypot(dx,dy),Math.hypot(rw,t+.225),knuckle);
  if(sep<.199999){touched=true;if(first===null)first=[hz,speed,begin,lane,i,a,p,r,l,t,sep];}
  if(sep<worst)worst=sep;
  maxStride=Math.max(maxStride,Math.hypot(p.side-r.side,p.depth-r.depth));
  frames++;
  p=r;if(p.depth>=0)break;
 }
 walks++;if(touched||p.depth<0)missed++;
}
assert.equal(missed,0,JSON.stringify(first));
console.log(JSON.stringify({frames,walks,maxStride,missed,worst}));
}
// 从真正的门前看钟面。屏幕向右对应局部 -u，表针向上对应 +z。
{
  const vm=require('node:vm'),ctx=vm.createContext({window:{},console,performance,Math});
  const game=require('./load-landscapes.cjs')(ctx);
  let minute=0,checks=0;
  game.env={get:()=>({time:{hour:minute/60}})};
  for(;minute<24*60;minute+=5){
    const m=new game.g3.Mesh(),quad=m.quad,tips=[];
    m.quad=function(...args){if(tips.length<2)tips.push(args[2]);return quad.apply(this,args);};
    game.DEST.doorLeaves(m,2,4,0,minute%70/70,253);
    assert.equal(tips.length,2);
    for(const [k,[x,,z]] of tips.entries()){
      const angle=Math.atan2(2-x,(z-10.934)/2.39);
      const expected=minute/(k?60:720)*Math.PI*2;
      assert(Math.abs(Math.sin((angle-expected)*.5))<.00001,'门上钟面读数有误 '+minute);
      checks++;
    }
  }
  console.log(JSON.stringify({checks}));
}
