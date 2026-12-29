// node scripts/test-ice-bank.cjs OUT [test-bank-walk.cjs 的 report.json] [--report] [--float=test-angling.cjs 的 report.json]
// 从玩家眼位检查南极海冰与积雪。只量实体三角形，着色器的冰裂纹与光照另看实景。
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const [dir,previous]=process.argv.slice(2).filter(x=>!x.startsWith('--'));
assert(dir,'需要输出目录');fs.mkdirSync(dir,{recursive:true});
const context=vm.createContext({console,performance,window:{},Math});
const P=require('./load-landscapes.cjs')(context),caps=[];
const src=path.join(__dirname,'../renderer/js/wildlands3d.js');
const marker='iceSkin(m,rows,peak,r,h,9);';
// 仅在测试 VM 读取实物轮廓，保留送进着色器的点序、材质、地面和相机。
context.probe=({rows,peak,p,r,h,sd,at})=>{
  const n=rows[0].length,start=at,end=at+3*n*(rows.length*2-1);
  let folds=0,inverted=0,minArea=Infinity,minRise=Infinity,spans=0;
  for(let j=0;j<n;j++){
    const a=rows.at(-1)[j].p,b=rows.at(-1)[(j+1)%n].p,c=peak.p;
    const fan=((a[0]-c[0])*(b[1]-c[1])-(a[1]-c[1])*(b[0]-c[0]))/(r*r);
    if(fan<=0)inverted++;
    minArea=Math.min(minArea,fan);
    for(let i=1;i<rows.length;i++){
      const rise=(rows[i][j].p[2]-rows[i-1][j].p[2])/h;
      minRise=Math.min(minRise,rise);if(rise<=0)folds++;
      spans++;
    }
  }
  caps.push({start,end,p,r,h,sd,n,folds,inverted,minArea,minRise,spans});
};
const sourceIce=fs.readFileSync(src,'utf8');
assert(sourceIce.includes(marker));
// 记录冰挂与天然拱门分别送出的实面。接触测试不用生成时的 under() 或预设根部高度。
const hanging=[];
context.drip=(start,end,first,n,parts,floor)=>{
  const prev=hanging.at(-1);
  if(prev&&prev.first===first)prev.end=start;
  hanging.push({start,end,first,n,parts,floor});
};
context.endDrip=(first,end)=>{if(hanging.at(-1)?.first===first)hanging.at(-1).end=end;};
const capture=sourceIce
  .replace('function iceFringe(m,F,sides,seed){','function iceFringe(m,F,sides,seed,parts){ const first=m.w.length;')
  .replace('drops.push([x,y,r]);','drip(m.w.length,null,first,n,parts,F.floor);drops.push([x,y,r]);')
  .replace('if(ice)iceFringe(m,F,sides,sd);','if(ice){const first=m.w.length;iceFringe(m,F,sides,sd,parts);endDrip(first,m.w.length);}');
