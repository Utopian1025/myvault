// node scripts/test-pet-motion.cjs
// 用真实物种、毛色、网格和接触数据检查步态。只在隔离脚本内观察缓存。
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const ctx={Math,console,Date,Set,Map,Float32Array,Uint8Array,Uint16Array,Uint32Array};
ctx.window=ctx;vm.createContext(ctx);
for(const mod of ['core','sprites','data','beasts','isle3d','pets3dm','pet']){
  if(mod==='pet')ctx.PP.G={isle:true,W:1000,ground:700,pets:[]};
  const src=fs.readFileSync(path.join(__dirname,'../renderer/js/'+mod+'.js'),'utf8');
  vm.runInContext(src.replace('PP.PET3DM = { put,','PP.PET3DM = { cache, put,'),ctx,{filename:mod+'.js'});
}
const {Pet,SPECIES,g3,PET3DM}=ctx.PP;
const sample=id=>{
  const p=Pet.create(id,SPECIES[id].coats[0],id,{shiny:false});
  p.t=0;p.d.lop=false;p.anim='idle';
  return p;
};
function draw(p){
  const m=new g3.Mesh();PET3DM.put(m,p,0,0,0,0,5);return m;
}
const cat=sample('cat'),open=draw(cat);
cat.blinking=-.017;
assert.deepEqual(draw(cat).p,open.p,'眨眼倒计时变负后要睁眼');
cat.blinking=.106;
const half=draw(cat);assert.notDeepEqual(half.p,open.p,'应有半闭过渡');
cat.blinking=.056;
const shut=draw(cat);assert.notDeepEqual(half.p,shut.p,'半闭和闭眼应能区分');
cat.blinking=0;
assert.deepEqual(Array.from(open.feet[0]).slice(0,6),[0,0,0,5,0,1]);
const toePrints=open.feet[0][6];
assert.equal(toePrints.length,4,'站立时四爪都要落地');
for(const [x,y,z,r,w] of toePrints){
  assert.ok(Math.abs(x)<1.2&&Math.abs(y)<.56&&Number.isFinite(z)&&Math.abs(z)<.10);
  assert.ok(r>0&&r<.45&&w>.72&&w<=1);
}
assert.deepEqual([...new Set(toePrints.map(([x,y])=>(x>0?1:0)+(y>0?2:0)))].sort(),[0,1,2,3]);
for(const flag of ['airborne','held','inBed','isleSpot']){
  cat[flag]=true;assert.ok(!draw(cat).feet?.length,flag+' 不应登记地面接触');cat[flag]=false;
}
const rabbit=sample('rabbit'),ears=draw(rabbit);
rabbit.d.lop=true;assert.notDeepEqual(draw(rabbit).p,ears.p,'垂耳应有独立的几何形状');
rabbit.d.lop=false;rabbit.anim='jump';rabbit.hopP=.33;
const leap=draw(rabbit);assert.ok(!leap.feet?.length);
const bottom=m=>{let z=Infinity;for(let i=2;i<m.p.length;i+=3)z=Math.min(z,m.p[i]);return z;};
assert.ok(bottom(leap)>.12,'起跳时四脚应离地');
const quads=Object.keys(PET3DM.SP).filter(s=>PET3DM.SP[s].plan==='quad');
PET3DM.cache.clear();
// 从脊背查找一体网格。眼、耳、鼻尖和须等附加面不属于这层皮。
// 每条边必须有且只有两个反向的三角形，并检查是否一直连到四掌、颅面和尾尖。
let shells=0;
function shell(id){
  const model=Array.from(PET3DM.cache.values()).at(-1);
  const {I,P}=model.t,parts=model.rig.parts,size=P.length/3;
  const parent=Array.from({length:size},(_,i)=>i);
  function root(i){
    while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}
    return i;
  }
  for(let j=0;j<I.length;j+=3){
    const a=root(I[j]);parent[root(I[j+1])]=a;parent[root(I[j+2])]=a;
  }
  const back=root(parts.find(p=>p.kind==='spine'&&p.x===-1).ids[0]/3),links=new Map(),feet=new Set();
  for(const p of parts){
    if(p.kind==='foot'){
      assert.equal(root(p.ids[0]/3),back,id+' 腿部与躯干没有共边');
      feet.add(Number(p.rear)*2+Number(p.side===1));
    }
  }
  assert.equal(feet.size,4);
  const connected=kind=>parts.some(p=>p.kind===kind&&p.w===1&&p.ids.some(i=>root(i/3)===back));
  assert.ok(connected('head'),id+' 头身未连接');
  if(PET3DM.SP[id].tail!=='none')assert.ok(connected('tail'),id+' 尾根未连接');
  function edge(a,b){
    const key=Math.min(a,b)*size+Math.max(a,b);
    const n=links.get(key)||0,bit=a<b?1:2;
    assert.ok(!(n&bit),id+' 主体有多余的重复面');links.set(key,n|bit);
  }
  for(let j=0;j<I.length;j+=3)if(root(I[j])===back){
    const a=I[j],b=I[j+1],c=I[j+2];edge(a,b);edge(b,c);edge(c,a);
  }
  for(const n of links.values())assert.equal(n,3,id+' 存在开口或网格朝向相反');
  shells++;
}
let frames=0,worstFloor=0,maxVertices=0;
for(const id of quads){
  const p=sample(id),still=draw(p),count=PET3DM.cache.size;
  shell(id);
  const x=still.p[0];
  for(const anim of ['idle','walk','run']){
    p.anim=anim;
    for(let i=0;i<12;i++){
      p.t=i/12;
      const m=draw(p);
      const floor=bottom(m);
      if(anim==='idle'||anim==='walk'&&p.sp?.gait!=='hop')worstFloor=Math.max(worstFloor,Math.abs(floor));
      assert.ok(floor>=-.087&&floor<.537,id+' '+anim+' 足底高度 '+floor);
      assert.equal(m.p.length,still.p.length,id+' 循环帧拓扑发生变化');
      if(i===5)assert.notDeepEqual(m.p,still.p,id+' '+anim+' 姿态没有改变');
      assert.equal(PET3DM.cache.size,count,id+' 运动过程中不应重新生成网格');
      maxVertices=Math.max(maxVertices,m.m.length);
      frames++;
    }
  }
  assert.equal(still.p[0],x,id+' 填充后续帧时改写了先前输出');
  for(const anim of ['sit','sleep']){
    p.anim=anim;p.t=.25;
    const z=bottom(draw(p));
    assert.ok(z>=-.087&&z<.103,id+' '+anim+' 离地 '+z);
    shell(id);
  }
}
// 同一个承重脚掌在相距 0.01 格的两次采样中，应抵消身体的前移。
cat.anim='walk';cat.iw={d:.042};cat.t=.03;
const first=draw(cat);cat.iw.d+=.01;cat.t+=.02;
const second=draw(cat);
let contact=0;
for(let i=0;i<first.p.length;i+=3){
  if(first.p[i+2]<.008&&second.p[i+2]<.008&&Math.abs(second.p[i]+.01-first.p[i])<1e-5)contact++;
}
assert.ok(contact>=6,'找不到保持世界坐标的支撑足');
console.log(JSON.stringify({species:quads.length,shells,frames,worstFloor,maxVertices,contact,passed:true}));
