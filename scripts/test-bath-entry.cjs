// node scripts/test-bath-entry.cjs --all [--rate=30] [--tub]
// 实际按键逻辑、耗水和湿巾状态。量取送显布面的高度、触摸位置和水中的实时三角面。
// 地板高度另由 test-castle-obstructions 复核。这里选取同一层的实测站立面。
'use strict';
const assert=require('node:assert/strict');
require('node:os').setPriority(16);
const {R,P,F,castle,names,stations,clean,placement,render,opt}=require('./castle-seat-fixture.cjs');
const h=P.HEARTH,pr=placement(stations.find(s=>s.id===144));
const rate=Number(opt('rate')||30),dt=1/rate;
assert(rate>=8&&rate<=360);
const tub=process.argv.includes('--tub');
if(tub){
  // 装饰模式里的木桶。以旋转家具的实物座位和面前的可走点启动。
  const U=castle.P.FURN,it={f:'tub',u:10,v:12,r:1};
  const p=U.seat(it);
  Object.assign(pr,{it,id:U.PICK0+9,f:'tub',at:[...U.front(it),3],spot:{...p,z:F.Z[3]+p.z}});
  delete pr.basin;
}
const [u,v,lv]=pr.at;
pr.floor=F.Z[lv]+.25;
const {u:x,v:y}=pr.basin||pr.spot,z=F.Z[lv]+(tub?2.624*F.FS:2.066);
const yaw=Math.atan2(y-v,x-u),reservoir={water:41,reserve:10};
const home=P.econ.E(),K=2.83/1.155;
let writes=0,charges=0;
P.save={soon(){writes++;}};
P.CIV={st:()=>reservoir,useWater:n=>{
  if(reservoir.water<n)return false;
  assert.equal(n,2);reservoir.water-=n;charges++;return true;
}};
const totals={tub,rate,handedness:Infinity,species:0,frames:0,pairs:0,grips:0,charges:0,rests:0,retries:0,waves:0,
  tris:0,depth:0,gripGap:0,maxWipe:0,minFront:Infinity,eyeGap:Infinity,step:0};
