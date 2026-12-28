// 只用隔离测试页与空存档。默认测重建、站位、头顶和四处真实射线。
// node scripts/test-dew-house.cjs <取证目录> [--studio | --live] [--night] [--views=front,sill,net,...]
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),vm=require('node:vm');
const options=process.argv.slice(2),folder=options.find(k=>!k.startsWith('--'));
const read=name=>fs.readFileSync(path.join(__dirname,'../renderer/js',name+'.js'),'utf8');
function save(data){
  if(folder){fs.mkdirSync(folder,{recursive:true});fs.writeFileSync(path.join(folder,'report.json'),JSON.stringify(data,null,2));}
}
// 从角色眼位到实际器具，取最近相交三角，而非取物件的包围盒中心。
function reach(mesh,a,b){
  const p=mesh.p,dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2];
  let at=10000,key=-1;
  for(let i=0;i<p.length;i+=9){
    const x=p[i],y=p[i+1],z=p[i+2],u=p[i+3]-x,v=p[i+4]-y,w=p[i+5]-z,h=p[i+6]-x,j=p[i+7]-y,k=p[i+8]-z;
    const A=dy*k-dz*j,B=dz*h-dx*k,C=dx*j-dy*h,det=u*A+v*B+w*C;
    if(Math.abs(det)<1e-9)continue;
    const t=a[0]-x,s=a[1]-y,r=a[2]-z,f=(t*A+s*B+r*C)/det;
    if(f<0||f>1)continue;
    const tx=s*w-r*v,ty=r*u-t*w,tz=t*v-s*u,g=(dx*tx+dy*ty+dz*tz)/det;
    if(g<0||g+f>1)continue;
    const D=(h*tx+j*ty+k*tz)/det;
    if(D<=1e-5||D>=at)continue;
    at=D;key=Math.floor(mesh.m[i/3]/32);
  }
  return {at,key};
}
function meshStats(m){
  const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity],pk={};
  assert(m.pick===0&&m.sway===0);
  for(const a of [m.p,m.c,m.m,m.w,m.n])assert(a.every(Number.isFinite));
  assert(m.c.length===m.p.length&&m.n.length===m.p.length&&m.m.length*3===m.p.length&&m.w.length===m.m.length);
  for(let i=0;i<m.p.length;i++){
    const k=i%3;lo[k]=Math.min(lo[k],m.p[i]);hi[k]=Math.max(hi[k],m.p[i]);
    if(i%9)continue;
    const id=Math.floor(m.m[i/3]/32);pk[id]=(pk[id]||0)+1;
    const p=m.p,x=p[i+3]-p[i],y=p[i+4]-p[i+1],z=p[i+5]-p[i+2],u=p[i+6]-p[i],v=p[i+7]-p[i+1],w=p[i+8]-p[i+2];
    assert(Math.hypot(y*w-z*v,z*u-x*w,x*v-y*u)>1e-10,'退化三角 '+i/9+' 物件 '+id);
  }
  return {lo,hi,triangles:m.p.length/9,pk};
}
function cpu(){
  const context=vm.createContext({window:{PP:{}},performance,console});
  for(const k of ['isle3d','fort_city','botany','dewHouse'])vm.runInContext(read(k),context,{filename:k});
  const P=context.window.PP,G=P.g3,H=P.DEW_HOUSE,R=P.RAVINE,m=new G.Mesh();
  H.build(m,{});
  const info={mesh:meshStats(m),spots:H.spots,targets:H.targets,tests:[]};save(info);
  const {lo,hi,triangles}=info.mesh;
  assert(lo[0]>=34.9&&lo[1]>=17.5&&hi[0]<=45.3&&hi[1]<=30.5&&hi[2]<=-4.1);
  assert(triangles<=45000&&triangles>=25000);
  const engine=read('island');
  const pre=engine.match(/  const VX = [^\n]+/)[0]+'\n'+engine.match(/  const BODYC = [^\n]+/)[0];
  const phys=vm.runInContext('(()=>{const g3=window.PP.g3;'+pre+'\n'+engine.slice(engine.indexOf('  function voxStart('),engine.indexOf('  function voxStep('))+
    engine.slice(engine.indexOf('  function hitsVolume('),engine.indexOf('  function clearColumns('))+';return {voxStart,fillVox,hitsVolume,BODYC,VX,VZ,MAT_SKIP}})()',context);
  const B=phys.voxStart(m,'home');phys.fillVox(B,null);
  const ring=(r)=>Array.from({length:24},(_,i)=>[r*Math.cos(i*Math.PI/12),r*Math.sin(i*Math.PI/12)]).concat([[0,0]]);
  const check=(x,y,r=.45,h=7.8)=>R.floor(x,y)===-18&&!phys.hitsVolume(B.V,x,y,-17.75,.08,h,r==='p'?phys.BODYC:ring(r));
  const q=[R.places.find(v=>v.id==='shelter')],pathKey=(x,y)=>Math.round(x*8)+1024*Math.round(y*8);
  const visit=new Map();
  for(let j=0;j<q.length;j++){
    const v=q[j],x=Math.round(v.u*8)/8,y=Math.round(v.v*8)/8,k=pathKey(x,y);
    if(visit.has(k)||x<33||y<17.5||x>44.9||y>30.65||!check(x,y,.5))continue;
    visit.set(k,[x,y]);
    for(const d of [-.125,.125])q.push({u:x+d,v:y},{u:x,v:y+d});
  }
  info.connected=visit.size;
  info.lanes=0;
  for(let i=0;i<=72;i++)for(const d of [-1,1]){
    const x=35.89+i*.051,y=23.26+.566*d;
    assert(check(x,y,.51,8.129),'双人净空 '+x+' '+y);
    info.lanes++;
  }
  // 竹舀和绞柄现在可以转动。按真实前后顺序检查所有面，不允许指针透过静态墙面。
  const moving=new G.Mesh();
  H.dyn(moving,{eye:[39,23,-14],t:1.5},{fill:.67,net:.53,canWring:true,seedlings:.49});
  const pick=(a,b)=>{
    const base=reach(m,a,b),object=reach(moving,a,b);
    return object.at<base.at?object:base;
  };
  const keys={net:451,jar:452,bedside:453,bed:454};
  for(const [id,[x,y]] of Object.entries(H.spots)){
    assert(check(x,y,.52)&&check(x,y,'p'),'身体净空 '+id);
    assert(visit.has(pathKey(x,y)),'通路 '+id);
    if(id==='path')continue;
    const target=H.targets[id],entry={id,hits:[],helper:null};
    info.tests.push(entry);
    for(const h of [3.4,4.55,5.36]){
      const r=pick([x,y,-18+h],target);
      entry.hits.push({h,...r});save(info);
      assert.equal(r.key,keys[id],id+' 高度 '+h+' 命中 '+r.key);
    }
    const near=[...visit.values()].filter(([u,v])=>Math.hypot(u-x,v-y)>1.12&&Math.hypot(u-target[0],v-target[1])<2.2)
      .sort(([a,b],[c,d])=>Math.hypot(a-target[0],b-target[1])-Math.hypot(c-target[0],d-target[1]));
    const blocked=(u,v)=>{
      const a=target[0]-u,b=target[1]-v;
      const k=Math.max(0,Math.min(1,((x-u)*a+(y-v)*b)/(a*a+b*b)));
      return Math.hypot(x-u-k*a,y-v-k*b)<.53;
    };
    entry.helper=near.find(([u,v])=>!blocked(u,v)&&pick([u,v,-13.3],target).key===keys[id]);
    save(info);assert(entry.helper,id+' 无双人侧位');
  }
  info.dynamic=[];
  for(const [name,net,fill,frozen,storm,distance] of [['dry',0,0],['wet',1,1],['storm',.4,.44,false,true],['ice',1,.297,true],['far',.7,.8,false,false,true]]){
    const d=new G.Mesh(),state=Object.freeze({net,fill,frozen,storm,seedlings:.83,canWring:net>.1&&fill<1});
    H.dyn(d,{t:2.54,eye:distance?[78,14,28]:[40,23,-13]},state);
    const out=meshStats(d);info.dynamic.push({name,...out});
    if(distance)assert.equal(out.triangles,0);
    else assert(out.triangles<2000,name+' 动态预算');
  }
  if(fs.existsSync(path.join(__dirname,'../renderer/js/dewKeeperArt.js')))keeperTest(context,read,check,info,m);
  info.passed=true;save(info);console.log('静态',triangles,'通路',info.connected,'双人',info.lanes,'交互',info.tests.length,'动态',info.dynamic.map(v=>v.triangles));
}


