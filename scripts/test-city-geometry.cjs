// 独立加载正式网格构建器，检查两季岛壳、八件遗物、花盆各阶段和运动中的水滴。
// 浏览器里整程的通行、准星和回档检查见 test-city-relics 与 test-city-greenhouse。
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict');
const env=vm.createContext({console,performance,setInterval(){},PP:{G:{},ACTIONS:{}}});
env.window=env;
for(const id of ['isle3d','isle_models','econ','life','aqua3d','fort_city']){
  const file=path.resolve(__dirname,'../renderer/js',id+'.js');
  vm.runInContext(fs.readFileSync(file,'utf8'),env,{filename:file});
}
const {g3:{Mesh,MAT},CITY:C,LIFE}=env.PP;
const gate=require('./isolated-castle.cjs')().P.FORT.GATEI;
const inspect=(m,name,picks=[0])=>{
  assert.ok(m.p.length&&m.p.length%9===0,name+' 三角形数');
  const count=m.p.length/3;
  for(const key of ['p','n','c','m','w']){
    assert.equal(m[key].length,count*('mw'.includes(key)?1:3),name+' '+key+' 长度');
    assert.ok(m[key].every(Number.isFinite),name+' '+key+' 非有限数');
  }
  assert.equal(m.sway,0,name+' 摆动未复位');
  const ids=new Set();
  let degenerate=0,abnormal=0;
  for(let i=0;i<m.p.length;i+=3){
    ids.add(Math.floor(m.m[i/3]/32));
    if(Math.abs(Math.hypot(m.n[i],m.n[i+1],m.n[i+2])-1)>.01)abnormal++;
    if(i%9)continue;
    const ax=m.p[i+3]-m.p[i],ay=m.p[i+4]-m.p[i+1],az=m.p[i+5]-m.p[i+2];
    const bx=m.p[i+6]-m.p[i],by=m.p[i+7]-m.p[i+1],bz=m.p[i+8]-m.p[i+2];
    if(Math.hypot(ay*bz-az*by,az*bx-ax*bz,ax*by-ay*bx)<1e-7)degenerate++;
  }
  assert.deepEqual([...ids].sort((a,b)=>a-b),picks,name+' 拾取编号');
  assert.equal(degenerate,0,name+' 零面积面');
  assert.equal(abnormal,0,name+' 非单位法线');
  return {triangles:m.p.length/9,degenerate,abnormal};
};
function build(snow){
  const m=new Mesh(),tag=snow?'winter':'summer';
  C.build(m,{snow},{pkFish:8});
  const result=inspect(m,tag,[0,8,C.ARCHIVE.pk]);
  const deck=new Mesh();
  C.gateBridge(deck,{snow},gate);
  const bridge=inspect(deck,tag+' 吊桥');
  assert.equal(C.HOUSES.length,5,'五户民居');
  for(const {door,hatch,levels} of C.HOUSES){
    assert.ok([...door,...hatch,...levels].every(Number.isFinite),'门槛和楼板坐标');
    assert.ok(levels.length>=2&&levels.every((h,i)=>i===0||h>levels[i-1]+1.3),'楼层净空不足');
  }
  const kinds=new Set(C.HABITATS.map(h=>h.kind));
  for(const id of ['shrimp','fish','loach','snail','crab'])assert.ok(kinds.has(id),'水草附近缺少 '+id+' 栖点');
  assert.equal(m.pick,0,'城市拾取状态须复位');
  assert.equal(m.m.filter(x=>x===8*32+MAT.lake).length,6,'可钓鱼水面');
  assert.ok(C.lights.length>0&&C.lights.length<=10,'灯数');
  for(const [u,v,z,power] of C.lights){
    assert.ok(C.inBasin(u,v)&&z>C.FLOOR&&z<C.CEIL&&Number.isFinite(power)&&power!==0,'水下灯位');
  }
  const near=new Mesh(),late=new Mesh(),far=new Mesh();
  C.drawSpray(near,0,[54,15,-5]);C.drawSpray(late,.623,[54,15,-5]);C.drawSpray(far,.623,[-212,4,7]);
  assert.equal(far.p.length,0,'远处飞沫裁剪');
  if(snow){
    assert.equal(C.fallMist,null,'冰封期停雾');
    assert.equal(near.p.length+late.p.length,0,'冰封期停水');
  }else{
    assert.ok(C.fallMist?.length===3&&C.fallMist.every(Number.isFinite));
    assert.deepEqual(inspect(near,'飞沫起点'),inspect(late,'飞沫终点'));
    assert.ok(near.p.some((q,i)=>Math.abs(q-late.p[i])>.07),'飞沫未移动');
    assert.ok(near.m.every(x=>x===MAT.water)&&near.p.length/9<=200,'动态水滴材质或预算');
  }
  return {tag,...result,bridge,homes:C.HOMES.length,habitats:C.HABITATS.length,lights:C.lights.length,drops:near.p.length/9};
}
const locations=()=>JSON.stringify([C.HOMES,C.HABITATS,C.lights,C.HOUSES]);
const summer=build(false),ecology=locations(),winter=build(true);
assert.equal(locations(),ecology,'换季后水下灯位、民居或栖息地变化');
assert.equal(summer.bridge.triangles,winter.bridge.triangles,'换季后吊桥几何变化');
const relics={};
assert.equal(Object.keys(C.relicSites).length,8,'遗物数');
for(const [i,[id,[u,v,z]]] of Object.entries(C.relicSites).entries()){
  const r={id,i,u,v,z,col:'#dba858'},pick=180+i,a=new Mesh().pk(pick),b=new Mesh().pk(pick);
  C.drawRelic(a,r,0);C.drawRelic(b,r,1.24);
  const h=inspect(a,id,[pick]);
  assert.deepEqual(h,inspect(b,id+' 光标脉动',[pick]));
  const n=C.relicBody(r,false).frameEnd;
  assert.ok(b.p.slice(0,n).some((v,i)=>Math.abs(v-a.p[i])>.001),id+' 光标静止');
  const dz=Math.min(...a.p.slice(n+2).filter((_,i)=>i%3===0))-z;
  if(id==='shard'){
    assert.ok(dz>.935&&dz<1.115,'浮石过高或过低');
    assert.ok(a.p.slice(n).some((v,i)=>Math.abs(v-b.p[n+i])>.041),'浮石静止');
  }else{
    assert.ok(Math.abs(dz-.851)<.0001,id+' 未接触凹面 '+dz);
    assert.deepEqual(a.p.slice(n),b.p.slice(n),id+' 底座上不应转动');
  }
  const hit=(x,y,h,end,got)=>C.hitsTreasure(x,y,h,end,.2,.08,1.3,got);
  assert.ok(hit(u,v,z+1.15,null),id+' 穿模');
  assert.ok(hit(u-1,v,z+1.15,[u+1,v,z+1.15]),id+' 横游穿模');
  assert.ok(hit(u,v,z+4,[u,v,z-.5]),id+' 下潜穿模');
  assert.ok(!hit(u,v,z+3.1,null),id+' 头顶游过');
  assert.ok(!hit(u-.9,v,z+1.15,[u-.9,v+1,z]),id+' 旁边游过');
  assert.ok(!hit(u,v,z+1.15,null,{[id]:true}),id+' 拾取后仍阻挡');
  relics[id]=h.triangles;
}
const plants={};
for(const id of LIFE.RARE_IDS){
  const item=LIFE.PL[id],stages=[];
  for(let stage=0;stage<=3;stage++){
    const key=id+' '+stage,pick=160+stage,m=new Mesh().pk(pick);
    C.specimen(m,item,stage,11,43,1.846,.71);
    const h=inspect(m,key,[pick]);
    let radius=0,top=-100,bottom=100;
    for(let i=0;i<m.p.length;i+=3){
      radius=Math.max(radius,Math.hypot(m.p[i]-11,m.p[i+1]-43));
      top=Math.max(top,m.p[i+2]);bottom=Math.min(bottom,m.p[i+2]);
    }
    assert.ok(radius<1.064&&top<7.1&&bottom<1.849,key+' 越过盆沿或悬空 '+JSON.stringify({radius,top,bottom}));
    stages.push(h.triangles);
  }
  plants[id]=stages;
}
// 核对青蛙最低的趾端落到实际叶片上。按面片重心坐标求高度，也覆盖曲边和叶脉。
function support(mesh,x,y){
  let h=-Infinity;
  for(let k=0;k<mesh.p.length;k+=9){
    const [a,b,z,c,d,s,e,f,t]=mesh.p.slice(k,k+9),u=c-a,v=d-b,p=e-a,q=f-b;
    const det=u*q-v*p;
    if(Math.abs(det)<1e-10)continue;
    const i=((x-a)*q-(y-b)*p)/det,j=((y-b)*u-(x-a)*v)/det;
    if(Math.min(i,j,1-i-j)>=-1e-7)h=Math.max(h,z+i*(s-z)+j*(t-z));
  }
  return h;
}
const frogPads={samples:0,minClearance:Infinity,maxClearance:-Infinity,low:Infinity,high:-Infinity};
assert.equal(C.FROG_PADS.length,3);
for(const [x,y] of C.FROG_PADS)for(const lod of [0,1])for(let k=0;k<12;k++){
  const t=.416*k,yaw=.79*k+x+y,pad=new Mesh(),frog=new Mesh(),pose={lod,pitch:0};
  const z=C.drawFrogPad(pad,x,y,C.WL,t,yaw);
  if(k===0)inspect(pad,'蛙栖睡莲');
  env.PP.AQUA.swim('frog',pose,.7,t,k*4);
  env.PP.AQUA.put(frog,'frog',x,y,z,yaw,.7,pose);
  let base=Infinity,gap=Infinity;
  for(let i=2;i<frog.p.length;i+=3)base=Math.min(base,frog.p[i]);
  for(let i=0;i<frog.p.length;i+=3){
    if(frog.p[i+2]>base+.026)continue;
    const h=support(pad,frog.p[i],frog.p[i+1]);
    assert.ok(h>C.WL,'趾端离开卷边 '+JSON.stringify({lod,x,y,k,h}));
    gap=Math.min(gap,frog.p[i+2]-h);
  }
  assert.ok(gap>=-.01&&gap<=.004,'蛙和莲叶分离 '+JSON.stringify({lod,k,gap}));
  frogPads.samples++;
  frogPads.low=Math.min(frogPads.low,z);
  frogPads.high=Math.max(frogPads.high,z);
  frogPads.minClearance=Math.min(frogPads.minClearance,gap);
  frogPads.maxClearance=Math.max(frogPads.maxClearance,gap);
}
assert.ok(frogPads.high-frogPads.low>.042,'莲叶应轻微浮动');
console.log(JSON.stringify({passed:true,summer,winter,relics,plants,frogPads},null,2));
