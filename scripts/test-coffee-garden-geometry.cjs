// 纯 Node 隔离测试。载入真实的地形、工具和作物定义；时钟与背包只在 VM 内存在。
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
let now=1750000000000;
const save={bag:{}},id='coffee',EC={
  E:()=>save,ITEMS:{},has:k=>save.bag[k]>0,give:(k,n=1)=>save.bag[k]=(save.bag[k]||0)+n
};
const env=vm.createContext({console,performance,Date:class extends Date {static now(){return now;}},
  PP:{econ:EC,isle:{dest:()=>id}}});
env.window=env;
for(const name of ['isle3d','cottages','coffeeGarden3d','country3d','country','coffee','wildlands3d','isleRoots','gateCrown3d','dest3d']){
  const file=path.resolve(__dirname,'../renderer/js',name+'.js');
  vm.runInContext(fs.readFileSync(file,'utf8'),env,{filename:file});
}
const {COUNTRY3D:G,COUNTRY:C,COFFEE_GARDEN:art,DEST:D,g3:{Mesh}}=env.PP;
const sites=Array.from(G.sites(id)),terrain=(x,y)=>D.surfZ(id,x,y);
assert.deepEqual(sites.map(s=>s.pk),[7140,7141,7142,7143,7144]);
const [a,b,c,rack,mill]=sites;
for(const s of sites){
  assert.ok(G.solid(id,s.u,s.v,.01)&&G.reserve(id,s.u,s.v,.08),s.nm+' 未预留空间');
  const d=s.kind==='coffeeTree'?2.7:2.5;
  for(const [x,y] of [[s.u,s.v+d],[s.u+d,s.v]])assert.ok(!G.solid(id,x,y,.21),s.nm+' 靠近位置被占');
}
const heights=Object.fromEntries(sites.map(s=>[s.pk,terrain(s.u,s.v)]));
function model(which,settings={}){
  const m=new Mesh();
  G[which](m,id,terrain,{state:C.state,...settings});
  const tag=which+' '+JSON.stringify(settings.work||{}),counts={};
  assert.ok(!m.ox&&!m.oy&&!m.oz&&!m.pick&&!m.sway,tag+' 绘制状态泄漏');
  assert.equal(m.p.length%9,0);
  for(const attr of ['p','n','c','m','w']){
    assert.equal(m[attr].length,m.p.length/('mw'.includes(attr)?3:1),tag+' '+attr);
    assert.ok(m[attr].every(Number.isFinite),tag+' 出现 NaN');
  }
  let degenerate=0,invalid=0,high=0,radius=0;
  for(let i=0,j=0;i<m.p.length;i+=3,j++){
    const pk=Math.floor(m.m[j]/32);
    assert.ok(!pk||pk>=7140&&pk<=7144,tag+' 未登记的拾取编号');
    if(Math.abs(Math.hypot(m.n[i],m.n[i+1],m.n[i+2])-1)>.01)invalid++;
    if(pk>=7140&&pk<=7142&&which==='products'){
      const site=sites[pk-7140];
      high=Math.max(high,m.p[i+2]-heights[pk]);
      radius=Math.max(radius,Math.hypot(m.p[i]-site.u,m.p[i+1]-site.v));
    }
    if(i%9)continue;
    counts[pk]=(counts[pk]||0)+1;
    const x=m.p[i+3]-m.p[i],y=m.p[i+4]-m.p[i+1],z=m.p[i+5]-m.p[i+2];
    const u=m.p[i+6]-m.p[i],v=m.p[i+7]-m.p[i+1],w=m.p[i+8]-m.p[i+2];
    if(Math.hypot(y*w-z*v,z*u-x*w,x*v-y*u)<1e-8)degenerate++;
  }
  assert.equal(degenerate,0,tag+' 退化面');assert.equal(invalid,0,tag+' 异常法线');
  assert.ok(radius<2.46&&high<7.16,'咖啡树超出操作位 '+JSON.stringify({radius,high}));
  if(which==='build')for(const s of sites)assert.ok(counts[s.pk]>0,s.nm+' 无固定可拾取面');
  return {triangles:m.p.length/9,counts,high,radius};
}
const base=model('build');
assert.deepEqual(model('build',{season:'winter',snowy:true}),base,'热带山坡不随寒带结冰');
const initial=model('products'),idle=model('dyn'),stages=[],actions={};
assert.deepEqual(save,{bag:{}},'画面读取意外写档');
for(let stage=0;stage<4;stage++){
  const state=()=>({stage,planted:true,sapling:!stage,k:stage/3});
  stages.push(model('products',{state}));
}
// 核对地图寻路可能选中的全部十六个方向。这里只排除准星空洞，实景拾取另由浏览器检验。
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
function firstPick(m,eye,look){
  const d=look.map((v,i)=>v-eye[i]);
  let depth=4,pk=-1;
  for(let i=0;i<m.p.length;i+=9){
    const p=m.p,a=[p[i],p[i+1],p[i+2]],u=[p[i+3]-a[0],p[i+4]-a[1],p[i+5]-a[2]],v=[p[i+6]-a[0],p[i+7]-a[1],p[i+8]-a[2]];
    const h=cross(d,v),det=dot(u,h);
    if(Math.abs(det)<1e-9)continue;
    const t=[eye[0]-a[0],eye[1]-a[1],eye[2]-a[2]],b=dot(t,h)/det;
    if(b<0||b>1)continue;
    const q=cross(t,u),c=dot(d,q)/det;
    if(c<0||b+c>1)continue;
    const l=dot(v,q)/det;
    if(l>0&&l<depth){depth=l;pk=Math.floor(m.m[i/3]/32);}
  }
  return pk;
}
let rays=0;
for(let stage=-1;stage<=3;stage++){
  const m=new Mesh(),state=()=>({stage:Math.max(0,stage),sapling:!stage,planted:stage>=0,k:Math.max(0,stage)/3});
  for(const part of ['build','products','dyn'])G[part](m,id,terrain,{state});
  for(const {u,v,pk,kind} of sites){
    const height={coffeeTree:3.42,coffeeBed:2.2,coffeeMill:2.4}[kind],d=kind==='coffeeTree'?2.7:2.5;
    for(let j=0;j<16;j++){
      const a=j*Math.PI/8,x=u+d*Math.cos(a),y=v+d*Math.sin(a);
      const got=firstPick(m,[x,y,terrain(x,y)+7.2],[u,v,terrain(u,v)+height]);
      assert.equal(got,pk,'首个拾取面 '+JSON.stringify({pk,stage,x,y}));
      rays++;
    }
  }
}
const verbs=[['cplant',c,0],['cpick',a,3],['cdry',rack,0],['cturn',rack,1],['ccollect',rack,3],['chull',mill,3]];
for(const [verb,site,stage] of verbs){
  let max=0;
  const state=s=>s===site?{stage,planted:verb!=='cplant'}:{stage:0,planted:false};
  for(let j=0;j<=40;j++){
    const progress=j/40,work={verb,pk:site.pk};
    const result=model('dyn',{state,progress,work});
    max=Math.max(max,result.triangles);
    for(const hand of [0,1]){
      const [x,y,z]=art.point(verb,progress,hand);
      assert.ok([x,y,z].every(Number.isFinite));
      if(verb==='chull'&&!hand)assert.ok(Math.abs(Math.hypot(x-.364,(z-2.49)/2.45)-.361)<.001,'摇把偏离轮轴');
    }
  }
  actions[verb]=max;
}
// 同一床果实不能在切换动态层时重影。日晒完成、刚开始收拢的网格逐顶点核对。
function meshOf(group,s,stage,verb,progress=0){
  const m=new Mesh().pk(s.pk),state={stage,planted:true};
  art[group][s.kind](m,s,state,{work:verb?{verb,site:s}:null,progress});
  return m;
}
function sameMesh(a,b,name){
  for(const attr of ['p','n','c','m','w']){
    const va=a[attr],vb=b[attr];
    assert.ok(va.length===vb.length&&va.every((n,i)=>Math.abs(n-vb[i])<1e-6),name+' '+attr);
  }
}
const bedRed=meshOf('harvest',rack,1),bedDried=meshOf('harvest',rack,3);
sameMesh(bedRed,meshOf('motion',rack,0,'cdry',1),'铺满后红果位置跳变');
sameMesh(bedDried,meshOf('motion',rack,3,'ccollect',0),'收干果时果实重排');
assert.equal(meshOf('harvest',rack,3,'ccollect').p.length,0,'收干果时残留静态果实');
assert.equal(meshOf('harvest',mill,3,'chull').p.length,0,'脱壳时残留静态干果');
const loaded=meshOf('harvest',mill,3),startHull=meshOf('motion',mill,3,'chull');
for(const attr of ['p','n','c','m','w']){
  assert.deepEqual(startHull[attr].slice(0,loaded[attr].length),loaded[attr],'料斗开机时干果位置跳变 '+attr);
}
sameMesh(meshOf('motion',mill,0),meshOf('motion',mill,3,'chull',1),'摇柄没有回到起点');
const traj=[];
for(let j=0;j<=24;j++){
  const progress=j/24,model=meshOf('motion',mill,3,'chull',progress);
  const spread=meshOf('motion',rack,0,'cdry',progress).p.length/9;
  const gather=meshOf('motion',rack,3,'ccollect',progress).p.length/9;
  if(j){
    assert.ok(spread>=traj.at(-1).spread,'铺晒出现倒退');
    assert.ok(gather<=traj.at(-1).gather,'收拢出现倒退');
  }
  traj.push({gather,spread});
  for(let i=0;i<model.p.length;i+=3){
    const x=model.p[i],y=model.p[i+1],z=model.p[i+2];
    if(z<3.526||y>.559)continue;
    const t=(z-3.526)/1.108;
    assert.ok(Math.abs(x)<=.447+.426*t&&Math.abs(y+.139)<=.368+.224*t,'干果穿过斗壁 '+JSON.stringify({x,y,z}));
  }
}
assert.equal(traj[0].spread,0);assert.equal(traj.at(-1).gather,0);
assert.ok(0<traj[12].spread&&traj[12].spread<traj.at(-1).spread);
assert.ok(0<traj[12].gather&&traj[12].gather<traj[0].gather);
const patch=new Mesh();art.landscape(patch,terrain);
for(let i=0;i<patch.p.length;i+=3){
  const x=patch.p[i],y=patch.p[i+1],z=patch.p[i+2];
  assert.ok(!(x>=19.5&&x<=24.8&&y>=31&&y<=38),'园圃侵入动物草地');
  assert.ok(z-terrain(x,y)<3.33,'园圃装饰高过手部操作高度');
}
const room=new Mesh().pk(D.PK.lmk);
env.PP.COTTAGES.tasting(room,{u:0,v:0,z:0,w:3.35,d:2.8,back:-2.02,
  box:(...args)=>room.box(...args),rod:(...args)=>room.cyl(...args),span:()=>assert.fail('房屋模型缺少横梁实现')});