// 读出与游戏同一函数的关节和移动段。比较全部 20 种跨点步行，按实际 7.8 头高逐步取体素。
// 住户在床边起坐时有意占据床上的体积，改验鞋底何时越过床沿。
// 对每个实际顶点垂直投影至床板、被褥、枕头中最高的一张三角面。专查近、中、远三个服装精度。
// 遍历当前衣袖、头部和指节的实际三角面。先截出与销身或锁帽同一段的边，
// 在各自椭圆截面内测最小距离。比八角木销的平面略严，能抓到边穿入、顶点却没穿入的情况。
function crankClearance(T,p,c){
  const K=2.83/1.155,dist=[Infinity,Infinity],I=T.I;
  const cylinders=[[-.121,.067,.038,.036],[.067,.088,.043,.038]];
  for(let i=0;i<I.length;i+=3){
    const a=3*I[i],b=3*I[i+1],d=3*I[i+2];
    if(Math.min(p[a+1],p[b+1],p[d+1])>c[1]+.089||Math.max(p[a+1],p[b+1],p[d+1])<c[1]-.121)continue;
    if(Math.min(p[a],p[b],p[d])>c[0]+.127||Math.max(p[a],p[b],p[d])<c[0]-.127)continue;
    if(Math.min(p[a+2],p[b+2],p[d+2])>c[2]+.275||Math.max(p[a+2],p[b+2],p[d+2])<c[2]-.275)continue;
    for(const [h,[lo,hi,rx,rz]] of cylinders.entries()){
      const A=[a,b,d].map(j=>[(p[j]-c[0])/rx,p[j+1]-c[1],(p[j+2]-c[2])/(K*rz)]);
      for(let j=0;j<3;j++){
        const [x,y,z]=A[j],[X,Y,Z]=A[(j+1)%3];
        if(Math.max(y,Y)<lo||Math.min(y,Y)>hi)continue;
        const u=X-x,v=Y-y,w=Z-z;
        const q=v?(lo-y)/v:0,r=v?(hi-y)/v:1;
        const f=Math.max(0,Math.min(q,r)),g=Math.min(1,Math.max(q,r));
        const t=Math.max(f,Math.min(g,-(x*u+z*w)/(u*u+w*w||1)));
        const gap=(Math.hypot(x+t*u,z+t*w)-1)*rz;
        if(gap<dist[h])dist[h]=gap;
      }
      const [x,y,z]=A[0],u=A[1][0]-x,v=A[1][2]-z,w=A[2][0]-x,g=A[2][2]-z;
      const det=u*g-v*w;
      if(Math.abs(det)<1e-9)continue;
      const l=(z*w-x*g)/det,k=(x*v-z*u)/det;
      const level=y+l*(A[1][1]-y)+k*(A[2][1]-y);
      if(l>=0&&k>=0&&l+k<=1&&level>=lo&&level<=hi)dist[h]=-rz;
    }
  }
  return dist;
}
function restBed(m){
 const tr=[],P=m.p;
 for(let i=0;i<P.length;i+=9){
   if((m.m[i/3]>>5)!==454)continue;
   const [a,b,c,x,y,z,u,v,w]=P.slice(i,i+9),B=x-a,C=y-b,D=u-a,F=v-b,q=B*F-D*C;
   if(Math.abs(q)<1e-7)continue;
   tr.push({a,b,c,B,C,D,F,q,h:z-c,k:w-c,left:Math.min(a,x,u),right:Math.max(a,x,u),up:Math.min(b,y,v),down:Math.max(b,y,v)});
 }
 const surface=(x,y)=>{
   let peak=-18;
   for(const t of tr){
     if(x<t.left||x>t.right||y<t.up||y>t.down)continue;
     const u=x-t.a,v=y-t.b,r=(u*t.F-v*t.D)/t.q,l=(v*t.B-u*t.C)/t.q;
     if(r>=-1e-6&&l>=-1e-6&&r+l<=1+1e-6)peak=Math.max(peak,t.c+r*t.h+l*t.k);
   }
   return peak;
 };
 return (suit)=>{
   const {p,ranges}=suit,out={};
   for(const {id,first,end} of ranges){
     let gap=99,at=[],support=0,intersect=0;
     for(let i=first;i<end;i+=3){
       const x=p[i],y=p[i+1],z=p[i+2],s=surface(x,y),d=z-s;
       if(d<gap)gap=d,at=[x,y,z,s].map(n=>+n.toFixed(3));
       if(d<.05)support++;
       if(d<-.025)intersect++;
     }
     out[id]={gap:+gap.toFixed(4),at,support,intersect};
   }
   return out;
 }
}

