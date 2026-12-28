// node --expose-gc scripts/test-depth-rim.cjs OUT [all|spill,...] [--approach] [--all] [--turn] [--look] [--area] [--audit]
// --plan 只重测可立面积与交互、出入口位置。--turn 复核全身转动，--look 测俯仰极限。
// 使用正式主角、双眼、肩臂、真手指。固定旧档位置，重开后实际贴墙走、沿两侧走、后退。
// --approach 另在每一条岩棱真截面前走到最近允许落脚处。--all 在旧图中的两处原始坐标检查全部物种。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {P,load,pet,step,draw}=require('./inspect-traveler.cjs')();
for(const n of ['fort_city','botany','groundStep','depthEco','depthLand','depthRelief','depthLinks','depthCache',
  'depthWind','depthUpland','depthBoughs','depthMeadow','depthCanopy','depthFen','depthGrotto',
  'depthHearth','depthVortex','depthAir','depthCraft','depthMap','depthWalk'])load(n);
const D=P.DEPTH_LAND,G=P.g3,W=P.DEPTH_WALK;
const {floor,abs,min,max,hypot,sin,cos,atan2,PI}=Math;
const [out,list='all']=process.argv.slice(2);
const all=process.argv.includes('--all'),audit=process.argv.includes('--audit'),approach=process.argv.includes('--approach');
const targets=[
  ['spill',16.8622703235,146.146369191,1.544962107],
  ['spill',28.7069841286,138.142983791,-2.078492],
  ['wind',-14.268885246,115.469130390,2.375761],
  ['meadow',8.544291570,54.514221358,-2.164138],
  ['canopy',1.096649655,12.242057033,-2.885131],
  ['grotto',39.521184665,132.885293166,2.377016],
  ['fen',21.161081695,167.779684649,-1.495415],
  ['hearth',56.543003345,-28.968465105,2.908335],
  ['vortex',51.063745749,-187.169313159,-1.359798]
];
const stats={all,approach,audit,spots:[],layers:{},errors:[]},issues=stats.errors;
const dist=(a,b)=>hypot(a.u-b.u,a.v-b.v);
const candidates=['cat','bat','brownbear','polarbear','tiger','albatross','chick','hippo'];
// 在独立的实际三角面上截取水平横线。眼到身体、身体到衣袖与指尖出现穿越才记为碰面。
function cross(m,at){
  const p=m.p,js=[],u=at.u,v=at.v;
  for(let i=0;i<p.length;i+=9){
    if(m.m[i/3]%32!==G.MAT.rock)continue;
    if(min(p[i],p[i+3],p[i+6])>u+1.64||max(p[i],p[i+3],p[i+6])<u-1.64||
       min(p[i+1],p[i+4],p[i+7])>v+1.64||max(p[i+1],p[i+4],p[i+7])<v-1.64)continue;
    if(min(p[i+2],p[i+5],p[i+8])>at.z+8.123||max(p[i+2],p[i+5],p[i+8])<at.z+.14)continue;
    const a=[i,i+3,i+6].sort((a,b)=>p[a+2]-p[b+2]);
    if(p[a[2]+2]-p[a[0]+2]<.014)continue;
    js.push(a);
  }
  return (x,y,z)=>{
    const dx=x-u,dy=y-v;
    for(let i=0;i<js.length;i++){
      const ab=js[i],a=ab[0],b=ab[1],c=ab[2];
      if(z<p[a+2]||z>=p[c+2])continue;
      const l=z<p[b+2]?a:b,r=l===a?b:c;
      const s=(z-p[a+2])/(p[c+2]-p[a+2]),t=(z-p[l+2])/(p[r+2]-p[l+2]);
      const x0=p[a]+s*(p[c]-p[a])-u,y0=p[a+1]+s*(p[c+1]-p[a+1])-v;
      const vx=p[l]+t*(p[r]-p[l])-u-x0,vy=p[l+1]+t*(p[r+1]-p[l+1])-v-y0;
      const den=dx*vy-dy*vx;
      if(abs(den)<1e-9)continue;
      const along=(x0*vy-y0*vx)/den,across=(x0*dy-y0*dx)/den;
      if(along>0&&along<1&&across>=0&&across<=1)return floor(a/9)+1;
    }
    return 0;
  };
}
function restore(L,q,yaw){
  const saved={rev:2,id:L.id,...q,yaw,pitch:-.122};
  const s={worldPoint:{rev:1,dest:null,depth:saved},depthRecord:{rev:2,book:{},seen:{},work:{},trips:[]}};
  const p=pet('cat');p.d.id='wall';p.action='fp';
  const f={keys:new Set(),p,q:{},safe:{},last:902};
  const v=W.create({get:()=>f,settings:()=>s,home:()=>true,speed:()=>1,sync(){},refresh(){},remember(){}});
  v.cache.cells.set(L.index,{L,gpu:{}});v.cache.prepare=()=>{};
  v.restore();
  assert.equal(f.depth.index,L.index);
  assert(!f.depth.pending&&Number.isFinite(f.q.u+f.q.v+f.q.z));
  return {v,f};
}
function move(L,q,yaw,key,n=36){
  const {f,v}=restore(L,q,yaw);
  const origin={...f.q},dt=1/60;
  let peak=0,hit=0;
  f.keys.add(key);
  for(let i=0;i<n;i++){
    const prior={...f.q};f.last+=dt*1e3;
    P.GROUND_STEP.start(f,null,dt,false,false);v.step(dt,false,false);
    assert(f.depth&&f.depth.index===L.index);
    peak=max(peak,dist(prior,f.q));
    if(W.hits(L,f.q.u,f.q.v,f.q.z))hit++;
  }
  const dx=f.q.u-origin.u,dy=f.q.v-origin.v;
  return {dist:dist(origin,f.q),forward:cos(yaw)*dx+sin(yaw)*dy,side:-sin(yaw)*dx+cos(yaw)*dy,peak,hit};
}
function sample(L,m,x,y,yaw){
  const q={u:x,v:y,z:W.base(L,x,y)},raw=cross(m,q),r=restore(L,q,yaw),at=r.f.q,hit=cross(m,at);
  const ids=all&&L.index===3?Object.keys(P.SPECIES):candidates;
  const record={id:L.id,from:q,at,yaw,offset:dist(q,at),types:ids.length,poses:0,eyesBefore:0,eyesNow:0,near:0,
    skin:{},fail:{},first:[],moves:{}};
  const next=restore(L,at,yaw).f.q;
  assert(dist(next,at)<1e-6&&abs(next.z-at.z)<1e-6,'已经安全的站位反复挪动');
  if(record.offset>2.21||W.hits(L,at.u,at.v,at.z))issues.push([L.id,'restore',q,at]);
  for(const who of ids){
    for(const mode of ['idle','walk','crouch']){
      for(const turn of [0,PI*.5,-PI*.5,PI]){
        const angle=yaw+turn;
        const {a}=step(who,mode,27.49,.23,{q:{...at},yaw:angle,depth:{index:L.index}},
          {pose:{walk:mode==='walk'?.96:0,ph:.76}});
        const e=a.eyeWorld;
        const view=r.v.camera(e,angle,-.122,0,0,1.328);
        assert(view.eye===e&&view.third===0&&view.yaw===angle);
        if(!turn&&raw(e[0]+q.u-at.u,e[1]+q.v-at.v,e[2]+q.z-at.z))record.eyesBefore++;
        if(hit(...e))record.eyesNow++;
        if(hit(e[0]+.25*cos(angle),e[1]+.25*sin(angle),e[2]))record.near++;
        const third=draw(a,false,false);
        for(const b of third.batches){
          const {t,p}=b;
          const group=b===third.cloth?t.slots.map(s=>s.replace(/[LR][0-9]?$/,'')):null;
          for(let i=0;i<p.length;i+=3){
            const k=group?group[t.muscle[i/3]]:b===third.head?'head':'tail';
            record.skin[k]=1+(record.skin[k]||0);
            const stroke=hit(p[i],p[i+1],p[i+2]);
            if(!stroke)continue;
            if(!record.fail[k])record.first.push({who,mode,turn,k,point:[p[i],p[i+1],p[i+2]],face:stroke-1});
            record.fail[k]=1+(record.fail[k]||0);
          }
        }
        record.poses++;
      }
    }
  }
  for(const k of ['f','l','r','b'])record.moves[k]=move(L,at,yaw,k);
  const {l,r:right,b}=record.moves;
  if(Object.values(record.moves).some(q=>q.hit||q.peak>.172)||min(-l.side,right.side)<.14||b.forward>-.115)
    issues.push([L.id,'move',record.moves]);
  if(record.eyesNow||record.near)issues.push([L.id,'eye',record.eyesNow,record.near]);
  if(Object.keys(record.fail).length)issues.push([L.id,'skin',record.fail]);
  stats.spots.push(record);console.log(L.id,'delta',record.offset,'raw',record.eyesBefore,'now',record.eyesNow,'fail',record.fail);
}
function distance(L,u,v,z,range=2.21){
 const {points:p,row,refs,offsets,ox,oy,tile,nx,ny}=L.wallRibs;
 const x0=max(0,floor((u-range-ox)/tile)),x1=min(nx-1,floor((u+range-ox)/tile));
 const y0=max(0,floor((v-range-oy)/tile)),y1=min(ny-1,floor((v+range-oy)/tile));
 let nearest=range,nx0=0,ny0=0;
 function line(x,y,a,b){
   const dx=a-x,dy=b-y,t=max(0,min(1,((u-x)*dx+(v-y)*dy)/(dx*dx+dy*dy||1)));
   const ox=x+t*dx-u,oy=y+t*dy-v,d=hypot(ox,oy);
   if(d<nearest){nearest=d;nx0=ox;ny0=oy}
 }
 function blade(a,b,c){
   const h0=p[a+2],h1=p[b+2],h2=p[c+2];
   if(z<min(h0,h1,h2)||z>max(h0,h1,h2))return;
   let x,y,taken=0;
   function cut(i,j){
     const s=p[i+2],t=p[j+2];
     if(z<min(s,t)||z>=max(s,t)||s===t)return;
     const k=(z-s)/(t-s),cx=p[i]+k*(p[j]-p[i]),cy=p[i+1]+k*(p[j+1]-p[i+1]);
     if(taken)line(cx,cy,x,y);else{x=cx;y=cy;taken++;}
   }
   cut(a,b);cut(b,c);cut(c,a);
 }
 for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
   const cell=y*nx+x;
   for(let k=offsets[cell];k<offsets[cell+1];k++){
     const start=refs[k]*row;
     for(let n=start;n<start+row-6;n+=6){blade(n,n+3,n+9);blade(n,n+9,n+6);}
   }
 }
 return {nearest,nx:nx0,ny:ny0};
}
function inspect(L){
 const {points:p,row}=L.wallRibs,spec={id:L.id,ribs:p.length/row,seen:0,worst:10,peak:0,stations:0,way:0,low:Array(7).fill(0),near:0,sides:0};
 const dz=[.92,1.77,2.94,4.67,5.56,6.36,7.47];
 for(let j=0;j<p.length;j+=row){
   const x=(p[j]+p[j+3])/2,y=(p[j+1]+p[j+4])/2,dx=L.edge(x+.124,y)-L.edge(x-.124,y),dy=L.edge(x,y+.124)-L.edge(x,y-.124);
   const l=hypot(dx,dy);if(l<.00001)continue;
   for(let t=.257;t<1.783;t+=.114){
     const u=x+dx/l*t,v=y+dy/l*t,z=W.base(L,u,v);if(z==null||W.hits(L,u,v,z))continue;
     spec.seen++;let mr=10;
     for(let k=0;k<dz.length;k++){
       const c=distance(L,u,v,z+dz[k],.987),d=c.nearest;
       mr=min(mr,d);
       if(d<.969)spec.low[k]++;
       if(d<spec.worst){spec.worst=d;spec.point={u,v,z,dz:dz[k],edge:L.edge(u,v),dx:c.nx,dy:c.ny};}
     }
     if(mr<.969){spec.near++;spec.peak=max(spec.peak,L.edge(u,v));
       if(L.clear(u,v)<1.73)spec.way++;
       if(L.doors.some(p=>hypot(p.x-u,p.y-v)<7))spec.stations++;
     }
     break;
   }
 }
 if(spec.near||!spec.seen)issues.push([L.id,"rim",spec]);
 return spec;
}

