// 窗台工位的铰链、握点、落座与三段示范。只向隔离测试虚拟机暴露局部构件。
'use strict';
const assert=require('node:assert/strict'),vm=require('node:vm');
const {context}=require('./isolated-castle.cjs')(),P=require('./load-landscapes.cjs')(context);
const src=P.geometryModules.cottages.toString().replace('PP.COTTAGES={',
  'PP.benchQA={frame,branBowl,wheatPot,millScoop,seedSieve,seedSample};PP.COTTAGES={');
vm.runInContext('('+src+')()',context);
const {frame,branBowl,wheatPot,millScoop,seedSieve,seedSample}=P.benchQA;
const K=2.83/1.155,{hypot,min,max,abs}=Math;
const metrics={faces:0,poses:0,steady:0,hand:0,minPot:3,minRim:3,contact:3,support:0,maxRimError:0};
const sq=(p,q)=>hypot((p[0]-q[0])*K,(p[1]-q[1])*K,p[2]-q[2]);
function make(){
  const m=new P.g3.Mesh();m.pk(29);
  return frame(m);
}
function check(k){
  const m=k.m;
  for(const xs of [m.p,m.n,m.c,m.m,m.w])assert(xs.every(Number.isFinite));
  assert.equal(m.p.length,m.n.length);assert.equal(m.p.length,m.c.length);
  assert.equal(m.p.length,m.m.length*3);
  assert(m.m.every(c=>Math.floor(c/32)===29));
  return m.p.length/9;
}
const pottery=make();
branBowl(pottery);wheatPot(pottery);
metrics.faces=check(pottery);
assert(metrics.faces>1500&&metrics.faces<3950);
const dim=(p,axis)=>p.filter((x,i)=>i%3===axis);
const levels=dim(pottery.m.p,2);
assert(abs(Math.min(...levels)-3.363)<.00001);
const mesh=(step,L)=>{
  const k=make(),a={};
  seedSample(k,a,step,L,1);
  const n=check(k);assert(n>500&&n<2200);
  return {k,a,n};
};
// 开始与下一幕同一时刻的形状、顶点色、拾取 ID 不能跳变。
for(const s of [0,1,2]){
  const m=mesh(s,s?1:0).k.m,next=mesh(s+1,0).k.m;
  for(const field of ['p','c','n','m']){
    assert.equal(m[field].length,next[field].length,'边界 '+s+' '+field);
    for(let i=0;i<m[field].length;i++)assert(abs(m[field][i]-next[field][i])<.00001,field+' '+s+' '+i);
  }
  metrics.steady++;
}
let init;
function walk(step,phase){
  const k=make(),{handle,turn}=seedSieve(k,step,phase);
  const pin=turn(-.512,0),l=turn(-.438,0),r=turn(.438,0);
  assert(sq(pin,[-.512,0,4.285])<1e-8);
  metrics.maxRimError=max(metrics.maxRimError,abs(sq(l,r)-K*.876));
  const spoon=make(),grip=millScoop(spoon,phase,step===2),pos=spoon.m.p;
  if(!init)init=pos.slice();
  if(!phase||phase===1)assert.deepEqual(pos,init,'没有原样放回木勺');
  if(step===2||!phase){
    for(let j=0;j<pos.length;j+=3){
      const x=pos[j],y=pos[j+1],z=pos[j+2],r=hypot(x,y);
      assert(z>3.365,'穿过台面');
      if(z<3.369){
        assert(x>-.542&&x<=1.04&&y<=.619&&y>-.54,'落在布外');
        if(!phase)metrics.support++;
      }
      if(z<3.909)metrics.minPot=min(metrics.minPot,hypot(x-.83,y+.164)-.225);
      // 用覆盖内外弧面的两层圆环检查。柄沿靠近桌面时器足更窄。
      const rim=max((r-.592)*K,(.476-r)*K,z-4.206,3.72-z);
      const foot=max((r-.53)*K,(.455-r)*K,z-3.76,3.524-z);
      metrics.minRim=min(metrics.minRim,rim,foot);
      if(z<3.369)metrics.contact=min(metrics.contact,abs(3.367-z));
    }
  }
  if(phase<1){
    const {a}=mesh(step,phase);
    if(step===2)assert(sq(a.grasp.right,grip)<.000001);
    if(step<3)assert(sq(a.grasp.left,handle)<.000001);
    metrics.hand++;
  }
  metrics.poses++;
}
for(let i=1;i<=3;i++){
  const n=i===2?168:56;
  for(let j=0;j<=n;j++)walk(i,j/n);
}
console.log(JSON.stringify(metrics));
assert(metrics.support>8&&metrics.contact<.001);
assert(metrics.maxRimError<.000001);
assert(metrics.minPot>.015&&metrics.minRim>.01);
