// node scripts/test-creel.cjs <独立证据目录> [--terrain]。正式存档、库存与水体，无用户数据。
'use strict';
process.env.TZ='Asia/Shanghai';
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const {boot,day}=require('./isolated-habitats.cjs');
const opts=process.argv.slice(2),output=opts.find(s=>!s.startsWith('--'));
const terrain=opts.includes('--terrain')&&require('./survey-fisheries.cjs').ground();
const log={world:!!terrain,catches:[],returns:[],rejected:[],worstMassError:0};
if(output)fs.mkdirSync(output,{recursive:true});
function check(a){
  for(const [k,n] of Object.entries(a.P.WATERSHED.balance(a.b))){
    assert(Math.abs(n)<1e-6,'水账、泥沙或养分不守恒 '+k+' '+n);
    log.worstMassError=Math.max(log.worstMassError,Math.abs(n));
  }
}
const open=async opt=>{
  const a=await boot(opt);
  if(terrain)Object.assign(a.P,{DEST:terrain.DEST,CITY:terrain.CITY});
  return a;
};
const reload=a=>open({raw:a.copy(),at:a.at()});
const stats=(a,site,id)=>{
  const {e,P,S}=a,s=S[site];
  return {site,id,water:s.shoal,angle:a.b.nutrients.angler,kept:s.kept,freed:s.freed,moved:s.rehomed||0,
    n:e.dex?.[id]?.n||0,fresh:e.bag?.fish_fresh||0,bait:e.bag?.bait_minnow||0,tank:[...e.tank||[]],
    home:P.ECO.fishPop(id),wallet:e.fish,spooked:s.spooked?.[id]||0,missing:s.species?.[id]||0};
};
function cast(a,id,site,cm,action={},location={}){
  const {P}=a,A=P.ANGLING,k=A.kindOf(site);
  const body={id,cm,vr:null},sp=P.FISHDEX.BY[id],f={kind:k,scene:site,body,sp,ph:'bite',firstPerson:true,t0:0,biteEnd:1000,...location,...action};
  assert(P.FISHDEX.lives(sp,k)&&P.FISHDEX.available(sp,f),'水域不适合 '+site+' '+id);
  const before=stats(a,site,id),fish=A.reel(f,null,500),after=stats(a,site,id);
  assert(fish&&f.receipt&&fish._size===cm&&f.receipt.size===cm&&!A.reel(f,null,501),'结算或重复领取');
  const receipt=f.receipt.reward;
  assert.equal(after.n,before.n+1);
  const delta=[after.fresh-before.fresh,after.bait-before.bait,after.tank.length-before.tank.length];
  const mass=before.water-after.water;
  assert(Math.abs(after.angle-before.angle-mass)<1e-7);
  if(fish.release){
    assert.deepEqual(delta,[0,0,0]);assert.equal(mass,0);assert.equal(after.freed,before.freed+1);
    assert(!/鲜鱼|活麦穗鱼|放进图鉴/.test(receipt)&&/已放流/.test(receipt),receipt);
  }else{
    const expected=sp.eff==='tank'?[0,0,1]:id==='minnow'?[0,1,0]:[1,0,0];
    assert.deepEqual(delta,expected);assert(mass>0&&after.kept===before.kept+1);
    assert.deepEqual([+receipt.includes('鲜鱼'),+receipt.includes('活麦穗鱼'),+receipt.includes('放进图鉴')],expected,receipt);
  }
  log.catches.push({id,site,cm,delta,receipt,mass,desktop:!!f.desktop});
  check(a);
  return {fish,before,after,receipt,mass};
}
const tail=a=>JSON.stringify([a.e.tank,a.e.tankOrigins,a.e.dex,a.e.bag,a.b,a.e.fish,a.e.eco.fish]);
function reject(a,i,r,hint){
  const before=tail(a),result=a.P.BIOME.releaseKeeper(i,r);
  assert(typeof result==='string',hint);assert.equal(tail(a),before,hint);
  log.rejected.push({hint,result});
}
function release(a,i){
  const {e,P}=a,r=e.tankOrigins[i],site=r.site,id=r.id;
  const before=stats(a,site,id),mass=.042+.000195*r.cm**1.76;
  const bins=JSON.stringify([e.bag,e.dex]),w=P.BIOME.releaseKeeper(i,r);
  assert.equal(w,true,'未送回 '+site+' '+id+' '+w);
  const after=stats(a,site,id);
  assert.equal(after.tank.length,before.tank.length-1);
  assert(Math.abs(after.water-before.water-mass)<1e-8&&Math.abs(before.angle-after.angle-mass)<1e-8);
  assert.equal(before.wallet,after.wallet);assert.equal(before.kept,after.kept);assert.equal(before.freed,after.freed);
  assert.equal(after.moved,before.moved+1);assert.equal(after.n,before.n);
  assert.equal(after.spooked,before.spooked);assert.equal(after.missing,Math.max(0,before.missing-1));
  assert.equal(after.home-before.home,site==='home'?r.homeDebit:0);
  assert.equal(bins,JSON.stringify([e.bag,e.dex]));
  log.returns.push({id,site,mass,seq:r.seq,pool:r.pool,cm:r.cm,where:[r.u,r.v]});
  reject(a,i,r,'连续点按不动下一尾');
  check(a);
}
(async()=>{
  const home=terrain?{u:23.593,v:4.438}:{};
  const desert=terrain?{u:15.05,v:18.19}:{};
  // 桌面池以当前像素对应水深和同一连通区记录。实景点击另外由 test-desktop-interactions.cjs 验。
  const desk={u:14.2,v:15.4,desktop:true,poolFloor:{id:7,depth:1.42,top:2.7,area:57,volume:63,edge:false}};
  let a=await open();
  cast(a,'minnow','forest',6,{},desk);
  cast(a,'minnow','jungle',6,{letGo:true});
  cast(a,'crucian','lake',13);
  cast(a,'medaka','forest',3,{letGo:true},desk);
  cast(a,'medaka','home',4,{},home);
  cast(a,'goldfish','home',8,{},home);
  cast(a,'medaka','desert',3,{},desert);
  cast(a,'medaka','forest',4,{},desk);
  cast(a,'medaka','jungle',4);
  cast(a,'medaka','lake',3);
  const basket=JSON.stringify([a.e.tank,a.e.tankOrigins]);
  assert.equal(a.e.tank.length,6);
  assert.equal(a.e.tankOrigins[3].pool,'desk7');
  assert.equal(a.S.forest.pools.desk7,2);
  const full=cast(a,'medaka','savanna',3);
  assert(full.fish.release&&full.receipt.includes('鱼缸已满'));
  assert.equal(JSON.stringify([a.e.tank,a.e.tankOrigins]),basket);
  const old=a.e.tankOrigins[0];
  a=await reload(a);
  assert.equal(JSON.stringify([a.e.tank,a.e.tankOrigins]),basket);
  reject(a,0,old,'旧存档令牌');
  const first=a.e.tankOrigins[0],where=first.site,s=a.S[where];
  reject(a,1,first,'同种不同尾');
  const oxy=s.air;s.air=.03;reject(a,0,first,'缺氧');s.air=oxy;
  const level=s.pool;s.pool=.013;reject(a,0,first,'枯水');s.pool=level;
  const cover=s.shelter;s.shelter=.18;reject(a,0,first,'水域已满');s.shelter=cover;
  const seed=s.seed;s.seed=seed+1;reject(a,0,first,'水体已更换');s.seed=seed;
  const h=first.kind;first.kind='sea';reject(a,0,first,'淡水不可转投海');first.kind=h;
  const pool=a.e.tankOrigins[3];pool.pool='desk8';reject(a,3,pool,'不能跨池');pool.pool='desk7';
  for(const i of [3,2,0,2,0,0])release(a,i);
  assert.equal(a.S.forest.pools.desk7,1,'送回青鳉不能恢复之前的活麦穗鱼');
  a=await reload(a);assert.equal(a.e.tank.length,0);
  const back=cast(a,'medaka','savanna',4);
  assert(!back.fish.release);
  a.advance(2*day);check(a);
  a=await reload(a);release(a,0);
  // 旧版本没有逐尾出生地点。来历不能由同种鱼最近去过的水域反推。
  const legacy=await open();
  legacy.e.tank=['medaka','goldfish'];legacy.e.tankOrigins=undefined;
  cast(legacy,'medaka','home',4,{},home);
  const older=await reload(legacy);
  assert.equal(older.e.tankOrigins[0],null);assert.equal(older.e.tankOrigins[1],null);
  reject(older,0,null,'旧鱼无来源');
  release(older,2);assert.deepEqual([...older.e.tank],['medaka','goldfish']);
  const fullBag=await open();fullBag.e.bag.bait_minnow=Number.MAX_SAFE_INTEGER;
  const exact=cast(fullBag,'minnow','forest',5,{},desk);
  assert(exact.receipt.includes('背包已满'));
  log.passed=true;
  console.log('PASS',log.catches.length,'竿',log.returns.length,'归还',log.rejected.length,'拒绝',log.worstMassError);
})().catch(e=>{log.error=e.stack;console.error(e);process.exitCode=1;}).finally(()=>{
  if(output)fs.writeFileSync(path.join(output,'creel.json'),JSON.stringify(log,null,2)+'\n');
});
