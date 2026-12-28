// node scripts/test-air-helm-dials.cjs <目录> [--all] [--pilot] [--record]
// 以真实舵手双眼和船体姿态投影三个仪表。版式的空白区单独达标不足以证明仪表无遮挡。
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
require('node:os').setPriority(16);
const {ctx,P,load,pet}=require('./shared-pose-fixture.cjs')();
const {A,N,T}=require('./inspect-airways.cjs')();
Object.assign(P,{AIRWAYS:A,SAILING:N,TIDEWAY:T});P.G.save.settings.reduceMotion=true;
const out=process.argv[2],flag=k=>process.argv.includes('--'+k);
if(!out)throw Error('请指定证据目录');
fs.mkdirSync(out,{recursive:true});
const {cos,sin,tan,min,max,abs,hypot,PI,round}=Math;
const extra=(name,key,probe)=>{
  const file=path.join(__dirname,'../renderer/js',name+'.js'),raw=fs.readFileSync(file,'utf8');
  assert.equal(raw.split(key).length,2,'插桩入口变动 '+key);
  vm.runInContext(raw.replace(key,probe+key),ctx,{filename:name});
};
extra('skiff3d','P.SKIFF3D={','P.inspector={flight,gauge,dialAxis,dialUp,compass,point,add,Y};');
extra('aeronaut','return {active,open,underway','P.airLens={camera,cameraStep};');
P.AERONAUT.create({});load('airChart');
const {flight,gauge,dialAxis,dialUp,compass,point,add,Y}=P.inspector;
const sizes=[[182,132],[202,170],[237,258],[246,195],[256,218],[300,265],[315,210],[348,230],
  [370,370],[397,217],[420,258],[441,311],[465,255],[480,310],[517,647],[530,355],[539,402],
  [610,402],[662,389],[709,505],[708,858],[708,902],[756,418],[776,560],[817,548],[879,632],
  [905,497],[1012,628],[1020,694],[1024,614],[1050,704],[1060,740],[1171,641],[1398,1038],
  [1600,1040],[1920,1080],[2560,1080]];
