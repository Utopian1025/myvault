// node scripts/test-station-chart.cjs
// 将观测屋实物的三角网与纸上坐标逐角对应，验证折过桌边后没有叠面、开口或指错岸线。
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const assert=require('node:assert/strict');
const ctx=vm.createContext({window:{},Math,performance,console});
const P=require('./load-landscapes.cjs')(ctx),D=P.DEST;
vm.runInContext(fs.readFileSync(path.join(__dirname,'../renderer/js/stationChart.js'),'utf8'),ctx);
const id='antarctic',map=P.STATION_CHART.plan(D);
assert.ok(map.shore.length>180&&map.edge.length>40);
let banks=0;
for(const [x,y] of map.shore){
  const dx=(x-117)/3.53,dy=(y-110)/3.31;
  assert.ok(D.inside(24+dx*.999,24+dy*.999,0,id));
  assert.ok(!D.inside(24+dx*1.001,24+dy*1.001,0,id));
}
for(const [x,y] of map.edge){
  const u=(x-117)/3.53+24,v=(y-110)/3.31+24;
  assert.ok(D.depth(id,u,v-.25)>.001&&D.depth(id,u,v)<.003,JSON.stringify({u,v}));
  banks++;
}
const home=D.landmark(id);
assert.deepEqual(map.lodge,map.xy(home.u,home.v));
assert.deepEqual(map.track,D.roads(id).map(q=>map.xy(...q)));
assert.deepEqual(map.lamps,D.lamps(id).map(q=>map.xy(...q)));
let totals;
for(const season of ['summer','winter']){
  const m=D.build(id,{season,snow:season==='winter'});
  // 检查站房周围所有低位雪面。正墙的圆角和挑出的柱脚另看一道，防止局部顶点钻回屋内。
  const base=D.surfZ(id,home.u,home.v),X=3.697,Y=2.91;
  let apron=0,outside=Infinity;
  const snow=M=>Math.floor(M/32)===D.PK.lmk&&M%32===P.g3.MAT.snow;
  for(let i=0;i<m.m.length;i+=3){
    if(!snow(m.m[i]))continue;
    const q=t=>[m.p[3*t]-home.u,m.p[3*t+1]-home.v,m.p[3*t+2]-base];
    const face=[q(i),q(i+1),q(i+2)];
    if(face.every(([,,z])=>z>1.81))continue;
    // 每一个低矮三角面都必须完整留在前墙或侧墙外。包含顶点，也包含跨角的边。
    const gap=Math.max(...[[1,0,X],[-1,0,X],[0,1,Y],[0,-1,Y]].map(([u,v,w])=>
      Math.min(...face.map(([x,y])=>x*u+y*v-w))));
    assert(gap>=.029,JSON.stringify({i,face,gap}));
    outside=Math.min(outside,gap);apron++;
  }
  assert.ok(apron>3100);
  console.log(season,'屋外雪坡',apron,'最小净距',+outside.toFixed(5));
  const points=new Map(),edges=new Map(),keys=new Set();
  let area=0,faces=0,border=0,front=0,top=0;
  const chart=i=>m.w[i]<=-458752&&m.w[i]>-524288&&m.m[i]%32===P.g3.MAT.cloth;
  for(let i=0;i<m.w.length;i+=3){
    if(!chart(i))continue;
    const uv=[];
    for(let j=i;j<i+3;j++){
      assert.ok(chart(j));
      const k=-m.w[j]-458752;
      const xyz=Array.from(m.p.slice(j*3,j*3+3)),normal=m.n.slice(j*3,j*3+3);
      assert.ok(Math.abs(Math.hypot(...normal)-1)<.003);
      if(Math.abs(normal[2])<.27)front++;
      if(normal[2]>.92)top++;
      keys.add(m.m[j]>>5);
      assert.ok(Number.isInteger(k));
      if(points.has(k))assert.deepEqual(points.get(k),xyz,'纸缝断开');
      else points.set(k,xyz);
      uv.push([k%256,k>>8,k]);
    }
    const [a,b,c]=uv;
    const winding=(b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1]);
    assert.ok(winding>0,'纸上的纬线反向');
    area+=winding/2;faces++;
    for(const [u,v] of [[a,b],[b,c],[c,a]]){
      const edge=[u[2],v[2]].sort((a,b)=>a-b).join();
      edges.set(edge,(edges.get(edge)||0)+1);
    }
  }
  assert.equal(area,255*255,'图面没有铺满纸张');
  assert.ok(faces>1000&&front>200&&top>200);
  assert.equal(keys.size,1);
  for(const [pair,count] of edges){
    if(count===2)continue;
    assert.equal(count,1);
    const [u,v]=pair.split(',').map(Number);
    assert.ok([0,255].some(t=>u%256===t&&v%256===t||u>>8===t&&v>>8===t),'内部有开口');
    border++;
  }
  const row={faces,front,top,border,area,verts:points.size,banks,shore:map.shore.length};
  if(totals)assert.deepEqual(row,totals);
  totals=row;
  console.log(season,JSON.stringify(row));
}
