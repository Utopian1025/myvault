// node scripts/test-cookery.cjs
// 真实城堡网格与碰撞。只隔离库存提交计数；真正的按键、配方与保存见 test-cookery-live.cjs。
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {load,P,econ,context}=require('./isolated-castle.cjs')();
const party=require('./shared-pose-fixture.cjs')();
for(const name of ['js/coffee3d','js/atelier','art/meshes/castleThermoscope','js/thermoscope'])load(name);
party.P.FORT=P.FORT;
party.load('cookery');party.load('cookery3d');
const F=P.FORT,B=party.P,C=B.COOKERY,room=F.RM.kitchen,t=room.deg*Math.PI/180;
const point=(x,y)=>({u:room.c[0]+x*Math.cos(t)-y*Math.sin(t),v:room.c[1]+x*Math.sin(t)+y*Math.cos(t),lv:room.lv});
let stock=true,cooked=0,hints=[];
B.save={soon(){}};
B.ui={toast:s=>hints.push(s)};
B.LIFE.canCook=id=>stock&&Object.hasOwn(B.LIFE.DISH,id);
B.LIFE.cook=id=>{if(!B.LIFE.canCook(id))return false;cooked++;return true;};
const model=F.build({furn:econ.layout,livePots:true,season:'summer',deco:[],snow:false});
const src=fs.readFileSync(path.join(__dirname,'../renderer/js/island.js'),'utf8').replace(/\r\n/g,'\n');
const fn=name=>{
  const i=src.indexOf('  function '+name+'('),j=src.indexOf('\n  }',i);
  assert.ok(i>=0&&j>i);
  return src.slice(i,j+4);
};
const decl=name=>src.match(new RegExp('  const '+name+' = [^\\n]+'))[0];
context.model=model;
const {stand,move,set,surf}=vm.runInContext(`(()=>{
  const P=window.PP,F=P.FORT,g3=P.g3;
  ${decl('VX')}
  ${decl('PH')}
  ${decl('BODYC')}
  ${fn('voxStart')}
  ${fn('fillVox')}
  let fp;
  const grid=voxStart(model,null);
  fillVox(grid,null);
  const voxels=()=>grid.V,area=()=>F.AREA,lvAt=()=>1,stepAt=()=>STEP,bodyNow=BODYH;
  const entersBasket=()=>false,cliffFace=()=>false,routeVox=null;
  ${['surf','blocked','fpStepTo','fpMove'].map(fn).join('\n')}
  function stand(u,v,z){
    const floor=surf(u,v,z+STEP);
    return Math.abs(floor.z-z)<.09&&!blocked(u,v,floor.z);
  }
  return {stand,move:fpMove,set:v=>fp=v,surf};
})()`,context);
const species=Object.keys(party.P.SPECIES);
const recipes=Object.keys(B.LIFE.DISH);
const summary={recipes:recipes.length,ovens:0,species:species.length,steps:0,wait:0,servings:0,repeated:0,interrupted:0,
  frames:0,triangles:0,minLip:100,minTip:100,minDish:100,delta:0};
