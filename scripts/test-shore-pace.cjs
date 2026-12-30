// node scripts/test-shore-pace.cjs OUT [hedgehog,cat|all]
// 只替换上岸后的一块水平空地，检查角色的地面运动和撑岸过渡。真实岸沿另测 test-swimming.cjs。
// 取正式的 swimLand 与 stepWaterPose，避免脚本默认上岸瞬间已经站直。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
require('node:os').setPriority(10);
const [out,names='hedgehog,chick,cat,polarbear']=process.argv.slice(2);
assert(out,'需要证据目录');
const {P,load,pet,make}=require('./inspect-traveler.cjs')();
load('groundStep');load('roamInput');
const S=P.GROUND_STEP,I=P.ROAM_INPUT;
const island=fs.readFileSync(path.join(__dirname,'../renderer/js/island.js'),'utf8');
function part(from,last){
  const i=island.indexOf(from),j=island.indexOf(last,i);
  assert(i>=0&&j>i,'水岸函数有改动，请按现有源码复查 '+from);
  return island.slice(i,j+last.length);
}
const transition=Function('fp','PP','U','fpSync',[
  "'use strict';",part('const SWH =',';'),part('const PH =',';'),'let bodyNow=SWH;',
  part('function normalEye(){','\n  }'),part('function eyeAbove(){','\n  }'),
  part('const oldEyeZ=',';'),part('function waterPose(','\n  }'),
  part('function stepWaterPose(','\n  }'),part('function swimLand(','\n  }'),
  'return {swimLand,stepWaterPose};'
].join('\n'));
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const report={actors:[],samples:0,steps:0,bracing:0,contacts:0,frames:0,stops:0,
  maxMismatch:0,examples:[],issues:[]};
const check=(ok,key,detail)=>{if(!ok&&report.issues.length<20)report.issues.push({key,detail});};
const actors=names==='all'?Object.keys(P.SPECIES):names.split(',');
const rates=[5,10,20,30,60,120];
function begin(name,shore,fast,slant){
  const p=pet(name);p.action='fp';
  const f={p,yaw:0,pitch:-.13,swim:shore,q:{u:0,v:0,z:.25,lv:1},keys:I.create(),bob:0};
  const w=transition(f,P,{clamp},()=>{});
  if(fast)I.down(f.keys,{code:'ShiftLeft',shiftKey:true});
  I.down(f.keys,{code:'KeyW',shiftKey:fast});
  if(slant)I.down(f.keys,{code:'KeyD',shiftKey:fast});
  if(shore){
    // 第一步仍从水中开始，肩膀到达浅滩时脚底抬高。不能把最后划水算成足迹。
    f.q={u:-.025,v:0,z:-.51,lv:1};
    const g=S.start(f,null,1/60,false,false);
    w.swimLand(0,0,{z:.25,lv:1});
    S.finish(f,g,null);
    assert(!f.swim&&!S.frame(f)&&f.waterPose?.stroke===1&&!g.contact.length);
  }
  return {f,w};
}
function tick(r,dt,mult,now,inspect){
  const {f,w}=r,g=S.start(f,null,dt,false,false);
  const a=+f.keys.has('f'),b=+f.keys.has('r'),length=Math.hypot(a,b)||1;
  const speed=S.pace(g,a,b,f.keys.has('run'),false,false,1,mult);
  const v=S.direct(g,dt,a/length,b/length,a||b?speed:0,false,true);
  if(v){f.q.u+=v[0];f.q.v+=v[1];}
  const last=f.waterPose?.stroke??0;
  if(f.waterPose)w.stepWaterPose(dt);
  S.finish(f,g,null);
  const stroke=f.waterPose?.stroke??0;
  assert(stroke<=last&&stroke>=0);
  if(f.waterPose){
    report.bracing++;
    check(!g.contact.length,'尚未收腿先留下了脚印',{name:f.p.d.species,now,stroke});
  }else report.contacts+=g.contact.length;
  if(inspect){
    const active=!!S.frame(f),moving=active&&g.weight>.017;
    const pose={t:now/1000,dt,walking:moving,moving,walk:active?g.weight*(1+.4*g.run):0,ph:f.bob};
    const actor=make(f,pose),body=actor.frame;
    report.frames++;
    // 先由双手压岸、收腿，过渡结束再交还给走姿，不让两套解同时扭腕或挪脚。
    if(f.waterPose)check(!body.move.travel&&body.move.haul===1,'尚未起身就套用行走关节',{name:actor.who,now});
    else check(body.move.travel===g,'站稳后没有交回脚底',{name:actor.who,now});
  }
  return Math.hypot(f.q.u,f.q.v);
}
for(const name of actors){
  for(const hz of rates)for(const mult of [.5,1,2.5])for(const fast of [false,true])for(const slant of [false,true]){
    const shore=begin(name,true,fast,slant),dry=begin(name,false,fast,slant);
    const inspect=hz===30&&mult===1&&fast&&!slant;
    let early=0,total=0,difference=0;
    for(let i=1;i<=hz;i++)S.advance(1/hz,1000*i/hz,(dt,now)=>{
      const a=tick(shore,dt,mult,now,inspect),b=tick(dry,dt,mult,now,false);
      difference=Math.max(difference,Math.abs(a-b));
      if(now<400.00001)early=a;
      total=a;
      report.steps++;
      check(!!S.frame(shore.f),'上岸步态中断',{name,hz,mult,fast,slant,now});
    });
    check(!shore.f.waterPose&&total>0&&difference<1e-7,'与同地面起步速度不符',
      {name,hz,mult,fast,slant,early,total,difference});
    report.samples++;report.maxMismatch=Math.max(report.maxMismatch,difference);
    if(mult===1&&!slant&&name===actors[0])report.examples.push({name,hz,fast,early,total});
  }
  // 半途松开和反向入水。未站稳不能继续累积前进速度或重新生成足迹。
  const r=begin(name,true,true,false);
  for(let i=1;i<=6;i++)tick(r,1/60,1,1000*i/60,false);
  const a=r.f.q.u;
  I.up(r.f.keys,{code:'KeyW'});I.up(r.f.keys,{code:'ShiftLeft'});
  for(let i=7;i<=32;i++)tick(r,1/60,1,1000*i/60,false);
  check(r.f.q.u-a<.16&&!r.f.stride.vx,'松键后仍滑行',{name,delta:r.f.q.u-a});
  const again=begin(name,true,true,false);
  tick(again,1/60,1,1000/60,false);
  const f=again.f,g=S.start(f,null,1/60,false,false);
  f.swim=true;again.w.stepWaterPose(1/60);S.finish(f,g,null);
  check(!f.waterPose&&!S.frame(f)&&!g.vx&&!g.vy&&!g.contact.length,'折返水中仍在走',{name});
  report.actors.push(name);report.stops++;
}
assert(report.bracing>0&&report.frames>0&&report.contacts>0);
fs.mkdirSync(out,{recursive:true});
fs.writeFileSync(path.join(out,'shore-pace.json'),JSON.stringify(report,null,2));
console.log(JSON.stringify({...report,actors:actors.length,examples:report.examples.slice(0,2),issues:report.issues.slice(0,2)}));
assert(!report.issues.length,'检查水岸衔接失败');