// 逐个物种让主角在狭窄墙边转身，量巾尾和尾巴所有表面顶点到身体轴线的距离。
// 四种姿势各扫七个步相，后摆与两侧前伸都要容得下。上身关节和眼位不另造替代模型。
function folds(at){
  const r=stats.turn={poses:0,count:0,max:{tail:0,streamer:0,head:0,cloth:0},samples:{},failed:{}};
  for(const who of Object.keys(P.SPECIES))for(const mode of ['idle','walk','crouch','run']){
    for(const ph of [0,.73,1.42,2.18,3.35,4.29,5.4]){
      // 疾跑沿用行走的空手姿势。把 'run' 填进 work 动词会额外装配一个临时工具。
      const run=mode==='run',p=pet(who),keys=new Set();
      if(run){keys.add('run');keys.add('f');p.anim='run';}
      const {a}=step(who,run?'walk':mode,27.49+ph,.23,{q:{...at},yaw:ph,depth:{index:3},p,keys},
        {pose:{walk:mode==='walk'?.96:run?1.31:0,ph}});
      assert(a.frame.headMove.rimFold>.96,'贴壁没有收拢');
      const third=draw(a,false,false);r.poses++;
      for(const b of third.batches){
        assert(b===third.cloth||b===third.head||b.t===a.frame.face.tailMesh?.t,'无器具步行多出其他物件');
        const {t,p}=b,part=b===third.cloth?'cloth':b===third.head?'head':'tail';
        const tip=part==='cloth'?t.slots.indexOf('streamer'):-1;
        for(let i=0;i<p.length;i+=3){
          const k=part==='cloth'&&t.muscle[i/3]===tip?'streamer':part;
          const x=p[i]-at.u,y=p[i+1]-at.v,d=hypot(x,y);
          r.count++;
          if(d>r.max[k]){r.max[k]=d;r.samples[k]=[who,mode,ph,x,y];}
          if(d>(k==='head'?.967:.937))r.failed[who+'/'+k]=max(r.failed[who+'/'+k]||0,d);
        }
      }
    }
  }
  if(Object.keys(r.failed).length)issues.push(['turn',r.failed]);
}
function write(){
  fs.mkdirSync(out,{recursive:true});
  fs.writeFileSync(path.join(out,'rim.json'),JSON.stringify(stats,(k,v)=>typeof v==='number'?+v.toFixed(7):v,2));
}
// 按同一张地面网格量旧判法和新判法。两者共享高度、屋顶、树和器械，只把实测岩壁从旧判法中拿开。
function area(L){
  const {ox,oy,nx,ny,tile}=L.wallRibs,delta=.493;
  const old=Object.assign(Object.create(L),{wallRibs:null});
  const stats={delta,samples:0,open:0,unsafe:0,kept:0,path:0,lost:0,nearDoor:0};
  const start=performance.now();
  for(let j=0;j*delta<ny*tile;j++)for(let i=0;i*delta<nx*tile;i++){
    const x=ox+i*delta,y=oy+j*delta,z=W.base(L,x,y);stats.samples++;
    if(z==null||W.hits(old,x,y,z))continue;
    const path=L.clear(x,y)<1.369;
    if(path)stats.path++;
    stats.open++;
    if(!W.hits(L,x,y,z)){stats.kept++;continue;}
    stats.unsafe++;
    if(path)stats.lost++;
    if(L.doors.some(p=>hypot(p.x-x,p.y-y)<5.74))stats.nearDoor++;
  }
  stats.ms=performance.now()-start;
  if(!stats.kept||stats.open!==stats.kept+stats.unsafe)issues.push([L.id,'area',stats]);
  return stats;
}
function angles(at){
  const r=stats.look={poses:0,max:{},failed:{}};
  for(const who of Object.keys(P.SPECIES)){
    let far=0;
    for(const mode of ['idle','walk','run','crouch'])for(const ph of [.02,1.421,3.317,4.91]){
      const run=mode==='run',p=pet(who),keys=new Set();
      if(run){keys.add('run');keys.add('f');p.anim='run';}
      for(const pitch of [-1.324,-.61,-.349,-.122,.173,.512,1.29]){
        const {a}=step(who,run?'walk':mode,27.49+ph,.23,{q:{...at},yaw:ph,depth:{index:3},p,keys,pitch},
          {pose:{walk:mode==='walk'?.96:run?1.31:0,ph}});
        const f=a.frame,F=P.FOLK_FACES.pose(f.p,f.rig.style.width,f.headMove);
        const A=F.headMesh.P,c=cos(f.yaw),s=sin(f.yaw),k=D.K,x0=f.origin[0]-at.u,y0=f.origin[1]-at.v;
        for(let i=0;i<A.length;i+=3){
          const x=A[i],y=A[i+1],z=A[i+2],d=hypot(x0+(c*x-s*y)/k,y0+(s*x+c*y)/k);
          if(d>far){far=d;r.max[who]={mode,pitch,ph,d,x,y,z};}
        }
        r.poses++;
      }
    }
    if(far>.967)r.failed[who]=far;
  }
  if(Object.keys(r.failed).length)issues.push(['look',r.failed]);
}
function inspectLayer(k){
  const L=D.level(k),id=L.id;
  if(list!=='all'&&!list.split(',').includes(id))return;
  L.solids.length=0;
  const m=new G.Mesh();P.DEPTH_ART.build(m,L);
  const own=new G.Mesh();P['DEPTH_'+L.id.toUpperCase()]?.build(own,L);
  P.DEPTH_CRAFT.build(own,L);P.DEPTH_AIR.build(own,L);
  const layer=stats.layers[id]={solids:L.solids.length,work:0,road:0,door:0};
  if(!process.argv.includes('--plan'))for(const target of targets)if(target[0]===id)sample(L,m,...target.slice(1));
  if(k===3&&process.argv.includes('--turn'))folds(stats.spots[0].at);
  if(k===3&&process.argv.includes('--look'))angles(stats.spots[0].at);
  if(process.argv.includes('--area')||process.argv.includes('--plan'))layer.area=area(L);
  function clear(u,v,k){
    const z=W.base(L,u,v);
    if(z==null||W.hits(L,u,v,z))issues.push([id,k,u,v,z]);
    layer[k]++;
  }
  for(const pin of L.pins.filter(p=>p.kind==='work'))clear(pin.u-2.13,pin.v,'work');
  for(const site of L.craftData?.sites||[])clear(site.x,site.y,'work');
  for(const p of L.doors)clear(p.x+p.X*p.side*2.366,p.y+p.Y*p.side*2.366,'door');
  if(approach)layer.check=inspect(L);
  write();
}
for(const k of [3,1,4,0,5,2,6,7]){inspectLayer(k);global.gc?.();}
write();
console.log('spots',stats.spots.length,'poses',stats.spots.reduce((s,e)=>s+e.poses,0),'errors',issues.length);
if(!audit)assert.deepEqual(issues,[]);
