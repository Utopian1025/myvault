// node scripts/test-paws.cjs
// 角色、手指、尾巴、装备与真实世界定点检查。基准是同一动作的第三人称身体。
'use strict';
const assert=require('node:assert/strict'),crypto=require('node:crypto');
const {P,A,M,T,make,draw,pair,pet,round,near,project}=require('./inspect-traveler.cjs')();
const {SPECIES,SPR,LIFE}=P;
const cat=pet('cat'),tracker={p:cat};
const report={species:0,coats:0,crops:0,frames:0,paired:0,visibility:0,tools:0,viewports:0,peak:0,seen:0,grip:0,maxGrip:0};
const inspect=(a,both=false)=>{
  const q=both?pair(a):draw(a);
  assert(q.m instanceof M.Mesh);report.frames++;if(both)report.paired++;
  report.peak=Math.max(q.vertices,report.peak);
  for(const [i,v] of (a.actualGrips||[]).entries()){
    if(!v)continue;
    const gap=near(v,a.frame.fore[i]);report.maxGrip=Math.max(report.maxGrip,gap);report.grip++;
    assert(gap<.004,a.who+' '+a.intent.action+' '+a.intent.el+' 手与握点偏离 '+gap);
  }
  return q;
};
const hash=(...arrays)=>{
  const digest=crypto.createHash('sha256');
  for(const arr of arrays)digest.update(arr);
  return digest.digest('hex');
};
const start=performance.now(),initial=make(tracker),cold=inspect(initial,true);
report.coldPairMs=round(performance.now()-start);report.idle=cold.vertices;
const rest=hash(...cold.batches.map(b=>b.p)),repeat=inspect(make(tracker),true);
assert.equal(hash(...repeat.batches.map(b=>b.p)),rest,'相同时间送显结果不同');
assert.equal(cold.head.t,repeat.head.t,'未复用头部模板');
assert.equal(cold.cloth.t,repeat.cloth.t,'未复用衣甲模板');
const forms=new Map(),coats=new Map(),paws=new Set(),fingers=new Set(),duplicates=[];
for(const sp of Object.keys(SPECIES)){
  report.species++;
  for(const coat of Object.keys(SPR.PAL[sp])){
    const p=pet(sp,coat),fp={p},id=sp+'/'+coat;
    const a=make(fp),q=inspect(a,true),body=q.cloth.t,head=q.head.t;
    const palm=[],tint=[];
    for(let j=0;j<body.muscle.length;j++){
      const name=body.slots[body.muscle[j]];
      if(!/^(paw|finger|thumb)/.test(name))continue;
      for(let k=j*3;k<j*3+3;k++){palm.push(body.P[k]);tint.push(body.C[k]);}
    }
    assert(palm.length>60,id+' 手掌缺少几何');
    const silhouette=hash(head.P),colour=hash(head.C,new Float32Array(tint));
    assert(!forms.has(silhouette)||forms.get(silhouette)===sp,id+' 和 '+forms.get(silhouette)+' 共用头型');
    forms.set(silhouette,sp);
    if(coats.has(colour))duplicates.push([coats.get(colour),id]);
    coats.set(colour,id);
    paws.add(hash(new Float32Array(palm)));fingers.add(hash(new Float32Array(tint)));
    const turn=inspect(make(fp,{t:11}));
    assert.equal(hash(head.C,body.C),hash(turn.head.t.C,turn.cloth.t.C),id+' 呼吸时毛色漂移');
    const actor=A.report(a);
    assert.equal(actor.species,sp);
    for(const arm of actor.paws){
      const {seen,u,v}=project(a,arm,848,511,78*Math.PI/180,{pitch:fp.pitch});
      assert(!seen||Math.abs(u-.5)>.04||Math.abs(v-.5)>.04,id+' 垂手挡住准星');
    }
    report.coats++;
  }
  for(const kind of ['swim','water','rod','nest']){
    const swim=kind==='swim',rod=kind==='rod',fp={p:pet(sp),swim,work:!swim&&!rod?{verb:kind}:null};
    if(rod)fp.fish={ph:'bite',t0:0};
    const a=make(fp,{kind:swim?'hand':kind,moving:swim,dur:swim||rod?0:1,el:.481});
    inspect(a,true);
    if(rod)assert(a.tip&&a.objects.some(g=>g.key==='rod'),sp+' 竿尖或竿体丢失');
    else if(!swim)assert(a.objects.some(g=>g.key===(kind==='water'?'can':'basket')),sp+' 缺少水壶或篮子');
    else assert(Math.abs(a.eyeWorld[2]-.75)<1e-5,sp+' 游姿眼点漂移');
  }
}
Object.assign(report,{distinctForms:forms.size,distinctCoats:coats.size,pawForms:paws.size,pawColours:fingers.size,duplicates});
assert.equal(forms.size>=report.species,true);
assert.equal(paws.size,report.species,'物种间复用了掌形');
assert.deepEqual(duplicates,[],'不同毛色组合需要可见差异');
const foods=new Set();
for(const id of Object.keys(P.econ.ITEMS)){
  if(!P.econ.edible(id))continue;
  const p={...cat,fpFood:id},name=T.portion(id)[0];
  const a=make({p},{kind:'eat',dur:2.5,el:1.055});
  inspect(a,true);
  const item=a.objects.find(g=>g.key===name);
  assert(item&&item.shape===T.prop(name),'进食缺少物品 '+id);
  assert(!foods.has(name),'进食重复 '+id);foods.add(name);
}
report.foods=foods.size;
const dims=[[480,300],[848,511],[1280,720],[1920,1080],[2560,1080],[720,900]];
const probes=new Map();report.exploration={};
for(const [w,h] of dims)for(const fov of [50,78,110]){
  for(let i=0;i<12;i++){
    const walk=i%3===0?0:i%3===1?1:1.4,swim=i>=9;
    const fp={p:cat,swim,pitch:i<3?-.12:i<6?-.39:-1.174,cup:swim?null:{drink:'latte',art:'leaf',sips:3}};
    const a=make(fp,{w,h,fov,ph:i*1.1,t:i*.21,tap:i===6?.419:1,walking:!!walk&&!swim,moving:!!walk,walk});
    inspect(a,i===0||i===9);
    const r=A.report(a),signature=r.signature;
    if(probes.has(i))assert.equal(signature,probes.get(i),'视口改变了角色/握点 '+w+'/'+fov);
    probes.set(i,signature);
    for(const p of r.grips||r.paws){
      if(!p)continue;
      const point=project(a,p,w,h,fov*Math.PI/180,{pitch:fp.pitch});
      assert(Number.isFinite(point.u+point.v+point.d),'投影异常');report.visibility++;
      const view=swim?'swim':fp.pitch+'';
      const summary=report.exploration[view]||={samples:0,visible:0};summary.samples++;
      if(point.seen){report.seen++;summary.visible++;}
    }
  }
  report.viewports++;
}
assert(report.exploration['-1.174'].visible>0,'低头仍看不到手部');
for(const crop of LIFE.CROPS_IDS){
  const fp={p:cat,work:{verb:'pick',site:{i:0},record:{farm:[{crop}]}}};
  const a=make(fp,{kind:'harvest',dur:1,el:.587});inspect(a,true);
  const name=['carrot','tomato'].includes(crop)?crop:'crop/'+crop;
  assert(a.objects.some(x=>x.key===name&&x.shape===T.prop(name)),'作物未匹配 '+crop);report.crops++;
}
const kinds=['hand','water','can','seed','sow','pump','compost','worm','nest','fruit','wheat','hive','milk','pick','grind','feed','fleece','use','eat','snack','wood','rod','fish','glide'];
for(const kind of kinds){
  const flight=kind==='glide',fishing=kind==='rod'||kind==='fish';
  const timed=!['wood','hand','rod','fish','glide'].includes(kind);
  const fp={p:cat,work:timed?{verb:kind,site:{i:0}}:null,wood:kind==='wood'?5:0,glide:flight,air:flight,glideT:0};
  if(fishing)fp.fish={t0:0,ph:kind==='rod'?'bite':'reel'};
  for(let j=0;j<=30;j++){
    const t=j/30,ps={kind:flight?'hand':kind,el:t,t,dur:timed?1:0,tap:t};
    const a=make(fp,ps,{bob:fishing?{u:19,v:9,z:-1}:null});
    inspect(a,j%15===0);
    if(fishing)assert(a.tip&&a.bob&&a.tip.every(Number.isFinite),'钓竿和浮标未连接');
    else assert(!a.tip,'非钓鱼动作包含竿尖');
  }
  if(flight||fishing){
    Object.assign(fp,{glide:false,air:false,fish:null,work:null});
    const closing=make(fp,{t:1.084}),end=make(fp,{t:1.713});
    assert(inspect(closing,true).tris>cold.tris&&inspect(end,true).tris===cold.tris,kind+' 收起动作异常');
    if(fishing)assert(!closing.tip&&!closing.bob&&closing.intent.winding,'收线未脱离浮标');
  }
  report.tools++;
}
assert.equal(hash(...inspect(make(tracker)).batches.map(b=>b.p)),rest,'切换所有角色后未恢复');
const runner={p:cat,yaw:0,q:{u:19,v:18,z:0}},stride=[[],[]];
for(let i=0;i<50;i++){
  runner.q.u+=.071;
  const a=make(runner,{t:1+i/60,walk:1.4,moving:true,walking:true,ph:i*.19});
  for(const k of [0,1])stride[k].push(a.frame.fore[k][0]);
}
const centre=stride.map(arr=>arr.reduce((a,b)=>a+b,0)/arr.length);
const cov=stride[0].reduce((sum,x,i)=>sum+(x-centre[0])*(stride[1][i]-centre[1]),0);
assert(cov<-.04,'两臂没有交替摆动 '+cov);
const swimmer={p:cat,swim:true};
for(const t of [31.417,32.31,32.74]){
  const a=make(swimmer,{t,moving:false}),q=inspect(a);
  const b=make(swimmer,{t,moving:true});
  assert.deepEqual(inspect(b).cloth.p,q.cloth.p,'同一时刻切换前游跳帧');
}
for(const key of ['rod','glide']){
  const fp={p:cat,glide:key==='glide'};
  make(fp,{kind:key==='glide'?'hand':'rod',t:3});fp.glide=false;
  const clean=make(fp,{t:7});
  assert.equal(inspect(clean).tris,cold.tris,'暂停后重放收起动作 '+key);
}
function bench(kind){
  const fp={p:cat,work:kind==='hand'?null:{verb:kind}},ps={kind,dur:kind==='hand'?0:1},times=[];
  for(let i=0;i<210;i++){
    ps.t=i/60;ps.el=ps.t%1;ps.ph=i*.156;
    const t=performance.now();draw(make(fp,ps),true,false);
    if(i>=30)times.push(performance.now()-t);
  }
  times.sort((a,b)=>a-b);
  return {median:round(times[90]),p95:round(times[171]),max:round(times.at(-1))};
}
report.warmMs={idle:bench('hand'),water:bench('water'),sow:bench('sow')};
console.log(JSON.stringify({passed:true,...report},null,2));
