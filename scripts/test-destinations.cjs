// 目的地网格、陆路与连续水岸回归。实际键盘碰撞另由浏览器试玩检查。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const context = vm.createContext({window:{}, console, performance});
require('./load-landscapes.cjs')(context);
const D = context.window.PP.DEST;
const report = [];
const ground=new Map(),negativeCheck=new Set();
const {PP}=context.window;
const {grass,soil,rock,stone,snow}=PP.g3.MAT,terrain=new Set([grass,soil,rock,stone,snow]);
// 所有目的地都先画地面和水，再接浮岛底壳。此处仅截取底壳之前已交给 Mesh
// 的地面三角形，避开后来同材质的景石、家具、屋顶。溪湾泥路、耕地压痕、
// 牧场脚印和积雪可能将整格切成多面。港城也会将相邻平地并成一片。
const buildRoots=PP.ISLE_ROOTS.build;
PP.ISLE_ROOTS.build=function(m,id,...args){
  const cells=new Map(),p=m.p;
  for(let i=0;i<p.length;i+=9){
    if(!terrain.has(m.m[i/3]&31))continue;
    const x0=Math.floor(Math.min(p[i],p[i+3],p[i+6])),x1=Math.ceil(Math.max(p[i],p[i+3],p[i+6]));
    const y0=Math.floor(Math.min(p[i+1],p[i+4],p[i+7])),y1=Math.ceil(Math.max(p[i+1],p[i+4],p[i+7]));
    for(let x=x0;x<x1;x++)for(let y=y0;y<y1;y++){
      const key=x+':'+y;
      if(!cells.has(key))cells.set(key,[]);
      const cell=cells.get(key);
      for(let j=i;j<i+9;j++)cell.push(p[j]);
    }
  }
  ground.set(id,cells);
  return buildRoots.call(this,m,id,...args);
};
function contactHeight(cell,x,y) {
  // 独立用实际三角面和重心坐标，不调用场景自身的高度函数。
  for(let i=0;i<cell.length;i+=9){
    const ax=cell[i],ay=cell[i+1],dx=cell[i+3]-ax,dy=cell[i+4]-ay;
    const ex=cell[i+6]-ax,ey=cell[i+7]-ay,det=dx*ey-dy*ex;
    if(Math.abs(det)<1e-12)continue;
    const a=((x-ax)*ey-(y-ay)*ex)/det,b=((y-ay)*dx-(x-ax)*dy)/det;
    if(a>=-1e-9&&b>=-1e-9&&a+b<=1+1e-9)
      return cell[i+2]*(1-a-b)+cell[i+5]*a+cell[i+8]*b;
  }
  return NaN;
}
function onSurface(cell,x,y,z){
  const faceZ=contactHeight(cell,x,y);
  assert(Number.isFinite(faceZ)&&Math.abs(z-faceZ)<1e-5,'脚点偏离实绘三角面');
}
for (const id of D.LIST) {
  const route=D.roads(id);
  const start = performance.now(), m = D.build(id, {season:'summer',snow:false});
  const triangles = m.p.length / 9;
  assert(Number.isInteger(triangles) && triangles > 15000 && triangles < 250000, id+'：三角面预算');
  for (const key of ['p','n','c']) assert(m[key].length === m.p.length && m[key].every(Number.isFinite), id+'：'+key+' 有限且完整');
  for (const key of ['m','w']) assert(m[key].length * 3 === m.p.length && m[key].every(Number.isFinite), id+'：'+key+' 有限且完整');
  const water = D.B[id].wl;
  assert(ground.get(id)?.size,id+'：应有独立的地面三角索引');
  for (let j=1;j<route.length;j++) {
    const a=route[j-1], b=route[j]; let last;
    // 一座桥同时有河床和桥面。陆路取实际步行面，下方水线另用水底高度。
    // 按距离加密长路段，保留每段至少 100 次、步高差小于 .12 的检查。
    const steps=Math.max(100,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/.0625));
    for (let i=0;i<=steps;i++) {
      const t=i/steps, x=a[0]+(b[0]-a[0])*t,y=a[1]+(b[1]-a[1])*t,z=D.walkZ(id,x,y);
      assert(D.inside(x,y,0,id), id+'：路线在岛内');
      assert(water==null || z>water+.5,id+'：主路高于水面');
      if(last!=null) assert(Math.abs(z-last)<.12,id+'：主路连续'); last=z;
    }
  }
  // 穿过水线的相邻采样不应出现旧版约 0.39 格的高度断层。
  if(water!=null) for(let x=2;x<47;x+=.8)for(let y=2;y<47;y+=.8){
    if(!D.inside(x,y,1,id))continue;
    const z=D.surfZ(id,x,y);
    if(Math.abs(z-water)<.5) for(const [dx,dy] of [[.001,0],[0,.001]]) assert(Math.abs(D.surfZ(id,x+dx,y+dy)-z)<.02,id+'：水岸连续');
  }
  report.push({id,triangles,buildMs:Math.round(performance.now()-start)});
}
for(const id of ['lake','beach','sea']) {
  let depth=0;
  for(let x=2;x<47;x+=1)for(let y=2;y<47;y+=1)if(D.inside(x,y,2,id))depth=Math.max(depth,D.B[id].wl-D.surfZ(id,x,y));
  assert(depth>4,id+'：水下生态需要足够深度');
}
let fishCount=0;
// 取样覆盖完整的散步和停步周期，检查门口视野内有本地动物且没有落水或瞬移。
let wildlifeCount=0,splitContacts=0;
for (const id of D.LIST) {
  let last=[], visits=[],near=false;
  // 从菜单到达的默认相机。4:3 窄窗口、78° 垂直视角，同时取每幅造型的胸腹中心。
  // 直接步行过门的朝向由玩家控制，交给 test-portals 另测。
  const at=D.spawn(id),cs=Math.cos(at.yaw),sn=Math.sin(at.yaw),half=Math.tan(39*Math.PI/180);
  const eye=D.surfZ(id,at.u,at.v)+7.2;
  let margin=1;
  context.window.PP.PET3DM={put(m,p,x,y,z,yaw,height){
    const index=visits.length;
    if(!near){
      const dx=x-at.u,dy=y-at.v,d=dx*cs+dy*sn;
      const rx=(dy*cs-dx*sn)/(d*half*4/3),ry=(z+.53*height-eye)*1.155/(d*2.83*half);
      margin=Math.min(margin,1-Math.max(Math.abs(rx),Math.abs(ry)));
      assert(d>0&&margin>=.03,id+'：入岛视野 '+JSON.stringify({species:p.d.species,rx,ry,x,y}));
    }
    const u=Math.floor(x),v=Math.floor(y),cell=ground.get(id).get(u+':'+v);
    assert(cell,id+'：动物站在实绘网格上 '+p.d.species+' @ '+[x,y,z].join(','));
    onSurface(cell,x,y,z);
    if(cell.length>18)splitContacts++;
    if((id==='brook'||id==='pasture'&&cell.length>18)&&!negativeCheck.has(id)){
      // 负例沿同一脚点抬高两万分之一高度单位，必须因偏离地面失败。
      assert.throws(()=>onSurface(cell,x,y,z+.00005),/脚点偏离实绘三角面/);
      negativeCheck.add(id);
    }
    assert(D.inside(x,y,1,id) && (D.B[id].wl==null||z>D.B[id].wl),id+'：贴地且未入水');
    assert(Number.isFinite(yaw) && height>=2 && p.d.species,id+'：动物数据');
    if(last[index]){
      const [lx,ly,lyaw]=last[index],move=Math.hypot(x-lx,y-ly);
      assert(move<(near?.41:.19),id+'：无瞬移');
      if(move>.001)assert(((x-lx)*Math.cos(yaw)+(y-ly)*Math.sin(yaw))/move>.99,id+'：移动面向前方');
      assert(Math.abs(yaw-lyaw)<1.31,id+'：转身连贯');
    }
    wildlifeCount++;
    visits.push([x,y,yaw,p.anim,z]);
  }};
  for(let t=0;t<=22;t+=.25){
    visits=[];
    D.dyn(id,{t});
    assert.equal(visits.length,id==='pasture'?3:2,id+'：当地动物数量');
    last=visits;
  }
  report.find(row=>row.id===id).edge=+margin.toFixed(3);
  near=true;
  let t=22;
  for(let i=0;i<last.length;i++){
    const [x,y,,,z]=last[i],player={u:x+.15,v:y+.1,z};
    let ran=false;
    for(let frame=0;frame<24;frame++){
      visits=[]; D.dyn(id,{t:t+=.125,player});last=visits;
      if(last[i][3]==='run')ran=true;
    }
    assert(ran && Math.hypot(last[i][0]-x,last[i][1]-y)>.5,id+'：玩家贴近后主动让开');
    for(let frame=0;frame<20;frame++){visits=[];D.dyn(id,{t:t+=.25});last=visits;}
    assert(last[i][3]!=='run',id+'：玩家离开后恢复平静');
  }
}
delete context.window.PP.PET3DM;
let strandCount=0;
for(const id of ['lake','beach','sea']){
  // 旧检查看漏了鲷鱼、青花鲭、夜行种和外围四处鱼道。核对每个物种的实绘数量。
  const stocks={lake:{minnow:15,crucian:12,carp:4,medaka:5},beach:{snapper:3,mackerel:7},
    sea:{reef:13,snapper:7,mackerel:9}};
  const fishes=new Set(['reef','mackerel','snapper','puffer','minnow','medaka','crucian','carp','yellowcat','bitterling','grass','catfish']);
  let group=[],shore=[],counts={};
  context.window.PP.AQUA={put(_m,species,u,v,z,_yaw,size){
    if(species==='crab'){
      for(const a of D.wildPositions(id))assert(Math.hypot(a.u-u,a.v-v)>1.36,id+' 潮蟹没有让开鸟兽');
      assert(Math.abs(z-D.B[id].wl)<.76,id+' 潮蟹离开潮线');
      for(const [x,y] of shore)assert(Math.hypot(x-u,y-v)>1.36,id+' 潮蟹重叠');
      shore.push([u,v]);strandCount++;return;
    }
    if(!fishes.has(species))return;
    counts[species]=(counts[species]||0)+1;
    fishCount++;
    assert(D.inside(u,v,1,id)&&z>D.surfZ(id,u,v)+.45&&z<D.B[id].wl-.3,id+' 鱼保持在水内');
    for(const [x,y,h,s] of group){
      const d=Math.hypot(x-u,y-v,(h-z)*1.155/2.83);
      assert(d>(size+s)*.5,id+' 鱼群重叠 '+species+' '+d.toFixed(3));
    }
    group.push([u,v,z,size]);
  }};
  for(const season of ['summer','winter'])for(const phase of ['day','night']){
    const expected={...stocks[id]};
    if(id==='lake'){
      if(season==='summer'){
        expected.bitterling=4;
        if(phase==='day')expected.grass=1;
      }
      if(phase==='night'){
        expected.medaka+=expected.minnow;delete expected.minnow;
        expected.crucian-=6;expected.yellowcat=6;expected.catfish=1;
      }
    }
    if(id!=='lake'&&season==='summer')expected.puffer=1;
    for(let t=1;t<=90;t++){
      group=[];shore=[];counts={};D.dyn(id,{t,season,phase});
      assert.deepEqual(counts,expected,[id,season,phase,t,'鱼群绘制异常'].join(' '));
      assert.equal(shore.length,id==='lake'?0:5,id+' 潮蟹数量');
    }
  }
}
assert(negativeCheck.has('brook'),'未覆盖溪湾地面错位负例');
assert(negativeCheck.has('pasture'),'未覆盖牧场细分地面错位负例');
console.log('多片地表落脚采样 '+splitContacts+'，错位负例 '+[...negativeCheck].join('、'));
console.table(report);
console.log('野生动物实绘地面、转向与避让采样通过：'+wildlifeCount);
console.log('通过：'+D.LIST.length+' 个目的地网格、三角面预算、干燥主路、连续水岸，以及 '+fishCount+' 次鱼群水深与间距、'+strandCount+' 次岸边动物避让采样。');
