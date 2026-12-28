// 仅在原生显卡、隔离档下跑完整出行与实际柜台联动。
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const kitchenSteps=require('./kitchen-steps.cjs');
const {runPlaytest}=require('./playtest-browser.cjs'), out=process.argv[2]&&path.resolve(process.argv[2]);
if(out)fs.mkdirSync(out,{recursive:true});
async function run(page){
  page.setDefaultTimeout(90000);
  const log=[], record=x=>{log.push(x);console.error('PLAYTEST '+JSON.stringify(x));};
  const start=await page.evaluate(()=>{
    const gl=document.createElement('canvas').getContext('webgl2'),adapter=gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL);
    if(/swiftshader|software|WARP|llvmpipe/i.test(adapter))throw Error(adapter);
    window.requestAnimationFrame=()=>0;
    const I=PP.isle,p=PP.Pet.create('rabbit',null,'云杉');p.d.ownHome='castle';PP.addPet(p);
    Object.assign(PP.G.save.settings,{fpHands:true,fpFull:true,fpMouse:false,fpKeysHide:true,fpQ:'fine'});
    PP.setView('isle');I.sync();I.fpStart();I.fpDebug.rebuild();I.fpDebug.nav();
    const f=I.fpState();PP.econ.openPanel('trip',{to:'forest',pet:p});
    const b=document.querySelector('.ecopanel [data-go]');if(!b||b.disabled)throw Error(document.querySelector('.ecopanel').innerText);
    b.click();return {adapter,main:f.p.d.id,retained:f.p===I.fpState()?.p&&!f.p.d.trip,away:p.d.trip?.to,coins:PP.econ.E().fish};
  });
  record(start);assert(start.retained&&start.away==='forest');
  for(const id of ['freshmilk','breadflour','s_carrot','kit_clay','bait_dough']){
    const from=await page.evaluate(id=>{
      const C=PP.econ,M=PP.METRO;
      if(['freshmilk','breadflour'].includes(id))C.openPanel('cook',{dish:'milkbread'});
      else {C.openPanel('shop');document.querySelector('[data-product="'+id+'"]').click();}
      const b=document.querySelector('[data-counter="'+id+'"]');if(!b)throw Error(document.querySelector('.ecopanel').innerText);
      const q=M.source(id);b.click();return {id,pk:q.pk,name:q.name,amount:C.count(id)};
    },id);
    record(from);
    await page.waitForFunction(()=>PP.isle.dest()==='metro',undefined,{polling:100,timeout:80000});
    const result=await page.evaluate(({id,pk})=>{
      const I=PP.isle,D=I.fpDebug,f=I.fpState(),q=PP.METRO3D.find(pk);
      D.rebuild();D.nav();f.keys.clear();
      let n=0,contacts=0;
      for(;n<3000&&(f.auto||f.mapGoal);n++){D.tick(1/60);if(D.bodyHits(f.q.u,f.q.v,f.q.z+.09,7.69))contacts++;}
      const distance=q&&Math.hypot(q.u-f.q.u,q.v-f.q.v);
      D.harborUse({k:'harbor',id:'metro',pk});
      const chosen=document.querySelector('.mb-caption h2')?.innerText;
      const b=document.querySelector('.metro-book [data-bay="buy"]');
      if(!b||b.disabled)throw Error(document.querySelector('.metro-book')?.innerText||'没有抵达');
      b.click();
      return {id,n,contacts,distance,chosen,main:f.p.d.id,amount:PP.econ.count(id),coins:PP.econ.E().fish};
    },from);
    record(result);assert.equal(result.main,start.main);assert.equal(result.amount,from.amount+1);
    assert(result.n>0&&result.n<3000&&!result.contacts);
    if(out)await page.screenshot({path:path.join(out,id+'.png')});
    await page.evaluate(()=>PP.hud.close());
  }
  const self=await page.evaluate(()=>{
    const p=PP.isle.fpState()?.p,allow=PP.fpAllow;
    p.n.hunger=40;
    const before=PP.econ.count('biscuit');
    const ate=PP.econ.feedItem(p,'biscuit'),item=p.fpFood,action=p.action;
    return {ate,item,action,spent:before-PP.econ.count('biscuit'),allowRestored:PP.fpAllow===allow,main:PP.isle.fpState().p.d.id};
  });
  record(self);assert(self.ate&&self.spent===1&&self.item==='biscuit'&&self.action==='fed'&&self.allowRestored&&self.main===start.main);
  const chewed=await page.evaluate(()=>{
    const i=PP.isle,p=i.fpState().p;
    let ticks=0,chews=0;
    while(ticks<360&&p.action==='fed'){
      p.update(1/60);i.fpDebug.tick(1/60);ticks++;
      if(p.anim==='eat')chews++;
    }
    return {ticks,chews,done:!p.fpFood&&p.action!=='fed'};
  });
  record(chewed);assert(chewed.chews>0&&chewed.done);
  await page.evaluate(()=>{
    PP.econ.openPanel('cook',{dish:'milkbread'});
    document.querySelector('[data-way="castle"][data-target="cook"]').click();
  });
  await page.waitForFunction(()=>{
    const I=PP.isle,f=I.fpState();
    if(!I.dest()&&f&&(f.auto||f.mapGoal))for(let k=0;k<12&&(f.auto||f.mapGoal);k++)I.fpDebug.tick(1/60);
    return !I.dest()&&!!document.querySelector('.ecopanel [data-cook]');
  },undefined,{polling:85,timeout:49000}).catch(async error=>{
    record(await page.evaluate(()=>{
      const I=PP.isle,f=I.fpState();return {dest:I.dest(),q:f&&[f.q.u,f.q.v,f.q.lv],auto:!!f?.auto,
        act:f?.p?.action,panel:document.querySelector('.ecopanel,.toast')?.innerText.slice(0,160)};
    }));throw error;
  });
  await page.evaluate(()=>{
    const b=document.querySelector('[data-cook="milkbread"]');if(!b||b.disabled)throw Error(document.querySelector('.ecopanel').innerText);
    b.click();
  });
  record(await kitchenSteps(page,{recipe:'milkbread',manual:true,
    onOven:async state=>{if(out)await page.screenshot({path:path.join(out,'milk-oven-'+state+'.png')});},
    onReady:async phase=>{if(out)await page.screenshot({path:path.join(out,'milk-'+phase+'.png')});}}));
  const finish=await page.evaluate(()=>{
    return {cooked:PP.econ.count('d_milkbread'),location:PP.isle.dest(),main:PP.mainPet().d.id};
  });
  record(finish);assert(finish.cooked&&finish.main===start.main);
  await page.keyboard.press('n');
  await page.waitForFunction(()=>document.querySelectorAll('.journal-book').length===1,null,{polling:70,timeout:5000});
  if(out)fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(log,null,2));
  return log;
}
runPlaytest(run,{nativeGPU:true,viewport:{width:930,height:648}}).catch(e=>{console.error(e);process.exitCode=1;});