if(flag('all'))for(let w=240;w<=1320;w+=90)for(const r of [.547,.628,.681,.728,.791,.85,.973,1.279]){
  sizes.push([w,round(w*r)]);
}
if(flag('all'))for(const w of [182,218,226,232,246,250,265,274,291,310,333,334,350,390,421]){
  for(const h of [132,145,151,152,174,195,198,216,242,270,315,316,344])if(h<=w*1.39&&h>w*.52)sizes.push([w,h]);
}
for(const w of [182,207,208,228,235,240,245,256,263,266,271,292,294,295,320,334,367,392,421,440,465,466,487,516,547,580,581,601,683,715,815,970])sizes.push([w,w]);
const animals=flag('ornaments')?['fox','lion','yak','dragon','polarbear','turtle']:flag('all')?Object.keys(P.SPECIES):['cat','hamster','polarbear','hippo','turtle','dragon'];
const island=A.get(),other=A.get('coffee'),none=()=>{};
const fixture=(p,r,k)=>{
  const f=N.start(island,other,'manual');
  Object.assign(f,{phase:'fly',view:'cabin',t:11.79,airtime:2.37,x:2,y:9,z:83,yaw:.971,
    wing:1,power:.8,rise:1,speed:30,turn:r,roll:r*.407,pitch:k*.23});
  const [u,v,z]=A.toLocal(island,f.x,f.y,f.z);
  const o={u,v,z,yaw:f.yaw,pitch:f.pitch,roll:f.roll,t:f.t,power:f.power,steer:f.turn,speed:f.speed,
    rotor:f.rotor,wing:f.wing,rise:f.rise,cockpit:true};
  const model=P.SKIFF3D.build(p,o),g=flight(o);
  const marks=[];
  for(const d of [-1,0,1]){
    const center=add(d?gauge(d):compass,dialAxis,d?.137:.14),radius=d?.37:.282;
    const ring=[];
    for(const r of [0,.47,1])for(let j=0;j<(r?32:1);j++){
      const a=2*PI*j/32;
      ring.push(g.world(point(center,Y,radius*r*cos(a),dialUp,radius*r*sin(a))));
    }
    marks.push(ring);
  }
  return {f,model,marks,body:flag('pilot')?traveler(p,o):null};
};
function projection(cam,p){
  const a=p[0]-cam.eye[0],b=p[1]-cam.eye[1],c=(p[2]-cam.eye[2])/A.K;
  const x=a*cos(cam.yaw)+b*sin(cam.yaw),y=b*cos(cam.yaw)-a*sin(cam.yaw);
  const depth=x*cos(cam.pitch)+c*sin(cam.pitch),z=c*cos(cam.pitch)-x*sin(cam.pitch);
  const focal=.5/(depth*tan(cam.fov/2));return [y*focal,.5-z*focal];
}
function traveler(p,o){
  // 驾驶席和外景同一套骨架。取外景真正提交的面部批次，不能把眼高当作整个头部。
  const old=P.FOLK_FACES.put;
  let points;
  P.FOLK_FACES.put=(m,face,...args)=>{
    if(face.headMesh){
      const capture=m.capturePet;
      m.capturePet=(shape,v,...a)=>{
        const ok=capture.call(m,shape,v,...a);
        if(shape===face.headMesh.t)points=v.slice(0,shape.P.length);
        return ok;
      };
    }
    return old(m,face,...args);
  };
  let model;
  try{model=P.SKIFF3D.build(p,{...o,cockpit:false});}
  finally{P.FOLK_FACES.put=old;}
  assert(points?.length>90);
  const lo=[1e9,1e9,1e9],hi=lo.map(v=>-v);
  for(let i=0;i<points.length;i++){
    const k=i%3;lo[k]=min(points[i],lo[k]);hi[k]=max(points[i],hi[k]);
  }
  const corners=Array.from({length:8},(_,i)=>lo.map((q,k)=>(i&(1<<k))?hi[k]:q));
  return {model,points,corners};
}
function visibleFace(view,model,raw,points,corners,w,h,ar,name){
  const f={...raw,cam:null,view};
  const cam=P.airLens.camera(f,island,model,{vw:w,vh:h},P.airLens.cameraStep(f));
  const screen=q=>{
    const [s,t]=projection(cam,q);return [w*.5+s*h,t*h];
  };
  let left=1e9,right=-1e9,top=1e9,bottom=-1e9;
  for(const v of corners){
    const [x,y]=screen(v);
    left=min(left,x);right=max(right,x);top=min(top,y);bottom=max(bottom,y);
  }
  const danger=ar.filter(([x,y,r,b])=>r>=left&&x<=right&&b>=top&&y<=bottom);
  const info=report.pilot;info.tested++;
  info.top=min(info.top,top/h);
  if(!danger.length)return;
  for(let i=0;i<points.length;i+=3){
    const [x,y]=screen([points[i],points[i+1],points[i+2]]);
    const hit=danger.find(([a,b,c,d])=>x>=a-1&&x<=c+1&&y>=b-1&&y<=d+1);
    if(!hit)continue;
    info.blocked++;
    const tag=w+'x'+h;
    info.items[tag]??={name,view,bank:raw.roll,pitch:raw.pitch,x,y,hit};
    break;
  }
}

