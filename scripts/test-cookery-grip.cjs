// node scripts/test-cookery-grip.cjs [输出目录] [all|cat,chick,…] [all|sweep|surface|motion]
// 料理台手臂、指腹和袖口。读游戏自己的动作数据、人物和实际餐具几何。
// 不写玩家存档。抵达、原料与扣款另由 test-cookery、test-cookery-live 检查。
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const game=require('./inspect-traveler.cjs')(),castle=require('./isolated-castle.cjs')();
const {P,pet,make,pair}=game;
P.FORT=castle.P.FORT;
game.load('cookery');game.load('cookery3d');
const C=P.COOKERY,H=P.HEARTH,R=P.FOLK_RIG,{local}=P.EQUIPMENT;
const {add,sub,dot,cross,unit,length,sat}=R.math;
const K=2.83/1.155;
const [out='',names='all',mode='all']=process.argv.slice(2);
assert(['all','sweep','motion','surface'].includes(mode),'未知验收模式 '+mode);
const ids=names==='all'?Object.keys(P.SPECIES):names.split(',');
if(names==='all')assert.equal(ids.length,45);
const party=ids.map(id=>{
 const p=pet(id);p.d.id='at-stove-'+id;p.action='fp';return p;
});
const counts={pose:0,grips:0,frames:0,servings:0,interruptions:0,switches:0,pairs:0,meshes:0,fingers:0,rodEnds:0};
const stats={},errors={};
function check(k,v,label,lo=-Infinity,hi=Infinity){
 const m=stats[k]??={lo:Infinity,hi:-Infinity};
 if(v<m.lo){m.lo=v;m.min=label;}
 if(v>m.hi){m.hi=v;m.max=label;}
 if(!Number.isFinite(v)||v<lo||v>hi){
   const error=errors[k]??={count:0,first:label,value:v,lo,hi};
   error.count++;
 }
}
const angle=(a,b)=>Math.acos(sat(dot(unit(a),unit(b)),-1,1))*180/Math.PI;
function turn(basis,old){
 const trace=dot(basis[1],old[1])+dot(basis[2],old[2])+dot(basis[3],old[3]);
 return Math.acos(sat((trace-1)/2,-1,1))*180/Math.PI;
}
const idle=(p,id='carrotsoup')=>{
 const q=C.station(p,id);
 return {p,q:{u:q.u,v:q.v,z:.25,lv:q.lv},keys:new Set(),yaw:q.face,pitch:-.421,bob:0};
};
function capture(fp,t,snap=true,dt=1/60){
 const h=fp.hearth,T=h.tools;
 const a=make(fp,{t,dt},{snap}),f=a.frame,s=f.rig.style.scale;
 const id=fp.p.d.species+'/'+h.id+'/'+h.state+'@'+h.time.toFixed(4)+(h.still?'*':'');
 assert(a.cooking&&f.rig.cook&&a.objects.length===0&&!a.gaze,id+' 不能另画道具或驱动相机');
 const rim=local(f,T.rim),dish=local(f,T.dish),tip=local(f,T.tip);
 return {f,a,h,T,s,rim,dish,tip,id};
}
function pose(p,state,time,recipe='carrotsoup',still=false,offset=0){
 const fp=idle(p,recipe);
 const h=fp.hearth={kind:'cook',id:recipe,owner:p.d.id,pet:p,recipe:C.recipe(recipe),state,time,still,
   t:time+(state==='unfold'?0:2.441),face:fp.yaw,scale:R.measure(p).scale,yaw:fp.yaw,pitch:fp.pitch,at:[fp.q.u,fp.q.v,fp.q.z]};
 h.tools=C.pose(h);
 return capture(fp,h.t+offset);
}
function rods(T){
 const L=T.local;
 return [L.dishGrip,L.grip,L.leftEar,L.rightEar].map((q,k)=>{
   const axis=unit(k===0?L.dishAxis:k===1?L.utensil:[0,1,0]);
   return {name:['dish','spoon','earL','earR'][k],center:add(q,[T.move,0,0]),axis};
 });
}
function inspectArms({f,a,T,h,s,id,rim}){
 counts.pose++;
 check('yaw',Math.abs(f.yaw-T.face),id,0,1e-6);
 check('drift',length(sub(f.origin,h.at)),id,0,1e-6);
 check('eyes',length(sub(f.eye,rim)),id,1.08);
 if(T.load===1){
   check('lookingDown',f.headMove.pitch,id,-.301,-.02);
   check('lookingAtPot',Math.abs(f.headMove.turn),id,0,.302);
 }
 const handles=rods(T);
 for(let i=0;i<2;i++){
   const label=id+(i?' R':' L');
   const S=f.shoulders[i],E=f.elbows[i],W=f.wrists[i],F=f.fore[i];
   const arm=sub(E,S),fore=sub(W,E),palm=sub(F,W),k=f.rig.style.sleeve*s;
   const {upper,lower,paw}=R.bind;
   const error=Math.max(Math.abs(length(arm)-upper*k),Math.abs(length(fore)-(lower-paw)*k),Math.abs(length(palm)-paw*k));
   check('boneError',error,label,0,1e-6);
   check('wrist',angle(fore,palm),label,0,68);
   check('elbow',angle(arm,fore),label,8,153);
   check('sole',f.hind[i][2],label,-1e-6,1e-6);
   const w=i?T.r:T.l,kind=i?T.rightKind:T.leftKind;
   check('closure',f.rig.cook[i].grip-w,label,-1e-8,1e-8);
   if(w!==1)continue;
   const rod=handles[kind==='ear'?2+i:i];
   counts.grips++;
   const goal=local(f,i?T.right:T.left),hub=a.actualGrips[i];
   check('held.'+kind,Math.max(a.cooking.gap[i],length(sub(goal,hub)),length(sub(rod.center,hub))),label,0,1e-6);
   check('alignment',Math.abs(dot(rod.axis,f.rig.cook[i].axis)),label,.999999,1.000001);
   check('reserve',(upper+lower-paw)*k-length(sub(S,W)),label,.003);
 }
}