for(let i=0;i<room.p.length;i+=3){
  const x=room.p[i],y=room.p[i+1],z=room.p[i+2],pk=Math.floor(room.m[i/3]/32);
  assert.equal(pk,D.PK.lmk,'品鉴案失去地标编号');
  assert.ok(Math.abs(x)<3.2&&(y<=-1.51||Math.abs(x)>2.79)&&y>=-2.59&&y<2.61&&z<=11.18,'品鉴道具侵入通道、墙或吊顶 '+[x,y,z]);
  assert.ok(Math.abs(Math.hypot(room.n[i],room.n[i+1],room.n[i+2])-1)<.011,'品鉴道具有异常法线');
}
for(const [eye,target] of [[[0,6,7.2],[0,-2.37,5.834]],[[0,0,7.2],[0,-2.37,7.638]],[[0,0,7.2],[0,-2.02,4.151]]]){
  assert.equal(firstPick(room,eye,target),D.PK.lmk,'未对准品鉴墙或盲品杯');
}
art.release();
assert.deepEqual(model('products'),initial,'释放顶点缓存后重建不一致');
const doWork=(site,verb)=>{
  assert.equal(C.action(site).verb,verb);assert.ok(C.perform(id,site,verb));
  assert.ok(!C.perform(id,site,verb),'重复结算 '+verb);
};
doWork(c,'cplant');doWork(a,'cpick');
assert.ok(C.state(c).sapling&&!C.state(a).sapling&&C.state(a).stage===0);
const after=model('products');
assert.ok(after.counts[a.pk]>after.counts[c.pk],'成树采收后未保留枝叶');
doWork(rack,'cdry');now+=24000;doWork(rack,'cturn');now+=42000;
doWork(rack,'ccollect');doWork(mill,'chull');
assert.equal(save.bag.coffeeGreen,1);assert.equal(save.bag.coffeeCherry,0);assert.equal(save.bag.coffeeDried,0);
assert.equal(C.state(b).stage,3);now+=21600000;
assert.equal(C.state(a).stage,3);assert.equal(C.state(c).stage,3);
console.log(JSON.stringify({passed:true,base,initial,idle,stages,actions,rays,tasting:room.p.length/9,bag:save.bag},null,2));
