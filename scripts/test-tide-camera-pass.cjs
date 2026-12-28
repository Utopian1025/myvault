// node scripts/test-tide-camera-pass.cjs 目录 [--all]
// 走过车门、终点折返、突然改变主意，按车内外转换的每一帧测肩后净空。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
require('node:os').setPriority(16);
const {ctx,P,M,pet,load}=require('./shared-pose-fixture.cjs')();
for(const file of ['airways','tideway','tideStop','tideCar','tideRide','tideRails','tideView','tideTrip'])load(file);
const {TIDEWAY:T,TIDE_RIDE:R,TIDE_VIEW:V,TIDE_CAR:C,AIRWAYS:A}=P;
const {abs,min,max,hypot,sin,cos,atan2,PI}=Math;
ctx.document={hidden:false}; P.save={soon(){}};
const all=process.argv.includes('--all'),out=process.argv[2];
for(const s of A.all){
  const raw=require('node:zlib').gunzipSync(Buffer.from(fs.readFileSync(path.join(__dirname,'../renderer/art/flight',s.key+'.js'),'utf8').split('"')[1],'base64'));
  A.decode(s,raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength));
}
const json=q=>JSON.stringify(q,(k,v)=>typeof v==='number'?+v.toFixed(6):v);
const stats={legs:0,frames:0,saved:0,errors:0,issues:[],maxPitch:0,maxYaw:0,jump:0,
  species:0,vertices:0,posed:0,held:0,visible:0,soft:0,clear:Infinity,arms:0,reverse:0};
function fault(name,q){
  stats.errors++;
  if(stats.issues.length<10)stats.issues.push({name,q});
}
const sample=(f,p)=>{
  const loc=R.frame(f);
  const local=C.pose(p,{...loc,t:f.time,seat:f.seat,bench:R.sitting(f),sit:f.sit,yaw:f.yaw,pitch:f.pitch+(f.lookPitch||0),
    speed:f.speed,distance:f.distance,lookYaw:f.lookYaw||0});
  return {local,loc,view:V.lens(f,local,loc,1.32)};
};
function route(st,seat,yaw,pitch,reverse){
  let f=R.start(st,{dir:reverse?-1:1});
  f.view='eyes';
  const fp={p:{d:{id:'aba'}},keys:new Set(),rail:f};
  const api=P.TIDE_TRIP.create({fp:()=>fp,id:()=>st.id,hold:()=>false,local:()=>({ready:true}),tools(){},arrive(){}});
  let previous,stage='走过桥',n=0;
  function advance(){
    if(n++>6400)throw Error('乘降超时 '+json([stage,R.save(f)]));
    api.step(1/30);
    const {view}=sample(f,null);
    stats.frames++;
    if(previous){
      const a=view.yaw-previous.yaw;
      const rot=abs(atan2(sin(a),cos(a)))*180/PI,tilt=abs(view.pitch-previous.pitch)*180/PI;
      const jump=hypot(...view.eye.map((q,i)=>(q-previous.eye[i])/(i===2?T.K:1)));
      if(rot>10||tilt>7||jump>2.49)fault('跳镜',{stage,st:st.key,seat,yaw,pitch,n,rot,tilt,jump,t:f.time,arm:f.arm,head:f.yaw});
      stats.maxPitch=max(stats.maxPitch,tilt);stats.maxYaw=max(stats.maxYaw,rot);stats.jump=max(stats.jump,jump);
    }
    previous=view;
    if(!f.returned&&(n%37===0||f.arm>0&&f.arm<1)){
      const restored=R.restore(JSON.parse(JSON.stringify(R.save(f))));
      assert(restored,'视角未能读入 '+json(R.save(f)));stats.saved++;
      if(json(sample(restored,null).view)!==json(view))fault('视角重载后变动',{stage,st:st.key,seat,yaw,pitch,n});
      fp.rail=f=restored;
    }
  }
  const till=pred=>{while(!pred())advance();};
  api.act('view');api.act('sit:'+seat);till(()=>f.sit===1);
  stage='转头';for(let i=0;i<34;i++){api.look(yaw/34,pitch/34);advance();}
  stage='切镜';api.act('view');
  till(()=>f.arm>.25);
  api.act('view');till(()=>!f.arm);
  api.act('view');till(()=>f.arm===1);
  const to=f.next.key;
  api.act('to:'+to);
  stage='发车';till(()=>f.moving);const dir=f.dir;
  stage='滑行';till(()=>!f.moving);if(f.dir!==dir)stats.reverse++;
  stage='上岸';till(()=>!fp.rail);stats.legs++;
  assert.equal(f.st.key,to);assert(f.returned);
}
const species=all?Object.keys(P.FOLK_RIG.wear):['cat','hippo','polarbear','chick','dragon'];
for(let i=0;i<(all?8:2);i++)for(const key of (all?T.stops.map(s=>s.key):['home','sea','brook'])){
  for(const dir of [1,-1])route(T.stop(key),i,(i-3.5)*.551,(3-i)*.224,dir===-1);
}
for(const id of species){
  const p=pet(id);p.action='fp';
  for(const seat of C.seats){
    const f=R.start(T.stop('sea'));
    Object.assign(f,{...seat.approach,time:6,seat:seat.id,sit:1,intention:'',view:'chase',pitch:-.076,arm:0,
      lookYaw:(seat.id-3.5)*.532,lookPitch:.244*sin(seat.id*1.21)});
    const {local,loc}=sample(f,p),b=loc.base;
    for(const glass of [false,true]){
      const start=V.lens(f,local,loc,1.32);
      for(let i=1;i<=32;i++){
        const t=i/32;
        f.arm=glass?0:t;
        const v=glass?V.crystal(f,loc,start,t,{yaw:.525,pitch:.389}):V.lens(f,local,loc,1.32);
        if(v.third<.138||v.third>=14)continue;
        stats.posed++;
        const mesh=new M.Mesh();
        let nearest=Infinity,count=0;
        const forward=cos(v.pitch),cx=forward*cos(v.yaw),cy=forward*sin(v.yaw),cz=sin(v.pitch);
        function capture(a,xyz){
          for(let j=0;j<a.P.length;j+=3){
            const u=xyz[j],w=xyz[j+1],z=xyz[j+2];
            const x=b.x+u*cos(b.yaw)-w*sin(b.yaw),y=b.y+u*sin(b.yaw)+w*cos(b.yaw);
            nearest=min(nearest,(x-v.eye[0])*cx+(y-v.eye[1])*cy+(z+b.z-v.eye[2])*cz/T.K);
            count++;
          }
          return true;
        }
        const fade=V.passenger(mesh,local,b,v,capture,true);
        if(!count||fade<0||fade>1)fault('采样异常',{id,count,fade});
        stats.vertices+=count;
        if(fade===1){stats.held++;continue;}
        if(fade>0)stats.soft++;
        stats.visible++;
        const margin=nearest-(v.near||.25)/2.83;
        if(margin<.121)fault('近裁面切开角色',{id,seat:seat.id,i,glass,fade,margin});
        stats.clear=min(stats.clear,margin);
      }
      f.arm=0;
      stats.arms++;
    }
  }
  stats.species++;
}
fs.mkdirSync(out,{recursive:true});
fs.writeFileSync(path.join(out,'motion.json'),json(stats));
console.log(json({...stats,issues:stats.issues.slice(0,2)}));
assert(stats.reverse>0&&stats.soft>0&&stats.visible>stats.held&&stats.held>0);
assert(!stats.errors,'换景出现异常，见 motion.json');
