// node scripts/test-thermoscope-rig.cjs [--export <目录>]
// 独立取正式顶点。距离换算到等比场景，验证转轴、推杆、间隙和拾取号。
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {P,load}=require('./isolated-castle.cjs')();
load('js/fort_city',src=>src.replace('  PP.CITY = {',
  '  PP.ventRig={glassSpan,glassClimber,glassTransom,glassFeed,greenhouseCrown,greenDoor,ventMotion,ventHousing,ventBlades}; PP.CITY = {'));
load('js/fort',src=>src.replace('  PP.FORT = {','  PP.benchRig={glasshouseBench,heatingLink,heatingMeter,thermalPipe}; PP.FORT = {'));
const R=P.ventRig,B=P.benchRig,{Mesh,MAT}=P.g3,frame=R.glassSpan();
const Z=2.83/1.155,D=Math.PI/180;
const gap=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],(a[2]-b[2])/Z);
const [u,v]=P.FORT.RM.green.c,angle=P.FORT.RM.green.deg*D,c=Math.cos(angle),s=Math.sin(angle);
assert.ok(Math.hypot(frame.u-u,frame.v-v)<1e-7,'温室中心与花架房间分离');
const relative=(x,y,z)=>[x-u,y-v,z];
const near=(a,b,label='',e=1e-7)=>assert(Math.abs(a-b)<e,label+' '+a+' vs '+b);
const stats={poses:0,panes:0,rim:0,tip:[],checks:{},maxError:0,fenestration:[],bladeGap:Infinity,spindleGap:Infinity};
const mesh=(name,fn,pick)=>{
  const m=new Mesh();
  fn(m);
  const v=m.p.length/3;
  assert(v>0&&v%3===0&&m.m.length===v&&m.n.length===3*v&&m.c.length===3*v&&m.w.length===v);
  assert.equal(m.pick,0,name+' 未复位拾取');
  assert.equal(m.sway,0,name+' 未复位风力');
  if(pick!=null)assert(m.m.every(code=>(code>>5)===pick),name+' 拾取错位');
  for(let i=0;i<3*v;i+=3){
    assert(Number.isFinite(m.p[i]+m.p[i+1]+m.p[i+2]+m.c[i]+m.c[i+1]+m.c[i+2]+m.w[i/3]));
    near(Math.hypot(m.n[i],m.n[i+1],m.n[i+2]),1,name+' 法线 '+i,.0001);
    if(i%9)continue;
    const x=m.p[i+3]-m.p[i],y=m.p[i+4]-m.p[i+1],z=m.p[i+5]-m.p[i+2];
    const a=m.p[i+6]-m.p[i],b=m.p[i+7]-m.p[i+1],d=m.p[i+8]-m.p[i+2];
    assert(Math.hypot(y*d-z*b,z*a-x*d,x*b-y*a)>1e-7,name+' 零面积 '+i);
  }
  stats.checks[name]=v/3;return m;
};
load('js/atelier');load('art/meshes/castleThermoscope');
const pipe=mesh('backPipe',B.thermalPipe,165);
const meter=mesh('dial',B.heatingMeter,165);
const asset=P.ATELIER.model('castleThermoscope');
stats.dialFaces=asset.f.length/4;
assert(stats.dialFaces<=1580,'表头资源预算');
const housingR=5.36*Math.cos(Math.PI/40); // 此高度玻璃截面的最小内切圆
const lp=(x,y,z)=>[c*(x-u)+s*(y-v),-s*(x-u)+c*(y-v),z];
let start=Infinity,end=-Infinity,glass=Infinity,post=Infinity;
const ySeat=-4.7-.156*(4*.77/Z);
for(let i=0;i<pipe.p.length;i+=3){
  const [x,y,z]=lp(pipe.p[i],pipe.p[i+1],pipe.p[i+2]);
  if(Math.abs(z-5.43)<.073)start=Math.min(start,ySeat-y);
  end=Math.max(end,y);
  if(y>-4.82)post=Math.min(post,Math.hypot(x-.6,y+4.7,(z-6.616)/Z));
  glass=Math.min(glass,housingR-Math.hypot(x,y));
}
assert(start<0&&start>-.016,'测温管应嵌入接头 '+start);
assert(end>-4.78&&end<-4.7&&post<.065,'上端与铜套分离');
assert(glass>.19,'背管顶到玻璃 '+glass);
stats.pipe={glass,post,insert:-start};
const branch=mesh('branch',m=>R.glassClimber(m,frame.P,{season:'spring'}),0);
const bench=mesh('bench',m=>B.glasshouseBench(m,(x,y,z)=>[x,y,z]),0);
const housing=mesh('housing',m=>R.ventHousing(m,frame),165);
const feed=mesh('feed',m=>R.glassFeed(m,frame),165);
const windowAngle=frame.heading(11),nx=Math.cos(windowAngle),ny=Math.sin(windowAngle);
const vine=[];
for(let i=0;i<branch.p.length;i+=3){
  const dx=branch.p[i]-u,dy=branch.p[i+1]-v,z=branch.p[i+2];
  const side=-dx*ny+dy*nx,d=dx*nx+dy*ny;
  if(Math.abs(side)<.96&&d>4.526&&d<6.005&&z<10.94)vine.push(z);
}
assert(vine.length,'气窗下没有藤蔓');
stats.vineHeight=Math.max(...vine);
assert(stats.vineHeight<7.73,'过窗藤蔓侵入开扇轨迹 '+stats.vineHeight);
let closed,prev,counts;
const steady=[];
for(let k=0;k<=48;k++){
  const t=1-k/24;
  const panes=[];
  const model=mesh('moving',m=>{
    const quad=m.quad;
    m.quad=function(a,b,c,d,color,mat){
      if(mat===MAT.glass)panes.push([a,b,c,d]);
      return quad.call(this,a,b,c,d,color,mat);
    };
    B.heatingLink(m,t);
  },165);
  assert.equal(panes.length,8);
  const count=model.p.length;
  if(k)assert.equal(count,counts,'中间姿态拓扑变化');else counts=count;
  const corner=[panes[0][0],panes[1][3],panes[2][1],panes[3][2]];
  for(const [i,h] of [[1,10],[3,12]])near(gap(corner[i],frame.skin(h,3)),0,'气窗合页偏移');
  const points=panes.flat();
  if(!k)closed=points;
  for(let i=0;i<points.length;i++){
    for(let j=0;j<i;j++){
      const err=Math.abs(gap(points[i],points[j])-gap(closed[i],closed[j]));
      stats.maxError=Math.max(err,stats.maxError);assert(err<1e-7,'气窗被拉伸');stats.panes++;
    }
  }
  const open=gap(corner[0],frame.skin(10,2));
  if(k)assert(open>prev,'冷档应加大开口');
  prev=open;
  for(let i=0;i<6;i++){
    const {point}=R.ventMotion(frame,t,i),p=point(0,0,0),hinge=frame.P(40*i/6,1.016,14.826+frame.rise);
    near(gap(hinge,p),0,'风叶轴偏移');
    const tip=point(-.762,0,.896);
    near(gap(tip,p),Math.hypot(.762,.896),'风叶长度');
    const radial=Math.hypot(tip[0]-u,tip[1]-v);
    stats.spindleGap=Math.min(stats.spindleGap,radial-.127);
    if(!i&&k%24===0)stats.tip.push([radial,tip[2]]);
    stats.rim++;
  }
  const blades=mesh('blades',m=>R.ventBlades(m,frame,t),0);
  for(let j=0;j<blades.p.length;j+=3){
    const [x,y,z]=relative(blades.p[j],blades.p[j+1],blades.p[j+2]);
    const r=Math.hypot(x,y);
    if(r<.29)continue; // 跳过中心的滑套
    let delta=(Math.atan2(y,x)-frame.door)/Math.PI*3;
    delta=Math.abs(delta-Math.round(delta))*Math.PI/3;
    stats.bladeGap=Math.min(stats.bladeGap,r*Math.sin(Math.PI/6-delta));
    assert(z>14.651+frame.rise&&z<18.15+frame.rise,'风叶超出轴座或雨帽高度');
    if(z>17.67+frame.rise)assert(r>.659,'开合中与雨帽相撞');
  }
  stats.poses++;
  if(k%24===0){
    stats.fenestration.push(open);
    const cached=new Mesh();
    P.g3.detail(cached,'heat-vent-'+t,q=>B.heatingLink(q,t),165);
    assert.deepEqual([...cached.m],[...model.m]);
    for(let i=0;i<count;i++)near(cached.p[i],model.p[i],'缓存坐标',.00001);
    steady.push({t,model});
  }
}
assert(stats.bladeGap>.001&&stats.spindleGap>.08,'转叶相交 '+JSON.stringify(stats));
assert(stats.tip[0][0]<stats.tip[1][0]&&stats.tip[1][0]<stats.tip[2][0]);
const target=process.argv.indexOf('--export');
if(target>0){
  const dir=process.argv[target+1];fs.mkdirSync(dir,{recursive:true});
  const write=(name,m)=>{
    const positions=[];
    for(let j=0;j<m.p.length;j+=3){
      const [x,y,z]=relative(m.p[j],m.p[j+1],m.p[j+2]);
      positions.push(c*x+s*y,-s*x+c*y,z/Z);
    }
    const data={positions,colors:m.c,materials:m.m};
    fs.writeFileSync(path.join(dir,name+'.json'),JSON.stringify(data,(k,v)=>typeof v==='number'?+v.toFixed(7):v));
  };
  for(const {model,t} of steady)write('tilt'+t,model);
  write('dial',meter);write('backPipe',pipe);
  write('flues',feed);write('housing',housing);
  const frame0=new Mesh();
  R.greenDoor(frame0,{livePots:true,season:'spring'});
  write('structure',frame0);
}
console.log(JSON.stringify(stats,null,2));
