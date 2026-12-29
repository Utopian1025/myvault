// 隔离存档。只布置桌面物件和伙伴初始位置。拾取、弹窗、换页、重开均用实际输入和游戏存取。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {runPlaytest}=require('./playtest-browser.cjs');
const out=path.resolve(process.argv[2]),before=process.argv.includes('--before');
fs.mkdirSync(out,{recursive:true});
async function run(page){
  page.setDefaultTimeout(25000);
  const js=(fn,arg)=>page.evaluate(fn,arg),key=k=>page.keyboard.press(k);
  const shot=async(name,options={})=>{
    await page.waitForTimeout(260);
    await page.screenshot({path:path.join(out,name+'.png'),animations:'disabled',...options});
  };
  const click=sel=>page.locator(sel).first().click();
  const box=sel=>page.locator(sel).first().boundingBox();
  const ready=async()=>{await page.waitForFunction(()=>PP.started,null,{polling:35});
    await js(()=>PP.onboard?.hide());
    await page.waitForFunction(()=>!PP.doors.length&&!PP.mainPet().inDoor&&PP.mainPet().action!=='emerge',null,{polling:60});
    await js(()=>{
    PP.onboard?.hide();PP.ui.closeAll();const p=PP.mainPet();
    p.x=PP.G.W-122;p.y=PP.G.ground;p.d.name='阿梨';
    // 让它留在右侧，防止随机漫步、追鼠盖住待领取的礼物。
    p.target=null;p.run('sleep',PP.ACTIONS.sleep);
    PP.G.save.settings.quiet=false;PP.G.save.settings.autoQuiet=false;
  });};
  await ready();
  const newBatch=(keys=[],large=false)=>js(({keys,large})=>{
    const {G}=PP,pet=PP.mainPet();
    G.save.settings.size=large?6:3;
    for(const i of G.items)if(i.type==='gift')i.dead=true;
    const all=Object.keys(PP.GIFTS);
    const row=(keys.length?keys:all).map((k,i)=>{
      const x=large?i?G.W-5:5:54+i*91;
      return PP.addItem({type:'gift',x,data:{gift:k,from:pet.d.id}});
    });
    PP.debug.update(.01);PP.debug.render();
    return row.map(it=>({k:it.sprite,x:it.x,y:it.y-it.size()[1]/2,w:it.size()[0],S:G.S}));
  },{keys,large});
  const rows=await newBatch();assert.equal(rows.length,8);
  const report={rows};
  await shot('tray',{clip:{x:0,y:rows[0].y-64,width:963,height:109}});
  const [a]=rows;
  await page.mouse.click(a.x,a.y,{button:'right'});await shot('take');
  report.menu=await page.locator('.menu').allTextContents();
  if(before){await js(()=>PP.ui.closeMenu());await page.mouse.click(a.x,a.y);}
  else{
    await click('.menu [data-action^="收下"]');
    assert.equal(await js(()=>PP.G.save.collection.leaf),1);
  }
  for(const r of rows.slice(1))await page.mouse.click(r.x,r.y);
  report.gifts=await js(()=>{
    PP.save.write();
    const {save:s}=PP.G,p=PP.mainPet();
    return {count:s.collection,tags:s.keepsakeTags,stats:p.d.stats.gifts};
  });
  assert.equal(report.gifts.stats,rows.length);
  for(const {k} of rows){
    assert.equal(report.gifts.count[k],1,k);
    if(!before)assert.equal(report.gifts.tags[k].sender,'阿梨',k);
  }
  await page.reload();await ready();
  assert.deepEqual(await js(()=>PP.G.save.collection),report.gifts.count);
  if(!before)assert.deepEqual(await js(()=>PP.G.save.keepsakeTags),report.gifts.tags);
  await js(()=>PP.ui.collectionPanel());await shot('keepsakes');
  await key('Escape');
  const edges=await newBatch(['leaf','shell'],true);
  await js(()=>{PP.mainPet().x=212;});
  for(const q of edges)assert(q.x>=q.S+q.w/2&&q.x<=963-q.w/2-q.S);
  await page.setViewportSize({width:435,height:367});await page.waitForTimeout(94);
  report.edge=await js(()=>PP.G.items.filter(i=>i.type==='gift'&&!i.dead).map(i=>[i.x,i.size()[0]/2+PP.G.S]));
  for(const [x,e]of report.edge)assert(x>=e&&x<=435-e);
  await shot('edges');
  await js(()=>{PP.G.save.settings.size=2;PP.ui.collectionPanel()});await shot('narrow');await key('Escape');
  await js(()=>{PP.G.save.collection={};PP.ui.collectionPanel()});await shot('waiting');await key('Escape');
  fs.writeFileSync(path.join(out,'result.json'),JSON.stringify(report,null,2));
  return {edge:report.edge,rows:rows.length,count:report.gifts.stats};
}
runPlaytest(run,{viewport:{width:963,height:632},nativeGPU:false,persistOnReload:true,
  initialSettings:{mode:'mini',quiet:false,size:3}, scrollbars:true}).catch(e=>{console.error(e);process.exitCode=1;});
