// node scripts/test-wild-space.cjs 输出目录 [--prior=旧dest3d.js] [--ids=sea,academy] [--sweep] [--bounds] [--speeds=21.25,37.5] [--hz=30] [--heroes]
// 故意让角色从各个方向直穿兽径。压力路线不绕场景障碍，另测实际可抵达的采集路。
// 用正式动作顶点、索引和三角面复核筛出的最窄时刻。全程不保存、不改写角色站位及导航点。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const [out,...args]=process.argv.slice(2);assert(out);
const arg=key=>args.find(q=>q.startsWith('--'+key+'='))?.split('=')[1];
const H=require('./wild-space-fixture.cjs')(arg('prior'));
const {herds,stand,ground,D}=H;
const heroes=args.includes('--heroes'),ids=heroes?['sea','academy']:arg('ids')?.split(',')??D.LIST;
const sweep=args.includes('--sweep'),saveBounds=args.includes('--bounds');
const R=require('./shared-pose-fixture.cjs')();
const baseline=['cat','hamster','polarbear'];
const cast=heroes?Object.keys(R.P.PET3DM.SP).filter(k=>R.P.SPECIES[k]?.coats):baseline;
const hero={};
for(const sp of cast){
  hero[sp]=R.step(sp,'walk',.7,.5,{yaw:0,pitch:0,q:{u:0,v:0,z:0,lv:1}},{id:'sea'}).a.eyeWorld;
}
const {min,max,hypot,cos,sin,abs}=Math,HZ=+(arg('hz')||30),EYE=.265,BODY=.309,K=1.155/2.83;
const round=a=>+a.toFixed(4),dist=(a,b)=>hypot(a.u-b.u,a.v-b.v);
const report={hero,HZ,EYE,BODY,frames:0,steps:0,slower:0,paceChange:0,samples:0,faces:0,terrain:0,speed:0,spin:0,failed:[],ids:{},routes:[],bounds:{}};
fs.mkdirSync(out,{recursive:true});
function metrics(){
  return {routes:0,physical:0,eye:0,body:0,covered:0,nearestBody:99,nearestEye:99,center:99};
}
const total=metrics();
function pass(id,index,spec){
  const {start,end,speed,sp,auto,label}=spec;
  const len=dist(start,end),c=(end.u-start.u)/len,s=(end.v-start.v)/len;
  herds.clear();
  const [x,y,z]=hero[sp],g=ground(id);
  const route=auto?Object.freeze({i:0,pts:Object.freeze([Object.freeze({...end,lv:1})])}):null;
  const frames=Math.ceil(len/min(speed,id==='pasture'?3.4:12)*HZ)+2,r={id,index,label,speed,sp,body:99,eye:99,visible:99,center:99};
  const feet={};
  let prev,poses=[],closest,d=0,previousPace;
  for(let i=0;i<=frames;i++){
    const u=start.u+c*d,v=start.v+s*d,q=Object.freeze({u,v,z:g(u,v)});
    const eye=Object.freeze([u+c*x-s*y,v+s*x+c*y,q.z+z]);
    const t=7.6+i/HZ;
    const a=stand(id,t,q,{eye,head:eye,route})[index];
    const state=herds.get(id)[index];
    assert(a&&state&&a.pk===7200+index,id+' 生物消失');
    if(i===0)r.species=a.id;
    if(prev){
      const speed=HZ*dist(a,prev),spin=HZ*abs(a.yaw-prev.yaw);
      report.speed=max(report.speed,speed);report.spin=max(report.spin,spin);
      if((speed>4.4||spin>7.9)&&report.failed.length<8)report.failed.push({id,label,i,speed,spin});
    }
    if(D.B[id].wl!=null&&a.z<D.B[id].wl+.138)report.terrain++;
    const near=dist(a,q),view=hypot(a.u-eye[0],a.v-eye[1],K*max(0,eye[2]-a.z-a.height));
    if(near<r.center)r.center=near;
    const frame={i,a,q,eye,near,view,fade:a.fade||0};
    if(near<3.47||view<3.47)poses.push(frame);
    if(!closest||near<closest.near)closest=frame;
    prev=a;report.frames++;
    if(d>=len-.000001)break;
    const pace=D.walkPace?.(id,Object.assign(feet,q),speed,1/HZ,route,c,s)??speed;
    assert(pace>=min(id==='pasture'?3.4:12,speed)-.001&&pace<=speed+.001);
    if(pace<speed-.001){report.slower++;r.slow=(r.slow||0)+1;}
    if(previousPace!==undefined)report.paceChange=max(report.paceChange,abs(pace-previousPace)*HZ);
    previousPace=pace;report.steps++;
    d=min(len,d+pace/HZ);
  }
  assert(d>=len-.000001,'不能因为让路而无法通过');
  // 加密最近身前后和最贴眼的时刻，避免只按动物重心的最短距离误判。
  const keep=poses.length?poses:[closest];
  let probe=keep;
  if(!sweep){
    const lens=keep.reduce((a,b)=>a.view<b.view?a:b);
    probe=keep.filter(x=>x===lens||x===closest||x.i===closest.i-1||x.i===closest.i+1);
  }
  for(const frame of probe){
    const {head,body}=H.surface(frame,report);
    if(head<r.eye){r.eye=head;r.eyeAt=frame.i;}
    if(body<r.body){r.body=body;r.bodyAt=frame.i;}
    if(frame.fade<.999)r.visible=min(r.visible,head);
    if(frame.fade>.001)r.fade=max(r.fade||0,frame.fade);
  }
  const group=report.ids[id]??=metrics();
  for(const m of [group,total]){
    m.routes++;
    if(r.body<BODY)m.body++;
    if(r.eye<EYE)m.physical++;
    if(r.visible<EYE)m.eye++;
    if(r.fade)m.covered++;
    m.nearestBody=min(m.nearestBody,r.body);
    m.nearestEye=min(m.nearestEye,r.eye);
    m.center=min(m.center,r.center);
  }
  report.routes.push(r);
}
function save(){
  const data=JSON.stringify({...report,total},(_,v)=>typeof v==='number'?round(v):v);
  fs.writeFileSync(path.join(out,'report.json'),data);
}
for(const id of ids){
  const group=stand(id,0,null).slice();
  if(!heroes)for(const [index,a] of group.entries()){
    const [u,v]=H.P.fieldQA.den(id,index);
    if(saveBounds)report.bounds[id+'-'+index]=H.envelope(a);
    const back=+(arg('back')||10);
    for(let k=0;k<8;k++){
      const angle=k*Math.PI/4,dx=cos(angle),dy=sin(angle);
      for(const speed of arg('speeds')?.split(',').map(Number)||[6.8,12,15]){
        const sp=baseline[k%baseline.length];
        pass(id,index,{label:'径向'+k,start:{u:u-back*dx,v:v-back*dy},end:{u:u+4*dx,v:v+4*dy},
          speed,sp,auto:speed===12});
      }
    }
  }
  // 分别用真实手工作业入口和学院月轮的入径验证每一具行走骨架。
  for(const sp of heroes?cast:['cat']){
    if(id==='sea')pass(id,1,{label:'西珊瑚采集',start:{u:23.5,v:38.864},end:{u:14.6978063764,v:23.7113918693},speed:12,sp,auto:true});
    if(id==='academy')pass(id,1,{label:'学院月轮',start:{u:23.5,v:40.452},end:{u:17.24,v:30.282},speed:12,sp,auto:true});
  }
  const m=report.ids[id];
  console.log(id,'共',m.routes,'身体',m.body,'眼睛',m.eye,'最近',round(m.nearestEye));
  save();
}
console.log({total,frames:report.frames,samples:report.samples,faces:report.faces,terrain:report.terrain,maxSpeed:report.speed,maxSpin:report.spin,failed:report.failed});
assert.deepEqual(report.failed,[]);
assert.equal(report.terrain,0);
if(args.includes('--strict')){
  assert.equal(total.body,0,'有身体间距小于主角行走半径的路线');
  assert.equal(total.eye,0,'有在近裁面以内仍能透视动物内部的路线');
}
