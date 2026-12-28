// 只使用内存中的新家和真实三角网格。node scripts/test-homeware.cjs
'use strict';
const assert = require('node:assert/strict');
const { P, load, econ } = require('./isolated-castle.cjs')();
load('js/coffee3d');
load('js/globe');
const F = P.FURN, H = P.FORT, S = H.FS, eps = .00001;
const before = JSON.stringify(econ), overview = { models:0, turns:0, seats:0, tableFaces:0, triangles:0, fixtures:0, spots:0, rooms:{} };

function faces(mesh) {
  const items = [];
  for (let j = 0; j < mesh.p.length; j += 9) {
    const p = [0, 3, 6].map(k => mesh.p.slice(j + k, j + k + 3));
    const lo = p[0].map((a, i) => Math.min(a, p[1][i], p[2][i]));
    const hi = p[0].map((a, i) => Math.max(a, p[1][i], p[2][i]));
    items.push({ p, lo, hi, pick:mesh.m[j / 3] >> 5, mat:mesh.m[j / 3] % 32 });
  }
  return items;
}
function heights(tris, x, y) {
  const values = [];
  for (const { p:[a,b,c] } of tris) {
    const bx = b[0] - a[0], by = b[1] - a[1], cx = c[0] - a[0], cy = c[1] - a[1];
    const den = bx * cy - cx * by;
    if (Math.abs(den) < 1e-10) continue;
    const u = ((x - a[0]) * cy - (y - a[1]) * cx) / den;
    const v = ((y - a[1]) * bx - (x - a[0]) * by) / den;
    if (Math.min(1 - u - v, u, v) >= -eps) values.push(a[2] + u * (b[2] - a[2]) + v * (c[2] - a[2]));
  }
  return values;
}
function close(a, b, tolerance, name) {
  assert(Math.abs(a - b) <= tolerance, name + ' 实际 ' + a + ' 预期 ' + b);
}

// 按玩家朝向和装修时的拾取号，检查收在仓库中的型号和默认摆设。
const tablePoints = {
  desk:[-1.934, .48, 5.62], table:[-1.934, .48, 5.62],
  longtable:[4.201, 1.66, 5.308], coffeetable:[1.988, .922, 2.748]
};
const floor = 3.127;
for (const f of Object.keys(F.D)) {
  overview.models++;
  for (let r = 0; r < 4; r++) {
    const name = f + ' 朝向 ' + r, it = { f, r, u:6.75, v:3.125 };
    const options = { S, idx:() => 35, zOf:() => floor };
    const m = new P.g3.Mesh();
    F.build(m, [it], options);
    const [x0,y0,x1,y1] = F.rect(it);
    assert(m.p.length && m.p.length % 9 === 0 && m.n.length === m.p.length && m.c.length === m.p.length &&
      m.m.length * 3 === m.p.length && m.w.length === m.m.length, name + ' 网格缺失');
    assert(!m.pick && m.m.every(v => (v >> 5) === F.PICK0 + 35), name + ' 拾取号');
    assert([m.p,m.c,m.n,m.w].every(v => v.every(Number.isFinite)), name + ' 数值异常');
    for (let j = 0; j < m.p.length; j += 3) {
      const x = m.p[j], y = m.p[j + 1], z = m.p[j + 2];
      if (x < x0 - eps || x > x1 + eps || y < y0 - eps || y > y1 + eps || z < floor - eps)
        assert.fail(name + ' 超出原有占地或低于地板 ' + JSON.stringify([x,y,z]));
    }
    const seat = F.seat(it);
    if (seat) {
      const z = Math.max(...heights(faces(m), seat.u, seat.v));
      close(z, floor + seat.z, .05, name + ' 座面');
      overview.seats++;
    }
    if (tablePoints[f]) {
      const [u,v,z] = tablePoints[f];
      const [x,y] = new F.TM(null, it.u, it.v, r, 0, S).p(u,v);
      close(Math.max(...heights(faces(m), x, y)), floor + z * S, eps, name + ' 桌面');
      overview.tableFaces++;
    }
    if (f === 'bed' && !r) {
      const pink = new P.g3.Mesh();
      F.build(pink, [it], { ...options, pinkBed:true });
      assert.deepEqual(pink.p, m.p, '换床单改变了高度或轮廓');
      assert.notDeepEqual(pink.c, m.c, '换床单后没有改变布面颜色');
    }
    if (!r) {
      // 叶片两半如果沿同一条对角线切分，颜色不同的三角形会重叠、闪烁。
      const seen = new Set(), at = i => Math.round(m.p[i] * 1e5);
      const point = i => at(i) + ',' + at(i + 1) + ',' + at(i + 2);
      for (let j = 0; j < m.p.length; j += 9) {
        const key = [point(j), point(j + 3), point(j + 6)].sort().join('/');
        if (seen.has(key)) assert.fail(f + ' 发现重合面 ' + key);
        seen.add(key);
      }
      overview.triangles += m.p.length / 9;
    }
    overview.turns++;
  }
}

