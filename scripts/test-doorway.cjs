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
  const [inner,outer]=D.profile(a);
  let sep=Infinity,l,t;
  for(const e of [inner,outer]){
    const d=e.x-Math.abs(r.side),dy=e.y-r.depth;
    l=e.from+e.c*d+e.s*dy;t=d*e.s-dy*e.c;
    const dx=Math.max(0,Math.max(.009,e.from)-l,l-Math.min(1.296,e.to));
    sep=Math.min(sep,Math.hypot(dx,Math.max(0,-.155-t,t-.011)));
  }
  const rw=Math.max(0,1.028-l,l-1.29);
  const knuckle=Math.hypot(Math.max(0,1.107-l,l-1.211),Math.max(0,-.243-t,t+.156));
  sep=Math.min(sep,Math.hypot(rw,t+.225),knuckle);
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
// 斜行到外翼、相机开口及人回身沿门边走。固定开度时不能跳到另一侧。
// 测量时直接按两块实体局部矩形、铜环与止口算距离，不依赖 clearance 返回的分类。
{
  let walks=0,samples=0,worst=Infinity,largest=0;
  for(let i=0;i<13;i++){
    const a=.7+i*.025,segments=D.profile(a);
    for(let lane=0;lane<65;lane++)for(const side of [-1,1])for(const dir of [-1,1]){
      let p={depth:-1.925,side:side*lane*.04};
      for(let st=0;st<94&&p.depth<0;st++){
        const q={side:p.side+.023*dir,depth:p.depth+.043};
        const r=D.clearance(q,p,a)||q;
        if(Math.abs(r.side)>1.1&&r.depth>-.555)break; // 置于门框的实体区由场景体素接手
        largest=Math.max(largest,Math.hypot(r.side-p.side,r.depth-p.depth));
        for(const e of segments){
          const i=e.x-Math.abs(r.side),j=e.y-r.depth,t=e.from+e.c*i+e.s*j,d=e.s*i-e.c*j;
          const gap=(a,b,c,f)=>Math.hypot(Math.max(0,a-t,t-b),Math.max(0,c-d,d-f));
          worst=Math.min(worst,gap(Math.max(e.from,.009),Math.min(1.296,e.to),-.158,.011));
          if(e.from>0)worst=Math.min(worst,gap(1.028,1.29,-.226,-.19),gap(1.107,1.211,-.243,-.156),gap(1.236,1.344,.001,.028));
        }
        samples++;
        p=r;
      }
      walks++;
    }
  }
  assert(worst>=.199999&&largest<.083,JSON.stringify({samples,worst,largest}));
  // 在超宽屏镜头转身时，活动的拉环必须受相机保护圈覆盖。
  for(let i=0;i<=90;i++){
    const segments=D.profile(i/90);
    for(const e of segments){
      for(let n=0;n<=11;n++){
        const t=n*(e.to-e.from)/11,d=.243;
        assert(D.closeToLeaf(segments,e.x-t*e.c+d*e.s,e.y-t*e.s-d*e.c));
      }
    }
  }
  console.log(JSON.stringify({walks,samples,worst,largest}));
}
// 从真正的门前看钟面。屏幕向右对应局部 -u，表针向上对应 +z。
{
  const vm=require('node:vm'),ctx=vm.createContext({window:{},console,performance,Math});
  const game=require('./load-landscapes.cjs')(ctx);
  let minute=0,checks=0;
  game.DOORWAY=D;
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