// 在真实提交的厨具里找四根木柄两端的十边形。沿半径计量时先还原水平与竖向比例。
// 这里不能用坐标目标代替实模，否则把杆直接按未换算的岛面坐标挤扁也会通过。
function measureHandles({a,f,h,T,id}){
 const m=new P.g3.Mesh();
 C.draw(m,h);
 assert(m.p.length,id+' 缺少餐具');
 const ca=Math.cos(f.yaw)*K,sa=Math.sin(f.yaw)*K,handles=rods(T);
 for(const {name,center:o,axis} of handles){
   const ends=[[],[]];
   for(let k=0;k<m.p.length;k+=3){
     const u=m.p[k]-f.origin[0],v=m.p[k+1]-f.origin[1];
     const x=u*ca+v*sa-o[0],y=v*ca-u*sa-o[1],z=m.p[k+2]-f.origin[2]-o[2];
     const t=x*axis[0]+y*axis[1]+z*axis[2];
     if(Math.abs(Math.abs(t)-.248)>.00001)continue;
     const r=[x-t*axis[0],y-t*axis[1],z-t*axis[2]],mag=length(r);
     if(mag>.125)continue;
     const points=ends[t<0?0:1];
     if(!points.some(q=>length(sub(q,r))<1e-5))points.push(r);
   }
   for(const pts of ends){
     assert.equal(pts.length,10,id+' '+name+' 的握柄端部截面');
     for(const p of pts)check('woodRadius',length(p),id+' '+name,.06199,.06201);
     counts.rodEnds++;
   }
   const first=unit(ends[0][0]),tangent=cross(axis,first);
   const rod=handles.find(r=>r.name===name);
   rod.basis=first;rod.tangent=tangent;
 }
 return handles;
}
const faces=new WeakMap();
function topology(t){
 if(faces.has(t))return faces.get(t);
 const slot=t.slots.map((name)=>/^(finger|thumb|paw|sleeve|arm)[LR]/.test(name)?name:null);
 const tri=t.slots.map(()=>[]);
 for(let i=0;i<t.I.length;i+=3){
   const j=t.muscle[t.I[i]];
   if(slot[j])tri[j].push(t.I[i]*3,t.I[i+1]*3,t.I[i+2]*3);
 }
 const tables=['L','R'].map(k=>['finger'+k+'0','finger'+k+'1','finger'+k+'2','thumb'+k,'paw'+k,'sleeve'+k,'arm'+k].map(j=>({tri:tri[t.slots.indexOf(j)],base:3*t.muscle.indexOf(t.slots.indexOf(j))})));
 // 取袖口本身的闭合翻边。上臂网格前三圈也绑在袖骨上，不能把这些开放的三角面混进射线检查。
 for(const [index,tag] of ['L','R'].entries()){
   const arm=t.slots.indexOf('arm'+tag),sleeve=t.slots.indexOf('sleeve'+tag);
   const root=t.muscle.indexOf(sleeve,t.muscle.indexOf(arm)+1)*3;
   const edge=root+20*10*3,cap=[];
   assert(root>=0,'未找到袖口 '+tag);
   const all=tables[index][5].tri;
   for(let j=0;j<all.length;j+=3)if(all[j]>=root&&all[j]<edge)cap.push(all[j],all[j+1],all[j+2]);
   assert.equal(cap.length,396*3,'袖口未闭合 '+tag);
   tables[index][5].cap=cap;
   const boot=t.slots.indexOf('boot'+tag),sole=[];
   for(let j=0;j<t.muscle.length;j++)if(t.muscle[j]===boot)sole.push(j*3+2);
   assert(sole.length,'缺少靴底 '+tag);
   tables[index][5].sole=sole;
 }
 tables.body=[];
 for(let k=0;k<t.muscle.length;k++)if(!slot[t.muscle[k]])tables.body.push(3*k);
 faces.set(t,tables);return tables;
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


// 锅的两只铜托、勺身、小碟杆和放勺子的两个叉架。圆柱按保守的圆头包络量距离。
function guards({T,s,tip,rim},handles){
 const g=T.local,rail=2.024*s+T.move,top=3.425*s-.655;
 const line=(a,b,r,d=r)=>{
   const axis=sub(b,a),norm=1/dot(axis,axis);
   return {a,axis,norm,r,d};
 };
 const left=handles[0],right=handles[1];
 const segments=[
   [line(left.center,add(left.center,left.axis,-.323),.044)],
   [line(tip,add(right.center,right.axis,-.247),.04,.05)]
 ];
 for(let i=0;i<2;i++){
   const sign=i?1:-1;
   const stud=add(rim,[-.382,.491*sign,-.203]);
   segments[i].push(line(stud,add(handles[2+i].center,[0,-.244*sign,0]),.069,.048));
 }
 const axis=unit(sub(g.far,g.cradle)),across=unit(cross(axis,[0,0,1]));
 for(const along of [.555,1.034]){
   const o=add(add(g.cradle,[T.move,0,-.086]),axis,along*s);
   const a=add(o,across,-.116),b=add(o,across,.116);
   segments[1].push(line([o[0],o[1],top+.017],o,.055),line(a,b,.043));
   for(const q of [a,b])segments[1].push(line(q,add(q,[0,0,.086]),.027));
 }
 const turn=g.tipOver;
 return {rail,top,segments,handles,normal:[.567*Math.sin(turn),.823711721*Math.sin(turn),Math.cos(turn)]};
}
function surroundings({f,rim,dish,tip,id},{normal,handles}){
 const {headMesh}=f.face||P.FOLK_FACES.pose(f.p,f.rig.style.width,f.headMove);
 const v=headMesh.P;
 let toDish=10,toPot=10,toSpoon=10,toRail=10;
 const shafts=handles.map(({center:p,axis})=>({base:add(p,axis,-.251),axis,len:.502,r:.074}));
 const right=handles[1];
 shafts.push({base:tip,axis:right.axis,len:length(sub(right.center,tip)),r:.052});
 for(let j=0;j<v.length;j+=3){
   const x=v[j],y=v[j+1],z=v[j+2];
   const u=x-dish[0],w=y-dish[1],h=z-dish[2];
   const dist=u*normal[0]+w*normal[1]+h*normal[2];
   toDish=Math.min(toDish,Math.max(Math.sqrt(Math.max(0,u*u+w*w+h*h-dist*dist))-.378,dist-.013,-.104-dist));
   toPot=Math.min(toPot,Math.max(Math.hypot(x-rim[0],y-rim[1])-.657,z-rim[2],rim[2]-.497-z));
   toSpoon=Math.min(toSpoon,Math.hypot(x-tip[0],y-tip[1],z-tip[2])-.204);
   for(const {base,axis,len,r} of shafts){
     const dx=x-base[0],dy=y-base[1],dz=z-base[2],along=dx*axis[0]+dy*axis[1]+dz*axis[2];
     const n=sat(along,0,len);
     toRail=Math.min(toRail,Math.sqrt(Math.max(0,dx*dx+dy*dy+dz*dz+n*n-2*n*along))-r);
   }
 }
 check('chinDish',toDish,id,.02);
 check('chinPot',toPot,id,.06);
 check('chinSpoon',toSpoon,id,.06);
 check('chinHandle',toRail,id,.018);
}

// 对两个掌垫、四趾与袖口检查真实体积。指根与掌内接合，末段三趾在上、内趾在下。
function inspectSkin(pose,both=false){
 const {a,f,T,id,rim,dish}=pose;
 if(both){pair(a);counts.pairs++;}
 const {P:v,t,N:n}=P.FOLK_BODY.clothPose(f),parts=topology(t);
 // 抬头时颈根到头部的高度会变。所有物种都检查绒毛法线，避免依赖着色器修正拉伸。
 const collar=t.slots.indexOf('collar'),first=t.muscle.indexOf(collar),last=t.muscle.lastIndexOf(collar);
 assert(first>=0&&last-first>=100);
 for(let j=first*3;j<=last*3;j+=3){
   const len=n[j]*n[j]+n[j+1]*n[j+1]+n[j+2]*n[j+2];
   check('collarNormal',len,id,.99998,1.00002);
 }
 const handles=measureHandles(pose),bound=guards(pose,handles);
 if(both)surroundings(pose,bound);
 const {rail,top,segments,normal}=bound,sector=2*Math.PI/10,apothem=.062*Math.cos(sector/2);
 // 衣襟、斜挎包和衣摆也不能挤进拉出的滑板。
 let apron=Infinity;
 for(const k of parts.body){
   const x=v[k]-rail,y=v[k+1],z=v[k+2]-top;
   apron=Math.min(apron,Math.max(-x-.822,x-.84,-1.816-y,y-1.84,z,-z-.084),
     Math.max(-x-.726,x-.769,-1.745-y,y+.791,z-.054,-z));
 }
 check('coatBoard',apron,id,.008);
 counts.meshes++;
 for(let i=0;i<2;i++){
   const hand=f.rig.cook[i],full=hand.grip===1,slot=parts[i],active=hand.kind==='ear'?2+i:i;
   let sole=Infinity;
   for(const k of slot[5].sole)sole=Math.min(sole,v[k]);
   check('bootContact',sole,id+(i?' R':' L'),-1e-6,1e-6);
   for(let h=0;h<7;h++){
     const {tri:indices,base}=slot[h],label=id+' '+(i?'R':'L')+h;
     let skin=10,spare=10,collar=10,bridge=10,bowl=10,plate=10,board=10,score=1;
     function sample(x,y,z){
       for(let j=i;j<4;j+=2){
         const {center:q,axis:D,basis:X,tangent:Y}=handles[j];
         const u=x-q[0],w=y-q[1],b=z-q[2],along=Math.abs(u*D[0]+w*D[1]+b*D[2]);
         const square=Math.max(0,u*u+w*w+b*b-along*along),radius=Math.sqrt(square);
         if(j!==active||h>=4)spare=Math.min(spare,Math.max(radius-.062,along-.215));
         else if(radius<.115&&along<.244){
           const theta=Math.atan2(u*Y[0]+w*Y[1]+b*Y[2],u*X[0]+w*X[1]+b*X[2]);
           const d=theta-sector*(Math.floor(theta/sector)+.5);
           skin=Math.min(skin,Math.max(radius*Math.cos(d)-apothem,along-.215));
         }
         const cap=Math.sqrt(square+(along-.251)**2)-.062;
         const bevel=.074-.007*sat((along-.215)/.047);
         collar=Math.min(collar,cap,Math.max(radius-bevel,.215-along,along-.262));
       }
       for(const seg of segments[i]){
         const X=seg.axis,u=x-seg.a[0],w=y-seg.a[1],e=z-seg.a[2];
         const t=sat((u*X[0]+w*X[1]+e*X[2])*seg.norm);
         const dist=Math.sqrt((u-t*X[0])**2+(w-t*X[1])**2+(e-t*X[2])**2);
         bridge=Math.min(bridge,dist-(seg.r+t*(seg.d-seg.r)));
       }
       const ox=x-rim[0],oy=y-rim[1],oz=z-rim[2];
       bowl=Math.min(bowl,Math.max(Math.sqrt(ox*ox+oy*oy)-.657,oz,-.497-oz));
       const X=x-dish[0],Y=y-dish[1],Z=z-dish[2],u=X*normal[0]+Y*normal[1]+Z*normal[2];
       plate=Math.min(plate,Math.max(Math.sqrt(Math.max(0,X*X+Y*Y+Z*Z-u*u))-.378,u-.013,-.104-u));
       const d=x-rail;
       board=Math.min(board,Math.max(-d-.822,d-.84,-1.816-y,y-1.84,z-top),
         Math.max(-d-.726,d-.769,-1.745-y,y+.791,z-top-.054));
     }
     for(let k=0;k<indices.length;k+=3){
       const a=indices[k],b=indices[k+1],c=indices[k+2];
       const x=v[a],y=v[a+1],z=v[a+2];
       const dx=v[b]-x,dy=v[b+1]-y,dz=v[b+2]-z;
       const ex=v[c]-x,ey=v[c+1]-y,ez=v[c+2]-z;
       sample(x,y,z);
       sample(x+(dx+ex)/3,y+(dy+ey)/3,z+(dz+ez)/3);
       if(h>4)continue;
       sample(x+dx*.5,y+dy*.5,z+dz*.5);sample(x+ex*.5,y+ey*.5,z+ez*.5);
       sample(x+(dx+ex)*.5,y+(dy+ey)*.5,z+(dz+ez)*.5);
       const nx=dy*ez-dz*ey,ny=dz*ex-dx*ez,nz=dx*ey-dy*ex,area=Math.sqrt(nx*nx+ny*ny+nz*nz);
       const align=(nx*(n[a]+n[b]+n[c])+ny*(n[a+1]+n[b+1]+n[c+1])+nz*(n[a+2]+n[b+2]+n[c+2]))/(3*area);
       score=Math.min(score,align);
     }
     if(h<4&&full){
       const count=h===3?12:10,rod=handles[active],at=[0,0,0];
       let inside=0;
       for(let j=0;j<count;j++){
         const k=base+count*15+j*3,r=base+count*9+j*3;
         for(let d=0;d<3;d++)at[d]+=v[r+d]/count;
         inside+=triangleHits(v,slot[4].tri,[v[k],v[k+1],v[k+2]],[.21,.41,.856])%2;
       }
       const side=dot(sub(at,rod.center),hand.up)*(h===3?-1:1);
       check('opposed',side,label,.07);
       check('joint',inside,label,3);
       check('touch.'+hand.kind,skin,label,-.003,.003);
       counts.fingers++;
     }else if(h<4&&skin<10)check('releasing',skin,label,-.003);
     if(h===4){
       // 最后一圈掌根要完全埋进真实袖口。隔着手套看仍不能露出平切面。
       let inside=0;
       for(let j=0;j<16;j++){
         const k=base+(16*7+j)*3;
         inside+=triangleHits(v,slot[5].cap,[v[k],v[k+1],v[k+2]],[.21,.41,.856])%2;
       }
       check('insideCuff',inside,label,16,16);
     }
     if(h===5&&hand.reach>.83){
       // 原来的内衫切边穿过掌根，闭合的毛面和袖口各自测都发现不了。
       // 逐点验证内衫缩入翻边，并核对肘弯处相对的两侧衣料没有被蒙皮压扁。
       const s=f.rig.style.scale;
       let inside=0;
       for(let j=0;j<18;j++){
         const k=base+j*3;
         inside+=triangleHits(v,slot[5].cap,[v[k],v[k+1],v[k+2]],[.21,.41,.856])%2;
         if(j>=9)continue;
         const u=k+18*6*3;
         const width=Math.hypot(v[u]-v[u+27],v[u+1]-v[u+28],v[u+2]-v[u+29])/s;
         check('elbowWidth',width,label,.47,.788);
       }
       check('insideLining',inside,label,18,18);
     }
     if(h<5)check('handNormal',score,label,.01);
     check('otherTool',spare,label,-.0001);
     check('endCap',collar,label,-.0001);
     check('mount',bridge,label,-.0001);
     check('pot',bowl,label,0);
     check('plate',plate,label,0);
     check('board',board,label,0);
   }
 }
}

// 按正式进入、按 E、等待和离开流程重放。替换的是库存和存盘出口，物件轨迹与手势沿用游戏入口。
let served=0;
P.save={soon(){}};
P.ui={toast:s=>{throw Error(s);}};
P.LIFE.canCook=id=>Object.hasOwn(P.LIFE.DISH,id);
P.LIFE.cook=id=>{assert(P.LIFE.canCook(id));served++;return true;};
function motion(p,dish,hz,still){
 const fp=idle(p,dish),before=served;
 P.G.save.settings.reduceMotion=still;
 C.arrive(fp,C.station(p,dish),()=>true);
 C.stride(fp,1/hz,()=>false,false);
 assert(fp.hearth?.kind==='cook','进入厨房失败 '+p.d.species);
 const dt=1/hz,seen=new Set();
 let last,feet,switches=0;
 for(let j=0;fp.hearth&&j<17*hz;j++){
   const shot=capture(fp,1.637+j*dt,false,dt);
   const {f,T,h,id}=shot,mark=id+' '+hz+'Hz';
   inspectArms(shot);
   counts.frames++;
   const points={eye:f.eye,neck:f.neck},bases=[],sleeves=[];
   feet??=f.hind;
   for(let i=0;i<2;i++){
     check('footSlide',length(sub(f.hind[i],feet[i])),mark,0,1e-6);
     points['elbow'+i]=f.elbows[i];points['wrist'+i]=f.wrists[i];points['palm'+i]=f.fore[i];
     bases.push(f.rig.bones[i?'pawR':'pawL']);
     sleeves.push(f.rig.bones[i?'sleeveR':'sleeveL']);
   }
   if(last){
     const rates={eye:7,neck:7,elbow:21,wrist:23,palm:25};
     for(const k in points){
       const name=k.replace(/\d$/,'');
       const speed=length(sub(points[k],last.points[k]))*hz/shot.s;
       check(name+'Speed',speed,mark,0,rates[name]);
     }
     for(let i=0;i<2;i++){
       const side=mark+(i?' R':' L');
       const twist=turn(bases[i],last.bases[i]),arc=turn(sleeves[i],last.sleeves[i]);
       check('frameTwist'+hz,twist,side,0,Math.min(162,1500/hz));
       check('frameSleeve'+hz,arc,side,0,Math.min(162,1500/hz));
       const old=last.hands[i],hand=f.rig.cook[i];
       if(hand.kind!==old.kind){
         check('letGo',Math.min(hand.grip,old.grip),side,0,.055);
         counts.switches++;switches++;
       }
     }
   }
   last={points,bases,sleeves,hands:f.rig.cook};
   if(T.lift>.0001)check('liftGrip',Math.min(T.l,T.r),mark,1,1);
   if(h.state==='oven'){
     assert(h.recipe.oven&&T.l===1&&T.r===1&&T.leftKind==='ear'&&T.rightKind==='ear');
     if(T.cover===1)seen.add('oven');
   }
   if(['prep','tend','serve'].includes(h.state)){
     assert.equal(T.l,1);assert.equal(T.r,1);
     seen.add(h.state);
     if(h.time>=.29)H.press(fp);
   }
   H.step(fp,dt);
 }
 assert.equal(seen.has('oven'),!!C.recipe(dish).oven,'封盖步骤 '+dish);
 assert(!fp.hearth&&['prep','tend','serve'].every(k=>seen.has(k))&&served===before+1,'低帧率未完整交付 '+p.d.species+' '+hz);
 assert.equal(switches,2,'左右各一次松手换握');
 const after=make(fp,{t:15,dt});
 assert(!after.cooking&&!after.frame.rig.cook&&after.objects.length===0,'离台残留厨具 '+p.d.species);
 counts.servings++;
}
// 打断实际端碟动作，确认上一帧的握物权重没有串进普通空手动作。
function interrupt(p){
 const fp=idle(p),before=served;
 C.arrive(fp,C.station(p,'carrotsoup'),()=>true);
 C.stride(fp,.05,()=>false,false);
 const h=fp.hearth;
 assert(h&&h.kind==='cook');
 for(let i=0;i<20&&h.state==='unfold';i++)H.step(fp,.05);
 assert.equal(h.state,'prep');
 H.press(fp);
 for(let i=0;i<15;i++)H.step(fp,.05);
 const during=capture(fp,h.t,false,.05);
 assert.equal(during.T.leftKind,'dish');assert.equal(during.T.l,1);
 fp.keys.add('f');H.step(fp,.05);
 assert(!fp.hearth&&before===served,'中断时不应提前交付 '+p.d.species);
 const after=make(fp,{t:h.t+.05,dt:.05});
 assert(!after.cooking&&!after.frame.rig.cook&&!after.objects.length,'离开时仍然抓着器具 '+p.d.species);
 check('afterAbort',after.frame.raise,p.d.species,0,1e-7);
 counts.interruptions++;
}

function sweep(p){
 for(const still of [false,true])for(const state of ['unfold','prep','pour','tend','stir','oven','serve','plate','finish']){
   const dur=C.duration[state]||7.783;
   const n=C.duration[state]?38:13;
   for(let j=0;j<=n;j++){
     const dish=state==='oven'?'milkbread':state==='stir'&&j%2?'mash':'carrotsoup';
     inspectArms(pose(p,state,j*dur/n,dish,still,still?.421:0));
   }
 }
 // 等待多久由玩家决定，体态的呼吸周期不一定和器物周期吻合。
 for(const [state,time] of [['pour',1.247],['pour',1.293],['pour',1.308],['pour',1.333],['stir',1.763],['stir',1.791]]){
   for(let j=0;j<11;j++)inspectArms(pose(p,state,time,'carrotsoup',false,4.389*j/11));
 }
}
function surface(p){
 const chosen=[
   ['unfold',.546],['prep',.471],['pour',.781],['pour',1.291],['pour',1.358],['pour',1.462],
   ['pour',1.68],['tend',.371],['stir',.792],['stir',1.742],['stir',1.863],['stir',1.93],
   ['stir',2.114],['oven',.331],['oven',1.054],['oven',2.369],['serve',.25],['plate',.839],['finish',.419],['finish',.528]
 ];
 for(const [state,time] of chosen){
   const shot=pose(p,state,time,state==='oven'?'milkbread':'carrotsoup');
   inspectArms(shot);
   const views=['prep','pour','tend','oven','serve','plate'].includes(state)&&time<1||state==='stir'&&time===1.742;
   inspectSkin(shot,views);
 }
 // 北极熊在滑架展开 .556 秒时右爪曾擦住木匙端帽。覆盖端帽最近时刻与呼吸周期错开的情况。
 for(let k=0;k<7;k++){
   const shot=pose(p,'unfold',.541+.0065*k,'mash',k%2===0,.617*k);
   inspectArms(shot);inspectSkin(shot);
   const rest=pose(p,'stir',1.678+.0115*k,'mash',k%2===1,.617*k);
   inspectArms(rest);inspectSkin(rest);
 }
 // 体型两端、长喙、长袖与短臂，再细看张指和换握的中间帧。
 if(!['chick','hamster','penguin','polarbear','bat','monkey','hippo','cat'].includes(p.d.species))return;
 const spans=[['unfold',.39,.788],['pour',1.195,1.76],['stir',1.39,2.246],['finish',.328,.661]];
 for(const [state,begin,end] of spans)for(let i=0;i<=24;i++){
   const shot=pose(p,state,begin+(end-begin)*i/24,'mash',i%3===0);
   inspectArms(shot);inspectSkin(shot,i===0||i===17);
 }
}
for(const p of party){
 if(mode==='all'||mode==='sweep')sweep(p);
 if(mode==='all'||mode==='surface')surface(p);
 if(mode==='all'||mode==='motion'){
   motion(p,'carrotsoup',8,false);
   motion(p,'grilledfish',15,true);
   motion(p,'mash',60,false);
   motion(p,'milkbread',15,false);
   interrupt(p);
 }
}
const report={mode,ids,counts,stats,errors};
if(out){
 fs.mkdirSync(out,{recursive:true});
 fs.writeFileSync(path.join(out,'metrics.json'),JSON.stringify(report,null,2)+'\n');
}
console.log(JSON.stringify({mode,species:ids.length,counts}));
for(const name of ['held.dish','held.ear','held.spoon','reserve','wrist','elbow','touch.dish','touch.spoon','touch.ear',
 'opposed','joint','insideCuff','insideLining','collarNormal','elbowWidth','handNormal','chinDish','chinPot','chinHandle','otherTool','endCap','mount','board','coatBoard','footSlide','bootContact','frameTwist8','frameTwist15','frameTwist60','frameSleeve60']){
 const q=stats[name];if(q)console.log(name,q.lo.toFixed(6),q.hi.toFixed(6),q.min,q.max);
}
for(const [name,q] of Object.entries(errors))console.error('FAIL',name,q.count,q.first,q.value,stats[name]);
assert.equal(Object.keys(errors).length,0,'灶台角色接触或动作未通过');
