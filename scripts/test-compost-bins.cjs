// 同一工位在采收、铺垫、熟化和读档之后应有真实可见的变化。
// 检查固体和运动网格范围、旧档回读、时钟倒退、中途打断时不提前结算。
'use strict';
const assert=require('node:assert/strict'),{boot}=require('./test-world-time.cjs');
const P=require('./load-landscapes.cjs')(require('node:vm').createContext({window:{},console,performance}));
const C=P.COUNTRY3D,Mesh=P.g3.Mesh;
const H=36e5,T=+new Date(2026,6,10,8),zero=()=>0;
function geometry(m,site){
  const mins=[Infinity,Infinity,Infinity],maxs=mins.map(a=>-a);
  let stamp=0;
  for(let i=0;i<m.w.length;i++){
    if(Math.floor(m.m[i]/32)!==site.pk)continue;
    for(let j=0;j<3;j++){
      const k=i*3+j,x=m.p[k]-(j===0?site.u:j===1?site.v:0);
      assert(Number.isFinite(x+m.n[k]+m.c[k]+m.w[i]),site.nm+' 非法顶点');
      mins[j]=Math.min(mins[j],x);maxs[j]=Math.max(maxs[j],x);
      stamp=(Math.imul(31,stamp)+Math.round(10000*(x+m.c[k]*.313)))|0;
    }
  }
  return {stamp,verts:m.w.length,mins,maxs};
}
(async()=>{
  let w=await boot(null,T);w.G.save.settings.weather='clear';w.X.snap();
  const signatures=new Map();
  function snapshot(id,pk,expected){
    const p=w.R.byPk(id,pk),state=w.R.state(p),tag=w.R.stateKey(p),site=C.sites(id).find(q=>q.pk===pk);
    const m=new Mesh();
    C.products(m,id,zero,{site,state:()=>state});
    if(id==='garden')assert.equal(state.heap,expected);
    const g=geometry(m,site);
    if(id==='garden'){
      assert(tag.includes(expected)&&g.stamp&&g.verts<6100);
      assert(Math.max(Math.abs(g.mins[0]),g.maxs[0])<1.214&&Math.max(Math.abs(g.mins[1]),g.maxs[1])<.73);
      assert(g.mins[2]>=1.46&&g.maxs[2]<2.514);
    }
    if(signatures.has(tag))assert.deepEqual(g,signatures.get(tag));
    else{
      assert(![...signatures.values()].some(r=>r.stamp===g.stamp),'外观没有变化 '+tag);
      signatures.set(tag,g);
    }
    return tag;
  }
  const bed=()=>snapshot('pasture',7130),heap=k=>snapshot('garden',7117,k);
  const use=(id,pk,verb)=>assert(w.use(id,w.R.byPk(id,pk),verb),id+' '+verb);
  bed();use('pasture',7130,'nest');bed();
  use('farm',7100,'wheat');use('farm',7100,'bundle');use('pasture',7130,'lineNest');bed();
  w=await boot(w.copy(),T+22*H);w.settle();bed();use('pasture',7130,'nest');bed();
  heap('leaves');use('garden',7117,'mixLitter');heap('straw');
  w=await boot(w.copy(),T+25*H);w.settle();heap('straw');
  w.at(T+26*H);heap('humus');w.at(T+30*H);heap('earth');
  use('garden',7117,'spreadGrounds');heap('leaves');
  w.C.give('coffeeGrounds',1);use('garden',7117,'mixGrounds');heap('grounds');
  delete w.C.E().country.brewCompost.source;heap('grounds');
  w=await boot(w.copy(),T+38*H);w.settle();heap('earth');
  w.at(T+32*H);heap('earth');
  use('garden',7117,'spreadGrounds');heap('leaves');
  let frames=0,drawn=0,peak=0;
  for(const [pk,id,verb]of [[7130,'pasture','lineNest'],...[ 'mixLitter','mixGrounds','worm','spreadGrounds','compost' ].map(k=>[7117,'garden',k])]){
    const before=JSON.stringify(w.G.save.econ),site=C.sites(id).find(q=>q.pk===pk);
    for(let i=0;i<=48;i++){
      const m=new Mesh();
      C.dyn(m,id,zero,{work:{pk,id,k:'country',site,verb,t0:1,dur:1500},progress:i/48,t:i*.04,season:'summer',phase:'day',state:w.R.state});
      const g=geometry(m,site);
      if(g.stamp){drawn++;peak=Math.max(peak,g.maxs[2]);}
      if(i===0)assert(!g.stamp);
      frames++;
    }
    assert(JSON.stringify(w.G.save.econ)===before,'预览提前变更存档');
  }
  assert(drawn>42&&peak<3.222);
  console.log(Object.fromEntries([...signatures].map(([k,v])=>[k,v.verts/3])),{frames,drawn,peak});
})().catch(e=>{console.error(e);process.exitCode=1});
