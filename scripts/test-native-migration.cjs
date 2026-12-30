// node scripts/test-native-migration.cjs <全新目录> <旧存档副本>
// 只从显式副本读，不启动系统输入、托盘或天气查询。写盘和重启动作均在本地隔离目录中。
// 结果只留匹配项的计数。测试目录仍含存档，禁止随日志或源码上传。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {_electron}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const {isDeepStrictEqual:equal}=require('node:util');
const [output,sample]=process.argv.slice(2);
if(!output||!sample||!process.env.DESKTOPIA_TEST_EXE)throw Error('需要隔离目录、存档副本和 DESKTOPIA_TEST_EXE');
const folder=path.resolve(output),file=path.resolve(sample),version=require('../package.json').version;
const original=fs.readFileSync(file),input=JSON.parse(original),exe=path.resolve(process.env.DESKTOPIA_TEST_EXE);
assert(!fs.existsSync(folder)&&fs.existsSync(exe));
const data=path.join(folder,'PixelNest'),save=path.join(data,'save.json');
fs.mkdirSync(data,{recursive:true});
fs.writeFileSync(save,original,{flag:'wx'});
const report={version,checks:[]},read=()=>JSON.parse(fs.readFileSync(save));
const write=()=>fs.writeFileSync(path.join(folder,'check.json'),JSON.stringify(report,null,2));
const inspect=(value,stage)=>{
  const all=new Map(value.pets.map(q=>[q.id,q])),pets=input.pets;
  const ok=pets.filter(p=>{
    const q=all.get(p.id);
    return q&&q.species===p.species&&q.name===p.name&&q.coat===p.coat&&!!q.wild===!!p.wild;
  });
  const layout=value.econ?.layout||[];
  const row={stage,previous:pets.length,retained:ok.length,total:value.pets.length,adopted:value.pets.filter(v=>!v.wild).length,
    active:value.settings.mainId===input.settings.mainId&&all.has(input.settings.mainId),
    purchases:Object.keys(input.econ?.owned||{}).every(k=>equal(input.econ.owned[k],value.econ?.owned?.[k])),
    placed:layout.length,initial:input.econ?.layout?.length||0,quiet:!!value.settings.quiet===!!input.settings.quiet,
    reminder:equal(value.settings.rem,input.settings.rem),guide:value.settings.guideVersion===version};
  report.checks.push(row);write();
  assert(all.size===value.pets.length&&ok.length===pets.length&&row.active&&row.purchases&&row.quiet&&row.reminder&&row.guide,'状态保留失败');
};
async function check(pass){
  const app=await _electron.launch({executablePath:exe,env:{...process.env,DESKTOPIA_QA_DIR:folder},
    args:['--mute-audio','--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND',
      '--disable-backgrounding-occluded-windows','--disable-renderer-backgrounding','--disable-background-timer-throttling'],
    timeout:90000});
  try{
    const page=await app.firstWindow();
    let errors=0;page.on('pageerror',()=>errors++);page.on('crash',()=>errors++);
    const host=await app.evaluate(({app,BrowserWindow})=>{
      const win=BrowserWindow.getAllWindows()[0],hidden=!win.isVisible();
      win.setIgnoreMouseEvents(true);win.setOpacity(0);win.setFocusable(false);win.showInactive();
      return {hidden,packaged:app.isPackaged,data:app.getPath('userData'),version:app.getVersion()};
    });
    assert(host.hidden&&host.packaged&&host.version===version&&path.resolve(host.data)===data);
    await page.waitForFunction(()=>!!window.PP?.started&&PP.APP_VERSION&&!document.hidden,null,{polling:125,timeout:80000});
    const book=page.locator('.sf-guide');
    if(!pass){
      await book.waitFor({state:'visible',timeout:27000});
      assert.equal(await book.count(),1);
      await book.locator('.bar .x').evaluate(el=>el.click());
      await book.waitFor({state:'detached'});
      await page.evaluate(()=>PP.save.write());inspect(read(),'desktop');
      await page.evaluate(()=>PP.JOURNEY.expand());
    }else{
      await page.waitForTimeout(1600);
      assert.equal(await book.count(),0,'普通启动不应再自动出现指南');
    }
    await page.waitForFunction(()=>{
      const f=PP.isle.fpState();
      if(!PP.G.isle||!f||PP.JOURNEY.busy())return false;
      if(f.depth)return !f.depth.pending&&!f.depth.restore&&
        (f.depth.index<0||!!PP.isle.fpDebug.vale.land());
      return PP.g3.worldStage()==='full';
    },null,{polling:200,timeout:146000});
    const state=await page.evaluate(()=>{
      const f=PP.isle.fpState(),q=f.q,e=PP.econ.E(),D=PP.isle.fpDebug;
      // 纵谷有独立坐标、坡面和实体。主页体素不含负数百格的地面。
      const d=f.depth,L=d&&D.vale.land(),height=f.crouch?4.27:7.8;
      const solid=d?PP.DEPTH_WALK.hits(L,q.u,q.v,q.z,height):D.bodyHits(q.u,q.v,q.z,height);
      const valid=Number.isFinite(q.u+q.v+q.z)&&!solid;
      const floor=d?PP.DEPTH_WALK.base(L,q.u,q.v):D.surf(q.u,q.v,q.z+.15).z;
      const grounded=!!(f.swim||f.under||f.rail||f.voyage||Number.isFinite(floor)&&Math.abs(floor-q.z)<.16);
      const region=d?(d.index<0?'neck':PP.DEPTH_LAND.defs[d.index].id):null;
      PP.save.write();
      return {valid,grounded,region,position:[q.u,q.v,q.z],offered:PP.FURN.owned(e),id:region||PP.isle.dest()||null,
        keys:e.layout.map(v=>v.f),version:e.layoutV,stage:PP.g3.worldStage()};
    });
    const value=read();inspect(value,pass?'world-reopen':'world');
    const row=report.checks.at(-1);
    row.errors=errors;row.clear=state.valid;row.grounded=state.grounded;
    const src=input.settings.worldPoint;
    if(src?.depth&&!src.depth.ride&&src.actor===input.settings.mainId){
      const d=src.depth;
      row.sameRegion=d.id===state.region;
      row.distance=Math.hypot(...state.position.map((a,i)=>a-[d.u,d.v,d.z][i]));
      write();
      assert(row.sameRegion&&row.distance<.31,'原层级或站位变化');
    }
    row.stored=(input.econ?.layout||[]).filter(v=>!state.keys.includes(v.f)&&state.offered.includes(v.f)).length;
    row.missing=(input.econ?.layout||[]).filter(v=>!state.keys.includes(v.f)&&!state.offered.includes(v.f)).length;
    write();
    assert(!errors&&state.valid&&state.grounded&&!row.missing,'站位、家具或页面异常');
    return {layout:value.econ.layout,position:state.position,id:state.id};
  }finally{await app.close();}
}
(async()=>{
  const a=await check(0),b=await check(1);
  report.same=equal(a.layout,b.layout);
  report.delta=Math.hypot(...a.position.map((x,i)=>x-b.position[i]));
  assert(a.id===b.id&&report.same&&report.delta<.31,'重开时位置或家具变化');
  assert(fs.readFileSync(file).equals(original),'源副本发生变化');
  report.passed=true;write();console.log(JSON.stringify(report));
})().catch(err=>{report.passed=false;write();console.error(err.name,err.message.slice(0,119));process.exitCode=1;});
