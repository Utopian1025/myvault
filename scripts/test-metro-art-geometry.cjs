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
  // 山地房屋的台基支撑檐角，室内每格及门槛必须接地。
  for(let a=-4;a<=4;a++)for(let b=-4;b<=4;b++){
    const u=site.w*a/4,v=site.d*b/4;
    const [x,y]=site.pt(u,v);
    assert(D.inside(x,y,.12,'metro'),site.nm+' 外角越界 '+x+' '+y);
    assert(C.floor(x,y)<=site.z+.018&&C.floor(x,y)>=site.z-.026,site.nm+' 地基不平 '+[x,y,C.floor(x,y)]);
  }
}
assert(C.sites.every(s=>Math.min(Math.abs(s.dx),Math.abs(s.dy))>.1),'建筑方向仍在沿用旧街道');
assert(new Set(C.sites.map(s=>s.z)).size>=5,'没有分层的职业街坊');
assert(C.lamps.length===8&&C.lampNames.length===8);
assert(C.lanes.length>=12);
assert.equal(C.height,PP.COVE.height);
assert(C.floor(24,43.5)>14&&C.floor(24,24)<-.8,'应从高处看到月牙港湾');
for(const s of C.spots){
  assert(C.walkZ(s.u,s.v)>.4,s.name+' 站位进水');
  let d=0;
  for(let x=1;x<7;x+=.25){
    const u=s.u+x*Math.cos(s.yaw),v=s.v+x*Math.sin(s.yaw);
    if(D.inside(u,v,.4,'metro')&&C.walkZ(u,v)<-.75)d++;
  }
  assert(d>3,s.name+' 鱼竿没有抛投净空');
}
// 根部安全不代表树枝安全。分别检查十户和六个公共室内的墙体、窗上沿和屋檐。
// 在各栋自己的正交基上投影每片三角面，保守地把整栋沿两轴延伸到屋檐以上。
function boughGaps(season,staticMesh,trees){
  const H=PP.COVE.homes.map(h=>{
    const b=C.sites.find(s=>s.id===h.id)||PP.QUARTER.find(h.id);
    return {...h,r:Math.hypot(h.w,h.d)+1.75,top:b.room.height-h.z};
  });
  assert.equal(H.length,16);
  const rooms=trees.map(([x,y])=>H.filter(h=>Math.abs(h.cx-x)<h.r+6.1&&Math.abs(h.cy-y)<h.r+6.1));
  const near=Array(trees.length).fill(100),seen=new Set();let n=0,total=0;
  function scan(m,detail){
    for(let j=0;j<m.m.length;j+=3){
      const id=(m.m[j]>>5)-D.PK.tree;
      if(id<0||id>=trees.length)continue;
      total++;
      if(detail)seen.add(id);
      const p=m.p,i=3*j;
      const z0=Math.min(p[i+2],p[i+5],p[i+8]),z1=Math.max(p[i+2],p[i+5],p[i+8]);
      for(const h of rooms[id]){
        if(z1<h.z-.124||z0>h.z+h.top+8||Math.abs(p[i]-h.cx)>h.r+3||Math.abs(p[i+1]-h.cy)>h.r+3)continue;
        let l=1e3,r=-1e3,a=1e3,b=-1e3;
        for(let k=i;k<i+9;k+=3){
          const x=p[k]-h.cx,y=p[k+1]-h.cy,u=h.dy*x-h.dx*y,v=h.dx*x+h.dy*y;
          l=Math.min(l,u);r=Math.max(r,u);a=Math.min(a,v);b=Math.max(b,v);
        }
        const gap=Math.max(l-h.w,-r-h.w,a-h.d,-b-h.d);
        const high=z0-h.z>h.top+2.35;
        const needed=z1-h.z<2?.038:high?.144:.282;
        if(gap<needed){
          if(++n<13)console.error('树与房体相交',season,detail,h.id,id,+gap.toFixed(4),+(z0-h.z).toFixed(2),[l,r,a,b].map(t=>+t.toFixed(2)));
        }
        near[id]=Math.min(near[id],gap);
      }
    }
  }
  scan(staticMesh,false);
  for(const [u,v,,z] of trees){
    const mesh=new PP.g3.Mesh();
    C.dyn(mesh,{player:{u,v,z},season,t:4.29,snow:season==='winter'});
    scan(mesh,true);
  }
  console.log({season,trees:seen.size,checks:total,min:Math.min(...near),n});
  assert.equal(seen.size,24,season+' 近景枝叶未加载');
  assert.equal(n,0,season+' 树枝/叶/树下植物过近');
}
// 实际账架的横轴要一直穿过整行木珠。核对每季建筑和近景提交，而不是从库存直接算杆长。
const ledgerHeights=[5.837,5.406,4.975];
function ledgerRows(mesh,mat,visit){
  const hall=C.sites[5];
  for(let i=0;i<mesh.m.length;i++){
    if(mesh.m[i]>>5!==hall.pk||(mesh.m[i]&31)!==mat)continue;
    const k=i*3,z=mesh.p[k+2]-hall.z;
    const row=ledgerHeights.findIndex(v=>Math.abs(z-v)<.073);
    if(row<0)continue;
    const [x,y]=hall.local(mesh.p[k],mesh.p[k+1]);
    visit(row,x,y,z-ledgerHeights[row]);
  }
}
for(const season of ['spring','summer','autumn','winter']){
  const start=performance.now(),m=D.build('metro',{season,snow:season==='winter'});
  const n=m.p.length/9;
  assert(n>30000&&n<220000,season+' 静态三角面预算 '+n);
  assert.equal(m.pick,0);assert.equal(m.sway,0);
  const ids=new Set();
  const trees=D.trees('metro');
  assert.equal(trees.length,24,'原有二十棵街树与潮墙四棵柏树');
  assert.equal(trees.filter(q=>q[2]==='pine').length,4);
  for(const [x,y]of PP.SEAWALL.pines)assert(trees.some(q=>q[0]===x&&q[1]===y),'潮墙树没有实际捡枝入口');
  for(const [u,v,sp,z] of trees){
    assert(!C.room(u,v)&&D.inside(u,v,1.2,'metro')&&Math.abs(C.floor(u,v)-z)<.02,sp+' 根部悬空或穿墙');
  }
  boughGaps(season,m,trees);
  const rods=ledgerHeights.map(()=>[]);
  ledgerRows(m,PP.g3.MAT.metal,(i,x,y,dz)=>{
    if(Math.abs(y+.105)<.018&&Math.abs(dz)<.045)rods[i].push(x);
  });
  rods.forEach((r,i)=>assert(Math.min(...r)<=-2.12&&Math.max(...r)>=-.795,
    season+' 账架缺轴或轴过短 '+i));
  const clearance=trees.map(()=>Infinity);
  for(let i=0;i<m.m.length;i+=3){
    const id=m.m[i]>>5,tree=id-D.PK.tree;ids.add(id);
    if(tree<0||tree>=trees.length||m.m[i]%32!==PP.g3.MAT.leaf)continue;
    // 从上坡、侧面贴着树冠走。只以根部做基准会漏掉南崖东侧的低枝。
    for(let a=i*3;a<i*3+9;a+=3){
      const x=m.p[a],y=m.p[a+1],z=m.p[a+2];
      if(z<trees[tree][3]+3||!PP.COVE.inside(x,y,.31))continue;
      clearance[tree]=Math.min(clearance[tree],z-PP.COVE.walkZ(x,y));
    }
  }
  for(const [i,h]of clearance.entries())assert(Number.isFinite(h)&&h>8.3,season+' '+i+' 号树冠净高 '+h);
  for(const id of [D.PK.gate,...trees.map((_,i)=>D.PK.tree+i),...C.lamps.map((_,i)=>D.PK.lamp+i),...C.sites.map(s=>s.pk),...C.extras.map(s=>s.pk)])
    assert(ids.has(id),season+' 缺少拾取编号 '+id);
  for(const key of ['p','n','c','m','w'])assert(m[key].every(Number.isFinite),season+' 非法属性 '+key);
  console.log({season,n,canopy:Math.min(...clearance),ms:Math.round(performance.now()-start)});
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
let walkers=0,nearest=10,fastest=0,nearestRail=Infinity;
const arch=PP.COVE.bridges[0];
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
      // 石桥的两侧压顶从桥长的 1/16 开始。把斜向切过桥头的包和袖子也留在栏杆以外。
      const [along,cross]=arch.local(u,v);
      const clearance=Math.hypot(Math.max(0,arch.len/16-along,along-arch.len*15/16),
        Math.max(0,Math.abs(Math.abs(cross)-(arch.width-.106))-.221));
      nearestRail=Math.min(nearestRail,clearance);
      assert(clearance>1.059,p.nm+' 擦到桥栏 '+clearance);
      assert(!D.trees('metro').some(([x,y])=>Math.hypot(x-u,y-v)<.651),p.nm+' 撞树');
    }
    last=crowd;
  }
}
assert(fastest<.184,'让路时横移过快 '+fastest);
assert(nearest>.794,'迎面相遇时太近 '+nearest);
console.log({walkers,fastest,nearest,nearestRail});

