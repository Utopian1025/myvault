// node scripts/test-companion-response.cjs OUT [all|pig,chick,...] [--previous=旧版目录] [--report]
// 实际顶点以提交到角色批次的一帧为准。比对相同物种、毛色、时间、坡度，不能只看动画标志。
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict');
require('node:os').setPriority(16);
const [target,filter='all']=process.argv.slice(2);assert(target);fs.mkdirSync(target,{recursive:true});
const previous=process.argv.find(s=>s.startsWith('--previous='))?.slice(11);
const fixture=require('./companion-fixture.cjs'),{P,ctx,pet}=fixture();
let ref;
if(previous){
  ref=fixture();
  for(const name of ['aqua3d','pets3dm'])vm.runInContext(fs.readFileSync(path.join(previous,name+'.js'),'utf8'),ref.ctx);
}
const source=fs.readFileSync(path.join(__dirname,'../renderer/js/pets3dm.js'),'utf8');
vm.runInContext(source.replace('const reply=p.wild?null:responseOf(p,sp,u,v);','$& window.inspectReply={...reply};'),ctx);
// 固定数值只是夹具种子。采用作品本身的身高，不归一到同一个体型。
const K=2.83/1.155,H=P.HOME_PETS,all=filter==='all'?Object.keys(P.SPECIES):filter.split(',');
const totals={samples:0,stars:0,compareOld:0,locked:0,links:0,supports:0,slope:0},records=[],failures=[];
function bad(id,mode,value){failures.push({id,mode,value});}
function draw(mod,p){
  let batch;
  const m={pick:0,m:[],capturePet:(mesh,v,n)=>{
    const k=mesh.P.length;
    batch={v:v.slice(0,k),n:n.slice(0,k),indices:mesh.I};
    return true;
  }};m.capturePet.eyelids=true;
  mod.PET3DM.put(m,p,0,0,0,0,H.height(p));
  if(!batch)throw Error('角色网格缺失 '+p.d.species);
  const {v,n}=batch;
  let x0=Infinity,y0=Infinity,z0=Infinity,x1=-Infinity,y1=-Infinity,z1=-Infinity;
  for(let j=0;j<v.length;j+=3){
    if(!Number.isFinite(n[j]+n[j+1]+n[j+2]))throw Error('非有限法线');
    const x=v[j],y=v[j+1],z=v[j+2]/K;
    if(x<x0)x0=x;if(x>x1)x1=x;
    if(y<y0)y0=y;if(y>y1)y1=y;
    if(z<z0)z0=z;if(z>z1)z1=z;
  }
  if(![x0,x1,y0,y1,z0,z1].every(Number.isFinite))throw Error('非有限坐标');
  return {...batch,box:[x0,x1,y0,y1,z0,z1],reply:{...ctx.inspectReply}};
}
function gap(a,b){let span=0;for(let i=0;i<a.length;i++)span=Math.max(span,Math.abs(a[i]-b[i]));return span;}
function exact(id,key,a,b){
  if(a.v.length!==b.v.length||gap(a.v,b.v)>1e-6||gap(a.n,b.n)>1e-6)bad(id,key,[a.v.length,b.v.length,gap(a.v,b.v)]);
}
function initial(id,slope=0){
  const p=pet(id);
  Object.assign(p,{t:2.153,anim:'idle',action:'petted',ip:{u:0,v:0,z:0,lv:1},_3dYaw:0,petting:0,
    blinking:-1,groundAt:(x,y)=>slope*(.71*x+.205*y)});
  return p;
}
function measure(id){
  const row={id,peak:0,frame:0,boxChange:0,nearest:1e6,loss:0,head:0,angle:0,recontact:0,lockPeak:0};
  const eye={u:2.419,v:2.08,z:0,lv:1};
  const sample=(actor,t)=>{actor.t=2.153+t/60;totals.samples++;return draw(P,actor);};
  const start=initial(id);
  if(ref)for(const [anim,wild] of [['idle',true],['walk',true],['run',true],['idle',false],['sleep',false]]){
    const p={...start,anim,iw:{d:.382},wild,watch:true,action:'look'};
    for(const t of [1.68,7.649]){
      p.t=t;exact(id,'旧版'+anim,draw(P,p),draw(ref.P,p));totals.compareOld++;
    }
  }
  const before=JSON.stringify(start);
  P.PET3DM.respond(start,eye,()=>false);
  assert.equal(JSON.stringify(start),before,'伙伴状态被写入');
  let prev;
  for(let i=0;i<=49;i++){
    const live=sample(start,i),copy=sample({...start},i),angle=live.reply.turn||0;
    if(!i||i>=47)exact(id,'首尾帧'+i,live,copy);
    if(live.reply.focus>.25)row.head++;
    if(angle>row.angle)row.angle=angle;
    if(prev)row.frame=Math.max(row.frame,gap(prev.box,live.box));
    row.boxChange=Math.max(row.boxChange,gap(copy.box,live.box));
    row.nearest=Math.min(row.nearest,live.box[4]);
    row.loss=Math.max(row.loss,Math.abs(copy.box[4]-live.box[4]));
    // 比较语义相同的网格。眼睑闭合后眼球会换用独立的闭眼拓扑，此时按轮廓与脚底测量。
    if(live.v.length===copy.v.length&&live.indices===copy.indices){
      let delta=0,foot=0,candidates=0;
      for(let j=0;j<live.v.length;j+=3){
        const d=(live.v[j]-copy.v[j])**2+(live.v[j+1]-copy.v[j+1])**2+((live.v[j+2]-copy.v[j+2])/K)**2;
        if(d>delta)delta=d;
        if(copy.v[j+2]<=copy.box[4]*K+.027){
          candidates++;
          foot=Math.max(foot,d);
        }
      }
      totals.supports+=candidates;
      row.foot=Math.max(row.foot||0,Math.sqrt(foot));
      row.peak=Math.max(row.peak,Math.sqrt(delta));
      totals.links++;
    }
    prev=live;totals.stars+=live.v.length/3;

  }
  // 不允许通过睡觉、奔跑、抱起、出门或碰墙强制接续回应。墙边可眨眼，头身不新增伸展。
  for(const extra of [{sleeping:true},{airborne:true},{held:true},{anim:'walk'},{anim:'run'},{isleSpot:{u:1,v:2}},
      {wild:true},{action:'hungry'}]){
    const p={...initial(id),...extra};P.PET3DM.respond(p,eye,()=>false);
    exact(id,'打断'+JSON.stringify(extra),sample(p,8),sample({...p},8));totals.locked++;
  }
  const wall=initial(id);P.PET3DM.respond(wall,eye,()=>true);
  for(const i of [4,10,17,26,38]){
    const f=sample(wall,i);row.lockPeak=Math.max(row.lockPeak,f.reply.focus||0,f.reply.tail||0);
    if(i===17&&f.reply.blink<.5)bad(id,'贴墙无回应',i);
    if(f.reply.focus||f.reply.tail)bad(id,'低梁仍伸头',f.reply);totals.locked++;
  }
  const neighbor={...initial('yak'),ip:{u:H.restSize(start).nose*.775,v:0,z:0,lv:1}};
  P.G.pets=[neighbor];
  const close=initial(id);P.PET3DM.respond(close,eye,()=>false);
  if(sample(close,13).reply.focus)bad(id,'同伴已靠近鼻尖，仍伸头',id);
  P.G.pets=[];
  const incline=initial(id,.186);P.PET3DM.respond(incline,eye,()=>false);
  for(const i of [5,11,17,26,39,47]){
    const f=sample(incline,i),g=sample({...incline},i);
    row.loss=Math.max(row.loss,Math.abs(f.box[4]-g.box[4]));totals.slope++;
  }
  const again=initial(id);P.PET3DM.respond(again,eye,()=>false);
  for(let i=0;i<56;i++){
    if(![4,16,26,33,47].includes(i))continue;
    const a=sample(again,i);P.PET3DM.respond(again,{...eye,v:-2.08},()=>false);
    const b=sample(again,i);exact(id,'连点'+i,a,b);
    row.recontact=Math.max(row.recontact,gap(a.box,b.box));
  }
  if(row.head<10||row.peak<.00124)bad(id,'没有足够的实际动作',row);
  if(row.frame>.095)bad(id,'轮廓突跳',row.frame);
  if(row.foot>.014)bad(id,'触地脚趾位移',row.foot);
  if(row.loss>.0045)bad(id,'落地漂移',row.loss);
  records.push(row);global.gc?.();
}
for(const id of all){
  measure(id);
  if(process.memoryUsage().rss>505*1048576)throw Error('主动停止以避免高内存');
}
const report={records,totals,failures};fs.writeFileSync(path.join(target,'response.json'),JSON.stringify(report,null,2));
console.log(JSON.stringify({...totals,ids:records.length,failures:failures.length,extremes:['peak','frame','loss','foot','recontact'].map(
  key=>[key,...records.map(r=>[r.id,r[key]]).sort((a,b)=>b[1]-a[1])[0]])}));
for(const f of failures.slice(0,8))console.log(f.id,f.mode,JSON.stringify(f.value));
if(!process.argv.includes('--report'))assert(!failures.length,'原形伙伴回应检查未过');
