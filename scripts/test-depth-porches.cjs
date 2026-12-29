// node scripts/test-depth-porches.cjs <报告目录> [--dense]
// 实际门廊、长台、石础以及墙根。使用正式地层尺寸，不读游戏存档。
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
const legs=[],grates=[],arms=[],ceramic=[],patches=[],plates=[],straps=[];
const src=P.geometryModules.depthHearth.toString()
  .replace('for(let i=1;i<tile.length;i++){','plates.push(tile);$&')
  .replace('for(let k=1;k<stream.length;k++){','straps.push({stream,f,cx,y,h,h0});$&')
  .replace('for(const i of trim){used.add(i);used.add(other(i));}','arms.push({band,trim,code});$&')
  .replace('oldRow=row;','ceramic.push([row,side]);$&')
  .replace('const x=side*3.563,y=yard.job','patches.push(fall);$&')
  .replace('rod(m,f(x,yy,root-.241)','legs.push(m.p.length);$&')
  .replace('const start=x0+(i===0?','grates.push([x0,x1,sill,f]);$&');
const taps=['rills','mantle','house','porch','kilnWall','forecourt','wheel','seep','sporeBank','landings','hearthCap','coolingRoof','packRope','dripStone','chimneyEdges','coolingSpring','broadCap','sporeBank'];
const logs=[],seen=new Map(),counts={};
const enter=(f,m,args)=>{
  const i=m.m.length/3;
  if(!seen.has(f))seen.set(f,[]);
  const t={f,i};seen.get(f).push(t);
  if(f==='wheel'&&args[3]===G.MAT.stone&&args[1].length===6&&args[1][0][0]===.421)logs.push(t);
  return t;
};
const leave=(m,t)=>{t.n=m.m.length/3-t.i;counts[t.f]=(counts[t.f]||0)+t.n;};
const hook=Array.from(new Set(taps),f=>'const pre_'+f+'='+f+';'+f+'=function(m,...args){const t=enter("'+f+'",m,args);const r=pre_'+f+'(m,...args);leave(m,t);return r};').join('\n');
new Function('window','enter','leave','legs','grates','arms','ceramic','patches','plates','straps','('+src.replace('P.DEPTH_HEARTH=',hook+'\nP.DEPTH_HEARTH=')+')()')({PP:P},enter,leave,legs,grates,arms,ceramic,patches,plates,straps);
const m=new G.Mesh(),L=D.level(6);
if(dense)P.DEPTH_ART.surface(new G.Mesh(),L);
P.DEPTH_HEARTH.build(m,L);
const stats=test.geometry={faces:m.m.length/3,counts};
const body=L.hearthData;
function local(o,x,y,z=0){const {p,a}=o;return [p[0]+cos(a)*y-sin(a)*x,p[1]+sin(a)*y+cos(a)*x,p[2]+z]}
const N=dense?36:9;
const work=test.contact={piles:0,feet:0,walls:0,passed:0,slabs:0,lower:-1e5,worst:0,missing:0,over:0,notes:[]};
function measure(label,delta,x,y){
  work.passed++;
  if(!(delta<=-.008)){
    work.missing++;
    if(work.notes.length<9)work.notes.push({label,x,y,delta});
  }
  work.lower=max(work.lower,delta);
  if(delta>work.worst){work.worst=delta;work.high={label,x,y}}
}
for(const [slot,set] of logs.entries()){
  work.piles++;
  for(let j=0;j<6;j++){
    const id=(set.i+2*j)*9;
    for(let k=0;k<N;k++){
      const f=k/N,x=(1-f)*m.p[id]+f*m.p[id+3],y=(1-f)*m.p[id+1]+f*m.p[id+4],z=(1-f)*m.p[id+2]+f*m.p[id+5];
      measure('post'+slot,z-L.ground(x,y),x,y);
    }
  }
}
for(const [i,item] of seen.get('kilnWall').entries()){
  // 初始施工石脚逐段验两侧下沿，不能只有中点埋在高坡内。
  const o=body.yards[i];
  const edges=new Set();
  const {p,a}=o,ca=cos(a),sa=sin(a);
  for(let j=item.i;j<item.i+item.n;j++){
    if((m.m[j*3]&31)!==G.MAT.stone)continue;
    const ps=[0,1,2].map(t=>{
      const b=9*j+t*3,x=m.p[b]-p[0],y=m.p[b+1]-p[1];
      return [ca*y-sa*x,ca*x+sa*y,m.p[b+2]-p[2]];
    });
    for(let b=0;b<3;b++){
      const c=ps[b],d=ps[(b+1)%3];
      if(abs(c[0]-d[0])<.865||abs(c[1]-d[1])>.001||min(abs(c[1]+1.548),abs(c[1]+1.149))>.001)continue;
      const key=[min(c[0],d[0]).toFixed(3),c[1].toFixed(3)].join('/');
      const low=local(o,(c[0]+d[0])*.5,c[1],(c[2]+d[2])*.5);
      if(low[2]>L.ground(...low)+.397||edges.has(key))continue;
      edges.add(key);
      for(let n=0;n<=N;n++){
        const pos=local(o,...c.map((v,k)=>v+(d[k]-v)*n/N));
        measure('wall'+i,pos[2]-L.ground(...pos),pos[0],pos[1]);
      }
    }
  }
  work.slabs+=edges.size;
}
check(work.piles===28&&work.slabs===112&&work.missing===0,'作坊墙脚离地或样本遗漏',work.piles,work.slabs,work.missing);
for(const k of legs){
  work.feet++;
  let land=Infinity,ring=0;
  for(let j=k;j<k+8*9;j+=3){
    const [x,y,z]=m.p.slice(j,j+3),h=z-L.ground(x,y);
    land=min(land,h);
    if(h<0)ring++;
  }
  check(land<-.12&&ring===12,'台脚下悬空',k,land,ring);
}
function sourceRay(o,d,first,last){
  let nearest=Infinity;
  const p=m.p,[dx,dy,dz]=d;
  for(let step=first*9;step<last*9;step+=9){
    const x=p[step],y=p[step+1],z=p[step+2],a=p[step+3]-x,b=p[step+4]-y,c=p[step+5]-z;
    const e=p[step+6]-x,f=p[step+7]-y,g=p[step+8]-z;
    const rx=dy*g-dz*f,ry=dz*e-dx*g,rz=dx*f-dy*e;
    const q=a*rx+b*ry+c*rz;if(abs(q)<1e-11)continue;
    const sx=o[0]-x,sy=o[1]-y,sz=o[2]-z;
    const u=(sx*rx+sy*ry+sz*rz)/q;if(u<0||u>1)continue;
    const hx=sy*c-sz*b,hy=sz*a-sx*c,hz=sx*b-sy*a;
    const v=(dx*hx+dy*hy+dz*hz)/q;if(v<0||v+u>1)continue;
    const t=(e*hx+f*hy+g*hz)/q;if(t>=0)nearest=min(nearest,t);
  }
  return nearest;
}
const draft=test.vent={count:grates.length,free:0,slats:0};
for(const [i,[x0,x1,z,f]] of grates.entries()){
  const id=i<2?2:4,body=seen.get('kilnWall')[id];
  for(let j=0;j<3;j++)for(let k=1;k<=N;k++){
    const u=x0+(x1-x0)*(.17+.664*k/N);
    for(const dy of [-1,1]){
      const side=dy>0?-1.82:-1.042;
      const ray=h=>{
        const start=f(u,side,z+h),end=f(u,side+.782*dy,z+h);
        return sourceRay(start,end.map((x,i)=>x-start[i]),body.i,body.i+body.n);
      };
      const pass=ray(.381+j*.643),block=ray(.667+.071+j*.643);
      if(pass>1)draft.free++;
      if(block<1)draft.slats++;
    }
  }
}
check(work.feet===56&&draft.count===4&&draft.slats===24*N&&draft.free===24*N,'工台脚或百叶漏检',work.feet,draft);
const homes=test.homes={stations:0,walls:0,exterior:0};
for(const [index,place] of body.homes.entries()){
  const section=seen.get('house')[index];
  const end=section.i+section.n;
  for(const side of [-1,1])for(let j=0;j<9;j++){
    const x=side*5.447,y=-3.07+j*.718;
    const z=L.ground(...local(place,4.57*side,y))-place.p[2]+.027;
    const p=local(place,x,y,z),q=local(place,side*3.803,y,z);
    const t=sourceRay(p,q.map((v,i)=>v-p[i]),section.i,end);
    if(t<1)homes.walls++;
    homes.stations++;
  }
}
check(homes.walls===homes.stations&&homes.stations===54,'居室侧墙脚',homes);
const shade=test.shade={samples:0,maxDelta:0};
const assess=(L0,seam)=>P.DEPTH_LIGHT.apply({},L0,L.start,{},seam).vale.sheds;
const plan=assess(L),field=assess({index:2},{air:.431,light:.831,land:L});
const empty=assess({index:2});
check(plan===field&&empty!==plan&&empty.every(v=>v===1e4),'石门另一侧沿用或遗留投影位置');
for(const [i,site] of [...body.yards,...body.homes].entries()){
  const [x,y,c,s]=plan.slice(i*4,i*4+4);
  for(const j of [-1,1])for(const k of [-1,1]){
    const a=site.job?3.563*j:4.48*j,b=site.job?1.284*k:3.193*k;
    const [u,v]=local(site,a,b);
    shade.maxDelta=max(shade.maxDelta,hypot(c*(v-y)-s*(u-x)-a,c*(u-x)+s*(v-y)-b));
    shade.samples++;
  }
  const [a,b]=site.gate||site.bulb;
  shade.maxDelta=max(shade.maxDelta,hypot(plan[i*4+40]-a,plan[i*4+41]-b));
}
check(shade.samples===40&&shade.maxDelta<.00003,'地面投影与灯架不同步',shade);
const drainage=test.drainage={channels:[],repairs:patches.length,wrong:0,rounds:0,worst:-1,peak:0};
for(const [k,yard] of body.yards.entries()){
  check(plan[k*4+42]===yard.down&&plan[k*4+43]===(yard.job==='vat'?2:yard.job==='pack'?1:0),'物料投影与坡向不符',k);
  if(yard.job!=='vat'){check(yard.rill==null,'非蒸窑被刷沟',k);continue;}
  const a=yard.rill,flow={side:yard.down,k,rows:a.length,drop:a[0]?.[2]-a.at(-1)?.[2],length:0};
  drainage.channels.push(flow);
  for(let j=1;j<a.length;j++){
    const p=a[j-1],q=a[j];
    flow.length+=hypot(p[0]-q[0],p[1]-q[1]);
    let last=p[2];
    for(let u=1;u<=N;u++){
      const x=p[0]+(q[0]-p[0])*u/N,y=p[1]+(q[1]-p[1])*u/N,z=L.ground(x,y);
      const delta=z-last;
      if(z==null||delta>.0001)drainage.wrong++;
      drainage.worst=max(drainage.worst,delta);
      drainage.rounds++;last=z;
    }
  }
  check(flow.length>3&&flow.drop>.22,'檐水未引入低段',flow);
}
check(drainage.channels.length===2&&!drainage.wrong&&drainage.repairs>0&&drainage.repairs<7,'引水方向、坡度或维修范围',drainage);
for(const [row,side] of ceramic){
  const s=row[2],e=row[3],v=[e[0]-s[0],e[1]-s[1]];
  const q=side===1?row.at(-1):row[0];
  for(const a of row){
    const dz=a[2]-L.ground(...a);
    check(dz<.139&&dz>=-.166,'陶片未落地',a,dz);
    drainage.peak=max(drainage.peak,dz);
  }
  check(abs(q[2]-L.ground(...q))>.132&&hypot(...v)>.127,'沟沿应压进土边',q);
}
// 实测每块瓦及麻带折角。端点在箱底下，带身连续经过箱盖，无内部敞面。
const goods=test.packages={ties:straps.length,turns:0,ceramic:plates.length,feet:0,lip:0};
for(const {stream,f,cx,y,h,h0} of straps){
  const ground=f(cx,y,h),cap=f(cx,y,h0);
  for(const end of [stream[0],stream.at(-1)])for(const p of end)
    check(p[2]<ground[2]&&p[2]>ground[2]-.014,'带尾未进入木台',p[2]-ground[2]);
  for(let i=0;i<stream.length;i++){
    const [a,b,c]=stream[i],w=hypot(a[0]-c[0],a[1]-c[1]);
    check(w>.071&&w<.08,'麻带宽度不连续',w);
    if(i===3||i===4)check(b[2]>cap[2]&&b[2]<cap[2]+.06,'麻带在盖板上浮空或穿木',i,b[2]-cap[2]);
    goods.turns++;
  }
}
for(const tile of plates)for(const [a,b,c] of tile){
  for(const end of [a,c]){
    check(end[2]-L.ground(...end)<-.053,'沟瓦一边未埋实',end);
    goods.feet++;
  }
  const h=b[2]-L.ground(...b);
  check(h>-.001&&h<.14,'瓦脊高度超过踝部或沉入泥底',h);
  goods.lip=max(goods.lip,h);
}
check(goods.ties===30&&goods.ceramic===56&&goods.feet===336&&goods.lip>.051,'箱件或沟体缺漏',goods);
const bank=test.foot={patches:arms.length,nodes:0,edges:0,rocks:[],clear:1e4,high:0,lip:-1e4,berm:0,highOffset:0,loose:0,cold:0,minRoot:1e4,maxDrop:0};
if(dense){
  const {points:r}=L.wallRibs;
  for(const {band,trim,code} of arms){
    let anchor=0,length=0;
    for(const [i,row] of band.entries()){
      const idx=trim[i],p=row[0].p;
      const t=(p[2]-r[idx+2])/(r[idx+8]-r[idx+2]);
      anchor=max(anchor,hypot(p[0]-r[idx]-t*(r[idx+6]-r[idx]),p[1]-r[idx+1]-t*(r[idx+7]-r[idx+1])));
      if(i)length+=hypot(p[0]-band[i-1][0].p[0],p[1]-band[i-1][0].p[1]);
      bank.edges++;
      for(const [t,q] of row.entries()){
        const a=q.p,d=L.ground(...a);
        check(d!=null&&L.roof(...a)!=null,'沉积越出可渲染边界',a);
        bank.clear=min(bank.clear,L.clear(...a));
        if(t===4)check(d!=null&&a[2]<d-.135,'崖下堆石边口悬浮',a,d);
        if(t>1&&d!==null)bank.high=max(bank.high,a[2]-d);
        if(t===1&&d!==null){
          bank.highOffset=max(bank.highOffset,hypot(a[0]-p[0],a[1]-p[1]));
          bank.lip=max(bank.lip,a[2]-d);
        }
        if(i&&t===4)for(let j=0;j<=N;j++){
          const b=band[i-1][t].p,q=a.map((x,k)=>x+(b[k]-x)*j/N);
          const seat=L.ground(...q);
          bank.berm++;
          if(seat==null){bank.cold++;continue;}
          const root=seat-q[2];
          bank.minRoot=min(root,bank.minRoot);
          bank.maxDrop=max(root,bank.maxDrop);
          if(root<.024){check(false,'沉积裙边离地',code,i,j,q,root);bank.loose++;}
        }
        bank.nodes++;
      }
    }
    check(anchor<.00012,'崖脚沉积未贴岩',code,anchor);
    bank.rocks.push({code,anchor,length});
  }
  check(bank.patches>=4&&bank.high<.341&&bank.clear>=3.125,'坡脚与路线',bank);
  check(!bank.cold&&bank.berm>3200&&bank.patches>=12&&bank.highOffset<.214&&bank.rocks.some(x=>x.code===8),'旧窑台岩缘、灯道与实崖支点',bank);
}
const report=()=>{test.ms=performance.now()-began;test.passed=!test.failed;
  if(folder){fs.mkdirSync(folder,{recursive:true});fs.writeFileSync(path.resolve(folder,'porches.json'),JSON.stringify(test,null,1));}
  console.log(JSON.stringify({faces:stats.faces,counts,posts:work.piles,slabs:work.slabs,worst:work.worst,high:work.high,errors:test.issues.slice(0,4)}));
  if(test.failed)process.exitCode=1;
};
report();
