// node scripts/test-field-controls.cjs [--all] [--dense] [--harvest] [--vessels] [--rim] [--reeds=目录] [--fixtures] [--swing] [--revisit] [--aspect=.78] [--compact] [--scenery] [--blades] [--winds] [--palms=目录 --samples=96 --shaft-all --contact]
// 使用正式地图、碰撞体、拾取号、动作和手部网格。纯 CPU，水窖与材料只在隔离对象中变动。
'use strict';
require('node:os').setPriority(16);
const assert=require('node:assert/strict');
const castle=require('./isolated-castle.cjs')(),{P,load,context}=castle;
require('./load-landscapes.cjs')(context);
for(const n of ['coffee3d','fishdex','aqua3d','angling'])load('js/'+n);
load('art/walkableRooms');load('js/homeGrid');
let now=0;context.performance={now:()=>now};
P.ui={toast(){}};
const R=require('./inspect-traveler.cjs')();
require('./load-landscapes.cjs')(R.ctx);
Object.assign(P,{TRAVEL_KIT:R.P.TRAVEL_KIT,EQUIPMENT:R.P.EQUIPMENT,PROTAGONIST:R.P.PROTAGONIST,SPECIES:R.P.SPECIES,HOME_PETS:R.P.HOME_PETS});
load('js/island',src=>src.replace('  function voxels() {','  function voxels() { if(vox)return vox;')
  .replace('  PP.isle = {',`  PP.fieldQA={
    start(id,m){
      S().dest=id;const b=voxStart(m,id);
      fillVox(b,null);vox=b.V;navC=null;navB=null;fp={q:{lv:1},keys:new Set(),p:{}};
      return nav();
    },
    bind(a){fp=a},frame(t){if(!actInScene(t,false))throw Error(fp._herr);return fp._hero},
    camera(d,high=false,aspect=1){
      L={vw:802*aspect,vh:802};Object.assign(S(),{fpDist:d,worldHigh:high,worldZoom:d,fpFov:78,reduceMotion:true});
      fp._cam=fp._camT=null;fp.last=performance.now();fp.camD=d;
      return fpCam();
    },
    surf,navH,fieldHot,fieldFace,fieldUse,fpRange
  }; PP.isle = {`));
const T=P.fieldQA,D=P.DEST;
const E=castle.econ,F=P.FIELDWORK,art=P.FIELD_ART;
E.fieldwork={};E.bag={};P.save={soon(){}};P.G.save.econ=E;
P.econ.E=()=>E;
// 离线人体和岛屿工位来自两个隔离环境。交接在同一份临时账本上发生，角色收工后仍提着该手艺的材料。
Object.assign(R.P,{econ:P.econ,FIELDWORK:F});
P.G.save.settings??={};
const K=2.83/1.155;
const diff=(a,b)=>Math.hypot((a[0]-b[0])*K,(a[1]-b[1])*K,a[2]-b[2]);
const dense=process.argv.includes('--dense'),all=process.argv.includes('--all');
const who=all?Object.keys(P.SPECIES):['cat','chick','hippo','penguin','hamster','polarbear','bat','crab'].filter(id=>P.SPECIES[id]);
const arg=key=>process.argv.find(p=>p.startsWith('--'+key+'='))?.split('=')[1];
const aspect=Number(arg('aspect')||1);
assert(aspect>0&&Number.isFinite(aspect));
const harvest=process.argv.includes('--harvest');
const blades=process.argv.includes('--blades');
const scenery=process.argv.includes('--scenery');
const reedProbe=arg('reeds')&&require('./field-reed-contact.cjs')(P,arg('reeds'),R);
const wetRim=process.argv.includes('--rim')&&require('./field-fluid-clip.cjs');
const sets=(arg('ids')||(harvest?Object.keys(F.book).join(','):'mountain,jungle,desert,academy,antarctic,snow')).split(',');
const active=(arg('species')||'').split(',').filter(Boolean);
if(active.length)who.splice(0,who.length,...active);
const season=arg('season')||'summer';
const palmDir=arg('palms'),samples=+(arg('samples')||96);
const palms=palmDir&&require('./check-palm.cjs')(R.P,{count:samples,species:who.length});
if(palms)assert(Number.isInteger(samples)&&samples>=12,'掌指检查至少需要 12 个采样间隔');
const clean=(obj)=>JSON.stringify(obj,(_,v)=>typeof v==='number'?+v.toFixed(6):v);
function jobs(id){
 const map=new Map,s=F.sites(id),now=Date.now();
 let state=F.make(id,now,season,.327);
 for(let n=0;n<38&&!state.done;n++){
   const site=s[F.guide(id,state)];
   if(harvest?(!site.crank&&site.kind!=='stove'):(site.crank||site.kind==='stove'))map.set(site,state);
   const next=F.resolve(site,state,now);state=next.s;
 }
 assert(state.done,id+' 未通关');
 if(harvest){
   const manual=[...map];
   // 实机每次校准只取当天风向。四面都要查，避免旗尾恰好向外时漏测扫过头顶的路径。
   if(id==='antarctic'&&process.argv.includes('--winds')){
     const init=map.get(s[0]);assert(init&&!init.done);
     return [0,1,2,3].map(key=>[s[0],{...init,key},'-wind'+key]);
   }
   if(id==='lake'){
     const episode=F.make(id,now,season,.327);
     const bed=F.resolve(s[0],episode,now).s;
     manual.push([s[0],episode,'-take']);
     if(reedProbe)for(const site of s.slice(1)){
       manual.push([site,state,'-move']);
       if(process.argv.includes('--revisit')){
         const lift=F.resolve(site,state,now).s;
         assert(lift.care&&lift.load===1&&lift.form===3-site.i);
         manual.push([s[lift.form],lift,'-again']);
       }
     }
     for(const site of s.slice(1))manual.push([site,bed,'-plant']);
   }
   if(id==='beach')manual.push([s[2],state,'-mother']);
    if(id==='sea')manual.push([s[0],F.make(id,now,season,.327),'-listen']);
   return manual;
 }
 return id==='snow'?[...map,[s[2],state]]:map;
}
const {hit,tree,box,query}=require('./nearby-triangles.cjs');

