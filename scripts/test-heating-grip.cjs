// node scripts/test-heating-grip.cjs [输出目录]
// 真实主角、手轮实体和保护体素。逐帧核对指腹/木棱、腕/掌和两视角。
// 寻路与拨档时序由 test-heating-approach、test-thermoscope 另验。
'use strict';
require('node:os').setPriority(16);
const assert=require('node:assert/strict'),path=require('node:path');
const F=require("./inspect-traveler.cjs")(),{P,A,pet,make,pair}=F;
const castle=require('./isolated-castle.cjs')();
castle.load('js/fort',s=>s.replace('PP.FORT = {','PP.FORT = {heatingLink,'));
P.FORT=castle.P.FORT;
const G=P.FORT,room=G.RM.green,{local,world}=P.EQUIPMENT,rig=P.FOLK_RIG;
const yaw=room.deg*Math.PI/180-Math.PI/2,W=2.83/1.155;
function to(x,y,z=0){return [room.c[0]-Math.sin(yaw)*x-Math.cos(yaw)*y,room.c[1]+Math.cos(yaw)*x-Math.sin(yaw)*y,z];}
const fsGuard=require('node:fs'),vm=require('node:vm');
for(const n of ['js/coffee3d','js/atelier','art/meshes/castleThermoscope'])castle.load(n);
const model=G.build({furn:castle.econ.layout,livePots:true,season:'summer',deco:[],snow:false});
const src=fsGuard.readFileSync(path.join(__dirname,'../renderer/js/island.js'),'utf8').replace(/\r\n/g,'\n');
const fn=name=>{
 const i=src.indexOf('  function '+name+'('),j=src.indexOf('\n  }',i);
 if(i<0||j<0)throw Error('function '+name);
 return src.slice(i,j+4);
};
const decl=name=>src.match(new RegExp('  const '+name+'\\s*=\\s*[^\\n]+'))[0];
castle.context.model=model;castle.P.EQUIPMENT=P.EQUIPMENT;castle.P.PROTAGONIST=A;
const clearance=vm.runInContext(`(()=>{
 const PP=window.PP,F=PP.FORT,g3=PP.g3,U=PP.U,Z=F.Z,area=()=>F.AREA;
 ${['VX','PH','BODYC','portalLocal','liftEase','roomSpaces'].map(decl).join('\n')}
 ${src.slice(src.indexOf('  const lvAt ='),src.indexOf('\n  };',src.indexOf('  const lvAt ='))+5)}
 ${['voxStart','fillVox','hitsVolume','portalFrame','surf','roomClearance','protectBody'].map(fn).join('\n')}
 const gate=portalFrame(null),grid=voxStart(model,null);
 fillVox(grid,null);
 const voxels=()=>grid.V,destId=()=>null;
 let fp;
 return {protectBody,set:q=>fp=q};
})()`,castle.context);
const math=rig.math,{add,mul,sub,dot,length,unit,sat}=math;
const bodies=Object.keys(P.SPECIES).map(id=>pet(id));
function scene(p,m,r=1,g=1,t=1,opt={}){
 const at=A.heatingStand(p),{u,v,z}=at;
 const heat=G.heatGrip(m);
 const fp={p,q:{u,v,z,lv:1},yaw:at.yaw,heating:{setting:m,reach:r,grip:g},keys:new Set(),...opt.fp};
 const [x,y,h]=G.heatAim();
 fp.pitch=opt.pitch??Math.atan2(h-fp.q.z-A.eyeLevel(p),Math.max(.37,Math.hypot(x-u,y-v)-.32)*W);
 clearance.set(fp);
 const a=make(fp,{t},opt.etc||{snap:true,protectBody:clearance.protectBody}),f=a.frame;
 const aim=local(f,heat),face=local(f,to(.6,-4.581,5.43)),hub=local(f,to(.6,-4.343,3.23));
 const style=f.rig.style;
 const theta=yaw-f.yaw,axis=[Math.cos(theta),Math.sin(theta),0],R=[-Math.sin(theta),Math.cos(theta),0];
 return {a,fp,f,aim,face,hub,style,axis,R};
}
const stats={},count={poses:0,heads:0,hands:0,pairs:0,touches:0,critical:0,turns:0,frames:0,edges:0};
function record(k,v,label,lo=-Infinity,hi=Infinity){
 const e=stats[k]??={lo:Infinity,hi:-Infinity};
 if(v<e.lo){e.lo=v;e.min=label;}
 if(v>e.hi){e.hi=v;e.max=label;}
 assert(Number.isFinite(v)&&v>=lo&&v<=hi,label+' '+k+' '+v+' ('+lo+' to '+hi+')');
}


