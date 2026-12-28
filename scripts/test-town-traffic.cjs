// 单独的内存存档。在一个完整昼夜中按站位、工班、上下班路程复查居民。
// 另用 test-vellora-craft 实际穿门按键和交易，用 test-cove-walk 验证路面。
'use strict';
const assert=require('node:assert/strict');
process.env.TZ='Asia/Shanghai';
const {P,load,context}=require('./isolated-castle.cjs')();
require('./load-landscapes.cjs')(context);
let now=+new Date(2026,6,18,0,0);
class Clock extends Date{
  constructor(...a){super(...(a.length?a:[now]));}
  static now(){return now;}
}
context.Date=Clock;
Object.assign(P,{SCENES:{},holiday:()=>null,mainPet:()=>null,save:{soon(){}},isle:{dest:()=>'metro'},ui:{toast(){}}});
Object.assign(P.U,{uid:()=>String(now),rand:(a,b)=>(a+b)/2,pick:a=>a[0]});
Object.assign(P.G,{isle:true,save:{settings:{}},items:[]});
for(const name of ['env','econ','fishdex','angling','craft','civ','life','coffee','country','metroGoods','portEconomy','metro','townLife','coveRooms'])load('js/'+name);
const {TOWNLIFE:L,METRO:M,QUARTER:Q,COVE:C,CRAFTYARDS:Y,DEST:D}=P,E=M.ecology;
const econ=P.econ.E();econ.bag={};econ.fish=0;
const m=M.tick(),dests=['metro',...L.posts.map(p=>p.world)],t0=now;
assert.equal(L.list.length,18);
const beds=Q.homes.flatMap(s=>Array.from(s.household,p=>p.id));
assert.equal(new Set(beds).size,27);
assert.equal(Q.homes.reduce((n,h)=>n+h.beds.length,0),27);
const report={people:beds.length,stops:0,workers:L.list.length,states:0,clock:0,arrivals:0,triangles:{},renders:0,errors:[]};
const issues=report.errors;
const seen=new Set(),start=new Map(),finish=new Map(),duty=new Set();
function clockCheck(sec){
  now=t0+Math.round(sec*1000);
  const slot=Math.floor(now/M.STEP);
  if(slot>m.slot)M.advance(now,true);
  const current=new Set();
  for(const dest of dests){
    const active=L.actors(dest,sec,now,null,m,[]);
    report.clock++;
    for(const a of active){
      const p=L.byId[a.id];
      assert(!current.has(p.id),'居民两地重复 '+p.id+' '+sec+' '+dest);
      assert(Number.isFinite(a.u+a.v+a.z+a.yaw));
      assert(Math.abs(D.walkZ(dest,a.u,a.v)-a.z)<.003);
      if(!a.walking){
        assert.equal(dest,p.world);
        assert(sec>=p.start*3600&&sec<p.end*3600);
        duty.add(p.id);
      }
      current.add(p.id);seen.add(a.id);report.states++;
    }
  }
  for(const p of L.list){
    if(sec>=p.start*3600&&sec<p.end*3600&&!E.worker(m,p.id).paused)
      assert(current.has(p.id),'当班不在岗 '+p.id+' '+sec);
  }
}
for(const p of L.list){
  const r=L.trail(p);
  assert(r.total>0&&r.steps.length&&r.total<106);
  const early=p.start*3600,late=p.end*3600;
  const morning=L.commute(p,p.world,early-.083);
  const leaving=L.commute(p,p.world,late+.066);
  const stop=L.point(p);
  for(const person of [morning,leaving]){
    assert(person);
    const gap=Math.hypot(person.u-stop.u,person.v-stop.v);
    if(gap>.18)issues.push([p.id,'换班跳位',gap]);
  }
  report.arrivals+=2;
  const a=L.atStep(p,r,0,false),b=L.atStep(p,r,r.total,true);
  assert(Math.hypot(a.u-b.u,a.v-b.v)<.023);
}
const times=new Set(Array.from({length:1440},(_,i)=>i*60));
for(const p of L.list)for(const t of [p.start,p.end])for(const a of [-.547,-.125,0,.408])times.add(t*3600+a);
for(let h=3;h<=22;h++)for(let j=-102;j<=102;j+=3)times.add(h*3600+j);
for(const t of Array.from(times).sort((a,b)=>a-b))clockCheck(t);
assert.equal(duty.size,18);assert.equal(seen.size,18);
function testPosts(b){
  for(const p of [...L.posts,...L.quays]){
    assert(L.find(p.pk,p.world)===p);
    assert(Math.hypot(p.u-p.stand[0],p.v-p.stand[1])<3.95,'工作台超出按 E 的触达范围');
    const mesh=new P.g3.Mesh(),o={t:30.5,player:p,season:'summer'};
    p.town?Y.port(mesh,o,b):Y.field(mesh,p,o,b);
    for(const a of [mesh.p,mesh.n,mesh.c,mesh.m])assert(a.every(Number.isFinite),p.id);
    assert(mesh.p.length&&mesh.m.some(v=>Math.floor(v/32)===p.pk),'漏绘工场或拾取 '+p.id);
    if(!p.town)assert(mesh.m.every(v=>Math.floor(v/32)===p.pk),'工作台拾取码串号 '+p.id);
    report.triangles[p.id]=mesh.p.length/9;
    report.renders++;
  }
}
const before=JSON.stringify(m);testPosts(m);
assert.equal(JSON.stringify(m),before,'渲染改写了真实产量');
const empty=JSON.parse(before);
for(const k of Object.keys(empty.pool))empty.pool[k]=0;
Object.assign(empty.port,{kiln:{n:2,ready:m.slot+2}});empty.port.spring.head=0;
empty.grove.bees=empty.grove.ripe=0;empty.port.crop.wet=0;testPosts(empty);
for(const p of L.list){
  const s=new Date(t0+p.start*3600000+2700000).getTime();
  const samples=()=>L.actors(p.world,0,s,null,empty).some(q=>q.id===p.id);
  const w=empty.port.staff[p.id];
  w.paused=true;assert(!samples(),'停工后还在生产 '+p.id);
  w.paused=false;assert(samples(),'复工后未回岗 '+p.id);report.stops++;
}
console.log(JSON.stringify(report));assert(!issues.length);
let count=0;
for(let h=0;h<24;h++)for(const mn of [1,30,58]){
  const at=t0+(h*60+mn)*60000,visiting=P.METRO3D.people(at/1000,h);
  const active=L.actors('metro',at/1000,at,null,m,visiting);
  const seen=new Set([...active,...visiting].map(q=>q.id.replace(/^after_/,'')));
  let asleep=0;
  for(const q of Q.homes){
    for(const {p,bed} of P.WINDOWSILLS.resting(q,3600*h+60*mn,seen)){
      assert(bed&&!seen.has(p.id),'居民同时在床上和街上 '+p.id);
      assert(!(h>=p.start&&h<p.end),'在当班时间睡觉 '+p.id);
      asleep++;count++;
    }
    if(h===23&&mn===1){
      const k=new P.g3.Mesh();
      P.WINDOWSILLS.sleepers(k,{player:q,t:1},h*3600,active,visiting);
      assert(k.p.length>0&&k.p.every(Number.isFinite),q.id);
    }
  }
  if(h===23)assert.equal(asleep,27);
}
console.log({sleeping:count});
