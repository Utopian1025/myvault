// 只看实际搪瓷杯。按旋压杯体的实面恢复截面，用面积中点积分核对三笔釉线。
// 厨房与茶桌按毫升分杯，码头另有压泵液位。不能用刻线的实现函数反证自己。
'use strict';
const assert=require('node:assert/strict');
module.exports=function inspectCupMarks(shape,dock=false){
  const {P:p,N:n}=shape,tau=Math.PI*2,r=i=>Math.hypot(p[i],p[i+2]);
  let walls=0;
  for(let i=0;i<p.length;i+=3)if(Math.abs(p[i+1]-.433)<1e-5&&Math.abs(r(i)-.47)<1e-5)walls++;
  assert(walls>=44,'釉杯沿过于多边形 '+walls);
  const step=tau/walls;
  const profile=[];
  for(let i=0;i<p.length;i+=3){
    if(p[i]>.38&&p[i]<.48&&Math.abs(p[i+2])<1e-5&&n[i]<-.1)profile.push([p[i+1],p[i]]);
    if(profile.length===4)break;
  }
  assert.equal(profile.length,4,'缺少内壁');
  profile.reverse();
  const radius=y=>{
    for(let i=1;i<profile.length;i++){
      const [y1,r1]=profile[i],[y0,r0]=profile[i-1];
      if(y<=y1)return r0+(r1-r0)*(y-y0)/(y1-y0);
    }
    throw Error('水位高于真实口沿');
  };
  const volume=level=>{
    let v=0;
    for(let i=0;i<900;i++)v+=radius(profile[0][0]+(level-profile[0][0])*(i+.5)/900)**2;
    return v*(level-profile[0][0]);
  };
  const cap=volume(.331),points=[];
  for(let i=0;i<p.length;i+=3){
    const y=p[i+1];
    if(y<-.25||y>.35||Math.abs(p[i])>.104||p[i+2]<.385||n[i+2]>-.94)continue;
    const a=Math.atan2(p[i],p[i+2]);
    const wall=radius(y)*Math.cos(step/2)/Math.cos(a-(Math.floor(a/step)+.5)*step);
    const gap=wall-r(i);
    if(gap<.0001)continue;
    assert(gap<.003,'釉线浮起 '+gap);
    points.push({x:p[i],y,gap});
  }
  const lines=[];
  for(const pt of points.sort((a,b)=>a.y-b.y)){
    if(!lines.length||pt.y-lines.at(-1)[0].y>.061)lines.push([]);
    lines.at(-1).push(pt);
  }
  assert.equal(lines.length,3,'三道釉线需能分辨');
  const gauge=lines.map((line,i)=>{
    assert(line.length>=12&&line.filter(q=>Math.abs(q.x)<1e-6).length===2,'釉线缺失');
    const y=line.reduce((s,q)=>s+q.y,0)/line.length;
    const value=dock?y:240*volume(y)/cap,target=dock?-.081+.206*i:(i+1)*80;
    assert(Math.abs(value-target)<(dock?1e-5:.01),'水量与刻线不合 '+[value,target]);
    return {points:line.length,y,value,target};
  });
  return {walls,faces:shape.I.length/3,offset:points.map(q=>q.gap).reduce((m,d)=>Math.max(m,d),0),gauge};
};
