// 菜单和快捷键走真实 DOM；门槛另见 test-portals.cjs。
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {runPlaytest}=require('./playtest-browser.cjs');
const out=path.resolve(process.argv[2]||'dist/itinerary');
const w=Number(process.argv[3])||1060,h=Number(process.argv[4])||704;
fs.mkdirSync(out,{recursive:true});
const opts={viewport:{width:w,height:h},nativeGPU:process.env.DESKTOPIA_GPU==='1',setup:async page=>{
  page.setDefaultTimeout(30000);
  page.on('console',m=>{if(m.type()==='error'||m.type()==='warning'&&!m.text().includes('GPU stall'))console.error(m.text().slice(0,270));});
}};
runPlaytest(async page=>{
  const $=s=>page.locator('.routebook '+s);
  const shot=async name=>{await page.screenshot({path:path.join(out,name+'.png')});};
  const open=async()=>{await page.keyboard.press('g');await page.locator('.routebook').waitFor();};
  const click=async key=>{await $('button['+key+']').click();};
  const arrive=id=>page.waitForFunction(id=>PP.isle.fpOn()&&PP.isle.dest()===id,id,{timeout:60000});
  const imageCheck=async()=>page.evaluate(async()=>{
    const root=document.querySelector('.routebook'),list=root.querySelector('.rt-list'),b=root.getBoundingClientRect();
    await Promise.all([...root.querySelectorAll('img')].map(i=>i.decode()));
    return {bounds:[b.x,b.y,b.width,b.height],fits:b.left>=0&&b.top>=0&&b.right<=innerWidth&&b.bottom<=innerHeight,scrolls:list.scrollHeight>list.clientHeight+1,valid:[...root.querySelectorAll('button')].every(x=>x.scrollWidth<=x.clientWidth+1)};
  });
  await page.evaluate(()=>{
    PP.season=()=>'summer';PP.setView('isle');PP.isle.sync();
    PP.G.save.settings.fpKeysHide=true;
    const ids=PP.ROUTES.groups.flatMap(g=>g.ids);
    if(new Set(ids).size!==ids.length||ids.length!==PP.DEST.LIST.length||PP.DEST.LIST.some(k=>!ids.includes(k)))throw Error('分组丢失或重复');
    for(const k of ids){
      if(!PP.DEST.N(k))throw Error('无地名 '+k);
      const local=PP.DEST.local(k);
      if(k==='brook'||k==='metro'){
        if(!local||local.spots.length!==3||local.sites.length!==(k==='brook'?1:6))throw Error('缺少独立场景站点 '+k+' '+JSON.stringify([local?.sites?.length,local?.spots?.length]));
      }else if(!PP.CIV.KNOW[PP.DEST.B[k].know])throw Error('缺少课程 '+k);
    }
  });
  await open();const rows=[];
  const groupCount=await page.evaluate(()=>PP.ROUTES.groups.length);
  assert.equal(groupCount,3);
  for(let i=0;i<groupCount;i++){
    await click('data-group="'+i+'"');rows.push(await imageCheck());await shot('panel-'+i);
  }
  assert(rows.every(q=>q.fits&&q.valid),JSON.stringify(rows));
  // 港镇和学院共用一类，选中学院时不可误点另一处的门牌。
  assert.equal(await $('.rt-list [data-stop]').count(),6);
  assert.equal(await $('button[data-cmd=rand]').count(),0);
  await page.keyboard.press('ArrowDown');
  assert.equal(await $('.rt-list button[aria-pressed=true]').getAttribute('data-dest'),'academy');
  assert.equal(await $('.rt-list [data-stop]').count(),0);
  await page.keyboard.press('ArrowUp');
  assert.equal(await $('.rt-list [data-stop]').count(),6);
  await click('data-quarter="work"');
  await page.keyboard.press('ArrowDown');
  assert(await page.evaluate(()=>!!document.activeElement.closest('[data-stop]')));
  await click('data-group="0"');
  await page.keyboard.press('End');
  assert.equal(await $('.rt-list button[aria-pressed=true]').getAttribute('data-dest'),'brook');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowLeft');
  assert.equal(await $('.rt-list button[aria-pressed=true]').getAttribute('data-dest'),'brook');
  await page.keyboard.press('Home');
  assert.equal(await $('.rt-list button[aria-pressed=true]').getAttribute('data-dest'),'farm');
  await click('data-dest="garden"');await click('data-cmd="choose"');
  assert.equal(await page.evaluate(()=>PP.G.save.settings.gateSel),'garden');
  assert.equal(await page.evaluate(()=>PP.isle.dest()),null);
  console.error('PLAYTEST groups and choose',JSON.stringify(rows));
  await open();await page.keyboard.press('ArrowDown');
  assert.equal(await $('.rt-list button[aria-pressed=true]').getAttribute('data-dest'),'orchard');
  await page.keyboard.press('Escape');await page.locator('.routebook').waitFor({state:'detached'});
  await open();await click('data-cmd="go"');await arrive('garden');await page.waitForTimeout(350);await shot('garden');
  await page.keyboard.press('Tab');await page.waitForTimeout(350);await shot('map');await page.keyboard.press('Tab');
  await open();await shot('return');await click('data-cmd=home');await arrive(null);
  await open();await click('data-group="0"');await click('data-dest="pasture"');await click('data-cmd="go"');await arrive('pasture');
  await page.evaluate(()=>PP.isle.questGo('honey'));await arrive('orchard');
  await page.waitForFunction(()=>{const f=PP.isle.fpState();return !f.auto&&!f.mapGoal&&f.q.u>33;});
  await page.waitForTimeout(450);await shot('honey');
  const hot=await page.evaluate(()=>PP.isle.fpDebug.hot()?.site?.kind);
  assert.equal(hot,'hive','导航终点应能直接与蜂箱互动');
  await page.keyboard.press('e');await page.waitForFunction(()=>PP.econ.has('honeyjar'));
  await open();await click('data-cmd=home');await arrive(null);
  return {rows,hot};
},opts).catch(e=>{console.error(e);process.exitCode=1;});
