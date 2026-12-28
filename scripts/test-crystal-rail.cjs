// 检查球面舒展后任一点是否仍投到漫游镜头的同一像素，正放和反放应完全沿同一路线。
'use strict';
const assert=require('node:assert/strict'),path=require('path');
global.window={PP:{G:{save:{settings:{}}},DEST:{B:{metro:{wl:.1},sea:{wl:.4}},surfZ:()=>-11}},devicePixelRatio:1.25};
require(path.join(__dirname,'../renderer/js/isle3d.js'));
require(path.join(__dirname,'../renderer/js/crystal.js'));
const {CRYSTAL}=window.PP;
const {sin,cos,atan2,tan,PI,hypot,abs,max}=Math;
const MU=2.83,MZ=1.155,delta=(a,b)=>atan2(sin(a-b),cos(a-b));
const sites=[
  [null,[25,49.5,.25],[26.322,54.635,6.099],5.22,-1.61,-.12],
  ['metro',[24,43.5,16.25],[24.46,46.8,20.267],3.24,-1.571,0],
  ['farm',[16,37,.5],[8,33,25],11,.04,-1.13],
  ['forest',[41,41,3],[40.94,41.42,7.23],0,.27,.41],
  ['sea',[12.2,41.6,-3.85],[12.852,45.17,-1.02],3.6,-1.616,-.032]
];
const scene={p:[0,0,0,24,24,52,35,39,16]};
let shots=0,paths=0,err=0,subpixel=0;
function inspect(view){
  const c=view.lens.crystal;
  const {travel:{rail:[F,D,ratio],aim:[x,y,z]},unit:[base,inv,cl,sl],yaw}=c;
  // 当球面已完全展平，用相机空间直算和由玻璃基底坐标反推的结果必须一致。
  if(c.travel.aim[3]<1)return;
  for(let n=-2;n<=2;n++){
    const {eye,yaw:a,pitch:b,fov}=view.camera;
    const p=eye.map((v,i)=>[v+12*cos(a)-n*sin(a),v+12*sin(a)+n*cos(a),v+2*n][i]);
    const [cu,cv]=view.lens.camC,u=p[0]-cu,v=p[1]-cv,rx=u*cos(yaw)-v*sin(yaw),ry=v*cos(yaw)+u*sin(yaw);
    const X=(rx-ry)*inv*MU/Math.SQRT2-x,Y=(rx+ry)*inv*MU/Math.SQRT2-y,Z=base+(p[2]-c.water.floor)*MZ*inv-z;
    const d=D-Y*cl-Z*sl;
    const f=1/tan(fov/2);
    const dx=(p[0]-eye[0])*MU,dy=(p[1]-eye[1])*MU,dz=(p[2]-eye[2])*MZ,w=dx*cos(a)+dy*sin(a),depth=w*cos(b)+dz*sin(b);
    const e=hypot(X*F/(d*ratio)-(-dx*sin(a)+dy*cos(a))*f/(depth*ratio),
       (Z*cl-Y*sl)*F/d-(dz*cos(b)-w*sin(b))*f/depth);
    if(d>.01&&depth>1)subpixel=max(subpixel,e*1440);
  }
}
for(const [id,p,eye,third,yaw,pitch] of sites)
for(const aspect of [1,1.777,2.38,.721])
for(const [r,t] of [[-.48,.5],[3.141,.03],[-3.14,1.539],[1.19,-1.539]])
for(const degrees of [50,78,110]){
  const fp={q:{u:p[0],v:p[1],z:p[2]},swim:id==='sea',under:id==='sea'};
  const cam={eye,yaw,pitch,third,fov:degrees*PI/180};
  const f={ball:{size:255},world:{w:627*aspect,h:627},duration:965};
  const snapshots=[];
  for(let i=0;i<=120;i++){
    const n=i<=60?i:120-i,u=f.u=1-n/60,e=u*u*(3-2*u);
    f.box={w:255*e+(1-e)*627*aspect,h:255*e+(1-e)*627};
    f.radius=e*125;f.inset=e*2.295;
    const view=CRYSTAL.optics(f,{yaw:r,pitch:t},cam,scene,id,fp);
    const v=view.camera;
    const pose=[...v.eye,v.yaw,v.pitch,v.fov];
    assert(pose.every(Number.isFinite));
    if(i<=60)snapshots.push(pose);
    else err=max(err,...pose.map((v,j)=>abs(v-snapshots[n][j])));
    if(!i){
      assert(abs(delta(v.yaw,-.75*PI-r))<1e-6&&abs(v.pitch+t)<1e-6);
      assert(abs(tan(v.fov/2)*4.67-1)<1e-6);
    }
    if(i===60){
      assert(abs(delta(v.yaw,yaw))<1e-6&&abs(v.pitch-pitch)<1e-6);
      assert(abs(v.fov-cam.fov)<1e-6&&hypot(...v.eye.map((q,j)=>q-eye[j]))<1e-6);
    }
    inspect(view);
    shots++;
  }
  paths++;
}
assert(err<1e-7&&subpixel<.01,JSON.stringify({err,subpixel}));
console.log({paths,shots,err,subpixel});
// 一条真实门亭尺寸的合成碰撞带。若把门挡在镜头和主角中间，相机必须先从上方或侧方绕过。
const gateScene={p:[0,0,0,24,24,32]};
let routesChanged=0,badCrossings=0;
for(const [id,eye,third] of [['metro',[24.463,46.804,20.267],3.24],['farm',[24.44,46.84,4.23],3.29]]){
  const z=id==='metro'?16.25:.25;
  const probe=(u,v,h)=>+(Math.abs(u-24)<2.1&&(v-47.2)>-.314&&(v-47.2)<.67&&h>z-.31&&h<z+11);
  const fp={q:{u:24,v:43.5,z},swim:false};
  const cam={eye,third,yaw:-PI/2,pitch:0,fov:78*PI/180};
  const traj={ball:{size:251},box:{w:517,h:517},world:{w:666,h:666},radius:200,inset:4,duration:902};
  let picks=0;
  for(let i=0;i<=140;i++){
    traj.u=1-i/140;
    const transit=CRYSTAL.optics(traj,CRYSTAL.initial(id),cam,gateScene,id,fp,(...x)=>{picks++;return probe(...x);});
    const {eye:at}=transit.camera;
    if(probe(...at))badCrossings++;
    if(i===0){assert(picks>0);if(traj.route.profile[0]||traj.route.profile[1])routesChanged++;}
    else assert.equal(picks,0,'转场中不应逐帧重新规划');
    picks=0;
    inspect(transit);
  }
}
assert.equal(routesChanged,2);assert.equal(badCrossings,0);
console.log({routesChanged,badCrossings});

