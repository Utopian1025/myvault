// node scripts/test-tide-patina.cjs [--inventory]
// 实际网格的材质普查。面积按等比格计算，包含未露出的背面，不能代替屏幕观感。
// --inventory 仅用于保留修改前的基线，不执行修后门带、接缝和预算断言。
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
require('node:os').setPriority(16);
const P={},ctx=vm.createContext({window:{PP:P}});
for(const name of ['isle3d','airways','tideway','tideCar','tideBridge','tideStop','tideMarks']){
  vm.runInContext(fs.readFileSync(path.join(__dirname,'../renderer/js/'+name+'.js'),'utf8'),ctx);
}
const {g3:G,TIDE_CAR:C,TIDESTOP:S,TIDE_BRIDGE:B,TIDEMARKS:A,TIDEWAY:T}=P,K=T.K,M=G.MAT;
const audit=process.argv.includes('--inventory'),rows={},joints=[];
const {abs,min,max,hypot}=Math;
function material(label,m,cap){
  const {p,c}=m;
  let metal=0,gold=0,glow=0,longest=0;
  for(let j=0;j<p.length;j+=9){
    const k=m.m[j/3]&31;
    if(k!==M.metal&&k!==M.glow)continue;
    const x=p[j+3]-p[j],y=p[j+4]-p[j+1],z=(p[j+5]-p[j+2])/K;
    const a=p[j+6]-p[j],b=p[j+7]-p[j+1],d=(p[j+8]-p[j+2])/K;
    const area=.5*hypot(y*d-z*b,z*a-x*d,x*b-y*a);
    if(k===M.glow){glow+=area;continue;}
    metal+=area;
    // 只统计亮暖色的金属，不会把晨光、信号灯、木材或麦草算成金属。
    const col=i=>(c[j+i]+c[j+i+3]+c[j+i+6])/3;
    const r=col(0),g=col(1),blue=col(2);
    if(r>.73&&g>.549&&r-g>.07&&g-blue>.122){
      gold+=area;
      longest=max(longest,hypot(x,y,z),hypot(a,b,d),hypot(a-x,b-y,d-z));
    }
  }
  rows[label]={triangles:p.length/9,metal,gold,longest,glow};
  if(!audit)assert(p.length/9<=cap,label+' 面数超过原限额');
}
function edges(m,x,y,left,right){
  const h=new Set();
  for(let j=0;j<m.p.length;j+=3){
    const a=abs(m.p[j]),b=abs(m.p[j+1]),z=m.p[j+2];
    if(abs(a-x)<.0001&&abs(b-y)<.0001&&z>left&&z<right)h.add(z);
  }
  return [...h].sort((a,b)=>a-b);
}
const body=C.body(),leaf=C.motion(),mirror=C.body({lod:2});
material('body',body,49500);material('door',leaf,2380);
material('bodyFar',C.body({lod:1}),4700);material('doorFar',C.motion({lod:1}),526);
material('mirror',mirror,1250);
// 弯栈桥不能套整面墙的板缝。读取真实顶点上与着色器共用的木纹坐标，
// 找出每片单板及梁柱纵轴，检查其沿木料生长，而非在栏面横切出一排黑影。
function wear(m,label){
  const a=m.w,p=m.p,c=m.c;
  let matched=0,shortest=1,shaded=0;
  for(let j=0;j<a.length;j+=3){
    if((m.m[j]&31)!==M.plank||a[j]>-64)continue;
    const board=Math.floor((-a[j]-64)*.5),axis=board>=64?2:board>=32?1:0;
    for(let i=0;i<3;i++){
      const k=j+i,l=j+(i+1)%3;
      if(abs(a[k]-a[l])>.00001)continue;
      const span=[0,1,2].map(t=>p[3*k+t]-p[3*l+t]);span[2]/=K;
      const length=hypot(...span);
      if(length<.29)continue;
      const d=abs(span[axis])/length;
      shortest=min(shortest,d);
      matched++;
      if(abs(c[3*k]-c[3*l])>.032)shaded++;
    }
  }
  if(!audit){
    assert(matched>120&&shortest>.6,label+' 木料没有顺着真实纵轴 '+shortest);
    assert(shaded>35,label+' 木板磨损层消失');
  }
  return {matched,shortest,shaded};
}
const timber={},hoists={};
// 只取井壁石料和吊笼，不含后方楼墙或前面站台的铺石。确认一件一纹、灯罩未穿进导轮。
for(const st of T.stops){
  const id=st.key,o={side:1,height:st.height,season:'summer'};
  const station=S.mesh(id,o);
  material(id,station,27000);material(id+'Far',S.mesh(id,{...o,lod:1}),1800);
  if(!st.flat){
    const z=st.height*.5,cab=S.cage(id,{...o,z});
    material(id+'Cabin',cab,2600);
    const stones=[],floor=new Set(),lantern=[Infinity,-Infinity];
    let cut=0,rail=Infinity,roller=-Infinity;
    for(let j=0;j<station.m.length;j++){
      const mat=station.m[j],p=3*j;
      if((mat>>5)!==8132||(mat&31)!==M.stone||station.p[p+2]<4||station.p[p+2]>12.6)continue;
      if(abs(station.p[p])>2.6||station.p[p+1]<9.4||station.p[p+1]>14)continue;
      stones.push(j);
      if(station.w[j]>=0)cut++;
    }
    for(let j=0;j<cab.m.length;j++){
      const mat=cab.m[j]&31,x=abs(cab.p[j*3]),y=abs(cab.p[j*3+1]-T.LIFT),h=cab.p[j*3+2]-z;
      if(mat===M.plank&&abs(h-.007)<.0001&&cab.w[j]<-64)floor.add(Math.floor((-cab.w[j]-64)/2));
      if(mat===M.glow){
        lantern[0]=min(lantern[0],h);lantern[1]=max(lantern[1],h);
        rail=min(rail,1.835-x);
      }
      // 由轮轴外端的断面反查整片轮缘，包括较宽的内圈。不能把灯罩自己的铜沿归给滚轮。
      if(mat===M.metal&&abs(x-1.806)<.00001&&y<.258&&h>6){
        const a=3*(j-j%3);
        roller=max(roller,cab.p[a+2]-z,cab.p[a+5]-z,cab.p[a+8]-z);
      }
    }
    if(!audit){
      assert(stones.length>900&&cut===0,id+' 柱础被二次切缝 '+stones.length+'/'+cut);
      assert(floor.size===9&&[...floor].every(n=>n>=32&&n<64),id+' 厢内木纹与板面不符');
      assert(roller>7&&roller<lantern[0]-.1&&rail>.003,id+' 灯罩与导轨或滑轮相交');
      assert(lantern[0]<8.738&&lantern[1]>8.738,id+' 灯芯离开罩内');
    }
    hoists[id]={stones:stones.length,cut,floor:floor.size,lantern,roller,rail};
  }
  const bridge=B.make(st);
  material(id+'Bridge',bridge,13000);
  timber[id]=wear(bridge,id);
}
for(const id of ['entry','end','sound'])material(id,A.mesh(id,1),1400);
// 检查两端门扇下沿的金属防踢条和窗台木板，倒影也须与实际相同。
for(const [name,a,b] of [['脚线',3,3.4],['木衬',4.9,5.25]]){
  const side=edges(body,1.603,name==='脚线'?3.132:3.139,a,b);
  const door=edges(leaf,name==='脚线'?1.623:1.627,3.258,a,b);
  const water=edges(mirror,1.627,3.245,a,b);
  const diff=abs((name==='脚线'?side[0]:side.at(-1))-door[0]);
  joints.push({name,side,door,water,diff});
  if(!audit){
    assert(diff<.0001&&abs(door[0]-water[0])<.0001,name+' 门带错位 '+JSON.stringify(joints.at(-1)));
    if(name==='脚线')assert(abs(side[1]-door[1])<.0001&&abs(side[1]-water[1])<.0001);
  }
}
if(!audit){
  assert(rows.mirror.glow>0&&rows.entry.glow>0&&rows.door.glow>0,'灯芯与进站指针被误删');
  assert(rows.body.longest<1.1&&rows.door.longest<1.1,'车厢又出现贯通的亮金带');
}
// 两侧弯木应当相对椅子中线对称。直接抽出接地的支脚边线；旧版把一侧内面
// 推向外方 .084，成了左边在椅腿外贴片、右边在椅芯里贴片的两种结果。
const onboard=rows.body.triangles+2*C.trucks().p.length/9+rows.door.triangles;
if(!audit)assert(onboard<=52000,'含两转向架和活动门的近车总面数');
const footings=[];
for(const s of C.seats){
  const strips=new Set(),c=Math.cos(s.yaw),v=Math.sin(s.yaw);
  for(let j=0;j<body.m.length;j++){
    if(body.m[j]!==32*(8140+s.id)+M.plank||abs(body.p[j*3+2]-C.floor)>1e-6)continue;
    const x=body.p[j*3]-s.x,y=body.p[j*3+1]-s.y;
    strips.add(+(-x*v+y*c).toFixed(5));
  }
  const edges=[...strips].sort((a,b)=>a-b);
  if(!audit)assert.deepEqual(edges,[-.446,-.362,.362,.446],'坐凳两侧脚件偏置 '+s.id);
  footings.push(edges);
}
// 信号的弧形遮雨罩和灯壳在同一接缝上相交。罩子上半圈每一条边有
// 灯壳前、后和雨罩三片实面，不能用接近但不共线的圆柱蒙混过关。
function canopy(side){
  const marker=A.mesh('entry',side),lines=new Map();
  for(let k=0;k<marker.p.length;k+=9){
    const ids=[k,k+3,k+6].map(i=>{
      const x=marker.p[i],y=marker.p[i+1],z=(marker.p[i+2]-7.374)/K;
      if(abs(x+.274)>.000001||z<-.000001||abs(hypot(y,z)-.514)>.000001)return null;
      return +Math.acos(max(-1,min(1,y/.514))).toFixed(5);
    });
    for(let n=0;n<3;n++){
      const a=ids[n],b=ids[(n+1)%3];
      if(a===null||b===null||a===b)continue;
      const k=min(a,b)+'/'+max(a,b);
      lines.set(k,1+(lines.get(k)||0));
    }
  }
  const joined=[...lines.values()].filter(q=>q===3).length;
  if(!audit)assert.equal(joined,12,'雨罩和铸壳有断边');
  return joined;
}
const joined=[canopy(-1),canopy(1)];
console.log(JSON.stringify({audit,rows,joints,footings,joined,onboard,timber,hoists},(k,v)=>typeof v==='number'?+v.toFixed(5):v));