assert(hit([0,0,0],[1,0,0],[0,1,0],[.1,.1,-1],[.1,.1,1],[2,2,1]));
assert(!hit([0,0,0],[1,0,0],[0,1,0],[.8,.8,-1],[.8,.8,1],[2,2,1]));

function ray(mesh,eye,yaw,pitch,bound=30){
 const dx=Math.cos(yaw)*Math.cos(pitch),dy=Math.sin(yaw)*Math.cos(pitch),dz=K*Math.sin(pitch);
 let near=bound,hit=null;
 for(const m of mesh){
  const p=m.p;
  for(let j=0;j<p.length;j+=9){
   const x=p[j],y=p[j+1],z=p[j+2],ax=p[j+3]-x,ay=p[j+4]-y,az=p[j+5]-z,
         bx=p[j+6]-x,by=p[j+7]-y,bz=p[j+8]-z;
   const hx=dy*bz-dz*by,hy=dz*bx-dx*bz,hz=dx*by-dy*bx;
   const det=ax*hx+ay*hy+az*hz;if(Math.abs(det)<1e-12)continue;
   const sx=eye[0]-x,sy=eye[1]-y,sz=eye[2]-z;
   const u=(sx*hx+sy*hy+sz*hz)/det;
   if(u<0||u>1)continue;
   const a=sy*az-sz*ay,b=sz*ax-sx*az,c=sx*ay-sy*ax;
   const v=(dx*a+dy*b+dz*c)/det;
   if(v<0||v+u>1)continue;
   const t=(bx*a+by*b+bz*c)/det;if(t<.012||t>=near)continue;
   near=t;hit={pk:m.m[j/3]>>5,t,point:[eye[0]+dx*t,eye[1]+dy*t,eye[2]+dz*t]};
  }
 }
 return hit;
}


