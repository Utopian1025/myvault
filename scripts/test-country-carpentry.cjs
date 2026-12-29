// 手工作坊结构复检。不用贴图或总三角面数量判断悬空，逐面合并在给定公差内真正接触的木、砖、布。
'use strict';
const assert=require('node:assert/strict');
const {context}=require('./isolated-castle.cjs')(),P=require('./load-landscapes.cjs')(context);
const G=P.g3,C=P.COTTAGES,D=P.DEST;
const {face,touches,detached}=require('./surface-contact.cjs');
function inspect(id,snowy){
  const m=new G.Mesh(),o={season:snowy?'winter':'summer',snowy},q={u:0,v:0,z:0};
  m.pk(323);
  C.build(m,id,q,o,D.PK.lmk);
  const meshCheck=m=>{
    assert.equal(m.pick,323,id+' 拾取没有恢复');
    for(const key of ['p','n','c'])assert.ok(m[key].every(Number.isFinite),id+' 非有限顶点 '+key);
  };
  meshCheck(m);
  assert(m.p.length%9===0);
  const free=detached(m.p);
  const now0=C.label(id),labels=new Set(),demo=[];
  let t=118;
  context.performance={now:()=>t};
  for(let step=1;step<=3;step++){
    const a=C.label(id);
    labels.add(a);const next=C.observe(id);
    assert.equal(next.name,a);assert.equal(next.step,step);
    for(const v of [0,792,1703]){
      t=next.t+v;
      const motion=new G.Mesh();
      motion.pk(323);C.motion(motion,id,t/1000,q,{...o,player:q},D.PK.lmk);
      meshCheck(motion);
      demo.push(motion.p.length/9);
    }
  }
  assert.equal(labels.size,3);assert.equal(C.label(id),now0);assert(new Set(demo).size>=3);
  const row={id,snowy,faces:m.p.length/9,demo,detached:free.length,fail:free.length,free:free.slice(0,18)};
  console.log(JSON.stringify(row));
  return row.fail;
}
let fail=0;
for(const id of ['farm','garden','orchard','pasture','coffee']){
  for(const snow of [false,true])fail+=inspect(id,snow);
}
// 只在测试 VM 暴露溪湾造亭函数，复用原始建模代码，排除岸石和远景带来的误接触。
const source=P.geometryModules.brook3d.toString().replace('PP.BROOK={','PP.testShelter=(m,o)=>{pavilion(m,weather(o));tackle(m)};PP.BROOK={');
require('node:vm').runInContext('('+source+')()',context);
for(const snowy of [false,true]){
  for(const id of [...Object.keys(P.COUNTRY3D.stalls),'brook']){
    const m=new G.Mesh(),o={snowy,season:snowy?'winter':'summer',snow:snowy};
    if(id==='brook'){
      P.testShelter(m,o);
    }else{
      const z=()=>0;
      P.COUNTRY3D.understory(m,id,z,o,{inside:()=>false,dist:()=>0,lamps:[],trees:[]});
      P.CRAFTYARDS.build(m,id,z,o);
    }
    const free=detached(m.p.map((x,j)=>x-(j%3===2&&id==='brook'?1.13:0)));
    const failures=free;
    console.log(JSON.stringify({id:id+'-rack',snowy,faces:m.p.length/9,detached:free.length,fail:failures.length,free:free.slice(0,12)}));
    fail+=failures.length;
    assert.ok(m.p.length/9>600);
    if(id!=='brook'){
      const pt=P.CRAFTYARDS.district(id);
      assert(pt&&m.m.some(x=>Math.floor(x/32)===pt.pk));
      const workers=pt.ids.map(key=>pt.uv(pt.work[key].x,pt.work[key].y));
      for(const [u,v] of [pt.stand,pt.uv(1.206,0),pt.uv(-1.206,0),...workers]){
        assert(!P.COUNTRY3D.solid(id,u,v,.21),'实地碰撞占用 '+id+' '+[u,v]);
      }
    }
  }
}
// 近看一个部件时不借用旁边的地面、别的家具或物产来连接它。工作台上的小铆钉使用更紧的容差。
// 咖啡轮圈和辐条分属静态与活动层，检查时按正常待机姿势装配。
const field=P.geometryModules.country3d.toString().replace('PP.COUNTRY3D = {',
  'PP.testParts={fixtures,harvest,motion,beeBorder,cart,scarecrow,pickingLadder,packingBench,hayBales,dryingRail,stockTank,plotPlant,grow};PP.COUNTRY3D = {');
