// node scripts/test-fauna-rig.cjs
// 真实游戏配色和网格。逐项检查异色、关键帧对应、支撑脚与静态模板隔离。
const assert=require('node:assert/strict'),vm=require('node:vm');
const fs=require('node:fs'),path=require('node:path');
const ctx={Math,console,Set,Map,Date,Float32Array,Uint16Array,Uint32Array,Uint8Array};
ctx.window=ctx;vm.createContext(ctx);
for(const mod of ['core','sprites','data','beasts','isle3d','atelier','../art/meshes/faunaAuricles','fishdex','aqua3d','pets3dm','pet']){
  if(mod==='pet')ctx.PP.G={isle:true,W:1000,ground:700,pets:[]};
  const source=fs.readFileSync(path.join(__dirname,'../renderer/js/'+mod+'.js'),'utf8');
  vm.runInContext(source.replace('PP.PET3DM = { put,','PP.PET3DM = { cache, tpl, poseOf, put,'),ctx,{filename:mod+'.js'});
}
const {Pet,SPECIES,g3,PET3DM}=ctx.PP,summary={species:0,coats:0,models:0,keyframes:0,blinkFrames:0,worldSteps:0,homeSizes:0,peak:0};
assert.equal(PET3DM.homeScale('unknown'),1);
assert.equal(PET3DM.homeScale('constructor'),1);
const draw=(p,anim,time,yaw=0)=>{
  p.anim=anim;p.t=time;
  const m=new g3.Mesh();
  PET3DM.put(m,p,0,0,0,yaw,5);
  assert.ok(m.p.length>0&&m.p.length===m.c.length&&m.p.length===m.n.length&&m.p.length===m.m.length*3,p.d.species+' 网格属性长度');
  let low=Infinity;
  for(let i=0;i<m.p.length;i+=3){
    const sq=m.n[i]**2+m.n[i+1]**2+m.n[i+2]**2;
    assert.ok(Number.isFinite(m.p[i]+m.p[i+1]+m.p[i+2]+m.c[i]+m.c[i+1]+m.c[i+2]),p.d.species+' 非有限顶点');
    assert.ok(sq>.97&&sq<1.03,p.d.species+' '+anim+' 非单位法线 '+sq);
    low=Math.min(low,m.p[i+2]);
  }
  if(!PET3DM.SP[p.d.species].aqua&&anim==='idle')assert.ok(low>-.057&&low<.097,p.d.species+' 待机脚底 '+low);
  summary.models++;summary.peak=Math.max(summary.peak,m.m.length);
  return m;
};
for(const [id,sp] of Object.entries(PET3DM.SP)){
  summary.species++;
  const palette=SPECIES[id].coats;
  const create=color=>{const p=Pet.create(id,color==='shiny'?palette[0]:color,id,{shiny:color==='shiny'});p.d.lop=false;return p;};
  const scale=PET3DM.homeScale(id);
  assert.ok(scale>=.6&&scale<=1,id+' 主岛伙伴比例超出范围');
  if(scale!==1){
    const p=create(palette[0]),m=new g3.Mesh();
    p.anim='idle';p.t=.25;
    const height=8*(sp.plan==='bird'?.6:.78)*scale;
    PET3DM.put(m,p,0,0,0,0,height);
    const x=m.p.filter((_,i)=>i%3===0);
    assert.ok(Math.max(...x)<=2.73,id+' 主岛朝前探出过远');
    assert.ok(Math.max(...x)-Math.min(...x)<=5.3,id+' 主岛身长过长');
    if(m.feet)assert.equal(m.feet[0][3],height,id+' 阴影比例未跟随');
    summary.homeSizes++;
  }
  for(const color of [...palette,'shiny']){
    const p=create(color);
    if(color!=='shiny')summary.coats++;
    for(const [i,pose] of ['idle','walk','sit','sleep'].entries())draw(p,pose,.189+.342*i,.812*i);
  }
  if(sp.aqua)continue;
  const p=create(palette[0]);
  if(sp.plan==='quad'){
    if(sp.ear==='long')continue;
    p.iw={d:.039};
    const m0=draw(p,'walk',.05);
    p.iw.d+=.01;
    const m1=draw(p,'walk',.063);
    let contact=0;
    for(let i=0;i<m0.p.length;i+=3){
      if(m0.p[i+2]<.008&&m1.p[i+2]<.008&&Math.abs(m1.p[i]-m0.p[i]+.01)<1e-5)contact++;
    }
    assert.ok(contact>=6,id+' 行进时找不到承重的脚');
    summary.worldSteps++;
    continue;
  }
  // 刺猬在城堡会直立。取与游戏相同的形态再检查相邻姿态的索引。
  const shape=id==='hedgehog'?{...sp,plan:'upright',quills:1}:sp;
  const spans=[];
  const air=['albatross','seagull','duck','parrot','bat'].includes(id);
  for(const anim of air?['idle','walk','fly']:['idle','walk']){
    PET3DM.cache.clear();
    const initial=draw(p,anim,0).p;
    if(id==='albatross'){
      const y=initial.filter((_,i)=>i%3===1);
      spans.push(Math.max(...y)-Math.min(...y));
    }
    for(let j=1;j<=11;j++){
      p.t=j*.237;
      const po=PET3DM.poseOf(p,shape);
      const a=PET3DM.tpl(p,shape,po).t,b=PET3DM.tpl(p,shape,po.next).t;
      assert.deepEqual(a.I,b.I,id+' '+anim+' 相邻关键姿势的三角面不能错位');
      assert.equal(a.P.length,b.P.length);
      draw(p,anim,p.t);summary.keyframes++;
    }
    assert.equal(PET3DM.cache.size,4,id+' '+anim+' 应只生成四份模板');
    assert.deepEqual(draw(p,anim,0).p,initial,id+' 插值污染初始姿势');
    const next=draw(p,anim,.017).p;
    assert.notDeepEqual(next,initial,id+' 两个相邻时刻应有动作');
    // 闭眼的网格与睁眼不同，仍须在四帧间连续插值，尤其是最后一帧回到第一帧的接缝。
    p.blinking=.063;
    const tested=new Set();
    for(let j=1;j<=128&&tested.size<4;j++){
      p.t=j*.0817;
      const po=PET3DM.poseOf(p,shape);
      assert(po.next&&po.f.closed&&po.next.f.closed,id+' '+anim+' 闭眼时动作被截断');
      if(tested.has(po.key))continue;
      const a=PET3DM.tpl(p,shape,po).t,b=PET3DM.tpl(p,shape,po.next).t;
      assert.deepEqual(a.I,b.I,id+' '+anim+' 闭眼时相邻关键姿势错位');
      assert.equal(a.P.length,b.P.length);
      tested.add(po.key);summary.blinkFrames++;
    }
    assert.equal(tested.size,4,id+' '+anim+' 闭眼模板未全覆盖');
    assert.equal(PET3DM.cache.size,8,id+' '+anim+' 常规和闭眼模板数');
    p.blinking=0;
  }
  if(id==='albatross'){
    const [idle,walk,fly]=spans;
    assert.ok(idle*1.3<walk&&walk*1.3<fly,'信天翁地面收翅，步行半展，飞行展开');
    summary.wingSpans=spans.map(x=>+x.toFixed(3));
  }
}
assert.equal(summary.homeSizes,12);
console.log(JSON.stringify({...summary,passed:true}));
