// 目的地网格、陆路与连续水岸回归。实际键盘碰撞另由浏览器试玩检查。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const context = vm.createContext({window:{}, console, performance});
for (const name of ['isle3d', 'dest3d']) vm.runInContext(fs.readFileSync(path.join(root, 'renderer/js/'+name+'.js'), 'utf8'), context);
const D = context.window.PP.DEST;
const route = [[24,46],[24,41],[22.5,37],[24,34.5],[30,34]];
const report = [];
const ground = new Map();
for (const id of D.LIST) {
  const start = performance.now(), m = D.build(id, {season:'summer',snow:false});
  const triangles = m.p.length / 9;
  assert(Number.isInteger(triangles) && triangles > 15000 && triangles < 250000, id+'：三角面预算');
  for (const key of ['p','n','c']) assert(m[key].length === m.p.length && m[key].every(Number.isFinite), id+'：'+key+' 有限且完整');
  for (const key of ['m','w']) assert(m[key].length * 3 === m.p.length && m[key].every(Number.isFinite), id+'：'+key+' 有限且完整');
  const water = D.B[id].wl;
  // 直接记下实绘地面，避免拿生成代码自证高度正确。
  const cells = new Map();
  for(let i=0;i<m.p.length;i+=9) {
    const x=m.p[i],y=m.p[i+1];
    if(!Number.isInteger(x)||!Number.isInteger(y)||x<16||x>24||y<29||y>36)continue;
    const p=m.p.slice(i,i+9);
    if(p[3]===x+1 && p[4]===y && p[6]===x+1 && p[7]===y+1 && !cells.has(x+':'+y))
      cells.set(x+':'+y,m.p.slice(i,i+18));
  }
  ground.set(id,cells);
  for (let j=1;j<route.length;j++) {
    const a=route[j-1], b=route[j]; let last;
    for (let i=0;i<=100;i++) {
      const t=i/100, x=a[0]+(b[0]-a[0])*t,y=a[1]+(b[1]-a[1])*t,z=D.surfZ(id,x,y);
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
let wildlifeCount=0;
for (const id of D.LIST) {
  let last=[], visits=[],near=false;
  context.window.PP.PET3DM={put(m,p,x,y,z,yaw,height){
    const index=visits.length, distance=D.SPAWN.v-y;
    assert(distance>0 && Math.abs(x-D.SPAWN.u)<distance*.8,id+'：动物在入岛视野');
    const u=Math.floor(x),v=Math.floor(y),cell=ground.get(id).get(u+':'+v);
    assert(cell,id+'：动物站在实绘网格上');
    const j=x-u>y-v?0:9;
    const dx=cell[j+3]-u,dy=cell[j+4]-v,ex=cell[j+6]-u,ey=cell[j+7]-v;
    const a=((x-u)*ey-(y-v)*ex)/(dx*ey-dy*ex),b=((y-v)*dx-(x-u)*dy)/(dx*ey-dy*ex);
    const faceZ=cell[j+2]*(1-a-b)+cell[j+5]*a+cell[j+8]*b;
    assert(D.inside(x,y,1,id) && Math.abs(z-faceZ)<1e-5 && (D.B[id].wl==null||z>D.B[id].wl),id+'：贴地且未入水');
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
    assert.equal(visits.length,2,id+'：两只本地代表动物');
    last=visits;
  }
  near=true;
  let t=22;
  for(let i=0;i<2;i++){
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
for(const [id,center] of [['lake',[22,20]],['beach',[26,5]],['sea',[10,10]]]) {
  context.window.PP.AQUA={put(_m,species,u,v,z,_yaw,size){
    if(!['reef','puffer','minnow','crucian','carp'].includes(species))return;
    fishCount++;
    assert(D.inside(u,v,1,id) && z>D.surfZ(id,u,v)+.45 && z<D.B[id].wl-.3,id+'：鱼保持在水内');
    for(let j=0;j<8;j++){
      if(j===2||j===6)continue;
      const a=j*Math.PI/4,x=center[0]+Math.cos(a)*3.1,y=center[1]+Math.sin(a)*3.1;
      assert(Math.hypot(u-x,v-y)>.34+size*.65,id+'：鱼群避开遗迹立柱');
    }
  }};
  for(let t=1;t<=90;t++)D.dyn(id,{t});
}
console.table(report);
console.log('野生动物实绘地面、转向与避让采样通过：'+wildlifeCount);
console.log('通过：15 个目的地网格、三角面预算、干燥主路、连续水岸，以及 '+fishCount+' 次鱼群位置/立柱避让采样。');
