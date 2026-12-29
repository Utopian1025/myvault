// node scripts/test-field-margins.cjs OUT [--before]
// 只使用正式隔离存读档、天气、城镇时钟、流域与手艺。--before 用于复现旧版分支合流，不能当验收通过。
'use strict';
process.env.TZ='Asia/Shanghai';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {boot,hour,day}=require('./isolated-habitats.cjs');
const {audit}=require('./test-watershed.cjs');
const [out]=process.argv.slice(2);
const before=process.argv.includes('--before'),report={before,branches:{},success:false};
if(!out)throw Error('需要输出目录');
fs.mkdirSync(out,{recursive:true});
const save=()=>fs.writeFileSync(path.join(out,'margins.json'),JSON.stringify(report,null,2));
const {check,metric}=audit();report.audit=metric;
const ids=['lake','sea','savanna','jungle'],sea=id=>id==='lake'||id==='sea';
const start=+new Date(2026,6,18,11,33);
const almost=(a,b,label,tol=2e-8)=>assert(Number.isFinite(a+b)&&Math.abs(a-b)<tol,label+' '+a+' ≠ '+b);
const state=w=>({record:w.e.fieldwork,watershed:w.b,bag:w.e.bag});
async function setup(options){
  const w=await boot({at:start,settings:{weather:'sun'},...options}),{P,b}=w;
  const F=w.F=P.FIELDWORK;P.isle.dest=()=>w.here;
  w.act=(id,i)=>{
    w.here=id;
    const s=F.state(id),site=F.sites(id)[i],clock=w.at(),prior=JSON.stringify(state(w));
    const conditions=F.ecology(id),plan=F.resolve(site,s,clock,1,conditions),text=F.action(site,s);
    assert(text&&!text.includes('undefined'),id+' 提示缺失');
    F.revisit(id,s);F.list(id);F.fishingRate(id);F.exchange(id);
    assert.equal(JSON.stringify(state(w)),prior,'查看地图或预演更改存档');
    const apply=()=>F.use(site,s.rev,null,1,conditions);
    const r=apply();
    assert(r&&r.changed&&r.s.rev===plan.s.rev,id+' '+i+' '+r?.text);
    const after=JSON.stringify(state(w));
    assert.equal(apply(),null,id+' 可重复交接');
    assert.equal(JSON.stringify(state(w)),after,'同一步重提扣料');
    check(P,b);return r;
  };
  w.finish=(id,choice=0)=>{
    for(let j=0;j<32;j++){
      const s=F.state(id);
      let i=F.guide(id,s);
      if(choice){
        if(!j)i=sea(id)?3-choice:0;
        if(j===1&&!sea(id))i=choice;
      }
      const r=w.act(id,i);
      if(r.finished)return r;
    }
    throw Error('未结束 '+id);
  };
  return w;
}
const stats=(w,id)=>{
  const s=w.S[id],number=x=>+x.toFixed(8);
  const fields=['care','root','aquifer','pool','air','weeds','fry','shoal','roe','mud','flowers','green','visits','fruit','run','plume','spooked'];
  const result=Object.fromEntries(fields.filter(k=>Number.isFinite(s[k])).map(k=>[k,number(s[k])]));
  result.scene=w.F.ecology(id).margin||null;return result;
};
async function compare(){
  for(const id of ids){
    const a=await setup(),b=await setup();
    const row=report.branches[id]={};
    for(const w of [a,b]){
      w.finish(id);w.advance(1*hour);
    }
    assert.deepEqual(structuredClone(a.S[id]),structuredClone(b.S[id]));
    const old=JSON.stringify(a.S[id]);
    const L=a.finish(id,1),R=b.finish(id,2);
    assert.equal(L.s.form,1);assert.equal(R.s.form,2);
    assert(!L.first&&!R.first);
    row.sameAsFirst=old===JSON.stringify(a.S[id]);
    row.choices=[L.text,R.text];row.start=[stats(a,id),stats(b,id)];
    for(let dayIndex=1;dayIndex<=7;dayIndex++){
      for(const w of [a,b]){w.advance(day);check(w.P,w.b);}
      if(dayIndex===1)row.next=[stats(a,id),stats(b,id)];
    }
    row.after=[stats(a,id),stats(b,id)];
    row.sameWorld=JSON.stringify(a.b)===JSON.stringify(b.b);
    console.log(id,'首作后相同',row.sameAsFirst,'七日后相同',row.sameWorld);
    assert.equal(row.sameWorld,before,'各自的水况、泥沙、植被和动物没有真正分流 '+id);
    if(!before)assert.notDeepEqual(row.next[0],row.next[1],id+' 次日合流');
    save();
  }
}
function contrast(id,row){
  const L=row.next[0],R=row.next[1],a=L.scene,b=R.scene;
  assert(a.levels[1]>b.levels[1]&&b.levels[2]>a.levels[2],id+' 水路没有分开');
  if(sea(id)){
    assert(a.count[1]>b.count[1]&&b.count[2]>a.count[2],id+' 幼鱼分布没有跟随水路');
    assert(L.weeds>R.weeds&&L.mud<R.mud,id+' 迎流面没有多养草、留住悬泥');
    const [l,r]=row.after;
    assert(r.fry>l.fry&&r.scene.levels[2]>l.scene.levels[1],id+' 暴雨后背浪面没有护卵');
  }else{
    assert(L.root<R.root&&L.pool>R.pool,id+' 渗入根系的水没有离开水面');
    assert(a.flow[1]>b.flow[1]&&b.flow[2]>a.flow[2],id+' 方向选错');
  }
}
const copy=o=>JSON.parse(JSON.stringify(o));
const same=(a,b,why)=>assert(JSON.stringify(a)===JSON.stringify(b),why);
async function continuity(){
  const w=await setup(),{P,S,F}=w;
  for(const id of ids)w.finish(id);
  for(const id of ids){
    const prev=copy(S[id]);
    const r=w.finish(id,1);
    assert.equal(r.first,false);
    assert.equal(r.s.imported,true,id+' 没用上对岸材料');
    assert.equal(S[id].margin.bound,true);
    almost(prev.care,S[id].care,id+' 同日重复加照料');
  }
  // 在仍有货物可送时反复打开图册，不代替玩家结算。对照两个方向的水路重新选择。
  for(const id of ids){
    const old=copy(S[id]),bag=copy(w.e.bag);
    const r=w.finish(id,2);
    same(bag,w.e.bag,id+' 同日重复给礼');
    for(const key of Object.keys(old))if(key!=='margin')same(old[key],S[id][key],id+' 改道直接改变水量 '+key);
    assert.equal(S[id].margin.form,2);
    almost(old.margin.left,S[id].margin.left,id+' 一改道就抹掉旧根');
    const received=r.s.received;
    const again=w.finish(id,2);
    assert(!again.s.imported&&again.s.received===received,id+' 重复使用同一捆材料');
    for(let i=0;i<3;i++)w.finish(id,i%2+1);
    for(const key of ['care','pool','fry','root','shoal','air','mud','roe','weeds'])almost(old[key],S[id][key],id+' 可刷 '+key);
    same(bag,w.e.bag,id+' 反复改道可刷行囊');
  }
  const id='jungle';
  w.act(id,0);
  const mid=w.act(id,2);
  assert(!mid.finished&&mid.s.care&&mid.s.targets);
  const raw=w.copy(),at=w.at(),restart=await setup({raw,at});
  for(const name of ids){
    same(w.F.state(name),restart.F.state(name),'半成品丢失 '+name);
    same(w.S[name],restart.S[name],'读档跳动 '+name);
  }
  const off=await setup({raw,at:at+day*2}),ticks=await setup({raw,at});
  for(let i=0;i<192;i++)ticks.advance(hour/4);
  for(const name of ids){
    same(ticks.F.state(name),off.F.state(name),'离线改工位 '+name);
    same(ticks.S[name],off.S[name],'离线与常驻两日不同 '+name);
    assert.notEqual(off.S[name].margin.left,w.S[name].margin.left,name+' 离开后停滞');
  }
  // 开斗时才真正改流，未完成的方向不应在休眠中被替玩家选中。
  assert.equal(off.F.state(id).rev,mid.s.rev);
  const done=off.finish(id);assert.equal(done.s.form,2);
  assert.equal(off.S[id].margin.form,2);
  const now=off.copy(),again=await setup({raw:now,at:off.at()});
  for(const name of ids)same(again.S[name].margin,off.S[name].margin,name+' 二次存读水路改变');
  for(const world of [w,restart,off,again,ticks])check(world.P,world.b);
  report.archive={bytes:now.length,slots:192,received:ids.map(j=>off.F.state(j).received),day2:ids.map(j=>stats(off,j))};
}
function readRates(w,id){
  const {P,F}=w,kind=P.ANGLING.kindOf(id);
  const [u,v]=P.ANGLING.bankList(id)[1].aim,[x,y]=id==='lake'?[22,19.15]:P.ANGLING.bankList(id)[0].aim;
  const {wu,wv}=F.sites(id)[2];
  const record={};
  for(const [name,point] of Object.entries({desk:{desktop:true,u,v,poolFloor:{id:1,edge:true,area:192,volume:462,top:5,depth:3.7}},
    unspecified:{},edge:{u,v},open:{u:x,v:y},nursery:{u:wu,v:wv}})){
    const cast={...point,scene:id,kind};
    const f=P.ANGLING.start(cast,null,1000),rate=F.fishingRate(id,w.at(),undefined,cast);
    assert(f&&f.sp,id+' '+name+' 竿线未抵达');
    const {sp,come}=f,[lo,hi]=P.FISHDEX.BITE[sp.id]||[4,10];
    // 独立档 Math.random 固定在 .375。用物种、个体与鱼况还原等候倍率，而非只测 helper。
    const rest=(lo+(hi-lo)*.375)*810*P.BIOME.fishing(id,sp).wait;
    almost((come-1600)/rest,rate,id+' '+name+' 未接入实际咬钩时间');
    assert(rate>=.6&&rate<=1);
    record[name]={u:point.u,v:point.v,cm:f.body.cm,species:sp.id,wait:come-1600,rate};
  }
  almost(record.desk.rate,record.unspecified.rate,id+' 桌面误用像素');
  almost(record.open.rate,1,id+' 远处获得近岸加速');
  almost(record.nursery.rate,1,id+' 鱼巢中心错误吸引钓鱼');
  assert(record.edge.rate<record.desk.rate&&record.desk.rate<1,id+' 鱼道外缘无差别');
  return record;
}
async function angles(){
  const {P:art,context}=require('./isolated-castle.cjs')();
  require('./load-landscapes.cjs')(context);
  report.angling={};
  for(const id of ['lake','sea']){
    const w=await setup(),{P,S,F}=w;
    P.DEST=art.DEST;
    w.finish(id);w.finish(id,2);w.advance(day);
    const casts=readRates(w,id);
    const reread=await setup({raw:w.copy(),at:w.at()});
    reread.P.DEST=art.DEST;
    same(casts,readRates(reread,id),id+' 重开后鱼道倍率或咬钩改变');
    const fish=casts.edge.species,old=copy(S[id]);
    w.catch(id,fish,true);
    assert.equal(S[id].freed,old.freed+1);
    almost(old.shoal,S[id].shoal,id+' 放流扣取');
    const got=w.catch(id,fish,false);
    assert(['kept','refuge'].includes(got.line.receipt?.status)||S[id].kept>old.kept||S[id].freed>old.freed+1);
    check(P,w.b);
    const {aim}=P.ANGLING.bankList(id)[1],q={u:aim[0],v:aim[1]};
    const saving=w.copy();
    const stress={};
    for(const reason of ['shoal','fry','pool','air']){
      const world=await setup({raw:saving,at:w.at()});
      const s=world.S[id],loss=s[reason];
      if(reason==='air')s.air=.035;
      else{s[reason]=0;s[reason==='pool'?'aquifer':'siltFood']+=loss;}
      const live=world.F.ecology(id).margin;
      almost(world.F.fishingRate(id,w.at(),undefined,q),1,id+' '+reason+' 见底仍加速');
      if(reason!=='shoal')assert.equal(live.count[1]+live.count[2]+live.basket,0);
      check(world.P,world.b);
      world.advance(day*3);check(world.P,world.b);
      stress[reason]={before:loss,after:s[reason],schools:world.F.ecology(id).margin.count};
      if(reason!=='shoal')assert(s[reason]>.094,id+' '+reason+' 不能恢复');
    }
    report.angling[id]={casts,fish,stress};
  }
}
async function scarce(){
  const w=await setup(),id='lake',s=w.S[id],F=w.F;
  const drop=s.fry;s.fry=0;s.siltFood+=drop;
  const old=s.siltFood;
  for(let n=0;n<4;n++)w.act(id,F.guide(id));
  assert.equal(F.guide(id),0);
  const l=w.act(id,0),before=w.copy();
  assert(l.s.reedOnly&&l.s.load===1&&l.text.includes('余苗'),l.text);
  const again=F.use(F.sites(id)[0],F.state(id).rev);
  assert(!again.changed&&again.blocked,'重拿覆盖余苗分支');
  almost(s.fry,0,'余苗动手凭空增加');
  almost(s.siltFood,old,'编巢消耗塘泥');
  const back=await setup({raw:before,at:w.at()+day});
  const saved=back.F.state(id);
  assert(saved.reedOnly&&saved.load===1&&saved.rev===l.s.rev,'换天后物件改变');
  const r=back.act(id,back.F.guide(id));
  assert.equal(r.s.load,0);
  const done=back.finish(id);
  assert(done.text.includes('新巢')&&done.finished&&!done.s.reedOnly&&!done.s.reserve,done.text);
  const margin=back.F.ecology(id).margin;
  assert(!margin.basket&&margin.count[1]+margin.count[2]<=margin.capacity);
  const retry=back.finish(id,2);
  assert(retry.text.includes('新巢')&&!retry.first,retry.text);
  const tallies=[];
  for(let i=0;i<12;i++){
    back.advance(day);
    const a=back.F.ecology(id).margin;
    tallies.push([a.basket,a.count[1],a.count[2]]);
    assert(a.basket+a.count[1]+a.count[2]<=a.capacity);
  }
  assert(tallies.some(r=>r[0]===3),'恢复后仍只能编巢');
  const live=back.finish(id,1);
  assert(!live.s.reedOnly&&live.text.includes('鱼群'),live.text);
  check(back.P,back.b);
  // 低水压不允许手空演出、领取材料、换位开新一轮、跨越干旱时间。雨后回到同一张图。
  const land=back.S.savanna;
  land.aquifer+=land.pool;land.pool=0;
  const dry=back.F.sites('savanna')[0];
  back.here='savanna';
  const a=back.F.state('savanna'),prior=copy(state(back));
  const hold=back.F.use(dry,a.rev,null,1);
  assert(hold.blocked&&!hold.changed&&hold.text.includes('雨')&&back.F.action(dry).includes('雨'));
  same(prior,state(back),'水窖无水却能汲水');
  let recovery=0;
  while(back.F.ecology('savanna').margin.storage<.1&&recovery<18){
    back.advance(day);check(back.P,back.b);recovery++;
  }
  assert(recovery<18);
  const fill=back.finish('savanna');
  assert(fill.first&&fill.finished);
  report.reserve={new:done.text,repeat:retry.text,after:live.text,days:tallies,dry:hold.text,wetOn:recovery};
}
async function main(){
  await compare();
  if(!before){
    for(const id of ids)contrast(id,report.branches[id]);
    await continuity();await angles();
    await scarce();
    // LONG
    report.success=true;
  }
  console.log('世界截面',report.audit);
}
main().catch(e=>{console.error(e);report.error=e.stack;process.exitCode=1;}).finally(save);