// 加载真实泉口与泉床，验证接近悬根时的镜轨和礁盘各自使用所在水域的边界。
require(path.join(__dirname,'../renderer/js/fort_city.js'));
const C=window.PP.CITY;
let wetSteps=0,shaded=0,peak=0,outside=0,clipped=0;
for(const [id,q,eye,third,yaw] of [
  [null,[26.89,5.94,-5.45],[21.958,.848,-3.639],7,1.04766],
  ['sea',[12.2,41.6,-3.85],[12.96,45.17,-1.02],3.59,-1.61],
  ['sea',[10,10,-3.85],[10.17,13.42,-2.05],3.42,-1.61]
])for(const [u,v]of [[null,null],[3.12,.319],[-.637,-1.533],[.971,1.51],[-2.49,.833]])
for(const profile of [[0,0],[.78,-.63],[1,0],[.36,.57]]){
  const fp={q:{u:q[0],v:q[1],z:q[2]},swim:true,under:true};
  const cam={eye,third,yaw,pitch:0,fov:78*PI/180};
  const a=u===null?CRYSTAL.initial(id,true):{yaw:u,pitch:v};
  const t={ball:{size:352},box:{w:524,h:524},world:{w:716,h:716},radius:0,inset:0,duration:994};
  let old=0;
  for(let i=0;i<=300;i++){
    t.u=1-i/300;
    const view=CRYSTAL.optics(t,a,cam,scene,id,fp);
    if(i===0){t.route.profile=profile;t.route.blocked=true;}
    const [x,y,z]=view.camera.eye;
    const wl=id?.4:-1.2;
    if(view.light>.000001){
      shaded++;
      if(view.near>.25001||z>wl)clipped++;
      if(!id){
        if(!C.inSpring(x,y,.079))outside++;
        assert.equal(view.lens.camC[0],C.SPRING.u);
        assert.equal(view.lens.camC[1],C.SPRING.v);
        assert.equal(view.lens.crystal.water.floor,C.FLOOR);
        assert(view.lens.crystal.water.r>=C.SPRING.ru&&view.lens.crystal.water.r<C.SPRING.ru+2);
      }
    }
    assert(view.light>=old-1e-7,'光线交接不能出现突然回退');
    peak=max(peak,abs(view.light-old));old=view.light;
    inspect(view);wetSteps++;
  }
  assert.equal(old,1);
}
console.log({wetSteps,shaded,peak,outside,clipped});
assert.equal(clipped,0);assert.equal(outside,0);assert(peak<.2);
assert(subpixel<.01);