vm.runInContext(capture.replace(marker,'if(polar)probe({rows,peak,p,r,h,sd,at:m.w.length});'+marker),context,{filename:src});
const D=P.DEST,M=P.g3.MAT,wl=D.B.antarctic.wl,roots=P.ISLE_ROOTS.build,verge=P.WILDLANDS.verge;
const source=previous?JSON.parse(fs.readFileSync(previous,'utf8')):null;
const camera=source?.rows.find(row=>row.id==='antarctic'&&row.t==='西岸冰穴')?.view;
if(previous)assert(camera?.eye?.length===3,'请实走西岸冰穴并记录镜头');
const cape=source?.rows.find(row=>row.id==='antarctic'&&row.t==='蓝冰海岬')?.view;
let ground,border,objects;
P.ISLE_ROOTS.build=(m,...a)=>{
  ground=m.w.length;const v=roots(m,...a);border=m.w.length;return v;
};
P.WILDLANDS={...P.WILDLANDS,verge:(m,...a)=>{objects=m.w.length;return verge(m,...a);}};
const season=source?.season||'summer',m=D.build('antarctic',{season,snow:season==='winter'});
assert(ground&&border>ground&&objects>border&&objects<m.w.length);
const report={season,wl,camera,cape,caps,triangles:m.w.length/3,rows:{},flat:[],samples:[]},local=[];
const point=i=>[m.p[i*3],m.p[i*3+1],m.p[i*3+2]],category=i=>i<ground?'ground':i<border?'base':i<objects?'ridge':'object';
// 每座冰塔单独逐边穿面检查。邻塔埋接及塔脚入土保留，不用包围盒当实测。
const {tree,box,query}=require('./nearby-triangles.cjs');
for(const cap of caps){
  const items=[];
  cap.facing=1;cap.reversed=0;cap.surfaces=0;
  for(let i=cap.start;i<cap.end;i+=3){
    const a=point(i),b=point(i+1),c=point(i+2);
    items.push({...box(a,b,c),i});
    // 实际网格坐标转等比后，逐个检查每个三角形的三条最终送入着色器的法线。
    // 法线一旦穿过表面，即使外壳未穿插，迎光与背光交界上也会出现黑三角。
    const x=b[0]-a[0],y=b[1]-a[1],z=(b[2]-a[2])*1.155/2.83;
    const X=c[0]-a[0],Y=c[1]-a[1],Z=(c[2]-a[2])*1.155/2.83;
    const u=y*Z-z*Y,v=z*X-x*Z,w=x*Y-y*X,n=Math.hypot(u,v,w);
    assert(n>1e-10&&Number.isFinite(n),'冰柱表面退化');
    cap.surfaces++;
    let low=1;
    for(let k=i*3;k<(i+3)*3;k+=3)low=Math.min(low,(m.n[k]*u+m.n[k+1]*v+m.n[k+2]*w)/n);
    assert(Number.isFinite(low));
    if(low<=0)cap.reversed++;
    if(low<cap.facing){cap.facing=low;cap.dimmest=(i-cap.start)/3;}
  }
  const root=tree(items);
  cap.contacts=0;cap.example=[];
  for(const a of items)query(root,a,b=>{
    if(a.i<=b.i)return;
    cap.contacts++;
    if(cap.example.length<5)cap.example.push([(a.i-cap.start)/3,(b.i-cap.start)/3]);
  });
}
const mat=Object.fromEntries(Object.entries(M).map(([k,v])=>[v,k]));
const rim=report.rim={edges:0,joined:0,missing:[],colorMismatch:0,folds:0,aprons:0,under:0};
const baseTone=new Map(),rimPoints=new Set();
const key=a=>a.map(x=>Math.round(x*1e5)).join('/');
const color=i=>m.c.slice(3*i,3*i+3);
for(let i=0;i<m.w.length;i+=3){
  const k=m.m[i]%32;
  if(k!==M.pice&&k!==M.snow&&k!==M.psnow&&k!==M.prock)continue;
  const name=category(i)+'-'+mat[k];
  const r=report.rows[name]||={n:0,near:0,overlap:0};
  r.n++;
  const pts=[point(i),point(i+1),point(i+2)];
  if(i<ground&&k===M.pice)
    for(let j=0;j<3;j++)baseTone.set(key(pts[j]),color(i+j));
  if(m.w[i]===-976){
    assert.equal(k,M.pice,'非极地蓝冰误用了积雪标志');
    assert(m.w[i+1]===-976&&m.w[i+2]===-976,'同一三角形的材质用途不一致');
    if(i>=border&&i<objects){
      const [a,b,c]=pts;
      const area=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
      rim.edges++;
      if(area<=0){rim.folds++;rim.fold??={a,b,c};}
      for(let j=0;j<3;j++){
        if(Math.abs(pts[j][2]-wl)>1e-5)continue;
        const id=key(pts[j]);if(rimPoints.has(id))continue;
        rimPoints.add(id);
        const tone=baseTone.get(id);
        if(!tone){rim.missing.push(pts[j]);continue;}
        rim.joined++;
        const diff=Math.max(...color(i+j).map((c,x)=>Math.abs(c-tone[x])));
        rim.colorMismatch=Math.max(rim.colorMismatch,diff);
      }
    }else if(i>=objects)rim.aprons++;
    else rim.under++;
  }
  if((k===M.snow||m.w[i]===-976)&&i>=border&&pts.every(x=>x[1]<16&&Math.abs(x[2]-wl)<1e-5)){
    const [a,b,c]=pts;
    const area=Math.abs((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]))*.5;
    if(area>1e-7){
      r.overlap++;
      if(report.flat.length<8)report.flat.push({name,pts,area});
    }
  }
  if(!camera)continue;
  if(pts.every(x=>x[0]<9)||pts.every(x=>x[0]>36)||pts.every(x=>x[1]<2)||pts.every(x=>x[1]>18))continue;
  r.near++;
  local.push({pts,name,i});
}
const minus=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const vault=report.vault={arches:0,count:hanging.length,faces:0,roots:0,floating:0,folds:0,flipped:0,contacts:0,clear:Infinity,
  neck:Infinity,highest:-Infinity,lowest:Infinity,facing:1};
