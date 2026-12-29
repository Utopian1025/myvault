// node scripts/test-companion-summon.cjs OUT [--report]
// 隔离的 45 种同场。分别验一键召唤、被叫出的旧伙伴、第一人称换角候选和拥挤时的二次分配。
// 记录正式生成器的第一段目标和实际站位，不卡住、不让多只伙伴从同一点出发。
'use strict';
const {runPlaytest}=require('./playtest-browser.cjs');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const out=process.argv[2];assert(out);fs.mkdirSync(out,{recursive:true});
const options={nativeGPU:true,viewport:{width:940,height:640},async setup(page){
  page.setDefaultTimeout(120000);
  const base=process.argv.find(x=>x.startsWith('--fixture='))?.slice(10);
  if(base){
    assert(process.argv.includes('--report'),'使用历史代码只可记录差异');
    for(const file of ['homePets','island']){
      const body=fs.readFileSync(path.resolve(base,file+'.js'),'utf8');
      await page.route('**/js/'+file+'.js',r=>r.fulfill({body,contentType:'text/javascript'}));
    }
  }
  await page.addInitScript(()=>{
    window.requestAnimationFrame=()=>0;let seed=272996;
    Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  });
}};
runPlaytest(async page=>{
  const result=await page.evaluate(()=>{
    const P=PP,I=P.isle,H=P.HOME_PETS,D=I.fpDebug,G=P.G;
    const order=[...new Set(['cat','deer','parrot','turtle','crab','albatross','octopus','penguin','dog','sheep',...Object.keys(P.SPECIES)])];
    for(const id of order.slice(1)){
      const p=P.Pet.create(id,P.SPECIES[id].coats[0],id,{shiny:false});
      p.d.id='qa-'+id;p.d.wild=false;p.d.ownHome='castle';P.addPet(p);
    }
    Object.assign(G.save.settings,{pet3d:true,quiet:true,sound:false});
    if(!P.g3.init())throw Error('上下文未就绪');
    const env=P.env.get();P.env.get=()=>({...env,time:{...env.time,phase:'day'},fx:{}});
    P.setView('isle');P.syncPets();I.sync();D.rebuild();
    const a=G.pets.slice(),initial=a.map(p=>({...p.ip,sp:p.d.species}));
    const min=(x,y)=>Math.hypot(x.u-y.u,x.v-y.v);
    const phases=[];
    function check(kind,group){
      const at=group.map(p=>({sp:p.d.species,action:p.action,ip:{...p.ip}}));
      const m={kind,n:group.length,at,missing:0,unwalkable:0,overlap:0,lowest:null,first:null,interrupted:0,goals:[],steps:0,arrive:0,frozen:0};
      const jobs=new Set(group),goal=new Map();
      const bounds=(j)=>{
        for(let i=0;i<a.length;i++){
          const p=a[i],q=p.ip;
          if(p.inDoor||!q)continue;
          for(let k=0;k<i;k++){
            const b=a[k],t=b.ip;
            if(b.inDoor||!t||t.lv!==q.lv||Math.abs(t.z-q.z)>2.51)continue;
            const d=min(t,q)-H.radius(p)-H.radius(b);
            m.lowest=m.lowest==null?d:Math.min(d,m.lowest);
            if(d<-.013){m.overlap++;m.first??={j,sp:p.d.species,other:b.d.species,q:{...q},t:{...t}};}
          }
        }
      };
      for(const p of group){
        if(!p.ip){m.missing++;continue;}
        if(!D.petCell(p.ip.u,p.ip.v,p.ip.lv))m.unwalkable++;
        p._3dPrev=[p.ip.u,p.ip.v];p._3dYaw=H.initialFacing(p,p.ip,p.facing<0?Math.PI*.5:-Math.PI*.5,a,null,D.petCell,D.bodyHits);
      }
      bounds(0);
      for(let j=0;j<2600&&jobs.size;j++){
        for(const p of jobs){
          if(!p.gen||!['isleOut','emerge'].includes(p.action)){jobs.delete(p);continue;}
          p.t+=1/30;if(p.iw)I.step(p,1/30);
          p.tickAction(1/30);
          if(p.iw&&!goal.has(p)){
            const t={...p.iw.pts.at(-1),sp:p.d.species};
            m.goals.push(t);goal.set(p,t);
          }
        }
        bounds(j+1);m.steps++;
      }
      for(const [p,t] of goal)if(min(p.ip,t)<.16)m.arrive++;
      m.frozen=jobs.size;
      m.distinct=new Set(m.goals.map(t=>t.u.toFixed(2)+','+t.v.toFixed(2)+','+t.lv)).size;
      m.final=a.map(p=>({...p.ip,sp:p.d.species}));phases.push(m);
    }
    // 所有伙伴回家，再由桌宠的同一召唤入口出现。紧接的第二次召唤不能重排正在走的伙伴。
    for(const p of a){p.interrupt(true);p.inDoor=true;}
    G.save.settings.allAway=true;P.syncPets();
    const hidden=G.pets.length;
    P.toggleAll('summon');const first=a.map(p=>p.gen);P.toggleAll('summon');
    const interrupted=a.filter((p,i)=>p.gen!==first[i]).length;
    check('summon',a);
    // 单只返回与连续唤醒。先从原位退出，与现有住户按真实体型隔开。
    for(const p of a.slice(1,11)){p.inDoor=true;p.interrupt(true);p.run('emerge',P.ACTIONS.emerge);}
    check('door',a.slice(1,11));
    // 通过实际进屋命令离开，校验完成回调只发一次。人为占用其中一只的旧草坪，再把它叫回来。
    // 不直接布置角色相撞，只代入一个曾经有效、现在已有人站的旧落点。
    const room=a.slice(1,7),returned=[],inside=[];
    const enter={n:room.length,steps:0,overlap:0,lowest:null,first:null};
    for(const p of room)P.petEnter(p,()=>{returned.push(p.d.species);inside.push({sp:p.d.species,...p.ip});});
    for(let j=0;j<2066&&room.some(p=>p.gen);j++){
      for(const p of room){
        if(!p.gen||p.action!=='isleIn')continue;
        p.t+=1/30;if(p.iw)I.step(p,1/30);p.tickAction(1/30);
      }
      for(let i=0;i<a.length;i++){
        const p=a[i],q=p.ip;if(!q||p.inDoor)continue;
        for(let k=0;k<i;k++){
          const b=a[k],t=b.ip;
          if(b.inDoor||!t||t.lv!==q.lv||Math.abs(t.z-q.z)>2.51||!room.includes(p)&&!room.includes(b))continue;
          const gap=min(q,t)-H.radius(p)-H.radius(b);
          enter.lowest=enter.lowest==null?gap:Math.min(enter.lowest,gap);
          if(gap<-.013){enter.overlap++;enter.first??={j,sp:p.d.species,other:b.d.species,q:{...q},t:{...t}};}
        }
      }
      enter.steps++;
    }
    const closed=room.filter(p=>p.inDoor).length;
    for(const at of inside){
      at.inPass=P.FORT.PASS.some(d=>{
        if(d.walls||d.lv!==at.lv)return false;
        const [x,y]=P.FORT.toL(d.F,at.u,at.v),[x0,y0,x1,y1]=d.r;
        return x>=x0&&x<=x1&&y>=y0&&y<=y1;
      });
    }
    room[0].ip={...a[17].ip};
    for(const p of room)P.petEmerge(p);
    const old=A=>A.map(p=>[p.ip.u,p.ip.v,p.ip.lv,p.gen]);
    const prev=old(room);
    P.toggleAll('summon');
    const changed=old(room).some((r,i)=>r.some((v,j)=>v!==prev[i][j]));
    check('again',room);
    const pref=a.slice(1).map((p,i)=>{
      const x=a[(i+3)%a.length].ip;
      const q=D.homeSlot(p,x);
      return {sp:p.d.species,request:[x.u,x.v,x.lv],q,free:q&&D.petCell(...q),distance:q&&Math.hypot(q[0]-x.u,q[1]-x.v)};
    });
    return {n:a.length,initial,hidden,interrupted,pref,phases,closed,returned,changed,enter,inside};
  });
  fs.writeFileSync(path.join(out,'return.json'),JSON.stringify(result,null,2));
  const summary=result.phases.map(({at,final,goals,...m})=>m);
  if(!process.argv.includes('--report')){
    assert.equal(result.n,45);assert.equal(result.hidden,0);assert.equal(result.interrupted,0);
    assert(!result.enter.overlap,'进门时身体重合 '+JSON.stringify(result.enter));
    assert.equal(result.closed,6);assert.equal(result.returned.length,result.closed);
    assert(result.inside.every(row=>row.inPass),'伙伴在门房外就消失');
    assert.equal(new Set(result.returned).size,result.closed);assert(!result.changed,'二次召唤重置先前目标');
    assert(result.pref.every(r=>r.free&&r.distance>.29),'拥挤的换角站位没有外移');
    for(const x of summary){
      assert(!x.overlap&&!x.unwalkable&&!x.missing&&!x.frozen,'同伴回家异常 '+JSON.stringify(x));
      assert(x.distinct===x.n&&x.arrive===x.n,'未分配可达目标 '+JSON.stringify(x));
    }
  }
  return {n:result.n,hidden:result.hidden,interrupted:result.interrupted,enter:result.enter,summary};
},options).catch(e=>{console.error(e);process.exitCode=1;});
