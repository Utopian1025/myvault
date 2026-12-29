// 18 处户外目的地二次盘点。实际取得门和航线、站点、野生动物与鱼的网格姿态，
// 分别从新档完成一轮手艺、田间取料或垂钓。不是渲染、碰撞和完整通关测试。
// node scripts/test-field-islands.cjs OUT
'use strict';
process.env.TZ='Asia/Shanghai';
const assert=require('node:assert/strict'),path=require('node:path');
const out=process.argv[2];if(!out)throw Error('需要证据目录');
const report={islands:{},pass:false};
const write=()=>fs.writeFileSync(path.join(out,'islands.json'),JSON.stringify(report,null,2));
const {boot,hour,day}=require('./isolated-habitats.cjs');
const fs=require('node:fs'),vm=require('node:vm');
fs.mkdirSync(out,{recursive:true});
(async()=>{
const w=await boot({at:+new Date(2026,6,18,11,33),settings:{weather:'sun'}}),{P,e,S}=w,F=P.FIELDWORK;
const {P:art,context}=require('./isolated-castle.cjs')();
require('./load-landscapes.cjs')(context);
const D=P.DEST=art.DEST;
for(const key of ['BROOK','METRO3D','QUARTER','COVE','CRAFTYARDS','g3'])P[key]=art[key];
for(const name of ['townLife','routes','airways','tideway']){
 const filename=path.resolve(__dirname,'../renderer/js/'+name+'.js');
 vm.runInNewContext(fs.readFileSync(filename,'utf8'),{window:{PP:P},console,Date:class extends Date{constructor(...args){super(...(args.length?args:[w.at()]));}static now(){return w.at();}}},{filename});
}
const R=P.ROUTES,A=P.AIRWAYS,T=P.TIDEWAY,C=P.COUNTRY;
const ids=Object.keys(D.B).sort(),list=R.groups.flatMap(g=>g.ids);
const plain=v=>JSON.parse(JSON.stringify(v));
assert.equal(ids.length,18);
assert.deepEqual(plain(list.slice().sort()),plain(ids));
assert.deepEqual(plain(A.all.map(q=>q.id).filter(Boolean).sort()),plain(ids));
for(const [id,room] of Object.entries(F.chambers)){
  assert(!ids.includes(id)&&!list.includes(id)&&!A.all.some(a=>a.id===id)&&!T.stops.some(a=>a.id===id));
  assert.equal(F.sites(id).length,0);assert.equal(F.pieces(id).length,3);
  assert(room.label.includes('层'));
}
report.chambers=F.chambers;
report.depths=P.DEPTH_ECO.ids;report.stops=T.stops.map(q=>q.id);
const route=id=>{
  const raw=JSON.stringify(e),r=R.outing(id);
  assert(JSON.stringify(e)===raw,id+' 翻手册写档');
  // routes.mark 在没有材料任务时仍显示在地故事和工场的名称。
  const story=r?.story||R.stories[id][1];
  assert(r?.title&&story&&r.why&&!JSON.stringify(r).includes('undefined'),id+' 没有准确去处');
  return {title:r.title,goal:r.goal.site?.pk??r.goal.address,why:r.why,story};
};
const timed=(s)=>Object.fromEntries(['root','pool','fry','shoal','care','flowers','cover','grazer','mud'].map(k=>[k,s[k]]));
let here=null;P.isle.dest=()=>here;
const school=(id,time,phase)=>{
  const rows=D.shoals(id,time,phase,'summer'),species={};
  for(const f of rows){
    assert(Number.isFinite(f.u+f.v+f.z)&&f.z<=D.B[id].wl+.0001,id+' 鱼位无效');
    const name=f.species||f.id||f.kind;
    assert(name,id+' 未指明游鱼品种');species[name]=(species[name]||0)+1;
  }
  return {count:rows.length,species};
};
for(const id of ids){
  const F0=F.sites(id),a=A.get(id),b=D.B[id],spawn=D.spawn(id);
  const row=report.islands[id]={spawn,gate:D.gateBase(D.surfZ(id,D.GATE.u,D.GATE.v-1.5)),
    dock:a.berth,train:T.stops.some(q=>q.id===id),waterline:b.wl,cluster:P.TOWNLIFE.district(id)?.pk??null,
    route:route(id),fields:F0.map(q=>q.nm),country:C.sites(id).map(q=>q.nm),
    wildlife:D.wildPositions(id).map(q=>q.species),name:a.ensign,before:timed(S[id])};
  assert(row.dock&&Number.isFinite(row.gate+spawn.u+spawn.v),id+' 门或泊位失效');
  const banks=P.ANGLING.bankList(id);
  row.kind=P.ANGLING.kindOf(id)||null;row.water=[];
  if(b.wl!=null){
    assert(banks.length&&row.kind,id+' 有水无岸');
    for(const bank of banks){
      const [u,v]=bank.aim,cast={scene:id,kind:row.kind,u,v,firstPerson:true,letGo:true};
      const q=P.FISHERY.place(id,cast),line=P.ANGLING.start(cast,null,1000);
      const landing={name:bank.name,u,v,depth:q.depth,closed:q.closed,roll:line?.sp?.id||null,length:line?.body?.cm??null};
      row.water.push(landing);
      assert(!q.closed&&q.depth>=.4,id+' 浮漂不在有效水中');
      if(line)assert(landing.length<=P.FISHERY.room(q,line.sp)+.0001,id+' 鱼身尺寸超过水深');
    }
    row.noon=school(id,15.5,'day');row.night=school(id,15.5,'night');
  }else assert.equal(banks.length,0,id+' 没有水面的三维地点仍有钓位');
  write();
}
w.advance(36*hour);
for(const id of ids){
  const row=report.islands[id];
  row.idle=timed(S[id]);
  assert.notDeepEqual(row.before,row.idle,id+' 空闲时停止');
}
const work=(id,i)=>{
  const s=F.state(id),site=F.sites(id)[i],r=F.use(site,s.rev,null,1,F.ecology(id));
  assert(r?.changed,id+' '+site?.nm+' '+r?.text);
  assert.equal(F.use(site,s.rev),null,id+' 旧材料可重复结算');
  return {i,site:site.nm,text:r.text,first:!!r.first,done:!!r.finished};
};
for(const id of ids){
  const row=report.islands[id];here=id;w.G.isle=true;
  if(row.fields.length){
    row.work=[];
    for(let j=0;j<28;j++){
      const r=work(id,F.guide(id));row.work.push(r);
      if(r.done)break;
    }
    assert(row.work.at(-1)?.done);
    row.revision=F.state(id).rev;
    row.exchange=F.exchange(id);
    assert(row.exchange.to==='home'||ids.includes(row.exchange.to));
    row.after=route(id);
  }else if(row.country.length){
    const site=C.suggest(id),job=C.action(site);
    let seed;
    if(job.verb==='sow'){
      const keys=Object.keys(P.econ.ITEMS).filter(k=>P.econ.ITEMS[k].kind==='seed'&&P.econ.CROPS[P.econ.ITEMS[k].crop]);
      seed=keys.find(k=>P.econ.has(k));
      if(!seed){seed=keys[0];P.econ.give(seed,1);row.fixtureSeed=seed;}
    }
    row.act={site:site.nm,verb:job.verb,seed};
    assert(C.perform(id,site,job.verb,seed),id+' 首项无法操作 '+JSON.stringify(row.act));
    row.after=route(id);
  }else if(id==='brook'){
    const spot=row.water.find(q=>q.roll);
    const f=P.ANGLING.start({scene:id,kind:row.kind,u:spot.u,v:spot.v,firstPerson:true,letGo:true},null,1000);
    let n=0;
    while(f.ph!=='bite'&&n++<15)P.ANGLING.tick(f,({fly:f.t0+600,wait:f.come,come:f.arrive,nibble:f.probe})[f.ph]+1);
    assert.equal(f.ph,'bite');
    const before=S[id].freed,fish=P.ANGLING.reel(f,null,f.biteEnd-22);
    assert(fish&&before+1===S[id].freed);row.cast={id:f.sp.id,receipt:f.receipt};
    assert.equal(P.ANGLING.reel(f,null,f.biteEnd-12),null);
    row.after=route(id);
  }else assert.equal(id,'metro');
  write();
}
here=null;
const raw=w.copy(),later=await boot({raw,at:w.at()+24*hour});
for(const [id,row] of Object.entries(report.islands)){
  if(row.revision){
    const s=later.P.FIELDWORK.state(id);
    assert.equal(s.rev,row.revision);assert(s.wake&&s.habitat);
    row.nextSite=later.P.FIELDWORK.sites(id)[later.P.FIELDWORK.guide(id,s)].nm;
  }
  row.day2=timed(later.S[id]);
  assert(Number.isFinite(row.day2.pool));
  console.log(id,row.fields.length,row.country.length,row.water.length,row.noon?.count||0,row.night?.count||0,row.route.title, row.work?.length||row.act?.verb||row.cast?.id||'仅核图');
}
report.balance=P.WATERSHED.balance(later.b);
assert(Object.values(report.balance).every(x=>Math.abs(x)<1e-6));
report.pass=true;
})().catch(e=>{console.error(e);report.error=e.stack;process.exitCode=1;}).finally(write);
