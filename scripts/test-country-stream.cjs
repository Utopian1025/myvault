// node scripts/test-country-stream.cjs [--dense]
// 从角色双眼向液滴中心发射线。手腕、袖口、杯腹、瓶颈和实际奶面都能挡住它。
'use strict';
const assert=require('node:assert/strict'),R=require('./inspect-traveler.cjs')(),P=R.P;
require('./load-landscapes.cjs')(R.ctx);
const {propBatches}=require('./surface-contact.cjs');
function blocks({p,t:{I}},eye,to){
  const [x,y,z]=eye,dx=to[0]-x,dy=to[1]-y,dz=to[2]-z;
  for(let j=0;j<I.length;j+=3){
    const a=3*I[j],b=3*I[j+1],c=3*I[j+2];
    const u=p[b]-p[a],v=p[b+1]-p[a+1],w=p[b+2]-p[a+2];
    const r=p[c]-p[a],s=p[c+1]-p[a+1],t=p[c+2]-p[a+2];
    const i=dy*t-dz*s,k=dz*r-dx*t,l=dx*s-dy*r,det=i*u+k*v+l*w;
    if(Math.abs(det)<1e-12)continue;
    const A=x-p[a],B=y-p[a+1],C=z-p[a+2],alpha=(i*A+k*B+l*C)/det;
    if(alpha<0||alpha>1)continue;
    const h=B*w-C*v,m=C*u-A*w,n=A*v-B*u,beta=(dx*h+dy*m+dz*n)/det;
    if(beta<0||alpha+beta>1)continue;
    const d=(r*h+s*m+t*n)/det;
    if(d>.0001&&d<.9999)return true;
  }
  return false;
}
const site=P.COUNTRY3D.sites('pasture').find(s=>s.pk===7131);
const duration=1.83,steps=process.argv.includes('--dense')?23:9;
const summary={species:0,frames:0,droplets:0,visible:0,minimum:6,blockers:{},bad:[]};
for(const id of Object.keys(P.SPECIES)){
  const fp={q:{u:21.249874808466068,v:30.076084565319125,z:.75,lv:1},p:R.pet(id),
    yaw:-1.5186458887453052,pitch:-.543538434110555,work:{k:'country',id:'pasture',site,pk:site.pk,verb:'milk',record:{}}};
  let count=0;summary.species++;
  for(let j=0;j<steps;j++){
    const t=.479+.266*(j+.5)/steps;
    const a=R.make(fp,{kind:'use',dur:duration,el:t*duration},{id:'pasture'});
    const d=R.draw(a,true,false),props=propBatches(a,d);
    const droplets=a.objects.filter(o=>o.key==='dropMilk');
    if(!droplets.length)continue;
    assert.equal(droplets.length,6);
    const obstacles={cup:props[1],bottle:props[0],surface:props.at(-1),sleeveAndHands:d.cloth};
    let visible=0;
    for(const drop of droplets){
      const at=P.EQUIPMENT.world(a.frame,drop.at);
      const issue=Object.keys(obstacles).find(k=>blocks(obstacles[k],a.eyeWorld,at));
      if(issue)summary.blockers[issue]=(summary.blockers[issue]||0)+1;
      else visible++;
    }
    count++;summary.frames++;summary.droplets+=droplets.length;summary.visible+=visible;
    summary.minimum=Math.min(summary.minimum,visible);
    if(visible<4&&summary.bad.length<8)summary.bad.push([id,+t.toFixed(4),visible]);
  }
  assert(count>=steps*.8,'缺少奶流 '+id);
}
console.log(JSON.stringify(summary));
assert(!summary.bad.length,'杯身或手指挡住奶流');
