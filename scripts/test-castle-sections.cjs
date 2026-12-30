// 不启动浏览器。用隔离新档和正式家具表检查单间、整层、开关与镜头裁切。
// node scripts/test-castle-sections.cjs [角度数量，默认 24]
'use strict';
const assert=require('node:assert/strict');
const {P,load,econ}=require('./isolated-castle.cjs')();
load('js/coffee3d');
const F=P.FORT,stepCount=Number(process.argv[2]||24);
assert(Number.isInteger(stepCount)&&stepCount>0);
const state={season:'summer',snow:false,furn:econ.layout};
const picks=m=>{
  const map=new Map();
  for(let i=0;i<m.m.length;i+=3){
    const k=m.m[i]>>5;
    if(k)map.set(k,(map.get(k)||0)+1);
  }
  return map;
};
function finite(m){
  for(const name of ['p','m','n','w','c'])assert(m[name].every(Number.isFinite),name+' 存在非数值');
  assert.equal(m.p.length,m.n.length);
  assert.equal(m.p.length,m.c.length);
  assert.equal(m.m.length,m.w.length);
  assert.equal(m.m.length*3,m.p.length);
}
const report={angles:stepCount,rooms:[],switchViews:0,cases:0,triangles:0,levels:[],levelSupports:0};
const objects=new Map();
const makeView=(r,k)=>{
  const a=k*Math.PI*2/stepCount,c=Math.cos(a),s=Math.sin(a),snap=v=>Math.abs(v)<1e-7?0:v;
  return {focus:r.id,lv:r.lv,vu:snap(c+s),vv:snap(c-s),low:.3};
};
// 从开关几何的中心横切实体。房内最近的墙应在半格以内，一段被截低的墙不会通过。
function plateSupport(m,dm,pk){
  let x=0,y=0,z=0,n=0;
  for(let i=0;i<dm.m.length;i++)if((dm.m[i]>>5)===pk){
    x+=dm.p[i*3];y+=dm.p[i*3+1];z+=dm.p[i*3+2];n++;
  }
  x/=n;y/=n;z/=n;
  const P=m.p;
  for(let i=0;i<P.length;i+=9){
    let first;
    for(let j=0;j<3;j++){
      const a=i+j*3,b=i+((j+1)%3)*3;
      if((P[a+2]>z)===(P[b+2]>z))continue;
      const f=(z-P[a+2])/(P[b+2]-P[a+2]);
      const u=P[a]+f*(P[b]-P[a]),v=P[a+1]+f*(P[b+1]-P[a+1]);
      if(!first){first=[u,v];continue;}
      const dx=first[0]-u,dy=first[1]-v;
      const t=Math.min(1,Math.max(0,((x-u)*dx+(y-v)*dy)/(dx*dx+dy*dy||1)));
      if(Math.hypot(u+t*dx-x,v+t*dy-y)<.462)return true;
    }
  }
  return false;
}
// 取勺时桶里没有第二把。炉冷时不能画出亮着的煤，临界值与动作一致。
{
  const view=makeView(F.RM.hut10,0);
  function layers(fire,dipper){
    const m=F.dyn({t:1.33,cut:view,lights:F.ROOMS.map(()=>0),fire,dipper});
    finite(m);
    const d=picks(m);
    const glow=m.m.reduce((n,b)=>n+((b>>5)===120&&(b&31)===6?1:0),0)/3;
    return [(d.get(120)||0)-glow,glow];
  }
  const [shelf,glow]=layers(.641,false);
  assert(shelf>0&&glow>0,'热炉和勺子需可见');
  assert.deepEqual(layers(.8,true),[0,glow],'已取用的木勺仍留在桶中');
  assert.deepEqual(layers(.08,false),[shelf,0],'冷炉有亮光');
  assert.deepEqual(layers(0,true),[0,0]);
}
for(const [index,r] of F.ROOMS.entries()){
  const record={id:r.id,min:Infinity,max:0,switch:0,invalid:0};
  const pks=new Set(F.FIX.filter(q=>q.room===r.id).map(q=>q.id));
  if(r.hut)pks.add(110+Number(r.id.slice(3)));
  if(index===F.nightLamp.room)pks.add(F.nightLamp.id);
  const furnishings=econ.layout.map((item,i)=>item.room===r.id?256+i:0).filter(Boolean);
  for(const k of furnishings)pks.add(k);
  const z=F.Z[r.lv],start=performance.now();
  for(let k=0;k<stepCount;k++){
    const cut=makeView(r,k);
    const opts={...state,focus:r.id,cut,finishes:{[r.id]:Object.keys(F.finishes)[k%5]}};
    const m=F.build(opts),id=r.id+' '+k;
    const dm=F.dyn({cut,t:k,cooking:true,lights:F.ROOMS.map(()=>k%2)});
    const outside=F.fixtureMesh(cut,r.id,{});
    assert.equal(outside.p.length,0,id+' 外墙灯、花冠留在室内');
    const dynamic=picks(dm);
    assert.equal(dynamic.has(F.nightLamp.id),r.id==='bedroom',id+' 床头灯剖面或拾取丢失');
    if(dynamic.has(F.SW_PK+index)){
      assert(plateSupport(m,dm,F.SW_PK+index),id+' 开关悬空');
      record.switch++;
    }
    // 柴架、炉门、挂画、铜壶和蒸汽间的木勺有独立状态。每件只能出现在所属房间，不能遮蔽其他室的开关错挂。
    for(const pk of dynamic.keys()){
      if(pk>=207&&pk<=212)assert.equal(r.id,'hut9',id+' 雨具串到别的房间 '+pk);
      else if([114,116,120,152,155,F.nightLamp.id].includes(pk))assert(pks.has(pk),id+' 其它房间的活动器物 '+pk);
      else assert.equal(pk,F.SW_PK+index,id+' 其它房间开关');
    }
    if(pks.has(152)||pks.has(155)||pks.has(114)||pks.has(120)){
      const pk=[152,155,114,120].find(n=>pks.has(n));
      assert(dynamic.has(pk),id+' 缺活动器物 '+pk);
    }
    for(const geo of [m,dm]){
      finite(geo);
      for(let j=0;j<geo.p.length;j+=3){
        const x=geo.p[j],y=geo.p[j+1],h=geo.p[j+2];
        if(h<z-1.00001 || h>z+F.roomH(r)+.45 || !F.inRoom(r,x,y,-.62)){
          throw Error(id+' 单间边界外 '+[x,y,h]+' 编号 '+(geo.m[j/3]>>5));
        }
        if(j%9===0&&Math.hypot(geo.n[j],geo.n[j+1],geo.n[j+2])<.2)record.invalid++;
      }
    }
    const owned=picks(m);
    if(r.id==='hut9'){
      for(const n of [209,213])assert(owned.has(n),id+' 缺鞋托或伞筒');
      for(const n of [209,210,211,212])assert(dynamic.has(n),id+' 缺雨具 '+n);
      const red=picks(F.dyn({cut,t:k,rainRack:{rainCape:'madder',rainBoots:true,rainParasol:5}}));
      const gold=picks(F.dyn({cut,t:k,rainRack:{rainCape:'wax',rainParasol:6}}));
      for(const n of [208,209,211])assert(!red.has(n),id+' 取走的雨具未消失 '+n);
      for(const n of [207,212])assert(!gold.has(n),id+' 取走的雨具未消失 '+n);
      for(const n of [210,212])assert(red.has(n),id+' 其他伞被带走 '+n);
      assert.equal(dynamic.has(207),dynamic.has(208),id+' 同侧披风悬挂方向不一致');
      assert.equal(red.has(207),dynamic.has(207),id+' 红披风取走后黄披风显示异常');
      assert.equal(gold.has(208),dynamic.has(208),id+' 黄披风取走后红披风显示异常');
    }
    for(const pk of owned.keys())assert(pks.has(pk)||r.id==='hut9'&&[207,208,209,213].includes(pk),id+' 其它物件 '+pk);
    for(const pk of pks)assert(owned.has(pk),id+' 物件缺失 '+pk);
    for(const [pk,n] of owned)if(pk>=140&&pk<=167){
      if(!objects.has(pk))objects.set(pk,n);
      assert.equal(n,objects.get(pk),id+' 固定物件被截 '+pk);
    }
    if(k===0&&furnishings.length){
      const skip=furnishings[0]-256,skipScene=F.build({...opts,skip});
      assert.equal(owned.get(furnishings[0]),(m.p.length-skipScene.p.length)/9,id+' 拖动后应只移除当前物件');
      assert(!picks(skipScene).has(furnishings[0]),id+' 拖动时原位有残影');
    }
    const n=m.p.length/9;
    record.min=Math.min(record.min,n);record.max=Math.max(record.max,n);
    report.triangles+=n;report.cases++;
  }
  record.ms=Math.round(performance.now()-start);
  assert.equal(record.invalid,0,r.nm+' 退化三角面');
  // 正好沿墙望去的两个切线角都会保留侧墙。
  if(stepCount===24)assert(record.switch===12||record.switch===13,r.nm+' 开关应随所在墙面显隐');
  report.switchViews+=record.switch;
  report.rooms.push(record);
}
// 灯光中心必须落在开关控制的灯罩里。玻璃温室没有吊灯，留给实际天光。
const lamps=F.lightBoxes(),glow=P.g3.MAT.glow;
const lampSkin=(mesh,q)=>mesh.m.some((material,i)=>{
  if((material&31)!==glow)return false;
  const j=i*3;
  return Math.abs(mesh.p[j+2]-q.lampZ)<.47 && Math.hypot(mesh.p[j]-q.a[0],mesh.p[j+1]-q.a[1])<.9;
});
const lit=F.dyn({t:1,under:true,lights:lamps.map(()=>1)}),unlit=F.dyn({t:1,under:true,lights:lamps.map(()=>0)});
report.ceilingLamps=0;
for(const q of lamps){
  const r=F.RM[q.id];
  if(r.glass){assert.equal(q.lampZ,undefined);continue;}
  assert(q.lampZ>F.Z[r.lv]+7.8 && q.lampZ<F.Z[r.lv]+F.roomH(r),r.nm+' 灯光高度');
  assert(lampSkin(lit,q)&&!lampSkin(unlit,q),r.nm+' 灯罩发光与开关状态不一致');
  report.ceilingLamps++;
}
// 屋壳、纵谷行灯与回廊同时检查。自然泉没有旧码头灯，不生成整片野地。
P.CITY.build=()=>{};
const lamplights=Object.values(F.outdoorFixtures);
assert.equal(lamplights.filter(f=>f.kind==='trail').length,3);
assert.equal(lamplights.filter(f=>f.kind==='quay').length,0);
const levels=[1,2,3].flatMap(lv=>[[1,1],[-1,1],[-1,-1],[1,-1]].map(([vu,vv])=>({lv,vu,vv,low:2.2})));
for(const cut of [...levels,null]){
  const lv=cut?.lv??null;
  const t=performance.now(),m=F.build({...state,cut}),staticIds=picks(m);
  const ms=Math.round(performance.now()-t);
  finite(m);
  const fixtures=picks(F.fixtureMesh(cut,null,{}));
  for(const [pk,n] of objects)if(!cut || F.FIX.find(q=>q.id===pk).lv<=lv){
    assert.equal(staticIds.get(pk),n,'整装清门洞时切掉了固有物件 '+[lv,pk]);
  }
  for(const q of Object.values(F.outdoorFixtures)){
    assert.equal(fixtures.has(q.id),staticIds.has(q.id),'灯罩与灯芯、花箱与花冠应同时可见 '+[lv,q.id]);
    if(!cut)assert(staticIds.has(q.id),'缺乏室外互动 '+q.id);
  }
  const dm=F.dyn({cut,t:1,under:true,lights:lamps.map(()=>1)}),dyn=picks(dm);
  finite(dm);
  for(const [i,r] of F.ROOMS.entries()){
    const pk=F.SW_PK+i;
    if(!cut||r.lv<lv)assert(dyn.has(pk),r.nm+' 下层开关缺失');
    if(cut&&r.lv>lv)assert(!dyn.has(pk),r.nm+' 高层开关未剖去');
    if(!dyn.has(pk)||r.noShell)continue; // 此处的整装统计不包含古城提供的温室外壳
    assert(plateSupport(m,dm,pk),'整层开关缺少依托 '+[lv,r.id,cut?.vu,cut?.vv]);
    report.levelSupports++;
  }
  report.levels.push({lv,vu:cut?.vu,vv:cut?.vv,triangles:m.p.length/9,fixtures:fixtures.size,ms});
}
report.objects=Object.fromEntries(objects);
console.log(JSON.stringify({passed:true,...report},null,2));