function surfaces(m,site,grips,c,bootZ,omit){
 const faces=[],vec=j=>[m.p[j],m.p[j+1],m.p[j+2]],d=Math.hypot(site.x-site.u,site.y-site.v);
 const cx=(site.y-site.v)/d,sx=(site.u-site.x)/d;
 for(let j=0;j<m.p.length;j+=9){
  if(omit&&j>=omit.prev&&j<omit.end)continue;
  const pk=m.m[j/3]>>5,env=pk!==site.pk;
  // 另检近处非工作台的实景。脚底与地砖、砂土接触属于站立，踝部以上仍逐面相交。
  if(env){
    if(!scenery||bootZ===undefined)continue;
    const p=m.p;
    if(Math.max(p[j+2],p[j+5],p[j+8])<bootZ+.28||Math.min(p[j+2],p[j+5],p[j+8])>bootZ+7.2)continue;
    if(Math.max(p[j],p[j+3],p[j+6])<site.x-2.63||Math.min(p[j],p[j+3],p[j+6])>site.x+2.63)continue;
    if(Math.max(p[j+1],p[j+4],p[j+7])<site.y-2.63||Math.min(p[j+1],p[j+4],p[j+7])>site.y+2.63)continue;
  }
  const q=box(vec(j),vec(j+3),vec(j+6));
    if(blades||site.kind==='reed'||site.kind==='basket')q.material=m.m[j/3]&31;
  if(env){
    // 一个坡面可跨过双脚。仅按三角形最高点筛选会把另一端接地的鞋底算成脚踝埋入。
    // 在脚踝平面逐边裁切，再与实际服装及毛发网格求交。
    const z=bootZ+.28,loop=[q.a,q.b,q.c],above=[];
    for(let i=0;i<3;i++){
      const a=loop[i],b=loop[(i+1)%3];
      if(a[2]>=z)above.push(a);
      if((a[2]>z&&b[2]<z)||(a[2]<z&&b[2]>z)){
        const f=(z-a[2])/(b[2]-a[2]);
        above.push([a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f,z]);
      }
    }
    for(let i=1;i<above.length-1;i++){
      const part=box(above[0],above[i],above[i+1]);
      part.environment=[pk,m.m[j/3]&31,j/9];faces.push(part);
    }
    continue;
  }
  const at=(p,g,side)=>{
    const x=p[0]-g[0],y=p[1]-g[1],z=(p[2]-g[2])/K;
    const vertical=c.vertical(side),lat=x*cx+y*sx,toward=cx*y-sx*x;
    const sn=Math.sin(c.lean(side)),cs=Math.cos(c.lean(side));
    const radial=vertical?Math.hypot(lat,toward*cs-z*sn):Math.hypot(toward,z);
    const l=vertical?(toward*sn+z*cs)*K:lat;
    return Math.abs(radial-c.radius(side))<.00001&&Math.abs(l)<(vertical?.317:.167);
  };
  if(grips)for(let i=0;i<2;i++){
    const side=i?1:-1,g=grips[i];
    if(g&&[q.a,q.b,q.c].every(p=>at(p,g,side)))q.handle=i;
  }
  if(harvest&&site.kind==='bucket'){
    // 只放行与左右手相对应的两个外侧耳把。内腔、桶壁、皮吊带和袖子仍按实物检查。
    const seat=art.bucketSeat,z=D.surfZ(site.id,site.u,site.v);
    for(const n of [-1,1])if([q.a,q.b,q.c].every(p=>{
      const offset=(p[0]-site.u)*cx+(p[1]-site.v)*sx-seat.x;
      const y=(p[1]-site.v)*cx-(p[0]-site.u)*sx-seat.y;
      const h=(p[2]-z-seat.h)/seat.scale;
      return n*offset*K/seat.scale>.457&&Math.abs(y)<.078&&h>-.317&&h<.352;
    }))q.handle=n<0?0:1;
  }
  faces.push(q);
 }
 const root=tree(faces);root.handles=faces.filter(q=>q.handle!=null).length;
 return root;
}
function inspect(batch,site,base,moving,part,totals,label,ground,blade){
 const {p,t}=batch,I=t.I;
 const end=[Math.max(base.X,moving.X),Math.max(base.Y,moving.Y),Math.max(base.Z,moving.Z)];
 const start=[Math.min(base.x,moving.x),Math.min(base.y,moving.y),Math.min(base.z,moving.z)];
 let j;
 function hit(q){
  const tag=part||t.slots[t.muscle[I[j]]],h=/^(finger|thumb|paw)(L|R)/.exec(tag);
  if(h&&q.handle===(h[2]==='L'?0:1)){totals.touch++;return}
  const d=Math.hypot(site.x-site.u,site.y-site.v),cx=(site.y-site.v)/d,sx=(site.u-site.x)/d;
  const xyz=q=>[(q[0]-site.u)*cx+(q[1]-site.v)*sx,(q[1]-site.v)*cx-(q[0]-site.u)*sx,q[2]-ground];
  // 只将拇指和指尖与对应花药、果壳、摘取部位的接触计为触碰。袖口、手背或非工作手照常查穿插。
  if(!q.environment&&harvest&&/^(?:finger|thumb)R/.test(tag)){
    const g=art.gatheringAt({site,load:0,after:{load:1}});
    if(g&&!g[3]&&[q.a,q.b,q.c].some(p=>{
      const [x,y,z]=xyz(p);
      return Math.abs(x-g[0])<.169&&y>g[1]-.318&&y<g[1]+.079&&Math.abs(z-g[2])<.377;
    })){totals.touch++;return;}
  }
  if(part==='fieldReeds'&&!q.environment&&q.material===P.g3.MAT.soil&&site.kind==='reed'){
    // 新苇只允许根须进入实测苗穴表层。手、秆、花叶、竹槽、周围石面一概照常检查。
    const a=art.reedSeat(site.i),dx=a.scale*2.76*Math.sin(a.turn)*Math.cos(a.pitch)/K,dy=a.scale*2.76*Math.sin(a.pitch)/K;
    if([0,1,2].every(i=>{
      const [X,Y,Z]=xyz(vec(3*I[j+i]));
      return Math.hypot(X-a.x-dx,Y-a.y-dy)<.076&&Z<.459&&Z>-.013;
    })){totals.touch++;return;}
  }
  if(blade&&!q.environment){
    // 刀尖只准切进松土或相应盐堆。盆沿、手、苇叶等不在例外内。
    const soil=part==='fieldSpade'&&q.material===P.g3.MAT.soil;
    const salt=part==='fieldScoop'&&(q.material===P.g3.MAT.flat||q.material===P.g3.MAT.metal);
    if((soil||salt)&&Math.abs(blade.now-blade.hit)<.148){
      const [x,y,z]=blade.point;
      for(let i=0;i<3;i++){
        const [X,Y,Z]=xyz(vec(3*I[j+i]));
        if(Math.hypot(X-x,Y-y)<.183&&Math.abs(Z-z)<.238){
          if(blade.now===blade.hit)blade.touch=true;
          totals.touch++;return;
        }
      }
    }
  }
  if(reedProbe&&!q.environment)reedProbe.bump(site,tag,label,q,xyz,xyz(vec(3*I[j])));
  totals.collisions++;
  totals.tags[tag]=(totals.tags[tag]||0)+1;
  if(!totals.samples[tag])totals.samples[tag]={label,environment:q.environment,triangle:[q.a,q.b,q.c].map(xyz)};
 }
 const vec=q=>[p[q],p[q+1],p[q+2]];
 loop:for(j=0;j<I.length;j+=3){
  const a=3*I[j],b=3*I[j+1],c=3*I[j+2];
  for(let i=0;i<3;i++)if((p[a+i]>end[i]&&p[b+i]>end[i]&&p[c+i]>end[i])||(p[a+i]<start[i]&&p[b+i]<start[i]&&p[c+i]<start[i]))continue loop;
  const node=box(vec(a),vec(b),vec(c));query(base,node,hit);query(moving,node,hit);
 }
}


