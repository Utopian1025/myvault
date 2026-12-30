// node scripts/test-castle-orbit.cjs --species=cat,snowleopard --ids=110,120,144 --strict [--follow] [--high] [--observe] [--motion=enter|rise] [--edges] [--approach] [--stride=90] [--door-run] [--corner] [--doors=1,2] [--framing] [--body] [--solid-step=15] [--timing] [--realstep] [--stations] [--at=u,v,z,angle] [--aisles=168] [--entry-pitch=-.478]
// 按实景同一角度旋转一周。独立 CPU 运行，只调镜头，不接触用户角色和档案。
'use strict';
require('node:os').setPriority(16);
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs'),vm=require('node:vm');
const {P,R,F,castle,stations,opt,clean,placement,render}=require('./castle-seat-fixture.cjs');
const out=opt('out'),names=(opt('species')||'cat').split(','),D=+(opt('distance')||4);
const N=+(opt('steps')||120),pitch=+(opt('pitch')||-.432),K=2.83/1.155;
if(out)fs.mkdirSync(out,{recursive:true});
const src=fs.readFileSync(path.join(__dirname,'../renderer/js/island.js'),'utf8').replace(/\r\n/g,'\n');
function grab(name){
  const lines=src.split('\n'),i=lines.findIndex(l=>l.startsWith('  function '+name+'(')||l.startsWith('  const '+name+' =')||l.startsWith('  const '+name+'='));
  assert(i>=0,'测试找不到函数 '+name);
  if(lines[i].startsWith('  const ')||lines[i].endsWith('}'))return lines[i];
  const j=lines.findIndex((l,k)=>k>i&&l==='  }');
  assert(j>i,'函数没有结束 '+name);return lines.slice(i,j+1).join('\n');
}
const world=F.build({season:'summer',snow:false,t:1,water:1,furn:castle.econ.layout});
const high=process.argv.includes('--high');
const S=castle.P.G.save.settings;S.fpDist=high?14:D;
if(high)S.worldHigh=true;
castle.P.PROTAGONIST=P.PROTAGONIST;
castle.P.EQUIPMENT=P.EQUIPMENT;
const {context}=castle;
castle.load('js/homePets');
const approach=process.argv.includes('--approach');
const motion=opt('motion'),automatic=high||!!motion||approach||process.argv.includes('--follow'),edges=process.argv.includes('--edges');
if(motion)assert(['enter','rise'].includes(motion));
context.model=world;
const dependencies='ZK3 VX PH SWH BODYC vAt vAny liftEase fpDist fpFovD portalLocal voxStart fillVox hitsVolume bodyHits surf surfTop ceilAt wallAt portalFrame orbitClearance orbitTilt blocked'.split(' ');
const make=vm.runInContext(`(()=>{
  const PP=window.PP,F=PP.FORT,Z=F.Z,g3=PP.g3,U=PP.U,S=()=>PP.G.save.settings;
  const area=()=>F.AREA,destId=()=>null,homeOpen=()=>0,lvAt=()=>1,companions=PP.HOME_PETS;
  let fp;
  ${dependencies.map(grab).join('\n')}
  const bodyNow=BODYH,routeVox=null;
  ${src.slice(src.indexOf('  const stepAt ='),src.indexOf('\n  //',src.indexOf('  const stepAt =')))}
  const grid=voxStart(model,null);
  fillVox(grid,null);
  const voxels=()=>grid.V;
  ${grab('roomSpaces')}
  ${grab('roomClearance')}
  ${grab('protectBody')}
  ${grab('fpCam1')}
  return {surf,stepAt,blocked,ceilAt,protectBody,frame(v){fp=v;},resolve(yaw,pitch,auto=false){
    fp._cam=null;fp.orbit=auto?null:{yaw,pitch};fp.last+=1000/60;
    return fpCam1({eye:fp._hero.eyeWorld,yaw,pitch});
  },hits:p=>bodyHits(p[0],p[1],p[2]-.113,.236)};
})()`,context);
const clearto=(eye,batches)=>{
  let n=Infinity;
  for(const {p} of batches){
    for(let j=0;j<p.length;j+=3){
      const x=eye[0]-p[j],y=eye[1]-p[j+1],z=(eye[2]-p[j+2])/K;
      const d=x*x+y*y+z*z;if(d<n)n=d;
    }
  }
  return Math.sqrt(n);
};
const spread=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1],(p[2]-q[2])/K),angle=x=>Math.atan2(Math.sin(x),Math.cos(x));
// 射线从当前镜头到手心或两手间的书页，逐面检查此方向是否穿过脸、耳朵或喙。
// 仅用于就座时的背向取景，不能劝退玩家选定的角度，也不把拉近当成切换视角。
function clearSight(c,hand,head){
  const x=c.eye[0],y=c.eye[1],z=c.eye[2];
  const u=hand[0]-x,v=hand[1]-y,w=hand[2]-z;
  const front=Math.cos(c.yaw)*u+Math.sin(c.yaw)*v;
  const depth=front*Math.cos(c.pitch)+w/K*Math.sin(c.pitch);
  if(depth<.1)return -1;
  const right=(v*Math.cos(c.yaw)-u*Math.sin(c.yaw))/(depth*Math.tan(c.fov/2));
  const high=(w/K*Math.cos(c.pitch)-front*Math.sin(c.pitch))/(depth*Math.tan(c.fov/2));
  if(Math.abs(right)>.976||high>.973||high<-.914)return -1;
  const {p,t:{I}}=head;
  for(let i=0;i<I.length;i+=3){
    const a=3*I[i],b=3*I[i+1],d=3*I[i+2];
    const dx=p[d]-p[a],dy=p[d+1]-p[a+1],dz=p[d+2]-p[a+2];
    const ax=p[b]-p[a],ay=p[b+1]-p[a+1],az=p[b+2]-p[a+2];
    const px=v*dz-w*dy,py=w*dx-u*dz,pz=u*dy-v*dx;
    const det=px*ax+py*ay+pz*az;
    if(Math.abs(det)<1e-10)continue;
    const tx=x-p[a],ty=y-p[a+1],tz=z-p[a+2];
    const r=(tx*px+ty*py+tz*pz)/det;
    if(r<0||r>1)continue;
    const qx=ty*az-tz*ay,qy=tz*ax-tx*az,qz=tx*ay-ty*ax;
    const s=(u*qx+v*qy+w*qz)/det;
    if(s<0||r+s>1)continue;
    const t=(dx*qx+dy*qy+dz*qz)/det;
    if(t>.0001&&t<1)return 0;
  }
  return 1;
}
// 用角色实际头部、耳朵和帽檐的顶点对照方窗。+1/-1 分别为画面上、下界。
// 记录裁切，不把玩家主动拉近、手动旋转造成的裁切混进硬碰撞验收。
const framing=process.argv.includes('--framing');
function headBox(c,mesh){
  const {p}=mesh.head,cy=Math.cos(c.yaw),sy=Math.sin(c.yaw),cp=Math.cos(c.pitch),sp=Math.sin(c.pitch);
  const scale=Math.tan(c.fov*.5);
  let top=-Infinity,bottom=Infinity,side=0,crop=0;
  for(let i=0;i<p.length;i+=3){
    const x=p[i]-c.eye[0],y=p[i+1]-c.eye[1],z=(p[i+2]-c.eye[2])/K;
    const d=x*cy+y*sy,depth=Math.max(.001,scale*(cp*d+sp*z));
    const h=(z*cp-d*sp)/depth,w=Math.abs(y*cy-x*sy)/depth;
    top=Math.max(top,h);bottom=Math.min(bottom,h);side=Math.max(side,w);
    if(Math.max(Math.abs(h),w)>=1)crop++;
  }
  return {top,bottom,side,crop:crop*3/p.length};
}
// 切换视角会解除自动对焦。工位仍在操作时不能套用门柱让位。
if(process.argv.includes('--stations')){
  const totals={guards:0,pairs:0,wheels:0,sites:{},step:0,drift:0,grip:0};
  for(const species of process.argv.includes('--all')?Object.keys(P.FOLK_RIG.wear):names){
    const p=R.pet(species);
    p.action='fp';p.anim='idle';p.d.id='station';P.G.pets=[p];
    for(const id of [111,114,141,142,147,165,192]){
      const site=F.FIX.find(p=>p.id===id);
      assert(site,'缺少工位 '+id);
      const {at:[u,v],lv}=site,control=id===165&&P.PROTAGONIST.heatingStand(p);
      const q={u:control?control.u:u,v:control?control.v:v,lv,z:control?control.z:F.Z[lv]};
      const yaw=control?control.yaw:site.target?Math.atan2(site.target[1]-v,site.target[0]-u):0;
      const base={p,q,pitch:-.32,yaw,keys:new Set()};
      if(control){
        const [x,y,z]=F.heatAim();
        base.pitch=Math.atan2(z-q.z-P.PROTAGONIST.eyeLevel(p),Math.max(.37,Math.hypot(x-q.u,y-q.v)-.32)*K);
      }
      const pulse=(fields,protectBody)=>{
        const fp={...base,...fields};
        make.frame(fp);
        return R.make(fp,{t:1.414},{snap:true,protectBody});
      };
      const a=pulse({}),origin=a.frame.origin.slice();
      const phases=id===111?[{deskPage:{}}]:id===192?
        [{cafePage:{}},{cafeManual:192},{work:{cafeJob:{}}}]:id===141?
        [{cookApproach:{}},{hearth:{kind:'cook'}}]:id===165?[{wheel:{}},{heating:{}},{bankAim:{valve:true}}]:
        id===147?[{work:{k:'workshop'}}]:[{hearth:{kind:'drink'}}];
      for(const active of phases){
        const fp={...base,q:{...q},...active};
        a.frame.origin=[...origin];a.frame.headMove.hall=false;
        make.frame(fp);make.protectBody(a);
        assert(!a.frame.headMove.hall,'误入让位 '+id+' '+species);
        assert.deepEqual(fp.q,q);
        totals.sites[id]=(totals.sites[id]||0)+1;
        totals.guards++;
      }
      if(!control)continue;
      for(const setting of [-1,0,1]){
        const state={heating:{reach:1,grip:1,setting},orbit:{yaw:yaw-1.47,pitch:-.41}};
        const raw=pulse(state),test=pulse(state,make.protectBody);
        assert(test.heating&&raw.heating,'未握手轮 '+species);
        totals.step=Math.max(totals.step,spread(test.frame.origin,raw.frame.origin));
        totals.drift=Math.max(totals.drift,spread(test.heating.hub,raw.heating.hub));
        totals.grip=Math.max(totals.grip,test.heating.gap);
        if(process.argv.includes('--detail')&&(spread(test.frame.origin,raw.frame.origin)>.001||test.heating.gap>.003))
          console.log(clean({species,setting,step:spread(test.frame.origin,raw.frame.origin),grip:test.heating.gap,
            naked:raw.heating.gap,du:spread(test.heating.hub,raw.heating.hub),eye:make.hits(raw.eyeWorld)}));
        totals.wheels++;
        if(process.argv.includes('--pair')){R.pair(test,false);totals.pairs++;}
      }
    }
  }
  console.log(clean(totals));
  if(process.argv.includes('--strict'))assert(totals.step<.00001&&totals.drift<.00001&&totals.grip<.006);
  process.exit(0);
}
const observe=process.argv.includes('--observe');
// 沿门槛双向走，回头时实际的转角也算在内。用同一个站姿平移眼点，
 // 避免呼吸和走路节拍掩盖机位本身的跳变。单独的硬件回放再看动态画面。
 if(process.argv.includes('--door-run')){
   const probe=opt('at')?.split(',').map(Number);
   if(probe)assert(probe.length===4&&probe.every(Number.isFinite),'缺少脚下位置或朝向');
   const corner=process.argv.includes('--corner'),body=process.argv.includes('--body');
   const realstep=process.argv.includes('--realstep'),solidStep=+opt('solid-step')||0;
   const costs=process.argv.includes('--timing')?[]:null;
   const issues=[],totals={sampled:0,touching:0,contacts:0,paths:0,frames:0,first:0,step:0,turn:0,overhead:0,clip:0,blocked:0,peak:0,min:1e9,
     body:0,eye:0,hit:0,crop:0,peakBody:0,peakEye:0,peakCrop:0};
   const ids=(opt('doors')||'').split(',').filter(Boolean).map(Number);
   // 两段通路由长椅本身的落脚点和朝向决定。每次修改椅位都同时重测靠海及靠墙两侧。
   const aisle=+opt('aisles'),tracks=[],bridge=process.argv.includes('--bridge');
   // 从木桥沿正门中线进退，视线保持朝厅内。检查出现过的「穿门时只看见头顶」。
   if(bridge)tracks.push({lv:1,r:[24.23,46.25,24.23,46.25],heading:-Math.PI/2});
   if(aisle){
     const pr=stations.find(s=>s.id===aisle),[u,v]=pr.at,{u:x,v:y}=pr.spot;
     const head=Math.atan2(v-y,u-x),dx=Math.cos(head),dy=Math.sin(head);
     for(const offset of [-2.167,-1.928,1.786,2.118]){
       const a=x+offset*dx,b=y+offset*dy;
       tracks.push({lv:pr.lv,r:[a,b,a,b],heading:head+.5*Math.PI});
     }
   }
   const paths=aisle||bridge?tracks:F.PASS;
   for(let id=0;id<paths.length;id++){
     if(ids.length&&!ids.includes(id))continue;
     const p=paths[id],[a,b,c,d]=p.r,[x,y]=F.toW(p.F,(a+c)*.5,(b+d)*.5),lv=p.lv;
     const from=key=>Math.atan2(y-F.RM[key].c[1],x-F.RM[key].c[0]);
     const u=F.CEN;
     const yaw=aisle||bridge?p.heading:p.F?p.F.rot+(c-a<d-b?Math.PI/2:0):
      id===16?from('kitchen'):id===17?from('bedroom'):id===18?from('hall'):
      id===19?from('green')+Math.PI:id===20?from('green'):id===22?from('kitchen'):id===23?from('dining'):
      Math.atan2(y-u[1],x-u[0]);
     const z=make.surf(x,y,F.Z[lv]+1.38).z,pts=[{u:x,v:y,z,lv,s:0}];
     if(!Number.isFinite(z)||make.blocked(x,y,z)){totals.blocked++;issues.push({id,why:'门中心不能落脚'});continue;}
     for(const sign of [-1,1]){
       let h=z;
       for(let i=1;i<=(bridge?73:47);i++){
         const s=sign*i*.049,u=x+s*Math.cos(yaw),v=y+s*Math.sin(yaw);
         // 除压力路径外也按 fpTry 的真实顺序测试。肩膀先碰到树壁时，
         // 玩家不可能借一串半格高度沿树干一直上爬。
         if(realstep&&make.blocked(u,v,h))break;
         const step=realstep?make.stepAt(u,v):.606;
         const next=make.surf(u,v,h+step).z;
         if(!Number.isFinite(next)||Math.abs(next-h)>(realstep?step:.598)||make.blocked(u,v,next))break;
         h=next;
         if(sign>0)pts.push({u,v,z:h,lv,s});else pts.unshift({u,v,z:h,lv,s});
       }
     }
     if(bridge&&pts.length!==147){totals.blocked++;issues.push({id,why:'正门进出受阻'});}
     if(aisle&&(pts[0].s> -1.904||pts.at(-1).s<1.904)){
       totals.blocked++;issues.push({id,aisle,why:'椅端被堵',span:[pts[0].s,pts.at(-1).s]});
     }
     const scan=solidStep&&require('./castle-turn-clearance.cjs')(world,castle.P.g3.MAT,x,y,z);
     for(const sp of names)for(const sign of [-1,1]){
       const toward=probe?probe[3]:bridge?-1.61:yaw+(sign<0?Math.PI:0);
       const {actor,fp,mesh}=render({at:[x,y,lv],floor:z},sp,{part:'stand',t:1.34,yaw:toward});
       const face=actor.frame.yaw,head0=framing&&mesh.head.p.slice();
       const contact=scan&&scan(mesh,actor,actor.frame.origin.slice()),fold=actor.frame.headMove.roomFold;
       let fixedContact,baseAngle=0;
       const eye0=[...actor.eyeWorld],origin0=[...actor.frame.origin];
       Object.assign(fp,{_hero:actor,camD:D,boom:0,highTilt:0,last:1000});make.frame(fp);
       const rows=[],fail=[];
       let route=sign===1?pts:[...pts].reverse();
       if(corner){
         // 分别贴左、右门柱，在可以实际到达的位置转过一整圈。角度的正负
         // 对应两种绕柱方向，最后五帧停住，检查避障臂有没有掉回第一人称。
         const o={u:x,v:y,z,lv,s:0};
         for(let i=1;i<=31;i++){
           const s=i*.043*sign,u=x-Math.sin(yaw)*s,v=y+Math.cos(yaw)*s;
           const n=make.surf(u,v,o.z+.606).z;
           if(!Number.isFinite(n)||Math.abs(n-o.z)>.598||make.blocked(u,v,n))break;
           Object.assign(o,{u,v,z:n,s});
         }
         // 接受实按 A/D 沿门扇滑步后的落点，不强行投影回门的中线。
         if(probe)Object.assign(o,{u:probe[0],v:probe[1],z:probe[2]});
         route=Array.from({length:N+6},(_,i)=>({...o,rad:sign*Math.PI*2*Math.min(i,N)/N}));
       }
       for(let i=0;i<route.length;i++){
         const q=fp.q=route[i],offset=[q.u-x,q.v-y,q.z-z];
         actor.eyeWorld=eye0.map((v,j)=>v+offset[j]);
         actor.frame.origin=origin0.map((v,j)=>v+offset[j]);
         const rad=q.rad||0,c=Math.cos(rad),s=Math.sin(rad);
         if(rad){
           const du=eye0[0]-origin0[0],dv=eye0[1]-origin0[1];
           actor.eyeWorld[0]=actor.frame.origin[0]+du*c-dv*s;
           actor.eyeWorld[1]=actor.frame.origin[1]+du*s+dv*c;
         }
         fp.yaw=angle(toward+rad);
         const started=costs&&performance.now();
         if(body){
           actor.frame.yaw=face+rad;
           actor.frame.headMove.roomFold=fold;actor.frame.headMove.wallFold=0;
           make.protectBody(actor);
           actor.eyeWorld=P.EQUIPMENT.world(actor.frame,actor.frame.eye);
         }
         const view=make.resolve(fp.yaw,pitch,true),last=rows.at(-1);
         if(costs)costs.push(performance.now()-started);
         const foot=actor.frame.origin.slice(),sight=actor.eyeWorld.slice();
         let box;
         if(framing){
           // 固定站姿，整头绕真实骨架原点转，不用近似球体估计耳尖或鹿角。
           const p=mesh.head.p;
           for(let j=0;j<p.length;j+=3){
             const du=head0[j]-origin0[0],dv=head0[j+1]-origin0[1];
             p[j]=foot[0]+du*c-dv*s;p[j+1]=foot[1]+du*s+dv*c;
             p[j+2]=foot[2]+head0[j+2]-origin0[2];
           }
           box=headBox(view,mesh);
           totals.peakCrop=Math.max(totals.peakCrop,box.crop);
           if(box.crop)totals.crop++;
         }
         const step=i?spread(view.eye,last.eye):0,turn=i?Math.abs(view.pitch-last.pitch):0;
         const close=spread(view.eye,actor.eyeWorld);
         totals.peak=Math.max(totals.peak,step);totals.min=Math.min(totals.min,close);
         const mark=k=>{fail.push([i,k]);totals[k]++;};
         if(Math.abs(angle(fp.yaw-view.yaw))>1e-6)throw Error('擅自改变朝向');
         if(!view.third||close<.742)mark('first');
         if(step>.55)mark('step');
         if(turn>.139)mark('turn');
         if(bridge&&pitch>-.4&&view.pitch< -1.1)mark('overhead');
         if(make.hits(view.eye))mark('clip');
         if(body&&make.hits(sight))mark('hit');
         if(body&&last){
           const root=spread(foot,last.foot),eyes=spread(sight,last.sight);
           if(root>.21)mark('body');if(eyes>.21)mark('eye');
           totals.peakBody=Math.max(totals.peakBody,root);totals.peakEye=Math.max(totals.peakEye,eyes);
         }
         const room=F.roomAt(q.u,q.v,lv)?.id;
         let solids;
         if(contact&&i%solidStep===0&&(!corner||i<N)){
           if(body){
             // 固定在墙边时，原地转身不改变骨架形状。按第一个位置变换整套
             // 蒙皮网格。跨门行走时每个落脚点的尾巴卷曲程度不同，重新装配。
             if(!corner||!fixedContact){
               actor.frame.face=null;
               const posed=process.argv.includes('--pair')?R.pair(actor,false):R.draw(actor,false,false);
               fixedContact=scan(posed,actor,foot);
               baseAngle=rad;
             }
             solids=fixedContact(foot,Math.cos(rad-baseAngle),Math.sin(rad-baseAngle));
             solids.fold=actor.frame.headMove.roomFold;
           }else solids=contact(foot,c,s);
           totals.sampled++;
           if(solids.count){totals.touching++;totals.contacts+=solids.count;}
         }
         rows.push({i,q,foot,sight,box,room,solids,boom:fp.wallView,yaw:view.yaw,pitch:view.pitch,eye:view.eye,third:view.third,step,turn,close});totals.frames++;
       }
       if(fail.length)issues.push({id,sign,sp,fail:fail.length,first:fail[0]});
       if(out)fs.writeFileSync(path.join(out,[id,sp,sign].join('_')+'.json'),clean({rows,fail}));
       totals.paths++;
     }
   }
   if(costs?.length){
     // 只计姿态避让和机位求解。房间烘焙、GPU 绘制、测试用的几何核对均另算。
     costs.sort((a,b)=>a-b);
     const mark=p=>costs[Math.floor((costs.length-1)*p)];
     totals.ms={n:costs.length,p50:mark(.5),p95:mark(.95),p99:mark(.99),peak:mark(1)};
   }
   console.log(clean({totals,issues}));
   if(process.argv.includes('--strict')&&(issues.length||totals.touching||totals.crop))process.exitCode=1;
 }else{
const total={runs:0,frames:0,close:0,clipped:0,cropped:0,blocked:0,oversteps:0,jerks:0,stuck:0};
const passages=process.argv.includes('--passages');
const sites=passages?F.PASS.map((entry,i)=>{
  const [x0,y0,x1,y1]=entry.r;
  const [x,y]=F.toW(entry.F,(x0+x1)/2,(y0+y1)/2);
  return {id:'door'+i,at:[x,y,entry.lv],spot:{u:x+1,v:y},activity:'passage'};
}):stations.map(placement);
for(const pr of sites)for(const sp of names){
  const [x,y,lv]=pr.at,s=pr.sleeper||pr.spot||pr.basin;
  pr.floor=make.surf(x,y,F.Z[lv]+1.38).z;
  const start=Math.atan2(s.v-y,s.u-x);
  assert(Number.isFinite(pr.floor)&&!make.blocked(x,y,pr.floor),'站点被占 '+pr.id);
  const parts=passages||pr.activity==='desk'||pr.activity==='tele'?['stand']:process.argv.includes('--stand')?['stand','seat']:['seat'];
  for(const part of parts){
    let {actor,fp,mesh}=render(pr,sp,{part,t:1.36,yaw:start});
    const a=fp.hearth?.face??fp.yaw;
    if(opt('entry-pitch')!=null)fp.pitch=+opt('entry-pitch');
    Object.assign(fp,{_hero:actor,camD:high?(+S.worldZoom||22):D,boom:Number(high),highTilt:0,last:1000});make.frame(fp);
    const rows=[],fail=[];
    const probes=[];
    if(observe&&!motion&&!approach&&part==='seat'){
      const [u,v]=actor.frame.fore;
      for(const p of [u,u.map((x,j)=>(x+v[j])*.5),v])probes.push(P.EQUIPMENT.world(actor.frame,p));
    }
    const rear={checked:0,covered:0,out:0,sides:0,missing:0};
    let clippedHead=0,top=0,ratio=0,side=0;
    let last=null,yawTotal=0,maxStep=0,maxTilt=0,minEye=1e4,minD=1e4,maxError=0,minMesh=1e4,highest=-1e4;
    for(const {p} of mesh.batches)for(let j=2;j<p.length;j+=3)highest=Math.max(highest,p[j]);
    const home=fp.hearth;
    const walk=[];
    if(approach&&part==='seat'){
      let z=pr.floor;
      for(let i=0;i<=+(opt('stride')||61);i++){
        const u=x-i*.051*Math.cos(start),v=y-i*.051*Math.sin(start),level=make.surf(u,v,z+.582);
        if(!Number.isFinite(level.z)||Math.abs(level.z-z)>.588||make.blocked(u,v,level.z))break;
        z=level.z;walk.unshift({...pr,at:[u,v,lv],floor:z});
      }
      assert(walk.length,'起步点被占用');
    }
    for(let i=0;i<=(walk.length?walk.length-1:motion&&part==='seat'?60:automatic?0:N);i++){
      if(walk.length){
        const r=render(walk[i],sp,{part:'stand',t:i/60,yaw:start});
        actor=fp._hero=r.actor;mesh=r.mesh;fp.q=r.fp.q;fp.hearth=null;
      }else if(motion&&part==='seat'){
        const before=edges&&motion==='enter'?8:0;
        const outside=i<before||edges&&motion==='rise'&&i>37;
        const r=render(pr,sp,{part:outside?'stand':motion,t:Math.max(0,(i-before)/60),yaw:start});
        actor=fp._hero=r.actor;mesh=r.mesh;
        fp.hearth=outside?null:Object.assign(home,r.fp.hearth);
      }
      if(!fp.hearth&&process.argv.includes('--body')&&(walk.length||motion||!i)){
        make.protectBody(actor);actor.eyeWorld=P.EQUIPMENT.world(actor.frame,actor.frame.eye);
        actor.frame.face=null;mesh=R.draw(actor,false,false);
      }
      const yaw=automatic?actor.gaze?.yaw??fp.yaw:a+i*2*Math.PI/N;
      const c=make.resolve(yaw,automatic?actor.gaze?.pitch??fp.pitch:pitch,automatic);
      const step=last?spread(c.eye,last.eye):0,tilt=last?Math.abs(c.pitch-last.pitch):0;
      const expected=automatic&&fp.hearth?.kind!=='view'?fp.yaw:yaw;
      const turn=last?angle(c.yaw-last.yaw):0,delta=angle(c.yaw-expected);
      const near=spread(c.eye,actor.eyeWorld),avatar=clearto(c.eye,mesh.batches);
      minMesh=Math.min(minMesh,avatar);
      assert(c.eye.every(Number.isFinite)&&Number.isFinite(c.pitch+c.yaw),'视角坐标无效');
      const issue=name=>{total[name]++;fail.push([i,name]);};
      if(c.third<1||near<.74||avatar<.139)issue('close');
      if(make.hits(c.eye))issue('clipped');
      if(step>.55)issue('oversteps');
      if(tilt>.139||Math.abs(turn)>.174)issue('jerks');
      if(Math.abs(delta)>.58)issue('stuck');
      yawTotal+=turn;maxStep=Math.max(step,maxStep);maxTilt=Math.max(tilt,maxTilt);minD=Math.min(minD,c.third);minEye=Math.min(minEye,near);maxError=Math.max(maxError,Math.abs(delta));
      const sight=probes.length?probes.map(h=>clearSight(c,h,mesh.head)):undefined;
      if(sight&&Math.abs(angle(yaw-a))<.794&&i<N){
        rear.checked++;rear.out+=Number(sight[1]<0);rear.covered+=Number(!sight[1]);
        rear.sides+=Number(sight[0]<1)+Number(sight[2]<1);
        if(sight.every(x=>x<1))rear.missing++;
      }
      const box=framing?headBox(c,mesh):null;
      if(box){
        top=Math.max(top,box.top);side=Math.max(side,box.side);ratio=Math.max(ratio,box.crop);
        if(box.crop){
          clippedHead++;
          if(automatic&&D===4)issue('cropped');
        }
      }
      rows.push({i,box,at:[fp.q.u,fp.q.v,fp.q.z],room:F.roomAt(fp.q.u,fp.q.v,fp.q.lv)?.id,yaw,actual:c.yaw,pitch:c.pitch,third:c.third,step,near,turn,delta,avatar,eye:c.eye,sight});last=c;total.frames++;
    }
    const gap=spread(rows[0].eye,rows.at(-1).eye);
    if(!automatic&&(Math.abs(yawTotal-2*Math.PI)>.11||gap>.24))total.blocked++;
    const label=[pr.id,sp,part].join('-');
    const report={label,crop:framing?{clippedHead,top,side,ratio}:undefined,rear:probes.length?rear:undefined,pos:actor.frame.origin,eye:actor.eyeWorld,height:actor.frame.height,ceil:make.ceilAt(...actor.frame.origin.slice(0,2),lv),yawTotal,gap,maxError,minEye,minD,minMesh,highest,maxStep,maxTilt,fail:fail.length,first:fail[0]};
    console.log(clean(report));
    if(out)fs.writeFileSync(path.join(out,label+'.json'),clean({report,fail,rows}));
    total.runs++;
  }
}
console.log(clean(total));
if(process.argv.includes('--strict')&&(total.close||total.clipped||total.cropped||total.blocked||total.oversteps||total.jerks||total.stuck))process.exitCode=1;
}
