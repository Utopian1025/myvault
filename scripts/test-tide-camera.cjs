// node scripts/test-tide-camera.cjs <目录> [--dense] [--view=文件]
// 按照列车实际转向架和弯轨运行。用候车棚、桥、升降笼最终三角面和群岛双面高度图
// 检验车外相机。窄信号灯可以在前景掠过，不能让眼睛钻进灯里。
'use strict';
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib'),assert=require('node:assert/strict');
require('node:os').setPriority(16);
const {box,tree,query}=require('./nearby-triangles.cjs');
const out=process.argv[2],dense=process.argv.includes('--dense');
const source=process.argv.find(q=>q.startsWith('--view='))?.slice(7);
const P={},window={PP:P},base=path.resolve(__dirname,'../renderer');
for(const name of ['airways','tideway','isle3d','tideCar','tideStop','tideBridge','tideMarks','tideRails','tideRide','tideView']){
  const file=source&&name==='tideView'?source:path.join(base,'js',name+'.js');
  Function('window',fs.readFileSync(file,'utf8'))(window);
}
const {TIDEWAY:T,TIDE_RIDE:R,TIDE_CAR:C,TIDE_VIEW:V,TIDESTOP:S,TIDE_RAILS:J,AIRWAYS:A}=P;
for(const s of A.all){
  const raw=zlib.gunzipSync(Buffer.from(fs.readFileSync(path.join(base,'art/flight',s.key+'.js'),'utf8').split('"')[1],'base64'));
  A.decode(s,raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength));
}
const {hypot,atan2,cos,sin,PI,min,max,abs}=Math,rad=n=>n*PI/180,toDeg=n=>n*180/PI;
const round=n=>+n.toFixed(5);
const log={dense,rays:0,pier:0,terrain:0,signal:0,water:0,all:0,shots:{},faults:{},cases:[],sweeps:[],slow:[]};
function mount(m){
  const triangles=[];
  for(let i=0;i<m.p.length;i+=9){
    if((m.m[i/3]&31)===P.g3.MAT.glass)continue;
    const xyz=j=>[m.p[i+j],m.p[i+j+1],m.p[i+j+2]];
    triangles.push(box(xyz(0),xyz(3),xyz(6)));
  }
  return tree(triangles);
}
const stations=T.stops.map(st=>{
  const {height,side,flat}=st,o={height,side,flat};
  const roots=[mount(S.mesh(st.key,o)),mount(P.TIDE_BRIDGE.make(st,o))];
  if(!flat)for(const z of [T.FLOOR,height])roots.push(mount(S.cage(st.key,{...o,z,topOpen:+(z===height),bottomOpen:+(z!==height)})));
  return {st,roots};
});
const local=(st,a)=>[...T.local(st,a[0],a[1]),a[2]-st.z];
const pose=C.pose(null,{x:0,y:0,z:T.FLOOR,seat:-1,yaw:-1.02});
const state=R.start(T.stops[0]);
Object.assign(state,{x:0,y:0,phase:'run',moving:true});
function frame(train,dir,pitch,mode,verify=true){
  Object.assign(state,{view:mode,chase:dir,elevation:pitch,train});
  const foot=R.frame(state);
  const orb=mode==='crystal';
  const view=orb?V.crystal(state,foot,{},1,{yaw:dir-PI*.5,pitch:-pitch}):V.lens(state,pose,foot,1.301);
  if(!verify)return view;
  const {eye:e,yaw:a,pitch:p,third:d}=view;
  const start=[train.x,train.y,train.z+(orb?6.78:6.66)];
  assert(d>17.9&&Number.isFinite(e[0]+e[1]+e[2]+p+a),'参数无效 '+JSON.stringify(view));
  log.all++;log.shots[mode]=(log.shots[mode]||0)+1;
  const record=(type,tag)=>{
    log[type]++;
    const name=type+'/'+mode+'/'+tag;
    log.faults[name]=(log.faults[name]||0)+1;
    if(log.faults[name]===1){
      log.cases.push({name,at:train.s,yaw:toDeg(dir),tilt:toDeg(pitch),p:toDeg(p),start,e});
    }
  };
  if(e[2]<T.WATER+1.3)record('water','海');
  for(const {st,roots} of stations){
    if(hypot(train.x-st.x,train.y-st.y)>d+43)continue;
    const u=local(st,start),v=local(st,e),ray=box(u,v,u);
    let hit=false;
    for(const root of roots){query(root,ray,()=>{hit=true;});if(hit)break;}
    log.rays++;
    if(hit)record('pier',st.key);
  }
  for(const {kind,frame:q} of J.marks){
    if(e[2]-q.z>(kind==='entry'?10.67:kind==='sound'?9.42:6.13))continue;
    if(hypot(e[0]-q.x,e[1]-q.y)<(kind==='end'?2.73:1.49))record('signal',kind);
  }
  const dx=cos(a)*cos(p),dy=sin(a)*cos(p),dz=sin(p)*T.K;
  const s=A.nearest(...e).station;
  if(abs(e[0]-s.x)<47&&abs(e[1]-s.y)<47){
    for(let t=0;t<=d;t+=.42){
      const x=e[0]+dx*t,y=e[1]+dy*t,h=e[2]+dz*t;
      if(h>A.height(s,x,y,.16)+.47||h<A.height(s,x,y,.16,true)-.47)continue;
      record('terrain',s.key);break;
    }
  }
  return view;
}
const started=performance.now();
const views=['chase','high','crystal'];
for(const st of T.stops){
  for(const offset of dense?[-31,-18,-12,-9,-5,-2,0,4,8,11,17,29]:[-16,-7,0,6,17]){
    const at=st.s+offset;
    if(at<0||at>T.total)continue;
    const train=T.car(at,offset?7:0);
    for(const mode of views){
      for(const pitch of (mode==='crystal'?[-.095,-.49,-.91]:[.065,-.157,-.63,-1.126])){
        for(let a=0;a<360;a+=dense?3:10)frame(train,rad(a),pitch,mode);
      }
    }
  }
}
for(const {kind,frame:q} of J.marks){
  const mid=T.line.reduce((a,v)=>hypot(q.x-v.x,q.y-v.y)<hypot(q.x-a.x,q.y-a.y)?v:a);
  for(const offset of [-31,-22,-17,-11,-3,0,3,11,17,22,31]){
    const at=mid.s+offset;if(at<0||at>T.total)continue;
    const b=T.car(at,8),yaw=atan2(b.y-q.y,b.x-q.x)-b.yaw;
    for(const dir of [yaw,yaw+.049,yaw-.049])for(const mode of views)frame(b,dir,mode==='crystal'?-.073:.057,mode);
  }
}
const rails=dense?[1.027,PI-1.027,-1.092,-2.156,0,-PI/2,PI,.175]:[1.027,PI-1.027,-1.092,-PI/2];
for(const mode of (dense?views:['chase','crystal']))for(const dir of rails){
  const o={mode,dir,n:0,max:0,maxPitch:0,maxYaw:0,at:0,nominal:0};
  for(const st of T.stops.slice(0,-1)){
    const leg=T.service(st,1);
    let prev;
    for(let t=0;t<leg.run.duration;t+=1/30){
      const b=T.ride(leg,t),v=frame(b,dir,-.157,mode,o.n++%(dense?2:9)===0);
      if(abs(v.pitch+.157)<1e-5)o.nominal++;
      if(prev){
        const d=hypot(v.eye[0]-prev.eye[0],v.eye[1]-prev.eye[1],(v.eye[2]-prev.eye[2])/T.K);
        const yaw=v.yaw-prev.yaw;
        if(d>o.max){o.max=round(d);o.at=round(b.s);}
        o.maxPitch=max(o.maxPitch,round(toDeg(abs(v.pitch-prev.pitch))));
        o.maxYaw=max(o.maxYaw,round(toDeg(abs(atan2(sin(yaw),cos(yaw))))));
      }
      prev=v;
    }
  }
  log.sweeps.push(o);
  if(o.max>1.39||o.maxPitch>1.375||o.maxYaw>1.25)log.slow.push(o);
}
log.seconds=round((performance.now()-started)/1000);
fs.mkdirSync(out,{recursive:true});
fs.writeFileSync(path.join(out,'orbit.json'),JSON.stringify(log,null,2));
console.log({shots:log.shots,rays:log.rays,frames:log.sweeps.reduce((z,r)=>z+r.n,0),
  slow:log.slow.length,encounters:[log.pier,log.signal,log.terrain,log.water],seconds:log.seconds});
assert(!log.cases.length&&!log.slow.length,'发现穿面或视线突变，见 orbit.json');