// 用实际上传的掌指顶点检查手掌距木柄表面的余隙。中心对齐但掌指没有收拢也要报出。
function clearance(f,cloth,grips,c,row,label){
 const {t,p}=cloth,skin=[Infinity,Infinity],K2=K*K;
 const contacts=grips.map((g,i)=>{
   if(!g)return;
   const hold=f.holds[i],side=i?1:-1,lean=c.lean(side);
   const axis=c.vertical(side)?[-Math.sin(lean),0,Math.cos(lean)]:[0,-side,0];
   const radius=c.radius(side)*K;
   assert(hold&&hold.type==='wrap'&&Math.abs(hold.radius-radius)<.00001,label+' 掌径');
   assert(Math.hypot(...hold.axis.map((x,j)=>x-axis[j]))<.00005,label+' 掌轴');
   const a=Math.cos(f.yaw),b=Math.sin(f.yaw);
   return {g,dir:[axis[0]*a-axis[1]*b,axis[0]*b+axis[1]*a,axis[2]],r:radius,limit:c.vertical(side)?.291:.145*K};
 });
 for(let n=0;n<t.muscle.length;n++){
   const tag=t.slots[t.muscle[n]],m=tag&&/^(?:paw|finger|thumb)(L|R)/.exec(tag);
   if(!m)continue;
   const i=m[1]==='R'?1:0,o=contacts[i];
   if(!o)continue;
   const {g,dir,r,limit}=o,j=n*3,x=p[j]-g[0],y=p[j+1]-g[1],z=p[j+2]-g[2];
   const along=(x*dir[0]+y*dir[1])*K+z*dir[2];
   if(Math.abs(along)>limit)continue;
   const gap=Math.max(0,Math.sqrt(Math.max(0,K2*(x*x+y*y)+z*z-along*along))-r);
   skin[i]=Math.min(skin[i],gap);
 }
 for(const [i,d] of skin.entries())if(grips[i]&&d>row.skin){row.skin=d;row.loose=label+' '+i;}
}
// 掌心可与外壁、耳把接触，手腕和袖口不得穿进能盛水的内腔。把已蒙皮顶点还原到器物空间。
function innerWall(actor,cloth,head,object,row,when){
  const jug=object.key==='dryJug',v=object.transform,k=v.k*object.scale,r=v.r,center=object.at;
  const f=actor.frame;
  const radius=y=>!jug?.289+(y+.369)*.117:
    y<-.271?.194+.079*(y+.378)/.107:y<-.121?.273+.08*(y+.271)/.15:
    y<.045?.353:y<.151?.361-.036*(y-.045)/.106:y<.279?.325-.089*(y-.151)/.128:
    y<.348?.236-.034*(y-.279)/.069:.202;
  row.items=(row.items||0)+1;
  for(const mesh of [cloth,head]){
    const {t,p}=mesh;
    for(let n=0;n<p.length;n+=3){
      const q=P.EQUIPMENT.local(f,[p[n],p[n+1],p[n+2]]);
      const x=(q[1]-center[1])/k,y=(q[2]-center[2])/k,z=(q[0]-center[0])/k;
      if(Math.abs(x)>.75||Math.abs(y)>.75||Math.abs(z)>.75)continue;
      const p0=r[0]*x+r[1]*y+r[2]*z,p1=r[3]*x+r[4]*y+r[5]*z,p2=r[6]*x+r[7]*y+r[8]*z;
      if(p1<-.363||p1>(jug?.451:.298))continue;
      const d=radius(p1)-Math.hypot(p0,p2);
      if(d<.002)continue;
      const tag='inside-'+(mesh===head?'head':t.slots[t.muscle[n/3]]);
      row.collisions++;
      row.tags[tag]=(row.tags[tag]||0)+1;
      if(!row.samples[tag]||d>row.samples[tag].depth)row.samples[tag]={label:when,depth:d,triangle:[[p0,p1,p2]]};
    }
  }
}
// 架面、壶口与水线按最终送显的位置检查，不能只比较手部动画的意图。
function streamContact(actor,site,job,row,t,label,ground){
  const bucket=actor.objects.find(o=>o.key==='dryPail'||o.key==='dryJug'),f=actor.frame;
  if(!bucket)return;
  const c=(site.y-site.v)/Math.hypot(site.y-site.v,site.x-site.u),s=(site.u-site.x)/Math.hypot(site.y-site.v,site.x-site.u);
  const place=(x,y,z)=>[site.u+c*x-s*y,site.v+s*x+c*y,ground+z];
  const tip=(object,X,Y,Z)=>{
    const {scale,transform:{k,r,sx=1},at}=object;
    const d=[X*sx,Y,Z];
    const local=[2,0,1].map((n,j)=>at[j]+scale*k*(d[0]*r[n]+d[1]*r[n+3]+d[2]*r[n+6]));
    return P.EQUIPMENT.world(f,local);
  };
  const seat=art.bucketSeat;
  if(site.kind==='bucket'&&t>=seat.release&&t<.292){
    const miss=Math.max(diff(tip(bucket,0,0,0),place(seat.x,seat.y,seat.h)),
      Math.abs(bucket.scale*bucket.transform.k-seat.scale));
    row.passes=(row.passes||0)+1;
    row.jump=Math.max(row.jump||0,miss);
    if(miss>.004&&!row.transfer)row.transfer=label;
  }
  const flow=art.waterMotion(job,t);
  if(!flow.moving||t<.451||t>.597)return;
  const line=actor.objects.filter(o=>o.key==='fieldSpring');
  assert.equal(line.length,9,label+' 水柱不连续');
  const jug=bucket.key==='dryJug';
  const surface=flow.fill&&actor.objects.find(o=>o.shape.P.length===87&&o.shape.I.length===84);
  if(flow.fill)assert(surface,label+' 需有已注入的实际水面');
  const lip=jug?[.436,.493,0]:[.086,.318,.413];
  const endpoint=flow.fill?art.intake(site):site.kind==='reed'?place(.062,.117,.379):
    [site.u,site.v,ground+(site.kind==='salt'?1.402:art.height(site))];
  // 入水注到实际扇形水面中心；不能只把柱尾对准固定空桶上沿。
  const mouth=surface?tip(surface,...surface.shape.P.subarray(0,3)):tip(bucket,...lip);
  const head=tip(line[0],-.5,0,0),tail=tip(line.at(-1),.5,0,0);
  const miss=Math.max(diff(flow.fill?endpoint:mouth,head),diff(flow.fill?mouth:endpoint,tail));
  row.flows=(row.flows||0)+1;
  row.waterGap=Math.max(row.waterGap||0,miss);
  if((miss>.004||head[2]-.007<tail[2])&&!row.broken)row.broken={label,miss,head,tail};
}
// 用正式动件原点和朝向重建杆件剖面。袖口跨过轴线而各顶点在两端之外也算相交。
function shafts(a,site,w,t,marks){
  const f=a.frame,list=[];
  if(!harvest){
    const c=art.control(site,w,t);
    for(const [i,p] of marks.entries())if(p){
      const side=i?1:-1,v=c.vertical(side),angle=c.lean(side);
      const axis=v?[-Math.sin(angle),0,Math.cos(angle)]:[0,1,0],center=P.EQUIPMENT.local(f,p);
      list.push({key:'-handle'+i,center,axis,radius:c.radius(side)*K,span:v?[-.316,.294]:[-.166*K,.166*K]});
      if(v){
        list.push({key:'-base'+i,center,axis,radius:.036*K,span:[-.513,-.316]});
        list.push({key:'-cap'+i,center,axis,radius:.041*K,span:[.294,.366]});
      }else for(const s of [-1,1])list.push({key:'-collar'+i,center,axis,radius:.0485*K,span:[(.163*s-.014)*K,(.163*s+.014)*K]});
    }
  }
  for(const {at,scale,key,transform:{k,r,sx=1}} of a.objects){
    const bar=(p,q,radius)=>{
      const L=scale*k,local=v=>[2,0,1].map((n,j)=>at[j]+L*(v[0]*sx*r[n]+v[1]*r[n+3]+v[2]*r[n+6]));
      const center=local(p),d=local(q).map((x,j)=>x-center[j]),size=Math.hypot(...d);
      if(size>.00001)list.push({key:'-'+key,center,axis:d.map(x=>x/size),radius:radius*L,span:[0,size]});
    };
    if(['fieldSpade','fieldHook','fieldScoop'].includes(key)){
      const end=key==='fieldHook'?.141:.077,start=end*(key==='fieldHook'?.76:.78);
      bar([-end,0,0],[-start,0,0],.061);bar([-start,0,0],[.311,0,0],.054);bar([.311,0,0],[.463,0,0],.054);
    }else if(key==='fieldReeds'){
      bar([0,-.224,0],[0,.211,0],.107);
    }else if(key==='felt'){
      bar([.0585,-1.312,.0367],[.044,-.725,.018],.054);bar([.044,-.725,.018],[0,0,0],.054);
    }else if(key==='dryPail'||key==='dryJug'){
      const jug=key==='dryJug',[x,y,z]=jug?[-.747,.084,-.081]:[-.742,.052,-.091],h=jug?.116:.131;
      bar([x,y-h,z],[x,y+h,z],jug?.049:.04);
    }
  }
  return list;
}
const reports=[],rigid=new Map;
for(const id of sets){
 let m=D.build(id,{season,snow:season==='winter',furn:[],finishes:{},deco:[]});
 T.start(id,m);
 if(process.argv.includes('--compact')){
   // 站立和碰撞已经从完整正式网格建立。后续逐面复查只用坐标、拾取号和材质，双精度保留原值。
   m={p:new Float64Array(m.p),m:new Float64Array(m.m)};
   global.gc?.();
 }
 // 动态几何使用和真实地形相同的三角网。掌心和器座共用设计标高，不把二者混在一起。
 const datum=(x,y)=>D.surfZ(id,x,y);
 const floor=require('./field-ground.cjs')(D,id);
 for(const [site,state,event=''] of jobs(id)){
  const k=site.kind,{u,v,x,y}=site,z=T.surf(x,y,T.navH(1,x,y)+.61).z,ground=datum(u,v),yaw=Math.atan2(v-y,u-x);
  const drinking=!!state.done&&k==='stove';
  const label=id+'-'+k+site.i+(drinking?'-cup':'')+event;
  if(arg('station')&&!arg('station').split(',').includes(label))continue;
  const row={label,stand:[x,y,z],ground,arms:0,skin:0,poses:0,maxGap:0,gaps:0,drift:0,aim:{},edge:1,touch:0,tags:{},samples:{},collisions:0};
  E.fieldwork[id]=state;
  const marks=(work,t)=>[-1,1].map(side=>{
    if(harvest&&(side<0||!art.gatheringAt(work)))return null;
    if(side<0&&(k==='stove'||id==='mountain'&&state.load))return null;
    const q=art.grip(work,t,side);return [u+q[0],v+q[1],ground+q[2]];
  });
  const base=surfaces(m,site,null,null,z);
  const resting=new P.g3.Mesh();
  art.moving(resting,id,floor,{t:1.067,player:site,season});
  let registry;
  for(const sp of who){
    E.fieldwork[id]=state;
    if(process.argv.includes('--compact')){
      const rss=process.memoryUsage.rss();
      if(rss>416*1048576)global.gc?.();
      if(arg('maxMiB'))assert(process.memoryUsage.rss()<=+arg('maxMiB')*1048576,'超过指定内存，本批请排互斥');
    }
    now=1200;const p=R.pet(sp);p.action='fp';
    const a={p,q:{u:x,v:y,z,lv:1},keys:new Set(),yaw,pitch:-.23,bob:0,planted:true};
    T.bind(a);T.fieldFace(site);
    T.frame(now);
    const hint=T.fieldHot(site.pk);
    for(const [d,high] of [[0,false],[6,false],[24,true]]){
      if(process.argv.includes('--fast'))break;
      const cam=T.camera(d,high,aspect);
      const hit=ray([m,resting],cam.eye,cam.yaw,cam.pitch,62);
      if(hit?.pk!==site.pk||!!cam.third!==(d>0))row.aim[d]=(row.aim[d]||[]).concat([[sp,hit?.pk,cam.third]]);
    }
    T.fieldUse(hint);
    assert(a.work,label+' '+JSON.stringify({hint,phase:T.fpRange(hint),dest:P.isle.dest(),origin:a.q,ground}));
    const job=a.work;assert.equal(!!job.drinking,drinking);
    if(palms){
      const inspect=palms.action(sp,label);
      for(let j=0;j<=samples;j++){
        now=job.t0+j*job.dur/samples;
        if(j/samples>=job.hit)E.fieldwork[id]=job.after;
        const actor=T.frame(now);
        const bars=shafts(actor,site,job,j/samples,marks(job,j/samples));
        inspect(actor,j,samples,bars);
        if(process.argv.includes('--contact')){
          const d=R.draw(actor,false,false),surface=require('./surface-contact.cjs');
          const batch=surface.propBatches(actor,d);
          const gear=actor.objects.map(({key},i)=>/^(fieldSpade|fieldHook|fieldScoop|dryJug|dryPail|felt|fieldTea|fieldReeds)$/.test(key)?i:-1).filter(i=>i>=0);
          const overlaps=gear.length?surface.overlap(d.cloth,gear.map(i=>batch[i])):[];
          const m=R.P.FOLK_BODY.clothPose(actor.frame),shaft=require('./check-shaft.cjs');
          const gap=bars.map(b=>shaft(m,b));
          const samplesByHand=actor.frame.fore.map((fore,i)=>{
            const f=actor.frame,sub=(a,b)=>a.map((x,i)=>x-b[i]),h=f.holds?.[i]||{};
            return {fore,wrist:f.wrists[i],elbow:f.elbows[i],shoulder:f.shoulders[i],h,
              polar:bars.map(({center,axis})=>{
                const v=sub(f.wrists[i],center),z=v.reduce((t,d,k)=>t+d*axis[k],0);
                return [z,Math.sqrt(Math.max(0,v.reduce((s,d)=>s+d*d,0)-z*z))];
              })};
          });
          (palms.result.sample||=[]).push({label,sp,j,gap,bars,overlaps,samplesByHand});
          for(const [part,hits] of overlaps.entries()){
            palms.result.bodyTools=(palms.result.bodyTools||0)+1;
            const names=Object.keys(hits).filter(k=>!/^(?:finger|thumb|paw)[LR]/.test(k));
            if(!names.length)continue;
            const bad=palms.result.failed.actualTool||={n:0,examples:[]};
            bad.n++;
            if(bad.examples.length<6)bad.examples.push({label,sp,j,tool:actor.objects[gear[part]].key,names});
          }
        }
        if(j===Math.round(samples*.5))R.pair(actor,false);
      }
      row.poses+=samples+1;
      continue;
    }
    const ticks=dense?Array.from({length:41},(_,j)=>j*.025):process.argv.includes('--fast')?[.165,.339,.515,.783]:[.086,.127,.172,.238,.374,.527,.664,.814,.876,.914];
    if(harvest)ticks.push(job.hit);
    if(reedProbe){
      if(process.argv.includes('--swing')&&!dense)ticks.push(0,.178,.2,.218,.25,.325,.525,.625,.675,.725,.8,.825,1);
      const seat=art.rack(site);
      if(seat&&art.gatheringAt(job))for(const t of [seat.release,seat.settle])ticks.push(t-1e-5,t+1e-5);
      ticks.push(job.hit-.011,job.hit-.00001,job.hit+.00001,job.hit+.011);
      ticks.sort((a,b)=>a-b);
    }
    if(wetRim&&(k==='jar'||k==='tide'||k==='basket'))ticks.push(.303,.317,.334,.3521,.357,.381,.391,.444,.491,.544,.559,.614,.629,.649,.659);
    if(k==='bucket'&&process.argv.includes('--vessels'))ticks.push(art.bucketSeat.release+.00001);
    // 放下铲子、松手并结束角色动作后，按正式存档重画两岸，不能把刚取走的苗复制在原位。
    if(!registry&&reedProbe&&id==='lake'&&k==='reed'){
      const stored=JSON.parse(JSON.stringify(job.after)),donor=stored.care&&stored.start;
      if(donor){
        E.fieldwork[id]=stored;
        const from=F.sites(id)[donor],post=new P.g3.Mesh();
        const stubs=reedProbe.layer({...job,site:from},1,()=>art.moving(post,id,floor,{t:5,season,player:from}));
        assert(!stubs.segments.some(s=>s.key==='fieldReeds'),label+' 移走的根束重新出现');
        assert(post.p.length>0);
        const to=F.sites(id)[stored.form],roots=new P.g3.Mesh();
        const seat=reedProbe.layer({...job,site:to},1,()=>art.moving(roots,id,floor,{t:5,season,player:to}));
        assert.equal(seat.segments.filter(s=>s.key==='fieldReeds').length,stored.count===0?0:1,label+' 未栽插先出现或栽后消失');
        row.detached=donor;
      }
    }
    if(!registry)registry=ticks.map(t=>{
      const dyn=new P.g3.Mesh(),grips=marks(job,t),c=harvest?null:art.control(site,job,t);
      if(reedProbe)E.fieldwork[id]=t>=job.hit?job.after:state;
      const draw=()=>art.moving(dyn,id,floor,{t:1.2+t*job.dur*.001,season,player:site,work:job,progress:t});
      const fixtures=reedProbe?reedProbe.layer(job,t,draw):draw();
      if(reedProbe)reedProbe.verifyRoot(site,fixtures,dyn,m,label+' '+t);
      const motion=surfaces(dyn,site,harvest?null:grips,c);
      // 实际器座、已栽苇根与动态部件按已提交的三角面复核。只排除自身的一段顶点。
      if(reedProbe&&process.argv.includes('--fixtures'))for(const seg of fixtures.segments){
        const shell=surfaces(dyn,site,null,null,null,seg),p=dyn.p.slice(seg.prev,seg.end);
        const bind={I:Array.from({length:p.length/3},(_,i)=>i)};
        inspect({p,t:bind},site,base,shell,seg.key,row,'落座 '+t,ground);
        row.parked=(row.parked||0)+1;
      }
      if(!harvest)assert(motion.handles>0,label+" 几何中没有木柄");
      return {t,grips,motion,c,fixtures};
    });
    for(const {t,grips,motion,c,fixtures} of registry){
      row.poses++;
      now=job.t0+t*job.dur;
      // 收工后不再走 work 分支，角色从自己的背包读取在手物。命中帧起必须提交实际新状态。
      if(reedProbe)E.fieldwork[id]=t>=job.hit?job.after:state;
      const actor=T.frame(now),f=actor.frame,cam=T.camera(0,false,aspect),once=sp+' '+t;
      assert(actor.lines.length===0,'临时杆');
      if(process.argv.includes('--vessels'))streamContact(actor,site,job,row,t,once,ground);
      if(wetRim)wetRim.inspect(actor,art.waterMotion(job,t),row,once);
      if(reedProbe)reedProbe.observe(actor,job,t,site,ground,label,sp,fixtures);
      const drift=diff(f.origin,[x,y,z]);
      if(drift>row.drift){row.drift=drift;row.move=once;}
      const pressing=harvest?(k==='chime'?t>=.36&&t<=.472:t>=.419&&t<=.649):
        drinking?t>=.146&&t<=.336:t>=.15&&t<=.85;
      if(pressing)for(const [i,p] of grips.entries())if(p){
        const d=diff(P.EQUIPMENT.world(f,f.fore[i]),p);
        if(d>row.maxGap){row.maxGap=d;row.worst=once+' '+i;}
        if(d>.00001)row.gaps++;
        row.arms++;
        const at=R.project(actor,p,802*aspect,802,cam.fov,cam);
        const edge=Math.min(at.u,1-at.u,at.v,1-at.v);
        if(edge<row.edge){row.edge=edge;row.out=once+' '+i;}
      }
      if(process.argv.includes('--arms'))continue;
      const {head,cloth,batches}=R.draw(actor,false,false);
      if(pressing&&!harvest)clearance(f,cloth,grips,c,row,once);
      for(const o of actor.objects.filter(a=>blades&&(a.key==='fieldSpade'||a.key==='fieldScoop')||['fieldHook','felt','pouch','fieldSack','fieldSeeds','fieldKernel','fieldBlend','fieldWrapper','fieldTea','fieldNut','fieldCone','fieldBough','fieldReeds','dryPail','dryJug','fieldLine','fieldKelp','fieldBraid'].includes(a.key))){
        if(process.argv.includes('--vessels')&&(o.key==='dryPail'||o.key==='dryJug'))innerWall(actor,cloth,head,o,row,once);
        const drawn=new P.g3.Mesh();drawn.capturePet=null;
        P.EQUIPMENT.draw(drawn,{frame:f,objects:[o],lines:[]});
        // 钩尖要落在礁头或贝扣上，不得越过线圈割进珊瑚。
        if(o.key==='fieldHook'&&t===job.hit){
          const ps=drawn.p;
          let j=0;
          for(let l=3;l<ps.length;l+=3)if(ps[l+2]<ps[j+2])j=l;
          const q=ray([m],[ps[j],ps[j+1],ps[j+2]+.05],0,-Math.PI/2,.032);
          assert(q?.pk===site.pk&&Math.abs(q.t*K-.05)<.006,label+' '+once+' 钩尖悬空');
          row.knots=(row.knots||0)+1;
          row.knotGap=Math.max(row.knotGap||0,Math.abs(q.t*K-.05));
        }
        // 从毡槌最前端向音石发一条很短的射线。敲响的那一帧也必须实际贴上平整的声面。
        if(o.key==='felt'&&t===job.hit){
          const d=Math.hypot(x-u,y-v),dx=(u-x)/d,dy=(v-y)/d;
          const ps=drawn.p;
          let max=-Infinity,j=0;
          for(let l=0;l<ps.length;l+=3){
            const depth=ps[l]*dx+ps[l+1]*dy;
            if(depth>max){max=depth;j=l;}
          }
          const q=ray([m],[ps[j]-.02*dx,ps[j+1]-.02*dy,ps[j+2]],yaw,0,.028);
          assert(q?.pk===site.pk&&Math.abs(q.t-.02)*K<.002,label+' '+once+' 击槌悬空');
          row.strikes=(row.strikes||0)+1;
          row.strikeGap=Math.max(row.strikeGap||0,Math.abs(q.t-.02)*K);
        }
        const n=drawn.p.length/3;
        assert(n>0&&!((n/3)%1));
        if(!rigid.has(n))rigid.set(n,{I:Array.from({length:n},(_,i)=>i)});
        if(reedProbe&&(o.key==='fieldReeds'||o.key===art.rack(site)?.key))reedProbe.check({p:drawn.p,t:rigid.get(n)},o,cloth,head,label+' '+once);
        const blade=blades&&(o.key==='fieldSpade'||o.key==='fieldScoop')?
          {point:art.gatheringAt(job)[4],now:t,hit:job.hit,touch:false}:null;
        inspect({p:drawn.p,t:rigid.get(n)},site,base,motion,o.key,row,once,ground,blade);
        if(blade&&t===job.hit){
          const [X,Y,Z]=blade.point,d=Math.hypot(x-u,y-v),cx=(y-v)/d,sx=(u-x)/d;
          const target=[u+X*cx-Y*sx,v+X*sx+Y*cx,ground+Z];
          let gap=Infinity;
          for(let j=0;j<drawn.p.length;j+=3)gap=Math.min(gap,diff(target,drawn.p.slice(j,j+3)));
          row.impacts=(row.impacts||0)+1;row.tipGap=Math.max(row.tipGap||0,gap);
          if((!blade.touch||gap>.007)&&!row.bladeMiss)row.bladeMiss={once,gap,touch:blade.touch};
        }
      }
      inspect(head,site,base,motion,'head',row,once,ground);
      inspect(cloth,site,base,motion,null,row,once,ground);
      if(f.face?.tailMesh)inspect(batches.find(q=>q.t===f.face.tailMesh.t),site,base,motion,'tail',row,once,ground);
    }
  }
  console.log(clean(palms?{label,stand:row.stand,poses:row.poses}:row));reports.push(row);
 }
}

