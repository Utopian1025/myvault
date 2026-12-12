// 隔离浏览器内，所有物种同时入堡。用游戏网格、坐标和移动入口，复查换角后是否重叠。
'use strict';
const {runPlaytest}=require('./playtest-browser.cjs');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const out=path.resolve(process.argv[2]||'../Desktopia-evidence/pet-space');
const quantity=+(process.argv[3]||45),gpu=process.argv[4]==='full';
fs.mkdirSync(out,{recursive:true});
async function play(page){
  const results=await page.evaluate(({quantity,gpu})=>{
    const I=PP.isle,P=PP.HOME_PETS,D=I.fpDebug,G=PP.G,S=G.save.settings;
    const available=Object.keys(PP.SPECIES),order=[...new Set(['cat','deer','parrot','turtle','crab','albatross','octopus','penguin','dog','sheep',...available])];
    for(const id of order.slice(1,quantity)){
      const p=PP.Pet.create(id,PP.SPECIES[id].coats[0],id,{shiny:false});
      p.d.id='qa-'+id;p.d.wild=false;p.d.ownHome='castle';PP.addPet(p);
    }
    Object.assign(S,{fpKeysHide:true,fpFull:true,fpHands:true,fpMouse:false,fpFov:78,fpDist:0,isleBg:true,fpQ:'fine',islePix:false});
    if(gpu&&!PP.g3.init())throw Error('WebGL');
    const env=PP.env.get();PP.env.get=()=>({...env,time:{...env.time,phase:'day'},fx:{}});
    const start=performance.now();
    PP.setView('isle');PP.syncPets();I.sync();
    const ms=performance.now()-start,herd=G.pets,initial=herd.map(p=>({sp:p.d.species,r:P.radius(p),...p.ip}));
    const issues=[],checks=[],centers=()=>{
      for(const p of herd){
        const q=p.ip,sp=p.d.species;
        if(!q||!D.petCell(q.u,q.v,q.lv))issues.push('在障碍中 '+sp);
        if(q&&D.nearPassage(q.u,q.v,q.lv))issues.push('堵门 '+sp);
      }
    };
    function measure(){
      let min=Infinity,hits=0,pairs=0,pair=[];
      for(let i=0;i<herd.length;i++)for(let j=0;j<i;j++){
        const p=herd[i],o=herd[j],a=p.ip,b=o.ip;
        if(!a||!b||a.lv!==b.lv||Math.abs(a.z-b.z)>2.5)continue;
        const gap=Math.hypot(a.u-b.u,a.v-b.v)-P.radius(p)-P.radius(o);
        pairs++;if(gap<-.015)hits++;
        if(gap<min){min=gap;pair=[p.d.species,o.d.species];}
      }
      return {min,pair,hits,pairs};
    }
    centers();const first=measure();checks.push(first);
    if(first.hits>0)issues.push('开局重叠 '+first.hits);
    if(herd.length!==quantity)issues.push('角色数 '+herd.length);
    const heights=Object.keys(P.sizes);
    const unknown=available.filter(id=>!heights.includes(id));
    window.nursery={P,I,D,herd,G,measure,checks,issues,S};
    return {initial,ms,unknown,quantity,first,issues};
  },{quantity,gpu});
  fs.writeFileSync(path.join(out,'entry.json'),JSON.stringify(results,null,2));
  assert.deepEqual(results.issues,[]);
  assert.deepEqual(results.unknown,[]);
  const drift=await page.evaluate(()=>{
    const {P,I,D,herd,measure,checks,issues}=nursery;
    const start=herd.map(p=>({...p.ip}));let moved=0,beats=0,worst=Infinity,close=[],hits=0,fast=0;
    // 互换落脚处，检验交会让行。记录实际单步距离和碰撞，避免只读预定终点。
    for(let i=0;i<herd.length;i+=2){
      const a=herd[i],b=herd[i+1];if(!b||a.ip.lv!==b.ip.lv)continue;
      D.walkPlan(a,b.ip.u,b.ip.v,b.ip.lv,false);D.walkPlan(b,a.ip.u,a.ip.v,a.ip.lv,false);
    }
    let active=0;
    for(let tick=0;tick<3600;tick++){
      active=0;
      for(const p of herd){
        if(!p.iw)continue;
        active++;
        const a={...p.ip};I.step(p,1/30);
        const d=Math.hypot(p.ip.u-a.u,p.ip.v-a.v);
        moved+=d;fast=Math.max(fast,d*30);
        if(!D.petCell(p.ip.u,p.ip.v,p.ip.lv))issues.push('走进障碍 '+p.d.species+' #'+tick);
      }
      const c=measure();beats+=c.pairs;hits+=c.hits;
      if(c.min<worst){worst=c.min;close=[...c.pair,tick];}
      if(!active)break;
    }
    return {moved,beats,hits,minGap:worst,close,active,stuck:herd.filter(p=>p.iw).map(p=>p.d.species),fast,issues:issues.slice(0,6)};
  });
  fs.writeFileSync(path.join(out,'drift.json'),JSON.stringify(drift,null,2));
  if(drift.moved<=0||drift.active||drift.fast>3.3||drift.hits||drift.issues.length)throw Error(JSON.stringify(drift));
  return {first:results.first,ms:results.ms,drift};
}
runPlaytest(play,{nativeGPU:!!gpu,viewport:{width:940,height:640},async setup(p){
 p.setDefaultTimeout(120000);
 await p.addInitScript(()=>{window.requestAnimationFrame=()=>0;let seed=272996;Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);});
}}).catch(e=>{console.error(e);process.exitCode=1;});