function at(id,x=1.89,y=-1.411){
  const p=party.pet(id);
  p.action='fp';p.d.id='hero-'+id;
  const q=point(x,y);
  // 厨房换了铺地，从真实可立面起步，不把脚预先悬在旧地面高度。
  q.z=surf(q.u,q.v,F.Z[q.lv]+.82).z;
  assert(Number.isFinite(q.z)&&Math.abs(q.z-F.Z[q.lv])<.61,'起点必须在厨房地面');
  const f={p,q,keys:new Set(),pitch:-.22,yaw:t-.714,bob:0};
  assert(stand(q.u,q.v,q.z),'起点受阻 '+JSON.stringify(q));
  set(f);return f;
}
function align(f,id,hz=60){
  const site=C.station(f.p,id);
  assert(stand(site.u,site.v,f.q.z),'落脚点被占用 '+JSON.stringify(site));
  C.arrive(f,site,stand);
  for(let i=0;f.cookApproach&&i<hz*3;i++){
    const {u,v}=f.q;
    const before=f.pitch;
    C.stride(f,1/hz,move,false);
    assert(Math.hypot(f.q.u-u,f.q.v-v)<4.101/hz);
    assert(Math.abs(f.pitch-before)<2.601/hz+.001,'灶前突然抬头或低头');
    assert(stand(f.q.u,f.q.v,f.q.z));
  }
  assert.equal(f.hearth?.kind,'cook',JSON.stringify(hints));
  assert(Math.hypot(f.q.u-site.u,f.q.v-site.v)<.001);
  assert.equal(f.hearth.id,id);
}
function tick(f,hz=60){
  const h=f.hearth;
  const a=h.tools;
  B.HEARTH.step(f,1/hz);
  summary.steps++;
  if(!f.hearth)return;
  const b=h.tools;
  for(const key of ['left','right','tip','dish','look','rim','leftAxis','rightAxis']){
    assert(b[key].every(Number.isFinite),'非数值 '+key);
    if(key.endsWith('Axis'))assert(Math.abs(Math.hypot(...b[key])-1)<.0001);
  }
  if(b.l===1&&a.l===1)summary.delta=Math.max(summary.delta,Math.hypot(...a.left.map((x,i)=>x-b.left[i])));
  if(b.r===1&&a.r===1)summary.delta=Math.max(summary.delta,Math.hypot(...a.right.map((x,i)=>x-b.right[i])));
}
function next(f,state,hz=60){
  for(let i=0;f.hearth&&f.hearth.state!==state&&i<4*hz;i++)tick(f,hz);
  assert.equal(f.hearth?.state,state);
}
function doOne(f,id,hz){
  const old=cooked;
  align(f,id,hz);
  for(const k of ['prep','tend','serve']){
    if(k==='serve'&&C.recipe(id).oven){
      next(f,'oven',hz);summary.ovens++;
      assert.equal(cooked,old);assert.equal(C.guide(f.hearth)[0],'');
      for(let i=0;i<hz*2.05;i++){
        const {tools:b}=f.hearth;
        assert.equal(b.leftKind,'ear');assert.equal(b.rightKind,'ear');
        assert.equal(b.l,1);assert.equal(b.r,1);
        if(b.baked>0&&b.baked<1)assert.equal(b.cover,1);
        if(b.cover<1)assert(b.baked===0||b.baked===1);
        if(i%5===0)B.HEARTH.press(f);
        tick(f,hz);
        assert.equal(f.hearth.state,'oven');
      }
      assert.equal(f.hearth.tools.baked,1);
    }
    next(f,k,hz);
    assert.equal(cooked,old);
    const answer=B.COOKERY.guide(f.hearth);
    assert.equal(answer[0],'E');
    for(let i=0;i<hz>>2;i++)tick(f,hz);
    assert.equal(f.hearth.state,k);summary.wait++;
    B.HEARTH.press(f);
    const after=f.hearth.state;
    for(let i=0;i<4;i++){B.HEARTH.press(f);tick(f,hz);}
    assert.equal(f.hearth.state,after);
    summary.repeated++;
    assert.equal(cooked,old);
  }
  next(f,'finish',hz);assert.equal(cooked,old+1);
  next(f,undefined,hz);assert.equal(cooked,old+1);
  summary.servings++;
}
for(const id of species)for(const hz of [24,60,120])doOne(at(id),recipes[(species.indexOf(id)+hz)%recipes.length],hz);
for(const id of recipes)doOne(at('cat'),id,60);
{
  const f=at('cat'),old=cooked;
  align(f,'milkbread');
  for(const k of ['prep','tend']){next(f,k);B.HEARTH.press(f);tick(f);}
  next(f,'oven');
  for(let i=0;i<61;i++)tick(f);
  assert.equal(f.hearth.tools.cover,1);
  f.keys.add('f');tick(f);assert(!f.hearth);
  assert.equal(cooked,old);summary.interrupted++;
}
for(const cancel of ['unfold','prep','pour','tend','stir','serve','plate','inventory','blocked','owner']){
  const f=at('chick'),old=cooked;
  align(f,'carrotsoup');
  if(cancel!=='unfold')for(const k of ['prep','tend','serve']){
    next(f,k);if(cancel===k)break;
    B.HEARTH.press(f);tick(f);
    if(cancel===f.hearth.state)break;
  }
  if(cancel==='inventory'){
    stock=false;next(f,undefined);stock=true;
  }else if(cancel==='blocked')B.HEARTH.step(f,.025,true);
  else if(cancel==='owner'){f.p.d.id='new';tick(f);}
  else {f.keys.add('f');tick(f);}
  assert(!f.hearth);assert.equal(cooked,old,cancel);summary.interrupted++;
}
{
  const f=at('cat'),site=C.station(f.p,'salad');
  C.arrive(f,site,()=>false);assert(!f.cookApproach);
  stock=false;C.arrive(f,site,stand);assert(!f.cookApproach);stock=true;
  C.arrive(f,site,stand);f.keys.add('l');C.stride(f,.02,move,false);assert(!f.cookApproach&&!f.hearth);
  summary.interrupted+=3;
}
// 从俯视和仰视进入操作，取消后保持手边原来的俯角。朝向已经正确时也要等待视线落稳。
summary.exits=0;
for(const id of ['cat','chick','polarbear'])for(const pitch of [-1.288,-.4,0,1.288])for(const hz of [24,60,120]){
  const f=at(id),old=cooked;
  f.pitch=pitch;f.yaw=C.station(f.p,'carrotsoup').face;
  align(f,'carrotsoup',hz);
  const goal=Math.min(-.264,Math.max(-.51,pitch));
  assert.equal(f.pitch,goal);assert.equal(f.hearth.pitch,goal);
  next(f,'prep',hz);B.HEARTH.press(f);tick(f,hz);
  f.keys.add('b');tick(f,hz);
  assert(!f.hearth);assert.equal(f.pitch,goal);assert.equal(old,cooked);summary.exits++;
}
// 勺柄要越过卷起的锅边。对每种身高、按下和翻拌、摆回木架的全轨迹检查。
// 采样与帧率无关，这里用 .008s 的间距检查握点之间也没有穿锅壁。
const gap=(q,rim)=>{
  const [x,y,z]=q.map((a,i)=>a-rim[i]);
  const d=Math.hypot(x,y);
  return Math.hypot(Math.max(0,d-.659,.582-d),Math.max(0,z,-.067-z));
};
for(const id of species)for(const dish of ['carrotsoup','mash','grilledfish']){
  const site=C.station(party.pet(id),dish);
  for(const state of ['stir','pour'])for(let time=0;time<C.duration[state];time+=.008){
    const h={...site,at:[site.u,site.v,.25],recipe:C.recipe(dish),state,time,t:time};
    const {tip,grip,dish:plate,rim,tipOver}=C.pose(h).local;
    if(state==='stir'){
      for(let j=0;j<=20;j++){
        const q=tip.map((x,i)=>x+(grip[i]-x)*j/20);
        summary.minLip=Math.min(summary.minLip,gap(q,rim)-.041);
      }
      summary.minTip=Math.min(summary.minTip,gap(tip,rim)-(dish==='grilledfish'?.204:.167));
    }else{
      for(let i=0;i<14;i++){
        const a=i*Math.PI/7,x=.379*Math.cos(a),y=.379*Math.sin(a),c=Math.cos(tipOver);
        const pt=[plate[0]+.824*x+.567*y*c,plate[1]-.567*x+.824*y*c,plate[2]-y*Math.sin(tipOver)];
        summary.minDish=Math.min(summary.minDish,gap(pt,rim)-.015);
      }
    }
  }
}
for(const id of recipes)for(const [state,time] of [['prep',0],['pour',.722],['stir',.746],['stir',1.23],['serve',0],['plate',1.12]]){
  const h={at:[0,0,.25],scale:1,face:.6283,state,time,t:3.14,recipe:C.recipe(id)};
  h.tools=C.pose(h);
  const m=new B.g3.Mesh();
  m.pk(245);m.sway=.082;C.draw(m,h);
  for(const data of [m.p,m.n,m.c,m.m,m.w])assert(data.every(Number.isFinite),id+' '+state);
  assert(m.m.length>1000&&m.m.length*3===m.p.length);
  assert.equal(m.pick,245);assert.equal(m.sway,.082);
  if(!h.recipe.hot)assert.equal(h.tools.heat,0);
  summary.triangles=Math.max(summary.triangles,m.m.length/3);
  summary.frames++;
}
// 共用厨房中不动的组件，必须与从零构建的模型逐点相同，换位、转锅、收架后也一样。
summary.identical=0;summary.components=0;
for(const [index,id] of ['carrotsoup','milkbread','grilledfish','grapejuice'].entries()){
  const h={at:[2.6,4.1,.25],scale:.82+.093*index,face:.204+index*1.18,
    t:.338,still:index%2===1,recipe:C.recipe(id)};
  for(const state of ['unfold','prep','pour','tend','stir','oven','serve','plate','finish']){
    if(state==='oven'&&!h.recipe.oven)continue;
    const duration=C.duration[state];
    for(const k of duration?[.14,.288,.43,.534,.73,.855,.972,1]:[0,.2]){
      h.state=state;h.time=k*(duration||1);h.t+=.126;
      h.tools=C.pose(h);
      function model(uncached){
        const m=new B.g3.Mesh();m.at(.273,-.122,3.064);m._bk=summary.identical%13;
        if(uncached)m.nFn=()=>null;
        C.draw(m,h);
        assert.equal(m.pick,0);
        assert.equal(m.sway,0);
        return m;
      }
      const left=model(false),right=model(true);
      assert.equal(left._bk,right._bk);
      for(const field of ['p','n','c','m','w']){
        const a=left[field],b=right[field];
        assert.equal(a.length,b.length);
        for(let i=0;i<a.length;i++)if(a[i]!==b[i])assert.fail([id,state,k,field,i,a[i],b[i]].join(' '));
        summary.components+=a.length;
      }
      summary.identical++;
      summary.triangles=Math.max(summary.triangles,left.m.length/3);
    }
    if(state==='plate'){h.at[2]+=.124;h.face-=.277;}
  }
}
console.log(JSON.stringify(summary,null,2));
assert(summary.triangles<5800);
assert(summary.minLip>0,'勺柄碰到锅沿');
assert(summary.minTip>0,'木勺或锅铲穿过锅边');
assert(summary.minDish>0,'小碟与锅沿重叠');