if(process.argv.includes('--compact'))console.log('内存峰值 MiB',Math.ceil(process.resourceUsage().maxRSS/1024));
assert(who.length&&reports.length);
if(reedProbe)reedProbe.save();
if(palms){
  palms.save(palmDir);
  console.log(clean({season,species:who.length,stations:reports.length,poses:palms.result.frames,
    shafts:palms.result.summary.shaftTest?.n||0,solidTools:palms.result.bodyTools||0,failed:Object.keys(palms.result.failed)}));
}else{
// 手掌只允许碰触自己握住的那一段木柄，袖口、头部、随身物件和另一只手不作特例。
const failures=reports.filter(r=>Object.keys(r.aim).length||r.gaps||r.bladeMiss||r.transfer||r.broken||r.rim?.crossed||r.drift>.00001||r.edge<.04||r.collisions||r.skin>.019);
const sum=k=>reports.reduce((n,r)=>n+r[k],0),max=k=>Math.max(...reports.map(r=>r[k]));
console.log(clean({season,species:who.length,stations:reports.length,poses:sum('poses'),grips:sum('arms'),
  maxGap:max('maxGap'),maxSkin:max('skin'),maxDrift:max('drift'),minMargin:Math.min(...reports.map(r=>r.edge)),
  touches:sum('touch'),collisions:sum('collisions'),failed:failures.map(r=>r.label)}));
assert.equal(failures.length,0,'野外工位接触、净空或取景存在异常');
}
