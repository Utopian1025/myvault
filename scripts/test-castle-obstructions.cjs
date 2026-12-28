// node scripts/test-castle-obstructions.cjs --ids=166 --species=cat,hippo,lion
// 用城堡真房间、固定家具和提交给 WebGL 的角色三角面检测室内休息时的硬物穿插。
// 只在内存中装配家具和角色，不接触日常设置、存档和用户实例。
'use strict';
require('node:os').setPriority(16);
const assert=require('node:assert/strict');
const {tree,box,query}=require('./nearby-triangles.cjs');
const {P,F,M,castle,names,stations,clean,placement,render}=require('./castle-seat-fixture.cjs');

const deep=process.argv.includes('--deep');
const dense=process.argv.includes('--dense'),brief=process.argv.includes('--brief');
const MAT=Object.fromEntries(Object.entries(M).map(([k,v])=>[v,k]));

function environment(f,pr,m){
  const floor=F.Z[f.lv],s=pr.sleeper||pr.spot||pr.basin,[x,y]=pr.at,faces=[],p=m.p;
  // 只检查站点和坐垫之间的真实室内网格，不把楼上楼下家具混进来。
  const r=2.916,loX=Math.min(x,s.u)-r,hiX=Math.max(x,s.u)+r;
  const loY=Math.min(y,s.v)-r,hiY=Math.max(y,s.v)+r;
  const pt=j=>[p[j],p[j+1],p[j+2]];
  let own=0;
  for(let j=0;j<p.length;j+=9){
    if(Math.max(p[j+2],p[j+5],p[j+8])<floor+.16||Math.min(p[j+2],p[j+5],p[j+8])>floor+10.27)continue;
    if(Math.max(p[j],p[j+3],p[j+6])<loX||Math.min(p[j],p[j+3],p[j+6])>hiX)continue;
    if(Math.max(p[j+1],p[j+4],p[j+7])<loY||Math.min(p[j+1],p[j+4],p[j+7])>hiY)continue;
    const q=box(pt(j),pt(j+3),pt(j+6));
    q.id=m.m[j/3]>>5;q.material=MAT[m.m[j/3]&31];q.index=j/9;
    if(q.id===pr.id)own++;
    faces.push(q);
  }
  return {root:tree(faces),size:faces.length,own};
}
function* poses(pr){
  const [u,v]=pr.at,spot=pr.sleeper||pr.spot||pr.basin;
  const yaw=Math.atan2(spot.v-v,spot.u-u),steps=brief?4:dense?16:8;
  for(let i=0;i<steps;i++)yield {part:'stand',t:i/steps,yaw:yaw+i*2*Math.PI/steps};
  // 书桌和望远镜的交互不是落座。只检查它们各自的站点。
  if(pr.activity==='desk'||pr.activity==='tele')return;
  const reach=brief?[.38,.7]:dense?[.16,.27,.35,.43,.5,.58,.65,.72,.84,.93]:[.226,.365,.512,.654,.811];
  const looks=brief?[[0,0]]:[[0,0],[-1.28,.57],[1.28,-.65]];
  if(pr.do==='bath'&&process.argv.includes('--bath-path')){
    // 进出浴盆时按实际 30 Hz 扫过卷边和铜管。保留近距离偏着身子按键的路径。
    for(const twist of [0,-.872,.872,-1.29,1.29]){
      for(let i=0;i<=31;i++)yield {part:'enter',t:i/31*.67,yaw:yaw+twist};
      for(let i=0;i<=16;i++)yield {part:'rise',t:i/16*.63,yaw:yaw+twist};
      for(let i=0;i<=13;i++)yield {part:'wring',t:i/13*1.03,yaw:yaw+twist};
    }
  }
  for(const k of reach)yield {part:'enter',t:k*.67,yaw};
  for(const [turn,pitch] of looks)yield {part:'seat',t:1.36,yaw,turn,pitch};
  if(pr.sleeper){
    for(const k of reach)yield {part:'lie',t:k*1.04,yaw};
    for(const [turn,pitch] of looks)yield {part:'rest',t:2.127,yaw,turn,pitch};
    for(const k of reach)yield {part:'wake',t:k*.89,yaw};
  }
  for(const k of reach)yield {part:'rise',t:k*.63,yaw};
}