// 直接截取真实网格的三根钟针和公所面板，核对本机昼夜与只读社会数据。
const board=PP.G={save:{econ:{metro:{pool:{power:60,water:35},boxes:28,projects:{solar:1,water:2,ferry:1}}}}};
for(const [hour,minute,second,power,water,boxes] of [
  [0,0,0,60,35,28],[6,15,41,0,0,0],[12,31,55,80,70,32],[15,37,24,20,64,0],[23,59,59,60,35,28]
]){
  Object.assign(board.save.econ.metro,{pool:{power,water},boxes});
  const snapshot=JSON.stringify(board);
  epoch=new Date(2026,9,22,hour,minute,second).getTime();
  const mesh=new PP.g3.Mesh(),stems=[],fn=mesh.stem;
  mesh.stem=function(...args){if(stems.length<3)stems.push(args[1]);return fn.apply(this,args);};
  const s=C.sites[5];
  C.dyn(mesh,{player:{u:s.stand[0],v:s.stand[1],z:s.z},t:5.44});
  const expected=[(hour+minute/60+second/3600)/12,(minute+second/60)/60,second/60];
  for(let i=0;i<3;i++){
    const tip=stems[i],dx=s.local(tip[0],tip[1])[0]+1.914;
    const a=Math.atan2(dx,(tip[2]-s.z-29.923)*1.155/2.83),b=expected[i]*Math.PI*2;
    assert(Math.abs(Math.sin((a-b)*.5))<.000001,'钟针方向偏差');
  }
  let active=0;
  for(let i=0;i<mesh.m.length;i+=3)
    if((mesh.m[i]>>5)===7405&&(mesh.m[i]&31)===PP.g3.MAT.glow)active++;
  assert.equal(active,(1+2+1)*6,'工程灯应与三项在用等级对应');
  // 由两端盖中心重建实际珠心与珠宽，检验余量、空栏与满栏；木珠不应再当作自发光面统计。
  const caps=ledgerHeights.map(()=>new Set());
  ledgerRows(mesh,PP.g3.MAT.plank,(i,x,y,dz)=>{
    if(x>-2.15&&x<-.72&&Math.abs(y+.105)<1e-5&&Math.abs(dz)<1e-5)caps[i].add(+x.toFixed(5));
  });
  caps.forEach((row,i)=>{
    const ends=Array.from(row).sort((a,b)=>a-b),on=Math.round([power/80,water/70,boxes/32][i]*8);
    assert.equal(ends.length,16,'应有八枚完整的木珠 '+i);
    for(let n=0;n<8;n++){
      const [l,r]=ends.slice(2*n,2*n+2);
      assert(Math.abs(r-l-.126)<1e-4,'端盖脱离珠身');
      assert(Math.abs((r+l)/2-(-2.049+n*.139+(n<on?0:.222)))<1e-4,'库存与木珠错位 '+i+'/'+n);
    }
  });
  assert.equal(JSON.stringify(board),snapshot,'绘制公所时擅自扣除了资源');
}
console.log('clock and public panel verified at 5 local times');
