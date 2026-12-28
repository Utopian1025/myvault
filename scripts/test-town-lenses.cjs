// node scripts/test-town-lenses.cjs 输出目录 [前次 --gables 的 report.json] [--species=cat,hamster,polarbear] [--steps=72] [--all] [--trace] [--tilts]
// 让正式镜头在相同落脚点环视。记录眼点和角色占景的风险，额外的仰俯探测只供诊断，不写镜头设置。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
require('node:os').setPriority(16);
const out=process.argv[2],archive=process.argv.slice(3).find(k=>!k.startsWith('--'));
assert(out,'请指定目录');
const frames=archive?JSON.parse(fs.readFileSync(archive,'utf8')).shots:null;
const option=k=>process.argv.find(a=>a.startsWith('--'+k+'='))?.split('=')[1];
const {P,T,body,U,C,K}=require('./town-world-fixture.cjs')();
const steps=+(option('steps')??72),kinds=process.argv.includes('--all')?Object.keys(body.P.SPECIES):(option('species')||'cat').split(',');
const {fp,settings}=T;
const {min,max,cos,sin,hypot,abs,atan2,PI}=Math;
const sep=(a,b)=>hypot(a[0]-b[0],a[1]-b[1],(a[2]-b[2])/K),angle=(a,b)=>abs(atan2(sin(a-b),cos(a-b)));
const floor=(u,v)=>T.surf(u,v,C.walkZ(u,v)+.98).z;
const valid=([u,v],z=floor(u,v))=>Number.isFinite(z)&&z>.08&&T.navFree(1,u,v)&&!T.bodyHits(u,v,z+.184,7.189);
const report={points:[],loops:[],tilts:[],bad:[],near:[],stats:{}};
const places=[...U.sites,...P.QUARTER.homes];
for(const id of kinds)for(const home of places){
  const choices=[];
  for(const d of [4.8,3.6,2.143,1.414,1.19,6.135,7.3])for(const i of [0,-1,1,-1.854,1.854]){
    const p=home.uv(i,home.d+d);
    if(!P.QUARTER.within(...p,.367)&&!U.room(...p))choices.push(p);
  }
  const loc=frames?.find(c=>c.key==='ridge-'+home.id+'-w')?.pos||choices.find(p=>valid(p))||home.outside;
  if(!valid(loc)){report.bad.push({id,home:home.id,loc,reason:'上一机位落脚点已失效'});continue;}
  const [u,v]=loc,z=floor(u,v),q={u,v,z,lv:1},D=home.id==='civic'?25:17.7;
  const player=body.step(id,'idle',2,.5,{q,yaw:home.yaw,pitch:0},{id:'metro'});
  Object.assign(settings,{fpDist:7,worldHigh:true,worldZoom:D});
  Object.assign(fp,player.fp,{_hero:player.a,camD:D,boom:1,highTilt:0,last:1e3,wallView:null});
  // 眼位接近不能直接推断穿模。对贴近的机位再读取实际角色的顶点，检查头发和耳尖。
  let batches;
  const closest=eye=>{
    if(!batches){
      batches=[];const m=new body.M.Mesh();
      m.capturePet=(t,p)=>{batches.push(p.slice(0,t.P.length));return true;};
      assert(body.A.draw(m,player.fp.p,player.a,false)&&batches.length);
    }
    let nearest=Infinity;
    for(const points of batches)for(let i=0;i<points.length;i+=3){
      const x=points[i]-eye[0],y=points[i+1]-eye[1],z=(points[i+2]-eye[2])/K;
      nearest=min(nearest,x*x+y*y+z*z);
    }
    return Math.sqrt(nearest);
  };
  function sample(yaw,pitch,scope){
    fp.last+=1000/60;fp.orbit={yaw,pitch};
    const c=T.fpCam1({eye:player.a.eyeWorld,yaw,pitch}),[x,y,h]=c.eye;
    const hits=T.bodyHits(x,y,h-.113,.236),dist=sep(c.eye,player.a.eyeWorld);
    const p={yaw,pitch,actual:c.pitch,back:c.third,eye:c.eye,dist,hits,mesh:dist<1.38?closest(c.eye):null};
    if(!Number.isFinite(c.third+x+y+h+c.yaw+c.pitch)||hits||dist<.727||p.mesh!==null&&p.mesh<.139||angle(yaw,c.yaw)>.041)
      report.bad.push({id,home:home.id,scope,...p});
    return p;
  }
  for(const sign of [-1,1]){
    const key='ridge-'+home.id+(sign<0?'-w':'-e');
    const yaw=home.yaw+sign*(home.id==='civic'?.687:.463);
    const now=sample(yaw,-.678,key),previous=frames?.find(c=>c.key===key);
    const other=[];
    // 继续按同一方位手动抬起视角，最多 0.81 弧度。原地没有空隙时如实保留。
    for(let i=1;i<=18&&now.back<8;i++)other.push(sample(yaw,-.678-i*.045,key+' 抬高'));
    const available=[now,...other].filter(k=>k.back>=6&&k.dist>2.41&&!k.hits);
    const row={id,key,q,now,delta:previous?sep(previous.eye,now.eye):null,other,
      extra:available.length?min(...available.map(v=>abs(v.actual-now.actual))):null};
    report.points.push(row);
    if(now.back<4)report.near.push({id,key,distance:now.back,extra:row.extra});
    if(process.argv.includes('--tilts')){
      const band={id,key,peak:0,snap:0,low:Infinity,jumps:0,previous:null};
      const n=steps;
      let prev;
      for(let i=0;i<=n;i++){
        const p=sample(yaw,-1.48+1.73*i/n,'俯仰');
        band.low=min(band.low,p.back);
        if(prev){
          const d=sep(p.eye,prev.eye);
          if(d>3.92)band.jumps++;
          if(band.peak<d){band.peak=d;band.example={prev,p};}
          band.snap=max(band.snap,abs(prev.actual-p.actual));
        }
        prev=p;
      }
      report.tilts.push(band);
    }
  }
  const loop={id,home:home.id,q,steps,low:Infinity,peak:0,snap:0,jumps:0,example:null};
  if(process.argv.includes("--trace"))loop.frames=[];
  let last;
  for(let i=0;i<=steps;i++){
    const now=sample(home.yaw+PI*2*i/steps,-.678,'环视');
    loop.frames?.push(now);
    loop.low=min(loop.low,now.back);
    if(last){
      const stride=sep(now.eye,last.eye);
      const pitchDelta=abs(now.actual-last.actual);
      if(pitchDelta>loop.snap){loop.snap=pitchDelta;loop.pitchCase={last,now};}
      if(stride>3.92)loop.jumps++;
      if(stride>loop.peak){loop.peak=stride;loop.example={last,now};}
    }
    last=now;
  }
  report.loops.push(loop);
}
for(const id of kinds){
  const rows=report.points.filter(c=>c.id===id),loops=report.loops.filter(c=>c.id===id),short=rows.filter(p=>p.now.back<4);
  const nums=rows.map(c=>c.delta).filter(x=>x!==null).sort((a,b)=>a-b);
  report.stats[id]={angles:rows.length,actual:rows.reduce((n,x)=>n+1+x.other.length,0)+loops.length*(steps+1),
    short:short.length,medium:rows.filter(c=>c.now.back<7).length,recovered:short.filter(p=>p.extra!==null).length,
    shift:nums.length?[nums[nums.length>>1],nums.at(-1)]:null,clips:report.bad.filter(q=>q.id===id).length,
    jumps:loops.reduce((n,q)=>n+q.jumps,0),peak:max(...loops.map(v=>v.peak)),pitch:max(...loops.map(v=>v.snap))};
}
fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));
console.log(report.stats,report.bad.slice(0,2));
assert.equal(report.points.length,2*places.length*kinds.length);
assert.equal(report.bad.length,0,'出现视点与墙、主角或操作方向的冲突');
