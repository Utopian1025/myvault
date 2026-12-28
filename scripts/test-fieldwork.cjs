// 纯规则、持久性与重复结算。地形和第一人称需另跑 routes 与 play。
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
let moves=0,total=0,physical=0;
const labels=new Set(),all=Object.keys(F.cards),active=new Set();
assert.equal(all.length,14);
assert.equal(F.state('metro'),null);
assert(!Object.hasOwn(e,'fieldwork'));
for(let day=0;day<64;day++){
 now+=86400000;
 for(id of all){
  const arr=F.pieces(id);assert.equal(arr.length,3);
  let state=F.make(id,now,['spring','summer','autumn','winter'][day%4],day%13/12);
  const old=JSON.stringify(state);
  for(const site of arr){
    if(site.craft){assert.deepEqual(F.byPk(id,site.pk),undefined);assert(!F.via(site));}
    else{assert.equal(F.byPk(id,site.pk),site);assert.ok(F.via(site));}
    assert(F.action(site,state));assert(F.resolve(site,state,now).text);assert(!F.via({...site}));
    labels.add(site.nm);assert.equal(JSON.stringify(state),old);
  }
  const trace=[];
  while(!state.done){
    const n=F.guide(id,state),site=arr[n];
    assert(site&&trace.length<25,id+' '+trace+' '+JSON.stringify(state));
    active.add(id+site.i);trace.push(n);
    const label=F.action(site,state);assert.ok(label&&!label.includes('undefined'),label);
    const r=F.resolve(site,state,now+trace.length*500);
    assert.ok(r.changed&&r.s.rev===state.rev+1,id+' '+trace+' '+JSON.stringify(state)+' '+r.text);
    assert.equal(!!r.first,!!r.s.done);
    state=JSON.parse(JSON.stringify(r.s));moves++;
  }
  for(const site of arr){
    assert.ok(F.action(site,state));
    assert(!F.resolve(site,state,now+30000).first);
  }
  assert.equal(F.guide(id,state),-1);total++;
 }
}
assert.equal(labels.size,42);assert.equal(active.size,42);
assert.equal(seen.length,0);assert(!e.fieldwork);
for(id of all){
 let r=null;const start=seen.length;
 for(let n=0;n<25&&!r?.s.done;n++){
  const s=F.state(id),site=F.pieces(id)[F.guide(id,s)],commit=deep.operation(id,site.i,s);
  const other=id==='forest'?'jungle':'forest';
  assert.equal(F.use(F.sites(other)[0],s.rev),null);
  if(F.cards[id].gift&&F.resolve(site,s,now).first){
    pending.full=true;
    assert(!commit().ok);assert.equal(F.state(id).rev,s.rev);pending.full=false;
  }
  r=commit();
  assert(r.changed);
  assert.equal(commit(),null);e=JSON.parse(JSON.stringify(e));physical++;
 }
 assert(r.first);assert.equal(seen.length,start+1);
 const s=F.state(id);
 assert.equal(s.done,now);
 if(id==='snow'){
   const pet={n:{thirst:47}},stove=F.sites(id)[2];
   for(let n=0;n<3;n++){
     const rev=F.state(id).rev,rc=F.use(stove,rev,pet);
     assert(rc.cup);assert.equal(rc.s.pours,2-n);
     assert.equal(F.use(stove,rev,pet),null);
   }
   assert.equal(pet.n.thirst,95);assert(!F.use(stove,F.state(id).rev,pet).changed);
   assert.equal(pet.n.thirst,95);assert.equal(seen.length,start+1);
 }
 const q=F.resolve(F.pieces(id)[0],s,now);assert(!q.first);
 const t=F.state(id,now+86400000);assert.equal(t.award,s.award);assert(!t.done);
 assert.equal(F.fishing(id),['lake','sea','antarctic'].includes(id));
}
assert.equal(Object.values(bag).reduce((x,y)=>x+y,0),13);
console.log(JSON.stringify({stories:all.length,spots:labels.size,moves,total,physical,memories:seen.length,bytes:Buffer.byteLength(JSON.stringify(e))}));
