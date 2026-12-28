// 连续采样篾篮、滑帆、筏子和潜钟。站柱、灯、索架和实际帆片逐三角形求交。相机从角色背后看向肩轴。
// node scripts/test-depth-carriage.cjs 目录 [1,2|0,3] [--shore] [--dense] [--audit]
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {P,load}=require('./inspect-traveler.cjs')(),{K,face,touches,detached}=require('./surface-contact.cjs');
for(const name of ['fort_city','botany','depthEco','depthLand','depthRelief','depthLinks','depthAir','depthCache','depthWind','depthWalk'])load(name);
const D=P.DEPTH_LAND,A=P.DEPTH_LINKS,G=P.g3,M=G.MAT,V=P.DEPTH_WALK;
const out=process.argv[2],scope=(process.argv[3]||'1,2').split(',').map(Number);
const shore=process.argv.includes('--shore')||scope.some(k=>D.runs[k]?.deep);
if(shore)for(const name of ['depthUpland','depthBoughs','depthMap','depthCraft','depthMeadow','depthHearth','depthCanopy','depthFen','depthGrotto'])load(name);
const dense=process.argv.includes('--dense'),audit=process.argv.includes('--audit');
const materials=[];for(const [key,m] of Object.entries(M))materials[m]=key;
const val=(i,k)=>materials[i.m[k*3]%32];
const {min,max,cos,sin,abs,PI,floor,round}=Math;
const f={q:{lv:0},last:1e4},vale=V.create({get:()=>f,settings:()=>({})});
const grid=x=>floor(x*1.13),DARK=1e-7;
const hash=(i,j)=>i*65536+j;
function segment(a,b,t){
  const x=t.a[0],y=t.a[1],z=t.a[2];
  const ax=t.b[0]-x,ay=t.b[1]-y,az=t.b[2]-z,bx=t.c[0]-x,by=t.c[1]-y,bz=t.c[2]-z;
  const dx=b[0]-a[0],dy=b[1]-a[1],dz=(b[2]-a[2])/K;
  const hx=dy*bz-dz*by,hy=dz*bx-dx*bz,hz=dx*by-dy*bx,den=hx*ax+hy*ay+hz*az;
  if(abs(den)<DARK)return false;
  const ux=a[0]-x,uy=a[1]-y,uz=a[2]/K-z,S=ux*hx+uy*hy+uz*hz;
  const s=S/den;if(s<0||s>1)return false;
  const rx=uy*az-uz*ay,ry=uz*ax-ux*az,rz=ux*ay-uy*ax;
  const j=(rx*dx+ry*dy+rz*dz)/den;
  if(j<0||j+s>1)return false;
  const d=(bx*rx+by*ry+bz*rz)/den;
  return d>0&&d<1?d:0;
}
function deckHeight(p,x,y){
  const a=p.a,b=p.b,c=p.c;
  const ux=b[0]-a[0],uy=b[1]-a[1],vx=c[0]-a[0],vy=c[1]-a[1],q=ux*vy-uy*vx;
  if(abs(q)<1e-7)return -Infinity;
  const s=((x-a[0])*vy-(y-a[1])*vx)/q,t=(ux*(y-a[1])-uy*(x-a[0]))/q;
  return s<-1e-6||t<-1e-6||s+t>1+1e-6?-Infinity:(a[2]+(b[2]-a[2])*s+(c[2]-a[2])*t)*K;
}
// 岩廊与多层通路在俯视图上会重叠。把车体外的整个索道表皮反查上下层，
// 允许在站内明确的交接缝使用梁柱和挡墙，站外路面与正常跳跃净空应保持通畅。
function gallery(L,r,k,shore,link){
  const top=L.index===r.a,base=top?r.from:r.to,post=D.cab(k,top?-.917/r.len:1+.917/r.len);
  const sample={trials:0,overlap:0,hits:0,postTop:-1e5,rock:1e5};
  for(let i=0;i<shore.p.length;i+=9){
    if(abs(shore.p[i]-post.u)>12||abs(shore.p[i+1]-post.v)>12)continue;
    const z=deckHeight(face(shore.p,i),post.u,post.v);
    if(z>post.z+18.421)sample.rock=min(sample.rock,z);
  }
  const measure=(x,y,z,i)=>{
    if(abs(x-post.u)<.159&&abs(y-post.v)<.159&&val(link,i)=== 'metal'){
      sample.postTop=max(sample.postTop,z);
    }
    const u=(x-base[0])*r.tx+(y-base[1])*r.ty;
    const v=(y-base[1])*r.tx-(x-base[0])*r.ty;
    if(abs(u)<6.124&&abs(v)<8.32)return;
    sample.trials++;
    const floor=L.ground(x,y);
    if(floor==null||L.edge(x,y)<.086)return;
    sample.overlap++;
    if(z<floor-.086||z>floor+10.832)return;
    sample.hits++;sample.first??={i,x,y,z,floor,clear:L.clear(x,y),material:val(link,i)};
  };
  const p=link.p;
  for(let i=0;i<p.length;i+=9){
    const a=p[i],b=p[i+1],c=p[i+2];
    const x=p[i+3]-a,y=p[i+4]-b,z=p[i+5]-c;
    const u=p[i+6]-a,v=p[i+7]-b,w=p[i+8]-c;
    const span=max(abs(x),abs(y),abs(z/K),abs(u),abs(v),abs(w/K));
    const n=dense?max(1,min(11,Math.ceil(1.438*span))):1;
    for(let j=0;j<=n;j++)for(let l=0;l<=n-j;l++){
      measure(a+(j*x+l*u)/n,b+(j*y+l*v)/n,c+(j*z+l*w)/n,i/9);
    }
    measure(a+(x+u)/3,b+(y+v)/3,c+(z+w)/3,i/9);
  }
  sample.inset=sample.postTop-sample.rock;
  return sample;
}
function shoreLines(r,index,report,link){
  const edges=report.docks=[];
  for(const id of [r.a,r.b]){
    const L=D.level(id),dock=L.doors.find(j=>j.cable),m=new G.Mesh();
    const item={id:L.id,faces:0,walk:0,plant:0};edges.push(item);
    assert(dock&&D.inBerth(L,dock.x,dock.y));
    L.solids.length=0;
    P.DEPTH_ART.build(m,L);P['DEPTH_'+L.id.toUpperCase()].build(m,L);
    P.DEPTH_CRAFT.build(m,L);P.DEPTH_AIR.build(m,L);
    item.gallery=gallery(L,r,report.k,m,link);
    for(let j=0;j<m.p.length;j+=9){
      const x=m.p[j],y=m.p[j+1];
      if(abs(x-dock.x)>17||abs(y-dock.y)>17)continue;
      const tri=face(m.p,j);
      if(tri.z*K>dock.z+30||tri.Z*K<dock.z-28)continue;
      tri.mat=L.id+'/'+val(m,j/9);
      if(tri.mat===L.id+'/leaf'&&[tri.a,tri.b,tri.c].some(([x,y,z])=>D.inBerth(L,x,y)&&abs(z*K-dock.z)<2.25))item.plant++;
      for(let i=grid(tri.x);i<=grid(tri.X);i++)for(let y=grid(tri.y);y<=grid(tri.Y);y++){
        const key=hash(i,y);if(!index.has(key))index.set(key,[]);
        index.get(key).push(tri);
      }
      item.faces++;
    }
    let prev;
    for(let x=-3.54;x<=2.08;x+=.033){
      const q={u:dock.x+dock.X*dock.side*(2.524-x),v:dock.y+dock.Y*dock.side*(2.524-x)};
      const ground=V.base(L,q.u,q.v);
      assert(ground!=null&&!V.hits(L,q.u,q.v,ground),L.id+' 上岸受阻 '+x);
      if(prev)assert(V.canStep(L,prev,q),L.id+' 码头落差 '+x);
      prev=q;item.walk++;
    }
  }
}
// 井中菌盖在真实壁面上长出。用精确的共顶点连通关系追溯每一道发光生长边。
function gallerySkin(m,k){
  const mesh=new Map(),anchors=new Set(),shine=[],leaves=new Set(),woody=[];
  const point=i=>[m.p[i],m.p[i+1],m.p[i+2]],key=p=>p.join(',');
  const find=x=>{
    let p=x;
    while(mesh.get(p)!==p)p=mesh.get(p);
    mesh.set(x,p);return p;
  };
  let raw=0,lit=0;
  for(let i=0;i<m.p.length;i+=9){
    const j=i/3,mat=m.m[j]&31;
    if(mat===M.leaf)for(let n=0;n<3;n++){
      const w=m.w[j+n];
      if(w<2097152||w>=4194304)raw++;
      else if((w&65535)===128){
        const p=point(i+3*n);
        // 井口上方另有门廊石缝蕨，这里只量井壁自身的植株。
        if(k||p[2]<D.runs[0].from[2]-1.3)leaves.add(key(p));
      }
    }
    if(mat===M.bark&&!k)for(let n=0;n<3;n++)woody.push(point(i+3*n));
    if(k!==3)continue;
    const pts=[key(point(i)),key(point(i+3)),key(point(i+6))];
    if(mat===M.rock)for(const p of pts)anchors.add(p);
    if(mat!==M.moss&&mat!==M.flat)continue;
    if(m.w[j]===-993){shine.push(pts[0]);lit++;}
    for(const p of pts)if(!mesh.has(p))mesh.set(p,p);
    const root=find(pts[0]);
    for(const p of pts)mesh.set(find(p),root);
  }
  const hold=new Set(Array.from(anchors).filter(x=>mesh.has(x)).map(find));
  const blooms=new Set(shine.map(find));
  const adrift=Array.from(blooms).filter(x=>!hold.has(x));
  const furthest=k===0?max(0,...Array.from(leaves,t=>{
    const [x,y,z]=t.split(',').map(Number);
    return min(...woody.map(p=>Math.hypot(x-p[0],y-p[1],(z-p[2])/K)));
  })):null;
  return {triangles:m.p.length/9,raw,leaves:leaves.size,furthest,lit,blooms:blooms.size,adrift};
}
function check(k){
  const r=D.runs[k],water=k===2;
  const count=dense?max(801,Math.ceil(2*r.duration*60)):max(163,Math.ceil(r.duration*30));
  const report={name:r.name,k,samples:count+1,grids:0,gaps:0,below:0,above:0,contacts:0,broken:0,clash:0,frames:0,first:0,near:0,views:0,wall:0,groups:{},examples:{},camera:[],lens:0,nearFrames:[],occluded:{},surfaces:{}};
  const local=p=>[(p[0]-r.from[0])*r.tx+(p[1]-r.from[1])*r.ty,(p[1]-r.from[1])*r.tx-(p[0]-r.from[0])*r.ty,p[2]-r.from[2]];
  const staticMesh=new G.Mesh(),index=new Map(),wires=new Set(),original=P.CITY.rootLine;
  const waterLine=new Map(),quad=staticMesh.quad;
  // 跌水和引水槽按实景主水片测落差。取上下游横截面的中值，避开水花与岸唇碎沫。
  staticMesh.quad=function(a,b,c,d,col,mat,...rest){
    if(mat===M.lake){
      for(const p of [a,b,c,d]){
        const [x]=local(p),key=x.toFixed(4);
        let sample=waterLine.get(key);
        if(!sample)waterLine.set(key,sample=[]);
        sample.push(p[2]);
      }
    }
    return quad.call(this,a,b,c,d,col,mat,...rest);
  };
  P.CITY.rootLine=(m,ps,a,b,c,mat,...rest)=>{
    const from=m.p.length/9,wire=mat===M.metal&&a<.09&&ps.every(q=>abs(local(q)[1])<1e-3)&&abs(local(ps[0])[0]-local(ps.at(-1))[0])>.01;
    const result=original(m,ps,a,b,c,mat,...rest);
    if(wire)for(let i=from;i<m.p.length/9;i++)wires.add(i);
    return result;
  };
  const begin=performance.now();
  A.build(staticMesh,k);P.CITY.rootLine=original;
  report.garden=gallerySkin(staticMesh,k);
  report.staticMs=performance.now()-begin;report.triangles=staticMesh.p.length/9;
  const levels=[...waterLine].sort((a,b)=>Number(a[0])-Number(b[0]))
    .map(([,s])=>s.sort((a,b)=>a-b)[floor(s.length*.5)]);
  report.water={sections:levels.length,drop:levels[0]-levels.at(-1),
    uphill:max(0,...levels.slice(1).map((x,i)=>x-levels[i]))};
  assert(wires.size>0,'没找到主缆');
  const posts=[];
  for(let j=0;j<staticMesh.p.length;j+=9){
    const mat=val(staticMesh,j/9);
    if(['lake','grass','leaf','flat'].includes(mat))continue;
    const b=face(staticMesh.p,j);b.mat=wires.has(b.i)?'wire':mat;
    const bounds=[b.a,b.b,b.c].map(local);
    if(mat){
      for(const v of [b.a,b.b,b.c])posts.push(v[0],v[1],(v[2]-D.cab(k,local(v)[0]/r.len).z/K)*K);
    }
    if(bounds.every(p=>p[1]<-7.7)||bounds.every(p=>p[1]>7.7))continue;
    for(let i=grid(b.x);i<=grid(b.X);i++)for(let l=grid(b.y);l<=grid(b.Y);l++){
      const id=hash(i,l);if(!index.has(id))index.set(id,[]);index.get(id).push(b);
    }
  }
  report.drift=detached(posts,.036);
  if(shore)shoreLines(r,index,report,staticMesh);
  let sequence=0;
  function each(x,X,y,Y,z,Z,fn){
    sequence++;
    for(let i=grid(x);i<=grid(X);i++)for(let j=grid(y);j<=grid(Y);j++){
      const entries=index.get(hash(i,j));if(!entries)continue;
      for(const b of entries){
        if(b.seq===sequence||x>b.X||X<b.x||y>b.Y||Y<b.y||z>b.Z||Z<b.z)continue;
        b.seq=sequence;
        if(fn(b))return true;
      }
    }
  }
  for(let i=0;i<=count;i++){
    const h=i/count,q=D.cab(k,h),mesh=new G.Mesh(),before=report.clash;
    A.carriage(mesh,k,h,true,h*r.duration+2.169);
    report.dynamic=mesh.p.length/9;
    let hit=false;
    const parts=[],foot=[];
    for(let j=0;j<mesh.p.length;j+=9){
      const a=face(mesh.p,j),limit=.034,top=a.Z*K-q.z;
      if(top>1.074&&a.z*K<q.z+10.262)parts.push(a);
      if(shore&&top>-.17&&a.z*K<q.z+.17)foot.push(a);
      each(a.x-limit,a.X+limit,a.y-limit,a.Y+limit,a.z-limit,a.Z+limit,b=>{
        const name=val(mesh,a.i);
        if(b.mat==='wire'&&top>(water?12.9:11.85)&&['cloth','metal'].includes(name)){
          if(touches(a,b,limit))hit=true;
          return;
        }
        if(!touches(a,b,0))return;
        const key=(top<2.3?'deck.':top<8?'post.':top<11.5?'sail.':'hanger.')+name+'/'+b.mat;
        report.clash++;
        report.groups[key]=1+(report.groups[key]||0);
        report.examples[key]??={h,faces:[a.i,b.i],q,top};
      });
    }
    if(shore){
      // 两岸站内到舱中心之间，沿靴掌宽度取五条铅垂线。真实木板缝不能同时漏掉半掌。
      const bases=[];
      for(const [u,v] of [[0,0],[.079,.13],[-.079,.13],[.079,-.13],[-.079,-.13]]){
        const x=q.u+u*r.tx-v*r.ty,y=q.v+u*r.ty+v*r.tx;
        let z=-Infinity;
        each(x,x,y,y,(q.z-.167)/K,(q.z+.167)/K,t=>{z=max(z,deckHeight(t,x,y))});
        for(const a of foot)z=max(z,deckHeight(a,x,y));
        bases.push(z-q.z);
      }
      const valid=bases.filter(x=>abs(x)<.066);
      report.grids+=bases.length;
      if(!valid.length||valid.length<3||bases.some(x=>x>.154)){
        report.gaps++;report.gapCase??={h,q,bases};
      }
      report.above=max(report.above,...valid);
      report.below=min(report.below,...valid);
    }
    if(before!==report.clash)report.frames++;
    if(hit)report.contacts++;else report.broken++;
    if(i%(dense?8:6)!==0&&i!==count)continue;
    Object.assign(f.q,q);f.depth={index:r.a,run:{k,f:h,pause:true}};
    const head=[q.u,q.v,q.z+5.604],focus=[q.u,q.v,q.z+5.604*.814],n=dense?40:18;
    for(let v=0;v<n;v++){
      const yaw=Math.atan2(r.ty,r.tx)+v*2*PI/n;
      const first=vale.camera(head,yaw,-.175,0,0,1.328);
      assert(first.eye===head&&first.pitch===-.175&&first.third===0&&first.yaw===yaw);
      for(const pitch of [-.894,-.514,-.15,.226,.735]){
        const cam=vale.camera(head,yaw,pitch,7.4,0,1.328),a=cam.eye,b=focus;report.views++;
        assert(a.every(Number.isFinite)&&cam.yaw===yaw);
        if(!cam.third){report.first++;continue;}
        if(cam.third<2.42)report.near++;
        let nearest=Infinity,part;
        const low=min(a[2],b[2])/K,high=max(a[2],b[2])/K;
        for(const tri of parts){
          if(tri.Z<low||tri.z>high)continue;
          const t=segment(a,b,tri);
          if(t&&t<nearest){nearest=t;part=tri;}
        }
        if(part){
          const mat=val(mesh,part.i);
          report.occluded[mat]=1+(report.occluded[mat]||0);
          if(nearest*cam.third<.291){
            report.lens++;report.surfaces[mat]=1+(report.surfaces[mat]||0);
            if(report.nearFrames.length<12)report.nearFrames.push({h,yaw,pitch,eye:a,near:nearest*cam.third,side:part.i,mat});
          }
        }
        each(min(a[0],b[0]),max(a[0],b[0]),min(a[1],b[1]),max(a[1],b[1]),min(a[2],b[2])/K,max(a[2],b[2])/K,t=>{
          if(!segment(a,b,t))return;
          report.wall++;
          if(report.camera.length<18)report.camera.push({h,yaw,pitch,at:a,face:t.i,mat:t.mat});
          return true;
        });
      }
    }
  }
  return report;
}
// 圆井用真实吊舱做一次连续扫掠。把入口岩面、井沿、吊索和沿壁灯一起放进同一坐标系。
// 下站的木底本来就要落在台脚内，只允许底座接触，操作者不能隔着岩板挪上去。
// 到站后角色已经在走路，镜头却仍可能从停着的篮顶或牵索后面看人。
function departure(k,down,region,c,parts,fixed){
  const post=region?.main||D.throat,goal=down?post[1]:post.at(-2);
  const yaw=Math.atan2(goal[1]-c.v,goal[0]-c.u),index=region?.index??-1;
  const next={views:0,first:0,lens:0,roof:0,frame:0,wire:0,leap:0,notes:[]};
  const rig=parts.concat(fixed.filter(t=>t.mat.startsWith('lift/')));
  if(region)vale.cache.cells.set(index,{L:region,gpu:true});
  f.depth={index};
  for(const height of [4.426,5.273,6.475])for(const look of [-.629,-.164,.128]){
    let previous;
    for(let j=0;j<=(dense?125:55);j++){
      const d=j*(dense?.077:.175),x=c.u+d*cos(yaw),y=c.v+d*sin(yaw),z=V.base(region,x,y);
      if(z==null||V.hits(region,x,y,z))break;
      Object.assign(f.q,{u:x,v:y,z});
      const head=[x,y,z+height],aim=[x,y,z+Math.min(5.513,.814*height)];
      const eye=vale.camera(head,yaw,look,0,0,1.328);
      assert(eye.eye===head&&eye.yaw===yaw&&eye.pitch===look);
      const test=vale.camera(head,yaw,look,7,0,1.328),a=test.eye;
      next.views++;assert.equal(test.yaw,yaw);
      if(!test.third){next.first++;continue;}
      if(previous)next.leap=max(next.leap,Math.abs(previous-test.third));
      previous=test.third;
      let hard,nearest=1;
      for(const tri of rig){
        if(tri.z*K>max(aim[2],a[2])||tri.Z*K<min(aim[2],a[2]))continue;
        if(tri.x>max(x,a[0])||tri.y>max(y,a[1])||tri.X<min(x,a[0])||tri.Y<min(y,a[1]))continue;
        const u=segment(a,aim,tri);
        if(u&&u<nearest){nearest=u;hard=tri;}
      }
      if(!hard)continue;
      const gap=nearest*test.third;
      const roof=k===3&&hard.mat==='metal'&&hard.Z*K>=c.z+8.412;
      if(gap<.244)next.lens++;
      if(roof)next.roof++;else if(hard.mat.includes('cloth'))next.wire++;else next.frame++;
      if((roof||gap<.244)&&next.notes.length<4)next.notes.push({d,height,look,gap,part:hard.i,m:hard.mat});
    }
  }
  vale.cache.cells.delete(index);
  return next;
}
function well(k){
  const r=D.runs[k],home=r.from,low=r.to,body=new G.Mesh(),fixed=[];
  const {hypot}=Math;
  const report={k,name:r.name,views:0,first:0,wall:0,lens:0,frames:0,clash:0,near:0,drift:[],broken:0,
    material:{},examples:[],camera:[],skin:{},gaps:0,clear:100,support:0,holes:0,step:0,rests:[]};
  const collect=(m,name)=>{
    for(let j=0;j<m.p.length;j+=9){
      if(abs(m.p[j]-home[0])>15||abs(m.p[j+1]-home[1])>15)continue;
      const t=face(m.p,j);
      if(t.x>home[0]+3.15||t.X<home[0]-3.15||t.y>home[1]+3.15||t.Y<home[1]-3.15)continue;
      if(t.z*K>home[2]+11.2||t.Z*K<low[2]-.7)continue;
      t.mat=name+'/'+val(m,t.i);fixed.push(t);
    }
  };
  A.build(body,k);collect(body,'lift');report.garden=gallerySkin(body,k);
  if(shore)for(const index of [r.a,r.b]){
    if(index<0)continue;
    const m=new G.Mesh(),L=D.level(index);
    L.solids.length=0;
    P.DEPTH_ART.build(m,L);P['DEPTH_'+L.id.toUpperCase()].build(m,L);
    P.DEPTH_CRAFT.build(m,L);P.DEPTH_AIR.build(m,L);
    collect(m,L.id);
  }
  const N=dense?480:80;
  const pt=(a,d,z)=>[home[0]+d*cos(a),home[1]+d*sin(a),home[2]+z];
  for(let i=0;i<N;i++){
    const angle=(i+.225)*PI*2/N;
    const a=pt(angle,0,-.634),b=pt(angle,3.12,-.634);
    for(const tri of fixed){
      const d=segment(a,b,tri)*3.12;
      if(d)report.clear=min(report.clear,d);
    }
  }
  const frames=max(216,Math.ceil(-r.rise*(dense?5.12:1.04)));
  report.samples=frames+1;
  for(let slot=0;slot<=frames;slot++){
    const h=slot/frames,q=D.cab(k,h),mesh=new G.Mesh(),before=report.clash;
    A.carriage(mesh,k,h,true,h*r.duration+1.447);
    const parts=[],tread=[];
    const local=fixed.filter(t=>t.z*K<=q.z+10.49&&t.Z*K>=q.z-.53);
    for(let j=0;j<mesh.p.length;j+=9){
      const t=face(mesh.p,j);
      if(t.z*K>q.z+10.411)continue;
      if(t.Z*K<q.z-1.11)continue;
      t.mat=val(mesh,t.i);
      if(t.z*K<=q.z+.521&&t.Z*K>=q.z-.096)tread.push(t);
      if(t.z*K<=q.z+10.32&&t.Z*K>=q.z+1.123)parts.push(t);
      for(const u of local){
        if(t.x>u.X||t.X<u.x||t.y>u.Y||t.Y<u.y||t.z>u.Z||t.Z<u.z)continue;
        // 主吊索的上端必须卷入固定导轮。井下浅窝、碰撞圈、地板与灯均以实面检验。
        if(t.z*K>q.z+10.112&&t.mat==='cloth'&&u.z*K>=home[2]+9.154)continue;
        if(!touches(t,u,0))continue;
        const key=t.mat+'/'+u.mat;
        report.clash++;
        if(report.examples.length<10&&!report.material[key])report.examples.push({key,h,z:q.z-home[2],part:t.i,wall:u.i});
        report.material[key]=1+(report.material[key]||0);
      }
    }
    if(report.clash>before)report.frames++;
    if(!slot||slot===frames){
      const z0=q.z,grade=slot||k===0?null:D.level(2),top=t=>t.Z*K>z0-.335&&t.z*K<z0+.522;
      const close=local.filter(top),scan=tread.filter(top);
      const region=shore?D.level(slot?r.b:r.a):null;
      const station={end:!!slot,holes:0,blocked:0,open:0,under:0,over:0};
      station.exit=departure(k,!!slot,region,q,parts,local);
      report.rests.push(station);
      for(let i=0;i<N;i++){
        let skip=0;
        for(let d=1.675;d<2.652;d+=.022){
          const [x,y]=pt((i+.625)*2*PI/N,d,0);
          let z=-Infinity;
          for(const tri of scan)z=max(z,deckHeight(tri,x,y));
          for(const tri of close)z=max(z,deckHeight(tri,x,y));
          report.support++;
          const floor=grade?V.base(grade,x,y):z0;
          const dz=z-floor;
          if(dz<-.189){skip+=.022;report.holes++;station.holes++;report.step=max(report.step,skip);}
          else {
            if(shore&&V.hits(region,x,y,floor))station.blocked++;
            else{
              station.open++;
              station.under=min(station.under,dz);
              station.over=max(station.over,dz);
            }
            skip=0;
          }
        }
      }
    }
    if(slot%(dense?9:4)!==0&&slot!==frames)continue;
    Object.assign(f.q,q);f.depth={index:r.a,run:{k,f:h,pause:true}};
    const n=dense?32:16;
    for(let j=0;j<n;j++){
      const yaw=j*2*PI/n;
      const height=5.273;
      const head=[q.u,q.v,q.z+height],aim=[q.u,q.v,q.z+height*.814];
      const first=vale.camera(head,yaw,-.175,0,0,1.328);
      assert(first.eye===head&&first.pitch===-.175&&first.third===0&&first.yaw===yaw);
      for(const pitch of [-.894,-.514,-.15,.226,.735]){
        const c=vale.camera(head,yaw,pitch,7.4,0,1.328);
        report.views++;assert(c.eye.every(Number.isFinite)&&c.yaw===yaw);
        if(!c.third){report.first++;continue;}
        if(c.third<1.849)report.near++;
        let risk,part;
        const a=c.eye;
        for(const group of [parts,local]){
          const shift=group===parts;
          const x=min(a[0],q.u),X=max(a[0],q.u),y=min(a[1],q.v),Y=max(a[1],q.v);
          const z=min(a[2],aim[2])/K,Z=max(a[2],aim[2])/K;
          for(const t of group){
            if(x>t.X||X<t.x||y>t.Y||Y<t.y||z>t.Z||Z<t.z)continue;
            const d=segment(a,aim,t);
            if(!d)continue;
            const mat=(shift?'cab/':'')+t.mat;
            report.skin[mat]=1+(report.skin[mat]||0);
            if(!shift||d*c.third<.249){risk=mat;part=t.i;break;}
          }
        }
        if(risk){
          if(risk.startsWith('cab/'))report.lens++;else report.wall++;
          if(report.camera.length<11)report.camera.push({h,yaw,pitch,part,risk,z:q.z-home[2],eye:a});
        }
      }
    }
  }
  return report;
}
const result=scope.map(k=>D.runs[k].deep?well(k):check(k));fs.mkdirSync(out,{recursive:true});
fs.writeFileSync(path.join(out,'carriage.json'),JSON.stringify(result,(k,v)=>typeof v==='number'?+v.toFixed(6):v,2));
for(const r of result)console.log({...r,examples:undefined,camera:r.camera.slice(0,1),drift:r.drift.slice(0,3)});
if(!audit)for(const r of result){
  const garden=r.garden;
  assert(garden.triangles<=36000&&garden.raw===0,'井壁或峡谷叶片退回裸三角形');
  if(r.k===3)assert(garden.lit>600&&garden.blooms>30&&!garden.adrift.length,'菌盖发光边悬空');
  else assert(garden.leaves>=36&&(r.k||garden.furthest<.094),'垂叶与根须脱离');
  assert.equal(r.frames,0);assert.equal(r.lens,0);assert.equal(r.first,0);assert.equal(r.wall,0);assert.equal(r.broken,0);assert.deepEqual(r.drift,[]);
  if(r.water)assert(r.water.sections>24&&r.water.drop>50&&r.water.uphill<.021,'河水倒流或中断 '+JSON.stringify(r.water));
  if(D.runs[r.k].deep){
    assert(r.step===0&&r.holes===0,'井口踏板留缝 '+r.step);assert(r.clear>2.187,'井沿净空不足 '+r.clear);
    if(shore)for(const a of r.rests){
      assert(a.under>=-.117&&a.over<.141&&a.open>r.support*.194,'井沿承重 '+JSON.stringify(a));
      assert(a.exit.leap<(dense?.627:1.334)&&a.exit.views>340&&a.exit.lens===0&&a.exit.roof===0&&a.exit.first===0,'井口离站遮挡 '+JSON.stringify(a.exit));
    }
  }else if(shore){
    assert.equal(r.gaps,0);assert.equal(r.grids,5*r.samples);
    for(const station of r.docks){
      assert.equal(station.plant,0);assert(station.walk>160);
      const {gallery:g}=station;
      assert(!g.hits&&g.trials>12000,'山路与索道重叠 '+station.id+' '+JSON.stringify(g));
      assert(g.inset>.044&&g.inset<3.47,'牵引杆未楔入岩顶 '+station.id+' '+JSON.stringify(g));
    }
  }
}