require('node:vm').runInContext('('+field+')()',context);
for(const season of ['spring','summer','autumn','winter']){
  const f=P.testParts,o={season,snowy:season==='winter'},z=()=>0;
  let count=0,faces=0,loose=0;
  const check=(name,m,e=.006)=>{
    assert(m.p.length>0&&m.p.every(Number.isFinite),name);
    const free=detached(m.p,e);
    count++;faces+=m.p.length/9;loose+=free.length;
    if(free.length)console.log(JSON.stringify({season,name,free:free.slice(0,8)}));
  };
  for(const id of ['garden','farm','pasture','orchard','coffee'])for(const s of P.COUNTRY3D.sites(id)){
    const m=new G.Mesh(),kind=s.kind,tree=kind==='fruit',state={stage:3};
    (id==='coffee'?P.COFFEE_GARDEN.fixtures:f.fixtures)[kind](m,s,null,o,z);
    if(kind==='coffeeMill')P.COFFEE_GARDEN.motion[kind](m,s,state,o);
    if(tree&&!o.snowy)f.harvest.fruit(m,s,state,o);
    check(s.pk,m,tree?.031:.006);
  }
  for(const key of ['cart','scarecrow','pickingLadder','packingBench','hayBales','dryingRail','stockTank']){
    const m=new G.Mesh();
    if(key==='pickingLadder'||key==='packingBench'){
      f[key](m,z,o);
      const [,,U,V]=P.COUNTRY3D.obstacles('orchard')[key==='pickingLadder'?1:2];
      for(let j=0;j<m.p.length;j+=3)assert(Math.abs(m.p[j])<=U&&Math.abs(m.p[j+1])<=V,key+' 超出占位');
    }else f[key](m,o.snowy);
    check(key,m);
  }
  console.log(JSON.stringify({season,count,faces,loose}));assert.equal(count,33);
  fail+=loose;
}
assert.equal(fail,0,'发现脱离地面的几何簇');

// 蜂足在巢门和花盘两端都要落稳。逐帧比三角面，途中不能穿过花瓣、同伴或墙板。
{
  const f=P.testParts,frame=192,hives=P.COUNTRY3D.sites('orchard').filter(s=>s.kind==='hive');
  const surface=p=>Array.from({length:p.length/9},(_,i)=>face(p,i*9));
  const count=(a,b,e=0)=>{
    let n=0;
    for(const l of a)for(const r of b){
      if(l.x>r.X+e||l.X<r.x-e||l.y>r.Y+e||l.Y<r.y-e||l.z>r.Z+e||l.Z<r.z-e)continue;
      if(touches(l,r,e))n++;
    }
    return n;
  };
  let clash=0,hit=0,flower=0,board=0,flights=0,parts=0;
  for(const site of hives){
    const s={...site,u:0,v:0},h=()=>0,m=new G.Mesh(),b=new G.Mesh();
    f.fixtures.hive(m,s,null,{});
    f.beeBorder(b,s,h,h,false);
    assert.deepEqual(detached(b.p,.003),[],'花梗脱离花托');
    const house=surface(m.p),bed=surface(b.p);
    for(const o of [{phase:'night'},{snowy:true},{insects:false}]){
      const d=new G.Mesh();f.motion.hive(d,s,null,o);assert.equal(d.p.length,0);
    }
    for(let j=0;j<frame;j++){
      const t=(Math.PI*2*(1+j/frame)-s.i)/(1.42+s.i*.113),d=new G.Mesh();
      f.motion.hive(d,s,null,{t});
      const span=d.p.length/3;
      assert(d.m.every(k=>(k>>5)===G.PICK_THROUGH)&&span>0,'不得给飞蜂附加目标');
      const bees=[];
      for(let i=0;i<3;i++){
        const k=(j+i*frame/3)%frame;
        const bee=surface(d.p.slice(i*span,(i+1)*span));
        for(const seen of bees)clash+=count(bee,seen);
        bees.push(bee);flights++;
        // 0.001 格内视为接触。另按零间距查实际穿透。
        const landed=k===0||k===frame/2;
        const gate=landed&&count(bee,house,.001),pollen=landed&&count(bee,bed,.001);
        if(k===0&&gate&&!pollen)board++;
        if(k===frame/2&&pollen&&!gate)flower++;
        const contacts=count(bee,house)+count(bee,bed);
        if(contacts){hit++;if(hit<5)console.log({s:s.pk,j,i,k,contacts,gate,pollen});}
        if(k%8===0){
          assert.deepEqual(detached(d.p.slice(i*span,(i+1)*span).map((x,l)=>l%3===2?x+6:x),.0005).map(a=>a[0]),[bee.length],'翼、足和躯干要相接');
          parts++;
        }
      }
    }
  }
  console.log({flights,clash,hit,board,flower,parts});
  assert.equal(flights,1152);assert.equal(clash+hit,0);assert.equal(board,6);assert.equal(flower,6);
}