// 从实际提交的棱边重建车削截面和旋转角。按九棱面的法线量距，不能按圆柱代算。
const facet=2*Math.PI/9,shapes=new Map();
function profile(m){
 if(shapes.has(m))return shapes.get(m);
 const mesh=new castle.P.g3.Mesh(),g=G.heatGrip(m);
 G.heatingLink(mesh,m,false);
 const ca=Math.cos(yaw),sa=Math.sin(yaw),q=new Map();
 for(let j=0;j<mesh.p.length;j+=3){
  const du=(mesh.p[j]-g[0])*W,dv=(mesh.p[j+1]-g[1])*W;
  const x=du*ca+dv*sa,y=dv*ca-du*sa,z=mesh.p[j+2]-g[2],r=Math.hypot(y,z);
  if(x>.18||x<-.20||r>.22)continue;
  const key=x.toFixed(5)+'_'+r.toFixed(5);
  const ring=q.get(key)||{x,r,angles:new Set()};
  ring.angles.add(Math.atan2(z,y));q.set(key,ring);
 }
 const rings=[...q.values()].sort((a,b)=>Math.abs(a.x-b.x)<1e-6?b.r-a.r:b.x-a.x);
 const rim=rings.reduce((a,b)=>a.r>b.r?a:b),tip=rings.at(-1);
 assert(rim.angles.size===9&&rim.r>.19&&tip.r<.00001&&tip.x<-.17,'未找到九棱木柄和端钉');
 const spindle=rings.map(p=>[p.x,p.r*Math.cos(facet/2)]);
 const shape={spindle,spin:[...rim.angles][0],rim:rim.x,tip:tip.x};
 shapes.set(m,shape);return shape;
}
function sideDistance(x,y,z,shape){
 const {spindle,spin}=shape,angle=Math.atan2(z,y)-spin;
 const r=Math.sqrt(y*y+z*z)*Math.cos(angle-facet*(Math.floor(angle/facet)+.5));
 let limit=-1,dist=100;
 for(let i=1;i<spindle.length;i++){
  const a=spindle[i-1],b=spindle[i],dx=b[0]-a[0],dy=b[1]-a[1];
  const u=x-a[0],v=r-a[1],s=sat((u*dx+v*dy)/(dx*dx+dy*dy));
  const l=(u-s*dx)**2+(v-s*dy)**2;
  if(l<dist)dist=l;
  if(dx&&u<=0&&x>=b[0])limit=a[1]+dy*u/dx;
 }
 return Math.sqrt(dist)*(r<limit?-1:1);
}
const slotNames=['fingerL0','fingerL1','fingerL2','thumbL','pawL'];
const handIndexes=new WeakMap();
function handFaces(t){
 if(handIndexes.has(t))return handIndexes.get(t);
 const ids=t.slots.map(x=>slotNames.indexOf(x));
 const rings=slotNames.map(x=>3*t.muscle.indexOf(t.slots.indexOf(x)));
 const faces=slotNames.map(()=>[]);
 for(let i=0;i<t.I.length;i+=3){
  const k=ids[t.muscle[t.I[i]]];
  if(k<0)continue;
  faces[k].push(t.I[i]*3,t.I[i+1]*3,t.I[i+2]*3);
 }
 const data={rings,faces};handIndexes.set(t,data);return data;
}

