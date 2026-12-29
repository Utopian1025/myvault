// node --expose-gc scripts/test-depth-kiln-lane.cjs OUT [--dense]
// 琥珀庭两道过街窑桥、滤泥坡的地脚、晾坯和环行。只带入本次创建的空白地形。
'use strict';
const fs=require('node:fs'),path=require('node:path'),{strict:assert}=require('node:assert');
const {P,load}=require('./inspect-traveler.cjs')();
for(const mod of ['fort_city','botany','depthEco','watershed','depthLand','depthRelief','depthLinks',
  'depthMap','depthCache','depthHearth','depthWind','depthWalk','depthAir'])load(mod);
const {abs,min,max,hypot,sin,cos,tan,PI}=Math;
const folder=process.argv[2],dense=process.argv.includes('--dense');
const G=P.g3,E=P.DEPTH_ECO,D=P.DEPTH_LAND,W=P.DEPTH_WALK,A=P.DEPTH_LINKS,H=P.DEPTH_HEARTH;
const test={dense,issues:[],failed:0},began=performance.now();
function check(ok,...detail){if(!ok){test.failed++;if(test.issues.length<13)test.issues.push(detail);}}
load('depthLight');
const N=dense?37:9,ranges=[];
const code=P.geometryModules.depthHearth.toString().replace('P.DEPTH_HEARTH={build,dyn',`
  const under=skirts,tie=pegTie;
  ranges.straps=[];
  pegTie=(m,...args)=>{
    const start=m.p.length;
    tie(m,...args);
    ranges.straps.push({start,end:m.p.length});
  };
  skirts=(m,L,before,wells,ash)=>{
    ranges.mantle={before,bases:m.c.slice(0,before*3),wells,ash};
    return under(m,L,before,wells,ash);
  };
  for(const [name,call] of [['pier',pierStone],['bed',settle],['shade',dryingShade],['tile',potLane],['aprons',aprons],['scree',scree],['spores',sporeBank]]){
    const tap=(m,...args)=>{
      const start=m.p.length,first=args[0].solids.length,out=call(m,...args),last=args[0].solids.length;
      ranges.push({start,end:m.p.length,name,first,last});return out;
    };
    if(name==='pier')pierStone=tap;else if(name==='bed')settle=tap;else if(name==='tile')potLane=tap;else if(name==='aprons')aprons=tap;else if(name==='scree')scree=tap;else if(name==='spores')sporeBank=tap;else dryingShade=tap;
  }
  P.DEPTH_HEARTH={dryMud,build,dyn`);
