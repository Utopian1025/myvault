// node scripts/test-dew-grip.cjs [cat,chick,brownbear|all] [输出目录] [--dense]。按正式手臂、衣物、工具、屋舍和体素重放。
'use strict';require('node:os').setPriority(16);
const assert=require('node:assert/strict'),path=require('node:path');
const {overlap,propBatches}=require('./surface-contact.cjs');
const {P,A,step,load,pet,draw,pair}=require('./inspect-traveler.cjs')();load('fort_city');load('botany');load('ravine');load('dewHouse');
const H=P.DEW_HOUSE,K=2.83/1.155,T=P.TRAVEL_KIT,E=P.EQUIPMENT;
const armLength=(a,b)=>Math.hypot(...a.map((t,i)=>t-b[i]));
const gap=(a,b)=>Math.hypot(...a.map((t,i)=>(t-b[i])*(i===2?1:K)));
const actors=new Map();
function run(id,key,p,u,v,yaw=-Math.PI/2,z=-18){
  const net=key==='net',target=net?H.crank(0,null,{key,p}):H.targets.bedside,work={k:'dew',key,verb:net?'wring':'water',tool:net?'use':'water',target,hit:p>=.59,dur:1867,t0:0};
  if(!actors.has(id))actors.set(id,pet(id));
  const pilot={p:actors.get(id),q:{u,v,z,lv:0},keys:new Set(),yaw,pitch:net?-.806:-1.061,work};
  const {a,r}=step(id,work.tool,p*1.867,p,pilot,{snap:true,pose:{action:work.verb}});
  const f=a.frame,hand=r.paws[1],local=E.local(f,target);
  const actual=gap(hand,target),dist=armLength(local,f.shoulders[1]),fore=E.world(f,f.shoulders[1]);
  return {s:f.rig.style.scale,h:f.height,radius:f.reach[1],actual,dist,fore,hand,target,a,r};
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
const report={species:species.length,full,frames:0,net:0,drops:0,pairs:0,onSoil:0,cuffs:0,highest:0,furthest:0,low:1e4,lines:0,contacts:[],issues:[]};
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
for(const id of species)for(const key of ['net','bedside']){
 const net=key==='net',s=T.dewStand(pet(id),key),area=H.targets[key];
 assert(!blocked(s.u,s.v),'器具实际位置阻挡站位 '+id+' '+key);
 const pk=net?451:453,map=packet(m,pk,area);
 assert(map.p.length>0,'无物件 '+key);
 const numbers=full?Array.from({length:41},(_,i)=>.141+i*.0162):[.157,.241,.33,.41,.48,.536,.591,.644,.718,.78];
 for(const p of numbers){
   report.frames++;
   const label=id+'/'+key+'/'+p.toFixed(3);
   const {a,r,target,actual}=run(id,key,p,s.u,s.v,s.yaw);
   assert(r.eye.every(Number.isFinite));const f=a.frame;
   if(net){
     report.net++;report.highest=Math.max(report.highest,actual);
     report.lines+=a.lines.length;
     remember('销心偏差',label,actual,actual<.069);
     remember('行程中临时延伸',label,a.lines.length,!a.lines.length);
   }else{
     const can=a.objects.find(o=>o.key==='can');assert(can);
     remember('握柄偏差',label,gap(E.world(f,can.at),r.paws[1]),gap(E.world(f,can.at),r.paws[1])<.0001);
     const drops=a.objects.filter(o=>o.key==='drop');
     const head=T.pt(can.transform,T.nozzle).map((v,i)=>v-can.transform.p[i]);
     const lip=E.world(f,E.plus(can.at,E.times([head[2],head[0],head[1]],can.scale)));
     for(const drop of drops){
       const [x,y,z]=E.world(f,drop.at);report.drops++;
       const range=Math.abs(y-target[1]);
       report.furthest=Math.max(report.furthest,range);
       report.low=Math.min(report.low,lip[2]-target[2]);
       remember('水滴偏离土面',label,range,range<.346&&Math.abs(x-target[0])<.442);
       remember('水线离开喷口',label,z-lip[2],z<=lip[2]+.00001&&z>target[2]-.20301);
       // 1.413 是目标的识别高度，盆土顶 1.220。雨滴自身还占一段截面。
       if(z<=target[2]-.193+.073*drop.scale){
         report.onSoil++;
         remember('水落在箱外',label,range,range<=.351&&Math.abs(x-target[0])<=.6);
       }
     }
   }
   if(!net&&p<.438)assert(!a.objects.some(o=>o.key==='drop'),'尚未润湿就有水滴');
   if(full?Math.round((p-.141)/.0162)%4!==0:![.241,.41,.591,.644].includes(p))continue;
   const same=full?Math.abs(p-.53)<.0082:p===.591;
   const body=same?pair(a):draw(a,false,false);
   if(same)report.pairs++;
   const d=new G.Mesh();H.dyn(d,{eye:r.eye,dewUse:{key,p},t:p*1.867},{action:'away',fill:.5,seedlings:.59});
   const shift=packet(d,pk,area);
   const parts=[body.cloth,body.head];
   if(!net)parts.push(propBatches(a,body)[0]);
   for(const [i,part] of parts.entries()){
     const hits=overlap(part,[map,shift]);
     const hand=Object.keys(hits[1]);
     const nearPalm=name=>/^(fingerR[0-9]+|pawR|thumbR)$/.test(name);
     if(net&&i===0)remember('手指没有实际贴住木销',label,hand.length,hand.some(nearPalm));
     const hard=Object.keys(hits[0]).length+hand.filter(name=>!net||i!==0||!nearPalm(name)).length;
     if(hard)report.issues.push({key:'穿入实体',label,body:['cloth','head','can'][i],hits});
     if(hits.some(x=>x.sleeveR))report.cuffs++;
     if(hits.some(x=>Object.keys(x).length))report.contacts.push({label,part:['cloth','head','can'][i],hits});
   }
 }
}
assert(report.onSoil>=species.length,'没有液滴抵达土面');
if(out){fs.mkdirSync(out,{recursive:true});fs.writeFileSync(path.join(out,'dew-grip.json'),JSON.stringify(report,null,2));}
console.log(JSON.stringify({...report,issues:report.issues.length,contacts:report.contacts.length}));
console.log(JSON.stringify([report.issues.slice(0,4),report.contacts.slice(0,8)]));
if(report.issues.length)process.exitCode=1;
