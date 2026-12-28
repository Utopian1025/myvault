// 野外首轮、回访分支、交换与跨日。时间、天气和背包均为本进程内的隔离数据。
'use strict';
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const pending={},seen=[],bag={},ITEMS={};
let e={},id,now=new Date(2026,0,1,12).getTime();
class Clock extends Date{static now(){return now}}
const P={season:()=>'autumn',isle:{dest:()=>id},journal:{note:(kind,x)=>seen.push({kind,...x})},
 econ:{ITEMS,E:()=>e,give:k=>{if(pending.full)return false;bag[k]=(bag[k]||0)+1;ITEMS[k]={name:k};return true}}};
vm.runInNewContext(fs.readFileSync(path.resolve(__dirname,'../renderer/js/fieldwork.js'),'utf8'),{window:{PP:P},Date:Clock});
const F=P.FIELDWORK,deep=require('./test-depth-craft.cjs')(F,Clock);
P.isle.dest=()=>F.chambers[id]?null:id;
const partnerId=route=>route.craft||route.to;
require('node:os').setPriority(16);
const ids=Object.keys(F.cards),seasons=['spring','summer','autumn','winter'];
let wind=.1,rain=0;
P.env={get:()=>({fx:{wind,rain}})};
P.season=()=>seasons[Math.floor(now/86400000)%4];
assert.equal(ids.length,14);
assert.equal(F.exchange('metro'),null);
let rounds=0,steps=0,options=0;
const report={};
const check=(s,step,launch)=>{
 const sites=F.pieces(id),log=[];
 let p=s;
 if(launch!=null){
  const copy=JSON.stringify(p),a=F.resolve(sites[launch],p,now,step);
  assert.equal(JSON.stringify(p),copy,id+' 试算改坏旧工位');
  if(!a.changed||a.cup)return;
  assert(a.s.care&&a.s.rev===p.rev+1);
  log.push(launch);p=a.s;
 }
 for(let j=0;j<38&&!p.done;j++){
  const n=F.guide(id,p),site=sites[n];
  assert(site,id+' 无可用地点 '+JSON.stringify(p));
  const copy=JSON.stringify(p),action=F.action(site,p,step);
  assert(action&&!action.includes('undefined'),id+' '+action);
  const r=F.resolve(site,p,now+500*j,step);
  assert.equal(JSON.stringify(p),copy,id+' 试算有副作用');
  assert(r.changed&&r.s.rev===p.rev+1,id+' '+r.text+' '+copy+' @'+n);
  assert(!r.text.includes('undefined')&&r.text,id+' 提示缺失');
  assert(r.s.a.every(x=>Number.isInteger(x)&&x>=0&&x<=5));
  assert(r.s.load>=0&&r.s.load<=3);
  if(launch!=null)assert(!r.first,id+' 重复奖励');
  p=r.s;log.push(n);
 }
 assert(p.done&&F.guide(id,p)===-1&&p.habitat&&p.round===(s.round||0)+1,id+' 不可完成 '+JSON.stringify({s,log,p}));
 if(launch!=null)assert(log.length>=2,id+' 一碰结束 '+log);
 const a=report[id]??={rounds:0,min:Infinity,max:0,stations:[]};
 if(launch!=null){a.min=Math.min(a.min,log.length);a.max=Math.max(a.max,log.length);if(!a.stations.includes(launch))a.stations.push(launch);}
 a.rounds++;rounds++;steps+=log.length;return p;
};
for(let day=0;day<24;day++){
 now+=86400000+1100000;wind=(day%5)/4;rain=day%2;
 for(id of ids){
  const partner=F.exchange(id);
  const target=partnerId(partner);
  assert(ids.includes(target)&&partner.goods&&partnerId(F.exchange(target))===id);
  if(F.chambers[target])assert(partner.to==='home'&&partner.toLabel===F.chambers[target].label);
  else assert(F.book[target]&&partner.to===target);
  const first=check(F.make(id,now,P.season(),wind),1);
  let prev=first;
  for(let loop=0;loop<4;loop++){
    const launch=F.revisit(id,prev).i;
    prev=check(prev,loop%2===0?1:-1,launch);
    if(loop>0)assert.equal(prev.round,loop+2);
  }
  for(const i of [0,1,2])for(const sign of [-1,1]){
    const q=check(first,sign,i);
    if(q)options++;
  }
 }
}
const complete=(launch,full=false)=>{
 let n=0;
 do{
  const s=F.state(id),next=launch!=null?launch:F.guide(id,s),site=F.pieces(id)[next];
  assert(site,id+' 缺少地图站点 '+JSON.stringify(s));
  if(launch==null){
   const r=deep.rooms[id];
   if(r)assert.equal(deep.D.get(r.L,r.pin).i,next);
   else assert.equal(F.list(id).filter(row=>row.current).length,1);
  }
  const commit=deep.operation(id,next,s);
  const r=F.resolve(site,s,now),raw=JSON.stringify(e);
  if(full&&r.first&&F.cards[id].gift){
    pending.full=true;
    assert(!commit().ok);
    assert.equal(JSON.stringify(e),raw,'背包满时仍扣物');
    pending.full=false;
  }
  const res=commit();
  assert(res.changed,id+' 工序未动 '+res.text);
  assert.equal(commit(),null,id+' 旧版本号重复提交');
  assert.deepEqual(F.state(id).a,r.s.a);
  e=JSON.parse(JSON.stringify(e));launch=undefined;
  if(++n>40)throw Error('循环未结束 '+id);
 }while(!F.state(id).done);
};
for(id of ids){
 complete(undefined,true);
 assert(F.exchange(id).ready);
 const at=F.state(id).habitat.since;
 assert(F.ecology(id,at+7200000).phase>F.ecology(id,at).phase,id+' 离线不变化');
}
assert.equal(seen.length,14);
for(id of ids){
 const other=partnerId(F.exchange(id)),s=F.state(id);
 assert(F.exchange(other).ready&&s.offer,id+' 没有伙伴岛来物');
 const route=F.revisit(id,s);
 assert(route.ready&&route.goods===F.exchange(other).goods);
 const old=JSON.stringify(e);
 F.action(route.site,s);F.resolve(route.site,s,now);F.list(id);
 assert.equal(JSON.stringify(e),old,id+' 看地图或抬手阶段扣货');
 complete(route.i);
 assert(F.ecology(id).imported&&F.state(id).habitat.imported);
 assert(!F.exchange(other).ready,id+' 已用的配料再次出现');
 assert(F.exchange(id).ready);
 assert.equal(seen.length,14,'同日重入重复领奖');
}
const bytes=Buffer.byteLength(JSON.stringify(e));
assert(bytes<9800,'跨岛数据占用过大 '+bytes);
now+=86400000;
for(id of ids){
 const s=F.state(id),old=s.habitat;
 assert(s.wake&&!s.done&&s.habitat&&F.guide(id,s)>=0,id+' 次日清空旧成果');
 if(['sea','antarctic','lake'].includes(id))assert(F.fishing(id));
 complete(undefined,true);
 assert.equal(F.state(id).round,3);
 assert(old.since<F.state(id).habitat.since);
}
assert.equal(seen.length,28);
// 敲到第一音和第二音后，再错敲一遍第一音。仍合拍的尾音作为新句开头。
const start=F.state('cave');
const sites=F.pieces('cave');
const a=F.resolve(sites[0],start,now).s;
const b=F.resolve(sites[F.guide('cave',a)],a,now).s;
assert.equal(b.count,2);
assert.notEqual(F.guide('cave',b),0);
const wrong=F.resolve(sites[0],b,now);
assert(!wrong.ok&&wrong.changed&&wrong.s.count===1);
assert.equal(F.guide('cave',wrong.s),F.guide('cave',a));
for(const name of ['lake','sea','antarctic']){
 const t=F.state(name).habitat.since;
 assert(F.fishingRate(name,t+3900000)<F.fishingRate(name,t));
 assert(F.fishingRate(name)<.78);
}
assert.equal(F.fishingRate('brook'),1);
assert.equal(F.fishingRate('forest'),1);
console.log(JSON.stringify({worlds:ids.length,rounds,steps,options,notes:seen.length,bytes,report}));