new Function('window','ranges','('+code+')()')({PP:P},ranges);
const L=D.level('hearth'),m=new G.Mesh(),V=P.DEPTH_HEARTH;
P.DEPTH_ART.build(m,L);const floorCount=m.m.length,original=m.c.slice();
const data=V.build(m,L),shade=P.DEPTH_LIGHT.apply({},L,L.start,{}).vale.sheds;
assert.equal(data.piers.length,4);assert.equal(data.beds.length,3);
assert.equal(shade.length,124);
assert.equal(ranges.length,10);
const canopy=ranges.find(q=>q.name==='spores'),veil=test.caps={all:0,curled:0,leak:0};
for(let i=0;i<m.m.length;i+=3){
  if(m.w[i]!==-992)continue;
  const id=m.m[i]%32;
  if(id===G.MAT.plaster){veil.leak++;continue;}
  if(id!==G.MAT.flat)continue;
  if(i*3<canopy.start||i*3>=canopy.end||m.w[i+1]!==-992||m.w[i+2]!==-992)veil.leak++;
  if(m.n[i*3+2]<-.04)veil.curled++;
  veil.all++;
}
check(veil.leak===0&&veil.all>300&&veil.curled>31,'伞菌覆皮与菌褶范围',veil);
// 用真实相交而非两团包围盒。蕨的叶根插入菌柄后，最早只看得到一点青光。
const geometry=require('./surface-contact.cjs'),stem=[],leaves=[];
for(let i=canopy.start;i<canopy.end;i+=9){
  const w=m.w[i/3],mat=m.m[i/3]%32;
  if(mat===G.MAT.flat&&(w===-994||w===-992))stem.push(geometry.face(m.p,i));
  if(mat===G.MAT.leaf&&w>=2097152&&w<4194304)leaves.push(geometry.face(m.p,i));
}
const blocked=test.leafTouches={stems:stem.length,leaves:leaves.length,checks:0,hits:0,locations:[]};
stem.sort((a,b)=>a.x-b.x);
for(const a of leaves)for(const b of stem){
  if(b.x>a.X+.002)break;
  if(a.x>b.X+.002||a.y>b.Y+.002||b.y>a.Y+.002||a.z>b.Z+.002||b.z>a.Z+.002)continue;
  blocked.checks++;
  if(!geometry.touches(a,b,.002))continue;
  blocked.hits++;
  const [u,v,w]=b.a;
  if(!blocked.locations.some(p=>hypot(p.u-u,p.v-v)<.724))
    blocked.locations.push({a:a.i,b:b.i,u,v,z:w*geometry.K});
}
check(blocked.stems>11000&&blocked.leaves>420&&!blocked.hits,'蕨根或叶片穿过实菌伞',blocked);
const pier=test.pier={total:0,maxGap:-1e5,side:0,origin:0,triangles:0};
const bank=test.bank={total:0,maxGap:-1e5,triangles:0,clear:1e5,hits:0,warn:0,high:0,steps:data.pavers.length};
const route=test.route={routes:0,samples:0,blocked:0};
const p=m.p,lerp=(a,b,t)=>a+t*(b-a),height=(x,y)=>L.ground(x,y);
function buried(k,work){
  for(let j=0;j<=N;j++){
    const u=lerp(p[k],p[k+3],j/N),v=lerp(p[k+1],p[k+4],j/N),z=lerp(p[k+2],p[k+5],j/N);
    const gap=z-height(u,v);
    work.total++;work.maxGap=max(work.maxGap,gap);
    check(gap<=-.062,'承台有透缝',u,v,z,gap);
  }
}
const stone=ranges.filter(x=>x.name==='pier');
for(const [id,line] of stone.entries()){
  const point=data.piers[id];
  for(let j=0;j<8;j++)buried(line.start+j*18,pier);
  for(let j=0;j<4;j++)pier.origin=max(pier.origin,abs(point[j]-shade[108+4*id+j]));
  for(let j=line.start;j<line.end;j+=3){
    const side=hypot(p[j]-point[0],p[j+1]-point[1]);
    pier.side=max(pier.side,side);check(side<1.157,'肩石过宽',point,j);
  }
  pier.triangles+=(line.end-line.start)/9;
}
check(pier.origin<.000011,'桥影与地脚脱开',pier.origin);
const shell=test.outcrops={count:0,total:0,maxGap:-1e6,roof:1e6,track:1e6,offset:0,shaded:0};
const fringe=ranges.find(q=>q.name==='aprons');
shell.rays=0;
function checkFoldedEdge(j){
  const k=j%9===6?j-6:j+3;
  const X=p[j],Y=p[j+1],Z=p[j+2],dx=p[k]-X,dy=p[k+1]-Y,dz=p[k+2]-Z;
  shell.rays++;
  for(let i=fringe.start;i<fringe.end;i+=9){
    const x=p[i],y=p[i+1],z=p[i+2];
    const ax=p[i+3]-x,ay=p[i+4]-y,az=p[i+5]-z,bx=p[i+6]-x,by=p[i+7]-y,bz=p[i+8]-z;
    const gx=dy*bz-dz*by,gy=dz*bx-dx*bz,gz=dx*by-dy*bx;
    const den=ax*gx+ay*gy+az*gz;if(abs(den)<1e-10)continue;
    const cx=X-x,cy=Y-y,cz=Z-z,u=(cx*gx+cy*gy+cz*gz)/den;if(u<0||u>1)continue;
    const fx=cy*az-cz*ay,fy=cz*ax-cx*az,fz=cx*ay-cy*ax;
    const v=(dx*fx+dy*fy+dz*fz)/den;if(v<0||v+u>1)continue;
    const t=(bx*fx+by*fy+bz*fz)/den;
    if(t>.0001&&t<.9999)check(false,'矿皮翻折穿插',j,k,i,t);
  }
}
const walls=L.solids.slice(fringe.first,fringe.last);
shell.count=walls.length;shell.faces=(fringe.end-fringe.start)/9;
check(walls.length===4&&shell.faces<950,'旧泉口的位置、构造或用量异常',shell);
for(let j=fringe.start;j<fringe.end;j+=3){
  const x=p[j],y=p[j+1],z=p[j+2];
  if(dense)checkFoldedEdge(j);
  const gap=height(x,y);
  check(gap!=null&&L.water(x,y)==null,'旧壁砌到虚空或占据水面',x,y);
  let best=Infinity;
  for(const wall of walls)if(wall.z<=z&&wall.z+wall.h>=z)best=min(best,hypot(wall.u-x,wall.v-y)-wall.r);
  shell.offset=max(shell.offset,best);
  check(best<=.167,'侧谷有可走进石芯的位置',x,y,z,best);
  shell.roof=min(shell.roof,L.roof(x,y)-z);
  shell.track=min(shell.track,L.clear(x,y));
  if((j-fringe.start)%9===0&&z<gap-.562&&p[j+5]<height(p[j+3],p[j+4])-.562)buried(j,shell);
}
const {before,bases,wells,ash}=ranges.mantle;
check(before===floorCount&&wells.length===21,'没有测全泉孔和烟筒',before,floorCount,wells.length);
check(ash.length===74&&ash.every(w=>w[2]),'旧泉脚不能冒烟、发亮或漏填',ash.length);
// 从实际的每个泉眼、灯位和池面复算照度。口沿保留暖色，肩部不应整排打满。
const holes=L.hearthData.vents.filter(v=>v[3]===2);
const power=test.thermal={count:holes.length,peak:0,foot:0,line:0,unlit:0};
for(const v of holes){
  const source=L.hearthData.wicks.filter(w=>w[0]===v[0]&&w[1]===v[1]&&w[2]===v[2]);
  const foot=L.ground(v[0],v[1]);
  if(source.length!==1||foot==null){power.unlit++;continue;}
  const gain=source[0][3],dz=(v[2]-foot)*.4081272;
  power.peak=max(power.peak,gain);
  power.foot=max(power.foot,gain/(1+dz*dz*1.271));
  for(let i=0;i<18;i++){
    const s=i*PI/9,x=v[0]+.58*cos(s),y=v[1]+.58*sin(s);
    let l=0;
    for(const w of holes){
      const e=L.hearthData.wicks.find(t=>t[0]===w[0]&&t[1]===w[1]&&t[2]===w[2]);
      if(!e)continue;
      const d=(w[2]-v[2]*.513-foot*.487)*.4081272;
      l+=e[3]/(1+1.271*((x-w[0])**2+(y-w[1])**2+d*d));
    }
    power.line=max(power.line,l);
  }
  check(gain>.38&&gain<.96,'泉眼亮度越界',v,gain);
}
check(power.count>=6&&power.unlit===0&&power.foot<.51&&power.line<.921,'泉眼或地面过亮',power);
const slope=test.slope={wells:wells.length,old:ash.length,touched:0,extent:0,wet:0,cold:0};
for(let j=0;j<floorCount;j++){
  const k=j*3;
  const change=arr=>abs(bases[k]-arr[k])+abs(bases[k+1]-arr[k+1])+abs(bases[k+2]-arr[k+2]);
  if(change(m.c)>=.00001){
    const distance=sources=>min(...sources.map(([[x,y]])=>hypot(p[k]-x,p[k+1]-y)));
    const w=distance(wells),a=distance(ash),d=min(w,a);
    if(a<w)slope.cold++;else slope.wet++;
    slope.touched++;slope.extent=max(slope.extent,d);
    check(d*d<=45.0001&&L.clear(p[k],p[k+1])>.38&&m.m[j]%32===G.MAT.soil,'泉迹越界',p[k],p[k+1],d);
  }
  if(change(original)<.00001)continue;
  shell.shaded++;
  const mat=m.m[j]%32;
  check(mat===G.MAT.rock||mat===G.MAT.soil,'阴影涂到别的材料',mat);
  check(walls.some(b=>hypot(p[k]-b.u,p[k+1]-b.v)<=4.4*(b.r+.09)),'阴影越界',p[k],p[k+1]);
}
check(slope.wet>100&&slope.cold>200&&slope.extent>=2,'坡上湿痕丢失',slope);
check(shell.shaded>100&&shell.track>4&&shell.roof>6.6&&shell.total>39*N,'泉肩支承、顶面或投影不足',shell);
const bed=ranges.find(q=>q.name==='bed'),shadeArea=ranges.find(q=>q.name==='shade');
bank.triangles=(bed.end-bed.start)/9;
const blockers=L.solids.slice(bed.first,bed.last);
for(let j=bed.start;j<bed.end;j+=3){
  const x=p[j],y=p[j+1],z=p[j+2],h=z-height(x,y);
  const d=L.clear(x,y);
  if(h<.298)continue;
  const covered=blockers.some(a=>hypot(a.u-x,a.v-y)<a.r+.363&&a.z<=z+.137&&a.z+a.h>=z-.113);
  bank.clear=min(bank.clear,d);bank.high=max(bank.high,h);
  if(j<shadeArea.start){
    if(!covered)bank.hits++;
    check(covered,'压槽外角能走进',x,y,z);
  }else if(!covered){bank.warn++;check(false,'晾棚的挡雨条没有挡住头顶',x,y,z);}
  check(d>3.161,'挡住了路',x,y,z,d);
}
// 分开查四道麻带；每条要绕到前杠、碰到棚布，垂端也不能脱节。
const loom=test.loom=[];
assert.equal(ranges.straps.length,4);
const beam=[],cloth=[];
for(let i=shadeArea.start;i<shadeArea.end;i+=9){
  if(ranges.straps.some(({start,end})=>i>=start&&i<end))continue;
  const medium=m.m[i/3]%32;
  if(medium===G.MAT.plank)beam.push(geometry.face(p,i));
  if(medium===G.MAT.cloth&&i>ranges.straps.at(-1).end)cloth.push(geometry.face(p,i));
}
for(const {start,end} of ranges.straps){
  const cord=[],touch=(a,b)=>geometry.touches(a,b,.001);
  for(let i=start;i<end;i+=9)cord.push(geometry.face(p,i));
  const b=cord.filter(f=>beam.some(g=>touch(f,g))).length,c=cord.filter(f=>cloth.some(g=>touch(f,g))).length;
  const joined=new Set([cord[0]]);
  for(const f of joined)for(const g of cord)if(!joined.has(g)&&touch(f,g))joined.add(g);
  const bad=cord.filter(f=>hypot(...f.normal)<1e-8).length;
  const row={b,c,total:cord.length,connected:joined.size,bad};
  loom.push(row);
  check(b&&c&&joined.size===cord.length&&bad===0,'棚口系带未绕住前梁、棚布，或端部悬空',row);
}
const below=bed.start;
for(let i=below;i<shadeArea.start;i+=9){
  const a=p[i+2]-height(p[i],p[i+1]),b=p[i+5]-height(p[i+3],p[i+4]);
  if(a<=-.207&&b<=-.207)buried(i,bank);
}
check(bank.steps>9&&bank.total>=24*(N+1),'缺止滑陶片或支承样点',bank);
const bench=data.yards[4],q=(x,y)=>{
  const u=bench.p[0]-sin(bench.a)*x+cos(bench.a)*y,v=bench.p[1]+cos(bench.a)*x+sin(bench.a)*y;
  return {u,v,z:W.base(L,u,v)};
};
const circuits=[
  [[-9.96,16.76],[-9.92,12.234],[-2.18,11.86],[-1.966,16.52],[-9.96,16.76]],
  [[-6.3,12.44],[-6.1,9.14],[-6.3,4.11],[-5.721,2.51],[-4.931,1.833]],
  [[-1.713,1.142],[-2.881,2.971],[-5.144,2.9],[-6.794,3.617],[-7.5,9.481],[-8.136,12.264]]
];
for(const line of circuits){
  let prev=q(...line[0]);
  for(const [x,y] of line.slice(1)){
    const from=prev,end=q(x,y),n=Math.ceil(hypot(from.u-end.u,from.v-end.v)*(dense?16:5));
    for(let j=1;j<=n;j++){
      const next={u:lerp(from.u,end.u,j/n),v:lerp(from.v,end.v,j/n)};
      const open=W.canStep(L,prev,next)&&W.canStep(L,next,prev);
      route.samples++;if(!open)route.blocked++;check(open,'绕行断路',x,y,next);
      prev=next;
    }
  }
  route.routes++;
}
// 碎矿、筛渣不能靠面色假接地。三角扇的底沿按投影在真实地面重采，中心超过
// 止滑踏面的单块要有实体，三组生活近路与双轮的间距也从实际重装后的几何算。
const tiles=ranges.find(x=>x.name==='tile'),loose=ranges.find(x=>x.name==='scree');
const stones=L.solids.slice(loose.first,loose.last),talus=test.talus={
  total:0,maxGap:-1e5,clear:1e4,anchors:stones.length,shards:0,chips:0,maxRise:0,faces:(loose.end-loose.start)/9
};
const heads=new Set();
const fired=test.tiles={total:0,maxGap:-1e5,broken:0,maxRise:0,rims:(tiles.end-tiles.start)/63};
for(let i=tiles.start;i<tiles.end;i+=63){
  buried(i,fired);
  const neck=i+6;
  if(p[neck+2]<height(p[neck],p[neck+1]))fired.broken++;
}
check(fired.rims>=bank.steps*11&&fired.broken>=bank.steps,'止滑片不见埋低的破边',fired);
for(let j=tiles.start/3;j<tiles.end/3;j++){
  const gap=p[j*3+2]-height(p[j*3],p[j*3+1]);
  fired.maxRise=max(fired.maxRise,gap);
  check(gap<.122,'旧匣钵露出过高',j,gap);
  check(m.w[j]===-994&&m.m[j]%32===G.MAT.stone,'止滑圈沿用砖缝或别的材质',j);
}
for(let i=loose.start;i<loose.end;i+=27){
  buried(i,talus);
  const cx=p[i+24],cy=p[i+25],cz=p[i+26];
  const mat=m.m[i/3]%32,id=cx+','+cy;
  if(!heads.has(id)){
    heads.add(id);
    if(mat===G.MAT.stone)talus.chips++;else talus.shards++;
  }
  const rise=cz-height(cx,cy);
  if(mat===G.MAT.stone)check(rise<.124,'陶渣高过踏步',id,rise);
  talus.maxRise=max(talus.maxRise,rise);
  for(let j=i;j<i+27;j+=3){
    const u=p[j],v=p[j+1],z=p[j+2],gap=height(u,v);
    const d=L.clear(u,v);talus.clear=min(talus.clear,d);
    check(gap!=null&&L.water(u,v)==null&&m.w[j/3]===-994,'碎石越过岸线或材料错',u,v);
    if(z-gap>.264)check(stones.some(s=>hypot(s.u-u,s.v-v)<=s.r+.061&&s.z<=z&&s.z+s.h>=z),'坍块缺实体',u,v,z);
  }
}
check(talus.shards>=11&&talus.chips>=8&&talus.anchors>1&&talus.clear>3.38&&talus.faces<1000,'碎石不足或侵入主路',talus);
const skid=test.skid={path:0,wheels:0,blocked:0,rise:0,clear:1e5,drain:0};
const center=y=>-6.603+.18*y+.682*sin(.382*y);
let prior;
for(let j=0;j<=N*8;j++){
  const y=1.746+(12.352-1.746)*j/(N*8),x=center(y);
  const slope=.18+.682*.382*cos(.382*y),span=.763*hypot(1,slope);
  const now=q(x,y);
  if(prior){
    const ok=W.canStep(L,now,prior)&&W.canStep(L,prior,now);
    skid.path++;if(!ok)skid.blocked++;
    check(ok,'筛泥槽与晒场间手推车路线被挡',x,y);
  }
  prior=now;
  for(const s of [-1,1]){
    const a=q(x+s*span,y);
    const b=q(center(y+.047)+s*span,y+.047);
    const h=height(a.u,a.v),dh=abs(h-height(b.u,b.v));
    skid.wheels++;skid.rise=max(skid.rise,dh);
    check(h!=null&&L.water(a.u,a.v)==null&&dh<.22,'车轮临空或坡度异常',a,dh);
    for(const block of L.solids)if(block.z<=h+1.57&&block.z+block.h>h+.16){
      const gap=hypot(block.u-a.u,block.v-a.v)-block.r;
      skid.clear=min(skid.clear,gap);
      check(gap>.056,'车辙穿过地上设备',a,block);
    }
  }
}
for(const [pos,r] of data.pavers){
  const a=pos[0]-bench.p[0],b=pos[1]-bench.p[1],x=b*cos(bench.a)-a*sin(bench.a),y=a*cos(bench.a)+b*sin(bench.a);
  check(abs(x-center(y))+r*1.17<.689,'止滑圈压住了车辙',x,y);
}
let level;
for(let j=0;j<=N;j++){
  const t=5.17*j/N,a=q(-3.725+t,12.87-.258*t);
  const h=height(a.u,a.v);if(j===0)level=h;
  skid.drain=level-h;check(h!=null&&h<=level+.01,'流泥倒爬坡',a,h,level);
}
check(skid.drain>1.29,'晒场流泥去向缺低坡',skid);
const weights=test.water={trials:0,high:-1e5,low:1e5,peak:0,steps:0};
for(const heat of [0,.41,1]){
  let prior=-Infinity;
  for(let i=0;i<=N;i++){
    const t=new G.Mesh(),channel=i/N,hold=t.sway;
    V.dryMud(t,data,data.beds[0].p,{heat,channel},()=>460);
    check(t.sway===hold&&t.w.every(w=>w===-992)&&t.m.every(c=>c%32===G.MAT.plaster),'料槽同材、无串色');
    const z=t.p[2]-data.beds[0].peak;
    check(z>-.274&&z<-.03&&z>=prior,'泥水穿底、倒灌或溢流',z,prior);prior=z;
    weights.high=max(weights.high,z);weights.low=min(weights.low,z);weights.trials++;
    weights.peak=max(weights.peak,t.m.length/3);
    for(let j=0;j<t.p.length;j+=3){
      const x=t.p[j],y=t.p[j+1],z=t.p[j+2];
      const b=data.beds.find(b=>hypot(b.p[0]-x,b.p[1]-y)<1.36&&abs(b.peak-z)<.418);
      check(!!b,'坯料不在槽里',x,y,z);weights.steps++;
    }
  }
}
check(weights.high-weights.low>.093&&weights.peak===457,'泥槽水位响应和湿坯面数',weights);
const copy=structuredClone(data);
check(copy.beds.length===3&&copy.piers.length===4,'后台缺槽底和桥桩');
test.triangles=(m.m.length-floorCount)/3;test.ms=performance.now()-began;
fs.mkdirSync(folder,{recursive:true});fs.writeFileSync(path.join(folder,'lane.json'),JSON.stringify(test,null,2));
console.log(JSON.stringify({...test,issues:test.issues.slice(0,1)}));
if(test.failed)process.exitCode=1;