let vaultKey,planes;
for(const {n,start,end,first,parts,floor} of hanging){
  if(first!==vaultKey){
    vaultKey=first;vault.arches++;planes=[];
    for(let j=0;j<parts.length;j+=2)for(let i=parts[j]/3;i<parts[j+1]/3;i+=3){
      const a=point(i),b=point(i+1),c=point(i+2);
      planes.push({a,b,c,minX:Math.min(a[0],b[0],c[0]),minY:Math.min(a[1],b[1],c[1]),
        maxX:Math.max(a[0],b[0],c[0]),maxY:Math.max(a[1],b[1],c[1])});
    }
  }
  const diff=(a,b)=>a.map((x,i)=>(x-b[i])*(i===2?1.155/2.83:1));
  const ceiling=([x,y])=>{
    let result=Infinity;
    for(const {a,b,c,minX,minY,maxX,maxY} of planes){
      if(x<minX||x>maxX||y<minY||y>maxY)continue;
      const u=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1]);
      if(Math.abs(u)<1e-9)continue;
      const q=((b[1]-c[1])*(x-c[0])+(c[0]-b[0])*(y-c[1]))/u;
      const v=((c[1]-a[1])*(x-c[0])+(a[0]-c[0])*(y-c[1]))/u;
      if(q<-1e-8||v<-1e-8||v+q>1.00000001)continue;
      result=Math.min(result,q*a[2]+v*b[2]+(1-q-v)*c[2]);
    }
    return result;
  };
  const faces=[];
  assert(end>start&&n>=5,'冰挂未形成连续截面');
  for(let i=start;i<end;i+=3){
    const a=point(i),b=point(i+1),c=point(i+2);
    faces.push({...box(a,b,c),i});
    const normal=cross(diff(b,a),diff(c,a)),length=Math.hypot(...normal);
    assert(length>1e-11&&Number.isFinite(length),'冰挂退化');
    vault.faces++;
    for(let j=i;j<=i+2;j++){
      const p=point(j),sign=dot(normal,m.n.slice(3*j,3*j+3))/length;
      if(sign<=0)vault.flipped++;
      vault.facing=Math.min(vault.facing,sign);
      vault.clear=Math.min(vault.clear,p[2]-floor(p[0],p[1]));
    }
  }
  for(let i=0;i<n;i++){
    const a=point(start+6*i),b=point(start+6*i+5);
    const top=a[2]-ceiling(a),side=b[2]-ceiling(b);
    if(top<.004||side>-.004)vault.floating++;
    vault.neck=Math.min(vault.neck,top);vault.roots++;
    for(let j=start+6*i;j<end-n*3;j+=n*6)if(point(j+5)[2]>=point(j)[2])vault.folds++;
  }
  const tip=point(end-1),lift=ceiling(tip)-tip[2];
  vault.lowest=Math.min(vault.lowest,lift);vault.highest=Math.max(vault.highest,lift);
  const root=tree(faces);
  for(const a of faces)query(root,a,b=>{if(a.i>b.i)vault.contacts++;});
}
console.log('悬冰',vault);
// 将实物包围到屏幕小格。面跨越眼位时保留全部候选，不靠粗深度或卷起面片猜遮挡。
// 1056×648 是基准照片的内容区，用实际宽高比恢复当前镜头，图底透明带不计入。
const projections=new Map();
function project(lens){
  if(projections.has(lens))return projections.get(lens);
  const {eye,yaw,pitch,width,height,fov}=lens,c=Math.cos(yaw),s=Math.sin(yaw),a=Math.sin(pitch),b=Math.cos(pitch);
  const f=1/Math.tan(fov*.5),bins=Array.from({length:22*18},()=>[]);
  for(const poly of local){
    let x0=22,y0=18,x1=-1,y1=-1,front=0;
    for(const p of poly.pts){
      const x=p[0]-eye[0],y=p[1]-eye[1],z=(p[2]-eye[2])*1.155/2.83;
      const near=x*c+y*s,t=near*b+z*a;
      if(t<=1e-7)continue;
      front++;
      const u=Math.floor(11*(1+(y*c-x*s)*f*height/(t*width)));
      const v=Math.floor(9*(1-(z*b-near*a)*f/t));
      x0=Math.min(u,x0);x1=Math.max(u,x1);y0=Math.min(v,y0);y1=Math.max(v,y1);
    }
    if(!front)continue;
    if(front<3){x0=y0=0;x1=21;y1=17;}
    for(let j=Math.max(0,y0);j<=Math.min(y1,17);j++)
      for(let i=Math.max(0,x0);i<=Math.min(x1,21);i++)bins[j*22+i].push(poly);
  }
  projections.set(lens,bins);
  return bins;
}
function sample(x,y,lens=camera){
  const {width:w,height:h,eye,pitch,yaw,fov}=lens;
  const s=Math.sin(yaw),c=Math.cos(yaw),a=Math.sin(pitch),b=Math.cos(pitch);
  const dx=(2*(x+.5)/1056-1)*w/h*Math.tan(fov/2),dy=(1-2*(y+.5)/648)*Math.tan(fov/2);
  const ray=[c*(b-a*dy)-s*dx,s*(b-a*dy)+c*dx,(a+b*dy)*2.83/1.155];
  const list=[];
  const bin=project(lens)[Math.floor(y/36)*22+Math.floor(x/48)];
  for(const {pts:[A,B,C],name,i} of bin){
    const f=minus(B,A),g=minus(C,A),d=cross(ray,g),det=dot(f,d);
    if(Math.abs(det)<1e-11)continue;
    const e=minus(eye,A),u=dot(e,d)/det;if(u<0||u>1)continue;
    const r=cross(e,f),v=dot(ray,r)/det;if(v<0||v+u>1)continue;
    const t=dot(g,r)/det;if(t<0)continue;
    list.push({i,name,t,under:det<0,at:ray.map((n,j)=>eye[j]+n*t)});
  }
  list.sort((a,b)=>a.t-b.t);
  for(const item of list.slice(0,5)){
    const n=item.i*3;
    item.tower=caps.findIndex(c=>c.start<=item.i&&c.end>item.i);
    item.points=m.p.slice(n,n+9);
    item.hue=m.c.slice(n,n+9);
    item.normal=m.n.slice(n,n+9);
  }
  return {x,y,layers:list.slice(0,5)};
}
if(camera){
  const rays=[[885,480],[888,486],[892,481],[911,495],[917,498],[938,474],[978,449],[857,477],[716,474],[144,500],[127,512]];
  report.samples=rays.map(([x,y])=>sample(x,y));
  assert(report.samples.every(s=>s.layers.length>0),'近岸短射线穿出地表');
  report.strips=[];
  for(const x of [877,885,894,899,909,917,926,938]){
    const span={x,runs:[]};report.strips.push(span);
    for(let y=455;y<520;y++){
      const hit=sample(x,y).layers[0];
      assert(hit,'短射线漏过 '+x+','+y);
      const part=span.runs.at(-1);
      if(!part||part.key!==hit.name)span.runs.push({key:hit.name,from:y,to:y});
      else part.to=y;
    }
  }
}
if(cape){
  const rays=[[658,199],[659,202],[661,203],[666,201],[666,196],[666,207],[633,244],[628,238],[850,162],[850,168],[858,155],[895,279],[885,304],[925,365],[649,448],[724,507]];
  report.peaks=rays.map(([x,y])=>sample(x,y,cape));
}
// 近岸抛竿的真实第一人称镜头。保留原取景，不用正对物件的正交缩图。
const fishReport=process.argv.find(x=>x.startsWith('--float='))?.slice(8);
if(fishReport){
  const rows=JSON.parse(fs.readFileSync(fishReport,'utf8')).rows;
  const lens=rows.find(r=>r.id==='antarctic')?.before.float?.find(r=>r.name==='north');
  assert(lens&&camera&&lens.eye.length===3,'需要西岸机位和冰钓第一视角');
  const cast={eye:lens.eye,pitch:lens.tilt,yaw:lens.dir,fov:lens.fov||camera.fov,width:880,height:540};
  const coverage={},rays=[];
  // 检查脚前冰沟到背景雪肩，记录最靠近的真实材质与法线。
  for(let y=26;y<=232;y+=4)for(let x=318;x<=614;x+=4){
    const hit=sample((x+.5)*1.2-.5,(y+.5)*1.2-.5,cast).layers[0];
    if(!hit)continue;
    const sd=caps[hit.tower]?.sd,name=sd?'tower-'+sd:hit.name;
    coverage[name]=(coverage[name]||0)+1;
    if(x%20===18&&y%20===6)rays.push({x,y,name,at:hit.at,normal:hit.normal});
  }
  report.cast={cast,coverage,rays};
  console.log('眼前低冰坎',coverage);
}
report.backfolds=report.strips?.filter(s=>s.runs.filter(a=>a.key==='object-snow').length>1).map(s=>s.x);
report.summary={n:caps.length,faces:caps.reduce((a,c)=>a+c.surfaces,0),reversed:caps.reduce((a,c)=>a+c.reversed,0),
  facing:Math.min(...caps.map(c=>c.facing)),contacts:caps.reduce((a,c)=>a+c.contacts,0),total:caps.reduce((a,c)=>a+c.spans,0),folds:caps.reduce((a,c)=>a+c.folds,0),
  inverted:caps.reduce((a,c)=>a+c.inverted,0),minRise:Math.min(...caps.map(c=>c.minRise)),minArea:Math.min(...caps.map(c=>c.minArea))};
