// node scripts/test-dew-scoop.cjs [cat,chick,brownbear|all] [输出目录] [--dense]。一只竹舀，干、浅、满缸的手指、缸沿、入水、落点、唇部和镜头。
'use strict';require('node:os').setPriority(16);
const assert=require('node:assert/strict'),path=require('node:path');
const {overlap}=require('./surface-contact.cjs');
const {P,A,make,load,pet,draw,pair,project}=require('./inspect-traveler.cjs')();load('fort_city');load('botany');load('ravine');load('dewHouse');
const H=P.DEW_HOUSE,K=2.83/1.155,T=P.TRAVEL_KIT,E=P.EQUIPMENT;
const armLength=(a,b)=>Math.hypot(...a.map((t,i)=>t-b[i]));
const gap=(a,b)=>Math.hypot(...a.map((t,i)=>(t-b[i])*(i===2?1:K)));
const actors=new Map();

function run(id,state,time,fill=.125){
  if(!actors.has(id))actors.set(id,pet(id));
  const p=actors.get(id),s=T.dewStand(p,'jar'),{u,v,yaw,pitch}=s;
  const t=time+(state==='drawDew'?0:state==='finish'?4.792:3.462);
  const amount=+(state!=='finish'&&(state!=='sip'||time<.69));
  const hearth={kind:'drink',state,t,time,yaw,pitch,amount,liquid:amount,dew:true,fill,contact:!amount,pr:{id:452,dew:true,target:H.targets.jar}};
  const fp={p,q:{u,v,z:-17.75,lv:0},keys:new Set(),yaw,pitch,hearth};
  const a=make(fp,{t:700+t},{snap:true});
  return {a,fp,s,f:a.frame,o:hearth.ladle};
}
const fs=require('fs'),vm=require('vm');const context={window:{PP:P},performance,console};vm.createContext(context);
const G=P.g3,R=P.RAVINE,m=new G.Mesh();H.build(m,{});
const engine=fs.readFileSync(path.join(__dirname,'../renderer/js/island.js'),'utf8');
const pre=engine.match(/  const VX = [^\n]+/)[0]+'\n'+engine.match(/  const BODYC = [^\n]+/)[0];
const phys=vm.runInContext('(()=>{const g3=window.PP.g3;'+pre+'\n'+engine.slice(engine.indexOf('  function voxStart('),engine.indexOf('  function voxStep('))+
    engine.slice(engine.indexOf('  function hitsVolume('),engine.indexOf('  function clearColumns('))+';return {voxStart,fillVox,hitsVolume,BODYC,VX,VZ,MAT_SKIP}})()',context);
const B=phys.voxStart(m,'home');phys.fillVox(B,null);
const blocked=(x,y)=>phys.hitsVolume(B.V,x,y,-17.75,.08,7.8,phys.BODYC);