// 三角面接触用实际变形后的顶点。以关节中心反推木柄坐标不能证实指腹接触。
function triangleHits(v,faces,point,ray){
 let hits=0;
 for(let k=0;k<faces.length;k+=3){
  const a=faces[k],b=faces[k+1],c=faces[k+2];
  const x=v[a],y=v[a+1],z=v[a+2];
  const ux=v[b]-x,uy=v[b+1]-y,uz=v[b+2]-z,vx=v[c]-x,vy=v[c+1]-y,vz=v[c+2]-z;
  const px=ray[1]*vz-ray[2]*vy,py=ray[2]*vx-ray[0]*vz,pz=ray[0]*vy-ray[1]*vx;
  const det=ux*px+uy*py+uz*pz;
  if(Math.abs(det)<1e-10)continue;
  const dx=point[0]-x,dy=point[1]-y,dz=point[2]-z;
  const u=(dx*px+dy*py+dz*pz)/det;
  if(u<0||u>1)continue;
  const qx=dy*uz-dz*uy,qy=dz*ux-dx*uz,qz=dx*uy-dy*ux;
  const w=(ray[0]*qx+ray[1]*qy+ray[2]*qz)/det;
  if(w<0||u+w>1)continue;
  const d=(vx*qx+vy*qy+vz*qz)/det;
  hits+=d>0&&d<1?1:0;
 }
 return hits;
}
function hand({f,axis,R,aim},m,label,full){
 const {P:v,t,N:n}=P.FOLK_BODY.clothPose(f),{rings,faces}=handFaces(t),shape=profile(m);
 const cap=add(aim,axis,shape.tip),ray=sub(f.eye,cap);
 count.hands++;
 let block=0;
 for(let j=0;j<5;j++){
  let d=Infinity,quality=10;
  const survey=(x,y,z)=>{
    const dx=x-aim[0],dy=y-aim[1],dz=z-aim[2];
    const h=dx*axis[0]+dy*axis[1],side=dx*R[0]+dy*R[1];
    if(h<shape.tip-.18||h>.146||side*side+dz*dz>.135)return;
    d=Math.min(d,sideDistance(h,side,dz,shape));
  };
  const A=faces[j];
  for(let k=0;k<A.length;k+=3){
    const a=A[k],b=A[k+1],c=A[k+2];
    const x=v[a],y=v[a+1],z=v[a+2];
    const dx=v[b]-x,dy=v[b+1]-y,dz=v[b+2]-z,ex=v[c]-x,ey=v[c+1]-y,ez=v[c+2]-z;
    survey(x,y,z);survey(x+dx*.5,y+dy*.5,z+dz*.5);survey(x+ex*.5,y+ey*.5,z+ez*.5);
    survey(x+(dx+ex)/2,y+(dy+ey)/2,z+(dz+ez)/2);
    survey(x+(dx+ex)/3,y+(dy+ey)/3,z+(dz+ez)/3);
    const nx=dy*ez-dz*ey,ny=dz*ex-dx*ez,nz=dx*ey-dy*ex,area=Math.sqrt(nx*nx+ny*ny+nz*nz);
    const score=(nx*(n[a]+n[b]+n[c])+ny*(n[a+1]+n[b+1]+n[c+1])+nz*(n[a+2]+n[b+2]+n[c+2]))/(3*area);
    quality=Math.min(quality,score);
  }
  if(j<4&&full){
    // 同一木棱可能正好在两枚指腹顶点中间。复核最大径截面与其相交的整条边。
    const num=j===3?12:10;
    for(let i=0;i<num;i++){
      const a=rings[j]+num*6+i*3,b=rings[j]+num*6+(i+1)%num*3;
      for(let l=1;l<12;l++){
        survey(v[a]+(v[b]-v[a])*l/12,v[a+1]+(v[b+1]-v[a+1])*l/12,v[a+2]+(v[b+2]-v[a+2])*l/12);
      }
    }
    count.touches++;
    record('finger',d,label+' #'+j,-.002,.002);
    let attached=0;
    for(let i=0;i<num;i++){
      const a=rings[j]+num*15+i*3;
      attached+=triangleHits(v,faces[4],[v[a],v[a+1],v[a+2]],[.21,.41,.856])%2;
    }
    record('rootInside',attached,label+' #'+j,1);
  }else if(Number.isFinite(d)) record(j===4?'palm':'approach',d,label+' #'+j,-.002);
  record('triangle',quality,label+' #'+j,.01);
  if(full)block+=triangleHits(v,A,cap,ray);
 }
 if(full)record('capOcclusion',block,label,0,0);
}