const max=(k,v)=>totals[k]=Math.max(totals[k],v),min=(k,v)=>totals[k]=Math.min(totals[k],v);
const dist=(p,q)=>Math.hypot(...p.map((v,i)=>v-q[i]));
function fingers(f,i){
  const t=f.mesh.t,p=f.mesh.P,letter=i?'R':'L';
  const toward=f.fore[1-i].map((x,k)=>x-f.fore[i][k]),d=Math.hypot(...toward);
  const project=slot=>{
    const id=t.slots.indexOf(slot),first=t.muscle.indexOf(id),last=t.muscle.lastIndexOf(id);
    let sum=0,n=0;
    for(let j=first;j<=last;j++)if(t.muscle[j]===id){
      for(let k=0;k<3;k++)sum+=p[j*3+k]*toward[k];
      n++;
    }
    return sum/(d*n);
  };
  const pinky=project('finger'+letter+'0'),index=project('finger'+letter+'2'),thumb=project('thumb'+letter);
  return Math.min(index,thumb)-pinky;
}
function open(sp){
  const {fp:f}=render(pr,sp,{part:'stand',t:0,yaw});
  h.start(f,{k:'prop',pr},{yaw,pitch:f.pitch,eye:[u,v,pr.floor+4.1]},{hot:true});
  assert(f.hearth.basin);
  assert(Math.abs(f.hearth.waterLine-z)<.00001);
  return f;
}
function advance(f,t){
  const n=Math.ceil(t*rate);
  for(let i=0;i<n&&f.hearth;i++)h.step(f,t/n);
}
function interrupt(sp){
  home.hearth={};reservoir.water=41;
  let f=open(sp);
  advance(f,.42);h.press(f);advance(f,.631);h.stop(f);
  assert.equal(reservoir.water,41);
  f=open(sp);advance(f,.313);h.press(f);advance(f,.781);
  assert(f.hearth.wet);assert.equal(reservoir.water,39);
  h.stop(f);
  f=open(sp);assert.equal(f.hearth.state,'soap');
  advance(f,.34);h.press(f);assert.equal(f.hearth.state,'soap');
  advance(f,.40);h.press(f);advance(f,1.13);
  assert.equal(f.hearth.state,'clean');
  assert.equal(reservoir.water,39);
  h.stop(f);
  f=open(sp);assert.equal(f.hearth.state,'dip');
  advance(f,.42);h.press(f);reservoir.water=.7;advance(f,.781);
  assert.equal(f.hearth.state,'backToPump');assert(h.immersion(f.hearth)>.97);
  advance(f,.262);assert(h.immersion(f.hearth)>.36&&h.immersion(f.hearth)<.5);
  advance(f,.261);assert(h.immersion(f.hearth)===0);
  assert.equal(f.hearth.state,'prime');assert.equal(reservoir.water,.7);
  h.stop(f);totals.retries++;
}
for(const sp of names){
  interrupt(sp);
  const start=charges;
  home.hearth={};reservoir.water=41;
  const f=open(sp);advance(f,.42);
  assert.equal(f.hearth.state,'dip');
  h.press(f);
  let charged=false,scrub=false,touched=false,prev;
  const waveStates=new Set();
  for(let i=0;i<rate*5&&f.hearth;i++){
    const record=f.hearth,s=record.state,tm=record.time;
    const label=[sp,s,tm.toFixed(3)].join('/');
    const actor=R.make(f,{t:1.66+record.t},{snap:true}),body=actor.frame;
    const justPaid=!charged&&reservoir.water<41;
    const rubbing=s==='wring'&&tm>=.419&&tm<=.641;
    const check=justPaid||rubbing||s==='finish'&&tm===0;
    const mesh=check?R.pair(actor,false):R.draw(actor,false,false);
    totals.frames++;
    if(check)totals.pairs++;
    assert.equal(body.mesh.t.outfit,'bath',label);
    const item=actor.objects.find(o=>o.key==='linen');
    assert(item&&actor.bath,label+' 缺少手巾');
    for(const i of [0,1]){
      const d=dist(body.fore[i],actor.actualGrips[i]);
      max('gripGap',d);assert(d<.00001,label+' 掌心与布角分开 '+d);
      const inward=fingers(body,i);
      min('handedness',inward);
      assert(inward>.07,label+' 拇指与食指未朝巾内侧 '+[i,inward]);
      totals.grips++;
    }
    const p=mesh.batches.find(q=>q.t.I===item.shape.I)?.p||mesh.m.p;
    assert(p.length>30,label+' 毛巾未提交');
    let wet=0,best=Infinity,front,eye=Infinity;
    for(let j=0;j<p.length;j+=3){
      if((p[j]-x)**2+(p[j+1]-y)**2<1.61**2&&p[j+2]<z)wet=Math.max(wet,z-p[j+2]);
      if(!rubbing)continue;
      const distance=pt=>Math.hypot(K*(pt[0]-p[j]),K*(pt[1]-p[j+1]),pt[2]-p[j+2]);
      const d=distance(actor.mouthWorld);
      if(d<best){best=d;front=P.EQUIPMENT.local(body,p.slice(j,j+3))[0]-body.mouth[0];}
      eye=Math.min(eye,distance(actor.eyeWorld));
    }
    if(rubbing){
      scrub=true;
      max('maxWipe',best);min('minFront',front);min('eyeGap',eye);
      assert(best<.113&&front>-.006&&eye>.118,label+' 口鼻接触异常 '+[best,front,eye]);
    }
    if(wet>.067)touched=true;
    if(justPaid){
      assert.equal(s,'rub');assert.equal(reservoir.water,39);
      assert(touched&&wet>.049&&record.wet,label+' 巾角尚未入水就扣水 '+wet);
      assert(body.rig.seat>.996,label+' 没坐稳');
      max('depth',wet);charged=true;
    }
    const m=new castle.P.g3.Mesh();m.pk(76);
    F.bathRipples(m,record,actor);
    assert.equal(m.pick,76,label+' 未还原拾取编号');
    if(m.p.length){
      totals.waves++;waveStates.add(s);
      assert(m.m.every(x=>Math.floor(x/32)===pr.id),label+' 水纹与浴盆拾取编号不一致');
      assert(m.n.every(Number.isFinite),label+' 水纹法线异常');
      for(let j=0;j<m.p.length;j+=3){
        assert((m.p[j]-x)**2+(m.p[j+1]-y)**2<1.61**2,label+' 水纹溢出浴盆');
      }
      max('tris',m.p.length/9);
    }
    if(!record.wet&&s==='rub'&&tm<.385)assert.equal(m.p.length,0,label+' 进水前出现水纹');
    if(prev){
      const a=prev,b=actor.eyeWorld;
      const step=Math.hypot(a[0]-b[0],a[1]-b[1],(a[2]-b[2])/K);
      max('step',step);
      assert(step<.091+14.5/rate,label+' 视点跳变 '+step);
    }
    prev=actor.eyeWorld;
    if(s==='soap'&&tm>.16||s==='clean'&&tm>.12)h.press(f);
    h.step(f,dt);
  }
  assert(!f.hearth&&charged&&scrub,sp);
  assert(waveStates.has('rub')&&waveStates.has('wring'),sp+' 涟漪缺失');
  assert.equal(charges-start,1,sp);totals.charges++;
  const after=R.make(f,{t:9},{snap:true});R.draw(after,false,false);
  assert.equal(after.frame.mesh.t.outfit,'travel',sp);
  assert(!after.bath,sp);
  totals.rests++;totals.species++;
}
assert(totals.tris<300&&writes>0);
console.log(clean(totals));
