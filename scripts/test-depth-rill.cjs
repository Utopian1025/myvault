// node scripts/test-depth-rill.cjs <证据目录> [--dense]
// 回流岩阶真网格。日照是否穿过天窗、涌流有没有碰穿，贴岸和离岸时的生物、手动回程和开销。
'use strict';
const {strict:assert}=require('node:assert'),fs=require('node:fs'),path=require('node:path');
const {P,load}=require('./inspect-traveler.cjs')();
for(const mod of ['fort_city','botany','depthEco','depthLand','depthRelief','depthLinks','depthAir',
  'depthMap','depthCraft','depthCache','depthWind','depthWalk'])load(mod);
const {min,max,sin,cos,hypot,floor,abs}=Math;
const folder=process.argv[2],dense=process.argv.includes('--dense'),N=dense?720:144;
const G=P.g3,D=P.DEPTH_LAND,A=P.DEPTH_ART,U=P.DEPTH_SPILL,W=P.DEPTH_WALK,M=G.MAT;
const report={dense,results:[],issues:[],failed:0},began=performance.now();
const check=(ok,...what)=>{if(ok)return;if(report.issues.length<35)report.issues.push(what);report.failed++};
const d2=(a,b)=>hypot(a[0]-b[0],a[1]-b[1]),delta=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
// 线段和三角形相交，保留两侧，避免把露出背面的突岩视为透明。
function faces(m){
  const raw=m.p,spans=new Map();
  const tag=(x,y)=>x*4096+y;
  for(let k=0;k<m.m.length;k+=3) {
    const mat=m.m[k]%32;
    if(mat!==M.rock&&mat!==M.bark&&mat!==M.soil)continue;
    const i=k*3;
    const x0=floor(min(raw[i],raw[i+3],raw[i+6])),x1=floor(max(raw[i],raw[i+3],raw[i+6]));
    const y0=floor(min(raw[i+1],raw[i+4],raw[i+7])),y1=floor(max(raw[i+1],raw[i+4],raw[i+7]));
    for(let x=x0;x<=x1;x++)for(let y=y0;y<=y1;y++){
      const t=tag(x,y);
      if(!spans.has(t))spans.set(t,[]);
      spans.get(t).push(i);
    }
  }
  return (a,b)=>{
    const dir=delta(b,a),x0=floor(min(a[0],b[0])),x1=floor(max(a[0],b[0])),
      y0=floor(min(a[1],b[1])),y1=floor(max(a[1],b[1]));
    for(let x=x0;x<=x1;x++)for(let y=y0;y<=y1;y++)for(const i of spans.get(tag(x,y))||[]){
      if(min(a[2],b[2])>max(raw[i+2],raw[i+5],raw[i+8])||max(a[2],b[2])<min(raw[i+2],raw[i+5],raw[i+8]))continue;
      const p=raw.slice(i,i+3),u=delta(raw.slice(i+3,i+6),p),v=delta(raw.slice(i+6,i+9),p);
      const n=cross(dir,v),det=dot(u,n);
      if(abs(det)<1e-11)continue;
      const d=delta(a,p),r=dot(d,n)/det;if(r<0||r>1)continue;
      const h=cross(d,u),s=dot(dir,h)/det;if(s<0||s+r>1)continue;
      const t=dot(v,h)/det;
      if(t>=0&&t<=1)return {tri:i/9,mat:m.m[i/3]%32,point:a.map((e,j)=>e+t*dir[j])};
    }
    return null;
  };
}
function run(){
  const L=D.level('spill'),m=new G.Mesh();
  A.build(m,L);
  const ground=m.m.length/3;
  U.build(m,L);const maker=m.m.length/3-ground;
  P.DEPTH_AIR.build(m,L);
  const total=m.m.length/3,data=L.spillData,H=L.airData;
  const ms=performance.now()-began;
  report.static={total,ground,maker,air:total-ground-maker,lamps:L.marks.length,solids:L.solids.length,
    shrubs:data.silts.length,glade:H.glade,canopy:H.hazel,buildMs:ms};
  check(ground>20000&&total<313000&&maker+H.vault.faces<100000,'预算',total,ground,maker,H.vault.faces);
  report.static.rind=data.growth;
  check(data.growth>400&&data.growth<2500,'钙华厚度或数量异常',data.growth);
  check(H.hazel?.trees.length>=2&&H.hazel?.roots.length>=17,'高滩树群缺失');
  check(H.glade?.rim.length===2&&H.glade.rim.every(n=>n>20)&&H.glade.lowest>=12.4,'坍口高度或实面缺失');
  check(L.marks.length>=13&&L.marks.length<=16,'引路灯缺失',L.marks.length);
  check(data.falls.length===2&&data.shelves.length>5&&data.pendants.length>5,'湿壁实物异常');
  for(const [x,y,z] of H.hazel?.roots||[])check(z<=L.ground(x,y)&&L.ground(x,y)-z<.097,'露根悬浮',x,y,z);
  for(let j=0;j<m.m.length;j++){
    const k=3*j;
    if(!Number.isFinite(m.p[k]+m.p[k+1]+m.p[k+2]+m.n[k]+m.n[k+1]+m.n[k+2]+m.c[k]+m.c[k+1]+m.c[k+2]))
      check(false,'无效几何',k);
    if(m.m[j]%32===M.leaf)check(m.w[j]<4194304,'错用室外图集',j);
  }
  // 实走最后一步的直片来自浅滩短蕨。沿真实着色编码找三叶同根的植株，
  // 检查它们确实接入曲面叶脉、入土、梢端露在泥外，且不伸到通行高度。
  const fronds={roots:0,leaves:0,triangles:0,free:Infinity,tips:Infinity,low:Infinity,high:-Infinity,maxLight:0,lowEdge:Infinity,edgeInMud:0,sweep:Infinity,envelope:0};
  const key=p=>p.slice(0,3).join(','),sites=new Set(data.silts.map(key));
  const root=2097152+3*65536+128,tip=root+255*256+2*262144;
  const origins=new Map();
  for(let i=ground*3;i<(ground+maker)*3;i+=3){
    if(m.m[i]%32!==M.leaf||m.w[i]!==root)continue;
    const p=m.p.slice(i*3,i*3+3),code=key(p);
    if(!sites.has(code))continue;
    const g=L.ground(...p),below=g-p[2];
    fronds.low=min(fronds.low,below);fronds.high=max(fronds.high,below);
    origins.set(code,(origins.get(code)||0)+1);
    let n=0;
    for(;n<36;n++){
      const j=i+n,b=j*3,v=m.w[j],x=m.p[b],y=m.p[b+1],z=m.p[b+2];
      check(v>=2097152&&v<4194304&&floor(v/65536)%4===3,'岸蕨退回硬片',j,v);
      fronds.maxLight=max(fronds.maxLight,...m.c.slice(b,b+3));
      const h=z-L.ground(x,y);
      if(h>.716)fronds.free=min(fronds.free,L.clear(x,y));
      if((floor(v/256)%256)>=49){
        fronds.lowEdge=min(fronds.lowEdge,h);if(h<0)fronds.edgeInMud++;
        // 顶点着色里风力取 1 时的幅度。分开取水平两端、中心和竖直最低点，
        // 覆盖了独立晃动的极端组合，避免静止时不穿帮、起风却碰土。
        const sway=floor((v-2097152)/262144)/64*.23;
        for(const dx of [-sway,0,sway])for(const dy of [-.8*sway,0,.8*sway]){
          const at=L.ground(x+dx,y+dy);
          fronds.envelope++;fronds.sweep=min(fronds.sweep,at==null?-1:z-sway*1.2-at);
        }
      }
      if(v===tip){fronds.tips=min(fronds.tips,h);break;}
    }
    check(n===23||n===35,'小叶不是连续的曲面',i,n);
    fronds.leaves++;fronds.triangles+=(n+1)/3;
  }
  fronds.roots=origins.size;
  report.static.fronds=fronds;
  check(fronds.roots>40&&[...origins.values()].every(n=>n===3),'三片岸蕨未从同一短根展开',fronds);
  check(fronds.low>=.01&&fronds.high<.11&&fronds.tips>.001&&fronds.lowEdge>=.0139&&!fronds.edgeInMud&&fronds.sweep>0&&fronds.free>=1.862,'小蕨悬根、梢入泥或侵占走道',fronds);
  check(fronds.maxLight<.739&&fronds.triangles<=30*fronds.roots,'细叶光斑或面数超过预算',fronds);
  // 在最后一步和回头画面各选真实石心，组装共享顶点的完整砾石。
  // 接触用脚下坡面作为基准，不把水面当作承重面。
  const gravel=report.static.gravel=[];
  for(const [u,v,submerged] of [[-35.46,126.45,true],[-34.26,125.33,true],[-37.7,127.73,false],[-34.73,130.02,false]]){
    const available=[];
    let near=.223,start=null;
    for(let j=0;j<ground*3;j+=3){
      if(m.m[j]%32!==M.rock||![-994,-995].includes(m.w[j]))continue;
      const b=j*3;if(abs(m.p[b]-u)>.82||abs(m.p[b+1]-v)>.82)continue;
      const p=[0,1,2].map(i=>m.p.slice(b+3*i,b+3*i+3));
      const a={j,p,codes:p.map(key)};
      available.push(a);
      for(const [x,y,z] of p){
        const r=hypot(x-u,y-v),h=z-L.ground(x,y);
        if(r<near&&h>.009&&h<.27){start=a;near=r;}
      }
    }
    if(!start){check(false,'取不到岸砾',u,v);continue;}
    const union=new Set(start.codes),seen=new Set();
    const stat={u,v,submerged,low:Infinity,high:-Infinity,reversed:0,violet:-1,wet:false,minGap:Infinity};
    let count;
    do{
      count=seen.size;
      for(const item of available){
        const {j,p,codes}=item;
        if(seen.has(item)||!codes.some(q=>union.has(q)))continue;
        seen.add(item);
        if(cross(delta(p[1],p[0]),delta(p[2],p[0]))[2]<=0)stat.reversed++;
        for(let i=0;i<3;i++){
          union.add(codes[i]);
          const [x,y,z]=p[i],h=z-L.ground(x,y),water=L.water(x,y);
          if(water!=null){stat.wet=true;stat.minGap=min(stat.minGap,water-z);}
          stat.low=min(stat.low,h);stat.high=max(stat.high,h);
          const b=3*(j+i);
          stat.violet=max(stat.violet,m.c[b+2]-m.c[b+1]);
        }
      }
    }while(count!==seen.size);
    stat.faces=seen.size;
    gravel.push(stat);
    if(!stat.wet)delete stat.minGap;
    check(stat.low<0&&stat.high>0&&stat.high<.31&&!stat.reversed,'岸砾离土或倒面',stat);
    check(stat.wet===submerged&&(!submerged||(stat.minGap>.041&&stat.violet<.013&&stat.faces>6)),'浅滩水色、棱角或水位失真',stat);
  }
  const intersects=faces(m);
  for(const [i,[x,y,w,h]] of L.eyes.entries()){
    const z=L.ground(x,y),blocked=intersects([x,y,z+5.3],[x,y,L.roof(x,y)+9]);
    let free=0;
    for(let u=-3;u<=3;u++)for(let v=-3;v<=3;v++){
      const a=x+u*w*.177,b=y+v*h*.177;
      if(!intersects([a,b,L.ground(a,b)+7.7],[a,b,L.roof(a,b)+12.6]))free++;
    }
    report.results.push({eye:i,x,y,free,blocked});
    check(free>=20,'自然采光受阻',i,free,blocked);
  }
  const slopes=[],times=[],checks={return:0,flies:0,jet:0,peak:0,phases:0};
  checks.pressure=[];
  const flight=checks.flight={samples:0,lowest:Infinity,nearestRoof:Infinity};
  const flow=checks.sheet={faces:0,join:0,thread:0,foam:0,gap:0,low:1e4,high:0};
  const wetVertices=[];
  for(let i=0;i<m.w.length;i++){
    if(m.m[i]%32!==M.lake)continue;
    const a=i*3,u=m.p.slice(a,a+3);
    if(m.w[i]===-993){
      const water=L.water(u[0],u[1]);
      check(water!=null&&u[2]>=water&&u[2]-water<.171,'冲击区超过真实浅水',i,u,water);
      if(i%3===0)flow.foam++;
    }
    if(m.w[i]!==-992)continue;
    if(i%3===0)flow.faces++;
    wetVertices.push([u,m.c[a],m.c[a+1],m.c[a+2]]);
  }
  check(flow.faces>1500&&flow.foam>175,'水面或落潭区缺失',flow);
  for(const [i,s] of data.falls.entries()){
    const p=s.track;
    // 真实网格的水帘和水槽交界逐点重合。向下加速时流线不可对穿，
    // 泡沫沿滑落路径而行，也不能把下落的流束钉在落点上。
    const seams=new Map();
    let tested=0;
    const along=[-sin(s.dir),cos(s.dir)];
    for(const [q,v,run,drop] of wetVertices){
      if(run<.287-1.e-6||d2(q,s.source)>8.3)continue;
      const expected=U.jet(s,1-2*v,drop),err=hypot(d2(q,expected),q[2]-expected[2]);
      flow.gap=max(err,flow.gap);
      if(drop===0){
        const key=q.join(',');
        seams.set(key,(seams.get(key)||0)+1);
      }else tested++;
    }
    check(seams.size===17&&[...seams.values()].every(n=>n>=2),'岩唇有缺口',i,seams.size);
    flow.join+=seams.size;
    check(tested>1960&&flow.gap<1e-6,'可见水帘与真实流线断开',i,tested,flow.gap);
    for(let j=0;j<=32;j++){
      const x=1-j/16;
      let prev=U.jet(s,x,0),speed=0;
      for(let h=1;h<=64;h++){
        const f=h/64,at=U.jet(s,x,f),next=U.jet(s,x-.0625,f);
        const dy=(next[0]-at[0])*along[0]+(next[1]-at[1])*along[1];
        if(j<32)check(dy>.007,'下落流线自交',i,j,h,dy);
        check(prev[2]-at[2]>speed,'泉水没有随落差加速',i,j,h,speed);
        if(j<32)flow.low=min(flow.low,dy);
        const face=intersects(prev,at);
        check(!face,'水帘与岩石交叠',i,j,h,face);
        speed=prev[2]-at[2];prev=at;flow.thread++;
      }
      const surface=L.water(...prev);
      check(surface!=null&&prev[2]<=surface&&surface-prev[2]<.04,'水帘漏出落潭区',i,j,prev);
      if(surface!=null)flow.high=max(flow.high,surface-prev[2]);
    }
    // 在相同一瞬只改变 .001 的通量，泡迹的位置应相连，宽度应当有响应。
    const spray=(t,flow)=>{
      const v=new G.Mesh();
      U.dyn(v,L,{t,eye:[s.hit[0]-1,s.hit[1]+2,s.hit[2]+5],eco:{fauna:0,wet:.79,flow}});
      return v.p;
    };
    for(const t of [7.746,3612.512,86412.487,604853.122]){
      const a=spray(t,.644),b=spray(t,.645);let jump=0;
      if(a.length===b.length)for(let k=0;k<a.length;k++)jump=max(jump,abs(a[k]-b[k]));
      checks.pressure.push({i,t,jump});
      check(a.length>330&&a.length===b.length&&jump>1e-7&&jump<.002,'水量微调后回流泡迹跳变',i,t,a.length,b.length,jump);
    }
    check(p.length>=18&&d2(s.head,p.at(-1))<.001&&d2(s.source,p[0])<.001,'水源脱节',i);
    check(s.head[2]>s.source[2]+5&&s.source[2]>s.hit[2]+3&&s.hit[2]===L.water(...s.hit),'落点不当',i);
    let gap=Infinity;
    const rib=L.wallRibs.points;
    for(let n=0;n<rib.length;n+=3)gap=min(gap,hypot(rib[n]-s.head[0],rib[n+1]-s.head[1],rib[n+2]-s.head[2]));
    check(gap<.001,'水源未发自实际岩缝',i,gap);
    for(let j=1;j<p.length;j++){
      const a=p[j-1],b=p[j];check(b[2]>a[2],'水路逆升',i,j,a,b);
      slopes.push((b[2]-a[2])/d2(a,b));
    }
    for(let h=-8;h<=8;h++){
      const v=h*.1;
      let prev=U.jet(s,v,.033);
      for(let n=2;n<=40;n++){
        const point=U.jet(s,v,n/41);
        const hit=intersects(prev,point);
        check(!hit,'瀑布射线穿岩',i,h,n,hit);
        checks.jet++;prev=point;
      }
      check(L.water(...prev)!=null,'水帘落到干地',i,h);
    }
    report.results.push({spring:i,head:s.head,source:s.source,hit:s.hit,gap,drop:s.source[2]-s.hit[2],bend:p.length});

    const pin=L.pins[i+2];
    check(!W.hits(L,pin.u,pin.v,pin.z),'水边地标被挡',pin.id);
    const target=Math.atan2(s.hit[1]-pin.v,s.hit[0]-pin.u);
    // 转至本岸向水行进，逐步回头退到原位。经过实际水线并验证反向可走。
    for(const angle of [-.37,0,.27]){
      let q={u:pin.u,v:pin.v,z:pin.z},queue=[q],wet=0;
      for(let j=1;j<=22;j++){
        const u=q.u+.081*cos(target+angle),v=q.v+.081*sin(target+angle),z=L.ground(u,v);
        const next={u,v,z};
        if(z==null||!W.canStep(L,q,next))break;
        wet+=Number(L.water(u,v)!=null);queue.push(next);q=next;
      }
      check(wet&&queue.length>=9,'贴岸被堵',pin.id,queue.length,angle,wet);
      while(queue.length>1){
        const p=queue.pop();check(W.canStep(L,p,queue.at(-1)),'贴岸回退不通',pin.id,angle,p);
        checks.return++;
      }
    }
    for(let j=0;j<N;j++){
      const t=j*9.37/N;
      const idle=U.skimmer(L,s,t,null),[x,y]=idle.p,player={u:x,v:y,z:L.ground(x,y)};
      const raised=U.skimmer(L,s,t,player);
      check(idle.startle===0&&raised.startle>.7&&raised.p[2]>idle.p[2]+4.,'豆娘未避开',i,t);
      for(const f of [0,.27,.52,1]){
        const at={u:x+3.4*cos(t)*f,v:y+3.4*sin(t)*f,z:player.z};
        const fly=U.skimmer(L,s,t,at),p=fly.p;
        check(L.water(...p)===s.hit[2]&&p[2]>=s.hit[2]+.37&&p[2]<L.roof(...p)-1,'生物离水岸或入岩',i,t,p);
        check(!intersects([p[0],p[1],s.hit[2]+.203],p),'停在实石上方',i,t,p);
        checks.flies++;
      }
      if(j%4)continue;
      const moon=j%8===0,eye=[x,y,player.z+5.22];
      const options={t,player,eye,eco:{fauna:.85,flow:moon?.069:.83,wet:moon?.133:.946}};
      const compose=o=>{
        const n=new G.Mesh(),start=performance.now();U.dyn(n,L,o);
        times.push(performance.now()-start);checks.peak=max(checks.peak,n.m.length/3);
        check(!n.pick&&n.p.every(Number.isFinite),'空材质或顶点异常',j);
        return n;
      };
      const near=compose(options);
      const shore=compose({...options,player:null});
      const fewer=compose({...options,eco:{...options.eco,fauna:0}});
      check(near.m.length>fewer.m.length,'无种群时仍生成豆娘',j);
      check(near.m.length!==shore.m.length||near.p.some((v,j)=>abs(v-shore.p[j])>.005),'站位不影响环境',i,j);
      // 贴水处的动静由共用水面与实际脚位计算。拿掉豆娘后，脚下不应另有一圈多边形。
      if(j%32===0){
        const control=new G.Mesh();
        U.dyn(control,L,{...options,player:null,eco:{...options.eco,fauna:0}});
        check(control.p.length===fewer.p.length&&control.p.every((v,k)=>abs(v-fewer.p[k])<1e-7),'脚下重叠水圈',i,j);
        checks.wakePairs=(checks.wakePairs||0)+1;
      }
      // 振翅和受惊避开时逐点测真实翅面，避开水流本身和头顶岩层。
      for(const body of [near,shore])for(let a=0;a<body.m.length;a++){
        if(body.m[a]%32!==M.flat)continue;
        const b=a*3,x=body.p[b],y=body.p[b+1],z=body.p[b+2];
        const floor=L.ground(x,y),water=L.water(x,y),roof=L.roof(x,y);
        check(floor!=null&&roof!=null&&Number.isFinite(z),'豆娘离开岸崖',i,j,a);
        flight.lowest=min(flight.lowest,z-max(floor,water??floor));
        flight.nearestRoof=min(flight.nearestRoof,roof-z);
        flight.samples++;
      }
      checks.phases++;
    }
  }
  report.motion={...checks,msP95:times.sort((a,b)=>a-b)[floor(.95*times.length)],frames:times.length,
    slope:[min(...slopes),max(...slopes)]};
  check(flight.samples>N*63&&flight.lowest>.073&&flight.nearestRoof>.5,'膜翅或身体触水入地',flight);
  check(checks.peak<=1160,'超过动态预算',checks.peak);
  const capture=structuredClone({data,airData:L.airData,ribs:L.wallRibs,solids:L.solids});
  check(capture.data.falls.length===2&&capture.airData.glade.rim.length===2,'Worker 返还数据不完整');
  report.timeMs=performance.now()-began;
  console.log(JSON.stringify({total,ground,maker,lights:L.marks.length,tries:report.motion,issues:report.failed,first:report.issues.slice(0,2)}));
  assert.equal(report.failed,0);
}
try{run()}finally{
  if(folder){fs.mkdirSync(folder,{recursive:true});fs.writeFileSync(path.join(folder,'rill.json'),JSON.stringify(report,null,1));}
}
