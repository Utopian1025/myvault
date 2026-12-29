// node scripts/test-dinner-ware.cjs 报告目录
// 在正式桌、茶台和可转向的长餐桌上取得餐具网格。相邻餐位不能侵占彼此，
// 杯耳要埋在釉层以内，勺、筷和杯脚要落桌。接触不以家具包围盒代替。
'use strict';
const fs=require('node:fs'),path=require('node:path'),{strict:assert}=require('node:assert');
const out=process.argv[2];
assert(out);fs.mkdirSync(out,{recursive:true});
const {P,load}=require('./isolated-castle.cjs')();
const {gearCrossing}=require('./vessel-crossings.cjs');
load('js/furn',s=>s.replace('  PP.FURN = {','  PP.FURN = {teaCup,teaPot,placeSetting,willowBottle,laidSpoon,'));
const {TM,teaCup,teaPot,placeSetting,willowBottle,laidSpoon,fixed}=P.FURN,{Mesh,MAT}=P.g3;
assert(teaCup&&teaPot&&placeSetting&&fixed.mealTable);
const stats={count:0,soles:0,ear:[],setting:[],pairs:0,peakRotation:0,stationDeviation:0,samples:[],errors:0};
function check(cond,type,detail){
  if(!cond){
    stats.errors++;
    if(stats.samples.length<20)stats.samples.push({type,detail});
  }
}
// 正式餐位与椅面共享实际方向。用相向两张椅面的中点求桌心，逐席检查，不在测试里重写横向间距。
const sit=P.FORT.FIX.find(item=>item.id===143).chairs;
const az=sit[1].yaw,cx=(sit[1].u+sit[4].u)*.5,cy=(sit[1].v+sit[4].v)*.5;
assert.equal(fixed.mealColumns.length,3);
assert.equal(sit.length,6);
stats.seats=[];
for(const [i,seat] of sit.entries()){
  const x=(seat.v-cy)*Math.cos(az)-(seat.u-cx)*Math.sin(az);
  const y=(seat.u-cx)*Math.cos(az)+(seat.v-cy)*Math.sin(az);
  const miss=Math.abs(fixed.mealColumns[i%3]-x);
  const facing=Math.cos(az-seat.yaw);
  stats.seats.push({i,x,y,miss,facing});
  check(miss<1e-5&&Math.abs(facing)>.999&&facing*y<-.9,'餐位不在座椅中轴前',stats.seats.at(-1));
}
const frame=(label,draw,r=0,scale=1)=>{
  const m=new Mesh(),t=new TM(m,0,0,r,0,scale);
  draw(t);
  const n=m.p.length;
  assert(n&&n%9===0&&n===m.c.length&&n===m.n.length&&n===m.m.length*3);
  assert(m.p.every(Number.isFinite)&&m.n.every(Number.isFinite)&&m.c.every(Number.isFinite),label);
  let lower=Infinity,top=-Infinity,inner=0;
  for(let j=2;j<n;j+=3){lower=Math.min(lower,m.p[j]);top=Math.max(top,m.p[j]);}
  for(let j=2;j<n;j+=3)if(m.p[j]<lower+.001)inner++;
  check(lower>=-.0008&&lower<.002&&inner>0,'悬空或沉入桌面',{label,r,scale,lower,inner});
  stats.count++;stats.soles+=inner;
  m.limits={lower,top,triangles:n/9};return m;
};
function compare(label,draw,whole=false){
  const a=frame(label,draw);
  for(let r=1;r<=3;r++){
    const scale=r===1?1:(r===2?.721:1.193),b=frame(label,draw,r,scale);
    assert.equal(a.p.length,b.p.length);
    // TM.box 方向归一化后按世界轴重新排序三角面，带盒体的整桌比较实际包络。
    // 逐件餐具没有盒体，反旋后继续按提交顺序逐顶点比较。
    const lo=[Infinity,Infinity,Infinity],hi=lo.map(x=>-x),first=lo.slice(),last=hi.slice();
    for(let j=0;j<a.p.length;j+=3){
      const [x,y,z]=b.p.slice(j,j+3).map(v=>v/scale);
      const p=r===1?[y,-x,z]:r===2?[-x,-y,z]:[-y,x,z];
      if(!whole)stats.peakRotation=Math.max(stats.peakRotation,Math.hypot(...p.map((v,k)=>v-a.p[k+j])));
      else for(let k=0;k<3;k++){
        lo[k]=Math.min(p[k],lo[k]);hi[k]=Math.max(p[k],hi[k]);
        first[k]=Math.min(a.p[k+j],first[k]);last[k]=Math.max(a.p[k+j],last[k]);
      }
    }
    if(whole)for(let k=0;k<3;k++)stats.stationDeviation=Math.max(stats.stationDeviation,Math.abs(lo[k]-first[k]),Math.abs(hi[k]-last[k]));
  }
  return a;
}
const mesh=(m,a,b)=>{
  const P=m.p.slice(a,b),I=Array.from({length:P.length/3},(_,i)=>i);
  return {at:[0,0,0],transform:{k:1,r:[1,0,0,0,1,0,0,0,1]},shape:{P,I},scale:1};
};
// 只对已确认不穿插的摆件计算真实间距。将竖直量换算为世界格后，
// 查两组顶点到对面三角的距离和两条异面边线的内部垂足。端点情形已包含在点面最短距离内。
const worldXYZ=p=>{
  const k=2.83/1.155;
  const shape=mesh({p:p.map((v,i)=>i%3===2?v/k:v)},0);
  const pts=shape.shape.P,edges=[];
  for(let j=0;j<pts.length;j+=9)for(let n=0;n<3;n++){
    const a=j+n*3,b=j+((n+1)%3)*3;
    const x=pts[a],y=pts[a+1],z=pts[a+2],u=pts[b]-x,v=pts[b+1]-y,w=pts[b+2]-z;
    const d=u*u+v*v+w*w;
    if(d>1e-16)edges.push({x,y,z,u,v,w,d});
  }
  const dist=require('./contact-surface.cjs').surface(shape,null,5);
  return {pts,edges,dist};
};
function minDistance(a,b){
  let best=Infinity;
  for(const [source,target] of [[a,b],[b,a]]){
    const p=source.pts;
    for(let i=0;i<p.length;i+=3)best=Math.min(best,target.dist([p[i+2],p[i],p[i+1]]));
  }
  let best2=best*best;
  for(const A of a.edges)for(const B of b.edges){
    const x=B.x-A.x,y=B.y-A.y,z=B.z-A.z;
    const e=A.u*B.u+A.v*B.v+A.w*B.w,d=A.d*B.d-e*e;
    if(d<1e-21)continue;
    const c=A.u*x+A.v*y+A.w*z,f=B.u*x+B.v*y+B.w*z;
    const s=(B.d*c-e*f)/d,t=(e*c-A.d*f)/d;
    if(s<0||s>1||t<0||t>1)continue;
    const u=s*A.u-x-t*B.u,v=s*A.v-y-t*B.v,w=s*A.w-z-t*B.w;
    best2=Math.min(best2,u*u+v*v+w*w);
  }
  return Math.sqrt(best2);
}
stats.gaps=[];
const testPair=(label,a,b)=>{
  stats.pairs++;
  const q=gearCrossing(a,b);
  check(q.count===0,'餐具碰面',{label,...q});
};
for(const side of [-1,1]){
  for(const tray of [true,false]){
    const scale=tray?1.72:1,offset=tray?.083:0;
    const cup=compare('桌杯'+side+'/'+tray,t=>teaCup(t,0,0,0,side,tray));
    const n=tray?16:22,start=cup.p.length-7*6*18;
    const shellStart=start-(12*2+1)*n*9;
    // 从实际拉坯的内外轮廓取每一圈高度和半径。
    const rings=[];
    for(let j=shellStart;j<start;j+=18*n){
      const [x,y,z]=cup.p.slice(j,j+3);
      rings.push([(z-offset)/scale,Math.hypot(x,y)/scale]);
    }
    assert.equal(rings.length,13);
    const inner=[[.113,0],...rings.slice(9).reverse()],outside=rings.slice(0,10);
    const edge=(list,h)=>{
      const k=list.findIndex(([z])=>z>=h);
      assert(k>=1);
      const [y0,x0]=list[k-1],[y1,x1]=list[k];
      return x0+(x1-x0)*(h-y0)/(y1-y0);
    };
    let margin=Infinity,join=-Infinity;
    for(let j=start;j<cup.p.length;j+=3){
      const [x,y,z]=cup.p.slice(j,j+3),h=(z-offset)/scale;
      const a=Math.atan2(y,x),span=2*Math.PI/n;
      const r=Math.hypot(x,y)*Math.cos((Math.floor(a/span)+.5)*span-a)/Math.cos(span*.5)/scale;
      margin=Math.min(margin,r-edge(inner,h));join=Math.max(join,r-edge(outside,h));
    }
    const linked=gearCrossing(mesh(cup,shellStart,start),mesh(cup,start)).count;
    stats.ear.push({tray,side,margin,linked,clear:join});
    check(margin>.001&&linked>=4&&join>.064,'杯耳侵入内膛或两端未接入',stats.ear.at(-1));
  }
  for(const large of [true,false]){
    const board=[],parts=[];
    for(const pos of [-1,0,1]){
      const x=large?2.833*pos:fixed.mealColumns[pos+1],y=(large?1.216:.866)*side;
      const setup=compare('摆盘'+side+'/'+large+'/'+pos,t=>placeSetting(t,x,y,0,side,large,pos));
      stats.setting.push({side,large,pos,...setup.limits});
      board.push(mesh(setup,0));
      if(large)continue;
      const cup=frame('桌杯',t=>teaCup(t,x+side*.493,y-side*.151,0,side,false));
      const spoon=frame('餐勺',t=>laidSpoon(t,(u,v,z)=>[x+u*side,y+v*side,z]));
      parts.push({cup,spoon,pos});
      const a=setup.p.length-cup.p.length-spoon.p.length,b=a+cup.p.length;
      assert.deepEqual(setup.p.slice(a,b),cup.p);
      assert.deepEqual(setup.p.slice(b),spoon.p);
      const plate=mesh(setup,0,a),S=mesh(spoon,0),C=mesh(cup,0);
      testPair('盘勺',plate,S);testPair('盘杯',plate,C);testPair('勺杯',S,C);
      const half=spoon.p.filter((_,j)=>j%3===2).map((z,j)=>[z,(spoon.p[3*j+1]-y)*side]);
      check(half.some(([z,h])=>z<.001&&h<-.1)&&half.some(([z,h])=>z<.001&&h>.14),
        '餐勺未在勺底和柄尾同时支撑',spoon.limits);
    }
    if(!large)for(let i=0;i<2;i++){
      const c=parts[side>0?i:i+1],q=parts[side>0?i+1:i];
      const ear=worldXYZ(c.cup.p.slice(-7*6*18));
      const mouth=worldXYZ(q.spoon.p.slice(0,12*12*9));
      const grip=worldXYZ(q.spoon.p.slice(12*12*9));
      const mouthGap=minDistance(ear,mouth),shankGap=minDistance(ear,grip);
      const wholeGap=minDistance(worldXYZ(c.cup.p),worldXYZ(q.spoon.p));
      stats.gaps.push({side,cup:c.pos,spoon:q.pos,mouthGap,shankGap,wholeGap});
      check(Math.min(mouthGap,shankGap,wholeGap)>.002,'相邻杯把与餐勺过近',stats.gaps.at(-1));
    }
    testPair('相邻左餐位',board[0],board[1]);testPair('相邻右餐位',board[1],board[2]);
  }
}
for(const [k,draw] of Object.entries({bottle:t=>willowBottle(t,0),pot:t=>teaPot(t,0,0,0),meal:fixed.mealTable,
  long:P.FURN.D.longtable.build,cart:P.FURN.D.teacart.build,low:P.FURN.D.coffeetable.build})){
  const setup=compare(k,draw,k!=='pot'&&k!=='bottle');stats[k]=setup.limits;
}
check(stats.stationDeviation<.013,'家具外壳转动不一致',stats.stationDeviation);
check(stats.peakRotation<1e-5,'转动后几何不同',stats.peakRotation);
fs.writeFileSync(path.join(out,'settings.json'),JSON.stringify(stats,null,2)+'\n');
console.log(JSON.stringify({count:stats.count,pairs:stats.pairs,rotation:stats.peakRotation,meal:stats.meal,errors:stats.errors,first:stats.samples[0]}));
if(!process.argv.includes('--report'))assert.equal(stats.errors,0);