// 以仪表盘、轮缘、轴帽、左侧花架和外窗包络做保守复核。只豁免已独立验证的左掌指与旋钮接触。
function surroundings({f,a,axis,R,aim,face,hub},label){
 const {headMesh,tailMesh}=f.face||P.FOLK_FACES.pose(f.p,f.rig.style.width,f.headMove);
 const body=P.FOLK_BODY.clothPose(f);
 count.heads++;
 record('eyeDial',length(sub(face,f.eye)),label,1.53);
 record('eyeWheel',length(sub(hub,f.eye)),label,1.67);
 record('eyeGrip',length(sub(aim,f.eye)),label,.916);
 for(const mesh of [headMesh,body,tailMesh]){
   if(!mesh)continue;
   const V=mesh.P,B=mesh===body;
   const skip=B&&mesh.t.slots.map(x=>slotNames.includes(x));
   const part=B?'cloth':mesh===headMesh?'face':'tail';
   let plate=100,ring=100,nut=100,knob=100,shelf=100,wall=100;
   for(let j=0;j<V.length;j+=3){
     const x=V[j],y=V[j+1],z=V[j+2];
     const hx=(x-hub[0])*axis[0]+(y-hub[1])*axis[1],hy=(x-hub[0])*R[0]+(y-hub[1])*R[1],hz=z-hub[2];
     const d=Math.sqrt(hy*hy+hz*hz),Y=hy+.6*W,D=4.343*W+hx,H=hz+3.23;
     plate=Math.min(plate,Math.max(Math.sqrt(hy*hy+(hz-2.2)**2)-1.031,-hx+.357*W-.334));
     ring=Math.min(ring,Math.sqrt(hx*hx+(d-.39*W)**2)-.062*W);
     nut=Math.min(nut,Math.max(d-.153*W,-hx-.16*W));
     const sx=(x-aim[0])*axis[0]+(y-aim[1])*axis[1],sy=(x-aim[0])*R[0]+(y-aim[1])*R[1],sz=z-aim[2];
     if(!B||!skip[mesh.t.muscle[j/3]])knob=Math.min(knob,Math.max(Math.sqrt(sy*sy+sz*sz)-.079*W,-sx-.072*W));
     shelf=Math.min(shelf,Math.max(Y-.15*W,3.72*W-D,H-4.15));
     wall=Math.min(wall,5.351*W-Math.sqrt(Y*Y+D*D));
   }
   const lim={plate,ring,nut,knob,shelf,wall};
   for(const k in lim)record(part+'.'+k,lim[k],label,0);
 }
}