function keeperTest(context,read,check,info,room){
  const sampleBed=restBed(room);
  const marker='P.DEW_KEEPER_ART={pos,dyn,using,aim,visual,occupies}';
  const code=read('dewKeeperArt');
  assert(code.includes(marker),'需更新独立姿态接口');
  vm.runInContext(code.replace(marker,'P.DEW_KEEPER_ART={pos,dyn,using,aim,visual,occupies,footfall,pose,route,suits}'),context);
  const dest=read('dest3d'),s0=dest.indexOf('  function lensGap('),s1=dest.indexOf('  function putWild(',s0);
  assert(s0>0&&s1>s0);
  vm.runInContext('window.PP.DEST={lensGap:('+dest.slice(s0,s1)+')}',context);
  const P=context.window.PP,E=P.DEW_KEEPER_ART,G=P.g3,H=P.DEW_HOUSE;
  const actions={net:'wring',bed:'rest',jar:'draw',bedside:'tend',path:'away'};
  function state(last,spot,time=114,hour=14){
    const slot=Math.floor(new Date(2026,6,11,hour).getTime()/900000);
    return {spot,previous:last,action:actions[spot],slotProgress:time/3600,since:slot*900000,slot};
  }
  const j=info.person={trips:[],poses:0,maxStep:0,maxYaw:0,arm:0,leg:0,grip:0,meshes:[],bad:[]};
  const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],(a[2]-b[2])/2.45);
  const error=(m,r)=>{if(r>j[m])j[m]=r;};
  const sample=(s,t=0,prev)=>{
    const q=E.pose(s,t),v=q.pos;
    j.poses++;
    if(prev){
      error('maxStep',Math.hypot(prev.x-v.x,prev.y-v.y));
      const turn=prev.yaw-v.yaw;
      error('maxYaw',Math.abs(Math.atan2(Math.sin(turn),Math.cos(turn))));
    }
    for(const x of q.errors){error('arm',x.arm);error('leg',x.leg);}
    if(v.k===1&&s.action==='wring'){
      error('grip',dist(q.points.palm0,H.keeperCrank(t,s)));
      error('grip',dist(q.points.palm1,H.targets.net));
    }
    return q;
  };
  for(const from in actions)for(const to in actions)if(from!==to){
    let prev,last;
    const plan=E.route(from,to);
    j.trips.push({from,to,length:plan.len});
    for(let n=0;n<=Math.ceil((plan.len/1.136+4)*30);n++){
      const t=n/30,s=state(from,to,t),frame=sample(s,t,prev),v=frame.pos;
      if(last)for(const d of [0,1]){
        const name='plant'+d;
        if(frame.points[name]!=null&&last.points[name]===frame.points[name]){
          const sole='foot'+d;
          j.planted=(j.planted||0)+1;
          j.skid=Math.max(j.skid||0,dist(last.points[sole],frame.points[sole]));
        }
      }
      last=frame;
      if(!check(v.x,v.y,.51)&&!j.bad.some(r=>r.from===from&&r.to===to))j.bad.push({from,to,t,x:v.x,y:v.y});
      prev=v;
    }
  }
  assert(j.planted>4200&&j.skid<1e-5,'足底支撑时滑动');
  for(const h of [5,21])for(let n=0;n<=112;n++){
    const t=n/40,q=sample(state('bed','bed',t,h),t);
    for(const foot of [q.points.foot0,q.points.foot1]){
      if(foot[1]<=21.028&&foot[2]<-16.519)j.bad.push({h,t,foot});
    }
  }
  for(const [id,h] of [['bed',12],['bed',22],['net',8],['jar',13],['bedside',7],['path',10]]){
    const s=state(id,id,900,h);
    for(let n=0;n<=224;n++)sample(s,n/20);
    const q=E.pos(s);
    for(const off of [2,9,19,42]){
      const mesh=new G.Mesh(),eye=[q[0]-off,q[1],q[2]+4.5],o={t:1.789,eye};
      E.dyn(mesh,o,s);
      const stats=meshStats(mesh);j.meshes.push({id,h,off,...stats});
      assert.equal(stats.triangles>0,off<32);
      if(off<32){
        assert.equal(Object.keys(stats.pk).join(''),'455');
        assert(stats.triangles<14000);
        if(h!==22)assert(Math.abs(stats.lo[2]-q[2])<.015,'鞋底离地');
        else{
          const cloth=E.suits.get(off===2?2:off===9?1:0),touch=sampleBed(cloth);
          (j.sleep||=[]).push({off,touch});
          for(const key of ['body','head','shoe0','shoe1']){
            const g=touch[key];
            assert(g.gap>=-.005&&g.gap<.038&&g.support>0,'身体离开被褥或穿过枕头 '+key+' '+JSON.stringify(g));
          }
          for(const g of Object.values(touch))assert.equal(g.intersect,0);
        }
      }
      if(off===2){
        const eyes=E.pose(s,o.t).points.eyes,checks=[];
        for(let x=0;x<=3;x+=.05){
          const cam={eye:[eyes[0]-x,eyes[1],eyes[2]]};
          E.aim(mesh,cam);
          checks.push(cam.townVeil?.[1]||0);
        }
        assert(checks[0]===1&&checks.at(-1)===0&&checks.some(t=>t>0&&t<1),'贴近人物时镜头没有过渡');
        (j.eyes||=[]).push({id,h,eyes,checks});
      }
      const copy=new G.Mesh();let cursor=0;
      copy.capturePet=(template,p,n,pk)=>{
        assert.equal(pk,455*32);
        for(let k=0;k<template.I.length;k++){
          const u=template.I[k]*3;
          assert.equal(mesh.m[cursor/3],pk+template.M[Math.floor(k/3)]);
          for(let a=0;a<3;a++,cursor++){
            if(mesh.p[cursor]!==p[u+a]||mesh.n[cursor]!==n[u+a])throw Error('角色批次与离线网格不符');
          }
        }
        return true;
      };
      E.dyn(copy,o,s);
      assert.equal(cursor,mesh.p.length);
    }
  }
  // 真实的手指曲面和手柄，不只比对骨骼的两个目标坐标。
  const s=state('bed','net',360,8),K=2.83/1.155;
  const contact=j.contact={min:9,max:0,through:0,touch:0,frames:0,bodyGap:1,capGap:1};
  for(let k=0;k<=44;k++){
    const t=k/10,c=H.keeperCrank(t,s),m=new G.Mesh();
    assert(Math.abs(H.crank(t,s)[1]-c[1]-.07)<1e-6);
    m.capturePet=(T,p)=>{
      const suit=[...E.suits.values()].find(r=>r.template===T),hand=suit.ranges.find(r=>r.id==='hand0');
      const [body,cap]=crankClearance(T,p,c);
      contact.bodyGap=Math.min(contact.bodyGap,body);
      contact.capGap=Math.min(contact.capGap,cap);
      let min=9;
      for(let i=hand.first;i<hand.end;i+=3){
        if(Math.abs(p[i+1]-c[1])>.061)continue;
        const r=Math.hypot(p[i]-c[0],(p[i+2]-c[2])/K);
        min=Math.min(min,r);
        if(r<.043)contact.touch++;
        if(r<.038)contact.through++;
      }
      contact.min=Math.min(contact.min,min);contact.max=Math.max(contact.max,min);
      contact.frames++;
      return true;
    };
    E.dyn(m,{eye:[35.835,20.32,-13.04],t},s);
  }
  assert.equal(contact.frames,45);assert.equal(contact.through,0);assert(contact.max<.043);
  assert(contact.bodyGap>=0&&contact.bodyGap<.004&&contact.capGap>=0,JSON.stringify(contact));
  // 伊芙自己提绳汲水。杯沿要实际入水，提过铜边时杯身、提绳都不能戳进缸壁或浮标。
  const cup=j.cup={frames:0,stages:[],rack:9,side:9,stem:9,floor:9,hand:9,lip:0,line:0,
    pass:9,release:0,returnStep:0,yielded:0,sips:0};
  const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],(a[2]-b[2])/K);
  for(const fill of [0,.467,.9375]){
    let depth=9,wasDry=true,count=0,clear=false;
    const stop=state('jar','jar',0,13);
    for(let i=0;i<215;i++){
      const t=i/15,st={...stop,slotProgress:t/3600,fill},v=E.pose(st,t);
      const shown=E.visual(st),water=H.surface(shown),o=v.points.source;
      assert(shown.fill>=fill-1e-5&&shown.fill<=fill+.06251&&st.fill===fill);
      if(t>=3.85)assert.equal(shown.fill,fill);
      assert(check(v.pos.x,v.pos.y,.51,8.129));
      if(!E.occupies(st,'jar')){
        const d=Math.hypot(v.pos.x-39.7,v.pos.y-25.49);
        cup.pass=Math.min(cup.pass,d);cup.yielded++;
        if(!clear)cup.release=t;
        clear=true;
      }else assert(!clear,'伊芙已经让开却重新占住水缸');
      if(t>=12.5&&t<13.5)cup.lip=Math.max(cup.lip,distance(v.points.lip,v.points.rim));
      if(t>6.6)continue;
      const local=new G.Mesh(),palm=[v.points.palm0,v.points.palm1];
      let wet=false;
      local.capturePet=(T,p)=>{
        const cloth=[...E.suits.values()].find(r=>r.template===T);
        for(const {id,first,end} of cloth.ranges){
          if(id==='wet')continue;
          const vessel=id==='mug'||id.startsWith('tie');
          if(id.startsWith('tie')){
            const from=palm[+id.at(-1)];
            const end=v.world(v.rig[id].o);
            cup.line=Math.max(cup.line,distance(from,end));
          }
          for(let k=first;k<end;k+=3){
            const x=p[k]-water[0],y=p[k+1]-water[1],z=p[k+2]+18;
            const d=Math.hypot(x,y);
            // 敞口以内才算触到水。杯子从胸前举起时可能低于满缸水位，但此时仍在缸外。
            if(id==='mug'&&T.P[k+2]>.095&&d<H.jarInnerRadius&&y<-.027){
              depth=Math.min(depth,p[k+2]-o[2]);
              if(p[k+2]<o[2])wet=true;
            }
            if(z>3.635||z<.391)continue;
            if(vessel&&d<.403){
              cup.side=Math.min(cup.side,H.jarInnerRadius-d);
              cup.rack=Math.min(cup.rack,-.027-y);
              cup.floor=Math.min(cup.floor,z-.391);
              cup.stem=Math.min(cup.stem,Math.hypot(x-.174,y+.156)-.072);
            }
            if(id.startsWith('hand')||id.startsWith('lower'))cup.hand=Math.min(cup.hand,d-.402);
          }
        }
        return true;
      };
      E.dyn(local,{eye:[40.991,25.33,-13.611],t},st);
      if(wasDry&&wet)count++;
      wasDry=!wet;cup.frames++;
    }
    assert(depth<-.01&&count===1,'汲水次数异常 '+JSON.stringify({fill,count,depth}));
    cup.stages.push({fill,count,depth});
  }
  assert(cup.lip<.0001&&cup.line<.0001&&cup.pass>1.46&&cup.yielded>40,'绳杯或取水位 '+JSON.stringify(cup));
  assert(cup.side>0&&cup.rack>0&&cup.stem>0&&cup.floor>0&&cup.hand>0,'缸口器具接触 '+JSON.stringify(cup));
  for(const original of ['net','path','bed','bedside']){
    let end;
    for(let t=0;t<38;t+=1/30){
      const v=sample(state(original,'jar',t,13),t);
      assert(check(v.pos.x,v.pos.y,.51,8.129));
      end=v.pos;
    }
    const start=E.pos(state('jar',original,0,14));
    cup.returnStep=Math.max(cup.returnStep,Math.hypot(end.x-start[0],end.y-start[1]));
  }
  assert(cup.returnStep<.00001,'跨时段没有从歇脚处起步');
  let tasting=false;
  for(let second=0;second<3600;second++){
    const v=E.pose(state('jar','jar',second,13),second);
    const here=distance(v.points.lip,v.points.rim)<1e-5;
    if(here&&!tasting)cup.sips++;
    tasting=here;
  }
  assert.equal(cup.sips,6,'一小时只能慢饮同一杯');
  const effects=j.effects={net:0,bedside:0,spin:0,max:0};
  let last;
  for(const key of ['net','bedside'])for(let i=0;i<=100;i++){
    const p=i*.01,use={key,p},point=H.crank(0,s,use),mesh=new G.Mesh();
    H.dyn(mesh,{t:3+p,eye:[35,21,-13],dewUse:use},{...s,net:p<.59?1:.43,fill:p<.59?.68:.84,seedlings:.841});
    const count=mesh.m.length/3;
    assert(count<2000&&mesh.p.every(Number.isFinite)&&mesh.pick===0,'动态预算');
    effects.max=Math.max(count,effects.max);
    effects[key]++;
    if(key!=='net')continue;
    const angle=Math.atan2((point[2]+18-3.611)/K,point[0]-H.targets.net[0]);
    if(i)effects.spin+=Math.atan2(Math.sin(angle-last),Math.cos(angle-last));
    last=angle;
  }
  assert(Math.abs(effects.spin-Math.PI*2)<1e-6);
  save(info);
  assert.equal(j.trips.length,20);assert.deepEqual(j.bad,[]);
  assert(j.arm<.004&&j.leg<.004&&j.grip<.00001,'四肢或接触误差 '+[j.arm,j.leg,j.grip]);
  assert(j.maxStep<.045&&j.maxYaw<.4,'切换突变 '+[j.maxStep,j.maxYaw]);
}

