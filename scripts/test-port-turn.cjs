// 同一条驿路、杂货巷、栈桥、巡岸路。量实靴前后沿的世界位移和转弯时左右两只靴子是否相穿。
// node scripts/test-port-turn.cjs OUT [--full] [--surface] [--winter] [--before=metro3d.js]
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict');
const {box,tree,query}=require('./nearby-triangles.cjs');
const {sin,cos,hypot,min,max,abs}=Math,H=2.83/1.155;
const [out,...args]=process.argv.slice(2),before=args.find(s=>s.startsWith('--before='))?.slice(9);
const full=args.includes('--full'),ctx=vm.createContext({window:{},console,performance}),P=require('./load-landscapes.cjs')(ctx);
const source=fs.readFileSync(before||path.resolve(__dirname,'../renderer/js/metro3d.js'),'utf8');
vm.runInContext(source.replace('  PP.METRO3D={','  PP.portStride={gait,stamp,stepLeg,clothBuild}; PP.METRO3D={'),ctx);
const {stamp,clothBuild,stepLeg,gait}=P.portStride,T=P.METRO3D;
const report={runs:[],issues:[]},rigs=new Map();
function street(){
  const season=args.includes('--winter')?'winter':'summer';
  const m=P.DEST.build('metro',{season,snow:season==='winter',furn:[],finishes:{},deco:[]});
  const near=new P.g3.Mesh(),detail=P.g3.detail,seen=new Set(),start=m.p.length;
  // 地面花坛同时有远近两套。只采集一次真实提交的叶丛，避免把穿靴的叶尖漏掉。
  near.capturePet=(tpl,p,n,pk)=>{
    for(let k=0;k<p.length;k++)m.p.push(p[k]);
    for(const h of tpl.M)m.m.push(h,h,h);
    return true;
  };
  P.g3.detail=(mesh,key,...args)=>{
    if(key.startsWith('rush-')&&!seen.has(key)){seen.add(key);return detail(mesh,key,...args);}
  };
  try{
    for(const route of P.COVE.lanes)for(const [u,v] of route)P.SEAWALL.close(near,{season,player:{u,v,z:T.walkZ(u,v)}});
  }finally{P.g3.detail=detail;}
  report.surface={season,groups:[...seen],staticFaces:start/9,gardenFaces:(m.p.length-start)/9};
  assert(seen.size>0&&m.p.length>start,'缺少近景草木');
  return require('./town-supported-face.cjs')(m);
}
const surface=args.includes('--surface')?street():null;
function hero(i){
  if(rigs.has(i))return rigs.get(i);
  const rig=clothBuild(i,2,false,null,false),{P:p,I}=rig.template;
  const info=[0,1].map(j=>{
    const {from,to}=rig.ranges['boot'+j],faces=[],floor=[];
    for(let k=0;k<I.length;k+=3)if(I[k]*3>=from&&I[k]*3<to)faces.push([I[k]*3,I[k+1]*3,I[k+2]*3]);
    for(let k=from;k<to;k+=3)if(p[k+2]<-.35999)floor.push(k);
    assert(faces.length>80&&floor.length>6);
    return {from,to,faces,floor};
  });
  const actor={rig,info};rigs.set(i,actor);return actor;
}
function stats(a){
  const values=a.map(p=>p.d).sort((x,y)=>x-y);
  assert(values.length>100);
  return {count:a.length,mean:values.reduce((s,v)=>s+v,0)/a.length,p95:values[~~(a.length*.95)],p99:values[~~(a.length*.99)],peak:a.reduce((x,y)=>x.d>y.d?x:y)};
}
for(const hz of full?[30,60]:[30]){
  const carried=[],open=[],lift=[],ankle=[],rise=[],cuts=[],by={},last=new Map();
  const released=[],pelvis=[],hips=new Map();
  let frames=0,checks=0;
  const paving=[],gravel={},ankleRise=[];
  for(let frame=0;frame<120*hz;frame++){
    const t=frame/hz;
    for(const p of T.people(t,10,null)){
      const i=p.style,id=p.id,rate=i===6?.932:i===7?.723:.804;
      const {rig,info}=hero(i),{scale,P:pos}=rig;
      const {feet,hip}=gait(i,t,p,scale,null,true),s=sin(p.yaw),c=cos(p.yaw);
      const old=hips.get(id);
      if(old!=null)pelvis.push({id,t,d:abs(hip-old),u:p.u,v:p.v});
      hips.set(id,hip);
      const place=(tag,x,y,z,pitch,yaw=0,k=1,bank=0)=>{
        if(!tag.startsWith('boot'))return;
        stamp(rig,tag,[p.u+scale*(s*x+c*y),p.v+scale*(s*y-c*x),p.z+scale*z],p.yaw+yaw,pitch,scale*k,bank);
      };
      const read=k=>[pos[k],pos[k+1],pos[k+2]],axis=[sin(p.yaw),-cos(p.yaw)];
      const outer=[];
      for(let j=0;j<2;j++){
        const q=feet[j],key=2*p.pk+j,prev=last.get(key),phase=(t*rate+i*.147+j*.5)%1;
        stepLeg(j,q,hip,place);
        const boot=info[j],foot=boot.floor.map(read);
        const a=[p.u+scale*(s*q.x+c*q.v),p.v+scale*(s*q.v-c*q.x)];
        const at={id,t,j,u:p.u,v:p.v};
        let edge=j?Infinity:-Infinity;
        for(let k=boot.from;k<boot.to;k+=3){
          const offset=axis[0]*pos[k]+axis[1]*pos[k+1];
          edge=j?min(edge,offset):max(edge,offset);
        }
        outer.push(edge);
        if(prev&&prev.step>.08&&p.step>.08){
          const d=max(...foot.map((v,k)=>hypot(v[0]-prev.foot[k][0],v[1]-prev.foot[k][1])));
          assert(Number.isFinite(d));
          if(phase>=.424&&prev.phase>=.424){
            carried.push({...at,d});
            if(prev.step>.995&&p.step>.995){
              open.push({...at,d});
              ankle.push({...at,d:hypot(a[0]-prev.a[0],a[1]-prev.a[1])});
              const z=min(...foot.map(([x,y,z])=>z-T.walkZ(x,y)));
              rise.push({...at,d:abs(z-.022*scale),z});
              // 标高只用于步态。另采样真正送绘的砖片、桥面和台阶，保留接触点与材质，便于核对突出的地砖。
              if(surface){
                let lowest,edge=Infinity;
                for(const [x,y,h] of foot){
                  const floor=T.walkZ(x,y),g=surface(x,y,floor,.425,.522);
                  assert(Number.isFinite(g.z),'实足投影落到地图之外');
                  edge=min(edge,h-g.near);
                  if(!lowest||lowest.gap>h-g.z)lowest={...at,x,y,h,floor,top:g.z,tri:g.id,mat:g.mat,pk:g.pk,gap:h-g.z};
                }
                const tag=id+'/'+lowest.mat+'/'+lowest.pk,part=gravel[tag]||={samples:0};
                part.samples++;
                if(!part.low||part.low.gap>lowest.gap)part.low=lowest;
                if(!part.high||part.high.gap<lowest.gap)part.high=lowest;
                paving.push({...lowest,d:abs(lowest.gap)});ankleRise.push({...at,d:abs(edge)});
              }
              by[id]=(by[id]||0)+1;
            }
          }
          if(phase<prev.phase){
            lift.push({...at,d});
            released.push({...at,d:hypot(a[0]-prev.a[0],a[1]-prev.a[1])});
          }
        }
        last.set(key,{step:p.step,phase,foot,a});
      }
      frames++;
      if(outer[0]>=outer[1]){
        const faces=j=>info[j].faces.map(([a,b,c])=>box(read(a),read(b),read(c)));
        const left=tree(faces(0));let hits=0;
        for(const f of faces(1))query(left,f,()=>hits++);
        checks++;
        if(hits)cuts.push({id,t,hits,u:p.u,v:p.v});
      }
    }
  }
  const run={hz,frames,by,checks,cuts,ankle:stats(ankle),sole:stats(open),all:stats(carried),lift:stats(lift),height:stats(rise),released:stats(released),pelvis:stats(pelvis)};
  if(surface)Object.assign(run,{paving:stats(paving),nearest:stats(ankleRise),gravel});
  report.runs.push(run);
  console.log(hz,'Hz',frames,'steps',open.length,'pairs',checks,'cuts',cuts.length,'ankle',run.ankle.p95,'sole',run.sole.p95,'rise',run.height.p95,'deep',run.height.peak);
  const check=(ok,message)=>{if(!ok)report.issues.push({hz,message});};
  check(Object.keys(by).length===4&&open.length>240*hz,'缺少完整的支撑相');
  check(!cuts.length,'左右靴子相穿');
  check(run.ankle.p95*hz<.18&&run.sole.p95*hz<.21&&run.lift.mean*hz<.39,'落地或抬脚时靴边漂移');
  // 抬脚前半步已有靠脚趾支撑的真实滚动。同步约束脚踝和上半身，避免加长步幅来掩饰滑移。
  check(run.released.p95*hz<.6&&run.released.peak.d*hz<2.7,'脚跟抬离铺面时在街角突然滑动');
  check(run.pelvis.p99*hz<4.0&&run.pelvis.peak.d*hz<10.2,'拐角落步时躯干突然下沉');
  if(surface)check(run.paving.count===open.length&&run.paving.p95<.044&&run.paving.peak.d<.053,'鞋底与实际铺装在支撑相脱节');
  check(run.height.p95<.053&&run.height.peak.d<.044,'鞋底与街面脱节');
}
fs.mkdirSync(out,{recursive:true});
fs.writeFileSync(path.resolve(out,'turn.json'),JSON.stringify(report,(_,v)=>typeof v==='number'?+v.toFixed(7):v,2));
if(!before)assert.deepEqual(report.issues,[]);
