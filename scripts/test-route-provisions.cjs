// 手册用实际工位与材料决定一条路。跑新档、重进、缺料、换季、回收和鱼群受惊，严禁翻书就代做。
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const {boot}=require('./test-world-time.cjs');
const files=['brook3d','angling','routes'].map(n=>{
  const filename=path.resolve(__dirname,'../renderer/js/'+n+'.js');
  return new vm.Script(fs.readFileSync(filename,'utf8'),{filename});
});
async function trial(month){
  const H=36e5,T=+new Date(2026,month,10,8);
  let w,t=T,n=0,shore=0;
  const init=async(raw=null,now=T)=>{
    w=await boot(raw,t=now);w.G.save.settings.weather='clear';
    if(raw)w.settle();else w.X.snap();
    w.V.st();
    const ctx=vm.createContext({window:{PP:w.P},Date:class extends Date{static now(){return t;}}});
    files.forEach(s=>s.runInContext(ctx));
  };
  const now=at=>w.at(t=at);
  const read=id=>{
    const before=JSON.stringify(w.G.save.econ);
    const r=w.P.ROUTES.outing(id);
    assert.equal(JSON.stringify(w.G.save.econ)===before,true,id+' 翻书修改了存档');
    return r;
  };
  const pk=p=>['farm','garden','orchard','pasture','coffee'][Math.floor((p-7100)/10)];
  const use=(p,v)=>assert(w.use(pk(p),w.R.byPk(pk(p),p),v),p+' 没做成 '+v);
  function follow(p,v,re){
    const id=pk(p),q=read(id),s=w.R.byPk(id,p);
    assert(q?.goal?.site===s,p+' '+v+' 选成了 '+JSON.stringify(q));
    assert.match(q.title+' '+q.story,re);
    assert.equal(w.R.action(s,v).verb,v);
    use(p,v);n++;
  }
  await init();
  for(const id of ['farm','garden','pasture','orchard'])assert(!read(id)?.goal?.site);
  use(7100,'wheat');await init(w.copy());
  follow(7100,'bundle',/捆麦秸/);follow(7103,'grind',/磨粉/);
  follow(7130,'nest',/收蛋/);follow(7130,'lineNest',/铺麦秸/);
  assert(!read('pasture')?.goal?.site);use(7131,'feed');
  now(T+13000);follow(7131,'milk',/取奶/);
  use(7120,'fruit');follow(7125,'press',/果棚/);
  follow(7140,'cpick',/摘/);follow(7143,'cdry',/晒/);
  now(T+37001);follow(7143,'cturn',/翻/);
  now(T+79002);follow(7143,'ccollect',/干果/);follow(7144,'chull',/脱壳/);
  follow(7120,'layHusk',/咖啡果壳/);
  // 当季的苹果更多。先护根，再确认多出的原料仍可逐个压汁。
  const left=w.C.E().bag.apple||0;
  assert.equal(left,month===9?1:0);
  for(let i=0;i<left;i++)follow(7125,'press',/果棚/);
  assert(!read('orchard')?.goal?.site);
  now(T+5*60*1000);use(7101,'wheat');follow(7101,'bundle',/麦秸/);use(7122,'fruit');
  follow(7122,'layStraw',/干秸/);
  await init(w.copy(),T+22*H-1000);assert(!read('pasture')?.goal?.site);
  await init(w.copy(),T+22*H);follow(7130,'nest',/旧|换下/);
  assert(w.C.give('coffeeGrounds',1));follow(7117,'mixLitter',/旧草/);
  assert(!read('garden')?.goal?.site);await init(w.copy(),T+30*H);
  follow(7117,'spreadGrounds',/黑土/);follow(7117,'mixGrounds',/渣/);
  assert(!read('garden')?.goal?.site);
  const P=w.P,D=P.FISHDEX,e=w.C.E();
  for(const b of Object.values(D.BAIT))delete e.bag[b.item];
  assert.equal(read('brook').goal.address,P.BROOK.box.pk);
  const pools=P.ANGLING.feeding();assert.equal(pools.length,3);
  e.creekPools={};
  for(const a of pools){
    const item=D.BAIT[a.bait].item;
    assert(w.C.give(item));now(t+501);
    const q=read('brook');
    assert.equal(q.goal.address,a.id);assert(q.story.includes(a.sign)&&q.title.includes(D.BAIT[a.bait].name));
    e.creekPools[a.id]={seen:{[a.target.id]:15}};now(t+501);assert(read('brook').story.includes(a.target.name));
    e.creekPools[a.id].landed=t;now(t+501);assert.notEqual(read('brook').goal.address,a.id);
    assert(w.C.give(item,-1));shore++;
  }
  return {season:month,uses:n,shore};
}
(async()=>{for(const m of [0,3,6,9])console.log(await trial(m));})().catch(e=>{console.error(e);process.exitCode=1});