async function studio(){
  const {runPlaytest}=require('./playtest-browser.cjs'),night=options.includes('--night');
  const [w,h]=(options.find(k=>k.startsWith('--size='))?.slice(7)||'960x640').split('x').map(Number);
  const views=options.find(k=>k.startsWith('--views='))?.slice(8).split(',');
  assert(folder&&w&&h);fs.mkdirSync(folder,{recursive:true});
  const live=options.includes('--live');
  const report={study:live?'主岛实际地形，人物使用指定日程':'独立石棚模型试光，不代替主岛实拍',w,h,night,views:[]};
  await runPlaytest(async page=>{
    assert(await page.evaluate(()=>!!PP.DEW_KEEPER_ART),'未装入采露人');
    report.dev=await page.evaluate(async({w,h,night,live})=>{
      const G=PP.g3,H=PP.DEW_HOUSE,home=PP.AIRWAYS?.get('home');
      if(!G.init()||!await G.fullWorld())throw Error('无法开启完整材质');
      const gl=G.canvas().getContext('webgl2'),ext=gl.getExtension('WEBGL_debug_renderer_info');
      let base,light;
      if(live){
        const A=PP.AIRWAYS,I=PP.isle,D=I.fpDebug;
        await Promise.all([A.warm('home'),...PP.TIDEWAY.stops.map(st=>PP.HORIZON.prepare(st.id).ready)]);
        Object.assign(PP.G.save.settings,{sound:false,quiet:true,fpFull:true,fpMouse:false,fpKeysHide:true,fpFov:76,fpDist:0,
          fpQ:'fine',fpAdaptive:false,worldHigh:false,islePix:false,weather:'sun',seasonFix:'summer'});
        PP.G.save.flags.journalWelcome=1;
        const env=PP.env.get(),hour=night?22.36:12.14;
        PP.env.get=()=>({...env,season:'summer',holiday:null,time:{...env.time,phase:night?'night':'day',hour,
          minutes:Math.floor(hour*60),rise:6,set:18.15,season:'summer',light:night?.08:1},
          fx:{wind:.13,snow:0,rain:0,dark:0,cloud:.242}});
        PP.season=()=>'summer';
        if(!PP.JOURNEY.enter(true))throw Error('进入世界失败');
        let hooks;
        const render=PP.TIDE_VIEW.image;
        PP.TIDE_VIEW.image=(_,s)=>{hooks=s;};
        try{D.tideTrip.render({}, {vw:w,vh:h},0);}finally{PP.TIDE_VIEW.image=render;}
        await PP.HORIZON.prepare('home').ready;
        D.rebuild();
        const record=hooks.local(home);
        if(!record?.gpu)throw Error('家园地形未完成');
        base=[record.gpu,record.finish,PP.MOORING?.get(home)].filter(Boolean);
        light={...hooks.light('home',1),arch:{station:home,shell:0},worldHigh:true};
      }else{
        const m=new G.Mesh();
        m.box(23,6,-27,48,39,-18,'#7a885b',G.MAT.grass);
        m.box(45.63,12,-20,49,36,2,'#747468',G.MAT.rock);
        for(let i=0;i<17;i++){
          m.blob(46.36,12+i*1.57,-17+.87*Math.sin(9*i),1.19,9.4,'#798470',G.MAT.rock,i,3,7);
        }
        m.box(42.55,10,-2.433,49,36,0,'#7f7966',G.MAT.rock);
        H.build(m,{});
        base=[G.upload(m)];
      }
      window.studyDew=({eye,target,action,t=2.62,yaw,pitch,fov=1.14,progress=.38,previous,baseline})=>{
        const [u,v,z]=eye,[a,b,c]=target,K=2.83/1.155;
        const fp={eye,yaw:yaw??Math.atan2(b-v,a-u),pitch:pitch??Math.atan2(c-z,K*Math.hypot(a-u,b-v)),fov,third:3};
        action=night?'rest':action||'rest';
        const d=new G.Mesh(),hour=night?(progress<.004?21:22):action==='tend'?7:action==='draw'?13:action==='wring'?8:14,
          slot=Math.floor(new Date(2026,6,11,hour).getTime()/900000),key={rest:'bed',draw:'jar',wring:'net',tend:'bedside',away:'path'}[action];
        const state={net:.875,canWring:true,fill:.63,seedlings:.898,slot,slotProgress:progress,action,spot:key,away:action==='away',asleep:night,previous:previous||key,since:slot*900000};
        H.dyn(d,{eye,t},state);
        if(action)PP.DEW_KEEPER_ART?.dyn(d,{eye,t},state);
        if(!baseline)PP.DEW_KEEPER_ART?.aim(d,fp);
        const obj=d.p.length?G.upload(d):null;
        const opts={fp,w,h,k:1,ox:0,oy:0,time:t,msaa:true,immersed:false,vox:false,fullMesh:false,preDepth:true,
          bulbs:H.bulbs?.(night?1:0,state)||[],center:[40,23,-12],radius:42,contactShadows:true,lake:[0,0,0,-32],
          lit:night?1:0,sun:[-.547,.358,.794],sunCol:night?[.16,.18,.26]:[.891,.826,.71],
          sky:night?[.22,.246,.311]:[.53,.57,.63],gnd:night?[.09,.097,.13]:[.36,.34,.31]};
        const lamps=H.bulbs(live?light.lit:opts.lit,state);
        if(live){
          // 主岛灯位来自真实布置，采露人的作息必须和这一镜的状态一致。
          const bulbs=light.bulbs.map(q=>lamps.find(l=>l[0]===q[0]&&l[1]===q[1]&&l[2]===q[2])||q);
          Object.assign(opts,light,{fp,time:t,msaa:true,vox:false,bulbs});
        }
        const frame=G.draw(obj?[...base,obj]:base,opts);
        const jpg=frame.toDataURL('image/jpeg',.96).split(',')[1];
        if(obj)G.release(obj);
        return {jpg,fp,err:gl.getError(),dyn:d.p.length/9,hour,action,lamps,progress};
      };
      return gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER);
    },{w,h,night,live});
    const shots={
      dwelling:[[32.646,24.314,-12.552],[38.14,23.285,-11.522],'wring',1.256,1.818],
      portal:[[37.913,23.314,-12.867],[42.188,21.261,-14.343],'rest',1.238,1.73],
      eve:[[32.765,26.3,-13.186],[33.982,25.59,-13.64],'away',.913,1.932],
      through:[[33.847,25.675,-13.423],[39.11,23.127,-14.07],'away',1.167,1.932],
      bench:[[43.073,20.397,-15.1],[41.252,21.537,-15.691],'rest',1.193,1.932],
      close:[[36.36,19.67,-13.804],[36.231,18.31,-14.525],'wring',1.167,1.932],
      profile:[[33.743,26.934,-13.64],[34.021,25.6,-13.94],'away',.91,.382],
      lap:[[40.955,21.411,-13.314],[43.17,21.393,-14.245],'rest',.918,.611],
      wedge:[[38.863,22.984,-13.468],[42.509,21.64,-14.664],'rest',1.031,1.728],
      mug:[[40.623,24.263,-13.162],[41.372,25.229,-14.086],'draw',.824,12.977,12.977/3600],
      scoop:[[41.216,24.785,-13.689],[39.824,25.592,-14.328],'draw',1.027,3.174,3.174/3600],
      bridle:[[40.495,25.904,-12.011],[39.82,26.061,-15.322],'draw',.894,3.17,3.17/3600],
      handoff:[[41.059,23.08,-13.572],[40.34,25.67,-14.212],'draw',1.017,9.428,9.428/3600],
      wheels:[[35.115,19.17,-13.258],[36.339,19.787,-14.295],'wring',1.213,.618],
      path:[[33.592,21.295,-13.133],[36,23.334,-14.159],'tend',1.237,1.854,6.786/3600,'net'],
      front:[[31.647,22.91,-12.68],[38.15,23.21,-11.94]],
      garden:[[34.36,29.11,-13.44],[38.44,24.65,-12.431]],
      high:live?[[29.097,25.577,-3.774],[39.75,23.97,-11.93],'wring']:[[30.66,29.88,1.08],[39.75,23.97,-11.93]],
      brow:[[34.263,25.26,-5.633],[38.367,23.924,-12.005],'rest'],
      rest:[[41.942,23.616,-13.397],[42.51,20.391,-15.57],'rest',.986,1.5],
      sheet:[[42.81,22.473,-14.633],[42.714,20.456,-15.755],'rest',1.027,1.373],
      headboard:[[40.564,21.447,-14.881],[42.715,20.357,-15.418],'rest',1.086,1.27],
      trace:[[42.918,23.01,-14.681],[42.27,20.755,-15.676],'rest',1.134,1.337,.000426,'bed'],
      sill:[[36.61,23.254,-12.82],[42.6,23.519,-13.94]],
      room:[[39.4,22.561,-12.933],[43.38,23.72,-14.277]],
      back:[[43.766,23.782,-12.874],[37.923,23.16,-13.06]],
      net:[[35.21,22.16,-12.926],[36.42,19.1,-11.007],'wring',1.313],
      jar:[[41.79,23.554,-12.887],[39.48,25.737,-14.63],'draw',1.127,4.57,4.57/3600],
      bed:[[41.136,23.947,-12.883],[42.642,20.975,-15.618],'rest'],
      seedlings:[[36.023,27.743,-13.538],[38.746,29.38,-15.372],'tend']
    };
    for(const name of views||Object.keys(shots)){
      const baseline=name.endsWith('-before');
      const [eye,target,action,fov,t,progress,previous]=shots[name.replace(/-before$/,'')];
      const {jpg,...row}=await page.evaluate(cfg=>studyDew(cfg),{eye,target,action,fov,t,progress,previous,baseline});
      // 夜间伊芙在床上，不会同时在井口和室外。床侧仍要精确隐去，另外两处必须没有残留。
      if(['through','bench','close'].includes(name)){
        const occupied=!night||name==='bench';
        assert.equal(row.fp.townVeil?.[1]??0,+occupied,
          (occupied?'进入角色内部没有隐去服装 ':'无人时仍遮挡镜头 ')+name);
      }
      if(name==='mug'&&!night)assert.equal(row.fp.townVeil?.[1]??0,0,'饮水近照提前隐去人物');
      fs.writeFileSync(path.join(folder,name+'.jpg'),Buffer.from(jpg,'base64'));
      report.views.push({name,...row});save(report);
      assert.equal(row.err,0,name+' 图形错误');
    }
    console.log(report.dev,report.views.length);
  },{nativeGPU:process.env.DESKTOPIA_GPU==='1',viewport:{width:w,height:h},setup:page=>page.addInitScript(()=>{window.requestAnimationFrame=()=>0;})});
}
if(options.includes('--studio')||options.includes('--live'))studio().catch(error=>{console.error(error);process.exitCode=1;});
else cpu();