const [names='cat,chick,brownbear',out]=process.argv.slice(2).filter(x=>!x.startsWith('--'));
const full=process.argv.includes('--dense'),species=names==='all'?Object.keys(P.SPECIES):names.split(',');
const report={species:species.length,full,frames:0,paired:0,contacts:0,hand:0,lip:0,bottom:1e3,wall:1e3,checks:0,wet:0,bounds:{},issues:[]};
function remember(key,label,value,test){
  if(!Number.isFinite(value)||!test)report.issues.push({key,label,value});
}
function packet(mesh,id,origin){
  const p=[];
  for(let i=0;i<mesh.p.length;i+=9){
    if(Math.floor(mesh.m[i/3]/32)!==id)continue;
    if(Math.max(mesh.p[i+1],mesh.p[i+4],mesh.p[i+7])<origin[1]-.389||
      Math.min(mesh.p[i+1],mesh.p[i+4],mesh.p[i+7])>origin[1]+.506)continue;
    for(let j=0;j<9;j++)p.push(mesh.p[i+j]);
  }
  return {p,t:{I:Array.from({length:p.length/3},(_,j)=>j)}};
}
const solid=packet(m,452,H.surface({fill:.5})),pack=(p)=>({p,t:{I:Array.from({length:p.length/3},(_,j)=>j)}});
function capture(a,o,fill){
 const d=new G.Mesh();let last=-1;
 const pk=d.pk.bind(d);d.pk=id=>{if(id===452)last=d.p.length;return pk(id)};
 H.dyn(d,{eye:a.eyeWorld,dewUse:{key:'jar',ladle:o},t:a.time},{action:'away',fill,seedlings:.59});
 assert(last>=0);
 const p=[];for(let i=last;i<d.p.length;i+=9)if(Math.floor(d.m[i/3]/32)===452)p.push(...d.p.slice(i,i+9));
 return pack(p);
}
const checks=(state,n)=>{
  const phases=state==='drawDew'?[.002,.181,.325,.51,.676,.745,.87,1.081,1.247,1.34,1.46,1.611,1.796,1.96,2.045,2.233,2.467,2.823,2.949,3.136,3.381]:
    state==='sip'?[.062,.298,.418,.537,.689,.735,.891,1.007,1.216]:[.032,.223,.332,.443,.619,.786,.898,.986,1.126,1.24];
  if(full)for(let t=.002;t<n;t+=.047)phases.push(+t.toFixed(4));
  return [...new Set(phases)].sort((a,b)=>a-b);
};
const nearPalm=name=>/^(finger[LR][0-9]+|paw[LR]|thumb[LR])$/.test(name);
const shore=H.surface({fill:.5}),rimZ=R.home.z+3.532;
assert(solid.p.length>900,'未取得固定缸体');
for(const id of species){
 const worn=report.contacts;
 const s=T.dewStand(pet(id),'jar');
 assert(!blocked(s.u,s.v),'站位在家具内 '+id);
 for(const [state,n] of [['drawDew',3.462],['sip',1.33],['finish',1.24]])for(const t of checks(state,n)){
  const fill=.125,{a,f,o}=run(id,state,t,fill),label=id+'/'+state+'/'+t;
  report.frames++;
  assert(o&&a.ladle===o&&a.objects.length===0&&!a.lines.length,label+' 竹舀重复或缺失');
  const err=gap(E.world(f,f.fore[1]),o.knot);
  if(o.grip>.9999){
    report.hand=Math.max(report.hand,err);
    remember('掌心离开把手',label,err,err<.016);
  }
  if(state==='sip'&&t>=.679&&t<=.812){
    const lip=gap(o.rim,a.mouthWorld);
    report.lip=Math.max(report.lip,lip);
    remember('杯口没有碰到嘴',label,lip,lip<.018);
  }
  if(o.drop===1){
    const plane=H.surface({fill});
    remember('没有探到水面',label,plane[2]-o.center[2],plane[2]>o.center[2]&&o.wave>.4);
  }
  if(state==='drawDew'&&t<=1.91||state==='finish'){
    remember('空勺出现水',label,o.held,o.held===0);
  }
  if(state==='drawDew'&&t>2.644||state==='sip'&&t<.68){
    remember('舀起时没有一杯',label,o.held,o.held>.99&&o.reserved>.99);
  }
  if(state==='drawDew'&&t>1.34&&t<2.951){
    const rr=Math.hypot(o.center[0]-shore[0],o.center[1]-shore[1])+H.scoopSize.radius/K;
    report.wall=Math.min(report.wall,H.jarInnerRadius-rr);
    remember('越出缸壁',label,rr,rr<H.jarInnerRadius);
    for(const fill of [1/16,1/2,1]){
      const {o:q}=run(id,state,t,fill),z=q.center[2]-H.scoopSize.depth-(R.home.z+.391);
      report.bottom=Math.min(report.bottom,z);report.wet++;
      remember('撞缸底',label,z,z>.001);
      if(q.drop===1)remember('吊绳不随水位',label,q.center[2],gap(q.center,H.opening({fill}))<.032);
    }
  }
  const dense=process.argv.includes('--surface');
  const dual=state==='sip'?t===.735:state==='finish'?t===.986:t===2.045;
  const sample=dual||dense;
  if(!sample)continue;
  const body=dual?pair(a):draw(a,false);
  if(dual)report.paired++;
  const cup=capture(a,o,fill);
  assert(cup.p.length>2000&&cup.p.every(Number.isFinite),label+' 动态舀未提交');
  const [hw,held]=overlap(body.cloth,[solid,cup]);
  const [face,lip]=overlap(body.head,[solid,cup]);
  const wet=overlap(cup,[solid])[0];
  report.checks++;
  const rod=Object.keys(held).filter(n=>!nearPalm(n));
  if(Object.keys(hw).length||Object.keys(face).length||rod.length)report.issues.push({key:'衣物或头部穿入硬件',label,hw,face,rod});
  const hook=state==='drawDew'&&t<.465||state==='finish'&&t>.87;
  if(!hook&&Object.keys(wet).length)report.issues.push({key:'竹舀穿入缸壁',label,wet});
  if(Object.keys(lip).length&&!(state==='sip'&&t>.29&&t<1.112))report.issues.push({key:'舀子碰头',label,lip});
  if(Object.keys(held).some(n=>nearPalm(n)&&n.includes('R')))report.contacts++;
 }
 remember('接触面没有触到竹把',id,report.contacts-worn,report.contacts>worn);
}
assert(report.contacts>=species.length,'没有确认每个角色的手指贴合');
if(out){fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'dew-scoop.json'),JSON.stringify(report,null,2));}
console.log(JSON.stringify({...report,issues:report.issues.length}));
if(report.issues.length){console.log(report.issues.slice(0,4));process.exitCode=1;}