// 袖口之外也检查两只靴子。鞋底受力处不应跟靴筒一起抬起，弯曲处不能翻面。
function boots({f},label){
 const {P:v,t,N:n}=f.mesh,slot=t.slots.map(x=>/^boot[LR]$/.test(x));
 let lowest=10,quality=10;
 for(let i=0;i<t.I.length;i+=3){
  if(!slot[t.muscle[t.I[i]]])continue;
  const a=t.I[i]*3,b=t.I[i+1]*3,c=t.I[i+2]*3;
  lowest=Math.min(lowest,v[a+2],v[b+2],v[c+2]);
  const x=v[b]-v[a],y=v[b+1]-v[a+1],z=v[b+2]-v[a+2];
  const u=v[c]-v[a],w=v[c+1]-v[a+1],h=v[c+2]-v[a+2];
  const dx=y*h-z*w,dy=z*u-x*h,dz=x*w-y*u;
  const area=Math.sqrt(dx*dx+dy*dy+dz*dz);
  if(area<1e-8)continue;
  const same=(dx*(n[a]+n[b]+n[c])+dy*(n[a+1]+n[b+1]+n[c+1])+dz*(n[a+2]+n[b+2]+n[c+2]))/(3*area);
  quality=Math.min(quality,same);
 }
 record('bootSole',lowest,label,-1e-6,1e-6);
 record('bootFacing',quality,label,.002);
}
function audit(p,m,r,g,t,mode={}){
 const pose=scene(p,m,r,g,t,mode),{f,fp,a,style,aim}=pose;
 const label=p.d.species+' '+[m,r,g,t].map(v=>v.toFixed(3)).join('/')+(mode.edge?' edge '+JSON.stringify(mode.fp):'');
 const full=g===1&&r===1;
 count.poses++;
 if(mode.reject){
  assert(!a.heating&&!f.rig.crank,'人在手轮之外不应伸长手 '+label);
  return;
 }
 assert(a.heating&&f.rig.crank&&!a.objects.length&&!a.gaze,label+' 必须使用城堡手柄');
 const S=f.shoulders[0],E=f.elbows[0],T=f.wrists[0],C=f.fore[0],k=style.scale*style.sleeve;
 const arm=sub(E,S),fore=sub(T,E),palm=sub(C,T),h=rig.bind;
 const angle=(u,v)=>Math.acos(sat(dot(unit(u),unit(v)),-1,1))*180/Math.PI;
 const error=Math.max(Math.abs(length(arm)-h.upper*k),Math.abs(length(fore)-(h.lower-h.paw)*k),Math.abs(length(palm)-h.paw*k));
 record('bone',error,label,0,1e-6);
 record('wrist',angle(fore,palm),label,0,70);
 record('elbow',angle(arm,fore),label,9,151);
 for(const v of f.hind)record('sole',v[2],label,-1e-6,1e-6);
 const pull=Math.hypot(fp.q.u-f.origin[0],fp.q.v-f.origin[1])*W;
 if(r===1){
  count.critical++;
  const point=G.heatGrip(m);
  const d=length(sub(local(f,a.heating.hub),local(f,point)));
  record('error',Math.max(a.heating.gap,d),label,0,1e-6);
  record('margin',(h.upper+h.lower-h.paw)*k-length(sub(T,S)),label,.004);
  if(mode.edge){count.edges++;record('edgeGuard',pull,label,0,.034);}else record('planted',pull,label,0,1e-6);
 }else record('approachGuard',pull,label,0,1e-6);
 if(mode.draw){pair(a);boots(pose,label);count.pairs++;}
 if(mode.mesh)hand(pose,m,label,full);
 if(mode.head)surroundings(pose,label);
}
assert.equal(bodies.length,45);
for(const p of bodies){
 const at=A.heatingStand(p);
 audit(p,0,1,1,.1,{reject:true,fp:{q:{...at,u:at.u+.029}}});
 // 故意贴近仍允许操作的位置、脚面高度和偏航误差。正式走位的收敛范围更窄。
 for(const m of [-1,.5,1])for(const sign of [-1,1])for(const dz of [-.02599,.02599]){
   for(let i=0;i<8;i++){
     const ang=i*Math.PI/4;
     const q={u:at.u+.01099*Math.cos(ang),v:at.v+.01099*Math.sin(ang),z:at.z+dz,lv:1};
     audit(p,m,1,1,5.743,{fp:{q,yaw:at.yaw+.02098*sign},edge:true});
   }
 }
 for(let j=0;j<=16;j++){
   const m=j*.125-1;
   for(let i=0;i<6;i++){
     audit(p,m,1,1,j*.143+i*.691,{draw:!i&&j%8===0,mesh:!i,head:!i});
   }
 }
 for(const m of [-1,0,1]){
  for(const r of [.005,.174,.336,.516,.647,.723,.813,.913,1]){
    audit(p,m,r,0,.721+r*.346,{mesh:true,head:r<.006||r===.647});
  }
  for(const g of [.173,.559,.894])audit(p,m,1,g,1.072+.1*g,{mesh:true});
 }
}
// 让正式控制器以 60 Hz 双向走完两段行程。角色先从核准位置出发。隔离设置保存和时钟。
castle.load('js/thermoscope');
let now=2000;
const C=castle.P,H=C.THERMOSCOPE;
C.PROTAGONIST=A;
castle.context.performance={now:()=>now};
C.LIFE={setTemp:v=>(castle.econ.gh.temp=v,true)};
C.ui={toast:s=>{throw Error(s)}};
const limit={elbow:.265,wrist:.27,eye:.075,neck:.075};
function trip(p,from,reverse){
 const at=A.heatingStand(p);
 const [x,y,z]=G.heatAim();
 const fp={p,q:{u:at.u,v:at.v,z:at.z,lv:1},keys:new Set(),yaw:at.yaw,
   pitch:Math.atan2(z-at.z-A.eyeLevel(p),Math.max(.37,Math.hypot(x-at.u,y-at.v)-.32)*W)};
 p.action='fp';now+=2000;
 castle.econ.gh={temp:['cool','mild','warm'][from+1],pots:[]};
 clearance.set(fp);
 const target=H.next(fp,reverse);
 H.begin(fp,reverse,()=>true);
 const base=now;
 let prev,roots,contact=0;
 for(let i=0;i<99;i++){
   now=base+i*(1000/60);count.frames++;
   H.step(fp,1/60,()=>true,1,false);
   const t=now*.001,a=make(fp,{t},{protectBody:clearance.protectBody}),f=a.frame;
   const place=pt=>{const b=world(f,pt);return [b[0]*W,b[1]*W,b[2]];};
   const points={elbow:place(f.elbows[0]),wrist:place(f.wrists[0]),eye:place(f.eye),neck:place(f.neck)};
   const l=p.d.species+'_'+from+'_'+target+'_'+i;
   if(prev)for(const k in points)record(k+'Step',length(sub(points[k],prev[k])),l,0,limit[k]);
   roots??=f.hind.map(place);
   for(let j=0;j<2;j++)record('footShift',length(sub(place(f.hind[j]),roots[j])),l,0,1e-6);
   if(fp.heating?.grip===1){
     assert(a.heating&&a.heating.setting===H.setting(now));
     record('heldGap',a.heating.gap,l,0,1e-6);
     contact++;
   }
   prev=points;
 }
 assert(!fp.wheel&&!fp.heating&&contact>=39&&H.temp()===target,'未完成相邻档位 '+p.d.species);
 count.turns++;
}
for(const p of bodies)for(const args of [[-1,false],[1,false],[0,false],[0,true]])trip(p,...args);
const out=process.argv[2];
if(out){
 fsGuard.mkdirSync(out,{recursive:true});
 fsGuard.writeFileSync(path.join(out,'metrics.json'),JSON.stringify({bodies:bodies.length,count,stats},null,2)+'\n');
}
console.log('手轮接触与关节通过 '+bodies.length+' 种 '+JSON.stringify(count));
for(const key of ['margin','wrist','error','finger','rootInside','triangle','palm','planted','approachGuard','eyeDial','eyeGrip','capOcclusion','footShift','elbowStep','wristStep','eyeStep','bootFacing']){
 const v=stats[key];
 console.log(key,[v.lo,v.hi].map(x=>x.toFixed(6)).join('…'),v.min,'/',v.max);
}