// 逐颗测咖啡果，不让碰到邻果的表皮或叶幕充当果蒂支撑。
{
  const probe=P.geometryModules.coffeeGarden3d.toString().replaceAll('\r','')
    .replace('function cherry(m,p,r,color,front){','function cherry(m,p,r,color,front){const start=m.p.length;')
    .replace('  }\n  function seedling','    PP.berries.push(m.p.slice(start));\n  }\n  function seedling');
  require('node:vm').runInContext('('+probe+')()',context);
  const art=P.COFFEE_GARDEN;
  const faces=(p,mesh)=>{
    const list=[];
    for(let t=0;t<p.length;t+=9)if(!mesh||(mesh.m[t/3]&31)===G.MAT.leaf)list.push(face(p,t));
    return list;
  };
  const overlap=(x,y)=>{
    for(const a of x)for(const b of y){
      if(a.x>b.X||b.x>a.X||a.y>b.Y||b.y>a.Y||a.z>b.Z||b.z>a.Z)continue;
      if(touches(a,b,0))return true;
    }
    return false;
  };
  for(const s of P.COUNTRY3D.sites('coffee').filter(s=>s.kind==='coffeeTree')){
    for(const stage of [2,3]){
      P.berries=[];
      const m=new G.Mesh(),state={planted:true,stage};
      art.harvest.coffeeTree(m,s,state);art.motion.coffeeTree(m,s,state,{});
      const group=P.berries.map(p=>faces(p)),leaves=faces(m.p,m);
      assert(group.length>10&&leaves.length>20,'未取到单果或叶片');
      let pairs=0,cut=0;
      for(let i=0;i<group.length;i++){
        for(let j=0;j<i;j++)if(overlap(group[i],group[j]))pairs++;
        if(overlap(group[i],leaves))cut++;
      }
      const loose=detached(m.p,.006);
      console.log(JSON.stringify({pk:s.pk,stage,fruit:group.length,triangles:m.p.length/9,pairs,cut,loose:loose.length}));
      assert.equal(pairs+cut+loose.length,0,'果皮交叠、穿叶或果实悬空');
    }
  }
}

// 每棵独立检查，避免高秆靠旁边植物、藤蔓靠支架而蒙混过关。全部 22 种从播种到成熟。
const life=require('node:fs').readFileSync(require('node:path').resolve(__dirname,'../renderer/js/life.js'),'utf8');
const catalog=life.slice(life.indexOf('  const PL = {}'),life.indexOf('  const ICON_OF'));
P.LIFE=require('node:vm').runInContext('(()=>{'+catalog+';return {PL,CROPS_IDS}})()',context);
const beds=P.COUNTRY3D.sites('garden').filter(s=>s.kind==='plot');
assert.equal(P.LIFE.CROPS_IDS.length,22);assert.equal(beds.length,6);
for(let stage=0;stage<=3;stage++){
  let count=0,faces=0;
  for(const crop of P.LIFE.CROPS_IDS){
    const n=['wheat','rice'].includes(crop)?9:['melon','pumpkin','corn','sunflower'].includes(crop)?3:4;
    for(const s of beds)for(const side of [-1,1])for(let i=0;i<n;i++){
      const {p,seed}=P.testParts.plotPlant(s,i,n,side);
      const m=new G.Mesh();P.testParts.grow(m,crop,p,stage,seed);
      const free=detached(m.p.map((x,j)=>j%3===2?x-p[2]:x),.006);
      count++;faces+=m.p.length/9;
      if(free.length)assert.fail(JSON.stringify({crop,stage,pk:s.pk,side,i,free:free.slice(0,4)}));
    }
  }
  console.log(JSON.stringify({stage,count,faces}));assert.equal(count,1128);
}
