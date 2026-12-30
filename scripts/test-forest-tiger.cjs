// node scripts/test-forest-tiger.cjs OUT [--before=本地修改前备份.js]
// 从正式索引网格取样，不读取存档。试模图只看比例和动作，现场光照另用 test-fauna-portraits。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {models,sample,view}=require('./test-fauna-turns.cjs');
const {image}=require('./test-aqua-cards.cjs');
const [out,...opts]=process.argv.slice(2);
if(!out)throw Error('缺少验收目录');
fs.mkdirSync(out,{recursive:true});
const before=opts.find(a=>a.startsWith('--before='))?.slice(9);
const localSource=before?fs.readFileSync(before,'utf8'):null;
function load(previous){
  return models((name,src)=>{
    if(name!=='pets3dm')return src;
    if(previous)src=localSource;
    // 仅在测试 VM 中记下各截面原顶点，实际坐标在平滑、打包后读取。
    return src.replace('const face={...a,at,coord,paint:mask,eyeY,eyeZ,eyeW,eyeH,tilt,muzzleRows};',`
      if(tiger)t.survey={R,upper,face:muzzleRows,nose:[]};
      const face={...a,at,coord,paint:mask,eyeY,eyeZ,eyeW,eyeH,tilt,muzzleRows};`)
      .replace('if(!bottom)bottom=row;',`
        if(t.survey)t.survey.nose.push(...row);
        if(!bottom)bottom=row;`)
      .replace('const result={t:packed,',`
        if(t.survey){
          const {R,face,upper,nose}=t.survey,id=v=>t.ids.get(v.p)*3;
          packed.survey={R,nose:nose.map(id),upper:upper.map(r=>r.map(id)),
            face:face.map(a=>({r:a.r,row:a.row.map(id)}))};
        }
        const result={t:packed,`);
  });
}
const current=load(false),prior=before?load(true):null;
function actor(P,name,anim='idle',d=0){
  const p=sample(P,name,anim,.25);
  p.wild=true;p.iw={d};
  return p;
}
function submit(P,p,x=0,yaw=0,height=4.4){
  let batch;
  const m={m:[],pick:7200,capturePet(t,v,n,pick){
    assert.equal(pick,32*7200);
    // 渲染器重复使用覆盖过最大物种的缓冲。只读本次提交的有效范围。
    batch={t,v:v.subarray(0,t.P.length),n:n.subarray(0,t.N.length)};return true;
  }};
  P.PET3DM.put(m,p,x,0,0,yaw,height);
  assert(batch,'未进入索引提交');
  return batch;
}
function bone(P,p){
  const A=P.PET3DM,sp=A.SP.tiger;
  return A.tpl(p,sp,A.poseOf(p,sp));
}
function measure(P,name){
  const tpl=bone(P,actor(P,name)),v=tpl.t.P;
  const {R,face,upper,nose}=tpl.t.survey;
  assert.equal(nose.length,320);
  const rim=face.reduce((a,b)=>Math.abs(a.r-.431)<Math.abs(b.r-.431)?a:b).row;
  const l=v[rim[32]],r=v[rim[40]],pads=(l+r)*.5;
  const throat=upper.slice(7).map(a=>a[18]),last=upper.at(-1)[6];
  let minAdvance=Infinity,fold=0,prev;
  for(let i=1;i<throat.length;i++){
    const a=throat[i-1],b=throat[i],dx=v[b]-v[a],dz=v[b+2]-v[a+2];
    minAdvance=Math.min(minAdvance,dx/R);
    const angle=Math.atan2(dz,dx);
    if(i>1)fold=Math.max(fold,Math.abs(angle-prev)*180/Math.PI);
    prev=angle;
  }
  // 单位为头部设计半径 R。只量须垫、鼻梁、唇瓣自身和枕骨，不把耳尖和胡须当作皮肤。
  return {name,triangles:tpl.t.I.length/3,noseLead:(Math.max(...nose.map(k=>v[k]))-pads)/R,
    lipSplit:(Math.min(l,r)-v[rim[36]])/R,occiput:(v[last+2]-tpl.rig.hz)/R,minAdvance,fold};
}
function motion(P,name,anim){
  const turn=anim==='turn',walking=turn||anim==='walk';
  const p=actor(P,name,turn?'walk':anim),tpl=bone(P,p);
  const feet=[0,1,2,3].map(k=>tpl.rig.parts.filter(q=>q.kind==='foot'&&q.w===1&&
    k===2*q.rear+Number(q.side>0)).flatMap(q=>[...q.ids]));
  assert(feet.every(ids=>ids.length>=80));
  const samples=walking||anim==='run'?96:12;
  const stats={name,anim,samples,triangles:tpl.t.I.length/3,planted:4,carried:[0,0,0,0],
    steps:0,locked:0,maxSkate:0,normalError:0,low:Infinity,high:-Infinity};
  let prev;
  for(let i=0;i<samples;i++){
    const x=turn?0:anim==='walk'?.024*i:anim==='run'?.044*i:0;
    // homePets.steer 先累计转角再提交姿态，同一帧的 turned 不会小于 |turn|。
    const yaw=turn?.036*(i+1):0;
    p.t=.25+i/36;p.iw={d:x,turn:turn?.036:0,turned:yaw,advanced:x?x/i:0};
    const {t,v,n}=submit(P,p,x,yaw);
    assert.equal(t.I,tpl.t.I,'同一动作的索引发生变化');
    for(let j=0;j<t.P.length;j+=3){
      if(!Number.isFinite(v[j]+v[j+1]+v[j+2]))throw Error(name+anim+' 非有限坐标');
      stats.normalError=Math.max(stats.normalError,Math.abs(1-n[j]**2-n[j+1]**2-n[j+2]**2));
      stats.low=Math.min(stats.low,v[j+2]);stats.high=Math.max(stats.high,v[j+2]);
    }
    const pads=feet.map((ids,k)=>{
      let j=ids[0];
      for(const id of ids)if(v[id+2]<v[j+2])j=id;
      const z=v[j+2];
      if(z>.07)stats.carried[k]++;
      if(z<.00001&&prev?.[k].z<.00001&&j===prev[k].j){
        const slide=Math.hypot(v[j]-prev[k].x,v[j+1]-prev[k].y);
        stats.locked++;
        stats.maxSkate=Math.max(stats.maxSkate,slide);
      }
      return {z,j,x:v[j],y:v[j+1]};
    });
    const count=pads.filter(q=>q.z<.008).length;
    stats.planted=Math.min(stats.planted,count);
    if(i&&pads.some((q,k)=>q.z<.008&&prev[k].z>=.008))stats.steps++;
    prev=pads;
  }
  return stats;
}
function proofSheet(P,name,base){
  const size=333,h=216,W=size*3,H=h*5,data=new Uint8ClampedArray(W*H*4);
  const moments=[['idle',.25,0],['walk',.291,.178],['walk',.591,.752],['sit',.31,0],['sleep',.37,0]];
  for(const [i,[anim,t,d]] of moments.entries()){
    const p=actor(P,name,anim,d),m=new P.g3.Mesh();
    p.t=t;P.PET3DM.put(m,p,0,0,0,0,4.4);
    for(const [j,angle] of [0,49,89].entries()){
      const tile=view(m,size,h,angle*Math.PI/180,.13);
      for(let y=0;y<h;y++)data.set(tile.subarray(y*size*4,(y+1)*size*4),((i*h+y)*W+j*size)*4);
    }
  }
  image(path.join(out,name+(base?'-before':'-after')+'.png'),W,H,data);
}
function same(key,anim){
  // 所有坐标、法线、索引、颜色和材质逐项比较，两份模型共用当前的其他模块。
  const batch=P=>submit(P,actor(P,key,anim,.19),1.14,.657);
  const a=batch(prior),b=batch(current);
  const bytes=v=>Buffer.from(v.buffer,v.byteOffset,v.byteLength);
  for(const [k,A,B] of [['p',a.v,b.v],['n',a.n,b.n],['C',a.t.C,b.t.C],['M',a.t.M,b.t.M],['I',a.t.I,b.t.I]]){
    assert(bytes(A).equals(bytes(B)),key+' '+anim+' '+k+' 也变了');
  }
}
const report={before:[],now:[],motion:[],unchanged:[]};
for(const name of ['tiger','tiger.white','tiger.shiny']){
  if(prior){
    report.before.push(measure(prior,name));
    proofSheet(prior,name,true);
  }
  report.now.push(measure(current,name));
  proofSheet(current,name,false);
  for(const anim of ['idle','walk','turn','run','sit','sleep'])report.motion.push(motion(current,name,anim));
}
if(prior){
  for(const key of ['lion','lion.lioness','snowleopard','cat','dog','fox','otter','brownbear','camel','camel.bactrian']){
    for(const anim of ['idle','walk','sit','sleep']){
      same(key,anim);
      report.unchanged.push(key+' '+anim);
    }
    for(const P of [prior,current])P.PET3DM.cache.clear();
  }
}
fs.writeFileSync(path.join(out,'review.json'),JSON.stringify(report,null,2));
for(const row of report.now){
  assert(row.noseLead>=0&&row.noseLead<.085,'鼻端过长或藏在须垫内');
  assert(row.lipSplit>.137&&row.lipSplit<.24,'前唇过平或中央开裂');
  assert(row.occiput>.61&&row.minAdvance>0&&row.fold<19,'肩颈曲线折返');
}
for(const row of report.motion){
  const msg=row.name+' '+row.anim;
  assert(row.triangles<=20000,msg+' 超过形体预算');
  assert(row.normalError<.003&&row.low>-.06,msg+' 法线或接地');
  if(['walk','turn','run'].includes(row.anim)){
    assert(row.carried.every(n=>n>=5)&&row.steps>=3,msg+' 足部没有交替抬放');
  }else assert.equal(row.planted,4,msg+' 脚掌没有全贴地');
  if(row.anim==='walk'||row.anim==='turn'){
    assert(row.planted>=2&&row.locked>120,msg+' 缺支撑');
    assert(row.maxSkate<.001,msg+' 滑脚');
  }
}
console.log(JSON.stringify({metrics:report.now,samples:report.motion.reduce((n,r)=>n+r.samples,0),unchanged:report.unchanged.length}));
