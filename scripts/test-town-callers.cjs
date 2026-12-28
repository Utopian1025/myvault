// node scripts/test-town-callers.cjs 输出目录 [all]。用主角正式眼点和当班居民的网格检查交谈。
// 不依赖屏幕准星。头朝向从三个独立法线恢复，眼睛和靴底直接读实际渲染顶点。
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
require('node:os').setPriority(16);
const base=path.join(__dirname,".."),file=name=>path.join(base,'renderer/js/'+name+'.js');
const env=vm.createContext({window:{},console,performance,Date}),P=require('./load-landscapes.cjs')(env);
const read=k=>fs.readFileSync(file(k),'utf8');
vm.runInContext(read('metro3d').replace('  PP.METRO3D={','  PP.qa={inhabitant,gait,citizensById,outfits,handcraft};PP.METRO3D={'),env);
vm.runInContext(read('townLife'),env);
const T=P.TOWNLIFE,M=P.METRO3D,Q=P.QUARTER,H=2.83/1.155;
const {abs,min,max,hypot,sin,cos,atan2,PI}=Math;
const at=+new Date(2026,6,13,10,37,14),res=T.actors('metro',10,at,null).filter(p=>!p.walking);
const approx=n=>Math.round(n*1e3)/1e3,wrap=a=>atan2(sin(a),cos(a));
const address=id=>M.footPlace(T.point(T.byId[id]));
const folder=process.argv[2],all=process.argv.includes('all');
assert(folder);
const F=require('./shared-pose-fixture.cjs')();
const surface=all?require('./town-supported-face.cjs')(P.DEST.build('metro',{season:'summer',snow:false,furn:[],finishes:{},deco:[]})):null;
const species=all?Object.keys(F.P.SPECIES):['hamster','cat','polarbear'];
const normal=(a,i)=>[a[i],a[i+1],a[i+2]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const diff=(a,b)=>a.map((v,i)=>v-b[i]);
const normalize=a=>{const d=hypot(...a);return a.map(x=>x/d);};
const bases=new Map();
function forward(r){
  let entry=bases.get(r.template);
  const {from,to}=r.ranges.head;
  if(!entry){
    const list=[from],norm=[normal(r.template.N,from)];
    for(let i=from+3;i<to;i+=3){
      const n=normal(r.template.N,i);
      if(norm.length===1&&hypot(...cross(norm[0],n))>.59){list.push(i);norm.push(n);}
      else if(norm.length===2&&abs(dot(cross(norm[0],norm[1]),n))>.37){list.push(i);norm.push(n);break;}
    }
    const [a,b,c]=norm,det=dot(cross(a,b),c);
    entry={list,weight:[cross(b,c)[1],cross(c,a)[1],cross(a,b)[1]].map(w=>w/det)};
    bases.set(r.template,entry);
  }
  return normalize([0,1,2].map(j=>entry.list.reduce((s,i,k)=>s+r.N[i+j]*entry.weight[k],0)));
}
function centroid(r,key){
  const {from,to}=r.ranges[key],sum=[0,0,0];
  for(let i=from;i<to;i+=3)for(let j=0;j<3;j++)sum[j]+=r.P[i+j];
  return sum.map(v=>v*3/(to-from));
}
function draw(actor,player,t){
  const mesh=new P.g3.Mesh();let tpl;
  mesh.capturePet=(x,u,n,pk)=>{assert.equal(pk,actor.pk*32);tpl=x;return true;};
  M.resident(mesh,{player,t},actor);
  const rig=[...P.qa.outfits.values()].find(r=>r.template===tpl);
  assert(rig?.ranges.gaze);
  const dir=forward(rig),eye=centroid(rig,'gaze'),shoes=[];
  for(let j=0;j<2;j++){
    const {from,to}=rig.ranges['boot'+j];
    let height=Infinity;
    const near=[];
    for(let i=from;i<to;i+=3){
      const [u,v,z]=normal(rig.P,i);
      height=min(height,z-actor.ground(u,v));
      if(rig.template.P[i+2]<-.301)near.push([u,v,z]);
    }
    assert(near.length);
    shoes.push({height,near});
  }
  return {dir,eye,shoes};
}
const fixture=[];
for(const id of species)for(const pose of ['idle','crouch']){
  const {a}=F.step(id,pose,4.456,.417,{q:{u:0,v:0,z:0,lv:1},yaw:0,pitch:0},{id:'metro'});
  fixture.push({id,pose,eye:Array.from(a.eyeWorld)});
}
const report={count:res.length,species:species.length,fixture,samples:[],moves:[],failures:[],total:0};
const check=(ok,label,data)=>{if(!ok){report.total++;if(report.failures.length<14)report.failures.push({label,data});}};
function sample(person,who,start,motion){
  const {id}=person,[u,v]=address(id),z=P.COVE.walkZ(u,v);
  const player={u,v,z,lv:1},angle=atan2(person.v-v,person.u-u),e=who.eye;
  const look=[u+cos(angle)*e[0]-sin(angle)*e[1],v+cos(angle)*e[1]+sin(angle)*e[0],z+e[2]];
  const far={u:u-8.334*cos(angle),v:v-8.334*sin(angle),z},other=[far.u,far.v,far.z+e[2]];
  let lowest=null,highest=null,held=0;
  let prev,shoe,jump=0,spin=0,drift=0,atRest=0,stepHeight=0,near=Infinity,wave=0,reach=0,faces=null;
  const rate=motion?60:15,n=motion?333:45,meet=rate*3;
  for(let j=0;j<=n;j++){
    // 沿着来路离开，先走出交谈距离，再走到远景。模型换档时材料和靴底顶点数会变。
    const t=start+j/rate,back=min(1,max(0,(j-meet)/rate)*1.582);
    const visitor=j<=meet?player:{u:player.u+(far.u-player.u)*back,v:player.v+(far.v-player.v)*back,z};
    const a=T.actors('metro',t,at,visitor,null,[],j<=meet?look:look.map((x,i)=>x+(other[i]-x)*back)).find(q=>q.id===id);
    assert(a);
    if(!motion&&j!==meet)continue;
    const b=draw(a,visitor,t);
    if(j===meet){
      const vec=diff(look,b.eye);vec[2]/=H;
      const forward=normalize(vec),yaw=d=>atan2(d[1],d[0]),pitch=d=>atan2(d[2],hypot(d[0],d[1]));
      const azimuth=abs(wrap(yaw(forward)-yaw(b.dir))),tilt=abs(pitch(forward)-pitch(b.dir));
      faces={id,who:who.id,pose:who.pose,azimuth,tilt,dist:hypot(look[0]-a.u,look[1]-a.v),body:wrap(yaw(forward)-a.yaw),bearing:yaw(b.dir),pitch:pitch(b.dir)};
      report.samples.push(faces);
      check(azimuth<.076&&tilt<.09,'交谈方向偏离实际主角眼睛',faces);
    }
    if(motion){
      if(prev){
        jump=max(jump,hypot(a.u-prev.u,a.v-prev.v));
        spin=max(spin,abs(wrap(a.yaw-prev.yaw)));
        if(a.meet&&prev.meet){
          for(const [i,sole] of b.shoes.entries()){
            if(a.meet.lift[i]>.004||prev.meet.lift[i]>.004||a.meet.weight<.99||prev.meet.weight<.99)continue;
            const last=shoe[i].near;
            if(last.length!==sole.near.length)continue;
            atRest++;
            for(let k=0;k<last.length;k++){
              const p=sole.near[k],q=last[k];
              drift=max(drift,hypot(p[0]-q[0],p[1]-q[1]));
            }
          }
        }
      }
      if(surface)for(const [i,foot] of b.shoes.entries()){
        let best=null;
        for(const [x,y,z] of foot.near){
          const land=a.ground(x,y),g=surface(x,y,land,.425,.522),gap=z-g.z;
          if(!best||best.gap>gap)best={j,i,x,y,sole:z,land,...g,gap};
        }
        if(!lowest||lowest.gap>best.gap)lowest=best;
        if(a.meet?.weight===1&&!a.meet.lift[i]){
          held++;
          if(!highest||highest.gap<best.gap)highest=best;
        }
      }
      if(a.meet)stepHeight=max(stepHeight,...a.meet.lift);
      near=min(near,b.shoes[0].height,b.shoes[1].height);
      if(a.talk>.13&&!(prev?.talk>.13))wave++;
      if(j===meet)reach=a.meet?.weight||0;
      prev=a;shoe=b.shoes;
    }
  }
  if(motion){
    const noPlayer=T.actors('metro',start+n/rate,at,null).find(p=>p.id===id);
    const turn=abs(wrap(prev.yaw-noPlayer.yaw));
    const move={id,jump,spin,drift,atRest,stepHeight,near,wave,reach,turn,lowest,highest,held};report.moves.push(move);
    if(surface)check(lowest.gap>-.003&&highest.gap<.039&&held>100,'换脚时靴底与上层踏面错开',move);
    check(jump<.036&&spin<.094&&drift<.009&&atRest>42&&reach>.89&&turn<.014&&wave===1,'站定、应答或离开不连续',move);
  }
}
let t=11;
for(const person of res){
  for(const who of fixture){sample(person,who,t,false);t+=8;}
  sample(person,fixture.find(s=>s.id==='cat'&&s.pose==='idle'),t,true);t+=10;
}
// 各种刷新率、从背后经过、离开和继续做事，不能依赖固定步长或自动行走状态。
report.reactions=[];
for(const person of res)for(const hz of [15,31,60,100,144]){
  const [u,v]=address(person.id),z=P.COVE.walkZ(u,v);
  const eye=[u,v,z+4.79],du=u-person.u,dv=v-person.v;
  const start=t;t+=14;let turned=0,replied=0,again=0,returnGap=Infinity,passed=0,peak=0,join=null,covered=0;
  let prev;
  for(let k=0;k<hz*11;k++){
    const phase=k/hz,here=start+phase;
    const walking=phase<.978,returning=phase>=4.13&&phase<7.537;
    const along=walking?.722*sin(PI*phase):returning?1:0;
    const guest=walking?{u:u+.732-1.635*phase,v,z}:returning?{u:u+du*along,v:v+dv*along,z}:{u,v,z};
    const e=walking||returning?[guest.u,guest.v,guest.z+4.79]:eye;
    const a=T.actors('metro',here,at,guest,null,[],e).find(s=>s.id===person.id);
    if(!a)throw Error('工作时间失去居民 '+person.id);
    if(walking&&a.talk>.1)passed++;
    if(a.meet?.gaze>.9)turned++;
    if(!walking&&a.talk>.126&&!(prev?.talk>.126)){
      if(phase<4.1){replied++;join??=phase;}
      else again++;
    }
    if(prev)peak=max(peak,abs(wrap(a.yaw-prev.yaw))*hz);
    if(abs(phase-7.2)<1/hz){
      const back=T.actors('metro',here,at,null).find(s=>s.id===person.id);
      returnGap=min(returnGap,abs(wrap(back.yaw-a.yaw)));
    }
    // 停留时依旧携带工件，注意力改变不能丢弃模型或多出一对手。
    if(k===hz*3){
      const hold={...a,busy:true,working:true};
      const m=new P.g3.Mesh();let n=0;
      m.capturePet=(x,u,N,pk)=>{assert.equal(pk,a.pk*32);assert(u.every(Number.isFinite));n++;return true;};
      M.resident(m,{player:guest,t:here},hold);covered=n;
    }
    prev=a;
  }
  // 每一轮最后明确离开这条街，避免把上一轮仍在面前的客人当作新来者。
  T.actors('metro',start+12.41,at,{u:u+25,v:v+25,z},null);
  const q={id:person.id,hz,turned,replied,again,returnGap,passed,peak,join,covered};
  report.reactions.push(q);
  check(!passed&&replied===1&&again===1&&turned>hz&&returnGap<.008&&peak<4.94&&covered===2,'再次会面或低帧率异常',q);
}
// 远距离自动步行到达的第一帧可能沿用了上一家门口的眼位。玩家换到另一侧时，
// 半步没迈完仍要能反向抬脚。实测仓鼠从陶工走向建筑师时曾卡在第一步。
report.reversals=[];
for(const person of res)for(const hz of [9,15,31,60]){
  const [u,v]=address(person.id),z=P.COVE.walkZ(u,v);
  const start=t;t+=12;let ties=0,last,peak=0,raise=0;
  for(let k=0;k<=hz*6;k++){
    const elapsed=k/hz,a=atan2(v-person.v,u-person.u);
    const side=elapsed<.409?-1:elapsed<.997?1:elapsed<1.439?-1:0;
    const guest={u:u+side*.493*sin(a),v:v-side*.493*cos(a),z};
    const eye=k===0?[u-52,v-13,z-5]:[guest.u-.349*cos(a),guest.v-.142*sin(a),z+4.641];
    const s=T.actors('metro',start+elapsed,at,guest,null,[],eye).find(x=>x.id===person.id);
    if(last)peak=max(peak,abs(wrap(s.yaw-last.yaw))*hz);
    if(k===0&&s.meet)raise=hypot(s.meet.eye[0]-u,s.meet.eye[1]-v);
    if(elapsed>4.71&&(s.meet?.gaze??0)<.865)ties++;
    last=s;
  }
  const q={id:person.id,hz,ties,peak,raise};report.reversals.push(q);
  check(!ties&&peak<5.48&&raise<1.777,'远程到达或反向换步卡住',q);
  T.actors('metro',start+7.25,at,{u:u+25,v:v+25,z},null);
}
// 六间商店用另一套木地板，按同样的靴底采样复核交付台后的落脚面。
report.counters=[];
if(surface)for(const [i,s] of M.sites.entries()){
  const [u,v,z]=s.pt(0,i===2?-1.999:i===4?-2.052:-2.158,0);
  const actor={u,v,z,yaw:atan2(s.dy,s.dx),pk:s.pk},player={u:s.stand[0],v:s.stand[1],z};
  const mesh=new P.g3.Mesh();let tpl;
  mesh.capturePet=(x)=>{tpl=x;return true;};
  P.qa.inhabitant(mesh,i,actor,{player,t:34.2});
  const r=[...P.qa.outfits.values()].find(x=>x.template===tpl);
  assert(r);
  const gaps=[];
  for(let j=0;j<2;j++){
    const {from,to}=r.ranges['boot'+j];let least=Infinity;
    for(let k=from;k<to;k+=3){
      if(r.template.P[k+2]>-.301)continue;
      const [x,y,h]=normal(r.P,k),top=surface(x,y,z);
      least=min(least,h-top.z);
    }
    gaps.push(least);
  }
  const previous=P.isle;
  const rotation=atan2(v-player.v,u-player.u);
  const q={id:s.id,gaps,n:0,azimuth:0,tilt:0};
  for(const who of fixture){
    const [a,b,h]=who.eye;
    const eye=[player.u+cos(rotation)*a-sin(rotation)*b,player.v+cos(rotation)*b+sin(rotation)*a,player.z+h];
    // 隔离台面只替换视点来源。眼高来自对应物种的真实直立或蹲伏动作。
    P.isle={fpState:()=>({q:player,_hero:{eyeWorld:eye}})};
    P.qa.inhabitant(mesh,i,actor,{player,t:34.2},null);
    const dir=forward(r),d=diff(eye,centroid(r,'gaze'));d[2]/=H;
    const yaw=d=>atan2(d[1],d[0]),pitch=d=>atan2(d[2],hypot(d[0],d[1]));
    q.n++;q.azimuth=max(q.azimuth,abs(wrap(yaw(d)-yaw(dir))));
    q.tilt=max(q.tilt,abs(pitch(d)-pitch(dir)));
  }
  P.isle=previous;
  report.counters.push(q);
  check(q.azimuth<.084&&q.tilt<.096,'柜员没有看向玩家',q);
  check(min(...gaps)>-.002&&max(...gaps)<.026,'柜后靴底脱离地板',{id:s.id,gaps});
}
const worst=(key,list=report.samples)=>list.reduce((a,b)=>a[key]>b[key]?a:b);
const stats={n:report.samples.length,azimuth:worst('azimuth'),tilt:worst('tilt'),move:worst('drift',report.moves),total:report.total};
report.stats=stats;
fs.mkdirSync(folder,{recursive:true});fs.writeFileSync(path.join(folder,'report.json'),JSON.stringify(report,null,2));
console.log(stats);assert.equal(report.total,0);
