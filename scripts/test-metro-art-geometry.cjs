// 检查四季地面、房间、灯、船、中文招牌与人流。互动、真实碰撞和视觉复核在 test-metro-art.cjs。
const assert=require('node:assert/strict'),vm=require('node:vm');
let epoch=Date.now();
class TestDate extends Date { static now(){return epoch;} }
const ctx=vm.createContext({window:{},console,performance,Date:TestDate});
const PP=require('./load-landscapes.cjs')(ctx);
const D=PP.DEST,C=PP.METRO3D,A=PP.ATELIER;
for(const name of ['metroFerry','metroLettering','metroShell','metroBridge']){
  assert(A.has(name),name+' 未从正式页面导入');
  const {v,f}=A.model(name);
  for(let i=0;i<v.length;i+=6)assert(Math.abs(Math.hypot(v[i+3],v[i+4],v[i+5])-1)<.0001,name+' 法线长度');
  assert(f.length>1200,name+' 缺少网格');
}
const roster=new Map();
for(let h=0;h<24;h++){
  const people=C.people(0,h);
  assert.equal(new Set(people.map(s=>s.pk)).size,people.length);
  for(const p of people)roster.set(p.pk,p);
  if(h>=22||h<5)assert.equal(people.length,0,'深夜不安排居民一直工作');
}
const coordinates=[...C.sites,...C.extras,...roster.values()];
assert.equal(coordinates.length,18);assert.equal(new Set(coordinates.map(s=>s.pk)).size,18);
for(const site of C.sites){
  assert.equal(C.room(...site.stand),site.room,site.nm+' 不在店内');
  assert.equal(C.room(...site.outside),null,site.nm+' 跨门');
  assert.equal(C.find(site.pk),site);
  assert.equal(C.find(site.id),site);
  for(const u of [-site.w,site.w])for(const v of [-site.d,site.d]){
    const [x,y]=site.pt(u,v);
    assert(D.inside(x,y,.12,'metro'),site.nm+' 外角越界 '+x+' '+y);
    assert(Math.abs(C.floor(x,y)-1.25)<.001,site.nm+' 房屋悬空');
  }
}
for(const s of C.spots){
  assert(C.walkZ(s.u,s.v)>.4,s.name+' 站位进水');
  let d=0;
  for(let x=1;x<7;x+=.25){
    const u=s.u+x*Math.cos(s.yaw),v=s.v+x*Math.sin(s.yaw);
    if(D.inside(u,v,.4,'metro')&&C.walkZ(u,v)<-.75)d++;
  }
  assert(d>3,s.name+' 鱼竿没有抛投净空');
}
for(const season of ['spring','summer','autumn','winter']){
  const start=performance.now(),m=D.build('metro',{season,snow:season==='winter'});
  const n=m.p.length/9;
  assert(n>30000&&n<220000,season+' 静态三角面预算 '+n);
  assert.equal(m.pick,0);assert.equal(m.sway,0);
  const ids=new Set();
  const trees=D.trees('metro');
  assert.equal(trees.length,20);
  for(const [u,v,sp,z] of trees){
    assert(!C.room(u,v)&&D.inside(u,v,1.2,'metro')&&Math.abs(C.floor(u,v)-z)<.02,sp+' 根部悬空或穿墙');
  }
  for(let i=0;i<m.m.length;i+=3)ids.add(m.m[i]>>5);
  for(const id of [D.PK.gate,...trees.map((_,i)=>D.PK.tree+i),...C.lamps.map((_,i)=>D.PK.lamp+i),...C.sites.map(s=>s.pk),...C.extras.map(s=>s.pk)])
    assert(ids.has(id),season+' 缺少拾取编号 '+id);
  for(const key of ['p','n','c','m','w'])assert(m[key].every(Number.isFinite),season+' 非法属性 '+key);
  console.log({season,n,ms:Math.round(performance.now()-start)});
}

const schools=new Set();
let samples=0,roomBelow=10;
for(let j=0;j<7200;j++){
  for(const fish of C.fishPose(j/30)){
    const {species,u,v,z}=fish;
    schools.add(species);samples++;
    const clearance=z-C.floor(u,v);
    roomBelow=Math.min(roomBelow,clearance);
    assert(D.inside(u,v,.4,'metro')&&z<-.95&&clearance>1.23,species+' 鱼群接近水面、外缘或海床');
    assert(!(u>39&&u<43.34&&v>16.3&&v<26.68)&&!C.onPier(u,v,.204),species+' 鱼群接近桩脚或客轮');
  }
}
assert.equal(schools.size,3);
console.log({samples,schools:[...schools],roomBelow});
let walkers=0,nearest=10,fastest=0;
for(const h of [5,6,7,10,15,18,19,20,21]){
  let last=[];
  for(let j=0;j<7200;j++){
    const crowd=C.people(j/30,h,null);
    for(const p of crowd){
      const {u,v}=p;
      walkers++;
      const prev=last.find(q=>q.pk===p.pk);
      if(prev)fastest=Math.max(fastest,Math.hypot(prev.u-u,prev.v-v));
      for(const q of crowd)if(q.pk!==p.pk)nearest=Math.min(nearest,Math.hypot(q.u-u,q.v-v));
      assert(!C.room(u,v)&&C.walkZ(u,v)>.9,p.nm+' 进入房屋或海中');
      assert(!C.lamps.some(([x,y])=>Math.hypot(x-u,y-v)<.553),p.nm+' 擦到灯柱');
      assert(!D.trees('metro').some(([x,y])=>Math.hypot(x-u,y-v)<.651),p.nm+' 撞树');
    }
    last=crowd;
  }
}
assert(fastest<.184,'让路时横移过快 '+fastest);
assert(nearest>.794,'迎面相遇时太近 '+nearest);
console.log({walkers,fastest,nearest});

// 直接截取真实网格的三根钟针和公所面板，核对本机昼夜与只读社会数据。
const board=PP.G={save:{econ:{metro:{pool:{power:60,water:35},boxes:28,projects:{solar:1,water:2,ferry:1}}}}};
const snapshot=JSON.stringify(board);
for(const [hour,minute,second] of [[0,0,0],[6,15,41],[12,31,55],[15,37,24],[23,59,59]]){
  epoch=new Date(2026,9,22,hour,minute,second).getTime();
  const mesh=new PP.g3.Mesh(),stems=[],fn=mesh.stem;
  mesh.stem=function(...args){if(stems.length<3)stems.push(args[1]);return fn.apply(this,args);};
  C.dyn(mesh,{player:{u:24,v:10,z:1.25},t:5.44});
  const expected=[(hour+minute/60+second/3600)/12,(minute+second/60)/60,second/60];
  for(let i=0;i<3;i++){
    const tip=stems[i],a=Math.atan2(tip[0]-24.6,(tip[2]-24.37)/2.45),b=expected[i]*Math.PI*2;
    assert(Math.abs(Math.sin((a-b)*.5))<.000001,'钟针方向偏差');
  }
  let active=0;
  for(let i=0;i<mesh.m.length;i+=3)
    if((mesh.m[i]>>5)===7405&&(mesh.m[i]&31)===PP.g3.MAT.glow)active++;
  assert.equal(active,(6+4+7)*2+(1+2+1)*6);
  assert.equal(JSON.stringify(board),snapshot,'绘制公所时擅自扣除了资源');
}
console.log('clock and public panel verified at 5 local times');
