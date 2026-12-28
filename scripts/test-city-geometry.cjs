// 北岸、树根、蛙栖睡莲、温室和崖居。实走与鱼群见 test-swim-dock 及 test-home-shoals。
// node scripts/test-city-geometry.cjs
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict');
const env=vm.createContext({console,performance,setInterval(){},PP:{G:{},ACTIONS:{}}});
env.window=env;
for(const id of ['isle3d','limewash','isleRoots','isle_models','econ','life','aqua3d','fort_city','botany','ravine']){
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
  const result=inspect(m,tag,[0,8,165]);
  assert.ok(m.m.some(k=>(k>>5)===165),'暖管与活动气窗沿用室内阀门编号');
  const deck=new Mesh();
  C.gateBridge(deck,{snow},gate);
  const bridge=inspect(deck,tag+' 吊桥');
  assert.equal(m.pick,0,'泉边拾取状态须复位');
  assert.equal(m.m.filter(x=>x===8*32+MAT.lake).length,9*C.SHORE.length,'可钓鱼水面覆盖岸线');
  assert.equal(C.SHORE.length>136,true);
  for(const [x,y] of C.SHORE)assert.ok(Number.isFinite(C.shoreDist(x,y))&&Math.abs(C.shoreDist(x,y))<.00001,'水缘偏离样条');
  // 从钓岸和水面曾经看到顶端平切的六角圆管。由上向下直接投影，水面之上不能命中孤立的树根截面。
  const roots=[[20.9,3.38],[29.4,5.81],[22.82,8.29]];
  const bark={p:[]},leaf={p:[]},areas=[0,0,0,0],surfaces=[0,0,0,0],seen=new Set();
  for(let i=0;i<m.w.length;i+=3){
    const mat=m.m[i]%32,x=m.p[3*i],y=m.p[3*i+1],z=m.p[3*i+2];
    if(y>11||x<16||x>34||z>17.6)continue;
    const code=m.w[i];
    if(code>=2097152&&code<4194304){
      assert.equal(mat,MAT.leaf,'植株材质');
      const shape=Math.floor((code-2097152)/65536)%4;
      for(let k=0;k<3;k++){
        assert.equal(Math.floor((m.w[i+k]-2097152)/65536)%4,shape,'同一表面错用了两种叶轴');
        assert.equal(Math.fround(m.w[i+k]),m.w[i+k],'叶片坐标在 GPU 上传时溢出');
      }
      areas[shape]++;
    }
    if(code>=-995&&code<=-992)surfaces[code+995]++;
    if(mat===MAT.bark)bark.p.push(...m.p.slice(i*3,i*3+9));
    if(mat===MAT.leaf&&z<C.WL+.311&&z>C.WL)leaf.p.push(...m.p.slice(i*3,i*3+9));
    if(mat===MAT.lake&&code===-996){
      if(m.c[i*3]>.93)seen.add('foam');
      else seen.add('jet');
    }
  }
  for(const [x,y] of roots)assert.ok(support(bark,x,y)<C.WL-.018,'旧切口再次露出水面 '+[x,y]);
  assert.ok(seen.has('jet')&&seen.has('foam'),'支流和泡沫都要可见');
  assert.ok(surfaces[0]>0&&surfaces[3]>0,'裸岩和原木表面缺失');
  if(!snow){
    assert.ok(areas.every(x=>x>10),'四种叶轴');
    assert.ok(surfaces.every(x=>x>10),'裸岩、泥砂、苔和桤根');
    assert.ok(support(leaf,20.643,3.351)>C.WL,'遮挡修复后睡莲消失');
  }
  const {RAVINE:R}=env.PP;
  assert.equal(R.home.z,-18);
  assert(R.floor(20.751,24.707)<-33);
  assert(!C.ARCHIVE&&!C.HOMES&&!C.HOUSES&&!C.relicSites);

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
  return {tag,...result,bridge,areas,surfaces,drops:near.p.length/9};
}
const summer=build(false),winter=build(true);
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

console.log(JSON.stringify({summer,winter,plants,frogPads}));