assert(caps.length>0);
console.log(report.summary,report.backfolds,report.rim);
fs.writeFileSync(path.join(dir,'ice.json'),JSON.stringify(report,null,2));
console.log({triangles:report.triangles,rows:report.rows});
assert(report.rows['ridge-snow']?.n>0&&report.rows['ground-pice']?.n>0);
if(!process.argv.includes('--report')){
  if(sourceIce.includes('function iceFringe')){
    assert(vault.arches>0&&vault.count>0&&vault.neck>.004,'悬冰根面没有接入拱腹');
    assert.equal(vault.floating+vault.folds+vault.flipped+vault.contacts,0,'悬冰脱节、回折或自交');
    assert(vault.clear>10.21,'天然冰门内净空不足');
  }
  assert.equal(report.flat.length,0,'雪裙与海冰重面');
  assert(rim.edges>0&&rim.joined>0&&rim.aprons>0,'外沿或冰塔肩缺软过渡');
  assert(!rim.under&&!rim.folds&&!rim.missing.length,'外沿与冰面不严密');
  assert(rim.colorMismatch<1/255,'岸线底色变化超过一个色阶');
  assert.equal(report.summary.folds,0,'冰岸棱线高度回折');
  assert.equal(report.summary.inverted,0,'冰塔雪顶次序翻转');
  assert.equal(report.summary.contacts,0,'冰塔外壳自穿插');
  assert.equal(report.summary.reversed,0,'冰塔法向翻入雪冠内');
  if(camera&&camera.width===1056&&camera.height===648&&Math.abs(camera.yaw+1.496)<.005&&Math.abs(camera.pitch+.49)<.006)
    assert.deepEqual(report.backfolds,[],'右下雪肩与冰岸交替露出');
}