function layout(w,h,f){
  const a=[],g={beginPath(){this.p=[];},moveTo(x,y){this.p.push([x,y]);},
    lineTo(x,y){this.p.push([x,y]);},closePath:none,stroke:none,
    roundRect(){this.p=[];},fill(){
      if(!this.p.length||this.inside)return;
      const l=min(...this.p.map(v=>v[0])),t=min(...this.p.map(v=>v[1])),
        r=max(...this.p.map(v=>v[0])),b=max(...this.p.map(v=>v[1]));
      if(l>=0&&r-l>32&&b-t>=9)a.push([l,t,r,b]);
    },save:none,restore(){this.inside=false;},globalAlpha:1,
    translate(){this.inside=true;},scale:none,rotate:none,fillText:none};
  P.AIR_CHART.helm(g,{vw:w,vh:h},f,0);
  const keys=f.areas.map(([x,y,w,h,key])=>[x,y,x+w,y+h,key]);
  for(const b of a)if(keys.every(k=>abs(k[0]-b[0])>4||abs(k[1]-b[1])>4))keys.push([...b,b[0]<w*.5&&b[2]>w*.5?'title':'help']);
  if(w===h)assert(keys.every(([x,y,r,b])=>y>=(w<295?15:20)||x>w*.63||r<w*.37),`方窗移动柄与 ${w} HUD 重叠`);
  return keys;
}
const report={animals:animals.length,sizes:sizes.length,poses:0,views:0,gauges:0,
  visible:0,blocked:0,hub:0,points:0,details:{},examples:{},pilot:{tested:0,blocked:0,top:1,items:{}}};
const normal=fixture(pet('cat'),0,0).f;
const layers=sizes.map(([w,h])=>layout(w,h,normal));
for(const sp of animals)for(const turn of [-1,0,1])for(const pitch of [-1,0,1]){
  const {f,model,marks,body}=fixture(pet(sp),turn,pitch);
  const cam=P.airLens.camera(f,island,model,{vw:1020,vh:694},P.airLens.cameraStep(f));
  assert(cam.eye.every((v,i)=>abs(v-model.eyes[i])<1e-6));
  const dials=marks.map(a=>a.map(v=>projection(cam,v)));
  report.poses++;
  for(const [i,[w,h]] of sizes.entries()){
    const ar=layers[i],tag=w+'x'+h;
    report.views++;
    if(body)for(const mode of ['chase','high'])visibleFace(mode,body.model,f,body.points,body.corners,w,h,ar,sp);
    for(const [id,pts] of dials.entries()){
      report.gauges++;
      let visible=0,hit=0,center=0;
      for(let k=0;k<pts.length;k++){
        const x=w*.5+pts[k][0]*h,y=pts[k][1]*h;
        if(x<0||x>w||y<0||y>h)continue;
        visible++;report.points++;
        for(const [l,t,r,b,key] of ar)if(x>=l-1&&x<=r+1&&y>=t-1&&y<=b+1){
          hit++;if(k===0)center=1;
          const label=key+(id===1?'中':'侧');
          report.details[label]=(report.details[label]||0)+1;
          break;
        }
      }
      if(visible)report.visible++;
      if(hit){
        report.blocked++;report.hub+=center;
        const detail=report.examples[tag]||={count:0,worst:0,center:0};
        detail.count++;detail.center+=center;
        if(hit>detail.worst)Object.assign(detail,{worst:hit,sp,turn,pitch,id,visible,
          centerXY:[w*.5+pts[0][0]*h,pts[0][1]*h],l:min(...pts.map(q=>w*.5+q[0]*h)),
          r:max(...pts.map(q=>w*.5+q[0]*h)),t:min(...pts.map(q=>q[1]*h)),b:max(...pts.map(q=>q[1]*h)),ar});
      }
    }
  }
}
fs.writeFileSync(path.join(out,'clearance.json'),JSON.stringify(report,(k,v)=>typeof v==='number'?+v.toFixed(4):v,2));
console.log(JSON.stringify({...report,examples:Object.keys(report.examples).length,pilot:{...report.pilot,items:Object.keys(report.pilot.items).length}}));
if(!flag('record'))assert.equal(report.blocked+report.pilot.blocked,0,'驾驶仪表有遮挡，详见 clearance.json');
