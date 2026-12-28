// node scripts/test-high-frame.cjs [输出目录] [winter]
// 实际屋壳、横梁、板底和窗座的 CPU 检查。看画面另用真实游戏视角，勿以静态接触代替。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {K,face,touches}=require('./surface-contact.cjs');
const {P,load,econ,context}=require('./isolated-castle.cjs')();
require('./load-landscapes.cjs')(context);
for(const n of ['coffee3d','fishdex','aqua3d','angling','souvenir','homeGrid'])load('js/'+n);
const out=process.argv[2],season=process.argv[3]||'summer';
const opts={season,snow:season==='winter',deco:[],furn:econ.layout};
const report={season,issues:[],openings:[],lamps:[]};
const check=(v,name,prop)=>{if(!v)report.issues.push({name,prop});};
const fix=x=>+x.toFixed(5);
// 拼接前独立保留实际的承力屋面，检查构件是否确实与房屋相接。
load('js/fort',src=>src.replace('  PP.FORT = {',`  PP.FORT = { rimVillage,host(out,o){
  for(const r of ROOMS){
    if(r.noShell)continue;
    if(r.c){roundRoom(out,r,null,o);roundTop(out,r,null,o);}
    else inFrame(out,r,()=>{rectRoom(out,r,null,o);hutRoof(out,r,Z[r.lv]+roomH(r),o,coverOf(r).list.length>0);cantilever(out,r);});
  }
  carveDoors(out);
},`));
const F=P.FORT,H=P.HIGHFRAME,G=P.g3;
assert(F.host&&H.terrace&&H.obstacles);
const model=new G.Mesh(),host=new G.Mesh();
const rim=new G.Mesh();
function separate(m,names,draw){
  const ranges=[],saved={};
  // 真实门洞裁切会压缩顶点序列。与水晶球分层共用同一套边界重排，不把别的墙片算进窗架。
  (m.globeLayers||={}).trim=ranges;
  for(const name of names){
    const fn=saved[name]=H[name];
    H[name]=(mesh,...args)=>{
      assert.equal(mesh,m);
      const start=mesh.p.length;
      fn(mesh,...args);
      if(mesh.p.length>start)ranges.push([start/3,mesh.p.length/3]);
    };
  }
  try{draw();}finally{Object.assign(H,saved);}
  const body={p:[]},parts={p:[]};
  let offset=0;
  for(const [a,b] of ranges){
    for(;offset<a*3;offset++)body.p.push(m.p[offset]);
    for(;offset<b*3;offset++)parts.p.push(m.p[offset]);
  }
  for(;offset<m.p.length;offset++)body.p.push(m.p[offset]);
  assert(parts.p.length>0);
  return [parts,body];
}
const facade=separate(host,['arch','nook'],()=>F.host(host,opts));
const savedBuild=P.RAVINE_ART.build;
let gallery;
try{
  P.RAVINE_ART.build=()=>{};
  gallery=separate(rim,['gallery'],()=>F.rimVillage(rim,null,opts));
}finally{P.RAVINE_ART.build=savedBuild;}
// 同一盏回廊灯必须能点到灯骨与灯罩，不能碰巧选中另一层的采露人或他的器物。
const trail=new G.Mesh();
P.RAVINE_ART.switchback(trail,opts,F);
const trailLights=P.RAVINE.wick.map(({u,v,z,id})=>[u,v,z,id,0]);
const galleryLights=F.GAL_LAMPS(),both=galleryLights.concat(trailLights),dark=Object.fromEntries(both.map(q=>[q[3],true]));
const litFixture=F.fixtureMesh(null,null,{}),offFixture=F.fixtureMesh(null,null,dark);
check(galleryLights.length===9&&trailLights.length===3&&new Set(both.map(q=>q[3])).size===12,'灯号重复',both);
report.galleryLights=[];report.trailLights=[];
for(const [u,v,z,id,lv] of both){
  const entry={id,lv,staticVertices:0,lit:0,dark:0,minGap:Infinity,maxGap:0};
  const height=lv?F.Z[lv]+4.847:P.RAVINE.bank(Math.atan2(v-24,u-24))+5.144;
  check((id<451||id>455)&&F.outdoorFixtures[id]?.lv===lv&&Math.abs(height-z)<1e-5,'壁灯位置或拾取错误',entry);
  for(const pk of (lv?rim:trail).m)if(pk>>5===id)entry.staticVertices++;
  for(const [mesh,key,mat] of [[litFixture,'lit',6],[offFixture,'dark',12]]){
    for(let i=0;i<mesh.m.length;i++)if(mesh.m[i]>>5===id){
      const x=mesh.p[i*3]-u,y=mesh.p[i*3+1]-v,h=mesh.p[i*3+2]-z;
      const r=Math.hypot(x,y),theta=Math.atan2(y,x);
      const gap=.214*(.96+.155*(h+.347)/.694)-r;
      check((mesh.m[i]&31)===mat&&Math.abs(Math.sin(3*theta))<.0001,'灯罩方向或灯芯材质',entry);
      entry.minGap=Math.min(entry.minGap,gap);entry.maxGap=Math.max(entry.maxGap,gap);entry[key]++;
    }
  }
  check(entry.staticVertices&&entry.lit>=36&&entry.lit===entry.dark&&entry.minGap>=.002&&entry.maxGap<.013,'灯罩与外框相交或脱离',entry);
  (lv?report.galleryLights:report.trailLights).push(entry);
}
model.pk(952);model.sway=.327;model.at(5,3,2);
H.build(model,opts);
assert.deepEqual([model.pick,model.sway,model.ox,model.oy,model.oz],[952,.327,5,3,2]);
const deck=new G.Mesh(),store=F.RM.store,bath=F.RM.bath,level=store.lv+1,base=F.Z[level];
H.terrace(deck,store,base,opts);
for(const [name,m] of [['frame',model],['terrace',deck]]){
  const n=m.p.length/9;
  report[name]=n;assert(n>0&&n<24000,name+' 面数异常 '+n);
  for(const key of ['p','m','n','c','w'])assert(m[key].every(Number.isFinite),name+' '+key);
  assert(m.m.every(x=>x>=0&&x<32),name+' 挡住其他交互');
  let radial=Infinity,lowest=Infinity;
  for(let i=0;i<m.p.length;i+=3){
    assert(Math.hypot(m.n[i],m.n[i+1],m.n[i+2])>.98,name+' 退化三角面 '+i);
    radial=Math.min(radial,Math.hypot(m.p[i]-F.CEN[0],m.p[i+1]-F.CEN[1]));
    lowest=Math.min(lowest,m.p[i+2]);
  }
  check(radial>F.RAMPS[0].edge+.82,name+' 侵入崖口',radial);
  check(lowest>=P.CITY.GT-.28,name+' 支座穿出土层',lowest);
  report[name+'Bounds']={radial:fix(radial),lowest:fix(lowest)};
}
for(const config of [{focus:'bath'},{cut:{lv:1}},{cut:{lv:2}}]){
  const m=new G.Mesh();H.build(m,{...config,...opts});
  if(config.focus)assert.equal(m.p.length,0);
  else for(let i=2;i<m.p.length;i+=3)assert(m.p[i]<F.Z[config.cut.lv]+.25,'剖面残留上层支座');
}
// 三角面以空间分箱建立接触图。每个连通件必须接到实测屋面或真实地面。
function footprints(mesh,shell,tolerance,ground=P.CITY.GT+.012,limit=F.Z[3]+.1){
  const n=mesh.p.length/9,root=new Int32Array(n+1),cells=new Map();
  const src=Array.from({length:n},(_,i)=>face(mesh.p,i*9));
  for(let i=0;i<=n;i++)root[i]=i;
  function find(i){while(i!==root[i]){root[i]=root[root[i]];i=root[i];}return i;}
  const join=(i,j)=>{const a=find(i),b=find(j);root[Math.min(a,b)]=Math.max(a,b);};
  const span=(t,fn)=>{
    for(let i=Math.floor(t.x-tolerance);i<=Math.floor(t.X+tolerance);i++)
      for(let j=Math.floor(t.y-tolerance);j<=Math.floor(t.Y+tolerance);j++)
        for(let k=Math.floor(t.z-tolerance);k<=Math.floor(t.Z+tolerance);k++)fn(i*1048576+j*1024+k);
  };
  const close=(a,b)=>a.x<=b.X+tolerance&&a.X>=b.x-tolerance&&a.y<=b.Y+tolerance&&a.Y>=b.y-tolerance&&
    a.z<=b.Z+tolerance&&a.Z>=b.z-tolerance&&touches(a,b,tolerance);
  for(const a of src){
    if(a.z*K<=ground)join(n,a.i);
    span(a,key=>{
      let list=cells.get(key);
      if(!list)cells.set(key,list=[]);
      for(const q of list)if(find(a.i)!==find(q.i)&&close(a,q))join(a.i,q.i);
      list.push(a);
    });
  }
  let islands=new Set(src.map(a=>find(a.i))).size;
  for(let i=0;i<shell.p.length;i+=9){
    const a=face(shell.p,i);
    if(a.z*K>limit)continue;
    span(a,key=>{
      const list=cells.get(key);
      if(!list)return;
      for(const q of list)if(find(q.i)!==n&&close(a,q))join(n,q.i);
    });
  }
  const loose=new Map();
  for(const a of src){
    const key=find(a.i);
    if(key===n)continue;
    if(!loose.has(key))loose.set(key,{first:a.i,n:0,at:[a.a[0],a.a[1],a.a[2]*K].map(fix)});
    loose.get(key).n++;
  }
  return {tolerance,islands,loose:[...loose.values()]};
}
report.supports=footprints(model,host,.026);
check(!report.supports.loose.length,'离开承力面的构件',report.supports.loose.length);
for(const [name,[mesh,shell]] of [['facade',facade],['gallery',gallery]]){
  report[name]={faces:mesh.p.length/9,...footprints(mesh,shell,.026,-Infinity,Infinity)};
  check(report[name].faces<12700,name+' 面数',report[name].faces);
  check(!report[name].loose.length,name+' 悬空构件',report[name].loose.length);
}
const stairs=new G.Mesh();
P.RAVINE_ART.switchback(stairs,opts,F);
// 灯架的根锚入侧壁，灯下的足石嵌在泉床。把正式岩床与上廊都作为实际承力面。
P.RAVINE_ART.earth(rim);
report.stairs={faces:stairs.p.length/9,...footprints(stairs,rim,.026,-Infinity,Infinity)};
check(!report.stairs.loose.length,'梯段悬空',report.stairs.loose.length);
// 支撑脚、护栏和楼梯井的真实位置均应进入伙伴寻路网。
const mapped=F.AREA.obst(),obstacles=H.obstacles(store,bath);
for(const p of obstacles)check(mapped.some(q=>q.length===p.length&&q.every((x,i)=>x===p[i])),'未进入实际碰撞',p);
const [cu,cv,R]=store.c;
const gate=(store.deg+180)*Math.PI/180+.076;
for(const shift of [0,-.036,.036]){
  let clearance=Infinity,cells=0;
  for(let i=0;i<=126;i++){
    const s=i*.05,g=gate+shift,x=cu+s*Math.cos(g),y=cv+s*Math.sin(g);
    for(const [,,u,v,r] of obstacles)clearance=Math.min(clearance,Math.hypot(x-u,y-v)-r);
    if(F.floorAt(level,x,y))cells++;
  }
  report.openings.push({shift,clearance:fix(clearance),cells});
  check(clearance>.426&&cells===127,'观鸟台开口',report.openings.at(-1));
}
const upper=bath.lv;
for(const [x,y] of H.posts(bath)){
  const taken=[];
  for(let j=0;j<model.p.length;j+=3){
    const X=model.p[j],Y=model.p[j+1],Z=model.p[j+2];
    if(Math.hypot(X-x,Y-y)<.45)taken.push(Z);
  }
  check(taken.some(z=>z<=base+.02)&&taken.some(z=>z>=F.Z[upper]-1),'没有落到实柱的楼板',[x,y]);
}
// 不读旧地图缓存，使用当前房屋和碰撞。主测试 test-display-rooms 另验打包地图。
load('js/island',s=>s.replace('  PP.isle = {','  PP.qaFrames={placeReach,reachOK}; PP.isle = {'));
const qa=P.qaFrames,L=P.FURN;
const cases=Object.keys(L.D).filter(n=>L.D[n].souvenir);
assert(cases.length>=16);
econ.keepsakes=Object.fromEntries(cases.map(f=>[L.D[f].souvenir,{}]));
// 布置视图和放进完整城堡走两条绘制路径。必须以每个真实顶点、法线、拾取编号为准，
// 不能只验保存的本地位置。模型原点偏心，比较包围盒中心也无法验证旋转。
report.rotation={cases:0,vertices:0,point:0,normal:0};
function placed(it,local){
  const world=F.furnitureMesh({...opts,furn:[it]});
  const fr=F.frameOf(it.room),a=fr?.rot||0,s=Math.sin(a),c=Math.cos(a),Z=F.Z[F.roomLv(it.room)];
  assert.equal(local.p.length,world.p.length);
  let dp=0,dn=0;
  for(let i=0;i<local.p.length;i+=3){
    const [x,y]=F.toW(fr,local.p[i],local.p[i+1]),px=local.n[i],py=local.n[i+1];
    dp=Math.max(dp,Math.hypot(world.p[i]-x,world.p[i+1]-y,world.p[i+2]-Z-local.p[i+2]));
    dn=Math.max(dn,Math.hypot(world.n[i]-px*c+py*s,world.n[i+1]-px*s-py*c,world.n[i+2]-local.n[i+2]));
    assert.equal(local.m[i/3],world.m[i/3]);assert.equal(local.w[i/3],world.w[i/3]);
  }
  check(dp<1e-7&&dn<1e-7,'摆放预览与城堡实物不一致',[it.f,it.room,it.r,dp,dn]);
  const src=report.rotation;src.cases++;src.vertices+=world.p.length/3;
  src.point=Math.max(src.point,dp);src.normal=Math.max(src.normal,dn);
}
for(const r of F.ROOMS.filter(r=>r.hut)){
  for(let k=0;k<4;k++){
    const it={room:r.id,f:cases[k],u:r.r[0]+1.74,v:r.r[1]+.984,r:k};
    const local=new G.Mesh();L.build(local,[it],{S:F.FS});placed(it,local);
  }
}
for(const room of ['hut0','hut2','hut10']){
  const R=F.RM[room],fixing=F.FIX.find(f=>f.room===room);
  const sample={room,lamps:0,stepGap:Infinity,jambGap:Infinity,width:0,height:0};
  for(const f of cases){
    const dummy={f,room,u:0,v:0,r:0};
    if(!qa.placeReach(econ,dummy)){check(false,'实物放不下',[room,f,qa.reachOK.why]);continue;}
    assert(qa.reachOK(room));
    const it=econ.layout.at(-1),b=L.rect(it),m=new G.Mesh();
    L.build(m,[it],{S:F.FS});
    placed(it,m);
    const [x,y]=fixing.atL;
    let gap=Infinity,h=0,over=0;
    for(let k=0;k<m.p.length;k+=3){
      const u=m.p[k],v=m.p[k+1],z=m.p[k+2];
      gap=Math.min(gap,Math.hypot(u-x,v-y));h=Math.max(z,h);
      over=Math.max(over,b[0]-u,b[1]-v,u-b[2],v-b[3]);
    }
    check(h>0&&over<.016&&gap>.47,'灯占地与避让',[room,f,h,over,gap]);
    sample.height=Math.max(sample.height,fix(h));sample.width=fix(b[2]-b[0]);
    sample.stepGap=Math.min(sample.stepGap,fix(gap));
    sample.jambGap=Math.min(sample.jambGap,fix(b[0]-R.r[0]-1.1));
    sample.lamps++;econ.layout.pop();
  }
  report.lamps.push(sample);
}
if(out){fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'high-frame-'+season+'.json'),JSON.stringify(report,null,2));}
console.log({...report,supports:{...report.supports,loose:report.supports.loose.slice(0,4)},issues:report.issues.slice(0,4)});
assert.equal(report.issues.length,0,'高楼结构与侧屋灯位');