// 边线是否真正穿过另一三角形内部。接边、贴合、层间接触不按穿插计算。
const sub = (a,b) => [a[0]-b[0], a[1]-b[1], a[2]-b[2]];
const dot = (a,b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
function crosses(u, v, bottom = -Infinity) {
  const e = sub(v[1],v[0]), f = sub(v[2],v[0]), normal = cross(e,f), den = dot(normal,normal);
  if (den < 1e-18) return false;
  for (let i = 0; i < 3; i++) {
    const a = sub(u[i],v[0]), b = sub(u[(i+1)%3],v[0]);
    const A = dot(a,normal), B = dot(b,normal);
    if (A * B >= -1e-10 * den) continue;
    const p = a.map((x,k) => x + A / (A-B) * (b[k] - x));
    if (p[2]+v[0][2] <= bottom) continue;
    const s = dot(normal,cross(p,f)) / den, t = dot(normal,cross(e,p)) / den;
    if (Math.min(s,t,1-s-t) > 1e-6) return true;
  }
  return false;
}
function overlaps(a, b) {
  for (let i = 0; i < 3; i++) if (a.hi[i] < b.lo[i] || a.lo[i] > b.hi[i]) return false;
  return true;
}
function checkRoom(id) {
  const r = H.ROOMS.find(r => r.id === id), z = H.roomGround(id);
  const c = Math.cos(r.deg * Math.PI / 180), s = Math.sin(r.deg * Math.PI / 180);
  // 两个朝向分量同时设为零，整圈门窗与窗帘都会保留。
  const m = H.build({focus:id, cut:{vu:0, vv:0}, season:'summer', snow:false, furn:econ.layout});
  const all = faces(m);
  const report = overview.rooms[id] = {};
  // 地毯承托桌腿，底部压入绒面属于正常接触。固定物件使用房间的拾取号。
  const flat = key => F.D[econ.layout[key - F.PICK0]?.f]?.flat;
  const pieces = econ.layout.filter(o => o.room === id && !F.D[o.f].flat);
  const fixed = H.FIX.filter(q => q.room === id && q.id >= 140 && q.id < 168);
  const names = [...pieces.map(o => o.f), ...fixed.map(q => q.id)];
  const world = (f,side) => [r.c[0]+c*f-s*side, r.c[1]+s*f+c*side];
  const local = ([x,y,h]) => {
    const u = x - r.c[0], v = y - r.c[1];
    return [c*u + s*v, c*v - s*u, h-z];
  };
  for (const name of names) {
    const index = econ.layout.findIndex(q => q.room === id && q.f === name);
    if (typeof name !== 'number') assert(index >= 0, id + ' 缺少新家家具 ' + name);
    const key = typeof name === 'number' ? name : F.PICK0 + index;
    const own = all.filter(q => q.pick === key);
    assert(own.length, id + ' 缺少可点选的模型 ' + name);
    const total = { lo:[Infinity,Infinity,Infinity], hi:[-Infinity,-Infinity,-Infinity] };
    for (const q of own) for (let i = 0; i < 3; i++) {
      total.lo[i] = Math.min(total.lo[i], q.lo[i]);
      total.hi[i] = Math.max(total.hi[i], q.hi[i]);
    }
    if (index >= 0 || [140,141,143,145,146,147,152].includes(key))
      close(total.lo[2], z, eps, id + ' ' + name + ' 落地');
    else assert(total.lo[2] >= z - eps, id + ' ' + name + ' 低于地板');
    overview.fixtures++;
    const nearby = all.filter(q => q.pick !== key && !flat(q.pick) && q.hi[2] > z + .05 && overlaps(q,total));
    for (const a of own) for (const b of nearby) {
      if (overlaps(a,b) && (crosses(a.p,b.p) || crosses(b.p,a.p)))
        assert.fail(id + ' ' + name + ' 穿入 ' + b.pick + ' 号模型 ' + JSON.stringify([a.p,b.p]));
    }
    report[name] = own.length;
    if (key === 145) {
      const glass = all.filter(q => q.mat === P.g3.MAT.glass).flatMap(q => q.p.map(local)).filter(q => q[0] > 3.8 && q[1] > 0);
      assert(glass.length, '未检测到书架旁的窗');
      const edge = Math.min(...glass.map(p => p[1])), sill = Math.min(...glass.map(p => p[2]));
      for (const q of own) for (const [f,x,h] of q.p.map(local)) {
        assert(f >= 3.313-eps && f <= 4.51+eps && x >= -1.508-eps && x <= 2.472+eps && h <= 9.52+eps, '书架移出原始范围');
        assert(x < edge || h < sill, '书架遮挡窗户');
      }
    }
    const spot = fixed.find(q => q.id === key)?.spot;
    if ([140,146,166].includes(key)) {
      assert(spot, id + ' 缺少就坐点');
      close(Math.max(...heights(own, spot.u, spot.v)), z + spot.dz, .05, id + ' 就坐点高度');
      overview.spots++;
    }
    if (key === 146) close(Math.max(...heights(own, ...world(.9,3.2))), z + 1.913, eps, '阅读椅座面');
    if (key === 147) close(Math.max(...heights(own, ...world(3.844,1.413))), z + 3.4, eps, '工作台台面');
    if (key === 141) for (const y of [-1.919, -.961]) {
      const points = heights(own, ...world(3.541, y));
      assert(points.some(h => Math.abs(h - z - 3.287) <= eps), '锅底和烹饪火焰未对准炉头');
    }
    if (key === 143) {
      close(Math.max(...heights(own, ...world(.6,.732))), z + 2.976, eps, '餐桌桌面');
      for (const side of [-1,1]) for (const x of [-1.47,0,1.47]) {
        const samples = heights(own, ...world(-.4 + side * .866, x));
        assert(samples.some(v => Math.abs(v-z-3.057) <= eps), '餐具未落在桌面');
      }
    }
  }
}
for (const r of H.ROOMS) if (r.pod) checkRoom(r.id);

// 附属小屋有单独的旋转坐标。直接投射到游戏使用的世界坐标，防止跳进靠背、窗框或台阶。
for (const r of H.ROOMS) if (r.hut && (r.use === 'sit' || ['卧室的小书房','图书室的读书角'].includes(r.nm))) {
  const item = H.FIX.find(q => q.room === r.id && q.spot);
  assert(item, r.nm + ' 缺少坐点');
  const m = H.build({focus:r.id, cut:{vu:0, vv:0}, season:'summer', snow:false, furn:econ.layout});
  const local = faces(m).filter(q => q.pick === item.id);
  const {u, v, dz} = item.spot;
  close(Math.max(...heights(local, u, v)), H.Z[r.lv] + dz, .01, r.nm + ' 就坐点高度');
  overview.spots++;
}

// 可选的模型接触回归。node scripts/test-homeware.cjs --poses
// 用真实姿态的三角面逐一碰房间网格，排除足底和布面之间的小幅接触。
function checkPoses() {
  const fs=require('node:fs'), vm=require('node:vm'), path=require('node:path');
  const ctx={console,Math,Date,Set,Map,Float32Array,Uint8Array};
  ctx.window=ctx;
  vm.createContext(ctx);
  const include=name=>vm.runInContext(fs.readFileSync(path.join(__dirname,'../renderer/js',name+'.js'),'utf8'),ctx,{filename:name});
  for(const name of ['core','sprites','data','beasts','isle3d','atelier','aqua3d','../art/meshes/faunaAuricles','pets3dm']) include(name);
  const actors=ctx.PP;
  actors.G={isle:true,W:1000,ground:700,pets:[]};
  include('pet');
  for(const name of ['js/homeGrid','art/walkableRooms','js/homePets','js/island']) load(name);

  // 将静态三角面按最长轴二分，复用每间房的包围盒树。
  const rooms=new Map(), n={poses:0,seated:0,beside:0,adjoining:0};
  function tree(tris) {
    const lo=[Infinity,Infinity,Infinity], hi=[-Infinity,-Infinity,-Infinity];
    for(const t of tris)for(let i=0;i<3;i++) {
      lo[i]=Math.min(lo[i],t.lo[i]);
      hi[i]=Math.max(hi[i],t.hi[i]);
    }
    if(tris.length<=12)return {lo,hi,tris};
    const size=hi.map((v,i)=>(v-lo[i])/(i===2?2.45:1));
    const k=size.indexOf(Math.max(...size)), mid=tris.length>>1;
    tris.sort((a,b)=>a.lo[k]+a.hi[k]-b.lo[k]-b.hi[k]);
    return {lo,hi,left:tree(tris.slice(0,mid)),right:tree(tris.slice(mid))};
  }
  function roomTree(id) {
    if(!rooms.has(id)){
      const z=H.Z[H.RM[id].lv];
      const mesh=H.build({focus:id,cut:{vu:0,vv:0},season:'summer',snow:false,furn:econ.layout});
      rooms.set(id,tree(faces(mesh).filter(t=>t.hi[2]>z+.04 && t.lo[2]<z+12)));
    }
    return rooms.get(id);
  }
  function contact(node,body,z) {
    if(!overlaps(node,body))return null;
    if(!node.tris)return contact(node.left,body,z)||contact(node.right,body,z);
    for(const t of node.tris)if(t.hi[2]>z && overlaps(t,body) && (crosses(body.p,t.p,z)||crosses(t.p,body.p,z)))return t;
    return null;
  }
  const I=P.isle, stations=I.props().filter(q=>q.spot&&H.RM[q.room]);
  assert(stations.length>=12,'缺少默认坐卧点');
  for(const species of Object.keys(P.HOME_PETS.sizes)) {
    const pet=actors.Pet.create(species,actors.SPECIES[species].coats[0],species,{shiny:false});
    pet.d.lop=false;
    pet.t=0;
    for(const q of stations){
      const label=species+' '+q.room+' '+q.id;
      const plan=P.HOME_PETS.restAt(pet,q,{all:[pet],free:I.free,door:I.fpDebug.nearPassage});
      assert(plan,label+' 没有落脚位');
      const r=H.RM[plan.room], scene=roomTree(r.id);
      const where=plan.spot || {u:plan.at[0],v:plan.at[1],z:H.Z[r.lv]+(plan.restLift||0),yaw:plan.restYaw};
      pet.anim=q.do==='sleep'?'sleep':q.do==='play'?'roll':'sit';
      pet.isleSpot=where;
      const m=new actors.g3.Mesh(), cut=where.z+.061;
      actors.PET3DM.put(m,pet,where.u,where.v,where.z,where.yaw,P.HOME_PETS.height(pet));
      assert(m.p.length>0,label+' 模型为空');
      for(let i=0;i<m.p.length;i+=3)
        if(!H.inRoom(r,m.p[i],m.p[i+1],.01))assert.fail(label+' 身体越过 '+r.nm+' 边界');
      for(const t of faces(m))if(t.hi[2]>cut) {
        const hit=contact(scene,t,cut);
        if(hit)assert.fail(label+' 身体穿入 '+r.nm+' 的 '+hit.pick+' 号模型 '+JSON.stringify(hit.p));
      }
      n.poses++;
      if(plan.spot)n.seated++;
      else if(q.room===r.id)n.beside++;
      else n.adjoining++;
    }
  }
  return n;
}
// 从灶台边斜看露台。门槛两头曾在厨房和外平台的交接处留下露草的三角缝。
function sillTests(){
  const mesh=H.build({season:'summer',furn:[]}),p=mesh.p,stone=[];
  for(let j=0;j<p.length;j+=9){
    if(mesh.m[j/3]%32!==P.g3.MAT.stone)continue;
    if(p[j+2]>.21||p[j+2]<-.1||p[j]<31||p[j]>46||p[j+1]<31||p[j+1]>43)continue;
    stone.push({p:[0,3,6].map(k=>p.slice(j+k,j+k+3))});
  }
  const sample=[[39.194,38.26],[38.878,38.614],[38.781,38.722],[38.693,38.821],[38.5,39.037]];
  for(const [x,y] of sample){
    assert(heights(stone,x,y).some(h=>h>=.025&&h<.16),'门槛没有接住地板 '+x+','+y);
  }
  return sample.length;
}
overview.thresholds=sillTests();
if(process.argv.includes('--poses'))overview.animals=checkPoses();
assert.equal(JSON.stringify(econ), before, '建模改变了家具或玩家数据');
console.log(JSON.stringify(overview));
