// 画架与手中的画卷共用这些笔画。检查方向、单点、折返、容量和损坏的存档。
const assert=require('node:assert/strict');
const {P,econ,load}=require('./isolated-castle.cjs')();
load('js/easel');
const A=P.EASEL;
const {W,H}=A;
const valid=[[0,0,0],[20,72,100,96,123,72,100],[23,W,H],[11,0,0,0,0]];
for(const bad of [false,null,[null],[0],['123'],[[]],[[0]],[[1,3]],[[24,1,1]],[[5,1,NaN]],
  [[0,W+1,0]],[[0,0,H+1]],[[1,-1,3]],[[0,.1,0]],[[0,'1',3]],Array(129).fill([0,1,2]),[Array(4101).fill(1)]]){
  assert.equal(A.decode(bad).length,0);
}
assert.equal(A.decode(valid),valid);
const line=[1];
for(let i=0;i<=512;i++)A.add(line,i,30);
assert.deepEqual(line,[1,0,30,512,30]);
A.add(line,456,30);
A.add(line,456,30);
assert.deepEqual(line,[1,0,30,512,30,456,30]);
A.add(line,-51,781);
assert.equal(line.at(-2),0);assert.equal(line.at(-1),H);
const full=Array.from({length:128},(_,n)=>[n%24,...Array.from({length:32},(_,i)=>Math.floor(124+120*Math.sin((n+1)*(i+4))))]);
assert.equal(A.decode(full),full);
let triangles=0,extreme=0;
for(const lines of [full,valid]){
  A.trace(lines,(a,b,c,color,d)=>{
    assert(/^#[a-f0-9]{6}$/.test(color));
    for(const [x,y]of [a,b,c]){
      assert([x,y,d].every(Number.isFinite));
      extreme=Math.max(extreme,Math.abs(x-W/2)-W/2,Math.abs(y-H/2)-H/2);
    }
    triangles++;
  });
}
assert(extreme<18);
const g=P.g3,mesh=()=>new g.Mesh(),F=P.FORT;
const at=(x,y,z)=>[x,y,z];
const empty=mesh();
A.mounted(empty,at);
assert.equal(empty.p.length,0);
econ.hearth={easel:JSON.parse(JSON.stringify(valid))};
const one=mesh(),two=mesh();
A.mounted(one,at);A.mounted(two,at);
assert(one.p.length>18);
assert(one.m.every(n=>Math.floor(n/32)===116));
assert.deepEqual(one.p,two.p);
econ.hearth.easel=full;
const more=mesh();A.mounted(more,at);
assert(more.p.length>one.p.length);
const lv=F.RM.hut6.lv,base=F.Z[lv];
assert.equal(lv,2,'画室在起居层');
assert.equal(F.RM.hut6.parent,'living');
const sheet=F.dyn({cut:{lv,focus:'hut6'},t:0});
const count=m=>m.m.filter(n=>(n>>5)===116).length;
assert(count(sheet)>0);
assert.equal(count(F.dyn({cut:{lv:1,focus:'store'},t:0})),0);
assert.equal(count(F.dyn({eye:[50,50,0],t:0})),0);
const pose=F.FIX.find(q=>q.id===116),r=F.RM[pose.room];
const inside=F.dyn({eye:[pose.at[0],pose.at[1],base+7.05],t:0});
assert.equal(count(inside),count(sheet));
for(let i=0;i<sheet.m.length;i+=2){
  if((sheet.m[i]>>5)!==116)continue;
  const [u,v,h]=sheet.p.slice(i*3,i*3+3);
  const [x,y]=F.toL(r,u,v);
  assert(h>=base+2.24&&h<=base+4.81);
  assert(Math.abs(x-(r.r[2]-.893+(h-base-3.563)*.053))<.22);
  assert(Math.abs(y-(r.r[1]+r.r[3])/2+.4)<.92);
}
delete econ.hearth.easel;
assert.equal(count(F.dyn({cut:{lv,focus:'hut6'},t:0})),0);
console.log({triangles,extreme,bytes:Buffer.byteLength(JSON.stringify(full)),mounted:count(sheet)/3});
