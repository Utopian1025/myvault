// 独立加载正式网格构建器，检查两季岛壳、八件遗物、花盆各阶段和运动中的水滴。
// 浏览器里整程的通行、准星和回档检查见 test-city-relics 与 test-city-greenhouse。
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict');
const env=vm.createContext({console,performance,setInterval(){},PP:{econ:{ITEMS:{},CROPS:{}},ACTIONS:{}}});
env.window=env;
for(const id of ['isle3d','isle_models','life','fort_city']){
  const file=path.resolve(__dirname,'../renderer/js',id+'.js');
  vm.runInContext(fs.readFileSync(file,'utf8'),env,{filename:file});
}
const {g3:{Mesh,MAT},CITY:C,LIFE}=env.PP;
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
  const result=inspect(m,tag,[0,8]);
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
  return {tag,...result,homes:C.HOMES.length,habitats:C.HABITATS.length,lights:C.lights.length,drops:near.p.length/9};
}
const summer=build(false),ecology=JSON.stringify([C.HOMES,C.HABITATS,C.lights]),winter=build(true);
assert.equal(JSON.stringify([C.HOMES,C.HABITATS,C.lights]),ecology,'换季后水下灯位或栖息地变化');
const relics={};
assert.equal(Object.keys(C.relicSites).length,8,'遗物数');
for(const [i,[id,[u,v,z]]] of Object.entries(C.relicSites).entries()){
  const r={id,i,u,v,z,col:'#dba858'},pick=180+i,a=new Mesh().pk(pick),b=new Mesh().pk(pick);
  C.drawRelic(a,r,0);C.drawRelic(b,r,1.24);
  const h=inspect(a,id,[pick]);
  assert.deepEqual(h,inspect(b,id+' 转动后',[pick]));
  assert.ok(b.p.some((v,i)=>Math.abs(v-a.p[i])>.041),id+' 未转动');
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
console.log(JSON.stringify({passed:true,summer,winter,relics,plants},null,2));
