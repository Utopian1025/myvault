// node scripts/test-paws.cjs [--baseline]
// 用游戏真实脚本在没有 document 和 Worker 的上下文中逐帧生成，不接触真实存档。
// --baseline 另外读取 7839ac8 的单爪距离场脚本，作 CPU 首次生成参考。
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {execFileSync}=require('node:child_process');
const baseDir=path.resolve(__dirname,'../renderer/js');
const ctx={Math,console,Date,Set,Map,Float32Array,Uint8Array,Uint16Array,Uint32Array,Int32Array,
  setInterval(){},setTimeout(){},PP:{ACTIONS:{}}};
ctx.window=ctx;vm.createContext(ctx);
for(const mod of ['core','sprites','data','beasts','isle3d','econ','life','hands3d']){
  const src=fs.readFileSync(path.join(baseDir,mod+'.js'),'utf8');
  vm.runInContext(src.replace('PP.HANDS = {build,glider3d:true}', 'PP.HANDS = {build,glider3d:true,props,animals,anatomy,portion}'),ctx,{filename:mod});
}
const {SPECIES,SPR,HANDS,g3,LIFE}=ctx.PP;
const pet=(species,coat=SPECIES[species].coats[0])=>({d:{species,coat},pal:SPR.PAL[species][coat]});
const cam={eye:[24.2,45.1,7.1],yaw:-1.59,pitch:-.11,fov:78*Math.PI/180};
const defaults={w:848,h:511,x0:0,y0:0,kind:'hand',t:.937,dt:1/60,ph:0,el:0,dur:0,tap:1,twoL:true,
  R:{x:63,y:50,k:1,r:.35,g:1},L:{x:37,y:50,k:1,r:-.35,g:1}};
