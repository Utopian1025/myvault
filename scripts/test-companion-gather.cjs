// node scripts/test-companion-gather.cjs OUT [--report]
// 45 只同场。让已确定朝向的伙伴交换落脚处、同时靠近一个目标和离开，持续记实际中心距离和转身。
// 与 test-home-pets.cjs 的纯步行检查分开。沿正式 step 与行走规划计时，这里不做帧率判断。
'use strict';
const {runPlaytest}=require('./playtest-browser.cjs');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const out=process.argv[2];assert(out);fs.mkdirSync(out,{recursive:true});
const options={nativeGPU:true,viewport:{width:940,height:640},async setup(page){
  page.setDefaultTimeout(120000);
  await page.addInitScript(()=>{
    window.requestAnimationFrame=()=>0;let seed=272996;
    Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  });
}};
runPlaytest(async page=>{
  const result=await page.evaluate(()=>{
    const I=PP.isle,H=PP.HOME_PETS,D=I.fpDebug,G=PP.G;
    const order=[...new Set(['cat','deer','parrot','turtle','crab','albatross','octopus','penguin','dog','sheep',...Object.keys(PP.SPECIES)])];
    for(const id of order.slice(1)){
      const p=PP.Pet.create(id,PP.SPECIES[id].coats[0],id,{shiny:false});
      p.d.id='qa-'+id;p.d.wild=false;p.d.ownHome='castle';PP.addPet(p);
    }
    Object.assign(G.save.settings,{pet3d:true,quiet:true,sound:false});
    if(!PP.g3.init())throw Error('上下文未就绪');
    const env=PP.env.get();PP.env.get=()=>({...env,time:{...env.time,phase:'day'},fx:{}});
    PP.setView('isle');PP.syncPets();I.sync();
    const a=G.pets,home=a.map(p=>({...p.ip})),gap=(x,y)=>Math.hypot(x.u-y.u,x.v-y.v);
    for(const p of a){
      p._3dPrev=[p.ip.u,p.ip.v];
      p._3dYaw=H.initialFacing(p,p.ip,p.facing<0?Math.PI*.5:-Math.PI*.5,a,null,D.petCell);
    }
    const headings=a.map(p=>p._3dYaw);
    const phases=[];
    const execute=(kind,plans)=>{
      const m={kind,pairs:0,near:0,collisions:0,lowest:Infinity,unwalkable:0,turns:0,pivots:0,angle:0,
        fast:0,reverse:0,slip:0,moved:0,last:null,ticks:0,jobs:[]};
      for(const [i,t] of plans){
        const p=a[i],q=p.ip;
        if(!t||t.lv!==q.lv||!D.walkPlan(p,t.u,t.v,t.lv,false)||!p.iw)continue;
        m.jobs.push({i,sp:p.d.species,x:q.u,y:q.v,tx:t.u,ty:t.v,left:gap(q,t),turn:0,travel:0});
      }
      for(let frame=0;frame<3600;frame++){
        let pending=0;
        for(const job of m.jobs){
          const p=a[job.i],w=p.iw;
          if(!w)continue;
          const q=p.ip,x=q.u,y=q.v,prev=p._3dYaw;
          I.step(p,1/30);
          const d=Math.hypot(q.u-x,q.v-y),delta=Math.abs(p._3dYaw-prev);
          if(delta>1e-4){m.turns++;job.turn+=delta;if(d<.00001)m.pivots++;}
          m.angle=Math.max(m.angle,delta*30);
          m.fast=Math.max(m.fast,d*30);m.moved+=d;job.travel+=d;
          if(!D.petCell(q.u,q.v,q.lv))m.unwalkable++;
          if(d>.0001&&w.aim){
            const v=Math.atan2(q.v-y,q.u-x)-p._3dYaw;
            const slip=Math.abs(Math.atan2(Math.sin(v),Math.cos(v)));
            if(slip>1.571)m.reverse++;
            if(slip>m.slip){m.slip=slip;m.last=[job.sp,x,y,q.u,q.v,frame];}
          }
          pending++;
        }
        if(!pending)break;
        m.ticks++;
        for(let i=0;i<a.length;i++)for(let j=0;j<i;j++){
          const p=a[i],q=a[j];
          if(p.ip.lv!==q.ip.lv||Math.abs(p.ip.z-q.ip.z)>2.5)continue;
          const d=gap(p.ip,q.ip)-H.radius(p)-H.radius(q);
          m.lowest=Math.min(m.lowest,d);
          m.pairs++;if(d<-.015)m.collisions++;if(d<.32)m.near++;
        }
      }
      for(const j of m.jobs){
        const p=a[j.i];j.end=gap(p.ip,{u:j.tx,v:j.ty});j.active=!!p.iw;j.retreat=j.end>.12;
      }
      m.frozen=m.jobs.filter(j=>j.active).length;
      m.arrived=m.jobs.filter(j=>!j.retreat).length;
      phases.push(m);
    };
    const pairs=[];
    for(let i=0;i+1<a.length;i+=2)pairs.push([i,home[i+1]],[i+1,home[i]]);
    execute('swap',pairs);
    // 南侧起居厅和露台之间找到可站位置。按实际房间几何挑选一圈观察位。
    const center={u:24,v:40.4,lv:1},slots=[];
    for(let i=0;i<12;i++){
      const v=2*Math.PI*i/12;
      for(const r of [4.92,3.91,5.76,2.84,6.98,7.73]){
        const q={u:center.u+r*Math.cos(v),v:center.v+r*Math.sin(v),lv:1};
        if(!D.petCell(q.u,q.v,q.lv)||D.nearPassage(q.u,q.v,q.lv)||slots.some(a=>gap(a,q)<1.62))continue;
        slots.push(q);break;
      }
    }
    const members=a.map((p,i)=>[i,p]).filter(([,p])=>p.ip.lv===1&&H.radius(p)<.98);
    const toward=[];
    for(const q of slots){
      if(!members.length)break;
      members.sort((a,b)=>gap(a[1].ip,q)-gap(b[1].ip,q));
      const [i]=members.shift();toward.push([i,q]);
    }
    execute('near',toward);
    execute('return',toward.map(([i])=>[i,home[i]]));
    return {headings,count:a.length,groups:new Set(headings.map(a=>Math.round((a+Math.PI*4)*8/Math.PI)%16)).size,phases};
  });
  fs.writeFileSync(path.join(out,'steps.json'),JSON.stringify(result,null,2));
  const stats=result.phases.map(({jobs,...m})=>({...m,n:jobs.length}));
  if(!process.argv.includes('--report')){
    assert(result.count===45&&result.groups>=6);
    for(const m of stats){
      assert(m.n>=4&&m.moved>1&&m.turns>1&&m.pivots>1&&m.pairs>0,'缺少真实会车和回转');
      assert(!m.collisions&&!m.unwalkable&&!m.frozen&&!m.reverse&&m.fast<3.3&&m.angle<7.17&&m.slip<.82,
        '相遇、让行或朝向异常 '+JSON.stringify(m));
    }
  }
  return {groups:result.groups,stats};
},options).catch(e=>{console.error(e);process.exitCode=1;});
