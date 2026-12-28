// 维洛拉港实机行走。走真实地图目标和 fpTick，禁用帧绘制防干扰。只读隔离页面。
// node scripts/test-wharf-footing.cjs [证据目录] [30,60] [--full] [--winter] [--lead=cat] [--people]
'use strict';
const {runPlaytest}=require('./playtest-browser.cjs'),assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs');
const [directory='',rates='30']=process.argv.slice(2);
const out=directory&&path.resolve(directory);
if(out)fs.mkdirSync(out,{recursive:true});
const full=process.argv.includes('--full'),winter=process.argv.includes('--winter');
const lead=process.argv.find(a=>a.startsWith('--lead='))?.slice(7)||'';
const opts={nativeGPU:false,viewport:{width:864,height:540},
 async setup(page){
  page.setDefaultTimeout(180000);
  await page.addInitScript(winter=>{
    window.requestAnimationFrame=()=>0;
    const D=Date,t=D.now(),zero=+new D(2026,winter?0:6,18,11,36);
    window.Date=class extends D{
      constructor(...a){super(...(a.length?a:[zero+D.now()-t]));}
      static now(){return zero+D.now()-t;}
    };
    let seed=2072;Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  },winter);
 }};
async function run(page){
 const people=process.argv.includes('--people');
 const stops=await page.evaluate(({lead,people})=>{
   const P=PP,I=P.isle,D=I.fpDebug,C=P.COVE,U=P.METRO3D;
   if(!P.g3.init())throw Error('缺少 WebGL2');
   Object.assign(P.G.save.settings,{sound:false,quiet:true,fpKeysHide:true,fpFull:true,fpHands:true,fpMouse:false,fpDist:0,isleBg:true,fpQ:'fine',islePix:false});
   if(lead){
     const info=P.SPECIES[lead];
     if(!info)throw Error('未知物种 '+lead);
     const p=P.Pet.create(lead,info.coats[0],'海潮');
     Object.assign(p.d,{id:'qa-harbour-'+lead,wild:false,ownHome:'castle'});
     P.addPet(p);P.menuRun('pet:'+p.d.id+':main');
   }
   P.setView('isle');I.sync();I.fpStart();I.travel('metro');
   const f=I.fpState();D.rebuild();
   if(lead&&f.p?.d?.species!==lead)throw Error('主角未生效 '+lead);
   f.keys.clear();f.auto=null;f.mx=f.my=null;
   for(let j=0;j<18;j++)D.tick(1/30);
   const sites=[{id:'gate',u:24,v:46,stand:[24,43.5]},...U.sites,...P.QUARTER.all,...P.TOWNLIFE.quays,U.find(7420),U.find(7421),...C.spots.map(s=>({...s,stand:[s.u,s.v]}))];
   if(people){
     const L=P.TOWNLIFE;
     L.show(new P.g3.Mesh(),'metro',{t:26.041,player:f.q});
     const active=L.visible('metro').filter(s=>!s.walking);
     if(!active.length)throw Error('没有在岗住户');
     for(const p of active){
       const s=L.find(p.pk);
       sites.push({...s,id:'person-'+s.id,personId:s.id});
     }
   }
   const r=x=>+x.toFixed(3),xyz=q=>[r(q.u),r(q.v),r(q.z)];
   window.walkFeet=(a,b,rate)=>{
     const goal=i=>sites[i].personId?P.TOWNLIFE.find(sites[i].pk):sites[i];
     const s=goal(b),[u,v]=U.footPlace(goal(a),f),[x,y]=U.footPlace(s,f),z=D.surf(u,v,C.walkZ(u,v)+1.13).z;
     if(!Number.isFinite(x+y+u+v+z))throw Error('地图导向没有有效站位 '+s.id);
     Object.assign(f,{safe:null,auto:null,mapGoal:null,air:false,swim:false,crouch:false,pose:null,vz:0,through:null,lastP:null,stuckT:0,fade:0});
     Object.assign(f.q,{u,v,z,lv:1});f.keys.clear();D.walkAddress(s);
     const l={from:sites[a].id,to:sites[b].id,rate,feet:0,air:0,hit:0,swim:0,issue:[],drop:0,rise:0};
     let oldZ=z,last=xyz(f.q),prevBad='';
     while((f.auto||f.mapGoal)&&l.feet<rate*100+200){
       D.tick(1/rate);l.feet++;
       const q=f.q,hit=D.bodyHits(q.u,q.v,q.z+.096,7.68);
       l.air+=+!!f.air;l.swim+=+!!f.swim;l.hit+=+hit;
       l.drop=Math.max(l.drop,oldZ-q.z);l.rise=Math.max(l.rise,q.z-oldZ);
       const bad=hit?'hit':f.air?'air':f.swim?'swim':q.lv!==1?'level':f.fade?'fade':'';
       if(bad&&bad!==prevBad&&l.issue.length<14){
          l.issue.push({n:l.feet,bad,last,q:xyz(q),ground:r(D.surf(q.u,q.v,q.z+1).z),mesh:r(C.walkZ(q.u,q.v)),towards:f.auto?.pts?.slice(Math.max(0,f.auto.i-1),f.auto.i+1)});
       }
       prevBad=bad;last=xyz(q);oldZ=q.z;
       if(f.swim||f.fade)break;
     }
     l.end=xyz(f.q);l.goal=[r(x),r(y)];l.distance=r(Math.hypot(f.q.u-x,f.q.v-y));
     if(l.distance>.62||f.air||f.swim||f.auto||f.mapGoal)l.issue.push({bad:'goal',q:l.end,delta:l.distance});
     return l;
   };
   return sites.map(s=>s.id);
 },{lead,people});
 const results=[];
 const report={winter,full,lead,people,stops:stops.length,walks:0,feet:0,air:0,hit:0,swim:0,failed:0,drop:0,rise:0};
 try{
   assert(new Set(stops).size===stops.length);
   for(const rate of rates.split(',').map(Number)){
    assert(rate>=10&&rate<=240);
    for(let a=0;a<stops.length;a++){
     const legs=await page.evaluate(({a,n,rate,full})=>{
       const r=[];
       for(let b=0;b<n;b++)if(a!==b&&(a===0||b===0||full))r.push(window.walkFeet(a,b,rate));
       return r;
     },{a,n:stops.length,rate,full});
     for(const l of legs){
       results.push(l);report.walks++;
       for(const k of ['feet','air','swim','hit'])report[k]+=l[k];
       for(const k of ['drop','rise'])report[k]=Math.max(l[k],report[k]);
       if(l.issue.length){
         if(report.failed<4)console.log(l.from,l.to,rate,JSON.stringify(l.issue[0]));
         report.failed++;
       }
     }
    }
   }
   console.log(JSON.stringify(report));assert.equal(report.failed,0,'路径失足或未抵达');
   return report;
 }finally{
   if(out)fs.writeFileSync(path.join(out,'feet.json'),JSON.stringify({report,results},null,2));
 }
}
runPlaytest(run,opts).catch(e=>{console.error(e);process.exitCode=1;});