function inspect(row,pr,root,sp,pose){
  const {actor,mesh}=render(pr,sp,pose),spot=pr.sleeper||pr.spot||pr.basin;
  const parts={},floor=F.Z[pr.at[2]];
  const slot=pose.part;
  const b=P.FOLK_RIG.bind,v=actor.frame,s=v.rig.style;
  const gap=(p,q)=>Math.hypot(...p.map((x,i)=>x-q[i]));
  for(const i of [0,1]){
    const err=Math.max(Math.abs(gap(v.shoulders[i],v.elbows[i])-b.upper*s.sleeve*s.scale),
      Math.abs(gap(v.elbows[i],v.wrists[i])-(b.lower-b.paw)*s.sleeve*s.scale),
      Math.abs(gap(v.wrists[i],v.fore[i])-b.paw*s.sleeve*s.scale),
      Math.abs(gap(v.hips[i],v.knees[i])-b.thigh*s.scale),
      Math.abs(gap(v.knees[i],v.ankles[i])-b.leg*s.scale));
    if(err>row.joints)row.joints=err;
    if(slot==='seat'&&actor.actualGrips?.[i]){
      row.grips++;const dist=gap(v.fore[i],actor.actualGrips[i]);
      if(dist>row.gap)row.gap=dist;
    }
  }
  row.poses++;
  const layer=row.parts[slot]||={poses:0,hard:0,pad:0,low:0,posesWithHard:0};
  layer.poses++;
  const batches=mesh.batches.slice();
  if(process.argv.includes('--tools')&&mesh.m.p.length){
    const count=mesh.m.p.length/3;
    batches.push({p:mesh.m.p,t:{I:Array.from({length:count},(_,i)=>i)}});
  }
  for(const batch of batches){
    const {p,t}=batch,{I}=t;
    const part=batch===mesh.cloth?'':batch===mesh.head?'head':t===actor.frame.face.tailMesh?.t?'tail':'object';
    if(part==='object'){
      const item=actor.objects.find(o=>o.shape===t||o.shape?.I===t.I);
      const key=item?.key||'other';
      row.gear[key]=(row.gear[key]||0)+1;
      if(!process.argv.includes('--tools')||key.startsWith('bedspread-'))continue;
    }
    const pt=i=>[p[3*i],p[3*i+1],p[3*i+2]];
    for(let j=0;j<I.length;j+=3){
      const tri=box(pt(I[j]),pt(I[j+1]),pt(I[j+2]));
      if(tri.Z<floor+.16)continue;
      query(root,tri,q=>{
        const tag=part||t.slots[t.muscle[I[j]]];
        // 绗被、座垫和贴合坐面的下沿分别计数，保留站姿及四肢与硬物穿插。
        const soft=q.id===pr.id&&(q.material==='water'||q.material==='cloth'&&
          (!deep||Math.min(tri.Z,q.Z)<spot.z+.111||pr.sleeper));
        const low=!process.argv.includes('--low')&&q.id===pr.id&&slot!=='stand'&&slot!=='enter'&&slot!=='rise'&&
          Math.min(q.Z,tri.Z)<=spot.z+.072&&Math.max(q.z,tri.z)>=spot.z-.088;
        const k=soft?'pad':low?'low':'hard';
        layer[k]++;row[k]++;
        if(k!=='hard'){
          const box=row.contacts[slot+' '+tag+' '+q.material]||={min:1e4,max:-1e4,n:0};
          const lo=Math.max(q.z,tri.z)-spot.z,hi=Math.min(q.Z,tri.Z)-spot.z;
          box.min=Math.min(box.min,lo);box.max=Math.max(box.max,hi);box.n++;
          return;
        }
        const kind=slot+' '+tag+' '+q.id+'/'+q.material;
        const count=parts[kind]||={n:0,a:null,b:null,lo:[1e4,1e4,1e4],hi:[-1e4,-1e4,-1e4]};
        count.n++;
        for(let i=0;i<3;i++){
          count.lo[i]=Math.min(count.lo[i],Math.max(q['xyz'[i]],tri['xyz'[i]]));
          count.hi[i]=Math.max(count.hi[i],Math.min(q['XYZ'[i]],tri['XYZ'[i]]));
        }
        if(!count.a||q.Z-q.z<count.a[2]){
          count.a=[q.index,j/3,q.Z-q.z];
          count.b=[q.a,q.b,q.c];
        }
      });
    }
  }
  if(Object.keys(parts).length){layer.posesWithHard++;row.posesWithHard++;}
  for(const [k,data] of Object.entries(parts)){
    const q=row.hits[k]||={n:0,poses:0,worst:0};
    q.n+=data.n;q.poses++;
    if(data.n>q.worst)Object.assign(q,{worst:data.n,sp,pose,example:data});
  }
}
assert(names.every(x=>P.FOLK_RIG.wear[x]),'物种名错误');
assert(stations.length,'缺少指定家具');
const complete=!process.argv.includes('--rooms')||stations.some(s=>s.id===159);
const world=complete?F.build({season:'summer',snow:false,t:1,water:1,furn:castle.econ.layout}):null;
const feet=world?require('./castle-stand-fixture.cjs')(castle.context,world):null;
const total={stations:0,blocked:0,grips:0,errors:0,poses:0,posesWithHard:0,hard:0,pad:0,low:0};
for(const f of stations){
  const pr=placement(f),m=world||F.build({focus:f.room}),scan=environment(f,pr,m);
  pr.floor=feet?feet.surf(pr.at[0],pr.at[1],F.Z[f.lv]+1.38).z:F.Z[f.lv];
  assert(Number.isFinite(pr.floor),'没有可站立的地面 '+pr.id);
  pr.blocked=feet&&feet.blocked(pr.at[0],pr.at[1],pr.floor);
  assert(scan.own>0,'缺少真实固定家具 '+pr.id);
  const row={label:pr.id,pr,size:scan.size,own:scan.own,species:names.length,
    poses:0,posesWithHard:0,hard:0,pad:0,low:0,parts:{},hits:{},contacts:{},gear:{},joints:0,grips:0,gap:0};
  for(const sp of names)for(const pose of poses(pr))inspect(row,pr,scan.root,sp,pose);
  row.blocked=Number(!!pr.blocked);
  row.errors=Number(row.joints>1e-6||row.gap>1e-5);
  console.log(clean(row));
  for(const k of Object.keys(total))if(k!=='stations')total[k]+=row[k];
  total.stations++;
}
console.log(clean(total));
if(process.argv.includes('--strict')&&(total.hard||total.blocked||total.errors))process.exitCode=1;