const cat=pet('cat'),tracker={p:cat},round=n=>+n.toFixed(3);
const report={species:0,coats:0,crops:0,frames:0,visibility:0,tools:0,viewports:0,peak:0};
function verify(m,id){
  assert(m instanceof g3.Mesh,id+' 需要引擎网格');
  assert(m.p.length%9===0&&m.p.length>0&&m.p.length===m.n.length&&m.n.length===m.c.length&&
    m.c.length===m.m.length*3&&m.m.length===m.w.length,id+' 顶点流不完整');
  for(let j=0;j<m.p.length;j+=3){
    const a=m.n[j],b=m.n[j+1],c=m.n[j+2],d=a*a+b*b+c*c;
    if(!Number.isFinite(m.p[j]+m.p[j+1]+m.p[j+2]+d)||Math.abs(d-1)>.001)
      throw Error(id+' 无效顶点或法线 '+j+' '+d);
    for(let k=j;k<j+3;k++)if(!(m.c[k]>=0&&m.c[k]<=1))throw Error(id+' 颜色无效 '+k);
    if(![0,11,12].includes(m.m[j/3])||m.w[j/3]!==0)throw Error(id+' 多余拾取号或风力');
  }
  report.frames++;report.peak=Math.max(report.peak,m.m.length);
}
function bounds(m,ps,cam,id){
  // 用与游戏顶点着色器相同的透视投影，检查左右掌可见范围与准星距离。
  const cy=Math.cos(cam.yaw),sy=Math.sin(cam.yaw),cp=Math.cos(cam.pitch),sp=Math.sin(cam.pitch);
  const f=1/Math.tan(cam.fov/2),xy=[[1,0,1,0],[1,0,1,0]];
  for(let i=0;i<m.p.length;i+=3){
    const x=(m.p[i]-cam.eye[0])*2.83,y=(m.p[i+1]-cam.eye[1])*2.83,z=(m.p[i+2]-cam.eye[2])*1.155;
    const fw=x*cy+y*sy,D=fw*cp+z*sp;
    if(!(D>.25))throw Error(id+' 进入近裁剪面');
    const u=.5+(y*cy-x*sy)*f*ps.h/ps.w/D*.5,v=.5-(z*cp-fw*sp)*f/D*.5;
    if(u<0||u>1||v<0||v>1)continue;
    const q=xy[u>.5?1:0];q[0]=Math.min(q[0],u);q[1]=Math.max(q[1],u);q[2]=Math.min(q[2],v);q[3]=Math.max(q[3],v);
    if(Math.abs(u-.5)<.04&&Math.abs(v-.5)<.04)throw Error(id+' 挡住准星');
  }
  for(const [left,right,top,bottom] of xy){
    if(!(right-left>.035&&bottom-top>.047))throw Error(id+' 单侧出框 '+JSON.stringify(xy));
  }
  report.visibility++;return xy;
}
const before=performance.now(),cold=HANDS.build(defaults,cam,tracker);
report.coldMs=round(performance.now()-before);report.idle=cold.m.length;report.streamBytes=cold.p.buffer.byteLength*3+cold.m.buffer.byteLength*2;
assert(report.idle<26000,'双手常态的流式顶点预算过大');
const original=cold.p.slice(),repeat=HANDS.build(defaults,cam,tracker);
assert.strictEqual(cold.p.buffer,repeat.p.buffer,'连续帧未复用流式缓冲区');
assert.deepEqual(repeat.p,original,'相同角色和时间投影不同');
// 只看皮肤和活动关节。排除袖口、徽章、相机、姿态和整体缩放，避免靠换装通过。
const forms=new Map(),coats=new Map();
function hash(...arrays){
  const h=require('node:crypto').createHash('sha256');
  for(const a of arrays)h.update(a);
  return h.digest('hex');
}
for(const sp of Object.keys(SPECIES)){
  report.species++;
  for(const coat of Object.keys(SPR.PAL[sp])){
    const fp={p:pet(sp,coat)};
    const id=sp+'/'+coat;
    const a=HANDS.anatomy(fp.p);
    const geometry=hash(a.body.P,...a.bones.flatMap(b=>[b.g.P,new Float32Array(b.p)]));
    const tintKey=hash(a.body.C,...a.bones.map(b=>b.g.C));
    assert(!forms.has(geometry)||forms.get(geometry)===sp,id+' 和 '+forms.get(geometry)+' 复用了同样的手形');
    assert(!coats.has(tintKey),id+' 和 '+coats.get(tintKey)+' 的掌部着色完全相同');
    forms.set(geometry,sp);coats.set(tintKey,id);
    const m=HANDS.build(defaults,cam,fp);verify(m,id);bounds(m,defaults,cam,id);
    const tint=m.c.slice();const stretch=HANDS.build({...defaults,t:11},cam,fp);
    verify(stretch,id+' 翻掌');assert.deepEqual(stretch.c,tint,id+' 翻掌时毛色改变');
    report.coats++;
  }
  for(const kind of ['swim','water','rod','nest']){
    const fp={p:pet(sp),swim:kind==='swim',work:{verb:kind}};
    const pose={...defaults,kind:fp.swim?'hand':kind,moving:fp.swim,dur:fp.swim?0:1,el:.481};
    const m=HANDS.build(pose,cam,fp);verify(m,sp+'/'+kind);
    if(fp.swim)bounds(m,pose,cam,sp+'/划水');
  }
}
report.distinctForms=forms.size;report.distinctCoats=coats.size;
const foods=new Set();
for(const id of Object.keys(ctx.PP.econ.ITEMS)){
  if(!ctx.PP.econ.edible(id))continue;
  const p={...cat,fpFood:id},name=HANDS.portion(id)[0];
  const m=HANDS.build({...defaults,kind:'eat',dur:2.5,el:1.055},cam,{p});
  verify(m,'进食 '+id);
  const g=HANDS.props.get(name);
  assert(g?.I.length,'进食未出现对应的物品 '+id);
  assert(!foods.has(name),'进食复用了同一件道具 '+id);
  foods.add(name);
}
report.foods=foods.size;
const dims=[[480,300],[848,511],[1280,720],[1920,1080],[2560,1080],[720,900]];
for(const [w,h] of dims)for(const fov of [50,78,110]){
  const view={...cam,fov:fov*Math.PI/180,yaw:fov*.087,pitch:Math.sin(fov)*1.375};
  const samples=[];
  for(let i=0;i<12;i++){
    const walk=i%3===0?0:i%3===1?1:1.4,swim=i>=9;
    const ps={...defaults,w,h,ph:i*1.1,t:i*.21,tap:i===6?.419:1,walking:!!walk&&!swim,moving:!!walk};
    const fp={p:cat,_hwk:walk,_hlx:9*Math.sin(i),_hly:7*Math.cos(i),swim};
    const m=HANDS.build(ps,view,fp);verify(m,'分辨率 '+w+'×'+h);
    samples.push(bounds(m,ps,view,w+'×'+h+' @ '+fov+'° 采样 '+i));
  }
  assert.notDeepEqual(samples[0],samples[2]);report.viewports++;
}
for(const crop of LIFE.CROPS_IDS){
  const ps={...defaults,kind:'harvest',dur:1,el:.587};
  const fp={p:cat,work:{verb:'pick',site:{i:0},record:{farm:[{crop}]}}};
  const m=HANDS.build(ps,cam,fp);verify(m,'收获 '+crop);
  assert(HANDS.props.has(['carrot','tomato'].includes(crop)?crop:'crop/'+crop),'作物未匹配 '+crop);
  report.crops++;
}
const kinds=['hand','water','can','seed','sow','pump','compost','worm','nest','fruit','wheat','hive','milk','pick','grind','feed','fleece','use','eat','snack','wood','rod','fish','glide'];
for(const kind of kinds){
  const fp={p:cat,work:{verb:kind,site:{i:0}},glide:kind==='glide',glideT:0};
  if(kind==='rod'||kind==='fish')fp.fish={t0:0,ph:kind==='rod'?'bite':'reel'};
  for(let j=0;j<=30;j++){
    const t=j/30,ps={...defaults,kind,el:t,t,dur:1,tap:t};
    const m=HANDS.build(ps,cam,fp);verify(m,kind+' '+j);
    if(fp.fish)assert(fp._tip?.every(Number.isFinite),'鱼竿顶端未投影');
    else assert.equal(fp._tip,null);
  }
  if(fp.glide){
    fp.glide=false;fp.work=null;
    const folding=HANDS.build({...defaults,t:1.37},cam,fp);assert(folding.m.length>report.idle);
    assert.equal(HANDS.build({...defaults,t:1.68},cam,fp).m.length,report.idle);
  }
  if(fp.fish){
    fp.fish=fp.work=null;
    const crank=HANDS.build({...defaults,t:1.59},cam,fp);
    assert(crank.m.length>report.idle&&fp._tip==null,'收线首帧需要保留摇柄并放开场景鱼线');
    assert.equal(HANDS.build({...defaults,t:2.09},cam,fp).m.length,report.idle);
  }
  report.tools++;
}
assert(HANDS.animals.size<=6,'角色缓存未设上限');
assert.deepEqual(HANDS.build(defaults,cam,tracker).p,original,'缓存淘汰后重建不同');
const offsets=[Math.PI,3*Math.PI].map(ph=>{
  const m=HANDS.build({...defaults,moving:true,walking:true,ph},cam,{p:cat,_hwk:1.4});
  return bounds(m,defaults,cam,'跑步').map(a=>a[2]);
});
assert((offsets[0][0]-offsets[1][0])*(offsets[0][1]-offsets[1][1])<0,'两侧摆动应当交替');
const swimmer={p:cat,swim:true};
for(const t of [31.417,32.31,32.74]){
  const start=HANDS.build({...defaults,t,moving:false},cam,swimmer).p.slice();
  const stop=HANDS.build({...defaults,t,moving:true},cam,swimmer);
  assert.deepEqual(stop.p,start,'同一时刻切换前游造成跳帧');
}
for(const key of ['rod','glide']){
  const fp={p:cat,glide:key==='glide'};
  HANDS.build({...defaults,kind:key,t:3},cam,fp);
  fp.glide=false;
  const clean=HANDS.build({...defaults,t:7},cam,fp);
  assert.equal(clean.m.length,report.idle,'镜头暂停后重放收起动作 '+key);
}
function bench(kind){
  const fp={p:cat,work:kind==='hand'?null:{verb:kind}},ps={...defaults,kind,dur:kind==='hand'?0:1},times=[];
  for(let i=0;i<210;i++){
    ps.t=i/60;ps.el=ps.t%1;ps.ph=i*.156;
    const start=performance.now();
    HANDS.build(ps,cam,fp);
    if(i>=30)times.push(performance.now()-start);
  }
  times.sort((a,b)=>a-b);
  return {median:round(times[90]),p95:round(times[171]),max:round(times.at(-1))};
}
report.warmMs={idle:bench('hand'),water:bench('water'),sow:bench('sow')};
if(process.argv.includes('--baseline')){
  const prev=execFileSync('git',['show','7839ac8:renderer/js/hands3d.js'],{cwd:baseDir,encoding:'utf8'});
  vm.runInContext(prev,ctx,{filename:'7839ac8/hands3d.js'});
  const start=performance.now(),counts=[];
  for(let j=0;j<=8;j++)counts.push(ctx.PP.HANDS.hand(j/8,['#e8893c','#f9d7ad','#b8592a']).length);
  report.oldOnePaw={coldNineMs:round(performance.now()-start),counts};
}
console.log(JSON.stringify({passed:true,...report},null,2));
