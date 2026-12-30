// node scripts/test-kitchen-water.cjs [--species=cat,dragon,chick] [--all] [--dense] [--faces] [--strict]
// 操作厨房 142 的真实倒水、放手和三次抿杯。用已装配好的壶、杯和实际水面网格核对。
'use strict';
require('node:os').setPriority(16);
const assert=require('node:assert/strict');
const {R,P,F,castle,names,placement,render}=require('./castle-seat-fixture.cjs');
const pr=placement(F.FIX.find(f=>f.id===142)),[u,v,lv]=pr.at;
const yaw=Math.atan2(pr.target[1]-v,pr.target[0]-u),A=P.HEARTH;
const result={species:names.length,ticks:0,poses:0,wet:0,jets:0,swallows:0,contact:0,failures:0,checks:{},samples:[]};
const dense=process.argv.includes('--dense'),faces=process.argv.includes('--faces');
let label='';
function check(key,value,lo,hi){
  const a=result.checks[key]??={n:0,min:Infinity,max:-Infinity,bad:0};
  a.n++;a.min=Math.min(a.min,value);a.max=Math.max(a.max,value);
  if(!(value>=lo&&value<=hi)){
    result.failures++;if(a.bad++<36)result.samples.push({label,key,value});
  }
}
function point(o,x,y,z){
  const {at:a,transform:{r,k},scale}=o,s=scale*k;
  return [a[0]+s*(r[2]*x+r[5]*y+r[8]*z),a[1]+s*(r[0]*x+r[3]*y+r[6]*z),a[2]+s*(r[1]*x+r[4]*y+r[7]*z)];
}
function relative(o,p){
  const {at:a,transform:{r,k},scale}=o,s=scale*k;
  const x=(p[1]-a[1])/s,y=(p[2]-a[2])/s,z=(p[0]-a[0])/s;
  return [x*r[0]+y*r[1]+z*r[2],x*r[3]+y*r[4]+z*r[5],x*r[6]+y*r[7]+z*r[8]];
}
function measure(height,tan){
  let sum=0;
  for(let k=0;k<128;k++){
    const y=-.36+.786*(k+.5)/128;
    const radius=y<-.25?.4+.028*(y+.36)/.11:y<.34?.428+.039*(y+.25)/.59:.467+.003*(y-.34)/.093;
    const distance=(height-y)/(Math.max(tan,1e-10)*radius);
    if(distance>=1)sum+=radius**2;
    else if(distance>-1)sum+=radius**2*(Math.acos(-distance)+distance*Math.sqrt(1-distance**2))/Math.PI;
  }
  return sum;
}
const capacity=measure(.331,.024);
const {minus,size,local}=P.EQUIPMENT,{dot,unit,sat}=P.FOLK_RIG.math;
const angle=(v,w)=>Math.acos(sat(dot(unit(v),unit(w)),-1,1))*180/Math.PI;
function joints(a,mug,h){
  const f=a.frame,s=f.rig.style,k=s.scale*s.sleeve;
  const {upper,lower,paw}=P.FOLK_RIG.bind;
  for(const j of [0,1]){
    const arm=minus(f.elbows[j],f.shoulders[j]),fore=minus(f.wrists[j],f.elbows[j]),palm=minus(f.fore[j],f.wrists[j]);
    check('bone',Math.max(Math.abs(size(arm)-upper*k),Math.abs(size(fore)-(lower-paw)*k),Math.abs(size(palm)-paw*k)),0,1e-6);
    check('wrist'+j,angle(fore,palm),0,70);
    check('elbow'+j,angle(arm,fore),4,156);
  }
  if(h.state!=='sip'||!(h.time>=.665&&h.time<=.67||faces&&h.time>=.371&&h.time<1.16))return;
  // 先找出卷边外侧向上翻折的那一段，用视觉上与嘴最近的顶边复核。
  // 这是探针量纲的实际网格，原来 y=.424, r=.483 的定位点处于搪瓷内部。
  const pts=mug.shape.P;
  let crest,flank;
  for(let i=0;i<pts.length;i+=3){
    const x=pts[i],y=pts[i+1],z=pts[i+2];
    if(Math.abs(x)>.0001||y<.411||z>-.495)continue;
    if(!crest||y>crest[1])crest=[x,y,z];
    if(!flank||z<flank[2])flank=[x,y,z];
  }
  assert(crest&&flank&&crest!==flank&&crest[1]>flank[1]&&crest[2]>flank[2],'没有实际卷口');
  const aim=relative(mug,a.tastePoint);
  const edge=minus(flank,crest),d=dot(edge,minus(aim,crest))/dot(edge,edge);
  const q=crest.map((v,j)=>v+sat(d,0,1)*edge[j]);
  check('glazeRim',size(minus(q,aim)),0,.004);
  const lip=point(mug,...q);
  if(h.time>=.665&&h.time<=.697)check('mouth',size(minus(lip,f.mouth)),0,.036);
  const {head}=R.pair(a,false);
  let wall=Infinity;
  for(let j=0;j<head.p.length;j+=3){
    const p=local(f,[head.p[j],head.p[j+1],head.p[j+2]]);
    const [x,y,z]=relative(mug,p);
    const face=Math.max(Math.hypot(x,z)-(y<-.21?.456:.493+y*.129),y-.446,-.39-y);
    wall=Math.min(wall,face*mug.scale*mug.transform.k);
  }
  check('muzzle',wall,h.rim.taste>.78?-.023:-.002,Infinity);
  check('eye',size(minus(f.eye,lip)),.06,Infinity);
}
function record(fp,h){
  if(h.state==='finish')return;
  label=fp.p.d.species+'/'+h.state+'/'+h.time.toFixed(3)+'/'+h.amount;
  const a=R.make(fp,{t:5+h.t},{snap:true}),get=k=>a.objects.find(t=>t.key===k);
  const mug=get('enamel')||a.objects.find(o=>o.transform===h.rim?.f);
  const surface=get('water')||(h.liquid>.01?a.objects[1]:null);
  const jug=get('ewer')||a.objects[surface?2:1];
  const jet=get('sinkStream')||a.objects[surface?3:2];
  assert(mug&&h.rim,'缺水杯 '+label);
  // 白色把耳也属于搪瓷杯本体。第一人称贴近杯底后，内壁穿出的把耳会像一个白点。
  // 在旋压杯身最后一顶点（内底中心）之后观察整个把手范围，包含两端的封口。
  if(!result.checks.ear){
    const p=mug.shape.P;
    let inside=false;
    for(let j=0;j<p.length;j+=3){
      const x=p[j],y=p[j+1],z=p[j+2];
      if(!inside){
        inside=x===0&&z===0&&Math.abs(y+.36)<1e-5;
        continue;
      }
      if(x>-.391||Math.abs(z)>.087||y<-.352||y>.357)continue;
      const wall=y<-.25?.4+.028*(y+.36)/.11:y<.34?.428+.039*(y+.25)/.59:.467+.003*(y-.34)/.093;
      check('ear',Math.hypot(x,z)-wall,.002,.51);
    }
    assert(result.checks.ear?.n>=66,'未取到杯耳');
  }
  result.poses++;
  joints(a,mug,h);
  for(const [j,c] of (a.contact||[]).entries())if(c!=null&&a.applied[j]>.999){
    result.contact++;
    check('grip',c,0,.0001);
  }
  if(h.liquid>.01)assert(surface,'有水无液面 '+label);
  const liquidScale=mug.scale*mug.transform.k;
  let z=point(mug,0,-.36,0)[2];
  if(surface){
    result.wet++;
    const pts=surface.shape.P;let bottom=Infinity,top=-Infinity,gravity=0,wall=-Infinity;
    for(let i=0;i<pts.length;i+=3){
      const p=point(surface,pts[i],pts[i+1],pts[i+2]),[x,h,v]=relative(mug,p);
      if(!i)z=p[2];
      const r=h<-.25?.4+.028*(h+.36)/.11:h<.34?.428+.039*(h+.25)/.59:.467+.003*(h-.34)/.093;
      bottom=Math.min(bottom,h);top=Math.max(top,h);
      wall=Math.max(wall,Math.hypot(x,v)-r);
      gravity=Math.max(gravity,Math.abs(p[2]-z)/liquidScale);
    }
    const r=mug.transform.r,slope=Math.hypot(r[1],r[7])/r[4];
    const plane=(z-mug.at[2])/liquidScale/r[4],fraction=measure(plane,slope)/capacity;
    check('volume',Math.abs(fraction-h.liquid/3),0,.01);
    check('gravity',gravity,0,.000003);
    check('inside',wall,-.005,.0005);
    check('bottom',bottom,-.36,.431);check('top',top,-.36,.431);
    if(h.state==='sip'&&h.time>=.655&&h.time<.689)check('lip',top,.401,.431);
  }
  if(h.state==='pour'&&h.time>.552&&h.time<(h.stopAt??1.45)){
    assert(jet&&jug,'水流中断 '+label);
    const w=jet.shape.P;
    let d=0;
    for(let i=1;i<w.length;i+=3)d=Math.max(d,w[i]);
    const first=point(jet,0,0,0),nozzle=point(jug,-1.157,.575,0);
    const last=point(jet,0,d,0),[x,,y]=relative(mug,last);
    check('source',Math.hypot(...first.map((v,k)=>v-nozzle[k])),0,.0001);
    check('target',Math.abs(last[2]-z)/liquidScale,0,surface?.0001:.008);
    check('insideJet',Math.hypot(x,y),0,.149);
    result.jets++;
  }
}
for(const species of names){
  const tank={water:3,drunk:0};P.CIV={st:()=>tank,useWater:n=>{tank.water-=n;return true;},swallow:n=>{tank.drunk+=n;}};
  P.save={soon(){}};castle.econ.hearth={};
  const {actor,fp}=render({at:[u,v,lv],floor:F.Z[lv]},species,{part:'stand',yaw,t:0});
  assert(A.start(fp,{k:'prop',pr},{yaw,pitch:fp.pitch,eye:actor.eyeWorld}));
  const move=(n,press=false)=>{
    if(press)A.press(fp);
    for(let i=0;i<n;i++){
      A.step(fp,1/60);
      const h=fp.hearth;
      assert(h,'提前离开水槽 '+label);result.ticks++;
      if(dense||i%8===0||Math.abs(h.time-.6667)<.006||i===n-1)record(fp,h);
    }
  };
  move(60);assert.equal(fp.hearth.state,'cup');
  move(146,true);assert.equal(fp.hearth.state,'drink');
  check('debit',tank.water,2.759999,2.760001);
  for(let left=2;left>=0;left--){
    move(81,true);assert.equal(fp.hearth.amount,left);
    check('swallowed',tank.drunk,(3-left)*.08-1e-5,(3-left)*.08+1e-5);result.swallows++;
  }
}
assert(result.wet&&result.jets&&result.contact&&result.swallows===names.length*3);
console.log(JSON.stringify(result));
if(process.argv.includes('--strict')&&result.failures)process.exitCode=1;
